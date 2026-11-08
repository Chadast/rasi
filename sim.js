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

  return { cells, riverPath };
}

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
let travel = null; // temps de trajet entre cases (jours), cache S²×S²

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
    // Hypothèse du prototype : une préfecture provisoire au site de débarquement
    offices: [{ type: 'prefecture', x: landing.x, y: landing.y }],
    depots: [{ id: 1, name: PORT.name, x: landing.x, y: landing.y, stock: { ...START_STOCK } }],
    port: { depotId: 1, unloadTPerWeek: PORT.beachUnloadTPerWeek, anchorage: findAnchorage(cells, landing), lastUnloadedT: 0 },
    carts: TRANSPORT.startCarts,
    cartsUsed: 0,
    ships: [],      // navires commandés : en mer, puis au mouillage
    transports: [], // ordres de transport du port vers un dépôt
    inTransit: [],  // chargements sur la route
    pendingImports: 0,
    shipCount: 0,
    nextId: 2,
    log: [],
    lastWeek: null,
  };
  afterMapChange();
  addLog(`Débarquement de ${fmt(START.colonists)} colons. Le navire a laissé ${fmt(START_STOCK.food)} t de vivres, ${fmt(START_STOCK.tools)} caisses d’outils et ${fmt(TRANSPORT.startCarts)} charrettes.`);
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
const depotAt = c => state.depots.find(d => d.x === c.x && d.y === c.y);
const cellOf = o => cellAt(o.x, o.y);
const dateOf = day => new Date(Date.UTC(START.year, 0, 1 + day));
const shortDate = day => dateOf(day).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const qtyLabel = (good, q) => `${fmt(q)} ${GOODS[good].unit}`;

function addLog(msg) {
  state.log.unshift({ day: state.day, msg });
  if (state.log.length > 40) state.log.length = 40;
}

// À appeler quand le terrain, les routes ou les bureaux changent
function afterMapChange() {
  for (const c of state.cells) {
    const speed = TERRAINS[c.terrain].speed * (c.forest ? FOREST_SPEED : 1);
    c.cross = speed > 0 ? MAP.cellKm / (WALK_KM_PER_DAY * speed) : Infinity;
  }
  rebuildTravelCache();
  computeCoverage();
}

// Dijkstra depuis chaque case de terre (8 voisins). Calculé une fois, recalculé si une route change.
function rebuildTravelCache() {
  const N = S * S;
  travel = new Float32Array(N * N).fill(Infinity);
  const land = [];
  for (let i = 0; i < N; i++) if (isLandCell(state.cells[i])) land.push(i);
  for (const src of land) {
    const dist = travel.subarray(src * N, src * N + N);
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
          const step = (state.cells[u].cross + v.cross) / 2 * (dx && dy ? Math.SQRT2 : 1);
          if (best + step < dist[vi]) dist[vi] = best + step;
        }
      }
    }
  }
}
const travelDays = (a, b) => travel[idx(a.x, a.y) * S * S + idx(b.x, b.y)];

// Couverture : pleine dans un rayon, puis décroissante jusqu'à zéro ; meilleure valeur retenue
function computeCoverage() {
  for (const c of state.cells) {
    let best = 0;
    if (isLandCell(c)) {
      for (const o of state.offices) {
        const t = OFFICE_TYPES[o.type];
        const d = Math.hypot(c.x - o.x, c.y - o.y) * MAP.cellKm;
        const v = d <= t.fullKm ? 1 : d >= t.zeroKm ? 0 : 1 - (d - t.fullKm) / (t.zeroKm - t.fullKm);
        best = Math.max(best, v);
      }
    }
    c.coverage = best;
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

// Comptes récurrents d'une semaine (montants hebdomadaires = mensuels ÷ 4,33), hors importations
function weeklyAccounts() {
  const tax = totalPopulation() * WAGES.N * START.taxRate / WEEKS_PER_MONTH;
  const endowment = currentEndowment() / WEEKS_PER_YEAR;
  const opex = state.offices.reduce((s, o) => s + OFFICE_TYPES[o.type].opexMonth, 0) / WEEKS_PER_MONTH;
  const transport = state.carts * TRANSPORT.driverWageMonth / WEEKS_PER_MONTH;
  return { tax, endowment, opex, transport, net: tax + endowment - opex - transport };
}

// ================= Importations =================
function importQuote(good, qty) {
  const g = GOODS[good];
  const tons = qty * g.tons;
  return {
    tons,
    ships: Math.max(1, Math.ceil(tons / IMPORT.shipCapacityT)),
    freight: tons * IMPORT.freightPerTon,
    cost: qty * g.importPrice + tons * IMPORT.freightPerTon,
    arriveDay: state.day + (IMPORT.loadingWeeks + IMPORT.crossingWeeks) * 7,
  };
}

// Commande à l'étranger : une ou plusieurs cargaisons, payées au prochain tick (étape 7)
function placeImport(good, qty) {
  qty = Math.floor(qty);
  if (!(qty > 0)) return 'Quantité invalide.';
  const g = GOODS[good];
  const q = importQuote(good, qty);
  if (q.cost > state.treasury - state.pendingImports) return 'Trésorerie insuffisante pour cette commande.';
  const perShip = IMPORT.shipCapacityT / g.tons;
  for (let left = qty; left > 0; left -= perShip) {
    const name = IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length];
    state.ships.push({ id: state.nextId++, name, good, qty: Math.min(left, perShip), orderDay: state.day, arriveDay: q.arriveDay, status: 'sea' });
  }
  state.pendingImports += q.cost;
  addLog(`Commande à ${IMPORT.origin} : ${qtyLabel(good, qty)} de ${g.name.toLowerCase()} pour ${fmt(q.cost)}, ${q.ships} navire${q.ships > 1 ? 's' : ''}, arrivée prévue le ${shortDate(q.arriveDay)}.`);
  return null;
}

// ================= Transport à terre =================
// Ordre de transport du port vers une case : crée le dépôt de destination s'il n'existe pas
function placeTransport(good, qty, cell) {
  qty = Math.floor(qty);
  if (!(qty > 0)) return 'Quantité invalide.';
  if (!isLandCell(cell)) return 'La destination doit être à terre.';
  if (cell.x === state.landing.x && cell.y === state.landing.y) return 'La destination doit être hors du port.';
  if (!isFinite(travelDays(cellOf(portDepot()), cell))) return 'Destination inaccessible à pied.';
  let d = depotAt(cell);
  if (!d) {
    d = { id: state.nextId++, name: 'Dépôt ' + cellName(cell), x: cell.x, y: cell.y, stock: {} };
    state.depots.push(d);
  }
  state.transports.push({ id: state.nextId++, good, qty, total: qty, from: state.port.depotId, to: d.id, blocked: null });
  addLog(`Ordre de transport : ${qtyLabel(good, qty)} de ${GOODS[good].name.toLowerCase()} du port vers ${d.name}.`);
  return null;
}

const tripDays = o => Math.max(0.25, travelDays(cellOf(depotById(o.from)), cellOf(depotById(o.to))));
// Tonnes qu'une charrette transporte par semaine sur ce trajet (aller et retour)
const cartTonsPerWeek = o => TRANSPORT.cartTons * 7 / (2 * tripDays(o));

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
    if (!order && !stillMoving) addLog(`Livraison terminée : ${qtyLabel(t.good, t.total)} de ${GOODS[t.good].name.toLowerCase()} à ${d.name}.`);
  }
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
  state.week += 1;     // 1. la date a avancé jour par jour : compter la semaine
  advanceShips();      // 2. navires d'importation        (jalon 2)
  unloadPort();        // 3. déchargement au port          (jalon 2)
  transportGoods();    // 4. transport vers chantiers      (jalon 2)
  produce();           // 5. production locale             (jalon 6)
  workSites();         // 6. chantiers                     (jalon 3)
  payAndCollect();     // 7. dépenses et recettes
  checkThresholds();   // 8. seuils et dossiers            (jalon 5)
  render();            // 9. redessiner
}

function produce() {}
function workSites() {}
function checkThresholds() {}

// 2. Les navires arrivés mouillent devant le port
function advanceShips() {
  for (const s of state.ships) {
    if (s.status !== 'sea' || state.day < s.arriveDay) continue;
    s.status = 'anchor';
    addLog(`Le navire ${s.name} mouille devant le port avec ${qtyLabel(s.good, s.qty)} de ${GOODS[s.good].name.toLowerCase()}.`);
  }
}

// 3. Déchargement dans la limite de la capacité du port, navires servis dans l'ordre d'arrivée
function unloadPort() {
  let cap = state.port.unloadTPerWeek;
  const port = portDepot();
  for (const s of state.ships) {
    if (s.status !== 'anchor' || cap <= 1e-9) continue;
    const g = GOODS[s.good];
    const n = Math.min(s.qty, g.fleet ? Math.floor(cap / g.tons) : cap / g.tons); // une charrette se décharge entière
    if (n <= 0) continue;
    s.qty -= n;
    cap -= n * g.tons;
    if (g.fleet) state.carts += n;
    else port.stock[s.good] = (port.stock[s.good] || 0) + n;
    if (s.qty <= 1e-6) {
      s.status = 'done';
      addLog(`Le navire ${s.name} a fini de décharger.`);
    }
  }
  state.ships = state.ships.filter(s => s.status !== 'done');
  state.port.lastUnloadedT = state.port.unloadTPerWeek - cap;
}

// 4. Expédition par charrettes : chaque ordre prend les charrettes libres, dans l'ordre
function transportGoods() {
  let free = state.carts;
  for (const o of state.transports) {
    const from = depotById(o.from);
    const available = from.stock[o.good] || 0;
    const want = Math.min(o.qty, available);
    if (want <= 1e-9) { o.blocked = `stock vide ${from.id === state.port.depotId ? 'au port' : 'à ' + from.name}, en attente d’arrivage`; continue; }
    if (free <= 1e-9) { o.blocked = 'toutes les charrettes sont occupées'; continue; }
    const unitsPerCart = cartTonsPerWeek(o) / GOODS[o.good].tons;
    const carts = Math.min(free, want / unitsPerCart);
    const sent = carts * unitsPerCart;
    free -= carts;
    from.stock[o.good] = available - sent;
    o.qty -= sent;
    o.blocked = null;
    state.inTransit.push({ order: o.id, good: o.good, qty: sent, total: o.total, to: o.to, arriveDay: state.day + Math.ceil(tripDays(o)) });
  }
  state.cartsUsed = state.carts - free;
  state.transports = state.transports.filter(o => o.qty > 1e-6);
}

// 7. Dépenses et recettes de la semaine, importations commandées comprises
function payAndCollect() {
  const a = weeklyAccounts();
  a.imports = state.pendingImports;
  a.net -= a.imports;
  state.pendingImports = 0;
  state.treasury += a.net;
  state.lastWeek = a;
}

// ================= Vitesse et horloge =================
let speed = 0, acc = 0, lastFrame = performance.now();

function setSpeed(s) {
  speed = s;
  acc = 0;
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === s));
}

function frame(now) {
  const dt = Math.min(now - lastFrame, 250);
  lastFrame = now;
  if (speed > 0) {
    acc += dt;
    const interval = 1000 / (speed * BASE_DAYS_PER_SECOND); // ms par jour de jeu
    while (acc >= interval) { acc -= interval; advanceDay(); }
  }
  requestAnimationFrame(frame);
}

// ================= Rendu =================
const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');
const view = { cell: 30 };
const layersOn = { relief: true, coverage: false, population: true, flows: true, sites: false };
let hover = null, selected = null, openBureau = null;
let pickTransport = null; // { good, qty } pendant le choix de la destination sur la carte
let formsFor = null;      // case pour laquelle les formulaires du panneau sont construits

function resizeCanvas() {
  const box = canvas.parentElement;
  const size = Math.max(200, Math.min(box.clientWidth, box.clientHeight) - 8);
  const dpr = window.devicePixelRatio || 1;
  view.cell = Math.floor(size / S);
  const px = view.cell * S;
  canvas.style.width = px + 'px';
  canvas.style.height = px + 'px';
  canvas.width = px * dpr;
  canvas.height = px * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
  renderHoverInfo();
}

function renderMap() {
  if (!state) return;
  const k = view.cell, W = k * S;
  ctx.clearRect(0, 0, W, W);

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
    if (d.id === state.port.depotId) continue;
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
    ctx.strokeStyle = '#7a3e12';
    ctx.lineWidth = Math.max(2, k * 0.1);
    ctx.setLineDash([k * 0.25, k * 0.15]);
    for (const [a, b] of active.values()) {
      const A = depotById(a), B = depotById(b);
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
    const anc = state.port.anchorage;
    let n = 0;
    for (const s of state.ships) {
      const left = s.arriveDay - state.day;
      if (s.status === 'sea' && left > 4) continue;
      const p = s.status === 'anchor' ? 1 : clamp(1 - left / 4, 0, 1);
      const off = (n++ % 3 - 1) * 0.3;
      drawShip((anc.x + 0.5 + off) * k, (anc.y + 0.5 + (S + 1 - anc.y) * (1 - p)) * k, k);
    }
  }

  // Choix de la destination d'un transport
  if (pickTransport && hover && isLandCell(hover)) {
    const P = portDepot();
    ctx.strokeStyle = '#d9a400';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo((P.x + 0.5) * k, (P.y + 0.5) * k);
    ctx.lineTo((hover.x + 0.5) * k, (hover.y + 0.5) * k);
    ctx.stroke();
    ctx.setLineDash([]);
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

  // Échelle et nord
  ctx.fillStyle = ctx.strokeStyle = '#f3ede0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(k * 0.5, W - k * 0.5); ctx.lineTo(k * 2.5, W - k * 0.5);
  ctx.moveTo(k * 0.5, W - k * 0.65); ctx.lineTo(k * 0.5, W - k * 0.35);
  ctx.moveTo(k * 2.5, W - k * 0.65); ctx.lineTo(k * 2.5, W - k * 0.35);
  ctx.stroke();
  ctx.font = `${Math.max(9, k * 0.32) | 0}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('10 km', k * 1.5, W - k * 0.6);
  ctx.textBaseline = 'middle';
  ctx.fillText('N ↑', W - k * 0.8, W - k * 0.5);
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
  const monthly = weeklyAccounts().net * WEEKS_PER_MONTH;
  const bal = document.getElementById('balance');
  bal.textContent = fmtSigned(monthly);
  bal.className = monthly < 0 ? 'neg' : 'pos';
  document.getElementById('population').textContent = fmt(totalPopulation());
  document.getElementById('coverage').textContent = fmt(coverageShare() * 100) + ' %';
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
  if (pickTransport) {
    const dest = hover && isLandCell(hover) ? ` · ${cellName(hover)} : ${formatTravel(travelDays(cellOf(portDepot()), hover))} de trajet` : '';
    el.innerHTML = `<b>Destination du transport</b> (${qtyLabel(pickTransport.good, pickTransport.qty)} de ${GOODS[pickTransport.good].name.toLowerCase()}) : cliquez une case · Échap pour annuler${dest}`;
    return;
  }
  const c = hover;
  if (!c) { el.textContent = 'Survolez une case pour la décrire ; cliquez pour l’ouvrir.'; return; }
  let t = `${cellName(c)} · ${TERRAINS[c.terrain].name}${c.forest ? ', boisé' : ''}`;
  if (isLandCell(c)) t += ` · ${fmt(c.alt)} m · ${formatTravel(travelDays(cellOf(portDepot()), c))} du port`;
  if (c.pop) t += ` · ${fmt(c.pop)} hab.`;
  const d = depotAt(c);
  if (d) t += ` · ${d.name}`;
  el.textContent = t;
}

function renderPanel() {
  const panel = document.getElementById('panel');
  const c = selected || cellAt(state.landing.x, state.landing.y);
  if (formsFor !== c) {
    panel.innerHTML = '<div id="liveTop"></div><div id="forms"></div><div id="liveBottom"></div>';
    document.getElementById('forms').innerHTML = formsHtml(c);
    formsFor = c;
    updateQuotes();
  }
  document.getElementById('liveTop').innerHTML = cellHtml(c) + depotHtml(c);
  document.getElementById('liveBottom').innerHTML = accountsHtml() + journalHtml();
}

function cellHtml(c) {
  let html = `<h2>Case ${cellName(c)}</h2>`;
  html += `<p class="sub">${fmt(c.x * MAP.cellKm)}–${fmt((c.x + 1) * MAP.cellKm)} km est · ${fmt(c.y * MAP.cellKm)}–${fmt((c.y + 1) * MAP.cellKm)} km sud de la frontière</p>`;
  html += '<table>';
  html += row('Terrain', TERRAINS[c.terrain].name + (c.forest ? ', boisé' : ''));
  if (isLandCell(c)) {
    html += row('Altitude', fmt(c.alt) + ' m');
    html += row('Gisement', 'inconnu (non prospecté)');
    html += row('Population', fmt(c.pop));
    html += row('Couverture', fmt(c.coverage * 100) + ' %' + (c.coverage > 0.5 ? ' (administrée)' : ''));
    html += row('Traversée', formatTravel(c.cross));
    html += row('Depuis le port', formatTravel(travelDays(cellOf(portDepot()), c)));
  }
  html += '</table>';
  if (c.x === state.landing.x && c.y === state.landing.y) html += '<p class="note">Site de débarquement des colons, près de l’embouchure du fleuve. Une préfecture provisoire y siège.</p>';
  return html;
}

const stockRows = stock => {
  const goods = Object.keys(GOODS).filter(g => (stock[g] || 0) >= 0.5);
  return goods.length ? goods.map(g => row(GOODS[g].name, qtyLabel(g, stock[g]))).join('') : row('Vide', '');
};

function transportLine(o) {
  const inRoad = state.inTransit.filter(t => t.order === o.id).reduce((s, t) => s + t.qty, 0);
  let html = `<li><b>${qtyLabel(o.good, o.total)} de ${GOODS[o.good].name.toLowerCase()}</b> → ${depotById(o.to).name}<br>`;
  html += `${qtyLabel(o.good, o.qty)} à expédier · ${qtyLabel(o.good, inRoad)} en route · ${formatTravel(tripDays(o))} de trajet`;
  if (o.blocked) html += `<br><span class="warn">Bloqué : ${o.blocked}.</span>`;
  return html + '</li>';
}

function depotHtml(c) {
  const d = depotAt(c);
  if (!d) return '';
  const isPort = d.id === state.port.depotId;
  let html = `<h3>${isPort ? 'Stock du port' : d.name}</h3><table>${stockRows(d.stock)}</table>`;

  if (!isPort) {
    const coming = {};
    for (const o of state.transports) if (o.to === d.id) coming[o.good] = (coming[o.good] || 0) + o.qty;
    for (const t of state.inTransit) if (t.to === d.id) coming[t.good] = (coming[t.good] || 0) + t.qty;
    const goods = Object.keys(coming).filter(g => coming[g] >= 0.5);
    if (goods.length) html += `<h3>Attendu à ce dépôt</h3><table>${goods.map(g => row(GOODS[g].name, qtyLabel(g, coming[g]))).join('')}</table>`;
    return html;
  }

  html += '<h3>Port</h3><table>';
  html += row('Déchargement', `${fmt(state.port.unloadTPerWeek)} t / semaine<br><small>à la plage, sans quai</small>`);
  html += row('Déchargé la semaine passée', fmt(state.port.lastUnloadedT) + ' t');
  html += row('Charrettes', `${fmt(state.carts)} (${fmt(state.cartsUsed)} occupées)`);
  html += '</table>';

  html += '<h3>Navires</h3>';
  if (!state.ships.length) html += '<p class="note">Aucun navire attendu.</p>';
  else {
    html += '<ul class="list">';
    for (const s of state.ships) {
      const what = `${qtyLabel(s.good, s.qty)} de ${GOODS[s.good].name.toLowerCase()}`;
      html += s.status === 'anchor'
        ? `<li><b>${s.name}</b> · au mouillage<br>reste ${what} à décharger</li>`
        : `<li><b>${s.name}</b> · en mer<br>${what}, arrivée le ${shortDate(s.arriveDay)}</li>`;
    }
    html += '</ul>';
  }

  const orders = state.transports.filter(o => o.from === d.id);
  html += '<h3>Transports en cours</h3>';
  html += orders.length ? `<ul class="list">${orders.map(transportLine).join('')}</ul>` : '<p class="note">Aucun transport en cours.</p>';
  return html;
}

// Formulaires du port : reconstruits seulement quand la case sélectionnée change
function formsHtml(c) {
  const d = depotAt(c);
  if (!d || d.id !== state.port.depotId) return '';
  const opts = goods => goods.map(g => `<option value="${g}">${GOODS[g].name} (${GOODS[g].unit})</option>`).join('');
  const all = Object.keys(GOODS), stockable = all.filter(g => !GOODS[g].fleet);
  return `
    <h3>Commander à l’étranger</h3>
    <div class="form"><select id="impGood">${opts(all)}</select><input id="impQty" type="number" min="1" step="1" value="50"><button id="impBtn">Commander</button></div>
    <p class="quote" id="impQuote"></p>
    <h3>Transporter depuis le port</h3>
    <div class="form"><select id="trGood">${opts(stockable)}</select><input id="trQty" type="number" min="1" step="1" value="20"><button id="trBtn">Destination…</button></div>
    <p class="quote" id="trQuote">Choisissez ensuite la case de destination sur la carte.</p>`;
}

function updateQuotes() {
  const el = document.getElementById('impQuote');
  if (!el) return;
  const good = document.getElementById('impGood').value;
  const qty = Math.floor(Number(document.getElementById('impQty').value));
  if (!(qty > 0)) { el.textContent = 'Quantité invalide.'; return; }
  const q = importQuote(good, qty);
  const short = q.cost > state.treasury - state.pendingImports;
  el.innerHTML = `Coût ${fmt(q.cost)} (dont fret ${fmt(q.freight)}) · ${fmt(q.tons)} t · ${q.ships} navire${q.ships > 1 ? 's' : ''} · arrivée le ${shortDate(q.arriveDay)}`
    + ` · déchargement ≈ ${fmt(Math.ceil(q.tons / state.port.unloadTPerWeek))} sem.`
    + (short ? '<br><span class="warn">Trésorerie insuffisante.</span>' : '');
}

function accountsHtml() {
  const a = state.lastWeek || weeklyAccounts();
  let html = `<h3>${state.lastWeek ? 'Comptes de la semaine écoulée' : 'Comptes prévus par semaine'}</h3><table>`;
  html += row('Impôt sur les revenus', fmtSigned(a.tax));
  html += row('Dotation de la commission', fmtSigned(a.endowment));
  html += row('Fonctionnement des bureaux', fmtSigned(-a.opex));
  html += row('Charretiers', fmtSigned(-a.transport));
  if (a.imports) html += row('Importations', fmtSigned(-a.imports));
  html += row('<b>Solde</b>', `<b>${fmtSigned(a.net)}</b>`);
  html += '</table>';
  if (state.pendingImports) html += `<p class="note">Commandes à payer au prochain tick : ${fmt(state.pendingImports)}</p>`;
  return html;
}

function journalHtml() {
  if (!state.log.length) return '';
  return '<h3>Journal</h3><ul class="journal">' +
    state.log.slice(0, 12).map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul>';
}

// Contenu d'un bureau : volet en bas de l'écran, sous la carte
function renderBureau() {
  const el = document.getElementById('bureau');
  el.hidden = !openBureau;
  document.body.classList.toggle('bureau-open', !!openBureau);
  document.querySelectorAll('#bureaus button').forEach(b => b.classList.toggle('active', b.dataset.bureau === openBureau));
  requestAnimationFrame(resizeCanvas); // la carte cède de la place au volet
  if (!openBureau) return;
  const b = BUREAUS.find(x => x.id === openBureau);
  el.innerHTML = `
    <div class="bureau-head">
      <h2>${b.name}</h2><span class="sub">${b.group === 'Institutions' ? 'Institution' : 'Ministère'}</span>
      <div class="tabs">${BUREAU_TABS.map((t, i) => `<button ${i ? 'disabled' : 'class="active"'}>${t}</button>`).join('')}</div>
      <button class="close" id="closeBureau" title="Fermer">✕</button>
    </div>
    <p class="note">Les quatre onglets des bureaux arrivent au jalon 5.</p>`;
}

// ================= Sauvegarde =================
const SAVE_KEY = 'rasi-sauvegarde';
const SAVE_VERSION = 2; // à augmenter quand la forme de l'état change

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2000);
}

function applyState(s) {
  if (!s || !Array.isArray(s.cells) || s.cells.length !== S * S || !s.landing) throw new Error('format');
  if (s.version !== SAVE_VERSION) throw new Error('version');
  state = s;
  hover = selected = null;
  cancelPick();
  afterMapChange();
  render();
}

function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); toast('Partie sauvegardée'); }
  catch (e) { toast('Sauvegarde impossible'); }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return toast('Aucune sauvegarde');
    applyState(JSON.parse(raw));
    toast('Partie chargée');
  } catch (e) { toast(e.message === 'version' ? 'Sauvegarde d’une version antérieure du jeu' : 'Sauvegarde illisible'); }
}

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
  pickTransport = null;
  canvas.classList.remove('picking');
  renderHoverInfo();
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
  document.getElementById('save').addEventListener('click', saveGame);
  document.getElementById('load').addEventListener('click', loadGame);
  document.getElementById('export').addEventListener('click', exportGame);
  const file = document.getElementById('importFile');
  document.getElementById('import').addEventListener('click', () => file.click());
  file.addEventListener('change', () => { if (file.files[0]) importGame(file.files[0]); file.value = ''; });
  document.getElementById('new').addEventListener('click', () => {
    if (!confirm('Commencer une nouvelle partie ? La partie en cours sera perdue si elle n’est pas sauvegardée.')) return;
    setSpeed(0); newGame(); hover = selected = null; cancelPick(); render();
  });

  // Bureaux
  const nav = document.getElementById('bureaus');
  let group = '';
  for (const b of BUREAUS) {
    if (b.group !== group) { group = b.group; nav.insertAdjacentHTML('beforeend', `<h4>${group}</h4>`); }
    nav.insertAdjacentHTML('beforeend', `<button data-bureau="${b.id}">${b.name}</button>`);
  }
  nav.addEventListener('click', e => {
    const id = e.target.dataset && e.target.dataset.bureau;
    if (!id) return;
    openBureau = openBureau === id ? null : id;
    renderBureau();
  });
  document.getElementById('bureau').addEventListener('click', e => {
    if (e.target.id === 'closeBureau') { openBureau = null; renderBureau(); }
  });

  // Formulaires du port (délégation : le panneau est reconstruit)
  const panel = document.getElementById('panel');
  panel.addEventListener('input', updateQuotes);
  panel.addEventListener('click', e => {
    if (e.target.id === 'impBtn') {
      const err = placeImport(document.getElementById('impGood').value, Number(document.getElementById('impQty').value));
      toast(err || 'Commande passée');
      render();
      updateQuotes();
    } else if (e.target.id === 'trBtn') {
      const qty = Math.floor(Number(document.getElementById('trQty').value));
      if (!(qty > 0)) return toast('Quantité invalide.');
      pickTransport = { good: document.getElementById('trGood').value, qty };
      canvas.classList.add('picking');
      renderHoverInfo();
    }
  });

  // Calques
  const bar = document.getElementById('layers');
  for (const l of LAYERS) {
    bar.insertAdjacentHTML('beforeend', `<label><input type="checkbox" data-layer="${l.id}" ${layersOn[l.id] ? 'checked' : ''}> ${l.name}</label>`);
  }
  bar.addEventListener('change', e => { layersOn[e.target.dataset.layer] = e.target.checked; renderMap(); });

  // Carte
  const cellFromEvent = e => {
    const r = canvas.getBoundingClientRect();
    return cellAt(Math.floor((e.clientX - r.left) / view.cell), Math.floor((e.clientY - r.top) / view.cell));
  };
  canvas.addEventListener('mousemove', e => {
    const c = cellFromEvent(e);
    if (c === hover) return;
    hover = c;
    renderMap();
    renderHoverInfo();
  });
  canvas.addEventListener('mouseleave', () => { hover = null; renderMap(); renderHoverInfo(); });
  canvas.addEventListener('click', e => {
    const c = cellFromEvent(e);
    if (!c) return;
    if (pickTransport) {
      const err = placeTransport(pickTransport.good, pickTransport.qty, c);
      if (err) return toast(err);
      toast('Transport ordonné');
      cancelPick();
      render();
      return;
    }
    selected = c;
    render();
  });

  // Clavier : espace = pause/reprise, + et − = accélérer ou ralentir
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const i = SPEEDS.indexOf(speed);
    if (e.key === 'Escape') { cancelPick(); renderMap(); }
    else if (e.key === ' ') { e.preventDefault(); setSpeed(speed ? 0 : 1); }
    else if (e.key === '+') setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)]);
    else if (e.key === '-') setSpeed(SPEEDS[Math.max(0, i - 1)]);
  });

  window.addEventListener('resize', resizeCanvas);
}

newGame();
setupUi();
setSpeed(0);
render();
renderBureau();
resizeCanvas();
requestAnimationFrame(frame);
