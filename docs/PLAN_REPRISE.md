# Plan de reprise : de la vraie base aux nouveautés de l'archive (21 novembre 2026)

On repart de la vraie base (`main`). On la découpe d'abord en fichiers par système, sans rien changer au jeu (lot R0). Puis on reprend les nouveautés de l'archive ChatGPT une par une, selon tes décisions (`docs/AUDIT_ARCHIVE_CHATGPT.md`, partie 6), avec les corrections de la chaîne commerciale (`docs/AUDIT_CHAINE_COMMERCIALE.md`) et, après tes réponses, la Défense (`docs/V3_DEFENSE.md`). Les lots s'appellent R0, R1… (R pour reprise), pour ne pas les confondre avec les lots de la v3.

## Comment on travaille

- **La discussion maîtresse** (Opus) écrit la consigne de chaque lot ici, puis **vérifie** ce que la session de code a fait (le diff et le jeu dans le navigateur) avant de le mettre en ligne.
- **Une session de code** (Sonnet 5.5, effort moyen) par lot. Tu l'ouvres dans une nouvelle discussion sur ce dossier, avec ce seul message :

  > Lis `docs/PLAN_REPRISE.md`, partie « Règles pour toutes les sessions de code » puis « Lot RX », et fais le lot.

- **Une seule session de code à la fois** au début : elles travaillent toutes dans ce dossier, sur `main`, et deux sessions sur les mêmes fichiers s'écraseraient. Quand deux lots touchent des fichiers différents, la discussion maîtresse dira qu'ils peuvent tourner ensemble.
- Quand la session a fini, reviens dans la discussion maîtresse : « le lot RX est fait ». Je vérifie, je mets en ligne et je t'envoie la notification.

## Règles pour toutes les sessions de code

1. `CLAUDE.md` s'applique en entier (vanilla, texte visible en français, nombres arrondis, rien n'arrive par magie…). Les règles du jeu sont dans `docs/REGLES_DU_JEU.md` (l'ancien contenu de `CLAUDE.md`, depuis le 22 novembre 2026) : une consigne qui cite « `CLAUDE.md`, section X » désigne cette section de `docs/REGLES_DU_JEU.md`. Ne jamais le lire en entier : Grep, puis la section.
2. **Ne lire que les fichiers que le lot nomme**, plus `docs/CARTE_DU_CODE.md` (après R0) pour trouver une fonction. Chercher avec Grep plutôt que lire des fichiers entiers.
3. L'archive ChatGPT (`C:\Users\USER\Downloads\RASI_55_fichiers_expansion_prive_fonds_propres_10pct.zip`) est **une source à lire, jamais à copier en bloc** : elle a perdu des fonctions et changé des réglages sans le dire. La décomprimer dans un dossier à soi, hors du projet. Ne reprendre que ce que le lot demande, et garder tout ce que la vraie base fait déjà.
4. Une partie sauvegardée avant le lot doit se charger : migration au chargement, sans effet la seconde fois, une ligne au journal si le joueur doit le savoir.
5. Mettre à jour la section de `docs/REGLES_DU_JEU.md` qui décrit le système touché (ou en ajouter une, courte), et ajouter la ligne du lot en tête de `docs/BILAN_MAJ.md` (date, puis ce qui change pour le joueur, en une phrase).
6. **Vérifier dans le navigateur** (aperçu « rasi » de `.claude/launch.json`, port 8123) : la partie se charge sans erreur dans la console, le lot fait ce qu'il doit sur une partie neuve et sur une partie chargée, et une partie sans joueur tourne au moins 2 ans sans erreur (voir l'outil de R0).
7. **Commiter sur `main` ses seuls fichiers** (jamais `git add -A`, jamais `.claude/launch.json`), avec un message en français qui dit ce qui change. **Ne pas pousser** : la discussion maîtresse pousse après vérification.
8. Finir par un compte rendu court : ce qui est fait, ce qui ne l'est pas, ce qui a été vérifié et comment, les écarts avec la consigne et pourquoi.
9. En cas de doute sur une règle de jeu, **demander** plutôt qu'inventer.

## Ordre des lots

**La série R est finie** (décision de l'auteur, 30 novembre 2026) : c'était la reprise, de R0 à R14. Les lots qui préparent la V4 s'appellent **BV4-1, BV4-2…** (« before V4 »). R15, la recherche, est devenue le lot BV4-6 (arbres validés le 30 novembre).

| Lot | Contenu | Source | Après | En attente de |
|---|---|---|---|---|
| **R0** | Découper la vraie base en fichiers par système, sans rien changer | disposition de l'archive | — | rien : prêt |
| R1 | Réglages du départ et petites règles (800 colons, épargne, premier navire, passager 115 kg, briques et calcaire, dividende 25 % et distribution exceptionnelle, livraison à 80 %, ordre de l'Intérieur) | archive et tes décisions | R0 | rien (décidé le 21 novembre) |
| R1b | « Bois scié » devient « planches » dans tous les textes visibles (le code garde `sawnWood`) ; délai d'une commande par mer (aller commander, puis la traversée) | tes décisions du 21 novembre | fait avec R3 | rien |
| R2 | Chaîne commerciale : dépôts au départ, faillites, négociants avec le temps, matériaux chez les marchands, licences des commerçants ; zones de commerce de l'archive | audit de la chaîne commerciale | R1 | rien (décidé le 21 novembre) |
| R9a | Choix voulus de l'archive : dotation (120 000, puis 20 % du PIB, au plus 600 000), sièges de la Santé et de la Défense, Veille économique (seul le nom change), recommandations au seul Gouverneur | archive | R8 (mêmes fichiers) | rien : lancé après R8 (décisions du 22 novembre) |
| R11 | Ministères en données et lecture par direction : de 140 pages à environ 94, une direction se lit comme un dossier, une information sur une seule page (`docs/MINISTERES_EN_DONNEES.md`) | archive et tes principes du 22 novembre | R9a | rien : principes validés le 22 novembre, découpage écrit |
| R3 | Financement privé avec délai (1 mois), prêts à mensualité fixe, agrandissements privés avec provision de 10 %, tous les sites ouverts au privé, nouveaux signaux ; avec R1b | archive | R2 | rien |
| R2b | Les commerçants achètent dans les entrepôts (de distribution, polyvalents, ou dédiés au bien), plus directement aux producteurs : sans un tel entrepôt, un bien n'atteint pas le marché | ta décision (fin de R2 ; gardé le 22 novembre) | R3 | rien : consigne complète |
| R2c | Approvisionnement des chantiers publics : commandes par lots de 5 000 renouvelées pour couvrir 6 semaines, plusieurs navires de 100 t ; ouvriers des pistes (la règle « un bien du pays ne s'importe plus » est abandonnée le 22 novembre) | tes décisions (21 et 22 novembre) | R3 (le délai des commandes par mer) | rien : consigne complète |
| R2d | Un bon de commande sur une seule page : plusieurs cases, une quantité par case, un seul bouton ; la page du corps des ouvriers montre chaque semaine où ils travaillent | tes décisions (21 novembre) | rien | rien : consigne complète |
| R2e | Fermes et famine : les sites vivriers protégés à 60 % de la famine, embauche sur le coût normal, la famine appelle les fermes ; bugs du lot T (NaN des invendus, ferme à mi-rendement) ; contractuels de Visiwani en Q au lieu de T, plafond partagé au prorata | tes décisions (21 novembre) | rien | rien : consigne complète |
| R2f | Les petits ordres de transport passent d'abord ; la Société de transport achète ses charrettes au besoin ; les outils des entreprises commandés à la Société nationale sur 1,2 trajet de leur fournisseur, groupés et importés par elle ; mesurer la récolte perdue quand les fermes embauchent des indépendants | tes décisions (21 et 22 novembre) | R9a (`data_institutions_publiques.js` en commun) | rien : consigne complète |
| R2g | Navires et quais : rediriger un navire au mouillage vers un autre port ; deux semaines de mouillage, puis des surestaries payées par Rasi et le navire part seul vers le port qui le déchargera le plus tôt ; un chantier garde le matériau qu'il attend dans son dépôt | tes décisions (22 novembre : « logistique d'abord ») | R2f | rien : consigne complète |
| R2h | Entrepôts : la page dit ce que fait chaque vocation (ce qui entre, qui peut y prendre) ; les biens et les réserves d'un entrepôt se choisissent dans un volet, par catégorie puis par bien | tes demandes (22 novembre) | R2b | rien : consigne complète |
| T | Nouveau format de test : une partie jouée à ta manière sur 3 ans, avec des vérifications à chaque étape et un compte rendu qui montre les erreurs en rouge | ta demande (21 novembre) | rien (outil à part, hors du jeu) | rien |
| R4 | Économies étrangères, relations extérieures, plafond des prêteurs tiré du PIB, routes, biens importables, demande extérieure vérifiée | archive et ta logique des pays (`docs/R4_ECONOMIES_ETRANGERES.md`) | R3 (avant R5, décision du 21 novembre : bœufs et charbon minéral sans effet en attendant) | rien : consigne complète |
| R5 | Élevage et transformation ; secteurs du PIB ; Agriculture regroupée (Agroforesterie : forêts et palmeraies ; Agriculture vivrière ; Élevage) ; noix de palme et huilerie obligatoire, huile rouge alimentaire ; tout ce qui ne s'abîme pas s'importe et s'exporte (viande, lait, poisson et noix de palme non) | archive et tes décisions (21 novembre) | R2e (décision du 21 novembre : sans attendre R11) | place des pêcheries (proposé : leur direction reste) |
| R5b | Demande de vivres des pays avec leur bétail, l'élevage dans le PIB des pays, le commerce des bœufs sur pied, qui voyagent avec leurs vivres selon la durée du trajet | ta demande (21 novembre) | R5 | rien : lancé le 28 novembre (ration de voyage de 3 kg et 12 % du cheptel par an retenus le 22 novembre) |
| R6 | Démographie (naissances, décès, enfants par âge qui deviennent actifs), formation des N en Q en 6 mois, et encadrement : plus de Q permanents dans les sites, contremaîtres au-delà de 10 N (−1 % par N non encadré, au plus −50 % ; bonus de 2 %) ; remplace R9b | archive et tes décisions | R0 (peut tourner avec R5 : fichiers séparés) | rien : consigne complète (18 ans le 21 novembre ; deux tiers d'enfants, bourse de formation, 1 départ par mois, encadrement le 22 novembre) |
| R7 | Arbres de recherche, avec l'apprentissage et l'adoption de la vraie base ; nouvel écran de l'arbre (une frise par arbre) | archive | R6 | rien : lancé le 22 novembre avec les cinq propositions de la section R7 (l'auteur peut en changer pendant le lot) |
| R8 | Logement en briques, consommation de l'administration (20 %), les quatre plafonds annuels aux Finances, réserve stratégique (`docs/RESERVE_STRATEGIQUE.md`) | archive et ta conception | R2 | rien : lancé le 22 novembre (prix de sortie de la réserve : coût d'achat moyen) |
| R10 | Prix, marges et régulateurs : les commerçants règlent leur prix sur le stock, les producteurs décident sur leur marge ; 1 mesurer et voir la chaîne de prix ; 2 une perspective par bien ; 3 coût variable et coût complet ; 4 les producteurs décident sur leur marge (effectif, production, croissance ; chômage technique quand la caisse manque) ; 5 la caisse des entreprises en cascade ; 6 le prix seul sur le stock ; 7 les signaux privés ; 8 les biens périssables | `docs/PLAN_REGULATEURS.md`, `docs/PLAN_CHAINE_PRIX.md`, audit de la chaîne commerciale | R6 | rien : tes réponses du 22 novembre (section R10) ; parties 1 à 4 d'abord, puis 5 à 8 |
| R12 | Commandes groupées : les commerçants envoient leur prévision à la Société nationale sur le délai réel (aller commander, revenir, traverser), et elle groupe les commandes de tous et importe pour eux. **Sans les négociants**, qui vont à la mise à jour du capital (décision du 22 novembre) | ton explication (audit de la chaîne commerciale, point 4) | R2, R10 | **remplacé** par la mise à jour des flux V4 (`docs/V4_FLUX.md`, décision du 28 novembre) : pas de code dans la série R |
| R13 | Ministère de la Défense (anciennement D1 à D6) | `docs/V3_DEFENSE.md` (décisions du 22 novembre, section 6) | R9a, R11 pour l'écran | rien : consigne complète (section R13, deux sessions : R13a puis R13b ; plafond d'effectifs dans les objectifs annuels et par dossier, 28 novembre) |
| R14 | Retour de la partie 1860-1876 : prix sur le stock (4 et 8 semaines), renouvellement d'un contrat international en point d'arrêt avec le surplus net, chercher des acheteurs depuis le Bilan par bien, commerçants « Tous égaux » (R14a) ; vue par case et actions groupées, agrandissements des entreprises publiques dans leur propre boucle avec un niveau visé, Maj + clic pour mettre un chantier en tête de file (R14b) | partie de l'auteur (journal et sauvegarde du 10 septembre 1876) et ses décisions du 29 novembre | R13b (fichiers en commun) | fait : R14a et R14b publiés le 29 novembre ; « Tous égaux » retiré par l'auteur (le monopole des commerçants n'est pas pour maintenant) |
| R15 | Recherche : arbres complets (10 paliers) des 16 bâtiments existants, recherches qui suppriment de l'emploi (cultures, palmeraie, un peu la forêt), recherche lancée depuis l'écran des objectifs, fenêtre de mise en place (1, 2 ou 3 ans), résultat choisi par curseurs | retour de partie de l'auteur (29 et 30 novembre) | R14 | arbres validés le 30 novembre (`docs/ARBRES_RECHERCHE.md`) : codés au lot BV4-6 ; fenêtre et curseurs plus tard |
| BV4-1 | Partie en ligne (Supabase) : connexion par lien e-mail, sauvegardes en ligne compressées, registre statistique (chaque semaine pour le pays, chaque mois pour les cases, sites, sociétés, commerçants, biens et groupes), chemin de jeu (clics, choix) | demande de l'auteur (29 novembre) : étudier ses parties longues | rien | base créée le 29 novembre (projet `rasi`, offre gratuite) ; lancé le 30 novembre |
| BV4-2 à BV4-5 | Bureau du Gouverneur et parapheur, en quatre sessions : alertes par cause et quart des places par type (BV4-2) ; menu Partie, rapport de case au clic, journal flottant (BV4-3) ; parapheur plein écran, pièces, décisions archivées avec leurs conséquences (BV4-4) ; notes trimestrielles, demandes du 15, Mandat, Journal officiel, bureau du Gouverneur réorganisé (BV4-5) | `docs/PARAPHEUR.md` (décisions de l'auteur du 29 novembre) | BV4-2 avec BV4-1 ; BV4-3 après BV4-1 ; BV4-4 après BV4-2 et BV4-3 ; BV4-5 après BV4-4 | rien : lancé le 30 novembre (semaine 1) |
| BV4-6 | La recherche : les 18 arbres complets des bâtiments existants (165 recherches, dont 116 nouvelles), recherches de main-d'œuvre, d'élevage et de forêt, recherche du programme annuel lancée le 1er janvier | `docs/ARBRES_RECHERCHE.md` (validé par l'auteur le 30 novembre) | rien (fichiers séparés de BV4-2) | rien : lancé le 30 novembre |
| BV4-7 | L'immigration par pays : départs selon l'écart de salaire, la guerre et la famine ; part captée par Rasi ; arrivées sur une promesse (le chômage peut monter) ; quais de passagers ; chaque pays voisin par son poste frontière ; réfugiés d'Aarin | `docs/V3_CHOIX_FONDATEURS.md` (modèle par pays validé en V3) et les décisions de l'auteur des 29 et 30 novembre | BV4-4 (sauvegarde) | rien : consigne écrite, lancé le 30 novembre avec BV4-5 (fichiers séparés) |
| Districts A1 à D | Les districts deviennent une administration locale : territoire de 10 km coupé au fleuve, caisse, impôt sur le revenu (2 %), loyers des places, marchés bâtis par le district (A1) ; budget de septembre, dotation votée en octobre, emprunt (A2) ; état civil, police, dispensaire (B) ; cadastre local et impôt foncier à 10 % des loyers (C) ; pistes et entretien des voies (D). Pas un lot BV4 : la dernière mise à jour avant la V4 | décisions de l'auteur du 30 novembre (section « Districts ») | A1, puis A2, B, C, D à la suite (mêmes fichiers) | A1 et A2 : en ligne le 30 novembre ; B : lancé le 30 novembre ; C et D : consignes complètes, **en pause**, à faire avec la V4 la semaine prochaine (décision de l'auteur du 30 novembre) |
| BV4-8 | Le parapheur refait : la pile à gauche (« À décider », « À lire »), la pièce comme une feuille avec la situation, les avis en marge et le visa ; notes du trimestre et Mandat en une pièce chacun ; une recommandation qui revient remplace l'ancienne au lieu de s'empiler | retour de l'auteur du 1er décembre (`docs/PARAPHEUR.md`) | Districts B | fait, en ligne le 1er décembre (20261325) |
| BV4-9 | Le parapheur devient l'onglet Parapheur du bureau du Gouverneur (plus d'écran à part), la feuille prend toute la largeur en deux colonnes, et les Alertes y entrent comme troisième partie de la pile, « À surveiller » | retour de l'auteur du 1er décembre | BV4-8 | consigne écrite, **pas lancée** : l'auteur a arrêté de coder (1er décembre) ; il décide quand |
| BV4-10 | Plus de port attitré : un contrat ou un accord part de tout port d'export du bien, d'abord de celui qui a le stock ; un port d'export ne reçoit la production que pour ce qu'il expédiera. Le PIB compte une exportation à son prix de vente et se lit aussi à prix de 1860 | retour de la partie 1860-1870 (1er décembre) | BV4-8 | fait, en ligne le 1er décembre (20261326) |
| BV4-11 | Les districts bâtissent leurs bourgs (ou demandent une dotation sur 6 mois) ; à sa naissance, un district reçoit la police, les dispensaires et l'état civil de l'État sur son territoire, avec une dotation d'un an de fonctionnement ; l'État ne bâtit plus ces bâtiments sur un territoire de district | retour de la partie 1860-1870 (1er décembre) | Districts B | fait, en ligne le 1er décembre (20261326) ; reste : les contrats par terre (poste frontière K1) ne livrent pas |
| V4A-0 | Le district de la capitale dès 1860 : toutes les règles des districts au premier jour ; sa bourse servira aussi les territoires hors district ; dotation annuelle de fonctionnement pour tous les districts (6 décembre) | décisions de l'auteur du 5 décembre (premier bloc de la mise à jour des flux, `docs/V4_FLUX.md`) | Districts D | vérifié (commits 6b8b183, e5d27ab, 15edf50) ; accepté par l'auteur le 6 décembre (« ça va pour le district » : la trésorerie de l'État plus basse en début de partie, 1 304 fin 1862 contre 49 602, est acceptée) ; à mettre en ligne avec la phase 1 |
| V4A-1a | Phase 1 : la bourse de district et le commerce des unités de production, pour de vrai : stock possédé par établissement, offres vendues une semaine en avance, avances mensuelles des entreprises publiques, outils demandés comme un intrant, importation automatique d'un intrant que personne ne vend ; offres et demandes d'intrants, appariement (offre la moins chère d'abord, contrats partiels), livraison, paiement, transport et commission de 0,1 % ; page « Bourse » | décisions de l'auteur des 5 et 6 décembre ; `docs/V4_FLUX*.md` | V4A-0 (fichiers des districts) | consigne écrite (section V4A-1) |
| V4A-1b | Phase 1 : tous les autres acteurs existants passent par contrat avec leur logique d'aujourd'hui (Société nationale : importation, réserve, exportation ; approvisionnement des entrepôts et commerçants ; bâtiments publics ; chantiers) ; marché interdistrict du week-end | l'auteur, 6 décembre : « tous les acteurs qui existent actuellement passent par contrat » | V4A-1a | à écrire après l'état des lieux de V4A-1a |
| V4A-1c | Phase 1 : créer les nouvelles entités et les brancher à la bourse : la **centrale d'achat public** (tous les bâtiments de l'État), la **centrale d'achat de ville** (approvisionnement des commerçants), la **centrale d'export** (contrats internationaux) ; elles remplacent les chemins de V4A-1b pour ces échanges | l'auteur, 6 décembre : « 1c on crée toutes les nouvelles entités et on les branche : centrale publique, ville et export » | V4A-1b | à écrire après V4A-1b |
| BV4-2 | Partie en ligne : le volet « En ligne » liste toutes les parties du joueur et leurs sauvegardes, pas seulement celle qui est ouverte | l'auteur, 6 décembre : « lance une session juste pour cette mise à jour » (il ne retrouvait pas sa partie 1860-1871 dans un navigateur neuf) | BV4-1 | consigne écrite (section BV4-2) |
| BV4-3 | Partie en ligne : le volet ne montre que les parties qui ont des sauvegardes (plus la partie ouverte), la plus avancée en tête, chacune nommée par sa date de jeu | l'auteur, 6 décembre (capture : 6 parties vides « Partie du 1 janv. 1860 » cachaient la sienne, 8e ligne sous le défilement) | BV4-2 (en ligne, 20261329) | consigne écrite (section BV4-3) |
| V4A-2 à V4A-4 | Phase 2 : corriger les mécanismes qui souffrent du passage par contrat : l'export (V4A-2), la construction (V4A-3), la distribution (V4A-4) | l'auteur, 6 décembre | V4A-1b | à écrire après la phase 1 |

Les lots qui peuvent tourner ensemble (fichiers séparés), une fois R0 fait : R4 avec R6 ; R10 avec R4 ou R6. La discussion maîtresse confirme au cas par cas.

---

## Lot R0 : découper la vraie base, sans rien changer au jeu

### Objectif

Ranger `data.js` (1 730 lignes), `sim.js` (9 985) et `ui.js` (5 241) en fichiers par système, pour qu'une session ne lise plus que les fichiers de son lot. **Le code ne change pas d'un caractère** : mêmes déclarations, mêmes commentaires, même jeu, mêmes pages. Seuls changent : la liste des scripts dans `index.html`, `CLAUDE.md` (règle des fichiers et structure), et un nouveau `docs/CARTE_DU_CODE.md`.

### Disposition

Les noms de fichiers de l'archive, dans son ordre de chargement, pour que chaque nouveauté retrouve ensuite sa place :

- données : `data_core`, `data_population`, `data_production`, `data_diplomatie_exterieur`, `data_freight_logistique_commerce_prix`, `data_projets`, `data_construction`, `data_carte_espace`, `data_research`, `data_institutions_publiques` ;
- simulation : `sim_core`, `sim_map`, `sim_state`, `sim_save`, `sim_logistics`, `sim_trade`, `sim_diplomacy`, `sim_finance`, `sim_labor`, `sim_government`, `sim_construction`, `sim_roads`, `sim_population`, `sim_households`, `sim_market`, `sim_production`, `sim_enterprises`, `sim_private`, `sim_research`, `sim_prospection`, `sim_space`, `sim_alerts`, `sim_journal`, `sim_plan` ;
- interface : `ui_clock_view`, `ui_dialogs`, `ui_map`, `ui_panels`, `ui_directions_research`, `ui_secretariats`, `ui_bureaux`, `ui_prospection`, `ui_finance`, `ui_economy`, `ui_enterprises_trade`, `ui_contracts`, `ui_labor_goods`, `ui_summaries`, `ui_catalog_projects`, `ui_sheets`, `ui_actions`, `ui_main`.

Pas de `research_reference_audit.js` ni de `research_effects.js` : ce sont des nouveautés de l'archive (lot R7). Un fichier de la liste qui ne recevrait aucune déclaration de la base n'est pas créé. La feuille de style reste dans `index.html`. Les fichiers vont à la racine du projet, comme aujourd'hui.

### Méthode (par un script, pas à la main)

1. Décompresser l'archive dans un dossier à soi, hors du projet. Relever, pour chacun de ses fichiers `.js`, les noms qu'il déclare au premier niveau (`function`, `const`, `let`, `var`, `class`).
2. Couper chaque fichier de la base en **instructions de premier niveau**. Une instruction emporte les commentaires et les lignes vides qui la précèdent (les titres de section `// ---------- … ----------` vont avec l'instruction qui les suit). Le découpeur doit suivre les chaînes, les gabarits `` `…${…}…` `` imbriqués, les expressions régulières et les commentaires, pour ne compter que les accolades et parenthèses du code. Le code de la base est mis en forme de façon régulière (premier niveau en colonne 0, corps indentés), ce qui permet de contrôler le découpage.
3. Envoyer chaque instruction dans le fichier de l'archive qui déclare le même nom. Une instruction dont le nom n'existe pas dans l'archive, ou qui n'a pas de nom (boucle, appel ou affectation exécutés au chargement), suit l'instruction qui la précède dans la base.
4. Dans chaque fichier, garder l'ordre de la base. Mettre en tête de chaque fichier deux ou trois lignes de commentaire (en français) qui disent ce qu'il contient.
5. **Ordre au chargement** : une instruction exécutée au chargement (hors d'une fonction) qui lit une constante doit venir après elle dans l'ordre des scripts. Si le découpage casse cela (erreur `ReferenceError` ou `Cannot access … before initialization` au chargement), déplacer cette seule instruction dans le fichier de ce dont elle dépend, juste après, et le noter dans le compte rendu.
6. Dans `index.html`, remplacer `['data.js', 'sim.js', 'ui.js']` par la liste des nouveaux fichiers dans l'ordre de chargement ; garder le chargeur et la version unique (`VERSION`, à changer) ; en local, toujours rechargés.
7. Supprimer `data.js`, `sim.js` et `ui.js`. Ne garder dans le projet aucun script de découpage (il reste dans le dossier de travail de la session).

### Vérifications (toutes obligatoires, résultats dans le compte rendu)

1. **Code identique** : un script compare les instructions des nouveaux fichiers (sans leurs commentaires d'en-tête) à celles de la base : même nombre, chacune identique au caractère près.
2. **Chargement** : la partie se lance sans erreur dans la console (aperçu « rasi »).
3. **Partie identique** : servir une copie de la base (`git show HEAD:data.js`, `sim.js`, `ui.js`, `index.html` dans un dossier temporaire, avec un serveur sur un autre port ; ajouter une entrée temporaire à `.claude/launch.json` et l'enlever avant de commiter). Dans les deux versions, dans la console : `setSpeed(0); newGame();` puis, jour après jour pendant 3 ans, `autoFound(); autoPlan(); if (state.namingDistrict) nameDistrict(state.namingDistrict, '', ''); advanceDay();` (par tranches, pour ne pas bloquer la page), et à la fin de chaque année une empreinte de `JSON.stringify(state)`. Les trois empreintes doivent être identiques. Garder ce petit outil de partie sans joueur dans le compte rendu : les autres lots s'en serviront.
4. **Pages identiques** : après ces 3 ans, ouvrir chaque page de chaque bureau (chaque ministère, chaque direction, chaque page ; institutions et Chantiers compris) dans les deux versions et comparer leur HTML. La base en a 152 ; toutes doivent être identiques.
5. **Sauvegarde** : une partie sauvegardée par la base se charge dans la version découpée.

### Documents

- **`docs/CARTE_DU_CODE.md`** : une ligne par fichier (ce qu'il contient, en français, et son nombre de lignes), puis, par fichier, ses titres de section ; et la règle « où mettre quoi » pour un ajout. C'est ce que liront les sessions suivantes à la place du code.
- **`CLAUDE.md`** : la règle « Trois fichiers de code seulement » devient : le code est rangé par système (voir `docs/CARTE_DU_CODE.md`) ; un ajout va dans le fichier de son système ; un nouveau fichier seulement pour un système nouveau, à signaler ; la liste des scripts et la version unique sont dans `index.html`. Mettre à jour « Structure des fichiers ».
- **`docs/BILAN_MAJ.md`** : « Rien ne change en jeu : le code est rangé en N fichiers, un par système. »

Commit : « Lot R0 : … », sur `main`, sans pousser.

---

## Lots R1 à R11 : consignes courtes

La discussion maîtresse complète chaque consigne (fichiers exacts, d'après `docs/CARTE_DU_CODE.md`) quand vient son tour. Les fichiers ci-dessous sont ceux de la disposition de R0.

### R1 — Réglages du départ et petites règles (consigne complète)

Tout est décidé (21 novembre). Sept changements, chacun petit ; ne rien changer d'autre.

1. **800 colons** : `START.colonists` 800 (`data_core.js`). Fondateurs (`data_population.js`, groupe `founders`) : **168 N** (Q 20, T 5, D 7 inchangés : 200 actifs), **600 personnes à charge**, épargne **3 mois de revenu N par actif** = 200 × 300 = **60 000** (corriger le commentaire, qui parle encore de 72 000). Vérifier que la population de départ fait bien 800 partout (case de débarquement, groupes, logement de départ, barre du haut).
2. **Premier navire** : `START_STOCK` = **300 sacs de vivres et 30 caisses d'outils** (`data_core.js`). Les vivres restent à 300 : avec 800 colons, la crise des vivres du début est voulue.
3. **Poids d'un passager : 115 kg** : `tons: 0.115` pour les colons et les travailleurs sous contrat (`data_production.js`, `GOODS`). Vérifier où ce poids compte (place sur les navires, déchargement au quai) et le dire dans le compte rendu.
4. **Intérieur : Administration territoriale avant Immigration**, dans les directions (`DIRECTIONS.interior`, `data_institutions_publiques.js`) et dans le classeur (`SECRETARIATS.interior`, `ui_secretariats.js`) ; les flèches du clavier suivent l'ordre.
5. **Briques et calcaire selon la nature, plus selon le lieu.** Remplace « la pierre suit le lieu » (`BUILDING.stone`, `data_construction.js` ; `urbanCell`, `stoneSpec`, `placeStone`, `sim_production.js`, et leurs appels dans `sim_construction`, `sim_enterprises`, `sim_plan`, `sim_private`, `ui_actions`). Règle : un **bâtiment** (des murs) se bâtit en **briques**, une **infrastructure** en **calcaire**, où qu'ils soient. Classement validé :
   - briques : les **ateliers** (`workshop` : fosse de sciage, charbonnerie, briqueterie, bas fourneau, forge, savonnerie) et les **entrepôts** (bâtiment, niveaux, extensions) ; les bureaux et sièges sont déjà en briques ;
   - calcaire : les **ports, quais et docks** (y compris « Agrandir les docks », niveaux et extensions des docks d'un port), les **routes** ;
   - inchangés : les sites de terre (forêt, palmeraie, ferme), carrières et mines, pêcheries (leur bâtiment n'a pas de pierre).
   La conversion se fait à valeur égale au prix mondial (comme aujourd'hui : 1 t de calcaire vaut 1/6 de millier de briques). Plus rien ne dépend de la case (bourg ou campagne). Un chantier déjà commandé garde ses quantités ; un brouillon ou un chantier prévu au programme prend la nouvelle règle. Mettre à jour les textes qui parlent de « en ville » ou « dans la campagne » (catalogue, fiche de projet, boutons « Agrandir »).
6. **Dividende des entreprises publiques : 25 %** (`ENTERPRISE.dividendRate`, `data_production.js` : partie neuve ; une partie antérieure garde le taux réglé par le joueur). **Distribution exceptionnelle** (`sim_enterprises.js`, avec le dividende du mois) : quand la trésorerie d'une entreprise publique (Société de distribution et Société de transport comprises) atteint **6 mois de son chiffre d'affaires** (moyenne mensuelle des ventes sur les 6 derniers mois ; rien sans 6 mois d'historique), elle en verse **la moitié** au Trésor ; jamais tant qu'elle a une avance du Trésor. Réglages dans `data_production.js` (`ENTERPRISE.exceptionalMonths: 6`, `exceptionalShare: 0.5`). Une ligne au journal et au journal des choix ; la ligne « dividendes » de la fiche d'entreprise et des comptes annuels la compte.
7. **Contrat « bien livré » à 80 %** : `deliveredOk: 0.8` (`data_diplomatie_exterieur.js`), commentaire : 80 % laissent au privé de quoi livrer le reste.

Mettre à jour `CLAUDE.md` là où ces règles sont écrites (départ 1860, « La pierre suit le lieu » dans « Bâtiments », dividende, contrats) et `docs/BILAN_MAJ.md`. Vérifier : partie neuve (800 colons, 30 caisses, Intérieur dans le bon ordre, un atelier en briques à la campagne, un port en calcaire en ville), partie chargée d'avant le lot, et 2 ans de partie sans joueur sans erreur (outil de partie sans joueur de R0, dans `C:\Users\USER\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_96b320de-2e8a-4f5f-b2a7-e4f4c0be287f\outil_partie_sans_joueur\` : lire son `LISEZMOI.txt`). Dire dans le compte rendu ce que deviennent les vivres les 6 premiers mois.

Fichiers : `data_core`, `data_population`, `data_production`, `data_construction`, `data_institutions_publiques`, `data_diplomatie_exterieur`, `sim_production`, `sim_construction`, `sim_enterprises`, `sim_plan`, `sim_private`, `ui_actions`, `ui_secretariats` (et le fichier de la fiche d'entreprise si la ligne des dividendes s'y affiche).

### R1b — « Planches » et délai des commandes par mer

À faire **dans le même lot que le prochain lancé après R2** (décision du 21 novembre : sans doute R3), comme un point de plus de sa consigne.

Décidé le 21 novembre : « bois scié » est vilain, on dit **planches** partout où le joueur lit (noms des biens dans `GOODS`, catalogue, fiches, pages, journal, recommandations, alertes, infobulles, en-têtes du journal des choix). Accords à vérifier (« les planches », « des planches », « 300 t de planches »). Le code garde son identifiant `sawnWood` ; une partie sauvegardée ne change pas. Mettre à jour `CLAUDE.md` et les documents de `docs/` qui décrivent le jeu, et `docs/BILAN_MAJ.md`. Vérifier par une recherche qu'aucun « bois scié » ne reste dans un texte visible, puis afficher les bureaux qui en parlent.

**Délai d'une commande par mer** (décidé le 21 novembre, précisé le même jour) : pour acheter par mer, il faut aller dans le pays d'en face passer la commande, puis revenir avec la marchandise. On le modélise ainsi :
- **par mer**, une importation attend d'abord une traversée « commande en cours » (le voyage de commande), puis le navire chargé traverse : le délai fait deux traversées (Visiwani 2 semaines, Bahari 8, marché lointain 14). La liste des navires montre les deux étapes. Le **fret ne change pas** (seul le navire chargé le paie : doubler le fret tuerait des filières d'export) ;
- un **contrat d'achat en fourniture régulière** a une commande permanente : sa cargaison du mois part sans voyage de commande (une seule traversée) ;
- **par terre**, le poste frontière fait passer l'information (la commande se passe au poste) : le délai reste celui d'aujourd'hui ;
- le **cabotage** et les **exportations** ne changent pas. Le cabotage attend la mise à jour des navires : un navire ne repart pas à vide, celui d'un contrat d'achat régulier pourra repartir avec les exportations de Rasi.

Vérifier ce qui dépend de ce délai (prévision de la Société nationale, licences « traversée longue » au-delà de 6 semaines, commandes spéciales, échéances des chantiers, alertes de pénurie) et le dire dans le compte rendu.

### R2 — Chaîne commerciale (consigne complète)

Tout est décidé (21 novembre) : `docs/AUDIT_CHAINE_COMMERCIALE.md`, points 1 à 5, et sa section « Décisions du 21 novembre ». Le point 6 (prix et effectifs qui oscillent) n'est **pas** dans ce lot (c'est R10) : ne touche ni à `DOMESTIC_PRICE` ni à `STAFFING`. Les commandes groupées et les négociants reconçus sont R12 : ne les commence pas. Sept changements :

1. **Deux zones au marché : boutiques et dépôts** (repris des « zones de commerce » de l'archive). Boutiques (5 t) pour les vivres et les biens de consommation, dépôts (50 t) pour les matériaux : deux capacités séparées et deux files de candidats (`shopQueue`, `depotQueue`). Un commerçant ne prend de places que dans la zone de sa spécialité (marchand de matériaux aux dépôts, les autres aux boutiques), aussi pour une place en plus ou une place rendue. La spécialité « bois et matériaux » s'élargit comme dans l'archive : bois brut, bois scié, calcaire, briques, argile, outils (pas le lait ni la viande : R5). Une alerte quand une file attend dans une zone pleine (« construire une extension de la zone correspondante »). Les extensions existent déjà (`marketShops` : 10 boutiques, `marketDepots` : 2 dépôts). Référence : archive `sim_market.js` (l. 140-210, 420-500), `sim_alerts.js` (l. 200-210).
2. **Deux dépôts au départ** : `MARKET.capitalDepots: 2`, le marché de la capitale naît avec 20 boutiques et 2 dépôts (`createMerchants`, `ensureMarket`). Parmi les 10 commerçants de départ : 8 en boutiques (500 chacun, spécialités tirées comme aujourd'hui, le stock apporté `START_MARKET` réparti entre eux comme aujourd'hui) et **2 marchands de matériaux** qui prennent les deux dépôts, avec **1 000** chacun (`MERCHANTS.depotCapital: 1000` : la moitié d'un dépôt et 3 mois de frais ; un candidat marchand de matériaux qui entre plus tard apporte aussi 1 000, plus le droit d'entrée). `TRADERS.startCash` passe de 5 000 à **6 000** (8 × 500 + 2 × 1 000).
3. **Faillites plus douces**, comme les sociétés privées : **six mois de grâce** après l'installation (aucune sortie ; la place reprise pour loyers impayés reste) ; ensuite, sortie après **six mois de pertes d'affilée** (marge du mois moins loyers, vendeurs et son propre salaire) ou quand son patrimoine (stock compté à 50 %) passe sous zéro. La sortie « sans vente » passe de 8 à **26 semaines** (`exitNoSalesWeeks`). La règle « sous la moitié du capital de départ » (`exitBelow`) disparaît. Réglages dans `MERCHANTS` (`graceMonths: 6`, `lossMonths: 6`). Mettre à jour les textes qui expliquent la sortie.
4. **Les matériaux passent par les marchands.** Les **ménages** (construction et entretien des places de logement : `availableNear`, `priceNear`, `placeCostAt`, `sim_households.js` l. 100-165) et les **sociétés privées** (leurs chantiers et agrandissements ; l'archive le faisait en dernier recours, `buyFromPrivateDepots`, `sim_private.js` l. 100-130 et `sim_construction.js` l. 397 : ici c'est la voie normale) achètent leurs matériaux chez les marchands de matériaux du marché qui sert leur case (même règle que les vivres), au prix du marchand ; sans marchand, ou sans stock, au comptoir de dépannage de la Société nationale à +25 % (`MARKET.rushRelief`), depuis les entrepôts à portée comme aujourd'hui. Les marchands de matériaux se réassortissent à la Société nationale et aux producteurs, comme les marchands de vivres ; ce qu'ils ne trouvent pas entre dans la prévision de la Société. La demande de matériaux qu'ils ne servent pas compte dans la demande non servie du marché (qui fait entrer de nouveaux marchands de dépôt). **Ne changent pas** : l'État (chantiers publics, entreprises publiques, camps) passe par la Société nationale et la logistique ; les intrants des ateliers (publics et privés) restent livrés par les sites et les entrepôts. Le logement coûtera 10 à 14 % de plus (la marge) : c'est voulu.
5. **Négociants en pause** : plus aucun commerçant ne devient négociant (`MERCHANTS.negociants: false` ; le code reste, pour la mise à jour du capital). Dans une partie antérieure, les négociants redeviennent commerçants, avec une ligne au journal. Les pages qui comptent les négociants affichent 0 ou ne les montrent plus ; la colonne du journal des choix reste.
6. **Licence de commerçant avant la demande non servie** : un bien importable ne compte dans la demande non servie d'un marché (`unservedGoods`, entrée des candidats) que si les commerçants ont une licence accordée pour lui, ou si sa famille est en régime libre (`regimeOf`). Sinon, cette demande dépose une demande de licence « Commerçants » pour ce bien au Commerce (le dossier existe, `sim_trade.js` l. 170-220 : 3 mois de besoins, pas de nouvelle demande 4 semaines après un refus) ; le candidat ne vient qu'une fois la licence accordée. Dans les textes visibles, deux noms (décision de l'auteur) : **licence d'importateur** (la Société nationale, seule importatrice) et **licence de commerçant** (le droit de vendre un bien importé, que la Société importe sur la prévision des commerçants). Le droit d'entrée de 100 payé par un candidat ne change pas ; si un texte le confond avec la licence de commerçant, le signaler dans le compte rendu sans rien renommer.
7. **Suivi des échanges par marché** (archive) : par marché et par bien, chaque semaine, la demande, les ventes, la demande non satisfaite et les recettes (`tradeWeek`), et le réassort demandé, reçu, acheté aux producteurs, acheté à la Société, non obtenu, transmis à la prévision de la Société (`supplyWeek`), gardés 52 semaines. Commerce › Marché intérieur › « Marchés et commerçants » (`merchantsHtml`) : le tableau des capacités (boutiques et dépôts occupés, libres, files), puis, par marché, les échanges des 4 dernières semaines en deux tableaux (boutiques, dépôts) avec la couverture du stock des commerçants, puis les commerçants avec leur zone. Une information, une page : si la page devient trop longue, une page « Échanges par marché » dans la même direction, pas une copie ailleurs. Référence : archive `sim_market.js` (l. 160-210, 320-365), `ui_enterprises_trade.js` (l. 114-190).

**Parties antérieures** (une seule fois, sur le modèle de `migrateCommerceZones` de l'archive, `sim_enterprises.js` l. 612-651) : chaque marché reçoit ses deux files (l'ancienne file se partage selon la spécialité) ; le marché de la capitale reçoit 2 dépôts s'il n'en a aucun ; un marchand de matériaux passe ses places aux dépôts (le marché gagne des dépôts si son stock dépasse la capacité convertie), les autres aux boutiques ; la grâce compte depuis l'installation de chaque commerçant (installé depuis plus de 6 mois : pas de grâce), les pertes se comptent à partir du chargement ; les négociants redeviennent commerçants.

**Documents** : `CLAUDE.md` (jalon 7, « Patch prix intérieurs » lot B pour la sortie, « v2 finale » lot 6 pour les négociants, « Soupape des importations » pour les licences, et une section « Lot R2 » à la fin), `docs/AUDIT_CHAINE_COMMERCIALE.md` (« fait dans R2 » sous les points 1 à 5), `docs/CARTE_DU_CODE.md` (fonctions nouvelles ou déplacées), `docs/BILAN_MAJ.md`, `VERSION` dans `index.html`.

**Vérifier** (chiffres dans le compte rendu) :
- partie neuve : 20 boutiques et 2 dépôts à la capitale, 8 + 2 commerçants, 6 000 ;
- 78 semaines sans joueur, comme l'audit (outil de partie sans joueur de R0, dans `C:\Users\USER\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_96b320de-2e8a-4f5f-b2a7-e4f4c0be287f\outil_partie_sans_joueur\` : lire son `LISEZMOI.txt`) : les deux marchands de matériaux sont-ils encore là à la semaine 78, et ce qu'ils ont vendu (aux ménages, au privé) ; aucun négociant ; pas de marchand de biens de consommation qui entre et sort en boucle ; une demande de licence de commerçant apparaît-elle pour les biens de consommation ; places de logement bâties et leur coût, face à la même partie avant R2 ;
- une partie sauvegardée avant R2 se charge (migration) ;
- 3 ans sans joueur sans erreur ; toutes les pages du Commerce s'affichent.

**Fichiers** : `data_freight_logistique_commerce_prix`, `sim_market`, `sim_households`, `sim_private`, `sim_construction`, `sim_trade`, `sim_state`, `sim_alerts`, le fichier des migrations (`sim_save` ou `ensureMoneyState` dans `sim_finance`), `ui_enterprises_trade`, `ui_secretariats` si une page s'ajoute. Archive en lecture seule : `C:\Users\USER\Downloads\RASI_55_fichiers_expansion_prive_fonds_propres_10pct (1)\`.

### R2b — Les commerçants achètent dans les entrepôts (décision de l'auteur, fin de R2, gardée le 22 novembre)

Aujourd'hui, un commerçant réassortit sa place de marché en achetant à la Société nationale et directement aux producteurs (`docs/REGLES_DU_JEU.md`, « Licence de commerçant », et la note « À venir (patch commerçants) » du lot R3). La décision :

1. **Un commerçant n'achète plus directement aux producteurs, mais dans les entrepôts** : le stock d'un producteur (entreprise publique ou privée) qui est dans un entrepôt de **distribution**, **polyvalent** (il reçoit et distribue, c'est la vocation par défaut) ou **dédié** à ce bien. Il le paie au producteur, à son prix (aucun transfert gratuit), et le transport de l'entrepôt au marché suit la règle actuelle (l'acheteur depuis l'entrepôt).
2. **Un entrepôt de collecte ne vend pas aux commerçants** ; le stock resté sur un site non plus.
3. **Sans un tel entrepôt, un bien n'atteint pas le marché.** Le blocage est lisible : Commerce › Marché intérieur dit, par bien, d'où viennent les achats des commerçants (Société nationale, entrepôts) et les biens qu'aucun entrepôt de distribution n'offre, avec un lien vers Transports › Entrepôts.
4. La Société nationale et la prévision qu'elle reçoit des commerçants ne changent pas.

**Parties antérieures** : rien à migrer si l'état sauvegardé ne change pas ; sinon `SAVE_VERSION` monte, avec une migration qui ne joue qu'une fois et une ligne au journal.

**Vérifier** : partie jouée du lot T avant et après (le scénario joue comme l'auteur : entrepôt en deuxième, outils, contractuels Q) : demande des ménages non servie, couverture alimentaire, faillites de commerçants et de producteurs, invendus des producteurs, rouges par sorte ; aucune anomalie de plus sans explication, toutes les pages s'affichent ; partie sans joueur de 5 ans (audit de la monnaie exact) ; une partie sauvegardée avant le lot se charge.

**Fichiers** : le réassort des commerçants (`sim_enterprises.js`, `sim_market.js` ou `sim_trade.js`, à trouver par Grep), la vocation des entrepôts (`whAccepts`), les pages du Marché intérieur ; `docs/REGLES_DU_JEU.md` (la note « À venir (patch commerçants) » devient la règle), `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`, `VERSION`.

### R2c — Approvisionnement des chantiers publics (décisions du 21 novembre)

Aujourd'hui, un chantier public réclame chaque semaine ce qu'il consommera dans les 8 semaines qui viennent (flux tendus), et jamais plus de 100 t d'un même bien n'est en mer à la fois : un gros chantier attend des semaines ses cargaisons successives. Tes décisions :

1. **Commandes par lots de 5 000** (en valeur, au coût rendu). Au lancement, le chantier commande un lot de 5 000 de matériaux, réparti entre ses matériaux au prorata de ce qui lui reste à recevoir (un chantier qui a besoin de moins commande tout). À la réception d'un lot, il regarde si ce qu'il a sur place et en route couvre ses 6 prochaines semaines de travail (le temps d'un aller-retour à Bahari : aller commander, puis traverser) ; sinon il commande un nouveau lot de 5 000, et ainsi de suite. La règle : un chantier ne doit jamais finir 6 semaines de travaux et se trouver à court. Le lot se sert d'abord dans le stock du pays (l'entrepôt le plus proche), puis dans la production du pays, puis à l'importation. À préciser au code : les vivres des camps gardent leur règle.
2. **100 t par navire, plusieurs navires** : « jamais plus de 100 t d'un même bien en mer » devient « au plus 100 t par navire » ; un lot plus lourd part sur plusieurs navires à la fois.
3. **Abandonné le 22 novembre** (l'auteur : « oublie "du pays" ») : la règle « un bien produit dans le pays ne s'importe plus pour les chantiers publics » ne se fait pas. Les lots se servent dans le stock du pays, puis dans sa production, puis à l'importation, comme au point 1.
4. **Ouvriers des pistes** (constat) : un segment de piste prend jusqu'à 25 N et 2 Q (`ROAD.maxWorkers`), plus que tout autre chantier (le port : 15 N) ; les ouvriers vont aux chantiers dans l'ordre de la file, chacun jusqu'à son maximum : deux pistes en tête de file prennent 50 N, tout le corps, et les autres chantiers n'ont plus personne. Pas de règle pour les 16 N d'avant le siège (le bureau des ingénieurs est toujours le premier bâtiment). **Décidé (21 novembre)** : pas de règle nouvelle. Les Travaux publics recrutent davantage (c'est aussi un moyen de lutter contre le chômage), et la page du corps montre chaque semaine où sont ses ouvriers (lot R2d). Constat du lot T : le goulot est le Q plus que le N (« les ouvriers Q du corps sont tous pris » pendant des mois, les sièges attendent).

### R2d — Bon de commande unique et déploiement du corps (décisions du 21 novembre)

**Constat** : la fiche d'un chantier en préparation (`projectSheetHtml` quand `p.status === 'draft'`, `ui_sheets.js`) est découpée en quatre pages (présentation et emplacement, Matériaux, Ouvriers et logement, Coûts avec le bouton « Commander ») ; on ne commande qu'un chantier, sur une case, à la fois. Pour dix fermes, il faut dix fois préparer, choisir la case, aller à la dernière page et commander. La carte est petite aujourd'hui ; quand elle sera grande, ce sera pire.

1. **Un bon de commande sur une seule page**, qui remplace la fiche de préparation (et ce qui la découpe en pages : elle ne l'est plus). De haut en bas :
   - ce que fait le bâtiment (une ligne) ;
   - par unité : coût prévu, matériaux, travail par qualification et effectif maximal, durée minimale, retour en or ;
   - la liste des **emplacements** (point 2) ;
   - les totaux (nombre de chantiers, coût, matériaux), l'effet hors programme pour le total (`offProgramImpact`), puis un seul bouton « Commander N chantiers » (ou « Lancer », pour un chantier d'entreprise) et « Abandonner ».
2. **Plusieurs cases, une quantité par case** :
   - la case choisie sur la carte (ou celle du bouton de la fiche de case, du gisement) remplit la première ligne ;
   - « Ajouter une case » passe à la carte pour en choisir une (comme « Choisir sur la carte… » aujourd'hui, `startPick`), puis revient au bon ; pendant le choix, les cases déjà retenues sont marquées sur la carte ;
   - chaque ligne : la case (nom, terrain, distance des logements, camp nécessaire ou non, ce qui bloque s'il y a lieu, `siteError`), la quantité (champ nombre, 1 par défaut, au plus ce que la case peut recevoir : terre libre, un seul par case pour les bâtiments uniques, gisement), et une croix ✕ pour la retirer ;
   - la même case choisie deux fois ne fait qu'une ligne ; un bâtiment unique (siège, bâtiment d'institution, avant-poste…) n'a qu'une case et une quantité de 1 ; la route garde sa fiche à elle.
3. **Commander** : un chantier ordinaire par unité, ligne par ligne dans l'ordre de la liste (pierre fixée par `placeStone`), chacun lancé comme aujourd'hui (`launchProject`) : ils entrent dans la file des Travaux publics dans cet ordre ; les chantiers d'entreprise démarrent comme aujourd'hui. Si l'un ne peut pas partir (la case ne convient plus), les autres partent et le message dit lequel et pourquoi. Le journal des choix note une seule ligne (« commande : 10 fermes vivrières, G17 × 4, G15 × 3, H16 × 3 »). Les objectifs annuels (`createPlannedProject`) ne changent pas.
4. **Où travaille le corps**, Travaux publics › Corps des ouvriers, sous le tableau du personnel :
   - « Cette semaine » : une ligne par chantier public, dans l'ordre de la file (rang, chantier, case, N au travail face à son plafond, Q au travail face à son plafond, technicien de chantier, état : au travail, attend des ouvriers N ou Q, attend des matériaux, suspendu) ; puis « sans chantier (inscrits, sans salaire) » et « renvoyés rappelables » ; un clic sur un chantier ouvre sa fiche ;
   - « Les 8 dernières semaines » : une ligne par semaine (N et Q au travail, sans chantier, chantiers servis, chantiers qui attendaient des ouvriers N ou Q), tirée d'un petit relevé hebdomadaire écrit à l'étape du corps (8 semaines gardées) ;
   - les actifs libres par qualification restent en dessous (le goulot du Q se voit).

Pas de règle nouvelle pour répartir les ouvriers (R2c, point 4). Hors du lot : le lot R2c (approvisionnement par lots de 5 000), les règles d'embauche des sites.

**Vérifier** sur une copie du jeu, dans le navigateur intégré : commander 10 fermes vivrières sur 3 cases (4, 3, 3) donne 10 chantiers dans la file, dans l'ordre ; une quantité au-delà de ce que la case reçoit est ramenée avec un message ; une case qui ne convient pas le dit ; l'effet hors programme porte sur le total ; un siège n'accepte qu'une case ; la page du corps montre les chantiers et, après quelques semaines, les 8 dernières semaines ; la partie jouée du lot T avant et après : aucune anomalie de plus, toutes les pages s'affichent ; une partie sauvegardée avant le lot se charge.

**Fichiers** : `ui_sheets.js`, `ui_actions.js`, `ui_catalog_projects.js`, `ui_map.js` (marques des cases retenues), `ui_secretariats.js` (page du corps), `sim_construction.js` ou le fichier de l'étape du corps (relevé hebdomadaire) ; `CLAUDE.md`, `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`, `VERSION` dans `index.html`.

### R2e — Fermes et famine, contractuels Q (décisions du 21 novembre)

**Pourquoi** : dans la partie de l'auteur (doctrine mixte), quatre fermes vivrières n'ont jamais embauché ; dans la partie jouée du lot T, un sac coûte de 150 à 245 à produire pour 147 de prix. La stratégie de l'auteur pour les cinq premières années : asseoir une base fiscale avec les vivres et le bois (25 fermes, 500 actifs, 5 000 d'impôt sur le revenu à 10 %), puis exporter par les industries nées. Les fermes doivent donc gagner leur vie, et une famine doit pousser les fermes à embaucher, pas les freiner. Aujourd'hui, la famine baisse la productivité de tous (jusqu'à 50 %, `HEALTH.famineProductivity`), le coût d'un sac passe au-dessus du prix, et la règle « marge unitaire négative : on n'embauche pas » (`staffAdjustMonth`) bloque toute embauche : la famine s'entretient.

1. **Les sites vivriers protégés de la famine** (`HEALTH.famineFoodShield` 0,6, décision de l'auteur : « 50 à 60 % », pris à 60 %) : les fermes vivrières et les pêcheries (leurs ouvriers mangent sur place) ne perdent que 40 % de ce que la famine retire aux autres. Au pire de la famine (50 % ailleurs), elles gardent 80 % ; à 46 % de couverture alimentaire, environ 91 % au lieu de 79 %. Les fièvres ne changent pas. Les ranchs du lot R5 suivront la même règle.
2. **Embaucher sur le coût normal** (`staffAdjustMonth`, `recentUnitCost`) : la marge qui décide d'embaucher se calcule sur le coût normal du site, c'est-à-dire ses charges divisées par ce qu'il aurait produit sans les causes passagères (famine, fièvre, outils manquants, formation). Une ferme rentable en temps normal continue d'embaucher. Piste : garder chaque semaine, à côté de la production, la production normale dans `ucHist`.
3. **La famine appelle les fermes** : tant que la couverture alimentaire est sous 80 % (`HEALTH.famineBelow`), les sites vivriers en effectif automatique embauchent chaque mois quelles que soient leur marge et leur couverture de stock (toujours dans la limite des actifs libres et du maximum du site), et l'autocontrôle (entreprise qui vit d'avances) ne les réduit pas. Le robinet annuel des entreprises publiques reste la limite du Trésor.
4. **Bugs trouvés par la partie jouée du lot T** :
   - `state.firms[i].unsold.*` passe à NaN dès avril 1860 (bois brut, poisson, planches, vivres) : trouver la cause et la corriger. Une couverture NaN fait sauter le site dans `staffAdjustMonth` (ni baisse ni hausse) : vérifier qu'après le correctif les sociétés privées ajustent leurs effectifs ;
   - dans le test, le coût d'un sac atteint 245,8, exactement le double du coût normal (environ 123) : trouver pourquoi la ferme produit à moitié (outils usés, rendement à 50 % ? famine ? fièvre ?) et corriger si c'est une faute d'approvisionnement (par exemple les outils de l'usure des sites privés qui n'arrivent plus depuis R2, ou une licence).
5. **Contractuels de Visiwani : des Q au lieu des T** (`IMMIGRATION.visiwani`, Intérieur › Immigration, cartes des canaux) : le quota à part des techniciens (T) devient un quota de Q (même réglage, 0 à 40 par an). Le plafond (10 % de la population, `quotaMaxShare`) vaut pour N et Q ensemble ; quand les quotas demandés le dépassent, les deux sont ramenés au prorata, en personnes entières (plafond 100, demandés 100 N et 50 Q : 67 N et 33 Q), au lieu de servir l'un avant l'autre. Le canal de Bahari amène déjà 79 % de N, 12 % de Q, 6 % de T et 3 % de D (`IMMIGRATION.bahari.mix`) : inchangé. Parties antérieures (une fois) : le quota de T devient le quota de Q ; les contractuels T déjà là gardent leur contrat jusqu'au bout ; une ligne au journal.

**Vérifier** sur une copie du jeu (l'outil du lot T fait la copie ; un harnais à toi dans ton dossier de travail pour le reste) : en doctrine mixte, pendant une famine, quatre fermes publiques montent vers leur maximum en quelques mois ; partie jouée du lot T avant et après (coût et prix des vivres, durée de la famine, faillites privées, nombre de NaN à zéro, aucune anomalie de plus, toutes les pages s'affichent) ; quotas de Visiwani 100 N et 50 Q sous un plafond de 100 : 67 et 33 ; une partie sauvegardée avant le lot se charge.

**Fichiers** : `sim_production.js`, `sim_labor.js`, `sim_market.js`, `sim_population.js`, `data_institutions_publiques.js`, `data_population.js`, la carte des canaux (`channelCardHtml`), `sim_save.js`, et le fichier d'où vient le NaN.

### R2f — Petits ordres d'abord, charrettes au besoin, outils commandés à la Société nationale (décisions de l'auteur, 21 et 22 novembre)

**Constat** (partie jouée du lot T, après R2e) :
- les fermes tournent à 50 % (« outils usés ») environ 20 semaines sur 26, parce qu'une commande de 3 caisses d'outils attend : « toutes les charrettes du port sont occupées » ;
- `transportGoods` sert les ordres dans l'ordre de création, et le premier prend toutes les charrettes libres ;
- les outils d'une entreprise passent par la logistique de l'État (cible de 4 semaines livrée depuis les entrepôts) et par les licences, une entreprise à la fois.

1. **Les petits ordres d'abord** (`transportGoods`, `sim_logistics.js`) : chaque semaine, les ordres de transport sont servis du plus petit au plus gros (en tonnes), parce que les petits sont souvent urgents (outils, vivres des camps). Un gros ordre prend les charrettes qui restent.
2. **Les outils des entreprises, commandés comme ceux des commerçants** (« le travail de la Société de distribution, c'est de grouper toutes vos commandes et d'importer ») :
   - chaque entreprise, publique ou privée, prévoit sa demande d'outils (l'usure de ses sites, au rythme de ses effectifs) sur **1,2 fois le trajet de son fournisseur d'outils actuel**, le plus long s'il y en a plusieurs. Le trajet, c'est aller commander puis revenir avec les outils : pour un outil importé, le délai d'une commande par mer (aller commander, puis la traversée : 9 semaines à Bahari, donc environ 11 semaines de besoins) ; pour la forge du pays, l'aller-retour de la charrette. Le 0,2 couvre une hausse de la production ;
   - elle passe commande à la Société nationale de ce qui manque à ce stock, moins ce qui est déjà commandé. Si ça ne suffit pas, elle recommande ;
   - la Société groupe les commandes de toutes les entreprises, importe (ou achète à la forge du pays), livre au dépôt des sites et facture au coût rendu plus 5 %, comme aujourd'hui ;
   - pas de licence pour les outils : les commerçants n'en demandent plus depuis R2, les entreprises non plus pour leurs outils ;
   - seulement les outils (les mots de l'auteur) : les intrants des ateliers ne changent pas.
3. **La Société de transport achète ses charrettes au besoin** (décision de l'auteur du 22 novembre) :
   - **Constat** (partie jouée du lot T, à 5198a19) : de février 1861 à fin 1862, toutes les charrettes roulent et les entrepôts restent saturés jusqu'à 21 semaines d'affilée ; l'entrepôt de F18 garde 80 à 107 t de planches que rien n'apporte aux chantiers. La Société passe de 10 à 37 charrettes en deux ans, alors que sa caisse monte à 20 470 : `transportWeek` (`sim_logistics.js`) n'achète que 3 charrettes à la fois (`NATIONAL_TRANSPORT.buyCarts`), une seule commande en mer à la fois, et seulement après 3 semaines de saturation.
   - **Règle** : chaque semaine, pour chaque entrepôt (ou port) dont des transports attendent, la Société compte les charrettes qu'il faut pour écouler ce qui attend en 2 semaines (tonnes en attente ÷ ce qu'une charrette porte par semaine sur ses trajets, `cartCapacityWeek`), moins celles qu'il a et celles déjà commandées pour lui. Elle déplace d'abord ses charrettes oisives, puis commande le reste d'un coup ; plusieurs commandes peuvent être en mer en même temps.
   - **Sa limite, c'est sa caisse** : elle garde toujours un mois de salaires de ses charretiers (`keepMonths`), et commande ce que le reste permet, sans avance du Trésor pour acheter des charrettes.
   - La page de la Société (Commerce › Transport) dit, pour chaque entrepôt saturé, les charrettes qu'il faudrait, celles commandées et leur date d'arrivée, et ce que sa caisse empêche d'acheter.
   - **Pas dans ce lot** (l'auteur, 22 novembre : « ne fais pas encore ») : fabriquer les charrettes dans le pays plutôt que les importer, le bœuf y étant disponible (on achète un bœuf, du bois et des outils), et leur donner un prix plus réaliste (« trop abordables »). Ici, la Société continue d'importer ses charrettes au prix d'aujourd'hui.
4. **À mesurer, sans changer de règle** : la couverture alimentaire est plus basse après R2e (75 % contre 82 % fin 1862). Hypothèse : les fermes embauchent des indépendants, dont la récolte mangée en nature est perdue. Dans le compte rendu : la récolte d'un indépendant face à la production d'un ouvrier de ferme (sacs par mois), et le nombre d'indépendants et d'ouvriers de ferme, avant et après. L'auteur décidera ensuite.

**Vérifier** : partie jouée du lot T avant et après (semaines où une ferme tourne à 50 % faute d'outils, commandes d'outils groupées par la Société, aucune demande de licence pour des outils, couverture alimentaire ; charrettes chaque mois, en tout et occupées, semaines de saturation des entrepôts, caisse de la Société de transport, chantiers arrêtés faute de planches ou d'un matériau qui attend en entrepôt ; aucune anomalie de plus, toutes les pages s'affichent) ; une partie sauvegardée avant le lot se charge.

**Fichiers** : `sim_logistics.js` (`transportGoods`, `transportWeek`, cibles des outils), `data_institutions_publiques.js` (`NATIONAL_TRANSPORT`), la page de la Société de transport, la prévision de la Société nationale (`sndForecastImports`), les licences, l'usure des outils des sociétés privées ; `docs/REGLES_DU_JEU.md`, `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`, `VERSION`.

### R2g — Navires et quais (décisions de l'auteur, 22 novembre)

**Constat** (partie jouée du lot T, vérification de R2b) :
- de novembre 1860 à janvier 1861, l'entrepôt du port d'arrivée est plein à 291 t sur 300 : le quai ne décharge que 9 t par semaine au lieu de 25, et près de 600 t de navires attendent au mouillage ;
- le Bureau des relations extérieures, bâti au port, attend 40 semaines ses 0,25 dernières tonnes de calcaire. La tonne débarquée pour lui est partie ailleurs, parce que `freeStock` (`sim_logistics.js`) ne garde que les transports promis, pas ce qu'un chantier du même dépôt attend encore ;
- une commande spéciale, un contrat ou une licence va toujours au port d'arrivée (`state.port`) ; un navire au mouillage ne change jamais de port.

L'auteur : « il faudrait pouvoir rediriger les navires qui sont en attente vers un autre port » ; un navire a deux semaines pour être libéré ; au-delà, Rasi paie une pénalité et le navire va vers un autre port (réponses du 22 novembre).

1. **Rediriger un navire** (Transports › Ports et navires, `shipsHtml` dans `ui_panels.js`) : chaque navire de l'État, de la Société nationale, de la Société de transport ou de la Commission qui est au mouillage a un choix « Envoyer vers… » parmi les autres ports qui reçoivent les importations (`importPorts`). Le trajet dure `CABOTAGE.weeks` (1 semaine) ; le navire mouille ensuite devant le nouveau port et prend sa place dans la file de ce port. Ce qu'il porte va toujours au même chantier ou dépôt : la logistique l'achemine depuis le nouveau port. Les navires des commerçants (`owner: 'private'`) ne se redirigent pas.
2. **Deux semaines de mouillage, puis des surestaries** :
   - chaque navire note le jour où il mouille ; les deux premières semaines sont libres (`ANCHORAGE.freeWeeks: 2`, dans `data_freight_logistique_commerce_prix.js`) ;
   - chaque semaine au-delà, le propriétaire de la cargaison paie au pays du navire une pénalité égale à ce que le navire gagne par semaine de voyage : le fret de ce qui reste à bord, divisé par la durée du voyage (`IMPORT.loadingWeeks` + la traversée de la route). Exemple : 100 t de Bahari (fret 22 par tonne, 1 + 4 semaines), 440 par semaine. L'argent sort du pays comme le fret (l'audit de la monnaie reste exact) ; l'État paie par le Trésor, la Société nationale, la Société de transport et les commerçants par leur caisse ; une ligne au journal par navire, pas chaque semaine ;
   - le compte continue jusqu'au déchargement complet, même après une redirection.
3. **À la fin des deux semaines, le navire part seul** vers le port de Rasi qui le déchargera le plus tôt, si un autre port fait mieux que rester, trajet compris : on compte, pour chaque port, les tonnes déjà au mouillage devant lui (celles qui passent avant ce navire), son quai (`quayCapacity`) et la place de son entrepôt. Une seule redirection automatique par navire (pas d'aller-retour) ; le joueur peut toujours le rediriger lui-même. Une ligne au journal dit où il va et pourquoi.
4. **Un chantier garde son matériau** : dans un dépôt, ce qu'un chantier (public ou privé) de ce même dépôt attend encore (matériaux voulus, moins ce qui est consommé et ce qui est déjà en route vers lui) ne compte plus dans `freeStock`. Ni les commerçants, ni le comptoir des ménages, ni un transport vers un autre lieu ne peuvent le prendre. Vérifier que la consommation du chantier lui-même ne passe pas par `freeStock`, sinon il ne pourrait plus prendre son propre stock.
5. **Lisible** : la page Ports et navires dit, par port, les tonnes au mouillage, l'attente du plus ancien navire et les surestaries payées dans l'année ; chaque navire au mouillage dit depuis quand, pourquoi il attend (par exemple « entrepôt du port plein : 291 t sur 300 ») et ce qu'il coûte par semaine au-delà des deux semaines.

**Pas dans ce lot** : le choix du port au moment de la commande selon l'attente (aujourd'hui, la Société nationale choisit le port le moins cher sans regarder l'attente) ; à proposer à l'auteur après le lot, avec ce que montre la partie jouée.

**Parties antérieures** : `SAVE_VERSION` passe à 37 ; un navire déjà au mouillage reçoit le jour du chargement comme jour de mouillage (pas de surestaries pour le passé), une seule fois.

**Vérifier** :
- partie jouée du lot T avant et après, avec le même scénario. Le compte rendu donne chaque mois les tonnes au mouillage par port, les navires redirigés (à la main, tout seuls) et les surestaries payées ; comparer les semaines de chantiers publics arrêtés faute de matériaux, en particulier « en mer », et le chômage ; aucune anomalie de plus sans explication, toutes les pages s'affichent ;
- puis, dans un commit séparé, le scénario bâtit un quai sauvage juste après l'entrepôt, comme l'auteur (« j'ai l'habitude de construire des quais sauvages très vite »), et on rejoue ;
- partie sans joueur de 5 ans (audit de la monnaie exact) ; une partie sauvegardée avant le lot se charge.

**Fichiers** : `sim_logistics.js` (arrivée et mouillage des navires, `unloadAt`, `freeStock`), `sim_trade.js` si besoin, `data_freight_logistique_commerce_prix.js` (`ANCHORAGE`), `sim_save.js` (`SAVE_VERSION`, migration), `ui_panels.js` (`shipsHtml`), `ui_main.js` (le choix « Envoyer vers… »), `outils/partie_jouee/` (compte rendu, puis le scénario), `docs/REGLES_DU_JEU.md`, `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`. Ne pas toucher `index.html` (la discussion maîtresse monte `VERSION` en poussant).

### R2h — Entrepôts : dire ce que fait chaque vocation, choisir les biens par catégorie (demandes de l'auteur, 22 novembre)

L'auteur : « Qu'est-ce que ça veut dire entrepôt de distribution ? entrepôt dédié ? de collecte ? Qui envoie quoi où ? C'est très important » ; et, pour choisir les biens d'un entrepôt : « c'est horrible actuellement », avec un volet à part où l'on choisit d'abord une catégorie (vivres, etc.), puis ses biens.

1. **La page Transports › Entrepôts explique les vocations**, en une ligne chacune, à côté du choix de la vocation (et une phrase en tête de page sur le chemin des biens). Ce que dit le code aujourd'hui (`whAccepts`, `takesOutput`, `outputDestination` dans `sim_production.js` ; le choix des sources des transports dans `sim_logistics.js` ; `merchantWarehouses` dans `sim_market.js`), à **revérifier dans le code** avant d'écrire, car une page ne dit que ce que le jeu fait :
   - une vocation décide de ce qui **entre** dans l'entrepôt, pas de qui peut y **prendre** : chantiers, ateliers (une scierie, un ranch) et camps se servent par charrettes dans tout entrepôt qui a du stock libre ; les commerçants n'achètent pas dans un entrepôt de collecte (lot R2b) ;
   - la production d'un site va à l'entrepôt le plus proche qui l'accepte et a de la place ; sinon, elle reste sur le site ;
   - polyvalent (par défaut) : la production des sites et les réserves fixées par le joueur ; collecte : la production seulement, sans réserves ; distribution : les réserves seulement, apportées par charrettes, pas la production ; dédié : production et réserves des seuls biens choisis ;
   - les besoins des chantiers, camps et ateliers bâtis sur la case de l'entrepôt passent toujours ; un port suit la vocation de son port.
2. **Choisir les biens et les réserves dans un volet** : chaque entrepôt a un bouton (« Biens et réserves ») qui ouvre un volet à part. On y choisit d'abord une catégorie (les familles de biens du jeu, par exemple `TRADE_FAMILIES` : vivres, bois, matériaux de construction… ; tout bien stockable doit être dans une catégorie), puis ses biens apparaissent : une case à cocher pour un entrepôt dédié, et la quantité de réserve quand la vocation garde des réserves. Sur la ligne de l'entrepôt, un résumé (par exemple « dédié : calcaire, briques ; réserves : calcaire 40 t »). Plus de longue liste de tous les biens dans la page ; même volet pour les réserves du port.
3. **L'agence de la réserve stratégique** (catalogue, Administration, Commerce ; `reserveAgency` dans `data_projets.js`) : l'auteur ne l'a pas vue dans sa partie. Vérifier qu'elle apparaît au catalogue dès le début ; si une condition la cache ou la grise (un bourg officiel, la capitale, un ministère fondé), la fiche du catalogue le dit.

**Parties antérieures** : rien à migrer si l'état sauvegardé ne change pas (les biens cochés et les réserves gardent leur forme).

**Vérifier** : dans le navigateur, sur une partie neuve et une partie chargée : chaque vocation, son explication, le volet (catégorie, biens, réserves), le résumé ; un entrepôt dédié reçoit bien les seuls biens choisis ; la page à la largeur d'un téléphone ; aucune erreur dans la console ; toutes les pages s'affichent (partie jouée du lot T).

**Fichiers** : `ui_enterprises_trade.js` (vocation d'un entrepôt), `ui_contracts.js` (réserves des entrepôts), `ui_main.js` (les événements), `index.html` (le style du volet seulement, pas `VERSION`), `docs/REGLES_DU_JEU.md` (« Vocation des entrepôts »), `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`.

**R2g et R2h en même temps** : deux sessions travaillent dans le même dossier. `ui_main.js` et les documents (`docs/BILAN_MAJ.md`, `docs/REGLES_DU_JEU.md`, `docs/CARTE_DU_CODE.md`) peuvent porter les modifications des deux. Avant de commiter un de ces fichiers, lire son `git diff` : s'il contient des lignes de l'autre session, ne commiter que les siennes. Écrire dans un fichier temporaire la version `HEAD` du fichier plus ses seules modifications, `git hash-object -w` ce fichier, `git update-index --cacheinfo 100644,<empreinte>,<chemin>`, puis `git commit` sans `--only` pour ce fichier. Ne jamais commiter les lignes de l'autre session.

### T — Partie jouée à la manière de l'auteur (nouveau format de test, 21 novembre)

**Pourquoi** : la partie sans joueur et les comptes rendus en texte ne font pas voir les erreurs. Le test joue comme l'auteur, sur 3 ans, vérifie chaque étape et rend un compte rendu où ce qui cloche saute aux yeux.

**Le scénario** (la manière de jouer de l'auteur, dans l'ordre ; chaque étape attend que la précédente soit faite, avec une date limite) :
1. 1er janvier 1860 : bâtir le **Bureau des ingénieurs** (siège des Travaux publics), le tout premier bâtiment.
2. À son ouverture : corps des ouvriers à **50 N** (et 10 Q), **5 chantiers à la fois** (techniciens de chantier), plafond des Travaux publics à **25 % du PIB**, impôt sur les revenus relevé à 25 %, puis baissé d'un point chaque 1er janvier.
3. Les sièges : Économie (Institut des statistiques), Commerce, Résidence du gouverneur, Relations extérieures.
4. Les infrastructures : entrepôts, places de marché (extensions), bourg (premier urbanisme). Toutes les demandes du privé (concessions, licences) sont accordées.
5. Puis l'administration (les autres sièges et bureaux) et les infrastructures : entrepôts, deux quais, routes. Tous ces chantiers sont lancés.
6. Les exportations : une mission pour un contrat d'huile de palme de **5 t par mois** (à Visiwani, à confirmer), pour lancer une palmeraie publique, et les concessions de palmeraie du privé accordées ; un contrat d'exportation de **bois brut** (le privé s'occupe du bois).
7. Puis la partie tourne jusqu'au 1er janvier 1863 (cérémonies et objectifs annuels validés tels que proposés).

**Les vérifications, à chaque étape** (chiffres et seuils dans le compte rendu) : date d'achèvement de chaque bâtiment et ce qui l'a retardé ; recrutement du corps (semaines pour atteindre 50 N ; au travail, sans chantier) ; chantiers en cours face aux places, chaque chantier en attente avec sa raison, et en rouge un chantier arrêté plus de 4 semaines (matériau, ouvriers, plafond, fonds), avec ses semaines d'attente de matériaux ; trésorerie, solde courant, mois à zéro ; chômage total et par groupe (résidents, contractuels), indépendants ; couverture alimentaire (rouge sous 80 %), production et importations de vivres ; commerçants : entrées, sorties et leur raison ; entreprises publiques et sociétés privées : marge par site, avances du Trésor, mois de pertes, faillites ; pour chaque bien produit, coût de revient face au prix (dont la fosse de sciage : pourquoi les planches ne sont pas rentables) ; contrats : livré face à l'exigé chaque mois ; erreurs JavaScript, valeurs NaN, pages qui ne s'affichent pas.

**Le compte rendu** : une page HTML, ouverte dans le navigateur. En tête, les anomalies les plus graves (rouge, puis orange), chacune avec sa date et un lien vers son étape ; puis une ligne par étape (date, ce qui a été fait, ce qui était attendu, ce qui s'est passé, ✓ ou ✗) ; puis un tableau par mois, cases hors seuil en couleur. Pas de pavé de texte.

**L'outil** : un dossier à part, hors du jeu (`outils/partie_jouee/`, avec son `LISEZMOI`), une ligne dans `docs/CARTE_DU_CODE.md`. Le scénario agit par les mêmes fonctions que les boutons du jeu (préparer et lancer un chantier, régler le corps, accepter une offre…), jamais en écrivant dans l'état directement. Il tourne sur une copie du jeu (`git archive HEAD`, ou avant et après un lot), jamais sur un dossier où une autre session travaille. Leçon du 21 novembre : Chrome sans écran (`--dump-dom`) ne rend pas de résultat fiable (les scripts finissent de se charger après le départ) ; passer par le navigateur intégré, avec une configuration de lancement qui sert la copie, ou des balises de script fixes. Ensuite, chaque lot se vérifie en jouant ce scénario avant et après.

### R9a — Choix voulus de l'archive (consigne complète ; à lancer après R8, décisions du 22 novembre)

R9a touche les mêmes fichiers que R8 : il part quand R8 est vérifié et en ligne (décision de l'auteur). Un commit par point vérifié.

1. **Dotation de la commission** : 120 000 la première année, puis 20 % du PIB de l'année d'avant, au plus 600 000 (l'archive). Le multiplicateur des choix fondateurs (`endowment`) s'applique toujours.
2. **Santé et Défense fondées par leur propre siège** (Bureau de la Santé, Bureau de la Défense), comme les autres ministères ; le dispensaire et l'avant-poste ne fondent plus. Un dispensaire ou un avant-poste déjà bâti garde son rôle de bâtiment.
3. **Participations publiques → Veille économique : seul le nom change** (décision de l'auteur du 22 novembre). Le ministère garde tout son rôle : la tutelle des entreprises publiques, la politique du capital, les friches, et il recevra les dossiers des entreprises publiques en perte prévus par R10. Le siège s'appelle « Bureau de la veille économique » (l'archive écrivait « Bureau des veille économique », faute à ne pas reprendre). Tous les textes visibles qui nomment les Participations changent ; les identifiants du code peuvent rester.
4. **Les recommandations se lisent au seul Gouverneur** : l'onglet Recommandations quitte les ministères ; chaque ministère garde au plus une ligne et un lien (`goBtn`).

**Parties antérieures** : une partie où la Santé ou la Défense a été fondée par le dispensaire ou l'avant-poste la garde fondée ; une partie en cours garde sa dotation de l'année, la nouvelle règle part au 1er janvier suivant. Si l'état sauvegardé change, `SAVE_VERSION` monte, avec une migration qui ne joue qu'une fois et une ligne au journal.

**Vérifier** :
- la dotation sur 5 ans de partie sans joueur, année par année, avec le PIB ;
- la Santé et la Défense fondées par leur bureau, pas par le dispensaire ni par l'avant-poste ;
- plus aucune mention visible de « Participations » : toutes les pages de la Veille économique s'affichent, avec leurs entreprises, la politique du capital et les friches ;
- les recommandations au Gouverneur seulement ;
- partie jouée du lot T avant et après : aucune anomalie de plus, toutes les pages s'affichent ; une partie sauvegardée avant le lot se charge.

**Fichiers** : `data_institutions_publiques`, `data_projets`, `sim_government`, `sim_finance`, `ui_secretariats`, `ui_summaries` ; `docs/REGLES_DU_JEU.md` (sections concernées), `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`, `VERSION`.

### R11 — Ministères en données, lecture par direction

**Conception** : `docs/MINISTERES_EN_DONNEES.md` (principes validés par l'auteur le 22 novembre, découpage page par page). Elle reprend l'idée d'origine : pour chaque ministère, ses directions et leurs pages, avec l'objectif de moins de pages par ministère ; une direction se lit comme un dossier du classeur (exemple : Commerce › Marché intérieur, avec les commerçants et les prix intérieurs) ; pas de « page suivante ». Puis le code : `MINISTRIES` en données (archive) qui construit les secrétariats de la vraie base (`SECRETARIATS`, `splitPage`, `secretariatPage`), sans page vide. Fichiers : `data_institutions_publiques`, `ui_secretariats`, `ui_bureaux`.

**Consigne de code (ajoutée le 28 novembre)** :

1. **Recompter d'abord.** Le découpage de `docs/MINISTERES_EN_DONNEES.md` part de la partie jouée du 1er janvier 1863 (version d18bca2). Depuis, R5, R8, R10, R2g et R2h ont ajouté ou déplacé des pages (par exemple Chaîne de prix, Signaux d'investissement, Ports et navires, Entrepôts). Partir de la liste réelle des pages (un script dans le navigateur qui parcourt `SECRETARIATS`), garder le découpage du document pour ce qu'il décrit et ranger chaque page nouvelle selon les trois principes, dans la direction dont elle parle. Écrire le tableau final (aujourd'hui → après, par ministère) dans `docs/MINISTERES_EN_DONNEES.md`.
2. **Le code** : `MINISTRIES` en données (l'archive l'a, en lecture seule) construit les secrétariats de la vraie base (`SECRETARIATS`, `splitPage`, `secretariatPage`) ; pas de page vide, pas de « page suivante ».
3. **Rien ne se perd** : chaque partie d'aujourd'hui se retrouve dans une page après le lot (liste avant → après dans le compte rendu). Ce qui était en double ne garde qu'un endroit ; ailleurs, une ligne et un `goBtn`.
4. **Les liens** : chaque `goBtn`, `goTo(...)` et bouton `data-action="goto"` (`data-id`, `data-sec`, `data-sub`) du jeu, y compris ceux du journal, des alertes (`pushEvent`), des recommandations et des dossiers, mène à une page qui existe après le lot. Le vérifier par un script dans le navigateur qui les relève et les ouvre tous, sur une partie avancée (partie jouée du lot T gardée en 1862).
5. **Une partie chargée** dont la page ouverte n'existe plus ouvre la page de sa direction, sans erreur.
6. **La Défense** garde sa page ; le lot R13 lui ajoutera un Secrétariat général (parapheur, état des forces) et une direction par corps (Douanes, Gardes-pêche, Gardes forestiers, Troupes) : la structure doit pouvoir les recevoir sans autre changement.
7. Aucune règle du jeu ne change ; la ligne de `docs/BILAN_MAJ.md` dit ce que le joueur voit (moins de pages, une direction par page).

**Vérifier** : le nombre de pages avant et après, par ministère ; tous les liens ouverts sans échec ; la partie jouée du lot T (« toutes les pages s'affichent », aucune erreur JS ni NaN ; mettre à jour la liste des pages de l'outil si elle en nomme) ; une partie sauvegardée avant le lot se charge ; une page longue à la largeur d'un téléphone.

**Fichiers** : `data_institutions_publiques.js`, `ui_secretariats.js`, `ui_bureaux.js`, `ui_directions_research.js` (`splitPage`), les `ui_*.js` dont des pages bougent (voir `docs/CARTE_DU_CODE.md`), `outils/partie_jouee/` si besoin, `docs/MINISTERES_EN_DONNEES.md`, `docs/REGLES_DU_JEU.md` (la section de l'interface des ministères), `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`.

### R13 — Ministère de la Défense (consigne complète, 28 novembre)

**Conception** : `docs/V3_DEFENSE.md`. Les parties 3 à 5 sont l'architecture ; la partie 6 (décisions de l'auteur) l'emporte sur la partie 5 quand elles diffèrent. Le lot se fait en **deux sessions à la suite** : R13a (points 1 à 7), puis R13b (points 8 à 12), après R11.

**R13a : les corps, le plafond, les effets**

1. **Quatre corps et leurs détachements** (`DEFENSE` en données, `data_institutions_publiques.js`) : Douanes (brigade 1 Q + 4 N ; deux brigades pour un port agrandi), Gardes-pêche (1 Q + 4 N et une chaloupe en bois : 2 t de planches et 2 caisses d'outils à la construction, 0,05 t de planches par mois), Gardes forestiers (1 Q + 2 N), Troupes (garnison 1 Q + 6 N, les miliciens de l'avant-poste).
2. **Les besoins, calculés chaque semaine, jamais saisis** (`defenseNeeds`) : une brigade par port ou quai achevé (deux pour un port agrandi) et par poste frontière ; sous la règle de pêche « quotas » ou « repos biologique », une base de gardes-pêche (port ou plage de pêcherie) pour chaque groupe de cases qui pêchent, chaque base couvrant les cases à deux cases ou moins, diagonales comprises ; sous la politique forestière « coupes réglées » ou « réserves », chaque case qui a une exploitation forestière couverte par un poste de gardes forestiers (même couverture) ; une garnison par poste frontière (l'avant-poste nord aujourd'hui). Chaque besoin porte le ministère qui l'exprime (Finances, Agriculture, Défense), le lieu, le détachement et son rang. Il naît quand l'infrastructure est achevée ou la politique choisie, et disparaît avec elle.
3. **La Défense emploie et paie** : la douane du port (`OFFICE_TYPES.customs`, budget des Finances), les gardes-pêche (`FISHING.guardsPerCell`, ligne `fishGuards` de l'Agriculture) et les miliciens de l'avant-poste deviennent des agents de la Défense ; salaires et entretien (postes, chaloupes) au budget de la Défense seulement, une ligne « Défense » par corps aux Finances. Avant son siège (`hqDefense`), la Défense reste un portefeuille de l'Intérieur et ses corps travaillent déjà (la douane existe dès 1860), à l'efficacité de l'hôte.
4. **Plafond, recrutement, affectation** :
   - plafond d'effectifs par qualification (Q, N) ; au départ (partie neuve et partie chargée), il vaut les besoins du moment : rien ne change pour le joueur le premier jour ;
   - recrutement : les postes de la Défense se pourvoient dans la limite du plafond, avec l'administration (avant les sites), à 15 % de l'écart par semaine, comme le corps des ouvriers ;
   - ordre de priorité par défaut : garnisons des postes frontière ; douane du port d'arrivée ; douane des postes frontière ; douane des autres ports ; gardes-pêche ; gardes forestiers ; le joueur le change (↑ ↓). Chaque détachement va au premier besoin non couvert de son corps ; un agent ne sert pas dans un autre corps ;
   - besoin non couvert : un tampon « Non couvert » sur la case, une ligne au ministère qui l'exprime ;
   - **le plafond se relève de deux façons** (décision du 28 novembre) : dans les **objectifs annuels du 1er octobre** (`sim_plan.js`), une ligne « Plafond d'effectifs de la Défense » pour l'année qui vient, proposée aux besoins du moment plus ceux des chantiers du programme, que le joueur peut changer avant de valider ; et, en cours d'année, un besoin non couvert depuis 8 semaines ouvre un **dossier au Gouverneur**, chiffré (agents Q et N, coût par mois, besoins couverts) : accepter relève le plafond, refuser coûte de la loyauté à la Défense (`LOYALTY.refuse`), reporter comme les autres dossiers.
5. **Les effets** :
   - douane : un port sans brigade complète perd ses droits d'importation (`flow('customs')`, `sim_trade.js`) à proportion des agents qui manquent (contrebande) ; une ligne aux Finances dit ce qui est perdu ;
   - pêche : le quota est tenu dans les cases couvertes, à proportion de l'effectif présent du détachement, au lieu de l'efficacité de toute l'Agriculture (`efficiency('agriculture')`, `sim_production.js`) ; dans une case non couverte, il n'est pas tenu ;
   - forêts : dans une case non couverte, la politique forestière ne s'applique pas (la case se coupe comme en exploitation libre) ;
   - garnison incomplète : aucun effet aujourd'hui, et aucun texte n'en annonce un.
6. **Une page provisoire** « État des forces » (Défense › Secrétariat général, dans la structure de R11) : effectifs face au plafond par corps et par qualification, besoins par rang (couvert ou non), détachements par lieu. Le parapheur vient avec R13b.
7. **Parties antérieures** : `SAVE_VERSION` monte ; postes et budgets de la douane et des gardes-pêche passent à la Défense ; le plafond vaut les besoins au chargement ; une ligne au journal.

**R13b : postes frontière, commandants, mer, parapheur**

8. **Postes frontière, un par pays frontalier** (décision du 22 novembre) : chacun tenu par une garnison et une brigade des Douanes. Découpage de la frontière nord (rangée y = 0, cases C1 à R1 ; décision de l'auteur du 28 novembre) : **Agba** les 3 cases de l'ouest (C1 à E1) ; **Miji** de la case du fleuve jusqu'à l'est (N1 et O1, le fleuve, puis P1 à R1) ; **Aarin** le reste, au milieu, la plus grande part (F1 à M1, avec le col J–K). Un poste fait face au pays de sa case ; un seul poste par pays. L'avant-poste nord devient le premier poste frontière et garde tout ce qu'il ouvre (dépôt frontière, routes de terre, migrants, échéance de l'an 5) ; les autres se bâtissent au catalogue (ministère de la Défense). Ne rien retirer de ce que fait l'avant-poste sans le demander.
9. **Déploiement et logement** : un détachement qui change de poste marche (temps de trajet du cache) et n'est pas disponible pendant le trajet ; près d'un lieu habitable, il y loge comme les ouvriers des sites ; loin, il vit dans un camp (vivres et eau par les flux, fièvres), comme les camps de chantier.
10. **Commandants** : un par corps, une personnalité du Conseil (compétence, âge, loyauté, expérience : un point de compétence tous les 5 ans de commandement, au plus 5) ; la compétence joue sur l'effet de son corps comme celle d'un ministre (±3 % par point autour de 3) ; sa loyauté baisse quand ses demandes sont refusées. La chaîne de commandement (ministre, commandant, chef de compagnie, chef de détachement) se lit sur la fiche d'un détachement. Une compagnie = les agents d'un corps dans un district (le pays tant qu'il n'y a pas de district), sous un Q ; pas de régiment.
11. **La mer** : un calque « Défense » de la carte montre les cases couvertes par chaque corps (deux cases autour des bases, diagonales comprises). La piraterie viendra plus tard : rien dans ce lot.
12. **Le parapheur et les pages** (`docs/V3_DEFENSE.md`, 5.7) : au Secrétariat général, les documents à traiter rangés par priorité ; le joueur en traite un, le suivant s'ouvre. Genres : Besoin non couvert, Proposition d'affectation (deux besoins pour les mêmes agents), Demande de relèvement du plafond (le dossier du point 4, qui part chez le Gouverneur), Nomination d'un commandant, État de situation mensuel (à lire, puis classer). Chaque document a son en-tête (« Ministère de la Défense — Secrétariat général », numéro, date, objet, de, à), un corps en langage administratif et ses décisions (Approuvé, Ajourné, Rejeté). Une page par corps : besoins et affectations par lieu, détachements, commandant. La page provisoire de R13a devient l'état des forces du Secrétariat général.

**Vérifier** (chaque session, pour ce qu'elle fait) : partie jouée du lot T avant et après (aucune anomalie de plus sans explication, toutes les pages s'affichent, aucune erreur JS ni NaN) ; partie sans joueur de 5 ans avec un audit de la monnaie exact ; une partie sauvegardée avant le lot se charge. Et sur une partie gardée : un quai sauvage achevé crée un besoin de douane ; un besoin non couvert 8 semaines ouvre le dossier au Gouverneur, accepter relève le plafond, refuser baisse la loyauté ; l'écran du 1er octobre montre la ligne du plafond ; une douane incomplète perd ses droits à proportion ; le quota de pêche n'est tenu que dans les cases couvertes ; une case forestière non couverte se coupe comme en exploitation libre ; les Finances montrent une ligne « Défense » par corps et plus de douane à leur budget.

**Fichiers** : `data_institutions_publiques.js` (`OFFICE_TYPES`, `MINISTRY_OPEX`, `FISHING`, `DEFENSE`), `data_projets.js` (avant-poste, siège, postes frontière), `sim_labor.js` (`adminPosts`), `sim_government.js` (`updateLabor`, dossiers), `sim_construction.js` (`opexNeed`), `sim_production.js` (pêche, forêts), `sim_trade.js` (douane), `sim_plan.js` (objectifs annuels), `sim_save.js`, les pages de la Défense dans la structure de R11, la carte (calque) pour R13b ; `docs/REGLES_DU_JEU.md`, `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`.

### R14 — Retour de la partie 1860-1876 (décisions de l'auteur, 29 novembre)

**D'où ça vient** : la partie de l'auteur sur 17 ans (journal des choix et sauvegarde du 10 septembre 1876, 1 404 choix). Constats : 88 agrandissements de fermes vivrières lancés un par un ; un contrat de vivres avec Visiwani renouvelé et grossi (200, puis 500 sacs par mois) pendant que la couverture alimentaire restait sous 60 % (16 % en janvier 1870) ; le prix des vivres tombé de 147 à 24 le sac, avec 20 à 26 semaines de stock chez les producteurs en 1872-1873 (selon l'auteur, la vente au détail manquait dans les bourgs, ce que les districts ont réglé ; les commerces et la logistique sont pour la V4, rien ici) ; longtemps en État entrepreneur, tous les sites produisaient à fond et cassaient le prix ; un commerçant de vivres installé en 1860 tient 15 boutiques sur 113 et vend environ 9 000 par semaine.

Deux sessions à la suite, **après R13b** (fichiers en commun : `ui_actions.js`, `sim_construction.js`, `sim_save.js`) : R14a (points 1 à 4), puis R14b (points 5 à 8).

**R14a : prix, contrats, ventes à l'étranger, commerçants**

1. **Le prix sur le stock** (`DOMESTIC_PRICE`, `data_freight_logistique_commerce_prix.js`) : le prix monte sous **4 semaines** de couverture (`coverLow` 2 → 4) et baisse au-delà de **8 semaines** (`coverHigh` 6 → 8) ; le pas ne change pas ; les biens périssables gardent leur règle (couverture plafonnée à 1 semaine). Les textes qui citent ces seuils les lisent dans les données. `REGLES_DU_JEU.md` : « Lot 1, prix en semaines de couverture » et « Partie 6 : le prix seul sur le stock ».
2. **Le renouvellement d'un contrat international est un point d'arrêt** : quand la délégation de renouvellement arrive (`renewalDelegations`, `sim_diplomacy.js`, 3 mois avant le terme ; contrats de vente, fournisseurs, accords commerciaux), la partie se met en pause (`setSpeed(0)`, comme `treasuryDefaultAlarm`) et ouvre l'offre aux Relations extérieures (chez le Gouverneur sans elles). La carte de l'offre (`offerCard`, `ui_summaries.js`) montre, pour chaque bien du contrat, le bilan du mois (`goodMonth` : production, consommation intérieure, exportations de tous les contrats) et le **surplus net**, aujourd'hui et après le renouvellement au volume proposé, en rouge s'il devient négatif ; la régularité du contrat (mois bien livrés) ; ce qu'entraîne un refus (fin au terme, sans perte de relation). La négociation elle-même ne change pas.
3. **Chercher des acheteurs depuis le surplus** : au Bilan par bien (`goodsBalanceHtml`, `ui_labor_goods.js`, Économie › Production et coûts), chaque bien en surplus a un bouton « Chercher des acheteurs ». Il envoie une mission de vente (mandat `sell` ; coût, envoyés, délais et conditions du formulaire des missions) vers chaque pays dont le dossier de marché achète ce bien, au volume du surplus mensuel et au **prix le plus haut des dossiers de marché connus** pour ce bien (`knownBuyerPrices`, source « étude de marché ») ; sans dossier de marché qui l'achète, le bouton propose une étude de marché. Les pays répondent comme à une mission de vente (offre ou contre-offre). Si les envoyés ne suffisent pas pour tous les pays, la fiche dit lesquels partent. La recommandation « Vendre … à l'étranger » du Commerce (`sim_government.js`) mène à ce bouton.
4. **Commerçants : option « Tous égaux »** (Commerce, politique commerciale) : le capital de départ est déjà le même pour tous (500 pour une boutique, 1 000 pour un dépôt) ; l'écart vient des places en plus, données d'abord aux plus anciens (`allocatePlaces`, `sim_market.js` ; `MARKET.allocation` : `incumbents` puis `queue`, jusqu'à 25 % des places d'un marché). Avec l'option, les candidats en file passent avant les places en plus, et un commerçant ne tient pas plus de **5 places** (boutiques et dépôts ensemble, dans tous les marchés). Sans l'option, rien ne change ; une partie antérieure démarre sans l'option.

**R14b : les sites d'une entreprise par case, agrandissements, file des chantiers, ordre des bureaux**

5. **Vue par case et actions groupées** (fiche d'entreprise publique, `enterpriseSheetHtml`, `ui_enterprises_trade.js`) : les sites se lisent comme un tableau croisé : une ligne par case (nombre de sites, niveaux, effectif pourvu et voulu, production du mois, marge) ou, au choix, une ligne par niveau (tous les sites de ce niveau), avec le total de l'entreprise. Chaque ligne porte les actions du groupe : agrandir (un niveau à chaque site de la ligne, ou un niveau visé, point 6), moderniser, et l'effectif (le même effectif, ou plancher en mixte, pour chaque site de la ligne). Seulement à l'intérieur d'une entreprise : pas de groupe de plusieurs types de sites pour le moment.
6. **Les agrandissements d'une entreprise publique dans sa propre boucle, et le niveau visé** : un agrandissement commandé sur la fiche d'une entreprise publique (un site ou une ligne du tableau) devient un chantier de l'entreprise, comme ses agrandissements automatiques (`p.entType`, `selfBuilt`, `createExpansion` dans `sim_production.js`) : hors de la file et du plafond annuel des Travaux publics, ouvriers embauchés et payés par l'entreprise, payé sur sa caisse ; ce qui manque, le Trésor l'apporte en capital comme pour le programme d'expansion (`pendingCapital`), et si le Trésor ne le peut pas, le chantier attend avec la raison écrite. **Niveau visé** : on demande qu'un site monte jusqu'à un niveau (par exemple 10) ; à la fin d'un niveau, le suivant se lance seul jusqu'au niveau visé ; on peut relever le niveau visé pendant qu'un agrandissement est en cours. Les doctrines ne changent pas (en mixte, les entreprises montent seules leurs sites ; en initiative privée, les sites publics ne grandissent plus). Parties antérieures : les agrandissements publics déjà lancés finissent comme avant ; `SAVE_VERSION` monte si le niveau visé est sauvegardé.
7. **File des chantiers : en tête d'un clic** (`moveInQueue`, `sim_construction.js` ; boutons ↑ de `worksQueue` dans `ui_secretariats.js` et de `ui_catalog_projects.js`) : Maj + clic ou Ctrl + clic sur ↑ met le chantier en première position ; l'info-bulle du bouton le dit.
8. **L'ordre des bureaux dans la colonne de gauche** (`BUREAUS`, `data_institutions_publiques.js` ; demande de l'auteur, 29 novembre) : chaque ministère vient juste sous celui qui le porte (`MINISTRY_HQ.hosts`), un peu en retrait : Finances, puis Travaux publics ; Économie, puis Veille économique, Industrie, Mines, Agriculture, Recherche ; Commerce, puis Transports ; Intérieur, puis Santé et Défense ; Relations extérieures en dernier (portées par le Gouverneur). Rien d'autre ne change dans la colonne.

**Vérifier** (chaque session, pour ce qu'elle fait) : partie jouée du lot T avant et après (aucune anomalie de plus sans explication, toutes les pages s'affichent, aucune erreur JS ni NaN) ; partie sans joueur de 5 ans avec un audit de la monnaie exact ; une partie sauvegardée avant le lot se charge, dont la sauvegarde de l'auteur (`C:\Users\USER\Downloads\rasi-1876-09-10.json`, à copier hors du projet). Sur cette sauvegarde : le prix des vivres ne baisse plus sous 8 semaines de stock ; la prochaine délégation de renouvellement met la partie en pause et la carte montre le surplus net avant et après ; « Chercher des acheteurs » part vers les pays des dossiers de marché au prix le plus haut ; avec « Tous égaux », une place libre va au premier candidat en file ; la vue par case des Fermes publiques montre leurs 33 fermes (6 en G15, 6 en G16, 6 en G17…) et un agrandissement de groupe sur G16 lance les 6 ; un niveau visé de 10 sur une ferme monte niveau après niveau sans entrer dans la file des Travaux publics ; Maj + clic sur ↑ met un chantier en tête.

**Fichiers** : R14a : `data_freight_logistique_commerce_prix.js`, `sim_diplomacy.js`, `ui_summaries.js`, `ui_labor_goods.js`, `ui_actions.js`, `sim_government.js`, `sim_market.js`, la page de la politique commerciale. R14b : `ui_enterprises_trade.js`, `ui_actions.js`, `data_institutions_publiques.js` (`BUREAUS`), `ui_main.js` (colonne des bureaux), `sim_production.js`, `sim_construction.js`, `sim_enterprises.js` (programme d'expansion), `sim_save.js`, `ui_secretariats.js`, `ui_catalog_projects.js`. Les deux : `docs/REGLES_DU_JEU.md`, `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`.

### BV4-1 — Partie en ligne : sauvegardes, registre statistique, chemin de jeu (demande de l'auteur, 29 novembre)

But : l'auteur joue de longues parties (25 ans) et veut les étudier ensuite : ce qui a marché, ce qui n'a pas marché, ce qu'il faut équilibrer. Le jeu envoie donc ses données à une base Supabase, pour l'auteur seul pour l'instant (d'autres joueurs plus tard). **Pas tout l'état chaque semaine** (environ 5 Go pour 17 ans, sans intérêt) : un registre choisi, plus une sauvegarde complète chaque 1er janvier.

**La base existe déjà** (créée par la session maîtresse, ne pas la modifier) : projet `rasi`, adresse `https://tyzsootteohorbdwpxtt.supabase.co`, clé publique `sb_publishable_MNrp3fqJKvm6SpnsUlBxaw_R5egrU5A` (publique par nature, sa place est dans le code ; jamais d'autre clé). Toutes les tables ont une colonne `owner` remplie par la base (`auth.uid()`) et une sécurité par ligne qui ne montre à chacun que ses lignes :
- `games` (`id`, `name`, `page_version`, `save_version`, `last_day`, `updated_at`) : une partie ;
- `saves` (`game_id`, `kind` = `manuelle`, `automatique` ou `annuelle`, `label`, `game_day`, `page_version`, `save_version`, `path`, `bytes`) : l'état compressé est dans le dépôt `saves`, au chemin `<owner>/<game_id>/<id>.json.gz` ;
- `weekly_stats` (`game_id`, `week`, `game_day`, `data` jsonb), clé (`game_id`, `week`) ;
- `monthly_stats` (`game_id`, `month`, `kind` = `cases`, `sites`, `societes`, `commercants`, `biens` ou `groupes`, `game_day`, `data` jsonb), clé (`game_id`, `month`, `kind`) ;
- `events` (`game_id`, `game_day`, `kind` = `clic`, `choix` ou `decision`, `data` jsonb, `at` = heure réelle).

**Règles** :
- Appels directs (`fetch`) aux interfaces REST de Supabase, **aucune bibliothèque**. La compression passe par `CompressionStream('gzip')` et `DecompressionStream` du navigateur.
- Le jeu ne doit jamais attendre le réseau ni ralentir : tout envoi part en arrière-plan. Une erreur réseau laisse les lignes en file (en mémoire, et dans `localStorage` jusqu'à un plafond raisonnable) et on réessaie plus tard.
- Sans connexion, le jeu marche exactement comme avant.
- Aucun effet sur la monnaie ni sur la simulation.

1. **Connexion par lien e-mail** (flux implicite) :
   - Un bouton « En ligne » dans la barre du haut ouvre un volet. Il est à côté de Sauvegarder… et rejoindra le menu Partie plus tard. Le volet rappelle de sauvegarder avant d'ouvrir le lien, qui peut ouvrir un nouvel onglet.
   - Le joueur tape son adresse ; le jeu appelle `POST /auth/v1/otp?redirect_to=<adresse de la page>` avec `{ email, create_user: true }`.
   - Au retour du lien, la page lit `#access_token`, `refresh_token` et `expires_in` dans l'adresse, les garde dans `localStorage` (clé à part, hors de la sauvegarde) et efface l'adresse (`history.replaceState`). Elle renouvelle le jeton avant son terme (`POST /auth/v1/token?grant_type=refresh_token`).
   - Un bouton « Se déconnecter ».
   - L'adresse e-mail ne va nulle part ailleurs et n'entre jamais dans la sauvegarde.
2. **Une identité de partie** : `state.gameUid`, créé à la nouvelle partie. Une migration en donne un aux parties antérieures (`SAVE_VERSION` +1). À la connexion, la partie en cours obtient sa ligne `games` (nom : celui de la sauvegarde, sinon « Partie du <date de jeu> »). Le lien `gameUid` → `games.id` reste dans `localStorage`.
3. **Sauvegardes en ligne** :
   - « Sauvegarder en ligne » (même contenu que l'export) : l'état est compressé, déposé dans `saves` (`POST /storage/v1/object/saves/<chemin>`), puis sa ligne est ajoutée à la table `saves`.
   - « Charger en ligne » montre la liste des sauvegardes de la partie (date de jeu, type, taille, date réelle). Le jeu télécharge, décompresse, puis charge comme d'habitude, migrations comprises.
   - **Chaque 1er janvier**, une sauvegarde `annuelle`, sans rien demander.
4. **Registre hebdomadaire** : à la fin de chaque semaine, une ligne `weekly_stats` qui réunit :
   - le dernier relevé de `state.history` (`sim_finance.js`) ;
   - `choiceSnapshot()` (`sim_journal.js`) ;
   - la population et le mécontentement par groupe, la loyauté par ministère.

   L'envoi est groupé (par exemple toutes les 4 semaines, et à la fermeture de la page avec `keepalive`), en `upsert` (`Prefer: resolution=merge-duplicates`).
5. **Registre mensuel** : à la fin de chaque mois, une ligne par famille :
   - `cases` : par case, la population, le logement, les emplois ;
   - `sites` : par site public ou privé, le type, le niveau, l'effectif, la production, la marge du mois ;
   - `societes` : la caisse, la dette, les mois de pertes, la production ;
   - `commercants` : les places, le stock, l'épargne, la caisse ;
   - `biens` : par bien, la production, la consommation, les importations, les exportations, le prix, le stock, la couverture (`goodMonth` et `priceInfo`) ;
   - `groupes` : les actifs par qualification, les personnes à charge, les enfants, l'épargne, le mécontentement.

   Chaque famille est un seul objet `data` (identifiant → valeurs), sans texte inutile.
6. **Chemin de jeu** :
   - Chaque clic (un écouteur sur le document) devient un événement `clic`. Il note l'action (`data-action` et ses `data-*`, sinon l'identifiant ou le texte court du bouton), où l'on est (bureau, section, page, fiche ouverte), le jour de jeu et l'heure réelle.
   - **Jamais le contenu d'un champ de texte**, et surtout pas l'adresse e-mail. Les nombres saisis dans les champs du jeu, oui.
   - Chaque `recordChoice` (`sim_journal.js`) envoie aussi un événement `choix`.
   - L'envoi est groupé : toutes les 30 secondes, ou tous les 50 événements.
7. **Le volet « En ligne »** dit l'état en une ligne : connecté ou non, partie enregistrée ou non, dernier envoi, lignes en attente. Une case « Enregistrer cette partie » est cochée par défaut une fois connecté. Rien d'autre à l'écran.
8. **Fichiers** :
   - un système nouveau, donc trois fichiers : `data_cloud.js` (adresse, clé, cadences), `sim_cloud.js` (registre, file, envois) et `ui_cloud.js` (volet, connexion). Chacun reçoit sa ligne dans `docs/CARTE_DU_CODE.md` et sa place dans la liste des scripts de `index.html` ;
   - les branchements : `sim_save.js` (identité, migration), `sim_journal.js` (choix), `ui_main.js` (bouton) ;
   - une section courte « Partie en ligne » à la fin de `docs/REGLES_DU_JEU.md`, et la ligne de `docs/BILAN_MAJ.md`.

**Vérifier** :
- Sans connexion, une partie de 5 ans sans joueur tourne comme avant : audit de la monnaie exact, aucune erreur, et les files ne grossissent pas sans fin.
- Les lignes du registre se construisent ; mesurer la taille d'une semaine et d'un mois.
- La compression aller-retour rend l'état à l'identique.
- Une partie antérieure se charge, dont la sauvegarde de l'auteur.
- Un appel sans jeton à une table rend une liste vide ou un refus : la sécurité tient.
- **La connexion réelle** se vérifie avec l'auteur, qui se connecte lui-même : la session de code ne crée aucun compte.

### BV4-2 à BV4-5 — Bureau du Gouverneur et parapheur (décisions de l'auteur du 29 novembre, semaine 1)

La conception est dans `docs/PARAPHEUR.md` : la lire avant de coder.
- **Le principe** : on surveille, on ne gère pas au jour le jour. À 18 000 habitants, la sauvegarde de l'auteur montre déjà 161 alertes, et il vise 300 000 habitants.
- **Les alertes** disent ce qui va mal et pourquoi, une ligne par cause.
- **Le parapheur** porte ce qui demande une décision.
- **Les notes trimestrielles** portent ce qu'il faut lire.

Quatre sessions, dans l'ordre des fichiers.

**Les docs pendant que BV4-1 tourne** : BV4-1 et BV4-2 tournent en même temps. BV4-2 ne touche donc pas `docs/REGLES_DU_JEU.md`, `docs/BILAN_MAJ.md` ni `docs/CARTE_DU_CODE.md`. Elle écrit le texte de ces documents dans son compte rendu, et la session maîtresse le place au moment de pousser. BV4-3, BV4-4 et BV4-5 tiennent leurs docs elles-mêmes.

#### BV4-2 — Les alertes par cause (avec BV4-1)

1. **La chaîne du bien qui manque** (`materialWhere`, blocages des chantiers, `sim_construction.js` ; `logistics`, `sim_logistics.js`). Un chantier qui attend un bien dit où en est ce bien, dans cet ordre :
   - **ni dans le pays ni commandé** : il faut commander ;
   - **commandé, en mer** : arrivée prévue le …, rien à faire ;
   - **dans le pays, mais pas acheminé** : la raison, que la logistique note quand un besoin reste sans source. Par exemple : le stock est réservé aux besoins de son propre entrepôt, il n'y a pas de charrettes, ou le stock est dans un entrepôt de collecte. Exemple de la sauvegarde de l'auteur : 62 t de planches sont en entrepôt, mais aucune charrette ne les porte aux 6 fermes de G16 ni à l'entrepôt G15 ;
   - **en route** : arrivée dans … jours ;
   - **sur place** : ce n'est plus le bien, c'est autre chose (ouvriers, fonds).
2. **Une ligne par cause, pas par chantier** (`computeAlerts`, `sim_alerts.js` ; `alertsHtml`, `ui_bureaux.js`).
   - Chantiers : « Planches : 8 chantiers attendent ; 62 t dans le pays, non acheminées (réservées à l'entrepôt G15) », avec un lien vers la liste.
   - Le même regroupement vaut pour tout ce qui se répète : transports, sociétés en perte, départs de commerçants, friches, logements pleins, zones de marché pleines, marchés sans commerçant. Chaque ligne donne le compte et mène à la page qui détaille.
   - **Ce qui est déjà en route n'est pas une alerte** : un transport qui attend une marchandise en mer ou en chemin n'en fait pas (58 lignes de ce genre dans la sauvegarde de l'auteur).
   - Le niveau (urgent, à surveiller, information) reste.
3. **Un quart des places au plus, par type** (`allocatePlaces`, `sim_market.js` ; la règle de l'auteur). Un commerçant ne reçoit pas de place nouvelle au-delà du quart des places d'un marché, ni au-delà du quart des places d'un même type (boutiques d'un côté, dépôts de l'autre). Celui qui en tient déjà plus les garde : on ne reprend rien.

**Vérifier**, sur la sauvegarde de l'auteur : le nombre de lignes d'alerte (161 avant) et leur texte ; les 6 fermes de G16 et l'entrepôt G15 disent pourquoi les planches ne viennent pas ; aucun transport « en attente d'arrivage » en alerte ; une partie de 5 ans sans joueur avec un audit exact.

#### BV4-3 — L'écran : menu Partie, rapport de case au clic, journal flottant (après BV4-1)

1. **Le menu Partie.** Les boutons Sauvegarder, Charger, Exporter, Journal des choix, Importer, Nouvelle partie, et « En ligne » (BV4-1), deviennent un seul bouton « Partie ▾ » dans la barre du haut.
   - « Nouvelle partie » et « Importer » remplacent la partie en cours : ils demandent d'abord confirmation (« La partie en cours sera remplacée. ») avec trois choix : Sauvegarder d'abord, Remplacer, Annuler.
2. **Le rapport de la case n'est plus permanent.** La colonne de droite (`renderPanel`, `ui_panels.js` ; `#panel` dans `index.html`) disparaît et la carte prend la largeur.
   - Un clic sur une case ouvre son rapport (la fiche `#cellview`, `ui_dialogs.js`) ; on le ferme avec ×, avec Échap, ou en cliquant ailleurs.
   - Le contenu du rapport ne change pas : il sera retravaillé dans une séance à part.
3. **Le journal flottant**, l'image dans l'image. Le Journal général devient une petite fenêtre en bas à droite, posée au-dessus de tout, carte et pages des bureaux :
   - on la déplace en tirant sa barre de titre ;
   - on la replie d'un clic ;
   - sa place et son état sont gardés dans `localStorage`, une simple commodité, entourée d'un `try` ;
   - elle montre les dernières entrées et défile en elle-même.

**Vérifier** : le menu et ses deux confirmations ; un clic sur une case ouvre puis ferme son rapport ; le journal se déplace, se replie et reste à sa place après rechargement ; à la largeur d'un portable, rien ne déborde.

#### BV4-4 — Le parapheur du Gouverneur (après BV4-2 et BV4-3)

C'est un système nouveau : `sim_parapheur.js` (les pièces, la file, les décisions, les archives) et `ui_parapheur.js` (l'écran). Il s'inspire du parapheur de la Défense (`sim_defense.js`, `DOC_GENRES` ; `defenseDocsHtml`, `ui_secretariats.js`), qui reste celui de son ministère.

1. **Les pièces.** Chaque pièce a un numéro, une date, un genre, un ministère d'origine, une priorité, un objet, un texte, une proposition et ses décisions. Elle vient de ce qui demande aujourd'hui une décision du Gouverneur :
   - les dossiers (`state.dossiers`, `DOSSIER_TYPES`, `decideDossier`, `sim_government.js`), concessions comprises ;
   - les licences d'importation en attente ;
   - les recommandations des ministres (`state.recs`) ;
   - les offres et les renouvellements des pays ;
   - les demandes que la Défense transmet au Gouverneur.

   La décision appelle les fonctions qui existent déjà : rien ne change dans les règles.
2. **L'écran, en plein écran.** Le bouton « Parapheur · N pièces » de la barre du haut remplace `#dossiersBtn` ; dedans, on ne voit rien d'autre.
   - **En haut** : une flèche à gauche, une flèche à droite (les flèches du clavier aussi), et au milieu « Pièce n sur N · objet ». À côté, la bannière mécontentement et loyauté (point 4) et « Fermer » (Échap).
   - **Trois zones** :
     - **un tiers pour la visualisation** : selon le genre, une petite carte des cases concernées, un bilan chiffré, ou une courbe tirée de `state.history` ;
     - **au centre, le texte**, et en bas la proposition et les boutons de décision ;
     - **à droite, les parties prenantes** : les ministères, les groupes de population, les pays ou les entreprises concernés, chacun avec sa position (pour, contre, réservé), une phrase et un chiffre. Cette première version déduit les positions de règles simples, écrites dans `REGLES_DU_JEU.md`.
   - **Le style est celui du jeu** : papier, encre, chemise cartonnée (la palette de `index.html`), et le ton administratif de la Défense.
3. **Les archives, « Décisions prises ».** Chaque pièce signée est gardée, année par année : ce qu'elle disait, le choix fait, et ses conséquences.
   - Les conséquences sont les indicateurs qui la concernent, notés au jour de la décision, puis 3 mois et 12 mois plus tard. Le relevé s'ajoute tout seul.
   - Une page « Archives » au bureau du Gouverneur réunit « Décisions prises » et « Rapports annuels » (`annualReportsHtml`).
4. **La bannière mécontentement et loyauté.** Une seule bande remplace les deux fiches : le mécontentement par groupe, la loyauté par ministère, les valeurs basses en rouge. Elle est en tête du bureau du Gouverneur et du parapheur.
5. **L'état sauvegardé** : `state.parapheur` (file, numéros, archives), avec `SAVE_VERSION` +1 et une migration qui ne joue qu'une fois. Les dossiers et les recommandations en cours entrent dans le parapheur.

**Vérifier**, sur la sauvegarde de l'auteur : chaque genre de pièce s'affiche dans les trois zones ; les flèches passent de l'une à l'autre ; une décision a le même effet qu'avant (concession, licence, dossier) et entre aux archives ; trois mois de jeu plus tard, le relevé des conséquences s'ajoute ; une partie de 5 ans sans joueur avec un audit exact ; une partie antérieure se charge.

#### BV4-5 — Le rythme et le bureau du Gouverneur réorganisé (après BV4-4)

1. **La note trimestrielle de chaque ministère**, une pièce à lire les 1er janvier, avril, juillet et octobre. On la classe d'un bouton « Lu ». Elle contient :
   - où en est le ministère : ses chiffres clés et l'écart avec le trimestre d'avant ;
   - ses objectifs de l'année (les objectifs annuels) ;
   - **ce qui était « à surveiller »**, rangé par logique : la santé du secteur privé (sociétés en perte, friches, départs de commerçants) à l'Économie ; le logement et les bourgs à l'Intérieur ; les marchés et les commerçants au Commerce ; les entrepôts et les transports aux Transports.

   C'est la première forme des rapports périodiques. L'auteur en corrigera le contenu en jouant.
2. **Les demandes réglées le 15.** Les demandes de concession du mois s'accumulent sans pièce. Le 15, une seule pièce « Demandes de concession du mois » les réunit, avec un délai de lecture de 7 jours (« lecture jusqu'au 22 »). Le dernier jour du délai, la partie s'arrête (vitesse 0) et ouvre le parapheur sur elle. On peut accorder ou refuser chaque demande, ou toutes d'un coup.
3. **Le Mandat de la Commission.** Les « missions urgentes » (`urgentMissionsHtml`) deviennent une page fixe, « Mandat », au bureau du Gouverneur. Une pièce arrive quand une échéance du mandat est à moins de 6 mois.
4. **Le Journal officiel** reçoit la Fondation de l'État (`foundingStateHtml`, `journalOfficielHtml`).
5. **Le bureau du Gouverneur réorganisé**, dans cet ordre : la bannière ; le parapheur (nombre de pièces, bouton pour l'ouvrir) ; les alertes par cause ; le Mandat ; le Journal officiel ; les Archives. Les autres fiches d'aujourd'hui disparaissent : leurs contenus sont dans le parapheur, les notes ou les archives.

**Vérifier**, sur la sauvegarde de l'auteur :
- au 1er janvier suivant, les notes arrivent ;
- le 15, une pièce réunit les concessions du mois, et le 22 la partie s'arrête sur elle ;
- le bureau du Gouverneur ne montre plus que ses six parties ;
- une partie de 5 ans sans joueur tourne avec un audit exact.

**En même temps que BV4-7** (l'immigration, 30 novembre). Les deux sessions travaillent dans le même dossier, sur des fichiers séparés.
- **Fichiers de BV4-5** : `sim_parapheur.js`, `ui_parapheur.js`, `ui_bureaux.js`, `sim_government.js` (les demandes de concession), `sim_core.js` (une étape du jour, si le 15 et le 22 en demandent une), `ui_clock_view.js` (l'arrêt du 22), `ui_actions.js`, `ui_main.js`, `ui_dialogs.js`, et `index.html` pour le CSS seulement.
- **Pas de `sim_save.js`** : BV4-7 monte `SAVE_VERSION` à 44. Ce que BV4-5 garde (notes lues, demandes du mois, échéances signalées) va dans `state.parapheur`, avec des valeurs par défaut lues sans migration. Si ce n'est pas possible, le demander dans le chat.
- **Pas de `data_institutions_publiques.js`**, ni des documents (`docs/REGLES_DU_JEU.md`, `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`) : BV4-7 les tient. BV4-5 écrit dans son compte rendu le texte exact à y mettre (section des règles, lignes de la carte, ligne du bilan, et tout changement dans `data_institutions_publiques.js`). La session maîtresse le place au moment de pousser.
- **Le texte du Mandat** sur les réfugiés est changé par BV4-7 : BV4-5 lit le Mandat tel qu'il est, sans en réécrire les lignes.

### R15 — La recherche (décisions de l'auteur des 29 et 30 novembre ; conception en cours, prendra un numéro BV4)

**Point de départ**
- Le classeur de l'auteur, `Audit_transversal_RASI_arbres_recherche.xlsx` (Téléchargements, 17 novembre), compte 40 arbres et 208 paliers.
- Le jeu n'en a repris que 49 recherches, sur 13 arbres. La règle du lot R7 était : un palier n'entre que s'il a un effet chiffré et un bâtiment existant. Résultat : 23 recherches pour le palmier, 3 pour les cultures, 4 pour la pêche, 2 pour les carrières, aucune pour l'élevage.

**Décisions**
1. **Les arbres complets des bâtiments existants**, jusqu'à 10 paliers. Il y a 16 bâtiments, donc 18 arbres :
   - cultures vivrières (ferme) ;
   - troupeau et lait (ranch), viande (abattoir) ;
   - pêche côtière (pêcherie) ;
   - sylviculture et exploitation (exploitation forestière), sciage (fosse de sciage), charbon de bois (charbonnerie) ;
   - calcaire (carrière), argile (argilière), briques (briqueterie) ;
   - mine de fer, bas fourneau, forge ;
   - palmeraie, huilerie, savonnerie.

   Les paliers qui manquent au classeur (cultures, carrières, élevage, et les paliers 6 à 10 des autres) sont écrits par la session maîtresse et validés par l'auteur.
2. **En attente, pas supprimés** : ces paliers restent notés ici, hors du jeu.
   - **Ceux qui apportent un produit nouveau** : le vin de palme (tout l'arbre de la distillation), l'huile de palmiste, la potasse, les céramiques, la chaux et le ciment, l'acier, les engrais minéraux.
   - **Ceux qui demandent un nouveau bâtiment** : la modernisation d'un site ne tient pas lieu de reconstruction. Ce sera un chantier à part, plus tard.
3. **Deux sortes de recherches.**
   - **Le rendement** existe déjà : plus de production par ouvrier, avec les mêmes postes.
   - **La main-d'œuvre** est nouvelle : moins de postes pour la même production. Les postes du site sont divisés par un facteur, et la production par ouvrier multipliée par ce même facteur.
4. **Combien d'emplois supprimer.**
   - **Où** : surtout aux cultures et à la palmeraie ; un peu à la forêt, qui emploie déjà peu.
   - **Le plancher** : un site au niveau 10 (le plus haut aujourd'hui) garde **au moins 15 à 20 personnes**. L'adoption d'une amélioration demande toujours un Q ou un T sur le site.
   - **Les plafonds** : la ferme ne descend pas sous **1 ouvrier pour 5 ha** (110 postes au niveau 10, donc 22 à la fin). La palmeraie suit le même plafond (110, donc 22). La forêt est divisée par 2 au plus (55, donc 27).
   - Les trois recherches agricoles déjà en jeu gardent leur effet.
5. **Une recherche programmée à l'écran des objectifs** (1er octobre, programme de l'année suivante) **se lance toute seule** au ministère de la Recherche. Aujourd'hui, elle ne donne qu'une ligne de rappel vers Recherche › Arbres. Le nombre d'équipes, le rythme et la date de lancement restent à concevoir.
6. **Déjà noté le 29 novembre** : une fenêtre de mise en place de 1, 2 ou 3 ans avant d'adopter, et le résultat choisi par curseurs (« réduire l'emploi de X % en gardant un surplus »).

**Fait** : la liste des 18 arbres, palier par palier, validée telle quelle par l'auteur le 30 novembre (`docs/ARBRES_RECHERCHE.md`). Le code est le lot BV4-6. La fenêtre de mise en place et les curseurs (point 6) restent à concevoir, avec la programmation annuelle.

**Plus tard** (l'auteur, 30 novembre) : après les flux d'information et la géographie, revenir sur ce que représente la programmation annuelle et pluriannuelle.

### BV4-6 — La recherche : les 18 arbres (validés par l'auteur le 30 novembre)

**La source** : `docs/ARBRES_RECHERCHE.md`, validé tel quel par l'auteur le 30 novembre. Il donne, arbre par arbre et palier par palier, le nom, la sorte, l'effet et l'état (existe, nouveau, changé, déplacé) de chaque recherche, puis la liste « En attente ». Les décisions sont dans la section « R15 — La recherche » ci-dessus. Le lot code ce document, sans rien y ajouter.

**Ce que le joueur verra** : Recherche › Arbres montre 18 arbres complets jusqu'au palier 10, au lieu de 13 arbres incomplets. Certaines recherches suppriment des postes : le site produit autant avec moins de monde, et les ouvriers en trop redeviennent libres. L'élevage, la viande, le charbon de bois et l'argile ont enfin leurs recherches. Une recherche gardée au programme annuel se lance seule le 1er janvier.

**Ce qui ne change pas** :
- l'adoption site par site (modernisation, un Q ou un T sur le site, formation, montée de 50 % à 100 % avec la pratique) ;
- les équipes, les rythmes et le plafond annuel de la recherche ;
- l'effet et l'effort des recherches déjà en jeu, sauf les deux de la palmeraie marquées « changé ».

**À faire**

1. **Les recherches** (`data_research.js`, `TECHS`). Ajouter les 116 recherches nouvelles du document. Chacune a :
   - un nom et une description d'une phrase, dans le ton des descriptions existantes (un procédé qu'un site de 1860-1960 peut adopter) ;
   - son effet, son arbre (`tree`) et son palier (`stage`).

   **Effort et durée** : la base de l'arbre × le facteur du palier (palier 2 : ×1, 3 : ×1,5, 4 : ×2… 10 : ×5), avant le ×4 et le ×2 de `RESEARCH.effortFactor` et `monthsFactor`.
   - La base d'un arbre qui existe : l'effort et la durée de sa première recherche.
   - Un arbre neuf (troupeau, lait, viande, argile) part de 1 500 et 12 mois, comme les arbres neufs du lot R7.
   - L'arbre du charbon de bois part de la base de `coveredKilns`.

   **Les recherches existantes** gardent leur effet et leur effort, avec trois exceptions :
   - `palmMech` devient une recherche de main-d'œuvre (postes ÷ 2) ;
   - `palmAgro` aussi (postes ÷ 2,5) ;
   - `coveredKilns` et `brickKilns` quittent l'arbre `BOI-02` pour l'arbre neuf du charbon de bois (paliers 2 et 3), avec leur effet.
2. **Les arbres** (`RESEARCH_TREES`).
   - Les 18 arbres du document, avec leurs paliers 2 à 10 nommés comme dans le document ; le palier 1 est le `start`.
   - Cinq arbres neufs, rangés dans les secteurs existants (`RESEARCH_SECTORS` ne change pas). Proposition d'identifiants :
     - troupeau `ELE-01`, lait `ELE-02`, viande `ELE-03` (Cultures et élevage) ;
     - charbon de bois `BOI-04` (Bois) ;
     - argile `CAR-02` (Carrières, mines et fer).
   - Les noms fusionnés (`fused`) d'un palier qui a maintenant sa propre recherche disparaissent.
   - Aucun nom de produit ou de bâtiment « en attente » ne paraît dans les arbres.
3. **Les effets nouveaux** (`techEffects`, puis chaque endroit où le chiffre est lu). Tous suivent la pratique comme les effets d'aujourd'hui : 50 % de l'effet à l'adoption, 100 % après 12 mois.
   - **Main-d'œuvre** (facteur F).
     - Le facteur atteint est 1 + (F − 1) × pratique. Les postes maximaux du site (`maxOf`) sont divisés par lui, et la production par ouvrier multipliée d'autant : le site produit autant pendant que ses postes baissent.
     - Les ouvriers au-delà du nouveau maximum quittent le site par le chemin qui existe déjà quand l'effectif voulu dépasse le maximum. Ils redeviennent libres ; personne ne disparaît.
     - Ferme : la surface ne change pas (`sim_space.js`, les hectares d'une ferme se calculent sur les postes sans ce facteur ; un ouvrier tient F fois plus d'hectares).
     - Palmeraie : même règle, si sa surface se lit sur ses postes.
     - Exploitation forestière : un bûcheron coupe F fois plus d'hectares (`haPerLogger`), donc la forêt soutient moins de bûcherons.
   - **Élevage** (ranch).
     - Têtes par hectare : `ranchCapacity`, `RANCH.density`.
     - Croît : `RANCH.growthYear`.
     - Vivres par tête.
     - Lait par tête : `RANCH.milkPerHeadMonth`.
   - **Viande par tête** (abattoir) : les kilos de viande par tête montent (130 kg aujourd'hui) ; une tête donne toujours une peau.
   - **Forêt** (site d'exploitation forestière), pour le site qui a adopté la recherche :
     - la rotation, `SPACE.forestRotationYears` : 30, puis 25, puis 20 ans ;
     - le bois par hectare, `SPACE.forestTPerHa`.

     Là où le calcul se fait par case et non par site, choisir le plus simple et le dire dans le compte rendu.
   - **Le texte de chaque effet** (`techEffectText`), en français, chiffres arrondis, par exemple « postes ÷ 2 : même production avec moitié moins d'ouvriers » ou « +10 % de têtes par hectare ».
4. **Les parties en cours** (proposition de la session maîtresse, sans changer l'état sauvegardé). Une recherche compte pour au point si une recherche d'un palier plus haut du même arbre l'est déjà dans la partie.
   - C'est une lecture (`techDone`), pas une écriture : pas de `SAVE_VERSION`, pas de migration.
   - Cas concernés : sylviculture paliers 2 à 4 sous la sylviculture (5) ; huilerie paliers 5 et 6 sous la valorisation des résidus (7) ; savonnerie palier 2 sous la saponification (3) et palier 7 sous la production mécanisée (8).
   - Dans une partie neuve, la sylviculture attend maintenant les paliers 2 à 4 de son arbre.
5. **La recherche du programme annuel se lance seule** (proposition de la session maîtresse : le 1er janvier, 1 équipe, rythme normal).
   - Dans `launchAnnualPlan` (`sim_plan.js`), chaque étape « Programme de recherche » gardée lance son programme : `startProgram(k, 1, 'normal')`.
   - Si `startProgram` refuse (pas de Bureau de la recherche, plafond atteint, recherche indisponible), une ligne au journal donne sa raison, et l'étape reste un rappel vers Recherche › Arbres.
   - Le texte de l'étape à l'écran des objectifs dit ce qui se passera : « lancé le 1er janvier avec 1 équipe, rythme normal ».
6. **Les pages** : Recherche › Arbres et le détail d'une recherche montrent les nouveaux arbres et les nouveaux effets sans NaN ; la fiche d'un site montre ses postes maximaux réduits.
7. **Les documents** : la section de la recherche dans `docs/REGLES_DU_JEU.md` (Grep « techEffects », « TECHS », « Arbres »), `docs/CARTE_DU_CODE.md` si une fonction s'ajoute, la ligne en tête de `docs/BILAN_MAJ.md`.

**Pas dans ce lot** :
- la fenêtre de mise en place (1, 2 ou 3 ans) et les curseurs ;
- les recherches en attente (produits nouveaux, bâtiments nouveaux, reconstruction d'un site) ;
- la programmation pluriannuelle.

**Fichiers** : `data_research.js`, `sim_research.js`, `sim_production.js`, `sim_space.js`, `sim_labor.js` si l'effectif en dépend, `sim_plan.js`, `ui_directions_research.js` si la page des arbres l'exige ; les trois documents ci-dessus. Ne pas toucher `sim_save.js` (si l'état doit changer, le demander d'abord dans le chat) ni `VERSION`. BV4-2 tourne en même temps sur d'autres fichiers (`sim_alerts.js`, `sim_construction.js`, `sim_logistics.js`, `sim_market.js`, `data_freight_logistique_commerce_prix.js`) : ne pas y toucher.

**Vérifier**
- **La partie de l'auteur** (`rasi-1876-09-10.json`, dans les Téléchargements) se charge :
  - Recherche › Arbres montre les 18 arbres, sans NaN ;
  - les paliers plus bas d'une recherche acquise comptent pour au point.
- **Une ferme qui adopte « Outils attelés »** :
  - ses postes maximaux baissent vers la moitié en 12 mois ;
  - sa production reste à 2 % près ;
  - sa surface ne change pas ;
  - les ouvriers en trop sont comptés libres.
- **Une palmeraie** qui a `palmMech` : postes ÷ 2.
- **Les planchers, par le calcul**, au niveau 10 avec toutes les recherches de main-d'œuvre : ferme 22 postes, palmeraie 22, exploitation forestière 27.
- **Ranch, abattoir et forêt** : chaque effet nouveau change le bon chiffre :
  - têtes par hectare, croît, vivres et lait ;
  - kilos par tête et peaux par tonne ;
  - bûcherons soutenus par la forêt.
- **Le programme annuel** : une étape de recherche gardée part le 1er janvier avec 1 équipe ; sans Bureau de la recherche, une ligne au journal dit pourquoi.
- **La partie jouée** du lot T, avant et après (ports 8770 à 8779), comparée ligne à ligne : chaque écart a son explication.
- **Une partie sans joueur de 5 ans** : audit de la monnaie à 0 chaque semaine, aucune erreur.

### BV4-7 — L'immigration par pays (conception en cours ; décisions de l'auteur des 29 et 30 novembre)

**Pourquoi** : la partie de l'auteur (1860 à 1876) compte 17 847 habitants, « très peu » pour lui (29 novembre). Les trois canaux sont des robinets à débit fixe, que l'attrait multiplie au plus par deux :
- Bahari : environ 54 travailleurs par an ;
- les marcheurs du Nord : 677 en 17 ans ;
- Visiwani : le quota du joueur, le vrai moteur.

L'attrait ne compte que les postes vacants, donc le chômage ne peut pas monter. Les réfugiés d'Aarin n'ont jamais été codés ; seule la guerre qui ferme la route l'est.

**La base** : le modèle par pays validé en V3 et jamais codé (`docs/V3_CHOIX_FONDATEURS.md`, « Politique d'immigration : un modèle par pays »). Il comprend :
- le potentiel de départ par pays ;
- la part captée par Rasi, plafonnée ;
- le curseur d'effort par pays ;
- le chemin ;
- Irin ;
- les politiques Choisie, Ouverte et Qualifiée ;
- l'attrait par qualification.

S'y ajoutent les réfugiés d'Aarin de `docs/V3.md` : signaux dès 1866, puis environ 500 en 1868, 2 000 en 1869 et 2 500 en 1870.

**Décisions**
1. **L'objectif** : environ 50 000 habitants en 1876 dans une partie bien menée. L'auteur, 30 novembre : « c'est bien et très challengeant en soi ».
2. **Les gens viennent sur une promesse** : le salaire multiplié par la chance d'y trouver un emploi, et non plus seulement des postes vacants. Le chômage peut alors monter, jusqu'à 20 % si Rasi paraît meilleur que le pays d'origine. C'est le souhait de l'auteur du 29 novembre ; la règle des « postes vacants moins chômeurs » du point 7 de la V3 tombe.
3. **Par mer (Bahari, Visiwani)** : il faut des quais de transport de passagers, pas seulement les quais commerciaux. L'auteur, 30 novembre : « il faut des quais de transport, pas seulement des quais commerciaux ».
4. **Par terre (Agba, Aarin, Miji)** : chaque pays seulement par le poste qui lui fait face, c'est-à-dire l'avant-poste nord ou un poste frontière du lot R13b. Les réfugiés de guerre font exception : « qui viennent quand ils veulent ».
5. **Irin** (proposition de la session maîtresse, sans objection) : ses techniciens et ses diplômés arrivent avec leur épargne. La création de leurs sociétés attend la semaine du capital.
6. **Les réfugiés** (proposition de la session maîtresse) : le calendrier de la V3. Ils passent la frontière où ils veulent, avec ou sans poste, que le canal soit ouvert ou fermé.

**Le quai de passagers** :
- Un bâtiment nouveau, « Quai des voyageurs », bâti dans un port. Il débarque un nombre de personnes par semaine, sans prendre la capacité des quais commerciaux. C'est une proposition de la session maîtresse, sans objection ; ses chiffres seront fixés dans la consigne.
- Tant qu'il n'existe pas, les navires de colons et de contractuels « débarquent lentement » sur les quais commerciaux, comme aujourd'hui (l'auteur, 30 novembre).

**Ordre** : l'auteur a fait une pause à la fin de BV4-4, puis a dit « continue les implémentations » (30 novembre). BV4-7 tourne en même temps que BV4-5, sur des fichiers séparés (voir « Fichiers »).

**À faire**

1. **Les pays d'origine** : Bahari et Visiwani par mer ; Agba, Aarin et Miji à pied ; Irin par la route de terre, quand elle est ouverte (`routeOpen('irin')`, poste frontière et accord de transit, comme pour le commerce).
   - **Les candidats au départ de chaque pays, par an** : sa population (`foreignMetrics(c).population`) × un taux de base de 0,1 % × la poussée.
   - **La poussée** monte avec :
     - l'écart entre le salaire au pays et ce qu'on espère gagner à Rasi ;
     - la guerre d'Aarin (`state.aarinWarClosed`) ;
     - la famine.
   - **Les salaires d'origine** : une table pays × qualification (N, Q, T, D), qui remplace `IMMIGRATION.originWage`. Elle part des chiffres d'aujourd'hui pour les manœuvres (Bahari 130, Visiwani 80, continent 60). Irin et Bahari paient bien leurs T et D ; Visiwani a peu de techniciens.
   - La page de chaque pays affiche déjà « candidats possibles au départ » (`candidatePool`) : elle doit dire le nouveau chiffre.
2. **La part que Rasi capte**, par pays et par qualification : au plus 20 % des candidats. Elle monte avec l'attrait de Rasi :
   - **la promesse** (décision 2) : le salaire d'embauche à Rasi pour la qualification × (1 − son taux de chômage), comparé au salaire au pays. Les postes vacants ne sont plus une condition, donc le chômage peut monter tant que Rasi paraît meilleur ;
   - **le logement et la sécurité**, comme aujourd'hui (`attractiveness`, `sim_population.js`, à refaire par pays et par qualification) ;
   - **l'effet de réseau** : plus un groupe est nombreux à Rasi, plus les siens viennent (Wakulima pour les pays de terre).
3. **L'effort d'attraction, un curseur par pays** (Intérieur › Immigration) : recruteurs, passages payés, primes d'installation. Il coûte au Trésor, chaque somme a un receveur et l'audit reste exact. Il relève la part captée, avec un effet plafonné. Le passage subventionné de Bahari d'aujourd'hui (`subsidyPerHead`) en devient une forme.
4. **Le chemin** (décisions 3 et 4).
   - **Par mer** : un bâtiment nouveau, « Quai des voyageurs », dans la famille Ports, aux Transports, sur une case de côte qui a déjà un port ou un quai sauvage.
     - Il débarque jusqu'à 200 personnes par semaine (proposition), sans prendre la capacité des quais commerciaux.
     - Sans lui, les passagers débarquent lentement sur les quais commerciaux : au plus 25 personnes par semaine et par port (proposition), en plus de ce qu'ils prennent aujourd'hui dans la capacité.
     - Un navire de passagers qui attend au mouillage ne paie pas de surestaries (proposition).
     - Le débarquement de fondation (les 800 colons de 1860) ne change pas.
   - **Par terre** : chaque pays voisin seulement par le poste qui lui fait face (`borderCountryOf`, `borderPostCountries` dans `sim_construction.js`), c'est-à-dire l'avant-poste nord ou un poste frontière. Sans poste face à un pays, personne n'en vient, sauf les réfugiés.
5. **Visiwani garde ses contrats** : le quota du joueur devient un plafond, et les candidats suivent l'écart de salaire. Le regroupement familial ne change pas.
6. **Irin** (décision 5) : peu de gens, surtout des T et des D, qui apportent une épargne élevée (une entrée d'or). La création de leurs sociétés attend la semaine du capital.
7. **La politique d'immigration** (choix fondateur de l'Intérieur, `FOUNDING_CHOICES`, `data_institutions_publiques.js`) prend le sens validé en V3 :
   - **Choisie** : chaque pays s'ouvre ou se ferme à la main, avec son curseur.
   - **Ouverte** : tous les pays ouverts en permanence, sans pouvoir les fermer ; le curseur ne descend pas sous un minimum.
   - **Qualifiée** : seulement les gens de métier (colons sélectionnés de Bahari, Q sous contrat de Visiwani, Irin) ; les arrivées à pied et les contrats de manœuvres sont fermés ; le curseur ne vise que les Q, T et D.

   Le texte de chaque option dit ce que le jeu fait.
8. **Les réfugiés d'Aarin** (décision 6).
   - Des signaux dès 1866 : un filet de réfugiés, des lignes au journal sur les prix et les incidents à la frontière.
   - Puis environ 500 en 1868, 2 000 en 1869 et 2 500 en 1870, étalés sur chaque année. Ils arrivent sans épargne, dans le groupe des migrants (Wakulima).
   - Ils passent la frontière face à Aarin, avec ou sans poste, que la politique les ouvre ou non. Sans poste, ils arrivent sur une case de la frontière nord face à Aarin.
   - Une part reste sur le plateau nord (un hameau, comme un camp laissé) ; les autres vont vers les emplois, comme les autres arrivants.
   - Le Mandat de la Commission dit « Dès 1869 : Accueil des réfugiés selon un quota de la commission ». Ce texte doit dire ce que le jeu fait.
9. **La page Intérieur › Immigration**, avec un tableau pays × qualification : salaire au pays, ce qu'on espère à Rasi, chômage, attrait, effort, chemin (poste, quai, route), arrivées attendues par an et arrivées réelles des 12 derniers mois. Les cartes des canaux (`channelCardHtml`, `immigrationReforms`, `ui_summaries.js`) deviennent une carte par pays.
10. **L'état sauvegardé** : `SAVE_VERSION` 43 → 44, avec une migration qui ne joue qu'une fois. Les canaux d'aujourd'hui (`state.channels`) deviennent les pays : un canal ouvert ouvre son pays, le passage subventionné devient un effort. Une ligne au journal ne nomme que ce qui existe dans la partie.

**Le chiffre visé** : environ 50 000 habitants en 1876 dans une partie bien menée (décision 1). La session règle les taux pour s'en approcher et donne ses chiffres :
- la population et le chômage à la fin de la partie jouée du lot T (1863) ;
- les mêmes chiffres chaque année d'une partie sans joueur, sur autant d'années que le temps le permet (17 au mieux).

**Fichiers** (BV4-5 tourne en même temps : ne toucher que ceux-ci) :
- le code : `data_population.js`, `sim_population.js`, `data_projets.js` (le quai), `sim_logistics.js` (le débarquement), `sim_diplomacy.js` et `data_diplomatie_exterieur.js` (pays, guerre, réfugiés), `sim_trade.js` si `borderDepot` change, `data_institutions_publiques.js` (la politique d'immigration, le texte du Mandat, les pages de l'Intérieur), `ui_summaries.js`, `ui_enterprises_trade.js` (la page d'un pays), `sim_save.js` ;
- les documents : `docs/REGLES_DU_JEU.md` (sections de l'immigration), `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`.

Ne pas toucher : `sim_core.js`, `sim_parapheur.js`, `ui_parapheur.js`, `ui_bureaux.js`, `sim_government.js`, `ui_clock_view.js`, `index.html`. Si l'un d'eux doit changer, le demander dans le chat.

**Vérifier**
- **Partie neuve** :
  - les 800 colons de 1860 débarquent comme avant ;
  - un navire de colons débarque lentement sans quai des voyageurs, puis vite avec ;
  - aucun migrant d'Agba sans poste face à Agba.
- **Réfugiés** : partie sans joueur jusqu'en 1871 ; les vagues de 1868, 1869 et 1870 arrivent par la frontière d'Aarin, une part reste sur le plateau nord.
- **Chômage** : il peut dépasser les postes vacants, puis les arrivées ralentissent quand il monte.
- **La partie de l'auteur** (`rasi-1876-09-10.json`) se charge :
  - la migration joue une fois, avec sa ligne au journal ;
  - la page de l'Immigration s'affiche sans NaN ;
  - 10 semaines de jeu donnent un audit de la monnaie à 0.
- **La partie jouée du lot T**, avant et après, comparée ligne à ligne : les écarts de population et de chômage sont voulus, les autres expliqués.
- **Une partie sans joueur de 5 ans au moins** : aucune erreur, audit à 0 chaque semaine.

### Districts — l'administration locale (décisions de l'auteur du 30 novembre ; dernière mise à jour avant la V4)

**D'où ça vient** : l'auteur, le 30 novembre : « la qualité du marché intérieur dépend des districts. Si j'ai eu énormément de problèmes avec la consommation interne, c'était à cause du district : il n'y a pas une force autonome qui construit les marchés et qui s'assure qu'il y a assez de marché pour la population. » Aujourd'hui un district n'a aucun effet (`REGLES_DU_JEU.md`, « Districts »). Ce n'est pas un lot BV4 : on le finit avant de démarrer la V4.

**Décisions de l'auteur (30 novembre), à ne pas redemander**
- **Territoire** : « on est toujours à base des 10 km, avec un coupage au niveau des grands fleuves » ; « il y a un fleuve qu'on connaît bien, c'est lui qui va nous servir : le district prend la case du fleuve, mais pas au-delà ». Un bourg bâti sur le fleuve garde la rive qui a le plus de terre dans son carré (validé).
- **Pas de bourse de district** pour l'instant ; on fait « le budget, les impôts et les bâtiments du district lui-même ».
- **Marchés** : « une boutique pour 100 habitants, et on construit plus si la file le demande ». Le district bâtit comme une société privée (embauche parmi les actifs libres, paie salaires et matériaux sur sa caisse) : validé.
- **Impôt sur le revenu du district** : un seul taux pour tous les districts, 2 % au départ, en plus de celui de l'État (validé). **Loyers des places de marché** : au district (validé).
- **Budget** : « l'État verse sa dotation, et les districts présentent leur budget pour l'année suivante en septembre ». La dotation est une dotation aux investissements.
- **Emprunt** : « les districts peuvent emprunter pour construire, par mensualités, en cas d'insuffisance de la dotation aux investissements centrale, mais ne doivent jamais avoir un solde courant négatif ».
- **Services** : état civil, dispensaire, postes de police ; « l'impôt foncier, donc cadastre » ; routes, « et l'entretien des voies », pistes comprises.
- **Cadastre** : « un service continu local qui assure l'enregistrement et la collecte de l'impôt foncier » (pas de brigades de recensement). **Impôt foncier : 10 % des loyers**.

**Le système d'ensemble** (chiffres de la partie de 1876, prix d'importation, par mois, pour 1 000 habitants ; propositions de la session maîtresse sans objection, marquées *) :

| | Qui paie | Assiette, taux | 1 000 hab. | Session |
|---|---|---|---|---|
| Impôt sur le revenu du district | salariés, fondateurs | salaires et bénéfices, 2 % (2 pour un N à 100) | ≈ 580 | A1 |
| Loyers des places de marché | commerçants | 10 par place et par semaine | ≈ 430 | A1 |
| Impôt foncier | propriétaires | 10 % des loyers touchés | ≈ 810 | C |
| Dotation de l'État | Trésor | votée le 1er octobre, investissement seulement | — | A2 |
| Emprunt | épargne privée | 10 ans*, mensualité fixe, au plus la moitié de l'excédent courant* | — | A2 |
| État civil | district | 1 Q + 1 N, 260 ; un pour 2 500 hab. | 260 | B |
| Police | district | 1 Q + 6 N, 900 ; un poste par bourg à plus de 5 km d'un poste* | 900 | B |
| Dispensaire | district | 1 T + 2 N et savon, 462 ; un par bourg sans soins pleins* | 462 | B |
| Cadastre | district | 1 Q + 1 N, 260 ; un pour 2 500 hab.* | 260 | C |
| Entretien des voies | district (Travaux publics hors district) | pistes 1 par km*, routes empierrées 4 par km | selon km | D |

Le solde courant (recettes propres moins fonctionnement et mensualités) n'est jamais négatif : les services s'ouvrent dans l'ordre état civil, cadastre, police, dispensaire*, l'entretien des voies passant avant tout ; le dernier attend que les recettes montent. Les bâtiments que l'État a déjà restent à l'État ; le district bâtit là où il en manque (*). L'État peut toujours agrandir un marché lui-même (V3, 7.3 : « l'État peut aider un district en construisant à l'avance »).

#### A1 — Territoire au fleuve, caisse, impôt sur le revenu, loyers des places, marchés bâtis par le district

1. **Territoire** (`districtOf` dans `sim_government.js`, le reste dans le nouveau `sim_districts.js`).
   - Une case est au district si elle est dans son carré (`DISTRICT.radius`, 10 km) **et** sur la même rive que son siège. Une case d'eau intérieure (fleuve, lagune) du carré en fait partie si elle touche (4 voisines) une case de cette rive.
   - **Rive** : ensemble de cases de terre (ni mer, ni fleuve, ni lagune) reliées par leurs 4 voisines sans passer par l'eau. Calculée une fois en mémoire (la carte ne change pas), jamais sauvegardée. Dire dans le compte rendu combien de rives la carte compte et leur taille, et vérifier que le fleuve sépare bien les deux bords.
   - Siège sur une case d'eau : la rive qui a le plus de cases de terre dans son carré. Une case dans deux territoires : au plus ancien district (comme aujourd'hui).
   - Tout ce qui lit le territoire suit : contour sur la carte (`ui_map.js`, aujourd'hui un carré : tracer le bord case par case), page Districts, fiche de case, campagne de prospection sur un district (`sim_prospection.js`, les cases du territoire au lieu du carré), compagnies de la Défense (`ui_secretariats.js`). Grep `DISTRICT.radius` et `districtOf`.
   - Parties en cours : le territoire se recalcule (rien n'est stocké) ; un bourg de 1 000 habitants qui se retrouve hors de tout district en devient un par la règle actuelle (`updateDistricts`, fenêtre de nommage).
2. **Caisse du district** : `d.cash` (0 à la naissance dans A1 ; la dotation vient avec A2), les sommes du mois en cours et un historique de 24 mois (loyers, impôt, chantiers, caisse en fin de mois). Nouveau compte dans l'audit de la monnaie (`moneyAccounts`, `MONEY_LABELS` : « Districts » ; `pendingNet` si l'impôt est en attente). La caisse n'est jamais négative.
3. **Impôt sur le revenu du district**.
   - `state.districtTaxRate`, `DISTRICT.taxRate` 0,02, réglable sur la page Districts ; le taux de l'État plus celui du district ne dépasse jamais `TAX.incomeMax` (le taux du district est réduit d'autant, et la page le dit).
   - Assiette : le revenu imposable des ménages (salaires et bénéfices, celle de l'impôt de l'État, `groupIncomes`), à proportion de la population qui vit dans les cases du district ; même facteur de collecte que l'impôt de l'État. Jamais plus que le revenu (la règle actuelle `Math.min(income, …)` couvre les deux impôts).
   - Payé à la même étape que l'impôt de l'État, versé à la caisse de chaque district. Les ménages dépensent d'autant moins : rien par magie.
   - Dans A1, toute la population du district paie. La session B réservera l'impôt à la population enregistrée à l'état civil.
4. **Loyers des places de marché** (`sim_market.js`, le loyer qui va aujourd'hui à `state.treasury`) : à la caisse du district dont le territoire contient le marché ; un marché hors district reste au Trésor. La ligne du Trésor baisse d'autant : les pages du budget de l'État et leurs textes restent justes.
5. **Le district bâtit ses marchés** (une fois par mois, au premier relevé du mois ; ajouter l'étape à « Boucle de simulation » si elle est nouvelle).
   - Pour chaque marché de son territoire (capitale, bourgs officiels ; `ensureMarket` existe déjà pour chaque bourg) :
     - **boutiques** : cible = arrondi supérieur des habitants servis par ce marché ÷ `DISTRICT.peoplePerShop` (100). Habitants servis : ceux des cases dont ce marché est le plus proche (`marketOf`, comme `marketShares`). Une extension (`marketShops`, 10 boutiques) si les boutiques sont sous la cible, **ou** si des candidats attendent dans `shopQueue` sans boutique libre ;
     - **dépôts** : une extension (`marketDepots`, 2 dépôts) si des candidats attendent dans `depotQueue` sans dépôt libre.
   - Un seul chantier du district par marché et par zone à la fois ; un chantier de l'État en cours sur le même marché compte.
   - Le district ne lance un chantier que si sa caisse couvre le devis ; sinon la page dit « attend l'argent : X sur Y ».
   - **Le chantier du district** (`p.district = d.id`) : dans la file des chantiers sous le nom du district (`ownerName`) ; il se bâtit comme un chantier privé (lot 4 : embauche parmi les actifs libres, jamais le corps des Travaux publics ; matériaux achetés comme un chantier privé), salaires et matériaux payés sur la caisse du district. Reprendre les chemins du code privé (`p.private`) sans en faire une société. Il n'entre ni dans le budget, ni dans l'OPEX, ni dans les prévisions de l'État (`sim_finance.js`, la boucle qui écarte `p.private` et `p.entType`), ni dans le programme annuel.
   - Une ligne au journal au lancement : « District de X : extension du marché de Y (10 boutiques), devis Z ».
6. **Page Intérieur › Districts** (nouveau `ui_districts.js`, appelé depuis `ui_secretariats.js`) : une ligne par district (siège, habitants, bourgs, cases, chef, caisse, recettes du mois : loyers et impôt, dépenses du mois : chantiers) ; ses marchés (boutiques prises sur le total, cible, candidats en attente, dépôts) et son chantier en cours ou son attente d'argent ; le réglage du taux. Le texte ne dit que ce que le district fait dans A1.
7. **Alerte** (style BV4-2, une ligne par cause) : « N districts attendent l'argent d'un marché depuis plus de 2 mois », avec le lien vers la page.
8. **Sauvegarde** : `SAVE_VERSION` 44, migration une seule fois : chaque district reçoit sa caisse à 0 et son historique ; `state.districtTaxRate` ; une ligne au journal qui ne nomme que ce qui existe (territoire au fleuve, caisse, impôt, loyers, marchés). Ne pas toucher `VERSION` dans `index.html` (seulement les deux lignes des nouveaux scripts).
9. **Documents** : section « Districts » de `docs/REGLES_DU_JEU.md` (Grep « Districts** »), « Boucle de simulation » si une étape s'ajoute, `docs/CARTE_DU_CODE.md` (deux fichiers nouveaux), la ligne en tête de `docs/BILAN_MAJ.md`.

**Pas dans A1** : dotation, budget de septembre, emprunt (A2) ; état civil, police, dispensaire, et l'impôt réservé à la population enregistrée (B) ; cadastre et impôt foncier (C) ; pistes et entretien (D) ; bourse de district.

**Fichiers** : nouveaux `sim_districts.js` et `ui_districts.js` (deux lignes dans la liste des scripts de `index.html`) ; `data_institutions_publiques.js` (`DISTRICT`), `sim_government.js` (`districtOf` seulement, le moins de lignes possible), `sim_households.js`, `sim_finance.js`, `sim_market.js`, `sim_construction.js`, `sim_core.js` si une étape s'ajoute, `sim_save.js`, `sim_prospection.js`, `ui_secretariats.js`, `ui_map.js`, `sim_alerts.js` ; les trois documents.

**Vérifier**
- **Partie neuve** : la capitale devient district à 1 000 habitants ; son contour s'arrête au fleuve ; le nombre de rives et leur taille.
- **La partie de l'auteur** (`rasi-1876-09-10.json`, Téléchargements) se charge : districts recalculés (cases qui sortent, districts qui naissent de l'autre rive) ; après 3 mois, par district : loyers et impôt encaissés, boutiques avant et après face à la cible, chantiers lancés ; la ligne des loyers du Trésor baisse du même montant ; audit de la monnaie à 0 chaque semaine pendant un an.
- Une caisse de district n'est jamais négative ; aucun chantier sans l'argent ; aucun chantier de district dans le budget de l'État ; un chantier de district embauche des actifs libres, pas le corps, et se lit « District de X » dans la file.
- **La partie jouée** du lot T, avant et après (ports 8780 à 8789), comparée ligne à ligne : demande non servie des ménages, ventes du comptoir de dépannage, commerçants, couverture alimentaire, prix ; chaque écart a son explication.
- **Une partie sans joueur de 5 ans** : audit à 0 chaque semaine, aucune erreur. **Une sauvegarde de la version d'avant** se charge.

#### A2 — Budget de septembre, dotation votée en octobre, emprunt, bilan de janvier (consigne complète, 30 novembre)

**Décisions de l'auteur (30 novembre), à ne pas redemander** : « l'État verse sa dotation et les districts présentent leur budget pour l'année suivante en septembre » ; la dotation est une **dotation aux investissements** ; « les districts peuvent emprunter pour construire, par mensualités, en cas d'insuffisance de la dotation aux investissements centrale, mais ne doivent jamais avoir un solde courant négatif ». Propositions de la session maîtresse, sans objection : 10 ans, mensualité au plus la moitié de l'excédent courant, versement par douzièmes, dotation de premier établissement, le district continue de bâtir selon les règles d'A1 (le budget prévoit et finance, il ne fige pas la liste des chantiers).

**Ce que fait A1 et qui ne change pas** : chaque mois, le district bâtit ses extensions de marché quand sa caisse les couvre (`districtBuildMarkets`, `districtLaunch`) ; ses recettes sont les loyers et l'impôt de 2 % ; ses chantiers sont approvisionnés par la Société nationale et payés sur sa caisse (`districtPay`). A2 ajoute l'argent de l'État et l'emprunt, et le calendrier qui les décide.

1. **Le budget du 1er septembre** (`sim_districts.js`, au premier relevé de septembre ; dans une partie chargée entre le 1er septembre et l'écran d'octobre, le budget se présente à l'ouverture de l'écran). Chaque district présente son budget de l'année suivante (`d.budget = { year, … }`), en deux parties :
   - **Fonctionnement** : recettes propres au rythme des 12 derniers mois (loyers, impôt ; historique `d.hist`, moins de 12 mois : la moyenne des mois connus × 12), moins les services (aucun dans A2 : la ligne existe, à 0, la session B la remplira) et les mensualités des emprunts en cours. Le reste est l'**excédent courant** prévu.
   - **Investissement** : le programme chiffré de l'année, c'est-à-dire les extensions de marché qu'il faudra pour une boutique pour 100 habitants à la fin de l'année visée (population de chaque marché aujourd'hui × la croissance de la population du district sur les 12 derniers mois, moins les boutiques bâties et en chantier), plus autant d'extensions de dépôts qu'il en a lancé ces 12 derniers mois ; chacune au devis du jour (`projectPlan`). Financement, dans l'ordre : la caisse au-dessus de sa réserve (point 5), l'excédent courant prévu, puis la **dotation demandée** pour le reste.
   - Une ligne au journal : « Les N districts présentent leur budget 1877 : programme X, dotation demandée Y ».
2. **Le vote du 1er octobre** (`ui_dialogs.js`, `sim_plan.js`) : une quatrième page « **Districts** » dans l'écran des objectifs (`PLAN_PAGES`, avant la validation). Un tableau par district : recettes propres, fonctionnement, mensualités, excédent courant, programme (nombre d'extensions et coût), dotation demandée, et une case « **dotation accordée** », par défaut égale à la demande ; le Gouverneur la baisse ou la met à 0. Sous chaque ligne, ce que la coupe change, calculé à la saisie : « emprunt prévu X » (point 4), ou « programme réduit de N extensions » si l'emprunt ne peut pas couvrir. Le total accordé entre au budget prévisionnel de l'État (`planBudget`) comme une ligne « **Dotations aux districts** », gardée dans le budget figé à la validation. Sans district : « Aucun district n'a de budget à présenter. »
3. **Le versement** : du 1er janvier au 1er décembre, le Trésor verse chaque mois un douzième de la dotation accordée à la caisse du district (au changement de mois, dans `districtsWeek`). Une dépense nouvelle de l'État, `state.wk.districtGrants`, comptée dans ses dépenses (pas dans le fonctionnement récurrent ni dans l'OPEX des ministères), avec sa ligne « Dotations aux districts » dans les pages du budget (Finances, `ui_finance.js`) et dans les comptes annuels. Trésor vide : le versement se fait quand même et la règle du déficit joue comme pour toute dépense (`financeDeficit`). L'audit de la monnaie reste à 0 (Trésor → Districts).
   - **Dotation de premier établissement** : à la naissance d'un district, la fenêtre de nommage (`renderDistrictDialog`, handler dans `ui_main.js`, `nameDistrict` dans `sim_government.js`) propose le coût des extensions qu'il faut tout de suite pour une boutique pour 100 habitants (son premier programme), dans une case que le Gouverneur peut baisser ou mettre à 0 ; versée en une fois à la validation de la fenêtre, comptée dans `districtGrants`. Le district suit ensuite le calendrier : son premier budget au 1er septembre suivant.
4. **L'emprunt** (`d.loans = [{ principal, rate, months, payment, left, day }]`) :
   - Seulement pour les chantiers, et seulement quand la dotation accordée ne couvre pas le programme. Montant : le programme moins la caisse disponible, moins l'excédent courant prévu, moins la dotation accordée.
   - Sur l'**épargne privée** (`state.debt.reserve` → caisse du district), dans l'enveloppe mensuelle de l'épargne qui finance déjà les prêts aux sociétés (`releaseState()`, `R.spent` et `R.ySpent`, `PRIVATE.releaseShare`) : le district passe après les sociétés du mois. 10 ans (`DISTRICT.loanYears`), mensualité fixe (`privateMonthlyPayment(principal, bondRate(), 120)`) au **taux des obligations de l'État** (`bondRate()`).
   - **Règle** : la mensualité nouvelle plus celles en cours ne dépassent pas la moitié (`DISTRICT.loanShare` 0,5) de l'excédent courant des 12 derniers mois (sans les mensualités). Sinon l'emprunt est réduit d'autant, et le programme aussi (le dire sur la page et dans l'écran d'octobre).
   - Tiré le 1er janvier, en une fois, pour le programme de l'année. Les mensualités, chaque mois, de la caisse du district à l'épargne privée (capital et intérêts, comme les obligations de l'État, `sim_finance.js` l. 682) ; au journal : « District de X : emprunt de N sur 10 ans, mensualité M ».
5. **Le solde courant n'est jamais négatif** : les mensualités se paient avant tout. Un chantier du district ne se lance (et ne travaille, `districtCanPay`) que sur la caisse au-dessus d'une **réserve de 3 mois de mensualités** (`DISTRICT.reserveMonths`). Si la caisse manque quand même pour une mensualité : la part impayée passe au mois suivant, payée en premier, et tant qu'un arriéré existe, ou que l'excédent courant des 12 derniers mois tombe sous les mensualités, **plus de nouveau chantier ni d'emprunt** pour ce district, et une alerte (style BV4-2, une ligne par cause) : « N districts ne couvrent plus leurs mensualités », avec le lien vers la page.
6. **Le bilan du 1er janvier** : pour chaque district, l'année close, prévu face à l'exécuté : recettes propres, dotation versée, emprunt tiré, mensualités, chantiers (nombre et dépense), caisse au 31 décembre (`d.review`, gardé 3 ans). Dans le bilan de l'État (`reviewAnnualPlan`), la ligne « Dotations aux districts » prévue et versée.
7. **Page Intérieur › Districts** (`ui_districts.js`) : pour chaque district, son budget de l'année (fonctionnement et investissement, la dotation demandée et accordée, l'emprunt prévu), ses versements reçus dans l'année, ses emprunts (restant dû, mensualité, mois restants), son dernier bilan. Le texte ne dit que ce que le district fait.
8. **Sauvegarde** : `SAVE_VERSION` 46, migration une seule fois : chaque district reçoit `budget: null`, `loans: []`, `review: []` ; pas de dotation pour l'année en cours (le premier budget au prochain 1er septembre) ; une ligne au journal qui ne nomme que ce qui existe. Ne pas toucher `VERSION` dans `index.html`.
9. **Documents** : section « Districts » de `docs/REGLES_DU_JEU.md` (budget, vote, versement, emprunt, réserve, bilan), « Boucle de simulation » si une étape s'ajoute, la section « Objectifs annuels » pour la page 4, `docs/CARTE_DU_CODE.md` si une fonction notable s'ajoute, la ligne en tête de `docs/BILAN_MAJ.md`.

**Pas dans A2** : les services (B) ; le cadastre et l'impôt foncier (C) ; les pistes (D) ; la bourse de district (V4).

**Fichiers** : `sim_districts.js`, `ui_districts.js`, `data_institutions_publiques.js` (`DISTRICT`), `sim_plan.js` (`planBudget`, `validatePlanning`, `reviewAnnualPlan`), `ui_dialogs.js` (`PLAN_PAGES`, la page 4, la fenêtre de nommage), `ui_main.js` et `ui_actions.js` (handlers), `sim_government.js` (`nameDistrict`, le moins de lignes possible), `sim_finance.js` (`weeklyAccounts`, la dépense `districtGrants`), `ui_finance.js`, `sim_alerts.js`, `sim_save.js` ; les documents.

**Vérifier**
- **La partie de l'auteur** (`rasi-1876-09-10.json`) se charge en version 46 ; avancer jusqu'au 1er octobre 1876 : les deux districts présentent leur budget 1877 (chiffres lus et expliqués : recettes, excédent, programme, dotation demandée) ; la page 4 de l'écran s'affiche ; refuser la dotation d'Uzora, garder celle de Tiwako ; valider. Puis jusqu'en mars 1877 : les douzièmes de Tiwako arrivent chaque mois, la ligne « Dotations aux districts » du Trésor est égale, Uzora emprunte dans la limite de la règle (ou réduit son programme, et la page le dit), les mensualités repartent à l'épargne ; audit à 0 chaque semaine ; aucune caisse négative.
- **Bilan du 1er janvier 1877** lu sur la page (prévu face à l'exécuté pour 1876 : sans budget l'année d'avant, la page le dit).
- **Partie neuve** : la fenêtre de nommage du premier district propose une dotation de premier établissement ; la mettre à 0 ne bloque rien ; la valider la verse au district et la ligne apparaît au budget de l'État.
- **Cas forcé** : dans une partie gardée, faire tomber les recettes d'un district qui a emprunté (taux d'impôt du district à 0) : arriéré, plus de nouveau chantier, alerte ; la caisse ne descend jamais sous 0.
- **La partie jouée** du lot T, avant et après (ports 8800 à 8809), comparée ligne à ligne ; **une partie sans joueur de 5 ans** avec l'audit à 0 et au moins un budget, un vote et un bilan ; **une sauvegarde de la version d'avant** se charge.

#### B — Les services du district : état civil, police, dispensaire (consigne complète, 30 novembre)

**Décisions de l'auteur (30 novembre), à ne pas redemander** : les services du district sont « l'état civil, le dispensaire, les postes de police » ; un district ne doit « jamais avoir un solde courant négatif ». Propositions de la session maîtresse, sans objection : les bâtiments que l'État a déjà restent à l'État, le district bâtit là où il en manque ; les services s'ouvrent dans l'ordre état civil, police, dispensaire, selon ce que les recettes permettent ; l'impôt du district ne porte plus que sur la population enregistrée à l'état civil.

**Ce qui existe et ne change pas pour l'État** (`OFFICE_TYPES`, `data_institutions_publiques.js` ; `PROJECTS.civil`, `police`, `dispensary`, `data_projets.js`) : le bureau de l'état civil enregistre la population à 2 cases (`registeredPop`, `sim_government.js`) ; le poste de police porte la présence de l'État, pleine à 5 km, nulle au-delà de 10 km (`computeCoverage`, `sim_finance.js`) ; le dispensaire soigne, plein à 5 km, rien au-delà de 10 km (`c.health`), ce qui réduit le risque de fièvre (`healthMonth`, `sim_population.js`), avec 20 kg de savon par mois (sans lui, ses soins comptent à moitié). Ces bureaux sont payés par leur ministère (son budget, ses postes : `funded`, `staffed`, et la somme des bureaux du ministère, Grep `o.offices`).

1. **Les bureaux du district** : des entrées de `state.offices` avec `district: d.id`, des mêmes types (`civil`, `police`, `dispensary`) et aux mêmes effets que ceux de l'État (enregistrement, présence, soins). Seul change leur facteur : au lieu de `funded(ministère) × staffed(ministère)`, celui du district (`districtOfficeFactor(o)`) : ouvert ou fermé (point 4) × la part de ses postes pourvus (× 0,5 pour un dispensaire sans savon). Ils n'entrent ni dans le fonctionnement des ministères, ni dans leurs postes, ni dans le budget de l'État.
2. **Une capacité par poste, comptée par case** (décision de l'auteur du 30 novembre : « le dispensaire doit être pour une population donnée, la police aussi, une population donnée par case » ; il a choisi la capacité, 2 000 habitants pour un poste de police comme pour un dispensaire). Cette règle vaut pour **tous** les postes, ceux de l'État compris :
   - **Capacité** : un poste de police sert 2 000 habitants (`DISTRICT.policePerPop`, ou mieux `OFFICE_TYPES.police.capacity`) ; la préfecture compte comme un poste de police (proposition) ; un dispensaire soigne 2 000 habitants (`OFFICE_TYPES.dispensary.capacity`).
   - **Partage** (dans `computeCoverage`) : chaque poste répartit sa capacité entre les cases qu'il atteint, au prorata de leur population pondérée par son facteur de distance d'aujourd'hui (plein à 5 km, nul à 10 km) ; la capacité reçue par une case est la somme de ce que lui donnent les postes qui l'atteignent ; son **facteur de capacité** vaut min(1, capacité reçue ÷ population de la case), et 1 pour une case vide.
   - **Effet** : la présence de l'État (`c.coverage`) vaut la portée d'aujourd'hui (préfecture, police, avant-poste, postes frontière, routes) × le facteur de capacité de la police ; les soins (`c.health`) valent la portée des dispensaires × leur facteur de capacité (× le budget, les postes et le savon comme aujourd'hui). Tout ce qui lit `c.coverage` et `c.health` suit (impôts, fièvres, pages).
   - **Où le district bâtit** (une fois par mois, après ses marchés, un seul service en chantier à la fois, dans l'ordre état civil, police, dispensaire) : l'**état civil** à son siège si la case du siège n'est enregistrée par aucun bureau, puis dans le bourg le plus peuplé de son territoire qui reste hors de tout enregistrement (pas de capacité pour l'état civil) ; un **poste de police**, puis un **dispensaire**, dans la case de son territoire qui a le plus d'habitants non servis (population × (1 − facteur de capacité)), tant qu'il en reste au moins 1 000 dans une case (`DISTRICT.serviceMinUnserved`, proposition : la moitié d'un poste) ; plusieurs postes peuvent s'élever sur la même case ;
   - le chantier est celui du modèle de l'État (`PROJECTS.civil`, `police`, `dispensary`), mené comme un chantier du district (A1 : `p.district`, approvisionné par la Société nationale, payé sur sa caisse, sans les règles du catalogue « un seul par pays » ou « un par case ») ; achevé, il devient un bureau du district ; au journal : « District de X : poste de police à Y ».
   - **Le catalogue de l'État** ne change pas (un poste de police par case, un seul dispensaire) : hors des districts, les cases sont petites.
   - **Mesurer et dire** dans le compte rendu : sur la partie de l'auteur, la présence et les soins de chaque case peuplée avant et après la règle, l'impôt de l'État de la première semaine avant et après, et combien de mois il faut aux districts pour combler leurs cases.
3. **Condition d'ouverture (le solde courant jamais négatif)** : un service ne se lance que si (a) la caisse couvre le devis, comme une extension de marché (`districtLaunch` : marge, réserve des mensualités, sommes engagées), et (b) les recettes propres d'un mois (`districtRev12 / 12`) couvrent, avec une marge de 10 % (`DISTRICT.serviceMargin` 1,1, proposition), les mensualités plus le fonctionnement des services déjà ouverts plus celui du nouveau. Sinon la page dit ce qu'il attend : « attend l'argent : X sur Y » ou « attend des recettes : X par mois sur Y ».
4. **Le fonctionnement** (au changement de mois, après les mensualités, avant les chantiers) :
   - **Personnel** : les postes du modèle (`OFFICE_TYPES[type].staff` : état civil 1 Q + 1 N, police 1 Q + 6 N, dispensaire 1 T + 2 N), embauchés parmi les actifs libres comme les chantiers du district, et comptés comme employés (comme `state.privateBuilders` ou `state.researchStaff` : `sim_households.js` l. 25, `corpsRivals`, `freeActives` dans `sim_labor.js`). Salaires au barème (`WAGES`), payés sur la caisse et versés aux ménages. Un poste non pourvu ne se paie pas et baisse le facteur ; la page le dit.
   - **Savon du dispensaire** : 20 kg par mois, pris comme celui des dispensaires de l'État (`healthMonth` : entrepôts les plus proches, `buyGoods` au vendeur), payé sur la caisse du district.
   - **Fermeture** : si la caisse ne couvre pas le mois des services (après les mensualités), le dernier service ouvert ferme (« fermé faute de recettes » : son personnel part, il n'a plus d'effet ni de coût) ; il rouvre quand la condition 3 (b) est de nouveau remplie. La caisse ne passe jamais sous zéro.
5. **L'impôt du district porte sur la population enregistrée** : dans `districtsCollectTax` (et `districtCover`), seule compte la population des cases du district enregistrées par un bureau de l'état civil (de l'État ou d'un district). La page et le budget le disent. C'est pourquoi l'état civil s'ouvre en premier.
6. **Le budget (A2)** : la ligne « fonctionnement » (`services` dans `districtBudgetPresent`, aujourd'hui 0) vaut 12 mois des services ouverts, plus ceux que le programme prévoit à partir de leur achèvement estimé ; le programme compte les bâtiments de service prévus (au devis du jour) en plus des extensions de marché. L'écran d'octobre et le bilan de janvier suivent.
7. **Page Intérieur › Districts** (`ui_districts.js`) : par district, ses bureaux (type, lieu, postes pourvus sur postes, ouvert ou fermé et pourquoi, coût du mois), la part de sa population enregistrée, présente (police) et soignée, et ce qu'il attend pour le service suivant. Le texte ne dit que ce que le district fait.
8. **Alerte** (style BV4-2, une ligne par cause) : « N districts ont fermé un service faute de recettes », avec le lien vers la page.
9. **Sauvegarde** : `SAVE_VERSION` 47 (si `sim_save.js` est déjà passé à 47 quand tu commites, prendre le suivant et le dire), migration une seule fois : `d.services` et ce qu'il faut ; les bureaux de l'État ne changent pas ; une ligne au journal qui ne nomme que ce qui existe. Ne pas toucher `VERSION` dans `index.html`.
10. **Documents** : section « Districts » de `docs/REGLES_DU_JEU.md`, la ligne « Police et état civil à bâtir librement » et la ligne « Santé » (les bureaux de district), `docs/CARTE_DU_CODE.md` si une fonction notable s'ajoute, la ligne en tête de `docs/BILAN_MAJ.md`.

**Pas dans B** : le cadastre et l'impôt foncier (C) ; les pistes et l'entretien des voies (D) ; une capacité d'enregistrement par bureau (un bureau enregistre tout ce qui est à 2 cases, comme aujourd'hui).

**Fichiers** : `sim_districts.js`, `ui_districts.js`, `data_institutions_publiques.js` (`DISTRICT`), `sim_finance.js` (`computeCoverage`, la somme des bureaux d'un ministère), `sim_government.js` (`registeredPop` si besoin, le moins de lignes possible), `sim_population.js` (`healthMonth` : le savon des dispensaires du district), `sim_households.js` (l'assiette de l'impôt du district, les employés), `sim_labor.js` (les actifs employés), `sim_construction.js` (l'achèvement d'un chantier de service du district), `sim_alerts.js` si l'alerte n'est pas dans `sim_districts.js`, `sim_save.js` ; les documents.

**Vérifier**
- **La partie de l'auteur** (`rasi-1876-09-10.json`) se charge en version 47. Dire, par district, ce qui est enregistré, présent et soigné au chargement, et l'effet de la règle du point 5 sur l'impôt du premier mois (avant, après). Puis 6 mois : les services lancés dans l'ordre, leur achèvement, leur personnel, leur coût payé sur la caisse ; la part enregistrée et l'impôt qui remontent ; la présence et les soins des bourgs servis ; audit à 0 chaque semaine ; aucune caisse négative ; le fonctionnement des ministères de l'État inchangé.
- **Cas forcé** : faire tomber les recettes d'un district qui a des services (taux d'impôt du district à 0) : le dernier service ferme, la caisse reste positive, l'alerte apparaît ; il rouvre quand le taux revient.
- **Budget d'octobre** : la ligne de fonctionnement et les bâtiments de service au programme, chiffres lus et expliqués.
- **La partie jouée** du lot T, avant et après (ports 8810 à 8819), comparée ligne à ligne ; **une partie sans joueur de 5 ans** avec l'audit à 0 ; **une sauvegarde de la version d'avant** (46) se charge.

#### C — Le cadastre du district et l'impôt foncier (consigne complète, 30 novembre ; **en pause** : avec la V4, la semaine prochaine, décision de l'auteur du 30 novembre)

**Décisions de l'auteur (30 novembre), à ne pas redemander** : le cadastre est « un service continu local qui assure l'enregistrement et la collecte de l'impôt foncier » (pas de brigades) ; **impôt foncier : 10 % des loyers**. Propositions de la session maîtresse, sans objection : 1 Q + 1 N (260 par mois), dans le bâtiment de l'état civil, un bureau pour 2 500 habitants ; le Bureau du cadastre de l'État, le régime des titres et l'impôt foncier du choix fondateur des Finances (`landTax`, `landTaxPlace`) ne changent pas.

**Ce qui existe** : les ménages locataires (contractuels, migrants) paient un loyer aux propriétaires fondateurs (`housingWeek`, `sim_households.js` : `rentPaid`, versé en bénéfices, `toHH('profits', …, 'rent')`).

1. **Le bureau du cadastre du district** : un nouveau type de bureau (`OFFICE_TYPES.districtCadastre`, « Cadastre du district », 1 Q + 1 N, 260 par mois, sans portée de couverture), sans chantier : il s'installe dans un bureau de l'état civil du territoire (de l'État ou du district). C'est un **service** au sens de B : même condition d'ouverture (point 3 de B), même fonctionnement (personnel parmi les actifs libres, salaires sur la caisse, facteur des postes pourvus), même fermeture faute de recettes. **Ordre des services** : état civil, **cadastre**, police, dispensaire.
2. **Un bureau pour 2 500 habitants** : le district ouvre un bureau de plus tant que sa population dépasse 2 500 × ses bureaux (dans le même bâtiment), aux mêmes conditions.
3. **L'enregistrement, continu** : `d.cadastre.share`, la part enregistrée des logements du district, monte chaque mois de 250 habitants par bureau ouvert et pourvu (× son facteur), sans dépasser la capacité des bureaux (2 500 habitants chacun) ni la population ; elle ne baisse pas quand un bureau ferme (ce qui est enregistré le reste), mais n'avance plus.
4. **L'impôt foncier** (chaque semaine, à l'étape du loyer) : 10 % (`DISTRICT.landTaxRate` 0,1) des loyers touchés par les propriétaires pour les locataires qui vivent dans le district (`rentPaid` × la part de la population du district parmi les locataires, comme pour l'impôt sur le revenu), × la part enregistrée. Pris sur les loyers des propriétaires, versé à la caisse du district (`districtCredit(d, 'land', …)`). Rien par magie : les propriétaires touchent d'autant moins. Hors district, rien ne change.
5. **Budget (A2)** : une ligne « impôt foncier » dans les recettes propres (12 derniers mois), le cadastre dans le fonctionnement ; l'écran d'octobre et le bilan de janvier suivent.
6. **Page Districts** : par district, ses bureaux du cadastre (postes, ouvert ou fermé), la part enregistrée et sa progression, l'impôt foncier du mois et des 12 mois.
7. **Sauvegarde** : `SAVE_VERSION` suivant celui de B, migration une seule fois (`d.cadastre = { share: 0 }`), une ligne au journal qui ne nomme que ce qui existe. **Documents** : section « Districts » des règles, la carte du code si besoin, la ligne du bilan.

**Fichiers** : `sim_districts.js`, `ui_districts.js`, `data_institutions_publiques.js`, `sim_households.js` (`housingWeek`), `sim_save.js` ; les documents.

**Vérifier** : la partie de l'auteur, 6 mois : le cadastre s'ouvre après l'état civil, la part enregistrée monte de 250 habitants par bureau et par mois, l'impôt foncier suit (proche de 10 % des loyers du district × la part enregistrée, chiffres lus), les bénéfices des propriétaires baissent d'autant ; audit à 0 chaque semaine ; aucune caisse négative ; partie jouée du lot T avant et après (ports 8820 à 8829) ligne à ligne ; partie sans joueur de 5 ans ; sauvegarde de la version d'avant.

#### D — Les pistes du district et l'entretien des voies (consigne complète, 30 novembre ; **en pause** : avec la V4, la semaine prochaine, décision de l'auteur du 30 novembre)

**Décisions de l'auteur (30 novembre), à ne pas redemander** : le district fait les « routes, et l'entretien des voies », « Entretien des pistes » compris. Propositions de la session maîtresse, sans objection : pistes 1 par km et par mois (nouveau), routes empierrées 4 (règle actuelle) ; payé par le district dans son territoire, par les Travaux publics ailleurs ; sans entretien, l'état d'une piste baisse de 1 à 0 en un an, puis la piste disparaît ; parties en cours : toutes les pistes en bon état. L'entretien passe avant les services.

**Ce qui existe** : une case a une piste (`c.road`) ou une route empierrée (`c.paved`, `c.condition`) ; l'empierrement s'use sans le budget des Travaux publics (`roadsWeek`, `sim_construction.js` ; `ROAD.pavedUpkeepPerKmMonth` 4, `pavedDecayPerWeek` 0,02) ; une piste se bâtit en segments (`planRoad`, `launchRoad`, `finishSegment`, `sim_roads.js`) ; les points reliables (`roadPoints`).

1. **L'entretien, qui paie** : chaque mois, 1 par km de piste (`ROAD.trackUpkeepPerKmMonth`, nouveau) et 4 par km de route empierrée, par case (`MAP.cellKm` km par case). Une case dans un district : sa caisse paie, **avant** les services et après les mensualités (le district ne lance aucun service ni chantier s'il ne couvre pas son entretien) ; ailleurs : les Travaux publics (une ligne de plus dans leur fonctionnement, `opexRunning`, et dans le budget de l'État). Les cantonniers : un paiement de service aux ménages, comme l'entretien empierré aujourd'hui (le dire dans les règles).
2. **L'usure** : une piste a un état (`c.trackCondition`, 1 au départ) ; payée, elle reste à 1 (ou remonte) ; impayée (district sans argent, Travaux publics sous-financés : la même règle que `roadsWeek`), elle perd 1/52 par semaine ; à 0, la piste disparaît (`c.road = false`), une ligne au journal, `afterMapChange`. La route empierrée garde sa règle, payée par le district dans son territoire.
3. **Les pistes du district** : une fois par mois, après les marchés et les services, le district relie à son siège, par une piste, le point de son territoire le plus proche qui n'y est pas encore relié par la route (bourgs, hameaux, sites, entrepôts : `roadPoints` limités au territoire), un seul chantier de piste à la fois. Tracé : `planRoad` depuis le siège (ou la piste existante la plus proche) ; mené comme un chantier du district (A1 : `p.district` sur la piste et ses segments, embauche parmi les actifs libres, approvisionné par la Société nationale, payé sur la caisse). Condition : la caisse couvre le devis (comme une extension de marché) et les recettes d'un mois couvrent, avec la marge de B, les mensualités, l'entretien (celui de la nouvelle piste compris) et les services ouverts.
4. **Budget (A2)** : l'entretien dans le fonctionnement ; les pistes prévues dans le programme.
5. **Page Districts** : km de pistes et de routes du territoire, leur état, l'entretien du mois, la piste en chantier ou ce qu'elle attend. **Page des Travaux publics** : l'entretien hors districts. **Carte** : une piste usée se voit (le calque des routes, un trait plus pâle sous 0,5).
6. **Sauvegarde** : `SAVE_VERSION` suivant, migration une seule fois (toutes les pistes à 1), une ligne au journal. **Documents** : « Districts », « Routes » et « Transport » dans les règles, la carte du code, la ligne du bilan.

**Fichiers** : `sim_districts.js`, `ui_districts.js`, `data_institutions_publiques.js` (`ROAD`, `DISTRICT`), `sim_construction.js` (`roadsWeek`, `opexRunning`), `sim_roads.js` (le moins de lignes possible), `ui_map.js`, la page des Travaux publics, `sim_save.js` ; les documents.

**Vérifier** : la partie de l'auteur, 1 an : l'entretien payé par chaque district et par les Travaux publics (km et sommes lus), les pistes du district lancées et achevées, aucune piste perdue tant que l'entretien est payé ; **cas forcé** : un district sans recettes : ses pistes s'usent et l'une disparaît au bout d'un an, la caisse reste positive ; audit à 0 chaque semaine ; partie jouée du lot T avant et après (ports 8830 à 8839) ligne à ligne, chaque écart de temps de trajet expliqué ; partie sans joueur de 5 ans ; sauvegarde de la version d'avant.

### BV4-8 — Le parapheur refait (retour de l'auteur du 1er décembre)

Constat et maquette : `docs/PARAPHEUR.md`, « Retour du 1er décembre 2026 ». L'auteur a d'abord voulu attendre sa partie de 20 ans, puis il a changé d'avis le même jour : « fais l'update, le parapheur me donne la paresse ». C'est un lot de présentation. **L'effet d'une décision ne change pas** : les mêmes fonctions décident (`parapheurDecide`, `parapheurDecideConcessions`, `parapheurRead`). Seule exception : le point 7, les doublons.

1. **L'écran.** Il reste plein écran, et la bannière (mécontentement, loyauté) ne change pas.
   - La barre du haut montre « Parapheur du Gouverneur », le compte (« 7 à décider · 2 à lire ») et Fermer (Échap). L'objet de la pièce n'y figure plus : il est dans la feuille.
   - En dessous, deux zones sur le fond « table » (`--bg`) : la pile à gauche (environ 260 px) et la feuille au centre. Les colonnes « Situation » et « Parties prenantes » disparaissent.
2. **La pile.**
   - Elle a deux parties. « À décider » réunit, dans l'ordre de `parapheurQueue`, la Défense, les renouvellements, les dossiers, les offres, les concessions du mois, les licences et les recommandations. « À lire » réunit les notes et le Mandat.
   - Dans « À décider », les pièces sont rangées sous le titre de leur genre, avec leur nombre (« Recommandations · 7 »). Un clic sur ce titre replie ou déplie le genre.
   - « À lire » est replié au départ : l'auteur trouve qu'une pile longue « remplit tout ». Ce qui est replié est retenu pendant la partie (`ui`), mais pas sauvegardé.
   - Chaque pièce tient sur une ligne : l'objet court (coupé avec « … »), puis, en petit, le ministère, le numéro et la date. Un point carmin marque une priorité haute. La pièce ouverte est surlignée (fond `--folder`, filet carmin à gauche).
   - Un clic sur une ligne ouvre la pièce. ← → et les flèches sous la feuille passent toujours d'une pièce à l'autre, dans l'ordre de la pile, genres repliés compris.
3. **Deux liasses à lire, au lieu de pièces une par une.**
   - **Les notes trimestrielles** non lues d'un même trimestre forment une seule pièce, « Notes du 2e trimestre 1860 » (clé `notes:<qid>`). Elle a une section par ministère : ses chiffres avec l'écart, ses objectifs, ce qui était à surveiller et ses recommandations en attente. « Lu » classe toutes ces notes : les deux boutons d'aujourd'hui deviennent un seul.
   - **Le Mandat** devient une seule pièce, « Mandat : 3 échéances à moins de 6 mois » (clé `mandate`). Elle montre un tableau (bâtiment, échéance, état), la plus proche d'abord, avec « en retard » en carmin. « Lu » classe les échéances qui y figurent. Une échéance qui entre plus tard dans les 6 mois fait revenir la pièce, avec elle seule. Le lien « Voir le Mandat » reste.
   - Les numéros (`seen`) et `P.read['man:…']` gardent leur forme : rien à migrer.
4. **La feuille**, c'est-à-dire la pièce au centre. Sa largeur de lecture est d'environ 680 px au plus, sur un papier plus clair que `--paper`, avec un bord `--folder-edge`.
   - **L'en-tête** tient sur une ligne, en petites capitales : ministère, « pièce n° », date et genre. À droite, un **tampon** incliné en carmin dit « Urgent » pour une priorité haute ou « En retard » pour une échéance dépassée ; sinon, pas de tampon.
   - **L'objet** apparaît une seule fois, en titre (`--display`), suivi du **texte**.
   - **Les faits** ne restent que s'ils ne répètent ni l'en-tête ni le texte. Les notes (Ministère, Trimestre) et les recommandations (Ministère) n'en ont plus. L'auteur et l'urgence d'une recommandation passent dans l'en-tête (« Ifé Balo, compétence 2/5 »). Les dossiers, licences, offres et concessions gardent les leurs.
   - **La situation** (carte, courbe ou chiffres) se place dans la feuille, sous le texte, et seulement si elle porte sur la pièce. Le « bilan » générique (trésorerie, capital, solde) disparaît des recommandations, des échéances du Mandat et des notes. Un dossier sans case ni courbe ne le garde que s'il coûte quelque chose.
   - **Les avis en marge** : une ligne par partie prenante, avec un filet à gauche, sur le modèle « Commerce, Ifé Balo : … ». Viennent ensuite la position, en petit tampon (pour en `--pos`, réservé en `--sienna`, contre en carmin), puis le chiffre. La phrase « Aucune autre partie n'est touchée » disparaît. L'explication des règles des positions passe dans une infobulle (`title`) sur le titre « Avis ».
   - **Le visa** se trouve en bas de la feuille, après un filet double. Il donne d'abord « Proposition : … », puis les boutons de décision : ceux d'aujourd'hui, avec les mêmes libellés, dessinés en tampons (bordure bleu de Prusse, la première décision en plein). Suivent le lien vers la page du ministère, puis ◀ « 3 sur 9 » ▶.
   - La feuille défile si elle est longue ; la pile défile à part.
5. **Téléphone** (largeur sous 900 px) : la pile passe au-dessus de la feuille. Elle est repliée par défaut, sauf la ligne de la pièce ouverte. Rien ne déborde en largeur.
6. **Pile vide** : comme aujourd'hui, avec le lien vers les Archives.
7. **Recommandations en double** (`issueRecommendation`, `sim_government.js`).
   - Une recommandation dont la clé (`key`) est déjà en attente dans `state.recs` ne s'ajoute plus. La recommandation en attente est **mise à jour** (date, texte, urgence, auteur). Elle garde son id, donc son numéro de pièce. Le journal le dit (« … (mise à jour) »). Le reste ne change pas (`repeatDays`).
   - **Partie antérieure** : `SAVE_VERSION` passe à 48, avec une migration qui joue une fois. Pour chaque clé en double, la recommandation la plus récente reste ; les autres vont aux archives des recommandations comme « remplacée ». Une ligne s'écrit au journal du jeu, seulement s'il y avait des doublons.

**Hors de ce lot** : approuver une recommandation pour lancer ce qu'elle propose, qui est un changement de règle à concevoir plus tard ; les outils de l'État producteur ; la page Archives ; le parapheur de la Défense ; le bureau du Gouverneur.

**Fichiers** : `ui_parapheur.js` ; `index.html`, pour la feuille de style du parapheur seulement ; `sim_parapheur.js` (les liasses dans `paraList` et `paraBuild`, `parapheurRead`) ; `sim_government.js` (`issueRecommendation`) ; `sim_save.js` (version et migration) ; `ui_actions.js` (clics de la pile et des genres) ; `docs/REGLES_DU_JEU.md` (« Le parapheur du Gouverneur ») ; `docs/BILAN_MAJ.md` ; `docs/CARTE_DU_CODE.md` si une section s'ajoute.

**Vérifier**
- Une partie neuve avancée de 200 jours (`advanceDay`) montre une pile en deux parties, « À décider » et « À lire ». Chaque recommandation n'y figure qu'une fois, et il n'y a qu'une pièce pour les notes et une pour le Mandat.
- Pour chaque genre de pièce (dossier avec carte, licence, offre, concessions du mois, recommandation, notes, Mandat), une capture de la feuille montre qu'il n'y a aucune zone vide et que l'objet n'est écrit qu'une fois. Chaque bouton décide comme avant : la pièce part aux archives avec son relevé.
- Le clic dans la pile, ← →, Échap, le pliage et le dépliage fonctionnent, ainsi que l'arrêt du 22 qui ouvre la pièce des concessions.
- À 375 px de large, rien ne déborde.
- Une sauvegarde de la version 47 qui contient des doublons se charge, et la migration joue une fois, avec sa ligne au journal.
- La partie jouée du lot T, avant (version 20261324) et après, se compare ligne à ligne : aucun écart n'est attendu, hors du nombre de recommandations.
- Une partie sans joueur de 5 ans garde l'audit de la monnaie à 0.

### BV4-9 — Le parapheur dans le bureau du Gouverneur, en grand, avec les alertes (retour de l'auteur du 1er décembre)

L'auteur, après BV4-8 : « de base, le parapheur devait être dans le bureau du gouverneur, pas être quelque part en haut. Le parapheur est très mal placé actuellement. Ça te sort de la logique du jeu. » Il devait être un onglet du bureau, qui fond des onglets inutiles en quelque chose d'opérationnel. Il a choisi d'y fondre **les Alertes** (et seulement elles). Sur son écran (ThinkPad E15, 15,6 pouces, 1920 × 1080), « la fiche, même si elle est bien conçue, prend très peu d'espace ». La règle de `CLAUDE.md` s'applique : une page tient sur un écran, sans défiler. C'est un lot d'interface : aucune règle du jeu ne change, et l'état sauvegardé non plus. **Pas lancé** : l'auteur a arrêté de coder pour l'instant (1er décembre) ; il dira quand.

1. **Le parapheur est l'onglet « Parapheur » du bureau du Gouverneur** (`governorSummary`, `parapheurPageHtml`, `ui_bureaux.js`).
   - L'onglet montre le parapheur lui-même, dans la zone du bureau : la liste des bureaux à gauche et l'en-tête du Gouverneur, avec sa bannière, restent visibles.
   - L'écran plein à part (`#parapheur`, `paraOpen`, `paraClose`, « Fermer (Échap) ») disparaît, ainsi que le résumé et le bouton « Ouvrir le parapheur ».
   - Le bouton du haut, « Parapheur · N pièces », reste : il ouvre Gouverneur › Parapheur.
   - L'arrêt du 22 sur les concessions (`paraStopOn`) ouvre ce même onglet, sur la pièce.
   - Les liens qui menaient à Gouverneur › Alertes mènent au Parapheur.
   - ← → passent d'une ligne de la pile à l'autre quand l'onglet est affiché, jamais pendant une saisie.
2. **Toute la largeur.** Pile et feuille occupent la zone du bureau, sur la hauteur de la fenêtre ; la pile et la feuille défilent chacune à part, jamais la page.
   - La feuille n'est plus limitée à 680 px.
   - Quand la zone fait au moins 1 000 px, la feuille a deux colonnes : à gauche (environ 60 %), le texte, les faits, la situation et les tableaux (concessions, Mandat, notes) ; à droite, les avis, puis le visa (proposition, boutons, lien, ◀ ▶).
   - En dessous de 1 000 px, une seule colonne.
   - La liasse des notes garde ses cartes côte à côte, sur toute la largeur de la feuille.
3. **« À surveiller » : les alertes deviennent la troisième partie de la pile**, entre « À décider » et « À lire ». L'onglet « Alertes » disparaît.
   - Trois groupes, selon le niveau (`ALERT_LEVELS` : Urgent, À surveiller, Information). Chaque ligne est une alerte telle que `computeAlerts` la donne aujourd'hui, déjà regroupée par cause. Le groupe « Information » est replié au départ.
   - Un clic ouvre l'alerte sur la feuille : le tampon de son niveau, son texte, le lien vers la page où agir (celui d'`alertLink`) et « Masquer un mois » (la même action `mute-alert`).
   - Une alerte n'est pas une pièce : pas de numéro, pas d'archive. Le compte du bouton du haut ne compte que les pièces, comme aujourd'hui.
4. Les autres onglets du Gouverneur restent : Mission de prospection, Offres rapportées par les missions, Mandat, Journal officiel, Archives. Le Parapheur vient en premier.
5. **Téléphone** (sous 900 px) : comme aujourd'hui, la pile au-dessus de la feuille, repliée, et rien ne déborde.

**Hors de ce lot** : les autres onglets, la page Mandat, les rapports périodiques, le contenu des alertes, l'audit de production d'un bien.

**Fichiers** : `ui_bureaux.js` (bureau du Gouverneur, alertes) ; `ui_parapheur.js` ; `ui_actions.js` (raccourcis, clics) ; `index.html` (la feuille de style du parapheur, le bouton du haut et la balise `#parapheur`) ; `ui_dialogs.js` ou le fichier de `render` si l'appel à `renderParapheur` y change ; `sim_alerts.js` et `sim_parapheur.js`, seulement pour les liens vers les Alertes ; `docs/REGLES_DU_JEU.md` (« Le parapheur du Gouverneur », « Alertes par cause ») ; `docs/BILAN_MAJ.md` ; `docs/CARTE_DU_CODE.md`.

**Vérifier**
- À 1536 × 730 (l'écran de l'auteur, à 125 %) puis à 1280 × 650, une capture de Gouverneur › Parapheur pour : une recommandation, un dossier avec carte, une licence, les concessions du mois, la liasse des notes, le Mandat, une alerte de chaque niveau. Rien ne fait défiler la page, et la feuille remplit la largeur.
- Le bouton du haut et l'arrêt du 22 ouvrent l'onglet, sur la bonne pièce.
- Chaque décision et « Lu » marchent comme avant.
- « Masquer un mois » retire l'alerte de la pile.
- ← → parcourent la pile, mais pas dans un champ de saisie.
- À 375 px de large, rien ne déborde.
- La partie du lot T, avant et après, se compare ligne à ligne. Seul le nombre de pages peut changer (l'onglet Alertes disparaît) : le dire.
- Une partie sans joueur de 5 ans garde l'audit à 0.

### BV4-10 — Plus de port attitré, et le PIB des exportations (retour de la partie 1860-1870)

Décision de l'auteur (1er décembre) : « Il ne faut pas un port attitré. La logique du port attitré partait du fait que je ne produirais tout que depuis un seul bâtiment. Or, ce n'est pas ce que je fais. » Et sur le PIB : « j'ai l'impression que le PIB est artificiellement tiré vers le bas » ; un sac vendu 145 à l'étranger ne compte que 44. Constat sur sa sauvegarde (avril 1870), voir « Retour de la partie 1860-1870 », points 11 et 12. Pas de changement de l'état sauvegardé : ni `SAVE_VERSION`, ni migration.

1. **Plus de port attitré** (`exportPort`, `sim_logistics.js`). Les ports d'export d'un bien sont tous ceux qui l'ont coché, avec le même repli qu'aujourd'hui (sinon tout port d'export, sinon tout port polyvalent ; un port d'import n'expédie jamais).
   - **Expédition** (contrats, puis accords commerciaux par mer) : la quantité de la semaine part de ces ports, d'abord de celui qui a le plus de stock libre du bien, puis des suivants, chacun dans la limite de son quai restant (`quayLeft`), jusqu'à la quantité voulue. Le rattrapage du mois et les pénalités ne changent pas.
   - **Acheminement** (`stockTargets`) : le volume d'un mois va vers le port d'export du bien le plus proche du plus gros stock libre du bien, et jamais vers un port plein (on passe au suivant). Ce que d'autres ports d'export du bien ont déjà en stock compte en déduction.
   - **La production qui entre dans un port d'export** (`takesOutput`, `outputRoom`) : un port d'export ne reçoit la production d'un bien coché que dans la limite de ce que les contrats et accords de ce bien en feront partir dans les 4 semaines qui viennent ; au-delà, elle va aux entrepôts. Aucun bien ne doit plus remplir un quai qui ne l'expédie pas.
   - La fiche du contrat (`ui_contracts.js`) dit de quel(s) port(s) il est parti cette semaine ; le motif de retard nomme le port bloqué et pourquoi (quai plein, stock absent).
   - Les contrats par terre (poste frontière) ne changent pas. Si un contrat par terre de la sauvegarde de l'auteur ne livre pas (Agba et Miji, par le poste frontière K1), en dire la cause dans le compte rendu, sans la corriger.
2. **Le PIB compte une exportation à son prix de vente** (`sellExport`, `gdpWeek`). La production reste comptée au prix intérieur quand elle sort ; à la vente à l'étranger, l'écart entre le prix de vente (hors droit de sortie, déjà compté dans les impôts) et le prix intérieur du jour s'ajoute au PIB de la semaine, dans une part nouvelle « Exportations au-dessus du prix intérieur » (`GDP_PARTS`, `sim_roads.js`), et du côté des revenus à l'excédent des entreprises (`GDP_INCOME`), pour que les deux côtés restent égaux. L'écart peut être négatif (vente sous le prix intérieur).
3. **Le PIB à prix de 1860.** Sur la page Finances › PIB (`gdpHtml`, `ui_finance.js`), à côté du PIB du mois et de l'année : le même ÷ l'indice des prix du jour (`priceIndex()`), avec le libellé « à prix de 1860 (indice des prix du jour) ». Calculé à l'affichage, rien de sauvegardé.
4. **Effets à dire dans le compte rendu** : les plafonds réglés en pourcentage du PIB (recherche, et tout autre) montent avec le PIB ; les mesurer sur la sauvegarde de l'auteur.

**Hors de ce lot** : les districts (BV4-11), les charrettes, la vente des charrettes oisives, la règle des améliorations, les contrats par terre.

**Fichiers** : `sim_logistics.js` ; `sim_finance.js` (`gdpWeek`) ; `sim_roads.js` (`GDP_PARTS`, `GDP_INCOME`) ; `ui_finance.js` ; `ui_contracts.js` ; `docs/REGLES_DU_JEU.md` (sections des ports et vocations, des contrats et du PIB). Pas `docs/BILAN_MAJ.md` : la session maîtresse écrit la ligne.

**Vérifier**
- Sur la sauvegarde de l'auteur (`C:/Users/USER/Downloads/rasi-1870-04-12.json`, à copier dans le dossier servi et charger avec `applyState`), 8 semaines : les contrats de vivres par mer livrent au moins 90 % de leur rythme de la semaine, depuis F17, E16 ou E15 ; les pénalités du mois tombent ; E15 et E16 ne sont plus pleins de bois brut ; les ventes des fermes publiques montent (`state.enterprises.farm.week.sales`). Donner les chiffres avant et après.
- Le PIB de la semaine sur cette sauvegarde, avant et après ; la part nouvelle ; le PIB à prix de 1860.
- La partie du lot T, avant et après, ligne à ligne : expliquer chaque écart.
- Une partie sans joueur de 5 ans garde l'audit à 0.

### BV4-11 — Les districts bâtissent leurs bourgs et reçoivent les services de l'État (retour de la partie 1860-1870)

Décisions de l'auteur (1er décembre) :
- « Les districts doivent construire eux-mêmes les bourgs. Ici, ça ne sert à rien d'avoir construit des districts. »
- « L'infrastructure policière, de santé qui est construite avant un district lui est transférée. L'État central ne garde rien. »
- « C'est lors de la création que ces services sont transférés. Donc, c'est une question de dotation. Parce que par après, moi, je ne vais plus rien construire. »
- Un district qui n'a pas l'argent d'un bourg : « On attend qu'il ait l'argent. Oui, bien sûr, on attend. Ou alors il fait une demande de dotation sur les 6 [mois] suivants. »

Ce lot change l'état sauvegardé : `SAVE_VERSION` 49, une migration.

1. **Le district bâtit ses bourgs** (`sim_districts.js`, une fois par mois, avec les marchés et les services). Quand une case habitée de son territoire est pleine (la règle de l'objectif « Habitat précaire » : habitants ≥ lots × `ALERTS.housingFull`, `sim_plan.js`), le district lance un chantier « Premier urbanisme » (`town`) sur une case de son territoire (comme `planCell`, restreint à ses cases), payé par sa caisse (`districtPay`), comme chantier du district (`p.district`). Un bourg en chantier à la fois par district. Condition d'ouverture : celle des services (la caisse couvre le devis majoré après les chantiers engagés). Les bourgs entrent au programme du budget de septembre (`districtProgram`).
2. **Pas l'argent : il attend, ou il demande une dotation sur 6 mois.** S'il n'a pas l'argent, il envoie au Gouverneur une pièce du parapheur « Demande de dotation » (le bourg, le lieu, le devis, ce qui manque), « accorder » ou « refuser ». Accordée : le manque est versé en six fois, un sixième à chaque changement de mois (comme les douzièmes, `state.grantsDue`, `districtsPayGrants`), et le chantier part quand la caisse le couvre. Refusée : il attend son argent, et ne redemande pas avant 6 mois. Une seule demande en cours par district.
3. **L'État ne bâtit plus de bourg, de poste de police, de dispensaire ni d'état civil sur un territoire de district.** `siteError` (`sim_construction.js`) refuse ces chantiers sur une case d'un district : « Territoire du district de X : c'est le district qui bâtit ici. » Les objectifs annuels (habitat précaire, couverture, santé) sautent les cases des districts. Les chantiers de l'État déjà commencés continuent ; à leur fin, le bâtiment va au district (point 4).
4. **À sa naissance, le district reçoit les services de l'État sur son territoire** : postes de police, dispensaires et bureaux d'état civil (pas la préfecture, ni les bureaux des ministères). Ils deviennent des bureaux du district (`district: d.id`) : hors du budget des ministères et des postes de l'État, payés par sa caisse, aux règles du lot B. La dotation de premier établissement proposée au nommage (`districtFirstGrantProposal`) ajoute 12 mois de fonctionnement de ces services ; le joueur peut la baisser.
5. **Parties en cours** : la migration transfère aux districts déjà nés les services de l'État sur leur territoire, et leur verse en une fois, avec les paiements de la semaine, 12 mois de fonctionnement de ces services (Trésor → caisse du district, sans écart d'audit). Une ligne au journal par district, qui nomme ce qui est transféré et la somme.
6. La page Districts (`ui_districts.js`) montre le bourg en chantier ou attendu, la demande de dotation et ses versements, les services reçus de l'État.

**Hors de ce lot** : les ports et le PIB (BV4-10), les marchés (inchangés), l'emprunt (inchangé).

**Fichiers** : `sim_districts.js` ; `sim_plan.js` ; `sim_construction.js` ; `sim_parapheur.js` (le genre de la pièce) ; `sim_save.js` ; `ui_districts.js` ; `ui_parapheur.js` si la pièce a besoin d'un rendu ; `ui_dialogs.js` (dotation au nommage) ; `docs/REGLES_DU_JEU.md` (section « Districts »). Pas `docs/BILAN_MAJ.md` : la session maîtresse écrit la ligne.

**Vérifier**
- La sauvegarde de l'auteur (`C:/Users/USER/Downloads/rasi-1870-04-12.json`) se charge : la migration joue une fois, ses lignes au journal nomment les services transférés, l'audit reste à 0 sur 10 semaines.
- Sur une partie gardée avec un district : quand une case de son territoire est pleine, le district lance un bourg ; sans argent, la demande de dotation arrive au parapheur ; accordée, six versements, puis le chantier ; refusée, pas de nouvelle demande avant 6 mois.
- L'État ne peut plus lancer de bourg, de police, de dispensaire ni d'état civil sur une case de district, et le message le dit.
- La partie du lot T, avant et après, ligne à ligne : expliquer chaque écart.
- Une partie sans joueur de 5 ans garde l'audit à 0.

### V4A-0 — Le district de la capitale dès 1860 (décisions de l'auteur du 5 décembre)

**D'où ça vient** : la mise à jour des flux d'information (`docs/V4_FLUX.md`) commence par la bourse (décision de l'auteur, 5 décembre : « pour faciliter le développement, on va commencer par la bourse »). Une bourse vit dans un district, et dans les parties de test aucun district ne naît avant 5 ans. L'auteur, 5 décembre : « pour les territoires hors district, on fait donc un district par défaut à la capitale au lancement », et il choisit que ce soit **un vrai district dès 1860** (caisse, impôt, loyers, marchés, services, budget), pas seulement une bourse rattachée à la capitale. Ce lot fait ce district ; la bourse (V4A-1, en observation) vient après, sur ce district.

**Décisions de l'auteur (5 décembre), à ne pas redemander** : la capitale est un district dès le lancement, avec toutes les règles des districts (A1 à D, BV4-11) ; les territoires hors de tout district passeront par sa bourse (V4A-1) ; transport : la règle actuelle.

1. **Naissance au lancement** : à la création d'une partie neuve (`sim_state.js`), le district de la capitale naît le 1er janvier 1860 par le même chemin qu'un district qui atteint `DISTRICT.minPop` (`updateDistricts`, `nameDistrict` dans `sim_government.js`), sans condition de population. Pas de second chemin de naissance : réutiliser celui qui existe, avec une seule exception pour la capitale au premier jour.
2. **La fenêtre de nommage** s'ouvre au premier jour comme pour tout district (nom, chef, dotation de premier établissement d'A2, que le Gouverneur peut mettre à 0). Proposition de la session maîtresse : nom proposé « District de » + le nom de la capitale.
3. **Toutes les règles des districts s'appliquent dès 1860, sans exception** : territoire de 10 km coupé au fleuve, caisse, impôt de 2 % (sur la population enregistrée à l'état civil : 0 tant qu'aucun état civil n'enregistre la capitale), loyers des places de marché (ils quittent le Trésor dès 1860), marchés bâtis par le district, services (état civil, cadastre, police, dispensaire), pistes et entretien, budget du 1er septembre 1860 et vote d'octobre. BV4-11 aussi : l'État ne bâtit plus bourg, police, dispensaire ni état civil sur ce territoire.
4. **Ce qui ne change pas** : hors de ce territoire, rien ; les autres districts naissent comme aujourd'hui ; les sièges des ministères et les bâtiments de l'État autres que ceux de BV4-11 restent à l'État.
5. **Mesurer et dire** (c'est le cœur de la vérification, car ce lot change la partie dès le début) : sur la partie jouée du lot T, avant et après, la date à laquelle la capitale a son état civil, sa police, son dispensaire et ses extensions de marché ; la caisse du district mois par mois ; ce que le Trésor ne touche plus (loyers, et ce que l'impôt du district prend aux ménages) ; la couverture alimentaire, la demande non servie, les ventes des commerçants. Si une étape du scénario du lot T (`outils/partie_jouee/scenario.js`) devient impossible (l'État ne peut plus bâtir un bâtiment qu'elle demande), l'adapter au plus simple et le dire.
6. **Parties antérieures** : rien ne change (une partie en cours garde ses districts tels qu'ils sont). Si l'état sauvegardé ne change pas, pas de `SAVE_VERSION`.
7. **Documents** : section « Districts » de `docs/REGLES_DU_JEU.md` (la capitale est un district dès 1860), `docs/CARTE_DU_CODE.md` si besoin, la ligne en tête de `docs/BILAN_MAJ.md`.

**Correction après le premier passage (l'auteur, 6 décembre)** : le premier passage a montré le district de la capitale bloqué (la police transférée coûte 900 par mois pour 100 à 900 de loyers ; fermée, elle empêchait l'état civil d'ouvrir, donc l'impôt restait à 0). Deux corrections : (a) un service fermé ne bloque jamais l'ouverture d'un service qui le précède dans l'ordre (état civil, cadastre, police, dispensaire) ; (b) l'auteur : « pour la police, on va aller à un système de dotation annuelle. C'est-à-dire que quand elles font leur budget, elles sont interdites d'avoir un budget négatif. Mais l'État peut donc leur offrir des dotations. Globalement, ça va retirer beaucoup de contraintes au district, mais on reverra plus tard » (en V5, la mise à jour politique). Pour tous les districts : le budget de septembre demande une **dotation de fonctionnement** égale au manque des recettes propres face aux mensualités, à l'entretien et aux services, en plus de la dotation d'investissement d'A2 ; le vote d'octobre a les deux lignes ; la dotation de premier établissement couvre aussi le fonctionnement jusqu'au premier budget ; si le Gouverneur coupe, les règles de fermeture jouent.

**Pas dans V4A-0** : la bourse et ses annonces (V4A-1) ; toute autre règle des districts.

**Fichiers** : `sim_state.js`, `sim_government.js` (le moins de lignes possible), `sim_districts.js` si la naissance du premier jour le demande, `ui_main.js` ou `ui_dialogs.js` si la fenêtre de nommage doit s'ouvrir au premier jour, `outils/partie_jouee/scenario.js` seulement si une étape devient impossible ; les documents.

**Vérifier**
- **Partie neuve** : le district de la capitale existe le 1er janvier 1860, sa fenêtre de nommage s'ouvre, sa dotation de premier établissement se verse ou se refuse ; son contour s'arrête au fleuve.
- **Un an** : ses services s'ouvrent dans l'ordre quand ses recettes le permettent ; aucune caisse négative ; audit de la monnaie à 0 chaque semaine.
- **La partie jouée** du lot T avant et après (ports 8840 à 8849), comparée ligne à ligne : ici des écarts sont attendus ; chacun a son explication et ses chiffres (point 5).
- **Une partie sans joueur de 5 ans** : audit à 0, aucune erreur ; **une sauvegarde de la version d'avant** se charge et garde ses districts.

### V4A-1 — La bourse de district et le commerce des entreprises (V4A-1a) (décisions de l'auteur du 5 décembre)

**D'où ça vient** : la mise à jour des flux d'information (`docs/V4_FLUX.md`, `docs/V4_FLUX_FICHES.md`, `docs/V4_FLUX_VARIABLES.md`, `docs/V4_FLUX_OBJECTIFS.md`) reconçoit un par un les acteurs de l'économie, avec une seule famille de variables, pour que l'économie se lise : aujourd'hui, quand une crise arrive, l'auteur ne sait pas d'où elle vient. L'auteur, 5 décembre : « pour faciliter le développement, on va commencer par la bourse », et « comme tu fais la bourse, tu vas créer le système de commerce chez les entreprises en même temps » ; **pour de vrai**, pas en observation (5 décembre). **Deux mises à jour** (l'auteur, 5 et 6 décembre) : « il y a la mise à jour conceptuelle de chaque acteur et il y a le passage par contrat […] je préfère faire une première partie de la mise à jour, qui est la création de la bourse et le fait de rewire tout le monde sur la bourse, puis faire les mises à jour conceptuelles une à une derrière. Donc, quelque part, le jeu reste fonctionnel. » Puis : « première mise à jour, tous les acteurs qui existent actuellement passent par contrat ; puis on corrige les mécanismes souffrant de ce passage : l'export, la construction, la distribution. » **Phase 1** (V4A-1a, V4A-1b) : la bourse, et tous les acteurs qui existent passent par contrat avec leur logique d'aujourd'hui. **Phase 2** (V4A-2 à V4A-4) : corriger l'export, la construction et la distribution, qui souffriront du passage. **Ensuite** : la refonte conceptuelle de chaque acteur, une par une (`V4_FLUX_FICHES.md`).

**Décisions de l'auteur, à ne pas redemander**
- Règles de la bourse (`V4_FLUX.md`, « Règles de la bourse », 28 novembre) : qui a un besoin ou une offre le poste ; pas d'offre ni de demande sans prix ; les offres n'ont pas de périodicité, la demande la fixe ; pour une offre, toutes les demandes classées par prix corrigé du transport, du plus haut au plus bas ; le vendeur reçoit toujours son prix ; le transport est payé par celui qui reçoit, à la Société nationale de transport (entre deux sites d'un même propriétaire : ce propriétaire) ; la bourse ne vérifie rien (la solvabilité relève du protocole de l'acheteur) ; elle valide tout contrat ; pas de quantité minimale garantie dans le pays ; les parties peuvent prolonger un contrat et le notifient à la bourse.
- Commission de 0,1 % de chaque transaction, au district qui tient la bourse (`V4_FLUX_OBJECTIFS.md`).
- Une offre est rattachée à l'établissement d'où part la marchandise, jamais au siège ; une entreprise de deux sites publie deux offres (`V4_FLUX.md`, « Le contrat et la bourse »).
- 5 décembre : la capitale est un district dès 1860 (V4A-0) et sa bourse sert aussi tout ce qui est hors district ; transport : **la règle actuelle** ; **l'offre la moins chère passe en premier** ; un contrat peut être **partiel** des deux côtés (une offre sert plusieurs demandes, une demande se remplit sur plusieurs offres ; le reste attend la semaine suivante) ; une page « Bourse ».

0. **D'abord, la propriété par établissement** (blocage 1 de l'état des lieux) : chaque tonne en dépôt appartient à un établissement précis (site public ou société privée, à son dépôt), au lieu de l'« invendu » compté par entreprise tous sites confondus (`unsold`). Une offre part de ce stock-là, plus la production de la semaine qui vient (vente en avance). Migration des parties en cours : répartir l'invendu actuel de chaque entreprise entre ses établissements, au prorata de ce qui est physiquement dans leurs dépôts ; ce qui ne se retrouve nulle part est perdu, avec une ligne au journal.
1. **Données** (nouveau `data_bourse.js`) : les gabarits d'une demande, d'une offre et d'un contrat (`V4_FLUX_FICHES.md`, « Gabarits » ; `V4_FLUX_VARIABLES.md`, §2 : noms de variables à reprendre tels quels, nature état / décision / résultat, jamais de variable nue « quantité ») ; `BOURSE` : commission 0,001, durée de vie d'une annonce (proposition : 4 semaines), durée d'engagement par défaut (proposition : 1 mois, renouvelée tant que le besoin dure).
2. **La bourse** (nouveau `sim_bourse.js`) : une bourse par district (`d.bourse`), celle de la capitale servant les cases hors district. Chaque semaine (étape `bourseWeek` dans la boucle, après les décisions des entreprises et avant la logistique ; l'ajouter à « Boucle de simulation ») : prendre les offres de la moins chère à la plus chère ; pour chacune, les demandes compatibles (prix maximal ≥ prix de l'offre + transport, règle actuelle), de la plus offrante à la moins offrante ; signer des contrats partiels jusqu'à épuiser l'offre ou la demande ; enregistrer chaque contrat (registre de la bourse) et les prix observés de la semaine par produit (plus bas, plus haut).
3. **Le commerce des entreprises** : toute unité de production (site public, société privée) publie chaque semaine **ses offres** (ce qu'elle a à vendre, depuis son établissement, à son prix) et **ses demandes d'intrants** (ce que son programme de production consomme, avec un prix maximal et une périodicité). Les prix viennent des règles de prix actuelles (lot R10 : chaîne des prix, marges ; ne pas inventer un nouveau moteur de prix) : l'offre à son prix de vente actuel, la demande à un prix maximal tiré du prix actuel et de sa marge (proposition : le prix au-delà duquel sa marge devient négative). **Solvabilité** : une entreprise ne poste une demande que si sa caisse couvre le contrat sur sa périodicité (proposition : un mois). **V4A-1a** porte la bourse et le commerce **entre unités de production** (intrants : bois brut, charbon, minerai, fer, argile, calcaire, noix de palme, huile, bétail, vivres d'un ranch…). **V4A-1b**, juste après, branche tous les autres acteurs qui achètent ou vendent du gros, avec leur logique d'aujourd'hui (consigne à écrire après l'état des lieux de V4A-1a) : la Société nationale (importation qui vend, réserve qui achète et libère, exportation qui achète pour les contrats internationaux), l'approvisionnement des entrepôts et des commerçants, les achats des bâtiments publics, les matériaux des chantiers, et le marché interdistrict du week-end. Entre les deux, les ventes à ces acteurs gardent les règles actuelles, sur ce qui reste après les contrats. La vente au détail des commerçants aux ménages ne passe pas par la bourse.
4. **Exécution du contrat** : à chaque échéance (périodicité de l'acheteur), la marchandise quitte le stock de l'établissement du vendeur et part par la logistique actuelle (ordres de transport de la Société nationale de transport, charrettes) ; à l'arrivée, l'acheteur paie le vendeur au prix du contrat, le transport à la Société de transport, et la commission à la caisse du district. Rien par magie : pas de livraison sans stock, pas de paiement sans livraison ; un contrat non livré ou impayé à l'échéance est marqué « en retard », puis « défaillant » au bout de la durée de vie d'une annonce. L'audit de la monnaie reste à 0 (nouveaux flux : vendeur ← acheteur, Société de transport ← acheteur, district ← acheteur).
5. **Ce qui disparaît** (décision « la bourse remplace les boucles ») : pour les intrants et les outils des unités de production, leur part de `stockTargets` et de `logistics` (l'État ne les achemine plus), l'expédition d'office de la production vers les ateliers voisins (`outputDestination`), et l'achat au prix national (`buyInput`, `buyGoods` pour ces besoins). **Outils** : chaque site les demande comme un intrant (demande mensuelle = son usure du mois, réserve fixe de `ENTERPRISE.toolBufferWeeks`), `toolTripWeeks` et `toolStockWeeks` disparaissent. **Importation automatique** : une demande d'intrant ou d'outils restée sans preneur pour un bien que personne ne vend dans le pays est importée par la Société (chemin d'importation actuel, sans licence), qui la livre par contrat. La production qui ne trouve pas d'acheteur à la bourse garde le chemin actuel vers l'entrepôt le plus proche (les commerçants, la Société et l'export y puisent jusqu'à V4A-1b et V4A-1c). Faire l'état des lieux d'abord : dans le compte rendu, la liste des chemins par lesquels une entreprise achète aujourd'hui ses intrants et vend sa production (fonctions et fichiers), et ce que ce lot remplace ou garde pour chacun.
6. **Page « Bourse »** (nouveau `ui_bourse.js`, accessible depuis la Veille économique et la page Districts ; une page sur un écran de 1440 × 900, sans défiler) : par district, par produit : offre et demande de la semaine (débit mensuel), contrats signés, débit resté sans preneur des deux côtés, prix le plus bas et le plus haut ; un clic sur un produit ouvre ses contrats (vendeur, acheteur, débit, prix, transport, état). Le texte ne dit que ce que la bourse fait.
7. **Sauvegarde** : `SAVE_VERSION` suivant, migration une seule fois (une bourse pour chaque district existant ; dans une partie sans district, celle de la capitale attend la naissance de son district), une ligne au journal qui ne nomme que ce qui existe. **Documents** : une section « Bourse » dans `docs/REGLES_DU_JEU.md` (et les sections des entreprises qui changent), « Boucle de simulation », `docs/CARTE_DU_CODE.md` (trois fichiers nouveaux, avec leur ligne dans la liste des scripts de `index.html`), la ligne du bilan.

**Décisions de l'auteur du 6 décembre, sur l'état des lieux (`docs/V4_BOURSE_ETAT_DES_LIEUX.md`), à ne pas redemander**
- **Vendre une semaine en avance** (« on peut vendre une semaine en avance ») : une unité de production poste son offre sur la production de la semaine qui vient (sa capacité programmée), pas seulement sur son stock ; l'appariement se fait donc avant la production, et la livraison part dès qu'elle sort. C'est la réponse aux délais (blocage 5).
- **Avances mensuelles des entreprises publiques** (« on va mettre à jour le système, alors ils peuvent demander des avances mensuelles ») : une entreprise publique dont la caisse ne couvre pas ses contrats d'achat du mois demande une avance mensuelle au Trésor, sur le modèle de l'avance de paie de l'État entrepreneur (remboursée sur ses ventes) ; elle poste alors ses demandes (blocage 6).
- **La boucle du jeu** (« le problème du jeu est que la boucle du jeu est lourde […] le but est de reconstruire les boucles avec le marché ») : la bourse **remplace** les boucles qu'elle prend en charge, elle ne s'y ajoute pas. Chaque acteur branché retire son ancien chemin (sa part de `stockTargets` et `logistics`, l'achat au prix national de `buyGoods`). Chaque lot mesure la durée d'une semaine de jeu avant et après (partie jouée et partie sans joueur) ; elle ne doit pas augmenter à la fin de la phase 1.
- **Les ports** (« il va falloir mieux construire le port, car on se retrouve avec 5 ports en 10 ans ») : à concevoir avec l'export, en phase 2 (V4A-2).
- Les prix (blocage 2) : proposition de la session maîtresse, sans objection à ce jour : l'offre au prix actuel du bien (`marketPrice`), la demande jusqu'au prix où l'acheteur ne fait plus de marge ; pas de nouveau moteur de prix.
- **Les licences d'importation** (blocage 7 ; l'auteur, 6 décembre : « pour les biens absents avec une demande locale, la Société d'import importe automatiquement les besoins non sourcés du pays ») : une demande restée sans preneur à la bourse, pour un bien que personne ne vend dans le pays, déclenche une importation par la Société nationale d'importation, **sans licence**. Le contrôle par licence ne joue plus sur ces besoins.
- **Le stock d'outils des entreprises** (l'auteur, 6 décembre : « il faut revoir la politique de stockage des outils des entreprises, ça crée des fluctuations inutiles »). Cause lue dans le code : la cible d'outils de chaque site (`toolStockWeeks`, `sim_logistics.js`) vaut 1,2 fois le délai du fournisseur ; ce délai saute du trajet de charrette depuis la forge (1 à 2 semaines) au délai d'une commande par mer (plusieurs semaines) dès que la production des forges passe sous l'usure du pays (`toolTripWeeks`, `c.import`), et inversement : toutes les cibles bondissent ou s'effondrent ensemble. Nouvelle règle à brancher avec la bourse : chaque site demande ses outils comme un intrant, par une demande mensuelle égale à son usure du mois (`toolWearPerWorkerMonth` × ouvriers), avec un stock tampon fixe (`ENTERPRISE.toolBufferWeeks`), qui ne dépend plus de l'origine des outils.
- **Mesurer la vitesse sur la partie de l'auteur** (l'auteur, 6 décembre) : sa partie 1860-1871 est sur Supabase (projet `rasi`, sauvegardes annuelles du 1er janvier 1865 au 1er janvier 1870, puis 12 avril 1870). Le registre des clics donne déjà la tendance : environ 10 s réelles par semaine de jeu en 1860, 20 s en 1862, 30 s en 1871 (temps du joueur compris). Chaque lot de la phase 1 charge la sauvegarde de 1870, exportée en fichier par l'auteur, et mesure la durée moyenne d'une semaine sur 8 semaines, avant et après.

**Pas dans V4A-1a** : la Société d'importation pour les autres besoins, la réserve, les chantiers et le marché interdistrict (V4A-1b) ; les nouvelles centrales (achat public, ville, export : V4A-1c) ; les ports et la correction de la construction et de la distribution (phase 2) ; la population et la refonte des autres acteurs (après) ; un nouveau moteur de prix.

**Fichiers** : nouveaux `data_bourse.js`, `sim_bourse.js`, `ui_bourse.js` ; `index.html` (les trois lignes de la liste des scripts, pas `VERSION`) ; `sim_core.js` (l'étape) ; les fichiers des entreprises où se font aujourd'hui leurs achats et leurs ventes (`sim_production.js`, `sim_enterprises.js`, `sim_private.js`, à confirmer par l'état des lieux) ; `sim_logistics.js` (la livraison d'un contrat) ; `sim_districts.js` (la commission, par `districtCredit`) ; `sim_finance.js` (l'audit, si un compte s'ajoute) ; `sim_save.js` ; les pages qui mènent à la Bourse ; les documents.

**Vérifier**
- **Partie neuve, 1 an** : des contrats se signent entre unités de production (exemples lus : exploitation forestière → scierie, mine de fer → bas fourneau, palmeraie → huilerie), se livrent et se paient à leur échéance ; le prix payé est celui du vendeur ; l'acheteur paie le transport et la commission ; la caisse du district reçoit la commission ; la page Bourse montre l'offre, la demande, les contrats, le débit sans preneur et le couloir des prix.
- **La partie jouée** du lot T, avant et après (ports 8850 à 8859), comparée ligne à ligne. **Des écarts sont attendus** : pour chaque bien d'intrant, dire où il allait avant et où il va maintenant, et expliquer chaque anomalie rouge nouvelle et chaque écart de production, de prix ou de durée.
- **Une partie sans joueur de 5 ans** : audit à 0 chaque semaine, aucune erreur, aucun NaN ; **une sauvegarde de la version d'avant** se charge.
- **La vitesse** : durée moyenne d'une semaine (8 semaines, après 2 de chauffe), avant et après, sur la partie sans joueur à 5 ans et, si l'auteur l'a déposée, sur sa sauvegarde de 1870 ; pour chaque étape de la semaine qui change (`bourseWeek`, `logistics`, `merchantsWeek`, production), sa part. Une semaine plus lente qu'avant est un défaut à expliquer, pas un résultat.

### BV4-2 — Retrouver toutes ses parties en ligne (l'auteur, 6 décembre)

**D'où ça vient** : l'auteur veut charger sa sauvegarde en ligne du 1er janvier 1870 pour l'exporter en fichier (mesure de la vitesse, V4A-1a). Dans un navigateur où cette partie n'est pas ouverte, le volet « En ligne » ne la montre pas : `cloudListSaves` (`sim_cloud.js`) ne lit que les sauvegardes de la partie ouverte (`cloudLink(state.gameUid)`, lien gardé dans le navigateur). L'auteur, 6 décembre : « lance une session juste pour cette mise à jour ».

1. **Le volet « En ligne »**, une fois connecté (`ui_cloud.js`, `cloudShowSaves`) : la liste de **toutes les parties du joueur** (table `games` : nom, dernier jour de jeu, mise à jour), la partie ouverte en tête et marquée ; un clic sur une partie montre ses sauvegardes (table `saves`, filtrée par `game_id`), avec le bouton « Charger » d'aujourd'hui. Une page tient sur l'écran (1440 × 900) : tableau compact, détail au clic.
2. **Charger une sauvegarde d'une autre partie** : `cloudLoadOnline` marche déjà (il rattache la partie chargée à son identifiant en ligne) ; vérifier qu'après ce chargement, la suite de la partie s'enregistre bien dans **cette** partie en ligne (pas dans une nouvelle), et que la partie ouverte avant n'est pas modifiée.
3. **Rien d'autre** : pas de changement de la base (tables, règles de sécurité : ne pas y toucher), pas de suppression de parties ou de sauvegardes, pas de bibliothèque. L'état sauvegardé ne change pas (pas de `SAVE_VERSION`).
4. **Documents** : la section « Partie en ligne » de `docs/REGLES_DU_JEU.md` (Grep sur « Partie en ligne »), la ligne du bilan.

**Fichiers** : `sim_cloud.js`, `ui_cloud.js`, éventuellement le CSS de `index.html` (pas `VERSION`), les documents.

**Vérifier** : sans connexion réelle (la session n'a pas le compte de l'auteur), avec des réponses simulées de `cloudFetch` dans le navigateur intégré : deux parties, des sauvegardes dans chacune ; la liste s'affiche, le clic montre les bonnes sauvegardes, le chargement appelle le bon chemin ; sans connexion, le volet est comme avant ; 0 erreur JS. La partie jouée du lot T, avant et après : identique.

### BV4-3 — Un volet « En ligne » lisible (l'auteur, 6 décembre)

**D'où ça vient** : en 20261329, l'auteur, connecté sur une autre machine, ne trouvait pas sa partie 1860-1871 : son compte a 11 parties, toutes nommées « Partie du 1 janv. 1860 » ; 8 sont vides (une ligne `games` est créée dès qu'une partie s'ouvre connectée, `cloudEnsureGame`), et la sienne était la 8e, cachée sous le défilement de la liste (190 px). L'auteur : « Oui, lance-la ».

1. **La liste** (`ui_cloud.js`, `cloudShowSaves`) : seulement les parties qui ont au moins une sauvegarde en ligne, plus la partie ouverte (marquée « ouverte ») ; triées par dernier jour de jeu, la plus avancée en tête ; nommées par leur date de jeu (« Partie arrivée au 23 juil. 1871 ») plutôt que par `name` ; une colonne « Sauvegardes » (nombre). Une ligne en dessous dit combien de parties sans sauvegarde sont masquées. Le nombre de sauvegardes par partie se lit en une requête (`saves?select=game_id`), pas une par partie.
2. **Pas de défilement caché** : la liste des parties et celle des sauvegardes tiennent sans barre de défilement pour 8 lignes ; au-delà, défilement visible.
3. **Rien d'autre** : ne pas changer la création des parties en ligne ni la base, ne rien supprimer.
4. **Documents** : la section « Partie en ligne » des règles, la ligne du bilan.

**Fichiers** : `ui_cloud.js`, `sim_cloud.js` si besoin, le CSS de `index.html` (pas `VERSION`), les documents.

**Vérifier** : la session maîtresse teste dans le navigateur avec des réponses simulées (11 parties dont 3 avec sauvegardes) ; la session de code relit et commite.

### Retour de la partie 1860-1870 (l'auteur, 1er décembre) : constats, rien de lancé

Sauvegarde du 12 avril 1870 : 32 000 habitants, 204 commerçants, 151 sociétés privées actives.

1. **Lenteur après 8 ans de jeu.** Mesurée sur la sauvegarde, une semaine prend 2,6 s, dont 2,2 s pour les commerçants (`merchantsWeek`).
   - Cause : pour chaque bien, chaque commerçant passe les 80 producteurs un par un (`merchantBuyFromProducers` → `buyFromSeller`), même ceux qui n'ont rien à vendre. À chaque appel, il retrie les 14 entrepôts par distance et relit leur stock libre : environ 5 000 appels par semaine.
   - Correctif proposé : ne passer que les producteurs qui ont du stock, trier les entrepôts une fois, et s'arrêter quand les entrepôts sont vides.
2. **« +1 sem. » cliqué plusieurs fois.** Le clic calcule la semaine d'un bloc (2,6 s). Les clics faits pendant ce temps attendent, puis jouent chacun une semaine : 4 clics donnent 4 semaines.
   - Correctif proposé : ignorer un clic fait pendant le calcul, et griser le bouton.
3. **Le calendrier.** Dans la simulation, les semaines sont complètes : la semaine se calcule chaque dimanche (le 1er janvier 1860 était un dimanche), soit du lundi au dimanche, sans coupure au changement d'année. En revanche, ce qui est mensuel ou annuel tombe un jour fixe, en pleine semaine : relevé du mois et notes du trimestre le 1er, programme de l'année le 1er janvier, ouverture du programme le 1er du mois prévu, concessions le 15 et le 22. Certains de ces événements arrêtent l'horloge en pleine semaine. Les dates n'affichent pas le jour de la semaine.
   - Demande de l'auteur : des semaines complètes, sans coupure. Si la semaine finit le 2 janvier, on va jusqu'au 2 janvier. Les jours de la semaine (lundi, mardi…) s'affichent.
   - Lecture proposée : tout ce qui est mensuel ou annuel se joue à la fin de la semaine qui contient la date. À confirmer par l'auteur.
4. **Le « grand massacre » du privé agricole.** Parmi les sociétés privées créées depuis 1860, beaucoup sont fermées : 49 fermes sur 78, 43 pêcheries sur 58, 34 scieries sur 61, les 8 exploitations forestières et 11 ranchs sur 83. Pendant ce temps, le prix des vivres est passé de 147 le sac (1863) à 44 (1870), alors que les fermes publiques s'agrandissaient sur ordre. Le chômage n'a pas suivi (1 à 2 %) : les transports ont pris la main-d'œuvre, avec 1 940 charrettes en service, chacune avec son charretier.
   - Ce qui manque pour comprendre : une société fermée ne garde ni sa date ni sa raison de fermeture, et le journal des choix ne note pas les fermetures. On ne peut donc pas dater le massacre ni le relier au Nord.

Suite du retour, le même jour (lecture de la sauvegarde et remarques de l'auteur) :

5. **Améliorations et sites neufs.** L'auteur se souvient d'une règle : quand 60 à 70 % des sites ont adopté une amélioration, les nouveaux sites sont construits avec, quitte à coûter plus cher. Cette règle n'existe ni dans le code ni dans les documents. Aujourd'hui, un site neuf naît sans amélioration et doit être modernisé ensuite (`adoptTech`, `sim_research.js`).
   - Pour le privé, c'est pire : un site de 10 N ou moins n'a pas de contremaître et ne peut rien adopter (`FOREMAN.free`, lot R6).
   - Situation en avril 1870 : 38 fermes publiques, 3 180 N, toutes modernisées ; 6 fermes privées qui produisent, 30 N, aucune modernisée. Depuis 1860, 49 sociétés de ferme ont fermé. Le prix du sac est passé de 147 à 44.
   - Demande de l'auteur : la règle des sites neufs équipés d'office.
6. **Charrettes.**
   - Charge : 0,5 t hors piste, 1 t sur piste, 1,5 t sur route empierrée (`CART_SURFACE`). L'auteur trouve 1 t trop peu et veut une recherche pour améliorer la charrette.
   - Emploi : les charretiers sont embauchés à la semaine par la Société nationale de transport. L'auteur veut qu'on pense dès maintenant à la façon dont ces emplois disparaîtront à terme.
   - Prix : une charrette à bœufs importée coûte 200 (`GOODS.cart`), moins qu'un bœuf (380). C'est incohérent : il faut du fer, du bois, des planches et des bœufs.
   - Idée de l'auteur : une mise à jour réservée aux charrettes.
7. **Contrats de vente non livrés.** Les dix contrats en cours sont des ventes : vivres à 118-145 le sac (44 dans le pays), huile de palme, bois brut. Ceux de vivres ne livrent presque rien.
   - 31 000 sacs dorment dans les entrepôts, dont 21 000 autour du port F17. Le port d'expédition choisi est le quai sauvage E15, où il n'y a rien.
   - Cause probable : `exportPort` prend le port d'export le plus proche de la plus grosse ferme, pas de l'endroit où est le stock.
   - Coût : environ 368 000 de pénalités cumulées, et des points de relation perdus.
8. **Recul du PIB en 1870.** Le PIB de la semaine passe d'environ 225 000 (fin 1869) à 209 000 (février-avril 1870), soit −7 %.
   - Le PIB compte la production au prix du marché. En trois mois, le sac est passé de 50 à 44 (−12 %), alors que la production monte (6 500 puis 7 650 sacs par mois). Ce prix explique une bonne part du recul.
   - Les exportations du mois sont tombées de 240 000 (juillet 1869) à 33 000 (avril 1870).
9. **Dette locale.** Les obligations placées dans le pays (à 6 % pour celles regardées) sont passées de 3,1 millions en janvier 1869 à 6,6 millions en avril 1870.
10. **Objectifs de l'auteur pour la décennie 1870.** Sortir de la dépendance aux vivres sans perdre la production : améliorer la technique et agrandir les fermes existantes plutôt qu'en construire, sauf dans de nouvelles régions. Exporter des planches au nord et de l'huile au sud, puis chercher le charbon de bois et les briques pour la construction.

Deuxième suite (sauvegarde chargée dans le jeu et interrogée) :

11. **Pourquoi les vivres partent par E15.**
    - Un bien n'a qu'un port d'export : le port d'export le plus proche de son plus gros site (`exportPort`). Pour les vivres, c'est la ferme d'Exploitations E14 (niveau 25), donc le quai sauvage E15.
    - Chaque port d'export reçoit aussi la production des biens cochés chez lui (`takesOutput`). E15 (600 t) est plein de bois brut (598 t), E16 (900 t) aussi (867 t). Or le bois brut ne part que par F17, son propre port d'export : il reste bloqué sur ces deux quais.
    - Les vivres des contrats n'entrent plus à E15 : 9 sacs par semaine. Pendant ce temps, le port F17 (2 600 t, quai de 400 t par semaine) garde 1 127 t de vivres et a de la place.
    - Demande de l'auteur : « il faut décentraliser tout ça ».
    - Proposition (session maîtresse) : un contrat ou un accord part de tout port d'export du bien, d'abord de celui qui a le stock ; un port d'export ne reçoit que ce qu'il peut expédier.
12. **Le PIB et les exportations.**
    - La production est comptée au prix du marché intérieur au moment où elle sort (`ent.week.valued`, `sim_production.js`). Une vente à l'étranger plus chère n'ajoute rien : l'écart (145 − 44 le sac) n'est dans aucune part de `gdpWeek`.
    - Le PIB est en prix courants : quand les prix baissent, il baisse même si l'on produit plus.
    - Le stock invendu est compté à sa valeur de marché : les fermes publiques produisent pour 76 000 par semaine et en vendent 30 000.
    - L'auteur juge que le PIB ne représente pas la vraie création de valeur.
13. **Planches.** Il reste environ 3 000 t de planches à fournir aux chantiers en cours ou en attente, pour 439 t produites par mois.
    - Répartition : ranchs privés 874 t (42 chantiers), bourgs 660, agrandissements 421, huileries 270, ports 245, scieries 206, fermes 157.
    - Pour l'auteur, ce n'est pas un manque de capacité, mais une montée brutale de la demande (fermes publiques visées au niveau 25).
14. **D'où vient la dette.**
    - Les fermes publiques ont reçu 5,39 millions d'avances du Trésor pour payer leurs salaires, sur 6,6 millions de dette locale. En une semaine, elles paient 81 000 de salaires pour 30 000 de ventes, et 32 984 sacs restent invendus.
    - Dépenses de l'État la dernière semaine : 106 000, dont 67 000 d'avances pour les salaires des entreprises publiques. Recherche : 6 000 par semaine. Intérêts : 7 800 par semaine.
    - Lecture de l'auteur : construction sans fin, recherche, personnel public qui grossit, et surtout les fermes publiques déficitaires.
15. **Districts (demande de l'auteur).**
    - Les districts bâtissent eux-mêmes leurs bourgs ; sinon, avoir des districts ne sert à rien.
    - La police et les dispensaires de l'État qui sont sur le territoire d'un district lui sont transférés quand le bâtiment du district est construit : l'État central ne garde rien.
    - Aujourd'hui, le district ne bâtit marchés et services que là où ceux de l'État manquent, et les bureaux de l'État restent à l'État (lot B).
16. **L'emploi des contremaîtres (Q) n'est pas automatique** (l'auteur : « un dernier défaut est la non-automatisation de l'emploi des Q »). **Fait, en ligne le 1er décembre (20261328)** : la proposition ci-dessous, acceptée par l'auteur (« Oui, corrige »).
    - En effectif fixe (État entrepreneur), le joueur règle à la main les Q de chaque site, et le calcul mensuel n'y touche pas (`foremenMonth`, `sim_labor.js`, correctif du 24 novembre). Quand un site grandit par niveaux, ses Q ne suivent pas.
    - Sur la sauvegarde d'avril 1870 : 6 palmeraies publiques de 60 N sans aucun Q perdent 50 % de leur production (le plancher de `FOREMAN`) ; 2 exploitations forestières de 55 N avec 1 Q perdent 15 % ; 10 fermes publiques perdent de 1 à 7 % ; 3 huileries 2 %.
    - Proposition (session maîtresse) : en effectif fixe, le joueur règle les N et les Q suivent seuls, assez pour encadrer tous les N (`ceil((N − 10) / 30)`, dans la limite du site), à chaque mois et à chaque changement d'effectif. Faute de Q libres, le poste reste vacant (règle actuelle). L'effectif automatique garde son calcul (un Q s'il vaut son salaire).

### R3 — Financement privé avec délai, et R1b (consigne complète)

Tout est décidé (audit de l'archive, décisions du 21 novembre). Deux parties : **A**, le financement privé de l'archive (nouveauté 1, avec un délai de décision d'**1 mois** au lieu de 3) ; **B**, le lot R1b (« planches » et délai d'une commande par mer, section R1b ci-dessus), fait dans le même lot. Les chantiers privés achètent déjà chez les marchands depuis R2 : ne pas y toucher. Ne pas commencer le patch des commerçants qui achètent dans les entrepôts (R2b).

**A. Financement privé** (référence : archive `sim_private.js` l. 1-240 et 457-610, `data_production.js` l. 306-329 et 1055, `ui_enterprises_trade.js` l. 236-278 ; archive en lecture seule) :

1. **Dossier de l'investisseur, décision 1 mois plus tard** (`PRIVATE.requestDelayMonths: 1` ; `queuePrivateFinance`, `processPrivateFinanceQueue`). Quand un signal décide un investisseur (comme aujourd'hui), il dépose un dossier : site neuf, agrandissement de son site, ou reprise d'une friche. Un mois plus tard, l'épargne privée décide, en vérifiant à cette date que le site est toujours possible et que l'épargne garde son plancher (`keepReserveMonths`) : versé, ou refusé avec sa raison. Une ligne au journal dans les deux cas ; les dossiers en attente et les 100 derniers décidés sont gardés. Pas de doublon (même genre, même type, même case). Le joueur ne décide rien : ce sont des affaires privées.
2. **Prêt sur 36 mois à mensualité fixe** (`loanTermMonths: 36`, `privateMonthlyPayment`, au taux `loanRate` plus l'effet des choix fondateurs). La première mensualité tombe à la mise en service du site, pas pendant le chantier ; les mois de pertes ne se comptent aussi qu'à partir de la mise en service. **Remboursement anticipé** décidé par la société elle-même : la moitié de son bénéfice après impôt (`repayShare: 0.5`), au-delà de sa trésorerie protégée (fonds de roulement et sommes engagées dans ses chantiers), rembourse le prêt en plus de la mensualité (`overpayPrivateLoan`). Pas de bouton pour le joueur (l'archive en avait un : l'État ne gère pas les sociétés privées).
3. **Fonds de roulement de 6 mois** de salaires, emprunté avec le chantier (`workingCapitalMonths: 6`, au lieu de 2).
4. **Agrandissements privés avec une provision de 10 %** (`expansionOverrunShare: 0.10`), par le même dossier à 1 mois : budget = devis × 1,10 ; d'abord les fonds propres (au-delà de la trésorerie protégée), puis un crédit complémentaire de l'épargne ; un dépassement au-delà de la provision se paie sur les fonds propres, puis sur l'épargne (`fundPrivateProjectOverrun`) ; à la fin du chantier, les fonds non dépensés se libèrent et la part de crédit inutilisée se rembourse aussitôt (`settlePrivateExpansionFinance`). Les règles d'agrandissement de la vraie base ne changent pas (niveaux, extensions, terre, gisement, forêt : « Bâtiments : site neuf, niveaux et extensions » dans `CLAUDE.md`).
5. **Tous les types de sites ouverts au privé** (`PRIVATE.types: 'all'`, `PRIVATE_TYPE_LIST`), toujours dans la limite de la propriété du sous-sol (`privateTypes`, `MINING_TYPES`) et de la doctrine industrielle.
6. **Nouveaux signaux** (archive `privateSignals`) : les pics des contrats d'export sur 24 mois (`exportPeakAhead`, `lookAheadMonths: 24`), la prévision des vivres (`foodForecastSignal` : demande attendue des ménages, des camps et des contrats moins la production prévue et le stock commercial, `commercialStock`), la demande des ménages non servie sur les marchés (`marketUnmetMonthlyValue`, d'après le suivi des échanges de R2). **Garder** les signaux de la vraie base : ce qui s'importe faute de stock, les invendus déduits, la demande d'export (patch 2, lot 7) et la **demande projetée des matériaux de construction** (spin V3, lot 2). Une même demande ne compte jamais deux fois. Au plus 4 décisions par mois (`decisionsPerMonth: 4`) ; `maxProjects` reste 2.
7. **Deux pages** dans Économie › Secteur privé : « **Santé du secteur privé** » (par société : activité, état, production du mois, marge du mois, trésorerie, prêt restant, mensualité, mois de pertes ; puis les dossiers en attente et les décisions récentes avec leur raison) et « **Signaux d'investissement** » (par filière : demande non servie estimée par mois et signal face au seuil ; puis la demande des ménages sur les marchés des 4 dernières semaines). Une information, une page : si la page « Secteur privé » montre déjà un tableau des sociétés, fondre plutôt que copier.

**Parties antérieures** (une seule fois) : le prêt restant de chaque société devient un prêt à mensualité fixe sur 36 mois à partir du chargement ; son fonds de roulement ne change pas ; aucun dossier en attente.

**B. R1b** : tout ce que dit la section « R1b — « Planches » et délai des commandes par mer » ci-dessus (les deux points), avec ses vérifications.

**Documents** : `CLAUDE.md` (« Secteur privé » dans « Ajouts après le jalon 9 », « Bâtiments » pour la provision des agrandissements privés, les routes et le délai des importations, « bois scié » partout, et une section « Lot R3 » à la fin), `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`, `VERSION` dans `index.html`.

**Vérifier** (chiffres dans le compte rendu) :
- 3 ans sans joueur, avant et après R3 (outil de partie sans joueur de R0 : lire son `LISEZMOI.txt`) : dossiers déposés, versés, refusés (et pourquoi), sites privés bâtis, mensualités payées, remboursements anticipés, faillites ; aucune erreur ;
- un agrandissement privé lancé à la main : la provision de 10 %, ce qui vient des fonds propres et du crédit, ce qui est rendu à la fin ;
- une commande par mer à Bahari : « commande en cours » puis traversée, 8 semaines en tout, fret inchangé ; une commande par terre : délai inchangé ; la cargaison d'un contrat d'achat régulier : une seule traversée ;
- plus aucun « bois scié » dans un texte visible (recherche dans le code, puis les bureaux qui en parlent) ;
- une partie sauvegardée avant R3 se charge ; toutes les pages de l'Économie et du Commerce s'affichent.

**Fichiers** : `data_production`, `sim_private`, `sim_construction`, `sim_market` (signaux du marché), les pages du secteur privé (voir `docs/CARTE_DU_CODE.md`), `ui_secretariats` ; pour R1b, les fichiers que la carte du code donne pour `GOODS`, `ROUTES`, les importations et les navires, et tous les fichiers qui écrivent « bois scié » dans un texte visible.

### R4 — Économies étrangères et relations extérieures (consigne complète)

La note `docs/R4_ECONOMIES_ETRANGERES.md` fait foi. Les profils des pays sont dans sa section 1, les règles communes dans la section 2, la proposition pour Irin dans la section 3 (gardée telle quelle), ce que fait l'archive dans la section 4, ses manques dans la section 5 et le modèle dans la section 6. **R4 passe avant R5** (décision de l'auteur, 21 novembre). Les bœufs et le charbon minéral sont donc écrits dans les profils, mais sans effet tant qu'ils n'existent pas dans le jeu (règle commune 6). Archive en lecture seule : `C:\Users\USER\Downloads\RASI_55_fichiers_expansion_prive_fonds_propres_10pct (1)\`.
- `data_diplomatie_exterieur.js`, lignes 180-430 : `FOREIGN_ECONOMY`, `WEALTH_NEED`, et le bétail dans `DEMAND`.
- `data_diplomatie_exterieur.js`, lignes 575-590 : les prêteurs.
- `sim_diplomacy.js`, lignes 218-240 (capacité des prêteurs) et 855-1060 (`initForeignEconomies`, `foreignEconomyMetrics`, `foreignSelfShare`, `foreignDemandMultiplier`, `foreignEconomyAnnual`, `foreignMigrationAnnual`, `countryImports`, `foreignMonth`).
- `ui_enterprises_trade.js`, ligne 72 (`countriesHtml`), et `ui_summaries.js`, lignes 105-170 (pages des Relations extérieures).

1. **Un profil par pays dans les données**, avec :
   - le texte de la section 1 de la note, mot pour mot, gardé dans le code à côté de ses chiffres ;
   - la productivité par secteur (avancée, moyenne, faible ; règle commune 4) ;
   - pour chaque famille de biens, deux nombres : `consume`, la propension à consommer (1 = consommation de référence par habitant), et `import`, la part du besoin achetée à l'étranger (0 = il produit tout, ou exporte).

   Les familles sont celles de la section 6 de la note. Les mots deviennent des chiffres selon la règle de la section 6 (forte 1,4, moyenne 1, faible 0,6 ; massive 0,9, forte 0,7, moyenne 0,5, faible 0,3 à 0,2, nulle 0). Les parts en % de l'auteur sont prises telles quelles : Visiwani 90 % du bois brut, des briques et du charbon de bois, 60 % des vivres ; Irin selon la section 3 ; Aarin, une savonnerie qui fait 10 % de ses besoins en savon.
2. **La demande étrangère** remplace celle d'aujourd'hui (`COUNTRIES`, `DEMAND`, `MARKETS`). Chaque mois, pour chaque pays et chaque bien : population × consommation de référence par habitant × `consume` × effet de la richesse × `import` ÷ 12.
   - L'effet de la richesse est (PIB par habitant ÷ celui de 1860) à la puissance 0,35 ; pour la viande (bœufs), à la puissance 1,5 (règle commune 3).
   - Un pays qui exporte un bien n'en importe pas (règle commune 1).
   - La part que Rasi capte ne change pas : relation, régularité des livraisons, route ouverte, transit pour Irin (`TRANSIT`).
   - Les volumes que les offres, les missions, les études de marché et les accords proposent viennent de cette demande. Ce que chaque pays vend (les familles où il n'importe rien) remplace ses listes de ventes.
3. **Le prix d'achat d'un pays** (décision de l'auteur, 21 novembre) dépend, pour chaque bien, de sa productivité dans le secteur de ce bien, de sa demande et de son niveau de vie. La base est le prix de référence actuel (`GOODS[g].importPrice`, le prix mondial). Prix = référence × productivité × demande × niveau de vie, borné entre 0,7 et 1,5 fois la référence. Les coefficients sont proposés, à calibrer :
   - productivité du secteur du bien : avancée 0,9, moyenne 1, faible 1,15 (un pays qui produit mal le bien le paie plus cher) ;
   - demande : 0,9 + 0,2 × `import` (de 0,9 pour un pays qui n'en importe presque pas à 1,1 pour un pays qui importe tout) ;
   - niveau de vie : (PIB par habitant du pays ÷ PIB par habitant moyen des pays en 1860) à la puissance 0,2.
   La fourchette de négociation (`partnerLimits`, refus au-delà de 20 % d'écart) se place autour de ce prix, de 0,9 à 1,1 fois, au lieu des facteurs fixes de `MARKETS[pays].buys`. Le prix bouge chaque année avec le PIB par habitant. Les prix de vente des pays (`sells`) ne changent pas dans ce lot. La page de chaque pays montre ce prix par bien et ses trois coefficients, une fois connus (mission, étude de marché ou contrat).
4. **Irin** n'a plus de demande fixe de 20 000 t de fer par an. Sa production de fer = population × fer consommé par habitant (selon sa richesse) + ce qu'elle exporte. Ses forges demandent, par tonne de fer, du charbon de bois, du minerai, du calcaire (et du charbon minéral, à venir). Ce que ses mines et ses forêts ne couvrent pas (parts de la section 3) part à l'étranger.
5. **À garder de l'archive** : le PIB par secteur, la croissance, l'effet de la richesse, le plafond des prêteurs tiré du PIB (`creditCapacityShare`, `borrowerShareCap`, montant minimal ; les crédits bilatéraux de la vraie base gardent leurs règles), la population de chaque pays qui évolue avec sa croissance et ses départs. **Les canaux d'immigration de Rasi ne changent pas dans ce lot** : les migrations de l'archive ne s'affichent que comme données des pays.
6. **À appliquer, puisque l'archive l'annonçait** : les vivres mangés par le bétail de chaque pays (`livestockPerCapita` × vivres par tête), et le besoin de construction qui grandit avec la richesse (`WEALTH_NEED`).
7. **Populations** : celles de la vraie base (Visiwani 175 000, Agba 1,8 million, Miji 830 000, Aarin 1,5 million, Irin 6 millions), et Bahari 3,5 millions, qui devient un pays avec sa population au lieu d'un marché fixe.
8. **Relations extérieures, une page par pays** (une information, une page ; fondre dans la page des pays existante plutôt que copier). Elle montre :
   - le texte du profil ;
   - la productivité par secteur ;
   - un tableau par famille : `consume`, `import`, demande du mois, et ce que Rasi en capte aujourd'hui ;
   - le PIB par secteur, la croissance, la population ;
   - la capacité de prêt du pays.

   Les chiffres qui demandent une étude de marché ou une mission restent cachés tant qu'on ne les connaît pas, comme aujourd'hui.

**Parties antérieures** (une seule fois, numéro de version de sauvegarde suivant) : chaque pays reçoit son profil et son économie à la date du chargement, comme si elle avait commencé en 1860 (population et PIB avancés par la croissance), avec une ligne au journal. Les contrats, accords, prêts, relations et missions en cours ne changent pas ; la nouvelle demande vaut dès le mois suivant.

**Ne touche pas** aux prix mondiaux (`GOODS`, calibrés le 21 novembre : vivres 134,4 le sac, planches 34), ni à l'élevage de Rasi (R5).

**Documents** :
- `CLAUDE.md` : « v2 finale », lot 8 (« demande extérieure tirée de la population… »), « Noms du jeu » si besoin, et une section « Lot R4 » à la fin ;
- `docs/R4_ECONOMIES_ETRANGERES.md` : « fait dans R4 » sous les sections 5 et 6 ;
- `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`, `VERSION` dans `index.html`.

**Vérifier** (chiffres dans le compte rendu) :
- un tableau pays × famille : `consume`, `import`, demande du mois en 1860 et en 1865 (partie sans joueur de 5 ans). Points de contrôle :
  - Bahari n'importe ni outils ni savon ;
  - Agba n'importe pas de fer ;
  - Visiwani importe 90 % de son bois brut, de ses briques et de son charbon de bois, et 60 % de ses vivres ;
  - la demande de fer d'Irin grandit avec sa population et sa richesse ;
  - la viande (sans effet tant que R5 n'est pas fait) suit bien la puissance 1,5 ;
- les offres que rapportent trois missions (Visiwani, Bahari, Miji) avant et après R4 : biens, volumes, prix ;
- le prix d'achat de chaque pays pour cinq biens (vivres, bois brut, planches, huile de palme, outils) en 1860 et en 1865, avec ses trois coefficients, face au prix de référence ;
- le plafond des prêteurs en 1860 et en 1865 ;
- 3 ans sans joueur, avant et après, sans erreur ; toutes les pages des Relations extérieures et du Commerce s'affichent ; une partie sauvegardée avant R4 se charge.

**Comment tester** : sur une copie du jeu (`git archive HEAD` dans un dossier à part), jamais dans le dossier du dépôt.
- Dans la copie, remplace le chargeur dynamique d'`index.html` par des balises `<script>` fixes, dans l'ordre de `SCRIPTS`.
- Lance la partie dans le navigateur intégré, par une configuration de lancement qui sert la copie. Chrome sans écran (`--dump-dom`) n'a rien rendu de fiable le 21 novembre.
- Si l'outil du lot T (`outils/partie_jouee/`) est commité, joue aussi son scénario avant et après.

**Fichiers** : `data_diplomatie_exterieur`, `sim_diplomacy`, `sim_trade`, `ui_contracts`, les pages des Relations extérieures (voir `docs/CARTE_DU_CODE.md`), le fichier des migrations (`sim_save`).

**Après R4, remarques de l'auteur à reprendre plus tard** (21 novembre, après la modularisation) : les PIB par habitant de 1860 restent provisoires jusqu'à une partie de 25 ans ; les ventes d'un pays à Rasi seront 2 % de sa capacité productive (miroir de la part que Rasi capte chez lui), au lieu de 2 % de sa consommation (`DEMAND.sellShare`) ; plus tard, une part captable qui peut monter jusqu'à 100 % à long terme, par contrat à court terme, et plus haut quand la confiance du pays dépasse 70 % ; il manque un résumé mensuel et annuel des importations et des exportations (balance commerciale) ; les biens de consommation sont une catégorie à dégraisser. Le plafond des prêteurs part bas en 1860 (le PIB de Rasi sur 52 semaines est nul : Bahari 30 000 au lieu de 59 500).

### R5 — Élevage, transformation, Agriculture regroupée

Nouveauté 2 (ranch, abattoir, huilerie ; fruits de palme, bétail, lait, viande, peaux) ; les nouveaux sites dans les secteurs du PIB (`SITE_SECTOR`, `GDP_PRODUCT_TYPES`) ; directions de l'Agriculture : **Agroforesterie** (forêts et palmeraies), **Agriculture vivrière**, **Élevage**. Fichiers : `data_production`, `data_projets`, `data_core`, `sim_production`, `data_institutions_publiques`.

**Viande, lait et poisson (proposition revue, validée par l'auteur le 21 novembre ; R5 se code après R2e)** :
- **Demande, comme le poisson** (`HOUSEHOLDS.fishShare`, 12 %) : les ménages veulent 5 % du poids de leur nourriture en viande, achetée d'abord s'il y en a, même un peu plus chère ; ce qui manque est mangé en vivres (pas de famine faute de viande) et compte comme demande non servie au marché, ce qui appelle les investisseurs. Le lait doit avoir un acheteur, le ranch en vit : 10 % du besoin en lait, compté à sa valeur nourrissante (1 litre = 0,2 kg de vivres), même mécanique.
- **Les vivres, intrant essentiel du ranch** (remarque de l'auteur) : en valeur, ils font déjà les deux tiers de ses charges dans l'archive (12 sacs par mois, 1 613 sur 2 430). On les monte à 0,1 sac par tête et par mois (15 sacs pour 150 têtes, les trois quarts des charges), et sans vivres le cheptel ne donne ni lait ni croît. Le ranch est un produit de deuxième rang (vivres → bœuf), la viande de troisième (bœuf → viande).
- **Prix, pour suivre le référentiel** (deuxième rang limite rentable même avec son intrant au plafond) : bœuf sur pied 380 la tête, lait 0,35 le litre, peau 15 (archive), viande 3,5 le kg au lieu de 4. Ranch (150 têtes, 8 N) : 3 315 par mois (lait 1 890, 3,75 bêtes 1 425) contre 3 032 de charges avec les vivres au plafond (148), soit 109 % ; 116 % à 134,4. Abattoir (2 N, 12 têtes par mois, 130 kg et une peau par tête) : la viande coûte 3,22 le kg avec le bœuf à sa parité d'importation (417), 2,94 à 380 ; à 3,5, 109 % à 119 %. Exception assumée au référentiel : la viande est de troisième rang mais limite rentable sans recherche, parce qu'elle fait vivre les fermes.
- **Effet sur les vivres**, pour 1 357 habitants : 850 kg de viande par mois, 6,5 bêtes, un cheptel d'environ 260 têtes (deux ranchs), 26 sacs de vivres par mois pour le bétail (+15 % de demande de vivres). Pour un ménage : 2,2 de viande par personne et par mois au lieu de 0,84 de vivres, environ +8 % du budget alimentaire.
- **Ni importés ni exportés** (décision de l'auteur pour le poisson, 21 novembre) : la viande, le lait et le poisson ne s'importent pas et ne s'exportent pas (pas de froid en 1860) ; leur plafond de prix est leur prix de référence. Parties antérieures : les contrats et lignes d'accord sur le poisson finissent sans pénalité, avec une ligne au journal ; la demande étrangère de poisson ne compte plus pour Rasi.
- R5 peut se faire sans attendre R11 : les trois directions de l'Agriculture s'ajoutent dans la structure actuelle (`DIRECTIONS`) ; les pêcheries gardent leur direction (proposé).

**Huile de palme, noix de palme, savon, et ce qui s'échange (décisions de l'auteur, 21 novembre, ajoutées pendant le lot ; remplacent la version du même jour)** :
- **Une palmeraie ne presse pas : il faut une huilerie.** La palmeraie ne produit que des noix de palme (le bien « fruits de palme » de l'archive s'appelle « noix de palme » dans tous les textes visibles) ; l'huile ne se fait qu'à l'huilerie. Pas de choix par site, pas de pressage à la palmeraie, pas de malus de pressage. L'huilerie se bâtit dès 1860, sans recherche : l'amélioration « Huilerie » de l'archive disparaît, et le pressoir à vis et la clarification deviennent des améliorations de l'huilerie (mêmes effets, avancement gardé).
- **Calibrage** selon le référentiel de la chaîne : la noix de palme est un produit de premier rang (la palmeraie normalement rentable), l'huile un produit de deuxième rang (l'huilerie limite rentable, même avec les noix à leur plafond). Les chiffres de l'archive (noix à 190 la tonne, 6,67 t de noix par tonne d'huile, 0,7 t de noix par cueilleur et par mois) rendraient l'huilerie très rentable : ajuster le prix de référence des noix et le dire, avec la Structure des coûts.
- **Parties antérieures** : chaque palmeraie passe aux noix ; chaque entreprise (publique ou privée) qui a des palmeraies reçoit une huilerie déjà payée sur la case de sa plus grande palmeraie, avec les améliorations que ses palmeraies avaient adoptées, pour que l'huile et ses contrats continuent ; une ligne au journal.
- **L'huile de palme rouge devient une huile alimentaire** : les ménages en veulent une part de leur nourriture, comme la viande et le poisson (proposé : 4 % du poids de leur nourriture, environ 0,7 t par mois pour 1 357 habitants), achetée d'abord s'il y en a. Ce qui manque est mangé en vivres (pas de famine faute d'huile) et compte comme demande non servie au marché (signal des investisseurs privés).
- **Tout ce qui ne s'abîme pas s'importe et s'exporte** (« l'huile s'importe parce qu'elle se conserve ») : l'huile de palme (aujourd'hui `exportOnly`), le savon, le charbon de bois, le minerai de fer et l'argile (aujourd'hui `localOnly`) s'importent et s'exportent comme les autres biens, à leur prix mondial et par les routes. Seuls les biens périssables ne s'échangent pas : viande, lait, poisson, noix de palme. `CLAUDE.md` est à corriger là où il dit le contraire (« le savon ne s'importe pas », « charbon, minerai et argile ne s'importent pas »).
- **Malus du savon** (demande de l'auteur) : un savon fait à l'huile de palme sort 20 % moins vite (huile rouge, savon mou), affiché sur la fiche de la savonnerie. Il tombera avec le sous-produit de l'huilerie.
- **Plus tard, pas dans R5** : les palmistes (l'huile de palmiste) seront un sous-produit de l'huilerie débloqué plus tard, sans recherche en deux étapes ; l'éclairage à l'huile de palme viendra avec les districts.

**Décisions de l'auteur du 22 novembre (pendant le lot)** :
- **L'huilerie garde le calibrage de l'archive** (2 N, 3 t d'huile par équipe et par mois) : une équipe presse les noix d'environ 36 cueilleurs, soit 3 à 4 palmeraies de départ par huilerie, un vrai bassin de palmeraies autour d'elle. Un atelier produit en proportion de ses intrants ; un atelier dont un intrant est périssable repart dès qu'il en a sur place (sinon, les noix se perdant en une semaine, une huilerie nourrie par moins de 4 palmeraies ne repartirait jamais).
- **Le cheptel de départ d'un ranch s'importe** (rien n'arrive par magie ; un morceau de R5b avancé) : le ranch démarre à 0 tête ; à la fin de son chantier, son exploitant commande ses 30 têtes à la Société nationale, qui les importe par mer (route la moins chère parmi les pays qui élèvent des bœufs, sinon Bahari ; délai de commande et traversée), au prix mondial (380) plus le fret, la douane et 5 % ; le ranch paie à la livraison (avance du Trésor pour un ranch public, budget du dossier pour un ranch privé). Le bétail ne s'importe que pour ce cheptel jusqu'à R5b ; les vivres du voyage viendront avec R5b.
- **Le ranch libère du bétail quand il a besoin d'argent** (l'auteur : ne pas attendre que le pré soit plein) : chaque mois, il peut vendre la part de son croît au-delà d'une croissance soutenable (`RANCH.keepGrowthYear`, proposé 15 % par an), s'il a besoin d'argent (caisse sous sa trésorerie protégée, avance du Trésor, mensualité due) ; au-dessus du pré, tout le surplus se vend.
- **Les pays qui n'élèvent pas de bétail importent des peaux** : les peaux entrent dans la demande des pays (R4), à proportion de la part de bétail qu'ils importent ; les missions étrangères spontanées proposent plus souvent d'acheter un bien que Rasi a en invendu. **Plus tard, pas maintenant** : avec l'industrie textile, la demande de peaux se calibrera sur elle.

### R5b — Demande de vivres des pays, élevage dans leur PIB, commerce des bœufs (demande de l'auteur, 21 novembre)

Après R5 (le bétail existe : `cattle`, une tête de 0,3 t à 380), avant R6. **Aujourd'hui (R4)** : les bœufs sont écrits dans les profils mais sans effet (`FUTURE_GOODS`) ; les vivres du bétail étranger valent 0,1 t par tête et par an (`DEMAND.feedFoodTPerHeadYear`) sur un cheptel fixe par habitant (`livestockPerCapita`) ; l'élevage d'un pays pèse une part fixe de son PIB (`FOREIGN_SECTORS.livestock.weight` 0,07 × productivité).

1. **Cheptel et vivres de chaque pays** (`sim_diplomacy.js`, `countryDemandParts`) :
   - cheptel = habitants × `livestockPerCapita` (profil de 1860) × (viande consommée par habitant aujourd'hui ÷ en 1860) : il grandit comme la viande, avec la richesse à la puissance 1,5 ;
   - vivres du cheptel = cheptel × la ration du ranch de Rasi (R5 : 0,1 sac par tête et par mois, soit 0,12 t par an au lieu de 0,1 t) ; la part achetée à l'étranger suit l'importation de vivres du pays, comme aujourd'hui ;
   - la carte du pays (Relations extérieures › Pays voisins) montre le cheptel, les vivres qu'il mange et leur part dans la demande de vivres.
2. **L'élevage dans le PIB des pays** (`foreignMetrics`) : le secteur Élevage vaut ce que le cheptel donne dans l'année, au prix du bœuf dans le pays (`foreignBuyPrice`) :
   - les bêtes vendues ou abattues : 12 % du cheptel par an (`DEMAND.herdOfftake`, retenu le 22 novembre ; un troupeau d'éleveurs donne moins que le ranch de Rasi, qui en tire 30 %) ;
   - le lait, dans le même rapport au bétail que le ranch de Rasi.

   Le PIB total ne change pas : les autres secteurs se partagent le reste comme aujourd'hui (poids × productivité). Ordres de grandeur en 1860 : Aarin environ 30 % de son PIB hors services (« il vit de l'élevage »), Agba 6 %, Miji 2 %, Irin 1 %, Bahari 0,7 %, Visiwani presque rien.
3. **Les bœufs, un vrai bien d'échange** (`cattle` quitte `FUTURE_GOODS`) :
   - les pays achètent et vendent des bœufs sur pied selon leur profil : Visiwani les importe tous ; Aarin n'en importe aucun et en vend (par la frontière, avec l'avant-poste) ; Miji, Bahari, Irin (par la terre, avec le transit) et Agba en importent une part ;
   - les missions, offres, contrats, accords et études de marché les proposent comme les autres biens ;
   - Rasi en importe aussi par la Société nationale (cheptel d'un ranch qui démarre si R5 le fait acheter, abattoir sans bétail du pays) ;
   - la viande et le lait restent ni importés ni exportés (R5).
4. **Les bœufs voyagent avec leurs vivres** (la spécialité, demande de l'auteur) : une bête en voyage ne broute pas, elle part avec ses vivres pour tout le trajet. Vivres de voyage = ration (retenu le 22 novembre : 3 kg de vivres par tête et par jour, `CATTLE_TRIP.foodKgPerDay`) × jours de trajet (semaines de traversée de la route × 7 ; par la frontière, la durée de la route, même règle).
   - **Ordres de grandeur à 3 kg**, pour une bête de 380 : Visiwani (1 semaine) 21 kg de vivres, environ 28 ; Bahari (4 semaines) 84 kg, environ 113 ; marché lointain (7 semaines) 147 kg, environ 198. Le commerce des bœufs vit donc près de chez soi.
   - **À l'export** : le producteur (ranch public ou privé) fournit les vivres de la traversée, pris dans le pays comme les bêtes (entrepôts, port) et achetés au prix intérieur. Ils comptent dans son coût de revient (le plancher « jamais sous le coût de revient » des accords les compte). La logistique les amène au port d'export avec les bêtes. Sans vivres, les bêtes ne partent pas, et le contrat le dit (« manque 12 sacs de vivres pour la traversée »).
   - **À l'import** : le vendeur embarque les vivres ; leur valeur au prix mondial s'ajoute au prix rendu de la bête (`importParity` : prix, vivres du voyage, fret, douane).
   - **Poids** : au quai et sur le navire, une tête pèse 0,3 t et ses vivres s'ajoutent (un navire de 100 t emporte environ 300 têtes vers Bahari) ; le fret compte les deux.
   - Les vivres mangés en voyage sortent du pays sans paiement : une ligne « vivres du bétail en voyage » au Bilan par bien, comptée en consommation.
5. **Rasi** : vérifier que l'élevage (ranch, abattoir) paraît au PIB de Rasi (Économie › Comptes de la nation, « Par produit ») et dans l'emploi par secteur, comme R5 doit le faire ; sinon le faire ici.

**Parties antérieures** : rien à migrer ; la nouvelle demande vaut dès le mois suivant.

**Vérifier** :
- un tableau par pays : cheptel, vivres du cheptel, demande de vivres avant et après, PIB de l'élevage, en 1860 et en 1865 (partie sans joueur de 5 ans) ;
- une mission à Visiwani rapporte une offre d'achat de bœufs, et Aarin en vend une fois l'avant-poste bâti ;
- 50 têtes expédiées vers Bahari emportent 4 200 kg de vivres ; sans vivres, elles ne partent pas et le contrat dit pourquoi ;
- le prix rendu d'une tête importée d'Aarin face à une tête de Bahari ;
- la partie jouée du lot T avant et après : aucune anomalie de plus, toutes les pages s'affichent ; une partie sauvegardée avant le lot se charge.

**Fichiers** : `data_diplomatie_exterieur.js`, `sim_diplomacy.js`, `sim_trade.js`, `sim_logistics.js` (vivres de voyage au port), `data_production.js` (ration), la page des pays (`countriesHtml`), le Bilan par bien ; `CLAUDE.md`, `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`, `VERSION`.

### R6 — Démographie, formation et encadrement (consigne complète, décisions du 21 et du 22 novembre)

**La vraie base aujourd'hui** : la population est rangée par groupe (fondateurs, contractuels, migrants), avec des actifs par qualification et des personnes à charge. Il n'y a ni naissances ni décès ordinaires (seules la famine et les fièvres tuent) ; personne ne devient actif, personne n'est formé.

**L'archive** (en lecture seule) :
- naissances 4 % et décès 2,8 % par an (`DEMOGRAPHY`, `naturalGrowthMonth` dans `sim_population.js`), pour les fondateurs et les migrants seulement, les naissances réparties sur les cases au prorata de leur population ;
- le passage à l'âge actif y est éteint (« aucune conversion agrégée sans cohortes d'âge ») ;
- la formation (`TRAINING`, `trainingMonth`) fait d'un N un Q aussitôt qu'un poste Q est vacant, pour 720 par Q, 2 par mois, payé par le Trésor.

**Gain de productivité d'un Q (vérifié par la session maîtresse)** : aucun dans la vraie base.
- Un site primaire produit par ses N (production = ouvriers N × rendement) ; dans un atelier, le Q fait partie de l'équipe fixe.
- La formation ne rend donc pas les sites plus productifs : elle pourvoit les postes Q vacants. C'est le goulot du corps des ouvriers dans la partie jouée du lot T, et l'adoption d'une amélioration demande un Q ou un T.
- Avec l'encadrement (point 4), le Q devient le contremaître des gros sites : c'est là qu'il pèse sur la production.

R6 se commite en trois fois, une par partie vérifiée : démographie (points 1 et 2), formation (point 3), encadrement (point 4).

1. **Naissances et décès** (`DEMOGRAPHY` dans `data_population.js` : naissances 4 %, décès 2,8 % par an, comme l'archive). Chaque mois, pour les fondateurs et les migrants (les contractuels, de passage, n'ont ni l'un ni l'autre), en personnes entières, le reste se reportant au mois suivant :
   - les naissances entrent dans la cohorte des moins d'un an, sur les cases au prorata de leur population ;
   - les décès se prennent sur tout le groupe au prorata (actifs, enfants, adultes à charge) et sur les cases au prorata ; ils s'ajoutent aux morts de la famine et des fièvres, qui ne changent pas ;
   - croissance naturelle 1,2 % par an : une dizaine d'habitants de plus la première année.
2. **Enfants par âge, passage à l'âge actif** : chaque groupe garde ses enfants par année d'âge (`children`, de 0 à 17 ans). Au 1er janvier, chaque cohorte prend un an ; celle qui atteint l'âge actif (`adulthoodAge` : **18 ans**, comme l'archive, décidé par l'auteur) devient des actifs N du groupe, sur leurs cases. Les personnes à charge sont les enfants et les adultes à charge.
   - **Au départ** (décidé le 22 novembre, comme le modèle des ménages : un actif, une femme, deux enfants) : les deux tiers des personnes à charge sont des enfants, répartis également sur les âges 0 à 17 ans (`childShare` 2/3). Pour les 600 fondateurs à charge, cela fait 400 enfants, environ 22 par âge : dès 1861, environ 22 jeunes N de plus par an. Le tiers restant sont des adultes à charge (conjointes, anciens), qui le restent.
   - **Effet attendu** : environ 16 actifs de plus par an (22 jeunes, moins environ 6 décès d'actifs), soit 8 % ; la part des actifs passe d'un quart à environ un tiers de la population en 5 ans ; la demande de vivres croît d'environ 2 % par an. Les T et les D qui meurent ne sont remplacés que par l'immigration (les 7 D des fondateurs tombent à environ 4 en 20 ans).
   - Même règle pour les familles qui arrivent (navires de colons de Bahari, regroupement familial des contractuels).
3. **Formation des N en Q** (`TRAINING` : 6 mois, 720 par Q, 1 départ par mois par défaut) :
   - chaque mois, si des postes Q sont vacants (administration, corps des ouvriers, sites, recherche) au-delà des Q déjà en formation, jusqu'à 1 N par défaut (réglable de 0 à 10) commencent une formation de 6 mois. On les prend d'abord parmi les chômeurs N, puis parmi les indépendants N, chez les fondateurs et les migrants (jamais chez les contractuels) ;
   - pendant 6 mois, le stagiaire ne travaille pas. Il est compté « en formation », ni chômeur ni actif libre ;
   - le coût (720 par Q, 120 par mois pendant 6 mois) est payé par le Trésor, au fonctionnement de l'Économie (ligne « Formation des ouvriers qualifiés »), et il a des receveurs (monnaie cohérente, décidé le 22 novembre) : 100 par mois en bourse au ménage du stagiaire (le revenu d'un N, qui ne travaille plus), 20 par mois aux formateurs, versés aux ménages comme un salaire (les formateurs ne sont pas des postes). À 1 départ par mois : 8 640 par an. Sans trésorerie, aucun nouveau départ ; ceux en cours continuent ;
   - au bout de 6 mois, il devient un actif Q de son groupe, libre d'être embauché (aucun poste ne lui est réservé) ;
   - réglage : Économie › Emploi, nouvelle page « Formation » (postes Q vacants, stagiaires et date de fin, départs par mois de 0 à 10, 1 par défaut, coût de l'année) ; une ligne dans la vue d'ensemble de l'emploi.
4. **Encadrement : plus de Q permanents dans les sites, des contremaîtres au-delà de 10 N** (décisions de l'auteur du 22 novembre ; remplace le lot R9b et reprend les contremaîtres de l'archive, `FOREMAN` dans `data_production.js`, en plus fort et progressif) :
   - **Les sites n'emploient plus de Q en permanence** :
     - les exploitations perdent leur poste facultatif de contremaître du patch 2 (lot 5) ;
     - dans les équipes des ateliers, chaque Q devient un N, avec la même taille et la même production (forge : 2 N ; briqueterie : 5 N ; bas fourneau : 6 N ; savonnerie : 3 N). Leur effectif maximal en Q passe en N ;
     - les ateliers deviennent un peu plus rentables qu'aujourd'hui (décidé) : donner la Structure des coûts de chaque atelier avant et après ;
     - le corps des ouvriers, l'administration et la recherche gardent leurs Q.
   - **Encadrement** (`FOREMAN` : `free` 10, `span` 30, `lossPerN` 0,01, `floor` 0,5, `bonus` 0,02), sur chaque site, exploitation ou atelier, niveaux et extensions compris :
     - les 10 premiers N n'ont pas besoin d'encadrement ; au-delà, chaque contremaître Q encadre 30 N de plus ;
     - chaque N non encadré retire 1 % à la production de tout le site (11 N sans contremaître : −1 % ; 20 N : −10 % ; 30 N : −20 %), au plus −50 % ;
     - un site qui a des contremaîtres gagne un bonus de management de 2 % au prorata des N encadrés (l'archive donnait 5 %, trop pour l'auteur, qui hésitait entre 1 et 2 %) ;
     - facteur = 1 + 0,02 × min(1, 30 Q ÷ N) − min(0,5 ; 0,01 × max(0, N − 10 − 30 Q)). Il s'applique comme les autres facteurs de production (famine, fièvre, outils, formation, compétence du chef).
   - **Les contremaîtres viennent seuls** :
     - chaque mois, chaque site (public en effectif automatique ou fixe, et privé) appelle le nombre de contremaîtres qui valent leur salaire : le k-ième Q est appelé si la production qu'il fait gagner, au prix du marché, dépasse un salaire Q (archive : `foremenWanted`) ;
     - il se pourvoit parmi les Q libres, dans l'ordre d'embauche des groupes (`GROUP_ORDER_JOBS`). Sinon le poste reste vacant et compte pour la formation (point 3) ;
     - sur la fiche du site : les N, les contremaîtres, et le tampon « N ouvriers sans contremaître au-delà de 10 : production −X % ».
   - **Adoption des améliorations** : la règle ne change pas (un Q ou un T sur le site). C'est voulu (décision de l'auteur) :
     - un site de 10 N ou moins n'a pas de contremaître, donc il garde sa vieille technique jusqu'à ce qu'il grandisse (l'huilerie, à 2 ou 4 N) ;
     - les sociétés privées n'embauchent plus de Q juste pour adopter (`sim_research.js` : plus de `f.wanted.Q = 1`) ;
     - la recherche et la modernisation disent « site trop petit pour avoir un contremaître ».
   - **Effet attendu** : les sites rendent leurs Q aux Q libres, et le goulot des Q du corps doit se desserrer ; la demande de Q vient désormais des gros sites et des postes de l'administration.
5. **Où le voir** : la page des groupes de population de l'Intérieur reçoit, par groupe, les enfants (par tranche d'âge), les naissances, les décès (dont famine et fièvres) et les jeunes devenus actifs, sur le mois et sur l'année ; les mêmes séries dans Économie › Séries (thème population).
6. **Parties antérieures** (une fois, version suivante) :
   - les deux tiers des personnes à charge des fondateurs et des migrants deviennent des enfants répartis sur les âges 0 à 17 ans ; la démographie commence au chargement ;
   - les postes Q des sites disparaissent et leurs Q reviennent aux Q libres de leur groupe ; les Q des équipes des ateliers deviennent des postes N, pourvus la semaine suivante ; les contremaîtres sont appelés au mois suivant selon la règle ;
   - une ligne au journal.

**Vérifier** :
- partie sans joueur de 5 ans : population, naissances, décès et jeunes actifs par an et par groupe, sans demi-personne ;
- avec des postes Q vacants : 1 départ en formation par mois (2 si réglé à 2), des Q 6 mois plus tard, le coût au fonctionnement de l'Économie, la bourse et les formateurs payés aux ménages (l'audit monétaire reste juste) ; Trésor vide : aucun nouveau départ ;
- encadrement :
  - un site à 25 N sans Q libre perd 15 % et affiche le tampon ;
  - avec un Q libre, il l'appelle si son gain paie son salaire, et passe à +2 % ;
  - un site de 10 N ou moins n'appelle aucun contremaître et n'adopte pas d'amélioration ;
  - Structure des coûts des ateliers avant et après ; nombre de Q libres et de postes Q vacants avant et après ;
- partie jouée du lot T avant et après (le goulot des Q du corps doit se desserrer) : aucune anomalie de plus, toutes les pages s'affichent ; une partie sauvegardée avant le lot se charge.

**Fichiers** : `data_population.js`, `sim_population.js`, `sim_labor.js` (stagiaires hors des actifs libres, contremaîtres), `data_production.js` (équipes, `FOREMAN`), `sim_production.js` (facteur d'encadrement), `sim_research.js` (adoption des sociétés privées), la fiche des sites, l'étape mensuelle (`sim_core.js`), les pages de l'emploi (`empOverviewHtml`) et des groupes de population, `sim_save.js` ; `CLAUDE.md`, `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`, `VERSION`.

### R7 — Arbres de recherche (consigne complète, lancée le 22 novembre)

**L'arbre de l'archive** (`research_reference_audit.js`, 750 lignes) :
- 40 arbres tirés de l'audit transversal. Chaque arbre est une filière de procédés dont les stades se font dans l'ordre ; le stade 1 est ce qu'on sait faire en 1860. Exemple, BOI-02 « Exploitation forestière et débardage » : 1 manuel, 2 outils améliorés, 3 traction animale, 4 pistes et coupes organisées, 5 mécanisée.
- Des liens entre arbres (`RESEARCH_LINKS`) : bloquants (le fer demande la mine : MIN-04 attend MIN-02) ou de simple facilitation.
- Actifs dans l'archive : BOI-01, BOI-02, BOI-03 (stades 1 à 3), PAL-01, PAL-02, PAL-03, PEC-01, MIN-02 (1-2), MIN-04 (1-3), OUT-01 (1-3) ; les autres sont en pause (chimie, transport, cuivre, élevage…).
- Les effets chiffrés (`research_effects.js`) portent sur la production par ouvrier, les intrants et l'usure des outils, cumulés d'un stade à l'autre.

**Accorder l'arbre avec la vraie base** (propositions) :
- les 23 améliorations de la base deviennent des stades, selon la correspondance que l'archive donne (`tree`, `stage`). Elles gardent leurs effets et leur effort calibrés ;
- un stade peut porter deux améliorations (MIN-04 stade 3 : soufflets et grillage du minerai) : il est franchi quand les deux sont au point ;
- l'archive n'a pas d'arbre pour les fermes vivrières ni pour les carrières. Deux petits arbres neufs :
  - « Cultures vivrières » : 1 houe, 2 semences adaptées, 3 charrue attelée (elle demande un ranch : des bœufs), 4 rotation et jachère ;
  - « Carrières » : 1 pic et masse, 2 poudre de mine, 3 treuils ;
- les briques (moules multiples, four à feu continu) rouvrent MIN-06 stades 1 et 2, la forge (étampes) OUT-01 stade 4 ;
- les stades neufs qui ont un effet dans l'archive et un bâtiment dans le jeu deviennent des améliorations : palmeraie PAL-01 2 à 10, savonnerie PAL-03, huilerie PAL-02 (après R5), pêche PEC-01 3 et 5, mine MIN-02 stade 2, fer MIN-04 stade 2, forge OUT-01 stade 2.
  - Leur effet est l'écart avec le stade d'avant (l'archive cumule, la base additionne).
  - Leur effort vaut celui de la première amélioration de l'arbre × le palier de l'archive (1 ; 1,5 ; 2 ; 2,5 ; 3 ; 4 ; 5) ;
- PAL-02 stades 5 et 6 (séparation des noyaux, huile de palmiste) et PAL-03 stade 7 ne sont pas des recherches : l'huilerie existe, le palmiste sera un sous-produit débloqué plus tard (décision de l'auteur, 21 novembre) ;
- les stades sans effet chiffré (BOI-01 1 à 4, « connaissance des peuplements »…) ne se cherchent pas : leurs noms s'écrivent dans le stade qui les suit et qui a un effet ;
- gardés de la base : l'apprentissage (rendement 50 % à l'adoption, valeur de la base, et 100 % après 12 mois), l'adoption site par site (500 par niveau, 4 semaines à −25 %, un Q ou un T sur le site), les équipes et les rythmes (choix fondateurs revus, lot 2). Pas de « mises à jour structurelles ».

**Écran proposé : une frise par arbre**
- Ministère de la Recherche › « Arbres » : les arbres rangés par secteur (bois ; palmier ; cultures et élevage ; pêche ; carrières, mines et fer ; outils).
- Une ligne par arbre : ses stades de gauche à droite, en timbres (le dessin à l'encre de la filière), reliés par un trait.
- L'état se lit à la couleur : franchi (plein), en cours (barre d'avancement sous le timbre), disponible (contour), indisponible (grisé). Sous chaque timbre, deux mentions : l'effet (« +15 % de bois par ouvrier ») et l'adoption (« 3 sites sur 5 »).
- Un lien bloquant s'écrit sur le timbre qui l'attend (« demande : mine de fer, stade 2 ») et mène à l'autre arbre ; les liens de facilitation ne paraissent que dans le détail.
- Un clic sur un timbre ouvre sa carte en grand sur fond flou, comme les cartes du catalogue. On y trouve la description, l'effet, les étapes du programme et leurs dates, la grille équipes × rythme avec « Lancer », et l'adoption site par site.
- Chaque direction de sites garde sa page « Recherche », avec ses seuls arbres (Forêts : BOI-01, BOI-02 ; Industrie légère : BOI-03, PAL-03…). « Prochaine marche » reste en tête du ministère, un timbre par arbre.
- Les arbres et les stades en pause n'apparaissent pas (règle des textes honnêtes).

**Décisions** (l'auteur a dit « démarre le R7 » le 22 novembre ; les cinq propositions sont retenues, et l'auteur peut en changer pendant le lot, directement avec la session de code) :
1. **La frise** par arbre, comme décrite ci-dessus.
2. **Deux arbres neufs** : « Cultures vivrières » (`CUL-01` : 1 houe ; 2 semences adaptées ; 3 charrue attelée ; 4 rotation et jachère) et « Carrières » (`CAR-01` : 1 pic et masse ; 2 poudre de mine ; 3 treuils). La charrue attelée a un lien bloquant : un ranch en service dans le pays (des bœufs, lot R5).
3. **Les stades sans effet chiffré** ne se cherchent pas : leurs noms s'écrivent dans le stade suivant qui a un effet.
4. **Les arbres et les stades en pause n'apparaissent pas** (règle des textes honnêtes de `CLAUDE.md`).
5. **L'effort d'un stade neuf** = l'effort de la première amélioration de son arbre × le palier de l'archive (1 ; 1,5 ; 2 ; 2,5 ; 3 ; 4 ; 5).

**Partie 1 — Les arbres dans les données et la règle** (aucun écran neuf ; commit à part) :
- Dans `data_research.js`, les arbres actifs seulement (la liste de l'archive, plus `CUL-01` et `CAR-01`), chacun avec son nom, son secteur et ses stades dans l'ordre (nom du stade, noms des stades fondus, améliorations qui le portent). Ne pas recopier les 40 arbres de l'archive : ceux en pause restent dans l'archive.
- Chaque amélioration de la base reçoit son `tree` et son `stage` (l'archive les donne dans son `data_research.js` ; pour les carrières et les fermes, les arbres neufs). Effets, efforts, apprentissage et adoption ne changent pas.
- **Règle** : une amélioration n'est disponible que si le stade d'avant de son arbre est franchi ; un stade est franchi quand toutes ses améliorations sont au point ; les liens bloquants de l'archive (`RESEARCH_LINKS`, ceux dont les deux arbres sont actifs) et la charrue (un ranch en service) s'ajoutent. Garder les prérequis actuels de la base quand ils disent la même chose ; signaler tout prérequis de la base que l'arbre contredit, sans trancher seul.
- **Parties antérieures** : une amélioration déjà au point le reste, un programme en cours continue même si son stade d'avant n'est pas franchi. Si l'état sauvegardé change, `SAVE_VERSION` monte et une migration joue une fois, avec une ligne au journal.

**Partie 2 — Les améliorations neuves tirées de l'archive** (commit à part) :
- Les stades qui ont un effet dans l'archive et un bâtiment dans le jeu deviennent des améliorations : palmeraie PAL-01 stades 2 à 10, savonnerie PAL-03 (sauf le stade 7), huilerie PAL-02 (sauf les stades 5 et 6), pêche PEC-01 stades 3 et 5, mine MIN-02 stade 2, fer MIN-04 stade 2, forge OUT-01 stade 2.
- Leur effet est l'écart avec le stade d'avant (l'archive cumule les effets, la base les additionne) ; il ne porte que sur ce que la base sait faire (production par ouvrier, intrants, usure des outils). Un effet de l'archive qui n'a pas de mécanisme dans la base n'est pas repris : le lister dans le compte rendu.
- Leur effort suit la décision 5 ; un nom et une description en français, à la manière des 23 améliorations de la base.

**Partie 3 — L'écran** (commit à part) :
- Ministère de la Recherche › « Arbres » : la frise décrite plus haut (secteurs, timbres reliés, états en couleur, effet et adoption sous chaque timbre, lien bloquant écrit sur le timbre qui l'attend et menant à l'autre arbre).
- Un clic sur un timbre ouvre sa carte en grand sur fond flou, comme les cartes du catalogue (description, effet, étapes et dates du programme, grille équipes × rythme avec « Lancer », adoption site par site).
- Chaque direction garde sa page « Recherche », réduite à ses arbres ; « Prochaine marche » reste en tête du ministère, un timbre par arbre.
- Une information, une page : ailleurs, une ligne et un lien (`goBtn`).

**Vérifier** :
- tableau des 23 améliorations de la base avant et après : effet, effort, arbre et stade ; aucun effet ni effort changé ;
- tableau des améliorations neuves : arbre, stade, effet, effort ;
- un stade à deux améliorations (MIN-04 stade 3) n'est franchi qu'avec les deux ; la charrue reste indisponible sans ranch en service, puis disponible ;
- la frise s'affiche pour chaque arbre actif, sans arbre ni stade en pause ; la carte en grand lance un programme ;
- partie sans joueur de 5 ans sans erreur ; partie jouée du lot T avant et après : aucune anomalie de plus, toutes les pages s'affichent ; une partie sauvegardée avant le lot (version 31) se charge.

**Fichiers** : `data_research.js`, `sim_research.js`, `ui_directions_research.js`, la carte en grand du catalogue (à réutiliser, pas à copier), `sim_save.js` si l'état change ; à lire dans l'archive, sans copier en bloc : `research_reference_audit.js`, `research_effects.js`, son `data_research.js`. Mettre à jour la section de la recherche dans `docs/REGLES_DU_JEU.md`, `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md` et `VERSION`.

### R8 — Logement en briques, administration, plafonds annuels, réserve stratégique (consigne complète, lancée le 22 novembre)

Quatre parties, un commit par partie vérifiée. L'archive (nouveautés 9, 10 et 11 de `docs/AUDIT_ARCHIVE_CHATGPT.md`) est une source à lire, jamais à copier en bloc.

**Partie 1 — L'administration consomme** (nouveauté 10) :
- l'État achète des biens de consommation et du bois scié pour **20 %** de son fonctionnement (l'archive : 8 %), comme une ligne de demande du pays, au marché, aux mêmes vendeurs que les ménages ;
- monnaie cohérente : le Trésor paie au fonctionnement des ministères, les vendeurs reçoivent ; ce qui ne trouve pas de bien à acheter reste au Trésor ; l'audit de la monnaie reste exact ;
- la ligne se lit au budget de chaque ministère (« Achats de l'administration »).

**Partie 2 — Le logement en briques** (nouveauté 9) :
- en ville, les ménages bâtissent des places durables en briques (briques, bois scié, calcaire), avec un entretien de 1 % par an, comme dans l'archive ; c'est une demande de briques continue ;
- rien n'arrive par magie : les matériaux s'achètent aux marchands de matériaux et vont au chantier ; un manque se lit sur la page du logement.

**Partie 3 — Les quatre plafonds annuels aux Finances** :
- une page Finances › Budget › « Plafonds annuels », chacun avec les trois modes du plafond des Travaux publics (`WORKS_CAP_MODES`) :
  - Travaux publics : le réglage quitte les Travaux publics, qui gardent une ligne de résumé et un lien (`goBtn`) ;
  - avances aux entreprises publiques (le robinet, déjà aux Finances) ;
  - **recherche** (nouveau) : plafond atteint, aucun nouveau programme, les programmes en cours sont suspendus et leurs équipes rendues, reprise au 1er janvier, comme les chantiers ;
  - **réserve stratégique** (nouveau), pour la partie 4.
- Valeurs de départ : celles de l'archive quand elle en donne, sinon un plafond qui ne gêne pas une partie normale (le dire dans le compte rendu).

**Partie 4 — La réserve stratégique nationale** (`docs/RESERVE_STRATEGIQUE.md` : les décisions 1 à 15 l'emportent sur la proposition de la section 3) :
- **Famine à 60 %** pour tout le jeu (`HEALTH.famineBelow` 0,8 → 0,6) ; 80 % reste une donnée affichée, pas une famine.
- **Ce qu'elle protège** : la rupture et la famine. Pas les prix.
- **Une agence à bâtir** au Commerce (« Agence de la réserve stratégique », un bâtiment du catalogue, coût et taille comme les autres agences du Commerce) : sans elle, pas de réserve.
- **Ses propres entrepôts** : un entrepôt dédié par bien, bâti dans le sud près du port (comme l'entrepôt ordinaire, marqué « réserve de l'État »), au catalogue une fois l'agence bâtie ; un bien sans son entrepôt n'a pas de réserve, et la page le dit avec un lien. Elle ne prend jamais de place dans les entrepôts des autres.
- **Biens** : les outils d'abord (l'auteur en stocke 500 à 1 000 caisses), les vivres pour la famine ; le joueur peut ajouter tout bien qui se stocke. Pour chaque bien, une cible en semaines de consommation du pays (0 à 26).
- **Remplissage** : chaque semaine, tant qu'un bien est sous sa cible et que le plafond annuel le permet, elle achète au plus un huitième de l'écart, comme **une ligne de demande de plus dans le pays**, au marché comme les autres acheteurs. Jamais au stock de la Société nationale, jamais à l'importation. Jamais d'achat quand le bien manque déjà (stock libre du pays sous 2 semaines de consommation).
- **Un bien introuvable dans le pays** pendant 3 mois (pas produit, ou rien à acheter) : un dossier au Gouverneur pour une importation spéciale destinée à ses entrepôts, que le joueur accepte ou refuse.
- **Déblocage automatique**, avec une alerte « Urgent » et une ligne au journal :
  - rupture : stock libre du pays (hors réserve) sous 2 semaines de consommation, et rien qui arrive dans ces 2 semaines : elle débloque de quoi revenir à 2 semaines ;
  - famine (vivres) : couverture alimentaire sous 60 % : de quoi revenir à 100 % ;
  - le déblocage s'arrête 2 semaines après la fin de la condition ; le joueur peut aussi débloquer à la main (bouton et quantité) et suspendre le déblocage automatique d'un bien.
- **Prix de sortie : le coût d'achat moyen** (décision du 22 novembre). Elle vend à la Société nationale, qui distribue comme d'habitude.
- **Pas de rotation** : une perte de stockage de 1 % par mois sur les vivres, dans les comptes (« pertes de stockage »).
- **Stock à part** : jamais vendu aux commerçants, jamais exporté, jamais compté comme stock libre du pays. Le stock de sécurité de la politique commerciale reste ce qu'il est, le stock commercial de la Société nationale.
- **Comptes** : un achat est une dépense en capital (trésorerie ou obligations, jamais le crédit de trésorerie) ; une vente, une recette en capital ; la réserve se lit à sa valeur d'achat à Finances › Synthèse. L'audit de la monnaie reste exact.
- **Une page** : Commerce › « Réserve stratégique » : par bien, le stock, la cible, la couverture en semaines, l'état (se remplit, pleine, débloquée et pourquoi), les achats et les déblocages de l'année, les réglages. Le Gouverneur n'a qu'une alerte et un lien.

**Parties antérieures** : chaque partie qui change l'état sauvegardé monte `SAVE_VERSION` (aujourd'hui 31) avec une migration qui ne joue qu'une fois et une ligne au journal.

**Vérifier** :
- partie 1 : le montant des achats de l'administration sur un an et ce qui reste au Trésor faute de biens ; audit de la monnaie exact ;
- partie 2 : des places en briques bâties en ville sur 5 ans de partie sans joueur, la demande de briques qui en vient, l'entretien ;
- partie 3 : chaque plafond atteint fait ce qu'il dit (la recherche suspendue et reprise au 1er janvier) ; le réglage des Travaux publics n'est plus qu'aux Finances ;
- partie 4 : sans agence, aucune réserve ; avec l'agence et l'entrepôt des outils, la réserve se remplit d'un huitième de l'écart par semaine sans créer de pénurie ; une rupture provoquée la débloque au coût d'achat moyen, puis elle s'arrête 2 semaines après ; un bien introuvable donne un dossier au bout de 3 mois ; la perte de 1 % par mois sur les vivres ; la famine part à 60 % ;
- partie jouée du lot T avant et après chaque partie : aucune anomalie de plus (ou chacune expliquée), toutes les pages s'affichent ; une partie sauvegardée en version 31 se charge.

**Fichiers** : `sim_households`, `sim_finance`, `sim_logistics`, `sim_trade`, `data_institutions_publiques` (`HEALTH`, plafonds), `data_projets` (agence, entrepôts), `sim_research` (plafond de la recherche), les pages des Finances et du Commerce, `sim_save` ; `docs/REGLES_DU_JEU.md` (sections concernées), `docs/CARTE_DU_CODE.md`, `docs/BILAN_MAJ.md`, `VERSION`.

### R10 — Prix, marges et régulateurs

**Le privé est la base** (décision de l'auteur, 22 novembre 2026 : « Ce n'est pas le public qui est la base, c'est le privé qui est la base. Donc il faut un modèle correct pour le privé. […] le public, à la fin de la journée, je change le système pour venir en État entrepreneur. En deux-deux, c'est fini. Donc on a qu'à travailler les mécaniques du privé. ») Les règles du producteur de R10 (décider sur la marge, embaucher, chômage technique quand la caisse manque, caisse en cascade) se conçoivent d'abord pour les sociétés privées, le modèle de base. Les entreprises publiques sont un cas à part : l'auteur passe vite à la doctrine « État entrepreneur », où il règle lui-même leurs effectifs et leurs agrandissements ; R10 ne se bâtit pas sur leurs avances du Trésor.

**Réponses de l'auteur du 22 novembre 2026** (dans la discussion) : chômage technique pour un site qui ne peut plus produire ; production réduite au minimum sous le coût d'une tonne de plus ; dossier pour une entreprise publique en perte depuis 6 mois ; croissance remboursée en 5 ans ; transport selon la règle actuelle (producteur jusqu'à l'entrepôt, acheteur depuis l'entrepôt) ; pas d'objectif de rentabilité ; effectif voulu au quart de l'écart, mécanique du privé seulement ; famine dans la demande ; dividende trimestriel faible et dividende final élevé au 4e trimestre au lieu de la cascade ; fonds d'investissement plafonné à 6 mois de chiffre d'affaires ; régulateurs inutiles présentés avant d'être retirés. **Entreprises publiques : même modèle que le privé** (marge, production au minimum sous le coût d'une tonne de plus, chômage technique quand le site ne peut plus produire ou que la caisse manque) ; en État entrepreneur, l'auteur garde la main sur leurs effectifs et leurs agrandissements. Elles priment sur `docs/PLAN_REGULATEURS.md` et `docs/PLAN_CHAINE_PRIX.md` là où ils diffèrent.

**Principe (décision de l'auteur, 22 novembre 2026)** : les commerçants règlent leur prix sur le stock, les producteurs décident sur leur marge. À court de trésorerie, un producteur met des ouvriers au chômage technique au lieu de réduire l'emploi. Les coûts doublés du bois brut et des vivres dans la partie jouée viennent des outils manquants (la partie n'en importait pas, contrairement à l'auteur), pas d'un défaut des prix. Détail : `docs/PLAN_REGULATEURS.md` et `docs/PLAN_CHAINE_PRIX.md` ; les consignes complètes de chaque partie s'écrivent ici avant son code.

1. **Mesurer et voir la chaîne de prix** : 10 ans sans joueur et la partie jouée (qui importe des outils comme l'auteur), en CSV, comme référence ; une page « Chaîne de prix » de l'étranger au ménage, site par site, avec la marge. Les régulateurs que la mesure montre inutiles sont **présentés à l'auteur** avant d'être retirés.
2. **Une perspective par bien** : une seule fonction (demande attendue, capacité, production, stock, couverture) lue par toutes les règles et les pages.
3. **Coût variable et coût complet** séparés pour chaque producteur ; un site qui ne peut plus produire (stock du site plein, aucune charrette pour le vider : forêt, ferme, carrière, pêcherie) met ses ouvriers au **chômage technique** (non payés, postes gardés), comme un atelier sans intrants.
4. **Les producteurs décident sur leur marge** (mécanique du privé : l'effectif voulu n'existe que là) : quand le prix ne couvre plus ce que coûte une tonne de plus, le site réduit sa production au minimum (le prix n'a pas de plancher) ; un ouvrier de plus seulement s'il rapporte plus que son salaire ; l'effectif s'approche de l'effectif voulu d'un quart de l'écart par mois ; croissance si la marge complète rembourse le chantier en 5 ans ; chômage technique quand la caisse manque (remplace l'autocontrôle et le robinet qui réduit l'emploi) ; la famine compte comme une demande de vivres en plus. Transport : règle actuelle, le producteur paie le trajet jusqu'à l'entrepôt, l'acheteur paie le trajet depuis l'entrepôt (l'entrepôt reste un service public pour le moment) ; pas de « prix départ site » ni de prix par marché.
5. **La caisse des entreprises publiques** : une entreprise publique en perte complète depuis 6 mois fait l'objet d'un dossier (subventionner, réduire, fermer) au lieu d'avances automatiques ; pas d'objectif de rentabilité (la marge, c'est le marché qui la fait) ; pas de cascade mensuelle (trop de micro-gestion) : le dividende mensuel devient un **acompte trimestriel faible** et un **dividende final élevé au 4e trimestre** ; au-delà de 6 mois de chiffre d'affaires, le surplus du fonds d'investissement remonte au Trésor.
6. **Le prix seul sur le stock** : vérifier que l'oscillation prix-effectifs disparaît.
7. **Les signaux privés** lisent la perspective par bien.
8. **Les biens périssables** de l'archive (nouveauté 13).

Fichiers : `sim_market`, `sim_labor`, `sim_enterprises`, `sim_production`, `sim_private`, `data_production`, `data_freight_logistique_commerce_prix`.

### Plus tard — Mise à jour du capital (idées de l'auteur, 22 novembre, à concevoir)

Cadrage et conception : `docs/V4_CAPITAL.md` (la conception se fait dans la discussion, aucun code avant validation).

- Le prêt d'un ranch privé a aujourd'hui une particularité provisoire (lot R5) : dû seulement à l'arrivée du cheptel, sur 8 ans (an 1 grâce, ans 2 et 3 obligation à 8 % où il rachète du capital avec ses excédents, ans 4 à 8 crédit classique de 5 ans à 6 %). La mise à jour du capital la remplacera.
- **Plus tard aussi, la Société nationale** aura sa propre mise à jour (l'auteur, 22 novembre : « plein de choses qui ne vont pas avec elle ») ; son stock commercial, dont le stock de sécurité de la politique commerciale, en fait partie.
- Une société qui ne rembourse pas : conversion de sa dette en capital (l'épargne devient actionnaire), ou relance du solde à 8 % à la fin des 3 ans.
- Les ateliers à une seule équipe passent à 0 quand leurs ventes baissent, au lieu de tourner moins (constaté au lot R5 sur l'huilerie et l'abattoir ; déjà le cas avant) : à concevoir.
- Le seuil d'expédition d'un site (1 t) bloque les petites productions (huile, savon) : concevoir l'échelle (l'auteur).
- **Les négociants** (un commerçant qui grandit, affrète un navire entier et achète aux usines ; aujourd'hui en pause, `MERCHANTS.negociants: false`) viennent avec la mise à jour du capital (l'auteur, 22 novembre) ; le reste de R12 (prévisions et commandes groupées) reste un lot.
- **Des objectifs pour les entreprises publiques** (l'auteur, 29 novembre) : quelle que soit la doctrine, l'État détient des entreprises ; il doit pouvoir leur fixer des objectifs pour qu'elles dirigent leurs revenus vers des projets, demandent du capital à l'État ou ouvrent leur capital. Aujourd'hui, les seuls outils sont les dossiers et les lignes du Trésor.

### Plus tard — Gouverner par fiches (retour de partie de l'auteur, 29 novembre, à concevoir)

Passer d'une interface de tableur à une interface de discussion : le bureau du Gouverneur ne montre plus des centaines de lignes, mais quelques fiches ; chacune explique un sujet et le joueur décide. Au lieu de « valider et reconduire 2 ans », il fixe un objectif (« vous travaillez sur tel objectif, on refait le point dans 2 ans ») et dit à quel niveau telle décision se prend (la subsidiarité, qui est la construction du dispositif de la V4).

- **Horizon** : des directives sur 3 ans, puis des plans quinquennaux ; chaque secteur et ministère propose des actions avec des marges de manœuvre ; le joueur en valide trois, une ou aucune, et voit ce qu'elles coûtent. Les ministères pas encore dédoublés proposent aussi.
- **Échéances anticipées** : par exemple « en telle année, la part de Bahari dans le PIB baisse : comment s'y prépare-t-on ? », discuté par tout le gouvernement avant de trancher.
- **Mission d'export de vivres** (version complète, après la première de R14) : la fiche montre la capacité installée et ce qu'il faut faire pour l'atteindre, et lance un appel pour un volume de production donné.
- **Audit de production d'un bien** (l'auteur, 1er décembre). Une proposition d'augmenter une production (aujourd'hui les recommandations « Produire planches dans le pays », « un site peut grandir ») ne sert que si elle vient avec un audit du bien. Exemple de l'auteur : le bois.
  - **L'état** : la capacité installée, la capacité en cours d'installation (chantiers) et la production réelle.
  - **Ce qui bloque la hausse**, maillon par maillon :
    - la ressource (terre, forêt épuisée, gisement) ;
    - les sites ;
    - la main-d'œuvre (N, Q, encadrement) ;
    - les intrants (outils, matériaux) ;
    - le transport et les débouchés ;
    - l'argent.
  - **Les leviers** que le joueur peut actionner, selon son modèle d'État :
    - bâtir plus (État producteur) ;
    - subventionner la construction privée (État mixte) ;
    - mettre en œuvre une technologie ;
    - former ou faire venir des travailleurs ;
    - passer un contrat d'achat avec un pays, si la ressource est épuisée ou si la production du pays ne suffit pas selon ses critères.
  - **À faire pour chaque bien** : dire quels sont ses enjeux. Les vivres sont un cas à part, à voir.
  - Ce qui existe déjà et pourra servir : la perspective d'un bien (`goodOutlook`, `docs/PLAN_REGULATEURS.md`), la proposition de « Bilan par bien » à l'Économie (`docs/ECRANS_EN_DOUBLE.md`) et `growthCompareText`.
- **Plus tard encore** : diversification (coton, huile de palme) une fois cette façon de jouer installée ; politique interne, diplomatie régionale et Défense greffées sur ce fonctionnement. Cible de l'auteur : à mi-chemin entre Victoria (macro et micro), TheoTown (visualisation) et Suzerain (narration).

### Plus tard — Refonte des pages (l'auteur, 22 novembre : « il faut une refonte »)

Un chantier à part, après le découpage du lot R11 (`docs/MINISTERES_EN_DONNEES.md`), qui change la place des informations mais pas leur dessin. Les pages que l'auteur trouve les plus laides, dans son ordre :

1. **Commerce › Politique commerciale** : la page n'est pas une liste ; la découpe en pages de 8 (navigation 8 par 8) n'aide pas ; quand on fixe un plafond, le tableau bouge bizarrement.
2. **Le catalogue des chantiers** (la table où l'on choisit un chantier) : refonte complète.
3. **La carte de description d'une case** (le volet qui s'ouvre sur une case) : les chantiers en cours, puis des informations qui défilent sans fin ; trop longue et mal structurée. Piste de l'auteur : passer d'une information à l'autre (onglets ou pages) au lieu d'une seule longue carte.
4. **Les sociétés privées** (Économie › Secteur privé, la santé des entreprises) : une grille de cartes, 12 ou 18 par page (3 × 4). Chaque carte : un logo sur le quart gauche, le nom, le secteur, le produit, le directeur, le résultat net de l'année passée et la valorisation, rien de plus. Un clic ouvre le détail : historique du crédit, paiements, marges, bénéfices. À faire avec la mise à jour du capital.

### Idées de l'auteur du 22 novembre : la logistique devient le gros problème

Constat de l'auteur, en jouant : au début, on importe de très gros lots (150 t de calcaire, 100 t de bois, des planches) ; les navires mouillent tous devant le port d'arrivée (F17), même quand on a bâti d'autres quais ; les quais sauvages se remplissent et ne déchargent plus ; les chantiers attendent un matériau qui est en mer. La partie jouée du lot T le confirme (vérification de R2b, 22 novembre) : de novembre 1860 à janvier 1861, l'entrepôt du port est plein à 291 t sur 300, le quai ne décharge que 9 t par semaine au lieu de 25, et près de 600 t de navires attendent au mouillage.

1. **Rediriger les navires** : un navire au mouillage peut être envoyé vers un autre port de Rasi. Aujourd'hui, une commande spéciale, un contrat ou une licence va au port d'arrivée ; seule l'importation automatique de la Société nationale choisit le port le moins cher pour le dépôt servi, sans tenir compte de l'attente ; un navire au mouillage ne change jamais de port.
2. **Un temps de mouillage limité** : un navire a environ deux semaines pour être déchargé (exemple de l'auteur : un navire de 60 t devant un quai de 60 t par semaine) ; au-delà, il repart, ou Rasi paie une pénalité au pays du navire pour chaque semaine perdue dans ses eaux (surestaries).
3. **Un chantier garde son matériau** : constaté au même test, un chantier bâti au port n'a pas reçu sa dernière tonne de calcaire, débarquée puis prise par un autre acheteur ; le stock d'un entrepôt ou d'un port ne garde pas ce qu'un chantier du même lieu attend encore (`freeStock` ne compte que les transports promis).
4. **Entrepôts : dire qui envoie quoi où, et choisir les biens par catégorie.** La page Transports › Entrepôts doit expliquer chaque vocation (collecte, distribution, dédié, polyvalent : ce qui y entre, ce qui en sort, qui peut y prendre). Le choix des biens d'un entrepôt dédié se fait dans un volet à part : on choisit d'abord une catégorie (vivres, matériaux…), puis ses biens. L'auteur juge les entrepôts dédiés prioritaires.
5. **Avec la mise à jour du capital** : des contrats d'approvisionnement entre acteurs (un ranch réserve une part des vivres d'une ferme).


### Plus tard — Penser par logiques, pas seulement par ministères (l'auteur, 29 novembre)

Pas de code pour l'instant : c'est une méthode pour les mises à jour à venir.
- **Auditer chaque logique ligne par ligne** : logistique, diffusion des technologies, sécurité, santé, éducation… Pour chacune, comment chaque ligne agit sur les autres, afin d'approfondir chaque mécanique.
- **Sortir de la logique purement ministérielle.** Un même problème traverse plusieurs ministères : un chantier qui ne reçoit pas ses biens à temps, ou une entreprise dont l'entrepôt est plein, sont des problèmes de logistique, quel que soit le ministère qui les voit.
- Les ministères peuvent aider s'ils sont bien définis, ce qui n'est pas encore le cas.
- **Les fiches de rapport et d'alerte se conçoivent au fur et à mesure**, à partir des problèmes rencontrés en jouant (voir `docs/PARAPHEUR.md`, « Le bureau du Gouverneur »).

### Mise à jour géographique (V4, partie 2) — ordre arrêté par l'auteur le 13 décembre 2026

But : installer le concept d'espace. La carte 3D du territoire remplace la carte et le terrain du jeu. Seul impératif : la performance. Rien ne part en ligne avant que l'auteur ait testé la fin de la V4 partie 1.

1. **G1 — les données** (fait le 13 décembre, branche `g1-carte-reelle`, pas en ligne) : les 400 cases tirées de la carte réelle (`MAP_REAL`, `MAP_RULES`), fleuve en donnée de case, forêt et palmeraie en hectares, gisements multiples gardés, débarquement au port naturel, parties d'avant refusées. Règles dans `REGLES_DU_JEU.md`, section « Carte ». Reste à faire dans un lot suivant : la prospection de plusieurs gisements par case (aujourd'hui, seul le plus gros se prospecte).
2. **La revue de toutes les fiches du jeu par l'auteur**, juste avant le gros travail d'interface.
3. **G2 — le rendu** : la vue 3D remplace la carte 2D, avec les calques et repères du jeu. À trancher avant : Three.js (bibliothèque, contraire à la règle « vanilla » sans accord de l'auteur) ou carte 2D en relief ombré tirée des mêmes données.
4. Puis : assets, conditions des assets, moteur de placement automatique, calcul du transport (la mise à jour logistique s'y intègre).
