# V4 : les ports (conception en cours, 6 décembre 2026)

Statut : **conception, aucun code.** Lot de la phase 2 (avec l'export).

## Constat

- Quatre niveaux seulement : plage 25 t/semaine, quai sauvage 60 t, port initial 150 t, port agrandi 400 t (entrepôt 2 000 t). Rien au-delà : pour aller plus loin, on bâtit un autre port. La partie de l'auteur en a 5 en 10 ans (« il va falloir mieux construire le port », 5 décembre).
- Chaque petit port sature à son tour ; dockers, navires et charrettes se dispersent.

## Décisions de l'auteur

- **6 décembre** : « on peut spécialiser plutôt les quais d'un port » : un port a plusieurs **quais**, chacun spécialisé (import, export, polyvalent, et à terme par bien : huile, bois…), au lieu d'un port entier spécialisé.
- **6 décembre** : « le port est une question gouvernementale » : agrandir un port ou ajouter un quai est une décision du gouvernement (le joueur, par ses ministères), pas du district ni d'un automatisme.

- **6 décembre** : « il faut la longueur de plage pour décider de combien de quais nous ferons » : le nombre de quais d'un port est borné par la longueur de côte utilisable de sa case. Le jeu la calcule déjà : `coastM(c)` (`sim_space.js` : côtés de mer × `SPACE.coastKmPerSide` × part de côte selon le terrain, `SPACE.coastShare`). Proposition : un quai par tranche de côte (longueur d'un quai à fixer, par exemple 200 m), la fiche de la case et celle du port disent combien de quais la côte permet encore.
- **6 décembre** : l'interface « à la entreprise publique » : la page du port suit le modèle de la **fiche d'une entreprise publique** (en-tête avec les chiffres clés, panneaux côte à côte, un quai par carte, leviers sur place, détail au clic), pas une longue page qui défile.

- **6 décembre** : « on part sur du 100 m » : un quai fait 100 m en 1860 (poste pour un voilier ou un premier vapeur de 40 à 70 m) ; nombre de quais d'une case = côte utilisable (`coastM`) ÷ 100 m. « Après, on fera l'arbre de recherche et l'industrie navale » : l'allongement des quais (150 m vers 1900, 200 m vers 1950) viendra avec la recherche et les navires.

- **6 décembre, réponses point par point** :
  1. Un quai de 100 m débite **150 t par semaine** : accepté.
  2. Personnel : l'auteur s'étonne de « juste 10 personnes » pour 150 t ; proposition révisée : 1 Q (chef de quai) + 12 N dockers par quai de base (le port initial d'aujourd'hui a 1 Q + 6 N pour 150 t).
  3. Coût d'un quai : à proposer par rapport aux autres bâtiments (voir plus bas).
  4. **Spécialités** : import, export, et **par type de produit** (vrac, liquides, bois, caisses…) ; une spécialité par type **augmente la capacité** du quai pour ce type mais **demande plus de personnel**, selon le type.
  5. **Un quai permet 5 ha d'entrepôts** : la surface d'entrepôt du port est liée au nombre de quais.
  6. Les ports des parties en cours deviennent des quais (plage 0, quai sauvage 1 petit, port initial 1, port agrandi 3) : accepté.
  7. **Facturation** : le déchargement d'une marchandise se facture (à celui à qui elle appartient) ; plus tard, comme tout appartient à quelqu'un, des **surestaries** d'entreposage : une marchandise laissée sur le port jusqu'à sa revente paie un droit de stationnement : 2 semaines gratuites, puis **0,5 par tonne et par semaine** (facturé au propriétaire, versé au port) ; la Société n'en paie pas tant que le port lui sert d'entrepôt au démarrage (V4E) (validé par l'auteur le 6 décembre).
- **6 décembre** : « dans cette mise à jour logistique, il faut voir le **commerce terrestre avec le nord** » (routes de terre vers Agba, Aarin, Miji par les postes frontière) : à concevoir avec les ports et les charrettes.

- **6 décembre, précisions** : 5 ha d'entrepôts par quai = **5 niveaux d'entrepôt** par quai. Passé **6 mois**, la marchandise est **saisie et liquidée à 50 % du prix du marché** (l'auteur, 6 décembre : « on saisit et on revend »). Le **produit de la liquidation revient au port** (l'auteur, 7 décembre). Correction du 6 décembre : les 50 % sont le prix de liquidation, pas un plafond des surestaries.

## Catégories de quai (proposition, biens du jeu actuel)

Un quai polyvalent prend tout à son débit de base (150 t/semaine). Un équipement le spécialise dans une catégorie : son débit pour elle monte, il lui faut plus de dockers, et les autres catégories passent toujours, au débit de base.

| Catégorie | Biens | Équipement (1860) | Débit pour la catégorie | Dockers en plus |
|---|---|---|---|---|
| Vrac solide | minerai de fer, calcaire, argile, charbon de bois | trémies, tombereaux, pelles | +50 % | +6 N (le plus lourd à la main) |
| Matériaux empilés (l'auteur, 6 décembre) | briques (plus tard tuiles, carreaux, pierres taillées) | chaîne de manutention, aire d'empilage | +30 % (casse, à la main) | +6 N |
| Bois et barres (pièces longues) | bois brut, planches, fer en barres | grue à bras, parc à bois | +50 % | +4 N |
| Liquides | huile de palme (plus tard pétrole, vin…) | cuves, fûts, pompes à bras | +100 % (pompé, peu de main) | +2 N |
| Sacs | vivres, noix de palme | palans, magasin couvert | +50 % | +4 N |
| Caisses et ballots (l'auteur, 6 décembre : « les cartonnables ou caisses de bois ») | outils, biens de consommation, savon, peaux (en ballots), charrettes (démontées en caisses) | palans, hangar fermé | +50 % | +4 N |
| Bétail et passagers | bétail sur pied, colons, travailleurs sous contrat | passerelle, parc à bestiaux, abri (l'actuel quai des voyageurs) | ce quai compte en têtes, pas en tonnes | +2 N, 1 Q |

Les biens frais (poisson, viande, lait) ne s'échangent pas avec l'étranger aujourd'hui : pas de catégorie tant que la glace n'existe pas. En plus de la catégorie, un quai est réglé sur l'import, l'export ou les deux.

## Coût d'un quai (proposition, par rapport aux chantiers actuels)

Repères actuels : quai sauvage 30 t de planches et 5 outils (60 t/semaine) ; port initial 300 t de planches, 600 t de calcaire, 20 outils (150 t/semaine) ; agrandissement 300 t de planches, 1 000 t de calcaire, 120 t de briques, 40 outils (+250 t/semaine).
- **Quai en bois** (1860) : 100 t de planches, 10 outils ; entretien 2 t de planches par mois ; dure 15 ans.
- **Quai en pierre** : 150 t de planches, 500 t de calcaire, 40 t de briques, 15 outils ; entretien faible ; durable (un peu moins cher que le port initial d'aujourd'hui, qui portait aussi son entrepôt).
- **Spécialité par type** : un équipement (par exemple cuves pour les liquides, grue à bras pour le bois) : environ un tiers du prix du quai, +50 % de débit pour ce type, +4 N.
- **Entrepôts du port** (5 ha par quai) : au prix des entrepôts actuels, par niveaux.

## Proposition de la session maîtresse (à valider)

1. Un port grandit par **quais** : chaque quai ajouté donne du débit (proposition : +150 t/semaine), avec sa spécialité ; nombre de quais borné par la case (côte, surface).
2. L'**entrepôt du port** grandit à part (souvent lui qui bloque).
3. Un **équipement de quai** propre à un bien (cuves à huile, parc à bois) double le débit de ce quai pour ce bien.
4. La fiche du port dit ce qui bloque : quai, entrepôt, dockers ou charrettes, et les navires au mouillage.
5. Un **dossier au gouvernement** (Transports) quand un quai sature depuis plusieurs semaines : ajouter un quai, agrandir l'entrepôt, ou rien.

## Questions ouvertes

- Calendrier : phase 2 après les chantiers, ou tout de suite en parallèle de la bourse (fichiers différents) ?
