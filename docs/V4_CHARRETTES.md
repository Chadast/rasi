# V4 : des charrettes réalistes (conception en cours, 6 décembre 2026)

Statut : **conception, aucun code.**

## Aujourd'hui

Une charrette (`GOODS.cart`) s'importe à 200, bœufs compris, dure 10 ans (`cartLifeYears`), porte 1 t sur piste, un charretier N (100 par mois) ; coût d'usage forfaitaire de 4,2 par jour (`CART_DAY_COST`). Les bœufs n'existent pas : ils ne mangent pas, ne vieillissent pas, ne viennent pas des ranchs.

## Décisions de l'auteur

- **6 décembre** : « faire un upgrade des charrettes, les rendre réalistes : durée de vie d'un bœuf, coût de production ».
- **6 décembre** : la charrette est « une production d'une **centrale de transport**, un bâtiment spécial qui sert de dépôt » : la Société nationale de transport a des centrales (bâtiment à bâtir) qui sont à la fois son dépôt de charrettes, son étable et son atelier : elles fabriquent et entretiennent les caisses, gardent et nourrissent les bœufs, et c'est d'elles que partent les charrettes.

- **6 décembre** : « le forfait de 4,2 a été calculé sur les coûts de production du service » : il n'est pas arbitraire ; la nouvelle règle garde ce principe, mais le coût se recalcule à partir des coûts réels de chaque centrale (charretiers, ration, usure, entretien) au lieu d'un nombre fixé une fois.
- **6 décembre** : la centrale de transport **n'est pas réservée à la Société de transport** : « il y a plusieurs gros consommateurs de transport maintenant : la centrale d'export ; les centrales des grandes cases plus tard ; les grands groupes intégrés ou gros producteurs ». Tout acteur qui transporte beaucoup peut bâtir sa centrale et avoir sa flotte ; il transporte alors pour lui-même à son coût, au lieu de payer la Société de transport. La Société de transport reste le transporteur de ceux qui n'en ont pas.

## Proposition de la session maîtresse (à valider)

1. **La centrale de transport** : bâtiment d'un acteur (la Société de transport d'abord, chantier ; une première au port d'arrivée dès 1860 ; puis la centrale d'export, plus tard les centrales des grandes cases, les grands groupes et gros producteurs) ; elle fabrique les caisses (planches, un peu de fer, outils, charrons Q et ouvriers N), loge les bœufs, entretient la flotte ; une charrette est rattachée à une centrale et y revient.
2. **Les bœufs** : deux par charrette, achetés aux ranchs à la bourse (bétail sur pied, `GOODS.cattle`) ; environ 8 ans de service (de 3-4 ans à 12 ans), puis vendus à l'abattoir ; remplacement d'environ un huitième par an.
3. **La ration** : les bœufs mangent chaque jour, au travail ou non (vivres ou fourrage, à chiffrer) : une flotte trop grande coûte à nourrir.
4. **Le coût d'un jour de charroi** se recalcule pour chaque centrale sur ses coûts réels (charretier + ration + usure de la caisse et des bœufs + entretien), dans l'esprit du forfait de 4,2 qui était calculé ainsi une fois pour toutes ; le tarif de la Société de transport est son coût plus sa marge, et un acteur qui a sa propre flotte paie son seul coût ; le transport à la bourse suit alors le prix des vivres et du bétail.
5. **La pénurie est réelle** : sans bœufs aux ranchs, ou sans centrale, la flotte ne grandit pas, et la fiche le dit.
6. Chiffres réalistes à reprendre avant la consigne (ration d'un bœuf, charge tirée, kilomètres par jour, durée de vie d'une caisse).
7. La page de la centrale suit le modèle de la fiche d'une entreprise publique.

## Questions ouvertes

- Calendrier : après les chantiers, ou avec les ports (phase 2) ? Mêmes fichiers que la bourse (logistique) : pas en parallèle des lots en cours.
