# V4 : fiches des 10 acteurs (proposition, 28 novembre 2026)

Statut : **proposition de rédaction, à valider acteur par acteur.** Aucun code. Elles suivent le gabarit à six blocs travaillé avec l'auteur (voir `V4_FLUX.md`) : 1. identité et ressources ; 2. capacités ; 3. information (ce que l'acteur voit, ce qu'il ne voit pas) ; 4. projection ; 5. décisions ; 6. exécution et résultats. Ce qui vient d'une décision de l'auteur est repris tel quel ; ce qui est déduit est marqué **(déduit)**.

Règle commune : un acteur possède des **établissements** (lieux physiques) ; une offre ou une demande est toujours rattachée à un établissement, jamais au siège. Une variable est d'**état** (stock, trésorerie, capacité), de **décision** (prix demandé, débit proposé) ou de **résultat** (production effective, livraisons, recettes).

## 1. Population (ménage type, un par bourg)

1. **Identité** : unité de calcul du bourg (environ 1 000 habitants) ; position dans la case, plus tard distance à la mer et aux marchés.
2. **Capacités** : revenu par unité de consommation ; épargne.
3. **Information** : prix de détail chez les commerçants du bourg ; disponibilité des produits. Elle ne voit ni la bourse ni les contrats.
4. **Projection** : aucune (réaction au prix et au revenu du moment) **(déduit)**.
5. **Décisions** : moteur de sensibilité : besoin de base par catégorie, échelle de remplissage, seuils d'entrée selon revenu par unité de consommation et prix relatif, deux passes, ordre entre catégories (`V4_FLUX.md`).
6. **Exécution** : achats chez les commerçants ; consommation par catégorie ; couverture des besoins ; épargne.

## 2. Commerçants

1. **Identité** : commerçants du bourg ; le système existant est réutilisé, les négociants sont supprimés pour le moment.
2. **Capacités** : boutiques ; stock en boutique.
3. **Information** : demande de la population (ventes, ruptures) ; prix de gros payé à leur centrale d'achat de ville.
4. **Projection** : prévision de ventes **(déduit)**, transmise à la centrale de ville.
5. **Décisions** : ordres de réapprovisionnement à la centrale de ville ; prix de détail (marge).
6. **Exécution** : reçoivent leurs marchandises clés en main de la centrale ; vendent à la population ; marge, impôts, trésorerie.

## 3. Centrale d'achat de ville

Fiche validée par l'auteur (`V4_FLUX.md`) : entité publique ; plusieurs bourgs d'une case ; entrepôt central ; capacité d'entreposage et capacité de distribution (charrettes seulement) ; voit les ventes et ruptures des commerçants ; stock obligatoire d'un mois fixé par le district, sur la demande estimée et saisonnalisée ; achète à la bourse du district ; remonte l'information au district et au ministère du Commerce ; livre aux commerçants clés en main.

Variables propres : réseau de commerçants desservis, ventes constatées, ruptures, stock obligatoire, charrettes disponibles.

## 4. Unités de production (vendeuses et acheteuses d'intrants)

1. **Identité** : entreprise publique ou privée ; secteur ; établissements (exploitation, usine, atelier) ; ressource et licence quand il y en a (bois : quantité, durée de vie, licence à vie non transférable).
2. **Capacités** : capacité installée (60 t par mois pour 8 travailleurs, bois) ; capacité mobilisable (personnel et approvisionnements activables) ; production programmée (planning des contrats de vente) ; production effective.
3. **Information** : demandes et offres de la bourse, prix et transactions ; capacités **installées** des concurrents et des clients industriels (pas les capacités effectives) ; contrats d'importation et d'exportation de l'État ; programmes publics.
4. **Projection** : historique du marché, contrats, capacités installées des clients, programmes publics, tendances de prix.
5. **Décisions** : programme d'utilisation (quantités, intrants, main-d'œuvre) ; programme de développement (capacités, anticipation d'une demande industrielle) ; publication d'offres (débit mensuel, prix, durée) ; publication de demandes d'intrants ; **solvabilité** vérifiée dans son propre protocole d'achat.
6. **Exécution** : mobilisation, production, stock, livraison, encaissement ; pour un acheteur d'intrants, stocks tampons amont et aval.

## 5. Société nationale d'importation

1. **Identité** : acteur public ; vendeur à la bourse ; entrepôts.
2. **Capacités** : entreposage ; réception au port ; transport par la Société nationale de transport **(déduit)**.
3. **Information** : demandes non satisfaites des bourses de district ; prix étrangers ; contrats d'importation.
4. **Projection** : besoins du pays à partir des demandes insatisfaites **(déduit)**.
5. **Décisions** : quoi importer, quand, à quel prix de revente ; offres postées à la bourse.
6. **Exécution** : commande, navire, déchargement au quai, douane, vente.

## 6. Réserve nationale

1. **Identité** : acteur public ; entrepôts dédiés.
2. **Capacités** : capacité d'entreposage par produit.
3. **Information** : demande nationale estimée par produit ; stock physique ; prix.
4. **Projection** : demande nationale de six mois.
5. **Décisions** : maintenir un stock cible de **six mois** de demande nationale par produit ; libérer ou reconstituer.
6. **Exécution** : achats de reconstitution à la bourse ou à l'importation ; libérations sur les marchés en pénurie.

## 7. Société nationale, exportation

1. **Identité** : acteur public.
2. **Capacités** : logistique jusqu'au port.
3. **Information** : contrats d'export reçus ; offres des bourses de district.
4. **Projection** : calendrier des livraisons contractuelles.
5. **Décisions** : découper un contrat d'export en ordres locaux répartis sur les bourses ; chercher preneur ; organiser le transport.
6. **Exécution** : paie le transport dans le pays (déduit du prix à l'export) ; livre au port ; encaisse. Les règles propres aux contrats internationaux (seuil de livraison de 80 %, avance, pénalités) restent celles du jeu.

## 8. Centrale d'achat public (nationale)

1. **Identité** : acteur public, une seule centrale nationale ; entrepôt central.
2. **Capacités** : entreposage ; distribution par un réseau de charrettes qu'elle organise elle-même.
3. **Information** : besoins déclarés et consommations des bâtiments publics ; stocks ; offres de la bourse.
4. **Projection** : consommations passées, saisonnalité, nouveaux établissements.
5. **Décisions** : agréger les besoins, publier les demandes à la bourse, programmer les livraisons, répartir en cas de pénurie.
6. **Exécution** : achat, réception, livraison aux bâtiments, suivi des besoins non satisfaits et des dépenses. Les matériaux des chantiers publics n'en font pas partie.

## 9. Chantiers de construction

1. **Identité** : acteur autonome créé par un projet ; établissement = le site.
2. **Capacités** : stock de chantier ; ouvriers.
3. **Information** : calendrier des travaux ; avancement ; offres de la bourse.
4. **Projection** : besoins en matériaux par phase, selon le calendrier **(déduit)**.
5. **Décisions** : demandes de matériaux (débit, échéance, prix maximal) ; **solvabilité** vérifiée dans son propre protocole.
6. **Exécution** : réception sur le site, consommation, avancement, paiement avec le financement reçu.

## 10. Bourse de district

1. **Identité** : une par district ; rattachée au district ; marché local de semaine.
2. **Capacités** : aucune capacité physique.
3. **Information** : toutes les offres et demandes actives du district ; prix corrigés du transport ; contrats enregistrés.
4. **Projection** : aucune ; elle ne décide pas.
5. **Décisions** : aucune décision commerciale ; elle **apparie** : pour chaque offre, toutes les demandes classées par prix corrigé du transport, du prix maximal vers le prix minimal ; **ne vérifie rien** (solvabilité, faisabilité) ; **valide tout contrat** en une seule boucle.
6. **Exécution** : enregistrement des contrats (local, interdistrict, international) ; publication hebdomadaire ; le week-end, marché interdistrict sur les débits résiduels (contrats de 3 mois ou d'un an) ; couloirs de prix observés.

**Gabarits** : une **demande** (demandeur, produit, débit mensuel, prix maximal, établissement de livraison, périodicité, durée d'engagement, durée de vie de l'annonce, date de publication, statut) et une **offre** (vendeur, établissement de disponibilité, produit, débit mensuel, prix demandé, durée d'engagement, disponibilité initiale, durée de vie de l'annonce, date de publication, statut). Pas de demande ni d'offre sans prix. Un **contrat** reprend le débit mensuel, le prix du vendeur, le coût de transport (payé par le receveur), la durée (la plus courte des deux engagements) et la périodicité fixée par l'acheteur.
