# V4 intermédiaire — Techniques et bâtiments (conception, 7 décembre 2026)

Ce chantier vient après la mise à jour conceptuelle (flux d'information) et avant la géographie. Les décisions ci-dessous sont celles de l'auteur, prises dans la discussion du 7 décembre. Ce document n'est pas encore une consigne.

## Constat (code actuel, `sim_research.js:255-300`)
- Une recherche au point s'adopte site par site. Le coût est `adoptCost × niveau`, versé en salaires aux artisans. Aucun bien n'est consommé.
- Il faut un Q ou un T sur le site. Un site privé de 10 N ou moins n'adopte jamais.
- Le site passe 4 semaines en formation, à −25 % de production. L'effet démarre ensuite à 50 % et atteint 100 % après 12 mois de pratique.
- Une recherche de main-d'œuvre coupe les postes dès l'adoption.
- Un site neuf est bâti à l'ancienne technique. Le coût d'un bâtiment ne dépend pas des techniques connues.
- L'auteur : « cliquer moderniser, payer 500 aux artisans du pays […] c'est nul ». L'adoption « massacre » la production : à l'adoption, une ligne tombe bien en dessous de son niveau d'avant au lieu de monter. Il en a souffert avec les vivres.

## Décisions de l'auteur
1. **Chaque bâtiment a un équipement**, en plus de ses matériaux. Pour l'instant, l'équipement se compte **en outils** : c'est la raison d'être du bien « outils ».
2. **On ne multiplie pas les produits.** Un bien n'entre dans un bâtiment que s'il existe déjà pour d'autres raisons. La charrue et les bœufs d'attelage plaisent à l'auteur, mais il faut d'abord vérifier que c'est rentable. La catégorie « outils » pourra changer plus tard, pas maintenant.
3. **Une recherche change la fiche de construction du bâtiment.** Elle porte dans ses données :
   - les outils d'équipement en plus, par niveau ;
   - le coût de construction en plus (matériaux, main-d'œuvre) ;
   - son effet.

   La fiche d'un bâtiment est sa fiche de base plus les recherches qui font partie du **standard** du pays.
4. **Moderniser un bâtiment en service** se fait par un **petit chantier** suivi d'un **temps d'adaptation**.
   - Le chantier achète ses outils à la bourse, avec un peu de matériaux et de main-d'œuvre, et c'est le propriétaire qui paie.
   - Pendant l'adaptation, l'effet monte de 0 à 100 % à mesure que les ouvriers apprennent. La production ne tombe jamais sous son niveau d'avant, et les postes en moins se retirent au rythme où l'effet monte.
   - Le privé modernise quand c'est rentable. Pour le public, c'est le joueur qui décide.
5. **Bâtiments neufs** : une recherche entre dans le standard **7 ans** après sa mise au point, ou plus tôt si **70 % des sites** l'ont adoptée (auteur, 7 décembre).
   - Ensuite, tout bâtiment neuf est construit avec elle : il coûte plus cher, mais produit d'emblée à 100 %.
   - Il y a 18 arbres de 9 paliers chacun à dérouler entre 1860 et 1960.

## Urgence avant ce chantier
Le « massacre » à l'adoption est à corriger dans les correctifs urgents. Pour le trouver, mesurer une ferme avant et après une adoption : l'effet à 50 %, la formation à −25 % et la coupe immédiate des postes.

## À concevoir ensuite
- Les quantités d'outils par bâtiment, par niveau et par palier.
- L'usure et le remplacement des outils d'équipement.
- La rentabilité de la charrue et des bœufs pour la ferme.

## Consigne du lot V4I-1 (7 décembre 2026) : équipement, modernisation, standard

L'auteur : « fais la mise à jour », puis il joue sa partie de la semaine et on reteste (prix du marché, produits de deuxième niveau). Les décisions ci-dessus et ci-dessous sont prises : ne pas les redemander.

1. **Équipement en outils, par recherche.** Chaque entrée de `TECHS` reçoit `equip` : un nombre de caisses d'outils par niveau de site, écrit en dur dans les données.
   - **Calcul.** Gain mensuel × 3 ÷ 25. Le gain mensuel se compte au prix d'import (`GOODS.importPrice`), pour un niveau à effectif maximal. Il additionne trois choses :
     - la production en plus : effet × valeur produite ;
     - les intrants économisés ;
     - pour une recherche de main-d'œuvre, (1 − 1/F) × postes × 100.
   - **Plafond.** Paliers 2 à 5 : au plus la valeur de la fiche de construction du bâtiment ÷ 25. Paliers 6 à 10 : pas de plafond (l'huilerie et l'abattoir restent très intensifs en capital).
   - Dans le compte rendu, donner la liste des valeurs obtenues.
2. **Charrue et bœufs** (ferme, recherche `plough`) :
   - effet +40 % au lieu de +25 % ;
   - équipement : 30 caisses d'outils et 6 têtes de `cattle` par niveau ;
   - chaque bœuf mange 0,2 sac de vivres par mois, acheté à la bourse comme un intrant ;
   - les bœufs se renouvellent en 8 ans, soit 1/8 du troupeau de trait par an, acheté à la bourse.
   - Aucun bien nouveau.
3. **Moderniser = un petit chantier, puis une adaptation.**
   - **On supprime :**
     - le paiement `adoptCost` aux artisans (`toHH('wages')`) ;
     - la formation à −25 % (`trainingFactor`, `trainingCut`) ;
     - le départ à 50 % (`startYield`).
   - **Le chantier** utilise le mécanisme des chantiers autonomes. Il achète tout à la bourse, et c'est le propriétaire qui paie :
     - les outils `equip` × niveau ;
     - 10 % des matériaux de base de la fiche du bâtiment ;
     - 4 N pendant 2 semaines.
     - Le site continue de produire pendant le chantier.
   - **L'adaptation** commence quand le chantier est fini. La pratique va de 0 à 1 en 6 mois d'activité.
     - Les postes en moins se retirent au rythme de la pratique (`laborFactor` le fait déjà).
     - **La production du site ne descend jamais sous son niveau d'avant l'adoption.** Mesurer une ferme avant et après une adoption, et donner les chiffres.
   - **Qui modernise :**
     - le privé, quand le gain sur 12 mois dépasse le coût du chantier et que sa caisse le permet ;
     - le public, quand le joueur clique « Moderniser ». Ce clic lance le chantier.
   - La règle du Q ou T sur le site reste.
4. **Usure de l'équipement :** 10 % par an des outils d'équipement du site. Elle s'ajoute à l'usure actuelle par ouvrier (`toolWearPerWorkerMonth`) et s'achète de la même façon.
5. **Standard : 7 ans après la mise au point, ou plus tôt quand 70 % des sites de ce type l'ont adoptée.**
   - Ensuite, tout bâtiment neuf lancé a ces recherches à pratique 1.
   - Sa fiche de construction ajoute leurs outils `equip` (et les bœufs pour la charrue).
   - Un chantier déjà lancé garde sa fiche.
   - Les pages montrent la fiche avec le standard, et les recherches devenues standard.
6. **Parties en cours :** `SAVE_VERSION` monte, et la migration ne joue qu'une fois.
   - Une recherche déjà adoptée garde sa pratique et compte son équipement comme déjà présent : elle l'a payé avec les anciennes règles.
   - Une ferme qui a déjà la charrue achète ses bœufs à la bourse, comme un besoin ordinaire. Tant qu'ils ne sont pas arrivés, elle garde l'ancien effet de +25 %. Aucun bien n'est donné.
7. **Textes et documents :**
   - les textes de la page des recherches ne disent que ce que le jeu fait ;
   - la section des recherches de `docs/REGLES_DU_JEU.md` est mise à jour ;
   - une ligne est ajoutée au bilan.

**Vérifier :**
- la partie jouée 1860-63 avant et après, comparée ligne à ligne. La référence est la version en ligne (20261339).
- l'audit de la monnaie reste à 0 sur 5 ans ;
- la sauvegarde de 1870 (`sauvegardes/rasi-1870-01-02.json`) se charge et la migration joue une fois ;
- une ferme modernisée ne baisse jamais ;
- une ferme neuve, après le standard, coûte plus cher et produit d'emblée à 100 % ;
- la demande d'outils des forges est donnée en chiffres.

## Agrandissements (auteur, 7 décembre 2026)
- Un bâtiment a 10 niveaux. Une extension coûte 50 % du bâtiment de base et ouvre 5 places de plus. Cette règle ne change pas.
- **À partir du niveau 10, chaque niveau coûte 10 % de plus que le précédent** : 1,6 fois le coût d'un niveau au niveau 15, 2,6 fois au niveau 20, 4,3 fois au niveau 25. C'est le rendement décroissant de l'agrandissement. Les entrepôts ne sont pas concernés.
- Un manque d'équipement ne réduit que l'effet de la recherche, jamais la production de base (correction de V4I-1 après la mesure sur la partie de 1870).
