'use strict';
// Rasi – carte : génération, altitudes, gisements, temps de trajet à pied et en charrette, chemins (Dijkstra).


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
  cartLoadCache = new Map(); cartRoutes = new Map();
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
