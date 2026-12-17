# Synthèse : les défauts trouvés par l'économie unitaire

10 décembre 2026, 23h40. Tiré de `economie_unitaire.md`, `modele_chaine.md` et `proposition_vivres_palmeraie.md`. Rien n'est codé dans le jeu.

Deux types de solutions :
- **Chemin de recherche :** le bâtiment devient viable à un certain palier. On garde les chiffres, on vérifie juste que le palier est atteignable.
- **Reconfiguration :** aucun palier ne suffit. Il faut changer un réglage du jeu (production, prix d'import, ration, prêt, équipement).

## Décisions retenues (bilan au 13 déc. 2026, 01h15)

Tous les défauts sont traités. Rien n'est codé dans le jeu : c'est la liste à reprendre au moment du codage.

1. **Savonnerie :** 1,2 t de savon par mois pour une équipe de 3.
2. **Prix du savon :** 0,9 fois le prix de l'huile.
3. **Fer :** 10 fois le prix du charbon ; une caisse d'outils ne contient plus que 10 kg de fer (caisse ~54 au départ, ~18 après la recherche).
4. **Prix de départ d'un bien produit dans le pays :** coût du producteur + 20 % (et non plus la parité d'import). Pas de contrats de voisinage.
5. **Prêt :** fonds de roulement séparé du prêt de construction, renvoyé au volet capital.
6. **Arbres inégaux :** réglé par la ferme et la palmeraie en capital contre travail (vivres de 100 vers 40, huile à 1,8 fois les vivres).
7. **Part des outils en fin d'arbre :** 30 % pour les outil-intensifs (scierie, forge, bas fourneau, mine de fer, carrière, forêt, huilerie, ferme), 20 % pour les moyens (pêcherie, briqueterie, savonnerie, argilière), 10 % pour les peu outillés (palmeraie, abattoir, charbonnerie, ranch). On corrige les secteurs qui consomment trop ou trop peu.
8. **Petits sites sans contremaître :** accepté tel quel, ils se modernisent une fois agrandis.
9. **Ferme vivrière (arbre final, `modele/ferme_finale.json`) :** 14 personnes au départ, 20 ha ; elle garde son contremaître jusqu'au palier 10 ; outils sous 30 % ; bœufs de 0 à 20.

| Palier | Personnes | Caisses/ha | Bœufs | Coût | Prix | Marge | Part des outils |
|---|---|---|---|---|---|---|---|
| 1 | 13+1 | 0 | 0 | 96,3 | 100 | 3,9 % | 9 % |
| 3 | 13+1 | 15 | 6 | 73,8 | 81,6 | 10,5 % | 16 % |
| 5 | 7+1 | 43 | 12 | 59,6 | 66,5 | 11,7 % | 30 % |
| 8 | 5+1 | 56 | 16 | 36,7 | 49,0 | 33,6 % | 30 % |
| 10 | 3+1 | 63 | 20 | 26,5 | 40,0 | 50,8 % | 32 % |

Choix mineurs faits par Claude (Charles les lui a laissés le 13 déc.) : le prix validé 100 → 40 ne bouge pas ; les bœufs montent jusqu'à 1 par ha ; avec le plafond de 30 %, la marge de la ferme monte à partir du palier 6 (jusqu'à ~50 %), le marché la rognera en jeu.

Pas encore regardé (chantiers à part) : transport, coût de construction des bâtiments, demande d'huile comme aliment.

## Les 7 types de problèmes

Le coût du charroi n'en fait plus partie : le transport va changer avec le temps et n'a pas encore été travaillé (Charles, 11 déc.). Il est rangé sous « Pas encore regardé ».

| # | Type de problème | Chaînes touchées | Solution |
|---|---|---|---|
| 1 | Le bâtiment produit trop peu par ouvrier | Savon (40 kg par ouvrier et par mois), fer, charbon | Reconfiguration de la production ; la recherche aide le charbon (−28 %) mais pas le savon ni le fer |
| 2 | Le prix du produit est plus bas que ses propres intrants | Fer (6 t de charbon à 150 pour un fer à 150), savon (0,6 t d'huile à 1 700 pour un savon à 600) | Reconfiguration des prix d'import (formule de Charles) ; aucune recherche ne le règle |
| 3 | Les intrants se paient à la parité d'import, 3 à 4 fois leur coût local | Charbon, briques, bois scié, fer | Reconfiguration : prix du voisin (suppression de la parité, déjà décidée) ; la recherche en amont aide forge, fer et huilerie |
| 4 | Le prêt rembourse le fonds de roulement comme du capital | Tous les sites, surtout la ferme (30 par sac) | Reconfiguration : séparer les deux prêts (accepté, relève du volet capital) |
| 5 | Arbres de recherche très inégaux (ferme ×14,7, palmeraie ×10,5, autres ×2 à ×7) | Vivres, noix, donc prix d'import des vivres | Reconfiguration en capital contre travail : **faite et validée** (vivres de 100 vers 40, noix, huile à 1,8 fois les vivres) |
| 6 | Les outils pèsent 1 % au départ, 20 % à la fin, avec des pointes d'achat | Tous, surtout la ferme et la palmeraie | Reconfiguration de l'équipement par secteur (cibles proposées, à valider) |
| 7 | Les petits sites ne peuvent adopter aucune recherche (pas de contremaître avant 10 ouvriers) | Forge, carrière, argilière, pêcherie, ranch, abattoir, huilerie, scierie, briqueterie, savonnerie | Reconfiguration de l'encadrement ; sans elle, le chemin de recherche est fermé pour ces sites |

À part : des personnes et des bœufs restent fractionnaires dans certains calculs (règle : arrondir avec des choix cohérents).

## Par chaîne : recherche ou reconfiguration

| Chaîne | Viable par la recherche ? | Ce qu'il faut |
|---|---|---|
| Vivres | Oui, au palier 3 | Proposition validée |
| Palmeraie | Oui, au palier 4 | Proposition validée |
| Huile | Oui, dès le départ | Prix à 1,8 fois les vivres, validé |
| Forêt | Oui, au palier 3 | Transport, chantier à venir |
| Forge et outils | Oui, au palier 5 | Prix des outils sous-évalué (problème 2), problème 7 |
| Pêcherie, abattoir | Oui, dès le départ | Rien d'urgent |
| Charbon | Jamais | Problèmes 1 et 3, plus le transport |
| Briques | Jamais | Problèmes 3 et 7 |
| Bois scié | Jamais | Problème 3, plus le transport |
| Fer | Jamais | Problèmes 1, 2 et 3 |
| Savon | Jamais | Problèmes 1 et 2 |
| Ranch | À revoir | Effectif de départ, investissement lourd |

## Pas encore regardé

On corrige les défauts un par un (Charles, 11 déc.).

- Transport (chantier à venir) : forêt, carrière, argilière et mine de fer sont refusées à l'entrée à cause du charroi.
- Coût de construction des bâtiments.
- Demande d'huile comme aliment dans le moteur.

## Défaut n°1 : production trop faible (11 déc. 2026)

Calcul au palier 1, intrants payés au coût du voisin + 10 % (bois 12,4 la tonne, minerai 41, huile 1 800, soit 1,8 fois les vivres à 100), sans charroi. Le prix nécessaire est le coût + 10 %.

### Le constat : un seul vrai défaut de production, le savon

| Bâtiment | Production actuelle | Coût par tonne | Ce qui pèse | Verdict |
|---|---|---|---|---|
| Charbonnerie | 0,94 t par ouvrier et par mois | 187 (prix nécessaire 206, marché 183) | Le bois (défaut n°3) | Production réaliste. Viable par la recherche dès le palier 3 (fours en briques, coût ~150) une fois le bois payé au voisin |
| Bas fourneau | 0,24 t par ouvrier et par mois (1,5 t pour 6) | 1 790 | Le charbon : 69 % du coût | Production réaliste pour un bas fourneau. Le défaut est le prix du fer (150, défaut n°2) : il faut au moins ~1 970, soit environ 9 à 10 fois le charbon |
| Savonnerie | 0,04 t par ouvrier et par mois (0,12 t pour 3) | 3 620, dont 2 500 de salaires | Les salaires : 69 % du coût | **Production à corriger** |

### Options pour la savonnerie

Règle proposée : dans un atelier de transformation, les salaires pèsent 15 à 20 % du coût au départ.

| Production par équipe de 3 et par mois | Par ouvrier | Salaires par tonne | Coût par tonne | Prix nécessaire | Rapport savon ÷ huile | Part des salaires | Palier 10 (arbre ×6,7), par ouvrier |
|---|---|---|---|---|---|---|---|
| 0,6 t (×5) | 0,2 t | 500 | 1 674 | 1 841 | 1,02 | 30 % | 1,3 t |
| **1,2 t (×10), retenu par Charles le 11 déc.** | 0,4 t | 250 | 1 420 | 1 562 | 0,87 | 18 % | 2,7 t |
| 2,4 t (×20) | 0,8 t | 125 | 1 293 | 1 423 | 0,79 | 10 % | 5,4 t |

- Le prix du savon (600 aujourd'hui) relève du défaut n°2 : quelle que soit l'option, il doit passer à environ 0,8 à 1 fois le prix de l'huile.
- La savonnerie compte au plus 9 ouvriers : sans contremaître, elle ne peut adopter aucune recherche (défaut n°7). Son arbre reste fermé tant que ce défaut n'est pas corrigé.

**Décision (Charles, 11 déc., 14h51) :** savonnerie à 1,2 t par équipe de 3 et par mois. Défaut n°1 clos.

## Défaut n°2 : prix plus bas que les intrants (décidé le 11 déc.)

Ordre proposé : le savon d'abord (finit la chaîne de l'huile), puis le fer, dont le prix se répercute sur les outils (30 kg de fer par caisse : un fer à ~2 000 met la caisse d'outils vers 80 au lieu de 28, ce qui touche l'arbre de la ferme).

- **Savon : 0,9 fois le prix de l'huile**, soit 1 620 au départ (huile à 1 800). Coût 1 420, marge +14 %. Retenu par Charles le 11 déc., 14h52.
- **Fer, proposition :** 10 fois le prix du charbon, soit 2 060 au départ (charbon à 206). Coût 1 790, marge +15 %. Le charbon fait 69 % du coût.
- **Répercussion sur les outils** (forge au palier 1, prix = coût + 10 %) :

| Option | Prix du fer | Fer par caisse | Caisse d'outils au départ | Après la recherche (forge, fourneau et charbonnerie au palier 10, fer à 10 × charbon) |
|---|---|---|---|---|
| 1. Garder la recette | 2 060 | 30 kg | 91 | ~37 |
| **2. Moins de fer par caisse (recommandé)** | 2 060 | 10 kg | 45 | ~18 |
| 3. Moins de charbon par tonne de fer (6 → 3 t) | 1 290 (6,3 × charbon) | 30 kg | 65 | — |

L'arbre de la ferme retenu suppose des outils fixes à 28. Avec des caisses à 45, la ferme passe sous l'eau dès le palier 3 (coût 83 pour un prix de 82) et finit à 52 pour 40. Quelle que soit l'option, l'arbre de la ferme doit être recalé sur une trajectoire de prix des outils (par exemple 45 au départ, ~18 à la fin) au lieu d'un prix fixe. L'option 3 s'éloigne de la réalité (un bas fourneau brûlait au moins 6 t de charbon par tonne de fer). Le fer sert aussi aux charrettes (20 kg par charrette).

**Décision (Charles, 11 déc., 14h56) :** fer à 10 fois le prix du charbon et 10 kg de fer par caisse d'outils (option 2). Caisse ~45 au départ, ~18 après la recherche.

### Ferme recalée sur la trajectoire des outils (calcul `modele/ferme_outils_trajectoire.json`)

Même arbre que retenu (départ 100 vers 40, 14 personnes, 20 ha), outils qui glissent de 45 à 18. Les caisses d'équipement par ha sont recalées pour garder 10 % de marge.

| Palier | Outils | Prix du sac | Coût | Personnel | Bœufs | Caisses par ha (avant, à 28) | Caisses usées par mois | Part du capital |
|---|---|---|---|---|---|---|---|---|
| 1 | 45 | 100 | 95 | 13 + 1 | 0 | 0 (0) | 3 | 8 % |
| 3 | 37 | 82 | 74 | 13 + 1 | 6 | 18 (27) | 9 | 26 % |
| 5 | 30 | 67 | 60 | 7 | 10 | 65 (71) | 23 | 61 % |
| 7 | 24 | 54 | 49 | 7 | 10 | 104 (91) | 36 | 65 % |
| 10 | 18 | 40 | 36 | 3 | 16 | 150 (96) | 51 | 82 % |

- Au départ, la marge tombe à 5 % (outils plus chers pour les houes) : viable, mais sous la cible de 10 %.
- En fin d'arbre, les outils moins chers font monter l'équipement : 150 caisses par ha et 51 caisses usées par mois et par ferme, contre 33 avant. La demande d'outils des fermes grossit d'autant.
- Au palier 5, le contremaître disparaît (13 + 1 → 7). Charles avait posé la règle qu'un site ne retombe jamais à 0 contremaître une fois qu'il en a eu un : à trancher lors du défaut n°7 (encadrement).

**Décision (Charles, 11 déc., 14h59) :** recalage de la ferme validé.

## Défaut n°3 : intrants payés à la parité d'import (décidé le 11 déc.)

### D'où vient le problème (lu dans le moteur)

- Un bien produit dans le pays démarre au prix de la parité d'import (`domesticPricesWeek`, sim_market.js : `state.prices[g] ?? b.ceil`), et le vendeur à la bourse démarre aussi à ce prix (`askPrice`, sim_bourse.js).
- Ensuite le prix ne bouge que de 1 % par semaine selon le stock ou les ventes. Le bois brut met environ 88 semaines (1 an et 8 mois) pour passer de 30 à 12,4, son coût + 10 %.
- Pendant ce temps, l'amont gagne +150 à +200 % et l'aval (charbon, briques, bois scié, fer) paie ses intrants 2 à 3 fois leur coût.
- La suppression du plafond « parité d'import » (déjà décidée) ne règle pas ce point : elle retire le plafond, pas le prix de départ.

### Effet si les intrants se paient au coût du voisin + 10 % (palier 1, sans charroi)

| Aval | Coût aujourd'hui (intrants au marché) | Coût au prix du voisin | Prix du marché | Marge |
|---|---|---|---|---|
| Briqueterie (millier) | 99 | 57 | 85,7 | +51 % |
| Fosse de sciage (t) | 51 | 29 | 58 | +100 % |
| Charbonnerie (t) | 292 | 187 | 183 (206 à coût + 10 %) | viable au palier 3 |
| Bas fourneau (t) | 1 712 | 1 790 avec le charbon à 206 | 2 060 (10 × charbon) | +15 % |

L'amont (forêt, argilière, mine) revient à +10 %.

### Options

1. **Prix d'ouverture au coût du producteur + 10 % (recommandé) :** un bien produit dans le pays ouvre à son coût + 10 % au lieu de la parité ; le marché le fait bouger ensuite. Même règle que tous nos calculs (+10 % par maillon).
2. **Contrats de voisinage :** un site achète à un voisin désigné au coût de celui-ci + une marge fixe. Plus proche de « prix du voisin », mais c'est un mécanisme nouveau.
3. **Garder l'ouverture à la parité, mais baisser plus vite :** 5 % par semaine quand la marge du vendeur dépasse un seuil ; le bois rejoint son coût en environ 17 semaines (4 mois).

**Décision (Charles, 11 déc., 16h35) :** un bien produit dans le pays ouvre au **coût du producteur + 20 %**. Pas de contrats de voisinage : le jeu choisit déjà les contrats selon la distance.

Effet au palier 1 (intrants à coût + 20 %) : bois 13,5, argile 12,2, minerai 45 ; charbon 232 ; fer 2 325 (10 × charbon, marge +19 %) ; caisse d'outils 54 au départ (au lieu de 45) ; briques +43 %, bois scié +91 %. La ferme recalée tient toujours (marge de départ 4 %).

## Défauts n°4 et n°5

- **N°4, prêt :** déjà décidé (fonds de roulement séparé, intérêts seuls), relève du volet capital. Rien à faire ici.
- **N°5, arbres inégaux :** réglé pour les vivres et la palmeraie (10 déc.).

## Défaut n°6 : part des outils (décidé le 13 déc.)

Avec la caisse à 54 au départ, la part des outils passe d'elle-même de 1,4 % à 2,6 % partout (usure actuelle de 0,05 caisse par ouvrier et par mois). Proposition, en trois groupes (cibles du modèle de chaîne du 10 déc.) :

| Groupe | Bâtiments | Part au départ | Part après l'arbre | Usure par ouvrier au départ (caisse à 54) |
|---|---|---|---|---|
| Outil-intensifs | Fosse de sciage, forge, bas fourneau, mine de fer, carrière, forêt, huilerie | 10 à 15 % | 40 à 80 % | 0,21 à 0,33 |
| Moyens | Pêcherie, briqueterie, savonnerie, argilière (la ferme a déjà son arbre) | 5 à 8 % | 25 à 30 % | 0,10 à 0,16 |
| Peu outillés | Palmeraie, abattoir, charbonnerie, ranch | 2 à 4 % | 20 à 25 % | 0,04 à 0,08 |

- **Au départ :** une usure par ouvrier propre à chaque secteur, au lieu de 0,05 partout.
- **Après l'arbre :** plus de caisses d'équipement par recherche dans ces secteurs (`TECH_EQUIP`), pas une usure plus forte (il faudrait 140 à 540 % par an).

**Décision de Charles (13 déc., « 30, 20, 10 ») :** part des outils après l'arbre plafonnée à **30 %** pour les outil-intensifs, **20 %** pour les moyens, **10 %** pour les peu outillés (précisé à 01h06 : ce sont les niveaux visés en fin d'arbre, la base déjà vue ; on corrige seulement les secteurs qui consomment trop ou trop peu d'outils par rapport à leur groupe). Les valeurs 40-80 % / 25-30 % / 20-25 % du tableau sont abandonnées.

## Défaut n°7 : petits sites sans contremaître (clos le 13 déc. : pas un défaut)

Charles, 01h08 : ce n'est pas un problème, les joueurs savent qu'on accepte cette situation (un petit site ne se modernise pas tant qu'il n'est pas agrandi). Ferme : Charles choisit (01h09) qu'elle garde son contremaître une fois pris, arbre recalé (modèle `modele/ferme_contremaitre_garde.json`, outils 54 → 18) :

| Palier | Ouvriers | Caisses/ha | Bœufs | Coût | Prix | Marge | Part des outils |
|---|---|---|---|---|---|---|---|
| 1 | 13+1 | 0 | 0 | 96,3 | 100 | 3,9 % | 9 % |
| 3 | 13+1 | 15 | 6 | 73,8 | 81,6 | 10,5 % | 16 % |
| 5 | 7+1 | 47 | 10 | 60,2 | 66,5 | 10,5 % | 32 % |
| 8 | 5+1 | 91 | 14 | 44,5 | 49,0 | 10,2 % | 40 % |
| 10 | 3+1 | 129 | 16 | 36,3 | 40,0 | 10,1 % | 46 % |

Le contremaître est payé en mettant moins de caisses d'équipement (129 par ha au palier 10 au lieu de 150). Point ouvert : la part des outils de la ferme finit à 46 %, au-dessus des 30 % du groupe outil-intensif.


Cause dans le code (dépôt au 8 déc.) :
- adopter une recherche exige au moins un Q ou un T sur le site (`RESEARCH.adoptNeeds`, `canAdopt`) ; aucun site n'a de T ;
- un site n'a droit à un contremaître qu'au-delà de 10 N (`foremanCap` = arrondi supérieur de (N max − 10) / 30) ;
- au niveau 1, seuls ferme, palmeraie (20 N), charbonnerie, mine de fer et bas fourneau (12 N) ont un poste de contremaître ; tous les autres (forêt, carrière, pêcherie, forge, argilière, briqueterie, savonnerie, scierie, huilerie, abattoir…) n'adoptent jamais une recherche tant qu'ils ne sont pas agrandis ;
- la ferme calée perd son contremaître au palier 5 (7 N) : le moteur lui interdirait alors les paliers 6 à 10.

Options :
1. **Le chantier de modernisation amène son technicien** (payé dans le coût du chantier) : l'adoption ne dépend plus d'un contremaître permanent. La ferme garde sa trajectoire et ses marges (~10 %). Mais elle passe à 0 contremaître au palier 5, contre la règle « jamais retomber à 0 ».
2. **Un poste de contremaître sur chaque site, gardé une fois pris** (règle de Charles) : la ferme garde 1 contremaître jusqu'au palier 10, soit +3,4 à +5,4 par sac ; sa marge tombe de ~10 % à ~1 % au palier 10 (coût 39,7 pour un prix de 40), il faudrait recaler l'arbre. Une huilerie à 2 N paierait 160 de plus pour 200 de salaires.

