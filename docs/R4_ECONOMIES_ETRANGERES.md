# Lot R4 : les économies étrangères (21 novembre 2026)

Ta logique (message du 21 novembre), ce que fait l'archive, ce qui manque, et ce que je propose pour le code. Rien n'est codé.

## 1. Ta logique

Au départ, on avait attribué des consommations aux pays de façon arbitraire. Tu as corrigé en faisant le **profil de chaque pays** : ce qu'il consomme (sa **propension à consommer**, selon ce qu'il est et sa richesse) et ce qu'il achète dehors (sa **propension à importer**, selon ce qu'il produit). Le texte de chaque profil doit rester dans le code, à côté de ses chiffres.

| Pays | Qui il est | Consomme beaucoup | Importe | N'importe pas (produit ou exporte) |
|---|---|---|---|---|
| **Irin** | Nation sidérurgique, très grande et très peuplée ; industrialisée | vivres (quelle que soit sa productivité, sa population dépasse ses terres) ; énergie, bois, matériaux de construction (son industrie) | vivres, énergie, bois, matériaux de construction | fer, outils |
| **Agba** | L'ancienne puissance qui tenait Rasi ; centralisée et militarisée, penchant pour la métallurgie et l'armée (pas encore dans le jeu) | vivres, bœufs (sur pied : la viande ne s'exporte pas), planches, un peu d'énergie ; beaucoup de matières premières, mais moins qu'Irin | vivres, bœufs, planches, énergie | — |
| **Aarin** | Le pays du milieu, peu productif | produits finis ; vivres (autosuffisant en théorie, mais son élevage en consomme) ; **peu** d'outils | outils (**très fortement** : il n'en fait pas), vivres, produits finis | bétail |
| **Miji** | Les industries finales (pour l'instant le seul savon ; douze viendront) | toute la « base arrière » de son industrie | matériaux, matériaux de construction, bois, huile de palme (fortement) ; vivres (moyennement) | savon |
| **Visiwani** | L'île des plantations ; grosse exportatrice d'huile de palme, pas encore de savonnerie | tout | tout le reste (fortement) | huile de palme |
| **Bahari** | Forte démographie, riche, industrialisée | tout (fortement) | tout le reste | outils, savon (elle les exporte) |

## 2. Ce que fait l'archive

Pour chaque pays et chaque bien, chaque mois :

> importations = population × consommation de référence par habitant × **propension à consommer du pays** (`consumption`, de 0,62 pour Aarin à 1,30 pour Bahari) × effet de la richesse (PIB par habitant ÷ celui de 1860, à la puissance 0,35) × **besoin propre du pays pour ce bien** (`needMultipliers`) × **part importée** (1 − part produite sur place) ÷ 12

Puis Rasi en capte une part (relation, régularité des livraisons, route ouverte). L'archive garde aussi le PIB de chaque pays par secteur (agriculture, pêche, industrie, cultures d'exportation, mines, forêts, plus les services), sa croissance, ses migrations et le plafond des prêteurs : tout cela marche et se garde.

- **La propension à consommer est là**, sur deux niveaux : une pour le pays, et un multiplicateur par bien.
- **La propension à importer n'est pas un réglage.** Elle se déduit de la productivité du secteur auquel le bien appartient, par une seule formule pour tous (part produite = 0,12 + 0,82 × f ÷ (1 + f), f étant le facteur du secteur). Tous les biens d'un même secteur ont donc la même part importée : outils, savon, biens de consommation et fer sont tous « industrie ».

## 3. Ce qui manque ou contredit ta logique

1. **Des formules annoncées mais jamais appliquées.** Les commentaires de l'archive décrivent le besoin de construction qui grandit avec la richesse (`WEALTH_NEED`), les vivres mangés par le bétail (`livestockPerCapita`, `feedFoodTPerHeadYear`), et chaque pays a une liste de ce qu'il importe (`importNeeds`) et exporte (`exports`). **Aucune de ces données n'est lue par le jeu.**
2. **Bahari importe des outils et du savon** (environ 40 % de son besoin), alors qu'elle les exporte : outils, savon et biens de consommation partagent le même facteur « industrie ».
3. **Aarin** : un besoin d'outils multiplié par 1,8 (forte consommation) là où tu veux une consommation faible et une importation très forte ; et il **exporte** des vivres, là où tu veux qu'il en importe (pour son élevage), parce que les vivres du bétail ne sont pas appliqués.
4. **Agba** : l'archive pousse les outils (× 2,4), le charbon de bois (× 2) et le fer (× 1,8) ; toi, tu dis vivres, bœufs, planches et un peu d'énergie, la métallurgie et l'armée n'existant pas encore.
5. **Miji** : besoin de vivres multiplié par 1,8 (fort) là où tu veux une importation moyenne ; il exporte aussi poisson et biens de consommation, alors que tu ne lui donnes que le savon comme industrie finale pour l'instant.
6. **Populations** : l'archive avait changé Visiwani (1,1 million) et Miji (1,1 million) et ajouté Bahari (3,5 millions). Décidé le 21 novembre : celles de la vraie base (Visiwani 175 000, Agba 1,8 million, Miji 830 000, Aarin 1,5 million, Irin 6 millions). **Bahari n'en a pas dans la vraie base** : son marché y est fixe.
7. Le **bétail** (bœufs) n'existe qu'avec l'élevage (lot R5).

## 4. Ce que je propose pour le code

- **Un profil par pays** dans les données : ton texte (deux ou trois phrases, celles du tableau), puis, pour chaque famille de biens, **deux nombres** :
  - `consume` : la propension à consommer (1 = consommation de référence par habitant) ;
  - `import` : la part du besoin achetée à l'étranger (0 = il produit tout, ou exporte).
- **Familles** : vivres, bétail, poisson, bois brut, planches (bois scié), énergie (charbon de bois), matériaux de construction (calcaire, briques), fer, outils, savon, huile de palme, biens de consommation.
- **Traduction de tes mots en chiffres**, pour une première calibration : consommation forte 1,4, moyenne 1, faible 0,6 ; importation très forte 0,9, forte 0,7, moyenne 0,5, faible 0,3, nulle 0. Ce que tu n'as pas précisé prend « moyenne ». La page Relations extérieures affiche le texte et les deux nombres de chaque pays.
- **Garder de l'archive** : le PIB par secteur, la croissance, les migrations, le plafond des prêteurs tiré du PIB, l'effet de la richesse sur la consommation, la demande industrielle d'Irin (fer), la part que Rasi capte.
- **Appliquer ce que l'archive annonçait** : les vivres mangés par le bétail (ils font importer Aarin et Agba), et le besoin de construction qui grandit avec la richesse.
- **Les exportations d'un pays** = les familles où il n'importe rien ; elles serviront plus tard à la concurrence sur les marchés (pas dans ce lot).
- **Faire R4 après R5**, pour que le bétail existe.

## 5. Questions

1. **Population de Bahari** : 3,5 millions comme dans l'archive, ou une autre valeur (« forte démographie ») ?
2. D'accord pour les **deux nombres par famille** (consommer, importer) et le texte de chaque pays dans le code ?
3. D'accord pour faire **R4 après R5** (l'élevage) ?
