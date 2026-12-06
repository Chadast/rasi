# V4E-2 — Import urgent d'État, entrepôts des deux centrales dès le départ (consigne du 6 décembre 2026)

Partie 1 de la V4. Lot correctif après V4E (en ligne : `904d1ea`, VERSION 20261332). Conception : `docs/V4_ENTREPOTS.md`, consigne précédente `docs/V4E_ENTREPOTS_CONSIGNE.md`.

**Constat (partie jouée de V4E, 1860-1863)**
- Famine du 1er décembre 1861 au 28 décembre 1862 (57 semaines, au plus bas 32 %) : la caisse de la Société de distribution passe sous le cinquième de son capital qu'elle garde (`sim_enterprises.js`, prévision des importations : « elle garde un cinquième de son capital pour l'État ») et ses importations de vivres sont bloquées (« caisse de la Société insuffisante »).
- La centrale d'achat public garde 81 t de bois brut (logement) **au port** : tant que le premier entrepôt de la capitale n'est pas bâti, `capitalDepot()` (`sim_centrales.js`) retombe sur `portDepot()`.
- La centrale d'export n'a pas d'entrepôt : elle passe par le port.

**Décisions de l'auteur, à ne pas redemander**
- 6 décembre : « une solution, c'est l'import urgent d'État » contre la famine.
- 6 décembre : « la centrale d'export lance son chantier au lancement de la partie ».
- Décisions de V4E inchangées (chaque entrepôt a un propriétaire, port en transit, production sur les sites).

**À faire**
1. **Import urgent d'État (vivres)** — règle proposée par la session maîtresse, à coder telle quelle : quand la couverture alimentaire des ménages est sous 100 % et que l'importation de vivres de la Société est bloquée par sa caisse, l'État fait une importation urgente de vivres. Le Trésor avance à la Société exactement le coût de cette importation (prêt sans intérêt, compté comme tel dans les comptes des deux) ; la Société commande (elle reste la seule importatrice), reçoit, vend aux commerçants comme d'habitude, et rembourse l'avance sur ses ventes avant tout dividende. Quantité : le manque des ménages sur le délai d'importation plus le tampon habituel (`D.coverWeeks`), pas plus. Le Trésor ne prête que ce qu'il a ; s'il n'a rien, la fiche le dit. Une ligne au journal à chaque import urgent (quantité, coût, avance) ; la page de la Société montre l'avance en cours. Aucun transfert gratuit : l'audit le confirme.
2. **Entrepôt de la centrale d'export** : au premier jour d'une partie neuve, un chantier d'entrepôt près du port est lancé pour elle (payé par elle sur son avance du Trésor, comme ses achats), en priorité normale ; à l'achèvement, l'entrepôt lui appartient (`owner: 'exp'`) et ses points de réception y passent. Avant, le port en transit (règle actuelle). Ancienne partie : la migration lance le même chantier si elle n'a pas d'entrepôt.
3. **Entrepôt de la centrale d'achat public** : vérifier quand le premier entrepôt de la capitale est bâti dans une partie neuve (plan de 1860). Tant qu'il n'existe pas, ce qu'elle achète ne s'entasse pas au port : il va directement au chantier ou au bâtiment public qui le demande (flux tendu, transport payé par elle) ; seul le reliquat attend au port. Dire dans le compte rendu à quelle date son entrepôt existe et combien de tonnes elle a gardées au port avant.
4. **Bois brut importé que personne ne prend** : diagnostiquer pourquoi la Société importe du bois brut pour les scieries alors qu'elles sont pleines (`bourseNeeds`) ; corriger seulement si c'est simple et sans toucher aux autres biens, sinon le dire. Ne pas refaire la rustine « ne pas importer quand un stock invendu existe ailleurs » (elle vidait le Trésor).
5. Sauvegarde : `SAVE_VERSION` monte (56), migration une fois, ligne au journal qui ne nomme que ce qui existe. Règles du jeu (section Société de distribution, centrales), ligne du bilan.

**Vérifier** : partie jouée avant (`904d1ea` : 44 rouges, 105 oranges, 18 vérifications ratées, 3 famines, 7 faillites, 202 semaines de chantiers arrêtés faute de matériaux, trésorerie finale 22 618, famine de 57 semaines au plus bas 32 %) et après, ligne à ligne. Attendu : la famine de 1862 revient à des épisodes courts (au plus bas 57 à 75 % comme avant la bourse, `c6bc265`) ; le port ne garde plus le bois de la centrale ; l'entrepôt de la centrale d'export est bâti et sa date est dite. Sans joueur 5 ans, audit à 0. Sauvegarde `sauvegardes/rasi-1870-01-02.json` : se charge, 10 semaines, audit à 0, ligne de migration une fois. Ports 8850 à 8859.
