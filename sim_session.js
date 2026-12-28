'use strict';
// Rasi – la session budgétaire (22 décembre 2026). Le 1er septembre, chaque ministère demande ; le 5, les Finances cadrent ; on arbitre ; le 1er octobre,
// la conférence arrête les chantiers payés et leur ordre ; le 25, le conseil se prononce ; le 1er janvier, le budget voté s'applique (state.vote).
// Les curseurs des ministères ont disparu : le montant voté les remplace. L'écran est celui des objectifs annuels (sim_plan.js), avec l'arbitrage en première page.
// Valeurs : SESSION (data_institutions_publiques.js).

const voteNow = () => state.vote && state.vote.year === gameDate().getUTCFullYear() ? state.vote : null;
const sessionDay = (y, [m, d]) => dayOfDate(y, m, d);
const sessionMins = () => [...new Set([...Object.keys(MINISTRY_OPEX), ...BUREAUS.map(b => b.id)])].filter(id => id !== 'construction' && BUREAUS.some(b => b.id === id));

// ---------- Les budgets votés : montant voté, limite du moment, dépensé (BUDGET_LINES) ----------
const budgetKeys = () => Object.keys(BUDGET_LINES);
const budgetVoted = k => { const V = voteNow(); return !V ? null : k === 'works' ? V.works : V.lines && V.lines[k] ? V.lines[k].given : null; };
// La limite du moment : le voté, ou moins si le Gouverneur l'a baissée ; null sans vote (les anciens réglages valent)
const votedLimit = k => { const v = budgetVoted(k); return v === null ? null : Math.min(v, ((voteNow().limits || {})[k]) ?? Infinity); };
const budgetLimit = k => k === 'works' ? worksCapAmount() : k === 'entOpex' ? entCapAmount() : k === 'entCapex' ? entCapexCfgAmount() : annualCapAmount(k);
const budgetSpent = k => k === 'works' ? worksCapState().spent : k === 'entOpex' ? entCapState().spent : k === 'entCapex' ? entCapexState().spent : annualCapState(k).spent;
const budgetLeft = k => budgetLimit(k) - budgetSpent(k);
// Le compteur de l'année garde sa limite : la mettre à jour tout de suite
function budgetRefresh(k) { const a = budgetLimit(k); if (k === 'works') worksCapState().cap = a; else if (k === 'entOpex') entCapState().cap = a; else if (k !== 'entCapex') annualCapState(k).cap = a; }
// Baisser ou remonter une limite, librement jusqu'au voté
function setBudgetLimit(k, v) {
  const L = BUDGET_LINES[k], voted = budgetVoted(k), was = budgetLimit(k); if (!L || !isFinite(v)) return 'Montant illisible.';
  v = Math.max(0, Math.round(v));
  if (voted === null) return 'Pas encore de budget voté : l’argent est commun à tous.';
  if (v > voted + 0.5) return `Le conseil a voté ${fmt(voted)} : au-dessus, demandez une rallonge.`;
  if (v > was + 0.5 && state.treasury <= 0) return 'Le Trésor est vide : rien à remonter.';
  const V = voteNow(); V.limits = V.limits || {}; if (v >= voted - 0.5) delete V.limits[k]; else V.limits[k] = v;
  budgetRefresh(k); envFill();
  const share = voted > 0 ? (v - was) / voted : 0; if (Math.abs(share) > 0.01) changeLoyalty(L.ministry, share < 0 ? share * LOYALTY.cut : share * LOYALTY.back, share < 0 ? 'son budget a été baissé en cours d’année' : 'son budget a été remonté');
  addLog(`Budget ${L.name.toLowerCase()} : ${v < was ? 'baissé' : 'remonté'} à ${fmt(v)} sur ${fmt(voted)} votés.`);
  return null;
}
// Ce que la limite arrête aujourd'hui, ou rien
function budgetBlocked(k) {
  if (budgetLeft(k) > 0.5 && k !== 'entCapex' || envRoom(k.startsWith('ent') ? 'ent' : k) > 0.5) return ''; // il reste à recevoir, ou il reste de l'argent
  if (k === 'works') { const n = heldProjects('cap').length; return n ? `${fmt(n)} chantier${n > 1 ? 's' : ''} à l’arrêt` : ''; }
  if (k === 'entOpex') { const n = lossEnts().length; return n ? `${fmt(n)} entreprise${n > 1 ? 's' : ''} en perte sans aide possible` : ''; }
  if (k === 'entCapex') { const n = state.facilities.filter(f => f.targetLevel && /budget/.test(f.targetWhy || '')).length; return n ? `${fmt(n)} agrandissement${n > 1 ? 's' : ''} en attente` : ''; }
  if (k === 'research') { const n = R_().programs.length; return n ? `${fmt(n)} programme${n > 1 ? 's' : ''} à l’arrêt` : ''; }
  const n = Object.values(reserveState().goods).filter(r => /budget/.test(r.status || '')).length; return n ? `${fmt(n)} produit${n > 1 ? 's' : ''} sans achat` : '';
}
// Une rallonge : l'argent en plus, et d'où il vient (la réserve pour imprévus, un autre budget, une levée)
function budgetMore(k, v, from) {
  const V = voteNow(), T = tresSync(), ek = x => x.startsWith('ent') ? 'ent' : x; if (!V || !(v > 0)) return 'Aucun budget voté cette année.';
  if (from === 'spare') { if ((V.reserve || 0) < v - 0.5) return 'La réserve pour imprévus ne suffit pas.'; V.reserve -= v; }
  else if (from && from !== 'levy') { const left = budgetLeft(from), cut = budgetVoted(from); if (left < v - 0.5) return 'Cet autre budget n’a plus assez.'; if (from === 'works') V.works -= v; else V.lines[from].given -= v; if ((V.limits || {})[from] > cut - v) V.limits[from] = cut - v; budgetRefresh(from); if (BUDGET_LINES[from].ministry !== BUDGET_LINES[k].ministry) changeLoyalty(BUDGET_LINES[from].ministry, -LOYALTY.cut * v / Math.max(1, cut), 'une part de son budget est partie ailleurs'); }
  if (k === 'works') V.works += v; else V.lines[k].given += v;
  if (V.limits) delete V.limits[k];
  { const A = ek(k), B = from && from !== 'spare' && from !== 'levy' ? ek(from) : null, q = Math.max(0, Math.min(v, B ? envNow(T, B) : envFree(T))); if (B && B !== A) { T.E[B] -= q; T.got[B] -= q; } if (B !== A) { T.E[A] += q; T.got[A] += q; } } // l'argent suit tout de suite
  budgetRefresh(k); envFill(); state.moreAsk = null;
  changeLoyalty(BUDGET_LINES[k].ministry, LOYALTY.follow, 'une rallonge lui a été accordée');
  addLog(`Rallonge de ${fmt(v)} : ${BUDGET_LINES[k].name.toLowerCase()}${from === 'spare' ? ', prise sur la réserve pour imprévus' : from === 'levy' ? ', par une levée' : from ? `, prise sur : ${BUDGET_LINES[from].name.toLowerCase()}` : ''}.`);
  return null;
}

// ---------- Ralentir un ministère : ses chantiers et ses versements s'arrêtent un mois ----------
const ministryPaused = m => ((state.pauses || {})[m] || 0) > state.day;
function pauseMinistry(m) {
  state.pauses = state.pauses || {}; if (ministryPaused(m)) return 'Il est déjà en pause.';
  state.pauses[m] = state.day + BUDGET_RULES.pauseDays;
  for (const p of state.projects) if (p.ministry === m && p.status === 'active' && p.type !== 'road' && !selfBuilt(p) && !p.agency && !p.hold) holdProject(p, 'pause', `pause d’un mois du ministère ${duMinistere(m)}`);
  changeLoyalty(m, -LOYALTY.pause, 'ses chantiers ont été mis en pause');
  addLog(`Ministère ${bureauName(m)} : investissements en pause jusqu’au ${shortDate(state.pauses[m])}.`);
  return null;
}
function resumeMinistry(m) { if (state.pauses) state.pauses[m] = 0; pausesWeek(); return null; }
function pausesWeek() {
  for (const p of heldProjects('pause')) if (!ministryPaused(p.ministry)) releaseProject(p, 'fin de la pause');
  for (const m in state.pauses || {}) if (!ministryPaused(m)) delete state.pauses[m];
}

// ---------- Ce que demandent les défenseurs des quatre budgets ----------
const roundUp = v => Math.ceil(v / BUDGET_RULES.round) * BUDGET_RULES.round;
function reserveAsks() {
  if (!reserveState().agency) return [];
  return RESERVE_GOODS.map(g => {
    const u = reserveWeeklyUse(g), r = reserveState().goods[g], had = !!(r && r.target > 0), weeks = had ? r.target : BUDGET_RULES.reserveWeeks[g] || BUDGET_RULES.reserveDefault; if (!(u > 0)) return null;
    const gap = Math.max(0, Math.min(weeks * u, reserveCapacityQ(g)) - (r ? r.qty : 0)), loss = (RESERVE.storageLossMonth[g] || 0) * 12 * (r ? r.qty : 0), cost = Math.round((gap + loss) * marketPrice(g)); if (cost < (had ? 1 : 100)) return null;
    const M = goodMonth(g), imp = M.imp > 0 ? clamp(M.imp / Math.max(1e-9, u * WEEKS_PER_MONTH), 0, 1) : 0, store = !reserveStoreOf(g);
    return { g, weeks, cost, had, store, storeCost: store ? Math.round(projectPlan({ type: 'reserveStore_' + g, status: 'draft', x: cellOf(portDepot()).x, y: cellOf(portDepot()).y, materials: { ...PROJECTS['reserveStore_' + g].materials }, labor: PROJECTS['reserveStore_' + g].labor }).total) : 0,
      score: (had ? 120 : g === 'food' ? 110 : 20 + imp * 30) , why: had ? 'réserve ouverte, à remplir' : g === 'food' ? 'le pays ne doit pas dépendre d’une récolte' : imp > 0.5 ? `${fmtP(imp * 100)} % viennent de l’étranger` : 'pour passer une rupture' };
  }).filter(Boolean).sort((a, b) => b.score - a.score || b.cost - a.cost);
}
function budgetAsks() {
  const pad = m => 1 + trustPad(m), out = {};
  { const L = Object.keys(state.enterprises).map(t => { const h = (state.enterprises[t].marginHist || []).slice(0, 3), v = h.length ? h.reduce((s, x) => s + x, 0) / h.length : 0; return { t, v: Math.max(0, -v) * BUDGET_RULES.lossMonths }; }).filter(x => x.v >= 1).sort((a, b) => b.v - a.v), fair = Math.max(L.reduce((t, x) => t + x.v, 0), entCapState().spent);
    if (fair >= 1) out.entOpex = { fair, ask: roundUp(fair * pad('holdings')), why: L.length ? `${fmt(L.length)} entreprise${L.length > 1 ? 's perdent' : ' perd'} de l’argent : ${L.slice(0, 3).map(x => ENTERPRISES[x.t].name).join(', ')}${L.length > 3 ? '…' : ''}` : 'autant que cette année' }; }
  { let v = 0; const names = [];
    for (const t in state.enterprises) { const e = state.enterprises[t]; let free = Math.max(0, e.cash - entSafetyReserve(t)), need = 0;
      const sites = publicSites(t).filter(f => !f.ruin && f.targetLevel > (f.level || 1)), up = sites.length ? sites : entInvestStatus(t).ok && entInvestStatus(t).site ? [entInvestStatus(t).site] : [];
      for (const f of up) { const g = nextGrowth(f); if (g.kind) need += specCost(g.spec); }
      if (need > free) { v += need - free; names.push(ENTERPRISES[t].name); } }
    v = Math.max(v, entCapexState().spent); if (v >= 1) out.entCapex = { fair: v, ask: roundUp(v * pad('holdings')), why: names.length ? `À agrandir : ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}` : 'autant que cette année' }; }
  if (hqBuilt('research')) {
    const run = R_().programs.filter(p => techLeft(p.tech) > 0), going = run.reduce((t, p) => t + Math.min(1, 12 / Math.max(1, programPlan(p.tech, p.teams, p.pace).months)) * programCost(p.tech, p.teams, p.pace), 0);
    const next = Object.keys(TECHS).filter(k => techAvailable(k) && !run.some(p => p.tech === k) && hqBuilt(techMinistry(k))).map(k => ({ k, c: programCost(k, 1) })).sort((a, b) => a.c - b.c).slice(0, 2), fair = going + next.reduce((t, x) => t + x.c, 0);
    if (fair >= 1) out.research = { fair, ask: roundUp(fair * pad('research')), why: [run.length ? `${fmt(run.length)} programme${run.length > 1 ? 's' : ''} à finir` : '', next.length ? `à ouvrir : ${next.map(x => TECHS[x.k].name.toLowerCase()).join(', ')}` : ''].filter(Boolean).join(' ; ') };
  }
  { const items = reserveAsks(); if (items.length) out.reserve = { fair: items.reduce((t, x) => t + x.cost + x.storeCost, 0), ask: items.reduce((t, x) => t + x.cost + x.storeCost, 0), items, why: `${fmt(items.filter(x => x.had).length)} réserve${items.filter(x => x.had).length > 1 ? 's' : ''} à remplir, ${fmt(items.filter(x => !x.had).length)} à créer` }; }
  return out;
}

// ---------- Ce que chaque ministère demande, et ce que les Finances en disent ----------
// Un chantier d'office (échéance de la Commission) ou déjà ouvert passe d'abord ; ensuite, l'importance de son objectif, puis l'ordre du programme
function sessionRank(r, i) { return r.kind === 'carry' ? 1000 - i : (r.o.mandatory ? 800 : 0) + (r.o.prio || 0) - i / 1000; }
function sessionBuild(pl) {
  const R = programRows(pl), H = state.history.slice(-WEEKS_PER_YEAR), k = H.length ? WEEKS_PER_YEAR / H.length : 0, sum = f => H.reduce((t, r) => t + (r[f] || 0), 0) * k;
  const from = yearDay(pl.year), to = yearDay(pl.year + 1), own = Math.max(0, sum('own')), endowment = endowmentForecast(pl.year);
  // Les échéances : intérêts, emprunts à rendre dans l'année, mensualités des prêts étrangers
  const debt = state.debt.bonds.reduce((t, b) => t + b.principal * b.rate * clamp((b.maturityDay - from) / 365, 0, 1) + (b.maturityDay >= state.day && b.maturityDay < to ? b.principal : 0), 0) + loanDueMonth() * 12;
  const roll = state.debt.bonds.filter(b => b.maturityDay >= from && b.maturityDay < to).reduce((t, b) => t + b.principal, 0); // ce qu'on peut rendre en empruntant de nouveau
  const D = (state.districts || []).map(d => d.budget).filter(b => b && b.year === pl.year), dAsk = D.reduce((t, b) => t + (b.ask || 0) + (b.opAsk || 0), 0);
  const cash = Math.max(0, state.treasury - Math.max(tresTarget(), tresCash('reserve'))), reserve = SESSION.spare * (own + endowment);
  const rows = {}, row = m => rows[m] = rows[m] || { m, opex: 0, capex: 0, list: [] };
  for (const m of Object.keys(MINISTRY_OPEX)) { const v = opexNeed(m) * 12 * (1 + SESSION.growth) + crewAsk(m) * 12 + (m === 'finance' ? secAsk() * 12 : 0) - (m === 'works' ? Math.min(worksStaffNeed() * 12, R.total * SESSION.labourShare) : 0); if (v > 0.5) { row(m).fair = v; row(m).opex = v * (1 + trustPad(m)); } } // le personnel de chantier est déjà dans le coût des chantiers
  R.rows.forEach((r, i) => { const x = row(r.ministry); x.capex += r.cost; x.list.push({ key: r.key, name: r.name, cost: r.cost, rank: sessionRank(r, i) }); });
  const lines = propsLines(pl, budgetAsks()), lAsk = Object.values(lines).reduce((t, l) => t + l.ask, 0);
  const progs = agencyBudgetYear() + ((pl.props || {}).year || 0), base = own + endowment + cash - debt - reserve - progs, opex = Object.values(rows).reduce((t, x) => t + x.opex, 0), room = base - opex;
  // L'emprunt possible : ce que l'épargne peut donner en quatre levées, sans dépasser la dette que la Commission accepte
  const cap = levyCapacity(), target = tutorMoney(pl.year).debt / 100 * gdpYear(), able = Math.max(0, Math.min(roll + cap * SESSION.levyYear, roll + debtLimit(), Math.max(roll, roll + target - publicDebt())));
  return { rows, own, endowment, cash, debt, reserve, progs, base, opex, room, able, roll, dAsk, capex: R.total, lines, lAsk };
}
// L'avis des Finances : le fonctionnement d'abord, les districts, puis les chantiers par importance tant que l'argent suit ; l'emprunt ne sert qu'à bâtir (et à rendre l'ancien)
function sessionAdvise(pl) {
  const S = sessionBuild(pl), all = Object.values(S.rows).flatMap(x => x.list.map(l => ({ ...l, m: x.m }))).sort((a, b) => b.rank - a.rank);
  const short = Math.max(0, -S.room), cut = S.opex > 0 ? clamp(1 - Math.max(0, short - S.able) / S.opex, 0.7, 1) : 1;
  const borrow = Math.min(S.able, Math.max(0, S.dAsk + S.capex + S.lAsk - Math.max(0, S.room) + short));
  let left = Math.max(0, S.base - S.opex * cut + borrow); const grants = Math.min(S.dAsk * propsDist(pl), left); left -= grants;
  const G = {}; for (const m in S.rows) G[m] = { opex: Math.round(Math.min(S.rows[m].opex, S.rows[m].fair ?? Infinity) * cut), capex: 0 };
  // Les quatre budgets passent parmi les chantiers, par importance : les pertes des entreprises, les réserves ouvertes, la recherche, les agrandissements, les réserves nouvelles
  const lines = {}, pick = {}, give = (k, v) => { lines[k] = (lines[k] || 0) + v; left -= v; };
  for (const k of ['entOpex', 'research', 'entCapex']) if (S.lines[k]) all.push({ line: k, cost: Math.min(S.lines[k].ask, S.lines[k].fair), rank: { entOpex: 750, research: 45, entCapex: 25 }[k] });
  if (S.lines.reserve) for (const x of S.lines.reserve.items) if (x.had || x.cost > x.storeCost) all.push({ line: 'reserve', g: x.g, cost: x.cost + x.storeCost, rank: x.had ? 700 : x.g === 'food' ? 60 : x.score / 10 }); // les Finances laissent de côté un produit nouveau qui vaut moins que son entrepôt
  for (const l of all.sort((a, b) => b.rank - a.rank)) {
    if (l.g) { if (l.cost <= left + 1) { pick[l.g] = 1; give('reserve', l.cost); } }
    else if (l.line) { const v = Math.floor(Math.min(l.cost, Math.max(0, left))); if (v >= 1) give(l.line, v); }
    else if (l.cost <= left + 1) { left -= l.cost; G[l.m].capex += l.cost; }
  }
  for (const k in lines) lines[k] = Math.floor(lines[k]);
  for (const m in G) { G[m].capex = Math.floor(G[m].capex); G[m].opex = Math.floor(G[m].opex); }
  return { grant: G, borrow: Math.ceil(borrow), districts: Math.floor(grants), lines, pick };
}
function sessionState(pl) {
  if (!pl.session) { const A = sessionAdvise(pl); pl.session = { advice: A, grant: JSON.parse(JSON.stringify(A.grant)), borrow: A.borrow, lines: { ...A.lines }, pick: { ...A.pick }, touched: {}, no: {}, ok: {}, env: {} }; for (const k in SECRETARIES) groupPropose(pl, k, groupAdvice(pl, k)); }
  pl.session.no = pl.session.no || {}; pl.session.ok = pl.session.ok || {}; pl.session.env = pl.session.env || {}; // une session ouverte avant les secrétaires
  if (!pl.session.lines) { pl.session.lines = {}; pl.session.pick = pl.session.pick || {}; const A = sessionAdvise(pl); // une session ouverte avant les quatre budgets de plus : vide d'abord, sinon l'avis se redemande sans fin
    Object.assign(pl.session, { lines: { ...A.lines }, pick: { ...A.pick } }); Object.assign(pl.session.advice, { lines: A.lines, pick: A.pick }); }
  return pl.session;
}
// Les comptes de la page : l'enveloppe, ce qui est accordé, ce qui reste ; un ministère qui n'a pas été touché suit les Finances
function sessionSums(pl) {
  const S = sessionBuild(pl), Z = sessionState(pl);
  Z.borrow = Math.min(Z.borrow, Math.ceil(S.able)); // la limite a pu bouger depuis
  for (const m in S.rows) if (!Z.grant[m]) Z.grant[m] = { opex: Math.round(S.rows[m].opex), capex: 0 };
  for (const m in Z.grant) if (!S.rows[m]) delete Z.grant[m];
  const D = (state.districts || []).filter(d => d.budget && d.budget.year === pl.year).reduce((t, d) => t + clamp(pl.dgrants[d.id] ?? d.budget.ask, 0, d.budget.ask) + clamp((pl.ogrants || {})[d.id] ?? d.budget.opAsk ?? 0, 0, d.budget.opAsk || 0), 0);
  const opex = Object.values(Z.grant).reduce((t, g) => t + g.opex, 0), capex = Object.values(Z.grant).reduce((t, g) => t + g.capex, 0), envelope = S.base + Z.borrow + (Z.abroad || 0);
  if (S.lines.reserve) Z.lines.reserve = S.lines.reserve.items.filter(x => Z.pick[x.g]).reduce((t, x) => t + x.cost + x.storeCost, 0);
  for (const k in Z.lines) if (!S.lines[k]) delete Z.lines[k];
  const L = Object.values(Z.lines).reduce((t, v) => t + v, 0);
  return { ...S, D, gLines: L, given: opex + capex + D + L, gOpex: opex, gCapex: capex, envelope, left: envelope - opex - capex - D - L, borrow: Z.borrow, abroad: Z.abroad || 0, away: Math.max(0, Math.min(levyCapacity('intl'), S.roll + debtLimit() - Z.borrow)) };
}
// Une année où les Finances elles-mêmes ne bouclent pas : leur avis reste possible, et la caisse manquera
function sessionFloor(pl) { const S = sessionBuild(pl), A = sessionAdvise(pl); return Math.min(0, S.base + A.borrow - A.districts - Object.values(A.lines).reduce((t, v) => t + v, 0) - Object.values(A.grant).reduce((t, g) => t + g.opex + g.capex, 0)); }
function sessionFollow(pl) { pl.session = null; pl.dgrants = {}; pl.ogrants = {}; sessionState(pl); } // l'enveloppe des Finances, partagée par les secrétaires
function sessionSet(m, f, v) {
  const pl = state.planning, Z = pl && sessionState(pl), S = pl && sessionBuild(pl).rows[m]; if (!Z || !isFinite(v)) return;
  if (m === 'borrow') { Z.borrow = clamp(Math.round(v), 0, Math.ceil(sessionBuild(pl).able)); return; }
  if (m === 'abroad') { Z.abroad = clamp(Math.round(v), 0, Math.ceil(sessionSums(pl).away)); return; }
  if (f === 'env') { const N = groupSums(pl, m); groupPropose(pl, m, clamp(Math.round(v), 0, Math.ceil(N.ask))); return; }
  { const k = groupOf(f === 'line' ? BUDGET_LINES[m].ministry : f === 'pick' ? 'commerce' : m); if (k) delete Z.ok[k]; }
  if (f === 'line') { const l = sessionBuild(pl).lines[m]; if (l) Z.lines[m] = clamp(Math.round(v), 0, l.ask); return; }
  if (f === 'pick') { if (v) Z.pick[m] = 1; else delete Z.pick[m]; return; }
  if (f === 'capex' && S) for (const l of S.list) delete Z.no[l.key]; // un montant réglé à la main : l'ordre du programme décide
  Z.grant[m] = Z.grant[m] || { opex: 0, capex: 0 }; Z.grant[m][f] = clamp(Math.round(v), 0, Math.round(S ? S[f] : v)); Z.touched[m] = 1;
}
// Un chantier est payé si le montant accordé à son ministère le couvre, dans l'ordre du programme
function sessionPaid(pl, rows) {
  const Z = sessionState(pl), cum = {}, out = new Set();
  for (const r of rows) { const g = (Z.grant[r.ministry] || { capex: 0 }).capex; if (!(Z.no || {})[r.key] && (cum[r.ministry] || 0) + r.cost <= g + 1) { cum[r.ministry] = (cum[r.ministry] || 0) + r.cost; out.add(r.key); } }
  return out;
}
// Prendre un chantier de plus, ou le retirer : le montant de son ministère suit
function sessionPay(key, on) {
  const pl = state.planning; if (!pl) return; const r = programRows(pl).rows.find(x => x.key === key), Z = sessionState(pl); if (!r) return;
  const g = Z.grant[r.ministry] = Z.grant[r.ministry] || { opex: 0, capex: 0 };
  g.capex = Math.max(0, Math.round(g.capex + (on ? r.cost : -r.cost))); Z.touched[r.ministry] = 1; if (on) delete Z.no[key]; else Z.no[key] = 1; { const k = groupOf(r.ministry); if (k) delete Z.ok[k]; }
  if (on) { const o = pl.order, i = o.indexOf(key), rows = programRows(pl).rows, paid = sessionPaid(pl, rows), first = rows.find(x => x.ministry === r.ministry && !paid.has(x.key) && x.key !== key); if (first && i > o.indexOf(first.key) && o.indexOf(first.key) >= 0) { o.splice(i, 1); o.splice(o.indexOf(first.key), 0, key); } }
}

// ---------- Les secrétaires : quatre groupes, quatre propositions ----------
const groupOf = m => Object.keys(SECRETARIES).find(k => SECRETARIES[k].mins.includes(m)) || null;
const groupDesks = k => SECRETARIES[k].mins.filter(m => MINISTRY_OPEX[m] || m === 'research').filter(m => founded(m) && ministerOf(m));
// Le secrétaire garde son ministère : aucun poste de plus. Celui que le Gouverneur a choisi, sinon le plus compétent, puis celui qui a le plus sa confiance
function secretaryOf(k) {
  const L = groupDesks(k); if (L.length < SECRETARY.from) return null;
  const pick = (state.secretaries || {})[k], m = L.includes(pick) ? pick : L.slice().sort((a, b) => (ministerOf(b).competence || 3) - (ministerOf(a).competence || 3) || loyaltyOf(b) - loyaltyOf(a))[0];
  return { m, L: ministerOf(m), chosen: m === pick, ready: ((state.secOffices || {})[k] || {}).T >= 1 };
}
// Le secrétariat : 1 T, 1 Q et 2 N, payés par les Finances. Demandé au budget, embauché en janvier, ou tout de suite par le Gouverneur. Sans son T, il ne propose rien
const secHave = k => (state.secOffices || {})[k] || {};
const secCostNow = () => Object.values(state.secOffices || {}).reduce((t, c) => t + crewCost(c), 0);
function secMissing(k) { if (groupDesks(k).length < SECRETARY.from) return null; const n = {}; for (const q in SECRETARY.crew) { const v = SECRETARY.crew[q] - (secHave(k)[q] || 0); if (v > 0) n[q] = v; } return Object.keys(n).length ? n : null; }
const secAsk = () => { if (autonomyMonths() < CREW.months) return 0; let t = 0; for (const k in SECRETARIES) { const n = secMissing(k); if (n && !crewWhy(n)) t += crewCost(n); } return t; };
function secHire(k, auto) {
  const n = secMissing(k); if (!n) return 'Ce secrétariat a tout son personnel.'; const why = crewWhy(n); if (why) return why;
  const c = (state.secOffices = state.secOffices || {})[k] = { ...secHave(k) }; for (const q in n) c[q] = (c[q] || 0) + n[q]; updateLabor();
  addLog(`Le secrétariat ${SECRETARIES[k].short} ouvre au Cabinet : ${affList(Object.entries(n).map(([q, v]) => `${fmtP(v)} ${q}`))}${auto ? ', prévus au budget' : ''}.`); return null;
}
function setSecretary(k, m) {
  if (!SECRETARIES[k] || !groupDesks(k).includes(m)) return 'Ce ministre n’est pas du groupe.';
  (state.secretaries = state.secretaries || {})[k] = m; const L = ministerOf(m);
  addLog(`${L.name} devient secrétaire ${SECRETARIES[k].short}, et garde le ministère ${duMinistere(m)}.`); journalOfficiel(m, L.name, 'Nomination d’un secrétaire', SECRETARIES[k].name);
  if (state.planning && state.planning.session) { const Z = sessionState(state.planning); groupPropose(state.planning, k, groupSums(state.planning, k).given); delete Z.ok[k]; }
  return null;
}
const groupDistricts = pl => (state.districts || []).filter(d => d.budget && d.budget.year === pl.year);
const groupLines = (S, k) => Object.keys(S.lines).filter(l => groupOf(BUDGET_LINES[l].ministry) === k);
// Ce que les Finances donneraient au groupe
function groupAdvice(pl, k) {
  const S = sessionBuild(pl), A = pl.session.advice; let t = k === 'politics' ? A.districts : 0;
  for (const m in A.grant) if (groupOf(m) === k) t += A.grant[m].opex + A.grant[m].capex;
  for (const l of groupLines(S, k)) t += A.lines[l] || 0; return t;
}
// Demandé, accordé, et ce qui attend, pour un groupe (k null : les Finances et ce qui n'est d'aucun groupe)
function groupSums(pl, k) {
  const S = sessionBuild(pl), Z = sessionState(pl), R = { k, ask: 0, given: 0, opexAsk: 0, opex: 0, rows: [], lines: groupLines(S, k), wait: [], kept: [] };
  for (const m in S.rows) if (groupOf(m) === k) { const r = S.rows[m], g = Z.grant[m] || { opex: 0, capex: 0 }; R.rows.push(r); R.ask += r.opex + r.capex; R.given += g.opex + g.capex; R.opexAsk += r.opex; R.opex += g.opex; }
  const prog = programRows(pl).rows; for (const r of R.rows) for (const l of r.list) { const p = prog.find(x => x.key === l.key); (p && !p.beyond ? R.kept : R.wait).push({ ...l, m: r.m, why: p && p.o ? p.o.why : '' }); }
  for (const l of R.lines) { R.ask += S.lines[l].ask; R.given += l === 'reserve' ? S.lines.reserve.items.filter(x => Z.pick[x.g]).reduce((t, x) => t + x.cost + x.storeCost, 0) : Z.lines[l] || 0; }
  if (k === 'politics') for (const d of groupDistricts(pl)) { R.dAsk = (R.dAsk || 0) + d.budget.ask + (d.budget.opAsk || 0); R.d = (R.d || 0) + clamp(pl.dgrants[d.id] ?? d.budget.ask, 0, d.budget.ask) + clamp((pl.ogrants || {})[d.id] ?? d.budget.opAsk ?? 0, 0, d.budget.opAsk || 0); }
  R.ask += R.dAsk || 0; R.given += R.d || 0; R.wait.sort((a, b) => b.rank - a.rank); R.kept.sort((a, b) => b.rank - a.rank); return R;
}
// Le partage que propose le secrétaire : le fonctionnement, puis le reste par importance, avec une faveur pour son ministère (d'autant plus forte qu'il est peu compétent)
function groupPropose(pl, k, E) {
  const S = sessionBuild(pl), Z = pl.session, s0 = secretaryOf(k), sec = s0 && s0.ready ? s0 : null, rows = Object.values(S.rows).filter(r => groupOf(r.m) === k), fav = sec ? Math.max(0, SECRETARY.bias - SECRETARY.skill * (sec.L.competence || 3)) : 0;
  const need = rows.reduce((t, r) => t + Math.min(r.opex, r.fair ?? Infinity), 0), cut = need > E ? E / need : 1, all = []; let left = E; Z.no = Z.no || {}; Z.env = Z.env || {}; Z.ok = Z.ok || {};
  for (const r of rows) { const o = Math.floor(Math.min(r.opex, r.fair ?? Infinity) * cut); Z.grant[r.m] = { opex: o, capex: 0 }; left -= o; for (const l of r.list) all.push({ ...l, m: r.m, rank: l.rank + (sec && sec.m === r.m ? fav : 0) }); }
  for (const l of groupLines(S, k)) if (l === 'reserve') for (const x of S.lines.reserve.items) { delete Z.pick[x.g]; if (x.had || x.cost > x.storeCost) all.push({ g: x.g, cost: x.cost + x.storeCost, rank: x.had ? 700 : x.g === 'food' ? 60 : x.score / 10 }); } else { Z.lines[l] = 0; all.push({ line: l, cost: Math.min(S.lines[l].ask, S.lines[l].fair), rank: { entOpex: 750, research: 45, entCapex: 25 }[l] }); }
  const D = k === 'politics' ? groupDistricts(pl) : [], dAsk = D.reduce((t, d) => t + d.budget.ask + (d.budget.opAsk || 0), 0); if (dAsk > 0) all.push({ dist: 1, cost: dAsk, rank: 500 });
  for (const l of all.sort((a, b) => b.rank - a.rank)) {
    if (l.dist) { const q = clamp(left / dAsk, 0, propsDist(pl)); left -= q * dAsk; for (const d of D) if (q < 0.999) { pl.dgrants[d.id] = Math.round(d.budget.ask * q); (pl.ogrants = pl.ogrants || {})[d.id] = Math.round((d.budget.opAsk || 0) * q); } else { delete pl.dgrants[d.id]; if (pl.ogrants) delete pl.ogrants[d.id]; } }
    else if (l.g) { if (l.cost <= left + 1) { Z.pick[l.g] = 1; left -= l.cost; } }
    else if (l.line) { const v = Math.floor(clamp(l.cost, 0, Math.max(0, left))); Z.lines[l.line] = v; left -= v; }
    else if (l.cost <= left + 1) { Z.grant[l.m].capex += l.cost; left -= l.cost; delete Z.no[l.key]; } else Z.no[l.key] = 1;
  }
  for (const r of rows) Z.grant[r.m].capex = Math.ceil(Z.grant[r.m].capex);
  Z.env[k] = Math.round(E); delete Z.ok[k];
}
const groupsAsking = pl => Object.keys(SECRETARIES).filter(k => groupSums(pl, k).ask >= 1);
const groupsLeft = pl => { const Z = sessionState(pl); return groupsAsking(pl).filter(k => !Z.ok[k]); };
function groupOk(k) { const pl = state.planning; if (!pl) return; const Z = sessionState(pl); for (const g of k ? [k] : groupsAsking(pl)) Z.ok[g] = state.day + 1; }
// La discussion : le secrétaire présente, un ministre servi défend, un ministre qui attend se plaint
function groupTalk(pl, k) {
  const N = groupSums(pl, k), s0 = secretaryOf(k), sec = s0 && s0.ready ? s0 : null, n = v => fmt(Math.round(v)), out = [], v = (pl.year + k.length) % 2, who = m => { const L = ministerOf(m); return L ? { name: L.name, role: bureauName(m) } : null; };
  const short = N.ask - N.given, F = ministerOf('finance');
  out.push({ ...(sec ? { name: sec.L.name, role: `secrétaire ${SECRETARIES[k].short}` } : { name: F ? F.name : 'Les Finances', role: 'Finances, faute de secrétaire' }), text: short < N.ask * 0.02 ? `Mes ministères demandent ${n(N.ask)}, et tout passe.` : N.given < 1 ? 'Il ne reste rien pour ce groupe cette année. Tout attend.' : v ? `On me demande ${n(N.ask)} et j’en ai ${n(N.given)}. J’ai payé le fonctionnement d’abord, puis ce qui presse.` : `Avec ${n(N.given)} sur ${n(N.ask)} demandés, il fallait choisir. Voici mon partage.` });
  const good = N.kept.find(l => (!sec || l.m !== sec.m) && who(l.m)) || N.kept.find(l => who(l.m)); if (good) out.push({ ...who(good.m), text: `« ${good.name} » a son argent${good.why ? `. ${good.why.charAt(0).toUpperCase() + good.why.slice(1).replace(/\.$/, '')}` : ''}.` });
  const bad = N.wait.find(l => who(l.m) && (!good || l.m !== good.m)) || N.wait.find(l => who(l.m)); if (bad) { const mine = sec && N.kept.find(l => l.m === sec.m && l.rank < bad.rank); out.push({ ...who(bad.m), text: `« ${bad.name} » attend encore un an, pour ${n(bad.cost)}.${mine ? ` Et le secrétaire a gardé le sien, « ${mine.name} », qui pressait moins.` : ''}`, key: bad.key }); }
  else { const cutM = N.rows.find(r => who(r.m) && r.opex > 0 && (sessionState(pl).grant[r.m] || { opex: 0 }).opex < Math.min(r.opex, r.fair ?? r.opex) * 0.95); if (cutM) out.push({ ...who(cutM.m), text: `Il me faut ${n(cutM.opex)} pour tenir mes bureaux. Avec moins, nous travaillerons moins bien.` }); }
  return out;
}

// ---------- Le conseil devant le budget (refait le 28 décembre 2026) ----------
// Le budget arrêté est déposé : chaque siège dit ce qu'il y gagne ou y perd, et dépose au plus un amendement ; le Gouverneur a trois démarches ; puis le conseil vote chapitre par chapitre.
// Un chapitre refusé garde son montant de l'an dernier, le reste s'applique. Avant SESSION.council.vote, ce n'est qu'un avis.
const sessionCouncil = y => y >= SESSION.council.vote ? 'vote' : y >= SESSION.council.avis ? 'avis' : 'info'; // l'année où l'on vote
const BUDGET_CHAPTERS = () => [...Object.keys(SECRETARIES), 'districts', 'debt'];
const chapterName = c => c === 'districts' ? 'Les districts' : c === 'debt' ? 'La dette' : SECRETARIES[c].name;
const chapterOf = m => groupOf(m) || null;
function chapterSum(V, c) {
  if (!V) return 0; if (c === 'districts') return V.districts || 0; if (c === 'debt') return V.borrow || 0;
  return Object.keys(V.by || {}).reduce((t, m) => t + (chapterOf(m) === c ? V.by[m].given || 0 : 0), 0);
}
// Ce qu'un siège obtient pour ses ministères : { a : demandé, g : donné }, ou null s'il ne défend aucun ministère
function seatShare(V, seat) { const M = SESSION.seats[seat].m; if (!M) return null; let a = 0, g = 0; for (const m of M) { const x = V.by[m]; if (x) { a += x.ask; g += x.given; } } return { a, g }; }
// L'avis d'un siège sur un chapitre
function budgetOpinion(P, seat, c) {
  const Q = SESSION.seats[seat], V = P.vote, old = P.vote.was || null, C = V.council, rel = (state.council.rel[seat] ?? 50) - 50, now = chapterSum(V, c), was = chapterSum(old, c), grow = was > 1 ? now / was - 1 : 0; let v = null, why = 'Il suivra les sièges que cela touche.';
  const S = seatShare(V, seat), mine = S && Q.m.some(m => chapterOf(m) === c);
  if (mine) { if (!(S.a > 0)) { v = -2; why = `Rien pour ${Q.what}.`; } else { const r = S.g / S.a; v = (r - 0.6) * 30; why = r > 0.9 ? `Tout ce qui était demandé pour ${Q.what}.` : `${fmtP(r * 100)} % de ce qui était demandé pour ${Q.what}.`; } }
  else if (c === 'districts') { const r = V.dAsk > 0 ? V.districts / V.dAsk : 1; if (seat === 'districts') { v = (r - 0.6) * 30; why = V.dAsk > 0 ? `${fmtP(r * 100)} % des dotations demandées.` : 'Aucun district n’a demandé de dotation.'; } }
  else if (c === 'debt') { const s = V.borrow / Math.max(1, V.envelope); if (seat === 'capital') { v = 8 - s * 40; why = s < 0.1 ? 'L’État vit presque sans emprunter.' : `${fmtP(s * 100)} % du budget vient de l’emprunt.`; } else if (seat === 'commerce') { v = 3 - s * 15; why = s < 0.2 ? 'Il reste de l’épargne à prêter aux marchands.' : 'L’État prend l’épargne dont les marchands ont besoin.'; } else if (seat === 'travail' && V.borrow >= 1) { v = 3; why = 'Cet argent paie des chantiers.'; } }
  else if (seat === 'capital' && was > 1) { v = clamp(2 - grow * 12, -8, 4); why = grow > 0.17 ? `${fmtP(grow * 100)} % de dépenses en plus.` : grow > 0 ? 'La hausse reste raisonnable.' : 'L’État dépense moins ici.'; }
  else if (seat === 'travail' && c === 'productivity') { const w = old && old.works > 0 ? old.works : 1, r = V.works / Math.max(1, w); v = (r - 0.8) * 20; why = r >= 1 ? 'Des chantiers, donc du travail.' : 'Moins de chantiers que cette année.'; }
  const own = v !== null; v = clamp(v ?? 0, -15, 12); if (V.late) v -= 3; v += rel / 5;
  if (C) { v += ((C.heard || {})[seat] || 0) * SESSION.hear; for (const A of C.am || []) if (A.seat === seat && A.st) { if (A.st === 'yes') { v += SESSION.amendYes; if (A.to === c) why = 'Son amendement est passé.'; } else if (A.to === c) { v -= SESSION.amendNo; } } }
  return { seat, c, own, v: Math.round(v * 10) / 10, ok: v >= 0, why };
}
// Un siège que le chapitre ne touche pas suit à moitié ceux qu'il touche
const chapterTally = (P, c) => { const O = councilOpen().map(s => budgetOpinion(P, s, c)), T = O.filter(o => o.own), lead = T.length ? T.reduce((t, o) => t + o.v, 0) / T.length : 1; for (const o of O) if (!o.own) { o.v = Math.round((o.v + lead * SESSION.follow) * 10) / 10; o.ok = o.v >= 0; } const yes = O.filter(o => o.ok).length; return { c, O, yes, no: O.length - yes, ok: !O.length || yes * 2 >= O.length }; };
// L'amendement d'un siège : ce qui manque à ses ministères, pris au chapitre qui bâtit le plus
function budgetAmend(P, seat) {
  const V = P.vote, Q = SESSION.seats[seat], S = seatShare(V, seat); let to = null, need = 0;
  if (S && S.a > 0 && S.g < S.a * 0.9) { to = Q.m.filter(m => V.by[m]).sort((a, b) => (V.by[b].ask - V.by[b].given) - (V.by[a].ask - V.by[a].given))[0]; need = V.by[to].ask - V.by[to].given; }
  const from = Object.keys(V.by).filter(m => m !== to && !(Q.m || []).includes(m) && V.by[m].capex > 1000).sort((a, b) => V.by[b].capex - V.by[a].capex)[0]; if (!to || !from) return null;
  const v = Math.floor(Math.min(need, V.by[from].capex * 0.25, Math.max(500, V.works * SESSION.gesture)) / 100) * 100; if (v < 500) return null;
  return { id: state.nextId++, seat, m: to, to: chapterOf(to), from, v, st: null };
}
// Le dépôt, dès que le budget est arrêté
function budgetDeposit(P) {
  const y = P.year - 1, kind = sessionCouncil(y), O = councilOpen(), V = P.vote; V.was = voteNow() ? JSON.parse(JSON.stringify({ by: voteNow().by, districts: voteNow().districts || 0, borrow: voteNow().borrow || 0, works: voteNow().works || 0, abroad: voteNow().abroad || 0 })) : null;
  V.council = { kind, day: state.day, voteDay: Math.max(sessionDay(y, SESSION.councilDay), state.day + SESSION.exam), steps: SESSION.steps, heard: {}, am: [], done: !O.length || kind === 'info' }; if (V.council.done) return;
  V.council.am = O.map(s => budgetAmend(P, s)).filter(Boolean);
  addLog(`Le budget ${P.year} est déposé au conseil : ${V.council.am.length ? `${fmt(V.council.am.length)} amendement${V.council.am.length > 1 ? 's' : ''}, ` : ''}${kind === 'vote' ? 'vote' : 'avis'} le ${shortDate(V.council.voteDay)}.`);
}
const budgetTable = () => { const P = planOf(gameDate().getUTCFullYear() + 1); return P && P.vote && P.vote.council && P.vote.council.am ? P : null; }; // le budget devant le conseil, ou déjà voté pour l'an prochain
// Répondre à un amendement : accepté, l'argent change de ministère
function budgetAnswer(id, yes) {
  const P = budgetTable(), C = P && P.vote.council, A = C && C.am.find(a => a.id === id); if (!A || A.st || C.done) return 'Cet amendement est clos.';
  if (yes) { const B = P.vote.by, f = B[A.from], t = B[A.m], v = Math.min(A.v, f.capex); if (!(v >= 100)) return 'L’argent n’y est plus.'; f.capex -= v; f.given -= v; const op = Math.min(v, Math.max(0, t.opexAsk - t.opex)); t.opex += op; t.capex += v - op; t.given += v; P.vote.works -= Math.round(op * (1 + SESSION.worksMargin)); A.v = v; changeLoyalty(A.from, -3, 'le conseil lui a repris une part de son budget'); }
  A.st = yes ? 'yes' : 'no'; councilRel(A.seat, yes ? 2 : -2); recordChoice('Conseil', `amendement du siège ${COUNCIL_SEATS[A.seat].of}`, yes ? 'accepté' : 'refusé'); return null;
}
function budgetHear(seat) {
  const P = budgetTable(), C = P && P.vote.council; if (!C || C.done) return 'Le vote est passé.'; if (C.steps <= 0) return 'Vos trois démarches sont faites.'; if (!councilOpen().includes(seat)) return 'Ce siège est vide.'; if (C.heard[seat]) return 'Vous l’avez déjà reçu.';
  C.steps--; C.heard[seat] = 1; councilRel(seat, 1); return null;
}
// Un chapitre refusé garde son montant de l'an dernier : une baisse va à la réserve pour imprévus, une hausse y est prise
function chapterBack(P, c) {
  const V = P.vote, now = chapterSum(V, c), was = chapterSum(V.was, c); if (!V.was) return; const spare = Math.max(0, V.reserve || 0), goal = Math.min(was, now + spare), d = goal - now;
  if (c === 'debt') { const f = now > 0 ? Math.min(1, was / now) : 1, cut = V.borrow * (1 - f); V.borrow = Math.round(V.borrow * f); V.abroad = Math.round((V.abroad || 0) * f); const r = Math.min(spare, cut); V.reserve -= r; if (cut - r > 0) { const L = Object.values(V.by), all = L.reduce((t, x) => t + (x.capex || 0), 0), k = all > 0 ? Math.max(0, 1 - (cut - r) / all) : 0; for (const x of L) { x.given -= x.capex * (1 - k); x.capex *= k; } V.works = Math.round(V.works * k); } return; }
  if (Math.abs(d) < 1) return; V.reserve = (V.reserve || 0) - d;
  if (c === 'districts') { const f = now > 0 ? goal / now : 1; V.districts = Math.round(goal); V.dcap = Math.round((V.dcap || 0) * f); for (const x of state.districts || []) { const b = x.budget; if (b && b.year === P.year && b.voted) { b.granted = Math.round(b.granted * f); b.opGranted = Math.round((b.opGranted || 0) * f); } } return; }
  const f = now > 0 ? goal / now : 0; let w = 0; for (const m in V.by) if (chapterOf(m) === c) { const x = V.by[m]; w += (x.capex || 0) * (f - 1); x.opex = Math.round(x.opex * f); x.capex = Math.round((x.capex || 0) * f); x.given = Math.round(x.given * f); }
  V.works = Math.max(0, Math.round(V.works + w * (1 + SESSION.worksMargin))); for (const k in V.lines || {}) if (k !== 'works' && chapterOf(BUDGET_LINES[k].ministry) === c) V.lines[k].given = Math.round((V.lines[k].given || 0) * f);
}
function budgetVoteDay(P = planOf(gameDate().getUTCFullYear() + 1), force) {
  if (!P || !P.vote) return; const V = P.vote; if (!V.council) budgetDeposit(P); const C = V.council; if (C.done) return; if (!C.am) { C.done = true; return; } // un vote ouvert avant cette règle : il est clos
  if (!force && state.day < C.voteDay) return;
  const T = BUDGET_CHAPTERS().filter(c => chapterSum(V, c) >= 1 || chapterSum(V.was, c) >= 1).map(c => chapterTally(P, c)); C.T = T.map(t => ({ c: t.c, yes: t.yes, no: t.no, ok: t.ok, now: chapterSum(V, t.c), was: chapterSum(V.was, t.c), who: t.O.filter(o => !o.ok).map(o => o.seat) })); C.done = true; C.end = state.day; const bad = C.T.filter(t => !t.ok);
  if (C.kind === 'vote') for (const t of bad) chapterBack(P, t.c); else for (const s of new Set(bad.flatMap(t => t.who))) councilRel(s, -2);
  addLog(`Le conseil ${C.kind === 'vote' ? 'vote le' : 'donne son avis sur le'} budget ${P.year} : ${bad.length ? `${affList(bad.map(t => chapterName(t.c)))} ${C.kind === 'vote' ? `${bad.length > 1 ? 'gardent' : 'garde'} le montant de l’an dernier` : `${bad.length > 1 ? 'sont désapprouvés' : 'est désapprouvé'}`}, le reste passe` : 'tous les chapitres passent'}.`);
}
Object.assign(AFFAIRS, {
  // La note de cadrage : elle ouvre la session, et reste là tant que le budget n'est pas arrêté
  session: {
    subject: 'cabinet', ministry: 'finance', sort: () => 'budget',
    check() { const pl = state.planning; if (!pl || state.day < sessionDay(pl.year - 1, SESSION.framing) && (!propsReady(pl) || propsLeft(pl).length)) return []; /* dès que les quatre groupes sont prévalidés, sinon le 1er octobre */ const X = sessionSums(pl), ask = X.opex + X.capex + X.dAsk + X.lAsk; return [{ key: 'session:' + pl.year, prio: 97, v: Math.round(ask), d: { y: String(pl.year), e: fmt(Math.round(X.envelope)), a: fmt(Math.round(ask)) } }]; },
    title: () => state.planning ? `Budget ${state.planning.year} : la note de cadrage` : 'La note de cadrage',
    open: ['les ministères demandent {a} pour {y}. Nous pouvons compter sur {e}.', 'j’ai additionné les demandes de {y} : {a}. L’enveloppe est de {e}.'],
    cause() { const pl = state.planning, X = pl && sessionSums(pl); return X ? `Recettes propres ${fmt(Math.round(X.own))}, dotation ${fmt(Math.round(X.endowment))}${X.cash >= 1 ? `, en caisse ${fmt(Math.round(X.cash))}` : ''}, emprunt ${fmt(Math.round(X.borrow))}. Il faut en retirer ${fmt(Math.round(X.debt))} d’échéances et ${fmt(Math.round(X.reserve))} de réserve pour les imprévus.` : ''; },
    after: () => { const y = state.planning ? state.planning.year : 0, k = sessionCouncil(y - 1); return [['1er octobre', 'la conférence arrête les chantiers et leur ordre'], ['25 octobre', k === 'vote' ? 'le conseil vote' : k === 'avis' ? 'le conseil donne son avis' : 'le conseil est informé'], ['1er janvier', 'sans budget arrêté, l’ancien s’applique, sans chantier nouveau, et la Commission le note']]; },
    table: () => { const pl = state.planning; if (!pl) return []; const Z = sessionState(pl); return groupsAsking(pl).map(k => { const N = groupSums(pl, k), r = N.ask > 0 ? N.given / N.ask : 1; return [SECRETARIES[k].name, `${fmt(Math.round(N.ask))} demandés : ${r > 0.98 ? '<b class="st-pour">tout passe</b>' : `<b class="${r > 0.5 ? 'st-reserve' : 'st-contre'}">${fmt(Math.round(N.given))} proposés</b>`}${N.wait.length ? `, ${fmt(N.wait.length)} chantier${N.wait.length > 1 ? 's' : ''} en attente` : ''}${Z.ok[k] ? ', validé' : ''}`]; }); },
    afterTitle: 'Le calendrier', options: () => [], empty: 'Aucune demande.', head: 'Ce que les quatre groupes demandent, et ce que leurs secrétaires proposent', keep: true, foot: 'session',
    sum() { const pl = state.planning; if (!pl) return null; const X = sessionSums(pl); return { title: 'L’enveloppe', rows: [['Enveloppe', fmt(Math.round(X.envelope))], ['Demandé', fmt(Math.round(X.opex + X.capex + X.dAsk + X.lAsk))], ['Accordé', fmt(Math.round(X.given))], ['Reste', fmtSigned(Math.round(X.left))]] }; },
  },
  budv: {
    subject: 'council', ministry: 'governor', sort: () => 'budget',
    check() { const P = budgetTable(), C = P && P.vote.council; return C && !C.done ? [{ key: 'budv:' + P.year, prio: 96, v: C.am.filter(a => !a.st).length, d: { y: String(P.year), n: fmt(C.am.filter(a => !a.st).length), j: shortDate(C.voteDay) } }] : []; },
    title: () => 'Le budget est devant le conseil',
    open: ['le conseil examine le budget {y}. Amendements sans réponse : {n}. Il se prononce le {j}.', 'le budget {y} est sur la table du conseil jusqu’au {j}. Amendements sans réponse : {n}.'],
    cause() { const P = budgetTable(); if (!P) return ''; const L = BUDGET_CHAPTERS().map(c => chapterTally(P, c)).filter(t => !t.ok && (chapterSum(P.vote, t.c) >= 1)); return L.length ? `Aujourd’hui, ${affList(L.map(t => lowerFirst(chapterName(t.c))))} ne ${L.length > 1 ? 'passeraient' : 'passerait'} pas.` : 'Aujourd’hui, tous les chapitres passeraient.'; },
    after: () => { const P = budgetTable(); return P && P.vote.council.kind === 'vote' ? [['Un chapitre refusé', 'il garde son montant de l’an dernier ; le reste s’applique']] : [['Un avis contraire', 'le budget s’applique quand même, et ces sièges s’en souviennent']]; },
    options() { const P = budgetTable(); return P ? P.vote.council.am.filter(a => !a.st).slice(0, 4).map(a => ({ id: 'am:' + a.id, label: `${COUNCIL_SEATS[a.seat].name} : ${fmt(a.v)} pour ${theMinistry(a.m)}`, when: 'Tout de suite', on: false, text: `Pris sur les chantiers ${duMinistere(a.from)}.`, run: () => budgetAnswer(a.id, true) })) : []; },
    keep: true, foot: 'budv', empty: 'Aucun amendement à trancher.',
  },
  // L'argent voté ne suffit plus, ou le Gouverneur demande plus : une rallonge, et d'où vient l'argent
  extra: {
    subject: 'treasury', ministry: a => BUDGET_LINES[a.key.split(':')[2]].ministry, sort: () => 'budget',
    check() { const V = voteNow(); if (!V) return []; const M = state.moreAsk;
      return budgetKeys().filter(k => budgetVoted(k) !== null).map(k => { const asked = M && M.k === k, b = budgetBlocked(k); if (!asked && (!b || (V.limits || {})[k] !== undefined)) return null; // une limite baissée exprès n'appelle pas de rallonge
        return { key: `extra:${V.year}:${k}`, prio: asked ? 95 : 84, v: Math.round(asked ? M.amount : budgetNeed(k)), d: { w: fmt(Math.round(budgetVoted(k))), l: BUDGET_LINES[k].name.toLowerCase(), b: b || 'rien n’est encore à l’arrêt' } }; }).filter(x => x && x.v >= 100); },
    title: a => `Une rallonge : ${BUDGET_LINES[a.key.split(':')[2]].name.toLowerCase()}`,
    open: ['le budget « {l} » est de {w} cette année. Aujourd’hui, {b}.', 'on a voté {w} pour « {l} ». Aujourd’hui, {b}.'],
    cause: a => `Il faudrait ${fmt(a.v)} de plus d’ici décembre. Il reste ${fmt(Math.round(Math.max(0, voteNow() ? voteNow().reserve : 0)))} dans la réserve pour imprévus.`,
    after: a => [['Sans rallonge', a.key.split(':')[2] === 'research' ? 'les équipes touchent un demi-salaire pendant deux mois, puis elles partent ; ce qui est trouvé est gardé' : 'tout reprend le 1er janvier, avec le nouveau budget']],
    options(a) { const V = voteNow(), k = a.key.split(':')[2]; if (!V) return []; const spare = Math.round(Math.min(a.v, Math.max(0, V.reserve))), others = budgetKeys().filter(x => x !== k && budgetVoted(x) !== null && budgetLeft(x) >= 100 && !budgetBlocked(x)).sort((x, y) => budgetLeft(y) - budgetLeft(x)).slice(0, 2);
      const lv = affLevy(a.v, 5, 'works', { x: 'k', on: false, label: `Une levée hors programme : ${fmt(Math.round(a.v / 500) * 500)}`, text: 'Elle dépasse le programme d’emprunt : la Commission le notera.' });
      return [spare >= 100 && { id: 'spare', x: 'k', label: `${fmt(spare)} de la réserve pour imprévus`, when: 'Tout de suite', on: true, text: 'Déjà votés, pour ce genre de cas.', run: () => budgetMore(k, spare, 'spare') },
        ...others.map(x => { const v = Math.round(Math.min(a.v, budgetLeft(x) * 0.5)); return v >= 100 && { id: 'from:' + x, x: 'k', label: `${fmt(v)} pris sur : ${BUDGET_LINES[x].name.toLowerCase()}`, when: 'Tout de suite', on: false, text: `Il lui resterait ${fmt(Math.round(budgetLeft(x) - v))} jusqu’en décembre. Celui qui le défend (${BUDGET_LINES[x].who}) le prendra mal.`, run: () => budgetMore(k, v, x) }; }),
        lv && { ...lv, run: () => { const e = launchLevy(Math.round(a.v / 500) * 500, 5, 'works'); if (e) return e; tutorFact('finance', -0.05, 'Une levée hors du budget voté.'); return budgetMore(k, a.v, 'levy'); } }]; },
  },
  // Les Finances tiennent les plafonds : baisser quand la caisse se vide, remonter quand elle va mieux
  brake: {
    subject: 'treasury', ministry: 'finance', sort: () => 'budget',
    check() { const t = loyaltyOf('finance'), m = autonomyMonths(), lim = t >= LOYALTY.high ? BUDGET_RULES.noteMonths * 1.35 : t < LOYALTY.low ? BUDGET_RULES.noteMonths * 0.55 : BUDGET_RULES.noteMonths; if (!voteNow() || !(m < lim)) return [];
      return brakeLines().length || pausable().length ? [{ prio: 88, v: Math.round(m * 10) / 10, d: { m: m < 1 ? 'moins d’un mois' : autonomyText(m) } }] : []; },
    title: () => 'Baisser les plafonds avant qu’il ne soit trop tard',
    open: ['la caisse tient encore {m}. Je préfère freiner maintenant que tout arrêter plus tard.', 'à ce rythme, nous sommes à sec dans {m}. Voici où je propose de freiner.'],
    cause() { const P = budgetProjection(), r = P.rows[0]; return `D’ici décembre, il rentre ${fmt(Math.round(r.own + r.endowment + r.borrow))} et il sort ${fmt(Math.round(r.opex + r.invest + r.debt))}. Un plafond baissé se remonte librement jusqu’au montant voté.`; },
    after: () => [['Sans rien changer', 'le Trésor se vide et les chantiers s’arrêtent tous ensemble']],
    options() { return [...brakeLines().slice(0, 4).map((x, i) => ({ id: 'cap:' + x.k, label: `${BUDGET_LINES[x.k].name} : ${fmt(x.to)} au lieu de ${fmt(Math.round(budgetLimit(x.k)))}`, when: 'Tout de suite', on: i < 2, text: `${fmt(Math.round(budgetLimit(x.k) - x.to))} de moins à dépenser d’ici décembre. Celui qui le défend (${BUDGET_LINES[x.k].who}) le prendra mal.`, run: () => setBudgetLimit(x.k, x.to) })),
      ...pausable().slice(0, 2).map(m => ({ id: 'pause:' + m, label: `Un mois de pause : ministère ${duMinistere(m)}`, when: 'Tout de suite', on: false, text: 'Les ouvriers ne sont plus payés sur ces chantiers ; les matériaux déjà commandés arrivent et se paient.', run: () => pauseMinistry(m) }))]; },
  },
  quits: {
    subject: 'cabinet', ministry: a => a.key.split(':')[1], sort: () => 'budget',
    byes: ['Je reste à mon poste jusqu’à votre réponse.', 'J’aurais préféré vous parler des affaires du pays.'],
    check() { return Object.keys(state.loyalty).filter(id => founded(id) && ministerOf(id) && id !== 'governor' && loyaltyOf(id) < LOYALTY.thinks).map(id => ({ key: 'quits:' + id, prio: 80, v: Math.round(loyaltyOf(id)), d: { m: duMinistere(id), w: trustWhy(id) || 'rien n’avance depuis des mois' } })); },
    title: a => `Le ministre ${duMinistere(a.key.split(':')[1])} pense à partir`,
    open: ['je ne suis pas sûr d’être encore utile ici. La raison : {w}.', 'je vous écris avant de décider. La raison : {w}.'],
    cause: () => 'Un ministre qui n’a plus confiance gonfle ses demandes, prévient tard et ferme les yeux sur ses gens.',
    after: () => [['S’il part', 'un mois sans ministre, puis un nouveau à former']],
    options(a) { const id = a.key.split(':')[1], L = ministerOf(id), last = (state.trustTalk || {})[id] ?? -1e9, wait = state.day - last < LOYALTY.talkDays; return L ? [
      { id: 'talk', x: 'q', label: 'Le recevoir', when: 'Tout de suite', on: true, why: wait ? 'Vous l’avez déjà reçu cette année.' : '', text: 'Une heure d’entretien. Il repart un peu plus confiant ; une fois par an.', run: () => { state.trustTalk = { ...(state.trustTalk || {}), [id]: state.day }; changeLoyalty(id, LOYALTY.talk, 'vous l’avez reçu'); return null; } },
      { id: 'fire', x: 'q', label: 'Le remplacer', when: 'Dans un mois', on: false, text: 'Le poste reste vide un mois. Son successeur ne vous connaît pas encore.', run: () => ministerLeaves(id, 'fired') }] : []; },
  },
  unbrake: {
    subject: 'treasury', ministry: 'finance', sort: () => 'budget',
    check() { const V = voteNow(), n = V ? Object.keys(V.limits || {}).length : 0; return n && autonomyMonths() > BUDGET_RULES.backMonths && gameDate().getUTCMonth() < 11 ? [{ prio: 50, v: n, d: { m: autonomyText(autonomyMonths()) } }] : []; },
    title: () => 'La caisse va mieux : remonter les plafonds',
    open: ['la caisse tient de nouveau {m}. Nous pouvons rendre à chacun ce que le budget lui avait promis.', 'le plus dur est passé : {m} devant nous. Je propose de desserrer.'],
    cause: () => 'Les montants votés n’ont pas changé : seules les limites que vous aviez baissées remontent.',
    after: () => [['Sans rien changer', 'les limites restent basses jusqu’au 31 décembre']],
    options() { const V = voteNow(); return V ? Object.keys(V.limits || {}).map(k => ({ id: 'back:' + k, label: `${BUDGET_LINES[k].name} : revenir à ${fmt(Math.round(budgetVoted(k)))}`, when: 'Tout de suite', on: true, text: `Aujourd’hui : ${fmt(Math.round(V.limits[k]))}.`, run: () => setBudgetLimit(k, budgetVoted(k)) })) : []; },
  },
});
// Ce qu'il faudrait de plus à un budget d'ici décembre
function budgetNeed(k) {
  if (k === 'works') return heldProjects('cap').reduce((t, p) => t + projectLeft(p), 0);
  if (k === 'research') return R_().programs.reduce((t, p) => t + programCost(p.tech, p.teams, p.pace), 0);
  const a = budgetAsks()[k]; return a ? k === 'reserve' ? a.items.filter(x => x.had).reduce((t, x) => t + x.cost, 0) : a.fair : 0;
}
// Où freiner : les budgets qui ont le plus à dépenser encore, et les ministères qui bâtissent le plus
const brakeLines = () => budgetKeys().filter(k => budgetVoted(k) !== null && budgetLeft(k) >= 1000).map(k => ({ k, to: Math.round((budgetLimit(k) - budgetLeft(k) * BUDGET_RULES.cut) / 100) * 100, left: budgetLeft(k) })).sort((a, b) => b.left - a.left);
const pausable = () => { const M = {}; for (const p of state.projects) if (p.status === 'active' && publicWork(p) && !p.agency && !p.hold) M[p.ministry] = (M[p.ministry] || 0) + projectMonthNeed(p); return Object.keys(M).filter(m => !ministryPaused(m)).sort((a, b) => M[b] - M[a]); };
// ---------- Arrêter le budget (validatePlanning), l'appliquer le 1er janvier ----------
function sessionVoteOf(pl) {
  const X = sessionSums(pl), Z = sessionState(pl), by = {};
  for (const m in Z.grant) { const r = X.rows[m] || { opex: 0, capex: 0 }, g = Z.grant[m]; by[m] = { ask: Math.round(r.opex + r.capex), given: g.opex + g.capex, opex: g.opex, opexAsk: Math.round(r.opex), capex: g.capex }; }
  const lines = {}; let stores = 0;
  for (const k of budgetKeys()) if (k !== 'works') { const l = X.lines[k], items = k === 'reserve' && l ? l.items.filter(x => Z.pick[x.g]).map(x => ({ g: x.g, weeks: x.weeks, cost: x.cost, store: x.store })) : null, st = k === 'reserve' && l ? l.items.filter(x => Z.pick[x.g]).reduce((t, x) => t + x.storeCost, 0) : 0; stores += st;
    lines[k] = { ask: l ? Math.round(l.ask) : 0, given: Math.round((Z.lines[k] || 0) - st), ...(items ? { items, drop: l.items.filter(x => x.had && !Z.pick[x.g]).map(x => x.g) } : {}) };
    if (l) { const m = BUDGET_LINES[k].ministry, b = by[m] = by[m] || { ask: 0, given: 0, opex: 0, opexAsk: 0, capex: 0 }; b.ask += Math.round(l.ask); b.given += Math.round(Z.lines[k] || 0); } }
  return { year: pl.year, by, lines, limits: {}, works: Math.round((X.gCapex + ((pl.props || {}).small || 0)) * (1 + SESSION.worksMargin) + stores), borrow: Math.round(X.borrow + X.abroad), abroad: Math.round(X.abroad), debt: { ...(pl.debt || {}) }, reserve: Math.round(X.reserve), envelope: Math.round(X.envelope), progs: Math.round(X.progs || 0), dcap: Math.round(groupDistricts(pl).reduce((t, d) => t + clamp(pl.dgrants[d.id] ?? d.budget.ask, 0, d.budget.ask), 0)), left: Math.round(X.left), districts: Math.round(X.D), dAsk: Math.round(X.dAsk), levied: 0, council: null, late: state.day > sessionDay(pl.year - 1, SESSION.wanted) };
}
// Le 1er janvier : le budget voté, ou l'ancien reconduit sans chantier nouveau
function sessionApply(y) {
  if (state.vote && state.vote.year === y) return;
  const P = planOf(y), old = state.vote;
  if (P && !P.vote) return; // programme arrêté avant la session budgétaire
  if (P && P.vote) budgetVoteDay(P, true); // le conseil s'est prononcé au plus tard aujourd'hui
  if (P && P.vote && !P.refused) {
    state.vote = P.vote; if (P.vote.debt && Object.keys(P.vote.debt).length) { state.debtPlan = null; debtYear(); state.debtPlan = { y, v: { ...P.vote.debt } }; } // ce que chacun peut emprunter, fixé pendant la session
    for (const m of Object.keys(P.vote.by)) { const x = P.vote.by[m], k = x.ask > 0 ? x.given / x.ask : 1; if (k < 1 - SESSION.hurt) changeLoyalty(m, -Math.round((1 - k) * 15), 'le budget lui a refusé une bonne part de ses demandes'); else if (k > 0.98 && x.ask > 0) changeLoyalty(m, LOYALTY.full, 'son budget a été accordé en entier'); }
    reserveFromVote(P.vote);
    if (P.vote.late) tutorFact('finance', -0.05, `Le budget ${y} a été arrêté après le 1er novembre.`);
    return;
  }
  if (!old && !P && !state.planning) return; // les premières années : pas encore de budget
  if (state.planning && state.planning.year === y) { state.planning = null; state.planDoneFor = y; }
  state.vote = old ? { ...old, year: y, limits: {}, renewed: true, borrow: bondsDue(365), levied: 0, reserve: old.envelope * 0.02, council: null } : null;
  if (P) { const ids = new Set(P.order); state.projects = state.projects.filter(p => !(ids.has(p.id) && p.status === 'planned')); P.order = P.order.filter(id => projectById(id)); }
  tutorFact('finance', -0.15, `Aucun budget ${y} n’a été ${P && P.refused ? 'voté' : 'arrêté'} à temps : l’ancien a été reconduit.`);
  addLog(`Aucun budget ${y} : celui de ${y - 1} s’applique de nouveau, sans chantier nouveau. La Commission le note.`);
}
// Le 1er janvier : l'agence suit le vote, produit par produit ; un produit nouveau commande son entrepôt
function reserveFromVote(V) {
  const L = V.lines && V.lines.reserve; if (!L || !L.items || !reserveState().agency) return;
  for (const x of L.items) { reserveGood(x.g).target = x.weeks; if (!reserveStoreOf(x.g) && !state.projects.some(p => p.type === 'reserveStore_' + x.g && p.status !== 'done')) { const b = affBuild('reserveStore_' + x.g, 1); const e = b ? b.run() : 'aucune case'; if (typeof e === 'string') addLog(`Réserve stratégique : pas d’entrepôt possible pour ${GOODS[x.g].name.toLowerCase()} (${e}).`); } }
  for (const g of L.drop || []) reserveGood(g).target = 0;
  if (L.items.length) addLog(`Réserve stratégique : le budget paie ${affList(L.items.map(x => GOODS[x.g].name.toLowerCase()))}.`);
}
// La part du besoin qu'un ministère reçoit : son montant voté face à son besoin du moment (un peu de marge s'il a eu tout ce qu'il demandait)
function votedShare(id) {
  const V = voteNow(), x = V && V.by[id]; if (!x || !(x.opexAsk > 0)) return null;
  const k = x.opex / x.opexAsk; if (id === 'works') return clamp(k, 0, 1);
  const need = opexNeed(id); return need > 0 ? clamp(x.opex / 12 * (k >= 0.999 ? 1 + SESSION.slack : 1) / need, 0, 1) : 1;
}
// Une rallonge de fonctionnement jusqu'au besoin : prise sur la réserve pour imprévus
function setBudgetFull(id) {
  const V = voteNow(), x = V && V.by[id];
  if (!x) { state.budgets[id] = 1; return; }
  const left = (12 - gameDate().getUTCMonth()) / 12, need = Math.max(x.opexAsk, id === 'works' ? 0 : opexNeed(id) * 12), more = Math.max(0, need - x.opex);
  V.reserve -= more * left; x.opex = x.opexAsk = need; x.given += more * left;
  if (V.reserve < 0 && !V.overNoted) { V.overNoted = true; tutorFact('finance', -0.05, 'Des dépenses au-delà du budget voté.'); }
}
// Partie antérieure (SAVE_VERSION 88) : les curseurs disparaissent ; tout est payé en entier jusqu'au premier budget voté
function migrateSession() {
  state.budgets = {}; state.vote = null; if (state.planning) state.planning.show = true;
  addLog('La session budgétaire est refaite : le 1er septembre, les ministères demandent ; le 5, les Finances cadrent ; vous arbitrez, le conseil se prononce, et le budget voté s’applique le 1er janvier. Les curseurs des ministères ont disparu.');
}
