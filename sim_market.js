'use strict';
// Rasi – marchés : ventes par produit, Société nationale de distribution, entreprises publiques (trésorerie, invendus),
// commerçants, panier et salaires, prix intérieurs, demande projetée des matériaux de construction.


// ---------- Ventes par produit (Commerce) ----------
// Ce que les producteurs (entreprises publiques, sociétés privées) produisent et vendent : à l'intérieur (État, Société,
// entreprises, commerçants) ou à l'étranger (par pays), quantités et recettes, par semaine et par mois.
const salesOf = g => { const S = state.sales = state.sales || {}; return S[g] = S[g] || { week: {}, month: {}, lastWeek: {}, lastMonth: {}, unsoldHist: [] }; };
function recordSale(g, qty, amount, kind, partner = null) {
  if (!(qty > 1e-9)) return;
  if (kind === 'export' && partner) worldTrade(partner, g, qty); // elle compte dans la vie du pays qui achète (sim_pays.js)
  const x = salesOf(g);
  for (const r of [x.week, x.month]) {
    r[kind + 'Q'] = (r[kind + 'Q'] || 0) + qty;
    r[kind + 'V'] = (r[kind + 'V'] || 0) + amount;
    if (partner) { r.by = r.by || {}; r.by[partner] = (r.by[partner] || 0) + qty; }
  }
}
function recordOutput(g, qty) { const x = salesOf(g); x.week.prodQ = (x.week.prodQ || 0) + qty; x.month.prodQ = (x.month.prodQ || 0) + qty; }
// Début de semaine : la semaine écoulée devient « dernière semaine » ; l'invendu des producteurs est relevé.
// Un stock qui monte six semaines de suite sans presque rien vendre déclenche une alerte.
function rollSales() {
  for (const g in state.sales || {}) {
    const x = state.sales[g];
    x.lastWeek = x.week; x.week = {};
    const unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    x.unsoldHist = [unsold, ...(x.unsoldHist || [])].slice(0, 8);
    const h = x.unsoldHist, rising = h.length >= 7 && h.slice(0, 6).every((v, i) => v > h[i + 1] + 0.01);
    const sold = (x.lastWeek.domesticQ || 0) + (x.lastWeek.exportQ || 0), made = x.lastWeek.prodQ || 0;
    const was = x.piling;
    x.piling = rising && made > 0 && sold < made * 0.25;
    if (x.piling && !was) addLog(`Commerce : le stock ${ofGood(g)} s’accumule sans se vendre (${qtyLabel(g, unsold)} invendus). Trouver un acheteur (accord, contrat) ou réduire les effectifs.`);
  }
}
function rollSalesMonth() { for (const g in state.sales || {}) { const x = state.sales[g]; x.lastMonth = x.month; x.month = {}; } }

// ---------- Société nationale de distribution ----------
const sndNew = () => ({ cash: 0, capital: 0, stock: {}, avg: {}, week: { sales: 0, cogs: 0, purchases: 0 }, cum: { sales: 0, cogs: 0, purchases: 0 },
  monthMargin: 0, dividends: 0, advance: 0, recapitalized: 0 });
// Prix de vente de la Société : coût rendu au dépôt (prix mondial, fret, douane, transport terrestre) plus sa marge
const sndMargin = () => { const C = concOf(); return C ? C.margin : DISTRIBUTION.margin; }; // le prix plafond du concessionnaire (sim_maisons.js), ou la marge de la Société
// Chacun paie son transport (25 décembre 2026, décision de l'auteur) : du port à l'entrepôt de la Société, la charrette entre dans le prix de la marchandise. Une seule mesure par semaine, à la tonne
let haulMemo = null;
function sndHaul(g) {
  if (GOODS[g].well || !state.snd || !state.port) return 0;
  if (!haulMemo || haulMemo.s !== state || haulMemo.w !== state.week) { const a = portDepot(), b = sndHasWarehouse() ? sndStockDepot() : null; haulMemo = { s: state, w: state.week, t: a && b && a.id !== b.id ? landCost('food', a, b) / GOODS.food.tons : 0 }; }
  return haulMemo.t * GOODS[g].tons;
}
const sndTop = g => (importParity(g) + sndHaul(g)) * (1 + sndMargin()); // le plus haut prix de la Société, à la porte de son entrepôt
// Un trajet de ses marchandises : elle paie, et le met dans le coût de ce qu'elle vend ; la part d'un autre propriétaire (l'invendu d'un producteur) est à lui
function sndCarry(g, fee, who) {
  const S = sellersOf(g).map(e => [e, Math.max(0, (e.unsold || {})[g] || 0)]).filter(([, q]) => q > 0.01), other = S.reduce((t, [, q]) => t + q, 0), have = Math.max(0, state.snd.stock[g] || 0), own = have + other > 0.01 ? have / (have + other) : 1;
  for (const [e, q] of S) entCost(e, 'transport', fee * (1 - own) * q / other, g, 0, who);
  const v = fee * own; if (!(v > 0)) return;
  state.snd.cash -= v; txn(state.snd, 'transport', -v, g, 0, who);
  const was = state.snd.avg[g] || marketPrice(g), add = have > 1 ? Math.min(v / have, Math.max(0, importParity(g) + 2 * sndHaul(g) - was)) : 0; // au-delà, l'acheteur irait ailleurs : c'est sa perte
  if (add > 0) state.snd.avg[g] = was + add; if (v - add * have > 0.01) bookAdd(state.snd, 'transport', v - add * have);
}
// Prix de vente de la Société : coût rendu au port, la charrette jusqu'à son entrepôt, puis sa marge
const sndPrice = (g, d = null) => { const b = !GOODS[g].exportOnly && bestRoute(g, d || portDepot()); return ((b ? b.cost : g === 'cattle' ? importQuote(g, 1, cattleRoute()).cost : marketPrice(g)) + sndHaul(g)) * (1 + sndMargin()) * (1 - ((((state.snd && state.snd.clearance) || {})[g]) || 0)); };
// La Société reçoit des marchandises (importées, ou apportées) : son coût moyen se met à jour
function sndReceive(g, qty, unitCost) {
  const snd = state.snd, have = snd.stock[g] || 0;
  snd.avg[g] = (have * (snd.avg[g] || unitCost) + qty * unitCost) / Math.max(1e-9, have + qty);
  snd.stock[g] = have + qty;
}
// Création de la Société : capital en argent versé par le Trésor, et apport des stocks que l'État détenait déjà
function createDistribution() {
  state.snd = sndNew();
  const cash = Math.round(Math.max(0, state.treasury) * DISTRIBUTION.capitalShare);
  state.snd.cash = cash;
  state.snd.capital = cash;
  state.treasury -= cash;
  let inKind = 0;
  for (const g in GOODS) {
    if (GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
    const owned = sellersOf(g).reduce((t, e) => t + (e.unsold[g] || 0), 0);
    const free = physicalStock(g) - owned;
    if (free > 0.01) { sndReceive(g, free, marketPrice(g)); inKind += free * marketPrice(g); }
  }
  state.snd.capital += inKind;
  state.snd.inKind = inKind;
  return inKind;
}

// ---------- Entreprises publiques : trésorerie, invendus, comptes ----------
const emptyAccounts = () => ({ output: 0, valued: 0, sales: 0, wages: 0, inputs: 0, transport: 0, wear: 0 });
function enterpriseFor(type) {
  if (!state.enterprises[type]) state.enterprises[type] = { type, cash: 0, capital: 0, unsold: {}, week: emptyAccounts(), cum: emptyAccounts(), monthMargin: 0, dividends: 0, subsidies: 0, unpaid: false, leader: makeLeader(true) };
  return state.enterprises[type];
}
// Tous ceux qui vendent un bien produit ici : l'entreprise publique du thème, puis les sociétés privées
// Lot R5 : un bien peut venir de plusieurs types de sites (l'huile : palmeraies et huileries ; le bétail : ranchs ; les peaux : abattoirs)
const sellersOf = g => { const ts = typesOf(g); return [...ts.map(t => state.enterprises[t]), ...groupKeys().map(k => state.enterprises[k]).filter(e => (e.goods || []).includes(g)), ...(state.firms || []).filter(x => ts.includes(x.type))].filter(Boolean); };
const firmById = id => byId(state.firms, id) || (state.ateliers || []).find(a => a.firmId === id) || (state.btpGuests || []).find(a => a.firmId === id) || null; // un Atelier paie ses chantiers comme une société
// Le compte d'un site : sa société privée, sinon l'entreprise publique de son thème
const entOf = f => f.acct ? state.centrales.accts[f.acct] : f.firm ? firmById(f.firm) : enterpriseFor(entKeyOf(f)); // lot V4A-1c : une centrale (site à numéro négatif) a sa propre caisse
const publicSites = type => state.facilities.filter(f => !f.firm && entKeyOf(f) === type); // le métier, ou la société de district (f.co)
const margin = a => a.sales - a.wages - a.inputs - a.transport - a.wear;
// Une vente encaissée par l'entreprise
// Ventes en quantité d'un producteur (marché intérieur, État, commerçants, exportations), pour sa couverture
const noteSold = (e, g, q) => { if (!e || !(q > 0)) return; const w = e.soldWk = e.soldWk || {}; w[g] = (w[g] || 0) + q; };
function entSale(ent, amount, g, q, w) { // g, q, w : le bien, la quantité, l'acheteur (livre de caisse)
  ent.cash += amount; txn(ent, 'sale', amount, g, q, w);
  ent.week.sales += amount;
  ent.cum.sales += amount;
}
// Une charge payée par l'entreprise (salaires, intrants, transport, usure)
// Les catégories calculées d'un site (13 décembre 2026, fiches de décision, section 6) : ses parts de coût sur 13 semaines, au prix du marché ;
// une catégorie entre à son seuil et ne sort que sous son seuil de sortie ; chaque changement s'inscrit au journal
function siteCategoriesWeek(f) {
  const H = f.catHist || [], S = SITE_CATEGORIES;
  if (!H.length) return;
  const sum = k => H.reduce((t, x) => t + (x[k] || 0), 0);
  const wages = sum('wages'), mp = sum('catMP'), tech = sum('catTech'), other = sum('transport') + sum('amort'), cost = wages + mp + tech + other;
  const sales = sum('sales'), build = sum('salesBuild'), monthCost = cost / H.length * WEEKS_PER_MONTH;
  const share = { labor: cost > 1e-9 ? wages / cost : 0, mp: cost > 1e-9 ? mp / cost : 0, tech: cost > 1e-9 ? tech / cost : 0, occasional: sales > 1e-9 ? build / sales : 0,
    herd: f.type === 'ranch' && monthCost > 1e-9 ? (f.herd || 0) * marketPrice('cattle') / monthCost : 0 };
  const def = FACILITIES[f.type], goods = [siteGood(f), ...Object.keys(inputsOf(def, f))];
  const last4 = H.slice(0, 4), cats = new Set(f.cats || []), before = [...cats].sort().join();
  for (const k of ['labor', 'mp', 'tech', 'herd', 'occasional']) { if (cats.has(k) ? share[k] < S[k].out : share[k] >= S[k].in) cats[cats.has(k) ? 'delete' : 'add'](k); }
  if (goods.some(g => GOODS[g] && GOODS[g].perishable)) cats.add('perishable'); else cats.delete('perishable');
  // producteur à flux tendu : un atelier dont le dépôt ne tient pas 2 semaines de ses intrants
  const inT = isWorkshop(def) ? siteOutputMonth(def, f.wanted || def.start) / WEEKS_PER_MONTH * Object.entries(inputsOf(def, f)).reduce((t, [g, per]) => t + per * GOODS[g].tons, 0) : 0, dep = depotById(f.depotId);
  if (inT > 1e-9 && dep && S.tenseProd.weeks * inT > siteStorageT(dep)) cats.add('tenseProd'); else cats.delete('tenseProd');
  // la marge de sécurité : la part des livraisons en retard de ses fournisseurs (contrats en cours)
  const mineC = activeContracts().filter(c => c.siteTo === f.id && c.status !== 'done');
  f.supplyRisk = mineC.length ? Math.min(SUPPLY_RULES.lateMargin, mineC.filter(c => (c.late || 0) > 0).length / mineC.length) : 0;
  const g0 = siteGood(f), mine = sum('out'), all = state.facilities.reduce((t, x) => t + (!x.ruin && siteGood(x) === g0 ? (x.catHist || []).reduce((u, w) => u + (w.out || 0), 0) : 0), 0);
  share.market = all > 1e-9 ? mine / all : 0;
  if ((GOODS[g0] && GOODS[g0].perishable && mine > 0) || share.market >= S.tenseSell.share) cats.add('tenseSell'); else cats.delete('tenseSell');
  f.cats = [...cats]; f.catShare = share;
  if (H.length >= 4 && before !== f.cats.slice().sort().join()) {
    const was = new Set(before ? before.split(',') : []), add = f.cats.filter(k => !was.has(k)), rem = [...was].filter(k => k && !cats.has(k));
    addLog(`${facilityName(f)} : ${add.length ? 'devient ' + add.map(k => S[k].name).join(', ') : ''}${add.length && rem.length ? ' ; ' : ''}${rem.length ? 'n’est plus ' + rem.map(k => S[k].name).join(', ') : ''}.`);
  }
}
const siteHasCat = (f, k) => (f.cats || []).includes(k);
// Lot R10 : pendant la production d'un site, ses charges s'inscrivent aussi à son propre compte de la semaine (f.wk)
let costSite = null;
function entCost(ent, kind, amount, g, q, w) {
  ent.cash -= amount; txn(ent, kind, -amount, g, q, w);
  ent.week[kind] += amount;
  ent.cum[kind] += amount;
  if (costSite && costSite.wk && costSite.wk[kind] !== undefined) costSite.wk[kind] += amount;
}
// Place qu'un entrepôt accorde à la production des sites (t) : sa place libre ; au port, seulement jusqu'à une part de sa
// capacité moins la réserve des navires (LOGISTICS.portShipReserve) ; un bien attendu à l'export passe sans réserve
const exportBound = g => (state.contracts || []).some(c => c.good === g && requiredVolume(c) > (c.monthDelivered || 0) + 1e-6)
  || activeAgreements().some(a => routeOpen(a.country) && a.lines.some(l => l.good === g && l.side === 'buy'));
const portReserveT = w => Math.min(LOGISTICS.portShipReserve * IMPORT.shipCapacityT, capacityOf(w) * LOGISTICS.portReserveMaxShare);
// Un port ne reçoit la production d'un bien à exporter que pour ce que les contrats et accords en feront partir dans les 4 semaines
// (exportIntake, sim_logistics.js), moins ce que les ports ont déjà en stock ou en route : le reste va aux entrepôts
const outputRoom = (w, g) => !isPortDepot(w) ? freeSpace(w)
  : g && exportsGood(portAt(w), g) ? Math.min(freeSpace(w), exportIntake(g))
  : Math.max(0, capacityOf(w) - portReserveT(w) - stockTons(w) - incomingTons(w));

// ================= Commerçants individuels et marchés (v2 finale, lot 6) =================
const marketKey = c => idx(c.x, c.y);
const placesOf = x => (x.shops || 0) + (x.homes || 0) + (x.depots || 0); // toutes ses places, dans les trois zones
function ensureMarket(c, shops = MARKET.townShops, depots = 0, homes = 0) {
  state.markets = state.markets || {};
  const k = marketKey(c);
  return state.markets[k] = state.markets[k] || { key: k, x: c.x, y: c.y, shops, homes, depots, shopQueue: [], homeQueue: [], depotQueue: [], unservedWeek: 0, unservedMonth: 0, unservedHist: [], salesWeek: 0, tradeWeek: {}, tradeHist: [], supplyWeek: {}, supplyHist: [] };
}
const marketCell = m => cellAt(m.x, m.y);
const marketName = m => isCapital(marketCell(m)) ? 'marché de la capitale' : `marché de ${(townsAt(marketCell(m))[0] || { name: cellName(marketCell(m)) }).name}`;
const merchantsAt = m => (state.merchants || []).filter(x => x.market === m.key);
const placesUsedShops = m => merchantsAt(m).reduce((t, x) => t + (x.shops || 0), 0);
const placesUsedDepots = m => merchantsAt(m).reduce((t, x) => t + (x.depots || 0), 0);
const placesUsed = m => merchantsAt(m).reduce((t, x) => t + placesOf(x), 0);
const placesTotal = m => (m.shops || 0) + (m.homes || 0) + (m.depots || 0);
const zoneUsed = (m, z) => merchantsAt(m).reduce((t, x) => t + (x[z] || 0), 0);
const zoneQueue = (m, z) => m[MARKET.zones[z].queue] || (m[MARKET.zones[z].queue] = []);
// Deux zones au marché (R2) : les boutiques (vivres, habits, objets) et les dépôts (matériaux), chacune avec sa file de candidats
const merchantQueue = m => Object.keys(MARKET.zones).flatMap(z => zoneQueue(m, z));
const merchantZone = x => Object.keys(MARKET.zones).find(z => MARKET.zones[z].spec === x.specialty) || 'shops';
const merchantZonePlaces = x => x[merchantZone(x)] || 0;
const merchantsWithPlace = m => merchantsAt(m).filter(x => placesOf(x) > 0);
const canSellAtZone = (x, g) => (MERCHANTS.specialties[x.specialty] || []).includes(g) && merchantZonePlaces(x) > 0;
const specialtyOf = g => Object.keys(MERCHANTS.specialties).find(k => MERCHANTS.specialties[k].includes(g)) || null;
const merchantCapT = x => ((x.shops || 0) + (x.homes || 0)) * MARKET.shopT + (x.depots || 0) * MARKET.depotT;
const merchantStockT = x => Object.entries(x.stock).reduce((t, [g, q]) => t + Math.max(0, q) * GOODS[g].tons, 0);
const merchantStockValue = x => Object.entries(x.stock).reduce((t, [g, q]) => t + Math.max(0, q) * (x.cost[g] || marketPrice(g)), 0);
const merchantWealth = x => x.cash + merchantStockValue(x) + (x.savings || 0); // caisse, stock et épargne placée
// Test de sortie : le stock compte au prix de rachat par la Société nationale (50 % du prix du marché)
const merchantExitWealth = x => x.cash + (x.savings || 0) + Object.entries(x.stock).reduce((t, [g, q]) => t + Math.max(0, q) * marketPrice(g) * MERCHANTS.exitBuyback, 0);
const negociantThreshold = () => siteBuildCost('farm') + FACILITIES.farm.start.N * WAGES.N * 3; // une ferme privée neuve et son fonds de roulement (fonction en pause : MERCHANTS.negociants)
const merchantCount = () => (state.merchants || []).length;
const negociantCount = () => (state.merchants || []).filter(x => x.negociant).length;
// Marge du mois (sur ses 4 dernières semaines de ventes) et frais fixes de ses places (loyer, un vendeur par place en plus de la première)
const merchantMarginMonth = x => { const H = x.salesHist || [x.lastSalesWeek || 0]; return H.reduce((t, v) => t + v, 0) / Math.max(1, H.length) * WEEKS_PER_MONTH * x.margin / (1 + x.margin); };
const placesCostMonth = n => n * MARKET.placeRentWeek * WEEKS_PER_MONTH + Math.max(0, n - 1) * WAGES.N;
const merchantJobs = q => q === 'Q' ? merchantCount() : q === 'N' ? (state.merchants || []).reduce((t, x) => t + Math.max(0, placesOf(x) - 1), 0) : 0;
// Prix de détail moyen d'un bien chez les commerçants qui en ont (indice des prix) ; à défaut, le prix de référence
function marketRetail(g) {
  const xs = (state.merchants || []).filter(x => (x.stock[g] || 0) > 1e-6 && x.price[g]);
  if (!xs.length) return retailPrice(g);
  const w = xs.reduce((t, x) => t + x.stock[g], 0);
  return xs.reduce((t, x) => t + x.price[g] * x.stock[g], 0) / w;
}
const merchantStartCapital = specialty => specialty === 'materials' ? MERCHANTS.depotCapital : MERCHANTS.startCapital;
function newMerchant(m, specialty, cash, r) {
  const L = makeLeader(false);
  const [a, b] = MERCHANTS.marginRange, [w1, w2] = MERCHANTS.stockWeeksRange;
  return { id: state.nextId++, name: L.name, ethnicity: L.ethnicity, age: L.age, market: m.key, specialty, cash, capital0: cash,
    margin: a + r() * (b - a), targetWeeks: Math.round(w1 + r() * (w2 - w1)), shops: 0, homes: 0, depots: 0, stock: {}, cost: {}, price: {},
    sold: {}, lastSold: {}, unserved: {}, lastUnserved: {}, satHist: [], unpaid: 0, since: state.day, negociant: false, salesWeek: 0, lastSalesWeek: 0,
    lossMonths: 0, monthMargin: 0, monthCost: 0 };
}
// Départ de partie : les fonds des commerçants deviennent 10 commerçants de la capitale, avec leur licence : 8 en boutiques (500 chacun)
// et 2 marchands de matériaux qui prennent les 2 dépôts (1 000 chacun) ; le stock apporté est réparti entre ceux de la spécialité
function createMerchants(cash, stock) {
  const cap = ensureMarket(cellAt(state.landing.x, state.landing.y), MARKET.capitalShops, MARKET.capitalDepots, MARKET.capitalHomes);
  const r = makeRng(state.seed * 4241 + 17);
  const nDepots = Math.min(MERCHANTS.startDepots, cap.depots), nShops = MERCHANTS.startCount - nDepots;
  const need = nShops * MERCHANTS.startCapital + nDepots * MERCHANTS.depotCapital;
  const k = cash >= need ? 1 : Math.max(0.1, cash / need); // un apport trop petit (vieille partie) : capitaux réduits d'autant
  const shopSpecs = ['food', 'food', 'goods'];
  state.merchants = [];
  for (let i = 0; i < nShops; i++) {
    const x = newMerchant(cap, shopSpecs[i % shopSpecs.length], MERCHANTS.startCapital * k, r);
    x[merchantZone(x)] = 1;
    state.merchants.push(x);
  }
  for (let i = 0; i < nDepots; i++) {
    const x = newMerchant(cap, 'materials', MERCHANTS.depotCapital * k, r);
    x.depots = 1;
    state.merchants.push(x);
  }
  state.commerceR2 = true; // une partie neuve a déjà les deux zones (migrateCommerceR2 : parties antérieures)
  // Le stock apporté : à ceux de la spécialité, au prix du marché
  for (const [g, q] of Object.entries(stock || {})) {
    const owners = state.merchants.filter(x => MERCHANTS.specialties[x.specialty].includes(g));
    for (const x of owners) { x.stock[g] = (x.stock[g] || 0) + q / owners.length; x.cost[g] = marketPrice(g); x.price[g] = marketPrice(g) * (1 + x.margin); }
  }
}
// Suivi des échanges par marché et par bien, par semaine : demande, ventes, demande non satisfaite, recettes (tradeWeek) ;
// et le réassort des commerçants : demandé, reçu de la centrale de ville, non obtenu (supplyWeek)
function recordMarketTrade(m, g, demand, sold, revenue) {
  if (!(demand > 0) && !(sold > 0)) return;
  m.tradeWeek = m.tradeWeek || {};
  const v = m.tradeWeek[g] = m.tradeWeek[g] || { demand: 0, sold: 0, unmet: 0, revenue: 0 };
  const served = Math.min(Math.max(0, demand), Math.max(0, sold));
  v.demand += Math.max(0, demand); v.sold += served; v.unmet += Math.max(0, demand - served); v.revenue += Math.max(0, revenue || 0);
}
function marketPeriod(m, g, field, weeks = 4) {
  let total = (m.tradeWeek && m.tradeWeek[g] && m.tradeWeek[g][field]) || 0;
  for (const h of (m.tradeHist || []).slice(0, Math.max(0, weeks - 1))) total += (h[g] && h[g][field]) || 0;
  return total;
}
function marketSupplyPeriod(m, g, field, weeks = 4) {
  let total = (m.supplyWeek && m.supplyWeek[g] && m.supplyWeek[g][field]) || 0;
  for (const h of (m.supplyHist || []).slice(0, Math.max(0, weeks - 1))) total += (h[g] && h[g][field]) || 0;
  return total;
}
// Licence de commerçant : le droit d'avoir sa place de marché (droit d'entrée de MERCHANTS.license). Tant qu'il n'est pas négociant (lot R12),
// un commerçant achète à la centrale d'achat de sa ville ; il ne demande aucune licence d'importation. Un bien compte dans la demande
// non servie s'il est disponible : en stock à la Société, invendu chez un producteur du pays, ou importable par la Société sur la prévision des commerçants.
const importableGood = g => !GOODS[g].localOnly && !GOODS[g].exportOnly && !GOODS[g].well && !DISTRIBUTION.noForecastImport.includes(g) && !!bestRoute(g);
// Lot V4-CV : un commerçant ne s'approvisionne plus qu'auprès de la centrale d'achat de sa ville (sim_centrales.js), qui achète à la bourse
const producerOffer = g => {
  if (GOODS[g].well) return 0;
  const owned = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
  if (owned <= 0.01) return 0;
  return sellersOf(g).reduce((t, e) => t + sellerOnHand(e, g), 0); // lot V4E : l'invendu d'un producteur est sur ses sites, d'où le commerçant le prend
};
const localSupply = g => (state.snd.stock[g] || 0) > 0.01 || producerOffer(g) > 0.01;
// Une viande ou un poisson qu'un site du pays sait faire compte aussi, même quand ce site est arrêté : il attend justement qu'on le lui demande
const stoppedMaker = g => !!GOODS[g].localOnly && !!GOODS[g].perishable && state.facilities.some(f => !f.ruin && siteGood(f) === g);
const unservedCounts = (m, g) => localSupply(g) || importableGood(g) || stoppedMaker(g);
// Transport du dépôt jusqu'au marché, au tarif des charrettes (le dépôt le plus proche)
function haulCostPerT(m) {
  const c = marketCell(m), z = villeSiteOf(m), w = z ? depotById(z.depotId) : byDistanceFrom(c, sndWarehouses())[0]; // lot V4-CV : du dépôt de la centrale de ville
  return w ? kmBetween(w, c) * LAND.costPerTonKm : 0;
}
function addToStock(x, g, q, unitCost) {
  if (q <= 1e-9) return;
  const had = Math.max(0, x.stock[g] || 0);
  x.cost[g] = (had * (x.cost[g] || unitCost) + q * unitCost) / (had + q);
  x.stock[g] = had + q;
}
// La semaine d'un commerçant : place, vendeurs, son salaire, réassort, transport, prix
function merchantWeek(x, m) {
  // 1. La place (au district dont le territoire contient le marché, sinon au Trésor)
  const rent = placesOf(x) * MARKET.placeRentWeek;
  if (x.cash >= rent) {
    x.cash -= rent;
    const dist = districtOf(marketCell(m)); // lot A1 : la place est louée au district dont le territoire contient le marché ; hors district, au Trésor
    if (dist) districtCredit(dist, 'rents', botRent(m, x)); else { state.treasury += rent; state.wk.marketRent = (state.wk.marketRent || 0) + rent; }
    x.unpaid = 0;
  }
  else x.unpaid = (x.unpaid || 0) + 1;
  // 2. Les vendeurs (un par boutique en plus de la première), puis le commerçant lui-même
  const vendors = Math.max(0, placesOf(x) - 1), wages = vendors * WAGES.N / WEEKS_PER_MONTH;
  const paid = Math.min(Math.max(0, x.cash), wages); x.cash -= paid; toHH('wages', paid);
  // Le commerçant vit de sa marge : la moitié de la marge de la semaine passée, au plus un salaire Q
  const lastMargin = (x.lastSalesWeek || 0) * x.margin / (1 + x.margin);
  const draw = Math.min(Math.max(0, x.cash - 50), lastMargin * 0.5, MERCHANTS.ownerDrawQ * WAGES.Q / WEEKS_PER_MONTH); x.cash -= draw; toHH('profits', draw, 'margin');
  x.drawWeek = draw; // ce qu'il a vraiment pris pour vivre : c'est ce qui compte dans le mois de pertes, pas un salaire Q plein
  // 3. Le réassort : ce qui s'est vendu et ce qui a manqué, sur les semaines de stock visées, dans la limite de la caisse et des boutiques
  const goods = MERCHANTS.specialties[x.specialty];
  const haul = haulCostPerT(m);
  let room = Math.max(0, merchantCapT(x) - merchantStockT(x));
  const weeks = x.targetWeeks + (MERCHANTS.negociants && x.negociant ? MERCHANTS.negociantExtraWeeks : 0);
  const fixedWeek = rent + wages + MERCHANTS.ownerDrawQ * WAGES.Q / WEEKS_PER_MONTH;
  const keep = MERCHANTS.keepWeeks * fixedWeek; // fonds de roulement gardé en caisse
  // Sa caisse est sous son fonds de roulement : il reprend son épargne placée (sinon il ne pourrait plus se réassortir)
  const work = Math.max(x.capital0, 2 * (x.lastSalesWeek || 0)) + keep;
  if (x.cash < work && (x.savings || 0) > 0) { const k = Math.min(x.savings, work - x.cash, Math.max(0, state.debt.reserve)); x.savings -= k; state.debt.reserve -= k; x.cash += k; }
  const cash0 = x.cash; x.cash = Math.max(0, x.cash - keep); const kept = cash0 - x.cash;
  let cashLimited = false; // le réassort a buté sur la caisse (et non sur la place ou l'offre)
  // Lot R5 : le lait, la viande et l'huile d'abord (les ménages les achètent en premier), dans la limite de la demande de la semaine, sans attendre de la place : le stock de vivres ne les bloque pas
  const PRIO = ['milk', 'meat', 'dairy', 'saltFish', 'salt', 'palmOil'];
  for (const g of [...goods.filter(h => PRIO.includes(h)), ...goods.filter(h => !PRIO.includes(h))]) {
    const demand = (x.lastSold[g] || 0) + (x.lastUnserved[g] || 0);
    const wk = GOODS[g].perishable ? 1 : weeks; // le lait ne se garde pas : une semaine de stock
    addDomesticDemand(g, demand);
    const seedable = MERCHANTS.seedGoods.includes(g) ? goods.filter(h => MERCHANTS.seedGoods.includes(h)).length : 0;
    const seed = x.lastSalesWeek || !seedable ? 0 : merchantCapT(x) / seedable / 2 / GOODS[g].tons; // première semaine : la moitié des boutiques (matériaux : seulement le bois)
    const first = SHELF_GOODS.includes(g) ? Math.min(seed, weeks * ((((m.tradeHist || [])[0] || {})[g] || {}).demand || 0) / Math.max(1, merchantsAt(m).filter(y => y.specialty === x.specialty).length)) : seed; // un habit pèse 400 g : la première commande suit ce que le bourg demande, pas la place sur l'étagère
    let want = Math.max(0, Math.max(demand * wk, first) - Math.max(0, x.stock[g] || 0));
    if (!PRIO.includes(g)) want = Math.min(want, room / GOODS[g].tons);
    if (want <= 1e-6) continue;
    // Lot V4-CV : son ordre va à la centrale de sa ville, qui livre clés en main au coût rendu plus 2 % ; plus aucun achat hors de la bourse
    // Le surplus des indépendants (vivres) : seuls acteurs hors bourse, ils le vendent directement aux commerçants de vivres, au prix du marché, payé par le commerçant
    let indepGot = 0, indepValue = 0;
    if (g === 'food' && state.indepSurplus > 1e-6) {
      const k = Math.min(want, state.indepSurplus, x.cash / Math.max(1e-9, marketPrice('food')));
      if (k > 1e-9) { state.indepSurplus -= k; state.indepSold = (state.indepSold || 0) + k; x.cash -= k * marketPrice('food'); toHH('indep', k * marketPrice('food')); gflow('food', 'indep', k); indepGot = k; indepValue = k * marketPrice('food'); }
    }
    const z = villeSiteOf(m), buy = z && want - indepGot > 1e-6 ? villeOrder(z, x, g, want - indepGot) : { q: 0, value: 0 }, got = buy.q + indepGot, value = buy.value + indepValue;
    const sm = (m.supplyWeek = m.supplyWeek || {})[g] = (m.supplyWeek || {})[g] || { requested: 0, delivered: 0, unfilled: 0 };
    sm.requested += want; sm.delivered += got; sm.unfilled += Math.max(0, want - got);
    if (got < want - 1e-6 && x.cash < (want - got) * villeUnitPrice(z, g) && servableGood(g)) cashLimited = true;
    // 4. Le transport du dépôt jusqu'au marché, au tarif des charrettes
    const tr = Math.min(Math.max(0, x.cash), got * GOODS[g].tons * haul);
    x.cash -= tr; toHH('profits', tr, 'services');
    addToStock(x, g, got, got > 0 ? (value + tr) / got : 0);
    room -= got * GOODS[g].tons;
  }
  x.cash += kept;
  // Il garde le reste en épargne : ce qui dépasse son fonds de roulement (capital de départ, ou deux semaines de ventes) va à l'épargne privée
  if (x.cash > work) { const k = x.cash - work; x.cash -= k; state.debt.reserve += k; x.savings = (x.savings || 0) + k; }
  // 5. Le prix : coût d'achat et transport, plus la marge ; la marge monte si le stock part trop vite, baisse s'il en reste
  for (const g of goods) {
    const sold = x.lastSold[g] || 0, st = Math.max(0, x.stock[g] || 0);
    if (sold > 0 && (x.lastUnserved[g] || 0) > 0) x.margin += MERCHANTS.marginStep;
    else if (sold > 0 && st > sold * weeks * 1.5) x.margin -= MERCHANTS.marginStep;
    x.margin = clamp(x.margin, ...MERCHANTS.marginBounds);
    if (x.cost[g]) x.price[g] = x.cost[g] * (1 + x.margin);
  }
  x.cashLimited = cashLimited;
  x.satHist = [!cashLimited && (merchantStockT(x) >= merchantCapT(x) * 0.95 || Object.values(x.lastUnserved).some(v => v > 1e-6)), ...(x.satHist || [])].slice(0, 4);
}
// Une place rendue ou reprise : d'abord dans la zone de sa spécialité
function dropPlace(x) {
  const z = [merchantZone(x), 'shops', 'homes', 'depots'].find(z => (x[z] || 0) > 0); if (z) x[z]--;
}
// Chaque semaine : sorties, places, entrées, puis la semaine de chaque commerçant ; les commandes manquantes vont à la Société nationale
function merchantsWeek() {
  state.merchants = state.merchants || [];
  state.markets = state.markets || {};
  for (const t of state.towns) ensureMarket(cellOf(t));
  // Suivi des échanges : la semaine écoulée passe à l'historique (52 semaines)
  for (const m of Object.values(state.markets)) {
    if (m.tradeWeek && Object.keys(m.tradeWeek).length) m.tradeHist = [m.tradeWeek, ...(m.tradeHist || [])].slice(0, 52);
    if (m.supplyWeek && Object.keys(m.supplyWeek).length) m.supplyHist = [m.supplyWeek, ...(m.supplyHist || [])].slice(0, 52);
    m.tradeWeek = {}; m.supplyWeek = {};
  }
  const r = makeRng(state.seed * 6131 + state.week);
  // Au changement de mois : le mois d'un commerçant est une perte quand sa marge ne paie pas ses places, ses vendeurs et son salaire
  const dt = dateOf(state.day), monthKey = dt.getUTCFullYear() * 12 + dt.getUTCMonth();
  if (state.merchMonthKey === undefined) state.merchMonthKey = monthKey;
  if (monthKey !== state.merchMonthKey) {
    state.merchMonthKey = monthKey;
    for (const x of state.merchants) {
      if ((x.monthWeeks || 0) >= 3) x.lossMonths = x.monthMargin - x.monthCost < 0 ? (x.lossMonths || 0) + 1 : 0; // un mois partiel (arrivée en cours de mois) ne compte pas
      x.monthMargin = 0; x.monthCost = 0; x.monthWeeks = 0;
    }
  }
  // Sortie : six mois de grâce après l'installation (aucune sortie) ; ensuite six mois de pertes d'affilée, un patrimoine sous zéro
  // (stock compté au prix de rachat), ou rien vendu depuis 26 semaines ; une place reprise pour loyers impayés sort toujours.
  // Stock racheté à 50 % par la Société, place libérée
  for (const x of [...state.merchants]) {
    const grace = state.day - x.since < MERCHANTS.graceMonths * 30.44;
    const idle = !grace && (x.noSaleWeeks || 0) >= MERCHANTS.exitNoSalesWeeks;
    const broke = !grace && merchantExitWealth(x) < 0;
    const losing = !grace && (x.lossMonths || 0) >= MERCHANTS.lossMonths;
    if (!idle && !broke && !losing && !x.lostPlace) continue;
    const why = x.lostPlace ? 'sa place lui a été reprise' : idle ? `rien vendu depuis ${fmt(x.noSaleWeeks)} semaines` : losing ? `${fmt(x.lossMonths)} mois de pertes d’affilée` : 'patrimoine sous zéro';
    let back = 0;
    const zv = villeSiteOf(state.markets[x.market]), dv = zv && depotById(zv.depotId), av = zv && centralAcctOf(zv);
    for (const [g, q] of Object.entries(x.stock)) { // lot V4-B6 : sa centrale de ville reprend son stock à son coût moyen (sans centrale, il est perdu)
      if (q <= 1e-9) continue;
      if (!zv) continue;
      const cost = q * (x.cost[g] || marketPrice(g));
      x.cash += cost; back += cost; av.cash -= cost;
      zv.paid[g] = (zv.paid[g] || 0) + q; zv.paidCost[g] = (zv.paidCost[g] || 0) + cost;
      dv.stock[g] = (dv.stock[g] || 0) + q;
    }
    state.debt.reserve += Math.max(0, x.cash); // ce qui reste retourne à l'épargne de sa famille
    if (x.cash < 0) state.debt.reserve += x.cash;
    archive('merchants', x, `sorti de la course : ${why}`);
    state.merchants = state.merchants.filter(y => y !== x);
    addLog(`${x.name}, commerçant en ${MERCHANTS.specialtyNames[x.specialty]}, quitte le ${marketName(state.markets[x.market])} (${why}) ; stock racheté ${fmt(back)} par la Société nationale.`);
    pushEvent('mexit:' + x.id, 2, `${x.name} sort de la course (${marketName(state.markets[x.market])}) : sa place est libre.`, goTo('commerce', 'Marché intérieur'));
  }
  for (const m of Object.values(state.markets)) {
    // Reprise d'une place impayée 4 semaines
    for (const x of merchantsAt(m)) if ((x.unpaid || 0) >= MARKET.unpaidWeeks && placesOf(x) > 0) {
      dropPlace(x);
      x.unpaid = 0;
      if (placesOf(x) === 0) x.lostPlace = true;
      addLog(`${marketName(m)} : une place impayée depuis ${fmt(MARKET.unpaidWeeks)} semaines est reprise à ${x.name}.`);
    }
    // Une place qui ne paie pas : un commerçant dont la marge du mois ne couvre plus ses places en rend une (et son vendeur)
    for (const x of merchantsAt(m)) if (placesOf(x) > 1 && (x.salesHist || []).length >= 4 && state.day - (x.shrunkDay || 0) >= 28
      && merchantMarginMonth(x) < placesCostMonth(placesOf(x))) {
      dropPlace(x);
      x.shrunkDay = state.day;
      addLog(`${marketName(m)} : ${x.name} rend une place, que sa marge (${fmt(merchantMarginMonth(x))} par mois) ne payait plus.`);
    }
    // Entrée : la demande non servie du mois dépasse 300 → un candidat demande une licence (100) avec son capital (500 en boutique, 1 000 au dépôt)
    m.unservedHist = [m.unservedWeek || 0, ...(m.unservedHist || [])].slice(0, 4);
    m.unservedMonth = m.unservedHist.reduce((t, v) => t + v, 0);
    m.unservedWeek = 0;
    m.unservedGoodsHist = [m.unservedGoods || {}, ...(m.unservedGoodsHist || [])].slice(0, 4);
    m.unservedGoods = {};
    // La spécialité du bien qui manque le plus, en valeur, sur le mois. Un candidat ne vient que si sa part attendue
    // le fait vivre : (ventes de la spécialité + ce qui manque) ÷ (places de la spécialité + la sienne), dont la marge
    // de référence paie au moins sa place ; sinon il perdrait son capital et ressortirait
    const byGood = {};
    for (const w of m.unservedGoodsHist) for (const [g, v] of Object.entries(w)) byGood[g] = (byGood[g] || 0) + v;
    // Chaque zone regarde ce qui manque chez elle : la faim de poisson ne cache plus le manque d'habits (25 décembre 2026)
    for (const zone in MARKET.zones) {
    const spec = MARKET.zones[zone].spec, top = Object.keys(byGood).filter(g => specialtyOf(g) === spec).sort((a, b) => byGood[b] - byGood[a])[0]; if (!top) continue;
    const need = merchantStartCapital(spec) + MERCHANTS.license;
    const specMissing = MERCHANTS.specialties[spec].reduce((t, g) => t + (byGood[g] || 0), 0);
    const rivals = merchantsAt(m).filter(x => x.specialty === spec && placesOf(x) > 0);
    const specSales = rivals.reduce((t, x) => { const H = x.salesHist || [x.lastSalesWeek || 0]; return t + H.reduce((s, v) => s + v, 0) / Math.max(1, H.length) * WEEKS_PER_MONTH; }, 0);
    const expected = (specSales + specMissing) / (rivals.reduce((t, x) => t + placesOf(x), 0) + 1);
    const pays = expected * MERCHANTS.marginRef / (1 + MERCHANTS.marginRef) >= MERCHANTS.entryMarginCover * MARKET.placeRentWeek * WEEKS_PER_MONTH;
    const queue = zoneQueue(m, zone);
    if (pays && specMissing > MERCHANTS.entryUnservedMonth && queue.length < 3 && poolFree() > need * 2 && !queue.some(q => state.day - q.day < 28)) {
      const cand = newMerchant(m, spec, merchantStartCapital(spec), r);
      state.debt.reserve -= need; state.treasury += MERCHANTS.license; state.wk.licenses = (state.wk.licenses || 0) + MERCHANTS.license;
      cand.day = state.day;
      queue.push(cand);
      addLog(`${marketName(m)} : demande non servie de ${fmt(specMissing)} par mois, surtout ${GOODS[top] ? GOODS[top].name.toLowerCase() : 'vivres'} ; ${cand.name} prend une licence de commerçant (${MERCHANTS.specialtyNames[spec]}) et attend une place (${MARKET.zones[zone].name}).`);
    }
    }
    allocatePlaces(m);
  }
  // La semaine de chaque commerçant
  for (const x of state.merchants) { const m = state.markets[x.market]; if (m && placesOf(x) > 0) merchantWeek(x, m); }
  sndForecastImports();
  // Négociants : fonction en pause (MERCHANTS.negociants, lot R12) ; sinon le patrimoine atteint la valeur d'une ferme privée neuve et de son fonds de roulement
  const th = MERCHANTS.negociants ? negociantThreshold() : Infinity;
  for (const x of state.merchants) {
    const was = x.negociant;
    x.negociant = !!MERCHANTS.negociants && merchantWealth(x) >= th;
    if (x.negociant && !was) { addLog(`${x.name} devient négociant (${marketName(state.markets[x.market])}) : patrimoine de ${fmt(merchantWealth(x))}.`); pushEvent('nego:' + x.id, 2, `${x.name} devient négociant : il passe de plus grosses commandes et peut investir.`, goTo('commerce', 'Marché intérieur')); }
    x.noSaleWeeks = x.salesWeek > 1e-6 ? 0 : (x.noSaleWeeks || 0) + 1; // semaines d'affilée sans vente
    x.salesHist = [x.salesWeek, ...(x.salesHist || [])].slice(0, 4);
    if (placesOf(x) > 0) { // le mois du commerçant : sa marge face à ses places, ses vendeurs et son salaire
      const places = placesOf(x);
      x.monthWeeks = (x.monthWeeks || 0) + 1;
      x.monthMargin = (x.monthMargin || 0) + x.salesWeek * x.margin / (1 + x.margin);
      x.monthCost = (x.monthCost || 0) + places * MARKET.placeRentWeek + Math.max(0, places - 1) * WAGES.N / WEEKS_PER_MONTH + (x.drawWeek || 0);
    }
    x.lastSold = x.sold; x.sold = {}; x.lastUnserved = x.unserved; x.unserved = {}; x.lastSalesWeek = x.salesWeek; x.salesWeek = 0; x.salesG = {};
  }
}
// Attribution des places libres d'un marché, chaque semaine (ordre réglable dans MARKET.allocation) : chaque zone a ses places et sa file
function allocatePlaces(m) {
  const cap = Math.max(1, Math.floor(placesTotal(m) * MARKET.maxShare));
  const freeIn = zone => Math.max(0, (m[zone] || 0) - zoneUsed(m, zone));
  // Un quart au plus des places d'un même type (boutiques d'un côté, dépôts de l'autre) : pour les places nouvelles seulement,
  // celui qui en tient déjà plus les garde (BV4-2)
  const zoneCap = zone => Math.max(1, Math.floor((m[zone] || 0) * MARKET.maxShare));
  const give = x => {
    if (placesOf(x) >= cap || merchantZonePlaces(x) >= zoneCap(merchantZone(x)) || freeIn(merchantZone(x)) <= 0) return false;
    x[merchantZone(x)] = (x[merchantZone(x)] || 0) + 1;
    return true;
  };
  for (const rule of MARKET.allocation) {
    if (rule === 'incumbents') {
      // Les commerçants déjà installés : saturés, solvables, à jour ; le plus ancien d'abord, une place au plus par semaine, dans la zone de leur spécialité
      for (const x of merchantsAt(m).filter(x => merchantZonePlaces(x) > 0).sort((a, b) => a.since - b.since)) {
        if (freeIn(merchantZone(x)) <= 0 || placesOf(x) >= cap) continue;
        const saturated = (x.satHist || []).filter(Boolean).length >= 3 || merchantStockT(x) >= merchantCapT(x) * 0.95;
        const g0 = MERCHANTS.specialties[x.specialty][0], places = placesOf(x) + 1;
        const fixed4 = 4 * (places * MARKET.placeRentWeek + (places - 1) * WAGES.N / WEEKS_PER_MONTH + MERCHANTS.ownerDrawQ * WAGES.Q / WEEKS_PER_MONTH);
        const unitT = merchantZone(x) === 'depots' ? MARKET.depotT : MARKET.shopT;
        const solvent = x.cash + (x.savings || 0) >= unitT / GOODS[g0].tons * marketPrice(g0) * MERCHANTS.expandStockShare + fixed4;
        const pays = merchantMarginMonth(x) >= placesCostMonth(places); // la marge paierait aussi la place de plus et son vendeur
        if (saturated && solvent && pays && !x.unpaid && !x.cashLimited) give(x);
      }
    }
    if (rule === 'queue') {
      // Les candidats en file d'attente de chaque zone, dans l'ordre de dépôt de leur licence
      for (const zone in MARKET.zones) {
        const queue = zoneQueue(m, zone);
        while (queue.length && freeIn(zone) > 0) {
          const c = queue.shift();
          c.since = state.day;
          if (!give(c)) { queue.unshift(c); break; }
          state.merchants.push(c);
          addLog(`${c.name} s’installe au ${marketName(m)} (${MERCHANTS.specialtyNames[c.specialty]}).`);
        }
      }
    }
  }
}
// Le marché d'une case habitée : le plus proche (la case et ses 8 voisines d'abord)
function marketOf(c) {
  const ms = Object.values(state.markets || {});
  if (!ms.length) return null;
  return ms.reduce((b, m) => { const d = Math.max(Math.abs(m.x - c.x), Math.abs(m.y - c.y)); return !b || d < b.d ? { m, d } : b; }, null).m;
}
// Part de la population servie par chaque marché
function marketShares() {
  const pop = {}, tot = state.cells.reduce((t, c) => t + (c.pop || 0), 0) || 1;
  for (const c of state.cells) if (c.pop > 0) { const m = marketOf(c); if (m) pop[m.key] = (pop[m.key] || 0) + c.pop; }
  return Object.entries(pop).map(([k, n]) => [state.markets[k], n / tot]);
}
// Un bien réellement disponible : en stock à la Société nationale, invendu chez un producteur du pays, ou importable par la logistique
const servableGood = g => (state.snd.stock[g] || 0) > 0.01 || producerOffer(g) > 0.01
  || (!GOODS[g].localOnly && !GOODS[g].exportOnly && !DISTRIBUTION.noForecastImport.includes(g) && !!bestRoute(g));
// Les ménages achètent chez les commerçants selon leurs parts de marché (places et prix, dans la limite du stock) ;
// un bourg sans commerçant n'achète rien (le comptoir de dépannage a disparu au lot V4-B6).
// want : { g: unités voulues } (ou Infinity) ; money : budget ; perT : comparer les prix à la tonne (vivres et poisson, want en tonnes)
function shop(goods, money, want = null, perT = false, cat = null) {
  const got = {}; let spent = 0;
  for (const [m, share] of marketShares()) {
    let budget = money * share;
    const budget0 = budget;
    const wantLeft = want ? Object.fromEntries(Object.entries(want).map(([g, q]) => [g, q * share])) : null;
    // Ce que les ménages voulaient (en unités, bien par bien), pour le suivi des échanges du marché
    const perTKey = perT && wantLeft ? Object.keys(wantLeft)[0] : null;
    const requested = {}, soldBy = {}, revBy = {};
    for (const g of goods) {
      const target = wantLeft && g in wantLeft ? wantLeft[g] : (!wantLeft && goods.length === 1 ? budget0 / Math.max(1e-9, marketRetail(g)) : 0);
      requested[g] = perT ? 0 : Math.min(Math.max(0, target), budget0 / Math.max(1e-9, marketRetail(g)));
    }
    const perTRequestedT = perTKey ? Math.min(Math.max(0, wantLeft[perTKey] || 0), budget0 / Math.max(1e-9, Math.min(...goods.map(g => marketRetail(g) / GOODS[g].tons)))) : 0;
    const record = () => {
      if (perT) {
        const soldT = goods.reduce((t, g) => t + (soldBy[g] || 0) * GOODS[g].tons, 0), unmetT = Math.max(0, perTRequestedT - soldT);
        const dem = Object.fromEntries(goods.map(g => [g, soldBy[g] || 0]));
        if (perTKey && unmetT > 0) dem[perTKey] += unmetT / GOODS[perTKey].tons;
        for (const g of goods) recordMarketTrade(m, g, dem[g] || 0, soldBy[g] || 0, revBy[g] || 0);
      } else for (const g of goods) recordMarketTrade(m, g, requested[g] || 0, soldBy[g] || 0, revBy[g] || 0);
    };
    const sellers = merchantsAt(m).filter(x => placesOf(x) > 0);
    // Lot V4-B6 : un bourg sans commerçant n'a plus de comptoir de dépannage : les ménages n'y achètent rien. Leur demande compte quand même
    // comme non servie plus bas (22 décembre 2026) : sinon, le dernier commerçant parti, personne ne venait jamais le remplacer
    // Offres des commerçants. Part de marché de chacun : ses places × (prix le plus bas ÷ son prix)^élasticité ;
    // il ne vend pas plus que son stock, et ce qu'il ne peut pas servir se reporte sur les autres au tour suivant
    const offers = [];
    for (const x of sellers) for (const g of goods) if ((x.stock[g] || 0) > 1e-9 && x.price[g]) offers.push({ x, g, unit: x.price[g], key: perT ? x.price[g] / GOODS[g].tons : x.price[g] });
    for (let round = 0; round < MARKET.shareRounds && budget > 1e-6; round++) {
      const live = offers.filter(o => o.x.stock[o.g] > 1e-9 && (!wantLeft || (perT ? Object.values(wantLeft)[0] : wantLeft[o.g] ?? 0) > 1e-9));
      if (!live.length) break;
      const best = Math.min(...live.map(o => o.key));
      for (const o of live) o.w = Math.max(1, placesOf(o.x)) * Math.pow(best / o.key, MARKET.priceElasticity);
      const W = live.reduce((t, o) => t + o.w, 0), Wg = {};
      for (const o of live) Wg[o.g] = (Wg[o.g] || 0) + o.w;
      const wantT = wantLeft && perT ? Object.values(wantLeft)[0] : 0;
      const buys = live.map(o => {
        const wl = !wantLeft ? Infinity : perT ? wantT * o.w / W / GOODS[o.g].tons : (wantLeft[o.g] ?? 0) * o.w / Wg[o.g];
        return [o, Math.min(o.x.stock[o.g], budget * o.w / W / o.unit, wl)];
      });
      let bought = 0;
      for (const [o, q] of buys) {
        if (q <= 1e-9) continue;
        o.x.stock[o.g] -= q; o.x.cash += q * o.unit; o.x.sold[o.g] = (o.x.sold[o.g] || 0) + q; o.x.salesWeek += q * o.unit; (o.x.salesG = o.x.salesG || {})[o.g] = (o.x.salesG[o.g] || 0) + q * o.unit;
        soldBy[o.g] = (soldBy[o.g] || 0) + q; revBy[o.g] = (revBy[o.g] || 0) + q * o.unit;
        budget -= q * o.unit; spent += q * o.unit; got[o.g] = (got[o.g] || 0) + q; bought += q * o.unit;
        if (wantLeft) { if (perT) { const k = Object.keys(wantLeft)[0]; wantLeft[k] -= q * GOODS[o.g].tons; } else wantLeft[o.g] -= q; }
      }
      if (bought < 1e-6) break;
    }
    record();
    // Ce qui n'a pas trouvé de vendeur : la demande non servie du marché (signal d'entrée) et des commerçants de la spécialité.
    // Seulement pour les biens qu'un candidat peut se procurer : en stock à la Société nationale, invendu chez un producteur du pays, ou importable
    const left = wantLeft ? Math.max(0, ...Object.values(wantLeft)) : budget;
    if (budget > 1e-6 && left > 1e-6) {
      const avail = goods.filter(g => unservedCounts(m, g));
      if (avail.length) {
        const unserved = budget * avail.length / goods.length;
        // Lot R5 : la viande, le lait et l’huile manquants font restocker les commerçants en place, mais n'appellent pas de nouveaux venus
        const entry = avail.filter(g => !['meat', 'milk', 'dairy', 'palmOil'].includes(g));
        m.unservedWeek = (m.unservedWeek || 0) + unserved * entry.length / avail.length;
        m.unservedGoods = m.unservedGoods || {};
        for (const g of entry) m.unservedGoods[g] = (m.unservedGoods[g] || 0) + unserved / avail.length;
        const spec = sellers.filter(x => avail.some(g => MERCHANTS.specialties[x.specialty].includes(g)));
        for (const x of spec) for (const g of avail) if (MERCHANTS.specialties[x.specialty].includes(g)) x.unserved[g] = (x.unserved[g] || 0) + unserved / Math.max(1e-9, x.price[g] || marketPrice(g)) / spec.length / avail.length;
      }
    }
  }
  return { got, spent };
}

// ================= Les matériaux des ménages et du privé passent par les marchands (lot R2) =================
// Les ménages (construction et entretien des places de logement) et les sociétés privées (leurs chantiers) achètent leurs matériaux
// chez les marchands de matériaux du marché qui sert leur case, au prix du marchand (le moins cher d'abord) ; sans marchand ou sans
// stock, rien (le comptoir de dépannage de la Société a disparu au lot V4-B6). L'État (chantiers publics,
// entreprises publiques, camps) passe par la Société nationale et la logistique ; les intrants des ateliers restent livrés par les sites.
const materialMerchants = (c, g) => { const m = marketOf(c); return m ? merchantsAt(m).filter(x => x.depots > 0 && (x.stock[g] || 0) > 1e-9 && x.price[g]) : []; };
const merchantStockNear = (c, g) => materialMerchants(c, g).reduce((t, x) => t + x.stock[g], 0);
// Prix auquel un ménage ou une société privée achète un bien de construction près d'une case : le marchand (le plus cher qui a du stock, par prudence), sinon le comptoir
function materialPriceNear(c, g) {
  const xs = materialMerchants(c, g), pm = xs.length ? Math.max(...xs.map(x => x.price[g])) : 0;
  return pm > 0 ? pm : marketRetail(g); // sans marchand à stock : le prix de détail du bien
}
// Ce qu'on peut acheter près d'une case : le stock des marchands
const materialAvailableNear = (c, g) => merchantStockNear(c, g);
// Achat de qty (au plus budget) ; want : ce qui était demandé en tout, pour le suivi du marché (une demande bloquée compte aussi : c'est le signal des marchands)
// Renvoie { got, paid } ; l'acheteur paie paid, qui revient aux marchands, aux producteurs ou à la Société nationale
function buyMaterials(c, g, qty, budget = Infinity, want = qty) {
  const m = marketOf(c);
  let left = Math.max(0, qty), paid = 0, fromMerchants = 0, merchantPaid = 0;
  for (const x of materialMerchants(c, g).sort((a, b) => a.price[g] - b.price[g])) {
    if (left <= 1e-9) break;
    const k = Math.min(left, x.stock[g], Math.max(0, budget - paid) / x.price[g]);
    if (k <= 1e-9) continue;
    x.stock[g] -= k; x.cash += k * x.price[g]; x.sold[g] = (x.sold[g] || 0) + k; x.salesWeek += k * x.price[g]; (x.salesG = x.salesG || {})[g] = (x.salesG[g] || 0) + k * x.price[g];
    paid += k * x.price[g]; merchantPaid += k * x.price[g]; left -= k; fromMerchants += k;
  }
  const demand = Math.max(want, qty);
  if (m) {
    recordMarketTrade(m, g, demand, fromMerchants, merchantPaid);
    const unmet = demand - fromMerchants;
    if (unmet > 1e-8 && unservedCounts(m, g)) {
      const value = unmet * marketRetail(g);
      m.unservedWeek = (m.unservedWeek || 0) + value;
      m.unservedGoods = m.unservedGoods || {}; m.unservedGoods[g] = (m.unservedGoods[g] || 0) + value;
      const eligible = merchantsAt(m).filter(x => canSellAtZone(x, g));
      for (const x of eligible) x.unserved[g] = (x.unserved[g] || 0) + unmet / eligible.length;
    }
  }
  return { got: Math.max(0, qty) - left, paid };
}

// ================= Prix du panier et salaires (v2 finale, lot 5) =================
const WAGES_BASE = { ...WAGES };
// Indice des prix du panier : 1 au départ de la partie
const priceIndex = () => state.cpiBase ? basketCost() / state.cpiBase : 1;
function applyWages() { for (const q in WAGES_BASE) WAGES[q] = WAGES_BASE[q] * ((state.wageIdx || {})[q] || 1) * (q === 'N' ? 1 + minWageRise() : 1); } // salaire minimum (loi sur le travail)
// Inflation sur un an (indice relevé chaque mois) ; null tant qu'il n'y a pas un an de relevés. back : années en arrière
function inflationYear(back = 0) {
  const H = state.cpiHist || [], i = H.length - 1 - back * 12;
  return i - 12 >= 0 && H[i - 12].v ? H[i].v / H[i - 12].v - 1 : null;
}
const realWage = (q = 'N') => marketWage(q) / Math.max(1e-9, priceIndex());

// ================= Prix intérieurs (patch « prix intérieurs ») =================
// Demande intérieure de la semaine : achats voulus par les commerçants (pour leurs clients), les chantiers, les camps,
// les entreprises et le logement
function addDomesticDemand(g, q) { if (q > 0) { const D = state.pdemand = state.pdemand || {}; D[g] = (D[g] || 0) + q; } }
// Biens produits à Rasi (un site en activité, hors friches) : ils ont un prix intérieur
const domesticGoods = () => [...new Set(state.facilities.filter(f => !f.ruin).flatMap(f => siteGoods(f)))].filter(g => !GOODS[g].exportOnly);
// Parité export : le meilleur prix net départ Rasi qu'un acheteur étranger paierait (contrat, accord, acheteur d'une mission), droit de sortie déduit
function exportParity(g) {
  let best = 0;
  for (const c of state.contracts || []) if (c.good === g) best = Math.max(best, c.price ?? exportPrice(g, c.partner));
  for (const x of agreementSales()) if (x.good === g) best = Math.max(best, x.price);
  for (const o of state.offers || []) if (o.kind === 'buyer' && o.good === g && o.price > 0) best = Math.max(best, o.price);
  return best * (1 - exportDutyRate(g));
}
// Bande du prix intérieur : plafond (parité import) ; pas de plancher économique, seulement une borne technique (5 % du plafond).
// La parité export est gardée pour l'affichage : sous ce prix, les producteurs vendent d'abord à l'étranger
function priceBand(g) {
  const ceil = importParity(g), exp = exportParity(g);
  return { ceil, floor: ceil * DOMESTIC_PRICE.techFloor, export: exp };
}
// Chaque semaine, après la production : la couverture (invendus des producteurs ÷ demande hebdomadaire moyenne sur 4 semaines).
// Entre 4 et 8 semaines (DOMESTIC_PRICE), le prix ne bouge pas ; au-delà, il baisse, en deçà, il monte, d'au plus 1 % par semaine selon l'écart
function domesticPricesWeek() {
  const D = DOMESTIC_PRICE, dem = state.pdemand || {};
  state.pdemand = {};
  state.pdemandHist = [dem, ...(state.pdemandHist || [])].slice(0, D.demandWeeks);
  state.prices = state.prices || {};
  state.priceInfo = {};
  const goods = domesticGoods();
  for (const g of Object.keys(state.prices)) if (!goods.includes(g)) delete state.prices[g]; // plus produit : retour à la parité import
  for (const g of goods) {
    const b = priceBand(g);
    const supply = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    const exportWeek = (state.contracts || []).filter(c => c.good === g).reduce((t, c) => t + requiredVolume(c), 0) / WEEKS_PER_MONTH; // contrats d'export
    const demand = state.pdemandHist.reduce((t, h) => t + (h[g] || 0), 0) / state.pdemandHist.length + exportWeek;
    const cover = demand > 1e-6 ? supply / demand : supply > 1e-6 ? Infinity : (D.coverLow + D.coverHigh) / 2;
    // Un bien qui commence à être produit ouvre à son coût complet + 20 % (dès que ses sites ont un coût mesuré) ; un bien à règle suit sa règle
    if (state.prices[g] === undefined && !PRICE_RULES.some(r => r.g === g)) { const op = openingPrice(g); if (op === null) continue; state.prices[g] = op; }
    let p = state.prices[g] ?? b.ceil;
    // Lot R10, partie 8 : un bien périssable ne se garde pas plus d'une semaine : sa couverture se juge sur cette durée et son prix bouge jusqu'à 10 % par semaine
    const per = GOODS[g].perishable, lo = per ? Math.min(D.coverLow, PERISHABLE.shelfWeeks) : D.coverLow, hi = per ? Math.min(D.coverHigh, PERISHABLE.shelfWeeks) : D.coverHigh, step = per ? PERISHABLE.priceMaxStep : D.maxStep;
    if (cover > hi) p *= 1 - step * Math.min(1, (cover - hi) / hi);
    else if (cover < lo) p *= 1 + step * Math.min(1, (lo - cover) / lo);
    const avg = bourseAvgPrice(g); // lot V4A-1p : un bien échangé à la bourse vaut la moyenne de ses contrats du mois ; la règle du stock ne reste que pour les autres
    if (avg !== null) p = avg;
    if (avg !== null || (state.avgHist || {})[g]) { state.avgHist = state.avgHist || {}; state.avgHist[g] = [avg, ...(state.avgHist[g] || [])].slice(0, 5); } // pour la tendance sur 4 semaines (page Bourse)
    state.prices[g] = Math.max(p, b.floor); // plus de plafond à la parité d'import (13 décembre 2026) : l'acheteur, lui, prend le moins cher (marketPrice)
    state.priceInfo[g] = { supply, demand, exportWeek, cover, floor: b.floor, ceil: b.ceil, export: b.export };
  }
  // Les règles de prix, à la tonne (dans l'ordre : l'huile suit les vivres, puis le savon suit l'huile)
  for (const r of PRICE_RULES) {
    if (!goods.includes(r.g)) continue;
    const base = (state.prices[r.of] ?? marketPrice(r.of)) / GOODS[r.of].tons * GOODS[r.g].tons;
    state.prices[r.g] = r.x * base;
    if (state.priceInfo[r.g]) state.priceInfo[r.g].rule = `${NUM_FR.format(r.x)} fois le prix ${ofGood(r.of)}`;
  }
}
// Le prix d'ouverture d'un bien produit dans le pays : le coût complet moyen de ses sites (8 dernières semaines), plus 20 % ; null tant qu'aucun site n'a produit
function openingPrice(g) {
  let c = 0, q = 0;
  for (const f of state.facilities) { if (f.ruin || siteGood(f) !== g) continue; const s = siteCostSummary(f); if (s && s.out > 1e-6) { c += s.total; q += s.out; } }
  return q > 1e-6 ? c / q * (1 + OPENING_MARGIN) : null;
}
// Coût d'un producteur, sur ses 8 dernières semaines (lot R10, partie 3), en deux parts :
// - le coût VARIABLE d'une unité : ce que coûte une tonne de plus (intrants, usure, charroi, salaires des ouvriers qui ont travaillé) ;
// - le coût COMPLET : en plus, les salaires payés sans travail (stock du site plein, quota, repos) et l'amortissement des sites
//   (ce qu'il faudrait pour les rebâtir, sur ACCOUNTING.siteLifeYears ans). Une entrée de ucHist : c charges d'exploitation, v variable, a amortissement,
//   q production, n production normale (sans les causes passagères : famine, fièvre, outils, formation).
const ucSum = (e, k, q = 'q') => { const H = e.ucHist || []; const d = H.reduce((t, x) => t + (q === 'n' ? (x.n ?? x.q) : x.q), 0); return d >= 1e-6 ? H.reduce((t, x) => t + (k === 'v' ? (x.v ?? x.c) : k === 'full' ? x.c + (x.a || 0) : x.c), 0) / d : null; };
const variableUnitCost = e => ucSum(e, 'v');                 // coût variable d'une unité (null sans production)
const recentUnitCost = e => ucSum(e, 'full');                // coût complet d'une unité : celui que lit le joueur
const operatingUnitCost = e => ucSum(e, 'c');                // charges d'exploitation d'une unité, sans amortissement (comptes annuels : valeur des stocks)
// Lot R10, partie 4 : un agrandissement se décide si la marge complète du producteur, avant amortissement (c'est le remboursement du chantier), le rembourse en
// GROWTH.paybackYears ans : ce que produit de plus le site (un niveau, ou un site neuf à l'effectif de départ) × (prix − charges d'exploitation d'une unité) × 5 ≥ le coût.
// Une société de plusieurs métiers : ce que coûte une unité de ce métier-là, sur ce site ou sur ses sites du même métier
function groupUnitCost(e, f) {
  const S = f.ucHist ? [f] : state.facilities.filter(x => x.co && state.enterprises[x.co] === e && x.type === f.type && !x.ruin); let c = 0, q = 0;
  for (const x of S) { const s = siteCostSummary(x); if (s && s.out > 1e-6) { c += s.variable + s.cost.idle; q += s.out; } } return q > 1e-6 ? c / q : null;
}
function growthPaysBack(e, f, cost, newSite = false) {
  const def = FACILITIES[f.type], lvl = f.level || 1, c = e.co ? groupUnitCost(e, f) : operatingUnitCost(e);
  if (c === null) return { ok: false, years: Infinity, why: 'pas encore de coût de revient' };
  const extraYear = 12 * (newSite ? siteOutputMonth(def)
    : siteOutputMonth(def, Object.fromEntries(Object.keys(def.max).map(q => [q, maxOf({ ...f, level: lvl + 1 }, q)]))) - siteOutputMonth(def, Object.fromEntries(Object.keys(def.max).map(q => [q, maxOf(f, q)]))));
  const gain = extraYear * (marketPrice(def.output) - c);
  return { ok: gain * GROWTH.paybackYears >= cost, years: gain > 0 ? cost / gain : Infinity, gain };
}
const paybackText = pb => pb.years === Infinity ? 'jamais (la marge est nulle ou négative)' : `en ${fmt(pb.years)} ans`;
// Coût de revient moyen des producteurs d'un bien (pondéré par la production) : complet, ou variable (une tonne de plus)
function avgUnitCost(g, variable = false) {
  let c = 0, q = 0;
  for (const e of sellersOf(g)) for (const x of e.ucHist || []) { c += variable ? (x.v ?? x.c) : x.c + (x.a || 0); q += x.q; }
  return q >= 1e-6 ? c / q : null;
}
// Fin de semaine : les comptes de la semaine de chaque producteur entrent dans son coût de revient ; chaque mois, un point de courbe
function producerCostsWeek() {
  siteFillWeek(); // le remplissage moyen des sites, qui décide des ouvertures et des agrandissements privés
  // Lot R10 : les salaires sans travail et l'amortissement de chaque producteur, tirés du compte de la semaine de ses sites
  const siteWk = new Map();
  for (const f of state.facilities) if (!f.ruin && f.wk) { const e = entOf(f), x = siteWk.get(e) || { idle: 0, amort: 0 }; x.idle += f.wk.idle || 0; x.amort += f.wk.amort || 0; siteWk.set(e, x); }
  for (const e of [...Object.values(state.enterprises), ...(state.firms || [])]) {
    e.soldHist8 = [e.soldWk || {}, ...(e.soldHist8 || [])].slice(0, STAFFING.ranchSalesWeeks); // les ventes des 8 dernières semaines (borne de l'effectif d'un ranch)
    e.soldHist = [e.soldWk || {}, ...(e.soldHist || [])].slice(0, STAFFING.salesWeeks); e.soldWk = {};
    const w = e.week; if (!w) continue;
    // Les autres biens du site (bétail du ranch, peaux de l'abattoir) comptent en équivalent du bien principal, à leur valeur : le coût de revient reste comparable à son prix
    const mainP = e.type && FACILITIES[e.type] ? marketPrice(FACILITIES[e.type].output) : 0, ex = mainP > 0 ? (w.extra || 0) / mainP : 0;
    const sw = siteWk.get(e) || { idle: 0, amort: 0 }, c = w.wages + w.inputs + w.transport + w.wear;
    e.ucHist = [{ c, v: c - sw.idle, a: sw.amort, q: w.output + ex, n: (e.normalWk ?? w.output) + ex }, ...(e.ucHist || [])].slice(0, DOMESTIC_PRICE.costWeeks);
    if (e.type && state.enterprises[e.type] === e) { // compte de résultat du mois (plAdd, sim_enterprises.js)
      plAdd(e, 'sales', w.sales); plAdd(e, 'wages', w.wages - sw.idle); plAdd(e, 'idle', sw.idle); plAdd(e, 'inputs', w.inputs);
      plAdd(e, 'transport', w.transport); plAdd(e, 'wear', w.wear); plAdd(e, 'amort', sw.amort); plAdd(e, 'output', w.output);
    }
    e.normalWk = 0;
    // Lot R10, partie 5 : une entreprise publique de production en perte complète (ventes moins charges et amortissement) compte ses semaines de perte et ses pertes de caisse
    if (e.type && state.enterprises[e.type] === e) {
      if (w.sales - c - sw.amort < 0 && sw.amort > 0) { e.lossWeeks = (e.lossWeeks || 0) + 1; e.lossCash = (e.lossCash || 0) + Math.max(0, c - w.sales); }
      else { e.lossWeeks = 0; e.lossCash = 0; }
    }
  }
  // Lot R10 : le compte de chaque site sur ses 8 dernières semaines (ce qu'il a produit, ce que cela a coûté, dont les salaires sans travail)
  for (const f of state.facilities) {
    if (f.ruin || !f.wk) continue;
    if (f.innerCost) { f.wk.innerIn = f.innerCost; delete f.innerCost; }
    f.ucHist = [f.wk, ...(f.ucHist || [])].slice(0, DOMESTIC_PRICE.costWeeks);
    f.catHist = [f.wk, ...(f.catHist || [])].slice(0, SITE_CATEGORIES.weeks);
    siteCategoriesWeek(f);
    f.wk = null;
  }
  if (gameDate().getUTCDate() <= 7) { staffAdjustMonth(); foremenMonth(); }
  if (gameDate().getUTCDate() <= 7) {
    const p = {}, c = {}, floor = {}, ceil = {};
    for (const g of Object.keys(state.prices || {})) {
      const I = (state.priceInfo || {})[g] || priceBand(g);
      p[g] = marketPrice(g); c[g] = avgUnitCost(g); floor[g] = I.floor; ceil[g] = I.ceil;
    }
    state.priceHist = [...(state.priceHist || []), { day: state.day, p, c, floor, ceil }].slice(-DOMESTIC_PRICE.histMonths - 1);
  }
}
// ================= Demande projetée des matériaux de construction (Spin V3, lot 2) =================
// Pour le calcaire, les briques, les outils, les planches et le bois brut, la demande de l'année qui vient part de l'année
// écoulée : ce que la construction et le logement en ont pris grandit comme la construction projetée (sa part du PIB appliquée
// au PIB projeté), les autres usages restent, les contrats d'export ajoutent leurs volumes. Le bois brut et les outils sont
// hybrides : leur indice a deux parts (construction, intrants), égales au départ, recalibrées tous les 5 ans.
// Relevé de chaque semaine, par bien : [construction et logement, intrants des sites (ateliers, usure), essais de la recherche, usage total]
function constructionRecord(gdp) {
  const C = CONSTRUCTION_DEMAND, P = (state.gdpViews || {}).products || {}, r = n => Math.round(n * 1e4) / 1e4, g = {};
  for (const k of C.goods) {
    const x = state.gw[k] || {};
    g[k] = [r((x.build || 0) + (x.housing || 0)), r(x.inputs || 0), r(x.research || 0), r((x.inputs || 0) + (x.state || 0) + (x.private || 0) + (x.households || 0) + (x.housing || 0))];
  }
  const yr = yearOfRecord({ day: state.day }), Y = state.constYears = state.constYears || {};
  if (!Y[yr] && yr - START.year >= C.recalYears) hybridRecal(yr); // premier relevé de l'année : recalibration glissante sur les 5 années précédentes (décision du 10 décembre)
  state.constHist = [...(state.constHist || []), { day: state.day, y: r(gdp.total), v: r(((P.construction || {}).total || 0) + ((P.housing || {}).total || 0)), g }].slice(-2 * C.weeks);
  const e = Y[yr] = Y[yr] || {};
  for (const k of C.hybrid) { const a = e[k] = e[k] || [0, 0]; a[0] = r(a[0] + g[k][0]); a[1] = r(a[1] + g[k][1] + g[k][2]); }
  for (const y of Object.keys(Y)) if (Number(y) < yr - C.recalYears) delete Y[y];
}
// Part de la construction dans l'indice d'un bien hybride (l'autre part : les intrants)
const hybridWeight = g => ((state.hybridW || {})[g] || {}).build ?? CONSTRUCTION_DEMAND.hybridBuildShare;
// Recalibration (1er janvier, tous les 5 ans) : la part de la construction dans l'usage hybride des années précédentes
function hybridRecal(yr) {
  const C = CONSTRUCTION_DEMAND, Y = state.constYears || {};
  const years = Object.keys(Y).map(Number).filter(y => y < yr && y >= yr - C.recalYears).sort((a, b) => a - b);
  if (!years.length) return;
  const span = years[0] === years[years.length - 1] ? String(years[0]) : `${years[0]}-${years[years.length - 1]}`;
  state.hybridW = state.hybridW || {};
  for (const g of C.hybrid) {
    const s = years.reduce((t, y) => { const a = (Y[y] || {})[g] || [0, 0]; return [t[0] + a[0], t[1] + a[1]]; }, [0, 0]);
    if (s[0] + s[1] < 1e-6) continue;
    const before = hybridWeight(g), w = s[0] / (s[0] + s[1]);
    state.hybridW[g] = { build: w, year: yr, from: years[0], to: years[years.length - 1] };
    addLog(`${GOODS[g].name} : l’indice de la demande projetée est recalibré sur ${span} : construction ${fmt(w * 100)} %, intrants ${fmt((1 - w) * 100)} % (avant : ${fmt(before * 100)} % et ${fmt((1 - before) * 100)} %).`);
  }
}
// Production annuelle des sites existants à leur effectif maximal (d'un exploitant, ou de tout le pays)
const fullStaff = f => Object.fromEntries(Object.keys(FACILITIES[f.type].max).map(q => [q, maxOf(f, q)]));
function capYear(g, e = null) {
  let s = 0;
  for (const f of state.facilities) {
    const def = FACILITIES[f.type];
    if (f.ruin || siteGood(f) !== g || (e && entOf(f) !== e)) continue;
    s += siteOutputMonth(def, fullStaff(f)) * 12;
  }
  return s;
}
// Besoin annuel d'un intrant au rythme d'aujourd'hui : ateliers à leur effectif voulu, usure des outils de tous les sites
function inputNeedYear(g) {
  let s = 0;
  for (const f of state.facilities) {
    if (f.ruin) continue;
    s += siteInputWeek(f, g) * WEEKS_PER_YEAR;
    if (g === 'tools') s += siteToolWearMonth(f, Object.values(f.wanted || {}).reduce((t, n) => t + n, 0)) * 12;
  }
  return s;
}
// Volumes exigés par les contrats d'export sur les douze mois qui viennent (préavis, montée en charge et fin comprises)
function exportNeedYear(g) {
  let s = 0;
  for (const c of state.contracts || []) if (c.good === g) for (let k = 0; k < 12; k++) { const d = state.day + k * 30.44; if (d < c.endDay) s += requiredVolume(c, d); }
  return s;
}
// Volumes que les accords commerciaux en vigueur nous laissent vendre (lignes d'achat plafonnées, hors de celles qu'un contrat ferme sert déjà), et ce que
// les contrats d'achat signés nous livreront, sur les douze mois qui viennent
const monthsLeft = end => clamp((end - state.day) / 30.44, 0, 12);
function accordNeedYear(g) {
  let s = 0;
  for (const a of activeAgreements()) for (const l of a.lines) if (l.good === g && l.side === 'buy' && l.monthly > 0 && l.price > 0 && routeOpen(a.country) && !(state.contracts || []).some(c => c.partner === a.country && c.good === g)) s += l.monthly * monthsLeft(a.endDay);
  return s;
}
function importPlanYear(g) { let s = 0; for (const k in state.suppliers || {}) { const x = (state.suppliers[k] || {})[g]; if (x && x.monthly > 0 && x.endDay > state.day) s += x.monthly * monthsLeft(x.endDay); } return s; }
// La croissance des habitants sur douze mois (bornée comme celle du PIB) : ce que les ménages prendront en plus
function popGrowth() {
  const C = CONSTRUCTION_DEMAND, H = state.history, n = H.length; if (n < C.minWeeks) return 0;
  const a = H[Math.max(0, n - 1 - WEEKS_PER_YEAR)], b = H[n - 1], years = Math.min(1, (n - 1) / WEEKS_PER_YEAR);
  return a.pop > 0 ? clamp(Math.pow(b.pop / a.pop, 1 / years) - 1, C.growthMin, C.growthMax) : 0;
}
function gdpGrowth() {
  const C = CONSTRUCTION_DEMAND, H = state.history.slice(-2 * WEEKS_PER_YEAR), last = H.slice(-WEEKS_PER_YEAR), prev = H.slice(0, -WEEKS_PER_YEAR), av = L => L.reduce((t, x) => t + (x.gdp || 0), 0) / Math.max(1, L.length);
  return prev.length >= C.minWeeks && av(prev) > 0 ? clamp(av(last) / av(prev) - 1, C.growthMin, C.growthMax) : 0;
}
// La projection d'un bien (null hors des matériaux de construction, ou avant un trimestre de relevés), gardée le temps d'un jour
let cdCache = null;
function constructionDemand(g) {
  if (!CONSTRUCTION_DEMAND.goods.includes(g)) return null;
  const key = `${state.day}|${(state.constHist || []).length}|${state.facilities.length}|${(state.contracts || []).length}`;
  if (!cdCache || cdCache.st !== state || cdCache.key !== key) cdCache = { st: state, key, map: {} };
  if (!(g in cdCache.map)) cdCache.map[g] = projectConstructionDemand(g);
  return cdCache.map[g];
}
function projectConstructionDemand(g) {
  const C = CONSTRUCTION_DEMAND, H = state.constHist || [], n = Math.min(C.weeks, H.length);
  if (n < C.minWeeks) return null;
  const last = H.slice(-n), prev = H.slice(0, H.length - n).slice(-C.weeks), ann = C.weeks / n;
  const sum = (xs, f) => xs.reduce((t, x) => t + f(x), 0), col = i => sum(last, x => ((x.g || {})[g] || [])[i] || 0) * ann;
  const Y = sum(last, x => x.y) * ann, V = sum(last, x => x.v) * ann;
  const Yp = prev.length >= C.minWeeks ? sum(prev, x => x.y) * C.weeks / prev.length : 0;
  const growth = Yp > 0 ? clamp(Y / Yp - 1, C.growthMin, C.growthMax) : 0;
  const idxC = 1 + growth; // construction projetée ÷ construction de l'année : (part du PIB × PIB projeté) ÷ (part du PIB × PIB)
  const c = col(0), ws = col(1), res = col(2), u = col(3);
  let i = 0, idxI = null, w = null, projI = null, idx = idxC, base = c;
  if (C.hybrid.includes(g)) { // bien hybride : deux parts, construction et intrants
    i = ws + res; projI = inputNeedYear(g) + res; w = hybridWeight(g);
    idxI = i > 1e-6 ? clamp(projI / i, C.inputIndexMin, C.inputIndexMax) : projI > 1e-6 ? C.inputIndexMax : 1;
    idx = w * idxC + (1 - w) * idxI; base = c + i;
  }
  const inOther = w === null ? Math.min(ws, Math.max(0, u - base)) : 0; // un bien non hybride : ses intrants d'atelier restent ; ce que prennent les ménages suit les habitants
  const other = Math.max(0, u - base), rest = (other - inOther) * (1 + popGrowth()), demand = inOther + rest + base * idx;
  const build = w === null ? base * idx : base * w * idxC, shop = w === null ? inOther : base * (1 - w) * idxI;
  const exportQ = exportNeedYear(g) + accordNeedYear(g), importQ = importPlanYear(g), total = Math.max(0, demand + exportQ - importQ), cap = capYear(g);
  return { g, weeks: n, Y, V, share: Y > 0 ? V / Y : 0, growth, Y2: Y * idxC, V2: V * idxC, idxC, c, i, ws, res, u, other, base, idxI, w, projI, idx,
    demand, build, shop, rest, exportQ, importQ, total, cap, cover: total > 1e-6 ? cap / total : cap > 1e-6 ? Infinity : null };
}
// ================= Perspective par bien (lot R10, partie 2) =================
// Une seule fonction dit où en est un bien : capacité installée, production, stock, demande attendue, couverture. Les règles (effectifs
// des sites, recommandations, signaux d'investissement privé) et les pages (Bilan par bien, fiche d'un site) la lisent ; aucune ne refait
// ses calculs. Les montants sont par mois, en unités du bien. Avec un producteur (e), `cover` est sa couverture à lui, en semaines.
const lazyProp = (o, k, f) => Object.defineProperty(o, k, { get() { const v = f(); Object.defineProperty(o, k, { value: v, enumerable: true }); return v; }, configurable: true, enumerable: true });
const FOOD_LIKE = ['food', 'fish', 'saltFish', 'meat', 'milk', 'dairy', 'palmOil'];
function goodOutlook(g, e = null) {
  const m = WEEKS_PER_MONTH, h = state.goodsHist || [], k = h.length ? m / h.length : 0;
  const flow = key => h.reduce((t, w) => t + ((w[g] || {})[key] || 0), 0) * k; // flux du mois : moyenne des dernières semaines
  const full = f => Object.fromEntries(Object.keys(FACILITIES[f.type].max).map(q => [q, maxOf(f, q)]));
  const o = { g, cap: 0, buy: 0, wsFull: 0, req: 0, stopped: 0, causes: {}, sellers: sellersOf(g) };
  // Capacité installée (sites à leur effectif maximal), sites à l'arrêt et leur cause, besoin des ateliers à pleine capacité
  for (const f of state.facilities) {
    if (f.ruin) continue;
    const def = FACILITIES[f.type];
    if (def.output === g) {
      o.cap += siteOutputMonth(def, full(f));
      if (!(f.lastOutput > 1e-9)) { o.stopped++; const why = ((f.blockers || [])[0] || 'sans ouvriers').split(/ : | \(/)[0]; o.causes[why] = (o.causes[why] || 0) + 1; }
    }
    if (isWorkshop(def) && inputsOf(def, f)[g]) o.wsFull += def.crewOutputMonth * crewsOf(def, full(f)) * inputsOf(def, f)[g];
  }
  for (const country in state.suppliers || {}) { const s = (state.suppliers[country] || {})[g]; if (s && s.endDay > state.day && s.monthly > 0) o.buy += s.monthly; }
  for (const c of state.contracts || []) if (c.good === g) o.req += requiredVolume(c);
  o.indep = flow('indep'); o.prod = flow('prod') + o.indep; o.cap += o.indep; // les indépendants : leur production réelle compte comme installée
  o.ws = flow('inputs'); o.sites = flow('state') + flow('private'); o.hh = flow('households') + flow('housing');
  o.trip = flow('trip'); // lot R5b : les vivres du bétail en voyage, mangés sur la route (consommation, hors du pays sans paiement à l'arrivée)
  o.impS = flow('importState'); o.impP = flow('importPrivate'); o.exp = flow('export');
  o.demand = Math.max(o.ws, o.wsFull) + o.sites + o.hh + o.trip + o.req; o.gap = o.prod + o.buy - o.demand;
  // Stock des producteurs (invendus) et ventes lissées sur 4 semaines
  o.stock = o.sellers.reduce((t, x) => t + Math.max(0, x.unsold[g] || 0), 0);
  o.salesWeek = o.sellers.reduce((t, x) => t + avgWeeklySales(x, g), 0);
  // Composantes de la demande, lues à la demande (certaines coûtent une boucle)
  lazyProp(o, 'construction', () => constructionDemand(g)); // projection d'un matériau de construction (ou null)
  lazyProp(o, 'exportUnmet', () => exportDemandMonth(g));   // { q, v } : demande d'exportation non servie, par mois
  lazyProp(o, 'exportPeak', () => exportPeakAhead(g));      // volume mensuel le plus haut des contrats d'export à venir
  lazyProp(o, 'marketUnmet', () => marketUnmetMonthlyValue(g)); // demande des ménages non servie sur les marchés, en valeur par mois
  lazyProp(o, 'foodForecast', () => FOOD_LIKE.includes(g) ? Math.max(0, o.expected - (o.prod - o.indep) - commercialStock(g) / PRIVATE.stockHorizonMonths) * marketPrice(g) : 0); // vivres, poisson, viande… : la prévision moins ce que les sites produisent et le stock, en valeur
  // La famine est une demande de vivres de plus : ce que les ménages n'ont pas pu manger, par mois
  lazyProp(o, 'famine', () => { const hh = state.hh; return g === 'food' && hh && hh.needT > 0 && hh.coverage < 1 ? qOf('food', (1 - hh.coverage) * hh.needT) * m : 0; });
  // LA PRÉVISION (23 décembre 2026, décision de l'auteur) : une seule définition pour tous les biens, que lisent les effectifs des sites, les investisseurs,
  // l'État et les pages. Par mois, en moyenne sur les douze mois qui viennent :
  //   ménages (ce qu'ils consomment, avec la croissance des habitants, et ce qu'ils n'ont pas trouvé) + ateliers (à leur rythme plein)
  //   + chantiers, camps et services (avec la croissance du PIB) + contrats d'export signés = la demande ;
  //   moins les contrats d'achat signés et ce que récoltent les indépendants = ce que les sites du pays ont à fournir (`need`, `expected`).
  lazyProp(o, 'forecast', () => {
    const cd = o.construction, gp = popGrowth() / 2, F = { gp: popGrowth(), gy: gdpGrowth(), unmet: 0 };
    if (cd) { F.sites = cd.build / 12; F.ws = cd.shop / 12; F.hh = cd.rest / 12; F.exp = cd.exportQ / 12; F.imp = cd.importQ / 12; }
    else {
      F.unmet = (marketRetail(g) > 0 ? o.marketUnmet / marketRetail(g) : 0);
      if (g === 'food') F.unmet = Math.max(F.unmet, o.famine); // la faim et l'étal vide disent la même demande
      F.hh = o.hh * (1 + gp) + F.unmet; F.ws = Math.max(o.ws, o.wsFull); F.sites = (o.sites + o.trip) * (1 + F.gy / 2);
      F.exp = (exportNeedYear(g) + accordNeedYear(g)) / 12; F.imp = importPlanYear(g) / 12;
    }
    F.indep = o.indep; F.total = F.hh + F.ws + F.sites + F.exp; F.need = Math.max(0, F.total - F.imp - F.indep);
    return F;
  });
  lazyProp(o, 'expected', () => o.forecast.need);
  // Couverture de la production du pays : stock des producteurs ÷ demande attendue par semaine (null : rien à couvrir)
  lazyProp(o, 'coverCountry', () => { const w = o.expected / m; return w > 1e-6 ? o.stock / w : o.stock > 1e-6 ? Infinity : null; });
  // Couverture d'un producteur, en semaines (patch 2, lot 6) : invendus ÷ ventes lissées ; pour un matériau de construction, invendus ÷ ventes attendues
  // (la demande projetée, à proportion de ses capacités dans celles du pays). null : ni stock ni ventes
  if (e) {
    const u = Math.max(0, e.unsold[g] || 0), s = avgWeeklySales(e, g);
    o.coverSales = s > 1e-6 ? u / s : u > 1e-6 ? Infinity : null;
    const cd = o.construction;
    let cc;
    if (cd && cd.cap > 1e-6) { const exp = cd.total / WEEKS_PER_YEAR * capYear(g, e) / cd.cap; cc = exp > 1e-6 ? u / exp : u > 1e-6 ? Infinity : undefined; }
    o.cover = cc ?? o.coverSales;
  }
  return o;
}
const coverPct = c => c === null || c === undefined ? '—' : c === Infinity ? 'pas de demande' : fmt(c * 100) + ' %';
// Commande spéciale proposée en cas de sur-demande : trois mois du manque, moins le stock du pays et ce qui est déjà en mer
function specialOrderQty(g) {
  const C = CONSTRUCTION_DEMAND, d = constructionDemand(g);
  if (!d || !(d.cover < C.coverLow) || GOODS[g].localOnly || !GOODS[g].importPrice) return 0;
  const sea = state.ships.filter(s => s.good === g && s.owner !== 'private' && !s.forTraders).reduce((t, s) => t + s.qty, 0);
  return Math.max(0, Math.ceil(C.orderMonths * (d.total - d.cap) / 12 - physicalStock(g) - sea));
}
// Le lien qui prépare la commande spéciale (Commerce › Importations), bien et quantité déjà remplis
const specialOrderGo = (g, q) => ({ action: 'sp-preset', id: 'commerce', sec: 'Importations', good: g, qty: q });
