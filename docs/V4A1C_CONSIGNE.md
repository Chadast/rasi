# V4A-1c — Les trois nouvelles centrales à la bourse (consigne du 6 décembre 2026)

Section à reporter dans `PLAN_REPRISE.md` (le fichier avait des changements d'une autre session au moment de l'écrire). V4A-1a est en ligne (20261330).

**Décisions de l'auteur, à ne pas redemander**
- 6 décembre : « 1c on crée toutes les nouvelles entités et on les branche : centrale publique, ville et export » ; « les nouveaux d'abord, vu que les entités existantes ont été rewired sur la bourse » : V4A-1c passe **avant** V4A-1b (Société d'importation, réserve, chantiers).
- **Centrale d'achat de ville** : elle dessert **les bourgs de sa case** (une centrale par case qui a au moins un bourg avec des commerçants) ; elle revend aux commerçants au **coût rendu + 2 %** (prix d'achat à la bourse + transport + 2 %, qui paient ses charretiers et son entrepôt).
- Fiches : `docs/V4_FLUX_FICHES.md` §3 (centrale de ville), §7 (exportation), §8 (centrale d'achat public) ; `docs/V4_FLUX.md` (« Les 10 acteurs », « La centrale d'achat de ville », « Règles de la bourse » : l'exportateur paie le transport dans le pays).

**À faire**
1. **Centrale d'achat public** (une seule, nationale, entrepôt à la capitale, acteur public payé par le Trésor) : elle agrège les besoins de tous les bâtiments publics (outils, vivres et eau des camps, savon, biens des essais de recherche, planches des quais, tout ce que `stockTargets` achemine aujourd'hui pour eux), publie ses demandes à la bourse, reçoit, livre aux bâtiments avec ses charrettes, répartit en cas de pénurie. Les matériaux des chantiers publics n'en font pas partie (V4A-1b). Son ancien chemin dans `stockTargets`/`logistics` disparaît.
2. **Centrale d'achat de ville** (une par case, entité publique rattachée au district) : les commerçants de la case lui passent leurs ordres (leur logique de réapprovisionnement actuelle, sans refonte) ; elle tient un stock obligatoire d'un mois de leurs ventes, fixé par le district ; elle achète à la bourse, livre clés en main, revend au coût rendu + 2 %. Remplace l'achat direct des commerçants dans les entrepôts (`merchantBuyFromProducers`, `merchantBuyFromSnd`). Les ventes au détail aux ménages ne changent pas.
3. **Centrale d'export** (la Société nationale, rôle d'exportation) : chaque contrat ou accord d'export devient des demandes à la bourse (découpées par district selon les offres), le transport jusqu'au port payé par l'exportateur ; la livraison au port et les règles des contrats internationaux (80 %, avances, pénalités) ne changent pas. Remplace l'acheminement d'État vers le port et `sellExport` sur l'invendu. Les ports eux-mêmes : phase 2.
4. Pages : chaque centrale a une ligne dans la page Bourse (demandes, contrats, sans preneur) et une fiche courte (stock, charrettes, ce qui manque) ; textes honnêtes.
5. Sauvegarde (`SAVE_VERSION` suivant, migration une fois, ligne au journal), règles du jeu, carte du code, ligne du bilan.

**Vérifier** : partie jouée avant/après (lot T) avec chaque écart expliqué ; 5 ans sans joueur, audit à 0 ; la sauvegarde `sauvegardes/rasi-1870-01-02.json` se charge, 10 semaines, audit à 0 ; vitesse d'une semaine avant/après sur cette sauvegarde ; les exports d'un accord sont livrés au port ; aucun commerçant sans marchandise là où il en avait avant sans qu'une cause soit dite.

# V4A-1p — Chacun fixe son prix à la bourse (juste milieu avant la refonte, décision du 6 décembre 2026)

L'auteur, 6 décembre : « chacun fixe son prix avec des contraintes, c'est le but de cette mise à jour ; trouve un juste milieu avant la mise à jour conceptuelle ». Lot à faire juste après V4A-1c, mêmes fichiers (`sim_bourse.js`, `sim_centrales.js`, `sim_market.js`, `sim_trade.js`).

1. **Le vendeur fixe le prix de son offre**, par établissement (`offer.price`, gardé d'une semaine à l'autre). Départ : le prix intérieur actuel. Chaque semaine, selon le résultat de la bourse : offre entièrement prise → +1 % ; moins de la moitié prise → −1 % ; entre les deux, rien. Bornes : jamais sous son coût variable d'une unité (en dessous, il produit moins : règle actuelle de la marge), jamais au-dessus de la parité import du bien. Périssables : ±10 % (règle actuelle).
2. **L'acheteur fixe son prix maximal**, par demande (`demand.maxPrice`, gardé). Départ : le prix intérieur. Demande servie en entier → −1 % (sans descendre sous le dernier prix payé) ; servie à moins de la moitié → +1 %. Bornes : unité de production : son prix de marge nulle ; centrale d'achat public : la parité import (payée par le Trésor) ; centrale d'export : prix du contrat − 2 % − transport (fixe). Au-delà de la borne, le besoin reste sans preneur et part à l'importation automatique quand personne ne vend dans le pays.
3. **Le prix d'un bien** affiché et lu ailleurs (`marketPrice`) devient, pour les biens échangés à la bourse, la moyenne des prix des contrats signés dans le mois (pondérée par le débit), par district et pour le pays. La règle sur le stock (couverture 4 et 8 semaines, ±1 %) ne reste que pour les biens qui ne passent pas encore par la bourse ; elle disparaît bien par bien à mesure qu'ils y passent. Plancher et parité import inchangés.
4. **Écran Bourse** : par produit, le prix le plus bas, le plus haut, la moyenne des contrats, et la tendance sur 4 semaines ; une offre ou une demande montre son prix et pourquoi il a bougé.
5. Sauvegarde (prix gardés dans les annonces, migration), règles du jeu (la section « Prix sur le stock » dit ce qui reste), bilan.

**Vérifier** : partie jouée avant/après, prix des intrants principaux (bois brut, planches, noix de palme, huile, minerai, fer, outils) semaine par semaine : pas d'oscillation de plus de 5 % aller-retour sur 4 semaines ; aucun prix hors bornes ; audit à 0 ; sauvegarde de 1870, 10 semaines.
