# Jalons 7 à 9 – Rasi

À placer dans `docs/`. Ce document complète le `CLAUDE.md` : **les règles de travail du CLAUDE.md restent valables** (vanilla, pas de dépendance, une étape à la fois, validation à la fin de chaque jalon). Les six premiers jalons sont faits ; ce document définit les trois suivants.

**Fil conducteur** : on fait grandir l’économie petit à petit. Aujourd’hui, l’État est presque le seul acheteur du pays : ses entreprises publiques lui vendent, il les paie, l’argent tourne en rond. Les jalons 7 à 9 créent une économie hors de l’État, un marché du travail et des débouchés extérieurs.

Toutes les valeurs chiffrées sont des valeurs de départ, à régler en jouant. Les mettre dans `data.js`.

---

## Jalon 7 – L’économie hors État

### 7.1 Ménages et commerçants (agrégés)

On ajoute deux secteurs privés, **chacun agrégé en un seul acteur** pour ce jalon (les groupes viendront au jalon 8).

**Les ménages**
- **Revenus** : tous les salaires versés (administration, entreprises publiques, chantiers), plus les revenus des commerçants et des propriétaires.
- **Dépenses**, dans cet ordre de priorité, en part du revenu :

| Poste | Part | Ce qui est acheté |
|---|---|---|
| Loyer | 30 % | Versé au secteur des propriétaires (agrégé, en attendant le logement) |
| Alimentation | 45 % | Vivres (`food`) : production locale d’abord, importations par les commerçants ensuite |
| Énergie | 5 % | Bois de chauffe (`rawWood`), local |
| Vêtements, savon, divers | 10 % | Nouveau bien importé : **biens de consommation** (`consumerGoods`, caisses, 0,05 t, prix mondial 20) |
| Mobilité | 5 % | Revenu des charretiers (secteur privé agrégé) |
| Épargne | 5 % | Alimente la **réserve privée**, qui servira à la dette locale |

- **Cascade de compression** si le revenu ne suffit pas : on réduit d’abord la mobilité, puis l’énergie, enfin l’alimentation. Afficher la couverture alimentaire (part du besoin couverte).
- Les inactifs et les sans-emploi n’ont pas de salaire : ils vivent sur l’épargne des ménages tant qu’elle existe.

**Les commerçants**
- Ils **importent les biens de consommation** et les vivres manquants, et **paient les droits de douane**.
- Ils **achètent aux entreprises publiques au prix du marché** pour revendre aux ménages, avec une marge de 8 %.
- Leur marge est un revenu privé, imposable.

### 7.2 Prix et fret par route

- **Prix du marché intérieur = parité importation** : prix mondial + fret de la route + droits de douane + transport terrestre jusqu’au dépôt. C’est le prix auquel les entreprises publiques vendent, à l’État comme aux commerçants.
- **Le fret se calcule par route** (remplace `IMPORT.freightPerTon: 5`) : frais fixes de chargement + coût lié à la distance.

| Route | Mode | Délai indicatif | Fret indicatif par tonne |
|---|---|---|---|
| Visiwani | Mer, tout proche | 1 semaine | 6 |
| Bahari | Mer, lointain | 4 semaines | 22 |
| Irin | Mer, lointain | 6 semaines | 28 |
| Marché lointain | Mer | 7 semaines | 30 |
| Agba, Aarin, Miji | Terre, par un poste frontière | Selon la distance | 10 à la frontière + transport terrestre dans Rasi |

- **Transport terrestre** : environ **0,7 par tonne et par kilomètre** en charrette. Conséquence voulue : pour un site du nord (plateau, avant-poste), importer par la frontière nord est souvent moins cher que par le port.
- **Importer par le nord** n’est possible que si un **poste frontière** (avant-poste) existe sur la route.
- **Exportations** : prix « départ port » (FOB), fret payé par l’acheteur. Un produit lourd et bon marché ne s’exporte qu’à courte distance ; un produit de valeur s’exporte loin.

### 7.3 Entreprises publiques et comptabilité

- Les sites d’un même type restent regroupés en **une entreprise publique par thème**, mais chaque entreprise a désormais :
  - **sa propre trésorerie**, distincte du Trésor ;
  - un **capital de départ** versé par le Trésor à sa création (fonds de roulement : trois mois de salaires de ses sites) ;
  - des **salaires payés sur ses propres recettes**, et non plus par le Trésor chaque semaine ;
  - des **ventes au prix du marché** : à l’État (chantiers), aux commerçants, à l’export.
- **Dividende** : un taux réglable dans le bureau des Finances (50 % par défaut) des bénéfices remonte au Trésor chaque mois.
- **Pertes** : si la trésorerie d’une entreprise tombe à zéro, un dossier de **subvention** arrive au ministère des Finances. Refusé, les salaires ne sont plus payés et les ouvriers partent.
- **Comptes de chaque entreprise** : production valorisée (théorique), **ventes encaissées**, **stock invendu** (qui n’est pas un revenu), salaires, intrants, transport, usure des outils, **marge réalisée**, trésorerie, dividendes versés.
- **Vue consolidée** dans le bureau des Finances : Trésor et entreprises publiques ensemble, **sortie d’or** (importations payées à l’étranger), **entrée d’or** (exportations), balance commerciale.

### 7.4 Production

- **Productivité revue à la baisse** : exploitation forestière 9 t par ouvrier et par mois (au lieu de 14) ; carrière 12 t (au lieu de 20) ; ferme vivrière inchangée (0,45 t).
- **Scierie mécanique retirée** (c’est déjà une industrie, trop facile pour un État naissant). Remplacée par le **sciage artisanal** (scieurs de long en fosse) : équipe de 1 N et 1 Q, 10 t de bois scié par mois, 1,5 t de bois brut par tonne. La scierie mécanique reviendra plus tard par un PPP ou la technologie.
- **Palmeraies** : nouvelles cases à palmiers dans les basses terres humides (bords de lagune, vallée du fleuve), générées par la carte. Exploitation par cueillette et pressage : **60 kg d’huile de palme par ouvrier et par mois**, prix mondial **1 700 la tonne**. Produit d’exportation, vendu aussi en petite quantité aux ménages.

### 7.5 Budget de l’État

- **Administration minimale active dès le départ**, payée dès 1860 : Trésor, douane au port, préfecture de la capitale, poste de police. Le cadastre s’ajoute en an 2, l’état civil et le dispensaire en an 3, selon le cahier des charges.
- **Nouvelles recettes** :
  - **droits de douane à l’importation** : 8 % de la valeur, réglable de 0 à 20 % dans les Finances ;
  - **droits à l’exportation** sur les produits de valeur (huile de palme) : 3 % ;
  - **droits de quai** : 1 par tonne déchargée ;
  - **dividendes** des entreprises publiques ;
  - impôt sur les revenus (10 %, salaires et bénéfices privés), **collecté seulement dans les cases administrées** (selon la couverture) ;
  - dotation de la commission (déjà en place).

### 7.6 Interface

- **Journal des chantiers** : lisible, daté, filtrable par projet, visible dans la fiche de chaque projet.
- **Décision de garder ou démonter un camp** : devient un **dossier** des Travaux publics, qui affiche les conséquences : garder (coût d’entretien mensuel, futur hameau possible) ou démonter (part des matériaux récupérés).

### Critères de validation du jalon 7

1. Les ménages dépensent leurs revenus selon le panier, et les commerçants importent ce qui manque en payant les douanes.
2. Une entreprise publique vend aux commerçants : de l’argent entre dans le pays sans venir du Trésor.
3. Les comptes distinguent marge théorique et marge réalisée ; la vue consolidée montre la sortie d’or.
4. En 1860, une exploitation forestière et une carrière bien reliées au port battent l’importation ; un site mal relié perd de l’argent ; les outils restent moins chers importés.
5. Avec l’administration minimale active, les premières années sont déficitaires mais tenables grâce à la dotation et au stock d’or, et les **douanes deviennent une recette majeure**.
6. Les palmeraies produisent de l’huile exportable.

---

## Jalon 8 – Travail et immigration

### 8.1 Groupes de population

La population passe de l’agrégat aux **groupes**. Pour ce jalon, trois groupes :

| Groupe | Ethnie | Composition indicative |
|---|---|---|
| Fondateurs | Adjedji | Surtout N et Q, quelques D (administration) |
| Travailleurs sous contrat | Wavisiwani | N, hommes seuls, peu de personnes à charge |
| Migrants du continent | Wakulima | N, familles avec beaucoup de personnes à charge |

Chaque groupe a : effectif, actifs par qualification (N, Q, T, D), personnes à charge, revenus, budget (le panier du jalon 7, calculé par groupe), épargne, mécontentement.

### 8.2 Marché du travail

- **Réserve de main-d’œuvre** : les actifs de chaque qualification. L’administration, les entreprises publiques et les chantiers y puisent.
- **Chômage** = actifs sans emploi. Sans salaire, pas d’impôt et pas de consommation ; le mécontentement du groupe monte. Afficher le **taux de chômage** dans le résumé exécutif du Gouverneur et de l’Intérieur.
- **Postes vacants** : si un employeur ne trouve pas d’ouvriers, le blocage est affiché (déjà fait pour les sites ; l’étendre aux chantiers et à l’administration).

### 8.3 Immigration par le ministère de l’Intérieur

- **Supprimer les « équipes d’ouvriers » vendues comme des marchandises** (`teamN`, `teamQ`). Les travailleurs n’arrivent plus que par l’immigration.
- L’Intérieur **ouvre et règle des canaux**, dans son onglet Réformes :

| Canal | Fonctionnement |
|---|---|
| Colons de Bahari | Un navire de colons à intervalles réguliers ; volume selon l’attractivité du pays ; passage subventionné ou non |
| Travailleurs sous contrat de Visiwani | Quota, durée de contrat (2 à 3 ans), salaire contractuel ; retour à la fin du contrat sauf renouvellement |
| Migrants du continent | Spontanés, par la frontière nord ; volume selon l’attractivité |

- **Rien n’arrive par magie** : les arrivants viennent par navire (au port) ou à pied (au poste frontière).
- **Attractivité** : calculée à partir des postes vacants, des salaires comparés à ceux de l’origine, du logement disponible et de la sécurité. Affichée dans le résumé exécutif de l’Intérieur, avec ses composantes.
- **Logement** : chaque arrivant a besoin d’une place (logements bâtis par les projets d’urbanisme, ou camps). Sans place, il s’installe en **habitat précaire** : mécontentement et risque sanitaire en hausse.

### Critères de validation du jalon 8

1. Les trois groupes existent, avec leurs actifs, leurs personnes à charge et leur budget propre.
2. Le chômage apparaît quand il y a plus d’actifs que d’emplois, et fait baisser recettes et consommation.
3. On ne peut plus acheter d’ouvriers ; on ouvre des canaux d’immigration à l’Intérieur.
4. Les travailleurs sous contrat repartent à la fin de leur contrat.
5. Le manque de logement produit de l’habitat précaire.

---

## Jalon 9 – Missions commerciales et export

### 9.1 Les missions

- Lancées depuis le bureau des **Relations extérieures**. Pour ce jalon, seulement l’objectif **commerce** (trouver des acheteurs et des fournisseurs).
- **Destinations** : Visiwani, Bahari, Irin, Agba, Aarin, Miji, marché lointain.
- **Coût** : un envoyé D (400 par mois) et deux assistants Q (160 chacun), plus le voyage et les frais de représentation.

| Destination | Durée indicative | Coût total indicatif |
|---|---|---|
| Visiwani | 1 à 2 mois | 1 500 à 2 500 |
| Agba, Aarin, Miji | 1 à 2 mois | 1 500 à 3 000 |
| Bahari, Irin | 4 à 6 mois | 6 000 à 9 000 |
| Marché lointain | 5 à 7 mois | 8 000 à 10 000 |

- **Limite : le nombre de diplomates.** Un seul envoyé au départ ; en recruter d’autres coûte (salaire D permanent).

### 9.2 Ce que rapporte une mission

- Chaque destination a une **table cachée** de ce qu’elle achète et vend (produits, volumes, prix). La mission en révèle une partie : ses rapports sont **véridiques mais sélectifs** (une à trois offres, jamais toute la table).
- Une **offre** précise : acheteur ou fournisseur, produit, volume maximal par mois, prix, durée, conditions (préférence, exclusivité).
- **Sans mission, pas de contrat.** Les contrats actuels (`TRADE` / `buys`) ne deviennent disponibles qu’après une mission réussie vers le pays concerné.
- Une mission peut aussi trouver des **fournisseurs** moins chers pour les importations.

### 9.3 Les contrats

- Un contrat signé crée des **expéditions régulières**, par la route correspondante (fret du jalon 7).
- **Ne pas livrer** le volume promis entraîne une pénalité et dégrade la **relation** avec le pays (un score simple par pays, affiché aux Relations extérieures).

### 9.4 Les marchés de départ (tables cachées, à régler)

| Pays | Achète | Vend |
|---|---|---|
| Visiwani | Bois brut, bois scié, calcaire, vivres (importe presque tout) | Biens de consommation, sel |
| Bahari | Huile de palme, plus tard gomme et tabac | Outils, biens de consommation, fer |
| Irin | Huile de palme | Fer, outils (moins chers, mais loin) |
| Miji | Bois brut, calcaire | Biens de consommation, vivres |
| Agba, Aarin | Petits volumes selon leurs besoins | Vivres, bétail |
| Marché lointain | Huile de palme | Biens de consommation |

### Critères de validation du jalon 9

1. Une mission part, dure, coûte, et revient avec une à trois offres.
2. Un contrat n’est possible qu’après une mission réussie.
3. Les exportations de produits lourds ne sont rentables que vers Visiwani ; l’huile de palme est rentable vers les marchés lointains.
4. Une livraison manquée coûte une pénalité et dégrade la relation.

---

## Plus tard (pour situer, ne pas coder maintenant)

- **Jalon 10 – Ports et logistique** : agrandissement des ports (quais), nouveaux ports, OPEX et droits de quai par port.
- **Jalon 11 – Production** : agrandissement des sites par projet, pêche, prospection en deux niveaux (reconnaissance bon marché, étude détaillée coûteuse avec un géologue).
- **Jalon 12 – Réalisme des chantiers** : phase d’études avec un ingénieur, deux saisons des pluies (environ avril-juillet et septembre-novembre), aléas (fièvres, accidents), quantités de travail recalibrées.
- **Idée pour plus tard** : plus les techniques avancent, plus les bâtiments deviennent élaborés et chers.
