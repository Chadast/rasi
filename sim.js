'use strict';
// sim.js – état du jeu, génération de la carte, boucle hebdomadaire, journal des choix, sauvegarde (le rendu est dans ui.js).

// ================= Outils =================
const S = MAP.size;
const idx = (x, y) => y * S + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < S && y < S;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Formateurs créés une seule fois (toLocaleString en recrée un à chaque appel, ce qui coûte cher dans les tableaux)
const NUM_FR = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
// Au centième quand le nombre n'est pas entier (productivités, tonnages, prix unitaires, pourcentages) ;
// au-delà de 1 000, à l'unité (sommes d'argent, grands tonnages) ; jamais « −0 »
const fmt = n => { const v = Math.abs(n) >= 1000 ? Math.round(n) : Math.round(n * 100) / 100; return NUM_FR.format(v === 0 ? 0 : v); };
// Texte venu de l'extérieur (saisi par le joueur, ou lu dans un fichier importé) : jamais interprété comme du HTML
const esc = t => String(t ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
// Personnes : toujours en entier (pas de demi-humain), partout, journal CSV compris
const fmtP = n => fmt(Math.round(n));
const fmtSigned = n => (fmt(Math.abs(n)) === '0' ? '' : n > 0 ? '+' : '−') + fmt(Math.abs(n));
const cellName = c => 'ABCDEFGHIJKLMNOPQRST'[c.x] + (c.y + 1);
const cellAt = (x, y) => (inMap(x, y) ? state.cells[idx(x, y)] : null);
const isLandCell = c => c && c.terrain !== 'sea';

// Aléatoire déterministe (mulberry32)
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bruit de valeur lissé : grille de valeurs aléatoires interpolées, pas en cases
function makeNoise(rng, step) {
  const n = Math.ceil(S / step) + 2;
  const lattice = [];
  for (let i = 0; i < n * n; i++) lattice.push(rng());
  const v = (i, j) => lattice[j * n + i];
  const smooth = t => t * t * (3 - 2 * t);
  return function (x, y) {
    const gx = x / step, gy = y / step;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const fx = smooth(gx - x0), fy = smooth(gy - y0);
    const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * fx;
    const bot = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * fx;
    return top + (bot - top) * fy;
  };
}

// ================= Génération de la carte =================
function generateMap(seed) {
  const rng = makeRng(seed);
  const coarse = makeNoise(rng, 5), fine = makeNoise(rng, 2), woods = makeNoise(rng, 3);
  const relief = (x, y) => 0.65 * coarse(x + 0.5, y + 0.5) + 0.35 * fine(x + 0.5, y + 0.5);

  // 1. Silhouette du cap : large au nord, qui se resserre vers la pointe sud
  const edgeL = [], edgeR = [];
  for (let y = 0; y < S; y++) {
    const half = y <= 9 ? 8.6 : 8.6 - (y - 9) * 0.5;
    edgeL.push(S / 2 - half + (rng() - 0.5) * 0.8);
    edgeR.push(S / 2 + half + (rng() - 0.5) * 0.8);
  }
  const isLand = (x, y) => inMap(x, y) && y <= MAP.southmostLandRow && x + 0.5 > edgeL[y] && x + 0.5 < edgeR[y];

  // 2. Fleuve : vient du voisin du nord, coule d'est en ouest derrière le dos d'âne, le perce vers la lagune
  const riverPath = [];
  const addRiver = (x, y) => {
    if (isLand(x, y) && !riverPath.some(p => p[0] === x && p[1] === y)) riverPath.push([x, y]);
  };
  let rx = MAP.riverEastCol;
  for (let y = 0; y < MAP.riverRow; y++) {
    addRiver(rx, y);
    if (rng() < 0.3) {
      rx = clamp(rx + (rng() < 0.5 ? -1 : 1), MAP.riverEastCol - 1, MAP.riverEastCol + 1);
      addRiver(rx, y);
    }
  }
  let ry = MAP.riverRow;
  for (let x = rx; x >= MAP.riverMouthCol; x--) {
    addRiver(x, ry);
    if (x > MAP.riverMouthCol && rng() < 0.25) {
      ry = ry === MAP.riverRow ? MAP.riverRow - 1 : MAP.riverRow;
      addRiver(x, ry);
    }
  }
  for (let y = ry + 1; y <= MAP.coastRows[0]; y++) addRiver(MAP.riverMouthCol, y);
  const riverSet = new Set(riverPath.map(([x, y]) => idx(x, y)));

  // 3. Terrain, altitude, forêt
  const bandOf = y =>
    y <= MAP.plateauRows[1] ? 'plateau' :
    y <= MAP.mountainRows[1] ? 'mountain' :
    y <= MAP.plainRows[1] ? 'plain' :
    y < MAP.coastRows[0] ? 'ridge' : 'coast';

  const cells = [];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = relief(x, y);
      let bank = 'sea';
      if (isLand(x, y)) {
        const band = bandOf(y);
        const nextToSea = !isLand(x - 1, y) || !isLand(x + 1, y) || !isLand(x, y - 1) || !isLand(x, y + 1);
        if (band === 'mountain' && MAP.passCols.includes(x)) bank = 'pass';
        else if (band === 'coast') bank = nextToSea ? 'beach' : 'lagoon';
        else bank = band;
      }
      const river = riverSet.has(idx(x, y));
      let alt = altitudeOf(bank, y, n);
      if (river) alt = y >= MAP.riverRow - 1 ? 10 + 20 * n : alt * 0.8;
      const threshold = FOREST_THRESHOLD[bank];
      const forest = !river && threshold !== undefined && woods(x + 0.5, y + 0.5) + (rng() - 0.5) * 0.15 > threshold;
      cells.push({ x, y, terrain: river ? 'river' : bank, bank, alt, forest, deposit: null, pop: 0, coverage: 0 });
    }
  }

  // 4. Gisements cachés, cohérents avec le relief
  const land = cells.filter(c => c.terrain !== 'sea');
  for (const c of land) {
    const nearRiver = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => riverSet.has(idx(c.x + dx, c.y + dy)));
    if (c.terrain === 'ridge' && rng() < 0.35) c.deposit = 'limestone';
    else if (c.terrain === 'plain' && nearRiver && rng() < 0.4) c.deposit = 'clay';
  }
  const peaks = land.filter(c => c.terrain === 'mountain').sort((a, b) => b.alt - a.alt);
  if (peaks.length) peaks[0].deposit = 'iron';
  if (peaks.length > 1) peaks[1 + Math.floor(rng() * (peaks.length - 1))].deposit = 'sulfur';
  const plateau = land.filter(c => c.terrain === 'plateau' && !c.deposit);
  for (let i = 0; i < 3 && plateau.length; i++) plateau.splice(Math.floor(rng() * plateau.length), 1)[0].deposit = 'coal';
  // Phase 2 : d'autres veines de fer dans la chaîne de montagnes, et la taille de chaque gisement (tirage à part, la carte ne change pas)
  for (const c of land) if ((c.terrain === 'mountain' || c.terrain === 'pass') && !c.deposit && cellHash(seed, c.x, c.y, 1) < 0.12) c.deposit = 'iron';
  for (const c of land) if (c.deposit) c.depositSize = depositSizeOf(seed, c);

  // 5. Palmeraies : basses terres humides, au bord de la lagune ou du fleuve
  const wet = c => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = inMap(c.x + dx, c.y + dy) && cells[idx(c.x + dx, c.y + dy)]; return n && (n.terrain === 'lagoon' || n.terrain === 'river'); });
  for (const c of land) {
    if (c.forest || c.terrain === 'river' || c.terrain === 'lagoon' || c.alt > PALMS.maxAlt || !wet(c)) continue;
    if (rng() < PALMS.chance) c.palm = true;
  }

  return { cells, riverPath };
}

// Tirage déterministe par case, indépendant du générateur de la carte
function cellHash(seed, x, y, k) {
  let h = (seed * 374761393 + x * 668265263 + y * 2147483647 + k * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const depositSizeOf = (seed, c) => { const r = cellHash(seed, c.x, c.y, 2); return r < 0.5 ? 'small' : r < 0.85 ? 'medium' : 'large'; };
function altitudeOf(terrain, y, n) {
  switch (terrain) {
    case 'beach': return 2 + 8 * n;
    case 'lagoon': return 1 + 2 * n;
    case 'ridge': return 30 + 50 * n;
    case 'plain': {
      const t = (y - MAP.plainRows[0]) / (MAP.plainRows[1] - MAP.plainRows[0]);
      return clamp(250 - 160 * t + (n - 0.5) * 40, 80, 250);
    }
    case 'mountain': return 550 + 450 * n;
    case 'pass': return 480 + 60 * n;
    case 'plateau': return 300 + 200 * n;
    default: return 0;
  }
}

// Site de débarquement : la plage la plus proche de l'embouchure du fleuve
function findLanding(cells, riverPath) {
  const [mx, my] = riverPath[riverPath.length - 1];
  let best = null, bestD = Infinity;
  for (const c of cells) {
    if (c.terrain !== 'beach') continue;
    const d = Math.hypot(c.x - mx, c.y - my);
    if (d < bestD) { bestD = d; best = c; }
  }
  return { x: best.x, y: best.y };
}

// ================= État =================
let state = null;
let travel = null;     // temps de trajet à pied entre cases (jours), cache S²×S²
let cartTravel = null; // temps de trajet des charrettes selon la surface
let cartLoadCache = new Map(); // charge moyenne d'une charrette entre deux cases, selon les surfaces traversées
const surfaceOf = c => c.paved ? 'paved' : c.road ? 'track' : 'offroad';
// Charge d'une charrette sur un trajet : la moyenne des surfaces traversées, pondérée par le temps passé sur chacune
function cartLoad(a, b) {
  const k = idx(a.x, a.y) * S * S + idx(b.x, b.y);
  if (cartLoadCache.has(k)) return cartLoadCache.get(k);
  let load = CART_SURFACE[surfaceOf(a)].load;
  const path = a === b ? null : cartPath(a, b);
  if (path && path.length > 1) {
    let t = 0, w = 0;
    for (const [x, y] of path) { const c = cellAt(x, y); t += c.cartCross; w += c.cartCross * CART_SURFACE[surfaceOf(c)].load; }
    load = t > 0 ? w / t : load;
  }
  cartLoadCache.set(k, load);
  return load;
}
// Chemin des charrettes (Dijkstra sur les temps en charrette)
function cartPath(a, b) {
  const N = S * S, prev = new Int32Array(N).fill(-1);
  const src = idx(a.x, a.y), dst = idx(b.x, b.y);
  const dist = dijkstra(src, 'cartCross', new Float32Array(N), prev, dst);
  if (!isFinite(dist[dst])) return null;
  const path = [];
  for (let i = dst; i !== -1; i = prev[i]) path.unshift([i % S, (i / S) | 0]);
  return path;
}
// Plus courts chemins depuis une case (8 voisins), avec une file de priorité (tas binaire).
// dist : tableau à remplir ; prev (facultatif) : case précédente ; stop (facultatif) : case où s'arrêter.
const heapNodes = new Int32Array(S * S * 8), heapKeys = new Float64Array(S * S * 8);
function dijkstra(src, field, dist, prev = null, stop = -1) {
  const N = S * S, done = new Uint8Array(N), cells = state.cells;
  dist.fill(Infinity);
  dist[src] = 0;
  let n = 0;
  const push = (node, key) => {
    let i = n++;
    while (i > 0) { const p = (i - 1) >> 1; if (heapKeys[p] <= key) break; heapNodes[i] = heapNodes[p]; heapKeys[i] = heapKeys[p]; i = p; }
    heapNodes[i] = node; heapKeys[i] = key;
  };
  const pop = () => {
    const top = heapNodes[0], lastN = heapNodes[--n], lastK = heapKeys[n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && heapKeys[c + 1] < heapKeys[c]) c++;
      if (heapKeys[c] >= lastK) break;
      heapNodes[i] = heapNodes[c]; heapKeys[i] = heapKeys[c]; i = c;
    }
    heapNodes[i] = lastN; heapKeys[i] = lastK;
    return top;
  };
  push(src, 0);
  while (n > 0) {
    const u = pop();
    if (done[u]) continue;
    done[u] = 1;
    if (u === stop) break;
    const ux = u % S, uy = (u / S) | 0, du = dist[u], cu = cells[u][field];
    for (let dy = -1; dy <= 1; dy++) {
      const y = uy + dy;
      if (y < 0 || y >= S) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const x = ux + dx;
        if ((!dx && !dy) || x < 0 || x >= S) continue;
        const vi = y * S + x, v = cells[vi];
        if (done[vi] || v.terrain === 'sea') continue;
        const d = du + (cu + v[field]) / 2 * (dx && dy ? Math.SQRT2 : 1);
        if (d < dist[vi]) { dist[vi] = d; if (prev) prev[vi] = u; push(vi, d); }
      }
    }
  }
  return dist;
}

function newGame(seed = MAP.seed) {
  for (const q in WAGES_BASE) WAGES[q] = WAGES_BASE[q];
  const { cells, riverPath } = generateMap(seed);
  const landing = findLanding(cells, riverPath);
  cells[idx(landing.x, landing.y)].pop = START.colonists;
  state = {
    version: SAVE_VERSION,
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
    port: { depotId: 1, level: 'beach', unloadTPerWeek: PORT.beachUnloadTPerWeek, anchorage: findAnchorage(cells, landing), lastUnloadedT: 0 },
    extraPorts: [],     // ports suivants : chacun son quai, son mouillage, ses navires
    cartsUsed: 0,
    ships: [],      // navires commandés : en mer, puis au mouillage
    transports: [], // ordres de transport du port vers un dépôt
    inTransit: [],  // chargements sur la route
    pendingImports: 0,
    pendingOther: 0,  // dépenses ponctuelles (dossiers acceptés)
    taxRate: START.taxRate,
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
    corporateTaxRate: PRIVATE.corporateTax,
    pendingSubsidies: 0,
    month: 0,           // mois de la date courante (pour les dividendes)
    budgets: {},      // curseur d'OPEX par ministère (1 = besoin couvert)
    loyalty: {},      // loyauté par ministère
    discontent: { founders: 0, contract: 0, migrants: 0 },
    groups: JSON.parse(JSON.stringify(START_GROUPS)), // population par groupe : actifs, personnes à charge, épargne
    channels: {          // canaux d'immigration (Intérieur, onglet Réformes)
      bahari: { open: false, subsidized: false, next: 0 },
      visiwani: { open: false, quotaPerYear: IMMIGRATION.visiwani.quotaPerYear, techPerYear: 0, years: IMMIGRATION.visiwani.years, wage: IMMIGRATION.visiwani.wage, renew: false, next: 0 },
      continent: { open: false, acc: 0 },
    },
    laborContracts: [],  // lots de travailleurs sous contrat : effectif et fin du contrat
    diplomats: DIPLOMACY.startDiplomats, // envoyés (D) des Relations extérieures
    missions: [],        // missions commerciales en cours
    offers: [],          // offres rapportées par les missions, en attente
    suppliers: {},       // fournisseurs trouvés : pays → bien → { factor, endDay, exclusive }
    relations: Object.fromEntries(Object.keys(MARKETS).map(k => [k, DIPLOMACY.relationStart])),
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
    wageIndex: 1,                       // indice des salaires (indexés chaque janvier, à 50 % de la hausse des prix)
    cpiAtIndex: 1,                      // indice des prix à la dernière indexation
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
    history: [],    // une ligne par semaine pour l'Institut des statistiques (Économie › Séries)
    nextId: 2,
    log: [],
    lastWeek: null,
  };
  afterMapChange();
  createDistribution();
  // Monnaie de départ : l'épargne apportée par les colons (dans la réserve privée), le fonds de roulement des commerçants
  state.hoard = 0;
  state.debt.reserve = Object.values(START_GROUPS).reduce((t, g) => t + g.savings, 0);
  state.places = { [idx(landing.x, landing.y)]: HOUSING.capitalStart }; // les cabanes des colons au débarquement
  state.traders = { cash: 0, loan: 0 }; // l'ancienne caisse commune : remplacée par les commerçants individuels
  createMerchants(TRADERS.startCash, START_MARKET);
  state.market.stock = {};
  refreshMarkets();
  ensureMoneyState(); // crée aussi la société de transport (capital versé par le Trésor) et les chefs d'entreprise
  addLog(`Débarquement de ${fmtP(START.colonists)} colons. Le navire a laissé ${cargo('food', START_STOCK.food)}, ${fmt(START_STOCK.tools)} caisses d’outils et ${fmt(TRANSPORT.startCarts)} charrettes. Préfecture, poste de police et douane ouvrent au débarquement.`);
  // v3 : fondation de l'État. Le noyau (Gouverneur, Finances, Intérieur, Travaux publics) travaille dès le premier jour, dans des
  // bureaux de fortune ; une cérémonie de fondation toutes les deux semaines. La commission a affrété les matériaux de leurs bâtiments.
  state.foundings = Object.fromEntries(Object.entries(FOUNDING.core).map(([id, w]) => [id, { day: w * 7, done: false }]));
  state.journal = [];
  state.founding = null;
  commissionShips();
  addLog(`La commission a affrété ${fmt(state.ships.filter(commissionShip).length)} navires : ils mouillent devant le port avec les matériaux de ${FOUNDING.commission.map(t => PROJECTS[t].name.toLowerCase()).join(', ')}. Chaque chantier recevra ce qu’il demande, débarqué sur le quai.`);
  openFounding('governor');
}
// Partie d'avant la v3 : le Gouverneur, les Finances et l'Intérieur sont fondés (choix d'avant la v3) et gardent leur pleine capacité ;
// les autres ministères sont fondés à l'achèvement de leur bâtiment, comme avant (pas de calendrier rétroactif)
function migrateFounding() {
  state.foundings = state.foundings || {};
  state.hqGranted = [...new Set([...(state.hqGranted || []), 'governor', 'finance', 'interior'])];
  for (const id of foundable()) if (hqBuilt(id) && !state.foundings[id]) state.foundings[id] = { day: state.day, done: true, legacy: true, choices: {} };
  state.foundingByBuilding = true;
  state.journal = state.journal || [];
  state.founding = null;
}
// Choix fondateurs revus (docs/V3_CHOIX_FONDATEURS.md, lot 1) : dans une partie antérieure, le régime foncier et les terres déjà
// occupées passent de l'Agriculture au régime foncier de l'Intérieur ; un choix ou une option retirés reviennent au fonctionnement
// de base, avec une ligne au Journal officiel. À chaque chargement, sans effet la seconde fois.
const RETIRED_CHOICES = { // [nom du choix, { option retirée: son nom }] : seulement ce qui n'était pas le fonctionnement de base
  governor: { administration: ['Administration du territoire', { mixte: 'Mixte', indirecte: 'Indirecte' }], missions: ['Missions de l’État', { minimal: 'État minimal', paternaliste: 'État paternaliste' }] },
  works: { execution: ['Mode d’exécution', { mixte: 'Mixte', adjudication: 'Adjudication', prestations: 'Prestations en travail' }] },
  interior: { statut: ['Statut des arrivants', { separe: 'Statut séparé' }], gouvernance: ['Gouvernance locale', { notables: 'Conseils de notables', elue: 'Conseils élus' }] },
  commerce: { exports: ['Régime d’exportation', { office: 'Office de commercialisation' }] },
  economy: { prospection: ['Prospection', { primes: 'Primes aux prospecteurs', concessions: 'Permis de recherche' }] },
};
// Pêche (lot 3) : les quotas sont tenus par des gardes-pêche, le repos ferme octobre. Une ligne au journal, une seule fois.
function migrateFishing() {
  if (state.fishLot3) return;
  state.fishLot3 = true;
  const ch = ((state.foundings || {}).agriculture || {}).choices || {};
  if (ch.peche === 'quotas') addLog('Pêche : le quota de chaque case est désormais sa prise soutenable, partagée entre ses pêcheries ; il faut un garde-pêche (Q) par case qui pêche, payé par l’Agriculture.');
  if (ch.peche === 'repos') addLog('Pêche : le repos biologique ferme désormais la pêche chaque mois d’octobre (les pêcheurs restent payés) ; le banc se refait 30 % plus vite.');
}
function migrateFoundingChoices() {
  const Fs = state.foundings || {}, who = id => (Fs[id] && Fs[id].minister) || (ministerOf(id) || {}).name || '—';
  const retired = [];
  const A = Fs.agriculture && Fs.agriculture.choices;
  if (A && ('foncier' in A || 'occupees' in A)) {
    const reg = A.occupees === 'indemnisees' ? 'baux' : A.occupees === 'confirmees' || A.foncier === 'titres' ? 'titres' : 'domaine';
    const I = Fs.interior;
    if (I && I.done && !(I.choices || {}).foncier) {
      (I.choices = I.choices || {}).foncier = reg;
      journalOfficiel('interior', who('interior'), 'Régime foncier (repris de l’Agriculture)', FOUNDING_CHOICES.interior.foncier.options[reg].name);
    }
    if (A.foncier === 'titres') { journalOfficiel('agriculture', who('agriculture'), 'Concessions des ressources (option retirée)', 'Accordées d’office jusqu’ici : chaque demande repasse en dossier'); retired.push('concessions d’office'); }
    if (A.foncier === 'coutumier') { journalOfficiel('agriculture', who('agriculture'), 'Régime foncier (option retirée)', 'Droit coutumier : le territoire est présumé vierge, 1 ha par indépendant'); retired.push('droit coutumier'); }
    delete A.foncier; delete A.occupees;
    state.fxVersion = (state.fxVersion || 0) + 1;
  }
  for (const m in Fs) {
    const C = Fs[m].choices;
    if (!C) continue;
    for (const k of Object.keys(C)) {
      const def = (FOUNDING_CHOICES[m] || {})[k];
      if (def && def.options[C[k]]) continue;
      const old = (RETIRED_CHOICES[m] || {})[k];
      if (old && old[1][C[k]]) { journalOfficiel(m, who(m), `${old[0]} (option retirée)`, `${old[1][C[k]]} : retour au fonctionnement de base`); retired.push(`${old[0].toLowerCase()} « ${old[1][C[k]]} »`); }
      if (def) C[k] = def.default; else delete C[k];
      state.fxVersion = (state.fxVersion || 0) + 1;
    }
  }
  if (retired.length) addLog(`Choix fondateurs revus : les options qui ne faisaient pas ce qu’elles annonçaient reviennent au fonctionnement de base (${retired.join(', ')}). Inscrit au Journal officiel.`);
}

// L'Industrie et les Mines (ministères de la famille de l'Économie) : les chantiers des ateliers, carrières et mines d'une partie
// antérieure passent à leur nouveau ministère porteur ; les directeurs de l'Économie suivent leur direction. Sans effet la seconde fois.
// La recherche « Coupes réglées » (une politique, jusque dans le nom) devient la scie passe-partout : mêmes effets, autre clé
function migrateTechKeys() {
  const ren = { rotation: 'crosscutSaw' }, R = state.research;
  for (const [o, n] of Object.entries(ren)) {
    if (R && R.techs && R.techs[o]) { R.techs[n] = R.techs[o]; delete R.techs[o]; } // la nouvelle clé n'a pu naître que vide au chargement
    for (const p of (R && R.programs) || []) if (p.tech === o) p.tech = n;
    for (const f of state.facilities || []) if (f.techs && f.techs[o]) { f.techs[n] = f.techs[n] || f.techs[o]; delete f.techs[o]; }
  }
}
function migrateIndustryMines() {
  for (const p of state.projects || []) {
    if (p.ministry !== 'economy') continue;
    const f = p.type === 'expand' && p.facilityId ? (state.facilities || []).find(x => x.id === p.facilityId) : null;
    const t = f ? f.type : (PROJECTS[p.type] && PROJECTS[p.type].effect || {}).facility;
    const tpl = t && PROJECTS[facilityTemplate(t)];
    if (tpl && tpl.ministry !== 'economy') p.ministry = tpl.ministry;
  }
  const D = state.people && state.people.directors;
  if (D) for (const [a, b] of [['economy:light', 'industry:light'], ['economy:heavy', 'industry:heavy'], ['economy:mining', 'mines:quarries']]) if (D[a] && !D[b]) { D[b] = D[a]; delete D[a]; }
}

// Mouillage : la case de mer la plus proche du débarquement
function findAnchorage(cells, landing) {
  let best = null, bestD = Infinity;
  for (const c of cells) {
    if (c.terrain !== 'sea') continue;
    const d = Math.hypot(c.x - landing.x, c.y - landing.y) + (c.y < landing.y ? 0.5 : 0); // préférer le large au sud
    if (d < bestD) { bestD = d; best = c; }
  }
  return { x: best.x, y: best.y };
}

// Recherche par identifiant avec un index tenu à jour : il se reconstruit si la liste a changé
// (ajout, retrait, tri, remplacement), vérifié à chaque appel par la position de l'objet trouvé.
const idIndexes = new WeakMap();
function byId(list, id) {
  if (!list) return undefined;
  const ix = idIndexes.get(list);
  if (ix && ix.len === list.length) {
    const i = ix.pos.get(id);
    if (i !== undefined && list[i] && list[i].id === id) return list[i];
  }
  const pos = new Map();
  list.forEach((o, i) => { if (o && !pos.has(o.id)) pos.set(o.id, i); });
  idIndexes.set(list, { len: list.length, pos });
  const i = pos.get(id);
  return i === undefined ? undefined : list[i];
}
const depotById = id => byId(state.depots, id);
const portDepot = () => depotById(state.port.depotId);
// Tous les ports (le premier, puis les suivants) ; le port d'un navire ; le port le plus proche d'un dépôt
const allPorts = () => [state.port, ...(state.extraPorts || [])];
const portOf = id => allPorts().find(P => P.depotId === id) || state.port;
const isPortDepot = d => allPorts().some(P => P.depotId === d.id);
// Niveau d'un port (anciennes parties : déduit du quai)
const portLevel = P => P.level || (P.unloadTPerWeek >= 400 ? 'extended' : P.built ? 'port' : P.jetty ? 'jetty' : 'beach');
// Quai effectif : il faut payer et pourvoir les dockers du Commerce
const quayCapacity = P => P.unloadTPerWeek * (portLevel(P) === 'beach' ? 1 : Math.max(0.3, funded('transport') * staffed('transport'))) * (P.shedShort ? QUAY_SHEDS.shortQuay : 1);
const nearestPort = (d, list = allPorts()) => list.slice().sort((a, b) => cartDays(cellOf(depotById(a.depotId)), cellOf(d)) - cartDays(cellOf(depotById(b.depotId)), cellOf(d)))[0];
// Vocation d'un port, choisie aux Transports : polyvalent (tout), import (navires d'importation, passagers ; il ne reçoit pas la
// production des autres sites), export (il reçoit la production des biens choisis et c'est de là qu'ils partent à l'étranger)
const vocationOf = P => P.vocation || 'mixed';
const portAt = d => allPorts().find(P => P.depotId === d.id); // le port de ce dépôt, ou rien
const exportsGood = (P, g) => vocationOf(P) === 'export' && (P.exportGoods || []).includes(g);
// Ports où arrivent les importations : tous sauf ceux d'export, s'il en reste un
const importPorts = () => { const all = allPorts(), ok = all.filter(P => vocationOf(P) !== 'export'); return ok.length ? ok : all; };
// Le port d'arrivée (state.port) : le port d'import au plus grand quai, sinon un port polyvalent, sinon n'importe lequel. Il reçoit
// les navires qui n'ont pas d'autre destination, les passagers, l'eau du puits, la douane et la réserve de charrettes.
function reassignLanding(except = null) {
  const all = allPorts().filter(P => P !== except);
  if (!all.length) return;
  const tier = v => all.filter(P => vocationOf(P) === v);
  const pool = tier('import').length ? tier('import') : tier('mixed').length ? tier('mixed') : all;
  const best = pool.slice().sort((a, b) => b.unloadTPerWeek - a.unloadTPerWeek)[0];
  const old = state.port;
  if (old !== except && pool.includes(old) && old.unloadTPerWeek >= best.unloadTPerWeek) return;
  if (old !== except) for (const sh of state.ships) if (!sh.portId && sh.status !== 'done') sh.portId = old.depotId; // ils gardent leur destination
  state.extraPorts = [...(old !== except ? [old] : []), ...(state.extraPorts || []).filter(x => x !== best && x !== except)];
  state.port = best;
  const d = depotById(best.depotId), customs = state.offices.find(o => o.type === 'customs');
  if (customs) { customs.x = d.x; customs.y = d.y; }
  addLog(`${d.name} devient le port d’arrivée : navires sans autre destination, passagers, douane et réserve de charrettes.`);
}
function setPortVocation(depotId, vocation, good = null, on = true) {
  const P = allPorts().find(x => x.depotId === depotId);
  if (!P) return 'Ce port n’existe plus.';
  if (good) { const set = new Set(P.exportGoods || []); if (on) set.add(good); else set.delete(good); P.exportGoods = [...set]; }
  else P.vocation = ['mixed', 'import', 'export'].includes(vocation) ? vocation : 'mixed';
  reassignLanding();
  return null;
}
const depotAt = c => state.depots.find(d => d.x === c.x && d.y === c.y);
const cellOf = o => cellAt(o.x, o.y);
const dateOf = day => new Date(Date.UTC(START.year, 0, 1 + day));
const DATE_SHORT = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const DATE_LONG = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
// Une date hors de portée (échéance absurde, valeur manquante) s'affiche « — » au lieu de faire planter la page
const shortDate = day => { const t = dateOf(day); return isNaN(t.getTime()) ? '—' : DATE_SHORT.format(t); };
const qtyLabel = (good, q) => `${fmt(q)} ${GOODS[good].unit}`;
// Tonnes ↔ unités d'un bien (vivres en sacs de 100 kg, poisson en kg)
const tOf = (g, q) => q * GOODS[g].tons;
const qOf = (g, t) => t / GOODS[g].tons;
// Poids d'une cargaison quand le bien ne se compte pas en tonnes (outils, biens de consommation : caisses de 50 kg)
const tonsNote = (good, q) => GOODS[good].unit === 't' || GOODS[good].migrants ? '' : ` (${fmt(q * GOODS[good].tons)} t)`;
// « 300 t de bois scié », mais « 5 charrettes à bœufs » et « 1 équipe de 5 ouvriers qualifiés (Q) »
const cargo = (good, q) => GOODS[good].fleet || GOODS[good].migrants ? `${fmt(q)} × ${GOODS[good].name.charAt(0).toLowerCase() + GOODS[good].name.slice(1)}` : `${qtyLabel(good, q)} ${ofGood(good)}`;

function addLog(msg) {
  state.log.unshift({ day: state.day, msg });
  if (state.log.length > 40) state.log.length = 40;
}

// À appeler quand le terrain, les routes ou les bureaux changent
function afterMapChange() {
  for (const c of state.cells) {
    const speed = TERRAINS[c.terrain].speed * (c.forest ? FOREST_SPEED : 1);
    c.cross = c.road ? roadCross(c) : speed > 0 ? MAP.cellKm / (WALK_KM_PER_DAY * speed) : Infinity;
    // Charrettes : au pas des bœufs hors piste, mais roulantes sur une piste aménagée
    const surf = CART_SURFACE[surfaceOf(c)], mount = isMountain(c) ? 0.7 : 1;
    c.cartCross = speed <= 0 ? Infinity : surfaceOf(c) === 'offroad'
      ? MAP.cellKm / (WALK_KM_PER_DAY * surf.speed * speed)       // hors piste : le terrain compte (forêt, marais, montagne)
      : MAP.cellKm / (WALK_KM_PER_DAY * surf.speed * mount);
  }
  cartLoadCache = new Map();
  rebuildTravelCache();
  updateLabor();
  computeCoverage();
}

// Dijkstra depuis chaque case de terre (8 voisins). Calculé une fois, recalculé si une route change.
function rebuildTravelCache() {
  travel = allPairs('cross');
  cartTravel = allPairs('cartCross');
}
function allPairs(field) {
  const N = S * S;
  const out = new Float32Array(N * N).fill(Infinity);
  const land = [];
  for (let i = 0; i < N; i++) if (isLandCell(state.cells[i])) land.push(i);
  for (const src of land) dijkstra(src, field, out.subarray(src * N, src * N + N));
  return out;
}
const travelDays = (a, b) => travel[idx(a.x, a.y) * S * S + idx(b.x, b.y)];
const cartDays = (a, b) => cartTravel[idx(a.x, a.y) * S * S + idx(b.x, b.y)];

// Couverture : pleine dans un rayon, puis décroissante jusqu'à zéro ; meilleure valeur retenue
function computeCoverage() {
  const reach = fxM('coverage'); // portée de l'administration selon les choix fondateurs du Gouverneur
  for (const c of state.cells) {
    let best = 0;
    if (isLandCell(c)) {
      for (const o of state.offices) {
        const t = OFFICE_TYPES[o.type];
        if (t.noCoverage) continue;
        const d = Math.max(0, Math.hypot(c.x - o.x, c.y - o.y) * MAP.cellKm - (c.road ? ROAD.coverageKm : 0)); // une route porte l'administration plus loin
        // couverture × capacité du bureau (le budget du ministère qui le tient)
        const full = t.fullKm * reach, zero = t.zeroKm * reach;
        const v = (d <= full ? 1 : d >= zero ? 0 : 1 - (d - full) / (zero - full)) * funded(t.ministry) * staffed(t.ministry);
        best = Math.max(best, v);
      }
    }
    c.coverage = best;
    // Soins : les dispensaires, pleins à 5 km, rien au-delà de 10 km (le budget et les postes de la Santé)
    let h = 0;
    if (isLandCell(c)) for (const o of state.offices.filter(x => x.type === 'dispensary')) {
      const d = Math.hypot(c.x - o.x, c.y - o.y) * MAP.cellKm;
      h = Math.max(h, (d <= HEALTH.fullKm ? 1 : d >= HEALTH.zeroKm ? 0 : 1 - (d - HEALTH.fullKm) / (HEALTH.zeroKm - HEALTH.fullKm)) * funded('health') * staffed('health') * ((state.dispensarySoap ?? 1) ? 1 : 0.5));
    }
    c.health = h;
  }
}

const totalPopulation = () => state.cells.reduce((s, c) => s + c.pop, 0);
const gameDate = () => dateOf(state.day);
const mandateYear = () => gameDate().getUTCFullYear() - START.year + 1;

function coverageShare() {
  let land = 0, admin = 0;
  for (const c of state.cells) if (isLandCell(c)) { land++; if (c.coverage > 0.5) admin++; }
  return land ? admin / land : 0;
}

function currentEndowment() {
  const tier = ENDOWMENT.find(e => mandateYear() <= e.upToYear);
  return tier ? tier.amount * fxM('endowment') : 0; // rapport à la tutelle (choix fondateur du Gouverneur)
}

// ================= Budget de fonctionnement (OPEX) =================
const budgetShare = id => state.budgets[id] ?? 1;          // curseur : part du besoin allouée
const funded = id => Math.min(1, budgetShare(id));          // part du besoin effectivement financée
const bureauName = id => BUREAUS.find(b => b.id === id).name;
// « les Finances », « l’Économie », « le Commerce », « le Gouverneur » (les hôtes des portefeuilles)
const theMinistry = id => id === 'governor' ? 'le Gouverneur' : id === 'finance' ? 'les Finances' : (/^[AEÉIOU]/.test(bureauName(id)) ? 'l’' : 'le ') + bureauName(id);

// ---------- Marché du travail (jalon 8) ----------
// Réserve de main-d'œuvre : les actifs de chaque qualification, tous groupes confondus.
// L'administration y puise d'abord, puis les exploitations, puis le corps des Travaux publics.
const QS = ['N', 'Q', 'T', 'D'];
const groupActives = g => QS.reduce((s, q) => s + (g.actives[q] || 0), 0);
const groupPop = g => groupActives(g) + g.dependents;
const laborPool = q => Object.values(state.groups).reduce((s, g) => s + (g.actives[q] || 0), 0);
const immigrationOpen = () => Object.values(state.channels).some(c => c.open);
// Postes de l'administration, par ministère : personnel des ministères, des bureaux, de l'immigration, charretiers
function adminPosts() {
  const by = {};
  const add = (id, q, n) => { by[id] = by[id] || {}; by[id][q] = (by[id][q] || 0) + n; };
  for (const id in MINISTRY_OPEX) if (founded(id)) for (const q in MINISTRY_OPEX[id].staff || {}) add(id, q, MINISTRY_OPEX[id].staff[q]); // v3 : pas de personnel avant la fondation
  for (const o of state.offices) for (const q in OFFICE_TYPES[o.type].staff || {}) add(OFFICE_TYPES[o.type].ministry, q, OFFICE_TYPES[o.type].staff[q]);
  if (immigrationOpen()) for (const q in IMMIGRATION.officeStaff) add('interior', q, IMMIGRATION.officeStaff[q]);
  add('transport', 'N', totalCarts());
  for (const P of allPorts()) for (const [q, n] of Object.entries(PORT_LEVELS[portLevel(P)].staff)) add('transport', q, n);
  if (hqBuilt('foreign')) add('foreign', 'D', state.diplomats); // le corps diplomatique attend le bâtiment des Relations extérieures
  add('works', 'T', state.worksTechs || 0); // techniciens permanents des chantiers
  const teams = state.prospect ? state.prospect.teams || 0 : 0; // équipes permanentes de prospection de l'Économie
  if (teams && founded('economy')) for (const [q, n] of Object.entries(SURVEY.team)) add('mines', q, n * teams);
  if (fxA('fishQuota') > 0) { const n = fishedCells().length; for (const [q, k] of Object.entries(FISHING.guardsPerCell)) if (n) add('agriculture', q, k * n); } // gardes-pêche
  return by;
}
// Postes pourvus (part par qualification) et actifs libres pour les exploitations et le corps
function updateLabor() {
  const posts = adminPosts(), total = {}, fill = {};
  for (const id in posts) for (const q in posts[id]) total[q] = (total[q] || 0) + posts[id][q];
  state.workforce = {};
  for (const q of QS) {
    const pool = laborPool(q);
    fill[q] = total[q] ? Math.min(1, pool / total[q]) : 1;
    state.workforce[q] = Math.max(0, pool - (total[q] || 0));
  }
  state.labor = { posts, total, fill };
}
// Part des postes d'un ministère qui sont pourvus (la plus faible de ses qualifications)
const staffed = id => { const p = (state.labor && state.labor.posts[id]) || {}; return Math.min(1, Math.min(1, ...Object.keys(p).map(q => state.labor.fill[q])) * hqFactor(id)); };
// Sièges des ministères : bâti (ou hérité d'une partie antérieure) ; un essentiel sans siège agit de façon limitée,
// un périphérique sans siège n'existe pas encore
const hqType = id => MINISTRY_HQ.essential[id] || MINISTRY_HQ.peripheral[id];
const hqBuilt = id => !hqType(id) || (state.hqGranted || []).includes(id) || state.projects.some(p => p.type === hqType(id) && p.status === 'done')
  || (id === 'health' && state.offices.some(o => o.type === 'dispensary'));
// v3 : un ministère est fondé (cérémonie faite, ou institution du noyau, ou siège bâti) ; avant, c'est un portefeuille de son hôte,
// sans dépense propre. Fondé sans bâtiment, il travaille dans des bureaux de fortune (FOUNDING.makeshift).
const founded = id => !hqType(id) || !!(state.foundings || {})[id] || hqBuilt(id);
const ministryActive = id => !MINISTRY_HQ.peripheral[id] || founded(id);
const ministryLimited = id => !!MINISTRY_HQ.essential[id] && !hqBuilt(id);
// Compétence du ministre (ou du gouverneur) : ±3 % d'efficacité par point autour de 3
const ministerOf = id => { const P = state.people || {}; return id === 'governor' ? P.governor : (P.ministers || {})[id]; };
const ministerFactor = id => { const L = ministerOf(id); return L ? 1 + FOUNDING.ministerEffect * ((L.competence || 3) - 3) : 1; };
const makeshiftOf = id => founded(id) && !hqBuilt(id) ? FOUNDING.makeshift : 1;
const deskCapacity = id => makeshiftOf(id) * ministerFactor(id);
// Grand ministère fusionné : chaque portefeuille en plus le déborde ; tous ses portefeuilles tournent à la même efficacité
const portfoliosOf = host => [host, ...Object.keys(MINISTRY_HQ.hosts).filter(id => ministryHost(id) === host)];
const overload = host => 1 / (1 + MINISTRY_HQ.overloadPerPortfolio * (portfoliosOf(host).length - 1));
const hqFactor = id => { const h = ministryHost(id); return h === 'governor' ? MINISTRY_HQ.limitedEfficiency * deskCapacity('governor') : overload(h || id) * deskCapacity(h || id); };
const hqStatus = id => {
  if (!hqType(id)) return '';
  const name = PROJECTS[hqType(id)].name, h = ministryHost(id);
  if (hqBuilt(id)) return `${name} : bâti.${portfoliosOf(id).length > 1 ? ` Porte ${fmt(portfoliosOf(id).length - 1)} portefeuille${portfoliosOf(id).length > 2 ? 's' : ''} : efficacité ${fmt(hqFactor(id) * 100)} %.` : ''}`;
  if (!h) return `Bureaux de fortune : ${fmt(hqFactor(id) * 100)} % (${fmt(FOUNDING.makeshift * 100)} % sans bâtiment${portfoliosOf(id).length > 1 ? `, ${fmt(portfoliosOf(id).length - 1)} portefeuille${portfoliosOf(id).length > 2 ? 's' : ''} en plus` : ''}). Bâtir ${name.toLowerCase()} pour passer à pleine capacité.`;
  const when = foundingDayOf(id);
  const due = when !== null ? ` Fondation prévue le ${shortDate(when)}.` : ` Fondé à l’achèvement de son siège (${name}).`;
  const of = h === 'finance' ? 'des Finances, qui en portent' : `${/^[AEÉIOU]/.test(bureauName(h)) ? 'de l’' : 'du '}${bureauName(h)}, qui en porte`;
  return h === 'governor' ? `Portefeuille du Gouverneur, à ${fmt(hqFactor(id) * 100)} %.${due}`
    : `Portefeuille ${of} ${fmt(portfoliosOf(h).length)} : efficacité ${fmt(hqFactor(id) * 100)} %.${due}`;
};
// Ministère non fondé : un portefeuille de son hôte (Finances, Intérieur, ou le Gouverneur pour les Relations extérieures) ;
// si l'hôte n'est pas fondé non plus, on remonte au sien. Le bureau apparaît dans le menu à sa fondation.
const ministryHost = id => {
  if (founded(id)) return null;
  let h = MINISTRY_HQ.hosts[id];
  while (h && !founded(h)) h = MINISTRY_HQ.hosts[h];
  return h || 'governor';
};
const deskOf = id => ministryHost(id) || id;
const ministryShown = id => founded(id);

// ---------- Fondation de l'État (v3, lot 1) ----------
// Effets des choix fondateurs (FOUNDING_CHOICES) : chaque option apporte des multiplicateurs, des ajouts ou des valeurs.
// Tant qu'un ministère n'a pas fait sa cérémonie, ses choix valent l'option d'avant la v3 (default).
const FX_MUL = ['endowment', 'officeOpex', 'coverage', 'taxCollect', 'worksProd', 'corpsNWage', 'bahariShip', 'continentFlow', 'bahariSkilled',
  'indepYield', 'indepHa', 'loggingOutput', 'forestDepletion', 'fishRegrowth', 'reconCost', 'reconSpeed', 'teamCost'];
const FX_SET = ['taxRate', 'customsRate', 'taxMax', 'customsMax', 'creditCapMonths', 'reserveMonths', 'jobOrder', 'licenseMode', 'concessionAuto',
  'publicLevels', 'expansionToDividend', 'privateMining', 'entDoctrine'];
let fxCache = null;
const chosenOption = (m, k) => { const F = (state.foundings || {})[m], C = FOUNDING_CHOICES[m][k], o = F && F.choices && F.choices[k]; return o && C.options[o] ? o : C.keepCurrentUntilChosen ? null : C.default; };
function fxAll() {
  if (fxCache && fxCache.state === state && fxCache.v === (state.fxVersion || 0)) return fxCache;
  const mul = {}, add = {}, set = {}, groups = {};
  for (const m in FOUNDING_CHOICES) for (const k in FOUNDING_CHOICES[m]) {
    const o = chosenOption(m, k);
    if (!o) continue; // pas encore choisi : le fonctionnement actuel
    for (const [key, v] of Object.entries(FOUNDING_CHOICES[m][k].options[o])) {
      if (key === 'discontentGroups') { for (const g in v) groups[g] = (groups[g] || 0) + v[g]; continue; }
      if (key === 'name' || key === 'text' || key === 'relations') continue;
      if (FX_MUL.includes(key)) mul[key] = (mul[key] ?? 1) * v;
      else if (FX_SET.includes(key)) set[key] = v;
      else add[key] = (add[key] || 0) + v;
    }
  }
  return fxCache = { state, v: state.fxVersion || 0, mul, add, set, groups };
}
const fxM = k => fxAll().mul[k] ?? 1;        // multiplicateur (1 sans choix)
const fxA = k => fxAll().add[k] || 0;         // ajout (0 sans choix)
const fxS = (k, d) => fxAll().set[k] ?? d;    // valeur (celle d'avant la v3 sans choix)
const fxGroup = g => fxAll().groups[g] || 0;  // mécontentement propre à un groupe (points)
// Jour du premier de chaque mois depuis le débarquement
const monthDay = m => Math.round((Date.UTC(START.year, m, 1) - Date.UTC(START.year, 0, 1)) / 86400000);
// Jour (prévu ou passé) de la fondation d'un ministère ; null : fondé à l'achèvement de son bâtiment
function foundingDayOf(id) {
  const F = (state.foundings || {})[id];
  if (F) return F.day;
  if (state.foundingByBuilding) return null; // partie d'avant la v3 : fondé à l'achèvement de son bâtiment
  if (id in FOUNDING.core) return FOUNDING.core[id] * 7;
  if (id in FOUNDING.plan) return monthDay(FOUNDING.plan[id]);
  return null;
}
const foundable = () => [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)];
const foundingDone = id => !!((state.foundings || {})[id] || {}).done;
// Prochaine cérémonie due : la plus ancienne fondation dont la cérémonie n'est pas faite
const nextFounding = () => Object.keys(state.foundings || {}).filter(k => !state.foundings[k].done && state.day >= state.foundings[k].day)
  .sort((a, b) => state.foundings[a].day - state.foundings[b].day)[0] || null;
// Chaque semaine (première étape) : les ministères arrivés à leur date, ou dont le bâtiment est achevé, sont fondés ; la cérémonie s'ouvre
function foundingWeek() {
  const F = state.foundings = state.foundings || {};
  for (const id of foundable()) {
    if (F[id]) continue;
    const when = foundingDayOf(id);
    if (!((when !== null && state.day >= when) || hqBuilt(id))) continue;
    // L'hôte qu'il quitte (un ministère dont le siège vient d'être achevé est déjà « fondé » : on remonte la chaîne des hôtes)
    let host = MINISTRY_HQ.hosts[id];
    while (host && !founded(host)) host = MINISTRY_HQ.hosts[host];
    host = host || 'governor';
    F[id] = { day: state.day, done: false };
    addLog(`Fondation du ministère : ${bureauName(id)}. Il quitte ${theMinistry(host)} et ouvre son propre bureau${hqBuilt(id) ? '' : `, dans des locaux de fortune (${fmt(FOUNDING.makeshift * 100)} % de capacité jusqu’à ${PROJECTS[hqType(id)].name.toLowerCase()})`}.`);
  }
  if (!state.founding) { const id = nextFounding(); if (id) openFounding(id); }
}
// Ouvrir la cérémonie : 2 ou 3 candidats tirés pour le poste
function openFounding(id) {
  const r = makeRng(state.seed * 131 + state.day * 7 + (state.nextId || 0) * 13);
  const n = FOUNDING.candidates[Math.floor(r() * FOUNDING.candidates.length)];
  const candidates = [];
  for (let i = 0; i < n; i++) { state.nextId++; candidates.push(makeLeader(true)); }
  state.founding = { id, candidates, day: state.day };
  addLog(`Cérémonie de fondation : ${foundingTitle(id)}. Nommer ${id === 'governor' ? 'le gouverneur' : 'le ministre'}${FOUNDING_CHOICES[id] ? ' et faire les choix fondateurs' : ''}.`);
}
const foundingTitle = id => id === 'governor' ? 'le Gouverneur' : `ministère : ${bureauName(id)}`;
// Clore la cérémonie : le candidat retenu, une option par choix (l'option d'avant la v3 si rien n'est dit)
function completeFounding(pick = 0, choices = {}) {
  const f = state.founding;
  if (!f) return 'Aucune cérémonie de fondation en cours.';
  const id = f.id, L = f.candidates[pick] || f.candidates[0];
  const P = state.people = state.people || { ministers: {}, directors: {} };
  if (id === 'governor') P.governor = L; else P.ministers[id] = L;
  const C = {}, F = state.foundings[id] = { ...(state.foundings[id] || { day: state.day }), done: true, doneDay: state.day, minister: L.name };
  journalOfficiel(id, L.name, id === 'governor' ? 'Nomination du gouverneur' : 'Nomination du ministre', `${L.name} (compétence ${fmt(L.competence)}/5)`);
  for (const k in FOUNDING_CHOICES[id] || {}) {
    const def = FOUNDING_CHOICES[id][k];
    C[k] = def.options[choices[k]] ? choices[k] : def.default;
    const o = def.options[C[k]];
    // Effets d'un seul coup, à la fondation : relations, taux de départ
    if (o.relations) for (const c in state.relations) changeRelation(c, c in o.relations ? o.relations[c] : o.relations.others || 0);
    if (o.taxRate !== undefined) state.taxRate = o.taxRate;
    if (o.customsRate !== undefined) state.customsRate = o.customsRate;
    journalOfficiel(id, L.name, def.name, o.name);
  }
  F.choices = C;
  state.fxVersion = (state.fxVersion || 0) + 1;
  state.founding = null;
  const what = Object.keys(C).map(k => `${FOUNDING_CHOICES[id][k].name.toLowerCase()} : ${FOUNDING_CHOICES[id][k].options[C[k]].name.toLowerCase()}`).join(' ; ');
  recordChoice('Fondation', `${id === 'governor' ? 'Gouverneur' : bureauName(id)} : ${L.name} nommé${what ? ' ; ' + what : ''}`);
  addLog(`Fondation : ${foundingTitle(id)}. ${L.name} est nommé${what ? ` ; ${what}` : ''}. Inscrit au Journal officiel.`);
  const nx = nextFounding();
  if (nx) openFounding(nx);
  return null;
}
// Journal officiel : chaque nomination et chaque choix fondateur (date, ministère, ministre, option). Tenu par le Gouverneur.
function journalOfficiel(id, minister, what, option) {
  (state.journal = state.journal || []).push({ day: state.day, ministry: id, minister, what, option });
}
// Partie sans joueur (tests) : chaque cérémonie se clôt sur le premier candidat et les options d'avant la v3, ou celles demandées
function autoFound(choices = {}) { let n = 0; while (state.founding && n++ < 20) completeFounding(0, choices[state.founding.id] || {}); }

// Navires de la commission : au mouillage dès le débarquement, avec exactement les matériaux des bâtiments du noyau
// (un navire par bien ; alloc : ce qui revient à chaque bâtiment). Ils ne déchargent rien dans l'entrepôt du port : chaque
// chantier reçoit ce qu'il demande, débarqué sur le quai (en concurrence avec le commerce) et porté directement sur le chantier.
function commissionShips() {
  const per = {};
  for (const t of FOUNDING.commission) for (const [g, q] of Object.entries(PROJECTS[t].materials)) (per[g] = per[g] || {})[t] = q;
  Object.keys(per).forEach((g, i) => state.ships.push({ id: state.nextId++, name: `${FOUNDING.commissionShips[i % FOUNDING.commissionShips.length]} (commission)`, good: g,
    qty: Object.values(per[g]).reduce((a, b) => a + b, 0), orderDay: 0, arriveDay: 0, status: 'anchor', route: 'bahari', owner: 'commission', portId: state.port.depotId, alloc: per[g] }));
}
const commissionShip = s => s.owner === 'commission';
// Ce que la commission couvre encore pour un chantier : sur place (p.gift), en route, et à bord pour son bâtiment
const giftOn = (p, g) => (p.gift || {})[g] || 0;
const commissionCover = (p, g) => giftOn(p, g) + sumQty(state.inTransit, t => t.gift && t.project === p.id && t.good === g)
  + state.ships.filter(s => commissionShip(s) && s.good === g && s.status !== 'done').reduce((t, s) => t + Math.min(s.qty, (s.alloc || {})[p.type] || 0), 0);
// Débarquer pour les chantiers d'institution en cours : seulement ce que chacun demande encore, dans la limite du quai
function unloadCommission(s, cap) {
  let used = 0;
  for (const t in s.alloc) if (s.alloc[t] > 1e-6 && state.projects.some(p => p.type === t && p.status === 'done')) { s.qty -= s.alloc[t]; s.alloc[t] = 0; }
  for (const p of state.projects.filter(x => x.status === 'active' && !x.hold && (s.alloc || {})[x.type] > 0 && x.materials[s.good] > 0)) {
    const onSite = giftOn(p, s.good) + sumQty(state.inTransit, t => t.gift && t.project === p.id && t.good === s.good);
    const want = Math.min(s.alloc[p.type], s.qty, p.materials[s.good] - p.consumed[s.good] - onSite, (cap - used) / GOODS[s.good].tons);
    if (want <= 1e-6) continue;
    s.qty -= want; s.alloc[p.type] -= want; used += want * GOODS[s.good].tons;
    const days = Math.max(1, Math.ceil(cartDays(cellOf(depotById(s.portId || state.port.depotId)), cellAt(p.x, p.y)) || 0));
    state.inTransit.push({ gift: true, project: p.id, good: s.good, qty: want, total: want, to: p.depotId, arriveDay: state.day + days });
  }
  if (s.qty <= 1e-6) { s.status = 'done'; addLog(`Le navire ${s.name} a débarqué toute sa cargaison et repart.`); }
  return used;
}
const adminVacant = q => state.labor ? Math.max(0, (state.labor.total[q] || 0) - laborPool(q)) : 0;
// Actifs libres pour le corps : après l'administration et les exploitations
const availableLabor = q => Math.max(0, (state.workforce[q] || 0) - (state.facilityWorkers[q] || 0));
const corpsHired = q => Math.floor(Math.min((state.corpsStaff || state.corps)[q] || 0, availableLabor(q)) + 1e-9); // embauchés (payés), en personnes entières
const corpsSize = q => Math.floor(corpsHired(q) * funded('works') + 1e-9);          // présents si le budget suit
// Corps payé au chantier : seuls les ouvriers qu'appellent les chantiers publics en cours (non suspendus, qui ont encore
// du travail de cette qualification, dans la limite de leur effectif maximal) sont à l'œuvre et payés ; les autres restent
// inscrits au corps, sans salaire, comptés au chômage, et les autres employeurs peuvent les prendre
const corpsDemand = q => state.projects.reduce((s, p) => { const L = (p.labor || {})[q];
  return s + (p.status === 'active' && p.type !== 'road' && !selfBuilt(p) && !p.hold && L && p.laborDone[q] < L.monthMen - 1e-9 ? L.max : 0); }, 0);
const corpsPayroll = q => Math.min(corpsHired(q), corpsDemand(q));  // le besoin de budget : les appelés
const corpsAtWork = q => Math.min(corpsSize(q), corpsDemand(q));    // sur les chantiers (payés)
const corpsIdle = q => Math.max(0, corpsHired(q) - corpsAtWork(q)); // inscrits sans chantier : sans salaire
// Les autres employeurs qui puisent après le corps à l'œuvre : chantiers privés, commerçants, équipes de recherche
const corpsRivals = q => ((state.privateBuilders || {})[q] || 0) + merchantJobs(q) + ((state.researchStaff || {})[q] || 0);
// Corps des ouvriers : le personnel de chantier embauché (state.corpsStaff) suit l'effectif maximal voulu (state.corps),
// par rappel des renvoyés encore disponibles, puis par recrutement, avec un délai. Le personnel administratif est à part (OPEX).
function corpsWeek() {
  const S = state.corpsStaff, R = state.corpsRecall;
  for (const q in state.corps) {
    const avail = availableLabor(q), keep = corpsAtWork(q);
    S[q] = Math.floor(Math.min(S[q] || 0, avail) + 1e-9); // pris par d'autres employeurs (administration, exploitations)
    // Les inscrits sans chantier ne sont pas payés : les chantiers privés, les commerçants et la recherche peuvent les prendre
    S[q] = Math.floor(Math.min(S[q], Math.max(keep, avail - corpsRivals(q))) + 1e-9);
    if (state.corpsDismissed) { S[q] = 0; continue; }
    const target = corpsWanted(q);
    if (S[q] > target) { R[q] = (R[q] || 0) + S[q] - target; S[q] = target; continue; }
    let gap = target - S[q], room = Math.max(0, avail - corpsRivals(q) - S[q]);
    const back = Math.min(gap, room, Math.floor(R[q] || 0));
    S[q] += back; R[q] = (R[q] || 0) - back; gap -= back; room -= back;
    S[q] += Math.min(gap, room, Math.max(WORKS.recruitMin, Math.ceil(target * WORKS.recruitShare)));
  }
  for (const q in R) R[q] = R[q] * (1 - WORKS.recallDecay) < 0.5 ? 0 : R[q] * (1 - WORKS.recallDecay);
}
const corpsBusy = () => worksOrder().some(p => p.status === 'active');
// Tant que les Travaux publics n'ont pas leur siège, le personnel de chantier engageable est plafonné
const corpsCap = q => !hqBuilt('works') ? (MINISTRY_HQ.interimCorps[q] ?? Infinity) : Infinity;
const corpsWanted = q => Math.min(state.corps[q] || 0, corpsCap(q));
// Renvoyer le personnel de chantier quand il n'y a plus de chantier : il retourne dans la réserve de main-d'œuvre
function dismissCorps() {
  if (corpsBusy()) return 'Des chantiers sont en cours : le personnel de chantier ne peut pas être renvoyé.';
  const n = Object.values(state.corpsStaff).reduce((t, x) => t + x, 0);
  for (const q in state.corpsStaff) { state.corpsRecall[q] = (state.corpsRecall[q] || 0) + state.corpsStaff[q]; state.corpsStaff[q] = 0; }
  state.corpsDismissed = true;
  addLog(`Travaux publics : ${fmtP(n)} ouvriers de chantier renvoyés ; ils retournent dans la réserve de main-d’œuvre (autre emploi ou chômage).`);
  return null;
}
function recallCorps() {
  if (!state.corpsDismissed) return 'Le personnel de chantier n’est pas renvoyé.';
  state.corpsDismissed = false;
  const back = Object.entries(state.corpsRecall).map(([q, n]) => `${fmtP(Math.min(n, availableLabor(q)))} ${q}`).join(', ');
  addLog(`Travaux publics : rappel du personnel de chantier. Reviennent ceux encore disponibles (${back || 'aucun'}) ; le reste se recrute peu à peu.`);
  return null;
}
// ---------- File des chantiers des Travaux publics (maître d'œuvre) ----------
// Les ministères commandent (maîtres d'ouvrage) ; les Travaux publics exécutent, dans l'ordre de priorité réglé par le joueur
const publicWork = p => !selfBuilt(p) && p.type !== 'segment';
const prioOf = p => p.priority ?? p.id;
const worksOrder = () => state.projects.filter(p => publicWork(p) && (p.status === 'active' || p.status === 'queued')).sort((a, b) => prioOf(a) - prioOf(b));
const crewSize = () => hqBuilt('works') ? WORKS.crewPerSiteHq : WORKS.crewPerSite;
function worksSlots() {
  const fillT = state.labor ? state.labor.fill.T ?? 1 : 1;
  const techs = Math.floor((state.worksTechs || 0) * fillT + 1e-9);          // techniciens présents (postes pourvus)
  const budget = Math.floor(techs * funded('works') + 1e-9);                  // techniciens payés si le budget suit
  const crews = Math.floor(corpsWanted('N') / crewSize());                    // une équipe du corps par chantier
  const n = Math.min(techs, budget, crews) + (budget > 0 ? fxA('worksSlots') : 0); // les entrepreneurs encadrent des chantiers en plus
  const why = n >= techs && n >= crews && n >= budget ? '' : techs <= crews && techs <= budget ? 'manque de techniciens'
    : budget <= crews ? 'manque de budget' : 'manque d’ouvriers';
  return { techs, budget, crews, n, why };
}
// Lance les chantiers en attente tant qu'il reste de la place, dans l'ordre de priorité
function startQueued() {
  const slots = worksSlots();
  let running = worksOrder().filter(p => p.status === 'active' && !(p.hold && p.hold.kind === 'plan')).length; // suspendu jusqu'au 1er janvier : sa place se libère
  const noFunds = state.fundsShort || heldProjects('treasury').length > 0; // défaut du Trésor : rien ne démarre tant que des chantiers attendent des fonds
  for (const p of worksOrder()) {
    if (p.status !== 'queued') continue;
    if (noFunds) { p.blockers = ['en file d’attente : fonds (Trésor vide, des chantiers suspendus attendent avant lui)']; continue; }
    if (worksCapLeft() <= 0) { p.blockers = [`en file d’attente : plafond annuel des Travaux publics atteint (reprise au 1er janvier ${worksCapState().year + 1})`]; continue; }
    if (running >= slots.n) { p.blockers = [`en file d’attente : ${fmt(slots.n)} chantier${slots.n > 1 ? 's' : ''} à la fois (${slots.why || 'toutes les places sont prises'})`]; continue; }
    const err = launchProject(p, true);
    if (err) { p.blockers = [err]; continue; }
    running++;
  }
}
// Changer l'ordre de la file : monter ou descendre d'un rang
function moveInQueue(p, dir) {
  const list = worksOrder();
  list.forEach((x, i) => { x.priority = i + 1; });
  const i = list.indexOf(p), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return 'Déjà en tête ou en fin de file.';
  [list[i].priority, list[j].priority] = [list[j].priority, list[i].priority];
  return null;
}

// Besoin mensuel de fonctionnement d'un ministère
function opexNeed(id) {
  const o = MINISTRY_OPEX[id];
  if (!o || !ministryActive(id)) return 0;
  let m = 0;
  const live = founded(id); // v3 : un ministère non fondé n'a ni personnel ni équipes (il ne paie que ses ouvrages)
  if (o.staff && live) for (const q in o.staff) m += o.staff[q] * WAGES[q];
  if (o.corps) for (const q in state.corps) m += corpsPayroll(q) * corpsWage(q); // payé au chantier : les seuls appelés
  if (o.offices) m += state.offices.filter(x => OFFICE_TYPES[x.type].ministry === id).reduce((s, x) => s + OFFICE_TYPES[x.type].opexMonth, 0) * fxM('officeOpex');
  if (o.carts && !state.snt) m += totalCarts() * TRANSPORT.driverWageMonth; // la société de transport paie ses charretiers
  if (o.ports) m += allPorts().reduce((t, P) => t + PORT_LEVELS[portLevel(P)].opexMonth, 0);
  if (o.diplomats && hqBuilt(id)) m += state.diplomats * WAGES.D;
  if (id === 'works') m += (state.worksTechs || 0) * WAGES.T; // techniciens permanents, jamais licenciés
  if (o.prospect && founded('economy')) m += (state.prospect ? state.prospect.teams || 0 : 0) * teamWageMonth() * fxM('teamCost'); // équipes de prospection, jamais licenciées (dès que l'Économie, tête de famille, est fondée)
  if (o.fishGuards && fxA('fishQuota') > 0) m += fishedCells().length * Object.entries(FISHING.guardsPerCell).reduce((t, [q, k]) => t + k * WAGES[q], 0); // gardes-pêche
  if (o.camps) m += pavedKm() * ROAD.pavedUpkeepPerKmMonth;
  if (o.camps) m += keptCamps().reduce((s, p) => s + maxWorkers(p) * CAMP.upkeepPerPlaceMonth, 0);
  if (o.immigration) m += contractPremiumMonth() + (immigrationOpen() ? Object.entries(IMMIGRATION.officeStaff).reduce((s, [q, n]) => s + n * WAGES[q], 0) : 0);
  return m;
}
// Kilomètres de route empierrée (cantonniers des Travaux publics)
const pavedKm = () => state.cells.filter(c => c.paved).length * MAP.cellKm;
// Chaque semaine : sans budget d'entretien, l'empierrement s'use et redevient piste
function roadsWeek() {
  const wear = ROAD.pavedDecayPerWeek * (1 - funded('works') * staffed('works'));
  if (wear <= 0) { for (const c of state.cells) if (c.paved) c.condition = Math.min(1, (c.condition ?? 1) + 0.01); return; }
  let lost = 0;
  for (const c of state.cells) {
    if (!c.paved) continue;
    c.condition = (c.condition ?? 1) - wear;
    if (c.condition <= 0) { c.paved = false; lost++; }
  }
  if (lost) { addLog(`Faute d’entretien, ${fmt(lost * MAP.cellKm)} km de route empierrée redeviennent piste.`); afterMapChange(); }
}
// Supplément de salaire promis aux travailleurs sous contrat, payé par l'Intérieur
const contractPremiumMonth = () => ((state.groups.contract.actives.N || 0) * WAGES.N + (state.groups.contract.actives.T || 0) * WAGES.T) * Math.max(0, state.channels.visiwani.wage - 1);
// Camps laissés habités, hors des bourgs officiels : la commune n'existe pas encore, les Travaux publics les entretiennent
const keptCamps = () => state.projects.filter(p => p.camp && p.camp.status === 'hamlet' && !townAt(cellAt(p.x, p.y)));
// Flux de la semaine en cours (douane, quai, dividendes, ventes de l'État, or…)
const flow = (k, v) => { state.wk[k] = (state.wk[k] || 0) + v; };
const lastFlow = k => (state.lastWk || {})[k] || 0;
// Un paiement reçu par les ménages (salaires, bénéfices, ventes des indépendants), noté pour le PIB par les revenus
const toHH = (kind, v, tag = kind) => { state.purse[kind] += v; flow('hh_' + tag, v); };
// Bilan d'un bien dans la semaine : production, consommations, échanges (pour le Bilan par bien de l'Économie)
const gflow = (g, k, v) => { if (!(v > 0)) return; const x = state.gw[g] = state.gw[g] || {}; x[k] = (x[k] || 0) + v; };
const opexConsumed = id => opexNeed(id) * funded(id);
// Personnel de chantier des Travaux publics : les ouvriers du corps (N et Q) appelés par un chantier, et les techniciens de
// chantier T (permanents) ; payé sur le budget des Travaux publics, mais compté en dépense d'investissement, jamais au
// fonctionnement. Les salaires du travail fait sont imputés au projet ; le reste (techniciens, ouvriers d'un chantier qui
// attend ses matériaux) aux Travaux publics. Les inscrits du corps sans chantier ne sont pas payés.
// Salaire d'un ouvrier du corps : les prestations en travail (choix fondateur des Travaux publics) paient moins les N
const corpsWage = q => WAGES[q] * (q === 'N' ? fxM('corpsNWage') : 1) * (1 + fxA('worksMargin'));
// Productivité des chantiers publics : l'efficacité des Travaux publics et le mode d'exécution choisi à leur fondation
const worksProd = () => efficiency('works') * fxM('worksProd');
const worksStaffNeed = () => opexNeed('works') > 0 ? Object.keys(state.corps).reduce((s, q) => s + corpsPayroll(q) * corpsWage(q), 0) + (state.worksTechs || 0) * WAGES.T : 0;
const worksStaffPaid = () => worksStaffNeed() * funded('works');   // par mois
// Fonctionnement réel d'un ministère (par mois) : ce qu'il consomme, hors personnel de chantier
const opexRunning = id => Math.max(0, opexConsumed(id) - (id === 'works' ? worksStaffPaid() : 0));
// Effet du financement : 1 si tout est payé, jusqu'au plancher du ministère sinon
// Postes vacants : un ministère à moitié pourvu travaille à moitié
const efficiency = id => { const o = MINISTRY_OPEX[id]; return o ? (o.floor + (1 - o.floor) * funded(id)) * staffed(id) : 1; };
const totalCarts = () => state.depots.reduce((s, d) => s + (d.carts || 0), 0);
// Charrettes en service : d'un entrepôt, ou de tout le pays ; le budget et les postes du Commerce font rouler les charretiers
const cartsInService = w => w ? Math.floor((w.carts || 0) * (state.snt ? 1 : funded('transport') * staffed('transport')) + 1e-9) : warehouses().reduce((s, x) => s + cartsInService(x), 0);
// Ce que l'État peut engager. Une dépense courante (mission, fonctionnement) peut passer à crédit de trésorerie ;
// une dépense en capital (chantier, matériaux, prospection, dossier d'équipement, recapitalisation) ne se finance que par
// la trésorerie, les obligations quand le marché local est ouvert, ou un crédit bilatéral déjà encaissé. Pas de court pour du long.
const spendable = () => state.treasury - state.pendingImports - state.pendingOther + Math.max(0, state.debt.reserve);
const spendableCapital = () => state.treasury - state.pendingImports - state.pendingOther + (state.debt.open ? Math.max(0, state.debt.reserve) : 0);
const NO_MONEY = 'Trésorerie et crédit épuisés : l’épargne privée ne peut plus rien prêter.';
const NO_CAPITAL = 'Dépense en capital impossible : la trésorerie ne suffit pas, et le crédit de trésorerie ne finance que le fonctionnement. Il faut le marché des obligations (encore fermé), un crédit bilatéral (mission « crédit ») ou de la trésorerie.';
const debtInterestWeek = () => state.debt.bonds.reduce((s, b) => s + b.principal * b.rate / WEEKS_PER_YEAR, 0);

// Comptes récurrents d'une semaine (montants hebdomadaires = mensuels ÷ 4,33), hors dépenses ponctuelles
// Recettes propres : impôt (sur les salaires et bénéfices privés des cases administrées), douane, quai, droits de sortie,
// dividendes des entreprises publiques, charroi des charrettes de l'État, cessions de stocks aux entreprises.
// Pendant la semaine, on prend les montants de la semaine écoulée (ou une estimation en tout début de partie).
// F : flux de la semaine (state.wk au paiement) ; par défaut ceux de la semaine écoulée, pour les prévisions
function weeklyAccounts(F = state.lastWk || {}, actual = false) {
  const tax = state.hh ? state.hh.tax : householdEstimate().tax;
  // Droit de quai : seul celui des commerçants est une recette (l'État ne se paie pas son propre quai)
  const customs = F.customs || 0, quay = (F.quay || 0) - (F.quayState || 0), exportDuty = F.exportDuty || 0;
  // Dividendes : versés une fois par mois (lissés dans les prévisions)
  const dividends = actual ? F.dividends || 0 : (state.lastDividends || 0) / WEEKS_PER_MONTH;
  const cartage = F.cartage || 0, stateSales = F.stateSales || 0;
  const corporateTax = actual ? F.corporateTax || 0 : (state.lastCorporateTax || 0) / WEEKS_PER_MONTH;
  const endowment = currentEndowment() / WEEKS_PER_YEAR;
  // Le personnel de chantier (corps et techniciens) est payé sur le budget des Travaux publics mais compté en capital :
  // la part à l'œuvre est imputée aux chantiers (salaires des chantiers), le reste attend entre deux chantiers
  const works = Math.max(state.weekWages, worksStaffPaid() / WEEKS_PER_MONTH);
  const opex = Math.max(0, Object.keys(MINISTRY_OPEX).reduce((s, id) => s + opexConsumed(id), 0) / WEEKS_PER_MONTH - works);
  const interest = debtInterestWeek();
  // Pénalités commerciales et mensualités des prêts bilatéraux : charges courantes, payées une fois par mois (lissées en prévision)
  const penalties = actual ? F.penalties || 0 : (state.lastPenalties || 0) / WEEKS_PER_MONTH;
  const loanPaid = actual ? F.loanPaid || 0 : loanDueMonth() / WEEKS_PER_MONTH;
  const guarantee = F.guaranteeSeized || 0; // part de la douane saisie par un prêteur
  const own = tax + customs + quay + exportDuty + dividends + cartage + stateSales + corporateTax - guarantee;
  return { tax, customs, quay, exportDuty, dividends, cartage, stateSales, corporateTax, guarantee, own, endowment, opex, works, interest, penalties, loanPaid,
           net: own + endowment - opex - works - interest - penalties - loanPaid };
}

// Solde courant (par mois) : recettes moins dépenses de fonctionnement (OPEX et intérêts)
const currentBalance = () => { const a = weeklyAccounts(); return (a.own + a.endowment - a.opex - a.interest - a.penalties - a.loanPaid) * WEEKS_PER_MONTH; };
// Dépenses en capital des quatre dernières semaines, par mois : chantiers, achats de matériaux, importations, missions et dossiers, capital et avances
function capexMonth() {
  const h = state.history.slice(-4).filter(r => r.capex !== undefined);
  return h.length ? h.reduce((t, r) => t + r.capex, 0) / h.length * WEEKS_PER_MONTH : 0;
}
// Besoin de financement total (par mois) : le solde courant moins les dépenses en capital
const financingNeed = () => currentBalance() - capexMonth();
// Autonomie de trésorerie (mois) : trésorerie ÷ besoin de financement mensuel ; illimitée si le budget dégage un excédent
const autonomyMonths = () => { const need = financingNeed(); return need >= 0 ? Infinity : Math.max(0, state.treasury) / -need; };
const autonomyText = m => m === Infinity ? 'excédent' : m >= 120 ? '> 10 ans' : `${fmt(m)} mois`;
const monthlyBalance = financingNeed;
// Flux de trésorerie réel des quatre dernières semaines (emprunts compris), et ce qui a été emprunté
function cashFlow4w() {
  const h = state.history;
  const back = h.length >= 5 ? h[h.length - 5].treasury : START.treasury;
  return { flow: state.treasury - back, borrowed: h.slice(-4).reduce((t, r) => t + (r.borrowed || 0), 0) };
}

// Dépenses récurrentes mensuelles moyennes de l'État (13 dernières semaines) : les dépenses en capital n'y entrent pas
function monthlyExpenses() {
  const h = state.history.slice(-13).filter(r => r.expenses !== undefined);
  const recurring = r => r.recurring ?? r.expenses;
  if (!h.length) { const a = weeklyAccounts(); return (a.opex + a.interest) * WEEKS_PER_MONTH; }
  return h.reduce((s, r) => s + recurring(r), 0) / h.length * WEEKS_PER_MONTH;
}

// Règle d'emprunt (choix fondateur des Finances) : seuil d'ouverture du marché des obligations, taux des obligations
const debtOpenMonths = () => fxS('reserveMonths', DEBT.reserveMonths);
const bondRate = () => DEBT.ratePerYear + fxA('bondRate');
// Plafonds des taux réglables (base fiscale)
const taxMax = () => fxS('taxMax', TAX.incomeMax);
const customsMax = () => fxS('customsMax', TRADE_TAX.customsMax);
// Déficit : dette locale si elle est ouverte, sinon arrêt des chantiers ministère par ministère
function financeDeficit(a) {
  const monthExp = monthlyExpenses();
  if (!state.debt.open && state.debt.reserve >= debtOpenMonths() * monthExp) {
    state.debt.open = true;
    addLog(`La réserve privée (épargne des ménages) atteint ${fmt(state.debt.reserve)}, ${fmt(debtOpenMonths())} mois de dépenses récurrentes de l’État : le marché de la dette locale s’ouvre.`);
  }
  // Trésorerie négative : obligations si le marché est ouvert (elles financent tout) ; sinon crédit de trésorerie,
  // mais seulement à hauteur du déficit courant de la semaine (fonctionnement, intérêts, pénalités, mensualités)
  const currentDeficit = Math.max(0, -(a.own + a.endowment - a.opex - a.interest - (a.penalties || 0) - (a.loanPaid || 0)));
  if (state.treasury < 0) {
    // Crédit de trésorerie plafonné : son encours ne dépasse pas quelques mois de dépenses récurrentes
    const creditOut = state.debt.bonds.filter(b => b.kind === 'crédit de trésorerie').reduce((t, b) => t + b.principal, 0);
    const capRoom = Math.max(0, fxS('creditCapMonths', DEBT.creditCapMonths) * monthExp - creditOut);
    const amount = Math.min(-state.treasury, Math.max(0, state.debt.reserve), state.debt.open ? Infinity : Math.min(currentDeficit, capRoom));
    if (amount >= 1) {
      const bond = state.debt.open
        ? { rate: bondRate(), years: DEBT.maturityYears, kind: 'obligation' }
        : { rate: DEBT.creditRate, years: DEBT.creditYears, kind: 'crédit de trésorerie' };
      // Les emprunts d'un même mois s'ajoutent à la même ligne
      const last = state.debt.bonds[state.debt.bonds.length - 1];
      if (last && (last.kind || 'obligation') === bond.kind && dateOf(last.issueDay).getUTCMonth() === gameDate().getUTCMonth() && state.day - last.issueDay < 31) last.principal += amount;
      else state.debt.bonds.push({ id: state.nextId++, principal: amount, rate: bond.rate, kind: bond.kind, issueDay: state.day, maturityDay: state.day + Math.round(bond.years * 365.25) });
      state.debt.reserve -= amount;
      state.treasury += amount;
      a.borrowed += amount;
      if (!(last && state.day - last.issueDay < 31 && last.principal > amount)) addLog(state.debt.open
        ? `Émission automatique d’obligations à ${fmt(DEBT.maturityYears)} ans : ${fmt(amount)} à ${fmt(bondRate() * 100)} %.`
        : `Crédit de trésorerie sur l’épargne privée : ${fmt(amount)} à ${fmt(DEBT.creditRate * 100)} %, remboursable dans ${fmt(DEBT.creditYears)} an.`);
    }
  }
  // Rien ne finance le trou : les chantiers publics d'un ministère de plus sont suspendus faute de fonds (un par semaine, STOP_ORDER) ;
  // sinon, les chantiers suspendus reprennent, le plus ancien d'abord, dans la limite des fonds
  state.fundsShort = state.treasury < 0;
  if (state.treasury < 0) {
    const holdable = p => p.status === 'active' && p.type !== 'road' && !selfBuilt(p) && !p.hold;
    const id = STOP_ORDER.find(m => state.projects.some(p => p.ministry === m && holdable(p)));
    if (id) {
      const list = state.projects.filter(p => p.ministry === id && holdable(p));
      for (const p of list) holdProject(p, 'treasury', 'Trésor vide');
      addLog(`Trésorerie vide : ${fmt(list.length)} chantier${list.length > 1 ? 's' : ''} du ministère ${bureauName(id)} suspendu${list.length > 1 ? 's' : ''} faute de fonds (ni ouvriers ni salaires, avancement gardé). Les dépenses en capital ne se financent pas à court terme : il faut ${state.debt.open ? 'que l’épargne privée se reconstitue' : 'le marché des obligations (encore fermé)'}, un crédit bilatéral (mission « crédit » aux Relations extérieures) ou des recettes.`);
    }
  } else resumeHeldProjects('treasury', Math.min(resumeFunds(monthExp), worksCapLeft())); // dans la limite des fonds et du plafond des Travaux publics
}
// Fonds disponibles pour reprendre des chantiers : la trésorerie, moins ce qui reste dû et une réserve d'un mois de dépenses récurrentes
const resumeFunds = (monthExp = monthlyExpenses()) => state.treasury - (state.arrears || 0) - (state.penaltiesDue || 0) - monthExp * BUDGET.resumeMonths;

// ---------- Chantiers suspendus faute de fonds (correctifs avant la v3, lot 2) ----------
// Un chantier suspendu garde sa place dans la liste et son avancement, ne prend ni ouvriers, ni salaires, ni vivres,
// et reprend seul quand les fonds reviennent. p.hold = { kind, cause, day } ; kind : 'treasury' (Trésor vide) ou 'cap' (plafond des Travaux publics).
function holdProject(p, kind, cause) {
  if (p.hold) return;
  p.hold = { kind, cause, day: state.day };
  p.history.unshift({ day: state.day, msg: `Suspendu : fonds (${cause}).` });
}
function releaseProject(p, why) {
  if (!p.hold) return;
  p.hold = null;
  p.blockers = [];
  p.history.unshift({ day: state.day, msg: `Reprise : ${why}.` });
}
const heldProjects = kind => state.projects.filter(p => p.hold && (!kind || p.hold.kind === kind) && p.status === 'active');
// Ce qu'un chantier dépensera dans le mois qui vient : son coût prévu au rythme maximal (coût ÷ durée minimale),
// sans dépasser ce qui lui reste à faire
function projectMonthNeed(p) {
  const plan = projectPlan(p), left = plan.total * Math.max(0, 1 - p.progress);
  return Math.min(left, plan.total / Math.max(1, plan.minWeeks || 1) * WEEKS_PER_MONTH * BUDGET.resumeNeedMonths);
}
// Reprise : le plus ancien chantier d'abord (lancé le premier), tant que les fonds disponibles couvrent un mois de ses dépenses
function resumeHeldProjects(kind, funds, why = 'les fonds sont revenus') {
  const list = heldProjects(kind).sort((a, b) => (a.startDay ?? a.id) - (b.startDay ?? b.id) || a.id - b.id);
  const resumed = [];
  for (const p of list) {
    const need = projectMonthNeed(p);
    if (need > funds) break;
    funds -= need;
    releaseProject(p, why);
    resumed.push(p.name);
  }
  if (resumed.length) addLog(`${why[0].toUpperCase() + why.slice(1)} : ${resumed.length > 1 ? `${fmt(resumed.length)} chantiers reprennent` : 'un chantier reprend'}, le plus ancien d’abord (${resumed.join(', ')}).`);
  return resumed.length;
}
// ---------- Plafond annuel de dépense des Travaux publics (correctifs avant la v3, lot 3) ----------
// Réglage du joueur : mode et valeurs (par défaut ceux de WORKS_CAP)
const worksCapCfg = () => state.worksCapCfg || (state.worksCapCfg = { mode: WORKS_CAP.mode, absolute: WORKS_CAP.absolute, publicShare: WORKS_CAP.publicShare, gdpShare: WORKS_CAP.gdpShare });
// Base des modes relatifs : dépenses publiques et PIB de l'année civile close (null tant qu'elle n'est pas complète dans les statistiques)
function worksCapBase(year) {
  const recs = state.history.filter(r => r.gdp !== undefined && dateOf(r.day - 1).getUTCFullYear() === year - 1);
  if (recs.length < WEEKS_PER_YEAR - 2) return null;
  return { year: year - 1, publicSpending: recs.reduce((t, r) => t + (r.expenses || 0), 0), gdp: recs.reduce((t, r) => t + r.gdp, 0) };
}
// Exercice en cours : { year, spent, cap, suspensions, base } ; dépense des chantiers publics de l'année civile
function worksCapState() {
  const y = gameDate().getUTCFullYear();
  if (!state.worksCap) state.worksCap = { year: y, spent: 0, cap: 0, suspensions: 0, base: worksCapBase(y) };
  return state.worksCap;
}
// Le plafond de l'année selon le mode. Modes relatifs : fixés pour l'année sur l'année close (dépenses publiques ou PIB) ;
// la première année, faute d'année close, ils suivent les 12 derniers mois (annualisés), et la valeur absolue avant 4 semaines
function worksCapAmount() {
  const c = worksCapCfg(), b = worksCapState().base;
  if (c.mode === 'absolute') return c.absolute;
  if (b) return c.mode === 'publicShare' ? c.publicShare * b.publicSpending : c.gdpShare * b.gdp;
  if (state.history.filter(r => r.gdp !== undefined).length < WORKS_CAP.minStatWeeks) return c.absolute;
  return c.mode === 'publicShare' ? c.publicShare * publicSpendingYear() : c.gdpShare * gdpYear();
}
const worksCapLeft = () => { const W = worksCapState(); return (W.cap || worksCapAmount()) - W.spent; };
const noteWorksSpend = v => { if (v > 0) worksCapState().spent += v; };
// Chaque semaine, avant la file : changement d'exercice (bilan gardé, compteur remis à zéro), puis plafond atteint
// (chantiers publics en cours suspendus) ou place sous le plafond (chantiers suspendus au plafond repris, le plus ancien d'abord)
function worksCapWeek() {
  const y = gameDate().getUTCFullYear();
  let W = worksCapState(), newYear = false;
  if (W.year !== y) {
    state.worksCapHist = [...(state.worksCapHist || []), { year: W.year, spent: W.spent, cap: W.cap, mode: worksCapCfg().mode, suspensions: W.suspensions || 0 }].slice(-40);
    addLog(`Exercice ${W.year} des Travaux publics clos : ${fmt(W.spent)} dépensés pour un plafond de ${fmt(W.cap)}.`);
    W = state.worksCap = { year: y, spent: 0, cap: 0, suspensions: 0, base: worksCapBase(y) };
    newYear = true;
  }
  W.cap = worksCapAmount();
  const left = W.cap - W.spent;
  if (left <= 0) {
    const list = state.projects.filter(p => p.status === 'active' && p.type !== 'road' && !selfBuilt(p) && !p.hold);
    if (!list.length) return;
    for (const p of list) holdProject(p, 'cap', 'plafond annuel des Travaux publics atteint');
    W.suspensions = (W.suspensions || 0) + 1;
    addLog(`Plafond annuel des Travaux publics atteint (${fmt(W.spent)} dépensés sur ${fmt(W.cap)}) : ${fmt(list.length)} chantier${list.length > 1 ? 's' : ''} suspendu${list.length > 1 ? 's' : ''} jusqu’au nouvel exercice, rien ne démarre de la file.`);
    return;
  }
  // Trésor en défaut : un chantier libéré du plafond attend la trésorerie avec les autres
  if (heldProjects('treasury').length) { for (const p of heldProjects('cap')) p.hold = { kind: 'treasury', cause: 'Trésor vide', day: state.day }; return; }
  resumeHeldProjects('cap', left, newYear ? `nouvel exercice ${y} des Travaux publics` : 'le plafond des Travaux publics le permet');
}
// ---------- Robinet annuel des entreprises publiques (Finances), sur le modèle du plafond des Travaux publics ----------
// Ce que le Trésor verse sur l'année civile aux entreprises publiques de production : avances de trésorerie, compléments des
// chantiers programmés. Robinet fermé : plus d'avance, l'entreprise en déficit réduit aussitôt ses effectifs (tapCut).
const ENT_CAP_PAGE = 'Robinet des entreprises publiques'; // sa page aux Finances › Budget
const entCapCfg = () => state.entCapCfg || (state.entCapCfg = { mode: ENT_CAP.mode, absolute: ENT_CAP.absolute, publicShare: ENT_CAP.publicShare, gdpShare: ENT_CAP.gdpShare });
function entCapState() {
  const y = gameDate().getUTCFullYear();
  if (!state.entCap) state.entCap = { year: y, spent: 0, cap: 0, by: {}, cuts: 0, base: worksCapBase(y) };
  return state.entCap;
}
// Le plafond de l'année selon le mode (mêmes règles que les Travaux publics : modes relatifs fixés sur l'année close)
function entCapAmount() {
  const c = entCapCfg(), b = entCapState().base;
  if (c.mode === 'absolute') return c.absolute;
  if (b) return c.mode === 'publicShare' ? c.publicShare * b.publicSpending : c.gdpShare * b.gdp;
  if (state.history.filter(r => r.gdp !== undefined).length < WORKS_CAP.minStatWeeks) return c.absolute;
  return c.mode === 'publicShare' ? c.publicShare * publicSpendingYear() : c.gdpShare * gdpYear();
}
const entCapLeft = () => { const E = entCapState(); return (E.cap || entCapAmount()) - E.spent; };
// Un versement du Trésor à une entreprise publique, compté au robinet de l'année (par entreprise et par nature)
function noteEntCap(t, kind, v) {
  if (!(v > 0)) return;
  const E = entCapState(), b = E.by[t] = E.by[t] || { advance: 0, topup: 0 };
  E.spent += v; b[kind] = (b[kind] || 0) + v;
}
// Chaque semaine, avant les avances : changement d'exercice (bilan gardé, compteur remis à zéro), plafond de l'année
function entCapWeek() {
  const y = gameDate().getUTCFullYear();
  let E = entCapState();
  if (E.year !== y) {
    state.entCapHist = [...(state.entCapHist || []), { year: E.year, spent: E.spent, cap: E.cap, mode: entCapCfg().mode, by: E.by, cuts: E.cuts || 0 }].slice(-40);
    addLog(`Exercice ${E.year} du robinet des entreprises publiques clos : ${fmt(E.spent)} versés par le Trésor pour un plafond de ${fmt(E.cap)}.`);
    E = state.entCap = { year: y, spent: 0, cap: 0, by: {}, cuts: 0, base: worksCapBase(y) };
  }
  E.cap = entCapAmount();
}
// Robinet fermé : l'entreprise réduit aussitôt l'effectif de tous ses sites (fixes compris, sous le plancher s'il le faut) de la
// part de ses salaires de la semaine que ses ventes n'ont pas payée, plus 10 % ; l'avance de la semaine est la dernière.
function tapCut(t, shortfall) {
  const sites = publicSites(t).filter(f => !f.ruin), wagesWeek = entWagesMonth(t) / WEEKS_PER_MONTH;
  if (!sites.length || wagesWeek <= 0) return;
  const share = clamp(shortfall / wagesWeek + SELF_CONTROL.minCut, SELF_CONTROL.minCut, 1);
  const before = sites.reduce((s, f) => s + Object.values(f.wanted).reduce((x, n) => x + n, 0), 0);
  for (const f of sites) {
    const U = staffUnit(f), n = unitsOf(f, f.wanted), n2 = Math.max(0, Math.floor(n * (1 - share) + 1e-9));
    if (n2 === 0) for (const q in f.wanted) f.wanted[q] = 0;
    else for (const [q, k] of Object.entries(U)) f.wanted[q] = n2 * k;
  }
  const after = sites.reduce((s, f) => s + Object.values(f.wanted).reduce((x, n) => x + n, 0), 0);
  if (after >= before) return;
  entCapState().cuts = (entCapState().cuts || 0) + 1;
  const msg = `${ENTERPRISES[t].name} : robinet annuel des entreprises publiques fermé, plus d’avance du Trésor. Effectif ramené de ${fmtP(before)} à ${fmtP(after)} personnes, ce que leurs ventes paient (sites fixes et planchers compris).`;
  addLog(msg);
  pushEvent('tapcut:' + t, 0, msg, goTo('finance', 'Budget', ENT_CAP_PAGE));
}
// Doctrine mixte (et programme d'expansion) : l'entreprise choisit elle-même où bâtir un nouveau site. Parmi les cases possibles,
// celles où quelqu'un habite à moins d'une case (sinon ses postes restent vides), au plus près en charrette d'un entrepôt ou d'un
// port qui prend sa production ; à égalité, la case qui a le plus de terre libre.
function entSiteCell(t) {
  const tpl = PROJECTS[facilityTemplate(t)], g = FACILITIES[t].output;
  const cells = state.cells.filter(c => isLandCell(c) && !siteError(tpl, c));
  if (!cells.length) return null;
  const dests = warehouses().filter(w => takesOutput(w, g)).map(cellOf), port = cellOf(portDepot());
  const score = new Map(cells.map(c => [c, (housedNear(c) ? 0 : 1e6) + (dests.length ? Math.min(...dests.map(d => cartDays(d, c))) : travelDays(port, c))]));
  return cells.sort((a, b) => score.get(a) - score.get(b) || freeHa(b) - freeHa(a))[0];
}
// Lance un nouveau site d'une entreprise publique à l'endroit qu'elle choisit ; renvoie l'erreur, ou null
function launchEntSite(t) {
  const c = entSiteCell(t);
  if (!c) return 'aucune case ne convient';
  const p0 = createProject(facilityTemplate(t));
  p0.x = c.x; p0.y = c.y;
  const err = launchProject(p0);
  if (err) state.projects = state.projects.filter(x => x !== p0);
  return err;
}
// Défaut du Trésor : ce qu'il ne peut plus payer. Quatre cas dans le jeu : dépenses en capital sans financement (chantiers suspendus),
// salaires et fonctionnement impayés (arriérés), pénalités commerciales dues, mensualités de prêts étrangers impayées.
function treasuryDefaultCauses() {
  const out = [];
  if (state.fundsShort || heldProjects('treasury').length) out.push(`dépenses en capital sans financement : ${fmt(heldProjects('treasury').length)} chantier${heldProjects('treasury').length > 1 ? 's' : ''} suspendu${heldProjects('treasury').length > 1 ? 's' : ''} faute de fonds`);
  if ((state.arrears || 0) >= 1) out.push(`salaires et fonctionnement impayés : ${fmt(state.arrears)} d’arriérés`);
  if ((state.penaltiesDue || 0) >= 1) out.push(`pénalités commerciales dues aux partenaires : ${fmt(state.penaltiesDue)}`);
  const late = activeLoans().filter(l => l.arrears > 0);
  if (late.length) out.push(`mensualités de prêts impayées : ${late.map(l => `${MARKETS[l.lender].name} ${fmt(l.arrears)}`).join(', ')}`);
  return out;
}
// Une pause par épisode : à l'entrée en défaut, la partie s'arrête et les Finances s'ouvrent ; le déclencheur se réarme
// quand le Trésor est redevenu solvable (plus rien d'impayé, plus de chantier suspendu faute de trésorerie)
function treasuryDefaultWeek() {
  const causes = treasuryDefaultCauses();
  if (causes.length && !state.defaultEpisode) {
    state.defaultEpisode = { day: state.day, causes };
    addLog(`Défaut du Trésor : ${causes.join(' ; ')}. Partie en pause : libérez des ressources aux Finances (Trésor › Défaut du Trésor).`);
    if (BUDGET.pauseOnDefault && typeof treasuryDefaultAlarm === 'function') treasuryDefaultAlarm(causes);
  } else if (!causes.length && state.defaultEpisode) {
    addLog('Le Trésor est de nouveau solvable : tout est payé et aucun chantier n’attend de fonds.');
    archive('defaults', { ...state.defaultEpisode, endDay: state.day }, 'solvable');
    state.defaultEpisode = null;
  }
}

// Loyauté : un ministère sous-financé se lasse ; le mécontentement retombe lentement
function updateMorale() {
  for (const id in MINISTRY_OPEX) {
    if (funded(id) < BUDGET.underfundedBelow) changeLoyalty(id, -BUDGET.loyaltyLossPerWeek);
  }
  for (const g in state.discontent) state.discontent[g] = Math.max(0, state.discontent[g] - 0.2);
}
const loyaltyOf = id => state.loyalty[id] ?? LOYALTY.start;
function changeLoyalty(id, delta) {
  const before = loyaltyOf(id);
  state.loyalty[id] = clamp(before + delta, 0, 100);
  if (before >= LOYALTY.warnBelow && state.loyalty[id] < LOYALTY.warnBelow) addLog(`Le ministère ${bureauName(id)} est au bord de la rupture (loyauté ${fmt(state.loyalty[id])}).`);
}
function addDiscontent(groups) {
  for (const g in groups || {}) state.discontent[g] = clamp((state.discontent[g] || 0) + groups[g], 0, 100);
}

// ================= Importations =================
// ---------- Routes, fret et prix ----------
const customsRate = () => state.customsRate ?? TRADE_TAX.customs;
// Facteur de prix d'un pays vendeur pour un bien (0 s'il ne le vend pas). Bahari, la tutelle, vend de tout au prix mondial ;
// les autres pays seulement ce qu'une mission y a trouvé (jalon 9). Un fournisseur exclusif ferme les autres routes de ce bien.
function sellsAt(r, g) {
  if (GOODS[g].well || GOODS[g].exportOnly || GOODS[g].migrants || GOODS[g].localOnly) return 0;
  for (const c in state.suppliers) if (c !== r && state.suppliers[c][g] && state.suppliers[c][g].exclusive) return 0;
  const s = (state.suppliers[r] || {})[g];
  if (s) return s.factor;
  const line = agreementLine(r, g, 'sell');
  if (line) return line.factor;
  return ROUTES[r].sells === 'all' ? 1 : 0;
}
// Accords commerciaux en vigueur
const activeAgreements = () => (state.agreements || []).filter(a => a.endDay > state.day);
const agreementLine = (country, g, side) => { for (const a of activeAgreements()) if (a.country === country) { const l = a.lines.find(x => x.good === g && x.side === side); if (l) return l; } return null; };
const agreementCut = (country, g) => { const a = activeAgreements().find(x => x.country === country && x.customsCut && x.lines.some(l => l.good === g)); return a ? a.customsCut : 0; };
// Politique commerciale par famille de produits (Commerce, TRADE_FAMILIES) : sous licence (par défaut : l'État importe pour ses
// besoins, les entreprises et les commerçants demandent une licence, décidée selon la règle des licences) ; libre (licences accordées
// d'office) ; plafonné (toutes les importations automatiques de la famille dans la limite d'une valeur par mois, au prix mondial) ;
// fermé (aucune importation automatique : ni l'État, ni licence). Les contrats d'achat signés et les commandes spéciales passent toujours.
const familyOf = g => Object.keys(TRADE_FAMILIES).find(f => TRADE_FAMILIES[f].goods.includes(g)) || null;
const famPolicy = f => (state.tradePolicy || {})[f] || {};
const policyOf = g => famPolicy(familyOf(g)); // la politique d'un bien : celle de sa famille
const regimeOf = g => policyOf(g).regime || 'licence';
const customsGood = g => { const d = policyOf(g).duty; return d == null ? customsRate() : d; };
const famUsed = f => (state.policyMonth || {})[f] || 0; // valeur importée ce mois (prix mondial)
const capLeft = g => regimeOf(g) === 'capped' ? Math.max(0, (policyOf(g).cap || 0) - famUsed(familyOf(g))) / GOODS[g].importPrice : Infinity; // en unités du bien
const policyCount = (g, q) => { const f = familyOf(g); if (!f) return; const m = state.policyMonth = state.policyMonth || {}; m[f] = (m[f] || 0) + q * GOODS[g].importPrice; };
// Les biens d'une famille qui s'importent
const famImports = f => TRADE_FAMILIES[f].goods.filter(g => GOODS[g] && !GOODS[g].well && !GOODS[g].migrants && !GOODS[g].exportOnly && !GOODS[g].localOnly && !GOODS[g].fleet);
function setTradePolicy(f, field, raw) {
  if (!TRADE_FAMILIES[f]) return 'Famille inconnue.';
  const P = (state.tradePolicy = state.tradePolicy || {})[f] = { ...famPolicy(f) };
  const num = Number(String(raw).replace(',', '.').trim());
  if (field === 'regime') P.regime = TRADE_POLICY.regimes[raw] ? raw : 'licence';
  else if (field === 'duty') P.duty = String(raw).trim() === '' || !Number.isFinite(num) ? null : clamp(num / 100, 0, customsMax());
  else if (field === 'cap') P.cap = Math.max(0, Math.floor(num || 0));
  else if (field === 'weeks') P.safetyWeeks = clamp(Math.floor(num || 0), 0, TRADE_POLICY.maxSafetyWeeks);
  // Les demandes en attente suivent le nouveau régime : fermé, refusées ; libre, accordées
  if (field === 'regime') for (const l of licPending().filter(x => familyOf(x.good) === f)) {
    if (P.regime === 'closed') decideLicense(l.id, 0);
    else if (P.regime === 'open') decideLicense(l.id, 1);
  }
  return null;
}
// Douane d'une importation : le taux du bien (politique commerciale), réduit sur les produits couverts par un accord avec baisse réciproque
const customsFor = (r, g) => customsGood(g) * (1 - agreementCut(r, g));
const borderDepot = () => state.border ? depotById(state.border.depotId) : null;
const routeOpen = r => ROUTES[r].mode === 'sea' || (!!borderDepot() && (r !== 'aarin' || aarinOpen())
  && (!ROUTES[r].transit || (!!activeTransit() && (activeTransit().via !== 'aarin' || aarinOpen()))));
const entryDepot = (r, d = null) => ROUTES[r].mode === 'sea' ? (d ? depotById(nearestPort(d, importPorts()).depotId) : portDepot()) : borderDepot();
const kmBetween = (a, b) => travelDays(cellOf(a), cellOf(b)) * WALK_KM_PER_DAY;
// Transport terrestre en charrette d'un dépôt à l'autre
// Coût du charroi d'une unité entre deux dépôts : aller et retour, manutention, usure (le tarif de la Société de transport)
const landCost = (g, a, b) => { const ca = cellOf(a), cb = cellOf(b); if (ca === cb) return 0; return GOODS[g].tons * (CART_TARIFF.roundTrip * cartDays(ca, cb) + CART_TARIFF.handlingDays) * CART_DAY_COST * (1 + CART_TARIFF.wear) / cartLoad(ca, cb); };
// Coût rendu à l'entrée du pays (prix et fret), par unité
// Distance d'un port au côté d'où viennent les navires d'une route (0 = sur ce côté, 1 = à l'opposé)
function sideDistance(r, P) {
  const side = ROUTE_SIDE[r], c = cellOf(depotById(P.depotId));
  if (!side) return 0.5;
  return side === 'east' ? (S - 1 - c.x) / (S - 1) : side === 'west' ? c.x / (S - 1) : (S - 1 - c.y) / (S - 1);
}
// Fret par tonne et délai d'une route jusqu'à un port donné
const routeFreight = (r, P = state.port) => ROUTES[r].mode === 'land' ? ROUTES[r].freightPerTon
  : ROUTES[r].freightPerTon * (PORT_FREIGHT.near + (PORT_FREIGHT.far - PORT_FREIGHT.near) * sideDistance(r, P));
const cifAt = (r, g, P = state.port) => GOODS[g].importPrice * sellsAt(r, g) * (ROUTES[r].transit ? 1 + transitFee() : 1) + routeFreight(r, P) * GOODS[g].tons;
// Route la moins chère pour livrer g au dépôt d : prix, fret, douane, puis transport terrestre depuis l'entrée
function bestRoute(g, d = portDepot()) {
  let best = null;
  for (const r in ROUTES) {
    if (!sellsAt(r, g) || !routeOpen(r)) continue;
    // Par mer : le port le moins cher, fret de la route jusqu'à ce port puis transport terrestre jusqu'au dépôt
    const ports = ROUTES[r].mode === 'sea' ? importPorts() : [null];
    for (const P of ports) {
      const entry = P ? depotById(P.depotId) : borderDepot();
      const cost = cifAt(r, g, P || state.port) * (1 + customsFor(r, g)) + landCost(g, entry, d);
      if (!best || cost < best.cost) best = { route: r, cost, entry, port: P };
    }
  }
  return best;
}
// Parité importation : le coût de l'importation la moins chère, rendue au port (l'huile de palme, qui ne s'importe pas, au prix mondial)
const importParity = g => { if (GOODS[g].exportOnly) return GOODS[g].importPrice; const b = bestRoute(g); return b ? b.cost : GOODS[g].importPrice; };
// Prix du marché intérieur : pour un bien produit à Rasi, le prix intérieur (jamais au-dessus de la parité import) ;
// pour les autres, la parité import
const marketPrice = g => { const p = state.prices && state.prices[g]; const imp = importParity(g); return p ? Math.min(p, imp) : imp; };
const leadWeeks = (r, P = state.port) => IMPORT.loadingWeeks + ROUTES[r].weeks + (ROUTES[r].mode === 'sea' && sideDistance(r, P) > PORT_FREIGHT.extraWeekBeyond ? 1 : 0);

function importQuote(good, qty, route = null, portId = null) {
  const g = GOODS[good];
  const r = route || (bestRoute(good) || { route: 'bahari' }).route;
  const P = (portId && allPorts().find(x => x.depotId === portId)) || state.port;
  const tons = qty * g.tons;
  const value = qty * g.importPrice * (sellsAt(r, good) || 1) * (ROUTES[r].transit ? 1 + transitFee() : 1); // droit de transit compris
  const freight = tons * routeFreight(r, P);
  const customs = (value + freight) * customsFor(r, good);
  return {
    route: r, tons, value, freight, customs,
    ships: Math.max(1, Math.ceil(tons / IMPORT.shipCapacityT)),
    cost: value + freight + customs,
    arriveDay: state.day + leadWeeks(r, P) * 7,
  };
}

// Commande à l'étranger : une ou plusieurs cargaisons (navires, ou caravanes par la frontière).
// L'État paie au prochain tick, douane comprise (la douane revient au Trésor) ; les commerçants paient sur leurs ventes.
function placeImport(good, qty, auto = false, owner = 'state', route = null, forDepot = null, toPort = null, extra = null) {
  qty = Math.floor(qty);
  if (!(qty > 0)) return 'Quantité invalide.';
  const g = GOODS[good];
  const q = importQuote(good, qty, route, toPort);
  if (owner === 'state' && q.cost > spendableCapital()) return NO_CAPITAL;
  // La Société de distribution n'importe que si sa trésorerie le permet : sinon, la pénurie s'affiche
  if (owner === 'snd' && q.cost > state.snd.cash) return `pénurie : la ${DISTRIBUTION.name} n’a que ${fmt(Math.max(0, state.snd.cash))} en caisse pour ${fmt(q.cost)}`;
  const R = ROUTES[q.route];
  const land = R.mode === 'land';
  const perShip = IMPORT.shipCapacityT / g.tons;
  for (let left = qty; left > 0; left -= perShip) {
    const name = land ? `Caravane de ${R.name}` : IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length];
    state.ships.push({ id: state.nextId++, name, good, qty: Math.min(left, perShip), orderDay: state.day, arriveDay: q.arriveDay, status: 'sea', route: q.route, owner, land, forDepot, portId: land ? null : toPort || state.port.depotId, unitCost: q.cost / qty, ...(extra || {}) });
  }
  flow('customs', q.customs);
  if (!g.migrants) gflow(good, owner === 'private' || (extra && extra.forTraders) ? 'importPrivate' : 'importState', qty);
  if (owner === 'state') { state.pendingImports += q.cost; flow('goldOutState', q.value + q.freight); }
  else if (owner === 'snd') { state.snd.cash -= q.cost; state.snd.week.purchases += q.cost; state.snd.cum.purchases += q.cost; flow('goldOutState', q.value + q.freight); sndDetail('Importations (marchandise, fret, douane)', -q.cost); }
  else if (owner === 'snt') { state.snt.cash -= q.cost; flow('goldOutState', q.value + q.freight); }
  else {
    // Les commerçants paient leur cargaison (douane comprise) ; à court, ils empruntent à l'épargne
    const T = state.traders;
    T.cash -= q.cost;
    if (T.cash < 0) { const lent = Math.min(-T.cash, state.debt.reserve); state.debt.reserve -= lent; T.cash += lent; T.loan += lent; }
    flow('goldOutPrivate', q.value + q.freight);
  }
  extOut('imports', q.value + q.freight);
  const who = owner === 'private' ? 'Les commerçants importent' : extra && extra.license ? 'Importation sous licence de la Société de distribution' : (auto ? 'Importation automatique' : 'Commande spéciale') + (owner === 'snd' ? ' de la Société de distribution' : '');
  if (owner !== 'private') addLog(`${who} de ${R.name} : ${cargo(good, qty)} pour ${fmt(q.cost)} (douane ${fmt(q.customs)}), ${land ? 'par la frontière' : q.ships + ' navire' + (q.ships > 1 ? 's' : '')}, arrivée prévue le ${shortDate(q.arriveDay)}.`);
  return null;
}


// ================= Licences d'importation (contrôle des changes) =================
// La Société nationale de distribution est la seule importatrice. Une entreprise (publique ou privée) ou les commerçants
// qui ont besoin d'une importation nouvelle la demandent au Commerce : produit, volume, mois de couverture. Le Commerce
// accorde, refuse ou accorde en partie ; alors seulement la Société importe, livre et facture. Ce qui est déjà en stock
// s'achète sans licence ; les chantiers de l'État passent sans demande (licence automatique).
const licKeyOf = f => f.firm ? 'firm:' + f.firm : 'ent:' + f.type;
const licKeyOfProject = p => p.private ? 'firm:' + p.firmId : p.entType ? 'ent:' + p.entType : null;
function licName(key) {
  if (key === 'traders') return 'Commerçants';
  const [k, id] = key.split(':');
  if (k === 'firm') return (firmById(Number(id)) || firmById(id) || {}).name || 'Société privée';
  return (ENTERPRISES[id] || {}).name || id;
}
// Besoin mensuel d'un bien pour une entreprise : intrants de ses ateliers, usure des outils de ses sites
function licMonthly(key, g) {
  let m = 0;
  for (const f of state.facilities) {
    if (f.ruin || licKeyOf(f) !== key) continue;
    const def = FACILITIES[f.type];
    if (g === 'tools') m += Object.values(f.wanted).reduce((s, n) => s + n, 0) * ENTERPRISE.toolWearPerWorkerMonth;
    const per = isWorkshop(def) && inputsOf(def)[g];
    if (per) m += crewsOf(def, f.wanted) * def.crewOutputMonth * per;
  }
  return m;
}
const licMonths = g => { const b = bestRoute(g); return b && leadWeeks(b.route) > LICENSE.longLeadWeeks ? LICENSE.longMonths : LICENSE.months; };
// Une licence encore ouverte pour ce demandeur et ce bien : en attente, à expédier, ou en mer
const licOpen = (key, g) => (state.licenses || []).find(l => l.key === key && l.good === g
  && (l.status === 'pending' || l.toShip > 0.5 || state.ships.some(s => s.license === l.id)));
const licPending = () => (state.licenses || []).filter(l => l.status === 'pending');
function requestLicense(key, g, minQty, monthly, depotId = null) {
  if (regimeOf(g) === 'closed') { state.importBlocked[g] = 'importation fermée (politique commerciale, Commerce)'; return; }
  if (licOpen(key, g)) return;
  if (state.licenses.some(l => l.key === key && l.good === g && l.status === 'refused' && state.day - l.decidedDay < LICENSE.refusedWaitWeeks * 7)) return;
  const months = licMonths(g);
  const qty = Math.ceil(Math.max(minQty, monthly * months));
  if (!(qty > 0)) return;
  const l = { id: state.nextId++, key, name: licName(key), good: g, qty, months, monthly, day: state.day, status: 'pending', granted: 0, toShip: 0, depotId };
  state.licenses.unshift(l);
  // On garde toutes les demandes en attente et les 40 dernières décisions
  let kept = 0;
  state.licenses = state.licenses.filter(x => x.status === 'pending' || x.toShip > 0.5 || kept++ < 40);
  addLog(`Commerce : demande de licence d’importation (${l.name}) : ${cargo(g, qty)}, ${fmt(months)} mois de besoins.`);
  const reg = regimeOf(g);
  if (reg === 'open') return void decideLicense(l.id, 1); // bien libre : licence d'office
  if (reg === 'capped') return void decideLicense(l.id, Math.floor(capLeft(g)) >= 1 ? Math.min(1, capLeft(g) / qty) : 0); // dans le plafond du mois
  const mode = fxS('licenseMode', 'case');
  if (mode !== 'case') decideLicense(l.id, mode === 'auto' ? 1 : 0.5); // licences automatiques, ou rationnement à moitié
}
// Décision du Commerce : la part accordée, de 0 (refuser) à 1 (tout accorder) ; le joueur choisit le pourcentage.
// C'est la soupape des importations : politique industrielle (laisser de la place aux producteurs du pays) et réserves d'or
function decideLicense(id, share) {
  const l = (state.licenses || []).find(x => x.id === id);
  if (!l || l.status !== 'pending') return 'Cette demande n’est plus en attente.';
  if (!Number.isFinite(share) || share < 0) return 'Pourcentage invalide : tapez un nombre de 0 à 100.';
  if (share > 0 && Math.ceil(l.qty * Math.min(1, share)) < 1) return 'Ce pourcentage n’accorde même pas une unité : refusez plutôt.';
  if (regimeOf(l.good) === 'capped') share = Math.min(share, capLeft(l.good) / l.qty); // jamais au-delà du plafond du mois
  if (share > 0 && Math.ceil(l.qty * Math.min(1, share)) < 1) share = 0;
  l.decidedDay = state.day;
  l.share = Math.min(1, share);
  if (!(share > 0)) {
    l.status = 'refused';
    addLog(`Commerce : licence refusée (${l.name}, ${cargo(l.good, l.qty)}). Nouvelle demande possible dans ${fmt(LICENSE.refusedWaitWeeks)} semaines.`);
    return null;
  }
  l.granted = Math.ceil(l.qty * Math.min(1, share));
  l.toShip = l.granted;
  policyCount(l.good, l.granted);
  l.status = share >= 1 ? 'granted' : 'partial';
  addLog(`Commerce : licence ${share >= 1 ? 'accordée' : `accordée à ${fmt(l.share * 100)} %`} (${l.name}) : ${cargo(l.good, l.granted)} sur ${cargo(l.good, l.qty)} demandés.`);
  shipLicenses();
  return null;
}
// La part lue sur un bouton de licence : fixe (data-share) ou tapée dans la case du pourcentage (data-pct)
function licenseShareOf(btn) {
  if (btn.dataset.pct === undefined) return Number(btn.dataset.share);
  const el = document.querySelector(`[data-lic-pct="${btn.dataset.id}"]`);
  const v = Number(String(el ? el.value : '').replace(',', '.').replace('%', '').trim());
  return el && el.value.trim() !== '' && Number.isFinite(v) ? clamp(v, 0, 100) / 100 : NaN;
}
// La Société importe ce que les licences accordent (si sa trésorerie le permet ; sinon elle réessaie chaque semaine)
function shipLicenses() {
  for (const l of state.licenses || []) {
    if (!(l.toShip > 0.5)) continue;
    const d = depotById(l.depotId) || portDepot();
    const b = l.key === 'traders' ? bestRoute(l.good) : bestRoute(l.good, d);
    if (!b) { l.blocked = 'aucun pays ne vend ce bien'; continue; }
    const toPort = ROUTES[b.route].mode === 'sea' ? b.entry.id : null;
    // La Société expédie ce que sa caisse permet ; le reste partira avec la caisse des semaines suivantes
    const unit = importQuote(l.good, 1, b.route).cost;
    // (pour les commerçants, elle garde un cinquième de son capital pour les besoins de l'État)
    const floor = l.key === 'traders' ? (state.snd.capital || DISTRIBUTION.capital) * 0.2 : 0;
    const qty = Math.min(l.toShip, Math.floor(Math.max(0, state.snd.cash - floor) / Math.max(1e-9, unit)));
    if (qty * GOODS[l.good].importPrice < TRADERS.minImportValue && qty < l.toShip) { l.blocked = `pénurie : la ${DISTRIBUTION.name} n’a que ${fmt(Math.max(0, state.snd.cash))} en caisse ; la cargaison partira par morceaux`; continue; }
    const err = placeImport(l.good, qty, true, 'snd', b.route, null, toPort, { license: l.id, forTraders: l.key === 'traders' });
    l.blocked = err || (qty < l.toShip ? `expédiée par morceaux : ${cargo(l.good, l.toShip - qty)} attendent la caisse de la Société` : null);
    if (!err) l.toShip -= qty;
  }
}
// Cargaison importée par la Société pour les commerçants : livrée à leurs magasins, facturée au coût rendu plus la marge de la Société
function tradersReceive(s, n) {
  // Commande groupée des commerçants : la Société l'a importée et payée ; elle la garde et la leur revend (cession au prix de la Société)
  const at = s.land ? borderDepot() : (depotById(s.portId) || portDepot());
  at.stock[s.good] = (at.stock[s.good] || 0) + n;
  sndReceive(s.good, n, s.unitCost || importParity(s.good));
  return;
  state.market.stock[s.good] = (state.market.stock[s.good] || 0) + n;
  const unit = s.unitCost || importParity(s.good);
  const amount = n * unit * (1 + DISTRIBUTION.margin);
  const T = state.traders;
  T.cash -= amount;
  if (T.cash < 0) { const lent = Math.min(-T.cash, state.debt.reserve); state.debt.reserve -= lent; T.cash += lent; T.loan += lent; }
  const snd = state.snd;
  snd.cash += amount;
  for (const k of ['week', 'cum']) { snd[k].sales += amount; snd[k].cogs += n * unit; }
}

// ================= Transport à terre =================
const tripDays = o => Math.max(0.25, cartDays(cellOf(depotById(o.from)), cellOf(depotById(o.to))));
// Tonnes qu'une charrette transporte par semaine sur ce trajet (aller et retour)
const cartTonsPerWeek = o => cartLoad(cellOf(depotById(o.from)), cellOf(depotById(o.to))) * 7 / (2 * tripDays(o));

// Livraison des chargements arrivés (vérifiée chaque jour)
function deliverArrivals() {
  const arrived = state.inTransit.filter(t => t.arriveDay <= state.day);
  if (!arrived.length) return;
  state.inTransit = state.inTransit.filter(t => t.arriveDay > state.day);
  for (const t of arrived) {
    if (t.gift) { const p = projectById(t.project); if (p) (p.gift = p.gift || {})[t.good] = giftOn(p, t.good) + t.qty; continue; }
    const d = depotById(t.to);
    d.stock[t.good] = (d.stock[t.good] || 0) + t.qty;
    const order = state.transports.find(o => o.id === t.order);
    const stillMoving = state.inTransit.some(x => x.order === t.order);
    if (!order && !stillMoving && !t.project && !t.facility && t.total >= 1) addLog(`Livraison terminée : ${cargo(t.good, t.total)} à ${d.name}.`);
  }
}

// ================= Logistique automatique =================
// Personne ne dit « transférer ceci là » : chaque semaine, les besoins des sites sont servis depuis
// l'entrepôt le plus proche qui a du stock, les entrepôts se remplissent depuis le port, et le Commerce
// importe ce qui manque au pays (après stocks, cargaisons en mer et production locale attendue).
const warehouses = () => state.depots.filter(d => d.warehouse);
// Capacité et place libre d'un entrepôt (en tonnes)
const capacityOf = d => { const P = allPorts().find(x => x.depotId === d.id);
  return P ? PORT_LEVELS[portLevel(P)].capacityT + (d.annexes || 0) * WAREHOUSE.capacityT : (d.capacity || WAREHOUSE.capacityT) * (1 + WAREHOUSE_EXPAND.perLevel * ((d.level || 1) - 1)); };
const stockTons = d => Object.entries(d.stock).reduce((t, [g, q]) => t + (GOODS[g].well ? 0 : Math.max(0, q) * GOODS[g].tons), 0);
const incomingTons = d => state.transports.filter(o => o.to === d.id).reduce((t, o) => t + o.qty * GOODS[o.good].tons, 0)
  + state.inTransit.filter(x => x.to === d.id && !x.gift).reduce((t, x) => t + x.qty * GOODS[x.good].tons, 0);
const freeSpace = d => Math.max(0, capacityOf(d) - stockTons(d) - incomingTons(d));
// La flotte qui fait un trajet : celle de l'entrepôt de départ, sinon de l'entrepôt d'arrivée, sinon de l'entrepôt le plus proche
function haulerOf(o) { return haulersOf(o)[0]; }
// Les flottes qui peuvent faire ce trajet, dans l'ordre. L'entrepôt qui reçoit envoie ses charrettes chercher la marchandise
// (collecte vers l'entrepôt régional ou central) ; vers un chantier, un camp ou un atelier, c'est l'entrepôt qui livre.
function haulersOf(o) {
  const f = depotById(o.from), t = depotById(o.to);
  const list = [t, f].filter(w => w.warehouse);
  return list.length ? list : [byDistanceFrom(f, warehouses().filter(w => w.carts))[0] || portDepot()];
}
const incomingTo = (d, g) => sumQty(state.transports, o => o.to === d.id && o.good === g) + sumQty(state.inTransit, t => t.to === d.id && t.good === g && !t.gift);
const promisedFrom = (d, g) => sumQty(state.transports, o => o.from === d.id && o.good === g);
const freeStock = (d, g) => (GOODS[g].well && d.id === state.port.depotId) ? Infinity : Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g));
const byDistanceFrom = (d, list) => list.sort((a, b) => travelDays(cellOf(d), cellOf(a)) - travelDays(cellOf(d), cellOf(b)));
const localOutput = g => state.facilities.filter(f => FACILITIES[f.type].output === g).reduce((s, f) => s + f.lastOutput, 0);

// Stock d'intrant visé dans un atelier, pour un bien : quelques semaines de besoins (intrant importé : de quoi tenir aussi
// pendant la traversée du prochain navire). Sert à la logistique et à la livraison directe des sites qui le produisent.
function workshopInputNeed(f, g) {
  const def = FACILITIES[f.type], per = inputsOf(def)[g];
  if (!per || !isWorkshop(def) || f.ruin) return 0;
  const weeks = LOGISTICS.inputBufferWeeks + (localOutput(g) > 0 ? 0 : LOGISTICS.importLeadWeeks);
  return crewsOf(def, f.wanted) * def.crewOutputMonth / WEEKS_PER_MONTH * per * weeks;
}
// Ce que chaque dépôt doit avoir : matériaux des chantiers, vivres et eau des camps, intrant des ateliers, réserves
function stockTargets() {
  const targets = new Map(); // clé « dépôt:bien » → { depot, good, qty, reserve, project }
  // lic : l'entreprise (publique ou privée) dont c'est le besoin ; une importation nouvelle lui demande une licence du Commerce
  const add = (depot, good, qty, project = null, isReserve = false, noImport = false, lic = null) => {
    if (qty <= 0) return;
    const k = depot.id + ':' + good + (noImport ? ':export' : '') + (lic ? ':' + lic : ''); // le volume à exporter est un besoin à part, jamais importé
    const t = targets.get(k) || { depot, good, qty: 0, reserve: 0, project, noImport, lic };
    t.qty += qty;
    if (isReserve) t.reserve += qty;
    targets.set(k, t);
  };
  const port = portDepot();
  for (const p of state.projects) {
    if (p.status !== 'active' || p.type === 'road' || !p.depotId || p.hold) continue; // un chantier suspendu faute de fonds ne réclame rien
    const d = depotById(p.depotId);
    const weeksLeft = Math.max(1, projectPlan(p).minWeeks * (1 - p.progress));
    const share = Math.min(1, LOGISTICS.supplyHorizonWeeks / weeksLeft);
    const lic = licKeyOfProject(p); // les chantiers de l'État : licence automatique
    for (const m in p.materials) add(d, m, Math.max(0, p.materials[m] - p.consumed[m] - commissionCover(p, m)) * share, p.id, false, false, lic); // moins ce que la commission apporte
    if (p.camp && p.camp.status === 'active') for (const [g, rate] of campNeeds(p)) add(d, g, maxWorkers(p) * rate * (CAMP.bufferWeeks + 1), p.id, false, false, lic);
  }
  // Objectifs annuels : d'octobre à décembre, les matériaux des premiers chantiers prévus attendent au port d'arrivée
  for (const p of planPrepProjects()) { const share = Math.min(1, LOGISTICS.supplyHorizonWeeks / Math.max(1, projectPlan(p).minWeeks)); for (const m in p.materials) add(port, m, p.materials[m] * share); }
  // Piste : passé la moitié d'un segment, les matériaux du suivant sont attendus au port
  for (const r of state.projects.filter(x => x.type === 'road' && x.status === 'active')) {
    const segs = r.segments.map(projectById);
    const active = segs.find(s => s.status === 'active'), next = segs.find(s => s.status === 'queued');
    if (active && next && active.progress >= LOGISTICS.nextSegmentAt) for (const m in next.materials) add(port, m, next.materials[m]);
  }
  for (const f of state.facilities) {
    const def = FACILITIES[f.type];
    // Outils : l'usure de quelques semaines, livrée sur le site
    const crew = Object.values(f.wanted).reduce((s, n) => s + n, 0);
    add(depotById(f.depotId), 'tools', crew * ENTERPRISE.toolWearPerWorkerMonth / WEEKS_PER_MONTH * ENTERPRISE.toolBufferWeeks, null, false, false, licKeyOf(f));
    if (!isWorkshop(def) || f.ruin) continue;
    for (const g of Object.keys(inputsOf(def))) add(depotById(f.depotId), g, workshopInputNeed(f, g), null, false, false, licKeyOf(f));
  }
  // Logement et quai : quatre semaines de bois, à l'entrepôt le plus proche de chaque chantier de places, et au port
  {
    const hs = housingState(), want = Math.min(HOUSING.maxPlacesPerWeek, Math.max(0, hs.pop * (1 + HOUSING.vacancy) - hs.usable)) * 4;
    const site = housingSites()[0];
    const w = site && reachableWarehouses(site.c)[0];
    const upkeep = Object.values(state.places || {}).reduce((t, n) => t + n, 0) * HOUSING.upkeepYear / WEEKS_PER_YEAR * 4;
    if (w) for (const [g, q] of Object.entries(HOUSING.perPlace)) add(w, g, (want + upkeep) * q);
    for (const P of allPorts()) add(depotById(P.depotId), 'sawnWood', (QUAY_SHEDS[portLevel(P)] || 0) / WEEKS_PER_MONTH * 4);
  }
  // Recherche : quelques semaines des biens des essais des programmes qui travaillent (plus la traversée s'ils s'importent), à son dépôt
  const progs = ((state.research && state.research.programs) || []).filter(p => TECHS[p.tech] && !p.paused && techLeft(p.tech) > 0);
  const rw = progs.length ? researchDepot(true) : null;
  if (rw) for (const p of progs) for (const [g, q] of Object.entries(trialGoodsFor(trialValueWeek(p.tech, p.working || p.teams, p.pace), p.pace)))
    add(rw, g, q * (RESEARCH.trialStockWeeks + (localOutput(g) > 0 ? 0 : LOGISTICS.importLeadWeeks)));
  for (const w of warehouses()) for (const g in w.reserve || {}) if (whAccepts(w, g, 'reserve')) add(w, g, w.reserve[g], null, true);
  // Stock de sécurité (politique commerciale) : tant de semaines de consommation du pays, gardées au port d'arrivée
  for (const f in state.tradePolicy || {}) { const n = famPolicy(f).safetyWeeks || 0;
    if (n > 0 && TRADE_FAMILIES[f]) for (const g of famImports(f)) { const q = n * weeklyUse(g); if (q >= 1) add(port, g, q, null, true); } }
  // Contrats de vente : le volume d'un mois est acheminé des entrepôts vers le port (par mer) ou le poste frontière (par terre),
  // jamais importé pour être revendu
  const border = borderDepot();
  for (const c of state.contracts) {
    const at = ROUTES[c.partner].mode === 'land' ? border : exportPort(c.good);
    if (at) add(at, c.good, c.monthly, null, false, true);
  }
  // Accords commerciaux : l'excédent par rapport à la demande intérieure part seul vers le pays qui achète
  const surplusLeft = {};
  for (const x of agreementSales()) {
    if (!(x.good in surplusLeft)) surplusLeft[x.good] = Math.min(nationalSurplus(x.good, [...targets.values()]), exportSupply(x.good, x.price));
    const q = Math.min(surplusLeft[x.good], x.left);
    const at = x.sea ? exportPort(x.good) : border;
    if (at && q > 0.5) { add(at, x.good, q, null, false, true); surplusLeft[x.good] -= q; }
  }
  return [...targets.values()];
}
// ---------- Ventes sous accord commercial ----------
// Vivres : un mois de besoin des ménages reste au pays
const householdKeep = g => (g === 'food' || g === 'fish') && state.hh ? qOf(g, state.hh.needT * WEEKS_PER_MONTH) : 0;
// Excédent national par rapport à la demande intérieure : stocks des dépôts, moins les besoins des chantiers, camps et ateliers,
// les réserves des entrepôts et un mois de vivres des ménages
function nationalSurplus(g, targets) {
  const stock = state.depots.filter(d => !d.mobile).reduce((t, d) => t + Math.max(0, d.stock[g] || 0), 0);
  const kept = targets.filter(t => t.good === g && !t.noImport).reduce((t, x) => t + x.qty, 0);
  return stock - kept - householdKeep(g);
}
// Qui peut exporter : les producteurs (entreprises publiques et sociétés privées), sur leur invendu.
// La Société de distribution vend à l'intérieur (chantiers, entreprises, sociétés) ; seul son vieux stock s'exporte (sndOldStock).
// Avec un prix plancher (vente sous accord), un producteur ne vend pas en dessous de son coût de revient.
const sellerUnitCost = e => e.cum && e.cum.output >= 1 ? (e.cum.wages + e.cum.inputs + e.cum.transport + e.cum.wear) / e.cum.output : 0;
const exportSellers = (g, price = null) => sellersOf(g).filter(e => price === null || sellerUnitCost(e) <= price);
const exportableStock = (g, price = null) => exportSellers(g, price).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
// Vieux stock de la Société : le plus bas de son stock sur les 26 dernières semaines (ce qui est resté tout ce temps), au-delà de
// ce que l'État attend (réserves des entrepôts, chantiers, camps, ateliers). Les soldes n'ont pas suffi : il part à l'export
// en priorité, avant le stock des producteurs, et sans plancher de prix (on vide le stock)
function sndOldStock(g) {
  const snd = state.snd, h = (snd && snd.ageHist) || [];
  if (h.length < DISTRIBUTION.oldStockWeeks || GOODS[g].well) return 0;
  const low = Math.min(...h.map(x => x[g] || 0));
  return Math.max(0, Math.min(low, snd.stock[g] || 0) - ((snd.reservedLast || {})[g] || 0));
}
// Ce qui peut partir à l'étranger : l'invendu des producteurs et le vieux stock de la Société
const exportSupply = (g, price = null) => exportableStock(g, price) + sndOldStock(g);
const sndNoExport = g => `aucun stock de producteur à vendre : ce qui est en entrepôt appartient à la ${DISTRIBUTION.name}, qui ne l’exporte qu’après ${fmt(DISTRIBUTION.oldStockWeeks)} semaines en stock (soldes sans effet)`;
// Les lignes « le pays achète » des accords en vigueur, du meilleur prix au moins bon, avec ce qu'elles prennent encore ce mois
// (plafond de l'accord, ou sans limite). Une ligne déjà servie par un contrat ferme est laissée au contrat.
function agreementSales() {
  const list = [];
  for (const a of activeAgreements()) for (const l of a.lines) {
    if (l.side !== 'buy' || !(l.price > 0)) continue;
    if (state.contracts.some(c => c.partner === a.country && c.good === l.good)) continue;
    const key = a.id + '|' + l.good;
    const sold = ((state.agreementSold || {})[key] || 0);
    list.push({ a, l, key, good: l.good, price: l.price, sea: ROUTES[a.country].mode === 'sea', open: routeOpen(a.country),
      left: l.monthly ? Math.max(0, l.monthly - sold) : Infinity, sold });
  }
  return list.filter(x => x.open).sort((p, q) => q.price - p.price);
}

// 4 a. Logistique : ordres de transport automatiques, importations, exportations
function logistics() {
  state.trade = { imports: {}, exports: {} };
  state.importBlocked = {};
  const port = portDepot();
  const shortfall = {}; // « bien|route » → quantité à importer
  const licNeeds = {};  // « entreprise|bien » → ce qui manque, à importer sous licence
  const held = {}; // ce que chaque dépôt doit garder (réserves et besoins sur place) : non exportable, clé « dépôt:bien »
  const targets = stockTargets();
  for (const t of targets) if (!t.noImport) held[t.depot.id + ':' + t.good] = (held[t.depot.id + ':' + t.good] || 0) + t.qty; // ce qu'on achemine pour l'export reste vendable
  // Pour l'export, seuls les besoins des chantiers, camps et ateliers sont gardés : les contrats peuvent puiser dans les réserves
  const heldExport = {};
  for (const t of targets) if (!t.noImport) heldExport[t.depot.id + ':' + t.good] = (heldExport[t.depot.id + ':' + t.good] || 0) + t.qty - t.reserve;
  for (const d of state.depots) if (d.demolished) evacuate(d, held);
  for (const t of targets) {
    let left = t.qty - (t.depot.stock[t.good] || 0) - incomingTo(t.depot, t.good);
    if (left <= 0.01) continue;
    {
      // Tout besoin, au port compris, se sert d'abord dans le pays, au plus proche, avant d'importer :
      // chantiers, camps et ateliers prennent dans les entrepôts (avant leurs réserves) ; un entrepôt prend chez ses voisins
      // ce qui dépasse leurs propres besoins, dans la limite de sa place. Les stocks restés dans les dépôts de chantiers finis
      // ou de sites sont repris aussi.
      const isW = t.depot.warehouse;
      // Un chantier, un camp ou un atelier installé dans un entrepôt reste un besoin de site, servi en priorité
      const refill = isW && !t.project && !t.noImport;
      if (isW) left = Math.min(left, freeSpace(t.depot) / GOODS[t.good].tons + (GOODS[t.good].well ? Infinity : 0));
      const sources = state.depots.filter(w => w.id !== t.depot.id && !w.mobile && freeStock(w, t.good) > 0.01);
      for (const w of byDistanceFrom(t.depot, sources)) {
        // Chaque source garde ce que ses propres chantiers, camps et ateliers attendent. Un entrepôt qui se remplit ne prend
        // que le surplus des autres (réserves comprises) ; un chantier, un camp, un atelier ou un contrat d'export peut prendre les réserves.
        const keep = (!w.warehouse || refill ? held : heldExport)[w.id + ':' + t.good] || 0;
        const take = Math.min(left, freeStock(w, t.good) - keep);
        if (take > 0.01) {
          addTransport(t.good, take, w.id, t.depot.id, t.project);
          left -= take;
          if (t.noImport) { // volume d'un contrat : on note d'où il part, pour la fiche du contrat
            const f = (state.exportFeed = state.exportFeed || {})[t.good] = state.exportFeed[t.good] || {};
            f[w.id] = (f[w.id] || 0) + take;
          }
        }
        if (left <= 0.01) break;
      }
      if (refill && t.depot.id !== port.id && t.reserve >= t.qty) continue; // une réserve d'entrepôt se remplit depuis le pays, jamais par une importation dédiée
    }
    if (left > 0.01 && !GOODS[t.good].well && !t.noImport && t.lic) {
      if (!bestRoute(t.good, t.depot)) continue; // ne s'importe pas (charbon, minerai, argile…) : pas de licence possible
      // Besoin d'une entreprise : la Société nationale n'importe que sous licence du Commerce
      const k = t.lic + '|' + t.good;
      const x = licNeeds[k] = licNeeds[k] || { lic: t.lic, good: t.good, left: 0, depot: t.depot };
      x.left += left;
      continue;
    }
    if (left > 0.01 && !GOODS[t.good].well && !t.noImport) {
      // Par la route la moins chère jusqu'à ce dépôt : la mer et le port, ou la terre et le poste frontière
      const b = bestRoute(t.good, t.depot);
      if (!b) continue;
      const k = t.good + '|' + b.route + '|' + (ROUTES[b.route].mode === 'sea' ? b.entry.id : 'frontière');
      shortfall[k] = (shortfall[k] || 0) + left;
    }
  }
  // Importations : le manque du pays, moins ce qui est en route et ce que produiront les exploitations.
  // Le stock du pays d'abord : s'il reste au moins une unité libre de ce bien quelque part (au-delà de ce que chaque dépôt garde
  // pour ses propres besoins), on attend qu'elle soit acheminée et consommée avant d'importer.
  const localLeft = {}, nationalFree = {};
  const freeInCountry = g => nationalFree[g] ?? (nationalFree[g] = state.depots.filter(d => !d.mobile).reduce((t, d) => t + Math.max(0, freeStock(d, g) - (held[d.id + ':' + g] || 0)), 0));
  for (const k in shortfall) {
    const [g, r, at] = k.split('|');
    if (freeInCountry(g) >= LOGISTICS.minNationalStock) { state.importBlocked[g] = `en attente : ${qtyLabel(g, freeInCountry(g))} encore libres dans le pays, à acheminer avant d’importer`; continue; }
    const toPort = at === 'frontière' ? null : Number(at);
    if (!(g in localLeft)) localLeft[g] = localOutput(g) * LOGISTICS.importLeadWeeks;
    const local = Math.min(localLeft[g], shortfall[k]);
    localLeft[g] -= local;
    const coming = sumQty(state.ships, s => s.good === g && s.owner !== 'private' && !commissionShip(s) && !s.license && ROUTES[s.route || 'bahari'].mode === ROUTES[r].mode && (s.land || (s.portId || state.port.depotId) === toPort));
    let qty = Math.ceil(shortfall[k] - coming - local);
    // Jamais plus de 100 t d'un même bien en mer à la fois : les gros chantiers sont servis par cargaisons successives
    const atSeaT = sumQty(state.ships, s => s.good === g && s.owner !== 'private' && !commissionShip(s) && !s.license) * GOODS[g].tons;
    qty = Math.min(qty, Math.floor((LOGISTICS.maxAtSeaT - atSeaT) / GOODS[g].tons));
    if (qty <= 0) continue;
    // Petite commande : inutile si une cargaison apporte déjà ce bien ; sinon on la passe (sans elle, le chantier attendrait)
    if (qty * GOODS[g].importPrice < LOGISTICS.minImportValue && state.ships.some(x => x.good === g && x.owner !== 'private' && !commissionShip(x) && !x.license)) continue;
    if (regimeOf(g) === 'closed') { state.importBlocked[g] = 'importation fermée (politique commerciale, Commerce)'; continue; }
    if (qty > capLeft(g)) { qty = Math.floor(capLeft(g)); if (qty < 1) { state.importBlocked[g] = `plafond d’importation du mois atteint (${fmt(policyOf(g).cap || 0)} pour ${TRADE_FAMILIES[familyOf(g)].name.toLowerCase()}, politique commerciale)`; continue; } }
    const err = placeImport(g, qty, true, 'snd', r, null, toPort);
    if (err) state.importBlocked[g] = err;
    else { state.trade.imports[g] = (state.trade.imports[g] || 0) + qty; policyCount(g, qty); }
  }
  // Licences : une entreprise qui a besoin d'une importation nouvelle la demande au Commerce. Ce qui reste libre
  // dans les entrepôts du pays s'achète sans licence : on attend qu'il soit acheminé.
  for (const k in licNeeds) {
    const x = licNeeds[k];
    if (freeInCountry(x.good) >= LOGISTICS.minNationalStock) continue;
    const open = licOpen(x.lic, x.good);
    if (open) { if (open.status === 'pending') state.importBlocked[x.good] = state.importBlocked[x.good] || `licence d’importation en attente au Commerce (${open.name})`; continue; }
    requestLicense(x.lic, x.good, x.left, licMonthly(x.lic, x.good), x.depot.id);
  }
  shipLicenses();
  exportSurplus(heldExport, held, targets);
}

// 4 b. Exportations : le surplus du port part vers les pays sous contrat, dans la limite du contrat et du quai
// Prix FOB : ce que l'acheteur paierait ailleurs (prix mondial et son fret habituel), moins le fret depuis Rasi
const exportPrice = (g, partner) => (GOODS[g].importPrice + (EXPORT.refFreightPerTon - ROUTES[partner].freightPerTon) * GOODS[g].tons) * (ROUTES[partner].transit ? 1 - transitFee() : 1);
// Le port d'où part un export par mer : un port d'export de ce bien, sinon un port polyvalent, sinon n'importe quel port ;
// le plus proche du site qui produit le plus de ce bien
function exportPort(g) {
  const f = state.facilities.filter(x => FACILITIES[x.type].output === g).sort((a, b) => b.lastOutput - a.lastOutput)[0];
  // Un port d'export de ce bien ; sinon un port d'export ; sinon un polyvalent ; un port d'import n'expédie jamais
  const all = allPorts(), ded = all.filter(P => exportsGood(P, g)), exp = all.filter(P => vocationOf(P) === 'export'), mixed = all.filter(P => vocationOf(P) === 'mixed');
  const list = ded.length ? ded : exp.length ? exp : mixed;
  return list.length ? depotById(nearestPort(f ? depotById(f.depotId) : portDepot(), list).depotId) : null;
}
const exportDutyRate = g => TRADE_TAX.exportDutyGoods.includes(g) ? TRADE_TAX.exportDuty : 0;

function exportSurplus(held, heldAll = held, targets = []) {
  const quayLeft = {}; for (const P of allPorts()) quayLeft[P.depotId] = Math.max(0, quayCapacity(P) - (P.lastUnloadedT || 0)); // le quai sert aussi au chargement
  state.quayLoaded = {}; // tonnage chargé cette semaine, par port (alerte de quai saturé)
  for (const c of state.contracts) {
    const g = c.good;
    if (c.endDay <= state.day) { c.lastQty = 0; c.reason = null; continue; } // arrivé à terme : plus rien ne part (il sort au bilan du mois)
    c.weeks = [{ day: state.day - 7, qty: c.lastQty || 0, reason: (c.lastQty || 0) < c.monthly / WEEKS_PER_MONTH * 0.9 ? c.reason : null }, ...(c.weeks || [])].slice(0, 6);
    if (c.reason) c.lastShort = { day: state.day - 7, reason: c.reason };
    c.lastQty = 0;
    c.lastRevenue = 0;
    c.reason = null;
    const from = ROUTES[c.partner].mode === 'sea' ? exportPort(g) : entryDepot(c.partner);
    if (!from) { c.reason = ROUTES[c.partner].mode === 'sea' ? 'aucun port d’export ni polyvalent : un port d’import n’expédie jamais (Transports › Ports et navires)' : 'route de terre fermée : il faut un poste frontière (avant-poste nord)'; continue; }
    const price = c.price ?? exportPrice(g, c.partner);
    if (price <= 0) { c.reason = `invendable : le fret depuis Rasi (${fmt(ROUTES[c.partner].freightPerTon * GOODS[g].tons)}) dépasse ce que l’acheteur paie`; continue; }
    const keep = (held[from.id + ':' + g] || 0) + promisedFrom(from, g);
    const surplus = (from.stock[g] || 0) - keep;
    const sea = ROUTES[c.partner].mode === 'sea';
    const pid = from.id;
    const owned = exportSupply(g);
    // Rattrapage et avance : le plafond hebdomadaire n'est jamais sous le rythme normal (monthly ÷ semaines), mais s'il reste
    // du retard sur le mois (semaines manquées), on peut rattraper jusqu'au reste du mois exigé en une seule semaine, et même
    // l'expédier d'avance si le stock le permet.
    const weekPace = c.monthly / WEEKS_PER_MONTH, catchUp = Math.max(0, requiredVolume(c) - (c.monthDelivered || 0));
    const qty = Math.min(surplus, owned, Math.max(weekPace, catchUp), sea ? (quayLeft[pid] ?? 0) / GOODS[g].tons : Infinity);
    c.fromId = from.id;
    if (qty < 0.5) {
      c.reason = owned < 0.5 ? sndNoExport(g)
        : surplus < 0.5 ? contractShortReason(c, from, held) : 'quai occupé par les déchargements cette semaine';
      continue;
    }
    from.stock[g] -= qty;
    if (sea) { quayLeft[pid] -= qty * GOODS[g].tons; state.quayLoaded[pid] = (state.quayLoaded[pid] || 0) + qty * GOODS[g].tons; }
    c.lastQty = qty;
    c.total += qty;
    c.monthDelivered = (c.monthDelivered || 0) + qty;
    c.lastRevenue = qty * price;
    const gl = c.guaranteeLoan && (state.loans || []).find(l => l.id === c.guaranteeLoan && l.stage === 9 && l.arrears > 0);
    if (gl) { const k = Math.min(gl.arrears, c.lastRevenue); gl.arrears -= k; flow('guaranteeSeized', k); extOut('guarantee', k); } // le prêteur se paie sur la vente
    sellExport(g, qty, price, false, c.partner);
  }
  // Accords commerciaux : l'excédent part chaque semaine, au prix de l'accord, dans la limite du plafond et du quai
  state.agreementSold = state.agreementSold || {};
  state.agreementWeek = {};
  const surplusLeft = {};
  for (const x of agreementSales()) {
    const g = x.good;
    const rec = state.agreementWeek[x.key] = { qty: 0, reason: null };
    if (x.left < 0.5) { rec.reason = 'plafond du mois atteint'; continue; }
    // L'acheteur étranger paie plus que le marché intérieur : les producteurs lui vendent d'abord (seuls les besoins des
    // chantiers, camps et ateliers restent gardés) ; sinon, seul l'excédent sur la demande intérieure part
    const first = state.prices && state.prices[g] && marketPrice(g) < x.price;
    if (!(g in surplusLeft)) surplusLeft[g] = first ? Infinity : nationalSurplus(g, targets);
    if (surplusLeft[g] < 0.5) { rec.reason = 'pas d’excédent : la demande intérieure (chantiers, ateliers, réserves' + (householdKeep(g) ? ', vivres des ménages' : '') + ') prend tout'; continue; }
    const from = x.sea ? exportPort(g) : borderDepot();
    if (!from) { rec.reason = x.sea ? 'aucun port d’export ni polyvalent : un port d’import n’expédie jamais' : 'route de terre fermée : il faut un poste frontière'; continue; }
    const avail = (from.stock[g] || 0) - ((first ? held : heldAll)[from.id + ':' + g] || 0) - promisedFrom(from, g);
    const owned = exportSupply(g, x.price);
    if (owned < 0.5) {
      rec.reason = exportableStock(g) >= 0.5 ? `prix de l’accord (${fmt(x.price)}) sous le coût de revient des producteurs : rien n’est vendu à perte`
        : sndNoExport(g);
      continue;
    }
    const qty = Math.min(avail, owned, surplusLeft[g], x.left, x.sea ? (quayLeft[from.id] ?? 0) / GOODS[g].tons : Infinity);
    if (qty < 0.5) {
      const enRoute = sumQty(state.transports, o => o.to === from.id && o.good === g);
      rec.reason = avail < 0.5 ? (enRoute > 0.5 ? `${cargo(g, enRoute)} en route vers ${from.name}` : `excédent pas encore acheminé vers ${from.name}`) : 'quai occupé par les déchargements cette semaine';
      continue;
    }
    from.stock[g] -= qty;
    if (x.sea) { quayLeft[from.id] -= qty * GOODS[g].tons; state.quayLoaded[from.id] = (state.quayLoaded[from.id] || 0) + qty * GOODS[g].tons; }
    surplusLeft[g] -= qty;
    rec.qty = qty;
    rec.revenue = qty * x.price;
    state.agreementSold[x.key] = (state.agreementSold[x.key] || 0) + qty;
    const rev = (state.agreementRevenue = state.agreementRevenue || {});
    rev[x.key] = (rev[x.key] || 0) + qty * x.price;
    // Notification : la première vente d'une ligne d'accord
    if (!x.l.started) {
      x.l.started = true;
      addLog(`Accord avec ${MARKETS[x.a.country].name} : l’excédent de ${GOODS[g].name.toLowerCase()} part désormais automatiquement (${cargo(g, qty)} cette semaine, à ${fmt(x.price)} l’unité, depuis ${from.name}).`);
      toast(`Vente sous accord : ${GOODS[g].name.toLowerCase()} vers ${MARKETS[x.a.country].name}`);
    }
    sellExport(g, qty, x.price, true, x.a.country);
  }
}
// Une vente à l'étranger : le vendeur est l'entreprise qui a produit ce bien (son invendu), sinon la Société de distribution
function sellExport(g, qty, price, floor = false, partner = null) {
  {
    const duty = qty * price * (exportDutyRate(g) + fxA('exportLevy')); // droit de sortie, et prélèvement de l'office de commercialisation
    let fromEnt = 0;
    // D'abord le vieux stock de la Société de distribution (gardé plus de 26 semaines malgré les soldes), sans plancher de prix
    const old = Math.min(qty, sndOldStock(g));
    if (old > 1e-9) {
      const snd = state.snd, amount = old * price - old / qty * duty, cogs = old * (snd.avg[g] || marketPrice(g));
      snd.stock[g] -= old;
      snd.cash += amount;
      sndDetail('Ventes à l’export (vieux stock)', amount); sndDetail('Coût des ventes (au prix d’achat)', -cogs);
      for (const k of ['week', 'cum']) { snd[k].sales += amount; snd[k].cogs += cogs; }
      snd.oldExported = snd.oldExported || {};
      if (!snd.oldExported[g]) addLog(`${DISTRIBUTION.name} : son ${GOODS[g].name.toLowerCase()} gardé depuis plus de ${fmt(DISTRIBUTION.oldStockWeeks)} semaines part à l’export en priorité (${cargo(g, old)} cette semaine, à ${fmt(price)} l’unité).`);
      snd.oldExported[g] = (snd.oldExported[g] || 0) + old;
      fromEnt += old;
    }
    // Puis les moins chers d'abord : chaque producteur vend son invendu
    const sellers = exportSellers(g, floor ? price : null).sort((a, b) => sellerUnitCost(a) - sellerUnitCost(b));
    for (const ent of sellers) {
      const take = Math.min(qty - fromEnt, ent.unsold[g] || 0);
      if (take <= 0) continue;
      ent.unsold[g] -= take;
      noteSold(ent, g, take);
      entSale(ent, take * price - take / qty * duty);
      fromEnt += take;
    }
    // L'or n'entre que pour ce qui a réellement un vendeur : le producteur encaisse, le droit de sortie va au Trésor
    const revenue = fromEnt * price;
    flow('exportDuty', fromEnt / Math.max(1e-9, qty) * duty);
    flow('goldIn', revenue);
    extIn('exports', revenue);
    recordSale(g, fromEnt, revenue, 'export', partner);
    qty = fromEnt;
    state.trade.exports[g] = (state.trade.exports[g] || 0) + qty;
    gflow(g, 'export', qty);
  }
}

// ================= Missions commerciales (jalon 9) =================
const freeDiplomats = () => state.diplomats - state.missions.length;
const between = (r, [a, b]) => a + (b - a) * r();
// Une mission part : un envoyé et deux assistants, pour une durée et un coût tirés dans la fourchette de la destination
// mandate : { kind: 'explore' | 'sell' | 'buy', good, monthly, price } — ce que l'envoyé doit obtenir
function launchMission(country, mandate = { kind: 'explore' }) {
  const byGovernor = !hqBuilt('foreign'), who = ministryShown('foreign') ? 'Les Relations extérieures, sans leur bâtiment, n’envoient' : 'Le Gouverneur n’envoie';
  if (byGovernor && mandate.kind !== 'explore') return `${who} que des missions de prospection libre : bâtir le ${PROJECTS.hqForeign.name.toLowerCase()} pour les autres mandats.`;
  if (byGovernor && state.missions.length) return `${who} qu’une mission à la fois : attendre son retour.`;
  if (!byGovernor && freeDiplomats() <= 0) return 'Aucun envoyé libre : recrutez-en un (salaire D permanent) ou attendez un retour.';
  const r = makeRng(state.seed * 7919 + state.nextId);
  const M = MISSIONS[country];
  const months = Math.round(between(r, M.months));
  const cost = Math.round(between(r, M.cost) / 100) * 100;
  const weeks = Math.max(1, Math.round(months * WEEKS_PER_MONTH));
  // L'envoyé est déjà payé par le corps diplomatique : la mission coûte en plus les assistants, le voyage et la représentation
  // (le Gouverneur n'a pas de corps diplomatique : il paie tout)
  const extra = byGovernor ? cost : Math.max(0, cost - months * WAGES.D);
  if (extra > spendable()) return NO_MONEY;
  state.missions.push({ id: state.nextId++, country, startDay: state.day, endDay: state.day + weeks * 7, cost, weekly: extra / weeks, spent: 0, mandate, byGovernor });
  addLog(`Mission commerciale vers ${MARKETS[country].name} (${mandateText(mandate)}) : ${fmt(months)} mois, environ ${fmt(cost)}.`);
  return null;
}
// Chaque semaine : la mission coûte ; à son retour, elle rapporte une à trois offres, véridiques mais choisies
// Patch 2, lot 8 : trois mois avant la fin d'un contrat de vente, d'un fournisseur ou d'un accord, le partenaire envoie une
// délégation (sans frais) : une offre de renouvellement, recalculée (relation, demande du pays, limites de négociation) et
// selon la régularité des livraisons. Elle vaut jusqu'au terme ; sans réponse, l'engagement prend fin sans perte de relation.
const contractMonths = c => clamp(Math.round((c.endDay - contractStart(c)) / 30.44 / 6) * 6 || 12, ...NEGOTIATION.months);
const renewalDue = endDay => endDay > state.day && endDay - state.day <= RENEWAL.monthsBefore * 30.44;
// Régularité d'un fournisseur : part des dernières cargaisons déchargées dans le délai toléré (null sans historique)
const supplierRegularity = s => (s.delayHist || []).length ? s.delayHist.filter(d => d <= RENEWAL.supplierDelayOkDays).length / s.delayHist.length : null;
function renewalDelegations() {
  const R = RENEWAL;
  const send = (o, what) => {
    state.offers.push(o);
    state.reports = [{ day: state.day, country: o.country, text: `délégation venue à Rasi, sans frais : ${what}` }, ...(state.reports || [])].slice(0, 12);
    addLog(`Délégation de ${MARKETS[o.country].name} (sans frais pour Rasi) : ${what}. L’offre attend aux ${ministryShown('foreign') ? 'Relations extérieures' : 'mains du Gouverneur'} jusqu’au terme (${shortDate(o.expiresDay)}).`);
  };
  for (const c of state.contracts) {
    if (c.renewalOffered || !renewalDue(c.endDay)) continue;
    c.renewalOffered = true;
    const reg = c.dueMonths ? (c.okMonths || 0) / c.dueMonths : 1;
    let monthly = c.monthly, price = c.price ?? exportPrice(c.good, c.partner);
    if (reg >= R.goodShare) monthly = c.monthly * (1 + R.moreVolume);
    else if (reg < R.badShare) { monthly = c.monthly * (1 - R.lessVolume); price *= 1 - R.lowerPrice; }
    const o = clampToLimits({ id: state.nextId++, country: c.partner, kind: 'buyer', good: c.good, monthly: Math.max(1, Math.round(monthly)), price, months: contractMonths(c), notice: 0,
      condition: c.exclusive ? 'exclusivité' : null, day: state.day, expiresDay: c.endDay, renewal: true, renewOf: c.id, renewStart: c.endDay, regularity: reg });
    send(o, `renouvellement du contrat de ${GOODS[c.good].name.toLowerCase()} : ${cargo(c.good, o.monthly)} par mois (aujourd’hui ${cargo(c.good, c.monthly)}) à ${fmt(o.price)}, ${fmt(o.months)} mois ; ${fmt(reg * 100)} % des mois bien livrés`);
  }
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    const s = state.suppliers[country][g];
    if (s.renewalOffered || !renewalDue(s.endDay)) continue;
    s.renewalOffered = true;
    const sreg = supplierRegularity(s) ?? 1;
    let monthly = s.monthly || 1;
    if (sreg >= R.goodShare) monthly *= 1 + R.moreVolume;
    else if (sreg < R.badShare) monthly *= 1 - R.lessVolume;
    const o = clampToLimits({ id: state.nextId++, country, kind: 'supplier', good: g, factor: s.factor, monthly: Math.max(1, Math.round(monthly)), months: 24, condition: s.exclusive ? 'exclusivité' : null,
      day: state.day, expiresDay: s.endDay, renewal: true, renewStart: s.endDay, regularity: sreg });
    send(o, `renouvellement de la fourniture de ${GOODS[g].name.toLowerCase()} : ${cargo(g, o.monthly)} par mois (aujourd’hui ${cargo(g, s.monthly || 0)}) à ${fmt(o.factor * 100)} % du prix mondial (aujourd’hui ${fmt(s.factor * 100)} %), ${fmt(o.months)} mois ; ${fmt(sreg * 100)} % des livraisons à l’heure`);
  }
  for (const a of state.agreements || []) {
    if (a.renewalOffered || a.ended || !renewalDue(a.endDay)) continue;
    a.renewalOffered = true;
    const lines = a.lines.map(l => l.side === 'buy'
      ? { ...l, price: Math.min(l.price, partnerLimits({ kind: 'buyer', country: a.country, good: l.good }).maxPrice) }
      : { ...l, factor: Math.max(l.factor, partnerLimits({ kind: 'supplier', country: a.country, good: l.good }).minFactor) });
    const years = a.years || AGREEMENTS.years;
    const o = { id: state.nextId++, country: a.country, kind: 'agreement', lines, years, months: years * 12, customsCut: a.customsCut || 0, estLoss: 0, condition: null,
      day: state.day, expiresDay: a.endDay, renewal: true, renewOf: a.id, renewStart: a.endDay };
    send(o, `renouvellement de l’accord commercial pour ${fmt(years)} ans (${agreementText(o)})`);
  }
}
function progressMissions() {
  renewalDelegations();
  for (const m of state.missions) {
    state.pendingForeign += m.weekly;
    extOut('foreign', m.weekly);
    m.spent += m.weekly;
    if (state.day < m.endDay) continue;
    m.done = true;
    const offers = m.mandate && m.mandate.kind !== 'explore' ? negotiate(m.country, m.mandate) : makeOffers(m.country);
    archive('missions', m, `${fmt(offers.length)} offre${offers.length > 1 ? 's' : ''} rapportée${offers.length > 1 ? 's' : ''}`);
    addLog(`Retour de la mission de ${MARKETS[m.country].name} : ${fmt(offers.length)} offre${offers.length > 1 ? 's' : ''} (${ministryActive('foreign') ? 'Relations extérieures' : 'Gouverneur'}).`);
  }
  state.missions = state.missions.filter(m => !m.done);
  // Offres non retenues : elles expirent
  for (const o of state.offers.filter(o => o.expiresDay <= state.day && !o.pending)) archive('offers', o, 'expirée');
  state.offers = state.offers.filter(o => o.expiresDay > state.day || o.pending);
}
function makeOffers(country) {
  const r = makeRng(state.seed * 104729 + state.nextId);
  const T = MARKETS[country];
  const lines = [...Object.keys(T.buys).map(g => ['buyer', g]), ...Object.keys(T.sells).map(g => ['supplier', g])];
  // Mélange déterministe, puis une à trois lignes selon la relation
  for (let i = lines.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lines[i], lines[j]] = [lines[j], lines[i]]; }
  const rel = state.relations[country] ?? DIPLOMACY.relationStart;
  const n = Math.min(lines.length, 1 + (r() < rel / 100 ? 1 : 0) + (r() < rel / 200 ? 1 : 0));
  const made = [];
  for (const [kind, g] of lines.slice(0, n)) {
    const cond = r() < DIPLOMACY.exclusiveChance ? 'exclusivité' : r() < DIPLOMACY.preferenceChance ? 'préférence' : null;
    const months = Math.round(between(r, DIPLOMACY.offerMonths) / 6) * 6;
    const o = { id: state.nextId++, country, kind, good: g, months, condition: cond, day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7 };
    if (kind === 'buyer') {
      const [vMin, vMax, pMin, pMax] = T.buys[g];
      o.monthly = Math.max(1, Math.round(between(r, [vMin, Math.min(vMax, vMin * 10)]))); // une offre reste à la mesure de Rasi (le débouché est un plafond)
      o.price = exportPrice(g, country) * between(r, [pMin, pMax]) * (cond === 'préférence' ? DIPLOMACY.preferenceBonus : 1);
    } else {
      const [vMin, vMax, pMin, pMax] = T.sells[g];
      o.monthly = Math.max(1, Math.round(between(r, [vMin, Math.min(vMax, vMin * 10)])));
      o.factor = between(r, [pMin, pMax]) / (cond === 'préférence' ? DIPLOMACY.preferenceBonus : 1);
    }
    clampToLimits(o);
    state.offers.push(o);
    made.push(o);
  }
  return made;
}
const mandateText = m => m && m.kind === 'study' ? 'étude de marché' : m && m.kind === 'transit' ? 'accord de transit vers Irin' : m && m.kind === 'agreement' ? 'négocier un accord commercial' : m && m.kind === 'credit' ? `obtenir un crédit de ${fmt(m.amount)}` : !m || m.kind === 'explore' ? 'prospection libre'
  : m.kind === 'sell' ? `vendre ${cargo(m.good, m.monthly)} par mois à ${fmt(m.price)} l’unité`
  : `acheter ${m.monthly ? `${cargo(m.good, m.monthly)} par mois de ` : ''}${GOODS[m.good].name.toLowerCase()} à ${fmt(m.price * 100)} % du prix mondial`;
// Mission avec mandat : le pays répond à notre proposition. Il accepte, fait une contre-offre (volume, prix),
// ou refuse en disant pourquoi ; l'envoyé peut aussi rapporter une autre offre trouvée sur place.
function negotiate(country, M) {
  const r = makeRng(state.seed * 15485863 + state.nextId);
  const T = MARKETS[country], name = T.name;
  const months = Math.round(between(r, DIPLOMACY.offerMonths) / 6) * 6;
  const base = { id: 0, country, months, condition: null, day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7 };
  const made = [];
  let report;
  if (M.kind === 'study') {
    const f = marketStudy(country);
    report = `dossier de marché : ${fmt(f.buys.length)} bien${f.buys.length > 1 ? 's' : ''} achetés, part de Rasi ${fmt(f.share * 100)} % (base ${fmt(f.base * 100)} %). À consulter aux Relations extérieures.`;
  } else if (M.kind === 'transit') {
    if (!TRANSIT.via.includes(country)) report = `${name} n’est pas un pays de passage vers Irin.`;
    else {
      const L = partnerLimits({ kind: 'transit', country });
      const years = Math.round(between(r, TRANSIT.years));
      const o = { ...base, id: state.nextId++, kind: 'transit', fee: Math.min(TRANSIT.feeRange[1], L.minFee + 0.02), years, months: years * 12, cap: null };
      state.offers.push(o); made.push(o);
      report = `${name} propose un accord de transit vers Irin : droit de ${fmt(o.fee * 100)} % de la valeur, ${fmt(years)} ans (route : ${fmt(ROUTES[country].weeks + TRANSIT.colWeeks)} semaines${country === 'aarin' ? ', plus courte mais fermée par la guerre certains mois' : ', plus longue mais stable'}).`;
    }
  } else if (M.kind === 'agreement') {
    const o = agreementOffer(country, r);
    if (o) made.push(o);
    report = o ? `${name} propose un accord commercial sur ${o.lines.map(l => GOODS[l.good].name.toLowerCase()).join(', ')}${o.customsCut ? ', avec baisse réciproque des droits de douane' : ''}.` : `${name} ne veut pas d’accord pour l’instant.`;
  } else if (M.kind === 'credit') {
    const offers = loanOffers(country, M.amount, r);
    made.push(...offers);
    report = offers.length ? `${name} propose ${fmt(offers.length)} prêt${offers.length > 1 ? 's' : ''} : ${offers.map(o => `${fmt(o.amount)} sur ${fmt(o.years)} ans`).join(', ')}.` : `${name} ne prêtera pas pour l’instant${LENDERS[country] ? '' : ' : ce pays ne prête pas'}.`;
  } else if (M.kind === 'sell') {
    const line = T.buys[M.good];
    if (!line) report = `${name} n’achète pas ${ofGood(M.good)} : aucune offre sur ce bien.`;
    else {
      const L = partnerLimits({ kind: 'buyer', country, good: M.good });
      const top = L.maxPrice; // le prix le plus haut que ce pays paierait (relation comprise)
      const vol = Math.max(1, Math.min(M.monthly, Math.floor(L.maxVol)));
      const price = Math.min(M.price, top);
      const o = { ...base, id: state.nextId++, kind: 'buyer', good: M.good, monthly: vol, price, counter: price < M.price - 0.5 || vol < M.monthly };
      state.offers.push(o); made.push(o);
      report = o.counter
        ? `${name} fait une contre-offre : ${cargo(M.good, vol)} par mois à ${fmt(price)} (demandé : ${cargo(M.good, M.monthly)} à ${fmt(M.price)}).`
        : `${name} accepte : ${cargo(M.good, vol)} par mois à ${fmt(price)}.`;
    }
  } else {
    const line = T.sells[M.good];
    if (!line) report = `${name} ne vend pas ${ofGood(M.good)}.`;
    else {
      const L = partnerLimits({ kind: 'supplier', country, good: M.good }); // le prix le plus bas et le volume le plus haut qu'il accepterait (relation comprise)
      const factor = Math.max(M.price, L.minFactor);
      const vol = Math.max(1, Math.min(M.monthly || L.maxVol, Math.floor(L.maxVol)));
      const o = { ...base, id: state.nextId++, kind: 'supplier', good: M.good, factor, monthly: vol, counter: factor > M.price + 0.005 || vol < (M.monthly || vol) };
      state.offers.push(o); made.push(o);
      report = o.counter
        ? `${name} fait une contre-offre : ${cargo(M.good, vol)} par mois à ${fmt(factor * 100)} % du prix mondial (demandé : ${M.monthly ? `${cargo(M.good, M.monthly)} à ` : ''}${fmt(M.price * 100)} %).`
        : `${name} accepte de vendre ${cargo(M.good, vol)} par mois à ${fmt(factor * 100)} % du prix mondial.`;
    }
  }
  // Sur place, l'envoyé repère parfois une autre affaire (plus souvent si la relation est bonne)
  const rel = state.relations[country] ?? DIPLOMACY.relationStart;
  if (r() < rel / 100) {
    const extra = makeOffers(country);
    const keep = extra.find(o => o.good !== M.good);
    state.offers = state.offers.filter(o => !extra.includes(o) || o === keep);
    if (keep) made.push(keep);
  }
  state.reports = [{ day: state.day, country, text: report }, ...(state.reports || [])].slice(0, 12);
  addLog(`Mission de ${name} : ${report}`);
  return made;
}

// Une offre d'accord commercial : deux à quatre produits de la table du pays, 5 ans, plafonds ou non, clause douanière facultative
function agreementOffer(country, r) {
  const T = MARKETS[country];
  const rel = state.relations[country] ?? DIPLOMACY.relationStart;
  if (r() > 0.3 + rel / 100) return null;
  const pool = [...Object.keys(T.buys).map(g => ['buy', g]), ...Object.keys(T.sells).map(g => ['sell', g])];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const n = Math.min(pool.length, Math.round(between(r, AGREEMENTS.lines)));
  const lines = pool.slice(0, n).map(([side, g]) => side === 'buy'
    ? { side, good: g, monthly: r() < AGREEMENTS.capChance ? Math.round(between(r, T.buys[g].slice(0, 2))) : null, price: exportPrice(g, country) * between(r, T.buys[g].slice(2)) }
    : { side, good: g, monthly: r() < AGREEMENTS.capChance ? Math.round(between(r, T.sells[g].slice(0, 2))) : null, factor: between(r, T.sells[g].slice(2)) });
  const customsCut = r() < AGREEMENTS.cutChance ? AGREEMENTS.cut : 0;
  // Effet estimé sur la douane : ce qui s'importe aujourd'hui de ces produits, à la douane réduite
  const hist = state.goodsHist || [];
  const imp = g => hist.length ? hist.reduce((t, w) => t + ((w[g] || {}).importState || 0) + ((w[g] || {}).importPrivate || 0), 0) / hist.length * WEEKS_PER_MONTH : 0;
  const estLoss = customsCut ? lines.filter(l => l.side === 'sell').reduce((t, l) => t + imp(l.good) * GOODS[l.good].importPrice * customsGood(l.good) * customsCut, 0) : 0;
  const o = { id: state.nextId++, country, kind: 'agreement', lines, years: AGREEMENTS.years, months: AGREEMENTS.years * 12, customsCut, estLoss, condition: null,
    day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7 };
  state.offers.push(o);
  return o;
}
const agreementText = o => o.lines.map(l => l.side === 'buy'
  ? `${MARKETS[o.country].name} achète ${GOODS[l.good].name.toLowerCase()} à ${fmt(l.price)}${l.monthly ? ` (au plus ${cargo(l.good, l.monthly)} / mois)` : ' (sans plafond)'}`
  : `vend ${GOODS[l.good].name.toLowerCase()} à ${fmt(l.factor * 100)} % du prix mondial${l.monthly ? ` (au plus ${cargo(l.good, l.monthly)} / mois)` : ''}`).join(' ; ')
  + (o.customsCut ? ` ; droits de douane réduits de ${fmt(o.customsCut * 100)} % sur ces produits (≈ −${fmt(o.estLoss)} par mois de douane)` : '');
// Offres de prêt d'un pays : 0 à 2, selon la relation ; mensualité fixe ; garantie sur la douane ou sur un contrat d'exportation
function loanOffers(country, asked, r) {
  const L = LENDERS[country];
  if (!L) return [];
  const rel = state.relations[country] ?? DIPLOMACY.relationStart;
  const n = (r() < rel / 80 ? 1 : 0) + (r() < rel / 160 ? 1 : 0);
  const out = [];
  for (let i = 0; i < n; i++) {
    const amount = Math.round(Math.min(asked || L.max, L.max * between(r, [0.5, 1])) / 500) * 500;
    const years = Math.round(between(r, L.years));
    const rate = L.rate * between(r, [0.9, 1.2]) * (1.3 - rel / 200);
    const months = years * 12, i_ = rate / 12;
    const monthly = amount * i_ / (1 - Math.pow(1 + i_, -months));
    // Garantie : la douane, ou un contrat d'exportation à prix réduit sur un bien que ce pays achète
    const buys = Object.keys(MARKETS[country].buys);
    const g = buys[Math.floor(r() * buys.length)];
    const guarantee = r() < 0.5 || !g
      ? { kind: 'customs', share: between(r, LOANS.customsShare) }
      : { kind: 'export', good: g, monthly: Math.max(1, Math.round(MARKETS[country].buys[g][0])), price: exportPrice(g, country) * LOANS.exportDiscount };
    const o = { id: state.nextId++, country, kind: 'loan', amount, years, rate, monthly, guarantee, day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7, months: years * 12, condition: null };
    state.offers.push(o);
    out.push(o);
  }
  return out;
}
const guaranteeText = g => g.kind === 'customs' ? `${fmt(g.share * 100)} % des droits de douane affectés au prêteur en cas de retard`
  : g.kind === 'inKind' ? `remboursé en nature : ${GOODS[g.good].name.toLowerCase()} compté ${fmt(g.price)} l’unité (le reste en monnaie)`
  : `contrat d’exportation de ${cargo(g.good, g.monthly)} par mois à ${fmt(g.price)} (prix réduit), saisi en cas de retard`;
// Accepter un prêt : l'argent entre au Trésor ; la mensualité est une charge courante
function acceptLoan(o) {
  const name = MARKETS[o.country].name;
  const loan = { id: state.nextId++, lender: o.country, amount: o.amount, principal: o.amount, rate: o.rate, monthly: o.monthly, monthsLeft: o.years * 12,
    guarantee: o.guarantee, arrears: 0, late: 0, stage: 0, day: state.day, defaulted: false, paid: 0,
    inKind: o.guarantee.kind === 'inKind' ? { good: o.guarantee.good, price: o.guarantee.price } : null };
  state.loans = state.loans || [];
  state.loans.push(loan);
  state.treasury += o.amount;
  state.wk.loanIn = (state.wk.loanIn || 0) + o.amount;
  extIn('loans', o.amount);
  if (o.guarantee.kind === 'export') {
    const startDay = state.day + Math.round(DIPLOMACY.noticeMonths * 30.44);
    state.contracts.push({ id: state.nextId++, partner: o.country, good: o.guarantee.good, monthly: o.guarantee.monthly, price: o.guarantee.price, since: state.day, startDay,
      endDay: startDay + Math.round(o.years * 365.25), exclusive: false, total: 0, lastQty: 0, monthDelivered: 0, guaranteeLoan: loan.id });
  }
  addLog(`Prêt de ${name} : ${fmt(o.amount)} sur ${fmt(o.years)} ans à ${fmt(o.rate * 100)} %, mensualité ${fmt(o.monthly)}. Garantie : ${guaranteeText(o.guarantee)}.`);
}
const activeLoans = () => (state.loans || []).filter(l => !l.defaulted && l.monthsLeft > 0);
const loanDueMonth = () => activeLoans().reduce((t, l) => t + l.monthly, 0);
// Chaque mois : la mensualité se paie si on peut (trésorerie, ou crédit de trésorerie : c'est une charge courante) ;
// sinon les arriérés s'accumulent, avec des étapes lentes : notification, pénalité, garantie activée, défaut.
function loansMonth() {
  for (const l of activeLoans()) {
    const name = MARKETS[l.lender].name;
    let due = l.monthly + l.arrears;
    let interest = l.principal * l.rate / 12;
    // Contrat mixte : la mensualité se paie d'abord en nature (les producteurs livrent, l'État leur paie le bien),
    // le reste en monnaie
    if (l.inKind) {
      const v = deliverInKind(l, due);
      if (v > 0) {
        const vi = Math.min(v, interest);
        extOut('loanInterest', vi); extOut('loanPaid', v - vi);
        interest -= vi; due -= v;
        l.paidKind = (l.paidKind || 0) + v;
        l.lastKind = v;
      } else l.lastKind = 0;
    }
    if (due <= spendable()) {
      flow('loanPaid', due);
      extOut('loanInterest', Math.min(due, Math.max(0, interest)));
      extOut('loanPaid', due - Math.min(due, Math.max(0, interest)));
      interest = l.principal * l.rate / 12;
      l.principal = Math.max(0, l.principal - (l.monthly - interest));
      l.paid += due;
      l.arrears = 0;
      if (l.late) addLog(`Les arriérés envers ${name} sont réglés.`);
      l.late = 0; l.stage = 0;
      l.monthsLeft -= 1;
      if (l.monthsLeft <= 0) addLog(`Le prêt de ${name} est entièrement remboursé.`);
      continue;
    }
    l.arrears += l.monthly;
    l.late += 1;
    for (const st of [LOANS.lateNotice, LOANS.latePenalty, LOANS.lateGuarantee, LOANS.lateDefault]) {
      if (l.late !== st) continue;
      changeRelation(l.lender, LOANS.relation[st]);
      if (st === LOANS.lateNotice) addLog(`${name} signale une mensualité impayée (${fmt(l.arrears)} d’arriérés).`);
      if (st === LOANS.latePenalty) { const p = l.arrears * LOANS.penaltyShare; l.arrears += p; addLog(`Trois mois de retard envers ${name} : pénalité de ${fmt(p)} ajoutée aux arriérés.`); }
      if (st === LOANS.lateGuarantee) { l.stage = 9; addLog(`Neuf mois de retard : ${name} active sa garantie (${guaranteeText(l.guarantee)}).`); }
      if (st === LOANS.lateDefault) { l.defaulted = true; addLog(`Dix-huit mois de retard : défaut de paiement envers ${name}. La relation est gravement atteinte.`); }
    }
  }
}

// Livraison en nature d'une mensualité : le bien des producteurs (au plus la valeur due) part au prêteur ; l'État paie les
// producteurs au prix convenu (dépense intérieure), la dette baisse d'autant. Renvoie la valeur livrée.
function deliverInKind(l, maxValue) {
  const g = l.inKind.good, price = l.inKind.price;
  let want = Math.min(maxValue / price, exportableStock(g));
  let value = 0, sent = 0;
  for (const w of byDistanceFrom(portDepot(), warehouses())) {
    if (want <= 1e-9) break;
    const k = Math.min(want, Math.max(0, w.stock[g] || 0));
    if (k <= 1e-9) continue;
    w.stock[g] -= k; want -= k; sent += k;
  }
  let left = sent;
  for (const e of exportSellers(g).sort((a, b) => sellerUnitCost(a) - sellerUnitCost(b))) {
    const k = Math.min(left, Math.max(0, e.unsold[g] || 0));
    if (k <= 0) continue;
    e.unsold[g] -= k; noteSold(e, g, k); entSale(e, k * price); left -= k; value += k * price;
  }
  if (value <= 0) return 0;
  flow('stateBuys', value);
  extIn('exports', value);
  recordSale(g, value / price, value, 'export', l.lender);
  state.trade.exports[g] = (state.trade.exports[g] || 0) + value / price;
  gflow(g, 'export', value / price);
  return value;
}

// Missions étrangères spontanées : des pays viennent proposer un prêt, un achat ou une vente, selon la relation,
// ce que Rasi a découvert ou produit, et ses infrastructures (port, poste frontière). Elles arrivent comme dossiers.
function foreignVisits() {
  // Sans le bureau des relations extérieures, le Gouverneur reçoit les missions, deux fois moins souvent
  const hosted = !hqBuilt('foreign') ? MINISTRY_HQ.limitedEfficiency : 1;
  const r = makeRng(state.seed * 31 + state.week * 7919);
  const countries = Object.keys(MARKETS);
  const discoveries = state.cells.filter(c => c.found).length + state.facilities.length;
  for (const c of countries) {
    const land = ROUTES[c].mode === 'land';
    const infra = land ? (borderDepot() ? 1.5 : 0.2) : (allPorts().some(P => P.built) ? 1.5 : 0.6);
    const rel = state.relations[c] ?? DIPLOMACY.relationStart;
    const chance = VISITS.perYear / WEEKS_PER_YEAR / countries.length * infra * (rel / 50) * (1 + Math.min(1, discoveries / 10)) * hosted;
    if (r() >= chance || state.dossiers.some(d => d.type === 'visit' && d.data.country === c)) continue;
    // Une proposition qui existe : un prêt, l'achat d'un bien que Rasi produit, ou la vente d'un bien
    const T = MARKETS[c], options = [];
    if (LENDERS[c]) options.push('loan');
    const buys = Object.keys(T.buys).filter(g => localOutput(g) > 0 || nationalStock(g) > 1);
    if (buys.length) options.push('buyer');
    if (Object.keys(T.sells).length) options.push('supplier');
    const kind = options[Math.floor(r() * options.length)];
    if (!kind) continue;
    const months = Math.round(between(r, DIPLOMACY.offerMonths) / 6) * 6;
    let o;
    if (kind === 'loan') {
      let first = true;
      const offers = loanOffers(c, 0, () => (first ? (first = false, 0) : r())); // au moins une offre ; on garde la première
      o = offers[0];
      state.offers = state.offers.filter(x => !offers.includes(x));
    } else if (kind === 'buyer') {
      const g = buys[Math.floor(r() * buys.length)], [vMin, vMax, pMin, pMax] = T.buys[g];
      o = { id: state.nextId++, country: c, kind, good: g, months, condition: null, monthly: Math.max(1, Math.round(between(r, [vMin, vMax]))), price: exportPrice(g, c) * between(r, [pMin, pMax]) };
    } else {
      const gs = Object.keys(T.sells), g = gs[Math.floor(r() * gs.length)], [vMin, vMax, pMin, pMax] = T.sells[g];
      o = { id: state.nextId++, country: c, kind, good: g, months, condition: null, monthly: Math.max(1, Math.round(between(r, [vMin, vMax]))), factor: between(r, [pMin, pMax]) };
    }
    if (!o) continue;
    o.day = state.day;
    o.expiresDay = state.day + DIPLOMACY.offerValidWeeks * 7;
    const detail = o.kind === 'loan' ? `Garantie : ${guaranteeText(o.guarantee)}.`
      : o.kind === 'buyer' ? `Préavis de ${fmt(DIPLOMACY.noticeMonths)} mois avant la première livraison exigée ; ${needsText(o.good, o.monthly)}.`
      : `Prix rendu à Rasi : ${fmt((GOODS[o.good].importPrice * o.factor + ROUTES[c].freightPerTon * GOODS[o.good].tons) * (1 + customsGood(o.good)))}, contre ${fmt(marketPrice(o.good))} aujourd’hui.`;
    state.dossiers.push({ id: state.nextId++, type: 'visit', ministry: 'foreign', day: state.day, until: 0,
      title: `Une mission de ${T.name} à Rasi`, text: `Une délégation de ${T.name} (${T.role}) est arrivée avec une proposition.`,
      effect: `${offerText(o)} pendant ${fmt(o.months)} mois. ${detail}`, cost: 0, delay: 'immédiat',
      refusal: 'La délégation repart ; la relation baisse un peu.', acceptLabel: o.kind === 'loan' ? 'Emprunter' : 'Signer', noPenalty: true, groups: {}, data: { country: c, offer: o } });
    addLog(`Une mission de ${T.name} arrive à Rasi avec une proposition (Relations extérieures).`);
  }
}

// Coût de revient local d'une unité (entreprise publique) : salaires, intrants, transport, usure, sur ses ventes ou sa production
function localUnitCost(g) {
  const t = Object.keys(FACILITIES).find(k => FACILITIES[k].output === g);
  const e = t && state.enterprises[t];
  if (!e || e.cum.output < 1) return null;
  return (e.cum.wages + e.cum.inputs + e.cum.transport + e.cum.wear) / e.cum.output;
}
// Accepter une offre : un contrat de vente (expéditions régulières) ou un fournisseur
// Sous un accord, on signe un contrat de vente directement, sans mission
function contractUnderAgreement(agreementId, g) {
  const a = activeAgreements().find(x => x.id === agreementId);
  const l = a && a.lines.find(x => x.good === g && x.side === 'buy');
  if (!l) return 'Ce produit n’est pas couvert par un accord en vigueur.';
  if (state.contracts.some(c => c.partner === a.country && c.good === g)) return 'Un contrat est déjà signé pour ce produit.';
  const monthly = l.monthly || Math.max(1, Math.round(MARKETS[a.country].buys[g] ? MARKETS[a.country].buys[g][1] : localOutput(g) * WEEKS_PER_MONTH));
  const months = Math.max(6, Math.round((a.endDay - state.day) / 30.44));
  const o = { id: state.nextId++, country: a.country, kind: 'buyer', good: g, monthly, price: l.price, months, condition: null, day: state.day, expiresDay: state.day + 7 };
  state.offers.push(o);
  return acceptOffer(o.id);
}
// Pourquoi rien ne part pour un contrat : marchandise en route, excédent non pris en charge, ou pas d'excédent du tout
function contractShortReason(c, from, held) {
  const g = c.good, where = from.name;
  const moving = state.transports.filter(o => o.to === from.id && o.good === g && o.qty > 0.01);
  const enRoute = moving.reduce((t, o) => t + o.qty, 0);
  if (enRoute > 0.5) {
    const blocked = moving.find(o => o.blocked);
    return `${cargo(g, enRoute)} en route vers ${where}` + (blocked ? ` ; bloqué : ${blocked.blocked}` : ', livrés dès l’arrivée des charrettes');
  }
  const free = state.depots.filter(d => !d.mobile && d.id !== from.id).reduce((t, d) => t + Math.max(0, (d.stock[g] || 0) - (held[d.id + ':' + g] || 0) - promisedFrom(d, g)), 0);
  if (free > 0.5) return `${cargo(g, free)} d’excédent dans les entrepôts, pas encore acheminés vers ${where} (charrettes occupées ?)`;
  const left = Math.max(0, requiredVolume(c) - (c.monthDelivered || 0));
  const prod = localOutput(g) * WEEKS_PER_MONTH;
  return `pas d’excédent : le pays produit ${cargo(g, prod)} par mois, et les chantiers, camps et ateliers passent avant ; il manque ${cargo(g, left)} ce mois`;
}
// Provenance du mois pour un bien exporté : « Entrepôt A 80 t, Carrière 40 t »
const feedText = g => Object.entries((state.exportFeed || {})[g] || {}).filter(([, q]) => q >= 0.5)
  .map(([id, q]) => `${(depotById(Number(id)) || { name: 'dépôt fermé' }).name} ${cargo(g, q)}`).join(', ');
// Volume exigé d'un contrat à une date : rien pendant le préavis, la moitié le premier trimestre, tout ensuite
const contractStart = c => c.startDay ?? c.since ?? 0;
function requiredVolume(c, day = state.day) {
  const months = (day - contractStart(c)) / 30.44;
  if (months < 0) return 0;
  return months < DIPLOMACY.rampMonths && !c.renewal ? c.monthly * DIPLOMACY.rampShare : c.monthly; // un renouvellement continue au plein volume
}
// Ce qu'il faut pour honorer un contrat : production du pays, part couverte, ouvriers nécessaires
function contractNeeds(g, monthly) {
  const prod = localOutput(g) * WEEKS_PER_MONTH;
  const t = Object.keys(FACILITIES).find(k => FACILITIES[k].output === g);
  let perWorker = 0;
  if (t) { const def = FACILITIES[t]; perWorker = isWorkshop(def) ? def.crewOutputMonth / Object.values(def.crew).reduce((a, b) => a + b, 0) : def.perWorkerMonth; }
  return { prod, cover: monthly > 0 ? prod / monthly : 1, workers: perWorker ? Math.ceil(monthly / perWorker) : null, site: t ? FACILITIES[t].name.toLowerCase() : null };
}
const needsText = (g, monthly) => {
  const n = contractNeeds(g, monthly);
  return `production actuelle ${cargo(g, n.prod)} / mois, soit ${fmt(Math.min(9.99, n.cover) * 100)} % du contrat`
    + (n.workers ? ` ; il faut environ ${fmtP(n.workers)} ouvriers (${n.site})` : ' ; rien ne le produit ici');
};
function acceptOffer(id) {
  const o = state.offers.find(x => x.id === id);
  if (!o) return null;
  archive('offers', o, 'retenue');
  if (o.kind === 'transit') {
    if (!borderDepot()) { state.archive.offers.shift(); return 'Il faut d’abord un poste frontière ouvert (avant-poste nord).'; }
    if (activeTransit()) archive('transit', state.transit, 'remplacé');
    state.transit = { via: o.country, fee: o.fee, startDay: state.day, endDay: state.day + Math.round(o.years * 365.25), years: o.years, cap: o.cap || null };
    refreshTransitRoute(); refreshMarkets();
    addLog(`Accord de transit avec ${MARKETS[o.country].name} pour ${fmt(o.years)} ans (droit de ${fmt(o.fee * 100)} %) : Irin est joignable par la terre, en ${fmt(ROUTES.irin.weeks)} semaines.`);
    state.offers = state.offers.filter(x => x !== o);
    return null;
  }
  if (o.kind === 'loan') { acceptLoan(o); state.offers = state.offers.filter(x => x !== o); return null; }
  if (o.kind === 'agreement' && o.renewal) {
    const a = (state.agreements || []).find(x => x.id === o.renewOf);
    const start = Math.max(o.renewStart, state.day);
    if (a && a.endDay > state.day) { a.lines = o.lines; a.customsCut = o.customsCut; a.years = o.years; a.endDay = start + Math.round(o.years * 365.25); a.renewalOffered = false; a.ended = false; }
    else { state.agreements = state.agreements || []; state.agreements.push({ id: state.nextId++, country: o.country, lines: o.lines, customsCut: o.customsCut, startDay: start, endDay: start + Math.round(o.years * 365.25), years: o.years }); }
    addLog(`Accord commercial avec ${MARKETS[o.country].name} renouvelé pour ${fmt(o.years)} ans, jusqu’au ${shortDate(start + Math.round(o.years * 365.25))} : ${agreementText(o)}.`);
    state.offers = state.offers.filter(x => x !== o);
    return null;
  }
  if (o.kind === 'agreement') {
    state.agreements = state.agreements || [];
    state.agreements.push({ id: state.nextId++, country: o.country, lines: o.lines, customsCut: o.customsCut, startDay: state.day, endDay: state.day + Math.round(o.years * 365.25), years: o.years });
    addLog(`Accord commercial avec ${MARKETS[o.country].name} pour ${fmt(o.years)} ans : ${agreementText(o)}. Les produits couverts s’échangent désormais sans mission (Commerce).`);
    state.offers = state.offers.filter(x => x !== o);
    return null;
  }
  const name = MARKETS[o.country].name;
  const endDay = state.day + Math.round(o.months * 30.44);
  if (o.kind === 'buyer') {
    // L'exclusivité réserve le bien à un pays : elle ne bloque que les contrats avec les autres pays, jamais un second contrat avec le même
    const excl = state.contracts.find(c => c.id !== o.renewOf && c.good === o.good && c.partner !== o.country && (c.exclusive || o.condition === 'exclusivité'));
    if (excl) return excl.exclusive
      ? `Impossible : ${GOODS[o.good].name.toLowerCase()} est vendu en exclusivité à ${MARKETS[excl.partner].name} jusqu’au ${shortDate(excl.endDay)}.`
      : `Impossible : cette offre exige l’exclusivité, mais ${GOODS[o.good].name.toLowerCase()} est déjà vendu à ${MARKETS[excl.partner].name} jusqu’au ${shortDate(excl.endDay)}.`;
    if (o.renewal) { // il prend la suite du contrat en cours, au terme, au plein volume
      const startDay = Math.max(o.renewStart, state.day);
      state.contracts.push({ id: state.nextId++, partner: o.country, good: o.good, monthly: o.monthly, price: o.price, since: state.day, startDay, endDay: startDay + Math.round(o.months * 30.44),
        exclusive: o.condition === 'exclusivité', total: 0, lastQty: 0, monthDelivered: 0, guaranteeLoan: null, renewal: true });
      addLog(`Contrat renouvelé avec ${name} : ${cargo(o.good, o.monthly)} par mois à ${fmt(o.price)} l’unité, pendant ${fmt(o.months)} mois, à partir du ${shortDate(startDay)} (sans préavis ni montée en charge).`);
      state.offers = state.offers.filter(x => x !== o);
      return null;
    }
    const startDay = state.day + Math.round((o.notice ?? DIPLOMACY.noticeMonths) * 30.44);
    state.contracts.push({ id: state.nextId++, partner: o.country, good: o.good, monthly: o.monthly, price: o.price, since: state.day, startDay, endDay: endDay + (startDay - state.day),
      exclusive: o.condition === 'exclusivité', total: 0, lastQty: 0, monthDelivered: 0, guaranteeLoan: o.guaranteeLoan || null });
    addLog(`Contrat signé avec ${name} : ${cargo(o.good, o.monthly)} par mois pendant ${fmt(o.months)} mois, à ${fmt(o.price)} l’unité départ Rasi. Première livraison exigée le ${shortDate(startDay)} (${fmt(DIPLOMACY.rampShare * 100)} % du volume le premier trimestre). ${needsText(o.good, o.monthly)}.`);
  } else {
    state.suppliers[o.country] = state.suppliers[o.country] || {};
    const old = state.suppliers[o.country][o.good];
    state.suppliers[o.country][o.good] = { factor: o.factor, monthly: Math.max(1, Math.round(o.monthly || 1)),
      endDay: o.renewal ? Math.max(o.renewStart, state.day) + Math.round(o.months * 30.44) : endDay, exclusive: o.condition === 'exclusivité',
      delayHist: o.renewal && old ? old.delayHist || [] : [] };
    addLog(`Fournisseur trouvé à ${name} : ${cargo(o.good, o.monthly)} par mois de ${GOODS[o.good].name.toLowerCase()} à ${fmt(o.factor * 100)} % du prix mondial, pendant ${fmt(o.months)} mois.`);
  }
  if (o.condition === 'préférence') changeRelation(o.country, 3);
  state.offers = state.offers.filter(x => x !== o);
  return null;
}
// ---------- Santé (phase 6) ----------
// Productivité d'un lieu : la famine (tout le pays) et une fièvre en cours (le lieu)
const healthFactorAt = c => (state.famineFactor ?? 1) * (c && c.fever && c.fever > state.day ? HEALTH.feverProductivity : 1);
// Retirer des habitants : des groupes (actifs et personnes à charge au prorata), et des cases (le lieu d'abord, puis la capitale)
function removeFromGroups(n, keys = ['founders', 'contract', 'migrants']) {
  const pops = keys.map(k => [k, groupPop(state.groups[k])]).filter(([, p]) => p > 0);
  const tot = pops.reduce((t, [, p]) => t + p, 0);
  let done = 0;
  for (const [k, p] of pops) {
    let m = Math.min(p, Math.round(n * p / Math.max(1, tot)));
    const g = state.groups[k];
    const act = groupActives(g);
    let fromAct = Math.round(m * act / Math.max(1, p));
    g.dependents = Math.max(0, g.dependents - (m - fromAct));
    for (const q of ['N', 'Q', 'T', 'D']) { const k2 = Math.min(fromAct, g.actives[q] || 0); g.actives[q] -= k2; fromAct -= k2; }
    done += m;
  }
  return done;
}
function removePeopleAt(c, n) {
  const k = Math.min(n, c ? c.pop : 0);
  if (c) c.pop -= k;
  if (n - k > 0) removePeople(n - k);
}
const healthCoverage = () => { let p = 0, h = 0; for (const c of state.cells) if (c.pop > 0) { p += c.pop; h += c.pop * (c.health || 0); } return p ? h / p : 0; };
// Lieux exposés aux fièvres : les camps en service et les hameaux
const feverPlaces = () => {
  const out = new Map();
  for (const p of state.projects) if (p.camp && p.camp.status === 'active' && p.camp.occupants > 0) out.set(idx(p.x, p.y), { c: cellAt(p.x, p.y), n: p.camp.occupants, kind: 'camp' });
  for (const c of state.cells) if (c.hamlet && c.pop > 0 && !out.has(idx(c.x, c.y))) out.set(idx(c.x, c.y), { c, n: c.pop, kind: 'hameau' });
  return [...out.values()];
};
function healthMonth() {
  const H = HEALTH;
  state.deaths = state.deaths || { famine: 0, fever: 0, left: 0 };
  // Savon des dispensaires : acheté aux producteurs par la Santé ; sans lui, leurs soins comptent à moitié
  const disp = state.offices.filter(o => o.type === 'dispensary');
  if (disp.length) {
    const need = disp.length * H.dispensarySoapKgMonth / 1000;
    let got = 0;
    for (const w of byDistanceFrom(portDepot(), warehouses())) {
      const k = Math.min(need - got, Math.max(0, freeStock(w, 'soap')));
      if (k <= 1e-9) continue;
      w.stock.soap -= k; got += k;
      flow('stateBuys', buyGoods('soap', k, w));
      if (got >= need - 1e-9) break;
    }
    gflow('soap', 'state', got);
    state.dispensarySoap = got >= need * 0.5 ? 1 : 0;
  }
  // Famine : sous 80 % de couverture alimentaire
  const cov = state.hh ? state.hh.coverage : 1;
  const sev = cov < H.famineBelow ? (H.famineBelow - cov) / H.famineBelow : 0;
  state.famineFactor = 1 - (1 - H.famineProductivity) * sev;
  if (sev > 0) {
    const pop = totalPopulation();
    const dead = Math.round(pop * H.famineDeathMonth * sev);
    if (dead > 0) { const n = removeFromGroups(dead); removePeople(n); state.deaths.famine += n; }
    const mobile = ['contract', 'migrants'];
    const leave = Math.round(mobile.reduce((t, k) => t + groupPop(state.groups[k]), 0) * H.famineLeaveMonth * sev);
    if (leave > 0) { const n = removeFromGroups(leave, mobile); removePeople(n); state.deaths.left += n; }
    addLog(`Famine : les vivres ne couvrent que ${fmt(cov * 100)} % des besoins. Productivité à ${fmt(state.famineFactor * 100)} %, ${fmtP(dead)} morts et ${fmtP(leave)} départs ce mois.`);
  }
  // Fièvres dans les camps et les hameaux : risque réduit par les dispensaires et le savon
  for (const x of feverPlaces()) {
    if (x.c.fever && x.c.fever > state.day) continue;
    const risk = H.feverRiskMonth * (1 - H.healthCut * (x.c.health || 0)) * (1 - H.soapCut * (state.soapCoverage || 0));
    if (cellHash(state.seed, x.c.x, x.c.y, 300 + state.week) >= risk) continue;
    x.c.fever = state.day + H.feverWeeks * 7;
    const dead = Math.max(1, Math.round(x.n * H.feverDeaths));
    const n = removeFromGroups(dead);
    removePeopleAt(x.c, n);
    state.deaths.fever += n;
    addLog(`Fièvre dans le ${x.kind} de ${cellName(x.c)} : ${fmtP(n)} mort${n > 1 ? 's' : ''}, travail ralenti pendant ${fmt(H.feverWeeks)} semaines. Un dispensaire à portée et du savon réduisent le risque.`);
  }
}
// Santé (ministère) : couverture, famine, fièvres, savon
function healthSummary() {
  const disp = state.offices.filter(o => o.type === 'dispensary'), D = state.deaths || {};
  let html = kpis([
    ['Dispensaires', fmt(disp.length)],
    ['Population soignée', fmt(healthCoverage() * 100) + ' %'],
    ['Couverture alimentaire', fmt((state.hh ? state.hh.coverage : 1) * 100) + ' %', state.hh && state.hh.coverage < HEALTH.famineBelow ? 'neg' : ''],
    ['Savon des ménages', fmt((state.soapCoverage || 0) * 100) + ' %'],
  ]);
  const fev = state.cells.filter(c => c.fever && c.fever > state.day);
  html += '<h3>Santé publique</h3><table>';
  html += row('Famine', (state.famineFactor ?? 1) < 1 ? `<span class="warn">productivité à ${fmt(state.famineFactor * 100)} %</span>` : 'non');
  html += row('Fièvres en cours', fev.length ? `<span class="warn">${fev.map(c => cellName(c)).join(', ')}</span>` : 'aucune');
  html += row('Morts de faim (depuis 1860)', fmt(D.famine || 0));
  html += row('Morts de fièvre (depuis 1860)', fmt(D.fever || 0));
  html += row('Départs dus à la famine', fmt(D.left || 0));
  html += row('Savon des dispensaires', disp.length ? (state.dispensarySoap ? 'fourni' : '<span class="warn">manque : soins à moitié</span>') : '—');
  html += '</table>';
  const places = feverPlaces();
  if (places.length) html += '<table class="grid"><tr><th>Lieu exposé</th><th>Habitants</th><th>Soins</th><th>Risque de fièvre / mois</th></tr>'
    + places.map(x => `<tr><td>${x.kind} ${cellName(x.c)}</td><td>${fmt(x.n)}</td><td>${fmt((x.c.health || 0) * 100)} %</td><td>${fmt(HEALTH.feverRiskMonth * (1 - HEALTH.healthCut * (x.c.health || 0)) * (1 - HEALTH.soapCut * (state.soapCoverage || 0)) * 100)} %</td></tr>`).join('') + '</table>';
  return html + note(`Un dispensaire soigne à plein jusqu’à ${fmt(HEALTH.fullKm)} km, plus du tout au-delà de ${fmt(HEALTH.zeroKm)} km. Sous ${fmt(HEALTH.famineBelow * 100)} % de couverture alimentaire : famine (productivité en baisse, morts, départs des contractuels et migrants, mécontentement). Dans les camps et les hameaux, une fièvre par mois a ${fmt(HEALTH.feverRiskMonth * 100)} % de risque sans soins ni savon ; un dispensaire à portée la réduit de ${fmt(HEALTH.healthCut * 100)} %, le savon pour tous de ${fmt(HEALTH.soapCut * 100)} %.`);
}

// ---------- Chefs d'entreprise (phase 6) ----------
const ETHNICITIES = { founders: 'Adjedji', contract: 'Wavisiwani', migrants: 'Wakulima' };
function makeLeader(isPublic) {
  const r = makeRng(state.seed * 7919 + state.nextId * 31 + state.day);
  // Le chef vient des groupes présents : les fondateurs surtout (plus encore pour une entreprise publique)
  const w = Object.entries(ETHNICITIES).map(([k, e]) => [e, groupPop(state.groups[k]) * (k === 'founders' ? (isPublic ? 6 : 3) : 1)]);
  const tot = w.reduce((t, [, v]) => t + v, 0) || 1;
  let x = r() * tot, ethnicity = 'Adjedji';
  for (const [e, v] of w) { if (x < v) { ethnicity = e; break; } x -= v; }
  const N = LEADERS.names[ethnicity];
  const pick = a => a[Math.floor(r() * a.length)];
  const comp = clamp(Math.round(1 + r() * 2 + r() * 2), 1, 5);
  return { name: `${pick(N.first)} ${pick(N.last)}`, age: Math.round(28 + r() * 30), ethnicity, competence: comp,
    fortune: Math.round((isPublic ? 300 + r() * 1500 : 1500 + r() * 8000) / 50) * 50,
    politics: Math.round(clamp((isPublic ? -25 : 25) + (r() - 0.5) * 120, -100, 100)) };
}
const leaderFactor = ent => ent && ent.leader ? 1 + LEADERS.competenceEffect * (ent.leader.competence - 3) : 1;
const politicsText = v => v <= -60 ? 'étatiste convaincu' : v <= -20 ? 'plutôt étatiste' : v < 20 ? 'modéré' : v < 60 ? 'plutôt libéral' : 'anarchiste';
const leaderText = L => L ? `${L.name}, ${fmt(L.age)} ans, ${L.ethnicity} · compétence ${fmt(L.competence)}/5 (${fmtSigned(LEADERS.competenceEffect * (L.competence - 3) * 100)} % de production) · fortune ${fmt(L.fortune)} · ${politicsText(L.politics)} (${fmtSigned(L.politics)} sur l’axe étatisme ↔ anarchisme)` : '—';
function ensureLeaders() {
  for (const t in state.enterprises) if (!state.enterprises[t].leader) state.enterprises[t].leader = makeLeader(true);
  for (const x of state.firms || []) if (!x.leader) x.leader = makeLeader(false);
  if (state.snd && !state.snd.leader) state.snd.leader = makeLeader(true);
  if (state.snt && !state.snt.leader) state.snt.leader = makeLeader(true);
  // Personnalités de l'État : le gouverneur, un ministre par ministère, un directeur par direction
  const P = state.people = state.people || { ministers: {}, directors: {} };
  const fresh = () => { state.nextId++; return makeLeader(true); }; // chaque tirage a sa graine
  if (!P.governor) P.governor = fresh();
  for (const b of BUREAUS) if (b.group === 'Ministères' && !P.ministers[b.id]) P.ministers[b.id] = fresh();
  for (const m in DIRECTIONS) for (const d of DIRECTIONS[m]) if (!P.directors[m + ':' + d.id]) P.directors[m + ':' + d.id] = fresh();
}
// L'annuaire des personnalités du pays : fonction et fiche de chacun
function personalities() {
  const P = state.people || { ministers: {}, directors: {} }, list = [];
  if (P.governor) list.push({ group: 'Gouvernement', role: 'Gouverneur de Rasi', L: P.governor });
  for (const b of BUREAUS) if (b.group === 'Ministères' && P.ministers[b.id] && ministryShown(b.id)) list.push({ group: 'Gouvernement', role: `Ministre : ${b.name}`, L: P.ministers[b.id] });
  for (const d of state.districts || []) list.push({ group: 'Chefs de district', role: `Chef du ${d.name.replace(/^District/, 'district')}`, L: d.chief });
  for (const m in DIRECTIONS) for (const d of DIRECTIONS[m]) if (P.directors[m + ':' + d.id]) list.push({ group: 'Directeurs', role: `${d.name} (${bureauName(m)})`, L: P.directors[m + ':' + d.id] });
  for (const t in state.enterprises) if (state.enterprises[t].leader) list.push({ group: 'Entreprises publiques', role: ENTERPRISES[t].name, L: state.enterprises[t].leader });
  if (state.snd && state.snd.leader) list.push({ group: 'Entreprises publiques', role: DISTRIBUTION.name, L: state.snd.leader });
  if (state.snt && state.snt.leader) list.push({ group: 'Entreprises publiques', role: 'Société nationale de transport', L: state.snt.leader });
  for (const x of state.firms || []) if (x.leader && !x.closed) list.push({ group: 'Sociétés privées', role: x.name, L: x.leader });
  for (const x of (state.merchants || []).filter(y => y.negociant)) list.push({ group: 'Négociants', role: `Négociant en ${MERCHANTS.specialtyNames[x.specialty]}, ${marketName(state.markets[x.market])}`,
    L: { name: x.name, ethnicity: x.ethnicity, age: x.age, competence: 3, fortune: Math.round(merchantWealth(x)), politics: 30 } });
  return list;
}

// ---------- Société nationale de transport (phase 6) ----------
function createTransportCompany() {
  const T = NATIONAL_TRANSPORT;
  const capital = totalCarts() * TRANSPORT.driverWageMonth * T.capitalMonths;
  state.snt = { cash: capital, capital, advance: 0, dividends: 0, monthMargin: 0, week: { revenue: 0, wages: 0 }, cum: { revenue: 0, wages: 0, carts: 0 }, cartsBought: 0, createdDay: state.day };
  return capital;
}
// Facturer un transport : la société encaisse
function sntBill(amount) {
  if (!state.snt || !(amount > 0)) return;
  state.snt.cash += amount; state.snt.week.revenue += amount; state.snt.cum.revenue += amount;
}
// Chaque semaine : les charretiers sont payés ; un entrepôt saturé depuis des semaines : la société achète des charrettes
function transportWeek() {
  const T = state.snt, N = NATIONAL_TRANSPORT;
  if (!T) return;
  // Seule entité qui embauche à la semaine : les charretiers ne sont payés que pour les charrettes qui roulent
  const busy = warehouses().reduce((t, w) => t + Math.ceil(w.cartsUsed || 0), 0);
  const wages = busy * TRANSPORT.driverWageMonth / WEEKS_PER_MONTH;
  T.busyCarts = busy;
  T.cash -= wages; T.week.wages += wages; T.cum.wages += wages;
  toHH('wages', wages);
  T.monthMargin += T.week.revenue - T.week.wages;
  T.lastWeek = T.week; T.week = { revenue: 0, wages: 0 };
  // Un entrepôt ou un port sans aucune charrette, que des transports attendent, passe en premier dès la première semaine
  const w = warehouses().find(x => !(x.carts >= 1) && (x.blockedWeeks || 0) >= 1) || warehouses().find(x => (x.blockedWeeks || 0) >= N.saturatedWeeks);
  // D'abord, déplacer des charrettes oisives d'un autre entrepôt vers celui qui est saturé
  if (w) {
    const idle = warehouses().filter(x => x !== w && !(x.blockedWeeks > 0)).map(x => [x, Math.floor((x.carts || 0) - Math.ceil(x.cartsUsed || 0) - 1)]).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1])[0];
    if (idle) {
      const n = Math.min(idle[1], N.buyCarts);
      if (n < 1) return;
      idle[0].carts -= n; w.carts = (w.carts || 0) + n; w.blockedWeeks = 0;
      addLog(`${N.name} : ${fmtP(n)} charrettes oisives de ${idle[0].name} passent à ${w.name}, saturé.`);
      return;
    }
  }
  if (w && !state.ships.some(s => s.good === 'cart')) {
    const q = importQuote('cart', N.buyCarts);
    if (T.cash - q.cost >= Math.max(1, T.busyCarts || 0) * TRANSPORT.driverWageMonth * N.keepMonths) {
      const err = placeImport('cart', N.buyCarts, true, 'snt', null, w.id);
      if (!err) { T.cartsBought += N.buyCarts; T.cum.carts += q.cost; addLog(`${N.name} : ${fmt(N.buyCarts)} charrettes achetées pour ${w.name}, saturé depuis ${fmt(w.blockedWeeks)} semaines (${fmt(q.cost)}).`); }
    }
  }
}
// Capacité de charroi d'un entrepôt (t par semaine), sur ses trajets du moment (ou un trajet type d'une journée)
function cartCapacityWeek(w) {
  const trips = state.transports.filter(o => o.from === w.id || o.to === w.id);
  const perCart = trips.length ? trips.reduce((t, o) => t + cartTonsPerWeek(o), 0) / trips.length : CART_SURFACE.offroad.load * 7 / 2;
  return cartsInService(w) * perCart;
}
function transportHtml() {
  const T = state.snt;
  if (!T) return '<h3>Société nationale de transport</h3>' + note('Pas encore créée.');
  const L = T.lastWeek || { revenue: 0, wages: 0 }, m = WEEKS_PER_MONTH;
  let html = `<h3>${NATIONAL_TRANSPORT.name}</h3><table>`;
  html += row('Chef', leaderText(T.leader));
  html += row('Trésorerie', `<span class="${T.cash < 0 ? 'warn' : ''}">${fmt(T.cash)}</span>${T.advance ? ` · avance du Trésor ${fmt(T.advance)}` : ''}`);
  html += row('Charroi facturé', `${fmt(L.revenue * m)} / mois`);
  html += row('Salaires des charretiers', `${fmt(L.wages * m)} / mois (embauchés à la semaine : ${fmt(T.busyCarts || 0)} charrettes en route sur ${fmt(totalCarts())})`);
  html += row('Marge', `${fmtSigned((L.revenue - L.wages) * m)} / mois`);
  html += row('Investissements', `${fmt(T.cartsBought || 0)} charrettes achetées (${fmt(T.cum.carts || 0)})`);
  html += row('Dividendes versés', fmt(T.dividends || 0));
  html += row('Tarif', `${CART_DAY_COST.toLocaleString('fr-FR')} par charrette et par jour, aller et retour, plus une demi-journée de manutention et ${fmt(CART_TARIFF.wear * 100)} % d’usure ; à l’aller seul, environ ${(Math.round(CART_DAY_COST / (CART_SURFACE.offroad.load * CART_SURFACE.offroad.speed * WALK_KM_PER_DAY) * 100) / 100).toLocaleString('fr-FR')} par tonne et par km hors piste, ${(Math.round(CART_DAY_COST / (CART_SURFACE.track.load * CART_SURFACE.track.speed * WALK_KM_PER_DAY) * 100) / 100).toLocaleString('fr-FR')} sur piste`);
  html += '</table>';
  html += `<p>Capacité et saturation de chaque entrepôt : ${button('goto', 'Transports › Charrettes', 'data-id="transport" data-sec="Transport" data-sub="Charrettes" class="small"')}</p>`;
  return html + note(`La société sert l’État (ses chantiers et la Société de distribution), les entreprises publiques et le privé ; elle facture chaque trajet au temps et à la charge (${CART_DAY_COST.toLocaleString('fr-FR')} par charrette et par jour), embauche ses charretiers à la semaine (seule entité à le faire : on ne paie que les charrettes qui roulent), verse un dividende au Trésor au même taux que les entreprises publiques, et achète ${fmt(NATIONAL_TRANSPORT.buyCarts)} charrettes quand un entrepôt est saturé depuis ${fmt(NATIONAL_TRANSPORT.saturatedWeeks)} semaines et que sa caisse le permet. Les flux sont sur la carte (calque « Flux »), en rouge quand l’entrepôt de départ est saturé.`);
}

// ---------- Recherche (phase 5) ----------
const R_ = () => state.research = state.research || { techs: {}, programs: [], learn: {} };
const techState = k => R_().techs[k] = R_().techs[k] || { points: 0, done: false };
const techDone = k => !!techState(k).done;
const techAvailable = k => !techDone(k) && (TECHS[k].requires || []).every(techDone);
const techMinistry = k => PROJECTS[facilityTemplate(TECHS[k].type)].ministry;
const techLeft = k => Math.max(0, TECHS[k].effort - techState(k).points);
// L'apprentissage d'un secteur va à sa première amélioration disponible
const learnsNow = k => Object.keys(TECHS).find(j => TECHS[j].type === TECHS[k].type && techAvailable(j)) === k;
const techEffectText = e => e.regrowth ? 'la forêt se régénère (rotation de 30 ans) ; bûcherons limités à ce qu’elle rend' : [e.output ? `+${fmt(e.output * 100)} % de production par ouvrier` : '', ...Object.entries(e.inputs || {}).map(([g, v]) => `${fmt(v * 100)} % ${ofGood(g)} par unité`)].filter(Boolean).join(', ');
// Effet des améliorations adoptées par un site, au rendement atteint par la pratique (70 % → 100 %)
function techEffects(f) {
  const r = { output: 1, inputs: {} };
  for (const [k, a] of Object.entries(f.techs || {})) {
    const e = TECHS[k].effect, y = a.practice;
    if (e.output) r.output *= 1 + e.output * y;
    for (const [g, v] of Object.entries(e.inputs || {})) r.inputs[g] = (r.inputs[g] || 1) * (1 + v * y);
  }
  return r;
}
function practiceTechs(f, active) {
  if (!active) return;
  for (const a of Object.values(f.techs || {})) a.practice = Math.min(1, a.practice + (1 - RESEARCH.startYield) / (RESEARCH.practiceMonths * WEEKS_PER_MONTH));
}
// Un programme (choix fondateurs revus, lot 2) : une quantité de travail (l'effort qui reste), menée par 1, 2 ou 3 équipes, à un
// rythme (normal, urgent, très urgent). Une équipe seule au rythme normal coûte ses salaires (RESEARCH.programTeam) et ses essais
// (l'effort étalé sur le rythme normal), achetés en outils et en biens de consommation. Avec plus d'équipes, le temps ne baisse que
// jusqu'à RESEARCH.teamTime (elles refont en partie les mêmes essais). L'urgence : le même travail en moins de semaines, avec les
// mêmes équipes, payé en heures supplémentaires et en prime de stress, et des biens achetés d'un coup (RESEARCH.paces).
const nominalWeeks = k => TECHS[k].months * WEEKS_PER_MONTH;
const maxTeams = () => RESEARCH.teamTime.length;
const paceOf = id => RESEARCH.paces[id] || RESEARCH.paces.normal;
const trialsWeek = k => TECHS[k].effort / nominalWeeks(k);                 // essais d'une équipe au rythme normal, par semaine (valeur au prix mondial)
const programTeamWageWeek = () => Object.entries(RESEARCH.programTeam).reduce((t, [q, n]) => t + n * WAGES[q], 0) / WEEKS_PER_MONTH;
// Salaire d'une équipe par semaine, en part du salaire normal : les heures normales, les heures supplémentaires (le même travail en
// moins de semaines, payées avec la majoration) et la prime de stress
const paceWage = P => ({ base: 1, overtime: (1 / P.time - 1) * (1 + RESEARCH.overtimePremium), stress: P.stress });
const paceWageFactor = P => { const w = paceWage(P); return w.base + w.overtime + w.stress; };
const programRate = (k, n, pace = 'normal') => n > 0 ? trialsWeek(k) / RESEARCH.teamTime[Math.min(n, maxTeams()) - 1] / paceOf(pace).time : 0; // points par semaine
const learnRate = k => (R_().learn[TECHS[k].type] || 0); // points d'apprentissage par semaine (moyenne récente)
// Biens des essais pour une valeur d'effort (au prix mondial), achats massifs de l'urgence compris
const trialGoodsFor = (value, pace = 'normal') => Object.fromEntries(Object.entries(RESEARCH.trialGoods).map(([g, sh]) => [g, value * sh * (1 + paceOf(pace).bulk) / GOODS[g].importPrice]));
// Valeur des essais d'un programme par semaine (au prix mondial, sans les achats massifs) : chaque équipe fait 1 ÷ time semaines de travail
const trialValueWeek = (k, n, pace = 'normal') => n * trialsWeek(k) / paceOf(pace).time;
// Lieu de la recherche : le Bureau de la recherche (sinon la case du débarquement). Il a son dépôt, comme un chantier : la logistique
// y amène les biens des essais (et la Société nationale les importe s'il en manque), les commerçants n'y puisent pas. Les essais
// se servent d'abord à ce dépôt, puis aux entrepôts à portée, le plus proche d'abord.
const researchCell = () => { const p = state.projects.find(x => x.type === 'hqResearch' && x.status === 'done'); return p ? cellAt(p.x, p.y) : homeCell(); };
function researchDepot(create = false) {
  const R = R_(), c = researchCell();
  let d = R.depotId ? depotById(R.depotId) : null;
  if (d && (d.x !== c.x || d.y !== c.y)) d = null; // le Bureau de la recherche est ailleurs : un dépôt là-bas (le stock laissé repart par la logistique)
  if (!d && create) { d = { id: state.nextId++, name: `Recherche ${cellName(c)}`, x: c.x, y: c.y, stock: {} }; state.depots.push(d); R.depotId = d.id; }
  return d || null;
}
function researchStores() {
  const c = researchCell(), d = researchDepot(), near = reachableWarehouses(c);
  return [d, ...(near.length ? near : byDistanceFrom(c, warehouses()).slice(0, 1))].filter(Boolean);
}
const trialPrice = g => priceNear(researchCell(), g); // prix d'aujourd'hui, au plus cher à portée (producteurs ou Société nationale)
// Avec n équipes et un rythme : semaines jusqu'au bout (la pratique continue d'aider) et ce que cela coûte, poste par poste
function programPlan(k, n, pace = 'normal') {
  const P = paceOf(pace), rate = programRate(k, n, pace), weeks = techLeft(k) / Math.max(1e-9, rate + learnRate(k));
  const W = programTeamWageWeek() * n * weeks, w = paceWage(P);
  const base = W * w.base, overtime = W * w.overtime, stress = W * w.stress, wages = base + overtime + stress;
  const goods = trialGoodsFor(weeks * trialValueWeek(k, n, pace), pace);
  const goodsCost = Object.entries(goods).reduce((t, [g, q]) => t + q * trialPrice(g), 0);
  return { teams: n, pace, weeks, months: weeks / WEEKS_PER_MONTH, base, overtime, stress, wages, goods, goodsCost,
    bulkCost: goodsCost * P.bulk / (1 + P.bulk), cost: wages + goodsCost };
}
const programCost = (k, n, pace) => programPlan(k, n, pace).cost;
// ETA d'un programme (ou de la pratique seule), en semaines
function techEtaWeeks(k, prog = R_().programs.find(p => p.tech === k)) {
  const left = techLeft(k);
  if (left <= 0) return 0;
  const rate = learnRate(k) + (prog ? programRate(k, prog.teams, prog.pace) : 0);
  return rate > 0 ? left / rate : Infinity;
}
const paceLabel = id => paceOf(id).name.toLowerCase();
// État d'un programme en quelques mots : équipes, rythme, et ce qui le freine (gens, biens des essais)
const programStatus = prog => prog.paused ? `<span class="warn">arrêté : ${prog.paused}</span>`
  : `programme, ${teamsLabel(prog.teams)}, rythme ${paceLabel(prog.pace)}${prog.short ? ` <span class="warn">(${prog.short})</span>` : ''}${prog.waiting ? ` <span class="warn">(${prog.waiting})</span>` : ''}`;
const teamsLabel = n => `${fmt(n)} équipe${n > 1 ? 's' : ''}`;
function startProgram(k, teams, pace = 'normal') {
  if (!TECHS[k] || !techAvailable(k)) return 'Amélioration indisponible (déjà acquise, ou prérequis manquant).';
  if (R_().programs.some(p => p.tech === k)) return 'Un programme est déjà en cours sur cette amélioration.';
  if (!hqBuilt('research')) return `Le ministère de la Recherche n’a pas encore son bâtiment : bâtir d’abord le ${PROJECTS.hqResearch.name.toLowerCase()} (il centralise la recherche).`;
  if (!hqBuilt(techMinistry(k))) return `Le ministère de tutelle (${bureauName(techMinistry(k))}) n’a pas encore son siège : pas de programme pour cette filière.`;
  const n = Math.round(Number(teams));
  if (!(n >= 1 && n <= maxTeams())) return `Nombre d’équipes invalide : de 1 à ${fmt(maxTeams())}.`;
  if (!RESEARCH.paces[pace]) return 'Rythme inconnu.';
  const plan = programPlan(k, n, pace);
  const p = { id: state.nextId++, tech: k, teams: n, pace, startDay: state.day, spent: 0, cost: plan.cost };
  R_().programs.push(p);
  researchDepot(true);
  addLog(`${bureauName(techMinistry(k))} : programme de recherche « ${TECHS[k].name} » lancé avec ${teamsLabel(n)}, rythme ${paceLabel(pace)} (fin estimée ${etaWeeksText(plan.weeks)}, coût estimé ${fmt(plan.cost)}).`);
  return null;
}
// Programmes d'une partie antérieure : un programme à délai fixé garde son équipe et prend le rythme le plus proche de son délai
// (l'urgence d'alors) ; à somme fixée, une équipe au rythme normal. Sans effet la seconde fois.
function migrateResearchPrograms() {
  for (const p of (state.research && state.research.programs) || []) {
    if (!TECHS[p.tech]) continue;
    if (!p.teams) {
      const r = p.mode === 'delay' && p.months ? p.months / TECHS[p.tech].months : 1;
      p.teams = 1;
      p.pace = r <= RESEARCH.paces.rush.time ? 'rush' : r <= RESEARCH.paces.urgent.time ? 'urgent' : 'normal';
      p.spent = (p.spent || 0) + (p.wagesPaid || 0); // les essais seuls jusqu'ici : désormais tout ce que le programme a coûté
      p.cost = p.spent + programCost(p.tech, p.teams, p.pace);
      delete p.mode; delete p.months; delete p.deadline; delete p.amount;
      addLog(`Recherche : le programme « ${TECHS[p.tech].name} » passe au compte des équipes (${teamsLabel(p.teams)}, rythme ${paceLabel(p.pace)}, fin estimée ${etaWeeksText(techEtaWeeks(p.tech, p))}).`);
    }
    if (!p.pace) p.pace = 'normal';
  }
  if (state.research && (state.research.programs || []).length) researchDepot(true);
}
const etaWeeksText = w => !isFinite(w) || w > 5200 ? 'jamais à ce rythme' : `le ${shortDate(state.day + Math.round(w * 7))}`;
// Chaque semaine : l'apprentissage (production du secteur) et les programmes font avancer les améliorations
// Actifs libres pour l'équipe d'un programme : après l'administration, les exploitations, le corps, les chantiers privés et les commerçants
const freeForResearch = q => Math.max(0, availableLabor(q) - corpsAtWork(q) - ((state.privateBuilders || {})[q] || 0) - merchantJobs(q));
const QNAMES_FREE = { D: 'pas de diplômé (D) libre', T: 'pas de technicien (T) libre', Q: 'pas d’ouvrier qualifié (Q) libre', N: 'pas d’ouvrier (N) libre' };
function researchWeek() {
  const R = R_();
  // Apprentissage : une part de la valeur produite par chaque secteur cette semaine
  const learn = {};
  for (const f of state.facilities) if (!f.ruin) learn[f.type] = (learn[f.type] || 0) + f.lastOutput * marketPrice(FACILITIES[f.type].output) * RESEARCH.learnShare;
  for (const t in FACILITIES) R.learn[t] = (R.learn[t] || 0) * 0.75 + (learn[t] || 0) * 0.25; // moyenne glissante
  for (const k in TECHS) {
    if (techDone(k)) continue;
    // L'apprentissage profite d'abord à la première amélioration disponible du secteur
    if (learnsNow(k)) { const v = learn[TECHS[k].type] || 0; techState(k).points += v; techState(k).learned = (techState(k).learned || 0) + v; }
  }
  // Chaque programme emploie ses équipes (1 D, 2 T, 4 N chacune), prises sur les actifs libres : il travaille avec celles qu'on
  // peut pourvoir, et se met en pause s'il n'en pourvoit aucune. Ses essais prennent des outils et des biens de consommation aux
  // entrepôts à portée du Bureau de la recherche : s'ils manquent, l'équipe attend (payée) et le programme avance d'autant moins.
  const staff = state.researchStaff = {};
  const free = Object.fromEntries(QS.map(q => [q, Math.floor(freeForResearch(q) + 1e-9)]));
  if (R.programs.length) researchDepot(true);
  const stores = R.programs.length ? researchStores() : [];
  const freeAt = g => stores.reduce((t, w) => t + Math.max(0, freeStock(w, g)), 0);
  for (const p of R.programs) {
    const k = p.tech, left = techLeft(k);
    if (left <= 0) continue;
    const can = Math.min(p.teams, ...Object.entries(RESEARCH.programTeam).map(([q, n]) => Math.floor((free[q] || 0) / n)));
    const miss = Object.entries(RESEARCH.programTeam).find(([q, n]) => (free[q] || 0) < n * p.teams);
    p.short = can < p.teams && can > 0 ? `${fmt(can)} équipe${can > 1 ? 's' : ''} sur ${fmt(p.teams)} : ${QNAMES_FREE[miss[0]]}` : null;
    if (can <= 0) { p.paused = QNAMES_FREE[miss[0]]; p.staffed = false; p.working = 0; p.waiting = null; continue; }
    const P = paceOf(p.pace), rate = programRate(k, can, p.pace);
    const share = Math.min(1, left / rate);         // la dernière semaine n'est payée qu'au prorata du travail qui restait
    const need = trialGoodsFor(trialValueWeek(k, can, p.pace) * share, p.pace);
    const avail = Object.fromEntries(Object.keys(need).map(g => [g, freeAt(g)]));
    let got = 1;
    for (const g in need) if (need[g] > 1e-9) got = Math.min(got, avail[g] / need[g]);
    const wages = can * programTeamWageWeek() * paceWageFactor(P) * share;
    const estGoods = Object.entries(need).reduce((t, [g, q]) => t + q * got * trialPrice(g), 0);
    if (estGoods + wages > spendableCapital()) { p.paused = 'trésorerie insuffisante'; p.staffed = false; p.working = 0; p.waiting = null; continue; }
    p.paused = null;
    p.staffed = true;
    p.working = can;
    for (const [q, n] of Object.entries(RESEARCH.programTeam)) { free[q] -= n * can; staff[q] = (staff[q] || 0) + n * can; }
    // Les biens des essais : achetés à leurs propriétaires (producteurs, Société nationale) dans les entrepôts à portée
    let paid = 0;
    for (const g in need) {
      let q = need[g] * got;
      gflow(g, 'state', q);
      gflow(g, 'research', q); // les essais de la recherche : part « intrants » des biens hybrides
      for (const w of stores) {
        const take = Math.min(q, Math.max(0, freeStock(w, g)));
        if (take <= 1e-9) continue;
        w.stock[g] -= take;
        paid += buyGoods(g, take, w);
        q -= take;
        if (q <= 1e-9) break;
      }
    }
    flow('stateBuys', paid);
    const lack = Object.keys(need).filter(g => need[g] > 1e-9 && avail[g] < need[g] - 1e-6);
    p.waiting = got < 0.999 ? `manque ${lack.map(g => GOODS[g].name.toLowerCase()).join(' et ') || 'de biens'} : ${fmt(got * 100)} % des essais de la semaine` : null;
    state.pendingOther += wages;  // salaires des équipes, primes comprises (payés par le Trésor) : des gens du pays
    p.spent += paid + wages;
    p.wagesPaid = (p.wagesPaid || 0) + wages;
    p.goodsPaid = (p.goodsPaid || 0) + paid;
    p.lastSpend = paid + wages;
    const points = rate * share * got;
    techState(k).points += points;
    techState(k).funded = (techState(k).funded || 0) + points;
  }
  // Statistique : diplômés et techniciens mobilisés par la recherche (moyenne sur l'année)
  R.staffHist = [{ D: staff.D || 0, T: staff.T || 0 }, ...(R.staffHist || [])].slice(0, 52);
  for (const k in TECHS) {
    const t = techState(k);
    if (t.done) continue;
    const stage = RESEARCH_STAGES.filter(s => s.share < 1 && t.points >= TECHS[k].effort * s.share - 1e-6).length;
    if (stage > (t.stage || 0)) { t.stage = stage; pushEvent('rstage:' + k, 2, `Recherche « ${TECHS[k].name} » : étape franchie (${RESEARCH_STAGES[stage - 1].name.toLowerCase()}).`, goTo('research', 'Filières')); }
    if (t.points < TECHS[k].effort - 1e-6) continue;
    t.done = true; t.doneDay = state.day;
    pushEvent('rdone:' + k, 2, `Recherche terminée : « ${TECHS[k].name} » est au point ; chaque site doit l’adopter (modernisation).`, goTo('research', 'Filières'));
    R.programs = R.programs.filter(p => p.tech !== k);
    addLog(`Recherche : « ${TECHS[k].name} » est au point (${techEffectText(TECHS[k].effect)}). Chaque ${FACILITIES[TECHS[k].type].name.toLowerCase()} doit maintenant l’adopter (modernisation).`);
  }
  // Les sociétés privées modernisent d'elles-mêmes quand leur caisse le permet
  // (il leur faut un ouvrier qualifié ou un technicien : elles embauchent un contremaître si le site n'en a pas)
  for (const f of state.facilities.filter(x => x.firm && !x.ruin)) {
    const x = firmById(f.firm);
    if (!adoptableTechs(f).length || !x || x.closed) continue;
    if (!canAdopt(f)) { if ('Q' in FACILITIES[f.type].max && !(f.wanted.Q >= 1)) f.wanted.Q = 1; continue; }
    for (const k of adoptableTechs(f)) {
      const c = adoptCost(f);
      if (x.cash > c + (x.wagesMonth || 0)) { x.cash -= c; toHH('wages', c); adoptTech(f, k); }
    }
  }
}
// Pour adopter une amélioration, un site doit compter au moins un technicien (T) ou un ouvrier qualifié (Q) dans son effectif
const canAdopt = f => RESEARCH.adoptNeeds.some(q => (f.workers[q] || 0) >= 1);
// Formation des ouvriers : pendant 4 semaines après une adoption, le site produit 25 % de moins
const trainingUntil = f => Math.max(0, ...Object.values(f.techs || {}).map(a => a.since + RESEARCH.trainingWeeks * 7));
const trainingFactor = f => state.day < trainingUntil(f) ? 1 - RESEARCH.trainingCut : 1;
const adoptableTechs = f => Object.keys(TECHS).filter(k => TECHS[k].type === f.type && techDone(k) && !(f.techs || {})[k]);
const adoptCost = f => RESEARCH.adoptCost * (f.level || 1);
function adoptTech(f, k) {
  f.techs = f.techs || {};
  f.techs[k] = { since: state.day, practice: RESEARCH.startYield };
}
// Modernisation des sites publics d'une entreprise : son entreprise paie les artisans du pays
function modernize(type) {
  const ent = enterpriseFor(type);
  let n = 0, cost = 0, noForeman = 0;
  for (const f of publicSites(type)) {
    if (adoptableTechs(f).length && !canAdopt(f)) { noForeman++; continue; }
    for (const k of adoptableTechs(f)) {
      const c = adoptCost(f);
      if (ent.cash < c) return n ? `${fmtP(n)} adoptions faites ; la trésorerie de l’entreprise ne suffit pas pour la suite.` : `Trésorerie de l’entreprise insuffisante (${fmt(c)} par site).`;
      ent.cash -= c; toHH('wages', c); bookAdd(ent, 'modern', c); cost += c; n++;
      adoptTech(f, k);
    }
  }
  const why = noForeman ? `${fmtP(noForeman)} site${noForeman > 1 ? 's' : ''} sans ouvrier qualifié (Q) ni technicien (T) : y embaucher un contremaître (effectif du site), puis moderniser.` : '';
  if (n) addLog(`${ENTERPRISES[type].name} : ${fmtP(n)} modernisation${n > 1 ? 's' : ''} de site (${fmt(cost)}) ; ${fmt(RESEARCH.trainingWeeks)} semaines de formation à −${fmt(RESEARCH.trainingCut * 100)} %, puis rendement à ${fmt(RESEARCH.startYield * 100)} %, et 100 % avec la pratique.${why ? ' ' + why : ''}`);
  return n ? null : why || 'Rien à moderniser.';
}
// Veille technologique d'un ministère : les améliorations dont il a la tutelle (lancement des programmes ici aussi),
// et ce qui vient d'aboutir ailleurs dans le pays
function watchHtml(id) {
  const mine = Object.keys(TECHS).some(k => techMinistry(k) === id);
  let html = mine ? researchHtml(id) : '<h3>Veille technologique</h3>' + note('Aucune amélioration ne relève de ce ministère pour l’instant.');
  const R = R_();
  const recent = Object.keys(TECHS).filter(techDone).sort((a, b) => techState(b).doneDay - techState(a).doneDay).slice(0, 5);
  if (!mine) {
    html += `<p>Dans le pays : ${fmt(Object.keys(TECHS).filter(techDone).length)} améliorations au point sur ${fmt(Object.keys(TECHS).length)}, ${fmt(R.programs.length)} programme${R.programs.length > 1 ? 's' : ''} en cours.</p>`;
    if (recent.length) html += '<ul class="list">' + recent.map(k => `<li>${TECHS[k].name} (${FACILITIES[TECHS[k].type].name.toLowerCase()}) : au point le ${shortDate(techState(k).doneDay)}</li>`).join('') + '</ul>';
  }
  return html + `<p>${button('open-bureau', 'Toutes les recherches (ministère de la Recherche)', 'data-id="research"')}</p>`;
}
// Diplômés, techniciens et ouvriers libres pour la recherche (après les équipes au travail) : combien d'équipes de plus, et où en trouver
const teamsPossible = () => Math.max(0, Math.min(...Object.entries(RESEARCH.programTeam).map(([q, n]) => Math.floor(freeActives(q) / n + 1e-9))));
function researchStaffText() {
  const B = IMMIGRATION.bahari.mix, f = q => fmtP(Math.floor(freeActives(q) + 1e-9)), n = teamsPossible();
  return `Libres aujourd’hui : diplômés (D) ${f('D')}, techniciens (T) ${f('T')}, ouvriers (N) ${f('N')} ; de quoi pourvoir ${n ? `${fmt(n)} équipe${n > 1 ? 's' : ''} de plus` : 'aucune équipe de plus'} `
    + `(une équipe : ${Object.entries(RESEARCH.programTeam).map(([q, k]) => `${fmtP(k)} ${q}`).join(', ')}). Où en trouver : les diplômés n’arrivent qu’avec les colons de Bahari (${fmt(B.D * 100)} % de leurs actifs) ; `
    + `les techniciens avec eux (${fmt(B.T * 100)} %) et par le quota de techniciens sous contrat de Visiwani (Intérieur › Immigration) ; la politique d’immigration « Qualifiée » (choix fondateur de l’Intérieur) double la part des Q, T et D parmi les colons.`;
}
// Ministère de la Recherche : résumé, programmes en cours, améliorations au point
function researchSummary() {
  const R = R_(), done = Object.keys(TECHS).filter(techDone);
  const spentMonth = R.programs.reduce((t, p) => t + (p.lastSpend || 0), 0) * WEEKS_PER_MONTH;
  let html = kpis([
    ['Améliorations au point', `${fmt(done.length)} sur ${fmt(Object.keys(TECHS).length)}`],
    ['Programmes en cours', fmt(R.programs.length)],
    ['Dépense des programmes', fmt(spentMonth) + ' / mois'],
    ['Sites modernisés', fmt(state.facilities.filter(f => Object.keys(f.techs || {}).length).length)],
    ['Équipes de plus possibles', fmt(teamsPossible())],
  ]);
  html += `<p>${researchStaffText()}</p>`;
  // Programmes et améliorations au point : sur la page « Filières » (une information n'apparaît qu'une fois)
  return html;
}

// Ce qui avance, comme la liste des chantiers : programmes payés et apprentissage seul
function researchRunningTable(keys, showTutelle) {
  const R = R_();
  let html = `<table class="grid"><tr><th>Amélioration</th>${showTutelle ? '<th>Tutelle</th>' : ''}<th>État</th><th>Avancement</th><th>Fin</th><th>Apprentissage</th><th>Dépensé</th><th></th></tr>`;
  for (const k of keys) {
    const T = TECHS[k], t = techState(k), prog = R.programs.find(p => p.tech === k);
    const status = prog ? programStatus(prog) : 'apprentissage seul';
    html += `<tr><td><b>${T.name}</b><br><small>${FACILITIES[T.type].name} · ${techEffectText(T.effect)}</small></td>${showTutelle ? `<td>${bureauName(techMinistry(k))}</td>` : ''}`
      + `<td>${status}</td><td>${bar(Math.min(1, t.points / T.effort))}</td><td>${etaWeeksText(techEtaWeeks(k, prog || null))}</td>`
      + `<td>${fmt(learnRate(k) * WEEKS_PER_MONTH)} / mois</td><td>${prog ? `${fmt(prog.spent)} sur ${fmt(prog.cost)} prévus` : '—'}</td>`
      + `<td>${prog ? button('research-stop', 'Arrêter', `data-tech="${k}"`) : ''}</td></tr>`;
  }
  return html + '</table>';
}

// Améliorations au point : adoption site par site
function researchDoneTable(keys, showTutelle) {
  let html = `<table class="grid"><tr><th>Amélioration</th>${showTutelle ? '<th>Tutelle</th>' : ''}<th>Au point le</th><th>Sites</th><th>Rendement</th><th></th></tr>`;
  for (const k of keys) {
    const T = TECHS[k], sites = state.facilities.filter(f => f.type === T.type && !f.ruin), adopted = sites.filter(f => (f.techs || {})[k]);
    const canAdopt = publicSites(T.type).some(f => !f.ruin && !(f.techs || {})[k]);
    html += `<tr><td><b>${T.name}</b><br><small>${FACILITIES[T.type].name} · ${techEffectText(T.effect)}</small></td>${showTutelle ? `<td>${bureauName(techMinistry(k))}</td>` : ''}`
      + `<td>${shortDate(techState(k).doneDay)}</td><td>${fmt(adopted.length)} sur ${fmt(sites.length)}</td>`
      + `<td>${adopted.length ? adopted.map(f => fmt(f.techs[k].practice * 100) + ' %').join(', ') : '—'}</td>`
      + `<td>${canAdopt ? button('modernize', `Moderniser (${fmt(RESEARCH.adoptCost)} par site et niveau)`, `data-type="${T.type}"`) : ''}</td></tr>`;
  }
  return html + '</table>';
}

// Page « Recherche » : comme les Chantiers, ce qui est en cours, un catalogue pour lancer un programme, ce qui est au point
function researchHtml(ministry, title = ministry ? 'Veille technologique' : 'Toutes les améliorations') {
  const R = R_();
  const keys = Object.keys(TECHS).filter(k => !ministry || techMinistry(k) === ministry);
  if (ministry && !ministryActive(ministry)) return `<h3>${title}</h3>` + note('Le ministère n’existe pas encore.');
  if (!keys.length) return `<h3>${title}</h3>`;
  const showTutelle = !ministry;
  const running = keys.filter(k => !techDone(k) && (R.programs.some(p => p.tech === k) || (learnsNow(k) && learnRate(k) > 0)));
  const done = keys.filter(techDone);
  const open = keys.filter(k => !techDone(k) && !R.programs.some(p => p.tech === k));

  let html = kpis([
    ['En cours', fmt(running.length)],
    ['À lancer', fmt(open.filter(techAvailable).length)],
    ['Au point', `${fmt(done.length)} sur ${fmt(keys.length)}`],
  ]);
  html += '<h3>En cours</h3>' + (running.length ? researchRunningTable(running, showTutelle)
    : note('Rien n’avance : aucun programme, et aucun secteur ne produit assez pour apprendre seul.'));

  // Catalogue : une carte par amélioration à lancer, filtrable par secteur
  html += '<h3>Lancer un programme</h3>';
  if (!open.length) html += note('Toutes les améliorations sont lancées ou au point.');
  else {
    const sectors = [...new Set(open.map(k => TECHS[k].type))];
    const filter = sectors.includes(ui.researchFilter) ? ui.researchFilter : '';
    html += `<div class="form">Secteur ${button('research-filter', 'tout', `data-filter="" class="${filter ? '' : 'active'}"`)} ${sectors.map(t => button('research-filter', FACILITIES[t].name, `data-filter="${t}" class="${filter === t ? 'active' : ''}"`)).join(' ')}</div>`;
    if (!hqBuilt('research')) html += note(`Programmes impossibles tant que le ${PROJECTS.hqResearch.name.toLowerCase()} n’est pas bâti ; l’apprentissage continue.`);
    html += '<div class="catalog">';
    for (const k of open.filter(k => !filter || TECHS[k].type === filter).sort((a, b) => techAvailable(b) - techAvailable(a))) html += techCardHtml(k, false, showTutelle);
    html += '</div>';
  }

  html += '<h3>Au point</h3>' + (done.length ? researchDoneTable(done, showTutelle) : note('Aucune pour l’instant.'));
  return html + note(`Pas de points de recherche communs : chaque amélioration avance par l’apprentissage (${fmt(RESEARCH.learnShare * 100)} % de la valeur produite par son secteur va à la première amélioration disponible) et par un programme, mené par 1 à ${fmt(maxTeams())} équipes, à un rythme normal, urgent ou très urgent : une équipe seule au rythme normal coûte le moins ; plus d’équipes vont plus vite mais coûtent plus au total (elles refont en partie les mêmes essais), l’urgence aussi (heures supplémentaires, prime de stress, achats massifs). Les essais prennent des outils et des biens de consommation aux entrepôts à portée du Bureau de la recherche. Une amélioration au point s’adopte site par site (modernisation, payée par l’entreprise ; les sociétés privées le font d’elles-mêmes) ; son rendement part de ${fmt(RESEARCH.startYield * 100)} % et monte à 100 % en ${fmt(RESEARCH.practiceMonths)} mois d’activité (adaptation au climat tropical).`);
}

// ---------- Contrats entre États (phase 4) : un cadre unique ----------
// Livraisons (Rasi vend), achats (un fournisseur étranger), accords commerciaux et prêts sont lus sous la même forme :
// parties, objet, préavis, début, fin, renégociation, prix ou taux, volumes, produits couverts, garanties, pénalités, état.
// Un taux en pour cent, à une décimale
const pct1 = r => NUM_FR.format(Math.round(r * 10000) / 100);
const renewalText = (offered, end) => offered ? (state.offers.some(o => o.renewal && o.expiresDay === end) ? 'délégation venue : offre de renouvellement en attente' : 'délégation venue')
  : `délégation du partenaire vers le ${shortDate(end - Math.round(RENEWAL.monthsBefore * 30.44))} (3 mois avant le terme)`;
const CONTRACT_STATES = { notice: 'en préavis', active: 'actif', late: 'en retard', expired: 'expiré', default: 'en défaut' };
function stateContracts() {
  const out = [], day = state.day, rename = d => d === null || d === undefined ? '—' : shortDate(d);
  for (const c of state.contracts) {
    const start = contractStart(c), last = c.lastMonth;
    const st = c.endDay <= day ? 'expired' : day < start ? 'notice' : last && last.required && last.delivered < last.required * DIPLOMACY.deliveredOk ? 'late' : 'active';
    out.push({ kind: 'Livraison', partner: c.partner, object: `Rasi livre ${cargo(c.good, c.monthly)} par mois`, notice: `${fmt((start - (c.since ?? start)) / 30.44)} mois`,
      start, end: c.endDay, renegotiation: renewalText(c.renewalOffered, c.endDay) + (c.dueMonths ? ` · ${fmt((c.okMonths || 0) / c.dueMonths * 100)} % des mois bien livrés` : ''), price: `${fmt(c.price)} l’unité, départ Rasi`,
      volumes: `${fmt(c.monthly)} / mois · livré ${fmt(c.total || 0)}${last ? ` · dernier mois ${fmt(last.delivered)} sur ${fmt(last.required)}` : ''}`, goods: GOODS[c.good].name,
      guarantees: c.guaranteeLoan ? 'garantie d’un prêt (prix réduit)' : c.exclusive ? 'exclusivité' : '—', penalties: c.penalties ? `${fmt(c.penalties)} payées` : `${fmt(DIPLOMACY.penaltyShare * 100)} % du manquant`, state: st, id: c.id, raw: c });
  }
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    const x = state.suppliers[country][g], reg = supplierRegularity(x), lastLate = (x.delayHist || [])[0] > RENEWAL.supplierDelayOkDays;
    out.push({ kind: 'Achat', partner: country, object: `${MARKETS[country].name} vend ${GOODS[g].name.toLowerCase()} à Rasi`, notice: '—', start: null, end: x.endDay,
      renegotiation: renewalText(x.renewalOffered, x.endDay) + (reg !== null ? ` · ${fmt(reg * 100)} % des cargaisons déchargées à l’heure` : ''), price: `${fmt(x.factor * 100)} % du prix mondial`,
      volumes: `${cargo(g, x.monthly || 0)} par mois`, goods: GOODS[g].name,
      guarantees: x.exclusive ? 'exclusivité' : '—', penalties: '—', state: x.endDay <= day ? 'expired' : lastLate ? 'late' : 'active', raw: x, good: g, key: country + '|' + g });
  }
  for (const a of state.agreements || []) {
    out.push({ kind: 'Accord commercial', partner: a.country, object: `accord sur ${a.lines.length} produit${a.lines.length > 1 ? 's' : ''}`, notice: '—', start: a.startDay, end: a.endDay,
      renegotiation: renewalText(a.renewalOffered, a.endDay), price: a.lines.map(l => l.side === 'buy' ? `${GOODS[l.good].name.toLowerCase()} ${fmt(l.price)}` : `${GOODS[l.good].name.toLowerCase()} ${fmt(l.factor * 100)} %`).join(' · '),
      volumes: a.lines.map(l => l.monthly ? `${GOODS[l.good].name.toLowerCase()} ≤ ${fmt(l.monthly)} / mois` : `${GOODS[l.good].name.toLowerCase()} sans plafond`).join(' · '),
      goods: a.lines.map(l => GOODS[l.good].name).join(', '), guarantees: a.customsCut ? `douane réduite de ${fmt(a.customsCut * 100)} %` : '—', penalties: 'aucune', state: a.endDay <= day ? 'expired' : 'active', raw: a });
  }
  for (const l of state.loans || []) {
    const st = l.defaulted ? 'default' : l.monthsLeft <= 0 ? 'expired' : l.late ? 'late' : 'active';
    out.push({ kind: l.inKind ? 'Prêt (contrat mixte)' : 'Prêt', partner: l.lender, object: `${MARKETS[l.lender].name} prête ${fmt(l.amount)}`, notice: '—', start: l.day, end: Math.round(state.day + l.monthsLeft * 30.44),
      renegotiation: '—', price: `${pct1(l.rate)} % · mensualité ${fmt(l.monthly)}`, volumes: `encours ${fmt(l.principal)}${l.arrears ? ` · arriérés ${fmt(l.arrears)}` : ''}${l.paidKind ? ` · payé en nature ${fmt(l.paidKind)}` : ''}`, raw: l,
      goods: l.inKind ? GOODS[l.inKind.good].name : '—', guarantees: guaranteeText(l.guarantee), penalties: `pénalité à ${fmt(LOANS.latePenalty)} mois de retard, garantie à ${fmt(LOANS.lateGuarantee)}, défaut à ${fmt(LOANS.lateDefault)}`, state: st });
  }
  return out.map(x => ({ ...x, startText: rename(x.start), endText: rename(x.end) }));
}
// En cartes courtes, toutes de la même taille (format du catalogue) ; un clic ouvre le détail en grand.
// Les plus urgents d'abord (en retard ou en défaut, puis en préavis, puis actifs).
function stateContractsHtml() {
  const all = stateContracts(), list = all.filter(x => x.state !== 'expired');
  let html = '<h3>Contrats en cours</h3><p class="sub">Tous les engagements de Rasi envers l’étranger : livraisons, achats, accords commerciaux et prêts. Cliquez une carte pour le détail.</p>';
  const arch = archivedContractsHtml(all.filter(x => x.state === 'expired'));
  if (!list.length) return html + note('Aucun contrat en cours. Les missions des Relations extérieures rapportent des offres (livraison, achat, accord, prêt) ; on peut les signer telles quelles ou contre-proposer.') + arch;
  const order = { late: 0, default: 0, notice: 1, active: 2, expired: 3 };
  html += '<div class="catalog contracts">' + list.sort((a, b) => order[a.state] - order[b.state]).map(x => contractCard(x)).join('') + '</div>';
  return html + arch;
}
// Archive : contrats arrivés à terme ou résiliés, fournisseurs, accords et prêts terminés, obligations remboursées
function archivedContractsHtml(expired) {
  const A = state.archive || {}, rows = [];
  for (const c of A.contracts || []) rows.push([c.archivedDay, 'Livraison', MARKETS[c.partner].name, `${cargo(c.good, c.monthly)} par mois à ${fmt(c.price)}`, c.outcome]);
  for (const x of A.suppliers || []) rows.push([x.archivedDay, 'Achat', MARKETS[x.country].name, `${GOODS[x.good].name.toLowerCase()} à ${fmt(x.factor * 100)} % du prix mondial`, x.outcome]);
  for (const b of A.bonds || []) rows.push([b.archivedDay, b.kind === 'crédit de trésorerie' ? 'Crédit de trésorerie' : 'Obligations', 'Rasi (épargne privée)', `${fmt(b.principal)} à ${pct1(b.rate)} %`, b.outcome]);
  for (const x of expired) rows.push([x.end, x.kind, MARKETS[x.partner].name, x.object, x.kind.startsWith('Prêt') ? 'remboursé' : 'arrivé à terme']);
  if (!rows.length) return '';
  return '<h3>Archive des contrats</h3><table class="grid"><tr><th>Fin</th><th>Type</th><th>Partie</th><th>Objet</th><th>Issue</th></tr>'
    + rows.sort((a, b) => (b[0] || 0) - (a[0] || 0)).map(r => `<tr><td>${r[0] ? shortDate(r[0]) : '—'}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join('') + '</table>';
}
// Archive des offres et des missions (Relations extérieures)
function archivedOffersHtml() {
  const L = (state.archive || {}).offers || [];
  if (!L.length) return '';
  return '<h3>Archive des offres</h3><table class="grid"><tr><th>Date</th><th>Pays</th><th>Offre</th><th>Issue</th></tr>'
    + L.map(o => `<tr><td>${shortDate(o.archivedDay)}</td><td>${MARKETS[o.country].name}</td><td>${offerText(o)}</td><td>${o.outcome}</td></tr>`).join('') + '</table>';
}
function archivedMissionsHtml() {
  const L = (state.archive || {}).missions || [];
  if (!L.length) return '';
  return '<h3>Archive des missions</h3><table class="grid"><tr><th>Retour</th><th>Destination</th><th>Mandat</th><th>Coût</th><th>Résultat</th></tr>'
    + L.map(m => `<tr><td>${shortDate(m.endDay)}</td><td>${MARKETS[m.country].name}</td><td>${mandateText(m.mandate)}</td><td>${fmt(m.spent || m.cost)}</td><td>${m.outcome}</td></tr>`).join('') + '</table>';
}

// ---------- Négociation (phase 4) ----------
// Ce que le partenaire accepte, selon ses besoins (ce qu'il achète), ses surplus (ce qu'il vend), ce qu'il peut prêter, et la relation
const relationBoost = country => ((state.relations[country] ?? DIPLOMACY.relationStart) - 50) * NEGOTIATION.relationEffect;
function partnerLimits(o) {
  const T = MARKETS[o.country], rel = state.relations[o.country] ?? DIPLOMACY.relationStart;
  const b = relationBoost(o.country);
  const pref = o.condition === 'préférence' ? DIPLOMACY.preferenceBonus : 1; // une clause de préférence élargit un peu le prix accepté
  if (o.kind === 'buyer') { const l = T.buys[o.good] || [o.monthly, o.monthly, 1, 1]; return { maxPrice: exportPrice(o.good, o.country) * l[3] * (1 + b) * pref, maxVol: Math.max(1, l[1] * (1 + b)) }; }
  if (o.kind === 'supplier') { const l = T.sells[o.good] || [o.monthly, o.monthly, o.factor, o.factor]; return { minFactor: l[2] * (1 - b) / pref, maxVol: Math.max(1, l[1] * (1 + b)) }; }
  if (o.kind === 'transit') return { minFee: TRANSIT.feeRange[0] + (TRANSIT.feeRange[1] - TRANSIT.feeRange[0]) * clamp(1 - (state.relations[o.country] ?? DIPLOMACY.relationStart) / 100, 0, 1) * 0.8, maxYears: TRANSIT.years[1] };
  if (o.kind === 'loan') { const L = LENDERS[o.country]; return { minRate: L.rate * 0.85 * (1.3 - rel / 200), maxAmount: L.max * (1 + b), maxYears: L.years[1] + NEGOTIATION.loanExtraYears, inKind: Object.keys(T.buys) }; }
  return {};
}
// Une offre ne dépasse jamais les limites de celui qui la fait (relation comprise)
function clampToLimits(o) {
  const L = partnerLimits(o);
  if (o.kind === 'buyer') { o.price = Math.min(o.price, L.maxPrice); o.monthly = Math.max(1, Math.min(o.monthly, Math.floor(L.maxVol))); }
  if (o.kind === 'supplier') { o.factor = Math.max(o.factor, L.minFactor); o.monthly = Math.max(1, Math.min(o.monthly ?? L.maxVol, Math.floor(L.maxVol))); }
  return o;
}
// Les conditions actuelles d'une offre, sous la forme d'une demande (le formulaire part de là)
function offerTerms(o) {
  if (o.kind === 'buyer') return { price: o.price, monthly: o.monthly, months: o.months, notice: o.notice ?? DIPLOMACY.noticeMonths };
  if (o.kind === 'supplier') return { factor: o.factor, monthly: o.monthly, months: o.months };
  if (o.kind === 'loan') return { rate: o.rate, amount: o.amount, years: o.years, guarantee: o.guarantee.kind, good: o.guarantee.good || Object.keys(MARKETS[o.country].buys)[0] };
  if (o.kind === 'agreement') return { years: o.years };
  if (o.kind === 'transit') return { fee: o.fee, years: o.years, cap: o.cap || 0 };
  return {};
}
const loanMonthly = (amount, rate, years) => { const i = rate / 12, n = years * 12; return amount * i / (1 - Math.pow(1 + i, -n)); };
// La réponse du partenaire : accepter, revenir avec une autre offre (à ses limites), ou refuser en disant pourquoi
function partnerAnswer(o, ask) {
  const L = partnerLimits(o), gaps = [], terms = { ...ask };
  const gap = (v, label) => { if (v > 1e-6) gaps.push([v, label]); };
  const [nMin, nMax] = NEGOTIATION.noticeMonths, [mMin, mMax] = NEGOTIATION.months;
  if (o.kind === 'buyer') {
    gap((ask.price - L.maxPrice) / L.maxPrice, `prix : au plus ${fmt(L.maxPrice)}`);
    gap((ask.monthly - L.maxVol) / L.maxVol, `volume : au plus ${cargo(o.good, L.maxVol)} par mois`);
    if (!o.renewal) gap(ask.notice > nMax ? 0.1 : ask.notice < nMin ? 0.05 : 0, `préavis : entre ${nMin} et ${nMax} mois`);
    gap(ask.months > mMax || ask.months < mMin ? 0.1 : 0, `durée : entre ${mMin} et ${mMax} mois`);
    terms.price = Math.min(ask.price, L.maxPrice); terms.monthly = Math.max(1, Math.min(ask.monthly, Math.floor(L.maxVol)));
    terms.notice = o.renewal ? 0 : clamp(ask.notice, nMin, nMax); terms.months = clamp(ask.months, mMin, mMax);
  } else if (o.kind === 'supplier') {
    gap((L.minFactor - ask.factor) / L.minFactor, `prix : au moins ${fmt(L.minFactor * 100)} % du prix mondial`);
    gap((ask.monthly - L.maxVol) / L.maxVol, `volume : au plus ${cargo(o.good, L.maxVol)} par mois`);
    gap(ask.months > mMax || ask.months < mMin ? 0.1 : 0, `durée : entre ${mMin} et ${mMax} mois`);
    terms.factor = Math.max(ask.factor, L.minFactor); terms.monthly = Math.max(1, Math.min(ask.monthly, Math.floor(L.maxVol))); terms.months = clamp(ask.months, mMin, mMax);
  } else if (o.kind === 'loan') {
    gap((L.minRate - ask.rate) / L.minRate, `taux : au moins ${pct1(L.minRate)} %`);
    gap((ask.amount - L.maxAmount) / L.maxAmount, `montant : au plus ${fmt(L.maxAmount)}`);
    gap(ask.years > L.maxYears ? 0.1 : 0, `durée : au plus ${fmt(L.maxYears)} ans`);
    if (ask.guarantee === 'inKind' && !L.inKind.includes(ask.good)) gaps.push([1, `${MARKETS[o.country].name} n’achète pas ${ofGood(ask.good)} : pas de remboursement en nature dans ce bien`]);
    terms.rate = Math.max(ask.rate, L.minRate); terms.amount = Math.min(ask.amount, L.maxAmount); terms.years = Math.min(ask.years, L.maxYears);
  } else if (o.kind === 'transit') {
    const [a, b] = TRANSIT.years;
    gap((L.minFee - ask.fee) / L.minFee, `droit de transit : au moins ${fmt(L.minFee * 100)} %`);
    gap(ask.years > b || ask.years < a ? 0.1 : 0, `durée : entre ${a} et ${b} ans`);
    terms.fee = Math.max(ask.fee, L.minFee); terms.years = clamp(ask.years, a, b);
  } else if (o.kind === 'agreement') {
    const [a, b] = NEGOTIATION.agreementYears;
    gap(ask.years > b || ask.years < a ? 0.1 : 0, `durée : entre ${a} et ${b} ans`);
    terms.years = clamp(ask.years, a, b);
  }
  if (!gaps.length) return { verdict: 'accept', terms: ask, gaps };
  const worst = Math.max(...gaps.map(x => x[0]));
  const why = gaps.sort((x, y) => y[0] - x[0]).map(x => x[1]).join(' ; ');
  if (worst > NEGOTIATION.tolerance || (o.round || 0) + 1 >= NEGOTIATION.rounds) return { verdict: 'refuse', why, gaps };
  return { verdict: 'counter', terms, why, gaps };
}
// Appliquer des conditions à une offre (et recalculer ce qui en dépend)
function applyTerms(o, t) {
  if (o.kind === 'buyer') Object.assign(o, { price: t.price, monthly: t.monthly, months: t.months, notice: t.notice });
  else if (o.kind === 'supplier') Object.assign(o, { factor: t.factor, monthly: t.monthly, months: t.months });
  else if (o.kind === 'loan') {
    Object.assign(o, { rate: t.rate, amount: Math.round(t.amount), years: t.years, months: t.years * 12 });
    o.monthly = loanMonthly(o.amount, o.rate, o.years);
    if (t.guarantee === 'inKind') o.guarantee = { kind: 'inKind', good: t.good, price: exportPrice(t.good, o.country) * NEGOTIATION.inKindPrice };
    else if (t.guarantee === 'customs' && o.guarantee.kind !== 'customs') o.guarantee = { kind: 'customs', share: LOANS.customsShare[1] };
    else if (t.guarantee === 'export' && o.guarantee.kind !== 'export') { const g = t.good; o.guarantee = { kind: 'export', good: g, monthly: Math.max(1, Math.round((MARKETS[o.country].buys[g] || [1])[0])), price: exportPrice(g, o.country) * LOANS.exportDiscount }; }
  } else if (o.kind === 'agreement') Object.assign(o, { years: t.years, months: t.years * 12 });
  else if (o.kind === 'transit') Object.assign(o, { fee: t.fee, years: t.years, months: t.years * 12, cap: t.cap || null });
}
// Une demande du joueur, en clair (journal des choix, journal de la négociation)
function askText(o, a) {
  if (!a) return '';
  if (o.kind === 'buyer') return `${cargo(o.good, a.monthly)} par mois à ${fmt(a.price)}, ${fmt(a.months)} mois, préavis ${fmt(a.notice)} mois`;
  if (o.kind === 'supplier') return `${cargo(o.good, a.monthly)} par mois à ${fmt(a.factor * 100)} % du prix mondial, ${fmt(a.months)} mois`;
  if (o.kind === 'loan') return `${fmt(a.amount)} à ${pct1(a.rate)} % sur ${fmt(a.years)} ans`;
  if (o.kind === 'agreement') return `accord sur ${fmt(a.years)} ans`;
  if (o.kind === 'transit') return `transit à ${fmt(a.fee * 100)} % sur ${fmt(a.years)} ans${a.cap ? `, au plus ${fmt(a.cap)} t par mois` : ''}`;
  return '';
}
// Ce que la réponse révèle des limites du partenaire (gardé sur l'offre)
function learnLimits(o, ans) {
  const L = partnerLimits(o), k = o.known = o.known || {};
  for (const [, label] of ans.gaps || []) {
    if (label.startsWith('droit de transit')) k.minFee = L.minFee;
    if (label.startsWith('prix')) { if (o.kind === 'buyer') k.maxPrice = L.maxPrice; else if (o.kind === 'supplier') k.minFactor = L.minFactor; }
    if (label.startsWith('volume')) k.maxVol = L.maxVol;
    if (label.startsWith('taux')) k.minRate = L.minRate;
    if (label.startsWith('montant')) k.maxAmount = L.maxAmount;
    if (label.startsWith('durée') && o.kind === 'loan') k.maxYears = L.maxYears;
  }
}
// La contre-proposition du joueur part chez le partenaire ; son envoyé consulte sa marge de manœuvre, la réponse revient en 1 à 2 semaines
function counterOffer(id, ask) {
  const o = state.offers.find(x => x.id === id);
  if (!o) return 'Offre introuvable.';
  if (o.locked) return 'La négociation est close : le partenaire maintient sa dernière offre.';
  if (o.pending) return 'Une proposition attend déjà sa réponse.';
  const name = MARKETS[o.country].name;
  const r = makeRng(state.seed * 7919 + o.id * 31 + (o.round || 0));
  const [a, b] = NEGOTIATION.answerWeeks;
  const weeks = a + Math.floor(r() * (b - a + 1));
  o.pending = { ask, day: state.day, dueDay: state.day + weeks * 7 };
  o.expiresDay = Math.max(o.expiresDay, o.pending.dueDay + 7); // l'offre ne peut pas expirer avant la réponse
  o.log = o.log || [];
  o.log.push({ round: (o.round || 0) + 1, day: state.day, ask: askText(o, ask), answer: null });
  return `Proposition transmise à ${name} : réponse dans ${fmt(weeks)} semaine${weeks > 1 ? 's' : ''}.`;
}
// Chaque semaine : les réponses arrivées
function negotiationAnswers() {
  for (const o of [...state.offers]) if (o.pending && o.pending.dueDay <= state.day) answerCounter(o);
}
function answerCounter(o) {
  const name = MARKETS[o.country].name, ask = o.pending.ask;
  delete o.pending;
  const ans = partnerAnswer(o, ask);
  learnLimits(o, ans);
  o.round = (o.round || 0) + 1;
  o.history = o.history || [];
  o.log = o.log || [];
  const entry = o.log[o.log.length - 1] || {};
  entry.answerDay = state.day;
  if (ans.verdict === 'accept') {
    applyTerms(o, ask);
    entry.answer = 'accepte'; entry.verdict = 'accept';
    o.history.push(`Tour ${o.round} : ${name} accepte.`);
    addLog(`Négociation avec ${name} : ${name} accepte notre proposition.`);
    const err = acceptOffer(o.id);
    if (err) { entry.answer += ` ; signature impossible : ${err}`; addLog(`Négociation avec ${name} : signature impossible (${err}).`); }
    return;
  }
  if (ans.verdict === 'counter') {
    applyTerms(o, ans.terms);
    entry.answer = `revient avec ${askText(o, offerTerms(o))} (${ans.why})`; entry.verdict = 'counter';
    o.history.push(`Tour ${o.round} : ${name} revient avec une autre offre (${ans.why}).`);
    addLog(`Négociation avec ${name} (tour ${o.round}) : contre-offre — ${ans.why}.`);
    return;
  }
  o.locked = true;
  changeRelation(o.country, NEGOTIATION.failRelation);
  entry.answer = `refuse (${ans.why}) et maintient sa dernière offre`; entry.verdict = 'refuse';
  o.history.push(`Tour ${o.round} : ${name} refuse (${ans.why}) et maintient sa dernière offre.`);
  addLog(`Négociation avec ${name} : refus (${ans.why}). Le partenaire maintient sa dernière offre ; la relation baisse un peu.`);
}
const counterButton = o => o.locked ? '' : o.pending ? `<small class="warn">en attente de réponse (vers le ${shortDate(o.pending.dueDay)})</small>` : button('counter-open', ui.counter === o.id ? 'Négocier…' : 'Contre-proposer', `data-id="${o.id}"`);
// Le formulaire de contre-proposition, sous la ligne de l'offre
function counterFormHtml(o) {
  const t = offerTerms(o), f = (k, v, step = 1, extra = '') => `<input type="number" step="${step}" value="${v}" data-cf="${k}" class="small" ${extra}>`;
  let html = '';
  if (o.kind === 'buyer') html = `Prix ${f('price', Math.round(t.price))} · volume ${f('monthly', Math.round(t.monthly))} ${GOODS[o.good].unit} / mois · durée ${f('months', t.months)} mois · préavis ${f('notice', t.notice)} mois`;
  else if (o.kind === 'supplier') html = `Prix ${f('factor', Math.round(t.factor * 100))} % du prix mondial · volume ${f('monthly', Math.round(t.monthly || 1))} ${GOODS[o.good].unit} / mois · durée ${f('months', t.months)} mois`;
  else if (o.kind === 'loan') html = `Montant ${f('amount', t.amount, 500)} · taux ${f('rate', Math.round(t.rate * 1000) / 10, 0.1)} % · durée ${f('years', t.years)} ans · garantie <select data-cf="guarantee">${[['customs', 'part de la douane'], ['export', 'contrat d’exportation à prix réduit'], ['inKind', 'remboursement en nature']].map(([k, l]) => `<option value="${k}" ${k === t.guarantee ? 'selected' : ''}>${l}</option>`).join('')}</select> en <select data-cf="good">${Object.keys(MARKETS[o.country].buys).concat(['palmOil']).filter((g, i, a) => a.indexOf(g) === i).map(g => `<option value="${g}" ${g === t.good ? 'selected' : ''}>${GOODS[g].name.toLowerCase()}</option>`).join('')}</select>`;
  else if (o.kind === 'agreement') html = `Durée ${f('years', t.years)} ans`;
  else if (o.kind === 'transit') html = `Droit de transit ${f('fee', Math.round(t.fee * 1000) / 10, 0.5)} % · durée ${f('years', t.years)} ans · plafond ${f('cap', t.cap || 0, 10)} t par mois (0 : sans plafond)`;
  return `<tr class="counter"><td colspan="9"><div class="form"><b>Contre-proposition (tour ${fmt((o.round || 0) + 1)} sur ${fmt(NEGOTIATION.rounds)})</b> · ${html} ${button('send-counter', 'Proposer', `data-id="${o.id}"`)} ${button('counter-close', 'Annuler')}</div>`
    + (o.history && o.history.length ? `<small>${o.history.join(' ')}</small>` : '') + '</td></tr>';
}
// Lire le formulaire : les valeurs saisies, aux unités de l'offre
function readCounterForm(o) {
  const v = k => { const el = document.querySelector(`[data-cf="${k}"]`); return el ? el.value : null; };
  const n = k => Number(String(v(k)).replace(',', '.'));
  if (o.kind === 'buyer') return { price: n('price'), monthly: Math.round(n('monthly')), months: Math.round(n('months')), notice: Math.round(n('notice')) };
  if (o.kind === 'supplier') return { factor: n('factor') / 100, monthly: Math.max(1, Math.round(n('monthly'))), months: Math.round(n('months')) };
  if (o.kind === 'loan') return { amount: n('amount'), rate: n('rate') / 100, years: Math.round(n('years')), guarantee: v('guarantee'), good: v('good') };
  if (o.kind === 'agreement') return { years: Math.round(n('years')) };
  if (o.kind === 'transit') return { fee: n('fee') / 100, years: Math.round(n('years')), cap: Math.max(0, Math.round(n('cap'))) };
  return {};
}

function changeRelation(country, delta) {
  state.relations[country] = clamp((state.relations[country] ?? DIPLOMACY.relationStart) + delta, 0, 100);
}
// Chaque mois : livraisons tenues ou non (pénalité, relation), contrats et fournisseurs arrivés à terme
function checkContractsMonth() {
  let penaltiesMonth = 0;
  for (const c of state.contracts) {
    c.lastPenalty = 0;
    const req = requiredVolume(c, state.day - 15) * clamp((c.endDay - (state.day - 30.44)) / 30.44, 0, 1); // le mois qui vient de finir (au prorata s'il s'est terminé en cours de mois)
    if (!req) { c.monthDelivered = 0; continue; }  // préavis : rien n'est encore exigé
    const short = Math.max(0, req - c.monthDelivered);
    if (c.monthDelivered < req * DIPLOMACY.deliveredOk) {
      const penalty = short * c.price * DIPLOMACY.penaltyShare;
      state.penaltiesDue = (state.penaltiesDue || 0) + penalty; // charge courante, payée au paiement de la semaine si la trésorerie le permet
      penaltiesMonth += penalty;
      c.penalties = (c.penalties || 0) + penalty;
      c.lastPenalty = penalty;
      const loss = DIPLOMACY.relationLossMax * short / req;
      state.deliveryHist = state.deliveryHist || {}; state.deliveryHist[c.partner] = [false, ...(state.deliveryHist[c.partner] || [])].slice(0, 12);
      changeRelation(c.partner, -loss);
      addLog(`Livraison manquée pour ${MARKETS[c.partner].name} : ${cargo(c.good, c.monthDelivered)} sur ${fmt(req)} exigés${c.reason ? ` (${c.reason})` : ''}. Pénalité de ${fmt(penalty)} ; la relation se dégrade (−${fmt(loss)}).`);
    } else {
      changeRelation(c.partner, DIPLOMACY.relationGain);
      state.deliveryHist = state.deliveryHist || {}; state.deliveryHist[c.partner] = [true, ...(state.deliveryHist[c.partner] || [])].slice(0, 12);
      const src = feedText(c.good);
      addLog(`Contrat ${MARKETS[c.partner].name} tenu : ${cargo(c.good, c.monthDelivered)} livrés sur ${fmt(req)} exigés${src ? `, venus de ${src}` : ''}.`);
    }
    c.dueMonths = (c.dueMonths || 0) + 1; // régularité du contrat : mois exigés, mois bien livrés
    if (c.monthDelivered >= req * DIPLOMACY.deliveredOk) c.okMonths = (c.okMonths || 0) + 1;
    c.lastMonth = { required: req, delivered: c.monthDelivered, from: feedText(c.good) };
    c.monthDelivered = 0;
  }
  state.lastPenalties = penaltiesMonth;
  state.exportFeed = {}; // la provenance repart de zéro chaque mois
  for (const a of activeAgreements()) {
    const sold = a.lines.filter(l => l.side === 'buy' && (state.agreementSold || {})[a.id + '|' + l.good] >= 0.5)
      .map(l => `${cargo(l.good, state.agreementSold[a.id + '|' + l.good])} (recette ${fmt((state.agreementRevenue || {})[a.id + '|' + l.good] || 0)})`);
    if (sold.length) addLog(`Accord avec ${MARKETS[a.country].name} : excédent vendu ce mois : ${sold.join(', ')}.`);
    for (const l of a.lines) l.lastMonth = (state.agreementSold || {})[a.id + '|' + l.good] || 0;
  }
  state.agreementSold = {};
  state.agreementRevenue = {};
  for (const c of state.contracts.filter(x => x.endDay <= state.day)) { addLog(`Contrat avec ${MARKETS[c.partner].name} arrivé à terme (${GOODS[c.good].name.toLowerCase()}).`); archive('contracts', c, 'arrivé à terme'); }
  state.contracts = state.contracts.filter(x => x.endDay > state.day);
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    if (state.suppliers[country][g].endDay > state.day) continue;
    archive('suppliers', { country, good: g, ...state.suppliers[country][g] }, 'arrivé à terme');
    delete state.suppliers[country][g];
    addLog(`Fin du contrat de fourniture avec ${MARKETS[country].name} (${GOODS[g].name.toLowerCase()}).`);
  }
}
// Chaque mois : un contrat d'achat (« Achat » sous les Contrats) n'attend plus la demande du pays — il part en une seule
// cargaison garantie, du volume convenu, par la Société nationale de distribution (patch : fourniture régulière)
function supplierSuppliesMonth() {
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    const s = state.suppliers[country][g];
    if (s.endDay <= state.day || !(s.monthly > 0)) continue;
    if (!routeOpen(country)) { addLog(`Fourniture mensuelle de ${MARKETS[country].name} (${GOODS[g].name.toLowerCase()}) : pas d’envoi ce mois, la route est fermée${ROUTES[country].mode === 'land' ? ' (poste frontière)' : ''}.`); continue; }
    const err = placeImport(g, Math.round(s.monthly), true, 'snd', country, null, null, { supplierKey: country + '|' + g });
    if (err) addLog(`Fourniture mensuelle de ${MARKETS[country].name} (${GOODS[g].name.toLowerCase()}) : commande impossible (${err}).`);
  }
}

// Résilier avant le terme : le volume restant du mois n'est pas dû, mais la relation en souffre
function endContract(id) {
  const c = state.contracts.find(x => x.id === id);
  if (!c) return;
  state.contracts = state.contracts.filter(x => x !== c);
  archive('contracts', c, 'résilié par Rasi');
  changeRelation(c.partner, -DIPLOMACY.terminationLoss);
  addLog(`Contrat avec ${MARKETS[c.partner].name} résilié (${GOODS[c.good].name.toLowerCase()}) : la relation se dégrade.`);
}

// ================= Boucle hebdomadaire =================
// L'horloge avance d'un jour ; tous les 7 jours, le tick hebdomadaire s'exécute
function advanceDay() {
  // Veille d'une semaine : on garde l'état, pour pouvoir la rejouer si elle s'interrompt sur une erreur
  if ((state.day + 1) % 7 === 0) { tickBackup = JSON.stringify(state); tickStep = 'début de semaine'; }
  state.day += 1;
  deliverArrivals();
  // Journal des choix : un relevé le premier jour de chaque mois, même sans choix du joueur (séries sans trou)
  if (gameDate().getUTCDate() === 1) recordChoice('Relevé mensuel', `relevé du ${shortDate(state.day)}`);
  if (gameDate().getUTCDate() === 1 && gameDate().getUTCMonth() === ANNUAL_PLAN.month) annualPlanOpen();
  if (gameDate().getUTCDate() === 1 && gameDate().getUTCMonth() === 0) { const P = planOf(planYearNow()); if (P && !P.launched) launchAnnualPlan(P); }
  if (state.day % 7 === 0) tick();
  else { renderHud(); renderMap(); }
}

// Reprise après erreur : l'état d'avant la semaine, et l'étape en cours (lus par l'horloge, dans ui.js)
let tickStep = null, tickBackup = null;
function tick() {
  auditMark('between');  //    ce qui a bougé entre deux semaines (décisions du joueur)
  state.week += 1;     // 1. la date a avancé jour par jour : compter la semaine
  const year = gameDate().getUTCFullYear();
  if (state.lastYear && year > state.lastYear) { yearlyChoiceReview(state.lastYear); indexWages(); }
  if (!state.cpiBase) state.cpiBase = basketCost();
  if (gameDate().getUTCDate() <= 7) state.cpiHist = [...(state.cpiHist || []), { day: state.day, v: priceIndex(), w: state.wageIndex || 1 }].slice(-120);
  state.lastYear = year;
  //    les flux de la semaine (douane, quai, ventes…) ont été remis à zéro au dernier paiement
  if (state.gw && Object.keys(state.gw).length) state.goodsHist = [state.gw, ...(state.goodsHist || [])].slice(0, 4);
  state.gw = {};
  rollSales();
  for (const t in state.enterprises) state.enterprises[t].week = emptyAccounts();
  for (const x of state.firms) x.week = emptyAccounts();
  state.snd.week = { sales: 0, cogs: 0, purchases: 0 };
  // Chaque étape est suivie par l'audit de la monnaie : un écart dit où l'argent apparaît ou disparaît
  const steps = [
    ['foundingWeek', foundingWeek],       //    fondation de l'État : ministères fondés à leur date, cérémonies
    ['openScheduledAdmin', openScheduledAdmin], //   administration prévue par le cahier des charges
    ['updateDistricts', updateDistricts], //    districts : un bourg de 1 000 habitants prend les cases autour de lui
    ['updateLabor', updateLabor],         //    marché du travail : postes de l'administration, actifs libres
    ['corpsWeek', corpsWeek],             //    corps des ouvriers : rappels et recrutements, avec un délai
    ['worksCapWeek', worksCapWeek],       //    plafond annuel des Travaux publics : exercice, suspensions et reprises
    ['annualPlanWeek', annualPlanWeek],   //    objectifs annuels : écran du 1er octobre, préparation, démarrage du programme au 1er janvier
    ['startQueued', startQueued],         //    file des Travaux publics : les chantiers en attente démarrent s'il y a de la place
    ['advanceShips', advanceShips],       // 2. navires et caravanes d'importation
    ['immigrate', immigrate],             //    canaux d'immigration, fins de contrat
    ['progressMissions', progressMissions], //  missions commerciales : coût, retour avec des offres
    ['negotiationAnswers', negotiationAnswers], // réponses des partenaires aux contre-propositions
    ['foreignVisits', foreignVisits],     //    missions étrangères venues d'elles-mêmes
    ['roadsWeek', roadsWeek],             //    entretien des routes empierrées
    ['unloadPort', unloadPort],           // 3. déchargement au port
    ['logistics', logistics],             // 4. logistique automatique : besoins, entrepôts, importations, exportations
    ['transportGoods', transportGoods],   //    les charrettes partent
    ['transportWeek', transportWeek],     //    société de transport : charretiers, achats de charrettes
    ['produce', produce],                 // 5. production locale et prospections
    ['domesticPricesWeek', domesticPricesWeek], // prix intérieurs : l'offre locale face à la demande intérieure
    ['researchWeek', researchWeek],       //    recherche : apprentissage, programmes, modernisation des sociétés privées
    ['landWeek', landWeek],               //    espace : poisson qui se reconstitue, indépendants chassés
    ['residenceWeek', residenceWeek],     //    où vivent les gens : chacun va habiter près de son travail
    ['merchantsWeek', merchantsWeek],     //    commerçants : places, entrées et sorties, réassort, prix
    ['households', households],           //    ménages : revenus, panier, achats chez les commerçants
    ['housingWeek', housingWeek],         //    logement : places bâties et entretenues sur l'épargne, abris du quai
    ['vacancies', () => { state.vacancyWeeks = vacancies().total >= 5 ? (state.vacancyWeeks || 0) + 1 : 0; }],
    ['workSites', workSites],             // 6. chantiers
    ['settleStateUse', settleStateUse],   //    rapprochement des stocks et de leurs propriétaires
    ['treasuryAdvances', treasuryAdvances], //  avances du Trésor aux entreprises à court de trésorerie, et remboursements
    ['firmsOverdraft', firmsOverdraft],   //    les sociétés privées à court empruntent à l'épargne
    ['payDividends', payDividends],       //    dividendes du mois
    ['expansionProgramsWeek', expansionProgramsWeek], //  chantiers programmés par les répartitions annuelles, à leur échéance
    ['payAndCollect', payAndCollect],     // 7. dépenses et recettes, dette, arrêt en cascade
  ];
  let cash0 = publicCash();
  for (const [name, fn] of steps) { tickStep = name; fn(); auditMark(name); cash0 = ledgerMark(name, cash0); }
  for (const [name, fn] of [
    ['auditWeek', auditWeek],             //    audit de la monnaie : la semaine, et le mois quand il change
    ['producerCostsWeek', producerCostsWeek], // coût de revient des producteurs (8 dernières semaines) ; courbe des prix
    ['recordStats', recordStats],         //    statistiques de la semaine
    ['alertsWeek', alertsWeek],           //    suivis des alertes (quai saturé, solde négatif)
    ['treasuryDefaultWeek', treasuryDefaultWeek], // défaut du Trésor : pause et Finances à l'entrée d'un épisode
    ['computeCoverage', computeCoverage], //    la couverture suit le budget de l'Intérieur
    ['updateMorale', updateMorale],       //    loyauté des ministères, mécontentement
    ['checkThresholds', checkThresholds], // 8. seuils et dossiers des ministères
    ['recommendationsWeek', recommendationsWeek], // rapports spontanés des ministres (selon leur compétence)
  ]) { tickStep = name; fn(); }
  tickStep = null;     //    la semaine est complète : plus rien à défaire
  tickBackup = null;
  render();            // 9. redessiner
}

// ================= Production locale (exploitations en régie) =================
const facilityById = id => byId(state.facilities, id);
// Intrants d'un atelier : { bien: quantité par unité produite } (la charbonnerie, le bas fourneau, la forge, la briqueterie…)
const inputsOf = def => def.inputs || (def.input ? { [def.input]: def.inputPerOutput } : {});
const isWorkshop = def => !!def.crew;
const crewsOf = (def, staff) => Math.min(...Object.keys(def.crew).map(q => (staff[q] || 0) / def.crew[q]));
const siteOutputMonth = (def, staff = def.start) => isWorkshop(def) ? def.crewOutputMonth * crewsOf(def, staff) : def.perWorkerMonth * (staff.N || 0);
const facilitiesAt = c => state.facilities.filter(f => f.x === c.x && f.y === c.y);
const facilityName = f => `${f.ruin ? 'Friche : ' + FACILITIES[f.type].name.toLowerCase() : FACILITIES[f.type].name} ${cellName(f)}`;
// Postes d'un site selon son niveau d'agrandissement
const maxOf = (f, q) => landCap(f, q, Math.round(FACILITIES[f.type].max[q] * (1 + EXPAND.perLevel * ((f.level || 1) - 1))));
const facilityTemplate = type => Object.keys(PROJECTS).find(k => PROJECTS[k].effect && PROJECTS[k].effect.facility === type);
// Postes d'un site à un niveau donné, avant le plafond de la terre
const rawPosts = (f, q, lvl = f.level || 1) => Math.round(FACILITIES[f.type].max[q] * (1 + EXPAND.perLevel * (lvl - 1)));
// Un site sans emprise (forêt, palmeraie) est borné par la terre de sa case : la palmeraie par ses cueilleurs possibles, la forêt
// par les bûcherons qu'elle nourrit durablement (rotation de 30 ans) ; les sites d'une même case se partagent la terre
// Forêt qu'on peut couper : ce qui n'est pas en réserve (choix fondateur des forêts, Agriculture)
const cuttableHa = c => Math.max(0, forestHa(c) - fxA('forestProtected') * forestHa0(c));
// Coupe durable : en coupes réglées (politique) ou avec la Sylviculture (recherche), une exploitation ne grandit pas au-delà de ce
// que la forêt rend sur sa rotation ; en exploitation libre, tant qu'il reste de quoi couper un an au nouveau niveau (on peut raser la case)
const forestPolicy = f => hasRegrowth(f) ? 'silviculture' : chosenOption('agriculture', 'forets') === 'reglees' ? 'reglees' : 'libre';
function landPostsN(f) {
  if (f.type !== 'palm' && f.type !== 'logging') return Infinity;
  const c = cellOf(f), others = state.facilities.filter(x => x !== f && x.type === f.type && !x.ruin && x.x === f.x && x.y === f.y).reduce((t, x) => t + rawPosts(x, 'N'), 0);
  if (f.type === 'palm') return palmMaxWorkers(c) - others;
  const years = forestPolicy(f) === 'libre' ? EXPAND.forestMinYears : SPACE.forestRotationYears;
  return Math.floor(cuttableHa(c) / years / Math.max(1e-9, haPerLogger(f))) - others;
}
// Le niveau suivant ne sert que si le niveau actuel n'a pas déjà tous les postes que la terre permet (null s'il sert, sinon pourquoi)
function landLevelBlock(f, lvl = f.level || 1) {
  const cap = landPostsN(f);
  if (rawPosts(f, 'N', lvl) < cap) return null;
  if (f.type === 'palm') return `La palmeraie de la case (${fmt(palmHa(cellOf(f)))} ha) ne fait vivre que ${fmt(Math.max(0, cap))} cueilleurs pour ce site : il les a déjà.`;
  const c = cellOf(f), pol = forestPolicy(f), ha = `${fmt(cuttableHa(c))} ha${fxA('forestProtected') ? ' hors réserve' : ''}`;
  return pol === 'libre' ? `La forêt qui reste sur la case (${ha}) ne donnerait plus un an de coupe à d’autres bûcherons : ce site en a déjà ${fmt(rawPosts(f, 'N', lvl))}.`
    : `La forêt de la case (${ha}) ne rend durablement que ${fmt(Math.max(0, cap))} bûcherons pour ce site (rotation de ${fmt(SPACE.forestRotationYears)} ans, ${pol === 'reglees' ? 'coupes réglées' : 'sylviculture'}) : il les a déjà.`;
}
// Niveau maximal d'un type de site (EXPAND.maxLevelByType) ; un site sur gisement ne dépasse pas non plus ce que la taille du gisement permet
const typeMaxLevel = t => EXPAND.maxLevelByType[t] ?? EXPAND.maxLevel;
const depositMaxLevel = f => { const tpl = PROJECTS[facilityTemplate(f.type)], c = cellOf(f); const size = ['limestone', 'iron', 'clay'].includes(tpl.site) && (c.foundSize || c.depositSize); return size ? DEPOSIT_SIZES[size].maxLevel : Infinity; };
// Taille du bâtiment (design v3) : prévu pour 10 niveaux (typeMaxLevel), 5 places de plus par extension bâtie (f.ext)
const buildingSize = f => typeMaxLevel(f.type) + BUILDING.extensionPlaces * (f.ext || 0);
const siteMaxLevel = f => Math.min(buildingSize(f), depositMaxLevel(f));
// Entrepôts et docks d'un port : le même bâtiment de 10 niveaux (docks : 1 + agrandissements), 5 de plus par extension (w.ext)
const whLevel = w => isPortDepot(w) ? (w.annexes || 0) + 1 : w.level || 1;
const whBuildingSize = w => WAREHOUSE_EXPAND.maxLevel + BUILDING.extensionPlaces * (w.ext || 0);
// Un chantier (matériaux et travail) : son coût aux prix de la Société nationale et aux salaires, sa durée minimale en mois
const specCost = s => Object.entries(s.materials).reduce((t, [m, q]) => t + q * sndPrice(m), 0) + Object.entries(s.labor).reduce((t, [q, l]) => t + l.monthMen * WAGES[q], 0);
const specMonths = s => Math.max(0, ...Object.values(s.labor).map(l => l.monthMen / Math.max(1, l.max)));
const cloneSpec = s => ({ materials: { ...s.materials }, labor: JSON.parse(JSON.stringify(s.labor)) });
// La pierre d'un bâtiment (BUILDING.stone) : briques sur une case de ville (bourg officiel ou capitale), calcaire dans la campagne ;
// les chantiers sont écrits en calcaire, converti à valeur égale au prix mondial
const urbanCell = c => !!c && (isCapital(c) || townsAt(c).length > 0);
function stoneSpec(s, c) {
  const out = cloneSpec(s), { urban, rural } = BUILDING.stone, q = out.materials[rural] || 0;
  if (!q || !urbanCell(c)) return out;
  delete out.materials[rural];
  out.materials[urban] = (out.materials[urban] || 0) + Math.ceil(q * GOODS[rural].importPrice / GOODS[urban].importPrice - 1e-9);
  return out;
}
// Un chantier de bâtiment prend la pierre de sa case tant qu'il n'est pas commandé (brouillon, programme) : p.stoneT garde
// son calcaire de campagne, pour pouvoir changer de lieu
function placeStone(p) {
  if (!p || p.stoneT === undefined || !['draft', 'planned'].includes(p.status)) return;
  const { urban, rural } = BUILDING.stone, m = { ...p.materials };
  delete m[rural]; delete m[urban];
  if (p.stoneT > 0) m[rural] = p.stoneT;
  p.materials = stoneSpec({ materials: m, labor: {} }, cellAt(p.x, p.y)).materials;
  p.consumed = Object.fromEntries(Object.keys(p.materials).map(g => [g, (p.consumed || {})[g] || 0]));
}
// Ce qui vient ensuite pour un site : un niveau (prix fixe), une extension quand le bâtiment est plein, ou rien (et pourquoi)
function nextGrowth(f) {
  const lvl = f.level || 1, tpl = PROJECTS[facilityTemplate(f.type)], size = buildingSize(f);
  if (lvl >= depositMaxLevel(f)) return { why: `Le gisement est ${DEPOSIT_SIZES[cellOf(f).foundSize || cellOf(f).depositSize].name} : ce site ne peut pas dépasser le niveau ${fmt(depositMaxLevel(f))}.` };
  { const why = landLevelBlock(f, lvl); if (why) return { why }; }
  { const extra = siteHa(f.type, lvl + 1) - siteHa(f.type, lvl); if (extra > freeHa(cellOf(f)) + 1e-9) return { why: `Pas assez de terre libre pour agrandir : ${fmt(freeHa(cellOf(f)))} ha libres, il en faut ${fmt(extra)}.` }; }
  if (lvl >= size) return { kind: 'extension', base: tpl.extensionSpec, spec: stoneSpec(tpl.extensionSpec, cellOf(f)), name: `Extension : ${facilityName(f)} (niveaux ${fmt(size + 1)} à ${fmt(size + BUILDING.extensionPlaces)})` };
  return { kind: 'level', base: tpl.levelSpec, spec: stoneSpec(tpl.levelSpec, cellOf(f)), name: `Agrandissement : ${facilityName(f)} (niveau ${fmt(lvl + 1)})` };
}
function warehouseGrowth(w) {
  const lvl = whLevel(w), size = whBuildingSize(w), tpl = PROJECTS.warehouse, docks = isPortDepot(w);
  if (lvl >= size) return { kind: 'extension', base: tpl.extensionSpec, spec: stoneSpec(tpl.extensionSpec, cellOf(w)), name: docks ? `Extension des docks : ${w.name} (${fmt(BUILDING.extensionPlaces)} agrandissements de plus)` : `Extension : ${w.name} (niveaux ${fmt(size + 1)} à ${fmt(size + BUILDING.extensionPlaces)})` };
  return { kind: 'level', base: tpl.levelSpec, spec: stoneSpec(tpl.levelSpec, cellOf(w)), name: docks ? `Agrandissement des docks : ${w.name} (+${fmt(WAREHOUSE.capacityT)} t)` : `Agrandissement : ${w.name} (niveau ${fmt(lvl + 1)})` };
}
// Le chantier d'agrandissement d'un entrepôt ou des docks (niveau, ou extension si le bâtiment est plein), sans le lancer
function warehouseGrowthRecord(w) {
  const g = warehouseGrowth(w);
  return { type: 'expand', name: g.name, ministry: PROJECTS.warehouse.ministry, x: w.x, y: w.y, ...cloneSpec(g.spec), stoneT: g.base.materials[BUILDING.stone.rural] || 0, warehouseId: w.id, ...(g.kind === 'extension' ? { extension: true } : {}) };
}
// Agrandir un port initial : un chantier sur le port même
function expandPort(P) {
  if (portLevel(P) !== 'port') return portLevel(P) === 'extended' ? 'Ce port est déjà agrandi.' : 'Il faut d’abord un port initial (le chantier « Port »).';
  if (state.projects.some(p => p.type === 'portExpand' && p.x === depotById(P.depotId).x && p.y === depotById(P.depotId).y && ['active', 'queued'].includes(p.status))) return 'Un agrandissement de ce port est déjà en cours.';
  const d = depotById(P.depotId), tpl = PROJECTS.portExpand;
  const p = newProjectRecord({ type: 'portExpand', name: `Agrandissement : ${d.name}`, ministry: tpl.ministry, x: d.x, y: d.y,
    materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) });
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}
// Agrandir un entrepôt ou les docks : un niveau à prix fixe (BUILDING), une extension de 5 places au-delà de 10 ; la capacité de départ s'ajoute à chaque niveau
function expandWarehouse(w) {
  if (state.projects.some(p => p.type === 'expand' && p.warehouseId === w.id && ['active', 'queued'].includes(p.status))) return 'Un agrandissement de cet entrepôt est déjà en cours.';
  const p = newProjectRecord(warehouseGrowthRecord(w)); // un niveau à prix fixe, ou une extension de 5 places si le bâtiment est plein
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}
// Chantier d'agrandissement (design v3) : un niveau à prix fixe (PROJECTS[type].levelSpec) ; bâtiment plein, une extension de
// 5 places (extensionSpec, la moitié du bâtiment) ; le gisement, la forêt, la palmeraie et la terre libre bornent toujours
// byEnt : l'entreprise publique agrandit elle-même, sur ses bénéfices (doctrine mixte, programme d'expansion) ; sinon c'est l'État
function createExpansion(f, byEnt = false) {
  const lvl = f.level || 1;
  if (!f.firm && !byEnt && fxS('entDoctrine') === 'mixte') return 'Doctrine industrielle (Économie), mixte : ce sont les entreprises publiques qui montent leurs sites de niveau, sur leurs bénéfices ; vous pouvez bâtir de nouveaux sites (catalogue des chantiers) et fixer le plancher d’effectif.';
  if (!f.firm && !fxS('publicLevels', true)) return 'Doctrine industrielle (Économie), initiative privée : les sites publics ne grandissent plus.';
  if (state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && ['active', 'queued'].includes(p.status))) return 'Un agrandissement de ce site est déjà en cours.';
  const g = nextGrowth(f);
  if (!g.kind) return g.why;
  const tpl = PROJECTS[facilityTemplate(f.type)];
  const p = newProjectRecord({ type: 'expand', name: g.name, ministry: tpl.ministry, x: f.x, y: f.y, ...cloneSpec(g.spec), stoneT: g.base.materials[BUILDING.stone.rural] || 0, facilityId: f.id, ...(g.kind === 'extension' ? { extension: true } : {}) });
  if (f.firm) { p.private = true; p.firmId = f.firm; p.name += ' (privé)'; }
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}

// Le chantier achevé devient une exploitation : son dépôt garde ce qui reste du chantier
function openFacility(p, type) {
  const def = FACILITIES[type];
  for (const r of friches().filter(x => x.type === type && x.x === p.x && x.y === p.y)) removeFacility(r); // la friche est déblayée
  const d = depotById(p.depotId);
  const f = { id: state.nextId++, type, x: p.x, y: p.y, depotId: d.id, wanted: { ...def.start }, workers: {}, lastOutput: 0, totalOutput: 0, blockers: [], openDay: state.day,
    staffMin: 0 }; // plancher de l'État : aucun tant que le joueur n'en fixe pas (l'effectif de départ bloquait toute baisse, d'où la crise des vivres)
  for (const q in def.max) f.workers[q] = 0;
  // Le dépôt du port garde son nom ; un dépôt partagé par plusieurs exploitations prend un nom commun
  const shared = state.facilities.some(o => o.depotId === d.id);
  if (d.id !== state.port.depotId && d.id !== (state.border || {}).depotId) d.name = shared ? `Exploitations ${cellName(f)}` : facilityName(f);
  state.facilities.push(f);
  const comp = siteHa(type) * fxA('compensationPerHa'); // régime foncier (Intérieur) : indemnité aux cultivateurs, par hectare d'emprise
  if (comp > 0) { if (p.firmId) { const x = firmById(p.firmId); x.cash -= comp; toHH('profits', comp, 'compensation'); } else state.pendingOther += comp;
    addLog(`${facilityName(f)} : ${fmt(comp)} d’indemnités versées aux occupants des terres.`); }
  if (p.firmId) {
    const firm = firmById(p.firmId);
    f.firm = firm.id;
    firm.facilityId = f.id;
    addLog(`${firm.name} ouvre son site en ${cellName(f)}, sur un prêt de l’épargne de ${fmt(firm.loan)}.`);
    return;
  }
  // L'entreprise publique du thème reçoit du Trésor son fonds de roulement : trois mois de salaires du site
  const ent = enterpriseFor(type);
  const capital = Object.entries(def.start).reduce((s, [q, n]) => s + n * WAGES[q], 0) * ENTERPRISE.capitalMonths;
  ent.cash += capital;
  ent.capital += capital;
  state.pendingCapital += capital;
  addLog(`${facilityName(f)} ouverte, rattachée à l’entreprise ${ENTERPRISES[type].name} (capital versé par le Trésor : ${fmt(capital)}).`);
}

// ---------- Ventes par produit (Commerce) ----------
// Ce que les producteurs (entreprises publiques, sociétés privées) produisent et vendent : à l'intérieur (État, Société,
// entreprises, commerçants) ou à l'étranger (par pays), quantités et recettes, par semaine et par mois.
const salesOf = g => { const S = state.sales = state.sales || {}; return S[g] = S[g] || { week: {}, month: {}, lastWeek: {}, lastMonth: {}, unsoldHist: [] }; };
function recordSale(g, qty, amount, kind, partner = null) {
  if (!(qty > 1e-9)) return;
  const x = salesOf(g);
  for (const r of [x.week, x.month]) {
    r[kind + 'Q'] = (r[kind + 'Q'] || 0) + qty;
    r[kind + 'V'] = (r[kind + 'V'] || 0) + amount;
    if (partner) { r.by = r.by || {}; r.by[partner] = (r.by[partner] || 0) + qty; }
  }
}
function recordOutput(g, qty) { const x = salesOf(g); x.week.prodQ = (x.week.prodQ || 0) + qty; x.month.prodQ = (x.month.prodQ || 0) + qty; }
// Début de semaine : la semaine écoulée devient « dernière semaine » ; l'invendu des producteurs est relevé.
// Un stock qui monte six semaines de suite sans presque rien vendre déclenche une alerte.
function rollSales() {
  for (const g in state.sales || {}) {
    const x = state.sales[g];
    x.lastWeek = x.week; x.week = {};
    const unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    x.unsoldHist = [unsold, ...(x.unsoldHist || [])].slice(0, 8);
    const h = x.unsoldHist, rising = h.length >= 7 && h.slice(0, 6).every((v, i) => v > h[i + 1] + 0.01);
    const sold = (x.lastWeek.domesticQ || 0) + (x.lastWeek.exportQ || 0), made = x.lastWeek.prodQ || 0;
    const was = x.piling;
    x.piling = rising && made > 0 && sold < made * 0.25;
    if (x.piling && !was) addLog(`Commerce : le stock ${ofGood(g)} s’accumule sans se vendre (${qtyLabel(g, unsold)} invendus). Trouver un acheteur (accord, contrat) ou réduire les effectifs.`);
  }
}
function rollSalesMonth() { for (const g in state.sales || {}) { const x = state.sales[g]; x.lastMonth = x.month; x.month = {}; } }

// ---------- Société nationale de distribution ----------
const sndNew = () => ({ cash: 0, capital: 0, stock: {}, avg: {}, week: { sales: 0, cogs: 0, purchases: 0 }, cum: { sales: 0, cogs: 0, purchases: 0 },
  monthMargin: 0, dividends: 0, advance: 0, recapitalized: 0 });
// Prix de vente de la Société : coût rendu au dépôt (prix mondial, fret, douane, transport terrestre) plus sa marge
const sndPrice = (g, d = null) => { const b = !GOODS[g].exportOnly && bestRoute(g, d || portDepot()); return (b ? b.cost : marketPrice(g)) * (1 + DISTRIBUTION.margin) * (1 - ((((state.snd && state.snd.clearance) || {})[g]) || 0)); };
// La Société vend une quantité de son stock : encaisse, sort le coût moyen du stock
function sndSell(g, qty, d = null) {
  const snd = state.snd;
  qty = Math.min(qty, snd.stock[g] || 0);
  if (qty <= 1e-9) return 0;
  const amount = qty * sndPrice(g, d);
  snd.stock[g] -= qty;
  snd.cash += amount;
  sndDetail('Ventes', amount); sndDetail('Coût des ventes (au prix d’achat)', -qty * (snd.avg[g] || marketPrice(g)));
  snd.soldWeek = snd.soldWeek || {}; snd.soldWeek[g] = (snd.soldWeek[g] || 0) + qty;
  for (const k of ['week', 'cum']) { snd[k].sales += amount; snd[k].cogs += qty * (snd.avg[g] || marketPrice(g)); }
  return amount;
}
// La Société reçoit des marchandises (importées, ou apportées) : son coût moyen se met à jour
function sndReceive(g, qty, unitCost) {
  const snd = state.snd, have = snd.stock[g] || 0;
  snd.avg[g] = (have * (snd.avg[g] || unitCost) + qty * unitCost) / Math.max(1e-9, have + qty);
  snd.stock[g] = have + qty;
}
// Quelqu'un prend un bien dans un dépôt : il l'achète d'abord aux producteurs qui l'ont mis en stock (prix du marché),
// puis à la Société (son prix). Aucun transfert n'est gratuit. Renvoie ce que l'acheteur paie.
function buyGoods(g, qty, d = null, buyer = null) {
  if (qty <= 0 || GOODS[g].well) return 0;
  addDomesticDemand(g, qty);
  let left = qty, paid = 0;
  for (const seller of sellersOf(g)) {
    if (seller === buyer || left <= 1e-9) continue;
    const take = Math.min(left, seller.unsold[g] || 0);
    if (take <= 0) continue;
    seller.unsold[g] -= take;
    noteSold(seller, g, take);
    entSale(seller, take * marketPrice(g));
    recordSale(g, take, take * marketPrice(g), 'domestic');
    paid += take * marketPrice(g);
    left -= take;
  }
  if (left > 1e-9) {
    const fromSnd = Math.min(left, state.snd.stock[g] || 0);
    paid += sndSell(g, fromSnd, d);
    left -= fromSnd;
    if (left > 1e-6) paid += left * sndPrice(g, d); // reste sans propriétaire connu : facturé par la Société quand même
    if (left > 1e-6) { state.snd.cash += left * sndPrice(g, d); state.snd.week.sales += left * sndPrice(g, d); state.snd.cum.sales += left * sndPrice(g, d); }
  }
  return paid;
}
// Création de la Société : capital en argent versé par le Trésor, et apport des stocks que l'État détenait déjà
function createDistribution() {
  state.snd = sndNew();
  const cash = Math.round(Math.max(0, state.treasury) * DISTRIBUTION.capitalShare);
  state.snd.cash = cash;
  state.snd.capital = cash;
  state.treasury -= cash;
  let inKind = 0;
  for (const g in GOODS) {
    if (GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
    const owned = sellersOf(g).reduce((t, e) => t + (e.unsold[g] || 0), 0);
    const free = physicalStock(g) - owned;
    if (free > 0.01) { sndReceive(g, free, marketPrice(g)); inKind += free * marketPrice(g); }
  }
  state.snd.capital += inKind;
  state.snd.inKind = inKind;
  return inKind;
}

// ---------- Entreprises publiques : trésorerie, invendus, comptes ----------
const emptyAccounts = () => ({ output: 0, valued: 0, sales: 0, wages: 0, inputs: 0, transport: 0, wear: 0 });
function enterpriseFor(type) {
  if (!state.enterprises[type]) state.enterprises[type] = { type, cash: 0, capital: 0, unsold: {}, week: emptyAccounts(), cum: emptyAccounts(), monthMargin: 0, dividends: 0, subsidies: 0, unpaid: false, leader: makeLeader(true) };
  return state.enterprises[type];
}
// L'entreprise qui produit ce bien (une par bien dans le prototype)
const enterpriseOf = g => { const t = Object.keys(FACILITIES).find(k => FACILITIES[k].output === g); return t ? state.enterprises[t] : null; };
// Tous ceux qui vendent un bien produit ici : l'entreprise publique du thème, puis les sociétés privées
const sellersOf = g => [enterpriseOf(g), ...(state.firms || []).filter(x => FACILITIES[x.type].output === g)].filter(Boolean);
const firmById = id => byId(state.firms, id);
// Le compte d'un site : sa société privée, sinon l'entreprise publique de son thème
const entOf = f => f.firm ? firmById(f.firm) : enterpriseFor(f.type);
const publicSites = type => state.facilities.filter(f => f.type === type && !f.firm);
const margin = a => a.sales - a.wages - a.inputs - a.transport - a.wear;
// Une vente encaissée par l'entreprise
// Ventes en quantité d'un producteur (marché intérieur, État, commerçants, exportations), pour sa couverture
const noteSold = (e, g, q) => { if (!e || !(q > 0)) return; const w = e.soldWk = e.soldWk || {}; w[g] = (w[g] || 0) + q; };
function entSale(ent, amount) {
  ent.cash += amount;
  ent.week.sales += amount;
  ent.cum.sales += amount;
}
// Une charge payée par l'entreprise (salaires, intrants, transport, usure)
function entCost(ent, kind, amount) {
  ent.cash -= amount;
  ent.week[kind] += amount;
  ent.cum[kind] += amount;
}
// Un intrant consommé : pris d'abord à l'entreprise qui le produit (vente entre entreprises), sinon au stock de l'État (cession)
// Entre entreprises publiques, au prix de cession : coût de revient du vendeur plus une marge, au plus le prix du marché
// Aucun transfert gratuit : tout bien qui change de compte est vendu au prix du marché (ou au prix de la Société de distribution)
function buyInput(ent, g, qty, kind = 'inputs', d = null) {
  if (qty <= 0) return;
  gflow(g, 'inputs', qty);
  entCost(ent, kind, buyGoods(g, qty, d, ent));
}

// Place qu'un entrepôt accorde à la production des sites (t) : sa place libre ; au port, seulement jusqu'à une part de sa
// capacité moins la réserve des navires (LOGISTICS.portShipReserve) ; un bien attendu à l'export passe sans réserve
const exportBound = g => (state.contracts || []).some(c => c.good === g && requiredVolume(c) > (c.monthDelivered || 0) + 1e-6)
  || activeAgreements().some(a => routeOpen(a.country) && a.lines.some(l => l.good === g && l.side === 'buy'));
const portReserveT = w => Math.min(LOGISTICS.portShipReserve * IMPORT.shipCapacityT, capacityOf(w) * LOGISTICS.portReserveMaxShare);
const outputRoom = (w, g) => isPortDepot(w) && !(g && (exportBound(g) || exportsGood(portAt(w), g))) ? Math.max(0, capacityOf(w) - portReserveT(w) - stockTons(w) - incomingTons(w)) : freeSpace(w);
// Vocation d'un entrepôt (Transports › Entrepôts) : polyvalent ; collecte (il reçoit la production des sites, sans réserves) ;
// distribution (ses réserves servent chantiers, camps et ateliers ; il ne reçoit pas la production) ; dédié (les biens cochés seulement).
// Les besoins des chantiers, camps et ateliers installés dans l'entrepôt passent toujours. Un port suit sa propre vocation.
const whVocationOf = w => w.vocation || 'mixed';
const whAccepts = (w, g, kind) => { if (portAt(w)) return true; const v = whVocationOf(w);
  return v === 'mixed' || (v === 'collect' ? kind === 'output' : v === 'distrib' ? kind === 'reserve' : (w.goods || []).includes(g)); };
// Un entrepôt reçoit-il la production des sites ? Un port est un lieu de transit : il ne garde pas la production du pays,
// sauf un port d'export pour les biens qu'il exporte ; un entrepôt : selon sa vocation
const takesOutput = (w, g) => { const P = portAt(w); return P ? exportsGood(P, g) : whAccepts(w, g, 'output'); };
function setWarehouseVocation(id, vocation, good = null, on = true) {
  const w = depotById(id);
  if (!w || !w.warehouse || portAt(w)) return 'Cet entrepôt n’existe plus.';
  if (good) { const set = new Set(w.goods || []); if (on) set.add(good); else set.delete(good); w.goods = [...set]; }
  else w.vocation = WAREHOUSE_VOCATIONS[vocation] ? vocation : 'mixed';
  return null;
}
// Tampon d'un site primaire (SITE_BUFFER) : 3 mois de sa production à plein effectif, à son niveau
const bufferedSite = f => SITE_BUFFER.types.includes(f.type);
const siteBufferT = f => { const def = FACILITIES[f.type]; return SITE_BUFFER.months * def.perWorkerMonth * maxOf(f, 'N') * GOODS[def.output].tons; };
const depotBufferT = (d, g) => state.facilities.reduce((t, f) => t + (f.depotId === d.id && bufferedSite(f) && FACILITIES[f.type].output === g ? siteBufferT(f) : 0), 0);
// Stockage d'un site (SITE_STORAGE_T) : il ne compte que ce que les autres sites de son dépôt produisent (ni le tampon des sites
// primaires, ni les matériaux des chantiers)
const siteStockTons = d => { const fs = state.facilities.filter(f => f.depotId === d.id), out = new Set(fs.map(f => FACILITIES[f.type].output));
  for (const f of fs) if (bufferedSite(f)) out.delete(FACILITIES[f.type].output);
  return Object.entries(d.stock).reduce((t, [g, q]) => t + (out.has(g) && !GOODS[g].well ? Math.max(0, q) * GOODS[g].tons : 0), 0); };
// Où va la production : à l'entrepôt le plus proche qui a de la place ; si aucun n'en a, elle reste sur le site
// (stockage du site, puis arrêt) : un entrepôt plein refuse, il ne déborde plus
function outputDestination(f) {
  const near = byDistanceFrom(depotById(f.depotId), warehouses());
  const g = FACILITIES[f.type].output;
  return near.find(w => (w.id === f.depotId && !portAt(w)) || (takesOutput(w, g) && outputRoom(w, g) >= 1)) || depotById(f.depotId);
}

// 5. Production : les exploitations prennent leurs ouvriers en premier, produisent, expédient
function produce() {
  state.weekProdWages = 0;
  state.facilityWorkers = { N: 0, Q: 0 };
  state.techIdle = {};
  const free = { ...state.workforce };
  for (const f of state.facilities) {
    const def = FACILITIES[f.type];
    const d = depotById(f.depotId);
    if (f.ruin) { for (const q in f.workers) f.workers[q] = 0; f.lastOutput = 0; f.blockers = ['friche : société en faillite']; continue; }
    const ent = entOf(f);
    f.blockers = [];
    // Salaires impayés (subvention refusée) : les ouvriers sont partis
    if (ent.unpaid && ent.cash <= 0) f.blockers.push('salaires impayés : les ouvriers sont partis (subvention refusée)');
    if (ent.unpaid && ent.cash > 0) ent.unpaid = false;
    // Chômage technique : un atelier sans intrants depuis 2 semaines a renvoyé ses ouvriers dans la réserve ;
    // ils reviennent quand une semaine d'intrants est sur place, s'ils sont encore disponibles
    const insMonth = isWorkshop(def) ? Object.entries(inputsOf(def)) : [];
    const weekNeed = siteOutputMonth(def, f.wanted) / WEEKS_PER_MONTH;
    const inputWeeks = insMonth.length && weekNeed > 0 ? Math.min(...insMonth.map(([g, per]) => (d.stock[g] || 0) / per)) / weekNeed : Infinity;
    if (f.techIdle && inputWeeks >= 1) { f.techIdle = false; f.noInputWeeks = 0; addLog(`${facilityName(f)} : les intrants sont là, les ouvriers en chômage technique sont rappelés.`); }
    if (f.techIdle) {
      for (const q in def.max) { f.workers[q] = 0; state.techIdle[q] = (state.techIdle[q] || 0) + Math.min(f.wanted[q] || 0, maxOf(f, q)); }
      f.blockers.push(`chômage technique : pas d’intrants (${insMonth.map(([g]) => ofGood(g).replace(/^d(e |’)/, '')).join(', ')})`);
      f.lastOutput = 0;
      continue;
    }
    // Un poste est pourvu par les habitants de la case ou des 8 voisines ; au-delà, il faut un bourg, un hameau ou un camp
    if (!livableNear(cellOf(f))) {
      for (const q in def.max) f.workers[q] = 0;
      f.blockers.push('aucun lieu où habiter à moins d’une case : garder le camp du chantier (hameau) ou bâtir un bourg à côté');
      f.lastOutput = 0;
      continue;
    }
    if (f.type === 'logging' && forestHa(cellOf(f)) < 0.01) {
      for (const q in def.max) f.workers[q] = 0;
      f.blockers.push('forêt épuisée : la case est défrichée (la sylviculture la fait repousser)');
      f.lastOutput = 0;
      continue;
    }
    for (const q in def.max) {
      f.workers[q] = ent.unpaid ? 0 : Math.floor(Math.max(0, Math.min(f.wanted[q] || 0, maxOf(f, q), free[q] || 0)) + 1e-9);
      free[q] -= f.workers[q];
      state.facilityWorkers[q] += f.workers[q];
      if (!ent.unpaid && (f.wanted[q] || 0) > f.workers[q]) f.blockers.push(`${fmtP((f.wanted[q] || 0) - f.workers[q])} ouvriers ${q} manquent`);
    }
    // Outils : chaque ouvrier en use un peu ; sans outils sur le site, le rendement baisse
    const crew = Object.values(f.workers).reduce((s, n) => s + n, 0);
    const wear = crew * ENTERPRISE.toolWearPerWorkerMonth / WEEKS_PER_MONTH;
    const toolsUsed = Math.min(wear, d.stock.tools || 0);
    d.stock.tools = (d.stock.tools || 0) - toolsUsed;
    buyInput(ent, 'tools', toolsUsed, 'wear', d);
    const toolFactor = wear > 0 && toolsUsed < wear - 1e-9 ? ENTERPRISE.noToolsOutput + (1 - ENTERPRISE.noToolsOutput) * toolsUsed / wear : 1;
    if (toolFactor < 1) f.blockers.push(`outils usés : rendement à ${fmt(toolFactor * 100)} %`);
    // Le site n'a qu'un petit stockage : plein, il attend que les charrettes de l'entrepôt viennent chercher
    // Place pour la production : dans un entrepôt, celle qu'il accorde à la production (au port, sa part : le reste attend
    // les navires). Sur un site, son stockage, où un atelier libère la place de ses intrants (seul compte ce qu'il ajoute en
    // tonnes) ; s'il en retire (fosse de sciage), il travaille tant que le stockage du site n'est pas plein
    const netT = GOODS[def.output].tons - (isWorkshop(def) ? Object.entries(inputsOf(def)).reduce((t, [g, per]) => t + per * GOODS[g].tons, 0) : 0);
    // Un site primaire a son propre tampon (3 mois de production) : il ne s'arrête que s'il est plein
    const bufT = !d.warehouse && bufferedSite(f) ? depotBufferT(d, def.output) : 0;
    const room = d.warehouse ? outputRoom(d, def.output) / GOODS[def.output].tons
      : bufT ? Math.max(0, bufT - Math.max(0, d.stock[def.output] || 0) * GOODS[def.output].tons) / GOODS[def.output].tons
      : netT > 1e-9 ? Math.max(0, SITE_STORAGE_T - siteStockTons(d)) / netT : siteStockTons(d) < SITE_STORAGE_T ? Infinity : 0;
    const store = bufT ? `tampon du site plein (${fmt(bufT)} t, ${fmt(SITE_BUFFER.months)} mois de production)` : `stockage du site plein (${fmt(SITE_STORAGE_T)} t)`;
    const full = () => f.blockers.push(d.warehouse ? `${d.name} plein${isPortDepot(d) ? ` (le port garde ${fmt(portReserveT(d))} t libres pour décharger les navires)` : ''} : la production attend que le stock se vende`
      : warehouses().some(w => takesOutput(w, def.output) && outputRoom(w, def.output) >= 1) ? `${store} : en attente des charrettes de l’entrepôt`
      : `${store} et aucun entrepôt n’a de place : la production attend que le stock se vende`);
    let out;
    const tk = techEffects(f);
    tk.output *= leaderFactor(ent) * healthFactorAt(cellOf(f)) * trainingFactor(f);
    if (trainingFactor(f) < 1) f.blockers.push(`formation des ouvriers (modernisation) : production −${fmt(RESEARCH.trainingCut * 100)} % jusqu’au ${shortDate(trainingUntil(f))}`);
    if (isWorkshop(def)) {
      // Transformation : par équipe type, dans la limite du plus rare des intrants disponibles sur place
      const crews = crewsOf(def, f.workers);
      const byLabor = crews * def.crewOutputMonth / WEEKS_PER_MONTH * toolFactor * tk.output;
      const ins = Object.entries(inputsOf(def)).map(([g, per]) => [g, per * (tk.inputs[g] || 1)]);
      const byInput = Math.min(...ins.map(([g, per]) => (d.stock[g] || 0) / per));
      out = Math.min(byLabor, byInput, room);
      if (room < Math.min(byLabor, byInput) - 1e-9) full();
      for (const [g, per] of ins) {
        if ((d.stock[g] || 0) / per < byLabor - 1e-9) {
          f.blockers.push(`manque ${ofGood(g)} (${qtyLabel(g, d.stock[g] || 0)} sur place)`);
          const sh = state.wk.short = state.wk.short || {}; sh[g] = (sh[g] || 0) + (byLabor - (d.stock[g] || 0) / per) * per; addDomesticDemand(g, (byLabor - (d.stock[g] || 0) / per) * per);
        }
      }
      for (const [g, per] of ins) {
        d.stock[g] = (d.stock[g] || 0) - out * per;
        buyInput(ent, g, out * per, 'inputs', d);
      }
    } else {
      out = (f.workers.N || 0) * def.perWorkerMonth / WEEKS_PER_MONTH * toolFactor * tk.output;
      const cf = cellOf(f);
      if (f.type === 'fishery') {
        const y = fishYield(cf); f.fishCapped = false;
        if (y < 0.99) f.blockers.push(`poisson raréfié : la pêche rend ${fmt(y * 100)} % (surpêche)`);
        out *= y;
        if (fishRestNow()) { out = 0; f.fishCapped = true; f.blockers.push('repos biologique : la pêche est fermée en octobre (les pêcheurs sont payés)'); }
        else if (fxA('fishQuota') > 0 && out > 0) {
          // Quota : la part de la pêcherie dans la prise permise de la case ; les gardes-pêche le font tenir (sinon, en partie)
          const allow = fishAllowWeek(f) / GOODS.fish.tons;
          if (out > allow + 1e-9) {
            const cov = clamp(efficiency('agriculture'), 0, 1), take = allow + (1 - cov) * (out - allow);
            // Les pêcheurs en trop chôment : la pêcherie garde ceux qu'il faut pour la prise permise
            const n = f.workers.N || 0, keep = Math.min(n, Math.ceil(take / Math.max(1e-9, out / Math.max(1, n)) - 1e-9)), off = n - keep;
            if (off > 0) { f.workers.N = keep; free.N += off; state.facilityWorkers.N -= off; state.techIdle.N = (state.techIdle.N || 0) + off; }
            out = take; f.fishCapped = true;
            f.blockers.push(`quota de pêche : ${fmt(allow * GOODS.fish.tons * 1000)} kg permis cette semaine${cov < 0.99 ? `, ${fmt(take * GOODS.fish.tons * 1000)} kg pris (quota tenu à ${fmt(cov * 100)} % : efficacité de l’Agriculture)` : ''}${off > 0 ? ` ; ${fmtP(off)} pêcheur${off > 1 ? 's' : ''} au chômage` : ''}`);
          }
        }
      }
      if (f.type === 'logging') {
        const open = Math.max(0, forestHa(cf) - fxA('forestProtected') * forestHa0(cf)); // les réserves forestières ne se coupent pas
        out = Math.min(out * fxM('loggingOutput'), open * SPACE.forestTPerHa / GOODS.rawWood.tons / fxM('forestDepletion'));
        if (open < 0.01 && forestHa(cf) >= 0.01) f.blockers.push('forêt en réserve : plus rien à couper hors de la réserve');
      }
      if (out > room + 1e-9) { full(); out = room; }
      // La ressource : les hectares coupés disparaissent (sans sylviculture), le poisson pris sort du stock
      if (f.type === 'logging' && !hasRegrowth(f)) { cf.forestHa0 = forestHa0(cf); cf.forestHa = forestHa(cf) - out * GOODS.rawWood.tons / SPACE.forestTPerHa * fxM('forestDepletion'); if (cf.forestHa <= 0.01) { cf.forestHa = 0; cf.forest = false; afterMapChange(); addLog(`La forêt de ${cellName(cf)} est entièrement coupée : la case est défrichée.`); } }
      if (f.type === 'fishery') { const F = fishOf(cf); F.stock = Math.max(0, F.stock - out * GOODS.fish.tons); F.wk = (F.wk || 0) + out * GOODS.fish.tons; }
    }
    d.stock[def.output] = (d.stock[def.output] || 0) + out;
    ent.unsold[def.output] = (ent.unsold[def.output] || 0) + out; // à l'entreprise tant qu'il n'est pas vendu
    gflow(def.output, 'prod', out);
    recordOutput(def.output, out);
    f.lastOutput = out;
    f.totalOutput += out;
    if (insMonth.length && weekNeed > 0) {
      f.noInputWeeks = out > 1e-9 || inputWeeks >= 0.05 ? 0 : (f.noInputWeeks || 0) + 1; // à l'arrêt faute d'intrants (pas faute d'ouvriers)
      if (f.noInputWeeks >= TECH_IDLE_WEEKS) {
        f.techIdle = true;
        addLog(`${facilityName(f)} : ${fmt(TECH_IDLE_WEEKS)} semaines sans intrants, les ouvriers passent au chômage technique et retournent dans la réserve de main-d’œuvre.`);
      }
    }
    // Salaires, payés par l'entreprise : on paie les ouvriers présents ; sans intrant, ceux qui n'ont rien à faire rentrent chez eux
    const busy = isWorkshop(def) ? (out > 0 ? out / Math.max(1e-9, crewsOf(def, f.workers) * def.crewOutputMonth / WEEKS_PER_MONTH * tk.output) : 0) : 1;
    practiceTechs(f, out > 0);
    let wages = 0;
    for (const q in f.workers) wages += f.workers[q] * WAGES[q] / WEEKS_PER_MONTH * clamp(busy, 0, 1);
    // Une société privée ne paie que ce qu'elle a (ou peut emprunter à l'épargne) : sinon ses ouvriers partent
    if (f.firm) {
      if (ent.cash < wages) { const lent = Math.min(wages - Math.max(0, ent.cash), Math.max(0, state.debt.reserve)); state.debt.reserve -= lent; ent.cash += lent; ent.loan += lent; ent.repaid = false; }
      const paid = Math.max(0, Math.min(wages, ent.cash));
      if (paid < wages - 1e-6) { ent.unpaid = true; f.blockers.push('salaires impayés : la société n’a plus de trésorerie'); }
      wages = paid;
    }
    state.weekProdWages += wages;
    entCost(ent, 'wages', wages);
    toHH('wages', wages); // reçus par les ménages
    ent.week.output += out;
    ent.cum.output += out;
    ent.week.valued += out * marketPrice(def.output);
    ent.cum.valued += out * marketPrice(def.output);
    // Expédition de tout le stock produit, par charrettes de l'État, vers sa destination : l'entreprise paie le charroi
    const pending = sumQty(state.transports, o => o.facility === f.id && o.good === def.output) + sumQty(state.inTransit, t => t.facility === f.id && t.good === def.output);
    let toShip = (d.stock[def.output] || 0) - pending;
    const ship = (to, q) => {
      addTransport(def.output, q, d.id, to.id, null, f.id);
      const cost = q * landCost(def.output, d, to);
      entCost(ent, 'transport', cost);
      if (state.snt) sntBill(cost); else flow('cartage', cost);
      toShip -= q;
    };
    // D'abord les ateliers qui attendent ce bien (bois brut d'une fosse de sciage, d'une charbonnerie…) : livrés directement
    // depuis le site, un seul trajet au lieu de passer par l'entrepôt
    if (!d.warehouse) for (const w of byDistanceFrom(d, state.facilities.filter(x => x !== f && workshopInputNeed(x, def.output) > 0))) {
      if (toShip < 1) break;
      const wd = depotById(w.depotId);
      if (wd.id === d.id) { toShip -= Math.min(toShip, workshopInputNeed(w, def.output)); continue; } // l'atelier de la même case garde son intrant sur place
      let q = Math.min(toShip, workshopInputNeed(w, def.output) - (wd.stock[def.output] || 0) - incomingTo(wd, def.output));
      if (wd.warehouse) q = Math.min(q, freeSpace(wd) / GOODS[def.output].tons); // un atelier installé dans un entrepôt : dans la limite de sa place
      if (q >= 1) ship(wd, q);
    }
    // Le reste : à l'entrepôt le plus proche qui a de la place, dans la limite de cette place ; sinon il reste sur le site
    const dest = outputDestination(f);
    const q = Math.min(toShip, outputRoom(dest, def.output) / GOODS[def.output].tons);
    if (dest.id !== d.id && q >= 1) ship(dest, q);
  }
  prospectWeek();
}

// Comptes d'une entreprise publique : ses sites, la semaine et le cumul ; marge réalisée = ventes encaissées − charges
function enterpriseAccounts(type) {
  const ent = enterpriseFor(type);
  const sites = publicSites(type);
  const workers = { N: sites.reduce((t, f) => t + (f.workers.N || 0), 0), Q: sites.reduce((t, f) => t + (f.workers.Q || 0), 0) };
  const g = FACILITIES[type].output;
  return { ent, sites, workers, week: ent.week, cum: ent.cum, unsold: ent.unsold[g] || 0, unsoldValue: (ent.unsold[g] || 0) * marketPrice(g) };
}
const enterprisesMarginWeek = () => Object.values(state.enterprises).reduce((t, e) => t + margin(e.week), 0);

// Ce que les chantiers et les camps de l'État ont pris dans les stocks des entreprises : l'État le leur paie au prix du marché
const physicalStock = g => state.depots.reduce((s, d) => s + Math.max(0, d.stock[g] || 0), 0) + sumQty(state.inTransit, t => t.good === g);
// Rapprochement des stocks : chaque tonne en dépôt a un propriétaire (producteur ou Société de distribution).
// Les ventes sont toutes facturées au moment où le bien est pris ; ceci ne corrige que les arrondis et les matériaux récupérés.
function settleStateUse() {
  for (const g in GOODS) {
    if (GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
    const owned = sellersOf(g).reduce((t, e) => t + (e.unsold[g] || 0), 0);
    const gap = physicalStock(g) - owned - (state.snd.stock[g] || 0);
    if (gap > 0.01) { sndReceive(g, gap, marketPrice(g)); bookAdd(state.snd, 'recovered', gap * marketPrice(g)); }                                   // récupéré (camp démonté…) : à la Société
    else if (gap < -0.01) {
      let missing = -gap;
      const fromSnd = Math.min(missing, state.snd.stock[g] || 0);
      state.snd.stock[g] = (state.snd.stock[g] || 0) - fromSnd;
      if (fromSnd > 1e-6) { bookAdd(state.snd, 'lost', fromSnd * (state.snd.avg[g] || marketPrice(g))); sndDetail(`Stock sorti sans paiement : ${GOODS[g].name.toLowerCase()}`, -fromSnd * (state.snd.avg[g] || marketPrice(g))); state.sndLoss = state.sndLoss || {}; state.sndLoss[g] = (state.sndLoss[g] || 0) + fromSnd; }
      missing -= fromSnd;
      for (const e of sellersOf(g)) { const k = Math.min(missing, e.unsold[g] || 0); e.unsold[g] -= k; missing -= k; }
    }
  }
}

// Avance du Trésor : une entreprise à court de trésorerie reçoit de quoi payer ses charges, même si le Trésor doit emprunter.
// Elle rembourse sur ses ventes dès que sa trésorerie dépasse un mois de salaires.
function treasuryAdvances() {
  const snd = state.snd;
  if (snd.cash < 0) {
    const adv = -snd.cash;
    if (!snd.advance) addLog(`Le Trésor fait une avance à la ${DISTRIBUTION.name}.`);
    snd.cash = 0; snd.advance += adv; state.pendingAdvances = (state.pendingAdvances || 0) + adv;
  } else if (snd.advance > 0 && snd.cash > (snd.capital || DISTRIBUTION.capital) / 3) {
    const repay = Math.min(snd.advance, snd.cash - (snd.capital || DISTRIBUTION.capital) / 3);
    snd.cash -= repay; snd.advance -= repay; flow('advanceRepaid', repay);
  }
  const T = state.snt;
  if (T && T.cash < 0) {
    const adv = -T.cash;
    if (!T.advance) addLog(`Le Trésor fait une avance à la ${NATIONAL_TRANSPORT.name}.`);
    T.cash = 0; T.advance += adv; state.pendingAdvances = (state.pendingAdvances || 0) + adv;
  } else if (T && T.advance > 0 && T.cash > T.capital / 3) {
    const repay = Math.min(T.advance, T.cash - T.capital / 3);
    T.cash -= repay; T.advance -= repay; flow('advanceRepaid', repay);
  }
  // Entreprises publiques de production : l'avance passe par le robinet annuel (Finances) ; robinet fermé, c'est la dernière
  // (dépassement d'une semaine au plus) et l'entreprise réduit aussitôt ses effectifs à ce que ses ventes paient
  entCapWeek();
  for (const t in state.enterprises) {
    const ent = state.enterprises[t];
    ent.advance = ent.advance || 0;
    ent.advHist = [0, ...(ent.advHist || [])].slice(0, SELF_CONTROL.weeks); // avances des dernières semaines (autocontrôle)
    if (ent.cash < 0) {
      const adv = -ent.cash, left = entCapLeft();
      if (!ent.advance) addLog(`Le Trésor fait une avance aux ${ENTERPRISES[t].name} : leurs ventes ne couvrent plus leurs charges.`);
      ent.cash = 0;
      ent.advance += adv;
      ent.advanced = (ent.advanced || 0) + adv;
      ent.advHist[0] += adv;
      state.pendingAdvances = (state.pendingAdvances || 0) + adv;
      noteEntCap(t, 'advance', adv);
      if (adv > left + 1e-6) tapCut(t, adv);
      continue;
    }
    if (ent.advance <= 0) continue;
    const keep = publicSites(t).reduce((s, f) => s + Object.entries(f.wanted).reduce((x, [q, n]) => x + n * WAGES[q], 0), 0) * ADVANCE.keepMonths;
    const repay = Math.min(ent.advance, Math.max(0, ent.cash - keep));
    if (repay <= 0) continue;
    ent.cash -= repay;
    ent.advance -= repay;
    flow('advanceRepaid', repay);
    if (ent.advance < 1) { ent.advance = 0; addLog(`Les ${ENTERPRISES[t].name} ont remboursé l’avance du Trésor.`); }
  }
}

// Dividendes : chaque mois, une part des bénéfices du mois remonte au Trésor
function payDividends() {
  for (const t in state.enterprises) state.enterprises[t].monthMargin += margin(state.enterprises[t].week);
  for (const x of state.firms) x.monthMargin = (x.monthMargin || 0) + margin(x.week);
  state.snd.monthMargin += state.snd.week.sales - state.snd.week.cogs;
  const m = gameDate().getUTCMonth();
  if (m === state.month) return;
  state.month = m;
  rollSalesMonth();      // ventes par produit : le mois écoulé
  healthMonth();         // famine, fièvres, savon des dispensaires
  state.lastHousingMonth = state.housingMonth || null; state.housingMonth = null;
  checkContractsMonth(); // livraisons du mois écoulé, contrats à terme
  supplierSuppliesMonth(); // fourniture régulière du mois qui vient (contrats d'achat)
  state.policyMonth = {};  // plafonds d'importation de la politique commerciale : un nouveau mois
  setTimeout(autoSave, 0); // sauvegarde automatique du mois, après la fin du tick
  loansMonth();          // mensualités des prêts bilatéraux, retards
  // (patch 2, lot 8 : l'échéance d'un accord n'ouvre plus de dossier ; le partenaire envoie une délégation trois mois avant)
  let total = 0;
  for (const t in state.enterprises) {
    const ent = state.enterprises[t];
    const profit = ent.monthMargin;
    ent.monthMargin = 0;
    ent.marginHist = [profit, ...(ent.marginHist || [])].slice(0, 12);
    if (profit <= 0 || ent.cash <= 0 || (ent.advance || 0) > 0) continue;
    const div = Math.min(profit * state.dividendRate, ent.cash);
    ent.cash -= div;
    ent.dividends += div;
    total += div;
  }
  // La Société de distribution verse son dividende au même taux
  const snd = state.snd, sp = snd.monthMargin;
  snd.monthMargin = 0;
  if (sp > 0 && snd.cash > 0 && !(snd.advance > 0)) { const div = Math.min(sp * state.dividendRate, snd.cash); snd.cash -= div; snd.dividends += div; total += div; }
  const T = state.snt;
  if (T) { const tp = T.monthMargin; T.monthMargin = 0; if (tp > 0 && T.cash > 0 && !(T.advance > 0)) { const div = Math.min(tp * state.dividendRate, T.cash); T.cash -= div; T.dividends += div; total += div; } }
  state.lastDividends = total;
  flow('dividends', total);
  enterpriseInvest();
  firmsMonth();
  privateInvest();
}

// Politique du capital des entreprises publiques : au-delà de la réserve de sécurité, les bénéfices gardés agrandissent un site,
// aux mêmes conditions que le privé : marge positive depuis plusieurs mois, stock qui ne s'accumule pas, ouvriers et matériaux
// disponibles. L'agrandissement reste un chantier : l'entreprise achète les matériaux et embauche elle-même.
const entReserveMonths = () => state.entReserveMonths ?? ENTERPRISE.reserveMonths;
const entWagesMonth = t => publicSites(t).reduce((s, f) => s + Object.entries(f.wanted).reduce((x, [q, n]) => x + n * WAGES[q], 0), 0);
const entSafetyReserve = t => entWagesMonth(t) * entReserveMonths();
function entInvestStatus(t) {
  const ent = state.enterprises[t], def = FACILITIES[t], g = def.output;
  const hist = ent.marginHist || [], doc = fxS('entDoctrine');
  if (doc === 'etat') return { ok: false, why: 'État entrepreneur : c’est vous qui décidez des agrandissements (colonne « Niveau » de chaque site)' };
  if (doc === 'privee') return { ok: false, why: 'initiative privée : les sites publics ne grandissent plus' };
  if (state.projects.some(p => p.entType === t && p.status === 'active')) return { ok: false, why: 'un agrandissement est déjà en chantier' };
  if ((ent.advance || 0) > 0) return { ok: false, why: 'avance du Trésor à rembourser d’abord' };
  if (hist.length < ENTERPRISE.investMonths || hist.slice(0, ENTERPRISE.investMonths).some(m => m <= 0))
    return { ok: false, why: `marge positive depuis moins de ${fmt(ENTERPRISE.investMonths)} mois` };
  const monthOut = (ent.week.output || 0) * WEEKS_PER_MONTH;
  const cd = constructionDemand(g); // matériaux de construction : la couverture de la demande projetée décide
  if (cd && cd.cover !== null && cd.cover >= CONSTRUCTION_DEMAND.coverHigh) return { ok: false, why: cd.cover === Infinity ? 'aucune demande projetée pour l’année qui vient' : `les capacités du pays couvrent déjà ${coverPct(cd.cover)} de la demande projetée ${ofGood(g)}` };
  const shortage = cd && cd.cover !== null && cd.cover < CONSTRUCTION_DEMAND.coverLow; // sur-demande : un stock du moment ne bloque pas
  if (!shortage && (salesOf(g).piling || (ent.unsold[g] || 0) > Math.max(1, monthOut) * ENTERPRISE.maxStockMonths)) return { ok: false, why: 'le stock s’accumule : la demande ne suit pas' };
  const locked = ent.expansion ? Math.max(0, ent.expansion.total - ent.expansion.spent) : 0; // réservé au programme d'expansion annuel
  if (doc === 'mixte') { // doctrine mixte : l'entreprise monte ses sites de niveau ; un site neuf seulement quand tous sont à leur niveau maximal
    const tpl = PROJECTS[facilityTemplate(t)], free = ent.cash - entSafetyReserve(t) - locked;
    const opts = publicSites(t).filter(f => { const l = f.level || 1;
      return !f.ruin && l < siteMaxLevel(f) && !landLevelBlock(f, l) && siteHa(f.type, l + 1) - siteHa(f.type, l) <= freeHa(cellOf(f)) + 1e-9
        && !state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && ['active', 'queued'].includes(p.status)); })
      .map(f => ({ site: f, spec: stoneSpec(tpl.levelSpec, cellOf(f)), cost: specCost(stoneSpec(tpl.levelSpec, cellOf(f))),
        label: `monter ${facilityName(f)} au niveau ${fmt((f.level || 1) + 1)}`, posts: q => maxOf({ ...f, level: (f.level || 1) + 1 }, q) - maxOf(f, q) }));
    opts.sort((a, b) => a.cost - b.cost); // le niveau le moins cher d'abord
    // tous ses sites sont plafonnés (niveau maximal, gisement, terre, forêt) : elle bâtit un site neuf, là où elle le choisit
    if (!opts.length) opts.push({ newSite: true, spec: tpl, cost: siteBuildCost(t), label: 'un nouveau site (tous ses sites sont à leur niveau maximal)', posts: q => def.max[q] });
    let why = null;
    for (const o of opts) {
      const q = Object.keys(def.max).find(x => o.posts(x) > Math.max(0, availableLabor(x) - corpsAtWork(x)));
      if (q) { why = why || `pas assez d’actifs ${q} libres pour ${o.label} (${fmtP(Math.max(0, availableLabor(q) - corpsAtWork(q)))} pour ${fmtP(o.posts(q))} postes)`; continue; }
      const m = Object.keys(o.spec.materials).find(g => physicalStock(g) < o.spec.materials[g]);
      if (m) { why = why || `${GOODS[m].name.toLowerCase()} insuffisant dans le pays pour ${o.label} (${qtyLabel(m, physicalStock(m))} pour ${qtyLabel(m, o.spec.materials[m])})`; continue; }
      if (free < o.cost) return { ok: false, why: `bénéfices gardés insuffisants pour ${o.label} (${fmt(Math.max(0, free))} au-delà de la réserve, pour ${fmt(o.cost)})`, cost: o.cost };
      return o.newSite ? { ok: true, newSite: true, cost: o.cost } : { ok: true, site: o.site, cost: o.cost };
    }
    return { ok: false, why: why || 'aucun chantier possible' };
  }
  const sites = publicSites(t).filter(f => (f.level || 1) < siteMaxLevel(f) && !f.ruin && nextGrowth(f).kind === 'level').sort((a, b) => (a.level || 1) - (b.level || 1));
  if (!sites.length) return { ok: false, why: 'tous les sites sont au niveau maximal' };
  const f = sites[0];
  for (const q in def.max) {
    const added = maxOf({ ...f, level: (f.level || 1) + 1 }, q) - maxOf(f, q);
    const freeQ = Math.max(0, availableLabor(q) - corpsAtWork(q));
    if (added > freeQ) return { ok: false, why: `pas assez d’actifs ${q} libres (${fmtP(freeQ)} pour ${fmtP(added)} postes)` };
  }
  const spec = stoneSpec(PROJECTS[facilityTemplate(t)].levelSpec, cellOf(f)); // un niveau, à prix fixe, dans la pierre de sa case
  for (const [m, q] of Object.entries(spec.materials)) {
    const have = physicalStock(m);
    if (have < q) return { ok: false, why: `${GOODS[m].name.toLowerCase()} insuffisant dans le pays (${qtyLabel(m, have)} pour ${qtyLabel(m, q)})` };
  }
  const cost = specCost(spec);
  const free = ent.cash - entSafetyReserve(t) - locked;
  if (free < cost) return { ok: false, why: `bénéfices gardés insuffisants (${fmt(Math.max(0, free))} au-delà de la réserve, pour ${fmt(cost)})`, cost };
  return { ok: true, site: f, cost };
}
function enterpriseInvest() {
  for (const t in state.enterprises) {
    const st = entInvestStatus(t);
    state.enterprises[t].investWhy = st.ok ? null : st.why;
    state.enterprises[t].investFail = null; // dernier échec du lancement (case indisponible), affiché jusqu'au mois suivant
    if (!st.ok) continue;
    const before = state.projects.length;
    if (st.newSite) { // doctrine mixte : un nouveau site, à l'endroit que l'entreprise choisit (entSiteCell)
      const err = launchEntSite(t);
      if (err) { state.enterprises[t].investFail = `pas de nouveau site possible (${err})`; continue; }
    } else if (createExpansion(st.site, true)) continue;
    const p = state.projects[before];
    if (!p) continue;
    p.entType = t;
    p.name += ' (sur ses bénéfices)';
    addLog(st.newSite ? `${ENTERPRISES[t].name} : nouveau site en ${cellName(p)}, emplacement choisi par l’entreprise (près d’un entrepôt, avec des habitants à côté), financé sur ses bénéfices (${fmt(st.cost)} environ), doctrine mixte.`
      : `${ENTERPRISES[t].name} : agrandissement de ${facilityName(st.site)} financé sur ses bénéfices (${fmt(st.cost)} environ)${fxS('entDoctrine') === 'mixte' ? ', choisi par l’entreprise (doctrine mixte)' : ''}.`);
  }
}

// ================= Répartition annuelle de l'excédent des sociétés publiques (patch v2) =================
// Au bilan annuel, l'excédent de trésorerie d'une société au-delà d'un seuil de sécurité (mois de charges) se répartit en
// dividende au Trésor, réserve dans la société, et budget d'expansion programmé sur l'année suivante.
// Charges mensuelles d'une société : moyenne des coûts hebdomadaires (salaires, intrants, transport, usure) déjà suivis pour
// le coût de revient (ucHist, patch « prix intérieurs »). null tant qu'il n'y a pas un historique (société toute jeune).
function entChargesMonth(t) {
  const h = (state.enterprises[t] || {}).ucHist || [];
  if (!h.length) return null;
  return h.reduce((s, x) => s + x.c, 0) / h.length * WEEKS_PER_MONTH;
}
// Chantiers possibles pour une société, du moins cher au plus cher : agrandir chaque site existant sous son maximum
// (niveau par niveau), puis de nouvelles exploitations (coût de base, répétable ; la place sur la carte se vérifie au lancement)
// Les voies pour grandir, comparées (design v3) : monter un niveau (ou bâtir l'extension d'un bâtiment plein), ou bâtir un
// site neuf ailleurs ; coût, durée, terre, places de chantier, et laquelle revient le moins cher par poste gagné
function growthCompareText(t, f, gr) {
  const tpl = PROJECTS[facilityTemplate(t)], base = Object.values(FACILITIES[t].max).reduce((s, n) => s + n, 0), lvl = f.level || 1;
  const lvS = stoneSpec(tpl.levelSpec, cellOf(f)), extS = stoneSpec(tpl.extensionSpec, cellOf(f));
  const wk = s => Math.max(1, Math.ceil(specMonths(s) * WEEKS_PER_MONTH - 1e-9)), lv = specCost(lvS), ext = specCost(extS);
  const ha = siteHa(t, lvl + 1) - siteHa(t, lvl), nw = siteBuildCost(t), haNew = siteHa(t, 1);
  const up = gr.kind === 'level'
    ? { cost: lv, what: 'le niveau', text: `monter ${facilityName(f)} au niveau ${fmt(lvl + 1)} coûte ${fmt(lv)} (${fmt(wk(tpl.levelSpec))} sem.${ha > 1e-9 ? `, ${fmt(ha)} ha de plus` : ''})` }
    : { cost: ext + lv, what: 'l’extension et son premier niveau', text: `le bâtiment de ${facilityName(f)} est plein : une extension (${fmt(BUILDING.extensionPlaces)} niveaux de plus) coûte ${fmt(ext)} (${fmt(wk(tpl.extensionSpec))} sem.), puis ${fmt(lv)} par niveau` };
  const perUp = up.cost / (base * EXPAND.perLevel), perNew = nw / base;
  return `Pour grandir : ${up.text} ; un site neuf ailleurs coûte ${fmt(nw)} (${fmt(wk(tpl))} sem.${haNew > 1e-9 ? `, ${fmt(haNew)} ha` : ''}, une case de plus, et il se bâtit en parallèle). `
    + `Chacun prend une place de chantier des Travaux publics. Par poste gagné, ${perUp <= perNew ? up.what : 'le site neuf'} revient le moins cher (${fmt(Math.min(perUp, perNew))} contre ${fmt(Math.max(perUp, perNew))}).`;
}
// Classés par coût pour la capacité gagnée (design v3) : un niveau donne +50 % des postes de départ, un site neuf 100 % ;
// une extension ne sert qu'avec le niveau qui la suit (comptée avec lui), et seulement sur un bâtiment déjà plein.
function expansionCandidates(t) {
  const tpl = PROJECTS[facilityTemplate(t)];
  if (!tpl) return [];
  const out = [], exts = [], gain = EXPAND.perLevel;
  for (const f of publicSites(t).filter(x => !x.ruin && fxS('publicLevels', true))) {
    const lvlCost = specCost(stoneSpec(tpl.levelSpec, cellOf(f))), extCost = specCost(stoneSpec(tpl.extensionSpec, cellOf(f))); // la pierre de sa case
    let lvl = f.level || 1, freeLeft = freeHa(cellOf(f)); // sans gisement, le niveau maximal n'est borné que par la terre libre
    // (la terre libre de la case, ou pour une forêt ou une palmeraie, sans emprise, la terre qui la nourrit : landLevelBlock)
    for (let guard = 0; guard < 100 && lvl < siteMaxLevel(f) && !landLevelBlock(f, lvl); guard++) { // garde technique : jamais de boucle sans fin
      const extra = siteHa(f.type, lvl + 1) - siteHa(f.type, lvl);
      if (extra > freeLeft + 1e-9) break; // plus de terre libre sur la case : s'arrête ici, comme createExpansion
      freeLeft -= extra;
      out.push({ kind: 'expand', facilityId: f.id, cost: lvlCost, perCap: lvlCost / gain });
      lvl++;
    }
    if ((f.level || 1) >= buildingSize(f) && nextGrowth(f).kind === 'extension') exts.push({ kind: 'extension', facilityId: f.id, cost: extCost, perCap: (extCost + lvlCost) / gain });
  }
  const news = Array.from({ length: ANNUAL_PAYOUT.maxNewSites }, () => ({ kind: 'new', cost: siteBuildCost(t), perCap: siteBuildCost(t) }));
  // doctrine mixte : les niveaux d'abord ; un site neuf seulement quand il n'y a plus de niveau à monter (règle inchangée)
  if (fxS('entDoctrine') === 'mixte') return out.length ? out : news;
  return [...out, ...exts, ...news].sort((a, b) => a.perCap - b.perCap);
}
// La répartition d'une société : excédent, dividende, réserve, et le programme d'expansion (combien de chantiers le budget
// couvre, programmés à intervalles réguliers sur l'année qui vient). Renvoie le détail pour le bilan, ou null si rien à répartir.
function enterpriseAnnualPayout(t) {
  const ent = state.enterprises[t], charges = entChargesMonth(t);
  if (charges === null) return null; // pas encore d'historique : société toute jeune, on ne la ponctionne pas
  const threshold = ANNUAL_PAYOUT.reserveMonths * charges;
  const surplus = Math.max(0, ent.cash - threshold);
  if (surplus < ANNUAL_PAYOUT.minSurplus) return null;
  const toDividend = fxS('expansionToDividend', false); // initiative privée : le budget d'expansion part en dividende
  const dividend = surplus * (ANNUAL_PAYOUT.dividendShare + (toDividend ? ANNUAL_PAYOUT.expansionShare : 0));
  ent.cash -= dividend;
  ent.dividends += dividend;
  let budget = toDividend ? 0 : surplus * ANNUAL_PAYOUT.expansionShare;
  const candidates = expansionCandidates(t), picked = [];
  let left = budget;
  for (const c of candidates) { if (c.cost > left) continue; picked.push(c); left -= c.cost; } // le meilleur rapport d'abord, ce que le budget couvre
  const spent = budget - left; // ce que le budget couvre vraiment (le reste, faute de chantier assez bon marché, va en réserve)
  const reserve = surplus - dividend - spent;
  const n = picked.length;
  const prog = ent.expansion = ent.expansion || { total: 0, spent: 0, schedule: [] };
  prog.total += spent;
  const schedule = n ? picked.map((c, i) => ({ ...c, dueDay: state.day + Math.round((i + 1) * 365.25 / n), status: 'pending' })) : [];
  prog.schedule.push(...schedule);
  addLog(`${ENTERPRISES[t].name} : bilan annuel — excédent de ${fmt(surplus)} (trésorerie ${fmt(ent.cash + dividend)}, seuil ${fmt(threshold)}) réparti en ${fmt(dividend)} de dividende, ${fmt(reserve)} en réserve, ${fmt(spent)} pour ${fmt(n)} chantier${n > 1 ? 's' : ''} programmé${n > 1 ? 's' : ''} sur l’année qui vient.`);
  recordChoice('Entreprises publiques', `répartition annuelle : ${ENTERPRISES[t].name}`,
    `excédent ${fmt(surplus)} → dividende ${fmt(dividend)}, réserve ${fmt(reserve)}, expansion ${fmt(spent)} (${fmt(n)} chantier${n > 1 ? 's' : ''})`);
  return { type: t, charges, threshold, surplus, dividend, reserve, budget: spent, n, schedule };
}
// Chaque année (au bilan) : la répartition de chaque société, un seul versement de dividende au Trésor
function annualEnterprisePayouts() {
  const list = [];
  let totalDiv = 0;
  for (const t in state.enterprises) { const info = enterpriseAnnualPayout(t); if (info) { list.push(info); totalDiv += info.dividend; } }
  if (list.length) { state.lastPayouts = { year: state.lastYear, list }; flow('dividends', totalDiv); }
}
// ================= Rapports annuels aux archives du Gouverneur (correctifs avant la v3, lot 5) =================
// Au bilan annuel : un rapport par entreprise publique (production, ventes, investissement, effectifs, coûts, marge,
// trésorerie, dividende) et un rapport sur l'économie et les finances publiques. Rien de nouveau n'est simulé : on relève
// les comptes déjà tenus (cumuls des entreprises, historique hebdomadaire, vues du PIB) et on les fige pour l'année close.
// Une semaine compte pour l'année de sa date de bilan (le jour du relevé), comme le bilan annuel qui part à la première semaine de janvier
const yearOfRecord = r => dateOf(r.day).getUTCFullYear();
// Comptes cumulés de chaque entreprise publique : le rapport d'une année est la différence avec le relevé de l'année d'avant
function enterpriseTotals() {
  const staffOf = t => publicSites(t).reduce((s, f) => s + Object.values(f.workers || {}).reduce((a, n) => a + n, 0), 0);
  const out = {};
  for (const t in state.enterprises) {
    const e = state.enterprises[t], c = e.cum || emptyAccounts();
    out[t] = { name: ENTERPRISES[t] ? ENTERPRISES[t].name : t, good: FACILITIES[t] ? FACILITIES[t].output : null, output: c.output || 0, sales: c.sales || 0,
      costs: (c.wages || 0) + (c.inputs || 0) + (c.transport || 0) + (c.wear || 0),
      invest: state.projects.filter(p => p.entType === t).reduce((s, p) => s + (p.spent || 0), 0),
      dividends: e.dividends || 0, cash: e.cash || 0, staff: staffOf(t), sites: publicSites(t).filter(f => !f.ruin).length };
  }
  if (state.snd) out.snd = { name: DISTRIBUTION.name, good: null, output: null, sales: state.snd.cum.sales || 0, costs: state.snd.cum.cogs || 0, invest: 0,
    dividends: state.snd.dividends || 0, cash: state.snd.cash || 0, staff: null, sites: null };
  if (state.snt) out.snt = { name: NATIONAL_TRANSPORT.name, good: null, output: null, sales: state.snt.cum.revenue || 0, costs: state.snt.cum.wages || 0, invest: state.snt.cum.carts || 0,
    dividends: state.snt.dividends || 0, cash: state.snt.cash || 0, staff: cartsInService(), sites: null };
  return out;
}
// Vues du PIB additionnées semaine après semaine (nombres, listes de paires [nom, valeur] et objets imbriqués)
function sumInto(acc, v) {
  if (typeof v === 'number') return (acc || 0) + v;
  if (Array.isArray(v)) { const m = new Map(acc || []); for (const [n, x] of v) m.set(n, (m.get(n) || 0) + x); return [...m]; }
  if (v && typeof v === 'object') { const o = acc || {}; for (const k in v) o[k] = sumInto(o[k], v[k]); return o; }
  return acc;
}
function annualReports(year) {
  const R = state.yearReports = state.yearReports || { economy: [], enterprises: [] };
  const partial = state.reportPartialFrom || null; // partie chargée en cours d'année : les comptes ne partent que du chargement
  // Entreprises publiques
  const now = enterpriseTotals(), base = state.reportBase || {};
  const list = Object.entries(now).map(([k, x]) => {
    const b = base[k] || {}, d = f => x[f] === null ? null : x[f] - (b[f] || 0);
    const sales = d('sales'), costs = d('costs');
    return { key: k, name: x.name, good: x.good, output: d('output'), sales, costs, margin: sales - costs, invest: d('invest'), dividends: d('dividends'), cash: x.cash, staff: x.staff, sites: x.sites };
  });
  state.reportBase = now;
  R.enterprises.unshift({ year, list, partial });
  closeBooks(year);
  // Économie et finances publiques : les semaines de l'année close dans l'historique
  const H = state.history.filter(r => yearOfRecord(r) === year), sum = k => H.reduce((t, r) => t + (r[k] || 0), 0);
  const tier = ENDOWMENT.find(e => year - START.year + 1 <= e.upToYear), endowWeek = tier ? tier.amount / WEEKS_PER_YEAR : 0;
  const own = sum('own'), endowment = H.reduce((t, r) => t + (r.endow ?? endowWeek), 0);
  const expenses = sum('expenses'), current = sum('recurring'), capital = sum('capex');
  const gdp = sum('gdp'), prev = R.economy.find(e => e.year === year - 1), pop = totalPopulation(), snap = choiceSnapshot();
  const W = state.worksCap && state.worksCap.year === year ? state.worksCap : (state.worksCapHist || []).find(h => h.year === year);
  const unempAvg = H.length ? H.reduce((t, r) => t + (r.unemployment || 0), 0) / H.length : null;
  const debt = publicDebt();
  R.economy.unshift({ year, weeks: H.length, partial,
    gdp, gdpPrev: prev ? prev.gdp : null, growth: prev && prev.gdp > 0 && !prev.partial ? gdp / prev.gdp - 1 : null, pop, gdpPerHead: pop ? gdp / pop : 0,
    views: state.yearViews && state.yearViews.year === year ? state.yearViews.views : null,
    inflation: snap.inflation, cpi: snap.cpi, wageN: WAGES.N, wageIndex: snap.wageIndex, realWage: snap.realWage,
    actives: snap.actives, salaried: snap.salaried, indep: snap.indep, unemployed: snap.unemployed, unemployment: unemploymentRate(), unempAvg, contract: snap.contract,
    own, endowment, revenue: own + endowment, expenses, current, capital, other: expenses - current - capital,
    balance: own + endowment - expenses, currentBalance: own + endowment - current, debt, debtGdp: gdp > 0 ? debt / gdp : null,
    works: W ? { spent: W.spent, cap: W.cap, mode: (state.worksCapCfg || WORKS_CAP).mode } : null });
  delete state.reportPartialFrom;
  addLog(`Rapports annuels ${year} rangés aux archives du Gouverneur : économie et finances publiques, et ${fmt(list.length)} entreprise${list.length > 1 ? 's' : ''} publique${list.length > 1 ? 's' : ''}.`);
}
// ================= Comptes annuels des sociétés publiques =================
// Au 1er janvier, pour chaque entreprise publique de production, la Société nationale de distribution et la Société nationale
// de transport : le compte de résultat de l'année close et le bilan au 31 décembre, tenus avec les comptes déjà suivis
// (ventes, charges, capital, avances, dividendes). Les immobilisations d'une entreprise de production sont les chantiers qui
// ont bâti, agrandi ou étendu ses sites : payés par l'État, ils lui sont apportés (dotation en nature) ; payés par elle, ils
// sortent de sa caisse. Celles de la Société de transport sont ses charrettes. Amortissement en ligne droite (ACCOUNTING).
// Les capitaux propres se lisent au bilan (actif moins dettes) ; ce que les comptes suivis n'expliquent pas paraît sur une
// ligne « autres produits et charges » du compte de résultat, pour que rien ne soit caché.
const yearStartDay = y => Math.round((Date.UTC(y, 0, 1) - Date.UTC(START.year, 0, 1)) / 86400000);
const bookAdd = (x, k, v) => { if (!x || !(Math.abs(v) > 0)) return; const b = x.book = x.book || {}; b[k] = (b[k] || 0) + v; };
const assetLife = a => a.life * 365.25;
const assetNet = (a, day) => a.wip ? a.gross : a.gross * (1 - clamp((day - a.day) / assetLife(a), 0, 1));
const assetAmort = (a, d0, d1) => a.wip ? 0 : a.gross * Math.max(0, Math.min(d1, a.day + assetLife(a)) - Math.max(d0, a.day)) / assetLife(a);
const bookKeys = () => [...Object.keys(state.enterprises), ...(state.snd ? ['snd'] : []), ...(state.snt ? ['snt'] : [])];
const bookName = k => k === 'snd' ? DISTRIBUTION.name : k === 'snt' ? NATIONAL_TRANSPORT.name : ENTERPRISES[k] ? ENTERPRISES[k].name : k;
// Les immobilisations d'une entreprise de production : ses sites (chantier d'origine, ou prix de reprise d'une friche), leurs
// agrandissements et extensions achevés, et ses chantiers en cours payés par elle
function entAssets(t) {
  const L = ACCOUNTING.siteLifeYears, out = [], sites = publicSites(t).filter(f => !f.ruin), ids = new Set(sites.map(f => f.id));
  const tplKey = facilityTemplate(t);
  for (const f of sites) {
    const p = state.projects.find(x => x.status === 'done' && PROJECTS[x.type] && PROJECTS[x.type].effect && PROJECTS[x.type].effect.facility === f.type && x.x === f.x && x.y === f.y && x.endDay === f.openDay);
    if (f.bookTakeover) out.push({ id: 'k' + f.id, gross: f.bookTakeover.cost, state: true, day: f.bookTakeover.day, life: L });
    else if (p && !p.private) out.push({ id: 'p' + p.id, gross: p.spent || 0, state: !p.entType, day: p.endDay, life: L });
    else out.push({ id: 'f' + f.id, gross: p ? (p.spent || 0) * FRICHE.takeoverShare : tplKey && PROJECTS[tplKey] ? specCost(PROJECTS[tplKey]) : 0, state: true, day: f.openDay || 0, life: L }); // reprise d'une partie antérieure, ou site sans chantier connu
  }
  for (const p of state.projects) {
    if (p.type === 'expand' && ids.has(p.facilityId) && p.status === 'done' && !p.private) out.push({ id: 'p' + p.id, gross: p.spent || 0, state: !p.entType, day: p.endDay, life: L });
    else if (p.entType === t && !['done', 'dismantled', 'impossible', 'refused', 'draft', 'planned'].includes(p.status) && (p.spent || 0) > 0) out.push({ id: 'p' + p.id, gross: p.spent, state: false, wip: true, life: L });
  }
  return out;
}
// Les charrettes de la Société de transport : la flotte reçue à sa création (apportée par l'État), puis ses achats, année par année
function sntAssets(B, closeDay) {
  const T = state.snt, L = ACCOUNTING.cartLifeYears;
  if (!B.fleet0) B.fleet0 = { gross: Math.max(0, totalCarts() - (T.cartsBought || 0)) * GOODS.cart.importPrice, day: T.createdDay ?? state.day };
  const out = [{ id: 'fleet0', gross: B.fleet0.gross, state: true, day: B.fleet0.day, life: L }];
  for (const v of B.carts || []) out.push({ id: 'c' + v.day, gross: v.gross, state: false, day: v.day, life: L });
  const bought = (T.cum.carts || 0) - (B.carts || []).reduce((t, v) => t + v.gross, 0);
  if (bought > 0.5) { const d = Math.round(((B.base.snt ? B.base.snt.day : Math.max(T.createdDay ?? 0, closeDay - 365)) + closeDay) / 2); out.push({ id: 'c' + d, gross: bought, state: false, day: d, life: L, fresh: true }); }
  return out;
}
// Les chiffres d'une société à une date : caisse, dettes, capital, stocks, immobilisations, comptes cumulés
function bookFigures(key, B, day) {
  if (key === 'snd') {
    const S = state.snd, b = S.book || {};
    return { kind: 'snd', cash: S.cash || 0, advance: S.advance || 0, capital: S.capital || 0, dividends: S.dividends || 0,
      stock: Object.entries(S.stock || {}).reduce((t, [g, q]) => t + Math.max(0, q) * (S.avg[g] || marketPrice(g)), 0),
      enRoute: state.ships.filter(x => x.owner === 'snd').reduce((t, x) => t + x.qty * (x.unitCost || 0), 0), assets: [],
      flows: { sales: S.cum.sales || 0, cogs: S.cum.cogs || 0, quay: b.quay || 0, cabotage: b.cabotage || 0, transport: b.transport || 0, recovered: b.recovered || 0, lost: b.lost || 0 }, capexCum: 0 };
  }
  if (key === 'snt') {
    const T = state.snt, b = T.book || {};
    return { kind: 'snt', cash: T.cash || 0, advance: T.advance || 0, capital: T.capital || 0, dividends: T.dividends || 0, stock: 0, enRoute: 0, assets: sntAssets(B, day),
      flows: { revenue: T.cum.revenue || 0, wages: T.cum.wages || 0, quay: b.quay || 0 }, capexCum: T.cum.carts || 0 };
  }
  const e = state.enterprises[key], c = e.cum || emptyAccounts(), b = e.book || {}, uc = recentUnitCost(e);
  return { kind: 'ent', cash: e.cash || 0, advance: e.advance || 0, capital: e.capital || 0, dividends: e.dividends || 0,
    stock: Object.entries(e.unsold || {}).reduce((t, [g, q]) => t + Math.max(0, q) * Math.min(marketPrice(g), uc ?? marketPrice(g)), 0), enRoute: 0, assets: entAssets(key),
    flows: { sales: c.sales || 0, wages: c.wages || 0, inputs: c.inputs || 0, transport: c.transport || 0, wear: c.wear || 0, modern: b.modern || 0 }, capexCum: b.capex || 0 };
}
// Ce qui se reporte d'un exercice à l'autre (ouverture du suivant)
const bookCarry = (F, assets, dotations, reserves, day) => ({ cash: F.cash, advance: F.advance, capital: F.capital, dividends: F.dividends, stock: F.stock, enRoute: F.enRoute,
  assets, dotations, reserves, flows: F.flows, capexCum: F.capexCum, day });
// Partie antérieure : les comptes partent du jour du chargement ; les capitaux propres d'ouverture se lisent au bilan
function initBooks() {
  const B = state.books = { base: {}, partialFrom: state.day, carts: [] };
  if (state.snt) B.carts.push({ gross: state.snt.cum.carts || 0, day: state.day });
  for (const key of bookKeys()) {
    const F = bookFigures(key, B, state.day), assets = {};
    let net = 0, dot = 0;
    for (const a of F.assets) { const v = assetNet(a, state.day); assets[a.id] = v; net += v; if (a.state) dot += a.gross; }
    const equity = net + F.stock + F.enRoute + F.cash - F.advance;
    B.base[key] = bookCarry(F, assets, dot, equity - F.capital - dot, state.day);
  }
}
// La clôture de l'exercice : compte de résultat de l'année et bilan au 31 décembre de chaque société publique
function closeBooks(year) {
  const B = state.books = state.books || { base: {}, carts: [] };
  B.carts = B.carts || [];
  const d0 = yearStartDay(year), d1 = yearStartDay(year + 1), list = [];
  const zero = { cash: 0, advance: 0, capital: 0, dividends: 0, stock: 0, enRoute: 0, assets: {}, dotations: 0, reserves: 0, flows: {}, capexCum: 0, day: d0 };
  const next = {};
  for (const key of bookKeys()) {
    const F = bookFigures(key, B, d1), O = B.base[key] || zero, from = Math.max(d0, O.day ?? d0);
    const df = k => (F.flows[k] || 0) - (O.flows[k] || 0);
    const real = F.assets.filter(a => !a.wip), wip = F.assets.filter(a => a.wip);
    const netOpen = Object.values(O.assets).reduce((t, v) => t + v, 0);
    const assets = {};
    let netClose = 0, gross = 0, amort = 0, dotIn = 0;
    for (const a of F.assets) { const v = assetNet(a, d1); assets[a.id] = v; netClose += v; if (!a.wip) { gross += a.gross; amort += assetAmort(a, from, d1); } if (a.state && !(a.id in O.assets)) dotIn += a.gross; }
    const capex = F.capexCum - O.capexCum;
    const outs = netOpen + capex + dotIn - amort - netClose; // immobilisations sorties (site démoli, chantier abandonné)
    // Le compte de résultat
    let lines, sub;
    if (F.kind === 'snd') {
      lines = [['Ventes', df('sales')], ['Coût d’achat des marchandises vendues', -df('cogs')]];
      sub = ['Marge commerciale', lines[0][1] + lines[1][1]];
      lines.push(['Droits de quai', -df('quay')], ['Cabotage', -df('cabotage')], ['Charroi payé à la Société de transport', -df('transport')], ['Stocks récupérés (camps démontés…)', df('recovered')], ['Stocks sortis sans paiement', -df('lost')]);
    } else if (F.kind === 'snt') {
      lines = [['Recettes du charroi', df('revenue')], ['Salaires des charretiers', -df('wages')], ['Droits de quai', -df('quay')]];
      sub = null;
    } else {
      lines = [['Chiffre d’affaires', df('sales')], ['Variation des stocks de produits', F.stock - O.stock], ['Salaires', -df('wages')], ['Intrants', -df('inputs')], ['Transport', -df('transport')], ['Usure des outils', -df('wear')], ['Modernisation des sites', -df('modern')]];
      sub = null;
    }
    const ebe = lines.reduce((t, [, v]) => t + v, 0);
    const dividends = F.dividends - O.dividends, dotations = O.dotations + dotIn;
    const assetsTotal = netClose + F.stock + F.enRoute + Math.max(0, F.cash), overdraft = Math.max(0, -F.cash);
    const equity = assetsTotal - F.advance - overdraft;
    const known = ebe - amort - outs;
    const other = equity - (F.capital + dotations + O.reserves - dividends) - known;
    const result = known + other;
    list.push({ key, name: bookName(key), kind: F.kind, lines, sub, ebe, amort, outs, other, result, dividends, capitalIn: F.capital - O.capital, dotIn, capex,
      actif: { gross, amortCum: gross - (netClose - wip.reduce((t, a) => t + a.gross, 0)), wip: wip.reduce((t, a) => t + a.gross, 0), net: netClose, stock: F.stock, enRoute: F.enRoute, cash: Math.max(0, F.cash), total: assetsTotal },
      passif: { capital: F.capital, dotations, reserves: O.reserves, result, dividends, equity, advance: F.advance, overdraft, total: equity + F.advance + overdraft },
      opening: { equity: O.capital + O.dotations + O.reserves, assets: netOpen + O.stock + O.enRoute + Math.max(0, O.cash) } });
    next[key] = bookCarry(F, assets, dotations, O.reserves + result - dividends, d1);
    if (key === 'snt') for (const a of F.assets) if (a.fresh) B.carts.push({ gross: a.gross, day: a.day });
  }
  B.base = next;
  const R = state.yearReports = state.yearReports || { economy: [], enterprises: [] };
  (R.accounts = R.accounts || []).unshift({ year, partial: B.partialFrom || null, list });
  delete B.partialFrom;
}
// Chaque semaine : les chantiers programmés par les programmes d'expansion, à leur échéance
function expansionProgramsWeek() {
  for (const t in state.enterprises) {
    const prog = state.enterprises[t].expansion;
    if (!prog) continue;
    for (const s of prog.schedule) { if (s.status === 'pending' && s.dueDay <= state.day) unlockExpansionSlot(t, s); }
  }
}
function unlockExpansionSlot(t, s) {
  const ent = state.enterprises[t];
  const before = state.projects.length;
  let err;
  if (s.kind === 'expand' || s.kind === 'extension') { // un niveau, ou l'extension d'un bâtiment plein
    const f = facilityById(s.facilityId);
    err = f ? createExpansion(f, true) : 'le site n’existe plus';
  } else err = launchEntSite(t); // un nouveau site, à l'endroit que l'entreprise choisit
  if (err) {
    s.status = 'impossible'; s.why = err;
    recordChoice('Entreprises publiques', `programme d’expansion : ${ENTERPRISES[t].name}`, `chantier impossible (${err}) ; la somme reste bloquée`);
    pushEvent('expimp:' + t + ':' + (s.facilityId || s.dueDay), 1, `${ENTERPRISES[t].name} : un chantier du programme d’expansion est impossible (${err}) ; la somme reste bloquée.`, goTo('holdings', 'Politique du capital', 'Répartition annuelle'));
    addLog(`${ENTERPRISES[t].name} : chantier du programme d’expansion impossible (${err}). La somme reste bloquée.`);
    return;
  }
  const p = state.projects[before];
  p.entType = t;
  p.name += ' (programme d’expansion)';
  // Dépassement : si le coût réel dépasse la somme débloquée (le prix a monté), le Trésor complète
  const real = projectPlan(p).total;
  if (real > s.cost + 0.5) {
    const over = real - s.cost;
    if (over <= spendableCapital() && over <= entCapLeft()) { ent.cash += over; ent.capital += over; state.pendingCapital += over; noteEntCap(t, 'topup', over); addLog(`${ENTERPRISES[t].name} : le chantier programmé coûte ${fmt(over)} de plus que prévu (${fmt(real)} au lieu de ${fmt(s.cost)}) ; le Trésor complète.`); }
    else addLog(`${ENTERPRISES[t].name} : le chantier programmé coûte ${fmt(over)} de plus que prévu ; le Trésor ne peut pas compléter pour l’instant${over > entCapLeft() ? ' (robinet annuel des entreprises publiques atteint)' : ''}.`);
  }
  s.status = 'launched'; s.projectId = p.id; s.realCost = real;
  ent.expansion.spent += s.cost;
  recordChoice('Entreprises publiques', `programme d’expansion : ${ENTERPRISES[t].name}`, `chantier débloqué (${fmt(s.cost)}${real > s.cost + 0.5 ? `, +${fmt(real - s.cost)} du Trésor` : ''}) — ${p.name}`);
  addLog(`${ENTERPRISES[t].name} : chantier du programme d’expansion débloqué (${fmt(s.cost)}) — ${p.name}.`);
}

// ================= Secteur privé =================
const privateProjects = () => state.projects.filter(p => p.private && p.status === 'active');
// Un chantier qui embauche et paie lui-même : celui d'une société privée, ou l'agrandissement financé par une entreprise publique
const selfBuilt = p => p.private || !!p.entType;
// Chantiers privés (correctifs avant la v3, lot 4) : autoconstruction, hors régie ; compteurs depuis le début de la partie
// Chantiers privés lancés et achevés depuis le début de la partie (les projets achevés restent dans la liste)
const privateStats = () => ({ started: state.projects.filter(p => p.private).length, done: state.projects.filter(p => p.private && p.status === 'done').length });
// Qui paie une dépense du chantier : la société, l'entreprise publique, ou l'État (achats de l'État)
function payProject(p, cost) {
  if (p.private) firmById(p.firmId).cash -= cost;
  else if (p.entType) { const e = enterpriseFor(p.entType); e.cash -= cost; bookAdd(e, 'capex', cost); }
  else flow('stateBuys', cost);
}
// Chaque mois, pour chaque société : intérêts à l'épargne, impôt sur les sociétés, remboursement, revenu des propriétaires
function firmsMonth() {
  let tax = 0, owners = 0;
  // Une société fermée qui vend encore ses restes : l'argent va à ses créanciers (l'épargne)
  for (const x of state.firms.filter(f => f.closed && f.cash > 0)) { state.debt.reserve += x.cash; x.recovered = (x.recovered || 0) + x.cash; x.cash = 0; }
  frichesMonth();
  for (const x of state.firms.filter(f => !f.closed)) {
    const interest = x.loan * (PRIVATE.loanRate + fxA('privateLoanRate')) / 12;
    const profit = x.monthMargin - interest;
    x.monthMargin = 0;
    x.cash -= interest;
    state.debt.reserve += interest;
    x.interestPaid = (x.interestPaid || 0) + interest;
    x.lossMonths = profit < 0 ? (x.lossMonths || 0) + 1 : 0;
    // Six mois de pertes d'affilée : faillite. Le site ferme, l'épargne prêtée est perdue.
    if (x.lossMonths >= PRIVATE.bankruptMonths) {
      liquidateFirm(x);
      continue;
    }
    // Concessions du sous-sol : une redevance sur les ventes du mois des mines privées, au Trésor
    if (fxA('royalty') > 0 && MINING_TYPES.includes(x.type)) {
      const sales = (x.cum || {}).sales || 0, r = Math.min(Math.max(0, x.cash), Math.max(0, sales - (x.royaltyBase ?? sales)) * fxA('royalty'));
      x.royaltyBase = sales;
      if (r > 0) { x.cash -= r; x.royaltyPaid = (x.royaltyPaid || 0) + r; tax += r; }
    } else x.royaltyBase = (x.cum && x.cum.sales) || 0;
    if (profit <= 0 || x.cash <= 0) { x.lastProfit = profit; continue; }
    const t = profit * state.corporateTaxRate;
    x.cash -= t;
    x.taxPaid = (x.taxPaid || 0) + t;
    tax += t;
    const after = Math.min(profit - t, Math.max(0, x.cash));
    const repay = Math.min(x.loan, after * (x.loan > 0 ? PRIVATE.repayShare : 0));
    x.loan -= repay;
    x.cash -= repay;
    state.debt.reserve += repay;
    const paidOut = Math.max(0, Math.min(after - repay, x.cash - x.wagesMonth * PRIVATE.workingCapitalMonths / 2));
    x.cash -= paidOut;
    x.paidOut = (x.paidOut || 0) + paidOut;
    owners += paidOut;
    state.ownersCash += paidOut; // versé aux propriétaires au fil du mois suivant
    x.lastProfit = profit;
    if (x.loan < 1 && !x.repaid) { x.loan = 0; x.repaid = true; addLog(`${x.name} a remboursé son prêt : ses propriétaires peuvent réinvestir l’épargne dans une autre affaire.`); }
  }
  state.lastCorporateTax = tax;
  flow('corporateTax', tax);
  state.privateIncomeMonth = owners; // revenu des propriétaires (fondateurs), versé au mois suivant
}
// ---------- Faillite et friches ----------
// Faillite : les ouvriers retournent au marché du travail, les stocks sont rachetés à prix réduit (Société nationale ;
// les vivres par les commerçants), la caisse rembourse les créanciers, et le bâtiment devient une friche qui ne bloque plus la case.
function liquidateFirm(x) {
  x.closed = true;
  const f = facilityById(x.facilityId);
  if (f) for (const q in f.wanted) f.wanted[q] = 0;
  let sold = 0;
  for (const g in x.unsold) {
    const q = Math.max(0, x.unsold[g] || 0);
    if (q < 1e-6) continue;
    const price = marketPrice(g) * FRICHE.liquidationShare;
    const food = false; // les commerçants ne rachètent plus en commun : la Société nationale rachète tout
    const buyerCash = state.snd.cash;
    const take = Math.min(q, Math.max(0, buyerCash) / Math.max(1e-9, price));
    if (take <= 1e-6) continue;
    if (food) {
      // Les vivres : rachetés par les commerçants, qui les sortent de l'entrepôt et les revendent aux ménages
      state.traders.cash -= take * price;
      state.market.stock.food = (state.market.stock.food || 0) + take;
      let left = take;
      for (const w of warehouses()) { const k = Math.min(left, Math.max(0, w.stock.food || 0)); w.stock.food -= k; left -= k; if (left <= 1e-9) break; }
    } else {
      state.snd.cash -= take * price; state.snd.week.purchases += take * price; state.snd.cum.purchases += take * price;
      sndReceive(g, take, price);
    }
    x.unsold[g] -= take; x.cash += take * price; sold += take * price;
  }
  // La caisse rembourse ce qu'elle peut aux prêteurs ; le reste du prêt est perdu pour l'épargne
  const back = Math.max(0, Math.min(x.cash, x.loan));
  x.cash -= back; state.debt.reserve += back;
  x.lostLoan = x.loan - back;
  x.loan = 0;
  if (f) f.ruin = { since: state.day, firmName: x.name };
  if (f) pushEvent('friche:' + f.id, 1, `Nouvelle friche : ${x.name} a fait faillite en ${cellName(f)} (reprise, démolition ou abandon).`, goTo('holdings', 'Friches'));
  state.bankruptcies = (state.bankruptcies || 0) + 1;
  addLog(`Faillite de ${x.name} : six mois de pertes. Les ouvriers retournent au marché du travail ; stocks rachetés ${fmt(sold)} ; ${fmt(back)} remboursés à l’épargne, ${fmt(x.lostLoan)} perdus. Le site devient une friche${f ? ` en ${cellName(f)}` : ''} : reprise, démolition ou abandon (Économie).`);
}
const friches = () => state.facilities.filter(f => f.ruin);
// Coût de construction d'origine d'un site, et prix de reprise d'une friche
const siteBuildCost = type => { const tpl = PROJECTS[facilityTemplate(type)]; return Object.entries(tpl.materials).reduce((s, [m, q]) => s + q * sndPrice(m), 0) + Object.entries(tpl.labor).reduce((s, [q, l]) => s + l.monthMen * WAGES[q], 0); };
const takeoverPrice = f => { const tpl = PROJECTS[facilityTemplate(f.type)];
  const c = cellOf(f);
  return (specCost(stoneSpec(tpl, c)) + ((f.level || 1) - 1) * specCost(stoneSpec(tpl.levelSpec, c)) + (f.ext || 0) * specCost(stoneSpec(tpl.extensionSpec, c))) * FRICHE.takeoverShare; };
// Chaque mois : une friche sans repreneur se dégrade ; au bout de quelques mois, elle tombe en ruine et la case se libère
function frichesMonth() {
  for (const f of friches()) {
    if (state.day - f.ruin.since < FRICHE.decayMonths * 30.44) continue;
    removeFacility(f);
    addLog(`La friche de ${f.ruin.firmName} en ${cellName(f)} est tombée en ruine, faute de repreneur : la case est libre.`);
  }
}
function removeFacility(f) {
  state.facilities = state.facilities.filter(x => x !== f);
  for (const x of state.firms) if (x.facilityId === f.id) x.facilityId = null;
}
// Reprise d'une friche par une régie publique : le Trésor paie le prix aux créanciers, puis le fonds de roulement de l'entreprise
function takeOverPublic(f) {
  if (!f || !f.ruin) return 'Ce site n’est pas une friche.';
  const price = takeoverPrice(f);
  const def = FACILITIES[f.type];
  const capital = Object.entries(def.start).reduce((s, [q, n]) => s + n * WAGES[q], 0) * ENTERPRISE.capitalMonths;
  if (price + capital > spendableCapital()) return NO_CAPITAL;
  state.treasury -= price;
  state.debt.reserve += price; // payé aux créanciers de la société
  const name = f.ruin.firmName;
  f.ruin = null; delete f.firm; f.wanted = { ...def.start };
  f.bookTakeover = { cost: price, day: state.day }; // comptes annuels : le prix payé par le Trésor, apporté à l'entreprise
  const ent = enterpriseFor(f.type);
  ent.cash += capital; ent.capital += capital; state.pendingCapital += capital;
  addLog(`Reprise de la friche de ${name} en ${cellName(f)} par les ${ENTERPRISES[f.type].name} : ${fmt(price)} aux créanciers, ${fmt(capital)} de fonds de roulement.`);
  return null;
}
// Reprise par un investisseur privé : il emprunte à l'épargne le prix (versé aux créanciers) et son fonds de roulement
function takeOverPrivate(f) {
  const def = FACILITIES[f.type];
  const price = takeoverPrice(f);
  const wagesMonth = Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0);
  const cash = wagesMonth * PRIVATE.workingCapitalMonths;
  if (state.debt.reserve - cash < PRIVATE.keepReserveMonths * monthlyExpenses()) return false;
  // Le prix va aux créanciers (l'épargne) : seul le fonds de roulement sort vraiment de la réserve
  state.debt.reserve -= cash;
  const name = f.ruin.firmName;
  const firm = { id: state.nextId++, type: f.type, name: `${def.name} privée ${cellName(f)} (reprise)`, private: true, cash, loan: price + cash, borrowed: price + cash,
    unsold: {}, week: emptyAccounts(), cum: emptyAccounts(), monthMargin: 0, wagesMonth, startDay: state.day, facilityId: f.id, leader: makeLeader(false) };
  state.firms.push(firm);
  f.ruin = null; f.firm = firm.id; f.wanted = { ...def.start };
  addLog(`Un investisseur reprend la friche de ${name} en ${cellName(f)} : ${fmt(price)} aux créanciers, ${fmt(cash)} de fonds de roulement, empruntés à l’épargne.`);
  return true;
}
// Démolition : une petite équipe locale, payée par le Trésor ; la case est libre tout de suite
function demolish(f) {
  if (!f || !f.ruin) return 'Ce site n’est pas une friche.';
  if (FRICHE.demolishCost > spendableCapital()) return NO_CAPITAL;
  state.pendingOther += FRICHE.demolishCost;
  removeFacility(f);
  addLog(`Friche de ${f.ruin.firmName} en ${cellName(f)} démolie (${fmt(FRICHE.demolishCost)}) : la case est libre.`);
  return null;
}

// Le dépôt d'un entrepôt démoli : ce que ses chantiers, camps et sites n'attendent pas part aux entrepôts les plus proches qui ont de la place
function evacuate(d, held) {
  for (const g of Object.keys(d.stock)) {
    if (GOODS[g].well) continue;
    let q = (d.stock[g] || 0) - (held[d.id + ':' + g] || 0) - sumQty(state.transports, o => o.from === d.id && o.good === g);
    for (const w of byDistanceFrom(d, warehouses().filter(x => takesOutput(x, g) || whAccepts(x, g, 'reserve')))) {
      if (q < 1) break;
      const n = Math.min(q, freeSpace(w) / GOODS[g].tons);
      if (n >= 1) { addTransport(g, n, d.id, w.id); q -= n; }
    }
  }
}
// Démolir un bâtiment : entrepôt, quai sauvage ou port (jamais le dernier), site public (une friche suit sa propre règle).
// Une équipe locale payée par le Trésor (DEMOLITION.cost), tout de suite. Un entrepôt démoli laisse son stock sur place : la
// logistique le reprend quand on en a besoin ailleurs ; ses charrettes rejoignent l'entrepôt le plus proche ; les navires
// attendus à un port démoli vont au port d'arrivée (s'il l'était, ce rôle passe à un autre port). Un site démoli rend sa terre et ses ouvriers.
function demolishBuilding(kind, id) {
  if (kind === 'site') {
    const f = facilityById(id);
    if (!f) return 'Ce site n’existe plus.';
    if (f.ruin) return demolish(f);
    if (f.firm) return 'Ce site appartient à une société privée : elle seule peut le fermer.';
    if (state.projects.some(p => p.facilityId === f.id && p.status !== 'done')) return 'Un agrandissement est en cours sur ce site.';
    if (DEMOLITION.cost > spendableCapital()) return NO_CAPITAL;
    state.pendingOther += DEMOLITION.cost;
    const name = facilityName(f);
    removeFacility(f);
    addLog(`${name} démoli (${fmt(DEMOLITION.cost)}) : la terre est libre, les ouvriers retournent au marché du travail ; le stock reste sur place jusqu’à ce que la logistique le reprenne.`);
    return null;
  }
  const d = depotById(id);
  if (!d || !d.warehouse) return 'Cet entrepôt n’existe plus.';
  if (isPortDepot(d) && allPorts().length <= 1) return 'Le dernier port ne se démolit pas : les navires ont besoin d’un point d’arrivée.';
  const growing = p => p.status !== 'done' && (p.warehouseId === d.id || (p.depotId === d.id && ((PROJECTS[p.type] || {}).effect || {}).portLevel));
  if (state.projects.some(growing)) return 'Un agrandissement est en cours sur ce bâtiment.';
  if (DEMOLITION.cost > spendableCapital()) return NO_CAPITAL;
  state.pendingOther += DEMOLITION.cost;
  const name = d.name, P = portAt(d);
  if (P) {
    if (P === state.port) reassignLanding(P); // son rôle de port d'arrivée passe à un autre port
    state.extraPorts = state.extraPorts.filter(x => x !== P);
    for (const sh of state.ships) if (sh.portId === d.id) sh.portId = state.port.depotId;
  }
  const to = byDistanceFrom(d, warehouses().filter(w => w !== d))[0];
  if (to) to.carts = (to.carts || 0) + (d.carts || 0);
  d.carts = 0; d.warehouse = false; d.reserve = {}; delete d.level; delete d.annexes;
  d.name = `Dépôt ${cellName(d)} (${P ? 'port' : 'entrepôt'} démoli)`;
  d.demolished = true; // chaque semaine, ce dont ses chantiers et sites n'ont pas besoin part aux entrepôts voisins (evacuate)
  addLog(`${name} démoli (${fmt(DEMOLITION.cost)})${to ? ` : ses charrettes rejoignent ${to.name}` : ''}${P ? `, les navires attendus vont à ${portDepot().name}` : ''} ; son stock (${fmt(stockTons(d))} t) part aux entrepôts voisins à mesure qu’ils ont de la place, sauf ce qu’attendent les chantiers et les sites de la case.`);
  return null;
}
// Une société à court de trésorerie emprunte encore à l'épargne ; si l'épargne est vide, ses ouvriers ne sont plus payés
function firmsOverdraft() {
  for (const x of state.firms.filter(f => !f.closed)) {
    if (x.cash >= 0) continue;
    const need = -x.cash;
    const lent = Math.min(need, state.debt.reserve);
    state.debt.reserve -= lent;
    x.loan += lent;
    x.cash += lent;
    x.repaid = false;
    x.unpaid = x.cash < 0;
  }
}
// Où la demande n'est pas servie par la production locale : ce qui s'importe, ou ce qu'on n'arrive pas à livrer
// Demande d'exportation non servie d'un bien, par mois (patch 2, lot 7) : les volumes des contrats non livrés le mois écoulé,
// et les volumes encore libres des lignes d'accords commerciaux plafonnées ; en quantité et en valeur (au prix de l'acheteur)
function exportDemandMonth(g) {
  let q = 0, v = 0;
  for (const c of state.contracts || []) if (c.good === g && c.lastMonth) {
    const s = Math.max(0, c.lastMonth.required - c.lastMonth.delivered);
    q += s; v += s * (c.price ?? exportPrice(g, c.partner));
  }
  for (const a of activeAgreements()) for (const l of a.lines) {
    if (l.good !== g || l.side !== 'buy' || !(l.monthly > 0) || !(l.price > 0) || !routeOpen(a.country)) continue;
    if ((state.contracts || []).some(c => c.partner === a.country && c.good === g)) continue; // ligne servie par un contrat ferme
    const f = Math.max(0, l.monthly - (l.lastMonth || 0));
    q += f; v += f * l.price;
  }
  return { q, v };
}
function privateSignals() {
  const m = WEEKS_PER_MONTH, sig = {};
  const h = state.hh;
  // Demande non servie : importations et manques des ateliers (marché intérieur), plus la demande d'exportation non servie ;
  // moins les invendus des producteurs du pays. L'huile de palme suit la règle commune.
  const unserved = (g, domestic) => {
    const ex = exportDemandMonth(g), unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    const total = domestic + ex.q, net = Math.max(0, total - unsold);
    return total > 1e-9 ? net * (domestic * marketPrice(g) + ex.v) / total : 0;
  };
  sig.farm = unserved('food', h ? qOf('food', h.supply.importT) * m : 0);
  for (const type of PRIVATE.types.filter(t => t !== 'farm')) {
    const g = FACILITIES[type].output;
    sig[type] = unserved(g, (GOODS[g].exportOnly ? 0 : state.trade.imports[g] || 0) + (((state.lastWk || {}).short || {})[g] || 0) * m);
    const cd = constructionDemand(g); // matériaux de construction : le manque projeté sur l'année qui vient (moins les invendus), par mois
    if (cd) sig[type] = Math.max(0, cd.total - cd.cap - sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0)) / 12 * marketPrice(g);
  }
  // Moins ce que produiront les sites en chantier (publics ou privés) : on n'investit pas deux fois sur la même demande
  for (const t of PRIVATE.types) {
    const def = FACILITIES[t];
    const building = state.projects.filter(p => p.status === 'active' && (p.type === facilityTemplate(t) || (p.type === 'expand' && (facilityById(p.facilityId) || {}).type === t))).length;
    const perSite = siteOutputMonth(def);
    sig[t] = Math.max(0, (sig[t] || 0) - building * perSite * marketPrice(def.output));
    // Un atelier sans intrant produit sur place ne trouve pas d'investisseur
    if (Object.entries(inputsOf(def)).some(([g, per]) => localOutput(g) * m < perSite * per)) sig[t] = 0;
  }
  return sig;
}
// Mines et carrières : propriété du sous-sol (choix fondateur de l'Économie)
const MINING_TYPES = ['quarry', 'clayPit', 'ironMine'];
const privateTypes = () => { const m = fxS('privateMining', 'mixed'); return m === 'none' ? PRIVATE.types.filter(t => !MINING_TYPES.includes(t)) : m === 'all' ? [...PRIVATE.types, 'ironMine'] : PRIVATE.types; };
function privateInvest() {
  if (privateProjects().length >= PRIVATE.maxProjects) return;
  const sig = privateSignals();
  // Une société rentable, à plein effectif, dont la demande n'est pas servie : elle emprunte pour agrandir son site
  for (const x of state.firms.filter(f => !f.closed && f.facilityId && (f.lastProfit || 0) > 0 && f.loan < f.borrowed * 0.5)) {
    const f = facilityById(x.facilityId);
    if (!f || (f.level || 1) >= siteMaxLevel(f) || (sig[x.type] || 0) < PRIVATE.minSignal) continue;
    if (Object.keys(FACILITIES[f.type].max).some(q => (f.wanted[q] || 0) < maxOf(f, q))) {
      // Avant d'agrandir, elle embauche jusqu'au plafond de son site
      for (const q in FACILITIES[f.type].max) f.wanted[q] = maxOf(f, q);
      return;
    }
    const before = state.projects.length;
    if (createExpansion(f)) continue;
    const p = state.projects[before];
    const cost = projectPlan(p).total;
    if (state.debt.reserve - cost < PRIVATE.keepReserveMonths * monthlyExpenses()) { state.projects = state.projects.filter(y => y !== p); continue; }
    state.debt.reserve -= cost;
    x.loan += cost; x.borrowed += cost; x.cash += cost; x.repaid = false; // l'argent emprunté va dans sa caisse : il paie le chantier
    addLog(`${x.name} emprunte ${fmt(cost)} à l’épargne pour agrandir son site (niveau ${fmt((f.level || 1) + 1)}).`);
    return;
  }
  // Une friche du type demandé se reprend avant de bâtir du neuf (prix réduit)
  for (const t of privateTypes().filter(t => sig[t] >= PRIVATE.minSignal).sort((a, b) => sig[b] - sig[a])) {
    const f = friches().find(x => x.type === t);
    if (f && takeOverPrivate(f)) return;
  }
  const type = privateTypes().filter(t => sig[t] >= PRIVATE.minSignal).sort((a, b) => sig[b] - sig[a])
    .find(t => { const tpl = PROJECTS[facilityTemplate(t)]; return !siteError(tpl, privateSite(tpl)); });
  if (!type) return;
  const tpl = PROJECTS[facilityTemplate(type)];
  const site = privateSite(tpl);
  // Palmeraie, pêcherie, forêt : il faut l'accord explicite du ministère de tutelle (un dossier, que le joueur tranche)
  if (CONCESSION.types.includes(type) && !fxS('concessionAuto', false)) { // titres privés : la concession est accordée d'office
    if (state.dossiers.some(d => d.type === 'concession' && d.data.type === type)) return;
    if (((state.concessionRefused || {})[type] || 0) > state.day) return;
    const m = siteMinistry(type);
    state.dossiers.push({ id: state.nextId++, type: 'concession', ministry: m, day: state.day, until: 0,
      title: `Demande de concession : ${FACILITIES[type].name.toLowerCase()} en ${cellName(site)}`,
      text: `Un investisseur privé demande à exploiter ${type === 'palm' ? 'la palmeraie naturelle' : type === 'fishery' ? 'le rivage et le poisson' : 'la forêt'} de la case ${cellName(site)}. Il emprunterait à l’épargne privée pour bâtir et embaucher lui-même.`,
      effect: `Une ${FACILITIES[type].name.toLowerCase()} privée en ${cellName(site)}, à côté des sites publics ; ${type === 'palm' ? 'les palmiers de la case sont partagés' : type === 'fishery' ? 'le stock de poisson de la case est partagé' : 'la forêt de la case recule plus vite'}.`,
      cost: 0, delay: 'chantier privé, sans file des Travaux publics', refusal: `L’investisseur attend ${fmt(CONCESSION.refusedWaitWeeks)} semaines avant de redemander.`,
      acceptLabel: 'Accorder la concession', refuseLabel: 'Refuser', noPenalty: true, groups: {}, data: { type, x: site.x, y: site.y } });
    addLog(`${bureauName(m)} : un investisseur demande une concession (${FACILITIES[type].name.toLowerCase()} en ${cellName(site)}).`);
    return;
  }
  return startPrivateSite(type, site);
}
// Un investisseur privé bâtit un site : il emprunte le chantier et son fonds de roulement à l'épargne privée
function startPrivateSite(type, site) {
  const tpl = PROJECTS[facilityTemplate(type)];
  if (siteError(tpl, site)) return siteError(tpl, site);
  const p = createProject(facilityTemplate(type));
  p.x = site.x; p.y = site.y;
  const def = FACILITIES[type];
  const wagesMonth = Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0);
  const cost = projectPlan(p).total + wagesMonth * PRIVATE.workingCapitalMonths;
  if (state.debt.reserve - cost < PRIVATE.keepReserveMonths * monthlyExpenses()) { state.projects = state.projects.filter(x => x !== p); return 'L’épargne privée ne suffit plus à financer l’investisseur.'; }
  const firm = { id: state.nextId++, type, name: `${def.name} privée ${cellName(site)}`, private: true, cash: cost, loan: cost, borrowed: cost, // le prêt paie le chantier et le fonds de roulement
    unsold: {}, week: emptyAccounts(), cum: emptyAccounts(), monthMargin: 0, wagesMonth, startDay: state.day, leader: makeLeader(false) };
  state.debt.reserve -= cost;
  state.firms.push(firm);
  p.private = true;
  p.firmId = firm.id;
  p.name = `${tpl.name} (privé)`;
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); state.firms = state.firms.filter(x => x !== firm); state.debt.reserve += cost; return err; }
  addLog(`Un investisseur privé emprunte ${fmt(cost)} à l’épargne et lance ${tpl.name.toLowerCase()} en ${cellName(site)}.`);
  return null;
}
// Le site d'un investisseur : la case valide la plus proche d'un entrepôt
function privateSite(tpl) {
  const ws = warehouses();
  return state.cells.filter(c => isLandCell(c) && !siteError(tpl, c))
    .sort((a, b) => Math.min(...ws.map(w => cartDays(cellOf(w), a))) - Math.min(...ws.map(w => cartDays(cellOf(w), b))))[0] || homeCell();
}

// ================= Ménages et commerçants (agrégés) =================
// Part de la population dans des cases administrées : l'impôt n'est collecté que là
function adminShare() {
  let p = 0, a = 0;
  for (const c of state.cells) if (c.pop > 0) { p += c.pop; a += c.pop * Math.min(1, c.coverage); }
  return p ? a / p : 0;
}
// Travail indépendant : les terres et ateliers autour de la capitale, des bourgs et des hameaux
// Places d'indépendants : les hectares libres des cases habitées (capitale, bourgs, hameaux), 1 ha chacun
const indepHa = () => SPACE.independentHa * fxM('indepHa'); // hectares d'un indépendant (régime foncier)
const independentSlots = () => Math.floor(settlementCells().reduce((t, c) => t + freeHa(c) / indepHa(), 0));
const GROUP_ORDER_JOBS = ['founders', 'migrants', 'contract'];   // les résidents d'abord (fondateurs, puis migrants), les contractuels ensuite
const GROUP_ORDER_LAND = ['founders', 'migrants'];               // les fondateurs ont les terres
// Répartition des actifs de chaque groupe : salariés (par qualification), indépendants, chômeurs
function allocateLabor() {
  const out = {};
  for (const k in state.groups) out[k] = { salaried: {}, salariedN: 0, indep: 0, unemployed: 0, actives: groupActives(state.groups[k]), pop: groupPop(state.groups[k]), wages: 0 };
  const left = {};
  for (const k in state.groups) left[k] = { ...state.groups[k].actives };
  for (const q of QS) {
    let jobs = Math.min(laborPool(q), state.labor ? state.labor.total[q] || 0 : 0) + (state.facilityWorkers[q] || 0) + merchantJobs(q) + (state.corps[q] ? corpsAtWork(q) : 0) + ((state.privateBuilders || {})[q] || 0) + ((state.researchStaff || {})[q] || 0);
    const want = GROUP_ORDER_JOBS.reduce((t, k) => t + (left[k][q] || 0), 0);
    const ratio = fxS('jobOrder', 'priority') === 'equal' && want > jobs ? jobs / want : 1; // égalité : chacun à proportion de ses actifs
    for (const k of GROUP_ORDER_JOBS) {
      const n = Math.min(jobs, (left[k][q] || 0) * ratio);
      out[k].salaried[q] = n;
      out[k].salariedN += n;
      out[k].wages += n * WAGES[q] / WEEKS_PER_MONTH;
      left[k][q] -= n;
      jobs -= n;
    }
  }
  // Supplément des contractuels, versé par l'Intérieur
  out.contract.wages += ((out.contract.salaried.N || 0) * WAGES.N + (out.contract.salaried.T || 0) * WAGES.T) * Math.max(0, state.channels.visiwani.wage - 1) / WEEKS_PER_MONTH;
  let slots = independentSlots();
  for (const k of GROUP_ORDER_LAND) {
    const free = QS.reduce((s, q) => s + (left[k][q] || 0), 0);
    out[k].indep = Math.min(slots, free);
    slots -= out[k].indep;
  }
  state.indepLast = Object.values(out).reduce((t, x) => t + x.indep, 0);
  for (const k in out) out[k].unemployed = out[k].actives - out[k].salariedN - out[k].indep;
  return out;
}
// Revenus de la semaine par groupe : salaires, revenu des indépendants, et pour les fondateurs (propriétaires et commerçants)
// les bénéfices privés (loyers, charroi, marges, dividendes des sociétés). L'impôt porte sur les salaires et les bénéfices.
// Rien n'arrive par magie : les ménages ne dépensent que ce qu'ils ont reçu (la bourse de la semaine), payé par quelqu'un :
// salaires versés par l'État, les entreprises et les sociétés ; ventes des indépendants aux autres ménages ; bénéfices versés.
// Les salaires se répartissent entre les groupes selon leurs postes ; les ventes des indépendants selon leurs indépendants.
function groupIncomes(P = null) {
  const A = allocateLabor();
  P = P || estimatePurse(A);
  const share = adminShare() * efficiency('finance');
  const rate = state.taxRate * share * fxM('taxCollect');
  // Capitation (par actif) et impôt foncier (hectares des indépendants, places de logement) : base fiscale choisie à la fondation des Finances
  const placesAll = Object.values(state.places || {}).reduce((t, v) => t + v, 0), popAll = Object.values(A).reduce((t, a) => t + a.pop, 0) || 1;
  const totW = Object.values(A).reduce((t, a) => t + a.wages, 0), totI = Object.values(A).reduce((t, a) => t + a.indep, 0);
  const out = {};
  for (const k in A) {
    const a = A[k];
    const wages = totW > 0 ? P.wages * a.wages / totW : k === 'founders' ? P.wages : 0;
    const independent = totI > 0 ? P.indep * a.indep / totI : k === 'founders' ? P.indep : 0;
    const profits = k === 'founders' ? P.profits : 0;
    const taxable = wages + profits, income = wages + independent + profits;
    const direct = (fxA('capitation') * a.actives + fxA('landTax') * a.indep * indepHa() + fxA('landTaxPlace') * placesAll * a.pop / popAll) / WEEKS_PER_MONTH * share;
    out[k] = { ...a, wages, profits, independent, income, taxable, direct, tax: Math.min(income, taxable * rate + direct) }; // jamais plus que le revenu
  }
  return out;
}
// Bourse estimée (prévisions, début de partie) : les salaires des postes pourvus, le revenu type des indépendants
function estimatePurse(A = allocateLabor()) {
  return { wages: Object.values(A).reduce((t, a) => t + a.wages, 0), indep: Object.values(A).reduce((t, a) => t + a.indep, 0) * HOUSEHOLDS.independentIncomeMonth * 0.2 / WEEKS_PER_MONTH, // l'indépendant mange surtout sa récolte
    profits: state.hh ? state.hh.profits || 0 : 0 };
}
function householdEstimate() {
  const G = groupIncomes();
  const sum = f => Object.values(G).reduce((s, x) => s + f(x), 0);
  return { groups: G, pop: sum(x => x.pop), actives: sum(x => x.actives), employed: sum(x => x.salariedN), independents: sum(x => x.indep),
    unemployed: sum(x => x.unemployed), wages: sum(x => x.wages), independent: sum(x => x.independent), profits: sum(x => x.profits),
    income: sum(x => x.income), taxable: sum(x => x.taxable), tax: sum(x => x.tax), direct: sum(x => x.direct || 0) };
}
// ---------- Logement (phase 3) ----------
// Places bâties par case (state.places) ; les lots disent combien on peut en bâtir sur la case
const placesAt = c => (state.places || {})[idx(c.x, c.y)] || 0;
const isCapital = c => c.x === state.landing.x && c.y === state.landing.y;
const lotsAt = c => (isCapital(c) ? HOUSING.capitalLots : 0) + townsAt(c).reduce((t, x) => t + x.housing, 0) || HOUSING.unplannedLots;
// L'État est présent : un bâtiment public sur la case (bureau, entrepôt, port, site public, chantier public, bourg) ou une couverture non nulle
const statePresent = c => c.coverage > 0 || isCapital(c) || !!townAt(c) || state.offices.some(o => o.x === c.x && o.y === c.y)
  || state.depots.some(d => d.x === c.x && d.y === c.y && d.warehouse) || state.facilities.some(f => f.x === c.x && f.y === c.y && !f.firm && !f.ruin)
  || state.projects.some(p => p.x === c.x && p.y === c.y && p.status === 'active' && !p.private);
// Où les ménages peuvent bâtir : les cases habitées où l'État est présent, qui manquent de places et ont des lots
function housingSites() {
  return state.cells.filter(c => c.pop > 0 && statePresent(c)).map(c => ({ c, deficit: c.pop - placesAt(c), room: lotsAt(c) - placesAt(c) }))
    .filter(x => x.deficit > 0 && x.room > 0).sort((a, b) => (isCapital(b.c) - isCapital(a.c)) || b.deficit - a.deficit);
}
// Matériaux à portée d'une case : les entrepôts à moins de quelques jours de charrette, les plus proches d'abord
const reachableWarehouses = c => byDistanceFrom(c, warehouses().filter(w => cartDays(cellOf(w), c) <= HOUSING.reachCartDays));
const placeCost = () => Object.entries(HOUSING.perPlace).reduce((t, [g, q]) => t + q * sndPrice(g), 0);
// Le prix le plus haut auquel un bien s'achète à portée d'une case : aux producteurs (prix du marché) ou à la Société (prix rendu au dépôt)
const priceNear = (c, g) => Math.max(marketPrice(g), sndPrice(g), ...reachableWarehouses(c).map(w => sndPrice(g, w)));
const placeCostAt = c => Object.entries(HOUSING.perPlace).reduce((t, [g, q]) => t + q * priceNear(c, g), 0);
// Prend des matériaux dans les entrepôts à portée et les achète à leurs propriétaires, dans la limite d'un budget ; renvoie ce qui a été payé
function takeMaterials(c, g, qty, budget = Infinity) {
  let left = qty, paid = 0;
  for (const w of reachableWarehouses(c)) {
    const k = Math.min(left, freeStock(w, g), Math.max(0, budget - paid) / Math.max(1e-9, marketPrice(g), sndPrice(g, w)));
    if (k <= 1e-9) continue;
    w.stock[g] -= k;
    paid += buyGoods(g, k, w);
    left -= k;
    if (left <= 1e-9) break;
  }
  return { got: qty - left, paid };
}
const availableNear = (c, g) => reachableWarehouses(c).reduce((t, w) => t + Math.max(0, freeStock(w, g)), 0);
// Chaque semaine : les ménages bâtissent des places là où il en manque (épargne et bois permettant), entretiennent le stock ;
// le quai entretient ses abris. Sans épargne ou sans bois : habitat précaire (mécontentement, déjà compté).
function housingWeek() {
  const H = HOUSING, P = state.places = state.places || {};
  const rec = state.housingWk = { built: 0, cost: 0, upkeep: 0, upkeepCost: 0, decayed: 0, why: null, quay: 0, quayShort: 0 };
  // La bourse du logement : le poste logement du panier de la semaine (plus l'épargne n'y entre plus)
  let budget = Math.max(0, state.housingPurse || 0);
  state.housingPurse = 0;
  const spend = v => { budget -= v; };
  // 1. Entretien : 5 % du stock par an, d'abord (sinon les places se dégradent)
  const total = Object.values(P).reduce((t, n) => t + n, 0);
  if (total > 0) {
    const share = H.upkeepYear / WEEKS_PER_YEAR;
    let done = 1;
    for (const [i, n] of Object.entries(P)) {
      const c = state.cells[i];
      const need = n * share;
      let ok = 1;
      for (const [g, q] of Object.entries(H.perPlace)) {
        const want = need * q, can = Math.min(want, availableNear(c, g), budget / Math.max(1e-9, priceNear(c, g)));
        const r = can > 1e-9 ? takeMaterials(c, g, can, budget) : { got: 0, paid: 0 };
        spend(r.paid); rec.upkeepCost += r.paid;
        gflow(g, 'housing', r.got);
        ok = Math.min(ok, want > 0 ? r.got / want : 1);
      }
      const lost = need * (1 - ok);
      if (lost > 1e-9) { P[i] = Math.max(0, n - lost); rec.decayed += lost; }
      rec.upkeep += need * ok;
      done = Math.min(done, ok);
    }
    if (done < 0.999) rec.why = 'entretien incomplet : bois ou épargne manquent, des places se dégradent';
  }
  // 2. Construction : les places qui manquent (avec une petite marge pour les arrivants), là où l'État est présent
  const hs = housingState();
  let want = Math.min(H.maxPlacesPerWeek, Math.max(0, Math.ceil(hs.pop * (1 + H.vacancy) - hs.usable)));
  for (const x of housingSites()) {
    if (want <= 0) break;
    const unit = placeCostAt(x.c); // au prix le plus haut à portée : les ménages ne dépensent jamais plus que leur poste logement
    let n = Math.min(want, x.deficit + Math.ceil(x.c.pop * H.vacancy), x.room);
    n = Math.min(n, Math.floor(budget / Math.max(1e-9, unit)));
    for (const [g, q] of Object.entries(H.perPlace)) n = Math.min(n, Math.floor(availableNear(x.c, g) / q));
    if (n <= 0) {
      rec.why = rec.why || (budget < unit ? 'poste logement des ménages insuffisant' : `bois à portée insuffisant en ${cellName(x.c)} (${Object.keys(H.perPlace).map(g => `${GOODS[g].name.toLowerCase()} ${qtyLabel(g, availableNear(x.c, g))}`).join(', ')})`);
      continue;
    }
    for (const [g, q] of Object.entries(H.perPlace)) {
      const r = takeMaterials(x.c, g, n * q, budget);
      spend(r.paid); rec.cost += r.paid;
      gflow(g, 'housing', r.got);
    }
    P[idx(x.c.x, x.c.y)] = placesAt(x.c) + n;
    rec.built += n;
    want -= n;
  }
  if (!rec.built && !rec.why && want > 0 && hs.total > 0) rec.why = housingSites().length ? 'rien à bâtir cette semaine' : 'les sans-logis vivent hors de la présence de l’État (pas de lots où bâtir)';
  // 3. Le loyer : payé aux propriétaires fondateurs par les seuls ménages locataires (contractuels, migrants) ; le reste est épargné
  {
    const pop = Object.values(state.groups).reduce((t, g) => t + groupPop(g), 0);
    const tenants = pop > 0 ? (groupPop(state.groups.contract) + groupPop(state.groups.migrants)) / pop : 0;
    const left = Math.max(0, budget), rentPaid = left * tenants;
    toHH('profits', rentPaid, 'rent');
    state.debt.reserve += left - rentPaid;
    rec.rent = rentPaid;
    budget = 0;
  }
  // 4. Le quai : abris et magasins en bois scié, payés par le Commerce
  for (const Pt of allPorts()) {
    const need = (QUAY_SHEDS[portLevel(Pt)] || 0) / WEEKS_PER_MONTH;
    if (need <= 0) { Pt.shedShort = false; continue; }
    const d = depotById(Pt.depotId);
    const k = Math.min(need, freeStock(d, 'sawnWood'));
    if (k > 1e-9) { d.stock.sawnWood -= k; const paid = buyGoods('sawnWood', k, d); flow('stateBuys', paid); gflow('sawnWood', 'state', k); }
    rec.quay += k;
    Pt.shedShort = k < need * 0.5;
    if (Pt.shedShort) rec.quayShort += need - k;
  }
  // Statistiques du mois
  const M = state.housingMonth = state.housingMonth || { built: 0, cost: 0, decayed: 0 };
  M.built += rec.built; M.cost += rec.cost + rec.upkeepCost; M.decayed += rec.decayed;
}
// Logement : les places bâties, puis les camps (en service ou laissés). Les derniers arrivés logent les derniers.
function housingState() {
  const capacity = Object.values(state.places || {}).reduce((s, n) => s + n, 0)
    + state.projects.reduce((s, p) => s + (!p.camp ? 0 : p.camp.status === 'hamlet' ? maxWorkers(p) : p.camp.status === 'active' ? p.camp.occupants || 0 : 0), 0);
  // Une place ne loge que ceux qui vivent sur sa case : les places vides d'une case ne logent pas les habitants d'une autre
  const campsAt = {};
  for (const p of state.projects) if (p.camp && p.camp.status === 'hamlet') { const i = idx(p.x, p.y); campsAt[i] = (campsAt[i] || 0) + maxWorkers(p); }
  let usable = state.projects.reduce((s, p) => s + (p.camp && p.camp.status === 'active' ? p.camp.occupants || 0 : 0), 0);
  state.cells.forEach((c, i) => { if (c.pop > 0) usable += Math.min(c.pop, placesAt(c) + (campsAt[i] || 0)); });
  let left = usable;
  const precarious = {};
  let pop = 0;
  for (const k of ['founders', 'contract', 'migrants']) {
    const n = groupPop(state.groups[k]);
    pop += n;
    precarious[k] = Math.max(0, n - left);
    left = Math.max(0, left - n);
  }
  const total = Object.values(precarious).reduce((s, n) => s + n, 0);
  return { capacity, usable, pop, free: Math.max(0, capacity - pop), precarious, total, risk: pop ? total / pop : 0 };
}
const retailPrice = g => marketPrice(g) * (1 + TRADERS.margin);
// Les commerçants achètent à une entreprise publique, dans les entrepôts, au prix du marché
function buyFromEnterprise(g, qty) {
  let got = 0;
  for (const ent of sellersOf(g)) if (got < qty) got += buyFromSeller(ent, g, qty - got);
  return got;
}
function buyFromSeller(ent, g, qty, payer = null) {
  if (!ent || qty <= 0) return 0;
  let left = Math.min(qty, ent.unsold[g] || 0);
  let got = 0;
  for (const w of byDistanceFrom(portDepot(), warehouses())) {
    const take = Math.min(left, freeStock(w, g));
    if (take <= 1e-9) continue;
    w.stock[g] -= take;
    left -= take;
    got += take;
    if (left <= 1e-9) break;
  }
  ent.unsold[g] -= got;
  noteSold(ent, g, got);
  entSale(ent, got * marketPrice(g));
  if (payer) payer.cash -= got * marketPrice(g); else state.traders.cash -= got * marketPrice(g); // payé par le commerçant, qui revend aux ménages
  recordSale(g, got, got * marketPrice(g), 'domestic');
  return got;
}
function takeMarket(g, qty) {
  const got = Math.max(0, Math.min(qty, state.market.stock[g] || 0));
  state.market.stock[g] = (state.market.stock[g] || 0) - got;
  return got;
}

function households() {
  const B = HOUSEHOLDS.basket;
  // Les propriétaires des sociétés privées touchent leurs bénéfices au fil du mois
  const owners = Math.min(state.ownersCash, Math.max((state.privateIncomeMonth || 0) / WEEKS_PER_MONTH, state.ownersCash > 1 ? 1 : 0));
  state.ownersCash -= owners;
  toHH('profits', owners, 'dividends');
  // Ce que les ménages ont reçu depuis la semaine dernière : ils le dépensent (ou l'épargnent) cette semaine
  const P = state.purse;
  state.purse = { wages: 0, profits: 0, indep: 0 };
  const G0 = groupIncomes(P);
  const sum = f => Object.values(G0).reduce((s, x) => s + f(x), 0);
  const h = { groups: G0, pop: sum(x => x.pop), actives: sum(x => x.actives), employed: sum(x => x.salariedN), independents: sum(x => x.indep),
    unemployed: sum(x => x.unemployed), wages: sum(x => x.wages), independent: sum(x => x.independent), profits: sum(x => x.profits),
    income: sum(x => x.income), taxable: sum(x => x.taxable), tax: sum(x => x.tax), direct: sum(x => x.direct || 0) };
  const hs = housingState();
  // Besoin alimentaire : les ouvriers des camps mangent au camp
  const inCamps = state.projects.reduce((s, p) => s + (p.camp && p.camp.status === 'active' ? p.camp.occupants || 0 : 0), 0);
  const atHome = h.pop > 0 ? Math.max(0, 1 - inCamps / h.pop) : 1;
  // Prix de détail à la tonne (les vivres se comptent en sacs, le poisson en kg)
  const pT = g => retailPrice(g) / GOODS[g].tons;
  const harvestWeek = indepHa() * HOUSEHOLDS.independentTPerHaMonth * fxM('indepYield') / WEEKS_PER_MONTH; // récolte d'un indépendant
  // Chaque groupe fait son budget : l'alimentation d'abord, selon le besoin réel (unités de consommation) ;
  // les familles d'indépendants mangent leur récolte en nature et vendent le surplus ; le reste du revenu se partage selon le panier
  const G = {};
  const total = { disposable: 0, food: 0, rent: 0, energy: 0, goods: 0, mobility: 0, savings: 0, cutMobility: 0, cutEnergy: 0, needT: 0, drawn: 0, kindT: 0, surplusT: 0 };
  let remitted = 0;
  for (const k in h.groups) {
    const x = h.groups[k], grp = state.groups[k];
    const remit = k === 'contract' ? Math.max(0, x.income - x.tax) * IMMIGRATION.visiwani.remitShare : 0;
    remitted += remit;
    const disposable = Math.max(0, x.income - x.tax - remit);
    const uc = (x.actives * HOUSEHOLDS.ucActive + Math.max(0, x.pop - x.actives) * HOUSEHOLDS.ucDependent) * atHome;
    const needT = uc * HOUSEHOLDS.foodNeedTPerUCMonth / WEEKS_PER_MONTH;
    const kindShare = x.actives > 0 ? Math.min(1, x.indep / x.actives) : 0; // ménages d'indépendants
    const kindT = Math.min(needT * kindShare, x.indep * harvestWeek);
    const surplusT = Math.max(0, x.indep * harvestWeek - kindT);
    const fishPT = typeof marketRetail === 'function' ? marketRetail('fish') / GOODS.fish.tons : pT('fish');
    const needCost = Math.max(0, needT - kindT) * ((1 - HOUSEHOLDS.fishShare) * pT('food') + HOUSEHOLDS.fishShare * fishPT); // une part en poisson
    let food = Math.min(disposable, needCost);
    // Revenu trop juste : l'épargne du groupe (thésaurisée, puis la réserve privée) paie le reste des vivres
    const gap = needCost - food;
    const drawn = Math.max(0, Math.min(gap, grp.savings, state.hoard + state.debt.reserve - total.drawn));
    grp.savings -= drawn;
    food += drawn;
    const rest = Math.max(0, disposable - Math.min(disposable, needCost));
    const rent = rest * B.rent, energy = rest * B.energy, goods = rest * B.goods, savings = rest * B.savings, mobility = rest * B.mobility;
    G[k] = { disposable, needT, food, savings, drawn, kindShare, kindT, uc };
    for (const [key, v] of Object.entries({ disposable, food, rent, energy, goods, mobility, savings, needT, drawn, kindT, surplusT, needCost })) total[key] = (total[key] || 0) + v;
  }
  { const fromHoard = Math.min(state.hoard, total.drawn); state.hoard -= fromHoard; state.debt.reserve -= total.drawn - fromHoard; } // l'épargne retirée
  extOut('remittances', remitted);
  const needT = total.needT;
  let food = total.food, energy = total.energy, goods = total.goods, savings = total.savings;
  const rent = total.rent, mobility = total.mobility, disposable = total.disposable;
  const cutMobility = 0, cutEnergy = 0;

  let traderSales = 0;
  // Alimentation achetée chez les commerçants (en tonnes) : vivres (sacs) et poisson (kg), le moins cher à la tonne d'abord.
  // Le surplus des indépendants passe par les commerçants de vivres (ils le leur achètent).
  const kindT = total.kindT;
  state.indepSurplus = qOf('food', total.surplusT);
  // Ce qu'il faut acheter (en tonnes), à proportion de l'argent qu'on y met
  const wantT = Math.max(0, total.needT - total.kindT) * (total.needCost > 0 ? Math.min(1, food / total.needCost) : 1);
  // D'abord la part de poisson (s'il y en a sur le marché), puis le reste au moins cher à la tonne
  const fishWantT = wantT * HOUSEHOLDS.fishShare;
  const F1 = shop(['fish'], Math.min(food, fishWantT * marketRetail('fish') / GOODS.fish.tons * 1.2), { fish: qOf('fish', fishWantT) }, false, null);
  const F2 = shop(['food', 'fish'], food - F1.spent, { food: Math.max(0, wantT - tOf('fish', F1.got.fish || 0)) }, true, 'food');
  const F = { spent: F1.spent + F2.spent, got: { food: F2.got.food || 0, fish: (F1.got.fish || 0) + (F2.got.fish || 0) } };
  const farmT = tOf('food', F.got.food || 0), fishT = tOf('fish', F.got.fish || 0), indepT = 0, importT = 0;
  const unspentFood = Math.max(0, food - F.spent);
  savings += unspentFood; // vivres introuvables : l'argent reste
  traderSales += F.spent;
  const boughtT = farmT + fishT;
  const gotT = kindT + boughtT;
  gflow('fish', 'households', F.got.fish || 0);
  gflow('food', 'indep', qOf('food', kindT));
  gflow('food', 'households', qOf('food', kindT) + (F.got.food || 0));
  // L'indépendant non vendu : sa famille le mange ou le garde (rien ne disparaît en monnaie)
  state.indepSurplus = 0;
  const indepPaid = { food: 0 };
  // Énergie : bois de chauffe chez les marchands de bois ; à défaut, ramassé et vendu par les indépendants
  const E = shop(['rawWood'], energy, null, false, 'materials');
  const regieT = E.got.rawWood || 0;
  traderSales += E.spent;
  indepPaid.wood = Math.max(0, energy - E.spent);
  gflow('rawWood', 'households', regieT);
  // Biens : savon (santé), un peu d'huile de palme, biens de consommation
  const goodsBudget = goods;
  const soapNeed = h.pop * HEALTH.soapKgPerPersonMonth / 1000 / WEEKS_PER_MONTH;
  const S1 = shop(['soap'], goods * 0.5, { soap: soapNeed }, false, 'goods');
  const soap = S1.got.soap || 0;
  goods -= S1.spent; traderSales += S1.spent;
  gflow('soap', 'households', soap);
  state.soapCoverage = soapNeed > 0 ? Math.min(1, soap / soapNeed) : 0;
  const S2 = shop(['palmOil'], goods * HOUSEHOLDS.palmShareOfGoods, null, false, 'goods');
  const palm = S2.got.palmOil || 0; goods -= S2.spent; traderSales += S2.spent;
  const S3 = shop(['consumerGoods'], goods, null, false, 'goods');
  const goodsGot = S3.got.consumerGoods || 0; traderSales += S3.spent;
  const goodsWant = goods / marketRetail('consumerGoods');
  gflow('consumerGoods', 'households', goodsGot);
  gflow('palmOil', 'households', palm);
  // Biens introuvables : les ménages se rabattent sur l'artisanat local (revenu des indépendants)
  indepPaid.crafts = Math.max(0, goods - S3.spent);
  state.debt.reserve += savings; // l'épargne alimente la réserve privée (dette locale)
  // Le poste logement va à la bourse du logement : entretien, construction, puis loyer des locataires (housingWeek)
  state.housingPurse = (state.housingPurse || 0) + rent;
  toHH('profits', mobility, 'services');
  toHH('indep', indepPaid.food + indepPaid.wood + indepPaid.crafts);

  // Par groupe : vivres obtenus (au prorata), épargne, mécontentement (chômage, faim, habitat précaire)
  const served = wantT > 0 ? Math.min(1, boughtT / wantT) : 1;
  for (const k in G) {
    const x = h.groups[k], g = G[k], grp = state.groups[k];
    const gotK = g.kindT + g.food / (marketRetail('food') / GOODS.food.tons) * served;
    g.coverage = g.needT > 0 ? Math.min(1, gotK / g.needT) : 1;
    const saved = g.savings + g.food * (1 - served);
    grp.savings += saved;
    g.unemployment = x.actives ? x.unemployed / x.actives : 0;
    g.precarious = hs.precarious[k];
    if (x.pop > 0) {
      // Le mécontentement monte vers un niveau fixé par la situation du groupe ; il retombe lentement quand elle s'améliore
      const target = clamp(DISCONTENT.unemployment * g.unemployment + DISCONTENT.hunger * (1 - g.coverage) + DISCONTENT.precarious * (hs.precarious[k] / x.pop) + fxA('discontent') + fxGroup(k), 0, 100);
      const d = state.discontent[k] || 0;
      if (target > d) state.discontent[k] = d + (target - d) * DISCONTENT.rate;
    }
  }

  const traderMargin = (state.merchants || []).reduce((t, x) => t + x.salesWeek * x.margin / (1 + x.margin), 0);
  state.hh = {
    ...h, disposable, needT, gotT, coverage: needT > 0 ? Math.min(1, gotT / needT) : 1, byGroup: G, housing: hs, week: state.week, taxPending: true,
    indepPaid, kindT, kindValue: kindT * marketPrice('food'), remitted,
    // Dépenses en monnaie : leur somme = revenu disponible + épargne puisée. La récolte mangée en nature n'y est pas.
    spent: { rent, food: food - unspentFood, energy, goods: goodsBudget, mobility, savings }, drawn: total.drawn,
    cuts: { mobility: cutMobility, energy: cutEnergy },
    supply: { indepT, farmT, fishT, importT, regieT, palm, goodsGot },
    traderSales, traderMargin,
  };
}

// ================= Immigration (jalon 8) =================
// Postes vacants : administration, exploitations, corps des Travaux publics
function vacancies() {
  const admin = QS.reduce((s, q) => s + adminVacant(q), 0);
  const sites = state.facilities.reduce((s, f) => s + Object.keys(f.wanted).reduce((t, q) => t + Math.max(0, (f.wanted[q] || 0) - (f.workers[q] || 0)), 0), 0);
  const corps = Object.keys(state.corps).reduce((s, q) => s + Math.max(0, corpsWanted(q) - corpsHired(q)), 0);
  return { admin, sites, corps, total: admin + sites + corps };
}
// Attractivité pour un pays d'origine : postes vacants, salaire comparé à celui de l'origine, logement, sécurité.
// Chaque composante entre 0 et 1 ; le total va de 0 à 2 (1 = moyen).
function attractiveness(origin) {
  const h = state.hh || householdEstimate();
  const v = vacancies().total;
  const jobs = clamp(0.5 + (v - (h.unemployed || 0)) / 60, 0, 1);
  const hs = housingState();
  const housing = clamp(0.5 + (hs.free - hs.total) / 200, 0, 1);
  const avgDiscontent = Object.values(state.discontent).reduce((s, d) => s + d, 0) / Object.keys(state.discontent).length;
  const security = clamp(adminShare() * (1 - avgDiscontent / 100), 0, 1);
  const pay = WAGES.N * (origin === 'visiwani' ? state.channels.visiwani.wage : 1);
  const wage = clamp(pay / IMMIGRATION.originWage[origin] / 2, 0, 1);
  return { total: Math.max(0, (jobs + housing + security + wage) / 2 + fxA('attract')), parts: { jobs, wage, housing, security } }; // + choix fondateurs
}
// Des passagers embarquent : ils voyagent comme une cargaison (quai, délai de la route)
function sendPassengers(good, n, route) {
  state.ships.push({ id: state.nextId++, name: IMMIGRATION_SHIP[route] + ' ' + IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length],
    good, qty: n, orderDay: state.day, arriveDay: state.day + leadWeeks(route) * 7, status: 'sea', route, owner: 'state' });
}
const IMMIGRATION_SHIP = { bahari: 'Navire de colons', visiwani: 'Navire de Visiwani' };
// Arrivée : les nouveaux venus rejoignent leur groupe et s'installent sur la case d'arrivée
function arrive(groupKey, n, cell, ship = null) {
  const g = state.groups[groupKey];
  let people = n;
  if (groupKey === 'founders') {
    const C = IMMIGRATION.bahari;
    const actives = Math.round(n * C.activeShare);
    let given = 0;
    for (const [q, share] of Object.entries(C.mix)) { const k = q === 'N' ? 0 : Math.round(actives * share * fxM('bahariSkilled')); g.actives[q] = (g.actives[q] || 0) + k; given += k; }
    g.actives.N += actives - given;
    g.dependents += n - actives;
    g.savings += actives * C.savingsPerActive;
    state.debt.reserve += actives * C.savingsPerActive; extIn('immigrants', actives * C.savingsPerActive);
    addLog(`${fmtP(n)} colons de Bahari débarquent (${fmtP(actives)} actifs) et rejoignent les fondateurs.`);
  } else if (groupKey === 'contract') {
    const deps = Math.round(n * IMMIGRATION.visiwani.dependentsPerWorker);
    const t = ship ? Math.min(n, ship.techsLeft || 0) : 0; // les techniciens du navire débarquent d'abord
    if (ship) ship.techsLeft = (ship.techsLeft || 0) - t;
    g.actives.N += n - t;
    g.actives.T = (g.actives.T || 0) + t;
    g.dependents += deps;
    people = n + deps;
    const ch = state.channels.visiwani;
    state.laborContracts.push({ id: state.nextId++, n, t, deps, arriveDay: state.day, endDay: state.day + Math.round(ch.years * 365) });
    addLog(`${fmtP(n)} travailleurs sous contrat de Visiwani débarquent${t ? ` (dont ${fmtP(t)} technicien${t > 1 ? 's' : ''} T)` : ''}, pour ${fmt(ch.years)} ans à ${fmt(ch.wage * 100)} % du salaire de référence.`);
  } else {
    const C = IMMIGRATION.continent;
    const actives = Math.round(n * C.activeShare);
    g.actives.N += actives;
    g.dependents += n - actives;
    g.savings += actives * C.savingsPerActive;
    state.debt.reserve += actives * C.savingsPerActive; extIn('immigrants', actives * C.savingsPerActive);
  }
  cell.pop += people;
}
// Des habitants s'en vont : on les retire d'abord de la capitale, puis des autres cases habitées
function removePeople(n) {
  for (const c of [homeCell(), ...state.cells.filter(x => x.pop > 0)]) {
    const k = Math.min(n, c.pop);
    c.pop -= k;
    n -= k;
    if (n <= 0) break;
  }
}
// Garde-fou : le quota annuel de Visiwani (ouvriers N et techniciens T) ne dépasse pas 10 % de la population
const visiwaniQuotaMax = () => Math.floor(IMMIGRATION.visiwani.quotaMaxShare * totalPopulation());
function visiwaniQuota() {
  const C = state.channels.visiwani, max = visiwaniQuotaMax();
  const n = Math.min(C.quotaPerYear, max);
  return { n, t: Math.min(C.techPerYear || 0, max - n), max, capped: (C.quotaPerYear + (C.techPerYear || 0)) > max };
}
// Regroupement familial : au 2e renouvellement, le contractuel fait venir sa famille (3 personnes à charge), devient résident
// (groupe des migrants) et n'envoie plus de part de son salaire au pays. Sa famille a besoin d'un logement et de vivres.
function reuniteFamily(lc) {
  const C = state.groups.contract, M = state.groups.migrants, V = IMMIGRATION.visiwani;
  const nT = lc.t || 0, nN = lc.n - nT;
  const share = Math.min(1, (lc.n + lc.deps) / Math.max(1, groupPop(C)));
  const sav = C.savings * share; C.savings -= sav; M.savings += sav; // son épargne le suit
  C.actives.N = Math.max(0, C.actives.N - nN); C.actives.T = Math.max(0, (C.actives.T || 0) - nT);
  M.actives.N = (M.actives.N || 0) + nN; M.actives.T = (M.actives.T || 0) + nT;
  C.dependents = Math.max(0, C.dependents - lc.deps);
  const deps = lc.n * V.familyDependents, arriving = Math.max(0, deps - lc.deps);
  M.dependents += deps;
  homeCell().pop += arriving;
  lc.gone = true;
  return arriving;
}
function immigrate() {
  const C = state.channels;
  if (C.bahari.open && state.week >= C.bahari.next) {
    C.bahari.next = state.week + IMMIGRATION.bahari.everyWeeks;
    const n = Math.round(IMMIGRATION.bahari.baseShip * attractiveness('bahari').total * (C.bahari.subsidized ? IMMIGRATION.bahari.subsidyBoost : 1) * fxM('bahariShip'));
    if (n > 0) {
      if (C.bahari.subsidized) { state.pendingForeign += n * IMMIGRATION.bahari.subsidyPerHead; extOut('foreign', n * IMMIGRATION.bahari.subsidyPerHead); }
      sendPassengers('colonists', n, 'bahari');
      addLog(`Un navire de ${fmtP(n)} colons quitte Bahari${C.bahari.subsidized ? ` (passage subventionné : ${fmt(n * IMMIGRATION.bahari.subsidyPerHead)})` : ''}.`);
    }
  }
  if (C.visiwani.open && state.week >= C.visiwani.next) {
    C.visiwani.next = state.week + IMMIGRATION.visiwani.everyWeeks;
    const Q = visiwaniQuota(), quarter = Q.n / 4, techQuarter = Q.t / 4, at = attractiveness('visiwani').total;
    const n = Math.round(Math.min(quarter, quarter * at)), nt = Math.round(Math.min(techQuarter, techQuarter * at));
    if (n + nt > 0) { sendPassengers('contractWorkers', n + nt, 'visiwani'); state.ships[state.ships.length - 1].techsLeft = nt; }
  }
  // Migrants du continent : spontanés, à pied, par le poste frontière
  if (C.continent.open && borderDepot()) {
    C.continent.acc += IMMIGRATION.continent.basePerWeek * attractiveness('continent').total * fxM('continentFlow');
    const n = Math.floor(C.continent.acc);
    if (n > 0) {
      C.continent.acc -= n;
      arrive('migrants', n, cellOf(borderDepot()));
      C.continent.total = (C.continent.total || 0) + n;
    }
  }
  // Fin des contrats : retour à Visiwani, sauf renouvellement (seulement pour ceux qui ont un emploi)
  // Les plus anciens gardent leur poste : les postes tenus par des contractuels vont d'abord aux lots arrivés les premiers
  let reunited = 0, families = 0;
  const held = new Map();
  {
    const sal = state.hh ? QS.reduce((t, q) => t + (state.hh.groups.contract.salaried[q] || 0), 0) : 0;
    let jobs = Math.floor(sal + 1e-6);
    for (const lc of [...state.laborContracts].sort((a, b) => a.arriveDay - b.arriveDay)) { const k = Math.min(lc.n, jobs); held.set(lc, k); jobs -= k; }
  }
  for (const lc0 of state.laborContracts.filter(x => x.endDay <= state.day)) {
    const g = state.groups.contract;
    let lc = lc0;
    const k = C.visiwani.renew ? held.get(lc0) || 0 : 0;
    if (k > 0) {
      // Ceux qui ont un emploi renouvellent ; s'ils ne sont qu'une partie du lot, le lot se scinde
      let r = lc0;
      if (k < lc0.n) {
        const t = Math.min(lc0.t || 0, Math.round((lc0.t || 0) * k / lc0.n)), deps = Math.round(lc0.deps * k / lc0.n);
        r = { ...lc0, id: state.nextId++, n: k, t, deps };
        lc0.n -= k; lc0.t = (lc0.t || 0) - t; lc0.deps -= deps;
        state.laborContracts.push(r);
      }
      r.renewals = (r.renewals || 0) + 1;
      if (r.renewals >= IMMIGRATION.visiwani.familyAtRenewal) {
        families += reuniteFamily(r); reunited += r.n;
        addLog(`${fmtP(r.n)} contrats de Visiwani renouvelés une ${r.renewals === 2 ? 'deuxième' : 'nouvelle'} fois : ces travailleurs font venir leur famille et deviennent résidents.`);
      } else {
        r.endDay = state.day + Math.round(C.visiwani.years * 365);
        addLog(`${fmtP(r.n)} contrats de travailleurs de Visiwani sont renouvelés pour ${fmt(C.visiwani.years)} ans (ceux qui ont un emploi).`);
      }
      if (r === lc0) continue;
    }
    const share = Math.min(1, (lc.n + lc.deps) / Math.max(1, groupPop(g)));
    const taken = Math.min(g.savings * share, state.hoard + state.debt.reserve);
    g.savings -= taken;
    { const h = Math.min(state.hoard, taken); state.hoard -= h; state.debt.reserve -= taken - h; }
    extOut('departures', taken);
    g.actives.T = Math.max(0, (g.actives.T || 0) - (lc.t || 0));
    g.actives.N = Math.max(0, g.actives.N - (lc.n - (lc.t || 0)));
    g.dependents = Math.max(0, g.dependents - lc.deps);
    removePeople(lc.n + lc.deps);
    lc.gone = true;
    addLog(`Fin de contrat : ${fmtP(lc.n)} travailleurs repartent à Visiwani.`);
  }
  state.laborContracts = state.laborContracts.filter(x => !x.gone);
  if (reunited) {
    state.reunitedTotal = (state.reunitedTotal || 0) + reunited;
    pushEvent('reunion:' + state.day, 2, `Regroupement familial : ${fmtP(reunited)} contractuels de Visiwani font venir leur famille (${fmtP(families)} personnes arrivent) ; ils deviennent résidents (migrants) et n’envoient plus de part de leur salaire au pays. Il faut ${fmtP(families)} places de logement et des vivres en plus.`, goTo('interior', 'Immigration'));
  }
}

// Districts : un bourg officiel (ou la capitale) qui atteint 1 000 habitants devient un district ; il tient le carré de
// 2 cases autour de lui (10 km). Une ville qui naît ensuite dans ce carré en fait partie. Un chef de district à sa tête.
const districtOf = c => c && (state.districts || []).find(d => Math.abs(d.x - c.x) <= DISTRICT.radius && Math.abs(d.y - c.y) <= DISTRICT.radius);
function updateDistricts() {
  state.districts = state.districts || [];
  const seats = state.towns.map(t => ({ x: t.x, y: t.y, name: isCapital(cellAt(t.x, t.y)) ? 'la capitale' : cellName(t) }));
  if (!townAt(homeCell())) seats.unshift({ x: state.landing.x, y: state.landing.y, name: 'la capitale' });
  for (const s of seats) {
    const c = cellAt(s.x, s.y);
    if (c.pop < DISTRICT.minPop || districtOf(c)) continue;
    state.nextId++;
    const d = { id: state.nextId++, x: s.x, y: s.y, name: suggestDistrictName(d0 => d0, s), day: state.day, chief: makeLeader(true), naming: true };
    state.districts.push(d);
    state.namingDistrict = d.id; // le joueur nomme le district et son chef (fenêtre ; la partie se met en pause)
    const towns = state.towns.filter(t => districtOf(cellAt(t.x, t.y)) === d).length;
    addLog(`${d.name} : ${cellName(c)} passe ${fmt(DISTRICT.minPop)} habitants et devient un district (${fmt((2 * DISTRICT.radius + 1) ** 2)} cases autour, ${fmt(towns)} bourg${towns > 1 ? 's' : ''}). Chef de district proposé : ${d.chief.name}.`);
  }
}
// Une suggestion de nom de district (le joueur la change librement)
function suggestDistrictName(_, s) {
  const r = makeRng(state.seed * 911 + state.nextId * 7 + s.x * 31 + s.y);
  const S = DISTRICT.syllables, pick = a => a[Math.floor(r() * a.length)];
  for (let i = 0; i < 20; i++) {
    const n = pick(S.start) + pick(S.end);
    const name = `District d${/^[AEIOUÉ]/.test(n) ? '’' : 'e '}${n}`;
    if (!(state.districts || []).some(d => d.name === name)) return name;
  }
  return `District de ${s.name}`;
}
// Le joueur nomme le district et son chef
function nameDistrict(id, name, governor) {
  const d = (state.districts || []).find(x => x.id === id);
  if (!d) return;
  const clean = v => String(v || '').replace(/[<>&"]/g, '').trim().slice(0, 60); // texte libre : jamais du HTML
  const n = clean(name), g = clean(governor);
  if (n) d.name = n;
  if (g) d.chief.name = g;
  d.naming = false;
  state.namingDistrict = null;
  addLog(`${d.name} : ${d.chief.name} est nommé chef du district.`);
  recordChoice('Intérieur', `district nommé : ${d.name}, chef ${d.chief.name}`);
}
// État civil : la population enregistrée, à 2 cases (10 km) d'un bureau de l'état civil
function registeredPop() {
  const offices = state.offices.filter(o => o.type === 'civil'), r = OFFICE_TYPES.civil.registerCells;
  return state.cells.filter(c => offices.some(o => Math.abs(o.x - c.x) <= r && Math.abs(o.y - c.y) <= r)).reduce((t, c) => t + c.pop, 0);
}

// Administration prévue par le cahier des charges : cadastre en an 2, état civil et dispensaire en an 3
function openScheduledAdmin() {
  // Le cahier des charges exige ces bureaux à leur année : ils se bâtissent en briques (chantier « Administration ») ; un rappel
  state.adminReminded = state.adminReminded || {};
  for (const a of ADMIN_SCHEDULE) {
    if (mandateYear() < a.year || state.offices.some(o => o.type === a.type) || state.adminReminded[a.type]) continue;
    state.adminReminded[a.type] = true;
    addLog(`La commission attend cette année : ${OFFICE_TYPES[a.type].name.toLowerCase()}. Il se bâtit en briques (Chantiers, famille « Administration »).`);
  }
}

// Prospection en campagnes (patch 2, lot 3). L'Économie a une équipe permanente (1 T et 4 N par équipe) : des postes de
// l'administration, pourvus avant les exploitations, payés sur son budget, jamais licenciés.
// – Premier tour : une campagne de reconnaissance sur une zone (un district, ou un rayon autour d'une case), éventuellement
//   pour une ressource cible ; les équipes passent de case en case, les terrains de la ressource cible d'abord, puis les plus
//   proches. Chaque case reçoit des indices (faible, moyen, fort) et une taille probable, sans certitude.
// – Second tour : chaque case à indice rejoint la liste des cases à étudier ; l'étude détaillée (même équipe) confirme le
//   gisement et sa taille, avec une petite chance de passer à côté.
const prospectState = () => state.prospect = state.prospect || { teams: 0, campaigns: [], studies: [] };
const teamWageMonth = () => Object.entries(SURVEY.team).reduce((t, [q, n]) => t + n * WAGES[q], 0);
// Équipes au travail : postes pourvus (administration) et payés (budget de l'Économie)
function prospectTeams() {
  const P = prospectState();
  if (!P.teams) return 0;
  const fill = state.labor ? Math.min(...Object.keys(SURVEY.team).map(q => state.labor.fill[q] ?? 1)) : 1;
  return Math.floor(P.teams * fill * Math.min(1, funded('mines')) + 1e-9);
}
const zoneOf = c => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => cellAt(c.x + dx, c.y + dy))).filter(isLandCell);
const hintRank = { weak: 1, medium: 2, strong: 3 };
const HINT_NAMES = { weak: 'faible', medium: 'moyen', strong: 'fort' };
const bestHint = c => Object.entries(c.hints || {}).sort((a, b) => hintRank[b[1]] - hintRank[a[1]])[0] || null;
const liveCampaigns = () => prospectState().campaigns.filter(k => k.status === 'active' || k.status === 'paused');
const inCampaign = c => liveCampaigns().some(k => k.cells.slice(k.done).includes(idx(c.x, c.y)));
// Les cases d'une campagne : la terre pas encore reconnue de la zone ; les terrains de la ressource cible d'abord, puis les plus proches
function campaignCells(o, radius, target) {
  const near = c => Math.hypot(c.x - o.x, c.y - o.y), match = c => target && (DEPOSIT_TERRAINS[target] || []).includes(c.terrain) ? 0 : 1;
  return state.cells.filter(c => isLandCell(c) && !c.reconned && Math.abs(c.x - o.x) <= radius && Math.abs(c.y - o.y) <= radius && !inCampaign(c))
    .sort((a, b) => match(a) - match(b) || near(a) - near(b));
}
function startCampaign(x, y, radius = 1, target = null, districtId = null) {
  const P = prospectState();
  if (!P.teams) return 'Aucune équipe de prospection : réglez d’abord l’équipe permanente (Mines, Prospection).';
  const district = districtId ? (state.districts || []).find(d => d.id === districtId) : null;
  const c = district ? cellAt(district.x, district.y) : cellAt(x, y);
  if (!c) return 'Case inconnue.';
  radius = district ? DISTRICT.radius : clamp(Math.round(Number(radius) || 0), 0, SURVEY.radiusMax);
  if (!DEPOSIT_TERRAINS[target]) target = null;
  const cells = campaignCells(c, radius, target);
  if (!cells.length) return 'Toutes les cases de terre de cette zone sont déjà reconnues, ou dans une campagne en cours.';
  const name = district ? district.name : `autour de ${cellName(c)}${radius ? ` (rayon ${radius})` : ''}`;
  P.campaigns.push({ id: state.nextId++, name, x: c.x, y: c.y, radius, district: district ? district.id : null, target, cells: cells.map(z => idx(z.x, z.y)),
    done: 0, acc: 0, status: 'active', startDay: state.day, spent: 0, teamWeeks: 0, hints: 0, strong: 0, why: null });
  addLog(`Campagne de reconnaissance ${name}${target ? `, ${DEPOSITS[target].toLowerCase()} d’abord` : ''} : ${fmt(cells.length)} case${cells.length > 1 ? 's' : ''}.`);
  return null;
}
// Mettre en pause, reprendre ou arrêter une campagne
function setCampaign(id, op) {
  const k = prospectState().campaigns.find(x => x.id === id);
  if (!k || !(k.status === 'active' || k.status === 'paused')) return 'Cette campagne est terminée.';
  if (op === 'pause') k.status = 'paused';
  else if (op === 'resume') k.status = 'active';
  else if (op === 'stop') { k.status = 'stopped'; k.endDay = state.day; addLog(`Campagne de reconnaissance ${k.name} arrêtée : ${fmt(k.done)} cases sur ${fmt(k.cells.length)}.`); }
  return null;
}
// Coût d'une campagne : frais de terrain et temps des équipes (déjà payé par l'OPEX de l'Économie), engagé et restant estimé
const teamWeekCost = () => teamWageMonth() * fxM('teamCost') / WEEKS_PER_MONTH;
// Reconnaissance d'une case : durée et frais selon le mode de prospection choisi à la fondation de l'Économie
const reconWeeks = () => SURVEY.reconWeeksPerCell / fxM('reconSpeed');
const reconFee = () => SURVEY.reconCostPerCell * fxM('reconCost');
const campaignCost = k => ({ spent: k.spent + k.teamWeeks * teamWeekCost(),
  left: (k.cells.length - k.done) * (reconFee() + reconWeeks() * teamWeekCost()) });
// Reconnaissance d'une case : indices par type de gisement (faible, moyen, fort) et taille probable, sans certitude
function reconCell(z) {
  z.reconned = true;
  z.hints = {};
  z.hintSize = {};
  const sizes = Object.keys(DEPOSIT_SIZES);
  for (const type in DEPOSIT_TERRAINS) {
    if (!DEPOSIT_TERRAINS[type].includes(z.terrain)) continue;
    const P = z.deposit === type ? SURVEY.hintIfDeposit : SURVEY.hintIfNone;
    const r = cellHash(state.seed, z.x, z.y, 100 + state.week + type.length);
    const level = r < P.strong ? 'strong' : r < P.strong + P.medium ? 'medium' : r < P.strong + P.medium + P.weak ? 'weak' : null;
    if (!level) continue;
    z.hints[type] = level;
    const truth = z.deposit === type ? z.depositSize || 'medium' : null;
    const r2 = cellHash(state.seed, z.x, z.y, 300 + type.length), r3 = cellHash(state.seed, z.x, z.y, 400 + type.length);
    z.hintSize[type] = truth && r2 < SURVEY.sizeHintAccuracy ? truth : sizes[Math.floor(r3 * (truth ? sizes.length : 2))]; // une fausse piste paraît petite ou moyenne
  }
  return z.hints;
}
function studyCost(c) {
  const T = SURVEY.study, r = cellHash(state.seed, c.x, c.y, 10 + (c.studies || 0));
  return { cost: Math.round(T.cost[0] + (T.cost[1] - T.cost[0]) * r), weeks: Math.round(T.weeks[0] + (T.weeks[1] - T.weeks[0]) * r) };
}
const studyOf = c => prospectState().studies.find(s => s.x === c.x && s.y === c.y);
// Les cases à étudier : un indice de la reconnaissance, ni confirmée ni déjà étudiée, pas encore à l'étude ; les plus forts d'abord
const studyCandidates = () => state.cells.filter(c => bestHint(c) && !c.found && !c.studied && !studyOf(c))
  .sort((a, b) => hintRank[bestHint(b)[1]] - hintRank[bestHint(a)[1]] || a.y - b.y || a.x - b.x);
function startStudy(c) {
  if (!c || !isLandCell(c)) return 'Seule la terre se prospecte.';
  if (c.found) return 'Gisement déjà confirmé.';
  if (studyOf(c)) return 'Étude déjà prévue ou en cours.';
  // Toujours dans l'ordre : la reconnaissance d'abord (les indices), l'étude détaillée ensuite
  if (!c.reconned && !c.studies) return 'Reconnaissez d’abord la case : une campagne de reconnaissance (rayon 0 pour cette case seule) donne les indices, l’étude détaillée vient ensuite.';
  if (!prospectState().teams) return 'Aucune équipe de prospection : réglez d’abord l’équipe permanente (Mines, Prospection).';
  const q = studyCost(c);
  prospectState().studies.push({ id: state.nextId++, x: c.x, y: c.y, weeks: q.weeks, weeksDone: 0, cost: q.cost, spent: 0, startDay: state.day, why: null });
  addLog(`Étude détaillée prévue en ${cellName(c)} : ${fmt(q.weeks)} semaines d’une équipe, ${fmt(q.cost)} de frais de forage et de laboratoire.`);
  return null;
}
// Plusieurs cases cochées dans la liste
function startStudies(cells) {
  let n = 0, err = null;
  for (const c of cells) { const e = startStudy(c); if (e) err = e; else n++; }
  return n ? null : err || 'Aucune case cochée.';
}
function finishStudy(s) {
  const c = cellAt(s.x, s.y);
  s.done = true;
  c.studied = true;
  c.studies = (c.studies || 0) + 1;
  const missed = cellHash(state.seed, c.x, c.y, 200 + c.studies) < SURVEY.study.miss;
  const go = goTo('mines', 'Prospection', 'Gisements reconnus');
  if (c.deposit && !missed) {
    c.found = c.deposit;
    c.foundSize = c.depositSize || 'medium';
    addLog(`Étude détaillée en ${cellName(c)} : gisement de ${DEPOSITS[c.deposit].toLowerCase()} confirmé, ${DEPOSIT_SIZES[c.foundSize].name} (un site y montera jusqu’au niveau ${fmt(DEPOSIT_SIZES[c.foundSize].maxLevel)}).`);
    pushEvent('study:' + s.x + ':' + s.y, 2, `Étude détaillée terminée en ${cellName(c)} : gisement de ${DEPOSITS[c.deposit].toLowerCase()} confirmé, ${DEPOSIT_SIZES[c.foundSize].name}.`, go);
  } else {
    addLog(`Étude détaillée en ${cellName(c)} : aucun gisement trouvé.`);
    pushEvent('study:' + s.x + ':' + s.y, 2, `Étude détaillée terminée en ${cellName(c)} : aucun gisement trouvé.`, go);
  }
}
// Chaque semaine : les équipes au travail vont d'abord aux études (une équipe chacune), puis aux campagnes, la plus ancienne d'abord
function prospectWeek() {
  const P = prospectState(), S = SURVEY;
  let teams = prospectTeams();
  P.activeTeams = teams;
  for (const s of P.studies) {
    if (teams < 1) { s.why = P.teams ? 'en attente d’une équipe libre' : 'aucune équipe de prospection'; continue; }
    const week = s.cost / s.weeks;
    if (week > spendableCapital()) { s.why = 'frais de forage : trésorerie insuffisante'; continue; }
    teams--;
    s.why = null;
    state.pendingOther += week; s.spent += week; s.weeksDone++;
    if (s.weeksDone >= s.weeks) finishStudy(s);
  }
  P.studies = P.studies.filter(s => !s.done);
  for (const k of P.campaigns) {
    if (k.status !== 'active') continue;
    k.why = null;
    if (teams < 1) { k.why = P.teams ? 'toutes les équipes sont prises' : 'aucune équipe de prospection'; continue; }
    const use = Math.min(teams, Math.max(1, Math.ceil((k.cells.length - k.done - k.acc) * reconWeeks())));
    teams -= use;
    k.teamWeeks += use;
    k.acc += use / reconWeeks();
    while (k.acc >= 1 - 1e-9 && k.done < k.cells.length) {
      const z = state.cells[k.cells[k.done]];
      if (!z.reconned) {
        if (reconFee() > spendableCapital()) { k.why = 'frais de terrain : trésorerie insuffisante'; k.acc = 0; break; }
        state.pendingOther += reconFee(); k.spent += reconFee();
        const h = reconCell(z);
        if (Object.keys(h).length) k.hints++;
        if (Object.values(h).includes('strong')) k.strong++;
      }
      k.done++; k.acc--;
    }
    if (k.done >= k.cells.length) {
      k.status = 'done'; k.endDay = state.day;
      const msg = `Campagne de reconnaissance ${k.name} terminée : ${fmt(k.cells.length)} case${k.cells.length > 1 ? 's' : ''}, ${k.hints ? `${fmt(k.hints)} avec des indices (dont ${fmt(k.strong)} fort${k.strong > 1 ? 's' : ''}), à étudier` : 'aucun indice'}.`;
      addLog(msg);
      pushEvent('camp:' + k.id, 2, msg, goTo('mines', 'Prospection', 'Cases à étudier'));
    }
  }
  P.idleTeams = teams;
}
// ================= Pays voisins, demande extérieure et transit (v2 finale, lot 8) =================
const countryPop = c => COUNTRIES[c] ? COUNTRIES[c].pop1860 * Math.pow(1 + DEMAND.popGrowthYear, state.day / 365.25) : 0;
// Régularité : part des mois de contrat bien livrés sur les 12 derniers mois
const regularity = c => { const h = (state.deliveryHist || {})[c] || []; return h.length ? h.filter(Boolean).length / h.length : 0.5; };
// La part captable par Rasi, et ses quatre facteurs
function captureShare(c, industry = false) {
  const base = industry ? DEMAND.irinIndustryShare : DEMAND.baseShare[c] || 0;
  const rel = state.relations[c] ?? DIPLOMACY.relationStart;
  const f = { relation: 0.5 + rel / 100, regularity: 0.7 + 0.3 * regularity(c), price: 1, route: routeOpen(c) ? 1 : 0 };
  return { base, f, share: Math.min(base * DEMAND.shareCapMult, base * f.relation * f.regularity * f.price * f.route) };
}
// Importation mensuelle d'un pays pour un bien (t, ou unités pour les briques et les outils)
function countryImports(c, g) {
  const self = (DEMAND.selfShare[c] || {})[g];
  if (self === undefined || self >= 1) return 0;
  return countryPop(c) * DEMAND.perCapitaYear[g] * (1 - self) / 12;
}
const toUnits = (g, v) => DEMAND.countedInUnits.includes(g) ? v : qOf(g, v);
// Chaque mois : les volumes que chaque pays achète à Rasi (débouché = importation × part captable) remplacent les plafonds fixes
function refreshMarkets() {
  for (const c in COUNTRIES) {
    const M = MARKETS[c];
    if (!M) continue;
    const old = M.buys || {};
    M.buys = {};
    const { share } = captureShare(c);
    for (const g in DEMAND.perCapitaYear) {
      const outlet = toUnits(g, countryImports(c, g) * share);
      if (outlet < 1) continue;
      const [pMin, pMax] = old[g] ? [old[g][2], old[g][3]] : DEMAND.priceRange;
      M.buys[g] = [Math.max(1, Math.round(outlet * DEMAND.minOfferShare)), Math.max(1, Math.round(outlet)), pMin, pMax];
    }
    if (c === 'irin') {
      const ind = captureShare('irin', true).share;
      for (const [g, per] of Object.entries(DEMAND.irinPerIronT)) {
        const outlet = toUnits(g, DEMAND.irinIronTYear * per / 12 * ind) + (M.buys[g] ? M.buys[g][1] : 0);
        if (outlet >= 1) M.buys[g] = [Math.max(1, Math.round(outlet * DEMAND.minOfferShare)), Math.round(outlet), ...(old[g] ? [old[g][2], old[g][3]] : DEMAND.priceRange)];
      }
    }
  }
  for (const c of ['bahari', 'far']) for (const g of DEMAND.unlimitedGoods) {
    const old = MARKETS[c].buys[g];
    MARKETS[c].buys[g] = [old ? old[0] : 10, DEMAND.unlimited, ...(old ? [old[2], old[3]] : [1, 1.1])];
  }
}
// Accord de transit en vigueur (vers Irin) ; la guerre peut fermer la route d'Aarin
const activeTransit = () => state.transit && state.transit.endDay > state.day ? state.transit : null;
const aarinOpen = () => !state.aarinWarClosed;
function refreshTransitRoute() {
  const t = activeTransit(), R = ROUTES.irin;
  if (!t) return;
  R.weeks = ROUTES[t.via].weeks + TRANSIT.colWeeks;
  R.freightPerTon = ROUTES[t.via].freightPerTon + TRANSIT.colFreightPerTon; // fret terrestre des deux tronçons
}
// Le droit de transit, en part de la valeur
const transitFee = () => { const t = activeTransit(); return t ? t.fee : 0; };
// Chaque mois : la guerre d'Aarin, l'échéance du transit, les débouchés
function foreignMonth() {
  const r = makeRng(state.seed * 9173 + state.day);
  if (aarinOpen() && r() < TRANSIT.aarinCloseChance) { state.aarinWarClosed = true; addLog('Aarin : la guerre ferme la route de terre ce mois-ci.'); pushEvent('aarin', 1, 'La guerre ferme la route d’Aarin (vivres, transit vers Irin par Aarin).', goTo('foreign', 'Relations par pays')); }
  else if (!aarinOpen() && r() < TRANSIT.aarinReopenChance) { state.aarinWarClosed = false; addLog('Aarin : la route de terre rouvre.'); }
  if (state.transit && state.transit.endDay <= state.day) { archive('transit', state.transit, 'arrivé à terme'); addLog(`L’accord de transit avec ${MARKETS[state.transit.via].name} arrive à terme : Irin n’est plus joignable.`); state.transit = null; }
  refreshTransitRoute();
  refreshMarkets();
}
// Étude de marché : le dossier du pays visité (biens achetés et vendus, volumes, prix, concurrents, part de Rasi, leviers chiffrés)
function marketStudy(c) {
  refreshMarkets();
  const M = MARKETS[c], cap = captureShare(c), buys = [], sells = [];
  for (const g in DEMAND.perCapitaYear) {
    const imp = countryImports(c, g);
    if (imp <= 0) continue;
    buys.push({ good: g, importsT: imp, outlet: M.buys[g] ? M.buys[g][1] : 0, price: [exportPrice(g, c) * (M.buys[g] ? M.buys[g][2] : 0.9), exportPrice(g, c) * (M.buys[g] ? M.buys[g][3] : 1.05)] });
  }
  for (const [g, f] of Object.entries(M.sells || {})) sells.push({ good: g, factor: f.slice(2) });
  const competitors = ['Bahari (tout, au prix mondial)', ...Object.keys(COUNTRIES).filter(k => k !== c && (DEMAND.selfShare[k] || {}).food >= 1).map(k => `${MARKETS[k].name} (vivres)`), ...(c !== 'miji' ? ['Miji (outils, poisson, biens de consommation)'] : [])];
  const rel = state.relations[c] ?? DIPLOMACY.relationStart;
  const levers = [
    ['Relation', `${fmt(rel)} → facteur ${fmt(cap.f.relation)} ; +10 points de relation : part × ${fmt((0.5 + (rel + 10) / 100) / cap.f.relation)}`],
    ['Régularité', `${fmt(regularity(c) * 100)} % des mois de contrat bien livrés (12 derniers mois) → facteur ${fmt(cap.f.regularity)} ; tout livrer : ${fmt(1)}`],
    ['Prix', `(prix des concurrents ÷ prix de Rasi)² : au prix départ Rasi de référence, facteur 1 ; 10 % moins cher : ${fmt(Math.pow(1 / 0.9, 2))}`],
    ['Route', routeOpen(c) ? 'ouverte' : (ROUTES[c] && ROUTES[c].mode === 'land' ? (c === 'irin' ? 'fermée : il faut un poste frontière et un accord de transit' : c === 'aarin' && !aarinOpen() ? 'fermée par la guerre' : 'fermée : il faut un poste frontière (avant-poste nord)') : 'ouverte')],
  ];
  state.marketFiles = state.marketFiles || {};
  state.marketFiles[c] = { day: state.day, pop: countryPop(c), share: cap.share, base: cap.base, buys, sells, competitors, levers };
  return state.marketFiles[c];
}

// ================= Commerçants individuels et marchés (v2 finale, lot 6) =================
const marketKey = c => idx(c.x, c.y);
function ensureMarket(c, shops = MARKET.townShops) {
  state.markets = state.markets || {};
  const k = marketKey(c);
  return state.markets[k] = state.markets[k] || { key: k, x: c.x, y: c.y, shops, depots: 0, queue: [], unservedWeek: 0, unservedMonth: 0, unservedHist: [], salesWeek: 0 };
}
const marketCell = m => cellAt(m.x, m.y);
const marketName = m => isCapital(marketCell(m)) ? 'marché de la capitale' : `marché de ${(townsAt(marketCell(m))[0] || { name: cellName(marketCell(m)) }).name}`;
const merchantsAt = m => (state.merchants || []).filter(x => x.market === m.key);
const placesUsed = m => merchantsAt(m).reduce((t, x) => t + x.shops + x.depots, 0);
const placesTotal = m => m.shops + m.depots;
const merchantCapT = x => x.shops * MARKET.shopT + x.depots * MARKET.depotT;
const merchantStockT = x => Object.entries(x.stock).reduce((t, [g, q]) => t + Math.max(0, q) * GOODS[g].tons, 0);
const merchantStockValue = x => Object.entries(x.stock).reduce((t, [g, q]) => t + Math.max(0, q) * (x.cost[g] || marketPrice(g)), 0);
const merchantWealth = x => x.cash + merchantStockValue(x) + (x.savings || 0); // caisse, stock et épargne placée
// Test de sortie : le stock compte au prix de rachat par la Société nationale (50 % du prix du marché)
const merchantExitWealth = x => x.cash + (x.savings || 0) + Object.entries(x.stock).reduce((t, [g, q]) => t + Math.max(0, q) * marketPrice(g) * MERCHANTS.exitBuyback, 0);
const negociantThreshold = () => siteBuildCost('farm') + FACILITIES.farm.start.N * WAGES.N * 3; // une ferme privée neuve et son fonds de roulement
const merchantCount = () => (state.merchants || []).length;
const traderCount = merchantCount;
const negociantCount = () => (state.merchants || []).filter(x => x.negociant).length;
// Marge du mois (sur ses 4 dernières semaines de ventes) et frais fixes de ses places (loyer, un vendeur par place en plus de la première)
const merchantMarginMonth = x => { const H = x.salesHist || [x.lastSalesWeek || 0]; return H.reduce((t, v) => t + v, 0) / Math.max(1, H.length) * WEEKS_PER_MONTH * x.margin / (1 + x.margin); };
const placesCostMonth = n => n * MARKET.placeRentWeek * WEEKS_PER_MONTH + Math.max(0, n - 1) * WAGES.N;
const merchantJobs = q => q === 'Q' ? merchantCount() : q === 'N' ? (state.merchants || []).reduce((t, x) => t + Math.max(0, x.shops + x.depots - 1), 0) : 0;
// Prix de détail moyen d'un bien chez les commerçants qui en ont (indice des prix) ; à défaut, le prix de référence
function marketRetail(g) {
  const xs = (state.merchants || []).filter(x => (x.stock[g] || 0) > 1e-6 && x.price[g]);
  if (!xs.length) return retailPrice(g);
  const w = xs.reduce((t, x) => t + x.stock[g], 0);
  return xs.reduce((t, x) => t + x.price[g] * x.stock[g], 0) / w;
}
function newMerchant(m, specialty, cash, r) {
  const L = makeLeader(false);
  const [a, b] = MERCHANTS.marginRange, [w1, w2] = MERCHANTS.stockWeeksRange;
  return { id: state.nextId++, name: L.name, ethnicity: L.ethnicity, age: L.age, market: m.key, specialty, cash, capital0: cash,
    margin: a + r() * (b - a), targetWeeks: Math.round(w1 + r() * (w2 - w1)), shops: 0, depots: 0, stock: {}, cost: {}, price: {},
    sold: {}, lastSold: {}, unserved: {}, lastUnserved: {}, satHist: [], unpaid: 0, since: state.day, negociant: false, salesWeek: 0, lastSalesWeek: 0 };
}
// Départ de partie : les fonds des commerçants deviennent 10 commerçants de la capitale, avec leur licence ; le stock apporté est réparti
function createMerchants(cash, stock) {
  const cap = ensureMarket(cellAt(state.landing.x, state.landing.y), MARKET.capitalShops);
  const r = makeRng(state.seed * 4241 + 17);
  const n = Math.max(1, Math.min(MERCHANTS.startCount, Math.floor(cash / MERCHANTS.startCapital) || 1));
  const specs = ['food', 'food', 'food', 'food', 'goods', 'goods', 'goods', 'materials', 'food', 'goods'];
  state.merchants = [];
  for (let i = 0; i < n; i++) {
    const x = newMerchant(cap, specs[i % specs.length], cash / n, r);
    x.shops = 1;
    state.merchants.push(x);
  }
  // Le stock apporté : à ceux de la spécialité, au prix du marché
  for (const [g, q] of Object.entries(stock || {})) {
    const owners = state.merchants.filter(x => MERCHANTS.specialties[x.specialty].includes(g));
    for (const x of owners) { x.stock[g] = (x.stock[g] || 0) + q / owners.length; x.cost[g] = marketPrice(g); x.price[g] = marketPrice(g) * (1 + x.margin); }
  }
}
// Transport du dépôt jusqu'au marché, au tarif des charrettes (le dépôt le plus proche)
function haulCostPerT(m) {
  const c = marketCell(m), w = byDistanceFrom(c, warehouses())[0];
  return w ? kmBetween(w, c) * LAND.costPerTonKm : 0;
}
// Achat chez un producteur, payé par le commerçant (le stock sort des entrepôts)
function merchantBuyFromProducers(x, g, qty) {
  let got = 0;
  for (const ent of sellersOf(g)) {
    if (got >= qty - 1e-9) break;
    const can = Math.min(qty - got, x.cash / Math.max(1e-9, marketPrice(g)));
    got += buyFromSeller(ent, g, can, x);
  }
  return got;
}
function merchantBuyFromSnd(x, g, qty) {
  const unit = sndPrice(g);
  const k = Math.min(qty, state.snd.stock[g] || 0, x.cash / Math.max(1e-9, unit));
  if (k <= 1e-9) return 0;
  // Le stock de la Société sort de ses entrepôts (le plus proche du port d'abord)
  let left = k;
  for (const w of byDistanceFrom(portDepot(), warehouses())) { const t = Math.min(left, freeStock(w, g)); if (t > 0) { w.stock[g] -= t; left -= t; } if (left <= 1e-9) break; }
  const got = k - left;
  x.cash -= sndSell(g, got);
  return got;
}
function addToStock(x, g, q, unitCost) {
  if (q <= 1e-9) return;
  const had = Math.max(0, x.stock[g] || 0);
  x.cost[g] = (had * (x.cost[g] || unitCost) + q * unitCost) / (had + q);
  x.stock[g] = had + q;
}
// La semaine d'un commerçant : place, vendeurs, son salaire, réassort, transport, prix
function merchantWeek(x, m, orders) {
  // 1. La place (au district, c'est-à-dire au Trésor)
  const rent = (x.shops + x.depots) * MARKET.placeRentWeek;
  if (x.cash >= rent) { x.cash -= rent; state.treasury += rent; state.wk.marketRent = (state.wk.marketRent || 0) + rent; x.unpaid = 0; }
  else x.unpaid = (x.unpaid || 0) + 1;
  // 2. Les vendeurs (un par boutique en plus de la première), puis le commerçant lui-même
  const vendors = Math.max(0, x.shops + x.depots - 1), wages = vendors * WAGES.N / WEEKS_PER_MONTH;
  const paid = Math.min(Math.max(0, x.cash), wages); x.cash -= paid; toHH('wages', paid);
  // Le commerçant vit de sa marge : la moitié de la marge de la semaine passée, au plus un salaire Q
  const lastMargin = (x.lastSalesWeek || 0) * x.margin / (1 + x.margin);
  const draw = Math.min(Math.max(0, x.cash - 50), lastMargin * 0.5, MERCHANTS.ownerDrawQ * WAGES.Q / WEEKS_PER_MONTH); x.cash -= draw; toHH('profits', draw, 'margin');
  // 3. Le réassort : ce qui s'est vendu et ce qui a manqué, sur les semaines de stock visées, dans la limite de la caisse et des boutiques
  const goods = MERCHANTS.specialties[x.specialty];
  const haul = haulCostPerT(m);
  let room = Math.max(0, merchantCapT(x) - merchantStockT(x));
  const weeks = x.targetWeeks + (x.negociant ? MERCHANTS.negociantExtraWeeks : 0);
  const fixedWeek = rent + wages + MERCHANTS.ownerDrawQ * WAGES.Q / WEEKS_PER_MONTH;
  const keep = MERCHANTS.keepWeeks * fixedWeek; // fonds de roulement gardé en caisse
  // Sa caisse est sous son fonds de roulement : il reprend son épargne placée (sinon il ne pourrait plus se réassortir)
  const work = Math.max(x.capital0, 2 * (x.lastSalesWeek || 0)) + keep;
  if (x.cash < work && (x.savings || 0) > 0) { const k = Math.min(x.savings, work - x.cash, Math.max(0, state.debt.reserve)); x.savings -= k; state.debt.reserve -= k; x.cash += k; }
  const cash0 = x.cash; x.cash = Math.max(0, x.cash - keep); const kept = cash0 - x.cash;
  let cashLimited = false; // le réassort a buté sur la caisse (et non sur la place ou l'offre)
  for (const g of goods) {
    const demand = (x.lastSold[g] || 0) + (x.lastUnserved[g] || 0);
    addDomesticDemand(g, demand);
    const seed = x.lastSalesWeek ? 0 : merchantCapT(x) / goods.length / 2 / GOODS[g].tons; // première semaine : la moitié des boutiques
    let want = Math.max(0, Math.max(demand * weeks, seed) - Math.max(0, x.stock[g] || 0));
    want = Math.min(want, room / GOODS[g].tons);
    if (want <= 1e-6) continue;
    // Le surplus des indépendants (vivres), puis les producteurs, puis la Société nationale
    let got = 0, value = 0;
    if (g === 'food' && state.indepSurplus > 1e-6) {
      const k = Math.min(want, state.indepSurplus, x.cash / Math.max(1e-9, marketPrice('food')));
      state.indepSurplus -= k; x.cash -= k * marketPrice('food'); toHH('indep', k * marketPrice('food'));
      got += k; value += k * marketPrice('food');
      gflow('food', 'indep', k);
    }
    const p = merchantBuyFromProducers(x, g, want - got); got += p; value += p * marketPrice(g);
    const s = merchantBuyFromSnd(x, g, want - got); got += s; value += s * sndPrice(g);
    if (got < want - 1e-6 && x.cash < (want - got) * Math.min(marketPrice(g), sndPrice(g)) && servableGood(g)) cashLimited = true;
    // Ce qui manque vraiment (pas l'amorce), ramené à la semaine : la Société le saura. (C'est un stock visé sur plusieurs
    // semaines ; compté tel quel comme une demande hebdomadaire, il faisait surimporter la Société.)
    orders[g] = (orders[g] || 0) + Math.max(0, Math.min(want, demand * weeks) - got) / Math.max(1, weeks);
    // 4. Le transport du dépôt jusqu'au marché, au tarif des charrettes
    const tr = Math.min(Math.max(0, x.cash), got * GOODS[g].tons * haul);
    x.cash -= tr; toHH('profits', tr, 'services');
    addToStock(x, g, got, got > 0 ? (value + tr) / got : 0);
    room -= got * GOODS[g].tons;
  }
  x.cash += kept;
  // Il garde le reste en épargne : ce qui dépasse son fonds de roulement (capital de départ, ou deux semaines de ventes) va à l'épargne privée
  if (x.cash > work) { const k = x.cash - work; x.cash -= k; state.debt.reserve += k; x.savings = (x.savings || 0) + k; }
  // 5. Le prix : coût d'achat et transport, plus la marge ; la marge monte si le stock part trop vite, baisse s'il en reste
  for (const g of goods) {
    const sold = x.lastSold[g] || 0, st = Math.max(0, x.stock[g] || 0);
    if (sold > 0 && (x.lastUnserved[g] || 0) > 0) x.margin += MERCHANTS.marginStep;
    else if (sold > 0 && st > sold * weeks * 1.5) x.margin -= MERCHANTS.marginStep;
    x.margin = clamp(x.margin, ...MERCHANTS.marginBounds);
    if (x.cost[g]) x.price[g] = x.cost[g] * (1 + x.margin);
  }
  x.cashLimited = cashLimited;
  x.satHist = [!cashLimited && (merchantStockT(x) >= merchantCapT(x) * 0.95 || Object.values(x.lastUnserved).some(v => v > 1e-6)), ...(x.satHist || [])].slice(0, 4);
}
// Chaque semaine : sorties, places, entrées, puis la semaine de chaque commerçant ; les commandes manquantes vont à la Société nationale
function merchantsWeek() {
  state.merchants = state.merchants || [];
  state.markets = state.markets || {};
  for (const t of state.towns) ensureMarket(cellOf(t));
  const r = makeRng(state.seed * 6131 + state.week);
  // Sortie : moins de la moitié du capital de départ (stock compté au prix de rachat), ou rien vendu depuis 8 semaines ;
  // stock racheté à 50 % par la Société, place libérée
  for (const x of [...state.merchants]) {
    const idle = (x.noSaleWeeks || 0) >= MERCHANTS.exitNoSalesWeeks;
    if (!idle && merchantExitWealth(x) >= MERCHANTS.exitBelow && !x.lostPlace) continue;
    const why = x.lostPlace ? 'sa place lui a été reprise' : idle ? `rien vendu depuis ${fmt(x.noSaleWeeks)} semaines` : 'moins de la moitié de son capital'; 
    let back = 0;
    for (const [g, q] of Object.entries(x.stock)) {
      if (q <= 1e-9) continue;
      const v = q * marketPrice(g) * MERCHANTS.exitBuyback;
      const k = Math.min(v, Math.max(0, state.snd.cash));
      state.snd.cash -= k; x.cash += k; back += k;
      sndReceive(g, q * (k / Math.max(1e-9, v)), marketPrice(g) * MERCHANTS.exitBuyback);
      portDepot().stock[g] = (portDepot().stock[g] || 0) + q * (k / Math.max(1e-9, v));
    }
    state.debt.reserve += Math.max(0, x.cash); // ce qui reste retourne à l'épargne de sa famille
    if (x.cash < 0) state.debt.reserve += x.cash;
    archive('merchants', x, `sorti de la course : ${why}`);
    state.merchants = state.merchants.filter(y => y !== x);
    addLog(`${x.name}, commerçant en ${MERCHANTS.specialtyNames[x.specialty]}, quitte le ${marketName(state.markets[x.market])} (${why}) ; stock racheté ${fmt(back)} par la Société nationale.`);
    pushEvent('mexit:' + x.id, 2, `${x.name} sort de la course (${marketName(state.markets[x.market])}) : sa place est libre.`, goTo('commerce', 'Marché intérieur'));
  }
  for (const m of Object.values(state.markets)) {
    // Reprise d'une place impayée 4 semaines
    for (const x of merchantsAt(m)) if ((x.unpaid || 0) >= MARKET.unpaidWeeks && x.shops + x.depots > 0) {
      if (x.depots) x.depots--; else x.shops--;
      x.unpaid = 0;
      if (x.shops + x.depots === 0) x.lostPlace = true;
      addLog(`${marketName(m)} : une place impayée depuis ${fmt(MARKET.unpaidWeeks)} semaines est reprise à ${x.name}.`);
    }
    // Une place qui ne paie pas : un commerçant dont la marge du mois ne couvre plus ses places en rend une (et son vendeur)
    for (const x of merchantsAt(m)) if (x.shops + x.depots > 1 && (x.salesHist || []).length >= 4 && state.day - (x.shrunkDay || 0) >= 28
      && merchantMarginMonth(x) < placesCostMonth(x.shops + x.depots)) {
      if (x.depots && x.shops) { if (x.specialty === 'materials') x.shops--; else x.depots--; } else if (x.depots) x.depots--; else x.shops--;
      x.shrunkDay = state.day;
      addLog(`${marketName(m)} : ${x.name} rend une place, que sa marge (${fmt(merchantMarginMonth(x))} par mois) ne payait plus.`);
    }
    // Entrée : la demande non servie du mois dépasse 300 → un candidat demande une licence (100) avec 500 de capital
    m.unservedHist = [m.unservedWeek || 0, ...(m.unservedHist || [])].slice(0, 4);
    m.unservedMonth = m.unservedHist.reduce((t, v) => t + v, 0);
    m.unservedWeek = 0;
    m.unservedGoodsHist = [m.unservedGoods || {}, ...(m.unservedGoodsHist || [])].slice(0, 4);
    m.unservedGoods = {};
    const need = MERCHANTS.startCapital + MERCHANTS.license;
    // La spécialité du bien qui manque le plus, en valeur, sur le mois. Un candidat ne vient que si sa part attendue
    // le fait vivre : (ventes de la spécialité + ce qui manque) ÷ (places de la spécialité + la sienne), dont la marge
    // de référence paie au moins sa place ; sinon il perdrait son capital et ressortirait
    const byGood = {};
    for (const w of m.unservedGoodsHist) for (const [g, v] of Object.entries(w)) byGood[g] = (byGood[g] || 0) + v;
    const top = Object.keys(byGood).sort((a, b) => byGood[b] - byGood[a])[0];
    const spec = Object.keys(MERCHANTS.specialties).find(k => MERCHANTS.specialties[k].includes(top)) || 'food';
    const specMissing = MERCHANTS.specialties[spec].reduce((t, g) => t + (byGood[g] || 0), 0);
    const rivals = merchantsAt(m).filter(x => x.specialty === spec && x.shops + x.depots > 0);
    const specSales = rivals.reduce((t, x) => { const H = x.salesHist || [x.lastSalesWeek || 0]; return t + H.reduce((s, v) => s + v, 0) / Math.max(1, H.length) * WEEKS_PER_MONTH; }, 0);
    const expected = (specSales + specMissing) / (rivals.reduce((t, x) => t + x.shops + x.depots, 0) + 1);
    const pays = expected * MERCHANTS.marginRef / (1 + MERCHANTS.marginRef) >= MERCHANTS.entryMarginCover * MARKET.placeRentWeek * WEEKS_PER_MONTH;
    if (top && pays && m.unservedMonth > MERCHANTS.entryUnservedMonth && m.queue.length < 3 && state.debt.reserve > need * 2 && !m.queue.some(q => state.day - q.day < 28)) {
      const cand = newMerchant(m, spec, MERCHANTS.startCapital, r);
      state.debt.reserve -= need; state.treasury += MERCHANTS.license; state.wk.licenses = (state.wk.licenses || 0) + MERCHANTS.license;
      cand.day = state.day;
      m.queue.push(cand);
      addLog(`${marketName(m)} : demande non servie de ${fmt(m.unservedMonth)} par mois, surtout ${GOODS[top] ? GOODS[top].name.toLowerCase() : 'vivres'} ; ${cand.name} prend une licence de commerçant (${MERCHANTS.specialtyNames[spec]}) et attend une place.`);
    }
    allocatePlaces(m);
  }
  // La semaine de chaque commerçant
  const orders = {};
  for (const x of state.merchants) { const m = state.markets[x.market]; if (m && x.shops + x.depots > 0) merchantWeek(x, m, orders); }
  // Les commandes groupées : ce qui a manqué aux commerçants entre dans la prévision de la Société nationale (ils n'importent pas)
  state.snd.missedWeek = orders;
  sndForecastImports();
  // Négociants : le patrimoine atteint la valeur d'une ferme privée neuve et de son fonds de roulement
  const th = negociantThreshold();
  for (const x of state.merchants) {
    const was = x.negociant;
    x.negociant = merchantWealth(x) >= th;
    if (x.negociant && !was) { addLog(`${x.name} devient négociant (${marketName(state.markets[x.market])}) : patrimoine de ${fmt(merchantWealth(x))}.`); pushEvent('nego:' + x.id, 2, `${x.name} devient négociant : il passe de plus grosses commandes et peut investir.`, goTo('commerce', 'Marché intérieur')); }
    x.noSaleWeeks = x.salesWeek > 1e-6 ? 0 : (x.noSaleWeeks || 0) + 1; // semaines d'affilée sans vente
    x.salesHist = [x.salesWeek, ...(x.salesHist || [])].slice(0, 4);
    x.lastSold = x.sold; x.sold = {}; x.lastUnserved = x.unserved; x.unserved = {}; x.lastSalesWeek = x.salesWeek; x.salesWeek = 0;
  }
}
// Attribution des places libres d'un marché, chaque semaine (ordre réglable dans MARKET.allocation)
function allocatePlaces(m) {
  let free = placesTotal(m) - placesUsed(m);
  const cap = Math.max(1, Math.floor(placesTotal(m) * MARKET.maxShare));
  const give = x => {
    if (free <= 0 || x.shops + x.depots >= cap) return false;
    if (x.specialty === 'materials' && placesUsedDepots(m) < m.depots) x.depots++; else if (placesUsedShops(m) < m.shops) x.shops++; else if (placesUsedDepots(m) < m.depots) x.depots++; else return false;
    free--;
    return true;
  };
  for (const rule of MARKET.allocation) {
    if (rule === 'incumbents') {
      // Les commerçants déjà installés : saturés, solvables, à jour ; le plus ancien d'abord, une place au plus par semaine
      for (const x of merchantsAt(m).filter(x => x.shops + x.depots > 0).sort((a, b) => a.since - b.since)) {
        const saturated = (x.satHist || []).filter(Boolean).length >= 3 || merchantStockT(x) >= merchantCapT(x) * 0.95;
        const g0 = MERCHANTS.specialties[x.specialty][0], places = x.shops + x.depots + 1;
        const fixed4 = 4 * (places * MARKET.placeRentWeek + (places - 1) * WAGES.N / WEEKS_PER_MONTH + MERCHANTS.ownerDrawQ * WAGES.Q / WEEKS_PER_MONTH);
        const solvent = x.cash + (x.savings || 0) >= MARKET.shopT / GOODS[g0].tons * marketPrice(g0) * MERCHANTS.expandStockShare + fixed4;
        const pays = merchantMarginMonth(x) >= placesCostMonth(places); // la marge paierait aussi la place de plus et son vendeur
        if (saturated && solvent && pays && !x.unpaid && !x.cashLimited) give(x);
      }
    }
    if (rule === 'queue') {
      // Les candidats en file d'attente, dans l'ordre de dépôt de leur licence
      while (free > 0 && m.queue.length) {
        const c = m.queue.shift();
        c.since = state.day;
        if (!give(c)) { m.queue.unshift(c); break; }
        state.merchants.push(c);
        addLog(`${c.name} s’installe au ${marketName(m)} (${MERCHANTS.specialtyNames[c.specialty]}).`);
      }
    }
  }
}
const placesUsedShops = m => merchantsAt(m).reduce((t, x) => t + x.shops, 0);
const placesUsedDepots = m => merchantsAt(m).reduce((t, x) => t + x.depots, 0);
// Le marché d'une case habitée : le plus proche (la case et ses 8 voisines d'abord)
function marketOf(c) {
  const ms = Object.values(state.markets || {});
  if (!ms.length) return null;
  return ms.reduce((b, m) => { const d = Math.max(Math.abs(m.x - c.x), Math.abs(m.y - c.y)); return !b || d < b.d ? { m, d } : b; }, null).m;
}
// Part de la population servie par chaque marché
function marketShares() {
  const pop = {}, tot = state.cells.reduce((t, c) => t + (c.pop || 0), 0) || 1;
  for (const c of state.cells) if (c.pop > 0) { const m = marketOf(c); if (m) pop[m.key] = (pop[m.key] || 0) + c.pop; }
  return Object.entries(pop).map(([k, n]) => [state.markets[k], n / tot]);
}
// Un bien réellement disponible : en stock à la Société nationale, invendu chez un producteur du pays, ou importable par la logistique
const servableGood = g => (state.snd.stock[g] || 0) > 0.01 || sellersOf(g).some(e => (e.unsold[g] || 0) > 0.01)
  || (!GOODS[g].localOnly && !GOODS[g].exportOnly && !DISTRIBUTION.noForecastImport.includes(g) && !!bestRoute(g));
// Les ménages achètent chez les commerçants selon leurs parts de marché (places et prix, dans la limite du stock) ;
// un bourg sans commerçant a le comptoir de dépannage de la Société (+25 %).
// want : { g: unités voulues } (ou Infinity) ; money : budget ; perT : comparer les prix à la tonne (vivres et poisson)
function shop(goods, money, want = null, perT = false, cat = null) {
  const got = {}; let spent = 0;
  for (const [m, share] of marketShares()) {
    let budget = money * share;
    const wantLeft = want ? Object.fromEntries(Object.entries(want).map(([g, q]) => [g, q * share])) : null;
    const sellers = merchantsAt(m).filter(x => x.shops + x.depots > 0);
    if (!sellers.length) {
      // Comptoir de dépannage : la Société nationale vend directement, à +25 %
      for (const g of goods) {
        if (budget <= 1e-6) break;
        const unit = sndPrice(g) * MARKET.rushRelief;
        let q = Math.min(budget / unit, wantLeft ? wantLeft[g] ?? 0 : Infinity, state.snd.stock[g] || 0);
        if (perT) q = Math.min(q, (wantLeft ? Infinity : Infinity));
        if (q <= 1e-9) continue;
        let left = q;
        for (const w of byDistanceFrom(portDepot(), warehouses())) { const t = Math.min(left, freeStock(w, g)); if (t > 0) { w.stock[g] -= t; left -= t; } if (left <= 1e-9) break; }
        q -= left;
        const paid = sndSell(g, q) * MARKET.rushRelief; state.snd.cash += paid - paid / MARKET.rushRelief; state.snd.week.sales += paid - paid / MARKET.rushRelief; state.snd.cum.sales += paid - paid / MARKET.rushRelief;
        budget -= paid; spent += paid; got[g] = (got[g] || 0) + q;
        if (wantLeft) wantLeft[g] -= q;
        m.comptoir = (m.comptoir || 0) + paid;
      }
      continue;
    }
    // Offres des commerçants. Part de marché de chacun : ses places × (prix le plus bas ÷ son prix)^élasticité ;
    // il ne vend pas plus que son stock, et ce qu'il ne peut pas servir se reporte sur les autres au tour suivant
    const offers = [];
    for (const x of sellers) for (const g of goods) if ((x.stock[g] || 0) > 1e-9 && x.price[g]) offers.push({ x, g, unit: x.price[g], key: perT ? x.price[g] / GOODS[g].tons : x.price[g] });
    for (let round = 0; round < MARKET.shareRounds && budget > 1e-6; round++) {
      const live = offers.filter(o => o.x.stock[o.g] > 1e-9 && (!wantLeft || (perT ? Object.values(wantLeft)[0] : wantLeft[o.g] ?? 0) > 1e-9));
      if (!live.length) break;
      const best = Math.min(...live.map(o => o.key));
      for (const o of live) o.w = Math.max(1, o.x.shops + o.x.depots) * Math.pow(best / o.key, MARKET.priceElasticity);
      const W = live.reduce((t, o) => t + o.w, 0), Wg = {};
      for (const o of live) Wg[o.g] = (Wg[o.g] || 0) + o.w;
      const wantT = wantLeft && perT ? Object.values(wantLeft)[0] : 0;
      const buys = live.map(o => {
        const wl = !wantLeft ? Infinity : perT ? wantT * o.w / W / GOODS[o.g].tons : (wantLeft[o.g] ?? 0) * o.w / Wg[o.g];
        return [o, Math.min(o.x.stock[o.g], budget * o.w / W / o.unit, wl)];
      });
      let bought = 0;
      for (const [o, q] of buys) {
        if (q <= 1e-9) continue;
        o.x.stock[o.g] -= q; o.x.cash += q * o.unit; o.x.sold[o.g] = (o.x.sold[o.g] || 0) + q; o.x.salesWeek += q * o.unit;
        budget -= q * o.unit; spent += q * o.unit; got[o.g] = (got[o.g] || 0) + q; bought += q * o.unit;
        if (wantLeft) { if (perT) { const k = Object.keys(wantLeft)[0]; wantLeft[k] -= q * GOODS[o.g].tons; } else wantLeft[o.g] -= q; }
      }
      if (bought < 1e-6) break;
    }
    // Ce qui n'a pas trouvé de vendeur : la demande non servie du marché (signal d'entrée) et des commerçants de la spécialité.
    // Seulement pour les biens réellement disponibles (Société nationale, producteurs du pays, ou importables) : un candidat
    // ne vient pas pour un bien que personne ne peut lui fournir
    const left = wantLeft ? Math.max(0, ...Object.values(wantLeft)) : budget;
    const avail = goods.filter(servableGood);
    if (budget > 1e-6 && left > 1e-6 && avail.length) {
      const unserved = budget * avail.length / goods.length;
      m.unservedWeek = (m.unservedWeek || 0) + unserved;
      m.unservedGoods = m.unservedGoods || {};
      for (const g of avail) m.unservedGoods[g] = (m.unservedGoods[g] || 0) + unserved / avail.length;
      const spec = sellers.filter(x => avail.some(g => MERCHANTS.specialties[x.specialty].includes(g)));
      for (const x of spec) for (const g of avail) if (MERCHANTS.specialties[x.specialty].includes(g)) x.unserved[g] = (x.unserved[g] || 0) + unserved / Math.max(1e-9, x.price[g] || marketPrice(g)) / spec.length / avail.length;
    }
  }
  return { got, spent };
}

// ================= Prix du panier et salaires (v2 finale, lot 5) =================
const WAGES_BASE = { ...WAGES };
const basketCost = () => Object.entries(HOUSEHOLDS.cpiBasket).reduce((t, [g, q]) => t + q * (typeof marketRetail === 'function' ? marketRetail(g) : retailPrice(g)), 0);
// Indice des prix du panier : 1 au départ de la partie
const priceIndex = () => state.cpiBase ? basketCost() / state.cpiBase : 1;
function applyWages() { for (const q in WAGES_BASE) WAGES[q] = WAGES_BASE[q] * (state.wageIndex || 1); }
// Une fois par an, au bilan : les salaires suivent la moitié de la hausse de l'indice des prix sur l'année écoulée,
// au plus +5 %, jamais à la baisse (pas de boucle prix-salaires ; une baisse des prix devient du pouvoir d'achat)
function indexWages() {
  const H = HOUSEHOLDS, cpi = priceIndex(), ref = state.cpiAtIndex || 1;
  const inflation = cpi / ref - 1;
  const rise = clamp(inflation * H.wageIndexShare, 0, H.wageIndexCap);
  state.cpiAtIndex = cpi;
  state.lastIndexation = { day: state.day, inflation, rise };
  if (rise <= 0.0005) { addLog(`Indexation annuelle : prix ${fmtSigned(inflation * 100)} % sur l'année ; les salaires ne bougent pas (salaire N ${fmt(WAGES.N)} par mois).`); return; }
  state.wageIndex = (state.wageIndex || 1) * (1 + rise);
  applyWages();
  addLog(`Indexation annuelle : prix ${fmtSigned(inflation * 100)} % sur l'année, salaires ${fmtSigned(rise * 100)} % (${fmt(H.wageIndexShare * 100)} % de la hausse, au plus ${fmt(H.wageIndexCap * 100)} %) ; salaire N ${fmt(WAGES.N)} par mois.`);
}
// Inflation sur un an (indice relevé chaque mois) ; null tant qu'il n'y a pas un an de relevés. back : années en arrière
function inflationYear(back = 0) {
  const H = state.cpiHist || [], i = H.length - 1 - back * 12;
  return i - 12 >= 0 && H[i - 12].v ? H[i].v / H[i - 12].v - 1 : null;
}
const realWage = (q = 'N') => WAGES[q] / Math.max(1e-9, priceIndex());

// ================= Prix intérieurs (patch « prix intérieurs ») =================
// Demande intérieure de la semaine : achats voulus par les commerçants (pour leurs clients), les chantiers, les camps,
// les entreprises et le logement
function addDomesticDemand(g, q) { if (q > 0) { const D = state.pdemand = state.pdemand || {}; D[g] = (D[g] || 0) + q; } }
// Biens produits à Rasi (un site en activité, hors friches) : ils ont un prix intérieur
const domesticGoods = () => [...new Set(state.facilities.filter(f => !f.ruin).map(f => FACILITIES[f.type].output))].filter(g => !GOODS[g].exportOnly);
// Parité export : le meilleur prix net départ Rasi qu'un acheteur étranger paierait (contrat, accord, acheteur d'une mission), droit de sortie déduit
function exportParity(g) {
  let best = 0;
  for (const c of state.contracts || []) if (c.good === g) best = Math.max(best, c.price ?? exportPrice(g, c.partner));
  for (const x of agreementSales()) if (x.good === g) best = Math.max(best, x.price);
  for (const o of state.offers || []) if (o.kind === 'buyer' && o.good === g && o.price > 0) best = Math.max(best, o.price);
  return best * (1 - exportDutyRate(g));
}
// Bande du prix intérieur : plafond (parité import) ; pas de plancher économique, seulement une borne technique (5 % du plafond).
// La parité export est gardée pour l'affichage : sous ce prix, les producteurs vendent d'abord à l'étranger
function priceBand(g) {
  const ceil = importParity(g), exp = exportParity(g);
  return { ceil, floor: ceil * DOMESTIC_PRICE.techFloor, export: exp };
}
// Chaque semaine, après la production : la couverture (invendus des producteurs ÷ demande hebdomadaire moyenne sur 4 semaines).
// Entre 2 et 6 semaines, le prix ne bouge pas ; au-delà, il baisse, en deçà, il monte, d'au plus 1 % par semaine selon l'écart
function domesticPricesWeek() {
  const D = DOMESTIC_PRICE, dem = state.pdemand || {};
  state.pdemand = {};
  state.pdemandHist = [dem, ...(state.pdemandHist || [])].slice(0, D.demandWeeks);
  state.prices = state.prices || {};
  state.priceInfo = {};
  const goods = domesticGoods();
  for (const g of Object.keys(state.prices)) if (!goods.includes(g)) delete state.prices[g]; // plus produit : retour à la parité import
  for (const g of goods) {
    const b = priceBand(g);
    const supply = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    const exportWeek = (state.contracts || []).filter(c => c.good === g).reduce((t, c) => t + requiredVolume(c), 0) / WEEKS_PER_MONTH; // contrats d'export
    const demand = state.pdemandHist.reduce((t, h) => t + (h[g] || 0), 0) / state.pdemandHist.length + exportWeek;
    const cover = demand > 1e-6 ? supply / demand : supply > 1e-6 ? Infinity : (D.coverLow + D.coverHigh) / 2;
    let p = state.prices[g] ?? b.ceil;
    if (cover > D.coverHigh) p *= 1 - D.maxStep * Math.min(1, (cover - D.coverHigh) / D.coverHigh);
    else if (cover < D.coverLow) p *= 1 + D.maxStep * Math.min(1, (D.coverLow - cover) / D.coverLow);
    state.prices[g] = clamp(p, b.floor, b.ceil);
    state.priceInfo[g] = { supply, demand, exportWeek, cover, floor: b.floor, ceil: b.ceil, export: b.export };
  }
}
// Coût de revient d'un producteur : salaires, intrants, transport, usure, sur ses 8 dernières semaines
const recentUnitCost = e => { const H = e.ucHist || []; const q = H.reduce((t, x) => t + x.q, 0); return q >= 1e-6 ? H.reduce((t, x) => t + x.c, 0) / q : null; };
// Coût de revient moyen des producteurs d'un bien (pondéré par la production)
function avgUnitCost(g) {
  let c = 0, q = 0;
  for (const e of sellersOf(g)) for (const x of e.ucHist || []) { c += x.c; q += x.q; }
  return q >= 1e-6 ? c / q : null;
}
// Fin de semaine : les comptes de la semaine de chaque producteur entrent dans son coût de revient ; chaque mois, un point de courbe
function producerCostsWeek() {
  for (const e of [...Object.values(state.enterprises), ...(state.firms || [])]) {
    e.soldHist = [e.soldWk || {}, ...(e.soldHist || [])].slice(0, STAFFING.salesWeeks); e.soldWk = {};
    const w = e.week; if (!w) continue;
    e.ucHist = [{ c: w.wages + w.inputs + w.transport + w.wear, q: w.output }, ...(e.ucHist || [])].slice(0, DOMESTIC_PRICE.costWeeks);
  }
  if (gameDate().getUTCDate() <= 7) staffAdjustMonth();
  if (gameDate().getUTCDate() <= 7) {
    const p = {}, c = {}, floor = {}, ceil = {};
    for (const g of Object.keys(state.prices || {})) {
      const I = (state.priceInfo || {})[g] || priceBand(g);
      p[g] = marketPrice(g); c[g] = avgUnitCost(g); floor[g] = I.floor; ceil[g] = I.ceil;
    }
    state.priceHist = [...(state.priceHist || []), { day: state.day, p, c, floor, ceil }].slice(-DOMESTIC_PRICE.histMonths - 1);
  }
}
// ================= Demande projetée des matériaux de construction (Spin V3, lot 2) =================
// Pour le calcaire, les briques, les outils, le bois scié et le bois brut, la demande de l'année qui vient part de l'année
// écoulée : ce que la construction et le logement en ont pris grandit comme la construction projetée (sa part du PIB appliquée
// au PIB projeté), les autres usages restent, les contrats d'export ajoutent leurs volumes. Le bois brut et les outils sont
// hybrides : leur indice a deux parts (construction, intrants), égales au départ, recalibrées tous les 5 ans.
// Relevé de chaque semaine, par bien : [construction et logement, intrants des sites (ateliers, usure), essais de la recherche, usage total]
function constructionRecord(gdp) {
  const C = CONSTRUCTION_DEMAND, P = (state.gdpViews || {}).products || {}, r = n => Math.round(n * 1e4) / 1e4, g = {};
  for (const k of C.goods) {
    const x = state.gw[k] || {};
    g[k] = [r((x.build || 0) + (x.housing || 0)), r(x.inputs || 0), r(x.research || 0), r((x.inputs || 0) + (x.state || 0) + (x.private || 0) + (x.households || 0) + (x.housing || 0))];
  }
  const yr = yearOfRecord({ day: state.day }), Y = state.constYears = state.constYears || {};
  if (!Y[yr] && yr > START.year && (yr - START.year) % C.recalYears === 0) hybridRecal(yr); // premier relevé d'une année de recalibration
  state.constHist = [...(state.constHist || []), { day: state.day, y: r(gdp.total), v: r(((P.construction || {}).total || 0) + ((P.housing || {}).total || 0)), g }].slice(-2 * C.weeks);
  const e = Y[yr] = Y[yr] || {};
  for (const k of C.hybrid) { const a = e[k] = e[k] || [0, 0]; a[0] = r(a[0] + g[k][0]); a[1] = r(a[1] + g[k][1] + g[k][2]); }
  for (const y of Object.keys(Y)) if (Number(y) < yr - C.recalYears) delete Y[y];
}
// Part de la construction dans l'indice d'un bien hybride (l'autre part : les intrants)
const hybridWeight = g => ((state.hybridW || {})[g] || {}).build ?? CONSTRUCTION_DEMAND.hybridBuildShare;
// Recalibration (1er janvier, tous les 5 ans) : la part de la construction dans l'usage hybride des années précédentes
function hybridRecal(yr) {
  const C = CONSTRUCTION_DEMAND, Y = state.constYears || {};
  const years = Object.keys(Y).map(Number).filter(y => y < yr && y >= yr - C.recalYears).sort((a, b) => a - b);
  if (!years.length) return;
  const span = years[0] === years[years.length - 1] ? String(years[0]) : `${years[0]}-${years[years.length - 1]}`;
  state.hybridW = state.hybridW || {};
  for (const g of C.hybrid) {
    const s = years.reduce((t, y) => { const a = (Y[y] || {})[g] || [0, 0]; return [t[0] + a[0], t[1] + a[1]]; }, [0, 0]);
    if (s[0] + s[1] < 1e-6) continue;
    const before = hybridWeight(g), w = s[0] / (s[0] + s[1]);
    state.hybridW[g] = { build: w, year: yr, from: years[0], to: years[years.length - 1] };
    addLog(`${GOODS[g].name} : l’indice de la demande projetée est recalibré sur ${span} : construction ${fmt(w * 100)} %, intrants ${fmt((1 - w) * 100)} % (avant : ${fmt(before * 100)} % et ${fmt((1 - before) * 100)} %).`);
  }
}
// Production annuelle des sites existants à leur effectif maximal (d'un exploitant, ou de tout le pays)
const fullStaff = f => Object.fromEntries(Object.keys(FACILITIES[f.type].max).map(q => [q, maxOf(f, q)]));
function capYear(g, e = null) {
  let s = 0;
  for (const f of state.facilities) {
    const def = FACILITIES[f.type];
    if (f.ruin || def.output !== g || (e && entOf(f) !== e)) continue;
    s += siteOutputMonth(def, fullStaff(f)) * 12;
  }
  return s;
}
// Besoin annuel d'un intrant au rythme d'aujourd'hui : ateliers à leur effectif voulu, usure des outils de tous les sites
function inputNeedYear(g) {
  let s = 0;
  for (const f of state.facilities) {
    if (f.ruin) continue;
    s += siteInputWeek(f, g) * WEEKS_PER_YEAR;
    if (g === 'tools') s += Object.values(f.wanted || {}).reduce((t, n) => t + n, 0) * ENTERPRISE.toolWearPerWorkerMonth * 12;
  }
  return s;
}
// Volumes exigés par les contrats d'export sur les douze mois qui viennent (préavis, montée en charge et fin comprises)
function exportNeedYear(g) {
  let s = 0;
  for (const c of state.contracts || []) if (c.good === g) for (let k = 0; k < 12; k++) { const d = state.day + k * 30.44; if (d < c.endDay) s += requiredVolume(c, d); }
  return s;
}
// La projection d'un bien (null hors des matériaux de construction, ou avant un trimestre de relevés), gardée le temps d'un jour
let cdCache = null;
function constructionDemand(g) {
  if (!CONSTRUCTION_DEMAND.goods.includes(g)) return null;
  const key = `${state.day}|${(state.constHist || []).length}|${state.facilities.length}|${(state.contracts || []).length}`;
  if (!cdCache || cdCache.st !== state || cdCache.key !== key) cdCache = { st: state, key, map: {} };
  if (!(g in cdCache.map)) cdCache.map[g] = projectConstructionDemand(g);
  return cdCache.map[g];
}
function projectConstructionDemand(g) {
  const C = CONSTRUCTION_DEMAND, H = state.constHist || [], n = Math.min(C.weeks, H.length);
  if (n < C.minWeeks) return null;
  const last = H.slice(-n), prev = H.slice(0, H.length - n).slice(-C.weeks), ann = C.weeks / n;
  const sum = (xs, f) => xs.reduce((t, x) => t + f(x), 0), col = i => sum(last, x => ((x.g || {})[g] || [])[i] || 0) * ann;
  const Y = sum(last, x => x.y) * ann, V = sum(last, x => x.v) * ann;
  const Yp = prev.length >= C.minWeeks ? sum(prev, x => x.y) * C.weeks / prev.length : 0;
  const growth = Yp > 0 ? clamp(Y / Yp - 1, C.growthMin, C.growthMax) : 0;
  const idxC = 1 + growth; // construction projetée ÷ construction de l'année : (part du PIB × PIB projeté) ÷ (part du PIB × PIB)
  const c = col(0), ws = col(1), res = col(2), u = col(3);
  let i = 0, idxI = null, w = null, projI = null, idx = idxC, base = c;
  if (C.hybrid.includes(g)) { // bien hybride : deux parts, construction et intrants
    i = ws + res; projI = inputNeedYear(g) + res; w = hybridWeight(g);
    idxI = i > 1e-6 ? clamp(projI / i, C.inputIndexMin, C.inputIndexMax) : projI > 1e-6 ? C.inputIndexMax : 1;
    idx = w * idxC + (1 - w) * idxI; base = c + i;
  }
  const other = Math.max(0, u - base), demand = other + base * idx;
  const exportQ = exportNeedYear(g), total = demand + exportQ, cap = capYear(g);
  return { g, weeks: n, Y, V, share: Y > 0 ? V / Y : 0, growth, Y2: Y * idxC, V2: V * idxC, idxC, c, i, ws, res, u, other, base, idxI, w, projI, idx,
    demand, exportQ, total, cap, cover: total > 1e-6 ? cap / total : cap > 1e-6 ? Infinity : null };
}
// Couverture d'un producteur de matériaux : ses invendus ÷ ses ventes attendues (la demande projetée, à proportion de ses
// capacités dans celles du pays), en semaines ; undefined hors de ces biens ou sans projection (on garde ses ventes réelles)
function constructionCover(e, g) {
  const d = constructionDemand(g);
  if (!d || !(d.cap > 1e-6)) return undefined;
  const exp = d.total / WEEKS_PER_YEAR * capYear(g, e) / d.cap, u = Math.max(0, e.unsold[g] || 0);
  return exp > 1e-6 ? u / exp : u > 1e-6 ? Infinity : undefined;
}
const coverPct = c => c === null || c === undefined ? '—' : c === Infinity ? 'pas de demande' : fmt(c * 100) + ' %';
// Commande spéciale proposée en cas de sur-demande : trois mois du manque, moins le stock du pays et ce qui est déjà en mer
function specialOrderQty(g) {
  const C = CONSTRUCTION_DEMAND, d = constructionDemand(g);
  if (!d || !(d.cover < C.coverLow) || GOODS[g].localOnly || !GOODS[g].importPrice) return 0;
  const sea = state.ships.filter(s => s.good === g && s.owner !== 'private' && !s.forTraders).reduce((t, s) => t + s.qty, 0);
  return Math.max(0, Math.ceil(C.orderMonths * (d.total - d.cap) / 12 - physicalStock(g) - sea));
}
// Le lien qui prépare la commande spéciale (Commerce › Importations), bien et quantité déjà remplis
const specialOrderGo = (g, q) => ({ action: 'sp-preset', id: 'commerce', sec: 'Importations', good: g, qty: q });

// ================= Ajustement des effectifs (patch 2, lot 6) =================
// Ventes hebdomadaires moyennes d'un producteur (4 semaines), exportations comprises
const avgWeeklySales = (e, g) => { const H = e.soldHist || []; return H.length ? H.reduce((t, h) => t + (h[g] || 0), 0) / H.length : 0; };
// Couverture : invendus ÷ ventes hebdomadaires moyennes, en semaines (null : ni stock ni ventes)
function producerCover(e, g) {
  const u = Math.max(0, e.unsold[g] || 0), s = avgWeeklySales(e, g);
  return s > 1e-6 ? u / s : u > 1e-6 ? Infinity : null;
}
// L'unité d'ajustement : une équipe type pour un atelier, un ouvrier N pour une exploitation (le contremaître ne bouge pas)
const staffUnit = f => FACILITIES[f.type].crew || { N: 1 };
const unitsOf = (f, staff) => Math.floor(Math.min(...Object.entries(staffUnit(f)).map(([q, n]) => (staff[q] || 0) / n)) + 1e-9);
const unitSize = f => Object.values(staffUnit(f)).reduce((t, n) => t + n, 0);
const adjStaff = f => Object.keys(staffUnit(f)).reduce((t, q) => t + (f.wanted[q] || 0), 0);
// Sites publics : mode automatique ou fixe, et effectif minimal (plancher, en personnes) ; les sociétés privées sont toujours en automatique.
// État entrepreneur : l'État règle l'emploi à sa guise, site par site (fixe par défaut, ou automatique au-dessus du plancher).
// Doctrine mixte : les entreprises embauchent selon leurs ventes (toujours automatique) et suivent le plancher fixé par l'État.
function staffMode(f) {
  if (f.firm) return 'auto';
  const d = fxS('entDoctrine');
  return d === 'mixte' ? 'auto' : d === 'etat' ? f.staffMode || 'fixed' : f.staffMode || 'auto';
}
// Plancher de l'État : au plus STAFFING.floorMaxShare (50 %) de l'effectif maximal du site, en personnes entières
const staffFloorMax = f => Math.floor(Object.keys(staffUnit(f)).reduce((t, q) => t + maxOf(f, q), 0) * STAFFING.floorMaxShare + 1e-9);
const staffMin = f => f.firm ? 0 : Math.min(f.staffMin || 0, staffFloorMax(f));
const freeActives = q => Math.max(0, freeForResearch(q) - ((state.researchStaff || {})[q] || 0));
const siteOwnerName = f => f.firm ? (firmById(f.firm) || {}).name || 'Société privée' : ENTERPRISES[f.type].name;
const coverText = c => c === null || c === undefined ? '—' : c === Infinity || c > 99 ? 'plus de 99 sem.' : `${fmt(c)} sem.`;
// Autocontrôle : la part des charges des dernières semaines qu'une entreprise publique a dû se faire avancer par le Trésor
// (au moins 10 %, au plus 25 %) ; 0 si elle n'a rien reçu. Ses sites en effectif automatique la retranchent chaque mois.
function selfControlCut(t) {
  const adv = ((state.enterprises[t] || {}).advHist || []).reduce((s, x) => s + x, 0);
  if (adv < 1) return 0;
  const wages = entWagesMonth(t) * SELF_CONTROL.weeks / WEEKS_PER_MONTH;
  return clamp(wages > 0 ? adv / wages : 1, SELF_CONTROL.minCut, SELF_CONTROL.maxCut);
}
// Parties antérieures (à chaque chargement, sans effet la seconde fois) : le plancher par défaut (l'effectif de départ du site,
// qui empêchait toute baisse) disparaît, un plancher réglé par le joueur reste ; en doctrine mixte, il n'y a plus d'effectif fixe :
// un site qui l'était garde son effectif comme plancher.
// Bâtiments (design v3) : un site ou un entrepôt (docks compris) déjà au-delà de 10 niveaux reçoit les extensions qu'il lui
// faut, déjà payées ; rien de plus à payer ; un agrandissement en cours finit à son ancien prix (le chantier garde ses quantités).
function migrateBuildings() {
  for (const f of state.facilities) { const over = (f.level || 1) - typeMaxLevel(f.type); if (over > 0 && (f.ext || 0) * BUILDING.extensionPlaces < over) f.ext = Math.ceil(over / BUILDING.extensionPlaces); }
  for (const w of state.depots) { if (!w.warehouse && !isPortDepot(w)) continue; const over = whLevel(w) - WAREHOUSE_EXPAND.maxLevel; if (over > 0 && (w.ext || 0) * BUILDING.extensionPlaces < over) w.ext = Math.ceil(over / BUILDING.extensionPlaces); }
}
function migrateMixedStaffing() {
  if (!state.floorsReset) {
    state.floorsReset = true;
    const reset = state.facilities.filter(f => !f.firm && f.staffMin > 0 && f.staffMin === Object.values(FACILITIES[f.type].start || {}).reduce((t, n) => t + n, 0));
    for (const f of reset) f.staffMin = 0;
    if (reset.length) addLog(`Planchers d’effectif : ${fmtP(reset.length)} site${reset.length > 1 ? 's' : ''} public${reset.length > 1 ? 's' : ''} perd${reset.length > 1 ? 'ent' : ''} le plancher par défaut (son effectif de départ), qui empêchait toute baisse ; l’État fixe désormais lui-même les planchers qu’il veut (fiche d’entreprise).`);
  }
  // un plancher au-delà de la moitié de l'effectif maximal (parties antérieures) est ramené à cette moitié
  for (const f of state.facilities) if (!f.firm && (f.staffMin || 0) > staffFloorMax(f)) f.staffMin = staffFloorMax(f);
  if (fxS('entDoctrine') !== 'mixte') return;
  const moved = state.facilities.filter(f => !f.firm && f.staffMode === 'fixed');
  for (const f of moved) { f.staffMin = Math.min(staffFloorMax(f), Math.max(f.staffMin || 0, adjStaff(f))); f.staffMode = 'auto'; }
  if (moved.length) addLog(`Doctrine mixte : ${fmtP(moved.length)} site${moved.length > 1 ? 's' : ''} en effectif fixe passe${moved.length > 1 ? 'nt' : ''} en automatique, avec leur effectif comme plancher de l’État.`);
}
function staffAdjustMonth() {
  const S = STAFFING, done = [];
  const free = Object.fromEntries(QS.map(q => [q, Math.floor(freeActives(q) + 1e-9)]));
  for (const f of state.facilities) {
    if (f.ruin) continue;
    const e = entOf(f);
    if (!e || e.closed) continue;
    const g = FACILITIES[f.type].output, cover = constructionCover(e, g) ?? producerCover(e, g), drink = f.firm ? 0 : selfControlCut(f.type);
    f.cover = cover;
    if (staffMode(f) !== 'auto' || (cover === null && !drink) || state.day - (f.openDay ?? -1e9) < S.graceWeeks * 7) continue;
    const U = staffUnit(f), n = unitsOf(f, f.wanted), size = unitSize(f);
    const minU = Math.ceil(staffMin(f) / size - 1e-9);
    const maxU = Math.floor(Math.min(...Object.entries(U).map(([q, k]) => maxOf(f, q) / k)) + 1e-9);
    let n2 = n;
    // Une entreprise qui vit d'avances n'embauche plus et réduit, quelle que soit la couverture, jusqu'au plancher de l'État
    if (drink) n2 = Math.max(Math.min(n, minU), n - Math.max(1, Math.round(n * drink)));
    else if (cover > S.coverHigh) n2 = Math.max(Math.min(n, minU), n - Math.max(1, Math.round(n * S.step))); // baisse : 10 % de l'effectif actuel
    else if (cover < S.coverLow) {
      if (f.fishCapped) continue; // pêcherie bridée par le quota ou le repos : le stock bas ne vient pas d'un manque de pêcheurs
      const c = recentUnitCost(e);
      if (c !== null && marketPrice(g) - c <= 0) continue; // marge unitaire négative : on n'embauche pas
      const room = Math.floor(Math.min(...Object.entries(U).map(([q, k]) => (free[q] || 0) / k)) + 1e-9);
      // Hausse : 10 % du maximum du site (pas de l'effectif actuel, qui part parfois de presque rien) ; jusqu'au maximum, selon les actifs libres
      n2 = Math.min(Math.max(n, maxU), n + Math.min(room, Math.max(1, Math.round(maxU * S.step))));
      n2 = Math.min(n2, Math.max(n, maxU));
    }
    if (n2 === n) continue;
    const before = adjStaff(f);
    for (const [q, k] of Object.entries(U)) { if (n2 > n) free[q] -= (n2 - n) * k; f.wanted[q] = n2 * k; }
    const after = adjStaff(f);
    done.push({ id: f.id, name: `${siteOwnerName(f)} ${cellName(f)}`, before, after, cover, drink: !!drink });
    addLog(drink ? `${siteOwnerName(f)} ${cellName(f)} : effectif ${fmtP(before)} → ${fmtP(after)} ; l’entreprise vit d’avances du Trésor (${fmt(drink * 100)} % de ses salaires sur ${fmt(SELF_CONTROL.weeks)} semaines), elle réduit${after <= Math.ceil(staffMin(f) - 1e-9) ? ' jusqu’au plancher de l’État' : ''}.`
      : `${siteOwnerName(f)} ${cellName(f)} : effectif ${fmtP(before)} → ${fmtP(after)}, stock de ${coverText(cover).replace(' sem.', ' semaines')}${n2 > n ? ' de ventes, marge positive' : ''}.`);
  }
  state.staffAdj = { day: state.day, list: done };
  if (done.length) {
    const down = done.filter(x => x.after < x.before && !x.drink), up = done.filter(x => x.after > x.before), drunk = done.filter(x => x.drink);
    const sum = xs => xs.reduce((t, x) => t + Math.abs(x.after - x.before), 0);
    pushEvent('staffadj', 2, `Effectifs ajustés ce mois : ${[drunk.length && `${fmtP(drunk.length)} site${drunk.length > 1 ? 's' : ''} d’entreprises qui vivent d’avances réduit${drunk.length > 1 ? 's' : ''} (−${fmtP(sum(drunk))} personnes, autocontrôle)`, down.length && `${fmtP(down.length)} site${down.length > 1 ? 's' : ''} réduit${down.length > 1 ? 's' : ''} (−${fmtP(sum(down))} personnes, stocks invendus)`, up.length && `${fmtP(up.length)} augmenté${up.length > 1 ? 's' : ''} (+${fmtP(sum(up))}, ventes qui vident les stocks)`].filter(Boolean).join(', ')} : ${done.map(x => `${x.name} ${fmtP(x.before)} → ${fmtP(x.after)}`).join(' ; ')}.`, goTo('holdings'));
  }
}
// Producteurs d'un bien, au pluriel (« fermes » pour les vivres)
const producersName = g => { const t = Object.keys(FACILITIES).find(k => FACILITIES[k].output === g); return t && ENTERPRISES[t] ? ENTERPRISES[t].name.replace(/ publi(que|c)s$/, '').toLowerCase() : 'producteurs'; };
// Alertes « Information » : un prix intérieur qui a baissé de plus de 10 % en un an, avec la raison
function priceDropAlerts() {
  const out = [];
  for (const g of Object.keys(state.prices || {})) {
    const r = priceYearAgo(g), now = marketPrice(g);
    if (!r || now > r.p[g] * (1 - DOMESTIC_PRICE.dropAlert)) continue;
    const c0 = r.c[g], c1 = avgUnitCost(g), I = (state.priceInfo || {})[g] || {};
    const why = [c0 && c1 && c1 < c0 * 0.98 ? `productivité des ${producersName(g)} en hausse` : null, I.cover > DOMESTIC_PRICE.coverHigh || I.cover === undefined ? `stocks invendus de ${fmt(Math.min(99, I.cover ?? 99))} semaines de demande` : null].filter(Boolean).join(', ') || 'offre supérieure à la demande';
    out.push({ key: 'pdrop:' + g, text: `${GOODS[g].name} : prix intérieur ${fmtSigned((now / r.p[g] - 1) * 100)} % en un an (${fmt(r.p[g])} → ${fmt(now)}) ; ${why}.` });
  }
  return out;
}
// Le relevé du prix intérieur d'il y a un an (courbe mensuelle)
function priceYearAgo(g) { const H = state.priceHist || []; const r = H.length >= 13 ? H[H.length - 13] : null; return r && r.p[g] ? r : null; }

// ================= Espace (v2 finale, lot 4) =================
// Surface utile, emprise des bâtiments, forêt, côte et poisson, palmeraies ; places des indépendants ; logement à une case
const forestHa0 = c => c.forestHa0 ?? (c.forest ? SPACE.cellHa * (1 - SPACE.forestUseful) : 0);
const forestHa = c => Math.max(0, c.forestHa ?? forestHa0(c));
function usefulHa(c) {
  if (!isLandCell(c)) return 0;
  if (forestHa0(c) > 0) return SPACE.cellHa * SPACE.forestUseful + (forestHa0(c) - forestHa(c)); // défriché : devient utile
  return SPACE.cellHa * (SPACE.usefulShare[c.terrain] ?? 0.5);
}
const townHa = places => SPACE.townHa * places / SPACE.townPlaces;
const townsAt = c => state.towns.filter(t => t.x === c.x && t.y === c.y);
const levelFactor = lvl => 1 + SPACE.levelShare * ((lvl || 1) - 1);
// Emprise d'un site (ha utiles) : la ferme selon ses postes, les autres selon leur base et leur niveau
function siteHa(type, level = 1) {
  if (type === 'farm') return Math.round(FACILITIES.farm.max.N * (1 + EXPAND.perLevel * ((level || 1) - 1))) * SPACE.farmHaPerWorker;
  return (SPACE.footprint[type] ?? 1) * levelFactor(level);
}
// Ce qu'un chantier en cours ou en attente réserve déjà sur sa case
function projectHa(p) {
  const tpl = PROJECTS[p.type];
  if (!tpl || !tpl.effect) return 0;
  if (tpl.effect.facility) return siteHa(tpl.effect.facility);
  if (tpl.effect.town) return townHa(TOWN.housing);
  if (tpl.effect.warehouse) return SPACE.warehouseHa * 2;
  if (tpl.effect.unloadTPerWeek || tpl.effect.jetty) return SPACE.portHa;
  if (tpl.effect.office) return SPACE.officeHa;
  return 0;
}
function occupiedParts(c) {
  const at = o => o.x === c.x && o.y === c.y;
  const parts = [];
  const add = (label, ha) => { if (ha > 0) parts.push([label, ha]); };
  if (isCapital(c)) add('capitale', townHa(HOUSING.capitalLots));
  for (const t of townsAt(c)) add(t.name, townHa(t.housing));
  if (c.hamlet) add('hameau', townHa(HOUSING.unplannedLots));
  for (const f of state.facilities.filter(at)) add(facilityName(f), siteHa(f.type, f.level));
  for (const d of state.depots.filter(at)) {
    if (allPorts().some(P => P.depotId === d.id)) add(d.name, SPACE.portHa);
    else if (d.warehouse) add(d.name, SPACE.warehouseHa * (1 + (d.level || 1)));
    else if (state.border && state.border.depotId === d.id) add(d.name, SPACE.outpostHa);
  }
  const inTown = isCapital(c) || townsAt(c).length > 0;
  for (const o of state.offices.filter(at)) if (!inTown) add(OFFICE_TYPES[o.type].name, SPACE.officeHa);
  if (c.road || c.paved) add(c.paved ? 'route empierrée' : 'piste', SPACE.roadHaPerKm * MAP.cellKm);
  for (const p of state.projects.filter(p => at(p) && ['active', 'queued'].includes(p.status) && p.type !== 'expand')) add(`chantier : ${p.name}`, projectHa(p));
  return parts;
}
const occupiedHa = c => occupiedParts(c).reduce((t, [, ha]) => t + ha, 0);
const freeHa = c => Math.max(0, usefulHa(c) - occupiedHa(c));
// Côte : 5 km par côté bordé par la mer, part accostable selon la bande de terrain
const seaSides = c => isLandCell(c) ? neighbors4(c).filter(n => n.terrain === 'sea').length : 0;
const coastM = c => seaSides(c) * SPACE.coastKmPerSide * 1000 * (SPACE.coastShare[c.terrain] ?? 0.1);
const fisheriesAt = c => state.facilities.filter(f => f.type === 'fishery' && f.x === c.x && f.y === c.y && !f.ruin).length
  + state.projects.filter(p => p.type === 'fishery' && p.x === c.x && p.y === c.y && ['active', 'queued'].includes(p.status)).length;
const shoreFreeM = c => Math.max(0, coastM(c) - fisheriesAt(c) * SPACE.fisheryShoreM);
// Stock de poisson d'une case côtière : il a une prise maximale soutenable ; la surpêche le fait baisser, il se reconstitue lentement
function fishOf(c) {
  if (!seaSides(c)) return null;
  const K = seaSides(c) * SPACE.coastKmPerSide * SPACE.fishKPerCoastKm;
  if (!c.fish) c.fish = { stock: K, K, catchMonth: 0 };
  c.fish.K = K;
  return c.fish;
}
const fishYield = c => { const F = fishOf(c); return F ? Math.min(1, F.stock / (F.K / 2)) : 0; }; // à moitié plein, la pêche rend tout
// Pêche (choix fondateurs, lot 3) : repos biologique d'octobre, quotas tenus par des gardes-pêche, état des bancs
const fishRestOn = () => fxA('fishRest') > 0;
const fishRestNow = () => fishRestOn() && gameDate().getUTCMonth() === FISHING.restMonth;
const fishGrowth = () => SPACE.fishGrowthMonth * fxM('fishRegrowth'); // reconstitution par mois, au plus (logistique)
// Prise soutenable d'une case par mois de pêche : ce que le banc se refait à moitié plein (avec le repos, sur 11 mois)
const fishMsyMonth = c => { const F = fishOf(c); return F ? F.K * fishGrowth() / 4 * (fishRestOn() ? 12 / 11 : 1) : 0; };
// Quotas : la prise permise d'une case par mois — la prise soutenable tant que le banc est au moins à moitié ;
// en dessous, une part de ce qu'il se refait, pour qu'il remonte
function fishQuotaMonth(c) {
  const F = fishOf(c);
  if (!F) return 0;
  if (F.stock >= F.K * FISHING.overfishedBelow) return F.K * fishGrowth() / 4;
  return FISHING.recoveryShare * fishGrowth() * F.stock * (1 - F.stock / F.K);
}
// Cases qui pêchent (une pêcherie en activité ou en friche exclue) ; part du quota d'une pêcherie : au prorata de ses pêcheurs voulus
const fishedCells = () => { const seen = new Set(); for (const f of state.facilities) if (f.type === 'fishery' && !f.ruin) seen.add(cellOf(f)); return [...seen]; };
function fishAllowWeek(f) {
  const at = state.facilities.filter(x => x.type === 'fishery' && !x.ruin && x.x === f.x && x.y === f.y);
  const w = x => Math.max(1, (x.wanted && x.wanted.N) || 0), tot = at.reduce((t, x) => t + w(x), 0);
  return fishQuotaMonth(cellOf(f)) / WEEKS_PER_MONTH * w(f) / Math.max(1, tot);
}
// État d'un banc : effondré (sous le quart de l'équilibre), surpêché (sous la moitié, ou prise du mois au-delà du soutenable), sain
function fishStatus(c) {
  const F = fishOf(c);
  if (!F) return null;
  if (F.stock < F.K * FISHING.collapsedBelow) return 'collapsed';
  if (F.stock < F.K * FISHING.overfishedBelow || (F.catchMonth || 0) > fishMsyMonth(c) * FISHING.overCatch) return 'overfished';
  return 'healthy';
}
// Palmeraie naturelle : 30 % d'une case de plage (et les basses terres humides à palmiers)
const palmHa = c => isLandCell(c) && (c.terrain === 'beach' || c.palm) ? SPACE.cellHa * SPACE.palmShare : 0;
const palmMaxWorkers = c => Math.floor(palmHa(c) * SPACE.palmTPerHaYear / SPACE.palmTPerWorkerYear);
// Forêt : ha coupés par bûcheron et par an (la productivité les augmente)
const haPerLogger = f => (FACILITIES.logging.perWorkerMonth * 12 / SPACE.forestTPerHa) * techEffects(f).output;
const hasRegrowth = f => Object.keys(f.techs || {}).some(k => TECHS[k].effect.regrowth);
const sustainableLoggers = f => Math.floor(forestHa(cellOf(f)) / SPACE.forestRotationYears / Math.max(1e-9, haPerLogger(f)));
// Plafond d'un site selon la terre : palmiers de la case, forêt durable avec la sylviculture
function landCap(f, q, n) { return Math.floor(landCap0(f, q, n) + 1e-9); } // un plafond de postes : en personnes entières
function landCap0(f, q, n) {
  if (q !== 'N') return n;
  if (f.type === 'palm') { // les sites d'une même case se partagent ses cueilleurs possibles
    const others = state.facilities.filter(x => x !== f && x.type === 'palm' && !x.ruin && x.x === f.x && x.y === f.y).reduce((t, x) => t + (x.wanted.N || 0), 0);
    return Math.max(0, Math.min(n, palmMaxWorkers(cellOf(f)) - others));
  }
  if (f.type === 'logging' && hasRegrowth(f)) return Math.min(n, sustainableLoggers(f));
  return n;
}
// Où l'on habite : la capitale, un bourg, un hameau, un camp en service (habités)
const dwelling = c => c.pop > 0 && (isCapital(c) || townsAt(c).length > 0 || c.hamlet || state.projects.some(p => p.camp && p.camp.status === 'active' && p.x === c.x && p.y === c.y));
function housedNear(c) {
  const r = SPACE.neighborRadius;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const n = cellAt(c.x + dx, c.y + dy); if (n && dwelling(n)) return true; }
  return false;
}
// Cases où vivent des indépendants : capitale, bourgs, hameaux ; une place par hectare libre
const settlementCells = () => state.cells.filter(c => isLandCell(c) && (isCapital(c) || townsAt(c).length || c.hamlet));
// Chaque semaine : la forêt recule (sans sylviculture), le poisson se reconstitue
function landWeek() {
  for (const c of state.cells) {
    if (!c.fish) continue;
    const F = fishOf(c), g = fishGrowth() / WEEKS_PER_MONTH;
    F.hist = [F.wk || 0, ...(F.hist || [])].slice(0, 4); F.wk = 0; // prises des 4 dernières semaines
    F.catchMonth = F.hist.reduce((t, x) => t + x, 0) / F.hist.length * WEEKS_PER_MONTH;
    F.stock = Math.max(0, Math.min(F.K, F.stock + g * F.stock * (1 - F.stock / F.K) + (F.stock < 1 ? g * F.K * 0.01 : 0)));
  }
  // Indépendants chassés : quand un bourg, une ferme ou un chantier prend leurs hectares
  const slots = independentSlots(), before = state.indepLast || 0;
  if (before > slots + 0.5) addLog(`${fmt(before - slots)} indépendants chassés de leurs terres : un bourg, une ferme ou un chantier a pris les hectares qu’ils cultivaient.`);
}

// ================= Où vivent les gens (Spin V3, lot 1) =================
// Les postes se pourvoient dans tout le pays, mais chacun va vivre près de son travail : les ouvriers d'un site sur la case
// habitable la plus proche (la sienne, ou une des 8 voisines), les indépendants sur les terres libres des cases habitées
// (les plus peuplées d'abord, pour bouger le moins possible), avec leur famille ; les autres restent où ils sont. Chaque
// semaine, une part de l'écart se comble (RESIDENCE) : la population suit l'activité, et avec elle le logement, les marchés.
const canDwell = c => isCapital(c) || townsAt(c).length > 0 || !!c.hamlet || state.projects.some(p => p.camp && p.camp.status === 'active' && p.x === c.x && p.y === c.y);
// Un site se pourvoit s'il y a, sur sa case ou une voisine, un lieu où ses ouvriers peuvent vivre (même encore vide)
function livableNear(c) {
  const r = SPACE.neighborRadius;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const n = cellAt(c.x + dx, c.y + dy); if (n && canDwell(n)) return true; }
  return false;
}
// Où logent les ouvriers d'un site : sa case si l'on peut y vivre, sinon la voisine habitable qui a le plus de lots libres
function homeOfJob(c) {
  if (canDwell(c)) return c;
  const r = SPACE.neighborRadius, xs = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const n = cellAt(c.x + dx, c.y + dy); if (n && (dx || dy) && canDwell(n)) xs.push(n); }
  return xs.sort((a, b) => (lotsAt(b) - placesAt(b)) - (lotsAt(a) - placesAt(a)) || (b.pop - a.pop))[0] || null;
}
// Où chacun devrait vivre : la cible de chaque case (habitants), et ce qui la fait (ouvriers des sites, indépendants)
function residenceTargets() {
  const pop = totalPopulation(), actives = Object.values(state.groups).reduce((t, g) => t + groupActives(g), 0);
  const hh = actives > 0 ? pop / actives : 1, assigned = {}, why = {};
  const add = (c, n, k) => { if (!c || !(n > 0)) return; const i = idx(c.x, c.y); assigned[i] = (assigned[i] || 0) + n * hh; const w = why[i] = why[i] || { sites: 0, indep: 0 }; w[k] += n; };
  for (const f of state.facilities) { if (f.ruin) continue; const n = Object.values(f.workers || {}).reduce((t, v) => t + v, 0); if (n > 0) add(homeOfJob(cellOf(f)), n, 'sites'); }
  let indep = state.indepLast || 0;
  for (const c of settlementCells().sort((a, b) => b.pop - a.pop)) { if (indep < 1) break; const k = Math.min(indep, Math.floor(freeHa(c) / indepHa())); add(c, k, 'indep'); indep -= k; }
  const A = Object.values(assigned).reduce((t, v) => t + v, 0), rest = Math.max(0, pop - A);
  // Les autres (administration, commerce, chantiers, chômeurs) restent où ils sont, au-delà de ce que leur case loge déjà
  const stay = {}, target = { ...assigned };
  let S = 0;
  state.cells.forEach((c, i) => { if (c.pop > 0) { const u = Math.max(0, c.pop - (assigned[i] || 0)); if (u > 0) { stay[i] = u; S += u; } } });
  if (S > 0) for (const i in stay) target[i] = (target[i] || 0) + rest * stay[i] / S;
  else if (rest > 0) { const i = idx(homeCell().x, homeCell().y); target[i] = (target[i] || 0) + rest; }
  return { target, why, hh };
}
// Chaque semaine : une part de l'écart se comble, des cases qui ont trop d'habitants vers celles qui en manquent
function residenceWeek() {
  const m = gameDate().getUTCMonth();
  if (state.movesM !== undefined && state.movesM !== m) {
    const L = state.movesMonth || {}, ins = Object.entries(L).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]), n = ins.reduce((t, [, v]) => t + v, 0);
    if (n >= 1) addLog(`Ce mois-ci, ${fmtP(n)} habitants ont déménagé pour vivre près de leur travail : ${ins.slice(0, 3).map(([i, v]) => `+${fmtP(v)} en ${cellName(state.cells[i])}`).join(', ')}.`);
    state.movesLast = L; state.movesMonth = {};
  }
  state.movesM = m;
  const { target } = residenceTargets(), recv = [], send = [];
  state.cells.forEach((c, i) => { const gap = (target[i] || 0) - (c.pop || 0); if (gap >= 1) recv.push([c, gap, i]); else if (gap <= -1) send.push([c, -gap, i]); });
  if (!recv.length || !send.length) return;
  send.sort((a, b) => b[1] - a[1]); recv.sort((a, b) => b[1] - a[1]);
  const L = state.movesMonth = state.movesMonth || {};
  for (const r of recv) {
    let want = Math.min(Math.floor(r[1]), Math.ceil(r[1] * RESIDENCE.moveShare));
    for (const s of send) {
      if (want <= 0) break;
      const k = Math.min(want, Math.floor(s[1]), Math.floor(s[0].pop));
      if (k <= 0) continue;
      s[0].pop -= k; s[1] -= k; r[0].pop += k; want -= k;
      L[r[2]] = (L[r[2]] || 0) + k; L[s[2]] = (L[s[2]] || 0) - k;
    }
  }
}

// ================= Recommandations des ministres =================
// Les alertes disent ce qui casse ; les recommandations, ce qu'un ministre propose de lui-même. Chaque ministère
// (avec ses portefeuilles) écrit un rapport à son rythme, qui dépend de la compétence de son ministre (RECOMMENDATIONS)
// et de sa charge ; un rapport porte la recommandation la plus importante du moment, qu'il n'a pas faite depuis 3 mois.
const recAuthor = desk => { const P = state.people || { ministers: {} }; return desk === 'governor' ? P.governor : P.ministers[desk]; };
function recCadence(desk) {
  const L = recAuthor(desk), base = L ? RECOMMENDATIONS.periodDays[L.competence] || 0 : 0;
  const eff = 1; // la charge du ministère ne ralentit pas ses rapports : la compétence seule fixe le rythme
  return { author: L, base, eff, days: base ? Math.round(base / eff) : 0 };
}
const recDesks = () => [...new Set(BUREAUS.filter(b => b.group === 'Ministères').map(b => deskOf(b.id)))];
// Bilan d'un bien par mois (moyenne des dernières semaines) : production, consommation, importations
function goodMonth(g) {
  const h = state.goodsHist || [], m = h.length ? WEEKS_PER_MONTH / h.length : 0;
  const s = k => h.reduce((t, w) => t + ((w[g] || {})[k] || 0), 0) * m;
  return { prod: s('prod') + s('indep'), use: s('inputs') + s('state') + s('private') + s('households') + s('housing'), imp: s('importState') + s('importPrivate'), exp: s('export') };
}
// Ce que chaque portefeuille peut recommander aujourd'hui : { key, prio (0-100), title, text, go }
const REC_GEN = {
  // Économie et Agriculture : remplacer une importation par un site du pays
  substitution: m => {
    const out = [];
    for (const t in FACILITIES) {
      const tpl = facilityTemplate(t), g = FACILITIES[t].output;
      if (!tpl || PROJECTS[tpl].ministry !== m || !g || !GOODS[g]) continue;
      const cd = constructionDemand(g);
      if (cd) { // matériaux de construction : la demande projetée face aux capacités, pas les importations des dernières semaines
        if (!(cd.cover < CONSTRUCTION_DEMAND.coverLow)) continue;
        const short = (cd.total - cd.cap) / 12, val = short * marketPrice(g);
        if (val < RECOMMENDATIONS.importValueMonth) continue;
        const per = siteOutputMonth(FACILITIES[t]), n = per > 0 ? Math.min(5, Math.ceil(short / per)) : 0;
        out.push({ key: 'subst:' + g, prio: Math.min(90, 40 + val / 100), title: `Produire plus ${ofGood(g)} pour la construction`,
          text: `La demande projetée ${ofGood(g)} pour l’année qui vient est de ${cargo(g, cd.total)} ; les sites du pays, à leur effectif maximal, en produiraient ${cargo(g, cd.cap)} (couverture ${coverPct(cd.cover)}) : il manque environ ${cargo(g, short)} par mois. `
            + (n ? `Un site « ${FACILITIES[t].name.toLowerCase()} » en produit environ ${cargo(g, per)} par mois à son effectif de départ : ${n === 1 ? 'un site couvrirait' : `${fmtP(n)} sites couvriraient`} l’écart.` : '')
            + (FACILITIES[t].inputs || FACILITIES[t].input ? ' Il lui faudra ses intrants.' : ''),
          go: goTo('construction') });
        continue;
      }
      const b = goodMonth(g), ex = exportDemandMonth(g), val = b.imp * (GOODS[g].importPrice || 0) + ex.v;
      if (val < RECOMMENDATIONS.importValueMonth) continue;
      const per = siteOutputMonth(FACILITIES[t]), n = per > 0 ? Math.min(5, Math.ceil((b.imp + ex.q) / per)) : 0;
      out.push({ key: 'subst:' + g, prio: Math.min(90, 40 + val / 100), title: b.imp > ex.q ? `Produire ${ofGood(g).replace(/^de |^d’/, '')} dans le pays` : `Produire plus ${ofGood(g)} pour l’export`,
        text: `Le pays consomme ${cargo(g, b.use)} par mois, en produit ${cargo(g, b.prod)}${b.imp > 1e-6 ? ` et en importe ${cargo(g, b.imp)} (environ ${fmt(b.imp * (GOODS[g].importPrice || 0))} par mois qui partent à l’étranger)` : ''}${ex.q > 1e-6 ? `${b.imp > 1e-6 ? ' ; ' : ', et '}les acheteurs étrangers en attendent ${cargo(g, ex.q)} de plus par mois (contrats non livrés, accords non remplis, environ ${fmt(ex.v)})` : ''}. `
          + (n ? `Un site « ${FACILITIES[t].name.toLowerCase()} » en produit environ ${cargo(g, per)} par mois : ${n === 1 ? 'un site couvrirait' : `${fmtP(n)} sites couvriraient`} l’écart.` : '')
          + (FACILITIES[t].inputs || FACILITIES[t].input ? ' Il lui faudra ses intrants.' : ''),
        go: goTo('construction') });
    }
    return out;
  },
  economy: () => {
    const out = [];
    // Emploi : chômage élevé, postes vacants (le remède passe souvent par l'Intérieur : canaux d'immigration)
    { const u = unemploymentRate(), v = vacancies();
    if (u > RECOMMENDATIONS.unemployment) out.push({ key: 'unemp', prio: 60, title: 'Chômage élevé',
      text: `${fmt(u * 100)} % des actifs sont sans emploi. De nouveaux sites ou des chantiers les occuperaient ; fermer un canal d’immigration (Intérieur) ralentirait les arrivées.`, go: goTo('economy', 'Emploi', 'Vue d’ensemble') });
    if (v.total >= 5 && u < 0.03) out.push({ key: 'vacant', prio: 55, title: 'Postes vacants',
      text: `${fmtP(v.total)} postes vacants (administration ${fmtP(v.admin)}, sites ${fmtP(v.sites)}, corps ${fmtP(v.corps)}) et presque pas de chômeurs. Ouvrir ou élargir un canal d’immigration (Intérieur).`, go: goTo('economy', 'Emploi', 'Vue d’ensemble') });
    }
    for (const x of state.firms || []) if (!x.closed && (x.lossMonths || 0) >= 2) out.push({ key: 'firmloss:' + x.id, prio: 35, title: `${x.name} perd de l’argent`,
      text: `${x.name} est en perte depuis ${fmt(x.lossMonths)} mois. Une baisse de la douane sur ses intrants, ou une commande de l’État, l’aiderait à tenir ; sinon, faillite à ${fmt(PRIVATE.bankruptMonths)} mois.`, go: goTo('economy', 'Secteur privé') });
    return out;
  },
  industry: () => REC_GEN.substitution('industry'),
  mines: () => {
    const out = REC_GEN.substitution('mines');
    // Prospection : rien de lancé, des indices forts sans étude, des gisements confirmés sans site
    const recon = state.cells.filter(c => c.reconned).length, mines = { limestone: 'quarry', clay: 'clayPit', iron: 'ironMine' };
    if (!recon && !liveCampaigns().length && state.week >= 26) out.push({ key: 'prospect', prio: 40, title: 'Lancer une campagne de reconnaissance',
      text: `Aucune reconnaissance n’a été menée : on ignore ce que contient le sous-sol (fer dans la chaîne de montagnes, argile, calcaire).${prospectState().teams ? '' : ` Il faut d’abord une équipe permanente de prospection (${fmt(teamWageMonth())} par mois).`} Une équipe reconnaît une zone de 3 × 3 cases en un mois environ.`, go: goTo('mines', 'Prospection', prospectState().teams ? 'Campagnes' : 'Prospection') });
    for (const c of state.cells) {
      const strong = Object.keys(c.hints || {}).find(k => c.hints[k] === 'strong');
      if (strong && !c.studied && !c.found && !studyOf(c)) out.push({ key: 'study:' + c.x + ':' + c.y, prio: 50, title: `Étudier l’indice fort en ${cellName(c)}`,
        text: `La reconnaissance a relevé un indice fort de ${DEPOSITS[strong].toLowerCase()} en ${cellName(c)}. Une étude détaillée confirmerait le gisement et sa taille.`, go: goTo('mines', 'Prospection', 'Cases à étudier') });
      if (c.found && mines[c.found] && !state.facilities.some(f => f.x === c.x && f.y === c.y && f.type === mines[c.found] && !f.ruin)) out.push({ key: 'deposit:' + c.x + ':' + c.y, prio: 55, title: `Exploiter le gisement de ${cellName(c)}`,
        text: `Gisement de ${DEPOSITS[c.found].toLowerCase()} confirmé en ${cellName(c)} (${DEPOSIT_SIZES[c.foundSize || 'medium'].name}), sans site pour l’exploiter.`, go: goTo('construction') });
    }
    return out;
  },
  agriculture: () => {
    const out = REC_GEN.substitution('agriculture'), hh = state.hh;
    if (hh && hh.coverage < 0.98) out.push({ key: 'food', prio: hh.coverage < 0.9 ? 85 : 65, title: 'Nourrir le pays',
      text: `La couverture alimentaire est à ${fmt(hh.coverage * 100)} %. Une ferme vivrière ou une pêcherie de plus, près des bourgs, l’améliorerait plus sûrement que les importations.`, go: goTo('construction') });
    return out;
  },
  commerce: () => {
    const out = [];
    for (const g of Object.keys(GOODS)) {
      if (GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
      const b = goodMonth(g), surplus = b.prod - b.use - b.exp;
      if (surplus * (GOODS[g].importPrice || 0) > RECOMMENDATIONS.importValueMonth && !activeAgreements().some(a => (a.lines || []).some(l => l.good === g)))
        out.push({ key: 'export:' + g, prio: 45, title: `Vendre ${ofGood(g).replace(/^de |^d’/, '')} à l’étranger`,
          text: `Le pays produit ${cargo(g, surplus)} par mois de plus qu’il n’en consomme, sans acheteur à l’étranger. Une mission (accord commercial ou vente) écoulerait ce surplus.`, go: goTo('foreign', 'Missions') });
    }
    { const d = portDepot(), fill = stockTons(d) / (capacityOf(d) || 1);
      if (fill > 0.6) out.push({ key: 'portfill', prio: 55 + fill * 35, title: 'Le port de débarquement se remplit',
        text: `Les docks de ${d.name} sont pleins à ${fmt(fill * 100)} % (${fmt(stockTons(d))} t sur ${fmt(capacityOf(d))}). Plein, le port laisse les navires au mouillage. Agrandir les docks (+${fmt(WAREHOUSE.capacityT)} t, Transports › Entrepôts), un entrepôt voisin en distribution, des charrettes pour vider les docks vers l’intérieur, ou moins de réserves au port.`, go: goTo('transport', 'Entrepôts') }); }
    { const H = state.cpiHist || [];
      if (H.length >= 4) { const now = H[H.length - 1].v, before = H[H.length - 4].v, up = before ? now / before - 1 : 0;
        if (up > 0.03) out.push({ key: 'cpi', prio: 55, title: 'Les prix montent',
          text: `L’indice des prix a pris ${fmtSigned(up * 100)} % en trois mois. Ce qui renchérit le plus le panier (vivres, bois de chauffe, biens importés) gagnerait à être produit dans le pays, ou importé à moindre douane.`, go: goTo('commerce', 'Marché intérieur', 'Indice des prix') }); } }
    for (const a of marketAlerts()) out.push({ key: a.key, prio: 45, title: 'Places de marché', text: a.text, go: a.go });
    for (const c of state.contracts) if (c.reason) out.push({ key: 'contract:' + c.id, prio: 60, title: `Contrat avec ${MARKETS[c.partner].name} : quelque chose coince`,
      text: `Le contrat de ${GOODS[c.good].name.toLowerCase()} avec ${MARKETS[c.partner].name} bloque : ${c.reason}. Une livraison manquée coûte une pénalité et dégrade la relation.`, go: goTo('commerce', 'Contrats') });
    // Sur-demande des matériaux de construction : une commande spéciale fait un stock d'avance
    if (hqBuilt('commerce')) for (const g of CONSTRUCTION_DEMAND.goods) {
      const q = specialOrderQty(g), d = constructionDemand(g);
      if (!q || q * importParity(g) < RECOMMENDATIONS.importValueMonth) continue;
      out.push({ key: 'csd:' + g, prio: 55, title: `Commande spéciale ${ofGood(g)}`,
        text: `La construction demandera ${cargo(g, d.total)} sur l’année qui vient ; les sites du pays, à leur effectif maximal, n’en produiraient que ${cargo(g, d.cap)} (couverture ${coverPct(d.cover)}). Une commande spéciale de ${cargo(g, q)} (trois mois du manque, moins le stock du pays et ce qui est en mer ; environ ${fmt(q * importParity(g))}) ferait un stock d’avance au lieu d’attendre les navires chantier par chantier.`,
        go: specialOrderGo(g, q) });
    }
    const L = (state.licenses || []).filter(l => l.status === 'pending');
    if (L.length) out.push({ key: 'licenses', prio: 50, title: 'Licences d’importation en attente',
      text: `${fmt(L.length)} demande${L.length > 1 ? 's' : ''} de licence attend${L.length > 1 ? 'ent' : ''} : ${L.slice(0, 3).map(l => `${l.name} (${GOODS[l.good].name.toLowerCase()})`).join(', ')}. Sans licence, ces entreprises s’arrêtent faute d’intrants.`, go: goTo('commerce', 'Licences d’importation') });
    return out;
  },
  transport: () => {
    const out = [];
    for (const d of warehouses()) {
      const fill = stockTons(d) / (capacityOf(d) || 1);
      if (fill > RECOMMENDATIONS.warehouseFill) out.push({ key: 'wh:' + d.id, prio: 50 + fill * 30, title: `Agrandir l’entrepôt ${d.name}`,
        text: `L’entrepôt ${d.name} est plein à ${fmt(fill * 100)} % (${fmt(stockTons(d))} t sur ${fmt(capacityOf(d))}). Plein, il refuse la production et les déchargements : un agrandissement, ou un nouvel entrepôt près des sites, donnerait de l’air.`, go: goTo('transport', 'Entrepôts') });
    }
    for (const P of allPorts()) if ((P.satWeeks || 0) >= 2) out.push({ key: 'port:' + P.depotId, prio: 60, title: `Quai saturé à ${depotById(P.depotId).name}`,
      text: `Le quai tourne à ${fmt((P.quayUse || 0) * 100)} % depuis ${fmt(P.satWeeks)} semaines : les navires attendent au mouillage. Un port plus grand, ou un second quai, s’impose.`, go: goTo('transport', 'Ports et navires') });
    const blocked = state.transports.filter(o => o.blocked && !o.project).length;
    if (blocked) out.push({ key: 'carts', prio: 45, title: 'Charrettes : des trajets bloqués',
      text: `${fmt(blocked)} trajet${blocked > 1 ? 's' : ''} attend${blocked > 1 ? 'ent' : ''} faute de charrettes ou de route. Plus de charrettes à l’entrepôt de départ, ou une piste, débloqueraient les flux.`, go: goTo('transport', 'Transport') });
    return out;
  },
  works: () => {
    const out = [], queued = worksOrder().filter(p => p.status === 'queued'), sl = worksSlots();
    if (queued.length && sl.why) out.push({ key: 'queue', prio: 55 + Math.min(20, queued.length * 4), title: 'Des chantiers attendent',
      text: `${fmt(queued.length)} chantier${queued.length > 1 ? 's' : ''} en file (${sl.why}). Plus de techniciens, de budget ou d’ouvriers au corps feraient avancer la file.`, go: goProjects() });
    for (const p of state.projects.filter(x => publicWork(x) && x.status === 'active' && x.type !== 'road')) {
      const W = warehouses(), days = W.length ? Math.min(...W.map(w => cartDays(w, p))) : Infinity;
      if (days > 2) out.push({ key: 'far:' + p.id, prio: 50, title: `Un entrepôt tampon près de « ${p.name} »`,
        text: `Le chantier « ${p.name} » est à ${days === Infinity ? 'plus de deux' : fmt(days)} jours de charrette de l’entrepôt le plus proche : chaque livraison immobilise des charrettes. Un entrepôt intermédiaire sur le trajet servirait ce chantier et les suivants.`, go: goTo('construction') });
    }
    const active = state.projects.some(p => publicWork(p) && p.status === 'active');
    const staff = Object.values(state.corpsStaff || {}).reduce((t, n) => t + n, 0);
    if (!active && !queued.length && staff > 0) out.push({ key: 'idlecorps', prio: 40, title: 'Corps des ouvriers sans chantier',
      text: `${fmtP(staff)} ouvriers du corps sont payés sans chantier. Les renvoyer dans la réserve, ou commander un chantier utile.`, go: goTo('works', 'Corps des ouvriers') });
    return out;
  },
  finance: () => {
    const out = [], aut = autonomyMonths(), bal = currentBalance(), spend = monthlyExpenses();
    if (aut < RECOMMENDATIONS.autonomyMonths) out.push({ key: 'autonomy', prio: 80, title: 'Trésorerie : moins de six mois d’autonomie',
      text: `Au rythme actuel, la trésorerie tient ${autonomyText(aut)}. Relever la douane (${fmt(customsRate() * 100)} %), ralentir les chantiers ou différer un siège ; ce qui rapporte (exploitations, port) passe d’abord.`, go: goTo('finance', 'Trésor') });
    if (bal < 0) out.push({ key: 'balance', prio: 60, title: 'Solde courant négatif',
      text: `Le solde courant est de ${fmtSigned(bal)} par mois : les recettes propres ne couvrent pas le fonctionnement. Élargir la couverture administrative (impôt) et l’activité taxable avant de grossir les ministères.`, go: goTo('finance', 'Budget') });
    { const under = Object.keys(MINISTRY_OPEX).filter(id => ministryActive(id) && opexNeed(id) > 0 && funded(id) < 0.9), over = Object.keys(MINISTRY_OPEX).filter(id => budgetShare(id) > 1.05);
      if (under.length) out.push({ key: 'under:' + under.join(','), prio: 55, title: 'Des ministères manquent de moyens',
        text: `${under.map(id => `${bureauName(id)} (${fmt(funded(id) * 100)} %)`).join(', ')} : sous-financés, ils tournent au ralenti. ${over.length ? `À l’inverse, ${over.map(bureauName).join(', ')} reçoivent plus que leur besoin.` : 'Relever leur budget, ou accepter la lenteur.'}`, go: goTo('finance', 'Budget') });
      else if (over.length) out.push({ key: 'over:' + over.join(','), prio: 35, title: 'Des budgets au-delà du besoin',
        text: `${over.map(bureauName).join(', ')} reçoivent plus que leur besoin de fonctionnement : l’excédent ne sert à rien.`, go: goTo('finance', 'Budget') }); }
    { const h = state.history.slice(-13), gOut = h.reduce((t, r) => t + (r.goldOut || 0), 0), gIn = h.reduce((t, r) => t + (r.goldIn || 0), 0);
      if (h.length >= 8 && gOut > gIn * 1.3 && gOut - gIn > 2000) out.push({ key: 'bop', prio: 50, title: 'L’or sort du pays',
        text: `Sur trois mois, ${fmt(gOut)} sont sortis du pays pour ${fmt(gIn)} entrés (${fmtSigned(gIn - gOut)}). Les importations pèsent : produire sur place ce qui s’importe le plus, ou vendre à l’étranger.`, go: goTo('finance', 'Or et balance des paiements') }); }
    { const y = gdpYear(), d = publicDebt();
      if (y > 0 && d / y > 0.4) out.push({ key: 'debt', prio: 55, title: 'La dette pèse',
        text: `La dette publique atteint ${fmt(d)}, soit ${fmt(d / y * 100)} % du PIB. Chaque emprunt de plus alourdit les intérêts : différer les chantiers qui ne rapportent rien.`, go: goTo('finance', 'Dette') }); }
    if (spend > 0 && state.treasury > spend * RECOMMENDATIONS.idleTreasuryMonths) out.push({ key: 'idle', prio: 30, title: 'De l’argent qui dort',
      text: `La trésorerie (${fmt(state.treasury)}) couvre plus de ${fmt(RECOMMENDATIONS.idleTreasuryMonths)} mois de dépenses : elle pourrait financer des sites productifs ou des routes.`, go: goTo('construction') });
    return out;
  },
  interior: () => {
    const out = [];
    for (const a of housingAlerts()) out.push({ key: a.key, prio: 65, title: 'Logements pleins', text: a.text, go: a.go });
    const bare = state.cells.filter(c => c.pop >= 50 && (c.coverage || 0) < 0.5).sort((a, b) => b.pop - a.pop);
    if (bare.length) out.push({ key: 'cover:' + bare[0].x + ':' + bare[0].y, prio: 50, title: `Administrer ${cellName(bare[0])}`,
      text: `${fmtP(bare[0].pop)} habitants vivent en ${cellName(bare[0])} hors de la présence de l’État (couverture ${fmt((bare[0].coverage || 0) * 100)} %) : ils ne paient pas l’impôt. Un poste de police y porterait l’administration.${bare.length > 1 ? ` ${fmt(bare.length - 1)} autre${bare.length > 2 ? 's' : ''} case${bare.length > 2 ? 's' : ''} dans ce cas.` : ''}`, go: goTo('construction') });
    return out;
  },
  health: () => {
    const out = [];
    if (!state.offices.some(o => o.type === 'dispensary') && (state.projects.some(p => p.camp && p.status === 'active') || state.towns.length))
      out.push({ key: 'dispensary', prio: 50, title: 'Bâtir un dispensaire', text: 'Camps et hameaux vivent sans soins : une fièvre y coûte six semaines de travail et des morts. Un dispensaire réduit le risque de 70 %.', go: goTo('construction') });
    if (state.hh && state.hh.coverage < HEALTH.famineBelow) out.push({ key: 'famine', prio: 90, title: 'Famine', text: `Couverture alimentaire à ${fmt(state.hh.coverage * 100)} % : productivité en baisse et morts. Importer des vivres sans attendre, puis bâtir des fermes.`, go: goTo('commerce', 'Importations') });
    return out;
  },
  foreign: () => {
    const out = [];
    for (const k in state.relations) if (state.relations[k] < 40) out.push({ key: 'rel:' + k, prio: 40, title: `Relation dégradée avec ${MARKETS[k].name}`,
      text: `La relation avec ${MARKETS[k].name} est à ${fmt(state.relations[k])} : ses offres se resserrent. Tenir les livraisons promises et y envoyer une mission la rétablirait.`, go: goTo('foreign', 'Relations par pays') });
    const free = hqBuilt('foreign') ? freeDiplomats() : (state.missions.length ? 0 : 1);
    const unknown = Object.keys(MARKETS).filter(k => !(state.marketFiles || {})[k] && !state.missions.some(m => m.country === k));
    if (free > 0) out.push({ key: 'free', prio: 40, title: free > 1 ? `${fmt(free)} envoyés sont libres` : 'Un envoyé est libre',
      text: `${free > 1 ? 'Des envoyés attendent' : 'Un envoyé attend'} à la capitale sans mission. ${unknown.length ? `On ne sait presque rien de ${unknown.slice(0, 3).map(k => MARKETS[k].name).join(', ')} : une étude de marché dirait ce qu’ils achètent et vendent.` : 'Une mission de prospection rapporterait des offres.'}`, go: goTo('foreign', 'Missions') });
    return out;
  },
  research: () => {
    if (!ministryActive('research')) return [];
    const R = R_(), k = Object.keys(TECHS).find(x => techAvailable(x) && !R.programs.some(p => p.tech === x) && state.facilities.some(f => f.type === TECHS[x].type && !f.ruin));
    return k ? [{ key: 'tech:' + k, prio: 35, title: `Programme : ${TECHS[k].name}`, text: `« ${TECHS[k].name} » est disponible pour des sites qui tournent déjà (${FACILITIES[TECHS[k].type].name.toLowerCase()}) : ${techEffectText(TECHS[k].effect)}. Un programme l’avancerait plus vite que la seule pratique.`, go: goTo('research', 'Filières') }] : [];
  },
  holdings: () => {
    const out = [];
    for (const t in state.enterprises) {
      const e = state.enterprises[t], g = FACILITIES[t] && FACILITIES[t].output;
      if (!g) continue;
      const sites = state.facilities.filter(f => f.type === t && !f.firm && !f.ruin);
      const prod = sites.reduce((s, f) => s + siteOutputMonth(FACILITIES[t], f.wanted || FACILITIES[t].start), 0);
      const u = Math.max(0, (e.unsold || {})[g] || 0), b = goodMonth(g);
      // du stock qui s'accumule : réduire, ou trouver un débouché
      const cover = producerCover(e, g); // invendus en semaines de ventes (patch 2, lot 6)
      if (u > 0 && cover !== null && cover > STAFFING.coverHigh) out.push({ key: 'unsold:' + t, prio: 60, title: `${ENTERPRISES[t].name} : du stock s’accumule`,
        text: `${ENTERPRISES[t].name} gardent ${cargo(g, u)} invendus (${coverText(cover)} de ventes). ${sites.some(f => staffMode(f) === 'auto') ? 'L’ajustement automatique réduit leurs effectifs chaque mois ; ' : 'Leurs sites sont en effectif fixe : réduire l’effectif, ou '}chercher un débouché : accord commercial, vente à l’étranger.`, go: goTo('holdings') });
      // le pays importe encore ce que l'entreprise produit : un site peut grandir
      else if (sites.length && b.imp + exportDemandMonth(g).q > 0 && (cover === null || cover < STAFFING.coverLow)) {
        // le site qui peut grandir : un niveau d'abord, sinon une extension ; le plus de terre libre autour de lui
        const pick = sites.map(f => [f, nextGrowth(f)]).filter(([, gr]) => gr.kind)
          .sort((a, c) => (a[1].kind === 'level' ? 0 : 1) - (c[1].kind === 'level' ? 0 : 1) || freeHa(cellOf(c[0])) - freeHa(cellOf(a[0])))[0], ex = exportDemandMonth(g);
        if (pick && fxS('publicLevels', true) && fxS('entDoctrine') !== 'mixte') out.push({ key: 'grow:' + t, prio: 45, title: `${ENTERPRISES[t].name} : un site peut grandir`,
          text: `${ENTERPRISES[t].name} vendent ce qu’elles produisent${b.imp > 1e-6 ? ` et le pays importe encore ${cargo(g, b.imp)} par mois` : ''}${ex.q > 1e-6 ? `${b.imp > 1e-6 ? ' ;' : ', et'} l’étranger en attend ${cargo(g, ex.q)} de plus par mois` : ''}. ${growthCompareText(t, pick[0], pick[1])}`, go: goTo('holdings') });
      }
    }
    { const snd = state.snd || {}, slow = Object.entries(snd.stock || {}).filter(([g, q]) => GOODS[g] && !GOODS[g].well && q > 0 && weeklyUse(g) > 0 && q > weeklyUse(g) * 16)
        .map(([g, q]) => [g, q, q * (GOODS[g].importPrice || 0)]).sort((a, b) => b[2] - a[2]);
      if (slow.length && slow[0][2] > 1000) out.push({ key: 'sndstock', prio: 45, title: `${DISTRIBUTION.name} : des stocks qui dorment`,
        text: `${DISTRIBUTION.name} garde plus de quatre mois de consommation de ${slow.slice(0, 3).map(([g, q]) => `${GOODS[g].name.toLowerCase()} (${cargo(g, q)})`).join(', ')} : de l’argent immobilisé. Baisser les réserves des entrepôts pour ces biens.`, go: goTo('transport', 'Entrepôts') }); }
    for (const t in state.enterprises) if ((state.enterprises[t].advance || 0) > 0) out.push({ key: 'adv:' + t, prio: 45, title: `${ENTERPRISES[t].name} vivent d’avances`,
      text: `${ENTERPRISES[t].name} doivent ${fmt(state.enterprises[t].advance)} au Trésor : leurs ventes ne couvrent pas leurs charges. Réduire leurs effectifs, ou vérifier qu’un site n’est pas mal placé (transport trop cher).`, go: goTo('holdings') });
    return out;
  },
  defense: () => [], // portefeuille vide pour l'instant
};
function recommendationsWeek() {
  state.recs = state.recs || [];
  state.recNext = state.recNext || {};
  for (const desk of recDesks()) {
    const c = recCadence(desk);
    if (!c.days) { delete state.recNext[desk]; continue; }
    if (state.recNext[desk] === undefined) state.recNext[desk] = state.day + c.days;
    let guard = 3;
    while (state.day >= state.recNext[desk] && guard--) { issueRecommendation(desk, c); state.recNext[desk] += c.days; }
    if (state.recNext[desk] < state.day) state.recNext[desk] = state.day + c.days;
  }
}
function issueRecommendation(desk, c) {
  const recent = new Set(state.recs.concat((state.archive || {}).recs || []).filter(r => state.day - r.day < RECOMMENDATIONS.repeatDays).map(r => r.key));
  let best = null;
  for (const m of portfoliosOf(desk)) {
    if (!REC_GEN[m]) continue;
    let xs = [];
    try { xs = REC_GEN[m](); } catch (e) { console.warn('Recommandation', m, e); }
    for (const x of xs) if (!recent.has(x.key) && (!best || x.prio > best.prio)) best = { ...x, ministry: m };
  }
  if (!best) return;
  state.recs.unshift({ id: state.nextId++, day: state.day, desk, ministry: best.ministry, author: c.author.name, competence: c.author.competence,
    key: best.key, prio: Math.round(best.prio), title: best.title, text: best.text, go: best.go, status: 'new' });
  while (state.recs.length > RECOMMENDATIONS.keep) archive('recs', state.recs.pop(), 'ancienne');
  addLog(`Recommandation (${desk === 'governor' ? 'Gouverneur' : bureauName(desk)}) : ${best.title}.`);
}

// ================= Alertes du Gouverneur (v2 finale, lot 2) =================
// Un événement devient une alerte pendant quelques semaines ; les autres alertes suivent une condition vraie aujourd'hui.
// level : 0 urgent, 1 à surveiller, 2 information ; go : où agir ({ action, id, sec, sub })
function pushEvent(key, level, text, go) {
  state.events = [{ key, level, text, go, day: state.day }, ...(state.events || []).filter(e => e.key !== key)].slice(0, 60);
}
const goTo = (id, sec, sub) => ({ action: 'goto', id, sec, sub });
// La liste unique des chantiers (et la file des Travaux publics) : Chantiers › Projets
const goProjects = () => ({ action: 'goto', id: 'construction', page: 'Projets' });
// Archives : ce qui est terminé, achevé ou expiré quitte les listes « en cours »
function archive(kind, item, outcome) {
  state.archive = state.archive || {};
  const list = state.archive[kind] = state.archive[kind] || [];
  list.unshift({ ...JSON.parse(JSON.stringify(item)), archivedDay: state.day, outcome });
  if (list.length > 60) list.length = 60;
}
// Suivis hebdomadaires des alertes : quai saturé, solde courant négatif plusieurs mois
function alertsWeek() {
  // Échanges de la semaine (valeur des exportations et des importations) et usage des quais : 4 dernières semaines
  { const ex = state.ext || { in: {}, out: {} }, now = { exp: ex.in.exports || 0, imp: ex.out.imports || 0 }, prev = state.extPrev || now;
    state.tradeWeeks = [{ exp: now.exp - prev.exp, imp: now.imp - prev.imp }, ...(state.tradeWeeks || [])].slice(0, 4);
    state.extPrev = now;
    let used = 0, cap = 0;
    for (const P of allPorts()) { cap += quayCapacity(P) || 0; used += (P.lastUnloadedT || 0) + ((state.quayLoaded || {})[P.depotId] || 0); }
    state.quayWeeks = [{ used, cap }, ...(state.quayWeeks || [])].slice(0, 4); }
  // Historique des stocks de chaque entrepôt (tendance sur 4 semaines)
  for (const d of warehouses()) d.hist = [{ ...d.stock }, ...(d.hist || [])].slice(0, 5);
  for (const P of allPorts()) {
    const cap = quayCapacity(P) || 1, used = (P.lastUnloadedT || 0) + ((state.quayLoaded || {})[P.depotId] || 0);
    P.quayUse = used / cap;
    P.satWeeks = P.quayUse > ALERTS.quayFill ? (P.satWeeks || 0) + 1 : 0;
  }
  const m = gameDate().getUTCMonth();
  if (state.alertMonth !== m) {
    state.alertMonth = m;
    ledgerMonth();
    foreignMonth();
    state.negMonths = currentBalance() < 0 ? (state.negMonths || 0) + 1 : 0;
  }
}
// Consommation hebdomadaire d'un bien dans le pays (moyenne des 4 dernières semaines) : ateliers, État, ménages, logement, export
function weeklyUse(g) {
  const h = state.goodsHist || [];
  if (!h.length) return 0;
  return h.reduce((t, w) => { const x = w[g] || {}; return t + (x.inputs || 0) + (x.state || 0) + (x.households || 0) + (x.housing || 0) + (x.export || 0); }, 0) / h.length;
}
// Propriétaire du stock d'un bien : part des producteurs (exportable) et de la Société nationale (non exportable)
function stockOwners(g) {
  const prod = sellersOf(g).reduce((t, e) => t + Math.max(0, (e.unsold || {})[g] || 0), 0), snd = Math.max(0, (state.snd.stock || {})[g] || 0);
  const tot = prod + snd;
  return { prod, snd, prodShare: tot > 0 ? prod / tot : 0 };
}
// Besoin hebdomadaire d'un intrant pour un site (à l'effectif voulu)
function siteInputWeek(f, g) {
  const def = FACILITIES[f.type], per = inputsOf(def)[g] || 0;
  return per * siteOutputMonth(def, f.wanted || def.start) / WEEKS_PER_MONTH;
}
function computeAlerts() {
  const A = [], add = (key, level, text, go) => A.push({ key, level, text, go });
  const fin = goTo('finance'), works = goProjects();
  // Événements récents (prospection, recherche, friches…)
  for (const e of state.events || []) if (state.day - e.day <= ALERTS.eventWeeks * 7) add(e.key, e.level, e.text, e.go);
  // Entreprises publiques qui vivent d'avances (autocontrôle), et robinet annuel des entreprises publiques (Finances)
  for (const t in state.enterprises) {
    const adv = (state.enterprises[t].advHist || []).reduce((s, x) => s + x, 0);
    if (adv >= 1) add('drink:' + t, 1, `${ENTERPRISES[t].name} vivent d’avances : ${fmt(adv)} versés par le Trésor en ${fmt(SELF_CONTROL.weeks)} semaines. Leurs sites en effectif automatique réduisent chaque mois (jusqu’au plancher) ; les sites en effectif fixe ne bougent pas.`, goTo('holdings', 'Entreprises publiques'));
  }
  { const E = entCapState(), cap = E.cap || entCapAmount(), go = goTo('finance', 'Budget', ENT_CAP_PAGE);
    if (cap > 0 && E.spent >= cap) add('entcap', 0, `Robinet des entreprises publiques fermé (${fmt(E.spent)} versés sur ${fmt(cap)}) : plus d’avance jusqu’au 1er janvier ${E.year + 1} ; une entreprise en déficit réduit ses effectifs à ce que ses ventes paient.`, go);
    else if (cap > 0 && E.spent >= cap * ENT_CAP.warnShare) add('entcap', 1, `Robinet des entreprises publiques : ${fmt(E.spent / cap * 100)} % du plafond de l’année déjà versés (${fmt(E.spent)} sur ${fmt(cap)}).`, go); }
  // Recherche bloquée
  for (const p of (state.research && state.research.programs) || []) if (p.paused) add('rpause:' + p.tech, 1, `Recherche bloquée : « ${TECHS[p.tech].name} » (${p.paused}).`, goTo('research', 'Filières'));
  // Chaînes de production : pénurie imminente d'un intrant (sites et chantiers)
  for (const f of state.facilities) {
    if (f.ruin || !Object.keys(inputsOf(FACILITIES[f.type])).length) continue;
    for (const g of Object.keys(inputsOf(FACILITIES[f.type]))) {
      const need = siteInputWeek(f, g);
      if (need <= 1e-6) continue;
      const have = physicalStock(g), weeks = have / need;
      if (weeks < ALERTS.shortageWeeks) add(`short:${f.id}:${g}`, weeks < 0.5 ? 0 : 1, `Pénurie imminente : ${GOODS[g].name.toLowerCase()} pour ${facilityName(f)} (${fmt(weeks)} semaine${weeks >= 2 ? 's' : ''} de besoin en stock).`, goTo('transport', 'Entrepôts'));
    }
  }
  for (const p of state.projects) {
    if (p.status !== 'active' || p.type === 'road') continue;
    const weeks = Math.max(1, projectPlan(p).minWeeks || 1);
    for (const m in p.materials) {
      const left = p.materials[m] - (p.consumed[m] || 0);
      if (left <= 1e-6) continue;
      const pace = p.materials[m] / weeks, have = physicalStock(m);
      if (have < left && have < pace * ALERTS.shortageWeeks) add(`pshort:${p.id}:${m}`, 1, `Pénurie imminente : ${GOODS[m].name.toLowerCase()} pour le chantier « ${p.name} » (${fmt(have / pace)} semaine${have / pace >= 2 ? 's' : ''} de besoin en stock).`, { action: 'open-project', id: p.id });
    }
  }
  // Accumulation en entrepôt
  for (const d of warehouses()) {
    const fill = stockTons(d) / (capacityOf(d) || 1);
    if (fill > ALERTS.pileFill) add('pile:' + d.id, 1, `Entrepôt ${d.name} plein à ${fmt(fill * 100)} %.`, goTo('transport', 'Entrepôts'));
    for (const g in d.stock) {
      const q = d.stock[g] || 0;
      if (q < 1 || GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
      const use = weeklyUse(g);
      if (use > 0 && q > use * ALERTS.pileWeeks) add(`pileg:${d.id}:${g}`, 2, `Accumulation à ${d.name} : ${cargo(g, q)}, plus de ${fmt(ALERTS.pileWeeks)} semaines de consommation.`, goTo('transport', 'Entrepôts'));
    }
  }
  // Excédent invendu chez un producteur
  for (const t in state.enterprises) {
    const e = state.enterprises[t], g = FACILITIES[t] && FACILITIES[t].output;
    if (!g) continue;
    const prod = state.facilities.filter(f => f.type === t && !f.firm && !f.ruin).reduce((s, f) => s + siteOutputMonth(FACILITIES[t], f.wanted || FACILITIES[t].start), 0);
    const u = Math.max(0, (e.unsold || {})[g] || 0);
    if (prod > 0 && u > prod * ALERTS.unsoldMonths) add('unsold:' + t, 1, `Excédent invendu : ${ENTERPRISES[t].name} garde ${cargo(g, u)} (plus d’un mois de production).`, goTo('commerce', 'Marché intérieur'));
  }
  // Contrats : livraison du mois en retard
  const dom = gameDate().getUTCDate();
  if (dom >= ALERTS.lateFromDay) for (const c of state.contracts) {
    const req = requiredVolume(c);
    if (!req) continue;
    const due = req * dom / 30.44;
    if ((c.monthDelivered || 0) < due * ALERTS.lateShare) add('late:' + c.id, 0, `Livraison en retard pour ${MARKETS[c.partner].name} : ${cargo(c.good, c.monthDelivered || 0)} expédiés sur ${fmt(due)} exigés à ce jour${c.reason ? ` (${c.reason})` : ''}.`, goTo('commerce', 'Contrats'));
  }
  // Contrats en danger : ce qui reste à livrer ce mois dépasse les invendus des producteurs et leur production d'ici la fin du mois
  { const owe = {}, weeksLeft = Math.max(0, (30.44 - dom) / 7);
    for (const c of state.contracts) { const left = requiredVolume(c) - (c.monthDelivered || 0); if (left > 0.5) (owe[c.good] = owe[c.good] || []).push([c, left]); }
    for (const g in owe) {
      const left = owe[g].reduce((t, [, l]) => t + l, 0), can = stockOwners(g).prod + sndOldStock(g) + localOutput(g) * weeksLeft;
      if (can >= left) continue;
      for (const [c, l] of owe[g]) if (!A.some(a => a.key === 'late:' + c.id))
        add('risk:' + c.id, 1, `Contrat en danger : ${MARKETS[c.partner].name} attend encore ${cargo(g, l)} ce mois-ci ; le pays n’en aura que ${cargo(g, can)} (invendus des producteurs et production d’ici la fin du mois${owe[g].length > 1 ? ', pour tous les contrats de ce bien' : ''}). Pénalité si le volume manque.`, goTo('commerce', 'Contrats'));
    }
  }
  // Délégations venues pour un renouvellement : « À surveiller », puis « Urgent » le dernier mois avant le terme
  for (const o of state.offers.filter(x => x.renewal)) {
    const left = o.expiresDay - state.day, urgent = left <= RENEWAL.urgentMonths * 30.44;
    add('renew:' + o.id, urgent ? 0 : 1, `${urgent ? 'Sans réponse, l’engagement prend fin le ' + shortDate(o.expiresDay) + ' : ' : 'Délégation de ' + MARKETS[o.country].name + ' : '}${offerText(o)} ; répondre avant le ${shortDate(o.expiresDay)}${o.pending ? ' (contre-proposition en attente de réponse)' : ''}.`, goTo('foreign', 'Offres'));
  }
  for (const o of state.offers) if (o.expiresDay - state.day < ALERTS.offerWeeks * 7 && !o.pending && !o.renewal)
    add('offer:' + o.id, 1, `Offre de ${MARKETS[o.country].name} : expire le ${shortDate(o.expiresDay)} (${offerText(o)}).`, goTo('foreign', 'Offres'));
  for (const k in state.relations) if (state.relations[k] < ALERTS.relationBelow) add('rel:' + k, 1, `Relation avec ${MARKETS[k].name} à ${fmt(state.relations[k])} : ses offres se resserrent.`, goTo('foreign', 'Relations par pays'));
  // Port : quai saturé
  for (const P of allPorts()) if ((P.satWeeks || 0) >= ALERTS.quayWeeks) add('quay:' + P.depotId, 1, `Quai saturé à ${depotById(P.depotId).name} : ${fmt((P.quayUse || 0) * 100)} % de la capacité, ${fmt(P.satWeeks)} semaines de suite (déchargements et chargements).`, goTo('transport', 'Ports et navires'));
  // Chantiers
  const held = heldProjects();
  if (held.length) add('hold', 0, `${fmt(held.length)} chantier${held.length > 1 ? 's' : ''} suspendu${held.length > 1 ? 's' : ''} faute de fonds (${[...new Set(held.map(p => p.hold.cause))].join(', ')}) : ${held.map(p => p.name).join(', ')}.`, goTo('finance', 'Trésor', 'Défaut du Trésor'));
  for (const p of state.projects) {
    if (p.type !== 'road' && p.status === 'active' && !p.working && !p.hold && !p.private) add('block:' + p.id, 0, `Chantier bloqué : ${p.name} (${p.blockers.join(' ; ') || 'cause inconnue'}).`, { action: 'open-project', id: p.id });
    if (p.camp && p.camp.status === 'pending') add('camp:' + p.id, 1, `${p.name} : décider du sort du camp (démonter ou laisser).`, { action: 'open-project', id: p.id });
  }
  const queued = worksOrder().filter(p => p.status === 'queued'), sl = worksSlots();
  if (queued.length && sl.why) add('queue', 1, `${fmt(queued.length)} chantier${queued.length > 1 ? 's' : ''} en attente (${sl.why}).`, works);
  for (const o of state.transports) if (o.blocked && !o.project) add('tr:' + o.to, 1, `Transport vers ${depotById(o.to).name} bloqué : ${o.blocked}.`, goTo('transport', 'Transport'));
  for (const [g, e] of Object.entries(state.importBlocked || {})) add('imp:' + g, 1, `Importation ${ofGood(g)} bloquée (${e.toLowerCase().replace(/.$/, '')}).`, goTo('commerce', 'Importations'));
  // Économie
  for (const x of state.firms) if (!x.closed && (x.lossMonths || 0) >= ALERTS.lossMonths) add('loss:' + x.id, 1, `${x.name} : ${fmt(x.lossMonths)} mois de pertes d’affilée (faillite à ${fmt(PRIVATE.bankruptMonths)}).`, goTo('economy', 'Secteur privé'));
  for (const f of friches()) {
    const left = FRICHE.decayMonths - (state.day - f.ruin.since) / 30.44;
    if (left < ALERTS.fricheRuinMonths) add('ruin:' + f.id, 1, `Friche de ${f.ruin.firmName} en ${cellName(f)} : en ruine dans ${fmt(Math.max(0, left))} mois sans repreneur.`, goTo('holdings', 'Friches'));
  }
  // Pêche : bancs surpêchés (À surveiller) ou effondrés (Urgent)
  for (const c of state.cells) {
    if (!c.fish) continue;
    const st = fishStatus(c), F = c.fish;
    if (!st || st === 'healthy') continue;
    add('fish:' + c.x + ',' + c.y, st === 'collapsed' ? 0 : 1, `Banc de poisson de ${cellName(c)} ${FISHING.statusNames[st]} : ${fmt(F.stock)} t sur ${fmt(F.K)} (la pêche rend ${fmt(fishYield(c) * 100)} %), prise du mois ${fmt(F.catchMonth || 0)} t pour ${fmt(fishMsyMonth(c))} t soutenables.`, goTo('agriculture', 'Pêcheries', 'Bancs de poisson'));
  }
  // Finances
  const spend = monthlyExpenses();
  if (spend > 0 && state.treasury < spend * ALERTS.cashMonths) add('cash', 0, `Trésorerie : ${fmt(Math.max(0, state.treasury))}, moins de ${fmt(ALERTS.cashMonths)} mois de dépenses courantes (${fmt(spend)} par mois).`, fin);
  if ((state.negMonths || 0) >= ALERTS.negativeMonths) add('neg', 0, `Solde courant négatif ${fmt(state.negMonths)} mois de suite (${fmtSigned(currentBalance())} par mois).`, fin);
  for (const id in MINISTRY_OPEX) {
    if (!ministryShown(id) && !MINISTRY_HQ.hosts[id]) continue;
    if (loyaltyOf(id) < LOYALTY.warnBelow) add('loyal:' + id, 1, `Ministère ${bureauName(id)} : loyauté ${fmt(loyaltyOf(id))}, au bord de la rupture.`, goTo(id));
    if (opexNeed(id) && funded(id) < BUDGET.underfundedBelow) add('fund:' + id, 1, `Ministère ${bureauName(id)} sous-financé (${fmt(funded(id) * 100)} %).`, goTo('finance', 'Budget'));
  }
  { const n = visibleDossiers(null).length + (state.licenses || []).filter(l => l.status === 'pending').length;
    if (n) add('requests', 0, `${fmtP(n)} demande${n > 1 ? 's' : ''} des ministères attend${n > 1 ? 'ent' : ''} votre décision (dossiers, concessions, licences).`, { action: 'goto', id: 'governor', page: 'Demandes des ministères' }); }
  { const n = (state.recs || []).filter(r => r.status === 'new').length;
    if (n) add('recs', 2, `${fmtP(n)} recommandation${n > 1 ? 's' : ''} des ministres à lire.`, { action: 'goto', id: 'governor', page: 'Recommandations des ministres' }); }
  if (waitingDossiers().length) add('wdos', 2, `${fmt(waitingDossiers().length)} dossier(s) en attente de financement : ils reviendront quand la dépense sera payable.`, fin);
  if (!foundationDone('outpost') && mandateYear() >= 4) add('outpost', 1, `Commission : l’avant-poste nord doit être opérationnel avant le ${mandateDeadline(5)}.`, goTo('construction'));
  // Population
  const hs = state.hh;
  if (hs && hs.coverage < HEALTH.famineBelow) add('famine', 0, `Famine : couverture alimentaire à ${fmt(hs.coverage * 100)} % (seuil ${fmt(HEALTH.famineBelow * 100)} %).`, goTo('economy', 'Comptes de la nation', 'Alimentation'));
  for (const a of housingAlerts()) add(a.key, a.level, a.text, a.go);
  for (const a of marketAlerts()) add(a.key, a.level, a.text, a.go);
  // Prix et salaires : inflation sur un an, prix intérieurs qui baissent
  { const inf = inflationYear();
    if (inf !== null && inf > HOUSEHOLDS.inflationAlert) add('inflation', 1, `Inflation : l’indice des prix a pris ${fmtSigned(inf * 100)} % en un an (seuil ${fmt(HOUSEHOLDS.inflationAlert * 100)} %). Les salaires n’en suivent que la moitié, au plus +${fmt(HOUSEHOLDS.wageIndexCap * 100)} % par an.`, goTo('finance', 'Trésor'));
    for (const a of priceDropAlerts()) add(a.key, 2, a.text, goTo('commerce', 'Marché intérieur', 'Prix intérieurs')); }
  const mute = state.alertMute || {};
  return A.filter(a => !(mute[a.key] > state.day)).sort((a, b) => a.level - b.level);
}
// Logement : un bourg plein à 90 % (le détail par bourg vient avec le modèle de l'espace)
function housingAlerts() {
  const out = [];
  for (const c of state.cells) {
    if (!(isCapital(c) || townsAt(c).length)) continue;
    const lots = lotsAt(c);
    if (lots > 0 && c.pop >= lots * ALERTS.housingFull) out.push({ key: 'housing:' + c.x + ':' + c.y, level: 1, text: `Logements de ${isCapital(c) ? 'la capitale' : townsAt(c)[0].name} pleins à ${fmt(c.pop / lots * 100)} % (${fmtP(c.pop)} habitants pour ${fmt(lots)} lots) : il faut un nouveau bourg (${fmt(freeHa(c))} ha libres sur la case).`, go: goTo('construction') });
  }
  return out;
}
// Marchés et commerçants (lot 6)
function marketAlerts() {
  const out = [];
  for (const m of Object.values(state.markets || {})) {
    if (m.queue.length && placesUsed(m) >= placesTotal(m)) out.push({ key: 'mfull:' + m.key, level: 1, text: `${marketName(m)} plein : ${fmt(m.queue.length)} candidat${m.queue.length > 1 ? 's' : ''} en file d’attente (bâtir une extension de marché).`, go: goTo('construction') });
    if (!merchantsAt(m).length && (marketCell(m).pop || 0) > 0) out.push({ key: 'mnone:' + m.key, level: 1, text: `${marketName(m)} sans commerçant${placesTotal(m) ? '' : ' ni place aménagée'} : la Société nationale y tient un comptoir de dépannage (+${fmt((MARKET.rushRelief - 1) * 100)} %).`, go: goTo('commerce', 'Marché intérieur') });
  }
  return out;
}

// ================= Dossiers des ministères =================
// Chaque type : un ministère, un seuil réel (check), une proposition chiffrée, et ce que fait l'acceptation.
// Refuser coûte de la loyauté au ministère et du mécontentement aux groupes touchés (groups).
const DOSSIER_TYPES = {
  // Des postes restent vacants depuis un mois et aucun canal d'immigration n'est ouvert : l'Intérieur propose les colons de Bahari
  immigration: {
    ministry: 'interior',
    check() {
      if ((state.vacancyWeeks || 0) < 4 || state.channels.bahari.open) return null;
      const v = vacancies();
      return {
        title: 'Des postes restent vacants',
        text: `Depuis ${fmt(state.vacancyWeeks)} semaines, ${fmtP(v.total)} postes ne trouvent personne (administration ${fmtP(v.admin)}, exploitations ${fmtP(v.sites)}, corps ${fmtP(v.corps)}) : il manque surtout des actifs qualifiés.`,
        cost: 0, delay: `premier navire dans ${fmt(leadWeeks('bahari'))} semaines`,
        effect: 'Ouvrir le canal des colons de Bahari (onglet Réformes de l’Intérieur) : un navire de colons tous les trois mois, dont des Q et des D.',
        refusal: 'Les postes restent vacants ; chantiers et services tournent au ralenti.',
        groups: { founders: 5 },
      };
    },
    accept() { state.channels.bahari.open = true; return null; },
  },
  carts: {
    ministry: 'commerce',
    check() {
      if (state.snt) return null; // la société de transport achète elle-même ses charrettes
      const w = warehouses().find(x => (x.blockedWeeks || 0) >= 2);
      if (!w || state.ships.some(s => s.good === 'cart')) return null;
      const q = importQuote('cart', 5);
      return {
        title: `Charrettes saturées : ${w.name}`,
        text: `Depuis ${fmt(w.blockedWeeks)} semaines, des transports de ${w.name} attendent : ses ${fmt(cartsInService(w))} charrettes en service sont toutes occupées.`,
        cost: q.cost, delay: `arrivée le ${shortDate(q.arriveDay)}`,
        effect: `Acheter 5 charrettes à bœufs pour ${w.name} (et leurs charretiers : ${fmt(5 * TRANSPORT.driverWageMonth)} par mois).`,
        refusal: 'Les marchandises s’entassent ; chantiers et camps attendent.',
        groups: { founders: 5 }, data: { depotId: w.id },
      };
    },
    accept: d => placeImport('cart', 5, false, 'state', null, d.data.depotId),
  },
  tax: {
    ministry: 'finance',
    check() {
      const monthly = monthlyBalance();
      if (monthly >= 0 || state.treasury / -monthly > 6 || state.taxRate >= Math.min(taxMax(), 0.12)) return null;
      const gain = householdEstimate().taxable * WEEKS_PER_MONTH * 0.02 * adminShare() * efficiency('finance');
      return {
        title: 'Moins de six mois de trésorerie',
        text: `Au rythme actuel (${fmtSigned(monthly)} par mois), la trésorerie sera vide dans ${fmt(state.treasury / -monthly)} mois.`,
        cost: 0, delay: 'immédiat',
        effect: `Relever l’impôt sur les revenus de ${fmt(state.taxRate * 100)} % à ${fmt(state.taxRate * 100 + 2)} % (réglable aux Finances, Fiscalité) : environ +${fmt(gain)} par mois. Les colons s’en plaindront.`,
        refusal: 'Le déficit continue ; à trésorerie vide, les chantiers s’arrêtent ministère par ministère.',
        groups: {}, acceptGroups: { founders: 10 },
      };
    },
    accept() { state.taxRate = Math.min(taxMax(), state.taxRate + 0.02); return null; },
  },
  police: {
    ministry: 'interior',
    check() {
      const c = state.cells.find(x => x.hamlet && x.coverage <= 0.5 && !state.offices.some(o => o.x === x.x && o.y === x.y));
      if (!c) return null;
      return {
        title: `Hameau non administré en ${cellName(c)}`,
        text: `${fmtP(c.pop)} habitants vivent en ${cellName(c)}, hors de toute administration.`,
        cost: 500, delay: 'immédiat',
        effect: `Ouvrir un poste de police (${fmt(OFFICE_TYPES.police.opexMonth)} par mois) : couverture pleine dans un rayon de ${fmt(OFFICE_TYPES.police.fullKm)} km.`,
        refusal: 'Le hameau vit comme si l’État n’existait pas ; ses habitants s’en détournent.',
        groups: { founders: 10, migrants: 10 }, data: { x: c.x, y: c.y },
      };
    },
    accept(d) {
      state.pendingOther += 500;
      state.offices.push({ type: 'police', x: d.data.x, y: d.data.y });
      computeCoverage();
      return null;
    },
  },
};

// 8. Seuils : un dossier par type au plus, en attente ou reporté ; les dossiers devenus sans objet disparaissent
function checkThresholds() {
  for (const type in DOSSIER_TYPES) {
    const t = DOSSIER_TYPES[type];
    const open = state.dossiers.find(d => d.type === type);
    if (open) {
      if (open.until <= state.day && !t.check()) state.dossiers = state.dossiers.filter(d => d !== open);
      continue;
    }
    if ((state.cooldown[type] || 0) > state.day) continue;
    const made = t.check();
    if (!made) continue;
    if (made.cost && made.cost > spendableCapital()) continue; // pas de dossier qu'on ne pourrait pas payer
    state.dossiers.push({ id: state.nextId++, type, ministry: t.ministry, day: state.day, until: 0, ...made });
    addLog(`Dossier du ministère ${bureauName(t.ministry)} : ${made.title.toLowerCase()}.`);
  }
}

// Un dossier qu'on ne peut pas payer (trésorerie et crédit épuisés) attend, sans revenir à l'écran, jusqu'à ce qu'il le soit
const payable = d => !d.cost || d.cost <= spendableCapital();
const visibleDossiers = ministry => state.dossiers.filter(d => d.until <= state.day && payable(d) && (ministryActive(d.ministry) || ministryHost(d.ministry)) && (!ministry || d.ministry === ministry));
const waitingDossiers = () => state.dossiers.filter(d => d.until <= state.day && !payable(d));

function decideDossier(id, choice) {
  const d = state.dossiers.find(x => x.id === id);
  if (!d) return null;
  if (PLAN_EXCEPTIONS.includes(d.type) && choice !== 'postpone') return decidePlanException(d, choice === 'accept');
  if (d.type === 'agreementRenewal' && choice !== 'postpone') {
    const a = (state.agreements || []).find(x => x.id === d.data.agreementId);
    if (a && choice === 'accept') { a.endDay = Math.max(a.endDay, state.day) + Math.round(AGREEMENTS.years * 365.25); a.renewalAsked = false; addLog(`Accord avec ${MARKETS[a.country].name} renouvelé jusqu’au ${shortDate(a.endDay)}.`); }
    else if (a) { a.ended = true; addLog(`L’accord avec ${MARKETS[a.country].name} expirera le ${shortDate(a.endDay)}.`); }
    state.dossiers = state.dossiers.filter(x => x !== d);
    return null;
  }
  // Mission étrangère venue à Rasi : signer (ou emprunter), reporter, ou refuser (la relation baisse un peu)
  if (d.type === 'visit' && choice !== 'postpone') {
    if (choice === 'accept') { state.offers.push(d.data.offer); acceptOffer(d.data.offer.id); }
    else changeRelation(d.data.country, -3);
    state.dossiers = state.dossiers.filter(x => x !== d);
    addLog(`Mission de ${MARKETS[d.data.country].name} : proposition ${choice === 'accept' ? 'acceptée' : 'refusée'}.`);
    return null;
  }
  // Concession demandée par un investisseur privé : accorder (il bâtit), ou refuser (il attend un trimestre)
  if (d.type === 'concession' && choice !== 'postpone') {
    state.dossiers = state.dossiers.filter(x => x !== d);
    if (choice === 'accept') {
      const err = startPrivateSite(d.data.type, cellAt(d.data.x, d.data.y));
      if (err) { addLog(`Concession accordée, mais l’investisseur renonce : ${err}`); return `L’investisseur renonce : ${err}`; }
      addLog(`Concession accordée : ${d.title.replace(/^Demande de concession : /, '')}.`);
    } else {
      state.concessionRefused = state.concessionRefused || {};
      state.concessionRefused[d.data.type] = state.day + CONCESSION.refusedWaitWeeks * 7;
      addLog(`Concession refusée : ${d.title.replace(/^Demande de concession : /, '')}.`);
    }
    return null;
  }
  // Le camp d'un chantier fini : deux choix sans pénalité (garder ou démonter)
  if (d.type === 'camp' && choice !== 'postpone') {
    decideCamp(projectById(d.data.projectId), choice === 'accept');
    state.dossiers = state.dossiers.filter(x => x !== d);
    return null;
  }
  const t = DOSSIER_TYPES[d.type];
  if (choice === 'accept') {
    if (d.cost > spendableCapital()) { d.until = state.day + DOSSIER.postponeWeeks * 7; return NO_CAPITAL + ' Le dossier attendra.'; }
    const err = t.accept(d);
    if (err) return err;
    addDiscontent(d.acceptGroups);
    state.cooldown[d.type] = state.day + DOSSIER.cooldownAcceptWeeks * 7;
    addLog(`Dossier accepté : ${d.title.toLowerCase()}.`);
  } else if (choice === 'postpone') {
    d.until = state.day + DOSSIER.postponeWeeks * 7;
    if (!d.noPenalty) changeLoyalty(d.ministry, -LOYALTY.postpone);
    addLog(`Dossier reporté de ${fmt(DOSSIER.postponeWeeks)} semaines : ${d.title.toLowerCase()}.`);
    return null;
  } else {
    if (t.refuse) t.refuse(d);
    changeLoyalty(d.ministry, -LOYALTY.refuse);
    addDiscontent(d.groups);
    state.cooldown[d.type] = state.day + DOSSIER.cooldownRefuseWeeks * 7;
    addLog(`Dossier refusé : ${d.title.toLowerCase()}. Le ministère ${bureauName(d.ministry)} le prend mal.`);
  }
  state.dossiers = state.dossiers.filter(x => x !== d);
  return null;
}

// ================= Chantiers =================
const projectById = id => byId(state.projects, id);
const projectAt = c => state.projects.find(p => p.x === c.x && p.y === c.y && p.type !== 'road' && p.status !== 'draft' && p.status !== 'queued' && p.status !== 'planned');
const ownerName = p => p.private ? `Secteur privé (${(firmById(p.firmId) || {}).name || 'société'})` : p.entType ? `${ENTERPRISES[p.entType].name} (sur ses bénéfices)` : bureauName(p.ministry);
const topProjects = () => state.projects.filter(p => p.type !== 'segment'); // les segments s'affichent dans la fiche de leur piste
const homeCell = () => cellAt(state.landing.x, state.landing.y); // les colons logent au débarquement
const neighbors4 = c => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => cellAt(c.x + dx, c.y + dy)).filter(Boolean);
const isCoast = c => isLandCell(c) && neighbors4(c).some(n => n.terrain === 'sea');
const hasFreshWater = c => c.terrain === 'river' || neighbors4(c).some(n => n.terrain === 'river');
const maxWorkers = p => Object.values(p.labor).reduce((s, l) => s + l.max, 0);
// Les équipes de piste logent toujours au camp, qui suit le front
// Logements : le débarquement et les bourgs officiels ; temps de marche jusqu'au plus proche
const homeDays = c => Math.min(travelDays(homeCell(), c), ...state.towns.map(t => travelDays(cellOf(t), c)));
const needsCamp = p => p.type === 'segment' || !housedNear(cellAt(p.x, p.y));
const campKit = p => Object.fromEntries(Object.entries(CAMP.kitPerPlace).map(([g, q]) => [g, Math.ceil(q * maxWorkers(p))]));
const campNeeds = p => [['food', qOf('food', CAMP.foodTPerWorkerWeek)], ['water', p.camp && p.camp.water ? CAMP.waterTPerWorkerWeek : 0]].filter(n => n[1] > 0);
const sumQty = (list, f) => list.filter(f).reduce((s, x) => s + x.qty, 0);
// « de bois scié », « d’outils »
const ofGood = g => (/^[aeiouyéèêàâîôûh]/i.test(GOODS[g].name) ? 'd’' : 'de ') + GOODS[g].name.toLowerCase();

const ONE_PER_CELL = ['quarry', 'clayPit', 'ironMine'];
function siteError(tpl, c, self = null) {
  if (!isLandCell(c)) return 'Le chantier doit être à terre.';
  if (tpl.site === 'coast' && !isCoast(c)) return 'Ce projet doit être au bord de la mer.';
  if (tpl.site === 'forest' && !c.forest) return 'Il faut une case boisée.';
  if (tpl.site === 'plain' && !['plain', 'plateau', 'river'].includes(c.terrain)) return 'Il faut une terre plate (plaine, plateau ou vallée du fleuve).';
  if (tpl.site === 'fishing' && !isCoast(c)) return 'Il faut une case au bord de la mer.';
  if (tpl.site === 'fishing' && shoreFreeM(c) < SPACE.fisheryShoreM) return `Plus de rivage accostable libre ici (${fmt(shoreFreeM(c))} m ; il en faut ${fmt(SPACE.fisheryShoreM)} par pêcherie).`;
  if (tpl.site === 'palm' && !palmHa(c)) return 'Il faut une case de plage ou une case à palmiers (basses terres humides).';
  if (tpl.site === 'palm' && state.facilities.filter(x => x.type === 'palm' && !x.ruin && x.x === c.x && x.y === c.y).reduce((t, x) => t + (x.wanted.N || 0), 0) >= palmMaxWorkers(c)) return 'Les palmiers de cette case sont tous cueillis.';
  if (tpl.site === 'forest' && forestHa(c) < 1) return 'La forêt de cette case est entièrement coupée.';
  { const need = PROJECTS[Object.keys(PROJECTS).find(k => PROJECTS[k] === tpl)] && projectHa({ type: Object.keys(PROJECTS).find(k => PROJECTS[k] === tpl) });
    if (need > 0 && freeHa(c) + (self ? projectHa(self) : 0) < need) return `Pas assez de terre libre : ${fmt(freeHa(c))} ha utiles libres sur la case, il en faut ${fmt(need)}.`; }
  if (tpl.site === 'border' && c.y !== 0) return 'Il faut une case de la frontière nord.';
  if (tpl.site === 'market' && !(isCapital(c) || townsAt(c).length)) return 'Il faut le terrain de marché d’un bourg officiel ou de la capitale.';
  if (tpl.site === 'settlement' && !townAt(c) && !state.stages.some(x => x.x === c.x && x.y === c.y)) return 'Il faut un bourg officiel ou une étape de piste.';
  const portHere = allPorts().find(P => { const d = depotById(P.depotId); return d.x === c.x && d.y === c.y; });
  if (tpl.effect && tpl.effect.unloadTPerWeek && portHere && portHere.built) return 'Il y a déjà un port ici.';
  if (tpl.effect && tpl.effect.portLevel && !(portHere && portLevel(portHere) === 'port')) return 'Il faut un port initial sur cette case.';
  if (tpl.effect && tpl.effect.jetty && portHere && portHere.unloadTPerWeek >= tpl.effect.jetty) return 'Il y a déjà un quai ici.';
  if (tpl.site === 'limestone' && c.found !== 'limestone') return 'Il faut un gisement de calcaire confirmé : faire une étude détaillée d’abord.';
  if (tpl.site === 'iron' && c.found !== 'iron') return 'Il faut un gisement de fer confirmé par une étude détaillée.';
  if (tpl.site === 'clay' && c.found !== 'clay') return 'Il faut un gisement d’argile confirmé par une étude détaillée.';
  if (tpl.site === 'forestEdge' && !(c.forest || neighbors4(c).some(n => n.forest))) return 'Il faut une case boisée ou en lisière de forêt.';
  if (tpl.site === 'town' && !townAt(c) && !(c.x === state.landing.x && c.y === state.landing.y)) return 'Il faut un bourg officiel (ou la capitale, au débarquement).';
  if (tpl.hq && hqBuilt(tpl.ministry)) return 'Ce bâtiment est déjà construit.';
  if (tpl.hq && state.projects.some(p => p !== self && p.type === Object.keys(PROJECTS).find(k => PROJECTS[k] === tpl) && ['active', 'queued', 'planned'].includes(p.status))) return 'Ce bâtiment est déjà en chantier.';
  if (tpl.effect && tpl.effect.office && !tpl.repeatable && state.offices.some(o => o.type === tpl.effect.office)) return 'Ce bureau existe déjà.';
  if (tpl.effect && tpl.effect.office && tpl.repeatable && state.offices.some(o => o.type === tpl.effect.office && o.x === c.x && o.y === c.y)) return `Il y a déjà un ${OFFICE_TYPES[tpl.effect.office].name.toLowerCase()} sur cette case.`;
  // Public et privé bâtissent côte à côte sur une case, dans la limite de la terre libre ; seuls un gisement et une palmeraie
  // naturelle n'ont qu'un site par case (leur taille fixe déjà ce qu'on en tire)
  const kind = tpl.effect && tpl.effect.facility;
  if (kind && ONE_PER_CELL.includes(kind) && (state.facilities.some(f => f.type === kind && f.x === c.x && f.y === c.y && !f.ruin) ||
      state.projects.some(p => p !== self && ['active', 'queued', 'planned'].includes(p.status) && PROJECTS[p.type] && PROJECTS[p.type].effect && PROJECTS[p.type].effect.facility === kind && p.x === c.x && p.y === c.y)))
    return `Il y a déjà une ${FACILITIES[kind].name.toLowerCase()} sur cette case.`;
  if (!isFinite(travelDays(homeCell(), c))) return 'Site inaccessible à pied.';
  return null;
}

// Emplacement proposé : le débarquement s'il convient, sinon la case valide la plus proche du port
function defaultSite(tpl) {
  const home = homeCell();
  if (!siteError(tpl, home)) return home;
  const port = cellOf(portDepot());
  const ok = state.cells.filter(c => isLandCell(c) && !siteError(tpl, c)).sort((a, b) => travelDays(port, a) - travelDays(port, b));
  return ok[0] || home;
}

// Fiche vierge commune à tous les projets : chacun porte ses propres quantités
function newProjectRecord(fields) {
  const p = {
    id: state.nextId++, status: 'draft', ministry: 'works',
    materials: {}, labor: {}, consumed: {}, laborDone: {}, workers: {},
    progress: 0, working: false, limiting: null, blockers: [], eta: null, etaReason: null,
    depotId: null, camp: null, spent: 0, startDay: null, endDay: null, history: [],
    ...fields,
  };
  for (const m in p.materials) p.consumed[m] = 0;
  for (const q in p.labor) { p.laborDone[q] = 0; p.workers[q] = 0; }
  return p;
}

// Projet en préparation : emplacement à choisir avant le lancement (les matériaux viennent tout seuls)
function createProject(type) {
  const tpl = PROJECTS[type];
  const port = portDepot();
  let p;
  if (tpl.kind === 'road') {
    const end = defaultRoadEnd();
    p = newProjectRecord({ type, name: state.projects.some(x => x.type === 'road') ? 'Route' : tpl.name, ministry: tpl.ministry, x: port.x, y: port.y,
      from: { x: port.x, y: port.y }, dest: { x: end.x, y: end.y }, paved: false, segments: [], plan: [], route: [] });
    planRoad(p);
  } else {
    const site = defaultSite(tpl);
    // Les urbanismes suivants ne sont plus « premiers »
    const name = tpl.laterName && state.projects.some(x => x.type === type) ? tpl.laterName : tpl.name;
    p = newProjectRecord({ type, name, ministry: tpl.ministry, x: site.x, y: site.y,
      materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) });
    if (tpl.stoneSwap) { p.stoneT = tpl.materials[BUILDING.stone.rural] || 0; placeStone(p); } // briques en ville, calcaire dans la campagne
  }
  state.projects.push(p);
  return p;
}

// Coûts prévus : matériaux importés (fret compris), salaires, vivres du camp
function projectPlan(p) {
  if (p.type === 'road') {
    // Somme des segments (prévus, ou lancés)
    const segs = p.segments.length ? p.segments.map(projectById)
      : p.plan.map(s => ({ type: 'segment', materials: s.materials, labor: s.labor }));
    const sum = { lines: {}, materials: 0, labor: 0, camp: 0, total: 0, minWeeks: 0 };
    for (const s of segs) {
      const q = projectPlan(s);
      for (const k of ['materials', 'labor', 'camp', 'total', 'minWeeks']) sum[k] += q[k];
    }
    return sum;
  }
  const lines = {};
  let materials = 0;
  // Au brouillon, le matériel du camp n'est pas encore ajouté aux matériaux : on le compte quand même
  const all = { ...p.materials };
  if (p.status === 'draft' && p.type !== 'segment' && needsCamp(p)) for (const [g, q] of Object.entries(campKit(p))) all[g] = (all[g] || 0) + q;
  for (const m in all) {
    lines[m] = all[m] * sndPrice(m);
    materials += lines[m];
  }
  let labor = 0;
  for (const q in p.labor) labor += p.labor[q].monthMen * WAGES[q];
  const minWeeks = Math.max(...Object.values(p.labor).map(l => l.monthMen / l.max)) * WEEKS_PER_MONTH;
  const camp = needsCamp(p) ? maxWorkers(p) * qOf('food', CAMP.foodTPerWorkerWeek) * minWeeks * marketPrice('food') : 0;
  return { lines, materials, labor, camp, total: materials + labor + camp, minWeeks };
}

function addTransport(good, qty, from, to, project = null, facility = null) {
  const open = state.transports.find(o => o.good === good && o.from === from && o.to === to && o.project === project && (o.facility || null) === facility);
  if (open) { open.qty += qty; open.total += qty; return; }
  state.transports.push({ id: state.nextId++, good, qty, total: qty, from, to, project, facility, blocked: null });
}

// Un ministère commande un chantier : il entre dans la file des Travaux publics, qui le lancent dès qu'ils ont de la place.
// promote : le lancement effectif, par la file (ou un chantier d'entreprise ou privé, qui ne passe pas par la file).
function launchProject(p, promote = false) {
  const tplL = PROJECTS[p.type];
  placeStone(p); // un bâtiment : briques en ville, calcaire dans la campagne (selon la case choisie)
  if (!selfBuilt(p) && p.type !== 'segment' && p.ministry) {
    if (!ministryActive(p.ministry) && !(tplL && hqType(p.ministry) === p.type)) return `Le ministère ${bureauName(p.ministry)} n’existe pas encore : bâtir d’abord ${PROJECTS[hqType(p.ministry)].name.toLowerCase()}.`;
  }
  if (!promote && publicWork(p)) {
    const err0 = p.type === 'road' ? (p.plan.length ? null : 'Aucun tracé possible jusqu’à la destination.') : siteError(PROJECTS[p.type], cellAt(p.x, p.y), p);
    if (err0) return err0;
    p.status = 'queued';
    p.priority = Math.max(0, ...worksOrder().map(prioOf)) + 1;
    markOffProgram(p); // objectifs annuels : un chantier hors programme passe devant les chantiers prévus encore en file
    p.blockers = [];
    p.history.unshift({ day: state.day, msg: `Commandé par ${bureauName(p.ministry)} aux Travaux publics : en file d’attente.` });
    if (state.corpsDismissed) recallCorps();
    startQueued();
    return null;
  }
  if (p.type === 'road') return launchRoad(p);
  const site = cellAt(p.x, p.y);
  const err = p.type === 'segment' ? (isLandCell(site) ? null : 'Le chantier doit être à terre.') : siteError(PROJECTS[p.type], site, p);
  if (err) return err;
  const plan = projectPlan(p);
  let d;
  if (p.type === 'segment') {
    // Le camp de piste reprend le dépôt du segment précédent (et ce qu'il reste dedans)
    const prev = p.index > 0 && projectById(projectById(p.parent).segments[p.index - 1]);
    d = prev && depotById(prev.depotId);
    if (!d) { d = { id: state.nextId++, name: 'Camp de la piste', x: site.x, y: site.y, stock: {}, mobile: true }; state.depots.push(d); }
  } else {
    const here = state.depots.filter(x => x.x === site.x && x.y === site.y && !x.mobile), eff = (PROJECTS[p.type] || {}).effect || {};
    if (eff.unloadTPerWeek || eff.jetty || eff.portLevel) d = here.find(x => isPortDepot(x)); // un port grandit sur place, n'avale rien
    else if (eff.facility) d = here.find(x => !x.warehouse); // un site : le dépôt des sites de la case
    else {
      d = here[0];
      if (d && d.warehouse && eff.warehouse) d = null; // un entrepôt est un bâtiment à part : là où il y a déjà un entrepôt ou un port, il a son propre dépôt
    }
    if (!d) { d = { id: state.nextId++, name: 'Chantier : ' + p.name, x: site.x, y: site.y, stock: {} }; state.depots.push(d); }
  }
  p.depotId = d.id;
  for (const m in p.materials) {
  }
  p.status = 'active';
  p.startDay = state.day;
  if (needsCamp(p)) {
    p.camp = { status: 'active', water: !hasFreshWater(site), occupants: 0 };
    // Baraques et outillage du camp : livrés avec les matériaux (le camp mobile de la piste se contente de tentes)
    if (p.type !== 'segment') {
      p.campKit = campKit(p);
      for (const g in p.campKit) { p.materials[g] = (p.materials[g] || 0) + p.campKit[g]; p.consumed[g] = p.consumed[g] || 0; }
    }
  }
  estimateEta(p, d);
  const msg = `Lancement du chantier en ${cellName(site)}${p.camp ? ', avec camp d’ouvriers' : ''}.`;
  p.history.unshift({ day: state.day, msg });
  addLog(`${p.name} : ${msg}`);
  return null;
}


// Où se trouve un matériau manquant : sur place, en route, au port, en mer
function materialWhere(m, d) {
  const port = portDepot();
  return {
    site: d ? d.stock[m] || 0 : 0,
    road: d ? sumQty(state.inTransit, t => t.to === d.id && t.good === m && !t.gift) : 0,
    port: warehouses().filter(w => !d || w.id !== d.id).reduce((s, w) => s + (w.stock[m] || 0), 0),
    sea: sumQty(state.ships, s => s.good === m && !commissionShip(s)), // la cargaison de la commission est comptée à part
  };
}

// 6. Chantiers : ouvriers dans la limite du plafond, avancement selon le facteur le plus limitant
function workSites() {
  state.weekWages = 0;
  // Les exploitations ont pris leurs ouvriers à l'étape 5 ; les chantiers se partagent le reste
  const free = {};
  for (const q in state.workforce) free[q] = corpsSize(q); // le corps des Travaux publics, dans la limite des capacités
  // Les chantiers privés embauchent eux-mêmes parmi les actifs libres (hors corps et exploitations)
  const pfree = {};
  for (const q in state.workforce) pfree[q] = Math.max(0, availableLabor(q) - corpsAtWork(q)); // les inscrits du corps sans chantier sont libres
  state.privateBuilders = {};
  // Les ouvriers du corps vont aux chantiers dans l'ordre de priorité de la file (un segment suit sa piste)
  const rank = p => selfBuilt(p) ? 0 : p.type === 'segment' ? prioOf(projectById(p.parent) || p) : prioOf(p);
  for (const p of [...state.projects].sort((a, b) => rank(a) - rank(b))) {
    if (p.status !== 'active' || p.type === 'road') continue;
    const d = depotById(p.depotId);
    const blockers = [];

    const pool = selfBuilt(p) ? pfree : free;
    // Suspendu faute de fonds (Trésor vide, ou plafond des Travaux publics) : en liste avec son avancement, sans ouvriers ni salaires ni vivres
    if (!selfBuilt(p) && p.hold) {
      for (const q in p.workers) p.workers[q] = 0;
      if (p.camp) p.camp.occupants = 0;
      p.working = false;
      p.blockers = [p.hold.kind === 'plan' ? `suspendu : ${p.hold.cause}` : `suspendu : fonds (${p.hold.cause})`];
      p.eta = null;
      p.etaReason = p.hold.kind === 'plan' ? `suspendu : ${p.hold.cause}` : `suspendu : fonds (${p.hold.cause})`;
      continue;
    }
    const spent0 = p.spent || 0; // dépense de la semaine, comptée au plafond des Travaux publics (chantiers publics)

    const present = {};
    for (const q in p.labor) {
      const needed = p.laborDone[q] < p.labor[q].monthMen - 1e-9;
      p.workers[q] = needed ? Math.floor(Math.min(p.labor[q].max, Math.max(0, pool[q] || 0)) + 1e-9) : 0;
      pool[q] = (pool[q] || 0) - p.workers[q];
      if (selfBuilt(p)) state.privateBuilders[q] = (state.privateBuilders[q] || 0) + p.workers[q];
      present[q] = p.workers[q];
      if (needed && !p.workers[q] && selfBuilt(p)) blockers.push(`aucun actif ${q} libre à embaucher`);
      else if (needed && !p.workers[q]) blockers.push(corpsSize(q) ? `les ouvriers ${q} du corps sont tous pris`
        : corpsWanted(q) > corpsHired(q) ? `postes vacants au corps : aucun actif ${q} libre sur le marché du travail`
        : `aucun ouvrier ${q} dans le corps des Travaux publics`);
    }

    // Camp : sans ravitaillement, les ouvriers ne peuvent pas rester
    if (p.camp) {
      const total = Object.values(present).reduce((s, n) => s + n, 0);
      let fed = 1;
      for (const [good, rate] of campNeeds(p)) {
        if (!total) break;
        const share = (d.stock[good] || 0) / (total * rate);
        if (share < 1) {
          const w = materialWhere(good, d);
          const none = good === 'food' && w.road + w.port + w.sea < 0.5 ? ' ; plus aucun vivre au port ni en mer : en commander au Commerce' : '';
          blockers.push(`camp : ${GOODS[good].name.toLowerCase()} insuffisante${good === 'food' ? 's' : ''} (${fmt(tOf(good, d.stock[good] || 0) * 1000)} kg pour ${fmt(tOf(good, total * rate) * 1000)} kg)${none}`);
        }
        fed = Math.min(fed, share);
      }
      for (const q in present) present[q] = Math.floor(present[q] * Math.min(1, fed));
      const stay = Object.values(present).reduce((s, n) => s + n, 0);
      for (const [good, rate] of campNeeds(p)) {
        const eaten = Math.min(d.stock[good] || 0, stay * rate);
        gflow(good, 'state', eaten);
        d.stock[good] = Math.max(0, (d.stock[good] || 0) - stay * rate);
        const cost = buyGoods(good, eaten, d);
        payProject(p, cost);
        p.spent += cost;
      }
      p.camp.occupants = stay;
    }

    let laborCap = 1;
    const prod = (selfBuilt(p) ? 1 : worksProd()) * healthFactorAt(cellAt(p.x, p.y)); // maître d'œuvre ; famine et fièvres ralentissent
    for (const q in p.labor) laborCap = Math.min(laborCap, (p.laborDone[q] + present[q] * prod / WEEKS_PER_MONTH) / p.labor[q].monthMen);
    let matCap = 1;
    const capOf = {};
    for (const m in p.materials) {
      const fromDepot = commissionCover(p, m) > giftOn(p, m) + 1e-6 ? 0 : d.stock[m] || 0; // la commission en apporte encore : on l'attend
      capOf[m] = (p.consumed[m] + fromDepot + giftOn(p, m)) / p.materials[m];
      matCap = Math.min(matCap, capOf[m]);
    }
    const next = Math.max(p.progress, Math.min(laborCap, matCap, 1));
    if (matCap < Math.min(laborCap, 1) - 1e-9) {
      for (const m in p.materials) {
        if (capOf[m] > matCap + 1e-9) continue;
        const w = materialWhere(m, d);
        const u = GOODS[m].unit;
        const where = [w.road >= 0.5 && `${fmt(w.road)} ${u} en route`, w.port >= 0.5 && `${fmt(w.port)} ${u} en entrepôt`, w.sea >= 0.5 && `${fmt(w.sea)} ${u} en mer`].filter(Boolean);
        blockers.push(`manque ${ofGood(m)} sur le chantier` + (where.length ? ` (${where.join(', ')})` : ' : ni en stock ni commandé'));
      }
    }
    const before = p.progress;
    const advanced = next > before + 1e-9;
    for (const m in p.materials) {
      const use = next * p.materials[m] - p.consumed[m];
      if (use > 0) {
        const gift = Math.min(use, giftOn(p, m)); // livré par la commission : rien à payer
        if (gift > 0) p.gift[m] -= gift;
        d.stock[m] = Math.max(0, (d.stock[m] || 0) - (use - gift)); p.consumed[m] += use;
        gflow(m, p.private ? 'private' : 'state', use);
        gflow(m, 'build', use); // la construction : demande projetée des matériaux
        // Les matériaux sont achetés à leur propriétaire (producteur ou Société de distribution) : par l'État, ou par la société privée
        const cost = use - gift > 1e-9 ? buyGoods(m, use - gift, d) : 0;
        p.spent += cost;
        payProject(p, cost);
      }
    }
    for (const q in p.labor) p.laborDone[q] = next * p.labor[q].monthMen;
    p.progress = next;
    p.limiting = matCap < laborCap ? 'matériaux' : 'ouvriers';

    // Salaires : on paie le travail fait ; sans matériaux, les ouvriers retournent à leurs affaires
    const possible = Math.min(laborCap, 1) - before; // ce que les ouvriers présents pouvaient faire
    const used = possible > 1e-9 ? clamp((next - before) / possible, 0, 1) : 0;
    let wages = 0;
    for (const q in present) wages += present[q] * (selfBuilt(p) ? WAGES[q] : corpsWage(q)) / WEEKS_PER_MONTH * used;
    p.spent += wages;
    if (selfBuilt(p)) { payProject(p, wages); toHH('wages', wages); flow('privateBuildWages', wages); } // payés par la société ou l'entreprise, pas par le Trésor
    else state.weekWages += wages;

    if (advanced !== p.working || (!advanced && blockers.join() !== p.blockers.join())) {
      p.history.unshift({ day: state.day, msg: advanced ? 'Le chantier avance.' : 'Arrêt : ' + (blockers.join(' ; ') || 'cause inconnue') + '.' });
      if (p.history.length > 30) p.history.length = 30;
    }
    p.working = advanced;
    p.blockers = blockers;
    p.qBlockedWeeks = blockers.some(b => b.includes('ouvrier Q')) ? (p.qBlockedWeeks || 0) + 1 : 0;

    if (!selfBuilt(p)) noteWorksSpend((p.spent || 0) - spent0);
    if (p.type === 'segment') moveFront(p, d);
    if (p.progress >= 1 - 1e-9) completeProject(p);
    else estimateEta(p, d);
  }
  for (const r of state.projects) if (r.type === 'road' && r.status === 'active') updateRoad(r);
}

// ETA : le plus lent des ouvriers (au rythme actuel possible) et de l'acheminement des matériaux manquants
function estimateEta(p, d) {
  const tpl = PROJECTS[p.type];
  let weeks = 0;
  p.etaReason = null;
  for (const q in p.labor) {
    const left = p.labor[q].monthMen - p.laborDone[q];
    if (left <= 1e-9) continue;
    // Chantier public : le corps des Travaux publics, à leur productivité ; chantier d'une société ou d'une entreprise : ses propres embauches
    const crew = selfBuilt(p) ? (p.workers[q] || Math.min(p.labor[q].max, Math.max(0, availableLabor(q)))) : Math.min(p.labor[q].max, corpsSize(q));
    const rate = crew * (selfBuilt(p) ? 1 : worksProd()) / WEEKS_PER_MONTH;
    if (rate <= 0) { p.eta = null; p.etaReason = selfBuilt(p) ? `aucun actif ${q} libre à embaucher` : `aucun ouvrier ${q} dans le corps`; return; }
    weeks = Math.max(weeks, left / rate);
  }
  const port = portDepot();
  const trip = Math.max(0.25, cartDays(cellOf(port), cellOf(d)));
  const atPort = d.id === port.id;
  for (const m in p.materials) {
    const missing = p.materials[m] - p.consumed[m] - (d.stock[m] || 0) - giftOn(p, m);
    if (missing <= 1e-6) continue;
    const w = materialWhere(m, d);
    let have = w.road + w.port, shipWeeks = 0;
    if (have < missing) {
      let last = null;
      for (const s of [...state.ships].sort((a, b) => a.arriveDay - b.arriveDay)) {
        if (s.good !== m) continue;
        have += s.qty;
        last = s;
        if (have >= missing) break;
      }
      if (have < missing - 1e-6) {
        if (state.importBlocked[m]) { p.eta = null; p.etaReason = `importation ${ofGood(m)} bloquée : ${state.importBlocked[m].toLowerCase().replace(/\.$/, '')}`; return; }
        // Le reste sera importé à son tour : traversée, puis déchargement de toute la file
        const rest = (missing - have) * GOODS[m].tons;
        const seaT = state.ships.reduce((t, x) => t + x.qty * GOODS[x.good].tons, 0);
        shipWeeks = Math.max(shipWeeks, leadWeeks((bestRoute(m, d) || { route: 'bahari' }).route) + (seaT + rest) / state.port.unloadTPerWeek);
        last = null;
      }
      // Pas de navire retenu : le stock en route et au port suffit (à un arrondi près)
      const queueT = !last ? 0 : state.ships.filter(s => s.arriveDay <= last.arriveDay).reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0);
      if (last) shipWeeks = Math.max(shipWeeks, Math.max(0, last.arriveDay - state.day) / 7 + queueT / state.port.unloadTPerWeek);
    }
    // Charroi : les charrettes du port d'arrivée, sinon celles du pays (le port d'arrivée peut en être dépourvu)
    const carts = cartsInService(portDepot()) || cartsInService();
    if (!atPort && carts < 1) { p.eta = null; p.etaReason = 'aucune charrette en service pour acheminer les matériaux (Transports › Charrettes)'; return; }
    const cartWeeks = atPort ? 0 : missing * GOODS[m].tons / (carts * cartLoad(cellOf(port), cellOf(d)) * 7 / (2 * trip)) + trip / 7;
    weeks = Math.max(weeks, shipWeeks + (atPort ? 0 : trip / 7), cartWeeks);
  }
  // Au-delà de dix ans au rythme actuel, l'échéance ne veut plus rien dire
  if (!(weeks <= ETA_MAX_WEEKS)) { p.eta = null; p.etaReason = 'plus de dix ans au rythme actuel'; return; }
  p.eta = state.day + Math.ceil(weeks) * 7;
}

function completeProject(p) {
  const tpl = PROJECTS[p.type];
  p.status = 'done';
  p.endDay = state.day;
  p.eta = state.day;
  for (const q in p.workers) p.workers[q] = 0;
  if (tpl && tpl.effect && tpl.effect.unloadTPerWeek) buildPort(p, tpl.effect.unloadTPerWeek);
  if (tpl && tpl.effect && tpl.effect.jetty) buildJetty(p, tpl.effect.jetty);
  if (tpl && tpl.effect && tpl.effect.portLevel) {
    const P = allPorts().find(x => x.depotId === p.depotId);
    if (P) { P.level = tpl.effect.portLevel; P.unloadTPerWeek = PORT_LEVELS[P.level].unload; addLog(`${depotById(P.depotId).name} agrandi : ${fmt(P.unloadTPerWeek)} t par semaine à quai, entrepôt de ${fmt(PORT_LEVELS[P.level].capacityT)} t.`); }
  }
  if (tpl && tpl.effect && (tpl.effect.unloadTPerWeek || tpl.effect.jetty || tpl.effect.portLevel)) reassignLanding(); // le port d'arrivée : le plus grand quai d'import
  if (tpl && tpl.effect && tpl.effect.facility) openFacility(p, tpl.effect.facility);
  if (p.type === 'expand' && p.warehouseId) {
    const w = depotById(p.warehouseId);
    if (w && p.extension) { w.ext = (w.ext || 0) + 1; addLog(`${isPortDepot(w) ? `Docks de ${w.name}` : w.name} : extension bâtie, ${fmt(whBuildingSize(w))} niveaux possibles.`); }
    else if (w && isPortDepot(w)) { w.annexes = (w.annexes || 0) + 1; addLog(`Docks de ${w.name} agrandis : ${fmt(capacityOf(w))} t.`); }
    else if (w) { w.level = (w.level || 1) + 1; addLog(`${w.name} agrandi : niveau ${fmt(w.level)}, ${fmt(capacityOf(w))} t.`); }
  }
  if (p.type === 'expand' && p.facilityId && p.extension) { // l'extension : 5 places de plus dans le bâtiment, le niveau ne change pas
    const f = facilityById(p.facilityId);
    if (f) { f.ext = (f.ext || 0) + 1; addLog(`${facilityName(f)} : extension bâtie, ${fmt(buildingSize(f))} niveaux possibles.`); }
  }
  if (p.type === 'expand' && p.facilityId && !p.extension) {
    const f = facilityById(p.facilityId);
    if (f && (f.firm || p.entType)) for (const q in f.wanted) f.wanted[q] = maxOf({ ...f, level: (f.level || 1) + 1 }, q); // la société (ou l'entreprise) embauche aux nouveaux postes
    if (f) { f.level = (f.level || 1) + 1; addLog(`${facilityName(f)} agrandie : niveau ${fmt(f.level)}, ${Object.keys(FACILITIES[f.type].max).map(q => `${fmtP(maxOf(f, q))} postes ${q}`).join(', ')}.`); }
  }
  if (tpl && tpl.effect && tpl.effect.office) { state.offices.push({ type: tpl.effect.office, x: p.x, y: p.y }); computeCoverage(); }
  if (tpl && tpl.effect && tpl.effect.market) { const m = ensureMarket(cellAt(p.x, p.y)); m.shops += tpl.effect.market.shops || 0; m.depots += tpl.effect.market.depots || 0; addLog(`${marketName(m)} agrandi : ${fmt(m.shops)} boutiques et ${fmt(m.depots)} dépôts.`); }
  // L'avant-poste nord est aussi le poste frontière : les routes de terre (Agba, Aarin, Miji) s'ouvrent, son dépôt devient un entrepôt
  if (tpl && tpl.effect && tpl.effect.office === 'outpost' && !state.border) {
    const d = depotById(p.depotId);
    d.warehouse = true;
    d.reserve = d.reserve || {};
    d.name = `Poste frontière ${cellName(d)}`;
    d.capacity = WAREHOUSE.borderCapacityT;
    d.carts = d.carts || 0;
    state.border = { depotId: d.id };
    addLog(`${d.name} ouvert : les caravanes d’Agba, d’Aarin et de Miji peuvent entrer par le nord.`);
  }
  if (tpl && tpl.effect && tpl.effect.town) foundTown(p);
  if (tpl && tpl.effect && tpl.effect.warehouse && allPorts().some(P => P.depotId === p.depotId) && depotById(p.depotId).warehouse) {
    const d = depotById(p.depotId);
    d.annexes = (d.annexes || 0) + 1;
    addLog(`Entrepôt annexe du port ${d.name} : ${fmt(WAREHOUSE.capacityT)} t de plus sur les docks (${fmt(capacityOf(d))} t en tout).`);
  } else if (tpl && tpl.effect && tpl.effect.warehouse) {
    const d = depotById(p.depotId);
    d.warehouse = true;
    d.reserve = d.reserve || {};
    const others = warehouses().filter(w => w !== d && w.x === d.x && w.y === d.y).length;
    if (d.id !== state.port.depotId) d.name = `Entrepôt ${cellName(d)}${others ? ' ' + (others + 1) : ''}`;
    d.capacity = d.capacity || WAREHOUSE.capacityT;
    // Une première flotte, prise au port s'il en a assez ; le reste s'affecte ou s'achète au Commerce
    const port = portDepot();
    const moved = d.id === port.id ? 0 : Math.min(2, Math.max(0, (port.carts || 0) - 4));
    port.carts -= moved;
    d.carts = (d.carts || 0) + moved;
    addLog(`${d.name} ouvert (${fmt(capacityOf(d))} t) : la production voisine y est livrée, les chantiers voisins s’y servent${moved ? `, ${fmt(moved)} charrettes y sont rattachées` : ' ; il n’a pas encore de charrettes'}. Réserves et flotte se règlent au Commerce.`);
  }
  if (p.type === 'segment') finishSegment(p);
  // Le camp d'un chantier privé est démonté par la société elle-même : ce n'est pas un dossier de l'État
  if (p.camp && selfBuilt(p)) p.camp.status = 'dismantled';
  else if (p.camp) { p.camp.status = 'pending'; campDossier(p); }
  const msg = 'Chantier achevé.' + (p.camp && !selfBuilt(p) ? ' Le sort du camp est un dossier des Travaux publics : le garder ou le démonter.' : '');
  p.history.unshift({ day: state.day, msg });
  addLog(`${p.name} : ${msg}`);
}

// Le camp d'un chantier fini : dossier des Travaux publics, avec les conséquences des deux choix
function campDossier(p) {
  const places = maxWorkers(p);
  const c = cellAt(p.x, p.y);
  const town = townAt(c);
  const upkeep = town ? 0 : places * CAMP.upkeepPerPlaceMonth;
  const recover = Object.entries(p.campKit || {}).map(([g, q]) => cargo(g, Math.floor(q * CAMP.recoverShare))).filter(s => !s.startsWith('0 ')).join(' et ');
  state.dossiers.push({
    id: state.nextId++, type: 'camp', ministry: 'works', day: state.day, until: 0,
    title: `Camp du chantier « ${p.name} »`,
    text: `Le chantier est fini en ${cellName(c)}. Son camp de ${fmt(places)} places attend une décision.`,
    cost: 0, delay: 'immédiat',
    effect: town ? `Garder : les ouvriers qui restent s’installent au ${town.name.charAt(0).toLowerCase() + town.name.slice(1)}.`
      : `Garder : entretien de ${fmt(upkeep)} par mois aux Travaux publics ; environ ${fmt(Math.round(places * CAMP.settleShare))} ouvriers restent et forment un hameau non officiel, germe d’un futur bourg.`,
    refusal: `Démonter : ${recover ? recover + ' récupérés au dépôt' : 'rien à récupérer (camp de tentes)'} ; aucun entretien.`,
    acceptLabel: 'Garder le camp', refuseLabel: 'Démonter', noPenalty: true,
    groups: {}, data: { projectId: p.id },
  });
}

// Le port achevé devient le point de déchargement des navires
// Quai sauvage achevé : au débarquement, il accélère la plage ; ailleurs, il ouvre un petit point d'arrivée
function buildJetty(p, tons) {
  const d = depotById(p.depotId);
  const P = allPorts().find(x => x.depotId === d.id);
  if (P) {
    P.unloadTPerWeek = Math.max(P.unloadTPerWeek, tons);
    P.jetty = true;
    if (portLevel(P) === 'beach' || P.level === 'beach') P.level = 'jetty';
    if (!P.built && P === state.port) d.name = 'Quai sauvage du débarquement';
    addLog(`${d.name} : quai sauvage achevé, ${fmt(P.unloadTPerWeek)} t par semaine.`);
    return;
  }
  d.warehouse = true;
  d.reserve = d.reserve || {};
  d.carts = d.carts || 0;
  d.name = `Quai sauvage ${cellName(d)}`;
  state.extraPorts.push({ depotId: d.id, level: 'jetty', unloadTPerWeek: tons, anchorage: findAnchorage(state.cells, d), lastUnloadedT: 0, built: false, jetty: true });
  addLog(`${d.name} ouvert : ${fmt(tons)} t par semaine. Les importations destinées à sa région y arrivent ; affectez-lui des charrettes au Commerce.`);
}
function buildPort(p, unloadTPerWeek) {
  const d = depotById(p.depotId);
  const here = allPorts().find(x => x.depotId === d.id);
  if (here) {
    // Une plage ou un quai sauvage devient un port moderne, sur place : il garde son entrepôt, ses charrettes et sa vocation
    here.unloadTPerWeek = Math.max(here.unloadTPerWeek || 0, unloadTPerWeek);
    here.built = true;
    here.level = 'port';
    d.name = `Port ${cellName(d)}`;
    addLog(`${d.name} : le quai devient un port moderne (${fmt(unloadTPerWeek)} t par semaine).`);
  } else {
    // Un port de plus : son quai, son mouillage, son entrepôt ; sa vocation se choisit aux Transports
    d.warehouse = true;
    d.reserve = d.reserve || {};
    d.carts = d.carts || 0;
    d.name = `Port ${cellName(d)}`;
    state.extraPorts = state.extraPorts || [];
    state.extraPorts.push({ depotId: d.id, level: 'port', unloadTPerWeek, anchorage: findAnchorage(state.cells, d), lastUnloadedT: 0, built: true });
    addLog(`${d.name} ouvert : ${fmt(unloadTPerWeek)} t par semaine à quai. Choisissez sa vocation aux Transports (polyvalent, import, export) et affectez-lui des charrettes.`);
  }
  reassignLanding();
}

// Premier urbanisme achevé : la case devient un bourg officiel, où les ouvriers peuvent loger
function foundTown(p) {
  const c = cellAt(p.x, p.y);
  const atLanding = c.x === state.landing.x && c.y === state.landing.y;
  const n = townsAt(c).length;
  const name = (atLanding ? 'Bourg du débarquement' : c.hamlet ? `Bourg de ${cellName(c)} (ancien hameau)` : `Bourg de ${cellName(c)}`) + (n ? ` (${n + 1})` : '');
  const wasHamlet = !!c.hamlet;
  c.hamlet = false;
  state.towns.push({ x: c.x, y: c.y, name, housing: TOWN.housing, day: state.day });
  addLog(`${name} : ${wasHamlet ? 'le hameau devient officiel. ' : ''}${fmt(TOWN.housing)} lots tracés : les ménages y bâtiront leurs places.`);
}
const townAt = c => state.towns.find(t => t.x === c.x && t.y === c.y);
// Un projet du socle est « fait » quand un projet de ce type est achevé
const foundationDone = type => state.projects.some(p => p.type === type && p.status === 'done');

// À la fin du chantier : démonter le camp, ou le laisser habité (hameau non officiel)
function decideCamp(p, keep) {
  if (!p.camp || p.camp.status !== 'pending') return;
  const c = cellAt(p.x, p.y);
  if (keep) {
    const home = homeCell();
    const settlers = Math.min(home.pop, Math.round(maxWorkers(p) * CAMP.settleShare));
    home.pop -= settlers;
    c.pop += settlers;
    p.camp.status = 'hamlet';
    const town = townAt(c);
    if (town) {
      // Sur un bourg officiel, ceux qui restent s'installent simplement dans le bourg
      addLog(`Le camp du chantier « ${p.name} » est laissé : ${fmtP(settlers)} ouvriers s’installent au ${town.name.charAt(0).toLowerCase() + town.name.slice(1)}.`);
    } else {
      c.hamlet = true;
      addLog(`Le camp du chantier « ${p.name} » reste habité : hameau non officiel de ${fmtP(settlers)} habitants en ${cellName(c)}.`);
    }
  } else {
    p.camp.status = 'dismantled';
    // Une partie du matériel du camp revient au dépôt du chantier
    const d = depotById(p.depotId);
    const back = [];
    for (const [g, q] of Object.entries(p.campKit || {})) {
      const n = Math.floor(q * CAMP.recoverShare);
      if (n > 0 && d) { d.stock[g] = (d.stock[g] || 0) + n; back.push(cargo(g, n)); }
    }
    addLog(`Le camp du chantier « ${p.name} » est démonté${back.length ? ' : ' + back.join(' et ') + ' récupérés' : ''}.`);
  }
  state.dossiers = state.dossiers.filter(x => !(x.type === 'camp' && x.data.projectId === p.id));
  p.history.unshift({ day: state.day, msg: keep ? 'Camp laissé : il devient un hameau.' : 'Camp démonté.' });
}

// ================= Pistes =================
const stepKm = (a, b) => (a[0] !== b[0] && a[1] !== b[1] ? Math.SQRT2 : 1) * MAP.cellKm;
const isMountain = c => c.bank === 'mountain' || c.bank === 'pass';
// Temps de traversée d'une case si elle avait une piste
const roadCross = c => MAP.cellKm / (WALK_KM_PER_DAY * Math.max(TERRAINS[c.terrain].speed * (c.forest ? FOREST_SPEED : 1), isMountain(c) ? ROAD.mountainSpeed : ROAD.speed));

// Plus court chemin à pied entre deux cases (Dijkstra avec prédécesseurs)
function shortestPath(a, b) {
  const N = S * S, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const src = idx(a.x, a.y), dst = idx(b.x, b.y);
  dist[src] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < N; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0 || u === dst) break;
    done[u] = 1;
    const ux = u % S, uy = (u / S) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const v = (dx || dy) && cellAt(ux + dx, uy + dy);
        if (!isLandCell(v)) continue;
        const vi = idx(v.x, v.y);
        const step = (state.cells[u].cross + v.cross) / 2 * (dx && dy ? Math.SQRT2 : 1);
        if (best + step < dist[vi]) { dist[vi] = best + step; prev[vi] = u; }
      }
    }
  }
  if (!isFinite(dist[dst])) return null;
  const path = [];
  for (let i = dst; i !== -1; i = prev[i]) path.unshift([i % S, (i / S) | 0]);
  return path;
}

// Points qu'une route peut relier : les entrepôts (ports compris), les bourgs, et le site de l'avant-poste nord
function roadPoints() {
  const pts = [];
  const add = (c, name) => { if (c && !pts.some(p => p.x === c.x && p.y === c.y)) pts.push({ x: c.x, y: c.y, name }); };
  for (const w of warehouses()) add(cellOf(w), w.name);
  for (const t of state.towns) add(cellAt(t.x, t.y), t.name);
  for (const p of state.projects.filter(p => p.type === 'outpost' && p.status !== 'draft')) add(cellAt(p.x, p.y), `Avant-poste ${cellName(p)}`);
  add(cellAt(state.landing.x, state.landing.y), 'Capitale');
  for (const c of state.cells.filter(c => c.hamlet)) add(c, `Hameau ${cellName(c)}`);
  for (const s of state.stages || []) add(cellAt(s.x, s.y), `Étape n° ${s.n} (${cellName(s)})`);
  for (const f of state.facilities.filter(f => !f.ruin)) add(cellOf(f), facilityName(f));
  for (const p of state.projects.filter(p => p.type !== 'road' && p.type !== 'segment' && ['active', 'queued'].includes(p.status))) add(cellAt(p.x, p.y), `Chantier : ${p.name}`);
  return pts;
}
// Destination par défaut : le point reliable le plus éloigné du départ, sinon la frontière nord
function defaultRoadEnd(from = cellOf(portDepot())) {
  const pts = roadPoints().filter(p => p.x !== from.x || p.y !== from.y).map(p => cellAt(p.x, p.y));
  if (pts.length) return pts.sort((a, b) => travelDays(from, b) - travelDays(from, a))[0];
  return state.cells.filter(c => c.y === 0 && isLandCell(c)).sort((a, b) => travelDays(from, a) - travelDays(from, b))[0];
}

// Tracé le plus rapide du port à la destination, coupé en segments d'environ une journée de marche
function planRoad(p) {
  const start = p.from ? cellAt(p.from.x, p.from.y) : cellOf(portDepot());
  const path = shortestPath(start, cellAt(p.dest.x, p.dest.y)) || [];
  p.route = path;
  p.plan = [];
  if (path.length < 2) return;
  const cuts = [0];
  let km = 0;
  for (let i = 1; i < path.length; i++) {
    km += stepKm(path[i - 1], path[i]);
    if (km >= ROAD.segmentKm && i < path.length - 1) { cuts.push(i); km = 0; }
  }
  if (cuts.length > 1 && km < ROAD.minLastKm) cuts.pop();
  cuts.push(path.length - 1);
  for (let s = 0; s < cuts.length - 1; s++) p.plan.push(segmentSpec(path.slice(cuts[s], cuts[s + 1] + 1), p.paved));
}

// Chiffrage d'un segment d'après le terrain traversé (les cases déjà pourvues d'une piste ne coûtent rien)
function segmentSpec(path, paved = false) {
  let km = 0, N = 0, Q = 0, wood = 0, tools = 0, crossings = 0, lime = 0;
  for (let i = 1; i < path.length; i++) {
    const c = cellAt(path[i][0], path[i][1]);
    const k = stepKm(path[i - 1], path[i]);
    km += k;
    // Route empierrée : calcaire et travail en plus, même sur une piste existante
    if (paved && !c.paved) { lime += k * ROAD.pavedLimestonePerKm; N += k * ROAD.laborNPerKm * (ROAD.pavedLaborFactor - 1); }
    if (c.road) continue;
    const f = (ROAD.terrainFactor[c.bank] || 1) * (c.forest ? ROAD.forestFactor : 1);
    N += k * ROAD.laborNPerKm * f;
    Q += k * ROAD.laborQPerKm * f;
    wood += k * ROAD.sawnWoodPerKm;
    tools += k * ROAD.toolsPerKm;
    if (c.terrain === 'river') { crossings++; N += ROAD.riverCrossing.N; Q += ROAD.riverCrossing.Q; wood += ROAD.riverCrossing.sawnWood; }
  }
  return {
    path, km, crossings,
    materials: Object.assign({ sawnWood: Math.ceil(wood), tools: Math.ceil(tools) }, lime ? { limestone: Math.ceil(lime) } : {}),
    labor: { N: { monthMen: Math.max(1, Math.ceil(N)), max: ROAD.maxWorkers.N }, Q: { monthMen: Math.max(1, Math.ceil(Q)), max: ROAD.maxWorkers.Q } },
  };
}

// Temps de trajet le long du tracé une fois la piste faite
function routeDaysWithRoad(path) {
  let t = 0;
  for (let i = 1; i < path.length; i++) {
    const a = cellAt(path[i - 1][0], path[i - 1][1]), b = cellAt(path[i][0], path[i][1]);
    t += (roadCross(a) + roadCross(b)) / 2 * (stepKm(path[i - 1], path[i]) / MAP.cellKm);
  }
  return t;
}

// Lancement : un sous-chantier par segment, lancés l'un après l'autre
function launchRoad(p) {
  if (!p.plan.length) return 'Aucun tracé possible jusqu’à la destination.';
  const n = p.plan.length;
  const from = p.from ? cellAt(p.from.x, p.from.y) : cellOf(portDepot());
  p.travelBefore = cartDays(from, cellAt(p.dest.x, p.dest.y));
  p.segments = p.plan.map((s, i) => {
    const seg = newProjectRecord({
      type: 'segment', parent: p.id, index: i, ministry: p.ministry, name: `${p.name}, segment ${i + 1}/${n}`, status: 'queued', paved: !!p.paved,
      path: s.path, km: s.km, crossings: s.crossings, x: s.path[0][0], y: s.path[0][1],
      materials: s.materials, labor: s.labor,
    });
    state.projects.push(seg);
    return seg.id;
  });
  const err = launchProject(projectById(p.segments[0]));
  if (err) {
    state.projects = state.projects.filter(x => x.parent !== p.id);
    p.segments = [];
    return err;
  }
  p.status = 'active';
  p.startDay = state.day;
  updateRoad(p);
  const msg = `Lancement de la ${p.paved ? 'route empierrée' : 'piste'} de ${cellName(from)} à ${cellName(p.dest)} : ${fmt(p.plan.reduce((s, x) => s + x.km, 0))} km en ${n} segments.`;
  p.history.unshift({ day: state.day, msg });
  addLog(`${p.name} : ${msg}`);
  return null;
}


// Le camp et le dépôt du segment suivent le front des travaux
function moveFront(p, d) {
  const i = Math.min(p.path.length - 1, Math.floor(p.progress * (p.path.length - 1) + 1e-9));
  const [x, y] = p.path[i];
  p.x = d.x = x;
  p.y = d.y = y;
  if (p.camp) p.camp.water = !hasFreshWater(cellAt(x, y));
}

// Segment achevé : la piste existe, les trajets raccourcissent, la fin du segment devient une étape
function finishSegment(p) {
  for (const [x, y] of p.path) { const c = cellAt(x, y); c.road = true; if (p.paved) { c.paved = true; c.condition = 1; } }
  const [ex, ey] = p.path[p.path.length - 1];
  p.x = ex;
  p.y = ey;
  if (!state.stages.some(s => s.x === ex && s.y === ey)) state.stages.push({ x: ex, y: ey, n: state.stages.length + 1 });
  afterMapChange();
}

// Avancement de la piste entière, lancement du segment suivant, ETA
function updateRoad(r) {
  const segs = r.segments.map(projectById);
  const weight = s => s.labor.N.monthMen + s.labor.Q.monthMen;
  r.progress = segs.reduce((t, s) => t + s.progress * weight(s), 0) / segs.reduce((t, s) => t + weight(s), 0);
  let active = segs.find(s => s.status === 'active');
  const next = segs.find(s => s.status === 'queued');
  r.blockers = [];
  if (!active && next) {
    const err = launchProject(next);
    if (err) r.blockers = [`segment ${next.index + 1} en attente : ${err}`];
    else active = next;
  }
  if (active) r.blockers = active.blockers;
  r.working = !!(active && active.working);
  if (segs.every(s => s.status === 'done')) {
    r.status = 'done';
    r.endDay = r.eta = state.day;
    const from = r.from ? cellAt(r.from.x, r.from.y) : cellOf(portDepot());
    const after = cartDays(from, cellAt(r.dest.x, r.dest.y));
    const msg = `${r.paved ? 'Route empierrée' : 'Piste'} achevée. En charrette, de ${cellName(from)} à ${cellName(r.dest)} : ${formatTravel(r.travelBefore)} avant, ${formatTravel(after)} maintenant, et ${fmt(cartLoad(from, cellAt(r.dest.x, r.dest.y)))} t par charrette.`;
    r.history.unshift({ day: state.day, msg });
    addLog(`${r.name} : ${msg}`);
    return;
  }
  const queuedWeeks = segs.filter(s => s.status === 'queued').reduce((t, s) => t + projectPlan(s).minWeeks, 0);
  r.eta = active && active.eta ? active.eta + Math.ceil(queuedWeeks) * 7 : null;
  r.etaReason = active ? active.etaReason : r.blockers[0] || null;
}

// PIB : somme des valeurs ajoutées produites dans la semaine, aux prix du marché (optique de la production).
// Valeur ajoutée = production moins consommations intermédiaires, par branche :
// - exploitations (entreprises publiques et sociétés privées) : production valorisée au prix du marché, vendue ou non,
//   moins intrants, transport et usure des outils ;
// - indépendants : leur revenu (cultures vivrières et petits métiers, sans intrants comptés) ;
// - construction : salaires des ouvriers sur les chantiers (les matériaux sont des consommations intermédiaires) ;
// - services publics : fonctionnement des ministères, évalué au coût (administration, police, dockers, charroi, corps au repos) ;
// - commerce : marge des commerçants et de la Société de distribution ;
// - logement : loyers payés par les ménages ;
// - impôts sur les produits : douane et droit de sortie (passage du prix de base au prix du marché).
const GDP_PARTS = { production: 'Sites de production (primaire et secondaire)', independents: 'Indépendants', construction: 'Construction', publicServices: 'Services publics',
  trade: 'Commerce', transport: 'Transport privé (charroi, cabotage)', housing: 'Logement', taxes: 'Impôts sur les produits' };
const GDP_INCOME = { wages: 'Salaires reçus', mixed: 'Revenu des indépendants (en nature et en monnaie)', surplus: 'Excédent des entreprises',
  margins: 'Marges des commerçants et de la Société', rents: 'Loyers et services privés', taxes: 'Impôts sur les produits' };
// PIB de la semaine, par deux chemins :
// – production : somme des valeurs ajoutées (production au prix du marché moins les achats d'intrants, de transport et d'outils ;
//   salaires des chantiers ; services publics au coût ; marges ; loyers ; transport privé), plus les impôts sur les produits ;
// – revenus : salaires réellement reçus + loyers et services + excédent des entreprises + marges + revenu des indépendants + impôts.
// L'écart vient des salaires dus mais pas encore payés (arriérés) ou payés en retard.
function gdpWeek() {
  const prod = [...Object.values(state.enterprises), ...(state.firms || [])];
  const a = state.lastWeek || {}, hh = state.hh || {}, F = state.lastWk || {};
  const va = e => (e.week.valued || 0) - (e.week.inputs || 0) - (e.week.transport || 0) - (e.week.wear || 0);
  const indep = (hh.independent || 0) + (hh.kindValue || 0);
  const sndMargin = Math.max(0, state.snd.week.sales - state.snd.week.cogs);
  const taxes = (a.customs || 0) + (a.exportDuty || 0) + (a.quay || 0);
  const services = (F.hh_services || 0) + (F.hh_rent || 0); // loyers, charroi des ménages, cabotage
  const rent = F.hh_rent || 0;
  const parts = {
    production: prod.reduce((t, e) => t + va(e), 0),
    independents: indep,
    construction: (a.works || 0) + (F.privateBuildWages || 0),
    publicServices: (a.opex || 0) + (a.other || 0),
    trade: (hh.traderMargin || 0) + sndMargin,
    transport: Math.max(0, services - rent) + (state.snt && state.snt.lastWeek ? state.snt.lastWeek.revenue : 0),
    housing: rent,
    taxes,
  };
  const income = {
    wages: F.hh_wages || 0,
    mixed: indep,
    surplus: prod.reduce((t, e) => t + va(e) - (e.week.wages || 0), 0) + (state.snt && state.snt.lastWeek ? state.snt.lastWeek.revenue - state.snt.lastWeek.wages : 0),
    margins: (hh.traderMargin || 0) + sndMargin,
    rents: services,
    taxes,
  };
  const sum = o => Object.values(o).reduce((t, v) => t + v, 0);
  return { parts, total: sum(parts), income, totalIncome: sum(income) };
}
// PIB du mois : les quatre dernières semaines ramenées au mois ; PIB annuel : les 52 dernières semaines (annualisé avant un an)
function gdpSum(weeks, key = 'gdp') {
  const h = state.history.slice(-weeks).filter(r => r[key] !== undefined);
  if (!h.length) return 0;
  const t = h.reduce((s, r) => s + r[key], 0);
  return h.length >= weeks ? t : t / h.length * weeks;
}
const gdpMonth = (key = 'gdp') => gdpSum(4, key) / 4 * WEEKS_PER_MONTH;
const gdpYear = (key = 'gdp') => gdpSum(WEEKS_PER_YEAR, key);
// PIB par année fiscale (l'année civile) : l'année close, l'année en cours à ce jour, la même période l'an dernier,
// et la projection de l'année en cours (l'année close × la croissance à période égale ; la première année, annualisée).
// Glissement annuel : les 12 derniers mois face aux 12 mois d'avant.
function gdpFiscal() {
  const yearOfRec = r => dateOf(r.day - 1).getUTCFullYear();
  const startOf = y => Math.round((Date.UTC(y, 0, 1) - Date.UTC(START.year, 0, 1)) / 864e5);
  const h = state.history.filter(r => r.gdp !== undefined);
  const year = dateOf(Math.max(0, state.day - 1)).getUTCFullYear(), doy = state.day - startOf(year);
  const cur = h.filter(r => yearOfRec(r) === year), prev = h.filter(r => yearOfRec(r) === year - 1);
  const sum = xs => xs.reduce((t, r) => t + r.gdp, 0);
  const ytd = sum(cur);
  // l'année close n'est connue que si toutes ses semaines sont dans l'historique (la première année démarre en janvier)
  const prevComplete = prev.length >= WEEKS_PER_YEAR - 1 || (prev.length && year - 1 === START.year);
  const prevTotal = prevComplete ? sum(prev) : null;
  const prevSame = prevComplete ? sum(prev.filter(r => r.day - startOf(year - 1) <= doy)) : null;
  const growth = prevSame > 0 && cur.length ? ytd / prevSame - 1 : null;
  const projection = growth !== null ? prevTotal * (1 + growth) : cur.length ? ytd / cur.length * WEEKS_PER_YEAR : 0;
  const last = h.slice(-WEEKS_PER_YEAR), before = h.slice(-2 * WEEKS_PER_YEAR, -WEEKS_PER_YEAR);
  const yoy = before.length >= WEEKS_PER_YEAR ? sum(last) / (sum(before) || 1) - 1 : null;
  return { year, ytd, weeks: cur.length, prevTotal, prevSame, growth, projection, yoy };
}
// Dette publique : obligations, crédit de trésorerie, prêts étrangers, arriérés et pénalités dues
const publicDebt = () => state.debt.bonds.reduce((t, b) => t + b.principal, 0) + activeLoans().reduce((t, l) => t + l.principal + l.arrears, 0)
  + (state.arrears || 0) + (state.penaltiesDue || 0);
// Projection du budget sur cinq ans, si rien ne change : recettes propres et fonctionnement au rythme actuel,
// dotation selon le calendrier de la commission (elle baisse, puis s'arrête), investissements engagés (reste à payer des
// chantiers publics en cours, réparti jusqu'à leur ETA), échéances de la dette. Renvoie les années et la première en difficulté.
function budgetProjection(years = 5) {
  const a = weeklyAccounts();
  const own = a.own * WEEKS_PER_YEAR, opex = (a.opex + a.interest) * WEEKS_PER_YEAR;
  const idleStaff = Math.max(0, a.works - (state.weekWages || 0)) * WEEKS_PER_YEAR; // personnel de chantier en attente : en capital
  const y0 = gameDate().getUTCFullYear();
  const startDay = state.day;
  const yearEnd = y => Math.round((Date.UTC(y + 1, 0, 1) - Date.UTC(START.year, 0, 1)) / 86400000);
  const rows = [];
  for (let i = 0; i < years; i++) rows.push({ year: y0 + i, own: 0, endowment: 0, opex: 0, invest: 0, debt: 0, from: i ? yearEnd(y0 + i - 1) : startDay, to: yearEnd(y0 + i) });
  for (const r of rows) {
    const share = (r.to - r.from) / 365.25;          // la première année n'est comptée que pour ce qui reste
    const mYear = r.year - START.year + 1;
    const tier = ENDOWMENT.find(e => mYear <= e.upToYear);
    r.own = own * share;
    r.endowment = (tier ? tier.amount : 0) * share;
    r.opex = opex * share;
    r.invest += idleStaff * share;
    // Prêts étrangers : mensualités tant qu'il en reste
    for (const l of activeLoans()) {
      const endDay = state.day + l.monthsLeft * 30.44;
      r.debt += l.monthly * Math.max(0, Math.min(r.to, endDay) - r.from) / 30.44;
    }
    // Obligations et crédit de trésorerie arrivant à échéance
    for (const b of state.debt.bonds) if (b.maturityDay > r.from && b.maturityDay <= r.to) r.debt += b.principal;
  }
  // Investissements engagés : reste à payer des chantiers publics, réparti jusqu'à leur ETA
  for (const p of state.projects) {
    if (p.private || p.entType || !['active', 'queued'].includes(p.status) || p.type === 'segment') continue;
    let left;
    if (p.type === 'road') left = projectPlan(p).total - p.segments.map(projectById).filter(Boolean).reduce((t, x) => t + (x.spent || 0), 0);
    else left = projectPlan(p).total - (p.spent || 0);
    if (!(left > 0)) continue;
    const end = Math.max(startDay + 7, p.eta || startDay + projectPlan(p).minWeeks * 7);
    for (const r of rows) r.invest += left * Math.max(0, Math.min(r.to, end) - Math.max(r.from, startDay)) / (end - startDay);
  }
  let cash = state.treasury, trouble = null;
  for (const r of rows) {
    r.balance = r.own + r.endowment - r.opex - r.invest - r.debt;
    cash += r.balance;
    r.cash = cash;
    if (trouble === null && cash < 0) trouble = r.year;
  }
  return { rows, trouble };
}
// Dépenses publiques des 52 dernières semaines (fonctionnement, chantiers, achats, importations, intérêts…), annualisées avant un an
const publicSpendingYear = () => gdpSum(WEEKS_PER_YEAR, 'expenses');
// Une ligne de statistiques par semaine (Institut des statistiques)
// Parts du chômage (en taux) dues au chômage technique (ateliers sans intrants) et au corps des ouvriers sans chantier
// (inscrits en attente d'un chantier, sans salaire, et renvoyés)
function unemploymentParts() {
  const h = state.hh;
  if (!h || !h.actives) return { unempTech: 0, unempLayoff: 0 };
  const sum = o => Object.values(o || {}).reduce((t, n) => t + n, 0);
  const tech = Math.min(sum(state.techIdle), h.unemployed);
  const layoff = Math.min(sum(state.corpsRecall) + Object.keys(state.corps).reduce((t, q) => t + corpsIdle(q), 0), Math.max(0, h.unemployed - tech));
  return { unempTech: tech / h.actives, unempLayoff: layoff / h.actives };
}
// Vues du PIB de la semaine : public / privé, par secteur (avec les entités), par emploi, par ministère de tutelle
const siteMinistry = t => (Object.keys(DIRECTIONS).find(m => DIRECTIONS[m].some(d => (d.sites || []).includes(t)))) || 'industry';
function gdpViews(gdp) {
  const a = state.lastWeek || {}, hh = state.hh || {}, F = state.lastWk || {};
  const va = e => (e.week.valued || 0) - (e.week.inputs || 0) - (e.week.transport || 0) - (e.week.wear || 0);
  const E = [];
  // ptype, product : le type de produit (GDP_PRODUCT_TYPES) et le produit dans ce type (vue par produit)
  const add = (name, value, sector, owner, ministry, ptype, product) => { if (Math.abs(value) > 1e-6) E.push({ name, value, sector, owner, ministry, ptype, product: product || name }); };
  const siteType = t => Object.keys(GDP_PRODUCT_TYPES).find(k => (GDP_PRODUCT_TYPES[k].sites || []).includes(t)) || 'materials';
  const siteGood = t => GOODS[FACILITIES[t].output].name;
  for (const t in state.enterprises) add(ENTERPRISES[t].name, va(state.enterprises[t]), SITE_SECTOR[t] || 'secondary', 'public', siteMinistry(t), siteType(t), siteGood(t));
  for (const x of state.firms || []) if (!x.closed) add(x.name, va(x), SITE_SECTOR[x.type] || 'secondary', 'private', siteMinistry(x.type), siteType(x.type), siteGood(x.type));
  add('Indépendants (cultures vivrières)', (hh.independent || 0) + (hh.kindValue || 0), 'primary', 'private', 'agriculture', 'food', 'Vivres des indépendants');
  add('Chantiers de l’État', a.works || 0, 'secondary', 'public', 'works', 'construction'); // personnel de chantier compris
  add('Chantiers privés', F.privateBuildWages || 0, 'secondary', 'private', 'works', 'construction');
  // Services publics au coût, répartis par ministère selon leur fonctionnement
  const opex = (a.opex || 0) + (a.other || 0), need = Object.keys(MINISTRY_OPEX).reduce((t, id) => t + opexRunning(id), 0);
  for (const id of Object.keys(MINISTRY_OPEX)) if (need > 0) add(`Services publics : ${bureauName(id)}`, opex * opexRunning(id) / need, 'tertiary', 'public', id, 'publicServices', bureauName(id));
  add('Commerçants (marges)', hh.traderMargin || 0, 'tertiary', 'private', 'commerce', 'trade');
  add(DISTRIBUTION.name, Math.max(0, state.snd.week.sales - state.snd.week.cogs), 'tertiary', 'public', 'commerce', 'trade');
  const services = (F.hh_services || 0) + (F.hh_rent || 0), rent = F.hh_rent || 0;
  add('Charroi et cabotage privés', Math.max(0, services - rent), 'tertiary', 'private', 'transport', 'trade');
  if (state.snt && state.snt.lastWeek) add('Société nationale de transport', state.snt.lastWeek.revenue || 0, 'tertiary', 'public', 'transport', 'trade');
  add('Logement (loyers)', rent, 'tertiary', 'private', 'interior', 'housing', 'Loyers');
  add('Douane, droit de sortie, droits de quai', gdp.parts.taxes || 0, 'taxes', 'public', 'finance', 'taxes');
  const sum = f => E.filter(f).reduce((t, e) => t + e.value, 0);
  const sectors = {}, ministries = {}, products = {};
  for (const e of E) {
    const s = sectors[e.sector] = sectors[e.sector] || { total: 0, items: [] };
    s.total += e.value; s.items.push([e.name, e.value]);
    ministries[e.ministry] = (ministries[e.ministry] || 0) + e.value;
    // Par produit : les producteurs publics et privés d'un même bien s'additionnent
    const p = products[e.ptype] = products[e.ptype] || { total: 0, items: {} };
    p.total += e.value; p.items[e.product] = (p.items[e.product] || 0) + e.value;
  }
  // Impôts sur les produits : un produit par impôt
  if (products.taxes) products.taxes.items = { 'Douane': a.customs || 0, 'Droit de sortie': a.exportDuty || 0, 'Droits de quai': a.quay || 0 };
  // Emplois : où va la production (approximation, l'écart est affiché)
  const ext = state.ext || { in: {}, out: {} }, prev = state.gdpExtPrev || { x: ext.in.exports || 0, m: ext.out.imports || 0 };
  const exportsW = (ext.in.exports || 0) - prev.x, importsW = (ext.out.imports || 0) - prev.m;
  state.gdpExtPrev = { x: ext.in.exports || 0, m: ext.out.imports || 0 };
  const sp = hh.spent || {};
  const uses = {
    current: (sp.food || 0) + (sp.energy || 0) + (sp.goods || 0) + (sp.mobility || 0) + (sp.rent || 0) + (a.opex || 0) + (a.other || 0),
    capital: (a.works || 0) + (a.stateBuys || 0),
    interest: a.interest || 0,
    investment: F.privateBuildWages || 0,
    netExports: exportsW - importsW,
  };
  return { owner: { public: sum(e => e.owner === 'public'), private: sum(e => e.owner === 'private') }, sectors, ministries, products, uses, total: sum(() => true) };
}
function recordStats() {
  const gdp = gdpWeek();
  state.gdpParts = gdp.parts;
  state.gdpIncome = gdp.income;
  state.gdpViews = gdpViews(gdp);
  constructionRecord(gdp);
  { // vues du PIB additionnées sur l'année (rapport annuel), à la même date que le relevé
    const y = yearOfRecord({ day: state.day });
    if (!state.yearViews || state.yearViews.year !== y) state.yearViews = { year: y, views: null };
    state.yearViews.views = sumInto(state.yearViews.views, JSON.parse(JSON.stringify(state.gdpViews)));
  }
  const stockT = state.depots.reduce((s, d) => s + Object.entries(d.stock).reduce((t, [g, q]) => t + q * GOODS[g].tons, 0), 0);
  const used = state.projects.filter(p => p.status === 'active').reduce((s, p) => s + Object.values(p.workers).reduce((a, n) => a + n, 0), 0);
  const a = state.lastWeek;
  state.history.push({
    day: state.day, treasury: state.treasury, net: a.net, imports: a.imports, exports: a.exports, wages: a.works, expenses: a.expenses, recurring: a.recurring,
    debt: state.debt.bonds.reduce((s, b) => s + b.principal, 0), reserve: state.debt.reserve,
    capex: (a.works || 0) + (a.imports || 0) + (a.other || 0) + (a.stateBuys || 0) + (a.capital || 0) + (a.advances || 0), borrowed: a.borrowed || 0,
    customs: a.customs, own: a.own, endow: a.endowment, unemployment: unemploymentRate(), ...unemploymentParts(), precarious: state.hh && state.hh.housing ? state.hh.housing.total : 0, food: state.hh ? state.hh.coverage : 1, income: state.hh ? state.hh.income : 0,
    goldOut: a.goldOut, goldIn: a.goldIn, entCash: Object.values(state.enterprises).reduce((s, e) => s + e.cash, 0) + state.snd.cash,
    pop: Math.round(totalPopulation()), coverage: coverageShare(), stockT, workers: used,
    sea: state.ships.reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0),
    gdp: gdp.total, gdpIncome: gdp.totalIncome,
  });
  // L'historique ne sert qu'aux séries affichées : 4 décimales suffisent, et la sauvegarde reste légère
  const h = state.history[state.history.length - 1];
  for (const k in h) if (typeof h[k] === 'number') h[k] = Math.round(h[k] * 1e4) / 1e4;
  if (state.history.length > 520) state.history.shift();
}

// 2. Les navires arrivés mouillent devant le port
function advanceShips() {
  for (const s of state.ships) {
    if (s.status !== 'sea' || state.day < s.arriveDay) continue;
    if (s.land) {
      // Caravane : elle décharge au poste frontière (sans quai), ou attend que la route rouvre
      const d = borderDepot();
      if (!d) continue;
      if (s.owner === 'private') state.market.stock[s.good] = (state.market.stock[s.good] || 0) + s.qty;
      else if (s.forTraders) tradersReceive(s, s.qty);
      else { d.stock[s.good] = (d.stock[s.good] || 0) + s.qty; sndReceive(s.good, s.qty, s.unitCost || importParity(s.good)); }
      s.status = 'done';
      if (s.owner !== 'private') addLog(`${s.name} arrive au poste frontière avec ${cargo(s.good, s.qty)}.`);
      if (s.supplierKey) recordSupplierDelay(s);
      continue;
    }
    s.status = 'anchor';
    if (s.owner !== 'private') addLog(`Le navire ${s.name} mouille devant ${depotById(s.portId || state.port.depotId).name} avec ${cargo(s.good, s.qty)}.`);
  }
  state.ships = state.ships.filter(s => s.status !== 'done');
}

// 3. Déchargement dans la limite de la capacité du port, navires servis dans l'ordre d'arrivée
// Un bien manque-t-il sur un chantier en cours (ni sur place, ni en route) ?
function blocksASite(g) {
  return state.projects.some(p => {
    if (p.status !== 'active' || !p.materials || !(g in p.materials) || p.consumed[g] >= p.materials[g] - 1e-6) return false;
    const d = depotById(p.depotId);
    return d && (d.stock[g] || 0) + incomingTo(d, g) + commissionCover(p, g) < 1;
  });
}

// Fourniture régulière (contrat d'achat) : le délai de déchargement d'une cargaison, gardé pour la régularité du fournisseur
function recordSupplierDelay(s) {
  const [country, g] = s.supplierKey.split('|');
  const c = (state.suppliers[country] || {})[g];
  if (!c) return;
  const delay = Math.max(0, state.day - s.arriveDay);
  c.delayHist = [delay, ...(c.delayHist || [])].slice(0, RENEWAL.supplierDelayHist);
  if (delay > RENEWAL.supplierDelayOkDays) addLog(`${s.name} (fourniture de ${MARKETS[country].name}) : déchargé avec ${fmt(delay)} jours de retard sur l’arrivée prévue.`);
}
function unloadPort() {
  for (const P of allPorts()) unloadAt(P);
  state.ships = state.ships.filter(s => s.status !== 'done');
}
function unloadAt(P) {
  P.full = false;
  let cap = quayCapacity(P);
  const port = depotById(P.depotId);
  let room = Math.max(0, capacityOf(port) - stockTons(port)); // un entrepôt de port plein : les navires attendent au mouillage
  // Priorité : ce qui bloque un chantier, puis les équipes, les charrettes et les vivres des commerçants, puis les petites cargaisons
  const rank = s => commissionShip(s) ? 0 : (blocksASite(s.good) && s.owner !== 'private' && !s.forTraders ? 0 : GOODS[s.good].migrants || GOODS[s.good].fleet || ((s.owner === 'private' || s.forTraders) && s.good === 'food') ? 1 : 2) * 1e6 + s.qty * GOODS[s.good].tons;
  const queue = state.ships.filter(s => s.status === 'anchor' && (s.portId || state.port.depotId) === P.depotId).sort((a, b) => rank(a) - rank(b));
  for (const s of queue) {
    if (cap <= 1e-9) break;
    if (commissionShip(s)) { cap -= unloadCommission(s, cap); continue; }
    const g = GOODS[s.good];
    const whole = g.fleet || g.migrants; // une charrette ou une personne débarque entière
    const stored = !whole && s.owner !== 'private'; // la commande des commerçants entre aussi au stock du port (tradersReceive)
    const limit = stored ? Math.min(cap, room) : cap;
    const n = Math.min(s.qty, whole ? Math.floor(limit / g.tons) : limit / g.tons);
    if (n <= 0) { if (stored && room <= 1e-9) P.full = true; continue; }
    s.qty -= n;
    cap -= n * g.tons;
    if (stored) room -= n * g.tons;
    // Droit de quai, payé par le propriétaire de la cargaison (l'État se le paie à lui-même)
    flow('quay', n * g.tons * TRADE_TAX.quayPerTon);
    if (s.owner === 'state') flow('quayState', n * g.tons * TRADE_TAX.quayPerTon);
    if (s.owner === 'snd') { state.snd.cash -= n * g.tons * TRADE_TAX.quayPerTon; bookAdd(state.snd, 'quay', n * g.tons * TRADE_TAX.quayPerTon); } // la Société paie son droit de quai
    if (s.owner === 'private') state.traders.cash -= n * g.tons * TRADE_TAX.quayPerTon; // les commerçants paient le leur
    if (s.owner === 'snt') { state.snt.cash -= n * g.tons * TRADE_TAX.quayPerTon; bookAdd(state.snt, 'quay', n * g.tons * TRADE_TAX.quayPerTon); } // la société de transport aussi (ses charrettes)
    if (s.owner === 'private') state.market.stock[s.good] = (state.market.stock[s.good] || 0) + n;
    else if (s.forTraders) tradersReceive(s, n); // importé par la Société pour les commerçants : livré et facturé
    else if (g.fleet) { const w = depotById(s.forDepot) || port; w.carts = (w.carts || 0) + n; } // les charrettes rejoignent leur entrepôt
    else if (g.migrants) arrive(g.migrants, n, cellOf(port), s); // les passagers rejoignent leur groupe au port
    else { port.stock[s.good] = (port.stock[s.good] || 0) + n; sndReceive(s.good, n, s.unitCost || importParity(s.good)); }
    if (s.qty <= 1e-6) {
      s.status = 'done';
      if (s.owner !== 'private') addLog(`Le navire ${s.name} a fini de décharger.`);
      if (s.supplierKey) recordSupplierDelay(s);
    }
  }
  P.lastUnloadedT = quayCapacity(P) - cap;
}

// 4. Expédition par charrettes : chaque ordre prend les charrettes libres, dans l'ordre
function transportGoods() {
  // Chaque entrepôt a sa flotte (charretiers payés par le Commerce) ; un trajet prend les charrettes de son entrepôt
  const free = new Map(warehouses().map(w => [w.id, cartsInService(w)]));
  const short = new Set();
  for (const o of state.transports) {
    const from = depotById(o.from);
    const well = GOODS[o.good].well && from.id === state.port.depotId; // le puits du port ne tarit pas
    const available = well ? Infinity : from.stock[o.good] || 0;
    const want = Math.min(o.qty, available);
    if (want <= 1e-9) { o.blocked = `stock vide ${from.id === state.port.depotId ? 'au port' : 'à ' + from.name}, en attente d’arrivage`; continue; }
    // Entre deux ports, le cabotage par mer quand il revient moins cher que la charrette
    const toD = depotById(o.to);
    if (isPortDepot(from) && isPortDepot(toD) && CABOTAGE.freightPerTon < landCost(o.good, from, toD) / Math.max(1e-9, GOODS[o.good].tons)) {
      const cost = want * GOODS[o.good].tons * CABOTAGE.freightPerTon;
      if (!well) from.stock[o.good] = available - want;
      o.qty -= want;
      o.blocked = null;
      state.snd.cash -= cost; bookAdd(state.snd, 'cabotage', cost); // la Société paie le caboteur
      flow('cabotage', cost);
      toHH('profits', cost, 'services');      // revenu privé (patrons de barque)
      state.inTransit.push({ order: o.id, project: o.project, facility: o.facility, good: o.good, qty: want, total: o.total, to: o.to, arriveDay: state.day + CABOTAGE.weeks * 7, cabotage: true });
      continue;
    }
    // Les charrettes de l'entrepôt qui reçoit d'abord (il vient chercher), puis celles de l'entrepôt de départ
    const unitsPerCart = cartTonsPerWeek(o) / GOODS[o.good].tons;
    let sent = 0;
    const hs = haulersOf(o);
    for (const h of hs) {
      const f = free.get(h.id) || 0;
      if (f <= 1e-9) continue;
      const carts = Math.min(f, (want - sent) / unitsPerCart);
      sent += carts * unitsPerCart;
      free.set(h.id, f - carts);
      if (want - sent <= 1e-9) break;
    }
    if (sent <= 1e-9) {
      const h = hs[0];
      o.blocked = h.carts ? `toutes les charrettes de ${hs.map(x => x.name).join(' et de ')} sont occupées` : `${h.name} n’a aucune charrette (à affecter au Commerce)`;
      hs.forEach(x => short.add(x.id));
      continue;
    }
    if (!well) from.stock[o.good] = available - sent;
    o.qty -= sent;
    o.blocked = null;
    state.inTransit.push({ order: o.id, project: o.project, facility: o.facility, good: o.good, qty: sent, total: o.total, to: o.to, arriveDay: state.day + Math.ceil(tripDays(o)) });
    // Les autres trajets (logistique de l'État, collectes, livraisons de chantiers) : la Société de distribution paie la société de transport
    if (!o.facility && state.snt) { const fee = sent * landCost(o.good, from, depotById(o.to)); state.snd.cash -= fee; bookAdd(state.snd, 'transport', fee); sntBill(fee); }
  }
  for (const w of warehouses()) {
    w.cartsUsed = cartsInService(w) - (free.get(w.id) || 0);
    w.blockedWeeks = short.has(w.id) ? (w.blockedWeeks || 0) + 1 : 0;
  }
  state.cartsUsed = warehouses().reduce((s, w) => s + w.cartsUsed, 0);
  state.cartsBlockedWeeks = Math.max(0, ...warehouses().map(w => w.blockedWeeks));
  state.transports = state.transports.filter(o => o.qty > 1e-6);
}

// 7. Dépenses et recettes de la semaine, importations et dépenses ponctuelles comprises
function payAndCollect() {
  // Garantie activée : une part de la douane de la semaine va au prêteur, jusqu'à apurer les arriérés
  for (const l of (state.loans || []).filter(x => x.stage === 9 && !x.defaulted && x.arrears > 0 && x.guarantee.kind === 'customs')) {
    const seized = Math.min(l.arrears, (state.wk.customs || 0) * l.guarantee.share);
    l.arrears -= seized;
    flow('guaranteeSeized', seized);
    extOut('guarantee', seized);
  }
  const a = weeklyAccounts(state.wk, true);
  a.imports = state.pendingImports;
  a.other = state.pendingOther;                 // prospections, dossiers : payés à des équipes et fournisseurs du pays
  a.foreign = state.pendingForeign || 0;        // missions et passages subventionnés : payés à l'étranger
  a.exports = state.pendingExports;            // exportations du stock de l'État
  a.stateBuys = state.wk.stateBuys || 0;        // matériaux et vivres achetés aux entreprises publiques
  a.capital = state.pendingCapital;             // capital versé aux entreprises publiques
  a.subsidies = state.pendingSubsidies;
  a.advances = state.pendingAdvances || 0;          // avances aux entreprises publiques (prêts, hors dépenses récurrentes)
  a.advanceRepaid = state.wk.advanceRepaid || 0;    // remboursements des entreprises
  state.pendingImports = state.pendingOther = state.pendingForeign = state.pendingExports = state.pendingCapital = state.pendingSubsidies = state.pendingAdvances = 0;
  // Obligations arrivées à échéance : remboursement du principal
  a.repay = 0;
  state.debt.bonds = state.debt.bonds.filter(b => {
    if (state.day < b.maturityDay) return true;
    a.repay += b.principal;
    archive('bonds', b, 'remboursé');
    return false;
  });
  a.net += a.exports + a.advanceRepaid - a.imports - a.other - a.foreign - a.repay - a.stateBuys - a.capital - a.subsidies - a.advances;
  a.expenses = a.opex + a.works + a.interest + a.penalties + a.loanPaid + a.imports + a.other + a.foreign + a.repay + a.stateBuys + a.capital + a.subsidies + a.advances;
  // Dépenses récurrentes : fonctionnement, subventions aux entreprises publiques, intérêts (hors chantiers, achats, importations, capital, remboursements)
  a.recurring = a.opex + a.subsidies + a.interest + a.penalties + a.loanPaid;
  state.treasury += a.net;
  if (state.hh) state.hh.taxPending = false; // l'impôt de la semaine est encaissé
  // Où va l'argent du Trésor : salaires et achats de fonctionnement aux ménages ; intérêts et remboursements des obligations
  // et du crédit de trésorerie à l'épargne privée qui les a prêtés ; la dotation vient de l'étranger
  const toHouseholds = a.opex + a.works + a.other;
  toHH('wages', toHouseholds);
  state.debt.reserve += a.interest + a.repay;
  extIn('endowment', a.endowment);
  // Or : importations payées à l'étranger (État et commerçants), exportations encaissées
  a.goldOut = (state.wk.goldOutState || 0) + (state.wk.goldOutPrivate || 0);
  a.goldIn = state.wk.goldIn || 0;
  state.gold.outState += state.wk.goldOutState || 0;
  state.gold.outPrivate += state.wk.goldOutPrivate || 0;
  state.gold.in += a.goldIn;
  a.borrowed = state.wk.loanIn || 0; // prêts bilatéraux encaissés cette semaine
  // Pénalités commerciales dues : charge courante (le crédit de trésorerie peut la financer) ; ce que rien ne finance reste dû au partenaire
  const due = state.penaltiesDue || 0;
  state.treasury -= due;
  a.penalties = due;
  financeDeficit(a);
  const unpaidPen = Math.min(due, Math.max(0, -state.treasury));
  state.treasury += unpaidPen;
  state.penaltiesDue = unpaidPen;
  a.penalties = due - unpaidPen;
  a.net -= a.penalties; a.expenses += a.penalties; a.recurring += a.penalties;
  extOut('penalties', a.penalties);
  if (unpaidPen > 1 && !state.penaltiesLateLogged) addLog(`Trésorerie vide : ${fmt(unpaidPen)} de pénalités commerciales restent dues aux partenaires.`);
  state.penaltiesLateLogged = unpaidPen > 1;
  // Rien ne finance le reste du trou : les salaires et achats de fonctionnement de la semaine restent dus (arriérés).
  // Pas de solde négatif sans contrepartie : ce que le Trésor ne peut pas payer, les ménages ne le reçoivent pas.
  a.arrearsNew = a.arrearsPaid = 0;
  if (state.treasury < 0) {
    const unpaid = Math.min(-state.treasury, Math.max(0, state.purse.wages));
    if (unpaid > 0) {
      if (!state.arrears) addLog(`Trésorerie vide : ${fmt(unpaid)} de salaires et de fonctionnement ne sont pas payés cette semaine (arriérés).`);
      toHH('wages', -unpaid);
      state.treasury += unpaid;
      state.arrears += unpaid;
      a.arrearsNew = unpaid;
    }
  } else if (state.arrears > 0) {
    const pay = Math.min(state.arrears, state.treasury);
    state.treasury -= pay;
    toHH('wages', pay);
    state.arrears -= pay;
    a.arrearsPaid = pay;
    if (state.arrears < 1) { state.arrears = 0; addLog('Les arriérés de salaires et de fonctionnement sont réglés.'); }
  }
  state.lastWeek = a;
  state.lastWk = state.wk;
  state.wk = {};       // les flux suivants (décisions du joueur entre deux semaines comprises) comptent pour la semaine qui vient
}

// ================= Audit de la monnaie =================
// Comptes en monnaie du pays : Trésor, entreprises publiques, Société de distribution, sociétés privées, commerçants,
// ménages (épargne thésaurisée, réserve privée, revenus reçus pas encore dépensés), propriétaires (bénéfices à verser).
// Les créances entre agents du pays (obligations, avances, prêts aux sociétés, arriérés) ne sont pas de la monnaie.
// Chaque mois : somme des comptes = somme du mois précédent + or entré − or sorti. Tout écart est une création
// (ou une destruction) de monnaie : il s'affiche aux Finances et dans la console, avec l'étape de la semaine où il apparaît.
const EXT_LABELS = {
  endowment: 'Dotation de la commission', exports: 'Exportations', loans: 'Prêts étrangers reçus', immigrants: 'Épargne apportée par les immigrants',
  imports: 'Importations (État, Société, commerçants)', loanPaid: 'Prêts étrangers remboursés (principal)', loanInterest: 'Intérêts payés à l’étranger',
  penalties: 'Pénalités commerciales', guarantee: 'Douane saisie par un prêteur', foreign: 'Missions et passages subventionnés',
  departures: 'Épargne emportée au départ', remittances: 'Envois des travailleurs sous contrat',
};
const AUDIT_STEPS = {
  between: 'Décisions du joueur entre deux semaines (commandes, dossiers, prêts, recapitalisations)',
  openScheduledAdmin: 'Ouverture des bureaux', updateDistricts: 'Districts', updateLabor: 'Marché du travail', advanceShips: 'Navires en mer',
  immigrate: 'Immigration (épargne apportée ou emportée)', progressMissions: 'Missions (frais à l’étranger)', merchantsWeek: 'Commerçants (places, réassort)', landWeek: 'Espace (forêt, poisson, terres)', negotiationAnswers: 'Réponses des négociations', foreignVisits: 'Missions étrangères',
  roadsWeek: 'Entretien des routes', unloadPort: 'Déchargement (droits de quai)', logistics: 'Logistique, importations et exportations',
  transportGoods: 'Charroi et cabotage', transportWeek: 'Société nationale de transport (salaires, charrettes)', produce: 'Production (salaires, intrants, charroi des entreprises)',
  households: 'Ménages et commerçants (revenus, panier, impôt, importations privées)', vacancies: 'Postes vacants',
  housingWeek: 'Logement (achats de bois par les ménages, abris du quai)',
  researchWeek: 'Recherche (programmes, modernisation des sociétés privées)',
  workSites: 'Chantiers (salaires, matériaux, vivres des camps)', settleStateUse: 'Rapprochement des stocks',
  treasuryAdvances: 'Avances du Trésor aux entreprises', firmsOverdraft: 'Découverts des sociétés privées',
  payDividends: 'Fin de mois (dividendes, sociétés privées, prêts, contrats)', payAndCollect: 'Paiements du Trésor (recettes, dépenses, dette)',
};
function ensureMoneyState() {
  if (!state.traders) state.traders = { cash: 0, loan: 0 };
  if (!state.purse) state.purse = { wages: 0, profits: 0, indep: 0 };
  if (state.hoard === undefined) state.hoard = 0;
  if (state.ownersCash === undefined) state.ownersCash = 0;
  if (state.arrears === undefined) state.arrears = 0;
  // Rapports annuels (lot 5) : ils avaient pris le nom des comptes rendus des missions (state.reports), ce qui figeait la partie
  // à la première négociation ; ils passent sous state.yearReports
  if (state.reports && !Array.isArray(state.reports)) { state.yearReports = state.reports; state.reports = []; }
  if (state.tradePolicy && Object.keys(state.tradePolicy).some(k => GOODS[k])) {
    const old = state.tradePolicy, order = ['licence', 'open', 'capped', 'closed'], fams = {};
    for (const [g, p] of Object.entries(old)) {
      const f = GOODS[g] ? familyOf(g) : TRADE_FAMILIES[g] ? g : null;
      if (!f) continue;
      const P = fams[f] = fams[f] || {};
      if (p.regime && order.indexOf(p.regime) > order.indexOf(P.regime || 'licence')) P.regime = p.regime;
      if (p.duty != null) P.duty = Math.max(P.duty ?? 0, p.duty);
      if (p.safetyWeeks) P.safetyWeeks = Math.max(P.safetyWeeks || 0, p.safetyWeeks);
      if (p.cap && GOODS[g]) P.cap = (P.cap || 0) + p.cap * GOODS[g].importPrice;
    }
    state.tradePolicy = fams; state.policyMonth = {};
  }
  // Un quai sauvage achevé qui n'est plus un port (le port moderne bâti ailleurs l'effaçait) : il redevient un point d'arrivée.
  // S'il avait été bâti dans un entrepôt, il prend son propre dépôt : l'entrepôt reste un entrepôt
  for (const p of state.projects) {
    const e = (PROJECTS[p.type] || {}).effect;
    let d = depotById(p.depotId);
    if (p.status !== 'done' || !e || !e.jetty || !d || isPortDepot(d)) continue;
    if (d.warehouse) {
      const w = d, share = Math.floor((w.carts || 0) / 2); // le quai prend la moitié des charrettes de l'entrepôt dont il sort
      d = { id: state.nextId++, name: `Quai sauvage ${cellName(d)}`, x: d.x, y: d.y, stock: {}, carts: share };
      w.carts = (w.carts || 0) - share;
      state.depots.push(d);
      p.depotId = d.id;
    }
    d.warehouse = true; d.reserve = d.reserve || {}; d.carts = d.carts || 0;
    if (d.name === 'Plage de débarquement') d.name = `Quai sauvage ${cellName(d)}`;
    state.extraPorts = state.extraPorts || [];
    state.extraPorts.push({ depotId: d.id, level: 'jetty', unloadTPerWeek: e.jetty, anchorage: findAnchorage(state.cells, d), lastUnloadedT: 0, built: false, jetty: true });
  }
  // Entrepôts, bâtiments à part (parties antérieures) : chaque entrepôt payé redevient un bâtiment
  const restoreWarehouse = (d, p) => {
    p.whRestored = true;
    const n = warehouses().filter(w => w.x === d.x && w.y === d.y && !isPortDepot(w)).length;
    state.depots.push({ id: state.nextId++, name: `Entrepôt ${cellName(d)}${n ? ' ' + (n + 1) : ''}`, x: d.x, y: d.y, stock: {}, warehouse: true, reserve: {}, capacity: WAREHOUSE.capacityT, carts: 0 });
  };
  const whProjects = d => state.projects.filter(x => x.status === 'done' && !x.whRestored && x.depotId === d.id && ((PROJECTS[x.type] || {}).effect || {}).warehouse);
  for (const P of allPorts()) {
    const d = depotById(P.depotId);
    if (!d) continue;
    // Un site installé dans le dépôt d'un port passe dans le dépôt des sites de la case (le port est un lieu de transit)
    const sites = state.facilities.filter(f => f.depotId === d.id);
    if (sites.length) {
      let s = state.depots.find(x => x.x === d.x && x.y === d.y && !x.mobile && !x.warehouse);
      if (!s) { s = { id: state.nextId++, name: `Exploitations ${cellName(d)}`, x: d.x, y: d.y, stock: {} }; state.depots.push(s); }
      for (const f of sites) f.depotId = s.id;
    }
    // Un entrepôt bâti sur la case d'un port (annexe des docks) ou avalé par un quai bâti sur sa case redevient un bâtiment à part
    for (const p of whProjects(d)) { if (d.annexes > 0) d.annexes -= 1; restoreWarehouse(d, p); }
  }
  // Un site primaire installé dans le dépôt d'un entrepôt passe dans le dépôt des sites de la case : son tampon est à lui
  for (const w of warehouses().filter(x => !isPortDepot(x))) {
    const sites = state.facilities.filter(f => f.depotId === w.id && bufferedSite(f));
    if (!sites.length) continue;
    let s = state.depots.find(x => x.x === w.x && x.y === w.y && !x.mobile && !x.warehouse);
    if (!s) { s = { id: state.nextId++, name: `Exploitations ${cellName(w)}`, x: w.x, y: w.y, stock: {} }; state.depots.push(s); }
    for (const f of sites) f.depotId = s.id;
  }
  // Un entrepôt qui n'est pas un port : le premier entrepôt bâti est le dépôt lui-même, les suivants (sans effet autrefois,
  // ou annexes d'un quai effacé) deviennent des bâtiments à part
  for (const d of warehouses().filter(w => !isPortDepot(w))) {
    const list = whProjects(d);
    if (!list.length) continue;
    list[0].whRestored = true;
    for (const p of list.slice(1)) restoreWarehouse(d, p);
    delete d.annexes;
  }
  // Rapports annuels (lot 5) : une partie antérieure commence ses relevés au chargement (premier rapport partiel)
  if (state.books === undefined && state.day > 0) initBooks();
  if (state.reportBase === undefined && state.day > 0) { state.reportBase = enterpriseTotals(); state.reportPartialFrom = state.day; }
  // Correctifs avant la v3 (lot 2) : l'ancien arrêt par ministère devient une suspension faute de fonds, chantier par chantier
  if (state.suspended) {
    for (const id of state.suspended) for (const p of state.projects) if (p.ministry === id && p.status === 'active' && p.type !== 'road' && !selfBuilt(p)) holdProject(p, 'treasury', 'Trésor vide');
    delete state.suspended;
  }
  if (state.pendingForeign === undefined) state.pendingForeign = 0;
  if (!state.ext) state.ext = { in: {}, out: {} };
  // Mise à jour « qualité de vie » : personnel de chantier embauché, renvoyés rappelables, licences, chômage technique
  if (!state.corpsStaff) state.corpsStaff = Object.fromEntries(Object.keys(state.corps).map(q => [q, state.corps[q]]));
  if (!state.corpsRecall) state.corpsRecall = {};
  if (!state.licenses) state.licenses = [];
  if (!state.techIdle) state.techIdle = {};
  for (const x of state.firms || []) if (x.closed) { const f = facilityById(x.facilityId); if (f && !f.ruin) f.ruin = { since: state.day, firmName: x.name }; }
  // Patch 2, lot 6 (ajout) : les sites publics d'une partie antérieure reçoivent leur effectif de départ comme minimum
  for (const f of state.facilities) if (!f.firm && f.staffMin === undefined) f.staffMin = 0;
  // Phase 2 : gisements déjà reconnus, taille des gisements, sièges des ministères hérités d'une partie antérieure
  for (const c of state.cells) {
    if (c.surveyed && c.deposit && !c.found) { c.found = c.deposit; c.studied = true; }
    if (c.deposit && !c.depositSize) c.depositSize = depositSizeOf(state.seed, c);
    if (c.found && !c.foundSize) c.foundSize = c.depositSize;
  }
  // Patch 2, lot 3 : les prospections en cours d'une partie antérieure passent à l'équipe permanente
  {
    const P = prospectState();
    for (const s of state.surveys || []) {
      const c = cellAt(s.x, s.y);
      if (!c) continue;
      if (s.kind === 'recon') {
        const cells = zoneOf(c).filter(z => !z.reconned);
        if (cells.length) P.campaigns.push({ id: state.nextId++, name: `autour de ${cellName(c)} (rayon 1)`, x: c.x, y: c.y, radius: 1, district: null, target: null,
          cells: cells.map(z => idx(z.x, z.y)), done: 0, acc: 0, status: 'active', startDay: s.startDay || state.day, spent: s.cost || 0, teamWeeks: 0, hints: 0, strong: 0, why: null });
      } else if (!P.studies.some(x => x.x === c.x && x.y === c.y)) {
        const weeks = Math.max(1, Math.ceil(((s.doneDay || state.day) - state.day) / 7));
        P.studies.push({ id: state.nextId++, x: c.x, y: c.y, weeks, weeksDone: 0, cost: 0, spent: s.cost || 0, startDay: s.startDay || state.day, why: null }); // déjà payée
      }
    }
    if ((state.surveys || []).length) P.teams = Math.max(P.teams || 0, state.surveys.length);
    delete state.surveys;
  }
  for (const d of state.depots || []) if (d.carts) d.carts = Math.round(d.carts);
  // Phase 6 : la société de transport reprend les charrettes d'une partie antérieure (capital versé par le Trésor)
  if (!state.snt && state.depots) { const c = createTransportCompany(); state.treasury -= c; }
  ensureLeaders();
  // Phase 3 : les logements d'une partie antérieure deviennent des places bâties (capitale, puis bourgs à hauteur de leurs habitants)
  if (!state.places) {
    state.places = { [idx(state.landing.x, state.landing.y)]: HOUSING.capitalStart };
    for (const t of state.towns) { const c = cellAt(t.x, t.y); const i = idx(c.x, c.y); state.places[i] = Math.max(state.places[i] || 0, Math.min(t.housing, c.pop)); }
  }
  if (!state.audit) {
    state.audit = { rows: [], steps: {}, month: gameDate().getUTCMonth(), lastM: 0, lastE: 0, start: null, weekGap: 0, totalGap: 0 };
    const m = moneyEffective(), e = extNet();
    Object.assign(state.audit, { lastM: m, lastE: e, start: { m, e, ...extTotals(), inK: { ...state.ext.in }, outK: { ...state.ext.out } } });
  }
}
const extIn = (k, v) => { if (v) state.ext.in[k] = (state.ext.in[k] || 0) + v; };
const extOut = (k, v) => { if (v) state.ext.out[k] = (state.ext.out[k] || 0) + v; };
const extTotals = () => ({ inT: Object.values(state.ext.in).reduce((t, v) => t + v, 0), outT: Object.values(state.ext.out).reduce((t, v) => t + v, 0) });
const extNet = () => { const x = extTotals(); return x.inT - x.outT; };
function moneyAccounts() {
  const P = state.purse || {};
  return {
    treasury: state.treasury,
    enterprises: Object.values(state.enterprises).reduce((t, e) => t + e.cash, 0),
    snd: state.snd.cash,
    snt: state.snt ? state.snt.cash : 0,
    firms: (state.firms || []).reduce((t, x) => t + x.cash, 0),
    traders: ((state.traders || {}).cash || 0) + (state.merchants || []).reduce((t, x) => t + x.cash, 0)
      + Object.values(state.markets || {}).reduce((t, m) => t + m.queue.reduce((s, c) => s + c.cash, 0), 0),
    households: (state.hoard || 0) + state.debt.reserve + (P.wages || 0) + (P.profits || 0) + (P.indep || 0) + (state.housingPurse || 0),
    owners: state.ownersCash || 0,
  };
}
const MONEY_LABELS = { treasury: 'Trésor', enterprises: 'Entreprises publiques', snd: DISTRIBUTION.name, snt: NATIONAL_TRANSPORT.name, firms: 'Sociétés privées', traders: 'Commerçants',
  households: 'Ménages (épargne, réserve, revenus à dépenser)', owners: 'Propriétaires (bénéfices à verser)' };
const moneyTotal = () => Object.values(moneyAccounts()).reduce((t, v) => t + v, 0);
// Ce que le Trésor a déjà engagé ou gagné dans la semaine sans l'avoir encore payé ou encaissé (réglé au paiement de la semaine)
function pendingNet() {
  const F = state.wk || {};
  const tax = state.hh && state.hh.taxPending ? state.hh.tax : 0;
  const own = tax + (F.customs || 0) + (F.quay || 0) - (F.quayState || 0) + (F.exportDuty || 0) + (F.dividends || 0) + (F.cartage || 0)
    + (F.stateSales || 0) + (F.corporateTax || 0) - (F.guaranteeSeized || 0);
  return own + (F.advanceRepaid || 0) - (F.stateBuys || 0) - (F.penalties || 0) - (F.loanPaid || 0)
    - state.pendingImports - state.pendingOther - (state.pendingForeign || 0) - state.pendingCapital - state.pendingSubsidies - (state.pendingAdvances || 0) + state.pendingExports;
}
const moneyEffective = () => moneyTotal() + pendingNet();
function auditMark(step) {
  const A = state.audit;
  if (!A) return;
  const m = moneyEffective(), e = extNet();
  const r = (m - A.lastM) - (e - A.lastE);
  if (Math.abs(r) > 1e-6) { A.steps[step] = (A.steps[step] || 0) + r; A.weekGap += r; }
  A.lastM = m; A.lastE = e;
}
// Fin de semaine : si le mois a changé, on clôt le mois de l'audit
function auditWeek() {
  const A = state.audit;
  if (!A) return;
  A.lastWeekGap = A.weekGap; A.weekGap = 0;
  const month = gameDate().getUTCMonth();
  if (month === A.month) return;
  const end = { m: moneyEffective(), e: extNet(), ...extTotals(), inK: { ...state.ext.in }, outK: { ...state.ext.out } };
  const diffK = (now, was = {}) => Object.fromEntries(Object.keys(now).map(k => [k, now[k] - (was[k] || 0)]).filter(([, v]) => Math.abs(v) > 1e-6));
  const gap = (end.m - A.start.m) - (end.e - A.start.e);
  const steps = Object.entries(A.steps).filter(([, v]) => Math.abs(v) >= 0.5).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
  const accounts = moneyAccounts();
  const row = { day: state.day, label: dateOf(state.day - 8).toLocaleDateString('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' }),
    start: A.start.m, end: end.m, inflow: end.inT - A.start.inT, outflow: end.outT - A.start.outT, gap, steps,
    inK: diffK(end.inK, A.start.inK), outK: diffK(end.outK, A.start.outK),
    negatives: Object.entries(accounts).filter(([, v]) => v < -0.5) };
  A.rows.unshift(row);
  A.rows.length = Math.min(A.rows.length, AUDIT.months);
  A.totalGap += gap;
  if (Math.abs(gap) > AUDIT.tolerance) {
    const cause = steps.slice(0, 3).map(([k, v]) => `${AUDIT_STEPS[k] || k} : ${fmtSigned(v)}`).join(' ; ');
    console.warn(`[Audit de la monnaie] ${row.label} : écart de ${fmtSigned(gap)} (comptes ${fmt(A.start.m)} → ${fmt(end.m)}, or entré ${fmt(row.inflow)}, sorti ${fmt(row.outflow)}). Cause probable : ${cause || 'inconnue'}.`);
  }
  A.month = month;
  A.start = end;
  A.steps = {};
}

// ================= Journal des choix (audit et équilibrage) =================
// Chaque choix du joueur est noté avec la date et l'état du pays ; chaque 1er janvier, une ligne de bilan.
function recordChoice(category, choice, result = '') {
  const a = weeklyAccounts();
  const hs = state.hh;
  state.choices = state.choices || [];
  state.choices.push({
    day: state.day, category, choice, result,
    treasury: Math.round(state.treasury), current: Math.round(currentBalance()), monthly: Math.round(financingNeed()), ownMonth: Math.round(a.own * WEEKS_PER_MONTH),
    pop: Math.round(totalPopulation()), coverage: Math.round(coverageShare() * 100), unemployment: Math.round(unemploymentRate() * 100),
    food: hs ? Math.round(hs.coverage * 100) : 100, reserve: Math.round(state.debt.reserve),
    debt: Math.round(state.debt.bonds.reduce((t, b) => t + b.principal, 0)),
    entCash: Math.round(Object.values(state.enterprises).reduce((t, e) => t + e.cash, 0)),
    firms: (state.firms || []).filter(x => !x.closed).length,
    gdp12: Math.round(gdpYear()),
    ...choiceSnapshot(),
  });
}
// Patch 2, lot 9 : prix et salaires, prix intérieurs, travail, commerce, production et échanges, quai, entreprises, relations
function choiceSnapshot() {
  const H = state.hh, G = H ? H.groups : null, cpi = priceIndex(), inf = inflationYear();
  const res = G ? ['founders', 'migrants'].reduce((t, k) => ({ a: t.a + (G[k].actives || 0), u: t.u + (G[k].unemployed || 0) }), { a: 0, u: 0 }) : { a: 0, u: 0 };
  const price = g => state.prices && state.prices[g] ? marketPrice(g) : null;
  const cover = g => { const I = (state.priceInfo || {})[g]; return I && Number.isFinite(I.cover) ? I.cover : null; };
  const tw = state.tradeWeeks || [], qw = state.quayWeeks || [];
  const markets = Object.values(state.markets || {});
  const qcap = qw.reduce((t, w) => t + w.cap, 0);
  return {
    cpi: cpi * 100, inflation: inf === null ? null : inf * 100, wageIndex: (state.wageIndex || 1) * 100, realWage: (state.wageIndex || 1) / Math.max(1e-9, cpi) * 100,
    prices: Object.fromEntries(['food', 'rawWood', 'sawnWood', 'fish'].map(g => [g, { p: price(g), c: cover(g) }])),
    actives: H ? Math.round(H.actives) : null, salaried: H ? Math.round(H.employed) : null, indep: H ? Math.round(H.independents) : null, unemployed: H ? Math.round(H.unemployed) : null,
    resUnemp: res.a ? res.u / res.a * 100 : 0, contract: Math.round(groupActives(state.groups.contract)),
    merchants: merchantCount(), negociants: negociantCount(), placesUsed: markets.reduce((t, m) => t + placesUsed(m), 0), placesTotal: markets.reduce((t, m) => t + placesTotal(m), 0),
    prod: Object.fromEntries(['food', 'rawWood', 'sawnWood'].map(g => [g, goodMonth(g).prod])),
    exportsMonth: tw.reduce((t, w) => t + w.exp, 0), importsMonth: tw.reduce((t, w) => t + w.imp, 0),
    quayUse: qcap ? qw.reduce((t, w) => t + w.used, 0) / qcap * 100 : null,
    firmsLoss: (state.firms || []).filter(x => !x.closed && (x.lossMonths || 0) >= 3).length, friches: friches().length,
    relations: { ...state.relations },
  };
}
const offerText = o => !o ? 'offre' : o.renewal ? 'renouvellement : ' + offerText({ ...o, renewal: false }) : o.kind === 'transit' ? `accord de transit avec ${MARKETS[o.country].name} : ${fmt(o.fee * 100)} % sur ${fmt(o.years)} ans` : o.kind === 'agreement' ? `accord commercial avec ${MARKETS[o.country].name} : ${agreementText(o)}` : o.kind === 'loan' ? `prêt de ${MARKETS[o.country].name} : ${fmt(o.amount)} sur ${fmt(o.years)} ans, mensualité ${fmt(o.monthly)}` : o.kind === 'buyer'
  ? `${MARKETS[o.country].name} achète ${cargo(o.good, o.monthly)} / mois à ${fmt(o.price)}`
  : `${MARKETS[o.country].name} vend ${GOODS[o.good].name.toLowerCase()} à ${fmt(o.factor * 100)} % du prix mondial`;
// Ce que dit un bouton d'action, avant qu'il ne change l'état (catégorie, choix) ; rien pour la navigation
function describeAction(b) {
  const id = Number(b.dataset.id), p = projectById(id), d = state.dossiers.find(x => x.id === id), o = state.offers.find(x => x.id === id);
  switch (b.dataset.action) {
    case 'prepare': return ['Chantiers', `préparer : ${PROJECTS[b.dataset.type].name}`];
    case 'launch': return p && ['Chantiers', `lancer : ${p.name} en ${cellName(p)}`];
    case 'cancel-project': return p && ['Chantiers', `abandonner : ${p.name}`];
    case 'dossier-accept': return d && [bureauName(d.ministry), `dossier ${d.acceptLabel ? d.acceptLabel.toLowerCase() : 'accepté'} : ${d.title}`];
    case 'dossier-postpone': return d && [bureauName(d.ministry), `dossier reporté : ${d.title}`];
    case 'dossier-refuse': return d && [bureauName(d.ministry), `dossier ${d.refuseLabel ? d.refuseLabel.toLowerCase() : 'refusé'} : ${d.title}`];
    case 'survey': return ['Économie', `étude détaillée en ${cellName(cellAt(Number(b.dataset.x), Number(b.dataset.y)))}`];
    case 'study-checked': return ['Économie', `études détaillées : ${[...document.querySelectorAll('[data-study-pick]:checked')].map(x => cellName(state.cells[Number(x.dataset.studyPick)])).join(', ')}`];
    case 'camp-start': { const box = b.closest('[data-camp-box]'); const r = box && box.querySelector('[data-camp-radius]'), t = box && box.querySelector('[data-camp-target]');
      const d = b.dataset.district && (state.districts || []).find(x => x.id === Number(b.dataset.district));
      return ['Économie', `campagne de reconnaissance ${d ? d.name : `autour de ${cellName(cellAt(Number(b.dataset.x), Number(b.dataset.y)))}, rayon ${r ? r.value : 1}`}${t && t.value ? `, ${DEPOSITS[t.value].toLowerCase()} d’abord` : ''}`]; }
    case 'camp': { const k = prospectState().campaigns.find(x => x.id === id); return k && ['Économie', `campagne ${k.name} : ${{ pause: 'mise en pause', resume: 'reprise', stop: 'arrêtée' }[b.dataset.op]}`]; }
    case 'camp-keep': return p && ['Travaux publics', `garder le camp : ${p.name}`];
    case 'camp-remove': return p && ['Travaux publics', `démonter le camp : ${p.name}`];
    case 'special-order': return ['Commerce', `commande spéciale : ${cargo(ui.spGood, Math.floor(Number(ui.spQty)) || 0)}`];
    case 'launch-mission': return ['Relations extérieures', `mission vers ${MARKETS[ui.mission.country].name} : ${ui.mission.kind === 'agreement' ? 'accord commercial' : ui.mission.kind === 'study' ? 'étude de marché' : ui.mission.kind === 'transit' ? 'accord de transit' : ui.mission.kind === 'credit' ? `crédit de ${fmt(ui.mission.amount || 20000)}` : ui.mission.kind === 'explore' ? 'prospection libre' : ui.mission.kind === 'sell' ? `vendre ${cargo(ui.mission.good, ui.mission.monthly)} / mois${ui.mission.price ? ' à ' + fmt(ui.mission.price) : ''}` : `acheter ${GOODS[ui.mission.good].name.toLowerCase()} à ${fmt((ui.mission.factor || 0.9) * 100)} %`}`];
    case 'agreement-contract': toast(contractUnderAgreement(id, btn.dataset.good) || 'Contrat signé'); break;
    case 'accept-offer': return ['Relations extérieures', `offre retenue : ${offerText(o)}`];
    case 'reject-offer': return ['Relations extérieures', `offre écartée : ${offerText(o)}`];
    case 'send-counter': return o && ['Relations extérieures', `contre-proposition à ${MARKETS[o.country].name} : ${askText(o, readCounterForm(o))}`];
    case 'research-start': { const k = b.dataset.tech, f = (ui.rs || {})[k] || {}, n = Number(b.dataset.teams || f.teams || 1), pace = b.dataset.pace || f.pace || 'normal'; return ['Recherche', `programme de recherche : ${TECHS[k].name}, ${teamsLabel(n)}, rythme ${paceLabel(pace)} (tutelle : ${bureauName(techMinistry(k))})`]; }
    case 'research-stop': { const k = b.dataset.tech; return [bureauName(techMinistry(k)), `programme arrêté : ${TECHS[k].name}`]; }
    case 'modernize': return ['Économie', `moderniser : ${ENTERPRISES[b.dataset.type].name}`];
    case 'recapitalize': {
      if (DISTRIBUTION.recapital > spendableCapital()) { toast(NO_CAPITAL); break; }
      state.snd.cash += DISTRIBUTION.recapital; state.snd.capital += DISTRIBUTION.recapital; state.snd.recapitalized += DISTRIBUTION.recapital;
      state.pendingCapital += DISTRIBUTION.recapital;
      addLog(`Le Trésor recapitalise la ${DISTRIBUTION.name} : +${fmt(DISTRIBUTION.recapital)}.`);
      toast('Société recapitalisée');
      break;
    }
    case 'recruit-diplomat': return ['Relations extérieures', 'recruter un envoyé'];
    case 'prio-up': case 'prio-down': return p && ['Travaux publics', `priorité ${b.dataset.action === 'prio-up' ? 'relevée' : 'abaissée'} : ${p.name}`];
    case 'corps-dismiss': return ['Travaux publics', 'renvoyer le personnel de chantier'];
    case 'corps-recall': return ['Travaux publics', 'rappeler le personnel de chantier'];
    case 'license': { const l = (state.licenses || []).find(x => x.id === id); const sh = licenseShareOf(b); return l && Number.isFinite(sh) && ['Commerce', `licence ${sh >= 1 ? 'accordée' : sh > 0 ? `accordée à ${fmt(sh * 100)} %` : 'refusée'} : ${l.name}, ${GOODS[l.good].name.toLowerCase()}, ${cargo(l.good, l.qty)} demandés`]; }
    case 'end-contract': { const c = state.contracts.find(x => x.id === id); return c && ['Commerce', `résilier le contrat : ${MARKETS[c.partner].name}, ${GOODS[c.good].name.toLowerCase()}`]; }
    case 'staff-max': { const f = facilityById(id); for (const q in FACILITIES[f.type].max) f.wanted[q] = maxOf(f, q); break; }
    case 'expand-site': { const f = facilityById(id); return f && ['Économie', `agrandir : ${facilityName(f)}`]; }
    case 'friche-takeover': { const f = facilityById(id); return f && ['Économie', `reprendre en régie : ${facilityName(f)} (${fmt(takeoverPrice(f))})`]; }
    case 'friche-demolish': { const f = facilityById(id); return f && ['Économie', `démolir : ${facilityName(f)}`]; }
    case 'demolish-site': { const f = facilityById(id); return f && ['Économie', `démolir : ${facilityName(f)}`]; }
    case 'demolish-warehouse': case 'demolish-port': { const w = depotById(id); return w && ['Transports', `démolir : ${w.name}`]; }
    case 'expand-port': toast(expandPort(allPorts().find(P => P.depotId === id)) || 'Agrandissement du port lancé'); break;
    case 'expand-warehouse': { const w = depotById(id); return w && ['Commerce', `agrandir : ${w.name}`]; }
    case 'expand-port': { const w = depotById(id); return w && ['Commerce', `agrandir le port : ${w.name}`]; }
    case 'agreement-contract': return ['Commerce', `contrat sous accord : ${GOODS[b.dataset.good].name.toLowerCase()}`];
    case 'recapitalize': return ['Commerce', `recapitaliser la ${DISTRIBUTION.name} : +${fmt(DISTRIBUTION.recapital)}`];
    case 'staff-max': { const f = facilityById(id); return f && ['Économie', `effectif maximal de ${facilityName(f)}`]; }
  }
  return null;
}
// Ce que dit une saisie du volet (curseur, réglage, effectif) ; rien pour les filtres et les brouillons
function describeInput(t) {
  const v = t.type === 'checkbox' ? (t.checked ? 'oui' : 'non') : t.value;
  const ds = t.dataset;
  if (ds.budget) return ['Finances', `budget de fonctionnement ${bureauName(ds.budget)} : ${v} %`];
  if (ds.entCap) return ['Finances', ds.entCap === 'mode' ? `robinet des entreprises publiques : mode « ${WORKS_CAP_MODES[v] || v} »` : `robinet des entreprises publiques (${(WORKS_CAP_MODES[ds.entCap] || '').toLowerCase()}) : ${v}${ds.entCap === 'absolute' ? ' par an' : ' %'}`];
  if (ds.worksCap) return ['Travaux publics', ds.worksCap === 'mode' ? `plafond de dépense : mode « ${WORKS_CAP_MODES[v] || v} »` : `plafond de dépense (${(WORKS_CAP_MODES[ds.worksCap] || '').toLowerCase()}) : ${v}${ds.worksCap === 'absolute' ? ' par an' : ' %'}`];
  if (ds.rate) return ['Finances', `${{ customs: 'douane à l’importation', dividend: 'dividende des entreprises publiques', corporate: 'impôt sur les sociétés' }[ds.rate]} : ${v} %`];
  if (ds.channel) return ['Intérieur', `canal ${{ bahari: 'colons de Bahari', visiwani: 'contrats de Visiwani', continent: 'migrants du continent' }[ds.channel]}, ${{ open: 'ouvert', subsidized: 'passage subventionné', renew: 'renouvellement', quotaPerYear: 'quota par an', techPerYear: 'techniciens par an', years: 'durée (ans)', wage: 'salaire (%)' }[ds.field] || ds.field} : ${v}`];
  if (ds.carts) return ['Commerce', `charrettes de ${depotById(Number(ds.carts)).name} : ${v}`];
  if (ds.vocation) return ['Transports', `vocation de ${depotById(Number(ds.vocation)).name} : ${PORT_VOCATIONS[v] || v}`];
  if (ds.whVocation) return ['Transports', `vocation de ${depotById(Number(ds.whVocation)).name} : ${WAREHOUSE_VOCATIONS[v] || v}`];
  if (ds.whGood) return ['Transports', `${depotById(Number(ds.whGood)).name}, dédié ${GOODS[ds.good].name.toLowerCase()} : ${v}`];
  if (ds.exportGood) return ['Transports', `${depotById(Number(ds.exportGood)).name}, export ${GOODS[ds.good].name.toLowerCase()} : ${v}`];
  if (ds.corps) return ['Travaux publics', `corps des ouvriers ${ds.corps} : ${v}`];
  if (ds.worksTechs) return ['Travaux publics', `techniciens de chantier : ${v}`];
  if (ds.prospectTeams) return ['Économie', `équipes de prospection : ${v}`];
  if (ds.staff) return ['Économie', `effectif ${ds.q} de ${facilityName(facilityById(Number(ds.staff)))} : ${v}`];
  if (ds.staffMode) return ['Économie', `effectif de ${facilityName(facilityById(Number(ds.staffMode)))} : ${v === 'fixed' ? 'fixe' : 'automatique'}`];
  if (ds.staffMin) return ['Économie', `plancher d’effectif de ${facilityName(facilityById(Number(ds.staffMin)))} : ${v}`];
  if (ds.reserve) return ['Commerce', `réserve de ${GOODS[ds.good].name.toLowerCase()} à ${depotById(Number(ds.reserve)).name} : ${v}`];
  if (ds.policyRegime) return ['Commerce', `politique commerciale, ${TRADE_FAMILIES[ds.policyRegime].name.toLowerCase()} : ${TRADE_POLICY.regimes[v] || v}`];
  if (ds.policyCap) return ['Commerce', `politique commerciale, ${TRADE_FAMILIES[ds.policyCap].name.toLowerCase()} : plafond de ${v} par mois`];
  if (ds.policyDuty) return ['Commerce', `politique commerciale, ${TRADE_FAMILIES[ds.policyDuty].name.toLowerCase()} : douane ${v === '' ? 'au taux général' : v + ' %'}`];
  if (ds.policyWeeks) return ['Commerce', `politique commerciale, ${TRADE_FAMILIES[ds.policyWeeks].name.toLowerCase()} : stock de sécurité ${v} semaines`];
  return null;
}
// Bilan de l'année, le 1er janvier ; rappel en 1865, après cinq ans de mandat
function yearlyChoiceReview(prevYear) {
  recordChoice('Bilan annuel', `fin de l’année ${prevYear}`);
  annualEnterprisePayouts();
  annualReports(prevYear); // après la répartition : le dividende de l'année la comprend
  if (prevYear === 1864) {
    setSpeed(0);
    addLog('1865 : cinq ans de mandat. Le journal des choix est prêt à télécharger (bouton « Journal des choix »).');
    toast('1865 : journal des choix prêt à télécharger');
  }
}
// Téléchargement : un CSV lisible par un tableur (séparateur « ; »), avec l'état du pays à chaque choix
function choicesCsv() {
  const P = (g, k) => r => r.prices && r.prices[g] ? r.prices[g][k] : null;
  const cols = [['Date', r => shortDate(r.day)], ['Semaine', r => Math.floor(r.day / 7)], ['Catégorie', r => r.category], ['Choix', r => r.choice], ['Résultat', r => r.result],
    ['Trésorerie', r => r.treasury], ['Solde courant / mois', r => r.current ?? ''], ['Besoin de financement / mois', r => r.monthly], ['Recettes propres / mois', r => r.ownMonth], ['Population', r => r.pop],
    ['Couverture (%)', r => r.coverage], ['Chômage (%)', r => r.unemployment], ['Couverture alimentaire (%)', r => r.food],
    ['Réserve privée', r => r.reserve], ['Dette locale', r => r.debt], ['Trésorerie des entreprises publiques', r => r.entCash], ['Sociétés privées', r => r.firms], ['PIB (12 derniers mois)', r => r.gdp12 ?? ''],
    // Prix et salaires
    ['Indice des prix (100 en 1860)', r => r.cpi], ['Inflation sur 12 mois (%)', r => r.inflation], ['Indice des salaires (100 en 1860)', r => r.wageIndex], ['Salaire réel (indice)', r => r.realWage],
    // Prix intérieurs et couverture (semaines de demande)
    ...[['food', 'vivres (le sac)'], ['rawWood', 'bois brut (la t)'], ['sawnWood', 'bois scié (la t)'], ['fish', 'poisson (le kg)']].flatMap(([g, l]) => [[`Prix intérieur ${l}`, P(g, 'p')], [`Couverture ${l.split(' (')[0]} (semaines)`, P(g, 'c')]]),
    // Travail
    ['Actifs', r => r.actives], ['Salariés', r => r.salaried], ['Indépendants', r => r.indep], ['Chômeurs', r => r.unemployed], ['Chômage des résidents (%)', r => r.resUnemp], ['Contractuels', r => r.contract],
    // Commerce
    ['Commerçants', r => r.merchants], ['Négociants', r => r.negociants], ['Places de marché occupées', r => r.placesUsed], ['Places de marché (total)', r => r.placesTotal],
    // Production et échanges
    ['Production du mois : vivres (sacs)', r => r.prod ? r.prod.food : null], ['Production du mois : bois brut (t)', r => r.prod ? r.prod.rawWood : null], ['Production du mois : bois scié (t)', r => r.prod ? r.prod.sawnWood : null],
    ['Exportations du mois (valeur)', r => r.exportsMonth], ['Importations du mois (valeur)', r => r.importsMonth],
    // Port, entreprises
    ['Usage du quai sur le mois (%)', r => r.quayUse], ['Sociétés privées en perte depuis 3 mois ou plus', r => r.firmsLoss], ['Friches', r => r.friches],
    // Relations : une colonne par pays
    ...Object.keys(MARKETS).map(c => [`Relation ${MARKETS[c].name}`, r => r.relations ? r.relations[c] : null])];
  // Nombres à la française : virgule décimale, 2 décimales au plus, sans séparateur de milliers
  const num = v => typeof v === 'number' ? (Number.isFinite(v) ? String(Math.round(v * 100) / 100).replace('.', ',') : '') : v;
  const cell = v0 => { const v = num(v0); const t = String(v ?? ''); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const lines = [cols.map(c => c[0]).join(';'), ...(state.choices || []).map(r => cols.map(c => cell(c[1](r))).join(';'))];
  return '\ufeff' + lines.join('\r\n');
}
function exportChoices() {
  const blob = new Blob([choicesCsv()], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rasi-journal-des-choix-${gameDate().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ================= Sauvegarde =================
const SAVE_KEY = 'rasi-sauvegarde';
const SAVE_VERSION = 24; // à augmenter quand la forme de l'état change

function toast(msg) {
  ui.lastToast = msg;
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2000);
}

// Une partie chargée (fichier importé ou mémoire du navigateur) ne doit pas pouvoir injecter de HTML dans la page :
// le jeu n'enregistre jamais de chevrons dans ses textes, on les retire donc de toutes les chaînes.
function stripMarkup(o) {
  if (!o || typeof o !== 'object') return;
  for (const k in o) {
    const v = o[k];
    if (typeof v === 'string') { if (/[<>]/.test(v)) o[k] = v.replace(/[<>]/g, ''); }
    else if (v && typeof v === 'object') stripMarkup(v);
  }
}
function applyState(s) {
  if (!s || !Array.isArray(s.cells) || s.cells.length !== S * S || !s.landing) throw new Error('format');
  stripMarkup(s);
  if (s.version > SAVE_VERSION) throw new Error('version');
  const older = s.version !== SAVE_VERSION;
  const fromVersion = s.version || 0;
  state = s;
  state.version = SAVE_VERSION;
  if (older) setTimeout(() => toast('Partie d’une version antérieure : chargée, mais certains éléments récents peuvent manquer'), 2100);
  if (!state.snd) {
    const inKind = createDistribution();
    addLog(`Création de la ${DISTRIBUTION.name} : ${fmt(state.snd.capital)} de capital versé par le Trésor, et les stocks de l’État apportés (${fmt(inKind)}).`);
  }
  ensureMoneyState();
  state.districts = state.districts || [];
  migrateFinale(fromVersion);
  // Une partie d'avant la phase 2 garde ses ministères tels quels (bâtiments considérés comme existants)
  if (fromVersion < 17 && !state.hqGranted) state.hqGranted = [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)];
  if (fromVersion < 24) migrateFounding();
  migrateIndustryMines();
  migrateTechKeys();
  migrateFoundingChoices();
  migrateResearchPrograms();
  migrateMixedStaffing();
  migrateBuildings();
  migrateFishing();
  hover = selected = null;
  ui.project = null;
  cancelPick();
  afterMapChange();
  render();
}

// Changement d'unité d'un bien : les quantités sont multipliées, les prix unitaires divisés
function convertFoodUnits(K) {
  const q = (o, g) => { if (o && typeof o[g] === 'number' && K[g]) o[g] *= K[g]; };
  const each = (o, f) => { if (o) for (const g in K) f(o, g); };
  for (const d of state.depots) { each(d.stock, q); each(d.reserve, q); d.hist = []; }
  each(state.snd.stock, q); for (const g in K) if (state.snd.avg[g]) state.snd.avg[g] /= K[g];
  for (const e of Object.values(state.enterprises)) each(e.unsold, q);
  for (const x of state.firms || []) each(x.unsold, q);
  if (state.market) each(state.market.stock, q);
  for (const s of [...state.ships, ...(state.transports || []), ...(state.inTransit || [])]) if (K[s.good]) { s.qty *= K[s.good]; if (s.unitCost) s.unitCost /= K[s.good]; }
  for (const c of state.contracts) if (K[c.good]) { const k = K[c.good]; for (const f of ['monthly', 'monthDelivered', 'total', 'lastQty']) if (c[f]) c[f] *= k; c.price /= k; c.weeks = []; if (c.lastMonth) { c.lastMonth.required *= k; c.lastMonth.delivered *= k; } }
  for (const o of state.offers) if (K[o.good]) { const k = K[o.good]; if (o.monthly) o.monthly *= k; if (o.price) o.price /= k; o.known = {}; }
  for (const a of state.agreements || []) for (const l of a.lines) if (K[l.good]) { const k = K[l.good]; if (l.monthly) l.monthly *= k; if (l.price) l.price /= k; if (l.lastMonth) l.lastMonth *= k; }
  for (const l of state.licenses || []) if (K[l.good]) for (const f of ['qty', 'granted', 'toShip']) if (l[f]) l[f] *= K[l.good];
  for (const l of state.loans || []) { const G = l.guarantee || {}; if (K[G.good]) { if (G.monthly) G.monthly *= K[G.good]; if (G.price) G.price /= K[G.good]; } }
  if (state.trade) { each(state.trade.imports, q); each(state.trade.exports, q); }
  for (const g in K) if (state.sales) delete state.sales[g];
  state.goodsHist = []; state.gw = {}; state.exportFeed = {};
}
// ================= Journal de caisse des entreprises publiques =================
// La caisse de chaque entreprise publique, par entité (Société de distribution, Société de transport, chaque entreprise)
function publicEntities() {
  const out = {};
  if (state.snd) out.snd = state.snd;
  if (state.snt) out.snt = state.snt;
  for (const t in state.enterprises) out['ent:' + t] = state.enterprises[t];
  return out;
}
const publicCash = () => Object.fromEntries(Object.entries(publicEntities()).map(([k, e]) => [k, e.cash]));
// Après chaque étape : l'écart de caisse de chaque entité est rangé sous le nom de l'étape (exact, rien n'échappe)
function ledgerMark(step, before) {
  const now = publicCash();
  for (const [k, e] of Object.entries(publicEntities())) {
    const d = now[k] - (before[k] ?? now[k]);
    if (Math.abs(d) < 1e-6) continue;
    const L = e.ledger = e.ledger || { month: {}, hist: [] };
    L.month[step] = (L.month[step] || 0) + d;
  }
  return now;
}
// Prévision de la demande de la Société : ventes des dernières semaines (et manques des commerçants) → importations
function sndForecastImports() {
  const snd = state.snd, D = DISTRIBUTION;
  snd.salesHist = [{ ...(snd.soldWeek || {}) }, ...(snd.salesHist || [])].slice(0, D.forecastWeeks);
  const missed = snd.missedWeek || {};
  snd.soldWeek = {};
  snd.forecast = {};
  const goods = new Set([...snd.salesHist.flatMap(h => Object.keys(h)), ...Object.keys(missed)]);
  // Soldes : ce qui dort se vend moins cher, pour libérer la caisse
  // (seulement ce qui dépasse les réserves des entrepôts et les besoins des chantiers, camps et ateliers : cela, l'État l'attend)
  snd.clearance = {};
  const reserved = {}, kept = {}; // kept : ce que l'État attend, sans les volumes à exporter (ceux-là, le vieux stock peut les servir)
  for (const t of stockTargets()) { reserved[t.good] = (reserved[t.good] || 0) + t.qty; if (!t.noImport) kept[t.good] = (kept[t.good] || 0) + t.qty; }
  snd.reservedLast = kept;
  snd.ageHist = [Object.fromEntries(Object.entries(snd.stock).filter(([, q]) => q > 0.01)), ...(snd.ageHist || [])].slice(0, D.oldStockWeeks);
  for (const [g, q] of Object.entries(snd.stock)) {
    if (q <= 0.01 || GOODS[g].well) continue;
    const free = q - (reserved[g] || 0);
    const weekly = snd.salesHist.reduce((t, h) => t + (h[g] || 0), 0) / Math.max(1, snd.salesHist.length);
    if (snd.salesHist.length >= D.forecastWeeks && free > 0 && free > weekly * D.clearanceWeeks) snd.clearance[g] = D.clearanceDiscount;
  }
  for (const g of goods) {
    if (GOODS[g].localOnly || GOODS[g].exportOnly || D.noForecastImport.includes(g)) continue;
    const b = bestRoute(g);
    if (!b) continue;
    const weekly = snd.salesHist.reduce((t, h) => t + (h[g] || 0), 0) / Math.max(1, snd.salesHist.length) + (missed[g] || 0);
    const local = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0); // ce que les producteurs du pays ont déjà
    const sea = sumQty(state.ships, s => s.good === g && s.owner === 'snd' && s.status !== 'done');
    const target = weekly * (leadWeeks(b.route) + D.coverWeeks);
    const need = Math.floor(target - Math.max(0, snd.stock[g] || 0) - sea - local);
    snd.forecast[g] = { weekly, target, stock: snd.stock[g] || 0, sea, need: Math.max(0, need) };
    if (need * GOODS[g].importPrice < TRADERS.minImportValue) continue;
    // Ce que les commerçants demandent s'importe sous licence du Commerce, qui en accorde la part qu'il veut
    const open = licOpen('traders', g);
    if (open) { if (open.status === 'pending') snd.forecast[g].blocked = 'licence d’importation des commerçants en attente au Commerce'; continue; }
    const before = state.licenses.length;
    requestLicense('traders', g, need, weekly * WEEKS_PER_MONTH);
    snd.forecast[g].blocked = state.licenses.length > before ? 'licence demandée au Commerce' : 'licence refusée récemment';
  }
}
// Valeur du stock de la Société (au coût moyen) : une caisse qui baisse peut être un stock qui monte
const sndStockValue = () => Object.entries(state.snd.stock).reduce((t, [g, q]) => t + Math.max(0, q) * (state.snd.avg[g] || marketPrice(g)), 0);
// Chaque mois : le mois écoulé passe à l'historique (6 mois gardés), avec la caisse et le stock de fin de mois
function ledgerMonth() {
  const label = dateOf(state.day - 8).toLocaleDateString('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  for (const [k, e] of Object.entries(publicEntities())) {
    const L = e.ledger = e.ledger || { month: {}, hist: [] };
    const stock = k === 'snd' ? sndStockValue() : null;
    L.hist = [{ label, flows: L.month, cash: e.cash, stock, detail: L.detail || {} }, ...(L.hist || [])].slice(0, 6);
    L.month = {}; L.detail = {};
  }
}
// Détail des opérations de la Société (ventes, achats, importations) par nature, pour le mois en cours
function sndDetail(key, v) {
  const L = state.snd.ledger = state.snd.ledger || { month: {}, hist: [] };
  L.detail = L.detail || {};
  L.detail[key] = (L.detail[key] || 0) + v;
}

// Mise à jour « v2 finale » : chaque nouveau champ reçoit sa valeur par défaut dans une partie plus ancienne
function migrateFinale(fromVersion) {
  // Lot 1 : techniciens des Travaux publics (une partie ancienne garde sa capacité : 5 chantiers avec le siège, 2 sans)
  if (state.worksTechs === undefined) state.worksTechs = hqBuilt('works') ? 5 : WORKS.techStart;
  // Lot 2 : alertes (événements, alertes masquées), archives des listes
  state.events = state.events || [];
  state.alertMute = state.alertMute || {};
  state.archive = state.archive || {};
  state.bankruptcies = state.bankruptcies ?? state.firms.filter(x => x.closed).length;
  // Lot 8 : débouchés tirés de la population ; Irin par la terre seulement (accord de transit)
  state.deliveryHist = state.deliveryHist || {};
  refreshTransitRoute(); refreshMarkets();
  // Lot 6 : la caisse commune et son stock deviennent des commerçants individuels au marché de la capitale
  if (!state.merchants) {
    state.markets = {};
    const T = state.traders || { cash: 0, loan: 0 };
    createMerchants(Math.max(MERCHANTS.startCapital, T.cash), { ...((state.market || {}).stock || {}) });
    if (T.cash < MERCHANTS.startCapital) state.debt.reserve -= MERCHANTS.startCapital - Math.max(0, T.cash); // le complément vient de l'épargne
    T.cash = 0;
    if (state.market) state.market.stock = {};
  }
  // Lot 5 : vivres en sacs de 100 kg, poisson en kg ; salaires indexés
  if (fromVersion < 20) convertFoodUnits({ food: 10, fish: 1000 });
  state.wageIndex = state.wageIndex || 1;
  // Patch « prix intérieurs » : la dernière indexation suivait l'indice en entier ; les prix intérieurs partent de la parité import
  if (state.cpiAtIndex === undefined) state.cpiAtIndex = state.wageIndex;
  state.prices = state.prices || {};
  state.priceHist = state.priceHist || [];
  for (const m of Object.values(state.markets || {})) delete m.unservedBy; // lot B : la demande non servie se compte par bien (unservedGoods)
  applyWages();
  // Lot 4 : forêt en hectares ; un site sans logement à moins d'une case : ses ouvriers vivaient sur place (hameau)
  for (const c of state.cells) if (c.forest && c.forestHa === undefined) { c.forestHa0 = forestHa0(c); c.forestHa = c.forestHa0; }
  if (fromVersion < 20) for (const f of state.facilities) { const c = cellOf(f); if (!f.ruin && !housedNear(c)) { c.hamlet = true; c.pop = Math.max(c.pop || 0, Object.values(f.wanted || {}).reduce((t, n) => t + n, 0)); } }
  // Lot 3 : les Transports se détachent du Commerce ; la capitainerie était dans le bureau du commerce
  if (fromVersion < 20 && hqBuilt('commerce') && !(state.hqGranted || []).includes('transport')) state.hqGranted = [...(state.hqGranted || []), 'transport'];
  if (fromVersion < 20 && state.budgets.commerce !== undefined && state.budgets.transport === undefined) state.budgets.transport = state.budgets.commerce;
  // Fourniture régulière : un contrat d'achat signé « selon les besoins » reçoit le volume le plus bas que son pays propose
  for (const c in state.suppliers) for (const g in state.suppliers[c]) {
    const s = state.suppliers[c][g];
    if (!(s.monthly > 0)) s.monthly = Math.max(1, Math.round(((MARKETS[c] || {}).sells || {})[g]?.[0] || 1));
    s.delayHist = s.delayHist || [];
  }
  for (const o of state.offers || []) if (o.kind === 'supplier' && !(o.monthly > 0)) o.monthly = Math.max(1, Math.round(((MARKETS[o.country] || {}).sells || {})[o.good]?.[0] || 1));
}

// Plusieurs parties sauvegardées dans le navigateur : une liste (nom, date de jeu, date d'enregistrement),
// chaque partie sous sa propre clé ; une sauvegarde automatique chaque mois de jeu, toujours au même emplacement.
const SLOTS_KEY = 'rasi-parties';
const slotKey = id => 'rasi-partie-' + id;
function slotList() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(SLOTS_KEY) || '[]'); } catch (e) { list = []; }
  // L'ancienne sauvegarde unique reste chargeable
  try { if (localStorage.getItem(SAVE_KEY) && !list.some(x => x.id === 'old')) list.push({ id: 'old', name: 'Ancienne sauvegarde', saved: null, game: '' }); } catch (e) { /* rien */ }
  return list;
}
// L'état sans ce qui se recalcule au chargement (temps de traversée des cases, refaits par afterMapChange)
const saveJson = () => JSON.stringify(state, function (k, v) { return (k === 'cross' || k === 'cartCross') && 'terrain' in this ? undefined : v; });
// Place prise par les parties de ce jeu dans la mémoire du navigateur (en Ko, approximatif)
function storageKb() {
  let n = 0;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('rasi')) n += k.length + (localStorage.getItem(k) || '').length; } } catch (e) { /* stockage indisponible */ }
  return n * 2 / 1024; // deux octets par caractère
}
function writeSlot(id, name) {
  try {
    localStorage.setItem(slotKey(id), saveJson());
    const list = slotList().filter(x => x.id !== id && x.id !== 'old');
    list.unshift({ id, name, saved: Date.now(), game: shortDate(state.day), treasury: Math.round(state.treasury), pop: Math.round(totalPopulation()) });
    localStorage.setItem(SLOTS_KEY, JSON.stringify(list));
    return null;
  } catch (e) { return 'Mémoire du navigateur pleine : supprimez une sauvegarde, ou exportez la partie en fichier.'; }
}
function readSlot(id) {
  const raw = localStorage.getItem(id === 'old' ? SAVE_KEY : slotKey(id));
  if (!raw) throw new Error('vide');
  applyState(JSON.parse(raw));
}
function deleteSlot(id) {
  try {
    localStorage.removeItem(id === 'old' ? SAVE_KEY : slotKey(id));
    localStorage.setItem(SLOTS_KEY, JSON.stringify(slotList().filter(x => x.id !== id && x.id !== 'old')));
  } catch (e) { /* rien */ }
}
// Chaque mois de jeu : la sauvegarde automatique (écrasée à chaque fois)
function autoSave() { const err = writeSlot('auto', 'Sauvegarde automatique (chaque mois)'); if (err) toast('Sauvegarde automatique impossible. ' + err); }
function savesHtml() {
  const list = slotList();
  let html = `<p><input id="saveName" type="text" maxlength="40" placeholder="Nom de la partie" value="Partie du ${shortDate(state.day)}"> <button data-slot-action="new">Sauvegarder la partie en cours</button></p>`;
  if (!list.length) return html + '<p><small>Aucune partie sauvegardée dans ce navigateur.</small></p>';
  html += '<table class="grid"><tr><th>Partie</th><th>Date de jeu</th><th>Trésorerie</th><th>Population</th><th>Enregistrée le</th><th></th></tr>';
  for (const x of list) {
    const when = x.saved ? new Date(x.saved).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
    html += `<tr><td>${esc(x.name)}</td><td>${esc(x.game || '—')}</td><td>${x.treasury != null ? fmt(x.treasury) : '—'}</td><td>${x.pop != null ? fmtP(x.pop) : '—'}</td><td>${when}</td>`
      + `<td><button data-slot-action="load" data-slot="${esc(x.id)}">Charger</button>`
      + (x.id === 'old' ? '' : ` <button data-slot-action="overwrite" data-slot="${esc(x.id)}">Écraser</button>`)
      + ` <button data-slot-action="delete" data-slot="${esc(x.id)}">Supprimer</button></td></tr>`;
  }
  return html + `</table><p><small>Mémoire utilisée : ${fmt(storageKb())} Ko sur environ 5 000 permis par le navigateur.</small></p>` + '<p><small>Les sauvegardes restent dans ce navigateur. Pour les garder ailleurs ou changer d’ordinateur : Exporter (fichier), puis Importer.</small></p>';
}
function openSaves() {
  const d = document.getElementById('savesDialog');
  if (!d) return;
  document.getElementById('savesBody').innerHTML = savesHtml();
  if (!d.open) d.showModal();
}
function savesClick(e) {
  const b = e.target.closest('[data-slot-action]');
  if (!b) return;
  const id = b.dataset.slot, act = b.dataset.slotAction;
  const name = (slotList().find(x => x.id === id) || {}).name;
  if (act === 'new') {
    const n = (document.getElementById('saveName').value || '').trim() || `Partie du ${shortDate(state.day)}`;
    const err = writeSlot('p' + Date.now(), n);
    toast(err || 'Partie sauvegardée : ' + n);
  } else if (act === 'overwrite') {
    if (!confirm(`Remplacer « ${name} » par la partie en cours ?`)) return;
    toast(writeSlot(id, name) || 'Partie sauvegardée : ' + name);
  } else if (act === 'delete') {
    if (!confirm(`Supprimer « ${name} » ? C’est définitif.`)) return;
    deleteSlot(id);
    toast('Sauvegarde supprimée');
  } else if (act === 'load') {
    try { readSlot(id); toast('Partie chargée : ' + name); document.getElementById('savesDialog').close(); return; }
    catch (err) { toast(err.message === 'version' ? 'Sauvegarde d’une version plus récente du jeu' : 'Sauvegarde illisible'); }
  }
  openSaves();
}
function saveGame() { openSaves(); }
function loadGame() { openSaves(); }

function exportGame() {
  const blob = new Blob([saveJson()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rasi-${gameDate().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importGame(file) {
  file.text()
    .then(t => { applyState(JSON.parse(t)); toast('Partie importée'); })
    .catch(() => toast('Fichier illisible'));
}


// ================= Objectifs annuels (gouvernement, lot 2 de la consigne v3) =================
// Le 1er octobre (dès 1861), l'écran des objectifs de l'année suivante : chaque ministre propose 2 à 4 objectifs mesurables
// tirés de ses recommandations, son ministère la marche à suivre (chantiers et autres étapes), puis vient le programme de
// l'année face au plafond des Travaux publics. Les chantiers validés sont « prévus » (status 'planned') ; d'octobre à
// décembre, la Société nationale commande les matériaux des premiers et le corps des ouvriers recrute ; le 1er janvier, ils
// entrent dans la file des Travaux publics, dans l'ordre du programme, et démarrent seuls selon les équipes et le plafond.
// state.planning : l'écran ouvert ; state.plans[année] : le programme validé de chaque année ; state.planDoneFor : la
// dernière année dont l'écran est passé.
const planYearNow = () => gameDate().getUTCFullYear();
const planOf = y => (state.plans || {})[y] || null;
const objDef = o => OBJECTIVES[o.kind];
// Les ministres qui proposent : chaque ministère fondé qui a son responsable (le Gouverneur pour ses portefeuilles)
const planDesks = () => recDesks().filter(d => founded(d) && ministerOf(d));
// Le bien et sa filière : le type de site qui le produit (le moins cher à bâtir s'il y en a plusieurs) et son ministère
function produceFacility(g) {
  const ts = Object.keys(FACILITIES).filter(t => FACILITIES[t].output === g && facilityTemplate(t) && !PROJECTS[facilityTemplate(t)].hidden);
  return ts.sort((a, b) => siteBuildCost(a) - siteBuildCost(b))[0] || null;
}
const produceMinistry = g => { const t = produceFacility(g); return t ? PROJECTS[facilityTemplate(t)].ministry : 'economy'; };
// Une cible lisible : arrondie vers le haut (unités sous 10, puis par 5, par 10, par 50)
const roundTarget = x => x <= 10 ? Math.ceil(x) : x <= 100 ? Math.ceil(x / 5) * 5 : x <= 1000 ? Math.ceil(x / 10) * 10 : Math.ceil(x / 50) * 50;
const buildingParts = arg => { const [type, at] = String(arg).split('@'); const [x, y] = at ? at.split(',').map(Number) : [null, null]; return { type, at: !!at, x, y }; };
// Un bâtiment est là : siège bâti, bureau ouvert, site en service, ou chantier achevé (sur sa case quand elle est fixée)
function buildingDone(arg) {
  const b = buildingParts(arg), tpl = PROJECTS[b.type], eff = (tpl && tpl.effect) || {};
  const here = o => !b.at || (o.x === b.x && o.y === b.y);
  const m = [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)].find(id => hqType(id) === b.type);
  if (m && !b.at) return hqBuilt(m);
  if (eff.office && state.offices.some(o => o.type === eff.office && here(o))) return true;
  if (eff.facility && state.facilities.some(f => f.type === eff.facility && !f.ruin && here(f))) return true;
  return state.projects.some(p => p.type === b.type && p.status === 'done' && here(p));
}
// Part de la population qui vit sous la présence de l'État (case couverte à plus de moitié)
function adminCoverage() {
  let pop = 0, adm = 0;
  for (const c of state.cells) if (c.pop > 0) { pop += c.pop; if ((c.coverage || 0) >= 0.5) adm += c.pop; }
  return pop ? adm / pop * 100 : 0;
}
const nominalQuay = () => allPorts().reduce((t, P) => t + (P.unloadTPerWeek || 0), 0);
// La mesure d'un objectif aujourd'hui, dans l'unité de sa cible
function objValue(o) {
  const a = o.arg;
  switch (o.kind) {
    case 'food': return state.hh ? state.hh.coverage * 100 : 0;
    case 'produce': return goodMonth(a).prod;
    case 'exports': return goodMonth(a).exp;
    case 'quay': return nominalQuay();
    case 'storage': return Math.max(0, ...warehouses().map(d => stockTons(d) / (capacityOf(d) || 1) * 100));
    case 'precarious': return housingState().risk * 100;
    case 'coverage': return adminCoverage();
    case 'unemployment': return unemploymentRate() * 100;
    case 'balance': return currentBalance();
    case 'autonomy': return autonomyMonths();
    case 'debt': { const y = gdpYear(); return y > 0 ? publicDebt() / y * 100 : 0; }
    case 'relation': return state.relations[a] || 0;
    case 'tech': return TECHS[a] && techDone(a) ? 1 : 0;
    case 'prospect': return state.cells.filter(c => c.reconned).length;
    case 'study': { const [x, y] = String(a).split(',').map(Number), c = cellAt(x, y); return c && c.studied ? 1 : 0; }
    case 'building': return buildingDone(a) ? 1 : 0;
  }
  return 0;
}
function objMet(o, v = objValue(o)) {
  const s = objDef(o).sense;
  return s === 'done' ? v >= 1 : s === 'max' ? v <= o.target + 1e-9 : v >= o.target - 1e-9;
}
function objTitle(o) {
  const a = o.arg;
  switch (o.kind) {
    case 'produce': return `Production ${ofGood(a)} par mois`;
    case 'exports': return `Exportations ${ofGood(a)} par mois`;
    case 'relation': return `Relation avec ${MARKETS[a].name}`;
    case 'tech': return `Amélioration au point : ${TECHS[a].name}`;
    case 'study': { const [x, y] = String(a).split(',').map(Number); return `Étude détaillée de ${cellName(cellAt(x, y))}`; }
    case 'building': { const b = buildingParts(a); return `${PROJECTS[b.type].name}${b.at ? ' en ' + cellName(cellAt(b.x, b.y)) : ''}`; }
  }
  return objDef(o).name;
}
function objFmt(o, v) {
  const u = objDef(o).unit;
  if (objDef(o).sense === 'done') return v >= 1 ? 'fait' : 'pas encore';
  if (u === 'good') return cargo(o.arg, v);
  if (u === 'money') return fmtSigned(v);
  if (u === 'mois') return v === Infinity ? 'sans limite' : `${fmt(v)} mois`;
  if (u === '%') return `${fmt(v)} %`;
  return `${fmt(v)} ${u}`;
}
const objTargetText = o => { const s = objDef(o).sense; return s === 'done' ? 'achevé au 31 décembre' : `${s === 'max' ? 'au plus' : 'au moins'} ${objFmt(o, o.target)}`; };
// Un objectif candidat (sans numéro) ; le ministère porteur suit le genre d'objectif
function mkObjective(kind, arg = null, f = {}) {
  const def = OBJECTIVES[kind];
  const ministry = f.ministry || def.ministry || (kind === 'building' ? PROJECTS[buildingParts(arg).type].ministry : kind === 'produce' ? produceMinistry(arg) : 'governor');
  const o = { kind, arg, key: kind + (arg !== null && arg !== undefined ? ':' + arg : ''), ministry, target: f.target ?? def.target ?? null,
    prio: f.prio || 30, why: f.why || '', source: f.source || 'minister', mandatory: !!f.mandatory, keep: true };
  o.base = objValue(o);
  return o;
}
// Quai : le niveau suivant du port d'arrivée (plage → quai sauvage → port → port agrandi), ou un quai sauvage de plus
function quayNext() {
  const P = state.port, lvl = portLevel(P), next = { beach: 'jetty', jetty: 'port', port: 'extended' }[lvl];
  return next ? { gain: PORT_LEVELS[next].unload - (P.unloadTPerWeek || 0), type: next === 'extended' ? 'portExpand' : next, at: cellOf(portDepot()) }
    : { gain: PORT_LEVELS.jetty.unload, type: 'jetty', at: null };
}
const quayObjective = f => mkObjective('quay', null, { ...f, target: roundTarget(nominalQuay() + quayNext().gain) });
const coverageTarget = () => Math.min(100, Math.ceil((adminCoverage() + 10) / 5) * 5);
// Une recommandation du ministre ramenée à un objectif mesurable (null si elle n'en donne pas)
function recObjective(r) {
  const [k, a, b] = String(r.key).split(':'), T = (kind, arg, target, f = {}) => mkObjective(kind, arg, { target, why: r.title, prio: r.prio, ...f });
  switch (k) {
    case 'subst': case 'grow': {
      const g = k === 'subst' ? a : FACILITIES[a] && FACILITIES[a].output;
      if (!g || !GOODS[g] || !produceFacility(g)) return null;
      const m = goodMonth(g), ex = exportDemandMonth(g);
      return T('produce', g, roundTarget(m.prod + m.imp + ex.q));
    }
    case 'food': case 'famine': return T('food', null, 100);
    case 'export': { const m = goodMonth(a); return T('exports', a, roundTarget(m.exp + Math.max(0, m.prod - m.use - m.exp))); }
    case 'portfill': case 'wh': return T('storage', null, OBJECTIVES.storage.target);
    case 'port': return quayObjective({ why: r.title, prio: r.prio });
    case 'unemp': return T('unemployment', null, OBJECTIVES.unemployment.target);
    case 'autonomy': return T('autonomy', null, OBJECTIVES.autonomy.target);
    case 'balance': return T('balance', null, 0);
    case 'debt': return T('debt', null, OBJECTIVES.debt.target);
    case 'cover': return T('coverage', null, coverageTarget());
    case 'housing': return T('precarious', null, OBJECTIVES.precarious.target);
    case 'dispensary': return T('building', 'dispensary', null);
    case 'rel': return MARKETS[a] ? T('relation', a, OBJECTIVES.relation.target) : null;
    case 'tech': return TECHS[a] ? T('tech', a, null) : null;
    case 'prospect': return T('prospect', null, state.cells.filter(c => c.reconned).length + 9);
    case 'study': return T('study', a + ',' + b, null);
    case 'deposit': {
      const c = cellAt(Number(a), Number(b)), t = c && { limestone: 'quarry', clay: 'clayPit', iron: 'ironMine' }[c.found];
      return t && facilityTemplate(t) ? T('building', facilityTemplate(t) + '@' + a + ',' + b, null) : null;
    }
  }
  return null;
}
// Ce qu'un ministre propose de lui-même quand ses recommandations ne suffisent pas (priorité basse)
function standingObjectives(m) {
  const out = [], T = (kind, arg, target) => out.push(mkObjective(kind, arg, { target, prio: 20, why: 'proposition du ministre' }));
  // La plus grosse importation d'une filière du ministère : la remplacer
  const subst = () => {
    let best = null;
    for (const t in FACILITIES) {
      const g = FACILITIES[t].output, tpl = facilityTemplate(t);
      if (!g || !GOODS[g] || !tpl || PROJECTS[tpl].ministry !== m || produceFacility(g) !== t) continue;
      const b = goodMonth(g), v = b.imp * (GOODS[g].importPrice || 0);
      if (v > 0 && (!best || v > best.v)) best = { g, v, target: roundTarget(b.prod + b.imp) };
    }
    if (best) T('produce', best.g, best.target);
  };
  switch (m) {
    case 'agriculture': T('food', null, 100); subst(); break;
    case 'industry': subst(); break;
    case 'mines': subst(); if (prospectState().teams) T('prospect', null, state.cells.filter(c => c.reconned).length + 9); break;
    case 'finance': T('balance', null, 0); if (isFinite(autonomyMonths())) T('autonomy', null, OBJECTIVES.autonomy.target); break;
    case 'interior': T('coverage', null, coverageTarget()); T('precarious', null, OBJECTIVES.precarious.target); break;
    case 'transport': out.push(mkObjective('quay', null, { target: roundTarget(nominalQuay() + quayNext().gain), prio: 20, why: 'proposition du ministre' })); T('storage', null, OBJECTIVES.storage.target); break;
    case 'economy': T('unemployment', null, OBJECTIVES.unemployment.target); break;
    case 'health': T('building', 'dispensary', null); break;
    case 'research': {
      const k = Object.keys(TECHS).find(k => techAvailable(k) && state.facilities.some(f => f.type === TECHS[k].type));
      if (k) T('tech', k, null);
      break;
    }
    case 'foreign': {
      const k = Object.keys(state.relations || {}).filter(x => MARKETS[x] && state.relations[x] < 70).sort((a, b) => state.relations[b] - state.relations[a])[0];
      if (k) T('relation', k, Math.min(100, Math.ceil((state.relations[k] + 10) / 5) * 5));
      break;
    }
  }
  return out;
}
// Les échéances de la commission qui tombent au plus tard dans l'année visée (ou déjà en retard) : d'office
function commissionObjectives(year) {
  const out = [];
  for (const r of ROADMAP) {
    let type, dueDay;
    if (r.ministry) { if (hqBuilt(r.ministry)) continue; type = hqType(r.ministry); dueDay = Math.round(r.months * 30.44); }
    else { type = r.project; dueDay = Math.round((Date.UTC(START.year + r.year - 1, 11, 31) - Date.UTC(START.year, 0, 1)) / 86400000) - 1; }
    if (!PROJECTS[type] || dateOf(dueDay).getUTCFullYear() > year) continue;
    const o = mkObjective('building', type, { mandatory: true, source: 'commission', prio: 100, why: `exigé par la commission avant le ${shortDate(dueDay)}` });
    if (objMet(o) || out.some(x => x.key === o.key)) continue;
    out.push({ ...o, id: state.nextId++, desk: 'commission', author: 'Commission de tutelle', dueDay });
  }
  return out;
}
// Les propositions de l'écran : les échéances de la commission, puis 2 à 4 objectifs par ministre (les plus importants
// de ses recommandations, puis ses propositions propres), sans doublon ni objectif déjà atteint
function proposeObjectives(year) {
  const out = commissionObjectives(year), seen = new Set(out.map(o => o.key));
  for (const desk of planDesks()) {
    const L = ministerOf(desk), cands = [];
    for (const m of portfoliosOf(desk)) {
      let xs = [];
      try { xs = REC_GEN[m] ? REC_GEN[m]() : []; } catch (e) { console.warn('Objectifs', m, e); }
      for (const r of xs) { let o = null; try { o = recObjective(r); } catch (e) { console.warn('Objectif', r.key, e); } if (o) cands.push(o); }
      try { cands.push(...standingObjectives(m)); } catch (e) { console.warn('Objectifs du ministre', m, e); }
    }
    cands.sort((a, b) => b.prio - a.prio);
    let n = 0;
    for (const o of cands) {
      if (n >= ANNUAL_PLAN.perMinister[1]) break;
      if (seen.has(o.key) || objMet(o)) continue;
      seen.add(o.key);
      out.push({ ...o, id: state.nextId++, desk, author: L.name });
      n++;
    }
    for (const o of cands) {
      if (n >= ANNUAL_PLAN.perMinister[0]) break;
      if (seen.has(o.key) || ['building', 'tech', 'study'].includes(o.kind)) continue;
      seen.add(o.key);
      out.push({ ...o, id: state.nextId++, desk, author: L.name, why: 'déjà atteint : à tenir' });
      n++;
    }
  }
  return out;
}
// Les objectifs qu'on peut ajouter à la main : [clé, libellé]
function addableObjectives() {
  const out = [['food', 'Couverture alimentaire']];
  for (const g of Object.keys(GOODS).filter(produceFacility)) out.push(['produce:' + g, `Production ${ofGood(g)} par mois`]);
  for (const g of Object.keys(GOODS).filter(g => produceFacility(g) && !GOODS[g].localOnly)) out.push(['exports:' + g, `Exportations ${ofGood(g)} par mois`]);
  for (const k of ['quay', 'storage', 'precarious', 'coverage', 'unemployment', 'balance', 'autonomy', 'debt', 'prospect']) out.push([k, OBJECTIVES[k].name]);
  for (const k of Object.keys(state.relations || {}).filter(x => MARKETS[x])) out.push(['relation:' + k, `Relation avec ${MARKETS[k].name}`]);
  for (const k of Object.keys(TECHS).filter(techAvailable)) out.push(['tech:' + k, `Amélioration au point : ${TECHS[k].name}`]);
  for (const id of [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)]) if (!hqBuilt(id) && PROJECTS[hqType(id)]) out.push(['building:' + hqType(id), PROJECTS[hqType(id)].name]);
  for (const t of ['cadastre', 'civil', 'outpost']) if (!buildingDone(t)) out.push(['building:' + t, PROJECTS[t].name]);
  return out.filter((x, i, a) => a.findIndex(y => y[0] === x[0]) === i);
}
// Un objectif ajouté par le joueur, avec une cible par défaut tirée de la situation d'aujourd'hui
function playerObjective(key) {
  const i = key.indexOf(':'), kind = i < 0 ? key : key.slice(0, i), arg = i < 0 ? null : key.slice(i + 1);
  if (!OBJECTIVES[kind]) return null;
  const f = { source: 'player', prio: 50, why: 'ajouté par vous' };
  if (kind === 'produce') { const t = produceFacility(arg), m = goodMonth(arg); f.target = roundTarget(m.prod + (t ? siteOutputMonth(FACILITIES[t]) : 1)); }
  if (kind === 'exports') { const m = goodMonth(arg); f.target = roundTarget(m.exp + Math.max(1, m.prod * 0.2)); }
  if (kind === 'quay') f.target = roundTarget(nominalQuay() + quayNext().gain);
  if (kind === 'coverage') f.target = coverageTarget();
  if (kind === 'prospect') f.target = state.cells.filter(c => c.reconned).length + 9;
  if (kind === 'relation') f.target = Math.min(100, Math.ceil(((state.relations[arg] || 0) + 10) / 5) * 5);
  const o = mkObjective(kind, arg, f);
  const desk = deskOf(o.ministry), L = ministerOf(desk) || ministerOf('governor');
  return { ...o, id: state.nextId++, desk: ministerOf(desk) ? desk : 'governor', author: L ? L.name : '' };
}

// ---------- La marche à suivre : les chantiers et les autres étapes de chaque objectif ----------
// Le lieu d'un nouveau chantier : comme « Préparer » (le débarquement s'il convient, sinon la case valide la plus proche
// du port, ou de la case visée), sans reprendre une case déjà prise par une autre étape du même genre
function planCell(type, taken, near = null) {
  const tpl = PROJECTS[type], home = homeCell(), free = c => !taken.has(type + ':' + c.x + ':' + c.y) && !siteError(tpl, c);
  if (!near && free(home)) return home;
  const from = near || cellOf(portDepot());
  const ok = state.cells.filter(c => isLandCell(c) && free(c)).sort((a, b) => travelDays(from, a) - travelDays(from, b));
  return ok[0] || null;
}
// Agrandir un entrepôt ou les docks d'un port : le même chantier que expandWarehouse (un niveau à prix fixe, ou une extension)
function warehouseExpansionSpec(w) {
  if (state.projects.some(p => p.type === 'expand' && p.warehouseId === w.id && ['active', 'queued', 'planned'].includes(p.status))) return 'un agrandissement de cet entrepôt est déjà commandé';
  return warehouseGrowthRecord(w);
}
// Une étape « chantier » : le gabarit (ou un agrandissement), son lieu, son coût prévu, ses matériaux et sa durée minimale
function projectStep(type, c, spec = null) {
  const tpl = PROJECTS[type];
  const rec = spec ? { ...spec, status: 'draft' } : { type, x: c.x, y: c.y, status: 'draft', materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) };
  const plan = projectPlan(rec);
  return { key: 'p:' + type + ':' + rec.x + ':' + rec.y + (spec ? ':' + spec.warehouseId : ''), kind: 'project', type, x: rec.x, y: rec.y,
    name: spec ? spec.name : tpl.laterName && state.projects.some(p => p.type === type) ? tpl.laterName : tpl.name,
    ministry: rec.ministry || tpl.ministry, cost: plan.total, minWeeks: plan.minWeeks, materials: rec.materials, spec };
}
const actionStep = (key, text, where, apply = null) => ({ key: 'a:' + key, kind: 'action', text, where, apply });
// Des sites de production pour combler un écart (en tonnes par mois), au plus ANNUAL_PLAN.maxSites
function siteSteps(t, gapT, taken) {
  const tpl = facilityTemplate(t), def = FACILITIES[t];
  if (!tpl || !def.output) return [];
  const per = siteOutputMonth(def) * GOODS[def.output].tons, out = [];
  // Les sites de ce type déjà commandés (en cours, en file, prévus) comptent d'abord : on ne les recommande pas
  for (const p of state.projects.filter(p => p.type === tpl && ['active', 'queued', 'planned'].includes(p.status))) { out.push(existingStep(p)); gapT -= per; }
  if (gapT <= 1e-9) return out;
  const n = per > 0 ? clamp(Math.ceil(gapT / per - 1e-9), 1, ANNUAL_PLAN.maxSites) : 1;
  for (let i = 0; i < n; i++) {
    const c = planCell(tpl, taken);
    if (!c) break;
    taken.add(tpl + ':' + c.x + ':' + c.y);
    out.push(projectStep(tpl, c));
  }
  return out;
}
// Ce qui est déjà commandé pour un bâtiment (en cours, en file, prévu) : pas de second chantier
const existingStep = p => ({ key: 'e:' + p.id, kind: 'existing', projectId: p.id, name: p.name, text: `Chantier déjà commandé : ${p.name}` });
function objSteps(o, taken) {
  const a = o.arg, out = [], gap = () => Math.max(0, objDef(o).sense === 'max' ? objValue(o) - o.target : o.target - objValue(o));
  switch (o.kind) {
    case 'food': {
      const need = state.hh ? state.hh.needT * WEEKS_PER_MONTH : 0, gapT = need * gap() / 100;
      const xs = siteSteps('farm', gapT, taken);
      out.push(...(xs.length ? xs : siteSteps('fishery', gapT, taken)));
      break;
    }
    case 'produce': {
      const t = produceFacility(a), def = t && FACILITIES[t];
      if (!t) break;
      // Des sites publics en effectif fixe sous leur maximum : les porter au maximum (fait à la validation)
      for (const f of publicSites(t).filter(f => !f.ruin && staffMode(f) === 'fixed' && Object.keys(def.max).some(q => (f.wanted[q] || 0) < maxOf(f, q))))
        out.push(actionStep('staff:' + f.id, `Porter l’effectif de ${facilityName(f)} au maximum`, 'fait à la validation', { do: 'staffMax', facilityId: f.id }));
      out.push(...siteSteps(t, gap() * GOODS[a].tons, taken));
      for (const g of Object.keys(inputsOf(def))) if (goodMonth(g).prod < 1) out.push(actionStep('input:' + g,
        `Intrant : ${GOODS[g].name.toLowerCase()} n’est pas produit dans le pays${GOODS[g].localOnly ? ' et ne s’importe pas : bâtir aussi sa filière' : ' : il sera importé'}`, GOODS[g].localOnly ? 'à prévoir' : 'automatique'));
      break;
    }
    case 'exports': out.push(actionStep('sell:' + a, `Trouver un acheteur ${ofGood(a)} : mission de vente ou accord commercial`, 'Relations extérieures › Missions')); break;
    case 'quay': {
      const q = quayNext(), c = q.at && !siteError(PROJECTS[q.type], q.at) ? q.at : planCell(q.type, taken);
      const busy = state.projects.find(p => ['portExpand', 'port', 'jetty'].includes(p.type) && ['active', 'queued', 'planned'].includes(p.status));
      if (busy) out.push(existingStep(busy)); else if (c) { taken.add(q.type + ':' + c.x + ':' + c.y); out.push(projectStep(q.type, c)); }
      break;
    }
    case 'storage': {
      const full = warehouses().filter(d => stockTons(d) / (capacityOf(d) || 1) * 100 > o.target).sort((x, y) => stockTons(y) / (capacityOf(y) || 1) - stockTons(x) / (capacityOf(x) || 1));
      for (const w of full.slice(0, ANNUAL_PLAN.maxSites)) {
        const spec = warehouseExpansionSpec(w);
        if (typeof spec !== 'string') { out.push(projectStep('expand', null, spec)); continue; }
        const c = planCell('warehouse', taken, cellOf(w));
        if (c) { taken.add('warehouse:' + c.x + ':' + c.y); out.push(projectStep('warehouse', c)); }
      }
      break;
    }
    case 'precarious': {
      const cap = homeCell(), lots = lotsAt(cap);
      if (cap.pop >= lots * ALERTS.housingFull) { const c = planCell('town', taken, cap); if (c) { taken.add('town:' + c.x + ':' + c.y); out.push(projectStep('town', c)); } }
      out.push(actionStep('wood', 'Bois des places (bois brut et un peu de bois scié) : le garder en stock à portée des bourgs', 'Économie › Bilan par bien'));
      break;
    }
    case 'coverage': {
      const cells = state.cells.filter(c => c.pop >= 50 && (c.coverage || 0) < 0.5 && !siteError(PROJECTS.police, c) && !taken.has('police:' + c.x + ':' + c.y)).sort((x, y) => y.pop - x.pop);
      for (const c of cells.slice(0, ANNUAL_PLAN.maxSites)) { taken.add('police:' + c.x + ':' + c.y); out.push(projectStep('police', c)); }
      if (!cells.length) out.push(actionStep('interior', 'Budget de l’Intérieur à son besoin : la couverture suit le budget', 'Finances › Budget'));
      break;
    }
    case 'unemployment': out.push(actionStep('jobs', 'Ouvrir des sites de production (Industrie, Mines, Agriculture) ; ralentir un canal d’immigration', 'Intérieur › Immigration')); break;
    case 'balance': case 'autonomy': case 'debt':
      out.push(actionStep('fin', 'Relever la douane ou l’impôt, différer les chantiers qui ne rapportent rien', 'Finances › Taux et droits')); break;
    case 'relation': out.push(actionStep('rel:' + a, `Une mission auprès de ${MARKETS[a].name}, et des livraisons tenues`, 'Relations extérieures › Missions')); break;
    case 'tech': out.push(actionStep('tech:' + a, `Programme de recherche « ${TECHS[a].name} »${ministryActive('research') ? '' : ' (il faut d’abord le Bureau de la recherche)'}`, 'Recherche › Filières')); break;
    case 'prospect': out.push(actionStep('prospect', `Campagne de reconnaissance${prospectState().teams ? '' : ' (former d’abord une équipe de prospection)'}`, 'Mines › Prospection')); break;
    case 'study': { const [x, y] = String(a).split(',').map(Number); out.push(actionStep('study:' + a, `Lancer l’étude détaillée de ${cellName(cellAt(x, y))}`, 'Mines › Cases à étudier')); break; }
    case 'building': {
      const b = buildingParts(a), here = p => !b.at || (p.x === b.x && p.y === b.y);
      const busy = state.projects.find(p => p.type === b.type && here(p) && ['active', 'queued', 'planned'].includes(p.status));
      if (busy) { out.push(existingStep(busy)); break; }
      const c = b.at ? cellAt(b.x, b.y) : planCell(b.type, taken);
      if (c && !siteError(PROJECTS[b.type], c)) { taken.add(b.type + ':' + c.x + ':' + c.y); out.push(projectStep(b.type, c)); }
      else out.push(actionStep('nosite:' + b.type, `Aucun emplacement possible aujourd’hui pour ${PROJECTS[b.type].name.toLowerCase()}`, 'à revoir'));
      break;
    }
  }
  return out;
}
// Les étapes de tous les objectifs gardés (les lignes retirées par le joueur restent retirées), puis l'ordre du programme
function computePlanSteps(pl) {
  const taken = new Set(), removed = pl.removed || {};
  pl.steps = {};
  for (const o of pl.objectives.filter(x => x.keep)) {
    let xs = [];
    try { xs = objSteps(o, taken); } catch (e) { console.warn('Marche à suivre', o.key, e); }
    for (const s of xs) s.keep = !removed[o.id + '|' + s.key];
    pl.steps[o.id] = xs;
  }
  pl.order = programOrder(pl);
}

// ---------- Le programme de l'année face au plafond des Travaux publics ----------
// Plafond de l'année qui vient, estimé : la valeur absolue, ou la part des dépenses publiques ou du PIB des 12 derniers mois
function nextCapEstimate() {
  const c = worksCapCfg();
  if (c.mode === 'absolute') return c.absolute;
  return c.mode === 'publicShare' ? c.publicShare * publicSpendingYear() : c.gdpShare * gdpYear();
}
// Ce qui reste à dépenser sur un chantier public
function projectLeft(p) {
  const total = projectPlan(p).total;
  if (p.type === 'road') return Math.max(0, total - p.segments.map(projectById).filter(Boolean).reduce((t, x) => t + (x.spent || 0), 0));
  return Math.max(0, total - (p.spent || 0));
}
// Les chantiers de l'année en cours probablement reportés : en suivant la file, chacun dépense au plus à son rythme
// (coût ÷ durée minimale) jusqu'au 31 décembre, dans ce qui reste du plafond ; un chantier en file ne démarre que s'il reste
// une place aux Travaux publics. Ce qui ne tient pas passe à l'année suivante (carry).
function carryOver() {
  const end = Date.UTC(planYearNow(), 11, 31), weeks = Math.max(0, (end - gameDate().getTime()) / (7 * 86400000));
  let capLeft = Math.max(0, worksCapLeft()), running = 0;
  const slots = worksSlots().n, out = [];
  for (const p of worksOrder()) {
    const left = projectLeft(p), plan = projectPlan(p);
    let can = 0;
    const runs = p.status === 'active' ? !(p.hold && ['cap', 'plan'].includes(p.hold.kind)) : running < slots;
    if (runs && !(p.hold && p.hold.kind === 'treasury')) { can = Math.min(left, plan.total / Math.max(1, plan.minWeeks) * weeks, capLeft); running++; }
    capLeft -= can;
    if (left - can > 1) out.push({ p, left, carry: left - can, started: p.status === 'active' });
  }
  return out;
}
// L'ordre du programme : les chantiers en file reportés d'abord, puis les chantiers gardés dans l'ordre des objectifs ;
// l'ordre déjà réglé par le joueur est gardé pour ce qui reste
function programOrder(pl) {
  const keys = carryOver().filter(x => !x.started).map(x => 'c:' + x.p.id);
  for (const o of pl.objectives) if (o.keep) for (const s of pl.steps[o.id] || []) if (s.kind === 'project' && s.keep) keys.push('s:' + o.id + ':' + s.key);
  const prev = (pl.order || []).filter(k => keys.includes(k));
  return [...prev, ...keys.filter(k => !prev.includes(k))];
}
// Les lignes du programme : les chantiers en cours qui débordent (en tête, fixes), puis l'ordre réglé ; coût sur l'année,
// cumul et place sous le plafond estimé
function programRows(pl) {
  const carry = carryOver(), cap = nextCapEstimate(), rows = [];
  for (const x of carry.filter(x => x.started)) rows.push({ kind: 'carry', key: 'c:' + x.p.id, p: x.p, name: x.p.name, cost: x.carry, fixed: true, ministry: x.p.ministry, where: x.p.type === 'road' ? 'piste' : cellName(x.p) });
  for (const k of pl.order || []) {
    if (k.startsWith('c:')) { const x = carry.find(y => 'c:' + y.p.id === k); if (x) rows.push({ kind: 'carry', key: k, p: x.p, name: x.p.name, cost: x.carry, ministry: x.p.ministry, where: x.p.type === 'road' ? 'piste' : cellName(x.p) }); continue; }
    const [, oid, ...rest] = k.split(':'), sk = rest.join(':'), o = pl.objectives.find(y => y.id === Number(oid)), s = o && (pl.steps[o.id] || []).find(y => y.key === sk);
    if (s && s.keep) rows.push({ kind: 'step', key: k, o, s, name: s.name, cost: s.cost, ministry: s.ministry, where: cellName(cellAt(s.x, s.y)) });
  }
  let cum = 0;
  for (const r of rows) { cum += r.cost; r.cum = cum; r.beyond = cum > cap + 1e-6; }
  return { rows, cap, total: cum, carry: rows.filter(r => r.kind === 'carry').reduce((t, r) => t + r.cost, 0) };
}
// Programme d'expansion estimé d'une entreprise publique, pour l'écran d'octobre : le calcul de enterpriseAnnualPayout sur la
// trésorerie d'aujourd'hui, sans rien payer ni programmer (fixé au 1er janvier sur la trésorerie du 31 décembre)
function payoutPreview(t) {
  const ent = state.enterprises[t], charges = entChargesMonth(t);
  if (charges === null || !ent) return null;
  const threshold = ANNUAL_PAYOUT.reserveMonths * charges, surplus = Math.max(0, ent.cash - threshold);
  const toDividend = fxS('expansionToDividend', false);
  const budget = surplus < ANNUAL_PAYOUT.minSurplus || toDividend ? 0 : surplus * ANNUAL_PAYOUT.expansionShare;
  const picked = [];
  let left = budget;
  for (const c of expansionCandidates(t)) { if (c.cost > left) continue; picked.push(c); left -= c.cost; }
  return { cash: ent.cash, threshold, surplus, budget, spent: budget - left, picked, toDividend };
}

// ---------- L'écran : ouverture, validation, préparation, démarrage ----------
function openPlanning(year) {
  state.planning = { year, day: state.day, page: 0, objectives: proposeObjectives(year), removed: {}, order: null, steps: {} };
  computePlanSteps(state.planning);
  addLog(`Objectifs de l’année ${year} : les ministres présentent leurs propositions. La partie attend le programme.`);
}
// Retirer ou reprendre un objectif (les échéances de la commission restent), changer sa cible, en ajouter un
function planToggleObjective(id) {
  const o = (state.planning || {}).objectives?.find(x => x.id === id);
  if (!o || o.mandatory) return 'Une échéance de la commission ne se retire pas.';
  o.keep = !o.keep;
  computePlanSteps(state.planning);
  return null;
}
function planSetTarget(id, v) {
  const o = (state.planning || {}).objectives?.find(x => x.id === id);
  if (!o || objDef(o).sense === 'done' || !isFinite(v)) return;
  o.target = objDef(o).unit === 'money' ? v : Math.max(0, v);
  computePlanSteps(state.planning);
}
function planAddObjective(key) {
  const pl = state.planning;
  if (!pl) return null;
  if (pl.objectives.some(o => o.key === key)) { const o = pl.objectives.find(x => x.key === key); o.keep = true; computePlanSteps(pl); return null; }
  const o = playerObjective(key);
  if (!o) return 'Objectif inconnu.';
  pl.objectives.push(o);
  computePlanSteps(pl);
  return null;
}
function planToggleStep(oid, key) {
  const pl = state.planning;
  if (!pl) return;
  const k = oid + '|' + key;
  if (pl.removed[k]) delete pl.removed[k]; else pl.removed[k] = true;
  computePlanSteps(pl);
}
function planMove(key, dir) {
  const pl = state.planning, o = pl && pl.order, i = o ? o.indexOf(key) : -1, j = i + dir;
  if (i < 0 || j < 0 || j >= o.length) return;
  [o[i], o[j]] = [o[j], o[i]];
}
// Un chantier prévu : le chantier tel que « Préparer » le fait (ou l'agrandissement), au statut « prévu » ; son lieu est revu
// s'il ne convient plus
function createPlannedProject(s, o, year) {
  let p;
  if (s.spec) {
    const sp = warehouseExpansionSpec(depotById(s.spec.warehouseId) || {});
    if (typeof sp === 'string') return sp;
    p = newProjectRecord(sp);
    state.projects.push(p);
  } else {
    let c = cellAt(s.x, s.y);
    if (siteError(PROJECTS[s.type], c)) c = planCell(s.type, new Set());
    if (!c) return 'aucun emplacement possible';
    p = createProject(s.type);
    p.x = c.x; p.y = c.y;
    placeStone(p);
  }
  p.status = 'planned';
  p.planYear = year;
  p.planCost = s.cost || projectPlan(p).total;
  p.objectiveId = o.id;
  p.history.unshift({ day: state.day, msg: `Prévu au programme ${year} (objectif : ${objTitle(o).toLowerCase()}).` });
  return p;
}
function applyPlanAction(s) {
  if (!s.apply) return;
  if (s.apply.do === 'staffMax') { const f = facilityById(s.apply.facilityId); if (f) for (const q in FACILITIES[f.type].max) f.wanted[q] = maxOf(f, q); }
}
// Valider le programme : les chantiers gardés deviennent « prévus », les réglages simples sont faits, le programme est gardé
function validatePlanning() {
  const pl = state.planning;
  if (!pl) return 'Aucun écran des objectifs ouvert.';
  computePlanSteps(pl);
  const year = pl.year, objs = pl.objectives.filter(o => o.keep), order = [];
  for (const k of pl.order) {
    if (k.startsWith('c:')) { const p = projectById(Number(k.slice(2))); if (p && p.status === 'queued') { order.push(p.id); p.carriedTo = year; } continue; }
    const [, oid, ...rest] = k.split(':'), sk = rest.join(':'), o = objs.find(x => x.id === Number(oid)), s = o && (pl.steps[o.id] || []).find(x => x.key === sk);
    if (!s || !s.keep) continue;
    const p = createPlannedProject(s, o, year);
    if (typeof p === 'string') { s.dropped = p; addLog(`Programme ${year} : « ${s.name} » retiré (${p}).`); continue; }
    s.projectId = p.id;
    order.push(p.id);
  }
  for (const o of objs) for (const s of pl.steps[o.id] || []) if (s.kind === 'action' && s.keep) applyPlanAction(s);
  const est = programRows(pl);
  state.plans = state.plans || {};
  state.plans[year] = { year, validatedDay: state.day, launched: false, cap: est.cap, total: est.total, order, budget: planBudget(est, year),
    objectives: objs.map(o => ({ id: o.id, kind: o.kind, arg: o.arg, key: o.key, ministry: o.ministry, desk: o.desk, author: o.author, target: o.target, base: o.base, source: o.source, mandatory: o.mandatory, why: o.why, dueDay: o.dueDay ?? null,
      steps: (pl.steps[o.id] || []).filter(s => s.keep).map(s => ({ key: s.key, kind: s.kind, name: s.name || s.text, where: s.where || null, projectId: s.projectId ?? null, cost: s.cost || 0, dropped: s.dropped || null })) })) };
  for (const y in state.plans) if (Number(y) < year - 10) delete state.plans[y];
  state.planning = null;
  state.planDoneFor = year;
  const n = order.length, gov = ministerOf('governor');
  addLog(`Programme ${year} arrêté : ${fmt(objs.length)} objectif${objs.length > 1 ? 's' : ''}, ${fmt(n)} chantier${n > 1 ? 's' : ''} (${fmt(est.total)}, plafond estimé ${fmt(est.cap)}). D’octobre à décembre, on prépare ; les chantiers démarrent le 1er janvier.`);
  recordChoice('Objectifs annuels', `programme ${year} : ${objs.map(objTitle).join(' ; ')}`, `${fmt(n)} chantiers, ${fmt(est.total)} pour un plafond estimé de ${fmt(est.cap)}`);
  journalOfficiel('governor', gov ? gov.name : '', `Objectifs de l’année ${year}`, `${fmt(objs.length)} objectifs, ${fmt(n)} chantiers prévus`);
  return null;
}
// Partie sans joueur (tests) : l'écran se clôt sur les propositions telles quelles
function autoPlan() { let n = 0; while (state.planning && n++ < 3) validatePlanning(); }
// Les premiers chantiers prévus, préparés d'octobre à décembre : autant que de places libres aux Travaux publics au 1er janvier,
// et au moins ANNUAL_PLAN.prepSlots
function planPrepProjects() {
  const P = planOf(planYearNow() + 1);
  if (!P || P.launched) return [];
  const list = P.order.map(projectById).filter(p => p && p.status === 'planned');
  const free = worksSlots().n - worksOrder().filter(p => p.status === 'active').length;
  return list.slice(0, Math.max(ANNUAL_PLAN.prepSlots, free));
}
// Préparation : la Société nationale commande leurs matériaux (stockTargets, au port d'arrivée) et le corps recrute
// jusqu'à l'effectif maximal des chantiers en cours et des premiers chantiers prévus
function prepareAnnualPlan(P) {
  const prep = planPrepProjects();
  if (!prep.length) return;
  if (state.corpsDismissed) recallCorps();
  const need = {}, raised = [];
  for (const p of [...worksOrder().filter(x => x.status === 'active' && x.type !== 'road' && !x.hold), ...prep]) for (const q in p.labor) need[q] = (need[q] || 0) + p.labor[q].max;
  for (const q in need) if (q in state.corps && (state.corps[q] || 0) < need[q]) { state.corps[q] = need[q]; raised.push(`${fmtP(need[q])} ${q}`); }
  if (raised.length) addLog(`Préparation du programme ${P.year} : le corps des ouvriers recrute (effectif visé : ${raised.join(', ')}).`);
  if (!P.prepNoted) {
    P.prepNoted = true;
    addLog(`Préparation du programme ${P.year} : la ${DISTRIBUTION.name} commande les matériaux de ${prep.map(p => `« ${p.name} »`).join(', ')}, livrés au port d’arrivée.`);
  }
}
// Le 1er janvier : les chantiers prévus entrent dans la file, dans l'ordre du programme, derrière les chantiers en cours et
// ceux commandés hors programme ; les chantiers en file reportés gardent leur rang dans le programme
function launchAnnualPlan(P) {
  P.launched = true;
  P.launchDay = state.day;
  const order = P.order.map(projectById).filter(p => p && (p.status === 'planned' || p.status === 'queued'));
  const others = worksOrder().filter(p => !order.includes(p));
  let rank = Math.max(0, ...others.map(prioOf)) + 1, n = 0;
  for (const p of order) {
    if (p.status === 'planned') {
      const guard = !ministryActive(p.ministry) && hqType(p.ministry) !== p.type ? `le ministère ${bureauName(p.ministry)} n’existe pas encore` : null;
      const err = guard || siteError(PROJECTS[p.type], cellAt(p.x, p.y), p);
      if (err) {
        p.status = 'draft'; // revient en préparation : le joueur choisit un autre lieu ou l'abandonne
        p.history.unshift({ day: state.day, msg: `Ne peut pas entrer dans la file : ${err}. Revient en préparation.` });
        pushEvent('plandrop:' + p.id, 1, `Programme ${P.year} : « ${p.name} » ne peut pas démarrer (${err}) ; il revient en préparation.`, goProjects());
        continue;
      }
      p.status = 'queued';
      p.blockers = [];
      p.history.unshift({ day: state.day, msg: `Programme ${P.year} : entre dans la file des Travaux publics.` });
      n++;
    }
    p.priority = rank++;
  }
  for (const p of state.projects.filter(x => x.hold && x.hold.kind === 'plan')) releaseProject(p, `programme ${P.year}`);
  if (state.corpsDismissed && n) recallCorps();
  addLog(`Programme ${P.year} : ${fmt(n)} chantier${n > 1 ? 's' : ''} prévu${n > 1 ? 's' : ''} entre${n > 1 ? 'nt' : ''} dans la file des Travaux publics ; ils démarrent dans l’ordre, selon les équipes et le plafond.`);
}
// Un chantier commandé hors programme : il passe devant les chantiers du programme encore en file (décision prise sur le plafond)
function markOffProgram(p) {
  const y = planYearNow(), P = planOf(y), N = planOf(y + 1);
  if (p.planYear || (!P && !N)) return;
  p.offProgram = (P || N).year;
  const prog = worksOrder().filter(x => x.status === 'queued' && x !== p && (x.planYear === y || x.carriedTo === y));
  if (prog.length) p.priority = Math.min(...prog.map(prioOf)) - 0.5;
}
// Ce qu'un chantier hors programme ferait au programme : le plafond qu'il prend, et les chantiers prévus qui passeraient alors
// à l'année suivante (ceux qui tenaient sous le plafond et n'y tiennent plus)
function offProgramImpact(cost) {
  const y = planYearNow(), P = planOf(y), N = planOf(y + 1);
  if (!P && !N) return null;
  const list = [];
  let capLeft;
  if (P && P.launched) {
    capLeft = Math.max(0, worksCapLeft());
    for (const p of worksOrder()) list.push({ name: p.name, cost: projectLeft(p), prog: p.status === 'queued' && (p.planYear === y || p.carriedTo === y) });
  } else {
    capLeft = N.cap;
    for (const x of carryOver()) list.push({ name: x.p.name, cost: x.carry, prog: !x.started });
    for (const p of N.order.map(projectById).filter(p => p && p.status === 'planned')) list.push({ name: p.name, cost: projectPlan(p).total, prog: true });
  }
  // Les chantiers en cours et ceux déjà commandés hors programme passent devant : leur reste compte d'abord
  const ahead = list.filter(r => !r.prog).reduce((t, r) => t + r.cost, 0);
  const fits = extra => { let cum = ahead + extra; return list.map(r => r.prog ? (cum += r.cost) <= capLeft + 1e-6 : true); };
  const before = fits(0), after = fits(cost);
  return { year: P && P.launched ? y : N.year, capLeft, bumped: list.filter((r, i) => r.prog && before[i] && !after[i]).map(r => r.name) };
}
// Chaque semaine, après le plafond et avant la file : écran du 1er octobre, préparation, démarrage du 1er janvier
function annualPlanWeek() {
  annualPlanInit();
  const y = planYearNow();
  const P = planOf(y);
  if (P && !P.launched) launchAnnualPlan(P);
  if (P) planYearWeek(P);
  const Q = planOf(y - 1);
  if (Q && Q.launched && !Q.reviewed) reviewAnnualPlan(Q);
  planExceptionsWeek(y);
  const N = planOf(y + 1);
  if (N && !N.launched) prepareAnnualPlan(N);
  annualPlanOpen();
}
// Partie antérieure chargée après le 1er octobre : son premier écran viendra au prochain 1er octobre
function annualPlanInit() {
  if (state.planInit) return;
  state.planInit = true;
  const y = planYearNow(), m = gameDate().getUTCMonth();
  if (m >= ANNUAL_PLAN.month && y >= ANNUAL_PLAN.firstYear && !planOf(y + 1) && !state.planning) state.planDoneFor = Math.max(state.planDoneFor || 0, y + 1);
}
// L'écran s'ouvre le 1er octobre (vérifié chaque jour par l'horloge, et chaque semaine par sécurité)
function annualPlanOpen() {
  annualPlanInit();
  const y = planYearNow(), m = gameDate().getUTCMonth();
  if (m >= ANNUAL_PLAN.month && y >= ANNUAL_PLAN.firstYear && (state.planDoneFor || 0) < y + 1 && !state.planning) openPlanning(y + 1);
}

// ---------- Objectifs annuels, lot 2 : budget prévisionnel et exécuté, bilan du 1er janvier, exceptions en dossiers ----------
// Budget prévisionnel, figé à la validation (octobre) : recettes propres et dépenses courantes au rythme des 12 derniers mois,
// dotation de l'année visée, chantiers publics du programme ; par ministère, son fonctionnement (au rythme d'aujourd'hui)
// et ses chantiers au programme (porteur)
function planBudget(est, year) {
  const H = state.history.slice(-WEEKS_PER_YEAR), k = H.length ? WEEKS_PER_YEAR / H.length : 0;
  const sum = f => H.reduce((t, r) => t + (r[f] || 0), 0) * k;
  const tier = ENDOWMENT.find(e => year - START.year + 1 <= e.upToYear), by = {};
  const add = (m, f, v) => { if (!m || !(v > 0.5)) return; const x = by[m] = by[m] || { opex: 0, capex: 0 }; x[f] += v; };
  for (const m in MINISTRY_OPEX) add(m, 'opex', opexRunning(m) * 12);
  for (const r of est.rows) add(r.ministry, 'capex', r.cost);
  return { own: sum('own'), endowment: tier ? tier.amount : 0, current: sum('recurring'), works: est.total, cap: est.cap, by };
}
// Relevés de l'année du programme : au premier relevé de l'année, la dépense déjà faite par chaque chantier public en cours ;
// chaque semaine, le fonctionnement consommé par chaque ministère
function planYearWeek(P) {
  if (!P.exec) {
    P.exec = { opex: {}, base: {}, maxId: state.nextId };
    for (const p of state.projects) if (!selfBuilt(p) && p.status !== 'done') P.exec.base[p.id] = p.spent || 0;
  }
  for (const m in MINISTRY_OPEX) { const v = opexRunning(m) / WEEKS_PER_MONTH; if (v > 0) P.exec.opex[m] = (P.exec.opex[m] || 0) + v; }
}
// Pourquoi un chantier du programme n'est pas achevé au 31 décembre (matériaux, ouvriers, plafond, fonds)
function projectMissReason(p, capHit) {
  if (!p) return 'chantier retiré du programme';
  if (p.status === 'done') return null;
  const n = `« ${p.name} »`;
  if (p.status === 'draft' || p.status === 'planned') return `${n} : n’a pas pu entrer dans la file`;
  if (p.hold) return `${n} : ${p.hold.kind === 'cap' ? 'plafond' : p.hold.kind === 'plan' ? 'dépassement de coût refusé' : 'fonds'}`;
  if (p.status === 'queued') return `${n} : jamais démarré (${capHit ? 'plafond' : 'pas de place dans la file'})`;
  const b = (p.blockers || [])[0] || '';
  return `${n} : ${!p.working && /manque|camp/.test(b) ? 'matériaux' : !p.working && /ouvrier|corps|actif/.test(b) ? 'ouvriers' : 'pas fini'} (${fmt(Math.round(p.progress * 100))} %)`;
}
function objMissReason(o, capHit) {
  const ids = (o.steps || []).map(s => s.projectId).filter(x => x !== null && x !== undefined);
  const why = [...new Set(ids.map(id => projectMissReason(projectById(id), capHit)).filter(Boolean))];
  if (why.length) return why.join(' ; ');
  if (ids.length) return 'chantiers achevés : leur effet n’a pas suffi';
  return (o.steps || []).length ? 'les étapes engagées n’ont pas suffi' : 'aucune étape engagée';
}
// La fiche du ministre : celui qui a proposé l'objectif ; pour une échéance de la commission, le ministre du porteur
function objMinister(o) {
  const P = state.people || {}, all = [P.governor, ...Object.values(P.ministers || {})].filter(Boolean);
  return (o.desk !== 'commission' && all.find(L => L.name === o.author)) || ministerOf(deskOf(o.ministry)) || null;
}
// Le 1er janvier (premier relevé de l'année), le bilan de l'année close : chaque objectif atteint ou manqué, avec la raison ;
// le budget prévu en octobre face à l'exécuté ; noté dans la fiche de chaque ministre et rangé aux archives du Gouverneur
function reviewAnnualPlan(Q) {
  Q.reviewed = true;
  const R = state.yearReports = state.yearReports || { economy: [], enterprises: [] };
  const eco = (R.economy || []).find(e => e.year === Q.year) || null;
  const W = (state.worksCapHist || []).find(h => h.year === Q.year) || null;
  const capHit = !!W && W.cap > 0 && W.spent >= W.cap - 1;
  const objectives = Q.objectives.map(o => {
    const v = objValue(o), met = !!objMet(o, v), L = objMinister(o);
    return { title: objTitle(o), target: objTargetText(o), value: objFmt(o, v), met, why: met ? '' : objMissReason(o, capHit), ministry: o.ministry, minister: L ? L.name : null, mandatory: !!o.mandatory };
  });
  // Exécuté : comptes de l'année close (rapport annuel), exercice des Travaux publics, relevés du programme
  const X = Q.exec || { opex: {}, base: {}, maxId: Infinity }, by = {};
  const add = (m, f, v) => { if (!m || !(v > 0.5)) return; const x = by[m] = by[m] || { opex: 0, capex: 0 }; x[f] += v; };
  for (const m in X.opex) add(m, 'opex', X.opex[m]);
  for (const p of state.projects) if (!selfBuilt(p)) add(p.ministry, 'capex', p.id in X.base ? (p.spent || 0) - X.base[p.id] : p.id >= X.maxId ? p.spent || 0 : 0);
  const done = { own: eco ? eco.own : null, endowment: eco ? eco.endowment : null, current: eco ? eco.current : null, works: W ? W.spent : null, cap: W ? W.cap : null, by };
  const projects = Q.order.map(id => { const p = projectById(id); return { name: p ? p.name : 'chantier retiré', ministry: p ? p.ministry : null, state: !p ? 'retiré' : p.status === 'done' ? 'achevé' : 'reporté' }; });
  const met = objectives.filter(x => x.met).length;
  R.plans = [{ year: Q.year, objectives, met, projects, budget: Q.budget || null, done, partial: !Q.exec }, ...(R.plans || []).filter(x => x.year !== Q.year)].slice(0, 40);
  // Fiche du ministre : objectifs atteints sur proposés, et ceux qu'il a manqués
  const per = new Map();
  Q.objectives.forEach((o, i) => {
    const L = objMinister(o);
    if (!L) return;
    const x = per.get(L) || { year: Q.year, met: 0, total: 0, missed: [] };
    x.total++;
    if (objectives[i].met) x.met++; else x.missed.push(objectives[i].title);
    per.set(L, x);
  });
  for (const [L, x] of per) L.record = [...(L.record || []).filter(r => r.year !== Q.year), x].slice(-20);
  const late = projects.filter(x => x.state === 'reporté').length, gov = ministerOf('governor');
  addLog(`Bilan des objectifs ${Q.year} : ${fmt(met)} sur ${fmt(objectives.length)} atteints ; ${fmt(late)} chantier${late > 1 ? 's' : ''} du programme reporté${late > 1 ? 's' : ''}. Rangé aux archives du Gouverneur, noté dans la fiche des ministres.`);
  journalOfficiel('governor', gov ? gov.name : '', `Bilan des objectifs ${Q.year}`, `${fmt(met)} objectifs atteints sur ${fmt(objectives.length)}`);
}

// Exceptions du programme, en dossier (au parapheur quand il existera) : chantier arrêté, dépassement de coût, échéance de la commission
const PLAN_EXCEPTIONS = ['planBlocked', 'planOverrun', 'planUrgent'];
// Le remède d'un chantier du programme arrêté : une commande hors réserves (bien importable, ni en stock ni commandé, avec le
// siège du Commerce), ou un recrutement du corps (ouvriers tous pris, sans poste vacant) ; sans remède, pas de dossier
function blockedRemedy(p) {
  const d = depotById(p.depotId);
  if (d && hqBuilt('commerce')) for (const m in p.materials) {
    const short = p.materials[m] - p.consumed[m] - (d.stock[m] || 0) - giftOn(p, m), w = materialWhere(m, d);
    if (short < 1e-6 || GOODS[m].localOnly || w.road + w.port + w.sea >= 0.5) continue;
    const qty = Math.ceil(short), q = importQuote(m, qty);
    return { kind: 'import', good: m, qty, cost: q.cost, delay: `arrivée le ${shortDate(q.arriveDay)}`,
      text: `${GOODS[m].name.toLowerCase()} manque, ni en stock ni commandé`, effect: `Commander ${cargo(m, qty)} hors réserves, livrés au chantier.` };
  }
  for (const q in p.labor) {
    if (p.laborDone[q] >= p.labor[q].monthMen - 1e-9 || (p.workers[q] || 0) > 0 || corpsWanted(q) > corpsHired(q)) continue;
    const target = Math.min(corpsCap(q), (state.corps[q] || 0) + p.labor[q].max);
    if (target <= corpsWanted(q)) continue;
    return { kind: 'corps', q, target, cost: 0, delay: 'le corps recrute 15 % de l’écart par semaine', text: `les ouvriers ${q} du corps sont tous pris`, effect: `Porter le corps des ouvriers à ${fmtP(target)} ${q}.` };
  }
  return null;
}
function planExceptionCheck(type, p, y) {
  const A = ANNUAL_PLAN;
  if (type === 'planBlocked') {
    if (p.status !== 'active' || p.hold || (p.stuckWeeks || 0) < A.blockedWeeks) return null;
    const r = blockedRemedy(p);
    if (!r) return null;
    return { ministry: 'works', title: `Chantier arrêté : ${p.name}`, text: `Depuis ${fmt(p.stuckWeeks)} semaines, ${p.name} (programme ${y}) n’avance plus : ${r.text}.`,
      cost: r.cost, delay: r.delay, effect: r.effect, refusal: 'Le chantier attend ; l’objectif peut être manqué.', data: { kind: r.kind, good: r.good, qty: r.qty, q: r.q, target: r.target } };
  }
  if (type === 'planOverrun') {
    if (p.status !== 'active' || p.hold || p.overrunOk || !p.planCost) return null;
    const est = (p.spent || 0) + projectPlan(p).total * Math.max(0, 1 - p.progress);
    if (est <= p.planCost * (1 + A.overrunShare)) return null;
    return { ministry: p.ministry, title: `Dépassement de coût : ${p.name}`, noPenalty: true, acceptLabel: 'Continuer', refuseLabel: 'Suspendre jusqu’au 1er janvier',
      text: `Prévu ${fmt(p.planCost)} au programme, ${p.name} coûtera environ ${fmt(est)} (+${fmt((est / p.planCost - 1) * 100)} %) : ${fmt(p.spent || 0)} déjà dépensés, le reste au prix d’aujourd’hui.`,
      cost: 0, delay: 'immédiat', effect: 'Continuer : le surcoût est pris sur le plafond des Travaux publics de l’année.', refusal: `Suspendre le chantier : il reprend le 1er janvier ${y + 1}, en tête du programme.`, data: {} };
  }
  // Échéance de la commission : le chantier attend encore dans la file, derrière un chantier sans échéance de la commission
  // (hors programme, ou ordre changé) ; un seul dossier de ce genre à la fois
  const P = planOf(y), dueOf = x => { const o = P && P.objectives.find(z => z.mandatory && z.dueDay !== null && z.dueDay !== undefined && z.steps.some(s => s.projectId === x.id)); return o ? o.dueDay : null; };
  const due = dueOf(p);
  if (due === null || p.status !== 'queued' || due - state.day > A.urgentMonths * 30.44 || state.dossiers.some(d => d.type === 'planUrgent')) return null;
  const order = worksOrder().filter(x => x.status === 'queued'), rank = order.indexOf(p) + 1;
  if (!order.slice(0, rank - 1).some(x => dueOf(x) === null)) return null;
  const o = { dueDay: due };
  return { ministry: p.ministry, title: `Échéance de la commission : ${p.name}`, text: `La commission exige ${p.name} avant le ${shortDate(o.dueDay)} ; il attend encore dans la file des Travaux publics (rang n° ${fmt(rank)}).`,
    cost: 0, delay: 'immédiat', effect: 'Le mettre en tête de la file : il démarre à la première place libre.', refusal: 'Il garde son rang ; l’échéance de la commission peut être manquée.', data: {} };
}
// Un dossier d'exception toujours d'actualité ?
function planExceptionStill(d) {
  const p = projectById(d.data.projectId);
  if (!p) return false;
  if (d.type === 'planUrgent') return p.status === 'queued';
  return p.status === 'active' && !p.hold && (d.type !== 'planBlocked' || (p.stuckWeeks || 0) >= ANNUAL_PLAN.blockedWeeks);
}
// Chaque semaine : avancement des chantiers du programme, dossiers devenus sans objet retirés, nouveaux dossiers
function planExceptionsWeek(y) {
  state.dossiers = state.dossiers.filter(d => !PLAN_EXCEPTIONS.includes(d.type) || planExceptionStill(d));
  for (const p of state.projects) {
    if (selfBuilt(p) || !(p.planYear === y || p.carriedTo === y) || !['active', 'queued'].includes(p.status)) continue;
    if (p.status === 'active' && !p.hold) { p.stuckWeeks = p.progress > (p.lastProg ?? -1) + 1e-9 ? 0 : (p.stuckWeeks || 0) + 1; p.lastProg = p.progress; }
    else p.stuckWeeks = 0;
    for (const type of PLAN_EXCEPTIONS) {
      if (state.dossiers.some(d => d.type === type && d.data.projectId === p.id) || ((p.excAt || {})[type] || 0) > state.day) continue;
      const made = planExceptionCheck(type, p, y);
      if (!made) continue;
      state.dossiers.push({ id: state.nextId++, type, day: state.day, until: 0, groups: {}, ...made, data: { ...made.data, projectId: p.id } });
      addLog(`Exception au programme ${y}, dossier du ministère ${bureauName(made.ministry)} : ${made.title.toLowerCase()}.`);
    }
  }
}
// Décision sur un dossier d'exception (accepter ou refuser ; reporter suit la règle commune)
function decidePlanException(d, accept) {
  const p = projectById(d.data.projectId);
  if (accept && d.cost > spendableCapital()) { d.until = state.day + DOSSIER.postponeWeeks * 7; return NO_CAPITAL + ' Le dossier attendra.'; }
  state.dossiers = state.dossiers.filter(x => x !== d);
  if (!p) return null;
  p.excAt = { ...(p.excAt || {}), [d.type]: !accept && d.type === 'planUrgent' ? Math.round((Date.UTC(planYearNow() + 1, 0, 1) - Date.UTC(START.year, 0, 1)) / 86400000) : state.day + ANNUAL_PLAN.exceptionWeeks * 7 };
  const what = d.title.toLowerCase();
  if (accept) {
    if (d.type === 'planBlocked' && d.data.kind === 'import') placeImport(d.data.good, d.data.qty, false, 'state', null, p.depotId);
    else if (d.type === 'planBlocked' && d.data.kind === 'corps') { if (state.corpsDismissed) recallCorps(); state.corps[d.data.q] = Math.max(state.corps[d.data.q] || 0, d.data.target); }
    else if (d.type === 'planOverrun') p.overrunOk = true;
    else if (d.type === 'planUrgent') p.priority = Math.min(...worksOrder().map(prioOf)) - 1;
    p.history.unshift({ day: state.day, msg: `Dossier accepté : ${what}.` });
    addLog(`Dossier accepté : ${what}.`);
  } else {
    if (d.type === 'planOverrun') holdProject(p, 'plan', 'reporté au 1er janvier (dépassement de coût refusé)');
    else changeLoyalty(d.ministry, -LOYALTY.refuse);
    p.history.unshift({ day: state.day, msg: `Dossier refusé : ${what}.` });
    addLog(`Dossier refusé : ${what}.${d.noPenalty ? '' : ` Le ministère ${bureauName(d.ministry)} le prend mal.`}`);
  }
  return null;
}
