'use strict';
// Rasi – la session budgétaire (22 décembre 2026). Le 1er septembre, chaque ministère demande ; le 5, les Finances cadrent ; on arbitre ; le 1er octobre,
// la conférence arrête les chantiers payés et leur ordre ; le 25, le conseil se prononce ; le 1er janvier, le budget voté s'applique (state.vote).
// Les curseurs des ministères ont disparu : le montant voté les remplace. L'écran est celui des objectifs annuels (sim_plan.js), avec l'arbitrage en première page.
// Valeurs : SESSION (data_institutions_publiques.js).

const voteNow = () => state.vote && state.vote.year === gameDate().getUTCFullYear() ? state.vote : null;
const sessionDay = (y, [m, d]) => dayOfDate(y, m, d);
const sessionMins = () => [...new Set([...Object.keys(MINISTRY_OPEX), ...BUREAUS.map(b => b.id)])].filter(id => id !== 'construction' && BUREAUS.some(b => b.id === id));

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
  const cash = Math.max(0, state.treasury - monthlyExpenses() * BUDGET.resumeMonths), reserve = SESSION.spare * (own + endowment);
  const rows = {}, row = m => rows[m] = rows[m] || { m, opex: 0, capex: 0, list: [] };
  for (const m of Object.keys(MINISTRY_OPEX)) { const v = opexNeed(m) * 12 * (1 + SESSION.growth) - (m === 'works' ? Math.min(worksStaffNeed() * 12, R.total * SESSION.labourShare) : 0); if (v > 0.5) row(m).opex = v; } // le personnel de chantier est déjà dans le coût des chantiers
  R.rows.forEach((r, i) => { const x = row(r.ministry); x.capex += r.cost; x.list.push({ key: r.key, name: r.name, cost: r.cost, rank: sessionRank(r, i) }); });
  const progs = agencyBudgetYear(), base = own + endowment + cash - debt - reserve - progs, opex = Object.values(rows).reduce((t, x) => t + x.opex, 0), room = base - opex;
  // L'emprunt possible : ce que l'épargne peut donner en quatre levées, sans dépasser la dette que la Commission accepte
  const cap = levyCapacity(), target = tutorMoney(pl.year).debt / 100 * gdpYear(), able = Math.max(0, Math.min(roll + cap * SESSION.levyYear, Math.max(roll, roll + target - publicDebt())));
  return { rows, own, endowment, cash, debt, reserve, progs, base, opex, room, able, roll, dAsk, capex: R.total };
}
// L'avis des Finances : le fonctionnement d'abord, les districts, puis les chantiers par importance tant que l'argent suit ; l'emprunt ne sert qu'à bâtir (et à rendre l'ancien)
function sessionAdvise(pl) {
  const S = sessionBuild(pl), all = Object.values(S.rows).flatMap(x => x.list.map(l => ({ ...l, m: x.m }))).sort((a, b) => b.rank - a.rank);
  const short = Math.max(0, -S.room), cut = S.opex > 0 ? clamp(1 - Math.max(0, short - S.able) / S.opex, 0.7, 1) : 1;
  const borrow = Math.min(S.able, Math.max(0, S.dAsk + S.capex - Math.max(0, S.room) + short));
  let left = Math.max(0, S.base - S.opex * cut + borrow); const grants = Math.min(S.dAsk, left); left -= grants;
  const G = {}; for (const m in S.rows) G[m] = { opex: Math.round(S.rows[m].opex * cut), capex: 0 };
  for (const l of all) if (l.cost <= left + 1) { left -= l.cost; G[l.m].capex += l.cost; }
  for (const m in G) { G[m].capex = Math.floor(G[m].capex); G[m].opex = Math.floor(G[m].opex); }
  return { grant: G, borrow: Math.ceil(borrow), districts: Math.floor(grants) };
}
function sessionState(pl) {
  if (!pl.session) { const A = sessionAdvise(pl); pl.session = { advice: A, grant: JSON.parse(JSON.stringify(A.grant)), borrow: A.borrow, touched: {} }; }
  return pl.session;
}
// Les comptes de la page : l'enveloppe, ce qui est accordé, ce qui reste ; un ministère qui n'a pas été touché suit les Finances
function sessionSums(pl) {
  const S = sessionBuild(pl), Z = sessionState(pl);
  for (const m in S.rows) if (!Z.grant[m]) Z.grant[m] = { opex: Math.round(S.rows[m].opex), capex: 0 };
  for (const m in Z.grant) if (!S.rows[m]) delete Z.grant[m];
  const D = (state.districts || []).filter(d => d.budget && d.budget.year === pl.year).reduce((t, d) => t + clamp(pl.dgrants[d.id] ?? d.budget.ask, 0, d.budget.ask) + clamp((pl.ogrants || {})[d.id] ?? d.budget.opAsk ?? 0, 0, d.budget.opAsk || 0), 0);
  const opex = Object.values(Z.grant).reduce((t, g) => t + g.opex, 0), capex = Object.values(Z.grant).reduce((t, g) => t + g.capex, 0), envelope = S.base + Z.borrow;
  return { ...S, D, given: opex + capex + D, gOpex: opex, gCapex: capex, envelope, left: envelope - opex - capex - D, borrow: Z.borrow };
}
// Une année où les Finances elles-mêmes ne bouclent pas : leur avis reste possible, et la caisse manquera
function sessionFloor(pl) { const S = sessionBuild(pl), A = sessionAdvise(pl); return Math.min(0, S.base + A.borrow - A.districts - Object.values(A.grant).reduce((t, g) => t + g.opex + g.capex, 0)); }
function sessionFollow(pl) {
  pl.session = null; const A = sessionState(pl).advice, ask = (state.districts || []).filter(d => d.budget && d.budget.year === pl.year), tot = ask.reduce((t, d) => t + d.budget.ask + (d.budget.opAsk || 0), 0), k = tot > 0 ? Math.min(1, A.districts / tot) : 1;
  pl.dgrants = {}; pl.ogrants = {};
  if (k < 0.999) for (const d of ask) { pl.dgrants[d.id] = Math.round(d.budget.ask * k); pl.ogrants[d.id] = Math.round((d.budget.opAsk || 0) * k); }
}
function sessionSet(m, f, v) {
  const pl = state.planning, Z = pl && sessionState(pl), S = pl && sessionBuild(pl).rows[m]; if (!Z || !isFinite(v)) return;
  if (m === 'borrow') { Z.borrow = clamp(Math.round(v), 0, Math.ceil(sessionBuild(pl).able)); return; }
  Z.grant[m] = Z.grant[m] || { opex: 0, capex: 0 }; Z.grant[m][f] = clamp(Math.round(v), 0, Math.round(S ? S[f] : v)); Z.touched[m] = 1;
}
// Un chantier est payé si le montant accordé à son ministère le couvre, dans l'ordre du programme
function sessionPaid(pl, rows) {
  const Z = sessionState(pl), cum = {}, out = new Set();
  for (const r of rows) { const g = (Z.grant[r.ministry] || { capex: 0 }).capex; if ((cum[r.ministry] || 0) + r.cost <= g + 1) { cum[r.ministry] = (cum[r.ministry] || 0) + r.cost; out.add(r.key); } }
  return out;
}
// Prendre un chantier de plus, ou le retirer : le montant de son ministère suit
function sessionPay(key, on) {
  const pl = state.planning; if (!pl) return; const r = programRows(pl).rows.find(x => x.key === key), Z = sessionState(pl); if (!r) return;
  const g = Z.grant[r.ministry] = Z.grant[r.ministry] || { opex: 0, capex: 0 };
  g.capex = Math.max(0, Math.round(g.capex + (on ? r.cost : -r.cost))); Z.touched[r.ministry] = 1;
  if (on) { const o = pl.order, i = o.indexOf(key), rows = programRows(pl).rows, paid = sessionPaid(pl, rows), first = rows.find(x => x.ministry === r.ministry && !paid.has(x.key) && x.key !== key); if (first && i > o.indexOf(first.key) && o.indexOf(first.key) >= 0) { o.splice(i, 1); o.splice(o.indexOf(first.key), 0, key); } }
}

// ---------- Le conseil devant le budget ----------
const sessionCouncil = y => y >= SESSION.council.vote ? 'vote' : y >= SESSION.council.avis ? 'avis' : 'info'; // l'année où l'on vote
function budgetOpinion(P, seat) {
  const Q = SESSION.seats[seat], B = P.vote, rel = (state.council.rel[seat] ?? 50) - 50; let v = 0, why = '';
  const got = ms => { let a = 0, g = 0; for (const m of ms) { const x = B.by[m]; if (x) { a += x.ask; g += x.given; } } return a > 0 ? g / a : null; };
  if (Q.m) { const r = got(Q.m); if (r === null) { v = -2; why = `Rien pour ${Q.what}.`; } else { v = (r - 0.6) * 30; why = r > 0.9 ? `Tout ce qui était demandé pour ${Q.what}.` : `${fmtP(r * 100)} % de ce qui était demandé pour ${Q.what}.`; } }
  if (seat === 'capital') { const s = B.borrow / Math.max(1, B.envelope); v = 8 - s * 40; why = s < 0.1 ? 'L’État vit presque sans emprunter.' : `${fmtP(s * 100)} % du budget vient de l’emprunt.`; }
  if (seat === 'travail') { const w = state.worksCap && state.worksCap.cap || 1, r = B.works / Math.max(1, w); v = (r - 0.8) * 20; why = r >= 1 ? 'Des chantiers, donc du travail.' : 'Moins de chantiers que cette année.'; }
  if (seat === 'districts') { const r = B.dAsk > 0 ? B.districts / B.dAsk : 1; v = (r - 0.6) * 30; why = B.dAsk > 0 ? `${fmtP(r * 100)} % des dotations demandées.` : 'Aucun district n’a demandé de dotation.'; }
  if (B.late) v -= 3;
  v = v + rel / 5 + (B.gesture && B.gesture.includes(seat) ? 8 : 0);
  return { seat, v: Math.round(v * 10) / 10, ok: v >= 0, why };
}
const budgetTally = P => { const O = councilOpen().map(s => budgetOpinion(P, s)); return { O, yes: O.filter(o => o.ok).length, no: O.filter(o => !o.ok).length, ok: !O.length || O.filter(o => o.ok).length * 2 >= O.length }; };
function budgetVoteDay(P = planOf(gameDate().getUTCFullYear() + 1), force) {
  if (!P || !P.vote || P.vote.council) return; const y = P.year - 1; if (!force && state.day < Math.max(sessionDay(y, SESSION.councilDay), (P.validatedDay || 0) + 5)) return;
  const kind = sessionCouncil(y), T = budgetTally(P); P.vote.council = { kind, yes: T.yes, no: T.no, ok: T.ok, day: state.day, round: 1, O: T.O };
  if (!T.O.length || kind === 'info') { P.vote.council.done = true; return; }
  addLog(`Le conseil local ${kind === 'vote' ? 'vote le' : 'donne son avis sur le'} budget ${P.year} : ${fmt(T.yes)} pour, ${fmt(T.no)} contre.`);
  if (T.ok) P.vote.council.done = true;
}
Object.assign(AFFAIRS, {
  // La note de cadrage : elle ouvre la session, et reste là tant que le budget n'est pas arrêté
  session: {
    subject: 'cabinet', ministry: 'finance', sort: () => 'budget',
    check() { const pl = state.planning; if (!pl || state.day < sessionDay(pl.year - 1, SESSION.framing)) return []; const X = sessionSums(pl), ask = X.opex + X.capex + X.dAsk; return [{ key: 'session:' + pl.year, prio: 97, v: Math.round(ask), d: { y: String(pl.year), e: fmt(Math.round(X.envelope)), a: fmt(Math.round(ask)) } }]; },
    title: () => state.planning ? `Budget ${state.planning.year} : la note de cadrage` : 'La note de cadrage',
    open: ['les ministères demandent {a} pour {y}. Nous pouvons compter sur {e}.', 'j’ai additionné les demandes de {y} : {a}. L’enveloppe est de {e}.'],
    cause() { const pl = state.planning, X = pl && sessionSums(pl); return X ? `Recettes propres ${fmt(Math.round(X.own))}, dotation ${fmt(Math.round(X.endowment))}${X.cash >= 1 ? `, en caisse ${fmt(Math.round(X.cash))}` : ''}, emprunt ${fmt(Math.round(X.borrow))}. Il faut en retirer ${fmt(Math.round(X.debt))} d’échéances et ${fmt(Math.round(X.reserve))} de réserve pour les imprévus.` : ''; },
    after: () => { const y = state.planning ? state.planning.year : 0, k = sessionCouncil(y - 1); return [['1er octobre', 'la conférence arrête les chantiers et leur ordre'], ['25 octobre', k === 'vote' ? 'le conseil vote' : k === 'avis' ? 'le conseil donne son avis' : 'le conseil est informé'], ['1er janvier', 'sans budget arrêté, l’ancien s’applique, sans chantier nouveau, et la Commission le note']]; },
    table: () => { const pl = state.planning; if (!pl) return []; const X = sessionSums(pl), Z = sessionState(pl); return Object.values(X.rows).sort((a, b) => b.opex + b.capex - a.opex - a.capex).slice(0, 9).map(r => { const g = Z.advice.grant[r.m] || { opex: 0, capex: 0 }, a = r.opex + r.capex, k = a > 0 ? (g.opex + g.capex) / a : 1; return [bureauName(r.m), `${fmt(Math.round(a))} demandés : ${k > 0.98 ? '<b class="st-pour">favorable</b>' : k > 0.5 ? `<b class="st-reserve">à réduire</b> à ${fmt(Math.round(g.opex + g.capex))}` : `<b class="st-contre">à reporter</b>, ${fmt(Math.round(g.opex + g.capex))} cette année`}`]; }); },
    afterTitle: 'Le calendrier', options: () => [], empty: 'Aucune demande.', head: 'L’avis des Finances, ministère par ministère', keep: true, foot: 'session',
    sum() { const pl = state.planning; if (!pl) return null; const X = sessionSums(pl); return { title: 'L’enveloppe', rows: [['Enveloppe', fmt(Math.round(X.envelope))], ['Demandé', fmt(Math.round(X.opex + X.capex + X.dAsk))], ['Accordé', fmt(Math.round(X.given))], ['Reste', fmtSigned(Math.round(X.left))]] }; },
  },
  budv: {
    subject: 'council', ministry: 'governor', sort: () => 'budget',
    check() { const P = planOf(gameDate().getUTCFullYear() + 1), C = P && P.vote && P.vote.council; return C && !C.done ? [{ key: `budv:${P.year}:${C.round}`, prio: 96, v: C.no, d: { y: String(P.year), p: fmt(C.yes), c: fmt(C.no) } }] : []; },
    title: () => { const P = planOf(gameDate().getUTCFullYear() + 1), k = P && P.vote.council ? P.vote.council.kind : 'avis'; return k === 'vote' ? 'Le conseil a refusé le budget' : 'Le conseil est contre le budget'; },
    open: ['le budget {y} a reçu {p} voix pour et {c} contre.', 'le conseil s’est prononcé sur {y} : {p} pour, {c} contre.'],
    cause() { const P = planOf(gameDate().getUTCFullYear() + 1); return P ? P.vote.council.O.filter(o => !o.ok).slice(0, 4).map(o => `${COUNCIL_SEATS[o.seat].name} : ${o.why.charAt(0).toLowerCase() + o.why.slice(1).replace(/\.$/, '')}`).join(' ; ') + '.' : ''; },
    after: () => { const P = planOf(gameDate().getUTCFullYear() + 1); return P && P.vote.council.kind === 'vote' ? [['Un second refus', 'l’ancien budget s’applique au 1er janvier, sans chantier nouveau']] : [['Passer outre', 'les sièges contre s’en souviendront']]; },
    options() {
      const P = planOf(gameDate().getUTCFullYear() + 1); if (!P) return []; const C = P.vote.council, bad = C.O.filter(o => !o.ok && SESSION.seats[o.seat].m).sort((a, b) => b.v - a.v), need = Math.floor(councilOpen().length / 2) + 1 - C.yes, pick = bad.slice(0, Math.max(1, need)), v = Math.round(P.vote.works * SESSION.gesture);
      const done = g => { if (g) { P.vote.gesture = pick.map(o => o.seat); budgetGesture(P, pick.map(o => o.seat), v); } const T = budgetTally(P); Object.assign(C, { yes: T.yes, no: T.no, ok: T.ok, O: T.O, round: C.round + 1 }); if (C.kind === 'avis') { C.done = true; if (!g) for (const o of T.O) if (!o.ok) councilRel(o.seat, -4); } else if (T.ok || C.round > 2) { C.done = true; if (!T.ok) P.refused = true; } addLog(`Budget ${P.year} : ${C.kind === 'avis' ? g ? 'corrigé après l’avis du conseil' : 'maintenu malgré l’avis du conseil' : T.ok ? `voté, ${fmt(T.yes)} pour et ${fmt(T.no)} contre` : P.refused ? 'refusé une seconde fois : l’ancien budget s’appliquera' : 'encore refusé'}.`); return null; };
      return [pick.length > 0 && { id: 'give', x: 'k', label: `Un geste pour ${affList(pick.map(o => COUNCIL_SEATS[o.seat].name))}`, when: 'Le texte revient dans la semaine', on: true, text: `${fmt(v)} pris sur les autres chantiers et donnés à ce qu’ils défendent.`, run: () => done(true) },
        { id: 'keep', x: 'k', label: C.kind === 'vote' ? 'Représenter le même texte' : 'Passer outre', when: 'Tout de suite', on: !pick.length, text: C.kind === 'vote' ? 'Un second refus, et l’ancien budget s’applique.' : 'Le budget reste tel quel. La relation baisse avec ceux qui étaient contre.', run: () => done(false) }];
    },
  },
  // L'argent voté ne suffit plus : une rallonge, prise sur la réserve pour imprévus ou sur l'emprunt
  extra: {
    subject: 'works', ministry: 'works', sort: () => 'budget',
    check() { const V = voteNow(), n = heldProjects('cap').length; return V && n ? [{ key: 'extra:' + V.year, prio: 84, v: n, d: { n: fmt(n), w: fmt(Math.round(V.works)) } }] : []; },
    title: () => 'Les chantiers ont dépensé ce qui était voté',
    open: ['les {w} votés pour les chantiers sont dépensés. {n} chantier(s) sont arrêtés.', 'nous avons atteint le montant voté : {w}. {n} chantier(s) sont à l’arrêt.'],
    cause() { const V = voteNow(); return V ? `Il reste ${fmt(Math.round(Math.max(0, V.reserve)))} dans la réserve pour imprévus.` : ''; },
    after: () => [['Sans rallonge', 'ils reprendront le 1er janvier, avec le nouveau budget']],
    options() { const V = voteNow(), need = heldProjects('cap').reduce((t, p) => t + projectLeft(p), 0), a = Math.round(Math.min(need, Math.max(0, V ? V.reserve : 0))); if (!V) return [];
      return [a >= 100 && { id: 'spare', x: 'k', label: `Une rallonge de ${fmt(a)}`, when: 'Tout de suite', on: true, text: 'Prise sur la réserve pour imprévus, déjà votée.', run: () => { V.reserve -= a; V.works += a; return null; } }, affLevy(need, 5, 'works', { x: 'k', on: a < 100, label: `Une levée hors programme : ${fmt(Math.round(need / 500) * 500)}`, text: 'Elle dépasse le programme d’emprunt : la Commission le notera.' })].filter(Boolean).map(o => o.id.startsWith('levy') ? { ...o, run: () => { const e = launchLevy(Math.round(need / 500) * 500, 5, 'works'); if (!e) { V.works += need; tutorFact('finance', -0.05, 'Une levée hors du budget voté.'); } return e; } } : o); },
  },
});
// Un geste vers des sièges : de l'argent des autres chantiers passe à leurs ministères
function budgetGesture(P, seats, v) {
  const to = [...new Set(seats.flatMap(s => SESSION.seats[s].m || []))].filter(m => P.vote.by[m]), from = Object.keys(P.vote.by).filter(m => !to.includes(m) && P.vote.by[m].capex > 0), pot = from.reduce((t, m) => t + P.vote.by[m].capex, 0); if (!to.length || !(pot > 0)) return;
  const q = Math.min(v, pot * 0.5); for (const m of from) { const d = q * P.vote.by[m].capex / pot; P.vote.by[m].capex -= d; P.vote.by[m].given -= d; }
  for (const m of to) { P.vote.by[m].opex += q / to.length; P.vote.by[m].given += q / to.length; }
}

// ---------- Arrêter le budget (validatePlanning), l'appliquer le 1er janvier ----------
function sessionVoteOf(pl) {
  const X = sessionSums(pl), Z = sessionState(pl), by = {};
  for (const m in Z.grant) { const r = X.rows[m] || { opex: 0, capex: 0 }, g = Z.grant[m]; by[m] = { ask: Math.round(r.opex + r.capex), given: g.opex + g.capex, opex: g.opex, opexAsk: Math.round(r.opex), capex: g.capex }; }
  return { year: pl.year, by, works: Math.round(X.gCapex * (1 + SESSION.worksMargin)), borrow: Math.round(X.borrow), reserve: Math.round(X.reserve), envelope: Math.round(X.envelope), left: Math.round(X.left), districts: Math.round(X.D), dAsk: Math.round(X.dAsk), levied: 0, council: null, late: state.day > sessionDay(pl.year - 1, SESSION.wanted) };
}
// Le 1er janvier : le budget voté, ou l'ancien reconduit sans chantier nouveau
function sessionApply(y) {
  if (state.vote && state.vote.year === y) return;
  const P = planOf(y), old = state.vote;
  if (P && !P.vote) return; // programme arrêté avant la session budgétaire
  if (P && P.vote) { budgetVoteDay(P, true); const C = P.vote.council; if (C && C.kind === 'vote' && !C.done) { P.refused = true; C.done = true; } } // refusé et resté sans réponse : pas de budget
  if (P && P.vote && !P.refused) {
    state.vote = P.vote;
    for (const m of Object.keys(P.vote.by)) { const x = P.vote.by[m], k = x.opexAsk > 0 ? x.opex / x.opexAsk : 1; if (k < 1 - SESSION.hurt) changeLoyalty(m, -Math.round((1 - k) * 20)); }
    if (P.vote.late) tutorFact('finance', -0.05, `Le budget ${y} a été arrêté après le 1er novembre.`);
    return;
  }
  if (!old && !P && !state.planning) return; // les premières années : pas encore de budget
  if (state.planning && state.planning.year === y) { state.planning = null; state.planDoneFor = y; }
  state.vote = old ? { ...old, year: y, renewed: true, borrow: bondsDue(365), levied: 0, reserve: old.envelope * 0.02, council: null } : null;
  if (P) { const ids = new Set(P.order); state.projects = state.projects.filter(p => !(ids.has(p.id) && p.status === 'planned')); P.order = P.order.filter(id => projectById(id)); }
  tutorFact('finance', -0.15, `Aucun budget ${y} n’a été ${P && P.refused ? 'voté' : 'arrêté'} à temps : l’ancien a été reconduit.`);
  addLog(`Aucun budget ${y} : celui de ${y - 1} s’applique de nouveau, sans chantier nouveau. La Commission le note.`);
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
