'use strict';
// Rasi – ordre public et armée (25 décembre 2026) : les faits du mois (vols, rixes, fraudes, contrebande), un par un, avec leur lieu et leur victime ; la police des
// districts et la gendarmerie des campagnes qui les résolvent ; les troubles ; l'armée de terre (noyau, loi, appelés, réservistes, fusils, mobilisation) et les
// incidents de frontière. Valeurs : ORDER (data_institutions_publiques.js). Les corps, leurs postes et leur paie restent dans sim_defense.js.

const orderState = () => state.order || (state.order = { cases: [], no: 1, hist: [], acc: {}, rate: {}, trouble: null });
const armyState = () => state.army || (state.army = { arms: 0, orders: [], reserve: 0, mob: 0 });
const armyLaw = k => chosenOption('defense', k);

// ---------- L'armée de terre ----------
// Le noyau (soldats de métier), ce que la loi ajoute, et les mobilisés
function armyPlan() {
  const A = armyState(), K = ORDER.army, pop = totalPopulation(), core = Math.min(K.core, Math.round(pop * K.corePer1000 / 10000) * 10);
  const legal = Math.max(core, Math.floor(pop * (K.per1000[armyLaw('nombre')] || 0) / 1000 / K.section) * K.section), extra = legal - core, type = armyLaw('type');
  const career = core + (type === 'metier' ? extra : type === 'mixte' ? Math.round(extra / 2) : 0), mobMax = career * K.lead;
  const pool = (A.mob >= 1 ? A.reserve : 0) + (A.mob >= 2 ? pop * K.call[0] : 0) + (A.mob >= 3 ? pop * K.call[1] : 0), mob = Math.floor(Math.min(mobMax, pool) / K.section) * K.section;
  return { pop, core, legal, extra, type, career, drafted: legal - career, mob, mobMax, total: legal + mob };
}
const armyCrew = n => { const Q = Math.max(1, Math.round(n / 10)); return { Q, N: Math.max(0, n - Q) }; };
const barracks = () => state.offices.filter(o => o.type === 'barracks');
// Les sections devant chaque pays qui a un poste, et les compagnies de réserve, à la caserne ou à la capitale
function armyNeeds(add, posts) {
  const P = armyPlan(), K = ORDER.army, sec = clamp(Math.round(P.core / 6), 7, K.section); let left = Math.max(P.total, sec * posts.length);
  for (const p of posts) { left -= sec; add({ ...p, corps: 'troops', kind: 'garrison', rankId: 'garrison', staff: armyCrew(sec), label: `Section d’infanterie de ${p.at}` }); }
  const B = barracks(), home = homeCell();
  for (let i = 1; left >= 10; i++) { const n = Math.min(K.company, left), b = B[Math.floor((i - 1) * K.company / K.camp)]; left -= n; add({ key: 'troops:res:' + i, corps: 'troops', kind: 'reserve', rankId: 'reserve', x: b ? b.x : home.x, y: b ? b.y : home.y, housed: !!b, staff: armyCrew(n), label: `${i > 1 ? `${i}e` : '1re'} compagnie de réserve` }); }
}
// Ceux qui sont sous les drapeaux, par sorte : le noyau et les volontaires d'abord, puis les appelés, puis les mobilisés
function armyMen() {
  const D = state.defense, S = D && D.staff.troops || { Q: 0, N: 0 }, P = armyPlan(), men = S.Q + S.N, career = Math.min(men, P.career), drafted = Math.min(men - career, P.drafted);
  return { men, career, drafted, mob: Math.max(0, men - career - drafted), P };
}
// La paie d'un mois : un appelé ou un mobilisé touche une petite solde et sa ration
function armyPay() {
  const S = (state.defense || {}).staff.troops, M = armyMen(), low = Math.min(S.N, M.drafted + M.mob);
  return S.Q * WAGES.Q + (S.N - low) * WAGES.N + low * WAGES.N * ORDER.army.draftPay;
}
// La force : ce que valent ces hommes, selon leur métier, leurs fusils, leur caserne et leur commandant
function armyForce() {
  const M = armyMen(), K = ORDER.army, v = (state.defense || {}).view; if (!(M.men > 0)) return { ...M, armed: 0, force: 0 };
  const rifles = Math.min(1, armyState().arms / M.men), S = armyDepot(), ammo = Math.min(1, S.cart / (M.men * K.pouch)), armed = rifles * ammo, hungry = M.mob > 0 && S.food < M.mob * K.sacksYear / 52, res = v ? v.needs.filter(n => n.kind === 'reserve') : [], roof = res.length ? res.filter(n => n.housed).length / res.length : 1;
  return { ...M, rifles, ammo, armed, roof, hungry, force: (M.career * K.worth.career + M.drafted * K.worth.drafted + M.mob * K.worth.mob) * (0.3 + 0.7 * armed) * (0.85 + 0.15 * roof) * (0.85 + 0.15 * S.drill) * (0.9 + 0.1 * (S.dress ?? 0.5)) * (hungry ? 0.7 : 1) * defenseFactor('troops') };
}
const foreignArmy = c => Math.round(countryPop(c) * (ORDER.armies[c] || 0) / 1000);
const riflesShort = () => (n => n < Math.max(3, armyMen().men * 0.05) ? 0 : n)(Math.ceil(armyMen().men - armyState().arms - armyState().orders.filter(o => o.k !== 'cart').reduce((t, o) => t + o.n, 0)));
// La réserve militaire, à part de la réserve nationale : des vivres et des cartouches, dans le dépôt des camps et le magasin des postes frontière
const armyDepot = () => { const A = armyState(); return A.depot || (A.depot = { food: 0, cart: Math.min(armyMen().men * ORDER.army.pouch, armyRoom('cart')), drill: 0.5, months: null, per: null }); };
const armyPosts = () => state.offices.filter(o => o.type === 'outpost' || o.type === 'borderPost');
const armyRoom = g => barracks().length * ORDER.army.room.camp[g] + armyPosts().length * ORDER.army.room.post[g];
const armyDue = () => { const y = gameDate().getUTCFullYear(), [, months, per] = ORDER.army.stores.find(x => y <= x[0]); return { months, per }; }; // ce que la tutelle attend
function armyAims() { const S = armyDepot(), D = armyDue(), M = armyMen(), months = S.months ?? D.months, per = S.per ?? D.per; return { months, per, food: Math.min(armyRoom('food'), M.men * ORDER.army.sacksYear / 12 * months), cart: Math.min(armyRoom('cart'), M.men * per), wantFood: M.men * ORDER.army.sacksYear / 12 * months, wantCart: M.men * per }; }
// Les sacs à acheter cette semaine : un douzième de ce qui manque, et rien quand les gens mangent mal
const armyFoodBuy = () => { if (!state.defense || !armyMen().men || state.hh && state.hh.coverage < 0.95 || state.treasury <= 0) return 0; const gap = armyAims().food - armyDepot().food; return gap > 1 ? Math.max(1, gap / 12) : 0; };
// Chaque semaine : les livraisons, les vivres achetés dans le pays, l'exercice, la campagne, et les cartouches recommandées quand le dépôt baisse
function armyStoresWeek() {
  const A = armyState(), K = ORDER.army, S = armyDepot(), M = armyMen(), D = state.defense;
  for (const o of A.orders.filter(o => o.arrive <= state.day)) { if (o.k === 'cart') S.cart = Math.min(Math.max(S.cart, armyRoom('cart')), S.cart + o.n); else A.arms += o.n; addLog(`Armée : ${fmt(o.n)} ${o.k === 'cart' ? 'cartouches' : 'fusils'} arrivent de ${MARKETS[o.from].name}.`); }
  A.orders = A.orders.filter(o => o.arrive > state.day);
  const want = armyFoodBuy(), w = want > 0 && campDepotFor(homeCell());
  if (w) { const r = publicTake(w, 'food', want); S.food += r.got; flow('stateBuys', r.paid); gflow('food', 'state', r.got); }
  for (const k in D.camps) { const c = D.camps[k]; if (c.corps === 'troops' && c.fed < 1) { const need = qOf('food', c.n * DEFENSE.campFoodTPerAgentWeek) * (1 - c.fed), q = Math.min(need, S.food); S.food -= q; if (need > 0) c.fed += (1 - c.fed) * q / need; } } // un camp mal ravitaillé puise dans la réserve
  if (M.mob > 0) S.food = Math.max(0, S.food - M.mob * K.sacksYear / 52); // une armée en campagne mange sur sa réserve
  { const wd = campDepotFor(homeCell()); let ok = 0; for (const g of ['clothes', 'leather']) { const need = M.men * K.wearYear[g] / 52, r = wd && need > 0 && state.treasury > 0 ? publicTake(wd, g, need) : { got: 0, paid: 0 }; flow('stateBuys', r.paid); gflow(g, 'state', r.got); ok += need > 0 ? Math.min(1, r.got / need) / 2 : 0.5; } S.dress = (S.dress ?? 0.5) + (ok - (S.dress ?? 0.5)) / 13; } // les tenues et le cuir s'usent en service
  S.food *= 1 - K.spoil * 12 / 52;
  const shoot = M.men * K.drillYear / 52, spare = Math.max(0, S.cart - M.men * K.pouch), q = Math.min(shoot, spare); S.cart -= q; S.drill += ((shoot > 0 ? q / shoot : 0) - S.drill) / 26;
  const aim = armyAims().cart, road = A.orders.filter(o => o.k === 'cart').reduce((t, o) => t + o.n, 0);
  if (M.men >= 20 && S.cart + road < aim * 0.7) { const c = ['irin', 'bahari'].find(x => routeOpen(x)); if (c) armyBuy(Math.ceil((aim - S.cart - road) / 1000) * 1000, c, 'cart'); }
}
// Commander des fusils ou des cartouches : payés à l'étranger, livrés quelques semaines plus tard
function armyBuy(n, from, k = 'rifle') {
  const K = ORDER.army, cost = k === 'cart' ? n / 1000 * K.cartPrice[from] : n * K.rifle[from]; if (!(n > 0)) return 'Rien à commander.'; if (!routeOpen(from)) return `La route de ${MARKETS[from].name} est fermée.`;
  if (cost + (state.pendingForeign || 0) > spendable()) return NO_MONEY;
  state.pendingForeign = (state.pendingForeign || 0) + cost; extOut('arms', cost);
  armyState().orders.push({ k, n, from, cost, day: state.day, arrive: state.day + (leadWeeks(from, state.port) + 4) * 7 });
  addLog(`Armée : ${fmt(n)} ${k === 'cart' ? 'cartouches' : 'fusils'} commandé${k === 'cart' ? 'e' : ''}s à ${MARKETS[from].name}, ${fmt(cost)}.`); return null;
}
function armyMobilise(k) {
  const A = armyState(), was = A.mob; if (k === was) return null; if (k > was + 1) return 'On appelle une classe après l’autre.';
  A.mob = k; const N = ['fin de la mobilisation, chacun rentre chez lui', 'les réservistes sont rappelés', 'la première classe est appelée', 'la deuxième classe est appelée'][k];
  for (const g in state.discontent) state.discontent[g] = clamp((state.discontent[g] || 0) + (k > was ? ORDER.army.mobAnger : -ORDER.army.mobAnger / 2), 0, 100);
  if (k > was) for (const c in BORDER_COUNTRIES) changeRelation(c, -3);
  addLog(`Armée : ${N}.`); journalOfficiel('defense', ministerOf('defense') ? ministerOf('defense').name : 'le Gouverneur', 'Mobilisation', N.replace(/^./, c => c.toUpperCase())); return null;
}
// La colère des familles dont on prend les fils
const armyGrief = () => { const M = armyMen(); return M.P.pop > 0 ? Math.min(10, (M.drafted + M.mob) / M.P.pop * 1000 * ORDER.army.griefPer1000) : 0; };

// ---------- La gendarmerie : les campagnes hors de tout district ----------
function gendarmeNeeds(add) {
  const K = ORDER.gend, cells = state.cells.filter(c => c.pop >= 1 && isLandCell(c) && !districtOf(c)).sort((a, b) => b.pop - a.pop); if (!cells.length) return;
  for (const b of coverBases(cells, cells.map(c => ({ x: c.x, y: c.y, name: cityName(c) })), DEFENSE.corps.gendarmes.reach)) {
    const S = new Set(b.cells), pop = cells.filter(c => S.has(defenseCellKey(c))).reduce((t, c) => t + c.pop, 0); if (pop < K.minPop) continue;
    const N = DEFENSE.corps.gendarmes.staff.N + Math.floor(pop / K.perAgent); add({ key: `gend:${b.x},${b.y}`, corps: 'gendarmes', kind: 'brigade', rankId: 'gendarmes', x: b.x, y: b.y, cells: b.cells, pop, staff: { Q: 1 + Math.floor(N / 12), N }, label: `Brigade de ${b.name}` });
  }
}
// La présence de l'État que porte une brigade, hors des districts
const gendCover = c => state.defense && state.defense.view && !districtOf(c) ? defenseCover('gendarmes', c) * ORDER.gend.presence : 0;

// ---------- Les faits du mois ----------
const orderZone = c => { const d = districtOf(c); return d ? 'd' + d.id : 'x'; };
const zoneDistrict = z => z === 'x' ? null : districtById(Number(z.slice(1)));
const zoneName = z => { const d = zoneDistrict(z); return d ? dTitleOf(d) : 'Les campagnes'; };
const dTitleOf = d => d.name.replace(/^District d(e la |e |’|u )/, (m, a) => a === 'e la ' ? 'La ' : a === 'u ' ? 'Le ' : '').replace(/^./, c => c.toUpperCase());
const policeOf = d => state.offices.filter(o => o.type === 'police' && (d ? (o.district === d.id || !o.district && districtOf(cellAt(o.x, o.y)) === d) : !districtOf(cellAt(o.x, o.y))));
const officeMen = o => o.district ? o.open ? Object.values(o.staff || {}).reduce((t, n) => t + n, 0) : 0 : Object.values(OFFICE_TYPES[o.type].staff).reduce((t, n) => t + n, 0);
const gendMen = () => { const v = (state.defense || {}).view; return v ? v.needs.filter(n => n.corps === 'gendarmes').reduce((t, n) => t + ((n.got || {}).Q || 0) + ((n.got || {}).N || 0), 0) : 0; };
const zoneMen = z => policeOf(zoneDistrict(z)).reduce((t, o) => t + officeMen(o), 0) + (z === 'x' ? gendMen() : 0);
const policePrio = z => { const d = zoneDistrict(z); return (d ? d.police : orderState().prio) || 'egal'; };
// La chance de résoudre une affaire : la présence sur place, et la priorité donnée
const solveOdds = (c, k, z) => { const K = ORDER.solve, p = policePrio(z); return Math.min(K.max, (K.base + K.reach * Math.min(1, c.coverage || 0)) * (p === 'egal' ? 1 : p === k ? K.prio : K.other)); };
// Là où l'on arrête les coupables, on recommence moins : le taux d'affaires résolues du mois d'avant
const orderDeter = c => 1.1 - 0.35 * (orderState().rate[orderZone(c)] ?? 0.3);
const coastWatched = c => { const v = (state.defense || {}).view, near = n => Math.max(Math.abs(n.x - c.x), Math.abs(n.y - c.y)) <= ORDER.coast.reach; return !!v && v.needs.some(n => n.corps === 'customs' && (n.fill || 0) >= 0.5 && near(n)); };
function orderCase(c, k, r) {
  const O = orderState(), z = orderZone(c), m = marketOf(c), shops = m ? merchantsAt(m).filter(x => x.cash > 40) : [], ok = r() < solveOdds(c, k, z), at = k === 'vol' && shops.length && r() < 0.5 ? shops[Math.floor(r() * shops.length)] : null;
  let v = 0, who = '';
  if (at) { v = Math.round(Math.min(at.cash * 0.1, 15 + r() * 60)); who = at.name; if (!ok) { at.cash -= v; state.purse.indep += v; } } // l'argent volé se dépense ; retrouvé, il revient à son maître
  else if (k === 'vol') { v = Math.round(4 + r() * 14); who = ['une famille', 'une veuve', 'un cultivateur', 'un charretier', 'une marchande des rues'][Math.floor(r() * 5)]; }
  else if (k === 'fraude') { v = Math.round(10 + r() * 40); who = shops.length ? `les clients de ${shops[Math.floor(r() * shops.length)].name}` : 'des acheteurs'; }
  else if (k === 'contre') { v = Math.round(20 + r() * 90); who = 'la douane'; }
  else who = ['deux dockers', 'deux voisins', 'des ouvriers', 'un cabaretier', 'deux familles'][Math.floor(r() * 5)];
  O.cases.unshift({ day: state.day - Math.floor(r() * 28), k, x: c.x, y: c.y, z, who, v, ok }); return { z, k, ok, v };
}
// Chaque mois, après la justice (qui compte les crimes de chaque case)
function orderMonth() {
  const O = orderState(), K = ORDER, r = makeRng(state.seed * 313 + ++O.no * 71), M = { day: state.day, z: {}, raids: 0 };
  computeCoverage(); troubleEnd('rien');
  for (const c of state.cells) {
    if (!(c.pop > 0)) continue;
    const i = idx(c.x, c.y), z = orderZone(c), R = M.z[z] = M.z[z] || { n: 0, ok: 0, v: 0, by: {} }, sea = isCoast(c) || c.y <= 1, w = { ...K.kinds, contre: sea ? K.kinds.contre * (coastWatched(c) ? 0.5 : 2) : 0 }, tot = Object.values(w).reduce((t, x) => t + x, 0);
    let a = (O.acc[i] || 0) + (c.crimes || 0);
    while (a >= 1) { a--; let p = r() * tot, k = 'vol'; for (const q in w) { p -= w[q]; if (p <= 0) { k = q; break; } } const e = orderCase(c, k, r); R.n++; R.by[k] = (R.by[k] || 0) + 1; if (e.ok) R.ok++; else R.v += e.v; }
    O.acc[i] = a;
  }
  for (const z in M.z) { const R = M.z[z], was = O.rate[z] ?? 0.3; O.rate[z] = R.n ? was + (R.ok / R.n - was) * Math.min(1, R.n / 6) : was; }
  M.raids = raidsMonth(r);
  O.hist.unshift(M); O.hist.length = Math.min(O.hist.length, 24); O.cases.sort((a, b) => b.day - a.day); O.cases.length = Math.min(O.cases.length, 150);
  troubleMonth(r); armyMonth();
}
// Les douze derniers mois d'une zone, en moyenne par mois
function orderSum(z = null, n = 12) {
  const H = orderState().hist.slice(0, n), o = { n: 0, ok: 0, v: 0, by: {}, months: H.length }; for (const m of H) for (const k in m.z) if (z === null || k === z) { const R = m.z[k]; o.n += R.n; o.ok += R.ok; o.v += R.v; for (const b in R.by) o.by[b] = (o.by[b] || 0) + R.by[b]; }
  const d = Math.max(1, H.length); return { ...o, perM: o.n / d, vM: o.v / d, rate: o.n ? o.ok / o.n : null };
}

// ---------- Les incidents de frontière ----------
// Des bandes passent là où personne ne tient la ligne : elles vident les caisses des commerçants et repartent avec
function raidsMonth(r) {
  const K = ORDER.raid, v = (state.defense || {}).view, O = orderState(); let n = 0;
  for (const k in BORDER_COUNTRIES) {
    const B = BORDER_COUNTRIES[k], C = state.cells.filter(c => c.y <= K.depth && c.x >= B.fromX && c.x <= B.toX && c.pop >= K.minPop); if (!C.length) continue;
    const s = v && v.needs.find(x => x.corps === 'troops' && x.kind === 'garrison' && x.country === k), hold = s ? (s.fill || 0) * (0.6 + 0.4 * armyForce().armed) : 0;
    if (r() >= K.odds * ((state.relations[k] ?? 50) < 40 ? 1.6 : 1) * (1 - 0.95 * hold)) continue;
    const c = C.sort((a, b) => b.pop - a.pop)[Math.floor(r() * Math.min(3, C.length))], m = marketOf(c), S = m ? merchantsAt(m).filter(x => x.cash > 50) : []; let left = K.take[0] + r() * (K.take[1] - K.take[0]), took = 0;
    for (const x of S) { const q = Math.min(left, x.cash * 0.25); x.cash -= q; left -= q; took += q; if (left <= 0) break; }
    extOut('raids', took); n++; O.cases.unshift({ day: state.day, k: 'raid', x: c.x, y: c.y, z: orderZone(c), who: S.length ? 'les boutiques' : 'les cases du bord', v: Math.round(took), ok: false, from: k });
    for (const g in state.discontent) state.discontent[g] = clamp((state.discontent[g] || 0) + 1, 0, 100);
    pushEvent('raid:' + k, 1, `Une bande venue du côté ${affDe(B.name)} a pillé ${cityName(c)}${took >= 1 ? ` : ${fmt(Math.round(took))} emportés` : ''}.`, goTo('defense', 'Armée de terre'));
  }
  return n;
}

// ---------- Les troubles ----------
const orderMad = () => { let n = 0, t = 0; for (const k in state.groups) { const p = groupPop(state.groups[k]); n += p; t += p * ((state.discontent || {})[k] || 0); } return n ? t / n : 0; };
function troubleMonth(r) {
  const O = orderState(), K = ORDER.trouble, mad = orderMad(); if (O.trouble || mad < K.from) return;
  const D = (state.districts || []).map(d => ({ d, pop: districtPop(d) })).filter(x => x.pop > 800).sort((a, b) => b.pop - a.pop); if (!D.length || r() >= (mad - K.from + 5) / 100) return;
  const { d, pop } = D[Math.floor(r() * Math.min(3, D.length))], crowd = Math.round(pop * (mad - K.from + 10) / 100 * K.share / 10) * 10, men = zoneMen('d' + d.id); if (crowd < 30) return;
  if (men * K.perMan >= crowd) { O.cases.unshift({ day: state.day, k: 'trouble', x: d.x, y: d.y, z: 'd' + d.id, who: `${fmtP(crowd)} personnes dans la rue`, v: 0, ok: true }); addLog(`${dTitleOf(d)} : ${fmtP(crowd)} personnes dans la rue. La police tient, chacun rentre chez soi.`); return; }
  O.trouble = { id: O.no, z: 'd' + d.id, crowd, men, day: state.day };
}
// La fin d'un trouble : la troupe, un arrangement, ou rien
function troubleEnd(how) {
  const O = orderState(), T = O.trouble; if (!T) return null; const d = zoneDistrict(T.z), K = ORDER.trouble, down = v => { for (const g in state.discontent) state.discontent[g] = clamp((state.discontent[g] || 0) + v, 0, 100); };
  let text = '', v = 0;
  if (how === 'troupe') { down(-3); seatRel('travail', -5); seatRel('armee', 2); text = 'la réserve a dégagé la rue'; }
  else if (how === 'argent') { v = T.crowd * K.pay; if (v > spendableCapital()) return NO_CAPITAL; state.pendingOther += v; down(-6); seatRel('travail', 3); text = `on a parlé, et payé ${fmt(v)}`; }
  else { const m = d && marketOf(cellAt(d.x, d.y)); for (const x of m ? merchantsAt(m) : []) for (const g in x.stock) { v += Math.max(0, x.stock[g]) * K.loot * marketPrice(g); x.stock[g] *= 1 - K.loot; } down(-1); seatRel('commerce', -5); text = `des boutiques ont été vidées, pour ${fmt(Math.round(v))}`; }
  O.cases.unshift({ day: state.day, k: 'trouble', x: d ? d.x : state.landing.x, y: d ? d.y : state.landing.y, z: T.z, who: `${fmtP(T.crowd)} personnes dans la rue`, v: how === 'rien' ? Math.round(v) : 0, ok: how !== 'rien' });
  addLog(`${d ? dTitleOf(d) : 'La capitale'} : ${text}.`); O.trouble = null; return null;
}
// Chaque mois : les fusils qui s'usent, les appelés qui rentrent et deviennent réservistes, les réservistes qui vieillissent
function armyMonth() {
  const A = armyState(), M = armyMen(), K = ORDER.army;
  A.arms *= 1 - 1 / (K.rifleYears * 12); // un fusil dure quinze ans
  A.reserve = Math.max(0, A.reserve + M.drafted / K.draftMonths + M.career / K.careerMonths - A.reserve * K.fade / 12);
  if (A.mob) for (const g in state.discontent) state.discontent[g] = clamp((state.discontent[g] || 0) + A.mob * 0.5, 0, 100);
  const D = state.defense; if (D) { D.leakLast = D.leak || 0; D.leak = 0; }
}

// ---------- Au parapheur ----------
Object.assign(AFFAIRS, {
  trouble: {
    subject: 'justice', ministry: 'interior', sort: () => 'urgent',
    check() { const T = orderState().trouble; return T ? [{ key: 'trouble:' + T.id, prio: 90, v: T.crowd, d: { n: fmtP(T.crowd), m: fmtP(T.men) } }] : []; },
    title: () => { const T = orderState().trouble; return T ? `La police est débordée : ${zoneName(T.z)}` : 'La police est débordée'; },
    open: ['{n} personnes sont dans la rue, et nous n’avons là-bas que {m} agents.', 'la rue ne nous écoute plus. {n} personnes, {m} policiers.'],
    cause() { const u = unemploymentRate(), h = state.hh ? state.hh.coverage : 1; return h < 0.9 ? 'Ils ont faim, et ils le crient.' : u > 0.1 ? 'Ils veulent du travail.' : 'La colère montait depuis des mois. Il a suffi d’une dispute au marché.'; },
    after: () => [['Avant la fin du mois', 'des boutiques vidées, et les commerçants qui nous en veulent']],
    options() {
      const T = orderState().trouble; if (!T) return []; const v = (state.defense || {}).view, res = v ? v.needs.filter(n => n.kind === 'reserve').reduce((t, n) => t + ((n.got || {}).Q || 0) + ((n.got || {}).N || 0), 0) : 0, pay = T.crowd * ORDER.trouble.pay;
      return [res >= 20 && { id: 'troupe', x: 'a', label: 'Envoyer la réserve de l’armée', when: 'Dans la semaine', on: false, text: `${fmtP(res)} soldats. La rue se vide, et le siège du Travail ne l’oubliera pas.`, run: () => troubleEnd('troupe') },
        { id: 'argent', x: 'a', label: 'Parler, et payer', when: 'Tout de suite', cost: pay, on: true, text: 'Des vivres et quelques salaires en retard. La colère retombe pour de bon.', run: () => troubleEnd('argent') }].filter(Boolean);
    },
  },
  rifles: {
    subject: 'justice', ministry: 'defense', sort: () => 'pros',
    check() { const n = riflesShort(), m = armyMen().men; return m >= 40 && n >= 20 && n > m * 0.2 ? [{ prio: 44, v: n, d: { n: fmtP(n), m: fmtP(m) } }] : []; },
    title: () => 'Des soldats sans fusil',
    open: ['sur {m} hommes, {n} montent la garde avec un bâton.', '{n} de nos {m} soldats n’ont pas d’arme.'],
    cause: () => 'Le pays ne fabrique pas de fusils. Il faut les commander dehors.',
    after: () => [['Tant qu’ils manquent', 'une troupe sans fusil ne vaut qu’un tiers de sa force']],
    options() { const n = riflesShort(); return ['irin', 'bahari'].filter(c => routeOpen(c)).map((c, i) => ({ id: 'arms:' + c, x: 'a', label: `${fmt(n)} fusils ${affDe(MARKETS[c].name)}`, when: `${fmt(leadWeeks(c, state.port) + 4)} semaines`, cost: n * ORDER.army.rifle[c], on: i === 0, text: `${fmt(ORDER.army.rifle[c])} la pièce.`, run: () => armyBuy(n, c) })); },
  },
});

// Une partie d'avant l'ordre public : la garnison garde ses fusils, les corps nouveaux entrent dans l'ordre et le plafond
function migrateOrdre() {
  const D = state.defense, A = armyState(); orderState(); if (!D) return;
  A.arms = Math.round((D.staff.troops || {}).Q + (D.staff.troops || {}).N || 0);
  for (const c in DEFENSE.corps) D.staff[c] = D.staff[c] || { Q: 0, N: 0 };
  D.order = [...D.order.filter(r => DEFENSE.ranks[r]), ...Object.keys(DEFENSE.ranks).filter(r => !D.order.includes(r))]; if (D.post) for (const k in D.post) if (!DEFENSE.corps[D.post[k].corps]) delete D.post[k];
  const F = (state.foundings || {}).defense; if (F && F.done && !F.choices) F.choices = {};
  const s = defenseSum(defenseNeeds(), n => n.corps !== 'troops'); D.cap = { Q: s.Q, N: s.N }; D.wait = {};
  const P = armyPlan(); addLog(`La police a de vraies affaires, la gendarmerie garde les campagnes, et l’armée de terre a son noyau : ${fmtP(P.core)} hommes pour ${fmtP(P.pop)} habitants. La loi sur l’armée s’écrit au Conseil.`);
}
