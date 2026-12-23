# Arbres de recherche (validés par l’auteur le 30 novembre 2026)

Les arbres complets des 16 bâtiments du jeu, palier par palier. Source : la page « Arbres de recherche » publiée pour l’auteur et validée telle quelle ; base : son classeur `Audit_transversal_RASI_arbres_recherche.xlsx` (Téléchargements, 17 novembre). Le code se fait au lot BV4-6 (`docs/PLAN_REPRISE.md`). Les chiffres sont des propositions, à caler au code sur la partie de l’auteur.

**Règles** :

- **Seulement les bâtiments existants.** Un palier qui apporte un produit nouveau ou qui demande un nouveau bâtiment est en attente (liste en bas). Il est remplacé dans l’arbre par un procédé que le bâtiment d’aujourd’hui peut adopter.
- **Le palier 1** est ce qu’on sait faire en 1860 : on ne le cherche pas.
- **Les recherches déjà en jeu gardent leur effet**, sauf les paliers 8 et 10 de la palmeraie (« changé »).
- **Main-d’œuvre** : les postes du site sont divisés par le facteur et la production par ouvrier multipliée d’autant ; le site produit autant avec moins de monde.
  - Plancher : au niveau 10, un site garde au moins 15 à 20 personnes, et l’adoption demande toujours un Q ou un T.
  - Ferme : 110 postes au niveau 10, 22 à la fin (÷ 5, 1 ouvrier pour 5 ha). Palmeraie : 110, puis 22 (÷ 5). Exploitation forestière : 55, puis 27 (÷ 2).
- **Coût et durée** : ils montent avec le palier, de ×1 au palier 2 à ×5 au palier 10 (×1, 1,5, 2, 2,5, 3, 3,5, 4, 4,5, 5), sur la base de la première recherche de l’arbre.
- **Sortes** : rendement (production par ouvrier), intrants (intrant par unité produite), main-d’œuvre, élevage (têtes par hectare, croît, vivres par tête, lait par tête, viande par tête), forêt (rotation, bois par hectare).

## Cultures et élevage

### Cultures vivrières (Ferme vivrière)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Houe et semis à la main | départ | 1 ha par ouvrier ; 0,83 t de vivres par ouvrier et par mois | |
| 2 | Semences adaptées au climat | rendement | +15 % | existe |
| 3 | Charrue attelée | rendement | +25 % (demande un ranch) | existe |
| 4 | Rotation et jachère | rendement | +10 % | existe |
| 5 | Outils attelés : herse, semoir, sarcleuse | main-d’œuvre | postes ÷ 2 (2 ha par ouvrier) | nouveau |
| 6 | Fumure : fumier des ranchs, compost | rendement | +15 % | nouveau |
| 7 | Sélection des variétés, champs d’essais | rendement | +20 % | nouveau |
| 8 | Battage et décorticage à manège | main-d’œuvre | postes ÷ 1,5 (3 ha par ouvrier) | nouveau |
| 9 | Petite hydraulique : drainage, rigoles, bas-fonds | rendement | +15 % | nouveau |
| 10 | Exploitation en blocs : attelages en équipes, calendrier des travaux | main-d’œuvre | postes ÷ 1,7 (5 ha par ouvrier) | nouveau |

Au palier 10 : production par hectare ×2,5 par rapport à 1860 ; 5 ha par ouvrier.

### Troupeau (Ranch)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Pâturage libre, bêtes locales | départ | 3 têtes par hectare ; croît de 30 % par an | |
| 2 | Gestion des pâturages : feux réglés, mise en défens | élevage | +10 % de têtes par hectare | nouveau |
| 3 | Points d’eau et parcours : puits, mares | élevage | +10 % de têtes par hectare | nouveau |
| 4 | Soins de base : détiquage, isolement des malades | élevage | croît +10 % | nouveau |
| 5 | Pâturage tournant : parcs et clôtures | élevage | +15 % de têtes par hectare | nouveau |
| 6 | Choix des reproducteurs | élevage | croît +10 % | nouveau |
| 7 | Vaccination : peste bovine, péripneumonie | élevage | croît +15 % | nouveau |
| 8 | Réserves de saison sèche : foin, fourrage | élevage | vivres par tête −20 % | nouveau |
| 9 | Conduite du troupeau : lots par âge, sevrage, réforme | élevage | croît +10 % | nouveau |
| 10 | Élevage extensif organisé | élevage | +15 % de têtes par hectare | nouveau |

Au palier 10 : environ 4,8 têtes par hectare au lieu de 3 ; croît d’environ 46 % par an au lieu de 30 % ; 20 % de vivres en moins par tête.

### Lait (Ranch)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Traite à la main, veau sous la mère | départ | 36 litres par tête et par mois | |
| 2 | Traite réglée : heures fixes, deux traites | élevage | lait +10 % | nouveau |
| 3 | Abris et parcs de nuit | élevage | lait +5 % | nouveau |
| 4 | Propreté de la traite : récipients, filtrage | élevage | lait +5 % | nouveau |
| 5 | Compléments de saison sèche | élevage | lait +15 %, vivres par tête +10 % | nouveau |
| 6 | Choix des laitières | élevage | lait +15 % | nouveau |
| 7 | Rations réglées | élevage | lait +10 %, vivres par tête −10 % | nouveau |
| 8 | Laiterie de ferme : bidons, refroidissement à l’eau | élevage | lait +5 % | nouveau |
| 9 | Croisements laitiers : taureaux importés | élevage | lait +15 % | nouveau |
| 10 | Troupeau laitier conduit | élevage | lait +10 % | nouveau |

Au palier 10 : environ 84 litres par tête et par mois au lieu de 36 (×2,3).

### Viande (Abattoir)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Abattage sur aire de terre | départ | 130 kg de viande par tête ; 12 têtes par équipe et par mois | |
| 2 | Aire d’abattage pavée et lavée | rendement | +10 % | nouveau |
| 3 | Couteaux, crochets, saignée réglée | rendement | +15 % | nouveau |
| 4 | Palans et rails de découpe | rendement | +15 % | nouveau |
| 5 | Abats récupérés | élevage | viande par tête +10 % | nouveau |
| 6 | Parc d’attente nourri : bêtes reposées | élevage | viande par tête +10 % | nouveau |
| 7 | Inspection des viandes : moins de saisies | élevage | viande par tête +5 % | nouveau |
| 8 | Postes de travail en chaîne | rendement | +20 % | nouveau |
| 9 | Salage des morceaux invendus : moins de pertes | élevage | viande par tête +5 % | nouveau |
| 10 | Abattoir organisé : eau, hygiène, évacuation | rendement | +15 % | nouveau |

Au palier 10 : production par ouvrier ×2 ; environ 175 kg de viande par tête au lieu de 130.

## Pêche

### Pêche côtière (Pêcherie)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Pirogue et filets de fibres | départ | 112 kg par pêcheur et par mois | |
| 2 | Filets de coton | rendement | +20 % | existe |
| 3 | Organisation des équipages | rendement | +10 % | existe |
| 4 | Pirogue à voile | rendement | +25 % | existe |
| 5 | Capture professionnelle optimisée | rendement | +15 % | existe |
| 6 | Sennes de plage : filets tirés du rivage | rendement | +15 % | nouveau |
| 7 | Grandes pirogues de mer : bordées, plus de rameurs | rendement | +15 % | nouveau |
| 8 | Poisson gardé frais : paniers, ombre, sel au débarquement | rendement | +10 % (moins de poisson perdu) | nouveau |
| 9 | Calendrier des pêches : saisons, zones, repos des fonds | rendement | +10 % | nouveau |
| 10 | Flottille côtière organisée : patrons, entretien des pirogues | rendement | +10 % | nouveau |

Au palier 10 : environ 3,3 fois plus de poisson par pêcheur qu’en 1860.

## Bois

### Sylviculture (Exploitation forestière)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Connaissance des peuplements et des sols | départ | la forêt coupée ne repousse pas | |
| 2 | Entretien des peuplements : dégagements, éclaircies | forêt | bois par hectare +5 % | nouveau |
| 3 | Choix des semenciers : arbres porte-graines gardés | forêt | bois par hectare +5 % | nouveau |
| 4 | Pépinières forestières | forêt | bois par hectare +5 % | nouveau |
| 5 | Sylviculture : la forêt se régénère | forêt | repousse, rotation de 30 ans | existe |
| 6 | Inventaire forestier : arbres utiles comptés par parcelle | forêt | bois par hectare +10 % | nouveau |
| 7 | Essences à croissance rapide : teck, fromager | forêt | rotation 30 → 25 ans | nouveau |
| 8 | Pare-feux, lutte contre les feux de brousse | forêt | bois par hectare +10 % | nouveau |
| 9 | Régénération en lignes : plants repiqués | forêt | rotation 25 → 20 ans | nouveau |
| 10 | Aménagement forestier : plan de coupe par parcelle | forêt | bois par hectare +10 % | nouveau |

Au palier 10 : rotation de 20 ans au lieu de 30 ; environ +55 % de bois par hectare.

### Exploitation forestière (Exploitation forestière)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Abattage et débardage à bras | départ | 9 t de bois brut par bûcheron et par mois | |
| 2 | Haches et coins de qualité | rendement | +15 % | existe |
| 3 | Débardage par bœufs | rendement | +20 % | existe |
| 4 | Scie passe-partout | rendement | +10 % | existe |
| 5 | Pistes de débardage, coupes par parcelle | rendement | +10 % | nouveau |
| 6 | Outils d’abattage spécialisés : haches à double tranchant, tourne-billes | rendement | +10 % | nouveau |
| 7 | Treuils de débardage à bras et à bœufs | main-d’œuvre | postes ÷ 1,5 | nouveau |
| 8 | Glissoirs et chemins de schlitte | rendement | +10 % | nouveau |
| 9 | Équipes spécialisées : abatteurs, débardeurs, tronçonneurs | rendement | +10 % | nouveau |
| 10 | Voie légère de débardage : rails posés, wagonnets tirés par bœufs | main-d’œuvre | postes ÷ 1,33 | nouveau |

Au palier 10 : postes ÷ 2 ; bois par bûcheron environ ×4,4.

### Sciage (Fosse de sciage)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Sciage de long à la fosse | départ | 15 t de planches par équipe et par mois ; 1,25 t de bois brut par tonne | |
| 2 | Scies trempées | rendement | +15 % | existe |
| 3 | Débit rationnel des grumes | intrants | bois brut −15 % | existe |
| 4 | Chevalets de sciage : grume levée au lieu de la fosse | rendement | +15 % | nouveau |
| 5 | Affûtage et avoyage réglés : un affûteur par atelier | rendement | +10 % | nouveau |
| 6 | Pièces aux mesures fixes : moins de reprises | rendement | +5 % | nouveau |
| 7 | Manutention des grumes : rouleaux et leviers | rendement | +10 % | nouveau |
| 8 | Scie de long à cadre | rendement | +20 % | nouveau |
| 9 | Séchage à l’air sous abri : moins de planches refusées | rendement | +5 % | nouveau |
| 10 | Atelier de sciage organisé | rendement | +15 % | nouveau |

Au palier 10 : environ ×2,4 par équipe. Le bois brut reste à 1,06 t par tonne de planches : on ne peut pas tirer plus de planches que de bois.

### Charbon de bois (Charbonnerie)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Meules de terre | départ | 6 t de bois brut pour 1 t de charbon ; 1 t par ouvrier et par mois | |
| 2 | Meules couvertes | intrants | bois brut −20 % (venait de l’arbre de l’exploitation forestière) | déplacé |
| 3 | Fours à charbon en briques | rendement | +15 %, bois brut −15 % (idem) | déplacé |
| 4 | Bois choisi et séché à l’avance | intrants | bois brut −10 % | nouveau |
| 5 | Conduite de la cuisson : évents, veille de nuit | rendement | +10 % | nouveau |
| 6 | Fours plus grands, chargés par le haut | rendement | +15 % | nouveau |
| 7 | Fours en batterie : un charbonnier, plusieurs fours | rendement | +15 % | nouveau |
| 8 | Fines et poussiers récupérés | intrants | bois brut −5 % | nouveau |
| 9 | Fours métalliques démontables | rendement | +15 % | nouveau |
| 10 | Cornues de carbonisation | intrants | bois brut −15 % (goudron et esprit de bois : en attente) | nouveau |

Au palier 10 : environ 3 t de bois brut par tonne de charbon au lieu de 6 ; production par ouvrier environ ×1,9.

## Carrières et terres

### Calcaire (Carrière de calcaire)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Pic et masse | départ | 12 t de calcaire par ouvrier et par mois | |
| 2 | Poudre de mine | rendement | +25 % | existe |
| 3 | Treuils et plans inclinés | rendement | +20 % | existe |
| 4 | Exploitation en gradins | rendement | +15 % | nouveau |
| 5 | Barres à mine et coins d’acier (achetés comme outils) | rendement | +10 % | nouveau |
| 6 | Rails et wagonnets poussés à bras | rendement | +15 % | nouveau |
| 7 | Forage au fleuret à deux hommes | rendement | +15 % | nouveau |
| 8 | Chèvres et grues à bras | rendement | +10 % | nouveau |
| 9 | Tir réglé : charges mesurées | rendement | +10 % | nouveau |
| 10 | Carrière organisée : plan d’exploitation, équipes | rendement | +10 % | nouveau |

Au palier 10 : environ 3,3 fois plus de pierre par ouvrier.

### Argile (Carrière d’argile)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Pelle et panier | départ | 10 t d’argile par ouvrier et par mois | |
| 2 | Bancs repérés à la tarière | rendement | +10 % | nouveau |
| 3 | Louchets et bêches à argile | rendement | +15 % | nouveau |
| 4 | Fosses vidées de leur eau : rigoles, seaux | rendement | +10 % | nouveau |
| 5 | Brouettes et planches de roulage | rendement | +15 % | nouveau |
| 6 | Extraction en gradins | rendement | +10 % | nouveau |
| 7 | Argile mise à pourrir sous abri, prête à l’avance | rendement | +10 % | nouveau |
| 8 | Rails et wagonnets | rendement | +15 % | nouveau |
| 9 | Broyeur à manège | rendement | +15 % | nouveau |
| 10 | Argilière organisée | rendement | +10 % | nouveau |

Au palier 10 : environ 2,8 fois plus d’argile par ouvrier.

### Briques (Briqueterie)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Moulage à la main, cuisson en tas | départ | 20 000 briques par équipe et par mois | |
| 2 | Moules multiples | rendement | +20 % | existe |
| 2 | Four à feu continu | intrants | bois brut −30 % | existe |
| 3 | Aires de séchage couvertes : moins de briques fendues | rendement | +10 % | nouveau |
| 4 | Moulage à la table : sable, frappe | rendement | +15 % | nouveau |
| 5 | Malaxeur à manège | rendement | +15 % | nouveau |
| 6 | Enfournement et cuisson réglés | intrants | bois brut −10 % | nouveau |
| 7 | Presse à briques à bras | rendement | +20 % | nouveau |
| 8 | Séchoirs à claire-voie | rendement | +10 % | nouveau |
| 9 | Tri des briques : moins de rebuts | intrants | argile −10 % | nouveau |
| 10 | Briqueterie en flux | rendement | +15 % | nouveau |

Au palier 10 : environ ×2,6 par équipe ; environ 37 % de bois et 10 % d’argile en moins par brique.

## Mines, fer et outils

### Mine de fer (Mine de fer)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Exploitation artisanale | départ | 3 t de minerai par ouvrier et par mois | |
| 2 | Organisation des chantiers miniers | rendement | +20 % | existe |
| 3 | Boisage des galeries | rendement | +10 % | nouveau |
| 4 | Puits et treuils à bras | rendement | +15 % | nouveau |
| 5 | Tri du minerai au carreau | rendement | +10 % | nouveau |
| 6 | Fleuret et poudre | rendement | +15 % | nouveau |
| 7 | Rails et wagonnets de mine | rendement | +15 % | nouveau |
| 8 | Exhaure : pompes à bras et à manège | rendement | +10 % | nouveau |
| 9 | Aérage et lampes de sûreté | rendement | +10 % | nouveau |
| 10 | Mine organisée : plan des galeries, postes | rendement | +10 % | nouveau |

Au palier 10 : environ 3 fois plus de minerai par mineur.

### Bas fourneau (Bas fourneau)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Bas fourneau, réduction directe | départ | 2,5 t de minerai et 6 t de charbon pour 1 t de fer ; 1,5 t par équipe et par mois | |
| 2 | Maîtrise de la fonte et du fer en barre | rendement | +20 %, minerai −8 %, charbon −17 % | existe |
| 3 | Soufflets à double effet | rendement | +20 % | existe |
| 3 | Grillage du minerai | intrants | minerai −15 %, charbon −10 % | existe |
| 4 | Cuve surélevée | rendement | +15 %, charbon −10 % | nouveau |
| 5 | Soufflerie à manège | rendement | +15 % | nouveau |
| 6 | Cuve en briques réfractaires | intrants | charbon −10 % | nouveau |
| 7 | Marteau à bascule pour la loupe | rendement | +15 % | nouveau |
| 8 | Scories riches refondues | intrants | minerai −10 % | nouveau |
| 9 | Vent chauffé | intrants | charbon −15 % | nouveau |
| 10 | Fonderie organisée : charges pesées | rendement | +10 % | nouveau |

Au palier 10 : environ 3,1 t de charbon et 1,8 t de minerai par tonne de fer au lieu de 6 et 2,5.

### Outils (Forge)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Forge et outils traditionnels | départ | 14 caisses d’outils par équipe et par mois ; 30 kg de fer par caisse | |
| 2 | Outils en fonte | rendement | +15 %, fer −7 % | existe |
| 3 | Étampes et gabarits | rendement | +20 % | existe |
| 4 | Récupération des chutes | intrants | fer −15 % | existe |
| 5 | Trempe et revenu réglés | rendement | +10 % | nouveau |
| 6 | Martinet à manège | rendement | +20 % | nouveau |
| 7 | Calibres et modèles standard | rendement | +15 % | nouveau |
| 8 | Meules à pédale, affûtage | rendement | +10 % | nouveau |
| 9 | Atelier à postes : forge, trempe, emmanchage | rendement | +15 % | nouveau |
| 10 | Forge en série | rendement | +15 %, fer −5 % | nouveau |

Au palier 10 : environ ×3 caisses par équipe ; environ 25 % de fer en moins par caisse.

## Palmier

### Palmeraie (Palmeraie)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Palmeraies naturelles | départ | 0,55 t de noix par ouvrier et par mois | |
| 2 | Techniques de récolte | rendement | +10 % | existe |
| 3 | Entretien des palmeraies | rendement | +10 % | existe |
| 4 | Sélection des plants | rendement | +10 % | existe |
| 5 | Pépinières | rendement | +5 % | existe |
| 6 | Plantations organisées | rendement | +15 % | existe |
| 7 | Gestion agronomique | rendement | +10 % | existe |
| 8 | Exploitation mécanisée : voies légères, chariots | main-d’œuvre | postes ÷ 2 (au lieu de +15 %) | changé |
| 9 | Gestion intensive | rendement | +15 % | existe |
| 10 | Agro-industrie de plantation | main-d’œuvre | postes ÷ 2,5 (au lieu de +10 %) | changé |

Au palier 10 : postes ÷ 5 ; production de la palmeraie environ ×2.

### Huilerie (Huilerie)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Extraction traditionnelle : foulage | départ | 6,67 t de noix par tonne d’huile ; 3 t par équipe et par mois | |
| 2 | Pressoir à vis | rendement | +25 % | existe |
| 3 | Clarification de l’huile | rendement | +10 % | existe |
| 3 | Préparation des fruits | intrants | noix −6 % | existe |
| 4 | Pressage mécanisé | rendement | +40 %, noix −9 % | existe |
| 5 | Égrappoir à manège (à la place de la séparation des noyaux, en attente) | rendement | +15 % | nouveau |
| 6 | Malaxeur-digesteur : fruits chauffés avant la presse (à la place de l’huile de palmiste) | intrants | noix −5 % | nouveau |
| 7 | Valorisation des résidus | intrants | bois brut −60 % | existe |
| 8 | Décanteurs en série (à la place de la potasse des cendres) | rendement | +10 % | nouveau |
| 9 | Huilerie intégrée | rendement | +40 %, noix −7 %, bois −10 % | existe |
| 10 | Complexe agro-industriel | rendement | +20 %, noix −3 %, bois −5 % | existe |

Au palier 10 : environ ×4 d’huile par équipe ; environ 27 % de noix (près de 4,9 t par tonne d’huile) et 66 % de bois en moins.

### Savonnerie (Savonnerie)

| Palier | Recherche | Sorte | Effet | État |
|---|---|---|---|---|
| 1 | Savonnerie artisanale | départ | 0,12 t de savon par équipe et par mois | |
| 2 | Lessive de cendres réglée (la potasse faite sur place, pas vendue) | intrants | bois brut −10 % | nouveau |
| 3 | Maîtrise de la saponification | rendement | +20 %, huile −8 % | existe |
| 4 | Formulation | rendement | +15 %, huile −7 % | existe |
| 5 | Équipements de cuisson | rendement | +15 %, bois −30 %, charbon −30 % | existe |
| 6 | Savonnerie semi-mécanisée | rendement | +50 % | existe |
| 7 | Pains moulés et séchés sur claies (à la place du savon au palmiste) | rendement | +10 % | nouveau |
| 8 | Production mécanisée | rendement | +60 %, huile −5 % | existe |
| 9 | Intégration des approvisionnements | intrants | bois −10 %, charbon −10 % | existe |
| 10 | Savonnerie industrielle | rendement | +60 %, huile −5 % | existe |

Au palier 10 : environ ×6,7 par équipe ; environ 23 % d’huile en moins par tonne de savon.

## Ajouts du 23 décembre 2026

Arbres proposés avec les règles des autres (paliers 2 à 10), à comparer avec ceux de l’auteur.

### Produits laitiers (ELE-04, laiterie)

| Palier | Technique | Effet |
|---|---|---|
| 2 | Récipients ébouillantés, linges propres | 5 % de lait en moins |
| 3 | Cave fraîche et bassins d’eau | 5 % de lait en moins |
| 4 | Baratte à manivelle | +15 % par équipe |
| 5 | Postes réglés : trempe, moulage, égouttage | +10 % par équipe |
| 6 | Présure dosée | 5 % de lait en moins |
| 7 | Presse à caillé | +15 % par équipe |
| 8 | Cave d’affinage | 5 % de lait en moins |
| 9 | Écrémeuse à bras | +15 % par équipe, 10 % de lait en moins |
| 10 | Laiterie organisée : collecte, pesée, analyse | +15 % par équipe |

### Charbon minéral (MIN-05, mine de charbon)

| Palier | Technique | Effet |
|---|---|---|
| 2 | Chambres et piliers | +10 % par équipe |
| 3 | Boisage des tailles | +10 % par équipe |
| 4 | Puits et treuils à bras | +15 % par équipe |
| 5 | Criblage au carreau | +10 % par équipe |
| 6 | Fleuret et poudre | +15 % par équipe |
| 7 | Rails et berlines | +15 % par équipe |
| 8 | Exhaure : pompes à manège | +10 % par équipe |
| 9 | Aérage et lampes de sûreté | +10 % par équipe |
| 10 | Mine organisée : plan des tailles, postes | +10 % par équipe |

## En attente

**Produits nouveaux** :

- le vin de palme et les alcools (tout l’arbre de la distillation, PAL-04) ;
- l’huile de palmiste et la potasse vendue ;
- les céramiques, la chaux et le ciment ;
- l’acier et la fonte moulée ;
- les engrais minéraux ;
- le beurre, le fromage et le suif ;
- le goudron et l’esprit de bois ;
- le carburant.

**Bâtiments nouveaux** :

- la scierie mécanique et le haut fourneau ;
- la pêche au large, la pisciculture, les fumoirs, les salaisons et la conserverie ;
- le four à chaux et le concasseur ;
- les machines à vapeur ;
- la ferme motorisée.

La reconstruction d’un site par la modernisation est elle aussi en pause.
