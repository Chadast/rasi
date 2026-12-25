'use strict';
// Rasi – les ministères de production (23 décembre 2026, revue des écrans 51 à 60) : leurs branches en chiffres, la mémoire des productions
// d'une année sur l'autre, l'investissement par branche, et le personnel de chaque ministère (un ministre, un directeur, une équipe par page).

// ---------- Les branches ----------
const branchSites = types => state.facilities.filter(f => types.includes(f.type) && !f.ruin);
// Une branche sur treize semaines : ventes, production par ouvrier, marge. Un site privé compte comme un site public.
function branchFigures(types) {
  const S = branchSites(types), out = { n: S.length, workers: 0, sales: 0, made: 0, net: 0, stopped: 0 };
  for (const f of S) {
    const r = siteResult(f), H = f.catHist || []; out.workers += Object.values(f.workers || {}).reduce((t, n) => t + n, 0);
    if (H.length) out.sales += H.reduce((t, x) => t + (x.sales || 0), 0) * WEEKS_PER_MONTH / H.length;
    if (r) { out.made += r.made; out.net += r.net; }
    if (!(f.lastOutput > 1e-9)) out.stopped++;
  }
  // La production par ouvrier compte les ouvriers payés sur la même période, pas ceux d'aujourd'hui
  const men = S.reduce((t, f) => { const r = siteResult(f); return t + (r ? (r.wages - r.idle) / WAGES.N : 0); }, 0);
  out.perMan = men > 0.5 ? out.made / men : null; out.margin = out.made > 0.5 ? out.net / out.made : null;
  return out;
}
// Ce que le pays fait, demande et achète d'un bien, par mois
function goodNeed(g) { const b = goodMonth(g), F = goodOutlook(g).forecast; return { g, prod: b.prod, need: Math.max(b.use, F.total || 0), imp: b.imp, miss: Math.max(0, Math.max(b.use, F.total || 0) - b.prod) }; }

// ---------- La mémoire des productions : cette année, l'an dernier ----------
// Chaque semaine, ce que les sites et les paysans indépendants ont produit s'ajoute à l'année ; au 1er janvier, elle devient « l'an dernier »
function filieresWeek() {
  const y = gameDate().getUTCFullYear(), M = state.prodYears = state.prodYears || { y, from: state.day, cur: {}, last: null };
  if (M.y !== y) { M.last = { y: M.y, from: M.from, q: M.cur }; M.y = y; M.from = yearStartDay(y); M.cur = {}; for (const p of state.projects) if (p.status !== 'done') p.y0 = p.spent || 0; crewsYear(); }
  // Une demande de concession restée un an sans réponse : l'investisseur s'en va
  for (const d of state.dossiers.filter(d => d.type === 'concession' && state.day - d.day > 365)) { state.dossiers = state.dossiers.filter(x => x !== d); addLog(`${d.title} : sans réponse depuis un an, l’investisseur renonce.`); }
  grantsWeek(); // les concessions des mines (sim_prospection.js)
  blocsWeek(); { const mi = Math.floor(state.day / 30.44); if (state.incentIdx !== mi) { state.incentIdx = mi; incentMonth(); blocsMonth(); } } // les lots en concession et les incitations (sim_incitations.js)
  const w = (state.goodsHist || [])[0]; if (w) for (const g in w) { const q = (w[g].prod || 0) + (w[g].indep || 0); if (q > 1e-9) M.cur[g] = (M.cur[g] || 0) + q; }
}
// Un bien d'une année sur l'autre. Une année commencée en cours de route n'est pas comparée. ahead : la demande prévue face à la production d'aujourd'hui.
function goodYears(g) {
  const M = state.prodYears || { cur: {} }, full = M.last && M.last.from <= yearStartDay(M.last.y) + 7, last = full ? M.last.q[g] || 0 : null, cur = M.cur[g] || 0;
  const days = Math.max(1, state.day - Math.max(M.from ?? state.day, yearStartDay(M.y ?? gameDate().getUTCFullYear()))), pace = days >= 28 ? cur * 365 / days : null;
  return { last, cur, pace, ahead: last > 0.01 && pace !== null ? pace / last - 1 : null };
}
// L'investissement d'une branche : ce qui est dépensé cette année et ce qui reste à dépenser, chantiers publics et privés
function branchInvest(types) {
  const from = yearStartDay(gameDate().getUTCFullYear()), is = p => types.includes(((PROJECTS[p.type] || {}).effect || {}).facility) || (p.facilityId && types.includes((facilityById(p.facilityId) || {}).type));
  let done = 0, plan = 0;
  for (const p of state.projects) { if (!is(p)) continue; if (p.status !== 'done' ? p.status !== 'stopped' && p.status !== 'draft' : (p.endDay || 0) >= from) done += Math.max(0, (p.spent || 0) - (p.y0 || 0)); if (['active', 'queued', 'planned'].includes(p.status)) plan += Math.max(0, projectPlan(p).total - (p.spent || 0)); }
  return { done, plan };
}

// ---------- Le personnel d'un ministère (règle de l'auteur, 23 décembre 2026) ----------
// Un D ministre, un T directeur, puis un Q et deux N par bureau (CREW.desks). On embauche peu à peu : chaque octobre, le ministère demande une ou deux équipes ;
// si le budget les vote et que les gens existent, elles arrivent en janvier. Le Gouverneur peut aussi en embaucher une tout de suite.
const crewPages = m => CREW.desks[m] || 0;
const crewTarget = m => ({ D: 1, T: 1, Q: crewPages(m) * CREW.page.Q, N: crewPages(m) * CREW.page.N });
const crewOf = m => (state.crews || {})[m] || (MINISTRY_OPEX[m] || {}).staff || {};
const crewTeams = m => Math.min(crewPages(m), Math.floor(Math.min((crewOf(m).Q || 0) / CREW.page.Q, (crewOf(m).N || 0) / CREW.page.N) + 1e-9));
// La part de ses pages qu'un ministère tient ; un portefeuille sans fondation vit sur le personnel de son hôte
const crewShare = m => { const h = founded(m) ? m : ministryHost(m); return h && MINISTRIES[h] ? crewTeams(h) / Math.max(1, crewPages(h)) : 1; };
const crewCost = need => Object.entries(need).reduce((t, [q, n]) => t + n * WAGES[q], 0) * civilPay();
const crewFree = q => Math.max(0, postPool(q) - (state.labor ? state.labor.total[q] || 0 : 0) - (state.facilityWorkers[q] || 0) - corpsHired(q) - corpsRivals(q));
// Ce qui manque ensuite : un chef qu'on peut trouver, sinon l'équipe d'une page de plus
function crewNext(m) {
  if (!founded(m) || !MINISTRY_OPEX[m]) return null;
  const c = crewOf(m), t = crewTarget(m), out = {};
  for (const q of ['D', 'T']) if ((c[q] || 0) < t[q] && crewFree(q) >= 1) out[q] = 1;
  if (Object.keys(out).length) return out;
  for (const q of ['Q', 'N']) { const n = Math.min(t[q], (crewTeams(m) + 1) * CREW.page[q]) - (c[q] || 0); if (n > 0) out[q] = n; }
  return Object.keys(out).length ? out : null;
}
const crewWhy = need => { const q = Object.keys(need).find(q => crewFree(q) < need[q]); return q ? `Personne de libre : il manque ${fmtP(need[q] - Math.floor(crewFree(q)))} ${q}.` : null; };
function crewHire(m, auto = false) {
  const need = crewNext(m); if (!need) return 'Tous ses bureaux ont leur équipe.';
  const why = crewWhy(need); if (why) return why;
  const c = (state.crews = state.crews || {})[m] = { ...crewOf(m) }; for (const q in need) c[q] = (c[q] || 0) + need[q];
  updateLabor();
  addLog(`${bureauName(m)} : ${Object.entries(need).map(([q, n]) => `${fmtP(n)} ${q}`).join(' et ')} embauché${Object.values(need).reduce((t, n) => t + n, 0) > 1 ? 's' : ''}${auto ? ', prévus au budget' : ''} (${fmtP(crewTeams(m))} bureau${crewTeams(m) > 1 ? 'x' : ''} au complet sur ${fmtP(crewPages(m))}).`);
  return null;
}
// Ce qu'un ministère demande de plus en octobre : rien tant que le Trésor n'a pas six mois devant lui
function crewAsk(m) {
  if (!founded(m) || !MINISTRY_OPEX[m] || autonomyMonths() < CREW.months) return 0;
  const n = crewNext(m); return n && !crewWhy(n) ? crewCost(n) * CREW.perYear : 0;
}
// En janvier : les équipes que le budget voté peut payer
function crewsYear() {
  const V = voteNow(); if (!V) return;
  for (const m in MINISTRY_OPEX) for (let i = 0; i < CREW.perYear; i++) { const n = founded(m) && crewNext(m), v = V.by[m]; if (!n || !v || opexNeed(m) + crewCost(n) > v.opex / 12 + 1 || crewHire(m, true)) break; }
  for (const k in SECRETARIES) { const v = V.by.finance, n = secMissing(k); if (n && v && opexNeed('finance') + crewCost(n) <= v.opex / 12 + 1) secHire(k, true); } // les secrétariats que le budget a votés
}

// ---------- Les paysans indépendants, la forêt, la côte ----------
const farmersFigures = () => { const b = goodMonth('food'), slots = independentSlots(), n = Math.floor(state.indepLast || 0); return { n, slots, ha: n * indepHa(), free: settlementCells().reduce((t, c) => t + freeHa(c), 0), all: state.cells.filter(isLandCell).reduce((t, c) => t + freeHa(c), 0), harvest: goodOutlook('food').indep, prod: b.prod, use: b.use }; };
function forestFigures() {
  let now = 0, first = 0; for (const c of state.cells) if (c.forest || forestHa0(c) > 0) { now += forestHa(c); first += forestHa0(c); }
  const L = forestLoss(), t = SPACE.forestTPerHa || 1; return { now, first, cut: L.cut / t, grow: L.grow / t };
}
// L'indice d'une côte : à moins de 5 km d'une ville ou d'un atelier qui achète le poisson, 100 ; à 25 km, 0. Une grande ville compte plus qu'un hameau.
function coastIndex() {
  const T = settledPlaces(); if (!T.length) return [];
  const top = Math.max(...T.map(c => c.pop));
  return state.cells.filter(c => seaSides(c) > 0).map(c => {
    const best = T.map(t => { const km = Math.hypot(t.x - c.x, t.y - c.y) * MAP.cellKm; return { t, km, v: clamp(1 - (km - 5) / 20, 0, 1) * (0.5 + 0.5 * Math.sqrt(t.pop / top)) }; }).sort((a, b) => b.v - a.v)[0], F = fishOf(c);
    return { c, near: best.t, km: best.km, v: Math.round(best.v * 100), stock: F.stock / F.K, sites: fisheriesAt(c), status: fishStatus(c) };
  }).sort((a, b) => b.v - a.v || b.stock - a.stock);
}
const settledPlaces = () => state.cells.filter(c => isLandCell(c) && c.pop >= 50);

// Partie antérieure (SAVE_VERSION 94) : les gisements en tonnes, les concessions par niveaux, plusieurs missions
function migrateGisements() {
  const P = prospectState(), M = P.mission; delete P.mission; if (M) P.missions = [{ R: M.R, teams: 1, day: M.day, cells: M.cells, done: M.done, acc: 0, spent: M.spent, studies: M.studies || [], picked: !!M.picked, why: null }];
  for (const f of state.facilities) {
    if (!MINE_ORE[f.type]) continue; const c = cellOf(f), x = f.firm && ((state.firms || []).find(x => x.id === f.firm) || (state.ateliers || []).find(a => a.firmId === f.firm));
    c.mined = (c.mined || 0) + (f.totalOutput || 0) * GOODS[FACILITIES[f.type].output].tons;
    for (const q in f.wanted) if (FACILITIES[f.type].max[q] !== undefined) f.wanted[q] = Math.min(f.wanted[q], maxOf(f, q));
    if (x && !f.ruin) { grantOpen(f, x, null); const g = grantById(f.grant); g.n = Math.max(f.level || 1, Math.min(10, (f.level || 1) + depositFree(c))); g.royalty = fxA('royalty'); } // ses conditions d'avant restent
  }
  for (const p of state.projects) if (p.private && ['active', 'queued', 'planned'].includes(p.status) && MINE_ORE[((PROJECTS[p.type] || {}).effect || {}).facility]) p.grant = grantNew(PROJECTS[p.type].effect.facility, cellAt(p.x, p.y), 5).id;
  updateLabor();
}
// Partie antérieure (SAVE_VERSION 93)
function migrateFilieres() {
  for (const p of state.projects) if (p.status !== 'done' && (p.startDay || 0) < yearStartDay(gameDate().getUTCFullYear())) p.y0 = p.spent || 0;
  state.crews = {}; for (const m in MINISTRY_OPEX) if (founded(m)) state.crews[m] = { ...(MINISTRY_OPEX[m].staff || {}) };
  // La prospection : plus d'équipes permanentes ni de campagnes à la case ; une région après l'autre
  const P = prospectState();
  for (const s of P.studies || []) finishStudy(s, true);
  P.studies = []; P.campaigns = []; P.teams = 0; delete P.activeTeams; delete P.idleTeams; delete P.mission;
  for (const c of state.cells) if (c.reconned) easyDeposit(c);
  if (state.day > 30) addLog('Le Service des mines cartographie désormais le pays région par région. Les ministères embauchent une équipe par page, au rythme du budget.');
}
