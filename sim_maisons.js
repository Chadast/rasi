'use strict';
// Rasi – maisons de commerce étrangères (22 décembre 2026). Une maison par pays, trois au plus, au port : elle a son entrepôt dès l'ouverture, importe avec son
// argent ce que son pays vend, au prix de son pays plus la route, et achète à la bourse ce que son pays veut, dans la limite du quai que l'État n'a pas pris.
// Elle renvoie ses bénéfices chez elle. Valeurs : HOUSES (data_institutions_publiques.js). La loi sur la diplomatie dit si elles peuvent s'installer, et à quelles conditions.
// Une maison est un site des centrales (kind 'house', compte 'house:<pays>') : ce qu'elle possède est dans z.paid à son entrepôt, sa caisse est dans state.centrales.accts.

// list : { c, since, openDay, status, depotId, up, noIn, noOut, months, cur } ; refused : pays → jour ; wait : pays qui attendent la loi ; quayT : tonnage de quai laissé par l'État la semaine passée
const houseState = () => state.houses || (state.houses = { list: [], refused: {}, wait: [], lastAsk: null, quayT: {}, known: 0 });
const houseList = () => state.houses ? state.houses.list : [];
const houseOf = c => houseList().find(h => h.c === c) || null;
const openHouses = () => houseList().filter(h => h.status === 'open');
const houseKey = c => 'house:' + c;
const houseCountry = owner => typeof owner === 'string' && owner.startsWith('house:') ? owner.slice(6) : null;
const houseAcct = c => centralState().accts[houseKey(c)];
const houseSite = c => centralSites().find(z => z.kind === 'house' && z.house === c) || null;
const housesAllowed = () => chosenOption('foreign', 'presence') === 'maisons';
const housePrivilege = () => chosenOption('foreign', 'privileges') || 'aucun';
const houseName = c => `maison de commerce ${affDe(houseM(c).name)}`;
const relationOf = c => partOf(c) ? clamp((state.relations[baseOf(c)] ?? DIPLOMACY.relationStart) + (abroadState().part[c] || 0), 0, 100) : state.relations[c] ?? DIPLOMACY.relationStart; // une principauté miji : la confiance de Miji, plus ou moins la sienne (sim_postes.js)

// ---------- Les prix : ceux de son pays, plus la route ----------
// La route : par mer ; un pays sans côte passe par le port de son voisin
function houseWay(c) {
  const v = HOUSES.via[c], R = ROUTES[baseOf(c)], V = v && ROUTES[v];
  return { weeks: R.weeks + (V ? V.weeks : 0) + IMPORT.loadingWeeks, freight: R.freightPerTon + (V ? V.freightPerTon : 0), via: v || null, open: c !== 'aarin' || aarinOpen() };
}
const houseGood = g => GOODS[g] && !GOODS[g].noTrade && !GOODS[g].well && !GOODS[g].fleet && !GOODS[g].migrants && !GOODS[g].perishable && g !== 'cattle'; // les bêtes voyagent avec leurs vivres : elles restent aux contrats
const houseSells = c => Object.keys(houseM(c).sells || {}).filter(g => houseGood(g) && !GOODS[g].exportOnly && !GOODS[g].localOnly);
const houseBuys = c => Object.keys(houseM(c).buys || {}).filter(houseGood);
const houseDuty = (c, g) => customsFor(baseOf(c), g) * (housePrivilege() === 'douane' ? 1 - HOUSES.dutyCut : 1);
const houseValue = (c, g) => { const l = (houseM(c).sells || {})[g]; return l ? GOODS[g].importPrice * (l[2] + l[3]) / 2 : 0; };
// Ce que lui coûte une unité rendue au port : le prix de son pays, le fret, la douane
const houseLanded = (c, g) => (houseValue(c, g) + houseWay(c).freight * GOODS[g].tons) * (1 + houseDuty(c, g));
// Le prix de la Société de distribution, plafond des maisons ; quand sa caisse et ses entrepôts sont vides, il ne retient plus personne
const sndCeiling = g => importParity(g) * (1 + DISTRIBUTION.margin);
const sndDry = g => !state.snd || (state.snd.cash < GOODS[g].importPrice && (state.snd.stock[g] || 0) < 1);
const houseCeiling = g => sndCeiling(g) * (sndDry(g) ? HOUSES.dryCeiling : 0.995);
function housePrice(c, g) {
  const h = houseOf(c), z = houseSite(c), have = z ? Math.max(0, z.paid[g] || 0) : 0, cost = have > 0.01 && z.paidCost[g] > 0 ? z.paidCost[g] / have : houseLanded(c, g), up = (h && h.up[g]) || 1;
  if (up < 1) return Math.min(cost * (1 + HOUSES.margin) * up, houseCeiling(g)); // un stock que personne ne prend se solde, même à perte
  return clamp(cost * (1 + HOUSES.margin) * up, cost * (1 + HOUSES.minMargin), Math.max(cost * (1 + HOUSES.minMargin), houseCeiling(g)));
}
// Ce que son pays paie une unité, départ Rasi
function houseOutPrice(c, g) {
  const l = (houseM(c).buys || {})[g]; if (!l) return 0;
  return exportPrice(g, baseOf(c)) * (l[2] + l[3]) / 2 - (houseWay(c).freight - ROUTES[baseOf(c)].freightPerTon) * GOODS[g].tons;
}
// Le prix qu'elle affiche à la bourse : celui de son pays moins le droit de sortie, le quai et sa marge
const houseBid = (c, g) => { const h = houseOf(c), P = h && housePort(h); return (houseOutPrice(c, g) * (1 - exportDutyRate(g)) - (P ? quayFeePerT(P) : 0) * GOODS[g].tons) * (1 - HOUSES.margin); };

// ---------- La place qu'elle prend ----------
const houseBuyer = c => c.buyer === 'cen:exp' || c.buyer === 'cen:house';
// La part des maisons (ou d'une seule) dans ce qui se livre d'un bien au pays, contrats de la bourse en vigueur
function houseShare(g, c = null) {
  let all = 0, mine = 0;
  for (const x of activeContracts()) { if (x.good !== g || x.status === 'done' || houseBuyer(x)) continue; all += x.flowMonthly; const k = houseCountry(x.seller); if (k && (!c || k === c)) mine += x.flowMonthly; }
  return all > 0.01 ? mine / all : 0;
}
// Ce qu'elle peut espérer vendre par mois : ce qui manque, ce qu'elle livre déjà, et ce que d'autres livrent plus cher qu'elle
function houseOpening(c, g, price) {
  let q = 0;
  for (const x of activeContracts()) if (x.good === g && x.status !== 'done' && !houseBuyer(x) && (houseCountry(x.seller) === c || x.unitPrice - (x.transportCost || 0) > price + 1e-6)) q += x.flowMonthly;
  for (const B of allBourses()) for (const u of B.unmet) if (u.good === g) q += u.flowMonthly;
  return q;
}
// Ce que le pays a de trop : tous les stocks, moins ce que les maisons ont déjà, un mois de vivres et un mois des contrats de l'État
function houseSurplus(g) {
  const held = centralSites().reduce((t, z) => t + (z.kind === 'house' || z.kind === 'exp' ? Math.max(0, z.paid[g] || 0) : 0), 0);
  const due = (state.contracts || []).reduce((t, c) => t + (c.good === g && c.endDay > state.day ? c.monthly : 0), 0);
  return state.depots.filter(d => !d.mobile).reduce((t, d) => t + Math.max(0, d.stock[g] || 0), 0) - held - due - householdKeep(g) * HOUSES.foodMonths;
}
const housePort = h => { const d = depotById(h.depotId); return d ? portOf((byDistanceFrom(d, allPorts().map(P => depotById(P.depotId)))[0] || {}).id) : state.port; };

// ---------- S'installer, partir ----------
const houseBlocked = c => houseOf(c) || partOf(c) && houseOf(baseOf(c)) ? 'Cette maison est déjà là.' : gameDate().getUTCFullYear() < HOUSES.from ? `Aucune maison étrangère ne s’installe avant ${HOUSES.from}.` : !housesAllowed() ? 'La loi sur la diplomatie ne le permet pas.'
  : houseList().length >= HOUSES.max ? `Il y a déjà ${fmtP(HOUSES.max)} maisons, c’est le maximum.` : relationOf(c) < HOUSES.relMin ? `Notre relation avec ce pays est trop froide (${fmtP(relationOf(c))} sur 100, il en faut ${HOUSES.relMin}).` : !houseWay(c).open ? 'La guerre ferme la route.' : '';
function houseWelcome(c) {
  const err = houseBlocked(c); if (err) return err;
  const S = houseState(); S.wait = S.wait.filter(x => x !== c);
  S.list.push({ c, since: state.day, openDay: state.day + HOUSES.openDays, status: 'coming', depotId: null, up: {}, noIn: {}, noOut: {}, months: [], cur: {} });
  addLog(`La ${houseName(c)} s’installe : ses navires apportent un entrepôt en pièces et ses commis, ouverture le ${shortDate(state.day + HOUSES.openDays)}.`);
  return null;
}
// Le jour dit : son entrepôt est monté près du port, son capital arrive
function houseOpen(h) {
  const port = portDepot(), taken = new Set(); let x = null;
  for (let i = 0; i < 20 && !x; i++) { const k = planCell('warehouse', taken, cellOf(port)); if (!k) break; taken.add('warehouse:' + k.x + ':' + k.y); if (!state.depots.some(d => d.warehouse && !d.demolished && d.x === k.x && d.y === k.y)) x = k; }
  if (!x) x = cellOf(port);
  const n = state.depots.filter(w => w.warehouse && w.x === x.x && w.y === x.y).length, d = { id: state.nextId++, name: `Entrepôt de la maison ${affDe(houseM(h.c).name)}${n ? ' ' + (n + 1) : ''}`, x: x.x, y: x.y, stock: {}, warehouse: true, reserve: {}, capacity: WAREHOUSE.capacityT, carts: 0, owner: houseKey(h.c) };
  state.depots.push(d); h.depotId = d.id; h.status = 'open'; h.openDay = state.day;
  const z = centralSite(-90000000 - HOUSES.countries.indexOf(h.c), 'house', houseKey(h.c), cap1(houseName(h.c)), d); z.house = h.c;
  houseMoney(h, HOUSES.capital);
  addLog(`La ${houseName(h.c)} ouvre près du port, avec son entrepôt et ${fmt(HOUSES.capital)} de capital.`);
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
// L'argent du pays d'origine : il entre avec le capital, il ressort avec les bénéfices
function houseMoney(h, v) {
  const a = houseAcct(h.c); if (!a || !v) return;
  a.cash += v;
  if (v > 0) { flow('goldIn', v); extIn('investment', v); h.sent = (h.sent || 0) + v; }
  else { flow('goldOutPrivate', -v); extOut('houseProfit', -v); h.home = (h.home || 0) - v; h.cur.home = (h.cur.home || 0) - v; }
}
// Elle part : ses contrats tombent, ses navires repartent ; ce qui roule encore se livre, puis le reste de son stock va à la Société, à moitié prix, avec l'entrepôt
function houseLeave(c, why) {
  const h = houseOf(c); if (!h || h.status === 'leaving') return;
  if (h.status === 'coming') { state.houses.list = houseList().filter(x => x !== h); addLog(`La ${houseName(c)} ne viendra pas : ${why}.`); return; }
  h.status = 'leaving'; h.leaveDay = state.day; const z = houseSite(c); z.specs = []; z.bids = {};
  for (const B of allBourses()) for (const k of [...B.contracts]) if (k.siteFrom === z.id || k.siteTo === z.id) closeContract(B, k, 'done');
  state.ships = state.ships.filter(s => s.owner !== houseKey(c));
  addLog(`La ${houseName(c)} ferme : ${why}.`);
  pushEvent('house:' + c, 1, `La ${houseName(c)} ferme : ${why}. Ce qu’elle livrait et ce qu’elle achetait s’arrête.`, goTo('foreign', 'Ceux qui s’installent chez nous', 'Maisons de commerce'));
}
function houseClear(h) {
  const z = houseSite(h.c), a = houseAcct(h.c), d = depotById(h.depotId), mine = o => { const k = o.contract && findContract(o.contract); return (o.payer && o.payer === houseKey(h.c)) || (k && (k.c.siteFrom === z.id || k.c.siteTo === z.id)); };
  // Ce qui attend encore une charrette après trois mois ne partira plus : rien n'était payé, la marchandise lui revient
  if (state.day - (h.leaveDay || 0) > 91) state.transports = state.transports.filter(o => { const k = o.contract && findContract(o.contract); if (!k || k.c.siteFrom !== z.id) return true; z.paid[o.good] = (z.paid[o.good] || 0) + o.qty; return false; });
  if (state.transports.some(mine) || state.inTransit.some(t => mine(t) || t.to === h.depotId)) return;
  for (const g in z.paid) {
    const q = Math.min(Math.max(0, z.paid[g] || 0), Math.max(0, d.stock[g] || 0)), unit = marketPrice(g) * HOUSES.leaveShare; if (!(q > 1e-6)) continue;
    state.snd.cash -= q * unit; a.cash += q * unit; sndReceive(g, q, unit); txn(state.snd, 'buy', -q * unit, g, q, 'maison de commerce');
  }
  if (a.cash > 0) houseMoney(h, -a.cash); else if (a.cash < 0) houseMoney(h, -a.cash);
  d.owner = 'snd'; const C = centralState(); C.sites = C.sites.filter(x => x !== z); delete C.accts[houseKey(h.c)];
  state.houses.list = houseList().filter(x => x !== h);
}

// ---------- Chaque semaine : à la bourse (appelées par bourseWeek et centralsPrepare) ----------
// Ce qu'elle vend : son stock importé, à son prix
function houseOffers(bourses, used, offers) {
  for (const h of openHouses()) {
    const z = houseSite(h.c), d = depotById(h.depotId); if (!z || !d) continue;
    const bx = bourseOfCell(cellOf(z)); if (!bourses.has(bx.key)) bourses.set(bx.key, bx);
    for (const g of houseSells(h.c)) {
      const free = Math.min(Math.max(0, z.paid[g] || 0), Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g))); if (!(free > 0.01)) continue;
      const price = housePrice(h.c, g), a = newAnnonce('offer', { actor: houseKey(h.c), site: z.id, good: g, flowMonthly: free, price, stockAvail: free, week: state.week });
      a.res = Math.max(0, free - (used.get(z.id + '|' + g + '|o') || 0)); a.b = bx; a.f = z; a.depot = d; (z.ask = z.ask || {})[g] = price;
      weekOfBourse(bx.B, g).offerQ += free; offers.push(a);
    }
  }
}
// Ce qu'elle veut acheter : ce que son pays demande, dans la limite du surplus du pays, de sa caisse et du quai que l'État laisse libre
function houseSpecs() {
  const hungry = state.hh && state.hh.coverage < HOUSES.foodCover;
  for (const h of houseList()) {
    const z = houseSite(h.c); if (!z) continue;
    z.specs = []; z.bids = {}; if (h.status !== 'open' || !houseWay(h.c).open) continue;
    const P = housePort(h), rivals = openHouses().filter(x => housePort(x) === P).length;
    let tons = (houseState().quayT[P.depotId] ?? quayCapacity(P)) * WEEKS_PER_MONTH / Math.max(1, rivals), cash = Math.max(0, houseAcct(h.c).cash - HOUSES.reserve);
    const L = houseBuys(h.c).filter(g => !h.noOut[g] && !(hungry && householdKeep(g) > 0)).map(g => ({ g, bid: houseBid(h.c, g) })).filter(x => x.bid > 0).sort((a, b) => b.bid / GOODS[b.g].tons - a.bid / GOODS[a.g].tons);
    for (const { g, bid } of L) {
      const late = (state.contracts || []).some(c => c.good === g && c.endDay > state.day && c.reason && c.lastQty < c.monthly / WEEKS_PER_MONTH * 0.9); if (late) continue; // un contrat de l'État en manque passe d'abord
      const flow = Math.floor(Math.min(houseM(h.c).buys[g][1], houseSurplus(g), tons / GOODS[g].tons, cash / bid)); if (flow < 1) continue;
      tons -= flow * GOODS[g].tons; cash -= flow * bid;
      z.specs.push({ g, flowMonthly: flow, T: flow / WEEKS_PER_MONTH * HOUSES.outWeeks, kind: 'inputs' }); z.bids[g] = bid;
    }
  }
}
// Après la bourse : les maisons ouvrent, remontent leurs prix quand elles tiennent plus de la moitié d'un marché, et commandent chez elles
function housesWeek() {
  if (!state.houses) return;
  for (const h of [...houseList()]) {
    if (h.status === 'coming' && state.day >= h.openDay) houseOpen(h);
    else if (h.status === 'leaving') houseClear(h);
    if (h.status !== 'open') continue;
    const z = houseSite(h.c), wages = (HOUSES.staff.N * WAGES.N + HOUSES.staff.Q * WAGES.Q) / WEEKS_PER_MONTH, rent = housePrivilege() === 'terrain' ? 0 : HOUSES.rent / WEEKS_PER_MONTH;
    entCost(houseAcct(h.c), 'wages', wages); toHH('wages', wages);
    if (rent) { houseAcct(h.c).cash -= rent; flow('stateSales', rent); h.cur.state = (h.cur.state || 0) + rent; }
    for (const g of houseSells(h.c)) {
      const up = h.up[g] || 1, part = houseShare(g, h.c), over = part > HOUSES.dominant, slow = h.slow = h.slow || {};
      slow[g] = part < 0.01 && (z.paid[g] || 0) >= 1 ? (slow[g] || 0) + 1 : 0;
      h.up[g] = slow[g] > HOUSES.slowWeeks ? Math.max(HOUSES.clear, up * (1 - HOUSES.step)) : up < 1 ? Math.min(1, up * (1 + HOUSES.step)) : over && housePrice(h.c, g) < houseCeiling(g) - 1e-6 ? up * (1 + HOUSES.step) : over ? up : Math.max(1, up * (1 - HOUSES.step));
      houseOrder(h, z, g);
    }
  }
}
function houseOrder(h, z, g) {
  const way = houseWay(h.c), a = houseAcct(h.c), d = depotById(h.depotId), line = (houseM(h.c).sells || {})[g];
  if (h.noIn[g] || !way.open || !line || regimeOf(g) === 'closed') return;
  const landed = houseLanded(h.c, g), price = clamp(landed * (1 + HOUSES.margin), landed * (1 + HOUSES.minMargin), Math.max(landed * (1 + HOUSES.minMargin), houseCeiling(g)));
  if (landed * (1 + HOUSES.minMargin) > houseCeiling(g)) return; // plus cher que la Société : elle ne trouverait personne
  const key = houseKey(h.c), sea = sumQty(state.ships, s => s.owner === key && s.good === g && s.status !== 'done');
  if (state.ships.some(s => s.owner === key && s.good === g && s.status !== 'done' && state.day - s.orderDay < 28)) return; // une commande par mois et par bien
  const want = houseOpening(h.c, g, price) * HOUSES.share * (1 + (way.weeks + 1) / WEEKS_PER_MONTH) - Math.max(0, z.paid[g] || 0) - sea;
  const room = Math.max(0, freeSpace(d) - state.ships.reduce((t, s) => t + (s.owner === key && s.status !== 'done' ? s.qty * GOODS[s.good].tons : 0), 0)) / GOODS[g].tons;
  const q = Math.floor(Math.min(want, line[1], room, Math.max(0, a.cash - HOUSES.reserve) * HOUSES.perOrder / landed)); if (q < 1 || q * landed < HOUSES.minOrder) return;
  const P = state.port, value = q * houseValue(h.c, g), freight = q * way.freight * GOODS[g].tons, duty = (value + freight) * houseDuty(h.c, g), kept = duty * customsKept(P.depotId), cost = value + freight + kept;
  entCost(a, 'inputs', cost); flow('customs', kept); if (duty > kept) flow('customsLost', duty - kept); flow('goldOutPrivate', value + freight); extOut('imports', value + freight); worldTrade(h.c, g, -q); gflow(g, 'importPrivate', q);
  h.cur.in = (h.cur.in || 0) + cost; h.cur.state = (h.cur.state || 0) + kept;
  for (let left = q; left > 0.5;) { const n = Math.min(left, Math.floor(IMPORT.shipCapacityT / GOODS[g].tons)); left -= n; state.ships.push({ id: state.nextId++, name: IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length], good: g, qty: n, orderDay: state.day, arriveDay: state.day + way.weeks * 7, status: 'sea', orderUntil: state.day, route: baseOf(h.c), owner: key, land: false, forDepot: null, portId: P.depotId, unitCost: cost / q }); }
}
// Sa cargaison débarque : elle paie le quai, puis ses charrettes la portent à son entrepôt (unloadAt)
function houseReceive(s, n, P) {
  const h = houseOf(houseCountry(s.owner)), port = depotById(P.depotId); if (!h) return;
  const z = houseSite(h.c); port.stock[s.good] = (port.stock[s.good] || 0) + n;
  z.paid[s.good] = (z.paid[s.good] || 0) + n; z.paidCost[s.good] = (z.paidCost[s.good] || 0) + n * (s.unitCost || 0);
  state.transports.push({ id: state.nextId++, good: s.good, qty: n, total: n, from: port.id, to: h.depotId, project: null, facility: null, payer: houseKey(h.c), blocked: null });
}
function houseFee(owner, fee, kind = 'transport') { const h = houseOf(houseCountry(owner)); if (!h || !houseAcct(h.c)) return; entCost(houseAcct(h.c), kind, fee); }
// Ce qu'elle a acheté part, après les contrats et les accords de l'État, dans la limite de ce que le quai peut encore charger (exportSurplus)
function housesLoad(quayLeft) {
  if (!state.houses) return;
  state.houses.quayT = { ...quayLeft };
  for (const h of openHouses()) {
    const z = houseSite(h.c), d = depotById(h.depotId), P = housePort(h), a = houseAcct(h.c), way = houseWay(h.c); if (!z || !d || !P || !way.open) continue;
    h.quayShort = false;
    for (const g of houseBuys(h.c)) {
      const have = Math.min(Math.max(0, z.paid[g] || 0), Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g))), q = lotDown(g, Math.min(have, (quayLeft[P.depotId] || 0) / GOODS[g].tons)); if (have >= 1 && q < have - 1) h.quayShort = true;
      if (q < 1) continue;
      const price = houseOutPrice(h.c, g); if (!(price > 0)) continue;
      const revenue = q * price, duty = revenue * exportDutyRate(g), tons = q * GOODS[g].tons, fee = tons * quayFeePerT(P);
      z.paidCost[g] = Math.max(0, (z.paidCost[g] || 0) * (1 - q / z.paid[g])); z.paid[g] -= q; d.stock[g] -= q;
      quayLeft[P.depotId] -= tons; state.quayLoaded[P.depotId] = (state.quayLoaded[P.depotId] || 0) + tons;
      entSale(a, revenue - duty); entCost(a, 'transport', fee); portDue(P, fee, houseKey(h.c)); flow('exportDuty', duty); flow('goldIn', revenue); extIn('exports', revenue); recordSale(g, q, revenue, 'export', baseOf(h.c));
      { const gap = q * (price - marketPrice(g)); flow('exportGap', gap); flow('exportGap:' + g, gap); }
      state.trade.exports[g] = (state.trade.exports[g] || 0) + q; gflow(g, 'export', q);
      h.cur.out = (h.cur.out || 0) + revenue; h.cur.state = (h.cur.state || 0) + duty; h.cur.goods = h.cur.goods || {}; h.cur.goods[g] = (h.cur.goods[g] || 0) + q;
    }
  }
}

// ---------- Chaque mois : les bénéfices repartent, les relations comptent ----------
function housesMonth() {
  const S = state.houses; if (!S) return;
  for (const h of [...houseList()]) {
    if (h.status !== 'open') { if (h.status === 'coming' && (relationOf(h.c) < HOUSES.relClose || !housesAllowed())) houseLeave(h.c, relationOf(h.c) < HOUSES.relClose ? 'notre relation avec ce pays s’est trop dégradée' : 'la loi ne le permet plus'); continue; }
    const a = houseAcct(h.c), extra = a.cash - HOUSES.keep;
    if (extra > 1) houseMoney(h, -extra);
    h.months = [{ in: 0, out: 0, state: 0, home: 0, ...h.cur }, ...h.months].slice(0, 12); h.cur = {};
    if (relationOf(h.c) < HOUSES.relClose) houseLeave(h.c, `notre relation avec ${houseM(h.c).name} est tombée à ${fmtP(relationOf(h.c))} sur 100`);
    else if (!housesAllowed()) houseLeave(h.c, 'la loi sur la diplomatie n’admet plus que des missions de passage');
    else if ((h.sent || 0) - (h.home || 0) > HOUSES.capital * HOUSES.lossMax) houseLeave(h.c, 'elle a perdu trop d’argent chez nous'); // son pays ne la renfloue pas sans fin
  }
  if (housesAllowed()) for (const c of [...S.wait]) if (!houseBlocked(c)) houseWelcome(c); // la loi est passée : celles qui attendaient s'installent
  if (S.wait.length && !housesAllowed() && state.day - (S.lastAsk || 0) > HOUSES.waitDays) { for (const c of S.wait) addLog(`La ${houseName(c)} n’attend plus la loi : ses envoyés sont repartis.`); S.wait = []; }
  if (gameDate().getUTCMonth() % 3 === 0 && houseCraft().length) { seatRel('atelier', -1); seatRel('commerce', 1); }
}
// Les biens que nos ateliers font, et que les maisons ont pris pour moitié
const houseCraft = () => openHouses().length ? [...new Set(openHouses().flatMap(h => houseSells(h.c)))].filter(g => g !== 'food' && state.facilities.some(f => !f.ruin && siteGoods(f).includes(g)) && houseShare(g) >= HOUSES.craftShare) : [];
// Le ministère du Commerce ferme un bien à une maison, à l'entrée ou à la sortie ; son pays le prend mal
function houseBar(c, side, g) {
  const h = houseOf(c), T = h && (side === 'in' ? h.noIn : h.noOut); if (!T) return 'Cette maison n’est plus là.';
  if (T[g]) delete T[g]; else { T[g] = true; changeRelation(c, -HOUSES.barRelation); }
  addLog(`${GOODS[g].name} : la ${houseName(c)} ${T[g] ? 'ne peut plus en' : 'peut de nouveau en'} ${side === 'in' ? 'faire venir' : 'acheter pour l’étranger'}.`);
  return null;
}

// ---------- Le canal discret ----------
// Une question à la fois, portée par la maison à son pays : la réponse revient en un mois comme celle d'un envoyé (progressMissions)
const envoyMissions = () => state.missions.filter(m => !m.canal && !m.post);
const canalOpen = () => state.missions.find(m => m.canal) || null;
const canalHouses = () => openHouses().filter(h => h.c !== HOUSES.tutor);
function canalAsk(c, mandate) {
  const h = houseOf(c); if (!h || h.status !== 'open' || c === HOUSES.tutor) return 'Cette maison ne peut pas porter la question.';
  if (canalOpen()) return 'Une question est déjà partie : une seule à la fois.';
  if (HOUSES.canal.cost > spendable()) return NO_MONEY;
  const weeks = Math.round(HOUSES.canal.days / 7);
  state.missions.push({ id: state.nextId++, country: baseOf(c), house: c, startDay: state.day, endDay: state.day + weeks * 7, cost: HOUSES.canal.cost, weekly: HOUSES.canal.cost / weeks, spent: 0, mandate, canal: true });
  addLog(`Canal discret : la ${houseName(c)} porte notre question (${mandateText(mandate)}). Réponse vers le ${shortDate(state.day + weeks * 7)}.`);
  return null;
}
function canalBack(m) {
  if (makeRng(state.seed * 7331 + m.id * 13)() >= HOUSES.canal.leak) return;
  changeRelation(HOUSES.tutor, -HOUSES.canal.leakRelation); houseState().known++; tutorState().canal = { country: m.country, day: state.day };
  const t = `La question portée par la ${houseName(m.house || m.country)} s’est sue. ${houseM(HOUSES.tutor).name}, qui préside la Commission, n’a pas aimé l’apprendre ainsi : relation −${HOUSES.canal.leakRelation}.`;
  addLog(t); pushEvent('canal', 1, t, goTo('foreign', 'Ceux qui s’installent chez nous', 'Maisons de commerce'));
}

// ---------- Les pièces du parapheur ----------
// La maison qui demande à venir : la relation d'abord ; un refus vaut deux ans
function houseAsking() {
  const S = houseState(); if (gameDate().getUTCFullYear() < HOUSES.from || !founded('foreign') || houseList().length + S.wait.length >= HOUSES.max || (S.lastAsk !== null && state.day - S.lastAsk < HOUSES.askDays)) return null;
  return HOUSES.countries.filter(c => !houseOf(c) && !(partOf(c) && houseOf(baseOf(c))) && placeInterest(c).v >= HOUSES.interest && !S.wait.includes(c) && relationOf(c) >= HOUSES.relMin && houseWay(c).open && !(S.refused[c] !== undefined && state.day - S.refused[c] < HOUSES.refuseDays)).sort((a, b) => relationOf(b) - relationOf(a) || HOUSES.countries.indexOf(a) - HOUSES.countries.indexOf(b))[0] || null;
}
// Ce que demande le moins cher de nos producteurs, rendu à son entrepôt (null : personne n'en vend)
function houseLocalAsk(h, g) {
  const d = depotById(h.depotId) || portDepot(), L = state.facilities.filter(f => !f.ruin && siteGoods(f).includes(g)).map(f => askPrice(f, g) + landCost(g, depotById(f.depotId), d));
  return L.length ? Math.min(...L) : null;
}
const houseGoodsText = L => affList(L.slice(0, 4).map(affWhat));
const houseBrings = c => houseSells(c).filter(g => houseLanded(c, g) * (1 + HOUSES.minMargin) <= houseCeiling(g));
const houseTakes = c => houseBuys(c).filter(g => houseBid(c, g) > 0).sort((a, b) => houseM(c).buys[b][1] * GOODS[b].importPrice - houseM(c).buys[a][1] * GOODS[a].importPrice);
Object.assign(AFFAIRS, {
  houseAsk: {
    subject: 'trade', ministry: 'foreign', with: 'commerce', sort: () => 'diplo',
    check() { const c = houseAsking(); return c ? [{ key: 'houseAsk:' + c, prio: 58, v: Math.round(relationOf(c)), d: { c: houseM(c).name, dc: affDe(houseM(c).name) } }] : []; },
    title: a => `Une maison ${a.d.dc} veut s’installer au port`,
    open: ['un négociant {dc} attend dans mon antichambre. Il veut ouvrir une maison au port, à ses frais.', 'des marchands {dc} demandent à s’établir chez nous. Ils bâtissent tout et ne nous réclament qu’un terrain.', '{c} nous propose une maison de commerce. Celui qui la dirigera parle bien, et compte mieux encore.'],
    cause(a) { const c = a.key.split(':')[1], I = houseBrings(c), O = houseTakes(c); return `${I.length ? `Ce qu’elle vendrait ici, moins cher que la Société de distribution : ${houseGoodsText(I)}. ` : 'Elle n’a presque rien à nous vendre. '}${O.length ? `Ce qu’elle achèterait pour son pays : ${houseGoodsText(O)}.` : 'Elle n’achèterait rien.'}`; },
    after: () => [['Sans réponse', 'elle attend un mois ou deux, puis repart avec ses navires']],
    options(a) {
      const c = a.key.split(':')[1], law = housesAllowed(), way = lawWay('diplomatie'), asked = () => { houseState().lastAsk = state.day; }, C = councilState();
      const yes = law ? { id: 'yes', x: 'a', label: 'Lui ouvrir le port', when: 'Dans deux mois', on: true, text: `Elle bâtit et paie tout${housePrivilege() === 'terrain' ? '' : `, et verse ${fmt(HOUSES.rent)} de loyer par mois`}. Ses bénéfices repartiront chez elle.`, run: () => { const e = houseWelcome(c); if (!e) asked(); return e; } }
        : { id: 'law', x: 'a', label: way === 'session' ? 'Porter la loi devant le conseil' : 'Changer la loi par ordonnance', when: way === 'session' ? `Session d’${C.next.label}` : 'Tout de suite', on: true, text: `La loi n’admet que des missions de passage. ${way === 'session' ? 'Si le conseil l’ouvre, la maison s’installe.' : 'Une ordonnance l’ouvre aux maisons étrangères. Les ateliers le prendront mal.'}`,
          run: () => { const ch = { 'foreign.presence': 'maisons' }, e = way === 'session' ? councilPropose('diplomatie', ch) : councilOrder('diplomatie', ch); if (e) return e; asked(); if (housesAllowed()) return houseWelcome(c); houseState().wait.push(c); return null; } };
      return [yes, { id: 'no', x: 'a', label: 'Refuser', when: 'Tout de suite', on: false, text: `${a.d.c} s’en souviendra : relation −${HOUSES.refuseRelation}. Elle ne redemandera pas avant deux ans.`, run: () => { houseState().refused[c] = state.day; asked(); changeRelation(c, -HOUSES.refuseRelation); addLog(`La demande de la ${houseName(c)} est refusée.`); return null; } }];
    },
  },
  houseCraft: {
    subject: 'output', ministry: 'commerce', with: 'industry', sort: () => 'pros',
    check: () => houseCraft().map(g => ({ key: 'houseCraft:' + g, prio: 52, v: Math.round(houseShare(g) * 100), d: { g: affWhat(g), p: fmtP(houseShare(g) * 100) } })),
    title: a => `Nos ateliers perdent la main : ${a.d.g}`,
    open: ['les maisons étrangères livrent maintenant {p} % de ce qui s’achète ici : {g}.', 'le siège de l’Atelier est venu me voir, fâché. {p} % du marché est passé aux maisons étrangères : {g}.', 'tout le monde achète au port, et plus à l’atelier d’à côté. Part des maisons étrangères : {p} %, {g}.'],
    cause: a => { const g = a.key.split(':')[1], h = openHouses().filter(h => houseSells(h.c).includes(g)).sort((x, y) => housePrice(x.c, g) - housePrice(y.c, g))[0]; return h ? `La ${houseName(h.c)} vend à ${fmt(housePrice(h.c, g))} ce que la bourse paie ${fmt(marketPrice(g))} en moyenne.` : ''; },
    worse: true,
    after: () => [['Dans l’année', 'des ateliers vendent moins, puis embauchent moins'], ['Ensuite', 'une maison seule sur un marché remonte ses prix']],
    options(a) {
      const g = a.key.split(':')[1], f = familyOf(g), now = customsGood(g), up = Math.min(customsMax(), now + 0.05), H = openHouses().filter(h => houseSells(h.c).includes(g) && !h.noIn[g]).sort((x, y) => houseShare(g, y.c) - houseShare(g, x.c))[0];
      return [f && up > now + 0.001 && { id: 'duty', x: 'a', label: `Douane à ${fmt(up * 100)} % sur cette famille`, when: 'Tout de suite', on: true, text: `${TRADE_FAMILIES[f].name} : ${fmt(now * 100)} % aujourd’hui. Tout ce qui vient de la mer coûtera plus cher.`, run: () => setTradePolicy(f, 'duty', String(Math.round(up * 1000) / 10)) },
        H && { id: 'bar', x: 'a', label: 'Fermer ce bien à la maison', when: 'Tout de suite', on: false, text: `La ${houseName(H.c)} ne pourra plus en faire venir. Relation avec son pays : −${HOUSES.barRelation}.`, run: () => houseBar(H.c, 'in', g) }];
    },
  },
  houseFood: {
    subject: 'food', ministry: 'commerce', with: 'agriculture', sort: () => 'urgent',
    check() { const h = state.hh, H = openHouses().filter(x => !x.noOut.food && ((x.months[0] || {}).goods || {}).food > 0); return H.length && h && h.coverage < 0.97 ? [{ prio: 80, v: Math.round(h.coverage * 100), d: { q: affQ('food', H.reduce((t, x) => t + x.months[0].goods.food, 0)), p: fmtP(h.coverage * 100) } }] : []; },
    title: () => 'Des vivres partent, des ventres se vident',
    open: ['{q} sont partis à l’étranger le mois dernier. Ici, les besoins ne sont couverts qu’à {p} %.', 'on a chargé {q} sur des navires pendant que des familles faisaient la queue. Couverture : {p} %.', 'les maisons étrangères ont acheté {q} le mois dernier. Nous ne couvrons que {p} % de nos besoins.'],
    cause: () => `Sous ${fmtP(HOUSES.foodCover * 100)} % de couverture, elles cessent d’elles-mêmes d’acheter des vivres. Ce qu’elles ont déjà payé part quand même.`,
    worse: false,
    after: () => [['Ce mois-ci', 'le prix des vivres monte pour tout le monde']],
    options: () => [{ id: 'shut', label: 'Fermer la sortie des vivres', when: 'Tout de suite', on: true, text: `Aucune maison n’achète plus de vivres. Relation avec leurs pays : −${HOUSES.barRelation} chacun.`, run: () => { for (const h of openHouses()) if (!h.noOut.food && houseBuys(h.c).includes('food')) houseBar(h.c, 'out', 'food'); return null; } }],
  },
});
// Partie antérieure (SAVE_VERSION 84) : rien à reprendre, sinon le dire quand la date est passée
function migrateHouses() {
  state.houses = null; houseState();
  addLog(`Relations extérieures : à partir de ${HOUSES.from}, des maisons de commerce étrangères peuvent demander à s’installer au port. La loi sur la diplomatie dit si vous l’acceptez.`);
}
