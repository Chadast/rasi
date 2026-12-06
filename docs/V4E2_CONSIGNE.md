# V4E-2 — La Société n'importe que le déficit, la réserve lisse le marché (consigne du 6 décembre 2026)

Partie 1 de la V4. Lot après V4E (en ligne : `904d1ea`, VERSION 20261332). Règles discutées avec l'auteur le 6 décembre : à coder telles quelles, ne pas les redemander.

**Constat** : la Société de distribution est un gouffre. Elle importe sur la prévision de ses ventes, y compris des biens que le pays produit (bois brut entassé au port), et sa caisse finit par bloquer les vivres (famine de 1862 dans la partie jouée de V4E : 57 semaines, au plus bas 32 %).

**Rappels de l'auteur**
- Pas de règle d'urgence nouvelle : le joueur a déjà la commande spéciale et peut recapitaliser la Société.
- Pas de demande anticipée des ateliers (leurs chantiers prennent du retard) : une prévision simple ; au pire, le gouvernement importe en commande spéciale.
- Le logement est privé ; les chantiers achèteront eux-mêmes (lot à venir) : hors de ce lot.

**À faire**
1. **Supprimer l'importation sur prévision des ventes** de la Société (`sim_enterprises.js`, prévision des importations, avec sa garde d'un cinquième du capital). Elle n'importe plus que par les règles 2 et 3.
2. **Bien produit dans le pays** : la Société importe quand le spread de la bourse dépasse le seuil (règle 4) depuis **8 semaines de suite** et que la réserve de ce bien est vide ou n'existe pas. Quantité : le manque mensuel × (1 mois + durée du trajet depuis Bahari).
3. **Bien que personne ne produit dans le pays** (les outils pendant les 20 premières années) : un flux régulier, sans à-coups.
   - Prévision = la demande moyenne de la bourse sur les 3 derniers mois (la demande totale, pas seulement le manque).
   - Stock visé = prévision × (délai réel mesuré sur ses dernières livraisons, de la commande au dépôt de l'acheteur, + 1 mois).
   - Chaque semaine, elle commande le quart de l'écart entre le stock visé et ce qu'elle a (stock + en mer).
   - La première fois qu'un bien est demandé, elle attend un mois pour voir les offres de la bourse.
   - Quand une offre du pays apparaît, le bien passe sous la règle 2.
4. **Réserve à la bourse** (`sim_reserve.js`), suivant le spread de volume de chaque bien.
   - Spread = (volume demandé − volume offert) ÷ volume demandé, sur les 4 dernières semaines.
   - Seuil : **20 %** pour tous les biens, **10 %** pour les vivres.
   - Au-dessus de +seuil, la réserve vend à la bourse juste de quoi ramener le spread au seuil, pas à zéro, au prix de la bourse.
   - En dessous de −seuil, elle achète à la bourse le surplus sans preneur, juste de quoi ramener le spread au seuil, jusqu'à la cible du joueur, au coût moyen du producteur. Elle ne remplit jamais par l'importation.
   - Le déblocage en cas de rupture ou de famine reste tel quel. Le dossier de commande spéciale après 13 semaines introuvable reste tel quel.
   - **Règle actuelle gardée** : pas de réserve sans son agence et son entrepôt par bien. Sans réserve pour un bien, la bourse joue seule et la Société suit la règle 2.
5. **Entrepôt de la centrale d'export** : au premier jour d'une partie neuve, un chantier d'entrepôt près du port pour elle, payé sur son avance du Trésor. À l'achèvement, il lui appartient (`owner: 'exp'`) et ses points de réception y passent. Ancienne partie : la migration lance le chantier si elle n'en a pas.
6. **Pages** : la fiche de la Société dit, bien par bien, pourquoi elle importe ou non (spread, semaines, réserve, prévision, délai mesuré). La page de la réserve montre le spread et ses achats et ventes. Les textes sont honnêtes ; une page tient sans défiler.
7. **Sauvegarde** : `SAVE_VERSION` 56, migration une fois, ligne au journal. Mettre à jour les règles du jeu (Société de distribution, réserve, centrales), la carte du code et la ligne du bilan.

**Vérifier**
- Partie jouée avant (`904d1ea` : 44 rouges, 105 oranges, 18 vérifications ratées, 7 faillites, 202 semaines de chantiers arrêtés faute de matériaux, trésorerie finale 22 618, famine de 57 semaines au plus bas 32 %) et après, ligne à ligne.
- Courbe de la caisse de la Société, avant et après.
- Stock d'outils dans le pays semaine par semaine : pas de yoyo, jamais à zéro hors guerre.
- Le port ne se remplit plus d'importations que personne ne prend.
- Achats et ventes de la réserve s'il y en a une.
- Date de l'entrepôt de la centrale d'export.
- Sans joueur 5 ans, audit à 0.
- Sauvegarde `sauvegardes/rasi-1870-01-02.json` : se charge, 10 semaines, audit à 0, ligne de migration une fois.
- Ports 8850 à 8859.
