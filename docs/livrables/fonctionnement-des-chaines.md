# Rasi V4 : fonctionnement des chaînes

Dec 16, 2026 · @kpiki ninkada harey charles

Coton, sucre, sel et poisson s'activent ensemble, parce que les champs ne servent aujourd'hui qu'aux vivres, ce qui n'est pas réel. Cette note explique chaque chaîne, le partage des terres qui en découle, et les grandes demandes qui restent sans chaîne.

La refonte vers une économie informelle et formelle (techniques et façons de produire) n'est pas prise en compte ici. Ce qui s'en approche le plus est déjà noté dans le fil concept : les industries en 4 niveaux (indépendants, petites, moyennes, grands groupes), pour la refonte future.

Tous les chiffres sont des premiers réglages, à coder plus tard dans une discussion à part.

## Règles communes

Chaque étage d'une chaîne est un bâtiment qui vend au suivant au prix coût + marge. Un étage seul reste rentable dès le lancement.

- **Paliers 1 à 10 :** chaque recherche fait monter la production par ouvrier. Le prix baisse au même rythme que le coût.
- **Salaire :** base 100 par mois-homme, comme le reste du modèle.
- **Ce qui ne voyage pas reste au champ :** la canne se gâte en un ou deux jours, donc la sucrerie est au bord des champs. Le coton est égrené sur place, seule la fibre voyage.
- **Le marché décide :** un pays qui produit plus cher que son voisin achète chez lui, dans la limite du fret et des passages.
- **Marge et travail :** le goulot d'une chaîne, c'est le travail. Là où le travail est intense, l'étage prend une large marge (40 %) ; elle se comprime vers 10 % quand il s'industrialise (Charles, 16 déc.). Sans autre précision, un étage vend à coût + 20 %.

## Chaîne coton

La tenue part très chère (33 au palier 1) et finit presque gratuite (2,6 au palier 10). La valeur est d'abord au champ, puis glisse vers le tissage, puis finit dans la confection.

1. **Champ de coton (plaine) :** cueille et égrène sur place. 3 kg de coton graine donnent 1 kg de fibre. Les gains viennent tôt : égreneuse, puis meilleurs rendements.
2. **Tissage (plaine, bourgs) :** file et tisse. 1,1 kg de fibre par kg de cotonnade. Les gains arrivent au milieu de l'arbre : rouet, puis métiers et filature.
3. **Confection (bourgs) :** coud la tenue avec 0,4 kg de cotonnade. Elle absorbe aussi le cuir de la tannerie. Gains tardifs et limités (machine à coudre). Au palier 1 sa marge n'est que de 8 %, à peine rentable ; elle monte à 20 % au palier 10. Champ et tissage, eux, suivent la règle du travail : 40 % de marge tant qu'ils sont manuels, 10 % une fois mécanisés.

| Palier | Fibre par ouvrier-mois | Cotonnade par ouvrier-mois | Tenues par ouvrier-mois | Prix de la tenue | Valeur au champ | Valeur au tissage | Valeur à la confection |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 4,5 kg | 9 kg | 40 | 33 | 46 % | 39 % | 15 % |
| 3 | 13 kg | 9 kg | 41 | 18,7 | 27 % | 49 % | 24 % |
| 5 | 34 kg | 15 kg | 46 | 10,7 | 19 % | 47 % | 34 % |
| 7 | 83 kg | 71 kg | 56 | 4,4 | 19 % | 22 % | 60 % |
| 10 | 300 kg | 110 kg | 90 | 2,6 | 9 % | 23 % | 68 % |

Le champ mène au palier 1, le tissage du palier 2 au palier 5, la confection dès le palier 6.

Ce que ça change ailleurs : le panier compte aujourd'hui la tenue à 6, ce qui correspond au palier 6. Avec une tenue à 33, les ménages pauvres en achètent moins, et un pays plus avancé (Bahari, vers le palier 8) vend sa cotonnade moins cher que le tissage local. Le marché tranche : la confection locale peut coudre de la cotonnade importée.

### Deux gammes de vêtements

Les chaussures n'existent pas dans le jeu (Charles, 16 déc. 10h18) : elles sortent du panier. À la place, le vêtement a deux gammes. Elles partagent le champ et le tissage ; la confection de la gamme fine est un métier à part (haute couture), sans production de masse.

|  | Gamme courante | Gamme fine |
| --- | --- | --- |
| Objet | tenue de cotonnade de tous les jours | tenue de fête, teinte et brodée, avec du cuir (ceinture, sandales, sac) |
| Matière | 0,4 kg de cotonnade | 0,4 kg de cotonnade, la même que la gamme courante, et 0,3 kg de cuir de la tannerie |
| Confection | temps de base | à la main, environ 9 fois le temps de base (coupe, broderie, cuir) ; arbre haute couture à part, qui gagne au plus 20 % de temps |
| Prix local, palier 1 → 10 | 33 → 2,6 | environ 80 → 40, jamais abordable (la main-d'œuvre suit les salaires) |
| Prix au panier | 6 | 25 (importée au départ) |
| Demande | tout le monde, 3 à 5 tenues par adulte et par an | diffusion selon le revenu : la moitié des ménages en a quand leur revenu mensuel vaut 1,5 fois le prix d'une tenue ; 0,5 à 4 tenues par adulte équipé, gardées 5 ans |

Mes chiffres. La gamme fine remplace la ligne « étoffes fines importées » du panier. Charles (16 déc. 10h39) : elle ne doit jamais devenir abordable, donc pas de production de masse, avec un arbre de haute couture séparé de la couture normale.

Résultats 1860 (calcul à part, pas encore dans le modèle) :

- **Gamme courante :** 49 M de tenues par an, 3 par adulte à Aarin et à Visiwani, 5 à Bahari.
- **Gamme fine :** 3,2 M de tenues par an (4,5 M avant la correction du prix). 42 % des adultes de la zone en ont : 54 % à Irin, 53 % à Bahari, 27 % à Aarin. En 1890 : 5,8 M de tenues et 50 % d'adultes équipés ; le prix reste entre 50 et 80 partout, car les salaires montent. Environ 950 t de cuir en 1860 et 1 750 t en 1890.
- **Chaussures retirées :** 10 M de pièces de cuir sortent du panier de 1860.

## Chaîne sucre et rhum

La sucrerie fait le sucre et, dans le même bâtiment, distille la mélasse en rhum. Le rhum n'attend donc plus l'usine alimentaire d'après la V4.

1. **Plantation de canne (côte, plaines chaudes) :** 20 ha, 30 ouvriers au palier 1, 8 au palier 10. De 35 à 90 t de canne par hectare. La tonne de canne passe de 69 à 9.
2. **Sucrerie-distillerie (au bord des champs) :** 14 t de canne par tonne de sucre au palier 1, 9 au palier 10. Il faut 1,5 t de bois par tonne de sucre au début. De 0,3 à 4 t de sucre par ouvrier-mois. Le sucre passe de 1,66 à 0,18 le kg.
3. **Rhum, dans la même sucrerie :** chaque tonne de sucre laisse environ 0,4 t de mélasse, qui donne près de 140 L de rhum. Le rhum coûte environ 0,9 le litre au palier 1 et 0,15 au palier 10 (la mélasse compte pour rien, puisqu'elle n'a pas d'autre usage en V4).

Les 80 000 t de sucre demandées en 1860 donnent environ 11 millions de litres de rhum, à peu près ce que les ménages en demandent. Les spiritueux importés restent pour les plus riches.

Les prix locaux tombent sous ceux du panier (sucre 3, rhum 2) : le panier les avait devinés, la chaîne les remplace.

## Chaîne sel

La saline est sur la côte et vend un bien vital : chaque ménage en a besoin, quel que soit son revenu.

- **Palier 1, saumure bouillie au bois :** environ 150 kg de sel par ouvrier-mois et 1 kg de bois par kg de sel. Le sel coûte alors 0,85 le kg, proche des 0,8 du panier.
- **Paliers suivants, marais salants au soleil :** plus de bois, jusqu'à 4 t par ouvrier-mois au palier 10. Le sel tombe vers 0,05 le kg.
- **Clients :** les ménages (3 à 3,5 kg par unité de consommation et par an, soit environ 27 000 t pour la zone en 1860), le saloir à poisson (0,25 kg par kg de poisson salé) et la tannerie.

Les pays sans côte (Aarin, les plateaux d'Agba, l'intérieur d'Irin) l'achètent, ce qui fait du sel un des premiers biens qui voyagent sur les routes.

## Chaîne poisson

Le poisson frais reste sur la côte ; c'est le poisson salé ou fumé qui part vers l'intérieur. La part de transformation alimentaire activée maintenant est ce saloir-fumoir (mon choix ; la viande séchée, la meunerie et la conserverie restent pour plus tard).

1. **Pêcherie (côte) :** 8 pêcheurs et 4 pirogues. Environ 100 kg de poisson par ouvrier-mois au palier 1. Le poisson frais coûte 1,2 le kg vendu au saloir, 2 au marché.
2. **Saloir-fumoir (sur la plage) :** 3 kg de poisson frais donnent 1 kg de poisson salé ou fumé, avec 0,25 kg de sel ou du bois pour fumer. Environ 60 kg par ouvrier-mois au palier 1, 400 au palier 10. Le kg revient à 6,5 au palier 1, proche des 6 du panier.

Les ménages de l'intérieur en mangent environ 3 kg de plus par an que ceux de la côte. Pour la zone en 1860, cela fait environ 9 000 t de poisson salé, donc près de 27 000 t de poisson frais et 2 000 t de sel. Plus tard, le saloir devient la conserverie.

La conservation des aliments sera une série de recherches simples, une technique par palier : séchage, salaison, fumage, conserve au vinaigre, conserve à l'huile, et ainsi de suite (idée de Charles, 16 déc.).

## Partage des terres

Coton et canne prennent environ 4 % des champs dans les grands pays de plaine, mais 9 % à Miji et 16 % à Bahari s'ils faisaient tout chez eux. Ces deux-là achètent donc la fibre et une partie du sucre.

| Pays | Champs cultivés | Coton nécessaire | Canne nécessaire | Part des champs |
| --- | --- | --- | --- | --- |
| Irin | 1 800 000 ha | 57 000 ha | 13 000 ha | 4 % |
| Aarin | 560 000 ha | 20 000 ha | 2 000 ha | 4 % |
| Agba | 546 000 ha | 19 000 ha | 4 000 ha | 4 % |
| Miji | 135 000 ha | 10 000 ha | 2 000 ha | 9 % |
| Bahari | 344 000 ha | 45 000 ha | 11 000 ha | 16 % |

Besoins de 1860, rendements du palier 1. Visiwani reste à l'huile ; les nations 1 et 2 ne sont pas encore dans le modèle.

La règle : chaque hectare de coton ou de canne est pris aux vivres, donc un pays qui en plante doit acheter un peu plus de grain ou gagner en rendement. Les plaines (Aarin, Agba, Irin, nation 1) cultivent le coton ; Bahari et Miji achètent la fibre. La canne pousse sur les côtes chaudes.

Le bétail pèse déjà sur les vivres dans le modèle : chaque bête mange une ration de grain (1,2 par défaut, 1,8 à Agba, 2,4 à Aarin après la guerre). Cela fait 8 à 14 % de la demande de grain dans les pays d'élevage : Aarin 14 %, Agba 11 %, Irin 10 %, Bahari 8 %, Miji 4 %. À Aarin, le troupeau est en plus limité par le parcours qui reste une fois les champs semés.

## Viande

En 1860, les ménages de la zone demandent environ 170 000 t de viande de bœuf (panier : 4 à 20 kg par unité de consommation et par an, 2 kg de plus à l'intérieur). À 150 kg de viande par bête, cela fait environ 1,1 million de bêtes abattues par an.

| Pays | Viande par an | Par habitant | Troupeau nécessaire | Troupeau du modèle | Parcours nécessaire |
| --- | --- | --- | --- | --- | --- |
| Irin | 74 000 t | 16,5 kg | 2,4 M | 0,9 M | 7,1 M ha |
| Bahari | 55 000 t | 15,6 kg | 1,2 M | 0,5 M | 1,8 M ha |
| Agba | 20 000 t | 11,4 kg | 0,67 M | 0,27 M | 3,2 M ha |
| Miji | 12 000 t | 14,1 kg | 0,47 M | 0,07 M | 2,8 M ha |
| Aarin | 9 600 t | 6,4 kg | 0,38 M | 0,45 M | 1,2 M ha |
| Visiwani | 1 600 t | 7,1 kg | tout importé | — | — |

Mes réglages : chaque pays importe la même part de bêtes qu'aujourd'hui (Irin 20 %, Bahari et Miji 30 %, Agba 35 %, Aarin rien) ; on abat 10 % du troupeau par an au palier 1 d'élevage, 25 % au palier 10 ; le parcours suit les hectares par bête du modèle.

Le modèle compte bien la viande, mais son troupeau ne la suit pas : il vaut population × bêtes par habitant. Sauf à Aarin, il est 2 à 7 fois trop petit pour la viande mangée. Si le troupeau suit la viande, le grain des bêtes passe de 8-11 % à 17-24 % de la demande de grain, et le parcours grandit beaucoup. Miji et Bahari n'ont pas ces terres : ils devraient acheter leurs bêtes, et seule Aarin a un petit surplus. Décision (Charles, 16 déc.) : le troupeau suit la demande de viande.

## Effets sur la carte

Deux corrections sont à faire sur la carte économique de 1860, après cette note.

- **Aarin :** les deux peuples vivent mélangés. Vivres, coton, bœufs et cuir se côtoient sur les mêmes terres, et c'est la cause du conflit : chaque champ de coton prend du pâturage, chaque troupeau passe dans les champs. La carte ne sépare donc plus une zone agricole et une zone d'élevage ; toutes les régions d'Aarin portent les deux.
- **Miji :** ses émirats sont industriels. Le capital et les techniques viennent d'une seconde puissance extérieure, plus financière que Bahari, qui vise le marché d'Irin. Son marché de base est Irin, l'export vient après. Faute de terres, Miji achète la fibre des plaines (déduit du partage des terres).

## Grandes demandes encore sans chaîne

Trois grandes demandes des ménages n'ont pas encore de chaîne complète : le logement, les services urbains et l'équipement du foyer. Les mines, elles, n'apparaissent pas dans le panier, mais tout le reste en dépend.

| Part du budget | Tranche I (76) | Tranche II (105) | Tranche III (162) | Tranche IV (259) |
| --- | --- | --- | --- | --- |
| Logement | 13 % | 19 % | 25 % | 27 % |
| Services urbains | 4 % | 7 % | 11 % | 17 % |
| Équipement du foyer | 1 % | 4 % | 7 % | 12 % |
| Vivres (pour comparer) | 50 % | 35 % | 22 % | 12 % |

- **Construction (logement) :** briqueterie et menuiserie existent, four à chaux puis cimenterie sont prévus, la tôle reste importée. Il manque la chaîne qui relie ces matériaux à la maison que les ménages paient chaque mois. C'est la plus grosse demande dès la tranche III.
- **Services urbains :** pour l'instant surtout du transport et la marge des commerçants et industriels (Charles, 16 déc.). Ils pèsent jusqu'à 17 % du budget des plus riches.
- **Équipement du foyer :** l'atelier d'équipement (fer, planches) et la poterie sont prévus, mais pas chiffrés comme coton et sucre.
- **Mines :** fer (bas fourneau déjà là, mais trop de personnel), charbon minéral, calcaire, argile. Elles nourrissent la construction et l'équipement. Bois et charbon minéral sont une question de substitution, liée à la déforestation : le bois de chauffe (environ 27 millions de tonnes par an) vide les bois, et à mesure que le bois manque, le charbon minéral le remplace (Charles, 16 déc.).

Viande (ranch) et bière (brasserie) ont déjà leur bâtiment. Les petites demandes (café, tabac, kola) restent comme elles sont.

## Logement

La demande de logement, ce sont les maisons à bâtir chaque année : environ 230 000 dans la zone en 1860. Elle naît de trois flux.

1. **Remplacement :** chaque maison a une durée de vie, et le toit végétal se refait tous les 3 ans.
2. **Croissance :** chaque nouveau ménage a besoin d'une maison (0,8 à 1,8 % de plus par an selon le pays).
3. **Montée en gamme :** un ménage qui passe à la tranche au-dessus veut une meilleure maison (environ 2 % des ménages par an, mon choix).

Le loyer et l'entretien (10 à 70 par mois selon la tranche) paient le premier flux et les maisons louées en ville. Les deux autres sont payés par l'épargne des ménages.

| Tranche | Maison | Matériaux principaux | Travail | Durée | Coût |
| --- | --- | --- | --- | --- | --- |
| I | Case en banco, toit végétal | 30 t de terre, 1,5 t de perches (le toit est ramassé, ce n'est pas un bien) | 4 mois-homme | 15 ans | 420 |
| II | Banco crépi, toit de tôle | Terre, 0,6 t de planches, 0,3 t de chaux, 24 tôles | 8 mois-homme | 25 ans | 900 |
| III | Briques cuites | 8 000 briques, 1,5 t de chaux, 1,5 t de planches, 36 tôles | 15 mois-homme | 40 ans | 2 600 |
| IV | Briques, à étage | 20 000 briques, 4 t de chaux, 4 t de planches, 60 tôles | 30 mois-homme | 60 ans | 5 700 |

Ces maisons types sont mes premiers réglages.

### Pression sur les ressources naturelles

Pour la zone en 1860, le logement prend chaque année :

- **Bois :** environ 670 000 t (perches, planches, et surtout le bois qui cuit les briques et la chaux). C'est peu à côté des 27 millions de tonnes de bois de chauffe, mais c'est concentré autour des villes, où fours à briques et à chaux vident les bois proches.
- **Argile :** environ 610 000 t pour 245 millions de briques, prises dans des carrières près des villes.
- **Calcaire :** environ 110 000 t pour 60 000 t de chaux.
- **Tôle :** environ 2 millions de feuilles, toutes importées.
- **Terrain :** chaque maison neuve prend une parcelle ; en ville, c'est la terre qui manque le plus vite.

### Écart avec le modèle actuel

Aujourd'hui, le modèle met dans le logement toute l'épargne qui n'a pas servi aux sites de production. Dans les pays riches, cela fait 6 à 8 fois ce que les maisons demandent vraiment.

| Pays | Besoin réel par an | Mis au logement par le modèle | Rapport |
| --- | --- | --- | --- |
| Bahari | 61 M | 489 M | ×8,0 |
| Miji | 11 M | 87 M | ×7,9 |
| Irin | 69 M | 509 M | ×7,4 |
| Agba | 22 M | 136 M | ×6,3 |
| Aarin | 20 M | 34 M | ×1,7 |
| Visiwani | 2,9 M | 4,4 M | ×1,5 |

Où va le reste de l'épargne sera traité ailleurs, plus tard (Charles, 16 déc.).

## Services urbains : transport et marge

Les services urbains, ce sont surtout le transport des biens et la marge des commerçants et industriels (Charles, 16 déc.). Je les ai calculés par le bas pour 1860, au lieu du pourcentage fixe du panier.

- **Transport :** tonnes à déplacer × distance × 0,7 par tonne-kilomètre (la charrette du modèle de commerce). Deux flux : ce que les villes font venir de leur région (vivres, bois, charbon de bois, sur 35 à 65 km), et ce qui passe les ports et les frontières puis rejoint les marchés de l'intérieur. Un charretier fait environ 440 tonnes-kilomètres par mois.
- **Marge :** la règle du travail s'applique au commerce. Le petit commerce de marché demande beaucoup de bras, donc il prend 40 % de marge au début ; elle se comprime vers 10 % avec les boutiques, le commerce de gros et le rail. Elle porte sur tout ce que les villes achètent et sur environ un tiers des achats des campagnes (le reste est mangé sur place).

| Pays | Transport | Marge | Total | Part du PIB | Part des actifs | Ligne services du panier |
| --- | --- | --- | --- | --- | --- | --- |
| Irin | 198 M | 25 %, 198 M | 396 M | 8 % | 7 % | 236 M |
| Bahari | 82 M | 18 %, 136 M | 217 M | 5 % | 6 % | 220 M |
| Agba | 44 M | 34 %, 97 M | 142 M | 10 % | 9 % | 62 M |
| Miji | 56 M | 32 %, 54 M | 111 M | 14 % | 11 % | 35 M |
| Aarin | 294 M | 35 %, 109 M | 403 M | 50 % | 33 % | 55 M |
| Visiwani | 6 M | 34 %, 11 M | 17 M | 10 % | 9 % | 6 M |

Les tonnages qui passent les frontières viennent du modèle de commerce : ce sont des ordres de grandeur, pas des chiffres finis.

Ce qu'on en tire :

- En 1860, le transport sert surtout le commerce entre pays, pas le ravitaillement des villes : les villes sont petites et proches de leurs champs.
- La ligne services du panier (3 à 12 % des dépenses) ne couvre tout que chez Bahari. Ailleurs il manque de la moitié aux deux tiers ; le modèle le cache aujourd'hui dans ses « autres dépenses » et dans les 8 % de marge ajoutés au panier.
- Aarin est un couloir : le commerce d'Irin vers le port de Rasi la traverse. Environ 1,7 Mt par an demanderait 80 000 charretiers, bien plus que la route ne porte (le modèle de commerce la donnait déjà très au-dessus de sa capacité). Ce transport est payé par Irin et Rasi : pour Aarin, c'est un service vendu dehors, et pour Rasi, la route Aarin-Rasi est un goulot.

Décision (Charles, 16 déc.) : la ligne services du panier est remplacée par ce calcul du transport et de la marge.

## Équipement du foyer

Le panier donne déjà un budget pour les biens durables du foyer : 1 par ménage et par mois au premier palier de revenu, puis 4, 12 et 30. Ce budget est rangé dans les produits fabriqués, sans matière première. Il manquait donc au modèle les planches et le fer de l'équipement.

L'équipement du foyer, c'est l'ameublement et les appareils du foyer (Charles, 16 déc.). Les deux familles et leur part du budget :

| Famille | Ce qu'elle contient | Niveau 2 | Niveau 4 | Niveau 6 | Niveau 8 | Matière |
| --- | --- | --- | --- | --- | --- | --- |
| Ameublement | nattes, meubles en bois (tabouret, lit, coffre), vaisselle et tissus d'ameublement | 75 % | 60 % | 48 % | 40 % | 60 kg de planches pour un meuble de 120 ; nattes en fibre ramassée |
| Appareils du foyer | ustensiles en fer, lampes, poêle en fonte, horloge, machine à coudre | 25 % | 40 % | 52 % | 60 % | 40 kg de fer pour un appareil de 200 |

Dans la zone en 1860, l'ameublement fait 42 % du budget et les appareils 58 %.

### Deux industries à construire

L'équipement du foyer fait deux industries à construire, une par famille (Charles, 16 déc.). Elles prennent la place de l'atelier d'équipement unique prévu à l'élagage.

La base (Charles, 16 déc.) : les ménages pauvres achètent des planches, du bois et du fer, et font eux-mêmes leurs objets ou les font faire au village. En s'enrichissant, ils passent aux vrais meubles et appareils, et la demande augmente. Deux produits, une usine pour chacun.

|  | Meuble | Appareil |
| --- | --- | --- |
| Usine | Usine de meubles | Usine d'appareils |
| Prix | 120 la pièce (1,2 mois d'un salaire de 100) | 200 la pièce (2 mois) |
| Intrant | 60 kg de planches | 40 kg de fer |
| Pièces par ouvrier et par mois | 1,2 au palier 1, 7 au palier 10 | 0,6 au palier 1, 9 au palier 10 |
| Ce qui le remplace chez les pauvres | planches et bois brut | fer brut |

Mes réglages (à corriger) : part du budget achetée en brut 90 % au niveau 2, 60 % au niveau 4, 30 % au niveau 6, 10 % au niveau 8, 0 au niveau 10. Un objet fait soi-même contient la même matière qu'un objet acheté ; le ménage ne paie que la matière. Pour les meubles bruts, moitié planches, moitié bois brut.

### Dans le modèle

Le meuble et l'appareil sont dans le modèle du PIB, l'investissement, le marché et le commerce (Charles, 16 déc. 09h33). Le budget d'équipement sort des biens de consommation. Meubles et appareils sont des biens d'équipement : ils coûtent des mois de salaire et pèsent leur poids (Charles, 09h46 ; prix et poids : mes chiffres). Les achats en brut vont en planches, bois brut et fer.

La recherche fait baisser la matière par pièce (Charles) : de 60 à 36 kg de planches pour un meuble, de 40 à 20 kg de fer pour un appareil, du palier 1 au palier 10 (mes chiffres). Un objet fait à la maison garde la matière du palier 1.

**Diffusion** (Charles, 16 déc. 10h06) : le ménage possède un stock d'objets, faits maison ou achetés. La part des ménages équipés monte en S avec le niveau de vie : la moitié des ménages a des meubles au niveau 4,5, des appareils au niveau 6,5. Un ménage équipé passe de 2 à 12 meubles et de 1 à 6 appareils du niveau 2 au niveau 10. Un meuble dure 15 ans, un appareil 10 ans. Les achats de l'année sont les nouveaux équipés (le salaire monte), la croissance de la population et le remplacement des objets usés (mes chiffres).

Résultats 1860 :

- **Matières en plus :** 68 000 t de planches et 9 000 t de fer dans la zone. Les ménages achètent 1,7 M de meubles et 0,9 M d'appareils par an, dont environ un cinquième pour s'équiper la première fois et le reste pour remplacer. En 1860, 89 % des ménages d'Irin ont des meubles et 66 % des appareils ; à Aarin, 44 % et 16 %. En 1890, Irin passe à 96 % et 83 %, Aarin ne bouge pas.
- **Usines :** environ 57 000 ouvriers. Irin et Bahari font presque tous leurs meubles et appareils. Agba fait 51 % de ses meubles mais 4 % de ses appareils, Miji 32 % et 10 %. Le reste vient d'Irin et de Bahari.
- **PIB par habitant :** environ +1 % à Irin, +2 % à Bahari par rapport au modèle sans ces deux produits, rien ailleurs.
- **Rasi au lancement :** un meuble importé de Bahari arrive à 61 contre 119 fait sur place, un appareil à 32 contre 115. Comme les outils et le fer, l'usine ne tient que derrière une protection.

### Répartition de la demande

Chaque ménage reçoit un niveau de vie effectif : son revenu comparé au coût du panier, au prix local des vivres. Toutes les demandes (vivres, huile, viande, vêtements, équipement) suivent ce niveau, ménage par ménage. Aucun ménage ne dépense plus que son revenu.

Deux limites :

- **Plafond au niveau 10 :** au-dessus, le revenu monte mais les quantités ne bougent plus, et le reste part en services locaux. Cela touche 22 % des gens à Bahari (15 % de la dépense au-delà du plafond), 15 % à Irin (11 %), 10 % à Miji (8 %). L'équipement en souffre le plus, car c'est la dépense qui monte le plus vite en haut.
- **Panier accessible :** seul le prix des vivres change le coût du panier. Le savon coûte 2 à 3 fois le prix du panier selon les pays, l'huile un peu moins ; l'effet sur le niveau reste petit.

## Énergie : cuisine, harmattan, industrie

On est sous les tropiques (Charles, 16 déc. 10h18) : la maison ne se chauffe pas l'hiver. Le ménage brûle surtout pour cuire. Le chauffage est léger et ne vient qu'avec l'harmattan. Le reste de l'énergie va à l'industrie. Bahari, lui, a un climat européen (Charles, 10h25) et chauffe vraiment ses maisons l'hiver. C'est un prototype de demande saisonnière, compté en chaleur (PJ = millions de GJ).

Trois énergies (Charles, 10h25), chacune chauffe plus que la précédente : bois 15 MJ par kg, charbon de bois 29, charbon minéral 32 (mes chiffres). Le choix du ménage et de l'industrie se fait au prix de la chaleur rendue en ville.

Mes réglages :

- **Cuisine :** toute l'année, la même chaque mois. C'est le bois de chauffe et le charbon de bois du panier, soit 11 à 12 MJ par habitant et par jour (0,7 à 0,8 kg de bois).
- **Harmattan :** 0,3 kg de bois en plus par habitant et par jour pendant 90 jours, réparti 30 % en décembre, 45 % en janvier, 25 % en février. Il pèse selon l'exposition : plateau d'Agba 1, Irin 0,9, nation 2 0,8, Aarin 0,7, nation 1 0,5, Miji 0,4, Visiwani 0,1.
- **Hiver de Bahari :** 0,7 t de bois par habitant et par an, d'octobre à avril, avec le plus fort en janvier.
- **Industrie :** toute l'année, la même chaque mois. Aujourd'hui, seuls le fer (charbon de bois ou coke) et les briques sont comptés.

| Pays (1860) | Cuisine | Chauffage | Industrie | Janvier, en % d'un mois moyen |
| --- | --- | --- | --- | --- |
| Bahari | 13,2 PJ | 36,8 PJ | 27,5 PJ | 183 % |
| Irin | 18,0 PJ | 1,6 PJ | 46,3 PJ | 111 % |
| Agba | 7,6 PJ | 0,7 PJ | 25,1 PJ | 110 % |
| Aarin | 6,6 PJ | 0,4 PJ | 0,9 PJ | 124 % |
| Nation 2 | 3,7 PJ | 0,3 PJ | 1,9 PJ | 121 % |
| Miji | 3,4 PJ | 0,1 PJ | 2,6 PJ | 110 % |
| Zone | 58 PJ | 40 PJ | 106 PJ |  |

Ce que ça donne : dans les pays agraires (Aarin, nation 2), janvier demande 20 % de plus qu'un mois moyen. Dans les pays qui font du fer (Agba, Irin), l'industrie prend 70 à 75 % de l'énergie et le pic de janvier se voit à peine. Bahari est le seul vrai marché d'hiver : son chauffage pèse près de la moitié de son énergie, et janvier demande presque deux fois un mois moyen. Le charbon minéral est partout la chaleur la moins chère ; les maisons ne le prennent qu'à partir du niveau 5, avec le poêle en fonte. Restent à compter dans l'industrie quand leurs chaînes entreront dans le modèle : la sucrerie, la savonnerie, le fumage du poisson et la saline. Le chauffage de Bahari n'est pas encore dans le modèle annuel.

## Habitudes : sucre, café, bière

Charles (16 déc. 10h18) : café, bière et sucre suivent une diffusion. Ce sont des habitudes et non des équipements : une part des ménages prend l'habitude, en S selon le niveau de vie, et cette part s'étend avec les années même à revenu égal (imitation, villes). Chaque consommateur prend une dose qui monte avec son niveau.

|  | Sucre | Café | Bière |
| --- | --- | --- | --- |
| Ménages qui ont l'habitude, 1860 → 1890 | 72 → 89 % | 41 → 74 % | 60 → 82 % |
| Moitié des ménages atteinte au niveau, 1860 → 1890 | 5 → 3,5 | 7,5 → 5,5 | 6 → 4,5 |
| Dose par consommateur et par an, niveau 2 → 10 | 3 → 16 kg | 1,5 → 4,5 kg | 10 → 48 L |
| Demande de la zone, 1860 → 1890 | 92 → 171 kt | 17 → 45 kt | 257 → 515 M de litres |
| Panier d'avant, 1860 → 1890 | 85 → 147 kt | 20 → 37 kt | 213 → 361 M de litres |
| Terre ou grain, 1860 → 1890 | 37 000 → 68 000 ha de canne | 34 000 → 89 000 ha de caféiers | 64 → 129 kt de grain |

Mes chiffres (café 0,5 t par ha, bière 0,25 kg de grain par litre), calcul à part, pas encore dans le modèle. La diffusion fait monter la demande plus vite que le revenu, surtout pour le café (× 2,6 en 30 ans, contre × 1,8 au panier) et la bière (× 2, contre × 1,7). Le grain de la bière s'ajoute au manque de grain de Bahari et d'Irin. Aarin reste en retrait (37 % des ménages au sucre en 1860, 10 % au café).

## Eau et demande institutionnelle

Charles (16 déc. 10h18) : l'eau vient avec la demande institutionnelle de biens. L'industrie militaire posée le même matin (ses mots) : armes légères, munitions et artillerie ont chacune une usine dédiée ; l'équipement du soldat s'achète sur le marché civil ; la logistique comprend les réserves militaires, les casernes et les chevaux ; les selles de cavalerie sont des achats de cuir.

### Eau

Chaque personne utilise 15 L par jour au niveau 2, 40 au niveau 6 et 90 au niveau 10. Charles (16 déc. 10h51) : creusage de puits à la campagne, réseau tuyauté dans les villes.

- **Campagne, creusage de puits :** un puits de village pour 250 habitants, gardé 30 ans. Il demande 1 500 briques, 0,5 t de chaux et 150 jours de puisatier. Sans puits, le village puise à la rivière. La part desservie suit le niveau de vie (moitié au niveau 6,5).
- **Villes, réseau tuyauté :** conduites de fonte et bornes-fontaines, 8 kg de fonte par citadin desservi, plus 7 kg par branchement à la maison. Les bornes arrivent tôt (moitié des citadins au niveau 5,5), les branchements tard (moitié au niveau 8,5).

| Zone | 1860 | 1890 |
| --- | --- | --- |
| Ruraux desservis par un puits | 52 % | 62 % |
| Puits de village en service | 24 000 | 42 000 |
| Puits creusés par an | 1 400 | 2 000 |
| Puisatiers à plein temps | 840 | 1 200 |
| Briques et chaux par an | 2,1 M de briques, 700 t | 3 M de briques, 1 000 t |
| Citadins desservis par le réseau | 2,1 M sur 2,5 M | 3,2 M sur 3,6 M |
| dont branchés à la maison | 0,6 M | 1,7 M |
| Fonte posée (stock) | 21 000 t | 37 000 t |
| Fonte par an | 1 100 t | 1 500 t |

À la campagne, Irin et Bahari sont presque couverts en 1890 (89 et 91 %), Aarin reste à 8 % et Agba à 30 %. Les branchements sont surtout à Bahari (1,1 M en 1890). La carte hydrographique reste à faire : elle dira où les puits sont profonds ou chers.

### Budget de l'État

L'État prélève 10 % du revenu. Mes parts : armée 20 % (Agba 30 %), administration 35 %, travaux publics 20 % (déjà dans le modèle), eau et santé 10 %, écoles 15 %. Budget de la zone : 1 370 M en 1860, 2 440 M en 1890. L'administration et les écoles achètent surtout du papier, des meubles et des briques, environ 120 M en 1860.

### Armée

Par soldat et par an (mes chiffres) : solde de 0,8 salaire ; 4,5 sacs de vivres ; 3 tenues courantes ; 2 kg de cuir ; un fusil et demi par soldat, gardé 15 ans ; 200 cartouches d'exercice ; 3 canons pour 1 000 soldats, gardés 30 ans ; 0,15 cheval par soldat, gardé 8 ans, avec 1 t de grain par cheval ; une place de caserne ; 6 mois de vivres en réserve. Le nombre de soldats découle du budget de l'armée.

| Zone | 1860 | 1890 |
| --- | --- | --- |
| Soldats | 150 000 (1,05 % de la population) | 236 000 (1,15 %) |
| Fusils achetés par an | 15 000 | 23 600 |
| Cartouches par an | 30 M | 47 M |
| Canons achetés par an (parc) | 15 (450) | 24 (710) |
| Chevaux achetés par an (troupe) | 2 800 (22 000) | 4 400 (35 000) |
| Tenues courantes | 448 000 | 707 000 |
| Cuir | 300 t | 470 t |
| Vivres et fourrage | 70 kt de grain | 110 kt de grain |
| Réserves en stock | 34 kt de grain | 53 kt de grain |

Agba garde la plus grosse armée par habitant (1,4 %), Aarin la plus petite (0,9 %). L'usine d'artillerie vend très peu en paix, 15 à 25 canons par an pour toute la zone : elle vit des guerres et des commandes de l'État. Les rations ne sont pas une demande en plus, elles remplacent ce que les soldats mangeraient chez eux ; le vrai surplus est le fourrage des chevaux (22 kt de grain en 1860) et les réserves. Calcul à part, pas encore dans le modèle.

## Produits d'ateliers

Les Ateliers et Chantiers du jeu travaillent sur commande : chaland, wagon, carrosse et pièce de machine, chacun avec ses matières et ses semaines de travail. Côté demande, il faut savoir combien de chalands et de wagons la zone use, d'après le fret qu'elle transporte.

- **Fret de la zone :** les tonnes-kilomètres viennent du calcul du transport (section services urbains), et suivent le PIB jusqu'en 1890. Les deux nations ont la même part de transport dans le PIB que leurs voisins.
- **Part du fleuve et du rail :** fixée à vue en attendant la carte hydrographique. Le fleuve porte 5 à 25 % du fret selon le pays. Le rail part de Bahari (15 %) et d'Irin (5 %) en 1860, et porte 40 à 50 % chez eux en 1890, 30 % sur le couloir d'Aarin.
- **Usure :** un chaland de 20 t fait 60 000 t-km par an et dure 15 ans ; un wagon fait 60 000 t-km par an et dure 20 ans.

| Zone | 1860 | 1890 |
| --- | --- | --- |
| Fret total | 1 100 M de t-km | 1 900 M de t-km |
| dont fleuve / rail | 130 / 30 M | 260 / 600 M |
| Chalands en service | 2 200 | 4 300 |
| Wagons en service | 530 | 10 000 |
| Chalands commandés par an | 220 | 350 |
| Wagons commandés par an | 340 | 820 |
| Bois scié et fer par an | 1 400 t et 210 t | 2 600 t et 480 t |

Mes chiffres, calcul à part, pas encore dans le modèle. Le gros du fret reste sur la route, à la charrette. Les carrosses relèvent du transport des personnes, suspendu pour l'instant.

### Machines de l'industrie

Charles (16 déc., 11h02) : l'industrie achète aussi ses équipements aux Ateliers. Dans le jeu, chaque amélioration de type machine demande une machine par niveau de site, commandée aux Ateliers par appel d'offres, jamais à la bourse ni à l'import. Elle s'use selon sa classe (8 à 25 ans) et demande chaque mois des outils et des planches d'entretien.

- **Parc :** pour chaque produit du modèle, les ouvriers donnent les niveaux de site (un niveau pour 10 ouvriers, mon choix). Un site a adopté les machines de son arbre dont le palier est atteint par son secteur.
- **Achats :** remplacement du parc à la fin de sa vie, plus la croissance du parc entre 1860 et 1890.
- **Recette :** celle de la classe de machine du jeu (attelage léger, levage, presse, manège, voie, grosse mécanique, vapeur, bateau).
- **Hors machines :** biens de consommation, meubles et appareils n'ont pas d'amélioration de type machine dans le jeu.

| Zone | 1860 | 1890 |
| --- | --- | --- |
| Industrie : machines en service | 49 500 | 95 000 |
| Industrie : machines commandées par an | 5 650 | 8 900 |
| Fer, planches, outils par an | 7 900 t, 8 000 t, 19 400 caisses | 13 400 t, 13 000 t, 31 700 caisses |
| Bateaux de pêche commandés par an | 3 300 | 5 500 |
| Fermes : charrues et outils attelés par an | 22 300 | 30 800 |
| Entretien du parc par an (outils, planches) | 127 000 caisses, 16 000 t | 217 000 caisses, 29 000 t |
| Travail aux Ateliers par an (toutes machines) | 3 100 ouvriers | 5 100 ouvriers |

Irin et Bahari tiennent plus des deux tiers du parc industriel. Visiwani en tient beaucoup pour sa taille : huileries et palmeraies. Les forges (bas fourneaux), les taillanderies et les huileries en demandent le plus. Les charrues pèsent plus que tout le reste en nombre : si les Ateliers les fournissent toutes, leur carnet est surtout agricole.

Le remplacement compté ici est celui de l'usure, à la fin de la vie de chaque classe (8 ans pour les attelages légers et les bateaux, jusqu'à 25 ans pour la vapeur). Le remplacement avant usure, quand une meilleure machine arrive, n'est pas modélisé : il viendra avec les cycles technologiques, dans le travail sur le calendrier des événements à la fin de ce chantier (Charles, 16 déc., 11h20).

### Locomotives et navires

Le jeu n'a encore ni locomotive ni navire de commerce à construire : ce sont deux nouveaux produits des Ateliers et Chantiers. La demande vient du fret, comme pour les chalands et les wagons.

- **Locomotives :** le fret sur rail du calcul des wagons (30 M de t-km en 1860, 600 M en 1890). Une locomotive tire une quinzaine de wagons, soit 0,9 M de t-km par an, et dure 25 ans. Recette (mes chiffres) : 25 t de fer, 2 t de bois scié, 30 caisses d'outils.
- **Navires :** le fret de mer entre les pays de la zone, Bahari compris, tiré du calcul du commerce (le marché lointain est retiré). Voilier de 400 t : 6 M de t-km par an, 25 ans, 250 t de bois scié, 15 t de fer, 4 t de toile de coton. Vapeur de 1 500 t : 45 M de t-km par an, 30 ans, 700 t de fer, 60 t de bois scié. La vapeur porte la moitié du fret de mer en 1890.
- **Charbon :** 50 g par t-km pour la locomotive, 15 g pour le vapeur.

| Zone | 1860 | 1890 |
| --- | --- | --- |
| Locomotives en service | 35 | 670 |
| Locomotives commandées par an | 22 | 48 |
| Fret de mer | 1 040 M de t-km | 2 300 M de t-km |
| dont routes de Bahari | 790 M | 1 830 M |
| Voiliers en service | 173 | 193 |
| Vapeurs en service | 0 | 26 |
| Navires commandés par an | 8 voiliers, 1 vapeur | 8 voiliers, 2 vapeurs |
| Fer par an (locomotives et navires) | 1 300 t | 2 500 t |
| Charbon par an | 1 500 t | 47 000 t |

Le rail de 1890 se tient surtout à Irin (240 locomotives), sur le couloir d'Aarin (240) et à Bahari (120). Les trois quarts du fret de mer touchent Bahari : si Bahari construit sa propre flotte, les chantiers du continent ne font que deux navires par an environ. Les navires de passagers restent avec le transport des personnes, suspendu.

Charles (16 déc., 11h26) : le rail se construit entre pays, donc son développement va de pair avec la diplomatie, et demande un arbre de choix à construire dans le jeu. Les parts de rail de 1890 ci-dessus sont fixées à vue ; dans le jeu, elles dépendront de cet arbre.

## Répartition effective de l'activité

Ce que chaque pays fournit vraiment à la zone une fois le commerce joué (calcul du commerce avec politiques : droits, produits protégés, embargo Agba-Bahari), comparé aux profils posés dans le chat. Part de ce que la zone consomme, 1860 → 1890.

| Pays | Ce qu'il fournit à la zone | Profil posé |
| --- | --- | --- |
| Irin | fer 60 → 58 %, outils 48 → 51 %, biens courants 37 → 39 %, charbon de bois 44 → 55 %, minerai 37 → 50 %, bétail 36 % | puissance industrielle fragile, méfiante |
| Bahari | biens courants 40 → 45 %, appareils 43 → 48 %, fer 39 %, outils 38 %, poisson 40 → 49 % | débouchés et matières premières |
| Agba | minerai 40 → 13 %, bois 31 → 13 %, vivres 5 → 14 %, fer 0 %, outils 3 % | fer, charbon et outils, sauf vers Irin |
| Aarin | vivres 24 %, bétail 17 → 27 % | agraires et éleveurs mêlés |
| Miji | savon 10 → 12 %, biens courants 9 → 6 %, outils 4 → 3 % | trois principautés industrielles |
| Visiwani | huile de palme 68 → 83 % | rente de l'huile, capital étranger |
| Baraka (nation 1) | vivres 11 → 8 %, poisson 16 → 12 % | confrérie des terres à grain |
| Ugwu (nation 2) | bois scié 17 → 21 %, poisson 13 → 10 %, minerai 4 → 7 % | ploutocratie, scierie, minerai |

Trois écarts avec les profils :

- **Agba :** il achète 93 % de son fer à Irin (puis à Miji en 1890) malgré 60 % de protection, son minerai ne trouve pas d'acheteur hors de chez lui, et Miji lui vend un tiers de ses outils. Sa manufacture est au palier 2.
- **Miji :** Bahari lui fournissait les deux tiers de ses biens courants et de ses outils. Corrigé par Charles : les principautés ne commercent presque pas avec Bahari (voir plus bas).
- **Bahari :** il prend près de la moitié du poisson et des biens fabriqués de la zone, plus que sa taille.

Où se placent les activités nouvelles (ma proposition) :

- **Coton :** champs d'Aarin (vieux coton mêlé aux vivres), de Visiwani, d'Ugwu, d'Agba et un peu d'Irin ; Irin importe 80 % de sa fibre faute de terres ; tissage surtout à Bahari, puis Miji et Irin ; confection là où le travail est bon marché ; gamme fine à la main dans les capitales.
- **Sucre, café, bière :** canne sur les côtes humides d'Agba et d'Ugwu ; café dans l'arrière-pays d'Ugwu ; brasseries près des villes, partout.
- **Eau :** puits partout ; réseaux surtout à Bahari, dans la capitale et le piémont du fer d'Irin, et dans la cité de Miji.
- **Armes :** les trois usines à Irin et à Bahari ; armes légères et munitions à Ugwu (pouvoir militaro-économique) ; munitions à Agba (poudre au charbon de bois) ; les autres achètent.
- **Ateliers et Chantiers :** Ilé-Iṣẹ́ d'Irin, au piémont du fer, fait machines et locomotives ; Bérébu, à Bahari, machines, locomotives et vapeurs ; chalands, voiliers, bateaux de pêche et machines du reste de la zone à Miji. Visiwani n'a pas d'industrie.
- **Chevaux :** haras partout où il y a de l'élevage, au prorata du troupeau ; charronnerie partout.

Mes chiffres. Le calcaire n'a pas d'ouvriers dans le modèle, à corriger.

### Corrections de Charles (16 déc., 13h26)

Le tableau du haut est l'état d'avant ces corrections. Ce qui a changé dans le modèle, avec ses effets, 1860 → 1890 :

- **Vêtements dans le modèle :** coton égrené, cotonnade, tenues courantes et tenues fines sont des biens du modèle, avec un palier textile par pays et un palier des champs de coton à part de la palmeraie. La tenue courante coûte 33 au palier 1 et 2,6 au palier 10 ; la tenue fine de 80 à 40. Les chaussures sont sorties du panier et les étoffes fines remplacées par la gamme fine. Zone : 48 M → 75 M tenues courantes, 3,2 M → 5,8 M tenues fines, 17 500 → 27 600 t de fibre.
- **Textile d'Irin :** Irin importe 80 % de son coton et son tissage descend au palier 4. Il fait 19 → 12 % de la cotonnade de la zone et 23 → 20 % des tenues courantes, moins que ce qu'il consomme.
- **Confection et principautés :** le tissage va bien à Miji (24 → 15 % de la cotonnade, derrière Bahari, 37 → 66 %). La confection, elle, part vers les salaires bas : Aarin, Baraka et Ugwu en font chacun 10 à 14 %, Miji seulement 9 → 2 %, parce que ses salaires sont parmi les plus hauts.
- **Ugwu :** industrie au palier 5, un peu de coton (palier 4) et de savon (12 → 13 % du savon de la zone).
- **Coton bloqué :** 70 % de la fibre demandée ne passe pas en 1860, 49 % en 1890. Les acheteurs (Irin, Bahari) sont servis par Aarin, et le col Aarin-Irin et la route Aarin-Rasi sont déjà pleins de grain. C'est un point pour le travail sur le rail et les couloirs.
- **Miji et Bahari :** surtaxe de 60 % entre eux, pour garder un petit commerce de secours. Bahari garde chez Miji le fer (76 → 47 %), les appareils (11 → 32 %) et les outils (7 → 19 %) ; le reste tombe sous 13 %. Le fret de mer de la zone baisse d'environ un tiers (173 → 113 voiliers en 1860).
- **Principautés (mon partage) :** nord, la cité et sa jumelle côté Irin = machinerie ; centre, le port et sa jumelle côté Aarin = transformation du coton et du sucre ; sud, la côte commerçante = compagnie maritime et chantier naval.
- **Chantiers et machines :** Bahari construit les siens. Miji fait les autres : 1 300 → 3 300 bateaux de pêche, 175 → 300 chalands, environ 1,5 voilier et 0,2 vapeur par an, et 1 100 → 1 400 machines par an pour Miji, Visiwani, Aarin et Ugwu. Irin en fait 2 400 → 4 600 (avec Agba), Bahari 1 450 → 3 000 (avec Baraka). Dans le jeu, les Ateliers Karakana Mwinyi sont fondés à Visiwani : à déplacer à Miji quand on reviendra au code.
- **Haras et grain :** 161 000 → 244 000 chevaux au travail (trait, selle, armée), 64 000 → 98 000 juments et poulains dans les haras, 16 000 → 23 000 chevaux achetés par an. Ils mangent 2,2 → 3,3 M sacs de grain, environ 7 % des vivres de la zone, jusqu'à 12 % à Aarin. Le grain est dans le modèle : les vivres importés montent d'Irin 25 → 27 % et de Bahari 32 → 36 % en 1860.
- **Aarin :** salaire 62 → 51 et faim 15 → 18 % en 1860, parce que la tenue coûte cher au départ et que ses chevaux mangent une part du grain.

Mes chiffres : chevaux de trait = 4 000 t-km par bête et par an, 30 % du trait (70 % à Bahari) ; un cheval au travail mange 12 sacs par an, une jument 4.

### Suite (16 déc., 13h54-13h57)

Charles : pas plus de 20 % du commerce de Miji avec Bahari (très mal vu de sa tutelle) ; le fer vient d'Irin, les outils et les appareils d'ailleurs ; Irin fait beaucoup de machines ; un « nuage » de migrants d'Aarin travaille à Miji pour la confection.

- **Commerce de Miji :** surtaxe de 60 % sur Bahari, 150 % sur le fer, les outils et les appareils. Bahari ne pèse plus que 2 à 3 % des achats de Miji (plafond de 20 %). Fer de Miji : Irin 50 %, Bahari 18 % en 1860 ; en 1890 Miji coule surtout le sien.
- **Migrants d'Aarin :** 80 % des ouvriers de confection de Miji, payés 1,4 fois le salaire d'Aarin. Miji fait 15 % des tenues courantes en 1860 et 10 % en 1890, avec environ 7 000 ouvriers, dont 5 600 migrants.
- **Correctif :** le calage de la confection donnait un coût du travail négatif (la cotonnade pèse 28 des 33 d'une tenue), donc les pays chers cousaient moins cher. Corrigé : la confection suit maintenant vraiment les bas salaires. Aarin fait 16 % des tenues en 1860 et 26 % en 1890, Irin 21 puis 18 %, Bahari 20 %.
- **Machines :** Irin fournit aussi Agba, Aarin et Ugwu ; Miji fait les siennes et celles de Visiwani (1 040 → 1 280 par an), Irin 2 470 → 4 690 par an.

## Mines

Les mines découlent des outils, du logement et de l'équipement du foyer (Charles, 16 déc.). L'équipement viendra plus tard ; voici ce que demandent les outils et le logement en 1860, plus le charbon minéral qui remplace le bois.

| Pays | Fer demandé | Minerai | Combustible pour le fer | Calcaire (logement) | Argile (briques) |
| --- | --- | --- | --- | --- | --- |
| Irin | 90 000 t | 224 000 t | 179 000 t de charbon minéral (coke) | 41 000 t | 233 000 t |
| Bahari | 56 000 t | 139 000 t | 112 000 t de charbon minéral (coke) | 42 000 t | 240 000 t |
| Agba | 5 400 t | 13 000 t | 193 000 t de bois | 9 500 t | 53 000 t |
| Miji | 4 000 t | 10 000 t | 144 000 t de bois | 5 400 t | 30 000 t |
| Aarin | 1 100 t | 2 800 t | 40 000 t de bois | 9 000 t | 50 000 t |
| Visiwani | 100 t | 250 t | 4 000 t de bois | 1 300 t | 7 000 t |

Mes réglages : le fer des outils vient du modèle ; la tôle des maisons pèse 5 kg la feuille ; 2,5 t de minerai par tonne de fer ; au charbon de bois, 6 t de charbon donc 36 t de bois par tonne de fer ; au coke, 2 t de charbon minéral par tonne de fer.

- **Fer :** Irin et Bahari font presque tout le fer de la zone. Ailleurs le fer au charbon de bois coûte très cher en bois : chaque tonne vide environ 36 t de forêt.
- **Charbon minéral :** le gros de la demande viendra du chauffage, pas du fer. Bois de chauffe et charbon de bois font environ 44 millions de tonnes d'équivalent bois par an ; si la déforestation fait passer un dixième de cette chaleur au charbon minéral, il en faut environ 2,4 millions de tonnes, dix fois tout le minerai de fer. Ce passage se déclenche quand le bois proche des villes est coupé et que son prix monte.
- **Un seul bien pour deux mines :** le modèle range minerai et charbon minéral dans le même bien. Comme le charbon suit la substitution du bois et pas le fer, il devra être séparé.
- **Agba :** le modèle lui fait extraire 4,3 millions de tonnes de minerai et en exporter presque tout, avec 79 000 mineurs (9 % des actifs), alors que ses besoins sont de 13 000 t. Le jeu fait bien d'Agba un pays du fer et du charbon, mais cette quantité dépasse ce que la zone achète (voir plus bas).

### Demande et offre de minerais en 1860

La demande vient du fer (outils et tôles) et du chauffage des villes si elles passent au charbon minéral. L'offre vient des gisements : la part qu'un pays peut tirer de son sol, d'après les profils du jeu.

| Pays | Minerai de fer demandé | Gisement de fer | Minerai à acheter | Charbon demandé (fer + villes) | Gisement de charbon | Charbon à acheter |
| --- | --- | --- | --- | --- | --- | --- |
| Irin | 224 000 t | 70 % | 67 000 t | 288 000 t | 60 % | 115 000 t |
| Bahari | 139 000 t | 70 % | 42 000 t | 269 000 t | 100 % | 0 |
| Agba | 13 000 t | 100 % | 0 | 32 000 t | 100 % | 0 |
| Miji | 10 000 t | 10 % | 9 000 t | 34 000 t | 10 % | 31 000 t |
| Aarin | 3 000 t | 50 % | 1 000 t | 16 000 t | 50 % | 8 000 t |
| Visiwani | 300 t | 10 % | 300 t | 4 000 t | 10 % | 4 000 t |
| Zone | 389 000 t |  | 119 000 t | 643 000 t |  | 157 000 t |

Le charbon des villes suppose que toutes les villes chauffent au charbon : c'est le plafond de 1860.

Ce que ça donne pour Agba : ses besoins font 45 000 t, et ce que les voisins doivent acheter fait au plus 276 000 t (minerai et charbon). En vendant tout cela, Agba extrairait environ 320 000 t par an avec 6 000 mineurs. Le modèle lui fait extraire 4,3 millions de tonnes, plus de dix fois ce que la zone entière achète. Le jeu marque bien Agba comme pays du fer et du charbon (il exporte 80 % de son fer) ; c'est la taille de l'export qui ne trouve pas d'acheteur.

### Décision pour Agba

Charles, 16 déc. : Agba fait ses outils, mais moins productive qu'Irin, et vend son charbon partout sauf à Irin.

- **Outils :** Agba fabrique ses propres outils au lieu de les acheter à Bahari. Mon réglage : son atelier d'outils reste trois paliers sous celui d'Irin. Il lui faut environ 5 300 t de fer par an, donc 13 000 t de minerai, fait au charbon de bois tant qu'elle n'a pas le coke (environ 190 000 t de bois).
- **Charbon :** Agba vend à Miji (31 000 t), Aarin (8 000 t), Visiwani (4 000 t) et à Rasi. Avec son propre chauffage (32 000 t), elle extrait environ 90 000 t par an hors Rasi, soit environ 1 600 mineurs, au lieu de 79 000 dans le modèle actuel.
- **Irin :** ses 115 000 t de charbon à acheter ne viennent pas d'Agba. Elles doivent venir de Bahari par la mer et les ports de Miji, ou de ses propres gisements poussés plus loin.
- **Minerai :** comme le charbon, Agba le vend partout sauf à Irin (Charles, 16 déc.) : Bahari (42 000 t), Miji (9 000 t), Aarin et Visiwani. Avec ses outils, elle extrait environ 65 000 t de minerai et 90 000 t de charbon, soit environ 2 900 mineurs. Irin achète ses 67 000 t de minerai ailleurs, surtout à Bahari.

## Les deux nations

Les deux nations ajoutées sur la carte entrent maintenant dans le modèle de PIB, d'investissement et de commerce, comme les six autres pays (Charles, 16 déc. : « on intègre les 2 nations »). La nation 1 est au nord de la plaine ouest, avec une large plaine côtière et une côte ouverte. La nation 2 est sur la côte est, derrière la cordillère, avec une côte étroite et un arrière-pays d'éleveurs.

Mes réglages (à corriger) :

- **Population et villes :** 1,05 M et 0,86 M d'habitants en 1860, 7 % d'urbains, régions et villes de la carte.
- **Techniques :** fermes au palier 2,5, comme Aarin ; pêche au palier 5 (côtes ouvertes) ; forêts au palier 5 pour la nation 2 ; tout le reste au palier 2.
- **Terres :** la nation 1 cultive 10 % de ses 7 Mha, un an sur deux ; la nation 2 cultive 5,5 % de ses 8,6 Mha, un an sur deux.
- **Gisements :** nation 1, minerai 30 % et charbon 20 % (collines basses) ; nation 2, minerai 50 % et charbon 30 % (cordillère).
- **Passages :** port de la nation 1 (300 kt en 1860, 700 en 1890), port de la nation 2 (200 puis 500), route nation 1-Agba (40 puis 80), col nation 1-Irin (20 puis 50), col nation 2-Irin (20 puis 50). Droits de douane de 10 %.

|  | Nation 1 | Nation 2 |
| --- | --- | --- |
| Salaire de base | 100 | 112 |
| PIB par habitant | 673 | 767 |
| Niveau de vie | 4,8 | 5,5 |
| Vivres importés | 0 % | 15 % |
| Viande | 9 000 t, 8,6 kg/hab | 8 700 t, 10,1 kg/hab |
| Troupeau nécessaire / modèle | 0,41 M / 0,21 M | 0,45 M / 0,22 M |
| Parcours | 2,5 Mha | 2,7 Mha |
| Services urbains | 72 M, 10 % du PIB | 69 M, 10 % du PIB |
| Fer | 1,3 kt | 0,9 kt |
| Minerai | 3,2 kt | 2,3 kt |
| Calcaire / argile | 2,7 kt / 15 kt | 3,2 kt / 18 kt |

Toutes les valeurs sont celles de 1860. Les deux nations se placent entre Aarin (3,9) et Agba (6,1) par le niveau de vie. Les six autres pays ne changent pas dans le modèle de PIB.

Ce que ça change dans le commerce de 1860 :

- **Nation 1 :** petit grenier. Elle vend environ 115 000 t de grain, surtout à Bahari et Agba, puis à Irin et Miji. Le manque de grain baisse partout : Agba 66 % → 60 %, Miji 40 % → 31 %, Visiwani 51 % → 44 %, Bahari 27 % → 24 %. Elle achète surtout des produits fabriqués à Bahari.
- **Nation 2 :** vend du bois scié (34 000 t), du minerai (32 000 t, dont 16 000 à Irin) et du charbon de bois à Miji. Une part du minerai qu'Irin doit acheter ailleurs vient donc d'elle. En 1890, elle vend 80 000 t de minerai et 96 000 t de bois scié, surtout à Bahari.
- **Ports :** les deux ports sont trop petits. Celui de la nation 1 porte 146 % de sa capacité en 1860, celui de la nation 2 porte 250 %, puis 169 % en 1890.
- **Viande :** comme ailleurs, le troupeau du modèle est deux fois trop petit. Selon la règle déjà décidée, il suit la demande de viande.

## Couloirs économiques et rail (16 déc., 14h)

Charles (13h26) : écrire le rail et tous les couloirs économiques, décider de leur état et des choix. Le rail se construit entre pays et va avec la diplomatie (11h26). Chiffres : charge voulue par le marché avant coupure (inst/couloirs.py), capacités du modèle, coûts et dates par défaut = mes choix.

**Ce qui ressort :** Aarin est un grenier bloqué. Son grain et son bétail voudraient sortir à environ 1,8 Mt par an, et ses routes en laissent passer environ 0,2. Avec un rail Irin–Aarin–Rasi en 1890, le commerce coupé de la zone tombe de 1,74 Mt à 0,35 Mt : le manque de grain d'Irin disparaît dès le tronçon Irin–Aarin, ceux de Bahari, Baraka et Ugwu avec le tronçon Aarin–Rasi. Limite : le modèle suppose que les fermes d'Aarin suivent.

### État et charge des couloirs

| Couloir | État en 1860 | Ce qu'il porterait (kt, 1860 → 1890) | Charge / capacité |
| --- | --- | --- | --- |
| Col du milieu Irin–Aarin (340 km, 40 de col) | Piste de charrette et col muletier, 80 → 160 kt | 1 000 → 755 : grain, bétail et minerai d'Aarin vers Irin | 1 250 → 470 % |
| Route Aarin–Rasi (150 km de plaine) | Piste de charrette, 70 → 120 kt | 737 → 983 : grain et bétail d'Aarin vers Bahari, Baraka, Ugwu par le port de Rasi | 1 050 → 820 % |
| Frontière Agba–Aarin (400 km) | Pistes de plaine, 30 → 60 kt | 345 → 66 : grain d'Aarin, qui baisse quand Agba exporte (1870) | 1 150 → 110 % |
| Col Aarin–Miji (290 km, 40 de col) | Col muletier, 30 → 60 kt ; passage des migrants | 118 → 147 : grain et bétail | 395 → 245 % |
| Col Miji–Irin (460 km, 60 de col) | Col de charrette vers la cité du nord, 50 → 120 kt | 83 → 130 : huile, poisson, minerai vers Irin (sa sortie à la mer) | 165 → 110 % |
| Col Agba–Irin (580 km, 80 de col) | Col de charrette, 30 → 60 kt | 16 → 35 : fer, minerai, appareils | 55 → 60 % |
| Route Agba–Rasi (250 km) | Piste, 50 → 100 kt | hors calcul (Rasi commerce par les contrats du jeu) | — |
| Route Baraka–Agba (300 km) | Route de plaine, 40 → 80 kt | 52 → 21 : grain et poisson de Baraka | 130 → 26 % |
| Col Baraka–Irin (530 km, 80 de col) | Col muletier, 20 → 50 kt | 34 → 20 | 170 → 40 % |
| Col Ugwu–Irin (430 km, 80 de col) | Col muletier, 20 → 50 kt | 29 → 38 : minerai d'Ugwu | 145 → 76 % |
| Port d'Ugwu | 200 → 500 kt | 507 → 751 : bois scié, minerai, outils, grain d'Aarin | 253 → 150 % |
| Port de Baraka | 300 → 700 kt | 332 → 494 : grain d'Aarin, outils | 111 → 71 % |
| Port de Visiwani | 150 → 400 kt | 236 → 356 : huile de palme | 157 → 89 % |
| Port de Miji | 600 → 1 500 kt | 219 → 368 | 37 → 25 % |
| Port d'Agba | 400 → 900 kt | 107 → 205 | 27 → 23 % |
| Port de Bahari | 4 000 → 8 000 kt | 663 → 977 | 17 → 12 % |
| Port de Rasi | celui du joueur (pas plafonné dans le modèle) | 737 → 983 : tout le grain d'Aarin qui va à la mer | dépend du joueur |

### Ce que coûte chaque amélioration (mes chiffres)

- **Route empierrée :** capacité ×3, environ 1 000 jours de travail par km de plaine, ×3 en col.
- **Rail à voie unique :** 500 kt par an et par sens vers 1870, 1,5 Mt vers 1890 ; environ 150 000 par km de plaine (60 t de fer, 12 000 jours de travail, traverses, ponts, gares), ×3 en col ; tunnel environ 3 M par km. Fret par rail environ 0,15 la t-km contre 0,7 en charrette.
- **Exemples :** rail Aarin–Rasi environ 22 M ; Irin–Aarin environ 63 M (1,3 % du PIB d'Irin de 1860) ; ligne entière Irin–Aarin–Rasi environ 85 M.
- **Quai :** capacité du port +50 % par tranche.

### Déroulé par défaut sans Rasi (mes dates)

- Irin construit son réseau intérieur dès 1860 (5 % de son fret par rail, 40 % en 1890). Bahari a le sien hors du continent.
- Rail Irin–Ugwu vers 1880 (Irin et la ploutocratie d'Ugwu, pour le minerai).
- Rail intérieur d'Agba, plateau–côte, vers 1880 ; Baraka côte–plaine vers 1885.
- Rail Irin–Aarin par le col du milieu vers 1885, seulement si Aarin accorde le passage.
- Rail Aarin–Rasi : jamais sans Rasi.
- Tunnels Miji–Irin et Baraka–Irin : après 1890.
- Le rail de Miji (20 % de son fret en 1890) suppose une ligne côtière entre les principautés, qui se détestent : choix diplomatique.

### Arbre de choix d'un couloir entre deux pays

1. **Qui paie :** l'un des deux États, les deux à parts, ou une concession à un capital étranger (Bahari, la seconde puissance extérieure via Miji, Irin, les ploutocrates d'Ugwu).
2. **Droit de passage :** traité de transit, péage, ou zone franche autour de la gare ou du port.
3. **Écartement :** commun avec le voisin (le trafic passe) ou différent (protection, mais transbordement).
4. **Contrôle militaire :** ligne ouverte, ligne surveillée, ou couloir fortifié (Agba–Irin, Agba–Rasi).

### Les choix de Rasi

- **Route et rail Aarin–Rasi :** le levier principal. Rasi devient la sortie à la mer d'Aarin et, avec le col du milieu, d'Irin.
- **Port de Rasi :** sans quais, le rail ne sert à rien. C'est là que Rasi gagne (manutention, entrepôts, droits).
- **Se joindre ou non à la ligne d'Irin :** argent d'Irin et dépendance, ou ligne financée par Bahari, ou par la seconde puissance extérieure.
- **Route Agba–Rasi :** l'améliorer ouvre le commerce avec Agba mais aussi la route d'une reconquête ; la laisser mauvaise est un choix de défense.
- **Aarin :** le grain qui part fait monter le revenu des paysans mais peut aggraver la faim d'Aarin (18 % en 1860) ; Rasi peut soutenir un grenier ou laisser le marché faire.

## Atlas des couloirs en 1860 (16 déc., 14h)

La carte générale des couloirs (64 tronçons) est dans le fil. Pour chaque tronçon : relief, type de route, capacité, tonnage passé et tonnage voulu en 1860. Les volumes viennent du modèle de commerce (flux entre pays, répartis des régions qui produisent vers celles qui achètent), plus le grain que les villes tirent des autres régions de leur pays. Le seul rail de 1860 est celui d'Irin, du bassin du fer à la capitale.

### Types de route et capacités (mes choix)

| Type | Capacité (milliers de t par an, deux sens) | Dans le jeu |
| --- | --- | --- |
| Sentier muletier | 15 | mules et porteurs de 25 kg |
| Piste de montagne | 30 à 60 | charrette de 1,5 t, en lacets |
| Piste battue | 80 | charrette de 1,5 t, environ 20 km par jour |
| Route empierrée de montagne | 120 | charrette de 2,25 t |
| Route empierrée | 250 | charrette de 2,25 t, environ 27 km par jour, toute l'année |
| Rail métrique | 500 au départ | trains de 100 t |

Sur les passages entre pays, la capacité reste celle du modèle de commerce, pour que la carte et le modèle disent la même chose. Empierrer une piste fait baisser le prix du charroi d'environ moitié (charge 1,5 t → 2,25 t, vitesse 20 → 27 km par jour).

### Le barème du jeu est trop bas pour des couloirs de pays

- **Piste :** 1,5 mois-homme par km dans le jeu. Cela tient pour une piste débroussaillée.
- **Route empierrée :** le jeu demande 25 t de calcaire et environ 0,75 mois-homme de plus par km. Une vraie route empierrée du XIXe siècle demandait 1 000 à 2 500 t de pierre et 40 mois-hommes ou plus par km. Le jeu est 50 à 100 fois trop bon marché.
- **Rail :** environ 20 000 par km en plaine dans le jeu (60 mois-hommes, 40 t de rails, 70 t de planches, 500 t de calcaire). Une voie métrique coûtait plutôt 50 000 par km, soit 2,5 fois plus.
- **Barème réaliste retenu ici :** route empierrée, 40 mois-hommes et 1 000 t de calcaire par km en plaine. Voie métrique, 180 mois-hommes N, 15 Q, 1,5 T, 50 t de rails, 70 t de traverses, 1 500 t de ballast par km, plus 20 % pour les gares et les ponts. Relief comme dans le jeu (col bas ×2, col volcanique ×2,5, cordillère ×3). Le travail est payé au salaire du pays qui bâtit.
- Corriger les constantes du jeu est une décision à part, pour plus tard.

### Ports : le jeu et le monde

Un quai du jeu passe 150 t par semaine, soit 7 800 t par an.

| Port | Capacité 1860 (kt) | Passé / voulu (kt) | Quais du jeu équivalents |
| --- | --- | --- | --- |
| Bahari | 4 000 | 663 / 663 | 513 |
| Miji (3 ports) | 600 | 135 / 220 | 77 |
| Agba (3 ports) | 400 | 57 / 107 | 51 |
| Baraka (2 ports) | 300 | 133 / 332 | 38 |
| Ugwu (3 ports) | 200 | 152 / 507 | 26 |
| Visiwani | 150 | 115 / 236 | 19 |
| Rasi | 39 dans le jeu (5 quais) | 70 / 737 | 5 |

- **Un quai du jeu passe la moitié d'un quai réel de 1860** (environ 290 t par semaine pour 100 m). Progression proposée pour plus tard, en technologies : quai en bois 150 t ; quai en pierre et grues à vapeur, vers 1880, 300 t ; grues électriques et voies de quai, vers 1910, 600 t ; palettes et chariots, vers 1945, 1 500 t ; conteneurs, vers 1965, environ 15 000 t par semaine et par 100 m.
- **Rasi dans le jeu :** 5 quais, 39 000 t par an, et un poste juxtaposé de 5 niveaux au plus par frontière, 13 000 t par an. Le modèle fait passer 70 000 t d'Aarin par Rasi en 1860, et Aarin voudrait en faire passer 737 000. Avec les limites du jeu, il n'en passerait que 13 000.
- Le grain d'Aarin qui ne passe pas par Rasi charge aussi les ports d'Ugwu et de Baraka (181 000 et 154 000 t voulues viennent d'Aarin) : le port de Rasi est le goulot de tout le sud.

### Fiches par couloir

Coûts au barème réaliste, en millions (même monnaie que le jeu). Durées pour 600 ouvriers sur une route et 2 000 sur un rail. Les issues de 1960 sont des pistes à valider.

**1. Grain d'Aarin vers Irin** (336 km de plaine, piste)

- **1860 :** 80 000 t passées, 1 000 000 voulues (grain 770 000, bœufs 120 000, minerai 95 000). La piste de la frontière est pleine.
- **Projets :** empierrer, 4,8 M, environ 2 ans, capacité 250 000 t ; ligne de la capitale d'Irin à celle d'Aarin, 471 km, 19,8 M dont 1,5 M de matériel (70 trains), environ 4 ans.
- **Impact :** 100 000 t de grain de plus valent environ 41 M de ventes pour Aarin (415 la tonne chez lui). Une ligne pleine, c'est environ 380 M par an, la moitié du PIB d'Aarin, et le manque de vivres d'Irin (17 %) se couvre.
- **Qui paie :** Irin d'abord (il a le besoin, l'argent et les rails), seul ou par une compagnie concédée ; Aarin, en guerre civile, ne peut pas. Argent : budget d'Irin, ou emprunt placé à Bahari ou chez la puissance financière.
- **Issues 1960 :** Aarin grenier d'Irin et dépendant de lui ; Aarin refuse le passage et son grain part par Rasi ou Miji ; la guerre civile coupe la ligne.

**2. Aarin–Rasi, sortie de mer d'Aarin** (284 km, dont un col bas)

- **1860 :** 70 000 t passées, 737 000 voulues (vers Bahari 333 000, Baraka 181 000, Ugwu 154 000). Le col et le port de Rasi sont pleins.
- **Projets :** empierrer, 4,4 M, environ 2,5 ans ; rail, 14,6 M, environ 3,5 ans, 43 trains ; quais à Rasi en même temps, sinon ni la route ni le rail ne servent.
- **Impact :** Rasi devient la porte de mer d'Aarin et décharge les ports d'Ugwu et de Baraka.
- **Qui paie :** Rasi seul ne peut pas (sa dotation de départ est de 120 000 par an). Restent Bahari (premier acheteur du grain), Aarin, la puissance financière, ou une concession payée par un péage.
- **Issues 1960 :** Rasi carrefour avec port et rail ; Rasi ne bâtit pas et Aarin passe par Miji ; Agba prend la main sur la route.

**3. Col Aarin–Miji** (231 km, dont 109 dans la cordillère)

- **1860 :** 30 000 t passées à la frontière, 118 000 voulues (grain et bœufs vers Miji). Le col sert aussi à nourrir la côte de l'émirat du centre.
- **Projets :** empierrer, 3,8 M, environ 2,7 ans ; rail, 13,3 M, environ 3,7 ans.
- **Qui paie :** l'émirat du centre (sa ville jumelle regarde vers Aarin) avec l'argent de la puissance financière.
- **Issues 1960 :** l'émirat du centre prend le marché d'Aarin face à Rasi ; ou le col reste une route de migrants et de bœufs.

**4. Col Irin–Miji, sortie de mer d'Irin** (270 km, dont 115 dans la cordillère)

- **1860 :** 31 000 t à la frontière ; le col de la cordillère est plein à 91 % avec le grain de la côte. Voulu 110 000.
- **Projets :** empierrer, 6,6 M, environ 3 ans ; rail, 26,5 M, environ 4 ans ; un tunnel ensuite.
- **Qui paie :** l'émirat du nord, la puissance financière et Irin.
- **Issues 1960 :** l'émirat du nord devient le port d'Irin ; Irin passe plutôt par Ugwu ou par Rasi.

**5. Frontière Agba–Aarin** (178 km de plaine)

- **1860 :** 30 000 t passées, 345 000 voulues (grain d'Aarin vers Agba).
- **Projets :** empierrer, 2,9 M, environ 1 an ; rail, 8,9 M, environ 1,5 an.
- **Qui paie :** Agba, État centralisé qui veut le grain et l'influence sur Aarin.
- **Issues 1960 :** Aarin partagé entre les marchés d'Agba et d'Irin ; ou Agba ferme la frontière.

**6. Col Agba–Irin** (216 km, col volcanique)

- **1860 :** 16 000 t (fer et minerai), pas de goulot.
- **Projets :** empierrer, 4,8 M ; rail, 19,9 M. Peu de commerce : un projet militaire plus qu'économique.

**7. Route Agba–Rasi** (259 km, col bas)

- **1860 :** pas de commerce. Choix politique déjà décrit : commerce ou route d'une reconquête.
- **Projets :** empierrer, 5,3 M ; rail, 19,9 M.

**8. Baraka–Agba** (3 routes, 741 km)

- **1860 :** 40 000 t passées, 52 000 voulues (grain et poisson de Baraka). La route de l'intérieur est pleine à 80 %.
- **Projet utile :** empierrer la route de la côte, 204 km, 3,2 M, environ 1 an.

**9. Cols Baraka–Irin** (3 cols volcaniques)

- **1860 :** 20 000 t passées, 34 000 voulues (grain et poisson vers Irin). Le col du milieu est plein à 75 %.
- **Projet utile :** empierrer ce col, 167 km, 3,6 M, environ 2,5 ans ; rail 14,3 M, environ 3,5 ans.

**10. Irin–Ugwu et la cordillère d'Ugwu**

- **1860 :** 15 000 t à la frontière (minerai et poisson vers Irin) ; la côte d'Ugwu et son arrière-pays ne se parlent que par des pistes de montagne et un sentier.
- **Projets :** empierrer de la frontière à la capitale d'Ugwu, 279 km, 5,4 M, environ 3,5 ans ; rail de la capitale d'Irin à celle d'Ugwu, 435 km, 26,7 M, environ 6 ans.
- **Issues 1960 :** Ugwu devient le port d'Irin (la date par défaut est vers 1880) et Miji perd ce rôle.

**11. Bassin central d'Irin** (routes empierrées et la première ligne)

- **1860 :** routes à moins de 30 % de leur capacité ; elles seraient pleines si le grain d'Aarin passait.
- **Projets :** prolonger le rail vers le nord-ouest et vers le sud, 389 km, 25 M, environ 3 ans.

**12. Côte et plateau d'Agba**

- **1860 :** la piste du plateau est pleine à 78 % (62 000 t).
- **Projets :** empierrer cette piste, 103 km, 1,7 M, 8 mois ; rail de la capitale au plateau, 298 km, 15,2 M, environ 3 ans.

**13. Côte de Miji**

- **1860 :** 54 000 à 69 000 t sur la route des émirats ; la côte du sud est encore en piste.
- **Projets :** empierrer le tronçon du sud, 156 km, 2,9 M, 11 mois. Le cabotage fait le reste.

**14. Côte et plaine de Baraka**

- **1860 :** les pistes de la capitale vers la plaine sont pleines (69 000 t passées, 133 000 voulues).
- **Projets :** empierrer ces deux pistes, 279 km, 4,5 M, environ 2 ans ; rail, 13,1 M, environ 2,5 ans.

### Ce que l'atlas montre

- **Le goulot du sous-continent, c'est le grain d'Aarin :** il voudrait en sortir environ 2,2 millions de tonnes, il en sort environ 210 000.
- **L'argent n'est pas le premier obstacle pour les voisins :** une ligne coûte 1 à 3 % du PIB d'un pays moyen, et rapporte beaucoup plus. Ce qui bloque, c'est le passage (traités, guerre civile d'Aarin), les rails (Irin les fait), et les cols.
- **Pour Rasi, c'est l'inverse :** chaque projet coûte des dizaines d'années de sa dotation. Rasi ne peut peser que par son port, son poste frontière et le droit de passage qu'il accorde.

## Largeur des routes, pâture et relais (16 déc., 14h50)

La capacité d'un tronçon est la plus petite de trois limites :

- **Voie :** combien de charrettes passent, selon la largeur, la surface et le relief.
- **Pâture :** chaque charrette a 2 bœufs qui mangent le long de la route.
- **Douane :** le poste frontière, qui était la limite du modèle de commerce.

| Débit d'une voie, kt par an, en plaine | 1 voie | 2×1 voies | 2×2 voies |
| --- | --- | --- | --- |
| Piste battue | 34 | 114 | 216 |
| Route empierrée | 91 | 304 | 577 |

En relief, on multiplie : 0,85 en collines, 0,6 au col bas, 0,45 au col volcanique, 0,4 en cordillère. La pâture plafonne une piste à 68 kt en savane sèche (Aarin, Agba, Miji) et à 136 kt en savane humide ; une empierrée à 182 et 364 kt. Un relais tous les 25 km ajoute 100 charrettes par jour par niveau (33 kt sur piste, 67 kt sur empierrée) et mange 438 t de grain par an et par niveau. En 1860, les cols secondaires sont à une voie, et les deux cols de Miji sont empierrés (artères des émirats, mon choix).

Ce que ça change en 1860 : en plaine, élargir ne sert à rien, la pâture bloque avant. En montagne, la voie bloque : élargir ou empierrer paie. Aux frontières, c'est presque partout la douane qui bloque, donc une décision politique et non un chantier.

### Échelle des projets par couloir

À partir des relais, on suppose le poste frontière levé. Les relais coûtent peu à bâtir ; leur vrai coût est le grain qu'ils donnent aux bœufs (environ 13 000 t par an pour 2 niveaux sur le couloir 1). Les coûts sont au salaire du pays qui bâtit ; le rail du couloir 1 est au salaire d'Irin (20 M jusqu'à la frontière, 28 M jusqu'à la capitale).

| Couloir | Aujourd'hui | Relais 2 niveaux | Empierrer | Empierrer + relais 2 | Empierrer, 2×2 voies, relais 4 | Rail |
| --- | --- | --- | --- | --- | --- | --- |
| 1. Grain d'Aarin vers Irin | 68 kt | 114 kt, 0,2 M | 182 kt, 6,2 M | 304 kt, 6,4 M | 452 kt, 11,6 M | 568 kt, 20,1 M |
| 2. Aarin–Rasi, sortie de mer d'Aarin | 68 kt | 68 kt, 0,1 M | 182 kt, 4,4 M | 182 kt, 4,5 M | 346 kt, 8,1 M | 568 kt, 13,3 M |
| 3. Col Aarin–Miji | 30 kt | 114 kt, 0,1 M | 122 kt, 1,8 M | 122 kt, 1,8 M | 231 kt, 5,0 M | 568 kt, 13,0 M |
| 4. Col Irin–Miji | 50 kt | 114 kt, 0,1 M | 122 kt, 2,9 M | 122 kt, 3,0 M | 231 kt, 8,4 M | 602 kt, 26,2 M |
| 5. Frontière Agba–Aarin | 30 kt | 114 kt, 0,1 M | 182 kt, 2,9 M | 300 kt, 3,0 M | 300 kt, 5,3 M | 568 kt, 8,4 M |
| 6. Col Agba–Irin | 30 kt | 51 kt, 0,1 M | 137 kt, 4,8 M | 137 kt, 4,9 M | 260 kt, 8,9 M | 551 kt, 19,9 M |
| 7. Route Agba–Rasi | 50 kt | 68 kt, 0,1 M | 182 kt, 5,3 M | 182 kt, 5,4 M | 346 kt, 9,7 M | 568 kt, 19,9 M |
| 8. Baraka–Agba | 40 kt | 114 kt, 0,1 M | 273 kt, 3,2 M | 304 kt, 3,3 M | 400 kt, 5,9 M | 602 kt, 9,1 M |
| 9. Cols Baraka–Irin | 15 kt | 15 kt, 0,1 M | 41 kt, 3,5 M | 41 kt, 3,6 M | 200 kt, 9,0 M | 515 kt, 14,3 M |
| 10. Irin–Ugwu | 20 kt | 46 kt, 0,1 M | 122 kt, 5,4 M | 122 kt, 5,5 M | 200 kt, 9,9 M | 546 kt, 19,9 M |
| 12. Côte et plateau d'Agba | 68 kt | 114 kt, 0,1 M | 182 kt, 1,7 M | 304 kt, 1,7 M | 452 kt, 3,1 M | 568 kt, 4,8 M |
| 14. Côte et plaine de Baraka | 97 kt | 97 kt, 0,1 M | 258 kt, 2,0 M | 258 kt, 2,1 M | 490 kt, 3,8 M | 597 kt, 6,2 M |

- **Aarin :** ses propres pistes sont pleines à cause de la pâture. Deux niveaux de relais font +70 %, empierrer ×2,7, et seul le rail approche le demi-million de tonnes.
- **Aarin–Rasi :** c'est le col qui bloque, pas la pâture. Les relais n'y servent à rien ; il faut empierrer ou élargir le col.
- **Baraka–Irin :** col à une voie ; il faut 2 voies par sens pour dépasser 40 kt.

## PIB et commerce effectif (16 déc., 16h)

Avant, le PIB comptait les ventes voulues par chaque pays pour payer ses achats. Maintenant il compte ce que les voisins achètent vraiment, freiné par les routes, les cols et les ports. Trois règles (mes choix) :

- Sans débouché, on ne produit pas. Les importations se paient par les ventes : si les ventes ne suffisent pas, on importe moins et on refait sur place, dans la limite de la terre, du gisement et du climat. Le reste manque.
- Quand les voisins veulent plus que ce que les bras peuvent faire, on vend moins (Aarin ne fournit que 28 à 33 % du grain demandé).
- Une route ou un col se compte par sens : les charrettes qui montent le grain redescendent les outils. Un port se compte dans les deux sens à la fois.

### Ventes réelles, en millions

| Pays | 1860 voulu | 1860 réel | 1890 voulu | 1890 réel |
| --- | --- | --- | --- | --- |
| Irin | 531 | 92 | 741 | 92 |
| Agba | 446 | 41 | 175 | 60 |
| Bahari | 231 | 148 | 260 | 401 |
| Miji | 116 | 327 | 151 | 205 |
| Aarin | 87 | 63 | 150 | 141 |
| Baraka | 53 | 151 | 62 | 145 |
| Ugwu | 82 | 143 | 158 | 183 |
| Visiwani | 94 | 99 | 113 | 157 |

- Irin ne vend presque rien hors de chez lui : la charrette coûte 322 la tonne jusqu'à Miji. Ses outils sortent de l'usine à 6 et arrivent à 24. Seul le rail change ça.
- Agba vivait sur 4,4 Mt de minerai que personne n'achète (son port en prend 0,4 Mt).
- Ugwu vend outils et biens courants à Agba et à Miji moins cher qu'Irin, parce qu'il a la mer. C'est contraire à ce qui est prévu pour Ugwu (un peu de coton et de savon) : son prix de sortie est à revoir.

### Deux lectures du PIB

| Pays | PIB d'avant | Salaire qui suit les bras | Salaire qui reste |
| --- | --- | --- | --- |
| Agba 1860 | 1 506 | 1 738 (+15 %) | 1 318 (−12 %), 17 % d'actifs sans travail |
| Irin 1860 | 4 853 | 4 900 (+1 %) | 4 637 (−4 %) |
| Bahari 1860 | 4 173 | 4 242 (+2 %) | 4 011 (−4 %) |
| Miji 1860 | 834 | 965 (+16 %) | 954 (+14 %) |
| Irin 1890 | 9 305 | 9 377 (+1 %) | 9 063 (−3 %) |

- Avec la règle actuelle (bras libres, le salaire monte), les mineurs d'Agba deviennent tisserands et le PIB tient. Le coût caché : on fait chez soi, plus cher, ce qu'on achetait.
- Si le salaire ne monte pas, le manque de débouchés se voit : Agba perd 12 % en 1860, Irin et Bahari 3 à 4 %.
- Le niveau de vie ne voit pas encore le manque de vivres (Agba 62 % en 1860, Bahari 28 %, Irin 19 %) : à brancher.

Scripts : pib\_commerce.py et modele\_pib\_pays.py (option TRADE) dans les notes du fil.

## Douanes, ports et chômage (16 déc., 17h)

Charles a choisi : sans débouchés, le salaire reste et des gens perdent leur travail. Mes règles :

- La douane ne bloque plus : quelques commis dédouanent bien plus qu'une route ne porte. La limite d'un passage est la route de l'atlas (voie ou pâture), par sens. En 1890, ×1,5 (relais, entretien, sans grand chantier).
- Ports à la taille de ceux d'Afrique de l'Ouest vers 1880-1900 (rade et allèges) : Visiwani 250 kt, Ugwu 400, Baraka 500, Agba 600, Miji 800 en 1860 ; Bahari garde 4 000.
- Les sans-travail perdent leur salaire mais retournent au champ familial ou à la débrouille, à environ 40 % d'un salaire. Sans ce retour, la demande s'effondrait en chaîne (Agba à 74 % de chômage).

### Résultat en 1860

| Pays | PIB d'avant | PIB | Sans travail |
| --- | --- | --- | --- |
| Agba | 1 506 | 994 (−34 %) | 40 % |
| Irin | 4 853 | 4 304 (−11 %) | 14 % |
| Bahari | 4 173 | 3 893 (−7 %) | 11 % |
| Miji | 834 | 960 (+15 %) | 6 % |
| Visiwani | 173 | 186 (+8 %) | 5 % |
| Aarin, Baraka, Ugwu |  | ±1 % | 5 % |

En 1890 : Irin −9 % (13 % sans travail), Agba −5 % (10 %), les autres à ±1 %.

- Seules les sorties du grain d'Aarin restent pleines (route vers Rasi, col vers Irin, frontière d'Agba, col vers Miji) : c'est la pâture qui bloque, pas la douane. Parmi les ports, seul celui d'Ugwu est plein en 1860.
- Incohérence : Agba en 1860 a 40 % de sans-travail et il lui manque la moitié de ses vivres, alors que son plateau reste en friche. Dans la réalité, ces bras défricheraient le plateau.
- Baraka ne vend plus rien en 1890 : ses bras suffisent tout juste à son propre marché.

Script : pib\_chomage.py dans les notes du fil.

## Échelle des ports et des douanes (17 déc., 00h30)

Comme pour les routes : le débit d’un port est fixé par l’unité qui travaille (pirogue, allège, grue, poste à quai), et le site décide quels niveaux sont possibles. Chiffres : mes choix d’ordre de grandeur, au salaire 100 par mois et aux prix du modèle.

### Les niveaux de port

| Niveau | Unité qui fixe le débit | Débit par unité, par an | Plafond | Coût de l’unité | Manutention par t | Pertes | Site |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P0 Plage à pirogues | pirogue de barre, 12 hommes | 1,8 kt | \~60 pirogues par plage (\~110 kt) | 260 | 8 | 3 % | toute côte |
| P1 Rade et allèges | allège de 25 t, 16 hommes | 12,5 kt | 8 allèges par appontement de 100 m | 1 800, appontement 8 600 | 1,5 | 1 % | baie, lagune, estuaire, abri d’une île |
| P2 Wharf sur pieux | grue en tête de wharf, 24 hommes | 30 kt à bras, 80 kt à vapeur (1880+) | 4 grues par wharf de 300 m | grue 4 300 (vapeur 25 000), wharf 0,83 M | 1,0 / 0,4 | 0,5 % | côte ouverte à barre |
| P3 Quai maçonné | poste à quai de 100 m, 32 hommes (24 avec grues) | 45 kt à bras, 120 kt avec grues à vapeur | selon la côte abritée | 0,22 M (0,32 M avec grues) | 1,2 / 0,4 | 0 | abri naturel, ou derrière une digue (2,5 M le km, abrite \~6 postes) |
| P4 Docks et rail à quai (1890+) | poste équipé : 4 grues à vapeur, voie ferrée, magasins | 180 kt | selon la côte abritée | 0,55 M | 0,4 | 0 | P3 relié au rail |

Ce que chaque niveau apporte :

- **Manutention :** 8 par tonne à la plage, c’est le chiffre du modèle actuel, qui supposait la plage partout. 1,5 en rade, moins de 0,5 avec la vapeur.
- **Biens :** la plage ne prend ni bétail ni pièce de plus d’une demi-tonne. La rade prend le bétail et le vrac. Le wharf lève 2 t à bras, 10 t à vapeur. Au quai, le navire accoste et tout passe.
- **Fret de mer (mon choix de règle) :** en 1890, la mer ne descend à 0,005 par t-km qu’entre deux ports à quai. Avec un wharf à un bout, +30 %. En rade ou sur plage, +50 %, car les vapeurs attendent au mouillage et les plus gros évitent ces ports.

### Les ports du modèle en 1860 et 1890

Charge voulue après les limites des routes. L’équipement de 1860 est mon choix d’histoire.

| Port | Site | Équipement 1860 | Porte | Voulu 1860 | Voulu 1890 | Meilleur saut pour 1890 | Coût | Gain par an |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Visiwani | abri de l’île | 16 allèges | 200 kt | 191 kt (96 %) | 324 kt | 3 postes à grues vapeur | 0,97 M | 1,16 M |
| Agba | côte ouverte | 40 pirogues | 72 kt | 75 kt (104 %) | 234 kt | wharf à 3 grues vapeur | 0,90 M | 1,89 M |
| Baraka | lagune | 12 allèges | 150 kt | 174 kt (116 %) | 281 kt | 3 postes à grues vapeur (dragage +40 %) | 1,20 M | 1,57 M |
| Ugwu | baie profonde | 24 allèges | 300 kt | 348 kt (116 %) | 626 kt | 6 postes à grues vapeur | 1,67 M | 3,16 M |
| Miji | abri naturel | 5 postes à bras | 225 kt | 212 kt (94 %) | 412 kt | grues vapeur sur 4 postes | 0,40 M | 0,44 M |

- **Allèges ou quais :** ajouter des allèges suffit toujours en tonnage et ne coûte presque rien, mais ne gagne rien sur le fret. Le vrai choix est donc entre des bateaux qui attendent en rade et un chantier payé une fois, qui baisse le fret.
- **Qui paie :** chaque quai se rembourse en un an environ. La question n’est pas le prix mais qui paie. Le port d’Ugwu porte surtout le commerce d’Irin (bois scié, outils, minerai). La plage d’Agba plafonne à \~110 kt, il lui faut un wharf.
- **Hors échelle :** Bahari est un grand port européen ; sa part régionale passe de 341 à 666 kt. Rasi porte 102 kt en 1860 et 158 kt en 1890, surtout le grain d’Aarin venu par la route.

### Les douanes

L’unité est le guichet : 2 commis, 4 gardes, 1 peseur. Il dédouane 50 charrettes par jour, soit 13,5 kt par an sur piste et 28 kt sur empierrée. Au port, il en faut un par poste à quai (45 kt). Il coûte 3 600 à bâtir et 0,8 par tonne en salaires sur piste. Plein, à 10 % de droits sur des biens à \~1 000 la tonne (vivres, outils), il rapporte 1,35 M par an : il paie toujours.

Règle : un guichet qui manque n’arrête pas les charrettes. Ce qui dépasse passe sans payer (contrebande). La douane fixe donc la recette, pas le flux.

| Niveau | Ce que c’est | Droits perçus | Ce que ça donne |
| --- | --- | --- | --- |
| D0 Frontière ouverte | rien | 0 | ni contrôle du bétail, ni chiffres |
| D1 Poste de garde | garnison, péage par charrette, sans pesée | \~40 % du tarif | le compte des charrettes |
| D2 Bureau à guichets | pesée, tarif par bien | 85 % | politique commerciale par bien, statistiques |
| D3 Bureau, entrepôt sous douane et lazaret | transit sans payer, quarantaine du bétail | 90 % | port de transit (le grain d’Aarin par Rasi), bétail sain |
| D4 Douane de documents (1880+, télégraphe) | manifestes, wagons plombés, dédouanement à destination, poste juxtaposé | 95 % | guichet 3 fois plus rapide |

### En modèle

- **Ports :** la capacité fixe de chaque port est remplacée par unités × débit du niveau. La manutention dépend du niveau au lieu de 8 puis 6 partout. Le fret de mer de 1890 prend la pénalité du plus faible des deux ports. Les pertes s’ajoutent.
- **Douanes :** elles ne plafonnent plus les flux. Droits perçus = tarif × part couverte par les guichets × taux du niveau.

### En jeu (proposition)

- **Plage :** la plage du jeu (25 t par semaine) vaut à peu près une pirogue (35 t). On peut ajouter des pirogues, peu chères mais gourmandes en hommes.
- **Quai :** le quai du jeu (100 m, 150 t par semaine, 13 personnes) est un appontement en bois travaillé à bras, environ 1/6 d’un vrai poste à quai. Proposition : le quai reçoit un type. En bois 150 t ; maçonné 870 t avec 32 personnes ; maçonné à grues vapeur après recherche 2 300 t avec 24 personnes ; docks avec rail 3 460 t avec 30 personnes. Les équipements par catégorie de biens restent un bonus de spécialité.
- **Allèges :** ce sont les chalands des Ateliers de Miji, 240 t par semaine chacun sur une case de rade.
- **Wharf :** nouveau bâtiment pour les cases de côte ouverte.
- **Poste juxtaposé :** un niveau = un guichet, 260 t par semaine sur piste (50 aujourd’hui). Ce qui dépasse passe sans droits au lieu d’attendre ; le jeu perd déjà les droits quand des agents manquent. Le bâtiment suit les niveaux D1 à D4.
- **Effet sur l’équilibre :** un quai maçonné multiplie par 6 le débit du port de Rasi. Il cesse d’être un goulet.

## Orientations publiques de chaque État (17 déc., 00h45)

Même méthode que pour les routes et les ports : d’abord les leviers d’un État et leurs niveaux, puis le choix de chaque État, puis le modèle et le jeu. Taux et parts sont mes choix, tirés des profils posés dans le chat. Les budgets se calculent sur le PIB avec chômage (rev 79).

### Les leviers d’un État

| Levier | Niveaux | Ce que ça donne |
| --- | --- | --- |
| Prélèvement | tribut des chefferies (\~2 %) ; capitation et corvée (3-5 %) ; douane et monopoles (selon les guichets) ; foncier sur cadastre (5-7 %) ; impôts modernes (8 % et plus) | le budget, en part du PIB |
| Dépense | armée ; administration ; infrastructures (60 % part en entretien) ; mise en valeur (défrichage) ; industrie d’État ; cour ou culte | soldats, chantiers, hectares ouverts |
| Commerce | libre-échange ; tarif de recette ; protection des produits stratégiques ; préférence ou tutelle ; embargo | les droits et les refus du modèle de commerce |
| Projets | bâtit seul ; cofinance chez le voisin ; concession au capital étranger ; refuse | quels couloirs et quels ports avancent |
| Terre et gens | défrichage organisé ; accueil ou refus des migrants ; armée de conscription ou de métier | emploi, vivres, effectifs |

### Les fiches

| État | Doctrine | Impôt | Budget 1860 → 1890 | Priorités de dépense | Commerce | Projets |
| --- | --- | --- | --- | --- | --- | --- |
| Agba | tenir l’espace entre les deux chaînes, reprendre Rasi ; roi blessé | 5 % : capitation, corvée, foncier du noyau | 50 → 84 M | armée 40 %, mise en valeur 20 % (\~45 000 ha par an sur le plateau), infrastructures 15 % | protège fer, outils, charbon et vivres ; embargo sur Bahari | bâtit seul : côte et plateau, wharf, route vers Aarin (influence), route vers Rasi (militaire) ; refuse le capital étranger |
| Irin | s’assurer vivres et débouchés sans s’ouvrir | 5 % : foncier et douane | 215 → 422 M | infrastructures 30 %, armée 30 % | protège les fabriqués à 25 % | finance chez les voisins : rail vers Aarin, rail vers Ugwu, moitié des quais d’Ugwu, moitié du rail Aarin–Rasi en consortium ; pas de capital étranger chez lui |
| Aarin | tenir entre le conseil et le plénipotentiaire | 2 % : tribut | 15 → 27 M | armée et milices 40 %, administration 35 % | tarif de recette 10 % | ne finance rien ; accepte les projets des voisins contre de l’influence |
| Miji | trois principautés marchandes | 6 % : douane des ports et des cols | 58 → 81 M | infrastructures 35 % | Bahari plafonné à 20 % du commerce | finance ses cols ; accepte le capital de la seconde puissance |
| Visiwani | rente de l’huile, pouvoir local gardé par l’équilibre des voisins | 8 % : droit de sortie sur l’huile | 15 → 25 M | administration 45 % (police contractuelle), port | tarif 5 %, avance de la maison de Bahari | concessions à tous |
| Baraka | confrérie propriétaire des terres à grain | 4 % : dîme | 29 → 50 M | culte et écoles 25 %, armée 25 % (face à Agba) | vend son grain, tarif 10 % | côte et plaine, quais de la lagune, cols vers Irin ; rien vers Agba |
| Ugwu | ploutocratie, peu d’impôt direct | 3 % : douane du transit d’Irin | 20 → 34 M | armée 35 % | tarif 10 % | quais en concession, cofinancés par Irin |
| Bahari | puissance extérieure qui cherche débouchés et matières | 8 % : impôts modernes | 312 → 624 M | hors zone | libre-échange | maison de commerce à Visiwani, capitaux au dehors |

### Ce que ça change

- **L’argent ne retient pas les voisins :** même à ces taux bas, chacun paie toute sa liste de chantiers avant 1868. Ce qui retient un projet, c’est le temps de chantier (rail 40 km par an, empierrement 60 km par an), la doctrine et l’accord du voisin. Pour Rasi, au contraire, c’est l’argent.
- **Agba :** la mise en valeur du plateau (\~45 000 ha par an, de l’ordre de 27 000 emplois par an) répondrait à l’incohérence entre chômage et friche.
- **Armées :** \~73 000 soldats pour la zone en 1860, la moitié de l’estimation du 16 déc. (150 000).

### En modèle

- Le prélèvement de 10 % partout est remplacé par l’impôt de chaque État. Budget = impôt × PIB. Chaque fonction de dépense entre dans la demande : soldes, chantiers, défrichage qui ajoute des hectares.
- Les droits, protections, refus et embargos du modèle de commerce deviennent la ligne commerce de chaque fiche.
- Chaque État tire ses chantiers de sa file, si sa doctrine accepte le projet et si le voisin concerné consent.

### En jeu

- Chaque voisin est une fiche : doctrine, poids des dépenses, règle d’acceptation des projets.
- Le joueur agit sur l’accord (traités, prêts, alliances), pas sur l’argent des autres.
- Les orientations bougent avec les dirigeants et les crises. C’est le pont vers l’historicité.

## Armée, administration et services publics (17 déc., 01h00)

Avant : un seul bloc. 10 % d’impôt partout, dont 80 % paient des agents à 1,6 fois le salaire, soit environ 490 000 agents dans la zone en 1860, sans métier ni lien avec les orientations de chaque État.

Maintenant, chaque État a trois corps (ratios = mes choix) :

- **Armée** : un pourcentage de la population, soldat payé 1,1 salaire avec la ration.
- **Administration** : un agent pour N habitants, payé 1 salaire. L’État n’en paie qu’une part ; le reste vient des droits, cadeaux et prébendes pris sur les gens (impôt caché sur les revenus).
- **Services** (écoles, dispensaires, postes, police des villes) : un agent pour N habitants, payé 1,4 salaire.
- Ce qui reste du budget après la paie va aux travaux publics et à l’entretien.

| État | Armée | Administration | Services | Paie / budget | Droits pris sur les revenus |
| --- | --- | --- | --- | --- | --- |
| Agba (impôt 7 %) | 27 000 | 30 000 (1 pour 60) | 3 000 | 77 % | 1,3 % |
| Irin | 45 000 | 56 250 (1 pour 80) | 11 250 | 70 % | 0,5 % |
| Aarin (impôt 3 %) | 12 000 | 33 333 (1 pour 45) | 1 000 | 65 % | 2,1 % |
| Miji | 4 980 | 16 600 (1 pour 50) | 2 075 | 57 % | 1,2 % |
| Visiwani | 224 | 5 600 (1 pour 40) | 448 | 52 % | 0,9 % |
| Baraka | 8 400 | 17 500 (1 pour 60) | 2 100 | 66 % | 1,9 % |
| Ugwu | 6 020 | 8 600 (1 pour 100) | 1 075 | 79 % | 0,6 % |
| Bahari | 35 000 | 29 167 (1 pour 120) | 17 500 | 52 % | 0 |

Zone en 1860 : 139 000 soldats, 197 000 agents d’administration, 38 000 agents de services, 374 000 en tout (environ 600 000 en 1890).

Conséquences dans le modèle (relancé avec le chômage) :

- L’administration devient le plus gros corps public, mais l’ensemble compte moins d’agents que l’ancien bloc, parce qu’ils sont payés 1 à 1,4 salaire au lieu de 1,6.
- PIB : −2 à −3 % pour la plupart des pays, Agba et Aarin inchangés ; chômage à peu près le même (Agba 37 % en 1860, Irin 13 %, Bahari 11 %).
- Agba et Aarin ne pouvaient pas payer leur paie avec 5 % et 2 % d’impôt : je les ai montés à 7 % et 3 %, ce qui corrige les budgets de la section sur les orientations.
- Bahari garde le plus de marge pour les travaux (170 M en 1860) ; Ugwu et Agba en gardent le moins (4 et 21 M).

En jeu : chaque corps devient un levier (effectifs, solde, part payée par l’État). Moins de part payée allège le budget mais monte les droits pris sur les gens.

## Arsenal fiscal et obligations des États (17 déc., 01h30)

Chaque impôt est calculé sur une assiette du modèle (récoltes, hommes adultes, importations, exportations, consommation des villes, tonnes en transit). Taux et rendements = mes choix. Le rendement dit quelle part arrive au trésor : le reste part en frais, au fermier de l’impôt, aux chefs ou à la confrérie.

| État | Impôts principaux (1860, au trésor) | Trésor, % du PIB | Pris sur les gens, % du PIB | Solde à payer | Écart |
| --- | --- | --- | --- | --- | --- |
| Agba | douane 20 % (11 M), capitation 6 jours par homme (11 M), foncier du noyau (7 M), sel affermé, mines ; corvée 10 jours par homme | 3,3 % | 6,3 % | 68 M | −38 M |
| Irin | foncier 6 % (36 M), timbre et enregistrement (36 M), octroi des villes (18 M), patentes, douane, sel | 2,7 % | 3,8 % | 174 M | −70 M |
| Aarin | tribut des chefferies (46 M levés, 14 M remontent), douane mal tenue ; corvée | 2,2 % | 8,7 % | 16 M | −2 M |
| Miji | douane des ports (15 M), octroi des villes, foncier des vallées, péage des cols | 2,6 % | 4,2 % | 31 M | −11 M |
| Visiwani | droit de sortie sur l’huile (7 M), patente des compagnies étrangères, douane | 7,2 % | 8,5 % | 6 M | +4 M |
| Baraka | dîme de la confrérie (28 M levés, moitié à l’État), douane, capitation légère ; corvée | 2,8 % | 7,1 % | 20 M | −6 M |
| Ugwu | douane (8 M), foncier léger, vente des charges publiques ; corvée | 1,8 % | 2,9 % | 17 M | −7 M |
| Bahari | impôt sur les revenus et patentes (147 M), accises (84 M), foncier, droits de port | 6,5 % | 6,8 % | 183 M | +45 M |

« Pris sur les gens » ajoute au trésor ce que gardent les fermiers, les chefs, la confrérie et les agents (droits et cadeaux). En 1890 les parts bougent peu : trésor de 1,9 % (Miji) à 6,2 % (Bahari).

Obligations comptées : solde de l’armée, de l’administration et des services ; cour et culte (part des orientations) ; entretien des ouvrages (0,2 % du PIB) ; dette, aucune en 1860, puis le rail Irin–Aarin chez Irin en 1890 (environ 1,4 M par an).

Ce qui en sort :

- Avec des impôts d’époque, aucun voisin ne lève 10 % : 2 à 3 % en argent pour la plupart, 6 à 7 % seulement chez Bahari et Visiwani.
- Sauf Visiwani et Bahari, aucun État ne paie sa solde en argent. L’écart est ce que le budget global devra fermer : solde en nature (ration prise sur le tribut, terres données aux soldats), plus de droits pris par les agents, moins d’agents, ou dette.
- Là où l’État lève par des intermédiaires (chefferies d’Aarin, confrérie de Baraka), les gens paient beaucoup plus que ce que le trésor reçoit.
- Les péages de transit (couloir d’Aarin, cols de Miji, col d’Ugwu) ne rapportent presque rien tant que les couloirs restent petits ; ils deviennent un enjeu avec le rail.
- Correction de Charles sur la défense : Agba et Irin ont une industrie militaire complète (armes légères, munitions, artillerie), les autres un peu de chaque. L’intégration des chaînes militaires entre pays est un enjeu diplomatique, pas traité ici.

## Grandes compagnies, propriétaires et actifs d’État (17 déc., 01h35)

Charles (01h24-01h26) : le trou se comble par dette publique et levée de fonds. Irin, Miji et Ugwu passent par la finance nationale classique, Baraka par des levées religieuses et l’aide internationale, comme Aarin. Irin devrait lever plus, c’est l’État le plus mature. Agba mêle nature et planche à billets ; la partie monétaire est laissée de côté. Le cadre financier commun devient un axe entre États, à côté de la stabilité politique et des coopérations logistique et commerciale.

Grandes compagnies en 1860 (noms descriptifs, parts, marges et propriétaires = mes choix d’après les profils ; ventes = production du modèle) :

| Pays | Compagnie | Ventes | Propriétaires |
| --- | --- | --- | --- |
| Agba | Forges et mines royales | 23 M | État 70 %, cour 30 % |
| Agba | Tissages des grandes familles du noyau | 58 M | familles |
| Agba | Domaine royal du plateau (loyers) ; arsenal royal | 11 M | État |
| Irin | Compagnie des forges et ateliers | 119 M | privés 70 %, État 30 % |
| Irin | Charbonnages | 34 M | privés 60 %, État 40 % |
| Irin | Filatures et tissages | 57 M | privés |
| Irin | Domaines publics (forêts, terres) ; arsenaux | 24 M | État |
| Aarin | Greniers et grands troupeaux des chefferies | 54 M | chefferies |
| Miji | Cotonnades et sucreries du centre | 140 M | seconde puissance 40 %, princes 30 %, marchands 30 % |
| Miji | Ateliers de machines du nord ; chantier et armement du sud | 22 M | princes et seconde puissance |
| Visiwani | Huileries et plantations | 46 M | Ugwu 35 %, Miji 25 %, Bahari 25 %, rentiers locaux 15 % |
| Baraka | Domaines à grain de la confrérie | 72 M | confrérie |
| Ugwu | Scieries et meubles ; ateliers d’outils et de coton | 24 M | grandes familles, État 10-15 % |
| Bahari | Forges et machines, charbonnages, pêcheries et armement | 240 M | privés ; arsenal et ports à l’État |

Ce que les actifs d’État apportent (60 % du bénéfice versé, capital ≈ une année de ventes, mes chiffres) :

- Agba : 3,5 M par an (0,4 % du PIB), le trou passe de −3,9 % à −3,5 %.
- Irin : 8,3 M par an (0,2 %), le trou passe de −1,7 % à −1,5 %. Ses actifs valent environ 73 M, à peu près un an de trou : de quoi garantir un emprunt, pas de quoi s’en passer.
- Ugwu : 0,2 M. Ailleurs, l’État ne possède presque rien : le capital est aux chefferies (Aarin), à la confrérie (Baraka), aux princes et à la seconde puissance (Miji), aux étrangers (Visiwani), aux grandes familles (Ugwu) ou aux privés (Bahari).
- Les ports et la douane sont déjà comptés dans l’arsenal fiscal ; les arsenaux coûtent et ne rapportent pas.

Les actifs d’État aident peu à payer, mais ils servent de garantie pour emprunter. Le trou reste à fermer par la dette, l’aide et la nature.

## La seconde puissance (17 déc.)

Modélisée comme un pays complet, branchée sur le PIB et le commerce. Chiffres et réglages sont mes choix.

**Profil retenu**

- 2,5 M d’habitants, croissance 1,2 %/an, peu de terres cultivables (6 % de 4 M ha).
- Industrie au palier le plus avancé du sous-continent, mines avancées, agriculture et pêche moyennes (elle pêche pour elle, pas pour vendre).
- Distances par mer : \~3 500 km de Miji et de la nation de l’est, 3 000 de Bahari, 3 700 de Rasi.
- Rivalité avec Bahari (refus de 15 % de ses produits) ; préférence de Miji (octroi de 5 %).

**Ce que donne le modèle**

- PIB 2,7 Md en 1860 (1 075 par habitant, 10 % sans travail), 5,0 Md en 1890 (1 402 par habitant).
- Ventes 571 M en 1860, toutes des fabriqués : outils 77 kt, meubles 16, fer 15, appareils 14, biens de consommation 6. En 1890 : 344 M, outils 81 kt, fer 31, meubles 21. Elle manque de vivres et les achète.
- Elle prend des parts aux vendeurs d’outils, surtout Irin et la nation de l’est. Bahari reprend le poisson qu’elle vendait.
- Effet sur le PIB des autres : moins de 3 %.
- Correction du 17 déc. (Charles) : pas de vente de poisson, un petit pays qui vend des outils et d’autres fabriqués.

**Les risques pour Rasi quand il prend l’argent d’un partenaire**

Les sept premières lignes sont les mots de Charles.

| Partenaire | Le risque pour Rasi |
| --- | --- |
| Irin | Investisseur qui peut vite t’entraîner dans un conflit |
| Miji | Éteindre ton potentiel |
| Aarin | Te faire prendre des positions ethniques et te fragiliser toi-même |
| Agba | Veut ta mort |
| Bahari | Réduire ton indépendance même si elle dit te la donner |
| Visiwani | Rien à offrir à part essorer tes profits |
| Ugwu | Essorer tes profits |
| Seconde puissance | Ses risques propres, ci-dessous |

**Risques propres à la seconde puissance (mes propositions)**

- **L’enclave :** elle garde chez elle les ateliers qui font les outils et les machines, et installe à Rasi le montage. Rasi grandit sans monter en gamme.
- **Le pion contre Bahari :** prendre son argent refroidit Bahari, gros client et gros fournisseur de Rasi.
- **L’argent qui part vite, et l’éviction (gardé par Charles) :** elle revend vite les actifs qu’elle détient à Rasi. Son argent rachète et recycle des actifs anciens au lieu d’en bâtir de nouveaux, et part si les salaires montent ou si le marché d’Irin se ferme ou entre en guerre civile.
- **La concurrence de Miji :** les émirats reçoivent déjà ses investissements. Rasi se bat avec eux pour le même argent.
- La dépendance technique (machines, pièces, normes) est retirée : elle n’existe pas dans le modèle.

## Budget global des États (17 déc.)

Chaque trou (section arsenal fiscal) est comblé comme Charles l’a décidé : finance nationale classique pour Irin, Miji et Ugwu ; levées religieuses et aide internationale pour Baraka ; aide pour Aarin ; nature pour Agba (la planche à billets est laissée, faute de monnaie dans le modèle) ; Irin lève plus. Taux, parts et rythmes sont mes choix. Trou et PIB vont en ligne droite de 1860 à 1890.

| État | Comment le trou est comblé | Résultat en 1890 |
| --- | --- | --- |
| Irin | Lève +0,5 pt du PIB en 1860, +1,2 pt en 1890 (21 → 99 M/an). Emprunte le reste à 4,5 %, 70 % chez lui, 30 % chez Bahari et la seconde puissance | Dette 3,2 Md (38 % du PIB). Intérêts = 48 % des recettes, au-delà du quart dès 1876 |
| Miji | Emprunte tout à 5,5 %, 40 % chez lui, 60 % chez la seconde puissance (Bahari ≤ 20 %) | Dette 1,3 Md (97 % du PIB). Intérêts au-delà du quart des recettes dès 1868 |
| Ugwu | Emprunte tout à 6 %, moitié chez lui, moitié chez Irin | Dette 0,6 Md (54 % du PIB). Intérêts au-delà du quart des recettes dès 1867 |
| Agba | En nature : 38 → 33 M/an de corvée et de réquisitions (3,9 → 2 % du PIB), soit environ deux fois la corvée actuelle | Pas de dette |
| Baraka | Trou de 6 → 19 M/an : moitié par levée de la confrérie, moitié par l’aide | 186 M d’aide en 30 ans |
| Aarin | Aide d’environ 2 M/an | 53 M d’aide en 30 ans |
| Visiwani, Bahari | Excédent | Prêteurs possibles |

**Ce que ça montre**

- Emprunter pour combler un trou qui revient chaque année ne tient pas trente ans : les intérêts dépassent le quart des recettes en 7 à 16 ans.
- Pour l’éviter, il faut lever plus dès 1860 : environ +1,5 pt du PIB pour Irin (trésor de 2,7 à \~4,2 %) et Miji, +1 pt pour Ugwu. Irin finit alors à 8 % du PIB de dette, Miji à 9 %, Ugwu à 0.
- La dette placée à l’étranger donne du poids aux prêteurs : vers 1890, Bahari et la seconde puissance tiennent \~1 Md de dette d’Irin et \~0,8 Md de celle de Miji, Irin \~0,3 Md de celle d’Ugwu. C’est le terrain du « cadre financier commun ».
- L’aide demandée par Baraka et Aarin reste petite à côté de l’excédent de Bahari (45 → 115 M/an).

**Corrections de Charles (17 déc., 02h26)**

- Les crises de la dette restent possibles.
- **Irin :** méfiance envers Bahari, donc pas de capital de Bahari pour sa dette. Il emprunte 85 % chez lui et 15 % chez la seconde puissance (\~0,5 Md en 1890, mes parts). Crise toujours vers 1876.
- **Miji, trois finances :** une continentale, une plus dépendante du partenaire, une plus autonome qui se projette sur Bahari et Rasi. Ma lecture : le nord emprunte chez Irin et sur le continent, le centre chez la seconde puissance, le sud chez ses marchands, avec Bahari et Rasi. Trou réparti selon la population (47/37/16 %, mon choix) : dettes 1890 de 0,55, 0,43 et 0,22 Md ; crises en 1869, 1869 et 1868. La séparation change qui tient la dette, pas la date de la crise.

**Le problème de la zone (mots de Charles, 02h32)** : faible fiscalité, faible productivité et potentiel économique bloqué par la logistique. Les trois se tiennent : sans routes, pas de ventes ; sans ventes, pas de base à taxer ; sans impôt, pas de routes.

**Le cadre en trois temps (mots de Charles)**

1. Des économies affaiblies par les faibles liens logistiques de chacun.
2. De lourds budgets dus aux guerres et aux investissements type rail. Les offres ne doivent pas apparaître de nulle part : il faut une demande de construction au préalable. La gestion des appels d’offres internationaux pour les équipements est à voir plus tard.
3. Puis une crise des finances publiques.

Le tout avec une forte concurrence régionale et des envahisseurs économiques et physiques.

Guerres et rail ne sont pas encore dans le budget ci-dessus : avec eux, les crises viennent plus tôt.

## Historicité 1860-1900 : les nœuds (17 déc.)

Ma proposition, construite sur les décisions de Charles (profils des dirigeants, conflits posés, budget global, cadre en trois temps). Chaque nœud mêle de l’inévitable et du malléable ; Rasi n’est pas le faiseur de roi, ses leviers sont la logistique et l’appareil productif.

| Quand | Ce qui arrive | Ce qui bouge | Leviers de Rasi |
| --- | --- | --- | --- |
| Dès 1860 | Le grenier d’Aarin est bloqué : \~1,8 Mt de grain voudraient sortir, \~0,2 passent | Qui ouvre la route : Irin par le rail, Agba par l’influence contre soutien militaire, Rasi par sa route vers le port | Route Aarin–Rasi, port |
| Années 1860-1870 | Guerre civile d’Aarin : les deux peuples vivent mélangés sur les mêmes terres (vivres, coton, bœufs, cuir), le conseil s’oppose au plénipotentiaire, le troupeau fond | Moment, durée, vainqueur ; soutien militaire d’Agba contre de l’influence ; position d’Irin, qui veut son rail ; réfugiés et grain qui ne sort plus | Garder la route vers son port ouverte ou fermée, accueillir ou non, ne pas prendre parti pour un peuple |
| 1860-1870 | Agba met son plateau en valeur (\~45 000 ha/an), paie en nature (corvée doublée) et vend du grain vers 1870. Roi blessé dans son ego | Où va le grain d’Agba, et ce que la corvée fait à l’ordre intérieur | Acheter ou faire transiter le grain d’Agba, ou fermer |
| 1867-1869 | Crise de la dette d’Ugwu, puis des trois principautés de Miji | Qui rachète la dette et prend la main : Irin (Ugwu, Miji nord), seconde puissance (Miji centre), Bahari et Rasi (Miji sud). Le schisme de Miji et la lutte interne d’Ugwu peuvent s’y ouvrir | Prêter peu, ouvrir son port au sud de Miji |
| Années 1870 | Appels d’offres du rail : la demande de construction vient d’abord (Irin–Aarin \~20 M ; Aarin–Rasi par Irin, un consortium ou un appel ouvert) | Qui gagne les équipements, écartement, contrôle militaire du rail | Accepter ou non l’Aarin–Rasi, ses propres ateliers |
| Vers 1876 | Crise de la dette d’Irin, méfiant envers l’étranger et sans argent de Bahari | Impôt plus lourd, armée réduite ou fuite en avant | Marché, fournisseur et pivot logistique d’Irin |
| 1876-1895 | Guerre Irin–Agba, au moins une fois | Moment, durée, ampleur ; axe Agba–Ugwu qui prend Irin en tenaille ; place de Rasi ; vainqueur | Logistique et production ; Agba voit Rasi comme une cible |
| Tout le long | Envahisseurs économiques : Bahari cherche débouchés et matières premières ; la seconde puissance investit par Miji et revend vite ses actifs | À qui Rasi ouvre son capital | Choix du partenaire, avec ses risques (tableau plus haut) |
| Tout le long | Visiwani : guerre dissuadée tant que personne n’a d’industrie militaire | Si quelqu’un s’arme, la dissuasion tombe | Rester hors du jeu ou s’y placer |
| Tout le long | Années sèches et pression démographique ; Bahari manque déjà \~27 % de ses vivres, Irin \~17 % | Qui a le grain et les routes au bon moment | Grain et transit |
| Vers 1895 | Début de la guerre civile d’Irin (\~1895-1930), qui fait grandir Baraka et Ugwu | Le déclencheur : dette, guerre perdue, industrialisation fragile | Neutralité, transit, accueil |

### Nœud 1 : le grenier d’Aarin bloqué (dès 1860)

En 1860, Aarin voudrait vendre environ 1,8 Mt de grain et de bétail par an, et ses routes n’en sortent qu’environ 0,2 Mt. Le grain est convoité par tous (Charles), mais Aarin ne finance rien : celui qui ouvre la route prend de l’influence sur lui. Tout ce qui suit est ma proposition, sauf mention.

**Ce qui arrive forcément**

- Une route de plaine plafonne à environ 68 kt par an : la limite est la pâture des bœufs, pas la largeur. Seuls les relais, l’empierrement ou le rail la lèvent.
- Aarin ne paie pas : impôt 3 % du PIB, budget 15 → 27 M, dont 40 % à l’armée et aux milices. Il accepte les projets des voisins contre de l’influence.
- Les voisins manquent de grain : Irin environ 17 % de ses vivres, Bahari environ 27 %. La pression pour ouvrir Aarin dure tout le siècle.
- Tant que le grain ne sort pas, il se vend mal : salaire d’Aarin 51 à 62, faim 15 à 18 %, départs vers Miji.

| Sortie | Voulu en 1860 | Passe en 1860 | Ouvrage qui débloque | Coût | Porte ensuite | Qui paierait |
| --- | --- | --- | --- | --- | --- | --- |
| Col du milieu vers Irin (336 km) | 1 000 kt | 68 kt | rail | 20 M | 568 kt | Irin |
| Route Aarin–Rasi (284 km) | 737 kt | 68 kt | empierrer, puis rail | 4,4 M, puis 13,3 M | 182 kt, puis 568 kt | personne seul : Irin, un consortium ou un appel ouvert |
| Frontière Agba–Aarin (178 km) | 345 kt | 30 kt | poste doublé, puis empierrer avec relais | presque rien, puis 3 M | 60 kt, puis 300 kt | Agba (route d’influence) |
| Col Aarin–Miji (231 km) | pas chiffré | 30 kt | poste doublé, puis relais | presque rien, puis 0,1 M | 60 kt, puis 114 kt | principautés du centre et du sud |

Ce que vaut chaque issue en 1890 : sans rail, 1 739 kt restent bloquées ; avec le rail Irin–Aarin, 1 144 kt ; avec Irin–Aarin–Rasi, 354 kt. Cela suppose que les fermes d’Aarin suivent.

**Ce qui peut bouger**

- Qui ouvre en premier, donc vers qui Aarin penche : Agba (la route la moins chère, contre de l’influence et un soutien militaire), Irin (le rail, cher, mais il a le besoin et les rails), Miji (petit débit par les cols) ou Rasi.
- Ce que paie Aarin pour le passage : traité, péage, zone franche ou droit de garnison.
- Le moment. Sans Rasi, Agba double son poste et pousse sa route dans les années 1860 ; Irin pose son rail vers 1885 si Aarin accorde le passage ; la route Aarin–Rasi ne se fait jamais sans Rasi.
- La guerre civile (nœud 2) peut fermer une sortie : les routes traversent les terres mêlées des deux peuples.

**Leviers de Rasi**

- Empierrer la route Aarin–Rasi (4,4 M pour 182 kt) et faire suivre son port. Rasi ne peut pas payer seul : il choisit un partenaire, avec les risques du tableau des partenaires.
- Proposer le rail Aarin–Rasi (13,3 M) en consortium ou en appel ouvert. Il ouvre aussi un couloir Irin–Rasi.
- Acheter le grain d’Aarin pour le revendre par son port, ou vivre du seul transit.
- Ne rien faire : le grain part alors vers Agba ou Irin, et Aarin avec lui.

**Enchevêtrement**

Charles (17 déc., 02h45) : pas un seul ouvreur. Quand un pays agit avec un autre, on suit les retombées économiques, politiques et diplomatiques selon les objectifs financiers, stratégiques et militaires de chacun. Aarin a un énorme potentiel agricole, donc tout le monde le veut.

| Acteur | Ce qu’il cherche | Ce qu’il fait pour le grain | Retombées |
| --- | --- | --- | --- |
| Agba | Son marché intérieur et ses importations ; une prise sur les agriculteurs d’Aarin avant la guerre civile, avec ses propres objectifs chez eux (Charles) | Double son poste, empierre sa route avec relais (3 M, 300 kt) et achète le grain des agriculteurs (ma proposition) | Une clientèle chez les agriculteurs, qui pèse dans la guerre civile ; Irin y voit Agba s’approcher de son grenier ; le grain d’Aarin concurrence le plateau d’Agba (ma proposition) |
| Miji, principauté du centre | Faire passer le flux chez elle ; c’est elle qui a le financement, et elle fait la transformation agricole (Charles) | Financée par la seconde puissance, pose relais et poste doublé au col (114 kt) par sa ville jumelle côté Aarin et vend par son port (ma proposition) | Prend l’avance sur les ports du nord et du sud ; la seconde puissance prend pied dans le grain d’Aarin ; le port de Rasi perd ce transit (ma proposition) |
| Miji, principauté du nord | Son industrie ; garder son port devant les deux autres (Charles) | Peu de prise directe : sa ville jumelle regarde Irin ; elle pousse le rail d’Irin pour que le grain finisse à son port (ma proposition) | Se range derrière Irin face au centre et à la seconde puissance (ma proposition) |
| Miji, principauté du sud | Les finances publiques les plus fragiles, elle a le plus besoin du flux (Charles) ; commerçante, sans plaine ni ville jumelle | Pas de col vers Aarin : elle baisse ses droits de port, ou s’allie à Rasi ou à Bahari (ma proposition) | Si le centre prend tout le flux, ses finances plongent ; un partenaire naturel pour Rasi (ma proposition) |
| Irin | Couvrir son manque de vivres (\~17 %) et garder Agba loin de son grenier | Rail du col du milieu (20 M, 568 kt) si Aarin accorde le passage | Plus de dette avant sa crise de 1876 ; le rail donne un couloir militaire vers le sud (ma proposition) |
| Rasi | Le transit et un port qui vit | Route ou rail Aarin–Rasi, avec un partenaire | Hérite des risques du partenaire choisi |
| Aarin | Tenir entre le conseil et le plénipotentiaire | Laisse passer contre de l’influence et des péages | Chaque route s’attache à un des deux peuples et devient une ligne de la guerre civile (ma proposition) |

Miji, ce sont trois États en un : même profil, industries différentes, chacun pour soi, et leurs trois ports se font concurrence (Charles). Chaque nœud doit donc donner à chaque principauté ses propres objectifs.

**Fins possibles**

- Fusion d’Agba et d’Aarin (Charles).
- Cession partielle : Agba absorbe une partie d’Aarin (Charles).
- Sécession d’une partie d’Aarin (Charles).
- Irin absorbe le nord d’Aarin, ou tout (Charles).
- Les zones d’influence de Miji (centre, sud) protègent une partie d’Aarin sans l’absorber, car elles ne veulent pas d’arrière-pays (Charles).
- Aarin grenier d’Irin et dépendant de lui (section rail).
- Le grain d’Aarin part par Rasi ou par Miji (section rail).
- La guerre civile coupe les routes (section rail).

Aarin peut donc se balkaniser : c’est le bassin agricole le plus important, avec les meilleures terres, donc une question de survie à long terme pour chaque État (Charles). Ces fins restent à explorer, c’est cent ans d’histoire à écrire.

### Nœud 2 : la guerre civile d’Aarin (années 1860-1870)

La cause, selon Charles : Aarin a énormément de terres agricoles, de forêts et de métiers à forte main-d’œuvre possibles, mais tout ce potentiel est retenu par une logistique très faible. Les voisins proposent leurs projets, et Aarin risque de signer des accords léonins avec tout le monde, parce qu’il n’a pas vraiment d’État centralisé. Il lui manque beaucoup pour faire nation et État moderne.

**Ce qui arrive forcément (Charles)**

- Les éleveurs veulent formaliser un État qui lève l’impôt et fait de la diplomatie. Leur commerce est simple (ils vendent leurs bêtes chez les voisins), la logistique tient sur eux, et ils ont d’autres revenus que la production locale.
- Leur programme : lever plus d’impôts, réduire la part des chefs, qui gardent 50 à 60 % des recettes dues à l’État central, et faire des projets locaux au lieu de tout laisser au financement étranger.
- Concrètement : le tronçon interne de la route de Miji n’est pas fait par Miji ; Irin ne paie pas tout le rail ; les compagnies de transport et les péages créés sur le sol d’Aarin gardent leurs recettes en local.
- Ils posent cette question de structuration publique dès le premier chantier, bousculent des chefs et baissent leur part. Ça se passe très mal : heurts entre tout le monde, et les puissances étrangères tournent autour.
- Les troubles commencent vers 1865-1866. À ce moment, deux projets routiers sont validés : celui d’Agba et celui de Miji. À Miji, une graine aléatoire choisit entre deux projets : par dette internationale, avec des financiers de Bahari, d’Irin et surtout d’Ugwu derrière la principauté du sud ; ou par la principauté du centre, avec l’appui de la seconde puissance.
- Irin se range d’abord du côté des agriculteurs, qui rapportent beaucoup. En retard sur ses propres projets publics, il comprend que pousser les agriculteurs revient à pousser Agba, et se tourne vers les éleveurs.
- Selon le projet de Miji retenu, un front Irin–Miji soutient les éleveurs.
- Élément fixe : les éleveurs perdent la guerre.

**Les deux lectures du conflit (Charles)**

- Le gros problème de la période : chômage et sous-emploi, en plus des bas salaires. Exporter du grain compte, mais le chômage touche bien plus les agriculteurs que les éleveurs, donc l’effort que les éleveurs demandent aux agriculteurs ne passe pas.
- Lecture des élites : les chefs ne veulent pas perdre leur avantage ; les éleveurs veulent une nation puissante, s’enrichir et commercer ; les notables agriculteurs ne veulent pas perdre leur petit avantage.
- Lecture du peuple : le petit peuple agriculteur est pauvre et sans travail. Celui des éleveurs vit plutôt bien et, un peu qualifié, fournit le gros des travailleurs du centre de Miji (ma lecture de « la boucle centrale »).

**Ce qui peut bouger (Charles)**

- Le degré de leur défaite et le soutien qu’ils reçoivent.
- Le projet routier de Miji retenu : dette internationale avec le sud, ou seconde puissance avec le centre (graine).
- La place de Rasi et la façon dont le conseil des nations du sud se fait. À cette période, Rasi siège au conseil : il ne tourne plus autour.

**Enchevêtrement**

| Acteur | Ce qu’il cherche | Ce qu’il fait dans la guerre | Retombées |
| --- | --- | --- | --- |
| Éleveurs | Un État qui lève l’impôt, fait de la diplomatie et garde chez lui les recettes des routes et péages (Charles) | Bousculent les chefs, baissent leur part, demandent plus d’impôts (Charles) | Perdent (Charles). Selon le degré : troupeau vendu ou saisi (le −35 %), exil vers Miji et Rasi (ma proposition) |
| Chefs et agriculteurs | Garder leur part des recettes et leurs accords avec les voisins (ma lecture) | Résistent à la centralisation, avec Agba derrière eux (nœud 1) | Gagnent. Aarin reste peu centralisé et exposé aux accords léonins (ma proposition) |
| Agba | Le grain et une prise sur les agriculteurs (nœud 1, Charles) | Soutient les agriculteurs ; sa route est lancée (Charles) | Du côté vainqueur, ce qui ouvre la cession partielle ou la fusion (ma proposition) |
| Irin | Le grain, sans faire monter Agba (Charles) | Passe des agriculteurs aux éleveurs (Charles) | Du côté perdant : son rail vers Aarin se négocie avec des vainqueurs proches d’Agba (ma proposition) |
| Miji, centre | Le flux par sa route (nœud 1) | Si la graine lui donne la route, la fait avec la seconde puissance ; front avec Irin pour les éleveurs (Charles) | Perd avec les éleveurs ; la seconde puissance peut revendre vite ses actifs (ma proposition) |
| Miji, nord | Son industrie et son port | Suit Irin dans le front (ma proposition) | Peu touché, garde son lien avec Irin (ma proposition) |
| Miji, sud | Le flux, ses finances sont les plus fragiles | Si la graine lui donne la route, la fait par dette internationale : Bahari, Irin, surtout Ugwu (Charles) | Si sa route prend, ses finances fragiles portent une dette de plus ; sinon elle reste hors du flux (ma proposition) |
| Ugwu | Placer son argent dans le flux d’Aarin (ma lecture) | Premier financier de la route du sud de Miji, avec Bahari et Irin (Charles) | Créancier du sud de Miji alors qu’il est lui-même endetté, crise possible dès 1867 (ma proposition) |
| Rasi | Une place au conseil des nations du sud (Charles) | Base arrière possible des éleveurs (Charles) | Doit choisir son rapport avec les agriculteurs vainqueurs (Charles) |

**Leviers de Rasi (les questions de Charles)**

- Comment les éleveurs perdent, et quel soutien Rasi leur donne comme base arrière.
- Quel rapport Rasi entretient avec les agriculteurs d’Aarin qui gagnent.
- Si Rasi propose son propre projet d’infrastructure à Aarin à ce moment : c’est autour de cette période que Rasi est prêt à lancer ce genre de projet.
- Comment Rasi pose la table au conseil des nations du sud.

**Degrés de défaite (ma proposition)**

- Défaite négociée au conseil : les éleveurs gardent une place et une petite part de l’impôt central.
- Défaite nette : les chefs reprennent leur part, les éleveurs partent en exil à Miji ou à Rasi.
- Écrasement : Aarin se fragmente, vers la sécession ou la cession partielle (fins du nœud 1).

### Nœud 3 : le plateau d’Agba et la corvée (1860-1870)

Ce nœud se joue à la sortie de la guerre civile d’Aarin. Il mêle trois choses : la reconstruction d’Aarin, la vente du grain d’Agba et la corvée (Charles).

**Le point de départ (Charles)**

- Agba ne reprend pas du tout les éleveurs réfugiés, et il y a des massacres au passage : une exaction connue de tous. Les éleveurs sont le même peuple que Miji, donc Miji en garde un ressentiment. C’est Agba qui tue les éleveurs réfugiés (Charles).
- Aarin sort de la guerre avec un troupeau qui a perdu 40 % de ses bêtes (Charles ; le modèle dit −35 %) et des bras en moins. L’export facile de bœufs n’est plus là : il faut relancer l’agriculture et beaucoup d’autres choses.
- Le grain d’Agba sert d’abord à nourrir Agba, ensuite, en cas de surplus, à l’export.

**Où va le grain d’Agba (Charles)**

- Le premier marché du continent, c’est Irin. Presque tout le monde fait son économie sur le marché intérieur d’Irin. Mais Agba et Irin ne feront pas la paix de sitôt. Irin ne refuse pas le grain : c’est Agba qui ne veut pas nourrir l’ennemi. Comme le Maroc et l’Algérie, aucun des deux ne dit non, mais personne n’envoie rien chez son voisin.
- Dos au mur, Agba passe des accords contre nature avec Bahari. Personne sur le continent ne veut de Bahari : on voit venir l’impérialisme. L’embargo d’Agba contre Bahari tombe donc vers 1870 (ma lecture).
- Irin n’aime pas voir Agba dans les bras de Bahari. Il tente un rapprochement : un petit projet de route pour soulager le marché intérieur d’Agba de son grain.
- Agba passe aussi par la route de Rasi et pousse pour elle.

**Où va le grain d’Aarin (Charles)**

- Aarin sent vite que son grain est en surplus. Il exporte par Miji, et à cette période Aarin et Rasi ont déjà lancé les travaux pour exporter par Rasi : un autre port où décharger.
- Les agriculteurs comprennent qu’ils sont seuls : Irin ne les a pas soutenus, Miji ne les soutiendra jamais. Ils cherchent l’appui de tout le monde : Bahari comme client, la seconde puissance comme acheteuse de grain, Rasi.
- La route empierrée du port de Rasi jusqu’au plateau d’Aarin, Aarin la négocie entièrement avec Bahari, sans Rasi, puis la propose à Rasi. Le marché d’Agba se ferme et Aarin veut diversifier.
- Agba voit une de ses routes d’export concurrencée par Aarin.
- Miji contre-attaque. Laquelle des trois principautés mène la contre-attaque n’est pas encore dit.

**La corvée (Charles)**

- Le roi d’Agba sait qu’il lui faut du revenu pour ses ambitions et son budget. Il impose aux gens de travailler, et ça crée une crise.
- Situation cocasse : des natifs d’Agba fuient vers Baraka, Irin et Aarin, pendant que des gens de Baraka et d’Aarin viennent à Agba.
- Les fuyards mettent une certaine pression sur Rasi. C’est un problème pour l’avenir.

**Ce que ça fragilise (Charles)**

- Agba est encore plus mêlé qu’avant.
- Les marchés intérieurs et les routes d’export de beaucoup de pays sont compromis, et les flux de commerce se redessinent. Tout le monde veut diversifier.
- Le peuple d’Agba ne soutient pas son roi et commence à poser des questions sur lui.
- Mais ça s’atténue : les deux grands problèmes d’Agba ont toujours été la faim et le travail. Paradoxalement, les choses peuvent bien tourner.

**Rasi dans ce nœud (Charles)**

Rasi est à peu près un port neutre, mais il est toujours vu comme Bahari. Les autres ne doivent pas savoir que Rasi n’est pas Bahari.

**Enchevêtrement**

| Acteur | Ce qu’il cherche | Ce qu’il fait | Retombées |
| --- | --- | --- | --- |
| Roi d’Agba | Nourrir Agba, puis exporter ; du revenu pour ses ambitions (Charles) | Corvée, accords avec Bahari, route de Rasi (Charles) | Le peuple pose des questions, mais faim et travail reculent (Charles) |
| Peuple d’Agba | Fuir la corvée (Charles) | Part vers Baraka, Irin, Aarin (Charles) | Agba plus mêlé ; fuyards qui pèsent sur Rasi (Charles) |
| Irin | Garder Agba loin de Bahari (Charles) | Petit projet de route pour le grain d’Agba (Charles) | Rapprochement possible malgré l’absence de paix (ma lecture) |
| Agriculteurs d’Aarin | Reconstruire, vendre leur surplus, diversifier (Charles) | Cherchent Bahari, la seconde puissance, Rasi ; négocient la route avec Bahari (Charles) | Concurrencent une route d’export d’Agba (Charles) |
| Miji | Garder le transit d’Aarin (ma lecture) ; ressentiment après l’exaction (Charles) | Contre-attaque (Charles) | Laquelle des trois principautés : ouvert |
| Bahari | Un pied sur le continent (ma lecture) | Accords avec Agba ; client et financeur de la route d’Aarin (Charles) | Tout le continent craint l’impérialisme (Charles) |
| Seconde puissance | Du grain (Charles) | Acheteuse possible du grain d’Aarin (Charles) | Concurrente de Bahari à Aarin (ma lecture) |
| Rasi | Rester un port qui vit (ma lecture) | Reçoit une route négociée sans lui, des fuyards et le grain d’Agba (Charles) | Vu comme Bahari par tous (Charles) |

**Leviers de Rasi (ma proposition, tirée de ton récit)**

- Accepter ou refuser la route qu’Aarin a négociée avec Bahari.
- Quelle position tenir face aux agriculteurs d’Aarin, qui se demandent si Rasi les soutient.
- Laisser passer ou non le grain d’Agba sur sa route.
- Accueillir ou renvoyer les fuyards d’Agba.
