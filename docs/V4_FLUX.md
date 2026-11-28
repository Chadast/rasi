# V4 : la mise à jour des flux d'informations et de la géographie (cadrage, 28 novembre 2026)

Statut : **conception en cours, aucun code.** Ce document garde ce que l'auteur a décidé ; la conception se fait dans la discussion et seules les décisions validées y sont écrites. Cette mise à jour vient **après la mise à jour en cours (série R) et avant celle du capital** (`V4_CAPITAL.md`). Ses lots suivront la série R.

## But

1. **Des flux d'informations nets** : suivre la chaîne offre → demande → contrat → livraison → paiement, au lieu d'ajouter une variable et des règles autour à chaque problème.
2. **Une géographie réelle** : les calculs passent de la case à la position et à la distance entre deux positions, réduite par le ratio de route. La case reste une unité de visualisation et d'administration.
3. **Un jeu plus visuel** : voir l'administration se construire (une palmeraie, un champ se placent et grandissent sur la carte), sans pose de bâtiment par le joueur, qui reste le magistrat suprême. Pas d'animation de navires, de charrettes ni d'ouvriers (coût en performance).

## Méthode (l'auteur)

Pour chacun des 9 acteurs, dans cet ordre, sans passer à l'étape suivante avant validation :

1. **Besoins** : ce dont l'acteur a besoin pour exister et fonctionner.
2. **Logique de fonctionnement** : comment il décide.
3. **Outils** : ce dont il se sert (offres, demandes, contrats, stocks, transport, comptes).
4. **Variables** : on en déduit toutes les variables nécessaires, et seulement celles-là.

Les 4 étapes donnent une chaîne cohérente d'informations, de choix et d'incitations, puis la refonte d'une bonne partie des fonctions de `data_*.js`. Les variables ajoutées au coup par coup pour boucher un problème sont remplacées par cette chaîne.

## Les 9 acteurs (du bas vers le haut)

1. **Population** : dernier consommateur (le marché).
2. **Commerçants** : vendent à la population.
3. **Centrale d'achat de ville** : une ville regroupe plusieurs bourgs d'une case ayant la même centrale (rayon à fixer : 5 ou 10 km). Elle achète vraiment pour les commerçants des bourgs : ce n'est pas un entrepôt. Les commerçants lui envoient leurs ordres d'achat.
4. **Unités de production** : vendent à la bourse du district.
5. **Société nationale de distribution** : vendeuse à la bourse ; centrale d'importation et réserve stratégique à la fois (stock de 6 mois sur plusieurs produits, entrepôts dédiés) ; assure l'importation.
6. **Société nationale, rôle d'exportation** : reçoit un contrat d'export, le découpe en ordres locaux sur les bourses de district, trouve preneur et met en place la logistique.
7. **Centrale d'achat public (nationale)** : achète pour tous les bâtiments publics (énergie, outils, aliments…), au lieu d'un achat bâtiment par bâtiment.
8. **Chantiers de construction** : autonomes ; ils reçoivent leur financement et achètent eux-mêmes.
9. **Bourse de district** : le lieu où se rencontrent offres et demandes ; c'est elle qui fait l'appariement. C'est un acteur à part entière.

La Société nationale de transport reste le transporteur, payé pour chaque livraison.

## Règles de la bourse (décisions de l'auteur)

- Qui a un besoin ou une offre le **poste sur le marché**.
- Les **offres n'ont pas d'obligation de périodicité** ; ce sont les **demandes** qui fixent la périodicité (mensuelle, hebdomadaire, deux fois par mois…).
- **Appariement** : pour une offre, on regarde toutes les demandes, avec le prix **corrigé du transport** ; ordre du prix maximal vers le prix minimal.
- **Le vendeur reçoit toujours son prix.** Le transport s'ajoute et est payé par l'**acheteur** (le receveur de la marchandise), à la Société nationale de transport. Exemple : offre à 55 000 la tonne, transport de 5 000, coût rendu de 60 000 pour l'acheteur.
- **Export** : le transport dans le pays est déduit du prix (il revient au pays) ; à partir du port, il ne l'est plus.
- **Rythme** : la bourse de district apparie pendant la semaine ; le **week-end**, un marché **interdistrict** reprend les offres non exécutées et les redistribue hors de leur district.
- **Contrats interdistricts** : pour un produit normalement disponible dans le district mais en déficit, durée de **3 mois**. Pour un produit qui n'existe pas dans le district, contrat de **1 an**.
- Les parties peuvent **renégocier et prolonger** un contrat signé ; elles notifient la prolongation à la bourse du district.
- Cette chaîne **remplace les commandes groupées (R12)**. Les négociants restent à la mise à jour du capital.

## Le district et le bourg

- Le **district** est une unité de gestion qui **place les infrastructures de manière autonome** (le jeu les impose, le joueur ne les pose pas). Il porte la bourse.
- **Frontière naturelle** : un district ne traverse jamais le versant principal d'un cours d'eau dont le lit dépasse **100 m** de largeur (4 cours d'eau majeurs sur la carte : le fleuve du Nord, le fleuve du Col, le fleuve du sud avec son delta, le fleuve du centre-ouest). Les affluents, plus étroits, peuvent être traversés. Cette limite l'emporte sur la règle des 10 km. Seule une **fusion institutionnelle** de 2 ou 3 districts, ou un **redécoupage**, la franchit.
- Règle actuelle des districts (bourg officiel de 1 000 habitants, carré de 2 cases autour de lui, 10 km) : `REGLES_DU_JEU.md`, « Districts ». Elle est à reprendre avec la frontière de cours d'eau.
- Le **bourg** (environ 1 000 habitants) est l'**unité de calcul** : il subit en interne les calculs de long terme (politique, démographie) et de court terme (répartition des habitants entre entreprises et services). À l'intérieur, les habitants sont distribués par position, et les changements de classe sociale et de revenu s'y font.

## Géographie réelle : ce que cela impose

Il faut concevoir, **avant** le moteur de coûts de transport, le **moteur des choix** :

- où le jeu pose chaque bâtiment, selon quels rapports de distance (aux autres bâtiments, aux routes, à l'eau, aux gisements, aux habitants) ;
- l'**emprise** (assiette) et la direction artistique des bâtiments ;
- comment les habitants se déplacent ;
- le **ratio de route** (réduction de distance), qui devient une valeur capitale ;
- le district, à modéliser en détail.

Source de la carte : le moteur de `rasi_geo_moteur.zip` (archive de l'auteur, Python, graine 1860, 100 × 100 km, pixels de 250 m, cases de 5 km ; relief, hydrographie et cours d'eau avec delta à 3 bras, géologie, ports, marais salants, forêts, espèces). Il produit `rasi_fields.npz` et `rasi_geodata.json` ; son étape d'hydrographie donne les versants. Il n'est pas encore dans le projet.

## Ordre de travail proposé

1. **Les 9 acteurs** : besoins, logique, outils, variables (la méthode ci-dessus), sur les cases actuelles, avec la distance entre cases comme coût de transport provisoire.
2. **Le moteur des choix** : placement des bâtiments, déplacement des habitants, rôle du district.
3. **La carte réelle** : positions, ratio de route, emprise des bâtiments, visualisation de l'administration qui se construit.

## Parties antérieures

Les districts créés ont aujourd'hui un contour de 10 km. Le passage aux versants demandera une migration (`VERSION` dans `sim_save.js`, une seule fois, avec une ligne au journal).
