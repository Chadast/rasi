'use strict';
// Rasi – nouvelle partie : construction de l'état de départ (newGame).


function newGame(seed = MAP.seed) {
  for (const q in WAGES_BASE) WAGES[q] = WAGES_BASE[q];
  const { cells, riverPath } = generateMap(seed);
  const landing = findLanding(cells, riverPath);
  cells[idx(landing.x, landing.y)].pop = START.colonists;
  state = {
    version: SAVE_VERSION,
    gameUid: cloudNewId(), // lot BV4-1 : l'identité de la partie pour la partie en ligne
    parapheur: { next: 1, seen: {}, archive: [] }, // lot BV4-4 : numéros des pièces et archives des décisions
    seed,
    fishLot3: true, // pêche (choix fondateurs, lot 3) : rien à migrer
    day: 0,
    week: 0,
    treasury: START.treasury,
    cells,
    riverPath,
    landing,
    // Administration minimale dès 1860 : préfecture, police et douane au site de débarquement
    offices: START_OFFICES.map(type => ({ type, x: landing.x, y: landing.y })),
    depots: [{ id: 1, name: PORT.name, x: landing.x, y: landing.y, stock: { ...START_STOCK }, warehouse: true, reserve: { ...PORT_RESERVES }, carts: TRANSPORT.startCarts }],
    contracts: [],      // contrats de commerce signés (exportations)
    trade: { imports: {}, exports: {} }, // ce qui est entré et sorti la semaine passée
    importBlocked: {},  // biens que le Commerce n'a pas pu importer (trésorerie)
    pendingExports: 0,  // recettes d'exportation à encaisser au prochain tick
    port: { depotId: 1, quays: 0, unloadTPerWeek: PORT.beachUnloadTPerWeek, anchorage: findAnchorage(cells, landing), lastUnloadedT: 0 },
    extraPorts: [],     // ports suivants : chacun son quai, son mouillage, ses navires
    cartsUsed: 0,
    ships: [],      // navires commandés : en mer, puis au mouillage
    transports: [], // ordres de transport du port vers un dépôt
    inTransit: [],  // chargements sur la route
    pendingImports: 0,
    pendingOther: 0,  // dépenses ponctuelles (dossiers acceptés)
    taxRate: START.taxRate,
    grantsDue: {}, // lot A2 : dotations du Trésor aux districts, payées à l'étape des paiements
    districtTaxRate: DISTRICT.taxRate, // lot A1 : l'impôt sur le revenu des districts, un seul taux pour tous
    customsRate: TRADE_TAX.customs,
    dividendRate: ENTERPRISE.dividendRate,
    border: null,       // poste frontière (avant-poste nord) : entrée des routes de terre
    market: { stock: { ...START_MARKET } }, // stock des commerçants (privé, hors des dépôts de l'État)
    hh: null,           // comptes des ménages et des commerçants de la semaine écoulée
    enterprises: {},    // entreprises publiques par type : trésorerie, invendus, comptes
    gw: {}, goodsHist: [], // bilan des biens de la semaine, et des quatre dernières
    choices: [],        // journal des choix du joueur (et bilans annuels), téléchargeable pour l'audit
    wk: {},             // flux de la semaine en cours (douane, quai, dividendes…)
    gold: { outState: 0, outPrivate: 0, in: 0 }, // or sorti (importations payées à l'étranger) et entré (exportations), en cumul
    pendingCapital: 0,  // capital versé aux entreprises, payé au prochain tick
    firms: [],          // sociétés privées : trésorerie, prêt, comptes, comme une entreprise
    privateFinanceQueue: [], privateFinanceHistory: [], // lot R3 : dossiers des investisseurs en attente, 100 derniers décidés
    privFin: { filed: 0, funded: 0, refused: 0, installments: 0, installmentsPaid: 0, early: 0, earlyPaid: 0 }, // compteurs du financement privé
    financeR3: true,
    farmsR2e: true,
    livestockR5: true,
    foremenR6: true, demographyR6: true, demo: { carry: {}, m: {}, last: {}, y: {}, hist: [] }, // lot R6 : démographie
    corporateTaxRate: PRIVATE.corporateTax,
    pendingSubsidies: 0,
    month: 0,           // mois de la date courante (pour les dividendes)
    budgets: {},      // curseur d'OPEX par ministère (1 = besoin couvert)
    loyalty: {},      // confiance de chaque ministre (0 à 100), sa dernière raison dans trustWhy
    discontent: { founders: 0, contract: 0, migrants: 0 },
    groups: JSON.parse(JSON.stringify(START_GROUPS)), // population par groupe : actifs, personnes à charge, épargne
    channels: {          // canaux d'immigration (Intérieur, onglet Réformes)
      bahari: { open: false, subsidized: false, next: 0 },
      visiwani: { open: false, quotaPerYear: IMMIGRATION.visiwani.quotaPerYear, qualPerYear: 0, years: IMMIGRATION.visiwani.years, wage: IMMIGRATION.visiwani.wage, renew: false, next: 0 },
      continent: { open: false, acc: 0 },
    },
    laborContracts: [],  // lots de travailleurs sous contrat : effectif et fin du contrat
    diplomats: DIPLOMACY.startDiplomats, // envoyés (D) des Relations extérieures
    missions: [],        // missions commerciales en cours
    offers: [],          // offres rapportées par les missions, en attente
    suppliers: {},       // fournisseurs trouvés : pays → bien → { factor, endDay, exclusive }
    relations: Object.fromEntries(Object.keys(MARKETS).map(k => [k, DIPLOMACY.relationStart])),
    foreignR4: true, foreignEconomies: {}, // lot R4 : l'économie de chaque pays (population, productivité), créée à 1860
    labor: null,         // postes de l'administration et taux de pourvoi
    vacancyWeeks: 0,
    debt: { reserve: 0, open: false, bonds: [] },
    dossiers: [],
    cooldown: {},
    shipCount: 0,
    workforce: {},                     // actifs libres après l'administration, par qualification (recalculé chaque semaine)
    worksTechs: WORKS.techStart,       // techniciens permanents des Travaux publics (un par chantier)
    corps: { ...CORPS_START },
    indepLast: 0,                       // indépendants de la semaine passée (alerte quand on les chasse)
    wageIndex: 1,                       // indice du salaire que paient les entreprises (N, 1 au départ)
    wageIdx: { N: 1, Q: 1, T: 1, D: 1 }, // barème de l'État, par qualification (revu chaque janvier, marché du travail)
    prices: {},                         // prix intérieurs des biens produits à Rasi
    priceHist: [],                      // courbe mensuelle des prix intérieurs (2 ans)
    housingPurse: 0,                    // poste logement des ménages de la semaine, dépensé par housingWeek         // corps des ouvriers voulu par les Travaux publics
    projects: [],
    stages: [],     // étapes de piste : sites possibles de futurs bourgs
    facilities: [], // exploitations en régie : forêt, carrière, scierie
    towns: [],      // bourgs officiels (premier urbanisme)
    districts: [],  // districts : bourgs de 1 000 habitants et leur carré de 10 km
    prospect: { teams: 0, campaigns: [], studies: [] }, // prospection : équipes permanentes de l'Économie, campagnes, études
    facilityWorkers: { N: 0, Q: 0 },
    weekProdWages: 0,
    weekWages: 0,
    yearReports: { economy: [], enterprises: [] }, reportBase: {}, // rapports annuels aux archives du Gouverneur (state.reports : comptes rendus des missions)
    history: [],    // une ligne par semaine (Économie › Institut › Séries)
    monthly: [],    // une ligne par mois depuis 1860 : chômage, PIB, habitants, prix (sim_institut.js)
    nextId: 2,
    log: [],
    lastWeek: null,
  };
  afterMapChange();
  createDistribution();
  // Monnaie de départ : l'épargne apportée par les colons (dans la réserve privée), le fonds de roulement des commerçants
  state.hoard = 0;
  for (const k in state.groups) { const g = state.groups[k]; g.children = new Array(DEMOGRAPHY.adulthoodAge).fill(0); const n = Math.round(g.dependents * DEMOGRAPHY.childShare), adults = g.dependents - n; addKids(g, n); familyWork(g, adults); } // lot R6 : deux tiers des personnes à charge sont des enfants
  state.debt.reserve = Object.values(START_GROUPS).reduce((t, g) => t + g.savings, 0);
  state.places = { [idx(landing.x, landing.y)]: HOUSING.capitalStart }; // les cabanes des colons au débarquement
  state.traders = { cash: 0, loan: 0 }; // l'ancienne caisse commune : remplacée par les commerçants individuels
  createMerchants(TRADERS.startCash, START_MARKET);
  state.market.stock = {};
  refreshMarkets();
  initDefense(); // lot R13a : les corps de la Défense (la douane du port dès 1860), plafond d'effectifs = besoins du moment
  ensureMoneyState(); // crée aussi la société de transport (capital versé par le Trésor) et les chefs d'entreprise
  addLog(`Débarquement de ${fmtP(START.colonists)} colons. Le navire a laissé ${cargo('food', START_STOCK.food)}, ${fmt(START_STOCK.tools)} caisses d’outils, ${cargo('sawnWood', START_STOCK.sawnWood)} et ${fmt(TRANSPORT.startCarts)} charrettes. Préfecture, poste de police et douane ouvrent au débarquement.`);
  // v3 : fondation de l'État. Le noyau (Gouverneur, Finances, Intérieur, Travaux publics) travaille dès le premier jour, dans des
  // bureaux de fortune ; une cérémonie de fondation toutes les deux semaines. La commission a affrété les matériaux de leurs bâtiments.
  state.foundings = Object.fromEntries(Object.entries(FOUNDING.core).map(([id, w]) => [id, { day: w * 7, done: false }]));
  state.journal = [];
  state.founding = null;
  applyStandards(); // lot V4I-1 : la fiche des bâtiments sans standard (une partie chargée avant a pu garder le standard de la sienne)
  commissionShips();
  foundStartWarehouses(); // lot V4E-2 : le port à 5 niveaux et les entrepôts de départ des centrales et de la Société (vestiges de la base arrière)
  addLog(`La commission a affrété ${fmt(state.ships.filter(commissionShip).length)} navires : ils mouillent devant le port avec les matériaux de ${FOUNDING.commission.map(t => PROJECTS[t].name.toLowerCase()).join(', ')}. Chaque chantier recevra ce qu’il demande, débarqué sur le quai.`);
  namePlaces(); // les cases du débarquement reçoivent leur nom de lieu
  updateDistricts(); // lot V4A-0 : le district de la capitale naît le 1er janvier 1860 (sa fenêtre de nommage s'ouvre au premier jour)
  openFounding('governor');
  councilState(); // conseil local : les sièges dont la couche existe le premier jour
  cloudOnGameLoaded(); // lot BV4-1 : une nouvelle partie reçoit sa ligne en ligne si on est connecté
}
