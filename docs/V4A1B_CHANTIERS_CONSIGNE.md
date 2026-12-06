# V4A-1b-chantiers — Les chantiers achètent leurs matériaux à la bourse (consigne du 6 décembre 2026)

Statut : **écrite, pas lancée.** À lancer quand V4A-1c et V4A-1p sont vérifiés et en ligne, et que les corrections de l'enquête (faillites, famine de 1862, calcaire des chantiers) sont faites. Mêmes fichiers que la bourse : rien en parallèle.

**Décisions de l'auteur, à ne pas redemander**
- 6 décembre : « par après, ce sera les chantiers de construction » ; chaque chantier, **public, privé ou de district**, poste ses demandes de matériaux à la bourse et les paie avec son financement (fiche 9 de `docs/V4_FLUX_FICHES.md` ; `docs/V4_FLUX.md`, « Les 10 acteurs », point 9 : « autonomes ; ils reçoivent leur financement et achètent eux-mêmes »).
- « Personne ne garde les anciens chemins » : les lots commandés à la Société (`projectLots`, `lotHeld`, `lotCovered`) et l'acheminement d'État des matériaux disparaissent, sans repli.
- Un besoin sans vendeur dans le pays est importé automatiquement par la Société d'importation, sans licence (règle de V4A-1a, `bourseNeeds`).
- Prix : règle de V4A-1p (chacun fixe son prix, ±1 % par semaine, entre ses bornes) ; marge de toute société publique : 10 %.

**À faire**
1. **Le chantier est un acheteur de la bourse** (comme un site de centrale : `sim_centrales.js`), un par projet actif, à son dépôt. Pour chaque matériau, il publie une demande : débit = ce que son calendrier consomme (`projectPlan`), avec un tampon de `LOGISTICS.lotCoverWeeks` semaines ; échéance = la date où la phase en a besoin ; prix maximal selon V4A-1p, borne = la parité import pour un chantier public ou de district, le prix du devis pour un chantier privé.
2. **Solvabilité** : il ne signe que ce que son financement couvre (budget des Travaux publics et plafond annuel pour l'État, caisse du district, financement reçu pour un privé). Un chantier suspendu faute de fonds ne demande rien (règle actuelle).
3. **Paiement et propriété** : il paie à l'arrivée, sur son financement ; ce qui est arrivé lui appartient jusqu'à consommation ; le transport jusqu'au chantier est à sa charge (charrettes de la Société de transport, tarif actuel).
4. **Sans preneur** : la Société d'importation importe au dépôt du chantier (chemin de `bourseNeeds`), le chantier le lui achète au prix rendu.
5. **Chantiers prévus** : la préparation des objectifs annuels (`planPrepProjects`, matériaux attendus au port d'octobre à décembre) et le segment suivant d'une piste deviennent des demandes anticipées du chantier lui-même, avec une échéance à sa date de début, au lieu d'un stock d'État au port.
6. **Privés** : un chantier privé n'achète plus chez les marchands de matériaux (`buysAtMarket`) : il passe par la bourse comme les autres. Le comptoir de dépannage du logement ne change pas.
7. **Restent tels quels** : les matériaux apportés par la commission (`commissionCover`), les vivres et l'eau des camps (centrale d'achat public), l'avancement et la consommation.
8. **Pages** : la fiche d'un chantier dit, matériau par matériau, ce qui est demandé, signé, en route, sans preneur et pourquoi (prix trop bas, aucun vendeur, importation en cours, fonds) ; la page Bourse a une ligne « Chantiers » ; textes honnêtes, une page tient sans défiler.
9. **Sauvegarde** (`SAVE_VERSION` suivant, migration une fois, ligne au journal) : ce qui est déjà au dépôt d'un chantier ou en mer pour lui lui appartient ; un lot commandé mais pas encore acheté est annulé, et le chantier le redemande à la bourse. Règles du jeu (section des lots de chantier remplacée), carte du code, ligne du bilan.

**Vérifier** : partie jouée avant/après (lot T), dont les semaines de chantiers publics arrêtés faute de matériaux (V4A-1p : 310) et les dates des entrepôts ; aucun chantier arrêté sans qu'une cause soit dite ; audit à 0 sur 5 ans sans joueur ; la sauvegarde `sauvegardes/rasi-1870-01-02.json` se charge, 10 semaines, audit à 0 ; vitesse d'une semaine avant/après ; plafond des Travaux publics respecté. Ports de test 8850 à 8859.
