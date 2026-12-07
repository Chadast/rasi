# V4-CV — La centrale d'achat de ville (consigne du 7 décembre 2026)

Partie 1 de la V4 (flux). Lot après V4E-2. Conception validée par l'auteur, à ne pas redemander : `docs/V4_FLUX.md` (« La centrale d'achat de ville »), `docs/V4_FLUX_FICHES.md` §3, `docs/V4A1C_CONSIGNE.md` point 2 (jamais codé : `sim_centrales.js:3`). Réglages déjà présents : `CENTRALES.villeName`, `villeMargin` (2 %), `villeStockMonths` (1), `data_bourse.js`.

**Constat** : les commerçants achètent encore aux producteurs et à la Société hors de la bourse (`merchantBuyFromProducers`, `merchantBuyFromSnd`). La demande des ménages n'apparaît donc pas à la bourse, et le spread de V4E-2 ne la voit pas. L'auteur, 7 décembre : « la centrale de ville est une update importante ».

**À faire**
1. **Une centrale par case** qui a au moins un bourg avec des commerçants. C'est une entité publique rattachée au district, sur le modèle des centrales de `sim_centrales.js` : un site acheteur de la bourse, sa caisse, l'avance du Trésor, ce qu'elle possède (`paid`).
2. **Les commerçants lui passent leurs ordres** selon leur logique de réapprovisionnement actuelle, sans refonte. Ils reçoivent leurs marchandises clés en main et la paient au coût rendu + 2 % (achat à la bourse + transport + 2 %, qui paient ses charretiers et son entrepôt). Les achats directs `merchantBuyFromProducers` et `merchantBuyFromSnd` disparaissent. Les ventes au détail aux ménages ne changent pas.
3. **Elle achète à la bourse** la somme des ordres plus de quoi tenir le **stock obligatoire d'un mois** de leurs ventes, fixé par le district, sur la demande estimée.
4. **Son entrepôt** est dans sa case. La première ville l'a dès le premier jour, déjà bâti, à son nom : c'est le vestige de la base arrière (décision du 6 décembre). Une centrale créée plus tard pour une autre case prend un entrepôt existant de sa case, ou passe par l'entrepôt le plus proche jusqu'à ce que la règle d'extension des entrepôts existe. Dis ce que tu choisis.
5. **Distribution** : ses charrettes livrent les commerçants de sa case (navettes hebdomadaires). Sa capacité de distribution dépend seulement des charrettes.
6. **Société d'importation** : elle reste la seule importatrice, avec les règles de V4E-2. La centrale de ville lui achète à la bourse comme tout acheteur.
7. **Pages** : une ligne « Centrales de ville » dans la page Bourse, et une fiche courte par centrale (stock, ordres, ruptures, charrettes, ce qui manque). Textes honnêtes, une page tient sur un écran sans défiler.
8. **Sauvegarde** : `SAVE_VERSION` suivant, migration une fois, ligne au journal qui ne nomme que ce qui existe. Le stock des commerçants reste le leur. Mettre à jour les règles du jeu, la carte du code et la ligne du bilan.

**Vérifier**
- Partie jouée avant (le commit de V4E-2) et après, ligne à ligne.
- La sauvegarde `sauvegardes/rasi-1870-01-02.json` : 26 semaines avant et après, avec le relevé hebdomadaire (skill partie-de-test, partie 5 bis), plus les ventes des commerçants, leurs ruptures et les achats des centrales de ville.
- 5 ans sans joueur, audit à 0.
- Plus aucun achat de commerçant hors de la bourse.
