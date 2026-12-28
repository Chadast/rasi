'use strict';
// Rasi – les centrales de la bourse (lot V4A-1c) : la centrale d'achat public (une, nationale, entrepôt à la capitale), la centrale d'export
// (la Société nationale, rôle d'exportation, un point de réception par port), et les centrales d'achat de ville (lot V4-CV : une par marché, les commerçants lui passent leurs ordres).
// Une centrale est un acheteur de la bourse comme un établissement : un « site » à numéro négatif (state.centrales.sites) qui publie ses demandes,
// signe des contrats, paie à l'arrivée et possède ce qui est arrivé (site.paid), avec une caisse à elle (state.centrales.accts) que le Trésor avance
// chaque mois. Ce qu'elle possède n'est pas dans l'invendu d'un producteur ni dans le stock de la Société : boursePaidStock le compte.

const centralState = () => state.centrales || (state.centrales = { accts: {}, sites: [] });
const centralSites = () => state.centrales ? state.centrales.sites : [];
const siteById = id => id < 0 ? centralSites().find(s => s.id === id) || null : byId(state.facilities, id);
const centralAcctOf = z => centralState().accts[z.acct];
function centralAcct(key, name) {
  const C = centralState();
  return C.accts[key] || (C.accts[key] = { name, cash: 0, advance: 0, unsold: {}, week: emptyAccounts(), cum: emptyAccounts(), advMonth: -1, advanced: 0 });
}
// Le site d'une centrale en un dépôt (créé à la première demande) ; sa position suit son dépôt
function centralSite(id, kind, acct, name, depot) {
  const C = centralState();
  let z = C.sites.find(s => s.id === id);
  if (!z) { z = { id, kind, acct, name, depotId: depot.id, x: depot.x, y: depot.y, paid: {}, paidCost: {}, out: {}, specs: [], bids: {} }; C.sites.push(z); centralAcct(acct, name); }
  if (z.depotId !== depot.id) { // lot V4E : son entrepôt a changé (le premier entrepôt de la capitale vient d'être bâti) : ce qu'elle possédait au port part par ses charrettes
    const old = depotById(z.depotId);
    if (old) for (const g in z.paid) {
      const q = lotDown(g, Math.min(z.paid[g] || 0, Math.max(0, (old.stock[g] || 0) - promisedFrom(old, g))));
      if (q >= 0.01 && !GOODS[g].well) state.transports.push({ id: state.nextId++, good: g, qty: q, total: q, from: old.id, to: depot.id, project: null, facility: null, payer: z.acct, blocked: null });
    }
  }
  z.depotId = depot.id; z.x = depot.x; z.y = depot.y;
  return z;
}
const ownedBy = (z, g) => Math.max(0, z.paid[g] || 0) + Math.max(0, z.out[g] || 0);
const centralPaidStock = g => centralSites().reduce((t, z) => t + ownedBy(z, g), 0);
const capSite = () => centralSites().find(s => s.kind === 'cap') || null;
// Lot V4A-1b-chantiers (refait) : chaque chantier en cours (public, de district ou privé) est un acheteur de la bourse à son dépôt, avec son site, son numéro et sa propre caisse
const chantierSiteOf = p => centralSites().find(s => s.kind === 'build' && s.project === p.id) || null;
// L'entrepôt de la capitale (le dépôt le plus proche du débarquement qui est un entrepôt), sinon le dépôt du port
// Lot V4E : son entrepôt est celui que le jeu lui a attribué (le premier bâti à la capitale) ; sans lui, le port en transit
function capitalDepot() {
  return state.depots.find(d => d.warehouse && !d.demolished && d.owner === 'cap') || portDepot();
}

// ---------- Les entrepôts de départ (lot V4E-2) ----------
// Les vestiges de l'ancienne base arrière militaire : dès le premier jour, l'entrepôt du port a 5 niveaux (le port et 4 annexes) et chaque centrale active
// (achat public, export) et la Société de distribution ont un entrepôt déjà bâti, à leur nom (pas pour la centrale de ville). L'entrepôt de la centrale
// d'export reçoit les points de réception de ses contrats (exportSpecs) et charge sur le quai du port le plus proche (loadPoints).
const START_DOCK_ANNEXES = 4;
const expWarehouses = () => state.depots.filter(d => d.warehouse && !d.demolished && d.owner === 'exp');
const expDepotFor = at => at && byDistanceFrom(at, expWarehouses())[0] || at; // le point de réception d'un port : l'entrepôt de la centrale
function foundStartWarehouses() {
  if (!state.snd || !state.depots.length) return [];
  const port = portDepot(), made = [];
  if (port && !port.startDocks) { port.startDocks = true; if (!(port.annexes > 0)) { port.annexes = START_DOCK_ANNEXES; made.push('docks'); } }
  const taken = new Set(), has = o => o === 'snd' ? sndHasWarehouse() : state.depots.some(d => d.warehouse && !d.demolished && d.owner === o);
  for (const o of ['cap', 'exp', 'snd']) {
    if (has(o)) continue;
    let c = null;
    for (let i = 0; i < 20 && !c; i++) { const x = planCell('warehouse', taken, cellOf(port)); if (!x) break; taken.add('warehouse:' + x.x + ':' + x.y); if (!depotAt(x)) c = x; }
    if (!c) continue;
    const n = state.depots.filter(w => w.warehouse && w.x === c.x && w.y === c.y).length;
    state.depots.push({ id: state.nextId++, name: `Entrepôt ${dePlace(c, n ? ' ' + (n + 1) : '')}`, x: c.x, y: c.y, stock: {}, warehouse: true, reserve: {}, capacity: WAREHOUSE.capacityT, carts: 0, owner: o });
    made.push(o);
  }
  return made;
}
// Les points de chargement d'un export par mer : les ports, et l'entrepôt de la centrale (il charge sur le quai du port le plus proche)
const loadPoints = ports => [...ports, ...expWarehouses().filter(d => !ports.includes(d))];
// le quai d'un entrepôt de la centrale est celui du port le plus proche parmi ceux du chargement
const quayOf = (d, docks) => d.owner === 'exp' ? (byDistanceFrom(d, docks && docks.length ? docks : allPorts().map(P => depotById(P.depotId)))[0] || d).id : d.id;

// ---------- Les demandes de la semaine ----------
// Centrale d'achat public : la somme, par bien, de ce que les bâtiments publics attendent dans leurs dépôts (stockTargets de la semaine passée)
function capSpecs() {
  const z = centralSite(-1, 'cap', 'cap', CENTRALES.capName, capitalDepot());
  const T = {};
  for (const t of state.capTargets || []) if (GOODS[t.good] && !GOODS[t.good].well && !GOODS[t.good].fleet) {
    // La centrale ne demande que ce qui manque : la cible de chaque dépôt (camp, atelier) moins ce qu'il a et ce qui arrive
    const d = depotById(t.depotId);
    T[t.good] = (T[t.good] || 0) + (d ? Math.max(0, t.qty - (d.stock[t.good] || 0) - incomingTo(d, t.good)) : t.qty);
  }
  const zd = depotById(z.depotId);
  for (const g in T) T[g] = Math.max(0, T[g] - ownedBy(z, g) - (zd ? incomingTo(zd, g) : 0)); // moins ce que la centrale détient déjà (en entrepôt ou en route)
  z.specs = Object.entries(T).filter(([, q]) => q > 0.05).map(([g, q]) => ({ g, flowMonthly: q, T: q, kind: 'inputs' }));
  z.bids = {}; // son prix maximal se fixe à la bourse comme celui de tout acheteur (bidPrice, V4A-1p) : départ le double du prix du bien, borne la parité import
}
// Les chantiers : un site par chantier en cours, au dépôt du chantier. Il demande, matériau par matériau, de quoi couvrir les LOGISTICS.lotCoverWeeks prochaines semaines
// de son calendrier (chantierWant), moins ce qu'il a déjà sur place et en route. Un chantier suspendu ne demande rien. Un chantier de district ou privé ne signe pas plus que sa caisse ;
// l'État est tenu par le plafond des Travaux publics (le chantier se suspend, sim_finance.js). Le prix maximal de chacun se fixe à la bourse (bidPrice) : borne la parité import.
function chantierSpecs() {
  for (const p of state.projects) {
    if (p.status !== 'active' || p.type === 'road' || !p.depotId || !p.materials) continue;
    const d = depotById(p.depotId);
    if (!d) continue;
    const z = centralSite(-(30000000 + p.id), 'build', 'build:' + p.id, 'Chantier ' + p.name, d);
    z.project = p.id; z.specs = []; z.bids = {};
    if (p.hold) continue;
    const T = {};
    for (const m in p.materials) {
      if (!(p.materials[m] > 0) || !GOODS[m] || GOODS[m].well || GOODS[m].fleet) continue;
      // Les machines : un appel d'offres du chantier aux Ateliers et Chantiers (contrat de machinerie), jamais la bourse ni l'importation
      if (m === 'machines') { // une commande par machine (amélioration), pour ce qui n'est ni livré ni commandé
        if (!ateliers().length) continue;
        for (const [k, n] of Object.entries(projectMachines(p))) {
          const done = (state.orders || []).filter(o => o.client === 'proj:' + p.id && o.product === 'm:' + k).reduce((t, o) => t + (o.status === 'open' ? o.qty : o.done), 0);
          if (n - done >= 1) placeOrder('proj:' + p.id, 'm:' + k, n - done, 8);
        }
        continue; }
      let q = Math.max(0, chantierWant(p, m) - ownedBy(z, m) - contractIncoming(z, m)); // ce que le chantier possède
      if (p.btp && q > 0) q *= 1 - worksCover(p, m); // la part que l'entreprise de travaux a en stock, ou en mer
      if (m === 'tools' && p.techKey) q = Math.min(q, Math.ceil(p.materials.tools / 8)); // une modernisation achète ses outils peu à peu, sur 8 semaines (décision du 10 décembre) : une vague de modernisations ne vide plus le stock en une semaine (pas tout le stock du dépôt, qu'il partage avec d'autres) et ce qui arrive pour lui
      if (q > 0.001) T[m] = Math.max(q, 0.06); // lot V4-B6 : le dernier reste d'un matériau (moins de 0,05) se demande quand même : sinon le chantier restait à 99,8 % pendant des mois
    }
    // Lot V4-B3 : les vivres du camp s'achètent à la bourse comme les matériaux, par le chantier (plus de centrale d'achat public ni d'achat de repli)
    if (p.camp && p.camp.status === 'active') for (const [g, rate] of campNeeds(p)) {
      if (!GOODS[g] || GOODS[g].well) continue;
      const q = Math.max(0, maxWorkers(p) * rate * (CAMP.bufferWeeks + 1) - Math.min(d.stock[g] || 0, ownedBy(z, g)) - incomingTo(d, g));
      if (q > 0.05) T[g] = (T[g] || 0) + q;
    }
    const value = Object.entries(T).reduce((t, [g, q]) => t + q * marketPrice(g), 0);
    const cash = p.btp ? btpShare(p) : p.agency ? agencyShare(p) : p.district ? (districtById(p.district) || { cash: 0 }).cash : p.private ? (firmById(p.firmId) || { cash: 0 }).cash : Infinity; // ce que son financement couvre
    const k = value > 0 && cash < value ? Math.max(0, cash) / value : 1;
    z.specs = Object.entries(T).filter(([, q]) => q * k > 0.05).map(([g, q]) => ({ g, flowMonthly: q * k, T: q * k, kind: 'inputs' }));
  }
}
// Un chantier fini ou abandonné rend ses marchandises (déjà payées, elles restent au dépôt) et ferme son site quand plus aucun contrat ne l'attend
// Flux réels (8 décembre 2026) : un chantier en pause ou en file garde ce qu'il a payé ; un chantier fini rend son reliquat : la Société le
// rachète à son coût (au plus le prix du marché) et l'argent revient au propriétaire du chantier (refundProject). Avant, le reliquat perdait
// son propriétaire et le rapprochement des stocks le donnait à la Société sans paiement.
function chantiersRelease() {
  const C = centralState();
  C.sites = C.sites.filter(z => {
    if (z.kind !== 'build') return true;
    const p = projectById(z.project);
    if (p && ['active', 'queued', 'planned', 'paused', 'stopped'].includes(p.status)) return true;
    const d = depotById(z.depotId);
    for (const g in z.paid) {
      const q = Math.min(Math.max(0, z.paid[g] || 0), d ? Math.max(0, d.stock[g] || 0) : 0);
      if (!(q > 1e-6) || !p || p.ownerPay === 'snd') continue; // la Société, propriétaire du chantier, garde son reliquat sans se payer elle-même
      const unit = Math.min(marketPrice(g), z.paid[g] > 1e-9 ? (z.paidCost[g] || 0) / z.paid[g] : marketPrice(g)), amount = q * unit;
      state.snd.cash -= amount; sndReceive(g, q, unit); txn(state.snd, 'buy', -amount, g, q, 'reliquat de chantier');
      refundProject(p, amount);
    }
    z.paid = {}; z.paidCost = {}; z.out = {}; z.specs = [];
    const a = C.accts[z.acct];
    if (activeContracts().some(c => c.siteTo === z.id) || (a && (a.advance > 0 || a.cash < -1e-6))) return true;
    if (a && a.cash > 1e-9) { if (p) refundProject(p, a.cash); else flow('stateBuys', -a.cash); a.cash = 0; } // ce que la caisse du chantier a reçu (pénalités de retard des fournisseurs) revient à son propriétaire avant qu'elle ferme
    delete C.accts[z.acct];
    return false;
  });
}
// Centrale d'export : pour chaque contrat ou accord en vigueur, un débit mensuel demandé au port d'où part le bien ; le prix maximal est le prix de
// vente moins sa marge de 2 % ; un contrat que ce prix, transport retiré, n'attire aucun vendeur reste sans preneur (écran Bourse)
function exportSpecs() {
  const want = new Map(), seen = new Set();
  const addX = (depot, g, flow, bid) => {
    if (!depot || !(flow > 0.01)) return;
    const k = depot.id + '|' + g, w = want.get(k) || { depot, g, flow: 0, val: 0 };
    w.flow += flow; w.val += flow * bid; want.set(k, w);
  };
  for (const c of state.contracts) {
    if (c.endDay <= state.day) continue;
    const sea = ROUTES[c.partner].mode !== 'land', at = sea ? expDepotFor(exportPort(c.good, c.monthly)) : borderDepot(c.partner);
    const price = c.price ?? exportPrice(c.good, c.partner);
    if (!at || !(price > 0)) continue;
    addX(at, c.good, c.monthly, price * (1 - CENTRALES.exportMargin)); // prix du contrat moins la marge ; le transport jusqu'au port se retranche à l'appariement
    const tf = tripFoodPerHead(c.good, c.partner);
    if (tf > 0) addX(at, 'food', c.monthly * tf, marketPrice('food') * BOURSE.publicBidFactor);
  }
  for (const x of agreementSales()) {
    const g = x.good, at = x.sea ? expDepotFor(exportPort(g, Number.isFinite(x.left) ? x.left : 1)) : borderDepot(x.a.country);
    if (!at) continue;
    const quay = x.sea ? exportPorts(g).reduce((t, d) => t + quayCapacity(portOf(d.id)), 0) * WEEKS_PER_MONTH / Math.max(1e-9, GOODS[g].tons) : Infinity;
    const flow = Math.min(Number.isFinite(x.left) ? x.left : Infinity, quay, localOutput(g) * WEEKS_PER_MONTH + exportableStock(g, x.price));
    if (!(flow > 0.5)) continue;
    addX(at, g, flow, x.price * (1 - CENTRALES.exportMargin));
    const tf = tripFoodPerHead(g, x.a.country);
    if (tf > 0) addX(at, 'food', flow * tf, marketPrice('food') * BOURSE.publicBidFactor);
  }
  for (const z of centralSites()) if (z.kind === 'exp') { z.specs = []; z.bids = {}; }
  for (const w of want.values()) {
    const z = centralSite(-10000000 - w.depot.id, 'exp', 'exp', CENTRALES.expName, w.depot);
    z.specs.push({ g: w.g, flowMonthly: w.flow, T: w.flow / WEEKS_PER_MONTH * CENTRALES.exportBufferWeeks, kind: 'inputs' });
    z.bids[w.g] = w.val / w.flow; seen.add(z);
  }
}
// Appelée par bourseWeek, avant les annonces : les demandes de chaque centrale
function centralsPrepare() {
  if (!state.snd) return;
  capSpecs();
  chantierSpecs();
  exportSpecs();
  villeSpecs();
  reserveSpecs();
  sntSpecs();
  houseSpecs(); // ce que les maisons de commerce achètent pour leur pays
}
// La Société des charrettes achète elle-même, à la bourse, les carrosses et les bœufs de son parc (13 décembre 2026 : une société qui
// livre un service achète elle-même ce qui étend sa capacité). Son site d'acheteur est à l'entrepôt de son premier parc ; ses achats
// se paient sur sa caisse à l'arrivée (centralCover). Elle ne demande que ce que sa caisse couvre en gardant un mois de salaires.
// Un site d'acheteur par parc (dépôts répartis) ; sans parc, le premier attend à la capitale
function sntSite(k = sntParks()[0]) {
  const i = Math.max(0, k ? sntParks().indexOf(k) : 0), d = (k && depotById(k.depotId)) || capitalDepot();
  return centralSite(-80000000 - i, 'snt', 'snt', NATIONAL_TRANSPORT.name, d);
}
function sntSpecs() {
  if (!state.snt) return;
  const T = state.snt, W = state.sntWants || {};
  let left = Math.max(0, T.cash - TRANSPORT.driverWageMonth * NATIONAL_TRANSPORT.keepMonths * Math.max(1, T.busyCarts || 0));
  const parks = sntParks();
  for (const k of parks.length ? parks : [null]) {
    const z = sntSite(k || undefined), zd = depotById(z.depotId);
    z.specs = []; z.bids = {};
    const want = { ...(k ? W[k.id] || {} : {}) };
    // Les vivres de ses bœufs, au premier site : trois semaines de rations (14 décembre 2026)
    if (z.id === -80000000) want.food = totalCarts() * CART_REAL.oxPerCart * CART_REAL.rationSacsMonth / WEEKS_PER_MONTH * 3;
    for (const [g, q0] of Object.entries(want)) {
      let q = Math.max(0, q0 - ownedBy(z, g) - contractIncoming(z, g));
      const v = q * marketPrice(g); if (v > left) q = left / Math.max(1e-9, marketPrice(g)); left -= q * marketPrice(g);
      if (q > 0.05) z.specs.push({ g, flowMonthly: q, T: q, kind: 'inputs' });
    }
  }
}
// Les demandes des centrales entrent dans les annonces de la bourse (même forme que celles d'un établissement)
function centralDemands(bourses, used, demands) {
  for (const z of centralSites()) {
    const d = depotById(z.depotId);
    if (!d) continue;
    const bx = bourseOfCell(cellOf(z));
    if (!bourses.has(bx.key)) bourses.set(bx.key, bx);
    for (const s of z.specs || []) {
      const price = bidPrice(z, s.g);
      const a = newAnnonce('demand', { actor: 'cen:' + z.kind, site: z.id, good: s.g, flowMonthly: s.flowMonthly, price, kind: s.kind, week: state.week });
      a.res = Math.max(0, s.flowMonthly - (used.get(z.id + '|' + s.g + '|d') || 0)); a.b = bx; a.f = z; a.depot = d; a.full = s.flowMonthly;
      if (!z.house) { const w = weekOfBourse(bx.B, s.g); w.demandQ += s.flowMonthly; if (z.kind === 'exp') w.expQ = (w.expQ || 0) + s.flowMonthly; }
      demands.push(a);
    }
  }
}
// Le Trésor avance à une centrale ce qui manque à sa caisse : un achat payé à l'arrivée au-delà de ce qu'elle a la met à découvert, couvert chaque semaine
// par une avance (jamais plus que ce qu'elle a vraiment payé) que ses ventes remboursent
function centralCover() {
  for (const k in centralState().accts) {
    const e = centralState().accts[k];
    if (!(e.cash < 0)) continue;
    const need = -e.cash;
    // Un chantier paie ses achats à l'arrivée, sur son propre financement (l'État, la caisse du district, la société) : jamais d'avance du Trésor
    const bz = k.startsWith('build:') ? centralSites().find(z => z.acct === k) : null, bp = bz && projectById(bz.project);
    if (k === 'snt') { const T = state.snt; T.cash -= need; txn(T, 'buy', -need, '', 0, 'centrale des charretiers'); T.cum.parcBuys = (T.cum.parcBuys || 0) + need; e.cash = 0; continue; } // (le compte de résultat les prend quand ils servent : au parc, ou mangés)
    if (k === 'stf' || k.startsWith('rail:') || k.startsWith('boat:')) { const A = transportOwner(k); if (A) { A.cash -= need; e.cash = 0; continue; } } // une compagnie de transport paie ses achats sur sa caisse // la Société des charrettes paie ses carrosses et ses bœufs sur sa caisse
    if (houseCountry(k)) { const h = houseOf(houseCountry(k)); if (h) houseMoney(h, need); continue; } // une maison de commerce à découvert : son pays lui envoie de l'argent
    if (k === 'etat') { flow('reserveSales', -need); e.cash = 0; continue; } // le charroi de ses commandes : le Trésor
    if (k === 'reserve') { flow('stateBuys', need); noteAnnualCapSpend('reserve', need, 'Achats à la bourse'); e.cash = 0; continue; } // lot V4-B5 : un achat de la réserve est une dépense en capital du Trésor
    if (bp) { payProject(bp, need); siteSpent(bp, need); if (!selfBuilt(bp)) noteWorksSpend(need, bp.ministry, false, bp); e.cash = 0; continue; }
    if (!(e.advance > 0)) addLog(`Le Trésor avance à la ${e.name.toLowerCase()} ce que ses achats ont dépassé de sa caisse (${fmt(need)}). L’avance se rembourse sur ses ventes.`);
    e.cash = 0; txn(e, 'advance', need, '', 0, 'Trésor'); e.advance = (e.advance || 0) + need; e.advanced = (e.advanced || 0) + need;
    state.pendingAdvances = (state.pendingAdvances || 0) + need; flow('inputAdvances', need);
  }
}

// Lot V4-B6 : ce qu'un site acheteur a payé à la bourse se consomme sur place, sans rien payer de plus (le chantier, le district) ; rend ce qui a été consommé
function siteUse(z, g, q) {
  const have = z ? ownedBy(z, g) : 0, own = Math.min(q, have);
  if (own <= 1e-9) return 0;
  const fromOut = Math.min(own, Math.max(0, z.out[g] || 0));
  z.paidCost[g] = Math.max(0, (z.paidCost[g] || 0) * (1 - own / have)); z.out[g] = (z.out[g] || 0) - fromOut; z.paid[g] = Math.max(0, (z.paid[g] || 0) - (own - fromOut));
  return own;
}
// Un achat public (camps de la défense, essais de la recherche, savon des dispensaires, abris de quai, ration des bœufs) : le bâtiment prend dans son dépôt ce que la centrale
// d'achat public y a livré (acheté à la bourse), et la lui paie à son prix de revient ; sans livraison, il n'a rien. Rend { got, paid } ; le stock du dépôt est diminué.
function publicTake(w, g, need) {
  const z = capSite();
  if (!z || !(need > 1e-9)) return { got: 0, paid: 0 };
  const own = w.id === z.depotId ? Math.max(0, z.paid[g] || 0) : 0; // freeStock écarte ce que la centrale possède : ici, c'est justement ce qu'elle donne (24 décembre 2026 : les dispensaires restaient sans savon)
  const k = Math.min(need, Math.max(0, w.stock[g] || 0), Math.max(0, freeStock(w, g)) + own, Math.max(0, z.out[g] || 0) + own);
  if (!(k > 1e-9)) return { got: 0, paid: 0 };
  const r = capSell(g, k);
  w.stock[g] = Math.max(0, (w.stock[g] || 0) - r.q);
  return { got: r.q, paid: r.paid };
}

// ---------- Ce que la centrale d'achat public vend ----------
// Un bâtiment public consomme un bien que la centrale possède (chez lui ou à la capitale) : il le paie au prix de revient de la centrale
function capSell(g, qty) {
  const z = capSite();
  if (!z || !(qty > 0)) return { q: 0, paid: 0 };
  const have = ownedBy(z, g);
  if (have <= 1e-9) return { q: 0, paid: 0 };
  const q = Math.min(qty, have), cost = z.paidCost[g] || 0, amount = cost * q / have;
  const fromOut = Math.min(q, Math.max(0, z.out[g] || 0));
  z.out[g] = (z.out[g] || 0) - fromOut; z.paid[g] = Math.max(0, (z.paid[g] || 0) - (q - fromOut));
  z.paidCost[g] = Math.max(0, cost - amount);
  entSale(centralAcctOf(z), amount);
  return { q, paid: amount };
}

// ---------- Les centrales d'achat de ville (lot V4-CV) ----------
// Une par marché qui a des commerçants (une entité publique rattachée à la ville), avec une caisse commune à toutes. Les commerçants lui passent leurs ordres (merchantWeek) et
// elle leur livre clés en main, au coût rendu (prix de la bourse, transport, commission) plus 2 %. Elle achète à la bourse de quoi servir ces ordres et tenir un mois de ventes
// (le stock obligatoire du district), sur la demande estimée : la moyenne des 4 dernières semaines de ventes et de ruptures de ses commerçants. Ce que la bourse ne lui
// donne pas, la Société de distribution l'offre à la bourse (elle importe pour son stock) : la centrale n'achète qu'à la bourse. Son entrepôt est dans sa case ; la première ville
// (la capitale) a le sien dès le premier jour, déjà bâti ; une autre ville qui n'en a pas passe par l'entrepôt de centrale de ville le plus proche, sinon par celui de la capitale.
const villeSites = () => centralSites().filter(z => z.kind === 'ville');
const villeSiteOf = m => villeSites().find(z => z.market === m.key) || null;
const villeWarehouses = () => state.depots.filter(d => d.warehouse && !d.demolished && d.owner === 'ville');
function villeDepotFor(m) {
  const c = marketCell(m), here = villeWarehouses().find(d => d.x === c.x && d.y === c.y);
  if (here) return here;
  if (!villeWarehouses().length && state.depots.length && (isCapital(c) || !Object.values(state.markets).some(k => isCapital(marketCell(k))))) { // la première ville : l'entrepôt de la base arrière
    const n = state.depots.filter(w => w.warehouse && w.x === c.x && w.y === c.y).length, d = { id: state.nextId++, name: `Entrepôt ${dePlace(c, n ? ' ' + (n + 1) : '')}`, x: c.x, y: c.y, stock: {}, warehouse: true, reserve: {}, capacity: WAREHOUSE.capacityT, level: WAREHOUSE_EXPAND.maxLevel, carts: 0, owner: 'ville' }; // l'entrepôt de la base arrière : bâti à 10 niveaux
    state.depots.push(d);
    return d;
  }
  return byDistanceFrom(c, villeWarehouses())[0] || capitalDepot();
}
const villeGoods = m => [...new Set(merchantsWithPlace(m).flatMap(x => MERCHANTS.specialties[x.specialty]))];
// Le prix d'un bien chez la centrale : son coût rendu moyen plus 2 % (à défaut de stock, le prix du marché plus 2 %)
const villeUnitPrice = (z, g) => { const have = z ? Math.max(0, z.paid[g] || 0) : 0; return ((have > 1e-9 && z.paidCost[g] > 0 ? z.paidCost[g] / have : marketPrice(g)) * (1 + CENTRALES.villeMargin)); };
// Une centrale de ville sans entrepôt dans sa case en fait bâtir un (sur la caisse de la centrale, que le Trésor avance si elle est à découvert) ; elle passe par le plus proche en attendant
function ensureVilleWarehouse(m) {
  const c = marketCell(m);
  if (villeWarehouses().some(d => d.x === c.x && d.y === c.y)) return;
  if (state.projects.some(p => p.warehouseOwner === 'ville' && p.x === c.x && p.y === c.y && ['draft', 'planned', 'queued', 'active'].includes(p.status))) return;
  if (m.whTryDay !== undefined && state.day - m.whTryDay < 28) return; // un chantier refusé (case, ministère) se retente tous les mois
  m.whTryDay = state.day;
  const tpl = PROJECTS.warehouse;
  const p = newProjectRecord({ type: 'warehouse', name: `${tpl.name} : ${marketName(m)}`, ministry: tpl.ministry, x: c.x, y: c.y,
    materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), ownerPay: 'ville', warehouseOwner: 'ville' });
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return; }
  addLog(`La centrale de ville de ${marketName(m)} fait bâtir son entrepôt (sur sa caisse).`);
}
// Le compte qui paie ce qu'un propriétaire fait bâtir : une centrale ('cap', 'exp', 'ville', 'reserve'), la Société ('snd') ou l'autorité d'un port ('port:<dépôt>').
// Sa caisse paie ; à découvert, sa tutelle avance (le Trésor : centralCover, ou l'avance de la Société), remboursée sur ses recettes
const ownerAcctOf = key => key.startsWith('river:') ? riverAcct(depotById(Number(key.slice(6))) || { id: Number(key.slice(6)) }) : key.startsWith('port:') ? portAcct(allPorts().find(P => P.depotId === Number(key.slice(5))) || { depotId: Number(key.slice(5)) })
  : centralAcct(key, { cap: CENTRALES.capName, exp: CENTRALES.expName, ville: CENTRALES.villeName, reserve: 'Réserve stratégique' }[key] || key);
const warehouseOwnerKey = d => { const o = whOwner(d); return o === 'port' ? (allPorts().some(P => P.depotId === d.id) ? 'port:' + d.id : null) : ['cap', 'exp', 'ville', 'reserve', 'snd'].includes(o) ? o : null; };
// L'agrandissement des entrepôts à propriétaire (centrales, y compris de ville, Société, réserve) : plein à 80 % pendant 8 semaines de suite,
// le propriétaire en fait agrandir un niveau, à ses frais (sa caisse ; à découvert, le Trésor lui avance)
// L'autorité portuaire agrandit son port : un quai de plus quand le sien tourne à PORT_EXPAND.growFill depuis growWeeks semaines (P.quayUse,
// calculé chaque semaine dans sim_alerts.js), si sa caisse couvre le chantier ; un seul chantier de quai à la fois, dans la limite de la côte (expandPort)
// Le coût attendu d'un quai (matériaux au prix du marché, main-d'œuvre au salaire) : ce que la caisse du port doit couvrir avant de lancer
function portQuayCost(kind) {
  const tpl = PROJECTS[kind === 'stone' ? 'port' : kind === 'wild' ? 'wildQuay' : 'jetty'];
  return Object.entries(tpl.materials).reduce((t, [g, q]) => t + q * marketPrice(g), 0)
    + Object.entries(tpl.labor).reduce((t, [k, l]) => t + l.monthMen * WAGES[k], 0);
}
function quaysGrowWeek() {
  for (const P of allPorts()) {
    P.fillWeeks = (P.quayUse || 0) >= PORT_EXPAND.growFill ? (P.fillWeeks || 0) + 1 : 0;
    if (P.fillWeeks < PORT_EXPAND.growWeeks) continue;
    const a = centralState().accts['port:' + P.depotId], cost = portQuayCost(PORT_EXPAND.kind);
    if (!a || a.cash < cost) continue; // une entreprise publique bâtit sur ses recettes : elle attend d'avoir de quoi payer
    P.fillWeeks = 0; // en cas de refus (côte pleine, quai déjà en chantier), on retente dans 8 semaines
    const err = expandPort(P, PORT_EXPAND.kind);
    if (!err) addLog(`${depotById(P.depotId).name} : l’autorité portuaire bâtit un quai de plus à ses frais, son quai tourne à ${fmt(PORT_EXPAND.growFill * 100)} % depuis ${fmt(PORT_EXPAND.growWeeks)} semaines.`);
  }
}
function warehousesGrowWeek() {
  for (const d of state.depots) {
    const key = d.warehouse && !d.demolished ? warehouseOwnerKey(d) : null;
    if (!key) continue;
    d.fillWeeks = stockTons(d) / Math.max(1, capacityOf(d)) >= WAREHOUSE_EXPAND.growFill ? (d.fillWeeks || 0) + 1 : 0;
    if (d.fillWeeks < WAREHOUSE_EXPAND.growWeeks) continue;
    if (state.projects.some(p => p.type === 'expand' && p.warehouseId === d.id && ['active', 'queued', 'planned'].includes(p.status))) continue;
    d.fillWeeks = 0; // en cas de refus, on retente dans 8 semaines
    const p = newProjectRecord({ ...warehouseGrowthRecord(d), ownerPay: key });
    state.projects.push(p);
    const err = launchProject(p);
    if (err) { state.projects = state.projects.filter(x => x !== p); continue; }
    addLog(`${d.name} (${WH_OWNER_NAME[whOwner(d)] || 'autorité portuaire'}) est plein à ${fmt(WAREHOUSE_EXPAND.growFill * 100)} % depuis ${fmt(WAREHOUSE_EXPAND.growWeeks)} semaines : son propriétaire le fait agrandir.`);
  }
}
// Les semaines entre l'ordre et l'arrivée d'un bien dans la centrale d'une ville : la route depuis ses vendeurs sous contrat, plus la semaine de chargement
function villeLead(z, g) {
  const to = depotById(z.depotId); if (!to) return 1; let v = 0, q = 0;
  for (const c of activeContracts()) { if (c.siteTo !== z.id || c.good !== g || c.status === 'done') continue; const s = siteById(c.siteFrom), f = s ? null : facilityById(c.siteFrom), d = depotById((s || f || {}).depotId); if (!d) continue; v += c.flowMonthly * cartDays(cellOf(d), cellOf(to)) / 7; q += c.flowMonthly; }
  return Math.min(CENTRALES.villeLeadMax, 1 + (q > 0 ? v / q : 1));
}
function villeSpecs() {
  const C = centralState();
  for (const t of state.towns || []) ensureMarket(cellOf(t));
  for (const z of C.sites) if (z.kind === 'ville') { z.last = z.wk || {}; z.wk = {}; z.specs = []; z.bids = {}; }
  const ms = Object.values(state.markets || {}).sort((a, b) => (isCapital(marketCell(b)) ? 1 : 0) - (isCapital(marketCell(a)) ? 1 : 0));
  for (const m of ms) {
    const xs = merchantsWithPlace(m);
    if (!xs.length) continue;
    if (!m.villeId) m.villeId = -(20000000 + (C.seq = (C.seq || 0) + 1));
    villeDepotFor(m); ensureVilleWarehouse(m);
    const z = centralSite(m.villeId, 'ville', 'ville', CENTRALES.villeName, villeDepotFor(m));
    z.market = m.key; z.wk = z.wk || {}; z.noStock = !villeWarehouses().some(d => d.x === marketCell(m).x && d.y === marketCell(m).y);
    const w = {};
    for (const x of xs) for (const g of MERCHANTS.specialties[x.specialty]) w[g] = (w[g] || 0) + (x.lastSold[g] || 0) + (x.lastUnserved[g] || 0); // ventes et ruptures constatées
    z.hist = [w, ...(z.hist || [])].slice(0, 4);
    for (const g of villeGoods(m)) {
      const D = z.hist.reduce((t, h) => t + (h[g] || 0), 0) / z.hist.length; // la demande estimée de la semaine
      if (!(D > 0.01) || GOODS[g].well) continue;
      const flow = D * WEEKS_PER_MONTH;
      const noStock = z.noStock; // sans entrepôt dans sa case : flux tendu, pas de stock visé (elle n'achète que les ordres de la semaine)
      // Sans entrepôt, elle garde au moins en route ce que ses commerçants vendent pendant le trajet : à une semaine d'avance pour deux ou trois de route, la ville
      // mangeait une semaine sur trois, les greniers pleins (sauvegarde de 1870, 24 décembre 2026)
      const Tg = GOODS[g].perishable ? D : noStock ? D * (1 + villeLead(z, g)) : Math.max(flow * CENTRALES.villeStockMonths, D * (1 + villeLead(z, g))), cdv = depotById(z.depotId);
      if (cdv && ownedBy(z, g) + incomingTo(cdv, g) >= Tg) continue; // son stock visé est atteint (en dépôt ou en route) : elle ne demande rien de plus
      z.specs.push({ g, flowMonthly: flow, T: Tg, kind: 'inputs' });
    }
  }
}
// L'ordre d'un commerçant : la centrale lui livre ce qu'elle a dans son entrepôt, au coût rendu plus 2 %, dans la limite de sa caisse ; rend la quantité et sa valeur
function villeOrder(z, x, g, qty) {
  const w = (z.wk[g] = z.wk[g] || { ord: 0, got: 0 });
  w.ord += qty;
  const d = depotById(z.depotId), have = Math.max(0, z.paid[g] || 0);
  if (!d || have <= 1e-9) return { q: 0, value: 0 };
  const unit = villeUnitPrice(z, g), k = lotDown(g, Math.min(lotUp(g, qty), have, Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g)), x.cash / Math.max(1e-9, unit))); // lots entiers : le commerçant achète des caisses, des sacs entiers
  if (k <= 1e-9) return { q: 0, value: 0 };
  const cost = (z.paidCost[g] || 0) * k / have, amount = k * unit;
  d.stock[g] -= k; z.paid[g] = have - k; z.paidCost[g] = Math.max(0, (z.paidCost[g] || 0) - cost);
  x.cash -= amount; entSale(centralAcctOf(z), amount);
  w.got += k;
  return { q: k, value: amount };
}
// ---------- Ce que la centrale d'export vend ----------
const exportCentralStock = g => centralSites().reduce((t, z) => t + (z.kind === 'exp' ? Math.max(0, z.paid[g] || 0) : 0), 0);
const exportHeldAt = (d, g) => centralSites().reduce((t, z) => t + (z.kind === 'exp' && z.depotId === d.id ? Math.max(0, z.paid[g] || 0) : 0), 0);
// Une cargaison part du port `from` : la centrale vend ce qu'elle y possède au prix du contrat (le droit de sortie va au Trésor) ; rend la quantité vendue
function exportCentralSell(g, qty, price, dutyUnit, partner, from) {
  if (!(qty > 1e-9)) return 0;
  let done = 0;
  for (const z of centralSites()) {
    if (z.kind !== 'exp' || (from && z.depotId !== from.id) || done >= qty - 1e-9) continue;
    const have = Math.max(0, z.paid[g] || 0), take = Math.min(qty - done, have);
    if (take <= 1e-9) continue;
    const acct = centralAcctOf(z), cost = (z.paidCost[g] || 0) * take / have;
    z.paid[g] = have - take; z.paidCost[g] = Math.max(0, (z.paidCost[g] || 0) - cost);
    // les vivres de la traversée (bétail) : pris au port, ceux que la centrale possède sont comptés à leur prix de revient, le reste est acheté
    const tf = from ? tripFoodPerHead(g, partner) : 0;
    if (tf > 0) {
      const fu = Math.min(take * tf, from.stock.food || 0, Math.max(0, z.paid.food || 0)); from.stock.food -= fu; // lot V4-B1 : seulement les vivres que la centrale a achetés à la bourse gflow('food', 'trip', fu);
      const own = fu, foodCost = (z.paidCost.food || 0) * (z.paid.food > 0 ? own / z.paid.food : 0);
      z.paid.food = Math.max(0, (z.paid.food || 0) - own); z.paidCost.food = Math.max(0, (z.paidCost.food || 0) - foodCost);
      entCost(acct, 'inputs', foodCost);
    }
    entSale(acct, take * (price - dutyUnit));
    { const gap = take * (price - marketPrice(g)); flow('exportGap', gap); flow('exportGap:' + g, gap); } // par bien : le PIB le range dans la ligne du produit
    done += take;
  }
  return done;
}

// ---------- L'étape de la semaine (après la bourse, avant la logistique) ----------
function centralesWeek() {
  if (!state.centrales) return;
  const C = state.centrales;
  centralCover();
  // Pertes : une centrale ne possède jamais plus que ce qu'il y a dans son dépôt (marchandise périssable perdue) ; plus aucun autre chemin n'y prend (lot V4E)
  for (const z of C.sites) {
    const d = depotById(z.depotId);
    for (const g in z.paid) {
      const have = Math.max(0, d ? (d.stock[g] || 0) + incomingTo(d, g) : 0);
      if (z.paid[g] > have + 1e-9) { const k = have > 0 ? have / z.paid[g] : 0; z.paidCost[g] *= k; z.paid[g] = have; }
      if (!(z.paid[g] > 1e-9)) { z.paid[g] = 0; z.paidCost[g] = 0; }
    }
    for (const g in z.out) {
      const have = Math.max(0, physicalStock(g));
      if (z.out[g] > have + 1e-9) { const k = have > 0 ? have / z.out[g] : 0; z.paidCost[g] *= k; z.out[g] = have; }
      if (!(z.out[g] > 1e-9)) z.out[g] = 0;
    }
  }
  capWeek();
  housesWeek(); embsWeek();
  chantiersRelease();
  // Remboursement : une caisse qui dépasse un mois de ses achats rembourse l'avance du Trésor
  for (const k in C.accts) {
    const e = C.accts[k];
    if (!(e.advance > 0)) continue;
    const month = C.sites.filter(z => z.acct === k).reduce((t, z) => t + (z.specs || []).reduce((s, x) => s + x.flowMonthly * marketPrice(x.g), 0), 0);
    const repay = Math.min(e.advance, Math.max(0, e.cash - month * CENTRALES.keepMonths));
    if (repay > 1e-6) { e.cash -= repay; txn(e, 'advback', -repay, '', 0, 'Trésor'); e.advance -= repay; flow('advanceRepaid', repay); if (e.advance < 1) e.advance = 0; }
  }
  warehousesGrowWeek();
  quaysGrowWeek();
}
// La centrale d'achat public : prend à la Société ce qu'elle a importé pour elle à la capitale, puis livre à chaque bâtiment ce qui lui manque
function capWeek() {
  const z = capSite();
  if (!z) return;
  const acct = centralAcctOf(z), cd = depotById(z.depotId);
  // Livraison : chaque dépôt de bâtiment public est ramené à sa cible avec ce que la centrale a à la capitale (charrettes de la Société de transport, payées par la centrale)
  const todo = new Map();
  for (const t of state.capTargets || []) { const k = t.depotId + '|' + t.good; todo.set(k, (todo.get(k) || 0) + t.qty); }
  for (const [k, qty] of todo) {
    const [did, g] = k.split('|'), d = depotById(Number(did));
    if (!d || GOODS[g].well) continue;
    const base = Math.max(0, Math.min(z.paid[g] || 0, (cd.stock[g] || 0) - promisedFrom(cd, g)));
    if (d.id === cd.id) continue;
    const gap = qty - (d.stock[g] || 0) - incomingTo(d, g);
    if (gap < 0.01) continue;
    const q = lotDown(g, Math.min(base, lotUp(g, gap))); // lots entiers
    if (q < 0.01) continue;
    const have = ownedBy(z, g), cost = (z.paidCost[g] || 0);
    state.transports.push({ id: state.nextId++, good: g, qty: q, total: q, from: cd.id, to: d.id, project: null, facility: null, payer: z.acct, blocked: null });
    z.paid[g] -= q; z.out[g] = (z.out[g] || 0) + q; z.paidCost[g] = cost; void have;
  }
}
// Ce que la centrale d'achat public a livré à un bâtiment public et qui l'attend dans son dépôt (essais de la recherche, camps, dispensaires) : ce n'est pas à la Société
// nationale, qui le revendait à la bourse (24 décembre 2026)
function publicHere(d, g) {
  const z = capSite(); if (!z || d.id === z.depotId || !(z.out[g] > 0)) return 0;
  const want = (state.capTargets || []).reduce((t, x) => t + (x.depotId === d.id && x.good === g ? x.qty : 0), 0);
  return Math.min(z.out[g], want);
}
const centralPaidAtAll = (d, g) => centralSites().reduce((t, z) => t + (z.depotId === d.id ? Math.max(0, z.paid[g] || 0) : 0), 0);
const centralCash = () => state.centrales ? Object.values(state.centrales.accts).reduce((t, e) => t + e.cash, 0) : 0;

// Une centrale sans avance en cours verse au Trésor ce que sa caisse a de plus qu'un mois de ses achats (le produit des ventes à l'export, surtout)
function centralesDividend() {
  const C = state.centrales;
  if (!C) return 0;
  let total = 0; dealMonth();
  for (const k in C.accts) {
    const e = C.accts[k];
    if (k === 'exp' && !tradeIdle()) continue; // l'Agence de commercialisation garde son surplus pour les contrats (28 décembre 2026)
    if (e.advance > 0 || e.cash <= 0 || houseCountry(k) || k.startsWith('river:')) continue; // la caisse d'une maison de commerce n'est pas à l'État ; un port fluvial garde ses recettes pour ses appontements (riverPortsWeek)
    const month = C.sites.filter(z => z.acct === k).reduce((t, z) => t + (z.specs || []).reduce((s, x) => s + x.flowMonthly * marketPrice(x.g), 0), 0);
    const pay = e.cash - Math.max(month, 1);
    if (pay < 1) continue;
    e.cash -= pay; txn(e, 'div', -pay, '', 0, 'Trésor'); e.dividends = (e.dividends || 0) + pay; total += pay;
    if (pay >= 100) addLog(`${e.name} : le surplus de ${fmt(Math.round(pay))} au-delà d’un mois d’achats remonte au Trésor.`);
  }
  return total;
}

// ---------- Sauvegarde : migration (une seule fois, version 53) ----------
function migrateCentralesV4A1c() {
  state.centrales = state.centrales || { accts: {}, sites: [] };
  addLog('Bourse : deux centrales ouvrent, l’achat public et l’export. Les besoins des bâtiments publics et les contrats d’export passent désormais par elles ; le stock invendu au port pour l’export n’est plus exporté d’office.');
}
