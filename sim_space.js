'use strict';
// Rasi – espace : surface utile, emprise des bâtiments, forêt, côte et poisson, palmeraies, places des indépendants.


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
  if (type === 'farm' || type === 'cottonField') return Math.round(FACILITIES[type].max.N * (1 + EXPAND.perLevel * ((level || 1) - 1))) * SPACE.farmHaPerWorker;
  return (SPACE.footprint[type] ?? 1) * levelFactor(level);
}
// Ce qu'un chantier en cours ou en attente réserve déjà sur sa case
function projectHa(p) {
  const tpl = PROJECTS[p.type];
  if (!tpl || !tpl.effect) return 0;
  if (tpl.effect.facility) return siteHa(tpl.effect.facility);
  if (tpl.effect.town) return townHa(TOWN.housing);
  if (tpl.effect.warehouse) return SPACE.warehouseHa * 2;
  if (tpl.effect.quay) return SPACE.portHa;
  if (tpl.effect.office) return SPACE.officeHa;
  return 0;
}
// Les chantiers pas finis, gardés tant que la liste des chantiers est la même : un chantier fini ne se rouvre jamais
let openKept = { list: null };
function openWorks() {
  const P = state.projects, last = P[P.length - 1];
  if (openKept.list !== P || openKept.n !== P.length || openKept.last !== last) openKept = { list: P, n: P.length, last, open: P.filter(p => p.status !== 'done') };
  return openKept.open;
}
function occupiedParts(c, named = true) { // named : avec le nom de chaque site (la surface seule n'en a pas besoin)
  const at = o => o.x === c.x && o.y === c.y;
  const parts = [];
  const add = (label, ha) => { if (ha > 0) parts.push([label, ha]); };
  if (isCapital(c)) add('capitale', townHa(HOUSING.capitalLots));
  for (const t of townsAt(c)) add(t.name, townHa(t.housing));
  if (c.hamlet) add('hameau', townHa(HOUSING.unplannedLots));
  for (const f of state.facilities) if (f.x === c.x && f.y === c.y) add(named ? facilityName(f) : '', siteHa(f.type, f.level));
  for (const d of state.depots.filter(at)) {
    if (allPorts().some(P => P.depotId === d.id)) add(d.name, SPACE.portHa);
    else if (d.warehouse) add(d.name, SPACE.warehouseHa * (1 + (d.level || 1)));
    else if (state.border && state.border.depotId === d.id) add(d.name, SPACE.outpostHa);
  }
  add('jeunes arbres', plantedHa(c));
  const inTown = isCapital(c) || townsAt(c).length > 0;
  for (const o of state.offices.filter(at)) if (!inTown && !OFFICE_TYPES[o.type].noSite) add(OFFICE_TYPES[o.type].name, SPACE.officeHa);
  if (c.road || c.paved) add(c.paved ? 'route empierrée' : 'piste', SPACE.roadHaPerKm * MAP.cellKm);
  for (const p of openWorks()) if (p.x === c.x && p.y === c.y && (p.status === 'active' || p.status === 'queued') && p.type !== 'expand') add(`chantier : ${p.name}`, projectHa(p));
  return parts;
}
const occupiedHa = c => { let t = 0; for (const x of occupiedParts(c, false)) t += x[1]; return t; };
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
// Forêt : ha coupés par bûcheron et par an (la productivité les augmente ; plus de bois par hectare, moins d'hectares coupés)
const haPerLogger = f => { const t = techEffects(f); return (FACILITIES.logging.perWorkerMonth * 12 / (SPACE.forestTPerHa * t.forestT)) * t.output; };
const hasRegrowth = f => Object.keys(f.techs || {}).some(k => TECHS[k].effect.regrowth);
const forestRotation = f => techEffects(f).rotation; // lot BV4-6 : 30 ans, puis 25, puis 20 avec les recherches de sylviculture
const sustainableLoggers = f => Math.floor(forestHa(cellOf(f)) / forestRotation(f) / Math.max(1e-9, haPerLogger(f)));
// Plafond d'un site selon la terre : palmiers de la case, forêt durable avec la sylviculture
function landCap(f, q, n) { return Math.floor(landCap0(f, q, n) + 1e-9); } // un plafond de postes : en personnes entières
function landCap0(f, q, n) {
  if (q !== 'N') return n;
  if (f.type === 'palm') { // les sites d'une même case se partagent ses cueilleurs possibles
    const others = state.facilities.filter(x => x !== f && x.type === 'palm' && !x.ruin && x.x === f.x && x.y === f.y).reduce((t, x) => t + (x.wanted.N || 0), 0);
    return Math.max(0, Math.min(n, palmMaxWorkers(cellOf(f)) / laborFactor(f) - others)); // un cueilleur en vaut F : la palmeraie en soutient F fois moins
  }
  if (f.type === 'logging' && hasRegrowth(f)) return Math.min(n, sustainableLoggers(f));
  return n;
}
// Où l'on habite : la capitale, un bourg, un hameau, un camp en service (habités)
const dwelling = c => c.pop > 0 && (isCapital(c) || state.offices.some(o => o.type === 'camp' && o.x === c.x && o.y === c.y) || townsAt(c).length > 0 || c.hamlet || state.projects.some(p => p.camp && p.camp.status === 'active' && p.x === c.x && p.y === c.y));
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

// ---------- Les grands moments d'une case (24 décembre 2026, décision de l'auteur) : ils remplacent l'historique des chantiers ----------
// Chaque mois, ce qui compte et rien d'autre : débarquement, bourg, siège de district, institutions, premiers métiers, rachats, piste, chemin de fer, seuils d'habitants.
// state.moments : { by: { case: [{ day, t }] }, seen: { clé: 1 } }. Une partie antérieure retrouve ce qui a une date ; le reste commence aujourd'hui.
const MOMENTS = { pop: [500, 1000, 2000, 5000, 10000, 20000, 50000], keep: 40,
  offices: { prefecture: 'La Préfecture ouvre', tribunal: 'Le tribunal ouvre', peace: 'Un juge de paix s’installe', prison: 'La prison ouvre', arrest: 'La maison d’arrêt ouvre', primarySchool: 'La première école ouvre', lycee: 'Le lycée ouvre', techSchool: 'L’établissement spécialisé ouvre', dispensary: 'Le dispensaire ouvre', hospital: 'L’hôpital ouvre',
    statistics: 'L’Institut des statistiques ouvre', passengerQuay: 'Le quai des voyageurs ouvre', outpost: 'L’avant-poste est bâti', camp: 'Un camp de réfugiés ouvre' } };
function momentsMonth() {
  const M = state.moments || (state.moments = { by: {}, seen: {}, first: true }), first = !!M.first, now = state.day;
  const note = (x, y, key, day, t) => { const i = idx(x, y), k = i + ':' + key; if (M.seen[k]) return; M.seen[k] = 1; if (day === null || day === undefined) return; const L = M.by[i] = M.by[i] || []; L.push({ day, t }); L.sort((a, b) => a.day - b.day); if (L.length > MOMENTS.keep) L.shift(); };
  const late = first ? null : now, built = {}; if (first) for (const p of state.projects) if (p.status === 'done' && p.history && p.history.length) { const o = ((PROJECTS[p.type] || {}).effect || {}).office; if (o) built[idx(p.x, p.y) + ':' + o] = Math.max(...p.history.map(h => h.day)); }
  note(state.landing.x, state.landing.y, 'land', 0, 'Les fondateurs débarquent');
  for (const t of state.towns) note(t.x, t.y, 'town', t.day, 'Le bourg est tracé');
  for (const d of state.districts || []) note(d.x, d.y, 'dist' + d.id, d.naming ? now : d.day, `Siège du ${lowerFirst(d.name)}`);
  for (const o of state.offices) if (MOMENTS.offices[o.type]) note(o.x, o.y, 'o:' + o.type, first ? built[idx(o.x, o.y) + ':' + o.type] ?? null : now, MOMENTS.offices[o.type]);
  for (const f of state.facilities.slice().sort((a, b) => (a.openDay || 0) - (b.openDay || 0))) if (!f.ruin) { const any = M.seen[idx(f.x, f.y) + ':site']; note(f.x, f.y, 'site', null); note(f.x, f.y, 'f:' + f.type, f.openDay ?? late, `${any ? 'Nouveau métier' : 'Premier site'} : ${FACILITIES[f.type].name.toLowerCase()}`); }
  for (const e of groupState().deals || []) { const x = firmById(e.x), f = x && siteOfFirm(x); if (f && e.to) note(f.x, f.y, `deal:${e.day}:${e.x}`, e.day, `${e.to} rachète ${e.name}`); }
  for (const d of state.depots) if (d.station) note(d.x, d.y, 'rail', late, 'Le chemin de fer arrive');
  for (const c of state.cells) { if (!(c.pop >= 1)) continue; if (c.road || c.paved) note(c.x, c.y, 'road', late, 'La piste arrive'); for (const n of MOMENTS.pop) if (c.pop >= n) note(c.x, c.y, 'p' + n, late, `${fmtP(n)} habitants`); }
  delete M.first;
}
const momentsOf = c => ((state.moments || {}).by || {})[idx(c.x, c.y)] || [];
