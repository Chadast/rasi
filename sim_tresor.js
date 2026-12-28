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
// Les enveloppes du compte Investissement (28 décembre 2026, décision de l'auteur) : un seul verrou, l'argent. Le vote dit ce que chacune reçoit dans l'année ; l'argent y entre
// à mesure que les recettes arrivent (envFill) ; un virement marche tout de suite et reste. Ce qui n'est à aucune paie les achats décidés au coup par coup.
const ENV = {
  works: { name: 'Travaux publics', pays: 'Les chantiers de l’État qui ne sont à aucune agence' },
  infra: { name: 'Infrastructures logistiques', pays: 'Routes, ports, eaux et fleuve' }, conc: { name: 'Concessions', pays: 'Mines et lots concédés' }, human: { name: 'Capital humain', pays: 'Écoles, santé, étrangers' },
  office: { name: 'Office du logement', pays: 'Ce que l’État doit à son programme de l’année' }, prog: { name: 'Grands programmes', pays: 'Ce que l’État doit aux programmes signés' },
  ent: { name: 'Participations de l’État', pays: 'Leurs pertes et leurs agrandissements' }, acq: { name: 'Acquisitions', pays: 'Parts, sociétés et sites rachetés' }, research: { name: 'Recherche', pays: 'Équipes et essais' },
  reserve: { name: 'Réserve stratégique', pays: 'Les stocks achetés' }, districts: { name: 'Équipement des districts', pays: 'Leurs dotations pour bâtir' },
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
  N.courant += stateInterestWeek() * WEEKS_PER_MONTH + loanDueMonth() + (state.lastPenalties || 0);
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
  if (state.tres) { const T = state.tres; if (!T.E) envInit(T); else if (T.E.infra === undefined) for (const o of [T.E, T.got, T.paid, T.add]) for (const k of envKeys()) o[k] = o[k] || 0; return T; }
  const T = state.tres = { B: Object.fromEntries(tresKeys().map(k => [k, 0])), reserve: 0, share: null, m: [], log: [], since: state.day }, cash = Math.max(0, state.treasury), N = tresNeed();
  T.reserve = Math.min(cash * 0.5, tresTarget());
  T.B.imprevu = Math.min((cash - T.reserve) * TRES.startSpare, Math.max(cash * 0.05, TRES.run.reduce((t, k) => t + N[k], 0) * TRES.spareMonths));
  for (const k of TRES.run) T.B[k] = Math.min(N[k] * TRES.float, (cash - T.reserve) * 0.1);
  T.B.invest = state.treasury - tresSum(T); envInit(T);
  return T;
}

// ---------- Les enveloppes ----------
const envKeys = () => Object.keys(ENV), envZero = () => Object.fromEntries(envKeys().map(k => [k, 0]));
function envInit(T) { T.y = gameDate().getUTCFullYear(); T.E = envZero(); T.got = envZero(); T.paid = envZero(); T.add = envZero(); T.pd = {}; T.w = {}; T.wc = 0; T.keep = {}; }
const envNow = (T, k) => Math.max(0, T.E[k] - (T.w[k] || 0)); // moins ce que la semaine en a déjà dépensé
const envAdd = k => tresState().add[k] || 0; // virements du joueur, dans l'année
// Le compte Investissement, moins tout ce que la semaine a engagé
const envBase = T => Math.min(T.B.invest, state.treasury) - (state.pendingImports || 0) - (state.pendingOther || 0) - (state.pendingCapital || 0);
const envFree = T => envBase(T) - envKeys().reduce((t, k) => t + envNow(T, k), 0);
// Ce qu'on peut dépenser : l'enveloppe, et elle seule ; plus : un geste du joueur prend aussi dans ce qui n'est à aucune. Avant le premier budget voté, tout est commun
function envRoom(k, plus) {
  const T = tresSync(), base = envBase(T), H = state.heldBy || {}, free = envFree(T) - workEnvs().reduce((t, e) => t + Math.max(0, (H[e] || 0) - envNow(T, e)), 0); if (!k) return free + envNow(T, 'acq');
  return Math.min(base, Math.max(0, envNow(T, k) - (H[k] || 0)) + (plus || !voteNow() ? free : 0));
}
// Une dépense d'une enveloppe, dite au moment où elle se fait (cap : payée en capital)
// who : à quoi, ou à qui (« #12 » : le chantier 12) ; le détail de l'année, compte par compte
function envSpend(k, v, cap, who) { const T = tresState(); if (!(v > 0) || !ENV[k]) return; T.w[k] = (T.w[k] || 0) + v; if (cap) T.wc += v; if (who) { const D = (T.pd = T.pd || {})[k] = T.pd[k] || {}; D[who] = (D[who] || 0) + v; } }
// Ce qu'une enveloppe a payé depuis janvier : [nom, montant, chantier]
function envPaid(k) {
  const T = tresState(), y = gameDate().getUTCFullYear(), D = {}, add = (n, v) => { if (v > 0.5) D[n] = (D[n] || 0) + v; };
  if (k === 'ent') { const a = entCapState(), b = entCapexState(), n = t => t === 'snt' ? NATIONAL_TRANSPORT.name : (ENTERPRISES[t] || {}).name || t; for (const t in a.by || {}) add(n(t), Object.values(a.by[t]).reduce((s, v) => s + v, 0)); for (const t in b.by || {}) add(n(t), b.by[t]); }
  else if (k === 'districts') for (const d of state.districts || []) add(d.name, d.ytd && d.ytd.y === y ? d.ytd.grants || 0 : 0);
  else for (const n in (T.pd || {})[k] || {}) add(n, T.pd[k][n]);
  const all = T.paid[k] + (T.w[k] || 0), sum = Object.values(D).reduce((t, v) => t + v, 0), L = Object.entries(D).sort((a, b) => b[1] - a[1]).map(([n, v]) => { const p = n[0] === '#' && projectById(Number(n.slice(1))); return [p ? `${p.name}${p.type !== 'road' && p.x !== undefined ? `, ${cityName(cellAt(p.x, p.y))}` : ''}` : n[0] === '#' ? 'Un chantier retiré' : n, v, p ? p.id : null]; });
  if (all - sum > 0.5) L.push(['Sans détail', all - sum]);
  return L;
}
// Ce qu'une enveloppe doit recevoir dans l'année : le voté, plus les virements. Un programme signé en cours d'année est dû en entier
function envTarget(k) {
  const V = voteNow(), T = tresState(); if (!V) return T.add[k];
  const wk = voteSplit(V), cut = V.works > 0 ? (votedLimit('works') || 0) / V.works : 1, owed = () => T.paid[k] + envDue(k).reduce((t, x) => t + x[1], 0), river = agencies().filter(a => agencyEnv(a) === 'infra').reduce((t, a) => t + (((T.pd || {}).infra || {})[a.name] || 0) + agencyOwed(a), 0);
  const v = k === 'works' ? Math.max(0, V.works - Object.values(wk).reduce((t, x) => t + x, 0)) * cut : AGENCY_NEW.includes(k) ? (wk[k] || 0) * cut + (k === 'infra' ? river : 0) : k === 'office' ? owed() : k === 'research' || k === 'reserve' ? votedLimit(k) : k === 'ent' ? (votedLimit('entOpex') || 0) + (votedLimit('entCapex') || 0) : k === 'prog' ? Math.max((V.progs || 0) - T.paid.office - envDue('office').reduce((t, x) => t + x[1], 0), owed()) : k === 'districts' ? V.dcap ?? V.districts ?? 0 : 0;
  return (v || 0) + T.add[k];
}
// L'argent de l'année entre dans les enveloppes, à proportion de ce qui leur manque ; la réserve pour imprévus du budget reste à part
function envFill() {
  const T = tresSync(), y = gameDate().getUTCFullYear(), V = voteNow(); if (T.y !== y) { const w = T.w, wc = T.wc, keep = T.keep; envInit(T); Object.assign(T, { w, wc, keep }); } // le 1er janvier, le reste redevient commun
  const base = Math.max(0, envBase(T)), all = envKeys().reduce((t, k) => t + envNow(T, k), 0);
  if (all > base + 1e-9) for (const k of envKeys()) { const cut = envNow(T, k) * (1 - base / all); T.E[k] -= cut; T.got[k] -= cut; } // le compte a moins que ses enveloppes : toutes baissent
  if (!V) return;
  const want = {}; let sum = 0;
  for (const k of envKeys()) { const d = envTarget(k) - T.got[k]; if (d < 0) { const back = Math.min(envNow(T, k), -d); T.E[k] -= back; T.got[k] -= back; } else { want[k] = d; sum += d; } }
  const free = Math.max(0, envFree(T)), spare = Math.max(0, V.reserve || 0), give = Math.min(sum, Math.max(0, free - (sum + spare > 0 ? Math.min(spare, free * spare / (sum + spare)) : 0))); if (!(give > 0)) return;
  for (const k in want) { const v = give * want[k] / sum; T.E[k] += v; T.got[k] += v; }
}
// La fin de la semaine : chaque enveloppe paie ce qu'elle a dépensé ; un achat en capital que personne n'a nommé est une acquisition
function envClose(a) {
  const T = tresState(), w = { ...T.w }, V = voteNow(), was = { ...T.E }; w.districts = (w.districts || 0) + Math.max(0, a.districtGrants - a.grantsRun); w.acq = (w.acq || 0) + Math.max(0, (a.capital || 0) - T.wc);
  for (const k of envKeys()) { const v = w[k] || 0, own = Math.min(T.E[k], v); T.paid[k] += v; T.E[k] -= own; if (!V || k === 'acq') T.got[k] += v - own; else T.got[k] += v - own; } // ce qui dépasse l'enveloppe a été pris à ce qui n'est à aucune : il compte comme reçu
  T.w = {}; T.wc = 0; envFill(); for (const k of envKeys()) (T.wk = T.wk || {})[k] = [Math.max(0, T.E[k] - was[k] + (w[k] || 0)), w[k] || 0]; T.wkDay = state.day; // entré et sorti de la semaine
}
// Ce que l'État doit encore à une agence de programme ou au fleuve
function agencyOwed(a) {
  if (a.kind === 'river') return Math.max(0, agencyProjects(a).reduce((t, p) => t + projectLeft(p), 0) - wayPurse(a));
  if (a.status !== 'works' || !(a.rounds || []).length) return 0; const R = a.rounds[a.round]; return (a.due || 0) + (R ? Math.max(0, (R.cost || 0) - (R.called || 0)) * ((R.parts || {}).budget || 0) : 0);
}
// Ce qui est engagé, ligne par ligne : [nom, montant, chantier]
function envDue(k) {
  const L = [], V = voteNow();
  if (workEnvs().includes(k)) { for (const p of state.projects) if (statePaid(p) && workEnv(p) === k && p.status === 'active' && p.type !== 'segment') { const v = p.btpPrice ? fullPrice(p) - fullPaid(p) : projectLeft(p); if (v > 0.5) L.push([p.name, v, p.id]); }
    for (const r of (state.tenderBook || { list: [] }).list) { if (state.day - r.day > 400) break; if (r.who === 'etat') for (const x of r.lots) if (x.status === 'open' && x.hold > 0.5 && workEnv(projectById(x.ids[0])) === k) L.push([`${r.name}, appel d’offres`, x.hold]); } }
  for (const a of agencies()) if (a.kind !== 'office' && agencyEnv(a) === k) { const v = agencyOwed(a); if (v > 0.5) L.push([a.name, v]); }
  if (k === 'office') { const o = housingOffice(), P = o && o.plan; if (P && P.status === 'run' && P.state > P.got.state + 0.5) L.push(['Office du logement', P.state - P.got.state]); }
  if (k === 'research') for (const p of R_().programs) { if (p.ag) continue; const v = (p.cost || 0) - (p.spent || 0); if (v > 0.5) L.push([TECHS[p.tech].name, v]); }
  if (k === 'districts' && V) { const v = (V.dcap ?? V.districts ?? 0) - tresState().paid.districts; if (v > 0.5) L.push(['Dotations accordées, d’ici décembre', v]); }
  return L.sort((a, b) => b[1] - a[1]);
}
// Ce qu'un compte courant doit encore d'ici la fin du mois
function tresDue(k) {
  const d = gameDate(), left = 1 - (d.getUTCDate() - 1) / new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(), D = {}, add = (l, v) => { if (v > 0) D[l] = (D[l] || 0) + v * left; };
  for (const id in MINISTRY_OPEX) tresSplit(id, opexRunning(id), (x, v) => { if (x === k) add(x === 'regalien' && id === 'interior' ? 'Police' : x === 'imprevu' ? 'Camps, étrangers' : bureauName(id), v); });
  if (k === 'courant') { add('Intérêts de la dette', stateInterestWeek() * WEEKS_PER_MONTH); add('Prêts des pays', loanDueMonth()); }
  if (k === 'services') { const H = tresHist().slice(0, 12); if (H.length) add('Districts, courant', H.reduce((t, m) => t + ((m.d.services || {})['Districts, courant'] || 0), 0) / H.length); }
  return Object.entries(D).sort((a, b) => b[1] - a[1]);
}
const tresName = k => k === 'reserve*' ? 'Réserve d’un mois' : k === 'free' ? 'Non affecté' : ENV[k] ? ENV[k].name : TRES.names[k];
// Ce qui est entré ou sorti de la caisse sans passer par une semaine de comptes (une levée, un prêt, une vente de parts) va à l'investissement
function tresSync() { const T = tresState(); T.B.invest += state.treasury - tresSum(T); return T; }
const tresCash = k => { const T = tresSync(); return k === 'reserve' ? T.reserve : T.B[k]; };
const tresRow = () => { const T = tresState(), d = dateOf(Math.max(0, state.day - 1)), k = d.getUTCFullYear() * 100 + d.getUTCMonth(); if (!T.m[0] || T.m[0].k !== k) { T.m.unshift({ k, in: {}, out: {}, d: {}, part: !T.m.length && T.since > 7 }); T.m.length = Math.min(T.m.length, TRES.keep); } return T.m[0]; };
// Une dépense en capital qui revient à un autre compte (un sauvetage, des réfugiés) : dite au moment où elle se décide, prise à la fermeture de la semaine
function tresTag(v, to, label, from) { if (v > 0) (state.wk.tags = state.wk.tags || []).push({ v, to, label, from }); }
// Ce que l'imprévu peut payer d'abord ; le reste vient de l'investissement
function tresRescue(v, label) { const x = Math.min(v, Math.max(0, tresCash('imprevu') - (state.wk.tags || []).filter(t => t.to === 'imprevu').reduce((s, t) => s + t.v, 0))); tresTag(x, 'imprevu', label); return x; }
const tresRescueRoom = () => Math.max(0, spendableCapital()) + Math.max(0, tresCash('imprevu'));
function tresNote(text) { const T = tresState(); T.log.unshift({ day: state.day, text }); T.log.length = Math.min(T.log.length, 12); }
// Un virement du joueur, d'un compte à l'autre
function tresMove(from, to, v) {
  const T = tresSync(); v = Math.floor(v);
  if (!(v >= 1)) return 'Une somme, d’abord.'; if (from === to) return 'Choisissez deux comptes différents.'; if (!(from in T.B) && !ENV[from] && from !== 'free') return 'La réserve d’un mois ne se vire pas : elle sert quand un compte courant est à sec.';
  const held = (state.heldBy || {})[from] || 0, have = Math.floor(Math.max(0, ENV[from] ? envNow(T, from) - held : from === 'free' ? envRoom() - envNow(T, 'acq') : T.B[from]));
  if (v > have) return `${tresName(from)} n’a que ${fmt(have)}${held >= 1 ? ` de libre : ${fmt(Math.round(held))} sont bloqués pour les marchés de travaux` : ''}.`;
  if (ENV[from]) { T.E[from] -= v; T.got[from] -= v; T.add[from] -= v; } else if (from !== 'free') { T.B[from] -= v; if (T.keep[from]) T.keep[from] = Math.max(0, T.keep[from] - v); }
  if (!ENV[from] && from !== 'free') T.B.invest += v; // tout passe par l'Investissement, puis en repart s'il le faut
  if (ENV[to]) { T.E[to] += v; T.got[to] += v; T.add[to] += v; } else if (to !== 'free') { T.B.invest -= v; if (to === 'reserve*') T.reserve += v; else { T.B[to] += v; T.keep[to] = (T.keep[to] || 0) + v; } } // un virement reste : le partage des recettes en tient compte
  tresNote(`${fmt(v)} virés : ${tresName(from)} vers ${tresName(to)}.`); recordChoice('Finances', `virement de ${tresName(from)} à ${tresName(to)}`, fmt(v)); if (workEnvs().includes(to)) { worksCapWeek(); holdForFunds(); } return null;
}

// ---------- La semaine : chaque dépense à son compte, puis le partage des recettes ----------
function tresWeek(a) {
  const T = tresState(), M = tresRow(), wk = T.wk = {}, w = k => wk[k] = wk[k] || [0, 0]; const inn = (k, v) => { if (!v) return; w(k)[0] += v; T.B[k] += v; M.in[k] = (M.in[k] || 0) + v; };
  const out = (k, v, label) => { if (!v) return; w(k)[1] += v; T.B[k] -= v; M.out[k] = (M.out[k] || 0) + v; const D = M.d[k] = M.d[k] || {}; D[label] = (D[label] || 0) + v; };
  // 1. Les dépenses
  const opex = a.opex - (a.adminBudget || 0) + (a.adminBuys || 0), W = {}; let all = 0;
  for (const id in MINISTRY_OPEX) { const v = opexRunning(id); if (v > 0) { W[id] = v; all += v; } }
  if (all > 0) for (const id in W) tresSplit(id, opex * W[id] / all, (k, x) => out(k, x, k === 'imprevu' ? 'Camps, étrangers' : k === 'regalien' && id === 'interior' ? 'Police' : bureauName(id))); else out('courant', opex, 'Ministères');
  { const v = Math.min(a.interest, houseInterest()); out('courant', a.interest - v, 'Intérêts de la dette'); out('invest', v, 'Intérêts des agences'); } out('courant', a.penalties, 'Pénalités'); out('courant', a.loanPaid, 'Prêts des pays'); out('courant', a.foreign, 'Missions à l’étranger');
  const short = (a.repaidShort || 0); out('courant', short, 'Bons à un an rendus'); out('invest', a.repay - short, 'Emprunts rendus');
  out('services', a.grantsRun, 'Districts, courant'); out('invest', a.districtGrants - a.grantsRun, 'Districts, équipement'); { const v = Math.min(a.subsidies, T.w.ent && T.ws || 0); out('imprevu', a.subsidies - v, 'Subventions'); out('invest', v, 'Pertes des entreprises de l’État'); T.ws = 0; }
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
  // 4. L'Investissement à découvert : l'argent est déjà parti, les autres comptes ne peuvent pas l'afficher. Sans cela, une levée neuve tombait dans le trou au lieu d'aller à sa caisse (28 décembre 2026)
  for (const s of ['imprevu', ...TRES.run, 'reserve']) { if (T.B.invest >= 0) break; const v = Math.min(-T.B.invest, Math.max(0, s === 'reserve' ? T.reserve : T.B[s])); if (s === 'reserve') T.reserve -= v; else T.B[s] -= v; T.B.invest += v; }
  T.gap = state.treasury - tresSum(T); // ce qu'aucune ligne n'explique : zéro, à l'arrondi près
  tresSync(); envClose(a);
}
// Le partage d'une semaine de recettes. Sans réglage : ce que les trois comptes courants demandent, puis la réserve, l'imprévu et l'investissement. Avec réglage : les parts du joueur
function tresShare(T, v, inn) {
  if (!(v > 0)) { inn('courant', v); return; }
  if (T.share) { const all = tresKeys().reduce((t, k) => t + (T.share[k] || 0), 0) || 1; for (const k of tresKeys()) inn(k, v * (T.share[k] || 0) / all); return; }
  const N = tresNeed(), ask = Object.fromEntries(TRES.run.map(k => [k, Math.max(0, N[k] * TRES.float + ((T.keep || {})[k] || 0) - T.B[k])])), sum = TRES.run.reduce((t, k) => t + ask[k], 0), f = sum > v ? v / sum : 1;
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
  for (const k of TRES.run) { const base = N[k] * TRES.float + ((T.keep || {})[k] || 0), over = T.B[k] - base; if (over > 0) { used += take(k, over); if (!T.share) { const x = Math.max(0, T.B[k] - base); T.B[k] -= x; T.B.invest += x; } } }
  if (T.reserve > goal) { T.B.invest += T.reserve - goal; T.reserve = goal; } // le mois moyen a baissé : le trop-plein redevient de l'investissement
  const inv = take('invest', T.B.invest - (state.heldWorks || 0)); // l'argent bloqué pour les marchés n'est pas à prendre
  used += inv;
  T.short = Math.max(0, goal - T.reserve); T.goal = goal;
  if (used >= 1) tresNote(`Réserve refaite : ${fmt(used)} mis de côté${inv >= 1 ? `, dont ${fmt(inv)} pris à l’investissement` : ''}.`);
  if (T.short >= 1) tresNote(`Il manque ${fmt(T.short)} à la réserve d’un mois.`);
}
// De quoi ouvrir un chantier de plus : le compte, moins un mois de travail des chantiers déjà ouverts
const tresOpenRoom = (k = 'works') => spendableCapital(k) - state.projects.filter(p => statePaid(p) && workEnv(p) === k && p.status === 'active' && p.type !== 'segment' && !p.hold && !p.btp).reduce((t, p) => t + projectMonthNeed(p), 0);
// Partie antérieure (SAVE_VERSION 109)
function migrateTresor() { delete state.tres; const T = tresState(); addLog(`Le Trésor a désormais cinq comptes : courant, régalien, services, investissement, imprévu. Un mois de dépenses courantes (${fmt(T.reserve)}) reste toujours de côté, et se refait le dernier jour du mois.`); }

// Partie antérieure (SAVE_VERSION 138) : les plafonds annuels disparaissent, l'argent se range dans les enveloppes
function migrateEnvelopes() {
  const T = tresSync(), y = gameDate().getUTCFullYear(), V = voteNow(); envInit(T); if (V && V.progs === undefined) V.progs = Math.round(agencyBudgetYear());
  const spent = { works: worksCapState().year === y ? worksCapState().spent : 0, ent: (entCapState().year === y ? entCapState().spent : 0) + entCapexState().spent, research: annualCapState('research').year === y ? annualCapState('research').spent : 0, reserve: annualCapState('reserve').year === y ? annualCapState('reserve').spent : 0, prog: state.progPaid && state.progPaid.y === y ? state.progPaid.v : 0, districts: districtGrantsYear(y) };
  for (const k in spent) T.paid[k] = T.got[k] = spent[k] || 0; envFill();
  addLog('Comptes du Trésor : l’Investissement se partage en enveloppes (travaux, programmes, entreprises, acquisitions, recherche, réserve, districts). Les plafonds annuels disparaissent : seul l’argent d’une enveloppe l’arrête, et un virement marche tout de suite.');
}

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
      return [v >= 100 && { id: 'spare', label: `Prendre ${fmt(v)} à l’imprévu`, when: 'Tout de suite', on: true, text: `Il lui restera ${fmt(Math.round(T.B.imprevu - v))} pour une famine ou un sauvetage.`, run: () => tresMove('imprevu', 'reserve*', v) },
        state.debt.open && affLevy(a.v, 5, 'refund', { x: 'lev', text: 'Une dette longue pour ne pas courir après les paies. Une fois, avec un plan.' })];
    },
  },
});
