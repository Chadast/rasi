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

## Proposition de la session maîtresse (à valider)

1. Un port grandit par **quais** : chaque quai ajouté donne du débit (proposition : +150 t/semaine), avec sa spécialité ; nombre de quais borné par la case (côte, surface).
2. L'**entrepôt du port** grandit à part (souvent lui qui bloque).
3. Un **équipement de quai** propre à un bien (cuves à huile, parc à bois) double le débit de ce quai pour ce bien.
4. La fiche du port dit ce qui bloque : quai, entrepôt, dockers ou charrettes, et les navires au mouillage.
5. Un **dossier au gouvernement** (Transports) quand un quai sature depuis plusieurs semaines : ajouter un quai, agrandir l'entrepôt, ou rien.

## Questions ouvertes

- Calendrier : phase 2 après les chantiers, ou tout de suite en parallèle de la bourse (fichiers différents) ?
