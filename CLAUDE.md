# CLAUDE.md – Prototype du jeu « Rasi » (État sous tutelle, 1860-1960)

## Ce qu’on construit

Un jeu de gestion d’État dans le navigateur. Le joueur gouverne **Rasi**, un territoire vierge en forme de cap, sous tutelle internationale, à partir de 1860. Il ne pose pas les bâtiments un par un : il gouverne par des projets, des budgets, des règles et des décisions de ministères. Les flux (matériaux, ouvriers, vivres) sont physiques, à la manière de Workers & Resources.

**Objectif de ce prototype : valider la boucle centrale** (temps, flux, chantiers, budget, bureaux des ministères) avant d’élargir au périmètre complet de la v1 (une partie de 20 ans, 1860-1880).

Le document de référence est le **cahier des charges v2** (dans `docs/`). En cas de doute ou de contradiction, **demander avant de décider**.

## Règles de travail (obligatoires)

- **HTML, CSS et JavaScript vanilla uniquement.** Aucun framework, aucune bibliothèque, aucune étape de build. Si une dépendance semble nécessaire, demander d’abord.
- **Trois fichiers de code seulement** : `index.html` (interface et CSS), `data.js` (valeurs et définitions), `sim.js` (simulation et sauvegarde), `ui.js` (horloge, rendu et interface, séparé de `sim.js` devenu trop volumineux). Ne créer un fichier supplémentaire que s’il devient vraiment trop volumineux, et le signaler. La version des scripts se règle à un seul endroit (`VERSION` dans `index.html`) ; en local, ils sont toujours rechargés.
- **Pas de sur-ingénierie** : pas de couches d’abstraction, pas de classes génériques inutiles, pas de système de plugins, pas de configuration multiple.
- **Site statique**, déployable tel quel (Vercel). Ne jamais versionner `node_modules`, `dist`, `build`, `.next`.
- **Une étape à la fois** : terminer et faire valider un jalon avant de passer au suivant. Mettre en ligne dès que la première version fonctionne, puis itérer.
- Identifiants du code en anglais ; **tout le texte visible en français**.
- Tout nombre affiché est arrondi.

## Structure des fichiers

```
index.html   interface : barre du haut, navigation des bureaux, carte, panneaux, CSS
data.js      constantes : étalon, salaires, prix, recettes, gabarits de projets, carte
sim.js       état du jeu, boucle hebdomadaire, systèmes, journal des choix, sauvegarde
ui.js        horloge, rendu de la carte, volets des bureaux, fiches, actions du joueur
docs/        cahier des charges v2 (référence, non exécuté)
```

## Constantes de base (data.js)

- **Étalon** : revenu d’un travailleur non qualifié (N) = **100 par mois**. Montant hebdomadaire = mensuel ÷ 4,33.
- **Salaires** : N 100, Q 160, T 250, D 400 par mois.
- **Départ (1860)** : 400 colons, trésorerie 150 000, dotation de la commission 40 000 par an (années 1 à 5).
- **Coûts de fonctionnement indicatifs** : préfecture ~1 750 par mois, poste de police ~900 par mois.
- **Prix de référence** (par kg sauf mention) : céréales 0,25 ; poisson 1 ; bois brut 8/t ; bois scié 28/t ; calcaire 5/t ; briques 30 les 1 000.
- **Temps de trajet** : 30 km par jour de marche.

## Carte

- **100 × 100 km**, grille de **20 × 20 cases de 5 km**.
- Pour le prototype, la carte est produite par une fonction déterministe à partir d’une graine, en suivant ce gabarit du sud au nord : mer et plage, lagune, **dos d’âne côtier** (30-80 m) percé par le fleuve, **fleuve d’est en ouest**, **plaine** (80-250 m), **chaîne de montagnes** avec un col central (500-1 000 m), **plateau nord** (300-500 m). Mer à l’ouest, au sud et à l’est ; frontière au nord.
- Chaque case stocke : altitude, type de terrain, forêt (oui/non), gisement (caché), population, couverture administrative, temps de traversée.
- **Temps de trajet entre cases** calculé une fois et mis en cache ; recalculé seulement quand une route change. Pas de pathfinding par véhicule.
- Rendu sur un `<canvas>`, avec des calques activables : relief, couverture, population, flux, chantiers.

## Boucle de simulation (sim.js)

Un tick = **une semaine de jeu**. L’horloge avance **jour par jour** et le tick part tous les 7 jours. Vitesse ×1 = **100 ans en 40 h** (≈ 4 s par jour) ; vitesses : pause, ×½, ×1, ×4, ×16. Ordre fixe à chaque tick :

1. Avancer la date.
2. Faire avancer les **navires d’importation** (commande → traversée en semaines → arrivée au port).
3. **Décharger** au port, dans la limite de sa capacité hebdomadaire.
4. **Transporter** les stocks vers les chantiers et les camps (selon le temps de trajet et la capacité de transport).
5. **Produire** dans les exploitations existantes (bois brut, calcaire) et la scierie si elle existe.
6. **Faire travailler les chantiers** (voir plus bas).
7. **Payer** les dépenses (OPEX, salaires des chantiers, importations) et **encaisser** les recettes (impôt, dotation).
8. **Vérifier les seuils** et générer les dossiers des ministères.
9. Redessiner l’interface.

Sauvegarde et chargement de l’état complet en JSON : plusieurs parties nommées dans le navigateur (charger, écraser, supprimer), une sauvegarde automatique chaque mois de jeu, plus export et import d’un fichier ; une partie d’une version antérieure se charge avec un avertissement.

## Règle fondamentale : rien n’arrive par magie

- **Acheter, c’est importer.** Une commande à l’étranger crée une cargaison sur un navire, avec un délai de traversée, puis un déchargement limité par la capacité du port, puis un transport jusqu’au chantier. Les travailleurs ne s’achètent pas : ils arrivent par les canaux d’immigration de l’Intérieur, par navire au port ou à pied au poste frontière.
- **Logistique automatique (façon Victoria 3).** Le joueur ne commande ni ne transporte rien à la main : chaque semaine, chantiers, camps et ateliers sont servis depuis l’entrepôt le plus proche qui a du stock (flux tendus, 8 semaines de besoins), les entrepôts se remplissent depuis le port jusqu’à leurs **réserves** (réglées par le joueur), et le Commerce importe ce qui manque au pays après stocks, cargaisons en mer et production locale attendue. Les entrepôts intermédiaires se construisent n’importe où à terre : chacun a sa **capacité** (300 t ; poste frontière 200 t) et sa **flotte de charrettes** ; la production va à l’entrepôt le plus proche qui a de la place, les entrepôts se réapprovisionnent auprès des entrepôts voisins, et un trajet prend les charrettes de son entrepôt. Restent manuelles : les réserves, et les commandes spéciales de n’importe quel bien pour ne pas attendre.
- **Export seulement sous contrat** : le surplus au-delà des réserves part vers un pays avec qui un contrat est signé, dans la limite du contrat et du quai. Les contrats naissent des offres rapportées par les missions commerciales (jalon 9).
- Tout blocage doit être lisible : la fiche de projet dit ce qui manque et pourquoi.

## Système de construction

Chaque projet a :

- **une liste de matériaux** : requis, livrés, en route, source (locale ou importée) ;
- **un travail par qualification**, en mois-hommes, avec un **effectif maximal simultané** ;
- un emplacement, un ministère porteur, un montage (public pour le prototype).

Règles :

- **Corps des ouvriers** : les Travaux publics emploient un corps d’ouvriers de chantier dont l’effectif se règle dans leur OPEX, dans la limite des actifs libres du marché du travail (après l’administration et les exploitations). Il est payé en entier ; les salaires des ouvriers à l’œuvre sur un chantier sont imputés au projet (CAPEX du porteur), le reste à l’OPEX des Travaux publics. Tous les chantiers puisent dans ce corps.
- **Durée minimale = travail ÷ effectif maximal** (plafond technique par projet). Plus d’ouvriers que le plafond ne sert à rien.
- L’avancement de la semaine suit le **facteur le plus limitant** : matériaux disponibles sur place ou ouvriers présents.
- **ETA** recalculée chaque semaine.
- **Accès** : un chantier sans liaison au réseau reçoit ses matériaux par portage, lent et limité en volume.
- **Camp d’ouvriers** obligatoire au-delà du rayon de trajet quotidien. Il a une capacité et consomme vivres et eau, livrés par les flux. Sans ravitaillement, le chantier s’arrête. À la fin du chantier, le camp peut être démonté ou laissé : s’il reste habité, il devient un **hameau non officiel** (germe de ville).
- **Routes par segments d’une journée de marche (30 km).** Chaque segment est un sous-chantier avec son camp, qui avance avec le front. Un segment achevé réduit le temps de trajet. La fin de chaque segment est une **étape**, site possible d’un futur bourg.

### Chantier de test : le port initial

| Poste | Quantité |
|---|---|
| Bois scié | 300 t |
| Calcaire | 600 t |
| Outils | petite quantité |
| Travail N | 60 mois-hommes, 15 simultanés maximum |
| Travail Q | 20 mois-hommes, 5 simultanés maximum |

En 1860, il n’existe ni scierie ni carrière : le bois scié doit être importé au départ.

**Le port est validé quand les six points suivants fonctionnent** :

1. les matériaux arrivent au chantier par les flux (y compris par navire) ;
2. les ouvriers sont affectés dans la limite du plafond ;
3. chaque matériau vient automatiquement du stock, de la production locale ou de l’importation ;
4. le chantier s’arrête quand un matériau manque, et reprend quand il arrive ;
5. l’ETA s’affiche et se recalcule ;
6. le camp de chantier fonctionne si le site est loin des logements.

Ensuite, **tous les autres projets réutilisent la même fiche** : piste nord-sud (segments de 30 km : 3 sur la carte actuelle, le nombre suit la longueur du tracé), avant-poste nord, premier urbanisme.

## Budget (version prototype)

- Trésorerie, recettes (impôt simple sur les revenus, dotation), dépenses (OPEX des bureaux, chantiers, importations), solde mensuel affiché.
- **Réserve des entreprises** suivie. Le marché de la dette locale ne s’ouvre que lorsque cette réserve atteint **trois mois de dépenses récurrentes de l’État** (fonctionnement, entreprises publiques, intérêts ; jamais les dépenses en capital : chantiers, importations, ponctuel, remboursements) ; il émet alors automatiquement des obligations à 5 ans en cas de déficit.
- **Entreprises publiques** (jalon 7) : les sites d’un même type forment une entreprise publique (Régie des forêts, Carrières, Scieurs de long, Fermes, Palmeraies, Ateliers d’outillage) avec **sa propre trésorerie** : capital de départ versé par le Trésor (trois mois de salaires du site), salaires payés sur ses recettes, ventes au **prix du marché** (à l’État quand ses chantiers prennent le stock, aux commerçants, à l’export), stock invendu qui n’est pas un revenu, transport et usure des outils à sa charge, **dividende** mensuel réglable (50 %), **avance du Trésor** si la trésorerie est vide (même si le Trésor doit emprunter), remboursée sur les ventes au-delà d’un mois de salaires, sans dividende tant qu’elle court  ; **aucun transfert gratuit** : tout bien qui change de compte (Trésor, entreprises publiques, Société de distribution, privé) est vendu au prix du marché, ou au prix de la Société. Rendements réglés pour être « juste rentables » sur un site bien placé, en attendant la calibration.
- **Ménages et commerçants** (agrégés, jalon 7) : revenus (salaires, indépendants, loyers, charroi, marges), panier (loyer 30 %, alimentation 45 %, énergie 5 %, divers 10 %, mobilité 5 %, épargne 5 %) avec cascade de compression et couverture alimentaire ; l’épargne forme la **réserve privée** de la dette locale. Les commerçants importent (douane payée) et revendent avec 8 % de marge. Les actifs non salariés sont des indépendants : revenu informel, non imposé.
- **Recettes** : impôt sur les salaires et bénéfices privés des cases administrées, douane (8 %, réglable 0-20 %, aussi sur les importations de l’État), droit de sortie (huile de palme, 3 %), droit de quai, dividendes, dotation. Vue consolidée Trésor + entreprises avec sortie et entrée d’or.
- **Prix et routes** : prix du marché = parité importation (prix mondial, fret de la route, douane) ; fret par route (Visiwani, Bahari, Irin, marché lointain par mer ; Agba, Aarin, Miji par la frontière nord, seulement avec l’avant-poste) et transport terrestre 0,7 par tonne et par km ; export au prix FOB (fret payé par l’acheteur).
- Avant ce seuil, si la trésorerie tombe à zéro : **arrêt des chantiers, ministère par ministère**, selon une hiérarchie par défaut.

## Interface (index.html)

- Dans le volet du bas, chaque titre de section se replie (état retenu par le navigateur) et les longues listes ne montrent que leurs huit premières lignes.

- **Barre du haut** : date, pause et vitesses, trésorerie, solde mensuel, **PIB annuel**, population, couverture. Le PIB est la somme des valeurs ajoutées produites (exploitations au prix du marché moins intrants, transport et usure ; indépendants ; salaires des chantiers ; services publics au coût ; marges du commerce et de la Société de distribution ; loyers ; douane et droit de sortie), sur la moyenne des 4 dernières semaines ; détail par branche et PIB par habitant à l’Institut des statistiques.
- **Navigation à gauche : un bureau par institution et par ministère.** Le contenu d’un bureau s’ouvre dans un **volet en bas**, sous la carte.
  - **Chantiers** (en tête du menu) : vue globale de toute la construction — projets, avancement, ETA, blocages, main-d’œuvre, catalogue pour lancer un projet. Chaque projet a un **ministère porteur** (port et entrepôts : Commerce ; avant-poste : Défense ; urbanisme : Intérieur ; exploitations : Économie ; piste : Travaux publics) qui en porte les coûts et le suivi dans son CAPEX ; les Travaux publics sont maître d’œuvre de tout (leur budget fait la productivité des chantiers).
  - Institutions : Gouverneur (résumé exécutif = vue d’ensemble), Conseil, Commission (cahier des charges du mandat), Institut des statistiques (séries chiffrées).
  - Ministères : Finances, Économie (stratégie et grands choix), Commerce (port, navires, importations, flux), Intérieur, Travaux publics, Santé, Agriculture, Défense, Relations extérieures.
- **Carte au centre**, avec ses calques et les marqueurs de chantiers.
- **Chaque bureau a les mêmes quatre onglets** (un seul gabarit de code, les ministères n’apportent que leurs données) :
  - **Résumé exécutif** : indicateurs clés, alertes, dossiers en attente ;
  - **OPEX** : fonctionnement, budget alloué face au consommé, curseur de budget ;
  - **CAPEX** : liste des projets avec avancement, flux, ETA, blocages ;
  - **Réformes** : lois et règles du ministère (vide ou désactivé dans le prototype).
- **Fiche de suivi de projet**, ouverte depuis le CAPEX ou depuis la carte : en-tête, matériaux, ouvriers et logement, avancement et ETA, blocages, coûts engagés face aux prévus, historique.
- **Dossiers des ministères** : déclenchés par des seuils réels, avec coût, délai, effet et conséquence du refus. Boutons : accepter, reporter, refuser. Un refus fait baisser la **loyauté du ministère** et monter le **mécontentement** des groupes touchés (valeurs simples dans le prototype).

Pour le prototype, **Travaux publics** et **Finances** sont complets ; les autres bureaux affichent seulement leur résumé exécutif.

## Jalons (dans l’ordre, un à la fois)

1. **Squelette** : `index.html`, boucle hebdomadaire, vitesses, carte générée et affichée avec ses calques. Mise en ligne.
2. **Stocks et importations** : commandes, navires, déchargement au port, transport vers un point de la carte.
3. **Construction** : fiche de projet, chantier du port, les six points de validation.
4. **Routes et camps** : piste nord-sud en segments d’une journée de marche, camps mobiles, hameaux.
5. **Bureaux et budget** : navigation, quatre onglets, OPEX, CAPEX, dossiers, cascade d’arrêt des chantiers.
6. **Production locale minimale** : exploitation forestière, carrière, scierie, pour remplacer les importations.
7. **L’économie hors État** : ménages, commerçants, prix et routes, entreprises à trésorerie propre, sciage de long, palmeraies, administration minimale, journal des chantiers, dossier du camp.
8. **Travail et immigration** : trois groupes (Fondateurs Adjedji, contractuels Wavisiwani, migrants Wakulima) avec actifs, personnes à charge, épargne, budget et mécontentement ; marché du travail (administration, puis exploitations, puis corps ; postes vacants), indépendants dans la limite des terres, chômage ; canaux d’immigration de l’Intérieur (onglet Réformes), attractivité, contrats qui finissent, logement et habitat précaire.
9. **Missions commerciales et export** : missions des Relations extérieures (envoyés limités, durée et coût par destination), tables cachées par pays, une à trois offres par mission (acheteurs et fournisseurs, préférence, exclusivité) ; sans mission, pas de contrat ni de fournisseur hors de Bahari ; expéditions régulières, pénalité et relation dégradée en cas de livraison manquée.

`docs/JALONS_7-9.md` fait foi pour les jalons 7 à 9.

À la fin de chaque jalon : vérifier dans le navigateur, résumer ce qui marche et ce qui ne marche pas, puis attendre la validation.

## Ajouts après le jalon 9

- **Transport** : trois surfaces pour les charrettes à bœufs (vitesse par rapport à la marche, charge) : hors piste 0,4 et 0,5 t (le terrain compte), piste 0,7 et 1 t, route empierrée 0,9 et 1,5 t. Le coût du transport suit le temps et la charge (4,2 par charrette et par jour). Les routes se construisent entre deux points reliables (entrepôts et ports, bourgs, avant-poste), en piste ou en route empierrée (calcaire, cantonniers des Travaux publics ; sans entretien, elle redevient piste), toujours par segments d'une journée avec camps ; elles étendent un peu la couverture. Deux caches de trajets : à pied et en charrette.
- **Ports par niveaux** : plage (25 t par semaine, 300 t), quai sauvage (60 t, 300 t), port initial (150 t, 600 t), port agrandi par chantier (400 t, 2 000 t) ; chaque port a son fonctionnement (dockers, entretien) au Commerce ; un entrepôt de port plein laisse les navires au mouillage. Le fret dépend du port d'arrivée (côté d'où vient la route) ; chaque besoin importe par le port le moins cher ; entre deux ports, cabotage quand il revient moins cher que la charrette ; les exportations partent du port le plus proche de la production.
- **Pêche** : pêcherie sur une plage accostable ou dans un port, 4 N et une barque pour environ 450 kg de poisson par mois ; le poisson nourrit les ménages, se vend et s'exporte.
- **Accords commerciaux** : mission « accord commercial » ; produits couverts, 5 ans, plafonds ou non, baisse réciproque facultative de la douane (effet estimé affiché) ; les produits couverts s'échangent ensuite sans mission (Commerce) : ce que le pays achète part **automatiquement** chaque semaine, pour l'excédent par rapport à la demande intérieure (besoins des chantiers, camps et ateliers, réserves, un mois de vivres des ménages), au prix de l'accord, dans la limite du plafond et du quai, sans pénalité ; seuls les producteurs exportent (entreprises publiques, sociétés privées, sur leur invendu ; sous accord, jamais sous leur coût de revient), la Société de distribution ne vend qu'à l'intérieur ; le journal annonce la première vente et fait le bilan du mois ; un « contrat ferme » (volume garanti, préavis, pénalités) peut la remplacer, et chaque contrat affiche sous sa ligne son départ, ce qui est en route, d'où vient la marchandise du mois, ce qui reste à livrer et ce qui bloque ; dossier de renégociation à l'échéance. Plusieurs missions peuvent aller vers un même pays.
- **Catalogue des chantiers** : par type (production, transport, ports, administration, urbanisme) ou par ministère ; seulement les projets possibles sur la case choisie ; coût, matériaux, durée minimale et accès avant le lancement.
- **Ministères en classeurs** : intercalaires sur le bord gauche, une page complète par secrétariat (Secrétariat général d'abord : résumé, dossiers, totaux d'OPEX et de CAPEX) ; un dossier ouvre son secrétariat ; « Tout voir » en plein écran.
- **Quai sauvage** (Commerce) : appontement de bois sur la côte, 60 t par semaine au lieu de 25 sur la plage, pour un dixième du prix d'un port ; au débarquement il accélère la plage, ailleurs il ouvre un petit point d'arrivée ; un port moderne (150 t) peut ensuite s'y bâtir. Les biens en caisses (outils, biens de consommation : 50 kg la caisse) affichent leur poids en tonnes dans les devis et les navires.
- **Ports multiples** : le port se construit plusieurs fois ; chaque port a son quai, son mouillage et ses navires ; les importations de l'État arrivent au port le plus proche du dépôt servi.
- **Fiche d'entreprise publique** (depuis l'Économie ou la carte) : comptes, sites, effectifs ; **agrandissement par niveaux** d'un site (+50 % de postes par niveau, jusqu'au niveau 5, aussi pour les sociétés privées, chantier à 60 % du coût d'origine × niveau).
- **Missions avec mandat** : prospection libre, vendre un bien (volume, prix) ou acheter un bien (prix visé) ; le pays accepte, fait une contre-offre ou refuse en disant pourquoi ; comptes rendus aux Relations extérieures.
- **Secteur privé** : un investisseur emprunte à la réserve privée quand une demande n'est pas servie (importations, contrats non tenus), bâtit et embauche lui-même, paie l'impôt sur les sociétés (15 %, réglable), rembourse son prêt, verse le reste aux propriétaires (revenu des fondateurs), recommence ; faillite après six mois de pertes.
- **Vue d'une case** : un premier clic sur une case montre l'essentiel dans le panneau (terrain, population, bâtiments) ; un deuxième clic (ou un double-clic) ouvre la fiche détaillée en grand, sur fond flou (patch 2, lot 4).
- **Stocks utilisés avant d'importer** : tout besoin (au port compris) se sert d'abord dans les entrepôts et dépôts du pays, au plus proche ; un contrat d'export puise dans tous les entrepôts, réserves comprises, et la logistique achemine le volume du mois au port ou au poste frontière ; l'entrepôt qui reçoit envoie ses charrettes chercher la marchandise (collecte vers l'entrepôt régional ou central), celui qui livre un chantier ou un atelier envoie les siennes ; un site de production sans entrepôt n'a que 60 t de stockage, plein il s'arrête jusqu'à la collecte. Un entrepôt s'agrandit par niveaux depuis le Commerce (300 t → 600 t → 900 t). Chaque dépôt garde ce que ses propres chantiers, camps et ateliers attendent ; un entrepôt qui se remplit ne prend que le surplus des autres.
- **Crédit de trésorerie** (8 %, 1 an, sur l'épargne privée) : il ne finance que le déficit courant (fonctionnement, intérêts, pénalités, mensualités). **Pas de court pour du long** : les dépenses en capital (chantiers, matériaux, prospections, dossiers d'équipement, recapitalisation) ne se financent que par la trésorerie, les obligations quand le marché local est ouvert, ou un crédit bilatéral ; sinon les chantiers s'arrêtent selon la cascade, avec un message. Les emprunts d'un même mois tiennent sur une ligne.
- **Crédit bilatéral** : mission « crédit » des Relations extérieures, 0 à 2 offres (montant, durée, mensualité fixe) ; garantie : une part des droits de douane, ou un contrat d'exportation à prix réduit envers le prêteur ; mensualités en charge courante ; retards par étapes (notification à 1 mois, pénalité à 3, garantie activée à 9, défaut à 18), relation dégradée à chaque étape.
- **Missions étrangères spontanées** : un à deux pays par an au début, selon la relation, les découvertes et les infrastructures ; elles proposent un prêt, un achat ou une vente, comme dossier des Relations extérieures.
- **Contrats d'export** : préavis de 3 mois, puis 50 % du volume le premier trimestre, 100 % ensuite ; la signature et la fiche affichent le début, le volume exigé, la production du pays, la part couverte et les ouvriers nécessaires. **Pénalités commerciales** : charge courante, ligne propre dans le solde courant et aux Finances, détail par contrat.
- **Finances** : pages Synthèse, Recettes, Dépenses, Dette, Entreprises publiques, Pénalités, Flux de trésorerie (4 semaines), Arrêt des chantiers ; bouton « Tout voir » (plein écran, toutes les pages) et « Retour à la carte ».
- **Marché du travail** (Intérieur, Chantiers) : par qualification, actifs, demande, postes pourvus, postes vacants (administration, sites, corps), actifs sans poste, et une phrase de diagnostic.
- **Interface en dossiers** : dans le volet du bas, chaque section est une page du dossier du bureau ; les onglets qui dépassent en haut ouvrent chacun leur page, une seule à la fois (la page ouverte est retenue par bureau) ; à droite, le dossier de la case (rapport, journal de la case) et le journal général, toujours visible.
- **Société nationale de distribution** (entreprise publique) : trésorerie propre, capital de départ de 30 000 versé par le Trésor plus les stocks que l'État détenait, apportés à leur valeur ; elle importe ce que l'État commande et ce qui manque sous les réserves des entrepôts (seuils minimaux), possède les stocks du port et des entrepôts, et les revend au coût rendu (prix mondial, fret, douane, transport terrestre) plus 5 % aux chantiers de l'État, aux entreprises publiques et aux sociétés privées ; sans trésorerie, elle n'importe plus (pénurie affichée) ; recapitalisation par le Trésor au Commerce ; dividende au même taux que les entreprises publiques ; avance du Trésor si sa caisse passe sous zéro. Les commerçants gardent les biens de consommation des ménages.
- **Budget lisible** : solde courant (recettes moins fonctionnement et intérêts), besoin de financement (solde courant moins les dépenses en capital des quatre dernières semaines) et flux de trésorerie réel sur quatre semaines, dans la barre du haut et aux Finances.
- **Dossiers** : les camps des chantiers privés ne font plus de dossier ; un dossier qu'on ne peut pas payer attend, sans revenir, jusqu'à ce que la dépense soit payable.
- **Effectifs des sites** : saisie directe et bouton « maximum ».
- **Journal des choix** (bouton de la barre du haut) : chaque choix du joueur (chantiers, dossiers, budgets, taux, effectifs, réserves, charrettes, canaux, missions, offres, contrats, agrandissements) est noté avec la date, le résultat et l'état du pays ; une ligne de bilan chaque 1er janvier ; la partie se met en pause en 1865 pour le téléchargement (CSV, séparateur « ; »).
- **Bilan des ressources** (Économie) : par bien et par mois, production, consommation intermédiaire, chantiers et camps, ménages, importations (État, commerçants), exportations, solde et stock.

## Hors du prototype

Population détaillée en groupes, démographie, politique et conseil, lois à clauses, organisations, no man’s land, diplomatie et missions, recherche, guerre civile, dette bilatérale, génération procédurale complète de la carte. Ces systèmes sont décrits dans le cahier des charges v2 et viendront après.

## Noms du jeu

États : Rasi (le joueur), Bahari (puissance maritime), Irin (puissance sidérurgique), Agba (ancien État, ouest), Aarin (pays du milieu), Miji (confédération de l’est), Visiwani (nation insulaire).

## Mise à jour v2 – phase 1 (fiabilité)

- **Monnaie cohérente** : aucun paiement sans payeur ni receveur. Comptes : Trésor, entreprises publiques, Société de distribution, sociétés privées, commerçants (caisse propre, crédit sur l'épargne), ménages (réserve privée, revenus de la semaine à dépenser), propriétaires. Les ménages ne dépensent que ce qu'ils ont reçu (salaires payés, ventes des indépendants, loyers, marges, dividendes) ; la famille d'un indépendant mange sa récolte en nature. Intérêts et remboursements des obligations reviennent à l'épargne. Audit chaque semaine et chaque mois (Finances, console) : somme des comptes = mois précédent + or entré − or sorti, écart attribué à l'étape de la semaine.
- **Pas de solde négatif sans contrepartie** : crédit de trésorerie plafonné (3 mois de dépenses récurrentes) ; au-delà, salaires et fonctionnement deviennent des arriérés, pénalités commerciales dues au partenaire.
- **PIB** mensuel et sur 12 mois, par la production et vérifié par les revenus ; dette et dépenses publiques en % du PIB ; colonne au journal des choix.
- **Ventes par produit** (Commerce) avec alerte d'invendu ; rappel dans la fiche d'entreprise et la case.
- **Friches** après faillite (rachat des stocks à 50 %, reprise à 40 % du coût, démolition 300, ruine après 6 mois).
- **Politique du capital** : dividende et réserve de sécurité (3 mois de salaires) aux Finances ; au-delà, agrandissement automatique financé et mené par l'entreprise.
- **Autonomie** de trésorerie (barre du haut) et **projection sur 5 ans** (Finances).
- **Or et balance des paiements** : épargne apportée par actif (colons 300, migrants 100, contractuels rien et 30 % du salaire renvoyés) ; fondateurs 240 × 300 = 72 000 ; balance mensuelle tirée des mêmes flux que l'audit ; délai de retour en or au catalogue et sur la fiche de projet en préparation.

## Mise à jour v2 – phase 2 (prospection et nouvelles chaînes)

- **Prospection en deux étapes** : reconnaissance → indices faible/moyen/fort, avec fausses pistes ; étude détaillée d'une case → gisement confirmé avec sa taille (petit, moyen, grand : niveau maximal du site 2, 3, 5), 10 % de chances de passer à côté. Fer dans la chaîne de montagnes. Depuis le patch 2 (lot 3), en campagnes avec une équipe permanente.
- **Énergie** : bois de feu pour les ménages ; charbon de bois pour le bas fourneau, la forge (et plus tard la savonnerie). Charbon, minerai et argile ne s'importent pas (`localOnly`).
- **Chaînes** : charbonnerie (lisière), mine de fer, bas fourneau, forge (remplace l'atelier d'outillage), carrière d'argile, briqueterie ; ateliers à plusieurs intrants (`inputs`). Rapport des coûts comparés (local, importé, rendus au port et au nord) à l'Économie, chiffres non retouchés.
- **Briques et sièges** : bureaux (cadastre, état civil, dispensaire), sièges des ministères, entrepôts agrandis, port agrandi et avant-poste se bâtissent en briques. Sièges des ministères : voir « Ministères sans siège » (qualité de vie, partie D). Les parties antérieures gardent leurs ministères.

## Mise à jour v2 – phase 3 (logement)

- Chaque habitant a besoin d'une place. Les ménages bâtissent des places en bois (500 kg de bois brut et 50 kg de bois scié, achetés aux producteurs) sur leur épargne (celle de la semaine et 1 % de la réserve privée au plus), jusqu'à 40 par semaine, là où l'État est présent (bâtiment public ou couverture), dans la limite des lots (capitale 1 500, bourg 600, ailleurs 150). Bois pris dans les entrepôts à moins de 2 jours de charrette ; le Commerce l'importe s'il manque.
- Entretien : 5 % du stock par an ; sans bois ni épargne, les places se dégradent. Sans place : habitat précaire.
- Zone du quai : abris en bois scié payés par le Commerce (quai sauvage 1 t, port 3 t, port agrandi 8 t par mois) ; sans eux, le quai tourne à 85 %.
- Page « Logement » à l'Intérieur.

## Mise à jour v2 – phase 4 (contrats entre États et négociation)

- Un cadre unique (Relations extérieures, secrétariat Contrats) lit tous les engagements envers l'étranger : livraisons, achats à un fournisseur, accords commerciaux, prêts. Pour chacun : parties, objet, préavis, début, fin, renégociation, prix ou taux, volumes, produits couverts, garanties, pénalités, état (en préavis, actif, en retard, expiré, en défaut).
- Négociation : sur chaque offre, une contre-proposition (prix, volume, durée, préavis ; pour un prêt : montant, taux, durée, garantie). Le partenaire juge selon ses besoins et ses surplus (MARKETS, LENDERS), l'écart avec ce qu'il accepte et la relation : il accepte (contrat signé), revient à ses limites, ou refuse au-delà de 20 % d'écart. Trois tours au plus ; un refus clôt la négociation (il maintient sa dernière offre) et coûte 2 points de relation.
- Contrat mixte : prêt remboursé en nature (un bien que le prêteur achète, compté à 90 % de son prix habituel) ; les producteurs livrent, l'État leur paie le bien, le reste de la mensualité se paie en monnaie. Le prêt gagé sur la douane existait déjà.

## Mise à jour v2 – phase 5 (recherche, première tranche)

- Deux ou trois améliorations par type de site (TECHS dans data.js), avec prérequis : plus de production par ouvrier, ou moins d'intrants.
- Pas de points communs : chaque amélioration avance par l'apprentissage (2 % de la valeur produite par son secteur, versés à sa première amélioration disponible) et par un programme, lancé depuis le **ministère de la Recherche** (ministère périphérique : inactif tant que le Bureau de la recherche n'est pas bâti ; sans lui, pas de programme, l'apprentissage continue ; toutes les améliorations, programmes en cours, améliorations au point) ou depuis l'onglet **Veille technologique** du ministère de tutelle (chaque ministère a cet onglet : ses améliorations, ou ce qui aboutit dans le pays) : délai fixé → coût (plus cher si plus court que le rythme normal), ou somme fixée → date de fin recalculée chaque semaine. Les programmes sont payés par le Trésor à des gens du pays.
- Une amélioration au point s'adopte site par site (modernisation : 150 par site et par niveau, payée par l'entreprise ; les sociétés privées le font seules) ; rendement 70 % à l'adoption, 100 % après 12 mois d'activité.

## Mise à jour v2 – phase 6 (santé et acteurs)

- **Santé** : ministère actif avec le premier dispensaire (briques) ; dispensaires de district ensuite. Soins pleins à 5 km, nuls au-delà de 10 km (budget et postes de la Santé ; sans savon, à moitié). Famine sous 80 % de couverture alimentaire : productivité (jusqu'à 50 %), morts, départs des contractuels et migrants, mécontentement. Fièvres dans les camps et les hameaux : risque mensuel 15 %, réduit par un dispensaire (−70 %) et le savon (−50 %) ; productivité à 70 % pendant 6 semaines, 2 % de morts. Page « Santé publique ».
- **Savonnerie** (dans un bourg, 1 Q + 2 N, ~150 kg par mois ; huile de palme, bois brut, charbon de bois) : savon des ménages (poste divers) et des dispensaires ; le savon ne s'importe pas.
- **Chefs d'entreprise** : chaque entreprise publique, la Société de distribution, la Société de transport et chaque société privée ont un chef (nom selon l'ethnie Adjedji, Wavisiwani ou Wakulima, âge, compétence 1-5 qui joue ±4 % par point sur la production, fortune, orientation étatisme ↔ anarchisme). Données seulement.
- **Société nationale de transport** (entreprise publique) : possède les charrettes, embauche ses charretiers à la semaine (seule entité à le faire : seules les charrettes qui roulent sont payées), facture chaque trajet (4,2 par charrette et par jour) aux entreprises et à la Société de distribution, dividende au Trésor, avance du Trésor si sa caisse est vide ; déplace ses charrettes oisives vers un entrepôt saturé, puis en achète si sa caisse le permet. Secrétariat « Transport » au Commerce ; flux en rouge sur la carte quand l'entrepôt est saturé.

## Après la phase 6

- **Le stock du pays d'abord** : pas d'importation automatique d'un bien tant qu'il en reste au moins une unité libre quelque part (1 t, 1 caisse, 1 millier) au-delà des besoins propres de chaque dépôt ; jamais plus de 100 t d'un même bien en mer à la fois (les gros chantiers sont servis par cargaisons successives).
- **Tarif du charroi** : aller et retour, une demi-journée de manutention, 10 % d'usure (4,2 par charrette et par jour) ; il sert aussi aux prix rendus.
- **Signal d'investissement privé** : seulement ce qui s'importe faute de stock (ou manque aux ateliers), moins l'invendu des producteurs locaux.
- Plus tard : cession d'entreprises publiques au privé, conglomérats, optimisation des routes par la Société de transport (recherche), société de transport maritime, autres produits d'export (palmistes, sous-produit de la palmeraie).
- **Industries en perte au départ (voulu)** : fer (bas fourneau au charbon de bois), outils au fer local et savon coûtent plus que l'importation en 1860. C'est assumé : il faut de la technologie (améliorations de la recherche, plus tard charbon minéral) pour les rendre viables. Les rendements et prix de référence se rééquilibreront avec le temps, à la calibration, sans les rendre rentables d'emblée.
- **V3** : l'élevage (vaches) ; tous les ministères à bâtir, Finances et Intérieur compris ; **tutelle au choix** des bureaux de la feuille de route (le cadastre sous le Gouverneur, les Finances, l'Économie ou l'Intérieur, chaque tutelle avec sa manière de le penser : fiscale, foncière, administrative), à concevoir.


## Mise à jour « qualité de vie » – partie A (emploi, intrants, importations)

- **Corps des ouvriers** : personnel administratif (permanent, OPEX) et personnel de chantier (effectif maximal réglable). Sans chantier, le personnel de chantier peut être renvoyé dans la réserve de main-d'œuvre ; au rappel (ou au premier chantier commandé), ne reviennent que ceux encore disponibles (−10 % par semaine), le reste se recrute avec un délai (15 % de l'écart par semaine). Page « Corps des ouvriers » des Travaux publics.
- **Maître d'ouvrage et maître d'œuvre** : les ministères commandent, les Travaux publics exécutent. Une seule file des chantiers (page « File des chantiers »), ordre de priorité réglable (↑ ↓), qui sert aussi à répartir les ouvriers. Une seule limite : chantiers simultanés des Travaux publics = min(bâtiment : 2, ou 5 avec leur siège ; budget ; une équipe de 8 N du corps par chantier). Plus de limite de chantiers propre aux autres ministères. Les chantiers d'entreprise et privés ne passent pas par la file.
- **Pas d'intrants, pas de production** : un atelier sans intrants s'arrête ; après 2 semaines, chômage technique (ouvriers rendus à la réserve) ; ils reviennent quand une semaine d'intrants est sur place, s'ils sont disponibles.
- **Monopole d'importation et licences** : la Société nationale de distribution est la seule importatrice. Une entreprise (publique ou privée) ou les commerçants qui ont besoin d'une importation nouvelle déposent une demande de licence au Commerce (produit, volume, 3 mois de besoins, 4 si la traversée dépasse 6 semaines) ; accorder, une part au choix (case en %), refuser (nouvelle demande 4 semaines après un refus). La Société importe alors, livre et facture (aux commerçants : coût rendu + 5 %). Ce qui est en stock s'achète sans licence ; les chantiers, camps, réserves et le logement passent sans demande.
- **Courbe du chômage** (Intérieur, page « Chômage ») : taux total, dont chômage technique et renvois des chantiers.
- **Panier des ménages** : les dépenses en monnaie font 100 % des ressources (revenu disponible + épargne puisée, affichée en rouge) ; la récolte mangée en nature est montrée à part, hors monnaie.

## Mise à jour « qualité de vie » – partie B (structure des ministères)

- **Directions** (`DIRECTIONS` dans data.js) : trois niveaux au plus — le ministère ; ses directions (intercalaires en haut) ; les pages de la direction (seconde rangée). Économie : Industrie légère (sciage, briqueterie, savonnerie), Industrie lourde (charbonnerie, bas fourneau, forge), Secteur minier (calcaire, argile, fer, prospection), plus Entreprises. Agriculture : Fermes, Palmeraies, Pêcheries, Forêts (l'exploitation forestière passe à l'Agriculture). Intérieur : Immigration, Administration territoriale, Police. Chaque direction de sites a ses pages Sites, Projets, Recherche, Statistiques. Le Secrétariat général reste la première page, découpé lui aussi en pages.
- **Recherche lisible** : pas d'arbre, une échelle par type de site, une ligne par amélioration (état : indisponible, disponible, en cours, acquise, adoptée par X sites sur Y ; effet ; moteur : pratique, programme, rien ; ETA ; action). En tête, la prochaine marche de chaque filière. La recherche d'une filière est dans la direction qui gère ses sites (plus de Veille technologique à l'Économie et à l'Agriculture) ; le ministère de la Recherche montre toutes les échelles (page « Filières »).
- **Le Conseil, annuaire des personnalités** : gouverneur, ministres, directeurs, chefs d'entreprises publiques et privées ; une fiche chacun (nom, fonction, ethnie, âge, compétence, fortune, orientation politique), sans visage. Gouverneur, ministres et directeurs sont tirés comme les chefs d'entreprise (`state.people`).

## Mise à jour « qualité de vie » – partie C (interface et direction artistique)

- **Dossier papier** : intercalaires en haut (directions), seconde rangée pour les pages ; une seule famille à empattements (Libre Caslon, Display pour les grands titres), les étiquettes et onglets en sont des variantes. Les alertes de chantier et de site sont des tampons rouges en quelques mots (`blockStamp`), le détail au survol ; une alerte en paragraphe est encadrée comme un tampon.
- **Pas de défilement interne** : un bureau ouvert prend la place de la carte (et du panneau de la case sous 1 150 px de large), avec toute la hauteur qu'il lui faut ; il revient à la carte pour choisir un site. Les listes de plus de huit lignes sont paginées (‹ ›) ; « Tout voir » montre tout, page après page. Après le rendu (`tidyPage`), les zéros des tableaux deviennent des tirets et les lignes vides disparaissent.
- **Une page par type de contenu** : une page qui assemble plusieurs sections est découpée automatiquement (une page par section, `splitPage`) ; indicateurs et dossiers forment le « Résumé ». Les institutions (Gouverneur, Conseil, Commission, Institut) et les Chantiers sont des dossiers dont chaque section est une page ; ce qui précède le premier titre devient « Résumé ». La recherche du ministère : Prochaine marche, puis une page par direction.
- **Une information une fois** : les paragraphes d'explication (`note` de plus de 90 signes) deviennent l'infobulle d'une phrase du titre de leur section, souligné en pointillé (futur wiki) ; les notes courtes (« Aucun projet. ») restent.
- **Barre du haut** : population, vivres (couverture alimentaire), chômage, couverture administrative, autonomie de trésorerie (seul indicateur financier) ; le reste aux Finances.

## Mise à jour « qualité de vie » – partie D (ministères sans siège)

- **Finances (le Trésor) et Intérieur existent dès 1860.** Les autres ministères n'existent qu'avec leur siège (périphériques : bureau des relations extérieures, dispensaire, avant-poste, bureau de la recherche).
- **Grands ministères fusionnés** : au départ, le menu n'a que Chantiers, les institutions, Finances et Intérieur. Un ministère sans siège est un **portefeuille** de son hôte, avec toutes ses pages (rangée « Portefeuilles » en tête du classeur) : Travaux publics, Commerce, Économie, Agriculture, Recherche → Finances ; Santé, Défense → Intérieur ; Relations extérieures → Gouverneur (`MINISTRY_HQ.hosts`). Un ministère qui porte plusieurs portefeuilles est débordé : efficacité = 1 / (1 + 0,1 × portefeuilles en plus) pour tous ses portefeuilles (Finances 67 % avec six, Intérieur 83 % avec trois) ; bâtir un siège détache le portefeuille, qui apparaît alors au menu, et allège l'hôte. Fonctions bloquées sans siège (`BLOCKED_WITHOUT_HQ`) : Travaux publics (plus de 2 chantiers, plus de 15 N et 3 Q de personnel de chantier), Relations extérieures au Gouverneur (une mission à la fois, prospection libre seulement, pas de corps diplomatique ; missions étrangères deux fois moins fréquentes, à 50 %), Recherche (pas de programme), Commerce (pas de commande spéciale ; les accords commerciaux attendent les Relations extérieures), Économie (ni bilan des ressources, ni coûts de production comparés : on avance à l'aveugle) ; Agriculture : rien. Un programme de recherche demande le ministère de la Recherche **et** le siège du ministère de tutelle de la filière. Un lien vers un ministère sans siège ouvre son portefeuille chez l'hôte.
- **Feuille de route de la commission** : installation de l'administration, un siège de ministère tous les 3 mois (Travaux publics, Commerce, Économie, Agriculture, Relations extérieures, Recherche : `ADMIN_PLAN`), puis cadastre an 2, état civil et dispensaire an 3, avant-poste an 5 (`ROADMAP`). **Missions urgentes** (Gouverneur) : ces bâtiments par échéance, avec leur état et « Préparer » ; tampon « Bientôt », « Cette année » ou « En retard ». La Commission suit le nombre de sièges bâtis.
- **Routes** : après la piste nord-sud, la carte du catalogue devient « Route » (entre deux points reliables), toujours disponible.
- **Calques** : panneau sur le côté droit de la carte, caché, ouvert par le bouton ☰.
- **Police et état civil à bâtir librement** (catalogue, famille « Administration », un par case) : le poste de police porte la présence de l'État (couverture pleine à 5 km) ; l'état civil enregistre la population à 10 km (part enregistrée à l'Intérieur, page « Districts »).
- **Districts** : un bourg officiel (ou la capitale) de 1 000 habitants devient un district et tient le carré de 2 cases autour de lui (10 km) ; une ville qui naît ensuite dedans en fait partie. Un chef de district (personnalité, au Conseil) ; contour sur la carte, ligne « District » dans la fiche de case, page « Districts » de l'Intérieur. Pas encore d'effet sur le jeu.

## Mise à jour « v2 finale » (branche `v2-finale`)

- **Lot 1** : l'offre de départ respecte les limites du partenaire (relation comprise) ; contre-proposition notée telle que proposée ; réponse en 1 à 2 semaines (« en attente de réponse ») ; relation −4 au plus par mois manqué, +2 par mois bien livré, résiliation −10. Chantiers simultanés = min(techniciens T permanents des Travaux publics, budget, équipes du corps) ; le siège fait passer les équipes de 8 à 6 ouvriers. File : rang et raison de l'attente. Nombres au centième quand ils ne sont pas entiers (à l'unité au-delà de 1 000). Adoption d'une amélioration à 50 %.
- **Lot 2** : le Gouverneur est une liste d'alertes cliquables (Urgent, À surveiller, Information ; `computeAlerts`, seuils `ALERTS`), masquables un mois. Chaque liste a son « Archive » (`state.archive`).
- **Lot 3** : fiches de contrat (règle de décompte, phase, expédié du mois, semaines, dernier manque) ; une carte par négociation ; PIB en quatre vues ; recherche en timbres (étapes : `RESEARCH_STAGES`) ; stocks par bien des entrepôts ; ministère des **Participations publiques** (toutes les entreprises publiques et leurs leviers) ; ministère des **Transports** détaché du Commerce (quais, entrepôts, charrettes ; siège « Capitainerie et bureau des transports »).
- **Lot 4** : espace (`SPACE`) : surface utile des cases, emprises, hectares libres ; forêt en hectares (sans « Sylviculture », elle recule) ; côte accostable, pêcheries de 200 m, stock de poisson ; palmeraies de plage ; plusieurs bourgs par case ; indépendants sur les hectares libres ; un poste se pourvoit depuis sa case ou les 8 voisines.
- **Lot 5** : vivres en sacs de 100 kg, poisson au kilo ; besoin en unités de consommation ; panier (alimentation d'abord, puis logement 30 %, énergie 20 %, biens 35 %, épargne 15 %) ; indice des prix et indexation annuelle des salaires ; le logement se paie sur son poste (entretien, construction, loyer des seuls locataires) ; un actif pour quatre habitants.
- **Lot 6** : commerçants individuels (`MERCHANTS`, `MARKET`) : marchés et places louées, réassort à la Société nationale et aux producteurs, commandes groupées, entrée sur la demande non servie, sortie, négociants, comptoir de dépannage, extensions de marché.
- **Lot 7** : un district qui naît est nommé par le joueur, avec son gouverneur. Noms générés d'inspiration yoruba, wolof, peule, xhosa, swahili, jamais togolais.
- **Lot 8** : demande extérieure tirée de la population et de la géographie (`COUNTRIES`, `DEMAND`) ; Irin par la terre seulement, avec un accord de transit (`TRANSIT`) ; guerre d'Aarin ; mission « étude de marché ».

## Recommandations des ministres et lisibilité

- **Police** : tous les textes 1,5 px plus grands.
- **PIB** (Finances, PIB et ratios) : glissement annuel (12 derniers mois, et sa variation sur les 12 mois d'avant), année fiscale close (année civile), année en cours à ce jour face à la même période l'an dernier, et projection de l'année en cours (année close × croissance à période égale ; la première année, annualisée).
- **Recommandations** (`RECOMMENDATIONS`, `REC_GEN`) : chaque ministre écrit de lui-même un rapport, une recommandation (la plus importante du moment, pas répétée avant 3 mois), au rythme de sa compétence : 1/5 jamais, 2/5 tous les 30 jours, 3/5 tous les 15, 4/5 tous les 10, 5/5 tous les 6 ; un ministère qui porte des portefeuilles écrit pour tous, au même rythme (la charge ne ralentit pas les rapports). Onglet « Recommandations » dans chaque ministère, page « Recommandations des ministres » au Gouverneur (Y aller, Suivie, Classer). Finances : ministères sous- ou sur-financés, solde, autonomie, or, dette ; Relations extérieures : envoyés libres, pays inconnus, relations ; Participations publiques : stock qui s'accumule, site qui peut grandir, stocks de la Société nationale ; Économie : remplacer une importation, prospection, gisements ; Commerce : docks du port, indice des prix, places de marché, contrats qui coincent, licences, surplus à vendre ; Transports : entrepôts, quai, charrettes ; Intérieur : chômage, postes vacants, logement, cases hors administration ; Santé ; Travaux publics : file, chantier loin d'un entrepôt ; Défense : vide pour l'instant.
- **Impôt sur les revenus** réglable aux Finances (0-30 %) ; chaque point de hausse mécontente (`TAX`).
- **Entrepôt annexe du port** : un entrepôt bâti sur la case d'un port ajoute 300 t aux docks.
- **Institut des statistiques** : séries rangées par thème (une page chacun), graphiques au dessin de la courbe du chômage (`seriesChart`).

## Patch « prix intérieurs »

- **Lot A** : un bien produit à Rasi a un **prix intérieur** (`state.prices`, `DOMESTIC_PRICE`) sous le plafond (parité import, `importParity`), sans plancher (patch 2, lot 1). Le coût de revient n'est pas un plancher. `marketPrice` rend le prix intérieur (ventes des producteurs, coût des commerçants, indice des prix, PIB, stocks) ; les importations de la Société nationale restent à la parité import. Salaires : 50 % de la hausse de l'indice sur l'année, au plus +5 %, jamais à la baisse ; salaire réel et inflation sur un an au Trésor (alerte au-delà de 5 %). Commerce, page « Prix intérieurs » (bande, coût de revient moyen sur 8 semaines, courbe sur 2 ans) ; alerte quand un prix baisse de plus de 10 % en un an ; marge unitaire dans la fiche d'entreprise.
- **Lot B** : un commerçant sort de la course quand son patrimoine, stock compté au prix de rachat (50 %), passe sous la moitié de son capital de départ, ou quand il n'a **rien vendu pendant 8 semaines d'affilée** (`MERCHANTS.exitNoSalesWeeks`), quel que soit son patrimoine. La demande non servie d'un marché ne compte que les biens réellement disponibles (stock de la Société nationale, invendu d'un producteur, ou importable) ; un candidat prend la spécialité du bien qui manque le plus en valeur sur le mois (`unservedGoods`).
- **Parts de marché des commerçants** : les ménages ne vont plus tous chez le moins cher. Part de chaque commerçant = ses places × (prix le plus bas ÷ son prix)^4 (`MARKET.priceElasticity`) ; il ne vend pas plus que son stock, et ce qu'il ne peut pas servir se reporte sur les autres (`shareRounds` tours). Le moins cher grandit plus vite (il est saturé, prend des places), sans tout prendre d'un coup : oligopole d'abord. Fonds de roulement d'une semaine de frais fixes (`keepWeeks`), épargne reprise en caisse quand elle manque ; pas de place de plus quand la caisse a limité le réassort, ni si la marge du mois ne paierait pas la place et son vendeur ; une place que la marge ne paie plus est rendue. Entrée : part attendue = (ventes de la spécialité + ce qui manque) ÷ (places de la spécialité + 1), dont la marge de référence doit payer deux fois la place (`entryMarginCover`).
- **Soupape des importations** : une licence s'accorde au pourcentage choisi (case « % », 50 par défaut ; « Accorder » = 100 %, « Refuser » = 0), avec sous les yeux sa valeur (sortie d'or), le stock du pays et sa production. Les importations des commerçants passent désormais par une licence « Commerçants » par bien (3 mois de besoins), au lieu de partir seules sur la prévision de la Société nationale : outil de politique industrielle et de gestion des réserves d'or. Le manque des commerçants transmis à la Société est ramené à la semaine (il était compté comme un stock de plusieurs semaines, d'où une surimportation).

## Patch 2 (après le run de 1860-1863)

- **Lot 1, prix en semaines de couverture** : couverture = invendus des producteurs ÷ demande hebdomadaire moyenne (4 semaines). Entre 2 et 6 semaines le prix ne bouge pas ; au-delà il baisse, en deçà il monte, de 1 % × min(1, écart relatif à la borne) par semaine. Plus de plancher (borne technique de 5 % du plafond) : ce qui arrête la baisse, ce sont les producteurs (effectifs, faillites) et l'export d'abord quand un acheteur d'accord paie plus que le marché intérieur. Le logement ne dépense jamais plus que son poste (prix le plus haut à portée).
- **Lot 2, contractuels de Visiwani** : embauchés après les résidents (`GROUP_ORDER_JOBS` : fondateurs, migrants, contractuels) ; au renouvellement, seuls ceux qui ont un emploi restent (les plus anciens gardent leur poste, un lot se scinde) ; au **2e renouvellement**, regroupement familial (`familyAtRenewal`) : 3 personnes à charge chacun, passage au groupe des migrants, plus de part du salaire renvoyée au pays, alerte « Information ». Quota annuel (N et T) plafonné à 10 % de la population (`quotaMaxShare`).
- **Lot 3, prospection en campagnes** : l'Économie a une **équipe permanente** (`SURVEY.team` : 1 T + 4 N par équipe, nombre d'équipes réglé par le joueur ; postes de l'administration, payés sur l'OPEX de l'Économie, jamais licenciés). **Campagne de reconnaissance** sur un district ou un rayon (0 à 4) autour d'une case, ressource cible facultative : les équipes passent de case en case (½ semaine et 25 de frais par case), terrains de la cible d'abord, puis les plus proches ; avancement, coût engagé et restant estimé, pause, arrêt. Chaque indice rejoint la **liste des cases à étudier** (ressource, indice, taille probable) ; l'étude détaillée (une équipe, 2-3 mois, 1 500-2 500 de frais) se lance sur une case ou sur les cases cochées, passe avant les campagnes ; résultats en alertes et sur la carte. La reconnaissance 3 × 3 case par case est supprimée (les prospections d'une partie antérieure passent à l'équipe).
- **Lot 4, interface** : recommandations des ministres en **cartes** (format du catalogue des chantiers : titre, ministre, résumé ; un clic l'ouvre en grand sur fond flou avec le détail et les actions) ; **panneau de case** réduit à l'essentiel (terrain, population, bâtiments), **fiche détaillée** au deuxième clic (vue zoomée, production, gisements et prospection, surface, forêt et côte, informations, historique) ; plus de calendrier des rapports ; **pas de demi-humain** : toute personne s'affiche en entier (`fmtP`, journal CSV compris), effectifs des sites, des chantiers, du corps et plafonds de postes en personnes entières (à l'entier inférieur pour un plafond).
- **Lot 5, recherche plus lente** (`RESEARCH`) : effort des améliorations × 4 et rythme normal × 2 (`effortFactor`, `monthsFactor`, appliqués aux `TECHS` au chargement) ; accélération plus chère (`rushExponent` 1) ; apprentissage à 0,5 % de la valeur produite ; chaque programme **emploie une équipe** (1 D, 2 T, 4 N) prise sur les actifs libres et payée par le ministère de tutelle, en pause s'il en manque un (« pas de diplômé libre ») ; adoption à 500 par niveau, **4 semaines de formation à −25 %**, et il faut un Q ou un T dans l'effectif du site (les sites qui n'emploient que des N ont un poste facultatif de contremaître Q ; les sociétés privées l'embauchent d'elles-mêmes).
- **Lot 6, les producteurs ajustent leurs effectifs** (`STAFFING`) : chaque mois, pour chaque site public ou privé, couverture = invendus de son exploitant ÷ ventes hebdomadaires moyennes sur 4 semaines, exportations comprises (`noteSold`). Au-delà de 6 semaines, −10 % **de l'effectif actuel** (au moins une personne, une équipe type pour un atelier) ; sous 2 semaines avec une marge unitaire positive, +10 % **du maximum du site** (pas de l'effectif actuel, pour ne pas stagner en partant de peu), jusqu'au maximum, s'il y a des actifs libres ; un site ouvert depuis moins de 8 semaines n'est pas ajusté. Sites publics : mode automatique (par défaut) ou fixe, et effectif minimal jamais franchi, par défaut l'effectif de départ du site (`FACILITIES[type].start`, mis à jour aussi pour les sites d'une partie antérieure) ; chaque ajustement au journal, une alerte « Information » par mois ; mode, minimum et couverture sur la fiche d'entreprise.
- **Lot 7, les exportations comptent dans la demande** (`exportDemandMonth`) : volumes des contrats non livrés le mois écoulé et volumes libres des lignes d'accords plafonnées, en quantité et en valeur ; ajoutés au signal des investisseurs privés (moins les invendus et les sites en chantier ; l'huile de palme suit la règle commune), aux recommandations d'ouvrir ou d'agrandir un site ; la demande hebdomadaire des prix intérieurs comprend les volumes exigés par les contrats ; les ventes de l'ajustement des effectifs comprennent les exportations.
- **Lot 8, renégociation automatique** (`RENEWAL`) : 3 mois avant la fin d'un contrat de vente, d'un fournisseur ou d'un accord commercial, le partenaire envoie une **délégation** sans frais : une offre de renouvellement aux Relations extérieures (carte de négociation, alerte « À surveiller », puis « Urgent » le dernier mois), recalculée selon la relation et les limites du pays et selon la **régularité** du contrat (≥ 90 % des mois bien livrés : jusqu'à +20 % de volume ; < 70 % : −20 % de volume et −5 % de prix). Accepter, contre-proposer (délai habituel) ou refuser ; acceptée, elle prend la suite au terme, sans préavis ni montée en charge ; sans réponse, l'engagement prend fin sans perte de relation. Le dossier d'échéance des accords est supprimé ; un contrat arrivé à terme n'expédie plus, et son dernier mois est compté au prorata.
- **Lot 9, journal des choix plus complet** (`choiceSnapshot`, `choicesCsv`) : aux colonnes existantes s'ajoutent l'indice des prix, l'inflation sur 12 mois, l'indice des salaires et le salaire réel ; les prix intérieurs et la couverture des vivres, du bois brut, du bois scié et du poisson ; actifs, salariés, indépendants, chômeurs, chômage des résidents, contractuels ; commerçants, négociants, places de marché occupées et totales ; production du mois (vivres, bois brut, bois scié), exportations et importations du mois (valeur), usage du quai sur le mois ; sociétés privées en perte depuis 3 mois ou plus, friches ; une colonne de relation par pays. Une ligne « Relevé mensuel » chaque 1er du mois, même sans choix. Nombres à la française : virgule décimale, 2 décimales au plus, sans séparateur de milliers ; personnes en entier.
- **Canaux d'immigration en cartes** (`channelCardHtml`) : la page Réformes de l'Intérieur (Immigration → Canaux → Réformes) suit le format des cartes du catalogue — titre, attractivité, état (ouvert/fermé), résumé court ; un clic ouvre la carte en grand sur fond flou, avec le détail et les réglages (cases à cocher, champs) qui n'apparaissent que là, pas sur la carte repliée. Même mécanique que les cartes de recommandation (`cardModalHtml`, `data-card-click`).
- **Rattrapage et avance des contrats d'export** (`exportSurplus`) : le plafond hebdomadaire d'un contrat de livraison n'est plus un rythme fixe (`monthly ÷ semaines`) ; il vaut au moins ce rythme, mais s'il reste du retard sur le mois (une semaine manquée), la semaine suivante peut rattraper jusqu'au reste du mois exigé (`requiredVolume(c) − monthDelivered`) en une fois, et même l'expédier d'avance dès le début du mois si le stock et le quai le permettent. Seuls le stock du producteur et la place au quai limitent désormais l'envoi, jamais un rythme arbitraire.
- **Préparer une mission, formulaire aux champs étiquetés** (`.mission-form`) : chaque champ a sa légende au-dessus (au lieu d'une phrase dense avec les menus en ligne), le bouton d'envoi sur sa propre ligne.
- **Contrats entre États en cartes** (`stateContractsHtml`, `contractCard`) : la page Contrats des Relations extérieures remplace son grand tableau à 13 colonnes par une carte par engagement (3 par ligne, `.cards.contracts`, aucun défilement interne : la carte grandit avec son contenu). Une carte par genre, avec le détail qui manquait au tableau : **Livraison** (`contractCardDelivery`, reprend l'ancienne fiche orpheline `contractCard`) — phase, expéditions des 5 dernières semaines, dernier manque, acheminement (départ, en route, provenance du mois, reste à livrer, ce qui bloque), renégociation, ce qu'il faut pour honorer ; **Achat** (`contractCardSupplier`) — fournisseur trouvé par une mission ; **Accord commercial** (`contractCardAgreement`) — une section par produit, et pour l'export, le même détail hebdomadaire (cette semaine, reste du mois, mois dernier) ; **Prêt** (`contractCardLoan`) — encours, étapes de retard, garantie, et le contrat mixte (remboursement en nature) s'il y en a un. Triées comme avant (en retard ou en défaut d'abord).

## Patch v2 : répartition annuelle de l'excédent des sociétés publiques

- **Répartition** (`ANNUAL_PAYOUT` dans `data.js`, `enterpriseAnnualPayout` dans `sim.js`, une seule fonction, pourcentages en paramètres) : au bilan annuel, pour chaque société publique, excédent = trésorerie au-delà d'un seuil de sécurité (3 mois de charges — salaires, intrants, transport, usure, déjà suivis pour le coût de revient, `entChargesMonth` ; une société sans historique n'est pas ponctionnée). L'excédent se répartit en 50 % de dividende au Trésor (payé aussitôt), 20 % de réserve (reste simplement dans la société) et 30 % de budget d'expansion. Sous 200 d'excédent, rien ne bouge.
- **Programme d'expansion** : le budget est bloqué aussitôt (`ent.expansion.total/spent`, exclu des bénéfices gardés que l'agrandissement automatique mensuel peut utiliser). `expansionCandidates` liste les chantiers possibles au prix courant, du moins cher au plus cher : agrandir chaque site existant sous son maximum (niveau par niveau, borné par la terre libre de sa case — jamais un niveau illimité faute de gisement), puis jusqu'à 3 nouvelles exploitations (`maxNewSites`). Le budget couvre autant de chantiers que possible (glouton par coût croissant), programmés à intervalles réguliers sur l'année qui vient (`expansionProgramsWeek`, vérifié chaque semaine). À l'échéance, le chantier est lancé (`unlockExpansionSlot`) comme un agrandissement financé sur les bénéfices (`p.entType`) ; si le coût réel dépasse la somme débloquée (le prix a monté), le Trésor complète (`pendingCapital`, si `spendableCapital()` le permet) ; si le chantier devient impossible (site disparu, déjà en chantier, aucune case libre), la somme reste bloquée et c'est signalé (journal, alerte).
- **Affichage** : Finances → Entreprises publiques → Répartition annuelle (`annualPayoutsHtml`) — par société, charges mensuelles, seuil, excédent, dividende, réserve, budget d'expansion, nombre de chantiers programmés ; et le calendrier de tous les chantiers programmés (échéance, genre, somme débloquée, état). Le journal des choix enregistre la répartition de chaque société et chaque déblocage de chantier.

## Patch : contrats d'achat en fourniture régulière

- **Volume mensuel** : un contrat d'achat (« Achat », `state.suppliers[pays][bien]`) porte un volume par mois (`monthly`). `MARKETS[pays].sells[bien]` suit le même gabarit que `buys` : `[volMin, volMax, facteurMin, facteurMax]`. Le volume se négocie comme celui d'un contrat de vente (`partnerLimits` → `maxVol`, contre-proposition, refus au-delà de 20 %) ; la mission « Acheter un bien » a un champ « Volume mensuel ».
- **Fourniture régulière** (`supplierSuppliesMonth`, au changement de mois) : chaque contrat d'achat en vigueur part en une cargaison du volume convenu, commandée par la Société nationale de distribution par la route du pays et à son prix ; pas d'envoi si la route est fermée (poste frontière) ou si la Société n'a pas la trésorerie (message au journal). Le contrat reste aussi une route moins chère pour les besoins au-delà du volume.
- **Délai de déchargement = indicateur de renégociation** (`recordSupplierDelay`, `supplierRegularity`) : à la fin du déchargement d'une cargaison marquée (`supplierKey`), retard = jour de fin − arrivée prévue, gardé pour les 12 dernières cargaisons (`RENEWAL.supplierDelayHist`) ; « à l'heure » si moins de 10 jours (`supplierDelayOkDays`). À la délégation de renouvellement : au moins 90 % à l'heure, jusqu'à +20 % de volume ; moins de 70 %, −20 % ; le prix ne bouge pas (le retard vient surtout du quai de Rasi).
- **Fiche du contrat d'achat** : prix, volume, cargaison du mois (en route ou au mouillage, jours depuis l'arrivée prévue), délais des dernières cargaisons et part à l'heure, renégociation ; tampon « en retard » si la dernière cargaison a dépassé le délai.
- **Parties antérieures** : un contrat ou une offre d'achat sans volume reçoit le volume le plus bas que son pays propose.

## Patch : prospection lisible entre la case et l'Économie

- **Un seul état par case** (`prospectStage(c)` dans `ui.js`) : trois étapes, toujours dans cet ordre — 1 reconnaissance (indices), 2 étude détaillée (confirmation et taille), 3 gisement (un site l'exploite). Le même texte partout : ligne « Prospection » du panneau de la case (premier clic), fiche détaillée, pages de l'Économie.
- **Fiche de la case** : bandeau des trois étapes (faite, en cours, rien trouvé, à venir ; `prospectStepsHtml`, `.psteps`), état, indices, équipes libres, puis **la seule action qui vient ensuite** (`prospectCellHtml`) : campagne autour de la case (rayon 0 = cette case seule), étude détaillée, « Préparer » le site sur la case du gisement, ou lien vers la page où l'on suit ce qui est en cours ; sans équipe, un lien vers la page qui la règle. Un bouton de la fiche qui mène ailleurs (bureau, projet, entreprise, chantier) la referme.
- **L'étude détaillée suit la reconnaissance** : `startStudy` refuse une case pas encore reconnue (sauf étude déjà faite) ; une case reconnue sans indice peut s'étudier « quand même ».
- **Économie › Secteur minier** : la première page s'appelle « Prospection » et commence par « Où en est la prospection » (`prospectFunnelHtml` : les trois étapes pour tout le pays, et un lien vers la page où agir), puis l'équipe ; les cases des campagnes, des cases à étudier et des études en cours ouvrent leur fiche (`cellLink`, qui choisit aussi la case sur la carte) ; « Gisements reconnus » est un tableau (gisement, case, taille et niveau maximal, exploitation : site, chantier, ou « Préparer » sur la case, `depositUse`).

## Correctifs avant la v3

- **Lot 1, vue du PIB compacte** : Finances › PIB et ratios, nouvelle vue « Par produit », ouverte par défaut (`GDP_PRODUCT_TYPES` dans `data.js`, `products` dans `gdpViews`) : une ligne par type de produit (vivres et pêche, bois et charbon de bois, matériaux de construction, fer et outils, huile de palme et savon, construction, commerce et transport, services publics, logement, impôts) avec sa valeur et sa part du PIB ; un clic déplie le type sur ses produits (producteurs publics et privés d'un même bien additionnés), un seul à la fois, un second clic le referme (`table.fold`, jamais paginée). Les autres vues ne changent pas.
- **Exclusivité d'un contrat de vente** : elle réserve le bien au pays signataire ; elle ne bloque que les contrats de ce bien avec les autres pays, jamais un autre contrat avec le même pays (`acceptOffer`). Le refus nomme le pays qui a l'exclusivité et sa date de fin.
- **Lot 2, défaut du Trésor** : le Trésor est en défaut quand il ne peut plus payer une dépense ; quatre cas (`treasuryDefaultCauses`) : dépenses en capital sans financement (chantiers suspendus), salaires et fonctionnement impayés (arriérés), pénalités commerciales dues, mensualités de prêts étrangers impayées. À l'entrée d'un épisode (`treasuryDefaultWeek`, `state.defaultEpisode`), la partie se met en pause et ouvre Finances › Trésor › Défaut du Trésor (`treasuryDefaultAlarm`, `BUDGET.pauseOnDefault`) ; une seule pause par épisode, le déclencheur se réarme quand tout est payé et qu'aucun chantier n'attend de trésorerie (épisodes archivés).
- **Chantiers « Suspendu : fonds »** (`p.hold = { kind, cause, day }`, `holdProject`, `releaseProject`) : l'arrêt en cascade (un ministère par semaine, `STOP_ORDER`) suspend chantier par chantier ; un chantier suspendu reste en liste avec son avancement, ne prend ni ouvriers, ni salaires, ni vivres, ne réclame pas de matériaux, et rien de nouveau ne démarre de la file tant que des chantiers attendent la trésorerie. Reprise automatique (`resumeHeldProjects`) : le plus ancien d'abord (date de lancement), tant que les fonds disponibles (`resumeFunds` : trésorerie moins arriérés, pénalités dues et un mois de dépenses récurrentes) couvrent un mois de ses dépenses (`projectMonthNeed`, `BUDGET.resumeNeedMonths`). État affiché « en attente de fonds : cause » avec le tampon « Suspendu : fonds » ; compte à part dans le résumé des Chantiers. Les anciennes parties : l'arrêt par ministère devient une suspension de leurs chantiers. Un chantier en attente de matériaux garde son comportement : il ne paie que le travail fait (rien sans matériaux), ses ouvriers restent affectés, son camp mange ; le corps reste payé en entier sur le fonctionnement des Travaux publics.
