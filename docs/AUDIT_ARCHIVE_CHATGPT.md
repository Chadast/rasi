# Audit de l'archive « RASI_55_fichiers_expansion_prive_fonds_propres_10pct » (21 novembre 2026)

Archive faite avec ChatGPT pendant la pause : découpage du code en 55 fichiers et nouvelles fonctions. Elle est comparée ici à la vraie base (`main`, commit `61a0285` du 15 novembre : « Spin V3, lot 2 : demande projetée des matériaux de construction »).

Méthode : chaque déclaration du code (fonction, constante) comparée une à une, commentaires mis de côté ; les données des deux versions évaluées et comparées valeur par valeur ; les deux versions lancées côte à côte dans le navigateur ; toutes les pages des bureaux affichées ; trois ans de partie simulés.

## En bref

- **Point de départ** : ChatGPT est bien parti de la vraie base du 15 novembre (même la dernière mise à jour y est). 1 164 déclarations sur 1 406 sont restées identiques.
- **L'archive tourne** : elle se charge sans erreur, toutes ses pages s'affichent, trois ans de partie passent sans planter.
- **Bien plus que 2 ou 3 nouveautés** : environ 15 (financement privé, élevage, huilerie et abattoir, refonte de la recherche, démographie, formation, contremaîtres, économies étrangères, réserve stratégique, logement en briques, organisation des ministères…).
- **Des pertes** : le patch « Bâtiments » est défait, la recherche a perdu son apprentissage et l'adoption site par site, les négociants ont disparu, le ministère des Participations publiques est remplacé, 12 pages ne sont plus accessibles (dont les deux dernières mises à jour), 11 pages vides « Service en préparation » sont apparues.
- **Une trentaine de réglages d'équilibre changés sans le dire** : 800 colons au lieu de 400, prêteurs étrangers six fois plus riches, dotation proportionnelle au PIB (jusqu'à 600 000 par an), dividende à 25 %…
- **Le découpage lui-même a abîmé le code** : une cinquantaine de constantes réécrites sur une seule ligne, sans leurs commentaires ; la version unique des scripts (un seul réglage dans `index.html`, rechargement forcé en local) a disparu.

**Recommandation** : garder la vraie base, la découper proprement sans rien changer au jeu (vérifié déclaration par déclaration et par une partie simulée identique), puis reprendre une par une les nouveautés que tu veux vraiment, chacune vérifiée et mise en ligne.

---

## 1. Le découpage en 55 fichiers

| Famille | Fichiers | Lignes |
|---|---|---|
| Données | 12 (`data_core`, `data_population`, `data_production`, `data_diplomatie_exterieur`, `data_freight_logistique_commerce_prix`, `data_projets`, `data_construction`, `data_carte_espace`, `data_research`, `research_reference_audit`, `research_effects`, `data_institutions_publiques`) | ≈ 5 800 |
| Simulation | 23 (`sim_core`, `sim_map`, `sim_state`, `sim_save`, `sim_logistics`, `sim_trade`, `sim_diplomacy`, `sim_finance`, `sim_labor`, `sim_government`, `sim_construction`, `sim_roads`, `sim_population`, `sim_households`, `sim_market`, `sim_production`, `sim_enterprises`, `sim_private`, `sim_research`, `sim_prospection`, `sim_space`, `sim_alerts`, `sim_journal`, `sim_plan`) | ≈ 10 500 |
| Interface | 18 (`ui_clock_view`, `ui_dialogs`, `ui_map`, `ui_panels`, `ui_directions_research`, `ui_secretariats`, `ui_bureaux`, `ui_prospection`, `ui_finance`, `ui_economy`, `ui_enterprises_trade`, `ui_contracts`, `ui_labor_goods`, `ui_summaries`, `ui_catalog_projects`, `ui_sheets`, `ui_actions`, `ui_main`) | ≈ 6 500 |

**Ce qui va** : le regroupement par système est sensé et lisible ; les scripts partagent toujours le même espace global, sans doublon de nom ; l'ordre de chargement fonctionne.

**Ce qui ne va pas** :

- **Version des scripts** : chaque balise porte sa propre version écrite en dur (`?v=20261121-private-expansion-equity-10pct`). La règle « une seule version dans `index.html`, toujours rechargé en local » est perdue : en local, on peut jouer une vieille version sans le savoir.
- **Commentaires effacés** : une cinquantaine de constantes ont été réécrites en une ligne de données brutes (`var WORKS = {…}`, `FISHING`, `ALERTS`, `BUDGET`, `DEBT`, `ROAD`, `SURVEY`, `ANNUAL_PLAN`, `MINISTRY_OPEX`, `FOUNDING_CHOICES`…), sans les explications qui disaient d'où vient chaque chiffre. Les commentaires de fin de ligne passent de 751 à 514, ceux de la feuille de style ont disparu.
- **Données recopiées à la main** : `SITE_SECTOR` et `GDP_PRODUCT_TYPES` ont été figés tels quels, sans les nouveaux sites (ranch, huilerie, abattoir) : leur production n'entre dans aucun secteur du PIB.
- **Un gros fichier fourre-tout** : `data_institutions_publiques.js` (1 419 lignes) mélange l'organisation des ministères (1 039 lignes) et tout ce qui n'avait pas de place ailleurs.
- `CLAUDE.md` et `docs/BILAN_MAJ.md` n'ont pas suivi.

## 2. Ce qui a été perdu

### 2.1 Dans le jeu

| Perte | Avant (vraie base) | Dans l'archive |
|---|---|---|
| **Patch « Bâtiments : site neuf, niveaux et extensions »** | Un site neuf est un bâtiment de 10 niveaux : forêt 48 t de bois brut, 10 t de bois scié, 16 caisses d'outils, 13,5 mois-hommes N | Retour aux vieux gabarits : forêt 5 t de bois scié, 10 caisses, 6 mois-hommes N ; niveaux et extensions recalculés autrement (`attachBuildingGrowthSpecs`) |
| **Parc de stockage des sites primaires** | Payé dans le coût de construction (forêt 270 t, carrière 360 t…) | Toujours actif, mais plus payé ; la ligne « Stockage » du catalogue ne s'affiche plus |
| **La pierre suit le lieu** | Sites, entrepôts, docks : briques en ville, calcaire dans la campagne | Plus de conversion pour les sites et entrepôts ; les ateliers demandent des briques partout |
| **Recherche : apprentissage** | Rendement 70 % à l'adoption, 100 % après 12 mois d'activité | Supprimé : une amélioration au point agit tout de suite partout |
| **Recherche : adoption site par site** | 500 par niveau, 4 semaines de formation à −25 %, un Q ou un T sur le site ; les sociétés privées adoptent seules | Remplacée par des « mises à jour structurelles » (seulement pour certaines améliorations) |
| **Négociants** | Un commerçant enrichi devient négociant (Conseil, journal des choix, Économie) | Supprimés, colonne du journal des choix comprise |
| **Postes Q des sites** | Contremaîtres et ouvriers qualifiés dans les équipes (fosse de sciage 2 Q, bas fourneau 2 Q, forge, briqueterie, savonnerie ; port 1 et 2 Q) | Tous les Q retirés des sites et des ports, remplacés par une règle « 1 Q pour 30 N » |
| **Participations publiques** | Ministère et siège (Bureau des participations publiques) | Remplacé par un ministère « Veille économique » ; son siège s'appelle « Bureau des veille économique » (faute) |
| **Santé et Défense** | Fondées par le premier dispensaire et l'avant-poste | Demandent un siège propre (Bureau de la Santé, Bureau de la Défense) |
| **Dotation de la commission** | 40 000 par an les 5 premières années, puis 30 000, puis 15 000 | 120 000 la première année, puis 20 % du PIB, jusqu'à 600 000 par an |
| **Biens qui ne s'importent pas** | Charbon de bois, minerai, argile, savon : jamais importés ; huile de palme : export seulement | Ces interdits ont disparu (choix de conception de la phase 2 et de la phase 6) |
| **Routes d'achat** | Biens de consommation de Visiwani, vivres d'Agba, poisson et outils de Miji | Retirés |
| **Rôles des pays** | Aarin « en guerre, sur la plaine », Irin « puissance sidérurgique »… | Réécrits (Aarin « nation intérieure en retard »…) |

### 2.2 Dans l'interface

Inventaire fait en affichant toutes les pages des deux versions : 152 pages dans la vraie base, 123 dans l'archive.

**Pages qui existent encore dans le code mais qu'aucun menu n'ouvre plus** :

- Économie › Production et coûts › **Demande de la construction** (mise à jour du 15 novembre)
- Intérieur › Administration territoriale › **Où vivent les gens** (mise à jour du 15 novembre)
- Économie › **Séries** (les cinq pages par thème)
- Participations publiques › **Politique du capital** (curseurs du dividende et de la réserve, doctrine)
- Participations publiques › **Friches** (reprendre une friche)
- Relations extérieures › **Pays voisins** et **Transit vers Irin**
- Directions de sites › **Sites** et **Projets** (remplacées par une page générique « sites et recherche », moins complète)
- L'onglet **Recommandations** de chaque ministère (elles ne se lisent plus qu'au Gouverneur)

**Pages tombées en vrac dans le « Secrétariat général »** (faute de place prévue dans le nouveau menu) :

- Finances : Indice des prix, Salaires et prix, Balance des paiements, Audit de la monnaie
- Commerce : Société nationale, Ventes par produit, Accords commerciaux, et toutes les pages des Transports (Ports, Routes, Entrepôts, Stocks par entrepôt, Navires, Flux en cours), en double
- Intérieur : Groupes de population, Attractivité, Logement
- Économie : Prix du marché, Secteur privé
- Relations extérieures : toutes les pages des missions, en double
- Santé : Santé publique

**Pages vides « Service en préparation »** (contraire à la règle « une page ne dit que ce que le jeu fait ») : Plafonds fiscaux des districts, Corps des douanes, Personnel public, Régime foncier, Gardes-pêche, Gardes forestiers, Prévention et sensibilisation, Garnisons, Postes frontière, Sécurité maritime, Armée de l'air.

**Autres** : la page « Chefs d'entreprise » de la Veille économique montre tout l'annuaire du gouvernement ; l'ordre du menu a changé (Conseil et Commission avant le Gouverneur) ; le plafond des Travaux publics a quitté les Travaux publics pour un carrousel aux Finances (avec le robinet des entreprises publiques et deux nouveaux plafonds).

## 3. Ce qui a été ajouté

| # | Nouveauté | Ce qu'elle fait | État |
|---|---|---|---|
| 1 | **Financement privé avec délai** (le nom de l'archive) | Un investisseur dépose un dossier ; la décision tombe 3 mois plus tard ; prêt sur 36 mois à mensualité fixe, remboursement anticipé possible ; fonds de roulement de 6 mois ; agrandissements privés avec une marge de 10 % sur le devis, dépassements payés sur les fonds propres puis sur l'épargne ; chantiers privés qui achètent leurs matériaux aux dépôts privés et aux commerçants ; tous les types de sites ouverts au privé ; nouveaux signaux (pics d'export, prévision des vivres, demande non servie des marchés) | Complet côté jeu ; pages « Santé du secteur privé » et « Signaux d'investissement » |
| 2 | **Élevage et transformation** | Ranch (bétail, lait), abattoir (viande, peaux), huilerie (fruits de palme → huile) ; 5 biens nouveaux (fruits de palme, bétail, lait, viande, peaux) ; directions « Élevage » (Agriculture) et « Transformation alimentaire » (Industrie) | Hors PIB par secteur (voir 1) ; après la recherche « Huilerie », la palmeraie donne des fruits et l'huile se fait à l'huilerie (pressoir et clarification y passent) |
| 3 | **Recherche refondue** | Arbres de recherche (référence de 607 lignes, liens entre filières), effets par bâtiment, modernisation structurelle site par site (coût, effectif minimal, un mois à −25 %), plafond annuel de la recherche, page « Arbres de recherche » | Remplace l'apprentissage et l'adoption (voir 2.1) |
| 4 | **Démographie** | Naissances (4 % par an) et décès (2,8 %), passage à l'âge actif | — |
| 5 | **Formation** | Des N deviennent Q : 6 mois, 720 par Q, 2 par mois | — |
| 6 | **Contremaîtres** | 10 N sans encadrement, puis 1 Q pour 30 N ; bonus de 5 %, malus de 10 % ; un site en effectif automatique demande chaque mois les Q qu'il lui faut | Remplace les Q des équipes (voir 2.1) |
| 7 | **Économies étrangères** | PIB par secteur des six pays, croissance annuelle, migrations, demande qui suit la richesse ; prêts plafonnés par le PIB du prêteur et celui de Rasi | Populations revues (Visiwani 175 000 → 1 100 000, Miji 830 000 → 1 100 000) |
| 8 | **Zones de commerce** | Les commerçants de matériaux (calcaire, briques, argile, outils) tiennent des dépôts, les autres des boutiques ; files d'attente séparées ; suivi des échanges par marché | Spécialités lait et viande ajoutées |
| 9 | **Logement en briques** | En ville, les ménages bâtissent des places durables (briques, bois scié, calcaire ; entretien 1 % par an) | — |
| 10 | **Consommation de l'administration** | L'État achète des biens de consommation et du bois scié (8 % du fonctionnement) | — |
| 11 | **Réserve stratégique nationale** | Page au Commerce et plafond annuel | « Plafond préparatoire » : les achats ne sont pas branchés |
| 12 | **Organisation des ministères en données** | Chaque ministère décrit ses directions, fonctions et personnel ; le menu est construit à partir de là ; Gouverneur en classeur (Cabinet, Conseil) ; pages « Épargne et crédit », « Doctrine industrielle », « Autocontrôle » | Source des pertes d'interface (voir 2.2) |
| 13 | **Biens périssables** | Prix des vivres plus nerveux (jusqu'à 10 % par semaine), horizon de stock limité | — |
| 14 | **Relations extérieures** | Pages scindées, montants des prêts tirés du PIB | — |

## 4. Réglages changés sans le dire

| Réglage | Vraie base | Archive |
|---|---|---|
| Colons au départ | 400 | 800 |
| Fondateurs : actifs N, à charge, épargne | 68, 300, 72 000 | 168, 600, 60 000 |
| Stock du premier navire | 300 sacs de vivres, 10 caisses d'outils | 800 sacs, 30 caisses |
| Plafond des prêteurs | Bahari 60 000, Irin 40 000, Visiwani 15 000, Miji 10 000, Agba et Aarin 5 000 | 350 000, 300 000, 50 000, 65 000, 60 000, 45 000 |
| Dotation | 40 000 / 30 000 / 15 000 par an | 120 000, puis 20 % du PIB (600 000 au plus) |
| Dividende des entreprises publiques | 50 % | 25 % |
| Ajustement des effectifs (couverture) | 2 à 6 semaines | 4 à 8 semaines |
| Prix intérieurs | borne basse 2 semaines, pas de 1 % | 3 semaines, pas de 3 % |
| Poisson par km de côte | 24 | 48 |
| Contrat « bien livré » | 90 % du volume | 80 % |
| Investisseur privé | fonds de roulement 2 mois, 60 % du bénéfice au prêt | 6 mois, 50 % |
| Poids d'un passager | 50 kg | 10 kg |
| Demande extérieure (`DEMAND`) | parts produites chez eux par pays | neuf parts changées (Visiwani, Agba, Miji, Aarin) ; le savon n'est plus vendable sans limite |
| Coût des sièges et bureaux | briques + calcaire | un peu plus de briques, plus de calcaire |
| Ordre Immigration / Administration territoriale à l'Intérieur | Immigration d'abord | Administration territoriale d'abord |

## 5. Ce que je propose

**Lot 0 : découper la vraie base, sans rien changer au jeu.** Reprendre la disposition des fichiers de l'archive (mêmes noms, pour que chaque nouveauté retrouve ensuite sa place), mais avec le code de la vraie base, commentaires compris, et la version unique dans `index.html`. Vérifications : chaque déclaration identique à la base, une partie simulée de plusieurs années identique, les 152 pages identiques. Mise à jour de `CLAUDE.md` (la règle des quatre fichiers devient la liste des fichiers).

**Lots suivants : une nouveauté à la fois**, dans l'ordre que tu choisis, avec sa page et sa ligne au bilan ; les réglages d'équilibre du tableau 4 seulement si tu les veux ; les pertes de la partie 2 ne reviennent pas, puisqu'on part de la vraie base.

À décider :

1. Lesquelles des 14 nouveautés de la partie 3 sont les tiennes (ou celles que tu veux garder) ?
2. Parmi les changements de la partie 2.1 (Participations publiques remplacées, contremaîtres au lieu des Q, apprentissage supprimé, interdits d'importation levés), y en a-t-il que tu avais demandés ?
3. Garder la disposition en 55 fichiers de l'archive, ou regrouper davantage (une vingtaine) ?

## 6. Tes décisions (21 novembre)

Réponses données le jour même, point par point. Le lot indiqué renvoie à `docs/PLAN_REPRISE.md`.

### Les pertes (partie 2)

| Point | Décision | Lot |
|---|---|---|
| Patch Bâtiments (site neuf, niveaux, extensions) | On le garde tel que dans la vraie base (sa disparition était passée inaperçue) | rien à faire |
| Parc de stockage des sites primaires | On le garde | rien à faire |
| « La pierre suit le lieu » | **Règle mal comprise, à corriger** : un bâtiment (des murs) se bâtit en briques, une infrastructure (port, docks, routes, ouvrages d'art) en calcaire, **où qu'ils soient** ; classement validé : briques pour les ateliers, les entrepôts et le logement, calcaire pour les ports, docks et routes, les sites de terre, carrières, mines et pêcheries inchangés | R1 |
| Recherche : apprentissage (70 % puis 100 % en 12 mois) | Sa suppression était une erreur : on le garde | R7 |
| Recherche : adoption site par site | On garde l'ancien système (coût, formation à −25 %, un Q ou un T) ; les « mises à jour structurelles » ne sont pas reprises | R7 |
| Négociants | **En pause** : un négociant doit acheter directement aux usines (aux producteurs), pas aux entrepôts ; à reconcevoir. D'ici là, personne ne devient négociant | R2 |
| Postes Q des sites → contremaîtres | Ta propre refonte : on reprend les contremaîtres de l'archive, en plus fort et progressif | R6 |
| Participations publiques → Veille économique | Voulu : on le reprend | R9a |
| Santé et Défense avec leur propre siège | Voulu : on le reprend | R9a |
| Dotation de la commission (120 000, puis 20 % du PIB, au plus 600 000) | Voulu : bonne règle, on la reprend | R9a |
| Biens qui ne s'importaient pas | La règle était mauvaise : on garde la façon de l'archive (ils s'importent) | R4 |
| Routes d'achat | Changement voulu : on le reprend | R4 |
| Rôles des pays | Tu avais perdu le fil de l'univers ; attention à l'univers désormais (à revoir pays par pays au lot R4). Populations : **celles de la vraie base pour tous les pays** | R4 |
| Onglet Recommandations de chaque ministère | Choix personnel : elles ne se lisent plus qu'au Gouverneur | R9a |
| Navigation de l'archive (pages en vrac, « page suivante ») | « Horrible » : on refait l'organisation des ministères en données, avec une lecture par direction comme dans le classeur de la vraie base (ministère, secrétariat, directions comme « Marché intérieur » avec commerçants et prix intérieurs) et moins de pages par ministère, sans tourner de pages | R11 |
| Pages vides (douanes, personnel public, régime foncier, gardes-pêche…) | C'était la mise à jour de la Défense en cours : voir `docs/V3_DEFENSE.md` | D1-D6 |

### Les nouveautés (partie 3)

| # | Nouveauté | Décision | Lot |
|---|---|---|---|
| 1 | Financement privé avec délai | On la garde ; délai de décision **1 mois** au lieu de 3 | R3 |
| 2 | Élevage et transformation | On la garde ; l'Agriculture est trop éclatée : les palmeraies rejoignent les forêts dans une direction « Agroforesterie », les vivres restent dans « Agriculture vivrière », l'élevage reste à son niveau | R5 |
| 3 | Recherche refondue (arbres) | L'arbre est très bon (c'était ton objectif) mais son écran est « une calamité » : on garde l'arbre, on refait l'écran ; apprentissage et adoption de la vraie base gardés | R7 |
| 4 | Démographie | Très bien : on la garde | R6 |
| 5 | Formation (N → Q) | D'accord pour l'instant (une mise à jour de l'éducation viendra) ; vérifier que le Q ne donne pas un gain de productivité trop fort | R6 |
| 6 | Contremaîtres | Voir les pertes : on les garde | R6 |
| 7 | Économies étrangères | On les garde (PIB par secteur, croissance, migrations, demande qui suit la richesse, plafond des prêteurs) ; populations de la vraie base pour tous les pays (Visiwani est une île, pas 1,1 million) | R4 |
| 8 | Zones de commerce | Une « fête aux bugs » : les marchands de matériaux ne vendent rien alors que le pays achète des matériaux. Audit : `docs/AUDIT_CHAINE_COMMERCIALE.md` ; 2 places de dépôt dès le départ, des marchands de dépôt présents, faillites moins dures | R2 |
| 9 | Logement en briques | Oui (une demande de briques continue) | R8 |
| 10 | Consommation de l'administration | Oui, mais **20 %** du fonctionnement au lieu de 8 % | R8 |
| 11 | Réserve stratégique nationale | Oui, et il faut la brancher | R8 |
| 12 | Organisation des ministères en données | Le prochain gros chantier (pour ne plus avoir dix pages par ministère) ; à refaire, voir la navigation | R11 |
| 13 | Biens périssables | Avec l'étude des prix intérieurs | R10 |
| 14 | Relations extérieures (pages, prêts tirés du PIB) | Avec les économies étrangères | R4 |

### Les réglages (partie 4)

| Réglage | Décision | Lot |
|---|---|---|
| 800 colons | Voulu | R1 |
| Épargne des fondateurs | Trop d'épargne par actif au départ : **3 mois de revenu N par actif** (300) | R1 |
| Stock du premier navire | Vivres : on garde 300 sacs (une vraie crise des vivres au début) ; outils : **30 caisses** | R1 |
| Plafond des prêteurs tiré du PIB | Oui | R4 |
| Dividende 25 % | Bien ; et une **distribution exceptionnelle** : quand la réserve d'une entreprise publique atteint environ 6 mois de chiffre d'affaires, elle en verse la moitié en dividende | R1 |
| Prix intérieurs et effectifs (3 semaines, 3 %, 4 à 8 semaines) | Ta tentative contre un effet pervers : prix et production bougent ensemble, d'où une surcorrection permanente ; à étudier | R10 |
| Contrat « bien livré » à 80 % | Voulu : il laisse au privé de quoi livrer les 20 % qui restent | R1 |
| Investisseur privé | Délai de décision 1 mois | R3 |
| Poids d'un passager | **115 kg** (ni 50 ni 10) | R1 |
| Demande extérieure | Tu as bâti tout un calcul (productivité, propension à consommer et à importer…) : vérifier que l'archive a toutes les formules | R4 |
| Ordre à l'Intérieur | Administration territoriale d'abord (l'ordre de l'archive est le bon) | R1 |

### La façon de travailler

Une discussion maîtresse (Opus) qui prépare les lots, écrit les consignes et vérifie ; le code est écrit par des sessions Sonnet 5.5 (effort moyen) dans d'autres discussions. Le découpage du lot R0 sert à ça : chaque session ne lit que les quelques fichiers de son lot, au lieu des 17 000 lignes.

---

## Annexe technique (pour reprendre le travail)

- Comparaison des déclarations : 1 406 dans la base, 1 521 dans l'archive ; 1 164 identiques ; 239 modifiées (140 en vrai une fois les commentaires retirés) ; 118 nouvelles ; 3 supprimées (`adoptTech`, `negociantThreshold`, `negociantCount`).
- Fonctions les plus touchées : `SECRETARIATS` (construit depuis `MINISTRIES`, avec `MINISTRY_UI_BINDINGS`, `ministryUnwiredHtml`), `foreignSummary` (scindé en `foreignOffersPage`…`foreignActivePage`), `projectSheetHtml`, `shop`, `privateInvest`, `households`, `startPrivateSite` et `takeOverPrivate` (passent par `queuePrivateFinance`), `researchWeek`, `modernize` (`startSiteUpgrade`, `autoModernizeSites`), `practiceTechs` (vidée), `techEffects`, `allocatePlaces`, `housingWeek`, `merchantsHtml`, `merchantsWeek`.
- `SAVE_VERSION` 24 → 30 ; nouvelles migrations : `migrateForeignEconomyPopulation`, `migrateCommerceZones`, `ensurePrivateFinanceState`. Une partie sauvegardée avec l'archive porte la version 30.
- Fonctions de page encore présentes mais non rangées dans le menu de l'archive : `constructionDemand`, `residence`, `capitalPolicy`, `countries`, `transit`, `holdingsFriches`, `dirSites`, `dirProjects`, `dirResearch`, `series`, `researchDir`, `govMission`.
- L'archive reste dans `Téléchargements` : c'est la source des nouveautés à reprendre.
