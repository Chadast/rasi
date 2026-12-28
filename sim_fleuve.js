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
  const perBargeWeek = bargeLoad() * 7 / 6; S.hist = [...(S.hist || []), (S.moved || 0) + S.waitT].slice(-8); S.moved = 0; const avgT = S.hist.reduce((t, v) => t + v, 0) / S.hist.length; S.armed = Math.min(S.barges, Math.max(1, Math.ceil(avgT * 1.3 / perBargeWeek - 1e-9)));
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
  const per = bargeLoad() * 7 / 6, D = riverDemand(); if (state.boatNext > state.day || !state.patrons || D < RIVER.enter * per || D < (riverOps().reduce((t, o) => t + o.S.barges + o.S.ordered.reduce((s, b) => s + b.n, 0), 0) + 0.5) * per) return; // il faut du travail pour deux chalands, et plus que la flotte d'aujourd'hui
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

// ================= Les canaux, la lagune et l'agence du fleuve (Charles, 26 décembre 2026, 14 h 09 à 14 h 40) =================
// Trois canaux : l'ouest (F18), la colline (K15 et K16), la mer (K19). Une agence permanente, au ministère des Transports, mène les travaux, encaisse les péages et fait draguer. Valeurs : WATERWAY.
const wayCell = s => cellAt('ABCDEFGHIJKLMNOPQRST'.indexOf(s[0]), Number(s.slice(1)) - 1);
const riverAgency = () => (state.agencies || []).find(a => a.kind === 'river') || null;
const wayDone = k => { const a = riverAgency(); return !!a && !!a.works[k] && a.works[k].st === 'done'; };
const cellCut = c => !!(state.canals || {})[idx(c.x, c.y)]; // une case dont le canal est ouvert
const seaCuts = () => { const a = riverAgency(); return a && a.depth >= WATERWAY.close ? ['F18', 'K19'].map(wayCell).filter(cellCut) : []; }; // les canaux de mer où un navire passe
const bargeLoad = () => RIVER.bargeT * (wayDone('lit') ? WATERWAY.load : 1) * (riverAgency() ? 0.4 + 0.6 * riverAgency().depth : 1); // la vase qui revient allège les chalands

// ---------- L'eau : le fleuve, la lagune, les canaux ouverts ----------
const isLagoon = c => !!c && (c.terrain === 'lagoon' || c.terrain === 'river' && c.bank === 'lagoon');
const lagoonShore = c => !!c && c.terrain !== 'lagoon' && isLandCell(c) && neighbors4(c).some(isLagoon);
const waterSide = c => c.terrain === 'river' || lagoonShore(c) || cellCut(c);
const nearSeaCut = c => seaCuts().some(k => Math.max(Math.abs(k.x - c.x), Math.abs(k.y - c.y)) <= WATERWAY.calm.reach);
const lagoonPort = c => lagoonShore(c) && nearSeaCut(c); // un navire peut y accoster par la lagune
const quayShoreM = c => coastM(c) + (lagoonPort(c) ? neighbors4(c).filter(isLagoon).length * SPACE.coastKmPerSide * 1000 * SPACE.coastShare.lagoon : 0);
const portCalm = P => { const d = depotById(P.depotId), c = d && cellOf(d); if (!c || !(state.canals && lagoonShore(c))) return 1; return nearSeaCut(c) ? 1 + WATERWAY.calm.gain : isCoast(c) ? 1 : 0; }; // à l'abri ; un port de lagune sans canal ouvert ne reçoit plus que des barques
const lagoonAnchor = d => { const c = cellOf(d); return !isCoast(c) && lagoonShore(c) ? (({ x, y }) => ({ x, y }))(neighbors4(c).find(isLagoon)) : null; };
// Les pas d'une case d'eau à l'autre : jours à l'aller, jours au retour, péage. Le fleuve suit son dessin sur la carte ; on descend plus vite qu'on ne remonte
let waterMemo = { k: '' };
function waterLinks() {
  const k = [Object.keys(state.canals || {}).join(), wayDone('delta'), wayDone('boucle')].join('|'); if (waterMemo.k === k && waterMemo.cells === state.cells) return waterMemo.L;
  const L = new Map(), km = MAP.cellKm, W = WATERWAY, add = (a, b, go, back, toll = 0) => { for (const [p, q, x, y] of [[a, b, go, back], [b, a, back, go]]) { const i = idx(p.x, p.y); if (!L.has(i)) L.set(i, []); L.get(i).push({ to: idx(q.x, q.y), go: x, back: y, toll }); } };
  const R = (state.riverPath || []).map(([x, y]) => cellAt(x, y)), down = km / RIVER.downKmDay, up = km / RIVER.upKmDay; for (let i = 1; i < R.length; i++) { const mud = isLagoon(R[i]) && !isLagoon(R[i - 1]) && !wayDone('delta') ? W.deltaDays : 0; add(R[i - 1], R[i], down + mud, up + mud); }
  if (wayDone('boucle')) add(wayCell('H14'), wayCell('G14'), down, up);
  const flat = km / W.lagoonKmDay, slow = km / W.canalKmDay; for (const c of state.cells) for (const [dx, dy] of [[1, 0], [0, 1]]) { const n = inMap(c.x + dx, c.y + dy) && cellAt(c.x + dx, c.y + dy); if (!n) continue; const A = isLagoon(c), B = isLagoon(n), x = cellCut(c), y = cellCut(n);
    if (A && B) add(c, n, flat, flat); else if (x && y || x && (B || n.terrain === 'river') || y && (A || c.terrain === 'river')) { const hill = [c, n].filter(z => cellCut(z) && z.terrain === 'ridge').length; add(c, n, slow + (hill > 1 ? W.lockDays : 0), slow + (hill > 1 ? W.lockDays : 0), hill === 2 ? W.toll.hill : hill ? W.toll.hill / 2 : 0); } }
  waterMemo = { k, cells: state.cells, L }; return L;
}
// Le chemin d'un port fluvial à un autre : le moins de jours, aller et retour ; null si l'eau ne les relie pas
function waterPath(a, b) {
  const ends = d => { const c = cellOf(d); return c.terrain === 'river' || cellCut(c) ? [idx(c.x, c.y), ...neighbors4(c).filter(isLagoon).map(n => idx(n.x, n.y))] : neighbors4(c).filter(isLagoon).map(n => idx(n.x, n.y)); };
  const L = waterLinks(), A = ends(a), B = new Set(ends(b)); if (!A.length || !B.size) return null; const best = new Map(A.map(i => [i, { d: 0, go: 0, back: 0, toll: 0, n: 0 }])), open = new Set(A);
  while (open.size) { let i = -1; for (const j of open) if (i < 0 || best.get(j).d < best.get(i).d) i = j; open.delete(i); const z = best.get(i); if (B.has(i)) { if (!z.n) return a.x === b.x && a.y === b.y ? null : { km: MAP.cellKm, goDays: 0.2, backDays: 0.2, toll: 0 }; return { km: z.n * MAP.cellKm, goDays: z.go, backDays: z.back, toll: z.toll }; }
    for (const e of L.get(i) || []) { const d = z.d + e.go + e.back + e.toll * 0.05, o = best.get(e.to); if (o && o.d <= d + 1e-9) continue; best.set(e.to, { d, go: z.go + e.go, back: z.back + e.back, toll: z.toll + e.toll, n: z.n + 1 }); open.add(e.to); } }
  return null;
}

// ---------- L'agence : fondée une fois, elle ne ferme pas ----------
function riverToll(v) { const a = riverAgency(); if (!a) { flow('quay', v); return; } a.cash += v; txn(a, 'dues', v); a.in.tolls = (a.in.tolls || 0) + v; a.tollM = (a.tollM || 0) + v; }
function wayFound(level) {
  if (riverAgency()) return 'L’agence du fleuve existe déjà.';
  (state.agencies = state.agencies || []).push({ id: state.nextId++, kind: 'river', name: WATERWAY.name, ministry: 'transport', status: 'river', cash: 0, due: 0, spent: 0, in: { works: 0, keep: 0, tolls: 0 }, rounds: [], round: 0, credits: [], born: state.day, level, depth: 1, works: {}, month: Math.floor(state.day / 30.44) });
  state.canals = state.canals || {}; addLog('L’agence du fleuve est fondée, au ministère des Transports. Elle entretient le fleuve toute l’année et mène ses grands travaux.'); return null;
}
const wayItems = k => WATERWAY.works[k].items.map(([type, at, late]) => ({ type, c: wayCell(at), late: !!late }));
const wayHas = it => it.type === 'port' ? allPorts().some(P => { const d = depotById(P.depotId); return d && d.x === it.c.x && d.y === it.c.y; }) : it.type === 'riverPort' && state.depots.some(d => d.riverPort && d.x === it.c.x && d.y === it.c.y);
const wayCost = k => progOnce('way:' + k, () => Math.round(wayItems(k).filter(it => !wayHas(it)).reduce((t, it) => t + buildCost(itemCost({ t: 'p', type: it.type, x: it.c.x, y: it.c.y })), 0) / 1000) * 1000);
const wayValue = () => Object.values((riverAgency() || { works: {} }).works).reduce((t, w) => t + (w.value || 0), 0);
const wayUpkeep = () => (state.riverPath || []).length * MAP.cellKm * WATERWAY.base + wayValue() * WATERWAY.rate; // l'entretien d'un an : le fleuve, plus une part de ce que valent ses ouvrages
const wayRuns = () => { const a = riverAgency(); return a ? Object.entries(a.works).filter(([, w]) => w.st === 'run') : []; };
// Lancer un travail : à une maison de grands travaux en un seul contrat, ou par appels d'offres
function waySign(k, firm) {
  const a = riverAgency(), W = WATERWAY.works[k]; if (!a) return 'Il faut d’abord l’agence du fleuve.'; if (a.works[k]) return 'Ce travail est déjà commandé.'; if (!W || W.at.some(s => !isLandCell(wayCell(s)))) return 'Le terrain ne convient pas.';
  const g = firm ? btpFirm(firm) : null; if (firm && !g) return 'Cette entreprise n’est plus là.'; a.works[k] = { st: 'run', day: state.day, cost: wayCost(k), value: 0, whole: g ? g.id : null, items: wayItems(k).map(it => ({ type: it.type, x: it.c.x, y: it.c.y, late: it.late })) }; progMemo.k = '';
  recordChoice('Transports', W.name, g ? g.name : 'appels d’offres'); addLog(`${a.name} : « ${W.name.toLowerCase()} » est commandé${g ? ` à ${g.name}` : ', par appels d’offres'}, pour environ ${fmt(a.works[k].cost)}.`); return null;
}
function wayStart(a, w, it) {
  const T = PROJECTS[it.type], c = cellAt(it.x, it.y); if (wayHas({ type: it.type, c })) { it.done = true; return null; } const e0 = siteError(T, c, AG); if (e0) return e0;
  const p = newProjectRecord({ type: it.type, name: T.name, ministry: 'transport', agency: a.id, x: it.x, y: it.y, materials: { ...T.materials }, labor: JSON.parse(JSON.stringify(T.labor)) });
  state.projects.push(p); a.whole = w.whole; const g = w.whole && btpFirm(w.whole), ok = g && wholeAward(a, p); a.whole = null; if (ok) { it.p = p.id; return null; }
  const e = launchProject(p); if (e) { state.projects = state.projects.filter(x => x !== p); return e; } it.p = p.id; return null;
}
// Ce que ses chantiers demanderont bientôt : le prochain versement d'un marché quand il approche, ou deux mois d'un chantier qu'elle mène elle-même
const waySoon = p => p.btp ? (p.progress || 0) >= [0, 0.35, 0.8][p.btpStep || 0] ? fullPrice(p) * (BTP.pay[p.btpStep || 0] || 0) : 0 : p.tender || p.await ? projectPlan(p).total * BTP.usual * worksRatio() * BTP.pay[0] * 1.15 : Math.min(8, Math.max(1, projectPlan(p).minWeeks)) / Math.max(1, projectPlan(p).minWeeks) * projectPlan(p).total * 1.5;
const wayPurse = a => Math.max(0, (a.in.works || 0) - (a.spent || 0)); // l'argent des travaux, à part de celui de l'entretien
function waterwayWeek(a) {
  a.wait = '';
  for (const [k, w] of Object.entries(a.works)) {
    if (w.st !== 'run') continue;
    for (const it of w.items) if (it.p && !it.done) { const p = projectById(it.p); if (!p || p.status === 'stopped') { delete it.p; it.tries = (it.tries || 0) + 1; it.again = state.day + 56; } else if (p.status === 'done') { it.done = true; w.value += fullPrice(p) || p.spent || 0; } }
    const cuts = w.items.every(it => it.late || it.done), on = w.items.filter(it => it.p && !it.done).length, todo = w.items.filter(it => !it.p && !it.done && (!it.late || cuts) && !(it.again > state.day));
    for (const it of todo.slice(0, Math.max(0, WATERWAY.live - on))) {
      const v = buildCost(itemCost({ t: 'p', type: it.type, x: it.x, y: it.y })) * BTP.pay[0] * 1.15, promised = agencyProjects(a).reduce((t, p) => t + waySoon(p), 0);
      if (wayPurse(a) < promised + v - 1) { wayCall(a, promised + v - wayPurse(a)); if (wayPurse(a) < promised + v - 1) { a.wait = 'le compte Investissement ne suffit pas'; break; } }
      const e = wayStart(a, w, it); if (e) { it.again = state.day + 28; a.wait = e; if (it.late && (it.tries = (it.tries || 0) + 1) > 6) { it.done = true; it.fail = e; } }
    }
    if (cuts && !w.open) { w.open = state.day; wayOpen(k); } if (w.items.every(it => it.done)) { w.st = 'done'; w.end = state.day; }
  }
  const lack = agencyProjects(a).reduce((t, p) => t + waySoon(p), 0) - wayPurse(a); if (lack > 1) { wayCall(a, lack); if (wayPurse(a) + 1 < agencyProjects(a).reduce((t, p) => t + waySoon(p), 0)) a.wait = a.wait || 'le compte Investissement ne suffit pas'; }
  { const next = wayRuns().flatMap(([, w]) => w.items).filter(it => !it.p && !it.done).length, over = wayPurse(a) - agencyProjects(a).reduce((t, p) => t + waySoon(p), 0); if (wayRuns().length && over > 100000 && (!next || state.treasury < 0)) { const v = Math.min(a.cash, over); a.cash -= v; txn(a, 'fundback', -v, '', 0, 'Trésor'); a.in.works -= v; state.treasury += v; } } // l'argent d'avance qui dort revient au Trésor
  if (!wayRuns().length && wayPurse(a) > 1) { const v = Math.min(a.cash, wayPurse(a)); a.cash -= v; txn(a, 'fundback', -v, '', 0, 'Trésor'); a.in.works -= v; state.treasury += v; } // les travaux finis, le reste revient au Trésor
  wayShips(a); const m = Math.floor(state.day / 30.44); if (m !== a.month) { a.month = m; wayMonth(a); }
}
function wayCall(a, v) { v = Math.min(v, Math.max(0, spendableCapital(agencyEnv(a)))); if (!(v > 0.5)) return; a.cash += v; txn(a, 'fund', v, '', 0, 'Trésor'); a.in.works += v; state.pendingCapital += v; envSpend(agencyEnv(a), v, true, a.name); }
// Un tronçon livré : quand tous ceux d'une case le sont, le canal s'y ouvre
function waterwayDone(p) {
  const a = riverAgency(); if (!a || !['seaCanal', 'hillCanal'].includes(p.type)) return; const k = idx(p.x, p.y);
  if (Object.values(a.works).every(w => w.items.every(it => it.x !== p.x || it.y !== p.y || it.type !== p.type || it.done || it.p === p.id || (projectById(it.p) || {}).status === 'done'))) { (state.canals = state.canals || {})[k] = state.day; if (riverMemo) riverMemo.day = -1; addLog(`Le canal ${cellName(p)} est ouvert à l’eau.`); }
}
function wayOpen(k) {
  if (riverMemo) riverMemo.day = -1; const W = WATERWAY.works[k], say = { ouest: 'Le canal de l’ouest est ouvert : les navires entrent dans la lagune près d’Uzola.', centre: 'Les canaux du centre sont ouverts : le fleuve, la lagune et la mer se rejoignent. Les quais des deux façades suivent.' }[k] || `${W.name} : c’est fait. ${W.text}`;
  addLog(say); pushEvent('way:' + k, 1, say, goTo('transport', 'Agence du fleuve'));
}
// Le péage des navires : les ports à l'abri le reversent à l'agence
function wayShips(a) { if (!seaCuts().length) return; for (const P of allPorts()) { if (portCalm(P) <= 1) continue; const A = centralState().accts['port:' + P.depotId], v = A ? Math.min(Math.max(0, A.cash), (P.lastUnloadedT || 0) * WATERWAY.toll.ship) : 0; if (v > 0) { A.cash -= v; txn(A, 'tolls', -v, '', 0, a.name); plAdd(A, 'tolls', v); riverToll(v); } } }
// Le marché de dragage : cinq ans, au moins cher ; sans candidate, l'agence drague elle-même et paie plus
function dredgeBids() {
  const M = WATERWAY.dredge.margin; return btpAll().filter(b => homeBtp(b) ? (b.btp.cls || 0) >= 1 : !guestShut(b)).map(b => ({ b, k: 1 + (homeBtp(b) ? M.home : M[kindOf(b)] || M.other) + 0.02 * Math.min(3, (b.btp.regions || []).length) })).sort((x, y) => x.k - y.k);
}
function dredgeSign(a) {
  const x = dredgeBids()[0], old = a.dredge; a.dredge = { a: x ? x.b.id : null, name: x ? x.b.name : 'l’agence elle-même', k: x ? x.k : WATERWAY.dredge.alone, until: state.day + 365 * WATERWAY.dredge.years, n: dredgeBids().length };
  if (!old || old.a !== a.dredge.a) addLog(x ? `Dragage du fleuve : ${x.b.name} emporte le marché pour ${fmt(WATERWAY.dredge.years)} ans, ${fmt(Math.round(wayUpkeep() * x.k))} par an.` : 'Dragage du fleuve : aucune entreprise n’a répondu, l’agence drague elle-même.');
}
function wayMonth(a) {
  const W = WATERWAY, D = a.dredge; if (!D || D.until <= state.day || D.a && (!btpFirm(D.a) || !homeBtp(btpFirm(D.a)) && guestShut(btpFirm(D.a)))) dredgeSign(a);
  const price = wayUpkeep() / 12 * a.dredge.k, need = W.staff + price, mine = () => Math.max(0, a.cash - wayPurse(a)), aid = Math.min(Math.max(0, need - mine()) * a.level, Math.max(0, spendable() - state.pendingSubsidies)); if (aid > 0.5) { a.cash += aid; txn(a, 'fund', aid, '', 0, 'Trésor'); a.in.keep += aid; state.pendingSubsidies += aid; }
  const s = Math.min(W.staff, mine()); a.cash -= s; txn(a, 'hq', -s); toHH('wages', s); const v = Math.min(price, mine()), b = a.dredge.a && btpFirm(a.dredge.a); a.cash -= v; txn(a, 'inputs', -v, '', 0, a.dredge.name);
  if (b) { const w = v * W.dredge.wages; b.cash += v - w; txn(b, 'sale', v, '', 0, 'dragage'); txn(b, 'wages', -w, '', 0, 'dragage'); b.btp.sales += v; b.btp.cost += w; b.btp.gain = (b.btp.gain || 0) + v - w; toHH('wages', w); } else toHH('wages', v);
  const r = price > 0 ? v / price : 1, was = a.depth; a.depth = clamp(r > 0.99 ? a.depth + W.mend : a.depth - W.silt * (1 - r), W.floor, 1); a.last = { tolls: a.tollM || 0, aid, staff: s, dredge: v, price }; a.tollM = 0;
  if (was >= 0.8 && a.depth < 0.8) addLog('Le fleuve s’envase : le dragage n’est plus payé en entier, et les chalands chargent moins.'); if (was >= W.close && a.depth < W.close && Object.keys(state.canals || {}).length) { addLog('Les canaux de mer sont bouchés par le sable : les navires n’entrent plus dans la lagune.'); pushEvent('waysilt', 0, 'Les canaux de mer sont bouchés : le dragage n’est pas payé.', goTo('transport', 'Agence du fleuve')); }
  const extra = mine() - need * W.keepMonths; if (extra > 1) { a.cash -= extra; txn(a, 'div', -extra, '', 0, 'Trésor'); flow('dividends', extra); }
  if (a.level > 0 && !(a.portNext > state.day)) wayLanding(a);
}
// Un port de plus là où beaucoup de marchandises passent près de l'eau, loin des autres ports : l'agence le bâtit
function waySpot() {
  const T = new Map(), F = (state.odFlows || {}).last || {}; for (const k in F) for (const s of k.split('>')) { const [x, y] = s.split(',').map(Number), i = idx(x, y); T.set(i, (T.get(i) || 0) + F[k]); }
  const P = [...state.depots.filter(d => d.riverPort), ...state.projects.filter(p => p.type === 'riverPort' && ['active', 'queued', 'planned'].includes(p.status))], far = c => P.every(d => Math.max(Math.abs(d.x - c.x), Math.abs(d.y - c.y)) > 1);
  return state.cells.filter(c => waterSide(c) && far(c) && (T.get(idx(c.x, c.y)) || 0) > 0 && !siteError(PROJECTS.riverPort, c, AG)).map(c => ({ c, t: [c, ...neighbors4(c)].reduce((t, n) => t + (n === c ? 1 : 0.5) * (T.get(idx(n.x, n.y)) || 0), 0) })).filter(x => x.t >= WATERWAY.landing.t).sort((x, y) => y.t - x.t)[0] || null;
}
function wayLanding(a) {
  const x = waySpot(); a.portNext = state.day + WATERWAY.landing.every; if (!x) return; const v = buildCost(itemCost({ t: 'p', type: 'riverPort', x: x.c.x, y: x.c.y })), short = v * 1.2 + agencyProjects(a).reduce((t, p) => t + waySoon(p), 0) - wayPurse(a); if (short > 0) wayCall(a, short); if (wayPurse(a) < v) return;
  const w = { whole: null }, it = { type: 'riverPort', x: x.c.x, y: x.c.y }; if (!wayStart(a, w, it) && it.p) addLog(`${a.name} : un port fluvial de plus à ${cityName(x.c)}, où ${fmt(Math.round(x.t))} t passent chaque mois.`);
}

// ---------- Les pièces ----------
const wayCentrePop = () => state.cells.reduce((t, c) => t + (c.x >= 7 && c.x <= 14 && c.y >= 9 ? c.pop || 0 : 0), 0);
// Le travail suivant : dans l'ordre, quand le pays peut se le payer et que l'eau sert
function wayNext() {
  const a = riverAgency(); if (!a || wayRuns().length || a.askAt > state.day) return null; const G = gdpYear(), D = riverDemand(), ok = { delta: true, ouest: true, lit: D >= 2 * RIVER.bargeT * 7 / 6, boucle: D >= 2 * RIVER.bargeT * 7 / 6, centre: wayCentrePop() >= WATERWAY.centre };
  return Object.keys(WATERWAY.works).find(k => !a.works[k] && ok[k] && wayCost(k) <= G * WATERWAY.share[WATERWAY.works[k].big ? 'big' : 'small']) || null;
}
const wayGrand = () => grandFirms().sort((x, y) => (y.id === 'irin') - (x.id === 'irin'))[0] || null;
Object.assign(AFFAIRS, {
  wayFound: {
    subject: 'transport', ministry: 'transport', sort: () => 'pros',
    check: () => !riverAgency() && !(state.wayNo > state.day) && worksOpen() && ministryActive('transport') && (state.stf || totalPopulation() >= WATERWAY.pop) ? [{ prio: 58, v: 1, d: {} }] : [],
    title: () => 'Une agence pour le fleuve', open: ['personne ne s’occupe du fleuve : la vase s’y dépose, et rien n’est prévu pour l’aménager.'],
    cause: () => `L’agence travaillerait toute l’année, au ministère des Transports : dragage, ports sur le fleuve et la lagune, et les trois canaux quand vous les voudrez. Son entretien coûte environ ${fmt(Math.round((WATERWAY.staff + wayUpkeep() / 12 * 1.15) / 10) * 10)} par mois, et monte avec chaque ouvrage.`,
    after: () => [['Sans agence', 'le fleuve reste comme il est : ni canal, ni port de lagune bâti d’office']],
    options: () => [{ id: 'full', x: 'w', on: true, label: 'Fonder l’agence', when: 'Tout de suite', month: Math.round(WATERWAY.staff + wayUpkeep() / 12 * 1.15), text: 'L’État paie ce que les péages ne couvrent pas.', run: () => wayFound(1) }, { id: 'no', x: 'w', label: 'Pas maintenant', when: 'On en reparle dans un an', text: 'Le fleuve reste comme il est.', run: () => { state.wayNo = state.day + WATERWAY.ask; return null; } }],
  },
  wayWork: {
    subject: 'transport', ministry: 'transport', with: 'finance', sort: () => 'pros',
    check() { const k = progOnce('wayNext', wayNext); return k ? [{ key: 'way:' + k, prio: WATERWAY.works[k].big ? 68 : 56, v: Math.round(wayCost(k) / 1000), d: { n: WATERWAY.works[k].name.toLowerCase(), c: fmt(wayCost(k)) } }] : []; },
    title: a => WATERWAY.works[a.key.split(':')[1]].name, open: ['l’agence du fleuve est prête pour un nouveau travail : {n}. Elle l’estime à {c}.'],
    cause: a => { const k = a.key.split(':')[1]; return `${WATERWAY.works[k].text} Son entretien ajoutera environ ${fmt(Math.round(wayCost(k) * WATERWAY.rate / 100) * 100)} par an, pour toujours.`; },
    after: () => [['Sans travaux', 'le trafic reste sur les charrettes et les quais d’aujourd’hui']],
    options(a) {
      const k = a.key.split(':')[1], g = wayGrand(), v = wayCost(k), no = { id: 'no', x: 'w', label: 'Pas maintenant', when: 'On en reparle dans un an', text: 'L’agence garde l’entretien.', run: () => { riverAgency().askAt = state.day + WATERWAY.ask; progMemo.k = ''; return null; } };
      return [g && { id: 'whole', x: 'w', on: true, label: `Tout confier à ${g.name}`, when: 'Les travaux commencent', cost: v, build: true, text: `Un seul contrat, ${fmtP(BTP.whole.cut * 100)} % sous son prix ordinaire. Un tronçon trop gros pour elle seule part en appel d’offres.`, run: () => waySign(k, g.id) }, { id: 'open', x: 'w', on: !g, label: 'Passer par des appels d’offres', when: 'Réponses dans un mois', cost: v, build: true, text: 'Chaque tronçon va au mieux placé. Les plus gros se signent au parapheur.', run: () => waySign(k, null) }, no].filter(Boolean);
    },
  },
});

// ---------- La page : Transports › Agence du fleuve ----------
function riverAgencyHtml() {
  const a = riverAgency(), pc = v => `${fmtP(v * 100)} %`; if (!a) return `<h3>Agence du fleuve</h3><p>Pas encore fondée. Elle draguerait le fleuve toute l’année, bâtirait des ports sur la lagune et mènerait les trois canaux.</p><p>${worksOpen() ? button('way-found', `Fonder l’agence, environ ${eN(WATERWAY.staff + wayUpkeep() / 12 * 1.15)} par mois`, 'class="small"') : 'Il faut d’abord des entreprises de travaux dans le pays.'}</p>`;
  const L = a.last || { tolls: 0, aid: 0, staff: 0, dredge: 0, price: 0 }, D = a.dredge, C = seaCuts(), calm = allPorts().filter(P => portCalm(P) > 1);
  const H = finTile([['Fond du fleuve', pc(a.depth), a.depth < 0.8 ? 'neg' : ''], ['Un chaland porte', `${fmt(Math.round(bargeLoad()))} t`], ['Entretien par an', eN(wayUpkeep() + WATERWAY.staff * 12)], ['Péages du mois', eN(L.tolls)], ['Payé par l’État', eN(L.aid)], ['En caisse', eN(a.cash)]]);
  const st = k => { const w = a.works[k]; if (!w) return ''; if (w.st === 'done') return `fini en ${dateOf(w.end).getUTCFullYear()}`; const n = w.items.length, d = w.items.filter(i => i.done).length, P = w.items.reduce((t, i) => t + (i.done ? 1 : i.p ? (projectById(i.p) || { progress: 0 }).progress || 0 : 0), 0) / n; return `${fmtP(P * 100)} %, ${fmt(d)} ouvrage${d > 1 ? 's' : ''} sur ${fmt(n)}`; }, g = wayGrand(), busy = wayRuns().length > 0;
  const works = `<h3>Les travaux</h3><table class="grid even free lt"><tr><th>Travail</th><th>Cases</th><th>Prix</th><th>Où il en est</th></tr>${Object.entries(WATERWAY.works).map(([k, W]) => `<tr${ui.wayWork === k ? ' class="sel"' : ''}><td><a href="#" class="lk" data-action="way-see" data-k="${k}">${W.name}</a></td><td>${W.at.join(', ')}</td><td>${eN(a.works[k] ? a.works[k].value > 0 && a.works[k].st === 'done' ? a.works[k].value : a.works[k].cost : wayCost(k))}</td><td>${st(k) || '<small>à lancer</small>'}</td></tr>`).join('')}</table>`;
  const k = WATERWAY.works[ui.wayWork] ? ui.wayWork : (wayRuns()[0] || [])[0] || Object.keys(WATERWAY.works).find(z => !a.works[z]) || 'centre', W = WATERWAY.works[k], w = a.works[k], pr = it => it.p && projectById(it.p);
  const one = `<h3>${W.name}</h3><p>${W.text}</p>${w ? `<table class="grid even free lt"><tr><th>Ouvrage</th><th>Case</th><th>Bâtit</th><th>Avancement</th></tr>${w.items.map(it => { const p = pr(it), b = p && btpBySite(p); return `<tr><td>${p ? `<a href="#" class="lk" data-action="open-project" data-id="${p.id}">${PROJECTS[it.type].name}</a>` : PROJECTS[it.type].name}</td><td>${cityName(it)}</td><td>${b ? esc(b.name) : p && (p.tender || p.await) ? 'appel d’offres' : it.done ? '—' : p ? 'l’agence' : '—'}</td><td>${it.fail ? `<span class="warn">${esc(it.fail)}</span>` : it.done ? 'fini' : p ? `${fmtP((p.progress || 0) * 100)} %${(p.blockers || []).length ? ` <small class="warn">${esc(p.blockers[0].split(' : ')[0].split(' (')[0])}</small>` : ''}` : it.late && !w.open ? 'après les canaux' : 'à venir'}</td></tr>`; }).join('')}</table>` : `<p>${g ? button('way-sign', `Tout confier à ${esc(g.name)}`, `data-k="${k}" data-f="${g.id}" class="small"`) + ' ' : ''}${button('way-sign', 'Passer par des appels d’offres', `data-k="${k}" class="small"`)}</p>${busy ? '<p class="sub">Un travail est déjà en cours : celui-ci irait en même temps, et l’État paierait les deux.</p>' : ''}`}${a.wait && w && w.st === 'run' ? `<p class="warn">L’agence attend : ${lowerFirst(esc(a.wait)).replace(/\.$/, '')}.</p>` : ''}`;
  const keep = `<h3>L’entretien</h3><table>${row('Dragueur', D ? `${esc(D.name)}, jusqu’au ${shortDate(D.until)}` : 'marché le mois prochain')}${D ? row('Dragage, le mois dernier', `${eN(L.dredge)} <small>sur ${eN(L.price)} demandés</small>`) : ''}${row('Bureau de l’agence', `${eN(L.staff)} par mois`)}${row('L’État paie ce qui manque', [[0, 'Rien'], [0.5, 'La moitié'], [1, 'Tout']].map(([v, t]) => button('way-level', t, `data-v="${v}" class="small ${a.level === v ? 'active' : ''}"`)).join(' '))}</table><p class="sub">Sans dragage, la vase revient : les chalands chargent moins, puis les navires n’entrent plus dans les canaux.</p>`;
  const sea = `<h3>La lagune</h3><table>${row('Navires dans la lagune', C.length ? `ouverte par ${C.map(cellName).join(' et ')}` : Object.keys(state.canals).length && a.depth < WATERWAY.close ? '<span class="warn">canaux bouchés par le sable</span>' : 'pas encore de canal de mer')}${row('Ports à l’abri', calm.length ? `${calm.map(P => esc(depotById(P.depotId).name)).join(', ')} <small>(débit +${pc(WATERWAY.calm.gain)})</small>` : 'aucun')}${row('Péages', `${fmt(WATERWAY.toll.hill)} la tonne dans la colline, ${fmt(WATERWAY.toll.ship)} pour un navire à l’abri`)}</table>`;
  return agTabs('Fleuve et travaux') + (ui.agTab === 'cash' ? cashBookHtml(a) : H + finSplit(works + keep, one + sea, 'half'));
}
