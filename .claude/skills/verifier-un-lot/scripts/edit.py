"""Remplacements exacts dans un fichier du jeu, quelle que soit sa fin de ligne (CRLF ou LF).

Les fichiers du dépôt peuvent être en CRLF sur le disque : un remplacement sur plusieurs lignes écrit avec des « \n » échoue alors
avec l'outil Edit. Ce script convertit les fins de ligne du texte cherché et du texte nouveau, et exige que le texte cherché soit
présent une fois et une seule.

En Python :
    import sys; sys.path.insert(0, '.claude/skills/verifier-un-lot/scripts')
    from edit import edit
    edit('sim_save.js', [("ancien texte", "nouveau texte"), ...])

En ligne de commande (paires dans un fichier JSON : [["ancien", "nouveau"], ...]) :
    python .claude/skills/verifier-un-lot/scripts/edit.py sim_save.js paires.json
"""
import io
import json
import sys


def edit(path, pairs):
    s = io.open(path, encoding='utf-8', newline='').read()
    nl = '\r\n' if '\r\n' in s else '\n'
    for old, new in pairs:
        old, new = old.replace('\r\n', '\n').replace('\n', nl), new.replace('\r\n', '\n').replace('\n', nl)
        n = s.count(old)
        if n != 1:
            raise SystemExit(f'{path} : texte trouvé {n} fois (il faut 1) : {old[:80]!r}')
        s = s.replace(old, new)
    io.open(path, 'w', encoding='utf-8', newline='').write(s)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    with open(sys.argv[2], encoding='utf-8') as f:
        edit(sys.argv[1], json.load(f))
    print('ok')
