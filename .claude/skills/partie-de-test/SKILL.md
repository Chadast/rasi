---
name: partie-de-test
description: Faire tourner Rasi pour vérifier une version. Couvre la partie jouée du lot T (avant/après un lot) et la comparaison de deux comptes rendus ligne à ligne. Couvre aussi la partie gardée pour l'inspecter, le chargement d'une ancienne sauvegarde, l'audit de la monnaie semaine après semaine et la partie sans joueur. À utiliser dès qu'il faut tester le jeu, comparer deux versions, mesurer l'effet d'un changement ou vérifier qu'une ancienne partie se charge.
---

# Partie de test

L'outil est dans `outils/partie_jouee/`. Son mode d'emploi complet est dans `LISEZMOI.txt` : le scénario, les seuils et la lecture du compte rendu. Ce skill ajoute les gestes qui reviennent à chaque vérification et les pièges déjà rencontrés.

## 1. Servir une version

```bash
python outils/partie_jouee/lancer.py --ref <sha> --port <p>     # en arrière-plan (run_in_background)
```

- **Une version git seulement.** L'outil copie le jeu par `git archive`. Pour tester un travail **non commité**, `git stash create` donne un identifiant qui contient les changements des fichiers suivis, sans toucher à la branche. Un fichier tout neuf n'y entre pas : faire d'abord `git add <fichier>`, sans commiter. Si rien n'a changé, la commande ne rend rien : prendre `HEAD`.
- **Attendre que le serveur soit prêt** avant d'ouvrir la page, sinon la navigation est refusée :
  `until grep -q "Partie jou" <fichier de sortie de la tâche>; do sleep 1; done`.
- **Ports.** Chaque session a sa plage, et deux sessions ne partagent jamais un port. La consigne du lot donne la plage, par exemple 8760 à 8769. Sans consigne, prendre la première dizaine libre au-dessus de 8700.
- **À la fin**, arrêter ses serveurs (TaskStop).

## 2. La partie jouée (1860 → 1863)

- Ouvrir `http://localhost:<p>/index.html?jouer` dans le navigateur intégré. La partie se joue seule, en 15 à 20 secondes aujourd'hui.
- Attendre le compte rendu (en arrière-plan) : `until grep -q "Compte rendu enregistr" <sortie>; do sleep 2; done`. Il est enregistré dans `%TEMP%/rasi_partie_jouee/<p>/compte_rendu.html`.
- **Comparer** avec le script fourni :

```bash
python .claude/skills/partie-de-test/scripts/comparer.py <port_avant> <port_après>    # totaux, puis lignes qui diffèrent
python .claude/skills/partie-de-test/scripts/comparer.py 8723 8725 8724              # plusieurs versions côte à côte
```

- **Lire le détail, pas seulement les totaux.** Deux versions peuvent avoir les mêmes totaux avec des anomalies différentes. Toute anomalie rouge nouvelle doit avoir une explication : soit le lot la veut, soit c'est un défaut à corriger.
- **La durée** (« jouée en N s ») ne se compare qu'entre deux parties jouées dans les mêmes conditions : même machine, panneau du navigateur caché ou visible dans les deux cas. Un écart de ×6 est un vrai ralentissement.
- **Avant/après un lot** : référence = le commit parent du lot (ou la version que la consigne nomme). Jouer les deux copies sur deux ports.

## 3. Garder une partie pour l'inspecter

- `?jouer&jusqua=1862-12-1&garder` : la partie s'arrête à la date donnée et l'état reste en mémoire. Attendre que `gameDate()` ait atteint la date avant d'interroger l'état.
- Le jeu seul (sans scénario) : `http://localhost:<p>/index.html`. La page `compte_rendu.html` n'a pas le jeu chargé : y lancer du code donne « applyState is not defined ».
- Sondes utiles (javascript_tool) :
  - `state.day`, `gameDate()`, `state.audit.lastWeekGap` (0 attendu chaque semaine), `state.audit.totalGap` ;
  - `foreignMetrics(c)` pour chaque pays de `FOREIGN_PROFILE` ;
  - `ministryHtml(id)` pour chaque ministère. `commission`, `construction`, `council` et `governor` n'en sont pas : qu'ils lèvent une erreur est normal ;
  - `SEC_FN.<nom>(id, arg)` pour une seule partie de page ;
  - une fonction se teste en changeant un réglage en mémoire (par exemple `DEMAND.x = 1`), puis en le remettant.

## 4. Une ancienne sauvegarde se charge

1. Dans une partie gardée de la version **d'avant** (port A), envoyer la sauvegarde au serveur. La route ne prend que des `.csv`, mais le contenu est libre :
   ```js
   await fetch('/releve/vieille_sauvegarde.csv', { method: 'POST', body: saveJson() })
   ```
   Le fichier arrive dans `%TEMP%/rasi_partie_jouee/A/releves/`.
2. Le copier à côté de la version **d'après** (port B) :
   `cp "$TEMP/rasi_partie_jouee/A/releves/vieille_sauvegarde.csv" "$TEMP/rasi_partie_jouee/B/releves/vieille_sauvegarde.json"` (créer `releves/` au besoin).
3. Dans B, sur `index.html` sans `?jouer` :
   ```js
   applyState(JSON.parse(await (await fetch('/releves/vieille_sauvegarde.json')).text()))
   ```
   Puis vérifier `state` : la migration a joué une seule fois, sa ligne est au journal (`state.log`), les pages s'affichent sans NaN.
4. La fenêtre de fondation d'une partie neuve peut rester affichée après `applyState` : c'est un reste de la page, pas un défaut.

Une sauvegarde de la même forme (`SAVE_VERSION` identique) sert pour plusieurs vérifications : la garder dans le dossier `releves/` d'un port, pas dans le dossier temporaire de la session, qui peut être vidé.

## 5. L'audit de la monnaie semaine après semaine

```js
const gaps = []; let w = state.week;
for (let i = 0; i < 70; i++) { advanceDay(); if (state.week !== w) { w = state.week; gaps.push(Math.round((state.audit.lastWeekGap || 0) * 100) / 100); } }
gaps   // que des 0
```

**Piège** : `tick()` est l'étape de la **semaine**, et `advanceDay()` celle du **jour**. Appeler `tick()` en boucle fait passer des semaines sans que les jours avancent : l'état devient faux.

## 5 bis. La sauvegarde de 1870 : un vrai test, pas seulement l'audit

`sauvegardes/rasi-1870-01-02.json` (jamais commitée) est une partie où toutes les mécaniques majeures tournent : bourse, centrales, Société, réserve, ports, charrettes, districts, entreprises privées. L'auteur, 6 décembre 2026 : s'en servir pour tester, pas seulement pour l'audit.

À chaque lot qui touche l'économie ou la logistique : charger la sauvegarde dans la version **d'avant** et dans celle **du lot** (même méthode qu'en partie 4, `releves/s1870.json`), faire **26 semaines** dans chacune et relever **chaque semaine** :
- couverture alimentaire des ménages, chômage ;
- caisse de la Société, trésorerie de l'État, écart de l'audit ;
- stock d'outils du pays ; tonnes au port par bien ; navires au mouillage ;
- entreprises fermées ; chantiers arrêtés faute de matériaux ;
- importations de la Société par bien ; achats et ventes de la réserve ;
- et ce que le lot change en propre.

Comparer les deux colonnes semaine par semaine et expliquer chaque écart dans le compte rendu. Le lire avant de mettre en ligne.

## 6. La partie sans joueur

`?sansjoueur&annees=5&nom=sans_apres` : les fondations et les objectifs sont validés tels que proposés, sans scénario. La bande du haut donne les erreurs et l'audit, et `window.PJ_FINI` garde le résultat. Les relevés CSV arrivent dans `releves/` (voir `LISEZMOI.txt`).
