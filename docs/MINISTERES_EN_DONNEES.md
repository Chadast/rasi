# Ministères en données : moins de pages, une direction comme un dossier (lot R11)

Conception du lot R11. Principes validés par l'auteur le 22 novembre 2026 (« oui ces principes me vont »). Consigne de code : `docs/PLAN_REPRISE.md`, section R11.

## Constat (partie jouée du lot T, 1er janvier 1863, version d18bca2)

Les 14 ministères ont **140 pages**. La cause tient en une règle : `splitPage` (`ui_directions_research.js`) fait une page de chaque partie d'une direction dès qu'elle en a plus d'une. Le Trésor a ainsi quatre pages, la direction Séries cinq, et chaque direction de l'Agriculture, de l'Industrie et des Mines a trois pages (Sites, Projets, Recherche).

## Les trois principes

1. **Une direction se lit comme un dossier du classeur.** Une page porte plusieurs parties l'une sous l'autre quand elles parlent de la même chose. Dans l'Agriculture, l'Industrie et les Mines, une direction devient une seule page : ses sites, puis ses chantiers en cours, puis une ligne sur sa recherche avec un lien (`goBtn`) vers l'arbre, à la Recherche.
2. **Une information, une page.** Ce qui figure aujourd'hui à deux ou trois endroits n'en garde qu'un ; ailleurs, une ligne et un lien.
3. **Les petites pages d'une même chose se regroupent.** Exemples : les Séries en une page où l'on choisit le thème ; la projection et les flux de trésorerie en une page « Trésorerie ». Une page qui ne sert qu'en cas d'accident (le défaut du Trésor) devient une ligne au Résumé, seulement quand il arrive.

Pas de « page suivante » : une page longue reste une page, avec ses parties titrées.

## Découpage, ministère par ministère

Format : direction : pages (les parties d'aujourd'hui qu'elles réunissent).

### Finances : 17 → 11

- Secrétariat général : **Résumé** (avec la Synthèse). L'indice des prix part à l'Économie, avec une ligne et un lien.
- Trésor : **Trésorerie** (projection sur 5 ans et flux des 4 semaines) ; **Salaires et prix**. Le défaut du Trésor devient une ligne au Résumé, quand il arrive.
- Or et balance des paiements : **Balance des paiements** ; **Audit de la monnaie**.
- Budget : **Recettes** ; **Dépenses** ; **Fonctionnement** ; **Plafonds annuels**.
- Dette : **Dette** (avec les pénalités commerciales).
- Fiscalité et douanes : **Taux et droits** (avec la douane par produit).

### Économie : 20 → 12

- Secrétariat général : **Résumé**.
- Emploi : **Vue d'ensemble** (avec la répartition par compétence) ; **Par employeur et par secteur** ; **Formation**.
- Production et coûts : **Bilan par bien** ; **Demande de la construction** ; **Structure des coûts**.
- Comptes de la nation : **PIB** ; **Ménages** ; **Panier, alimentation et indice des prix** (le seul endroit de l'indice des prix).
- Séries : **Séries** (une page, le thème se choisit dedans).
- Secteur privé : **Secteur privé** (santé et signaux d'investissement).

### Commerce : 16 → 11

- Secrétariat général : **Résumé**.
- Importations : **Commande spéciale** (sans « sans attendre le Commerce » dans le titre) ; **Routes** ; **Licences d'importation** ; **Politique commerciale**. Les deux petites directions Licences et Politique commerciale rejoignent les Importations.
- Stocks de l'État : **Société nationale** ; **Réserve stratégique**.
- Marché intérieur : **Marchés et commerçants** (avec l'archive) ; **Échanges par marché** ; **Prix** (prix intérieurs, prix du marché au port, ventes par produit ; le seul endroit des prix au port). L'indice des prix devient une ligne et un lien vers l'Économie.
- Contrats : **Contrats** (en cours et accords commerciaux).

### Relations extérieures : 13 → 8

- Secrétariat général : **Résumé** ; **Comptes rendus**.
- Missions : **Préparer une mission** (avec les destinations) ; **Missions** (en cours, puis l'archive).
- Offres : **Offres** (en cours, puis l'archive).
- Relations par pays : **Relations** ; **Fournisseurs et dossiers de marché** ; **Voisins et transit vers Irin**.

### Agriculture : 15 → 5

- Secrétariat général : **Résumé**.
- **Agroforesterie** ; **Agriculture vivrière** ; **Élevage** (avec le cheptel national) ; **Pêcheries** (avec les bancs de poisson) : une page chacune, comme au principe 1.

### Industrie : 10 → 4

- Secrétariat général : **Résumé**.
- **Industrie légère** ; **Industrie lourde** ; **Transformation alimentaire** : une page chacune.

### Mines : 11 → 5

- Secrétariat général : **Résumé**.
- **Carrières** ; **Fer** : une page chacune.
- Prospection : **Prospection et campagnes** ; **Cases à étudier et gisements reconnus**.

### Sans changement

| Ministère | Pages |
|---|---|
| Intérieur | 9 |
| Recherche | 8 (une frise par arbre, lot R7) |
| Transports | 7 |
| Veille économique | 6 |
| Travaux publics | 5 |
| Santé | 2 |
| Défense | 1 (le parapheur vient avec le lot R13) |

## Bilan

| Ministère | Aujourd'hui | Après |
|---|---|---|
| Économie | 20 | 12 |
| Finances | 17 | 11 |
| Commerce | 16 | 11 |
| Agriculture | 15 | 5 |
| Relations extérieures | 13 | 8 |
| Mines | 11 | 5 |
| Industrie | 10 | 4 |
| Les 7 autres | 38 | 38 |
| **Total** | **140** | **94** |

## Résultat du lot R11 (28 novembre 2026)

Recompté sur la partie jouée du 1er juin 1862 (version 4597b65) : 141 pages avant. Depuis le constat du 1er janvier 1863 (140 pages), R10 a ajouté la **Chaîne de prix** (Économie › Production et coûts, gardée comme page : elle porte sur les biens produits). La structure est écrite dans `MINISTRIES` (`data_institutions_publiques.js`), page par page, sans découpage automatique.

| Ministère | Avant | Après |
|---|---|---|
| Économie | 21 | 13 |
| Finances | 17 | 11 |
| Commerce | 16 | 11 |
| Agriculture | 15 | 5 |
| Relations extérieures | 13 | 8 |
| Mines | 11 | 5 |
| Industrie | 10 | 4 |
| Intérieur, Recherche, Transports, Veille économique, Travaux publics, Santé, Défense | 38 | 38 |
| **Total** | **141** | **95** |

Écarts avec le découpage ci-dessus : l'Économie compte 13 pages et non 12 (la Chaîne de prix en plus). Les Séries sont une page où le thème se choisit (boutons en tête) ; l'indice des prix n'est qu'à l'Économie (Comptes de la nation › Panier, alimentation et indice des prix), avec une ligne et un lien aux Finances (Résumé) et au Commerce (Prix). Les directions Commerce « Société nationale » et « Réserve stratégique » forment « Stocks de l'État » ; « Politique commerciale » et « Licences d'importation » rejoignent « Importations ».

Le Résumé de la Défense, de la Santé et des autres ministères sans changement garde ses pages ; le lot R13 ajoutera ses directions dans `MINISTRIES.defense`, sans autre changement.

## Ce qui reste hors de ce lot

L'auteur trouve beaucoup de pages laides (22 novembre) : la refonte visuelle des pages est un chantier à part, qui partira de ce découpage (`docs/PLAN_REPRISE.md`, « Plus tard — Refonte des pages » : la politique commerciale, le catalogue des chantiers, la carte d'une case). Ce lot change la place des informations, pas leur dessin.
