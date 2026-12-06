# V4 : état des lieux avant la bourse (6 décembre 2026)

Statut : **état des lieux du code, aucune décision nouvelle.** Il sert à écrire les consignes de la phase 1 (V4A-1a, V4A-1b : tous les acteurs existants passent par contrat) et de la phase 2 (export, construction, distribution). Fait par la session maîtresse en lisant `sim_market.js`, `sim_logistics.js`, `sim_production.js`, `sim_reserve.js`, `sim_enterprises.js`, `sim_trade.js`, `sim_households.js`.

## 1. Les 10 acteurs de l'arrivée

Ce que la mise à jour vise (`V4_FLUX.md`, décisions du 28 novembre au 6 décembre), et qui joue ce rôle aujourd'hui.

| # | Acteur final | Rôle à la bourse | Qui le fait aujourd'hui |
|---|---|---|---|
| 1 | **Population** (ménage type par bourg) | aucun : elle achète au détail chez les commerçants | les ménages agrégés (`sim_households.js`) ; matériaux du logement chez les marchands de matériaux ou au comptoir de la Société |
| 2 | **Commerçants** | aucun en direct : ils passent leurs ordres à la centrale de ville | les commerçants individuels, qui achètent dans les entrepôts aux producteurs ou à la Société (`merchantBuyFromProducers`, `merchantBuyFromSnd`) |
| 3 | **Centrale d'achat de ville** | acheteuse (demandes) | **n'existe pas** : à créer (refonte, après la phase 1) |
| 4 | **Unités de production** | vendeuses (offres) et acheteuses d'intrants (demandes) | les sites des entreprises publiques et des sociétés privées (`sim_production.js`) |
| 5 | **Société nationale d'importation** | vendeuse (offres) | la Société nationale de distribution, qui importe (`sndForecastImports`, `placeImport`) et vend (`sndSell`, `sndPrice`) |
| 6 | **Réserve nationale** | acheteuse et vendeuse | la réserve stratégique (`sim_reserve.js`) : achète chez les commerçants, libère en vendant à la Société |
| 7 | **Société nationale, exportation** | acheteuse pour les contrats internationaux | **personne** : la logistique de l'État achemine au port, et `sellExport` vend l'invendu des producteurs (sinon le vieux stock de la Société) |
| 8 | **Centrale d'achat public** | acheteuse pour tous les bâtiments de l'État | **personne** : la logistique de l'État livre outils, vivres des camps, savon, biens des essais de recherche, planches des quais ; la Société importe ce qui manque |
| 9 | **Chantiers** | acheteurs de leurs matériaux | chantiers publics : commandes par lots (`projectLots`) livrées par la logistique ; chantiers privés : chez les marchands ; chantiers de district : approvisionnés par la Société |
| 10 | **Bourse de district** | elle apparie, valide, enregistre | **n'existe pas** : à créer (V4A-1a) |

Restent hors des 10 : la **Société nationale de transport** (le transporteur, payé à chaque livraison), le **Trésor**, l'**épargne**, les **pays étrangers** (contrats, accords, prêts remboursés en nature : `deliverInKind`).

## 2. Comment le jeu échange aujourd'hui

Trois mécanismes font presque tout.

**A. La logistique de l'État pousse les marchandises** (`stockTargets` et `logistics`, `sim_logistics.js`). Chaque semaine, l'État fait la liste de ce que chaque dépôt devrait avoir : matériaux des chantiers publics, vivres et eau des camps, intrants des ateliers, outils de tous les sites, bois du logement et des quais, biens des essais de recherche, réserves des entrepôts, stock de sécurité de la politique commerciale, volume des contrats et accords d'export au port. Il comble chaque manque en déplaçant le stock d'un autre dépôt, sinon en important par la Société. Personne n'achète : l'État décide où vont les biens.

**B. La production est expédiée d'office** (`shipSiteOutput`, `outputDestination`, `sim_production.js`). Ce qu'un site produit part par les charrettes de l'État : d'abord aux ateliers voisins qui en attendent, puis à l'entrepôt le plus proche qui a de la place. Le producteur ne choisit pas son client.

**C. On paie quand on prend, au prix national** (`buyGoods`, `buyInput`, `sim_market.js`). Celui qui prend un bien dans un dépôt le paie au **prix du marché national** (`marketPrice`), d'abord à l'entreprise publique du bien, puis aux sociétés privées, dans cet ordre, sur leur « invendu » (`unsold`), puis à la Société. Le vendeur payé n'est pas forcément celui dont la marchandise est dans ce dépôt. S'il ne reste à personne, **la Société facture quand même** (« reste sans propriétaire connu »).

Les autres échanges : commerçants dans les entrepôts qui leur vendent (R2b) ; réserve qui achète chez les commerçants ; export par `sellExport` sur l'invendu des producteurs.

## 3. Ce que la bourse change

| Échange | Aujourd'hui | Avec la bourse |
|---|---|---|
| Intrants d'un atelier | l'État les achemine, l'atelier paie au prix national celui qui est premier dans l'ordre | l'atelier poste une demande (débit, prix maximal, périodicité) ; un contrat avec un vendeur précis ; il paie le prix du vendeur et le transport |
| Production d'un site | expédiée d'office à l'entrepôt le plus proche | elle attend sur son site ou son entrepôt et part vers l'acheteur d'un contrat |
| Propriété du stock | un « invendu » par entreprise, tous sites confondus (une seule entreprise publique par type de site) | un stock par établissement : l'offre part d'un lieu |
| Prix | un prix national par bien | un prix par offre, corrigé du transport ; un couloir de prix par district |
| Bien introuvable | facturé par la Société quand même | pas de contrat : un débit sans preneur, visible |
| Approvisionnement des commerçants | dans les entrepôts, aux producteurs ou à la Société | demandes à la bourse (V4A-1b), puis centrales de ville (refonte) |
| Importation | la Société importe ce qui manque aux cibles de l'État | elle poste ses offres ; ses importations suivent les demandes sans preneur |
| Réserve | achète chez les commerçants, libère à la Société | demandes et offres à la bourse |
| Export | l'État achemine au port, `sellExport` paie l'invendu des producteurs | une demande par contrat international, servie par des contrats avec les producteurs (phase 2 : centrale d'export) |
| Bâtiments publics | livrés par la logistique de l'État | demandes à la bourse (V4A-1b), puis centrale d'achat public (refonte) |
| Chantiers | lots commandés à la Société, livrés par la logistique | chaque chantier poste ses demandes (V4A-1b), puis autonomie complète (phase 2 : construction) |

## 4. Ce qui va bloquer

1. **La propriété par site n'existe pas.** L'invendu est compté par entreprise (une seule entreprise publique pour toutes les palmeraies publiques, par exemple), pas par dépôt. La bourse exige qu'une offre parte d'un lieu. Il faut d'abord que chaque tonne en dépôt appartienne à un établissement précis (`settleStateUse` fait aujourd'hui le rapprochement inverse). C'est la première marche, et la migration des parties en cours en dépend.
2. **Un seul prix national.** Toute la chaîne des prix (lot R10 : prix sur le stock, marges, arrêt sur la marge des sites) lit `marketPrice(g)`. Une offre a besoin de son propre prix, et une demande d'un prix maximal. Il faut décider d'où ils viennent sans refaire le moteur de prix.
3. **Les manques cachés vont apparaître.** Aujourd'hui, la Société facture un bien même quand personne ne l'a, et l'État déplace n'importe quel stock vers n'importe quel besoin. Avec des contrats, un besoin sans vendeur reste sans marchandise. Des ateliers vont tomber au chômage technique et des chantiers vont attendre là où le jeu masquait le problème. C'est voulu (on voit la cause), mais la partie jouée va se dégrader au début.
4. **La logistique de l'État pousse, la bourse tire.** `stockTargets` et `logistics` font environ 600 lignes et portent dix sortes de besoins. Chacun doit devenir une demande d'un acteur, sinon les deux systèmes se battent pour le même stock. Tant qu'un besoin n'est pas branché, il garde l'ancien chemin, sur ce qui reste après les contrats.
5. **Les délais.** Aujourd'hui, le bien est pris tout de suite. Avec la bourse, il faut une semaine pour l'appariement, puis le trajet. Les biens périssables (lait, noix de palme) et les ateliers à petit stock tampon vont souffrir.
6. **Les caisses des entreprises publiques.** En État entrepreneur, le Trésor avance la paie quand la caisse est vide. La règle de solvabilité (« une demande seulement si la caisse couvre un mois ») bloquerait les ateliers publics. Il faut une règle : le Trésor avance aussi les achats d'intrants, ou la demande se poste quand même.
7. **Les licences d'importation** sont attachées aux besoins de la logistique (`lic`). Une demande sans preneur qui déclenche une importation doit garder ce contrôle.
8. **Les ports.** Ils saturent déjà après 10 à 15 ans de partie (l'auteur, 5 décembre). Avec des contrats, l'export ne peut plus vider un port en puisant dans tous les dépôts : à mesurer dès la phase 1, à traiter en phase 2 avec l'export.
9. **La lenteur.** Un appariement chaque semaine sur tous les biens, offres et demandes s'ajoute à une partie déjà lente sur la durée. À mesurer dès V4A-1a.
10. **Les pages.** Beaucoup de pages lisent l'invendu et le prix national : elles devront lire les contrats et les prix de la bourse.

## 5. Ordre qui en découle

- **V4A-1a** commence par la propriété par établissement et le prix d'une offre (points 1 et 2), puis la bourse et le commerce entre unités de production.
- **V4A-1b** branche, un par un, les dix besoins de `stockTargets` et les autres échanges (commerçants, Société, réserve, export, bâtiments publics, chantiers), chacun avec sa logique d'aujourd'hui, et retire l'achat au prix national et la facturation sans marchandise.
- **Phase 2** corrige ce que les points 3, 5 et 8 auront montré : export (et ports), construction, distribution.
- **Décisions de l'auteur (6 décembre)** : vendre une semaine en avance (point 5) ; avances mensuelles des entreprises publiques (point 6) ; mieux bâtir les ports, avec l'export en phase 2 (point 8) ; la bourse remplace les boucles lourdes au lieu de s'y ajouter (point 9). Voir `PLAN_REPRISE.md`, section V4A-1. Licences (point 7) : un besoin du pays que personne ne vend est importé automatiquement par la Société d'importation, sans licence. Aussi : revoir le stock d'outils des sites (cible qui saute avec l'origine des outils) ; V4A-1c crée la centrale d'achat public, la centrale de ville et la centrale d'export ; la vitesse se mesure sur la partie de l'auteur (Supabase, 1870). Prix (point 2) : proposition de la session maîtresse sans objection.
