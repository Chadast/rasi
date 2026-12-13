'use strict';
// Rasi – carte : génération, altitudes, gisements, temps de trajet à pied et en charrette, chemins (Dijkstra).


// ================= Génération de la carte =================
// Mise à jour géographique, lot G1 (13 décembre 2026) : la carte n'est plus générée. Chaque case est tirée de la carte réelle
// du territoire (MAP_REAL, data_carte_reelle.js) selon les règles de MAP_RULES ; la graine ne sert plus qu'aux tirages du jeu.
function generateMap(seed) {
  const R = MAP_RULES, cells = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const [land, lagoon, alt, altMin, altMax, slope, forestHa0, palmHa0, riverKm, riverW, saltHa, island] = MAP_REAL.cells[y * S + x];
    let terrain;
    if (land < R.landMin) terrain = lagoon >= (1 - land) / 2 ? 'lagoon' : 'sea';
    else if (land < R.coastMax) terrain = 'beach';
    else if (alt < R.plainMaxAlt) terrain = 'plain';
    else if (alt < R.hillsMaxAlt) terrain = 'ridge';
    else if (alt < R.plateauMaxAlt && slope < R.plateauMaxSlope) terrain = 'plateau';
    else terrain = 'mountain';
    const landHa = land * SPACE.cellHa, real = terrain !== 'sea' && terrain !== 'lagoon';
    cells.push({ x, y, terrain, bank: terrain, alt: real ? alt : 0, altMin, altMax, slope, landShare: land,
      forestHa0: real ? forestHa0 : 0, forest: real && forestHa0 >= R.forestShare * landHa,
      palmHa0: real ? palmHa0 : 0, palm: real && palmHa0 >= R.palmMinHa,
      riverKm, riverW, saltHa, disputed: island > 0.5, deposit: null, pop: 0, coverage: 0 });
  }
  // Les cols : les cases de montagne sur le passage le plus bas du nord vers les basses terres, puis un second, assez loin du premier
  const passes = [];
  for (let n = 0; n < R.passes; n++) {
    const path = lowestCrossing(cells, c => passes.some(p => Math.abs(p.x - c.x) <= R.passGapCols));
    if (!path) break;
    for (const c of path) if (c.terrain === 'mountain') { c.terrain = c.bank = 'pass'; passes.push(c); }
  }
  // Le fleuve principal : une donnée des cases qu'il traverse, plus un terrain
  const riverPath = MAP_REAL.riverPath.map(([x, y]) => [x, y]);
  for (const [x, y] of riverPath) cells[idx(x, y)].river = true;
  // Gisements cachés : tous ceux de la case sont gardés (surface et épaisseur) ; le principal sert à la prospection.
  // Sa taille vient de son volume (surface × épaisseur), rangé parmi ceux du même minerai : la moitié petits, 35 % moyens, 15 % grands
  const vol = ([km2, m]) => km2 * m, byType = {};
  for (const k in MAP_REAL.deposits) {
    const [x, y] = k.split(',').map(Number), c = cells[idx(x, y)];
    if (!isLandCell(c) || c.disputed) continue;
    c.deposits = MAP_REAL.deposits[k];
    c.deposit = Object.keys(c.deposits).sort((a, b) => vol(c.deposits[b]) - vol(c.deposits[a]))[0];
    for (const t in c.deposits) (byType[t] = byType[t] || []).push(vol(c.deposits[t]));
  }
  for (const t in byType) byType[t].sort((a, b) => a - b);
  for (const c of cells) if (c.deposit) {
    const list = byType[c.deposit], rank = list.indexOf(vol(c.deposits[c.deposit])) / Math.max(1, list.length - 1);
    c.depositSize = rank < R.depositShares[0] ? 'small' : rank < R.depositShares[1] ? 'medium' : 'large';
  }
  return { cells, riverPath };
}
// Le passage nord-sud le plus bas : du bord nord jusqu'à la première case sous 300 m (collines ou plaine), en minimisant l'altitude la plus haute traversée
function lowestCrossing(cells, banned) {
  const worst = new Float64Array(S * S).fill(Infinity), prev = new Int32Array(S * S).fill(-1), done = new Uint8Array(S * S);
  const ok = c => isLandCell(c) && !c.disputed && c.terrain !== 'beach' && !banned(c);
  for (let x = 0; x < S; x++) { const c = cells[idx(x, 0)]; if (ok(c)) worst[idx(x, 0)] = c.alt; }
  for (;;) {
    let i = -1;
    for (let j = 0; j < S * S; j++) if (!done[j] && worst[j] < Infinity && (i < 0 || worst[j] < worst[i])) i = j;
    if (i < 0) return null;
    done[i] = 1;
    const c = cells[i];
    if (c.alt < MAP_RULES.hillsMaxAlt && c.y > 0) { const path = []; for (let k = i; k >= 0; k = prev[k]) path.push(cells[k]); return path; } // la chaîne est franchie
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!inMap(c.x + dx, c.y + dy)) continue;
      const j = idx(c.x + dx, c.y + dy), n = cells[j];
      if (done[j] || !ok(n)) continue;
      const w = Math.max(worst[i], n.alt);
      if (w < worst[j]) { worst[j] = w; prev[j] = i; }
    }
  }
}

// Tirage déterministe par case, indépendant du générateur de la carte
function cellHash(seed, x, y, k) {
  let h = (seed * 374761393 + x * 668265263 + y * 2147483647 + k * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const depositSizeOf = (seed, c) => { const r = cellHash(seed, c.x, c.y, 2); return r < 0.5 ? 'small' : r < 0.85 ? 'medium' : 'large'; };
// Site de débarquement : le port naturel de la carte
function findLanding() {
  const p = MAP_REAL.sites.find(q => q.t === 'port_naturel');
  return { x: p.x, y: p.y };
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
