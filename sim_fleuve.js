'use strict';
// Rasi – le fleuve ouvert à la concurrence (décisions de Charles, 26 décembre 2026, 11 h 28 et 13 h 02) : la Société des transports fluviaux n'est plus seule, des patrons achètent des chalands et paient leurs équipages ;
// les ports fluviaux restent publics, chacun avec son autorité, sa caisse, ses dockers et un même tarif pour tous. Le trajet (riverTrip, riverRoute) et le chargement (transportGoods) sont dans sim_logistics.js. Valeurs : RIVER.

// ---------- Les bateliers ----------
const boats = () => state.boats || [];
const riverOps = () => state.stf ? [{ k: 'stf', S: state.stf }, ...boats().map(B => ({ k: 'boat:' + B.id, S: B }))] : [];
const armedOf = S => Math.min(S.barges, S.armed ?? S.barges); // les chalands qui ont un équipage
const armedBarges = () => riverOps().reduce((t, o) => t + armedOf(o.S), 0);
const boatName = S => S.name || RIVER.name;
const boatCrew = () => RIVER.crew.N * WAGES.N + RIVER.crew.Q * WAGES.Q; // la paie d'un équipage, par mois
function boatBill(S, v) { S.cash += v; S.week.revenue += v; S.cum.revenue += v; S.cur.revenue += v; plAdd(S, 'sales', v); }
// Le prix d'un batelier : une part de celui de la charrette, qu'il baisse pour gagner du monde ; jamais plus que ce qui garde le fleuve moins cher, jamais sous son coût
const riverLow = () => { const L = riverOps().filter(o => armedOf(o.S) > 0).map(o => o.S.factor); return L.length ? Math.min(...L) : state.stf ? state.stf.factor : 1; };
const riverPrice = (V, S) => Math.max(V.R.opPerT, Math.min(V.R.cartPerT * S.factor, V.left));

// ---------- Les ports fluviaux : une autorité publique par port ----------
const riverAcct = d => centralAcct('river:' + d.id, `Autorité du ${lowerFirst(d.name || 'port fluvial')}`);
const riverFee = () => RIVER.quay.fee;
const riverQuayT = d => RIVER.quay.t * (1 + (d.quaysMore || 0)); // un appontement au départ, un de plus à chaque chantier de l'autorité
// Un droit encaissé : les dockers sont payés à la tonne, le reste va à la caisse du port
function riverDues(id, v) {
  const d = depotById(id); if (!(v > 0)) return; if (!d) { flow('quay', v); return; }
  const a = riverAcct(d), w = v * Math.min(1, RIVER.quay.docker / RIVER.quay.fee); a.cash += v; txn(a, 'dues', v); plAdd(a, 'dues', v); a.cash -= w; txn(a, 'wages', -w, '', 0, 'dockers'); plAdd(a, 'dockers', w); toHH('wages', w);
}
// Le quai trop petit : l'autorité agrandit son port sur ses recettes, et attend d'avoir de quoi payer
function riverPortsWeek() {
  for (const d of riverPorts()) {
    const use = (d.quayT || 0) / riverQuayT(d); d.quayUse = d.quayUse === undefined ? use : d.quayUse * 0.75 + use * 0.25; d.quayLast = d.quayT || 0; d.quayT = 0;
    { const a = riverAcct(d), extra = a.cash - RIVER.quay.keep; if (extra > 1) { a.cash -= extra; flow('quay', extra); plAdd(a, 'reversed', extra); } } // ce qui dépasse deux appontements revient au Trésor
    d.quayFull = use >= RIVER.quay.full ? (d.quayFull || 0) + 1 : 0; if (d.quayFull < RIVER.quay.weeks || state.projects.some(p => p.type === 'riverQuay' && p.x === d.x && p.y === d.y && ['active', 'queued', 'planned'].includes(p.status))) continue;
    const T = PROJECTS.riverQuay, p = newProjectRecord({ type: 'riverQuay', name: `${T.name} : ${d.name}`, ministry: T.ministry, x: d.x, y: d.y, materials: { ...T.materials }, labor: JSON.parse(JSON.stringify(T.labor)), ownerPay: 'river:' + d.id }), a = riverAcct(d); if (a.cash < projectPlan(p).total * BTP.usual) continue; d.quayFull = 0; state.projects.push(p);
    const e = launchProject(p); if (e) { state.projects = state.projects.filter(x => x !== p); continue; } addLog(`${d.name} : son autorité bâtit un appontement sur ses recettes, le quai est plein depuis ${fmt(RIVER.quay.weeks)} semaines.`);
  }
}

// ---------- Chaque semaine ----------
function riverWeek() {
  if (!state.stf) return; const mi = Math.floor(state.day / 30.44), turn = mi !== state.stf.monthIdx;
  for (const o of riverOps()) boatWeek(o.S, o.k); riverPortsWeek();
  if (turn) { for (const B of boats().slice()) boatOwner(B); boatBirth(); }
}
// Un batelier : les équipages sont payés, les chalands commandés arrivent, la flotte suit ce qui attend, et chaque mois le prix se règle
function boatWeek(S, k) {
  const mine = s => s.good === 'barge' && s.owner === k;
  S.ordered = S.ordered.filter(b => { if (b.ship || b.readyDay > state.day) return true; S.barges += b.n; addLog(`${boatName(S)} : ${fmtP(b.n)} chaland${b.n > 1 ? 's' : ''} mis en service.`); return false; });
  // Un équipage par chaland qui sert : ce qu'on lui a demandé en moyenne sur huit semaines dit combien naviguent, un au moins
  const perBargeWeek = RIVER.bargeT * 7 / 6; S.hist = [...(S.hist || []), (S.moved || 0) + S.waitT].slice(-8); S.moved = 0; const avgT = S.hist.reduce((t, v) => t + v, 0) / S.hist.length; S.armed = Math.min(S.barges, Math.max(1, Math.ceil(avgT * 1.3 / perBargeWeek - 1e-9)));
  const wages = armedOf(S) * boatCrew() / WEEKS_PER_MONTH;
  S.cash -= wages; S.week.wages += wages; S.cum.wages += wages; S.cur.cost += wages; toHH('wages', wages); plAdd(S, 'wages', wages);
  // Entretien : 20 % de la coque en planches par an, achetées à la bourse et payées à l'arrivée sur sa caisse
  { const z = centralSite(-82000000 - (S.id || 0), 'stf', k, boatName(S), capitalDepot()), zd = depotById(z.depotId), need = S.barges * RIVER.upkeepPlanksYear / 52;
    const h = ownedBy(z, 'sawnWood'), q = Math.min(need, h, zd.stock.sawnWood || 0);
    if (q > 1e-9) { const c = (z.paidCost.sawnWood || 0) * q / Math.max(1e-9, h), u = siteUse(z, 'sawnWood', q); zd.stock.sawnWood = Math.max(0, (zd.stock.sawnWood || 0) - u); S.cur.cost += c; plAdd(S, 'inputs', c); gflow('sawnWood', S.id ? 'private' : 'state', u); }
    z.specs = []; z.bids = {};
    let w = Math.max(0, need * 4 - ownedBy(z, 'sawnWood') - contractIncoming(z, 'sawnWood')); if (w * marketPrice('sawnWood') > Math.max(0, S.cash)) w = Math.max(0, S.cash) / Math.max(1e-9, marketPrice('sawnWood'));
    if (w > 0.05) z.specs.push({ g: 'sawnWood', flowMonthly: w, T: w, kind: 'inputs' }); }
  // La flotte : ce qui a attendu le fleuve, en chalands ; commandés d'un coup (8 semaines), dans la limite de la caisse (un mois de salaires gardé)
  const need = Math.ceil(avgT / perBargeWeek - 1e-9) - S.barges - S.ordered.reduce((t, b) => t + b.n, 0) - state.ships.filter(mine).reduce((t, s) => t + s.qty, 0);
  const n = Math.max(0, Math.min(need, Math.floor((S.cash - (S.barges + 1) * boatCrew()) / GOODS.barge.importPrice))); if (n >= 1) bargeBuy(S, k, n);
  S.lastWeek = S.week; S.week = { revenue: 0, wages: 0 };
  // Le prix, chaque mois : baisse de 5 % tant que la demande monte sans que le bénéfice baisse, ou quand un autre lui prend ses clients ; remonte si ses chalands sont pleins à 90 % ou si le bénéfice baisse deux mois de suite
  const mi = Math.floor(state.day / 30.44);
  if (mi !== S.monthIdx) {
    const m = { t: S.cur.t, profit: S.cur.revenue - S.cur.cost, use: S.cur.cap > 1e-9 ? S.cur.t / S.cur.cap : 0 }, p = S.months[S.months.length - 1], pp = S.months[S.months.length - 2], beaten = m.use < 0.5 && riverOps().some(o => o.S !== S && o.S.factor < S.factor && armedOf(o.S) > 0);
    if (beaten) S.factor = Math.max(RIVER.minFactor, S.factor * (1 - RIVER.priceStep));
    else if (m.use > RIVER.fullUse || (p && pp && m.profit < p.profit && p.profit < pp.profit)) S.factor = Math.min(1, S.factor * (1 + RIVER.priceStep));
    else if (p && m.t > p.t + 1e-9 && m.profit >= p.profit - 1e-9) S.factor = Math.max(RIVER.minFactor, S.factor * (1 - RIVER.priceStep));
    S.months.push(m); if (S.months.length > 12) S.months.shift();
    S.monthIdx = mi; S.cur = { t: 0, revenue: 0, cost: 0, cap: 0 };
  }
  S.waitT = 0;
}
// Des chalands : aux Ateliers qui savent en faire, sinon par bateau. Rend vrai si la commande est partie
function bargeBuy(S, k, n) {
  if ((state.orders || []).some(o => o.client === k && o.status === 'open')) return false; const able = ateliers().filter(a => canMake(a, 'barge'));
  if (able.length && placeOrder(k, 'barge', n, 8)) return true; if (able.some(a => atelierBacklogWeeks(a) <= ATELIERS.maxBacklogWeeks) || placeImport('barge', n, true, k)) return false;
  const cost = importQuote('barge', n).cost; S.cum.barges += cost; S.ordered.push({ n, ship: true, readyDay: state.day + 56 }); addLog(`${boatName(S)} : ${fmtP(n)} chaland${n > 1 ? 's' : ''} commandé${n > 1 ? 's' : ''} (${fmt(cost)}), en service dans 8 semaines.`); return true;
}

// ---------- Un patron se lance, vit et s'arrête ----------
const riverDemand = () => riverOps().reduce((t, o) => t + (o.S.hist && o.S.hist.length ? o.S.hist.reduce((s, v) => s + v, 0) / o.S.hist.length : 0), 0); // tonnes par semaine, portées ou en attente
const boatStake = () => importQuote('barge', 1).cost + boatCrew() * 3; // un chaland et trois mois de paie
function boatBirth() {
  const per = RIVER.bargeT * 7 / 6, D = riverDemand(); if (state.boatNext > state.day || !state.patrons || D < RIVER.enter * per || D < (riverOps().reduce((t, o) => t + o.S.barges + o.S.ordered.reduce((s, b) => s + b.n, 0), 0) + 0.5) * per) return; // il faut du travail pour deux chalands, et plus que la flotte d'aujourd'hui
  const v = boatStake(), p = patrons().filter(q => !q.atelier && !q.country && !q.admin && !boats().some(B => B.boss === q.id) && q.purse >= v * 1.2).sort((x, y) => y.purse - x.purse)[0]; if (!p) return;
  const last = p.L.name.split(' ').slice(1).join(' ') || p.L.name, id = state.boatN = (state.boatN || 0) + 1, B = { id, name: `Bateliers ${last}`, boss: p.id, born: state.day, cash: v, capital: v, barges: 0, factor: Math.max(RIVER.minFactor, riverLow() * (1 - RIVER.priceStep)), ordered: [], free: 0, week: { revenue: 0, wages: 0 }, cum: { revenue: 0, wages: 0, barges: 0 }, months: [], monthIdx: Math.floor(state.day / 30.44), cur: { t: 0, revenue: 0, cost: 0, cap: 0 }, waitT: 0 };
  p.purse -= v; (state.boats = state.boats || []).push(B); state.boatNext = state.day + RIVER.every; if (!bargeBuy(B, 'boat:' + id, 1)) { p.purse += B.cash; state.boats = state.boats.filter(x => x !== B); state.boatNext = state.day + 30; return; }
  addLog(`${p.L.name} se lance sur le fleuve avec ${fmt(Math.round(v))} : ${B.name} commande son premier chaland, et demandera moins cher.`); pushEvent('boat:' + id, 1, `${B.name} se lance sur le fleuve, face à la ${RIVER.name}.`, goTo('transport', 'Fleuve et rail'));
}
function boatOwner(B) {
  const p = patronById(B.boss), keep = (B.barges + 1) * boatCrew() * 2 + GOODS.barge.importPrice, more = B.cash - keep; if (p && more > 100) { const v = more * 0.25; B.cash -= v; p.purse += v; p.got = (p.got || 0) + v; }
  const m = B.months[B.months.length - 1]; B.bad = B.barges > 0 && m && m.profit < 0 ? (B.bad || 0) + 1 : 0; if (B.cash >= 0 && B.bad < RIVER.months || state.ships.some(s => s.owner === 'boat:' + B.id && s.status !== 'done') || (state.orders || []).some(o => o.client === 'boat:' + B.id && o.status === 'open')) return;
  // Il s'arrête : la Société lui rachète ses chalands si elle en a l'usage et l'argent
  const S = state.stf, n = Math.min(B.barges, Math.max(0, Math.floor((S.cash - boatCrew()) / (GOODS.barge.importPrice * RIVER.resale)))), v = n * GOODS.barge.importPrice * RIVER.resale; if (n > 0) { S.cash -= v; B.cash += v; S.barges += n; }
  if (B.cash > 0) { if (p) p.purse += B.cash; else savingsIn(B.cash); } else if (B.cash < 0) { state.debt.reserve += B.cash; poolEarn('lost', -B.cash); } B.cash = 0;
  const z = centralSites().find(x => x.id === -82000000 - B.id); if (z) z.specs = []; state.boats = boats().filter(x => x !== B); state.boatNext = state.day + RIVER.every; addLog(`${B.name} quitte le fleuve, faute de gagner sa vie.${n > 0 ? ` La ${RIVER.name} rachète ${fmtP(n)} chaland${n > 1 ? 's' : ''}.` : ''}`);
}
