'use strict';
// Rasi – pistes et routes : tracé, segments d'une journée, camps mobiles, fronts de chantier.


// ================= Pistes =================
const stepKm = (a, b) => (a[0] !== b[0] && a[1] !== b[1] ? Math.SQRT2 : 1) * MAP.cellKm;
const isMountain = c => c.bank === 'mountain' || c.bank === 'pass';
// Temps de traversée d'une case si elle avait une piste
const roadCross = c => MAP.cellKm / (WALK_KM_PER_DAY * Math.max(TERRAINS[c.terrain].speed * (c.forest ? FOREST_SPEED : 1), isMountain(c) ? ROAD.mountainSpeed : ROAD.speed));

// Plus court chemin à pied entre deux cases (Dijkstra avec prédécesseurs) ; reuse : une case sans piste compte double, pour repasser par les voies qui existent
function shortestPath(a, b, reuse = false) {
  const N = S * S, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const src = idx(a.x, a.y), dst = idx(b.x, b.y), cost = c => c.cross * (reuse && !c.road && !c.paved ? 2 : 1);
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
        const step = (cost(state.cells[u]) + cost(v)) / 2 * (dx && dy ? Math.SQRT2 : 1);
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
  const add = (c, name) => { if (!c) return; const p = pts.find(p => p.x === c.x && p.y === c.y); if (p) p.more = (p.more || 0) + 1; else pts.push({ x: c.x, y: c.y, name }); }; // une case, un point : sa piste sert tout ce qui s'y trouve
  for (const w of warehouses()) add(cellOf(w), w.name);
  for (const t of state.towns) add(cellAt(t.x, t.y), t.name);
  for (const p of state.projects.filter(p => p.type === 'outpost' && p.status !== 'draft')) add(cellAt(p.x, p.y), `Avant-poste ${dePlace(cellOf(p))}`);
  add(cellAt(state.landing.x, state.landing.y), 'Capitale');
  for (const c of state.cells.filter(c => c.hamlet)) add(c, `Hameau ${dePlace(c)}`);
  for (const s of state.stages || []) add(cellAt(s.x, s.y), `Étape n° ${s.n} (${cellName(s)})`);
  for (const f of state.facilities.filter(f => !f.ruin)) add(cellOf(f), facilityName(f));
  for (const p of state.projects.filter(p => p.type !== 'road' && p.type !== 'segment' && ['active', 'queued'].includes(p.status))) add(cellAt(p.x, p.y), `Chantier : ${p.name}`);
  return pts;
}
// Les cases reliées à celle-ci par la piste, elle comprise (même si la sienne manque encore)
function roadNet(c) { const seen = roadComponent(c); seen.add(idx(c.x, c.y)); if (seen.size === 1) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = (dx || dy) && cellAt(c.x + dx, c.y + dy); if (n && (n.road || n.paved) && !seen.has(idx(n.x, n.y))) for (const i of roadComponent(n)) seen.add(i); } return seen; }
const onRoad = c => !!(c.road || c.paved);
const roadWhy = p => p.linked ? 'Ces deux cases sont déjà reliées : leur piste sert tous les bâtiments qui s’y trouvent. Pour qu’elle porte plus, il faut l’empierrer ou l’élargir.' : 'Aucun tracé possible jusqu’à la destination.';
// Destination par défaut : le point le plus proche qui n'est pas encore relié, sinon le plus éloigné du départ, sinon la frontière nord
function defaultRoadEnd(from = cellOf(portDepot())) {
  const pts = roadPoints().filter(p => p.x !== from.x || p.y !== from.y).map(p => cellAt(p.x, p.y));
  const net = roadNet(from), alone = pts.filter(c => !net.has(idx(c.x, c.y)) && isFinite(travelDays(from, c))).sort((a, b) => travelDays(from, a) - travelDays(from, b))[0]; if (alone) return alone;
  if (pts.length) return pts.sort((a, b) => travelDays(from, b) - travelDays(from, a))[0];
  return state.cells.filter(c => c.y === 0 && isLandCell(c)).sort((a, b) => travelDays(from, a) - travelDays(from, b))[0];
}

// ---------- Ce qu'une voie laisse passer, et l'inventaire des voies (24 décembre 2026) ----------
const lanesOf = c => c.lanes || 1;
const roadCapYear = c => { const k = c.paved ? 'paved' : 'track'; return Math.min(ROAD.capacityT[k][lanesOf(c)] * (ROAD.relief[c.bank] || 1), ROAD.pastureT[k]); };
const roadCond = c => c.paved ? c.condition ?? 1 : c.trackCondition ?? 1;
let cartRoutes = new Map(); // les cases à piste que traverse un trajet, gardées jusqu'au prochain changement de carte
function roadCellsBetween(a, b) {
  const k = idx(a.x, a.y) * S * S + idx(b.x, b.y);
  if (!cartRoutes.has(k)) cartRoutes.set(k, (cartPath(a, b) || []).map(([x, y]) => cellAt(x, y)).filter(c => c.road || c.paved));
  return cartRoutes.get(k);
}
// Les tonnes qui peuvent encore passer cette semaine entre deux cases
const roadRoom = (a, b) => roadCellsBetween(a, b).reduce((m, c) => Math.min(m, roadCapYear(c) / 52 - (c.passT || 0)), Infinity);
const roadPass = (a, b, t) => { for (const c of roadCellsBetween(a, b)) c.passT = (c.passT || 0) + t; };
// Chaque semaine : le passage d'une case devient sa moyenne sur un trimestre (c.passAvg, t par semaine)
function roadTrafficWeek() { for (const c of state.cells) { if (!c.passT && !c.passAvg) continue; c.passAvg = (c.passAvg || 0) * 12 / 13 + (c.passT || 0) / 13; if (c.passAvg < 0.01) delete c.passAvg; delete c.passT; } }
// Les liaisons du pays : une ligne par route faite (la plus récente pour un même trajet), et ce qui reste de voies hors de tout tracé
function roadLinks() {
  const seen = new Set(), out = [];
  for (const p of [...state.projects].reverse()) {
    if (p.type !== 'road' || p.status !== 'done' || p.work || !(p.route || []).length) continue;
    const a = p.route[0], b = p.route[p.route.length - 1], key = [idx(...a), idx(...b)].sort((x, y) => x - y).join('-');
    if (seen.has(key)) continue; seen.add(key);
    const cells = p.route.map(([x, y]) => cellAt(x, y)), on = cells.filter(c => c.road || c.paved); if (!on.length) continue;
    out.push({ id: p.id, from: cells[0], to: cells[cells.length - 1], path: p.route, on, ...roadStats(p.route, on) });
  }
  // Un trajet compris tout entier dans un autre n'a pas sa ligne : c'est la même piste
  const sets = out.map(L => new Set(L.on)); return out.filter((L, i) => !out.some((M, j) => j !== i && sets[i].size <= sets[j].size && (sets[i].size < sets[j].size || j < i) && L.on.every(c => sets[j].has(c))));
}
function roadStats(path, on) {
  const km = path.slice(1).reduce((t, x, i) => t + stepKm(path[i], x), 0), paved = on.filter(c => c.paved).length / on.length, cond = Math.min(...on.map(roadCond)), use = Math.max(...on.map(c => (c.passAvg || 0) * 52 / roadCapYear(c)));
  return { km, gap: path.length - on.length, paved, lanes: Math.min(...on.map(lanesOf)), cond, avg: on.reduce((t, c) => t + roadCond(c), 0) / on.length, cap: Math.min(...on.map(roadCapYear)), pass: Math.max(...on.map(c => (c.passAvg || 0) * 52)), use };
}
// Des travaux sur une voie qui existe : empierrer, élargir, gros entretien (work) ; même chantier par segments qu'une route neuve, sur le tracé déjà là
const ROAD_WORKS = { pave: 'Empierrer', wide: 'Élargir', repair: 'Gros entretien' };
function roadWorkDraft(L, work) {
  const from = L.from, dest = L.to, p = { type: 'road', from: { x: from.x, y: from.y }, dest: { x: dest.x, y: dest.y }, fixed: L.path, work, lanes: work === 'wide' ? ROAD.lanes[ROAD.lanes.indexOf(L.lanes) + 1] : undefined, paved: work === 'pave', segments: [], plan: [], route: [] };
  planRoad(p); return p;
}
const roadWorkBusy = L => state.projects.find(p => p.type === 'road' && p.work && p.workOf === L.id && ['planned', 'queued', 'active'].includes(p.status));
function roadWorkWhy(L, work) { // pourquoi ces travaux n'ont pas lieu d'être ('' : on peut)
  if (roadWorkBusy(L)) return 'déjà en travaux';
  if (work === 'pave') return L.paved >= 1 ? 'déjà empierrée' : '';
  if (work === 'wide') { if (L.lanes >= 4) return 'à sa plus grande largeur'; const pasture = L.on.some(c => ROAD.capacityT[c.paved ? 'paved' : 'track'][lanesOf(c)] * (ROAD.relief[c.bank] || 1) >= ROAD.pastureT[c.paved ? 'paved' : 'track']); return pasture ? 'l’herbe manque aux bœufs avant la place : empierrer d’abord' : ''; }
  return L.cond >= ROAD.repairBelow ? 'en bon état' : '';
}
function startRoadWork(id, work) {
  const L = roadLinks().find(x => x.id === id); if (!L) return 'Cette voie n’existe plus.';
  const why = roadWorkWhy(L, work); if (why) return `${why[0].toUpperCase()}${why.slice(1)}.`;
  const d = roadWorkDraft(L, work); if (!d.plan.length) return 'Rien à faire sur ce tracé.';
  const p = newProjectRecord({ ...d, name: `${ROAD_WORKS[work]} : ${cityName(L.from)} – ${cityName(L.to)}`, ministry: PROJECTS.road.ministry, x: L.from.x, y: L.from.y, workOf: id });
  state.projects.push(p); const e = launchProject(p); if (e) { state.projects = state.projects.filter(x => x !== p); return e; } return null;
}

// ---------- La piste d'un bon de commande (25 décembre 2026, demande de l'auteur) ----------
// Elle se trace sur le bon du bâtiment, part de la voie la plus proche déjà reliée à un entrepôt ou à un port, et se bâtit la première ; le bâtiment attend qu'elle arrive (p.waitRoad).
// Un brouillon de route ordinaire (forOrder : le bon qui la porte), pour garder les mêmes cases relais et le même chiffrage
const orderRoads = p => state.projects.filter(r => r.type === 'road' && r.status === 'draft' && r.forOrder === p.id);
const orderRoadAt = (p, l) => orderRoads(p).find(r => r.dest.x === l.x && r.dest.y === l.y) || null;
function roadHeadFor(c) { // la case de voie (ou l'entrepôt) d'où partir : la plus proche à pied
  const seen = new Set(), open = [...warehouses(), portDepot()].filter(Boolean).map(cellOf); for (const s of open) seen.add(s);
  while (open.length) { const a = open.pop(); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const b = (dx || dy) && cellAt(a.x + dx, a.y + dy); if (b && !seen.has(b) && (b.road || b.paved)) { seen.add(b); open.push(b); } } }
  return seen.has(c) ? null : [...seen].filter(a => isFinite(travelDays(a, c))).sort((a, b) => travelDays(a, c) - travelDays(b, c))[0] || null;
}
function orderRoadAdd(p, l) {
  if (orderRoadAt(p, l)) return null; const c = cellAt(l.x, l.y), from = roadHeadFor(c); if (!from) return 'Une piste mène déjà ici.';
  const r = createProject('road'); r.forOrder = p.id; r.name = `Piste vers ${cityName(c)}`; r.from = { x: from.x, y: from.y }; r.dest = { x: c.x, y: c.y }; planRoad(r);
  if (!r.plan.length) { state.projects = state.projects.filter(x => x !== r); return 'Aucun tracé possible jusqu’à cette case.'; } return null;
}
// Une case changée ou retirée emporte sa piste
const orderRoadSync = p => { const L = orderLines(p); state.projects = state.projects.filter(r => r.forOrder !== p.id || r.status !== 'draft' || L.some(l => l.x === r.dest.x && l.y === r.dest.y)); };
// Le bâtiment attend-il encore sa piste ? Finie ou abandonnée, elle ne le retient plus
function waitsRoad(p) { if (!p.waitRoad) return false; const r = projectById(p.waitRoad); if (r && !['done', 'stopped'].includes(r.status)) return true; delete p.waitRoad; return false; }

// Tracé le plus rapide du port à la destination, coupé en segments d'environ une journée de marche
function planRoad(p) {
  if (p.fixed) return cutRoad(p, p.fixed); // des travaux sur une voie qui existe suivent son tracé
  const start = p.from ? cellAt(p.from.x, p.from.y) : cellOf(portDepot());
  // Cases relais (20 décembre 2026, décision de l'auteur) : le tracé va de case en case, du départ aux relais dans l'ordre, puis à l'arrivée
  const stops = [start, ...(p.via || []).map(v => cellAt(v.x, v.y)), cellAt(p.dest.x, p.dest.y)];
  p.linked = false; let path = [];
  // Déjà reliées, sans relais demandé : rien à bâtir (27 décembre 2026, demande de l'auteur)
  if (!p.paved && stops.length === 2 && onRoad(stops[0]) && onRoad(stops[1]) && stops[0] !== stops[1] && roadComponent(stops[0]).has(idx(stops[1].x, stops[1].y))) { p.linked = true; p.route = shortestPath(stops[0], stops[1], true) || []; p.plan = []; return; }
  for (let i = 1; i < stops.length; i++) {
    if (stops[i].x === stops[i - 1].x && stops[i].y === stops[i - 1].y) continue;
    const leg = shortestPath(stops[i - 1], stops[i], !p.paved);
    if (!leg) { path = []; break; }
    path = path.concat(path.length ? leg.slice(1) : leg);
  }
  cutRoad(p, path);
}
function cutRoad(p, path) {
  p.route = path;
  p.plan = [];
  if (path.length < 2) return;
  if (!p.work) { // seulement ce qui manque : les bouts où la voie existe déjà ne se refont pas
    const lack = path.map(([x, y]) => { const c = cellAt(x, y); return p.paved ? !c.paved : !onRoad(c); });
    if (lack[0] && !lack[1]) p.plan.push(segmentSpec([path[1], path[0]], p.paved));
    for (let i = 1; i < path.length; i++) if (lack[i]) { let j = i; while (j + 1 < path.length && lack[j + 1]) j++; cutRun(p, path.slice(i - 1, j + 1)); i = j; }
    p.linked = !p.plan.length; return;
  }
  cutRun(p, path);
  p.plan = p.plan.filter(s => s.labor.N.monthMen > 1 || Object.values(s.materials).some(q => q > 0)); // un segment où il n'y a rien à refaire ne s'ouvre pas
}
function cutRun(p, path) {
  const cuts = [0];
  let km = 0;
  for (let i = 1; i < path.length; i++) {
    km += stepKm(path[i - 1], path[i]);
    if (km >= ROAD.segmentKm && i < path.length - 1) { cuts.push(i); km = 0; }
  }
  if (cuts.length > 1 && km < ROAD.minLastKm) cuts.pop();
  cuts.push(path.length - 1);
  for (let s = 0; s < cuts.length - 1; s++) p.plan.push(segmentSpec(path.slice(cuts[s], cuts[s + 1] + 1), p.paved, p.work, p.lanes));
}
// Deux pistes prévues sur les mêmes cases : celle qui part la première les bâtit, l'autre ne garde que ce qui manque
function roadsTidy() { for (const p of state.projects) if (p.type === 'road' && p.status === 'queued' && !p.work && !(p.segments || []).length && !p.tender) { planRoad(p); if (p.linked) { p.status = 'done'; p.progress = 1; p.endDay = p.eta = state.day; p.startDay = p.startDay ?? state.day; p.history.unshift({ day: state.day, msg: 'Rien à bâtir : une autre piste relie déjà ces deux cases.' }); } } }

// Chiffrage d'un segment d'après le terrain traversé (les cases déjà pourvues d'une piste ne coûtent rien)
function segmentSpec(path, paved = false, work = null, lanes = 1) {
  let km = 0, N = 0, Q = 0, wood = 0, tools = 0, crossings = 0, lime = 0;
  for (let i = 1; i < path.length; i++) {
    const c = cellAt(path[i][0], path[i][1]);
    const k = stepKm(path[i - 1], path[i]);
    km += k;
    // Route empierrée : calcaire et travail en plus, même sur une piste existante
    if (paved && !c.paved) { lime += k * ROAD.pavedLimestonePerKm * lanesOf(c); N += k * ROAD.laborNPerKm * (ROAD.pavedLaborFactor - 1) * lanesOf(c); }
    if (work === 'wide' && lanesOf(c) < lanes) { // chaque voie de plus coûte une piste, et sa pierre si la route est empierrée
      const w = lanes - lanesOf(c), f = (ROAD.terrainFactor[c.bank] || 1) * (c.forest ? ROAD.forestFactor : 1);
      N += k * ROAD.laborNPerKm * f * w; Q += k * ROAD.laborQPerKm * f * w; wood += k * ROAD.sawnWoodPerKm * w; tools += k * ROAD.toolsPerKm * w; if (c.paved) lime += k * ROAD.pavedLimestonePerKm * w;
    }
    if (work === 'repair' && roadCond(c) < ROAD.repairBelow) { const w = (1 - roadCond(c)) * ROAD.repairShare * lanesOf(c); N += k * ROAD.laborNPerKm * w; Q += k * ROAD.laborQPerKm * w; if (c.paved) lime += k * ROAD.pavedLimestonePerKm * w; else wood += k * ROAD.sawnWoodPerKm * w; }
    if (c.road || work) continue;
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


// Lancement : un sous-chantier par segment, lancés l'un après l'autre
function launchRoad(p) {
  if (!p.plan.length) return roadWhy(p);
  const n = p.plan.length;
  const from = p.from ? cellAt(p.from.x, p.from.y) : cellOf(portDepot());
  p.travelBefore = cartDays(from, cellAt(p.dest.x, p.dest.y));
  p.segments = p.plan.map((s, i) => {
    const seg = newProjectRecord({
      type: 'segment', parent: p.id, index: i, ministry: p.ministry, name: `${p.name}, segment ${i + 1}/${n}`, status: 'queued', paved: !!p.paved, work: p.work, lanes: p.lanes, district: p.district, agency: p.agency, btp: p.btp,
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
  const msg = `Lancement ${p.work ? `des travaux (${ROAD_WORKS[p.work].toLowerCase()})` : `de la ${p.paved ? 'route empierrée' : 'piste'}`} de ${cityName(from)} à ${cityName(p.dest)} : ${fmt(p.plan.reduce((s, x) => s + x.km, 0))} km en ${n} segments.`;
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
}

// Segment achevé : la piste existe, les trajets raccourcissent, la fin du segment devient une étape
function finishSegment(p) {
  for (const [x, y] of p.path) { const c = cellAt(x, y); if (p.work && !c.road && !c.paved) continue; c.road = true; if (!p.work || p.work === 'repair') c.trackCondition = 1; if (p.work === 'repair' && c.paved) c.condition = 1; if (p.paved) { c.paved = true; c.condition = 1; } if (p.work === 'wide') c.lanes = Math.max(lanesOf(c), p.lanes); }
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
  if (!active && !r.work) for (const s of segs) { // une autre piste a pu passer là entre-temps
    if (s.status !== 'queued') continue; const lack = s.path.filter(([x, y]) => { const c = cellAt(x, y); return s.paved ? !c.paved : !onRoad(c); }).length;
    if (!lack) { s.status = 'done'; s.progress = 1; s.startDay = s.startDay ?? state.day; s.endDay = s.eta = state.day; s.history.unshift({ day: state.day, msg: 'Rien à bâtir : la voie existe déjà.' }); continue; }
    const q = segmentSpec(s.path, s.paved); if (s.materials.sawnWood !== q.materials.sawnWood || s.labor.N.monthMen !== q.labor.N.monthMen) { s.materials = q.materials; s.labor = q.labor; } break;
  }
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
    const msg = `${r.work ? `Travaux finis (${ROAD_WORKS[r.work].toLowerCase()})` : `${r.paved ? 'Route empierrée' : 'Piste'} achevée`}. En charrette, de ${cityName(from)} à ${cityName(r.dest)} : ${formatTravel(r.travelBefore)} avant, ${formatTravel(after)} maintenant, et ${fmt(cartLoad(from, cellAt(r.dest.x, r.dest.y)))} t par charrette.`;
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
  trade: 'Commerce', transport: 'Transport privé (charroi, cabotage)', housing: 'Logement', exportGap: 'Exportations au-dessus du prix intérieur', taxes: 'Impôts sur les produits' };
const GDP_INCOME = { wages: 'Salaires reçus', mixed: 'Revenu des indépendants (en nature et en monnaie)', surplus: 'Excédent des entreprises',
  margins: 'Marges des commerçants et de la Société', rents: 'Loyers et services privés', taxes: 'Impôts sur les produits' };
