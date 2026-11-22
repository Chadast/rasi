# Plan d'allègement des régulateurs (proposition du 22 novembre 2026)

Document de conception : rien n'est changé dans le code. Il décrit, avec `docs/PLAN_CHAINE_PRIX.md`, le lot **R10 « Prix, marges et régulateurs »** du plan de reprise (`docs/PLAN_REPRISE.md`), qui donne l'ordre des parties.

## Décisions de l'auteur (22 novembre 2026)

**Les réponses de l'auteur du 22 novembre (section R10 de `docs/PLAN_REPRISE.md`) priment sur ce document là où ils diffèrent** : notamment pas de prix départ site, pas d'objectif de rentabilité, et un dividende trimestriel faible avec un dividende final élevé au 4e trimestre à la place de la cascade mensuelle.

**Le privé est la base** (décision de l'auteur, 22 novembre 2026 : « Ce n'est pas le public qui est la base, c'est le privé qui est la base. Donc il faut un modèle correct pour le privé. […] le public, à la fin de la journée, je change le système pour venir en État entrepreneur. En deux-deux, c'est fini. Donc on a qu'à travailler les mécaniques du privé. ») Les règles du producteur de R10 (décider sur la marge, embaucher, chômage technique quand la caisse manque, caisse en cascade) se conçoivent d'abord pour les sociétés privées, le modèle de base. Les entreprises publiques sont un cas à part : l'auteur passe vite à la doctrine « État entrepreneur », où il règle lui-même leurs effectifs et leurs agrandissements ; R10 ne se bâtit pas sur leurs avances du Trésor.

**À court de trésorerie, un producteur met des ouvriers au chômage technique au lieu de réduire l'emploi** (« quand ils sont à court de trésorerie, au lieu de réduire l'emploi, ils passent au chômage technique »). Les ouvriers concernés ne sont plus payés, le site garde ses postes, et ils reviennent en premier quand la caisse le permet, comme le chômage technique des ateliers sans intrants (`TECH_IDLE_WEEKS`). Cette règle remplace l'autocontrôle (`selfControlCut`, −10 à −25 % quand l'entreprise vit d'avances) et le « ramené à ce que ses ventes paient » du robinet fermé (`tapCut`) ; la contrainte de caisse de la partie 4 ci-dessous prend cette forme.

## Le constat

Le jeu a des régulateurs automatiques : des règles qui décident à la place du joueur combien d'ouvriers emploie un site, quand une entreprise grandit, où va son argent, comment bouge un prix. Ils ont été ajoutés un par un, chacun pour corriger un problème vu en jouant. Pris un par un, ils sont justes. Ensemble :

1. **Plusieurs règles mesurent la même chose avec des indicateurs différents.** La question est toujours la même : « la demande absorbe-t-elle ce qu'on produit ? ». Le jeu y répond de quatre façons :
   - le stock en semaines de ventes sur 4 semaines (`producerCover`) ;
   - la demande projetée sur 52 semaines, pour les seuls matériaux de construction (`constructionDemand`) ;
   - les avances du Trésor (`selfControlCut`) ;
   - le stock qui s'accumule (`salesOf(g).piling`, `ENTERPRISE.maxStockMonths`).

   Un même site peut recevoir des signaux contraires la même semaine.
2. **Le prix et l'emploi réagissent au même signal, avec les mêmes seuils.** Le prix intérieur bouge hors de 2 à 6 semaines de stock (`DOMESTIC_PRICE`), et les effectifs aussi (`STAFFING`). Quand le stock baisse, le prix monte **et** les sites embauchent au même moment. La production arrive trop tard, le stock gonfle, le prix baisse **et** les sites licencient. C'est l'oscillation prix-effectifs notée dans l'audit de la chaîne commerciale.
3. **La hausse et la baisse ne sont pas symétriques.** On embauche par 10 % du maximum du site, on licencie par 10 % de l'effectif actuel : on monte vite, on descend lentement.
4. **Cinq mécanismes se partagent la caisse d'une entreprise publique** :
   - le dividende mensuel (25 %) ;
   - la distribution exceptionnelle (au-delà de 6 mois de chiffre d'affaires) ;
   - la répartition annuelle (50 % au Trésor, 20 % en réserve, 30 % pour l'expansion) ;
   - le programme d'expansion annuel ;
   - l'agrandissement automatique mensuel.

   Personne, ni le joueur ni nous, ne peut prévoir ce qu'une entreprise fera de 1 000 de bénéfice.
5. **Les cas spéciaux s'empilent sur l'emploi** : famine, autocontrôle, robinet, plancher, mode fixe, ranch, quota de pêche, contremaîtres, chômage technique. Chaque nouveau lot en ajoute un (R2e, R5, R6).

## Inventaire

| Décision | Règles aujourd'hui | Où |
|---|---|---|
| **Effectif d'un site** | couverture du stock 2 à 6 semaines, ±10 % ; demande projetée pour les matériaux ; la famine appelle les fermes ; autocontrôle (−10 à −25 % si avances) ; robinet fermé (ramené à ce que les ventes paient) ; plancher de l'État (au plus 50 %) ; mode fixe ou automatique selon la doctrine ; ranch (1 N par 20 têtes) ; pêcherie bridée ; contremaîtres (R6) ; chômage technique (2 semaines sans intrants) | `staffAdjustMonth`, `selfControlCut`, `tapCut`, `constructionCover`, `foremenMonth` |
| **Croissance d'une entreprise publique** | agrandissement automatique mensuel (marge positive 3 mois, pas d'avance, pas de stock qui s'accumule, couverture de la demande projetée, actifs libres, matériaux, bénéfices gardés) ; programme d'expansion annuel ; doctrine (État, mixte, privée) | `entInvestStatus`, `enterpriseInvest`, `expansionCandidates`, `expansionProgramsWeek` |
| **Argent d'une entreprise publique** | dividende mensuel ; distribution exceptionnelle ; répartition annuelle ; réserve de sécurité (deux définitions : 3 mois de salaires, 3 mois de charges) ; avance du Trésor ; robinet annuel | `exceptionalPayout`, `enterpriseAnnualPayout`, `entSafetyReserve`, `entCapWeek` |
| **Prix intérieur** | couverture 2 à 6 semaines, ±1 % par semaine, plafond à la parité import | `domesticPricesWeek` |
| **Investissement privé** | le plus fort de sept signaux (importations, ateliers, export, demande projetée, pic des contrats, prévision des vivres, demande des marchés) | `privateSignals` |
| **Commerçants** | places payées par la marge, entrée, sortie, parts de marché | `sim_market.js` |
| **Chantiers publics** | plafond des Travaux publics, suspension et reprise « fonds », places | `worksCapWeek`, `resumeHeldProjects` |

Les deux dernières lignes sont claires et ne posent pas de problème : on n'y touche pas.

## Le principe

**Un indicateur par question, un levier par indicateur, une seule fonction qui les calcule.**

- **Une perspective par bien** (`goodOutlook(g)`) : demande attendue par mois, capacité installée, production, stock du pays, couverture. Elle est calculée une fois par semaine et lue partout : emploi, croissance publique, signaux privés, recommandations, objectifs annuels, pages. La demande attendue additionne les ventes lissées, les contrats d'export des mois qui viennent, la demande projetée de la construction (étendue à tous les biens qui en ont une), le manque des ménages (dont la famine) et le besoin des ateliers à leur rythme.
- **Le prix s'occupe du stock, l'emploi s'occupe de la demande.** Le prix garde sa règle de couverture. L'emploi ne regarde plus les seuils du stock : il vise un effectif cible et s'en approche par paliers.
- **Une seule cascade pour l'argent** d'une entreprise, dans un ordre fixe, au lieu de cinq mécanismes.

## Les lots

### R10, partie 1 : mesurer d'abord (aucun changement du jeu)

C'est la première étape de R10, élargie. On fait tourner une partie sans joueur sur 10 ans (et la partie jouée du lot T sur 3 ans), avec un CSV par semaine et par bien :
- prix, stock, couverture, effectif voulu et pourvu, production, ventes ;
- avances et dividendes par entreprise ;
- et pour chaque régulateur, le nombre de fois où il a agi.

Le compte rendu montre l'amplitude et la période des oscillations, et les régulateurs qui ne servent jamais. **Ce relevé sert de référence** : chaque lot suivant refait la même partie et doit faire au moins aussi bien.

### R10, partie 2 : une perspective par bien

`goodOutlook(g)` remplace les morceaux dispersés :
- `producerCover` ;
- `constructionDemand` (son calcul devient une partie de la demande attendue) ;
- `exportDemandMonth` ;
- `foodForecastSignal` ;
- `marketUnmetMonthlyValue` ;
- `installedBalance` / `goodsBalance`.

Les règles existantes lisent la perspective au lieu de leurs propres calculs, **sans changer leurs seuils**. Les écarts de comportement doivent rester petits (comparés à partie 1). Économie › Bilan par bien affiche la perspective telle quelle : ce que voit le joueur est ce que décident les entreprises.

### R10, partie 4 : l'effectif cible

Une seule règle remplace la couverture 2 à 6 semaines, la famine et l'autocontrôle.

Chaque mois, pour un site en mode automatique :
- **cible** = (la part du site dans la demande attendue + (stock visé − stock) ÷ 3 mois) ÷ la production par ouvrier ;
- la cible est bornée par le plancher de l'État et par le maximum du site ;
- l'effectif comble **un quart de l'écart** vers la cible, de la même façon à la hausse et à la baisse, dans la limite des actifs libres.

Conditions :
- **Marge** : on n'embauche que si la marge sur le coût normal est positive (comme aujourd'hui).
- **Caisse** : une entreprise qui vit d'avances a une cible ramenée à ce que ses ventes paient, plus ce que le robinet laisse encore passer. C'est la règle du robinet fermé, appliquée en douceur, et elle remplace l'autocontrôle.
- **Famine** : elle n'est plus un cas spécial. Le manque de vivres des ménages entre dans la demande attendue des vivres, donc dans la cible des fermes.

Ce qu'on garde tel quel : le mode fixe et la doctrine, le plancher, le ranch, le quota de pêche, les contremaîtres, le chômage technique (ce sont des contraintes physiques, pas des régulateurs de marché).

Ce qui disparaît pour le joueur :
- l'alerte « vit d'avances » devient une ligne de la fiche (« effectif ramené à ce que ses ventes paient ») ;
- le journal dit « cible N, effectif X → Y ».

### R10, partie 5 : la cascade de la caisse

Chaque mois, pour chaque entreprise publique (Société nationale et Société de transport comprises), dans cet ordre :
1. rembourser l'avance du Trésor ;
2. garder une réserve de sécurité : **une seule définition**, 3 mois de charges ;
3. verser le dividende : une part du bénéfice du mois, réglable aux Participations publiques ;
4. le reste va au **fonds d'investissement** de l'entreprise, qu'elle dépense selon la doctrine (en mixte, le niveau le moins cher, puis un site neuf ; en État entrepreneur, rien : le fonds remonte au Trésor) ;
5. au-delà d'un plafond (proposé : 6 mois de chiffre d'affaires), le fonds remonte au Trésor.

Cette cascade remplace la distribution exceptionnelle, la répartition annuelle 50/20/30, le programme d'expansion annuel et l'agrandissement automatique mensuel. La page « Répartition annuelle » devient « Caisse des entreprises », avec la cascade du mois et de l'année par entreprise. Le robinet annuel reste la seule limite côté Trésor. Les comptes annuels ne changent pas.

**Décision en croissance** : la seule condition de marché est que la capacité installée soit sous la demande attendue (couverture sous 100 % pour grandir, au-delà de 125 % on s'arrête). Elle remplace la marge sur 3 mois et le stock qui s'accumule. Les conditions physiques restent (actifs libres, matériaux, terre, gisement).

### R10, partie 6 : le prix seul sur le stock

Avec partie 4, l'emploi ne suit plus les seuils du stock. On vérifie sur le relevé de partie 1 que l'oscillation baisse. Si elle reste, deux pistes (une seule sera retenue, au choix de l'auteur) :
- élargir la bande neutre du prix (par exemple 3 à 8 semaines) ;
- ou rendre le pas proportionnel à l'écart, sans palier.

C'est la « piste contre l'oscillation » de R10 : ce lot la remplace.

### R10, partie 7 : les signaux privés

`privateSignals` lit la perspective : l'investisseur voit le manque entre capacité et demande attendue, moins les invendus, les chantiers et les dossiers en attente. Les sept signaux deviennent les composantes de la demande attendue, montrées sur la page « Signaux d'investissement ». On ne garde plus seulement le plus fort.

## Ce que ça retire

| Retiré | Remplacé par |
|---|---|
| `STAFFING.coverLow`, `coverHigh`, `step` | `STAFFING.targetGap` (¼), `stockTargetWeeks`, `stockDrainMonths` |
| `SELF_CONTROL` (3 réglages) | la contrainte de caisse de partie 4 |
| la famine dans `staffAdjustMonth` | le manque de vivres dans la demande attendue |
| `ENTERPRISE.exceptionalMonths`, `exceptionalShare`, `investMonths`, `maxStockMonths`, `reserveMonths` | `ENTERPRISE.reserveMonths` (charges), `fundCapMonths` |
| `ANNUAL_PAYOUT` (6 réglages), programme d'expansion annuel | la cascade de partie 5 |
| `CONSTRUCTION_DEMAND.coverLow` et `coverHigh` réservés aux matériaux | les mêmes seuils pour tous les biens, dans `goodOutlook` |

En tout, une vingtaine de réglages et quatre mécanismes disparaissent. Il en reste environ huit, chacun avec un rôle qu'on peut nommer.

## Ordre et dépendances

L'ordre des parties est celui de R10 dans `docs/PLAN_REPRISE.md`.

À placer avant les nouveaux systèmes de la V3 qui ajouteraient des régulateurs : régime des salaires, entreprises de travaux, réserve stratégique (R8). Chaque lot se compare à partie 1 et monte `VERSION` s'il change l'état sauvegardé (par exemple le fonds d'investissement de partie 5, que la migration remplit avec le budget d'expansion déjà bloqué).

