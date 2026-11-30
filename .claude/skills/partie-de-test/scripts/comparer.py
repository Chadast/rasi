"""Comparer des comptes rendus de la partie jouée (lot T).

Usage :
  python comparer.py 8723                 totaux d'un compte rendu (un port, ou un chemin vers compte_rendu.html)
  python comparer.py 8723 8724            totaux des deux, puis les lignes qui diffèrent (avant, après)
  python comparer.py 8723 8724 --tout     toutes les lignes qui diffèrent (sinon les 120 premières)
  python comparer.py 8723 8725 8724       totaux de plusieurs versions côte à côte (sans le détail)

Un port renvoie à %TEMP%/rasi_partie_jouee/<port>/compte_rendu.html (la copie faite par lancer.py).
"""
import difflib
import html
import os
import re
import sys
import tempfile
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')


def chemin(arg):
    if arg.isdigit():
        return Path(os.environ.get('TEMP', tempfile.gettempdir())) / 'rasi_partie_jouee' / arg / 'compte_rendu.html'
    return Path(arg)


def lignes(p):
    s = p.read_text(encoding='utf-8')
    s = re.sub(r'<style.*?</style>|<script.*?</script>', '', s, flags=re.S)
    s = re.sub(r'<(tr|li|p|h\d|div)[^>]*>', '\n', s)
    t = html.unescape(re.sub(r'<[^>]+>', ' ', s))
    return [re.sub(r'\s+', ' ', l).strip() for l in t.split('\n') if l.strip()]


def premier(motif, texte, dernier=False):
    m = re.findall(motif, texte)
    return (m[-1] if dernier else m[0]) if m else '?'


def totaux(nom, ls):
    t = ' '.join(ls)
    print(f'== {nom}')
    print('  ', premier(r'version \w+', t), '·', premier(r'jouée en \d+ s', t))
    print('  ', premier(r'\d+ anomalies rouges \d+ oranges \d+ vérifications ratées \d+ erreurs JS \d+ NaN', t))
    print('  ', premier(r'\d+ pages, \d+ échec', t, dernier=True))
    print('   rouges par sorte :', premier(r'Anomalies rouges par sorte (.*?)(?= Entrepôts| Contractuels|$)', t))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    tout = '--tout' in sys.argv
    if not args:
        print(__doc__)
        return
    rapports = []
    for a in args:
        p = chemin(a)
        if not p.exists():
            sys.exit(f'Pas de compte rendu : {p}')
        rapports.append((a, lignes(p)))
    for nom, ls in rapports:
        totaux(nom, ls)
    if len(rapports) == 2:
        (_, a), (_, b) = rapports
        d = [l for l in difflib.unified_diff(a, b, lineterm='', n=0) if not l.startswith(('@@', '---', '+++'))]
        print(f'\n{len(d)} lignes diffèrent (- avant, + après)')
        for l in d if tout else d[:120]:
            print(l[:300])
        if not tout and len(d) > 120:
            print(f'… {len(d) - 120} de plus (--tout pour tout voir)')


if __name__ == '__main__':
    main()
