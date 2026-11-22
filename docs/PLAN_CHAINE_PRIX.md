# Assainir la chaîne de prix : marge et rentabilité (proposition du 22 novembre 2026)

Document de conception : rien n'est changé dans le code. Il décrit, avec `docs/PLAN_REGULATEURS.md`, le lot **R10 « Prix, marges et régulateurs »** du plan de reprise (`docs/PLAN_REPRISE.md`, qui donne l'ordre des parties), et complète `docs/AUDIT_CHAINE_COMMERCIALE.md` (point 6, oscillation). 

## Décisions de l'auteur (22 novembre 2026)

**Les réponses de l'auteur du 22 novembre (section R10 de `docs/PLAN_REPRISE.md`) priment sur ce document là où ils diffèrent** : notamment pas de prix départ site, pas d'objectif de rentabilité, et un dividende trimestriel faible avec un dividende final élevé au 4e trimestre à la place de la cascade mensuelle.

Rapportées par la session maîtresse ; elles priment sur le reste du document.

0. **Le privé est la base** (décision de l'auteur, 22 novembre 2026 : « Ce n'est pas le public qui est la base, c'est le privé qui est la base. Donc il faut un modèle correct pour le privé. […] le public, à la fin de la journée, je change le système pour venir en État entrepreneur. En deux-deux, c'est fini. Donc on a qu'à travailler les mécaniques du privé. ») Les règles du producteur de R10 (décider sur la marge, embaucher, chômage technique quand la caisse manque, caisse en cascade) se conçoivent d'abord pour les sociétés privées, le modèle de base. Les entreprises publiques sont un cas à part : l'auteur passe vite à la doctrine « État entrepreneur », où il règle lui-même leurs effectifs et leurs agrandissements ; R10 ne se bâtit pas sur leurs avances du Trésor.
1. **La cause des coûts doublés, ce sont les outils.** L'auteur : « le problème pour le bois brut et les vivres qui ont doublé, c'est les outils. C'est rien d'autre […] un gros problème de sourcing d'outils que je résous tout simplement par un niveau d'importation d'outils. Donc c'est pas grave ». En jouant, il importe un stock d'outils dès que le Commerce est fondé, puis prend un contrat régulier une fois les Relations extérieures ouvertes. La partie jouée du lot T ne le fait pas : ses chiffres de coût exagèrent. La question de partie 1 (sous-emploi payé ou transport ?) est donc tranchée, et ce n'est ni l'un ni l'autre. **partie 1 ne se garde que pour voir la chaîne** (la page), pas pour enquêter. Le scénario du lot T doit importer des outils comme l'auteur avant de servir de mesure des coûts.
2. **Principe retenu : les commerçants jouent avec le stock, les producteurs jouent avec leur marge.** L'auteur : « j'aime même l'idée que les retailers jouent avec le stock et que les producteurs jouent avec leur marge ». Le prix suit le stock (partie 6) ; les décisions des producteurs suivent la marge (partie 4).
3. **Règle nouvelle : à court de trésorerie, un producteur met des ouvriers au chômage technique au lieu de réduire l'emploi.** L'auteur : « quand ils sont à court de trésorerie, au lieu de réduire l'emploi, ils passent au chômage technique ». Concrètement :
   - les ouvriers concernés ne sont plus payés, mais le site garde ses postes ;
   - ils reviennent en premier quand la caisse le permet, comme le chômage technique actuel des ateliers sans intrants (`TECH_IDLE_WEEKS`) ;
   - cette règle remplace l'autocontrôle (−10 à −25 % de l'effectif quand l'entreprise vit d'avances, `selfControlCut`) et le « ramené à ce que ses ventes paient » du robinet fermé (`tapCut`) ; voir `docs/PLAN_REGULATEURS.md`.


## Le constat : le jeu pilote par les stocks, presque jamais par la marge

**Comment un prix se forme aujourd'hui** (`domesticPricesWeek`, `marketPrice`, `importParity`) :
- Un bien produit à Rasi a **un seul prix national**, sous le plafond de la parité import : prix mondial, plus le fret, plus la douane, rendu **au port**.
- Le prix ne bouge que selon la **couverture** : invendus des producteurs ÷ demande des 4 dernières semaines. Il monte sous 2 semaines, baisse au-delà de 6, d'au plus 1 % par semaine.
- Le coût de revient n'entre nulle part dans le prix. Depuis le patch 2, il n'y a plus de plancher.

**Où la marge sert aujourd'hui** :
- On n'embauche que si la marge sur le coût normal est positive.
- Une exportation sous accord ne se vend jamais sous le coût de revient.
- Une entreprise publique n'agrandit qu'après 3 mois de marge positive.
- Une société privée fait faillite après 6 mois de pertes.
- Une alerte « bien produit à perte » s'affiche.

En dehors de ces cas, aucune décision ne regarde la marge : ni la quantité produite, ni le prix, ni la survie d'une entreprise publique. Tout passe par le stock.

**Ce que ça donne** (partie jouée du lot T, version du 22 novembre, fin 1862) :

| Bien | Coût de revient réel | Prix du marché | Plafond import | Rang (référentiel de l'auteur) |
|---|---|---|---|---|
| Bois brut | 57,7 | 29,8 | 30 | 1er : normalement rentable |
| Vivres | 255 | 147 | 147 | 1er : normalement rentable |
| Poisson | 1,88 | 1,52 | 2 | 1er : normalement rentable |
| Planches | 67,2 | 56,3 | 58 | 2e : limite rentable |

Les biens de premier rang coûtent **1,2 à 1,9 fois leur prix**, alors que le coût théorique du référentiel (`theoCost`) les met largement sous la parité import. Exemple : la parité du bois brut vaut 266 % de son coût théorique, donc ce coût théorique est d'environ 11, et le coût réel est **5 fois plus élevé**. Les entreprises publiques perdent donc en permanence. Le Trésor leur fait des avances, et les régulateurs (autocontrôle, robinet, planchers) ne font que gérer la conséquence.

## Les causes, dans le code

1. **Un site primaire paie tous ses ouvriers même quand il ne produit rien** (`sim_production.js`, autour de la ligne 482 : `busy = 1` pour tout ce qui n'est pas un atelier ni un ranch). Une exploitation forestière, une ferme, une carrière ou une pêcherie dont le stock est plein, ou qui manque d'outils, continue de payer son effectif entier. Le coût de revient (salaires ÷ production) explose précisément quand les ventes ralentissent. **C'est très probablement la première cause de l'écart avec le coût théorique.** Les ateliers, eux, ne paient que le travail fait.
2. **Le transport intérieur est à la charge du producteur, mais il n'est pas dans le prix.** Le plafond est la parité **au port**. Une ferme au nord paie ses charrettes jusqu'à l'entrepôt (4,2 par charrette et par jour, 0,5 t hors piste), puis vend au prix national. Pour un bien lourd et bon marché (bois brut, calcaire, vivres), une journée de charroi peut coûter autant que le bien. À l'inverse, un bien importé ne coûte pas plus cher au nord qu'au port : la production de l'intérieur n'a pas la protection naturelle que lui donnerait la distance.
3. **Le coût de revient mélange tout.** Il additionne les charges des 8 dernières semaines et les divise par la production (`recentUnitCost`), sans distinguer ce que coûte une tonne de plus (coût variable : intrants, usure, transport, ouvriers qui produisent) de ce qui se paie de toute façon (coût fixe : ouvriers sans travail, entretien, amortissement). On ne peut donc pas répondre aux deux questions d'un producteur : « dois-je produire cette semaine ? » (prix contre coût variable) et « dois-je rester ou grandir ? » (prix contre coût complet).
4. **Seuls les intermédiaires ont une marge réglée** : commerçants 8 %, Société nationale 5 % sur le coût rendu, comptoir 25 %. Le producteur, qui porte tous les risques, n'en a aucune. Il prend le prix.
5. **Le prix et la quantité réagissent au même signal** (couverture de 2 à 6 semaines). C'est l'oscillation décrite dans `PLAN_REGULATEURS.md`.

## Le principe

Une chaîne de prix lisible, de bout en bout, et des décisions prises sur la marge :
- **Le prix dit ce que vaut le bien.** Il suit le stock et la demande sous le plafond de l'import (on le garde).
- **Le producteur décide sur sa marge** : il produit tant que le prix couvre son coût variable, il grandit quand le prix couvre son coût complet, il réduit puis ferme quand ce n'est plus le cas.
- **Le coût d'un bien se lit par étapes** : à la porte du site, au dépôt, au marché ; le transport y a sa ligne.

## Les lots

### R10, partie 1 : voir la chaîne (aucun changement de règle)

Une page « Chaîne de prix » à l'Économie › Production et coûts. Elle peut remplacer la partie « prix réel » de la Structure des coûts (une information, une page).

Pour chaque bien produit, une ligne qui va de l'étranger au ménage :
- prix mondial, fret, douane, parité au port ;
- prix intérieur, transport moyen jusqu'au dépôt ;
- prix départ site (ce que touche vraiment le producteur) ;
- coût variable, coût fixe, coût complet (avec l'amortissement des comptes annuels) ;
- marge variable et marge complète ;
- marges de la Société nationale et du commerçant, prix payé par le ménage.

Un clic sur la ligne montre le même calcul **site par site**. On y voit lesquels gagnent, lesquels perdent, et pourquoi : transport, ouvriers sans travail, outils, intrants.

Les comptes de la semaine (`emptyAccounts`) reçoivent deux champs de plus : `idleWages` (salaires payés sans production) et le transport séparé par trajet.

Le compte rendu de la partie jouée (lot T) reçoit une colonne « marge » par bien et par mois, en rouge sous zéro.

**Il faut faire ce lot d'abord** : il tranche entre les causes 1 et 2 avec des chiffres, avant toute règle.

### R10, partie 3 (à décider) : ne payer que le travail fait, partout

Un site primaire qui ne peut pas produire (stock du site plein, aucune charrette pour le vider) fait comme un atelier : au bout d'une semaine, les ouvriers sans travail **rentrent chez eux** (chômage technique, comme `TECH_IDLE_WEEKS` pour les ateliers sans intrants) et ne sont plus payés. Ils reviennent quand le site peut de nouveau produire, s'ils sont disponibles.

Pas de changement pour les causes passagères qui ralentissent sans arrêter (outils usés, famine, fièvre) : on paie, et le coût normal (`normalUnitCost`) les met déjà de côté.

C'est la règle des ateliers étendue aux autres sites. Elle ne crée aucun réglage nouveau.

### R10, partie 3 : le coût en deux parts

Chaque producteur tient sur 8 semaines :
- son **coût variable unitaire** : intrants, usure, transport, salaires des ouvriers qui ont produit ;
- son **coût complet unitaire** : en plus, les salaires sans production, l'entretien et l'amortissement (20 ans pour un site, comme les comptes annuels).

`recentUnitCost` devient le coût complet ; `normalUnitCost` reste le coût complet sans les causes passagères. Ce que le joueur lit ne change pas de nom, il gagne une colonne.

### R10, partie 4 : décider sur la marge

C'est cette partie qui fait entrer la rentabilité dans le jeu ; elle comprend l'effectif cible décrit dans `PLAN_REGULATEURS.md`.

- **Produire ou pas** (court terme, chaque semaine) : si le prix départ site est sous le **coût variable**, le site produit au minimum (son plancher, ou zéro en privé) et garde ses ouvriers inscrits sans les payer, comme en partie 3. Un producteur ne vend jamais à perte sur ce qu'il lui en coûte de produire une tonne de plus. Ce n'est pas un plancher de prix : le prix continue de baisser si le stock reste. La production s'arrête, et c'est l'arrêt de la production qui fait remonter le prix.
- **Combien d'ouvriers** (chaque mois) : l'effectif cible de partie 4, mais un ouvrier de plus n'est embauché que s'il **rapporte plus qu'il ne coûte** : sa production × (prix départ site − coût variable hors salaire) > son salaire. C'est le calcul des contremaîtres du lot R6 (`foremenWanted`), appliqué à tous les ouvriers. Le stock n'est plus qu'une limite physique (stock du site plein), plus un signal d'embauche.
- **Grandir ou pas** (au moment d'investir) : on agrandit si la marge **complète** attendue rembourse le chantier dans un délai donné (proposé : 5 ans), et si la capacité installée est sous la demande attendue (partie 5). Ce test remplace « 3 mois de marge positive » et « le stock s'accumule ».
- **Rester ou fermer** : une société privée ferme après 6 mois de marge complète négative (comme aujourd'hui). Une entreprise publique dans ce cas ne ferme pas seule : un **dossier** des Participations publiques propose de subventionner le site (une ligne au budget, visible), de le réduire, ou de le fermer. La perte devient un choix du joueur, et non plus une avance automatique que les régulateurs (autocontrôle, robinet) viennent corriger après coup.

### R10, partie 4 : le transport dans le prix

Deux options. **Recommandation : l'option A d'abord**, l'option B seulement si partie 1 montre que la distance reste la cause principale après partie 3.

- **A (léger)** : le **prix départ site** = prix national − transport jusqu'au dépôt qui prend la production. Le producteur le voit et décide sur lui (partie 4). Le prix national ne change pas. On ne change rien au calcul, seulement à ce que le producteur regarde pour décider : aujourd'hui il paie déjà ce transport, mais sans en tenir compte.
- **B (plus lourd)** : un **plafond import rendu au marché** (parité au port + charroi du port jusqu'au marché qui achète), donc un prix plus haut à l'intérieur qu'au port pour un bien qui s'importe. Une production de l'intérieur y gagne une protection naturelle. Il faut alors un prix par marché (capitale, bourgs), donc une demande et une couverture par marché, ce qui touche le lot R2b (commerçants qui achètent aux entrepôts).

### R10, partie 5 : la marge du producteur dans la chaîne

Quand la Société nationale revend (coût rendu + 5 %) et que le commerçant revend (+ 8 %), le producteur local vend, lui, au prix intérieur. Il faut vérifier, sur la page de partie 1, que la chaîne ne fait pas payer au ménage un bien local plus cher que le même bien importé. Si c'est le cas, on corrige la marge de l'intermédiaire, jamais celle du producteur.

Un **objectif de rentabilité** par entreprise publique, réglé aux Participations publiques (proposé : marge complète d'au moins 5 % du chiffre d'affaires), et la page dit lesquelles l'atteignent. C'est l'indicateur que le joueur suit, au lieu des avances.

## Lien avec le référentiel de l'auteur

Le référentiel du 21 novembre 2026 dit : un bien de premier rang est normalement rentable, un bien de deuxième rang limite rentable, et au-delà c'est la recherche qui les débloque. Après partie 3 et partie 3, le compte rendu du lot T doit le vérifier chaque année :
- **marge complète des biens de premier rang positive** sur un site bien placé ;
- **marge des biens de deuxième rang autour de zéro** ;
- **fer, outils et savon en perte** jusqu'à la recherche.

Si un bien de premier rang reste en perte, la page de partie 1 dit pourquoi (transport, outils, sous-emploi), et on corrige la cause, pas le prix.

