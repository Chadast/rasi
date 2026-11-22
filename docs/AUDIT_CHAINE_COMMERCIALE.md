# Audit de la chaîne commerciale (21 novembre 2026)

Ce que tu as vu dans l'archive : des marchands de matériaux qui ne vendent rien alors que le pays achète des matériaux, des dépôts absents au départ, des faillites de commerçants très tôt. J'ai fait tourner la vraie base et l'archive 78 semaines sans joueur (fondations et objectifs validés tels que proposés) et suivi chaque commerçant. Six causes, dont quatre se corrigent sans débat et deux demandent ton avis.

## En bref

| # | Problème | Vraie base | Archive | Correction proposée |
|---|---|---|---|---|
| 1 | Pas de dépôt au départ | 20 places de boutique, 0 dépôt : le marchand de bois tient une boutique de 5 t | Un dépôt seulement si le tirage crée un marchand de matériaux (1 profil sur 10) | 2 dépôts au marché de la capitale dès 1860, et 2 marchands de matériaux parmi les commerçants de départ |
| 2 | Faillites trop tôt | Marchand de bois sorti en semaine 9 (8 semaines sans vente) | Marchand de matériaux sorti en semaine 3 (patrimoine 248 pour un seuil de 250) | Six mois de grâce, puis sortie après six mois de pertes d'affilée, comme les sociétés privées ; capital de départ d'un marchand de dépôt à la mesure de 50 t |
| 3 | Les matériaux contournent les marchands | Le logement et les chantiers achètent aux entrepôts | Pareil ; les chantiers privés ne passent au dépôt qu'en dernier recours | Les ménages et le privé achètent chez les marchands de matériaux ; l'État par la Société nationale (décidé) |
| 4 | Négociants dès la première semaine | 5 marchands de vivres négociants en semaine 1 | Négociants supprimés | **En pause** (décision du 21 novembre) : plus personne ne devient négociant en attendant une nouvelle conception |
| 5 | Un marchand de biens de consommation entre et sort tous les deux mois | Même règle de licence « Commerçants » | Il entre toutes les 8 semaines, ne vend rien, sort 8 semaines après | La demande non servie ne compte un bien importable que si les commerçants ont une licence pour lui ; sinon, elle fait une demande de licence au Commerce |
| 6 | Prix et production qui oscillent | Couverture 2 à 6 semaines, pas de 1 % ; effectifs 2 à 6 semaines | 3 semaines, pas de 3 % ; effectifs 4 à 8 semaines | **À étudier** avec des séries avant de toucher aux réglages (voir 6) |

## 1. Pas de dépôt au départ

- **Vraie base** : le marché de la capitale a 20 places de boutique (`MARKET.capitalShops`) et aucun dépôt ; les dépôts ne viennent qu'avec l'extension « 2 dépôts » (`PROJECTS.marketDepots`). Le marchand de bois et de matériaux (`MERCHANTS.specialties.materials` : bois brut, bois scié) reçoit donc une boutique de 5 t (`MARKET.shopT`) au lieu d'un dépôt de 50 t (`MARKET.depotT`).
- **Archive** (« zones de commerce ») : les marchands de matériaux tiennent des dépôts, les autres des boutiques, mais le marché ne crée un dépôt que si l'un des 10 commerçants de départ tirés est un marchand de matériaux (un profil sur dix). Le plus souvent, aucun dépôt.
- **Correction** : `MARKET.capitalDepots: 2` (deux dépôts au marché de la capitale dès 1860) et, parmi les commerçants de départ, deux marchands de matériaux qui les prennent. Les spécialités de l'archive (calcaire, briques, argile, outils en plus du bois) se reprennent avec.

**Fait dans R2 (21 novembre)** : `MARKET.capitalDepots` 2, deux dépôts à la capitale dès 1860, un marchand de matériaux parmi quatre commerçants de départ (2 de vivres, 1 de biens, 1 de matériaux ; capital 1 000, `TRADERS.startCash` 2 500), zones boutiques et dépôts avec leurs files, spécialité « bois et matériaux » élargie (bois brut, bois scié, calcaire, briques, argile, outils).

## 2. Faillites trop tôt

- Règles d'aujourd'hui : un commerçant sort sous la moitié de son capital de départ (`MERCHANTS.exitBelow` 250 pour 500), stock compté à 50 %, ou après 8 semaines d'affilée sans rien vendre (`exitNoSalesWeeks`).
- Ce qui se passe : un dépôt de 50 t de bois scié vaut 1 400 (28 la tonne) ; avec 500 de capital, le marchand paie son loyer sans pouvoir remplir son dépôt. Dans l'archive, il tombe à 248 en semaine 3 et sort ; dans la base, il ne vend rien (cause 3) et sort en semaine 9.
- Les sociétés privées ont déjà une règle plus douce : faillite après six mois de pertes (`PRIVATE.bankruptMonths`). Tu as demandé la même chose pour le commerce.
- **Correction** :
  - six mois de grâce après l'installation (aucune sortie) ;
  - ensuite, sortie après **six mois de pertes d'affilée** (marge moins loyer, vendeurs et son salaire), ou si son patrimoine passe sous zéro ;
  - la sortie « 8 semaines sans vente » passe à **26 semaines** ;
  - capital de départ d'un marchand de dépôt : de quoi remplir la moitié du dépôt et payer 3 mois de frais (environ 1 000 au lieu de 500). Il vient du même apport des colons de 1860 (le total apporté change donc un peu : à valider avec les autres réglages du départ).

**Fait dans R2** : six mois de grâce, sortie après six mois de pertes d'affilée (marge du mois moins places, vendeurs et salaire du commerçant), patrimoine sous zéro, 26 semaines sans vente ; `exitBelow` supprimé. **À surveiller** : avec les ventes actuelles des commerçants (quelques centaines par semaine pour tout le pays, la plupart des vivres étant mangés en nature par les indépendants), la marge ne paie pas le salaire du commerçant : dans la partie sans joueur, tous les commerçants sortent à la fin de la grâce (voir le compte rendu du lot R2).

## 3. Les matériaux contournent les marchands (tranché)

C'est la vraie raison des marchands de matériaux qui ne vendent rien. Aujourd'hui, personne ne passe chez eux :

| Acheteur | Où il achète aujourd'hui |
|---|---|
| Ménages qui bâtissent ou entretiennent leur logement | directement aux entrepôts à moins de 2 jours de charrette (`availableNear`, `priceNear`) |
| Chantiers de l'État | stock de la Société nationale dans les entrepôts |
| Chantiers privés | entrepôts d'abord ; dans l'archive, les dépôts des marchands en dernier recours (`buyFromPrivateDepots`) |
| Ateliers (intrants) | livrés par les sites ou les entrepôts |
| Ménages, bois de feu | **chez les marchands** (le seul flux qui passe par eux) |

Proposition : **les ménages et les sociétés privées achètent leurs matériaux chez les marchands de matériaux** (qui se réassortissent à la Société nationale et aux producteurs, comme les marchands de vivres) ; **l'État continue d'acheter par la Société nationale**. Conséquences : le logement coûte de 10 à 14 % de plus (la marge des marchands), mais un vrai marché du bois et des briques apparaît, avec ses prix, ses ruptures et ses entrées de marchands ; là où il n'y a pas de marchand (un bourg sans dépôt), le comptoir de dépannage de la Société vend à +25 %, comme pour les vivres.

**Décidé le 21 novembre** : les ménages et le privé passent par les marchands de matériaux, l'État garde la Société nationale.

**Fait dans R2** : les ménages (construction et entretien des places) et les chantiers des sociétés privées achètent leurs matériaux chez les marchands de matériaux du marché de leur case, sinon au comptoir de la Société à +25 % ; l'État garde la Société nationale ; les intrants des ateliers ne changent pas (`buyMaterials`).

## 4. Négociants dès la première semaine

- Un commerçant devient négociant quand son patrimoine dépasse le coût d'une ferme plus trois mois de ses salaires (`negociantThreshold`, environ 5 957).
- En 1860, les cinq marchands de vivres reçoivent le stock du premier navire (`START_MARKET`) : leur patrimoine vaut 11 730 dès la semaine 1. Ils sont négociants d'emblée et écrasent tout le monde, comme tu l'as vu.
- **Décision du 21 novembre : la fonction est mise en pause.** Un négociant doit acheter directement aux usines (aux producteurs), pas dans les entrepôts ; il faudra le reconcevoir. D'ici là, plus aucun commerçant ne devient négociant (ceux d'une partie antérieure redeviennent commerçants, avec une ligne au journal).

**Ce que tu voulais (ton explication du 21 novembre), à reconcevoir : les prévisions et les commandes groupées dans le lot R12, sans les outils ; les négociants avec la mise à jour du capital (décisions du 22 novembre) :**

- Au départ, tout le monde a peu de capital. Un petit commerçant qui vend à peine 10 % d'une cargaison ne peut pas, sérieusement, faire venir un navire.
- Les commerçants envoient donc leur **prévision** à la Société nationale de distribution, qui **groupe** les commandes de tous, va commander à l'étranger et importe pour eux (contre son service).
- La prévision porte sur le **délai réel**, car l'information n'est pas instantanée : aller commander, revenir, puis la traversée. Pour Bahari, environ **3 mois plus 6 semaines** (tu as hésité avec 6 mois : à confirmer). Aujourd'hui, une commande part à l'instant où elle est décidée : seul compte le temps de traversée.
- On devient **négociant** quand on peut commander **un navire entier** : on amortit le fret, on va soi-même acheter à l'étranger, on revient, et on s'épargne le service de la Société. Dans le pays, le négociant achète **directement aux usines**, pas aux entrepôts.
- Les négociants de la vraie base ont cassé cette mécanique : ils l'étaient dès la première semaine, grâce au stock du premier navire.
- À concevoir : la taille d'un « navire entier » (le capital qu'il faut), la durée et le coût du voyage d'achat, le délai d'information pour chaque pays (et pour la Société elle-même), et ce que deviennent les commandes groupées quand les navires arrivent (la logistique du port).

**Fait dans R2** : `MERCHANTS.negociants: false`, les négociants d'une partie antérieure redeviennent commerçants ; le code reste pour la mise à jour du capital.

## 5. Le marchand de biens de consommation qui entre et sort en boucle

- Un candidat entre quand la demande non servie d'un marché dépasse 300 par mois et qu'il pourra vivre de sa part (`entryUnservedMonth`, `unservedGoods`).
- Les biens de consommation s'importent, donc la demande non servie les compte comme « disponibles ». Mais un commerçant ne peut importer qu'avec une licence « Commerçants » pour ce bien, que personne n'a demandée. Il entre, n'a rien à vendre, sort après 8 semaines sans vente, et le suivant entre aussitôt : une boucle de 16 semaines, observée sur la partie de 78 semaines.
- **Correction (validée le 21 novembre)** : un bien importable ne compte dans la demande non servie que si les commerçants ont une licence pour lui (ou si sa famille est en régime libre). Sinon, la demande non servie dépose une demande de licence « Commerçants » au Commerce (le dossier existe déjà), et le candidat attend la licence.
- Il y a bien **deux licences** : la **licence d'importateur** (la Société nationale, seule importatrice ; plus tard le négociant, qui affrète lui-même) et la **licence de commerçant** (le droit de vendre un bien importé, que la Société importe pour lui sur sa prévision).

**Fait dans R2 (décision de l'auteur du 21 novembre, qui remplace celle du point 5)** : la licence de commerçant est le droit d'avoir sa place de marché ; les commerçants ne demandent aucune licence d'importation (la Société importe sur leur prévision) ; la licence d'importation ne sert qu'aux entreprises. La boucle du marchand de biens de consommation ne se produit plus. Suivi des échanges par marché : page « Échanges par marché ».

## 6. Prix et production qui oscillent (à étudier)

Ce que tu as observé : quand l'offre baisse, le prix monte **et** les producteurs embauchent ; l'offre remonte trop, le prix baisse **et** ils licencient ; et ainsi de suite, sans jamais se poser. C'est le « cycle du porc » des économistes (modèle en toile d'araignée) :

- les deux règles regardent **le même signal**, la couverture (invendus des producteurs ÷ demande hebdomadaire moyenne sur 4 semaines) : le prix bouge chaque semaine hors de la bande 2 à 6 semaines, les effectifs chaque mois (−10 % de l'effectif au-delà de 6 semaines, +10 % du maximum sous 2 semaines) ;
- les effectifs réagissent par grandes marches (10 %) et avec retard ; le prix aussi ; aucun des deux ne sait ce que l'autre vient de faire ;
- tes réglages de l'archive (couverture 3, pas de 3 %, effectifs 4 à 8 semaines) rendaient le prix plus nerveux et les effectifs plus lents : l'écart entre les deux grandit, l'oscillation aussi.

**Ce que tu as vu en jouant (21 novembre)** : les producteurs regardaient leur stock (deux semaines de stock qui s'accumule : ils licencient ; deux semaines de rupture : ils embauchent) et les commerçants ajustaient leurs prix sur ce même stock. Les deux se synchronisaient : inflation au détail en bas, baisse de la production en haut. La demande de vivres passait d'environ 200 sacs par semaine à 60, et la crise alimentaire ne se résorbait plus : les ménages comprimaient leurs achats, les stocks paraissaient donc gros face à cette demande comprimée, et les producteurs continuaient de licencier.

C'est le point clé : **le signal mesure les achats, pas les besoins.** Quand les prix montent, les ménages achètent moins (cascade de compression du panier), les invendus grossissent en semaines de « demande », et tout le monde lit un excès d'offre là où il y a une pénurie.

Pistes (aucune n'est décidée) :

1. **Séparer les signaux** : le prix suit la couverture ; les effectifs suivent la **marge** (prix face au coût de revient) sur un horizon plus long (8 à 12 semaines).
2. **Freiner les effectifs** : marches de 5 % au lieu de 10 %, bande plus large pour les effectifs que pour le prix.
3. **Planifier sur la demande projetée**, comme déjà pour les matériaux de construction (lot 2 du spin V3) : les producteurs règlent leurs effectifs sur leur part de la demande de l'année qui vient, pas sur les invendus de la semaine.
4. **Mesurer les besoins, pas les achats**, pour les vivres : la couverture se compte face au besoin des ménages (unités de consommation × ration), pas face à ce qu'ils ont pu acheter ; un stock qui « s'accumule » pendant que la couverture alimentaire est sous 100 % n'est pas un excès d'offre.

Avant de toucher aux réglages : relever chaque semaine, sur 10 ans de partie sans joueur, le prix, la couverture et l'effectif des vivres, du bois scié et du poisson, et te donner les séries (CSV) pour que tu voies l'oscillation et l'effet de chaque piste. C'est le lot R10 du plan de reprise.

## Décisions du 21 novembre

1. Les ménages et le privé achètent chez les marchands de matériaux ; l'État par la Société nationale.
2. Négociants : fonction en pause (un négociant doit acheter aux usines, pas aux entrepôts).
3. Capital de départ d'un marchand de dépôt : environ 1 000, d'accord.
4. Prix et effectifs (point 6) : à voir en temps voulu, avec les séries du lot R10.
