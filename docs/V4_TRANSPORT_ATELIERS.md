# V4 : le marché du transport, le fleuve, le rail et les Ateliers (conception, 12 décembre 2026)

Statut : **conçu avec l'auteur le 12 décembre 2026, à coder par lots** (ordre en bas). Remplace la partie « centrale de transport » de `V4_CHARRETTES.md` (scindée en charronnerie et parc). Les arbitrages pris au codage sont listés en fin de document, lot par lot.

## Ce qui ne change pas

- L'arrivée par mer (mouillage, quai, entrepôt du port, surestaries, droit d'attente) : « modèle parfait ». L'écran du port est mauvais : il ira au tour page par page (bible UI).
- Les créateurs d'ordres de transport et le prix du charroi (ration des bœufs au prix des vivres).
- Le goulot du port est l'investissement du joueur : Rasi part démuni.
- Les chemins, la capacité des routes et le placement automatique viendront avec la mise à jour géographique.

## 1. Unités entières

- Une charrette chargée à moitié est une charrette consommée : capacité **et facture** par voyage entier.
- Un contrat de la bourse porte des unités entières pour les biens à unités (`WHOLE_UNITS`) : 12 sacs, jamais 11,5. Seule la consommation entame un sac.
- Un wagon ou une cale se partage en tonnes entre expéditeurs (groupage) ; les unités restent entières. Ce moteur servira aussi au fret naval.
- Peau de bête : 10 kg (au lieu de 20).

## 2. Contenants

Chaque bien a un contenant, qui décide des modes possibles. Une charge de porteur = 25 kg ; au-delà, rien ne se porte.

| Bien | Contenant | Porté | Wagon |
|---|---|---|---|
| Bois brut | grume 500 kg | non | plat |
| Planches | botte 100 kg | non | plat |
| Fer en barres | botte 50 kg | non | plat |
| Calcaire, argile, minerai | vrac, panier 25 kg | oui | ouvert |
| Charbon de bois | sac 25 kg | oui | couvert |
| Briques | charge de 10 briques (25 kg) | oui | ouvert |
| Outils | caisse 50 kg | non | couvert |
| Vivres | sac 100 kg | non | couvert |
| Biens de consommation | ballot 50 kg | non | couvert |
| Savon | caisse 25 kg | oui | couvert |
| Huile de palme | **fût 200 kg** | non | couvert |
| Noix de palme | panier 25 kg | oui | couvert |
| Poisson | panier 25 kg | oui | couvert |
| Viande | baril 100 kg | non | couvert |
| Lait | bidon 20 l | oui | couvert |
| Peaux | à la pièce (10 kg) | oui | couvert |
| Bétail | il marche | — | bestiaux |

Les unités et les prix du jeu ne changent pas : le contenant est une règle de transport. **Les contenants en bois sont achetés par les usines** (planches) : outils 5 kg par caisse, savon 0,12 t par t, viande 0,15 kg par kg, huile 0,15 t par t. Sacs, paniers, ballots : fibres, sans matière. Les biens importés arrivent emballés.

## 3. Le marché du transport

- **Un seul pool** : tous les ordres (contrats, logistique de l'État, centrales, transferts) y passent.
- **Le vendeur assume le transport** : il le réserve et le paie ; son prix est rendu chez l'acheteur.
- **Date de livraison impérative** ; le retard se compte à la livraison, plus à l'expédition.
- **Pénalités à deux niveaux**, **2 % de la valeur par semaine de retard** : la charrette était là mais rien à charger → le vendeur ; la marchandise était prête mais pas la charrette → le transporteur.
- **Classement** quand les charrettes manquent : 1. vivres ; 2. matériaux de chantier ; 3. livraisons aux bâtiments alimentaires ; 4. livraisons aux bâtiments qui produisent pour la construction ; 5. outils ; 6. le reste, au plus offrant selon la marge ; 7. en dernier, les transferts d'entrepôt à entrepôt. Les ordres publics de priorité de l'État (selon la crise) passent avant.
- **Refus faute de place** → les autres moyens : porteurs, cabotage.
- **Porteurs** : des indépendants (pas la Société des charrettes), limités par les chômeurs de la case ; un emploi passe toujours avant le portage. 25 kg, 25 km par jour, payés comme des N ; environ 10 par t·km aller et retour.
- **Option porteurs dans le contrat** : à l'appariement, chaque partie les accepte, les refuse ou fixe une distance maximale. Quand le transport revient à l'émetteur, c'est lui qui choisit et assume.
- **L'alerte** naît de ce marché : livraisons en retard faute de transport, lisibles (une ligne par entrepôt, détail au clic).
- La Société nationale de transport devient la **Société des charrettes de Rasi**.

## 4. Charronnerie et parc à charrettes

- La centrale du 6 décembre se scinde : **charronnerie** (bâtiment libre : charrons Q, apprentis N, planches, fer, outils → carrosses, bien nouveau, vendu à la bourse, importable) et **parc à charrettes** (étable et dépôt : achète carrosses et 2 bœufs, dresse 8 semaines, nourrit ; d'où partent les charrettes).
- Le parc est ouvert à toutes les sociétés de transport, pour vendre un service de porte à porte.
- Chaque gare et chaque port fluvial a son parc ; en cas de manque, il appelle l'agence locale de la Société des charrettes (pour l'instant : la flotte de l'entrepôt).

## 5. Le fleuve

- Le fleuve entre au nord en colonne 14, descend jusqu'à la rangée 13, puis coule vers l'ouest jusqu'à la lagune (colonne 6) : environ 105 km.
- **Société des transports fluviaux** (entreprise publique) ; ports fluviaux avec entrepôt ; premier chantier : le port du poste frontière nord, là où le fleuve entre.
- **Chalands** de 20 t (8 N et un patron Q), environ 1 000, 15 ans, construits par les Ateliers sur une cale au bord du fleuve. Pas de pirogues. 40 km/jour en descente, 15 en remontée.
- Coût : 0,07 à 0,15 par t·km. Entretien : 5 % de la coque en planches par an, outils.

## 6. Le rail

- **Projet de l'État**, proposé par le ministère des Transports quand le volume entre deux cases dépasse **200 t par mois** ; le ministère tient les statistiques des flux entre cases.
- **Une compagnie par ligne** (publique). Extension d'un bout de ligne = même compagnie ; départ d'une gare au milieu = embranchement, nouvelle ligne et nouvelle compagnie ; ses wagons passent sur la grande ligne et comptent dans le quota de la gare de jonction.
- **Chaque case traversée a une gare**, avec un parc à charrettes.
- Voie unique métrique avec évitements (150 m) ; doublement plus tard, en amélioration.
- Construction : par km, 60 mois-hommes N, 5 Q, 0,5 T, 40 t de rails, 70 t de planches (traverses), 500 t de calcaire (ballast), fer et outils : environ 20 000 par km, 100 000 par case. Le chantier avance de case en case ; chaque tronçon fini ouvre.
- Locomotive importée d'Irin (environ 20 000, 25 ans) : par la mer (port) ou par une connexion ferroviaire au nord. Wagon de 10 t (environ 1 000) par les Ateliers.
- **Un train porte 100 t au plus** (10 wagons). **Une ligne qui passe par le col roule en double locomotive.**
- Équipe : un mécanicien T, un chauffeur Q, deux serre-freins N. Combustible : **charbon de bois**, 1,2 t par 100 km (2,4 en double traction). 20 km/h, de jour ; nord-sud en environ une journée ; 3 allers-retours par semaine. Un train pour deux cantons au plus.
- Entretien : un cantonnier N pour 2 km ; par km et par an, 9 t de planches, 1 t de fer, un peu de calcaire, 1 caisse d'outils. Atelier : ajusteur et forgeron Q.
- **Quotas par tronçon** pour chaque gare de départ, recalculés chaque mois d'après la capacité et la **demande des 6 derniers mois, refus compris**. Une gare nouvelle part avec la moitié de sa part égale. **Pas de redistribution** de la place non utilisée.

## 7. Prix du rail et du fleuve

Au départ, le prix à la tonne de la charrette sur le même trajet. Chaque mois, baisse de 5 % tant que la demande monte sans que le bénéfice baisse. Garde-fous : au-delà de 90 % de remplissage, remonte d'un cran ; jugé sur deux mois ; bénéfice en baisse deux mois de suite → remonte d'un cran ; jamais sous le coût d'exploitation.

## 8. Les Ateliers et Chantiers

- **Conglomérats privés**, trois au départ (lecture B : trois Ateliers et, plus tard, trois BTP), fondés par de riches hommes d'affaires immigrés, avec leur argent (apport de capital venu de l'étranger, compté dans la balance des paiements) :
  - **Visiwani** (pays de cultures de rente) : égard aux travailleurs ; paie au-dessus du marché, garde ses ouvriers dans les creux, marge faible ; investit d'abord pour assurer ses flux et l'emploi ;
  - **Bahari** : la marge avant tout ; prix hauts, licencie vite ; investit pour baisser ses coûts, remboursement court (moins de 3 ans) ;
  - **Irin** : la productivité ; investit tôt dans les améliorations et le bond technologique.
- **Pas de recette fixe** : chaque commande décrit ses matières et ses heures. Peu de coûts fixes. Ils consomment des outils.
- **Produits** : carrosses en série, wagons, chalands, équipement des améliorations (machines). Locomotives : plus tard.
- **Sur commande** : appel d'offres publié au **marché des commandes publiques du ministère de l'Industrie** ; chaque Atelier répond prix et date (d'après son carnet) ; le client retient le moins cher qui tient la date. Carnet servi **par date de livraison**. Acomptes 30 / 30 / 40 ; 2 % par semaine de retard. Clause de révision sur planches et fer pour une commande de plus de 3 mois.
- **Livraison** (le vendeur assume) : en pièces détachées par charrettes, montées sur place ; un wagon roule sur la ligne si l'Atelier est sur une ligne ; un chaland se construit sur une cale au bord du fleuve.
- **Livrabilité** : la pièce la plus lourde décide du mode (charrette 0,75 t hors piste, 1,5 t piste, 2,25 t route ; au-delà rail, fleuve ou mer). Un site ne monte au niveau d'une amélioration que si son équipement peut lui être livré ; la fiche dit ce qui bloque.
- 5 niveaux ; niveau 1 : 10 Q, 10 N ; +10 Q et +10 N par niveau, un contremaître T par niveau dès le 3. Capital de départ : environ 40 000 chacun. En 1860, les trois s'installent au port.
- **La direction décide** (pas le site) : chaque mois, elle liste les investissements possibles de toutes ses filiales et les finance par ordre de priorité, dans la limite de sa caisse (moins sa réserve) et de son crédit. Quatre motifs : assurer ses flux, baisser son coût de revient, le bond technologique (agrandir pour atteindre le seuil d'une amélioration), la capacité (carnet au-delà de la capacité depuis 3 mois ; elle agrandit pour la demande qui dure, pas pour un pic).
- **Usine d'intrants à côté** : déclenchée par une rupture (pénalités ou arrêts sur 2 mois) ou un prix (le prix payé dépasse depuis 3 mois le prix de revient d'un site neuf) ; conditions : consommer au moins 50 % de la production d'un site de niveau 1, et produire moins cher que le marché ; sur sa case (cluster : transport gratuit dans la case avant la mise à jour géographique) ; vente entre filiales au prix de revient (Irin, Visiwani) ou au prix de revient + 5 % (Bahari) ; fermée ou vendue après 6 mois plus chère que le marché.

## 9. L'équipement des améliorations

Une amélioration est un **changement de process** (savoir-faire : recherche et apprentissage, sans marchandise), une **reconstruction** (ouvrage : chantier de matériaux) ou un **ajout d'équipement** (machines des Ateliers, outils à main de la forge, bœufs). Construire un bâtiment, c'est son chantier **plus la commande de l'équipement** des dernières améliorations du pays.

Intrants vivants : les plants restent importés automatiquement ; seul le bœuf de débardage s'achète à la bourse (comme ceux de la charrue) ; les semences ne changent pas ; la réserve de saison sèche est un stock minimal de vivres à garder ; poudre, vaccins et sel arrivent dans les navires de biens de consommation. La palmeraie mécanisée applique les règles du rail à sa voie interne.

Classement des 165 améliorations : la Sheet « Équipement des améliorations » (artifact de l'auteur).

## Plus tard (séances à part)

BTP ; subsidiarité d'entreprise (agences par district ou centre de demande) ; détail de l'industrie ; substituabilité des combustibles (fin de V4) ; page des flux du ministère des Transports ; saisonnalité du fleuve.

## Ordre des lots

1. Unités entières (contrats, facture des charrettes, peaux 10 kg).
2. Contenants (règle de transport, planches des contenants en bois).
3. Marché du transport (pool, classement, vendeur payeur, dates, pénalités, porteurs, option, alerte).
4. Charronnerie et parc à charrettes.
5. Fleuve.
6. Rail.
7. Ateliers et équipement des améliorations.

## Arbitrages pris au codage

Lots 1 à 5 (en ligne en 20261352) :

1. Un contrat de biens à unités s'arrondit au-dessus si le vendeur a l'unité de plus, sinon au-dessous.
2. Les contenants sont une règle de transport : unités, prix et recettes inchangés, sauf les planches des contenants en bois, qui sont un intrant ordinaire (une forge sans planches s'arrête comme sans fer).
3. Les porteurs sont comptés sur tout le pays (le jeu ne connaît pas les chômeurs par case) ; payés comme un revenu des ménages ; pas pour les ordres d'un atelier sans payeur (le charroi de ces ordres n'est pas facturé non plus aujourd'hui).
4. Ordres sans contrat : porteurs acceptés jusqu'à 50 km, comme l'option par défaut des contrats ; le joueur ne règle pas encore l'option.
5. Pénalité du transporteur : seulement sur les contrats de la bourse, payée par la Société des charrettes. Pénalité du vendeur : comptée à l'expédition (livraison de la semaine non partie), seulement sur les contrats signés depuis cette version (`sellerPays`). Les contrats antérieurs gardent l'acheteur payeur du transport.
6. Le parc à charrettes est à la capitale (le dépôt de la centrale d'achat public), sans bâtiment ; les bœufs en dressage ne mangent pas encore ; après 4 semaines sans carrosses ni bœufs, la Société importe des charrettes complètes (le secours garde le jeu jouable en 1860).
7. Les charrons sont comptés comme des N (le jeu n'a que des équipes N dans les ateliers).
8. Le fleuve : les chalands sont importés (8 semaines, payés à l'étranger) en attendant les Ateliers ; le fleuve ne sert qu'entre deux ports fluviaux ; la capacité se compte en semaines de chaland ; au départ le prix est celui de la charrette (cher), il baisse ensuite par la règle des 5 %.
9. Partie de test 1860-1863 : rouges 62 → 58, famines 13 → 2, audit exact ; les semaines de chantiers arrêtés varient beaucoup d'une partie à l'autre (248 à 420 selon les variantes), surtout par les navires au mouillage, sans lien net avec ces lots.

Lot 6, le rail (en ligne en 20261353) :

10. Une ligne est droite entre les deux cases (pas de tracé optimisé) ; chaque case a une gare, qui est un entrepôt de 100 t (un entrepôt déjà là sert de gare).
11. Les locomotives sont importées sans navire ni quai (payées à l'étranger, en service dans 8 semaines) ; « par la mer ou par le nord » n'est pas encore distingué.
12. Les ingénieurs T du chantier sont comptés avec les Q (les chantiers n'ont que des N et des Q).
13. Charbon et entretien sont achetés à la centrale d'achat public ; s'ils manquent, les trains roulent quand même (pas encore d'arrêt faute de charbon).
14. Le rail ne sert qu'entre deux gares d'une même ligne ; pas encore de passage d'une ligne à l'autre (embranchements), pas de personnel de gare.
15. Le premier mois, avant toute demande enregistrée, une gare n'a pas de quota (premier arrivé, premier servi).

Lot 7, les Ateliers (premier lot, en ligne en 20261354) :

16. Les trois Ateliers sont créés au premier jour de la partie (et au chargement d'une partie antérieure) ; leurs noms sont provisoires.
17. Clients branchés : la compagnie du fleuve (chalands), les compagnies de chemin de fer (wagons), la Société des charrettes (carrosses en nombre). Les locomotives restent importées.
18. Les matières passent par la centrale d'achat public (les Ateliers n'ont pas encore leur place à la bourse).
19. Agrandir un Atelier coûte 20 000 payés aux gens du bâtiment, sans chantier, en attendant les sociétés de BTP.
20. Sans commandes en 1860, les Ateliers perdent de l'argent (Visiwani surtout) ; la défense ramène leurs effectifs ; leur vrai marché, l'équipement des améliorations, n'est pas encore branché.

Correctifs de l'auteur (en ligne en 20261355) : porteurs localisés par la population de la case et de ses voisines × le taux de chômage du pays (le jeu ne localise pas encore l'emploi lui-même) ; rail tracé comme une piste ; charbon aux deux bouts (un seul stock compté pour les deux) ; halls des Ateliers bâtis par chantier ; emploi réaliste par profil (arbitrages 3, 10, 13, 19 et 20 remplacés).

Équipement des améliorations (en ligne en 20261356) :

21. Un seul bien « machines », en pièces (une pièce par caisse d'équipement d'avant), plutôt qu'un bien par machine ; la classification suit la Sheet (41 améliorations « Machine »).
22. (corrigé en 20261357) Les machines sont des contrats de machinerie passés par chaque chantier aux Ateliers, jamais importées.
23. (corrigé en 20261357) La livrabilité vérifie tout chantier ; l'emploi est localisé par case (postes pris d'abord dans la case, puis chez les voisines, ramenés au chômage du pays).
24. Les poids des pièces lourdes sont mes estimations d'époque.

Direction des conglomérats (en ligne en 20261358) :

25. Les usines d'un conglomérat partagent sa caisse : la production qui lui revient passe au prix de revient sans vente interne ; la marge de 5 % de Bahari entre filiales n'a donc pas d'effet.
26. Le motif « bond technologique » n'a pas encore d'objet : les Ateliers n'ont pas d'améliorations à eux ; les usines suivent les règles d'amélioration ordinaires.
27. Une usine plus chère que le marché n'est pas encore fermée ni vendue après 6 mois.
28. Le coût de revient d'une usine à bâtir est estimé sur ses salaires de départ et ses intrants au prix du marché (la moitié pour la matière de sa propre chaîne).
29. La règle « toujours intégrée à sa source » s'applique aux usines des conglomérats, pas encore aux autres constructeurs.

Grille des machines (en ligne en 20261359) :

30. Une machine voyage comme une charge de 3 t (poids moyen) ; seule la livrabilité tient compte de sa vraie pièce la plus lourde.
31. Les semaines de T d'une machine à vapeur sont faites par les Q de l'Atelier (pas encore d'ajusteurs T) et payées comme des Q.
32. Les arbitrages 26 et 27 sont levés : le bond technologique s'applique aux usines des conglomérats, et une usine trop chère est fermée.

**Reste, sur décision de l'auteur** : les trois BTP.
