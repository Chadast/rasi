# CLAUDE.md – Jeu « Rasi » (État sous tutelle, 1860-1960)

## Ce qu'on construit

Un jeu de gestion d'État dans le navigateur. Le joueur gouverne **Rasi**, un territoire vierge en forme de cap, sous tutelle internationale, à partir de 1860. Il ne pose pas les bâtiments un par un : il gouverne par des projets, des budgets, des règles et des décisions de ministères. Les flux (matériaux, ouvriers, vivres, argent) sont physiques, à la manière de Workers & Resources. En ligne : rasi-chi.vercel.app.

L'auteur n'est pas développeur : il joue en ligne, puis discute. En cas de doute ou de contradiction, **demander avant de décider**.

## Deux versions du jeu (décision du 16 décembre 2026)

- **`main`** est la version jouable actuelle, en ligne sur rasi-chi.vercel.app. Elle reste telle quelle : correctifs seulement, sur demande de l'auteur.
- **`refonte`** (cette branche) est la copie sur laquelle on reconstruit le jeu en suivant `docs/REFONTE_CONCEPT.md`, dans l'ordre de sa partie « Reconstruire le jeu sur le moteur actuel ». Elle a sa propre adresse : l'aperçu Vercel de la branche.
- Le travail de la refonte se commite et se pousse sur `refonte`, **jamais sur `main`**, et rien ne passe de `refonte` à `main` sans l'accord de l'auteur. Le skill « mettre-en-ligne » vaut ici avec `refonte` à la place de `main`.
- Les sauvegardes sont séparées : clés du navigateur `rasi-refonte-…`, et parties en ligne nommées « Refonte – … » (la liste des parties en ligne de la refonte ne montre qu'elles). La refonte charge toujours une partie de la version actuelle ; l'inverse est refusé dès que `SAVE_VERSION` diffère.

## Où trouver quoi

| Besoin | Fichier |
|---|---|
| Comment le jeu fonctionne, système par système (règles, fonctions, constantes) | `docs/REGLES_DU_JEU.md` : **ne jamais le lire en entier** ; Grep sur un nom de fonction, de constante ou un mot du jeu, puis lire la section |
| Où est le code (52 fichiers, sections, ordre de chargement) | `docs/CARTE_DU_CODE.md` |
| Lots en cours et à venir, règles des sessions de code | `docs/PLAN_REPRISE.md` |
| Conception validée des choix fondateurs et du gouvernement | `docs/V3_CHOIX_FONDATEURS.md`, `docs/V3.md` |
| Journal des mises à jour | `docs/BILAN_MAJ.md` |
| Référence d'origine (non exécutée) | `docs/cahier_des_charges_v2.md` |

## Règles de travail (obligatoires)

- **HTML, CSS et JavaScript vanilla uniquement.** Aucun framework, aucune bibliothèque, aucune étape de build. Si une dépendance semble nécessaire, demander d'abord.
- **Le code est rangé par système, en fichiers à la racine** (carte dans `docs/CARTE_DU_CODE.md`) : `data_*.js` (valeurs et définitions), `sim_*.js` (simulation et sauvegarde), `ui_*.js` (horloge, rendu et interface) ; `index.html` garde l'interface et le CSS. Un ajout va dans le fichier de son système ; un nouveau fichier seulement pour un système nouveau, à signaler, avec sa ligne dans la carte. La liste des scripts (ordre de chargement) et la version unique (`VERSION`) sont dans `index.html` ; en local, ils sont toujours rechargés. Une instruction exécutée au chargement qui lit une autre constante doit venir après elle dans l'ordre des scripts. Les anciens noms `data.js`, `sim.js` et `ui.js` dans les documents désignent le code de ces familles.
- **Pas de sur-ingénierie** : pas de couches d'abstraction, pas de classes génériques inutiles, pas de système de plugins, pas de configuration multiple.
- **Site statique**, déployable tel quel (Vercel). Ne jamais versionner `node_modules`, `dist`, `build`, `.next`.
- **Une étape à la fois** : terminer et faire valider un lot avant de passer au suivant.
- Identifiants du code en anglais ; **tout le texte visible en français**.
- Tout nombre affiché est arrondi ; une personne s'affiche toujours en entier (`fmtP`).
- **Une page tient sur un écran d'ordinateur (1440 × 900), sans défiler.** On y met des grilles et des panneaux côte à côte, les chiffres clés en tête et le détail au clic. La DA papier est un style (filets, tampons, Libre Caslon), pas une longue feuille à lire de haut en bas. L'auteur, le 1er décembre 2026, appelle « péché capital » tout mettre en vertical.
- **Règles du jeu à jour** : un lot qui change une règle met à jour sa section dans `docs/REGLES_DU_JEU.md` (ou en ajoute une, courte, à la fin), jamais ce fichier-ci. `CLAUDE.md` ne reçoit que des règles de travail.
- **Parties antérieures** : un changement de l'état sauvegardé monte `VERSION` (`sim_save.js`) et ajoute une migration qui ne joue qu'une fois, avec une ligne au journal ; une partie d'une version antérieure doit toujours se charger.
- **Bilan et notification** : chaque mise à jour vérifiée puis poussée sur `main` ajoute sa ligne en tête du journal de `docs/BILAN_MAJ.md` (la date, puis ce qui change pour le joueur, en une phrase), dans le même commit ; après le push, une notification à l'auteur (outil `PushNotification`, une ligne en français). Un hook du projet (`.claude/settings.json`, `.claude/hooks/apres-push.js`) le rappelle après chaque push réussi.

## Principes du jeu (le détail est dans `docs/REGLES_DU_JEU.md`)

- **Rien n'arrive par magie** : acheter, c'est importer (commande, navire, déchargement au quai, charrettes jusqu'au chantier) ; les travailleurs arrivent par les canaux d'immigration ; tout blocage est lisible (la fiche dit ce qui manque et pourquoi).
- **Monnaie cohérente** : aucun paiement sans payeur ni receveur, aucun transfert gratuit entre comptes (tout bien qui change de compte est vendu à son prix) ; l'audit de la monnaie doit rester exact chaque semaine.
- **Un tick = une semaine**, l'horloge avance jour par jour ; ordre fixe des étapes de la semaine (`REGLES_DU_JEU.md`, « Boucle de simulation »).
- **Une information, une page** : ailleurs, une ligne de résumé et un lien (`goBtn`).
- **Textes honnêtes** : une option ou une page ne dit que ce que le jeu fait ; ce qui n'existe pas encore n'apparaît pas.
- **Étalon** : travailleur non qualifié (N) = 100 par mois ; salaires N 100, Q 160, T 250, D 400.

## Noms du jeu

États : Rasi (le joueur), Bahari (puissance maritime), Irin (puissance sidérurgique), Agba (ancien État, ouest), Aarin (pays du milieu), Miji (confédération de l'est), Visiwani (nation insulaire). Ethnies de Rasi : Adjedji (fondateurs), Wavisiwani (contractuels), Wakulima (migrants). Noms générés d'inspiration yoruba, wolof, peule, xhosa, swahili, jamais togolais.
