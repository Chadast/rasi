'use strict';
// Rasi – la Commission de tutelle (22 décembre 2026) : ce qu'elle regarde (cinq axes), le rapport que l'État lui rend en novembre, sa réunion du
// 15 décembre (cinq membres, un avis, la dotation de l'année suivante), ses lettres : un résultat à tenir avant une date, jamais un bâtiment ;
// et son calendrier d'installation, treize demandes une à la fois (MANDATE).
// Valeurs : TUTOR et MANDATE (data_institutions_publiques.js). État : state.tutor et state.mandate.

// opinions : les avis rendus, le dernier d'abord ; asks : les demandes en cours ; facts : ce qui s'est passé depuis le dernier avis { day, axis, w, text } ;
// report : ce que le Gouverneur a choisi de dire ; sent : l'année du dernier rapport remis ; law : la loi imposée ; factor : la dotation de l'année
const tutorState = () => state.tutor || (state.tutor = { opinions: [], asks: [], facts: [], report: {}, sent: 0, met: 0, law: null, factor: null, canal: null, nextAsk: 0, no: 1, snap: null, asked: {} });
const tutorDate = ([m, d], y = gameDate().getUTCFullYear()) => dayOfDate(y, m, d);
const tutorFactor = y => { const F = state.tutor && state.tutor.factor; return F && F.year === y ? F.f : 1; };
const tutorPresident = () => { const N = LEADERS.names.Wavisiwani, r = makeRng(state.seed * 41 + 7), p = a => a[Math.floor(r() * a.length)]; return `${p(N.first)} ${p(N.last)}`; };
const tutorFact = (axis, w, text) => { const T = tutorState(); T.facts.unshift({ day: state.day, axis, w, text }); T.facts = T.facts.slice(0, 20); };
const tutorYear = () => gameDate().getUTCFullYear();
// Une cible qui monte d'une date à l'autre (services), ou qui vaut pour une période (finances)
function tutorCurve(L, y) {
  const Y = TUTOR.services.years; if (y <= Y[0]) return L[0];
  for (let i = 1; i < Y.length; i++) if (y <= Y[i]) return L[i - 1] + (L[i] - L[i - 1]) * (y - Y[i - 1]) / (Y[i] - Y[i - 1]);
  return L[L.length - 1];
}
const tutorMoney = y => TUTOR.finance.find(p => y <= p.to) || TUTOR.finance[TUTOR.finance.length - 1];

// ---------- Ce qu'elle mesure ----------
const popShare = f => { let n = 0, k = 0; for (const c of state.cells) if (c.pop > 0) { n += c.pop; k += c.pop * clamp(f(c), 0, 1); } return n > 0 ? k / n : 0; };
const tutorRoad = c => { for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const o = cellAt(c.x + dx, c.y + dy); if (o && o.road && Math.hypot(dx, dy) * MAP.cellKm <= 5) return 1; } return 0; };
const tutorPolice = () => { const L = state.offices.filter(o => ['police', 'prefecture'].includes(o.type) && officeWorks(o)); return popShare(c => Math.max(0, ...L.map(o => capacityReach(o, c)))); };
const TUTOR_SERVICES = {
  admin: { name: 'Habitants administrés', now: () => adminCoverage() / 100 },
  police: { name: 'À portée d’un poste', full: 'Habitants à portée d’un poste', now: tutorPolice },
  health: { name: 'À portée de soins', full: 'Habitants à portée de soins', now: () => popShare(c => c.health || 0) },
  roads: { name: 'À moins de 5 km d’une piste', now: () => popShare(tutorRoad) },
  school: { name: 'Enfants à l’école', now: () => state.school ? state.school.share || 0 : 0 },
};
const debtShare = () => { const y = gdpYear(); return y > 0 ? publicDebt() / y : 0; };
const yearSum = k => state.history.slice(-WEEKS_PER_YEAR).reduce((t, r) => t + (r[k] || 0), 0);
const deficitShare = () => { const y = gdpYear(); return y > 0 ? Math.max(0, yearSum('expenses') - yearSum('own') - yearSum('endow')) / y : 0; };
const taxShare = () => { const y = gdpYear(); return y > 0 ? yearSum('own') / y : 0; };
const tutorPct = v => `${fmtP(v * 100)} %`;
// Les frontières tenues : un pays compte quand sa garnison est là, au moins à moitié
const heldBorders = () => new Set(((state.defense && state.defense.view && state.defense.view.needs) || []).filter(n => n.corps === 'troops' && n.kind === 'garrison' && (n.fill || 0) >= 0.5).map(n => n.country)).size;

// ---------- Le calendrier : treize demandes, une à la fois (MANDATE) ----------
// state.mandate : done, le jour où chaque étape a été tenue ; due, la date d'une étape quand ce n'est pas celle du calendrier (partie d'avant)
const mandateState = () => state.mandate || (state.mandate = { done: {}, due: {} });
const mandateDue = s => mandateState().due[s.id] ?? yearDay(s.by[0], s.by[1], 0);
const mandateWhen = s => { const d = mandateDue(s), t = dateOf(d); return t.getUTCMonth() === 11 ? `fin ${t.getUTCFullYear()}` : `fin ${monthName(d)}`; };
// Les morceaux d'une étape : fait (done), en chantier (active), en file (queued), à lancer (todo), ou impossible tant qu'un autre n'est pas fini (wait)
function mandateParts(s) {
  if (s.more) { const q = laborPool('Q'), goal = START_GROUPS.founders.actives.Q + s.more; return [{ types: [], q, goal, st: q >= goal ? 'done' : countryOpen('visiwani') && visiwaniQuota().q > 0 ? 'active' : 'todo' }]; }
  if (s.id === 'abroad') { const L = state.abroad ? state.abroad.posts : []; return [{ types: [], post: L[0], st: L.some(p => p.status === 'open') ? 'done' : L.length ? 'active' : 'todo' }]; }
  const L = s.build.map(types => {
    const p = state.projects.filter(p => types.includes(p.type) && ['active', 'queued'].includes(p.status)).sort((a, b) => (a.status === 'queued') - (b.status === 'queued'))[0];
    return { types, p, st: types.some(t => buildingDone(t)) ? 'done' : p ? p.status : 'todo' };
  });
  if (s.id === 'reserve' && L[0].st !== 'done' && L[1].st === 'todo') L[1].st = 'wait'; // l'entrepôt demande l'agence ouverte
  return L;
}
// Une étape : tenue (done), en route (active : tout est en chantier), ou à lancer (open). La Commission écrit pour la première qui est à lancer.
function mandateStep(s) {
  if (mandateState().done[s.id] !== undefined) return 'done';
  const L = mandateParts(s).map(x => x.st);
  return L.every(x => x === 'done') ? 'done' : L.some(x => x === 'todo' || x === 'queued') ? 'open' : 'active';
}
const mandateNow = () => MANDATE.find(s => mandateStep(s) === 'open');
const mandateLate = () => MANDATE.filter(s => mandateDue(s) < state.day && mandateStep(s) !== 'done');
const mandateAsks = id => (mandateNow() || {}).id === id; // sa lettre du moment : les ministres n'écrivent pas la même
// Chaque semaine : une étape tenue l'est pour de bon, et le journal le dit
function mandateWeek() {
  const M = mandateState();
  for (const s of MANDATE) if (M.done[s.id] === undefined && mandateStep(s) === 'done') { M.done[s.id] = state.day; const n = mandateNow(); addLog(`Commission : demande tenue, ${lowerFirst(s.want)}.${n ? ` La suivante : ${lowerFirst(n.want)}, avant ${mandateWhen(n)}.` : ''}`); }
}
// Ce qu'on peut faire tout de suite pour l'étape demandée
function mandateLevers(s) {
  const out = [];
  for (const x of mandateParts(s)) {
    if (x.st !== 'todo') continue;
    if (s.more) { const C = state.channels.visiwani, q = C.qualPerYear || IMMIGRATION.visiwani.qualPerYear; out.push({ id: 'skilled', label: `Faire venir ${fmtP(q)} qualifiés par an de Visiwani`, when: 'Un navire au début de chaque trimestre', on: true, text: `Des hommes seuls, sous contrat de ${fmt(C.years)} ans${C.quotaPerYear > 0 && immigPolicy() !== 'qualifiee' ? `, avec ${fmtP(C.quotaPerYear)} ouvriers (N) par an` : ''}. Les nombres se règlent à l’Intérieur, Immigration.`, run: () => { C.open = true; C.qualPerYear = q; updateLabor(); addLog(`L’Intérieur ouvre le canal ${affDe(IMMIGRATION.names.visiwani)} : ${fmtP(q)} ouvriers qualifiés par an.`); return null; } }); }
    else if (s.id === 'abroad') out.push(crewWhy(ABROAD.base) && gradsLever(true), ...ABROAD.places.map(c => ({ c, why: embWhy(c), I: placeInterest(c) })).sort((a, b) => !!a.why - !!b.why || b.I.v - a.I.v || relationOf(b.c) - relationOf(a.c)).slice(0, 3).map((o, i) => ({ id: 'post:' + o.c, x: 'post', label: `Un comptoir à ${extName(o.c)}`, when: `Dans ${bP(ABROAD.openDays / 7 + ROUTES[baseOf(o.c)].weeks)} semaines`, cost: embCost(o.c), on: i === 0 && !o.why, why: o.why, text: `${o.I.why}.`, run: () => embOpen(o.c) }))); // un comptoir demande un diplômé : s'il n'y en a pas de libre, d'abord de quoi en faire venir
    else if (s.id === 'research' && x.types.length > 1) { const of = t => Object.keys(MINISTRY_HQ.essential).find(m => hqType(m) === t), n = t => state.facilities.filter(f => !f.ruin && PROJECTS[facilityTemplate(f.type)] && PROJECTS[facilityTemplate(f.type)].ministry === of(t)).length, best = x.types.slice().sort((a, b) => n(b) - n(a))[0]; out.push(...x.types.map(t => affBuild(t, 1, { x: 'sector', on: t === best, text: `Il ouvre ${BLOCKED_WITHOUT_HQ[of(t)]}.` }))); }
    else out.push(affBuild(x.types[0], 1, { on: true, near: s.id === 'school' ? schoolSpots() : s.id === 'court' ? courtTowns() : null }));
  }
  return out.filter(Boolean);
}

// Les droits : les trois que suit la Justice, les étrangers et la voix publique ; `want` : la marche attendue cette année
function tutorRights(y) {
  const R = justiceRights(), sure = R.some(r => r.step === 3), law = refugeeLaw() !== 'cas', C = councilState(), from = tutorState().met || state.day - 365;
  const broken = C.votes.filter(v => v.day > from && v.result === 'décret tombé').length + (state.journal || []).filter(j => j.day > from && /malgré l’avis du conseil/.test(j.option || '')).length;
  const all = { ...Object.fromEntries(R.map(r => [r.name, r])),
    'Étrangers et réfugiés': { step: law && refugeeOffice() ? sure ? 3 : 2 : law || refugeeOffice() ? 1 : 0, why: !law ? 'Aucune loi ne dit où vont les réfugiés.' : !refugeeOffice() ? 'La loi existe, aucun office ne l’applique.' : 'La loi et l’office fonctionnent.' },
    'Voix publique': { step: { seul: 0, avis: 1, vote: 2 }[C.maker], why: C.maker === 'seul' ? 'Le Gouverneur fait la loi seul.' : broken ? `Le conseil a été contredit ${fmtP(broken)} fois cette année.` : 'Le conseil est entendu.', minus: Math.min(0.5, broken * 0.25) } };
  return TUTOR.rights.map(([name, L]) => ({ name, want: L.reduce((t, [yy, s]) => y >= yy ? s : t, 0), ...(all[name] || { step: 0, why: '' }) })).filter(r => r.want > 0)
    .map(r => ({ label: r.name, value: RIGHT_STEPS[r.step], want: RIGHT_STEPS[r.want], v: clamp(r.step / r.want, 0, 1) - (r.minus || 0), say: `${r.name}, un droit ${RIGHT_STEPS[r.step].toLowerCase()}. ${r.why}`, key: 'right:' + r.name }));
}
// Les cinq axes : chacun une note de 0 à 1, moyenne de ses lignes, plus ce que les faits de l'année y ont ajouté ou retiré
function tutorAxes(y = tutorYear(), S = tutorState()) {
  const out = [], line = (label, value, want, v, say, key) => ({ label, value, want, v: clamp(v, 0, 1), say, key });
  out.push(['rights', tutorRights(y)]);
  const sv = Object.entries(TUTOR_SERVICES).filter(([k]) => k !== 'school' || y >= 1864).map(([k, X]) => { const t = tutorCurve(TUTOR.services[k], y) / 100, v = X.now(); return line(X.name, tutorPct(v), tutorPct(t), t > 0 ? v / t : 1, `${X.full || X.name} : ${tutorPct(v)}, pour ${tutorPct(t)} attendus.`, k); });
  const late = mandateLate(); if (late.length) sv.push(line('Échéances manquées', fmtP(late.length), 'aucune', 1 - late.length * 0.34, `${fmtP(late.length)} échéance${late.length > 1 ? 's' : ''} du mandat ${late.length > 1 ? 'sont passées' : 'est passée'} sans résultat.`, 'late'));
  out.push(['services', sv]);
  if (y >= TUTOR.from.finance && gdpYear() > 0) {
    const P = tutorMoney(y), was = S.snap || {}, d = debtShare(), f = deficitShare(), x = taxShare(), ok = (v, t, old) => v <= t ? 1 : clamp(t / v + (old !== undefined && v < old - 0.02 ? TUTOR.effort : 0), 0, 1); // au-dessus de la cible, mais en baisse : l'effort compte
    out.push(['finance', [line('Dette, du PIB', tutorPct(d), `${P.debt} % au plus`, ok(d, P.debt / 100, was.debt), `La dette publique vaut ${tutorPct(d)} du PIB, pour ${P.debt} % au plus.`, 'debt'),
      line('Déficit, du PIB', tutorPct(f), `${P.deficit} % au plus`, ok(f, P.deficit / 100, was.deficit), `Le déficit atteint ${tutorPct(f)} du PIB, pour ${P.deficit} % au plus.`, 'deficit'),
      line('Recettes propres, du PIB', tutorPct(x), `${P.tax} % au moins`, x / (P.tax / 100), `Le pays ne tire de lui-même que ${tutorPct(x)} de son PIB, pour ${P.tax} % attendus.`, 'tax')]]);
  }
  if (y >= TUTOR.from.diplomacy) { const r = relationOf(HOUSES.tutor); out.push(['diplomacy', [line(`Relation avec ${MARKETS[HOUSES.tutor].name}`, `${fmtP(r)} sur 100`, '45 au moins', r / 45, `La relation avec ${MARKETS[HOUSES.tutor].name} est tombée à ${fmtP(r)} sur 100.`, 'tutor'),
    ...(activeAgreements().length + openHouses().length ? [line('Accords et maisons', fmtP(activeAgreements().length + openHouses().length), 'déclarés', 1, '', 'agree')] : [])]]); }
  if (y >= TUTOR.from.defense) { const n = heldBorders(), t = y > TUTOR.from.defense ? 3 : 2; out.push(['defense', [line('Frontières tenues', fmtP(n), fmtP(t), n / t, `${n ? `${fmtP(n)} frontière${n > 1 ? 's' : ''} sur ${fmtP(t)} ${n > 1 ? 'sont tenues' : 'est tenue'}` : 'Aucune frontière n’est tenue'} par une garnison.`, 'border')]]); }
  return out.filter(([, L]) => L.length).map(([id, L]) => {
    const facts = S.facts.filter(f => f.axis === id && f.day > (S.met || 0)), base = L.reduce((t, l) => t + l.v, 0) / L.length;
    return { id, name: TUTOR.axes[id], lines: L, facts, score: clamp(base + facts.reduce((t, f) => t + f.w, 0), 0, 1), worst: L.slice().sort((a, b) => a.v - b.v)[0] };
  });
}
const tutorMark = v => v >= TUTOR.pass ? ['tenu', 'st-pour'] : v >= TUTOR.fail ? ['en retard', 'st-reserve'] : ['manqué', 'st-contre'];

// ---------- La réunion du 15 décembre ----------
const tutorSeat = y => (TUTOR.fifth.find(x => y <= x[0]) || TUTOR.fifth[TUTOR.fifth.length - 1])[1];
const tutorMembers = y => [['Bahari', 'finance', 2, 'bahari'], ['Irin', 'defense', 1, 'irin'], ['Mashakiri', 'finance', 1, 'mashakiri'], [tutorSeat(y), 'rights', 1, Object.keys(MARKETS).find(k => MARKETS[k].name === tutorSeat(y)) || null]];
function tutorVotes(axes, y, ask = 0) {
  const all = axes.reduce((t, a) => t + a.score, 0) / axes.length;
  return tutorMembers(y).map(([who, look, n, rel]) => {
    const A = axes.find(a => a.id === look) || axes[0], r = rel ? (relationOf(rel) - 50) / TUTOR.relDiv : 0, v = all * (1 - TUTOR.look) + A.score * TUTOR.look + r - ask;
    return { who, n, look: A.name, v, say: v >= TUTOR.pass ? 1 : v < TUTOR.fail ? -1 : 0, why: Math.abs(r) > 0.06 ? r > 0 ? 'nous veut du bien' : 'ne nous fait pas confiance' : `regarde d’abord : ${A.name.toLowerCase()}` };
  });
}
const tutorVerdict = V => { const n = s => V.filter(x => x.say === s).reduce((t, x) => t + x.n, 0); return n(1) >= 3 ? 'favorable' : n(-1) >= 3 ? 'defavorable' : 'reserve'; };
// Le rapport pèse sur la réunion : ce qu'on met en avant, ce qu'on reconnaît, ce qu'on tait
function tutorMeeting() {
  const T = tutorState(), y = tutorYear(), R = T.report, axes = tutorAxes(y), r = makeRng(state.seed * 397 + y * 31), before = T.opinions[0];
  for (const a of axes) {
    if (R.front === a.id) a.score = Math.min(1, a.score + TUTOR.front);
    if (R.own === a.id) a.score = Math.min(1, a.score + TUTOR.own);
    if (R.hide === a.id) { if (r() < TUTOR.leak) { a.score = Math.max(0, a.score - TUTOR.hideCost); T.hidden = a.name; changeRelation(HOUSES.tutor, -5); } else a.score = Math.max(a.score, TUTOR.pass); }
  }
  const V = tutorVotes(axes, y, R.ask === 'aid' ? TUTOR.askCost : 0), verdict = tutorVerdict(V), twice = verdict === 'defavorable' && before && before.verdict === 'defavorable' && before.year === y - 1;
  const f = twice ? TUTOR.endow.twice : TUTOR.endow[verdict] + (verdict === 'favorable' && R.ask === 'aid' ? TUTOR.aid : 0), base = endowmentBaseFor(y + 1, gdpYear()) * fxM('endowment');
  T.opinions.unshift({ year: y, day: state.day, verdict, twice: !!twice, f, amount: Math.round(base * f), diff: Math.round(base * (f - 1)), votes: V.map(({ who, n, say, why }) => ({ who, n, say, why })), axes: axes.map(a => ({ id: a.id, name: a.name, score: a.score, worst: a.worst.say || '', v: a.worst.v })), hidden: T.hidden || null, asked: R.ask || null });
  T.opinions = T.opinions.slice(0, 30); T.factor = { year: y + 1, f }; T.hidden = null;
  if (verdict === 'favorable') T.law = null; else if (verdict === 'defavorable') T.law = tutorLaw(y) || T.law;
  if (R.ask === 'delay') for (const a of T.asks) a.until += 365;
  T.snap = { debt: debtShare(), deficit: deficitShare() }; T.report = {}; T.met = state.day;
  addLog(`Commission de tutelle : avis ${TUTOR.words[verdict]} pour ${y}. Dotation de ${y + 1} : ${f === 1 ? 'inchangée' : `${fmtSigned(Math.round((f - 1) * 100))} %`}.`);
  journalOfficiel('governor', 'Commission de tutelle', `Avis de l’année ${y}`, `${paraUp(TUTOR.words[verdict])}, dotation ${f === 1 ? 'inchangée' : `${fmtSigned(Math.round((f - 1) * 100))} %`}`);
}
// La loi qu'un avis défavorable impose : celle du droit le plus en retard qu'une loi peut faire monter
function tutorLaw(y) {
  const L = tutorRights(y).filter(r => r.v < 1).sort((a, b) => a.v - b.v);
  for (const r of L) for (const [law, ch] of TUTOR.laws[r.label] || []) if (Object.entries(ch).every(([k, o]) => voletWritten(k) && voletCur(k) !== o && !voletLocked(k, o))) return { law, changes: ch, right: r.label, day: state.day, until: tutorDate([10, 1], y + 1), no: tutorState().no++ };
  return null;
}
const tutorLawDone = L => Object.entries(L.changes).every(([k, o]) => voletCur(k) === o);

// ---------- Ses demandes : un résultat, une date ----------
// bad() : la situation mérite une lettre ; goal() : ce qu'elle attend ; ok(goal) : tenu ; levers : ce qu'on peut faire tout de suite
const svcAsk = (k, type, days, lever) => ({ axis: 'services', days, from: 1862, bad: y => { const t = tutorCurve(TUTOR.services[k], y) / 100, v = TUTOR_SERVICES[k].now(); return t > 0.05 && v < t * 0.6 ? 1 - v / t : 0; },
  goal: y => Math.min(tutorCurve(TUTOR.services[k], y) / 100, TUTOR_SERVICES[k].now() + 0.15), now: TUTOR_SERVICES[k].now, ok: g => TUTOR_SERVICES[k].now() >= g - 0.005, say: tutorPct, name: TUTOR_SERVICES[k].full || TUTOR_SERVICES[k].name, levers: lever });
const farCells = f => state.cells.filter(c => isLandCell(c) && c.pop > 30).sort((a, b) => b.pop * (1 - f(b)) - a.pop * (1 - f(a)));
const TUTOR_ASKS = {
  shelter: { axis: 'rights', days: 120, from: 1866, bad: () => { const w = (state.refugees || {}).wait || 0; return w >= 80 ? Math.min(1.2, w / 200) : 0; }, goal: () => 10, now: () => Math.round((state.refugees || {}).wait || 0), ok: g => ((state.refugees || {}).wait || 0) <= g, say: fmtP, name: 'Réfugiés sans abri',
    levers: () => [affBuild('refugeeCamp', 1, { near: nearBorder(), first: true, on: true, text: `${fmtP(REFUGEES.places)} places près de la frontière.` }), officeLever(true)] },
  police: svcAsk('police', 'police', 365, () => [affBuild('police', 1, { near: farCells(c => c.coverage || 0), on: true, text: 'Là où les gens sont le plus loin d’un poste.' })]),
  admin: svcAsk('admin', 'civil', 365, () => [affBuild('civil', 1, { near: farCells(c => c.coverage || 0), on: true, text: 'Naissances, mariages, décès, et l’impôt qui suit.' }), affBuild('police', 1, { near: farCells(c => c.coverage || 0), on: true, text: 'Un poste porte aussi la présence de l’État.' })]),
  health: svcAsk('health', 'dispensary', 365, () => [affBuild('dispensary', 1, { near: farCells(c => c.health || 0), on: true, text: 'Des soins là où il n’y en a pas.' })]),
  school: { ...svcAsk('school', 'primarySchool', 540, () => [affBuild('primarySchool', 1, { near: schoolSpots(), on: true, text: `${fmtP(SCHOOL.size * 6)} places. Il y faut six maîtres (Q) et un directeur (T).` })]), from: 1865 },
  debt: { axis: 'finance', days: 365, from: 1865, bad: y => { const t = tutorMoney(y).debt / 100, d = debtShare(); return d > t * 1.25 ? Math.min(1, d / t - 1) * 0.9 : 0; }, goal: y => Math.max(tutorMoney(y).debt / 100, debtShare() - 0.05), now: debtShare, ok: g => debtShare() <= g + 0.002, say: v => `${tutorPct(v)} du PIB`, name: 'Dette publique',
    levers: () => AFFAIRS.cash.options().filter(o => o && ['tax', 'customs', 'over', 'corps'].includes(o.id)) },
  judge: { axis: 'rights', days: 365, from: 1873, bad: () => { const d = justiceState().delay; return !justiceFounded() ? 1 : d > JUSTICE.lostMonths ? Math.min(1, d / 24) : 0; }, goal: () => JUSTICE.fairMonths * 2, now: () => justiceFounded() ? justiceState().delay : JUSTICE.maxMonths, ok: g => justiceFounded() && justiceState().delay <= g, say: v => `${fmtP(v)} mois`, name: 'Attente d’un jugement', levers: () => AFFAIRS.court.options({ d: {}, v: 9 }).filter(o => o && o.x !== 'law') },
  border: { axis: 'defense', days: 365, from: 1866, bad: () => heldBorders() < 3 ? (3 - heldBorders()) / 3 : 0, goal: () => Math.min(3, heldBorders() + 1), now: heldBorders, ok: g => heldBorders() >= g, say: fmtP, name: 'Frontières tenues', levers: () => [affBuild(foundationDone('outpost') ? 'borderPost' : 'outpost', 1, { on: true, text: 'Il lui faudra ensuite une garnison, dans le plafond de la Défense.' })] },
};
function tutorAsks() {
  const T = tutorState(), y = tutorYear();
  for (const a of T.asks.slice()) {
    const K = TUTOR_ASKS[a.kind];
    if (K.ok(a.goal)) { T.asks.splice(T.asks.indexOf(a), 1); tutorFact(K.axis, TUTOR.kept, `Demande tenue : ${K.name.toLowerCase()}, ${K.say(K.now())}.`); addLog(`Commission : demande tenue (${K.name.toLowerCase()}, ${K.say(K.now())}). Elle en prend acte.`); }
    else if (state.day >= a.until) { T.asks.splice(T.asks.indexOf(a), 1); T.asked[a.kind] = state.day; tutorFact(K.axis, -TUTOR.broken, `Demande manquée : ${K.name.toLowerCase()}, ${K.say(K.now())} au lieu de ${K.say(a.goal)}.`); addLog(`Commission : demande manquée (${K.name.toLowerCase()}). Elle pèsera sur l’avis de décembre.`); pushEvent('tutor:' + a.no, 2, `La Commission attendait un résultat, il n’est pas là : ${K.name.toLowerCase()}, ${K.say(K.now())} au lieu de ${K.say(a.goal)}.`, { id: 'commission' }); }
  }
  if (T.law && tutorLawDone(T.law)) { tutorFact('rights', TUTOR.kept, `Loi demandée adoptée : ${councilLaw(T.law.law).name.toLowerCase()}.`); T.law = null; }
  else if (T.law && state.day >= T.law.until) { tutorFact('rights', -TUTOR.broken, `Loi demandée restée sans suite : ${councilLaw(T.law.law).name.toLowerCase()}.`); T.law = null; }
  if (y < TUTOR.first || state.day < T.nextAsk || T.asks.length >= TUTOR.maxAsks) return;
  const x = Object.entries(TUTOR_ASKS).filter(([k, K]) => y >= K.from && !T.asks.some(a => a.kind === k) && state.day - (T.asked[k] ?? -1e9) > TUTOR.askDays).map(([k, K]) => [k, K, K.bad(y)]).filter(([, , v]) => v > 0).sort((a, b) => b[2] - a[2])[0];
  if (!x) return;
  const [kind, K] = x; T.asks.push({ no: T.no++, kind, goal: K.goal(y), base: K.now(), day: state.day, until: state.day + K.days }); T.asked[kind] = state.day; T.nextAsk = state.day + TUTOR.askEvery;
}
// Chaque jour : les demandes le 1er du mois, le rapport qui part tout seul le 5 décembre, la réunion le 15
function tutorDay() {
  const T = tutorState(), d = gameDate(), y = d.getUTCFullYear();
  if (d.getUTCDate() === 1) tutorAsks();
  if (state.day % 7 === 0) { mandateWeek(); fiveWeek(); }
  if (y < TUTOR.first) return;
  if (state.day === tutorDate(TUTOR.due) && T.sent !== y) { T.sent = y; T.report = {}; tutorFact('diplomacy', -TUTOR.unsigned, 'Le rapport de l’année est arrivé sans votre signature.'); addLog('Commission : le Cabinet envoie le rapport annuel sans la signature du Gouverneur.'); }
  if (state.day === tutorDate(TUTOR.meet) && T.skip !== y && !(T.opinions[0] && T.opinions[0].year === y)) tutorMeeting();
}

// ---------- Les pièces du parapheur ----------
AFF_BYE.tutelle = ['Nous ne demandons pas comment. Nous demandons quand.', 'La Commission lit tout, et n’oublie pas.', 'Ce territoire vous est confié, il ne vous est pas donné.', 'Nous serions heureux d’être démentis par les faits.', 'Veuillez croire à notre patience. Elle a une date.'];
const tutorSign = () => `${tutorPresident()}, qui préside la Commission`;
const askOf = a => tutorState().asks.find(x => x.no === Number(a.key.split(':')[1]));
const TUTOR_OPEN = {
  shelter: ['on nous dit que {n} personnes dorment dehors à votre frontière. Un pays sous tutelle ne laisse pas faire cela.', 'les journaux de Bahari parlent de {n} réfugiés sans toit. Nous préférerions lire autre chose.', 'la guerre d’Aarin n’est pas la vôtre. Les {n} personnes qu’elle pousse chez vous le sont.'],
  police: ['{n} seulement de vos habitants vivent à portée d’un poste. Les autres règlent leurs affaires eux-mêmes.', 'hors des villes, personne ne répond quand on appelle. {n} des habitants ont un poste à portée.', 'une loi que personne ne porte n’existe pas. {n} de vos gens ont un poste à portée.'],
  admin: ['l’État n’existe que pour {n} de vos habitants. Pour les autres, il est une rumeur.', 'vous gouvernez un pays dont vous connaissez {n} des habitants.', 'nous avons confié à Rasi un territoire entier. Vous en administrez {n}.'],
  health: ['{n} de vos habitants peuvent voir un soignant. Les autres attendent que la fièvre passe.', 'on meurt encore de peu, chez vous. {n} des habitants vivent à portée de soins.', 'nos médecins sont revenus inquiets : {n} des habitants à portée de soins.'],
  school: ['{n} de vos enfants vont en classe. Il faudra des gens pour signer les papiers de ce pays dans vingt ans.', 'nous avons compté les écoliers : {n} de ceux qui ont l’âge.', 'un pays qui n’apprend pas à lire restera sous tutelle. {n} de vos enfants vont à l’école.'],
  debt: ['votre dette atteint {n}. Un pays endetté n’est pas un pays libre, et le vôtre ne l’est pas encore.', 'nous avons relu vos comptes deux fois. La dette vaut {n}.', 'vos prêteurs sont patients. Nous le sommes moins : {n} de dette.'],
  judge: ['on attend un jugement {n} chez vous. À ce compte, le droit est une loterie.', 'un tribunal qui répond après {n} ne juge plus rien, il classe.', 'des marchands se plaignent à nous, faute de juge chez vous. L’attente : {n}.'],
  border: ['nous avons regardé la carte. Trois pays vous bordent, et {n} frontière(s) sont tenues.', 'n’importe qui entre à Rasi par le nord. Frontières tenues : {n} sur trois.', 'un voisin en guerre teste toujours la porte la moins gardée. Vous en gardez {n} sur trois.'],
};
const mandateOf = a => MANDATE.find(s => s.id === a.key.split(':')[1]);
Object.assign(AFFAIRS, {
  mandate: { // le calendrier : la demande du moment
    subject: 'mandate', ministry: 'governor', sort: () => 'tutelle', by: 'Commission de tutelle', sign: tutorSign, band: 'Lettre de la Commission', head: 'Ce qu’on peut faire', act: 'Agir', empty: 'Rien ne se commande d’ici aujourd’hui. La page Mandat dit ce qui manque.', afterTitle: 'Le calendrier',
    check: () => { const s = mandateNow(); return s && mandateParts(s).some(x => x.st === 'todo') ? [{ key: 'mandate:' + s.id, prio: 85, v: 0, d: { q: fmtP(laborPool('Q')) } }] : []; }, // déjà commandé, il attend son tour : plus de lettre, la page Mandat le dit
    title: a => { const s = mandateOf(a); return `La Commission demande ${lowerFirst(s.want)}`; },
    openOf: a => mandateOf(a).say,
    open: [''],
    cause: a => `Ce que cela ouvre : ${lowerFirst(mandateOf(a).opens)}.`,
    after: a => { const s = mandateOf(a), n = MANDATE.slice(MANDATE.indexOf(s) + 1).find(x => mandateStep(x) !== 'done'); return [['Avant', `${mandateWhen(s)}${mandateDue(s) < state.day ? ', la date est passée' : ''}`], ...(n ? [['Ensuite', `${lowerFirst(n.want)}, avant ${mandateWhen(n)}`]] : []), ['Sinon', 'une échéance manquée pèse sur l’avis de décembre']]; },
    options: a => mandateLevers(mandateOf(a)),
  },
  tutorAsk: {
    subject: 'mandate', ministry: 'governor', sort: () => 'tutelle', by: 'Commission de tutelle', sign: tutorSign, band: 'Lettre de la Commission', head: 'Ce qu’on peut faire', act: 'Agir', empty: 'Rien ne se commande d’ici aujourd’hui. Dans un district, c’est lui qui bâtit ses postes et ses soins, quand ses recettes le permettent : aidez-le par sa dotation (Intérieur, Districts).', afterTitle: 'Ce qu’elle attend',
    check: () => tutorState().asks.filter(a => state.day - a.day < 60).map(a => ({ key: 'tutorAsk:' + a.no, prio: 82, v: Math.round(a.base * 100), d: { n: TUTOR_ASKS[a.kind].say(TUTOR_ASKS[a.kind].now()) } })),
    title: a => { const x = askOf(a); return x ? `La Commission s’inquiète : ${TUTOR_ASKS[x.kind].name.toLowerCase()}` : 'Une demande close'; },
    openOf: (a, i) => { const x = askOf(a); return x ? TUTOR_OPEN[x.kind][i % 3] : 'cette demande n’a plus d’objet.'; },
    open: ['', '', ''],
    cause: () => 'Nous ne vous dirons pas comment faire : vous gouvernez ce territoire. Nous vous disons ce que nous voulons y trouver, et quand.',
    after: a => { const x = askOf(a), K = x && TUTOR_ASKS[x.kind]; return x ? [['Aujourd’hui', K.say(K.now())], [`Avant le ${shortDate(x.until)}`, `${K.say(x.goal)}${['debt', 'judge', 'shelter'].includes(x.kind) ? ' au plus' : ' au moins'}`], ['Sinon', 'l’avis de décembre s’en ressentira']] : []; },
    options: a => { const x = askOf(a); return x ? TUTOR_ASKS[x.kind].levers() : []; },
  },
  tutorLaw: {
    subject: 'mandate', ministry: 'governor', sort: () => 'tutelle', by: 'Commission de tutelle', sign: tutorSign, band: 'Lettre de la Commission', head: 'Votre réponse', act: 'Répondre', afterTitle: 'Ce qu’elle attend',
    check() { const L = tutorState().law; return L && !tutorLawDone(L) && state.day - L.day < 240 ? [{ key: 'tutorLaw:' + L.no, prio: 84, v: 0, d: {} }] : []; },
    title: () => { const L = tutorState().law; return L ? `Une loi exigée : ${L.right.toLowerCase()}` : 'Une loi exigée'; },
    openOf: (a, i) => ['après l’avis de décembre, la Commission ne se contente plus de regarder. Elle demande une loi.', 'nous vous laissons les moyens, pas le sujet : il y faut une loi, et cette année.', 'un droit que rien n’écrit n’existe pas. Nous vous demandons de l’écrire.'][i % 3],
    open: ['', '', ''],
    cause: () => { const L = tutorState().law; return L ? `Le droit en cause : ${L.right.toLowerCase()}. Le texte attendu : « ${changesText(L.changes)} », dans la ${councilLaw(L.law).name.toLowerCase()}.${lawWay(L.law) === 'session' ? ' Votre conseil peut le refuser ; ce sera alors à vous de le convaincre.' : ''}` : ''; },
    after: () => { const L = tutorState().law; return L ? [[`Avant le ${shortDate(L.until)}`, 'la loi inscrite au registre'], ['Sinon', 'un droit manqué de plus en décembre']] : []; },
    options() {
      const T = tutorState(), L = T.law; if (!L) return [];
      const v = lawLever(L.law, L.changes, `Porter la loi « ${changesText(L.changes)} »`, 'Le texte de la Commission, tel quel.', true);
      return [v && { ...v, x: 'law' }, !L.asked && { id: 'delay', x: 'law', label: 'Demander un an de plus', when: 'Une seule fois', on: false, text: 'Vous plaidez que le pays n’est pas prêt. Elle accepte, et le retient un peu contre vous.', run: () => { L.asked = true; L.until += 365; L.day = state.day; tutorFact('rights', -0.05, 'Un an de délai demandé pour une loi.'); return null; } },
        !v && { id: 'see', x: 'law', label: 'Attendre la prochaine session', when: '', on: false, why: 'Cette loi ne peut pas changer aujourd’hui.', text: 'Le texte est déjà sur la table, ou la loi a changé il y a moins d’un an.', run: () => null }];
    },
  },
  tutorCanal: {
    subject: 'mandate', ministry: 'governor', sort: () => 'tutelle', by: 'Commission de tutelle', sign: tutorSign, band: 'Lettre de la Commission', head: 'Votre réponse', act: 'Répondre',
    check() { const C = tutorState().canal; return C && state.day - C.day < 60 ? [{ key: 'tutorCanal:' + C.day, prio: 83, v: 0, d: { p: MARKETS[C.country].name } }] : []; },
    title: () => 'Une question posée dans notre dos',
    open: ['nous apprenons que vous interrogez {p} en secret, par sa maison de commerce. Nous aurions aimé l’apprendre de vous.', 'il existe un chemin pour parler à {p}. Il passe par nous.', 'un marchand de {p} a parlé, comme parlent les marchands. Nous vous écoutons.'],
    cause: () => 'La diplomatie de Rasi reste sous notre contrôle. Une question discrète est encore une question.',
    after: () => [['Sans réponse', 'elle tiendra le fait pour avoué, et pour caché']],
    options: () => [{ id: 'own', x: 'a', label: 'Le reconnaître', when: 'Tout de suite', on: true, text: 'Le fait figurera au rapport de l’année. La relation avec Bahari remonte de 3.', run: () => { tutorState().canal = null; tutorFact('diplomacy', -0.1, 'Une question secrète, découverte puis reconnue.'); changeRelation(HOUSES.tutor, 3); return null; } },
      { id: 'deny', x: 'a', label: 'Le nier', when: 'Tout de suite', on: false, text: 'Une fois sur deux, on vous croit et rien ne reste. Sinon, le mensonge pèse plus lourd que la question.', run: () => { const C = tutorState().canal; tutorState().canal = null; if (makeRng(state.seed * 613 + C.day)() < 0.5) tutorFact('diplomacy', -0.3, 'Une question secrète, niée contre l’évidence.'); return null; } }],
  },
  tutorReport: {
    subject: 'mandate', ministry: 'governor', sort: () => 'tutelle', band: 'Rapport annuel à la Commission', head: 'Ce que nous allons dire', act: 'Remettre', stop: () => true,
    check() { const y = tutorYear(), T = tutorState(); return y >= TUTOR.first && T.sent !== y && state.day >= tutorDate(TUTOR.report) && state.day < tutorDate(TUTOR.due) ? [{ key: 'tutorReport:' + y, prio: 86, v: y, d: { y } }] : []; },
    byes: ['Je n’ai rien inventé. J’ai seulement choisi l’ordre des pages.', 'Un rapport se lit deux fois : quand il arrive, et quand il manque.', 'Signez, et je le fais partir par le prochain navire.'],
    sum: () => ({ title: 'Ce qui se joue', rows: [['La dotation de l’an prochain', `environ ${fmt(Math.round(endowmentBaseFor(tutorYear() + 1, gdpYear()) * fxM('endowment')))}`], ['Avis favorable', `+${fmtP((TUTOR.endow.favorable - 1) * 100)} %`], ['Avis défavorable', `−${fmtP((1 - TUTOR.endow.defavorable) * 100)} %${tutorState().opinions[0] && tutorState().opinions[0].verdict === 'defavorable' ? `, et −${fmtP((1 - TUTOR.endow.twice) * 100)} % cette fois` : ''}`]] }),
    title: a => `Notre rapport de l’année ${a.d.y}`,
    open: ['la Commission se réunit le 15 décembre. Voici ce qu’elle verra de nous, avec ou sans notre rapport.', 'j’ai préparé le rapport de l’année. Il ne manque que votre manière de le raconter.', 'nos comptes, nos écoles, nos juges : tout tient en trois pages. Ils liront surtout la première.'],
    cause() { const A = tutorAxes().slice().sort((a, b) => b.score - a.score), b = A[0], w = A[A.length - 1]; return `Notre meilleur chapitre : ${b.name.toLowerCase()}. Le plus faible : ${w.name.toLowerCase()}. ${w.worst.say || (w.facts[0] ? w.facts[0].text : '')}`; },
    after: () => [['Le 5 décembre', 'le rapport part tel quel, sans votre signature'], ['Le 15 décembre', 'cinq voix, un avis, et la dotation de l’an prochain']],
    options() {
      const T = tutorState(), A = tutorAxes().slice().sort((a, b) => b.score - a.score), w = A[A.length - 1], set = (k, v) => () => { T.report[k] = v; T.sent = tutorYear(); return null; }, late = T.asks.length;
      return [...A.slice(0, 2).filter(a => a !== w).map((a, i) => ({ id: 'front:' + a.id, x: 'front', label: `Mettre en avant : ${a.name.toLowerCase()}`, when: 'La première page : il comptera un peu plus', on: i === 0, text: '', run: set('front', a.id) })),
        { id: 'own', x: 'weak', label: `Reconnaître : ${w.name.toLowerCase()}`, when: 'La deuxième page', on: true, text: 'Nous le disons avant qu’ils ne le trouvent : ils en tiennent compte.', run: set('own', w.id) },
        w.score < TUTOR.pass && { id: 'hide', x: 'weak', label: `Passer sous silence : ${w.name.toLowerCase()}`, when: 'Une fois sur trois, cela se sait', on: false, text: 'Le chapitre passe pour bon. S’ils le découvrent, il s’effondre.', run: set('hide', w.id) },
        late > 0 && { id: 'delay', x: 'ask', label: `Demander un an de plus pour ${late > 1 ? 'ses demandes' : 'sa demande'}`, when: `Accordé : ${late > 1 ? 'les dates reculent' : 'la date recule'} d’autant`, on: false, text: '', run: set('ask', 'delay') },
        { id: 'aid', x: 'ask', label: 'Demander une dotation plus forte', when: 'Seulement si l’avis est favorable', on: false, text: `${fmtP(TUTOR.aid * 100)} % de plus. S’ils hésitent, la demande agace.`, run: set('ask', 'aid') }];
    },
  },
  tutorOpinion: {
    subject: 'mandate', ministry: 'governor', sort: () => 'tutelle', by: 'Commission de tutelle', sign: tutorSign, band: 'Avis de la Commission', head: 'Ce qu’elle a jugé', afterTitle: 'Ce que cela change', stop: () => true, none: 'Un avis : rien à décider.',
    check() { const o = tutorState().opinions[0]; return o && state.day - o.day < 100 ? [{ key: 'tutorOpinion:' + o.year, prio: 87, v: o.year, d: { y: o.year } }] : []; },
    title: () => { const o = tutorState().opinions[0]; return o ? `Avis ${TUTOR.words[o.verdict]} pour l’année ${o.year}` : 'L’avis de la Commission'; },
    openOf: (a, i) => { const o = tutorState().opinions[0]; return !o ? 'l’avis est rendu.' : { favorable: ['la Commission a lu votre rapport avec satisfaction. Cela n’arrive pas si souvent.', 'Rasi tient ses engagements. Nous le disons, et nous le payons.', 'l’année a été bonne. Nous n’avons trouvé que des remarques à faire, et peu.'], reserve: ['la Commission prend acte. Elle n’applaudit pas, elle ne sanctionne pas.', 'il y a du travail fait, et du travail laissé. Nous attendrons un an pour en dire plus.', 'nos cinq voix ne se sont pas accordées. Cela dit assez bien votre année.'], defavorable: ['la Commission ne peut pas approuver l’année écoulée.', 'nous avons cherché des raisons d’être patients. Nous n’en avons pas trouvé assez.', o.twice ? 'deux années de suite, la même déception. La patience a un prix, et vous allez le payer.' : 'ce que nous avons lu ne ressemble pas à ce qui avait été promis.'] }[o.verdict][i % 3]; },
    open: ['', '', ''],
    cause() { const o = tutorState().opinions[0]; if (!o) return ''; const A = o.axes.slice().sort((a, b) => a.score - b.score), w = A[0], b = A[A.length - 1]; return `${o.hidden ? `Votre rapport oubliait un chapitre : ${o.hidden.toLowerCase()}. Nous l’avons lu ailleurs. ` : ''}${w.score < TUTOR.pass ? `Le point le plus faible : ${w.name.toLowerCase()}. ${w.worst}` : 'Aucun chapitre ne nous inquiète.'}${b.id !== w.id && b.score >= TUTOR.pass ? ` Le meilleur : ${b.name.toLowerCase()}.` : ''}`; },
    after() { const o = tutorState().opinions[0], L = tutorState().law; return o ? [[`Dotation de ${o.year + 1}`, o.f === 1 ? 'inchangée' : `${fmtSigned(Math.round((o.f - 1) * 100))} %, soit ${fmtSigned(o.diff)}`], ...(o.verdict === 'defavorable' && L ? [['Une loi exigée', `« ${changesText(L.changes)} »`]] : []), ...(o.asked === 'delay' ? [['Vos délais', 'accordés pour un an']] : [])] : []; },
    sum: () => { const o = tutorState().opinions[0]; return { title: 'La dotation', rows: !o ? [] : [[`En ${o.year + 1}`, `environ ${fmt(o.amount)}`], ['Sans cet avis', fmt(o.amount - o.diff)], ['En caisse', fmt(Math.round(Math.max(0, state.treasury)))]] }; },
    table() { const o = tutorState().opinions[0]; return o ? [...o.axes.map(a => [a.name, `<b class="${tutorMark(a.score)[1]}">${tutorMark(a.score)[0]}</b>`]), ...o.votes.map(v => [`${v.who}${v.n > 1 ? `, ${fmtP(v.n)} voix` : ''}`, `<b class="${v.say > 0 ? 'st-pour' : v.say < 0 ? 'st-contre' : 'st-reserve'}">${v.say > 0 ? 'pour' : v.say < 0 ? 'contre' : 'réservé'}</b> : ${esc(v.why)}`])] : []; },
    options: () => [],
  },
});
// Partie antérieure (SAVE_VERSION 86) : la Commission commence à juger à la prochaine réunion ; rien du passé n'est retenu
function migrateTutor() {
  state.tutor = null; const T = tutorState(), y = tutorYear(); T.met = state.day;
  if (state.day >= tutorDate(TUTOR.report)) { T.sent = y; T.skip = y; }
  addLog('Commission de tutelle : elle lit désormais un rapport en novembre, rend un avis le 15 décembre, et sa dotation en dépend. Elle écrit quand un résultat se fait attendre.');
}
// Partie antérieure (SAVE_VERSION 110) : le calendrier remplace les échéances d'avant. Ce qui est déjà fait est tenu ; ce qui manque garde sa date,
// ou reçoit un an pour la première étape et quatre mois de plus par étape suivante
function migrateMandate() {
  state.mandate = null; const M = mandateState(), J = state.justice || {}; let n = 0;
  for (const s of MANDATE) {
    if (mandateStep(s) === 'done') { M.done[s.id] = -1; continue; } // tenue avant le calendrier : jour inconnu
    const d = dateOf(state.day), late = yearDay(d.getUTCFullYear(), d.getUTCMonth() + 13 + 4 * n++, 0), from = s.id === 'court' && J.dueYear ? yearDay(J.dueYear, 12, 0) : 0;
    if (Math.max(late, from) > mandateDue(s)) M.due[s.id] = Math.max(late, from);
  }
  if (state.justice) delete state.justice.dueYear;
  addLog('Commission de tutelle : elle fait maintenant une demande à la fois, avec une date et ce que cela ouvre (Cabinet, Mandat). Ce qui était déjà bâti compte ; pour le reste, vous avez au moins un an.');
}
