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
5. **Bâtiments neufs** : une recherche entre dans le standard **5 ans** après sa mise au point, ou plus tôt si **70 % des sites** l'ont adoptée.
   - Ensuite, tout bâtiment neuf est construit avec elle : il coûte plus cher, mais produit d'emblée à 100 %.
   - Pourquoi 5 ans plutôt que 10 : il y a 18 arbres de 9 paliers chacun à dérouler entre 1860 et 1960.

## Urgence avant ce chantier
Le « massacre » à l'adoption est à corriger dans les correctifs urgents. Pour le trouver, mesurer une ferme avant et après une adoption : l'effet à 50 %, la formation à −25 % et la coupe immédiate des postes.

## À concevoir ensuite
- Les quantités d'outils par bâtiment, par niveau et par palier.
- L'usure et le remplacement des outils d'équipement.
- La rentabilité de la charrue et des bœufs pour la ferme.
