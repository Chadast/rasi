# V4E — Chaque entrepôt a un propriétaire (consigne du 6 décembre 2026)

Partie 1 de la V4. Lot qui remplace les rustines de V4A-1r : les corrections de la bourse ont montré que le défaut de fond est l'entrepôt partagé (le port plein de bois brut que personne ne prend, la marchandise d'une centrale prise et payée à un autre, l'évacuation qui fait sauter la possession des vendeurs). Base : `60eae3d` (V4A-1c, 1p, 1q, 1r A et B). Conception : `docs/V4_ENTREPOTS.md` (à lire en entier).

**Décisions de l'auteur, à ne pas redemander**
- « Si tout le monde a des entrepôts, le port ne devrait plus se remplir. » Les entrepôts publics partagés **disparaissent** : chaque entrepôt a un propriétaire, et lui seul y met et y prend.
- Producteurs : leur stockage de site, dont la capacité croît de **25 % de la capacité initiale par niveau** (60 t, 75 t, 90 t…) ; site plein : « ils virent et ne surproduisent pas » (chômage technique de V4A-1q) ; plus tard, les groupes bâtiront des entrepôts.
- Société d'importation (aujourd'hui la Société de distribution, `state.snd`) : ses entrepôts personnels ; elle ne se sert des entrepôts du port qu'au démarrage.
- Centrale d'achat public : son entrepôt à la capitale ; les bâtiments publics n'ont pas de stock (flux tendu, livrés par elle depuis son entrepôt).
- Centrale d'export : son entrepôt près du port.
- Réserve nationale : ses entrepôts de réserve seulement.
- Chantiers : leur stock de chantier sur le site.
- « Pour les propriétaires des entrepôts, je m'en fous de la rétrocompatibilité » : pas de migration fidèle des anciennes parties.

**À faire**
1. **Propriétaire** sur chaque dépôt (`state.depots`) : `cap`, `exp`, `snd`, `reserve`, `port` (transit), `border` (transit), ou le site d'un producteur. Tous les chemins qui lisent les entrepôts (`warehouses()`, `freeStock`, `freeSpace`, `freeStockLogi`, `takesOutput`, `whAccepts`, `byDistanceFrom`, livraisons, ports, `exportSurplus`, `merchantBuyFromSnd`, comptoir de dépannage, `takeMaterials`, achats des commerçants, recherche, remboursement en nature `sim_diplomacy.js:347`) ne voient que les entrepôts de l'acteur pour qui ils travaillent. Le registre de possession par entrepôt partagé (`z.paid` mêlé au stock, invendu des producteurs rangé dans un entrepôt public) disparaît, ainsi que le « rapprochement » de `centralesWeek`.
2. **Attribution** (partie neuve) : le premier entrepôt bâti à la capitale en 1860 est celui de la centrale d'achat public ; les autres entrepôts publics existants ou bâtis par le plan sont à la Société ; la centrale d'export prend un entrepôt annexe des docks s'il existe, sinon passe par le port en transit et son entrepôt se met en chantier (Commerce) à son premier contrat d'export.
3. **Producteurs** : la production reste sur le site (capacité selon le niveau) ; la bourse expédie du site vers l'acheteur ; plus de dépôt de l'invendu dans un entrepôt public.
4. **Port** : zone de transit. Une marchandise déchargée part chez son propriétaire (Société, centrale, chantier) ; le port n'est le stock de personne (sauf la Société au démarrage, tant qu'elle n'a pas d'autre entrepôt). Les surestaries viendront avec le lot des ports (L1) : pas ici.
5. **Textes** : la fiche d'un entrepôt dit à qui il est ; un blocage dit « entrepôt de X plein » ; textes honnêtes.
6. **Sauvegarde** : `SAVE_VERSION` monte ; une ancienne partie se charge avec une attribution simple (règle 2 appliquée telle quelle) ou est refusée avec un message clair : choisir le plus simple et le dire.
7. Règles du jeu (sections logistique, entrepôts, bourse), carte du code, ligne du bilan.

**Vérifier** : partie jouée avant (`60eae3d` : 50 rouges, 90 oranges, 31 vérifications ratées, 310 semaines de chantiers arrêtés faute de matériaux, trésorerie finale 25 194, famines dont 10 semaines début 1862) et après, ligne à ligne ; attendu : le port ne se remplit plus d'un bien que personne ne prend, la famine de 1862 revient au plus au niveau d'avant la bourse (`c6bc265` : épisodes courts, au plus bas 57 à 75 % en 1862), les chantiers arrêtés faute de matériaux baissent. Sans joueur 5 ans, audit à 0. Vitesse d'une semaine avant/après. Si la sauvegarde de 1870 se charge : 30 semaines, sociétés à 6 mois de pertes (31 avec 1q, 11 avant la bourse). Ports 8850 à 8859.
