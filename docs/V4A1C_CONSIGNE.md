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
