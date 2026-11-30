---
name: lancer-un-lot
description: Préparer et lancer le lot suivant de Rasi dans une session de code (Sonnet), depuis la session maîtresse. Couvre l'explication du lot à l'auteur, la consigne écrite dans le plan, le message de lancement avec ses rubriques fixes, les réglages de la session, et ce qu'il faut faire quand l'application refuse le lancement, quand une session s'arrête en route ou quand elle pose une question. À utiliser chaque fois qu'un lot est prêt à coder ou qu'une session de code doit reprendre.
---

# Lancer un lot

La session maîtresse (Opus) écrit la consigne, lance une session de code (Sonnet 5.5, effort moyen) par lot, puis vérifie (skill verifier-un-lot) et met en ligne (skill mettre-en-ligne). Elle ne code pas les lots elle-même.

## 1. Expliquer le lot à l'auteur, d'abord

L'auteur n'est pas développeur et ne lit pas le fichier du plan. Avant d'écrire la consigne, dire dans la discussion, en mots simples :
- ce qu'il verra dans le jeu ;
- ce qui change dans les règles ;
- ce qui ne change pas.

Marquer ses propres propositions comme telles. Les questions ouvertes se posent dans la discussion, jamais dans un document. Une fois le lot expliqué, et sans objection de sa part, le lancer tout de suite, pendant que la discussion continue, et dire en une ligne ce qui est lancé.

## 2. Écrire la consigne dans le plan

Une section par lot dans le fichier du plan en cours (aujourd'hui `docs/PLAN_REPRISE.md`, avec ses « Règles pour toutes les sessions de code » en tête), contenant :
- les points numérotés à faire ;
- les décisions de l'auteur, avec leur date ;
- les fichiers à toucher ;
- un paragraphe « Vérifier » qui liste des contrôles concrets sur une partie gardée.

Un lot trop gros se coupe en deux sessions à la suite (par exemple R13a puis R13b). Commiter et pousser le plan par identifiant avant que la session ne commence à commiter.

## 3. Le message de lancement

Il résume et renvoie à la consigne, avec ces rubriques fixes :

1. **Ce que tu codes** : le lot, ses points, et ce qui n'est **pas** pour cette session. Réponds et écris en français.
2. **À lire d'abord** :
   - `CLAUDE.md` ;
   - la section du plan ;
   - les documents de conception ;
   - le code existant sur lequel on bâtit, avec ses fonctions nommées ;
   - pour `docs/REGLES_DU_JEU.md` : ne jamais le lire en entier, faire un Grep sur des mots donnés, puis lire la section trouvée ;
   - `docs/CARTE_DU_CODE.md`.
3. **Décisions déjà prises** : les réponses de l'auteur, mot pour mot si possible, avec « ne pas les redemander ».
4. **Comment travailler** :
   - fichiers attendus, plus la section des règles, la carte du code si un élément s'ajoute, et la ligne du bilan (sans « Lot X : » devant) ;
   - si l'état sauvegardé change : `SAVE_VERSION` monte, avec une migration qui ne joue qu'une fois et une ligne au journal du jeu qui ne nomme que ce qui existe ; **ne pas toucher** `VERSION` dans `index.html` ;
   - une autre session commite et pousse dans le même dossier sans regarder : ne pas toucher à ses fichiers, et **ne commiter qu'à la toute fin**, une fois tout vérifié ;
   - tester avant de commiter avec `git stash create` comme `--ref` (skill partie-de-test) ;
   - **ports réservés** : une dizaine propre à la session (8760 à 8769, puis 8770 à 8779…), à arrêter à la fin ;
   - **référence « avant »** : la version et ses chiffres du lot T (anomalies rouges, oranges, vérifications ratées, erreurs JS, NaN, pages), avec l'ordre de comparer ligne à ligne ;
   - textes honnêtes ;
   - en cas de doute, choisir le plus simple qui ne change rien d'autre et le dire, ou demander dans le chat si c'est bloquant.
5. **Vérifier** :
   - la partie jouée avant et après ;
   - la partie sans joueur de 5 ans avec l'audit à 0 ;
   - une sauvegarde de la version d'avant qui se charge ;
   - la liste concrète du lot.
6. **Pour finir** :
   - `git commit --only` sur ses seuls fichiers, jamais `git add -A` ni `.claude/launch.json` ;
   - ne pas pousser ;
   - un compte rendu court : fait et pas fait, vérifié et comment, écarts avec la consigne, choix faits seule.

## 4. Lancer la session

`start_session` avec :
- `context: "fresh"`, `use_worktree: false` : même dossier, sur `main`, car l'auteur veut tout sur `main`, jamais de branche ;
- `model: "claude-sonnet-5-5"`, `effort: "medium"`, `permission_mode: "auto"`, `wake_when_done: true` ;
- `name: "lot-xxx"` ;
- `background` d'au moins 80 signes : le jeu, la façon de travailler, les lots déjà faits, la place de celui-ci ;
- `initiation: "user_asked"` quand l'auteur l'a demandé dans son message, ou par une consigne qui court (« quand une mise à jour est finie, tu relances »).

**Une seule session qui écrit sur un même ensemble de fichiers.** Deux lots qui touchent des fichiers différents peuvent tourner ensemble.

## 5. Pendant et après

- Ne pas surveiller : une note arrive quand la session finit son tour. Lire alors son compte rendu en entier (`list_events`), puis passer au skill **verifier-un-lot**.
- **L'application refuse le lancement** (« Start sessions only on the user's own words ») quand le tour vient d'un événement automatique, par exemple la note d'une autre session. Proposer alors la session en carte (`initiation: "own_initiative"`, même consigne, sans `wake_when_done`) et dire à l'auteur qu'un clic suffit.
- **Reprendre** une session coupée (limite d'utilisation) ou à finir : SendMessage à son id `local_…`, avec la liste de ce qui reste, dans l'ordre, plus les corrections demandées. Elle a le contexte : ne pas relancer une session neuve.
- **Une session pose une question** : y répondre si la consigne ou les décisions de l'auteur la tranchent, sinon la poser à l'auteur.
- Le lot suivant ne part qu'une fois le précédent vérifié et en ligne, sauf s'ils touchent des fichiers différents.
