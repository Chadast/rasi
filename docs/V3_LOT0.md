# Rasi v3 – Lot 0 : état des lieux (novembre 2026)

Rapport sans code, sur la version en ligne après les correctifs d'avant la v3. Il répond aux quatre questions du lot 0 de `docs/V3.md`, puis dit ce que la v3 demande et qui existe déjà, et ce qu'il faut trancher avant le lot 1.

## 1. Recettes des districts

**Aujourd'hui, un district n'a aucune recette.** C'est un nom, un chef et un contour : un bourg officiel (ou la capitale) qui passe 1 000 habitants devient un district et tient le carré de 5 × 5 cases autour de lui (10 km). Pas de budget, pas de dépense, pas d'effet sur le jeu.

Tout l'argent public va au **Trésor** :

| Recette | Règle actuelle |
|---|---|
| Impôt sur les revenus | 10 % (réglable de 0 à 30 %) des salaires et des bénéfices privés, multiplié par la part de la population couverte par l'administration et par l'efficacité des Finances. Le revenu des indépendants n'est pas imposé. |
| Impôt sur les sociétés | 15 % du bénéfice des sociétés privées. |
| Douane | 8 % (réglable de 0 à 20 %), aussi sur les importations de l'État. |
| Droit de sortie | 3 % sur l'huile de palme. |
| Droit de quai | 1 par tonne. |
| Dividendes | Des entreprises publiques (mensuel, et la répartition annuelle de l'excédent). |
| Dotation de la commission | 40 000 par an jusqu'à l'an 5, 30 000 jusqu'à l'an 10, 15 000 jusqu'à l'an 15. |
| Loyer des places de marché | 10 par place et par semaine. Le code le dit « au district », mais il va au Trésor. |

Ce qui ne rapporte rien à personne de public :
- **les lots ne se vendent pas** : les ménages bâtissent leurs places sur les lots gratuitement, ils ne paient que le bois ;
- **le loyer d'habitation** des locataires (contractuels et migrants) va aux fondateurs propriétaires, pas à une collectivité.

Vocabulaire : le chef d'un district s'appelle encore « gouverneur du district » dans la fenêtre de nomination et à l'annuaire. À renommer « chef de district » (règle de la v3).

## 2. Installation des habitants

### Qui arrive, et combien

| Canal | Règle |
|---|---|
| Colons de Bahari | Un navire toutes les 13 semaines : 50 personnes × attractivité (× 1,6 si le passage est subventionné). Un actif pour quatre, 300 d'épargne par actif. |
| Contractuels de Visiwani | Le quota annuel, par quart chaque trimestre, × attractivité (plafond : 10 % de la population). Hommes seuls. |
| Migrants du continent | À pied, seulement s'il existe un poste frontière : 2,5 par semaine × attractivité. 100 d'épargne par actif. |
| Familles des contractuels | Au 2e renouvellement : 3 personnes à charge par contractuel. |

**L'attractivité est une seule note nationale par canal** : (emplois + logement + sécurité + salaire) ÷ 2, chaque terme entre 0 et 1. Emplois : postes vacants moins chômeurs. Logement : places libres moins sans-logis. Sécurité : couverture × (1 − mécontentement). Salaire : salaire offert ÷ salaire du pays d'origine. **Elle décide combien de gens viennent, jamais où ils vont.**

### Où ils s'installent

**Là où ils débarquent, et ils n'en bougent plus.**
- Un navire dépose ses passagers sur la case de son port d'arrivée (la capitale tant qu'il n'y a qu'un port).
- Les migrants restent sur la case du poste frontière.
- Les familles des contractuels arrivent à la capitale.
- **Seul déplacement** : un camp de chantier laissé habité fait partir 30 % de ses ouvriers de la capitale vers le nouveau hameau, une fois. Ensuite, plus rien ne bouge.
- Les départs (fin de contrat, famine) se retirent d'abord de la capitale.

### Emploi

- **Le marché du travail est national.** Un actif logé à la capitale peut tenir un poste à l'autre bout du pays. La seule condition pour un site : que quelqu'un habite à moins d'une case (capitale, bourg, hameau ou camp en service).
- Ordre d'embauche : l'administration, puis les sites, puis le corps des ouvriers. Les résidents passent avant les contractuels.
- Un actif sans poste devient **indépendant** s'il reste des hectares libres (1 ha chacun) dans les cases habitées (capitale, bourgs, hameaux) ; sinon il est **chômeur**.

### Logement

- 450 places au départ. Les ménages bâtissent des places en bois (0,5 t de bois brut et 0,05 t de bois scié) sur leur poste logement, jusqu'à 40 par semaine.
- Où : les cases habitées où l'État est présent (bâtiment public ou couverture) et qui ont encore des lots : **capitale 1 500, bourg 600, ailleurs 150 places**.
- **Les lots de 200 m² existent dans les données (`SPACE`), mais aucun calcul ne s'en sert** : la limite est un nombre de places par case.
- Sans place : habitat précaire, qui pèse sur le mécontentement et l'attractivité.

### Ce que ça donne

La règle est cohérente pour un départ centré sur la capitale, mais **rien n'attire les gens hors de la capitale** : la population d'une case dit où les gens dorment, pas où ils travaillent. Un hameau garde la population qu'il avait à sa naissance. Pour le lot 9, je propose de garder le marché du travail national et la règle des lots, et d'y ajouter ce que demande la consigne : un score d'attrait par case, qui place les arrivants et déplace chaque mois une part des mécontents.

## 3. Prix et salaires

### Ce qui flotte

- **Prix intérieur** de chaque bien produit à Rasi (vivres, poisson, bois, calcaire, briques, charbon de bois…) : chaque semaine, selon la couverture (invendus des producteurs ÷ demande moyenne des 4 dernières semaines). Sous 2 semaines il monte, au-delà de 6 il baisse, d'au plus 1 % par semaine. Plafond : le prix d'importation rendu (prix mondial, fret, douane). Pas de plancher.
- **Marge de chaque commerçant** : tirée entre 10 et 14 %, elle bouge d'un demi-point selon que son stock part vite ou non (entre 3 et 25 %).
- **Parts de marché** des commerçants : places × (prix le plus bas ÷ son prix)^4.
- **Indice des prix** : un panier de référence (vivres, bois brut, biens de consommation, savon) au prix de détail, base 100 en 1860.

### Ce qui est fixe

- Prix mondiaux, fret de chaque route, tarif du charroi (4,2 par charrette et par jour), loyer des places de marché, matériaux d'une place de logement, salaires des pays d'origine.
- Les importations de la Société nationale se vendent au coût rendu plus 5 %.
- Les prix des contrats et des accords d'export sont négociés, puis fixes jusqu'au terme.

### Les salaires

- **Un barème unique fixé par l'État** : N 100, Q 160, T 250, D 400 par mois. Tous les employeurs le paient : administration, entreprises publiques, sociétés privées, commerçants, corps des ouvriers. Les contractuels de Visiwani touchent 120 % (le supplément est payé par l'Intérieur).
- **Une fois par an, le 1er janvier** : les salaires suivent la moitié de la hausse de l'indice des prix de l'année, au plus +5 %, jamais à la baisse.
- **Aucun lien avec le chômage ni avec les postes vacants** : un poste vacant reste vacant, son salaire ne monte pas pour l'attirer.
- Un indépendant a un revenu de référence de 100 par mois, surtout mangé en nature.

Le régime « barème fixé par l'État » du lot 3 est donc exactement le fonctionnement actuel.

## 4. Fondation des ministères et ministère sans siège

### Au départ (1860)

- Institutions : Gouverneur, Conseil, Commission, Institut des statistiques, plus les Chantiers. Le Gouverneur n'a pas de bâtiment.
- Ministères : **Finances et Intérieur, à pleine capacité dès le premier jour**, sans bâtiment. Leurs sièges existent dans les données (« Hôtel des finances », « Préfecture en dur ») mais ne sont plus proposés.
- Les responsables sont tirés au hasard (gouverneur, un ministre par ministère, un directeur par direction) : **aucune nomination, aucun choix fondateur**. La compétence d'un ministre ne règle que le rythme de ses recommandations.

### Les autres ministères

Ils n'existent qu'avec leur siège, bâti comme un chantier ordinaire (briques, bois scié, calcaire, outils).

**Avant leur siège, les grands ministères sont des portefeuilles de leur hôte**, avec toutes leurs pages : Travaux publics, Commerce, Économie, Agriculture, Transports, Participations publiques et Recherche chez les Finances ; Santé et Défense chez l'Intérieur ; Relations extérieures chez le Gouverneur. L'hôte est débordé : efficacité = 1 ÷ (1 + 0,1 × portefeuilles en plus), pour tous ses portefeuilles. Mesuré en début de partie :

| Hôte | Portefeuilles | Efficacité |
|---|---|---|
| Finances | 7 (plus les Finances) | 59 % : l'impôt rentre à 59 % |
| Intérieur | 2 (Santé, Défense) | 83 % |
| Gouverneur | Relations extérieures | 50 % |

**Fonctions bloquées sans siège :**
- Travaux publics : pas plus de 16 N et 3 Q de personnel de chantier, équipes de 8 au lieu de 6.
- Commerce : pas de commande spéciale ; les accords commerciaux attendent aussi les Relations extérieures.
- Économie : ni bilan des ressources, ni coûts de production comparés.
- Recherche : aucun programme (seul l'apprentissage avance).
- Relations extérieures : une mission à la fois, prospection libre seulement.

**Les portefeuilles dépensent dès 1860** : les Travaux publics paient leur corps et leurs techniciens (environ 4 200 par mois au départ), le Commerce et les Participations un Q chacun. Seuls les ministères périphériques (Relations extérieures, Santé, Défense, Recherche) ne dépensent rien avant leur bâtiment.

**Calendrier de la commission** : Travaux publics au mois 3, Commerce 6, Économie 9, Agriculture 12, Relations extérieures 15, Recherche 18 ; puis cadastre en l'an 2, état civil et dispensaire en l'an 3, avant-poste en l'an 5. Le Gouverneur l'affiche en « Missions urgentes » (tampons « Bientôt », « Cette année », « En retard »). Le joueur lance chaque chantier lui-même. **Un retard n'a aucun effet** en dehors du tampon et du compte de la Commission.

## Ce que la v3 demande et qui existe déjà

| Consigne | Déjà en place | Reste à faire |
|---|---|---|
| 2.3 Participations publiques | Ministère et siège ; toutes les entreprises publiques et leurs leviers ; répartition annuelle de l'excédent à 50 % de dividende, 30 % d'expansion, 20 % de réserve (mêmes chiffres). | Vérifier qu'il ne reste rien à l'Économie et au Commerce. |
| 2.2 Annuaire | Le Conseil : une ligne et une fiche par personne. | Quatre groupes, nouvelles langues de noms, quatre ethnies nouvelles (Akoni, Alagbede, Waungwana, Olusho). Aujourd'hui, les noms des Wakulima sont kényans et ceux des Adjedji mêlent yoruba, wolof et zoulou. |
| 4.1 Répartition des achats | Places × (prix le plus bas ÷ prix)^4, dans la limite du stock. k = 4 dans `data.js`. | Rien, sauf à retirer le poids des places. |
| 4.4 Extensions de marché | Extensions de 10 boutiques et de 2 dépôts. | Vérifier qu'elles restent possibles vers 2 000 habitants. |
| 6 Affichage de la recherche | Une échelle par filière, une ligne par amélioration, la prochaine marche en tête. Lignes 1 et 2 en place. | Lignes 3 et 4. |
| 1.4 Journal officiel | Le journal des choix (date, choix, résultat, état du pays, CSV). | Le journal officiel des choix fondateurs. |
| 8 Comptes de la nation | Réserve privée (l'épargne populaire), obligations à 5 ans, crédit de trésorerie plafonné, crédit bilatéral, audit de la monnaie chaque semaine et chaque mois, balance des paiements. | Patrimoine, formation de capital, bilan de l'épargne, règles de prudence, doctrine de la dette, contrôle épargne = investissement + solde extérieur. |
| 9.2 Aarin | La guerre d'Aarin ferme sa route d'un mois à l'autre (15 % de chances). La Commission attend « l'accueil des réfugiés dès 1869 ». | Signaux et réfugiés. |
| Lot 3, barème fixé | Le fonctionnement actuel. | Les deux autres régimes. |

## À trancher avant le lot 1

1. **Le corps des ouvriers avant la fondation des Travaux publics.** Dans l'ordre du tutoriel (Gouverneur, Finances, Intérieur, Travaux publics, une fondation toutes les deux semaines), les Travaux publics sont fondés en semaine 6. Si « aucun ministère ne dépense avant d'être fondé », aucun chantier ne peut commencer avant la semaine 6, pas même ceux des institutions. **Ma proposition** : garder l'ordre, et laisser le corps travailler dès le premier jour au portefeuille des Finances (comme aujourd'hui), payé par elles jusqu'à la fondation des Travaux publics.
2. **Fondation et bâtiment.** Ma lecture : la fondation (nomination et choix fondateurs) ouvre le ministère dans ses bureaux de fortune, à capacité réduite ; son bâtiment achevé le fait passer à pleine capacité. Avant sa fondation, un ministère reste un portefeuille de son hôte, comme aujourd'hui, mais ne dépense rien. Finances et Intérieur perdent leur pleine capacité de départ : ils la retrouvent avec l'Hôtel des finances et la Préfecture en dur. Le Gouverneur reçoit un bâtiment (une résidence).
3. **Capacité réduite.** Je propose 75 % dans les bureaux de fortune, multipliés par l'effet des portefeuilles en plus (l'impôt rentrerait alors à 44 % au départ, contre 59 % aujourd'hui). Le chiffre ira dans `data.js`.
4. **Plus tard, sans bloquer le lot 1** : au lot 3, « embaucher jusqu'à 25 % de leur effectif maximum » se lit comme « jusqu'à 125 % de leur capacité en postes » ; au lot 2, les quatre nouvelles ethnies ne serviraient qu'aux noms des personnalités, sans nouveaux groupes de population.
