---
name: mettre-en-ligne
description: Mettre en ligne une mise à jour vérifiée de Rasi sur main, donc sur rasi-chi.vercel.app. Le skill couvre la montée de VERSION, la ligne du bilan, le commit de ses seuls fichiers (y compris quand d'autres sessions ont des changements dans les mêmes fichiers), le contrôle de ce qui part, le push par identifiant et la notification à l'auteur. À utiliser à chaque push de la session maîtresse, après un lot vérifié, un correctif ou une mise à jour de documents.
---

# Mettre en ligne

Plusieurs sessions travaillent dans le même dossier, sur `main`, en même temps : les sessions de code, la session de conception de l'auteur, la session maîtresse. Un push aveugle envoie le travail des autres, vérifié ou non. Tout ce qui part sur `main` est en ligne quelques secondes plus tard.

## 1. Ce qui change pour le joueur, ou pas

- **Mise à jour visible pour le joueur** (code du jeu, textes, réglages) : monter `VERSION`, ajouter la ligne du bilan, envoyer la notification.
- **Documents ou outils seulement** (`docs/`, `outils/`, `.claude/`) : ni ligne du bilan, ni notification, ni `VERSION`.

## 2. Monter `VERSION`

Dans `index.html`, `const VERSION = '20261316';` : ajouter 1 à chaque mise à jour visible. C'est elle qui force les navigateurs à recharger les scripts ; sans elle, un joueur peut garder un mélange d'anciens et de nouveaux fichiers. Si une autre session a mis un lot en ligne sans la monter, la monter maintenant.

## 3. La ligne du bilan

En tête de la partie « Journal des mises à jour » de `docs/BILAN_MAJ.md` (la plus récente en haut) :

```
- 28/11/2026 · Les troupeaux des pays donnent autant de lait par tête que le ranch de Rasi : l'élevage pèse plus dans leur PIB (…).
```

- La date, puis **ce qui change pour le joueur**, en une phrase, en français simple.
- Pas de « Lot R13a : » devant, pas de nom de fonction.
- Si la session de code a déjà écrit sa ligne, la relire : chiffres justes (par exemple « 141 pages devenues 95 »), formulation sans jargon.

## 4. Commiter ses seuls fichiers

```bash
git status --short
git commit --only <fichier1> <fichier2> -m "<message en français : ce qui change>

Co-Authored-By: <ligne d'attribution donnée par la session>"
```

- Jamais `git add -A`, jamais `.claude/launch.json` : ce fichier est modifié en local et ne part pas.
- **Fichier qui porte aussi des changements d'une autre session** (`git diff <fichier>` montre des morceaux qui ne sont pas à soi) : `--only` enverrait tout le fichier. Partir du contenu de l'index et n'y appliquer que ses propres morceaux :
  1. `git show :<fichier> > <copie>` (le contenu indexé) ;
  2. appliquer ses morceaux de `git diff -U0 <fichier>` sur la copie, du bas vers le haut, en vérifiant chaque ligne retirée ;
  3. `git hash-object -w --stdin --no-filters < <copie>` donne un identifiant, puis `git update-index --cacheinfo 100644,<identifiant>,<fichier>` ;
  4. tester la copie indexée (`git checkout-index --prefix=<dossier temporaire>/ -a`, puis la partie de test), puis `git commit` sans `--only`, ce fichier seul dans l'index.

  Ne jamais faire `git apply --cached --unidiff-zero` avec une partie des morceaux : les insertions tombent au mauvais endroit. `git restore --staged <fichier>` remet l'index à zéro sans toucher au fichier.
- Pour un remplacement sur plusieurs lignes, utiliser `.claude/skills/verifier-un-lot/scripts/edit.py` : il tient compte des fins de ligne CRLF.

## 5. Regarder ce qui part, puis pousser par identifiant

```bash
git fetch -q origin                    # timeout 60 s ; si « Connection was reset », recommencer
git log --oneline origin/main..HEAD    # ce qui partirait
git log --oneline HEAD..origin/main    # ce qui est en ligne et pas ici
```

- **Chaque commande seule**, et lire le résultat avant de pousser. Ne jamais enchaîner le contrôle et le push dans une seule commande : un commit d'une autre session peut arriver entre les deux.
- Tout commit listé par `origin/main..HEAD` doit être vérifié. Un commit d'une session de code pas encore vérifié, s'il est sous le sien, partirait avec lui : le vérifier d'abord (skill verifier-un-lot), ou attendre.
- Si `HEAD..origin/main` n'est pas vide, une session a poussé depuis un autre dossier : s'arrêter et regarder avant de faire quoi que ce soit.
- Puis `git push origin <sha>:main`. Le push par identifiant emporte aussi tous les commits en dessous.

## 6. Prévenir l'auteur

- Un hook du projet (`.claude/hooks/apres-push.js`) rappelle la règle après chaque push réussi.
- **Mise à jour visible** : notification avec l'outil PushNotification, une ligne en français, moins de 200 signes, ce qui change pour le joueur. Par exemple : « Rasi 20261312 en ligne : la Défense a ses 4 corps sous un plafond d'effectifs ; page « État des forces » ». Elle part sur l'ordinateur ; « Mobile push not sent » est normal.
- Dans la discussion, dire exactement ce qui est parti : la version, ce qui change, ce qui a été vérifié et ce qui ne l'a pas été.
