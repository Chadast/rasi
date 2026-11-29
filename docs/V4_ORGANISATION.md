# V4 : organisation du travail et économie de jetons (proposition, 29 novembre 2026)

Statut : **proposition à valider.** Elle complète `PLAN_REPRISE.md` pour les mises à jour V4A (flux), V4B (géographie) et V4C (capital).

## Rôles

| Rôle | Modèle | Tâche | Ce qu'il ne fait pas |
|---|---|---|---|
| **Opus maître** (une seule session) | Opus | Lit `V4_FLUX*.md` (puis V4B, V4C), décide, écrit les briefs, vérifie les résultats, tient le registre | Ne lit pas le code en entier ; n'écrit pas le code courant |
| **Explorateur** | Sonnet (ou plus léger pour une pure recherche) | Lit le code à la demande (`CARTE_DU_CODE.md`, Grep, lecture par plages) et rend à Opus un **rapport technique court** : fichiers, fonctions, appels, risques | Ne modifie rien |
| **Codeurs** | Sonnet | Un codeur par **groupe de fichiers** ; applique le brief, vérifie, commit | Ne sort pas de son brief ; deux codeurs n'écrivent jamais dans le même fichier |

L'orchestrateur est fusionné avec Opus maître : un deuxième Opus relirait le même contexte à plein tarif sans rien ajouter. On ajoute un niveau seulement si l'on constate un problème.

## La portée globale vit dans un fichier

`docs/V4_REGISTRE.md` (à créer à la première tranche) : une ligne par lot avec son état (à faire, en cours, vérifié, publié), les fichiers touchés, la dernière vérification. Opus maître le relit en quelques lignes au lieu de garder l'histoire dans son contexte.

## Regrouper par fichier

Avant chaque tranche : une **matrice lots × fichiers**. Tous les changements d'un même fichier (par exemple `data_production.js`) sont regroupés dans un seul brief, donc un seul codeur et une seule relecture.

Première matrice (**à confirmer par l'état des lieux du code**) :

| Lot | Fichiers probables |
|---|---|
| 1. Moteur d'acteur commun | `data_decision.js` (nouveau), `sim_decision.js` (nouveau), `sim_core.js` (étape `actorsDecide`), `sim_save.js` (version, migration), `index.html` (liste des scripts), `CARTE_DU_CODE.md` |
| 2. Bourse sur les cases | `data_bourse.js` (nouveau), `sim_bourse.js` (nouveau), `sim_core.js`, `sim_market.js`, `sim_logistics.js`, `sim_save.js` |
| 3. Branchement des acteurs | `sim_production.js`, `sim_enterprises.js`, `sim_private.js`, `sim_market.js`, `sim_reserve.js`, `sim_trade.js`, `sim_construction.js`, `data_production.js` |
| 5. Population | `sim_households.js`, `data_population.js`, `data_decision.js` |

## Brief d'un codeur (modèle)

1. Objectif en une phrase.
2. Fichiers autorisés (et fichiers interdits).
3. Fonctions à créer ou modifier, avec leur place dans `tick()`.
4. Règles du jeu à respecter (audit de la monnaie exact, texte en français, `VERSION` si l'état sauvegardé change).
5. Vérification attendue (partie neuve, partie antérieure chargée, audit de la monnaie).
6. Hors périmètre.

## Économie de jetons

- **Lire peu.** Grep puis lecture d'une plage ; jamais `REGLES_DU_JEU.md` en entier (règle du projet).
- **Garder `CARTE_DU_CODE.md` à jour** : elle évite aux explorateurs de relire le code.
- **Cache de prompt** (automatique pour la partie stable du contexte) : garder `CLAUDE.md` court et stable ; ne pas le modifier en cours de session ; éviter les longues pauses dans une même session (le cache expire) ; préférer une session qui avance en continu à plusieurs sessions froides qui relisent toutes le même début.
- **Modèle selon la tâche** : Opus pour la conception, Sonnet pour coder, un modèle léger pour chercher.
- **Briefs courts et précis** : un brief vague oblige le codeur à explorer.
- **Mesurer** : un bilan de consommation par session permet de voir ce qui coûte réellement avant d'optimiser.
