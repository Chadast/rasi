# Économie unitaire des biens de Rasi

Audit du 10 décembre 2026, sur le dépôt Chadast/rasi, commit ebb5470 (version 20261351). Aucun fichier du jeu n'a été modifié.

Le détail complet est dans `tableurs/economie-unitaire.csv` : 16 bâtiments, chaque palier de recherche cumulé, à l'effectif maximal et au démarrage, soit 362 lignes.

## Comment les chiffres sont calculés

Les prix sont ceux du début de partie (1860). Le calcul prend un site au niveau 1, avec la pratique des recherches à 1, ce qui est le plafond théorique.

- **Production :** `FACILITIES.*.perWorkerMonth`, ou `crewOutputMonth` × équipes, multipliée par l'encadrement (`FOREMAN`) et par les effets des recherches (`TECHS.*.effect`, cumulés dans l'ordre étape puis arbre).
- **Salaires :** `WAGES` (N 100, Q 160) divisés par la production.
- **Intrants :** chaque intrant est payé au prix du marché, `marketPrice` = min(prix intérieur, parité d'import).
- **Outils :** l'usure des ouvriers (`ENTERPRISE.toolWearPerWorkerMonth` 0,05 caisse par ouvrier et par mois) plus l'usure de l'équipement des recherches (`TECH_EQUIP`, avec `RESEARCH.equipWearYear` 10 % par an).
- **Bœufs :** les bœufs de labour (`equipGoods.cattle`), avec leur ration (`RESEARCH.oxFoodMonth`) et leur renouvellement (`oxLifeYears` 8 ans).
- **Charroi :** `landCost` (sim_trade.js), soit tonnes × (2 × jours + 0,5) × coût d'une charrette-jour × 1,1 / charge. La référence est une demi-journée de piste.
- **Amortissement :** coût du chantier / 20 ans (`ACCOUNTING.siteLifeYears`).
- **Mensualité :** prêt privé de 6 % sur 36 mois (`PRIVATE.loanRate`, `loanTermMonths`), qui couvre le chantier et 6 mois de salaires (`workingCapitalMonths`).
- **Filtre d'entrée du privé :** `newSiteViability` (sim_private.js:352), qui additionne salaires, intrants, charroi et mensualité, à l'effectif de démarrage. Il ne compte ni les outils ni les bœufs. Le site ne se finance que si le prix dépasse ce coût de 10 % (`PRIVATE.entryMargin`).

## Tableau 1 : sans recherche, effectif maximal, prix de 1860

Le coût d'exploitation compte salaires, intrants, outils et bœufs. La marge est calculée sur ce coût plus l'amortissement, avant charroi.

| Bâtiment | Bien | Production par ouvrier et par mois | Coût d'exploitation par unité | Prix | Marge | Coût du filtre privé | Passe le filtre | Part des outils |
|---|---|---|---|---|---|---|---|---|
| Exploitation forestière | bois brut (t) | 9 | 11,3 | 30 | +161 % | 29,4 | non (charroi) | 1,4 % |
| Carrière | calcaire (t) | 12 | 8,5 | 26,7 | +202 % | 27,5 | non (charroi) | 1,3 % |
| Ferme vivrière | vivres (sac) | 0,81 | 129 | 147 | +13 % | 158 | non | 1,3 % |
| Pêcherie | poisson (kg) | 103 | 0,98 | 2,0 | +101 % | 1,24 | oui | 1,4 % |
| Palmeraie | régimes (t) | 0,53 | 195 | 222 | +13 % | 251 | non | 1,3 % |
| Forge | outils (caisse) | 7 | 25,5 | 28,1 | +7 % | 33,5 | non | 0,8 % |
| Charbonnerie | charbon (t) | 0,94 | 292 | 183 | **−38 %** | 337 | non | 0,5 % |
| Mine de fer | minerai (t) | 2,8 | 37,5 | 64,5 | +65 % | 71 | non (charroi) | 1,3 % |
| Bas fourneau | fer (t) | 0,24 | 1 710 | 183 | **−89 %** | 1 980 | non | 0,3 % |
| Argilière | argile (t) | 10 | 10,1 | 25,6 | +147 % | 28,5 | non (charroi) | 1,4 % |
| Briqueterie | briques (millier) | 4 | 99 | 85,7 | **−15 %** | 149 | non | 0,4 % |
| Savonnerie | savon (t) | 0,04 | 3 760 | 669 | **−83 %** | 4 770 | non | 0,9 % |
| Ranch | lait (L), bœufs vendus en crédit | 675 | 0,56 | 0,35 | +8 % | 0,66 | non | 0,4 % |
| Abattoir | viande (kg), peaux en crédit | 780 | 3,05 | 3,5 | +18 % | 3,18 | oui | 0,1 % |
| Huilerie | huile de palme (t) | 1,5 | 1 560 | 1 860 | +18 % | 1 680 | oui | 0,1 % |
| Fosse de sciage | bois scié (t) | 7,5 | 51 | 58 | +13 % | 70 | non | 0,4 % |

## Tableau 2 : avec toute la recherche de l'arbre (plafond théorique)

| Bâtiment | Production par ouvrier, rapport à sans recherche | Coût d'exploitation par unité | Part des outils | Caisses d'équipement par niveau | Palier où le filtre privé passe |
|---|---|---|---|---|---|
| Ferme vivrière | 11,9 sacs, ×14,7 | 15,2 | 16,7 % | 505 (+ 6 bœufs) | 3 (charrue attelée) |
| Palmeraie | ×10,5 | 23,2 | 22,3 % | 483 | 4 (sélection des plants) |
| Exploitation forestière | ×4,4 | 2,8 | 10,7 % | 236 | 3 (débardage par bœufs) |
| Pêcherie | ×3,3 | 0,32 | 8,5 % | 275 | dès le départ |
| Forge | ×3,0 | 14,7 | 2,4 % | 211 | 5 (trempe et revenu) |
| Charbonnerie | ×1,9 | 149 | 1,8 % | 195 | jamais |
| Bas fourneau | ×2,4 | 875 | 1,2 % | 265 | jamais |
| Briqueterie | ×2,7 | 70 | 0,7 % | 168 | jamais |
| Savonnerie | ×6,7 | 1 310 | 0,9 % | 75 | jamais |
| Fosse de sciage | ×2,4 | 38 | 1,2 % | 243 | jamais (charroi) |
| Huilerie | ×4,1 | 1 130 | 1,7 % | 2 000 | dès le départ |

## Biens non viables

- **Fer (bas fourneau) :** il faut 6 t de charbon et 2,5 t de minerai pour 1 t de fer (`FACILITIES.bloomery.inputs`). Le fer et le charbon ont le même prix d'import, 150 la tonne (`GOODS.iron`, `GOODS.charcoal`). Les seuls intrants coûtent déjà sept fois le prix du fer.
- **Savon :** une équipe de 3 fait 0,12 t par mois (`FACILITIES.soapworks.crewOutputMonth`), soit 40 kg par ouvrier, et les salaires seuls font 2 500 par tonne. Même avec une production dix fois plus forte, il reste un second problème : 0,6 t d'huile de palme à 1 700 la tonne (`GOODS.palmOil.importPrice`) pour un savon à 600 (`GOODS.soap.importPrice`).
- **Charbon :** 6 t de bois brut par tonne de charbon (`FACILITIES.charcoal.inputs`). Au prix du marché, le bois coûte 30 la tonne, sa parité d'import, alors qu'il est importé à 8 et produit à environ 11. Payé à son coût de production, le bois ramènerait le charbon près de l'équilibre.
- **Briques :** même mécanisme, avec l'argile payée 25,6 la tonne alors qu'elle se produit à environ 10.
- **Bois scié :** la scierie est rentable sur le papier (+13 %), mais le filtre privé la refuse à cause du bois payé 30 et de la mensualité.

## Points que Charles a soulevés

- **Ferme vivrière :** le modèle donne 0,83 sac par ouvrier et par mois (`FACILITIES.farm.perWorkerMonth`). Son « ~156 contre 147 » correspond au coût du filtre d'entrée du privé, 158 à l'effectif maximal et 160 au démarrage. Sur ces 158, la mensualité du prêt compte pour 30 par sac, soit environ un cinquième. Le coût d'exploitation n'est que de 129, ce qui donne une marge de +13 %. La charrue attelée suffit à faire passer le filtre.
- **Outils :**
  - Sans recherche, ils pèsent 1,3 à 1,4 % du coût, ce qui confirme ses 2 à 3 %.
  - Avec la recherche, ils montent à 10 à 22 % pour la ferme, la palmeraie et la forêt, parce que l'usure de l'équipement (10 % par an) dépasse de loin celle des ouvriers.
  - L'adoption achète l'équipement d'un coup : 95 caisses par niveau pour les outils attelés de la ferme, 505 pour tout l'arbre. Dix fermes de niveau 5 qui adoptent les outils attelés demandent environ 4 750 caisses, de quoi vider un stock de 5 000.
  - Une forge sans recherche fait 56 caisses par mois à effectif maximal.
- **Bœufs :**
  - Le labour demande 6 bœufs par niveau de ferme (`TECHS` charrue, `equipGoods.cattle`) et une charrette en demande 2 (`CART_REAL.oxPerCart`).
  - Un ranch de niveau 1 en vend environ 3,8 par mois à l'équilibre, et l'abattoir en achète aussi.
  - Le code donne trois rations différentes pour un bœuf : 1 sac par mois pour la charrette (`CART_REAL.rationSacsMonth`), 0,2 pour le labour (`RESEARCH.oxFoodMonth`) et 0,1 par tête au ranch (`RANCH`).
- **Salaire de 120 :**
  - Ce sont les contractuels de Visiwani : leur salaire par défaut est 120 % du salaire de référence (`IMMIGRATION.visiwani.wage: 1.2`, data_population.js, réglable de 100 à 200 %).
  - La part au-dessus de 100 est payée par l'Intérieur (`contractPremiumMonth`, sim_construction.js:100, comptée dans les coûts du ministère à la ligne 64). Les entreprises ne paient que `WAGES`. Cette prime ne pèse donc pas sur leurs coûts.
  - Deux choses sont à vérifier. La prime ne couvre que les N et les T, pas les Q. Et l'Intérieur paie sur les actifs, chômeurs compris, alors que les ménages la reçoivent sur les salariés (sim_households.js:38).
  - Autre source possible de « 120 » : `WAGES` suit l'indice des salaires, revu chaque janvier, jusqu'à +5 % par an (`HOUSEHOLDS.wageIndexCap`). En 3 ans de partie sans joueur, il n'a monté que de 1,7 %.

## Les réglages qui pèsent le plus

1. **Le charroi des biens lourds et bon marché :**
   - Une charrette-jour coûte environ 13, dont les deux tiers pour nourrir les deux bœufs : 1 sac de vivres par bœuf et par mois, au prix des vivres (`CART_REAL.rationSacsMonth`, `cartCosts` dans sim_logistics.js).
   - Une demi-journée de piste coûte donc environ 15 par tonne, soit la moitié du prix du bois, de l'argile ou du calcaire.
   - C'est ce qui fait refuser la forêt, la carrière, l'argilière et la mine de fer par le filtre privé, alors qu'elles gagnent 65 à 200 % avant transport.
2. **La parité d'import comme prix des intrants lourds :**
   - Le bois, l'argile et le minerai valent sur le marché 3 à 4 fois leur coût local, à cause du fret (`importParity`, sim_trade.js).
   - L'amont est très rentable et l'aval (charbon, briques, fer, savon, bois scié) est écrasé.
3. **Le prêt du privé :**
   - Le fonds de roulement de 6 mois de salaires est remboursé comme du capital en 36 mois (`PRIVATE.workingCapitalMonths`, `loanTermMonths`).
   - À la ferme, cela fait 30 par sac au filtre, contre moins de 1 sac d'amortissement sur 20 ans.
4. **L'équipement des recherches :**
   - `TECH_EQUIP` × niveau du site est acheté à l'adoption, puis s'use de 10 % par an (`RESEARCH.equipWearYear`).
   - C'est ce qui fait passer les outils de 1 % à environ 20 % du coût, et qui crée les pointes de demande.
5. **L'encadrement et l'adoption :**
   - Pour adopter une recherche, un site doit compter un Q ou un T (`RESEARCH.adoptNeeds`, `canAdopt`).
   - Un poste de contremaître n'existe qu'au-delà de 10 N (`FOREMAN.free` 10, `foremanCap`). Au niveau 1, la forge, la carrière, l'argilière, la pêcherie, le ranch, l'abattoir, l'huilerie, la scierie, la briqueterie et la savonnerie ne peuvent donc adopter aucune recherche.
   - Selon mon calcul, une recherche qui réduit l'effectif, comme les outils attelés, peut aussi retirer son contremaître à une ferme. À confirmer en partie.
6. **La productivité en fin d'arbre :** la ferme passe à ×14,7 et la palmeraie à ×10,5. C'est la question de Charles : rendre les sites rentables sans rendre les gens surproductifs.

## Pistes de calibrage (options à décider par Charles, rien n'est appliqué)

- **Rations des bœufs :** une seule ration par bœuf, ou une ration de charrette faite surtout de pâture.
- **Prix des intrants :** un site qui achète à un producteur voisin pourrait payer un prix local, et non la parité d'import.
- **Prêt du privé :** séparer le fonds de roulement, comme une ligne de crédit à intérêts seuls, du prêt de construction.
- **Productivité :** étaler les gains de l'arbre (multiplicateurs plus petits ou pratique qui monte lentement), et revoir le savon (production par équipe, et rapport des prix huile/savon) et le fer (rapport des prix fer/charbon).
- **Encadrement :** un poste de Q au niveau 1 pour les petits sites, ou l'adoption permise sans Q avec une pratique plus lente.

## Ce que je n'ai pas pu établir, et où j'ai cherché

- **L'évolution réelle sur 10 ans** (prix, stock d'outils, bœufs) : j'ai fait tourner le jeu sans navigateur dans Node, comme `outils/partie_jouee` en mode `sansjoueur`. En 3 ans, aucun site n'est construit et aucune société privée ne naît : sans le scénario du joueur, rien ne se bâtit. Le scénario agit par les boutons de l'interface (`scenario.js`), ce que je n'ai pas pu reproduire sans navigateur. Les chiffres ci-dessus sont donc calculés aux prix de 1860, pas relevés en cours de partie.
- **La perte de contremaître après une recherche qui réduit l'effectif :** je l'ai lue dans `maxOf` et `foremanCap` (sim_production.js), mais je ne l'ai pas vue en partie.
- **Le charroi réel d'un site :** il dépend de sa distance à l'entrepôt. J'ai pris une demi-journée de piste ; le CSV donne aussi un jour hors piste.
