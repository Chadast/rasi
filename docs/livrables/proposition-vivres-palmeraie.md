# Vivres et palmeraie : la mécanisation remplace le travail par du capital

Version 2 du 10 déc. 2026 (22h48), après tes retours de 22h45-22h47 : on garde la division violente du personnel ; le prix des vivres part de 100 (ou de 70) et glisse en douceur vers 40. Proposition seulement, rien n'est codé.

Calcul : `modele/proposition_vivres.py` (sortie `modele/proposition_vivres.json`). Constantes du jeu reprises : salaire 100, contremaître 160 (un dès 11 ouvriers), ration d'un bœuf 0,2 sac par mois, bœuf à 380 vécu 8 ans, intérêt 6 %, panier vivres 0,467 sac par ménage et par mois, site de 20 ha au niveau 1, 0,833 sac par ha et par mois sans recherche.

## 1. La règle de construction de l'arbre

1. Le personnel suit les effets actuels du jeu : ÷2 au palier 5 (outils attelés), ÷1,5 au palier 8 (battage), ÷1,7 au palier 10 (blocs), soit ÷5,1 au total.
2. Le rendement par hectare suit aussi les effets actuels : ×2,8 au total.
3. Ce qui change : chaque palier immobilise du capital (caisses d'équipement et bœufs par hectare). Les caisses sont calées palier par palier pour que le coût d'un sac reste à environ 10 % sous le prix, qui baisse du même pourcentage à chaque palier.
4. Au départ, un ouvrier à la houe tient 1,67 ha (départ à 100) ou 2 ha (départ à 70) au lieu de 1 ha aujourd'hui. C'est ce qui permet un prix de départ bas sans perte.

## 2. Ferme de 20 ha retenue : départ à 100, 14 personnes, outils à 28

Effectifs entiers à chaque palier (13 ouvriers et 1 contremaître au départ), sans demi-ouvrier ni demi-bœuf.

| Palier | Recherche | Personnes | Caisses d'équip./ha | Bœufs | Prix | Coût | Part du capital |
|---|---|---|---|---|---|---|---|
| 1 | Sans recherche | 13 + 1 contremaître | 0 | 0 | 100 | 92 | 5 % |
| 2 | Semences adaptées | 13 + 1 | 3 | 0 | 90 | 82 | 7 % |
| 3 | Charrue attelée | 13 + 1 | 27 | 6 | 82 | 74 | 27 % |
| 4 | Rotation et jachère | 13 + 1 | 27 | 6 | 74 | 67 | 26 % |
| 5 | Outils attelés | 7 | 71 | 10 | 67 | 61 | 61 % |
| 6 | Fumure | 7 | 77 | 10 | 60 | 55 | 62 % |
| 7 | Sélection des variétés | 7 | 91 | 10 | 54 | 49 | 65 % |
| 8 | Battage à manège | 5 | 91 | 14 | 49 | 45 | 73 % |
| 9 | Petite hydraulique | 5 | 95 | 14 | 44 | 40 | 73 % |
| 10 | Exploitation en blocs | 3 | 96 | 16 | 40 | 36 | 82 % |

- Les effectifs suivent les divisions du jeu, arrondies à l'entier : 13 ouvriers, puis 7 (÷2), 5 (÷1,5), 3 (÷1,7).
- Production par ouvrier : 1,2 sac par mois au départ, 15,6 au palier 10 (×13).
- Usure du site : 2,7 caisses d'outils par mois au départ, 33 au palier 10.
- La « part du capital » regroupe outils, bœufs et intérêts. La part des seuls outils va de 5 % à 54 %.

**Règle pour le codage (Charles, 23h06)** : pas de demi-choses dans le jeu. Ouvriers, contremaîtres, bœufs et caisses sont toujours des nombres entiers, à chaque palier comme à chaque tick.

Départ à 70 (même règle) : 10 ouvriers sans contremaître au départ, 2 au palier 10 ; coût 63 puis 36 ; jusqu'à 105 caisses par ha.

## 3. La courbe des actifs agricoles

Part des actifs qu'il faut dans les fermes pour nourrir tout le monde en vivres (hors palmeraie, viande, poisson, lait) :

| Palier | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Départ à 100, 14 personnes | 39 % | 34 % | 24 % | 22 % | 11 % | 10 % | 8 % | 6 % | 5 % | 3 % |
| Départ à 70 | 28 % | 24 % | 17 % | 16 % | 8 % | 7 % | 6 % | 5 % | 4 % | 2 % |

La chute est violente aux paliers 5, 8 et 10, là où le personnel est divisé : ce sont les vagues d'exode rural.

## 4. Prix d'import des vivres (ta formule)

Pays leader au palier 10, salaires ×1,5, marge export 50 % :

| Prix des outils et des bœufs | Départ à 100 | Départ à 70 |
|---|---|---|
| Aujourd'hui (outils 28, bœuf 380) | 59 | 58 |
| Plus bas (outils 20, bœuf 250) | 48 | 45 |
| Moitié (outils 14, bœuf 190) | 39 | 36 |

L'import ne tend vers 40 que si les outils et les bœufs baissent d'environ moitié, ce qui rejoint ton idée que ces coûts baisseront derrière. Avec les prix d'aujourd'hui, une ferme locale du palier 10 garde une marge confortable face à l'import.

## 5. Les trois points de vigilance

1. **La ferme dépend des outils bon marché.** Avec des outils à 70, la ferme perd de l'argent dès le départ (coût 99 pour un prix de 100), dès le palier 2 elle perd de l'argent et ne s'en remet pas (coût 74 au palier 10 pour un prix de 40). L'industrie des outils doit suivre.
2. **La demande d'outils devient très forte.** Au palier 10, un site use 33 caisses par mois, soit environ 0,7 caisse par sac, ou 0,33 caisse par ménage et par mois rien que pour les vivres. Le nombre de caisses par hectare est un réglage : moins de caisses, c'est des vivres moins chers plus tôt et moins de pression sur les outils.
3. **La hausse des salaires frappe surtout le début.** Avec des salaires ×1,3 (raréfaction du personnel), la ferme du départ coûte 118 pour un prix de 100 ; au palier 10, elle coûte 38 au lieu de 36. La hausse des salaires pousse donc à mécaniser, ce qui va dans le sens de ton histoire.

## 6. Palmeraie : reste travail-intensive, 1 cueilleur pour 4 ha au palier 10

Choix de Charles (23h13). Site de 48 ha, effectifs entiers à chaque palier, outils à 28. Prix actuel de la noix dans le jeu : 222 la tonne.

| Palier | Recherche | Cueilleurs | ha par cueilleur | Coût par tonne |
|---|---|---|---|---|
| 1 | Sans recherche | 20 + 1 contremaître | 2,4 | 204 |
| 2 | Techniques de récolte | 20 + 1 | 2,4 | 197 |
| 3 | Entretien des palmeraies | 19 + 1 | 2,5 | 174 |
| 4 | Sélection des plants | 19 + 1 | 2,5 | 160 |
| 5 | Pépinières | 18 + 1 | 2,7 | 151 |
| 6 | Plantations organisées | 16 + 1 | 3,0 | 126 |
| 7 | Gestion agronomique | 16 + 1 | 3,0 | 121 |
| 8 | Exploitation mécanisée | 14 + 1 | 3,4 | 125 |
| 9 | Gestion intensive | 14 + 1 | 3,4 | 120 |
| 10 | Agro-industrie de plantation | 12 + 1 | 4,0 | 112 |

- Production par cueilleur ×2,8 ; le rendement par hectare monte jusqu'à ×1,75.
- Équipement : de 0 à 20 caisses par ha, et 5 bœufs par site à partir du palier 8.
- Part des outils : de 4 % à 23 % ; avec bœufs et intérêts, le capital pèse 37 % au palier 10. La palmeraie reste donc portée par le travail.
- Au prix actuel de 222, la marge passe de 9 % au départ à près de 100 % au palier 10. Le prix de la noix devra donc baisser lui aussi au fil des paliers, comme celui des vivres ; sa trajectoire reste à fixer.

## 7. Taille des exploitations

Avec la division violente, un site de 20 ha finit à 3 ouvriers. La marge par hectare reste stable (8 à 10 par mois) car le prix baisse avec le coût ; la marge par ouvrier monte de 9 à 57 par mois.

Je propose de garder 20 ha par niveau, avec un plafond au niveau 5 (environ 60 ha) pour la ferme vivrière : au palier 10, un tel site emploie 9 ouvriers. Les autres options (laisser grandir jusqu'à 110 ha, ou faire payer la terre) restent possibles.

## 8. Chaîne de l'huile : positionnement et marges (10 déc. 2026, 23h23)

Demandé par Charles à 23h21. Calcul : `modele/chaine_huile.json`. Hypothèses : chaque maillon vend à son coût + 10 % ; la palmeraie, l'huilerie et la savonnerie sont au même palier ; huilerie et savonnerie gardent leurs effets actuels du jeu (tableau d'économie unitaire, effectif max) ; bois brut à 30 et charbon de bois à 184, prix de marché actuels.

Recettes du jeu : l'huilerie presse 6,67 t de noix par tonne d'huile au départ, 4,86 t au palier 10 ; la savonnerie met 0,6 t d'huile par tonne de savon au départ, 0,45 t au palier 10.

| Palier | Noix (t) | Huile (t) | Huile ÷ vivres, à la tonne | Savon (t) | Savon ÷ huile |
|---|---|---|---|---|---|
| 1 | 225 | 1 740 | 1,7 | 4 060 | 2,3 |
| 3 | 192 | 1 410 | 1,7 | 3 310 | 2,4 |
| 5 | 166 | 1 110 | 1,7 | 2 510 | 2,3 |
| 6 | 138 | 900 | 1,5 | 1 800 | 2,0 |
| 8 | 137 | 880 | 1,8 | 1 270 | 1,4 |
| 10 | 123 | 710 | 1,8 | 910 | 1,3 |

Prix actuels du jeu : noix 222, huile 1 857 (import 1 700), savon 669 (import 600). Ta formule d'import donne environ 1 950 pour l'huile.

Ce que ça montre :
1. **L'huile est bien placée.** Elle part de 1 740, près du prix actuel, et descend vers 710. Elle reste 1,5 à 1,8 fois plus chère que les vivres à la tonne, ce qui reste sous sa valeur nourrissante (une huile apporte environ 2,5 fois plus de calories qu'un grain). Une huile locale bat l'import dès le départ.
2. **La noix fait le prix de l'huile.** Elle pèse 92 à 95 % du coût de l'huilerie ; le pressage n'ajoute que 5 à 8 %. Le prix de la noix doit donc suivre celui de l'huile : en gros, prix de la noix = (prix de l'huile ÷ 1,1 − coût du pressage) ÷ tonnes de noix par tonne d'huile. Avec l'arbre proposé, la noix passe de 225 à 123.
3. **La savonnerie ne tient pas.** Neuf ouvriers y font 0,36 t de savon par mois au départ : les salaires coûtent 2 500 par tonne, et l'huile seule (1 040 par tonne de savon) dépasse déjà le prix du savon (669). Pour vivre, le savon devrait se vendre environ 4 000 au départ. Deux leviers : vendre le savon environ 1,3 à 1,5 fois le prix de l'huile à la tonne, et multiplier la production de la savonnerie au départ (par 5 environ) pour que les salaires ne pèsent plus que le quart du coût.

À trancher : la règle de prix de la noix (suivre l'huile, comme ci-dessus), le rapport huile ÷ vivres visé (1,8 comme ici, ou 2 à 2,5 pour donner plus de marge à la palmeraie), et le savon (prix et productivité).

Noté à part, comme demandé : la demande d'huile alimentaire n'est peut-être pas prise en compte partout dans le moteur. Un indice déjà vu : la prévision de demande compte 0,4 t d'huile par tonne de savon (DEMAND.soapOilPerT), alors que la recette en met 0,6.

## Décision prise
- Départ à 100 avec 14 personnes (13 ouvriers et 1 contremaître), choisi par Charles le 10 déc. 2026 à 23h06.
- Pas de demi-choses : effectifs, bœufs et caisses toujours entiers. On arrondit avec une règle choisie et cohérente, sans arrondir trop haut pour ne pas tricher (Charles, 23h13). Les caisses ont déjà reçu un correctif dans le jeu ; restent les humains et les bœufs, notamment dans la croissance.
- Palmeraie : 1 cueilleur pour 4 ha au palier 10.
- Huile : 1,8 fois le prix des vivres à la tonne ; la noix suit le prix de l'huile (Charles, 23h26).
- Taille : une ferme vivrière fait au plus 60 ha (niveau 5), règle légale d'un petit territoire où personne ne détient énormément de terres (Charles, 23h07). Au palier 10, une ferme de 60 ha emploie 9 ouvriers.

## Ce qui reste à ta décision
- Le niveau d'équipement par hectare (réglage de la demande d'outils).
- Savon : prix et productivité de la savonnerie (section 8).
- Coûts de construction des bâtiments, pas encore revus.
- Hors de ce travail : le marché international, la hausse des salaires par raréfaction.
