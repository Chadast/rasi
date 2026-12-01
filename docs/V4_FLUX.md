# V4 : la mise à jour des flux d'informations et de la géographie (cadrage, 28 novembre 2026)

Statut : **conception en cours, aucun code.** Ce document garde ce que l'auteur a décidé ; la conception se fait dans la discussion et seules les décisions validées y sont écrites. Cette mise à jour vient **après la mise à jour en cours (série R) et avant celle du capital** (`V4_CAPITAL.md`). Ses lots suivront la série R.

## But

1. **Des flux d'informations nets** : suivre la chaîne offre → demande → contrat → livraison → paiement, au lieu d'ajouter une variable et des règles autour à chaque problème.
2. **Une géographie réelle** : les calculs passent de la case à la position et à la distance entre deux positions, réduite par le ratio de route. La case reste une unité de visualisation et d'administration.
3. **Un jeu plus visuel** : voir l'administration se construire (une palmeraie, un champ se placent et grandissent sur la carte), sans pose de bâtiment par le joueur, qui reste le magistrat suprême. Pas d'animation de navires, de charrettes ni d'ouvriers (coût en performance).

## Méthode (l'auteur)

Pour chacun des 9 acteurs, dans cet ordre, sans passer à l'étape suivante avant validation :

1. **Besoins** : ce dont l'acteur a besoin pour exister et fonctionner.
2. **Logique de fonctionnement** : comment il décide.
3. **Outils** : ce dont il se sert (offres, demandes, contrats, stocks, transport, comptes).
4. **Variables** : on en déduit toutes les variables nécessaires, et seulement celles-là.

Les 4 étapes donnent une chaîne cohérente d'informations, de choix et d'incitations, puis la refonte d'une bonne partie des fonctions de `data_*.js`. Les variables ajoutées au coup par coup pour boucher un problème sont remplacées par cette chaîne.

## Principe central : la boucle de décision de chaque acteur (l'auteur, 28 novembre)

Le but du processus (flux d'informations, variables, façon dont elles se décident) est que **tous les acteurs décident autour de leurs variables**. Chaque acteur, par exemple une usine, passe **chaque semaine** par la même boucle et agit en conséquence :

1. **Observer** : lire les variables qu'il a le droit de voir (les siennes, celles de la bourse, du marché).
2. **Projeter** : établir ses projections à **court, moyen et long terme** (moteur de projection).
3. **Se fixer un cap** : en déduire le **niveau visé** pour chacune de ses variables (stock, capacité, production, trésorerie, effectifs…).
4. **Décider** (moteur de décision) : comparer les niveaux visés à la situation réelle et en déduire **ce qu'il doit faire sur le plan contractuel** pour atteindre ces niveaux : poster, renouveler ou renégocier des offres et des demandes, et agir en interne (produire, embaucher, investir).
5. **Exécuter**, puis relire les résultats à la boucle suivante.

Une décision est donc : **le niveau fixé pour une variable** et **les engagements contractuels pris pour l'atteindre**. Il y a un moteur de projection et un moteur de décision **dans chaque acteur** ; la bourse n'en a pas, elle apparie seulement.

## Les 10 acteurs (du bas vers le haut)

1. **Population** : dernier consommateur (le marché).
2. **Commerçants** : vendent à la population.
3. **Centrale d'achat de ville** : une ville regroupe plusieurs bourgs d'une case ayant la même centrale (rayon à fixer : 5 ou 10 km). Elle achète vraiment pour les commerçants des bourgs : ce n'est pas un entrepôt. Les commerçants lui envoient leurs ordres d'achat.
4. **Unités de production** : vendent à la bourse du district, et achètent leurs intrants en tant qu'acheteurs (il n'y a pas d'acteur « consommateur industriel » à part : c'est une unité de production en mode acheteur).
5. **Société nationale d'importation** (la Société nationale de distribution, côté importation) : vendeuse à la bourse ; assure l'importation dans le pays.
6. **Réserve nationale** (la Société nationale de distribution, côté réserve stratégique) : stock de 6 mois sur plusieurs produits, entrepôts dédiés. La Société nationale de distribution est ainsi scindée en deux acteurs (5 et 6) ; la « chaîne nationale de distribution » est cette même société, pas un acteur en plus.
7. **Société nationale, rôle d'exportation** : reçoit un contrat d'export, le découpe en ordres locaux sur les bourses de district, trouve preneur et met en place la logistique.
8. **Centrale d'achat public (nationale)** : une seule centrale nationale (pas une par district) ; achète pour tous les bâtiments publics (énergie, outils, aliments…), au lieu d'un achat bâtiment par bâtiment. Elle organise elle-même son réseau logistique et peut y mettre beaucoup de charrettes.
9. **Chantiers de construction** : autonomes ; ils reçoivent leur financement et achètent eux-mêmes.
10. **Bourse de district** : le lieu où se rencontrent offres et demandes ; c'est elle qui fait l'appariement. C'est un acteur à part entière.

La Société nationale de transport reste le transporteur, payé pour chaque livraison.

## Règles de la bourse (décisions de l'auteur)

- Qui a un besoin ou une offre le **poste sur le marché**.
- Les **offres n'ont pas d'obligation de périodicité** ; ce sont les **demandes** qui fixent la périodicité (mensuelle, hebdomadaire, deux fois par mois…).
- **Appariement** : pour une offre, on regarde toutes les demandes, avec le prix **corrigé du transport** ; ordre du prix maximal vers le prix minimal.
- **Le vendeur reçoit toujours son prix.** Le transport s'ajoute et est payé par l'**acheteur** (le receveur de la marchandise), à la Société nationale de transport. Exemple : offre à 55 000 la tonne, transport de 5 000, coût rendu de 60 000 pour l'acheteur.
- **Qui paie le transport** : celui qui reçoit à l'arrivée. Entre deux bâtiments d'un même propriétaire, c'est ce propriétaire. Seul le cas de l'export fait exception : l'**exportateur** paie le transport dans le pays (déduit du prix) ; à partir du port, il ne l'est plus.
- **Pas de demande ni d'offre sans prix** : la bourse n'en accepte pas.
- **Commerçants** : on réutilise le système qui existe déjà, sans le refondre. Les **négociants** sont supprimés pour le moment (ils serviront bien plus tard, avec la mise à jour du capital).
- **Population** : on construit d'abord un moteur de **sensibilité** à certains produits ; la distinction par **revenu** vient après.
- **Rythme** : la bourse de district apparie pendant la semaine ; le **week-end**, un marché **interdistrict** reprend les offres non exécutées et les redistribue hors de leur district.
- **Contrats interdistricts** : pour un produit normalement disponible dans le district mais en déficit, durée de **3 mois**. Pour un produit qui n'existe pas dans le district, contrat de **1 an**.
- Les parties peuvent **renégocier et prolonger** un contrat signé ; elles notifient la prolongation à la bourse du district.
- Cette chaîne **remplace les commandes groupées (R12)**. Les négociants restent à la mise à jour du capital.

## Le district et le bourg

- Le **district** est une unité de gestion qui **place les infrastructures de manière autonome** (le jeu les impose, le joueur ne les pose pas). Il porte la bourse.
- **Frontière naturelle** : un district ne traverse jamais le versant principal d'un cours d'eau dont le lit dépasse **100 m** de largeur (4 cours d'eau majeurs sur la carte : le fleuve du Nord, le fleuve du Col, le fleuve du sud avec son delta, le fleuve du centre-ouest). Les affluents, plus étroits, peuvent être traversés. Cette limite l'emporte sur la règle des 10 km. Seule une **fusion institutionnelle** de 2 ou 3 districts, ou un **redécoupage**, la franchit.
- Règle actuelle des districts (bourg officiel de 1 000 habitants, carré de 2 cases autour de lui, 10 km) : `REGLES_DU_JEU.md`, « Districts ». Elle est à reprendre avec la frontière de cours d'eau.
- Le **bourg** (environ 1 000 habitants) est l'**unité de calcul** : il subit en interne les calculs de long terme (politique, démographie) et de court terme (répartition des habitants entre entreprises et services). À l'intérieur, les habitants sont distribués par position, et les changements de classe sociale et de revenu s'y font.

## Géographie réelle : ce que cela impose

Il faut concevoir, **avant** le moteur de coûts de transport, le **moteur des choix** :

- où le jeu pose chaque bâtiment, selon quels rapports de distance (aux autres bâtiments, aux routes, à l'eau, aux gisements, aux habitants) ;
- l'**emprise** (assiette) et la direction artistique des bâtiments ;
- comment les habitants se déplacent ;
- le **ratio de route** (réduction de distance), qui devient une valeur capitale ;
- le district, à modéliser en détail.

Source de la carte : le moteur de `rasi_geo_moteur.zip` (archive de l'auteur, Python, graine 1860, 100 × 100 km, pixels de 250 m, cases de 5 km ; relief, hydrographie et cours d'eau avec delta à 3 bras, géologie, ports, marais salants, forêts, espèces). Il produit `rasi_fields.npz` et `rasi_geodata.json` ; son étape d'hydrographie donne les versants. Il n'est pas encore dans le projet.

## Idées de l'auteur pour la géographie (1er décembre 2026), à concevoir

- **Le passage du jeu en 2D vers la 3D** (ou une vue isométrique, à trancher au début de la géographie) : un énorme travail graphique, surtout sur les bâtiments (agrandissements, paliers, nouvelles techniques). Bâtiments par modules (proposition de la session maîtresse : une unité dessinée, qu'une règle de disposition répète ; un palier change les pièces de l'unité).
- **Deux axes** : le palier (ce qu'est une unité) et l'agrandissement (combien d'unités, ou quelle surface).
- **Croissance par surface** : surtout les champs, des parcelles qui s'étendent. La forêt et la palmeraie sont des bâtiments techniques (et on ne plante pas encore de palmeraie). Les entrepôts et le port s'étendent aussi par surface. **Par unités** : les ateliers, les marchés. Le reste au cas par cas.
- **Pas de place réservée pour tous les niveaux** : ne pas bloquer l'espace de 10 niveaux pour un seul bâtiment. À l'achat, l'équivalent de 5 places, que l'on peut acheter ; qui croît vite achète plus d'espace ; au pire, il achète un voisin et restructure pour atteindre le niveau maximal (c'est l'idée de la restructuration).
- **Zones industrielles** (prévues depuis le début, jamais faites) : un espace de 5 hectares, extensible par le district qui le contrôle. Dedans : des infrastructures de stockage, des zones par métier (par exemple la zone des ateliers de coupe de bois, avec la superficie dédiée à ce métier), des voies. À noter : la carte du moteur géographique a des pixels de 250 m (6,25 hectares) ; une zone de 5 hectares tient dans un pixel.
- **Après le capital** : les nouvelles chaînes de produits.

## Travail de la semaine du 28 novembre (discussions de l'auteur avec ChatGPT)

Seules les décisions que l'auteur a écrites lui-même sont retenues ici ; le reste de ces discussions (blocs du framework proposés par ChatGPT, inventaire de variables) est du matériau de travail, à valider.

**Méthode de l'auteur** : framework de chaque acteur d'abord, puis inventaire transversal des variables (sans doublons : variable d'état, de décision ou de résultat ; propriétaire, lecteurs, mécanisme qui la modifie), relations entre acteurs, règles, cas concrets, et enfin le code.

**Le producteur (exemple : exploitation forestière)**
- Entreprise privée, secteur bois, établissement « exploitation forestière », case F17 (puis position X/Y et raccordement au réseau routier à la mise à jour de l'espace).
- Ressource : une quantité de bois avec une durée de vie en années au rythme actuel de coupe et de repousse. Licence à vie, non transférable.
- Capacité de référence : 60 t par mois pour 8 travailleurs. Capacité mobilisable : ce que permettent le personnel disponible et les approvisionnements activables. Programme de production : ce qu'impose le planning des contrats de vente.
- Information : les capacités **installées** des concurrents et des clients industriels sont connues, pas leurs capacités **effectives**. Un producteur peut donc étendre ses capacités par anticipation, avant que la demande industrielle effective ne monte.

**La centrale d'achat de ville**
- Entité publique ; elle voit les ventes et les ruptures de ses commerçants, et remonte l'information au district et au ministère du Commerce.
- Les commerçants reçoivent leurs marchandises **clés en main** (pas de logistique ni de stock modélisés chez eux).
- Capacités : seulement l'entreposage et la distribution (capacité de réception et de manutention : non). La capacité de distribution dépend **uniquement des moyens de transport** (charrettes des navettes hebdomadaires dépôt-magasins), pas de l'entrepôt.
- Obligation légale d'**un mois de stock**, fixée par le **district** (pas par la centrale), calculée sur la demande estimée et saisonnalisée, qui tient compte des ruptures constatées.

**Le contrat et la bourse**
- Tout contrat est **validé à la bourse** : une seule boucle de validation (local, interdistrict, international). La bourse ne vérifie rien : la **solvabilité** de l'acheteur relève de **son** protocole de décision.
- **Pas de quantité minimale garantie** sur le marché intérieur (le seuil de 80 % reste propre aux contrats internationaux).
- Le gabarit à définir est celui d'une **demande** et d'une **offre**, qui alimentent la bourse.
- Une offre est rattachée à un **établissement de disponibilité**, jamais au siège de l'entreprise. Une entreprise de deux sites (F17, F18) publie deux offres, sauf si elle a un **entrepôt de groupage** où elle regroupe vraiment sa production. L'identité du vendeur et la localisation de l'offre sont deux informations distinctes.
- Les calculs courants se font dans la bourse du district pendant la semaine ; les calculs les plus lourds (transport sur de longues distances, classements interdistricts) sont relégués au **marché interdistrict** du week-end, qui ne reçoit que les débits résiduels : un engagement déjà contractualisé n'y est jamais remis en concurrence.

## La population : moteur de sensibilité (décisions de l'auteur)

Première version : **un seul ménage type**, sans distinction par revenu (elle vient après). Les 8 catégories sont toujours représentées, quel que soit le revenu. Pas d'expulsion : un ménage qui ne peut plus payer redescend l'échelle de remplissage.

**Quatre natures de produit** : première nécessité ; normal compressible ; de classe (luxe) ; **d'affinité** (un produit normal un peu plus cher, mais incompressible : une famille côtière se rue sur le poisson dès qu'il est disponible). À terme, l'affinité pour le poisson dépend de la distance à la mer : plus on est près de la mer, plus le besoin est fort.

**Pour chaque catégorie** : une quantité de base nécessaire, une échelle de remplissage du moyen le plus pauvre au plus riche, et pour chaque produit un seuil d'entrée qui dépend du **revenu par unité de consommation** et du **prix relatif** du produit.

**Ordre entre catégories** : alimentaire solide, alimentaire liquide, logement, énergie, vêtement et santé-hygiène (au même rang), transport, biens d'équipement ; l'épargne est le reste. **Deux passes** : (1) le besoin de base de chaque catégorie est rempli dans cet ordre avec le moyen le moins cher ; (2) le revenu restant monte les échelons, départagé par les prix relatifs. Une catégorie ne prend donc le pas que sur la base des autres, jamais sur leurs échelons supérieurs.

**Correspondance avec les biens du jeu** (`GOODS`, `data_production.js`) :

| Catégorie | Base | Normal | Luxe | Affinité |
|---|---|---|---|---|
| Alimentaire solide | Vivres | Huile de palme | Viande de bœuf | Poisson (côte) |
| Alimentaire liquide | Eau | Lait | | |
| Logement | Terre (auto-construction) | Briques | Planches | |
| Énergie | Bois brut | Charbon de bois | | |
| Vêtement | Peaux de bête | Biens de consommation | | |
| Santé et hygiène | Savon | | | |
| Transport | Marche | Charrettes à bœufs | | |
| Biens d'équipement (mobilier compris) | Planches (on fait son meuble) et outils | Biens de consommation | | |

Le jeu actuel fixe des parts de panier (poisson, viande, lait, huile dans `HOUSEHOLDS` ; savon dans `HEALTH`) : ce moteur les remplace par des seuils.

## Ordre de travail proposé

1. **Les 9 acteurs** : besoins, logique, outils, variables (la méthode ci-dessus), sur les cases actuelles, avec la distance entre cases comme coût de transport provisoire.
2. **Le moteur des choix** : placement des bâtiments, déplacement des habitants, rôle du district.
3. **La carte réelle** : positions, ratio de route, emprise des bâtiments, visualisation de l'administration qui se construit.

## Parties antérieures

Les districts créés ont aujourd'hui un contour de 10 km. Le passage aux versants demandera une migration (`VERSION` dans `sim_save.js`, une seule fois, avec une ligne au journal).
