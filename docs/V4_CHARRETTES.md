# V4 : des charrettes réalistes (conception en cours, 6 décembre 2026)

Statut : **conception, aucun code.**

## Aujourd'hui

Une charrette (`GOODS.cart`) s'importe à 200, bœufs compris, dure 10 ans (`cartLifeYears`), porte 1 t sur piste, un charretier N (100 par mois) ; coût d'usage forfaitaire de 4,2 par jour (`CART_DAY_COST`). Les bœufs n'existent pas : ils ne mangent pas, ne vieillissent pas, ne viennent pas des ranchs.

## Décisions de l'auteur

- **6 décembre** : « faire un upgrade des charrettes, les rendre réalistes : durée de vie d'un bœuf, coût de production ».
- **6 décembre** : la charrette est « une production d'une **centrale de transport**, un bâtiment spécial qui sert de dépôt » : la Société nationale de transport a des centrales (bâtiment à bâtir) qui sont à la fois son dépôt de charrettes, son étable et son atelier : elles fabriquent et entretiennent les caisses, gardent et nourrissent les bœufs, et c'est d'elles que partent les charrettes.

- **6 décembre** : « le forfait de 4,2 a été calculé sur les coûts de production du service » : il n'est pas arbitraire ; la nouvelle règle garde ce principe, mais le coût se recalcule à partir des coûts réels de chaque centrale (charretiers, ration, usure, entretien) au lieu d'un nombre fixé une fois.
- **6 décembre** : la centrale de transport **n'est pas réservée à la Société de transport** : « il y a plusieurs gros consommateurs de transport maintenant : la centrale d'export ; les centrales des grandes cases plus tard ; les grands groupes intégrés ou gros producteurs ». Tout acteur qui transporte beaucoup peut bâtir sa centrale et avoir sa flotte ; il transporte alors pour lui-même à son coût, au lieu de payer la Société de transport. La Société de transport reste le transporteur de ceux qui n'en ont pas.

- **6 décembre, réponses** : (1) taille de la centrale : à proposer ; (2) personnel : accepté (charrons Q, bouviers N, un pour 10 bœufs) ; (3) consommation : **planches, fer, outils, et vivres pour les bœufs** ; (4) **n'importe où pour le moment** (la mise à jour de la géographie changera la règle) ; (5) le retour à la centrale est déjà dans le **forfait quotidien** ; (6) charrettes actuelles rattachées à une centrale créée d'office : accepté.
- **6 décembre** : « mets à jour le bœuf dans le jeu » : la ration du bœuf devient réaliste ; l'auteur accepte que les prix soient revus, le transport devenant plus cher.

- **6 décembre** : le transport va monter, ce qui va **comprimer les produits lourds** : argile, calcaire, bois (et « CC »). « Il faut monitorer. »

- **6 décembre, charrettes point par point** :
  1. Centrale de niveau 1 (40 charrettes, 80 bœufs, 2 Q charrons, 8 N bouviers ; +40 par niveau, 10 niveaux) : acceptée.
  2. Le corps de la charrette s'appelle le **carrosse** (texte du jeu). Goulot : « 400 charrettes en 5 ans, on risque de créer un goulot énorme » : un charron fabrique **un carrosse par semaine** (avec un apprenti N) ; **pas d'atelier qui grandit à part** (« ça va juste compliquer un bâtiment, pas de croissance différée ») : la centrale grandit d'un bloc ; ce que le pays ne fabrique pas, la Société d'importation l'importe automatiquement (règle des besoins non servis, la fiche le dit).
  3. Pâture : « un super ranch là pour 500 ha, c'est étrange » : **aucune terre comptée à la centrale** ; les bœufs paissent en route et sur les terres communes (compris dans le forfait) et reçoivent au dépôt **1 sac de vivres par mois** chacun. Les ranchs élèvent et vendent les bœufs, sans les nourrir pour la centrale.

- **6 décembre** : coût d'un jour de charroi d'environ **8,9** (contre 4,2) : accepté. « La marge de toute société publique est toujours de **10 %** » (règle générale). « Une charrette = un **carrosse** et des **bœufs** ; carrosse à produire et bœufs à produire » : la charrette n'est plus un bien qu'on achète d'un bloc ; elle s'assemble à la centrale à partir d'un carrosse (bien nouveau, fabriqué par les charrons de la centrale, importable) et de **2 bœufs** (bétail sur pied élevé par les ranchs, déjà vendu à la bourse ; importable par contrat). `GOODS.cart` (200, bœufs compris) disparaît comme bien.

- **6 décembre** : coût d'une charrette neuve estimé à environ 830 (carrosse 106, 2 bœufs 430, dressage de 8 semaines 290), contre 200 aujourd'hui ; dressage de 8 semaines proposé (ration et bouvier pendant le dressage, environ 5 % d'inaptes revendus à l'abattoir, la centrale achète ses bœufs 8 semaines à l'avance). « Au début du jeu, il faut un nombre de charrettes et une **centrale en construction par la Société de transport** » : proposition : les 10 charrettes de départ (`TRANSPORT.startCarts`) arrivent avec la première expédition, bœufs dressés, rattachées à un dépôt provisoire au port ; la Société de transport ouvre dès le premier jour le chantier d'une centrale de niveau 1 au port, sur son capital, prioritaire pour les planches ; jusqu'à son ouverture, les charrettes en plus viennent de l'importation automatique (carrosses importés et bœufs par contrat).

- **6 décembre** : « **25 charrettes** plutôt, vu que c'est plus difficile d'en produire, mais bon, on verra » : départ à 25 charrettes (au lieu de 10), à revoir après la partie de test.

## Suivi des biens lourds (à mettre dans la vérification du lot)

Biens dont le transport pèse le plus par rapport au prix (prix mondial par tonne) : argile 4, calcaire 5, bois brut 8, briques 12, planches 34, minerai de fer 40, charbon de bois 150. Avant et après le lot, sur la partie jouée et la sauvegarde de 1870 : part du transport dans le prix rendu, prix intérieur, volume produit, carrières, briqueteries et scieries en perte ou fermées, coût d'un chantier type (le port, une école). Un seuil d'alerte, par exemple le transport au-delà de 50 % du prix rendu, se dit sur l'écran Bourse.

## Taille de la centrale et ration (proposition)

- **Centrale niveau 1** : 40 charrettes, 80 bœufs ; personnel 2 Q charrons, 8 N bouviers ; chantier 40 t de planches, 20 t de calcaire, 5 outils ; +40 charrettes par niveau, jusqu'à 10 niveaux. Une caisse : 0,3 t de planches, 0,02 t de fer, outils ; dure 10 ans.
- **Ration réaliste** : un bœuf de trait d'environ 450 kg mange environ 10 kg de fourrage sec par jour (3,6 t par an) ; le jeu donne aujourd'hui 0,12 t par an (0,1 sac par mois), trente fois moins. Proposition : la plus grande part vient de la **pâture** (sans prix, sur la terre de la case de la centrale ou du ranch), et le bœuf reçoit en plus **1 sac de vivres par mois** (0,1 t ; trois fois plus pendant les mois de travail lourd si l'on veut raffiner) ; même règle pour le bétail des ranchs et des pays (`herdFoodT`, `countryHerd`). Effet à mesurer : demande de vivres des ranchs et des pays, prix des vivres, coût du transport.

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
