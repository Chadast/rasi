# Partie jouée (lot T) : prépare une copie du jeu et la sert, pour y jouer le scénario de l'auteur.
#
#   python outils/partie_jouee/lancer.py [--ref HEAD] [--port 8202] [--dossier CHEMIN]
#
# 1. copie le jeu tel qu'il est dans le dépôt à la version --ref (git archive), dans un dossier à part, hors du dépôt ;
# 2. dans la copie, remplace le chargeur de scripts d'index.html par des balises <script> fixes (ordre de SCRIPTS),
#    puis ajoute les scripts de l'outil (moteur, scénario, compte rendu) ;
# 3. sert la copie sur http://localhost:PORT/ ; le compte rendu de la partie est enregistré par POST /compte_rendu
#    dans la copie (compte_rendu.html), et une copie datée dans comptes_rendus/.
# Le jeu du dépôt n'est jamais touché.

import argparse
import datetime
import http.server
import io
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

OUTIL = Path(__file__).resolve().parent
DEPOT = OUTIL.parents[1]
SCRIPTS_OUTIL = ['releve.js', 'moteur.js', 'scenario.js', 'compte_rendu.js']
MARQUE = '.partie_jouee'  # présent dans une copie faite par cet outil : elle peut être effacée et refaite


def copier(ref, dossier):
    if dossier.exists():
        if not (dossier / MARQUE).exists() and any(dossier.iterdir()):
            sys.exit(f'{dossier} existe et n’a pas été fait par cet outil : choisir un autre --dossier.')
        shutil.rmtree(dossier)
    dossier.mkdir(parents=True)
    tar = subprocess.run(['git', '-C', str(DEPOT), 'archive', '--format=tar', ref], capture_output=True, check=True).stdout
    with tarfile.open(fileobj=io.BytesIO(tar)) as t:
        t.extractall(dossier)
    commit = subprocess.run(['git', '-C', str(DEPOT), 'rev-parse', '--short', ref], capture_output=True, text=True, check=True).stdout.strip()
    (dossier / MARQUE).write_text(f'{ref} {commit}\n', encoding='utf-8')
    return commit


def balises_fixes(dossier, ref, commit):
    page = dossier / 'index.html'
    html = page.read_text(encoding='utf-8')
    liste = re.search(r'const SCRIPTS = \[(.*?)\];', html, re.S)
    boucle = re.search(r'\n[ \t]*for \(const f of SCRIPTS\) \{.*?\n[ \t]*\}\n', html, re.S)
    if not liste or not boucle:
        sys.exit('index.html : chargeur de scripts introuvable (SCRIPTS et sa boucle) ; l’outil est à mettre à jour.')
    scripts = re.findall(r"'([^']+\.js)'", liste.group(1))
    html = html[:boucle.start()] + '\n' + html[boucle.end():]
    fin = html.index('</script>', boucle.start()) + len('</script>')
    tags = ''.join(f'\n  <script src="{f}"></script>' for f in scripts)
    tags += f'\n  <script>window.PARTIE_JOUEE_VERSION = {{ ref: {ref!r}, commit: {commit!r} }};</script>'
    tags += ''.join(f'\n  <script src="partie_jouee/{f}"></script>' for f in SCRIPTS_OUTIL)
    html = html[:fin] + tags + html[fin:]
    page.write_text(html, encoding='utf-8')
    (dossier / 'partie_jouee').mkdir(exist_ok=True)
    for f in SCRIPTS_OUTIL:
        shutil.copy(OUTIL / f, dossier / 'partie_jouee' / f)
    return len(scripts)


class Serveur(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')  # toujours la copie du jour
        super().end_headers()

    def translate_path(self, path):
        # Les scripts de l'outil sont lus à la source : une modification est prise au rechargement, sans refaire la copie
        p = path.split('?')[0]
        if p.startswith('/partie_jouee/') and p[len('/partie_jouee/'):] in SCRIPTS_OUTIL:
            return str(OUTIL / p[len('/partie_jouee/'):])
        return super().translate_path(path)

    def do_POST(self):
        chemin = self.path.split('?')[0]
        if chemin.startswith('/releve/') and chemin.endswith('.csv') and '..' not in chemin:
            # relevé des prix et des régulateurs (releve.js) : releves/NOM_biens.csv, _mois.csv, _regulateurs.csv
            corps = self.rfile.read(int(self.headers.get('Content-Length') or 0))
            racine = Path(self.directory) / 'releves'
            racine.mkdir(exist_ok=True)
            (racine / Path(chemin).name).write_bytes(corps)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'ok')
            return
        if chemin != '/compte_rendu':
            self.send_error(404)
            return
        corps = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        racine = Path(self.directory)
        (racine / 'compte_rendu.html').write_bytes(corps)
        (racine / 'comptes_rendus').mkdir(exist_ok=True)
        date = datetime.datetime.now().strftime('%Y-%m-%d_%H%M%S')
        (racine / 'comptes_rendus' / f'{date}.html').write_bytes(corps)
        print(f'Compte rendu enregistré : {racine / "compte_rendu.html"}', flush=True)
        self.send_response(200)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.end_headers()
        self.wfile.write('ok'.encode('utf-8'))

    def log_message(self, fmt, *args):
        if self.command == 'POST':
            super().log_message(fmt, *args)


def main():
    a = argparse.ArgumentParser(description='Partie jouée à la manière de l’auteur : copie du jeu et serveur.')
    a.add_argument('--ref', default='HEAD', help='version du jeu à copier (commit, branche ; HEAD par défaut)')
    a.add_argument('--port', type=int, default=8202)
    a.add_argument('--dossier', help='où mettre la copie (par défaut : dossier temporaire du système, rasi_partie_jouee/PORT)')
    a.add_argument('--sans-copie', action='store_true', help='servir la copie déjà faite, sans la refaire')
    o = a.parse_args()
    dossier = Path(o.dossier) if o.dossier else Path(tempfile.gettempdir()) / 'rasi_partie_jouee' / str(o.port)
    dossier = dossier.resolve()
    if DEPOT in dossier.parents or dossier == DEPOT:
        sys.exit('La copie doit être hors du dépôt.')
    if not o.sans_copie:
        commit = copier(o.ref, dossier)
        n = balises_fixes(dossier, o.ref, commit)
        print(f'Copie du jeu ({o.ref}, {commit}) dans {dossier} : {n} scripts en balises fixes.', flush=True)
    os.chdir(dossier)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', o.port), lambda *x: Serveur(*x, directory=str(dossier)))
    print(f'Partie jouée : http://localhost:{o.port}/index.html?jouer', flush=True)
    print(f'Compte rendu : http://localhost:{o.port}/compte_rendu.html', flush=True)
    srv.serve_forever()


if __name__ == '__main__':
    main()
