# Bilan des mises à jour de Rasi

Ce fichier suit les mises à jour du jeu depuis le début. À chaque mise à jour vérifiée puis poussée sur `main`, une ligne s'ajoute en tête du **journal** (en bas de ce fichier), dans le même commit, et l'auteur reçoit une notification.

## En chiffres (au 28 novembre 2026)

- **341 mises à jour en 13 jours de travail**, du 8 au 28 novembre 2026.
- Par jour : 11 (8 nov.), 17, 5, 13, 3, 36, 52 (14 nov.), 33 (15 nov.), puis 44 (21 nov.), **100 (22 nov.)**, 5, 6, 16 (28 nov.).
- Depuis le premier bilan (15 novembre) : 186 mises à jour, dont 66 changent le jeu (une ligne chacune au journal) et environ 90 sont des plans et des notes de conception.
- Le code : environ 20 800 lignes, rangées depuis le 21 novembre en 54 fichiers, un par système (au 15 novembre : 15 600 lignes en 4 fichiers).
- En ligne : rasi-chi.vercel.app.

## Le bilan, étape par étape

### 1. Le prototype (8 novembre) : jalons 1 à 6

- Horloge jour par jour (×1 = 100 ans en 40 h), carte de 20 × 20 cases générée, calques, mise en ligne.
- Commandes à l'étranger, navires, déchargement au port, charrettes.
- Le chantier du port et ses six points de validation : ouvriers plafonnés, arrêt et reprise faute de matériaux, échéance, camp et hameau.
- La piste nord-sud par segments d'une journée de marche, camps mobiles, étapes.
- Bureaux et budget : fonctionnement à curseurs, dette locale, arrêt des chantiers en cascade, dossiers des ministères.
- Production locale : exploitation forestière, carrière, scierie.

### 2. L'économie hors État (9 novembre) : jalons 7 à 9

- Avant-poste nord, urbanisme des bourgs, Commission.
- Logistique automatique : chaque besoin servi par l'entrepôt le plus proche, réserves, entrepôts à bâtir avec leur capacité et leurs charrettes.
- Zoom de la carte, vue Chantiers, corps des ouvriers, ferme vivrière, export au prix FOB, entreprises publiques.
- Jalon 7 : ménages, commerçants, prix et routes, entreprises à trésorerie propre, palmeraies.
- Jalon 8 : groupes de population, marché du travail, chômage, immigration, logement.
- Jalon 9 : missions commerciales, offres, contrats, pénalités, relations.
- Puis : missions avec mandat, ports multiples, agrandissement des sites, secteur privé, vue d'une case, stocks utilisés avant d'importer, journal des choix téléchargeable.

### 3. Les finances (10 novembre)

- Crédit de trésorerie, Société nationale de distribution, aucun transfert gratuit entre comptes, budget lisible.
- Pénalités en charge courante, préavis des contrats, « pas de court pour du long », crédit bilatéral, missions étrangères spontanées.
- Dossiers à onglets ; une horloge qui ne peut plus s'arrêter.

### 4. La v2 et la qualité de vie (11 et 12 novembre)

- Quai sauvage, ports par niveaux, cabotage, routes entre deux points, pêche, accords commerciaux, catalogue des chantiers filtrable.
- Plusieurs parties sauvegardées, sauvegarde automatique mensuelle ; PIB par branche.
- Mise à jour v2 : monnaie cohérente (audit chaque semaine), nouvelles chaînes (fer, charbon de bois, briques), logement, contrats entre États, recherche, santé, chefs d'entreprise, Société nationale de transport.
- Interface séparée dans `ui.js` ; charte « carte d'état-major ».
- Qualité de vie, parties A à D : file unique des chantiers, licences d'importation, directions des ministères, dossier papier et tampons rouges, ministères à bâtir et portefeuilles, districts.

### 5. La v2 finale et les patchs (13 novembre)

- v2 finale, lots 1 à 8 : négociation, alertes du Gouverneur, Participations publiques et Transports, modèle de l'espace, ménages réalistes, commerçants individuels, districts nommés, pays voisins et demande extérieure.
- Recommandations des ministres, impôt réglable, séries par thème.
- Prix intérieurs ; commerçants avec parts de marché, entrée et sortie ; licences au pourcentage.
- Patch 2, lots 1 à 9 : prix en semaines de couverture, contractuels de Visiwani, prospection en campagnes, fiche de case au deuxième clic, recherche plus lente, effectifs ajustés aux ventes, export compté dans la demande, renégociation automatique, journal des choix complet.
- Immigration et contrats en cartes, rattrapage des exportations, répartition annuelle de l'excédent des sociétés publiques.

### 6. Avant la v3 et la fondation (14 novembre)

- Correctifs : Commerce qui ne s'affichait plus, exclusivité des contrats, partie figée à la première négociation.
- Contrats d'achat en fourniture régulière, prospection lisible, PIB par produit.
- Défaut du Trésor et chantiers « Suspendu : fonds », plafond annuel des Travaux publics, chantiers privés, personnel de chantier en capital, rapports annuels.
- **v3, lot 1 : la fondation** (bureaux de fortune, navires de la commission, cérémonies et choix fondateurs, Journal officiel) ; doctrine industrielle.
- Ports et entrepôts : démolir, vocation des ports et des entrepôts, entrepôts à part ; politique commerciale par famille ; navigation au clavier.
- « Une information, une page » (lots A à E) : une seule liste des chantiers, entreprises publiques aux Participations, emploi et Plan à l'Économie, Bilan par bien, Structure des coûts, ministères de l'Industrie et des Mines.
- Patch entrepôts, ports et stocks (lots 1 et 2) ; le corps des ouvriers payé au chantier.
- Conception des choix fondateurs, ministère par ministère (documents).

### 7. Les choix fondateurs revus (15 novembre)

- Tampon des sites primaires, vieux stock de la Société nationale exporté en priorité.
- Correctifs : échéances absurdes qui faisaient planter les Chantiers, gel au 1er janvier.
- Choix fondateurs revus : lot 1 textes honnêtes, lot 2 recherche par équipes et par rythme (essais en vrais biens), lot 3 pêche (quotas, repos biologique, bancs de poisson).
- Niveaux des sites : 10 au plus, la forêt suit la politique forestière, la Scie passe-partout.
- Conception : où vivent les gens, objectifs annuels du gouvernement, grands programmes nationaux, forêts.
- Le soir : objectifs annuels (la partie s'arrête chaque 1er octobre, bilan au 1er janvier), comptes annuels des sociétés publiques, la population suit le travail, demande projetée des matériaux de construction, bâtiments prévus pour 10 niveaux, la pierre suit le lieu (briques en ville, calcaire à la campagne), doctrine mixte précisée.

### 8. La reprise de l'archive (21 novembre) : série R

- Audit de l'archive ChatGPT face à la vraie base ; le code est rangé en 52 fichiers, sans rien changer au jeu (R0).
- Départ plus peuplé et plus tendu : 800 colons, 30 caisses d'outils au premier navire, ateliers en briques, ouvrages en calcaire (R1).
- Chaîne commerciale : boutiques et dépôts, quatre commerçants de départ, la place de marché devient la licence (R2) ; bon de commande sur une seule page (R2d) ; fermes protégées de la famine (R2e).
- Financement privé : dossier décidé un mois plus tard, prêt sur 36 mois, tous les sites ouverts au privé ; « bois scié » devient « planches » ; une commande par mer demande un voyage de commande (R3).
- Économies étrangères : un profil par pays, une population et un PIB qui évoluent, la demande et les prix des pays en découlent (R4).
- Élevage et transformation : ranch, abattoir, huilerie, noix de palme ; viande, lait et huile chez les ménages ; Agriculture en trois directions (R5).
- Vivres +5 % et planches à 34 au prix mondial ; outil de test d'une partie de 3 ans jouée à la manière de l'auteur.

### 9. La grande journée (22 novembre) : 100 mises à jour

- Démographie (naissances, décès, enfants qui deviennent actifs à 18 ans), formation des N en Q, contremaîtres à la place des Q permanents (R6) ; l'État démarre avec 200 000.
- Arbres de recherche : 26 améliorations de plus, deux filières neuves, une frise par arbre (R7).
- L'administration consomme, logement en briques en ville, quatre plafonds annuels aux Finances, réserve stratégique nationale ; la famine commence sous 60 % (R8).
- Dotation à 20 % du PIB, bureaux de la Santé et de la Défense, Veille économique, recommandations au seul Gouverneur (R9a).
- Logistique : les commerçants prennent leur stock dans les entrepôts de distribution, chantiers servis par lots de 5 000, navires de 100 t, charrettes achetées au besoin, navires redirigés et surestaries, vocations des entrepôts expliquées (R2b, R2c, R2f, R2g, R2h).
- Prix, marges et régulateurs : page Chaîne de prix, coût variable et coût complet, les producteurs décident sur leur marge, chômage technique au lieu de licenciements, caisse des entreprises publiques en dossiers, signaux privés, biens périssables (R10, parties 1 à 8).
- Les règles du jeu quittent `CLAUDE.md` pour `docs/REGLES_DU_JEU.md` ; conception de la v4 (mise à jour du capital : conglomérats, cessions, valorisation), documents seulement.

### 10. Réglages et pages allégées (23 au 28 novembre)

- État entrepreneur : contremaîtres réglés à la main, sites publics qui produisent même à perte jusqu'à remplir leur stock, paie avancée par le Trésor.
- Premier navire avec 100 t de planches ; le secteur privé n'a plus de quota de chantiers ni de dossiers, l'épargne verse au plus 4 % de sa réserve par mois et 35 % par an.
- Les pays ont un cheptel qui mange des vivres et pèse dans leur PIB, les bœufs sur pied s'échangent avec leurs vivres de voyage (R5b).
- Les ministères passent de 141 pages à 95 : une direction se lit comme un dossier (R11).
- Cadrage de la v4 « flux » : dix acteurs, sensibilité de la population, boucle de décision de chaque acteur (documents).

## Ce qui vient

- **R13, le ministère de la Défense** : consigne complète, en deux sessions.
- **La v4** : les flux (dix acteurs qui décident à partir de ce qu'ils voient), puis la mise à jour du capital (conglomérats, cessions d'entreprises publiques). R12 (commandes groupées des commerçants) y est fondu.
- Plus tard : refonte de pages (politique commerciale, catalogue des chantiers, carte d'une case).

## Journal des mises à jour

La plus récente en haut. Une ligne par mise à jour poussée : la date, puis ce qui change pour le joueur, en une phrase.

- 13/12/2026 · Les Ateliers débordés réagissent selon leur profil (marge, heures supplémentaires, nouveau hall) et ne répondent plus au-delà de 6 mois ; l'Industrie montre le carnet national et fixe un ordre de priorité ; chaque chantier affiche le devis de ses machines ; fermes et palmeraies refaites en capital contre travail, 10 kg de fer par caisse d'outils.
- 13/12/2026 · Les améliorations ont quatre sortes : machine, outils à main, ouvrage à rebâtir (matériaux et chantier) ou changement de procédé (sans marchandise, mais la production baisse d'abord et n'atteint son gain qu'en 12 mois) ; les machines ont une durée de vie et un entretien en outils et planches, et se remplacent usées.
- 13/12/2026 · Un chantier refusé parce que sa machine ne peut pas arriver ne se retente qu'au bout de 6 mois, et les Transports proposent la piste ou la route qui manque ; le bétail s'importe comme les autres biens, et la Société des charrettes ne commande plus de carrosses sans bœufs.
- 13/12/2026 · Les Ateliers et Chantiers achètent eux-mêmes leurs matières à la bourse (la Société de distribution importe ce qui manque), promettent des dates qui tiennent compte des matières et de leurs retards passés, et mettent leurs salaires fixes dans leurs prix : les machines arrivent en 18 semaines au lieu de 25.
- 13/12/2026 · Une machine voyage d'un bloc (sa pièce lourde prend une charrette entière, le reste compte 1,5 fois son poids) et une machine à vapeur demande deux semaines de Q pour chaque semaine de T.
- 13/12/2026 · Chaque amélioration demande une machine par niveau (pressoir, manège, pirogue…), au coût de sa fabrication selon la grille validée ; les Ateliers font deux commandes par hall et les grosses pièces au niveau 3 ; les usines des conglomérats se modernisent selon leur profil et ferment si elles produisent trop cher.
- 12/12/2026 · Les conglomérats ouvrent de nouveaux Ateliers (au bord du fleuve pour les chalands) et bâtissent leurs propres usines d'intrants, toujours intégrées à leur source (scierie avec son bûcheron, fonderie avec sa mine) ; les postes de l'administration comptent sur la case de leur siège.
- 12/12/2026 · L'emploi se compte case par case (la fiche d'une case montre postes, actifs et chômeurs), chaque chantier lance son appel d'offres de machines aux Ateliers, et aucun chantier ne se lance là où ses machines lourdes ne peuvent pas arriver.
- 12/12/2026 · Les améliorations qui ajoutent des machines (presses, treuils, manèges…) les font fabriquer par les Ateliers et Chantiers, et une machine trop lourde pour les charrettes de la case exige une route empierrée, une gare ou un port.
- 12/12/2026 · Les porteurs viennent des chômeurs de la case, le rail suit le tracé d'une piste et ses trains ne partent qu'avec leur charbon, les Ateliers bâtissent leurs halls et gardent leurs ouvriers de façon réaliste.
- 12/12/2026 · Trois Ateliers et Chantiers privés (Visiwani, Bahari, Irin) s'installent au port avec leur capital et fabriquent sur commande les chalands, les wagons et les carrosses ; leurs commandes se lisent au ministère de l'Industrie.
- 12/12/2026 · Le chemin de fer : le ministère des Transports propose une ligne au-delà de 200 t par mois entre deux cases ; une gare par case, une compagnie par ligne, quotas par gare, double locomotive au col.
- 12/12/2026 · Marché du transport : les vivres puis les chantiers passent en premier quand les charrettes manquent (ordre public de priorité possible), le vendeur paie le transport, les retards coûtent 2 % par semaine au fautif, des porteurs prennent les petits colis, les contrats portent des unités entières ; charronnerie et parc à charrettes ; ports fluviaux et chalands sur le fleuve.
- 08/12/2026 — Le privé n'investit plus que si son site sera rentable, a 6 mois de sursis après la mise en service, se défend en difficulté (vente à prix bas, effectif plancher) et ne fait faillite qu'en cessation de paiements.
- 08/12/2026 — Deux robinets du Trésor pour les entreprises publiques, l'exploitation et les agrandissements, chacun avec son plafond ; chaque entreprise peut être débranchée de l'un ou de l'autre (par exemple les fermes des agrandissements).
- 08/12/2026 — Un bouton recapitalise une entreprise publique de 5 000 ; le dividende ne prend plus le fonds de roulement des entreprises ; les fermes nourrissent leurs bœufs de leur propre récolte.
- 08/12/2026 — La fiche d'un chantier ne montre plus le stock des autres comme s'il était à lui : ce qui est à lui, ce qui est en route vers lui, ce qui manque, et à part ce que d'autres ont dans le même entrepôt.
- 08/12/2026 — Les bœufs importés se vendent enfin aux chantiers : un bien qu'aucune route ne vend aujourd'hui est évalué à ce que la Société l'a payé, plus au prix de référence.
- 08/12/2026 — Plus d'eau à livrer : les camps de chantier et de la Défense ne demandent que des vivres.
- 08/12/2026 — Un chantier fini ne perd plus ses matériaux restants : la Société les rachète et rembourse son propriétaire ; un chantier en pause garde les siens ; les commerçants achètent et les exports partent par unités entières.
- 08/12/2026 — Chaque entreprise publique et chaque port ont un compte de résultat mensuel et un coût de revient poste par poste (le journal de caisse est replié) ; chaque autorité portuaire a sa fiche à la Veille, la carte d'un port dit ce qu'il sait faire, et les vignettes de recherche ont toutes la même taille.
- 07/12/2026 — Plus de ports « import » ou « export » : tout port reçoit et expédie, ce qu'il sait faire vient de ses quais et de leurs équipements, et l'autorité portuaire bâtit elle-même un quai de plus, sur ses recettes, quand le sien est saturé.
- 07/12/2026 — Les caisses, sacs et têtes ne voyagent plus qu'à l'unité entière et un voyage prend une charrette entière ; les charrettes portent 50 % de plus ; les chantiers paient jusqu'à 1,5 fois le prix d'un bien importé livré chez eux, tout de suite ; la fiche d'un chantier dit quand les charrettes rendent un bien trop cher au lieu d'annoncer un départ qui n'existe pas.
- 07/12/2026 — Moderniser un site est un petit chantier d’outils payé par son propriétaire, puis 6 mois d’adaptation sans jamais produire moins qu’avant ; la charrue demande 6 bœufs ; une recherche devient le standard après 7 ans ou à 70 % des sites (bâtiments neufs plus chers mais à 100 %) ; l’équipement s’use de 10 % par an ; à partir du niveau 10, chaque niveau coûte 10 % de plus que le précédent.
- 07/12/2026 — Une centrale de ville sans entrepôt travaille en flux tendu (stock visé = une semaine, pas de réserve) ; sa ligne de la Bourse le dit.
- 07/12/2026 — Nettoyage : une fonction morte de la bourse (`takeFromSeller`) retirée ; la partie jouée est identique.
- 07/12/2026 — Une autorité portuaire par port (caisse, droits de quai, liquidations) ; quais et entrepôts se bâtissent sur la caisse de leur propriétaire, le Trésor avance si elle manque ; l’entrepôt quitte le catalogue de l’État.
- 07/12/2026 — Le poste juxtaposé est une entité à caisse : personnel, dédouanement au coût plus 10 %, droits d’attente et saisie comme au port, fiche dans la table des Routes.
- 07/12/2026 — Les indépendants revendent de nouveau leur surplus de vivres aux commerçants de vivres, au prix du marché.
- 07/12/2026 — Commerce terrestre : Agba, Aarin et Miji s’ouvrent par un accord de commerce et un poste juxtaposé (jusqu’à 5 niveaux, 50 t par semaine et par niveau) ; l’avant-poste nord n’ouvre plus de route (sauf Irin) ; une partie ancienne reçoit son poste de niveau 1.
- 07/12/2026 — Entrepôts : un entrepôt de centrale, de la réserve ou de la Société plein à 80 % pendant 8 semaines est agrandi aux frais de son propriétaire ; chaque centrale de ville fait bâtir son entrepôt dans sa case.
- 07/12/2026 — PIB par produit : le différentiel d’export va dans la ligne du produit (« Différentiel d’export : vivres »…), la marge des commerçants se détaille par bien, et un produit se déplie au clic sur ses sources ; les totaux ne changent pas.
- 07/12/2026 · Les outils et les vivres achetés par l'État trouvent vendeur à la bourse (le transport compte dans son enchère), les vivres ne restent plus bloqués au port quand l'entrepôt de la Société est plein, et un chantier ne reste plus bloqué à 99,8 %.
- 07/12/2026 · Tous les échanges de biens passent par la bourse : la Société publie son stock en offres, les centrales, la réserve, les chantiers et les bâtiments publics y achètent ; le comptoir de dépannage disparaît.
- 07/12/2026 · Le quai sauvage revient : 30 planches, 60 t par semaine, la solution intermédiaire avant le quai en bois.
- 07/12/2026 · Remise en ligne, corrigée : la Société de distribution n'achète plus de bois brut à l'étranger tant qu'une forêt du pays existe, elle ne verse plus son trésor au Trésor au bout de six mois, et la centrale d'achat public ne demande plus que ce qui lui manque.
- 07/12/2026 · Nettoyage du code : vingt-quatre fonctions et constantes que plus rien n'appelait disparaissent ; rien ne change pour le joueur (la partie jouée donne exactement les mêmes chiffres).
- 07/12/2026 · Une charrette coûte désormais ce que coûtent son carrosse et ses deux bœufs, et le charroi ce que coûtent son charretier et la ration de ses bœufs (un sac de vivres par bœuf et par mois) ; la partie commence avec 25 charrettes.
- 07/12/2026 · Chaque chantier (public, de district ou privé) achète désormais lui-même ses matériaux à la bourse, pour six semaines de travaux, et les paie sur son propre financement ; la centrale d'achat public et les marchands de matériaux ne s'en occupent plus.
- 07/12/2026 · Quand la Société de distribution n'a plus assez de caisse pour importer, le ministre du Commerce le signale en recommandation prioritaire, chiffre ce qui n'a pas pu être commandé et propose un bouton « Recapitaliser de X » qui verse du Trésor ce qu'il faut.
- 07/12/2026 · Les quais peuvent être équipés par catégorie de biens, le déchargement est facturé au propriétaire de la cargaison, les marchandises oubliées au port paient puis sont vendues à la Société après six mois ; la Société de distribution verse son dividende sans plafond, sur un bénéfice net de toutes ses charges.
- 07/12/2026 · Les ports grandissent par quais de 100 m (150 t par semaine, un chef de quai et douze dockers chacun) ; le nombre de quais d’une case est borné par sa côte, et les Transports bâtissent un quai en bois ou en pierre à la fois.
- 07/12/2026 · Les chantiers publics et de district n’attendent plus de lots de la Société : ils demandent leurs matériaux à la bourse, de quoi couvrir six semaines de travaux, par la centrale d’achat public ; leur fiche dit, matériau par matériau, où en est la demande et pourquoi rien n’arrive.
- 07/12/2026 · Chaque case qui a des commerçants a sa centrale d’achat de ville : les commerçants lui passent leurs ordres et reçoivent leurs marchandises au coût rendu plus 2 %, elle achète à la bourse et tient un mois de stock dans un entrepôt de la ville ; les commerçants n’achètent plus aux producteurs ni à la Société.
- 07/12/2026 · La Société de distribution n'importe plus sur la prévision de ses ventes : elle ne comble que le déficit des biens produits dans le pays (spread de la bourse au-dessus du seuil depuis 8 semaines) et alimente les autres par un flux régulier, sans rien importer qui ne soit compétitif ; la réserve stratégique suit le spread de chaque bien ; le port a 5 niveaux d'entrepôt et chaque centrale, la Société comprise, a son entrepôt de départ ; les fiches de la Société et de la réserve disent pourquoi.
- 07/12/2026 · Retour à la version du 6 décembre : la mise à jour des importations de la Société (20261333) affamait le pays dans une partie neuve dès 1861 ; elle sera remise en ligne une fois corrigée.
- 06/12/2026 — Chaque entrepôt a désormais un propriétaire : le premier entrepôt de la capitale est celui de la centrale d’achat public, les autres sont à la Société de distribution, le port n’est plus qu’une zone de transit où ce qu’elle décharge part à son entrepôt, et la production des sites reste sur place (stockage de 60 t, plus 25 % par niveau) jusqu’à ce que la bourse l’emporte.
- 06/12/2026 · À la bourse, chaque vendeur et chaque acheteur fixe désormais son prix (1 % par semaine selon ce qu’il vend ou obtient, jusqu’à 5 % quand un stock déborde) et le prix d’un bien est la moyenne des contrats du mois, avec la moyenne et la tendance sur la page Bourse ; un atelier plein met ses ouvriers au chômage technique, un ranch embauche selon ses ventes de lait, et au port les vivres déchargent en premier.
- 06/12/2026 · Deux centrales ouvrent à la bourse : la centrale d’achat public fournit les camps, le logement, les quais et la recherche, la centrale d’export achète pour les contrats et accords de vente à l’étranger ; chacune a sa ligne et sa fiche sur la page Bourse.

- 06/12/2026 · Le volet « En ligne » ne montre plus que les parties qui ont des sauvegardes (plus la partie ouverte), la plus avancée en tête, nommées par leur date de jeu avec leur nombre de sauvegardes ; les parties vides sont comptées et masquées.
- 06/12/2026 · Les usines et les ateliers achètent leurs intrants et leurs outils à d’autres unités de production par contrats, publiés sur une bourse par district (nouvelle page Bourse) : le stock appartient à chaque établissement, l’acheteur paie le vendeur, le transport et une commission de 1 pour mille au district.
- 06/12/2026 · Le volet « En ligne » liste toutes vos parties, la partie ouverte en tête : un clic sur l’une montre ses sauvegardes, et on retrouve ainsi sa partie dans un navigateur neuf.
- 05/12/2026 · La capitale est un district dès le 1er janvier 1860 : sa fenêtre de nommage s’ouvre au premier jour, ses loyers de marché vont à sa caisse, et l’État ne bâtit plus bourg, police, dispensaire ni état civil sur son territoire ; chaque district présente en septembre un budget de fonctionnement jamais négatif et demande à l’État la dotation de fonctionnement qui lui manque, votée en octobre avec la dotation d’investissement, et un service fermé ne bloque plus l’ouverture de ceux qui le précèdent.
- 05/12/2026 · Chaque district paie l’entretien des pistes (1 par km et par mois) et des routes empierrées de son territoire avant ses services, et les Travaux publics celui des autres voies ; sans entretien, une piste s’use en un an puis disparaît (plus pâle sur la carte quand elle est usée) ; chaque district trace aussi des pistes de son siège vers les points de son territoire qui n’y sont pas reliés.
- 05/12/2026 · Chaque district ouvre un cadastre dans son état civil (un bureau pour 2 500 habitants), qui enregistre 250 habitants par mois et par bureau ; le district touche 10 % des loyers des logements enregistrés, pris sur les bénéfices des propriétaires, et le budget de septembre compte cet impôt foncier dans ses recettes et le cadastre dans son fonctionnement.
- 01/12/2026 · En État entrepreneur, les contremaîtres (Q) suivent les ouvriers : chaque site public en effectif fixe embauche assez de Q pour encadrer tous ses N (60 N, 2 Q), sans case à régler ; les palmeraies publiques ne perdent plus la moitié de leur production.
- 01/12/2026 · Quand le lien de connexion reçu par e-mail a expiré ou a déjà servi, le volet « En ligne » s'ouvre et dit de redemander un lien, au lieu de ne rien dire.
- 01/12/2026 · Une route empierrée posée sur une piste existante ne fait plus planter la partie : elle attend son calcaire comme tout chantier.
- 01/12/2026 · Les districts bâtissent eux-mêmes leurs bourgs quand une case de leur territoire est pleine, ou vous demandent au parapheur une dotation versée en six mois ; à leur naissance, ils reçoivent la police, les dispensaires et l'état civil de l'État sur leur territoire, avec un an de fonctionnement, et l'État ne bâtit plus ces bâtiments chez eux.
- 01/12/2026 · Plus de port attitré : un contrat ou un accord part de tous les ports qui exportent le bien, d'abord de celui qui a le stock, et un port d'export ne se remplit plus de ce qu'il n'expédie pas ; le PIB compte une exportation à son prix de vente et se lit aussi à prix de 1860.
- 01/12/2026 · Le parapheur du Gouverneur est refait : la pile à gauche (« À décider » par genre repliable, « À lire » replié), la pièce comme une feuille avec son tampon, ses avis en marge et son visa, une seule pièce pour les notes du trimestre (les ministères côte à côte, sans défiler) et une pour le Mandat, le tampon « Urgent » réservé à la Défense et aux renouvellements, et une recommandation qui revient remplace celle qui attend au lieu de s’empiler.
- 30/11/2026 · Un poste de police ou un dispensaire sert 2 000 habitants, partagés entre les cases qu’il atteint (la présence de l’État et les soins baissent là où ils sont débordés) ; chaque district bâtit et tient lui-même son état civil, ses postes de police et son dispensaire là où il en manque, tant que ses recettes couvrent le personnel et le savon (il ferme le dernier service s’il ne peut plus payer), et l’impôt du district ne porte plus que sur les habitants enregistrés à l’état civil.
- 30/11/2026 · Les districts présentent leur budget au 1er septembre (recettes, mensualités, extensions de marché à bâtir) et demandent une dotation que vous votez en octobre sur une quatrième page des objectifs ; elle est versée par douzièmes, un district peut emprunter sur 10 ans sans jamais passer sous zéro de caisse, et un bilan de janvier compare le prévu au fait ; un district neuf reçoit si vous voulez une dotation de premier établissement.
- 30/11/2026 — Les extensions de marché des districts sont approvisionnées par la Société nationale comme les chantiers de l'État et partent plusieurs à la fois jusqu'à la cible de boutiques ; les marchands ne vident plus le dépôt du port sous les chantiers qui attendent du bois (les deux extensions de l'État à la capitale finissent), et la page Districts ne compte plus deux fois les habitants d'une case.
- 30/11/2026 · Chaque trimestre, chaque ministère remet au Gouverneur une note (ses chiffres et leur écart sur le trimestre, les objectifs de l’année, ce qui était à surveiller) ; les demandes de concession se règlent ensemble le 15 du mois, et la partie s’arrête le 22 si elles attendent encore ; le bureau du Gouverneur se range en Parapheur, Alertes, Mandat, Journal officiel et Archives.
- 30/11/2026 · L’immigration se règle pays par pays : chaque voisin a ses candidats au départ et ses salaires, Rasi en capte au plus 20 % selon son salaire, son logement, sa sécurité et l’effort d’attraction que vous réglez ; un Quai des voyageurs débarque 200 personnes par semaine (25 sans lui), chaque pays à pied n’entre que par le poste qui lui fait face, Irin envoie ses techniciens avec leur épargne, et les réfugiés d’Aarin arrivent de 1866 à 1870.
- 30/11/2026 — Chaque district a sa caisse et un territoire qui s'arrête au fleuve : il touche les loyers des places de marché de son territoire (le Trésor ne les touche plus) et un impôt de 2 % sur le revenu, réglable sur la page Intérieur › Districts, et il bâtit lui-même ses boutiques de marché (une pour 100 habitants, plus si la file le demande) quand sa caisse le permet.
- 30/11/2026 · Le bouton « Parapheur · N pièces » ouvre un écran plein où le Gouverneur lit chaque pièce (dossiers des ministères et concessions, licences d’importation, offres et renouvellements des pays, recommandations) en trois zones, la situation, le texte avec la proposition et la décision, et les parties prenantes avec leur position ; chaque décision entre aux Archives du Gouverneur avec le relevé de ses conséquences à 3 et 12 mois, et le mécontentement par groupe et la loyauté par ministère passent en bannière.
- 30/11/2026 · La recherche a ses 18 arbres complets jusqu’au palier 10 (165 recherches, dont l’élevage, la viande, le charbon de bois et l’argile) : certaines suppriment des postes (la ferme et la palmeraie jusqu’à 22 ouvriers au niveau 10) pour la même production, et une recherche gardée au programme annuel se lance seule le 1er janvier.
- 30/11/2026 · Les alertes du Gouverneur tiennent en une ligne par cause : un chantier qui manque d’un bien dit où en est ce bien (rien de commandé, en mer avec sa date d’arrivée, dans le pays mais pas acheminé et pourquoi, en route), les alertes qui se répètent se fondent en une ligne avec leur nombre, et un commerçant ne reçoit plus de place nouvelle au-delà du quart des boutiques ou des dépôts d’un marché.
- 30/11/2026 · Les boutons de sauvegarde, d’import et de nouvelle partie sont réunis dans un menu « Partie ▾ » (Importer et Nouvelle partie demandent confirmation), la colonne de droite disparaît et la carte prend toute la largeur : un clic sur une case ouvre son rapport, et le Journal général devient une petite fenêtre déplaçable et repliable qui reste à l’écran.
- 30/11/2026 · Un bouton « En ligne » permet de se connecter par un lien envoyé par e-mail, de sauvegarder et charger la partie en ligne (une sauvegarde annuelle chaque 1er janvier), et d’envoyer en arrière-plan le registre de la partie (pays chaque semaine, détail chaque mois, clics et choix) pour l’étudier ensuite ; hors connexion, le jeu marche comme avant.
- 29/11/2026 · La fiche d’une entreprise publique montre ses sites par case ou par niveau avec des actions de groupe ; ses agrandissements (avec un niveau visé) sont ses propres chantiers, hors de la file des Travaux publics ; Maj + clic sur ↑ met un chantier en tête ; les ministères sont rangés sous celui qui les porte.
- 29/11/2026 · Le prix des vivres ne baisse plus sous 8 semaines de stock (il monte sous 4), le renouvellement d’un contrat avec l’étranger met la partie en pause avec le surplus net avant et après, le Bilan par bien propose « Chercher des acheteurs » pour un surplus.
- 29/11/2026 · La Défense peut bâtir un poste frontière par pays voisin (Agba, Aarin, Miji) avec sa garnison et sa brigade de douane, les agents marchent jusqu’à leur poste (ou vivent en camp, ravitaillés par l’entrepôt le plus proche), chaque corps a un commandant dont la compétence joue sur son effet, et le Secrétariat général a un parapheur qui range les documents par priorité avant la demande au Gouverneur.
- 30/11/2026 · Le plafond annuel de l'épargne privée (35 %) se prend sur le solde projeté de fin d'année (réserve, versements déjà faits et entrées nettes attendues), non plus sur la réserve du premier versement.
- 28/11/2026 · La Défense a ses quatre corps (Douanes, Gardes-pêche, Gardes forestiers, Troupes), dont les besoins se calculent chaque semaine, sous un plafond d’effectifs que le joueur relève aux objectifs du 1er octobre ou sur un dossier au Gouverneur ; un besoin non couvert perd ses droits de douane, son quota de pêche ou sa règle forestière, et la page « État des forces » le montre.
- 28/11/2026 · Rien ne change dans le jeu : les sessions Claude de Rasi ne chargent plus 57 compétences sans rapport avec le jeu (marketing, données, opérations, design, bureautique), pour consommer moins de tokens à chaque action.
- 28/11/2026 · Rien ne change dans le jeu : le bilan est mis à jour au 28 novembre (341 mises à jour, trois étapes de plus : la reprise de l'archive, la grande journée du 22 novembre, les réglages et les pages allégées, puis ce qui vient).
- 28/11/2026 · Les ministères ont moins de pages (141 devenues 95) : une direction se lit comme un dossier, ses parties l’une sous l’autre (Agriculture, Industrie et Mines : une page par direction, avec ses sites, ses chantiers et un lien vers l’arbre de recherche), les Séries et les Importations se regroupent, l’indice des prix n’est plus qu’à l’Économie, et le défaut du Trésor s’affiche au Résumé des Finances quand il arrive ; aucune règle du jeu ne change.
- 28/11/2026 · Les troupeaux des pays donnent autant de lait par tête que le ranch de Rasi : l'élevage pèse plus dans leur PIB (Aarin, pays d'éleveurs, en tire 57 % de son PIB hors services, au plafond de 60 % dès que sa richesse grandit ; Agba 12 %, Miji 5 %).
- 28/11/2026 · Les pays ont un vrai cheptel qui mange des vivres et pèse dans leur PIB, et les bœufs sur pied s'échangent (Visiwani en achète, Aarin en vend) : une bête en voyage emporte ses 3 kg de vivres par jour de route, fournis par le vendeur et comptés dans le prix.
- 24/11/2026 · L'épargne privée ne verse plus que 4 % de sa réserve par mois et 35 % par an (la réserve au premier versement de l'année) ; un dossier qui ne tient pas est reporté d'un mois, jusqu'à un an, avant d'être refusé.
- 24/11/2026 · Le secteur privé n'est plus limité à 4 dossiers par mois : l'épargne verse au plus 20 % de sa réserve par mois, et un dossier qui ne tient pas sous ce plafond est reporté d'un mois (six fois au plus) avant d'être refusé.
- 24/11/2026 · Le premier navire laisse aussi 100 t de planches (les premiers chantiers ne calent plus), et le secteur privé n'est plus limité à 2 chantiers à la fois dans tout le pays : seuls les matériaux, les ouvriers, l'argent et 4 dossiers par mois le bornent.
- 24/11/2026 · En État entrepreneur, les sites publics produisent même quand le prix ne couvre plus leur coût, jusqu'à remplir leur stock, et le Trésor avance la paie d'une entreprise publique à court de caisse, en empruntant s'il le faut.
- 24/11/2026 · En effectif fixe (État entrepreneur), les contremaîtres (Q) de chaque site se règlent à la main, à côté des N, et le bouton « maximum » les pourvoit aussi ; le calcul automatique n'y touche plus.
- 22/11/2026 · Les biens périssables (lait, noix de palme) se jugent sur une semaine de stock et leur prix bouge jusqu'à 10 % par semaine, sans soldes ; et la page des signaux d'investissement privé montre ses composantes (importé, marchés, construction, vivres, pic d'export, capacité) (R10, parties 7 et 8).
- 22/11/2026 · La caisse des entreprises publiques : plus d'avance automatique, une entreprise en perte depuis 6 mois ouvre un dossier (subventionner dans la limite du robinet, réduire, reporter), le dividende devient un acompte trimestriel faible puis un dividende final en décembre, et le surplus au-delà de 6 mois de chiffre d'affaires remonte au Trésor (R10, partie 5).
- 22/11/2026 · Les producteurs décident sur leur marge : l'effectif s'approche d'un quart par mois de ce que le marché attend, un ouvrier de plus n'est embauché que s'il rapporte plus que son salaire, un site dont le prix ne couvre plus ce que coûte une tonne de plus produit au minimum, et à court de caisse les ouvriers passent au chômage technique (non payés, postes gardés) au lieu d'être licenciés (R10, partie 4).
- 22/11/2026 · Chaque producteur a un coût variable (une tonne de plus) et un coût complet (avec les salaires payés sans travail et l'amortissement du site), et un site primaire dont le stock est plein et que rien ne vide met ses ouvriers au chômage technique, non payés (R10, partie 3).
- 22/11/2026 · Le Bilan par bien montre la demande attendue de chaque bien, calculée une seule fois et lue par les règles des entreprises : ce que vous voyez est ce qu'elles décident (R10, partie 2 ; aucune règle ne change).
- 22/11/2026 · Nouvelle page Économie › Production et coûts › Chaîne de prix : de l'étranger au ménage, bien par bien puis site par site, avec le coût de revient, les salaires payés sans travail et la marge (R10, partie 1 ; aucune règle ne change).
- 22/11/2026 · Les navires qui attendent devant un port ne restent plus coincés : on peut les envoyer vers un autre port (Transports › Ports et navires, « Envoyer vers… »), ils sont libres deux semaines puis Rasi paie des surestaries au pays du navire, et au bout des deux semaines ils repartent seuls vers le port qui les déchargera le plus tôt ; un chantier garde aussi le matériau qu'il attend (version 37).
- 22/11/2026 · Transports › Entrepôts dit ce que fait chaque vocation (ce qui entre, qui peut y prendre, où va la production), et les biens et les réserves d'un entrepôt ou du port se choisissent dans un volet « Biens et réserves » (une catégorie, puis ses biens) ; l'agence de la réserve stratégique reste au catalogue avec ses conditions (R2h).
- 22/11/2026 · Les commerçants n'achètent plus directement aux producteurs : ils prennent leur stock dans un entrepôt de distribution, polyvalent ou dédié au bien (jamais la collecte ni un site), et sans un tel entrepôt un bien n'atteint pas le marché ; le Marché intérieur le dit, bien par bien (R2b).
- 22/11/2026 · Un navire porte au plus 100 t et un gros lot part sur plusieurs navires à la fois : plus de plafond de 100 t d'un même bien en mer (R2c, point 2).
- 22/11/2026 · Les chantiers publics commandent leurs matériaux par lots de 5 000, renouvelés pour couvrir 6 semaines de travaux, et leur fiche dit les lots, ce qui est en mer et quand ça arrive ; les vivres passent en tête au quai tant que le pays a faim (R2c, point 1).
- 22/11/2026 · La Société nationale de transport achète ses charrettes au besoin (celles qu’il faut pour écouler en deux semaines ce qui attend), dans la limite de sa caisse, et sa page dit ce qui manque (R2f, point 3).
- 22/11/2026 · Les entreprises commandent leurs outils à la Société nationale sur 1,2 fois le trajet de leur fournisseur, groupés et importés sans licence (R2f, point 2).
- 22/11/2026 · Les ordres de transport sont servis du plus petit au plus gros : les outils et les vivres des camps ne sont plus bloqués par un gros ordre (R2f, point 1).
- 22/11/2026 · Les recommandations des ministres se lisent au seul Gouverneur ; chaque ministère n’en garde qu’une ligne et un lien dans son Résumé (R9a, point 4).
- 22/11/2026 · Le ministère des Participations publiques devient la Veille économique : seul le nom change (tutelle des entreprises publiques, politique du capital, friches) (R9a, point 3).
- 22/11/2026 · La Santé et la Défense se fondent par leur propre bureau (Bureau de la santé, Bureau de la défense), plus par le dispensaire ni l’avant-poste ; une partie en cours garde ses ministères fondés (R9a, point 2).
- 22/11/2026 · La dotation de la commission est de 120 000 la première année, puis 20 % du PIB de l’année d’avant, au plus 600 000 (R9a, point 1) ; une partie en cours garde sa dotation de l’année.
- 22/11/2026 · La réserve stratégique nationale existe : une agence au Commerce, un entrepôt dédié par bien, des achats au marché d’un huitième de l’écart par semaine, un déblocage automatique en cas de rupture ou de famine (vendu au coût d’achat moyen), et la famine commence désormais sous 60 % de couverture (R8, partie 4).
- 22/11/2026 · Les quatre plafonds annuels se règlent aux Finances, sur une seule page (Budget › Plafonds annuels) : Travaux publics, avances aux entreprises publiques, recherche (plafond atteint : programmes suspendus jusqu’au 1er janvier) et réserve stratégique (R8, partie 3).
- 22/11/2026 · En ville, les ménages bâtissent des places durables en briques (briques, planches, calcaire ; entretien de 1 % par an) quand les matériaux sont à portée, en bois sinon, et un manque de briques se lit sur la page Logement (R8, partie 2).
- 22/11/2026 · L’administration consomme : 20 % du fonctionnement des ministères est dépensé en biens de consommation et en bois scié, achetés au marché comme les ménages ; ce qui ne trouve pas de bien reste au Trésor, et la ligne se lit au budget de chaque ministère (R8, partie 1).
- 22/11/2026 · Rien ne change dans le jeu : proposition pour assainir la chaîne de prix, en faisant décider les producteurs sur leur marge et non plus sur leurs stocks (`docs/PLAN_CHAINE_PRIX.md`).
- 22/11/2026 · La recherche se lit en arbres : au ministère de la Recherche, une frise par filière (timbres reliés, état en couleur, effet et adoption sous chaque timbre) et, au clic, la carte en grand de l’amélioration avec ses étapes, la grille d’équipes et l’adoption site par site (R7, partie 3).
- 22/11/2026 · 26 améliorations de plus à rechercher, tirées des filières de l’archive : palmeraie (9), huilerie (5), savonnerie (7), pêche (2), mine de fer, fonderie et forge (R7, partie 2).
- 22/11/2026 · Les améliorations de la recherche s’enchaînent en arbres : une amélioration n’est disponible que si le stade d’avant de sa filière est au point (la charrue attelée demande aussi un ranch en service), avec deux filières neuves, cultures vivrières et carrières (R7, partie 1).
- 22/11/2026 · Le crédit d’un ranch privé court sur 8 ans depuis l’arrivée du cheptel : un an de grâce, deux ans d’obligation à 8 % où il rachète du capital avec ses excédents, puis un crédit classique de 5 ans à 6 %.
- 22/11/2026 · Rien ne change dans le jeu : les règles du jeu quittent `CLAUDE.md` (175 Ko → 5 Ko) pour `docs/REGLES_DU_JEU.md`, et un plan d'allègement des régulateurs est proposé (`docs/PLAN_REGULATEURS.md`).
- 22/11/2026 · Le crédit d’un ranch privé devient une obligation de 5 ans à 4 % (un an de grâce, un an de roulement où il rachète du capital, puis un crédit classique de 3 ans), et l’Agriculture a un compteur du cheptel national (bêtes vendables par mois).
- 22/11/2026 · Les pays importent des peaux (Irin et Bahari en tête), les missions étrangères viennent plus souvent acheter ce dont Rasi a de l’invendu, et un ranch qui a besoin d’argent vend une part de son croît.
- 22/11/2026 · L'État démarre avec 200 000 de trésorerie (au lieu de 150 000), et la Société nationale de distribution reçoit 100 000 de capital de départ (la moitié du Trésor).
- 22/11/2026 · Les sites n'emploient plus d'ouvriers qualifiés en permanence : au-delà de 10 ouvriers N, un contremaître (Q) en encadre 30 de plus quand il vaut son salaire, chaque N non encadré retire 1 % à la production du site (au plus 50 %), l'encadrement apporte 2 % ; les ateliers prennent des N à la place de leurs Q et deviennent un peu plus rentables.
- 22/11/2026 · L'Économie forme des ouvriers qualifiés : chaque mois, un N sans emploi (ou indépendant) part en six mois de formation quand un poste Q est vacant, pour 720 payés par le Trésor (bourse au ménage et formateurs) ; réglable de 0 à 10 départs par mois, page Économie › Emploi › Formation.
- 22/11/2026 · Le pays a enfin des naissances et des décès : 4 % et 2,8 % par an chez les fondateurs et les migrants, les enfants sont rangés par âge (deux tiers des personnes à charge) et deviennent des actifs à 18 ans ; le tableau « Démographie » est dans l'Intérieur, les séries à l'Économie.
- 22/11/2026 · Le prêt d’un ranch privé a un an de grâce (ni intérêts ni capital) à partir de l’arrivée du cheptel, puis un taux de 4 % sur 5 ans.
- 22/11/2026 · Pour un ranch privé, le prêt et la période de grâce commencent à l’arrivée du cheptel, plus à la fin du chantier.
- 22/11/2026 · Un ranch démarre sans bête : la Société nationale importe ses 30 têtes de départ (arrivée annoncée sur sa fiche, payées à l’arrivée), et une huilerie à court de noix repart dès qu’elle en reçoit.
- 21/11/2026 · Élevage et transformation : ranch (cheptel à constituer, vivres obligatoires), abattoir (viande et peaux) et huilerie (la palmeraie cueille des noix de palme, l’huilerie les presse), les ménages mangent un peu de viande, de lait et d’huile de palme, le savon à l’huile sort 20 % moins vite, l’huile, le savon, le charbon, le minerai et l’argile s’échangent, et seuls les produits périssables (poisson, viande, lait, noix) ne s’échangent plus ; l’Agriculture a trois directions (Agroforesterie, Agriculture vivrière, Élevage).
- 21/11/2026 · Les fermes et les pêcheries ne perdent plus que 40 % de ce que la famine retire aux autres, elles embauchent pendant la famine même à perte et le calcul de leur marge ignore les causes passagères ; les stocks des sociétés privées ne deviennent plus NaN, les outils d'un dépôt partagé arrivent pour toutes ses fermes, et les contractuels de Visiwani sont des Q (plafond partagé avec les N au prorata).
- 21/11/2026 · Un chantier en préparation est maintenant un bon de commande sur une seule page : on y retient plusieurs cases, une quantité par case (10 fermes : 4 ici, 3 là, 3 là), et un seul bouton commande tout ; la page du corps des ouvriers montre où ils travaillent cette semaine et pendant les 8 dernières semaines.
- 21/11/2026 · Chaque pays étranger a son profil (ce qu'il consomme, ce qu'il importe, sa productivité par secteur), sa population et son PIB qui évoluent ; la demande étrangère, les offres des missions et le prix d'achat de chaque pays en découlent (Bahari devient un pays de 3,5 millions d'habitants), le plafond des prêts suit la taille des prêteurs et celle de Rasi, et la page « Pays voisins » des Relations extérieures montre le tout.
- 21/11/2026 · Nouvel outil de test, hors du jeu : une partie de 3 ans jouée à ta manière (sièges, corps, entrepôts, quais, contrats d'export), vérifiée à chaque étape, avec un compte rendu qui montre les anomalies en rouge et en orange.
- 21/11/2026 · Les vivres valent 5 % de plus au prix mondial (134,4 le sac) et les planches 34 la tonne au lieu de 28 : une ferme gagne un peu mieux sa vie, et une fosse de sciage ne perd plus d'argent quand le bois brut est cher.
- 21/11/2026 · Les investisseurs privés déposent un dossier que l'épargne décide un mois plus tard (site neuf, agrandissement avec 10 % de provision, reprise de friche), le prêt s'amortit sur 36 mois à mensualité fixe avec remboursement anticipé de la moitié du bénéfice, tous les sites sont ouverts au privé, deux nouvelles pages de l'Économie montrent la santé et les signaux du secteur privé ; « bois scié » devient « planches » partout, et une commande par mer demande d'abord un voyage de commande (9 semaines à Bahari).
- 21/11/2026 · Un commerçant ne compte plus un mois de pertes quand sa marge paie ses places, ses vendeurs et ce qu'il a vraiment pris pour vivre (avant, un salaire Q plein faisait de presque chaque mois une perte et les commerçants sortaient tous au bout de la grâce) ; le journal des choix écrit « impôt sur les revenus » au lieu de « undefined ».
- 21/11/2026 · Le commerce a deux zones, boutiques et dépôts : deux dépôts dès 1860 et quatre commerçants de départ (2 de vivres, 1 de biens, 1 de matériaux), les ménages et le privé achètent leurs matériaux chez eux (au comptoir de la Société à +25 % à défaut), un commerçant ne sort qu'après six mois de grâce puis six mois de pertes, les négociants sont en pause, la licence de commerçant est la place de marché (les commerçants ne demandent plus de licence d'importation, la Société importe sur leur prévision), et la page « Échanges par marché » suit demande, ventes et réassort.
- 21/11/2026 · Départ plus peuplé et plus tendu : 800 colons (60 000 d'épargne), premier navire de 300 sacs de vivres et 30 caisses d'outils, passager de 115 kg ; Intérieur avec Administration territoriale avant Immigration ; ateliers et entrepôts en briques, ports, quais, docks et routes en calcaire, où qu'ils soient ; dividende des entreprises publiques à 25 % avec distribution exceptionnelle à 6 mois de chiffre d'affaires ; contrat bien livré à 80 %.
- 21/11/2026 · Rien ne change en jeu : le code est rangé en 52 fichiers, un par système.
- 15/11/2026 · Calcaire, briques, outils, bois scié et bois brut : la demande de l’année qui vient se projette depuis l’année écoulée et se compare aux capacités du pays ; les sites règlent leurs effectifs dessus au lieu de couper dès qu’un chantier finit, et la sur-demande propose une commande spéciale (Économie › Demande de la construction).
- 15/11/2026 · La population suit le travail : les ouvriers d’un site et leur famille vont vivre au bourg ou au hameau le plus proche (même neuf), les indépendants sur les terres libres des autres bourgs une fois celles de la capitale prises, et les ménages y bâtissent leurs places (Intérieur › Où vivent les gens).
- 15/11/2026 · Comptes annuels des sociétés publiques : chaque 1er janvier, un compte de résultat de l’année et un bilan au 31 décembre pour chaque entreprise publique, la Société nationale de distribution et la Société de transport (Participations publiques › Comptes annuels).
- 15/11/2026 · Objectifs annuels, lot 2 (ligne ajoutée après coup) : au 1er janvier, le bilan de l’année, objectifs atteints ou manqués et pourquoi, budget prévu face à l’exécuté, aux archives du Gouverneur et dans la fiche de chaque ministre ; les chantiers du programme qui coincent remontent en dossiers.
- 15/11/2026 · Objectifs annuels, lot 1 (ligne ajoutée après coup) : chaque 1er octobre, la partie s’arrête sur les objectifs de l’année suivante proposés par les ministres, la marche à suivre et le programme de chantiers face au plafond des Travaux publics.
- 15/11/2026 · Bâtiments : la pierre suit le lieu ; en ville (bourg officiel ou capitale), un site, un entrepôt ou des docks se bâtissent en briques, dans la campagne en calcaire, pour le même prix au cours mondial.
- 15/11/2026 · Bâtiments : un site neuf coûte plus cher (un bâtiment prévu pour 10 niveaux), chaque niveau coûte un prix fixe, surtout en bois scié, et au-delà de 10 une extension ouvre 5 niveaux de plus ; monter un site au niveau 5 revient à environ 60 % d'avant, et les ministres comparent niveau et site neuf.
- 15/11/2026 · Doctrine mixte précisée : les entreprises montent leurs sites de niveau et ne bâtissent un site neuf que lorsque tous sont plafonnés ; l'État peut bâtir de nouveaux sites mais pas les agrandir, et son plancher d'effectif ne dépasse pas la moitié du maximum du site.
- 15/11/2026 · Doctrine mixte remise à l'endroit : les entreprises publiques montent elles-mêmes leurs sites de niveau (ou bâtissent un site neuf, le moins cher des deux), et l'État n'y règle plus que le plancher d'effectif (plus d'« Agrandir » ni de saisie de l'effectif).
- 15/11/2026 · Contrats au Commerce en cartes courtes (détail au clic) ; les entreprises publiques ne boivent plus les avances du Trésor : autocontrôle, robinet annuel réglable aux Finances, et la doctrine dit qui choisit les nouveaux sites et l'emploi.
- 15/11/2026 · Bilan des mises à jour (ce fichier) ; désormais, chaque mise à jour poussée y ajoute sa ligne et l'auteur reçoit une notification.
- 15/11/2026 · Conception v3 (document, sans changement du jeu) : qui accepte un contrat de démarrage, et comment agrandir un site prévu pour 10 niveaux.
