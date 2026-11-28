# V4 : inventaire des variables et structure de la chaîne de décision (proposition, 28 novembre 2026)

Statut : **proposition, aucun code.** Elle part des fiches (`V4_FLUX_FICHES.md`) et des décisions de `V4_FLUX.md`. Le but : une liste sans doublons, où chaque variable a un propriétaire, des lecteurs et un seul mécanisme qui la modifie ; puis l'ordre dans lequel la chaîne de décision s'exécute chaque semaine.

## 1. Principes

- **Trois natures** : variable d'**état** (stock, trésorerie, capacité), de **décision** (prix demandé, débit proposé, programme), de **résultat** (production effective, livraisons, recettes). On ne les mélange pas.
- **Jamais de variable nue** « quantité » ou « capacité » : on dit toujours stock physique, stock engagé, débit mensuel, capacité installée, capacité mobilisable, quantité contractuelle.
- **Mécanismes de modification** (un seul par variable) : *décision*, *production*, *transaction* (appariement à la bourse), *livraison*, *événement extérieur*.
- **Établissement ≠ acteur** : l'acteur est l'entreprise ou l'institution, l'établissement son lieu. Offres, demandes, stocks et capacités se rattachent à l'établissement.
- **Variable dérivée = jamais stockée** si elle se recalcule (voir §6).
- Une information, une page : chaque variable a une seule source dans le code.

## 2. Objets communs

### Établissement
| Variable | Nature | Propriétaire | Lecteurs | Modifiée par |
|---|---|---|---|---|
| `id` | état | acteur | tous | création |
| `owner` (acteur) | état | acteur | tous | cession (hors périmètre) |
| `kind` (exploitation, usine, entrepôt, boutique, chantier, bâtiment public) | état | acteur | tous | création |
| `caseId`, `x`, `y` | état | jeu | tous | création (position réelle à l'étape 3) |
| `district` | état | jeu | tous | découpage des districts |
| `roadAccess` (raccordement) | état | jeu | bourse, transport | construction de route |
| `storageCap` (capacité d'entreposage) | état | acteur | acteur, district | agrandissement |
| `stock[produit]` (stock physique) | état | acteur | acteur | production, livraison, consommation |
| `stockCommitted[produit]` (stock engagé par contrats) | état | acteur | acteur, bourse | transaction, livraison |

### Annonce (demande ou offre)
| Variable | Nature | Propriétaire | Lecteurs | Modifiée par |
|---|---|---|---|---|
| `id`, `side` (demande/offre) | état | bourse | tous | création |
| `actor`, `site` (établissement de disponibilité ou de livraison) | décision | acteur | bourse, acteurs du district | création |
| `good` | décision | acteur | tous | création |
| `flowMonthly` (débit mensuel) | décision | acteur | tous | création |
| `price` (prix demandé ou prix maximal) | décision | acteur | tous | création, renouvellement |
| `commitMonths` (durée d'engagement) | décision | acteur | tous | création |
| `period` (périodicité, **côté demande seulement**) | décision | acteur | tous | création |
| `startDate` (disponibilité ou échéance) | décision | acteur | tous | création |
| `lifeWeeks` (durée de vie de l'annonce), `postedWeek` | décision, état | acteur, bourse | tous | création, expiration |
| `flowResidual` (débit résiduel) | dérivée | bourse | tous | transaction |
| `status` | résultat | bourse | tous | transaction, expiration |

Pas de demande ni d'offre sans prix. Les offres n'ont pas de périodicité.

### Contrat
| Variable | Nature | Propriétaire | Lecteurs | Modifiée par |
|---|---|---|---|---|
| `id`, `scope` (local, interdistrict, international) | résultat | bourse | parties, ministères | transaction |
| `buyer`, `seller`, `siteFrom`, `siteTo` | résultat | bourse | parties | transaction |
| `good`, `flowMonthly`, `unitPrice` (prix du vendeur) | résultat | bourse | parties | transaction, renégociation |
| `transportCost` (payé par le receveur) | résultat | bourse | parties | transaction (distance et route) |
| `months` (la plus courte des deux durées), `period` | résultat | bourse | parties | transaction, prolongation notifiée |
| `delivered`, `paid`, `late` (suivi) | résultat | parties | bourse | livraison, paiement |
| `status` (valide, terminé, défaillant) | résultat | bourse | parties | livraison, échéance |

Pas de quantité minimale garantie sur le marché intérieur. Contrats internationaux : règles actuelles du jeu.

## 3. Variables par acteur

| Acteur | Variables propres (état / décision / résultat) |
|---|---|
| **Population** (par bourg) | état : habitants, unités de consommation, revenu par unité de consommation, épargne ; décision : panier par catégorie (besoin de base, échelon atteint) ; résultat : couverture par catégorie, consommation effective |
| **Commerçants** | état : stock de boutique, trésorerie ; décision : prix de détail, ordre de réapprovisionnement ; résultat : ventes, ruptures, marge |
| **Centrale de ville** | état : réseau de commerçants desservis, charrettes disponibles, stock par produit ; décision : achats (demandes à la bourse), répartition entre commerçants ; résultat : ventes constatées, ruptures, respect du stock obligatoire (1 mois, fixé par le district) |
| **Unité de production** | état : ressource et durée de vie, licence, capacité installée, capacité mobilisable, personnel, trésorerie, stock ; décision : production programmée, offres, demandes d'intrants, développement ; résultat : production effective, livraisons, recettes |
| **Société nationale d'importation** | état : stock, trésorerie ; décision : produits à importer, prix de revente ; résultat : importations livrées |
| **Réserve nationale** | état : stock physique par produit, stock mobilisable ; décision : cible de 6 mois, libérations ; résultat : taux de couverture |
| **Exportation** | état : contrats internationaux, engagements mensuels ; décision : répartition en ordres locaux ; résultat : exports réalisés |
| **Centrale d'achat public** | état : besoins déclarés, stock, charrettes ; décision : demandes à la bourse, répartition ; résultat : besoins non satisfaits |
| **Chantier** | état : budget, calendrier, avancement, stock de chantier ; décision : demandes de matériaux ; résultat : consommation, retards |
| **Bourse de district** | état : annonces actives, contrats enregistrés ; décision : aucune ; résultat : appariements, prix observés (minimum et maximum par produit, couloirs) |

## 4. Territoire et logistique

| Variable | Nature | Propriétaire | Modifiée par |
|---|---|---|---|
| `district` (membres, bourse, frontières) | état | jeu | création, fusion, redécoupage |
| `riverBorder` (cours d'eau à lit de plus de 100 m qui borne un district) | état | moteur géographique | génération de la carte |
| `distance(a, b)` entre deux positions | dérivée | jeu | calcul |
| `roadRatio` (réduction de distance par la route) | état | jeu | construction de route |
| `transportRate` (coût par tonne et par distance) | état | Société nationale de transport | décision |
| `carts` (charrettes) | état | acteur | achat |

## 5. Catégories et échelles (population)

| Variable | Nature | Remarque |
|---|---|---|
| `need[catégorie]` (besoin de base par unité de consommation) | état | 8 catégories |
| `ladder[catégorie]` (échelons : produit, nature, seuil de revenu, prix relatif) | état | nature : nécessité, normal, luxe, affinité |
| `affinity[produit]` | état | poisson ; plus tard selon la distance à la mer |
| `categoryRank` | état | ordre entre catégories |

## 6. Variables dérivées (jamais stockées)

| Dérivée | Calcul |
|---|---|
| volume total d'un contrat | débit mensuel × durée |
| prix rendu chez l'acheteur | prix du vendeur + transport |
| marge de compatibilité | prix maximal de la demande − prix rendu |
| débit résiduel (offre ou demande) | débit initial − débits contractualisés |
| stock obligatoire d'une centrale de ville | demande estimée saisonnalisée × 1 mois |
| stock cible de la réserve | demande nationale estimée × 6 mois |
| durée de vie d'une ressource | ressource ÷ rythme d'exploitation net de la repousse |

## 7. Existant à remplacer ou à relier

- Parts fixes du panier alimentaire (poisson, viande, lait, huile : `HOUSEHOLDS`) et besoin de savon (`HEALTH`) : remplacés par les seuils du moteur de sensibilité.
- Commandes groupées (R12) : remplacées par la centrale de ville et la bourse.
- Négociants : code en pause, inchangé.
- Contrats d'achat en fourniture régulière et contrats entre États : à relier au contrat de la bourse (international).

## 8. Structure de la chaîne de décision

**Chaque semaine** (nouvelle étape à insérer dans la boucle de simulation, avant la production et le transport) :

1. **Boucle de décision de chaque acteur** (voir `V4_FLUX.md`, « Principe central ») : observer, projeter à court, moyen et long terme, fixer les niveaux visés pour ses variables, en déduire les écarts.
2. **Action contractuelle** : pour atteindre leurs niveaux visés, les acteurs postent, renouvellent ou renégocient leurs offres et leurs demandes, et lancent leurs actions internes.
3. **Appariement local** par chaque bourse de district (classement par prix rendu, du prix maximal au prix minimal) ; **validation** des contrats.
4. **Exécution** : livraison selon la périodicité, transport payé par le receveur, paiement, mise à jour des stocks et des comptes.
5. **Résultats** : ventes, ruptures, besoins non satisfaits remontés aux centrales, au district et aux ministères.

**Le week-end** : le **marché interdistrict** reprend les débits résiduels des bourses locales, calcule les transports longs, classe et apparie (contrats de 3 mois pour un déficit, d'un an pour un produit absent du district). Aucun engagement déjà contractualisé n'y est remis en concurrence.

**Chaque mois** : consommation et sensibilité de la population, stocks obligatoires (ville) et cibles (réserve), renouvellement des annonces à échéance, programmes de production et de développement.

**Règle de comptes** : tout paiement a un payeur et un receveur ; l'audit de la monnaie reste exact chaque semaine.

## 9. Code : fichiers envisagés (à signaler à la carte du code lors de l'écriture)

- `data_bourse.js` : gabarits d'annonce et de contrat, constantes (durées de vie, durées de contrat, catégories et échelles de la population).
- `sim_bourse.js` : publication, appariement local, marché interdistrict, suivi des contrats.
- `sim_acteurs` : à ne créer que si les acteurs actuels (`sim_households.js`, `sim_market.js` et les fichiers d'entreprises) ne peuvent pas porter leur propre logique de décision.

Les acteurs existants gardent leur fichier : chacun branche sa décision sur la bourse au lieu de l'agrégat actuel.

## 10. Découpage en lots (à numéroter dans la série R)

1. **Moteur d'acteur commun** : une boucle de projection et de décision générique (niveaux visés, écarts, actions contractuelles), réglée par les données de chaque acteur (variables suivies, horizons), sans moteur codé à la main par acteur.
2. **Bourse sur les cases actuelles** : gabarits, annonces, appariement local, contrats, avec la distance entre cases comme coût de transport provisoire.
3. **Branchement des acteurs** un par un : producteurs, centrale de ville et commerçants, Société nationale (importation, réserve, exportation), centrale d'achat public, chantiers.
4. **Marché interdistrict** et contrats de 3 mois et d'un an.
5. **Moteur de sensibilité de la population**.
6. **Moteur des choix** de placement des bâtiments et des déplacements des habitants.
7. **Carte réelle** : positions, ratio de route, districts bornés par les fleuves.

Chaque lot : migration de la partie sauvegardée (`VERSION`, ligne au journal), section de `REGLES_DU_JEU.md` mise à jour, vérification de l'audit de la monnaie.

## 11. Structure du moteur d'acteur (lot 1) : décisions de l'auteur

Horizons : **court terme = 1 semaine, moyen terme = 6 mois (26 semaines), long terme = 1 an (52 semaines)**. La boucle court terme tourne chaque semaine ; le moyen terme est remis en cause tous les semestres, le long terme tous les ans.

- **Révisions étalées** : chaque acteur révise à une semaine propre (son identifiant modulo 26 ou 52), pour éviter un pic de calcul.
- **Acteur pilote** : l'exploitation forestière (bois brut).
- **Visibilité pour le joueur** : le joueur voit les niveaux visés, les projections et les écarts des **entreprises publiques** (page « Plan de l'acteur »). Il ne voit **pas** ceux des acteurs privés ; le moteur tourne pour eux comme pour les autres, sans page à l'écran.
- **Nouveaux fichiers** (à signaler à `CARTE_DU_CODE.md` à l'écriture) : `data_decision.js` (horizons, profil de décision par type d'acteur : variables suivies, ce qu'il peut voir, leviers) et `sim_decision.js` (la boucle commune : observer, réviser les niveaux visés, calculer l'écart, actionner les leviers).
- **Plan d'un acteur** : `a.plan = { targets, review, hist }` sur l'objet existant (entreprise, société, commerçants, Société nationale), avec un historique plafonné à 52 valeurs par variable.
- **Insertion dans `tick()`** : une étape `actorsDecide` avant `logistics` et `produce`, puis `bourseWeek` (lot suivant). Les leviers ne déplacent aucune monnaie, seule la bourse déclenche des paiements : l'audit de la monnaie reste exact.
- **Migration** : `SAVE_VERSION` monte, une seule fois, avec une ligne au journal ; chaque acteur existant reçoit son plan.
