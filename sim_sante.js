'use strict';
// Rasi – la santé, à partir des malades (24 décembre 2026, décision de l'auteur) : de quoi l'on tombe malade, qui est soigné, qui meurt, ce que le travail y perd.
// Le paludisme d'abord : il est là toute l'année, monte avec les pluies, tue les petits enfants et prend des journées aux adultes. Données : MED, WARDS, MED_STEPS
// (data_institutions_publiques.js). Les épidémies des villes et des camps restent dans sim_population.js (healthMonth) ; elles se comptent ici.

const MED_CAUSES = { malaria: 'Paludisme', water: 'Maladies de l’eau', birth: 'Naissances', accident: 'Accidents du travail', epidemic: 'Épidémies' };
const medState = () => state.med = state.med || { m: {}, y: { year: gameDate().getUTCFullYear(), by: {} }, hist: [], carry: {}, by: {}, fresh: {}, pops: {}, visits: 0, lost: 0, steps: {}, quinine: { stock: 0, orders: [], policy: 'sick', auto: true, met: 0, need: 0, plan: 0, used: 0 } };
const careLaw = () => chosenOption('health', 'payeur');
const medStep = k => { const s = ((state.med || {}).steps || {})[k]; return !!(s && s.done); };
// Une ligne du registre des malades, par cause, pour le mois et pour l'année
function medNote(k, cases, treated, dead) {
  const M = medState(), y = dateOf(state.day - 15).getUTCFullYear();
  if (M.y.year !== y) { M.hist.push({ year: M.y.year, by: M.y.by, pop: Math.round(totalPopulation()) }); if (M.hist.length > 30) M.hist.shift(); M.y = { year: y, by: {} }; }
  for (const S of [M.m, M.y.by]) { const r = S[k] = S[k] || { cases: 0, treated: 0, dead: 0 }; r.cases += cases; r.treated += treated; r.dead += dead; }
}
const medSum = (S, f) => Object.values(S || {}).reduce((t, r) => t + r[f], 0);

// ---------- Les hôpitaux : un médecin, et une équipe par service ouvert ----------
const hospitals = () => state.offices.filter(o => o.type === 'hospital');
const wardsOf = o => o.wards || (o.wards = ['med']); // il ouvre avec la médecine
function setWard(o, k, on) {
  if (!o || !WARDS[k]) return 'Service inconnu.';
  const L = wardsOf(o); if (on === L.includes(k)) return null;
  o.wards = on ? [...L, k] : L.filter(x => x !== k);
  updateLabor(); wardCover();
  addLog(`Hôpital de ${placeName(cellAt(o.x, o.y))} : le service ${WARDS[k].of} ${on ? 'ouvre' : 'ferme'}.`);
  return null;
}
// La part des malades d'une case qu'un service peut prendre : à portée (pleine à 10 km, nulle à 30), dans la limite de ses places. Un service fermé ici envoie ses malades à l'hôpital
// voisin qui l'a, s'il est à portée
function wardCover() {
  const H = hospitals(), cs = state.cells.filter(c => c.pop > 0 || c.wd), eff = H.length ? funded('health') * staffed('health') : 0;
  for (const c of cs) delete c.wd;
  for (const k in WARDS) for (const o of H) {
    if (!wardsOf(o).includes(k)) continue;
    const L = cs.map(c => [c, officeReach(MED.ward.fullKm, MED.ward.zeroKm, o, c)]).filter(x => x[1] > 0 && x[0].pop > 0), tot = L.reduce((t, [c, r]) => t + r * c.pop, 0);
    if (!(tot > 0)) continue;
    const share = Math.min(1, MED.ward.capacity / tot) * eff;
    for (const [c, r] of L) { const w = c.wd = c.wd || {}; w[k] = Math.min(1, (w[k] || 0) + r * share); }
  }
}
const wardAt = (k, c) => (c && c.wd && c.wd[k]) || 0;
// À portée du port, le service des contagieux tient la quarantaine : moins d'épidémies dans tout le pays ; le vaccin en évite une sur trois
const quarantineOn = () => hospitals().some(o => wardsOf(o).includes('cont') && allPorts().some(P => { const d = depotById(P.depotId); return d && Math.hypot(d.x - o.x, d.y - o.y) * MAP.cellKm <= MED.ward.portKm; }));
const outbreakCut = () => (quarantineOn() ? 1 - MED.ward.quarantine : 1) * (medStep('vaccine') ? 2 / 3 : 1);

// ---------- Le paludisme selon le lieu ----------
function malariaLevel(c) {
  if (['river', 'lagoon'].includes(c.terrain) || neighbors4(c).some(n => n.terrain === 'lagoon' || n.terrain === 'river')) return 'very';
  return c.terrain === 'mountain' ? 'low' : c.terrain === 'plateau' || c.terrain === 'pass' ? 'mid' : 'high';
}
// Ceux qui viennent quand même, selon qui paie
function careAccess() {
  const l = careLaw();
  if (l === 'familles') return MED.noFee;
  if (l !== 'employeur') return 1;
  let n = 0; for (const [, sites] of sitesByEnt()) { const h = siteHeads(sites); if (h >= MED.boss.from) n += h; }
  const act = Object.values(state.groups).reduce((t, g) => t + groupActives(g), 0), s = act > 0 ? Math.min(1, n / act) : 0;
  return s + (1 - s) * MED.boss.others;
}
const siteHeads = sites => sites.reduce((t, f) => t + QS.reduce((a, q) => a + (f.workers[q] || 0), 0), 0);
// Le travail perdu sur un site : les malades de l'endroit, et ses propres blessés
const accidentRate = f => (MED.accident.year[f.type] || MED.accident.other) * (1 - MED.accident.watch * Math.min(1, labourAt(f)));
const sickFactor = f => { const c = cellOf(f); return 1 - Math.min(0.5, (c.sick || 0) + accidentRate(f) / 12 * MED.days.accident / 30 * (1 - MED.healed * wardAt('chir', c))); };

// Une pièce tirée au sort dans une liste [objet, poids]
function medPick(L, x) { for (const [o, w] of L) { if (x < w) return o; x -= w; } return L.length ? L[L.length - 1][0] : null; }
// Les morts d'une cause : la part des petits enfants (kids), le reste sur tout le monde, ou sur les seuls actifs (work)
function medDeaths(k, exact, cells, rng, o = {}) {
  const M = medState(), v = (M.carry[k] || 0) + exact, n = Math.floor(v + 1e-9); M.carry[k] = v - n;
  const tot = cells.reduce((t, x) => t + x[1], 0); let done = 0;
  for (let i = 0; i < n && tot > 0; i++) {
    const kid = rng() < (o.kids || 0), age = o.newborn ? 1 : MED.kidAge;
    const G = Object.keys(state.groups).map(g => { const x = state.groups[g], p = groupPop(x); return [g, kid ? kidsOf(x).slice(0, age).reduce((a, b) => a + b, 0) : o.work ? groupActives(x) : p > 1 ? p + (M.fresh[g] || 0) * (MED.fresh - 1) * (o.fresh ? 1 : 0) : 0]; }).filter(x => x[1] > 0);
    const w = G.reduce((t, x) => t + x[1], 0); if (!(w > 0)) continue;
    const g = medPick(G, rng() * w), x = state.groups[g];
    if (kid) { const K = kidsOf(x), a = medPick(K.slice(0, age).map((c, i) => [i, c]).filter(r => r[1] > 0), rng() * K.slice(0, age).reduce((a, b) => a + b, 0)); if (a === null) continue; K[a]--; x.dependents--; }
    else if (o.work) { const q = medPick(QS.map(q => [q, x.actives[q] || 0]).filter(r => r[1] >= 1), rng() * groupActives(x)); if (!q) continue; x.actives[q]--; }
    else if (!killInGroup(x, 1, rng)) continue;
    const c = medPick(cells, rng() * tot); if (c && c.pop >= 1) c.pop--; else removePeople(1);
    demoNote(g, 'deaths', 1); done++;
  }
  return done;
}

// ---------- Le mois des malades (healthMonth, au changement de mois) ----------
function sickMonth() {
  const M = medState(), R = MED, Q = M.quinine, rng = makeRng(state.seed * 7919 + state.week * 17 + 3), mo = (gameDate().getUTCMonth() + 11) % 12, S = R.season[mo];
  M.m = {}; M.month = mo; wardCover();
  // Les nouveaux venus : ce que la population gagne en plus des naissances ; ils s'habituent en deux ans
  const pop = totalPopulation(), births = demoSum((state.demo || {}).m, 'births');
  for (const g in state.groups) {
    const p = groupPop(state.groups[g]), was = M.pops[g], b = (((state.demo || {}).m || {})[g] || {}).births || 0;
    M.fresh[g] = Math.min(p, was === undefined ? (state.week < 60 ? p : 0) : (M.fresh[g] || 0) * (1 - 1 / R.freshMonths) + Math.max(0, p - was - b)); 
  }
  const fresh = pop > 0 ? Math.min(1, Object.values(M.fresh).reduce((a, b) => a + b, 0) / pop) : 0, frail = 1 + (R.fresh - 1) * fresh;
  const k5 = pop > 0 ? Math.min(1, Object.values(state.groups).reduce((t, g) => t + kidsOf(g).slice(0, R.kidAge).reduce((a, b) => a + b, 0), 0) / pop) : 0;
  const access = careAccess(), net = medStep('mosquito') ? 2 / 3 : 1, cells = state.cells.filter(c => c.pop > 0), better = medStep('antisepsis') ? 1.25 : 1;
  // La quinine : arrivée des envois, ce qu'il en faut ce mois-ci, ce qu'il y en a
  for (const o of Q.orders.filter(o => o.due <= state.day)) { Q.stock += o.kg; addLog(`Quinine : ${fmt(o.kg)} kg arrivent de Bahari et partent vers les dispensaires.`); }
  Q.orders = Q.orders.filter(o => o.due > state.day);
  const base = c => { const L = R.malaria[malariaLevel(c)]; return c.pop * ((1 - k5) * L.adult + k5 * L.kid) * frail * net * (1 - R.drainCut * pipeShare(c, 'sewer')); };
  const dose = R.quinine.dose * (medStep('parasite') ? 2 / 3 : 1), guards = Q.policy === 'all', guardKg = c => guards ? c.pop * (k5 + fresh) * (c.health || 0) * access * R.quinine.guard : 0;
  const plan = cells.reduce((t, c) => t + base(c) * (c.health || 0) * access * dose + guardKg(c), 0), need = cells.reduce((t, c) => t + base(c) * S * (c.health || 0) * access * dose + guardKg(c), 0);
  const met = need > 1e-9 ? Math.min(1, Q.stock / need) : 0, used = need * met; Q.stock -= used; Q.met = met; Q.need = need; Q.plan = plan; Q.used = used;
  const power = R.noQuinine + (1 - R.noQuinine) * met;
  // Case par case : le paludisme et les maladies de l'eau
  const P = [], W = []; let visits = 0, lost = 0; M.by = {}; const T = { malaria: [0, 0, 0], water: [0, 0, 0] };
  for (const c of cells) {
    const lv = malariaLevel(c), L = R.malaria[lv], h = (c.health || 0) * access, w = wardAt('med', c) * access, guard = guards ? 1 - R.quinine.guardCut * h * met * Math.min(1, (k5 * 4 + fresh)) : 1;
    const cases = base(c) * S * guard, dead = c.pop * L.death / 12 * S * frail * net * guard * (1 - R.drainCut * pipeShare(c, 'sewer')) * (1 - R.cut.malaria.disp * h * power) * (1 - R.cut.malaria.med * w * power);
    const adult = c.pop * (1 - k5) * L.adult * S * frail * net * (1 - R.drainCut * pipeShare(c, 'sewer')), town = isCapital(c) || townsAt(c).length, X = town ? R.water.town : R.water.land;
    const dirty = (1 - R.water.pipe * pipeShare(c, 'water')) * (1 - R.water.sewer * pipeShare(c, 'sewer')) * (1 - R.water.soap * Math.min(1, state.soapCoverage || 0));
    const wc = c.pop * X.cases * dirty, wd = c.pop * X.death / 12 * dirty * (1 - R.cut.water.disp * h) * (1 - R.cut.water.med * w);
    c.sick = Math.min(0.4, (adult * R.days.malaria * (1 - R.healed * h * power) + wc * (1 - k5) * R.days.water * (1 - R.healed * h)) / Math.max(1, c.pop * (1 - k5) * 30));
    lost += c.sick * c.pop; P.push([c, dead]); W.push([c, wd]);
    T.malaria[0] += cases; T.malaria[1] += cases * h; T.malaria[2] += dead; T.water[0] += wc; T.water[1] += wc * h; T.water[2] += wd; visits += (cases + wc) * h;
    const B = M.by[lv] = M.by[lv] || { pop: 0, cases: 0, dead: 0, care: 0 }; B.pop += c.pop; B.cases += cases; B.dead += dead; B.care += c.pop * h;
  }
  M.lost = pop > 0 ? lost / pop : 0;
  medNote('malaria', T.malaria[0], T.malaria[1], medDeaths('malaria', T.malaria[2], P, rng, { kids: R.kidShare, fresh: true }));
  medNote('water', T.water[0], T.water[1], medDeaths('water', T.water[2], W, rng, { kids: 0.5 }));
  // Les naissances du mois, réparties comme les habitants
  const by = f => pop > 0 ? cells.reduce((t, c) => t + f(c) * c.pop, 0) / pop : 0, mat = by(c => Math.min(1, wardAt('mat', c) * better)) * access, near = by(c => c.health || 0) * access;
  medNote('birth', births, births * mat, medDeaths('birth', births * R.birth * (1 - R.cut.birth.disp * near) * (1 - Math.min(0.9, R.cut.birth.mat * mat)), cells.map(c => [c, c.pop]), rng, { kids: 1, newborn: true }));
  visits += births * mat;
  // Les blessés : par site, et sur les chantiers
  const A = R.accident; let hurt = 0, cared = 0, ad = 0; const AC = new Map(), one = (c, n) => { const chir = Math.min(1, wardAt('chir', c) * better) * access; hurt += n; cared += n * chir; const d = n * A.death * (1 - R.cut.accident.disp * (c.health || 0) * access) * (1 - Math.min(0.9, R.cut.accident.chir * chir)); ad += d; AC.set(c, (AC.get(c) || 0) + d); };
  for (const f of state.facilities) if (!f.ruin) { const n = siteHeads([f]); if (n > 0) one(cellOf(f), n * accidentRate(f) / 12); }
  const crew = corpsAtWork('N') + corpsAtWork('Q'); if (crew > 0) one(homeCell(), crew * A.works / 12);
  medNote('accident', hurt, cared, medDeaths('accident', ad, [...AC], rng, { work: true })); visits += cared;
  M.visits = visits;
  for (const g in state.groups) M.pops[g] = groupPop(state.groups[g]);
  medStepsMonth(); quinineOrder(); careMoney();
}

// ---------- La quinine : achetée à l'étranger par l'État, donnée par les dispensaires ----------
const quininePrice = () => MED.quinine.price;
const quinineComing = () => ((state.med || {}).quinine ? state.med.quinine.orders : []).reduce((t, o) => t + o.kg, 0);
const quinineMonths = () => { const Q = medState().quinine; return Q.plan > 1e-6 ? Q.stock / Q.plan : 0; };
function quinineOrder(force) {
  const Q = medState().quinine, K = MED.quinine, plan = Q.plan;
  if (!(plan > 0.05) || (!Q.auto && !force)) return force ? 'Aucun dispensaire n’en demande.' : null;
  if (Q.stock + quinineComing() >= plan * K.low && !force) return null;
  const kg = Math.max(1, Math.ceil(plan * K.months - (force ? 0 : Q.stock + quinineComing()))), v = kg * quininePrice();
  if (v + (state.pendingForeign || 0) > spendable()) { Q.short = state.day; return NO_MONEY; }
  abroadPay(v); delete Q.short; Q.orders.push({ kg, v, day: state.day, due: state.day + K.weeks * 7 });
  addLog(`Quinine : ${fmt(kg)} kg commandés à Bahari pour ${fmt(v)}, arrivée vers le ${shortDate(state.day + K.weeks * 7)}.`);
  return null;
}
// ---------- Qui paie ----------
const careFeesWeek = () => state.med && careLaw() === 'familles' ? (state.med.visits || 0) * MED.fee / WEEKS_PER_MONTH : 0; // versé avec l'impôt (groupIncomes)
function careMoney() {
  const M = medState(), l = careLaw(); M.boss = 0; M.district = 0;
  if (l === 'employeur') for (const [e, sites] of sitesByEnt()) {
    const n = siteHeads(sites); if (n < MED.boss.from) continue;
    const v = Math.min(n * MED.boss.month, Math.max(0, e.cash || 0)); if (!(v > 0)) continue;
    e.cash -= v; txn(e, 'care', -v, '', 0, 'Trésor'); if (Number.isFinite(e.monthMargin)) e.monthMargin -= v; flow('stateSales', v); M.boss += v;
  }
  if (l === 'district') for (const o of hospitals()) {
    const d = districtOf(cellAt(o.x, o.y)); if (!d) continue;
    const v = Math.min(officeOpex(o) * funded('health'), Math.max(0, d.cash || 0)); if (!(v > 0)) continue;
    ensureDistrictFinance(d); d.cash -= v; districtBook(d, 'care', -v); flow('stateSales', v); M.district += v;
  }
}

// ---------- Ce que la médecine apprend ----------
const wardOpen = k => hospitals().some(o => wardsOf(o).includes(k));
function medStepBlocked(k) {
  const K = MED_STEPS[k], s = medState().steps[k]; if (!K) return 'Inconnu.';
  if (s) return s.done ? 'C’est fait.' : 'C’est en route.';
  if (gameDate().getUTCFullYear() < K.from) return 'Personne ne le sait encore faire dans le monde.';
  if (!wardOpen(K.ward)) return `Il faut un hôpital avec un service ${WARDS[K.ward].of}.`;
  return K.cost + (state.pendingForeign || 0) > spendable() ? NO_MONEY : null;
}
function medStepStart(k) {
  const e = medStepBlocked(k); if (e) return e;
  const K = MED_STEPS[k]; abroadPay(K.cost); medState().steps[k] = { day: state.day, end: state.day + Math.round(K.months * 30.44) };
  addLog(`Médecine : ${K.name.toLowerCase()}, lancé pour ${fmt(K.cost)}. Les équipes sont formées en ${fmt(K.months)} mois.`);
  return null;
}
function medStepsMonth() {
  const L = medState().steps;
  for (const k in L) if (!L[k].done && state.day >= L[k].end) { L[k].done = state.day; addLog(`Médecine : ${MED_STEPS[k].name.toLowerCase()}, partout où l’on soigne. ${MED_STEPS[k].text}`); pushEvent('med:' + k, 1, `${MED_STEPS[k].name} : c’est en place. ${MED_STEPS[k].text}`, goTo('health', 'Médecine', 'Ce qu’on apprend')); }
}
// Partie antérieure (SAVE_VERSION 101) : le registre des malades s'ouvre, les fièvres des hameaux deviennent le paludisme
function migrateHealth() {
  medState(); for (const c of state.cells) if (c.hamlet && c.fever) delete c.fever;
  addLog('Santé : les malades se comptent par cause. Le paludisme est la première. Les dispensaires donnent de la quinine achetée à l’étranger, et un hôpital peut se bâtir.');
}

// ---------- Les pièces du parapheur ----------
const hospitalSpots = () => state.cells.filter(c => c.pop > 0 && (isCapital(c) || townsAt(c).length)).sort((a, b) => b.pop - a.pop);
Object.assign(AFFAIRS, {
  hospitalFirst: {
    subject: 'people', ministry: 'health', sort: () => 'pros',
    check() { const M = state.med; return ministryActive('health') && M && M.hist && totalPopulation() >= 4000 && !hospitals().length && state.offices.some(o => o.type === 'dispensary') && !state.projects.some(p => p.type === 'hospital' && ['active', 'queued', 'planned'].includes(p.status)) ? [{ prio: 52, v: 1, d: { p: fmtP(totalPopulation()), n: fmtP(medSum(M.m, 'dead')) } }] : []; },
    title: () => 'Le pays n’a pas d’hôpital',
    open: ['{p} habitants, et personne pour opérer un blessé.', 'nos dispensaires soignent la fièvre ; pour le reste, ils n’ont personne à qui envoyer un malade.'],
    cause: () => { const M = state.med, r = Object.entries(M.m).sort((a, b) => b[1].dead - a[1].dead)[0]; return r && r[1].dead >= 1 ? `Le mois dernier, la maladie et les accidents ont pris ${fmtP(medSum(M.m, 'dead'))} personnes. Première cause : ${MED_CAUSES[r[0]].toLowerCase()}.` : 'Un accouchement difficile ou une jambe cassée finit trop souvent mal.'; },
    after: () => [['Chaque service', `${fmt(WAGES.T + WAGES.Q + 2 * WAGES.N)} par mois, et il s’ouvre quand vous voulez`]],
    options: () => [affBuild('hospital', 1, { near: hospitalSpots(), on: true, text: 'Il ouvre avec la médecine. Les trois autres services s’ouvrent depuis sa page.' })],
  },
  quinineOut: {
    subject: 'people', ministry: 'health', sort: () => 'urgent',
    check() { const Q = (state.med || {}).quinine; return Q && Q.plan > 0.5 && quinineMonths() < 1 && !quinineComing() ? [{ prio: 76, v: 1, d: { k: fmt(Math.max(1, Q.plan)) } }] : []; },
    title: () => 'La quinine manque',
    open: ['les dispensaires demandent {k} kg de quinine par mois, et l’armoire est vide.', 'il n’y a plus de quinine : on renvoie les malades avec des paroles.'],
    cause: () => (state.med.quinine.auto ? 'Le Trésor n’avait pas de quoi payer la dernière commande.' : 'La commande automatique est arrêtée.'),
    after: () => [['Sans quinine', `les soins contre le paludisme ne valent plus que ${fmt(MED.noQuinine * 100)} % de ce qu’ils valaient`]],
    options() { const Q = state.med.quinine, kg = Math.ceil(Q.plan * MED.quinine.months); return [{ id: 'quinine', label: `Commander ${fmt(kg)} kg à Bahari`, when: `Arrivée dans ${fmt(MED.quinine.weeks)} semaines`, cost: kg * quininePrice(), on: true, text: 'Six mois de soins.', run: () => quinineOrder(true) }]; },
  },
});
