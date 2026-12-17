# Rasi V4 : fiches de décision par type de bâtiment

Dec 10, 2026 · @kpiki ninkada harey charles

## Synthèse

- Ces fiches couvrent la 3e chose à faire pour finir le volet flux : donner à chaque type de bâtiment un plan d'affaires et des règles pour l'exécuter. C'est de la conception, aucun code n'a été changé.
- Elles partent de ta nomenclature du 8 décembre : 9 catégories cumulables et 3 horizons de crédit. Un bâtiment est la somme de ses catégories, et chaque catégorie apporte ses propres règles d'achat, de stock, de vente, de trésorerie et de crédit.
- Le code (version 20261351 du 8 décembre) a déjà une bonne partie des briques : embauche « un ouvrier doit rapporter son salaire », arrêt quand le prix ne couvre plus le coût variable, sursis et défense du privé, ranch qui vend ses bêtes quand il manque d'argent. Ce qui manque, c'est que ces règles dépendent du type de bâtiment : aujourd'hui presque tout est réglé pareil pour tous.
- Trois écarts ressortent. Le plafond de vente à la parité d'import empêche une forge locale chère d'exister, alors qu'un site sans outils perd la moitié de sa production. L'huilerie du code n'est pas outil-intensive : les noix font environ 95 % de son coût. Le lait du ranch ne paie pas la ration de ses bêtes aux prix de référence, donc sa caisse vient seulement des bêtes vendues.
- Les chiffres proposés dans les fiches sont des options. La décision t'appartient.

## Décisions du 10 décembre

- **Parité d'import :** la règle qui empêche un vendeur de dépasser la parité d'import est supprimée. Le plafond vient de la concurrence des importations.
- **Modernisation :** c'est un chantier interne au site, doté d'outils. Le site réserve ces outils à la bourse avant de démarrer et les achète petit à petit sur 8 semaines. Les autres intrants s'achètent normalement.
- **Ranch :** le lait doit couvrir au moins la ration des bêtes.
- **Poisson et viande :** flux très tendu, donc périssables.
- **Demande de construction :** les parts se recalent chaque année sur les 5 années précédentes (1860-1864, puis 1861-1865, puis 1862-1866), au lieu d'un recalage par blocs de 5 ans (1860-1864, puis 1865-1869).
- **Crédit :** y compris la ligne du privé, il relève de la mise à jour finance.
- **Saisons :** pas pour l'instant.
- **Bâtiments qui changent avec les améliorations :** la catégorie se calcule chaque mois à partir des coûts réels du site, au lieu d'être fixée par type. Seuils en section 6 ; intrants techniques à 25 % en entrée et 20 % en sortie.

## Comment lire les fiches

- **Catégorie = trait cumulable.** Une ferme avec charrue est à la fois « exclusive de travail », « intrants techniques » (bœufs, outils) et « vendeuse à flux tendu ».
- Chaque fiche répond aux mêmes questions, dans le même ordre : ce qu'il achète, ce qu'il stocke, ce qu'il vend, sa trésorerie, ses risques, puis ses règles de décision.
- **✅** existe dans le code, **➖** manque, **⚠** le code fait autrement que la fiche.
- Les chiffres d'exemple sont calculés avec les constantes du code aux prix de référence (prix d'import), pas aux prix d'une partie. Les vrais coûts unitaires viendront de la tâche sur l'économie unitaire des produits.

## 1. Les 16 bâtiments du code dans les catégories

| Bâtiment | Catégories | Remarque |
| --- | --- | --- |
| Exploitation forestière | Exclusif de travail ; vendeur à flux tendu | Tampon de site 3 mois ; débardage par bœufs en recherche |
| Carrière de calcaire | Exclusif de travail ; vendeur occasionnel (chantiers) | Tampon de site 3 mois |
| Carrière d'argile | Exclusif de travail ; vendeur à flux tendu (briqueteries) | Tampon de site 3 mois |
| Mine de fer | Exclusif de travail ; vendeur à flux tendu (bas fourneaux) | Tampon de site 3 mois |
| Ferme vivrière | Exclusif de travail ; intrants techniques (charrue, bœufs) ; vendeur à flux tendu | Produit non périssable, prix instable |
| Pêcherie | Exclusif de travail ; vendeur à flux tendu | ⚠ poisson non périssable dans le code ; décidé : périssable |
| Palmeraie | Exclusif de travail ; flux très tendu périssable (noix) | Vend surtout à l'huilerie |
| Charbonnerie | Gros utilisateur de MP (6 t de bois par t) ; vendeur à flux tendu |  |
| Fosse de sciage | Gros utilisateur de MP ; vendeur occasionnel (chantiers) |  |
| Bas fourneau | Gros utilisateur de MP (minerai, charbon) ; producteur à flux tendu |  |
| Forge | Gros utilisateur de MP (fer, charbon) ; vendeur à flux tendu | Fournit les outils de tout le monde |
| Briqueterie | Gros utilisateur de MP ; vendeur occasionnel (chantiers) |  |
| Savonnerie | Gros utilisateur de MP (huile, bois, charbon) ; vendeur à flux tendu (ménages) |  |
| Huilerie | Gros utilisateur de MP ; flux très tendu périssable (en entrée) ; producteur à flux tendu | ⚠ pas outil-intensive dans le code ; le devient en se modernisant (section 6) |
| Ranch | Producteur différencié (bœufs) ; flux très tendu périssable (lait) ; vendeur occasionnel (bêtes) | Obligation spéciale au lieu du prêt classique |
| Abattoir | Gros utilisateur de MP (bêtes) ; producteur à flux tendu | ⚠ viande non périssable dans le code ; décidé : périssable |

Hors bâtiments de production, les **gestionnaires de stock et de flux** sont la Société nationale, les centrales (achat public, export, ville), la réserve stratégique, les commerçants et les entrepôts.

## 2. Les fiches par catégorie

### 2.1 Utilisateurs exclusifs de travail

- **Qui :** forêt, carrières, mine, ferme, pêcherie, palmeraie.
- **Achète :** du travail, et des outils d'usure (0,05 caisse par ouvrier et par mois).
- **Stocke :** aucun intrant ; sa production attend sur le site (tampon de 3 mois pour forêt, carrières et mine).
- **Vend :** un bien brut, au fil de la production.
- **Trésorerie :** la paie est presque tout le coût. Le besoin est de quelques mois de salaires.
- **Risques :** le prix de vente (il ne maîtrise que son effectif) ; l'invendu qui s'accumule.
- **Exemple, ferme de 8 N :** 6,7 sacs par mois, soit 895 au prix de référence, pour 800 de salaires et 10 d'outils. Marge d'environ 9 % avant charroi et prêt ; les outils font 1 % des coûts.

**Règles de décision**

- Embaucher si un ouvrier de plus rapporte plus que son salaire, prix du marché moins coûts hors salaire. ✅ `workerPays`
- Viser un stock de 4 semaines de ventes ; combler l'écart en 3 mois. ✅ `STAFFING`
- Réduire l'effectif au-delà de 6 semaines de couverture. ✅
- S'arrêter au plancher quand le prix ne couvre plus le coût variable, puis tester tous les 8 semaines. ✅ `MARGIN_IDLE`
- Prix demandé : baisser plus vite quand le stock dépasse 4 semaines. ✅ `BOURSE.stockCoverWeeks`
- Crédit : court terme seulement, pour la paie d'un creux de ventes. ➖ le privé n'a pas de ligne court terme
- S'agrandir : seulement si la marge rembourse le chantier en 5 ans et si la demande est servie à moins de 100 %. ✅ `growthPaysBack`
- Saison des pluies pour la ferme et la palmeraie : écartée pour l'instant (10 décembre).

### 2.2 Gros utilisateurs de matières premières

- **Qui :** charbonnerie, fosse de sciage, bas fourneau, forge, briqueterie, savonnerie, huilerie, abattoir.
- **Achète :** une matière première qui fait plus de la moitié de son coût.
- **Stocke :** un stock d'intrants, qui est du capital immobilisé.
- **Vend :** un bien transformé, avec une marge mince sur le prix de la matière.
- **Trésorerie :** le stock d'intrants coûte bien plus que la paie. Exemple, huilerie à une équipe : 20 t de noix par mois, soit 4 441, pour 200 de salaires.
- **Risques :** la hausse du prix de la matière ; la rupture d'approvisionnement ; la péremption pour l'huilerie.

**Règles de décision**

- Prix maximal d'achat = (prix de vente − autres coûts par unité) ÷ quantité d'intrant par unité. ✅ pour le privé (`bidBound`) ; ⚠ une entreprise publique paie jusqu'à 2 fois le prix, sans regarder sa marge
- Stock d'intrants visé : délai d'approvisionnement + une marge de sécurité. ✅ en semaines fixes (`workshopInputNeed`) ; ➖ la marge ne dépend pas de la fiabilité mesurée des fournisseurs
- Option : marge de sécurité = 1 semaine par livraison en retard sur les 4 dernières, au plus 4 semaines.
- Produire au minimum quand le prix ne couvre plus la matière. ✅ `MARGIN_IDLE`
- Crédit : moyen terme pour constituer le stock d'intrants. ➖
- Option : un contrat long (3 à 6 mois) avec un fournisseur, au lieu d'un mois renouvelé. ➖ `BOURSE.commitMonths` vaut 1 pour tous

### 2.3 Utilisateurs d'intrants techniques

- **Qui :** tous les sites pour les outils d'usure ; surtout ceux qui ont adopté une recherche avec équipement (charrue et bœufs de la ferme, débardage par bœufs, pressoirs de l'huilerie).
- **Achète :** outils, bœufs, vivres des bœufs. Peu en valeur, mais sans eux la production chute.
- **Stocke :** une réserve de sécurité.
- **Trésorerie :** faible. Les outils font 1 à 3 % des coûts au départ, comme tu l'as observé.
- **Risques :** la rupture. Sans outils, un site produit à 50 % (`ENTERPRISE.noToolsOutput`). La ferme de 8 N perd alors environ 450 par mois pour 10 d'outils manquants.

**Règles de décision**

- Prix maximal d'achat = ce que coûte la rupture, pas le prix du marché. Une ferme a intérêt à payer ses outils plusieurs fois leur prix plutôt que d'en manquer. ⚠ le code borne à 2 fois le prix pour le privé, et les vendeurs ne peuvent pas dépasser la parité d'import
- Réserve visée : 4 semaines d'usure. ✅ `toolBufferWeeks` ; ➖ elle ne grandit pas quand une vague de modernisations s'annonce (ton stock de 5 000 outils vidé en une semaine)
- Décidé le 10 décembre : la modernisation est un chantier interne au site, doté d'outils. Le site réserve ces outils à la bourse avant de démarrer et les achète petit à petit sur 8 semaines ; les autres intrants s'achètent normalement.
- Moderniser si le gain de 12 mois dépasse le coût du chantier et que la caisse le paie. ✅ pour le privé
- Crédit : court terme, pour une défaillance urgente de la supply (ta règle).
- **Parité d'import :** décidé le 10 décembre, la règle qui plafonne les vendeurs à la parité d'import est supprimée. Le plafond vient alors de la concurrence des importations. Ceux pour qui l'outil pèse peu dans les coûts peuvent acheter local par fiabilité.

### 2.4 Producteurs à flux tendu

Ma lecture : un site dont la production dépend d'un approvisionnement continu, avec peu de stock d'intrants (à confirmer, voir les questions à la fin).

- **Qui :** huilerie, abattoir, bas fourneau.
- **Achète :** en continu, chaque semaine.
- **Stocke :** le minimum d'intrants ; un arrêt de livraison arrête la production.
- **Risques :** un fournisseur qui manque une semaine ; la rupture se voit tout de suite.

**Règles de décision**

- Contrats avec plusieurs fournisseurs, pas un seul. ➖
- Si un contrat est en retard, chercher un second fournisseur la même semaine en montant son prix. ✅ en partie : le prix monte de 1 % par semaine mal servie
- Option : monter le prix de 5 % par semaine quand la production est arrêtée, pas 1 %.
- Crédit : court terme, pour payer un fournisseur plus cher pendant une rupture.

### 2.5 Producteurs différenciés (type bœufs)

- **Qui :** le ranch. Plus tard sans doute la forêt replantée et les plantations.
- **Achète :** vivres (la ration), soigneurs, et le cheptel de départ.
- **Stocke :** le troupeau, qui est son actif.
- **Vend :** du lait en continu et des bêtes de temps en temps.
- **Trésorerie :** longue à revenir. Au départ, 30 têtes importées puis 30 % de croît par an jusqu'au pré.
- **Exemple, par tête et par mois au prix de référence :** lait 12,6 ; ration 13,4 ; soigneur 5 ; croît 9,5 en valeur. ⚠ Le lait ne paie pas la ration : la caisse vient seulement des bêtes vendues.
- **Risques :** la ration chère (elle suit le prix des vivres, ta décision du 7 décembre) ; vendre trop de bêtes et casser le troupeau.

**Règles de décision**

- Vendre tout ce qui dépasse la capacité du pré. ✅
- Sous le pré, vendre le croît au-delà de 15 % par an seulement si la caisse manque. ✅ `ranchNeedsCash`
- Embaucher un soigneur pour 20 têtes, borné par la part du lait vendue. ✅
- Crédit : long terme, avec un an de grâce. ✅ obligation spéciale du ranch (1 an de grâce, 2 ans d'intérêts seuls à 8 %, puis 5 ans classiques)
- Option : un prix de vente des bêtes fixé par leur valeur d'actif (croît futur), pas au prix du jour, pour ne pas brader le troupeau.
- Décidé le 10 décembre : régler le lait ou la ration pour que le lait couvre au moins la ration.

### 2.6 Vendeurs à flux tendu

- **Qui :** ferme (vivres), pêcherie, forêt, forge, savonnerie, charbonnerie.
- **Vend :** chaque semaine, à des acheteurs réguliers (ménages, ateliers).
- **Stocke :** peu de produit fini ; un gros stock fait baisser son prix.
- **Risques :** le prix instable (vivres) ; un acheteur qui disparaît.

**Règles de décision**

- Garder 2 à 6 semaines de ventes en stock. ✅ `STAFFING`
- Prix : +1 % si toute l'offre est prise, −1 % si moins de la moitié, plus vite si le stock dépasse 4 semaines. ✅
- En difficulté, vendre jusqu'à 85 % du coût variable. ✅ privé (`fireSaleFloor`) ; ➖ public
- Option : préférer un contrat de 3 mois à un prix un peu plus bas, pour lisser les vivres.

### 2.7 Flux très tendu périssable

- **Qui :** palmeraie (noix), ranch (lait), pêcherie (poisson) et abattoir (viande), décidés le 10 décembre ; huilerie en entrée.
- **Stocke :** une semaine au plus ; ce qui reste est perdu.
- **Risques :** tout invendu est perdu ; l'acheteur a le pouvoir de négociation.

**Règles de décision**

- Vendre d'abord, à tout prix au-dessus du coût variable. ✅ le prix baisse jusqu'à 10 % par semaine
- L'acheteur ne garde qu'une semaine d'intrant périssable. ✅ `workshopInputNeed`
- Option : lier palmeraie et huilerie par un contrat d'enlèvement (l'huilerie prend toute la récolte à un prix fixé pour 6 mois).
- Crédit : court terme seulement.
- ⚠ Le poisson et la viande ne sont pas périssables dans le code, seuls le lait et les noix le sont. Décidé le 10 décembre : le poisson et la viande deviennent périssables.

### 2.8 Occasionnels

- **Qui achète :** chantiers, modernisations, renouvellement des bœufs, cheptel de départ, achats publics.
- **Qui vend :** carrières, fosses de sciage et briqueteries pour les chantiers ; ranch pour les bêtes.
- **Risques :** une demande par à-coups ; un vendeur qui produit pour une demande qui ne revient pas.

**Règles de décision**

- Un chantier ouvre à son prix maximal (1,5 fois la parité d'import rendue). ✅
- Les vendeurs lisent la demande de l'année à venir, projetée depuis le PIB, pas les ventes de la semaine. ✅ `CONSTRUCTION_DEMAND` ; ⚠ ses parts sont recalées par blocs de 5 ans (1865, 1870…). Décidé le 10 décembre : les recaler chaque année sur les 5 années précédentes.
- Option : un vendeur occasionnel garde un stock plus long (8 semaines) sans baisser son prix, puisqu'il vend par lots.

### 2.9 Gestionnaires de stock et de flux

- **Qui :** Société nationale, centrales d'achat public, d'export et de ville, réserve stratégique, commerçants, entrepôts.
- **Rôle :** porter le stock pour que les producteurs n'aient pas à le faire.
- **Trésorerie :** le stock entier ; c'est la catégorie qui a le plus besoin de crédit.

**Règles de décision**

- Stock visé = prévision × (délai mesuré + 1 mois). ✅ Société (`SPREAD.fluxCoverMonths`)
- Centrale de ville : un mois des ventes des commerçants ; centrale d'export : deux semaines. ✅
- Importer quand l'offre locale manque de plus de 20 % (10 % pour les vivres) pendant 8 semaines. ✅
- ⚠ Les centrales ne gardent aucun capital (`keepMonths` 0) : le Trésor porte tout leur stock.
- Crédit : court terme pour le stock courant, moyen terme pour un stock de précaution.

## 3. Le crédit par horizon

| Horizon | Ce qu'il finance (tes mots) | Qui y a droit | Dans le code |
| --- | --- | --- | --- |
| Court terme | Défaillances urgentes de la supply, intrants techniques | Rentable mais à court de liquide | ➖ rien pour le privé ; robinet d'exploitation pour le public |
| Moyen terme | Matières premières, adaptation techno | Gros utilisateurs de MP ; modernisation | ➖ la modernisation privée se paie sur la caisse |
| Long terme | Nouveaux niveaux, production différenciée, réorientation du capital | Agrandissement, ranch | ✅ prêt de démarrage et d'agrandissement (36 mois à 6 %) ; obligation du ranch |

**Règles proposées**

- Diagnostic avant tout prêt : crise de trésorerie (rentable) ou crise de rentabilité (perte par unité). On prête à la première, pas à la seconde.
- Court terme : 3 mois au plus, montant d'un mois de coûts.
- Moyen terme : 12 à 24 mois, gagé sur le stock ou l'équipement.
- Long terme : le site doit rembourser en 5 ans à ce taux, avec 10 % de marge. ✅ filtre d'entrée déjà en place à 10 %

## 4. Ce qui manque le plus dans le code

1. **Les règles ne dépendent pas de la catégorie.** Réserve d'outils, durée des contrats, stock visé et prix maximal sont les mêmes pour tous les types.
2. **La parité d'import est un plafond dur pour les vendeurs** (`askBounds`), alors que les acheteurs privés acceptent 2 fois le prix pour les outils. Une forge locale chère ne peut pas vendre.
3. **Pas de crédit court ni moyen terme pour le privé.** Une société a un seul prêt, celui du démarrage.
4. **L'huilerie n'a rien d'outil-intensif dans le code.** Son coût, ce sont les noix.
5. **Le ranch n'a pas d'encaisse par le lait** aux prix de référence.
6. **Poisson et viande ne sont pas périssables. Décidé le 10 décembre : ils le deviennent.**

## 5. Questions à trancher

1. **Producteur à flux tendu et vendeur à flux tendu :** ton message du 8 décembre donne les deux noms sans les définir. Ma lecture des sections 2.4 et 2.6 attend ta confirmation.
2. **L'huilerie outil-intensive :** réglée le 10 décembre, elle le devient en se modernisant. D'où les catégories calculées de la section 6.
3. **Le lait du ranch :** réglée le 10 décembre, il doit couvrir au moins la ration.
4. **Poisson et viande :** réglée le 10 décembre, les deux deviennent périssables.
5. **Seuils des catégories calculées :** arrêtés le 10 décembre, avec les intrants techniques à 25 % en entrée et 20 % en sortie.

## 6. Catégories calculées : procédure et seuils proposés

Un site prend ou perd une catégorie selon ce que coûte réellement son mois, pas selon son type. Une huilerie ou une ferme qui se modernise change donc de règles toute seule. Seuils arrêtés le 10 décembre. Pour les intrants techniques, le seuil est haut parce qu'une variation de 5 à 10 % de leur prix doit peser sur la marge.

**Procédure, chaque mois et pour chaque site**

1. Ranger le coût du mois en quatre parts : salaires ; matières premières ; intrants techniques (usure des outils, renouvellement des bœufs, vivres des bœufs) ; le reste.
2. Compter chaque part au prix de la bourse, même ce que le site produit lui-même (la ferme qui nourrit ses bœufs avec sa récolte).
3. Faire la moyenne des 3 derniers mois, pour qu'un mois creux ne change rien.
4. Donner la catégorie quand sa part atteint le seuil d'entrée ; la retirer seulement quand elle passe sous le seuil de sortie. L'écart entre les deux évite qu'un site change de règles d'un mois à l'autre.
5. Les catégories liées aux biens ne se calculent pas sur les coûts : un site qui achète ou vend un bien périssable est en flux très tendu dès son premier achat ou sa première vente.
6. Inscrire chaque changement de catégorie au journal du site.

| Catégorie | Mesure | Entrée | Sortie |
| --- | --- | --- | --- |
| Exclusif de travail | salaires ÷ coût du mois | 60 % | sous 50 % |
| Gros utilisateur de MP | matières premières ÷ coût du mois | 50 % | sous 40 % |
| Intrants techniques | intrants techniques ÷ coût du mois | 25 % | sous 20 % |
| Producteur différencié | valeur de l'actif vivant (troupeau) ÷ coût du mois | 12 mois | sous 8 mois |
| Vendeur occasionnel | part des ventes qui va aux chantiers | 50 % | sous 40 % |
| Flux très tendu périssable | achète ou vend un bien périssable (noix, lait, poisson, viande) | dès le premier | quand il n'en touche plus |
| Producteur et vendeur à flux tendu | en attente de ta définition |  |  |

**Ce que donnent ces seuils, aux prix de référence**

- **Ferme de 8 N au départ :** salaires environ 99 % du coût, outils 1 %. Elle est exclusive de travail, pas intrants techniques, comme tu l'observais (2 à 3 %).
- **Ferme de 8 N avec la charrue** (30 caisses d'outils et 6 bœufs) : environ 6 d'usure d'outils, 24 de renouvellement des bœufs et 161 de vivres des bœufs par mois. Les intrants techniques font alors près de 19 % du coût : elle reste juste sous le seuil de 25 %.
- **Huilerie au départ :** noix environ 95 % du coût. Gros utilisateur de MP, pas intrants techniques.
- **Huilerie au bout de son arbre de recherche :** environ 2 000 caisses d'équipement par niveau, dont 200 usées par an (environ 417 par mois au prix de 25). Elle passe en intrants techniques si ce montant dépasse 25 % de son coût du mois ; le chiffre exact viendra de l'économie unitaire.

## Sources

- Ta nomenclature et le crédit par horizon : discussion « Logique commerciale du repo Rasi », 8 décembre 2026.
- Le code : dépôt Chadast/rasi, version 20261351 du 8 décembre (data\_production.js, data\_bourse.js, sim\_bourse.js, sim\_private.js, sim\_labor.js, sim\_research.js, sim\_production.js, sim\_enterprises.js).
