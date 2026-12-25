'use strict';
// Rasi – les cinq comptes du Trésor et la réserve d'un mois (25 décembre 2026, décision de l'auteur) : courant, régalien, services, investissement, imprévu.
// La caisse de l'État reste une seule somme (state.treasury) : les comptes en sont le partage, et leur total plus la réserve la vaut toujours. Aucun argent ne naît ici.

const TRES = {
  names: { courant: 'Courant', regalien: 'Régalien', services: 'Services', invest: 'Investissement', imprevu: 'Imprévu' },
  pays: { courant: 'Ministères, routes, missions, intérêts de la dette', regalien: 'Armée, gendarmerie, police, justice', services: 'École, santé, état civil, vie courante des districts', invest: 'Chantiers, équipement des districts, entreprises', imprevu: 'Famine, réfugiés, pertes d’une entreprise' },
  run: ['courant', 'regalien', 'services'],
  of: { defense: 'regalien', justice: 'regalien', school: 'services', health: 'services', interior: 'services' }, // les autres ministères : courant
  office: { police: 'regalien', camp: 'imprevu', strangers: 'imprevu', wicket: 'imprevu' },                      // à l'Intérieur, la police et les réfugiés ont leur compte
  months: 24,          // la réserve : la moyenne des 24 derniers mois des trois comptes courants
  float: 0.5,          // ce que garde un compte courant d'une semaine à l'autre, en mois de besoin
  spare: 0.1,          // part du surplus qui va à l'imprévu…
  spareMonths: 2,      // … jusqu'à deux mois de dépenses courantes
  startSpare: 0.1,     // et sa part de la caisse au premier jour
  keep: 30,
};
const tresKeys = () => Object.keys(TRES.names);
const tresSum = T => tresKeys().reduce((t, k) => t + T.B[k], 0) + T.reserve;

// ---------- Ce qu'un mois demande à chaque compte ----------
// Le fonctionnement d'un ministère, réparti entre les comptes : tout au sien, sauf les bureaux de l'Intérieur qui ont le leur
function tresSplit(id, v, add) {
  if (!(v > 0)) return;
  if (id === 'interior') {
    const L = state.offices.filter(o => !o.district && TRES.office[o.type]), all = opexNeed('interior') || 1; let left = v;
    for (const o of L) { const x = Math.min(left, v * officeOpex(o) * fxM('officeOpex') * civilPay() / all); add(TRES.office[o.type], x); left -= x; }
    add('services', left); return;
  }
  add(TRES.of[id] || 'courant', v);
}
function tresNeed() {
  const N = Object.fromEntries(tresKeys().map(k => [k, 0]));
  for (const id in MINISTRY_OPEX) tresSplit(id, opexRunning(id), (k, x) => { N[k] += x; });
  N.courant += debtInterestWeek() * WEEKS_PER_MONTH + loanDueMonth() + (state.lastPenalties || 0);
  const H = tresHist().slice(0, 12); if (H.length) N.services += H.reduce((t, m) => t + ((m.d.services || {})['Districts, courant'] || 0), 0) / H.length; // la moyenne de l'année : elles tombent par paquets
  return N;
}
const tresHist = () => (state.tres && state.tres.m || []).slice(1).filter(m => !m.part); // les mois finis et entiers
const tresRun = m => TRES.run.reduce((t, k) => t + (m.out[k] || 0), 0);
// La réserve : un mois de dépenses courantes, en moyenne sur 24 mois ; les chantiers n'y comptent pas. Avant 24 mois, les mois qu'on a (et ceux du registre d'avant)
function tresTarget() {
  const own = tresHist().slice(0, TRES.months).map(tresRun), old = ((state.ledger || {}).months || []).slice(1).filter(r => !(state.tres.m || []).some(m => m.k === r.k && !m.part)).map(r => ['opex', 'interest', 'penalties', 'loanPaid', 'foreign'].reduce((t, k) => t + (r.out[k] || 0), 0));
  const L = [...own, ...old].slice(0, TRES.months);
  if (L.length) return L.reduce((t, v) => t + v, 0) / L.length;
  const N = tresNeed(); return TRES.run.reduce((t, k) => t + N[k], 0);
}

// ---------- L'état ----------
function tresState() {
  if (state.tres) return state.tres;
  const T = state.tres = { B: Object.fromEntries(tresKeys().map(k => [k, 0])), reserve: 0, share: null, m: [], log: [], since: state.day }, cash = Math.max(0, state.treasury), N = tresNeed();
  T.reserve = Math.min(cash * 0.5, tresTarget());
  T.B.imprevu = Math.min((cash - T.reserve) * TRES.startSpare, Math.max(cash * 0.05, TRES.run.reduce((t, k) => t + N[k], 0) * TRES.spareMonths));
  for (const k of TRES.run) T.B[k] = Math.min(N[k] * TRES.float, (cash - T.reserve) * 0.1);
  T.B.invest = state.treasury - tresSum(T);
  return T;
}
// Ce qui est entré ou sorti de la caisse sans passer par une semaine de comptes (une levée, un prêt, une vente de parts) va à l'investissement
function tresSync() { const T = tresState(); T.B.invest += state.treasury - tresSum(T); return T; }
const tresCash = k => { const T = tresSync(); return k === 'reserve' ? T.reserve : T.B[k]; };
const tresRow = () => { const T = tresState(), d = dateOf(Math.max(0, state.day - 1)), k = d.getUTCFullYear() * 100 + d.getUTCMonth(); if (!T.m[0] || T.m[0].k !== k) { T.m.unshift({ k, in: {}, out: {}, d: {}, part: !T.m.length && T.since > 7 }); T.m.length = Math.min(T.m.length, TRES.keep); } return T.m[0]; };
// Une dépense en capital qui revient à un autre compte (un sauvetage, des réfugiés) : dite au moment où elle se décide, prise à la fermeture de la semaine
function tresTag(v, to, label, from) { if (v > 0) (state.wk.tags = state.wk.tags || []).push({ v, to, label, from }); }
// Ce que l'imprévu peut payer d'abord ; le reste vient de l'investissement
function tresRescue(v, label) { const x = Math.min(v, Math.max(0, tresCash('imprevu') - (state.wk.tags || []).filter(t => t.to === 'imprevu').reduce((s, t) => s + t.v, 0))); tresTag(x, 'imprevu', label); return x; }
const tresRescueRoom = () => Math.max(0, spendableCapital() - (state.pendingCapital || 0)) + Math.max(0, tresCash('imprevu'));
function tresNote(text) { const T = tresState(); T.log.unshift({ day: state.day, text }); T.log.length = Math.min(T.log.length, 12); }
// Un virement du joueur, d'un compte à l'autre
function tresMove(from, to, v) {
  const T = tresSync(); v = Math.floor(v);
  if (!(v >= 1)) return 'Une somme, d’abord.'; if (from === to) return 'Choisissez deux comptes différents.'; if (!(from in T.B)) return 'La réserve d’un mois ne se vire pas : elle sert quand un compte courant est à sec.';
  { const held = from === 'invest' ? state.heldWorks || 0 : 0; if (v > T.B[from] - held) return `Le compte ${TRES.names[from]} n’a que ${fmt(Math.max(0, Math.floor(T.B[from] - held)))}${held >= 1 ? ` de libre : ${fmt(Math.round(held))} sont bloqués pour les marchés de travaux` : ''}.`; }
  T.B[from] -= v; if (to === 'reserve') T.reserve += v; else T.B[to] += v;
  tresNote(`${fmt(v)} virés : ${TRES.names[from]} vers ${to === 'reserve' ? 'la réserve' : TRES.names[to]}.`); recordChoice('Finances', `virement de ${TRES.names[from]} à ${to === 'reserve' ? 'la réserve' : TRES.names[to]}`, fmt(v)); return null;
}

// ---------- La semaine : chaque dépense à son compte, puis le partage des recettes ----------
function tresWeek(a) {
  const T = tresState(), M = tresRow(), inn = (k, v) => { if (!v) return; T.B[k] += v; M.in[k] = (M.in[k] || 0) + v; };
  const out = (k, v, label) => { if (!v) return; T.B[k] -= v; M.out[k] = (M.out[k] || 0) + v; const D = M.d[k] = M.d[k] || {}; D[label] = (D[label] || 0) + v; };
  // 1. Les dépenses
  const opex = a.opex - (a.adminBudget || 0) + (a.adminBuys || 0), W = {}; let all = 0;
  for (const id in MINISTRY_OPEX) { const v = opexRunning(id); if (v > 0) { W[id] = v; all += v; } }
  if (all > 0) for (const id in W) tresSplit(id, opex * W[id] / all, (k, x) => out(k, x, k === 'imprevu' ? 'Camps, étrangers' : k === 'regalien' && id === 'interior' ? 'Police' : bureauName(id))); else out('courant', opex, 'Ministères');
  out('courant', a.interest, 'Intérêts de la dette'); out('courant', a.penalties, 'Pénalités'); out('courant', a.loanPaid, 'Prêts des pays'); out('courant', a.foreign, 'Missions à l’étranger');
  const short = (a.repaidShort || 0); out('courant', short, 'Bons à un an rendus'); out('invest', a.repay - short, 'Emprunts rendus');
  out('services', a.grantsRun, 'Districts, courant'); out('invest', a.districtGrants - a.grantsRun, 'Districts, équipement'); out('imprevu', a.subsidies, 'Subventions');
  out('invest', a.works, 'Ouvriers'); out('invest', a.stateBuys + a.imports, 'Matériaux et vivres'); out('invest', a.other, 'Études et recherche'); out('invest', (a.capital || 0) + (a.advances || 0), 'Marchés et capital');
  for (const t of state.wk.tags || []) { T.B.invest += t.v; M.out.invest = (M.out.invest || 0) - t.v; const D = M.d.invest = M.d.invest || {}; const from = t.from || 'Marchés et capital'; D[from] = (D[from] || 0) - t.v; out(t.to, t.v, t.label); }
  // Les paies que la caisse n'a pas pu verser reviennent au compte courant, et en repartent quand elles sont réglées
  T.B.courant += (a.arrearsNew || 0) - (a.arrearsPaid || 0) + (a.credit || 0);
  // 2. Les recettes : les ventes de l'État à l'investissement ; le reste se partage
  inn('invest', (a.exports || 0) + (a.reserveSales || 0) + (a.advanceRepaid || 0));
  const aid = refugeeAidMonth() / WEEKS_PER_MONTH; inn('imprevu', aid); // l'aide de la Commission aux réfugiés
  tresShare(T, a.own + a.endowment - aid, inn);
  // 3. Un compte courant à découvert : la réserve d'abord, puis les autres comptes
  for (const k of [...TRES.run, 'imprevu']) {
    if (T.B[k] >= 0) continue;
    for (const s of k === 'imprevu' ? ['invest', 'courant', 'reserve'] : ['reserve', ...TRES.run.filter(x => x !== k), 'invest', 'imprevu']) { const have = Math.max(0, s === 'reserve' ? T.reserve : T.B[s]), v = Math.min(-T.B[k], have); if (!(v > 0)) continue; if (s === 'reserve') T.reserve -= v; else T.B[s] -= v; T.B[k] += v; if (T.B[k] >= -1e-9) break; }
  }
  T.gap = state.treasury - tresSum(T); // ce qu'aucune ligne n'explique : zéro, à l'arrondi près
  tresSync();
}
// Le partage d'une semaine de recettes. Sans réglage : ce que les trois comptes courants demandent, puis la réserve, l'imprévu et l'investissement. Avec réglage : les parts du joueur
function tresShare(T, v, inn) {
  if (!(v > 0)) { inn('courant', v); return; }
  if (T.share) { const all = tresKeys().reduce((t, k) => t + (T.share[k] || 0), 0) || 1; for (const k of tresKeys()) inn(k, v * (T.share[k] || 0) / all); return; }
  const N = tresNeed(), ask = Object.fromEntries(TRES.run.map(k => [k, Math.max(0, N[k] * TRES.float - T.B[k])])), sum = TRES.run.reduce((t, k) => t + ask[k], 0), f = sum > v ? v / sum : 1;
  for (const k of TRES.run) inn(k, ask[k] * f);
  let left = v - sum * f; if (!(left > 1e-9)) return;
  const hole = Math.min(left, Math.max(0, tresTarget() - T.reserve)); T.reserve += hole; left -= hole;
  const cap = TRES.run.reduce((t, k) => t + N[k], 0) * TRES.spareMonths, sp = Math.min(left * TRES.spare, Math.max(0, cap - T.B.imprevu)); inn('imprevu', sp); inn('invest', left - sp);
}
// Le dernier jour du mois : les comptes courants rendent leur surplus, la réserve se refait, le reste part à l'investissement
function tresDay() {
  if (dateOf(state.day + 1).getUTCDate() !== 1) return;
  const T = tresSync(), N = tresNeed(), goal = tresTarget(), take = (k, v) => { v = Math.min(Math.max(0, v), Math.max(0, goal - T.reserve)); if (v > 0) { T.B[k] -= v; T.reserve += v; } return Math.max(0, v); };
  let used = 0;
  for (const k of TRES.run) { const over = T.B[k] - N[k] * TRES.float; if (over > 0) { used += take(k, over); if (!T.share) { const x = Math.max(0, T.B[k] - N[k] * TRES.float); T.B[k] -= x; T.B.invest += x; } } }
  if (T.reserve > goal) { T.B.invest += T.reserve - goal; T.reserve = goal; } // le mois moyen a baissé : le trop-plein redevient de l'investissement
  const inv = take('invest', T.B.invest - (state.heldWorks || 0)); // l'argent bloqué pour les marchés n'est pas à prendre used += inv;
  T.short = Math.max(0, goal - T.reserve); T.goal = goal;
  if (used >= 1) tresNote(`Réserve refaite : ${fmt(used)} mis de côté${inv >= 1 ? `, dont ${fmt(inv)} pris à l’investissement` : ''}.`);
  if (T.short >= 1) tresNote(`Il manque ${fmt(T.short)} à la réserve d’un mois.`);
}
// Ce que l'investissement a promis : ce qui reste à payer des chantiers ouverts, et ce qui n'a pas encore quitté la caisse
const tresPromised = () => state.projects.filter(p => statePaid(p) && p.status === 'active' && p.type !== 'segment').reduce((t, p) => t + Math.max(0, p.btpPrice ? p.btpPrice - (p.btpPaid || 0) : projectLeft(p)), 0) + (state.pendingCapital || 0) + (state.pendingOther || 0) + (state.pendingImports || 0);
// De quoi ouvrir un chantier de plus : le compte, moins un mois de travail des chantiers déjà ouverts
const tresOpenRoom = () => spendableCapital() - (state.pendingCapital || 0) - state.projects.filter(p => statePaid(p) && p.status === 'active' && p.type !== 'segment' && !p.hold && !p.btp).reduce((t, p) => t + projectMonthNeed(p), 0);
// Partie antérieure (SAVE_VERSION 109)
function migrateTresor() { delete state.tres; const T = tresState(); addLog(`Le Trésor a désormais cinq comptes : courant, régalien, services, investissement, imprévu. Un mois de dépenses courantes (${fmt(T.reserve)}) reste toujours de côté, et se refait le dernier jour du mois.`); }

Object.assign(AFFAIRS, {
  reserve: {
    subject: 'treasury', ministry: 'finance', sort: () => 'budget',
    check() { const T = state.tres; return T && T.short > Math.max(200, (T.goal || 0) * 0.15) ? [{ prio: 82, v: Math.round(T.short), d: { a: fmt(Math.round(T.short)), g: fmt(Math.round(T.goal || 0)) } }] : []; },
    title: () => 'La réserve du mois n’est pas pleine',
    open: ['le mois se ferme et il manque {a} à notre réserve. Elle devrait tenir {g}, un mois de dépenses courantes.', 'je n’ai pas pu refaire la réserve : il y manque {a} sur {g}.'],
    cause() { const T = tresSync(); return `La réserve paie les salaires quand une recette tarde. Nous avons pris tout ce que l’investissement pouvait donner ; il lui reste ${fmt(Math.round(Math.max(0, T.B.invest)))}.`; },
    after: () => [['Le mois prochain', 'les premières recettes en trop iront d’abord à la réserve'], ['Si elle se vide', 'des bons à un an, puis des paies en retard']],
    options(a) {
      const T = tresSync(), v = Math.min(a.v, Math.floor(Math.max(0, T.B.imprevu)));
      return [v >= 100 && { id: 'spare', label: `Prendre ${fmt(v)} à l’imprévu`, when: 'Tout de suite', on: true, text: `Il lui restera ${fmt(Math.round(T.B.imprevu - v))} pour une famine ou un sauvetage.`, run: () => tresMove('imprevu', 'reserve', v) },
        state.debt.open && affLevy(a.v, 5, 'refund', { x: 'lev', text: 'Une dette longue pour ne pas courir après les paies. Une fois, avec un plan.' })];
    },
  },
});
