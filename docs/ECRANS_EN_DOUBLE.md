# Écrans en double – inventaire (avant les patchs d’interface de la v3)

Document de conception : rien n’est changé dans le code. Chaque proposition est à valider par l’auteur avant d’être faite, surtout quand elle contredit une règle de `CLAUDE.md` (signalé « À trancher »).

## Décisions de l’auteur (14 novembre 2026)

| Groupe | Décision |
|---|---|
| 1. Pages génériques | Élaguer, sans réserve : « Budget du ministère » revient dans le Résumé, « Fonctionnement » reste seulement aux Finances, « Veille technologique » disparaît des ministères sans filière. |
| 2. Listes de chantiers | Comme proposé : une seule liste, Chantiers › Projets, qui reçoit la file des Travaux publics (rang, raison de l’attente, places, flèches). |
| 3. Entreprises publiques | Comme proposé : tout aux Participations publiques, politique du capital et répartition annuelle comprises. |
| 4. Tableaux par bien | Comme proposé : une page « Bilan par bien » à l’Économie. Reste ouvert : est-elle bloquée sans le siège de l’Économie ? |
| 5. Marché du travail | **Pas à l’Intérieur : à l’Économie**, et beaucoup plus détaillé. L’emploi s’y lit par qualification, par secteur et par employeur (fonction publique, entreprises publiques, conglomérats, PME, indépendants). L’Économie écrit les recommandations sur l’emploi ; le corps des ouvriers compte parmi les entreprises publiques, les commerçants parmi les PME. Voir le groupe 5. |

**Économie, Industrie et Mines (décidé)** : l’Économie devient le ministère des chiffres et absorbe l’Institut des statistiques, qui devient son siège ; l’Industrie et les Mines, aujourd’hui ses directions, deviennent deux ministères. Voir la dernière section du document.

Les groupes 6 à 15 attendent encore une décision. Quand ces changements seront faits, `CLAUDE.md` sera mis à jour aux endroits qu’ils contredisent (quatre onglets par bureau, Veille technologique dans chaque ministère, file des chantiers aux Travaux publics, politique du capital aux Finances, marché du travail à l’Intérieur et aux Chantiers, Institut des statistiques parmi les institutions, directions et choix fondateurs de l’Économie).

## Ce qu’on appelle un doublon

Une page ou une section qui montre la même information qu’une autre, dans le même bureau ou ailleurs (autre ministère, institution, Chantiers). Trois formes :

- **copie exacte** : la même fonction de rendu appelée à deux endroits (ex. `laborMarketHtml`, `workforceTable`, `contractCard`) ;
- **copie filtrée** : la même liste réduite à un ministère ou une direction (ex. « Chantiers portés », « Statistiques » des directions) ;
- **recoupement** : deux tableaux différents dont la moitié des colonnes disent la même chose (ex. « Marchandises » et « Politique commerciale »).

## Comment on a compté

- Les pages sont comptées après le découpage automatique (`splitPage` : une page par section, indicateurs et dossiers forment le « Résumé »), tels que le joueur voit les onglets.
- Carte des pages : `SECRETARIATS`, `directionPages`, `dirPages`, `splitPage`, `SEC_FN`, `PART_NAMES` (dans `ui.js`), plus les sections tirées d’un autre bureau (`'commerce:Ports'`, `'finance:Indice des prix'`, `'economy:Prix du marché (au port)'`, `'construction:Journal des chantiers'`), les institutions (Gouverneur, Conseil, Commission, Institut), les Chantiers et les vues de résumé (`*Summary`).
- Quand tous les ministères existent, les douze ministères font **environ 180 pages**, les institutions et les Chantiers environ 35 : **à peu près 215 pages**.
- **Au début de la partie, c’est pire.** Les ministères sans siège sont des portefeuilles de leur hôte, avec toutes leurs pages. Les trois premiers mois, le classeur des Finances porte Finances, Commerce, Transports, Économie, Participations publiques, Agriculture et Recherche : **environ 120 pages dans un seul classeur**. Les comptes des entreprises publiques y figurent alors six fois, « Budget du ministère » sept fois, « Veille technologique » trois fois (texte identique).

## Classement

Critère : nombre de pages en trop (copies au-delà de celle qu’on garde), pondéré par la taille des tableaux et par les réglages en double (un même curseur ou un même bouton à deux endroits, source de confusion).

| Rang | Groupe | Copies | Pages en trop (environ) | Page qui garde l’information |
|---|---|---|---|---|
| 1 | Pages génériques de chaque ministère (Budget du ministère, Veille technologique, Fonctionnement) | 27 | 26 | Le Résumé du ministère ; Finances › Budget › Fonctionnement |
| 2 | Listes de chantiers | 20 | 17 | Chantiers › Projets (avec la file) |
| 3 | Entreprises publiques (comptes, politique du capital, friches, sociétés nationales) | 12 pages, 5 bureaux, 3 réglages | 7 | Participations publiques |
| 4 | Tableaux par bien (stocks, production, importations, ventes) | 13 | 9 | Économie › Bilan par bien (nouveau, fusion) |
| 5 | Marché du travail et main-d’œuvre | 7 | 5 | Économie › Emploi (nouvelle direction, détaillée) |
| 6 | Contrats avec l’étranger (livraisons, accords, fournisseurs) | 6 | 3 | Relations extérieures › Contrats |
| 7 | Charrettes, quais et Société de transport | 5 | 1, et des colonnes | Transports › Transport › Charrettes |
| 8 | Prix, indices et douane | 7 | 4 | Commerce › Prix ; Finances › Trésor › Prix et salaires |
| 9 | Feuille de route de la commission | 4 | 1 | Gouverneur › Missions urgentes |
| 10 | Finances : résumé, synthèse et autonomie | 4 | 1 | Finances › Résumé (fusionné avec Synthèse) |
| 11 | PIB et séries de l’Institut | 4 | 2 | Économie › Comptes de la nation (l’Institut fond dans l’Économie) |
| 12 | Canaux d’immigration | 2 | 1 | Intérieur › Immigration › Réformes (les cartes) |
| 13 | Licences, dossiers et recommandations au Gouverneur | 14 | 0 à 12 | Selon le cas (voir le groupe) |
| 14 | Pays, relations et fournisseurs | 5 | 1 | Relations extérieures › Pays (fusion) |
| 15 | Ménages et population | 3 | des lignes | Intérieur › Population |

Les entreprises publiques passent avant les tableaux par bien malgré moins de pages : ce sont les plus gros tableaux du jeu, et trois réglages (dividende, réserve, boutons des friches) y existent en double ou en triple.

Chemins notés **Bureau › Direction › Page**. Quand une direction n’a qu’une page, on écrit **Bureau › Direction**.

---

## 1. Pages génériques de chaque ministère (environ 26 pages en trop)

Le gabarit commun ajoute à chaque ministère des pages qui répètent son en-tête, ou qui disent la même chose dans tous les ministères.

**Où**

- **« Budget du ministère »** dans les douze ministères : `'@totals'` est rangé dans le Résumé, mais `splitPage` le sort dans une page à part (il ne garde ensemble que `@kpis` et `@dossiers`). Douze pages, toujours en deuxième position après « Résumé ».
- **« Fonctionnement »** (`@opex`) : Finances › Budget › Fonctionnement (tous les ministères, avec les curseurs), Travaux publics › Corps des ouvriers › Fonctionnement, Intérieur › Administration territoriale › Fonctionnement, et Participations publiques, Agriculture, Santé, Défense › Secrétariat général › Fonctionnement.
- **« Veille technologique »** dans huit ministères : Finances, Commerce, Transports, Travaux publics, Intérieur, Relations extérieures, Santé, Défense.

**Ce qui se recoupe**

- « Budget du ministère » : besoin et consommé par mois, chantiers en cours, coût prévu, engagé. L’en-tête du Résumé (`ministryHeader_`) montre déjà le fonctionnement (consommé et part financée) et le nombre de chantiers ; le coût prévu et l’engagé sont les totaux de « Chantiers portés » (groupe 2).
- « Fonctionnement » d’un ministère : sa ligne du tableau des Finances, avec le même curseur. Elle apparaît aussi dans Finances › Budget › Dépenses (« Fonctionnement : … ») et dans « Budget du ministère ».
- « Veille technologique » : aucun de ces huit ministères n’a de filière de recherche aujourd’hui ; la page affiche donc partout le même texte (« Aucune amélioration ne relève de ce ministère », le compte du pays, les cinq dernières améliorations, le lien vers la Recherche).

**Proposition**

- « Budget du ministère » : le remettre dans le Résumé (traiter `@totals` comme `@kpis` dans `splitPage`), ou le supprimer en ajoutant « engagé / prévu » aux indicateurs de l’en-tête. **Douze pages en moins**, un changement d’une ligne.
- « Fonctionnement » : un seul tableau avec les curseurs, Finances › Budget › Fonctionnement (c’est le budget central). Dans chaque ministère, une ligne dans le Résumé : « Fonctionnement : 1 750 / mois, financé à 100 % → Finances › Budget ». **Six pages en moins.**
- « Veille technologique » : la supprimer dans les ministères sans filière ; un ministère qui en aura une la recevra dans sa direction (comme l’Économie et l’Agriculture). Les améliorations au point sont déjà au ministère de la Recherche et dans les alertes. **Huit pages en moins.**

**Décision de l’auteur** : élaguer. `CLAUDE.md` prévoyait que « chaque bureau a les mêmes quatre onglets » (Résumé, OPEX, CAPEX, Réformes) et que « chaque ministère a [l’onglet Veille technologique] » (phase 5) ; ces deux règles seront revues avec le patch.

---

## 2. Listes de chantiers (environ 17 pages en trop)

La liste des projets publics existe en entier à trois endroits, et en morceaux dans presque chaque ministère et chaque direction.

**Où**

- Chantiers › Projets (tous les chantiers publics : porteur, lieu, état, avancement, ETA, blocage, prévu, engagé), Chantiers › Archive des chantiers, Chantiers › Journal des chantiers.
- Finances › Budget › Chantiers portés : `capexHtml('finance')` prend **tous** les projets, pas ceux des Finances. Mêmes colonnes que Chantiers › Projets, achevés compris.
- Travaux publics › Secrétariat général › Maître d’œuvre : les chantiers en cours (sous-ensemble de la file).
- Travaux publics › File des chantiers : tous les chantiers commandés, avec rang, maître d’ouvrage, état, avancement, ETA, flèches ↑ ↓.
- Travaux publics › Projets › Chantiers portés (les chantiers des Travaux publics : pistes et routes surtout) et Travaux publics › Projets › Journal des chantiers (copie exacte de celui des Chantiers).
- Travaux publics › Routes : les routes, que « Chantiers portés » des Travaux publics liste déjà.
- Participations publiques, Agriculture, Santé, Défense › Secrétariat général › Chantiers portés (copie filtrée par ministère).
- Les sept directions de sites › Projets (Industrie légère, Industrie lourde, Secteur minier, Fermes, Palmeraies, Pêcheries, Forêts) : copie filtrée par type de site, plus des boutons « Préparer ».
- Recoupements partiels : Commission › Socle obligatoire, Gouverneur › Missions urgentes (groupe 9), « Budget du ministère » (groupe 1).

**Ce qui se recoupe** : nom, état, avancement, ETA, coût prévu et engagé, les mêmes projets. La seule information propre à la file des Travaux publics, c’est le rang, la raison de l’attente, les places (techniciens, budget, équipes) et les flèches de priorité.

**Proposition**

- **Une seule liste : Chantiers › Projets.** Elle reçoit de la file des Travaux publics le rang, la raison de l’attente, la ligne des places et les flèches ↑ ↓, et un filtre par porteur (ministère) et par type de site.
- Travaux publics › File des chantiers : une ligne dans le Résumé des Travaux publics (« 2 en cours sur 3 places : techniciens 3, budget 4, équipes 3 → Chantiers › Projets »), puis supprimée.
- Finances › Budget › Chantiers portés : supprimée. Finances › Budget › Dépenses montre déjà les dépenses en capital ; un lien « Tous les chantiers → Chantiers » suffit.
- Travaux publics › Secrétariat général › Maître d’œuvre : supprimée ; la phrase sur la productivité passe dans le Résumé.
- Travaux publics › Projets › Journal des chantiers : supprimée (lien vers Chantiers › Journal des chantiers).
- Travaux publics › Projets › Chantiers portés : fusionnée dans Travaux publics › Routes (ce sont ses chantiers).
- « Chantiers portés » des autres ministères : une ligne dans le Résumé (« 2 chantiers, 12 000 engagés sur 30 000 → Chantiers, filtré sur ce ministère »).
- Directions › Projets : garder les boutons « Préparer » (raccourci utile), remplacer la liste par une ligne et un lien vers Chantiers filtré sur la direction.

**Décision de l’auteur** : la file vit aux Chantiers (vue globale, en tête du menu). `CLAUDE.md` (qualité de vie, partie A) la plaçait aux Travaux publics et voulait un CAPEX dans chaque ministère ; à revoir avec le patch.

---

## 3. Entreprises publiques (environ 7 pages en trop, 3 réglages en double)

Le même portefeuille d’entreprises est montré dans cinq bureaux. Comme les Participations publiques restent longtemps un portefeuille de l’Économie (elles n’ont pas de date de fondation, seulement leur siège), le joueur voit souvent les mêmes comptes deux fois dans le même classeur.

**Où**

- Finances › Entreprises publiques › Politique du capital : curseurs dividende et réserve de sécurité, Trésor + entreprises, par entreprise la trésorerie, la réserve, le disponible, la marge, la croissance, la doctrine.
- Finances › Entreprises publiques › Entreprises publiques : trésorerie, avance du Trésor, dividendes versés, « Trésor et entreprises ensemble », or sorti et entré.
- Finances › Entreprises publiques › Répartition annuelle.
- Finances › Fiscalité et douanes › Taux et droits : encore un curseur « Dividende des entreprises publiques ».
- Économie › Entreprises › Entreprises publiques : grand tableau de comptes (sites, ouvriers, production, valeur, ventes, salaires, intrants, transport, usure, marge, stock invendu, trésorerie, dividendes).
- Économie › Entreprises › Sites de production : une ligne par entreprise et son nombre de sites (liens vers les fiches).
- Économie › Entreprises › Friches : boutons « Reprendre en régie » et « Démolir ».
- Économie › Entreprises › Agrandissements : chaque site public, son niveau, « Agrandir » (le même bouton que dans la fiche d’entreprise).
- Participations publiques › Secrétariat général › Résumé : nombre d’entreprises, sites, trésorerie, avances, dividendes, taux de dividende, friches.
- Participations publiques › Entreprises publiques : encore les curseurs dividende et réserve, trésorerie, caisse du mois, avance, dividendes, lien vers la fiche.
- Participations publiques › Friches : les mêmes friches, les mêmes boutons qu’à l’Économie.
- Commerce › Société nationale : trésorerie, stocks, ventes, marge, importations, dividendes, capital, bouton « Recapitaliser » ; la fiche de la Société de distribution a les mêmes chiffres et le même bouton.
- Transports › Transport › Société de transport : `transportHtml()`, la même fonction que la fiche de la Société de transport.

**Ce qui se recoupe** : trésorerie, avance du Trésor et dividendes de chaque entreprise (quatre fois) ; les curseurs dividende (trois fois) et réserve (deux fois) ; les friches et leurs boutons (deux fois) ; les comptes des deux sociétés nationales (deux fois chacune).

**Proposition** : **Participations publiques devient le seul endroit des entreprises publiques**, ce pour quoi le ministère a été créé (« toutes les entreprises publiques et leurs leviers »).

- Participations publiques › Entreprises publiques : un seul tableau, qui fusionne les colonnes de l’Économie (production, ventes, marge, stock invendu) et celles des Participations (trésorerie, caisse du mois, avance, dividendes), Société de distribution et Société de transport comprises ; un lien vers chaque fiche.
- Participations publiques › Politique du capital (déplacée des Finances) : curseurs dividende et réserve, doctrine, croissance. Participations publiques › Répartition annuelle (déplacée des Finances). Participations publiques › Friches (gardée).
- Finances : la direction « Entreprises publiques » disparaît. Les dividendes et les avances sont déjà des lignes de Recettes et Dépenses ; on ajoute à la Synthèse « Trésor et entreprises ensemble : … → Participations publiques ». Le curseur dividende quitte Taux et droits.
- Économie › Entreprises : on garde « Secteur privé » ; « Entreprises publiques », « Sites de production », « Friches » et « Agrandissements » sont supprimées (lien vers Participations publiques). Le bouton « Agrandir » reste dans la fiche d’entreprise.
- Commerce › Société nationale : une ligne (trésorerie, pénurie s’il y en a une, « Recapitaliser ») et un lien vers la fiche ; le tableau ne reste que dans la fiche.
- Transports › Transport › Société de transport : les comptes de la société (trésorerie, marge, dividendes) ne restent que dans sa fiche ; sa partie « Capacité et saturation » rejoint les charrettes (groupe 7).

**Décision de l’auteur** : comme proposé. `CLAUDE.md` mettait la politique du capital aux Finances (« dividende et réserve de sécurité (3 mois de salaires) aux Finances ») ; à revoir avec le patch. La recapitalisation de la Société de distribution garde son bouton sur la ligne du Commerce. Les directions de sites › Sites (lecture seule, publics et privés par type) ne sont pas des doublons à supprimer : elles servent de liste par filière, avec un lien vers la fiche.

---

## 4. Tableaux par bien (environ 9 pages en trop)

Pour un même bien, la production, le stock, la consommation, les importations et les exportations sont répartis entre une dizaine de tableaux, avec des colonnes et des périodes qui ne coïncident pas tout à fait (semaine, mois, quatre semaines).

**Où**

- Commerce › Importations › Marchandises : stock en entrepôts, réserve du port (champ), besoins des sites, production par semaine, en mer, importé, exporté.
- Commerce › Politique commerciale : consommation par semaine, production par semaine, stock du pays, importé ce mois (plus les réglages).
- Commerce › Marché intérieur › Ventes par produit : production, ventes intérieures, exportations par pays, invendu, prix obtenu, recettes.
- Économie › Secrétariat général › Bilan des ressources : production, consommation intermédiaire, chantiers et camps, ménages, importations, exportations, solde, stock.
- Économie › Secrétariat général › Tableau de bord : capacité installée, production réelle, contrats d’achat, ateliers, ménages et chantiers, contrats d’export, écart, importations.
- Les sept directions de sites › Statistiques : production, ventes au pays, exportations, invendu, stock du pays ; une copie filtrée de « Ventes par produit ».
- Transports › Entrepôts › Entrepôts (colonne « Stock ») et Transports › Entrepôts › Stocks par bien (par entrepôt).

**Ce qui se recoupe** : la production apparaît dans six tableaux, le stock dans cinq, les importations dans quatre, les exportations dans quatre.

**Effet de bord à signaler** : sans le siège de l’Économie, « Bilan des ressources » est bloqué (« on avance à l’aveugle », `BLOCKED_WITHOUT_HQ`). Le Tableau de bord, les Statistiques des directions, Marchandises et Politique commerciale montrent pourtant la production et les importations par bien sans siège : le blocage ne cache presque rien.

**Proposition**

- **Une page « Bilan par bien » à l’Économie**, qui fusionne Tableau de bord et Bilan des ressources : capacité installée et sites à l’arrêt, production réelle, consommation par usage (ateliers, chantiers et camps, ménages), contrats d’achat et d’export, importations, exportations, stock du pays, couverture en semaines, la phrase sur le plus gros manque et la plus grosse surcapacité. Une seule période : le mois.
- Commerce › Importations › Marchandises : la réserve du port rejoint les réserves des autres entrepôts dans Transports › Entrepôts (le tableau renvoie déjà à « Marchandises » pour le port) ; la page est supprimée.
- Commerce › Politique commerciale : garder les réglages, l’« importé ce mois » (utile au régime plafonné) et l’état ; remplacer consommation, production et stock par une seule colonne « couverture » calculée comme au Bilan par bien.
- Commerce › Marché intérieur › Ventes par produit : gardée (le côté commercial : ventes, destinations, prix obtenu, recettes).
- Directions › Statistiques : supprimées (sept pages) ; un lien vers Ventes par produit ou le Bilan par bien filtré sur la direction.
- Transports › Entrepôts › Stocks par bien : gardée (le grain est l’entrepôt, pas le pays).

**Décision de l’auteur** : comme proposé. Le blocage sans siège suit la dernière section (« Que voit-on avant le siège ? », proposé) : le Bilan par bien demande le siège de l’Économie (l’Institut des statistiques), et la Politique commerciale cache sa colonne « couverture » tant qu’il n’est pas bâti.

---

## 5. Marché du travail et main-d’œuvre (environ 5 pages en trop)

**Où**

- Intérieur › Secrétariat général › Marché du travail (`laborMarketHtml`).
- Travaux publics › Corps des ouvriers › Marché du travail (`'@fn:labor'`, la même fonction).
- Chantiers › Marché du travail (la même fonction).
- Économie › Secrétariat général › Tableau de bord : `ecoDashboardHtml` se termine par `laborMarketHtml()`.
- Travaux publics › Corps des ouvriers › Main-d’œuvre et Chantiers › Main-d’œuvre (`workforceTable`, copie exacte) : actifs, administration, exploitations, corps voulu, corps présent, sur chantier.
- Recoupements : Travaux publics › Corps des ouvriers › Personnel (corps voulu, embauchés, présents, le même que dans `workforceTable`) ; Intérieur › Secrétariat général › Chômage et Institut › Population et conditions de vie (la même courbe `unemploymentChart`) ; Économie › Secrétariat général › Ménages (ligne « Actifs, dont salariés et indépendants »).

**Ce qui se recoupe** : les actifs par qualification, les postes pourvus et vacants, le corps des ouvriers, la phrase de diagnostic.

**Décision de l’auteur** : le marché du travail va **à l’Économie**, pas à l’Intérieur, et il doit être bien plus détaillé qu’aujourd’hui : on doit lire l’emploi par niveau de compétence, par secteur et par employeur (fonction publique, entreprises publiques, conglomérats, PME, indépendants).

**Proposition (selon la décision)** : une nouvelle direction **Économie › Emploi**, avec quatre pages. Sans le siège de l’Économie, seules les deux premières sont visibles (voir la dernière section, « Que voit-on avant le siège ? »).

1. **Vue d’ensemble** : actifs, salariés, indépendants, chômeurs, taux de chômage (dont chômage technique et renvois des chantiers), postes vacants, la courbe du chômage (`unemploymentChart`), la phrase de diagnostic, et un lien vers Intérieur › Immigration quand le manque vient d’une qualification absente du pays.
2. **Par compétence** (N, Q, T, D) : actifs, demande, postes pourvus, postes vacants (administration, sites, corps), actifs sans poste, chômeurs. C’est la fusion de `laborMarketHtml` et `workforceTable`, avec une colonne « dont sur chantier ».
3. **Par employeur**, une ligne par catégorie, dépliable (un clic ouvre le détail, comme la vue « Par produit » du PIB) ; colonnes N, Q, T, D, total, part de l’emploi, masse salariale du mois (revenu pour les indépendants), postes vacants :
   - **Fonction publique** : administration et bureaux des ministères (techniciens des Travaux publics compris), port et dockers, équipes de prospection, équipes des programmes de recherche, corps diplomatique ;
   - **Entreprises publiques** : une ligne par entreprise (Régie des forêts, Carrières, Fermes…, Société de distribution, Société de transport et ses charretiers) et **le corps des ouvriers des Travaux publics** (décision de l’auteur : c’est une entreprise publique, la régie des travaux) ;
   - **Conglomérats** : ligne vide, « aucun pour l’instant », tant qu’ils n’existent pas (ils viendront avec le BTP en v3) ;
   - **PME** : sociétés privées (sites), chantiers privés en auto-construction, commerçants et leurs vendeurs ;
   - **Indépendants** : sur les hectares libres ;
   - **Chômeurs** : en dernière ligne, pour que le total fasse les actifs.
4. **Par secteur** : primaire, secondaire, tertiaire, administration ; chaque secteur se déplie par filière, avec le même découpage que la vue « Par produit » du PIB (`GDP_PRODUCT_TYPES`), et une colonne « valeur ajoutée par actif ». En option, un tableau croisé employeur × secteur.

**Ce que le jeu ne suit pas encore** (à prévoir au moment de faire la page) :

- la compétence des indépendants : ils sont pris dans le reste des actifs, sans détail N, Q, T, D (`allocateLabor`) ;
- les charretiers sont comptés comme postes de l’administration des Transports, un par charrette (`adminPosts`, `add('transport', 'N', totalCarts())`), alors que la Société de transport ne paie que les charrettes qui roulent : il faut les ranger chez l’entreprise publique et choisir entre « une par charrette » et « une par charrette en route » ;
- l’emploi réel de la fonction publique = postes × part pourvue (`fill[q]`), à calculer ministère par ministère ;
- le secteur des indépendants (primaire, vivres, sauf s’ils pêchent) ;
- les conglomérats n’existent pas.

**Ce qui change ailleurs**

- Intérieur : garde la population, le logement et l’immigration ; ses pages « Marché du travail » et « Chômage » disparaissent ; son Résumé garde une ligne « Chômage x %, n postes vacants → Économie › Emploi ».
- Travaux publics › Corps des ouvriers : garder « Personnel » (les réglages), supprimer « Main-d’œuvre » et « Marché du travail », ajouter une ligne sous « Personnel » : « Actifs libres : N 12, Q 0 ; 3 postes vacants → Économie › Emploi ».
- Chantiers : supprimer « Main-d’œuvre » et « Marché du travail » (le Résumé montre déjà les ouvriers sur chantier face au corps).
- Économie › Tableau de bord : le marché du travail qui le termine disparaît (le reste se fond dans le Bilan par bien, groupe 4).
- Économie › Ménages : retirer la ligne « Actifs ».
- Économie › Séries (l’ancien Institut, voir la dernière section) : garde la courbe du chômage parmi ses séries.
- Barre du haut : l’indicateur de chômage ouvre Économie › Emploi.
- La recommandation de l’Intérieur sur le chômage pointe vers Intérieur › Chômage (`sim.js:5947`) : à rediriger.

**Décisions de l’auteur (suite)**

- **Les recommandations sur l’emploi sont écrites par l’Économie.** Quand le remède est l’immigration, la carte de recommandation renvoie à Intérieur › Immigration.
- **Les commerçants sont des PME.**
- **Le corps des ouvriers est une entreprise publique.** Dans la page Emploi, il est sur la ligne des entreprises publiques. Cela rejoint le mode « Régie » des Travaux publics (`docs/V3_CHOIX_FONDATEURS.md`, Travaux publics) : en régie, le corps de l’État bâtit tout. Pour l’affichage, il suffit de le ranger dans la bonne ligne. **Reste à concevoir avec les Travaux publics** : en fait-on une vraie entreprise publique (une « Régie des travaux » avec sa trésorerie, qui facture ses chantiers aux ministères porteurs, sous les Participations publiques, et qui en mode mixte répond aux appels d’offres comme une entreprise de travaux) ? Aujourd’hui, le corps est payé directement sur le budget des Travaux publics, en dépense d’investissement.
- `CLAUDE.md` prévoit « Marché du travail (Intérieur, Chantiers) » : la ligne sera changée quand la page sera faite.

---

## 6. Contrats avec l’étranger (environ 3 pages en trop)

**Où**

- Relations extérieures › Contrats (`stateContractsHtml`) : une carte par engagement (livraison, achat, accord, prêt), le « cadre unique » de la phase 4.
- Commerce › Accords commerciaux › Contrats de commerce : `stateContracts().filter(Livraison).map(contractCard)`, les **mêmes cartes** de livraison.
- Commerce › Accords commerciaux › Accords commerciaux : par accord et par produit, la vente automatique (ce mois, semaine passée, mois dernier, blocage) ; la carte « Accord commercial » des Relations extérieures montre le même détail (cette semaine, reste du mois, mois dernier).
- Relations extérieures › Relations par pays › Fournisseurs trouvés : la liste des fournisseurs, que montrent aussi les cartes « Achat » et la colonne « Vend à Rasi » de Commerce › Importations › Routes.
- Recoupements : Finances › Dette (les prêts bilatéraux : encours, mensualité, état, garantie) et les cartes « Prêt » ; Finances › Dette › Pénalités commerciales et le « dernier manque » des cartes de livraison.

**Proposition**

- **Relations extérieures › Contrats garde tout.** La carte « Accord commercial » reçoit ce que seule la page du Commerce a : le bouton « Contrat ferme » et l’avertissement « route de terre fermée ».
- Commerce › Accords commerciaux (ses deux pages) : supprimée, remplacée par une ligne dans le Résumé du Commerce (« 2 accords, 1 contrat de livraison en retard → Relations extérieures › Contrats »).
- Relations extérieures › Fournisseurs trouvés : supprimée (cartes « Achat »). Commerce › Routes : « Vend à Rasi » garde « de tout, au prix mondial » et le nombre de fournisseurs, avec un lien.
- Finances › Dette et Pénalités commerciales : gardées (la vue de l’argent), avec un lien vers la carte du contrat au lieu de répéter la garantie.

---

## 7. Charrettes, quais et Société de transport (1 page en trop, et des colonnes)

**Où**

- Charrettes par entrepôt, trois fois : Transports › Entrepôts › Entrepôts (champ, occupées, saturé), Transports › Transport › Charrettes (champ, en service, occupées, saturé), Transports › Transport › Société de transport (« Capacité et saturation » : charrettes, en service, occupées, capacité, saturation). Le champ du nombre de charrettes est à deux endroits.
- Indicateurs du Commerce (quai, déchargé, cargaisons en mer, charrettes) et des Transports (quai effectif, multiplicateur, déchargé, en mer, charrettes, entrepôts) ; les Transports sont un portefeuille du Commerce tant qu’ils n’ont pas de siège : on voit les deux dans le même classeur.
- La fiche de la Société de transport et Transports › Transport › Société de transport (même fonction, voir groupe 3).

**Proposition**

- **Transports › Transport › Charrettes** fusionne « Charrettes » et « Capacité et saturation » : champ, en service, occupées, capacité par semaine, saturation.
- Transports › Entrepôts › Entrepôts : la colonne charrettes ne montre plus que le nombre (lien vers Charrettes).
- Résumé du Commerce : il garde les exportations et les importations bloquées ; le quai, la mer et les charrettes restent aux Transports.

---

## 8. Prix, indices et douane (environ 4 pages en trop)

**Où**

- Indice des prix (`priceIndexHtml`) : Finances › Secrétariat général › Indice des prix, et Commerce › Marché intérieur › Indice des prix (tiré par `'finance:Indice des prix'`).
- Finances › Trésor › Salaires et prix (`wagesPricesHtml`) : indice des prix, salaire N, indice des salaires, salaire réel, inflation ; recoupe l’Indice des prix (trois lignes sur trois).
- Commerce › Marché intérieur › Prix du marché (au port) : prix mondial, meilleure route, fret, douane, parité import, prix du marché.
- Commerce › Marché intérieur › Prix intérieurs : prix intérieur, parité export, plafond (= la parité import), coût de revient, marge, couverture.
- Finances › Fiscalité et douanes › Douane par produit : route la moins chère et taux par bien ; Commerce › Politique commerciale a la douane de chaque bien (champ).
- Commerce › Importations › Routes : le fret de chaque route.

**Proposition**

- **Finances › Trésor › Prix et salaires** : fusion de « Indice des prix » et « Salaires et prix » ; Finances › Secrétariat général › Indice des prix est supprimée ; Commerce › Marché intérieur › Indice des prix devient une ligne (« Indice 104, inflation +3 % → Finances ») sur la page des prix intérieurs.
- **Commerce › Prix** : Prix intérieurs reçoit les colonnes de Prix du marché (prix mondial, route, fret, douane) pour tous les biens, produits à Rasi ou non ; Prix du marché (au port) est supprimée.
- Finances › Douane par produit : supprimée ; la colonne douane de la Politique commerciale montre le taux effectif (accords compris).

---

## 9. Feuille de route de la commission (1 page en trop)

**Où**

- Commission › Socle obligatoire : port, piste, avant-poste, urbanisme ; état et avancement.
- Commission › Cahier des charges (1860-1885) : chaque obligation et son état, dont les sièges (nombre bâtis), le cadastre, l’état civil, le dispensaire et l’avant-poste (« à bâtir (Gouverneur, missions urgentes) »).
- Gouverneur › Missions urgentes : les mêmes bâtiments, avec échéance, tampon, état et « Préparer ».
- Gouverneur › Fondation de l’État : pour chaque institution, fondation, responsable, bureaux et capacité ; « bureaux » et « capacité » redisent la colonne « Pourquoi » des Missions urgentes (« quitte ses bureaux de fortune, 75 % de capacité »).

**Proposition**

- **Gouverneur › Missions urgentes** est la page où l’on agit : elle reçoit les projets du socle qui y manquent (port, piste, urbanisme).
- Commission : on garde le texte du mandat (Cahier des charges) avec un mot d’état par ligne et un lien vers les Missions urgentes ; Socle obligatoire y est fusionné.
- Fondation de l’État : gardée telle quelle pour l’instant (la v3 la repense).

---

## 10. Finances : résumé, synthèse et autonomie (1 page en trop)

**Où** : Finances › Secrétariat général › Résumé (trésorerie, solde courant, besoin de financement, flux réel sur 4 semaines, autonomie), Finances › Secrétariat général › Synthèse (les mêmes chiffres en tableau, avec recettes et dépenses courantes), Finances › Trésor › Projection sur 5 ans (l’autonomie redite en tête), la barre du haut (autonomie).

**Proposition** : fusionner Résumé et Synthèse en une page (indicateurs en tête, tableau dessous) ; la projection garde son tableau et renvoie à l’autonomie au lieu de la recalculer en phrase.

---

## 11. PIB et séries de l’Institut (environ 2 pages en trop)

**Où**

- Institut › Produit intérieur brut : le tableau par branche (`GDP_PARTS`), qui est la colonne « Par la production » de Finances › Secrétariat général › PIB et ratios, avec la même longue note de définition.
- Institut › Dernières semaines (trésorerie, solde, dépenses, importations, salaires des chantiers, stocks, en mer) et Finances › Trésor › Flux de trésorerie (4 semaines) (solde, capital, emprunts, trésorerie).
- La courbe du chômage (voir groupe 5).

**Proposition** : **Finances › PIB et ratios garde le détail du PIB** (production, revenus, quatre vues) ; l’Institut garde les courbes (son rôle : les séries) et remplace son tableau par un lien. Institut › Dernières semaines : supprimée (le flux de trésorerie des Finances est plus juste), ou gardée comme données brutes si l’auteur y tient.

**Décision de l’auteur** (dernière section) : l’Institut fond dans l’Économie, qui garde **tout le détail du PIB** (production, revenus, vues) dans sa direction « Comptes de la nation », et les courbes dans « Séries ». Les Finances gardent seulement les ratios (dette/PIB, dépenses/PIB) en lignes, avec un lien. Institut › Dernières semaines : supprimée (le flux de trésorerie des Finances est plus juste). `CLAUDE.md` (barre du haut) parle de l’Institut : à mettre à jour avec le patch.

---

## 12. Canaux d’immigration (1 page en trop)

**Où** : Intérieur › Immigration › Canaux, deux pages voisines qui portent toutes les deux le titre « Canaux d’immigration ». La première (tirée de `interiorSummary`) donne l’état de chaque canal et les contrats en cours ; la seconde (« Réformes », `immigrationReforms`) montre les mêmes canaux en cartes, avec leur état et leurs réglages.

**Proposition** : garder la page des cartes ; y ajouter le tableau des contrats (arrivés le, fin) ; supprimer la première page.

**Défaut trouvé en passant** : le bouton « Régler les canaux (Réformes) » de la première page envoie `data-tab="3"`, un reste des quatre onglets ; dans le classeur, il ne mène nulle part.

---

## 13. Licences, dossiers et recommandations au Gouverneur (0 à 12 pages en trop)

**Où**

- Gouverneur › Demandes des ministères : tous les dossiers, plus un tableau des licences d’importation avec les boutons Accorder, % et Refuser (`governorLicensesHtml`). Commerce › Licences d’importation a le même tableau, avec en plus la colonne « Dans le pays » (stock et production) qui sert à décider.
- Les dossiers de chaque ministère, dans son Résumé, et au Gouverneur.
- « Recommandations » dans les douze ministères (copie filtrée) et Gouverneur › Recommandations des ministres (toutes), mêmes cartes, mêmes boutons.

**Proposition**

- Licences : au Gouverneur, une ligne (« 3 licences en attente → Commerce › Licences d’importation ») ; on ne décide qu’au Commerce, avec le stock et la production sous les yeux. Aujourd’hui on peut accorder depuis le Gouverneur sans voir ce que le pays a déjà.
- Dossiers : garder les deux. Le Gouverneur est la boîte de réception, le ministère le lieu où l’on traite ; c’est une vue filtrée voulue.
- Recommandations : garder la page du Gouverneur ; dans chaque ministère, mettre ses recommandations en tête du Résumé au lieu d’un onglet à part (douze onglets en moins).

**À trancher** : les recommandations ont un onglet dans chaque ministère par décision de l’auteur (« Recommandations des ministres et lisibilité »).

---

## 14. Pays, relations et fournisseurs (1 page en trop)

**Où**

- La relation de chaque pays : Relations extérieures › Relations par pays › Relations (barre, accord, contrats, prêts), Relations extérieures › Missions › En cours › Destinations (barre), chaque carte d’offre.
- La route ouverte ou fermée : Relations extérieures › Relations par pays › Pays voisins, Commerce › Importations › Routes, Relations extérieures › Transit vers Irin.
- Les fournisseurs (voir groupe 6).

**Proposition** : fusionner « Relations » et « Pays voisins » en une page « Pays » (relation, accord, contrats, prêts, population, part captable, route) ; Destinations garde la barre (elle aide à choisir), le reste renvoie à « Pays ».

---

## 15. Ménages et population (des lignes en trop)

**Où**

- Économie › Secrétariat général › Ménages (actifs, salariés, indépendants, revenus) et Intérieur › Secrétariat général › Population (les mêmes par groupe, plus chômeurs, épargne, alimentation, mécontentement).
- La section « Commerçants » de la vue de l’Économie n’est rangée dans aucune page : elle tombe sur Économie › Secrétariat général › Résumé. Elle résume Commerce › Marché intérieur › Marchés et commerçants (elle le dit dans sa note).
- Le mécontentement par groupe : Gouverneur › Mécontentement et la colonne de Intérieur › Population.

**Proposition** : Ménages garde les revenus et le panier, sans la ligne des actifs ; « Commerçants » devient une ligne de la page Ménages, avec un lien vers le Commerce ; le mécontentement reste aux deux (le Gouverneur en donne la vue d’ensemble).

---

## Ce qui n’est pas un doublon

- **Les pages des Relations extérieures au Gouverneur** (mission de prospection, offres, comptes rendus, contrats) : elles n’y sont que tant que le ministère n’est pas fondé, puis disparaissent. C’est le portefeuille, pas une copie.
- **Les indicateurs** (barre du haut, en-têtes des Résumés) : un chiffre résumé qui renvoie à sa page n’encombre pas.
- **Les fiches** (projet, entreprise, case) face aux listes : la liste montre une ligne, la fiche le détail. Il faut seulement que la liste ne recopie pas la fiche.
- **Gouverneur › Archives : rapports annuels** : chiffres figés au 1er janvier, pas la situation présente.
- **Institut** : les séries dans le temps ne doublent pas les tableaux du moment, sauf le tableau du PIB (groupe 11).
- **Transports › Entrepôts › Stocks par bien** face au Bilan par bien : l’entrepôt face au pays.
- **Directions › Sites** : la liste par filière, publics et privés ensemble ; la fiche d’entreprise garde les réglages.

## Gains rapides (une ou deux lignes chacun)

1. `splitPage` garde `@totals` dans le Résumé : « Budget du ministère » disparaît des douze ministères.
2. « Veille technologique » seulement pour un ministère qui a une filière : huit onglets en moins.
3. Supprimer Finances › Budget › Chantiers portés, Travaux publics › Secrétariat général › Maître d’œuvre et Travaux publics › Projets › Journal des chantiers.
4. Supprimer Chantiers › Main-d’œuvre, Chantiers › Marché du travail, Travaux publics › Corps des ouvriers › Main-d’œuvre et Marché du travail ; retirer `laborMarketHtml()` de la fin du Tableau de bord.
5. Supprimer Commerce › Accords commerciaux › Contrats de commerce (cartes identiques à celles des Relations extérieures).
6. Supprimer la première page « Canaux d’immigration » de l’Intérieur (et son bouton qui ne mène nulle part).
7. Retirer le curseur dividende de Finances › Taux et droits.
8. Au Gouverneur, remplacer le tableau des licences par une ligne et un lien.

Ces huit changements retirent à eux seuls une trentaine de pages sans rien perdre. Les grands regroupements (entreprises aux Participations, Bilan par bien, liste unique des chantiers, page des prix) demandent chacun un lot.

## Règle à ajouter à `CLAUDE.md` (proposition)

La partie C dit déjà « une information une fois », mais ne l’applique qu’aux notes d’explication. Proposition : **une information a une seule page ; ailleurs, une ligne de résumé et un lien** (« → Bureau › Direction › Page », avec l’action `goto` qui existe déjà). Une vue filtrée (un ministère, une direction) passe par un lien vers la page unique, avec son filtre, au lieu d’une copie.

## Les quatre grands ministères ; l’Économie, ministère du Plan et de la Stratégie (décidé le 14 novembre 2026)

Paroles de l’auteur : « l’Économie, c’est le ministère du Plan et de la Stratégie » ; « les Finances, c’est la bureaucratie et la finance ». Décisions : l’Institut des statistiques devient le siège de l’Économie ; l’Industrie et les Mines deviennent des ministères ; l’Économie garde sous elle les Participations publiques, la Recherche, l’Industrie et les Mines.

### Le principe : quatre grands ministères, quatre flux

| Grand ministère | Ce qu’il suit | Ministères qu’il porte tant qu’ils n’ont pas leur siège |
|---|---|---|
| **Finances** | les flux de l’État et les flux d’argent : Trésor, budget et fonctionnement des ministères, fiscalité, dette, la bureaucratie | Travaux publics (la dépense en capital de l’État) |
| **Économie** (Plan et Stratégie) | les flux réels du pays : ce qui se produit, se consomme, s’emploie, ce que ça coûte, où investir | Industrie, Mines, Participations publiques, Recherche ; Agriculture (proposé) |
| **Commerce** | les flux avec l’extérieur : importations, licences, politique commerciale, accords, exportations, Société de distribution | Transports (ports, quais, navires) |
| **Intérieur** | la supervision du territoire : population, immigration, administration territoriale, police, districts, logement | Santé, Défense |

Le Gouverneur garde les Relations extérieures (la diplomatie). Le principe sert de règle pour ranger toute page nouvelle : une page va chez le grand ministère dont elle suit le flux.

**À trancher avec ce principe**

- **L’Agriculture** : aujourd’hui portée par les Finances. C’est de la production réelle, donc proposée sous l’Économie.
- **Les Transports** : les ports et les navires sont des flux avec l’extérieur (Commerce, comme aujourd’hui), mais les entrepôts et les charrettes sont des flux réels intérieurs (Économie). Proposé : rester au Commerce, parce que le port et l’entrepôt du port ne se séparent pas.
- **Le marché intérieur du Commerce** (marchés et commerçants, prix intérieurs) : ce sont des flux intérieurs. Ils resteraient au Commerce, qui les connaît par les importations des commerçants, ou iraient à l’Économie, qui en fait le plan. À voir avec le groupe 8 (prix).

### L’Économie absorbe l’Institut des statistiques

- **L’Institut des statistiques quitte le menu des institutions.** Son nom passe au siège de l’Économie : le « Bureau de l’économie et des mines » (`hqEconomy`) devient l’**Institut des statistiques**. Le bâtiment se bâtit comme aujourd’hui (briques, en ville), et l’Économie reste fondée au 6e mois (`FOUNDING.plan`).
- **Ses directions** :
  - **Emploi** : les quatre pages du groupe 5 (vue d’ensemble, par compétence, par employeur, par secteur) ;
  - **Production et coûts** : le Bilan par bien (groupe 4, où se fond le Tableau de bord) et la **Structure des coûts** (voir plus bas) ;
  - **Comptes de la nation** : le PIB et ses vues (groupe 11 : il quitte les Finances, qui gardent seulement les ratios dette/PIB et dépenses/PIB, en lignes), les revenus des ménages et leur panier, et les comptes prévus pour la v3 à l’Institut (endettement, épargne, formation de capital, patrimoine du pays, `docs/V3.md`) ;
  - **Séries** : les courbes de l’Institut, rangées par thème, comme aujourd’hui ;
  - et, tant qu’ils n’ont pas leur siège, les portefeuilles de l’Industrie, des Mines, des Participations publiques et de la Recherche (rangée « Portefeuilles », comme aujourd’hui).
- **Choix fondateurs** : la doctrine industrielle (qui décide : l’État, les entreprises, le privé) **reste à l’Économie** : elle vaut pour tous les sites publics, fermes et palmeraies comprises.
- **Recommandations** : celles d’un stratège. L’emploi, remplacer une importation, les manques et surcapacités du Bilan par bien, les produits où le pays est compétitif (Structure des coûts) ; tant qu’ils sont ses portefeuilles, aussi celles de l’Industrie, des Mines, des Participations et de la Recherche (même règle qu’aujourd’hui : un ministère qui porte des portefeuilles écrit pour tous).

### La Structure des coûts (remplace « Coûts de production comparés »)

Aujourd’hui (`costReport`, `costReportHtml`), la page compare six lignes de la chaîne du fer et des briques : coût local, local rendu au port et au nord, importé au port et rendu au nord, plus une phrase sur le bas fourneau. Décision de l’auteur : elle devient **la structure théorique des coûts de tous les produits de l’économie, le prix réel là où le produit est fabriqué, et une comparaison internationale**.

Une ligne par produit (vivres, poisson, bois brut, bois de feu, bois scié, charbon de bois, calcaire, argile, briques, minerai de fer, fer, outils, huile de palme, savon…), repliée par famille comme la vue « Par produit » du PIB ; un clic déplie le produit. Trois blocs de colonnes :

1. **Coût théorique** (un site type, à son effectif type, aux rendements du moment, améliorations adoptées comprises ; calcul de `designUnitCost`, étendu à tous les sites) : main-d’œuvre par compétence, intrants (chacun à son propre coût théorique quand sa filière existe, sinon au prix du marché), usure des outils, transport jusqu’au port. Le produit déplié montre la décomposition en parts (comme la phrase actuelle sur le bas fourneau, pour chaque produit).
2. **Prix réel, si le produit est fabriqué à Rasi** : prix intérieur (`marketPrice`), coût de revient réel moyen sur 8 semaines (`avgUnitCost`), marge unitaire, nombre de sites. Sinon : « pas produit ». L’historique reste au Commerce › Prix intérieurs (lien), pour ne pas faire un doublon.
3. **Comparaison internationale** : prix mondial ; parité import au port d’arrivée (prix mondial, fret, douane) et rendue au nord ; pour l’export, le prix rendu à l’acheteur. Un verdict par ligne : « moins cher que l’import », « exportable », « ni l’un ni l’autre ».

**Règle d’information** : le prix que paierait un pays précis (`MARKETS`) est caché tant qu’une mission, une étude de marché, une offre ou un contrat ne l’a pas révélé. La comparaison par pays ne montre que ce qui est connu ; le reste s’affiche « inconnu, à faire connaître par une mission » (lien vers les Relations extérieures).

Un sélecteur de lieu remplace les colonnes « au port » et « au nord » : au port d’arrivée, au nord, ou sur la case choisie sur la carte.

### Que voit-on avant le siège ? (proposé, à confirmer)

La règle d’aujourd’hui (`BLOCKED_WITHOUT_HQ` : sans siège, « on avance à l’aveugle ») devient le cœur du ministère du Plan :

- **sans le siège** (portefeuille des Finances jusqu’au 6e mois, puis ministère fondé dans des bureaux de fortune) : les relevés de base, c’est-à-dire les séries de l’actuel Institut, le PIB total, l’Emploi en vue d’ensemble et par compétence ;
- **avec le siège** : le Bilan par bien, la Structure des coûts, le PIB par vue, l’Emploi par employeur et par secteur, les comptes de la nation.

Cela tranche la question ouverte du groupe 4 : le Bilan par bien est bloqué sans le siège, et la Politique commerciale cache sa colonne « couverture » (qui remplace consommation, production et stock, groupe 4) tant qu’il n’est pas bâti.

### L’Industrie et les Mines, ministères de la famille de l’Économie

| | Industrie | Mines |
|---|---|---|
| Directions | Industrie légère (fosses de sciage, briqueteries, savonneries) ; Industrie lourde (charbonneries, bas fourneaux, forges) | Carrières (calcaire, argile) ; Fer (mines de fer) ; Prospection (équipes, campagnes, cases à étudier, études, gisements) |
| Pages de chaque direction | Sites, Projets, Recherche, Statistiques (`directionPages`, comme aujourd’hui) | les mêmes ; la Prospection garde ses pages actuelles |
| Siège (nouveau bâtiment, en briques) | Bureau de l’industrie | Service des mines |
| Avant le siège | portefeuille de l’Économie | portefeuille de l’Économie |
| Fondation | à l’achèvement du siège (`FOUNDING.onBuilding`, comme les Transports et les Participations publiques) : le calendrier de la commission ne change pas | idem |
| Choix fondateurs | aucun pour l’instant | aucun : la propriété du sous-sol et la prospection restent à l’Économie (décidé le 14 novembre 2026) |
| Fonctionnement | personnel du bureau | les équipes permanentes de prospection (aujourd’hui à l’Économie) |
| Recherche | tutelle des filières sciage, briques, savon, charbon de bois, fer, outils | tutelle des filières calcaire, argile, minerai de fer |
| Recommandations | ouvrir ou agrandir un atelier, intrants qui manquent | prospection, gisements à exploiter |

Les fermes, palmeraies, pêcheries et forêts restent à l’Agriculture ; les entreprises publiques et leurs leviers, aux Participations publiques (groupe 3), elles aussi dans la famille de l’Économie.

### Ce que cela entraîne (codé le 14 novembre 2026, lot E)

Codé comme proposé : surcharge acceptée telle quelle, Agriculture → Économie, sièges laissés au joueur (hors feuille de route de la commission). **Décidé ensuite** : les choix fondateurs du sous-sol et de la prospection restent à l’Économie, comme dans `docs/V3_CHOIX_FONDATEURS.md` (aux Mines, ils n’arriveraient qu’avec le Service des mines).

- **Les hôtes** (`MINISTRY_HQ.hosts`) : Industrie, Mines, Participations publiques et Recherche → Économie (les deux dernières le sont déjà) ; Agriculture → Économie (proposé) ; Transports → Commerce ; Travaux publics, Commerce, Économie → Finances ; Santé, Défense → Intérieur ; Relations extérieures → Gouverneur. Tant que l’Économie n’est pas fondée, toute sa famille remonte aux Finances.
- **La surcharge** (efficacité = 1 / (1 + 0,1 × portefeuilles en plus), calcul `overload` de `sim.js`). Aujourd’hui, entre le 3e et le 6e mois, les Finances portent l’Économie, les Participations, la Recherche et l’Agriculture : 4 en plus, 71 %. Avec l’Industrie et les Mines : 6 en plus, 63 %. Après la fondation de l’Économie (6e mois), les Finances n’ont plus de portefeuille (si l’Agriculture passe à l’Économie) et l’Économie en porte 5 : 67 % jusqu’aux sièges. Le poids passe des Finances à l’Économie, ce qui suit le principe. À choisir : l’accepter, ou ne pas compter l’Industrie et les Mines tant que leur hôte est lui-même un portefeuille.
- **Les fonctions bloquées sans siège** : un programme de recherche demande le siège du ministère de tutelle de la filière (Bureau de l’industrie ou Service des mines) et le ministère de la Recherche. La feuille de route de la commission (`ADMIN_PLAN`, un siège tous les 3 mois) peut recevoir ces deux sièges, ou les laisser au joueur.
- **Les parties antérieures** : le Bureau de l’économie et des mines déjà bâti devient l’Institut des statistiques ; l’Industrie et les Mines restent des portefeuilles de l’Économie jusqu’à leur siège ; les sites, chantiers et programmes en cours changent de ministère porteur.
- **Le Conseil** : deux ministres de plus et leurs directeurs.
- **Les documents** : `CLAUDE.md` (Institut parmi les institutions, directions de l’Économie, coûts comparés, sièges, `MINISTRY_HQ`, `BLOCKED_WITHOUT_HQ`, Économie fondée avec doctrine, sous-sol et prospection, grands ministères fusionnés) et `docs/V3.md` (choix fondateurs de l’Économie) seront mis à jour avec le patch.
