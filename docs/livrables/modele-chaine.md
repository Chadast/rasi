# Modèle de chaîne de Rasi

Audit du 10 décembre 2026, sur le commit ebb5470. Il répond à la demande de Charles de 21h51 : un modèle qui vérifie l'équilibrage sans tester tous les chemins à la main. Aucun fichier du jeu n'a été modifié.

## Ce que fait le modèle

Le modèle charge les fichiers du jeu et calcule, pour chaque bâtiment et chaque palier de recherche, le **coût variable d'une unité**. Ce coût additionne :

- les salaires ;
- les outils (usure des ouvriers et de l'équipement) ;
- les bœufs ;
- les intrants ;

et retranche les sous-produits.

- **Palier :** au palier p, toutes les recherches d'étape p ou moins sont adoptées (`TECHS.*.stage`). Le palier 1 est sans recherche, le palier 10 couvre tout l'arbre. Le site est au niveau 1, à effectif maximal, avec une pratique de 1.
- **Chaîne :** on fixe un palier par bâtiment. Chaque intrant produit dans la chaîne se paie au coût variable du voisin qui le fabrique, plus une marge (0 ou 10 %) et le charroi (une demi-journée de piste, ou rien). Les autres intrants se paient au prix du marché du jeu. Les parités d'import ne servent pas de prix d'achat.
- **Part des outils :** elle est mesurée sur le coût de transformation, c'est-à-dire salaires, outils et bœufs, sans les intrants achetés. Sinon une huilerie, dont 95 % du coût est la noix, ne pourrait jamais dépasser quelques pour cent.

### Les fichiers

Tout est dans `rasi-v4/modele/` :

- `modele_chaine.js` : les calculs ;
- `scenarios.js` : les cas ci-dessous ;
- `lancer_modele.js` : le lanceur ;
- `resultats.json` : tous les chiffres.

Pour le relancer sur une nouvelle version du jeu : `node lancer_modele.js <dossier du jeu>`.

## 1. La chaîne du savon

Le cas de référence de Charles est le suivant : savon au palier 1, huilerie et charbonnerie au palier 3, exploitation forestière et palmeraie au palier 6. Les intrants se paient au coût du voisin, sans marge, avec une demi-journée de charroi.

| Maillon | Coût variable par unité |
|---|---|
| Bois brut, palier 6 | 6,3 la tonne (21 livrée, dont 15 de charroi) |
| Noix de palme, palier 6 | 123 la tonne |
| Charbon de bois, palier 3 | 185 la tonne |
| Huile de palme, palier 3 | 939 la tonne |
| **Savon, palier 1** | **3 210 la tonne**, dont 2 500 de salaires et 674 d'intrants |

Le savon se vend 669 sur le marché, et son prix d'import est de 600.

- **Le blocage vient de la savonnerie elle-même :** 0,12 t par mois pour une équipe de 3 (`FACILITIES.soapworks.crewOutputMonth`), soit 40 kg par ouvrier.
- **Les intrants seuls dépassent déjà le prix du savon** (674 contre 669), même avec un amont amélioré.
- **Toute la chaîne au palier 10** ramène le savon à 540, ce qui ne suffit qu'après tout l'arbre.
- **Variante en mémoire, savonnerie dix fois plus productive** (1,2 t par équipe et par mois), dans le cas de référence :
  - le savon coûte **928 la tonne**, dont 250 de salaires et 674 d'intrants ;
  - avec la formule d'import de Charles, le savon importé vaudrait 1 315 ;
  - la chaîne serait alors rentable d'environ 40 % avant capital, sans être hors de proportion.
- **Effet des deux corrections passées :** c'est la productivité qui a été baissée trop loin. Le prix d'import (600 pour un savon qui contient 0,6 t d'huile à 1 700) est aussi trop bas.

## 2. Effet de +3 paliers en amont

Ce tableau donne le coût variable de l'aval au palier 1, intrants au coût du voisin et charroi d'une demi-journée.

| Aval | Prix du marché | Amont au palier 1 | Amont au palier 4 | Aval au palier 4, amont au palier 1 |
|---|---|---|---|---|
| Charbonnerie (amont : bois) | 183 | 269 | 246 (−8 %) | 195 (−28 %) |
| Charbonnerie sans charroi (en lisière de forêt) | 183 | 180 | 158 (−12 %) | — |
| Huilerie (noix, bois) | 1 857 | 1 481 | 1 164 (−21 %) | 1 262 (−15 %) |
| Fosse de sciage (bois) | 58 | 46 | 41 (−10 %) | 38 (−17 %) |
| Briqueterie (argile, bois) | 85,7 | 95 | 86 (−9 %) | 81 (−15 %) |
| Forge (fer, charbon, minerai, bois) | 28,1 | 92 | 55 (−40 %) | 74 (−20 %) |
| Bas fourneau (minerai, charbon, bois) | 183 | 2 284 | 1 724 (−25 %) | 1 526 (−33 %) |
| Savonnerie (huile, noix, bois, charbon) | 669 | 3 570 | 3 242 (−9 %) | 2 745 (−23 %) |

Pour la charbonnerie, l'exemple de Charles, le bois amélioré de 3 paliers lui fait gagner 22 la tonne (8 %). Sa propre recherche lui en fait gagner 74 (28 %). Ce qui pèse chez elle, c'est le charroi des 6 t de bois et son propre rendement d'environ 1 t par ouvrier et par mois.

Quand l'amont pèse beaucoup dans le coût de l'aval (forge, fer, huilerie), l'amont amélioré aide plus que la recherche de l'aval.

## 3. Les prix d'import avec la formule de Charles

Voici comment le modèle applique la formule :

- il prend le pays le plus performant sur le produit ;
- les salaires valent 100 × 1,5 ;
- le site est au palier 10 ;
- les intrants sont payés à leur coût variable du palier 3, avec les mêmes salaires ;
- il ajoute 50 % de marge à l'export.

La parité de Rasi garde le fret et la douane de 8 % du jeu.

| Bien | Prix d'import actuel | Prix d'import par la formule | Rapport | Coût de Rasi au palier 1 |
|---|---|---|---|---|
| Fer | 150 | 1 497 | ×10 | 1 712 |
| Savon | 600 | 2 109 | ×3,5 | 3 764 |
| Outils | 25 | 70,5 | ×2,8 | 25,5 (avec le fer à 183) |
| Briques | 30 | 64,6 | ×2,2 | 99 |
| Argile | 4 | 8,3 | ×2,1 | 10,1 |
| Charbon de bois | 150 | 195 | ×1,3 | 292 |
| Calcaire | 5 | 5,9 | ×1,2 | 8,5 |
| Huile de palme | 1 700 | 1 908 | ×1,1 | 1 563 |
| Bois scié | 34 | 33,8 | ×1,0 | 51 |
| Bois brut | 8 | 6,7 | ×0,8 | 11,3 |
| Minerai de fer | 40 | 30,4 | ×0,8 | 37,5 |
| Vivres | 134 | 33 | **×0,25** | 129 |
| Noix de palme | 222 | 58 | **×0,26** | 195 |

### Ce que la formule montre

- **Le fer, le savon et les outils sont sous-évalués aujourd'hui.** La formule les ramène vers leur coût réel, comme Charles l'attendait. Avec des outils à environ 70, une forge locale devient rentable.
- **Les vivres et les noix de palme s'effondrent**, parce que les arbres de recherche de la ferme et de la palmeraie multiplient la production par 15 et par 10. Les autres arbres la multiplient par 2 à 7. Avec ces arbres, une ferme de Rasi sans recherche (129 le sac) n'aurait aucune chance face à des vivres importés à 38. La formule ne marche donc qu'une fois les gains des arbres rendus comparables entre secteurs, ou avec un palier plus bas pour le pays leader.
- **Le bois et le minerai restent à peu près où ils sont.** Rasi reste compétitif sur la matière première brute sans recherche, grâce au fret qui protège les biens lourds.
- **Le fer reste hors de portée** même par la formule : 6 t de charbon par tonne de fer, avec un charbon à environ 200, font un fer à 1 500. Dans la réalité, le fer valait environ dix fois le charbon. Il faut que le fer monte, que le charbon devienne moins cher (meilleur rendement des charbonniers), ou les deux.

## 4. Part des outils : proposition de cibles par secteur (à valider)

Les cibles sont exprimées en part du coût de transformation, au départ puis après tout l'arbre. Le tableau donne aussi l'usure des outils qu'il faudrait pour les atteindre (en caisses par ouvrier et par mois, contre 0,05 aujourd'hui pour tous) et l'usure annuelle de l'équipement des recherches qu'il faudrait (contre 10 % aujourd'hui).

| Secteur | Cible au départ | Cible après l'arbre | Part aujourd'hui (départ / fin) | Usure des ouvriers nécessaire | Usure de l'équipement nécessaire |
|---|---|---|---|---|---|
| Fosse de sciage | 15 % | 80 % | 1 % / 8 % | 0,63 | 538 % par an |
| Huilerie | 10 % | 60 % | 1 % / 54 % | 0,40 | 12 % |
| Forge | 12 % | 50 % | 1 % / 7 % | 0,49 | 140 % |
| Bas fourneau | 12 % | 50 % | 1 % / 6 % | 0,51 | 190 % |
| Mine de fer | 12 % | 50 % | 1 % / 5 % | 0,51 | 254 % |
| Carrière | 12 % | 40 % | 1 % / 3 % | 0,49 | 244 % |
| Exploitation forestière | 10 % | 40 % | 1 % / 11 % | 0,40 | 50 % |
| Pêcherie | 8 % | 30 % | 1 % / 9 % | 0,31 | 42 % |
| Briqueterie | 6 % | 30 % | 1 % / 5 % | 0,23 | 93 % |
| Savonnerie | 6 % | 30 % | 1 % / 3 % | 0,23 | 187 % |
| Ferme vivrière | 5 % | 30 % | 1 % / 17 % | 0,19 | 20 % |
| Argilière | 5 % | 25 % | 1 % / 3 % | 0,19 | 218 % |
| Palmeraie | 4 % | 25 % | 1 % / 23 % | 0,15 | 10 % |
| Abattoir | 4 % | 20 % | 1 % / 44 % | 0,15 | 10 % (déjà au-dessus) |
| Charbonnerie | 3 % | 20 % | 1 % / 4 % | 0,12 | 65 % |
| Ranch | 2 % | 20 % | 1 % / 13 % | 0,07 | 17 % |

Je propose comme outil-intensifs dès le départ :

- le sciage ;
- les mines et la carrière ;
- la forge et le bas fourneau ;
- la forêt ;
- l'huilerie.

Ce sont des métiers de scies, de pics, de coins, d'enclumes et de presses. L'élevage, la charbonnerie en meules et la cueillette restent peu outillés.

- **Atteindre 50 à 80 % par la seule usure** demande des taux absurdes : 140 à 540 % par an, soit un équipement remplacé plusieurs fois par an. Il vaut mieux augmenter les caisses d'équipement des recherches de ces secteurs (`TECH_EQUIP`) que leur usure.
- **Ce que cela change pour la demande d'outils :** au départ, un site outil-intensif userait 4 à 7 caisses par mois au lieu de 0,5. Une forge sans recherche fait 7 caisses par ouvrier et par mois, donc un forgeron équipe environ 12 à 15 ouvriers de ces secteurs.

## 5. Charbon minéral

Il n'existe pas encore comme bien. Il est prévu comme gisement (`DEPOSITS.coal`, data_carte_espace.js) et comme futur bien sans effet (`FUTURE_GOODS.coal`, data_diplomatie_exterieur.js). Les profils de pays lui donnent déjà des chiffres : Agba l'exporte, Miji l'importe massivement. Le seul charbon du jeu est le charbon de bois.

## Hypothèses du modèle

- Le palier 10 est le plafond théorique (pratique à 1) ; la montée de la pratique n'est pas modélisée.
- Le capital (amortissement, prêt, fonds de roulement) est exclu du coût variable. Le financement sera revu avec le secteur financier.
- Les bœufs de l'élevage sont payés au prix du marché du jeu (380 la tête), qui n'a pas été recalculé.
- La part du fret dans la parité est déduite de la parité actuelle, en supposant que le pays vend à son prix d'import.
- Le poisson, le lait, la viande et les noix ne voyagent pas (`localOnly`). Leur prix « par la formule » ne sert qu'à comparer.
- Pour atteindre la cible des outils, je change l'usure. Ce n'est qu'une façon de chiffrer la cible ; le moyen reste à choisir.
