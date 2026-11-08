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
    version: 1,
    seed,
    day: 0,
    week: 0,
    treasury: START.treasury,
    cells,
    riverPath,
    landing,
    // Hypothèse du prototype : une préfecture provisoire au site de débarquement
    offices: [{ type: 'prefecture', x: landing.x, y: landing.y }],
    lastWeek: null,
  };
  afterMapChange();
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
const gameDate = () => new Date(Date.UTC(START.year, 0, 1 + state.day));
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

// Comptes d'une semaine (montants hebdomadaires = mensuels ÷ 4,33)
function weeklyAccounts() {
  const tax = totalPopulation() * WAGES.N * START.taxRate / WEEKS_PER_MONTH;
  const endowment = currentEndowment() / WEEKS_PER_YEAR;
  const opex = state.offices.reduce((s, o) => s + OFFICE_TYPES[o.type].opexMonth, 0) / WEEKS_PER_MONTH;
  return { tax, endowment, opex, net: tax + endowment - opex };
}

// ================= Boucle hebdomadaire =================
// L'horloge avance d'un jour ; tous les 7 jours, le tick hebdomadaire s'exécute
function advanceDay() {
  state.day += 1;
  if (state.day % 7 === 0) tick();
  else renderHud();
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

function advanceShips() {}
function unloadPort() {}
function transportGoods() {}
function produce() {}
function workSites() {}
function checkThresholds() {}

function payAndCollect() {
  const a = weeklyAccounts();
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
const layersOn = { relief: true, coverage: false, population: true, flows: false, sites: false };
let hover = null, selected = null, openBureau = null;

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

  // Calques flux et chantiers : rien à dessiner avant les jalons 2 et 3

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

function renderPanel() {
  const panel = document.getElementById('panel');
  if (openBureau) { panel.innerHTML = bureauHtml(openBureau); return; }

  const c = hover || selected || cellAt(state.landing.x, state.landing.y);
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
    html += row('Depuis le débarquement', formatTravel(travelDays(cellAt(state.landing.x, state.landing.y), c)));
  }
  html += '</table>';
  if (c.x === state.landing.x && c.y === state.landing.y) html += '<p class="note">Site de débarquement des colons, près de l’embouchure du fleuve. Une préfecture provisoire y siège.</p>';

  const a = state.lastWeek || weeklyAccounts();
  html += `<h3>${state.lastWeek ? 'Comptes de la semaine écoulée' : 'Comptes prévus par semaine'}</h3><table>`;
  html += row('Impôt sur les revenus', fmtSigned(a.tax));
  html += row('Dotation de la commission', fmtSigned(a.endowment));
  html += row('Fonctionnement des bureaux', fmtSigned(-a.opex));
  html += row('<b>Solde</b>', `<b>${fmtSigned(a.net)}</b>`);
  html += '</table>';
  panel.innerHTML = html;
}

function bureauHtml(id) {
  const b = BUREAUS.find(x => x.id === id);
  let html = `<h2>${b.name}</h2><p class="sub">${b.group === 'Institutions' ? 'Institution' : 'Ministère'}</p>`;
  html += '<div class="tabs">' + BUREAU_TABS.map(t => `<button disabled>${t}</button>`).join('') + '</div>';
  html += '<p class="note">Les bureaux et leurs quatre onglets arrivent au jalon 5.</p>';
  html += '<button class="link" id="closeBureau">← Retour à la carte</button>';
  return html;
}

// ================= Sauvegarde =================
const SAVE_KEY = 'rasi-sauvegarde';

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2000);
}

function applyState(s) {
  if (!s || !Array.isArray(s.cells) || s.cells.length !== S * S || !s.landing) throw new Error('format');
  state = s;
  hover = selected = null;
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
  } catch (e) { toast('Sauvegarde illisible'); }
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
    setSpeed(0); newGame(); hover = selected = null; render();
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
    nav.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.bureau === openBureau));
    renderPanel();
  });
  document.getElementById('panel').addEventListener('click', e => {
    if (e.target.id !== 'closeBureau') return;
    openBureau = null;
    nav.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    renderPanel();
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
    if (!openBureau) renderPanel();
  });
  canvas.addEventListener('mouseleave', () => { hover = null; renderMap(); if (!openBureau) renderPanel(); });
  canvas.addEventListener('click', e => {
    selected = cellFromEvent(e);
    openBureau = null;
    nav.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    renderMap();
    renderPanel();
  });

  // Clavier : espace = pause/reprise, + et − = accélérer ou ralentir
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const i = SPEEDS.indexOf(speed);
    if (e.key === ' ') { e.preventDefault(); setSpeed(speed ? 0 : 1); }
    else if (e.key === '+') setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)]);
    else if (e.key === '-') setSpeed(SPEEDS[Math.max(0, i - 1)]);
  });

  window.addEventListener('resize', resizeCanvas);
}

newGame();
setupUi();
setSpeed(0);
render();
resizeCanvas();
requestAnimationFrame(frame);
