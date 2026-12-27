'use strict';
// Rasi – réfugiés d'Aarin (22 décembre 2026) : l'office des étrangers et ses guichets, les camps, les terres, le travail au noir, les troupeaux,
// l'aide de la Commission. Valeurs : REFUGEES (data_institutions_publiques.js). Le calendrier des arrivées reste dans sim_population.js (refugeesWeek).
// Un réfugié est un migrant comme un autre pour le reste du jeu (population, emploi, vivres) ; ce fichier suit seulement où il vit et s'il est enregistré.

// unreg : arrivés et pas encore enregistrés ; reg : enregistrés ; wait : à la frontière, en attente d'un camp ; land : familles installées sur des terres, encore aidées ;
// aid : enregistrés aidés par la Commission ; loose, kept : têtes de bétail qui errent, ou gardées près d'un camp et sur leurs terres ; way : la voie choisie pour l'année wayYear
const refugeeState = () => state.refugees || (state.refugees = { unreg: 0, reg: 0, wait: 0, land: [], aid: [], loose: 0, kept: 0, way: null, wayYear: 0, settled: 0, sold: 0, sales: 0, aidPaid: 0, years: {} });
const refugeeOffice = () => state.offices.find(o => o.type === 'strangers');
const refugeeWickets = () => state.offices.filter(o => o.type === 'wicket');
const refugeeCamps = () => state.offices.filter(o => o.type === 'camp');
const refugeeLaw = () => chosenOption('interior', 'refugies') || 'cas';
const refugeeWay = () => refugeeLaw() !== 'cas' ? refugeeLaw() : refugeeState().wayYear === gameDate().getUTCFullYear() ? refugeeState().way : null;
const campPeople = () => state.refugees ? refugeeCamps().reduce((t, o) => t + (o.people || 0), 0) : 0;
const landPeople = () => state.refugees ? state.refugees.land.reduce((t, l) => t + l.n, 0) : 0;
const campRoom = () => refugeeCamps().reduce((t, o) => t + Math.max(0, REFUGEES.places - (o.people || 0)), 0);
const refugeeWork = qs => funded('interior') * Math.min(1, ...qs.map(q => ((state.labor || {}).fill || {})[q] ?? 1)) * graftKeep('interior');
const registerMonth = () => refugeeOffice() ? (REFUGEES.office * refugeeWork(['T', 'Q']) + refugeeWickets().length * REFUGEES.wicket * refugeeWork(['Q'])) : 0;
const refugeeHerd = () => state.refugees ? state.refugees.loose + state.refugees.kept : 0;

// ---------- Ce que le reste du jeu lit ----------
// Travail au noir : la part des migrants sans papiers ; ils gagnent un quart de moins, gardé par l'employeur, et l'impôt ne les voit pas (groupIncomes)
const blackShare = () => { const R = state.refugees, n = R && R.unreg > 0 ? groupPop(state.groups.migrants) : 0; return n > 0 ? Math.min(1, R.unreg / n) : 0; };
// Dans un camp, on n'a pas de champ : ces actifs cherchent un emploi, sinon ils attendent (allocateLabor)
const campActives = () => campPeople() * 0.5; // la moitié des gens peuvent travailler
// Nourris par l'État cette semaine (households) : ceux des camps et des terres, à hauteur de ce qui leur a été livré
const refugeesFed = () => state.refugees ? refugeeCamps().reduce((t, o) => t + (o.people || 0) * (o.fed ?? 0), 0) + state.refugees.land.reduce((t, l) => t + l.n * (l.fed ?? 0), 0) : 0;
// Abrités sur une case : les places d'un camp, les tentes des familles installées (housingState)
const refugeeShelter = i => { const R = state.refugees; if (!R) return 0; let n = 0; for (const o of state.offices) if (o.type === 'camp' && idx(o.x, o.y) === i) n += Math.min(REFUGEES.places, o.people || 0); for (const l of R.land) if (idx(l.x, l.y) === i) n += l.n; return n; };
// Les bêtes sans pâture piétinent les champs des indépendants (récolte), et leurs dégâts finissent chez le juge (justiceMonth)
const trampled = () => state.refugees ? Math.min(REFUGEES.trampleMax, state.refugees.loose / 1000 * REFUGEES.trample) : 0;
const herdCases = () => state.refugees ? state.refugees.loose / 1000 * REFUGEES.herdCases : 0;
// L'aide de la Commission : par réfugié enregistré pendant un an, et la moitié des vivres livrés le mois passé, à hauteur des enregistrés ; elle arrive avec la dotation (weeklyAccounts)
const refugeeAidMonth = () => { const R = state.refugees; return R ? R.aid.reduce((t, a) => t + (a.until > state.day ? a.n : 0), 0) * REFUGEES.aid + (R.foodLast || 0) * REFUGEES.aidFood * (refugeeOffice() ? R.reg / Math.max(1, R.reg + R.unreg) : 0) : 0; };
const refugeeFoodCost = n => qOf('food', refugeeFoodT(n)) * WEEKS_PER_MONTH * (marketRetail('food') + landCost('food', capitalDepot(), refugeeCell())); // les vivres d'un mois, portés à la frontière
// Le mécontentement des migrants : un camp affamé, un camp qui n'en finit pas (households)
function refugeeGrief(k) {
  const n = k === 'migrants' ? campPeople() : 0; if (!n) return 0;
  const G = REFUGEES.grief, sum = refugeeCamps().reduce((t, o) => t + (o.people || 0) * (G.hunger * (1 - (o.fed ?? 1)) + (state.day - (o.since ?? state.day) > REFUGEES.longDays ? G.long : G.camp)), 0);
  return sum / Math.max(1, groupPop(state.groups.migrants));
}

// ---------- Où l'on installe les gens ----------
const refugeeMove = (n, from, to) => { const k = Math.min(Math.round(n), Math.floor(from.pop)); if (k > 0 && from !== to) { from.pop -= k; to.pop += k; } return from === to ? Math.round(n) : Math.max(0, k); };
// Des familles arrivent ou changent de place : `from` est la case d'où elles viennent (null : elles passent la frontière)
function refugeePut(n, c, from = null) {
  n = Math.round(n); if (!(n > 0)) return 0;
  if (from) return refugeeMove(n, from, c);
  const N = Math.round(n * IMMIGRATION.origin.refugees.mix.N);
  settle('refugees', { N, Q: n - N }, c);
  return n;
}
function campFill(n, from = null) {
  let left = Math.round(n);
  for (const o of refugeeCamps()) {
    if (left < 1) break;
    const k = refugeePut(Math.min(left, Math.floor(REFUGEES.places - (o.people || 0))), cellAt(o.x, o.y), from);
    o.people = (o.people || 0) + k; left -= k;
  }
  return Math.round(n) - left;
}
// Les terres : au nord, des cases libres, un hameau à la fois jusqu'à 600 habitants
function refugeeLands() {
  return state.cells.filter(c => isLandCell(c) && c.y <= REFUGEES.landRows && !isCapital(c) && c.pop < REFUGEES.landCell - 20 && freeHa(c) >= 60 && isFinite(travelDays(homeCell(), c)) && !refugeeCamps().some(o => o.x === c.x && o.y === c.y))
    .sort((a, b) => (b.hamlet ? 1 : 0) - (a.hamlet ? 1 : 0) || b.pop - a.pop || freeHa(b) - freeHa(a));
}
function landFill(n, from = null) {
  const R = refugeeState(); let left = Math.round(n);
  for (const c of refugeeLands()) {
    if (left < 1) break;
    const k = refugeePut(Math.min(left, Math.floor(REFUGEES.landCell - c.pop), Math.floor(freeHa(c) / indepHa() * 4)), c, from);
    if (k < 1) continue;
    if (!townsAt(c).length) c.hamlet = true;
    const L = R.land.find(l => l.x === c.x && l.y === c.y && state.day - l.day < 28);
    if (L) L.n += k; else R.land.push({ x: c.x, y: c.y, n: k, day: state.day, until: state.day + REFUGEES.landDays, fed: 1 });
    state.pendingOther += k * REFUGEES.landCost; // houes, semences et semaines de défrichage, payées aux gens du pays
    left -= k;
  }
  return Math.round(n) - left;
}
// Les districts : à chaque fois celui dont le siège a le plus de places libres pour ses habitants
function districtFill(n, from = null) {
  let left = Math.round(n);
  const seats = (state.districts || []).map(d => cellAt(d.x, d.y)).filter(isLandCell); if (!seats.length) seats.push(homeCell());
  while (left > 0) { const c = seats.sort((a, b) => (placesAt(b) - b.pop) / Math.max(1, b.pop) - (placesAt(a) - a.pop) / Math.max(1, a.pop))[0], k = refugeePut(Math.min(left, 25), c, from); if (!k) break; left -= k; }
  return Math.round(n) - left;
}
function borderWait(n, from = null) { const c = refugeeCell(); if (!isCapital(c) && !townsAt(c).length) c.hamlet = true; const k = refugeePut(n, c, from); refugeeState().wait += k; return k; }
// Une arrivée de la semaine (refugeesWeek), selon la loi ou le choix de l'année ; sans choix, chacun va où il peut, comme avant
function refugeesArrive(n) {
  const R = refugeeState(), way = refugeeWay(), y = gameDate().getUTCFullYear(), herd = n * REFUGEES.herd;
  R.unreg += n; R.years[y] = (R.years[y] || 0) + n;
  let done = 0;
  if (way === 'camps') { done = campFill(n); done += borderWait(n - done); }
  else if (way === 'terres') { done = landFill(n); done += borderWait(n - done); }
  else if (way === 'districts') done = districtFill(n);
  if (way === 'camps' || way === 'terres') R.kept += herd; else R.loose += herd;
  const left = n - done; if (left < 1) return;
  const cell = refugeeCell(), north = Math.round(left * IMMIGRATION.refugees.staysNorth);
  if (north > 0 && !isCapital(cell) && townsAt(cell).length === 0) cell.hamlet = true; // une part reste sur le plateau nord : un hameau
  refugeePut(north, cell); refugeePut(left - north, homeCell());
}
// Le choix du Gouverneur pour l'année ; ceux qui attendent à la frontière suivent
function refugeeChoose(way) {
  const R = refugeeState(); R.way = way; R.wayYear = gameDate().getUTCFullYear();
  const at = refugeeCell();
  if (R.wait >= 1) { const n = Math.min(R.wait, at.pop), k = way === 'camps' ? campFill(n, at) : way === 'terres' ? landFill(n, at) : districtFill(n, at); R.wait = Math.max(0, R.wait - k); if (way === 'districts') { R.loose += R.kept * Math.min(1, k / Math.max(1, n)); R.kept *= 1 - Math.min(1, k / Math.max(1, n)); } }
  for (const [s, d] of Object.entries(REFUGEES.seats[way])) seatRel(s, d);
  addLog(`Réfugiés : cette année, ${REFUGEES.ways[way]}.`);
  return null;
}
// Vider un camp d'un coup : ses familles partent sur des terres ou dans les districts
function campEmpty(o, way) {
  const R = refugeeState(), c = cellAt(o.x, o.y), n = Math.min(o.people || 0, c.pop), k = way === 'terres' ? landFill(n, c) : districtFill(n, c);
  if (k < 1) return way === 'terres' ? 'Aucune terre libre au nord pour ces familles.' : 'Ce camp est vide.';
  if (way === 'districts') { const m = R.kept * k / Math.max(1, campPeople() + landPeople()); R.kept -= m; R.loose += m; }
  o.people = Math.max(0, (o.people || 0) - k); if (way === 'districts') R.settled += k;
  addLog(`Réfugiés : ${fmtP(k)} personnes quittent le camp ${affDe(cityName(c))} pour ${way === 'terres' ? 'des terres au nord' : 'les districts'}.`);
  if (o.people < REFUGEES.closeUnder) campClose(o);
  return null;
}
function campClose(o) {
  state.offices = state.offices.filter(x => x !== o); updateLabor(); computeCoverage();
  const c = cellAt(o.x, o.y); if (c.pop > 0 && !isCapital(c) && !townsAt(c).length) c.hamlet = true; // les derniers restent au hameau
  addLog(`Réfugiés : le camp ${affDe(cityName(c))} ferme.`);
}
// L'office ouvre à la préfecture, avec un guichet au port et à chaque poste frontière
function officeToggle(open) {
  if (!open) state.offices = state.offices.filter(o => o.type !== 'strangers' && o.type !== 'wicket');
  else {
    if (!ministryActive('interior')) return 'Il faut d’abord un ministère de l’Intérieur.';
    if (refugeeOffice()) return 'L’office des étrangers existe déjà.';
    const at = state.offices.find(o => o.type === 'prefecture') || homeCell();
    state.offices.push({ type: 'strangers', x: at.x, y: at.y }); wicketSync();
  }
  updateLabor(); computeCoverage();
  addLog(open ? `L’office des étrangers ouvre à la préfecture, avec ${fmtP(refugeeWickets().length)} guichet${refugeeWickets().length > 1 ? 's' : ''}.` : 'L’office des étrangers ferme : les arrivants ne sont plus enregistrés.');
  return null;
}
const wicketPlaces = () => [...allPorts().map(P => depotById(P.depotId)).filter(d => d && !d.demolished), ...state.offices.filter(o => o.type === 'outpost' || o.type === 'borderPost')].map(o => ({ x: o.x, y: o.y })).filter((p, i, a) => a.findIndex(q => q.x === p.x && q.y === p.y) === i);
function wicketSync() {
  const P = refugeeOffice() ? wicketPlaces() : [], on = o => P.some(p => p.x === o.x && p.y === o.y);
  state.offices = state.offices.filter(o => o.type !== 'wicket' || on(o));
  for (const p of P) if (!refugeeWickets().some(o => o.x === p.x && o.y === p.y)) state.offices.push({ type: 'wicket', x: p.x, y: p.y });
}

// ---------- Chaque semaine : les vivres des camps et des familles installées, par la centrale d'achat public ----------
const refugeeFoodT = n => n * LIVING.uc * HOUSEHOLDS.foodNeedTPerUCMonth / WEEKS_PER_MONTH * REFUGEES.ration;
const refugeeTables = () => state.refugees ? [...refugeeCamps().filter(o => o.people > 0), ...state.refugees.land] : [];
function refugeeCampsWeek() {
  const R = state.refugees; if (!R) return;
  let paid = 0, purse = Math.max(0, spendable()); // ce que la centrale n'a pas livré s'achète aux commerçants, tant que l'État peut payer, et se porte jusqu'au camp
  for (const o of refugeeTables()) {
    const c = cellAt(o.x, o.y); if (o.people !== undefined) o.people = Math.min(o.people, Math.floor(c.pop)); else o.n = Math.min(o.n, Math.floor(c.pop));
    const need = qOf('food', refugeeFoodT(o.people ?? o.n)), w = campDepotFor(c), r = w && need > 0 ? publicTake(w, 'food', need) : { got: 0, paid: 0 };
    const miss = Math.max(0, need - r.got), haul = landCost('food', capitalDepot(), c), can = Math.min(miss, purse / Math.max(1, marketRetail('food') * 1.2 + haul));
    const S = can > 0.01 ? shop(['food'], can * marketRetail('food') * 1.2, { food: can }, false, null) : { spent: 0, got: {} }, k = S.got.food || 0, carry = k * haul;
    flow('stateBuys', r.paid + S.spent); state.pendingOther += carry; gflow('food', 'state', r.got + k); paid += r.paid + S.spent + carry; purse -= S.spent + carry; tresTag(r.paid + S.spent, 'imprevu', 'Vivres des camps', 'Matériaux et vivres'); tresTag(carry, 'imprevu', 'Vivres des camps', 'Études et recherche');
    o.fed = need > 0 ? Math.min(1, (r.got + k) / need) : 1;
  }
  R.foodPaid = (R.foodPaid || 0) + paid;
  if (R.wait >= 1) { const at = refugeeCell(); R.wait = Math.min(R.wait, at.pop); const k = campFill(R.wait, at); R.wait = Math.max(0, R.wait - k); } // un camp qui ouvre prend d'abord ceux qui attendent
}

// ---------- Chaque mois : enregistrement, sorties des camps, fin des aides, bêtes vendues ----------
function refugeesMonth() {
  const R = state.refugees; if (!R) return;
  R.foodLast = R.foodPaid || 0; R.foodPaid = 0;
  wicketSync();
  const k = Math.min(R.unreg, Math.floor(registerMonth())); R.regLast = k;
  if (k > 0) { R.unreg -= k; R.reg += k; R.aid.push({ n: k, until: state.day + REFUGEES.aidDays }); }
  R.aid = R.aid.filter(a => a.until > state.day); R.aidPaid += refugeeAidMonth();
  // Un camp se vide quand il y a des logements libres ailleurs : au plus un huitième par mois
  let free = state.cells.reduce((t, c) => t + Math.max(0, placesAt(c) - c.pop), 0); R.left = 0;
  for (const o of refugeeCamps()) {
    if (o.since === undefined) o.since = state.day;
    const c = cellAt(o.x, o.y); let go = Math.floor(Math.min((o.people || 0) * REFUGEES.leave + 1, o.people || 0, free));
    if (go > 0) for (const t of state.cells.filter(t => t !== c && placesAt(t) - t.pop >= 1).sort((a, b) => (placesAt(b) - b.pop) - (placesAt(a) - a.pop))) {
      const m = refugeeMove(Math.min(go, Math.floor(placesAt(t) - t.pop)), c, t); o.people -= m; go -= m; free -= m; R.left += m; R.settled += m; if (go < 1) break;
    }
    if (townsAt(c).length) { R.settled += o.people || 0; addLog(`Réfugiés : ${cityName(c)} est un bourg, le camp n’a plus lieu d’être.`); o.people = 0; campClose(o); } // le camp est devenu une ville
    else if (o.people < REFUGEES.closeUnder && state.day - o.since > 180 && !R.wait && !(IMMIGRATION.refugees.byYear[gameDate().getUTCFullYear()] > 0)) campClose(o);
  }
  // Les familles installées : après six mois, elles vivent de leur récolte et ont bâti leurs cases avec le bois du lieu
  for (const l of R.land.filter(l => l.until <= state.day)) { const i = idx(l.x, l.y); state.places = state.places || {}; state.places[i] = (state.places[i] || 0) + l.n; R.settled += l.n; addLog(`Réfugiés : ${fmtP(l.n)} personnes vivent maintenant de leurs champs à ${cityName(cellAt(l.x, l.y))}.`); }
  R.land = R.land.filter(l => l.until > state.day);
  // Les bêtes : la Société de distribution en achète quand elle n'en a plus, pour les attelages et l'abattoir
  const herd = refugeeHerd(), d = capitalDepot(), price = marketPrice('cattle') * REFUGEES.herdPrice; R.sold = R.sales = 0;
  if (herd >= 1 && d && state.snd) {
    const q = Math.floor(Math.min(herd * REFUGEES.sellMonth + 1, herd, Math.max(0, REFUGEES.sndHerd - (state.snd.stock.cattle || 0)), Math.max(0, state.snd.cash) / Math.max(1, price)));
    if (q > 0) { const v = q * price, part = R.loose / herd; state.snd.cash -= v; txn(state.snd, 'buy', -v, 'cattle', q, 'réfugiés'); state.snd.week.purchases += v; state.snd.cum.purchases += v; sndReceive('cattle', q, price); d.stock.cattle = (d.stock.cattle || 0) + q; gflow('cattle', 'indep', q); toHH('indep', v); R.loose -= q * part; R.kept -= q * (1 - part); R.sold = q; R.sales = v; }
  }
  // Celles qui errent finissent par trouver un pré
  R.loose *= 1 - REFUGEES.tame;
  if (R.unreg >= 100 && gameDate().getUTCMonth() % 3 === 0) seatRel('travail', -1);
}

// ---------- Les pièces du parapheur ----------
const nearBorder = () => { const at = refugeeCell(); return state.cells.filter(c => isLandCell(c) && !isCapital(c) && Math.max(Math.abs(c.x - at.x), Math.abs(c.y - at.y)) <= 4).sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y)); };
const officeLever = on => !refugeeOffice() && { id: 'office', label: 'Ouvrir l’office des étrangers', when: 'Tout de suite, à la préfecture', month: OFFICE_TYPES.strangers.opexMonth + wicketPlaces().length * OFFICE_TYPES.wicket.opexMonth, on,
  text: `Il enregistre les arrivants, avec ${fmtP(wicketPlaces().length)} guichet${wicketPlaces().length > 1 ? 's' : ''}. La Commission verse ${fmt(REFUGEES.aid)} par mois et par enregistré pendant un an, et la moitié des vivres que nous donnons.`, run: () => officeToggle(true) };
const campsAhead = () => state.projects.filter(p => p.type === 'refugeeCamp' && ['active', 'queued', 'planned'].includes(p.status)).length;
Object.assign(AFFAIRS, {
  refugees: {
    subject: 'people', ministry: 'interior', with: 'foreign', sort: () => 'urgent',
    check() { const y = gameDate().getUTCFullYear(), n = IMMIGRATION.refugees.byYear[y] || 0, R = refugeeState(); return n >= 400 && refugeeLaw() === 'cas' && R.wayYear !== y ? [{ key: 'refugees:' + y, prio: 88, v: n, d: { n: fmtP(n), p: fmtP(n / 12) } }] : []; },
    title: a => a.v >= 1500 ? 'Ils arrivent par milliers' : 'Un abri pour les gens d’Aarin',
    open: ['la guerre d’Aarin nous envoie environ {n} personnes cette année. Il faut leur dire où aller.', 'des familles passent la frontière avec leurs bêtes, leurs vieux et rien d’autre. Nous en attendons {n} d’ici décembre.', 'environ {p} personnes par mois, si la guerre dure. Mes gardes les comptent sur leurs doigts.'],
    cause: () => 'Ce sont surtout des éleveurs : ils arrivent en familles, une bête pour quatre personnes. Beaucoup espèrent rentrer.' + (campRoom() >= 50 ? ` Nos camps ont encore ${fmtP(campRoom())} places.` : refugeeCamps().length ? ' Nos camps sont pleins.' : ''),
    after: () => [['Sans réponse', 'trois sur quatre descendent à la capitale, les autres restent à la frontière'], ['Dans les champs', 'des bêtes sans pâture, et des plaintes']],
    options(a) {
      const R = refugeeState(), short = a.v + R.wait - campRoom() - campsAhead() * REFUGEES.places, n = clamp(Math.ceil(short / REFUGEES.places), 0, 3), W = (id, label, on, text, x = {}) => ({ id, x: 'a', label, when: 'Pour cette année', on, text, run: () => refugeeChoose(id), ...x });
      const B = n > 0 ? affBuild('refugeeCamp', n, { near: nearBorder(), first: true }) : null, food = `${fmt(roundTo(refugeeFoodCost(1000), 100))} de vivres par mois pour mille personnes`;
      return [
        W('camps', B ? `Des camps, et ${n > 1 ? `${fmtP(n)} à bâtir` : 'un à bâtir'} près de la frontière` : 'Dans nos camps', true, `Environ ${food} ; la Commission en paie la moitié si l’office les enregistre.`, B ? { cost: B.cost, build: true, when: 'Pour cette année, chantier en tête de la file', run: () => { refugeeChoose('camps'); return B.run(); } } : {}),
        W('districts', 'Dans les districts', false, 'Rien à bâtir. Ils cherchent un toit et un emploi, leurs bêtes piétinent des champs. Le siège du Travail le prendra mal.'),
        W('terres', 'Sur des terres au nord', false, `${fmt(REFUGEES.landCost)} par personne et six mois de vivres, puis ils vivent de leur récolte. La Foi approuve, la Terre non.`),
        officeLever(true)];
    },
  },
  strangers: {
    subject: 'people', ministry: 'interior', sort: a => a.v >= 500 ? 'urgent' : 'pros',
    check() { const R = refugeeState(); return !refugeeOffice() && R.unreg >= 40 ? [{ prio: 60, v: Math.round(R.unreg), d: { n: fmtP(R.unreg) } }] : []; },
    title: () => 'Des gens que l’État ne connaît pas',
    open: ['environ {n} personnes sont entrées d’Aarin sans que personne note leur nom.', 'j’ai demandé combien ils sont. On m’a répondu {n}, « à peu près ».', '{n} réfugiés travaillent déjà chez nous, sans papiers et sans plaintes. C’est bien ce qui m’inquiète.'],
    cause: () => 'Ils travaillent au noir, un quart moins cher. L’impôt ne les voit pas, et les ouvriers du pays disent qu’on casse leur salaire.',
    worse: true,
    after: () => [['Chaque mois', 'un salaire plus bas pour eux, aucun impôt pour nous'], ['Au Conseil', 'le siège du Travail se fâche'], ['À la Commission', 'une aide à laquelle nous n’avons pas droit']],
    options: () => [officeLever(true)],
  },
  campTown: {
    subject: 'people', ministry: 'interior', sort: () => 'pros',
    check: () => refugeeCamps().filter(o => (cellAt(o.x, o.y).pop >= REFUGEES.townFrom || (o.people || 0) >= 100 && state.day - (o.since ?? state.day) > 365) && !townsAt(cellAt(o.x, o.y)).length && !townWorkAt(o)).map(o => ({ key: `campTown:${o.x}:${o.y}`, prio: 61, v: Math.round(cellAt(o.x, o.y).pop), d: { n: fmtP(cellAt(o.x, o.y).pop), c: cityName(cellAt(o.x, o.y)) } })),
    title: a => `Le camp ${affDe(a.d.c)} ${a.v >= REFUGEES.townFrom ? 'devient une ville' : 'dure'}`,
    openOf: (a, i) => a.v >= REFUGEES.townFrom ? AFFAIRS.campTown.open[i] : ['le camp devait durer une saison. {n} personnes y sont encore.', 'nous nourrissons toujours {n} personnes à {c}. Rien ne dit qu’elles repartiront.', '{n} personnes attendent sous la toile, depuis plus d’un an.'][i],
    open: ['{n} personnes vivent autour du camp. Il y a déjà un marché, deux forges et trois querelles de voisinage.', 'on ne dit plus « le camp ». On dit {c}, comme d’une ville. {n} habitants.', 'le camp devait durer une saison. {n} personnes y vivent, et les enfants y naissent.'],
    cause: a => a.v >= DISTRICT.minPop ? 'La case a passé mille habitants : c’est un district, avec sa caisse et ses besoins. Il y tracera un bourg quand il pourra le payer.' : `À ${fmtP(DISTRICT.minPop)} habitants, la case deviendra un district, avec sa caisse et ses besoins. Vous pouvez l’assumer, ou vider le camp avant.`,
    after: () => [['Chaque mois', 'des vivres à payer, et des gens sans champ ni maison'], ['À la longue', 'la ville se fait toute seule, sans rues ni lots']],
    options(a) {
      const [, x, y] = a.key.split(':').map(Number), o = refugeeCamps().find(o => o.x === x && o.y === y); if (!o) return [];
      return [affBuild('town', 1, { near: [cellAt(x, y)], on: true, name: 'urbanisme d’un bourg', text: `L’assumer : ${fmt(TOWN.housing)} lots tracés sur place. Le camp ferme dès que le bourg est fini.` }),
        { id: 'terres', x: 'a', label: 'Installer ces familles sur des terres', when: 'Tout de suite', cost: Math.round((o.people || 0) * REFUGEES.landCost), on: false, text: `${fmtP(o.people || 0)} personnes partent au nord, avec six mois de vivres.`, run: () => campEmpty(o, 'terres') },
        { id: 'districts', x: 'a', label: 'Les répartir dans les districts', when: 'Tout de suite', on: false, text: `${fmtP(o.people || 0)} personnes cherchent un toit et un emploi ailleurs.`, run: () => campEmpty(o, 'districts') }];
    },
  },
  campFood: {
    subject: 'food', ministry: 'interior', with: 'commerce', sort: () => 'urgent',
    check() { const T = refugeeTables().filter(o => (o.people ?? o.n) >= 20 && (o.fed ?? 1) < 0.7), n = T.reduce((t, o) => t + (o.people ?? o.n), 0); return n >= 20 ? [{ prio: 89, v: Math.round(T.reduce((t, o) => t + (o.people ?? o.n) * o.fed, 0) / n * 100), d: { n: fmtP(n) } }] : []; },
    title: () => 'On a faim dans les camps',
    open: ['{n} réfugiés dépendent de nos vivres, et les sacs n’arrivent pas.', 'la file de la soupe commence avant le jour. {n} personnes, et pas assez pour toutes.', 'nous leur avons promis à manger. {n} personnes attendent encore.'],
    cause: a => `L’État ne leur livre que ${fmtP(a.v)} % des vivres promis. ${spendable() < 100 ? 'Le Trésor ne peut plus payer.' : 'Il n’en trouve pas assez à acheter, ni à l’importation, ni chez les commerçants.'}`,
    worse: false,
    after: () => [['Cette semaine', 'ils mangent au marché, s’ils ont de quoi payer'], ['Ensuite', 'la colère monte chez tous les migrants']],
    options() { const n = refugeeTables().reduce((t, o) => t + (o.people ?? o.n), 0); return [affImport('food', qOf('food', refugeeFoodT(n)) * WEEKS_PER_MONTH * 2, true, 'De quoi nourrir les camps deux mois.'), affStaff(['food'], false, 'Plus de vivres produits au pays.')]; },
  },
});
// Partie antérieure (SAVE_VERSION 83) : les réfugiés déjà arrivés sont comptés comme enregistrés et installés
function migrateRefugees() {
  state.refugees = null; const R = refugeeState(), n = ((state.immig || {}).refugees || {}).total || 0; R.reg = R.settled = n;
  for (const y in IMMIGRATION.refugees.byYear) if (n && y <= gameDate().getUTCFullYear()) R.years[y] = Math.min(IMMIGRATION.refugees.byYear[y], n - Object.values(R.years).reduce((t, v) => t + v, 0));
  addLog(`Intérieur : un office des étrangers peut ouvrir à la préfecture, et des camps se bâtir près de la frontière.${n ? ` Les ${fmtP(n)} réfugiés déjà là sont comptés comme installés.` : ''}`);
}
