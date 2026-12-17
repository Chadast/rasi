# Rasi V4 : demande des ménages par étages

Dec 13, 2026 · @kpiki ninkada harey charles

Chaque foyer remplit d'abord un minimum vital, puis monte des étages quand son revenu réel monte. C'est le moteur de sensibilité décidé le 22 novembre (`docs/V4_FLUX.md`), étendu tout de suite au revenu et au lieu, avec une fiche pour chacun des biens de la liste du 23 et 24 novembre. Rien n'est codé.

## Le principe : un panier à étages

1. **Le foyer type.** Un par tranche de revenu et par lieu (bourg ou case). Le poste donne le salaire (N 100, Q 160, T 250, D 400 par mois), la famille donne les unités de consommation (2,8 pour un actif, sa femme et deux enfants ; 1 pour un contractuel seul), le lieu donne la bande (côte, plaine, plateau).
2. **La tranche se lit sur le revenu réel par unité de consommation** : revenu net d'impôt divisé par le coût du panier de base au prix du jour. Quand les vivres baissent, une famille N monte d'elle-même vers la tranche II, sans hausse de salaire.
3. **Passe 1, le minimum vital** : vivres, sel, savon, eau, bois de chauffe, deux tenues, l'entretien du logement, et le poisson sur la côte (bien d'affinité). Acheté au moyen le moins cher, dans l'ordre des catégories du 22 novembre.
4. **Passe 2, les étages** : le reste du revenu monte les étages de chaque catégorie. Les quantités de la section des paniers sont des points d'ancrage ; entre deux tranches, le moteur interpole sur le revenu réel.
5. **Substitutions** : seulement dans une même famille de biens, selon le prix relatif (environ 10 % de la quantité bascule vers le substitut pour 10 % d'écart de prix). Un bien d'affinité garde un plancher : sur la côte, 70 % du poisson de l'ancrage ne bascule jamais. On ne remplace jamais les vivres par de la viande.
6. **Ce qui reste est épargné.**

| Tranche | Revenu net par UC et par mois | Qui, au départ |
| --- | --- | --- |
| I | moins de 40 | famille N (32), indépendant |
| II | 40 à 65 | famille Q (51) |
| III | 65 à 105 | famille T (80), contractuel seul (76) |
| IV | 105 et plus | famille D (129), propriétaires |

Les revenus nets comptent l'impôt de 10 % et, pour le contractuel, les 30 % qu'il envoie au pays.

Les quatre natures du 22 novembre deviennent les étages : **vital** (première nécessité), **courant** (normal compressible), **confort** (classe), **affinité** (incompressible là où le lieu le veut). En économie, c'est le système de dépenses à minimum vital (Stone-Geary), où la quantité d'un bien i vaut son minimum plus une part du revenu restant :

```latex
q_i = \gamma_i + \frac{\beta_i}{p_i}\Big(y - \sum_j p_j \gamma_j\Big)
```

## Ce que fait le code aujourd'hui

Le code donne à tout le monde le même panier, riche ou pauvre, côte ou plateau (`data_population.js`, `sim_households.js`, dépôt lu le 13 décembre 2026). Chaque unité de consommation veut 200 kg de nourriture par an, découpés en parts fixes ; le reste du revenu se partage en logement 30 %, énergie 20 %, biens 35 %, épargne 15 %.

| Bien | Règle du code | Par habitant et par an |
| --- | --- | --- |
| Vivres | le reste des 200 kg (69 %) | 97 kg |
| Poisson | 12 % du besoin | 16,8 kg |
| Viande | 5 % du besoin | 7 kg |
| Lait | 10 % du besoin, 1 L = 0,2 kg de vivres | 70 L |
| Huile de palme | 4 % du besoin | 5,6 kg |
| Savon | 0,15 kg par habitant et par mois | 1,8 kg |
| Biens de consommation | ce qui reste des 35 % après le savon | sans quantité fixe |

Le moteur de sensibilité du 22 novembre (catégories, natures, deux passes) est décidé dans `docs/V4_FLUX.md` mais pas codé. Sa première version prévoyait un seul ménage type ; ce document passe directement aux tranches de revenu, comme tu le demandes.

## Fiches de demande des biens

Chaque bien de la liste du 23 et 24 novembre a sa fiche : sa catégorie, son étage, sa réaction au revenu, son biais de lieu et ses substituts. Le bien générique « biens de consommation » disparaît, éclaté comme décidé le 23 novembre. Les produits d'export seul (fruits, gomme arabique) et les biens industriels (huile de palmiste, caoutchouc, papier, acier, moteurs) n'ont pas de fiche ménage.

### Alimentaire

| Bien | Dans le jeu | Étage | Quand le revenu monte | Lieu | Substituts |
| --- | --- | --- | --- | --- | --- |
| Vivres | oui | vital | baisse un peu (150 à 128 kg/UC) | partout | aucun |
| Huile de palme | oui | vital, liée aux vivres | monte peu | partout | aucun au détail |
| Poisson frais | oui | affinité | monte peu (22 à 30 kg/UC) | côte fort ; intérieur 30 % de la côte | viande, poisson salé |
| Poisson salé ou séché | prévu (saline, conserverie) | courant à l'intérieur, confort sur la côte | monte peu | intérieur surtout (+3 kg/UC) | poisson frais |
| Viande de bœuf | oui | confort | monte fort (4 à 20 kg/UC) | intérieur +2 kg/UC (pays d'élevage) | poisson, produits laitiers |
| Lait | oui | confort | presque rien en I, monte ensuite | partout | produits laitiers |
| Produits laitiers | prévu (laiterie) | confort | seulement III et IV | partout | lait, viande |
| Sel | prévu | vital | fixe | partout | aucun |
| Sucre | prévu | confort | monte fort | partout | aucun |

Poisson, viande, lait et produits laitiers forment un seul groupe, les protéines animales. Sur la côte, le groupe grossit moins vite qu'ailleurs quand le revenu monte, parce que le poisson y reste surreprésenté : 26 kg/UC en I et 50 en IV, contre 14 et 37 à l'intérieur.

### Boissons et stimulants

| Bien | Dans le jeu | Étage | Quand le revenu monte | Lieu | Substituts |
| --- | --- | --- | --- | --- | --- |
| Eau | oui (puits) | vital | fixe | partout ; service des districts plus tard | aucun |
| Vin de palme | prévu | courant | monte, puis baisse en IV | côte et plaine ; intérieur 60 % | bière |
| Bière | prévu | courant | monte | bourgs et capitale | vin de palme |
| Rhum | prévu | confort | monte | partout | spiritueux importés |
| Spiritueux importés | import | confort | surtout IV | capitale | rhum |
| Cola | prévu | courant | monte peu | partout | aucun |
| Tabac | prévu | courant | monte | partout | aucun |
| Café | prévu | confort | III et IV | partout | aucun |

### Hygiène, santé, habillement, énergie

| Bien | Dans le jeu | Étage | Quand le revenu monte | Lieu | Substituts |
| --- | --- | --- | --- | --- | --- |
| Savon | oui | vital | monte peu | partout | aucun |
| Médicaments (quinine, analgésiques, antibiotiques) | prévu, une génération à la fois | courant | monte | là où il y a un dispensaire | la génération suivante remplace la précédente |
| Vêtements de cotonnade | prévu (textile) | vital, deux tenues par UC | monte | partout | aucun |
| Cuir (chaussures, sacs) | prévu (confection) | confort | monte | partout | aucun |
| Étoffes fines importées | import | confort | surtout IV | capitale | cotonnade |
| Bois de chauffe | oui | vital | baisse | partout | charbon de bois |
| Charbon de bois | oui | confort | monte | bourgs et capitale | bois de chauffe |

### Logement, équipement, services

| Bien | Dans le jeu | Étage | Quand le revenu monte | Lieu | Substituts |
| --- | --- | --- | --- | --- | --- |
| Logement | oui (bois, briques) | vital | monte l'échelle bois, briques, tôle, ciment, béton | briques en ville seulement | chaque matériau remplace le précédent |
| Poterie | prévu | vital | monte peu | partout | aucun |
| Mobilier simple | prévu (meubles) | courant, bien durable | parc par ménage | partout | planches (on fait son meuble) |
| Mobilier fin importé | import | confort | surtout IV | capitale | mobilier simple |
| Équipement du foyer | prévu | confort, bien durable | dès III | bourgs et capitale | aucun |
| Poste récepteur | prévu, plus tard | confort, bien durable | IV d'abord | là où il y a un émetteur | aucun |
| Vélo | prévu, plus tard | courant, bien durable | dès III | districts à mobilité douce | automobile, marche |
| Automobile | prévu, plus tard | confort, bien durable | IV seulement | districts tout-automobile | vélo |
| Services urbains | prévu | courant | 3 % du revenu en I, 12 % en IV | bourgs et capitale | aucun |

Les biens durables se comptent en parc par ménage, qui se diffuse en courbe en S, les tranches hautes d'abord (décidé le 23 novembre). La demande d'une année est le renouvellement du parc plus les nouveaux équipés.

## Paniers chiffrés par tranche de revenu

Avec les salaires actuels et des vivres au prix de départ retenu (100 le sac), une famille N couvre son minimum vital, son poisson et un peu de viande, et garde 15 % de son revenu. Au prix d'aujourd'hui (parité d'import, 134 le sac), il ne lui reste que 1 %.

### Points d'ancrage, ménage côtier

Quantités par unité de consommation et par an. Pour une personne, multiplier par 0,7. Les prix des biens déjà dans le jeu sont ceux du code ; les autres sont mes propositions, à caler quand chaque chaîne sera conçue.

| Bien | Unité | Prix | I | II | III | IV |
| --- | --- | --- | --- | --- | --- | --- |
| Vivres | kg | 1 (départ) | 150 | 145 | 138 | 128 |
| Poisson frais | kg | 2 | 22 | 25 | 28 | 30 |
| Poisson salé ou séché | kg | 6 | 0 | 0,5 | 1 | 1 |
| Viande de bœuf | kg | 3,5 | 4 | 8 | 13 | 20 |
| Lait | L | 0,35 | 1 | 5 | 12 | 30 |
| Produits laitiers | kg | 4 | 0 | 0 | 0,5 | 1,5 |
| Huile de palme | kg | 1,7 | 7 | 8,5 | 10 | 11 |
| Sel | kg | 0,8 | 3 | 3 | 3,5 | 3,5 |
| Sucre | kg | 3 | 0,5 | 2 | 5 | 10 |
| Vin de palme | L | 0,2 | 15 | 25 | 30 | 20 |
| Bière | L | 0,4 | 0 | 5 | 15 | 25 |
| Rhum | L | 2 | 0 | 0,5 | 1,5 | 2 |
| Spiritueux importés | L | 5 | 0 | 0 | 0,3 | 2 |
| Cola | kg | 1,5 | 1 | 1,5 | 2 | 2 |
| Tabac | kg | 3 | 0,5 | 1 | 1,5 | 2 |
| Café | kg | 3 | 0 | 0,2 | 1 | 2,5 |
| Savon | kg | 0,6 | 2,5 | 2,8 | 3,2 | 3,6 |
| Médicaments | cures | 2 | 0,1 | 0,3 | 0,6 | 1 |
| Vêtements de cotonnade | tenues | 6 | 2 | 3 | 4 | 5 |
| Cuir | pièces | 10 | 0 | 0,3 | 0,7 | 1,2 |
| Étoffes fines importées | pièces | 25 | 0 | 0 | 0,2 | 0,8 |
| Bois de chauffe | t | 8 | 0,43 | 0,35 | 0,25 | 0,15 |
| Charbon de bois | t | 150 | 0 | 0,02 | 0,05 | 0,09 |
| Poterie | pièces | 0,5 | 1 | 1,5 | 2 | 2 |

À l'intérieur : poisson frais à 30 % de la côte, poisson salé +3 kg, viande +2 kg, vin de palme à 60 %.

### Budget d'un ménage de quatre personnes, par mois

Vivres à 100 le sac, marge des commerçants de 8 % comprise. Logement, équipement durable et services sont des montants par ménage.

| Poste | I (N) | II (Q) | III (T) | IV (D) |
| --- | --- | --- | --- | --- |
| Revenu net | 90 | 144 | 225 | 360 |
| Alimentaire | 56,5 (63 %) | 63,2 (44 %) | 72,2 (32 %) | 83,7 (23 %) |
| Boissons et stimulants | 1,6 | 3,5 | 6,8 | 11,3 |
| Hygiène et santé | 0,4 | 0,6 | 0,8 | 1 |
| Habillement | 3 | 5,3 | 9,1 | 15,6 |
| Énergie | 0,9 | 1,5 | 2,4 | 3,7 |
| Logement | 10 | 20 | 40 | 70 |
| Équipement du foyer | 1,1 | 4,2 | 12,3 | 30,3 |
| Services urbains | 2,7 | 7,2 | 18 | 43,2 |
| Reste (épargne) | 13,9 (15 %) | 38,6 (27 %) | 63,5 (28 %) | 101,3 (28 %) |

| Prix du sac de vivres | Part de l'alimentaire en I | Reste en I | Reste en II |
| --- | --- | --- | --- |
| 134 (parité d'import, aujourd'hui) | 77 % | 1 % | 18 % |
| 100 (départ retenu) | 63 % | 15 % | 27 % |
| 40 (fin de transition) | 38 % | 41 % | 42 % |

### Ce que chaque tranche peut s'offrir

- **Tranche I, la grande majorité au départ :** le minimum vital, le poisson sur la côte, environ 1 kg de viande par mois pour la famille. Ses 14 de reste paient un étage à la fois : par exemple 4 kg de viande, ou 40 L de lait, ou deux tenues. Au prix d'aujourd'hui, la moindre hausse la fait passer sous son minimum vital.
- **Tranche II :** viande chaque semaine, un peu de lait, de la bière, du sucre, un loyer en briques. Le prix des vivres pèse encore beaucoup sur elle.
- **Tranche III, dont les contractuels seuls :** viande, bière et tabac en vrai volume, café, charbon de bois, premier mobilier. Les contractuels, hommes seuls à 76 par UC, sont un marché de la viande et de la boisson à eux seuls.
- **Tranche IV :** tout le panier, les biens importés, beaucoup de services et de biens durables. Elle épargne plus d'un quart de son revenu, ce qui nourrit la réserve privée et le crédit du volet capital.
- **Chômeurs et indépendants :** le chômeur vit sur son épargne et reste en passe 1. L'indépendant mange sa récolte et n'a que peu d'argent pour le reste.

Quand les vivres passent de 100 à 40, la famille N libère 36 par mois sans hausse de salaire. Elle monte alors d'elle-même vers le panier de la tranche II : c'est par là que la productivité du reste de l'économie se transforme en bien-être.

## Consommation et capacité à installer pour 30 000 habitants

Le lait est le seul bien dont la demande s'effondre (70 L par habitant aujourd'hui, 2 à 4 L proposés) ; la viande baisse aussi, les autres bougent peu. Deux populations sont comparées : **début** (80 % en tranche I, 12 % en II, 5 % en III, 3 % en IV) et **enrichie** (50, 30, 12 et 8 %). Les deux comptent 70 % d'habitants sur la côte.

### Biens déjà dans le jeu

| Bien | Code actuel, par hab. et par an | Proposé début | Proposé enrichi | Total début, 30 000 hab. |
| --- | --- | --- | --- | --- |
| Vivres | 97 kg | 104 kg | 102 kg | 3 110 t |
| Poisson frais | 16,8 kg | 12,7 kg | 13,4 kg | 380 t |
| Viande | 7 kg | 4,2 kg | 5,7 kg | 126 t |
| Lait | 70 L | 2 L | 4,1 L | 61 000 L (1 200 L par semaine) |
| Huile de palme | 5,6 kg | 5,2 kg | 5,7 kg | 156 t |
| Savon | 1,8 kg | 1,8 kg | 1,9 kg | 55 t |
| Bois de chauffe | 0,3 t | 0,28 t | 0,25 t | 8 500 t |

### Biens prévus, total début pour 30 000 habitants

| Bien | Par an |
| --- | --- |
| Poisson salé ou séché | 22 t (66 t de poisson frais) |
| Produits laitiers | 1,5 t |
| Sel | 64 t, plus la salaison |
| Sucre | 25 t |
| Vin de palme | 316 000 L |
| Bière | 44 000 L |
| Rhum | 4 100 L |
| Spiritueux importés | 1 600 L |
| Cola | 24 t |
| Tabac | 14 t |
| Café | 3 t |
| Médicaments | 3 700 cures |
| Vêtements de cotonnade | 48 500 tenues |
| Cuir | 2 200 pièces |
| Étoffes fines importées | 700 pièces |
| Charbon de bois (ménages) | 160 t |
| Poterie | 24 000 pièces |

Avec la population enrichie, le sucre, la bière, le rhum, le café et le cuir font à peu près fois 2 à 2,5 ; le reste bouge de moins de 20 %.

### Ce qu'il faut installer, aux rendements du code

| Chaîne | Besoin pour 30 000 habitants (début) |
| --- | --- |
| Pêche | 446 t de poisson frais, soit environ 330 pêcheurs (373 avec la demande actuelle) |
| Abattoir | 970 têtes par an, soit environ 14 ouvriers |
| Cheptel | environ 6 500 têtes pour abattre 15 % par an sans l'entamer, soit 43 ranchs au niveau 1, plus les bœufs de trait |
| Huilerie | 189 t d'huile (savon compris), soit environ 11 ouvriers et 1 260 t de noix |
| Savonnerie | 55 t, soit environ 12 ouvriers à 1,2 t par mois pour 3 |
| Vivres | 3 110 t pour les ménages, plus 780 t pour nourrir 6 500 têtes |

### Le lait : un sous-produit du cheptel

Ton calcul tient : avec la demande actuelle, 30 000 habitants veulent 2,1 millions de litres par an, soit environ 40 000 L par semaine. C'est la demande qui a fait installer cette capacité.

Avec les fiches, la demande tombe à 1 200 L par semaine au début, 2 900 avec la population enrichie. Mais le cheptel qu'il faut pour la viande, 6 500 têtes, donnerait à 36 L par tête environ 54 000 L par semaine : 45 fois la demande.

Le surplus de lait ne vient donc pas des ranchs en trop, mais de la règle qui fait produire du lait à chaque tête. Sans changement, la baisse de la demande ne suffit pas : le ranch se développe pour la viande et les bœufs, et son lait se perd. Les 36 L par tête et par mois sont aussi élevés pour des bovins tropicaux de 1860, qui donnent plutôt de 8 à 15 L par tête du troupeau, une fois le veau nourri.

## Niveau de vie : l'indice qui fait monter les foyers

Les quatre tranches deviennent des points sur une seule échelle continue, le niveau de vie, de 1 à 10. Il se calcule sur le coût du panier au prix du jour, logement compris, donc il monte quand les vivres baissent, sans hausse de salaire. Le foyer ne saute pas d'un niveau à l'autre : son niveau réel suit son niveau visé, lentement.

| Niveau | Nom | Repère | Logement |
| --- | --- | --- | --- |
| moins de 1 | Faim | ne paie pas le panier vital | précaire |
| 1 à 2 | Survie | panier vital au niveau 1 | terre et paille, auto-construction |
| 2 à 4 | Modeste | tranche I au niveau 2 | bois |
| 4 à 6 | Confortable | tranche II au niveau 4 | briques |
| 6 à 8 | Aisé | tranche III au niveau 6 | briques et tôle |
| 8 à 10 | Riche | tranche IV au niveau 8 | ciment |

### La procédure, chaque mois

1. **Coût de chaque niveau.** Le moteur prend le panier d'ancrage de chaque repère (panier vital au niveau 1, tranches I à IV aux niveaux 2, 4, 6 et 8 ; le niveau 10 prolonge la pente entre 6 et 8) et le chiffre au prix du jour, logement et services compris. Entre deux repères, le coût s'interpole sur l'échelle des logarithmes.
2. **Niveau visé.** C'est le niveau le plus haut dont le coût tient dans 90 % du revenu net par unité de consommation (10 % d'épargne de précaution).
3. **Niveau réel.** Il monte vers le niveau visé d'au plus 0,1 par mois. Quand le visé passe dessous, le foyer puise d'abord dans son épargne pour tenir son niveau ; une fois l'épargne vide, il descend d'au plus 0,2 par mois.
4. **Consommation.** Le foyer achète le panier de son niveau réel, interpolé entre les repères. Tant que le réel est sous le visé, la différence va à l'épargne.
5. **Logement.** Il change seulement après 12 mois passés au-dessus du seuil de la bande suivante, et quand une place peut se bâtir. Le loyer et l'entretien entrent dans le coût du niveau : des briques moins chères font monter l'indice comme des vivres moins chères.

### Ce que ça donne avec les salaires actuels

| Foyer | Vivres à 134 | Vivres à 100 | Vivres à 40 |
| --- | --- | --- | --- |
| Famille N | 1,5 (survie) | 2,4 (modeste) | 3,9 (presque confortable) |
| Famille Q | 4,5 | 5,0 | 5,7 |
| Famille T | 6,7 | 7,0 | 7,4 |
| Famille D | 8,8 | 9,0 | 9,1 |
| Contractuel seul | 6,4 | 6,7 | 7,1 |

La baisse des vivres fait surtout monter les familles N : de 2,4 à 3,9, alors qu'une famille D gagne à peine un dixième de niveau. Une famille N met environ 15 mois à monter de 2,4 à 3,9, au rythme de 0,1 par mois : les producteurs voient une demande qui monte en pente, pas en marche d'escalier.

### Comment un produit entre

- **Par le niveau :** chaque produit a un niveau d'entrée (le premier niveau où sa quantité d'ancrage n'est pas nulle) et monte jusqu'à sa quantité pleine sur les repères suivants. Le lait entre vers le niveau 1,5, la bière vers 2,4, le café vers 3,2, les spiritueux importés vers 4,8.
- **Par la disponibilité :** un produit absent du marché ne se consomme pas. Son budget va d'abord à ses substituts du même groupe, sinon à l'épargne, et compte comme demande non servie (le signal des investisseurs).
- **Par l'habitude :** quand un produit apparaît sur un marché, sa demande monte de 0 à 100 % en 12 mois. Une brasserie qui ouvre ne voit pas toute la demande de bière la première semaine.
- **Les biens durables** suivent leur parc par ménage en courbe en S sur les niveaux, les plus riches d'abord.

### Ce que voit le joueur

Le niveau de vie moyen par groupe, par district et par bourg ; l'écart entre niveau visé et niveau réel (ce que la population attend) ; un indice du coût du niveau de vie, qui remplace le panier fixe de l'indice des prix actuel. Une baisse du niveau réel sur un an pourrait aussi nourrir le mécontentement, à côté du chômage, de la faim et de l'habitat précaire.

## PIB des pays : de la population à la capacité productive

Chaque pays voisin se construit par le bas, comme Rasi, au lieu de la règle de trois actuelle (population × PIB par habitant de 1860 × indice de productivité, réparti par poids fixes). Le PIB sort de ce que la population peut payer et de ce que ses secteurs savent produire.

1. **Population.** Population de 1860, croissance de 1,2 % par an. Actifs : 30 % de la population, 50 % à Visiwani, terre de rente où l'on vient travailler sans forcément être citoyen. Ces travailleurs venus seuls renvoient un quart de leur salaire chez eux, soit 10 % du revenu du pays, que les exportations doivent payer.
2. **Distribution du niveau de vie.** Le salaire N espéré du pays fixe le revenu de base. Le mélange N/Q/T/D dépend du niveau technique moyen : de 82/11/5/2 % (bas) à 55/27/12/6 % (avancé), aux rapports de salaire 1 / 1,6 / 2,5 / 4. Chaque groupe s'étale en loi lognormale (écart 0,35). Chaque foyer est placé sur l'échelle de 1 à 10 avec le prix des vivres du pays.
3. **Demande.** Chaque bande achète son panier : vivres (plus 1,2 sac par bœuf et par an), poisson, viande, lait, huile, savon, bois de feu, charbon, biens de consommation et durables, briques payées par l'épargne. Le reste du budget va aux biens et services locaux. Pays sans côte : poisson frais × 0,3, plus de poisson salé et de viande.
4. **Capacité productive.** Production = besoin × (1 − part importée du profil) + exportations. Les exportations sont fixées pour que leur valeur paie les importations, moins la part payée par les services exportés (Bahari 40 %, Miji 20 %, Irin 10 %). Les intrants suivent la chaîne : outils selon le niveau technique et l'usure, fer, charbon, minerai, bois, huile pour le savon.
5. **Main-d'œuvre.** Travailleurs nécessaires = production ÷ rendement par travailleur au palier du secteur, plus les services locaux, la construction, l'État et les services exportés. On compare à la population active : sous 100 %, il y a du sous-emploi ; au-dessus, il manque des bras.
6. **PIB.** Somme des valeurs ajoutées : biens, lait, services locaux, construction, impôts (10 %) et services exportés.

### Paramètres

**Salaire N espéré en 1860** (Rasi = 100), qui monte chaque année au rythme de croissance de productivité du pays : Bahari 150, Irin 135, Miji 105, Visiwani 100, Agba 85, Aarin 85.

**Niveau technique par secteur**, tiré du profil de productivité de chaque pays : bas = palier 2, moyen = palier 5, avancé = palier 8. Il gagne chaque année croissance de productivité × 10 paliers, plafonné à 10. Le prix des vivres suit l'arbre de la ferme : 100 au palier 1, 66,5 au palier 5, 40 au palier 10.

**Aarin** a l'agriculture au niveau moyen et non bas : c'est sa signature. Les vivres sont sa première exportation, devant les bœufs et le bois, et ses bêtes mangent une part du grain. Le détail est dans sa fiche d'hypothèses.

| Bien | Unité | Prix | Rendement par travailleur et par mois, palier 1 | Multiplié au palier 10 | Part des intrants, palier 1 → 10 |
| --- | --- | --- | --- | --- | --- |
| Vivres | sac | 100 | 1,19 | × 9,8 | 9 % → 34 % |
| Bœufs | tête | 380 | 0,5 | × 2 | 20 % → 30 % |
| Poisson | kg | 2 | 112 | × 3,3 | 5 % → 20 % |
| Huile de palme | t | 1 800 | 0,1 | × 6 | 10 % → 20 % |
| Bois brut | t | 12 | 9 | × 4,4 | 5 % → 30 % |
| Charbon de bois | t | 206 | 0,94 | × 1,9 | 55 % → 60 % |
| Minerai, charbon minéral | t | 40 | 3 | × 2,5 | 10 % → 35 % |
| Fer | t | 2 060 | 0,25 | × 2,4 | 70 % → 75 % |
| Outils | caisse | 45 | 7 | × 3 | 45 % → 55 % |
| Savon | t | 1 620 | 0,4 | × 6,7 | 70 % → 75 % |
| Briques | millier | 110 | 4 | × 2,7 | 60 % → 65 % |
| Biens de consommation | caisse | 20 | 8 | × 3 | 40 % → 50 % |

Les rendements et les multiplicateurs viennent de l'économie unitaire validée le 13 décembre ; les parts d'outils en fin d'arbre restent à 30, 20 et 10 %.

Mise à jour du 14 décembre pour l'huile : la chaîne suit maintenant l'arbre de la palmeraie du jeu (0,075 t d'huile par travailleur et par mois au palier 1, × 2,85 au palier 10, capital de 10 % à 37 %). Son prix est le coût de la chaîne au salaire du pays, plus 10 %, et le savon suit à 0,9 fois l'huile.

### Refonte du 14 décembre : ration, fermes, salaires

Les tableaux de « Ce que ça donne » et les résultats des six fiches viennent de cette refonte. Les tableaux d'hypothèses des fiches gardent leur géographie ; leur salaire et leur techno agricole sont remplacés par ce qui suit.

- Ration de vivres doublée : 300 kg par unité de consommation et par an au niveau vital (150 avant).
- Courbe des fermes de 1860 (palier 1) à 1960 (palier 10) : les bras par hectare montent jusqu'au palier 4, puis les machines les coupent (tableau ci-dessous).
- Palier des fermes en 1860, selon l'histoire de chaque pays : Aarin et Visiwani 2, Agba 3, Irin 4, Miji 5 (charrue en fer), Bahari 6.
- Actifs : les adultes (hommes 95 %, femmes 80 % aux champs, au marché ou à l'artisanat) plus les ados (70 %, un levier qu'une réforme pourra baisser). Ça fait 50 % de la population, 47 % à Aarin, 44 % à Bahari (femmes 40 %, ados 60 %) ; Visiwani garde 50 %.
- Salaire calculé, plus posé à la main : c'est celui où les bras demandés par la consommation des ménages égalent 95 % des actifs. Visiwani garde le salaire du jeu (100).
- Services locaux : leur productivité suit la techno moyenne du pays, plus le salaire.
- Bahari : 80 000 km², soit 44 hab/km², la densité d'une puissance maritime moyenne de 1860.
- Agba (Charles, 14 déc.) : sa population vit de l'autre côté de la montagne, avec des cols vers la côte ; les montagnes en U couvrent le continent (chaînes d'Agba et de Miji, base dans Rasi). Sa fiche est à reprendre sur ce point.

| Palier | Époque | t/ha | Ouvriers pour 20 ha |
| --- | --- | --- | --- |
| 1 | Afrique, houe | 0,6 | 12 |
| 2 | fumure, sarclage | 0,75 | 13 |
| 3 |  | 0,9 | 14 |
| 4 | rotation, Europe 1860 | 1,1 | 14 |
| 5 | charrue en fer, bœufs | 1,3 | 12 |
| 6 | faucheuses, batteuses vers 1890 | 1,5 | 10 |
| 7 | engrais chimiques vers 1910 | 1,8 | 8 |
| 8 | premiers tracteurs vers 1930 | 2,1 | 6 |
| 9 |  | 2,5 | 4 |
| 10 | Europe 1960 | 2,8 | 3 |

### Ce que ça donne

En 1860 (PIB par habitant et par an ; entre parenthèses, la valeur de la table actuelle du code) :

| Pays | Population | Salaire | Niveau moyen | Faim / Survie / Modeste / Confortable / Aisé / Riche | PIB par habitant | Vivres importés |
| --- | --- | --- | --- | --- | --- | --- |
| Visiwani | 0,22 M | 100 | 4,2 | 15 / 10 / 24 / 28 / 15 / 7 % | 759 | 60 % |
| Aarin | 1,5 M | 54 | 3,7 | 14 / 7 / 30 / 37 / 9 / 2 % | 541 | 0 % |
| Agba | 1,8 M | 121 | 6,0 | 2 / 3 / 12 / 34 / 32 / 18 % | 829 | 72 % |
| Miji | 0,83 M | 140 | 7,0 | 1 / 1 / 4 / 22 / 42 / 31 % | 965 | 52 % |
| Irin | 4,5 M | 144 | 7,4 | 0 / 0 / 3 / 19 / 38 / 40 % | 1 105 | 25 % |
| Bahari | 3,5 M | 171 | 7,9 | 0 / 0 / 2 / 12 / 36 / 50 % | 1 234 | 51 % |

Ce que la refonte change en 1860 :

- Bahari, Irin et Miji sont en tête, dans l'ordre voulu par leurs concepts.
- Aarin, en guerre et au palier 2, a le salaire le plus bas (54) et 14 % de faim.
- Visiwani a 15 % de faim : son salaire reste à 100, la règle du jeu, alors que la ration a doublé.
- Les champs de vivres occupent 56 % des actifs à Aarin et 8 à 15 % ailleurs, parce que les autres pays achètent une grande part de leurs vivres.

En 1890 :

| Pays | Population | Salaire | Niveau moyen | Faim / Survie / Modeste / Confortable / Aisé / Riche | PIB par habitant | Vivres importés |
| --- | --- | --- | --- | --- | --- | --- |
| Visiwani | 0,32 M | 120 | 5,8 | 3 / 3 / 14 / 33 / 29 / 18 % | 873 | 60 % |
| Aarin | 2,56 M | 53 | 3,8 | 13 / 8 / 31 / 37 / 9 / 2 % | 543 | 0 % |
| Agba | 2,29 M | 107 | 5,7 | 3 / 4 / 15 / 35 / 29 / 15 % | 780 | 0 % |
| Miji | 1,19 M | 156 | 7,7 | 0 / 0 / 1 / 13 / 39 / 46 % | 1 142 | 57 % |
| Irin | 6,44 M | 176 | 8,5 | 0 / 0 / 1 / 7 / 28 / 64 % | 1 501 | 24 % |
| Bahari | 5,01 M | 202 | 8,8 | 0 / 0 / 0 / 4 / 23 / 72 % | 1 581 | 44 % |

Ce qui se passe jusqu'en 1890 :

- Agba passe de 72 % de vivres importés à 0 en recolonisant le plateau. Ça prend un tiers de ses actifs, et son salaire baisse de 121 à 107.
- Irin et Bahari s'enrichissent le plus (+36 % et +28 % de PIB par habitant), portés par la techno.
- Aarin stagne : sa population augmente de 70 % et ses fermes avancent peu (palier 2,6 en 1890).
- Champs de vivres : Aarin de 616 000 à 1 043 000 ha, Irin 900 000 ha, Bahari 248 400 ha, Miji 67 000 ha plus autant en jachère, Visiwani 26 600 ha.

### Le prix d'import sort du modèle

Le prix d'import d'un bien est le coût du pays le plus performant qui l'exporte, marge d'export de 50 % comprise. Pour les vivres, c'est Bahari : (salaires de la ferme × salaire N de Bahari ÷ 100 + outils + bœufs + capital) × 1,5.

- **1860, palier 8 :** 16,2 × 1,5 + 11,2 + 5,4 + 3,9 = 44,8 ; avec la marge, **67**.
- **1890, palier 10 :** 9,8 × 1,96 + 8,4 + 5,1 + 3,2 = 36 ; avec la marge, **54**.

Le prix ne s'effondre pas parce que les salaires de l'exportateur montent avec sa productivité. Il part vers 70 et descend doucement, ce qui va dans le sens d'un prix d'import stabilisé.

### Choix mineurs faits ici

- Actifs : 30 % de la population (50 % à Visiwani, dont un quart du salaire des travailleurs venus seuls part à l'étranger) ; impôts 10 % ; 90 % du revenu dépensé.
- Salaires N espérés proposés ci-dessus, à corriger pays par pays si besoin.
- Croissance démographique simplifiée à 1,2 % par an : les bandes de croissance du code sont en anciennes unités de PIB et sont à recaler.
- Services exportés : Bahari 40 %, Miji 20 %, Irin 10 % de leurs importations.
- Services locaux payés 1,3 fois le salaire N ; État = impôts ÷ 1,6 salaire N.

### Fiche d'hypothèses : Visiwani

Chaque pays aura sa fiche : ce que dit son profil, les hypothèses que j'en tire et ce que ça change au modèle.

La méthode part de la terre : la surface plantable donne la production, la production donne les emplois, et le plein emploi donne la population.

| Hypothèse | Choix | D'où ça vient |
| --- | --- | --- |
| Territoire | Île de 40 km, 2 500 km² (250 000 ha) | Profil du code |
| Terre plantable | 60 % : 150 000 ha de palmiers en monoculture ; le reste en collines, villes, ports, routes et jardins | Mon choix |
| Rendement | Arbre de la palmeraie du jeu, palier 8 en 1860 : 3,4 ha par cueilleur, 4,3 t de noix par ha et par an, 6,67 t de noix par tonne d'huile | Économie unitaire (10 déc.) |
| Production | 92 000 t d'huile par an, avec 45 000 travailleurs dans la chaîne (cueilleurs, contremaîtres, huileries) | Modèle |
| Prix de l'huile | Coût de la chaîne au palier et au salaire de l'île, plus 10 % : 941 la tonne en 1860, 991 en 1890 parce que les salaires montent. C'est le prix mondial de l'huile | Règle du coût + 10 % de la chaîne de l'huile |
| Population nécessaire | 224 000 habitants au lieu de 175 000, soit 112 000 actifs à 50 % | Modèle, méthode de Charles |
| Emplois hors huile | Services locaux 38 000 (l'industrie du service qui naît du plein emploi), autres biens 9 000, État 8 000, bâtiment 6 000 | Modèle |
| Travailleurs venus seuls | Environ 50 000 du continent, surtout de la côte de Miji ; ils renvoient un quart de leur salaire chez eux | Mon choix |
| Propriété | Trois transformateurs : un grand domaine intégré qui tient 35 % des terres et presse sa propre récolte ; un collectif de gros propriétaires venus de Bahari, Irin et Miji (40 %) ; un acheteur qui presse la récolte de petits propriétaires venus de partout (25 %) | Charles (14 déc.) ; les parts de 40 et 25 % sont mon choix |
| Profits | 23 millions par an en 1860 (105 par habitant), partagés comme la terre. La moitié de la part du collectif repart vers Bahari, Irin et Miji. Les petits propriétaires gagnent plus qu'un salaire | Mon choix pour ce qui repart |
| Vivres et bœufs | Importe 60 % de ses vivres et tous ses bœufs | Profil du code |
| Sucre | Plus tard, sur la même terre que la palme | Charles |

| Refonte du 14 déc. | 1860 | 1870 | 1880 | 1890 |
| --- | --- | --- | --- | --- |
| Salaire | 100 (jeu) | 106 | 113 | 120 |
| PIB par habitant | 759 | 789 | 827 | 873 |
| Niveau de vie moyen | 4,2 | 4,7 | 5,3 | 5,8 |
| Faim | 15 % | 9 % | 5 % | 3 % |
| Vivres importés | 60 % | 60 % | 60 % | 60 % |
| Champs de vivres | 26 600 ha | 26 800 ha | 26 800 ha | 26 500 ha |
| Actifs aux champs de vivres | 15 % | 14 % | 13 % | 12 % |

Ce que ça donne : le salaire du jeu (100) ne suit pas une ration deux fois plus chère, donc la faim part de 15 % en 1860 et retombe à 3 % en 1890 quand la productivité monte.

### Fiche d'hypothèses : Aarin

Partage de Charles (14 déc.) : 25 % de forêts ; le reste se partage au départ à 40 % pour les éleveurs et 60 % pour les agriculteurs. La guerre civile fait baisser la production et tue 35 % du troupeau. L'élevage en ressort avec 40 % d'espace en moins et une conduite semi-extensive. Le cheptel est ramené à un niveau réaliste. Pays agraire, Aarin a une croissance démographique plus forte et plus de personnes à charge.

| Hypothèse | Choix | D'où ça vient |
| --- | --- | --- |
| Territoire | 50 000 km² de plaine (5 millions d'ha) au milieu du continent ; le pays est coupé en deux et en guerre | Profil du code |
| Démographie | La population croît de 1,8 % par an au lieu de 1,2 %, et 25 % des habitants sont actifs au lieu de 30 % : chaque actif nourrit plus de monde. 1,5 million en 1860, 2,56 millions en 1890 | Charles (pays agraire) ; taux de mon choix |
| Partage de la plaine | Forêts 25 % (1,25 million d'ha). Le reste, 3,75 millions d'ha : 40 % de parcours, 60 % de terre agricole (villages et routes compris). La bande de front laisse 10 % de chaque zone vide | Charles (14 déc.) ; front de mon choix |
| Troupeau avant la guerre | 0,3 bête par habitant en 1860, soit 450 000 têtes, qui remplissent les 40 % : 3 ha par tête en extensif au palier 5 (7,6 ha au palier 1) | Charles (cheptel réaliste) ; densité de mon choix |
| Ce que les bêtes mangent | 1,2 sac de vivres par tête et par an en extensif, 2,4 en semi-extensif (fourrage) | Règle du jeu ; doublement de mon choix |
| Bêtes vendues | 30 % du troupeau par an, comme la croissance du ranch du jeu ; 25 % pendant la reconstitution. Les gens d'Aarin vendent leurs bêtes et boivent le lait : ils ne mangent pas plus de bœuf qu'ailleurs | Mes choix |
| Champs | Arbre de la ferme au palier 5 : 15,8 sacs par ha et par an ; en 1860, 174 000 ha cultivés sur 1,7 million de terre agricole, soit 9 ans de jachère | Économie unitaire ; jachère calculée |
| Forêts | 1,1 million d'ha hors front, coupées en rotation sur 30 ans pour le bois brut vendu | Rotation de mon choix |
| Guerre civile | Au plus fort de 1866 à 1870 (les années des réfugiés) : la production baisse d'un quart et le troupeau perd 35 % de ses têtes. Elle finit en 1870 | Charles (35 %) ; dates et baisse de la production de mon choix |
| Après la guerre | Le parcours perd 40 % : 810 000 ha. L'élevage passe du palier 5 au palier 8, soit 1,5 ha par tête. Les 540 000 ha rendus vont aux agriculteurs. Le troupeau se reconstitue de 5 % par an jusqu'à remplir le parcours, vers 1884 | Charles ; palier 8 et rythme de mon choix |
| Emploi | 74 % des actifs ont un emploi en 1860. Le reste : les armées des deux moitiés, environ 30 000 hommes, et les familles qui cultivent ou élèvent pour elles-mêmes | Modèle ; armées de mon choix |
| Les deux moitiés | La moitié sud borde Rasi et vend ses bœufs vers Rasi et Visiwani ; la moitié nord vend vers Irin et Miji. La route vers Rasi ferme certains mois (15 % de chances) | Mon choix ; route du code |

| Refonte du 14 déc. | 1860 | 1870 | 1880 | 1890 |
| --- | --- | --- | --- | --- |
| Salaire calculé | 54 | 56 | 49 | 53 |
| PIB par habitant | 541 | 550 | 526 | 543 |
| Niveau de vie moyen | 3,7 | 3,9 | 3,5 | 3,8 |
| Faim | 14 % | 13 % | 13 % | 13 % |
| Vivres importés | 0 % | 0 % | 0 % | 0 % |
| Champs de vivres | 616 000 ha | 719 000 ha | 906 000 ha | 1 043 000 ha |
| Actifs aux champs de vivres | 56 % | 56 % | 60 % | 58 % |

Ce que ça donne : au palier 2 avec une ration doublée, les champs prennent plus de la moitié des actifs et le salaire calculé tombe à 54. La faim reste vers 13 %, et les champs passent de 616 000 ha à plus d'un million d'hectares avec la population.

Décidé par Charles le 14 déc. : les vivres passent devant les bœufs. Texte du profil à mettre dans le code : « Pays du milieu, coupé en deux par une guerre civile, sur la plaine ; peu productif. Il produit tous ses vivres et en vend beaucoup : le grain est sa première exportation, les bœufs la deuxième. La guerre de 1866-1870 lui coûte un tiers de son troupeau et 40 % de ses parcours ; son élevage en sort semi-extensif. Il vend du bois brut mais achète ses planches. Presque sans industrie, il achète presque tous ses outils et massivement ses biens de consommation. Une petite savonnerie fait 10 % de ses besoins en savon, avec de l'huile de palme achetée à l'étranger. »

### Ce que les fiches rendent possible

Idées de Charles (14 déc.), pour plus tard : des fiches de pays détaillées ouvrent des projets entre pays.

- Visiwani peut diversifier ses cultures avec l'aide d'autres pays.
- La production de savon peut se déplacer vers une meilleure source d'énergie.
- Aarin peut accéder aux marchés internationaux, et Rasi peut abattre et transformer ses bœufs chez elle, pour éviter les pertes du voyage.

### Fiche d'hypothèses : Agba

Même méthode, à partir du profil seul : un ancien État de la côte et des montagnes, adossé à un plateau militarisé. Le plateau a beaucoup souffert de la guerre contre Bahari et se reconstruit. La population s'est repliée sur la côte et recolonise lentement son propre territoire. Ce que la côte ne porte pas s'importe, et le fer paie.

| Hypothèse | Choix | D'où ça vient |
| --- | --- | --- |
| Territoire | 90 000 km² (9 millions d'ha), à l'ouest. Comme partout sur la carte, une chaîne de montagnes longe la côte, puis viennent de vastes plaines | Code (90 000 km², relief) |
| Partage du pays | La côte et les montagnes font 30 %, dont 4,5 % de vallées cultivées ; le reste est en forêts et en roches. Le plateau de l'intérieur fait 69,5 % (6,26 millions d'ha) : 15 % cultivable, 55 % de pâture sèche, 30 % de forêts, roches et forts. Les mines et les villes font 0,5 % | Charles (plateau militarisé) ; parts de mon choix |
| Champs | 405 000 ha de vallées sur la côte, usées par des siècles de culture : un an de culture pour deux de jachère, donc 135 000 ha récoltés par an, au palier 2. Sur le plateau, 940 000 ha cultivables, avec un rendement 10 % plus bas et un an de jachère sur deux. On les remet en culture de plus en plus vite, mais seulement tant qu'il y a des bras et qu'on ne dépasse pas un petit excédent (10 % des besoins) : 25 % du plateau cultivable en 1870, 30 % en 1890 | Calé sur les 30 % de vivres importés du profil |
| Vivres importés | 35 % en 1860, fourrage du bétail compris. Dès 1870, le plateau couvre les besoins : Agba n'importe plus de grain et en vend un peu (environ 250 000 sacs par an) | Modèle ; Charles (Agba reste dépendant) |
| Le plateau | Un plateau sec et militarisé, en reconstruction après la guerre contre Bahari. Les forts tiennent la frontière face à Aarin et à Rasi. L'État est solide et les colons reviennent vite, au rythme des bras disponibles | Charles (14 déc.) ; rythme de recolonisation de mon choix |
| Troupeau | Plaine sèche : Agba est moins bon en élevage, mais un peu plus intensif (palier 3 au lieu de 2, 1,8 sac de fourrage par tête). 0,15 tête par habitant, soit 270 000 têtes sur 1,9 million d'ha de pâture sèche ; 35 % de la viande est importée | Profil du code ; Charles (14 déc.) |
| Mines | Dans les montagnes : 1,2 million de t de minerai et de charbon minéral, 34 000 t de fer, dont 80 % exportés. 49 000 travailleurs avec le charbon de bois des fonderies | Profil du code ; modèle |
| Propriété des mines | Mines de la couronne, louées à des concessionnaires. La rente paie l'armée | Mon choix |
| Emploi et armée | 78 % des actifs ont un emploi en 1860, 84 % en 1890 avec la recolonisation. L'armée permanente compte environ 55 000 hommes (3 % de la population, 10 % des actifs) | Modèle ; armée de mon choix |
| Population | 1,8 million en 1860, croissance faible de 0,8 % par an après la guerre : 2,29 millions en 1890 | Profil du code ; Charles (croissance plus faible) |

| Refonte du 14 déc. | 1860 | 1870 | 1880 | 1890 |
| --- | --- | --- | --- | --- |
| Salaire calculé | 121 | 119 | 103 | 107 |
| PIB par habitant | 829 | 821 | 745 | 780 |
| Niveau de vie moyen | 6,0 | 6,0 | 5,3 | 5,7 |
| Faim | 2 % | 2 % | 3 % | 3 % |
| Vivres importés | 72 % | 52 % | 0 % | 0 % |
| Actifs aux champs de vivres | 10 % | 17 % | 37 % | 34 % |

Ce que ça donne : Agba achète 72 % de ses vivres en 1860, puis se nourrit seul dès 1880 en cultivant le plateau. Ça mobilise un tiers de ses actifs, et le salaire baisse de 121 à 107. La géographie de cette fiche est à reprendre : sa population vit de l'autre côté de la montagne, avec des cols vers la côte (Charles, 14 déc.).

Décidé par Charles le 14 déc. : plateau sec et militarisé, en reconstruction après la guerre contre Bahari ; 15 % cultivable, remis en culture de plus en plus vite, mais au rythme des bras et sans dépasser un petit excédent ; rendement 10 % plus bas ; croissance de la population plus faible ; élevage moins bon mais plus intensif.

### Fiche d'hypothèses : Miji

Même méthode. Miji est une longue bande de côte coincée entre la mer et une chaîne de montagnes. La crête fait sa frontière : derrière elle, Aarin et l'est d'Agba forment un bassin entouré de montagnes. Plus au nord, d'autres pays de la côte restent hors du jeu.

| Hypothèse | Valeur | Source |
| --- | --- | --- |
| Partage du territoire | Bande littorale et vallées : 20 % (1,1 million d'ha), avec les ports, les villes et les ateliers. Chaîne de montagnes : 80 %, avec de la forêt sur les basses pentes, de la pâture d'altitude pauvre et de la roche | Charles (bande entre mer et montagnes) ; parts de mon choix |
| Champs | 94 000 ha cultivables dans les vallées (1,7 % du pays), un an de culture pour un de jachère, au palier 2 | Calé sur la moitié des vivres importée du profil |
| Vivres importés | 50 % en 1860, toujours autour de 50 % en 1890 : la population grandit aussi vite que les rendements | Modèle ; profil du code |
| Bois | Forêt de pente, chère à couper : 40 % du bois brut et des planches sont importés | Profil du code |
| Troupeau | 0,08 tête par habitant, soit 66 000 têtes sur les pâtures d'altitude ; 30 % de la viande est importée | Profil du code |
| Pêche | Palier moyen, seul secteur primaire en forme : le poisson est la première exportation | Profil du code ; modèle |
| Industrie | Des ateliers trop grands pour les ressources du pays : biens de consommation et savon, avec l'huile, le fer (70 %) et le charbon minéral (90 %) achetés dehors. 20 600 ouvriers dans les biens de consommation en 1860, 30 900 en 1890 | Profil du code ; modèle |
| Commerce et services | Le port, le négoce et le transit paient 20 % des importations ; le poisson, les biens de consommation et le savon paient le reste | Profil du code |
| Emploi | 78 % des actifs ont un emploi en 1860, 82 % en 1890 | Modèle |
| Population | 830 000 en 1860, 1,19 million en 1890 au rythme par défaut (1,2 % par an), à revoir dans la mise à jour de la démographie | Profil du code |

| Refonte du 14 déc. | 1860 | 1870 | 1880 | 1890 |
| --- | --- | --- | --- | --- |
| Salaire calculé | 140 | 145 | 150 | 156 |
| PIB par habitant | 965 | 1 022 | 1 081 | 1 142 |
| Niveau de vie moyen | 7,0 | 7,3 | 7,5 | 7,7 |
| Faim | 1 % | 0 % | 0 % | 0 % |
| Vivres importés | 52 % | 54 % | 56 % | 57 % |
| Champs de vivres | 67 400 ha (+ jachère) | idem | idem | idem |
| Actifs aux champs de vivres | 10 % | 8 % | 6 % | 5 % |

Ce que ça donne : la charrue en fer dès 1860 et le commerce donnent à Miji un salaire de 140 à 156 et presque pas de faim. Elle continue d'acheter plus de la moitié de ses vivres.

### Fiche d'hypothèses : Irin

Même méthode. Irin est la grande nation du nord, sans accès à la mer. Trois chaînes de montagnes la traversent : une diagonale volcanique au milieu, et les deux chaînes côtières qui la séparent de la mer. Ses champs portent un malus de 30 % : hivers longs, saisons courtes en altitude, sols jeunes au pied des volcans.

| Hypothèse | Valeur | Source |
| --- | --- | --- |
| Partage du territoire | Montagnes des trois chaînes : 40 % (12 millions d'ha), avec des forêts de conifères, les mines de fer et de charbon minéral et les volcans. Hauts plateaux entre les chaînes : 45 % (13,5 millions d'ha), en steppe froide. Bassins et vallées : 15 % (4,5 millions d'ha), avec les villes, les usines et les champs | Charles (trois chaînes) ; parts de mon choix |
| Champs | 1,8 million d'ha cultivables (6 % du pays, environ deux cinquièmes des bassins), un an de jachère sur deux, soit 900 000 ha cultivés chaque année, au palier 5 en 1860 et presque 7 en 1890 (l'agriculture avance moins vite que l'industrie), avec un malus de 30 % | Charles (malus ; 14 déc. 17h36 : rendements plus hauts) ; surface et palier de mon choix |
| Vivres importés | 25 % en 1860, 24 % en 1890 : importateur chronique, les rendements montent à peine plus vite que la population | Modèle |
| Troupeau | 0,2 tête par habitant, soit 900 000 têtes sur la steppe des plateaux ; 20 % de la viande est importée | Profil du code |
| Industrie | Palier avancé : outils, biens de consommation et un peu de fer pour l'export. Le fer et le charbon viennent de ses chaînes ; 30 % du minerai est importé | Profil du code |
| Services | Le transit et la finance paient 10 % des importations | Profil du code |
| Emploi | Plein emploi dès 1860 (95 % des actifs) : au-delà, la demande locale qu'il ne peut pas servir est achetée dehors. La même règle vaut pour Bahari | Modèle ; règle de mon choix |
| Population | 4,5 millions en 1860, 6,4 millions en 1890 au rythme par défaut (1,2 % par an) | Charles (14 déc. 17h36 : un peu moins que 6 millions, rendements plus hauts, environ 25 % des vivres importés en régime normal) ; 4,5 millions de mon choix |

| Refonte du 14 déc. | 1860 | 1870 | 1880 | 1890 |
| --- | --- | --- | --- | --- |
| Salaire calculé | 146 | 158 | 170 | 179 |
| PIB par habitant | 1 120 | 1 259 | 1 409 | 1 535 |
| Niveau de vie moyen | 7,3 | 7,8 | 8,2 | 8,5 |
| Faim | 0 % | 0 % | 0 % | 0 % |
| Vivres importés | 62 % | 59 % | 58 % | 55 % |
| Champs de vivres | 696 000 ha | idem | idem | idem |
| Actifs aux champs de vivres | 11 % | 9 % | 6 % | 5 % |

Ce que ça donne : Irin importe chroniquement un quart de ses vivres (25 % en 1860, 24 % en 1890), ce qui est grave pour un si grand pays, et vit de son industrie (+36 % de PIB par habitant de 1860 à 1890). Ses cols ne laissent passer qu'une part de ce grain : il lui manque environ 17 % de ses vivres en 1860 comme en 1890. D'où une vraie demande de rail, de partenariats et d'accès aux ports voisins.

## Fiche d'hypothèses : Bahari

Même méthode. Bahari est hors de la carte de Rasi : c'est une puissance maritime moyenne de l'époque industrielle, au budget équilibré mais sans grands moyens. La demande intérieure et l'industrie sont fortes, les matières premières rares. Elle achète ses vivres et ses matières premières, et vend des produits finis et des services (fret, commerce, finance).

| Hypothèse | Valeur | Source |
| --- | --- | --- |
| Superficie | 120 000 km² (plus grande que les Pays-Bas, moins que la Grande-Bretagne) | Charles, 14 déc. 13h29 ; chiffre choisi par Claude |
| Relief | landes, collines rocheuses et marais sur la plus grande partie ; plaines côtières et vallées étroites | choix de Claude, pour coller à « peu de matières premières » |
| Terres cultivées | 96 000 ha, cultivés chaque année sans jachère (techniques avancées) | calé pour acheter la moitié des vivres, comme le profil du code |
| Population | 3,5 M en 1860, 5,0 M en 1890 | code (pop1860), croissance du modèle |
| Salaire de base | 150 (196 en 1890) | barème des fiches |
| Techno | avancée (niveau 8) dans tous les secteurs | code |
| Services | 42 % du PIB ; fret, commerce et finance paient environ 40 % des importations | code et profil |
| Imports du profil | vivres 50 %, bœufs 30 %, bois brut 50 %, bois scié 30 %, minerai de fer 30 %, huile de palme 90 %, charbon minéral 0 % | code |
| Plein emploi | 95 % des actifs au plus ; au-delà, la demande part en importations | règle commune (depuis Irin) |

| Refonte du 14 déc. | 1860 | 1870 | 1880 | 1890 |
| --- | --- | --- | --- | --- |
| Population | 3,50 M | 3,94 M | 4,44 M | 5,01 M |
| Salaire calculé | 171 | 183 | 196 | 202 |
| PIB par habitant | 1 234 | 1 372 | 1 517 | 1 581 |
| Niveau de vie moyen | 7,9 | 8,3 | 8,6 | 8,8 |
| Faim | 0 % | 0 % | 0 % | 0 % |
| Vivres importés | 51 % | 48 % | 46 % | 44 % |
| Champs de vivres | 248 400 ha | idem | idem | idem |
| Actifs aux champs de vivres | 8 % | 6 % | 4 % | 3 % |

Ce que ça donne : à 80 000 km² (44 hab/km²) et au palier 6, Bahari reste le pays le plus riche de la région. Elle achète toujours près de la moitié de ses vivres, et c'est le premier client de Visiwani et d'Aarin. Le tableau d'hypothèses ci-dessus garde l'ancienne superficie (120 000 km²) : c'est la refonte qui compte.

## Investissement des six pays (14 déc.)

Comment c'est calculé :

- **Épargne des ménages :** elle monte avec le niveau de vie : rien à la faim, 5 % au niveau 4, 8 % au niveau 6, 12 % au niveau 8, 15 % au niveau 10.
- **Sites :** coût des bâtiments du jeu (un bâtiment et deux niveaux, au salaire du pays). Une ferme compte 20 ha par niveau. On paie l'usure des bâtiments (2,5 % par an) et les sites nouveaux.
- **Équipement des recherches :** les caisses par niveau de l'arbre complet (ferme 505, palmeraie 483, huilerie 2 000…), selon le palier atteint. Seul l'équipement en plus compte : son usure est déjà dans les outils.
- **Cheptel :** les bêtes gardées pour refaire le troupeau (Aarin après la guerre).
- **Travaux publics :** 20 % des impôts vont aux routes, aux ports et aux bâtiments publics (calcaire, planches, salaires).
- **Logement :** le reste de l'épargne, au moins un quart. Torchis et bois en bas, briques, planches et chaux en haut.
- **Deux biens ajoutés :** le bois scié (61 la tonne, 2 t de bois brut par tonne) et le calcaire et la chaux (10 la tonne).

| Pays | Investissement / PIB, 1860 → 1890 | Sites, équipement et cheptel | Logement | Travaux publics | Actifs du bâtiment | Capital des sites / PIB |
| --- | --- | --- | --- | --- | --- | --- |
| Visiwani | 8,0 → 11,3 % | 2,4 → 1,8 % | 3,8 → 7,4 % | 1,8 → 2,1 % | 4 → 6 % | 0,26 → 0,20 (équipement 1,9 → 1,5) |
| Aarin | 7,9 → 7,7 % | 1,7 → 1,3 % | 4,1 → 4,2 % | 2,2 → 2,1 % | 6 → 7 % | 0,17 → 0,15 |
| Agba | 12,9 → 12,0 % | 1,3 → 1,2 % | 9,4 → 8,6 % | 2,3 % | 7 % | 0,23 → 0,18 |
| Miji | 15,0 → 16,0 % | 1,5 → 1,4 % | 11,1 → 12,2 % | 2,4 % | 7 → 8 % | 0,19 → 0,17 |
| Irin | 15,2 → 16,5 % | 2,3 → 1,7 % | 10,5 → 12,5 % | 2,3 % | 8 → 9 % | 0,21 → 0,17 |
| Bahari | 16,1 → 16,8 % | 1,7 → 1,2 % | 12,1 → 13,3 % | 2,4 → 2,3 % | 9 → 10 % | 0,14 → 0,12 |

Ce que ça donne :

- Les pays pauvres investissent 8 % de leur PIB, les riches 15 à 17 %.
- L'investissement productif ne fait que 1 à 2,5 % du PIB. Dans le jeu, un site coûte deux à trois mois de sa production : le capital des sites vaut 0,12 à 0,26 année de PIB, contre deux à trois années dans une vraie économie de 1860. L'épargne part donc surtout dans le logement. C'est un point à trancher avec le coût de construction, resté ouvert depuis l'économie unitaire.
- Visiwani fait exception : ses palmeraies et ses huileries portent un équipement qui vaut une à deux années de PIB.
- Personne n'a besoin de capitaux étrangers : l'épargne de chaque pays suffit.
- Le bâtiment occupe 4 à 10 % des actifs.
- L'investissement déplace un peu les chiffres des tableaux plus haut, faits sans lui : la faim d'Aarin passe de 14 à 17 % en 1860, les salaires bougent de quelques points.

## Coût de construction des sites (14 déc.)

Règle de Charles : la marge brute, hors administration et distribution, doit faire au moins 10 à 15 % du coût du site par an. Un secteur peut rapporter plus s'il a d'autres contraintes. Le coût d'un site n'est pas tiré de sa marge : c'est ce qu'il faut pour le bâtir au niveau 1, effectif complet. Il compte le travail (salaire 100 par mois-homme) et les matériaux aux prix de départ V4 : bois brut 12, bois scié 61, outils 45, briques 110 le millier, chaux 10, fer 2 060. Ce qu'on bâtit dépend de la nature du site : défricher pour une ferme, creuser pour une mine, une halle et des fours pour un atelier, des pirogues pour une pêcherie. Le troupeau du ranch est compté à part. Le rendement est la marge brute annuelle divisée par ce coût.

| Site | Ce qu'il faut bâtir | Coût chiffré | Coût actuel du jeu | Rendement aux prix actuels | Rendement à coût + 20 % |
| --- | --- | --- | --- | --- | --- |
| Ferme vivrière (20 postes) | Défricher 20 ha (1,5 mois-homme par ha), cases et greniers, 1 caisse d'outils par poste | 5 485 | 2 325 | 64 % | 91 % |
| Palmeraie (20 postes) | Défricher et planter 20 ha, plus l'entretien des 3 ans avant la première récolte (60 mois-homme) | 12 443 | 2 070 | 28 % | 40 % |
| Exploitation forestière (10 postes) | Pistes de débardage et campement | 2 598 | 2 679 | 777 % | 94 % |
| Ranch (8 postes) | Enclos, puits, abris (sans le troupeau) | 4 020 | 6 975 | perte | 181 % |
| Carrière (10 postes) | Découvrir le front de taille | 2 795 | 7 022 | 938 % | 88 % |
| Argilière (8 postes) | Ouvrir la fosse | 1 420 | 3 060 | 1048 % | 137 % |
| Mine de fer (12 postes) | Puits et galeries, étais | 9 320 | 9 415 | 117 % | 32 % |
| Pêcherie (8 postes) | 4 pirogues (2 mois-homme et 2 t de bois chacune), séchoirs, filets | 2 020 | 1 138 | 499 % | 96 % |
| Forge (8 postes) | Atelier, enclumes, soufflets | 3 234 | 3 765 | 54 % | 106 % |
| Charbonnerie (12 postes) | Meules en plein air | 1 740 | 1 854 | perte | 454 % |
| Bas fourneau (12 postes) | Fourneaux en briques, halle | 7 022 | 7 620 | perte | 168 % |
| Briqueterie (10 postes) | Four, séchoirs, halle | 5 168 | 4 980 | perte | 184 % |
| Savonnerie (9 postes) | Halle, cuves en fer | 3 426 | 2 877 | perte | 95 % |
| Huilerie (4 postes) | Presse, cuves, halle | 3 030 | 7 620 | 713 % | 741 % |
| Fosse de sciage (8 postes) | Fosses, abri, scies de long | 2 494 | 1 959 | 202 % | 294 % |

Lecture :

- Avec les prix de départ à coût + 20 %, tous les sites passent le plancher. Les plus bas sont la mine de fer (32 %) et la palmeraie (40 %). Le coût de construction n'est donc pas le problème.
- Le chiffrage tombe près des coûts actuels du jeu pour la plupart des sites. La ferme coûte 2,4 fois plus, à cause du défrichage, et la palmeraie 6 fois plus, à cause des 3 ans d'entretien avant la première récolte. La carrière, l'argilière, le ranch et l'huilerie coûtent moins.
- Les vrais problèmes sont les prix actuels : le ranch, la charbonnerie, le bas fourneau, la briqueterie et la savonnerie perdent de l'argent sur chaque unité. Ils passent le plancher dès que les prix de départ suivent la règle coût + 20 %.
- Un site coûte peu face à ce qu'il produit : de moins d'un mois de chiffre d'affaires (huilerie, carrière) à environ 14 mois (bas fourneau, savonnerie). Il se rembourse vite, donc le prix du site ne freine pas la montée en capacité. Ce frein viendra d'ailleurs : la main-d'œuvre, le crédit, la demande.
- Effet sur les six pays : l'investissement total ne change pas, il se déplace entre logement et sites. Seul Visiwani bouge vraiment : avec ses palmeraies, le capital de ses sites passe de 0,26 à 0,70 an de PIB en 1860, et les sites prennent 1,9 % du PIB au lieu de 0,8 %.

### Équipement des recherches contre le même plancher

Pour chaque recherche, on compare la marge brute gagnée par an à ce que coûte l'équipement qu'elle installe (caisses à 45). Le prix reste fixé au prix de départ (coût sans recherche + 20 %), effectif maximal, d'après la feuille d'économie unitaire.

| Site | Équipement de tout l'arbre | Marge gagnée par an | Rendement | Recherches sous le plancher |
| --- | --- | --- | --- | --- |
| Ferme vivrière | 22 725 | 74 668 | 329 % | aucune |
| Palmeraie | 21 735 | 51 365 | 236 % | aucune |
| Huilerie | 90 090 | 198 336 | 220 % | aucune |
| Abattoir | 58 230 | 116 294 | 200 % | aucune |
| Pêcherie | 12 375 | 26 565 | 215 % | aucune |
| Forge | 9 495 | 29 157 | 307 % | aucune |
| Mine de fer | 8 910 | 37 932 | 426 % | aucune |
| Bas fourneau | 11 925 | 91 757 | 769 % | aucune |
| Briqueterie | 7 560 | 52 403 | 693 % | aucune |
| Savonnerie | 3 375 | 89 496 | 2 652 % | aucune |
| Exploitation forestière | 10 620 | 23 273 | 219 % | 9 sur 18 |
| Ranch | 21 105 | 68 014 | 322 % | 7 sur 18 |

Lecture :

- L'équipement passe le plancher partout, avec une large marge : il se rembourse en quelques mois.
- Deux arbres ont des recherches qui coûtent sans rien rapporter dans la feuille : 9 recherches de la forêt (sylviculture, pépinières, pare-feux, plan de coupe…) et 7 du ranch (puits, soins, vaccination, pâturage tournant…). Leur effet réel porte sur le renouvellement de la forêt et la santé du troupeau, que la feuille ne compte pas. Il faut leur donner un gain mesurable (forêt qui se reconstitue, mortalité du troupeau qui baisse), sinon personne ne les achètera.
- Bilan de l'investissement : le capital (sites et équipement) coûte peu face au travail et se rembourse vite. Ce n'est pas lui qui freinera la croissance ; les freins sont les prix de départ des 5 sites en perte, la main-d'œuvre, le crédit et la demande.

## Marché réel entre les six pays et énergie (14 déc., modèle actuel)

La règle d'import des nations les plus avancées était provisoire, en attendant de modéliser chaque pays. Ici, chaque bien a un coût dans chaque pays : son salaire, son palier dans le secteur et ses intrants achetés là où ils sont les moins chers. On y ajoute le transport entre pays. Un pays achète à l'étranger quand le bien rendu chez lui coûte moins que le sien, dans la limite de ses gisements et de ses terres. Le rapport donné est le prix rendu le moins cher venant d'ailleurs divisé par le coût local : sous 1, l'étranger gagne.

Hypothèses (à corriger si elles trahissent la carte) :

- **Transport :** charrette 0,7 par tonne et par km (le coût du jeu), un col de montagne compte double, mer 0,01 par tonne et par km plus 8 de manutention. Une tonne de vivres paie ainsi 280 d'Agba à Aarin, mais 68 du marché lointain à une côte.
- **Distances :** Agba-Aarin 350 km dont un col ; Miji-Aarin 250 km dont un col ; Aarin-Irin 300 km par le col du milieu ; Miji-Irin 400 km ; Miji-Visiwani 300 km de mer ; Agba, Miji et Visiwani à 2 000-2 500 km de mer de Bahari ; le marché lointain à 6 000 km de mer (3 000 de Bahari). Aarin et Irin passent par la terre jusqu'au port.
- **Productivité du travail, palier 1 → 10 :** comme la courbe des fermes, chaque technologie a sa courbe. Fer ×40, biens de consommation ×30, outils ×20, briques, planches et savon ×15, mines ×8, poisson ×8, bois ×6, bœufs ×4, palmeraie ×3. L'ancienne courbe était trop plate (×3) : avec elle, Aarin, au salaire le plus bas, fabriquait tout moins cher que tout le monde.
- **Ressources :** charbon minéral séparé du minerai ; gisements de charbon, de minerai et de palmiers tirés des profils du jeu (Agba et Bahari ont leur charbon, Aarin la moitié, Miji et Visiwani presque rien) ; le poisson frais ne passe pas la frontière, le poisson séché voyage et coûte 40 % de plus.
- **Énergie :** une tonne de charbon de bois chauffe comme 2 t de bois, une tonne de charbon minéral comme 1,85 t. Le charbon minéral entre dans les maisons avec le poêle en fonte (niveau de vie 5). Le fer passe au coke (3 t de charbon minéral au lieu de 6 t de charbon de bois) au palier 6 de l'industrie.

| Pays | 1860 : achète à l'étranger (rapport) | 1890 : achète à l'étranger (rapport) | Vend aux autres |
| --- | --- | --- | --- |
| Visiwani | Vivres et poisson séché du marché lointain (0,70 ; 0,61) ; bœufs d'Aarin (0,55) ; biens de conso., fer, outils, savon de Bahari (0,26 ; 0,11 ; 0,42 ; 0,97) | Vivres du marché lointain (0,28) ; le reste comme en 1860 | Huile |
| Agba | Vivres et poisson séché du lointain (0,63) ; bœufs d'Aarin ; huile de Visiwani (0,43) ; biens de conso., fer, outils de Bahari (0,22 ; 0,11 ; 0,36) | Vivres du lointain (0,32) ; le reste comme en 1860 | Minerai, charbon minéral |
| Miji | Vivres du lointain (0,90) ; bœufs d'Aarin (0,39) ; huile de Visiwani (0,36) ; minerai et charbon minéral d'Agba (0,89 ; 0,95) ; biens de conso., fer, outils de Bahari (0,57 ; 0,12 ; 0,72) | Vivres du lointain (0,50) ; fer de Bahari (0,43) ; le reste comme en 1860 | Rien |
| Aarin | Fer de Bahari (0,37) ; huile (pas de palmiers) | Vivres du lointain à parité (0,93) ; fer de Bahari | Vivres, bœufs |
| Irin | Vivres et bœufs d'Aarin (0,55 ; 0,63) ; huile de Visiwani (0,69) | Vivres du lointain (0,92) ; bœufs d'Aarin (0,74) ; huile de Visiwani (0,79) | Rien |
| Bahari | Vivres du lointain à parité (0,98) ; bœufs d'Aarin (0,81) ; huile de Visiwani (0,63) | Vivres et bœufs du lointain | Biens de conso., fer, outils, savon, planches, charbon de bois |

| Pays | Chaleur en ville 1860 : bois / charbon de bois / charbon minéral | Maisons 1860 → 1890 | Fer | Briques |
| --- | --- | --- | --- | --- |
| Visiwani | 80 / 118 / 53 | Charbon de bois → charbon minéral | Importé | Bois |
| Agba | 40 / 100 / 24 | Charbon minéral | Charbon de bois | Charbon minéral |
| Miji | 56 / 107 / 44 | Charbon minéral | Coke dès 1890 | Bois |
| Aarin | 26 / 60 / 20 | Bois | Charbon de bois | Bois |
| Irin | 50 / 106 / 34 | Charbon minéral | Coke | Bois |
| Bahari | 75 / 99 / 44 | Charbon minéral | Coke | Bois |

Lecture :

- **La distance protège l'intérieur.** Aarin et Irin, sans mer, gardent leurs propres fabriques : le transport ajoute un tiers au prix d'un bien léger et rend les biens lourds (bois, briques, chaux, charbon) introuvables à l'étranger. Les côtes, elles, sont ouvertes à tout.
- **Bahari, par la mer, fournit les manufactures des côtes.** Elle vend biens de consommation, fer et outils à Visiwani, Agba et Miji, 2 à 9 fois moins cher que leurs ateliers.
- **Aarin est le grenier et l'étable de la région en 1860.** Il vend vivres et bœufs à Irin, et bœufs à toutes les côtes. Vers 1890, le grain du marché lointain arrive à parité jusque chez lui et chez Irin, et coûte 2 à 4 fois moins que le grain local sur les côtes : l'invasion du grain est réelle, mais elle reste une affaire de côtes.
- **Le charbon minéral prend les villes** dès qu'il y a des poêles (niveau de vie 5) : il chauffe 1,5 à 2 fois moins cher que le bois partout où il arrive. Le charbon de bois ne garde que deux usages : le fer des pays en retard et la cuisine des villes pauvres où le bois vient de loin (Visiwani en 1860).
- **Le marché corrige les profils du jeu (décision de Charles, 14 déc.).** Les profils avaient été écrits avec l'ancien modèle ; la consommation fondée sur le revenu, le niveau de vie et les habitudes les remplace. Ce que vend et achète chaque pays vient donc de ce calcul. Quatre profils changent : Irin n'exporte rien, car sans mer Bahari le bat sur toutes les côtes ; Agba vend du minerai et du charbon, pas de fer ; Miji ne vend pas ses biens de consommation, son industrie perdant face à Bahari ; Aarin fabrique ses outils et ses biens au lieu d'en importer 90 %.

## Commerce : propension à importer, raisons et routes (14 déc., modèle actuel)

La méthode suit l'ordre de Charles : comparer le prix local au prix rendu de chaque voisin, en tirer une propension à importer, la corriger par les raisons d'importer ou non, puis faire passer les flux par les régions, les routes, les cols et les ports, qui ont une capacité. Les valeurs marquées « mon choix » sont à corriger.

### Le fret de l'époque

| Trajet | 1860 | 1890 |
| --- | --- | --- |
| 6 000 km de mer, la tonne | 68 | 36 |
| 100 km de charrette, la tonne | 70 | 70 |
| Un sac de vivres (0,1 t) sur 6 000 km de mer | 6,8 (environ 13 % du prix rendu) | 3,6 |

6 000 km de mer coûtent autant que 100 km de charrette en 1860, et que 50 km en 1890 : le fret de mer baisse de moitié, la charrette ne bouge pas faute de rail. Les biens lourds pour leur valeur (bois de feu, charbon de bois, briques, charbon minéral) ne voyagent pas ; vivres, bœufs, huile et fer voyagent. Pertes en route : charbon de bois 20 %, briques 10 %, bœufs 5 %.

### Du prix à la propension

- Chaque pays compare les prix rendus : coût de production, plus fret, plus 8 % de marge.
- Le partage se fait en douceur (mon choix) : si l'import coûte 80 % du local, il prend 79 % du marché ; à prix égal, moitié-moitié. Un écart de 1 % ne tue pas une industrie.
- Un pays ne produit pas plus que ses terres ou ses gisements ne le permettent.
- Les paysans mangent leur grain : cette part reste locale (Aarin 56 %, Agba 10 % en 1860 et 34 % en 1890, les autres 3 à 15 %).
- Un pays n'exporte un bien que s'il couvre au moins 90 % de sa demande (biens de la terre) ou 50 % (biens des mines).

### Les raisons d'importer ou non (mon choix, à corriger)

- **Incapacité :** Visiwani sans fer ni bétail, Aarin sans huile ni poisson, Irin sans mer.
- **Politique publique :** droits de douane de Bahari 0, Miji 5 %, Visiwani 5 %, Aarin 10 %, Irin 10 %, Agba 20 %.
- **Produit stratégique :** Agba protège fer, outils et charbon (+40 %) et vivres (+30 %) ; Irin protège fer, outils, biens de consommation et savon (+25 %).
- **Diplomatie :** Agba ne commerce pas avec Bahari.
- **Marché octroyé :** Bahari a 10 % d'avantage à Visiwani.

### Régions et capacité des passages

Agba : côte 40 % de la population, à 10 km du port ; plateau 60 %, à 160 km derrière la montagne. Miji : côte et cité 85 %, vallées 15 % à 80 km. Aarin sort sur la mer par Rasi, Irin par Miji. Au-delà de la capacité, les flux sont coupés en proportion ; le volume coupé revient à la production locale jusqu'à son plafond, le reste est un manque.

| Passage (milliers de t par an) | Capacité 1860 / 1890 | Flux demandé 1860 / 1890 |
| --- | --- | --- |
| Port de Visiwani | 150 / 400 | 258 / 410 |
| Port d'Agba | 400 / 900 | 560 / 715 |
| Port de Miji | 600 / 1 500 | 610 / 1 123 |
| Port de Bahari | 4 000 / 8 000 | 916 / 1 799 |
| Route Aarin–Rasi | 70 / 120 | 185 / 420 |
| Col du milieu Aarin–Irin | 80 / 160 | 804 / 403 |
| Col Miji–Irin | 50 / 120 | 253 / 448 |
| Col Aarin–Miji | 30 / 60 | 46 / 20 |
| Frontière Agba–Aarin | 30 / 60 | 108 / 22 |
| Col Agba–Irin | 30 / 60 | 7 / 14 |
| Route Agba–Rasi | 50 / 100 | non utilisée |

### Qui survit, qui meurt (part locale de la demande, en %)

| Pays | 1860 | 1890 |
| --- | --- | --- |
| Visiwani | Huile 98, exporte 111 kt. Fer 0, bœufs 0 (manque 58). Vivres 40 (manque 15), biens 42, outils 42, savon 57. | Huile 90, exporte 130 kt. Biens 2, outils 3, vivres 14, savon 29 : ses ateliers meurent. |
| Agba | Vivres 28 (manque 28), fer 28, biens 42, outils 57, savon 66, briques 99. | Vivres 34, biens 37, outils 48, savon 54, fer 0. Sans les raisons : biens 16, outils 10, savon 26. Le plateau tient (biens 61, outils 76), la côte meurt. |
| Miji | Vivres 47, bœufs 29, fer 2, outils 22, biens 32, savon 51. | Vivres 5, fer 2, outils 17, biens 26, savon 39 : son port n'est plus saturé, l'import entre. |
| Aarin | Vivres 99, bœufs 100, biens 99, outils 91, fer 67. Manque poisson, huile, minerai. Voudrait exporter 770 kt de vivres, les routes en bloquent l'essentiel. | Vivres 88, fer 66, le reste près de 100. Exporte bœufs, minerai et vivres. |
| Irin | Vivres 75 (manque 17), manufactures 100. Doit importer un quart de ses vivres et voudrait 730 kt de grain moins cher (Aarin, lointain) ; les cols n'en passent qu'environ 90 kt. Huile 30 (manque 53), minerai 70 (manque 26). | Vivres 76 (manque 17 : voudrait importer 350 kt de grain, en reçoit 100), huile 30 (manque 49), manufactures 100. |
| Bahari | Biens 97, outils 75, fer 60, vivres 49, huile 10 (manque 32). | Biens 96, outils 61, fer 33, vivres 35. |

Le marché lointain vend environ 0,9 Mt de grain en 1860 et 1,9 Mt en 1890.

### Rasi au lancement (niveau 1, salaire 100) face à l'import le moins cher

| Bien | Coût local | Import le moins cher | Rapport |
| --- | --- | --- | --- |
| Vivres (sac) | 100 | 62 (lointain) | 0,62 |
| Bœuf | 380 | 163 (Aarin) | 0,43 |
| Huile de palme | 1 800 | 836 (Visiwani) | 0,46 |
| Biens de consommation | 20 | 4,5 (Bahari) | 0,23 |
| Fer | 2 060 | 294 (lointain) | 0,14 |
| Outils | 23,8 | 8,5 | 0,36 |
| Savon | 926 | 771 | 0,83 |
| Briques | 110 | 98 | 0,89 |

Rasi est moins cher sur le bois, le calcaire, le minerai, le charbon de bois et le bois scié.

### Lecture

- **Irin a une vraie demande de rail et de ports (Charles, 14 déc. 17h28 et 17h36) :** avec 4,5 millions d'habitants et des rendements plus hauts, il doit importer un quart de ses vivres (environ 260 kt de grain en 1860, 350 kt en 1890), et au prix du marché il en voudrait 730 kt en 1860. Ses cols n'en passent qu'environ 90 kt puis 100 kt : il lui manque 17 % de ses vivres. Il a donc intérêt aux projets et partenariats : rail, cols élargis, accès aux ports de Miji et de Rasi.
- **Les ateliers meurent sur les côtes et vivent à l'intérieur :** Visiwani, la côte d'Agba et Miji perdent face à Bahari et au lointain ; le plateau d'Agba, Aarin et Irin tiennent grâce à la charrette et aux cols. C'est le coût qui tue, les routes limitent ensuite l'import. Un port saturé protège un peu : en 1860 le transit d'Irin sature le port de Miji, mais ses ateliers tiennent à peine (fer 2, outils 22).
- **Au lancement, Rasi tient par ses leviers :** capacité du port et des routes, droits de douane, produits stratégiques. Ce sont les choix du joueur.
- **Projets de long terme :** route puis rail Aarin–Rasi ; port de Rasi comme sortie maritime d'Aarin et d'Irin (transit) ; rail ou cols élargis vers Irin, qui en est demandeur. Ce sont les propositions de commerce international.
- **Limites :** Rasi n'exporte pas dans ce calcul, il vend par les contrats du jeu ; pas de rail avant 1890.

## Décisions

Le lait par tête était une facilité de modélisation, et l'unité « vache productrice » a déjà été écartée (Charles, 13 décembre). La traite à la demande garde le cheptel comme unité : je la garde comme proposition pour la mise à jour du ranch.

- **Traite à la demande :** le ranch ne trait que le lait qui se vend, aux ménages ou à la laiterie ; le reste nourrit les veaux et devient du croît. Le cheptel se règle sur la viande et les bœufs, le lait suit.
- **Élagage des industries :** à faire ensuite, pour ne garder que les chaînes qui servent l'expérience du joueur.

### Choix mineurs que j'ai faits

- Tranches lues sur le revenu réel par unité de consommation, pas sur le poste seul.
- Prix de référence des biens prévus (sel 0,8 le kg, sucre 3, cotonnade 6 la tenue…), à caler quand chaque chaîne sera conçue.
- Viande des familles N à 4 kg par UC et par an : la demande des ménages passe de 7 à 4,2 kg par habitant. Les bœufs de trait (transport, fermes, bientôt mines) prennent le relais pour le cheptel.
- Poisson de la côte avec un plancher de 70 % qui ne bascule jamais vers la viande.
- Catégories du 22 novembre gardées, avec deux ajouts sans minimum vital : stimulants et services urbains.
