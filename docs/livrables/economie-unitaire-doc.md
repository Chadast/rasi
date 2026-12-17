# Rasi V4 : économie unitaire des produits

Dec 13, 2026 · @kpiki ninkada harey charles

Avec les décisions prises du 10 au 13 décembre, tous les biens de Rasi sont viables au départ, à condition de ne pas compter le transport. Rien n'est encore codé dans le jeu : ce document sert de référence pour le codage.

## Objet et méthode

- **Un bâtiment à la fois :** chaque site est modélisé seul, toutes choses égales par ailleurs, au niveau 1 et à l'effectif maximal.
- **Paliers :** le palier p veut dire que toutes les recherches des étapes 1 à p sont adoptées, avec une pratique complète.
- **Coût par unité :** salaires (N 100, Q 160), intrants, usure des outils, bœufs (ration de 0,2 sac par mois, 380 pièce, 8 ans de vie) et intérêt de 6 % sur le capital immobilisé.
- **Prix d'ouverture :** un bien produit dans le pays ouvre à son coût de production + 20 %, sauf les biens dont le prix suit une règle (vivres, huile, savon, fer).
- **Hors calcul :** le transport, le coût de construction des bâtiments et le prêt, qui relèvent d'autres chantiers.
- **Source :** le code du jeu au 8 décembre 2026 (version 20261351), lu sans modification.

## Économie unitaire de chaque bien au départ

Au palier 1, chaque bien couvre ses coûts ; seules la ferme vivrière et la palmeraie restent sous 10 % de marge. Le tableau suit l'ordre de la chaîne, de l'amont vers l'aval.

| Bâtiment | Bien (unité) | Coût par unité | Prix d'ouverture | Marge | À noter |
| --- | --- | --- | --- | --- | --- |
| Exploitation forestière | bois brut (t) | 11,3 | 13,5 | +20 % | Refusée à l'entrée par le transport, chantier à venir |
| Carrière | calcaire (t) | 8,5 | 10,2 | +20 % | Même limite de transport |
| Argilière | argile (t) | 10,1 | 12,2 | +20 % | Même limite de transport |
| Mine de fer | minerai (t) | 37,5 | 45 | +20 % | Même limite de transport ; personnel à revoir à part |
| Pêcherie | poisson (kg) | 0,98 | 1,18 | +20 % | Flux très tendu, périssable |
| Abattoir | viande (kg) | 3,05 | 3,66 | +20 % | Périssable comme le poisson |
| Ranch | lait (L) | 0,56 | 0,67 | +20 % | Effectif de départ et investissement lourd à revoir |
| Ferme vivrière | vivres (sac) | 96,3 | 100 | +3,9 % | Prix qui glisse de 100 à 40 avec la recherche |
| Palmeraie | régimes (t) | \~214 | \~229 | \~7 % | La noix suit le prix de l'huile |
| Huilerie | huile de palme (t) | \~1 580 | 1 800 | \~14 % | 1,8 fois le prix des vivres |
| Charbonnerie | charbon de bois (t) | 194 | 232 | +20 % | Coût vers 150 au palier 3 (fours en briques) |
| Bas fourneau | fer (t) | 1 958 | 2 325 | +19 % | 10 fois le prix du charbon |
| Forge | outils (caisse) | 44,7 | 54 | +20 % | 10 kg de fer par caisse ; caisse vers 18 après la recherche |
| Briqueterie | briques (millier) | 59,8 | 71,8 | +20 % | Avant : −15 %, argile payée à la parité d'import |
| Fosse de sciage | bois scié (t) | 30,4 | 36,5 | +20 % | Avant : bois payé 30 la tonne |
| Savonnerie | savon (t) | \~1 430 | 1 620 | \~13 % | 1,2 t par équipe de 3 ; 0,9 fois le prix de l'huile |

- Les coûts de l'amont sont ceux de 1860 ; la caisse d'outils à 54 au lieu de 28 y ajoute environ 1 %.
- Les chiffres marqués « \~ » sont estimés à partir du modèle de la chaîne de l'huile, en ajoutant la caisse à 54 ; ils sont à ±2 % près.

## Les sept défauts et leur correction

L'audit du 10 décembre a trouvé sept défauts ; chacun a reçu une décision entre le 11 et le 13 décembre.

| # | Défaut trouvé | Biens touchés | Décision |
| --- | --- | --- | --- |
| 1 | Production trop faible par ouvrier | Savon (40 kg par ouvrier et par mois) | Savonnerie à 1,2 t par mois pour une équipe de 3 |
| 2 | Prix du produit plus bas que ses propres intrants | Fer, savon, outils | Fer à 10 fois le prix du charbon ; savon à 0,9 fois le prix de l'huile ; 10 kg de fer par caisse d'outils au lieu de 30 |
| 3 | Intrants payés à la parité d'import, 2 à 4 fois leur coût local | Charbon, briques, bois scié, fer | Un bien produit dans le pays ouvre à son coût + 20 % ; pas de contrats de voisinage, le jeu choisit déjà ses contrats selon la distance |
| 4 | Le fonds de roulement est remboursé comme un prêt de construction | Tous les sites, surtout la ferme (30 par sac) | Séparer les deux prêts, dans le chantier capital |
| 5 | Arbres de recherche très inégaux (ferme ×14,7, palmeraie ×10,5, autres ×2 à ×7) | Vivres, régimes | Ferme et palmeraie refaites en capital contre travail |
| 6 | Part des outils irréaliste (1 % au départ, jusqu'à 80 % en fin d'arbre) | Tous | Plafonds en fin d'arbre : 30 %, 20 % ou 10 % selon le groupe |
| 7 | Pas de contremaître sous 10 ouvriers, donc pas de recherche | Forge, scierie, huilerie, savonnerie, briqueterie, carrière, pêcherie… | Accepté : un petit site se modernise une fois agrandi ; la ferme garde son contremaître |

La ration des bœufs de charrette n'est pas un défaut : le transport sera repris dans son propre chantier.

## Ferme vivrière et palmeraie : le capital remplace le travail

La ferme passe de 14 personnes à 4 sur 20 ha et le sac de vivres glisse de 100 à 40 ; la palmeraie reste portée par le travail, avec 1 cueilleur pour 4 ha au palier 10.

### Ferme vivrière (20 ha, plafond légal 60 ha)

| Palier | Recherche | Personnes | Caisses d'équipement par ha | Bœufs | Coût du sac | Prix du sac | Marge | Part des outils |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Sans recherche | 13 + 1 | 0 | 0 | 96,3 | 100 | 3,9 % | 9 % |
| 2 | Semences adaptées | 13 + 1 | 0 | 0 | 82,8 | 90,3 | 9,0 % | 8 % |
| 3 | Charrue attelée | 13 + 1 | 15 | 6 | 73,8 | 81,6 | 10,5 % | 16 % |
| 4 | Rotation et jachère | 13 + 1 | 18 | 6 | 66,9 | 73,7 | 10,1 % | 16 % |
| 5 | Outils attelés | 7 + 1 | 43 | 12 | 59,6 | 66,5 | 11,7 % | 30 % |
| 6 | Fumure | 7 + 1 | 48 | 12 | 51,0 | 60,1 | 18,0 % | 30 % |
| 7 | Sélection des variétés | 7 + 1 | 56 | 14 | 43,3 | 54,3 | 25,3 % | 30 % |
| 8 | Battage à manège | 5 + 1 | 56 | 16 | 36,7 | 49,0 | 33,6 % | 30 % |
| 9 | Petite hydraulique | 5 + 1 | 63 | 18 | 32,1 | 44,3 | 38,0 % | 30 % |
| 10 | Exploitation en blocs | 3 + 1 | 63 | 20 | 26,5 | 40,0 | 50,8 % | 32 % |

- Le « + 1 » est le contremaître : la ferme le garde jusqu'au palier 10, pour ne jamais retomber à 0.
- La caisse d'outils glisse de 54 à 18 au fil des paliers.
- Avec les outils plafonnés à 30 %, la marge monte à partir du palier 6 ; c'est la concurrence en jeu qui la fera baisser, sans toucher au prix de 40.
- Les 20 bœufs du palier 10 mangent environ 9 % de la récolte.

### Palmeraie (48 ha)

| Palier | Cueilleurs | Hectares par cueilleur | Coût de la tonne de régimes |
| --- | --- | --- | --- |
| 1 | 20 + 1 | 2,4 | 204 |
| 3 | 19 + 1 | 2,5 | 174 |
| 5 | 18 + 1 | 2,7 | 151 |
| 8 | 14 + 1 | 3,4 | 125 |
| 10 | 12 + 1 | 4,0 | 112 |

- Coûts calculés avec la caisse à 28 ; à 54, ils montent d'environ 4 % au départ.
- Le prix des régimes suit celui de l'huile : de 225 au palier 1 à 123 au palier 10.
- L'huile vaut 1,8 fois le prix des vivres à la tonne, et le savon 0,9 fois le prix de l'huile.

## Part des outils par groupe de secteurs

En fin d'arbre, les outils pèsent au plus 30 %, 20 % ou 10 % des coûts selon le groupe du bâtiment.

| Groupe | Bâtiments | Part des outils en fin d'arbre |
| --- | --- | --- |
| Outil-intensifs | Fosse de sciage, forge, bas fourneau, mine de fer, carrière, exploitation forestière, huilerie, ferme vivrière | 30 % |
| Moyens | Pêcherie, briqueterie, savonnerie, argilière | 20 % |
| Peu outillés | Palmeraie, abattoir, charbonnerie, ranch | 10 % |

- Au départ, l'usure reste celle du jeu (0,05 caisse par ouvrier et par mois) ; avec la caisse à 54, les outils pèsent environ 2,6 % des coûts.
- La part monte avec les caisses d'équipement que chaque recherche installe.
- Au codage, on corrige les secteurs qui dépassent leur plafond ou restent très en dessous, en ajustant ces caisses d'équipement.

## Ce qui reste hors de ce document

Trois sujets n'ont pas encore été regardés et formeront chacun un chantier à part :

- **Transport :** le charroi coûte environ 15 par tonne pour une demi-journée de piste, soit la moitié du prix du bois, de l'argile ou du calcaire ; c'est lui qui bloque la forêt, la carrière, l'argilière et la mine de fer à l'entrée du privé.
- **Construction des bâtiments :** son coût n'a pas été recalculé avec les nouveaux prix (briques, bois scié, outils).
- **Huile comme aliment :** la demande d'huile des ménages n'est sans doute pas prise en compte partout dans le moteur.

Les fichiers de calcul sont dans le dossier rasi-v4 du projet : `synthese_problemes.md`, `economie_unitaire.csv` et `modele/ferme_finale.json`.
