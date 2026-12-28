'use strict';
// Rasi – les missions de cinq ans et la force de bâtir (28 décembre 2026, demande de l'auteur) : six missions, chacune tenue par un secrétaire, avec ses cibles et ses
// chantiers comptés ; ce que l'État garde chaque mois une fois son fonctionnement payé, et le secrétaire qui retient un chantier quand un bâtiment de trop l'entamerait.
// État : state.five = { seen, past } ; p.fiveHold (la raison) et p.over (le Gouverneur passe outre) sur un chantier.

const FIVE = {
  from: 1860, years: 5,
  keep: 1 / 3,      // la part des recettes que l'État garde pour bâtir : sous elle, un bâtiment qui coûte chaque mois attend
  ahead: 12,        // les chantiers ouverts ne dépassent pas l'argent des Travaux publics plus tant de mois de cette force
  weeks: 13, min: 8, // les recettes et le fonctionnement se lisent sur un trimestre ; avant deux mois, rien n'est retenu
  hq: ['works', 'commerce', 'finance', 'foreign', 'interior', 'economy', 'transport', 'research', 'agriculture', 'industry', 'governor', 'school', 'health', 'defense', 'holdings', 'justice', 'mines'],
  mats: ['sawnWood', 'bricks', 'limestone', 'lime', 'tools'],
};
const fiveState = () => state.five || (state.five = { seen: null, past: [] });
const fiveIndex = (y = gameDate().getUTCFullYear()) => Math.max(0, Math.floor((y - FIVE.from) / FIVE.years));
const fiveEnd = (i = fiveIndex()) => FIVE.from + (i + 1) * FIVE.years - 1;
const fiveStart = (i = fiveIndex()) => dayOfDate(FIVE.from + i * FIVE.years, 0, 1);
const fiveStep = L => L[Math.min(fiveIndex(), L.length - 1)];

// ---------- Les six missions ----------
// line : ce qu'on mesure (now), la cible à la fin des cinq ans (want), max quand il faut rester dessous, build : le bâtiment qui y mène, go : la page où l'on agit
const fiveShare = v => `${fmtP(v * 100)} %`;
const fiveMade = G => { let made = 0, use = 0; for (const g of G) { const m = goodMonth(g), p = marketPrice(g); made += Math.min(m.prod, m.use || 0) * p; use += (m.use || 0) * p; } return use > 0 ? made / use : 0; };
const fiveSold = () => { const T = state.tradeWeeks || [], y = gdpYear(); return T.length && y > 0 ? T.reduce((t, w) => t + w.exp, 0) / T.length * WEEKS_PER_YEAR / y : 0; };
const fiveHq = () => FIVE.hq.filter(id => hqBuilt(id)).length;
const fiveCurve = k => tutorCurve(TUTOR.services[k], fiveEnd()) / 100;
const FIVE_MISSIONS = {
  admin: { name: 'Bâtir l’administration', short: 'Administration', sec: 'politics', lines: [
    { name: 'Ministères dans leurs murs', now: fiveHq, want: () => fiveStep([8, 12, 15, FIVE.hq.length]), say: fmtP, build: () => { const id = FIVE.hq.find(m => !hqBuilt(m) && !topProjects().some(p => p.type === hqType(m) && ['active', 'queued'].includes(p.status))); return id && hqType(id); } },
    { name: 'Habitants administrés', now: () => TUTOR_SERVICES.admin.now(), want: () => fiveCurve('admin'), say: fiveShare, build: () => 'police' },
    { name: 'Fonctionnement, des recettes', max: true, now: () => { const F = fiveForce(); return F ? F.run / Math.max(1, F.inc) : 0; }, want: () => 1 - FIVE.keep, say: fiveShare, go: ['Budget', 'finance', 'Budget'] }] },
  eco: { name: 'Bâtir le tissu économique', short: 'Économie', sec: 'productivity', lines: [
    { name: 'Vivres faits ici', now: () => fiveMade(['food']), want: () => fiveStep([0.9, 1]), say: fiveShare, build: () => 'farm' },
    { name: 'Matériaux et outils faits ici', now: () => fiveMade(FIVE.mats), want: () => fiveStep([0.5, 0.7, 0.8, 0.9]), say: fiveShare, build: () => ({ sawnWood: 'sawpit', bricks: 'brickworks', limestone: 'quarry', lime: 'limeKiln', tools: 'toolworks' })[FIVE.mats.map(g => [g, Math.max(0, goodMonth(g).use - goodMonth(g).prod) * marketPrice(g)]).sort((a, b) => b[1] - a[1])[0][0]] },
    { name: 'Sociétés ouvertes', now: () => (state.firms || []).filter(f => !f.closed).length, want: () => Math.max(10, Math.round(totalPopulation() / 250)), say: fmtP, go: ['Sociétés', 'economy', 'Secteur privé', 'Sociétés'] }] },
  toit: { name: 'Loger le pays', short: 'Logement', sec: 'politics', lines: [
    { name: 'Habitants logés', now: () => 1 - housingState().risk, want: () => fiveStep([0.8, 0.85, 0.9, 0.95]), say: fiveShare, build: () => 'town' },
    { name: 'Places de logement', now: () => housingState().capacity || 0, want: () => totalPopulation() * fiveStep([0.8, 0.85, 0.9, 0.95]), say: v => fmtP(v), go: ['Logement', 'interior'] }] },
  defense: { name: 'Bâtir la défense', short: 'Défense', sec: 'security', lines: [
    { name: 'Frontières tenues', now: () => heldBorders(), want: () => fiveStep([1, 2, 3]), say: fmtP, build: () => state.offices.some(o => o.type === 'outpost') ? 'borderPost' : 'outpost' },
    { name: 'À portée d’un poste de police', now: () => TUTOR_SERVICES.police.now(), want: () => fiveCurve('police'), say: fiveShare, build: () => 'police' },
    { name: 'Camps de garnison', now: () => barracks().length, want: () => fiveStep([1, 1, 2, 3]), say: fmtP, build: () => 'barracks' }] },
  human: { name: 'Soigner et instruire', short: 'Santé, école', sec: 'human', lines: [
    { name: 'À portée de soins', now: () => TUTOR_SERVICES.health.now(), want: () => fiveCurve('health'), say: fiveShare, build: () => 'dispensary' },
    { name: 'Enfants à l’école', now: () => TUTOR_SERVICES.school.now(), want: () => fiveCurve('school'), say: fiveShare, build: () => 'primarySchool' }] },
  open: { name: 'Ouvrir le pays', short: 'Ouverture', sec: 'productivity', lines: [
    { name: 'À moins de 5 km d’une piste', now: () => TUTOR_SERVICES.roads.now(), want: () => fiveCurve('roads'), say: fiveShare, build: () => 'road' },
    { name: 'Tonnes déchargées, par semaine', now: () => nominalQuay(), want: () => Math.max(150, Math.ceil(totalPopulation() / 25 / 50) * 50), say: fmtP, build: () => 'jetty' },
    { name: 'Ventes à l’étranger, du PIB', now: fiveSold, want: () => fiveStep([0.03, 0.06, 0.1]), say: fiveShare, go: ['Offres', 'foreign', 'Offres'] }] },
};
function fiveLine(l) { const now = l.now() || 0, want = l.want(), v = l.max ? (now <= want ? 1 : want / now) : want > 0 ? Math.min(1, now / want) : 1; return { l, now, want, v, ok: v >= 0.9995 }; }
function fiveMission(k) { const M = FIVE_MISSIONS[k], L = M.lines.map(fiveLine); return { k, M, L, v: L.reduce((t, x) => t + x.v, 0) / L.length, ok: L.every(x => x.ok) }; }
const fiveSecretary = k => { const G = FIVE_MISSIONS[k].sec, S = secretaryOf(G); return { G, S, name: S && S.L ? S.L.name : null, who: S && S.L ? `le secrétaire ${SECRETARIES[G].short}` : 'le Cabinet' }; };
// La mission d'un bâtiment
const FIVE_TYPES = { admin: ['statsInstitute', 'civil', 'tribunal', 'peace', 'prison', 'arrest'], toit: ['town', 'houseBlock', 'refugeeCamp'], defense: ['outpost', 'borderPost', 'barracks', 'police'], human: ['dispensary', 'dispensaryExtra', 'hospital', 'primarySchool', 'lycee', 'techSchool'] };
function fiveOf(type) {
  const T = PROJECTS[type] || {}; for (const k in FIVE_TYPES) if (FIVE_TYPES[k].includes(type)) return k;
  if (T.hq || /^hq/.test(type)) return 'admin';
  return type === 'road' || ['ports', 'transport'].includes(T.cat) || /^reserve/.test(type) ? 'open' : 'eco';
}

// ---------- La force de bâtir ----------
// Par mois, sur un trimestre : ce qui rentre (recettes propres et dotation), ce que l'État dépense pour tourner, ce qu'il garde
function fiveForce() {
  const H = state.history.slice(-FIVE.weeks).filter(r => r.own !== undefined); if (H.length < FIVE.min) return null;
  const s = k => H.reduce((t, r) => t + (r[k] || 0), 0) / H.length * WEEKS_PER_MONTH, own = s('own'), endow = s('endow'), run = s('recurring');
  return { own, endow, inc: own + endow, run, left: own + endow - run };
}
// Ce qu'un bâtiment coûtera chaque mois au Trésor une fois ouvert (son personnel, son entretien)
function fiveRun(p) {
  const T = PROJECTS[p.type], e = (T && T.effect) || {}, id = Object.keys({ ...MINISTRY_HQ.essential, ...MINISTRY_HQ.peripheral }).find(m => hqType(m) === p.type), pay = civilPay();
  if (id) return founded(id) || !MINISTRY_OPEX[id] ? 0 : Object.entries(MINISTRY_OPEX[id].staff || { Q: 1 }).reduce((t, [q, n]) => t + n * WAGES[q], 0) * pay;
  if (p.type === 'road') { const km = (p.plan || []).reduce((t, x) => t + (x.km || 0), 0); return roadUpkeep(p.paved ? { track: 0, paved: km } : { track: km, paved: 0 }); }
  if (e.office && OFFICE_TYPES[e.office]) { const c = p.x !== undefined && cellAt(p.x, p.y); if (e.office !== 'statistics' && c && districtOf(c) && ['police', 'dispensary', 'primarySchool', 'civil'].includes(e.office)) return 0; return OFFICE_TYPES[e.office].opexMonth * fxM('officeOpex') * pay; } // dans un district, c'est sa caisse qui paie
  if (e.quay) return e.quay === 'wild' ? QUAY.wildOpex : QUAY.opexMonth;
  return 0;
}
const fiveWorks = () => topProjects().filter(p => statePaid(p) && !p.agency);
const fiveGoing = p => p.status === 'active' || p.status === 'queued' && (!!p.tender || !p.fiveHold);
// Aujourd'hui, puis une fois ouverts les chantiers déjà partis
function fiveAhead() {
  const F = fiveForce(); if (!F) return null; const G = fiveWorks().filter(fiveGoing), add = G.reduce((t, p) => t + fiveRun(p), 0);
  return { ...F, add, after: F.left - add, floor: F.inc * FIVE.keep, cost: G.reduce((t, p) => t + projectLeft(p), 0), n: G.length };
}
const fiveAsked = () => { const s = mandateNow(); return new Set(s ? (s.build || []).flat() : []); };
// Avant chaque départ de la file : ce que le pays peut porter, dans l'ordre de la file. Ce que la Commission demande et ce que le Gouverneur a forcé passent toujours.
function fiveSweep() {
  const Q = worksOrder().filter(p => p.status === 'queued' && !p.tender && statePaid(p)); if (!Q.length) return;
  const F = fiveForce(); if (!F) { for (const p of Q) delete p.fiveHold; return; }
  const asked = fiveAsked(), open = fiveWorks().filter(p => p.status === 'active' || p.tender), floor = F.inc * FIVE.keep;
  let left = F.left - open.reduce((t, p) => t + fiveRun(p), 0), cost = open.reduce((t, p) => t + projectLeft(p), 0); const money = Math.max(0, envRoom('works')) + (state.heldWorks || 0);
  for (const p of Q) {
    const run = fiveRun(p), price = projectLeft(p), who = () => fiveSecretary(fiveOf(p.type)).who; delete p.fiveHold; if (/^retenu par/.test((p.blockers || [])[0] || '')) p.blockers = [];
    if (!p.over && !asked.has(p.type)) {
      if (run >= 1 && left - run < floor) p.fiveHold = `retenu par ${who()} : il coûterait ${fmt(Math.round(run))} par mois, et il ne resterait que ${fmt(Math.round(Math.max(0, left - run)))} pour bâtir, sous le tiers des recettes (${fmt(Math.round(floor))})`;
      else if (cost + price > money + FIVE.ahead * Math.max(0, left)) p.fiveHold = `retenu par ${who()} : les chantiers ouverts prennent déjà ce que le pays peut payer en un an`;
      if (p.fiveHold) { p.blockers = [p.fiveHold]; continue; }
    }
    left -= run; cost += price;
  }
}
// Ce que l'État a commandé et ce qu'il peut payer : l'argent des Travaux publics aujourd'hui, plus un an de ce qui reste chaque mois
function fiveMoney(plus = 0) {
  const L = fiveWorks().filter(p => ['active', 'queued', 'planned'].includes(p.status)), cost = L.reduce((t, p) => t + projectLeft(p), 0) + plus, now = Math.max(0, envRoom('works')) + (state.heldWorks || 0), F = fiveForce(), year = F ? FIVE.ahead * Math.max(0, F.left) : 0;
  return { n: L.length, cost, now, year, short: Math.max(0, cost - now), never: Math.max(0, cost - now - year) };
}
const fiveHeld = () => worksOrder().filter(p => p.status === 'queued' && p.fiveHold);
function fiveOver(L) { for (const p of L) { p.over = true; delete p.fiveHold; } recordChoice('Cabinet', 'chantiers retenus par un secrétaire', `passer outre : ${fmtP(L.length)}`); startQueued(); return null; }

// ---------- Les chantiers, par programme : tous ceux du même bâtiment sur une ligne ----------
function fiveGroups() {
  const G = {}, from = fiveStart();
  for (const p of fiveWorks()) {
    if (p.status === 'draft' || p.status === 'stopped' || p.status === 'done' && !(p.endDay >= from)) continue;
    const g = G[p.type] || (G[p.type] = { type: p.type, k: fiveOf(p.type), L: [], done: 0, going: 0, wait: 0, held: 0, cost: 0, spent: 0, run: 0, eta: 0 }); g.L.push(p); g.spent += p.spent || 0;
    if (p.status === 'done') { g.done++; continue; }
    if (p.status === 'active') g.going++; else if (p.fiveHold) g.held++; else g.wait++;
    g.cost += projectLeft(p); g.run += fiveRun(p); if (p.eta) g.eta = Math.max(g.eta, p.eta);
  }
  return Object.values(G).sort((a, b) => (b.going + b.wait + b.held > 0) - (a.going + a.wait + a.held > 0) || b.L.length - a.L.length || b.cost - a.cost);
}

// ---------- Chaque semaine : la période qui finit s'inscrit ----------
function fiveWeek() {
  const S = fiveState(), i = fiveIndex(); if (S.at === undefined) S.at = i;
  if (S.at !== i) { S.past.unshift({ i: S.at, end: fiveEnd(S.at), res: S.last || {} }); S.past = S.past.slice(0, 6); S.at = i; const n = Object.values(S.past[0].res).filter(v => v >= 0.9995).length; addLog(`Missions ${fiveEnd(S.past[0].i) - FIVE.years + 1}-${S.past[0].end} : ${fmtP(n)} tenue${n > 1 ? 's' : ''} sur ${fmtP(Object.keys(FIVE_MISSIONS).length)}. Les suivantes sont au Cabinet.`); }
  if (state.week % 4 === 0 || !S.last) S.last = Object.fromEntries(Object.keys(FIVE_MISSIONS).map(k => [k, fiveMission(k).v]));
}
Object.assign(AFFAIRS, {
  fiveStart: {
    subject: 'cabinet', ministry: 'governor', sort: () => 'courant',
    check() { if (affState().quiet.fiveStart) fiveState().seen = fiveIndex(); return state.day >= 5 && fiveState().seen !== fiveIndex() ? [{ prio: 70, v: 1, d: { y: String(fiveEnd()) } }] : []; },
    title: () => `Cinq ans pour bâtir, jusqu’en ${fiveEnd()}`,
    open: ['voici les six missions de l’État jusqu’à la fin de {y}. Chacune a son secrétaire, ses cibles et ses chantiers comptés.', 'nous avons mis au clair ce que l’État doit bâtir d’ici la fin de {y} : six missions, et un secrétaire pour veiller sur chacune.'],
    cause: () => `${Object.values(FIVE_MISSIONS).map(M => M.name).join(', ')}. Un bâtiment se paie une fois, son personnel se paie chaque mois : ce qu’il coûte ensuite est de l’argent en moins pour bâtir. Un secrétaire retient donc un chantier qui laisserait à l’État moins du tiers de ses recettes pour bâtir. Vous pouvez passer outre.`,
    after: () => [['Au Cabinet', 'la page Missions donne les cibles, la page Suivi des chantiers compte tout']],
    options: () => [{ id: 'ok', x: 'c', label: 'Lancer les missions', when: 'Tout de suite', on: true, text: 'Rien n’est commandé d’avance : vous choisissez toujours les chantiers.', run: () => { fiveState().seen = fiveIndex(); return null; } }],
  },
  fiveMoney: {
    subject: 'treasury', ministry: 'finance', with: 'works', sort: () => 'urgent', worse: true,
    check() { const X = fiveMoney(); return X.n > 1 && X.short > Math.max(5000, X.cost * 0.25) ? [{ prio: 78, v: Math.round(X.short), d: { s: fmt(Math.round(X.short)), c: fmt(Math.round(X.cost)) } }] : []; },
    title: () => 'Des chantiers sans financement',
    open: ['{c} de chantiers sont prévus ou commandés, et {s} n’ont pas de financement.', 'il manque {s} pour payer les chantiers prévus ou commandés. Sans cet argent, ils ne partiront pas.'],
    cause: () => { const X = fiveMoney(), F = fiveForce(); return `Les Travaux publics ont ${fmt(Math.round(X.now))} aujourd’hui.${F ? ` Il reste à l’État ${fmtSigned(Math.round(F.left))} par mois une fois son fonctionnement payé.` : ''}${X.never >= 1 ? ` À ce rythme, il manquerait encore ${fmt(Math.round(X.never))} dans un an.` : ''}`; },
    after: () => [['Sans argent', 'les chantiers restent dans la file, et rien ne se bâtit']],
    options() {
      const X = fiveMoney(), Q = fiveWorks().filter(p => p.status === 'queued' && !p.tender && !fiveAsked().has(p.type)).sort((a, b) => prioOf(b) - prioOf(a)), cut = []; let v = 0; for (const p of Q) { if (v >= X.short) break; cut.push(p); v += projectLeft(p); }
      const free = Math.floor(Math.min(X.short, Math.max(0, envRoom() - envNow(tresState(), 'acq'))));
      return [voteNow() && free >= 1000 && { id: 'move', x: 'm', label: `Virer ${fmt(free)} aux Travaux publics`, when: 'Tout de suite', on: true, text: 'Pris sur ce qui n’est affecté à rien.', run: () => tresMove('free', 'works', free) },
        cut.length > 0 && { id: 'cut', x: 'c', label: cut.length > 1 ? `Annuler ${fmtP(cut.length)} chantiers` : 'Annuler un chantier', when: 'Tout de suite', on: false, text: `Les derniers de la file, pas encore commencés : ${fmt(Math.round(v))} de moins à payer.`, run: () => { for (const p of cut) { p.status = 'stopped'; p.endDay = state.day; } recordChoice('Finances', 'chantiers sans financement', `annulés : ${fmtP(cut.length)}`); return null; } },
        { id: 'wait', x: 'c', label: 'Les laisser attendre', when: 'Tout de suite', on: !(voteNow() && free >= 1000), text: 'Ils partent un par un, quand l’argent arrive.', run: () => null }].filter(Boolean);
    },
  },
  fiveHold: {
    subject: 'works', ministry: 'governor', sort: () => 'courant', worse: true,
    check() { const n = fiveHeld().length; return n ? [{ prio: 52, v: n, d: { n: n > 1 ? `${fmtP(n)} chantiers` : 'un chantier' } }] : []; },
    title: () => 'Des chantiers retenus',
    open: ['nous retenons {n}. Les ouvrir maintenant nous ôterait de quoi bâtir ensuite.', '{n} attendent dans la file, à notre demande. Le pays ne peut pas les porter aujourd’hui.'],
    cause: () => { const A = fiveAhead(), L = fiveHeld(), N = {}; for (const p of L) N[PROJECTS[p.type].name] = (N[PROJECTS[p.type].name] || 0) + 1; return `${cap1(Object.entries(N).slice(0, 5).map(([n, k]) => k > 1 ? `${fmtP(k)} × ${lowerFirst(n)}` : lowerFirst(n)).join(', '))}.${A ? ` Il reste ${fmt(Math.round(A.left))} par mois pour bâtir, et ${fmt(Math.round(A.after))} une fois ouverts les chantiers déjà partis. Le seuil est à ${fmt(Math.round(A.floor))}.` : ''}`; },
    after: () => [['Si vous attendez', 'ils partent seuls, dans l’ordre de la file, dès que les recettes le permettent']],
    options: () => { const L = fiveHeld(), run = L.reduce((t, p) => t + fiveRun(p), 0); return [{ id: 'wait', x: 'c', label: 'Les laisser attendre', when: 'Tout de suite', on: true, text: 'Ils restent dans la file.', run: () => null }, { id: 'over', x: 'c', label: 'Passer outre', when: 'Tout de suite', month: run, on: false, text: 'Ils partent dès qu’il y a une place et de l’argent.', run: () => fiveOver(L) }]; },
  },
});
