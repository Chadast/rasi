// Rasi – sim_pays.js : la vie des pays voisins (25 décembre 2026).
// Un pas par an, le 1er janvier : les familles de chaque pays dépensent leur revenu dans le même panier que les nôtres ; chaque bien va au moins cher, rendu chez l'acheteur ;
// ce que chaque pays fabrique donne le travail, puis le salaire, le chômage et le niveau de vie. Nos ventes et nos achats des douze derniers mois y entrent. Un second monde, sans nous, sert de comparaison.
// Valeurs : WORLD (data_diplomatie_exterieur.js). État : state.world. Lecteurs : foreignMetrics, refreshMarkets (sim_diplomacy.js), sellsAt (sim_trade.js), les pages des pays (ui_exterieur.js).
'use strict';

const LANDS = Object.keys(WORLD.land), WGOODS = Object.keys(WORLD.goods);
const WORLD_SPREAD = [-1.69, -0.97, -0.59, -0.28, 0, 0.28, 0.59, 0.97, 1.69].map(z => Math.exp(0.35 * z - 0.06)); // les revenus autour de la moyenne, par neuvième des familles
const wStep = (a, t) => { t = clamp(t, 1, 10); const i = Math.min(8, Math.floor(t) - 1); return a[i] + (a[i + 1] - a[i]) * (t - 1 - i); };
const wFreight = (a, b) => a === b ? 0 : (WORLD.freight[a] || {})[b] ?? WORLD.freight[b][a];
const wDuty = (c, g) => WORLD.land[c].duty + ((WORLD.land[c].strat || {})[g] || 0);
const wCan = (c, g) => !(WORLD.never[g] || []).includes(c);
const wShut = (a, b) => WORLD.shut.some(p => p.includes(a) && p.includes(b));
// Ses gens de métier : plus le pays est avancé, plus il en a. [part, salaire en N]
const wSkills = E => { const T = Object.values(E.t), f = clamp((T.reduce((a, b) => a + b, 0) / T.length - 2) / 6, 0, 1.3); return [[0.82 - 0.27 * f, 1], [0.11 + 0.16 * f, 1.6], [0.05 + 0.07 * f, 2.5], [0.02 + 0.04 * f, 4]]; };

// ---------- Les prix ----------
// Le coût d'une unité dans un pays : sa technique et ses salaires
let wBase = null;
const wLine = (c, g) => (WORLD.lines[c] || {})[g] || 0, wTier = (E, c, g) => clamp(E.t[WORLD.goods[g][2]] + wLine(c, g), 1, 10); // le palier d'une ligne de production
function wCost(E, g, c) {
  const [ls, k, job] = WORLD.goods[g], pay = ls * E.w / 100 + 1 - ls;
  const own = E.edge && E.edge[g] || 1; // ce qu'il fait mieux que son palier
  if (g === 'food') return wStep(WORLD.farm.cost, E.t.farm) * pay * own;
  if (!wBase) { wBase = {}; for (const x of WGOODS) if (x !== 'food') { const [l, kx, j] = WORLD.goods[x], raw = LANDS.filter(c => WORLD.land[c].ref !== false).filter(c => wCan(c, x) || WORLD.stays.includes(x)).map(c => { const L = WORLD.land[c]; return Math.pow(kx, -(wTier(L, c, x) - 1) / 9) * (l * L.w / 100 + 1 - l); }); wBase[x] = GOODS[x].importPrice / WORLD.margin / Math.min(...raw); } }
  return wBase[g] * Math.pow(k, -(wTier(E, c, g) - 1) / 9) * pay * own;
}
const wCosts = W => Object.fromEntries(LANDS.map(c => [c, { ...Object.fromEntries(WGOODS.map(g => [g, wCost(W[c], g, c)])), road: W[c].rc ?? 1 }]));
// Rendu chez l'acheteur c, du pays j : coût, marge, voyage, douane
const wLanded = (P, j, c, g) => (P[j][g] * WORLD.margin + wFreight(j, c) * GOODS[g].tons * (1 + WORLD.infra.freight * (1 - Math.min(P[j].road, P[c].road)))) * (1 + (j === c ? 0 : wDuty(c, g) + ((WORLD.rivals[c] || {})[j] || 0)));

// ---------- Les artisans, les machines, l'entretien ----------
// La part d'un besoin que les artisans de village gardent, au niveau de vie L
const wCraft = (E, c, g, L) => { const K = WORLD.craft, S = WORLD.land[c]; return K.goods[g] ? ((K.only[c] || {})[g] ?? K.goods[g] * K.land[c]) * Math.max(K.least, (1 - K.fade * (E.t.fab - S.t.fab)) * (1 - K.rich * Math.max(0, L - 4))) : 0; };
// Les machines d'une ligne : celles des améliorations que le pays a passées. Un site en a une de chaque sorte ; ce qu'il sort par an, au même palier. Lu dans nos propres sites et nos arbres
let wKits = null;
function wSites() {
  if (wKits) return wKits; wKits = []; const by = {}, M = WORLD.machines, price = m => Object.entries(m.materials).reduce((t, [g, q]) => t + q * GOODS[g].importPrice, 0) + (m.Q * 1.6 + m.N) * 100 / WEEKS_PER_MONTH;
  for (const k in MACHINES) if (TECHS[k]) (by[TECHS[k].type] = by[TECHS[k].type] || []).push(k);
  const via = { palm: 'palmOil', oilMill: 'palmOil', clayPit: 'bricks', slaughterhouse: 'cattle' }, per = { palm: (FACILITIES.oilMill.inputs || {}).palmFruit || 1, clayPit: 2, slaughterhouse: WORLD.meatPerHead };
  for (const t in by) { const F = FACILITIES[t], g = F && (via[t] || F.output); if (!g || !WORLD.goods[g]) continue; const base = (F.perWorkerMonth ? F.perWorkerMonth * F.max.N : F.crewOutputMonth * F.max.N / F.crew.N) * 12, up = [], K = Object.keys(TECHS).filter(k => TECHS[k].type === t);
    for (let p = 1; p <= 10; p++) up[p] = K.filter(k => TECHS[k].stage <= p).reduce((x, k) => x * (1 + ((TECHS[k].effect || {}).output || 0)), 1);
    wKits.push({ t, g, per: per[t] || 1, base, up, m: by[t].map(k => { const x = machineOf(k), C = MACHINE_CLASSES[x.cls]; return { k, stage: TECHS[k].stage, v: price(x) * M.margin / GOODS.machines.importPrice, life: C.life, tools: C.upkeep.tools, wood: C.upkeep.sawnWood }; }) }); }
  return wKits;
}
// Le parc d'un pays, en machines de 900 : n, combien de machines ; v, leur valeur ; use, ce qui s'use en un an ; tools et wood, l'entretien ; lines, par sorte de site
function wParc(E, c, made, craft) {
  const R = { n: 0, v: 0, use: 0, tools: 0, wood: 0, lines: {} };
  for (const S of wSites()) { const q = Math.max(0, (made[S.g] || 0) - (craft[S.g] || 0)) * S.per, p = Math.floor(wTier(E, c, S.g) + 1e-9), n = q / (S.base * S.up[p]); if (!(n > 0)) continue;
    for (const m of S.m) if (m.stage <= p) { R.n += n; R.v += n * m.v; R.use += n * m.v / m.life; R.tools += n * m.tools; R.wood += n * m.wood; R.lines[S.t] = (R.lines[S.t] || 0) + n * m.v; (R.top = R.top || {})[m.k] = n; } }
  return R;
}
// L'entretien des ouvrages et l'eau des villes, en biens par an ; pay : ce que l'État paie de ce qu'il faudrait
function wUpkeep(E, c, L, aw, price) {
  const I = WORLD.infra, A = WORLD.water, v = E.pop * WORLD.land[c].act * E.w * aw * 12 * 1.1 * I.share * I.keep[c], n = {}, town = E.pop * A.town[c] / (1 + Math.exp(-1.2 * (L - A.half)));
  for (const g in I.mix) n[g] = v * I.mix[g] / Math.max(0.01, price(g)); n.iron += town * A.iron * (1 / A.life + A.grow); n.bricks = town * A.bricks * (1 / A.life + A.grow); return { n, v, town };
}

// Les maisons de l'année : les gens en plus, les places usées, une part du retard ; bâties dans la limite de ce que l'épargne de l'an dernier pouvait payer
function wHomes(E, c, aw, price) {
  const H = WORLD.homes, S = WORLD.land[c], town = E.pop * WORLD.water.town[c], M = HOUSING.durable.perPlace, cost = Object.entries(M).reduce((t, [g, q]) => t + q * price(g), 0) * 1.05 + H.men * E.w * aw, want = E.pop * S.grow + town * H.wear + (E.miss || 0) * H.back, built = E.fund == null ? want : Math.min(want, Math.max(0, E.fund) / Math.max(1, cost));
  return { want, built, cost, men: built * H.men / 12, late: Math.max(0, (E.miss || 0) + E.pop * S.grow + town * H.wear - built) };
}

// ---------- L'année ----------
const worldStart = () => Object.fromEntries(LANDS.map(c => { const L = WORLD.land[c]; return [c, { pop: L.pop, w: L.w, un: L.un, t: { ...L.t }, land: L.land, ...(L.edge ? { edge: L.edge } : {}) }]; }));
const wLines = () => Object.keys(BASKET).filter(k => BASKET[k].good && (WORLD.goods[BASKET[k].good] || k === 'meat')); // les lignes du panier qui sont des biens échangés
const wQty = (k, L) => atLevel(BASKET[k].q, Math.max(1, L)) * (L < 1 ? Math.max(LIVING.least, L) : 1);
// Une année du monde W, avec nos échanges R : { pays: { bien: quantité de l'an, + vendue par nous, − achetée par nous } }. Rend, par pays, tout ce que montrent les pages
const wOrder = (p, more) => ({ v: p.use + Math.max(0, more), tools: p.tools, wood: p.wood });
function worldYear(W, R = {}) {
  const P = wCosts(W), need = {}, out = {}, lines = wLines(), cheap = (c, g) => Math.min(...LANDS.filter(j => wCan(j, g) && !wShut(j, c)).map(j => wLanded(P, j, c, g)));
  // 1. Les familles : ce que coûte chaque niveau, le niveau que paie leur revenu, ce qu'elles veulent
  for (const c of LANDS) {
    const E = W[c], S = WORLD.land[c], m = wSkills(E), uc = E.pop * WORLD.uc, price = g => (E.pm || {})[g] || (g === 'food' ? P[c].food * WORLD.margin : cheap(c, g)), local = 0.35 + 0.65 * E.w / 140;
    const cs = LIVE_AT.map((L, i) => { let s = 0; for (const k in BASKET) { const B = BASKET[k]; s += B.q[i] / 12 * (k === 'meat' ? price('cattle') / WORLD.meatPerHead * B.per : lines.includes(k) ? price(B.good) * B.per * WORLD.margin : B.price * local); } return s + (LIVING.home[i] + LIVING.services[i]) / LIVING.familyUC * local; });
    for (let i = 1; i < 5; i++) cs[i] = Math.max(cs[i], cs[i - 1] * 1.05); cs.push(cs[4] * cs[4] / cs[3]);
    const bands = LIVING.bands.map(() => 0), q = {}, svc = {}; let L = 0, other = 0;
    for (const [s, r] of m) for (const z of WORLD_SPREAD) {
      const y = E.w * r * z * E.pop * S.act / uc * (1 - E.un * 0.6) * WORLD.prudence * (1 + 0.7 * (E.farmers ?? S.farmers)), l = levelFor(y * WORLD.prudence, cs), sh = s / WORLD_SPREAD.length;
      L += l * sh; bands[LIVING.bands.indexOf(levelBand(l))] += sh; other += (atLevel(LIVING.services, l) + atLevel(LIVING.home, l)) / LIVING.familyUC * sh;
      { const v = atLevel(LIVING.services, l) / LIVING.familyUC * sh; for (const r in URBAN.ranges) svc[r] = (svc[r] || 0) + v * atLevel(URBAN.split[r], l); }
      for (const k of lines) q[k] = (q[k] || 0) + wQty(k, l) * sh * uc;
    }
    const n = need[c] = {}; for (const k of lines) { const g = k === 'meat' ? 'cattle' : BASKET[k].good; n[g] = (n[g] || 0) + q[k] * BASKET[k].per / (k === 'meat' ? WORLD.meatPerHead : 1); }
    for (const g in WORLD.works) { const [v, x] = WORLD.works[g]; n[g] = (n[g] || 0) + E.pop * v * Math.pow(L / 5, x) * (WORLD.homes.at.includes(g) ? WORLD.homes.works : 1); }
    // Les services de la ville, les mêmes que chez nous (URBAN) : ce que chaque gamme encaisse, ses gens, et ce qu'elle achète pour travailler
    const city = { v: 0, men: 0 }; for (const r in svc) { const X = URBAN.ranges[r], v = svc[r] * uc * 12; city.v += v * local; city.men += v / (X.full * 12) * Object.values(X.crew).reduce((a, b) => a + b, 0); for (const g in X.needs) n[g] = (n[g] || 0) + v * local * X.buy * X.needs[g] / Math.max(0.01, price(g)); }
    const up = wUpkeep(E, c, L, m.reduce((t, [s, r]) => t + s * r, 0), price); for (const g in up.n) n[g] = (n[g] || 0) + up.n[g];
    const home = wHomes(E, c, m.reduce((t, [s, r]) => t + s * r, 0), price); for (const g in HOUSING.durable.perPlace) n[g] = (n[g] || 0) + home.built * HOUSING.durable.perPlace[g];
    if (E.mo) { n.machines = E.mo.v; n.tools += E.mo.tools; n.sawnWood += E.mo.wood; } // ce que son parc demande : commandé l'an dernier
    out[c] = { L, bands, other: other * uc * 12, m, city, up, home, craft: {} };
  }
  // 2. Qui fournit qui : au prix rendu ; la terre, les palmeraies, les troupeaux et les routes bornent. Les biens finis d'abord, leurs matières ensuite
  const made = Object.fromEntries(LANDS.map(c => [c, {}])), src = {};
  for (const g of WGOODS) {
    src[g] = {}; for (const c of LANDS) for (const x in WORLD.parts) if (WORLD.parts[x][g] && made[c][x]) need[c][g] = (need[c][g] || 0) + made[c][x] * WORLD.parts[x][g];
    const land = c => g === 'food' ? W[c].land * wStep(WORLD.farm.yield, W[c].t.farm) / GOODS.food.tons * (WORLD.land[c].fallow || 1) : Infinity, spare = {};
    for (const j of LANDS) { const S = WORLD.land[j]; spare[j] = g === 'food' ? Math.max(0, land(j) - need[j].food * 0.93) : g === 'palmOil' ? (S.palm || 12000) * (1 + (W[j].t.cash - S.t.cash) * 0.13) : g === 'cattle' ? (S.herd || 20000) * W[j].pop / S.pop : Infinity; }
    const sells = j => wCan(j, g) && !WORLD.stays.includes(g) && (g !== 'food' || land(j) > need[j].food * 0.9);
    for (const c of LANDS) {
      const all = need[c][g] || 0, ours = (R[c] || {})[g] || 0, home = all * wCraft(W[c], c, g, out[c].L), us = clamp(ours, 0, all - home), d = all - home - us, sup = {}, f = {};
      for (const j of LANDS) if (j === c ? wCan(c, g) || WORLD.stays.includes(g) : sells(j) && !wShut(j, c)) sup[j] = Math.pow(wLanded(P, j, c, g) * (j === c ? 1 : WORLD.abroad), -WORLD.spread);
      const tot = Object.values(sup).reduce((a, b) => a + b, 0) || 1; for (const j in sup) f[j] = d * sup[j] / tot;
      if (g === 'palmOil' || g === 'cattle') for (const j in f) if (j !== c) { f[j] = Math.min(f[j], spare[j] * Math.min(WORLD.spare, 0.15 + WORLD.land[c].pop / 12e6)); spare[j] -= f[j]; }
      if (g === 'cattle' && wCan(c, g)) f[c] += Math.max(0, d - Object.values(f).reduce((a, b) => a + b, 0)); // le voisin n'en a pas assez : il élève le reste
      if (g === 'food') { // les paysans mangent leur grain ; la route borne le grain qui entre ; ce qui manque se cherche dans les mauvaises terres, plus cher
        const own = Math.min(d, Math.max(f[c] || 0, Math.min(land(c), d) * 0.93)), others = Object.keys(f).filter(j => j !== c), sum = others.reduce((a, j) => a + sup[j], 0) || 1; let room = Math.min(d - own, WORLD.land[c].road / GOODS.food.tons * 0.35);
        for (const j of others) { f[j] = Math.min(spare[j], room * sup[j] / sum); spare[j] -= f[j]; }
        f[c] = Math.min(own, land(c)); const miss = Math.max(0, d - Object.values(f).reduce((a, b) => a + b, 0)); f[c] += miss; out[c].poor = all > 0 ? miss / all : 0; out[c].bad = miss;
      }
      if (home > 0) { f[c] = (f[c] || 0) + home; out[c].craft[g] = home; } for (const j in f) made[j][g] = (made[j][g] || 0) + f[j]; if (ours < 0) made[c][g] = (made[c][g] || 0) - ours;
      src[g][c] = us > 0 ? { ...f, rasi: us } : f;
    }
  }
  // 3. Ce qu'il paie, qui travaille, ce que vaut l'année
  for (const c of LANDS) {
    const E = W[c], S = WORLD.land[c], o = out[c], aw = o.m.reduce((t, [s, r]) => t + s * r, 0); E.pm = {};
    for (const g of WGOODS) { const s = src[g][c], t = Object.values(s).reduce((a, b) => a + b, 0), best = Math.min(...LANDS.filter(k => (s[k] || 0) > 0).map(k => wLanded(P, k, c, g))); if (t > 0) E.pm[g] = Object.entries(s).reduce((a, [j, q]) => a + q * (j === 'rasi' ? 0.97 * (best < 1e12 ? best : cheap(c, g)) : wLanded(P, j, c, g)), 0) / t; }
    E.pm.food *= 1 + 0.8 * (o.poor || 0);
    o.jobs = {}; let work = 0; for (const g of WGOODS) { o.jobs[g] = (made[c][g] || 0) * P[c][g] * WORLD.goods[g][0] / (E.w * aw * 12); work += o.jobs[g]; } { const V = WORLD.save, put = clamp(V.put + V.hands * ((E.un ?? S.un) - V.calm), ...V.puts); o.put = (E.pop * S.act * (1 - (E.un ?? S.un) * 0.6)) * E.w * aw * 13.2 * clamp(V.base + V.level * o.L, V.min, V.max) * put; work += o.put * V.pay / (E.w * aw * 12); } work += o.home.men; // ceux qui bâtissent les maisons
    o.active = E.pop * S.act; const sv = o.other / (E.w * aw * 12) * 0.8; if (E.k == null) E.k = (o.active * (1 - (E.un ?? S.un)) - work) / sv; // calé en 1860 : les services, le bâtiment, l'État
    o.sv = sv; o.work = work + sv * E.k; o.un = Math.max(0.02, 1 - o.work / o.active); o.gdp = (o.active * (1 - o.un) + o.active * o.un * 0.4 / aw) * E.w * aw * 12 * 1.1;
    o.need = need[c]; o.made = made[c]; o.src = Object.fromEntries(WGOODS.map(g => [g, src[g][c]])); o.price = { ...E.pm }; o.w = E.w; o.pop = E.pop;
    o.out = Object.fromEntries(WGOODS.map(g => [g, LANDS.reduce((t, j) => t + (j === c ? 0 : src[g][j][c] || 0), 0) + Math.max(0, -((R[c] || {})[g] || 0))])); // ce qu'il vend dehors
    o.parc = wParc(E, c, made[c], o.craft); if (!E.mo) { E.mo = wOrder(o.parc, o.parc.v * WORLD.machines.grow); E.mv = o.parc.v; }
    // L'épargne : les machines en plus, les maisons, et ce qui reste se prête au dehors
    { const V = WORLD.save, all = o.gdp * clamp(V.base + V.level * o.L, V.min, V.max), mach = Math.min(all, Math.max(0, (E.mo.v || 0) - o.parc.use) * GOODS.machines.importPrice), homes = Math.min(all - mach, o.home.built * o.home.cost), put = Math.min(o.put, all - mach - homes); o.save = { all, mach, homes, put, free: Math.max(0, all - mach - homes - put) }; }
  }
  return out;
}
// Le 1er janvier : le salaire suit le travail et la technique, la population suit le niveau de vie, les métiers apprennent, les terres s'étendent
function worldStep(W, O) {
  for (const c of LANDS) {
    const E = W[c], S = WORLD.land[c], o = O[c]; E.mo = wOrder(o.parc, o.parc.v - (E.mv ?? o.parc.v)); E.mv = o.parc.v; E.rc = (E.rc ?? 1) + (WORLD.infra.keep[c] - (E.rc ?? 1)) * WORLD.infra.wear; E.un += (o.un - E.un) * 0.5;
    E.w *= 1 + (E.un < WORLD.idle.high ? S.learn * 0.09 : 0) + clamp((WORLD.idle.calm - E.un) * 0.12, -0.004, 0.006);
    { const I = WORLD.idle, d = o.un > I.high ? (o.un - I.high) * I.up : o.un < I.low ? (o.un - I.low) * I.down : 0; E.k = Math.max(0.1, E.k * (1 + WORLD.save.open * o.save.put / Math.max(1, o.gdp) - WORLD.save.close) + d * o.active / o.sv); } E.miss = o.home.late; E.fund = o.save.all - o.save.mach; if (E.free0 == null) E.free0 = o.save.free / Math.max(1, o.save.all);
    E.farmers = (o.jobs.food || 0) / o.active; E.pop *= 1 + S.grow * Math.min(1.15, 0.6 + o.L / 12);
    for (const k in E.t) E.t[k] = Math.min(10, E.t[k] + S.learn * (k === 'farm' ? 0.5 : 1)); if (S.clear) E.land = Math.min(S.landMax, E.land + S.clear);
  }
}

// ---------- Le monde de la partie ----------
// state.world : y (l'année en cours), a (les pays), b (les mêmes, sans nous), L (le niveau de vie de chaque année, par pays), cur et past (nos échanges du mois, et des douze derniers mois pleins)
function worldState() {
  if (state.world) { if (LANDS.some(c => !state.world.a[c])) worldJoin(state.world); if (state.world.v !== 3) worldRenew(state.world); return state.world; }
  const S = state.world = { v: 3, y: START.year, a: worldStart(), b: worldStart(), L: {}, pop: {}, cur: {}, past: [] };
  worldYear(S.a); worldYear(S.b); // les premiers prix payés
  worldCatchUp();
  return S;
}
// Une partie d'avant le 26 décembre 2026 : ses pays gardent leurs gens, leurs salaires et leurs terres ; leurs lignes de production, leurs artisans et leur parc se posent, et l'emploi se recale une fois
function worldRenew(S) { S.v = 3; for (const W of [S.a, S.b]) { for (const c of LANDS) { const E = W[c], L = WORLD.land[c]; delete E.k; delete E.mo; if (L.edge) E.edge = { ...L.edge }; else delete E.edge; E.rc = 1 + (WORLD.infra.keep[c] - 1) * (1 - Math.pow(1 - WORLD.infra.wear, S.y - START.year)); } worldYear(W); for (const c of LANDS) delete W[c].k; } }
// Un pays qui manque à une partie antérieure : il a vécu depuis 1860 comme les autres, sans nous
function worldJoin(S) {
  const W = worldStart(), L = {}; worldYear(W); for (let y = START.year; y < S.y; y++) { const O = worldYear(W); for (const c of LANDS) (L[c] = L[c] || []).push(Math.round(O[c].L * 100) / 100); worldStep(W, O); }
  for (const c of LANDS) if (!S.a[c]) { S.a[c] = worldCopy(W[c]); S.b[c] = worldCopy(W[c]); S.L[c] = L[c] || []; }
}
const tradeAdd = (T, c, g, q) => { const x = T[c] = T[c] || {}; x[g] = (x[g] || 0) + q; };
// Une vente (+) ou un achat (−) à un pays : appelé là où la marchandise part ou se commande
function worldTrade(c, g, q) { c = baseOf(c); if (!WORLD.land[c] || !WORLD.goods[g] || !(Math.abs(q) > 0)) return; tradeAdd(worldState().cur, c, g, q); }
const worldRecent = () => { const R = {}, S = worldState(); for (const m of S.past) for (const c in m) for (const g in m[c]) tradeAdd(R, c, g, m[c][g]); return R; };
// L'an y passe, avec nos échanges R
function worldPass(S, R) {
  const O = worldYear(S.a, R); for (const c of LANDS) (S.L[c] = S.L[c] || []).push(Math.round(O[c].L * 100) / 100);
  worldStep(S.a, O); worldStep(S.b, worldYear(S.b)); S.y++;
}
// Les années passées d'une partie antérieure : nos contrats de l'époque, au mois
function worldCatchUp() {
  const S = state.world, now = gameDate().getUTCFullYear(), day = y => (Date.UTC(y, 0, 1) - Date.UTC(START.year, 0, 1)) / 864e5;
  const at = y => { const R = {}; for (const k of state.contracts || []) { const m = Math.max(0, Math.min(day(y + 1), k.endDay ?? 1e9) - Math.max(day(y), k.startDay ?? k.since ?? 0)) / 30.44; if (m > 0 && WORLD.goods[k.good]) tradeAdd(R, baseOf(k.partner), k.good, (k.lastMonth ? k.lastMonth.delivered : 0) * m); } return R; };
  while (S.y < now) worldPass(S, at(S.y));
  if (state.day > 60 && !S.past.length) { const m = {}; for (const k of state.contracts || []) if (k.lastMonth && WORLD.goods[k.good] && k.endDay > state.day) tradeAdd(m, baseOf(k.partner), k.good, k.lastMonth.delivered); S.past = Array.from({ length: Math.min(12, Math.floor(state.day / 30.44)) }, () => ({ ...m })); }
}
// Chaque mois : le mois d'échanges se ferme ; le 1er janvier, l'année passe
function worldMonth() {
  const S = worldState(); S.past = [...S.past, S.cur].slice(-12); S.cur = {};
  const now = gameDate().getUTCFullYear(); while (S.y < now) worldPass(S, worldRecent());
}
// Ce que montrent les pages et les marchés : l'année en cours, avec nos échanges des douze derniers mois ; sans nous, le monde témoin. Calculé une fois par mois, jamais sauvegardé
let worldMemo = { key: null };
const worldCopy = W => JSON.parse(JSON.stringify(W));
function worldNow() {
  const S = worldState(), key = S.past.length + '|' + S.y + '|' + Math.floor(state.day / 7); if (worldMemo.S === S && worldMemo.key === key) return worldMemo;
  const R = worldRecent(); return worldMemo = { S, key, R, a: worldYear(worldCopy(S.a), R), b: worldYear(worldCopy(S.b)), P: wCosts(S.a), P0: worldMemo.P0 || wCosts(worldStart()) };
}
// Dans trois ans, si nos échanges avec c devenaient R
function worldAhead(R, years = 3) { const W = worldCopy(worldState().a); let O; for (let i = 0; i <= years; i++) { O = worldYear(W, R); if (i < years) worldStep(W, O); } return O; }

// ---------- Ce que Rasi en lit ----------
// Le prix d'un bien chez lui, quai de départ : son coût et sa marge. Bahari revend aussi ce qu'il ne fait pas, au prix qu'il l'a payé
function landPrice(c, g, P = worldNow().P) {
  if (!P[c] || !WORLD.goods[g]) return 0;
  return wCan(c, g) ? P[c][g] * WORLD.margin : c === 'bahari' ? Math.min(...LANDS.filter(j => wCan(j, g)).map(j => wLanded(P, j, c, g))) * WORLD.margin : 0;
}
const bestPrice = g => { const M = worldNow(); M.best = M.best || {}; return M.best[g] ?? (M.best[g] = Math.min(...LANDS.filter(j => wCan(j, g)).map(j => M.P[j][g])) * WORLD.margin); };
// Ce pays a-t-il de quoi nous en vendre ? Bahari vend de tout ; un autre, seulement ce qu'il fait à bon prix et ce qui lui reste : c'est ce que proposent ses offres, ses contrats et sa maison
function landSells(c, g) {
  if (!WORLD.goods[g] || WORLD.stays.includes(g) || WORLD.machines.inner.includes(g) || GOODS[g].noTrade) return false; if (c === 'bahari') return true;
  const p = landPrice(c, g), O = worldNow().a[c]; return p > 0 && p <= bestPrice(g) * WORLD.sells && (g !== 'food' || (O.poor || 0) < 0.03);
}
// En part du prix de référence du jeu : c'est ce que lisent les routes, les offres et les maisons de commerce
const landFactor = (c, g) => landPrice(c, g) / GOODS[g].importPrice;
// Ce qu'une mission vise par défaut : un peu sous son prix du jour, si on le connaît
const missionFactor = md => (WORLD.goods[md.good] && WORLD.land[md.country] ? landFactor(md.country, md.good) || 1 : 1) * WORLD.terms.sell[0];
const landVoyage = (c, g) => (ROUTES[c] ? ROUTES[c].freightPerTon : 0) * GOODS[g].tons;
// Ce qu'il peut prêter au dehors, face à 1860 : un pays qui bâtit et s'équipe beaucoup prête moins
const landLend = c => { const O = (worldNow().a[c] || {}).save, E = worldState().a[c]; return O && E && E.free0 > 0 ? clamp(O.free / Math.max(1, O.all) / E.free0, ...WORLD.save.lend) : 1; };
// Ce qu'il achète dehors aujourd'hui, par an : à ses voisins et à nous
const landImports = (c, g) => { const s = (worldNow().a[c] || {}).src; return s && s[g] ? Object.entries(s[g]).reduce((t, [j, q]) => t + (j === c ? 0 : q), 0) : 0; };
const landImportShare = (c, g) => { const O = worldNow().a[c], n = O ? O.need[g] || 0 : 0; return n > 0 ? landImports(c, g) / n : 0; };
// Celui qui lui en vend le moins cher, nous mis à part : son prix rendu chez lui. C'est à ce prix qu'il compare le nôtre
function landRival(c, g) { const P = worldNow().P; let b = null; for (const j of LANDS) { if (!wCan(j, g) || j !== c && (wShut(j, c) || WORLD.stays.includes(g))) continue; const p = wLanded(P, j, c, g); if (!b || p < b.price) b = { by: j, price: p }; } return b; }
// Le prix qu'il nous paie, départ Rasi : celui de son meilleur fournisseur, moins sa douane et le voyage depuis chez nous
function landPays(c, g) { const p = WORLD.scarce.includes(g) ? worldNow().a[c].price[g] : (landRival(c, g) || {}).price; return p > 0 ? Math.max(0, p / (1 + wDuty(c, g)) - landVoyage(c, g)) : 0; }
