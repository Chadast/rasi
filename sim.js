'use strict';
// sim.js – état du jeu, génération de la carte, boucle hebdomadaire, rendu, sauvegarde.

// ================= Outils =================
const S = MAP.size;
const idx = (x, y) => y * S + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < S && y < S;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => Math.round(n).toLocaleString('fr-FR');
const fmtSigned = n => (Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : '') + fmt(Math.abs(n));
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
  const N = S * S, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const src = idx(a.x, a.y), dst = idx(b.x, b.y);
  dist[src] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < N; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0 || u === dst) break;
    done[u] = 1;
    const ux = u % S, uy = (u / S) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const v = (dx || dy) && cellAt(ux + dx, uy + dy);
      if (!isLandCell(v)) continue;
      const vi = idx(v.x, v.y);
      const step = (state.cells[u].cartCross + v.cartCross) / 2 * (dx && dy ? Math.SQRT2 : 1);
      if (best + step < dist[vi]) { dist[vi] = best + step; prev[vi] = u; }
    }
  }
  if (!isFinite(dist[dst])) return null;
  const path = [];
  for (let i = dst; i !== -1; i = prev[i]) path.unshift([i % S, (i / S) | 0]);
  return path;
}

function newGame(seed = MAP.seed) {
  const { cells, riverPath } = generateMap(seed);
  const landing = findLanding(cells, riverPath);
  cells[idx(landing.x, landing.y)].pop = START.colonists;
  state = {
    version: SAVE_VERSION,
    seed,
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
      visiwani: { open: false, quotaPerYear: IMMIGRATION.visiwani.quotaPerYear, years: IMMIGRATION.visiwani.years, wage: IMMIGRATION.visiwani.wage, renew: false, next: 0 },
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
    suspended: [],    // ministères dont les chantiers sont arrêtés faute de trésorerie
    debt: { reserve: 0, open: false, bonds: [] },
    dossiers: [],
    cooldown: {},
    shipCount: 0,
    workforce: {},                     // actifs libres après l'administration, par qualification (recalculé chaque semaine)
    corps: { ...CORPS_START },         // corps des ouvriers voulu par les Travaux publics
    projects: [],
    stages: [],     // étapes de piste : sites possibles de futurs bourgs
    facilities: [], // exploitations en régie : forêt, carrière, scierie
    towns: [],      // bourgs officiels (premier urbanisme)
    surveys: [],    // prospections en cours
    facilityWorkers: { N: 0, Q: 0 },
    weekProdWages: 0,
    weekWages: 0,
    history: [],    // une ligne par semaine pour l'Institut des statistiques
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
  state.traders = { cash: TRADERS.startCash, loan: 0 };
  ensureMoneyState(); // crée aussi la société de transport (capital versé par le Trésor) et les chefs d'entreprise
  addLog(`Débarquement de ${fmt(START.colonists)} colons. Le navire a laissé ${fmt(START_STOCK.food)} t de vivres, ${fmt(START_STOCK.tools)} caisses d’outils et ${fmt(TRANSPORT.startCarts)} charrettes. Préfecture, poste de police et douane ouvrent au débarquement.`);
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

const depotById = id => state.depots.find(d => d.id === id);
const portDepot = () => depotById(state.port.depotId);
// Tous les ports (le premier, puis les suivants) ; le port d'un navire ; le port le plus proche d'un dépôt
const allPorts = () => [state.port, ...(state.extraPorts || [])];
const portOf = id => allPorts().find(P => P.depotId === id) || state.port;
const isPortDepot = d => allPorts().some(P => P.depotId === d.id);
// Niveau d'un port (anciennes parties : déduit du quai)
const portLevel = P => P.level || (P.unloadTPerWeek >= 400 ? 'extended' : P.built ? 'port' : P.jetty ? 'jetty' : 'beach');
// Quai effectif : il faut payer et pourvoir les dockers du Commerce
const quayCapacity = P => P.unloadTPerWeek * (portLevel(P) === 'beach' ? 1 : Math.max(0.3, funded('commerce') * staffed('commerce'))) * (P.shedShort ? QUAY_SHEDS.shortQuay : 1);
const nearestPort = d => allPorts().slice().sort((a, b) => cartDays(cellOf(depotById(a.depotId)), cellOf(d)) - cartDays(cellOf(depotById(b.depotId)), cellOf(d)))[0];
const depotAt = c => state.depots.find(d => d.x === c.x && d.y === c.y);
const cellOf = o => cellAt(o.x, o.y);
const dateOf = day => new Date(Date.UTC(START.year, 0, 1 + day));
const shortDate = day => dateOf(day).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const qtyLabel = (good, q) => `${fmt(q)} ${GOODS[good].unit}`;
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
  for (const src of land) {
    const dist = out.subarray(src * N, src * N + N);
    const done = new Uint8Array(N);
    dist[src] = 0;
    for (;;) {
      let u = -1, best = Infinity;
      for (const i of land) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0) break;
      done[u] = 1;
      const ux = u % S, uy = (u / S) | 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const v = cellAt(ux + dx, uy + dy);
          if (!isLandCell(v)) continue;
          const vi = idx(v.x, v.y);
          const step = (state.cells[u][field] + v[field]) / 2 * (dx && dy ? Math.SQRT2 : 1);
          if (best + step < dist[vi]) dist[vi] = best + step;
        }
      }
    }
  }
  return out;
}
const travelDays = (a, b) => travel[idx(a.x, a.y) * S * S + idx(b.x, b.y)];
const cartDays = (a, b) => cartTravel[idx(a.x, a.y) * S * S + idx(b.x, b.y)];

// Couverture : pleine dans un rayon, puis décroissante jusqu'à zéro ; meilleure valeur retenue
function computeCoverage() {
  for (const c of state.cells) {
    let best = 0;
    if (isLandCell(c)) {
      for (const o of state.offices) {
        const t = OFFICE_TYPES[o.type];
        if (t.noCoverage) continue;
        const d = Math.max(0, Math.hypot(c.x - o.x, c.y - o.y) * MAP.cellKm - (c.road ? ROAD.coverageKm : 0)); // une route porte l'administration plus loin
        // couverture × capacité du bureau (le budget du ministère qui le tient)
        const v = (d <= t.fullKm ? 1 : d >= t.zeroKm ? 0 : 1 - (d - t.fullKm) / (t.zeroKm - t.fullKm)) * funded(t.ministry) * staffed(t.ministry);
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
  return tier ? tier.amount : 0;
}

// ================= Budget de fonctionnement (OPEX) =================
const budgetShare = id => state.budgets[id] ?? 1;          // curseur : part du besoin allouée
const funded = id => Math.min(1, budgetShare(id));          // part du besoin effectivement financée
const bureauName = id => BUREAUS.find(b => b.id === id).name;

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
  for (const id in MINISTRY_OPEX) for (const q in MINISTRY_OPEX[id].staff || {}) add(id, q, MINISTRY_OPEX[id].staff[q]);
  for (const o of state.offices) for (const q in OFFICE_TYPES[o.type].staff || {}) add(OFFICE_TYPES[o.type].ministry, q, OFFICE_TYPES[o.type].staff[q]);
  if (immigrationOpen()) for (const q in IMMIGRATION.officeStaff) add('interior', q, IMMIGRATION.officeStaff[q]);
  add('commerce', 'N', totalCarts());
  for (const P of allPorts()) for (const [q, n] of Object.entries(PORT_LEVELS[portLevel(P)].staff)) add('commerce', q, n);
  add('foreign', 'D', state.diplomats);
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
const staffed = id => { const p = (state.labor && state.labor.posts[id]) || {}; return Math.min(1, ...Object.keys(p).map(q => state.labor.fill[q])) * hqFactor(id); };
// Sièges des ministères : bâti (ou hérité d'une partie antérieure) ; un essentiel sans siège agit de façon limitée,
// un périphérique sans siège n'existe pas encore
const hqType = id => MINISTRY_HQ.essential[id] || MINISTRY_HQ.peripheral[id];
const hqBuilt = id => !hqType(id) || (state.hqGranted || []).includes(id) || state.projects.some(p => p.type === hqType(id) && p.status === 'done')
  || (id === 'health' && state.offices.some(o => o.type === 'dispensary'));
const ministryActive = id => !MINISTRY_HQ.peripheral[id] || hqBuilt(id);
const ministryLimited = id => !!MINISTRY_HQ.essential[id] && !hqBuilt(id);
const hqFactor = id => ministryLimited(id) ? MINISTRY_HQ.limitedEfficiency : 1;
const hqStatus = id => !hqType(id) ? '' : hqBuilt(id) ? `${PROJECTS[hqType(id)].name} : bâti.`
  : MINISTRY_HQ.peripheral[id] ? `Ministère inactif tant que son bâtiment (${PROJECTS[hqType(id)].name.toLowerCase()}) n’est pas construit : ni dossiers, ni ${id === 'foreign' ? 'missions' : 'action'}. Le lancer depuis les Chantiers.`
  : `Action limitée tant que son bâtiment (${PROJECTS[hqType(id)].name.toLowerCase()}) n’est pas construit : effet à ${fmt(MINISTRY_HQ.limitedEfficiency * 100)} %, ${fmt(MINISTRY_HQ.limitedProjects)} chantiers à la fois.`;
const adminVacant = q => state.labor ? Math.max(0, (state.labor.total[q] || 0) - laborPool(q)) : 0;
// Actifs libres pour le corps : après l'administration et les exploitations
const availableLabor = q => Math.max(0, (state.workforce[q] || 0) - (state.facilityWorkers[q] || 0));
const corpsHired = q => Math.min(state.corps[q] || 0, availableLabor(q));          // embauchés (payés)
const corpsSize = q => Math.floor(corpsHired(q) * funded('works') + 1e-9);          // présents si le budget suit

// Besoin mensuel de fonctionnement d'un ministère
function opexNeed(id) {
  const o = MINISTRY_OPEX[id];
  if (!o || !ministryActive(id)) return 0;
  let m = 0;
  if (o.staff) for (const q in o.staff) m += o.staff[q] * WAGES[q];
  if (o.corps) for (const q in state.corps) m += corpsHired(q) * WAGES[q];
  if (o.offices) m += state.offices.filter(x => OFFICE_TYPES[x.type].ministry === id).reduce((s, x) => s + OFFICE_TYPES[x.type].opexMonth, 0);
  if (o.carts && !state.snt) m += totalCarts() * TRANSPORT.driverWageMonth; // la société de transport paie ses charretiers
  if (o.ports) m += allPorts().reduce((t, P) => t + PORT_LEVELS[portLevel(P)].opexMonth, 0);
  if (o.diplomats) m += state.diplomats * WAGES.D;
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
const contractPremiumMonth = () => (state.groups.contract.actives.N || 0) * Math.max(0, state.channels.visiwani.wage - 1) * WAGES.N;
// Camps laissés habités, hors des bourgs officiels : la commune n'existe pas encore, les Travaux publics les entretiennent
const keptCamps = () => state.projects.filter(p => p.camp && p.camp.status === 'hamlet' && !townAt(cellAt(p.x, p.y)));
// Flux de la semaine en cours (douane, quai, dividendes, ventes de l'État, or…)
const flow = (k, v) => { state.wk[k] = (state.wk[k] || 0) + v; };
const lastFlow = k => (state.lastWk || {})[k] || 0;
// Un paiement reçu par les ménages (salaires, bénéfices, ventes des indépendants), noté pour le PIB par les revenus
const toHH = (kind, v, tag = kind) => { state.purse[kind] += v; flow('hh_' + tag, v); };
// Bilan d'un bien dans la semaine : production, consommations, échanges (pour le bilan des ressources de l'Économie)
const gflow = (g, k, v) => { if (!(v > 0)) return; const x = state.gw[g] = state.gw[g] || {}; x[k] = (x[k] || 0) + v; };
const opexConsumed = id => opexNeed(id) * funded(id);
// Effet du financement : 1 si tout est payé, jusqu'au plancher du ministère sinon
// Postes vacants : un ministère à moitié pourvu travaille à moitié
const efficiency = id => { const o = MINISTRY_OPEX[id]; return o ? (o.floor + (1 - o.floor) * funded(id)) * staffed(id) : 1; };
const totalCarts = () => state.depots.reduce((s, d) => s + (d.carts || 0), 0);
// Charrettes en service : d'un entrepôt, ou de tout le pays ; le budget et les postes du Commerce font rouler les charretiers
const cartsInService = w => w ? Math.floor((w.carts || 0) * (state.snt ? 1 : funded('commerce') * staffed('commerce')) + 1e-9) : warehouses().reduce((s, x) => s + cartsInService(x), 0);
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
  // Le corps est payé dans l'OPEX des Travaux publics, sauf la part imputée aux chantiers (salaires des chantiers)
  const opex = Math.max(0, Object.keys(MINISTRY_OPEX).reduce((s, id) => s + opexConsumed(id), 0) / WEEKS_PER_MONTH - state.weekWages);
  const works = state.weekWages; // salaires des chantiers de la semaine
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

// Déficit : dette locale si elle est ouverte, sinon arrêt des chantiers ministère par ministère
function financeDeficit(a) {
  const monthExp = monthlyExpenses();
  if (!state.debt.open && state.debt.reserve >= DEBT.reserveMonths * monthExp) {
    state.debt.open = true;
    addLog(`La réserve privée (épargne des ménages) atteint ${fmt(state.debt.reserve)}, trois mois de dépenses récurrentes de l’État : le marché de la dette locale s’ouvre.`);
  }
  // Trésorerie négative : obligations si le marché est ouvert (elles financent tout) ; sinon crédit de trésorerie,
  // mais seulement à hauteur du déficit courant de la semaine (fonctionnement, intérêts, pénalités, mensualités)
  const currentDeficit = Math.max(0, -(a.own + a.endowment - a.opex - a.interest - (a.penalties || 0) - (a.loanPaid || 0)));
  if (state.treasury < 0) {
    // Crédit de trésorerie plafonné : son encours ne dépasse pas quelques mois de dépenses récurrentes
    const creditOut = state.debt.bonds.filter(b => b.kind === 'crédit de trésorerie').reduce((t, b) => t + b.principal, 0);
    const capRoom = Math.max(0, DEBT.creditCapMonths * monthExp - creditOut);
    const amount = Math.min(-state.treasury, Math.max(0, state.debt.reserve), state.debt.open ? Infinity : Math.min(currentDeficit, capRoom));
    if (amount >= 1) {
      const bond = state.debt.open
        ? { rate: DEBT.ratePerYear, years: DEBT.maturityYears, kind: 'obligation' }
        : { rate: DEBT.creditRate, years: DEBT.creditYears, kind: 'crédit de trésorerie' };
      // Les emprunts d'un même mois s'ajoutent à la même ligne
      const last = state.debt.bonds[state.debt.bonds.length - 1];
      if (last && (last.kind || 'obligation') === bond.kind && dateOf(last.issueDay).getUTCMonth() === gameDate().getUTCMonth() && state.day - last.issueDay < 31) last.principal += amount;
      else state.debt.bonds.push({ id: state.nextId++, principal: amount, rate: bond.rate, kind: bond.kind, issueDay: state.day, maturityDay: state.day + Math.round(bond.years * 365.25) });
      state.debt.reserve -= amount;
      state.treasury += amount;
      a.borrowed += amount;
      if (!(last && state.day - last.issueDay < 31 && last.principal > amount)) addLog(state.debt.open
        ? `Émission automatique d’obligations à ${fmt(DEBT.maturityYears)} ans : ${fmt(amount)} à ${fmt(DEBT.ratePerYear * 100)} %.`
        : `Crédit de trésorerie sur l’épargne privée : ${fmt(amount)} à ${fmt(DEBT.creditRate * 100)} %, remboursable dans ${fmt(DEBT.creditYears)} an.`);
    }
  }
  if (state.treasury < 0) {
    const id = STOP_ORDER.find(m => !state.suspended.includes(m) && state.projects.some(p => p.ministry === m && p.status === 'active'));
    if (id) {
      state.suspended.push(id);
      addLog(`Trésorerie vide : les chantiers du ministère ${bureauName(id)} sont arrêtés. Les dépenses en capital ne se financent pas à court terme : il faut ${state.debt.open ? 'que l’épargne privée se reconstitue' : 'le marché des obligations (encore fermé)'}, un crédit bilatéral (mission « crédit » aux Relations extérieures) ou des recettes.`);
    }
  } else if (state.suspended.length && state.treasury >= monthExp * BUDGET.resumeMonths) {
    const id = state.suspended.pop();
    addLog(`La trésorerie se reconstitue : les chantiers du ministère ${bureauName(id)} reprennent.`);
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
// Douane d'une importation : réduite sur les produits couverts par un accord avec baisse réciproque
const customsFor = (r, g) => customsRate() * (1 - agreementCut(r, g));
const borderDepot = () => state.border ? depotById(state.border.depotId) : null;
const routeOpen = r => ROUTES[r].mode === 'sea' || !!borderDepot();
const entryDepot = (r, d = null) => ROUTES[r].mode === 'sea' ? (d ? depotById(nearestPort(d).depotId) : portDepot()) : borderDepot();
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
const cifAt = (r, g, P = state.port) => GOODS[g].importPrice * sellsAt(r, g) + routeFreight(r, P) * GOODS[g].tons;
// Route la moins chère pour livrer g au dépôt d : prix, fret, douane, puis transport terrestre depuis l'entrée
function bestRoute(g, d = portDepot()) {
  let best = null;
  for (const r in ROUTES) {
    if (!sellsAt(r, g) || !routeOpen(r)) continue;
    // Par mer : le port le moins cher, fret de la route jusqu'à ce port puis transport terrestre jusqu'au dépôt
    const ports = ROUTES[r].mode === 'sea' ? allPorts() : [null];
    for (const P of ports) {
      const entry = P ? depotById(P.depotId) : borderDepot();
      const cost = cifAt(r, g, P || state.port) * (1 + customsFor(r, g)) + landCost(g, entry, d);
      if (!best || cost < best.cost) best = { route: r, cost, entry, port: P };
    }
  }
  return best;
}
// Prix du marché intérieur, au port : parité importation (l'huile de palme, qui ne s'importe pas, au prix mondial)
const marketPrice = g => { if (GOODS[g].exportOnly) return GOODS[g].importPrice; const b = bestRoute(g); return b ? b.cost : GOODS[g].importPrice; };
const leadWeeks = (r, P = state.port) => IMPORT.loadingWeeks + ROUTES[r].weeks + (ROUTES[r].mode === 'sea' && sideDistance(r, P) > PORT_FREIGHT.extraWeekBeyond ? 1 : 0);

function importQuote(good, qty, route = null, portId = null) {
  const g = GOODS[good];
  const r = route || (bestRoute(good) || { route: 'bahari' }).route;
  const P = (portId && allPorts().find(x => x.depotId === portId)) || state.port;
  const tons = qty * g.tons;
  const value = qty * g.importPrice * (sellsAt(r, good) || 1);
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
function placeImport(good, qty, auto = false, owner = 'state', route = null, forDepot = null, toPort = null) {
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
    state.ships.push({ id: state.nextId++, name, good, qty: Math.min(left, perShip), orderDay: state.day, arriveDay: q.arriveDay, status: 'sea', route: q.route, owner, land, forDepot, portId: land ? null : toPort || state.port.depotId, unitCost: q.cost / qty });
  }
  flow('customs', q.customs);
  if (!g.migrants) gflow(good, owner === 'private' ? 'importPrivate' : 'importState', qty);
  if (owner === 'state') { state.pendingImports += q.cost; flow('goldOutState', q.value + q.freight); }
  else if (owner === 'snd') { state.snd.cash -= q.cost; state.snd.week.purchases += q.cost; state.snd.cum.purchases += q.cost; flow('goldOutState', q.value + q.freight); }
  else if (owner === 'snt') { state.snt.cash -= q.cost; flow('goldOutState', q.value + q.freight); }
  else {
    // Les commerçants paient leur cargaison (douane comprise) ; à court, ils empruntent à l'épargne
    const T = state.traders;
    T.cash -= q.cost;
    if (T.cash < 0) { const lent = Math.min(-T.cash, state.debt.reserve); state.debt.reserve -= lent; T.cash += lent; T.loan += lent; }
    flow('goldOutPrivate', q.value + q.freight);
  }
  extOut('imports', q.value + q.freight);
  const who = owner === 'private' ? 'Les commerçants importent' : (auto ? 'Importation automatique' : 'Commande spéciale') + (owner === 'snd' ? ' de la Société de distribution' : '');
  if (owner !== 'private') addLog(`${who} de ${R.name} : ${cargo(good, qty)} pour ${fmt(q.cost)} (douane ${fmt(q.customs)}), ${land ? 'par la frontière' : q.ships + ' navire' + (q.ships > 1 ? 's' : '')}, arrivée prévue le ${shortDate(q.arriveDay)}.`);
  return null;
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
  return P ? PORT_LEVELS[portLevel(P)].capacityT : (d.capacity || WAREHOUSE.capacityT) * (1 + WAREHOUSE_EXPAND.perLevel * ((d.level || 1) - 1)); };
const stockTons = d => Object.entries(d.stock).reduce((t, [g, q]) => t + (GOODS[g].well ? 0 : Math.max(0, q) * GOODS[g].tons), 0);
const incomingTons = d => state.transports.filter(o => o.to === d.id).reduce((t, o) => t + o.qty * GOODS[o.good].tons, 0)
  + state.inTransit.filter(x => x.to === d.id).reduce((t, x) => t + x.qty * GOODS[x.good].tons, 0);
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
const incomingTo = (d, g) => sumQty(state.transports, o => o.to === d.id && o.good === g) + sumQty(state.inTransit, t => t.to === d.id && t.good === g);
const promisedFrom = (d, g) => sumQty(state.transports, o => o.from === d.id && o.good === g);
const freeStock = (d, g) => (GOODS[g].well && d.id === state.port.depotId) ? Infinity : Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g));
const byDistanceFrom = (d, list) => list.sort((a, b) => travelDays(cellOf(d), cellOf(a)) - travelDays(cellOf(d), cellOf(b)));
const localOutput = g => state.facilities.filter(f => FACILITIES[f.type].output === g).reduce((s, f) => s + f.lastOutput, 0);

// Ce que chaque dépôt doit avoir : matériaux des chantiers, vivres et eau des camps, intrant des ateliers, réserves
function stockTargets() {
  const targets = new Map(); // clé « dépôt:bien » → { depot, good, qty, reserve, project }
  const add = (depot, good, qty, project = null, isReserve = false, noImport = false) => {
    if (qty <= 0) return;
    const k = depot.id + ':' + good + (noImport ? ':export' : ''); // le volume à exporter est un besoin à part, jamais importé
    const t = targets.get(k) || { depot, good, qty: 0, reserve: 0, project, noImport };
    t.qty += qty;
    if (isReserve) t.reserve += qty;
    targets.set(k, t);
  };
  const port = portDepot();
  for (const p of state.projects) {
    if (p.status !== 'active' || p.type === 'road' || !p.depotId || state.suspended.includes(p.ministry)) continue;
    const d = depotById(p.depotId);
    const weeksLeft = Math.max(1, projectPlan(p).minWeeks * (1 - p.progress));
    const share = Math.min(1, LOGISTICS.supplyHorizonWeeks / weeksLeft);
    for (const m in p.materials) add(d, m, (p.materials[m] - p.consumed[m]) * share, p.id);
    if (p.camp && p.camp.status === 'active') for (const [g, rate] of campNeeds(p)) add(d, g, maxWorkers(p) * rate * (CAMP.bufferWeeks + 1), p.id);
  }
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
    add(depotById(f.depotId), 'tools', crew * ENTERPRISE.toolWearPerWorkerMonth / WEEKS_PER_MONTH * ENTERPRISE.toolBufferWeeks);
    if (!isWorkshop(def) || f.ruin) continue;
    const crews = crewsOf(def, f.wanted);
    for (const [g, per] of Object.entries(inputsOf(def))) {
      // Intrant importé : de quoi tenir aussi pendant la traversée du prochain navire
      const weeks = LOGISTICS.inputBufferWeeks + (localOutput(g) > 0 ? 0 : LOGISTICS.importLeadWeeks);
      add(depotById(f.depotId), g, crews * def.crewOutputMonth / WEEKS_PER_MONTH * per * weeks);
    }
  }
  // Logement et quai : quatre semaines de bois, à l'entrepôt le plus proche de chaque chantier de places, et au port
  {
    const hs = housingState(), want = Math.min(HOUSING.maxPlacesPerWeek, Math.max(0, hs.pop * (1 + HOUSING.vacancy) - hs.capacity)) * 4;
    const site = housingSites()[0];
    const w = site && reachableWarehouses(site.c)[0];
    const upkeep = Object.values(state.places || {}).reduce((t, n) => t + n, 0) * HOUSING.upkeepYear / WEEKS_PER_YEAR * 4;
    if (w) for (const [g, q] of Object.entries(HOUSING.perPlace)) add(w, g, (want + upkeep) * q);
    for (const P of allPorts()) add(depotById(P.depotId), 'sawnWood', (QUAY_SHEDS[portLevel(P)] || 0) / WEEKS_PER_MONTH * 4);
  }
  for (const w of warehouses()) for (const g in w.reserve || {}) add(w, g, w.reserve[g], null, true);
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
    if (!(x.good in surplusLeft)) surplusLeft[x.good] = Math.min(nationalSurplus(x.good, [...targets.values()]), exportableStock(x.good, x.price));
    const q = Math.min(surplusLeft[x.good], x.left);
    const at = x.sea ? exportPort(x.good) : border;
    if (at && q > 0.5) { add(at, x.good, q, null, false, true); surplusLeft[x.good] -= q; }
  }
  return [...targets.values()];
}
// ---------- Ventes sous accord commercial ----------
// Vivres : un mois de besoin des ménages reste au pays
const householdKeep = g => (g === 'food' || g === 'fish') && state.hh ? state.hh.needT * WEEKS_PER_MONTH : 0;
// Excédent national par rapport à la demande intérieure : stocks des dépôts, moins les besoins des chantiers, camps et ateliers,
// les réserves des entrepôts et un mois de vivres des ménages
function nationalSurplus(g, targets) {
  const stock = state.depots.filter(d => !d.mobile).reduce((t, d) => t + Math.max(0, d.stock[g] || 0), 0);
  const kept = targets.filter(t => t.good === g && !t.noImport).reduce((t, x) => t + x.qty, 0);
  return stock - kept - householdKeep(g);
}
// Qui peut exporter : les producteurs (entreprises publiques et sociétés privées), sur leur invendu.
// La Société de distribution ne vend qu'à l'intérieur (chantiers, entreprises, sociétés) : ses stocks importés ne s'exportent pas.
// Avec un prix plancher (vente sous accord), un producteur ne vend pas en dessous de son coût de revient.
const sellerUnitCost = e => e.cum && e.cum.output >= 1 ? (e.cum.wages + e.cum.inputs + e.cum.transport + e.cum.wear) / e.cum.output : 0;
const exportSellers = (g, price = null) => sellersOf(g).filter(e => price === null || sellerUnitCost(e) <= price);
const exportableStock = (g, price = null) => exportSellers(g, price).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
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
  const held = {}; // ce que chaque dépôt doit garder (réserves et besoins sur place) : non exportable, clé « dépôt:bien »
  const targets = stockTargets();
  for (const t of targets) if (!t.noImport) held[t.depot.id + ':' + t.good] = (held[t.depot.id + ':' + t.good] || 0) + t.qty; // ce qu'on achemine pour l'export reste vendable
  // Pour l'export, seuls les besoins des chantiers, camps et ateliers sont gardés : les contrats peuvent puiser dans les réserves
  const heldExport = {};
  for (const t of targets) if (!t.noImport) heldExport[t.depot.id + ':' + t.good] = (heldExport[t.depot.id + ':' + t.good] || 0) + t.qty - t.reserve;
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
    const coming = sumQty(state.ships, s => s.good === g && s.owner !== 'private' && ROUTES[s.route || 'bahari'].mode === ROUTES[r].mode && (s.land || (s.portId || state.port.depotId) === toPort));
    let qty = Math.ceil(shortfall[k] - coming - local);
    // Jamais plus de 100 t d'un même bien en mer à la fois : les gros chantiers sont servis par cargaisons successives
    const atSeaT = sumQty(state.ships, s => s.good === g && s.owner !== 'private') * GOODS[g].tons;
    qty = Math.min(qty, Math.floor((LOGISTICS.maxAtSeaT - atSeaT) / GOODS[g].tons));
    if (qty <= 0) continue;
    // Petite commande : inutile si une cargaison apporte déjà ce bien ; sinon on la passe (sans elle, le chantier attendrait)
    if (qty * GOODS[g].importPrice < LOGISTICS.minImportValue && state.ships.some(x => x.good === g && x.owner !== 'private')) continue;
    const err = placeImport(g, qty, true, 'snd', r, null, toPort);
    if (err) state.importBlocked[g] = err;
    else state.trade.imports[g] = (state.trade.imports[g] || 0) + qty;
  }
  exportSurplus(heldExport, held, targets);
}

// 4 b. Exportations : le surplus du port part vers les pays sous contrat, dans la limite du contrat et du quai
// Prix FOB : ce que l'acheteur paierait ailleurs (prix mondial et son fret habituel), moins le fret depuis Rasi
const exportPrice = (g, partner) => GOODS[g].importPrice + (EXPORT.refFreightPerTon - ROUTES[partner].freightPerTon) * GOODS[g].tons;
// Le port d'où part un export par mer : le plus proche du site qui produit le plus de ce bien (sinon le port principal)
function exportPort(g) {
  const f = state.facilities.filter(x => FACILITIES[x.type].output === g).sort((a, b) => b.lastOutput - a.lastOutput)[0];
  return f ? depotById(nearestPort(depotById(f.depotId)).depotId) : portDepot();
}
const exportDutyRate = g => TRADE_TAX.exportDutyGoods.includes(g) ? TRADE_TAX.exportDuty : 0;

function exportSurplus(held, heldAll = held, targets = []) {
  const quayLeft = {}; for (const P of allPorts()) quayLeft[P.depotId] = Math.max(0, quayCapacity(P) - (P.lastUnloadedT || 0)); // le quai sert aussi au chargement
  for (const c of state.contracts) {
    const g = c.good;
    c.lastQty = 0;
    c.lastRevenue = 0;
    c.reason = null;
    const from = ROUTES[c.partner].mode === 'sea' ? exportPort(g) : entryDepot(c.partner);
    if (!from) { c.reason = 'route de terre fermée : il faut un poste frontière (avant-poste nord)'; continue; }
    const price = c.price ?? exportPrice(g, c.partner);
    if (price <= 0) { c.reason = `invendable : le fret depuis Rasi (${fmt(ROUTES[c.partner].freightPerTon * GOODS[g].tons)}) dépasse ce que l’acheteur paie`; continue; }
    const keep = (held[from.id + ':' + g] || 0) + promisedFrom(from, g);
    const surplus = (from.stock[g] || 0) - keep;
    const sea = ROUTES[c.partner].mode === 'sea';
    const pid = from.id;
    const owned = exportableStock(g);
    const qty = Math.min(surplus, owned, c.monthly / WEEKS_PER_MONTH, sea ? (quayLeft[pid] ?? 0) / GOODS[g].tons : Infinity);
    c.fromId = from.id;
    if (qty < 0.5) {
      c.reason = owned < 0.5 ? `aucun stock de producteur à vendre : ce qui est en entrepôt appartient à la ${DISTRIBUTION.name}, qui ne vend qu’à l’intérieur`
        : surplus < 0.5 ? contractShortReason(c, from, held) : 'quai occupé par les déchargements cette semaine';
      continue;
    }
    from.stock[g] -= qty;
    if (sea) quayLeft[pid] -= qty * GOODS[g].tons;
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
    if (!(g in surplusLeft)) surplusLeft[g] = nationalSurplus(g, targets);
    if (surplusLeft[g] < 0.5) { rec.reason = 'pas d’excédent : la demande intérieure (chantiers, ateliers, réserves' + (householdKeep(g) ? ', vivres des ménages' : '') + ') prend tout'; continue; }
    const from = x.sea ? exportPort(g) : borderDepot();
    if (!from) { rec.reason = 'route de terre fermée : il faut un poste frontière'; continue; }
    const avail = (from.stock[g] || 0) - (heldAll[from.id + ':' + g] || 0) - promisedFrom(from, g);
    const owned = exportableStock(g, x.price);
    if (owned < 0.5) {
      rec.reason = exportableStock(g) >= 0.5 ? `prix de l’accord (${fmt(x.price)}) sous le coût de revient des producteurs : rien n’est vendu à perte`
        : `aucun stock de producteur : l’excédent appartient à la ${DISTRIBUTION.name}, qui ne vend qu’à l’intérieur`;
      continue;
    }
    const qty = Math.min(avail, owned, surplusLeft[g], x.left, x.sea ? (quayLeft[from.id] ?? 0) / GOODS[g].tons : Infinity);
    if (qty < 0.5) {
      const enRoute = sumQty(state.transports, o => o.to === from.id && o.good === g);
      rec.reason = avail < 0.5 ? (enRoute > 0.5 ? `${cargo(g, enRoute)} en route vers ${from.name}` : `excédent pas encore acheminé vers ${from.name}`) : 'quai occupé par les déchargements cette semaine';
      continue;
    }
    from.stock[g] -= qty;
    if (x.sea) quayLeft[from.id] -= qty * GOODS[g].tons;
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
    const duty = qty * price * exportDutyRate(g);
    let fromEnt = 0;
    // Les moins chers d'abord : chaque producteur vend son invendu ; la Société de distribution n'exporte jamais
    const sellers = exportSellers(g, floor ? price : null).sort((a, b) => sellerUnitCost(a) - sellerUnitCost(b));
    for (const ent of sellers) {
      const take = Math.min(qty - fromEnt, ent.unsold[g] || 0);
      if (take <= 0) continue;
      ent.unsold[g] -= take;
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
  if (!ministryActive('foreign')) return `Les Relations extérieures n’existent pas encore : bâtir d’abord le ${PROJECTS.hqForeign.name.toLowerCase()}.`;
  if (freeDiplomats() <= 0) return 'Aucun envoyé libre : recrutez-en un (salaire D permanent) ou attendez un retour.';
  const r = makeRng(state.seed * 7919 + state.nextId);
  const M = MISSIONS[country];
  const months = Math.round(between(r, M.months));
  const cost = Math.round(between(r, M.cost) / 100) * 100;
  const weeks = Math.max(1, Math.round(months * WEEKS_PER_MONTH));
  // L'envoyé est déjà payé par le corps diplomatique : la mission coûte en plus les assistants, le voyage et la représentation
  const extra = Math.max(0, cost - months * WAGES.D);
  if (extra > spendable()) return NO_MONEY;
  state.missions.push({ id: state.nextId++, country, startDay: state.day, endDay: state.day + weeks * 7, cost, weekly: extra / weeks, spent: 0, mandate });
  addLog(`Mission commerciale vers ${MARKETS[country].name} (${mandateText(mandate)}) : ${fmt(months)} mois, environ ${fmt(cost)}.`);
  return null;
}
// Chaque semaine : la mission coûte ; à son retour, elle rapporte une à trois offres, véridiques mais choisies
function progressMissions() {
  for (const m of state.missions) {
    state.pendingForeign += m.weekly;
    extOut('foreign', m.weekly);
    m.spent += m.weekly;
    if (state.day < m.endDay) continue;
    m.done = true;
    const offers = m.mandate && m.mandate.kind !== 'explore' ? negotiate(m.country, m.mandate) : makeOffers(m.country);
    addLog(`Retour de la mission de ${MARKETS[m.country].name} : ${fmt(offers.length)} offre${offers.length > 1 ? 's' : ''} (Relations extérieures).`);
  }
  state.missions = state.missions.filter(m => !m.done);
  // Offres non retenues : elles expirent
  state.offers = state.offers.filter(o => o.expiresDay > state.day);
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
      o.monthly = Math.max(1, Math.round(between(r, [vMin, vMax])));
      o.price = exportPrice(g, country) * between(r, [pMin, pMax]) * (cond === 'préférence' ? DIPLOMACY.preferenceBonus : 1);
    } else {
      o.factor = between(r, T.sells[g]) / (cond === 'préférence' ? DIPLOMACY.preferenceBonus : 1);
    }
    state.offers.push(o);
    made.push(o);
  }
  return made;
}
const mandateText = m => m && m.kind === 'agreement' ? 'négocier un accord commercial' : m && m.kind === 'credit' ? `obtenir un crédit de ${fmt(m.amount)}` : !m || m.kind === 'explore' ? 'prospection libre'
  : m.kind === 'sell' ? `vendre ${cargo(m.good, m.monthly)} par mois à ${fmt(m.price)} l’unité`
  : `acheter ${GOODS[m.good].name.toLowerCase()} à ${fmt(m.price * 100)} % du prix mondial`;
// Mission avec mandat : le pays répond à notre proposition. Il accepte, fait une contre-offre (volume, prix),
// ou refuse en disant pourquoi ; l'envoyé peut aussi rapporter une autre offre trouvée sur place.
function negotiate(country, M) {
  const r = makeRng(state.seed * 15485863 + state.nextId);
  const T = MARKETS[country], name = T.name;
  const months = Math.round(between(r, DIPLOMACY.offerMonths) / 6) * 6;
  const base = { id: 0, country, months, condition: null, day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7 };
  const made = [];
  let report;
  if (M.kind === 'agreement') {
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
      const [, vMax, , pMax] = line;
      const top = exportPrice(M.good, country) * pMax; // le prix le plus haut que ce pays paierait
      const vol = Math.min(M.monthly, vMax);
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
      const floor = line[0]; // le prix le plus bas que ce pays accepterait (part du prix mondial)
      const factor = Math.max(M.price, floor);
      const o = { ...base, id: state.nextId++, kind: 'supplier', good: M.good, factor, counter: factor > M.price + 0.005 };
      state.offers.push(o); made.push(o);
      report = o.counter
        ? `${name} fait une contre-offre : ${GOODS[M.good].name.toLowerCase()} à ${fmt(factor * 100)} % du prix mondial (demandé : ${fmt(M.price * 100)} %).`
        : `${name} accepte de vendre ${ofGood(M.good)} à ${fmt(factor * 100)} % du prix mondial.`;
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
    : { side, good: g, monthly: r() < AGREEMENTS.capChance ? Math.round(between(r, [20, 80])) : null, factor: between(r, T.sells[g]) });
  const customsCut = r() < AGREEMENTS.cutChance ? AGREEMENTS.cut : 0;
  // Effet estimé sur la douane : ce qui s'importe aujourd'hui de ces produits, à la douane réduite
  const hist = state.goodsHist || [];
  const imp = g => hist.length ? hist.reduce((t, w) => t + ((w[g] || {}).importState || 0) + ((w[g] || {}).importPrivate || 0), 0) / hist.length * WEEKS_PER_MONTH : 0;
  const estLoss = customsCut ? lines.filter(l => l.side === 'sell').reduce((t, l) => t + imp(l.good) * GOODS[l.good].importPrice * customsRate() * customsCut, 0) : 0;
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
    e.unsold[g] -= k; entSale(e, k * price); left -= k; value += k * price;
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
  if (!ministryActive('foreign')) return;
  const r = makeRng(state.seed * 31 + state.week * 7919);
  const countries = Object.keys(MARKETS);
  const discoveries = state.cells.filter(c => c.found).length + state.facilities.length;
  for (const c of countries) {
    const land = ROUTES[c].mode === 'land';
    const infra = land ? (borderDepot() ? 1.5 : 0.2) : (state.port.built ? 1.5 : 0.6);
    const rel = state.relations[c] ?? DIPLOMACY.relationStart;
    const chance = VISITS.perYear / WEEKS_PER_YEAR / countries.length * infra * (rel / 50) * (1 + Math.min(1, discoveries / 10));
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
      const gs = Object.keys(T.sells), g = gs[Math.floor(r() * gs.length)];
      o = { id: state.nextId++, country: c, kind, good: g, months, condition: null, factor: between(r, T.sells[g]) };
    }
    if (!o) continue;
    o.day = state.day;
    o.expiresDay = state.day + DIPLOMACY.offerValidWeeks * 7;
    const detail = o.kind === 'loan' ? `Garantie : ${guaranteeText(o.guarantee)}.`
      : o.kind === 'buyer' ? `Préavis de ${fmt(DIPLOMACY.noticeMonths)} mois avant la première livraison exigée ; ${needsText(o.good, o.monthly)}.`
      : `Prix rendu à Rasi : ${fmt((GOODS[o.good].importPrice * o.factor + ROUTES[c].freightPerTon * GOODS[o.good].tons) * (1 + customsRate()))}, contre ${fmt(marketPrice(o.good))} aujourd’hui.`;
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
  return months < DIPLOMACY.rampMonths ? c.monthly * DIPLOMACY.rampShare : c.monthly;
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
    + (n.workers ? ` ; il faut environ ${fmt(n.workers)} ouvriers (${n.site})` : ' ; rien ne le produit ici');
};
function acceptOffer(id) {
  const o = state.offers.find(x => x.id === id);
  if (!o) return null;
  if (o.kind === 'loan') { acceptLoan(o); state.offers = state.offers.filter(x => x !== o); return null; }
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
    const excl = state.contracts.find(c => c.good === o.good && (c.exclusive || o.condition === 'exclusivité'));
    if (excl) return `Impossible : ${GOODS[o.good].name.toLowerCase()} est déjà vendu en exclusivité, ou cette offre l’exige.`;
    const startDay = state.day + Math.round((o.notice ?? DIPLOMACY.noticeMonths) * 30.44);
    state.contracts.push({ id: state.nextId++, partner: o.country, good: o.good, monthly: o.monthly, price: o.price, since: state.day, startDay, endDay: endDay + (startDay - state.day),
      exclusive: o.condition === 'exclusivité', total: 0, lastQty: 0, monthDelivered: 0, guaranteeLoan: o.guaranteeLoan || null });
    addLog(`Contrat signé avec ${name} : ${cargo(o.good, o.monthly)} par mois pendant ${fmt(o.months)} mois, à ${fmt(o.price)} l’unité départ Rasi. Première livraison exigée le ${shortDate(startDay)} (${fmt(DIPLOMACY.rampShare * 100)} % du volume le premier trimestre). ${needsText(o.good, o.monthly)}.`);
  } else {
    state.suppliers[o.country] = state.suppliers[o.country] || {};
    state.suppliers[o.country][o.good] = { factor: o.factor, endDay, exclusive: o.condition === 'exclusivité' };
    addLog(`Fournisseur trouvé à ${name} : ${GOODS[o.good].name.toLowerCase()} à ${fmt(o.factor * 100)} % du prix mondial, pendant ${fmt(o.months)} mois.`);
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
    addLog(`Famine : les vivres ne couvrent que ${fmt(cov * 100)} % des besoins. Productivité à ${fmt(state.famineFactor * 100)} %, ${fmt(dead)} morts et ${fmt(leave)} départs ce mois.`);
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
    addLog(`Fièvre dans le ${x.kind} de ${cellName(x.c)} : ${fmt(n)} mort${n > 1 ? 's' : ''}, travail ralenti pendant ${fmt(H.feverWeeks)} semaines. Un dispensaire à portée et du savon réduisent le risque.`);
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
}

// ---------- Société nationale de transport (phase 6) ----------
function createTransportCompany() {
  const T = NATIONAL_TRANSPORT;
  const capital = totalCarts() * TRANSPORT.driverWageMonth * T.capitalMonths;
  state.snt = { cash: capital, capital, advance: 0, dividends: 0, monthMargin: 0, week: { revenue: 0, wages: 0 }, cum: { revenue: 0, wages: 0, carts: 0 }, cartsBought: 0 };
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
  const w = warehouses().find(x => (x.blockedWeeks || 0) >= N.saturatedWeeks);
  // D'abord, déplacer des charrettes oisives d'un autre entrepôt vers celui qui est saturé
  if (w) {
    const idle = warehouses().filter(x => x !== w && !(x.blockedWeeks > 0)).map(x => [x, Math.floor((x.carts || 0) - Math.ceil(x.cartsUsed || 0) - 1)]).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1])[0];
    if (idle) {
      const n = Math.min(idle[1], N.buyCarts);
      if (n < 1) return;
      idle[0].carts -= n; w.carts = (w.carts || 0) + n; w.blockedWeeks = 0;
      addLog(`${N.name} : ${fmt(n)} charrettes oisives de ${idle[0].name} passent à ${w.name}, saturé.`);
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
  html += '<h3>Capacité et saturation</h3><table class="grid"><tr><th>Entrepôt</th><th>Charrettes</th><th>En service</th><th>Occupées</th><th>Capacité (t / sem.)</th><th>Saturation</th></tr>'
    + warehouses().map(w => { const used = (w.cartsUsed || 0) / Math.max(1, cartsInService(w)); return `<tr><td>${w.name}</td><td>${fmt(w.carts || 0)}</td><td>${fmt(cartsInService(w))}</td><td>${fmt(w.cartsUsed || 0)}</td><td>${fmt(cartCapacityWeek(w))}</td><td class="${w.blockedWeeks ? 'warn' : ''}">${fmt(used * 100)} %${w.blockedWeeks ? ` · saturé depuis ${fmt(w.blockedWeeks)} sem.` : ''}</td></tr>`; }).join('') + '</table>';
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
const techEffectText = e => [e.output ? `+${fmt(e.output * 100)} % de production par ouvrier` : '', ...Object.entries(e.inputs || {}).map(([g, v]) => `${fmt(v * 100)} % ${ofGood(g)} par unité`)].filter(Boolean).join(', ');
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
// Un programme : délai fixé (le jeu donne le coût) ou somme fixée (le jeu donne l'ETA)
const nominalWeeks = k => TECHS[k].months * WEEKS_PER_MONTH;
const rushPremium = (k, weeks) => Math.pow(Math.max(1, nominalWeeks(k) / Math.max(1, weeks)), RESEARCH.rushExponent);
const delayCost = (k, months) => techLeft(k) * rushPremium(k, months * WEEKS_PER_MONTH);
const learnRate = k => (R_().learn[TECHS[k].type] || 0); // points d'apprentissage par semaine (moyenne récente)
// ETA d'un programme (ou de l'apprentissage seul), en semaines
function techEtaWeeks(k, prog = R_().programs.find(p => p.tech === k)) {
  const left = techLeft(k);
  if (left <= 0) return 0;
  let rate = learnRate(k);
  if (prog && prog.mode === 'delay') return Math.max(1, (prog.deadline - state.day) / 7);
  if (prog && prog.mode === 'budget') {
    const pace = prog.amount / nominalWeeks(k), funds = prog.amount - prog.spent;
    const w = left / (rate + pace);
    if (w * pace <= funds + 1e-6) return w;
    // le crédit s'épuise avant : le reste à l'apprentissage seul
    const wf = funds / pace, rest = left - wf * (rate + pace);
    return rate > 0 ? wf + rest / rate : Infinity;
  }
  return rate > 0 ? left / rate : Infinity;
}
function startProgram(k, mode, value) {
  if (!TECHS[k] || !techAvailable(k)) return 'Amélioration indisponible (déjà acquise, ou prérequis manquant).';
  if (R_().programs.some(p => p.tech === k)) return 'Un programme est déjà en cours sur cette amélioration.';
  if (!ministryActive('research')) return `Le ministère de la Recherche n’existe pas encore : bâtir d’abord le ${PROJECTS.hqResearch.name.toLowerCase()} (il centralise la recherche).`;
  if (!ministryActive(techMinistry(k))) return 'Le ministère de tutelle n’existe pas encore.';
  const p = { id: state.nextId++, tech: k, mode, startDay: state.day, spent: 0 };
  if (mode === 'delay') {
    const months = Math.max(1, Math.round(value));
    p.months = months; p.deadline = state.day + Math.round(months * 30.44); p.cost = delayCost(k, months);
  } else {
    p.amount = Math.max(100, Math.round(value));
  }
  R_().programs.push(p);
  addLog(`${bureauName(techMinistry(k))} : programme de recherche « ${TECHS[k].name} » lancé (${mode === 'delay' ? `en ${fmt(p.months)} mois, coût estimé ${fmt(p.cost)}` : `crédit de ${fmt(p.amount)}, fin estimée ${etaWeeksText(techEtaWeeks(k, p))}`}).`);
  return null;
}
const etaWeeksText = w => !isFinite(w) ? 'jamais à ce rythme' : `le ${shortDate(state.day + Math.round(w * 7))}`;
// Chaque semaine : l'apprentissage (production du secteur) et les programmes font avancer les améliorations
function researchWeek() {
  const R = R_();
  // Apprentissage : une part de la valeur produite par chaque secteur cette semaine
  const learn = {};
  for (const f of state.facilities) if (!f.ruin) learn[f.type] = (learn[f.type] || 0) + f.lastOutput * marketPrice(FACILITIES[f.type].output) * RESEARCH.learnShare;
  for (const t in FACILITIES) R.learn[t] = (R.learn[t] || 0) * 0.75 + (learn[t] || 0) * 0.25; // moyenne glissante
  for (const k in TECHS) {
    if (techDone(k)) continue;
    // L'apprentissage profite d'abord à la première amélioration disponible du secteur
    if (learnsNow(k)) techState(k).points += learn[TECHS[k].type] || 0;
  }
  for (const p of R.programs) {
    const k = p.tech, left = techLeft(k);
    if (left <= 0) continue;
    let spend, points;
    if (p.mode === 'delay') {
      const weeks = Math.max(1, (p.deadline - state.day) / 7);
      const prem = rushPremium(k, weeks);
      points = Math.min(left, left / weeks);
      spend = points * prem;
    } else {
      const pace = p.amount / nominalWeeks(k);
      spend = Math.min(pace, p.amount - p.spent, left);
      points = spend;
    }
    if (spend <= 0) { p.paused = p.mode === 'budget' ? 'crédit épuisé' : null; continue; }
    if (spend > spendableCapital()) { p.paused = 'trésorerie insuffisante'; continue; }
    p.paused = null;
    state.pendingOther += spend;  // chercheurs et essais : des gens du pays
    p.spent += spend;
    p.lastSpend = spend;
    techState(k).points += points;
  }
  for (const k in TECHS) {
    const t = techState(k);
    if (t.done || t.points < TECHS[k].effort - 1e-6) continue;
    t.done = true; t.doneDay = state.day;
    R.programs = R.programs.filter(p => p.tech !== k);
    addLog(`Recherche : « ${TECHS[k].name} » est au point (${techEffectText(TECHS[k].effect)}). Chaque ${FACILITIES[TECHS[k].type].name.toLowerCase()} doit maintenant l’adopter (modernisation).`);
  }
  // Les sociétés privées modernisent d'elles-mêmes quand leur caisse le permet
  for (const f of state.facilities.filter(x => x.firm && !x.ruin)) {
    const x = firmById(f.firm);
    for (const k of adoptableTechs(f)) {
      const c = adoptCost(f);
      if (x && !x.closed && x.cash > c + (x.wagesMonth || 0)) { x.cash -= c; toHH('wages', c); adoptTech(f, k); }
    }
  }
}
const adoptableTechs = f => Object.keys(TECHS).filter(k => TECHS[k].type === f.type && techDone(k) && !(f.techs || {})[k]);
const adoptCost = f => RESEARCH.adoptCost * (f.level || 1);
function adoptTech(f, k) {
  f.techs = f.techs || {};
  f.techs[k] = { since: state.day, practice: RESEARCH.startYield };
}
// Modernisation des sites publics d'une entreprise : son entreprise paie les artisans du pays
function modernize(type) {
  const ent = enterpriseFor(type);
  let n = 0, cost = 0;
  for (const f of publicSites(type)) {
    for (const k of adoptableTechs(f)) {
      const c = adoptCost(f);
      if (ent.cash < c) return n ? `${fmt(n)} adoptions faites ; la trésorerie de l’entreprise ne suffit pas pour la suite.` : `Trésorerie de l’entreprise insuffisante (${fmt(c)} par site).`;
      ent.cash -= c; toHH('wages', c); cost += c; n++;
      adoptTech(f, k);
    }
  }
  if (n) addLog(`${ENTERPRISES[type].name} : ${fmt(n)} modernisation${n > 1 ? 's' : ''} de site (${fmt(cost)}) ; rendement à ${fmt(RESEARCH.startYield * 100)} %, puis 100 % avec la pratique.`);
  return n ? null : 'Rien à moderniser.';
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
// Ministère de la Recherche : résumé, programmes en cours, améliorations au point
function researchSummary() {
  const R = R_(), done = Object.keys(TECHS).filter(techDone);
  const spentMonth = R.programs.reduce((t, p) => t + (p.lastSpend || 0), 0) * WEEKS_PER_MONTH;
  let html = kpis([
    ['Améliorations au point', `${fmt(done.length)} sur ${fmt(Object.keys(TECHS).length)}`],
    ['Programmes en cours', fmt(R.programs.length)],
    ['Dépense des programmes', fmt(spentMonth) + ' / mois'],
    ['Sites modernisés', fmt(state.facilities.filter(f => Object.keys(f.techs || {}).length).length)],
  ]);
  html += '<h3>Programmes en cours</h3>' + (R.programs.length ? '<table class="grid"><tr><th>Amélioration</th><th>Tutelle</th><th>Réglage</th><th>Dépensé</th><th>Avancement</th><th>Fin</th></tr>'
    + R.programs.map(p => `<tr><td>${TECHS[p.tech].name}</td><td>${bureauName(techMinistry(p.tech))}</td><td>${p.mode === 'delay' ? `délai ${fmt(p.months)} mois (coût ${fmt(p.cost)})` : `crédit ${fmt(p.amount)}`}</td><td>${fmt(p.spent)}</td><td>${bar(Math.min(1, techState(p.tech).points / TECHS[p.tech].effort))}</td><td>${etaWeeksText(techEtaWeeks(p.tech, p))}${p.paused ? ` <span class="warn">(${p.paused})</span>` : ''}</td></tr>`).join('') + '</table>'
    : note('Aucun programme. Lancez-en un depuis « Toutes les améliorations », ou depuis la veille technologique du ministère de tutelle.'));
  html += '<h3>Améliorations au point</h3>' + (done.length ? '<ul class="list">' + done.map(k => { const s = state.facilities.filter(f => f.type === TECHS[k].type && !f.ruin); return `<li>${TECHS[k].name} (${FACILITIES[TECHS[k].type].name.toLowerCase()}) : au point le ${shortDate(techState(k).doneDay)} · adoptée par ${fmt(s.filter(f => (f.techs || {})[k]).length)} site${s.length > 1 ? 's' : ''} sur ${fmt(s.length)}</li>`; }).join('') + '</ul>' : note('Aucune pour l’instant.'));
  return html;
}
// Page « Recherche » d'un ministère de tutelle : améliorations proposées, programmes, adoption
function researchHtml(ministry, title = ministry ? 'Veille technologique' : 'Toutes les améliorations') {
  const R = R_();
  const keys = Object.keys(TECHS).filter(k => !ministry || techMinistry(k) === ministry);
  let html = `<h3>${title}</h3>`;
  if (ministry && !ministryActive(ministry)) return html + note('Le ministère n’existe pas encore.');
  if (!keys.length) return html;
  html += `<table class="grid"><tr><th>Amélioration</th><th>Secteur</th>${ministry ? '' : '<th>Tutelle</th>'}<th>Effet</th><th>Avancement</th><th>Apprentissage</th><th>Programme</th><th>Sites</th></tr>`;
  for (const k of keys) {
    const T = TECHS[k], t = techState(k), prog = R.programs.find(p => p.tech === k);
    const sites = state.facilities.filter(f => f.type === T.type && !f.ruin), adopted = sites.filter(f => (f.techs || {})[k]);
    let progCell;
    if (t.done) progCell = `au point le ${shortDate(t.doneDay)}`;
    else if (prog) progCell = `${prog.mode === 'delay' ? `délai ${fmt(prog.months)} mois, coût ${fmt(prog.cost)}` : `crédit ${fmt(prog.amount)}`} · dépensé ${fmt(prog.spent)} · fin ${etaWeeksText(techEtaWeeks(k, prog))}${prog.paused ? ` <span class="warn">(${prog.paused})</span>` : ''} ${button('research-stop', 'Arrêter', `data-tech="${k}"`)}`;
    else if (!techAvailable(k)) progCell = `<small>après ${(T.requires || []).map(j => TECHS[j].name).join(', ')}</small>`;
    else if (!ministryActive('research')) progCell = `<small>programme impossible : le ${PROJECTS.hqResearch.name.toLowerCase()} n’est pas bâti</small>`;
    else {
      const f = (ui.rs = ui.rs || {})[k] || { mode: 'delay', value: T.months };
      const est = f.mode === 'delay' ? `coût ${fmt(delayCost(k, f.value))}` : `fin ${etaWeeksText(techEtaWeeks(k, { mode: 'budget', amount: f.value, spent: 0 }))}`;
      progCell = `<select data-rs="${k}" data-rsf="mode"><option value="delay" ${f.mode === 'delay' ? 'selected' : ''}>délai (mois)</option><option value="budget" ${f.mode === 'budget' ? 'selected' : ''}>somme</option></select> <input type="number" min="1" value="${f.value}" data-rs="${k}" data-rsf="value" class="small"> <small>${est}</small> ${button('research-start', 'Lancer', `data-tech="${k}"`)}`;
    }
    html += `<tr><td><b>${T.name}</b>${(T.requires || []).length ? `<br><small>après ${T.requires.map(j => TECHS[j].name).join(', ')}</small>` : ''}</td><td>${FACILITIES[T.type].name}</td>${ministry ? '' : `<td>${bureauName(techMinistry(k))}</td>`}<td>${techEffectText(T.effect)}</td><td>${bar(Math.min(1, t.points / T.effort), `${fmt(t.points)} / ${fmt(T.effort)}`)}</td>`
      + `<td>${t.done ? '—' : `${fmt(learnRate(k) * WEEKS_PER_MONTH)} / mois${!prog && learnsNow(k) && learnRate(k) > 0 ? ` · seul : fin ${etaWeeksText(techEtaWeeks(k, null))}` : !learnsNow(k) ? ' <small>(pas encore : une amélioration à la fois)</small>' : ''}`}</td><td>${progCell}</td>`
      + `<td>${t.done ? `${fmt(adopted.length)} sur ${fmt(sites.length)} adoptée${adopted.length > 1 ? 's' : ''}${adopted.length ? ` · rendement ${adopted.map(f => fmt(f.techs[k].practice * 100) + ' %').join(', ')}` : ''}${publicSites(T.type).some(f => !f.ruin && !(f.techs || {})[k]) ? ' ' + button('modernize', `Moderniser (${fmt(RESEARCH.adoptCost)} par site et niveau)`, `data-type="${T.type}"`) : ''}` : '—'}</td></tr>`;
  }
  html += '</table>';
  return html + note(`Pas de points de recherche communs : chaque amélioration avance par l’apprentissage (${fmt(RESEARCH.learnShare * 100)} % de la valeur produite par son secteur va à la première amélioration disponible) et par un programme. Délai fixé : le jeu donne le coût (plus cher si plus court que le rythme normal) ; somme fixée : le jeu donne la date de fin, recalculée chaque semaine. Une amélioration au point s’adopte site par site (modernisation, payée par l’entreprise ; les sociétés privées le font d’elles-mêmes) ; son rendement part de ${fmt(RESEARCH.startYield * 100)} % et monte à 100 % en ${fmt(RESEARCH.practiceMonths)} mois d’activité (adaptation au climat tropical).`);
}

// ---------- Contrats entre États (phase 4) : un cadre unique ----------
// Livraisons (Rasi vend), achats (un fournisseur étranger), accords commerciaux et prêts sont lus sous la même forme :
// parties, objet, préavis, début, fin, renégociation, prix ou taux, volumes, produits couverts, garanties, pénalités, état.
// Un taux en pour cent, à une décimale
const pct1 = r => (Math.round(r * 1000) / 10).toLocaleString('fr-FR');
const CONTRACT_STATES = { notice: 'en préavis', active: 'actif', late: 'en retard', expired: 'expiré', default: 'en défaut' };
function stateContracts() {
  const out = [], day = state.day, rename = d => d === null || d === undefined ? '—' : shortDate(d);
  for (const c of state.contracts) {
    const start = contractStart(c), last = c.lastMonth;
    const st = c.endDay <= day ? 'expired' : day < start ? 'notice' : last && last.required && last.delivered < last.required * DIPLOMACY.deliveredOk ? 'late' : 'active';
    out.push({ kind: 'Livraison', partner: c.partner, object: `Rasi livre ${cargo(c.good, c.monthly)} par mois`, notice: `${fmt((start - (c.since ?? start)) / 30.44)} mois`,
      start, end: c.endDay, renegotiation: 'à l’échéance (nouvelle mission)', price: `${fmt(c.price)} l’unité, départ Rasi`,
      volumes: `${fmt(c.monthly)} / mois · livré ${fmt(c.total || 0)}${last ? ` · dernier mois ${fmt(last.delivered)} sur ${fmt(last.required)}` : ''}`, goods: GOODS[c.good].name,
      guarantees: c.guaranteeLoan ? 'garantie d’un prêt (prix réduit)' : c.exclusive ? 'exclusivité' : '—', penalties: c.penalties ? `${fmt(c.penalties)} payées` : `${fmt(DIPLOMACY.penaltyShare * 100)} % du manquant`, state: st, id: c.id });
  }
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    const x = state.suppliers[country][g];
    out.push({ kind: 'Achat', partner: country, object: `${MARKETS[country].name} vend ${GOODS[g].name.toLowerCase()} à Rasi`, notice: '—', start: null, end: x.endDay,
      renegotiation: 'à l’échéance (nouvelle mission)', price: `${fmt(x.factor * 100)} % du prix mondial`, volumes: 'selon nos besoins', goods: GOODS[g].name,
      guarantees: x.exclusive ? 'exclusivité' : '—', penalties: '—', state: x.endDay <= day ? 'expired' : 'active' });
  }
  for (const a of state.agreements || []) {
    out.push({ kind: 'Accord commercial', partner: a.country, object: `accord sur ${a.lines.length} produit${a.lines.length > 1 ? 's' : ''}`, notice: '—', start: a.startDay, end: a.endDay,
      renegotiation: a.renewalAsked ? 'dossier ouvert' : `dossier un mois avant le ${shortDate(a.endDay)}`, price: a.lines.map(l => l.side === 'buy' ? `${GOODS[l.good].name.toLowerCase()} ${fmt(l.price)}` : `${GOODS[l.good].name.toLowerCase()} ${fmt(l.factor * 100)} %`).join(' · '),
      volumes: a.lines.map(l => l.monthly ? `${GOODS[l.good].name.toLowerCase()} ≤ ${fmt(l.monthly)} / mois` : `${GOODS[l.good].name.toLowerCase()} sans plafond`).join(' · '),
      goods: a.lines.map(l => GOODS[l.good].name).join(', '), guarantees: a.customsCut ? `douane réduite de ${fmt(a.customsCut * 100)} %` : '—', penalties: 'aucune', state: a.endDay <= day ? 'expired' : 'active' });
  }
  for (const l of state.loans || []) {
    const st = l.defaulted ? 'default' : l.monthsLeft <= 0 ? 'expired' : l.late ? 'late' : 'active';
    out.push({ kind: l.inKind ? 'Prêt (contrat mixte)' : 'Prêt', partner: l.lender, object: `${MARKETS[l.lender].name} prête ${fmt(l.amount)}`, notice: '—', start: l.day, end: Math.round(state.day + l.monthsLeft * 30.44),
      renegotiation: '—', price: `${pct1(l.rate)} % · mensualité ${fmt(l.monthly)}`, volumes: `encours ${fmt(l.principal)}${l.arrears ? ` · arriérés ${fmt(l.arrears)}` : ''}${l.paidKind ? ` · payé en nature ${fmt(l.paidKind)}` : ''}`,
      goods: l.inKind ? GOODS[l.inKind.good].name : '—', guarantees: guaranteeText(l.guarantee), penalties: `pénalité à ${fmt(LOANS.latePenalty)} mois de retard, garantie à ${fmt(LOANS.lateGuarantee)}, défaut à ${fmt(LOANS.lateDefault)}`, state: st });
  }
  return out.map(x => ({ ...x, startText: rename(x.start), endText: rename(x.end) }));
}
function stateContractsHtml() {
  const list = stateContracts();
  let html = '<h3>Contrats entre États</h3>';
  if (!list.length) return html + note('Aucun contrat. Les missions rapportent des offres (livraison, achat, accord, prêt) ; on peut les signer telles quelles ou contre-proposer.');
  const order = { late: 0, default: 0, notice: 1, active: 2, expired: 3 };
  html += '<table class="grid"><tr><th>Type</th><th>Partie</th><th>Objet</th><th>Préavis</th><th>Début</th><th>Fin</th><th>Renégociation</th><th>Prix ou taux</th><th>Volumes</th><th>Produits</th><th>Garanties</th><th>Pénalités</th><th>État</th></tr>';
  for (const x of list.sort((a, b) => order[a.state] - order[b.state])) html += `<tr><td>${x.kind}</td><td>Rasi · ${MARKETS[x.partner].name}</td><td>${x.object}</td><td>${x.notice}</td><td>${x.startText}</td><td>${x.endText}</td><td><small>${x.renegotiation}</small></td><td>${x.price}</td><td><small>${x.volumes}</small></td><td>${x.goods}</td><td><small>${x.guarantees}</small></td><td><small>${x.penalties}</small></td>`
    + `<td class="${x.state === 'late' || x.state === 'default' ? 'warn' : ''}">${CONTRACT_STATES[x.state]}</td></tr>`;
  return html + '</table>' + note('Un seul écran pour tous les engagements de Rasi envers l’étranger. Le détail des livraisons (provenance du mois, ce qui reste, ce qui bloque) est au Commerce.');
}

// ---------- Négociation (phase 4) ----------
// Ce que le partenaire accepte, selon ses besoins (ce qu'il achète), ses surplus (ce qu'il vend), ce qu'il peut prêter, et la relation
function partnerLimits(o) {
  const T = MARKETS[o.country], rel = state.relations[o.country] ?? DIPLOMACY.relationStart;
  const b = (rel - 50) * NEGOTIATION.relationEffect;
  if (o.kind === 'buyer') { const l = T.buys[o.good] || [o.monthly, o.monthly, 1, 1]; return { maxPrice: exportPrice(o.good, o.country) * l[3] * (1 + b), maxVol: l[1] * (1 + b) }; }
  if (o.kind === 'supplier') { const l = T.sells[o.good] || [o.factor, o.factor]; return { minFactor: l[0] * (1 - b) }; }
  if (o.kind === 'loan') { const L = LENDERS[o.country]; return { minRate: L.rate * 0.85 * (1.3 - rel / 200), maxAmount: L.max * (1 + b), maxYears: L.years[1] + NEGOTIATION.loanExtraYears, inKind: Object.keys(T.buys) }; }
  return {};
}
// Les conditions actuelles d'une offre, sous la forme d'une demande (le formulaire part de là)
function offerTerms(o) {
  if (o.kind === 'buyer') return { price: o.price, monthly: o.monthly, months: o.months, notice: o.notice ?? DIPLOMACY.noticeMonths };
  if (o.kind === 'supplier') return { factor: o.factor, months: o.months };
  if (o.kind === 'loan') return { rate: o.rate, amount: o.amount, years: o.years, guarantee: o.guarantee.kind, good: o.guarantee.good || Object.keys(MARKETS[o.country].buys)[0] };
  if (o.kind === 'agreement') return { years: o.years };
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
    gap(ask.notice > nMax ? 0.1 : ask.notice < nMin ? 0.05 : 0, `préavis : entre ${nMin} et ${nMax} mois`);
    gap(ask.months > mMax || ask.months < mMin ? 0.1 : 0, `durée : entre ${mMin} et ${mMax} mois`);
    terms.price = Math.min(ask.price, L.maxPrice); terms.monthly = Math.max(1, Math.min(ask.monthly, Math.floor(L.maxVol)));
    terms.notice = clamp(ask.notice, nMin, nMax); terms.months = clamp(ask.months, mMin, mMax);
  } else if (o.kind === 'supplier') {
    gap((L.minFactor - ask.factor) / L.minFactor, `prix : au moins ${fmt(L.minFactor * 100)} % du prix mondial`);
    gap(ask.months > mMax || ask.months < mMin ? 0.1 : 0, `durée : entre ${mMin} et ${mMax} mois`);
    terms.factor = Math.max(ask.factor, L.minFactor); terms.months = clamp(ask.months, mMin, mMax);
  } else if (o.kind === 'loan') {
    gap((L.minRate - ask.rate) / L.minRate, `taux : au moins ${pct1(L.minRate)} %`);
    gap((ask.amount - L.maxAmount) / L.maxAmount, `montant : au plus ${fmt(L.maxAmount)}`);
    gap(ask.years > L.maxYears ? 0.1 : 0, `durée : au plus ${fmt(L.maxYears)} ans`);
    if (ask.guarantee === 'inKind' && !L.inKind.includes(ask.good)) gaps.push([1, `${MARKETS[o.country].name} n’achète pas ${ofGood(ask.good)} : pas de remboursement en nature dans ce bien`]);
    terms.rate = Math.max(ask.rate, L.minRate); terms.amount = Math.min(ask.amount, L.maxAmount); terms.years = Math.min(ask.years, L.maxYears);
  } else if (o.kind === 'agreement') {
    const [a, b] = NEGOTIATION.agreementYears;
    gap(ask.years > b || ask.years < a ? 0.1 : 0, `durée : entre ${a} et ${b} ans`);
    terms.years = clamp(ask.years, a, b);
  }
  if (!gaps.length) return { verdict: 'accept', terms: ask };
  const worst = Math.max(...gaps.map(x => x[0]));
  const why = gaps.sort((x, y) => y[0] - x[0]).map(x => x[1]).join(' ; ');
  if (worst > NEGOTIATION.tolerance || (o.round || 0) + 1 >= NEGOTIATION.rounds) return { verdict: 'refuse', why };
  return { verdict: 'counter', terms, why };
}
// Appliquer des conditions à une offre (et recalculer ce qui en dépend)
function applyTerms(o, t) {
  if (o.kind === 'buyer') Object.assign(o, { price: t.price, monthly: t.monthly, months: t.months, notice: t.notice });
  else if (o.kind === 'supplier') Object.assign(o, { factor: t.factor, months: t.months });
  else if (o.kind === 'loan') {
    Object.assign(o, { rate: t.rate, amount: Math.round(t.amount), years: t.years, months: t.years * 12 });
    o.monthly = loanMonthly(o.amount, o.rate, o.years);
    if (t.guarantee === 'inKind') o.guarantee = { kind: 'inKind', good: t.good, price: exportPrice(t.good, o.country) * NEGOTIATION.inKindPrice };
    else if (t.guarantee === 'customs' && o.guarantee.kind !== 'customs') o.guarantee = { kind: 'customs', share: LOANS.customsShare[1] };
    else if (t.guarantee === 'export' && o.guarantee.kind !== 'export') { const g = t.good; o.guarantee = { kind: 'export', good: g, monthly: Math.max(1, Math.round((MARKETS[o.country].buys[g] || [1])[0])), price: exportPrice(g, o.country) * LOANS.exportDiscount }; }
  } else if (o.kind === 'agreement') Object.assign(o, { years: t.years, months: t.years * 12 });
}
// La contre-proposition du joueur : réponse immédiate de l'envoyé ; un accord est signé tout de suite
function counterOffer(id, ask) {
  const o = state.offers.find(x => x.id === id);
  if (!o) return 'Offre introuvable.';
  if (o.locked) return 'La négociation est close : le partenaire maintient sa dernière offre.';
  const name = MARKETS[o.country].name;
  const ans = partnerAnswer(o, ask);
  o.round = (o.round || 0) + 1;
  o.history = o.history || [];
  if (ans.verdict === 'accept') {
    applyTerms(o, ask);
    o.history.push(`Tour ${o.round} : ${name} accepte.`);
    addLog(`Négociation avec ${name} : ${name} accepte notre proposition.`);
    const err = acceptOffer(o.id);
    return err || `${name} accepte : contrat signé.`;
  }
  if (ans.verdict === 'counter') {
    applyTerms(o, ans.terms);
    o.history.push(`Tour ${o.round} : ${name} revient avec une autre offre (${ans.why}).`);
    addLog(`Négociation avec ${name} (tour ${o.round}) : contre-offre — ${ans.why}.`);
    return `${name} fait une contre-offre (${ans.why}).`;
  }
  o.locked = true;
  changeRelation(o.country, NEGOTIATION.failRelation);
  o.history.push(`Tour ${o.round} : ${name} refuse (${ans.why}) et maintient sa dernière offre.`);
  addLog(`Négociation avec ${name} : refus (${ans.why}). Le partenaire maintient sa dernière offre ; la relation baisse un peu.`);
  return `${name} refuse : ${ans.why}.`;
}
const counterButton = o => o.locked ? '' : button('counter-open', ui.counter === o.id ? 'Négocier…' : 'Contre-proposer', `data-id="${o.id}"`);
// Le formulaire de contre-proposition, sous la ligne de l'offre
function counterFormHtml(o) {
  const t = offerTerms(o), f = (k, v, step = 1, extra = '') => `<input type="number" step="${step}" value="${v}" data-cf="${k}" class="small" ${extra}>`;
  let html = '';
  if (o.kind === 'buyer') html = `Prix ${f('price', Math.round(t.price))} · volume ${f('monthly', Math.round(t.monthly))} ${GOODS[o.good].unit} / mois · durée ${f('months', t.months)} mois · préavis ${f('notice', t.notice)} mois`;
  else if (o.kind === 'supplier') html = `Prix ${f('factor', Math.round(t.factor * 100))} % du prix mondial · durée ${f('months', t.months)} mois`;
  else if (o.kind === 'loan') html = `Montant ${f('amount', t.amount, 500)} · taux ${f('rate', Math.round(t.rate * 1000) / 10, 0.1)} % · durée ${f('years', t.years)} ans · garantie <select data-cf="guarantee">${[['customs', 'part de la douane'], ['export', 'contrat d’exportation à prix réduit'], ['inKind', 'remboursement en nature']].map(([k, l]) => `<option value="${k}" ${k === t.guarantee ? 'selected' : ''}>${l}</option>`).join('')}</select> en <select data-cf="good">${Object.keys(MARKETS[o.country].buys).concat(['palmOil']).filter((g, i, a) => a.indexOf(g) === i).map(g => `<option value="${g}" ${g === t.good ? 'selected' : ''}>${GOODS[g].name.toLowerCase()}</option>`).join('')}</select>`;
  else if (o.kind === 'agreement') html = `Durée ${f('years', t.years)} ans`;
  return `<tr class="counter"><td colspan="9"><div class="form"><b>Contre-proposition (tour ${fmt((o.round || 0) + 1)} sur ${fmt(NEGOTIATION.rounds)})</b> · ${html} ${button('send-counter', 'Proposer', `data-id="${o.id}"`)} ${button('counter-close', 'Annuler')}</div>`
    + (o.history && o.history.length ? `<small>${o.history.join(' ')}</small>` : '') + '</td></tr>';
}
// Lire le formulaire : les valeurs saisies, aux unités de l'offre
function readCounterForm(o) {
  const v = k => { const el = document.querySelector(`[data-cf="${k}"]`); return el ? el.value : null; };
  const n = k => Number(String(v(k)).replace(',', '.'));
  if (o.kind === 'buyer') return { price: n('price'), monthly: Math.round(n('monthly')), months: Math.round(n('months')), notice: Math.round(n('notice')) };
  if (o.kind === 'supplier') return { factor: n('factor') / 100, months: Math.round(n('months')) };
  if (o.kind === 'loan') return { amount: n('amount'), rate: n('rate') / 100, years: Math.round(n('years')), guarantee: v('guarantee'), good: v('good') };
  if (o.kind === 'agreement') return { years: Math.round(n('years')) };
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
    const req = requiredVolume(c, state.day - 15); // le mois qui vient de finir
    if (!req) { c.monthDelivered = 0; continue; }  // préavis : rien n'est encore exigé
    const short = Math.max(0, req - c.monthDelivered);
    if (c.monthDelivered < req * DIPLOMACY.deliveredOk) {
      const penalty = short * c.price * DIPLOMACY.penaltyShare;
      state.penaltiesDue = (state.penaltiesDue || 0) + penalty; // charge courante, payée au paiement de la semaine si la trésorerie le permet
      penaltiesMonth += penalty;
      c.penalties = (c.penalties || 0) + penalty;
      c.lastPenalty = penalty;
      const loss = DIPLOMACY.relationLossMax * short / req;
      changeRelation(c.partner, -loss);
      addLog(`Livraison manquée pour ${MARKETS[c.partner].name} : ${cargo(c.good, c.monthDelivered)} sur ${fmt(req)} exigés${c.reason ? ` (${c.reason})` : ''}. Pénalité de ${fmt(penalty)} ; la relation se dégrade (−${fmt(loss)}).`);
    } else {
      changeRelation(c.partner, DIPLOMACY.relationGain);
      const src = feedText(c.good);
      addLog(`Contrat ${MARKETS[c.partner].name} tenu : ${cargo(c.good, c.monthDelivered)} livrés sur ${fmt(req)} exigés${src ? `, venus de ${src}` : ''}.`);
    }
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
  for (const c of state.contracts.filter(x => x.endDay <= state.day)) addLog(`Contrat avec ${MARKETS[c.partner].name} arrivé à terme (${GOODS[c.good].name.toLowerCase()}).`);
  state.contracts = state.contracts.filter(x => x.endDay > state.day);
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    if (state.suppliers[country][g].endDay > state.day) continue;
    delete state.suppliers[country][g];
    addLog(`Fin du contrat de fourniture avec ${MARKETS[country].name} (${GOODS[g].name.toLowerCase()}).`);
  }
}

// Résilier avant le terme : le volume restant du mois n'est pas dû, mais la relation en souffre
function endContract(id) {
  const c = state.contracts.find(x => x.id === id);
  if (!c) return;
  state.contracts = state.contracts.filter(x => x !== c);
  changeRelation(c.partner, -DIPLOMACY.relationLossMax);
  addLog(`Contrat avec ${MARKETS[c.partner].name} résilié (${GOODS[c.good].name.toLowerCase()}) : la relation se dégrade.`);
}

// ================= Boucle hebdomadaire =================
// L'horloge avance d'un jour ; tous les 7 jours, le tick hebdomadaire s'exécute
function advanceDay() {
  state.day += 1;
  deliverArrivals();
  if (state.day % 7 === 0) tick();
  else { renderHud(); renderMap(); }
}

function tick() {
  auditMark('between');  //    ce qui a bougé entre deux semaines (décisions du joueur)
  state.week += 1;     // 1. la date a avancé jour par jour : compter la semaine
  const year = gameDate().getUTCFullYear();
  if (state.lastYear && year > state.lastYear) yearlyChoiceReview(state.lastYear);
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
    ['openScheduledAdmin', openScheduledAdmin], //   administration prévue par le cahier des charges
    ['updateLabor', updateLabor],         //    marché du travail : postes de l'administration, actifs libres
    ['advanceShips', advanceShips],       // 2. navires et caravanes d'importation
    ['immigrate', immigrate],             //    canaux d'immigration, fins de contrat
    ['progressMissions', progressMissions], //  missions commerciales : coût, retour avec des offres
    ['foreignVisits', foreignVisits],     //    missions étrangères venues d'elles-mêmes
    ['roadsWeek', roadsWeek],             //    entretien des routes empierrées
    ['unloadPort', unloadPort],           // 3. déchargement au port
    ['logistics', logistics],             // 4. logistique automatique : besoins, entrepôts, importations, exportations
    ['transportGoods', transportGoods],   //    les charrettes partent
    ['transportWeek', transportWeek],     //    société de transport : charretiers, achats de charrettes
    ['produce', produce],                 // 5. production locale et prospections
    ['researchWeek', researchWeek],       //    recherche : apprentissage, programmes, modernisation des sociétés privées
    ['households', households],           //    ménages et commerçants : revenus, panier, achats, importations privées
    ['housingWeek', housingWeek],         //    logement : places bâties et entretenues sur l'épargne, abris du quai
    ['vacancies', () => { state.vacancyWeeks = vacancies().total >= 5 ? (state.vacancyWeeks || 0) + 1 : 0; }],
    ['workSites', workSites],             // 6. chantiers
    ['settleStateUse', settleStateUse],   //    rapprochement des stocks et de leurs propriétaires
    ['treasuryAdvances', treasuryAdvances], //  avances du Trésor aux entreprises à court de trésorerie, et remboursements
    ['firmsOverdraft', firmsOverdraft],   //    les sociétés privées à court empruntent à l'épargne
    ['payDividends', payDividends],       //    dividendes du mois
    ['payAndCollect', payAndCollect],     // 7. dépenses et recettes, dette, arrêt en cascade
  ];
  for (const [name, fn] of steps) { fn(); auditMark(name); }
  auditWeek();         //    audit de la monnaie : la semaine, et le mois quand il change
  recordStats();       //    statistiques de la semaine
  computeCoverage();   //    la couverture suit le budget de l'Intérieur
  updateMorale();      //    loyauté des ministères, mécontentement
  checkThresholds();   // 8. seuils et dossiers des ministères
  render();            // 9. redessiner
}

// ================= Production locale (exploitations en régie) =================
const facilityById = id => state.facilities.find(f => f.id === id);
// Intrants d'un atelier : { bien: quantité par unité produite } (la charbonnerie, le bas fourneau, la forge, la briqueterie…)
const inputsOf = def => def.inputs || (def.input ? { [def.input]: def.inputPerOutput } : {});
const isWorkshop = def => !!def.crew;
const crewsOf = (def, staff) => Math.min(...Object.keys(def.crew).map(q => (staff[q] || 0) / def.crew[q]));
const siteOutputMonth = (def, staff = def.start) => isWorkshop(def) ? def.crewOutputMonth * crewsOf(def, staff) : def.perWorkerMonth * (staff.N || 0);
const facilitiesAt = c => state.facilities.filter(f => f.x === c.x && f.y === c.y);
const facilityName = f => `${f.ruin ? 'Friche : ' + FACILITIES[f.type].name.toLowerCase() : FACILITIES[f.type].name} ${cellName(f)}`;
// Postes d'un site selon son niveau d'agrandissement
const maxOf = (f, q) => Math.round(FACILITIES[f.type].max[q] * (1 + EXPAND.perLevel * ((f.level || 1) - 1)));
const facilityTemplate = type => Object.keys(PROJECTS).find(k => PROJECTS[k].effect && PROJECTS[k].effect.facility === type);
// Un site sur gisement ne grandit pas au-delà de ce que la taille du gisement permet
const siteMaxLevel = f => { const tpl = PROJECTS[facilityTemplate(f.type)], c = cellOf(f); const size = ['limestone', 'iron', 'clay'].includes(tpl.site) && (c.foundSize || c.depositSize); return size ? DEPOSIT_SIZES[size].maxLevel : EXPAND.maxLevel; };
// Agrandir un port initial : un chantier sur le port même
function expandPort(P) {
  if (portLevel(P) !== 'port') return portLevel(P) === 'extended' ? 'Ce port est déjà agrandi.' : 'Il faut d’abord un port initial (le chantier « Port »).';
  if (state.projects.some(p => p.type === 'portExpand' && p.depotId === P.depotId && p.status === 'active')) return 'Un agrandissement de ce port est déjà en cours.';
  const d = depotById(P.depotId), tpl = PROJECTS.portExpand;
  const p = newProjectRecord({ type: 'portExpand', name: `Agrandissement : ${d.name}`, ministry: tpl.ministry, x: d.x, y: d.y,
    materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) });
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}
// Agrandir un entrepôt : le chantier d'un entrepôt, × 0,6 × niveau atteint ; la capacité de départ s'ajoute à chaque niveau
function expandWarehouse(w) {
  const lvl = w.level || 1;
  if (lvl >= WAREHOUSE_EXPAND.maxLevel) return 'Cet entrepôt est déjà à son niveau maximal.';
  if (state.projects.some(p => p.type === 'expand' && p.warehouseId === w.id && p.status === 'active')) return 'Un agrandissement de cet entrepôt est déjà en cours.';
  const tpl = PROJECTS.warehouse;
  const k = WAREHOUSE_EXPAND.costFactor * lvl;
  const materials = Object.fromEntries(Object.entries(tpl.materials).map(([g, q]) => [g, Math.ceil(q * k)]));
  materials.bricks = (materials.bricks || 0) + WAREHOUSE_BRICKS * lvl; // un entrepôt durable se bâtit en briques
  const labor = Object.fromEntries(Object.entries(tpl.labor).map(([q, l]) => [q, { monthMen: Math.ceil(l.monthMen * k), max: l.max }]));
  const p = newProjectRecord({ type: 'expand', name: `Agrandissement : ${w.name} (niveau ${lvl + 1})`, ministry: tpl.ministry, x: w.x, y: w.y, materials, labor, warehouseId: w.id });
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}
// Chantier d'agrandissement : les matériaux et le travail du chantier d'origine, × 0,6 × niveau atteint
function createExpansion(f) {
  const lvl = f.level || 1;
  if (lvl >= EXPAND.maxLevel) return 'Ce site est déjà à son niveau maximal.';
  if (lvl >= siteMaxLevel(f)) return `Le gisement est ${DEPOSIT_SIZES[cellOf(f).foundSize || cellOf(f).depositSize].name} : ce site ne peut pas dépasser le niveau ${fmt(siteMaxLevel(f))}.`;
  if (state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && p.status === 'active')) return 'Un agrandissement de ce site est déjà en cours.';
  const tpl = PROJECTS[facilityTemplate(f.type)];
  const k = EXPAND.costFactor * lvl;
  const materials = Object.fromEntries(Object.entries(tpl.materials).map(([g, q]) => [g, Math.ceil(q * k)]));
  const labor = Object.fromEntries(Object.entries(tpl.labor).map(([q, l]) => [q, { monthMen: Math.ceil(l.monthMen * k), max: l.max }]));
  const p = newProjectRecord({ type: 'expand', name: `Agrandissement : ${facilityName(f)} (niveau ${lvl + 1})`, ministry: tpl.ministry,
    x: f.x, y: f.y, materials, labor, facilityId: f.id });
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
  const f = { id: state.nextId++, type, x: p.x, y: p.y, depotId: d.id, wanted: { ...def.start }, workers: {}, lastOutput: 0, totalOutput: 0, blockers: [] };
  for (const q in def.max) f.workers[q] = 0;
  // Le dépôt du port garde son nom ; un dépôt partagé par plusieurs exploitations prend un nom commun
  const shared = state.facilities.some(o => o.depotId === d.id);
  if (d.id !== state.port.depotId && d.id !== (state.border || {}).depotId) d.name = shared ? `Exploitations ${cellName(f)}` : facilityName(f);
  state.facilities.push(f);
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
const sndPrice = (g, d = null) => { const b = !GOODS[g].exportOnly && bestRoute(g, d || portDepot()); return (b ? b.cost : marketPrice(g)) * (1 + DISTRIBUTION.margin); };
// La Société vend une quantité de son stock : encaisse, sort le coût moyen du stock
function sndSell(g, qty, d = null) {
  const snd = state.snd;
  qty = Math.min(qty, snd.stock[g] || 0);
  if (qty <= 1e-9) return 0;
  const amount = qty * sndPrice(g, d);
  snd.stock[g] -= qty;
  snd.cash += amount;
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
  let left = qty, paid = 0;
  for (const seller of sellersOf(g)) {
    if (seller === buyer || left <= 1e-9) continue;
    const take = Math.min(left, seller.unsold[g] || 0);
    if (take <= 0) continue;
    seller.unsold[g] -= take;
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
  const cash = DISTRIBUTION.capital;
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
const firmById = id => (state.firms || []).find(x => x.id === id);
// Le compte d'un site : sa société privée, sinon l'entreprise publique de son thème
const entOf = f => f.firm ? firmById(f.firm) : enterpriseFor(f.type);
const publicSites = type => state.facilities.filter(f => f.type === type && !f.firm);
const margin = a => a.sales - a.wages - a.inputs - a.transport - a.wear;
// Une vente encaissée par l'entreprise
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

// Où va la production : à l'entrepôt le plus proche qui a de la place
function outputDestination(f) {
  // La production va à l'entrepôt le plus proche qui a de la place ; les ateliers (fosses de sciage…) s'y servent ensuite
  const near = byDistanceFrom(depotById(f.depotId), warehouses());
  return near.find(w => w.id === f.depotId || freeSpace(w) >= 1) || near[0];
}

// 5. Production : les exploitations prennent leurs ouvriers en premier, produisent, expédient
function produce() {
  state.weekProdWages = 0;
  state.facilityWorkers = { N: 0, Q: 0 };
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
    for (const q in def.max) {
      f.workers[q] = ent.unpaid ? 0 : Math.max(0, Math.min(f.wanted[q] || 0, maxOf(f, q), free[q] || 0));
      free[q] -= f.workers[q];
      state.facilityWorkers[q] += f.workers[q];
      if (!ent.unpaid && (f.wanted[q] || 0) > f.workers[q]) f.blockers.push(`${fmt((f.wanted[q] || 0) - f.workers[q])} ouvriers ${q} manquent`);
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
    const room = d.warehouse ? Infinity : Math.max(0, SITE_STORAGE_T - stockTons(d)) / GOODS[def.output].tons;
    const full = () => f.blockers.push(`stockage du site plein (${fmt(SITE_STORAGE_T)} t) : en attente des charrettes de l’entrepôt`);
    let out;
    const tk = techEffects(f);
    tk.output *= leaderFactor(ent) * healthFactorAt(cellOf(f));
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
          const sh = state.wk.short = state.wk.short || {}; sh[g] = (sh[g] || 0) + (byLabor - (d.stock[g] || 0) / per) * per;
        }
      }
      for (const [g, per] of ins) {
        d.stock[g] = (d.stock[g] || 0) - out * per;
        buyInput(ent, g, out * per, 'inputs', d);
      }
    } else {
      out = (f.workers.N || 0) * def.perWorkerMonth / WEEKS_PER_MONTH * toolFactor * tk.output;
      if (out > room + 1e-9) { full(); out = room; }
    }
    d.stock[def.output] = (d.stock[def.output] || 0) + out;
    ent.unsold[def.output] = (ent.unsold[def.output] || 0) + out; // à l'entreprise tant qu'il n'est pas vendu
    gflow(def.output, 'prod', out);
    recordOutput(def.output, out);
    f.lastOutput = out;
    f.totalOutput += out;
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
    const dest = outputDestination(f);
    const pending = sumQty(state.transports, o => o.facility === f.id && o.good === def.output) + sumQty(state.inTransit, t => t.facility === f.id && t.good === def.output);
    const toShip = (d.stock[def.output] || 0) - pending;
    if (dest.id !== d.id && toShip >= 1) {
      addTransport(def.output, toShip, d.id, dest.id, null, f.id);
      const cost = toShip * landCost(def.output, d, dest);
      entCost(ent, 'transport', cost);
      if (state.snt) sntBill(cost); else flow('cartage', cost);
    }
  }
  progressSurveys();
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
    if (gap > 0.01) sndReceive(g, gap, marketPrice(g));                                   // récupéré (camp démonté…) : à la Société
    else if (gap < -0.01) {
      let missing = -gap;
      const fromSnd = Math.min(missing, state.snd.stock[g] || 0);
      state.snd.stock[g] = (state.snd.stock[g] || 0) - fromSnd;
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
  } else if (snd.advance > 0 && snd.cash > DISTRIBUTION.capital / 3) {
    const repay = Math.min(snd.advance, snd.cash - DISTRIBUTION.capital / 3);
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
  for (const t in state.enterprises) {
    const ent = state.enterprises[t];
    ent.advance = ent.advance || 0;
    if (ent.cash < 0) {
      const adv = -ent.cash;
      if (!ent.advance) addLog(`Le Trésor fait une avance aux ${ENTERPRISES[t].name} : leurs ventes ne couvrent plus leurs charges.`);
      ent.cash = 0;
      ent.advance += adv;
      ent.advanced = (ent.advanced || 0) + adv;
      state.pendingAdvances = (state.pendingAdvances || 0) + adv;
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
  setTimeout(autoSave, 0); // sauvegarde automatique du mois, après la fin du tick
  loansMonth();          // mensualités des prêts bilatéraux, retards
  // Accord arrivé à échéance : un dossier de renégociation (renouveler, ou laisser expirer)
  for (const a of state.agreements || []) {
    if (a.endDay > state.day + 31 || a.renewalAsked || a.ended) continue;
    a.renewalAsked = true;
    state.dossiers.push({ id: state.nextId++, type: 'agreementRenewal', ministry: 'foreign', day: state.day, until: 0,
      title: `Échéance de l’accord avec ${MARKETS[a.country].name}`, text: `L’accord commercial signé le ${shortDate(a.startDay)} arrive à son terme le ${shortDate(a.endDay)}.`,
      effect: `Renouveler pour ${fmt(AGREEMENTS.years)} ans aux mêmes conditions : ${agreementText({ ...a })}. Pour le modifier, envoyez une mission « accord commercial ».`,
      refusal: 'L’accord expire : il faudra de nouveau des missions pour échanger ces produits.', cost: 0, delay: 'à l’échéance',
      acceptLabel: 'Renouveler', refuseLabel: 'Laisser expirer', noPenalty: true, groups: {}, data: { agreementId: a.id } });
  }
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
  const hist = ent.marginHist || [];
  if (state.projects.some(p => p.entType === t && p.status === 'active')) return { ok: false, why: 'un agrandissement est déjà en chantier' };
  if ((ent.advance || 0) > 0) return { ok: false, why: 'avance du Trésor à rembourser d’abord' };
  if (hist.length < ENTERPRISE.investMonths || hist.slice(0, ENTERPRISE.investMonths).some(m => m <= 0))
    return { ok: false, why: `marge positive depuis moins de ${fmt(ENTERPRISE.investMonths)} mois` };
  const monthOut = (ent.week.output || 0) * WEEKS_PER_MONTH;
  if (salesOf(g).piling || (ent.unsold[g] || 0) > Math.max(1, monthOut) * ENTERPRISE.maxStockMonths) return { ok: false, why: 'le stock s’accumule : la demande ne suit pas' };
  const sites = publicSites(t).filter(f => (f.level || 1) < siteMaxLevel(f) && !f.ruin).sort((a, b) => (a.level || 1) - (b.level || 1));
  if (!sites.length) return { ok: false, why: 'tous les sites sont au niveau maximal' };
  const f = sites[0];
  for (const q in def.max) {
    const added = maxOf({ ...f, level: (f.level || 1) + 1 }, q) - maxOf(f, q);
    const freeQ = Math.max(0, availableLabor(q) - corpsHired(q));
    if (added > freeQ) return { ok: false, why: `pas assez d’actifs ${q} libres (${fmt(freeQ)} pour ${fmt(added)} postes)` };
  }
  const tpl = PROJECTS[facilityTemplate(t)], k = EXPAND.costFactor * (f.level || 1);
  for (const [m, q] of Object.entries(tpl.materials)) {
    const have = physicalStock(m);
    if (have < Math.ceil(q * k)) return { ok: false, why: `${GOODS[m].name.toLowerCase()} insuffisant dans le pays (${qtyLabel(m, have)} pour ${qtyLabel(m, Math.ceil(q * k))})` };
  }
  const cost = Object.entries(tpl.materials).reduce((s, [m, q]) => s + Math.ceil(q * k) * sndPrice(m), 0)
    + Object.entries(tpl.labor).reduce((s, [q, l]) => s + Math.ceil(l.monthMen * k) * WAGES[q], 0);
  const free = ent.cash - entSafetyReserve(t);
  if (free < cost) return { ok: false, why: `bénéfices gardés insuffisants (${fmt(Math.max(0, free))} au-delà de la réserve, pour ${fmt(cost)})`, cost };
  return { ok: true, site: f, cost };
}
function enterpriseInvest() {
  for (const t in state.enterprises) {
    const st = entInvestStatus(t);
    state.enterprises[t].investWhy = st.ok ? null : st.why;
    if (!st.ok) continue;
    const before = state.projects.length;
    if (createExpansion(st.site)) continue;
    const p = state.projects[before];
    if (!p) continue;
    p.entType = t;
    p.name += ' (sur ses bénéfices)';
    addLog(`${ENTERPRISES[t].name} : agrandissement de ${facilityName(st.site)} financé sur ses bénéfices (${fmt(st.cost)} environ).`);
  }
}

// ================= Secteur privé =================
const privateProjects = () => state.projects.filter(p => p.private && p.status === 'active');
// Un chantier qui embauche et paie lui-même : celui d'une société privée, ou l'agrandissement financé par une entreprise publique
const selfBuilt = p => p.private || !!p.entType;
// Qui paie une dépense du chantier : la société, l'entreprise publique, ou l'État (achats de l'État)
function payProject(p, cost) {
  if (p.private) firmById(p.firmId).cash -= cost;
  else if (p.entType) enterpriseFor(p.entType).cash -= cost;
  else flow('stateBuys', cost);
}
// Chaque mois, pour chaque société : intérêts à l'épargne, impôt sur les sociétés, remboursement, revenu des propriétaires
function firmsMonth() {
  let tax = 0, owners = 0;
  // Une société fermée qui vend encore ses restes : l'argent va à ses créanciers (l'épargne)
  for (const x of state.firms.filter(f => f.closed && f.cash > 0)) { state.debt.reserve += x.cash; x.recovered = (x.recovered || 0) + x.cash; x.cash = 0; }
  frichesMonth();
  for (const x of state.firms.filter(f => !f.closed)) {
    const interest = x.loan * PRIVATE.loanRate / 12;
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
    const food = g === 'food';
    const buyerCash = food ? state.traders.cash : state.snd.cash;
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
  addLog(`Faillite de ${x.name} : six mois de pertes. Les ouvriers retournent au marché du travail ; stocks rachetés ${fmt(sold)} ; ${fmt(back)} remboursés à l’épargne, ${fmt(x.lostLoan)} perdus. Le site devient une friche${f ? ` en ${cellName(f)}` : ''} : reprise, démolition ou abandon (Économie).`);
}
const friches = () => state.facilities.filter(f => f.ruin);
// Coût de construction d'origine d'un site, et prix de reprise d'une friche
const siteBuildCost = type => { const tpl = PROJECTS[facilityTemplate(type)]; return Object.entries(tpl.materials).reduce((s, [m, q]) => s + q * sndPrice(m), 0) + Object.entries(tpl.labor).reduce((s, [q, l]) => s + l.monthMen * WAGES[q], 0); };
const takeoverPrice = f => siteBuildCost(f.type) * FRICHE.takeoverShare * (f.level || 1);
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
function privateSignals() {
  const m = WEEKS_PER_MONTH, sig = {};
  const h = state.hh;
  sig.farm = h ? h.supply.importT * m * marketPrice('food') : 0;
  for (const type of PRIVATE.types.filter(t => !['farm', 'palm'].includes(t))) {
    const g = FACILITIES[type].output;
    const unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    sig[type] = Math.max(0, (state.trade.imports[g] || 0) + (((state.lastWk || {}).short || {})[g] || 0) * m - unsold) * marketPrice(g);
  }
  sig.palm = state.contracts.filter(c => c.good === 'palmOil').reduce((t, c) => t + Math.max(0, c.monthly - localOutput('palmOil') * m) * c.price, 0);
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
function privateInvest() {
  if (privateProjects().length >= PRIVATE.maxProjects) return;
  const sig = privateSignals();
  // Une société rentable, à plein effectif, dont la demande n'est pas servie : elle emprunte pour agrandir son site
  for (const x of state.firms.filter(f => !f.closed && f.facilityId && (f.lastProfit || 0) > 0 && f.loan < f.borrowed * 0.5)) {
    const f = facilityById(x.facilityId);
    if (!f || (f.level || 1) >= EXPAND.maxLevel || (sig[x.type] || 0) < PRIVATE.minSignal) continue;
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
  for (const t of PRIVATE.types.filter(t => sig[t] >= PRIVATE.minSignal).sort((a, b) => sig[b] - sig[a])) {
    const f = friches().find(x => x.type === t);
    if (f && takeOverPrivate(f)) return;
  }
  const type = PRIVATE.types.filter(t => sig[t] >= PRIVATE.minSignal).sort((a, b) => sig[b] - sig[a])
    .find(t => { const tpl = PROJECTS[facilityTemplate(t)]; return !siteError(tpl, privateSite(tpl)); });
  if (!type) return;
  const tpl = PROJECTS[facilityTemplate(type)];
  const site = privateSite(tpl);
  const p = createProject(facilityTemplate(type));
  p.x = site.x; p.y = site.y;
  const def = FACILITIES[type];
  const wagesMonth = Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0);
  const cost = projectPlan(p).total + wagesMonth * PRIVATE.workingCapitalMonths;
  if (state.debt.reserve - cost < PRIVATE.keepReserveMonths * monthlyExpenses()) { state.projects = state.projects.filter(x => x !== p); return; }
  const firm = { id: state.nextId++, type, name: `${def.name} privée ${cellName(site)}`, private: true, cash: cost, loan: cost, borrowed: cost, // le prêt paie le chantier et le fonds de roulement
    unsold: {}, week: emptyAccounts(), cum: emptyAccounts(), monthMargin: 0, wagesMonth, startDay: state.day, leader: makeLeader(false) };
  state.debt.reserve -= cost;
  state.firms.push(firm);
  p.private = true;
  p.firmId = firm.id;
  p.name = `${tpl.name} (privé)`;
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); state.firms = state.firms.filter(x => x !== firm); state.debt.reserve += cost; return; }
  addLog(`Un investisseur privé emprunte ${fmt(cost)} à l’épargne et lance ${tpl.name.toLowerCase()} en ${cellName(site)}.`);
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
const independentSlots = () => INDEPENDENT_SLOTS.capital + state.towns.length * INDEPENDENT_SLOTS.perTown
  + state.cells.filter(c => c.hamlet).length * INDEPENDENT_SLOTS.perHamlet;
const GROUP_ORDER_JOBS = ['contract', 'founders', 'migrants'];   // les contractuels viennent pour un emploi
const GROUP_ORDER_LAND = ['founders', 'migrants'];               // les fondateurs ont les terres
// Répartition des actifs de chaque groupe : salariés (par qualification), indépendants, chômeurs
function allocateLabor() {
  const out = {};
  for (const k in state.groups) out[k] = { salaried: {}, salariedN: 0, indep: 0, unemployed: 0, actives: groupActives(state.groups[k]), pop: groupPop(state.groups[k]), wages: 0 };
  const left = {};
  for (const k in state.groups) left[k] = { ...state.groups[k].actives };
  for (const q of QS) {
    let jobs = Math.min(laborPool(q), state.labor ? state.labor.total[q] || 0 : 0) + (state.facilityWorkers[q] || 0) + (state.corps[q] ? corpsHired(q) : 0) + ((state.privateBuilders || {})[q] || 0) + surveyTeam(q);
    for (const k of GROUP_ORDER_JOBS) {
      const n = Math.min(jobs, left[k][q] || 0);
      out[k].salaried[q] = n;
      out[k].salariedN += n;
      out[k].wages += n * WAGES[q] / WEEKS_PER_MONTH;
      left[k][q] -= n;
      jobs -= n;
    }
  }
  // Supplément des contractuels, versé par l'Intérieur
  out.contract.wages += (out.contract.salaried.N || 0) * Math.max(0, state.channels.visiwani.wage - 1) * WAGES.N / WEEKS_PER_MONTH;
  let slots = independentSlots();
  for (const k of GROUP_ORDER_LAND) {
    const free = QS.reduce((s, q) => s + (left[k][q] || 0), 0);
    out[k].indep = Math.min(slots, free);
    slots -= out[k].indep;
  }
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
  const rate = state.taxRate * adminShare() * efficiency('finance');
  const totW = Object.values(A).reduce((t, a) => t + a.wages, 0), totI = Object.values(A).reduce((t, a) => t + a.indep, 0);
  const out = {};
  for (const k in A) {
    const a = A[k];
    const wages = totW > 0 ? P.wages * a.wages / totW : k === 'founders' ? P.wages : 0;
    const independent = totI > 0 ? P.indep * a.indep / totI : k === 'founders' ? P.indep : 0;
    const profits = k === 'founders' ? P.profits : 0;
    const taxable = wages + profits;
    out[k] = { ...a, wages, profits, independent, income: wages + independent + profits, taxable, tax: taxable * rate };
  }
  return out;
}
// Bourse estimée (prévisions, début de partie) : les salaires des postes pourvus, le revenu type des indépendants
function estimatePurse(A = allocateLabor()) {
  return { wages: Object.values(A).reduce((t, a) => t + a.wages, 0), indep: Object.values(A).reduce((t, a) => t + a.indep, 0) * HOUSEHOLDS.independentIncomeMonth / WEEKS_PER_MONTH,
    profits: state.hh ? state.hh.profits || 0 : 0 };
}
function householdEstimate() {
  const G = groupIncomes();
  const sum = f => Object.values(G).reduce((s, x) => s + f(x), 0);
  return { groups: G, pop: sum(x => x.pop), actives: sum(x => x.actives), employed: sum(x => x.salariedN), independents: sum(x => x.indep),
    unemployed: sum(x => x.unemployed), wages: sum(x => x.wages), independent: sum(x => x.independent), profits: sum(x => x.profits),
    income: sum(x => x.income), taxable: sum(x => x.taxable), tax: sum(x => x.tax) };
}
// ---------- Logement (phase 3) ----------
// Places bâties par case (state.places) ; les lots disent combien on peut en bâtir sur la case
const placesAt = c => (state.places || {})[idx(c.x, c.y)] || 0;
const isCapital = c => c.x === state.landing.x && c.y === state.landing.y;
const lotsAt = c => isCapital(c) ? HOUSING.capitalLots : townAt(c) ? townAt(c).housing : HOUSING.unplannedLots;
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
// Prend des matériaux dans les entrepôts à portée et les achète à leurs propriétaires ; renvoie ce qui a été payé
function takeMaterials(c, g, qty) {
  let left = qty, paid = 0;
  for (const w of reachableWarehouses(c)) {
    const k = Math.min(left, freeStock(w, g));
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
  const savingsWeek = state.hh ? state.hh.spent.savings || 0 : 0;
  let budget = Math.max(0, Math.min(state.debt.reserve, savingsWeek + state.debt.reserve * H.reserveShareWeek));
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
        const want = need * q, can = Math.min(want, availableNear(c, g), budget / Math.max(1e-9, sndPrice(g)));
        const r = can > 1e-9 ? takeMaterials(c, g, can) : { got: 0, paid: 0 };
        budget -= r.paid; state.debt.reserve -= r.paid; rec.upkeepCost += r.paid;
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
  let want = Math.min(H.maxPlacesPerWeek, Math.max(0, Math.ceil(hs.pop * (1 + H.vacancy) - hs.capacity)));
  const unit = placeCost();
  for (const x of housingSites()) {
    if (want <= 0) break;
    let n = Math.min(want, x.deficit + Math.ceil(x.c.pop * H.vacancy), x.room);
    n = Math.min(n, Math.floor(budget / Math.max(1e-9, unit)));
    for (const [g, q] of Object.entries(H.perPlace)) n = Math.min(n, Math.floor(availableNear(x.c, g) / q));
    if (n <= 0) {
      rec.why = rec.why || (budget < unit ? 'épargne des ménages insuffisante' : `bois à portée insuffisant en ${cellName(x.c)} (${Object.keys(H.perPlace).map(g => `${GOODS[g].name.toLowerCase()} ${qtyLabel(g, availableNear(x.c, g))}`).join(', ')})`);
      continue;
    }
    for (const [g, q] of Object.entries(H.perPlace)) {
      const r = takeMaterials(x.c, g, n * q);
      budget -= r.paid; state.debt.reserve -= r.paid; rec.cost += r.paid;
      gflow(g, 'housing', r.got);
    }
    P[idx(x.c.x, x.c.y)] = placesAt(x.c) + n;
    rec.built += n;
    want -= n;
  }
  if (!rec.built && !rec.why && want > 0 && hs.total > 0) rec.why = housingSites().length ? 'rien à bâtir cette semaine' : 'les sans-logis vivent hors de la présence de l’État (pas de lots où bâtir)';
  // 3. Le quai : abris et magasins en bois scié, payés par le Commerce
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
  let left = capacity;
  const precarious = {};
  let pop = 0;
  for (const k of ['founders', 'contract', 'migrants']) {
    const n = groupPop(state.groups[k]);
    pop += n;
    precarious[k] = Math.max(0, n - left);
    left = Math.max(0, left - n);
  }
  const total = Object.values(precarious).reduce((s, n) => s + n, 0);
  return { capacity, pop, free: Math.max(0, capacity - pop), precarious, total, risk: pop ? total / pop : 0 };
}
const retailPrice = g => marketPrice(g) * (1 + TRADERS.margin);
// Les commerçants achètent à une entreprise publique, dans les entrepôts, au prix du marché
function buyFromEnterprise(g, qty) {
  let got = 0;
  for (const ent of sellersOf(g)) if (got < qty) got += buyFromSeller(ent, g, qty - got);
  return got;
}
function buyFromSeller(ent, g, qty) {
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
  entSale(ent, got * marketPrice(g));
  state.traders.cash -= got * marketPrice(g); // payé par les commerçants, qui revendent aux ménages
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
    income: sum(x => x.income), taxable: sum(x => x.taxable), tax: sum(x => x.tax) };
  const hs = housingState();
  // Besoin alimentaire : les ouvriers des camps mangent au camp
  const inCamps = state.projects.reduce((s, p) => s + (p.camp && p.camp.status === 'active' ? p.camp.occupants || 0 : 0), 0);
  const atHome = h.pop > 0 ? Math.max(0, 1 - inCamps / h.pop) : 1;
  // Les familles des indépendants (cultivateurs) mangent leur propre récolte, en nature et sans monnaie ;
  // ils vendent en plus un surplus de vivres aux autres ménages, contre de la monnaie (leur revenu)
  const kindShareOf = x => x.actives > 0 ? Math.min(1, x.indep / x.actives) : 0;
  const surplusT = h.independents * HOUSEHOLDS.independentFoodTMonth / WEEKS_PER_MONTH;
  // Chaque groupe fait son budget (le panier) ; les inactifs et les chômeurs vivent sur l'épargne du groupe tant qu'elle existe
  const G = {};
  const total = { disposable: 0, food: 0, rent: 0, energy: 0, goods: 0, mobility: 0, savings: 0, cutMobility: 0, cutEnergy: 0, needT: 0, drawn: 0 };
  let remitted = 0;
  for (const k in h.groups) {
    const x = h.groups[k], grp = state.groups[k];
    // Les contractuels de Visiwani renvoient chez eux une part de leur salaire : elle quitte le pays (sortie d'or)
    const remit = k === 'contract' ? Math.max(0, x.income - x.tax) * IMMIGRATION.visiwani.remitShare : 0;
    remitted += remit;
    const disposable = Math.max(0, x.income - x.tax - remit);
    const needT = x.pop * atHome * HOUSEHOLDS.foodNeedTPerPersonMonth / WEEKS_PER_MONTH;
    const kindShare = kindShareOf(x);
    const needCost = needT * (1 - kindShare) * retailPrice('food'); // ce qu'il faut acheter, au-delà de la récolte des indépendants
    let food = disposable * B.food, mobility = disposable * B.mobility, energy = disposable * B.energy;
    let goods = disposable * B.goods, savings = disposable * B.savings;
    const rent = disposable * B.rent;
    // Cascade de compression : la mobilité, puis l'énergie, cèdent à l'alimentation ; puis l'épargne du groupe
    let gap = needCost - food;
    const cutMobility = Math.max(0, Math.min(gap, mobility)); mobility -= cutMobility; food += cutMobility; gap -= cutMobility;
    const cutEnergy = Math.max(0, Math.min(gap, energy)); energy -= cutEnergy; food += cutEnergy; gap -= cutEnergy;
    // L'épargne puisée doit exister en monnaie : thésaurisée d'abord, puis la réserve privée (ce qui n'est pas prêté)
    const drawn = Math.max(0, Math.min(gap, grp.savings, state.hoard + state.debt.reserve - total.drawn));
    grp.savings -= drawn;
    food += drawn;
    if (food > needCost) { goods += food - needCost; food = needCost; }
    const kindT = needT * kindShare;
    G[k] = { disposable, needT, food, savings, drawn, kindShare };
    for (const [key, v] of Object.entries({ disposable, food, rent, energy, goods, mobility, savings, cutMobility, cutEnergy, needT, drawn, kindT })) total[key] = (total[key] || 0) + v;
  }
  { const fromHoard = Math.min(state.hoard, total.drawn); state.hoard -= fromHoard; state.debt.reserve -= total.drawn - fromHoard; } // l'épargne retirée
  extOut('remittances', remitted);
  const needT = total.needT;
  let food = total.food, energy = total.energy, goods = total.goods, savings = total.savings;
  const rent = total.rent, mobility = total.mobility, disposable = total.disposable;
  const cutMobility = total.cutMobility, cutEnergy = total.cutEnergy;

  let traderSales = 0;
  // Alimentation achetée : le surplus des indépendants, les fermes (publiques et privées), le poisson, puis les vivres importés
  const kindT = total.kindT;
  const wantT = food / retailPrice('food');
  const indepT = Math.min(wantT, surplusT);
  const farmT = buyFromEnterprise('food', wantT - indepT);
  // Le poisson des pêcheries : un produit vivrier comme les autres, plus cher à la tonne
  let money = food - (indepT + farmT) * retailPrice('food');
  const fishT = buyFromEnterprise('fish', Math.max(0, Math.min(wantT - farmT, money / retailPrice('fish'))));
  money -= fishT * retailPrice('fish');
  const importT = takeMarket('food', Math.max(0, money / retailPrice('food')));
  const boughtT = indepT + farmT + fishT + importT;
  const gotT = kindT + boughtT;
  gflow('fish', 'households', fishT);
  traderSales += (farmT + importT) * retailPrice('food') + fishT * retailPrice('fish');
  savings += Math.max(0, money - importT * retailPrice('food')); // vivres introuvables : l'argent reste
  const indepPaid = { food: indepT * retailPrice('food') }; // surplus vendu par les indépendants : leur revenu
  // Énergie : bois de chauffe de la Régie des forêts ; à défaut, ramassé et vendu par les indépendants
  const woodT = energy / retailPrice('rawWood');
  const regieT = buyFromEnterprise('rawWood', woodT);
  traderSales += regieT * retailPrice('rawWood');
  indepPaid.wood = Math.max(0, energy - regieT * retailPrice('rawWood'));
  gflow('food', 'indep', indepT + kindT);
  gflow('food', 'households', gotT);
  gflow('rawWood', 'households', regieT);
  // Divers : du savon local (santé), un peu d'huile de palme locale, des biens de consommation importés
  const soapNeed = h.pop * HEALTH.soapKgPerPersonMonth / 1000 / WEEKS_PER_MONTH;
  const soap = buyFromEnterprise('soap', Math.min(soapNeed, goods * 0.5 / retailPrice('soap')));
  traderSales += soap * retailPrice('soap');
  goods -= soap * retailPrice('soap');
  gflow('soap', 'households', soap);
  state.soapCoverage = soapNeed > 0 ? Math.min(1, soap / soapNeed) : 0;
  const palm = buyFromEnterprise('palmOil', goods * HOUSEHOLDS.palmShareOfGoods / retailPrice('palmOil'));
  const goodsWant = (goods - palm * retailPrice('palmOil')) / retailPrice('consumerGoods');
  const goodsGot = takeMarket('consumerGoods', goodsWant);
  gflow('consumerGoods', 'households', goodsGot);
  gflow('palmOil', 'households', palm);
  traderSales += palm * retailPrice('palmOil') + goodsGot * retailPrice('consumerGoods');
  // Biens importés introuvables : les ménages se rabattent sur l'artisanat local (revenu des indépendants)
  indepPaid.crafts = Math.max(0, goods - palm * retailPrice('palmOil') - goodsGot * retailPrice('consumerGoods'));
  state.debt.reserve += savings; // l'épargne alimente la réserve privée (dette locale)
  // Où va l'argent dépensé : loyers et charroi aux propriétaires (fondateurs), ventes des indépendants, caisse des commerçants
  toHH('profits', rent + mobility, 'services');
  toHH('indep', indepPaid.food + indepPaid.wood + indepPaid.crafts);
  state.traders.cash += traderSales;

  // Par groupe : vivres obtenus (au prorata), épargne, mécontentement (chômage, faim, habitat précaire)
  const served = wantT > 0 ? Math.min(1, boughtT / wantT) : 1;
  for (const k in G) {
    const x = h.groups[k], g = G[k], grp = state.groups[k];
    const gotK = g.needT * g.kindShare + g.food / retailPrice('food') * served;
    g.coverage = g.needT > 0 ? Math.min(1, gotK / g.needT) : 1;
    const saved = g.savings + g.food * (1 - served);
    grp.savings += saved;
    g.unemployment = x.actives ? x.unemployed / x.actives : 0;
    g.precarious = hs.precarious[k];
    if (x.pop > 0) {
      // Le mécontentement monte vers un niveau fixé par la situation du groupe ; il retombe lentement quand elle s'améliore
      const target = Math.min(100, DISCONTENT.unemployment * g.unemployment + DISCONTENT.hunger * (1 - g.coverage) + DISCONTENT.precarious * (hs.precarious[k] / x.pop));
      const d = state.discontent[k] || 0;
      if (target > d) state.discontent[k] = d + (target - d) * DISCONTENT.rate;
    }
  }

  // Les commerçants réassortissent : ce qu'ils vendent, plus ce qui a manqué, sur le délai de livraison et quelques semaines
  for (const [g, sold, missing] of [['food', importT, Math.max(0, wantT - gotT)], ['consumerGoods', goodsGot, Math.max(0, goodsWant - goodsGot)]]) {
    const b = bestRoute(g);
    if (!b) continue;
    const weekly = sold + missing;
    const coming = sumQty(state.ships, s => s.good === g && s.owner === 'private');
    let qty = Math.floor(weekly * (TRADERS.stockWeeks + leadWeeks(b.route)) - (state.market.stock[g] || 0) - coming);
    const can = Math.max(0, state.traders.cash) + state.debt.reserve; // pas d'importation sans de quoi la payer
    if (qty > 0) qty = Math.min(qty, Math.floor(can / Math.max(1e-9, importQuote(g, 1, b.route).cost)));
    if (qty * GOODS[g].importPrice >= TRADERS.minImportValue) placeImport(g, qty, true, 'private', b.route);
  }

  // Les commerçants versent leur marge aux propriétaires ; à court, ils empruntent à l'épargne, et remboursent ensuite
  const traderMargin = traderSales * TRADERS.margin / (1 + TRADERS.margin);
  const T = state.traders;
  const payout = Math.max(0, Math.min(traderMargin, T.cash));
  T.cash -= payout;
  toHH('profits', payout, 'margin');
  if (T.cash < 0) { const lent = Math.min(-T.cash, state.debt.reserve); state.debt.reserve -= lent; T.cash += lent; T.loan += lent; }
  else if (T.loan > 0 && T.cash > TRADERS.startCash) { const back = Math.min(T.loan, T.cash - TRADERS.startCash); T.cash -= back; T.loan -= back; state.debt.reserve += back; }
  state.hh = {
    ...h, disposable, needT, gotT, coverage: needT > 0 ? Math.min(1, gotT / needT) : 1, byGroup: G, housing: hs, week: state.week, taxPending: true,
    indepPaid, kindT, kindValue: kindT * marketPrice('food'), remitted,
    spent: { rent, food: gotT * retailPrice('food'), energy, goods, mobility, savings },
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
  const corps = Object.keys(state.corps).reduce((s, q) => s + Math.max(0, (state.corps[q] || 0) - corpsHired(q)), 0);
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
  return { total: (jobs + housing + security + wage) / 2, parts: { jobs, wage, housing, security } };
}
// Des passagers embarquent : ils voyagent comme une cargaison (quai, délai de la route)
function sendPassengers(good, n, route) {
  state.ships.push({ id: state.nextId++, name: IMMIGRATION_SHIP[route] + ' ' + IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length],
    good, qty: n, orderDay: state.day, arriveDay: state.day + leadWeeks(route) * 7, status: 'sea', route, owner: 'state' });
}
const IMMIGRATION_SHIP = { bahari: 'Navire de colons', visiwani: 'Navire de Visiwani' };
// Arrivée : les nouveaux venus rejoignent leur groupe et s'installent sur la case d'arrivée
function arrive(groupKey, n, cell) {
  const g = state.groups[groupKey];
  let people = n;
  if (groupKey === 'founders') {
    const C = IMMIGRATION.bahari;
    const actives = Math.round(n * C.activeShare);
    let given = 0;
    for (const [q, share] of Object.entries(C.mix)) { const k = q === 'N' ? 0 : Math.round(actives * share); g.actives[q] = (g.actives[q] || 0) + k; given += k; }
    g.actives.N += actives - given;
    g.dependents += n - actives;
    g.savings += actives * C.savingsPerActive;
    state.debt.reserve += actives * C.savingsPerActive; extIn('immigrants', actives * C.savingsPerActive);
    addLog(`${fmt(n)} colons de Bahari débarquent (${fmt(actives)} actifs) et rejoignent les fondateurs.`);
  } else if (groupKey === 'contract') {
    const deps = Math.round(n * IMMIGRATION.visiwani.dependentsPerWorker);
    g.actives.N += n;
    g.dependents += deps;
    people = n + deps;
    const ch = state.channels.visiwani;
    state.laborContracts.push({ id: state.nextId++, n, deps, arriveDay: state.day, endDay: state.day + Math.round(ch.years * 365) });
    addLog(`${fmt(n)} travailleurs sous contrat de Visiwani débarquent, pour ${fmt(ch.years)} ans à ${fmt(ch.wage * WAGES.N)} par mois.`);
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
function immigrate() {
  const C = state.channels;
  if (C.bahari.open && state.week >= C.bahari.next) {
    C.bahari.next = state.week + IMMIGRATION.bahari.everyWeeks;
    const n = Math.round(IMMIGRATION.bahari.baseShip * attractiveness('bahari').total * (C.bahari.subsidized ? IMMIGRATION.bahari.subsidyBoost : 1));
    if (n > 0) {
      if (C.bahari.subsidized) { state.pendingForeign += n * IMMIGRATION.bahari.subsidyPerHead; extOut('foreign', n * IMMIGRATION.bahari.subsidyPerHead); }
      sendPassengers('colonists', n, 'bahari');
      addLog(`Un navire de ${fmt(n)} colons quitte Bahari${C.bahari.subsidized ? ` (passage subventionné : ${fmt(n * IMMIGRATION.bahari.subsidyPerHead)})` : ''}.`);
    }
  }
  if (C.visiwani.open && state.week >= C.visiwani.next) {
    C.visiwani.next = state.week + IMMIGRATION.visiwani.everyWeeks;
    const quarter = C.visiwani.quotaPerYear / 4;
    const n = Math.round(Math.min(quarter, quarter * attractiveness('visiwani').total));
    if (n > 0) sendPassengers('contractWorkers', n, 'visiwani');
  }
  // Migrants du continent : spontanés, à pied, par le poste frontière
  if (C.continent.open && borderDepot()) {
    C.continent.acc += IMMIGRATION.continent.basePerWeek * attractiveness('continent').total;
    const n = Math.floor(C.continent.acc);
    if (n > 0) {
      C.continent.acc -= n;
      arrive('migrants', n, cellOf(borderDepot()));
      C.continent.total = (C.continent.total || 0) + n;
    }
  }
  // Fin des contrats : retour à Visiwani, sauf renouvellement (seulement pour ceux qui ont un emploi)
  for (const lc of state.laborContracts.filter(x => x.endDay <= state.day)) {
    const g = state.groups.contract;
    const employed = state.hh ? (state.hh.groups.contract.salaried.N || 0) : 0;
    if (C.visiwani.renew && employed >= g.actives.N) {
      lc.endDay = state.day + Math.round(C.visiwani.years * 365);
      addLog(`${fmt(lc.n)} contrats de travailleurs de Visiwani sont renouvelés pour ${fmt(C.visiwani.years)} ans.`);
      continue;
    }
    const share = Math.min(1, (lc.n + lc.deps) / Math.max(1, groupPop(g)));
    const taken = Math.min(g.savings * share, state.hoard + state.debt.reserve);
    g.savings -= taken;
    { const h = Math.min(state.hoard, taken); state.hoard -= h; state.debt.reserve -= taken - h; }
    extOut('departures', taken);
    g.actives.N = Math.max(0, g.actives.N - lc.n);
    g.dependents = Math.max(0, g.dependents - lc.deps);
    removePeople(lc.n + lc.deps);
    lc.gone = true;
    addLog(`Fin de contrat : ${fmt(lc.n)} travailleurs repartent à Visiwani.`);
  }
  state.laborContracts = state.laborContracts.filter(x => !x.gone);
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

// Prospection (phase 2), en deux étapes. L'équipe est embauchée sur le marché du travail pour la durée ; le coût est payé
// au lancement (salaires et matériel, à des gens du pays).
// – Reconnaissance d'une zone de 3 × 3 cases : des indices par case (faible, moyen, fort) par type de gisement, sans certitude ;
// – étude détaillée d'une case : gisement confirmé (type et taille) ou absence, avec une petite chance de passer à côté.
const surveyTeam = q => state.surveys.reduce((t, s) => t + ((SURVEY[s.kind || 'study'].team || {})[q] || 0), 0);
function teamShort(team) {
  const miss = Object.entries(team).filter(([q, n]) => Math.max(0, availableLabor(q) - corpsHired(q) - surveyTeam(q)) < n);
  return miss.length ? `pas assez d’actifs libres : il faut ${miss.map(([q, n]) => `${fmt(n)} ${q}`).join(' et ')} (personne de libre sur le marché du travail)` : null;
}
const zoneOf = c => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => cellAt(c.x + dx, c.y + dy))).filter(isLandCell);
const hintRank = { weak: 1, medium: 2, strong: 3 };
const HINT_NAMES = { weak: 'faible', medium: 'moyen', strong: 'fort' };
function startRecon(c) {
  if (!isLandCell(c)) return 'Seule la terre se prospecte.';
  if (state.surveys.some(s => s.kind === 'recon' && Math.abs(s.x - c.x) <= 1 && Math.abs(s.y - c.y) <= 1)) return 'Une reconnaissance couvre déjà cette zone.';
  const R = SURVEY.recon;
  if (R.cost > spendableCapital()) return NO_CAPITAL;
  const short = teamShort(R.team);
  if (short) return short;
  state.pendingOther += R.cost;
  state.surveys.push({ kind: 'recon', x: c.x, y: c.y, startDay: state.day, doneDay: state.day + R.weeks * 7, cost: R.cost });
  addLog(`Reconnaissance lancée autour de ${cellName(c)} (3 × 3 cases, ${fmt(R.cost)}, environ ${fmt(R.weeks)} semaines).`);
  return null;
}
function studyCost(c) {
  const T = SURVEY.study, r = cellHash(state.seed, c.x, c.y, 10 + (c.studies || 0));
  return { cost: Math.round(T.cost[0] + (T.cost[1] - T.cost[0]) * r), weeks: Math.round(T.weeks[0] + (T.weeks[1] - T.weeks[0]) * r) };
}
function startStudy(c) {
  if (!isLandCell(c)) return 'Seule la terre se prospecte.';
  if (c.found) return 'Gisement déjà confirmé.';
  if (state.surveys.some(s => s.kind !== 'recon' && s.x === c.x && s.y === c.y)) return 'Étude déjà en cours.';
  const q = studyCost(c);
  if (q.cost > spendableCapital()) return NO_CAPITAL;
  const short = teamShort(SURVEY.study.team);
  if (short) return short;
  state.pendingOther += q.cost;
  state.surveys.push({ kind: 'study', x: c.x, y: c.y, startDay: state.day, doneDay: state.day + q.weeks * 7, cost: q.cost });
  addLog(`Étude détaillée lancée en ${cellName(c)} (un géologue, ${fmt(q.cost)}, ${fmt(q.weeks)} semaines).`);
  return null;
}
const startSurvey = startStudy;
function progressSurveys() {
  for (const s of state.surveys.filter(x => x.doneDay <= state.day)) {
    const c = cellAt(s.x, s.y);
    if (s.kind === 'recon') {
      const found = [];
      for (const z of zoneOf(c)) {
        z.reconned = true;
        z.hints = {};
        for (const type in DEPOSIT_TERRAINS) {
          if (!DEPOSIT_TERRAINS[type].includes(z.terrain)) continue;
          const P = z.deposit === type ? SURVEY.hintIfDeposit : SURVEY.hintIfNone;
          const r = cellHash(state.seed, z.x, z.y, 100 + state.week + type.length);
          const level = r < P.strong ? 'strong' : r < P.strong + P.medium ? 'medium' : r < P.strong + P.medium + P.weak ? 'weak' : null;
          if (level) { z.hints[type] = level; if (level !== 'weak') found.push(`${DEPOSITS[type].toLowerCase()} ${HINT_NAMES[level]} en ${cellName(z)}`); }
        }
      }
      addLog(`Reconnaissance autour de ${cellName(c)} : ${found.length ? 'indices ' + found.join(', ') : 'aucun indice sérieux'}. Une étude détaillée seule confirme un gisement.`);
    } else {
      c.studied = true;
      c.studies = (c.studies || 0) + 1;
      const missed = cellHash(state.seed, c.x, c.y, 200 + c.studies) < SURVEY.study.miss;
      if (c.deposit && !missed) {
        c.found = c.deposit;
        c.foundSize = c.depositSize || 'medium';
        addLog(`Étude détaillée en ${cellName(c)} : gisement de ${DEPOSITS[c.deposit].toLowerCase()} confirmé, ${DEPOSIT_SIZES[c.foundSize].name} (un site y montera jusqu’au niveau ${fmt(DEPOSIT_SIZES[c.foundSize].maxLevel)}).`);
      } else addLog(`Étude détaillée en ${cellName(c)} : aucun gisement trouvé.`);
    }
  }
  state.surveys = state.surveys.filter(x => x.doneDay > state.day);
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
        text: `Depuis ${fmt(state.vacancyWeeks)} semaines, ${fmt(v.total)} postes ne trouvent personne (administration ${fmt(v.admin)}, exploitations ${fmt(v.sites)}, corps ${fmt(v.corps)}) : il manque surtout des actifs qualifiés.`,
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
      if (monthly >= 0 || state.treasury / -monthly > 6 || state.taxRate >= 0.12) return null;
      const gain = householdEstimate().taxable * WEEKS_PER_MONTH * 0.02 * adminShare() * efficiency('finance');
      return {
        title: 'Moins de six mois de trésorerie',
        text: `Au rythme actuel (${fmtSigned(monthly)} par mois), la trésorerie sera vide dans ${fmt(state.treasury / -monthly)} mois.`,
        cost: 0, delay: 'immédiat',
        effect: `Relever l’impôt sur les revenus de 10 % à 12 % : environ +${fmt(gain)} par mois. Les colons s’en plaindront.`,
        refusal: 'Le déficit continue ; à trésorerie vide, les chantiers s’arrêtent ministère par ministère.',
        groups: {}, acceptGroups: { founders: 10 },
      };
    },
    accept() { state.taxRate = 0.12; return null; },
  },
  police: {
    ministry: 'interior',
    check() {
      const c = state.cells.find(x => x.hamlet && x.coverage <= 0.5 && !state.offices.some(o => o.x === x.x && o.y === x.y));
      if (!c) return null;
      return {
        title: `Hameau non administré en ${cellName(c)}`,
        text: `${fmt(c.pop)} habitants vivent en ${cellName(c)}, hors de toute administration.`,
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
const visibleDossiers = ministry => state.dossiers.filter(d => d.until <= state.day && payable(d) && ministryActive(d.ministry) && (!ministry || d.ministry === ministry));
const waitingDossiers = () => state.dossiers.filter(d => d.until <= state.day && !payable(d));

function decideDossier(id, choice) {
  const d = state.dossiers.find(x => x.id === id);
  if (!d) return null;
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
const projectById = id => state.projects.find(p => p.id === id);
const projectAt = c => state.projects.find(p => p.x === c.x && p.y === c.y && p.type !== 'road' && p.status !== 'draft' && p.status !== 'queued');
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
const needsCamp = p => p.type === 'segment' || homeDays(cellAt(p.x, p.y)) > CAMP.commuteMaxDays;
const campKit = p => Object.fromEntries(Object.entries(CAMP.kitPerPlace).map(([g, q]) => [g, Math.ceil(q * maxWorkers(p))]));
const campNeeds = p => [['food', CAMP.foodTPerWorkerWeek], ['water', p.camp && p.camp.water ? CAMP.waterTPerWorkerWeek : 0]].filter(n => n[1] > 0);
const sumQty = (list, f) => list.filter(f).reduce((s, x) => s + x.qty, 0);
// « de bois scié », « d’outils »
const ofGood = g => (/^[aeiouyéèêàâîôûh]/i.test(GOODS[g].name) ? 'd’' : 'de ') + GOODS[g].name.toLowerCase();

function siteError(tpl, c) {
  if (!isLandCell(c)) return 'Le chantier doit être à terre.';
  if (tpl.site === 'coast' && !isCoast(c)) return 'Ce projet doit être au bord de la mer.';
  if (tpl.site === 'forest' && !c.forest) return 'Il faut une case boisée.';
  if (tpl.site === 'plain' && !(c.terrain === 'plain' && !c.forest)) return 'Il faut une case de plaine non boisée.';
  if (tpl.site === 'fishing' && !(isCoast(c) && (c.terrain === 'beach' || allPorts().some(P => { const d = depotById(P.depotId); return d.x === c.x && d.y === c.y; })))) return 'Il faut une plage accostable ou un port.';
  if (tpl.site === 'palm' && !c.palm) return 'Il faut une case à palmiers (basses terres humides, au bord de la lagune ou du fleuve).';
  if (tpl.site === 'border' && c.y !== 0) return 'Il faut une case de la frontière nord.';
  if (tpl.site === 'settlement' && !townAt(c) && !state.stages.some(x => x.x === c.x && x.y === c.y)) return 'Il faut un bourg officiel ou une étape de piste.';
  if (tpl.effect && tpl.effect.warehouse && warehouses().some(w => w.x === c.x && w.y === c.y)) return 'Il y a déjà un entrepôt ici.';
  const portHere = allPorts().find(P => { const d = depotById(P.depotId); return d.x === c.x && d.y === c.y; });
  if (tpl.effect && tpl.effect.unloadTPerWeek && portHere && portHere.built) return 'Il y a déjà un port ici.';
  if (tpl.effect && tpl.effect.portLevel && !(portHere && portLevel(portHere) === 'port')) return 'Il faut un port initial sur cette case.';
  if (tpl.effect && tpl.effect.jetty && portHere && portHere.unloadTPerWeek >= tpl.effect.jetty) return 'Il y a déjà un quai ici.';
  if (tpl.effect && tpl.effect.town && state.towns.some(t => t.x === c.x && t.y === c.y)) return 'Cette case est déjà un bourg officiel.';
  if (tpl.site === 'limestone' && c.found !== 'limestone') return 'Il faut un gisement de calcaire confirmé : faire une étude détaillée d’abord.';
  if (tpl.site === 'iron' && c.found !== 'iron') return 'Il faut un gisement de fer confirmé par une étude détaillée.';
  if (tpl.site === 'clay' && c.found !== 'clay') return 'Il faut un gisement d’argile confirmé par une étude détaillée.';
  if (tpl.site === 'forestEdge' && !(c.forest || neighbors4(c).some(n => n.forest))) return 'Il faut une case boisée ou en lisière de forêt.';
  if (tpl.site === 'town' && !townAt(c) && !(c.x === state.landing.x && c.y === state.landing.y)) return 'Il faut un bourg officiel (ou la capitale, au débarquement).';
  if (tpl.hq && hqBuilt(tpl.ministry)) return 'Ce bâtiment est déjà construit.';
  if (tpl.hq && state.projects.some(p => p.type === Object.keys(PROJECTS).find(k => PROJECTS[k] === tpl) && ['active', 'queued'].includes(p.status))) return 'Ce bâtiment est déjà en chantier.';
  if (tpl.effect && tpl.effect.office && !tpl.repeatable && state.offices.some(o => o.type === tpl.effect.office)) return 'Ce bureau existe déjà.';
  // Une exploitation de chaque type par case (une case fait 5 km de côté)
  const kind = tpl.effect && tpl.effect.facility;
  if (kind && (state.facilities.some(f => f.type === kind && f.x === c.x && f.y === c.y && !f.ruin) ||
      state.projects.some(p => p.status === 'active' && PROJECTS[p.type] && PROJECTS[p.type].effect && PROJECTS[p.type].effect.facility === kind && p.x === c.x && p.y === c.y)))
    return `Il y a déjà une ${FACILITIES[kind].name.toLowerCase()} sur cette case.`;
  if (!isFinite(travelDays(homeCell(), c))) return 'Site inaccessible à pied.';
  if (state.projects.some(p => p.status === 'active' && PROJECTS[p.type] === tpl && p.x === c.x && p.y === c.y)) return 'Un chantier du même type occupe déjà cette case.';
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
  const camp = needsCamp(p) ? maxWorkers(p) * CAMP.foodTPerWorkerWeek * minWeeks * marketPrice('food') : 0;
  return { lines, materials, labor, camp, total: materials + labor + camp, minWeeks };
}

function addTransport(good, qty, from, to, project = null, facility = null) {
  const open = state.transports.find(o => o.good === good && o.from === from && o.to === to && o.project === project && (o.facility || null) === facility);
  if (open) { open.qty += qty; open.total += qty; return; }
  state.transports.push({ id: state.nextId++, good, qty, total: qty, from, to, project, facility, blocked: null });
}

function launchProject(p) {
  const tplL = PROJECTS[p.type];
  if (!selfBuilt(p) && p.type !== 'segment' && p.ministry) {
    if (!ministryActive(p.ministry) && !(tplL && hqType(p.ministry) === p.type)) return `Le ministère ${bureauName(p.ministry)} n’existe pas encore : bâtir d’abord ${PROJECTS[hqType(p.ministry)].name.toLowerCase()}.`;
    if (ministryLimited(p.ministry) && !(tplL && tplL.hq)) {
      const n = topProjects().filter(x => x !== p && x.ministry === p.ministry && x.status === 'active' && !selfBuilt(x) && !(PROJECTS[x.type] || {}).hq).length;
      if (n >= MINISTRY_HQ.limitedProjects) return `Le ministère ${bureauName(p.ministry)} n’a pas encore son bâtiment (${PROJECTS[hqType(p.ministry)].name.toLowerCase()}) : ${fmt(MINISTRY_HQ.limitedProjects)} chantiers à la fois au plus.`;
    }
  }
  if (p.type === 'road') return launchRoad(p);
  const site = cellAt(p.x, p.y);
  const err = p.type === 'segment' ? (isLandCell(site) ? null : 'Le chantier doit être à terre.') : siteError(PROJECTS[p.type], site);
  if (err) return err;
  const plan = projectPlan(p);
  let d;
  if (p.type === 'segment') {
    // Le camp de piste reprend le dépôt du segment précédent (et ce qu'il reste dedans)
    const prev = p.index > 0 && projectById(projectById(p.parent).segments[p.index - 1]);
    d = prev && depotById(prev.depotId);
    if (!d) { d = { id: state.nextId++, name: 'Camp de la piste', x: site.x, y: site.y, stock: {}, mobile: true }; state.depots.push(d); }
  } else {
    d = state.depots.find(x => x.x === site.x && x.y === site.y && !x.mobile);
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
    road: d ? sumQty(state.inTransit, t => t.to === d.id && t.good === m) : 0,
    port: warehouses().filter(w => !d || w.id !== d.id).reduce((s, w) => s + (w.stock[m] || 0), 0),
    sea: sumQty(state.ships, s => s.good === m),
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
  for (const q in state.workforce) pfree[q] = Math.max(0, availableLabor(q) - corpsHired(q));
  state.privateBuilders = {};
  for (const p of state.projects) {
    if (p.status !== 'active' || p.type === 'road') continue;
    const d = depotById(p.depotId);
    const blockers = [];

    const pool = selfBuilt(p) ? pfree : free;
    // Arrêt en cascade : trésorerie vide, les chantiers du ministère sont suspendus
    if (!selfBuilt(p) && state.suspended.includes(p.ministry)) {
      for (const q in p.workers) p.workers[q] = 0;
      const msg = 'chantier suspendu : trésorerie vide (arrêt en cascade)';
      if (p.working || p.blockers[0] !== msg) p.history.unshift({ day: state.day, msg: 'Arrêt : ' + msg + '.' });
      p.working = false;
      p.blockers = [msg];
      p.eta = null;
      p.etaReason = 'chantier suspendu';
      continue;
    }

    const present = {};
    for (const q in p.labor) {
      const needed = p.laborDone[q] < p.labor[q].monthMen - 1e-9;
      p.workers[q] = needed ? Math.min(p.labor[q].max, Math.max(0, pool[q] || 0)) : 0;
      pool[q] = (pool[q] || 0) - p.workers[q];
      if (selfBuilt(p)) state.privateBuilders[q] = (state.privateBuilders[q] || 0) + p.workers[q];
      present[q] = p.workers[q];
      if (needed && !p.workers[q] && selfBuilt(p)) blockers.push(`aucun actif ${q} libre à embaucher`);
      else if (needed && !p.workers[q]) blockers.push(corpsSize(q) ? `les ouvriers ${q} du corps sont tous pris`
        : (state.corps[q] || 0) > corpsHired(q) ? `postes vacants au corps : aucun actif ${q} libre sur le marché du travail`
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
          blockers.push(`camp : ${GOODS[good].name.toLowerCase()} insuffisante${good === 'food' ? 's' : ''} (${fmt((d.stock[good] || 0) * 1000)} kg pour ${fmt(total * rate * 1000)} kg)${none}`);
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
    const prod = (selfBuilt(p) ? 1 : efficiency('works')) * healthFactorAt(cellAt(p.x, p.y)); // maître d'œuvre ; famine et fièvres ralentissent
    for (const q in p.labor) laborCap = Math.min(laborCap, (p.laborDone[q] + present[q] * prod / WEEKS_PER_MONTH) / p.labor[q].monthMen);
    let matCap = 1;
    const capOf = {};
    for (const m in p.materials) {
      capOf[m] = (p.consumed[m] + (d.stock[m] || 0)) / p.materials[m];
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
        d.stock[m] = Math.max(0, (d.stock[m] || 0) - use); p.consumed[m] += use;
        gflow(m, p.private ? 'private' : 'state', use);
        // Les matériaux sont achetés à leur propriétaire (producteur ou Société de distribution) : par l'État, ou par la société privée
        const cost = buyGoods(m, use, d);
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
    for (const q in present) wages += present[q] * WAGES[q] / WEEKS_PER_MONTH * used;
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
    const rate = Math.min(p.labor[q].max, corpsSize(q)) * efficiency('works') / WEEKS_PER_MONTH;
    if (rate <= 0) { p.eta = null; p.etaReason = `aucun ouvrier ${q} dans le corps`; return; }
    weeks = Math.max(weeks, left / rate);
  }
  const port = portDepot();
  const trip = Math.max(0.25, cartDays(cellOf(port), cellOf(d)));
  const atPort = d.id === port.id;
  for (const m in p.materials) {
    const missing = p.materials[m] - p.consumed[m] - (d.stock[m] || 0);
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
    const cartWeeks = atPort ? 0 : missing * GOODS[m].tons / Math.max(1e-6, cartsInService(portDepot()) * cartLoad(cellOf(port), cellOf(d)) * 7 / (2 * trip)) + trip / 7;
    weeks = Math.max(weeks, shipWeeks + (atPort ? 0 : trip / 7), cartWeeks);
  }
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
  if (tpl && tpl.effect && tpl.effect.facility) openFacility(p, tpl.effect.facility);
  if (p.type === 'expand' && p.warehouseId) {
    const w = depotById(p.warehouseId);
    if (w) { w.level = (w.level || 1) + 1; addLog(`${w.name} agrandi : niveau ${fmt(w.level)}, ${fmt(capacityOf(w))} t.`); }
  }
  if (p.type === 'expand' && p.facilityId) {
    const f = facilityById(p.facilityId);
    if (f && (f.firm || p.entType)) for (const q in f.wanted) f.wanted[q] = maxOf({ ...f, level: (f.level || 1) + 1 }, q); // la société (ou l'entreprise) embauche aux nouveaux postes
    if (f) { f.level = (f.level || 1) + 1; addLog(`${facilityName(f)} agrandie : niveau ${fmt(f.level)}, ${Object.keys(FACILITIES[f.type].max).map(q => `${fmt(maxOf(f, q))} postes ${q}`).join(', ')}.`); }
  }
  if (tpl && tpl.effect && tpl.effect.office) { state.offices.push({ type: tpl.effect.office, x: p.x, y: p.y }); computeCoverage(); }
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
  if (tpl && tpl.effect && tpl.effect.warehouse) {
    const d = depotById(p.depotId);
    d.warehouse = true;
    d.reserve = d.reserve || {};
    if (d.id !== state.port.depotId) d.name = `Entrepôt ${cellName(d)}`;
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
  // Un port moderne sur un quai sauvage qui n'est pas le débarquement : le quai devient un port
  const jettyHere = (state.extraPorts || []).find(x => x.depotId === d.id);
  if (jettyHere && state.port.built) {
    jettyHere.unloadTPerWeek = unloadTPerWeek;
    jettyHere.built = true;
    jettyHere.level = 'port';
    d.name = `Port ${cellName(d)}`;
    addLog(`${d.name} : le quai sauvage devient un port moderne (${fmt(unloadTPerWeek)} t par semaine).`);
    return;
  }
  if (jettyHere) state.extraPorts = state.extraPorts.filter(x => x !== jettyHere); // il devient le port principal
  if (state.port.built) {
    // Un port de plus : son quai, son mouillage ; il sert les chantiers et entrepôts de sa région
    d.warehouse = true;
    d.reserve = d.reserve || {};
    d.carts = d.carts || 0;
    d.name = `Port ${cellName(d)}`;
    state.extraPorts.push({ depotId: d.id, level: 'port', unloadTPerWeek, anchorage: findAnchorage(state.cells, d), lastUnloadedT: 0, built: true });
    addLog(`${d.name} ouvert : ${fmt(unloadTPerWeek)} t par semaine à quai. Les importations destinées à sa région y arrivent ; affectez-lui des charrettes au Commerce.`);
    return;
  }
  if (d.id !== state.port.depotId) {
    const old = portDepot();
    old.name = 'Plage de débarquement';
    d.warehouse = true;
    d.reserve = { ...(old.reserve || {}) };
    d.carts = (d.carts || 0) + (old.carts || 0);
    old.carts = 0;
    for (const sh of state.ships) if ((sh.portId || old.id) === old.id) sh.portId = d.id;
    state.port.depotId = d.id;
    state.port.anchorage = findAnchorage(state.cells, d);
  }
  d.name = PORT.builtName;
  // La douane suit le port
  const customs = state.offices.find(o => o.type === 'customs');
  if (customs) { customs.x = d.x; customs.y = d.y; }
  state.port.unloadTPerWeek = unloadTPerWeek;
  state.port.built = true;
  state.port.level = 'port';
}

// Premier urbanisme achevé : la case devient un bourg officiel, où les ouvriers peuvent loger
function foundTown(p) {
  const c = cellAt(p.x, p.y);
  const atLanding = c.x === state.landing.x && c.y === state.landing.y;
  const name = atLanding ? 'Bourg du débarquement' : c.hamlet ? `Bourg de ${cellName(c)} (ancien hameau)` : `Bourg de ${cellName(c)}`;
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
      addLog(`Le camp du chantier « ${p.name} » est laissé : ${fmt(settlers)} ouvriers s’installent au ${town.name.charAt(0).toLowerCase() + town.name.slice(1)}.`);
    } else {
      c.hamlet = true;
      addLog(`Le camp du chantier « ${p.name} » reste habité : hameau non officiel de ${fmt(settlers)} habitants en ${cellName(c)}.`);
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
const GDP_PARTS = { production: 'Exploitations', independents: 'Indépendants', construction: 'Construction', publicServices: 'Services publics',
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
  const services = F.hh_services || 0; // loyers, charroi des ménages, cabotage
  const rent = hh.spent ? hh.spent.rent || 0 : 0;
  const parts = {
    production: prod.reduce((t, e) => t + va(e), 0),
    independents: indep,
    construction: (state.weekWages || 0) + (F.privateBuildWages || 0),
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
// Dette publique : obligations, crédit de trésorerie, prêts étrangers, arriérés et pénalités dues
const publicDebt = () => state.debt.bonds.reduce((t, b) => t + b.principal, 0) + activeLoans().reduce((t, l) => t + l.principal + l.arrears, 0)
  + (state.arrears || 0) + (state.penaltiesDue || 0);
// Projection du budget sur cinq ans, si rien ne change : recettes propres et fonctionnement au rythme actuel,
// dotation selon le calendrier de la commission (elle baisse, puis s'arrête), investissements engagés (reste à payer des
// chantiers publics en cours, réparti jusqu'à leur ETA), échéances de la dette. Renvoie les années et la première en difficulté.
function budgetProjection(years = 5) {
  const a = weeklyAccounts();
  const own = a.own * WEEKS_PER_YEAR, opex = (a.opex + a.interest) * WEEKS_PER_YEAR;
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
function recordStats() {
  const gdp = gdpWeek();
  state.gdpParts = gdp.parts;
  state.gdpIncome = gdp.income;
  const stockT = state.depots.reduce((s, d) => s + Object.entries(d.stock).reduce((t, [g, q]) => t + q * GOODS[g].tons, 0), 0);
  const used = state.projects.filter(p => p.status === 'active').reduce((s, p) => s + Object.values(p.workers).reduce((a, n) => a + n, 0), 0);
  const a = state.lastWeek;
  state.history.push({
    day: state.day, treasury: state.treasury, net: a.net, imports: a.imports, exports: a.exports, wages: a.works, expenses: a.expenses, recurring: a.recurring,
    debt: state.debt.bonds.reduce((s, b) => s + b.principal, 0), reserve: state.debt.reserve,
    capex: (a.works || 0) + (a.imports || 0) + (a.other || 0) + (a.stateBuys || 0) + (a.capital || 0) + (a.advances || 0), borrowed: a.borrowed || 0,
    customs: a.customs, own: a.own, unemployment: unemploymentRate(), precarious: state.hh && state.hh.housing ? state.hh.housing.total : 0, food: state.hh ? state.hh.coverage : 1, income: state.hh ? state.hh.income : 0,
    goldOut: a.goldOut, goldIn: a.goldIn, entCash: Object.values(state.enterprises).reduce((s, e) => s + e.cash, 0) + state.snd.cash,
    pop: totalPopulation(), coverage: coverageShare(), stockT, workers: used,
    sea: state.ships.reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0),
    gdp: gdp.total, gdpIncome: gdp.totalIncome,
  });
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
      else { d.stock[s.good] = (d.stock[s.good] || 0) + s.qty; sndReceive(s.good, s.qty, s.unitCost || marketPrice(s.good)); }
      s.status = 'done';
      if (s.owner !== 'private') addLog(`${s.name} arrive au poste frontière avec ${cargo(s.good, s.qty)}.`);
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
    return d && (d.stock[g] || 0) + incomingTo(d, g) < 1;
  });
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
  const rank = s => (blocksASite(s.good) && s.owner !== 'private' ? 0 : GOODS[s.good].migrants || GOODS[s.good].fleet || (s.owner === 'private' && s.good === 'food') ? 1 : 2) * 1e6 + s.qty * GOODS[s.good].tons;
  const queue = state.ships.filter(s => s.status === 'anchor' && (s.portId || state.port.depotId) === P.depotId).sort((a, b) => rank(a) - rank(b));
  for (const s of queue) {
    if (cap <= 1e-9) break;
    const g = GOODS[s.good];
    const whole = g.fleet || g.migrants; // une charrette ou une personne débarque entière
    const stored = !whole && s.owner !== 'private';
    const limit = stored ? Math.min(cap, room) : cap;
    const n = Math.min(s.qty, whole ? Math.floor(limit / g.tons) : limit / g.tons);
    if (n <= 0) { if (stored && room <= 1e-9) P.full = true; continue; }
    s.qty -= n;
    cap -= n * g.tons;
    if (stored) room -= n * g.tons;
    // Droit de quai, payé par le propriétaire de la cargaison (l'État se le paie à lui-même)
    flow('quay', n * g.tons * TRADE_TAX.quayPerTon);
    if (s.owner === 'state') flow('quayState', n * g.tons * TRADE_TAX.quayPerTon);
    if (s.owner === 'snd') state.snd.cash -= n * g.tons * TRADE_TAX.quayPerTon; // la Société paie son droit de quai
    if (s.owner === 'private') state.traders.cash -= n * g.tons * TRADE_TAX.quayPerTon; // les commerçants paient le leur
    if (s.owner === 'snt') state.snt.cash -= n * g.tons * TRADE_TAX.quayPerTon; // la société de transport aussi (ses charrettes)
    if (s.owner === 'private') state.market.stock[s.good] = (state.market.stock[s.good] || 0) + n;
    else if (g.fleet) { const w = depotById(s.forDepot) || port; w.carts = (w.carts || 0) + n; } // les charrettes rejoignent leur entrepôt
    else if (g.migrants) arrive(g.migrants, n, cellOf(port)); // les passagers rejoignent leur groupe au port
    else { port.stock[s.good] = (port.stock[s.good] || 0) + n; sndReceive(s.good, n, s.unitCost || marketPrice(s.good)); }
    if (s.qty <= 1e-6) {
      s.status = 'done';
      if (s.owner !== 'private') addLog(`Le navire ${s.name} a fini de décharger.`);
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
      state.snd.cash -= cost;                  // la Société paie le caboteur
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
    if (!o.facility && state.snt) { const fee = sent * landCost(o.good, from, depotById(o.to)); state.snd.cash -= fee; sntBill(fee); }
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
  openScheduledAdmin: 'Ouverture des bureaux', updateLabor: 'Marché du travail', advanceShips: 'Navires en mer',
  immigrate: 'Immigration (épargne apportée ou emportée)', progressMissions: 'Missions (frais à l’étranger)', foreignVisits: 'Missions étrangères',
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
  if (state.pendingForeign === undefined) state.pendingForeign = 0;
  if (!state.ext) state.ext = { in: {}, out: {} };
  for (const x of state.firms || []) if (x.closed) { const f = facilityById(x.facilityId); if (f && !f.ruin) f.ruin = { since: state.day, firmName: x.name }; }
  // Phase 2 : gisements déjà reconnus, taille des gisements, sièges des ministères hérités d'une partie antérieure
  for (const c of state.cells) {
    if (c.surveyed && c.deposit && !c.found) { c.found = c.deposit; c.studied = true; }
    if (c.deposit && !c.depositSize) c.depositSize = depositSizeOf(state.seed, c);
    if (c.found && !c.foundSize) c.foundSize = c.depositSize;
  }
  for (const s of state.surveys) if (!s.kind) s.kind = 'study';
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
    traders: (state.traders || {}).cash || 0,
    households: (state.hoard || 0) + state.debt.reserve + (P.wages || 0) + (P.profits || 0) + (P.indep || 0),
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

// ================= Vitesse et horloge =================
let speed = 0, acc = 0, lastFrame = performance.now();

function setSpeed(s) {
  speed = s;
  acc = 0;
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === s));
}

function frame(now) {
  requestAnimationFrame(frame); // l'image suivante est demandée d'abord : une erreur ne peut plus arrêter l'horloge
  const dt = Math.min(now - lastFrame, 250);
  lastFrame = now;
  if (speed <= 0) return;
  acc += dt;
  const interval = 1000 / (speed * BASE_DAYS_PER_SECOND); // ms par jour de jeu
  try {
    while (acc >= interval) { acc -= interval; advanceDay(); }
  } catch (e) {
    acc = 0;
    setSpeed(0);
    console.error(e);
    toast('Erreur pendant la simulation : partie en pause. Rechargez la page (Ctrl+F5) ; si cela revient, exportez la partie.');
  }
}

// ================= Rendu =================
const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');
const view = { cell: 30, zoom: 1, ox: 0, oy: 0, dpr: 1 };
const ZOOM = { min: 1, max: 6, step: 1.25 };

// Le décalage reste dans les bords : la carte ne sort jamais du cadre
function clampView() {
  const W = view.cell * S;
  view.ox = clamp(view.ox, W - W * view.zoom, 0);
  view.oy = clamp(view.oy, W - W * view.zoom, 0);
}

// Zoom autour d'un point de l'écran (le point sous le curseur ne bouge pas)
function zoomAt(mx, my, factor) {
  const z = clamp(view.zoom * factor, ZOOM.min, ZOOM.max);
  view.ox = mx - (mx - view.ox) * z / view.zoom;
  view.oy = my - (my - view.oy) * z / view.zoom;
  view.zoom = z;
  clampView();
  canvas.classList.toggle('zoomed', z > 1);
  renderMap();
}
const layersOn = { relief: true, coverage: false, population: true, flows: true, sites: true };
let hover = null, selected = null;
// Choix sur la carte : { kind: 'site' | 'roadEnd', projectId }
let pick = null;

function resizeCanvas() {
  const box = canvas.parentElement;
  const size = Math.max(200, Math.min(box.clientWidth, box.clientHeight) - 8);
  const dpr = window.devicePixelRatio || 1;
  const before = view.cell;
  view.dpr = dpr;
  view.cell = Math.floor(size / S);
  // Garder le même endroit en vue si la taille change
  view.ox *= view.cell / before;
  view.oy *= view.cell / before;
  const px = view.cell * S;
  canvas.style.width = px + 'px';
  canvas.style.height = px + 'px';
  canvas.width = px * dpr;
  canvas.height = px * dpr;
  clampView();
  renderMap();
}

const rgb = (c, k = 1) => `rgb(${clamp(c[0] * k, 0, 255) | 0},${clamp(c[1] * k, 0, 255) | 0},${clamp(c[2] * k, 0, 255) | 0})`;

// Ombrage simple : lumière venant du nord-ouest
function hillshade(c) {
  const alt = (dx, dy) => { const n = cellAt(c.x + dx, c.y + dy); return isLandCell(n) ? n.alt : c.alt; };
  const slope = (alt(1, 0) - alt(-1, 0)) + (alt(0, 1) - alt(0, -1));
  return clamp(1 + slope * 0.00025, 0.85, 1.15);
}

function render() {
  renderHud();
  renderMap();
  renderPanel();
  renderDrawer();
  renderHoverInfo();
  renderCellView();
}

// ---------- Vue d'une case (double-clic) : tout ce qu'elle contient, en grand ----------
// Les éléments de la case, chacun avec son icône, sa couleur, une ligne d'état et l'action qui ouvre sa fiche
function cellElements(c) {
  const els = [];
  const atC = o => o.x === c.x && o.y === c.y;
  for (const P of allPorts()) {
    const d = depotById(P.depotId);
    if (atC(d)) els.push({ icon: '⚓', color: '#2a2620', name: P === state.port ? (P.built ? 'Port' : 'Débarquement (plage)') : d.name,
      info: `quai ${fmt(P.unloadTPerWeek)} t / sem. · ${fmt(state.ships.filter(sh => sh.status === 'anchor' && (sh.portId || state.port.depotId) === P.depotId).length)} navire(s) au mouillage`, action: 'open-bureau', attrs: 'data-id="commerce"' });
  }
  const d = depotAt(c);
  if (d && d.warehouse) els.push({ icon: '▣', color: '#6b5a3a', name: isPortDepot(d) ? 'Entrepôt du port' : d.name,
    info: `${fmt(stockTons(d))} / ${fmt(capacityOf(d))} t · ${fmt(d.carts || 0)} charrettes`, fill: stockTons(d) / capacityOf(d), action: 'open-bureau', attrs: 'data-id="commerce"' });
  else if (d && Object.values(d.stock).some(q => q >= 0.5)) els.push({ icon: '▤', color: '#8a7a5a', name: d.name, info: Object.entries(d.stock).filter(([g, q]) => q >= 0.5 && !GOODS[g].well).map(([g, q]) => cargo(g, q)).slice(0, 3).join(', ') });
  for (const o of state.offices.filter(atC)) {
    const t = OFFICE_TYPES[o.type];
    els.push({ icon: t.short, color: '#3b4a6b', name: t.name, info: `${bureauName(t.ministry)} · ${fmt(t.opexMonth)} par mois`, action: 'open-bureau', attrs: `data-id="${t.ministry}"` });
  }
  for (const f of facilitiesAt(c)) {
    const def = FACILITIES[f.type];
    if (f.ruin) {
      els.push({ icon: '×', color: '#7a7a7a', name: `Friche (${def.name.toLowerCase()})`, info: `${f.ruin.firmName}, en faillite depuis le ${shortDate(f.ruin.since)} · reprise ${fmt(takeoverPrice(f))} ou démolition (Économie)`, warn: true,
        action: 'open-bureau', attrs: 'data-id="economy"' });
      continue;
    }
    const owner = f.firm ? (firmById(f.firm) || {}).name : ENTERPRISES[f.type].name;
    els.push({ icon: def.short, color: def.color, name: `${def.name}${(f.level || 1) > 1 ? ` (niveau ${fmt(f.level)})` : ''}`,
      info: `${owner} · ${cargo(def.output, f.lastOutput * WEEKS_PER_MONTH)} / mois · ${salesBrief(def.output)}${f.blockers.length ? ' · ' + f.blockers[0] : ''}`, warn: f.blockers.length > 0,
      action: f.firm ? 'open-bureau' : 'open-enterprise', attrs: f.firm ? 'data-id="economy"' : `data-type="${f.type}"` });
  }
  for (const p of state.projects.filter(p => atC(p) && p.status === 'active' && p.type !== 'road')) {
    els.push({ icon: '⚒', color: '#b07a1a', name: p.name, info: `${fmt(p.progress * 100)} % · ${p.working ? 'en cours' : 'arrêté' + (p.blockers[0] ? ' : ' + p.blockers[0] : '')}`, fill: p.progress, warn: !p.working, action: 'open-project', attrs: `data-id="${p.type === 'segment' ? p.parent : p.id}"` });
  }
  for (const p of state.projects.filter(p => atC(p) && p.camp && p.camp.status !== 'dismantled')) {
    els.push({ icon: '⛺', color: '#7a5a3a', name: p.camp.status === 'hamlet' ? 'Camp laissé (hameau)' : 'Camp d’ouvriers', info: p.camp.status === 'active' ? `${fmt(p.camp.occupants)} occupants` : p.camp.status === 'pending' ? 'sort à décider' : `${fmt(maxWorkers(p))} places` });
  }
  const town = townAt(c);
  if (town) els.push({ icon: '⌗', color: '#5a4a3a', name: town.name, info: `${fmt(placesAt(c))} places bâties sur ${fmt(town.housing)} lots · ${fmt(c.pop)} habitants` });
  else if (c.pop > 0) els.push({ icon: '⌂', color: '#5a4a3a', name: c.hamlet ? 'Hameau non officiel' : 'Habitations', info: `${fmt(c.pop)} habitants` });
  const stage = state.stages.find(atC);
  if (stage) els.push({ icon: '◈', color: '#6b5a3a', name: `Étape n° ${fmt(stage.n)} de la piste`, info: 'site possible d’un futur bourg' });
  if (c.found) els.push({ icon: '◆', color: '#4a4a4a', name: `Gisement de ${DEPOSITS[c.found].toLowerCase()}`, info: `${DEPOSIT_SIZES[c.foundSize || 'medium'].name}, confirmé par étude détaillée` });
  else if (c.hints && Object.keys(c.hints).length) els.push({ icon: '?', color: '#6a6a6a', name: 'Indices de gisement', info: hintsText(c) });
  return els;
}

function renderCellView() {
  const el = document.getElementById('cellview');
  if (!el) return;
  if (!ui.cellView) { el.hidden = true; return; }
  const c = cellAt(ui.cellView.x, ui.cellView.y);
  const els = cellElements(c);
  const W = 360;
  const base = rgb(TERRAINS[c.bank].color, 1.08);
  let svg = `<svg viewBox="0 0 ${W} ${W}" role="img" aria-label="Vue de la case ${cellName(c)}"><rect width="${W}" height="${W}" fill="${base}"/>`;
  // Décor : forêt, palmiers, fleuve, piste, rues du bourg
  const r = makeRng(c.x * 977 + c.y * 131 + 7);
  if (c.forest) for (let i = 0; i < 26; i++) svg += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * W).toFixed(0)}" r="${(8 + r() * 8).toFixed(0)}" fill="rgba(52,86,44,0.55)"/>`;
  if (c.palm) for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * W; svg += `<path d="M${x} ${y} l-10 -6 M${x} ${y} l10 -6 M${x} ${y} l-6 -11 M${x} ${y} l6 -11 M${x} ${y} l0 12" stroke="rgba(70,110,40,0.8)" stroke-width="2" fill="none"/>`; }
  if (c.terrain === 'river') svg += `<path d="M0 ${W * 0.45} C ${W * 0.3} ${W * 0.3}, ${W * 0.6} ${W * 0.7}, ${W} ${W * 0.55}" stroke="#3d7bab" stroke-width="34" fill="none" opacity="0.85"/>`;
  if (c.road) svg += `<path d="M${W * 0.5} 0 L${W * 0.5} ${W}" stroke="#a08458" stroke-width="10" stroke-dasharray="2 0" opacity="0.9"/>`;
  if (townAt(c)) for (const f of [0.33, 0.66]) svg += `<path d="M${W * f} 8 V${W - 8} M8 ${W * f} H${W - 8}" stroke="#5a4a3a" stroke-width="3" opacity="0.6"/>`;
  // Les éléments, posés sur une grille
  const n = els.length, cols = n <= 4 ? 2 : 3, cell = W / cols;
  els.forEach((e, i) => {
    const cx = (i % cols + 0.5) * cell, cy = (Math.floor(i / cols) + 0.5) * (W / Math.max(cols, Math.ceil(n / cols)));
    svg += `<g ${e.action ? `data-action="${e.action}" ${e.attrs} style="cursor:pointer"` : ''}><circle cx="${cx}" cy="${cy - 8}" r="24" fill="${e.color}" stroke="${e.warn ? '#b23b2a' : '#f3ede0'}" stroke-width="3"/>`
      + `<text x="${cx}" y="${cy - 1}" text-anchor="middle" font-size="22" fill="#f3ede0">${e.icon}</text>`
      + (e.fill !== undefined ? `<rect x="${cx - 26}" y="${cy + 20}" width="52" height="5" fill="rgba(0,0,0,0.35)"/><rect x="${cx - 26}" y="${cy + 20}" width="${(52 * clamp(e.fill, 0, 1)).toFixed(0)}" height="5" fill="#ffb000"/>` : '')
      + `<text x="${cx}" y="${cy + 38}" text-anchor="middle" font-size="11" fill="#2a2620" font-weight="600">${e.name.length > (cols === 2 ? 26 : 17) ? e.name.slice(0, cols === 2 ? 25 : 16) + '…' : e.name}</text></g>`;
  });
  if (!n) svg += `<text x="${W / 2}" y="${W / 2}" text-anchor="middle" font-size="14" fill="#2a2620">Rien de bâti sur cette case</text>`;
  svg += '</svg>';
  const list = els.map(e => `<li>${e.action ? `<a href="#" data-action="${e.action}" ${e.attrs}><b>${e.name}</b></a>` : `<b>${e.name}</b>`}<br><small class="${e.warn ? 'warn' : ''}">${e.info || ''}</small></li>`).join('');
  el.innerHTML = `<div class="cv-head"><b>Case ${cellName(c)}</b> <small>${TERRAINS[c.terrain].name}${c.forest ? ', boisée' : ''}${c.palm ? ', palmiers' : ''} · ${fmt(c.alt)} m · couverture ${fmt(c.coverage * 100)} %</small>${button('close-cell', '✕', 'class="close" title="Fermer (Échap)"')}</div>`
    + `<div class="cv-body">${svg}<ul class="list">${list || '<li><small>Aucun élément.</small></li>'}</ul></div>`;
  el.hidden = false;
}

function renderMap() {
  if (!state) return;
  const k = view.cell, W = k * S, z = view.zoom, dpr = view.dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, W);
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * view.ox, dpr * view.oy);

  // Terrain
  for (const c of state.cells) {
    let color;
    if (c.terrain === 'sea') {
      const shallow = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isLandCell(cellAt(c.x + dx, c.y + dy)));
      color = shallow ? [72, 124, 152] : TERRAINS.sea.color;
      ctx.fillStyle = rgb(color);
    } else {
      color = TERRAINS[c.bank].color;
      ctx.fillStyle = rgb(color, layersOn.relief ? hillshade(c) : 1);
    }
    ctx.fillRect(c.x * k, c.y * k, k, k);
  }

  // Forêts
  ctx.fillStyle = 'rgba(52, 86, 44, 0.85)';
  for (const c of state.cells) {
    if (!c.forest) continue;
    for (const [fx, fy] of [[0.3, 0.35], [0.68, 0.3], [0.5, 0.7], [0.22, 0.75], [0.8, 0.68]]) {
      ctx.beginPath();
      ctx.arc((c.x + fx) * k, (c.y + fy) * k, k * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Palmeraies naturelles : petites palmes
  ctx.strokeStyle = 'rgba(70, 110, 40, 0.9)';
  ctx.lineWidth = Math.max(1, k * 0.05);
  for (const c of state.cells) {
    if (!c.palm) continue;
    for (const [fx, fy] of [[0.3, 0.4], [0.7, 0.35], [0.5, 0.75]]) {
      const px = (c.x + fx) * k, py = (c.y + fy) * k, r = k * 0.12;
      ctx.beginPath();
      for (const a of [-2.4, -1.6, -0.8, 0]) { ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.7); }
      ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(-0.8) * r, py + Math.sin(-0.8) * r * 0.7);
      ctx.stroke();
    }
  }

  // Fleuve
  const path = state.riverPath;
  ctx.strokeStyle = '#3d7bab';
  ctx.lineWidth = Math.max(2, k * 0.2);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo((path[0][0] + 0.5) * k, 0);
  for (const [x, y] of path) ctx.lineTo((x + 0.5) * k, (y + 0.5) * k);
  const [mx, my] = path[path.length - 1];
  ctx.lineTo((mx + 0.5) * k, (my + 1) * k);
  ctx.stroke();

  // Pistes : faites (trait plein), en travaux jusqu'au front, prévues (tirets)
  const line = (path, from, to, color, dash) => {
    if (to - from < 1) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, k * 0.16);
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = from; i <= to; i++) ctx[i === from ? 'moveTo' : 'lineTo']((path[i][0] + 0.5) * k, (path[i][1] + 0.5) * k);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  for (const p of state.projects) {
    if (p.type === 'segment') {
      const last = p.path.length - 1;
      const front = p.status === 'done' ? last : p.status === 'active' ? Math.floor(p.progress * last + 1e-9) : 0;
      line(p.path, 0, front, '#6b4423', []);
      line(p.path, front, last, 'rgba(107, 68, 35, 0.7)', [k * 0.2, k * 0.15]);
    } else if (p.type === 'road' && p.status === 'draft' && (ui.project === p.id || (pick && pick.projectId === p.id))) {
      line(p.route, 0, p.route.length - 1, '#d9a400', [k * 0.25, k * 0.15]);
    }
  }
  // Étapes : sites possibles de futurs bourgs
  for (const s of state.stages) {
    ctx.fillStyle = '#f3ede0';
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc((s.x + 0.5) * k, (s.y + 0.5) * k, k * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b4423';
    ctx.font = `bold ${Math.max(8, k * 0.24) | 0}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.n, (s.x + 0.5) * k, (s.y + 0.52) * k);
  }

  // Quadrillage
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < S; i++) {
    ctx.moveTo(i * k + 0.5, 0); ctx.lineTo(i * k + 0.5, W);
    ctx.moveTo(0, i * k + 0.5); ctx.lineTo(W, i * k + 0.5);
  }
  ctx.stroke();

  // Frontière nord
  const north = state.cells.filter(c => c.y === 0 && isLandCell(c));
  if (north.length) {
    ctx.strokeStyle = '#8b2c2c';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(north[0].x * k, 2);
    ctx.lineTo((north[north.length - 1].x + 1) * k, 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Calque couverture
  if (layersOn.coverage) {
    for (const c of state.cells) {
      if (c.coverage <= 0) continue;
      ctx.fillStyle = `rgba(36, 84, 168, ${0.12 + 0.4 * c.coverage})`;
      ctx.fillRect(c.x * k, c.y * k, k, k);
    }
    ctx.strokeStyle = '#1d3f80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const admin = c => c && c.coverage > 0.5;
    for (const c of state.cells) {
      if (!admin(c)) continue;
      const x0 = c.x * k, y0 = c.y * k;
      if (!admin(cellAt(c.x, c.y - 1))) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + k, y0); }
      if (!admin(cellAt(c.x, c.y + 1))) { ctx.moveTo(x0, y0 + k); ctx.lineTo(x0 + k, y0 + k); }
      if (!admin(cellAt(c.x - 1, c.y))) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + k); }
      if (!admin(cellAt(c.x + 1, c.y))) { ctx.moveTo(x0 + k, y0); ctx.lineTo(x0 + k, y0 + k); }
    }
    ctx.stroke();
  }

  // Calque population
  if (layersOn.population) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of state.cells) {
      if (c.pop <= 0) continue;
      const r = k * (0.15 + Math.sqrt(c.pop) * 0.018);
      ctx.fillStyle = 'rgba(140, 36, 36, 0.8)';
      ctx.beginPath();
      ctx.arc((c.x + 0.5) * k, (c.y + 0.5) * k, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.max(9, k * 0.3) | 0}px sans-serif`;
      ctx.fillText(fmt(c.pop), (c.x + 0.5) * k, (c.y + 0.5) * k);
    }
  }

  // Dépôts hors du port : une caisse
  for (const d of state.depots) {
    if (d.id === state.port.depotId || state.facilities.some(f => f.depotId === d.id)) continue;
    const x = d.x * k + k * 0.2, y = d.y * k + k * 0.45;
    ctx.fillStyle = '#9a6a35';
    ctx.strokeStyle = '#2a2620';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, k * 0.6, k * 0.4);
    ctx.strokeRect(x, y, k * 0.6, k * 0.4);
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + k * 0.6, y + k * 0.4);
    ctx.moveTo(x + k * 0.6, y); ctx.lineTo(x, y + k * 0.4);
    ctx.stroke();
  }

  // Calque flux : ordres de transport en cours, chargements sur la route, navires
  if (layersOn.flows) {
    const active = new Map();
    for (const o of state.transports) active.set(o.from + '>' + o.to, [o.from, o.to]);
    for (const t of state.inTransit) active.set(state.port.depotId + '>' + t.to, [state.port.depotId, t.to]);
    ctx.lineWidth = Math.max(2, k * 0.1);
    ctx.setLineDash([k * 0.25, k * 0.15]);
    for (const [a, b] of active.values()) {
      const A = depotById(a), B = depotById(b);
      ctx.strokeStyle = (A.blockedWeeks || B.blockedWeeks) ? '#b02a1a' : '#7a3e12'; // saturé : rouge
      ctx.beginPath();
      ctx.moveTo((A.x + 0.5) * k, (A.y + 0.5) * k);
      ctx.lineTo((B.x + 0.5) * k, (B.y + 0.5) * k);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Chargements sur la route : un point qui avance du départ vers l'arrivée
    ctx.fillStyle = '#7a3e12';
    for (const t of state.inTransit) {
      const A = portDepot(), B = depotById(t.to);
      const days = Math.max(1, travelDays(cellOf(A), cellOf(B)));
      const p = clamp(1 - (t.arriveDay - state.day) / Math.ceil(days), 0, 1);
      ctx.beginPath();
      ctx.arc((A.x + 0.5 + (B.x - A.x) * p) * k, (A.y + 0.5 + (B.y - A.y) * p) * k, k * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Navires : visibles en approche (4 derniers jours) puis au mouillage
    const count = {};
    for (const s of state.ships) {
      const left = s.arriveDay - state.day;
      if (s.land || (s.status === 'sea' && left > 4)) continue;
      const P = portOf(s.portId || state.port.depotId);
      const anc = P.anchorage;
      const n = count[P.depotId] = (count[P.depotId] || 0) + 1;
      const p = s.status === 'anchor' ? 1 : clamp(1 - left / 4, 0, 1);
      const off = ((n - 1) % 3 - 1) * 0.3;
      drawShip((anc.x + 0.5 + off) * k, (anc.y + 0.5 + (S + 1 - anc.y) * (1 - p)) * k, k);
    }
  }

  // Calque chantiers : cadre, barre d'avancement, camp ou hameau
  if (layersOn.sites) {
    for (const p of state.projects) {
      if (p.type === 'road' || p.status === 'queued') continue;
      if (p.status === 'draft' && !(pick && pick.projectId === p.id) && ui.project !== p.id) continue;
      const x = p.x * k, y = p.y * k;
      if (p.status !== 'done') {
        ctx.strokeStyle = p.status === 'draft' ? '#d9a400' : p.working ? '#c46a00' : '#a3302b';
        ctx.lineWidth = 2.5;
        ctx.setLineDash(p.status === 'draft' ? [4, 3] : []);
        ctx.strokeRect(x + 3, y + 3, k - 6, k - 6);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(x + 3, y + k - 8, k - 6, 5);
        ctx.fillStyle = '#ffb000';
        ctx.fillRect(x + 3, y + k - 8, (k - 6) * p.progress, 5);
      }
      if (p.camp && p.camp.status !== 'dismantled') drawCamp(x, y, k, p.camp.status === 'hamlet');
    }
  }
  for (const PP of allPorts().filter(x => x.built)) {
    const P = depotById(PP.depotId);
    ctx.fillStyle = '#2a2620';
    ctx.beginPath();
    ctx.arc((P.x + 0.22) * k, (P.y + 0.22) * k, k * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3ede0';
    ctx.font = `${Math.max(9, k * 0.26) | 0}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚓', (P.x + 0.22) * k, (P.y + 0.24) * k);
  }


  // Bourgs officiels : un plan de rues dans la case, et leur nom
  for (const t of state.towns) {
    const x = t.x * k, y = t.y * k;
    ctx.fillStyle = 'rgba(243, 237, 224, 0.55)';
    ctx.fillRect(x + 2, y + 2, k - 4, k - 4);
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const f of [0.33, 0.66]) {
      ctx.moveTo(x + k * f, y + 3); ctx.lineTo(x + k * f, y + k - 3);
      ctx.moveTo(x + 3, y + k * f); ctx.lineTo(x + k - 3, y + k * f);
    }
    ctx.stroke();
    ctx.strokeStyle = '#2a2620';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 2, y + 2, k - 4, k - 4);
  }

  // Gisements confirmés : petit losange dans le coin bas gauche ; indices moyens ou forts : un point pâle
  for (const c of state.cells) {
    const hint = !c.found && c.hints && Object.entries(c.hints).filter(([, l]) => l !== 'weak').sort((a, b) => hintRank[b[1]] - hintRank[a[1]])[0];
    if (hint) {
      ctx.fillStyle = { limestone: '#e8e4d8', clay: '#b5651d', iron: '#7a2e1f', coal: '#222', sulfur: '#d8c21a' }[hint[0]];
      ctx.globalAlpha = hint[1] === 'strong' ? 0.9 : 0.5;
      ctx.beginPath(); ctx.arc((c.x + 0.2) * k, (c.y + 0.8) * k, k * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (!c.found) continue;
    const x = (c.x + 0.2) * k, y = (c.y + 0.8) * k, s = k * 0.12;
    ctx.fillStyle = { limestone: '#e8e4d8', clay: '#b5651d', iron: '#7a2e1f', coal: '#222', sulfur: '#d8c21a' }[c.found];
    ctx.strokeStyle = '#2a2620';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Prospections en cours : un point d'interrogation
  ctx.font = `bold ${Math.max(9, k * 0.3) | 0}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const s of state.surveys) {
    ctx.fillStyle = '#f3ede0';
    ctx.fillText('?', (s.x + 0.25) * k, (s.y + 0.75) * k);
  }
  // Exploitations : rond de couleur avec leur initiale
  const facilitySpot = { logging: [0.32, 0.5], quarry: [0.68, 0.5], sawpit: [0.5, 0.36], farm: [0.5, 0.66], toolworks: [0.74, 0.74], palm: [0.26, 0.74], fishery: [0.74, 0.26],
    charcoal: [0.26, 0.26], ironMine: [0.5, 0.5], soapworks: [0.14, 0.5], bloomery: [0.32, 0.86], clayPit: [0.68, 0.14], brickworks: [0.86, 0.5] }; // plusieurs sur une case
  for (const f of state.facilities) {
    const def = FACILITIES[f.type];
    const [ox, oy] = facilitySpot[f.type] || [0.5, 0.5];
    const x = (f.x + ox) * k, y = (f.y + oy) * k;
    ctx.fillStyle = def.color;
    ctx.strokeStyle = '#f3ede0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, k * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f3ede0';
    ctx.font = `bold ${Math.max(9, k * 0.3) | 0}px sans-serif`;
    ctx.fillText(def.short, x, y + 1);
  }

  // Entrepôts construits (hors port) : un carré « E »
  for (const w of warehouses()) {
    if (w.id === state.port.depotId) continue;
    const x = (w.x + 0.06) * k, y = (w.y + 0.06) * k, s = k * 0.3;
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = '#f3ede0';
    ctx.font = `bold ${Math.max(8, k * 0.22) | 0}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', x + s / 2, y + s / 2 + 1);
  }

  // Bureaux
  for (const o of state.offices) {
    const x = (o.x + 1) * k - k * 0.36, y = o.y * k + 2;
    ctx.fillStyle = '#2a2620';
    ctx.fillRect(x, y, k * 0.34, k * 0.34);
    ctx.fillStyle = '#f3ede0';
    ctx.font = `bold ${Math.max(8, k * 0.24) | 0}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(OFFICE_TYPES[o.type].short, x + k * 0.17, y + k * 0.18);
  }

  // Débarquement
  const L = state.landing;
  ctx.strokeStyle = '#2a2620';
  ctx.lineWidth = 2;
  ctx.strokeRect(L.x * k + 2, L.y * k + 2, k - 4, k - 4);

  // Survol et sélection
  if (selected) { ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5; ctx.strokeRect(selected.x * k + 1, selected.y * k + 1, k - 2, k - 2); }
  if (hover) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(hover.x * k + 1, hover.y * k + 1, k - 2, k - 2); }

  // Échelle et nord, fixes à l'écran ; la barre d'échelle suit le zoom
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const km = z >= 3 ? 2 : z >= 1.5 ? 5 : 10;
  const len = km / MAP.cellKm * k * z;
  ctx.fillStyle = ctx.strokeStyle = '#f3ede0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(k * 0.5, W - k * 0.5); ctx.lineTo(k * 0.5 + len, W - k * 0.5);
  ctx.moveTo(k * 0.5, W - k * 0.65); ctx.lineTo(k * 0.5, W - k * 0.35);
  ctx.moveTo(k * 0.5 + len, W - k * 0.65); ctx.lineTo(k * 0.5 + len, W - k * 0.35);
  ctx.stroke();
  ctx.font = `${Math.max(9, k * 0.32) | 0}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`${km} km`, k * 0.5 + len / 2, W - k * 0.6);
  ctx.textBaseline = 'middle';
  ctx.fillText('N ↑', W - k * 0.8, W - k * 0.5);
}

// Tente (camp) ou maison (hameau) dans le coin de la case
function drawCamp(x, y, k, hamlet) {
  const cx = x + k * 0.78, cy = y + k * 0.3, s = k * 0.18;
  ctx.fillStyle = hamlet ? '#7a4b2a' : '#e8dcc0';
  ctx.strokeStyle = '#2a2620';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (hamlet) {
    ctx.moveTo(cx - s, cy + s); ctx.lineTo(cx - s, cy); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s, cy); ctx.lineTo(cx + s, cy + s);
  } else {
    ctx.moveTo(cx - s, cy + s); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s, cy + s);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawShip(x, y, k) {
  ctx.fillStyle = '#3b2a1a';
  ctx.beginPath();
  ctx.moveTo(x - k * 0.32, y);
  ctx.lineTo(x + k * 0.32, y);
  ctx.lineTo(x + k * 0.2, y + k * 0.14);
  ctx.lineTo(x - k * 0.2, y + k * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f3ede0';
  ctx.beginPath();
  ctx.moveTo(x - k * 0.02, y - k * 0.04);
  ctx.lineTo(x - k * 0.02, y - k * 0.42);
  ctx.lineTo(x - k * 0.26, y - k * 0.04);
  ctx.closePath();
  ctx.moveTo(x + k * 0.04, y - k * 0.04);
  ctx.lineTo(x + k * 0.04, y - k * 0.36);
  ctx.lineTo(x + k * 0.22, y - k * 0.04);
  ctx.closePath();
  ctx.fill();
}

function renderHud() {
  const d = gameDate();
  document.getElementById('date').textContent =
    d.toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  document.getElementById('week').textContent = 'semaine ' + fmt(state.week);
  document.getElementById('treasury').textContent = fmt(state.treasury);
  const cur = currentBalance(), need = financingNeed();
  const bal = document.getElementById('balance');
  if (bal) { bal.textContent = fmtSigned(cur); bal.className = cur < 0 ? 'neg' : 'pos'; }
  const nd = document.getElementById('need');
  if (nd) { nd.textContent = fmtSigned(need); nd.className = need < 0 ? 'neg' : 'pos'; }
  const au = document.getElementById('autonomy');
  if (au) { const m = autonomyMonths(); au.textContent = autonomyText(m); au.className = m < 6 ? 'neg' : m < 12 ? '' : 'pos'; }
  document.getElementById('population').textContent = fmt(totalPopulation());
  const gdpEl = document.getElementById('gdp');
  if (gdpEl) {
    const y = gdpYear(), pop = totalPopulation();
    gdpEl.textContent = fmt(y);
    gdpEl.parentElement.title = `Produit intérieur brut des 12 derniers mois (somme des valeurs ajoutées ; annualisé la première année) : ${fmt(pop ? y / pop : 0)} par habitant ; ${fmt(gdpMonth())} le dernier mois. Détail aux Finances et à l’Institut des statistiques.`;
  }
  document.getElementById('coverage').textContent = fmt(coverageShare() * 100) + ' %';
  const n = visibleDossiers().length;
  const btn = document.getElementById('dossiersBtn');
  btn.hidden = !n;
  btn.textContent = `${fmt(n)} dossier${n > 1 ? 's' : ''} en attente`;
}

function formatTravel(days) {
  if (!isFinite(days)) return 'inaccessible à pied';
  if (days < 1) { const h = Math.round(days * 24); return h ? h + ' h' : 'sur place'; }
  return fmt(days) + ' j';
}

function row(label, value) { return `<tr><th>${label}</th><td>${value}</td></tr>`; }

// Ligne d'information sur la case survolée, au-dessus de la carte
function renderHoverInfo() {
  const el = document.getElementById('hoverinfo');
  if (pick) {
    const c = hover && isLandCell(hover) ? hover : null;
    if (pick.kind === 'roadEnd') {
      const info = c ? ` · ${cellName(c)} : ${formatTravel(travelDays(cellOf(portDepot()), c))} de marche depuis le port${c.y === 0 ? ' (frontière nord)' : ''}` : '';
      el.innerHTML = `<b>Destination de la piste</b> : cliquez une case · Échap pour annuler${info}`;
    } else {
      const p = projectById(pick.projectId);
      const err = hover ? siteError(PROJECTS[p.type], hover) : null;
      const info = hover ? ` · ${cellName(hover)} : ${err || 'possible, ' + formatTravel(homeDays(hover)) + ' des logements' + (homeDays(hover) > CAMP.commuteMaxDays ? ', camp nécessaire' : '')}` : '';
      el.innerHTML = `<b>Emplacement du ${p.name.toLowerCase()}</b> : cliquez une case · Échap pour annuler${info}`;
    }
    return;
  }
  const c = hover;
  if (!c) { el.textContent = 'Survolez une case pour la décrire ; cliquez pour l’ouvrir, double-cliquez pour la voir en grand.'; return; }
  let t = `${cellName(c)} · ${TERRAINS[c.terrain].name}${c.forest ? ', boisé' : ''}${c.palm ? ', palmiers' : ''}`;
  if (isLandCell(c)) t += ` · ${fmt(c.alt)} m · ${formatTravel(travelDays(cellOf(portDepot()), c))} du port`;
  if (c.pop) t += ` · ${fmt(c.pop)} hab.${c.hamlet ? ' (hameau)' : ''}`;
  const town = townAt(c);
  if (town) t += ` · ${town.name}`;
  const d = depotAt(c);
  if (d) t += ` · ${d.name}`;
  const p = projectAt(c);
  if (p) t += ` · ${p.name} ${fmt(p.progress * 100)} %`;
  if (c.found) t += ` · gisement de ${DEPOSITS[c.found].toLowerCase()}`;
  else if (c.hints && Object.keys(c.hints).length) t += ` · indices : ${hintsText(c)}`;
  el.textContent = t;
}

// ---------- Petits gabarits HTML ----------
const note = t => `<p class="note">${t}</p>`;
const bar = (v, label = '') => `<div class="bar"><span style="width:${clamp(v * 100, 0, 100)}%"></span><b>${label || fmt(v * 100) + ' %'}</b></div>`;
const button = (action, label, attrs = '') => `<button data-action="${action}" ${attrs}>${label}</button>`;
const etaText = p => p.status === 'done' ? 'achevé le ' + shortDate(p.endDay) : p.eta ? shortDate(p.eta) : 'indéterminée' + (p.etaReason ? ` : ${p.etaReason}` : '');
const statusText = p => p.status === 'draft' ? 'en préparation' : p.status === 'queued' ? 'en attente' : p.status === 'done' ? 'achevé' : p.working ? 'en cours' : 'arrêté';

const stockRows = stock => {
  const goods = Object.keys(GOODS).filter(g => (stock[g] || 0) >= 0.5);
  return goods.length ? goods.map(g => row(GOODS[g].name, qtyLabel(g, stock[g]))).join('') : row('Vide', '');
};

function transportLine(o) {
  const inRoad = sumQty(state.inTransit, t => t.order === o.id);
  let html = `<li><b>${cargo(o.good, o.total)}</b> → ${depotById(o.to).name}`;
  if (o.project) html += ` <small>(${projectById(o.project).name})</small>`;
  if (o.facility) html += ` <small>(production de ${facilityName(facilityById(o.facility))})</small>`;
  html += `<br>${qtyLabel(o.good, o.qty)} à expédier · ${qtyLabel(o.good, inRoad)} en route · ${formatTravel(tripDays(o))} de trajet`;
  if (o.blocked) html += `<br><span class="warn">Bloqué : ${o.blocked}.</span>`;
  return html + '</li>';
}

function shipsHtml() {
  if (!state.ships.length) return note('Aucun navire attendu.');
  return '<ul class="list">' + state.ships.map(s => {
    const what = `${cargo(s.good, s.qty)}${tonsNote(s.good, s.qty)}${s.owner === 'private' ? ' <small>(commerçants)</small>' : ''}`;
    const from = ROUTES[s.route || 'bahari'].name;
    return s.status === 'anchor'
      ? `<li><b>${s.name}</b> · au mouillage<br>reste ${what} à décharger</li>`
      : `<li><b>${s.name}</b> · ${s.land ? 'en route depuis' : 'en mer depuis'} ${from}<br>${what}, arrivée le ${shortDate(s.arriveDay)}${s.land && !borderDepot() ? ' <span class="warn">(attend un poste frontière)</span>' : ''}</li>`;
  }).join('') + '</ul>';
}

// ---------- Panneau de droite : la case sélectionnée ----------
function renderPanel() {
  const c = selected || cellOf(portDepot());
  let html = cellHtml(c);
  const d = depotAt(c);
  if (d) {
    const isPort = d.id === state.port.depotId;
    html += `<h3>${isPort ? 'Stock du port' : d.name}</h3><table>${stockRows(d.stock)}</table>`;
    if (isPort) {
      html += `<table>${row('Déchargement', `${fmt(state.port.unloadTPerWeek)} t / semaine`)}${row('Navires attendus', fmt(state.ships.length))}</table>`;
      html += button('open-bureau', 'Port, marchandises et contrats : Commerce', 'data-id="commerce" class="wide"');
    }
  }
  const p = projectAt(c);
  if (p) {
    html += `<h3>${p.name}</h3>${bar(p.progress)}<table>${row('État', statusText(p))}${row('ETA', etaText(p))}</table>`;
    if (p.blockers.length && p.status === 'active' && !p.working) html += `<p class="warn">${p.blockers.join(' ; ')}</p>`;
    html += button('open-project', 'Ouvrir la fiche du projet', `data-id="${p.id}" class="wide"`);
  }
  const here = facilitiesAt(c);
  for (const f of here) {
    const def = FACILITIES[f.type];
    html += `<h3>${def.name}</h3><table>${row('Ouvriers', Object.keys(def.max).map(q => `${fmt(f.workers[q] || 0)} ${q}`).join(' · '))}${row('Production', `${cargo(def.output, f.lastOutput)} / semaine`)}${row('Expédiée vers', outputDestination(f).name)}</table>`;
    if (f.blockers.length) html += `<p class="warn">${f.blockers.join(' ; ')}</p>`;
  }
  if (here.length) html += button('open-enterprise', `Ouvrir l’entreprise : ${ENTERPRISES[here[0].type].name}`, `data-type="${here[0].type}" class="wide"`);
  if (isLandCell(c)) {
    const inRecon = state.surveys.some(s => s.kind === 'recon' && Math.abs(s.x - c.x) <= 1 && Math.abs(s.y - c.y) <= 1);
    const inStudy = state.surveys.some(s => s.kind !== 'recon' && s.x === c.x && s.y === c.y);
    if (!inRecon) html += button('recon', `Reconnaissance de la zone 3 × 3 (${fmt(SURVEY.recon.cost)}, ~${fmt(SURVEY.recon.weeks)} sem., 1 T + 4 N)`, `data-x="${c.x}" data-y="${c.y}" class="wide"`);
    if (!c.found && !inStudy) { const q = studyCost(c); html += button('survey', `Étude détaillée de la case (${fmt(q.cost)}, ${fmt(q.weeks)} sem., 1 D + 1 T + 4 N)`, `data-x="${c.x}" data-y="${c.y}" class="wide"`); }
  }
  // Trois dossiers : le rapport de la case, ce qui s'y est passé, et le journal général (toujours là)
  const cellLog = cellJournal(c);
  const tab = ui.panelTab || 'report';
  const journal = state.log.slice(0, 14).map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('');
  document.getElementById('panel').innerHTML = `
    <div class="case-file">
      <div class="file-tabs">
        <button data-action="panel-tab" data-tab="report" class="${tab === 'report' ? 'active' : ''}">Rapport de la case</button>
        <button data-action="panel-tab" data-tab="log" class="${tab === 'log' ? 'active' : ''}">Journal de la case${cellLog.length ? ` (${fmt(cellLog.length)})` : ''}</button>
      </div>
      <div class="file-body">${tab === 'report' ? html : (cellLog.length ? '<ul class="journal">' + cellLog.map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul>' : '<p class="note">Rien ne s’est encore passé sur cette case.</p>')}</div>
    </div>
    <div class="case-file journal-file">
      <div class="file-tabs"><span class="file-label">Journal général</span></div>
      <div class="file-body"><ul class="journal">${journal || '<li>Rien encore.</li>'}</ul></div>
    </div>`;
}
// Ce qui s'est passé sur une case : le journal qui la nomme, et l'historique de ses chantiers
function cellJournal(c) {
  const name = cellName(c);
  const re = new RegExp(`(^|[^A-Z0-9])${name}([^0-9]|$)`);
  const list = state.log.filter(e => re.test(e.msg)).map(e => ({ day: e.day, msg: e.msg }));
  for (const p of state.projects.filter(p => p.x === c.x && p.y === c.y)) for (const e of p.history) list.push({ day: e.day, msg: `${p.name} : ${e.msg}` });
  return list.sort((a, b) => b.day - a.day).slice(0, 30);
}

function cellHtml(c) {
  let html = `<h2>Case ${cellName(c)}</h2>`;
  html += `<p class="sub">${fmt(c.x * MAP.cellKm)}–${fmt((c.x + 1) * MAP.cellKm)} km est · ${fmt(c.y * MAP.cellKm)}–${fmt((c.y + 1) * MAP.cellKm)} km sud de la frontière</p>`;
  html += '<table>';
  html += row('Terrain', TERRAINS[c.terrain].name + (c.forest ? ', boisé' : '') + (c.palm ? ', palmeraie naturelle' : ''));
  if (isLandCell(c)) {
    html += row('Altitude', fmt(c.alt) + ' m');
    const surveying = state.surveys.find(s => s.kind !== 'recon' ? s.x === c.x && s.y === c.y : Math.abs(s.x - c.x) <= 1 && Math.abs(s.y - c.y) <= 1);
    html += row('Gisement', c.found ? `${DEPOSITS[c.found]} (${DEPOSIT_SIZES[c.foundSize || 'medium'].name}), confirmé` : surveying ? `${surveying.kind === 'recon' ? 'reconnaissance' : 'étude détaillée'}, résultat le ${shortDate(surveying.doneDay)}` : c.studied ? 'aucun trouvé par l’étude détaillée' : 'inconnu');
    if (c.hints && Object.keys(c.hints).length && !c.found) html += row('Indices', hintsText(c));
    html += row('Population', fmt(c.pop) + (c.hamlet ? ' (hameau non officiel)' : ''));
    html += row('Couverture', fmt(c.coverage * 100) + ' %' + (c.coverage > 0.5 ? ' (administrée)' : ''));
    html += row('Traversée', formatTravel(c.cross));
    html += row('Depuis le port', formatTravel(travelDays(cellOf(portDepot()), c)));
  }
  html += '</table>';
  if (c.x === state.landing.x && c.y === state.landing.y) html += note('Site de débarquement des colons, près de l’embouchure du fleuve. Ils y logent ; la préfecture, la police et la douane y siègent.');
  if (c.road) html += note('Une piste traverse cette case.');
  const stage = state.stages.find(s => s.x === c.x && s.y === c.y);
  if (stage) html += note(`Étape n° ${stage.n} de la piste : site possible d’un futur bourg.`);
  const town = townAt(c);
  if (town) html += `<h3>${town.name}</h3><table>${row('Fondé le', shortDate(town.day))}${row('Lots', fmt(town.housing))}${row('Places bâties', fmt(placesAt(c)))}${row('Habitants', fmt(c.pop))}</table>` + note('Bourg officiel : les ouvriers des chantiers proches y logent, sans camp ; les ménages y bâtissent leurs places sur les lots tracés.');
  else if (c.pop > 0 && isLandCell(c)) html += `<p>Logement : ${fmt(placesAt(c))} places bâties pour ${fmt(c.pop)} habitants (${fmt(lotsAt(c))} lots)${statePresent(c) ? '' : ' — l’État n’est pas présent : les ménages n’y bâtissent pas'}.</p>`;
  return html;
}

// ---------- Volet du bas : bureaux et fiches de projet ----------
const ui = { bureau: null, tab: 0, project: null, spGood: 'tools', spQty: 10, journalFilter: '',
  mission: { country: 'far', kind: 'sell', good: 'palmOil', monthly: 5, price: 0, factor: 0.9 } }; // mandat de la prochaine mission
let drawerWasOpen = false;

function renderDrawer() {
  const el = document.getElementById('bureau');
  const open = !!(ui.bureau || ui.project || ui.enterprise);
  document.body.classList.toggle('bureau-full', open && !!ui.fullscreen);
  const top = document.getElementById('topbar');
  if (top) document.documentElement.style.setProperty('--topbar-h', top.offsetHeight + 'px');
  el.hidden = !open;
  document.querySelectorAll('#bureaus button').forEach(b => b.classList.toggle('active', b.dataset.bureau === ui.bureau));
  if (open !== drawerWasOpen) { drawerWasOpen = open; requestAnimationFrame(resizeCanvas); }
  if (!open) return;
  // Ne pas reconstruire le volet pendant que le joueur saisit une valeur
  const f = document.activeElement;
  if (f && el.contains(f) && (f.tagName === 'INPUT' || f.tagName === 'SELECT')) return;
  el.innerHTML = ui.project ? projectSheetHtml(projectById(ui.project)) : ui.enterprise ? enterpriseSheetHtml(ui.enterprise) : bureauHtml(ui.bureau);
  foldDrawer(el, ui.project ? 'fiche' : ui.enterprise ? 'entreprise' : `${ui.bureau}:${ui.tab}`);
  updateQuotes();
}

// Sections repliables et listes courtes : chaque titre replie ce qui le suit jusqu'au titre suivant,
// et une longue liste ne montre que ses premières lignes. Les choix du joueur sont gardés (et retenus par ce navigateur).
const FOLDED_BY_DEFAULT = ['Lancer un projet', 'Journal des chantiers', 'Prix du marché (au port)', 'Routes', 'Dernières semaines',
  'Lancer une mission commerciale', 'Commande spéciale (sans attendre le Commerce)', 'Gisements reconnus', 'Prospections en cours',
  'Attractivité', 'Ménages', 'Commerçants', 'Navires', 'Flux en cours', 'Historique'];
const LIST_LIMIT = 8;
try { Object.assign(ui, JSON.parse(localStorage.getItem('rasi-interface') || '{}')); } catch (e) { /* stockage indisponible */ }
ui.folds = ui.folds || {};
ui.expanded = ui.expanded || {};
ui.pages = ui.pages || {}; // page ouverte du dossier de chaque bureau
ui.secs = ui.secs || {};   // secrétariat ouvert de chaque ministère
const saveUiPrefs = () => { try { localStorage.setItem('rasi-interface', JSON.stringify({ folds: ui.folds, expanded: ui.expanded, pages: ui.pages, secs: ui.secs })); } catch (e) { /* rien */ } };

function foldDrawer(el, scope) {
  if (el.querySelector('.binder')) return listLimits(el, scope); // ministère : les secrétariats sont déjà des pages
  // Chaque section du volet est une page du dossier ; l'onglet qui dépasse en haut ouvre sa page, une seule à la fois
  const pages = [];
  for (const h of el.querySelectorAll('h3')) {
    const title = h.textContent.trim();
    const body = document.createElement('div');
    body.className = 'fold-body';
    let n = h.nextSibling;
    while (n && !(n.nodeType === 1 && n.tagName === 'H3')) { const next = n.nextSibling; body.appendChild(n); n = next; }
    const page = document.createElement('section');
    page.className = 'folder';
    h.before(page);
    page.append(h, body);
    pages.push({ page, title });
  }
  const body = el.querySelector('.bureau-body');
  if (!body || !pages.length) return listLimits(el, scope);
  const key = scope.split(':')[0];
  const active = pages.find(p => p.title === ui.pages[key]) || pages[0];
  // Plein écran : toutes les pages à la fois, côte à côte, chacune avec son titre
  if (ui.fullscreen) {
    const file = document.createElement('div');
    file.className = 'folders all';
    for (const p of pages) { p.page.hidden = false; file.append(p.page); }
    body.append(file);
    for (const c of body.querySelectorAll('.cols > div')) if (!c.textContent.trim()) c.remove();
    for (const c of body.querySelectorAll('.cols')) if (!c.textContent.trim()) c.remove();
    return listLimits(el, scope);
  }
  const tabs = document.createElement('nav');
  tabs.className = 'folder-tabs';
  tabs.innerHTML = pages.map(p => `<button data-action="folder-page" data-key="${key}" data-title="${p.title.replace(/"/g, '&quot;')}" class="${p === active ? 'active' : ''}">${p.title}</button>`).join('');
  const file = document.createElement('div');
  file.className = 'folders';
  for (const p of pages) { p.page.hidden = p !== active; file.append(p.page); }
  body.append(tabs, file);
  for (const c of body.querySelectorAll('.cols > div')) if (!c.textContent.trim()) c.remove();
  for (const c of body.querySelectorAll('.cols')) if (!c.textContent.trim()) c.remove();
  listLimits(el, scope);
}
// Les longues listes ne montrent que leurs premières lignes
function listLimits(el, scope) {
  [...el.querySelectorAll('table.grid, ul.list, ul.journal')].forEach((t, i) => {
    const rows = t.tagName === 'TABLE' ? [...t.rows].filter(r => !r.querySelector('th')) : [...t.children];
    if (rows.length <= LIST_LIMIT + 2) return;
    const key = scope + '|' + i;
    const open = !!ui.expanded[key];
    if (!open) rows.slice(LIST_LIMIT).forEach(r => { r.hidden = true; });
    t.insertAdjacentHTML('afterend', `<button class="more" data-action="more" data-key="${key}">${open ? 'Réduire la liste' : `Voir les ${fmt(rows.length - LIST_LIMIT)} autres lignes`}</button>`);
  });
}

// ================= Ministères en secrétariats =================
// Chaque ministère est un classeur : des intercalaires sur le bord gauche, une page complète par secrétariat.
// Une page assemble des éléments existants : sections des vues (par leur titre, « bureau:titre » pour une autre vue),
// '@kpis' (en-tête de la vue), '@dossiers', '@totals' (OPEX et CAPEX), '@opex', '@capex', '@reforms', ou une fonction '@fn:nom'.
// Rien n'est perdu : une section de la vue qui n'est rangée nulle part va au Secrétariat général.
const isMinistryId = id => (BUREAUS.find(b => b.id === id) || {}).group === 'Ministères';
const SECRETARIATS = {
  finance: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals', 'Synthèse', 'PIB et ratios']],
    ['Trésor', ['Projection sur 5 ans', 'Flux de trésorerie (4 semaines)', 'Arrêt des chantiers']],
    ['Or et balance des paiements', ['Balance des paiements', 'Audit de la monnaie']],
    ['Budget', ['Recettes', 'Dépenses', '@opex', '@capex']],
    ['Dette', ['Dette', 'Pénalités commerciales']],
    ['Fiscalité et douanes', ['Taux et droits', '@fn:customs']],
    ['Entreprises publiques', ['Politique du capital', 'Entreprises publiques']],
  ],
  economy: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals', 'Bilan des ressources (par mois)', 'Ménages', 'Panier (par mois)', 'Alimentation']],
    ['Sites de production', ['Entreprises publiques', 'Sites de production', 'Secteur privé', 'Friches']],
    ['Agrandissements', ['@fn:expansions']],
    ['Prospection', ['Gisements reconnus', 'Indices', 'Prospections en cours']],
    ['Coûts de production', ['Coûts de production comparés']],

  ],
  commerce: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ['Ports et navires', ['Ports', 'Navires']],
    ['Importations', ['Marchandises', 'Commande spéciale (sans attendre le Commerce)', 'Routes']],
    ['Stocks et entrepôts', [DISTRIBUTION.name, 'Entrepôts']],
    ['Transport', ['@fn:transport', '@fn:carts', 'Flux en cours']],
    ['Marché intérieur', ['Ventes par produit', 'economy:Prix du marché (au port)', 'economy:Commerçants']],
    ['Accords commerciaux', ['Accords commerciaux', 'Contrats de commerce']],
  ],
  works: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals', 'Maître d’œuvre de tous les chantiers']],
    ['Projets', ['@capex', 'construction:Journal des chantiers']],
    ['Routes', ['@fn:roads']],
    ['Camps', ['@fn:camps']],
    ['Corps des ouvriers', ['@opex', 'Main-d’œuvre', '@fn:labor']],
  ],
  interior: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals', 'Groupes de population', 'Marché du travail']],
    ['Logement', ['Logement']],
    ['Immigration', ['Attractivité', 'Canaux d’immigration', '@reforms']],
    ['Administration territoriale', ['@fn:offices', '@opex']],
    ['Police', ['@fn:police']],
  ],
  foreign: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals', 'Comptes rendus des missions']],
    ['Missions', ['Préparer une mission', 'Destinations', 'Missions en cours']],
    ['Offres', ['Offres rapportées par les missions']],
    ['Contrats', ['@fn:stateContracts']],
    ['Relations par pays', ['@fn:relations', 'Fournisseurs trouvés']],
  ],
  agriculture: [['Secrétariat général', ['@kpis', '@dossiers', '@totals', '@opex', '@capex']]],
  research: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals', 'Programmes en cours', 'Améliorations au point']],
    ['Toutes les améliorations', ['@fn:researchAll']],
  ],
  health: [['Secrétariat général', ['@kpis', '@dossiers', '@totals', 'Santé publique', '@opex', '@capex']]],
  defense: [['Secrétariat général', ['@kpis', '@dossiers', '@totals', '@opex', '@capex']]],
};
// Chaque ministère (sauf la Recherche elle-même) a un onglet « Veille technologique »
for (const id in SECRETARIATS) if (id !== 'research' && isMinistryId(id)) SECRETARIATS[id].push(['Veille technologique', ['@watch']]);
// Le secrétariat qui traite chaque type de dossier
const DOSSIER_SEC = { camp: 'Camps', visit: 'Offres', agreementRenewal: 'Offres', immigration: 'Immigration', police: 'Police', tax: 'Fiscalité et douanes', carts: 'Charroi' };

// Découpe une vue en sections : { head, sections: Map(titre → html) }
function viewSections(html) {
  const box = document.createElement('div');
  box.innerHTML = html;
  const sections = new Map();
  for (const h3 of [...box.querySelectorAll('h3')]) {
    const wrap = document.createElement('div');
    const parts = [h3];
    let n = h3.nextSibling;
    while (n && !(n.nodeType === 1 && (n.tagName === 'H3' || (n.querySelector && n.querySelector('h3'))))) { parts.push(n); n = n.nextSibling; }
    for (const p of parts) wrap.appendChild(p);
    sections.set(h3.textContent.trim(), wrap.innerHTML);
  }
  for (const c of [...box.querySelectorAll('.cols > div, .cols')]) if (!c.textContent.trim()) c.remove();
  return { head: box.innerHTML, sections };
}
const viewCache = {};
const viewOf = id => viewCache[id] || (viewCache[id] = viewSections(id === 'construction' ? constructionHtml() : BUREAU_VIEWS[id] ? BUREAU_VIEWS[id]() : ''));

// Pages faites pour les secrétariats, à partir de ce qui existe déjà
const SEC_FN = {
  customs: () => `<h3>Douane par produit</h3><table class="grid"><tr><th>Bien</th><th>Route la moins chère</th><th>Taux</th></tr>`
    + stockGoods().filter(g => !GOODS[g].exportOnly).map(g => { const b = bestRoute(g); return b ? `<tr><td>${GOODS[g].name}</td><td>${ROUTES[b.route].name}</td><td>${fmt(customsFor(b.route, g) * 100)} %</td></tr>` : ''; }).join('') + '</table>'
    + note('Un accord commercial avec baisse réciproque réduit la douane sur ses produits.'),
  expansions: () => {
    const sites = state.facilities.filter(f => !f.firm);
    if (!sites.length) return '<h3>Agrandissements</h3>' + note('Aucun site de production à agrandir.');
    return '<h3>Agrandissements</h3><table class="grid"><tr><th>Site</th><th>Postes</th><th>Niveau</th></tr>'
      + sites.map(f => `<tr><td>${facilityName(f)}</td><td>${Object.keys(FACILITIES[f.type].max).map(q => `${fmt(maxOf(f, q))} ${q}`).join(' · ')}</td><td>${expandCell(f)}</td></tr>`).join('') + '</table>'
      + note(`Chaque niveau ajoute ${fmt(EXPAND.perLevel * 100)} % de postes, jusqu’au niveau ${fmt(EXPAND.maxLevel)}.`);
  },
  carts: () => '<h3>Charrettes par entrepôt</h3><table class="grid"><tr><th>Entrepôt</th><th>Charrettes</th><th>En service</th><th>Occupées</th></tr>'
    + warehouses().map(w => `<tr><td>${w.name}</td><td>${w.id === state.port.depotId ? fmt(w.carts || 0) : `<input type="number" min="0" step="1" value="${w.carts || 0}" data-carts="${w.id}" class="small">`}</td><td>${fmt(cartsInService(w))}</td><td>${fmt(w.cartsUsed || 0)}${w.blockedWeeks ? ' <span class="warn">saturé</span>' : ''}</td></tr>`).join('') + '</table>'
    + note('Surfaces : hors piste ~12 km par jour et 0,5 t par charrette ; piste ~20 km et 1 t ; route empierrée ~27 km et 1,5 t.'),
  roads: () => {
    const roads = topProjects().filter(p => p.type === 'road');
    let html = `<h3>Routes</h3><p>${fmt(state.cells.filter(c => c.road && !c.paved).length * MAP.cellKm)} km de piste · ${fmt(pavedKm())} km de route empierrée (cantonniers : ${fmt(pavedKm() * ROAD.pavedUpkeepPerKmMonth)} par mois)</p>`;
    html += roads.length ? projectList(roads) : note('Aucune route. On la lance depuis « Chantiers », entre deux entrepôts, bourgs ou l’avant-poste.');
    return html + button('prepare', 'Préparer une route', 'data-type="road"');
  },
  camps: () => {
    const list = state.projects.filter(p => p.camp && p.camp.status !== 'dismantled');
    return '<h3>Camps</h3>' + (list.length ? '<table class="grid"><tr><th>Chantier</th><th>Case</th><th>État</th><th>Occupants</th></tr>'
      + list.map(p => `<tr><td>${p.name}</td><td>${cellName(p)}</td><td>${{ active: 'en service', pending: 'sort à décider', hamlet: 'laissé (hameau)' }[p.camp.status]}</td><td>${fmt(p.camp.occupants || 0)}</td></tr>`).join('') + '</table>' : note('Aucun camp.'))
      + note(`Un camp laissé coûte ${fmt(CAMP.upkeepPerPlaceMonth)} par place et par mois tant qu’il n’est pas un bourg.`);
  },
  labor: () => laborMarketHtml(),
  offices: () => '<h3>Bureaux et couverture</h3><table class="grid"><tr><th>Bureau</th><th>Case</th><th>Ministère</th><th>Coût / mois</th></tr>'
    + state.offices.map(o => `<tr><td>${OFFICE_TYPES[o.type].name}</td><td>${cellName(o)}</td><td>${bureauName(OFFICE_TYPES[o.type].ministry)}</td><td>${fmt(OFFICE_TYPES[o.type].opexMonth)}</td></tr>`).join('') + '</table>'
    + `<p>Couverture du territoire : ${fmt(coverageShare() * 100)} % ; population administrée : ${fmt(adminShare() * 100)} %.</p>`,
  police: () => {
    const posts = state.offices.filter(o => o.type === 'police');
    const unadmin = state.cells.filter(c => c.pop > 0 && c.coverage <= 0.5);
    return '<h3>Police</h3>' + (posts.length ? '<ul class="list">' + posts.map(o => `<li>Poste de police en ${cellName(o)}</li>`).join('') + '</ul>' : note('Aucun poste.'))
      + '<h3>Lieux habités hors administration</h3>' + (unadmin.length ? '<ul class="list">' + unadmin.map(c => `<li>${cellName(c)} : ${fmt(c.pop)} habitants${c.hamlet ? ' (hameau)' : ''}</li>`).join('') + '</ul>' : note('Aucun.'));
  },
  stateContracts: () => stateContractsHtml(),
  researchAll: () => researchHtml(null),
  transport: () => transportHtml(),
  loans: () => {
    const loans = state.loans || [];
    return '<h3>Prêts bilatéraux</h3>' + (loans.length ? '<table class="grid"><tr><th>Prêteur</th><th>Encours</th><th>Mensualité</th><th>État</th></tr>'
      + loans.map(l => `<tr><td>${MARKETS[l.lender].name}</td><td>${fmt(l.principal)}</td><td>${fmt(l.monthly)}</td><td>${l.defaulted ? '<span class="warn">défaut</span>' : l.monthsLeft <= 0 ? 'remboursé' : l.late ? `<span class="warn">${fmt(l.late)} mois de retard</span>` : 'à jour'}</td></tr>`).join('') + '</table>' : note('Aucun prêt.'));
  },
  relations: () => '<h3>Relations par pays</h3><table class="grid"><tr><th>Pays</th><th>Relation</th><th>Accord</th><th>Contrats</th><th>Prêts</th></tr>'
    + Object.keys(MARKETS).map(c => `<tr><td>${MARKETS[c].name} <small>(${MARKETS[c].role})</small></td><td>${bar((state.relations[c] ?? 50) / 100, fmt(state.relations[c] ?? 50))}</td>`
      + `<td>${activeAgreements().some(a => a.country === c) ? 'oui' : '—'}</td><td>${fmt(state.contracts.filter(x => x.partner === c).length)}</td><td>${fmt((state.loans || []).filter(l => l.lender === c && !l.defaulted && l.monthsLeft > 0).length)}</td></tr>`).join('') + '</table>',
};
// Totaux d'OPEX et de CAPEX d'un ministère
function totalsHtml(id) {
  const projs = topProjects().filter(p => p.ministry === id && !selfBuilt(p));
  const active = projs.filter(p => p.status === 'active');
  const spent = projs.reduce((t, p) => t + (p.type === 'road' ? p.segments.reduce((u, x) => u + projectById(x).spent, 0) : p.spent), 0);
  return `<h3>OPEX et CAPEX</h3><table>${row('Fonctionnement : besoin / mois', fmt(opexNeed(id)))}${row('Fonctionnement : consommé / mois', fmt(opexConsumed(id)))}`
    + `${row('Chantiers en cours', fmt(active.length))}${row('Coût prévu des chantiers', fmt(projs.reduce((t, p) => t + projectPlan(p).total, 0)))}${row('Engagé à ce jour', fmt(spent))}</table>`;
}
// Une page de secrétariat : les éléments rangés là, côte à côte
function secretariatPage(id, name, parts, all) {
  const v = viewOf(id);
  const out = [];
  for (const part of parts) {
    if (part === '@kpis') { out.push(`<div class="sec-wide">${ministryHeader(id)}${v.head}</div>`); continue; }
    if (part === '@dossiers') {
      const mine = visibleDossiers(id).filter(d => name === 'Secrétariat général' || DOSSIER_SEC[d.type] === name);
      if (mine.length) out.push(`<div class="sec-wide">${dossiersHtml(id, mine)}</div>`);
      continue;
    }
    if (part === '@totals') { out.push(`<div>${totalsHtml(id)}</div>`); continue; }
    if (part === '@opex') { out.push(`<div class="sec-wide"><h3>Fonctionnement (OPEX)</h3>${opexHtml(id)}</div>`); continue; }
    if (part === '@capex') { out.push(`<div class="sec-wide"><h3>Chantiers portés (CAPEX)</h3>${capexHtml(id)}</div>`); continue; }
    if (part === '@reforms') { if (BUREAU_REFORMS[id]) out.push(`<div class="sec-wide">${BUREAU_REFORMS[id]()}</div>`); continue; }
    if (part.startsWith('@fn:')) { out.push(`<div>${SEC_FN[part.slice(4)](id)}</div>`); continue; }
    if (part === '@watch') { out.push(`<div class="sec-wide">${watchHtml(id)}</div>`); continue; }
    const [src, title] = part.includes(':') ? part.split(/:(.+)/) : [id, part];
    const sec = viewOf(src).sections.get(title);
    if (sec) out.push(`<div class="${/table class="grid"/.test(sec) ? 'sec-wide' : ''}">${sec}</div>`);
  }
  // Secrétariat général : tout ce que la vue contient et qui n'est rangé nulle part
  if (name === 'Secrétariat général') {
    // rangé ici, ou dans le secrétariat d'un autre ministère (« bureau:titre »)
    const placed = new Set([...SECRETARIATS[id].flatMap(([, p]) => p), ...Object.values(SECRETARIATS).flatMap(x => x.flatMap(([, p]) => p)).filter(t => t.startsWith(id + ':')).map(t => t.slice(id.length + 1))]);
    for (const [t, sec] of v.sections) if (!placed.has(t)) out.push(`<div>${sec}</div>`);
  }
  return `<section class="sec-page${all ? ' all' : ''}">${all ? `<h2 class="sec-title">${name}</h2>` : ''}<div class="sec-grid">${out.join('') || note('Rien pour l’instant.')}</div></section>`;
}
function ministryHtml(id) {
  for (const k in viewCache) delete viewCache[k];
  const b = BUREAUS.find(x => x.id === id), secs = SECRETARIATS[id];
  const cur = secs.find(([n]) => n === ui.secs[id]) ? ui.secs[id] : secs[0][0];
  const n = visibleDossiers(id).length;
  const tabs = secs.map(([name]) => {
    const k = visibleDossiers(id).filter(d => DOSSIER_SEC[d.type] === name).length;
    return `<button data-action="open-sec" data-id="${id}" data-sec="${name}" class="${name === cur ? 'active' : ''}">${name}${k ? ` <span class="badge">${fmt(k)}</span>` : ''}</button>`;
  }).join('');
  const body = ui.fullscreen ? secs.map(([name, parts]) => secretariatPage(id, name, parts, true)).join('') : secretariatPage(id, cur, secs.find(([x]) => x === cur)[1]);
  return `
    <div class="bureau-head">
      <h2>${b.name}</h2><span class="sub">Ministère · ${b.role}</span>
      ${n ? `<span class="badge">${fmt(n)} dossier${n > 1 ? 's' : ''}</span>` : ''}
      ${ui.fullscreen ? button('fullscreen', 'Retour à la carte') : button('fullscreen', 'Tout voir', 'title="Le ministère en plein écran, tous les secrétariats"')}
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body binder">${ui.fullscreen ? '' : `<nav class="sec-tabs">${tabs}</nav>`}<div class="sec-content">${body}</div></div>`;
}

function bureauHtml(id) {
  if (id === 'construction') return constructionHtml();
  if (SECRETARIATS[id]) return ministryHtml(id);
  const b = BUREAUS.find(x => x.id === id);
  const tabs = BUREAU_TABS.map((t, i) =>
    `<button data-action="tab" data-tab="${i}" ${i === 3 && !BUREAU_REFORMS[id] ? 'disabled title="Pas de réforme dans le prototype"' : ''} class="${i === ui.tab ? 'active' : ''}">${t}</button>`).join('');
  const n = visibleDossiers(id === 'governor' ? null : id).length;
  return `
    <div class="bureau-head">
      <h2>${b.name}</h2><span class="sub">${b.group === 'Institutions' ? 'Institution' : 'Ministère'} · ${b.role}</span>
      <div class="tabs">${tabs}</div>
      ${n ? `<span class="badge">${fmt(n)} dossier${n > 1 ? 's' : ''}</span>` : ''}
      ${ui.fullscreen ? button('fullscreen', 'Retour à la carte') : button('fullscreen', 'Tout voir', 'title="Ouvrir le bureau en plein écran, toutes les pages à la fois"')}
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">${bureauTabHtml(id, ui.tab)}</div>`;
}

// Un seul gabarit pour tous les bureaux : chaque bureau n'apporte que ses données.
// Résumé exécutif = en-tête commun (indicateurs, dossiers) + vue propre au bureau.
const BUREAU_VIEWS = {
  governor: governorSummary,
  commission: commissionSummary,
  stats: statsSummary,
  finance: financeSummary,
  economy: economySummary,
  commerce: commerceSummary,
  works: worksSummary,
  interior: interiorSummary,
  foreign: foreignSummary,
  research: researchSummary,
  health: healthSummary,
};
const BUREAU_REFORMS = { interior: immigrationReforms };
const isMinistry = id => BUREAUS.find(b => b.id === id).group === 'Ministères';

function bureauTabHtml(id, tab) {
  if (tab === 0) {
    const view = BUREAU_VIEWS[id];
    return (isMinistry(id) ? ministryHeader(id) + dossiersHtml(id) : '') + (view ? view() : note('Ce bureau n’a pas encore d’activité.'));
  }
  if (tab === 1) return opexHtml(id);
  if (tab === 2) return capexHtml(id);
  return BUREAU_REFORMS[id] ? BUREAU_REFORMS[id]() : note('Pas de réforme dans le prototype.');
}

// En-tête commun des ministères : loyauté, budget, chantiers, dossiers
function ministryHeader(id) {
  const hq = hqStatus(id);
  const head = ministryHeader_(id);
  return hq ? head + `<p class="${hqBuilt(id) ? 'note' : 'warn'}">${hq}</p>` : head;
}
function ministryHeader_(id) {
  const loyal = loyaltyOf(id);
  const need = opexNeed(id);
  const items = [
    ['Loyauté', fmt(loyal), loyal < LOYALTY.warnBelow ? 'neg' : ''],
    ['Fonctionnement', need ? `${fmt(opexConsumed(id))} / mois (${fmt(funded(id) * 100)} %)` : 'aucun service', need && funded(id) < 1 ? 'neg' : ''],
    ['Chantiers', fmt(topProjects().filter(p => p.ministry === id && p.status === 'active').length)],
  ];
  if (state.suspended.includes(id)) items.push(['Chantiers', 'suspendus', 'neg']);
  return kpis(items);
}

// Dossiers en attente : coût, délai, effet, conséquence du refus ; accepter, reporter, refuser
function dossiersHtml(ministry, only = null) {
  const list = only || visibleDossiers(ministry);
  if (!list.length) return ministry ? '' : note('Aucun dossier en attente.');
  return '<p class="dossiers-title">Dossiers en attente</p><div class="dossiers">' + list.map(d => `
    <div class="dossier">
      <b>${d.title}</b> <small>· ${bureauName(d.ministry)} · ${shortDate(d.day)}</small>
      <p>${d.text}</p>
      <table>
        ${row('Proposition', d.effect)}
        ${row('Coût', d.cost ? fmt(d.cost) : 'aucun')}
        ${row('Délai', d.delay)}
        ${row(d.noPenalty ? 'Autre choix' : 'Si refus', d.refusal + (Object.keys(d.groups || {}).length ? ` Mécontentement : ${Object.entries(d.groups).map(([g, v]) => `${GROUPS[g].toLowerCase()} +${fmt(v)}`).join(', ')}.` : '') + (d.noPenalty ? '' : ` Loyauté du ministère −${fmt(LOYALTY.refuse)}.`))}
      </table>
      <p>${button('dossier-accept', d.acceptLabel || 'Accepter', `data-id="${d.id}"`)} ${button('dossier-postpone', `Reporter (${fmt(DOSSIER.postponeWeeks)} sem.)`, `data-id="${d.id}"`)} ${button('dossier-refuse', d.refuseLabel || 'Refuser', `data-id="${d.id}"`)}${SECRETARIATS[d.ministry] ? ' ' + button('open-sec', `Ouvrir : ${bureauName(d.ministry)} › ${DOSSIER_SEC[d.type] || 'Secrétariat général'}`, `data-id="${d.ministry}" data-sec="${DOSSIER_SEC[d.type] || 'Secrétariat général'}"`) : ''}</p>
    </div>`).join('') + '</div>';
}

// OPEX : besoin, alloué (curseur), consommé, effet du financement
function opexLine(id) {
  const o = MINISTRY_OPEX[id];
  const need = opexNeed(id);
  const share = budgetShare(id);
  let detail = '';
  if (o.staff) detail = Object.entries(o.staff).map(([q, n]) => `${fmt(n)} ${q}`).join(', ');
  if (o.corps) detail += '<br>corps des ouvriers : ' + Object.keys(state.corps).map(q => `${q} <input type="number" min="0" step="1" value="${state.corps[q]}" data-corps="${q}" class="small"> <small>(${fmt(corpsSize(q))} présents, ${fmt(availableLabor(q))} disponibles)</small>`).join(' ');
  if (o.offices) detail = state.offices.filter(x => OFFICE_TYPES[x.type].ministry === id).map(x => `${OFFICE_TYPES[x.type].name} (${cellName(x)})`).join(', ');
  if (o.carts) detail = `${fmt(totalCarts())} charretiers, rattachés aux entrepôts`;
  if (o.diplomats) detail = `${fmt(state.diplomats)} envoyé${state.diplomats > 1 ? 's' : ''} (D) ${button('recruit-diplomat', 'Recruter un envoyé')}`;
  if (o.immigration && immigrationOpen()) detail += `, bureau de l’immigration${contractPremiumMonth() ? ` et supplément des contractuels (${fmt(contractPremiumMonth())})` : ''}`;
  // Postes vacants du ministère
  const posts = (state.labor && state.labor.posts[id]) || {};
  const vac = Object.keys(posts).filter(q => state.labor.fill[q] < 1).map(q => `${fmt(posts[q] * (1 - state.labor.fill[q]))} ${q}`);
  if (vac.length) detail += `<br><span class="warn">Postes vacants : ${vac.join(', ')} (service à ${fmt(staffed(id) * 100)} %)</span>`;
  const effect = id === 'commerce' ? `${fmt(cartsInService())} / ${fmt(totalCarts())} charrettes` : `${fmt(efficiency(id) * 100)} %`;
  return `<tr>
    <td><b>${bureauName(id)}</b><br><small>${o.label} : ${detail}</small></td>
    <td>${fmt(need)}</td>
    <td><input type="range" min="0" max="${BUDGET.maxShare * 100}" step="5" value="${Math.round(share * 100)}" data-budget="${id}"> <span>${fmt(share * 100)} %</span><br><small>${fmt(need * share)} / mois</small></td>
    <td>${fmt(opexConsumed(id))}</td>
    <td>${o.effect} : ${effect}</td></tr>`;
}

function opexHtml(id) {
  const ids = id === 'finance' ? Object.keys(MINISTRY_OPEX) : MINISTRY_OPEX[id] ? [id] : [];
  if (!ids.length) return note('Ce bureau n’a pas encore de service à faire fonctionner : rien à financer.');
  let html = '<table class="grid opex"><tr><th>Service</th><th>Besoin / mois</th><th>Alloué</th><th>Consommé</th><th>Effet</th></tr>';
  html += ids.map(opexLine).join('');
  if (ids.length > 1) {
    const need = ids.reduce((s, x) => s + opexNeed(x), 0), used = ids.reduce((s, x) => s + opexConsumed(x), 0);
    html += `<tr><td><b>Total</b></td><td><b>${fmt(need)}</b></td><td></td><td><b>${fmt(used)}</b></td><td></td></tr>`;
  }
  html += '</table>';
  html += note(`Au-delà de 100 %, le surplus n’est pas dépensé. Sous ${fmt(BUDGET.underfundedBelow * 100)} %, la loyauté du ministère baisse chaque semaine.`);
  return html;
}

// CAPEX : projets du bureau, coûts prévus face aux engagés (Finances : tous les projets)
function capexHtml(id) {
  const list = topProjects().filter(p => !selfBuilt(p) && (id === 'finance' || p.ministry === id));
  if (!list.length) return note('Aucun projet porté par ce bureau pour l’instant.') + button('open-bureau', 'Lancer un projet : Chantiers', 'data-id="construction"');
  let html = '<table class="grid"><tr><th>Projet</th><th>Ministère</th><th>État</th><th>Avancement</th><th>ETA</th><th>Prévu</th><th>Engagé</th></tr>';
  for (const p of list) {
    const spent = p.type === 'road' ? p.segments.reduce((s, x) => s + projectById(x).spent, 0) : p.spent;
    html += `<tr><td><a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a></td><td>${bureauName(p.ministry)}</td><td>${statusText(p)}</td><td>${fmt(p.progress * 100)} %</td><td>${p.status === 'active' ? etaText(p) : ''}</td><td>${fmt(projectPlan(p).total)}</td><td>${fmt(spent)}</td></tr>`;
  }
  return html + '</table>';
}

// Gouverneur : vue d'ensemble, alertes, dossiers de tous les ministères
function alerts() {
  const list = [];
  for (const id of state.suspended) list.push(`Trésorerie vide : chantiers du ministère ${bureauName(id)} arrêtés.`);
  if (waitingDossiers().length) list.push(`${fmt(waitingDossiers().length)} dossier(s) en attente de financement : ils reviendront quand la dépense sera payable.`);
  for (const p of state.projects) {
    if (p.type !== 'road' && p.status === 'active' && !p.working && !state.suspended.includes(p.ministry)) list.push(`${p.name} arrêté : ${p.blockers.join(' ; ') || 'cause inconnue'}.`);
    if (p.camp && p.camp.status === 'pending') list.push(`${p.name} : décider du sort du camp (démonter ou laisser).`);
  }
  for (const o of state.transports) if (o.blocked && !o.project) list.push(`Transport vers ${depotById(o.to).name} bloqué : ${o.blocked}.`);
  for (const [g, e] of Object.entries(state.importBlocked || {})) list.push(`Commerce : importation ${ofGood(g)} bloquée (${e.toLowerCase().replace(/.$/, '')}).`);
  if (!foundationDone('outpost') && mandateYear() >= 4) list.push(`Commission : l’avant-poste nord doit être opérationnel avant le ${mandateDeadline(5)}.`);
  const monthly = monthlyBalance();
  if (monthly < 0 && state.treasury / -monthly < 12) list.push(`Trésorerie : moins d’un an de réserve au rythme actuel (${fmt(Math.max(0, state.treasury) / -monthly)} mois).`);
  for (const id in MINISTRY_OPEX) {
    if (loyaltyOf(id) < LOYALTY.warnBelow) list.push(`Ministère ${bureauName(id)} : loyauté ${fmt(loyaltyOf(id))}, au bord de la rupture.`);
    if (funded(id) < BUDGET.underfundedBelow) list.push(`Ministère ${bureauName(id)} sous-financé (${fmt(funded(id) * 100)} %).`);
  }
  return list;
}

function kpis(items) {
  return '<div class="kpis">' + items.map(([l, v, cls]) => `<div><span>${l}</span><b class="${cls || ''}">${v}</b></div>`).join('') + '</div>';
}

function governorSummary() {
  const monthly = monthlyBalance();
  let html = kpis([
    ['Trésorerie', fmt(state.treasury), state.treasury < 0 ? 'neg' : ''],
    ['Solde courant / mois', fmtSigned(currentBalance()), currentBalance() < 0 ? 'neg' : 'pos'],
    ['Besoin de financement / mois', fmtSigned(monthly), monthly < 0 ? 'neg' : 'pos'],
    ['Population', fmt(totalPopulation())],
    ['Couverture', fmt(coverageShare() * 100) + ' %'],
    ['Couverture alimentaire', state.hh ? fmt(state.hh.coverage * 100) + ' %' : '—', state.hh && state.hh.coverage < 0.9 ? 'neg' : ''],
    ['Chômage', state.hh ? fmt(unemploymentRate() * 100) + ' %' : '—', unemploymentRate() > 0.05 ? 'neg' : ''],
    ['Postes vacants', fmt(vacancies().total), vacancies().total ? 'neg' : ''],
    ['Chantiers actifs', fmt(topProjects().filter(p => p.status === 'active').length)],
    ['Navires attendus', fmt(state.ships.length)],
    ['Dossiers', fmt(visibleDossiers().length), visibleDossiers().length ? 'neg' : ''],
  ]);
  html += dossiersHtml(null);
  const al = alerts();
  html += '<div class="cols"><div><h3>Alertes</h3>' + (al.length ? `<ul class="list warnlist">${al.map(a => `<li>${a}</li>`).join('')}</ul>` : note('Aucune alerte.')) + '</div>';
  html += '<div><h3>Mécontentement</h3>' + Object.keys(GROUPS).map(g => `<div class="meter"><span>${GROUPS[g]}</span>${bar(state.discontent[g] / 100, fmt(state.discontent[g]))}</div>`).join('')
    + '<h3>Loyauté des ministères</h3>' + Object.keys(MINISTRY_OPEX).map(id => `<div class="meter"><span>${bureauName(id)}</span>${bar(loyaltyOf(id) / 100, fmt(loyaltyOf(id)))}</div>`).join('') + '</div>';
  html += '<div><h3>Projets</h3>' + (topProjects().length ? projectList(topProjects()) : note('Aucun projet. On les lance depuis « Chantiers », en haut du menu.')) + '</div>';
  html += '<div><h3>Journal</h3><ul class="journal">' + state.log.slice(0, 10).map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul></div></div>';
  return html;
}

// Institut des statistiques : séries hebdomadaires
function sparkline(values, color = 'var(--ink)') {
  if (values.length < 2) return '<svg class="spark"></svg>';
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1) * 200).toFixed(1)},${(38 - (v - min) / span * 34).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 200 40" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}

function statsSummary() {
  const h = state.history;
  if (!h.length) return note('Aucune série encore : la première ligne s’écrit à la fin de la première semaine.');
  const last = h.slice(-52);
  const series = [
    ['PIB / sem.', r => r.gdp || 0], ['PIB par habitant / an', r => r.pop ? (r.gdp || 0) * WEEKS_PER_YEAR / r.pop : 0],
    ['Trésorerie', r => r.treasury], ['Solde de la semaine', r => r.net], ['Dépenses de la semaine', r => r.expenses || 0],
    ['Population', r => r.pop], ['Couverture (%)', r => r.coverage * 100], ['Stocks à terre (t)', r => r.stockT],
    ['Cargaisons en mer (t)', r => r.sea], ['Ouvriers sur les chantiers', r => r.workers],
    ['Revenu des ménages / sem.', r => r.income || 0], ['Chômage (%)', r => (r.unemployment || 0) * 100], ['Habitat précaire', r => r.precarious || 0], ['Couverture alimentaire (%)', r => (r.food ?? 1) * 100],
    ['Recettes propres / sem.', r => r.own || 0], ['Douane / sem.', r => r.customs || 0],
    ['Sortie d’or / sem.', r => r.goldOut || 0], ['Entrée d’or / sem.', r => r.goldIn || 0],
    ['Trésorerie des entreprises', r => r.entCash || 0],
    ['Réserve privée', r => r.reserve || 0], ['Dette locale', r => r.debt || 0],
  ];
  let html = `<p class="sub">${fmt(last.length)} dernières semaines (sur ${fmt(h.length)} relevées)</p><div class="stats">`;
  for (const [label, f] of series) {
    const v = last.map(f);
    html += `<div><span>${label}</span><b>${fmt(v[v.length - 1])}</b>${sparkline(v)}</div>`;
  }
  html += '</div>';
  // PIB par branche : valeurs ajoutées de la dernière semaine, par mois
  if (state.gdpParts) {
    const P = state.gdpParts, tot = Object.values(P).reduce((t, v) => t + v, 0) || 1;
    html += `<h3>Produit intérieur brut</h3><table class="grid"><tr><th>Branche</th><th>Valeur ajoutée / mois</th><th>Part</th></tr>`;
    for (const k in GDP_PARTS) html += `<tr><td>${GDP_PARTS[k]}</td><td>${fmt(P[k] * WEEKS_PER_MONTH)}</td><td>${fmt(P[k] / tot * 100)} %</td></tr>`;
    html += `<tr><td><b>PIB</b></td><td><b>${fmt(tot * WEEKS_PER_MONTH)}</b></td><td>100 %</td></tr></table>`
      + note(`PIB des 12 derniers mois (annualisé la première année) : ${fmt(gdpYear())}, soit ${fmt(totalPopulation() ? gdpYear() / totalPopulation() : 0)} par habitant ; vérifié par les revenus aux Finances. C’est la somme des valeurs ajoutées produites : production des exploitations au prix du marché moins leurs intrants, transport et usure ; revenu des indépendants ; salaires des chantiers ; fonctionnement des services publics (au coût) ; marges des commerçants et de la Société de distribution ; loyers ; plus douane et droit de sortie. Les importations et la dotation de la commission n’en font pas partie.`);
  }
  html += '<h3>Dernières semaines</h3><table class="grid"><tr><th>Semaine du</th><th>Trésorerie</th><th>Solde</th><th>Dépenses</th><th>Importations</th><th>Salaires chantiers</th><th>Stocks (t)</th><th>En mer (t)</th></tr>';
  for (const r of h.slice(-8).reverse()) {
    html += `<tr><td>${shortDate(r.day - 7)}</td><td>${fmt(r.treasury)}</td><td>${fmtSigned(r.net)}</td><td>${fmt(r.expenses || 0)}</td><td>${fmt(r.imports || 0)}</td><td>${fmt(r.wages || 0)}</td><td>${fmt(r.stockT)}</td><td>${fmt(r.sea)}</td></tr>`;
  }
  return html + '</table>';
}

// Finances : comptes, réserve des entreprises, dette locale, arrêt en cascade
function financeSummary() {
  const a = state.lastWeek || weeklyAccounts();
  const m = WEEKS_PER_MONTH;
  const monthExp = monthlyExpenses();
  const threshold = DEBT.reserveMonths * monthExp;
  const bonds = state.debt.bonds.reduce((t, b) => t + b.principal, 0);
  const loans = activeLoans().reduce((t, l) => t + l.principal + l.arrears, 0);
  const cf = cashFlow4w();
  let html = kpis([
    ['Trésorerie', fmt(state.treasury), state.treasury < 0 ? 'neg' : ''],
    ['Solde courant / mois', fmtSigned(currentBalance()), currentBalance() < 0 ? 'neg' : 'pos'],
    ['Besoin de financement / mois', fmtSigned(financingNeed()), financingNeed() < 0 ? 'neg' : 'pos'],
    ['Flux réel (4 sem.)', `${fmtSigned(cf.flow)}${cf.borrowed >= 1 ? ` dont emprunts ${fmtSigned(cf.borrowed)}` : ''}`, cf.flow < 0 ? 'neg' : 'pos'],
    ['Dette', fmt(bonds + loans)],
    ['Réserve privée', fmt(state.debt.reserve)],
    ['Autonomie', autonomyText(autonomyMonths()), autonomyMonths() < 6 ? 'neg' : ''],
    ['PIB (12 mois)', fmt(gdpYear())],
    ['Audit de la monnaie', state.audit && state.audit.rows.some(r => Math.abs(r.gap) > AUDIT.tolerance) ? 'écart' : 'juste', state.audit && state.audit.rows.some(r => Math.abs(r.gap) > AUDIT.tolerance) ? 'neg' : 'pos'],
  ]);
  html += `<h3>Taux et droits</h3><div class="form">Impôt sur les revenus <b>${fmt(state.taxRate * 100)} %</b> · Douane à l’importation <input type="number" min="0" max="${fmt(TRADE_TAX.customsMax * 100)}" step="1" value="${Math.round(customsRate() * 100)}" data-rate="customs" class="small"> % · Dividende des entreprises publiques <input type="number" min="0" max="100" step="5" value="${Math.round(state.dividendRate * 100)}" data-rate="dividend" class="small"> % des bénéfices · Impôt sur les sociétés <input type="number" min="0" max="50" step="1" value="${Math.round(state.corporateTaxRate * 100)}" data-rate="corporate" class="small"> %</div>`;
  const line = (label, v, cls = '') => row(label, `<span class="${cls}">${fmtSigned(v * m)}</span>`);

  // Synthèse
  const pa = weeklyAccounts(); // même base que le solde courant de la barre du haut
  const rec = pa.own + pa.endowment, cur = pa.opex + pa.interest + pa.penalties + pa.loanPaid;
  const capex = (a.works || 0) + (a.imports || 0) + (a.other || 0) + (a.stateBuys || 0) + (a.capital || 0) + (a.advances || 0);
  html += '<h3>Synthèse</h3><table>';
  html += row('Recettes courantes / mois', fmt(rec * m));
  html += row('Dépenses courantes / mois', fmtSigned(-cur * m));
  html += row('<b>Solde courant / mois</b>', `<b>${fmtSigned(currentBalance())}</b>`);
  html += row('Dépenses en capital / mois (4 sem.)', fmtSigned(-capexMonth()));
  html += row('<b>Besoin de financement / mois</b>', `<b>${fmtSigned(financingNeed())}</b>`);
  html += row('Flux de trésorerie réel (4 semaines)', fmtSigned(cf.flow));
  html += row('dont emprunts', fmtSigned(cf.borrowed));
  if (state.arrears > 0.5) html += row('<span class="warn">Arriérés de salaires et de fonctionnement</span>', `<span class="warn">${fmt(state.arrears)}</span>`);
  if (state.penaltiesDue > 0.5) html += row('<span class="warn">Pénalités commerciales dues</span>', `<span class="warn">${fmt(state.penaltiesDue)}</span>`);
  html += '</table>' + note('Solde courant : recettes moins fonctionnement, intérêts, pénalités commerciales et mensualités. Besoin de financement : le solde courant moins les dépenses en capital (chantiers, matériaux, importations, missions et dossiers, capital et avances aux entreprises). Le crédit de trésorerie ne finance que le déficit courant ; les dépenses en capital demandent de la trésorerie, des obligations ou un crédit bilatéral.');

  // Recettes par source
  html += '<h3>Recettes</h3><table>';
  html += line(`Impôt sur les revenus (${fmt(state.taxRate * 100)} %, cases administrées)`, a.tax);
  html += line(`Douane (${fmt(customsRate() * 100)} %)`, a.customs || 0);
  if (a.guarantee) html += line('Douane saisie par un prêteur (garantie)', -a.guarantee, 'warn');
  html += line('Droits de quai (commerçants)', a.quay || 0);
  html += line('Droits à l’exportation', a.exportDuty || 0);
  html += line('Dividendes des entreprises publiques', a.dividends || 0);
  html += line(`Impôt sur les sociétés (${fmt(state.corporateTaxRate * 100)} %)`, a.corporateTax || 0);
  if (a.cartage) html += line('Charroi facturé aux entreprises', a.cartage);
  html += line('Dotation de la commission', a.endowment);
  html += row('<b>Total / mois</b>', `<b>${fmt(rec * m)}</b>`) + '</table>' + note('Montants par mois, d’après la semaine écoulée (dividendes et impôt sur les sociétés lissés sur le mois).');

  // Dépenses par poste
  html += '<h3>Dépenses</h3><table>';
  html += row('<i>Courantes</i>', '');
  for (const id in MINISTRY_OPEX) if (opexConsumed(id)) html += row(`Fonctionnement : ${bureauName(id)}`, fmtSigned(-opexConsumed(id)));
  html += line('Intérêts de la dette', -(a.interest || 0));
  html += line('Pénalités commerciales', -(a.penalties || 0), a.penalties ? 'warn' : '');
  html += line('Mensualités des prêts bilatéraux', -(a.loanPaid || 0));
  html += row('<i>En capital</i>', '');
  html += line('Salaires des chantiers', -(a.works || 0));
  html += line('Achats de matériaux et de vivres', -(a.stateBuys || 0));
  html += line('Importations de l’État (charrettes)', -(a.imports || 0));
  html += line('Prospections, dossiers (payés dans le pays)', -(a.other || 0));
  html += line('Missions et passages subventionnés (payés à l’étranger)', -(a.foreign || 0));
  html += line('Capital et avances aux entreprises', -((a.capital || 0) + (a.advances || 0)));
  if (a.repay) html += line('Remboursement d’obligations', -a.repay);
  html += '</table>' + note('Le fonctionnement des Travaux publics ne compte pas les salaires du corps à l’œuvre sur les chantiers : ils sont imputés aux chantiers.');

  // Dette : encours, échéances, taux
  html += '<h3>Dette</h3>';
  html += state.debt.open
    ? note(`Marché des obligations ouvert : ${fmt(DEBT.maturityYears)} ans à ${fmt(DEBT.ratePerYear * 100)} %, sur la réserve privée.`)
    : `<p>Marché des obligations fermé : il ouvre quand la réserve privée atteint trois mois de dépenses récurrentes. En attendant, crédit de trésorerie (${fmt(DEBT.creditRate * 100)} %, ${fmt(DEBT.creditYears)} an) pour le seul déficit courant.</p>${bar(Math.min(1, state.debt.reserve / (threshold || 1)), `${fmt(state.debt.reserve)} / ${fmt(threshold)}`)}`;
  if (state.debt.bonds.length || (state.loans || []).length) {
    html += '<table class="grid"><tr><th>Dette</th><th>Encours</th><th>Taux</th><th>Mensualité</th><th>Échéance</th><th>État</th></tr>';
    for (const b of state.debt.bonds) html += `<tr><td>${b.kind === 'crédit de trésorerie' ? 'Crédit de trésorerie' : 'Obligations'} du ${shortDate(b.issueDay)}</td><td>${fmt(b.principal)}</td><td>${fmt(b.rate * 100)} %</td><td>—</td><td>${shortDate(b.maturityDay)}</td><td>${b.maturityDay - state.day < 120 ? '<span class="warn">bientôt due</span>' : ''}</td></tr>`;
    for (const l of state.loans || []) {
      const st = l.defaulted ? '<span class="warn">défaut</span>' : l.monthsLeft <= 0 ? 'remboursé' : l.late ? `<span class="warn">${fmt(l.late)} mois de retard (arriérés ${fmt(l.arrears)})${l.stage === 9 ? ', garantie activée' : ''}</span>` : 'à jour';
      html += `<tr><td>Prêt de ${MARKETS[l.lender].name}<br><small>${guaranteeText(l.guarantee)}</small></td><td>${fmt(l.principal)}</td><td>${fmt(l.rate * 100)} %</td><td>${fmt(l.monthly)}</td><td>${shortDate(l.day + Math.round(l.monthsLeft * 30.44) + (state.day - l.day))}</td><td>${st}</td></tr>`;
    }
    html += '</table>';
  } else html += note('Aucune dette.');
  html += note('Un prêt bilatéral s’obtient par une mission « crédit » des Relations extérieures, ou quand un pays vient le proposer. Retards : notification à 1 mois, pénalité à 3, garantie activée à 9, défaut à 18 ; la relation se dégrade à chaque étape.');

  html += gdpHtml();
  html += bopHtml();
  html += projectionHtml();
  html += auditHtml();
  html += capitalPolicyHtml();
  // Entreprises publiques
  const ents = Object.keys(state.enterprises);
  html += '<h3>Entreprises publiques</h3><table class="grid"><tr><th>Entreprise</th><th>Trésorerie</th><th>Avance du Trésor</th><th>Dividendes versés</th></tr>';
  html += `<tr><td>${DISTRIBUTION.name}</td><td>${fmt(state.snd.cash)}</td><td>${fmt(state.snd.advance || 0)}</td><td>${fmt(state.snd.dividends)}</td></tr>`;
  for (const t of ents) { const e = state.enterprises[t]; html += `<tr><td>${ENTERPRISES[t].name}</td><td class="${e.cash < 0 ? 'warn' : ''}">${fmt(e.cash)}</td><td>${fmt(e.advance || 0)}</td><td>${fmt(e.dividends)}</td></tr>`; }
  const entCash = ents.reduce((t, k) => t + state.enterprises[k].cash, 0) + state.snd.cash;
  html += `<tr><td><b>Trésor et entreprises ensemble</b></td><td><b>${fmt(state.treasury + entCash)}</b></td><td></td><td></td></tr></table>`;
  const g = state.gold;
  html += `<p class="note">Or : sorti ${fmt(g.outState + g.outPrivate)} (État ${fmt(g.outState)}, commerçants ${fmt(g.outPrivate)}), entré ${fmt(g.in)} ; balance commerciale ${fmtSigned(g.in - g.outState - g.outPrivate)} depuis 1860.</p>`;

  // Pénalités commerciales, par contrat
  const pen = state.contracts.filter(c => c.penalties);
  html += '<h3>Pénalités commerciales</h3>';
  html += pen.length ? '<table class="grid"><tr><th>Contrat</th><th>Dernier mois</th><th>Depuis la signature</th></tr>'
    + pen.map(c => `<tr><td>${MARKETS[c.partner].name} · ${GOODS[c.good].name.toLowerCase()}</td><td>${fmt(c.lastPenalty || 0)}</td><td>${fmt(c.penalties)}</td></tr>`).join('') + '</table>'
    : note('Aucune pénalité : tous les contrats sont livrés.');

  // Flux de trésorerie des quatre dernières semaines
  const hist = state.history.slice(-4);
  html += '<h3>Flux de trésorerie (4 semaines)</h3>';
  if (hist.length) {
    html += '<table class="grid"><tr><th>Semaine du</th><th>Solde de la semaine</th><th>dont capital</th><th>Emprunts</th><th>Trésorerie en fin</th></tr>';
    for (const r of hist) html += `<tr><td>${shortDate(r.day - 7)}</td><td>${fmtSigned(r.net)}</td><td>${fmtSigned(-(r.capex || 0))}</td><td>${fmtSigned(r.borrowed || 0)}</td><td>${fmt(r.treasury)}</td></tr>`;
    html += '</table>';
  } else html += note('Pas encore de semaine écoulée.');

  // Arrêt des chantiers
  html += '<h3>Arrêt des chantiers</h3>';
  html += `<p>${state.suspended.length ? `<span class="warn">Arrêtés : ${state.suspended.map(bureauName).join(', ')}.</span>` : 'Aucun chantier arrêté.'}</p>`;
  html += note('Quand la trésorerie est vide et que rien ne finance les dépenses en capital, les chantiers s’arrêtent un ministère par semaine, dans cet ordre : ' + STOP_ORDER.map(bureauName).join(', ') + '. Ils reprennent quand la trésorerie couvre un mois de dépenses.');
  return html;
}

// Ventes d'un bien en une ligne (fiche de site, case) : le mois écoulé, l'invendu
function salesBrief(g) {
  const x = salesOf(g), M = Object.keys(x.lastMonth).length ? x.lastMonth : x.month;
  const dom = M.domesticQ || 0, exp = M.exportQ || 0, unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
  return `vendu ${qtyLabel(g, dom + exp)} ${Object.keys(x.lastMonth).length ? 'le mois dernier' : 'ce mois-ci'}${exp > 0.5 ? ` (dont ${qtyLabel(g, exp)} exportés)` : ''}, recette ${fmt((M.domesticV || 0) + (M.exportV || 0))} ; ${qtyLabel(g, unsold)} invendus${x.piling ? ' — le stock s’accumule' : ''}`;
}
const producedGoods = () => [...new Set(Object.values(FACILITIES).map(f => f.output))].filter(g => sellersOf(g).length || state.sales && state.sales[g]);
// Ventes par produit (Commerce) : production, ventes intérieures, exportations par pays, stock, prix obtenu, recettes
function salesTableHtml() {
  const goods = producedGoods();
  if (!goods.length) return '<h3>Ventes par produit</h3>' + note('Aucune production locale pour l’instant.');
  let html = '<h3>Ventes par produit</h3><table class="grid"><tr><th>Produit</th><th>Production (mois)</th><th>Ventes intérieures (mois)</th><th>Exportations (mois)</th><th>Stock invendu</th><th>Prix obtenu</th><th>Recette (semaine)</th><th>Recette (mois)</th></tr>';
  for (const g of goods) {
    const x = salesOf(g), done = Object.keys(x.lastMonth).length > 0, M = done ? x.lastMonth : x.month, W = x.lastWeek;
    const q = (M.domesticQ || 0) + (M.exportQ || 0), v = (M.domesticV || 0) + (M.exportV || 0);
    const to = Object.entries(M.by || {}).map(([c, n]) => `${MARKETS[c] ? MARKETS[c].name : c} ${qtyLabel(g, n)}`).join(', ');
    const unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    html += `<tr><td>${GOODS[g].name}</td><td>${qtyLabel(g, M.prodQ || 0)}</td><td>${qtyLabel(g, M.domesticQ || 0)}</td><td>${qtyLabel(g, M.exportQ || 0)}${to ? `<br><small>${to}</small>` : ''}</td>`
      + `<td class="${x.piling ? 'warn' : ''}">${qtyLabel(g, unsold)}${x.piling ? '<br><small>s’accumule sans se vendre</small>' : ''}</td><td>${q > 0 ? fmt(v / q) + ' / ' + GOODS[g].unit.replace(/s$/, '') : '—'}</td>`
      + `<td>${fmt((W.domesticV || 0) + (W.exportV || 0))}</td><td>${fmt(v)}</td></tr>`;
  }
  html += '</table>' + note('Ventes des producteurs (entreprises publiques et sociétés privées) : à l’intérieur (chantiers de l’État, Société de distribution, entreprises, commerçants) et à l’étranger. Mois écoulé, ou mois en cours avant la première fin de mois. Une alerte s’affiche (et s’inscrit au journal) quand l’invendu monte six semaines de suite sans presque rien vendre.');
  return html;
}
// Audit de la monnaie (Finances) : comptes, entrées et sorties d'or, écarts mois par mois avec leur cause probable
function auditHtml() {
  const A = state.audit;
  if (!A) return '<h3>Audit de la monnaie</h3>' + note('Pas encore d’audit.');
  const acc = moneyAccounts();
  let html = '<h3>Audit de la monnaie</h3>';
  const last = A.rows[0];
  const bad = A.rows.filter(r => Math.abs(r.gap) > AUDIT.tolerance);
  html += `<p>${bad.length ? `<span class="warn">Écart constaté sur ${fmt(bad.length)} mois (cumul ${fmtSigned(A.totalGap)}) : de la monnaie apparaît ou disparaît sans contrepartie. Détail ci-dessous et dans la console.</span>` : `Aucun écart : chaque mois, la somme des comptes = mois précédent + or entré − or sorti${last ? ` (dernier mois contrôlé : ${last.label})` : ''}.`}</p>`;
  html += '<table class="grid"><tr><th>Compte</th><th>Solde</th></tr>' + Object.entries(acc).map(([k, v]) => `<tr><td>${MONEY_LABELS[k]}</td><td class="${v < -0.5 ? 'warn' : ''}">${fmt(v)}</td></tr>`).join('')
    + `<tr><td><b>Monnaie du pays</b></td><td><b>${fmt(moneyTotal())}</b></td></tr></table>`;
  const neg = Object.entries(acc).filter(([, v]) => v < -0.5);
  if (neg.length) html += `<p class="warn">Solde négatif : ${neg.map(([k, v]) => `${MONEY_LABELS[k]} ${fmt(v)}`).join(', ')}. Un solde négatif est une dette envers les autres comptes : il doit être couvert (avance, crédit, arriérés).</p>`;
  html += `<p>Créances entre agents du pays (pas de la monnaie) : obligations et crédit de trésorerie ${fmt(state.debt.bonds.reduce((t, b) => t + b.principal, 0))} · arriérés de l’État ${fmt(state.arrears || 0)} · prêts aux sociétés ${fmt((state.firms || []).reduce((t, x) => t + (x.loan || 0), 0))} · crédit aux commerçants ${fmt(state.traders.loan || 0)} · avances du Trésor ${fmt(Object.values(state.enterprises).reduce((t, e) => t + (e.advance || 0), 0) + (state.snd.advance || 0))}.</p>`;
  const ext = state.ext;
  html += '<table class="grid"><tr><th>Or entré depuis l’ouverture de l’audit</th><th></th><th>Or sorti</th><th></th></tr>';
  const ins = Object.entries(ext.in), outs = Object.entries(ext.out);
  for (let i = 0; i < Math.max(ins.length, outs.length); i++) {
    const a = ins[i], b = outs[i];
    html += `<tr><td>${a ? EXT_LABELS[a[0]] || a[0] : ''}</td><td>${a ? fmt(a[1]) : ''}</td><td>${b ? EXT_LABELS[b[0]] || b[0] : ''}</td><td>${b ? fmt(b[1]) : ''}</td></tr>`;
  }
  html += '</table>';
  if (A.rows.length) {
    html += '<table class="grid"><tr><th>Mois</th><th>Comptes au début</th><th>Or entré</th><th>Or sorti</th><th>Comptes à la fin</th><th>Écart</th><th>Cause probable</th></tr>';
    for (const r of A.rows) html += `<tr><td>${r.label}</td><td>${fmt(r.start)}</td><td>${fmt(r.inflow)}</td><td>${fmt(r.outflow)}</td><td>${fmt(r.end)}</td>`
      + `<td class="${Math.abs(r.gap) > AUDIT.tolerance ? 'warn' : ''}">${fmtSigned(r.gap)}</td><td>${Math.abs(r.gap) > AUDIT.tolerance ? r.steps.slice(0, 3).map(([k, v]) => `${AUDIT_STEPS[k] || k} ${fmtSigned(v)}`).join(' ; ') : '—'}</td></tr>`;
    html += '</table>';
  }
  return html + note('Monnaie du pays : Trésor, entreprises publiques, Société de distribution, sociétés privées, commerçants, ménages (épargne thésaurisée, réserve privée, revenus de la semaine) et propriétaires. Elle ne change que par l’or qui entre (dotation, exportations, prêts étrangers, épargne des immigrants) ou qui sort (importations, mensualités, pénalités, missions, épargne emportée). Les comptes du mois incluent ce que le Trésor a engagé ou gagné sans l’avoir encore réglé.');
}
// PIB et ratios (Finances)
function gdpHtml() {
  const y = gdpYear(), mo = gdpMonth(), pop = totalPopulation(), yi = gdpYear('gdpIncome');
  const debt = publicDebt(), spend = publicSpendingYear();
  const weeks = state.history.filter(r => r.gdp !== undefined).length;
  let html = '<h3>PIB et ratios</h3><table>';
  html += row('PIB du mois (4 dernières semaines)', fmt(mo));
  html += row(`PIB annuel (${weeks >= WEEKS_PER_YEAR ? '12 derniers mois' : `annualisé sur ${fmt(weeks)} semaines`})`, `<b>${fmt(y)}</b>`);
  html += row('PIB par habitant', fmt(pop ? y / pop : 0) + ' par an');
  html += row('Vérification par les revenus', `${fmt(yi)} <small>(écart ${fmtSigned(yi - y)} : salaires dus non payés, ou arriérés payés)</small>`);
  html += row('Dette publique', `${fmt(debt)} · ${y > 0 ? fmt(debt / y * 100) : '—'} % du PIB`);
  html += row('Dépenses publiques (12 mois)', `${fmt(spend)} · ${y > 0 ? fmt(spend / y * 100) : '—'} % du PIB`);
  html += '</table>';
  if (state.gdpParts && state.gdpIncome) {
    const P = state.gdpParts, I = state.gdpIncome, m = WEEKS_PER_MONTH;
    const pk = Object.keys(GDP_PARTS), ik = Object.keys(GDP_INCOME);
    html += '<table class="grid"><tr><th>Par la production (semaine × 4,33)</th><th>Par mois</th><th>Par les revenus</th><th>Par mois</th></tr>';
    for (let i = 0; i < Math.max(pk.length, ik.length); i++) {
      html += `<tr><td>${pk[i] ? GDP_PARTS[pk[i]] : ''}</td><td>${pk[i] ? fmt(P[pk[i]] * m) : ''}</td><td>${ik[i] ? GDP_INCOME[ik[i]] : ''}</td><td>${ik[i] ? fmt(I[ik[i]] * m) : ''}</td></tr>`;
    }
    html += `<tr><td><b>Total</b></td><td><b>${fmt(Object.values(P).reduce((t, v) => t + v, 0) * m)}</b></td><td><b>Total</b></td><td><b>${fmt(Object.values(I).reduce((t, v) => t + v, 0) * m)}</b></td></tr></table>`;
  }
  return html + note('Production : valeur de la production au prix du marché moins les achats d’intrants, de transport et d’outils ; salaires des chantiers ; services publics au coût ; marges ; loyers ; transport privé ; plus douane, droit de sortie et droits de quai. Revenus : salaires réellement reçus, revenu des indépendants (récolte mangée en nature et ventes), excédent des entreprises, marges, loyers et services, impôts sur les produits. Dette publique : obligations, crédit de trésorerie, prêts étrangers, arriérés et pénalités dues.');
}
// Balance des paiements (Finances), tirée des mêmes flux d'or que l'audit de la monnaie : le total est la variation de l'or du pays
const BOP_LINES = [
  ['Exportations', r => r.inK.exports || 0],
  ['Importations', r => -(r.outK.imports || 0)],
  ['Dotation de la commission', r => r.inK.endowment || 0],
  ['Épargne apportée par les immigrants', r => r.inK.immigrants || 0],
  ['Envois des travailleurs sous contrat', r => -(r.outK.remittances || 0)],
  ['Épargne emportée au départ', r => -(r.outK.departures || 0)],
  ['Prêts étrangers reçus', r => r.inK.loans || 0],
  ['Prêts étrangers remboursés', r => -(r.outK.loanPaid || 0)],
  ['Intérêts payés à l’étranger', r => -(r.outK.loanInterest || 0)],
  ['Pénalités et garanties', r => -((r.outK.penalties || 0) + (r.outK.guarantee || 0))],
  ['Missions et passages subventionnés', r => -(r.outK.foreign || 0)],
];
function bopHtml() {
  const rows = ((state.audit || {}).rows || []).filter(r => r.inK).slice(0, 6);
  const acc = moneyAccounts();
  let html = '<h3>Balance des paiements</h3>';
  html += `<p>Or du pays : <b>${fmt(moneyTotal())}</b> — Trésor ${fmt(acc.treasury)} · entreprises publiques ${fmt(acc.enterprises + acc.snd)} · ménages ${fmt(acc.households + acc.owners)} · commerçants ${fmt(acc.traders)} · sociétés privées ${fmt(acc.firms)}.</p>`;
  if (!rows.length) return html + note('Première balance à la fin du premier mois.');
  html += '<table class="grid"><tr><th></th>' + rows.map(r => `<th>${r.label}</th>`).join('') + '</tr>';
  const lines = [...BOP_LINES.slice(0, 2), ['<i>Solde commercial</i>', r => (r.inK.exports || 0) - (r.outK.imports || 0)], ...BOP_LINES.slice(2)];
  for (const [label, f] of lines) {
    if (!rows.some(r => Math.abs(f(r)) >= 0.5) && !label.startsWith('<i>')) continue;
    html += `<tr><td>${label}</td>` + rows.map(r => `<td class="${f(r) < 0 ? 'warn' : ''}">${fmtSigned(f(r))}</td>`).join('') + '</tr>';
  }
  html += '<tr><td><b>Variation de l’or du pays</b></td>' + rows.map(r => `<td><b>${fmtSigned(r.inflow - r.outflow)}</b></td>`).join('') + '</tr>';
  html += '<tr><td><small>Contrôle : variation des comptes</small></td>' + rows.map(r => `<td><small>${fmtSigned(r.end - r.start)}</small></td>`).join('') + '</tr></table>';
  return html + note('Par mois. La douane payée sur les importations reste dans le pays (elle va au Trésor) : seuls la valeur et le fret sortent. La variation de l’or doit égaler la variation des comptes ; sinon, l’audit de la monnaie signale l’écart.');
}
// Or payé à l'étranger pour une unité importée : valeur et fret, sans la douane (qui reste au Trésor)
const goldPrice = g => { const b = bestRoute(g); if (!b) return GOODS[g].importPrice; const q = importQuote(g, 1, b.route); return q.value + q.freight; };
// Délai de retour en or d'un investissement : ce qu'il coûte en importations (matériaux que le pays n'a ni en stock ni en
// production), comparé à ce qu'il rapporte chaque année en exportations ou évite en importations (moins ses intrants importés)
function goldReturn(materials, tpl) {
  let cost = 0;
  for (const [m, q] of Object.entries(materials || {})) {
    const local = physicalStock(m) + localOutput(m) * WEEKS_PER_MONTH * 3;
    cost += Math.max(0, q - local) * goldPrice(m);
  }
  const fac = tpl && tpl.effect && tpl.effect.facility;
  if (!fac) return { cost, gain: 0, years: null, text: `coût en or ≈ ${fmt(cost)} ; ne rapporte pas d’or directement` };
  const def = FACILITIES[fac], g = def.output;
  const out = siteOutputMonth(def);
  const unit = GOODS[g].exportOnly ? GOODS[g].importPrice : goldPrice(g); // exporté au prix mondial, ou importation évitée
  const crew = Object.values(def.start).reduce((s, n) => s + n, 0);
  let inputs = crew * ENTERPRISE.toolWearPerWorkerMonth * goldPrice('tools');
  for (const [gi, per] of Object.entries(inputsOf(def))) if (!GOODS[gi].localOnly && localOutput(gi) * WEEKS_PER_MONTH < out * per) inputs += out * per * goldPrice(gi);
  const gain = (out * unit - inputs) * 12;
  const years = gain > 0 ? cost / gain : null;
  const how = GOODS[g].exportOnly ? 'en exportations' : 'en importations évitées';
  return { cost, gain, years, text: `coût en or ≈ ${fmt(cost)} ; rapporte ≈ ${fmt(gain)} par an ${how} ; retour en or ${years === null ? 'jamais' : years < 0.1 ? 'immédiat' : `en ${years < 10 ? years.toFixed(1).replace('.', ',') : fmt(years)} an${years >= 2 ? 's' : ''}`}` };
}

// Projection sur cinq ans (Finances)
function projectionHtml() {
  const P = budgetProjection();
  const m = autonomyMonths();
  let html = `<h3>Projection sur 5 ans</h3><p>Autonomie de trésorerie : <b>${autonomyText(m)}</b> (trésorerie ${fmt(state.treasury)} ÷ besoin de financement ${fmtSigned(financingNeed())} par mois). `
    + (P.trouble ? `<span class="warn">Si rien ne change, la trésorerie serait épuisée en ${P.trouble}.</span>` : 'Si rien ne change, la trésorerie tient sur les cinq ans.') + '</p>';
  html += '<table class="grid"><tr><th>Année</th><th>Recettes propres</th><th>Dotation</th><th>Fonctionnement et intérêts</th><th>Investissements engagés</th><th>Échéances de dette</th><th>Solde</th><th>Trésorerie en fin d’année</th></tr>';
  for (const r of P.rows) html += `<tr><td>${r.year}${r === P.rows[0] ? ' <small>(reste de l’année)</small>' : ''}</td><td>${fmt(r.own)}</td><td>${fmt(r.endowment)}</td><td>${fmtSigned(-r.opex)}</td><td>${fmtSigned(-r.invest)}</td><td>${fmtSigned(-r.debt)}</td>`
    + `<td class="${r.balance < 0 ? 'warn' : ''}">${fmtSigned(r.balance)}</td><td class="${r.cash < 0 ? 'warn' : ''}">${fmt(r.cash)}</td></tr>`;
  html += '</table>';
  return html + note('Hypothèses : recettes propres et fonctionnement au rythme de la semaine écoulée ; dotation selon le calendrier de la commission (' + ENDOWMENT.map(e => `${fmt(e.amount)} jusqu’à l’an ${e.upToYear}`).join(', ') + ', puis rien) ; investissements engagés : le reste à payer des chantiers publics en cours, réparti jusqu’à leur fin prévue ; échéances : obligations, crédit de trésorerie et mensualités des prêts étrangers. Les nouveaux chantiers, emprunts et réformes n’y sont pas.');
}
// Politique du capital des entreprises publiques (Finances) : dividende, réserve de sécurité, agrandissements automatiques
function capitalPolicyHtml() {
  const ents = Object.keys(state.enterprises);
  const entCash = ents.reduce((t, k) => t + state.enterprises[k].cash, 0) + state.snd.cash;
  let html = '<h3>Politique du capital</h3>';
  html += `<div class="form">Dividende <input type="number" min="0" max="100" step="5" value="${Math.round(state.dividendRate * 100)}" data-rate="dividend" class="small"> % des bénéfices du mois · Réserve de sécurité <input type="number" min="0" max="24" step="1" value="${entReserveMonths()}" data-rate="entReserve" class="small"> mois de salaires</div>`;
  html += `<table class="grid"><tr><th>Trésor</th><th>Entreprises publiques (Société comprise)</th><th>Ensemble</th></tr><tr><td>${fmt(state.treasury)}</td><td>${fmt(entCash)}</td><td><b>${fmt(state.treasury + entCash)}</b></td></tr></table>`;
  if (ents.length) {
    html += '<table class="grid"><tr><th>Entreprise</th><th>Trésorerie</th><th>Réserve de sécurité</th><th>Disponible pour investir</th><th>Marge (3 derniers mois)</th><th>Agrandissement automatique</th></tr>';
    for (const t of ents) {
      const e = state.enterprises[t], res = entSafetyReserve(t);
      const busy = state.projects.find(p => p.entType === t && p.status === 'active');
      html += `<tr><td>${ENTERPRISES[t].name}</td><td>${fmt(e.cash)}</td><td>${fmt(res)}</td><td>${fmt(Math.max(0, e.cash - res))}</td><td>${(e.marginHist || []).slice(0, 3).map(v => fmtSigned(v)).join(' · ') || '—'}</td>`
        + `<td>${busy ? `en chantier : ${busy.name} (${fmt(busy.progress * 100)} %)` : e.investWhy ? `<small>${e.investWhy}</small>` : 'possible au prochain mois'}</td></tr>`;
    }
    html += '</table>';
  }
  return html + note(`Chaque mois, chaque entreprise publique verse le dividende au Trésor, garde sa réserve de sécurité, et le reste de ses bénéfices finance automatiquement l’agrandissement d’un site, aux mêmes conditions que le privé : marge positive depuis ${fmt(ENTERPRISE.investMonths)} mois, invendu sous ${fmt(ENTERPRISE.maxStockMonths)} mois de production, actifs libres pour les nouveaux postes, matériaux présents dans le pays. L’agrandissement reste un chantier : l’entreprise achète les matériaux et embauche elle-même.`);
}
// Friches (Économie)
function frichesHtml() {
  const list = friches();
  let html = '<h3>Friches</h3>';
  if (!list.length) return html + note('Aucune friche. Quand une société privée fait faillite, son site devient une friche : ses ouvriers retournent au marché du travail, ses stocks sont rachetés à prix réduit, et la case n’est plus bloquée.');
  html += '<table class="grid"><tr><th>Site</th><th>Société en faillite</th><th>Depuis</th><th>Ruine le</th><th>Reprise</th><th>Démolition</th></tr>';
  for (const f of list) {
    html += `<tr><td>${facilityName(f)}</td><td>${f.ruin.firmName}</td><td>${shortDate(f.ruin.since)}</td><td>${shortDate(f.ruin.since + Math.round(FRICHE.decayMonths * 30.44))}</td>`
      + `<td>${button('friche-takeover', `Reprendre en régie (${fmt(takeoverPrice(f))})`, `data-id="${f.id}"`)}</td><td>${button('friche-demolish', `Démolir (${fmt(FRICHE.demolishCost)})`, `data-id="${f.id}"`)}</td></tr>`;
  }
  return html + '</table>' + note(`Reprise à ${fmt(FRICHE.takeoverShare * 100)} % du coût de construction d’origine, versés aux créanciers (l’épargne) ; un investisseur privé reprend d’abord une friche du type qu’il cherche. Sans repreneur, la friche tombe en ruine au bout de ${fmt(FRICHE.decayMonths)} mois et la case se libère.`);
}

// Coût de revient local d'un bien, d'après les paramètres des sites (effectif de départ, intrants produits sur place quand
// une chaîne locale existe dans le jeu) : salaires + usure des outils + intrants, par unité produite. Pas de marge.
function designUnitCost(g, chain = true, seen = new Set()) {
  const type = Object.keys(FACILITIES).find(k => FACILITIES[k].output === g);
  if (!type || seen.has(g)) return marketPrice(g);
  seen.add(g);
  const def = FACILITIES[type], out = siteOutputMonth(def);
  const crew = Object.values(def.start).reduce((t, n) => t + n, 0);
  const wages = Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0);
  const tools = crew * ENTERPRISE.toolWearPerWorkerMonth * marketPrice('tools');
  let inputs = 0;
  for (const [gi, per] of Object.entries(inputsOf(def))) inputs += per * (chain ? designUnitCost(gi, true, new Set(seen)) : marketPrice(gi));
  return (wages + tools) / out + inputs;
}
// Le nord : le poste frontière s'il existe, sinon la case de terre la plus au nord sur l'axe du col
function northCell() {
  if (borderDepot()) return cellOf(borderDepot());
  return state.cells.filter(c => isLandCell(c) && isFinite(travelDays(homeCell(), c))).sort((a, b) => a.y - b.y || Math.abs(a.x - state.landing.x) - Math.abs(b.x - state.landing.x))[0];
}
const LAND_RATE = 0.7; // transport terrestre de référence : par tonne et par km
const kmCells = (a, b) => travelDays(a, b) * WALK_KM_PER_DAY;
function costReport() {
  const port = cellOf(portDepot()), north = northCell();
  const ironCell = state.cells.find(c => c.found === 'iron') || state.cells.filter(c => c.deposit === 'iron').sort((a, b) => b.alt - a.alt)[0];
  const kmPN = kmCells(port, north), kmMN = ironCell ? kmCells(ironCell, north) : kmPN, kmMP = ironCell ? kmCells(ironCell, port) : 0;
  const rows = [];
  const add = (label, g, local, from) => {
    const t = GOODS[g].tons, imp = marketPrice(g);
    const kmLocalNorth = from === 'mine' ? kmMN : kmPN, kmLocalPort = from === 'mine' ? kmMP : 0;
    rows.push({ label, g, local, importPort: imp, importNorth: imp + t * kmPN * LAND_RATE, localPort: local + t * kmLocalPort * LAND_RATE, localNorth: local + t * kmLocalNorth * LAND_RATE });
  };
  add('Charbon de bois (lisière de forêt)', 'charcoal', designUnitCost('charcoal'), 'mine');
  add('Minerai de fer (à la mine)', 'ironOre', designUnitCost('ironOre'), 'mine');
  add('Fer en barre, filière locale (bas fourneau près de la mine)', 'iron', designUnitCost('iron'), 'mine');
  add('Outils, forge avec du fer local', 'tools', designUnitCost('tools'), 'port');
  add('Outils, forge avec du fer importé', 'tools', (() => { const def = FACILITIES.toolworks, out = siteOutputMonth(def); const w = Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0) + Object.values(def.start).reduce((t, n) => t + n, 0) * ENTERPRISE.toolWearPerWorkerMonth * marketPrice('tools'); return w / out + def.inputs.iron * marketPrice('iron') + def.inputs.charcoal * designUnitCost('charcoal'); })(), 'port');
  add('Briques (briqueterie près de l’argile)', 'bricks', designUnitCost('bricks'), 'port');
  // Le bas fourneau : d'où vient le coût
  const bl = FACILITIES.bloomery, out = siteOutputMonth(bl);
  const parts = { labor: Object.entries(bl.start).reduce((t, [q, n]) => t + n * WAGES[q], 0) / out, ore: bl.inputs.ironOre * designUnitCost('ironOre'), charcoal: bl.inputs.charcoal * designUnitCost('charcoal') };
  return { rows, kmPN, kmMN, north, ironCell, parts };
}
function costReportHtml() {
  const R = costReport();
  let html = `<h3>Coûts de production comparés</h3><table class="grid"><tr><th>Bien (unité)</th><th>Coût local</th><th>Local rendu au port</th><th>Local rendu au nord</th><th>Importé, au port</th><th>Importé, rendu au nord</th></tr>`;
  for (const r of R.rows) {
    const better = r.localNorth < r.importNorth;
    html += `<tr><td>${r.label} <small>(${GOODS[r.g].unit.replace(/s$/, '')})</small></td><td>${fmt(r.local)}</td><td>${fmt(r.localPort)}</td><td class="${better ? '' : 'warn'}">${fmt(r.localNorth)}</td><td>${GOODS[r.g].localOnly ? '<small>ne s’importe pas</small>' : fmt(r.importPort)}</td><td>${GOODS[r.g].localOnly ? '—' : fmt(r.importNorth)}</td></tr>`;
  }
  html += '</table>';
  html += `<p>Au bas fourneau, une tonne de fer coûte ${fmt(R.parts.labor)} de main-d’œuvre, ${fmt(R.parts.ore)} de minerai et ${fmt(R.parts.charcoal)} de charbon de bois (6 t, soit 36 t de bois coupé et 6 mois d’ouvrier charbonnier).</p>`;
  html += note(`Coût local : salaires de l’effectif de départ, usure des outils et intrants (eux-mêmes au coût local quand la chaîne existe), sans marge. Importé : prix du marché au port (prix mondial, fret, douane). Transport terrestre de référence : 0,7 par tonne et par km ; port → nord ${fmt(R.kmPN)} km${R.ironCell ? `, gisement de fer ${cellName(R.ironCell)} → nord ${fmt(R.kmMN)} km` : ''}. Chiffres non retouchés : si le fer local n’est compétitif que loin des ports, ou pas du tout, c’est ce que disent les paramètres.`);
  return html;
}
const hintsText = c => Object.entries(c.hints || {}).sort((a, b) => hintRank[b[1]] - hintRank[a[1]]).map(([t, l]) => `${DEPOSITS[t].toLowerCase()} ${HINT_NAMES[l]}`).join(', ');

// Logement (Intérieur)
function housingHtml() {
  const hs = housingState(), W = state.housingWk || {}, M = state.lastHousingMonth || state.housingMonth || {};
  const placesT = Object.values(state.places || {}).reduce((t, n) => t + n, 0);
  let html = '<h3>Logement</h3><table>';
  html += row('Places bâties (bois)', fmt(placesT));
  html += row('Logés en camp', fmt(hs.capacity - placesT));
  html += row('Population', fmt(hs.pop));
  html += row('Habitat précaire', `<span class="${hs.total > 0 ? 'warn' : ''}">${fmt(hs.total)}</span>`);
  html += row('Bâties la semaine dernière', `${fmt(W.built || 0)} places (${fmt(W.cost || 0)})`);
  html += row(`Mois ${state.lastHousingMonth ? 'écoulé' : 'en cours'}`, `${fmt(M.built || 0)} places bâties, ${fmt(M.cost || 0)} de bois achetés${M.decayed >= 0.5 ? `, ${fmt(M.decayed)} places dégradées` : ''}`);
  html += row('Entretien (par mois)', `${fmt((W.upkeep || 0) * WEEKS_PER_MONTH)} places refaites (${fmt((W.upkeepCost || 0) * WEEKS_PER_MONTH)})`);
  html += row('Coût d’une place', `${fmt(placeCost())} (${Object.entries(HOUSING.perPlace).map(([g, q]) => `${fmt(q * 1000)} kg ${ofGood(g)}`).join(' et ')})`);
  if (W.why) html += row('Blocage', `<span class="warn">${W.why}</span>`);
  html += '</table>';
  const cells = state.cells.filter(c => c.pop > 0 || placesAt(c) > 0);
  if (cells.length) html += '<table class="grid"><tr><th>Case</th><th>Habitants</th><th>Places</th><th>Lots</th><th>État présent</th></tr>'
    + cells.map(c => `<tr><td>${cellName(c)}${townAt(c) ? ' · ' + townAt(c).name : isCapital(c) ? ' · capitale' : c.hamlet ? ' · hameau' : ''}</td><td>${fmt(c.pop)}</td><td>${fmt(placesAt(c))}</td><td>${fmt(lotsAt(c))}</td><td>${statePresent(c) ? 'oui' : '<span class="warn">non</span>'}</td></tr>`).join('') + '</table>';
  const ports = allPorts().filter(P => QUAY_SHEDS[portLevel(P)]);
  if (ports.length) html += `<p>Zone du quai : ${ports.map(P => `${depotById(P.depotId).name} ${fmt(QUAY_SHEDS[portLevel(P)])} t de bois scié par mois${P.shedShort ? ' <span class="warn">(abris délabrés : quai à ' + fmt(QUAY_SHEDS.shortQuay * 100) + ' %)</span>' : ''}`).join(' ; ')} (Commerce).</p>`;
  return html + note(`Chaque habitant a besoin d’une place. Les ménages bâtissent en bois sur leur épargne (celle de la semaine et ${fmt(HOUSING.reserveShareWeek * 100)} % de la réserve privée au plus), jusqu’à ${fmt(HOUSING.maxPlacesPerWeek)} places par semaine, là où l’État est présent (bâtiment public ou couverture) et dans la limite des lots (capitale ${fmt(HOUSING.capitalLots)}, bourg ${fmt(TOWN.housing)}, ailleurs ${fmt(HOUSING.unplannedLots)}). Le bois vient des entrepôts à moins de ${fmt(HOUSING.reachCartDays)} jours de charrette ; l’entretien refait ${fmt(HOUSING.upkeepYear * 100)} % du stock par an. Sans épargne ou sans bois : habitat précaire.`);
}

// Commission : cahier des charges du mandat et socle obligatoire
const ordinaryCoverage = () => { const a = weeklyAccounts(); return a.opex > 0 ? a.own / a.opex : 1; }; // recettes propres / budget ordinaire
const mandateDeadline = year => `1er janvier ${START.year + year}`;

function commissionSummary() {
  const year = mandateYear();
  let html = kpis([
    ['Année du mandat', `${fmt(year)} sur 25`],
    ['Dotation', `${fmt(currentEndowment())} / an`],
    ['Recettes propres / budget ordinaire', fmt(ordinaryCoverage() * 100) + ' %', ordinaryCoverage() < 0.7 ? 'neg' : 'pos'],
    ['Socle obligatoire', `${fmt(FOUNDATION.filter(foundationDone).length)} sur ${fmt(FOUNDATION.length)}`],
  ]);
  html += '<div class="cols"><div><h3>Socle obligatoire</h3><table class="grid"><tr><th>Projet</th><th>État</th><th>Avancement</th></tr>';
  for (const type of FOUNDATION) {
    const p = topProjects().find(x => x.type === type);
    html += `<tr><td>${p ? `<a href="#" data-action="open-project" data-id="${p.id}">${PROJECTS[type].name}</a>` : PROJECTS[type].name}</td><td>${p ? statusText(p) : 'pas lancé'}</td><td>${p && p.status !== 'draft' ? fmt(p.progress * 100) + ' %' : ''}</td></tr>`;
  }
  html += '</table>' + note('Les projets du socle se lancent depuis « Chantiers », en haut du menu.') + '</div>';
  html += '<div><h3>Cahier des charges (1860-1885)</h3><table class="grid"><tr><th>Échéance</th><th>Obligation</th><th>État</th></tr>';
  for (const o of MANDATE) {
    let st = '<small>hors prototype</small>';
    if (o.check === 'outpost') st = foundationDone('outpost') ? '<b class="pos">fait</b>' : year > o.year ? '<span class="warn">en retard</span>' : `à faire avant le ${mandateDeadline(o.year)}`;
    if (o.offices) st = o.offices.every(t => state.offices.some(x => x.type === t)) ? '<b class="pos">fait</b>' : 'ouverture automatique à l’échéance';
    if (o.check === 'ownRevenue') st = `${fmt(ordinaryCoverage() * 100)} % aujourd’hui (objectif 70 % au ${mandateDeadline(o.year)})`;
    html += `<tr><td>${o.when}</td><td>${o.what}</td><td>${st}</td></tr>`;
  }
  html += '</table>' + note('Sanctions en cas de manquement : avertissement, réduction de la dotation de 25 %, commissaire résident, destitution.') + '</div></div>';
  return html;
}

// Économie : stratégie et grands choix
function economySummary() {
  const a = weeklyAccounts();
  const own = a.own / (a.own + a.endowment || 1);
  const hh = state.hh;
  let html = kpis([
    ['Recettes propres', fmt(own * 100) + ' % des recettes'],
    ['Exploitations', fmt(state.facilities.length)],
    ['Marge réalisée des entreprises', fmtSigned(enterprisesMarginWeek() * WEEKS_PER_MONTH) + ' / mois', enterprisesMarginWeek() < 0 ? 'neg' : 'pos'],
    ['Revenu des ménages', hh ? fmt(hh.income * WEEKS_PER_MONTH) + ' / mois' : '—'],
    ['Couverture alimentaire', hh ? fmt(hh.coverage * 100) + ' %' : '—', hh && hh.coverage < 0.9 ? 'neg' : ''],
  ]);

  // Entreprises publiques : comptes (par mois, d'après la semaine écoulée ; et en cumul)
  const types = Object.keys(ENTERPRISES).filter(t => state.enterprises[t]);
  if (types.length) {
    const m = WEEKS_PER_MONTH;
    html += '<h3>Entreprises publiques</h3><table class="grid"><tr><th>Entreprise</th><th>Sites · ouvriers</th><th>Production / mois</th><th>Valeur produite</th><th>Ventes encaissées</th><th>Salaires</th><th>Intrants</th><th>Transport</th><th>Usure des outils</th><th>Marge réalisée</th><th>Stock invendu</th><th>Trésorerie</th><th>Dividendes versés</th></tr>';
    const tot = { valued: 0, sales: 0, wages: 0, inputs: 0, transport: 0, wear: 0, unsold: 0, cash: 0, div: 0 };
    for (const t of types) {
      const e = enterpriseAccounts(t);
      const w = e.week, mg = margin(w);
      for (const k of ['valued', 'sales', 'wages', 'inputs', 'transport', 'wear']) tot[k] += w[k];
      tot.unsold += e.unsoldValue; tot.cash += e.ent.cash; tot.div += e.ent.dividends;
      html += `<tr><td><a href="#" data-action="open-enterprise" data-type="${t}"><b>${ENTERPRISES[t].name}</b></a>${e.ent.advance > 0 ? `<br><small class="warn">avance du Trésor : ${fmt(e.ent.advance)}</small>` : ''}</td><td>${fmt(e.sites.length)} · ${fmt(e.workers.N)} N${e.workers.Q ? ' ' + fmt(e.workers.Q) + ' Q' : ''}</td>`
        + `<td>${cargo(FACILITIES[t].output, w.output * m)}</td><td><small>${fmt(w.valued * m)}</small></td><td>${fmt(w.sales * m)}</td>`
        + `<td>${fmtSigned(-w.wages * m)}</td><td>${fmtSigned(-w.inputs * m)}</td><td>${fmtSigned(-w.transport * m)}</td><td>${fmtSigned(-w.wear * m)}</td>`
        + `<td class="${mg < 0 ? 'warn' : ''}"><b>${fmtSigned(mg * m)}</b><br><small>cumul ${fmtSigned(margin(e.cum))}</small></td>`
        + `<td>${cargo(FACILITIES[t].output, e.unsold)}<br><small>${fmt(e.unsoldValue)}</small></td><td class="${e.ent.cash < 0 ? 'warn' : ''}">${fmt(e.ent.cash)}</td><td>${fmt(e.ent.dividends)}</td></tr>`;
    }
    const tm = tot.sales - tot.wages - tot.inputs - tot.transport - tot.wear;
    html += `<tr><td><b>Total</b></td><td></td><td></td><td><small>${fmt(tot.valued * m)}</small></td><td><b>${fmt(tot.sales * m)}</b></td><td>${fmtSigned(-tot.wages * m)}</td><td>${fmtSigned(-tot.inputs * m)}</td><td>${fmtSigned(-tot.transport * m)}</td><td>${fmtSigned(-tot.wear * m)}</td><td><b>${fmtSigned(tm * m)}</b></td><td>${fmt(tot.unsold)}</td><td><b>${fmt(tot.cash)}</b></td><td>${fmt(tot.div)}</td></tr></table>`;
    html += note('Montants par mois, d’après la semaine écoulée. La valeur produite (théorique, au prix du marché) n’est pas un revenu : seules comptent les ventes encaissées, à l’État quand ses chantiers prennent le stock, aux commerçants, à l’export. Le stock invendu reste à l’entreprise. Les salaires sont payés sur sa trésorerie ; à court, le Trésor lui fait une avance, remboursée sur ses ventes. Une part des bénéfices du mois remonte au Trésor (réglage aux Finances), une fois l’avance remboursée. Entre entreprises publiques, les intrants se cèdent au coût de revient plus 12 %.');
  }

  // Bilan des ressources : d'où vient chaque bien et où il va (moyenne des quatre dernières semaines, par mois)
  const hist = state.goodsHist || [];
  if (hist.length) {
    const m = WEEKS_PER_MONTH / hist.length;
    const avg = (g, k) => hist.reduce((t, w) => t + ((w[g] || {})[k] || 0), 0) * m;
    html += '<h3>Bilan des ressources (par mois)</h3><table class="grid"><tr><th>Bien</th><th>Production</th><th>Consommation intermédiaire</th><th>Chantiers et camps</th><th>Ménages</th><th>Importé (État · commerçants)</th><th>Exporté</th><th>Production − consommation</th><th>Stock</th></tr>';
    for (const g of stockGoods().filter(x => !GOODS[x].well)) {
      const prod = avg(g, 'prod') + avg(g, 'indep');
      const inter = avg(g, 'inputs'), site = avg(g, 'state') + avg(g, 'private'), hh = avg(g, 'households');
      const impS = avg(g, 'importState'), impP = avg(g, 'importPrivate'), exp = avg(g, 'export');
      if (prod + inter + site + hh + impS + impP + exp < 0.05) continue;
      const bal = prod - inter - site - hh - exp;
      const stock = nationalStock(g) + (state.market.stock[g] || 0);
      html += `<tr><td>${GOODS[g].name} <small>(${GOODS[g].unit})</small></td><td>${fmt(prod)}${avg(g, 'indep') >= 0.5 ? ` <small>(dont indépendants ${fmt(avg(g, 'indep'))})</small>` : ''}</td><td>${fmt(inter)}</td><td>${fmt(site)}</td><td>${fmt(hh)}</td>`
        + `<td>${fmt(impS)} · ${fmt(impP)}</td><td>${fmt(exp)}</td><td class="${bal < -0.5 ? 'warn' : bal > 0.5 ? 'pos' : ''}">${fmtSigned(bal)}</td><td>${fmt(stock)}</td></tr>`;
    }
    html += '</table>' + note('Production − consommation : positif, le pays a de quoi exporter (il faut un contrat, par une mission) ; négatif, il importe. Les contrats d’export puisent dans tous les entrepôts, réserves comprises, et la logistique achemine le volume du mois au port ou au poste frontière. Quand la population grandit, sa consommation absorbe d’abord la production.');
  }

  // Prix du marché intérieur : parité importation
  html += '<h3>Prix du marché (au port)</h3><table class="grid"><tr><th>Bien</th><th>Prix mondial</th><th>Meilleure route</th><th>Fret</th><th>Douane</th><th>Prix du marché</th></tr>';
  for (const g of stockGoods().filter(x => !GOODS[x].exportOnly)) {
    const b = bestRoute(g);
    if (!b) continue;
    const cif = cifAt(b.route, g);
    html += `<tr><td>${GOODS[g].name} <small>(${GOODS[g].unit === 't' ? 'la t' : 'la caisse'})</small></td><td>${fmt(GOODS[g].importPrice * sellsAt(b.route, g))}</td><td>${ROUTES[b.route].name}</td><td>${fmt(ROUTES[b.route].freightPerTon * GOODS[g].tons)}</td><td>${fmt(cif * customsRate())}</td><td><b>${fmt(b.cost)}</b></td></tr>`;
  }
  html += '</table>' + note(`Les entreprises publiques vendent à ce prix au port ; elles paient le transport jusque-là (${fmt(LAND.costPerTonKm)} par tonne et par km). Un site mal relié au port peut donc perdre de l’argent.`);

  // Ménages et commerçants
  if (hh) {
    const m = WEEKS_PER_MONTH;
    html += '<div class="cols"><div><h3>Ménages</h3><table>';
    html += row('Actifs', `${fmt(hh.actives)} dont ${fmt(hh.employed)} salariés et ${fmt(hh.independents)} indépendants`);
    html += row('Salaires reçus', fmt(hh.wages * m) + ' / mois');
    html += row('Revenu des indépendants', fmt(hh.independent * m) + ' / mois');
    html += row('Loyers, charroi et marges', fmt(hh.profits * m) + ' / mois');
    html += row('Impôt payé', fmtSigned(-hh.tax * m) + ' / mois');
    html += '</table><h3>Panier (par mois)</h3><table>';
    for (const [k, label] of [['rent', 'Loyer'], ['food', 'Alimentation'], ['energy', 'Énergie (bois de chauffe)'], ['goods', 'Vêtements, savon, divers'], ['mobility', 'Mobilité'], ['savings', 'Épargne']]) {
      html += row(label, fmt(hh.spent[k] * m) + (hh.disposable > 0 ? ` <small>(${fmt(hh.spent[k] / hh.disposable * 100)} %)</small>` : ''));
    }
    html += '</table>';
    if (hh.cuts.mobility + hh.cuts.energy > 0.5) html += `<p class="warn">Revenu trop juste : ${fmt((hh.cuts.mobility + hh.cuts.energy) * m)} par mois pris sur la mobilité et l’énergie pour manger.</p>`;
    html += '</div><div><h3>Alimentation</h3><table>';
    html += row('Besoin', `${fmt(hh.needT * m)} t / mois`);
    html += row('Vivres des indépendants', `${fmt(hh.supply.indepT * m)} t`);
    html += row('Fermes publiques', `${fmt(hh.supply.farmT * m)} t`);
    html += row('Pêcheries', `${fmt((hh.supply.fishT || 0) * m)} t de poisson`);
    html += row('Importées par les commerçants', `${fmt(hh.supply.importT * m)} t`);
    html += row('<b>Couverture</b>', `<b>${fmt(hh.coverage * 100)} %</b>`);
    html += '</table><h3>Commerçants</h3><table>';
    html += row('Ventes', fmt(hh.traderSales * m) + ' / mois');
    html += row(`Marge (${fmt(TRADERS.margin * 100)} %)`, fmt(hh.traderMargin * m) + ' / mois');
    html += row('Stock', ['food', 'consumerGoods'].map(g => cargo(g, state.market.stock[g] || 0)).join(', '));
    html += '</table>' + note('Les commerçants achètent aux entreprises publiques au prix du marché et importent le reste en payant la douane ; leur marge est un revenu privé, imposable.') + '</div></div>';
  }
  html += '<h3>Sites de production</h3>';
  if (state.facilities.length) html += '<ul class="list">' + Object.keys(ENTERPRISES).filter(t => publicSites(t).length).map(t => {
    const sites = publicSites(t);
    const blocked = sites.filter(f => f.blockers.length).length;
    return `<li><a href="#" data-action="open-enterprise" data-type="${t}"><b>${ENTERPRISES[t].name}</b></a> · ${fmt(sites.length)} site${sites.length > 1 ? 's' : ''}${blocked ? ` · <span class="warn">${fmt(blocked)} bloqué${blocked > 1 ? 's' : ''}</span>` : ''}</li>`;
  }).join('') + '</ul>' + note('Ouvrez une entreprise pour régler les effectifs de ses sites et les agrandir.');
  if (!state.facilities.length) html += note('Aucune exploitation. On les lance depuis « Chantiers » : exploitation forestière sur une case boisée, carrière sur un gisement de calcaire reconnu, palmeraie sur une case à palmiers, fosse de sciage n’importe où (près de la forêt, c’est mieux).');

  // Secteur privé : sociétés financées par l'épargne
  html += frichesHtml();
  html += '<h3>Secteur privé</h3>';
  const sig = privateSignals();
  if (state.firms.length) {
    const m = WEEKS_PER_MONTH;
    html += '<table class="grid"><tr><th>Société</th><th>État</th><th>Production / mois</th><th>Marge / mois</th><th>Prêt restant</th><th>Trésorerie</th><th>Impôt payé</th><th>Versé aux propriétaires</th></tr>';
    for (const x of state.firms) {
      const f = x.facilityId ? facilityById(x.facilityId) : null;
      const proj = state.projects.find(p => p.firmId === x.id && p.status === 'active');
      const st = x.closed ? '<span class="warn">en faillite</span>' : proj ? `chantier ${fmt(proj.progress * 100)} %` : f ? (f.blockers.length ? `<span class="warn">${f.blockers[0]}</span>` : 'en activité') : '—';
      html += `<tr><td><b>${x.name}</b></td><td>${st}</td><td>${f ? cargo(FACILITIES[x.type].output, x.week.output * m) : '—'}</td><td>${fmtSigned(margin(x.week) * m)}</td><td>${fmt(x.loan)}</td><td>${fmt(x.cash)}</td><td>${fmt(x.taxPaid || 0)}</td><td>${fmt(x.paidOut || 0)}</td></tr>`;
    }
    html += '</table>';
  }
  html += note(`Un investisseur emprunte à l’épargne (réserve privée : ${fmt(state.debt.reserve)}) quand une demande n’est pas servie par la production locale et que l’épargne garde au moins un mois de dépenses de l’État ; il bâtit, embauche, paie l’impôt sur les sociétés (${fmt(state.corporateTaxRate * 100)} %), rembourse son prêt et verse le reste à ses propriétaires. Demande non servie ce mois : `
    + PRIVATE.types.map(t => `${FACILITIES[t].name.toLowerCase()} ${fmt(sig[t] || 0)}`).join(', ') + '.');

  const known = state.cells.filter(c => c.found);
  const hinted = state.cells.filter(c => !c.found && c.hints && Object.values(c.hints).some(l => l !== 'weak'));
  html += '<div class="cols"><div><h3>Gisements reconnus</h3>' + (known.length ? '<ul class="list">' + known.map(c => `<li>${DEPOSITS[c.found]} en ${cellName(c)} (${DEPOSIT_SIZES[c.foundSize || 'medium'].name})</li>`).join('') + '</ul>' : note(`Aucun confirmé. Cliquez une case : une reconnaissance (zone de 3 × 3 cases, ${fmt(SURVEY.recon.cost)}, un mois, 1 T et 4 N) donne des indices ; une étude détaillée (3 000 à 5 000, 2 à 3 mois, un géologue D) confirme. Le calcaire affleure sur le dos d’âne côtier, l’argile dans la plaine du fleuve, le fer dans la chaîne de montagnes.`));
  if (hinted.length) html += '<h3>Indices</h3><ul class="list">' + hinted.map(c => `<li>${cellName(c)} : ${hintsText(c)}</li>`).join('') + '</ul>';
  html += '</div><div><h3>Prospections en cours</h3>' + (state.surveys.length ? '<ul class="list">' + state.surveys.map(s => `<li>${s.kind === 'recon' ? 'Reconnaissance autour de' : 'Étude détaillée en'} ${cellName(s)} · résultat le ${shortDate(s.doneDay)}</li>`).join('') + '</ul>' : note('Aucune.')) + '</div></div>';
  html += costReportHtml();
  html += note('Le cahier des charges exige des recettes propres couvrant 70 % du budget ordinaire en l’an 10.');
  return html;
}

// ---------- Fiche d'une entreprise publique : ses comptes, ses sites, leurs effectifs et leurs agrandissements ----------
function expandCell(f) {
  const lvl = f.level || 1;
  const busy = state.projects.find(p => p.type === 'expand' && p.facilityId === f.id && p.status === 'active');
  if (busy) return `${fmt(lvl)} · <a href="#" data-action="open-project" data-id="${busy.id}">agrandissement ${fmt(busy.progress * 100)} %</a>`;
  if (lvl >= EXPAND.maxLevel) return `${fmt(lvl)} (maximum)`;
  return `${fmt(lvl)} ${button('expand-site', `Agrandir (niveau ${fmt(lvl + 1)})`, `data-id="${f.id}"`)}`;
}
function enterpriseSheetHtml(only) {
  const e = enterpriseAccounts(only), m = WEEKS_PER_MONTH, w = e.week;
  let html = `
    <div class="bureau-head">
      ${button('open-bureau', '← Économie', 'data-id="economy"')}
      <h2>${ENTERPRISES[only].name}</h2><span class="sub">Entreprise publique · ${fmt(e.sites.length)} site${e.sites.length > 1 ? 's' : ''} · ${FACILITIES[only].name.toLowerCase()}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;
  html += kpis([
    ['Ouvriers', `${fmt(e.workers.N)} N${e.workers.Q ? ' · ' + fmt(e.workers.Q) + ' Q' : ''}`],
    ['Production', cargo(FACILITIES[only].output, w.output * m) + ' / mois'],
    ['Ventes', fmt(w.sales * m) + ' / mois'],
    ['Marge réalisée', fmtSigned(margin(w) * m) + ' / mois', margin(w) < 0 ? 'neg' : 'pos'],
    ['Stock invendu', cargo(FACILITIES[only].output, e.unsold)],
    ['Trésorerie', fmt(e.ent.cash), e.ent.cash < 0 ? 'neg' : ''],
    ['Avance du Trésor', fmt(e.ent.advance || 0), e.ent.advance > 0 ? 'neg' : ''],
  ]);
  html += `<p>Chef : ${leaderText(e.ent.leader)}.</p>`;
  html += `<p>Ventes ${ofGood(FACILITIES[only].output)} : ${salesBrief(FACILITIES[only].output)}. ${button('open-sec', 'Détail au Commerce', `data-id="commerce" data-sec="Marché intérieur"`)}</p>`;
  html += `<p>Politique du capital : réserve de sécurité ${fmt(entSafetyReserve(only))} (${fmt(entReserveMonths())} mois de salaires) ; agrandissement automatique : ${e.ent.investWhy ? e.ent.investWhy : state.projects.some(p => p.entType === only && p.status === 'active') ? 'en chantier' : 'possible au prochain mois'}.</p>`;
  html += '<h3>Sites</h3>';
    html += '<table class="grid"><tr><th>Exploitation</th><th>Effectif voulu</th><th>Présents</th><th>Production / sem.</th><th>Stock sur place</th><th>Expédiée vers</th><th>Niveau</th><th>Blocages</th></tr>';
    for (const f of publicSites(only)) {
      const def = FACILITIES[f.type];
      const d = depotById(f.depotId);
      const wanted = Object.keys(def.max).map(q => `${q} <input type="text" inputmode="numeric" value="${f.wanted[q] || 0}" data-staff="${f.id}" data-q="${q}" class="small" title="Tapez un effectif, puis Entrée"> <small>/ ${fmt(maxOf(f, q))}</small>`).join(' ')
        + ` ${button('staff-max', 'maximum', `data-id="${f.id}"`)}`;
      const present = Object.keys(def.max).map(q => `${fmt(f.workers[q] || 0)} ${q}`).join(' · ');
      const stock = [...Object.keys(inputsOf(def)), def.output].map(g => cargo(g, d.stock[g] || 0)).join(', ');
      html += `<tr><td><b>${facilityName(f)}</b></td><td>${wanted}</td><td>${present}</td><td>${cargo(def.output, f.lastOutput)}</td><td>${stock}</td><td>${outputDestination(f).name}</td><td>${expandCell(f)}</td><td>${f.blockers.length ? `<span class="warn">${f.blockers.join(' ; ')}</span>` : '—'}</td></tr>`;
    }
    html += '</table>';
    html += note(`Effectif voulu : réglez-le selon ce qui se vend ; un stock invendu coûte des salaires sans rapporter. Agrandir un site ajoute ${fmt(EXPAND.perLevel * 100)} % de postes par niveau (jusqu’au niveau ${fmt(EXPAND.maxLevel)}), sur la même case : un chantier comme les autres, porté par le ministère du site.`);
  return html + '</div>';
}

// Commerce : marchandises, réserves, importations et exportations automatiques, contrats, entrepôts
const stockGoods = () => Object.keys(GOODS).filter(g => !GOODS[g].fleet && !GOODS[g].migrants && !GOODS[g].well);
const nationalStock = g => warehouses().reduce((s, w) => s + (w.stock[g] || 0), 0);

// Niveau d'un entrepôt et bouton d'agrandissement (le port garde sa grande capacité)
function warehouseExpandCell(w) {
  if (isPortDepot(w)) return '';
  const lvl = w.level || 1;
  const busy = state.projects.find(p => p.type === 'expand' && p.warehouseId === w.id && p.status === 'active');
  if (busy) return `<small>niveau ${fmt(lvl)} · <a href="#" data-action="open-project" data-id="${busy.id}">agrandissement ${fmt(busy.progress * 100)} %</a></small>`;
  if (lvl >= WAREHOUSE_EXPAND.maxLevel) return `<small>niveau ${fmt(lvl)} (maximum)</small>`;
  return `<small>niveau ${fmt(lvl)}</small> ${button('expand-warehouse', `Agrandir (${fmt((w.capacity || WAREHOUSE.capacityT) * (1 + WAREHOUSE_EXPAND.perLevel * lvl))} t)`, `data-id="${w.id}"`)}`;
}
// Suivi d'un contrat : départ, stock au départ, en route, acheminé ce mois et d'où, reste à livrer, cause du manque
function contractTrack(c) {
  const g = c.good;
  const from = depotById(c.fromId) || (ROUTES[c.partner].mode === 'land' ? borderDepot() : exportPort(g));
  if (!from) return '<span class="warn">Route de terre fermée : il faut un poste frontière (avant-poste nord).</span>';
  const req = requiredVolume(c), left = Math.max(0, req - (c.monthDelivered || 0));
  const enRoute = sumQty(state.transports, o => o.to === from.id && o.good === g);
  const src = feedText(g);
  const parts = [
    `Départ : ${from.name} (${cargo(g, from.stock[g] || 0)} sur place)`,
    `en route vers lui : ${cargo(g, enRoute)}`,
    `acheminé ce mois : ${src || 'rien encore'}`,
    req ? `reste à livrer ce mois : <b>${cargo(g, left)}</b>` : `préavis jusqu’au ${shortDate(contractStart(c))}`,
  ];
  let html = parts.join(' · ');
  if (left > 0.5 && c.reason) html += ` · <span class="warn">${c.reason}</span>`;
  if (c.lastMonth) html += `<br>Mois dernier : ${cargo(g, c.lastMonth.delivered)} livrés sur ${fmt(c.lastMonth.required)} exigés${c.lastMonth.from ? `, venus de ${c.lastMonth.from}` : ''}.`;
  return html;
}
function commerceSummary() {
  const port = portDepot();
  const sea = state.ships.reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0);
  const exportsWeek = state.contracts.reduce((s, c) => s + (c.lastRevenue || 0), 0) + Object.values(state.agreementWeek || {}).reduce((s, r) => s + (r.revenue || 0), 0);
  let html = kpis([
    ['Quai', allPorts().length > 1 ? allPorts().map(P => `${depotById(P.depotId).name} ${fmt(P.unloadTPerWeek)} t`).join(' · ') + ' / sem.' : `${fmt(state.port.unloadTPerWeek)} t / sem. ${state.port.built ? '(à quai)' : '(plage, sans quai)'}`],
    ['Déchargé la semaine passée', fmt(allPorts().reduce((t, P) => t + (P.lastUnloadedT || 0), 0)) + ' t'],
    ['Cargaisons en mer', fmt(sea) + ' t'],
    ['Charrettes', `${fmt(cartsInService())} en service sur ${fmt(totalCarts())} (${fmt(state.cartsUsed)} occupées)`],
    ['Exportations', fmt(exportsWeek * WEEKS_PER_MONTH) + ' / mois'],
  ]);
  const blocked = Object.entries(state.importBlocked || {});
  if (blocked.length) html += `<p class="warn">Importations bloquées : ${blocked.map(([g, e]) => `${GOODS[g].name.toLowerCase()} (${e.toLowerCase().replace(/\.$/, '')})`).join(', ')}.</p>`;

  // Marchandises : stock, réserve du port (réglable), besoins, production, mer, entrées et sorties de la semaine
  const targets = stockTargets();
  html += '<h3>Marchandises</h3><table class="grid"><tr><th>Bien</th><th>En entrepôts</th><th>Réserve du port</th><th>Besoins des sites</th><th>Production / sem.</th><th>En mer</th><th>Importé</th><th>Exporté</th></tr>';
  for (const g of stockGoods()) {
    const need = targets.filter(t => t.good === g).reduce((s, t) => s + t.qty - t.reserve, 0);
    html += `<tr><td>${GOODS[g].name} <small>(${GOODS[g].unit})</small></td><td>${fmt(nationalStock(g))}</td>`
      + `<td><input type="number" min="0" step="5" value="${fmt(port.reserve[g] || 0).replace(/\s/g, '')}" data-reserve="${port.id}" data-good="${g}" class="small"></td>`
      + `<td>${fmt(need)}</td><td>${fmt(localOutput(g))}</td><td>${fmt(sumQty(state.ships, s => s.good === g))}</td>`
      + `<td>${fmt(state.trade.imports[g] || 0)}</td><td>${fmt(state.trade.exports[g] || 0)}</td></tr>`;
  }
  html += '</table>' + note(`Le Commerce importe seul ce qui manque à l’État, par la route la moins chère jusqu’au dépôt qui en a besoin, une fois comptés les stocks, les cargaisons en route et ce que les exploitations produiront dans les ${fmt(LOGISTICS.importLeadWeeks)} semaines. La réserve du port est ce qu’il garde en plus, et ne vend pas. Les commerçants importent à part ce que consomment les ménages.`);

  // Société nationale de distribution : trésorerie, stocks, ventes, pénuries
  {
    const snd = state.snd, m = WEEKS_PER_MONTH;
    const stockValue = Object.entries(snd.stock).reduce((t, [g, q]) => t + Math.max(0, q) * (snd.avg[g] || marketPrice(g)), 0);
    const short = Object.entries(state.importBlocked || {}).filter(([, e]) => /pénurie/.test(e));
    html += `<h3>${DISTRIBUTION.name}</h3><table>`
      + row('Trésorerie', `<b class="${snd.cash < 1000 ? 'warn' : ''}">${fmt(snd.cash)}</b>${snd.advance > 0 ? ` <small class="warn">(avance du Trésor : ${fmt(snd.advance)})</small>` : ''}`)
      + row('Stocks (au coût)', fmt(stockValue))
      + row('Ventes / mois', fmt(snd.week.sales * m))
      + row('Marge / mois', fmtSigned((snd.week.sales - snd.week.cogs) * m))
      + row('Importations commandées (cumul)', fmt(snd.cum.purchases))
      + row('Dividendes versés', fmt(snd.dividends))
      + row('Capital', `${fmt(snd.capital)}${snd.inKind ? ` <small>(dont stocks apportés ${fmt(snd.inKind)})</small>` : ''}`)
      + '</table>';
    if (short.length) html += `<p class="warn">Pénurie : ${short.map(([g]) => GOODS[g].name.toLowerCase()).join(', ')} ne peuvent pas être importés, faute de trésorerie de la Société.</p>`;
    html += `<p>${button('recapitalize', `Recapitaliser (+${fmt(DISTRIBUTION.recapital)} du Trésor)`)}</p>`;
    html += note(`Elle importe ce que l’État commande et ce qui manque sous les réserves des entrepôts (seuils minimaux), détient les stocks du port et des entrepôts, et les revend au coût rendu plus ${fmt(DISTRIBUTION.margin * 100)} % : aux chantiers de l’État, aux entreprises publiques, aux sociétés privées. Sans trésorerie, elle n’importe plus. Les commerçants gardent les biens de consommation des ménages.`);
  }

  // Accords commerciaux : les produits couverts s'échangent directement
  html += salesTableHtml();
  html += '<h3>Accords commerciaux</h3>';
  const ags = (state.agreements || []).filter(a => !a.ended || a.endDay > state.day);
  if (!ags.length) html += note('Aucun accord. Une mission « accord commercial » aux Relations extérieures en négocie un : ensuite, plus besoin de mission pour échanger les produits couverts.');
  else html += note(`Produits que le pays achète : chaque semaine, l’excédent par rapport à la demande intérieure (besoins des chantiers, camps et ateliers, réserves des entrepôts, un mois de vivres des ménages) part seul au prix de l’accord, dans la limite du plafond et du quai. Seuls les producteurs vendent (entreprises publiques, sociétés privées), sur leur invendu et jamais sous leur coût de revient ; la ${DISTRIBUTION.name} ne vend qu’à l’intérieur ; le journal annonce la première vente et fait le bilan de chaque mois. Rien n’est exigé, donc pas de pénalité. Un « contrat ferme » garantit au contraire un volume chaque mois (préavis, pénalités si la livraison manque) et prend alors la place de la vente automatique.`);
  for (const a of ags) {
    html += `<p><b>${MARKETS[a.country].name}</b> · jusqu’au ${shortDate(a.endDay)}${a.customsCut ? ` · douane réduite de ${fmt(a.customsCut * 100)} %` : ''}${a.endDay <= state.day ? ' <span class="warn">(expiré)</span>' : ''}</p><table class="grid"><tr><th>Produit</th><th>Sens</th><th>Prix</th><th>Plafond / mois</th><th></th></tr>`;
    for (const l of a.lines) {
      let act;
      if (l.side !== 'buy') act = '<small>importé à ce prix automatiquement</small>';
      else if (state.contracts.some(c => c.partner === a.country && c.good === l.good)) act = '<small>servi par un contrat ferme (voir Contrats de commerce)</small>';
      else {
        const key = a.id + '|' + l.good, wk = (state.agreementWeek || {})[key];
        const month = (state.agreementSold || {})[key] || 0;
        act = `<small>Vente automatique de l’excédent : <b>${cargo(l.good, month)}</b> ce mois`
          + (wk && wk.qty >= 0.5 ? `, ${cargo(l.good, wk.qty)} la semaine passée` : '')
          + (l.lastMonth ? ` · mois dernier ${cargo(l.good, l.lastMonth)}` : '')
          + (wk && wk.reason ? `<br><span class="warn">${wk.reason}</span>` : '')
          + (!routeOpen(a.country) ? '<br><span class="warn">route de terre fermée : il faut un poste frontière</span>' : '')
          + `</small><br>${button('agreement-contract', 'Contrat ferme', `data-id="${a.id}" data-good="${l.good}" title="Volume garanti chaque mois, préavis de ${fmt(DIPLOMACY.noticeMonths)} mois, pénalités si la livraison manque"`)}`;
      }
      html += `<tr><td>${GOODS[l.good].name}</td><td>${l.side === 'buy' ? `${MARKETS[a.country].name} achète` : `${MARKETS[a.country].name} vend`}</td><td>${l.side === 'buy' ? fmt(l.price) : fmt(l.factor * 100) + ' % du prix mondial'}</td><td>${l.monthly ? cargo(l.good, l.monthly) : 'sans plafond'}</td><td>${act}</td></tr>`;
    }
    html += '</table>';
  }

  // Ports : niveau, quai, entrepôt, fonctionnement, agrandissement
  html += '<h3>Ports</h3><table class="grid"><tr><th>Port</th><th>Niveau</th><th>Quai effectif</th><th>Entrepôt du port</th><th>Fonctionnement</th><th></th></tr>';
  for (const P of allPorts()) {
    const d = depotById(P.depotId), L = PORT_LEVELS[portLevel(P)];
    const busy = state.projects.find(x => x.type === 'portExpand' && x.depotId === P.depotId && x.status === 'active');
    const act = portLevel(P) === 'port' ? (busy ? `<small>agrandissement ${fmt(busy.progress * 100)} %</small>` : button('expand-port', 'Agrandir (400 t / sem., 2 000 t)', `data-id="${P.depotId}"`))
      : portLevel(P) === 'extended' ? '<small>niveau maximal</small>' : '<small>quai sauvage ou port à bâtir aux Chantiers</small>';
    html += `<tr><td>${d.name} <small>(${cellName(d)})</small></td><td>${L.name}</td><td>${fmt(quayCapacity(P))} t / sem. <small>sur ${fmt(P.unloadTPerWeek)}</small></td>`
      + `<td>${bar(Math.min(1, stockTons(d) / capacityOf(d)), `${fmt(stockTons(d))} / ${fmt(capacityOf(d))} t`)}${P.full ? '<small class="warn">plein : des navires attendent</small>' : ''}</td><td>${fmt(L.opexMonth)} / mois</td><td>${act}</td></tr>`;
  }
  html += '</table>' + note('Niveaux : plage (25 t par semaine, 300 t), quai sauvage (60 t, 300 t), port initial (150 t, 600 t), port agrandi (400 t, 2 000 t). Dockers et entretien sont payés par le Commerce : un budget ou des postes insuffisants ralentissent le quai. Un entrepôt de port plein laisse les navires au mouillage. Chaque région importe par le port le moins cher (fret selon le côté d’où vient la route) ; entre deux ports, les marchandises passent par cabotage quand c’est moins cher que la charrette.');

  // Routes : délai et fret
  html += '<h3>Routes</h3><table class="grid"><tr><th>Route</th><th>Mode</th><th>Délai</th><th>Fret par tonne</th><th>Vend à Rasi</th><th>État</th></tr>';
  for (const r in ROUTES) {
    const R = ROUTES[r];
    const found = Object.keys(state.suppliers[r] || {}).map(g => `${GOODS[g].name.toLowerCase()} (${fmt(state.suppliers[r][g].factor * 100)} %)`);
    const sells = R.sells === 'all' ? 'de tout, au prix mondial' + (found.length ? ' ; ' + found.join(', ') : '') : found.length ? found.join(', ') : '<small>rien : aucun fournisseur trouvé</small>';
    html += `<tr><td>${R.name}</td><td>${R.mode === 'sea' ? 'mer, par le port' : 'terre, par le poste frontière'}</td><td>${fmt(leadWeeks(r))} sem.</td><td>${fmt(R.freightPerTon)}${R.mode === 'land' ? ' + transport terrestre' : ''}</td><td>${sells}</td><td>${routeOpen(r) ? 'ouverte' : '<span class="warn">fermée : pas de poste frontière</span>'}</td></tr>`;
  }
  html += '</table>' + note(`Transport terrestre : ${fmt(LAND.costPerTonKm)} par tonne et par km. Pour un site du nord, la frontière est souvent moins chère que le port.`);

  // Contrats de commerce : l'export n'existe que vers un pays qui achète, sous contrat
  html += '<div class="cols"><div><h3>Contrats de commerce</h3>';
  if (state.contracts.length) {
    html += '<table class="grid"><tr><th>Pays</th><th>Bien</th><th>Début</th><th>Exigé ce mois</th><th>Livré ce mois</th><th>Couverture</th><th>Prix (FOB)</th><th>Vendu la semaine</th><th>Recette</th><th>Fin</th><th></th></tr>';
    for (const c of state.contracts) html += `<tr><td>${MARKETS[c.partner].name}${c.exclusive ? ' <small>(exclusivité)</small>' : ''}${c.guaranteeLoan ? ' <small>(garantie d’un prêt)</small>' : ''}</td><td>${GOODS[c.good].name}<br><small>${fmt(c.monthly)} / mois au plein</small></td>`
      + `<td>${shortDate(contractStart(c))}</td><td>${fmt(requiredVolume(c))}</td><td>${fmt(c.monthDelivered || 0)}</td><td><small>${needsText(c.good, c.monthly)}</small></td><td>${fmt(c.price)}</td><td>${fmt(c.lastQty)}${c.reason ? `<br><small class="warn">${c.reason}</small>` : ''}</td><td>${fmt(c.lastRevenue || 0)}</td><td>${shortDate(c.endDay)}</td><td>${button('end-contract', 'Résilier', `data-id="${c.id}"`)}</td></tr>`
      + `<tr><td colspan="11"><small>${contractTrack(c)}</small></td></tr>`;
    html += '</table>' + note(`Livrer moins de ${fmt(DIPLOMACY.deliveredOk * 100)} % du volume promis dans le mois coûte une pénalité (${fmt(DIPLOMACY.penaltyShare * 100)} % de la valeur manquante) et dégrade la relation.`);
    html += note('Chaque contrat se remplit seul : la logistique prend le volume du mois dans tous les entrepôts du pays (réserves comprises, après les chantiers, camps et ateliers) et l’achemine au port de départ ou au poste frontière, d’où il part chaque semaine. La ligne sous chaque contrat dit d’où vient la marchandise, ce qui reste à livrer et ce qui bloque.');
  } else html += note('Aucun contrat : rien ne s’exporte, le surplus reste au port.');
  html += note('Sans mission, pas de contrat : les acheteurs et les fournisseurs se trouvent par les missions des Relations extérieures.') + button('open-bureau', 'Relations extérieures', 'data-id="foreign"');
  html += '</table></div>';

  // Entrepôts et leurs réserves ; commandes spéciales (matériel, équipes)
  html += '<div><h3>Entrepôts</h3><table class="grid"><tr><th>Entrepôt</th><th>Rempli</th><th>Charrettes</th><th>Stock</th><th>Réserves</th></tr>';
  for (const w of warehouses()) {
    const stock = stockGoods().filter(g => (w.stock[g] || 0) >= 0.5).map(g => `${fmt(w.stock[g])} ${GOODS[g].unit} ${GOODS[g].name.toLowerCase()}`).join(', ') || 'vide';
    const reserves = w.id === port.id ? '<small>voir Marchandises</small>' : ['food', 'tools', 'sawnWood', 'limestone'].map(g =>
      `${GOODS[g].name} <input type="number" min="0" step="5" value="${fmt((w.reserve || {})[g] || 0).replace(/\s/g, '')}" data-reserve="${w.id}" data-good="${g}" class="small">`).join(' ');
    const carts = w.id === port.id ? `${fmt(w.carts || 0)} <small>(réserve de flotte)</small>`
      : `<input type="number" min="0" step="1" value="${w.carts || 0}" data-carts="${w.id}" class="small">`;
    html += `<tr><td>${w.name} <small>(${cellName(w)})</small></td><td>${bar(Math.min(1, stockTons(w) / capacityOf(w)), `${fmt(stockTons(w))} / ${fmt(capacityOf(w))} t`)}</td>`
      + `<td>${carts}<br><small>${fmt(w.cartsUsed || 0)} occupées${w.blockedWeeks ? ' · <span class="warn">saturé</span>' : ''}</small></td><td>${stock}</td><td>${reserves}<br>${warehouseExpandCell(w)}</td></tr>`;
  }
  html += '</table>' + note('Chaque entrepôt a sa capacité et sa flotte : ses charrettes livrent les chantiers, camps et ateliers de son rayon, et ramènent la production voisine. Changer le nombre de charrettes d’un entrepôt les prend au port ou les y rend. De nouveaux entrepôts se lancent depuis « Chantiers », n’importe où à terre.');
  const special = Object.keys(GOODS).filter(g => !GOODS[g].well && !GOODS[g].migrants && !GOODS[g].exportOnly);
  html += `<h3>Commande spéciale (sans attendre le Commerce)</h3>
    <div class="form"><select id="spGood">${special.map(g => `<option value="${g}" ${g === ui.spGood ? 'selected' : ''}>${GOODS[g].name}</option>`).join('')}</select><input id="spQty" type="number" min="1" step="1" value="${ui.spQty}">${button('special-order', 'Commander')}</div>
    <p class="quote" id="spQuote"></p></div></div>`;

  // Navires et flux en cours (automatiques)
  const flows = state.transports;
  html += `<div class="cols"><div><h3>Navires</h3>${shipsHtml()}</div><div><h3>Flux en cours</h3>${flows.length ? `<ul class="list">${flows.slice(0, 12).map(transportLine).join('')}</ul>${flows.length > 12 ? note(`… et ${fmt(flows.length - 12)} autres.`) : ''}` : note('Aucun.')}</div></div>`;
  return html;
}

function updateQuotes() {
  const el = document.getElementById('spQuote');
  if (!el) return;
  const qty = Math.floor(Number(ui.spQty));
  if (!(qty > 0)) { el.textContent = 'Quantité invalide.'; return; }
  const q = importQuote(ui.spGood, qty);
  const short = q.cost > spendable();
  const onCredit = !short && q.cost > state.treasury - state.pendingImports - state.pendingOther;
  el.innerHTML = `${cargo(ui.spGood, qty)}${tonsNote(ui.spGood, qty)} · de ${ROUTES[q.route].name} : coût ${fmt(q.cost)} (dont fret ${fmt(q.freight)}, douane ${fmt(q.customs)}) · arrivée le ${shortDate(q.arriveDay)}` + (short ? `<br><span class="warn">${NO_MONEY}</span>` : onCredit ? '<br><small>Payé en partie à crédit sur l’épargne privée.</small>' : '');
}

// Travaux publics : chantiers en cours et main-d'œuvre
function projectList(list) {
  return '<ul class="list">' + list.map(p => `<li>
      <a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a> · ${statusText(p)}${p.status !== 'draft' ? ' · ' + cellName(p) : ''}
      ${p.status === 'draft' ? '' : bar(p.progress)}
      ${p.status === 'active' ? `ETA : ${etaText(p)}` : ''}
      ${p.status === 'active' && !p.working && p.blockers.length ? `<br><span class="warn">${p.blockers.join(' ; ')}</span>` : ''}
    </li>`).join('') + '</ul>';
}

function workforceTable() {
  const used = {};
  for (const p of state.projects) if (p.status === 'active') for (const q in p.workers) used[q] = (used[q] || 0) + p.workers[q];
  return '<table class="grid"><tr><th></th><th>Actifs</th><th>Administration</th><th>Exploitations</th><th>Corps voulu</th><th>Corps présent</th><th>Sur chantier</th></tr>' + QS.map(q =>
    `<tr><td>${QUALIFICATIONS[q]}</td><td>${fmt(laborPool(q))}</td><td>${fmt(Math.min(laborPool(q), state.labor ? state.labor.total[q] || 0 : 0))}${adminVacant(q) ? ` <small class="warn">(${fmt(adminVacant(q))} vacants)</small>` : ''}</td><td>${fmt(state.facilityWorkers[q] || 0)}</td><td>${q in state.corps ? fmt(state.corps[q]) : '—'}</td><td>${q in state.corps ? fmt(corpsSize(q)) : '—'}</td><td>${fmt(used[q] || 0)}</td></tr>`).join('') + '</table>'
    + note('Réserve de main-d’œuvre : les actifs de tous les groupes. L’administration y puise d’abord, puis les exploitations, puis le corps des ouvriers des Travaux publics (effectif réglé dans leur OPEX, payé en entier, salaires imputés aux chantiers). Pour plus d’actifs : les canaux d’immigration de l’Intérieur.');
}

// ---------- Marché du travail : offre, demande, postes vacants, par qualification ----------
// Demande = postes de l'administration + effectifs voulus des sites + corps voulu + ouvriers des chantiers privés.
function laborMarket() {
  const rows = {};
  for (const q of QS) {
    const pool = laborPool(q);
    const admin = state.labor ? state.labor.total[q] || 0 : 0;
    const sitesWanted = state.facilities.reduce((t, f) => t + (f.wanted[q] || 0), 0);
    const sitesHave = state.facilityWorkers[q] || 0;
    const corpsWanted = state.corps[q] || 0;
    const corpsHave = q in state.corps ? corpsHired(q) : 0;
    const priv = (state.privateBuilders || {})[q] || 0;
    const demand = admin + sitesWanted + corpsWanted + priv;
    const filled = Math.min(pool, admin) + sitesHave + corpsHave + priv;
    const vac = { admin: adminVacant(q), sites: Math.max(0, sitesWanted - sitesHave), corps: Math.max(0, corpsWanted - corpsHave) };
    rows[q] = { pool, demand, filled, vac, vacant: vac.admin + vac.sites + vac.corps, free: Math.max(0, pool - filled) };
  }
  return rows;
}
function laborMarketHtml() {
  const L = laborMarket();
  let html = '<h3>Marché du travail</h3><table class="grid"><tr><th></th><th>Actifs</th><th>Demande</th><th>Postes pourvus</th><th>Postes vacants</th><th>Actifs sans poste salarié</th></tr>';
  for (const q of QS) {
    const r = L[q];
    if (!r.pool && !r.demand) continue;
    const detail = [r.vac.admin && `administration ${fmt(r.vac.admin)}`, r.vac.sites && `sites ${fmt(r.vac.sites)}`, r.vac.corps && `corps ${fmt(r.vac.corps)}`].filter(Boolean).join(', ');
    html += `<tr><td>${QUALIFICATIONS[q]}</td><td>${fmt(r.pool)}</td><td>${fmt(r.demand)}</td><td>${fmt(r.filled)}</td>`
      + `<td class="${r.vacant ? 'warn' : ''}">${fmt(r.vacant)}${detail ? `<br><small>${detail}</small>` : ''}</td><td>${fmt(r.free)}</td></tr>`;
  }
  html += '</table>';
  // Diagnostic en une phrase : où la demande de travail n'est pas remplie
  const short = QS.filter(q => L[q].vacant > 0).sort((a, b) => L[b].vacant - L[a].vacant);
  const h = state.hh || householdEstimate();
  const sent = short.length
    ? `Il manque surtout des ${QUALIFICATIONS[short[0]].toLowerCase()} : ${fmt(L[short[0]].vacant)} postes vacants, et plus aucun actif ${short[0]} libre. Pour en avoir : un canal d’immigration (Intérieur, Réformes), ou moins de postes demandés.`
    : (h.unemployed || 0) > 0 ? `Tous les postes sont pourvus ; ${fmt(h.unemployed)} actifs n’ont ni emploi ni terre : de la main-d’œuvre pour de nouveaux sites ou le corps.` : 'Tous les postes sont pourvus ; les actifs restants vivent de leurs terres (indépendants).';
  return html + `<p class="${short.length ? 'warn' : 'note'}">${sent}</p>`;
}

// ---------- Intérieur : population, chômage, logement, immigration ----------
const unemploymentRate = () => state.hh && state.hh.actives ? state.hh.unemployed / state.hh.actives : 0;

function interiorSummary() {
  const h = state.hh || householdEstimate();
  const hs = housingState();
  const v = vacancies();
  let html = kpis([
    ['Population', fmt(totalPopulation())],
    ['Actifs', fmt(h.actives)],
    ['Chômage', fmt(unemploymentRate() * 100) + ' %', unemploymentRate() > 0.05 ? 'neg' : ''],
    ['Postes vacants', fmt(v.total), v.total ? 'neg' : ''],
    ['Logements', `${fmt(hs.pop)} / ${fmt(hs.capacity)}`, hs.total ? 'neg' : ''],
    ['Habitat précaire', fmt(hs.total), hs.total ? 'neg' : ''],
    ['Risque sanitaire', hs.risk > 0.15 ? 'élevé' : hs.risk > 0.03 ? 'moyen' : 'faible', hs.risk > 0.03 ? 'neg' : ''],
  ]);
  html += laborMarketHtml();
  // Groupes
  html += '<h3>Groupes de population</h3><table class="grid"><tr><th>Groupe</th><th>Effectif</th><th>Actifs (N · Q · T · D)</th><th>À charge</th><th>Salariés</th><th>Indépendants</th><th>Chômeurs</th><th>Revenu / mois</th><th>Épargne</th><th>Alimentation</th><th>Habitat précaire</th><th>Mécontentement</th></tr>';
  for (const k in state.groups) {
    const g = state.groups[k], x = h.groups ? h.groups[k] : null, b = state.hh && state.hh.byGroup ? state.hh.byGroup[k] : null;
    const pop = groupPop(g);
    html += `<tr><td><b>${GROUP_DEFS[k].name}</b><br><small>${GROUP_DEFS[k].ethnicity} · ${GROUP_DEFS[k].note}</small></td><td>${fmt(pop)}</td><td>${QS.map(q => fmt(g.actives[q] || 0)).join(' · ')}</td><td>${fmt(g.dependents)}</td>`
      + `<td>${x ? fmt(x.salariedN) : '—'}</td><td>${x ? fmt(x.indep) : '—'}</td><td class="${x && x.unemployed ? 'warn' : ''}">${x ? fmt(x.unemployed) : '—'}${x && x.actives ? ` <small>(${fmt(x.unemployed / x.actives * 100)} %)</small>` : ''}</td>`
      + `<td>${x ? fmt(x.income * WEEKS_PER_MONTH) : '—'}</td><td>${fmt(g.savings)}</td><td>${b && pop ? fmt(b.coverage * 100) + ' %' : '—'}</td><td>${fmt(hs.precarious[k] || 0)}</td><td>${bar((state.discontent[k] || 0) / 100, fmt(state.discontent[k] || 0))}</td></tr>`;
  }
  html += '</table>' + note(`Les salariés travaillent pour l’administration, les entreprises publiques ou le corps des Travaux publics ; les contractuels passent en premier, ils viennent pour un emploi. Les indépendants vivent des terres et ateliers autour des lieux habités (${fmt(independentSlots())} places : capitale, bourgs, hameaux). Les autres actifs sont au chômage : ni salaire, ni impôt ; ils vivent sur l’épargne de leur groupe.`);
  // Attractivité
  html += '<div class="cols"><div><h3>Attractivité</h3><table class="grid"><tr><th>Origine</th><th>Postes vacants</th><th>Salaire</th><th>Logement</th><th>Sécurité</th><th>Total</th></tr>';
  for (const [o, label] of [['bahari', 'Bahari (colons)'], ['visiwani', 'Visiwani (contrats)'], ['continent', 'Continent (migrants)']]) {
    const a = attractiveness(o);
    html += `<tr><td>${label}</td>${['jobs', 'wage', 'housing', 'security'].map(k => `<td>${fmt(a.parts[k] * 100)} %</td>`).join('')}<td><b>${fmt(a.total * 100)} %</b></td></tr>`;
  }
  html += '</table>' + note('100 % : attractivité moyenne. Postes vacants face aux chômeurs ; salaire d’un manœuvre ici face à son pays ; logements libres face à l’habitat précaire ; couverture administrative et calme des groupes.') + '</div>';
  // Canaux et contrats
  const C = state.channels;
  html += '<div><h3>Canaux d’immigration</h3><table>';
  html += row('Colons de Bahari', C.bahari.open ? `ouvert${C.bahari.subsidized ? ', passage subventionné' : ''} · prochain départ dans ${fmt(Math.max(0, C.bahari.next - state.week))} sem.` : 'fermé');
  html += row('Contrats de Visiwani', C.visiwani.open ? `ouvert · ${fmt(C.visiwani.quotaPerYear)} par an, ${fmt(C.visiwani.years)} ans, ${fmt(C.visiwani.wage * WAGES.N)} par mois` : 'fermé');
  html += row('Migrants du continent', C.continent.open ? (borderDepot() ? `ouvert · ${fmt(C.continent.total || 0)} arrivés` : '<span class="warn">ouvert, mais pas de poste frontière</span>') : 'fermé');
  html += '</table>';
  if (state.laborContracts.length) html += '<table class="grid"><tr><th>Contrats</th><th>Arrivés le</th><th>Fin</th></tr>' + state.laborContracts.map(c => `<tr><td>${fmt(c.n)} travailleurs</td><td>${shortDate(c.arriveDay)}</td><td>${shortDate(c.endDay)}</td></tr>`).join('') + '</table>';
  html += button('tab', 'Régler les canaux (Réformes)', 'data-tab="3"') + '</div></div>';
  html += housingHtml();
  return html;
}

// ---------- Relations extérieures : missions, offres, relations ----------
function foreignSummary() {
  let html = kpis([
    ['Envoyés', `${fmt(freeDiplomats())} libres sur ${fmt(state.diplomats)}`, freeDiplomats() ? '' : 'neg'],
    ['Missions en cours', fmt(state.missions.length)],
    ['Offres en attente', fmt(state.offers.length), state.offers.length ? 'pos' : ''],
    ['Contrats de vente', fmt(state.contracts.length)],
    ['Fournisseurs', fmt(Object.values(state.suppliers).reduce((s, x) => s + Object.keys(x).length, 0))],
  ]);
  // Offres
  html += '<h3>Offres rapportées par les missions</h3>';
  if (!state.offers.length) html += note('Aucune offre en attente. Une mission rapporte une à trois offres : véridiques, mais jamais toute la table du pays.');
  else {
    html += '<table class="grid"><tr><th>Pays</th><th>Offre</th><th>Volume</th><th>Prix</th><th>Rentabilité</th><th>Durée</th><th>Conditions</th><th>Expire</th><th></th></tr>';
    for (const o of state.offers) {
      let what, vol, price, gain;
      if (o.kind === 'agreement') {
        html += `<tr><td>${MARKETS[o.country].name}</td><td>accord commercial</td><td colspan="3"><small>${agreementText(o)}</small></td><td>${fmt(o.years)} ans</td><td>${o.customsCut ? 'douane réduite' : '—'}</td><td>${shortDate(o.expiresDay)}</td>`
          + `<td>${button('accept-offer', 'Signer l’accord', `data-id="${o.id}"`)} ${counterButton(o)} ${button('reject-offer', 'Écarter', `data-id="${o.id}"`)}</td></tr>`;
        if (ui.counter === o.id) html += counterFormHtml(o);
        continue;
      }
      if (o.kind === 'loan') {
        html += `<tr><td>${MARKETS[o.country].name}</td><td>prête ${fmt(o.amount)}</td><td>${fmt(o.years)} ans</td><td>${fmt(o.rate * 100)} % · mensualité ${fmt(o.monthly)}</td><td><small>${guaranteeText(o.guarantee)}</small></td><td>${fmt(o.years * 12)} mois</td><td>—</td><td>${shortDate(o.expiresDay)}</td>`
          + `<td>${button('accept-offer', 'Emprunter', `data-id="${o.id}"`)} ${counterButton(o)} ${button('reject-offer', 'Écarter', `data-id="${o.id}"`)}</td></tr>`;
        if (ui.counter === o.id) html += counterFormHtml(o);
        continue;
      }
      if (o.kind === 'buyer') {
        // Coût de revient local, plus le transport du port au poste frontière pour un pays voisin
        const land = ROUTES[o.country].mode === 'land';
        const unit = localUnitCost(o.good);
        const toBorder = land ? (borderDepot() ? landCost(o.good, portDepot(), borderDepot()) : LAND.costPerTonKm * GOODS[o.good].tons * 90) : 0;
        const cost = unit === null ? null : unit + toBorder;
        const local = marketPrice(o.good);
        what = `achète ${GOODS[o.good].name.toLowerCase()}`;
        vol = `${cargo(o.good, o.monthly)} / mois<br><small>première livraison exigée dans ${fmt(o.notice ?? DIPLOMACY.noticeMonths)} mois ; ${needsText(o.good, o.monthly)}</small>`;
        price = `${fmt(o.price)} départ Rasi <small>(marché intérieur ${fmt(local)})</small>`;
        const why = land ? ` (dont ${fmt(toBorder)} de transport jusqu’à la frontière)` : '';
        gain = cost === null ? '<small>pas de production locale</small>' : o.price > cost ? `<span class="pos">rentable : coût de revient ${fmt(cost)}${why}</span>` : `<span class="warn">à perte : coût de revient ${fmt(cost)}${why}</span>`;
      } else {
        const R = ROUTES[o.country];
        const landed = (GOODS[o.good].importPrice * o.factor + R.freightPerTon * GOODS[o.good].tons) * (1 + customsRate());
        const now = marketPrice(o.good);
        what = `vend ${GOODS[o.good].name.toLowerCase()}`;
        vol = 'selon nos besoins';
        price = `${fmt(o.factor * 100)} % du prix mondial`;
        gain = landed < now - 0.5 ? `<span class="pos">rendu ${fmt(landed)}, contre ${fmt(now)} aujourd’hui</span>` : `<span class="warn">rendu ${fmt(landed)}, pas mieux que ${fmt(now)}</span>`;
      }
      html += `<tr><td>${MARKETS[o.country].name}${o.counter || o.round ? '<br><small class="warn">contre-offre</small>' : ''}${o.locked ? '<br><small>négociation close</small>' : ''}</td><td>${what}</td><td>${vol}</td><td>${price}</td><td>${gain}</td><td>${fmt(o.months)} mois</td><td>${o.condition || '—'}</td><td>${shortDate(o.expiresDay)}</td>`
        + `<td>${button('accept-offer', o.kind === 'buyer' ? 'Signer' : 'Retenir', `data-id="${o.id}"`)} ${counterButton(o)} ${button('reject-offer', 'Écarter', `data-id="${o.id}"`)}</td></tr>`;
      if (ui.counter === o.id) html += counterFormHtml(o);
    }
    html += '</table>' + note('Un contrat de vente crée des expéditions régulières par la route du pays ; une livraison manquée coûte une pénalité et la relation. Exclusivité : on ne vend ce bien qu’à ce pays (ou on ne l’achète qu’à lui). Préférence : prix un peu meilleur et relation renforcée.');
  }
  // Comptes rendus des dernières missions
  if ((state.reports || []).length) html += '<h3>Comptes rendus des missions</h3><ul class="journal">' + state.reports.map(x => `<li><span>${shortDate(x.day)}</span> ${x.text}</li>`).join('') + '</ul>';
  // Mandat de la prochaine mission
  const md = ui.mission;
  const goodsFor = md.kind === 'buy' ? stockGoods().filter(g => !GOODS[g].exportOnly) : stockGoods();
  if (!goodsFor.includes(md.good)) md.good = goodsFor[0];
  const ref = md.kind === 'sell' ? Math.round(exportPrice(md.good, md.country)) : 100;
  html += `<h3>Préparer une mission</h3><div class="form">
    Destination <select data-mission="country">${Object.keys(MISSIONS).map(c => `<option value="${c}" ${c === md.country ? 'selected' : ''}>${MARKETS[c].name}</option>`).join('')}</select>
    Mandat <select data-mission="kind">${[['explore', 'Prospection libre'], ['sell', 'Vendre un bien'], ['buy', 'Acheter un bien'], ['credit', 'Obtenir un crédit'], ['agreement', 'Accord commercial']].map(([k, l]) => `<option value="${k}" ${k === md.kind ? 'selected' : ''}>${l}</option>`).join('')}</select>
    ${md.kind === 'credit' ? `Montant demandé <input type="text" inputmode="numeric" value="${md.amount || 20000}" data-mission="amount" class="small">` : ''}
    ${md.kind === 'explore' || md.kind === 'credit' || md.kind === 'agreement' ? '' : `Bien <select data-mission="good">${goodsFor.map(g => `<option value="${g}" ${g === md.good ? 'selected' : ''}>${GOODS[g].name}</option>`).join('')}</select>`}
    ${md.kind === 'sell' ? `Volume <input type="number" min="1" step="1" value="${md.monthly}" data-mission="monthly" class="small"> ${GOODS[md.good].unit} / mois · prix demandé <input type="number" min="0" step="1" value="${md.price || ref}" data-mission="price" class="small"> <small>(départ Rasi ; repère : ${fmt(ref)})</small>` : ''}
    ${md.kind === 'buy' ? `Prix visé <input type="number" min="50" max="150" step="5" value="${Math.round((md.factor || 0.9) * 100)}" data-mission="factor" class="small"> % du prix mondial` : ''}
    ${button('launch-mission', 'Envoyer la mission', `data-country="${md.country}" ${freeDiplomats() <= 0 ? 'disabled' : ''}`)}
  </div>` + note('Avec un mandat, le pays répond à votre proposition : il accepte, fait une contre-offre (volume, prix) ou refuse s’il n’achète ou ne vend pas ce bien. En prospection libre, l’envoyé rapporte une à trois offres choisies par le pays.');
  // Destinations
  html += '<div class="cols"><div><h3>Destinations</h3><table class="grid"><tr><th>Destination</th><th>Durée</th><th>Coût</th><th>Relation</th><th></th></tr>';
  for (const c in MISSIONS) {
    const M = MISSIONS[c], busy = state.missions.find(m => m.country === c);
    html += `<tr><td>${MARKETS[c].name} <small>(${MARKETS[c].role})</small></td><td>${fmt(M.months[0])} à ${fmt(M.months[1])} mois</td><td>${fmt(M.cost[0])} à ${fmt(M.cost[1])}</td><td>${bar((state.relations[c] ?? 50) / 100, fmt(state.relations[c] ?? 50))}</td>`
      + `<td>${busy ? `<small>en mission (${mandateText(busy.mandate)}), retour le ${shortDate(busy.endDay)}</small><br>` : ''}${button('pick-mission', 'Préparer', `data-country="${c}"`)}</td></tr>`;
  }
  html += '</table>' + note(`Une mission : un envoyé (D, ${fmt(WAGES.D)} par mois, déjà payé par le corps diplomatique), deux assistants Q, le voyage et les frais de représentation. Le nombre d’envoyés limite les missions : en recruter un autre coûte un salaire D permanent.`) + button('recruit-diplomat', `Recruter un envoyé (${fmt(WAGES.D)} par mois)`) + '</div>';
  // Missions en cours et fournisseurs
  html += '<div><h3>Missions en cours</h3>' + (state.missions.length ? '<ul class="list">' + state.missions.map(m => `<li><b>${MARKETS[m.country].name}</b> · partie le ${shortDate(m.startDay)}, retour le ${shortDate(m.endDay)} · ${fmt(m.spent)} dépensés</li>`).join('') + '</ul>' : note('Aucune.'));
  html += '<h3>Fournisseurs trouvés</h3>';
  const sup = Object.entries(state.suppliers).flatMap(([c, x]) => Object.entries(x).map(([g, s]) => `<li>${MARKETS[c].name} : ${GOODS[g].name.toLowerCase()} à ${fmt(s.factor * 100)} % du prix mondial${s.exclusive ? ' (exclusivité)' : ''}, jusqu’au ${shortDate(s.endDay)}</li>`));
  html += (sup.length ? `<ul class="list">${sup.join('')}</ul>` : note('Aucun : on n’achète qu’à Bahari, la tutelle, au prix mondial.')) + '</div></div>';
  return html;
}

// Onglet Réformes de l'Intérieur : ouvrir et régler les canaux d'immigration
function immigrationReforms() {
  const C = state.channels;
  const chk = (ch, field, label) => `<label><input type="checkbox" data-channel="${ch}" data-field="${field}" ${C[ch][field] ? 'checked' : ''}> ${label}</label>`;
  const num = (ch, field, min, max, step, value) => `<input type="number" min="${min}" max="${max}" step="${step}" value="${value}" data-channel="${ch}" data-field="${field}" class="small">`;
  const a = o => fmt(attractiveness(o).total * 100) + ' %';
  let html = '<h3>Canaux d’immigration</h3><p class="sub">Les travailleurs n’arrivent que par ces canaux : par navire au port, ou à pied au poste frontière.</p><div class="catalog">';
  html += `<div class="card"><b>Colons de Bahari</b> <small>· attractivité ${a('bahari')}</small>
    <p>Un navire de colons tous les ${fmt(IMMIGRATION.bahari.everyWeeks)} semaines (traversée de ${fmt(leadWeeks('bahari'))} semaines) : des familles, ${fmt(IMMIGRATION.bahari.activeShare * 100)} % d’actifs, surtout N, des Q et quelques D. Environ ${fmt(IMMIGRATION.bahari.baseShip)} personnes par navire à attractivité moyenne. Ils rejoignent les fondateurs.</p>
    <p>${chk('bahari', 'open', 'Canal ouvert')}<br>${chk('bahari', 'subsidized', `Passage subventionné : ${fmt(IMMIGRATION.bahari.subsidyPerHead)} par personne, ${fmt((IMMIGRATION.bahari.subsidyBoost - 1) * 100)} % de colons en plus`)}</p></div>`;
  html += `<div class="card"><b>Travailleurs sous contrat de Visiwani</b> <small>· attractivité ${a('visiwani')}</small>
    <p>Des hommes seuls, N, recrutés par lots tous les trois mois (une semaine de mer). Ils repartent à la fin du contrat, sauf renouvellement. Le supplément de salaire au-delà de ${fmt(WAGES.N)} est payé par l’Intérieur.</p>
    <p>${chk('visiwani', 'open', 'Canal ouvert')}<br>Quota ${num('visiwani', 'quotaPerYear', 0, 400, 10, C.visiwani.quotaPerYear)} par an · durée ${num('visiwani', 'years', 2, 3, 1, C.visiwani.years)} ans · salaire ${num('visiwani', 'wage', 100, 200, 5, Math.round(C.visiwani.wage * 100))} % de l’étalon<br>${chk('visiwani', 'renew', 'Renouveler les contrats de ceux qui ont un emploi')}</p></div>`;
  html += `<div class="card"><b>Migrants du continent</b> <small>· attractivité ${a('continent')}</small>
    <p>Des familles Wakulima, spontanées, à pied par la frontière nord : ${fmt(IMMIGRATION.continent.activeShare * 100)} % d’actifs N, beaucoup de personnes à charge. Environ ${fmt(IMMIGRATION.continent.basePerWeek * WEEKS_PER_MONTH)} par mois à attractivité moyenne.${borderDepot() ? '' : ' <span class="warn">Il faut d’abord un poste frontière (l’avant-poste nord).</span>'}</p>
    <p>${chk('continent', 'open', 'Frontière ouverte aux migrants')}</p></div>`;
  html += '</div>' + note('Chaque arrivant a besoin d’un logement (bourgs tracés par l’urbanisme, camps). Sans place, il s’installe en habitat précaire : mécontentement et risque sanitaire en hausse.');
  return html;
}

function worksSummary() {
  const active = topProjects().filter(p => p.status === 'active');
  return `<div class="cols"><div><h3>Maître d’œuvre de tous les chantiers</h3>${active.length ? projectList(active) : note('Aucun chantier en cours.')}
    ${note(`Productivité des chantiers : ${fmt(efficiency('works') * 100)} % (budget du bureau des ingénieurs).`)}${button('open-bureau', 'Tous les chantiers', 'data-id="construction"')}</div>
    <div><h3>Main-d’œuvre</h3>${workforceTable()}</div></div>`;
}

// ---------- Vue « Chantiers » : toute la construction, quel que soit le ministère porteur ----------
// Coût indicatif d'un gabarit : matériaux au prix d'importation (au plus) et salaires
function templateEstimate(tpl) {
  if (!tpl.materials) return null;
  const materials = Object.entries(tpl.materials).reduce((t, [m, q]) => t + q * marketPrice(m), 0);
  const labor = Object.values(tpl.labor).reduce((t, l, i) => t + l.monthMen * WAGES[Object.keys(tpl.labor)[i]], 0);
  const weeks = Math.max(...Object.values(tpl.labor).map(l => l.monthMen / l.max)) * WEEKS_PER_MONTH;
  return { cost: materials + labor, weeks };
}

// Catalogue des chantiers : par famille ou par ministère de tutelle ; seulement ce qui est possible sur la case choisie
function catalogHtml() {
  const mode = ui.catalogMode || 'cat', filter = ui.catalogFilter || '';
  const here = ui.catalogHere && selected && isLandCell(selected) ? selected : null;
  const groups = mode === 'cat' ? Object.entries(PROJECT_CATS) : [...new Set(Object.values(PROJECTS).map(t => t.ministry))].map(m => [m, bureauName(m)]);
  let html = `<div class="form">Parcourir ${button('catalog-mode', 'par type', `data-mode="cat" class="${mode === 'cat' ? 'active' : ''}"`)} ${button('catalog-mode', 'par ministère', `data-mode="ministry" class="${mode === 'ministry' ? 'active' : ''}"`)}
    · ${button('catalog-filter', 'tout', `data-filter="" class="${filter ? '' : 'active'}"`)} ${groups.map(([k, l]) => button('catalog-filter', l, `data-filter="${k}" class="${filter === k ? 'active' : ''}"`)).join(' ')}
    · <label><input type="checkbox" data-catalog-here ${ui.catalogHere ? 'checked' : ''}> seulement la case ${selected ? cellName(selected) : 'choisie sur la carte'}</label></div>`;
  html += '<div class="catalog">';
  let shown = 0;
  for (const type in PROJECTS) {
    const tpl = PROJECTS[type];
    if (tpl.hidden) continue;
    if (filter && (mode === 'cat' ? tpl.cat : tpl.ministry) !== filter) continue;
    if (here && tpl.kind !== 'road' && siteError(tpl, here)) continue;
    const taken = !tpl.repeatable && state.projects.some(p => p.type === type);
    const est = templateEstimate(tpl);
    const site = here || (tpl.kind === 'road' ? null : defaultSite(tpl));
    const mats = tpl.materials ? Object.entries(tpl.materials).map(([g, q]) => cargo(g, q)).join(', ') : 'selon le tracé';
    let access = '';
    if (site && tpl.kind !== 'road') {
      const near = byDistanceFrom(site, warehouses())[0];
      const err = siteError(tpl, site);
      access = err ? `<span class="warn">${err}</span>` : `${cellName(site)} : ${formatTravel(cartDays(cellOf(near), site))} en charrette depuis ${near.name}, ${homeDays(site) > CAMP.commuteMaxDays ? 'camp d’ouvriers nécessaire' : 'les ouvriers rentrent le soir'}`;
    }
    shown++;
    html += `<div class="card"><b>${tpl.name}</b> <small>· ${PROJECT_CATS[tpl.cat] || ''} · porteur : ${bureauName(tpl.ministry)}${FOUNDATION.includes(type) ? ' · socle obligatoire' : ''}</small>
      <p>${tpl.description}</p>
      <small>${est ? `≈ ${fmt(est.cost)} · au moins ${fmt(est.weeks)} semaines` : 'Coût et durée selon le tracé'}<br>Matériaux : ${mats}${tpl.materials ? `<br>Or : ${goldReturn(tpl.materials, tpl).text}` : ''}${access ? `<br>Accès : ${access}` : ''}</small>
      <p>${taken ? '<small>Déjà engagé.</small>' : button('prepare', here ? `Préparer en ${cellName(here)}` : 'Préparer', `data-type="${type}"`)}</p></div>`;
  }
  if (!shown) html += note(here ? 'Aucun projet possible sur cette case.' : 'Aucun projet dans cette famille.');
  return html + '</div>';
}
function constructionHtml() {
  const list = topProjects();
  const used = {};
  for (const p of state.projects) if (p.status === 'active') for (const q in p.workers) used[q] = (used[q] || 0) + p.workers[q];
  const a = state.lastWeek || weeklyAccounts();
  const count = st => list.filter(p => st(p)).length;
  let html = `
    <div class="bureau-head">
      <h2>Chantiers</h2><span class="sub">Toute la construction du territoire. Coûts et suivi restent au ministère porteur ; les Travaux publics sont maître d’œuvre.</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;
  html += kpis([
    ['En cours', fmt(count(p => p.status === 'active' && p.working))],
    ['Arrêtés', fmt(count(p => p.status === 'active' && !p.working)), count(p => p.status === 'active' && !p.working) ? 'neg' : ''],
    ['En préparation', fmt(count(p => p.status === 'draft'))],
    ['Achevés', fmt(count(p => p.status === 'done'))],
    ['Ouvriers N sur chantier', `${fmt(used.N || 0)} / ${fmt(corpsSize('N'))} du corps`],
    ['Ouvriers Q sur chantier', `${fmt(used.Q || 0)} / ${fmt(corpsSize('Q'))} du corps`],
    ['Salaires des chantiers', fmt((a.works || 0) * WEEKS_PER_MONTH) + ' / mois'],
    ['Productivité', fmt(efficiency('works') * 100) + ' %', efficiency('works') < 1 ? 'neg' : ''],
  ]);

  html += '<h3>Projets</h3>';
  if (!list.length) html += note('Aucun projet. Choisissez-en un ci-dessous.');
  else {
    html += '<table class="grid"><tr><th>Projet</th><th>Porteur</th><th>Lieu</th><th>État</th><th>Avancement</th><th>ETA</th><th>Blocage</th><th>Prévu</th><th>Engagé</th></tr>';
    const order = { active: 0, draft: 1, done: 2 };
    for (const p of [...list].sort((x, y) => order[x.status] - order[y.status])) {
      const spent = p.type === 'road' ? p.segments.reduce((t, x) => t + projectById(x).spent, 0) : p.spent;
      const where = p.type === 'road' ? `${cellName(cellOf(portDepot()))} → ${cellName(p.dest)}` : cellName(p);
      const block = p.status === 'active' && !p.working && p.blockers.length ? `<span class="warn">${p.blockers[0]}</span>` : '';
      html += `<tr><td><a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a></td><td>${ownerName(p)}</td><td>${where}</td>`
        + `<td>${statusText(p)}</td><td>${p.status === 'draft' ? '' : bar(p.progress)}</td><td>${p.status === 'active' ? etaText(p) : p.status === 'done' ? shortDate(p.endDay) : ''}</td>`
        + `<td>${block}</td><td>${fmt(projectPlan(p).total)}</td><td>${fmt(spent)}</td></tr>`;
    }
    html += '</table>';
  }

  html += '<div class="cols"><div><h3>Lancer un projet</h3>' + catalogHtml() + '</div>';
  html += `<div><h3>Main-d’œuvre</h3>${workforceTable()}</div></div>`;
  html += laborMarketHtml();
  html += journalHtml();
  return html + '</div>';
}

// Journal des chantiers : tous les événements datés, filtrables par projet (les segments comptent pour leur piste)
function journalHtml() {
  const tops = topProjects().filter(p => p.status !== 'draft');
  if (!tops.length) return '';
  const owner = p => p.type === 'segment' ? projectById(p.parent) : p;
  const entries = [];
  for (const p of state.projects) {
    const o = owner(p);
    if (!o || o.status === 'draft' || (ui.journalFilter && String(o.id) !== ui.journalFilter)) continue;
    for (const e of p.history) entries.push({ day: e.day, name: p.type === 'segment' ? `${o.name}, segment ${p.index + 1}` : p.name, msg: e.msg });
  }
  entries.sort((a, b) => b.day - a.day);
  let html = `<h3>Journal des chantiers</h3><div class="form"><select id="journalFilter"><option value="">Tous les projets</option>${tops.map(p => `<option value="${p.id}" ${String(p.id) === ui.journalFilter ? 'selected' : ''}>${p.name}</option>`).join('')}</select></div>`;
  html += entries.length ? '<ul class="journal">' + entries.slice(0, 60).map(e => `<li><span>${shortDate(e.day)}</span> <b>${e.name}</b> : ${e.msg}</li>`).join('') + '</ul>' : note('Rien encore.');
  return html;
}

// ---------- Fiche de la piste : tracé et segments ----------
function roadSheetHtml(p) {
  const draft = p.status === 'draft';
  const port = p.from ? cellAt(p.from.x, p.from.y) : cellOf(portDepot()), dest = cellAt(p.dest.x, p.dest.y);
  const plan = projectPlan(p);
  const segs = draft ? p.plan : p.segments.map(projectById);
  const km = segs.reduce((s, x) => s + x.km, 0);
  const spent = draft ? 0 : segs.reduce((s, x) => s + x.spent, 0);
  let html = `
    <div class="bureau-head">
      ${button('back', '← Chantiers')}
      <h2>${p.name}</h2><span class="sub">Porteur : ${bureauName(p.ministry)} · maître d’œuvre : Travaux publics · montage public · ${cellName(port)} → ${cellName(dest)} · ${statusText(p)}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;
  const now = travelDays(port, dest);
  html += kpis([
    ['Longueur', fmt(km) + ' km'],
    ['Segments', fmt(segs.length)],
    ['En charrette, départ → arrivée', draft ? `${formatTravel(cartDays(port, dest))} aujourd’hui` : `${formatTravel(cartDays(port, dest))} (avant : ${formatTravel(p.travelBefore)})`],
    ['Avancement', fmt(p.progress * 100) + ' %'],
    ['ETA', draft ? `≥ ${fmt(plan.minWeeks)} sem.` : etaText(p)],
  ]);
  if (!draft) html += bar(p.progress);
  if (p.status === 'active' && p.blockers.length) html += `<p class="warn"><b>${p.working ? 'Ralenti' : 'Arrêté'} :</b> ${p.blockers.join(' ; ')}.</p>`;
  if (draft) {
    html += `<p>${PROJECTS.road.description}</p>`;
    const pts = roadPoints();
    const sel = (key, cur) => `<select data-road="${key}" data-id="${p.id}">${pts.map(q => `<option value="${q.x},${q.y}" ${q.x === cur.x && q.y === cur.y ? 'selected' : ''}>${q.name} (${cellName(q)})</option>`).join('')}${pts.some(q => q.x === cur.x && q.y === cur.y) ? '' : `<option selected value="${cur.x},${cur.y}">${cellName(cur)}</option>`}</select>`;
    html += `<div class="form">De ${sel('from', p.from || cellOf(portDepot()))} à ${sel('dest', p.dest)} · revêtement <select data-road="paved" data-id="${p.id}"><option value="0" ${p.paved ? '' : 'selected'}>piste (charrettes 20 km/j, 1 t)</option><option value="1" ${p.paved ? 'selected' : ''}>route empierrée (27 km/j, 1,5 t, calcaire et cantonniers)</option></select> ${button('pick-road-end', 'Arrivée sur la carte…', `data-id="${p.id}"`)}</div>`;
    html += note('On ne relie que des entrepôts (ports compris), des bourgs ou l’avant-poste ; les exploitations rejoignent le point relié le plus proche hors piste. Une route empierrée se paie en calcaire et en cantonniers ; sans entretien, elle redevient piste.');
    if (!segs.length) html += '<p class="warn">Aucun tracé possible jusqu’à cette destination.</p>';
  }

  html += '<h3>Segments</h3><table class="grid"><tr><th>#</th><th>De → à</th><th>km</th><th>Gués</th><th>N</th><th>Q</th><th>Bois scié</th><th>Calcaire</th><th>Outils</th><th>État</th><th>Avancement</th><th>ETA</th><th>Camp</th><th></th></tr>';
  segs.forEach((s, i) => {
    const a = cellAt(...s.path[0]), b = cellAt(...s.path[s.path.length - 1]);
    const camp = !s.camp ? '—' : { active: `${fmt(s.camp.occupants)} au front`, pending: 'à décider', hamlet: 'hameau', dismantled: 'démonté' }[s.camp.status];
    html += `<tr><td>${i + 1}</td><td>${cellName(a)} → ${cellName(b)}</td><td>${fmt(s.km)}</td><td>${fmt(s.crossings)}</td>`
      + `<td>${fmt(s.labor.N.monthMen)} m-h</td><td>${fmt(s.labor.Q.monthMen)} m-h</td><td>${fmt(s.materials.sawnWood)} t</td><td>${fmt(s.materials.limestone || 0)} t</td><td>${fmt(s.materials.tools)}</td>`
      + `<td>${draft ? 'prévu' : statusText(s)}</td><td>${draft ? '' : fmt(s.progress * 100) + ' %'}</td><td>${draft ? '' : s.status === 'queued' ? '' : etaText(s)}</td><td>${draft ? '' : camp}</td>`
      + `<td>${draft ? '' : button('open-project', 'Fiche', `data-id="${s.id}"`)}</td></tr>`;
  });
  html += '</table>';
  if (!draft) {
    const pending = segs.filter(s => s.camp && s.camp.status === 'pending');
    for (const s of pending) html += `<p>Camp du segment ${s.index + 1} (étape en ${cellName(s)}) : ${button('camp-remove', 'Démonter', `data-id="${s.id}"`)} ${button('camp-keep', 'Laisser (hameau)', `data-id="${s.id}"`)}</p>`;
  }

  html += '<div class="cols"><div><h3>Coûts</h3><table>';
  html += row('Matériaux importés (prévu)', fmt(plan.materials));
  html += row('Salaires (prévu)', fmt(plan.labor));
  html += row('Vivres des camps (valeur prévue)', fmt(plan.camp));
  html += row('<b>Total prévu</b>', `<b>${fmt(plan.total)}</b>`);
  if (!draft) html += row('<b>Engagé à ce jour</b>', `<b>${fmt(spent)}</b>`);
  html += '</table>';
  if (draft) {
    html += note('Les segments sont lancés l’un après l’autre ; le Commerce fournit les matériaux de chacun, et prépare ceux du suivant à mi-parcours.');
    html += `<p>${button('launch', p.paved ? 'Lancer la route empierrée' : 'Lancer la piste', `data-id="${p.id}" ${!segs.length ? 'disabled' : ''}`)} ${button('cancel-project', 'Abandonner', `data-id="${p.id}"`)}</p>`;
  }
  html += '</div>';
  if (!draft) html += '<div><h3>Historique</h3><ul class="journal">' + p.history.map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul></div>';
  return html + '</div></div>';
}

// ---------- Fiche de suivi de projet ----------
function projectSheetHtml(p) {
  if (p.type === 'road') return roadSheetHtml(p);
  const tpl = PROJECTS[p.type];
  const site = cellAt(p.x, p.y);
  const d = p.depotId ? depotById(p.depotId) : null;
  const plan = projectPlan(p);
  const draft = p.status === 'draft';
  const seg = p.type === 'segment';
  let html = `
    <div class="bureau-head">
      ${seg ? button('open-project', '← Piste entière', `data-id="${p.parent}"`) : button('back', '← Chantiers')}
      <h2>${p.name}</h2><span class="sub">Porteur : ${ownerName(p)} · ${p.private ? 'montage privé, ouvriers embauchés par la société, matériaux achetés à l’État' : p.entType ? 'financé sur les bénéfices de l’entreprise, qui embauche elle-même' : 'maître d’œuvre : Travaux publics · montage public'} · ${seg ? `${fmt(p.km)} km, ${cellName(cellAt(...p.path[0]))} → ${cellName(cellAt(...p.path[p.path.length - 1]))} · front en ${cellName(site)}` : cellName(site)} · ${statusText(p)}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;

  // En-tête : avancement et ETA
  if (!draft) {
    html += kpis([
      ['Avancement', fmt(p.progress * 100) + ' %'],
      ['ETA', etaText(p)],
      ['Durée minimale', fmt(plan.minWeeks) + ' sem.'],
      ['Facteur limitant', p.status === 'active' ? p.limiting : '—'],
    ]) + bar(p.progress);
    if (p.status === 'active' && p.blockers.length) html += `<p class="warn"><b>${p.working ? 'Ralenti' : 'Arrêté'} :</b> ${p.blockers.join(' ; ')}.</p>`;
  } else {
    const err = siteError(tpl, site);
    html += `<p>${tpl.description}</p><p>Emplacement : <b>${cellName(site)}</b> · ${formatTravel(homeDays(site))} des logements · ${needsCamp(p) ? 'camp d’ouvriers nécessaire' : 'les ouvriers rentrent le soir'} ${button('pick-site', 'Choisir sur la carte…', `data-id="${p.id}"`)}</p>`;
    if (err) html += `<p class="warn">${err}</p>`;
    if (p.materials && p.type !== 'road') html += `<p>Retour en or : ${goldReturn(p.materials, tpl).text}.</p>`;
  }

  html += '<div class="cols">';

  // Matériaux
  html += '<div><h3>Matériaux</h3><table class="grid"><tr><th></th><th>Requis</th><th>Utilisé</th><th>Sur place</th><th>En route</th><th>En entrepôt</th><th>En mer</th></tr>';
  for (const m in p.materials) {
    const w = materialWhere(m, d);
    html += `<tr><td>${GOODS[m].name}</td><td>${qtyLabel(m, p.materials[m])}</td><td>${fmt(p.consumed[m])}</td><td>${fmt(w.site)}</td><td>${fmt(w.road)}</td><td>${fmt(w.port)}</td><td>${fmt(w.sea)}</td></tr>`;
  }
  html += '</table>';
  html += note('Provenance automatique : l’entrepôt le plus proche, puis la production locale, et le Commerce importe le reste par la route la moins chère (prix au marché, douane comprise).');
  html += '</div>';

  // Ouvriers et logement
  html += '<div><h3>Ouvriers et logement</h3><table class="grid"><tr><th></th><th>Travail</th><th>Fait</th><th>Présents</th><th>Plafond</th></tr>';
  for (const q in p.labor) {
    const l = p.labor[q];
    html += `<tr><td>${q}</td><td>${fmt(l.monthMen)} mois-h.</td><td>${fmt(p.laborDone[q])}</td><td>${fmt(p.workers[q])}</td><td>${fmt(l.max)}</td></tr>`;
  }
  html += '</table>';
  if (p.camp) {
    const cs = { active: 'en service', pending: 'chantier fini, à démonter ou laisser', hamlet: 'laissé : hameau non officiel', dismantled: 'démonté' }[p.camp.status];
    html += `<table>${row('Camp d’ouvriers', cs)}${row('Occupants', fmt(p.camp.occupants))}${row('Vivres sur place', fmt(d.stock.food || 0) + ' t')}${p.camp.water ? row('Eau sur place', fmt(d.stock.water || 0) + ' t') : row('Eau', 'fleuve à côté')}</table>`;
    if (p.camp.status === 'pending') html += `<p>Décision en attente au dossier des Travaux publics. ${button('camp-keep', 'Garder le camp', `data-id="${p.id}"`)} ${button('camp-remove', 'Démonter', `data-id="${p.id}"`)}</p>`;
  } else html += note(draft && needsCamp(p) ? 'Un camp sera monté au lancement.' : 'Site dans le rayon de trajet quotidien des logements : pas de camp.');
  html += '</div>';

  // Coûts
  html += '<div><h3>Coûts</h3><table>';
  html += row('Matériaux importés (prévu)', fmt(plan.materials));
  html += row('Salaires (prévu)', fmt(plan.labor));
  if (plan.camp) html += row('Vivres du camp (valeur prévue)', fmt(plan.camp));
  html += row('<b>Total prévu</b>', `<b>${fmt(plan.total)}</b>`);
  if (!draft) html += row('<b>Engagé à ce jour</b>', `<b>${fmt(p.spent)}</b>`);
  html += '</table>';
  if (draft) {
    html += `<p>${button('launch', 'Lancer le chantier', `data-id="${p.id}" ${siteError(tpl, site) ? 'disabled' : ''}`)} ${button('cancel-project', 'Abandonner', `data-id="${p.id}"`)}</p>`;
  }
  html += '</div>';

  // Historique
  if (!draft) html += '<div><h3>Historique</h3><ul class="journal">' + p.history.map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul></div>';
  return html + '</div></div>';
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
    pop: totalPopulation(), coverage: Math.round(coverageShare() * 100), unemployment: Math.round(unemploymentRate() * 100),
    food: hs ? Math.round(hs.coverage * 100) : 100, reserve: Math.round(state.debt.reserve),
    debt: Math.round(state.debt.bonds.reduce((t, b) => t + b.principal, 0)),
    entCash: Math.round(Object.values(state.enterprises).reduce((t, e) => t + e.cash, 0)),
    firms: (state.firms || []).filter(x => !x.closed).length,
    gdp12: Math.round(gdpYear()),
  });
}
const offerText = o => !o ? 'offre' : o.kind === 'agreement' ? `accord commercial avec ${MARKETS[o.country].name} : ${agreementText(o)}` : o.kind === 'loan' ? `prêt de ${MARKETS[o.country].name} : ${fmt(o.amount)} sur ${fmt(o.years)} ans, mensualité ${fmt(o.monthly)}` : o.kind === 'buyer'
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
    case 'recon': return ['Économie', `reconnaissance autour de ${cellName(cellAt(Number(b.dataset.x), Number(b.dataset.y)))}`];
    case 'camp-keep': return p && ['Travaux publics', `garder le camp : ${p.name}`];
    case 'camp-remove': return p && ['Travaux publics', `démonter le camp : ${p.name}`];
    case 'special-order': return ['Commerce', `commande spéciale : ${cargo(ui.spGood, Math.floor(Number(ui.spQty)) || 0)}`];
    case 'launch-mission': return ['Relations extérieures', `mission vers ${MARKETS[ui.mission.country].name} : ${ui.mission.kind === 'agreement' ? 'accord commercial' : ui.mission.kind === 'credit' ? `crédit de ${fmt(ui.mission.amount || 20000)}` : ui.mission.kind === 'explore' ? 'prospection libre' : ui.mission.kind === 'sell' ? `vendre ${cargo(ui.mission.good, ui.mission.monthly)} / mois${ui.mission.price ? ' à ' + fmt(ui.mission.price) : ''}` : `acheter ${GOODS[ui.mission.good].name.toLowerCase()} à ${fmt((ui.mission.factor || 0.9) * 100)} %`}`];
    case 'agreement-contract': toast(contractUnderAgreement(id, btn.dataset.good) || 'Contrat signé'); break;
    case 'accept-offer': return ['Relations extérieures', `offre retenue : ${offerText(o)}`];
    case 'reject-offer': return ['Relations extérieures', `offre écartée : ${offerText(o)}`];
    case 'send-counter': return o && ['Relations extérieures', `contre-proposition : ${offerText(o)}`];
    case 'research-start': { const k = b.dataset.tech; return ['Recherche', `programme de recherche : ${TECHS[k].name} (tutelle : ${bureauName(techMinistry(k))})`]; }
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
    case 'end-contract': { const c = state.contracts.find(x => x.id === id); return c && ['Commerce', `résilier le contrat : ${MARKETS[c.partner].name}, ${GOODS[c.good].name.toLowerCase()}`]; }
    case 'staff-max': { const f = facilityById(id); for (const q in FACILITIES[f.type].max) f.wanted[q] = maxOf(f, q); break; }
    case 'expand-site': { const f = facilityById(id); return f && ['Économie', `agrandir : ${facilityName(f)}`]; }
    case 'friche-takeover': { const f = facilityById(id); return f && ['Économie', `reprendre en régie : ${facilityName(f)} (${fmt(takeoverPrice(f))})`]; }
    case 'friche-demolish': { const f = facilityById(id); return f && ['Économie', `démolir : ${facilityName(f)}`]; }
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
  if (ds.rate) return ['Finances', `${{ customs: 'douane à l’importation', dividend: 'dividende des entreprises publiques', corporate: 'impôt sur les sociétés' }[ds.rate]} : ${v} %`];
  if (ds.channel) return ['Intérieur', `canal ${{ bahari: 'colons de Bahari', visiwani: 'contrats de Visiwani', continent: 'migrants du continent' }[ds.channel]}, ${{ open: 'ouvert', subsidized: 'passage subventionné', renew: 'renouvellement', quotaPerYear: 'quota par an', years: 'durée (ans)', wage: 'salaire (%)' }[ds.field] || ds.field} : ${v}`];
  if (ds.carts) return ['Commerce', `charrettes de ${depotById(Number(ds.carts)).name} : ${v}`];
  if (ds.corps) return ['Travaux publics', `corps des ouvriers ${ds.corps} : ${v}`];
  if (ds.staff) return ['Économie', `effectif ${ds.q} de ${facilityName(facilityById(Number(ds.staff)))} : ${v}`];
  if (ds.reserve) return ['Commerce', `réserve de ${GOODS[ds.good].name.toLowerCase()} à ${depotById(Number(ds.reserve)).name} : ${v}`];
  return null;
}
// Bilan de l'année, le 1er janvier ; rappel en 1865, après cinq ans de mandat
function yearlyChoiceReview(prevYear) {
  recordChoice('Bilan annuel', `fin de l’année ${prevYear}`);
  if (prevYear === 1864) {
    setSpeed(0);
    addLog('1865 : cinq ans de mandat. Le journal des choix est prêt à télécharger (bouton « Journal des choix »).');
    toast('1865 : journal des choix prêt à télécharger');
  }
}
// Téléchargement : un CSV lisible par un tableur (séparateur « ; »), avec l'état du pays à chaque choix
function exportChoices() {
  const cols = [['Date', r => shortDate(r.day)], ['Semaine', r => Math.floor(r.day / 7)], ['Catégorie', r => r.category], ['Choix', r => r.choice], ['Résultat', r => r.result],
    ['Trésorerie', r => r.treasury], ['Solde courant / mois', r => r.current ?? ''], ['Besoin de financement / mois', r => r.monthly], ['Recettes propres / mois', r => r.ownMonth], ['Population', r => r.pop],
    ['Couverture (%)', r => r.coverage], ['Chômage (%)', r => r.unemployment], ['Couverture alimentaire (%)', r => r.food],
    ['Réserve privée', r => r.reserve], ['Dette locale', r => r.debt], ['Trésorerie des entreprises publiques', r => r.entCash], ['Sociétés privées', r => r.firms], ['PIB (12 derniers mois)', r => r.gdp12 ?? '']];
  const cell = v => { const t = String(v ?? ''); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const lines = [cols.map(c => c[0]).join(';'), ...(state.choices || []).map(r => cols.map(c => cell(c[1](r))).join(';'))];
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rasi-journal-des-choix-${gameDate().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ================= Sauvegarde =================
const SAVE_KEY = 'rasi-sauvegarde';
const SAVE_VERSION = 18; // à augmenter quand la forme de l'état change

function toast(msg) {
  ui.lastToast = msg;
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2000);
}

function applyState(s) {
  if (!s || !Array.isArray(s.cells) || s.cells.length !== S * S || !s.landing) throw new Error('format');
  if (s.version > SAVE_VERSION) throw new Error('version');
  const older = s.version !== SAVE_VERSION;
  const fromVersion = s.version || 0;
  state = s;
  state.version = SAVE_VERSION;
  if (older) setTimeout(() => toast('Partie d’une version antérieure : chargée, mais certains éléments récents peuvent manquer'), 2100);
  if (!state.snd) {
    const inKind = createDistribution();
    addLog(`Création de la ${DISTRIBUTION.name} : ${fmt(DISTRIBUTION.capital)} de capital versé par le Trésor, et les stocks de l’État apportés (${fmt(inKind)}).`);
  }
  ensureMoneyState();
  // Une partie d'avant la phase 2 garde ses ministères tels quels (bâtiments considérés comme existants)
  if (fromVersion < 17 && !state.hqGranted) state.hqGranted = [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)];
  hover = selected = null;
  ui.project = null;
  cancelPick();
  afterMapChange();
  render();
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
function writeSlot(id, name) {
  try {
    localStorage.setItem(slotKey(id), JSON.stringify(state));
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
function autoSave() { writeSlot('auto', 'Sauvegarde automatique (chaque mois)'); }
function savesHtml() {
  const list = slotList();
  let html = `<p><input id="saveName" type="text" maxlength="40" placeholder="Nom de la partie" value="Partie du ${shortDate(state.day)}"> <button data-slot-action="new">Sauvegarder la partie en cours</button></p>`;
  if (!list.length) return html + '<p><small>Aucune partie sauvegardée dans ce navigateur.</small></p>';
  html += '<table class="grid"><tr><th>Partie</th><th>Date de jeu</th><th>Trésorerie</th><th>Population</th><th>Enregistrée le</th><th></th></tr>';
  for (const x of list) {
    const when = x.saved ? new Date(x.saved).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
    html += `<tr><td>${x.name}</td><td>${x.game || '—'}</td><td>${x.treasury != null ? fmt(x.treasury) : '—'}</td><td>${x.pop != null ? fmt(x.pop) : '—'}</td><td>${when}</td>`
      + `<td><button data-slot-action="load" data-slot="${x.id}">Charger</button>`
      + (x.id === 'old' ? '' : ` <button data-slot-action="overwrite" data-slot="${x.id}">Écraser</button>`)
      + ` <button data-slot-action="delete" data-slot="${x.id}">Supprimer</button></td></tr>`;
  }
  return html + '</table><p><small>Les sauvegardes restent dans ce navigateur. Pour les garder ailleurs ou changer d’ordinateur : Exporter (fichier), puis Importer.</small></p>';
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
  const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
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

// ================= Interface =================
function cancelPick() {
  pick = null;
  canvas.classList.remove('picking');
  renderHoverInfo();
}

function startPick(p) {
  pick = p;
  canvas.classList.add('picking');
  renderHoverInfo();
  renderMap();
}

function openBureau(id) {
  ui.project = null;
  ui.enterprise = null;
  if (ui.bureau !== id) { ui.bureau = id; ui.tab = 0; }
  render();
}

// Actions des boutons du panneau et du volet (attribut data-action)
function onAction(btn) {
  const id = Number(btn.dataset.id);
  const choice = describeAction(btn);
  ui.lastToast = null;
  switch (btn.dataset.action) {
    case 'close': ui.bureau = null; ui.project = null; ui.enterprise = null; ui.fullscreen = false; break;
    case 'fullscreen': ui.fullscreen = !ui.fullscreen; break;
    case 'tab': ui.tab = Number(btn.dataset.tab); break;
    case 'open-bureau': return openBureau(btn.dataset.id);
    case 'open-project': ui.project = id; ui.enterprise = null; break;
    case 'open-enterprise': ui.enterprise = btn.dataset.type; ui.project = null; break;
    case 'close-cell': ui.cellView = null; break;
    case 'open-sec': ui.project = null; ui.enterprise = null; ui.bureau = btn.dataset.id; ui.secs[btn.dataset.id] = btn.dataset.sec; saveUiPrefs(); break;
    case 'panel-tab': ui.panelTab = btn.dataset.tab; break;
    case 'expand-site': toast(createExpansion(facilityById(id)) || 'Agrandissement lancé'); break;
    case 'friche-takeover': toast(takeOverPublic(facilityById(id)) || 'Friche reprise en régie'); break;
    case 'friche-demolish': toast(demolish(facilityById(id)) || 'Friche démolie'); break;
    case 'expand-warehouse': toast(expandWarehouse(depotById(id)) || 'Agrandissement de l’entrepôt lancé'); break;
    case 'back': ui.project = null; ui.bureau = 'construction'; break;
    case 'prepare': {
      const p = createProject(btn.dataset.type);
      if (ui.catalogHere && selected && p.type !== 'road' && !siteError(PROJECTS[p.type], selected)) { p.x = selected.x; p.y = selected.y; }
      ui.project = p.id;
      break;
    }
    case 'catalog-mode': ui.catalogMode = btn.dataset.mode; ui.catalogFilter = ''; break;
    case 'catalog-filter': ui.catalogFilter = btn.dataset.filter; break;
    case 'pick-site': return startPick({ kind: 'site', projectId: id });
    case 'pick-road-end': return startPick({ kind: 'roadEnd', projectId: id });
    case 'launch': { const err = launchProject(projectById(id)); toast(err || 'Chantier lancé'); break; }
    case 'cancel-project': state.projects = state.projects.filter(p => p.id !== id); ui.project = null; ui.bureau = 'works'; ui.tab = 2; break;
    case 'dossier-accept': { const err = decideDossier(id, 'accept'); if (err) toast(err); break; }
    case 'dossier-postpone': decideDossier(id, 'postpone'); break;
    case 'survey': { const err = startStudy(cellAt(Number(btn.dataset.x), Number(btn.dataset.y))); toast(err || 'Étude détaillée lancée'); break; }
    case 'recon': { const err = startRecon(cellAt(Number(btn.dataset.x), Number(btn.dataset.y))); toast(err || 'Reconnaissance lancée'); break; }
    case 'dossier-refuse': decideDossier(id, 'refuse'); break;
    case 'camp-keep': decideCamp(projectById(id), true); break;
    case 'camp-remove': decideCamp(projectById(id), false); break;
    case 'special-order': toast(placeImport(ui.spGood, Number(ui.spQty), false, GOODS[ui.spGood].fleet ? 'state' : 'snd') || 'Commande passée'); break;
    case 'folder-page': ui.pages[btn.dataset.key] = btn.dataset.title; saveUiPrefs(); break;
    case 'goto-folder': {
      // Ouvrir le dossier s'il est refermé, puis l'amener sous les yeux
      const f = document.getElementById(btn.dataset.target), h3 = f && f.querySelector('h3');
      if (h3 && h3.classList.contains('closed')) { ui.folds[h3.dataset.key] = false; saveUiPrefs(); render(); }
      const g = document.getElementById(btn.dataset.target);
      if (g) { g.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }); g.classList.add('flash'); setTimeout(() => g.classList.remove('flash'), 800); }
      return;
    }
    case 'more': ui.expanded[btn.dataset.key] = !ui.expanded[btn.dataset.key]; saveUiPrefs(); break;
    case 'pick-mission': ui.mission.country = btn.dataset.country; break;
    case 'launch-mission': {
      const md = ui.mission;
      const mandate = md.kind === 'explore' ? { kind: 'explore' } : md.kind === 'agreement' ? { kind: 'agreement' } : md.kind === 'credit' ? { kind: 'credit', amount: md.amount || 20000 } : md.kind === 'sell'
        ? { kind: 'sell', good: md.good, monthly: Math.max(1, md.monthly), price: md.price || Math.round(exportPrice(md.good, md.country)) }
        : { kind: 'buy', good: md.good, price: md.factor || 0.9 };
      toast(launchMission(md.country, mandate) || 'Mission partie');
      break;
    }
    case 'accept-offer': toast(acceptOffer(id) || 'Offre acceptée'); break;
    case 'reject-offer': state.offers = state.offers.filter(o => o.id !== id); break;
    case 'counter-open': ui.counter = ui.counter === id ? null : id; break;
    case 'research-start': { const k = btn.dataset.tech, f = (ui.rs || {})[k] || { mode: 'delay', value: TECHS[k].months }; toast(startProgram(k, f.mode, Number(f.value)) || 'Programme lancé'); break; }
    case 'research-stop': { const k = btn.dataset.tech; R_().programs = R_().programs.filter(p => p.tech !== k); addLog(`Programme de recherche « ${TECHS[k].name} » arrêté.`); break; }
    case 'modernize': toast(modernize(btn.dataset.type) || 'Sites modernisés'); break;
    case 'counter-close': ui.counter = null; break;
    case 'send-counter': { const o = state.offers.find(x => x.id === id); if (o) { const msg = counterOffer(id, readCounterForm(o)); toast(msg); if (!state.offers.includes(o) || o.locked) ui.counter = null; } break; }
    case 'recruit-diplomat': state.diplomats += 1; updateLabor(); addLog(`Les Relations extérieures recrutent un envoyé (${fmt(WAGES.D)} par mois).`); break;
    case 'end-contract': endContract(id); break;
  }
  if (choice) recordChoice(choice[0], choice[1], ui.lastToast || '');
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  render();
}

function onMapClick(c) {
  if (pick && pick.kind === 'roadEnd') {
    const p = projectById(pick.projectId);
    const port = portDepot();
    if (!roadPoints().some(q => q.x === c.x && q.y === c.y)) return toast('Une route ne relie que des entrepôts (ports compris), des bourgs ou l’avant-poste.');
    p.dest = { x: c.x, y: c.y };
    planRoad(p);
    if (!p.plan.length) return toast('Aucun tracé possible jusqu’à cette case.');
    cancelPick();
  } else if (pick && pick.kind === 'site') {
    const p = projectById(pick.projectId);
    const err = siteError(PROJECTS[p.type], c);
    if (err) return toast(err);
    p.x = c.x; p.y = c.y;
    cancelPick();
  } else selected = c;
  render();
}

function setupUi() {
  // Vitesses
  const speeds = document.getElementById('speeds');
  for (const m of SPEEDS) {
    const dps = m * BASE_DAYS_PER_SECOND;
    const label = m === 0 ? '❚❚' : '×' + (m === 0.5 ? '½' : m);
    const title = m === 0 ? 'Pause' :
      dps < 1 ? `1 jour toutes les ${fmt(1 / dps)} s` : `${fmt(dps)} jour${Math.round(dps) > 1 ? 's' : ''} par seconde`;
    speeds.insertAdjacentHTML('beforeend', `<button data-speed="${m}" title="${title}">${label}</button>`);
  }
  speeds.addEventListener('click', e => { if (e.target.dataset.speed) setSpeed(Number(e.target.dataset.speed)); });
  document.getElementById('step').addEventListener('click', () => { setSpeed(0); do advanceDay(); while (state.day % 7); });
  document.getElementById('dossiersBtn').addEventListener('click', () => openBureau('governor'));
  document.getElementById('save').addEventListener('click', saveGame);
  document.getElementById('load').addEventListener('click', loadGame);
  document.getElementById('savesBody')?.addEventListener('click', savesClick);
  document.getElementById('savesClose')?.addEventListener('click', () => document.getElementById('savesDialog').close());
  document.getElementById('export').addEventListener('click', exportGame);
  const choicesBtn = document.getElementById('choices');
  if (choicesBtn) choicesBtn.addEventListener('click', exportChoices);
  const file = document.getElementById('importFile');
  document.getElementById('import').addEventListener('click', () => file.click());
  file.addEventListener('change', () => { if (file.files[0]) importGame(file.files[0]); file.value = ''; });
  document.getElementById('new').addEventListener('click', () => {
    if (!confirm('Commencer une nouvelle partie ? La partie en cours sera perdue si elle n’est pas sauvegardée.')) return;
    setSpeed(0); newGame(); hover = selected = null; ui.project = null; cancelPick(); render();
  });

  // Menu des bureaux, à gauche
  const nav = document.getElementById('bureaus');
  let group = '';
  for (const b of BUREAUS) {
    if (b.group !== group) { group = b.group; nav.insertAdjacentHTML('beforeend', `<h4>${group}</h4>`); }
    nav.insertAdjacentHTML('beforeend', `<button data-bureau="${b.id}">${b.name}</button>`);
  }
  nav.addEventListener('click', e => {
    const id = e.target.dataset && e.target.dataset.bureau;
    if (!id) return;
    if (ui.bureau === id && !ui.project) { ui.bureau = null; render(); } else openBureau(id);
  });

  // Boutons du panneau et du volet
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    e.preventDefault();
    onAction(btn);
  });
  // Saisies du volet : valeurs gardées dans ui ; réserves des entrepôts dans l'état
  const drawer = document.getElementById('bureau');
  drawer.addEventListener('input', e => {
    const k = { spGood: 'spGood', spQty: 'spQty' }[e.target.id];
    if (k) { ui[k] = e.target.value; updateQuotes(); }
    // Curseur de budget : la valeur s'affiche en direct, l'effet s'applique au relâchement
    if (e.target.dataset.budget) {
      state.budgets[e.target.dataset.budget] = Number(e.target.value) / 100;
      e.target.nextElementSibling.textContent = fmt(Number(e.target.value)) + ' %';
    }
  });
  drawer.addEventListener('change', e => {
    const choice = describeInput(e.target);
    if (choice) recordChoice(choice[0], choice[1]);
    if (e.target.dataset.budget) { e.target.blur(); computeCoverage(); render(); return; }
    if (e.target.id === 'journalFilter') { ui.journalFilter = e.target.value; render(); return; }
    if ('catalogHere' in e.target.dataset) { ui.catalogHere = e.target.checked; render(); return; }
    if (e.target.dataset.road) {
      const p = projectById(Number(e.target.dataset.id)), k = e.target.dataset.road;
      if (k === 'paved') p.paved = e.target.value === '1';
      else { const [x, y] = e.target.value.split(',').map(Number); p[k] = { x, y }; }
      planRoad(p);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.mission) {
      const k = e.target.dataset.mission, v = e.target.value;
      if (k === 'monthly') ui.mission.monthly = Math.max(1, Math.floor(Number(v) || 1));
      else if (k === 'amount') ui.mission.amount = Math.max(500, Math.floor(Number(String(v).replace(/\s/g, '')) || 0));
      else if (k === 'price') ui.mission.price = Math.max(0, Number(v) || 0);
      else if (k === 'factor') ui.mission.factor = clamp(Number(v) || 90, 50, 150) / 100;
      else { ui.mission[k] = v; if (k !== 'kind' || v !== 'sell') ui.mission.price = 0; }
      if (k === 'good' || k === 'country') ui.mission.price = 0;
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.channel) {
      const ch = state.channels[e.target.dataset.channel], f = e.target.dataset.field;
      if (e.target.type === 'checkbox') ch[f] = e.target.checked;
      else if (f === 'wage') ch.wage = clamp(Number(e.target.value) || 100, 100, 200) / 100;
      else if (f === 'years') ch.years = clamp(Math.round(Number(e.target.value) || 2), 2, 3);
      else ch[f] = Math.max(0, Math.floor(Number(e.target.value) || 0));
      if (f === 'open' && ch.open) addLog(`L’Intérieur ouvre le canal : ${{ bahari: 'colons de Bahari', visiwani: 'travailleurs sous contrat de Visiwani', continent: 'migrants du continent' }[e.target.dataset.channel]}.`);
      updateLabor();
      render();
      return;
    }
    if (e.target.dataset.rs) {
      const k = e.target.dataset.rs, f = (ui.rs = ui.rs || {})[k] = ui.rs[k] || { mode: 'delay', value: TECHS[k].months };
      if (e.target.dataset.rsf === 'mode') { f.mode = e.target.value; f.value = f.mode === 'delay' ? TECHS[k].months : Math.round(TECHS[k].effort); }
      else f.value = Math.max(1, Number(e.target.value) || 1);
      render();
      return;
    }
    if (e.target.dataset.rate) {
      const v = Math.max(0, Number(e.target.value) || 0) / 100;
      if (e.target.dataset.rate === 'customs') state.customsRate = Math.min(TRADE_TAX.customsMax, v);
      else if (e.target.dataset.rate === 'corporate') state.corporateTaxRate = Math.min(0.5, v);
      else if (e.target.dataset.rate === 'entReserve') state.entReserveMonths = clamp(Math.round(v * 100), 0, 24);
      else state.dividendRate = Math.min(1, v);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.carts) {
      // Affecter des charrettes à un entrepôt : prises à la flotte du port, ou rendues au port
      const w = depotById(Number(e.target.dataset.carts)), port = portDepot();
      const want = Math.max(0, Math.floor(Number(e.target.value) || 0));
      const delta = Math.min(want - (w.carts || 0), port.carts || 0);
      w.carts = (w.carts || 0) + delta;
      port.carts -= delta;
      if (delta) addLog(`${fmt(Math.abs(delta))} charrettes ${delta > 0 ? `quittent le port pour ${w.name}` : `reviennent de ${w.name} au port`}.`);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.corps) {
      state.corps[e.target.dataset.corps] = Math.max(0, Math.floor(Number(e.target.value) || 0));
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.staff) {
      const f = facilityById(Number(e.target.dataset.staff)), q = e.target.dataset.q;
      f.wanted[q] = clamp(Math.floor(Number(e.target.value) || 0), 0, maxOf(f, q));
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.reserve) {
      const w = depotById(Number(e.target.dataset.reserve));
      w.reserve = w.reserve || {};
      w.reserve[e.target.dataset.good] = Math.max(0, Math.floor(Number(e.target.value) || 0));
      e.target.blur();
      render();
    }
  });

  // Calques
  const layerBar = document.getElementById('layers');
  for (const l of LAYERS) {
    layerBar.insertAdjacentHTML('beforeend', `<label><input type="checkbox" data-layer="${l.id}" ${layersOn[l.id] ? 'checked' : ''}> ${l.name}</label>`);
  }
  layerBar.addEventListener('change', e => { layersOn[e.target.dataset.layer] = e.target.checked; renderMap(); });

  // Carte
  const cellFromEvent = e => {
    const r = canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left - view.ox) / view.zoom, my = (e.clientY - r.top - view.oy) / view.zoom;
    return cellAt(Math.floor(mx / view.cell), Math.floor(my / view.cell));
  };
  // Molette : zoom centré sur le curseur
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? ZOOM.step : 1 / ZOOM.step);
  }, { passive: false });
  // Glisser : déplacer la carte (un clic sans déplacement reste un clic sur une case)
  let drag = null;
  canvas.addEventListener('mousedown', e => { if (e.button === 0) drag = { x: e.clientX, y: e.clientY, ox: view.ox, oy: view.oy, moved: false }; });
  window.addEventListener('mouseup', () => { if (drag) { canvas.classList.remove('dragging'); setTimeout(() => { drag = null; }, 0); } });
  canvas.addEventListener('mousemove', e => {
    if (drag && e.buttons === 1) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (drag.moved || Math.abs(dx) + Math.abs(dy) > 4) {
        drag.moved = true;
        canvas.classList.add('dragging');
        view.ox = drag.ox + dx;
        view.oy = drag.oy + dy;
        clampView();
        renderMap();
        return;
      }
    }
    const c = cellFromEvent(e);
    if (c === hover) return;
    hover = c;
    renderMap();
    renderHoverInfo();
  });
  canvas.addEventListener('mouseleave', () => { hover = null; renderMap(); renderHoverInfo(); });
  canvas.addEventListener('click', e => { if (drag && drag.moved) return; const c = cellFromEvent(e); if (c) onMapClick(c); });
  // Double-clic : la case en grand, avec tout ce qu'elle contient
  canvas.addEventListener('dblclick', e => { const c = cellFromEvent(e); if (c && !pick) { ui.cellView = { x: c.x, y: c.y }; renderCellView(); } });
  // Boutons de zoom
  const center = () => [view.cell * S / 2, view.cell * S / 2];
  document.getElementById('zoomIn').addEventListener('click', () => zoomAt(...center(), ZOOM.step * ZOOM.step));
  document.getElementById('zoomOut').addEventListener('click', () => zoomAt(...center(), 1 / (ZOOM.step * ZOOM.step)));
  document.getElementById('zoomReset').addEventListener('click', () => zoomAt(0, 0, ZOOM.min / view.zoom));

  // Clavier : espace = pause/reprise, + et − = accélérer ou ralentir, Échap = annuler un choix
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ui.cellView) { ui.cellView = null; renderCellView(); return; }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const i = SPEEDS.indexOf(speed);
    if (e.key === 'Escape') { cancelPick(); renderMap(); }
    else if (e.key === ' ') { e.preventDefault(); setSpeed(speed ? 0 : 1); }
    else if (e.key === '+') setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)]);
    else if (e.key === '-') setSpeed(SPEEDS[Math.max(0, i - 1)]);
  });

  window.addEventListener('resize', resizeCanvas);
}

// Démarrage : l'horloge part en premier, pour qu'aucune erreur d'interface ne puisse l'empêcher de tourner
requestAnimationFrame(frame);
newGame();
try { setupUi(); } catch (e) { console.error(e); toast('Page incomplète : rechargez-la (Ctrl+F5).'); }
setSpeed(0);
render();
resizeCanvas();
