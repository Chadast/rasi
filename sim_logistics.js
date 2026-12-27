'use strict';
// Rasi – logistique : ports, quais, entrepôts, transport à terre, charrettes, navires, flux automatiques,
// ventes sous accord commercial et Société nationale de transport.

// Lots entiers (WHOLE_UNITS) : un acheteur arrondit son besoin au lot supérieur, un vendeur ce qu'il expédie au lot inférieur.
// Un bien à l'unité : unités entières ; un autre bien : au moins 1 (1 t, 1 millier), au-delà sans arrondi. L'eau du puits n'est pas concernée.
const isWholeGood = g => WHOLE_UNITS.includes(GOODS[g].unit);
function lotUp(g, q) {
  if (!(q > 1e-6) || GOODS[g].well) return Math.max(0, q || 0);
  return isWholeGood(g) ? Math.ceil(q - 1e-6) : Math.max(1, q);
}
function lotDown(g, q) {
  if (!(q > 1e-6) || GOODS[g].well) return Math.max(0, q || 0);
  return isWholeGood(g) ? Math.floor(q + 1e-6) : (q >= 1 - 1e-6 ? q : 0);
}


// Mouillage : la case de mer la plus proche du débarquement
function findAnchorage(cells, landing) {
  let best = null, bestD = Infinity;
  for (const c of cells) {
    if (c.terrain !== 'sea') continue;
    const d = Math.hypot(c.x - landing.x, c.y - landing.y) + (c.y < landing.y ? 0.5 : 0); // préférer le large au sud
    if (d < bestD) { bestD = d; best = c; }
  }
  return { x: best.x, y: best.y };
}

// Recherche par identifiant avec un index tenu à jour : il se reconstruit si la liste a changé
// (ajout, retrait, tri, remplacement), vérifié à chaque appel par la position de l'objet trouvé.
const idIndexes = new WeakMap();
function byId(list, id) {
  if (!list) return undefined;
  const ix = idIndexes.get(list);
  if (ix && ix.len === list.length) {
    const i = ix.pos.get(id);
    if (i !== undefined && list[i] && list[i].id === id) return list[i];
  }
  const pos = new Map();
  list.forEach((o, i) => { if (o && !pos.has(o.id)) pos.set(o.id, i); });
  idIndexes.set(list, { len: list.length, pos });
  const i = pos.get(id);
  return i === undefined ? undefined : list[i];
}
const depotById = id => byId(state.depots, id);
const portDepot = () => depotById(state.port.depotId);
// Tous les ports (le premier, puis les suivants) ; le port d'un navire ; le port le plus proche d'un dépôt
const allPorts = () => [state.port, ...(state.extraPorts || [])];
const portOf = id => allPorts().find(P => P.depotId === id) || state.port;
const isPortDepot = d => allPorts().some(P => P.depotId === d.id);
// Niveau d'un port (anciennes parties : déduit du quai)
// Lot V4-L1 : les quais d'un port (anciennes parties : déduits de l'ancien niveau), la limite de la côte, ce qu'un quai de plus donne
const portQuays = P => P.quays != null ? P.quays : (P.unloadTPerWeek >= 400 ? 3 : P.built || P.jetty ? 1 : 0);
const quayLimit = P => { const d = depotById(P.depotId); return Math.max(1, Math.floor(quayShoreM(cellOf(d)) / QUAY.lengthM)); };
const portWild = P => Math.min(P.wild || 0, portQuays(P)); // les quais sauvages du port (60 t, 2 dockers, ni équipement ni abri)
const quayShed = P => (portQuays(P) - portWild(P)) * QUAY_SHEDS.perQuay; // planches par mois des abris du quai
function setQuays(P, n) { P.quays = n; P.wild = Math.min(P.wild || 0, n); const reg = n - P.wild; P.unloadTPerWeek = n ? P.wild * QUAY.wildT + reg * QUAY.tPerWeek : QUAY.beachT; P.built = n >= 1; P.cats = (P.cats || []).slice(0, reg); while (P.cats.length < reg) P.cats.push(null); }
// Lot V4-L1 : les équipements de quai (une catégorie par quai) ; le débit en plus pour une catégorie suit les dockers pourvus comme le quai
const quayCats = P => (P.cats || []).filter(Boolean);
const quayGearBusy = P => { const d = depotById(P.depotId); return state.projects.some(p => p.type === 'quayGear' && p.x === d.x && p.y === d.y && ['active', 'queued', 'planned'].includes(p.status)); };
function quayBonus(P, c) { const n = quayCats(P).filter(x => x === c).length, r = P.unloadTPerWeek > 0 ? quayCapacity(P) / P.unloadTPerWeek : 0; return n * QUAY.tPerWeek * QUAY_CATS[c].gain * r; }
// L'autorité portuaire : une personne morale par port, avec sa caisse (compte 'port:<dépôt>'). Elle encaisse le déchargement, les droits d'attente et les liquidations,
// rembourse au Trésor (qui emploie les dockers) leur coût et lui reverse ce qui dépasse sa réserve ; elle bâtit ses quais et ses entrepôts sur sa caisse (à découvert, le Trésor
// lui avance, remboursé sur ses droits). La cargaison de l'État ne lui paie rien (l'État se la paie à lui-même).
const portAcct = P => centralAcct('port:' + P.depotId, 'Autorité portuaire de ' + ((depotById(P.depotId) || {}).name || 'port'));
const quayStaffWeek = P => { const w = portWild(P), reg = portQuays(P) - w; return (reg * (QUAY.staff.Q * WAGES.Q + QUAY.staff.N * WAGES.N) + w * QUAY.wildStaff.N * WAGES.N + quayCats(P).reduce((t, c) => t + QUAY_CATS[c].N * WAGES.N, 0)) / WEEKS_PER_MONTH; };
function portDue(P, fee, owner) { tradeYear().fee += fee; if (owner === 'state') { flow('quay', fee); flow('quayState', fee); } else { const a = portAcct(P); a.cash += fee; txn(a, 'dues', fee); plAdd(a, 'dues', fee); } }
function portAuthWeek() {
  for (const P of allPorts()) {
    const a = centralState().accts['port:' + P.depotId];
    if (!a || a.advance > 0) continue; // d'abord rembourser l'avance du Trésor (centralesWeek)
    const wage = quayStaffWeek(P), pay = Math.min(Math.max(0, a.cash), wage);
    if (pay > 0) { a.cash -= pay; txn(a, 'wages', -pay, '', 0, 'dockers'); flow('quay', pay); plAdd(a, 'dockers', pay); }
    const extra = Math.max(0, a.cash - PORT_FEES.authKeepWeeks * wage);
    if (extra > 0) { a.cash -= extra; flow('quay', extra); plAdd(a, 'reversed', extra); }
  }
}
// Le droit de déchargement : le coût d'un docker (un chef de quai et douze dockers pour 150 t) plus 10 %, payé par le propriétaire de la marchandise
const quayFeePerT = P => {
  const w = P && portQuays(P) ? portWild(P) : 0, reg = P && portQuays(P) ? portQuays(P) - w : 1; // sans quai : le tarif d'un quai ordinaire
  const wages = reg * (QUAY.staff.Q * WAGES.Q + QUAY.staff.N * WAGES.N) + w * QUAY.wildStaff.N * WAGES.N;
  const k = P ? portCalm(P) : 1; // à l'abri d'un canal, les mêmes dockers débarquent davantage ; le navire paie le péage du canal (sim_fleuve.js)
  return wages / WEEKS_PER_MONTH / (P && portQuays(P) ? P.unloadTPerWeek * k : QUAY.tPerWeek) * (1 + PORT_FEES.margin) + (k > 1 ? WATERWAY.toll.ship : 0);
};
// Ce qu'un port décharge par semaine : ses quais, un peu moins sans abri (plus de multiplicateur du ministère, 24 décembre 2026)
const quayCapacity = P => Math.max(QUAY.beachT, P.unloadTPerWeek * (P.shedShort ? QUAY_SHEDS.shortQuay : 1) * portCalm(P));
const nearestPort = (d, list = allPorts()) => list.slice().sort((a, b) => cartDays(cellOf(depotById(a.depotId)), cellOf(d)) - cartDays(cellOf(depotById(b.depotId)), cellOf(d)))[0];
// Ports modulaires (7 décembre 2026, décision de l'auteur) : plus de vocation import, export ou par bien. Tout port importe et exporte ;
// ce qu'il sait faire vient de ses modules (quais, équipements par catégorie, quai des passagers, abris, entrepôt). Un quai est généraliste
// tant qu'il n'est pas équipé.
const portAt = d => allPorts().find(P => P.depotId === d.id); // le port de ce dépôt, ou rien
// Un port reçoit un bien pour l'exporter quand un contrat ou un accord le fera partir (exportBound, sim_market.js)
const exportsGood = (P, g) => !!P && !!g && exportBound(g);
const importPorts = () => allPorts();
// Le port d'arrivée (state.port) : le port au plus grand débit de quai. Il reçoit
// les navires qui n'ont pas d'autre destination, les passagers, l'eau du puits, la douane et la réserve de charrettes.
function reassignLanding(except = null) {
  const all = allPorts().filter(P => P !== except);
  if (!all.length) return;
  const pool = all;
  const best = pool.slice().sort((a, b) => b.unloadTPerWeek - a.unloadTPerWeek)[0];
  const old = state.port;
  if (old !== except && pool.includes(old) && old.unloadTPerWeek >= best.unloadTPerWeek) return;
  if (old !== except) for (const sh of state.ships) if (!sh.portId && sh.status !== 'done') sh.portId = old.depotId; // ils gardent leur destination
  state.extraPorts = [...(old !== except ? [old] : []), ...(state.extraPorts || []).filter(x => x !== best && x !== except)];
  state.port = best;
  const d = depotById(best.depotId);
  addLog(`${d.name} devient le port d’arrivée : navires sans autre destination, passagers, douane et réserve de charrettes.`);
}
const depotAt = c => state.depots.find(d => d.x === c.x && d.y === c.y);
const cellOf = o => cellAt(o.x, o.y);

// ================= Transport à terre =================
const tripDays = o => Math.max(0.25, cartDays(cellOf(depotById(o.from)), cellOf(depotById(o.to))));
// Tonnes qu'une charrette transporte par semaine sur ce trajet (aller et retour)
const cartTonsPerWeek = o => 1 / (BULKY[o.good] || 1) * cartLoad(cellOf(depotById(o.from)), cellOf(depotById(o.to))) * 7 / (2 * tripDays(o));

// Livraison des chargements arrivés (vérifiée chaque jour)
function deliverArrivals() {
  const arrived = state.inTransit.filter(t => t.arriveDay <= state.day);
  if (!arrived.length) return;
  state.inTransit = state.inTransit.filter(t => t.arriveDay > state.day);
  for (const t of arrived) {
    if (t.gift) { const p = projectById(t.project); if (p) (p.gift = p.gift || {})[t.good] = giftOn(p, t.good) + t.qty; continue; }
    const d = depotById(t.to);
    d.stock[t.good] = (d.stock[t.good] || 0) + t.qty;
    if (t.contract) { bourseArrive(t); continue; } // contrat de la bourse : l'acheteur paie à l'arrivée (sim_bourse.js)
    if (t.siteTo && t.project && t.good !== 'machines') { const z = siteById(t.siteTo), q = z && Math.min(t.qty, Math.max(0, z.out[t.good] || 0)); if (q > 0) { z.out[t.good] -= q; z.paid[t.good] = (z.paid[t.good] || 0) + q; } } // venu du stock de l'entreprise de travaux
    if (t.atelierMat) { const A = ateliers().find(a => a.id === t.atelierMat); if (A) { const z = atelierSite(A); z.paid[t.good] = (z.paid[t.good] || 0) + t.qty; } continue; } // les matières de ses propres usines (à son site d'acheteur)
    const order = state.transports.find(o => o.id === t.order);
    const stillMoving = state.inTransit.some(x => x.order === t.order);
    if (!order && !stillMoving && !t.project && !t.facility && t.total >= 1) addLog(`Livraison terminée : ${cargo(t.good, t.total)} à ${d.name}.`);
  }
}

// ================= Logistique automatique =================
// Personne ne dit « transférer ceci là » : chaque semaine, les besoins des sites sont servis depuis
// l'entrepôt le plus proche qui a du stock, les entrepôts se remplissent depuis le port, et le Commerce
// importe ce qui manque au pays (après stocks, cargaisons en mer et production locale attendue).
const warehouses = () => state.depots.filter(d => d.warehouse);
// Lot V4E : chaque entrepôt a un propriétaire (d.owner) et lui seul y met et y prend. « cap » : la centrale d'achat public (à la capitale) ; « exp » : la centrale
// d'export ; « reserve » : la réserve nationale ; « snd » : la Société de distribution (importation) ; « port » et « border » : zones de transit (le port et le poste
// frontière ne sont le stock de personne, sauf celui de la Société tant qu'elle n'a aucun autre entrepôt). Un site de producteur, un chantier ont leur propre dépôt.
const WH_PRIVATE = ['cap', 'exp', 'reserve', 'ville'];
const whOwner = d => d.owner || (portAt(d) ? 'port' : state.border && state.border.depotId === d.id ? 'border' : 'snd');
const WH_OWNER_NAME = { cap: 'la centrale d’achat public', exp: 'la centrale d’export', ville: 'la centrale de ville', reserve: 'la réserve nationale', snd: 'la Société de distribution', port: 'zone de transit : le stock de la Société de distribution tant qu’elle n’a pas d’autre entrepôt', border: 'zone de transit : le stock de la Société de distribution tant qu’elle n’a pas d’autre entrepôt' };
// Attribution d'un entrepôt neuf (hors port et poste frontière) : le premier bâti à la capitale (son district) est celui de la centrale d'achat public ; les autres, à la Société
function assignWarehouseOwner(d) {
  if (d.owner || portAt(d) || (state.border && state.border.depotId === d.id)) return;
  const c = cellAt(d.x, d.y), cd = capitalDistrict(), atCapital = isCapital(c) || (cd && districtOf(c) === cd);
  d.owner = atCapital && !state.depots.some(x => x !== d && x.warehouse && x.owner === 'cap') ? 'cap' : 'snd';
}
// Ce que la fiche d'un entrepôt dit de son propriétaire
const whOwnerText = d => { const o = whOwner(d); return worksOwner(o) ? `entrepôt de chantier de ${worksOwner(o).name}` : o === 'port' || o === 'border' ? 'zone de transit (stock de la Société de distribution tant qu’elle n’a pas d’autre entrepôt)' : 'entrepôt de ' + (houseCountry(o) ? `la ${houseName(houseCountry(o))}` : WH_OWNER_NAME[o]); };
const whPrivate = d => WH_PRIVATE.includes(whOwner(d)) || String(whOwner(d)).startsWith('works:') || !!houseCountry(whOwner(d));
const sndHasWarehouse = () => state.depots.some(d => d.warehouse && !d.demolished && whOwner(d) === 'snd');
// Les entrepôts où la Société de distribution a son stock, et d'où prennent ceux qui lui achètent (commerçants, comptoir, État) : les siens, et les zones de transit
// (port, poste frontière) où ce qu'elle vient de décharger attend de partir (portTransit) ; son stock d'avance et ses réserves ne vont qu'à ses entrepôts, au port seulement au démarrage
// L'entrepôt où la Société garde son stock d'avance : son entrepôt le plus proche du port, sinon le port
const sndStockDepot = () => byDistanceFrom(portDepot(), warehouses().filter(d => whOwner(d) === 'snd' && !d.demolished))[0] || portDepot();
const sndWarehouses = () => warehouses().filter(d => { const o = whOwner(d); return o === 'snd' || o === 'port' || o === 'border'; });
// Capacité et place libre d'un entrepôt (en tonnes)
const capacityOf = d => { const P = allPorts().find(x => x.depotId === d.id);
  return P ? (portQuays(P) - portWild(P) ? (portQuays(P) - portWild(P)) * QUAY.warehouseT : QUAY.beachWarehouseT) + (d.annexes || 0) * WAREHOUSE.capacityT : (d.capacity || WAREHOUSE.capacityT) * (1 + WAREHOUSE_EXPAND.perLevel * ((d.level || 1) - 1)); };
const stockTons = d => Object.entries(d.stock).reduce((t, [g, q]) => t + (GOODS[g].well ? 0 : Math.max(0, q) * GOODS[g].tons), 0);
const incomingTons = d => state.transports.filter(o => o.to === d.id).reduce((t, o) => t + o.qty * GOODS[o.good].tons, 0)
  + state.inTransit.filter(x => x.to === d.id && !x.gift).reduce((t, x) => t + x.qty * GOODS[x.good].tons, 0);
const freeSpace = d => Math.max(0, capacityOf(d) - stockTons(d) - incomingTons(d));
// Les flottes qui peuvent faire ce trajet, dans l'ordre. L'entrepôt qui reçoit envoie ses charrettes chercher la marchandise
// (collecte vers l'entrepôt régional ou central) ; vers un chantier, un camp ou un atelier, c'est l'entrepôt qui livre.
function haulersOf(o) {
  const f = depotById(o.from), t = depotById(o.to);
  const list = [t, f].filter(w => w.warehouse);
  if (houseCountry(f.owner) && !list.includes(portDepot())) list.push(portDepot()); // une maison de commerce loue aussi les charrettes du port
  return list.length ? list : [byDistanceFrom(f, warehouses().filter(w => w.carts))[0] || portDepot()];
}
const incomingTo = (d, g) => sumQty(state.transports, o => o.to === d.id && o.good === g) + sumQty(state.inTransit, t => t.to === d.id && t.good === g && !t.gift);
const promisedFrom = (d, g) => sumQty(state.transports, o => o.from === d.id && o.good === g);
// Ce qu'un chantier (public ou privé) de ce dépôt attend encore de ce bien : voulu, moins consommé, moins ce que la commission a déjà donné,
// gardé pour lui : ni les commerçants, ni le comptoir des ménages, ni un transport vers un autre lieu n'y touchent.
function siteHold(d, g) {
  let need = 0;
  for (const p of state.projects) if (p.status === 'active' && p.depotId === d.id && p.materials && g in p.materials) need += Math.max(0, p.materials[g] - (p.consumed[g] || 0) - giftOn(p, g));
  return need; // lot A1 : ce qui est en route ne le remplace pas : arrivé après les commerçants et le chantier de la semaine, il ne le nourrit que la semaine suivante, quand les commerçants auraient déjà tout pris
}
// Stock libre au sens de la logistique (le besoin des chantiers y est déjà compté à part, dans `held`)
const freeStockLogi = (d, g) => (GOODS[g].well && d.id === state.port.depotId) ? Infinity : Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g) - Math.max(bourseHold.get(d.id + ':' + g) || 0, ownHold.get(d.id + ':' + g) || 0) - centralPaidAtAll(d, g)); // lot V4A-1c : la livraison d'une semaine des contrats de la bourse n'est pas au choix de la logistique
const freeStock = (d, g) => (GOODS[g].well && d.id === state.port.depotId) ? Infinity : Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g) - siteHold(d, g) - centralPaidAtAll(d, g)); // lot V4E : jamais ce qu'une centrale possède dans ce dépôt
const byDistanceFrom = (d, list) => list.sort((a, b) => travelDays(cellOf(d), cellOf(a)) - travelDays(cellOf(d), cellOf(b)));
const localOutput = g => state.facilities.filter(f => !f.ruin && siteGoods(f).includes(g)).reduce((s, f) => s + siteOut(f, g), 0);

// Stock d'intrant visé dans un atelier, pour un bien : quelques semaines de besoins (intrant importé : de quoi tenir aussi
// pendant la traversée du prochain navire). Sert à la logistique et à la livraison directe des sites qui le produisent.
function workshopInputNeed(f, g) {
  const def = FACILITIES[f.type], per = inputsOf(def, f)[g];
  if (!per || !isWorkshop(def) || f.ruin) return 0;
  const weeks = GOODS[g].perishable ? 1 : LOGISTICS.inputBufferWeeks + (localOutput(g) > 0 ? 0 : LOGISTICS.importLeadWeeks); // un intrant périssable : une semaine
  return crewsOf(def, f.wanted) * def.crewOutputMonth / WEEKS_PER_MONTH * per * weeks;
}
// Outils d'un site : depuis le lot V4A-1a, chaque site les demande à la bourse comme un intrant (sa consommation mensuelle = son usure, avec une réserve
// fixe de ENTERPRISE.toolBufferWeeks semaines, sim_bourse.js) ; la cible qui sautait avec le délai du fournisseur (toolTripWeeks, toolStockWeeks) n'existe plus.
// ---------- Les chantiers à la bourse (lot V4A-1b-chantiers) ----------
// Plus de lots commandés à la Société : chaque chantier public ou de district demande ses matériaux à la bourse (par la centrale d'achat
// public, qui achète, paie à l'arrivée et livre au dépôt du chantier par charrettes). Ce qu'il demande : de quoi couvrir les LOGISTICS.lotCoverWeeks
// prochaines semaines de son calendrier (matériau par matériau), sans dépasser ce qui lui reste à recevoir. Un chantier suspendu ne demande rien.
// Les chantiers privés passent par les marchands de matériaux, qui s'approvisionnent à la centrale d'achat de leur ville (lot V4-CV).
// Un chantier presque fini ne s'arrête plus pour une miette : moins de 1 % d'un matériau, et moins d'une demi-unité (24 décembre 2026)
const tailOf = q => Math.min(0.5, q * 0.01);
const chantierWant = (p, m) => {
  const left = Math.max(0, p.materials[m] - (p.consumed[m] || 0) - commissionCover(p, m)); // ce qu'il reste à tirer des stocks
  const want = Math.min(left, p.materials[m] / Math.max(1, projectPlan(p).minWeeks) * LOGISTICS.lotCoverWeeks);
  return left > 1e-6 && want < 1 && left >= tailOf(p.materials[m]) ? 1 : want; // le bien se vend par unités entières : le dernier morceau demande l'unité
};
// Ce que chaque dépôt doit avoir : matériaux des chantiers, vivres et eau des camps, intrant des ateliers, réserves
function stockTargets() {
  const targets = new Map(); // clé « dépôt:bien » → { depot, good, qty, reserve, project }
  // lic : l'entreprise (publique ou privée) dont c'est le besoin ; une importation nouvelle lui demande une licence du Commerce
  const add = (depot, good, qty, project = null, isReserve = false, noImport = false, lic = null, cap = false, noBuy = false, own = false) => {
    if (qty <= 0) return;
    cap = cap && !GOODS[good].well && !GOODS[good].fleet; // l'eau du puits n'a pas de prix ni de vendeur : elle garde son chemin
    const k = depot.id + ':' + good + (noImport ? ':export' : '') + (lic ? ':' + lic : '') + (cap ? ':cap' : '') + (own ? ':own' : '') + (noBuy ? ':noBuy' : ''); // le volume à exporter est un besoin à part, jamais importé ; un acheteur qui ne couvre pas le prix de l'importation aussi (sinon le premier de la liste bloquait l'importation de tous les autres, 25 décembre 2026)
    const t = targets.get(k) || { depot, good, qty: 0, reserve: 0, project, noImport, lic, cap, noBuy, own };
    t.qty += qty;
    if (isReserve) t.reserve += qty;
    targets.set(k, t);
  };
  const port = sndStockDepot(); // lot V4E : le stock d'avance de la Société va dans son entrepôt (le port seulement au démarrage)
  for (const p of state.projects) {
    if (p.status !== 'active' || p.type === 'road' || !p.depotId || p.hold) continue; // un chantier suspendu faute de fonds ne réclame rien
    const d = depotById(p.depotId);
    const lic = licKeyOfProject(p); // les chantiers de l'État : licence automatique
    // Lot V4A-1b-chantiers (refait) : les matériaux du chantier ne sont plus un besoin d'État : il les demande lui-même à la bourse (chantierSpecs, sim_centrales.js)
    // Lot V4-B3 : les vivres du camp d'un chantier sont demandés à la bourse par le site du chantier (chantierSpecs)
  }
  // Lot V4A-1b-chantiers : plus de matériaux d'État au port pour les chantiers prévus ni pour le segment suivant d'une piste : un chantier demande à son démarrage
  for (const f of state.facilities) {
    const def = FACILITIES[f.type];
  }
  // Lot V4A-1a : les intrants et les outils des unités de production ne sont plus acheminés d'office ; seul ce qui est resté sans preneur à la bourse
  // et que le pays peut importer est un besoin (la Société nationale l'importe, sans licence), en plus de ce que le site a déjà payé par contrat
  for (const n of [...(state.bourseNeeds || [])].sort((a, b) => !!a.noBuy - !!b.noBuy)) add(depotById(n.depotId), n.good, n.qty, null, false, false, null, false, !!n.noBuy, true); // noBuy : prix trop bas pour importer, le pays sert ce qu'il a ; ceux qui paient l'importation d'abord, le stock est à eux
  // Logement et quai : quatre semaines de bois, à l'entrepôt le plus proche de chaque chantier de places, et au port
  {
    // Lot V4-B6 : le bois du logement n'a plus de stock du comptoir : les marchands de matériaux s'approvisionnent à la centrale de leur ville
    for (const P of allPorts()) add(depotById(P.depotId), 'sawnWood', quayShed(P) / WEEKS_PER_MONTH * 4, null, false, false, null, true);
  }
  // Lot V4-B6 : ce que la centrale d'achat public livre aux bâtiments publics : savon des dispensaires, vivres des camps de la défense, ration des bœufs de la Société de transport
  {
    const disp = state.offices.filter(o => o.type === 'dispensary').length;
    if (disp) add(capitalDepot(), 'soap', disp * HEALTH.dispensarySoapKgMonth / 1000 * 2, null, false, false, null, true);
    for (const k in ((state.defense && state.defense.camps) || {})) { const cp = state.defense.camps[k]; add(campDepotFor(cp), 'food', qOf('food', cp.n * DEFENSE.campFoodTPerAgentWeek) * 2, null, false, false, null, true); }
    if (armyFoodBuy() > 0) add(campDepotFor(homeCell()), 'food', armyFoodBuy() * 2, null, false, false, null, true); // la réserve de l'armée
    if (state.defense && armyMen().men > 0) for (const g of ['clothes', 'leather']) add(campDepotFor(homeCell()), g, armyMen().men * ORDER.army.wearYear[g] / 52 * 4, null, false, false, null, true);
    for (const o of refugeeTables()) add(campDepotFor(cellAt(o.x, o.y)), 'food', qOf('food', refugeeFoodT(o.people ?? o.n)) * 2, null, false, false, null, true);
    if (state.snt) add(capitalDepot(), 'food', totalCarts() * CART_REAL.oxPerCart * CART_REAL.rationSacsMonth / WEEKS_PER_MONTH * 2, null, false, false, null, true);
  }
  // Recherche : quelques semaines des biens des essais des programmes qui travaillent (plus la traversée s'ils s'importent), à son dépôt
  const progs = ((state.research && state.research.programs) || []).filter(p => TECHS[p.tech] && !p.paused && techLeft(p.tech) > 0);
  const rw = progs.length ? researchDepot(true) : null;
  if (rw) for (const p of progs) for (const [g, q] of Object.entries(trialGoodsFor(p.tech, trialValueWeek(p.tech, p.working || p.teams, p.pace), p.pace)))
    add(rw, g, q * (RESEARCH.trialStockWeeks + (localOutput(g) > 0 ? 0 : LOGISTICS.importLeadWeeks)), null, false, false, null, true);
  for (const w of warehouses().filter(x => !whPrivate(x))) for (const g in w.reserve || {}) if (whAccepts(w, g, 'reserve')) add(whOwner(w) === 'snd' ? w : sndStockDepot(), g, w.reserve[g], null, true); // lot V4E : la réserve fixée au port ou au poste frontière est gardée dans l'entrepôt de la Société (au port tant qu'elle n'en a pas)
  // Stock de sécurité (politique commerciale) : tant de semaines de consommation du pays, gardées au port d'arrivée
  for (const f in state.tradePolicy || {}) { const n = famPolicy(f).safetyWeeks || 0;
    if (n > 0 && TRADE_FAMILIES[f]) for (const g of famImports(f)) { const q = n * weeklyUse(g); if (q >= 1) add(port, g, q, null, true); } }
  // Lot V4A-1c : les contrats et accords d'export ne sont plus acheminés d'office vers le port : la centrale d'export les demande à la bourse (sim_centrales.js)
  return [...targets.values()];
}
// ---------- Ventes sous accord commercial ----------
// Vivres : un mois de besoin des ménages reste au pays
const householdKeep = g => (g === 'food' || g === 'fish') && state.hh ? qOf(g, state.hh.needT * WEEKS_PER_MONTH) : 0;
// Excédent national par rapport à la demande intérieure : stocks des dépôts, moins les besoins des chantiers, camps et ateliers,
// les réserves des entrepôts et un mois de vivres des ménages
function nationalSurplus(g, targets) {
  const stock = state.depots.filter(d => !d.mobile).reduce((t, d) => t + Math.max(0, d.stock[g] || 0), 0);
  const kept = targets.filter(t => t.good === g && !t.noImport).reduce((t, x) => t + x.qty, 0);
  return stock - kept - householdKeep(g);
}
// Qui peut exporter : les producteurs (entreprises publiques et sociétés privées), sur leur invendu.
// La Société de distribution vend à l'intérieur (chantiers, entreprises, sociétés) ; son stock part à la bourse.
// Avec un prix plancher (vente sous accord), un producteur ne vend pas en dessous de son coût de revient.
const sellerUnitCost = e => e.cum && e.cum.output >= 1 ? (e.cum.wages + e.cum.inputs + e.cum.transport + e.cum.wear) / e.cum.output : 0;
const exportSellers = (g, price = null) => sellersOf(g).filter(e => price === null || sellerUnitCost(e) <= price);
const exportableStock = (g, price = null) => exportSellers(g, price).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
// Ce qui peut partir à l'étranger : l'invendu des producteurs et le vieux stock de la Société
const exportSupply = (g, price = null) => exportCentralStock(g); // lot V4A-1c : ce que la centrale d'export a acheté à la bourse, et le vieux stock de la Société
const sndNoExport = g => `la centrale d’export n’a encore rien acheté à la bourse pour ce bien (offres des producteurs trop chères pour le prix du contrat, ou marchandise pas encore arrivée au port) ; ce qui est en entrepôt appartient à la ${DISTRIBUTION.name}, qui l’offre à la bourse`;
// Les lignes « le pays achète » des accords en vigueur, du meilleur prix au moins bon, avec ce qu'elles prennent encore ce mois
// (plafond de l'accord, ou sans limite). Une ligne déjà servie par un contrat ferme est laissée au contrat.
function agreementSales() {
  const list = [];
  for (const a of activeAgreements()) for (const l of a.lines) {
    if (l.side !== 'buy' || !(l.price > 0)) continue;
    if (state.contracts.some(c => c.partner === a.country && c.good === l.good)) continue;
    const key = a.id + '|' + l.good;
    const sold = ((state.agreementSold || {})[key] || 0);
    list.push({ a, l, key, good: l.good, price: l.price, sea: ROUTES[a.country].mode === 'sea', open: routeOpen(a.country),
      left: l.monthly ? Math.max(0, l.monthly - sold) : Infinity, sold });
  }
  return list.filter(x => x.open).sort((p, q) => q.price - p.price);
}

// 4 a. Logistique : ordres de transport automatiques, importations, exportations
function logistics() {
  state.trade = { imports: {}, exports: {} };
  state.importBlocked = {};
  state.supplyWhy = {}; // pourquoi un besoin reste sans source (lu par les chantiers bloqués, BV4-2)
  const port = portDepot();
  const shortfall = {}; // « bien|route » → quantité à importer
  const licNeeds = {};  // « entreprise|bien » → ce qui manque, à importer sous licence
  const held = {}; // ce que chaque dépôt doit garder (réserves et besoins sur place) : non exportable, clé « dépôt:bien »
  const targets = stockTargets();
  state.capTargets = targets.filter(t => t.cap).map(t => ({ depotId: t.depot.id, good: t.good, qty: t.qty })); // lot V4A-1c : ce que la centrale d'achat public livre
  for (const t of targets) if (!t.noImport) held[t.depot.id + ':' + t.good] = (held[t.depot.id + ':' + t.good] || 0) + t.qty; // ce qu'on achemine pour l'export reste vendable
  for (const f of state.facilities) if (f.paid) for (const g in f.paid) if (f.paid[g] > 0) held[f.depotId + ':' + g] = (held[f.depotId + ':' + g] || 0) + f.paid[g]; // les intrants payés par contrat restent à leur site
  // lot V4E : le stock des centrales reste à leur entrepôt (freeStockLogi et freeStock le déduisent)
  // Pour l'export, seuls les besoins des chantiers, camps et ateliers sont gardés : les contrats peuvent puiser dans les réserves
  const heldExport = {};
  for (const t of targets) if (!t.noImport) heldExport[t.depot.id + ':' + t.good] = (heldExport[t.depot.id + ':' + t.good] || 0) + t.qty - t.reserve;
  for (const d of state.depots) if (d.demolished) evacuate(d, held);
  // Plusieurs besoins d'un même bien dans un dépôt (une clé par entreprise, pour les licences) s'additionnent : chacun est
  // comparé au stock du dépôt après les besoins qui le précèdent (lot R2e : trois fermes d'un dépôt se partageaient le tampon
  // d'outils d'une seule, et tournaient une semaine sur deux à 50 %)
  const cumNeed = {}, carry = {};
  for (const t of targets) {
    if (t.cap) continue; // lot V4A-1c : un besoin public est servi par la centrale d'achat public seule (centralesWeek) ; sans preneur à la bourse, la Société l'importe (bourseNeeds), il n'y a plus d'ancien chemin
    const gk = t.depot.id + ':' + t.good + (t.noImport ? ':export' : '');
    cumNeed[gk] = (cumNeed[gk] || 0) + t.qty;
    let left = Math.min(t.qty, cumNeed[gk] - (t.depot.stock[t.good] || 0) - incomingTo(t.depot, t.good) - (carry[gk] || 0));
    if (left <= 0.01) continue;
    // Le stock d'avance de la Société se compte partout où elle en a : elle vend de chacun de ses dépôts. Le faire venir du port à l'entrepôt puis de l'entrepôt au port payait dix fois la même charrette (25 décembre 2026)
    if (t.own) { left -= state.depots.reduce((s, d) => s + (d.id !== t.depot.id && !d.mobile && !d.demolished ? sndOwnAt(d, t.good) : 0), 0) + sumQty(state.inTransit, x => x.good === t.good && !x.contract && !x.project && x.to !== t.depot.id) + sumQty(state.transports, x => x.good === t.good && !x.contract && !x.project && x.to !== t.depot.id); if (left <= 0.01) continue; }
    else {
      // Tout besoin, au port compris, se sert d'abord dans le pays, au plus proche, avant d'importer :
      // chantiers, camps et ateliers prennent dans les entrepôts (avant leurs réserves) ; un entrepôt prend chez ses voisins
      // ce qui dépasse leurs propres besoins, dans la limite de sa place. Les stocks restés dans les dépôts de chantiers finis
      // ou de sites sont repris aussi.
      const isW = t.depot.warehouse;
      // Un chantier, un camp ou un atelier installé dans un entrepôt reste un besoin de site, servi en priorité
      const refill = isW && !t.project && !t.noImport;
      if (isW) left = Math.min(left, freeSpace(t.depot) / GOODS[t.good].tons + (GOODS[t.good].well ? Infinity : 0));
      const sources = state.depots.filter(w => w.id !== t.depot.id && !w.mobile && freeStockLogi(w, t.good) > 0.01); // lot V4E : freeStockLogi laisse à la centrale ce qu'elle possède dans son entrepôt ; le reste (la marchandise d'un autre) repart
      for (const w of byDistanceFrom(t.depot, sources)) {
        // Chaque source garde ce que ses propres chantiers, camps et ateliers attendent. Un entrepôt qui se remplit ne prend
        // que le surplus des autres (réserves comprises) ; un chantier, un camp, un atelier ou un contrat d'export peut prendre les réserves.
        const keep = (!w.warehouse || refill ? held : heldExport)[w.id + ':' + t.good] || 0;
        const take = lotDown(t.good, Math.min(lotUp(t.good, left), freeStockLogi(w, t.good) - keep)); // lots entiers
        if (take > 0.01) {
          addTransport(t.good, take, w.id, t.depot.id, t.project);
          left -= take;
          if (t.noImport) { // volume d'un contrat : on note d'où il part, pour la fiche du contrat
            const f = (state.exportFeed = state.exportFeed || {})[t.good] = state.exportFeed[t.good] || {};
            f[w.id] = (f[w.id] || 0) + take;
          }
        }
        if (left <= 0.01) break;
      }
      // Un besoin resté sans source : on note pourquoi le stock du pays ne vient pas (réservé aux besoins de son dépôt, ou déjà promis)
      if (left > 0.01) {
        const y = { reserved: [], promised: false };
        for (const w of state.depots) {
          if (w.id === t.depot.id || w.mobile || (w.stock[t.good] || 0) < 0.5) continue;
          if (freeStockLogi(w, t.good) <= 0.01) y.promised = true;
          else if (freeStockLogi(w, t.good) - ((!w.warehouse || refill ? held : heldExport)[w.id + ':' + t.good] || 0) <= 0.01) y.reserved.push(w.name);
        }
        state.supplyWhy[t.depot.id + ':' + t.good] = y;
      }
      carry[gk] = (carry[gk] || 0) + Math.max(0, left); // ce qui reste à servir ne compte pas deux fois pour le besoin suivant
      if (refill && t.depot.id !== port.id && t.reserve >= t.qty) continue; // une réserve d'entrepôt se remplit depuis le pays, jamais par une importation dédiée
    }
    if (left > 0.01 && t.noBuy) continue; // lot V4E-2 : le prix maximal de l'acheteur ne couvre pas le prix rendu de l'importation
    if (left > 0.01 && !GOODS[t.good].well && !t.noImport && t.lic && t.good !== 'tools') { // les outils ne demandent plus de licence (R2f) : la Société groupe et importe
      if (!bestRoute(t.good, t.depot)) continue; // ne s'importe pas (charbon, minerai, argile…) : pas de licence possible
      // Besoin d'une entreprise : la Société nationale n'importe que sous licence du Commerce
      const k = t.lic + '|' + t.good;
      const x = licNeeds[k] = licNeeds[k] || { lic: t.lic, good: t.good, left: 0, depot: t.depot };
      x.left += left;
      continue;
    }
    if (left > 0.01 && !GOODS[t.good].well && !t.noImport) {
      // Par la route la moins chère jusqu'à ce dépôt : la mer et le port, ou la terre et le poste frontière
      const b = bestRoute(t.good, t.depot);
      if (!b) continue;
      const k = t.good + '|' + b.route + '|' + (ROUTES[b.route].mode === 'sea' ? b.entry.id : 'frontière');
      shortfall[k] = (shortfall[k] || 0) + left;
    }
  }
  // Importations : le manque du pays, moins ce qui est en route et ce que produiront les exploitations.
  // Le stock du pays d'abord : s'il reste au moins une unité libre de ce bien quelque part (au-delà de ce que chaque dépôt garde
  // pour ses propres besoins), on attend qu'elle soit acheminée et consommée avant d'importer.
  const localLeft = {}, nationalFree = {};
  const freeInCountry = g => nationalFree[g] ?? (nationalFree[g] = state.depots.filter(d => !d.mobile).reduce((t, d) => t + Math.max(0, freeStockLogi(d, g) - (held[d.id + ':' + g] || 0)), 0));
  for (const k in shortfall) {
    const [g, r, at] = k.split('|');
    if (freeInCountry(g) >= LOGISTICS.minNationalStock) { state.importBlocked[g] = `en attente : ${qtyLabel(g, freeInCountry(g))} encore libres dans le pays, à acheminer avant d’importer`; continue; }
    const toPort = at === 'frontière' ? null : Number(at);
    if (!(g in localLeft)) localLeft[g] = localOutput(g) * LOGISTICS.importLeadWeeks;
    const local = Math.min(localLeft[g], shortfall[k]);
    localLeft[g] -= local;
    const coming = sumQty(state.ships, s => s.good === g && s.owner !== 'private' && !worksOwner(s.owner) && !commissionShip(s) && !s.license && ROUTES[s.route || 'bahari'].mode === ROUTES[r].mode && (s.land || (s.portId || state.port.depotId) === toPort));
    let qty = Math.ceil(shortfall[k] - coming - local); // un lot lourd part sur plusieurs navires à la fois (100 t chacun, placeImport)
    if (qty <= 0) continue;
    // Petite commande : inutile si une cargaison apporte déjà ce bien ; sinon on la passe (sans elle, le chantier attendrait)
    if (qty * GOODS[g].importPrice < LOGISTICS.minImportValue && state.ships.some(x => x.good === g && x.owner !== 'private' && !worksOwner(x.owner) && !commissionShip(x) && !x.license)) continue;
    // Les machines des améliorations : la Société les commande aux Ateliers et Chantiers du pays plutôt que de les importer (12 décembre 2026)
    if (g === 'machines') { state.importBlocked[g] = 'les machines se commandent aux Ateliers et Chantiers, par appel d’offres des chantiers'; continue; }
    if (regimeOf(g) === 'closed') { state.importBlocked[g] = 'importation fermée (politique commerciale, Commerce)'; continue; }
    if (qty > capLeft(g)) { qty = Math.floor(capLeft(g)); if (qty < 1) { state.importBlocked[g] = `plafond d’importation du mois atteint (${fmt(policyOf(g).cap || 0)} pour ${TRADE_FAMILIES[familyOf(g)].name.toLowerCase()}, politique commerciale)`; continue; } }
    const err = placeImport(g, qty, true, 'snd', r, null, toPort);
    if (err) state.importBlocked[g] = err;
    else { state.trade.imports[g] = (state.trade.imports[g] || 0) + qty; policyCount(g, qty); }
  }
  // Licences : une entreprise qui a besoin d'une importation nouvelle la demande au Commerce. Ce qui reste libre
  // dans les entrepôts du pays s'achète sans licence : on attend qu'il soit acheminé.
  for (const k in licNeeds) {
    const x = licNeeds[k];
    if (freeInCountry(x.good) >= LOGISTICS.minNationalStock) continue;
    const open = licOpen(x.lic, x.good);
    if (open) { if (open.status === 'pending') state.importBlocked[x.good] = state.importBlocked[x.good] || `licence d’importation en attente au Commerce (${open.name})`; continue; }
    requestLicense(x.lic, x.good, x.left, licMonthly(x.lic, x.good), x.depot.id);
  }
  shipLicenses();
  portTransit(held);
  exportSurplus(heldExport, held, targets);
}
// Lot V4E : le port et le poste frontière sont des zones de transit. Une fois la Société dotée d'un entrepôt, ce qu'elle a déchargé là et que personne n'attend
// (ni chantier, ni centrale, ni contrat) part à son entrepôt le plus proche qui a de la place et qui accepte le bien ; sans place, la marchandise reste au quai
// (le port plein arrête les navires, et la fiche du port dit que l'entrepôt de la Société est plein)
function portTransit(held) {
  state.transitBlocked = {};
  if (!sndHasWarehouse()) return;
  const dests = state.depots.filter(w => w.warehouse && !w.demolished && whOwner(w) === 'snd');
  const zones = [...allPorts().map(P => depotById(P.depotId)), state.border && depotById(state.border.depotId), ...Object.values(state.posts || {}).map(P => depotById(P.depotId)), ...warehouses().filter(whPrivate)].filter(Boolean); // et l'entrepôt d'une centrale : ce qui n'est pas à elle repart chez son propriétaire
  for (const P of zones) for (const g of Object.keys(P.stock)) {
    if (GOODS[g].well || GOODS[g].fleet) continue;
    let q = freeStockLogi(P, g) - (held[P.id + ':' + g] || 0) - siteHold(P, g);
    if (q < 1) continue;
    for (const w of byDistanceFrom(P, dests.filter(x => whAccepts(x, g, 'reserve')))) {
      if (q < 1) break;
      const n = lotDown(g, Math.min(q, freeSpace(w) / GOODS[g].tons));
      if (n >= 1) { addTransport(g, n, P.id, w.id); q -= n; }
    }
    if (q >= 1) (state.transitBlocked[P.id] = state.transitBlocked[P.id] || {})[g] = q; // sans place chez la Société
  }
}

// 4 b. Exportations : le surplus du port part vers les pays sous contrat, dans la limite du contrat et du quai
// Prix FOB : ce que l'acheteur paierait ailleurs (prix mondial et son fret habituel), moins le fret depuis Rasi
// Un voisin paie ce que lui coûterait son meilleur autre fournisseur (landPays, sim_pays.js)
const exportPrice = (g, partner) => (WORLD.land[partner] && WORLD.goods[g] ? landPays(partner, g) : GOODS[g].importPrice + (EXPORT.refFreightPerTon - ROUTES[partner].freightPerTon) * GOODS[g].tons) * (ROUTES[partner].transit ? 1 - transitFee() : 1);
// Les ports d'où part un export par mer : tous (ports modulaires). Il n'y a pas de port attitré : un contrat ou un accord part de chacun
// d'eux, dans la limite de son quai ; le volume du mois va au port le plus proche du stock qui a de la place (exportPort).
function exportPorts(g) {
  return allPorts().map(P => depotById(P.depotId));
}
// Le port où l'on achemine le volume d'un mois (qty) : le port le plus proche du plus gros stock libre du bien,
// jamais un port plein (sauf si tous le sont) ; sans stock, le plus proche du site qui produit le plus
function exportPort(g, qty = 1) {
  const ports = exportPorts(g);
  if (!ports.length) return null;
  let site = null, best = 0;
  for (const d of state.depots) { if (d.mobile) continue; const q = freeStockLogi(d, g); if (q > best) { best = q; site = d; } }
  if (!site) { const f = state.facilities.filter(x => FACILITIES[x.type].output === g).sort((a, b) => b.lastOutput - a.lastOutput)[0]; site = f ? depotById(f.depotId) : portDepot(); }
  const roomy = ports.filter(d => freeSpace(d) >= Math.max(1, qty) * GOODS[g].tons), list = roomy.length ? roomy : ports;
  return list.slice().sort((a, b) => cartDays(cellOf(a), cellOf(site)) - cartDays(cellOf(b), cellOf(site)))[0];
}
// Ce que les contrats et accords par mer d'un bien feront partir dans les 4 semaines qui viennent (en unités) ; une ligne d'accord sans
// plafond compte ce que les producteurs ont à vendre, au plus quatre semaines de quai
function exportPlan4(g) {
  let q = 0;
  for (const c of state.contracts) if (c.good === g && ROUTES[c.partner].mode === 'sea' && c.endDay > state.day) q += c.monthly / WEEKS_PER_MONTH * 4;
  for (const x of agreementSales()) if (x.good === g && x.sea) q += Number.isFinite(x.left) ? x.left : Math.min(exportSupply(g, x.price), exportPorts(g).reduce((t, d) => t + quayCapacity(portOf(d.id)), 0) * 4 / GOODS[g].tons);
  return q;
}
// La place (t) que les ports offrent à la production : le plan de 4 semaines moins leur stock et ce qui arrive
const exportIntake = g => Math.max(0, exportPlan4(g) - exportPorts(g).reduce((t, d) => t + (d.stock[g] || 0) + incomingTo(d, g), 0)) * GOODS[g].tons;
// Charge un bien sur les ports, d'abord celui qui a le plus de stock libre, chacun dans la limite de son quai restant.
// Rend ce qui part de chaque port (le stock et le quai sont déjà débités) et les motifs des ports qui avaient du stock sans pouvoir expédier.
function loadFromPorts(g, partner, ports, wanted, free, foodKeep, quayLeft) {
  const tf = tripFoodPerHead(g, partner), unitT = unitTonsOf(g, partner), sea = ROUTES[partner].mode === 'sea', parts = [], notes = [];
  let left = wanted;
  const docks = ports.filter(p => p.owner !== 'exp');
  for (const from of ports.slice().sort((a, b) => free(b) - free(a))) {
    if (left < 0.5) break;
    const avail = free(from);
    if (avail < 0.5) continue;
    const qd = quayOf(from, docks), post = sea ? null : postOf(partner), quay = sea ? (quayLeft[qd] ?? 0) / unitT : post ? postRoomT(post) / unitT : Infinity, foodFree = tf > 0 ? Math.max(0, (from.stock.food || 0) - foodKeep(from) - promisedFrom(from, 'food')) : Infinity;
    const raw = Math.min(left, avail, quay, tf > 0 ? foodFree / tf : Infinity), q = left < 1 && raw >= left - 1e-9 ? left : lotDown(g, raw); // lots entiers : on charge des unités entières (le reste d'un contrat part tel quel)
    if (q < 0.5) {
      if (quay < 0.5) notes.push(`quai de ${from.name} saturé cette semaine (${cargo(g, avail)} en stock là-bas)`);
      else notes.push(`${from.name} : manque ${cargo('food', Math.max(1, Math.ceil(Math.min(left, avail) * tf - foodFree)))} pour la traversée (${fmt(CATTLE_TRIP.foodKgPerDay)} kg par tête et par jour, ${fmt(ROUTES[partner].weeks * 7)} jours)`);
      continue;
    }
    if (sea && quay < Math.min(left, avail) - 0.5) { const P = portOf(qd), cap = P ? quayCapacity(P) : 0; notes.unshift(`${depotById(qd).name} ne charge que ${fmt(cap)} t par semaine : ${cargo(g, Math.min(left, avail) - q)} attendent, il faut un quai de plus`); }
    from.stock[g] -= q;
    if (sea) { quayLeft[qd] -= q * unitT; state.quayLoaded[qd] = (state.quayLoaded[qd] || 0) + q * unitT; quayNote(g, qd, 0, q * unitT); }
    else if (post) { post.tWeek = (post.tWeek || 0) + q * unitT; postCharge(partner, q * unitT, 'exp'); } // le poste dédouane aussi ce qui sort, facturé à la centrale d'export
    parts.push({ from, qty: q });
    left -= q;
  }
  return { parts, notes };
}
const exportDutyRate = g => TRADE_TAX.exportDutyGoods.includes(g) ? TRADE_TAX.exportDuty : 0;

function exportSurplus(held, heldAll = held, targets = []) {
  const quayLeft = {}; for (const P of allPorts()) quayLeft[P.depotId] = Math.max(0, quayCapacity(P) - (P.lastUnloadedT || 0)); // le quai sert aussi au chargement
  state.quayLoaded = {}; // tonnage chargé cette semaine, par port (alerte de quai saturé)
  for (const c of state.contracts) {
    const g = c.good;
    if (c.endDay <= state.day) { c.lastQty = 0; c.reason = null; continue; } // arrivé à terme : plus rien ne part (il sort au bilan du mois)
    c.weeks = [{ day: state.day - 7, qty: c.lastQty || 0, reason: (c.lastQty || 0) < c.monthly / WEEKS_PER_MONTH * 0.9 ? c.reason : null }, ...(c.weeks || [])].slice(0, 6);
    if (c.reason) c.lastShort = { day: state.day - 7, reason: c.reason };
    c.lastQty = 0;
    c.lastRevenue = 0;
    c.reason = null;
    const sea = ROUTES[c.partner].mode === 'sea';
    const ports = sea ? exportPorts(g) : [entryDepot(c.partner)].filter(Boolean);
    const loads = sea ? loadPoints(ports) : ports; // lot V4E-2 : et l'entrepôt de la centrale d'export, chargé sur le quai du port
    if (!ports.length) { c.reason = sea ? 'aucun port : il faut un quai (Transports › Ports)' : 'route de terre fermée : il faut un poste frontière (avant-poste nord)'; continue; }
    const main = sea ? exportPort(g, c.monthly) : ports[0]; // le port où l'on achemine le volume du mois
    c.fromId = main.id;
    c.sentFrom = [];
    const price = c.price ?? exportPrice(g, c.partner);
    if (price <= 0) { c.reason = `invendable : le fret depuis Rasi (${fmt(ROUTES[c.partner].freightPerTon * GOODS[g].tons)}) dépasse ce que l’acheteur paie`; continue; }
    const owned = exportSupply(g);
    // Rattrapage et avance : le plafond hebdomadaire n'est jamais sous le rythme normal (monthly ÷ semaines), mais s'il reste
    // du retard sur le mois (semaines manquées), on peut rattraper jusqu'au reste du mois exigé en une seule semaine, et même
    // l'expédier d'avance si le stock le permet.
    const weekPace = c.monthly / WEEKS_PER_MONTH, catchUp = Math.max(0, requiredVolume(c) - (c.monthDelivered || 0));
    // Lot R5b : les bêtes partent avec leurs vivres de voyage, pris au port ; sans eux, elles ne partent pas
    const wanted = Math.min(owned, Math.max(weekPace, catchUp));
    const free = d => (d.stock[g] || 0) - (held[d.id + ':' + g] || 0) + exportHeldAt(d, g) - promisedFrom(d, g);
    const load = loadFromPorts(g, c.partner, loads, wanted, free, d => held[d.id + ':food'] || 0, quayLeft);
    const qty = load.parts.reduce((t, x) => t + x.qty, 0);
    if (qty < 0.5) {
      c.reason = owned < 0.5 ? sndNoExport(g) : load.notes.length ? load.notes.join(' ; ') : contractShortReason(c, main, held);
      continue;
    }
    c.fromId = load.parts[0].from.id;
    c.sentFrom = load.parts.map(x => ({ id: x.from.id, qty: x.qty }));
    if (qty < wanted * 0.9 && /ne charge que/.test(load.notes[0] || '')) c.reason = load.notes[0]; // une partie seulement est partie : on dit pourquoi
    c.lastQty = qty;
    c.total += qty;
    c.monthDelivered = (c.monthDelivered || 0) + qty;
    c.lastRevenue = qty * price;
    const gl = c.guaranteeLoan && (state.loans || []).find(l => l.id === c.guaranteeLoan && l.stage === 9 && l.arrears > 0);
    if (gl) { const k = Math.min(gl.arrears, c.lastRevenue); gl.arrears -= k; flow('guaranteeSeized', k); extOut('guarantee', k); } // le prêteur se paie sur la vente
    for (const x of load.parts) sellExport(g, x.qty, price, false, c.partner, x.from);
  }
  // Accords commerciaux : l'excédent part chaque semaine, au prix de l'accord, dans la limite du plafond et du quai
  state.agreementSold = state.agreementSold || {};
  state.agreementWeek = {};
  const surplusLeft = {};
  for (const x of agreementSales()) {
    const g = x.good;
    const rec = state.agreementWeek[x.key] = { qty: 0, reason: null };
    if (x.left < 0.5) { rec.reason = 'plafond du mois atteint'; continue; }
    // L'acheteur étranger paie plus que le marché intérieur : les producteurs lui vendent d'abord (seuls les besoins des
    // chantiers, camps et ateliers restent gardés) ; sinon, seul l'excédent sur la demande intérieure part
    const first = state.prices && state.prices[g] && marketPrice(g) < x.price;
    if (!(g in surplusLeft)) surplusLeft[g] = first ? Infinity : nationalSurplus(g, targets);
    if (surplusLeft[g] < 0.5) { rec.reason = 'pas d’excédent : la demande intérieure (chantiers, ateliers, réserves' + (householdKeep(g) ? ', vivres des ménages' : '') + ') prend tout'; continue; }
    const border = x.sea ? null : borderDepot(x.a.country);
    const ports = x.sea ? exportPorts(g) : [border].filter(Boolean);
    if (!ports.length) { rec.reason = x.sea ? 'aucun port : il faut un quai' : 'route de terre fermée : il faut un poste frontière'; continue; }
    const main = x.sea ? exportPort(g, Number.isFinite(x.left) ? x.left : 1) : ports[0]; // le port où l'on achemine l'excédent
    const owned = exportSupply(g, x.price);
    if (owned < 0.5) {
      rec.reason = exportableStock(g) >= 0.5 ? `prix de l’accord (${fmt(x.price)}) sous le coût de revient des producteurs : rien n’est vendu à perte`
        : sndNoExport(g);
      continue;
    }
    const wanted = Math.min(owned, surplusLeft[g], x.left);
    const free = d => (d.stock[g] || 0) - ((first ? held : heldAll)[d.id + ':' + g] || 0) + exportHeldAt(d, g) - promisedFrom(d, g);
    const load = loadFromPorts(g, x.a.country, x.sea ? loadPoints(ports) : ports, wanted, free, d => heldAll[d.id + ':food'] || 0, quayLeft);
    const qty = load.parts.reduce((t, p) => t + p.qty, 0);
    if (qty < 0.5) {
      const enRoute = sumQty(state.transports, o => o.to === main.id && o.good === g);
      rec.reason = load.notes.length ? load.notes.join(' ; ') : enRoute > 0.5 ? `${cargo(g, enRoute)} en route vers ${main.name}` : `excédent pas encore acheminé vers ${main.name}`;
      continue;
    }
    surplusLeft[g] -= qty;
    rec.qty = qty;
    rec.revenue = qty * x.price;
    rec.from = load.parts.map(p => ({ id: p.from.id, qty: p.qty }));
    state.agreementSold[x.key] = (state.agreementSold[x.key] || 0) + qty;
    const rev = (state.agreementRevenue = state.agreementRevenue || {});
    rev[x.key] = (rev[x.key] || 0) + qty * x.price;
    // Notification : la première vente d'une ligne d'accord
    if (!x.l.started) {
      x.l.started = true;
      addLog(`Accord avec ${MARKETS[x.a.country].name} : l’excédent de ${GOODS[g].name.toLowerCase()} part désormais automatiquement (${cargo(g, qty)} cette semaine, à ${fmt(x.price)} l’unité, depuis ${load.parts.map(p => p.from.name).join(', ')}).`);
      toast(`Vente sous accord : ${GOODS[g].name.toLowerCase()} vers ${MARKETS[x.a.country].name}`);
    }
    for (const p of load.parts) sellExport(g, p.qty, x.price, true, x.a.country, p.from);
  }
  housesLoad(quayLeft); // les maisons de commerce chargent ce que l'État laisse de quai
}
// Une vente à l'étranger : le vendeur est l'entreprise qui a produit ce bien (son invendu), sinon la Société de distribution
function sellExport(g, qty, price, floor = false, partner = null, from = null) {
  {
    const duty = qty * price * (exportDutyRate(g) + fxA('exportLevy')); // droit de sortie, et prélèvement de l'office de commercialisation
    let fromEnt = 0;
    // La centrale d'export : ce qu'elle a acheté à la bourse (lot V4-B6 : le vieux stock de la Société ne part plus en direct : elle l'offre à la bourse) et fait venir au port ; la Société nationale encaisse le prix de la vente
    fromEnt += exportCentralSell(g, qty - fromEnt, price, duty / qty, partner, from);
    // L'or n'entre que pour ce qui a réellement un vendeur : le producteur encaisse, le droit de sortie va au Trésor
    const revenue = fromEnt * price;
    flow('exportDuty', fromEnt / Math.max(1e-9, qty) * duty);
    flow('goldIn', revenue);
    extIn('exports', revenue);
    recordSale(g, fromEnt, revenue, 'export', partner);
    qty = fromEnt;
    state.trade.exports[g] = (state.trade.exports[g] || 0) + qty;
    gflow(g, 'export', qty); tradeNote(true, g, qty, revenue, { etat: 1 }, partner || 'bahari');
  }
}

// ---------- Le fleuve : Société des transports fluviaux (12 décembre 2026) ----------
// Le trajet sur l'eau (fleuve, lagune, canaux) est dans sim_fleuve.js (waterPath)
function riverCompany() {
  if (state.stf) return state.stf;
  state.treasury -= RIVER.capital; // le capital de départ, apporté par le Trésor
  state.stf = { cash: RIVER.capital, capital: RIVER.capital, barges: RIVER.startBarges, factor: 1, ordered: [], free: 0, week: { revenue: 0, wages: 0 }, cum: { revenue: 0, wages: 0, barges: 0 }, months: [], monthIdx: Math.floor(state.day / 30.44), cur: { t: 0, revenue: 0, cost: 0, cap: 0 }, waitT: 0 };
  addLog(`${RIVER.name} fondée (capital ${fmt(RIVER.capital)}, apporté par le Trésor).`);
  return state.stf;
}
// Le transporteur d'un trajet reçoit son prix : la Société des charrettes, ou la compagnie du fleuve
function carrierBill(carrier, fee) { if (!(fee > 0)) return; if (carrier && carrier.startsWith && carrier.startsWith('rail:') && carrier.includes('*')) { for (const part of carrier.slice(5).split('+')) { const [id, sh] = part.split('*'), L = railLines().find(x => x.id === +id); if (L) railBill(L, fee * +sh); } return; } // deux lignes par une jonction
  if (carrier && carrier.startsWith && carrier.startsWith('riv|')) { const [, k, s, f, P, Q, c] = carrier.split('|'), S = transportOwner(k), toll = fee * (+c || 0), rest = fee * (1 - s - f) - toll; if (toll > 0) riverToll(toll); if (S) boatBill(S, fee * s); else if (state.snt) sntBill(fee * s); else flow('cartage', fee * s); for (const id of [P, Q]) riverDues(+id, fee * f / 2); if (rest > 1e-9) { if (state.snt) sntBill(rest); else flow('cartage', rest); } return; } // un batelier, les deux ports fluviaux, et les charrettes des deux bouts
  if (carrier && carrier.startsWith && carrier.startsWith('stf*')) { const s = +carrier.slice(4); if (state.stf) boatBill(state.stf, fee * s); if (state.snt) sntBill(fee * (1 - s)); else flow('cartage', fee * (1 - s)); return; } // le fleuve, avec une charrette avant ou après
  const L = carrier && carrier.startsWith && carrier.startsWith('rail:') ? railLines().find(x => 'rail:' + x.id === carrier) : null; if (L) railBill(L, fee); else if (carrier === 'stf' && state.stf) boatBill(state.stf, fee); else if (state.snt) sntBill(fee); else flow('cartage', fee); }
// Un trajet par le fleuve entre deux ports fluviaux : jours (aller et retour), prix à la tonne (calé sur la charrette, baissé par la compagnie)
function riverTrip(a, b, g) {
  const W = waterPath(a, b); if (!W) return null; const { km, goDays, backDays, toll } = W;
  const cartPerT = landCost(g, a, b) / Math.max(1e-9, GOODS[g].tons);
  const opPerT = (RIVER.crew.N * WAGES.N + RIVER.crew.Q * WAGES.Q) / 30 * (goDays + backDays + 1) / bargeLoad(); // coût d'exploitation d'un voyage, à la tonne
  return { km, toll, goDays, roundDays: goDays + backDays + 1, cartPerT, perT: Math.max(opPerT, cartPerT * riverLow()), opPerT };
}
// Le chemin par le fleuve (26 décembre 2026) : une charrette mène au port fluvial, le chaland descend ou remonte, une charrette finit le trajet. Avant, il fallait que le départ et l'arrivée soient deux ports fluviaux.
// Le fleuve gagne quand le trajet entier revient moins cher que la charrette ; la batelier prend alors neuf dixièmes de ce que la charrette laisse, jamais sous son coût. Ce qui se gâte ne le prend que s'il va plus vite.
const riverPorts = () => state.stf ? state.depots.filter(d => d.riverPort) : [];
let riverMemo = { day: -1 };
function riverRoute(from, to, g) {
  if (riverMemo.day !== state.day || riverMemo.st !== state) riverMemo = { day: state.day, st: state, L: riverPorts(), m: new Map() };
  const L = riverMemo.L; if (L.length < 2) return null; const key = from.id + '|' + to.id + '|' + g; if (riverMemo.m.has(key)) return riverMemo.m.get(key);
  const T = GOODS[g].tons, direct = landCost(g, from, to) / Math.max(1e-9, T), A = cellOf(from), B = cellOf(to), dd = cartDays(A, B); let best = null;
  if (direct > 0) for (const P of L) { const a = landCost(g, from, P) / T; if (a >= direct) continue; for (const Q of L) {
    if (P === Q) continue; const b = landCost(g, Q, to) / T; if (a + b >= direct) continue; const R = riverTrip(P, Q, g); if (!R) continue;
    const dues = riverFee(P) + riverFee(Q), left = (direct - a - b - dues - R.toll) * RIVER.takes; if (left <= 0) continue; const perT = Math.max(R.opPerT, Math.min(R.perT, left)), tot = a + b + dues + R.toll + perT, d1 = a > 0 ? cartDays(A, cellOf(P)) : 0, d2 = b > 0 ? cartDays(cellOf(Q), B) : 0, days = d1 + d2 + R.goDays + 0.5;
    if (tot >= direct * RIVER.wins || GOODS[g].perishable && days > dd || best && tot >= best.tot) continue; best = { P, Q, R, perT, left, dues, cartT: a + b, tot, days, legs: [[from, P, d1], [Q, to, d2]].filter(x => x[2] > 0) }; } }
  riverMemo.m.set(key, best); return best;
}
// ---------- Le rail (12 décembre 2026) ----------
// Les cases d'une ligne droite entre deux cases (pas à pas, sans diagonale)
function railPath(a, b) {
  const out = [[a.x, a.y]]; let x = a.x, y = a.y;
  while (x !== b.x || y !== b.y) { if (Math.abs(b.x - x) >= Math.abs(b.y - y)) x += Math.sign(b.x - x); else y += Math.sign(b.y - y); out.push([x, y]); }
  return out;
}
// Le chantier d'une ligne : par km, travail et matériaux (RAIL.perKm), ×2 sur un col ou en montagne
function railSpec(a, b) {
  // Tracé comme une piste : le chemin le plus rapide (12 décembre 2026, décision de l'auteur), sinon la ligne droite
  const path = shortestPath(cellAt(a.x, a.y), cellAt(b.x, b.y)) || railPath(a, b), km = path.slice(1).reduce((t, c, i) => t + stepKm(path[i], c), 0), hard = path.some(([x, y]) => ['pass', 'mountain'].includes(cellAt(x, y).terrain));
  const f = hard ? 2 : 1, P = RAIL.perKm, materials = {};
  for (const g of ['rails', 'sawnWood', 'limestone', 'iron', 'tools']) materials[g] = Math.ceil(P[g] * km * (g === 'rails' || g === 'sawnWood' ? 1 : f));
  return { path, km, pass: path.some(([x, y]) => cellAt(x, y).terrain === 'pass'), materials,
    labor: { N: { monthMen: Math.ceil(P.N * km * f), max: 120 }, Q: { monthMen: Math.ceil((P.Q + P.T) * km * f), max: 12 } } }; // les ingénieurs T comptés avec les Q (les chantiers n'ont que des N et des Q)
}
const railLines = () => state.railLines || [];
// Le site d'acheteur d'une compagnie de chemin de fer à la bourse (son charbon, l'entretien de sa voie), à l'entrepôt de la capitale ; payé sur sa caisse
const railSite = L => centralSite(-81000000 - L.id, 'rail', 'rail:' + L.id, L.name, capitalDepot());
// Les lignes d'une gare : une gare de jonction en a plusieurs (13 décembre 2026 : embranchements)
const linesAt = d => d ? (d.lines || (d.lineId ? [d.lineId] : [])).map(id => railLines().find(L => L.id === id)).filter(Boolean) : [];
// Une ligne finie : une gare (un entrepôt) par case, une compagnie publique avec son capital (une locomotive et 10 wagons commandés)
function openRailLine(p) {
  const cumKm = [0]; for (let i = 1; i < p.path.length; i++) cumKm.push(cumKm[i - 1] + stepKm(p.path[i - 1], p.path[i]));
  const L = { id: state.nextId++, name: p.name, path: p.path, km: p.km, cumKm, fuelT: 0, pass: !!p.pass, stations: [], cash: RAIL.capital, capital: RAIL.capital,
    locos: 0, wagons: 0, ordered: [], factor: 1, free: {}, used: {}, demand: [], curDemand: {}, quotas: {}, months: [], monthIdx: Math.floor(state.day / 30.44), cur: { t: 0, revenue: 0, cost: 0, cap: 0 }, waitT: 0, openedDay: state.day };
  if (p.agency && agencyById(p.agency)) { agencyById(p.agency).cash -= RAIL.capital; agencySpent(agencyById(p.agency), RAIL.capital); } else state.treasury -= RAIL.capital;
  // Une gare par case ; une gare déjà là (une autre ligne) devient une gare de jonction : la nouvelle ligne est un embranchement, ses wagons
  // passent sur la grande ligne et comptent dans le quota de la gare de jonction (13 décembre 2026)
  for (const [x, y] of p.path) {
    let d = state.depots.find(w => w.x === x && w.y === y && w.station) || state.depots.find(w => w.x === x && w.y === y && w.warehouse && !w.lineId);
    if (!d) { d = { id: state.nextId++, name: `Gare ${dePlace(cellAt(x, y))}`, x, y, stock: {}, warehouse: true, reserve: {}, capacity: RAIL.stationCapacityT, carts: 0 }; state.depots.push(d); if (typeof assignWarehouseOwner === 'function') assignWarehouseOwner(d); }
    if (d.lineId && d.lineId !== L.id) { d.lines = [...new Set([...(d.lines || [d.lineId]), L.id])]; L.junctions = [...(L.junctions || []), d.id]; }
    else d.lineId = L.id;
    d.station = true; L.stations.push(d.id);
  }
  (state.railLines = state.railLines || []).push(L);
  { const cap = capitalDepot(), st = L.stations.map(depotById); L.fuelStation = (cap ? st.sort((a, b) => Math.hypot(a.x - cap.x, a.y - cap.y) - Math.hypot(b.x - cap.x, b.y - cap.y))[0] : st[0]).id; }
  railBuy(L, 1, 10);
  addLog(`${L.name} ouverte : ${fmt(L.km)} km, ${L.stations.length} gares${L.pass ? ', en double locomotive (elle passe un col)' : ''} ; une locomotive et 10 wagons commandés.`);
  afterMapChange();
}
// Achat de locomotives (Irin, par la mer) et de wagons : payés à l'étranger, en service dans 8 semaines
// Une locomotive arrive par la mer (débarquée dans un port relié au rail) ou par le nord (par un poste frontière relié au rail) : une ligne
// qui ne touche ni l'un ni l'autre, par elle-même ou par ses jonctions, n'en reçoit pas (13 décembre 2026, décision de l'auteur)
function railEntry(L) {
  const seen = new Set(), todo = [L];
  while (todo.length) {
    const x = todo.pop(); if (seen.has(x.id)) continue; seen.add(x.id);
    for (const id of x.stations) {
      const d = depotById(id); if (!d) continue;
      if (allPorts().some(P => { const pd = depotById(P.depotId); return pd && pd.x === d.x && pd.y === d.y; })) return { by: 'mer', d };
      if (state.offices.some(o => o.type === 'borderPost' && o.x === d.x && o.y === d.y)) return { by: 'le nord', d };
      for (const y of linesAt(d)) if (!seen.has(y.id)) todo.push(y);
    }
  }
  return null;
}
function railBuy(L, locos, wagons) {
  const cost = locos * RAIL.locoPrice + wagons * RAIL.wagonPrice;
  if (!(cost > 0) || L.cash < cost) return false;
  if (locos > 0 && !railEntry(L)) { if (!L.noEntryLogged) { L.noEntryLogged = true; addLog(`${L.name} : aucune locomotive ne peut arriver : la ligne ne touche ni un port ni un poste frontière, ni par elle-même ni par une jonction.`); } return false; }
  // Acheter, c'est importer (14 décembre 2026) : la compagnie commande, le navire (ou la caravane) apporte, elle paie le fret, la douane et le quai
  const ql = locos > 0 ? importQuote('loco', locos) : null, qw = wagons > 0 ? importQuote('wagon', wagons) : null;
  if (L.cash < (ql ? ql.cost : 0) + (qw ? qw.cost : 0)) return false;
  if (locos > 0 && placeImport('loco', locos, true, 'rail:' + L.id)) return false;
  if (wagons > 0) placeImport('wagon', wagons, true, 'rail:' + L.id);
  L.ordered.push({ locos, wagons, ship: true, readyDay: Math.max(ql ? ql.arriveDay : 0, qw ? qw.arriveDay : 0) });
  return true;
}
// Capacité d'une ligne dans un sens, par semaine (t) : trains par semaine × charge d'un train
// Charbon d'un aller et retour (t), double sur un col
// Le train brûle du charbon minéral dès qu'il coûte moins cher à chaleur égale ; L.fuelT se compte en tonnes de charbon de bois
const railCoal = () => coalAround() && coalRatio('charcoal') < 1;
const railFuelPrice = () => railCoal() ? marketPrice('coal') * COAL.per.charcoal : marketPrice('charcoal');
const railFuelTrip = L => L.km * 2 / 100 * RAIL.charcoalPer100Km * (L.pass ? 2 : 1);
function railCapWeek(L, noFuel = false) {
  const sets = L.pass ? Math.floor(L.locos / 2) : L.locos;
  if (sets < 1 || L.wagons < 1) return 0;
  const oneWayDays = Math.max(0.5, (L.km / RAIL.kmh + L.stations.length * RAIL.stopHours) / RAIL.hoursPerDay);
  let trains = sets * 7 / (2 * oneWayDays + 0.5);
  // Un train ne part qu'avec son charbon chargé : la compagnie garde son charbon à la gare du bout sud, la plus proche de la capitale (L.fuelStation)
  if (!noFuel && L.fuelT !== undefined) trains = Math.min(trains, (L.fuelT || 0) / Math.max(1e-9, railFuelTrip(L)));
  return trains * Math.min(RAIL.trainT, Math.floor(L.wagons / sets) * RAIL.wagonT);
}
// Part d'une gare de départ sur un tronçon : demande des 6 derniers mois (refus compris) ; une gare sans passé : la moitié de sa part égale
function railShare(L, dir, leg, origin) {
  const key = dir + ':' + leg, Q = L.quotas[key];
  if (!Q) return 1;
  return Q[origin] ?? Q.newShare ?? 0;
}
function railQuotas(L) {
  const sum = {};
  for (const m of L.demand) for (const [k, v] of Object.entries(m)) { const [dir, leg, o] = k.split(':'); const kk = dir + ':' + leg; (sum[kk] = sum[kk] || {})[o] = (sum[kk][o] || 0) + v; }
  L.quotas = {};
  for (const [kk, by] of Object.entries(sum)) {
    const [dir, leg] = kk.split(':').map(Number), origins = [];
    for (let s = 0; s < L.stations.length; s++) if (dir > 0 ? s <= leg : s > leg) origins.push(String(s));
    const fresh = origins.filter(o => !(by[o] > 0)), eq = 1 / Math.max(1, origins.length), newShare = eq * RAIL.newStationShare;
    const total = origins.reduce((t, o) => t + (by[o] || 0), 0), rest = 1 - newShare * fresh.length, Q = { newShare };
    for (const o of origins) Q[o] = by[o] > 0 ? rest * by[o] / Math.max(1e-9, total) : newShare;
    L.quotas[kk] = Q;
  }
}
// Un trajet par le rail entre deux gares de la même ligne : ce qui part (t), dans la limite de la capacité et du quota de la gare de départ
function railShip(o, from, to, want) {
  // Sur une même ligne (la gare de jonction compte pour chacune de ses lignes)
  const A = linesAt(from), B = linesAt(to), same = A.find(L => B.includes(L));
  if (same) return railShipOn(same, o, from, to, want);
  // D'une ligne à l'autre par une gare de jonction : deux trajets, chacun dans sa capacité et son quota ; le prix et les jours s'additionnent
  for (const L1 of A) for (const L2 of B) {
    const J = L1.stations.map(depotById).find(d => d && linesAt(d).includes(L2));
    if (!J) continue;
    const r1 = railShipOn(L1, o, from, J, want, true), r2 = r1 && railShipOn(L2, o, J, to, want, true);
    if (!r1 || !r2) continue;
    const q = Math.min(r1.room, r2.room, want);
    const a = railShipOn(L1, o, from, J, q), b = railShipOn(L2, o, J, to, q);
    if (!(a.q > 1e-9) || !(b.q > 1e-9)) return { L: L1, q: 0 };
    return { L: L1, q: Math.min(a.q, b.q), fee: a.fee + b.fee, days: a.days + b.days, parts: [[L1.id, a.fee], [L2.id, b.fee]] };
  }
  return null;
}
function railShipOn(L, o, from, to, want, probe = false) {
  const i = L.stations.indexOf(from.id), j = L.stations.indexOf(to.id);
  if (i < 0 || j < 0 || i === j) return null;
  const dir = j > i ? 1 : -1, legs = []; for (let k = Math.min(i, j); k < Math.max(i, j); k++) legs.push(k);
  const capT = railCapWeek(L), wantT = want * tonsOf(o);
  let roomT = Infinity;
  for (const k of legs) { const key = dir + ':' + k + ':' + i; roomT = Math.min(roomT, capT * railShare(L, dir, k, String(i)) - (L.used[key] || 0)); }
  if (probe) return { room: Math.max(0, roomT / tonsOf(o)) };
  for (const k of legs) { const key = dir + ':' + k + ':' + i; L.curDemand[key] = (L.curDemand[key] || 0) + wantT; }
  const q = lotDown(o.good, Math.max(0, Math.min(want, roomT / tonsOf(o))));
  if (q <= 1e-9) { L.waitT += wantT; return { L, q: 0 }; }
  const t = q * tonsOf(o);
  for (const k of legs) { const key = dir + ':' + k + ':' + i; L.used[key] = (L.used[key] || 0) + t; }
  L.waitT += wantT - t; L.cur.t += t;
  const km = L.cumKm ? Math.abs(L.cumKm[j] - L.cumKm[i]) : Math.abs(j - i) * MAP.cellKm, cartPerT = landCost(o.good, from, to) / Math.max(1e-9, tonsOf(o));
  const opPerT = ((RAIL.crew.T * WAGES.T + RAIL.crew.Q * WAGES.Q + RAIL.crew.N * WAGES.N) / 30 / RAIL.hoursPerDay * (km / RAIL.kmh) * 2 + km / 100 * RAIL.charcoalPer100Km * railFuelPrice() * 2) * (L.pass ? 2 : 1) / RAIL.trainT;
  const days = Math.max(1, Math.ceil((km / RAIL.kmh + Math.abs(j - i) * RAIL.stopHours) / RAIL.hoursPerDay));
  return { L, q, fee: t * Math.max(opPerT, cartPerT * L.factor), days };
}
function railBill(L, fee) { L.cash += fee; L.cur.revenue += fee; plAdd(L, 'sales', fee); }
// Chaque semaine, pour chaque ligne : matériel livré, équipes, cantonniers, charbon, entretien ; flotte au besoin ; chaque mois, prix et quotas
function railWeek() {
  for (const L of railLines()) {
    L.ordered = L.ordered.filter(b => { if (b.ship || b.readyDay > state.day) return true; /* une commande importée entre en service à son arrivée (fleetArrive) */ L.locos += b.locos; L.wagons += b.wagons; addLog(`${L.name} : ${b.locos ? fmtP(b.locos) + ' locomotive(s) ' : ''}${b.wagons ? fmtP(b.wagons) + ' wagon(s) ' : ''}en service.`); return false; });
    const crewMonth = RAIL.crew.T * WAGES.T + RAIL.crew.Q * WAGES.Q + RAIL.crew.N * WAGES.N;
    const staffMonth = L.stations.length * (RAIL.stationCrew.Q * WAGES.Q + RAIL.stationCrew.N * WAGES.N) + RAIL.shopCrew.Q * WAGES.Q; // le personnel des gares et l'atelier de la ligne
    const wages = (L.locos * crewMonth + L.km / RAIL.cantonnierKm * WAGES.N + staffMonth) / WEEKS_PER_MONTH;
    L.cash -= wages; L.cur.cost += wages; toHH('wages', wages); plAdd(L, 'wages', wages);
    // Le charbon brûlé par les trains partis, puis le stock de la gare de la capitale refait (deux semaines de trains à pleine charge) ; l'entretien de la voie
    const usedT = Object.values(L.used).reduce((t, v) => Math.max(t, v), 0), trips = Math.ceil(usedT / RAIL.trainT - 1e-9);
    L.fuelT = Math.max(0, (L.fuelT || 0) - trips * railFuelTrip(L));
    // Son charbon et l'entretien de sa voie : la compagnie les achète elle-même à la bourse (14 décembre 2026), payés à l'arrivée sur sa caisse ;
    // ils sortent de son stock à leur coût d'achat
    const z = railSite(L), zd = depotById(z.depotId);
    const has = g => zd ? Math.max(0, Math.min(zd.stock[g] || 0, ownedBy(z, g))) : 0;
    const buy = (g, q) => { q = Math.min(q, has(g)); if (!(q > 1e-9)) return 0; const h = Math.max(1e-9, ownedBy(z, g)), c = (z.paidCost[g] || 0) * q / h, u = siteUse(z, g, q); zd.stock[g] = Math.max(0, (zd.stock[g] || 0) - u); L.cur.cost += c; plAdd(L, 'inputs', c); gflow(g, 'state', u); return u; };
    const fuelTarget = 2 * railCapWeek(L, true) / RAIL.trainT * railFuelTrip(L);
    L.fuelT += buy('coal', Math.max(0, fuelTarget - L.fuelT) * COAL.per.charcoal) / COAL.per.charcoal; // d'abord le charbon minéral qu'elle a en stock
    L.fuelT += buy('charcoal', Math.max(0, fuelTarget - L.fuelT));
    const fuel = railCoal() ? 'coal' : 'charcoal', fuelPer = fuel === 'coal' ? COAL.per.charcoal : 1;
    for (const [g, q] of Object.entries(RAIL.upkeepKmYear)) buy(g, q * L.km / 52);
    // Ses demandes à la bourse : le charbon qui manque à son stock visé, 4 semaines d'entretien ; dans la limite de sa caisse
    z.specs = []; z.bids = {}; let cash = Math.max(0, L.cash);
    for (const [g, q0] of [[fuel, fuelTarget], ...Object.entries(RAIL.upkeepKmYear).map(([g, q]) => [g, q * L.km / 52 * 4])]) {
      let q = Math.max(0, (g === fuel ? (q0 - L.fuelT) * fuelPer : q0) - ownedBy(z, g) - contractIncoming(z, g)); if (q * marketPrice(g) > cash) q = cash / Math.max(1e-9, marketPrice(g)); cash -= q * marketPrice(g);
      if (q > 0.05) z.specs.push({ g, flowMonthly: q, T: q, kind: 'inputs' });
    }
    // La flotte : ce qui a attendu, d'abord des wagons (10 par train), puis une locomotive (deux sur un col)
    if (L.waitT > RAIL.trainT * 0.5 && !L.ordered.length) {
      const sets = Math.max(1, L.pass ? Math.floor(L.locos / 2) : L.locos);
      const wantW = sets * RAIL.trainT / RAIL.wagonT - L.wagons, openW = (state.orders || []).some(o => o.client === 'rail:' + L.id && o.status === 'open');
      if (wantW >= 1 && ateliers().length) { if (!openW) placeOrder('rail:' + L.id, 'wagon', wantW, 8); } // les wagons viennent des Ateliers et Chantiers
      else if (wantW >= 1) railBuy(L, 0, wantW);
      else railBuy(L, L.pass ? 2 : 1, ateliers().length ? 0 : RAIL.trainT / RAIL.wagonT);
    }
    L.waitT = 0; L.used = {};
    const mi = Math.floor(state.day / 30.44);
    if (mi !== L.monthIdx) {
      L.demand.push(L.curDemand); if (L.demand.length > RAIL.quotaMonths) L.demand.shift(); L.curDemand = {};
      railQuotas(L);
      const m = { t: L.cur.t, profit: L.cur.revenue - L.cur.cost, use: L.cur.cap > 1e-9 ? L.cur.t / L.cur.cap : 0 }, p = L.months[L.months.length - 1], pp = L.months[L.months.length - 2];
      if (m.use > RAIL.fullUse || (p && pp && m.profit < p.profit && p.profit < pp.profit)) L.factor = Math.min(1, L.factor * (1 + RAIL.priceStep));
      else if (p && m.t > p.t + 1e-9 && m.profit >= p.profit - 1e-9) L.factor = Math.max(RAIL.minFactor, L.factor * (1 - RAIL.priceStep));
      L.months.push(m); if (L.months.length > 12) L.months.shift();
      L.monthIdx = mi; L.cur = { t: 0, revenue: 0, cost: 0, cap: 0 };
    }
    L.cur.cap += railCapWeek(L);
  }
}
// Les flux entre cases, pour le ministère des Transports : tonnes demandées ce mois et le mois passé, par paire de cases
function noteFlow(a, b, t) {
  const F = state.odFlows = state.odFlows || { m: Math.floor(state.day / 30.44), cur: {}, last: {} }, mi = Math.floor(state.day / 30.44);
  if (mi !== F.m) { F.last = F.cur; F.cur = {}; F.m = mi; }
  if (a.x === b.x && a.y === b.y) return;
  const k = [a.x + ',' + a.y, b.x + ',' + b.y].sort().join('>');
  F.cur[k] = (F.cur[k] || 0) + t;
}
// ---------- Société nationale de transport (phase 6) ----------
// Ce que gagne un charretier : la Société suit le prix habituel d'un N (wagesWeek), jamais moins que le barème de l'État
const driverPay = () => typeof state === 'undefined' || !state ? WAGES.N : Math.max(WAGES.N, (state.snt && state.snt.pay) || 0);
function createTransportCompany() {
  const T = NATIONAL_TRANSPORT;
  const capital = totalCarts() * TRANSPORT.driverWageMonth * T.capitalMonths;
  state.snt = { cash: capital, capital, advance: 0, dividends: 0, monthMargin: 0, week: { revenue: 0, wages: 0 }, cum: { revenue: 0, wages: 0, carts: 0 }, cartsBought: 0, plan: [], createdDay: state.day };
  return capital;
}
// Lot V4-L2 : le coût réel d'une charrette sur les prix du jour (gardé pour la journée : le tarif est lu des milliers de fois par semaine)
let cartCostMemo = { day: -1, v: null };
function cartCosts() {
  if (cartCostMemo.day === state.day && cartCostMemo.v) return cartCostMemo.v;
  const R = CART_REAL, W = { ...WAGES, N: driverPay() }, mp = g => (state.prices && state.prices[g]) || GOODS[g].importPrice; // le prix intérieur du bien (jamais marketPrice : il passe par le coût du charroi)
  const ration = R.rationSacsMonth * mp('food'); // un bœuf, un mois
  const herder = W.N / R.oxPerHerder; // le bouvier d'un bœuf, un mois
  const carriage = Object.entries(R.carriage).reduce((t, [g, q]) => t + q * mp(g), 0) + (W.Q + W.N) / WEEKS_PER_MONTH; // un charron et son apprenti, une semaine
  const ox = mp('cattle') * (1 + R.unfit) + R.trainWeeks / WEEKS_PER_MONTH * (ration + herder); // achat (les inaptes en sus) et dressage
  const unit = carriage + R.oxPerCart * ox; // une charrette neuve
  const day = (W.N + R.oxPerCart * (ration + herder)) / R.daysPerMonth + carriage / (R.carriageLifeYears * 365) + R.oxPerCart * ox / (R.oxLifeYears * 365);
  return (cartCostMemo = { day: state.day, v: { carriage, ox, ration, unit, day } }).v;
}
const cartDayCost = () => cartCosts().day;
// Le prix d'une charrette neuve à l'importation (carrosse et 2 bœufs dressés) suit les prix ; avant la partie, l'ancien prix
Object.defineProperty(GOODS.cart, 'importPrice', { configurable: true, get: () => typeof state !== 'undefined' && state && state.prices ? Math.round(cartCosts().unit) : 830 });
// Facturer un transport : la société encaisse
function sntBill(amount) {
  if (!state.snt || !(amount > 0)) return;
  state.snt.cash += amount; txn(state.snt, 'sale', amount, '', 0, 'transports facturés'); state.snt.week.revenue += amount; state.snt.cum.revenue += amount;
}
// Chaque semaine : les charretiers sont payés ; la société achète les charrettes qu'il faut aux entrepôts dont des transports attendent
function transportWeek() {
  const T = state.snt, N = NATIONAL_TRANSPORT;
  if (!T) return;
  // Seule entité qui embauche à la semaine : les charretiers ne sont payés que pour les charrettes qui roulent
  const busy = warehouses().reduce((t, w) => t + Math.ceil(w.cartsUsed || 0), 0);
  const wages = busy * TRANSPORT.driverWageMonth / WEEKS_PER_MONTH;
  T.busyCarts = busy;
  T.cash -= wages; txn(T, 'wages', -wages, '', 0, 'charretiers'); T.week.wages += wages; T.cum.wages += wages;
  // Le personnel de ses parcs à charrettes (un dresseur, deux bouviers chacun), payé chaque semaine
  const parks = sntParks(), parkPay = parks.length * (CART_PARK.crew.Q * WAGES.Q + CART_PARK.crew.N * WAGES.N) / WEEKS_PER_MONTH;
  if (parkPay > 0) { T.cash -= parkPay; txn(T, 'wages', -parkPay, '', 0, 'parcs de charrettes'); T.week.wages += parkPay; T.cum.wages += parkPay; toHH('wages', parkPay); }
  toHH('wages', wages);
  // Lot V4-L2 : les bœufs mangent chaque semaine, au travail ou non : 1 sac de vivres par bœuf et par mois (la pâture est comprise), pris dans l'entrepôt le mieux garni et payé
  // (14 décembre 2026) : la Société achète elle-même les vivres de ses bœufs à la bourse (sntSpecs), payés à l'arrivée ; ils sortent de son stock à leur coût
  const sacs = totalCarts() * CART_REAL.oxPerCart * CART_REAL.rationSacsMonth / WEEKS_PER_MONTH, fz = sntSite(), fw = depotById(fz.depotId);
  const fh = ownedBy(fz, 'food'), fq = Math.min(sacs, fh, fw.stock.food || 0), feedC = fq > 1e-9 ? (fz.paidCost.food || 0) * fq / Math.max(1e-9, fh) : 0, eaten = fq > 1e-9 ? siteUse(fz, 'food', fq) : 0;
  if (eaten > 1e-9) { fw.stock.food = Math.max(0, (fw.stock.food || 0) - eaten); gflow('food', 'state', eaten); T.week.feed = feedC; T.cum.feed = (T.cum.feed || 0) + feedC; }
  T.feedShort = Math.max(0, sacs - eaten); // les sacs qui ont manqué cette semaine (la fiche le dit)
  T.monthMargin += T.week.revenue - T.week.wages - (T.week.feed || 0);
  plAdd(T, 'sales', T.week.revenue); plAdd(T, 'wages', T.week.wages); plAdd(T, 'feed', T.week.feed || 0); // compte de résultat
  T.lastWeek = T.week; T.week = { revenue: 0, wages: 0, feed: 0 };
  // Charrettes au besoin (R2f) : pour chaque entrepôt dont des transports attendent, la Société compte les charrettes qu'il faut pour
  // écouler en `clearWeeks` semaines ce qui attend (en plus de ce qui roule déjà), moins celles qu'il a et celles déjà commandées ;
  // elle déplace d'abord ses charrettes oisives, puis commande le reste d'un coup, dans la limite de sa caisse (un mois de salaires gardé)
  T.plan = [];
  // Parc à charrettes (12 décembre 2026) : les charrettes dressées sortent du parc 8 semaines après l'assemblage (un carrosse et 2 bœufs)
  // Rien ne se déplace par magie (13 décembre 2026) : une charrette dressée part du parc vers son entrepôt à pied, au pas des bœufs ; les charrettes
  // oisives qu'on déplace d'un entrepôt à l'autre aussi. En route, elles comptent pour l'entrepôt qui les attend
  T.parc = (T.parc || []).filter(b => { if (b.readyDay > state.day) return true; const d = depotById(b.depotId) || capitalDepot(), k = b.parkId && (state.cartParks || []).find(x => x.id === b.parkId), from = (k && depotById(k.depotId)) || d;
    cartsWalk(from, d, b.n, `${fmtP(b.n)} charrette${b.n > 1 ? 's' : ''} dressée${b.n > 1 ? 's' : ''} sortent du parc${from !== d ? ` de ${from.name}` : ''} pour ${d.name}`); return false; });
  T.walking = (T.walking || []).filter(b => { if (b.arriveDay > state.day) return true; const d = depotById(b.depotId); if (d) d.carts = (d.carts || 0) + b.n; return false; });
  state.sntWants = {};
  const wageKeep = TRANSPORT.driverWageMonth * N.keepMonths;
  const atSea = () => state.ships.filter(x => x.good === 'cart' && x.owner === 'snt' && x.status !== 'done');
  let carrLeft = null; // les carrosses disponibles pour les bœufs à chercher, partagés entre les entrepôts
  for (const w of warehouses()) (w.waitRun = w.waitRun || []).unshift(w.waitCartWeeks || 0), w.waitRun.length = Math.min(w.waitRun.length, N.buyAfterWeeks);
  for (const w of warehouses().filter(x => x.waitCartWeeks > 1e-9).sort((a, b) => b.waitCartWeeks - a.waitCartWeeks)) {
    const have = Math.floor(w.carts || 0), ordered = atSea().filter(x => x.forDepot === w.id);
    const orderedN = ordered.reduce((t, x) => t + x.qty, 0);
    const need = Math.ceil((w.cartsUsed || 0) + w.waitCartWeeks / N.clearWeeks - 1e-9);
    const line = { id: w.id, name: w.name, waitT: w.waitT, need, have, ordered: orderedN, arrive: ordered.length ? Math.min(...ordered.map(x => x.arriveDay)) : null, moved: 0, bought: 0, cost: 0, short: null };
    T.plan.push(line);
    const walkN = T.walking.filter(b => b.depotId === w.id).reduce((t, b) => t + b.n, 0); line.walking = walkN;
    let missing = need - have - orderedN - walkN;
    if (missing < 1) continue;
    // D'abord, déplacer des charrettes oisives d'un autre entrepôt
    for (const [x, idle] of warehouses().filter(x => x !== w && !(x.waitCartWeeks > 1e-9)).map(x => [x, Math.floor((x.carts || 0) - Math.ceil(x.cartsUsed || 0) - 1)]).filter(([, n]) => n >= 1).sort((a, b) => cartDays(cellOf(a[0]), cellOf(w)) - cartDays(cellOf(b[0]), cellOf(w)))) { // la plus proche d'abord (24 décembre 2026)
      const n = Math.min(idle, missing);
      x.carts -= n; line.moved += n; missing -= n;
      cartsWalk(x, w, n, `${fmtP(n)} charrettes oisives de ${x.name} partent pour ${w.name}, où ${fmt(w.waitT)} t attendent`);
      if (missing < 1) break;
    }
    // Une pointe d'une ou deux semaines ne fait plus acheter : seul compte ce qui attend depuis trois semaines de suite (24 décembre 2026)
    missing = Math.min(missing, w.waitRun.length < N.buyAfterWeeks ? 0 : Math.ceil((w.cartsUsed || 0) + Math.min(...w.waitRun) / N.clearWeeks - 1e-9) - have - orderedN - walkN - line.moved);
    if (missing < 1) continue;
    // Puis assembler au parc : des carrosses (charronneries, ou importés) et 2 bœufs chacun, que la Société achète elle-même
    // à la bourse ; dressés 8 semaines. Ce qui est déjà au parc pour cet entrepôt compte.
    const inParc = T.parc.filter(b => b.depotId === w.id).reduce((t, b) => t + b.n, 0);
    missing -= inParc; line.parc = inParc;
    if (missing < 1) continue;
    // Le parc est un bâtiment : sans parc, ou ses places prises, la Société en fait bâtir un à cet entrepôt (sur sa caisse), puis importe en attendant
    // Le parc le plus proche qui a de la place, à moins de 5 jours de marche ; sinon la Société en fait bâtir un à cet entrepôt (dépôts répartis)
    const near = sntParks().map(k => ({ k, days: cartDays(cellOf(depotById(k.depotId) || w), cellOf(w)), free: sntParkFree(k) })).filter(x => x.free >= 1).sort((a, b) => a.days - b.days)[0];
    const kp = near && near.days <= CART_PARK.nearDays ? near.k : null, free = kp ? near.free : 0;
    if (!kp || free < Math.min(missing, CART_PARK.slots)) sntBuildPark(w, wageKeep * Math.max(1, busy));
    line.parkFree = free; line.park = kp ? (depotById(kp.depotId) || {}).name : null;
    if (kp) { const z = sntSite(kp), zd = depotById(z.depotId);
      // Ses propres carrosses et bœufs, achetés à la bourse et déjà payés : ils sortent de son stock à leur coût d'achat (aucun paiement ici)
      const has = g => zd ? Math.max(0, Math.min(zd.stock[g] || 0, Math.max(0, z.paid[g] || 0))) : 0;
      const take = (g, q) => { q = Math.min(q, has(g)); const P = Math.max(1e-9, z.paid[g] || 0), cost = (z.paidCost[g] || 0) * q / P; z.paid[g] -= q; z.paidCost[g] = Math.max(0, (z.paidCost[g] || 0) - cost); zd.stock[g] = Math.max(0, (zd.stock[g] || 0) - q); return { got: q, paid: cost }; };
      const own = Math.floor(T.carriages || 0);
      const n = Math.min(missing, free, Math.floor(own + has('carriage') + 1e-9), Math.floor(has('cattle') / CART_REAL.oxPerCart + 1e-9));
      if (n >= 1) {
        const fromOwn = Math.min(n, own); T.carriages = (T.carriages || 0) - fromOwn; // les carrosses des Ateliers, déjà payés
        const a = n - fromOwn > 0 ? take('carriage', n - fromOwn) : { paid: 0 }, b = take('cattle', n * CART_REAL.oxPerCart), paid = a.paid + b.paid;
        T.cum.carts = (T.cum.carts || 0) + paid; plAdd(T, 'capex', paid); // déjà payés à leur arrivée ; au compte de résultat quand ils servent
        T.parc.push({ depotId: w.id, parkId: kp.id, n, readyDay: state.day + CART_REAL.trainWeeks * 7, park: true });
        line.assembled = n; missing -= n;
        addLog(`${N.name} : ${fmtP(n)} charrette${n > 1 ? 's' : ''} assemblée${n > 1 ? 's' : ''} au parc pour ${w.name} (carrosses et bœufs : ${fmt(paid)}), en dressage 8 semaines.`);
      }
      // Ce qui manque encore, la Société le demande elle-même à la bourse pour son parc (sntSpecs)
      // Les carrosses en nombre se commandent aux Ateliers et Chantiers (une commande à la fois), s'ils les livrent dans les 8 semaines ;
      // sinon la Société les achète (bourse, importation). Les bœufs ne se cherchent que pour les carrosses là ou livrés sous 4 semaines.
      const oxenCan = has('cattle') >= CART_REAL.oxPerCart || !!bestRoute('cattle', zd || capitalDepot()) || state.facilities.some(f => !f.ruin && siteGoods(f).includes('cattle'));
      T.noOxenWeeks = oxenCan ? 0 : (T.noOxenWeeks || 0) + 1;
      const sntOrders = (state.orders || []).filter(o => o.client === 'snt' && o.status === 'open');
      if (oxenCan && missing >= 5 && ateliers().length && !sntOrders.length) {
        const q = atelierQuote('carriage', Math.ceil(missing), 8);
        if (q && q.due <= state.day + 8 * 7) { const o = placeOrder('snt', 'carriage', Math.ceil(missing), 8); if (o) sntOrders.push(o); }
      }
      const pendingC = sntOrders.reduce((t, o) => t + o.qty - o.done, 0), soonC = sntOrders.filter(o => o.dueDay <= state.day + 28).reduce((t, o) => t + o.qty - o.done, 0);
      if (carrLeft === null) carrLeft = Math.floor(T.carriages || 0) + soonC; // les carrosses des Ateliers, partagés entre les parcs
      const room = Math.max(0, sntParkFree(kp)), Wk = state.sntWants[kp.id] = state.sntWants[kp.id] || { carriage: 0, cattle: 0 }; // le parc ne demande que ce que ses places peuvent dresser
      const hasC = Math.floor(has('carriage') + 1e-9);
      const oxFor = Math.max(0, Math.min(missing, carrLeft + hasC, room)); carrLeft -= Math.max(0, oxFor - hasC);
      Wk.cattle += oxFor * CART_REAL.oxPerCart;
      if (oxenCan) Wk.carriage += Math.max(0, Math.min(missing, room) - Math.floor(T.carriages || 0) - pendingC);
      // Le parc attend 4 semaines ses carrosses et ses bœufs ; au-delà, la Société importe des charrettes complètes (bœufs dressés)
      w.parcWaitWeeks = missing >= 1 ? (w.parcWaitWeeks || 0) + 1 : 0;
      if (missing < 1 || w.parcWaitWeeks < 4) continue;
    }
    // Puis les charrettes dressées d'un Atelier, si elles coûtent moins que l'import ; elles viennent à pied de son parc
    missing -= buyPrivateCarts(w, missing, line, wageKeep * Math.max(1, busy));
    if (missing < 1) continue;
    // Puis commander le reste d'un coup ; elle garde un mois de salaires de ses charretiers (ceux d'aujourd'hui, des commandes en mer et des nouvelles)
    const inSea = atSea().reduce((t, x) => t + x.qty, 0);
    const affordable = n => { const q = importQuote('cart', n); return T.cash - q.cost >= Math.max(1, busy + inSea + n) * wageKeep ? q : null; };
    let n = missing, q = null;
    while (n >= 1 && !(q = affordable(n))) n--;
    if (n < 1) { line.short = `sa caisse (${fmt(T.cash)}) ne permet pas d’acheter ${fmt(missing)} charrette${missing > 1 ? 's' : ''} (${fmt(importQuote('cart', missing).cost)}) en gardant un mois de salaires de ses charretiers (${fmt(Math.max(1, busy + inSea + 1) * wageKeep)})`; continue; }
    const err = placeImport('cart', n, true, 'snt', null, w.id);
    if (err) { line.short = err; continue; }
    T.cartsBought += n; T.cum.carts += q.cost; line.bought = n; (T.importLog = T.importLog || []).push({ day: state.day, n }); T.importLog = T.importLog.filter(x => x.day > state.day - 365); line.cost = q.cost; line.arrive = q.arriveDay;
    if (n < missing) line.short = `sa caisse n’a permis d’acheter ${n > 1 ? `que ${fmt(n)} charrettes` : 'qu’une charrette'} sur ${fmt(missing)}, en gardant un mois de salaires de ses charretiers`;
    addLog(`${N.name} : ${fmt(n)} charrettes commandées pour ${w.name}, où ${fmt(w.waitT)} t attendent (${fmt(q.cost)}, arrivée le ${shortDate(q.arriveDay)}).`);
  }
}
// Les parcs à charrettes de la Société, et leurs places libres (les charrettes déjà en dressage au parc les occupent)
const sntParks = () => (state.cartParks || []).filter(k => k.owner === 'snt');
// Les places libres d'un parc (ou de tous) : les anciens dressages sans parc noté comptent au premier
const parkOfBatch = b => b.parkId || (sntParks()[0] || {}).id;
const sntParkFree = k => k ? CART_PARK.slots - ((state.snt && state.snt.parc) || []).filter(b => b.park && parkOfBatch(b) === k.id).reduce((t, b) => t + b.n, 0)
  : sntParks().reduce((t, x) => t + sntParkFree(x), 0);
// Des charrettes qui partent à pied d'un dépôt vers un autre : elles arrivent au bout des jours de marche des bœufs
function cartsWalk(from, to, n, text) {
  const T = state.snt;
  if (from === to || !from || !to) { if (to) to.carts = (to.carts || 0) + n; addLog(`${NATIONAL_TRANSPORT.name} : ${text}.`); return; }
  const days = Math.max(1, Math.ceil(cartDays(cellOf(from), cellOf(to))));
  (T.walking = T.walking || []).push({ depotId: to.id, from: from.id, n, arriveDay: state.day + days });
  addLog(`${NATIONAL_TRANSPORT.name} : ${text} (${fmtP(days)} jour${days > 1 ? 's' : ''} de marche).`);
}
// La Société achète les charrettes dressées d'un Atelier, la moins chère d'abord, si elle coûte moins que l'import et que sa caisse le permet
function buyPrivateCarts(w, missing, line, keep) {
  const T = state.snt; let got = 0;
  const unit = importQuote('cart', Math.max(1, missing)).cost / Math.max(1, missing);
  const offers = (state.cartParks || []).filter(k => k.owner === 'atelier' && k.ready >= 1).map(k => ({ k, a: ateliers().find(a => a.id === k.atelierId) })).filter(x => x.a).map(x => ({ ...x, price: parkCartPrice(x.a, x.k) })).sort((a, b) => a.price - b.price);
  for (const o of offers) {
    if (got >= missing || o.price >= unit) break;
    const n = Math.min(missing - got, Math.floor(o.k.ready + 1e-9), Math.floor(Math.max(0, T.cash - keep) / o.price));
    if (n < 1) continue;
    const v = n * o.price, c = o.k.readyCost * n / o.k.ready;
    T.cash -= v; T.cartsBought += n; T.cum.carts += v; plAdd(T, 'capex', v);
    o.a.cash += v; txn(o.a, 'sale', v, '', 0, 'charrettes'); o.a.cum.sales += v; o.k.ready -= n; o.k.readyCost = Math.max(0, o.k.readyCost - c);
    got += n; line.privBought = (line.privBought || 0) + n;
    cartsWalk(depotById(o.k.depotId) || w, w, n, `${fmtP(n)} charrette${n > 1 ? 's' : ''} dressée${n > 1 ? 's' : ''} achetée${n > 1 ? 's' : ''} à ${o.a.name} (${fmt(v)}) partent pour ${w.name}`);
  }
  return got;
}
// La Société fait bâtir un parc à l'entrepôt qui manque de charrettes, un chantier à la fois, si sa caisse couvre le devis en gardant un mois de salaires
function sntBuildPark(w, keep) {
  const T = state.snt;
  if (state.projects.some(p => p.type === 'cartPark' && p.ownerPay === 'snt' && ['draft', 'planned', 'queued', 'active'].includes(p.status))) return;
  if (T.parkTryDay !== undefined && state.day - T.parkTryDay < CART_PARK.retryDays) return;
  const tpl = PROJECTS.cartPark;
  const cost = Object.entries(tpl.materials).reduce((t, [g, q]) => t + q * marketPrice(g), 0) + Object.entries(tpl.labor).reduce((t, [k, l]) => t + l.monthMen * WAGES[k], 0);
  if (T.cash - cost < keep) return;
  T.parkTryDay = state.day;
  const p = newProjectRecord({ type: 'cartPark', name: `${tpl.name} : ${w.name}`, ministry: tpl.ministry, x: w.x, y: w.y,
    materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), ownerPay: 'snt' });
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return; }
  addLog(`${NATIONAL_TRANSPORT.name} fait bâtir un parc à charrettes à ${w.name} (sur sa caisse, environ ${fmt(cost)}).`);
}
// Capacité de charroi d'un entrepôt (t par semaine), sur ses trajets du moment (ou un trajet type d'une journée)
function cartCapacityWeek(w) {
  const trips = state.transports.filter(o => o.from === w.id || o.to === w.id);
  const perCart = trips.length ? trips.reduce((t, o) => t + cartTonsPerWeek(o), 0) / trips.length : CART_SURFACE.offroad.load * 7 / 2;
  return cartsInService(w) * perCart;
}
function transportHtml() {
  const T = state.snt;
  if (!T) return '<h3>Société des charrettes de Rasi</h3>' + note('Pas encore créée.');
  const L = T.lastWeek || { revenue: 0, wages: 0 }, m = WEEKS_PER_MONTH;
  let html = '<h3>Fonctionnement</h3><table>';
  html += row('Chef', leaderText(T.leader));
  html += row('Trésorerie', `<span class="${T.cash < 0 ? 'warn' : ''}">${fmt(T.cash)}</span>${T.advance ? ` · avance du Trésor ${fmt(T.advance)}` : ''}`);
  html += row('Charroi facturé', `${fmt(L.revenue * m)} / mois`);
  html += row('Salaires des charretiers', `${fmt(L.wages * m)} / mois (${fmtP(driverPay())} chacun, embauchés à la semaine : ${fmt(T.busyCarts || 0)} charrettes en route sur ${fmt(totalCarts())})`);
  html += row('Marge', `${fmtSigned((L.revenue - L.wages) * m)} / mois`);
  // Marché du transport (12 décembre 2026) : l'ordre public de priorité, les porteurs et les pénalités de la semaine
  const dec = state.transportDecree || 0;
  html += row('Ordre public de priorité', [0, 1, 2, 3, 4, 5, 6].map(k => `<button class="small${k === dec ? ' on' : ''}" data-action="transport-decree" data-k="${k}">${k ? TRANSPORT_CLASSES[k] : 'Aucun'}</button>`).join(' ')
    + `<br><small>Quand les charrettes manquent : vivres, chantiers, bâtiments alimentaires, bâtiments de la construction, outils, le reste au plus offrant, transferts entre entrepôts. L’ordre public fait passer une classe en tête.</small>`);
  const PW = state.portersWeek, PN = state.penaltiesWeek;
  if (PW && PW.n) html += row('Porteurs (semaine)', `${fmtP(PW.n)} porteurs, ${fmt(PW.t)} t, ${fmt(PW.cost)} payés aux indépendants`);
  if (PN && (PN.carrier || PN.seller)) html += row('Pénalités de retard (semaine)', `transporteur ${fmt(PN.carrier)} · vendeurs ${fmt(PN.seller)}`);
  html += row('Investissements', `${fmt(T.cartsBought || 0)} charrettes achetées (${fmt(T.cum.carts || 0)})`);
  const parcN = (T.parc || []).reduce((t, b) => t + b.n, 0);
  const parks = sntParks(), parkP = state.projects.find(p => p.type === 'cartPark' && ['planned', 'queued', 'active'].includes(p.status));
  html += row('Parcs à charrettes', parks.length ? `${fmtP(parks.length)} (${parks.map(k => (depotById(k.depotId) || { name: '?' }).name).join(', ')}), ${fmtP(Math.max(0, sntParkFree()))} place${sntParkFree() > 1 ? 's' : ''} libre${sntParkFree() > 1 ? 's' : ''} sur ${fmtP(parks.length * CART_PARK.slots)} · personnel ${fmt(parks.length * (CART_PARK.crew.Q * WAGES.Q + CART_PARK.crew.N * WAGES.N))} / mois` : 'aucun : la Société importe ses charrettes complètes' + (parkP ? ` · un parc en chantier (${parkP.name})` : ''));
  const walk = (T.walking || []).reduce((t, b) => t + b.n, 0);
  const Wv = Object.values(state.sntWants || {}).filter(x => x && typeof x === 'object'), wantC = Wv.reduce((t, x) => t + (x.carriage || 0), 0), wantB = Wv.reduce((t, x) => t + (x.cattle || 0), 0);
  if (walk > 0) html += row('En route à pied', `${fmtP(walk)} charrette${walk > 1 ? 's' : ''} vers leur entrepôt (du parc, ou oisives déplacées)`);
  const priv = (state.cartParks || []).filter(k => k.owner === 'atelier');
  if (priv.length) html += row('Parcs des Ateliers', priv.map(k => { const a = ateliers().find(x => x.id === k.atelierId); return a ? `${a.name} : ${fmtP(k.ready)} prête${k.ready > 1 ? 's' : ''} à ${fmt(parkCartPrice(a, k))}, ${fmtP((k.training || []).reduce((t, b) => t + b.n, 0))} en dressage` : ''; }).join(' · '));
  html += row('Au parc (dressage)', parcN ? `${fmtP(parcN)} charrette${parcN > 1 ? 's' : ''}, la première sort le ${shortDate(Math.min(...T.parc.map(b => b.readyDay)))}` : 'aucune' + (wantC + wantB > 0 ? ` · elle cherche à la bourse ${fmtP(wantC)} carrosses et ${fmtP(wantB)} bœufs` : ''));
  const sea = state.ships.filter(x => x.good === 'cart' && x.owner === 'snt' && x.status !== 'done');
  html += row('Charrettes en mer', sea.length ? `${fmt(sea.reduce((t, x) => t + x.qty, 0))} (${sea.length} commande${sea.length > 1 ? 's' : ''}, la première arrive le ${shortDate(Math.min(...sea.map(x => x.arriveDay)))})` : 'aucune');
  html += row('Dividendes versés', fmt(T.dividends || 0));
  html += row('Tarif', `${(Math.round(cartDayCost() * 10) / 10).toLocaleString('fr-FR')} par charrette et par jour (charretier, ration des bœufs, bouviers, usure du carrosse et des bœufs), aller et retour, plus une demi-journée de manutention et ${fmt(CART_TARIFF.wear * 100)} % d’usure ; à l’aller seul, environ ${(Math.round(cartDayCost() / (CART_SURFACE.offroad.load * CART_SURFACE.offroad.speed * WALK_KM_PER_DAY) * 100) / 100).toLocaleString('fr-FR')} par tonne et par km hors piste, ${(Math.round(cartDayCost() / (CART_SURFACE.track.load * CART_SURFACE.track.speed * WALK_KM_PER_DAY) * 100) / 100).toLocaleString('fr-FR')} sur piste`);
  html += '</table>';
  // Ce qu'il faudrait, ce qui est commandé, ce que la caisse empêche (R2f)
  const plan = T.plan || [];
  if (plan.length) {
    html += `<h4>Entrepôts dont des transports attendent des charrettes</h4><table><tr><th>Entrepôt</th><th>En attente</th><th>Charrettes qu’il faut</th><th>Il en a</th><th>Commandées</th><th>Cette semaine</th><th>Ce qui manque</th></tr>`;
    for (const l of plan) {
      const miss = Math.max(0, l.need - l.have - l.ordered - l.moved - l.bought);
      html += `<tr><td>${l.name}</td><td>${fmt(l.waitT)} t</td><td>${fmt(l.need)}</td><td>${fmt(l.have)}</td><td>${l.ordered || l.bought ? `${fmt(l.ordered)}${l.arrive ? ` (le ${shortDate(l.arrive)})` : ''}` : '—'}</td>`
        + `<td>${l.moved ? `${fmt(l.moved)} déplacée${l.moved > 1 ? 's' : ''}` : ''}${l.moved && l.bought ? ', ' : ''}${l.bought ? `${fmt(l.bought)} commandée${l.bought > 1 ? 's' : ''} (${fmt(l.cost)})` : ''}${!l.moved && !l.bought ? '—' : ''}</td>`
        + `<td>${l.short ? `<span class="warn">${l.short}</span>` : miss ? `${fmt(miss)}` : 'rien'}</td></tr>`;
    }
    html += '</table>';
  } else html += note('Aucun transport n’attend de charrette cette semaine.');
  return html + note(`La société sert l’État (ses chantiers et la Société de distribution), les entreprises publiques et le privé ; elle facture chaque trajet au temps et à la charge (${(Math.round(cartDayCost() * 10) / 10).toLocaleString('fr-FR')} par charrette et par jour), embauche ses charretiers à la semaine (seule entité à le faire : on ne paie que les charrettes qui roulent), verse un dividende au Trésor au même taux que les entreprises publiques, et achète au besoin : chaque semaine, pour chaque entrepôt dont des transports attendent, elle compte les charrettes qu’il faut pour écouler en ${fmt(NATIONAL_TRANSPORT.clearWeeks)} semaines ce qui attend, déplace d’abord ses charrettes oisives, puis commande le reste d’un coup (plusieurs commandes peuvent être en mer) ; sa limite est sa caisse, qui garde toujours ${fmt(NATIONAL_TRANSPORT.keepMonths)} mois de salaires de ses charretiers. Les flux sont sur la carte (calque « Flux »), en rouge quand l’entrepôt de départ est saturé.`);
}

// Lot V4E-2 : le délai réel d'une cargaison de la Société, de la commande à son arrivée au mouillage (caravane : au déchargement) (les 4 dernières par bien : sa prévision du flux régulier)
function recordSndDelay(s) {
  if (s.owner !== 'snd' || !state.snd || !(s.orderDay >= 0)) return;
  const h = state.snd.delays = state.snd.delays || {}, l = h[s.good] = h[s.good] || [];
  l.unshift(state.day - s.orderDay);
  l.length = Math.min(l.length, SPREAD.delaysKept);
}
// 2. Les navires arrivés mouillent devant le port
function advanceShips() {
  postsWeek(); portAuthWeek();
  for (const P of Object.values(state.posts || {})) { P.last = { t: P.tWeek || 0, jam: P.jam || 0 }; P.tWeek = 0; P.heads = 0; P.jam = 0; } // le débit du poste se compte par semaine
  for (const s of state.ships) {
    if (s.status === 'order' && state.day >= s.orderUntil) s.status = 'sea'; // la commande est passée : le navire chargé repart (R1b)
    if (s.status !== 'sea' || state.day < s.arriveDay) continue;
    if (s.land) {
      // Caravane : elle décharge au poste frontière (sans quai), ou attend que la route rouvre
      const d = borderDepot(s.route), P = postOf(s.route);
      if (!d) continue;
      if (P) { // le poste ne dédouane que 50 t (et 200 têtes) par semaine et par niveau : au-delà, la caravane attend en file de l'autre côté
        const t = s.qty * GOODS[s.good].tons, h = s.good === 'cattle' ? s.qty : 0;
        if (P.tWeek > 0 && (P.tWeek + t > postCapT(P) + 1e-9 || P.heads + h > POSTS.cattlePerLevel * P.level)) { P.jam = (P.jam || 0) + t; continue; }
        P.tWeek += t; P.heads += h;
        postCharge(s.route, t, s.owner === 'snd' || s.forTraders ? 'snd' : s.owner); // dédouanement
      }
      gflow(s.good, 'landed', s.qty); tradeIn(s, s.qty);
      if (s.owner === 'private') state.market.stock[s.good] = (state.market.stock[s.good] || 0) + s.qty;
      else if (s.forTraders) tradersReceive(s, s.qty);
      else if (GOODS[s.good].fleet && fleetArrive(s, s.qty)) { /* une locomotive, un wagon ou un chaland de sa compagnie */ }
      else if (s.forReserve && reserveStoreOf(s.good)) reserveReceive(s, s.qty);
      else if (s.owner === 'state' && !GOODS[s.good].fleet && !GOODS[s.good].migrants) stateReceive(d, s.good, s.qty, s.unitCost || importParity(s.good));
      else { d.stock[s.good] = (d.stock[s.good] || 0) + s.qty; sndReceive(s.good, s.qty, s.unitCost || importParity(s.good)); }
      s.status = 'done';
      recordSndDelay(s);
      if (s.owner !== 'private') addLog(`${s.name} arrive au poste frontière avec ${cargo(s.good, s.qty)}.`);
      if (s.supplierKey) recordSupplierDelay(s);
      continue;
    }
    s.status = 'anchor';
    if (s.anchorDay == null) { s.anchorDay = state.day; recordSndDelay(s); } // le compte des deux semaines libres commence à la première arrivée (R2g) ; le délai de la Société se mesure jusqu'ici, l'attente au quai ne gonfle pas son stock visé
    if (s.owner !== 'private') addLog(`Le navire ${s.name} mouille devant ${depotById(s.portId || state.port.depotId).name} avec ${cargo(s.good, s.qty)}.`);
  }
  state.ships = state.ships.filter(s => s.status !== 'done');
}

// 3. Déchargement dans la limite de la capacité du port, navires servis dans l'ordre d'arrivée
// Un bien manque-t-il sur un chantier en cours (ni sur place, ni en route) ?
function blocksASite(g) {
  return state.projects.some(p => {
    if (p.status !== 'active' || !p.materials || !(g in p.materials) || p.consumed[g] >= p.materials[g] - 1e-6) return false;
    const d = depotById(p.depotId);
    return d && (d.stock[g] || 0) + incomingTo(d, g) + commissionCover(p, g) < 1;
  });
}

// Fourniture régulière (contrat d'achat) : le délai de déchargement d'une cargaison, gardé pour la régularité du fournisseur
function recordSupplierDelay(s) {
  const [country, g] = s.supplierKey.split('|');
  const c = (state.suppliers[country] || {})[g];
  if (!c) return;
  const delay = Math.max(0, state.day - s.arriveDay);
  c.delayHist = [delay, ...(c.delayHist || [])].slice(0, RENEWAL.supplierDelayHist);
  if (delay > RENEWAL.supplierDelayOkDays) addLog(`${s.name} (fourniture de ${MARKETS[country].name}) : déchargé avec ${fmt(delay)} jours de retard sur l’arrivée prévue.`);
}
function unloadPort() {
  for (const P of allPorts()) unloadAt(P);
  portHoldWeek();
  anchorageWeek();
  state.ships = state.ships.filter(s => s.status !== 'done');
}

// ================= Mouillage : redirections et surestaries (R2g) =================
const demurrageBook = () => state.demurrage = state.demurrage || { total: 0, manual: 0, auto: 0, byPort: {} };
const shipTons = s => s.qty * GOODS[s.good].tons;
const shipPortId = s => s.portId || state.port.depotId;
// Un navire compte pour un port tant qu'il y mouille, ou qu'il y navigue après une redirection
const shipWaitsAt = (s, id) => !s.land && shipPortId(s) === id && (s.status === 'anchor' || (s.status === 'sea' && s.anchorDay != null));
const anchorAgeDays = s => s.anchorDay == null ? 0 : state.day - s.anchorDay;
const isStoredCargo = s => !GOODS[s.good].fleet && !GOODS[s.good].migrants && s.owner !== 'private' && !(s.forReserve && reserveStoreOf(s.good));
// La moitié de ce que le navire gagne par semaine de voyage (ANCHORAGE.rate) : fret de ce qui reste à bord, divisé par la durée du voyage (chargement et traversée)
function demurrageWeekly(s) {
  const r = s.route || 'bahari';
  return ANCHORAGE.rate * shipTons(s) * routeFreight(r, portOf(shipPortId(s))) / Math.max(1, IMPORT.loadingWeeks + ROUTES[r].weeks);
}
const demurrageLabel = { state: 'l’État', snd: 'la Société de distribution', snt: 'la Société de transport', private: 'les commerçants' };
function payDemurrage(s, c) {
  if (s.owner === 'state') state.pendingImports += c;
  else if (s.owner === 'snd') { state.snd.cash -= c; txn(state.snd, 'demurrage', -c, '', 0, ''); bookAdd(state.snd, 'demurrage', c); }
  else if (s.owner === 'snt') { state.snt.cash -= c; txn(state.snt, 'demurrage', -c, '', 0, ''); bookAdd(state.snt, 'demurrage', c); }
  else if (s.owner === 'private') state.traders.cash -= c;
  else if (houseCountry(s.owner)) houseFee(s.owner, c);
  else if (worksOwner(s.owner)) worksFee(s.owner, c);
  else return false;
  flow(s.owner === 'private' || houseCountry(s.owner) || worksOwner(s.owner) ? 'goldOutPrivate' : 'goldOutState', c);
  extOut('demurrage', c);
  const D = demurrageBook(), id = shipPortId(s), y = gameDate().getUTCFullYear();
  D.total += c; s.demurrage = (s.demurrage || 0) + c;
  const b = D.byPort[id] = D.byPort[id] || {};
  b[y] = (b[y] || 0) + c;
  return true;
}
// Combien de semaines pour décharger ce navire à ce port (tonnes devant lui, quai, place de l'entrepôt), traversée comprise pour un autre port
function portWaitWeeks(P, s) {
  const here = shipPortId(s) === P.depotId;
  const ahead = state.ships.filter(x => x !== s && shipWaitsAt(x, P.depotId) && (!here || (x.anchorDay ?? Infinity) <= (s.anchorDay ?? 0))).reduce((t, x) => t + shipTons(x), 0);
  const port = depotById(P.depotId), quay = Math.max(1, quayCapacity(P));
  const total = ahead + shipTons(s), room = Math.max(0, capacityOf(port) - stockTons(port));
  const excess = isStoredCargo(s) ? Math.max(0, total - room) : 0; // ce qui dépasse la place attend que l'entrepôt se vide, à la cadence du quai
  return (total + excess) / quay + (here ? 0 : CABOTAGE.weeks);
}
function sendShip(s, depotId, auto, why = '') {
  const from = depotById(shipPortId(s)), to = depotById(depotId);
  s.portId = depotId; s.status = 'sea'; s.arriveDay = state.day + CABOTAGE.weeks * 7;
  if (auto) s.autoRedirected = true; else s.manualRedirected = true;
  demurrageBook()[auto ? 'auto' : 'manual']++;
  addLog(`Le navire ${s.name} (${cargo(s.good, s.qty)}) quitte le mouillage de ${from.name} pour ${to.name}${why}.`);
}
// Le joueur envoie un navire au mouillage vers un autre port
function redirectShip(id, depotId) {
  const s = state.ships.find(x => x.id === id);
  if (!s || s.status !== 'anchor') return 'Ce navire n’est plus au mouillage.';
  if (s.owner === 'private') return 'Les navires des commerçants ne se redirigent pas.';
  if (!importPorts().some(P => P.depotId === depotId) || depotId === shipPortId(s)) return 'Ce port ne reçoit pas ce navire.';
  sendShip(s, depotId, false);
  return null;
}
// Chaque semaine : surestaries au-delà des deux semaines libres, puis départ seul vers le port qui décharge le plus tôt
function anchorageWeek() {
  for (const s of state.ships) {
    if (s.status === 'anchor' && s.anchorDay == null) s.anchorDay = state.day; // navire sans date de mouillage (commission) : le compte commence ici
    if (s.anchorDay == null || s.land || s.status === 'done' || commissionShip(s) || GOODS[s.good].migrants) continue; // lot BV4-7 : pas de surestaries pour les navires de passagers
    const free = ANCHORAGE.freeWeeks * 7, age = anchorAgeDays(s);
    if (age >= free + 7) {
      const c = demurrageWeekly(s);
      if (c > 0 && payDemurrage(s, c) && !s.demurrageLogged) {
        s.demurrageLogged = true;
        addLog(`Le navire ${s.name} attend depuis plus de ${fmt(ANCHORAGE.freeWeeks)} semaines : surestaries de ${fmt(c)} par semaine, payées par ${demurrageLabel[s.owner] || (worksOwner(s.owner) ? worksOwner(s.owner).name : transportOwner(s.owner) ? transportOwner(s.owner).name || RIVER.name : `la ${houseName(houseCountry(s.owner))}`)} à ${ROUTES[s.route || 'bahari'].name}, tant qu’il n’a pas fini de décharger.`);
      }
    }
    if (s.status === 'anchor' && age >= free && s.owner !== 'private' && !s.autoRedirected && !s.manualRedirected) {
      const here = portWaitWeeks(portOf(shipPortId(s)), s);
      const best = importPorts().filter(P => P.depotId !== shipPortId(s)).map(P => ({ P, w: portWaitWeeks(P, s) })).sort((a, b) => a.w - b.w)[0];
      if (best && best.w < here - 1e-9) sendShip(s, best.P.depotId, true, ` (attente estimée : ${fmt(Math.ceil(here))} semaines ici, ${fmt(Math.ceil(best.w))} là-bas, traversée comprise)`);
    }
  }
}
// Lot V4-L1 : une marchandise laissée au port paie un droit de stationnement (2 semaines libres, puis 0,5 par tonne et par semaine), payé par son propriétaire ; passé
// 6 mois, elle est saisie et vendue à la Société à 50 % du prix du marché : le produit revient au port, le propriétaire ne touche rien. La Société ne paie rien : le port est
// son entrepôt de départ (V4E). Ici, le propriétaire est une centrale dont l'entrepôt est le port. Le décompte repart de zéro quand le propriétaire en retire.
function portHoldWeek() {
  const H = state.portHold = state.portHold || {};
  const seen = new Set();
  for (const P of [...allPorts(), ...Object.values(state.posts || {})]) for (const z of centralSites()) {
    if (z.depotId !== P.depotId || z.atelier || z.etat) continue; // l'État ne se paie pas à lui-même de droit de stationnement ; un Atelier du port garde ses matières dans son propre stock (pas de droit de stationnement)
    const acct = centralAcctOf(z), d = depotById(P.depotId);
    for (const g in z.paid) {
      const q = Math.max(0, z.paid[g] || 0), k = z.id + '|' + g;
      if (!(q > 0.01)) continue;
      seen.add(k);
      const h = H[k];
      if (!h || q < h.q - 1e-6) H[k] = { q, since: state.day, fees: 0, good: g, site: z.id, port: P.depotId };
      else h.q = q;
      const w = Math.floor((state.day - H[k].since) / 7) - PORT_FEES.storageFreeWeeks;
      if (w > 0) { // une semaine de droit
        const fee = q * GOODS[g].tons * PORT_FEES.storagePerTWeek;
        entCost(acct, 'transport', fee); holdSink(P.depotId, fee); H[k].fees += fee;
        state.portFees = (state.portFees || 0) + fee;
      }
      if (state.day - H[k].since >= PORT_FEES.liquidateWeeks * 7) { // saisie et liquidation
        const amount = q * marketPrice(g) * PORT_FEES.liquidateShare, tons = q * GOODS[g].tons;
        const taken = Math.min(q, d.stock[g] || 0);
        if (taken > 0.01) {
          const pay = taken * marketPrice(g) * PORT_FEES.liquidateShare;
          state.snd.cash -= pay; txn(state.snd, 'buy', -pay, g, taken, 'marchandises saisies au port'); sndReceive(g, taken, marketPrice(g) * PORT_FEES.liquidateShare); holdSink(P.depotId, pay, 'liquidations');
          z.paid[g] = Math.max(0, z.paid[g] - taken); z.paidCost[g] = (z.paidCost[g] || 0) * (z.paid[g] / q);
          state.portLiquidated = (state.portLiquidated || 0) + pay;
          addLog(`Au port de ${d.name.replace(/^Port (de )?/, '')}, ${cargo(g, taken)} laissés plus de ${fmt(PORT_FEES.liquidateWeeks)} semaines à ${z.name || 'une centrale'} sont saisis et vendus à la Société à ${fmt(PORT_FEES.liquidateShare * 100)} % du prix du marché : ${fmt(pay)} reviennent au port, le propriétaire ne touche rien.`);
        }
        void amount; void tons;
        delete H[k];
      }
    }
  }
  for (const k in H) if (!seen.has(k)) delete H[k];
}
// ---------- Le relevé du commerce extérieur et des quais (27 décembre 2026) : douze années par bien, par client et par pays ; trois ans de mois ; deux ans de semaines ----------
// state.tradeLog : y[année] = { i, e : { bien: { client: [tonnes, valeur] } }, r : { pays: [t et valeur entrées, t et valeur sorties] }, q : { bien: [débarqué, chargé] }, p : { dépôt: [débarqué, chargé] }, fee, pay, sat, w }
const tradeLog = () => state.tradeLog || (state.tradeLog = { since: state.day, y: {}, m: [], w: [] });
const tradeYear = (y = gameDate().getUTCFullYear()) => { const L = tradeLog(); if (!L.y[y]) { L.y[y] = { i: {}, e: {}, r: {}, q: {}, p: {}, fee: 0, pay: 0, sat: 0, w: 0 }; const K = Object.keys(L.y).map(Number).sort((a, b) => a - b); while (K.length > 12) delete L.y[K.shift()]; } return L.y[y]; };
const tradeMonth = () => { const L = tradeLog(), d = gameDate(), k = d.getUTCFullYear() * 12 + d.getUTCMonth(); let m = L.m[L.m.length - 1]; if (!m || m.k !== k) { L.m.push(m = { k, day: state.day, it: 0, iv: 0, et: 0, ev: 0 }); if (L.m.length > 36) L.m.shift(); } return m; };
// Pour qui : une entreprise de travaux importe pour les chantiers qu'elle bâtit, et pour les maisons des bourgs qu'elle trace
function tradeFor(s) {
  const a = worksOwner(s.owner), g = s.good; if (!a) return { [commissionShip(s) ? 'commission' : houseCountry(s.owner) ? 'maisons' : transportOwner(s.owner) || s.owner === 'snt' ? 'transport' : s.license ? 'societes' : s.owner === 'private' || s.forTraders && (g === 'food' || SHELF_GOODS.includes(g)) ? 'commercants' : s.owner === 'atelier' ? 'societes' : s.owner === 'snd' || s.owner === 'cap' ? 'distribution' : 'etat']: 1 };
  const W = {}, add = (k, q) => { if (q > 0) W[k] = (W[k] || 0) + q; }, o = housingOffice();
  for (const p of state.projects) if (p.btp === a.id && p.materials && p.materials[g] > 0 && (p.status === 'active' || p.status === 'queued')) { const A = p.agency && agencyById(p.agency), T = btpTop(p), c = tenderClient(T); add(A ? A.kind === 'office' ? 'logement' : 'programmes' : c === 'district' ? 'districts' : c === 'etat' ? 'etat' : 'societes', siteLeft(p, g)); }
  if (o) for (const L of o.lots || []) if (L.a === a.id && L.st === 'town') add('logement', (PROJECTS.houseBlock.materials[g] || 0) * PROG.plan.per * 2);
  const t = Object.values(W).reduce((x, v) => x + v, 0); if (!(t > 0)) return { travaux: 1 }; for (const k in W) W[k] /= t; return W;
}
function tradeNote(out, g, q, v, who, land) {
  if (!(q > 0) || GOODS[g].migrants) return; const Y = tradeYear(), m = tradeMonth(), t = q * GOODS[g].tons, B = out ? Y.e : Y.i, G = B[g] = B[g] || {}, R = Y.r[land] = Y.r[land] || [0, 0, 0, 0];
  for (const k in who) { const c = G[k] = G[k] || [0, 0]; c[0] += t * who[k]; c[1] += v * who[k]; }
  R[out ? 2 : 0] += t; R[out ? 3 : 1] += v; m[out ? 'et' : 'it'] += t; m[out ? 'ev' : 'iv'] += v;
}
const tradeIn = (s, q) => tradeNote(false, s.good, q, q * (s.unitCost || importParity(s.good) || 0), tradeFor(s), s.route || 'bahari');
function quayNote(g, depotId, un, lo) { if (!(un + lo > 0)) return; const Y = tradeYear(), q = Y.q[g] = Y.q[g] || [0, 0], p = Y.p[depotId] = Y.p[depotId] || [0, 0]; q[0] += un; q[1] += lo; p[0] += un; p[1] += lo; }
// La semaine des quais : ce qu'ils pouvaient manier, ce qu'ils ont débarqué et chargé, ce qui attend au large
function quayLogWeek() {
  const L = tradeLog(), Y = tradeYear(), W = shipsWaiting(); let cap = 0, un = 0, lo = 0; for (const P of allPorts()) { cap += quayCapacity(P) || 0; un += P.lastUnloadedT || 0; lo += (state.quayLoaded || {})[P.depotId] || 0; Y.pay += quayStaffWeek(P); }
  const r = v => Math.round(v * 10) / 10; L.w.push({ day: state.day, cap: r(cap), un: r(un), lo: r(lo), wt: r(W.reduce((t, s) => t + shipTons(s), 0)), n: W.length, d: W.length ? Math.round(W.reduce((t, s) => t + anchorAgeDays(s), 0) / W.length) : 0 }); if (L.w.length > 104) L.w.shift();
  Y.w++; if (un + lo > cap * ALERTS.quayFill) Y.sat++;
}
function unloadAt(P) {
  P.full = false;
  let cap = quayCapacity(P);
  const catLeft = {}; for (const c of new Set(quayCats(P))) catLeft[c] = quayBonus(P, c); // le débit en plus de chaque catégorie équipée, pour ses seuls biens
  const cap0 = cap + Object.values(catLeft).reduce((t, x) => t + x, 0);
  const port = depotById(P.depotId);
  let room = Math.max(0, capacityOf(port) - stockTons(port)); // un entrepôt de port plein : les navires attendent au mouillage
  // Priorité : ce qui bloque un chantier, puis les équipes, les charrettes et les vivres des commerçants, puis les petites cargaisons
  // 23 décembre 2026 : les vivres passent avant les matériaux des chantiers, même quand ils bloquent un chantier : un grand programme ne doit pas affamer le pays
  // Lot R2c : les lots des chantiers saturent le quai ; les vivres passent en tête (lot V4A-1r : toujours, avant un bien non vital, la place du port étant comptée)
  const rank = s => commissionShip(s) ? 0 : s.good === 'food' ? 0.1 : ((blocksASite(s.good) && s.owner !== 'private' && !s.forTraders) || s.good === 'food' ? 0 : GOODS[s.good].migrants || GOODS[s.good].fleet || ((s.owner === 'private' || s.forTraders) && s.good === 'food') ? 1 : 2) * 1e6 + s.qty * GOODS[s.good].tons;
  const here = state.ships.filter(s => s.status === 'anchor' && (s.portId || state.port.depotId) === P.depotId);
  // Lot BV4-7 : les passagers. Un quai des voyageurs en débarque jusqu'à 200 par semaine sans prendre la capacité des quais commerciaux ;
  // sans lui, ils débarquent lentement sur les quais commerciaux (25 par semaine et par port, dans la capacité qui reste)
  { let pax = passengerQuayCap(P), slow = passengerQuaysAt(P) ? 0 : IMMIGRATION.slowUnload;
    for (const s of here.filter(x => GOODS[x.good].migrants).sort((a, b) => (a.anchorDay ?? 0) - (b.anchorDay ?? 0) || a.id - b.id)) {
      const g = GOODS[s.good], viaQuay = pax > 0;
      const n = Math.floor(Math.min(s.qty + 1e-9, viaQuay ? pax : Math.min(slow, cap / g.tons + 1e-9)));
      if (n <= 0) continue;
      s.qty -= n;
      if (viaQuay) pax -= n;
      else {
        slow -= n; cap -= n * g.tons;
        portDue(P, n * g.tons * quayFeePerT(P), s.owner);
      }
      arrive(g.migrants, n, cellOf(port), s);
      if (s.qty <= 1e-6) { s.status = 'done'; addLog(`Le navire ${s.name} a fini de décharger.`); }
    }
  }
  const queue = here.filter(s => !GOODS[s.good].migrants).sort((a, b) => rank(a) - rank(b));
  for (const s of queue) {
    const cat = quayCatOf(s.good), bonus = cat ? (catLeft[cat] || 0) : 0;
    if (cap + bonus <= 1e-9) continue;
    if (commissionShip(s)) { const u = unloadCommission(s, cap); cap -= u; if (u > 0) { tradeIn(s, u / GOODS[s.good].tons); quayNote(s.good, P.depotId, u, 0); } continue; }
    const g = GOODS[s.good];
    const whole = g.fleet || g.migrants; // une charrette ou une personne débarque entière
    const forRes = !!s.forReserve && !!reserveStoreOf(s.good);
    const stored = !whole && s.owner !== 'private' && !forRes; // la commande des commerçants entre aussi au stock du port (tradersReceive)
    const limit = stored ? Math.min(cap + bonus, room) : cap + bonus;
    const n = Math.min(s.qty, whole ? Math.floor(limit / g.tons) : limit / g.tons, forRes ? reserveRoomQ(s.good) : Infinity);
    if (n <= 0) { if (stored && room <= 1e-9) P.full = true; continue; }
    s.qty -= n;
    const viaGear = Math.min(bonus, n * g.tons); if (cat && viaGear > 0) catLeft[cat] -= viaGear; // d'abord le débit de l'équipement, puis celui du quai
    cap -= n * g.tons - viaGear;
    if (stored) room -= n * g.tons;
    // Droit de quai, payé par le propriétaire de la cargaison (l'État se le paie à lui-même)
    const fee = n * g.tons * quayFeePerT(P); // lot V4-L1 : coût des dockers plus 10 %
    portDue(P, fee, s.owner);
    if (s.owner === 'snd') { state.snd.cash -= fee; txn(state.snd, 'quay', -fee, '', 0, ''); bookAdd(state.snd, 'quay', fee); } // la Société paie son droit de quai
    if (s.owner === 'private') state.traders.cash -= fee; // les commerçants paient le leur
    if (s.owner === 'snt') { state.snt.cash -= fee; txn(state.snt, 'quay', -fee, '', 0, ''); bookAdd(state.snt, 'quay', fee); } // la société de transport aussi (ses charrettes)
    if (houseCountry(s.owner)) houseFee(s.owner, fee); // une maison de commerce
    if (worksOwner(s.owner)) worksFee(s.owner, fee); // une entreprise de travaux
    if (transportOwner(s.owner)) { const A = transportOwner(s.owner); A.cash -= fee; plAdd(A, 'inputs', fee); } // une compagnie de chemin de fer, la Société du fleuve
    gflow(s.good, 'landed', n); tradeIn(s, n); quayNote(s.good, P.depotId, n * g.tons, 0);
    if (s.owner === 'private') state.market.stock[s.good] = (state.market.stock[s.good] || 0) + n;
    else if (s.forTraders) tradersReceive(s, n); // importé par la Société pour les commerçants : livré et facturé
    else if (g.fleet && transportOwner(s.owner)) fleetArrive(s, n); // locomotives, wagons, chalands : en service chez leur compagnie
    else if (g.fleet) { const w = depotById(s.forDepot) || port; w.carts = (w.carts || 0) + n; } // les charrettes rejoignent leur entrepôt
    else if (g.migrants) arrive(g.migrants, n, cellOf(port), s); // les passagers rejoignent leur groupe au port
    else if (worksOwner(s.owner)) worksReceive(s, n, P); // à une entreprise de travaux : son stock au port, puis ses chantiers
    else if (houseCountry(s.owner)) houseReceive(s, n, P); // à une maison de commerce : ses charrettes la portent à son entrepôt
    else if (forRes) reserveReceive(s, n); // cargaison de la réserve stratégique : dans son entrepôt, à son prix d'achat
    else if (s.owner === 'state') stateReceive(port, s.good, n, s.unitCost || importParity(s.good)); // une commande de l'État : au marché, à son compte
    else { port.stock[s.good] = (port.stock[s.good] || 0) + n; sndReceive(s.good, n, s.unitCost || importParity(s.good)); }
    if (s.qty <= 1e-6) {
      s.status = 'done';
      if (s.owner !== 'private') addLog(`Le navire ${s.name} a fini de décharger.`);
      if (s.supplierKey) recordSupplierDelay(s);
    }
  }
  P.lastUnloadedT = cap0 - cap - Object.values(catLeft).reduce((t, x) => t + x, 0);
}

// Qui paie le transport d'un ordre sans contrat : un Atelier (ses livraisons), une centrale (sa caisse), sinon la Société de distribution
function payOrderFee(o, fee) {
  const A = o.atelierPays ? ateliers().find(a => a.id === o.atelierPays) : null;
  if (A) { A.cash -= fee; txn(A, 'transport', -fee, o.good || ''); A.cum.transport = (A.cum.transport || 0) + fee; return; }
  if (o.payer) entCost(centralState().accts[o.payer], 'transport', fee); else if (o.project) haulBill(projectById(o.project), fee); else sndCarry(o.good, fee, NATIONAL_TRANSPORT.name);
}
// Une livraison à un chantier : son maître d'ouvrage la paie
function haulBill(p, fee) { if (!p) { state.snd.cash -= fee; bookAdd(state.snd, 'transport', fee); return; } siteSpent(p, fee); payProject(p, fee); if (statePaid(p) && !p.btp) noteWorksSpend(fee, p.ministry); }
// Le poids d'une unité d'un ordre : celui du bien, ou celui d'une machine (13 décembre 2026 : une charrette entière pour la pièce lourde, indivisible,
// et le reste compté 1,5 fois, encombrant)
const tonsOf = o => o.tonsEach || GOODS[o.good].tons;
// Marché du transport (12 décembre 2026) : la classe de priorité d'un ordre (1 à 7, TRANSPORT_CLASSES) ; 0 s'il relève de l'ordre public de priorité
function transportClass(o) {
  const dest = o.siteTo ? siteById(o.siteTo) : o.facility ? facilityById(o.facility) : null;
  const k = o.good === 'food' || o.good === 'meat' || GOODS[o.good].perishable ? 1 : // vivres : le poisson, le lait, la viande et les noix de palme en sont aussi (24 décembre 2026 ; ils passaient après les chantiers et se gâtaient à quai)
    (o.project || (dest && dest.kind === 'build')) ? 2 : dest && FOOD_SITES.includes(dest.type) ? 3
    : dest && BUILD_SITES.includes(dest.type) ? 4 : o.good === 'tools' ? 5
    : (!o.contract && !o.project && !o.facility && !o.siteTo && !o.payer) ? 7 : 6;
  return state.transportDecree && k === state.transportDecree ? 0 : k;
}
// Valeur d'un ordre à la tonne : ce que son payeur peut mettre (classe 6, au plus offrant)
const orderValuePerT = o => { const c = o.contract ? (findContract(o.contract) || {}).c : null; return (c ? c.unitPrice : marketPrice(o.good)) / Math.max(1e-6, GOODS[o.good].tons); };
// Distance à vol d'oiseau entre deux dépôts (km)
const depotKm = (a, b) => { const ca = cellOf(a), cb = cellOf(b); return Math.hypot(ca.x - cb.x, ca.y - cb.y) * MAP.cellKm; };
// Le contrat d'un ordre accepte-t-il les porteurs ? (option du contrat ; ordres sans contrat : jusqu'à la distance par défaut)
const portersAllowed = (o, km) => { const c = o.contract ? (findContract(o.contract) || {}).c : null; const max = c && c.porterMaxKm != null ? c.porterMaxKm : TRANSPORT_MARKET.porterMaxKm; return max > 0 && km <= max + 1e-9; };
// Une pénalité de retard : le fautif paie l'acheteur (aucun paiement sans payeur ni receveur)
function latePenalty(payer, buyer, amount, why) {
  if (!(amount > 1e-9) || !buyer) return 0;
  if (payer === 'snt') { if (!state.snt) return 0; state.snt.cash -= amount; txn(state.snt, 'penalties', -amount); plAdd(state.snt, 'penalties', amount); }
  else if (payer === 'res') flow('reserveSales', -amount);
  else if (payer === 'snd') { state.snd.cash -= amount; txn(state.snd, 'penalties', -amount, '', 0, ''); bookAdd(state.snd, 'penalties', amount); }
  else if (payer) { payer.cash -= amount; txn(payer, 'penalties', -amount); plAdd(payer, 'penalties', amount); }
  else return 0;
  buyer.cash += amount; txn(buyer, 'penaltiesIn', amount); plAdd(buyer, 'penaltiesIn', amount);
  state.penaltiesWeek = state.penaltiesWeek || { carrier: 0, seller: 0 }; state.penaltiesWeek[why] += amount;
  return amount;
}
// 4. Expédition : un seul marché du transport ; les ordres passent par classe de priorité (ordre public de l'État, vivres, chantiers,
// bâtiments alimentaires, bâtiments de la construction, outils, le reste au plus offrant, transferts entre entrepôts en dernier) ;
// dans une classe, du plus petit au plus gros (R2f), sauf le reste : du plus offrant au moins offrant
function transportGoods() {
  // Chaque entrepôt a sa flotte (charretiers payés par le Commerce) ; un trajet prend les charrettes de son entrepôt
  const free = new Map(warehouses().map(w => [w.id, cartsInService(w)]));
  const short = new Set(), waiting = {}, waitingT = {}; let near = false;
  // Les porteurs : des chômeurs qui portent à la journée (un emploi passe avant) ; leur nombre est compté sur tout le pays
  // Localisés (12 décembre 2026) : les chômeurs d'une case et de ses voisines, d'après leur population et le chômage du pays
  // Les chômeurs de la case de départ et de ses voisines (emploi par case : localEmployment, sim_labor.js), une fois par semaine
  const portersLeft = new Map(), portersAt = c => { const k = c.x + ',' + c.y; if (!portersLeft.has(k)) { let u = 0; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const n = inMap(c.x + dx, c.y + dy) && cellAt(c.x + dx, c.y + dy); if (n) u += n.unemployed || 0; } portersLeft.set(k, u); } return portersLeft.get(k); };
  state.portersWeek = { n: 0, t: 0, cost: 0 };
  for (const { S } of riverOps()) { S.free = armedOf(S); S.cur.cap += armedOf(S) * bargeLoad() * 7 / 6; }
  const quayLeft = new Map(riverPorts().map(d => [d.id, riverQuayT(d)])); // ce que chaque quai du fleuve peut encore manier cette semaine
  const cls = new Map(state.transports.map(o => [o, transportClass(o)]));
  const byTons = [...state.transports].sort((a, b) => cls.get(a) - cls.get(b)
    || !!GOODS[b.good].perishable - !!GOODS[a.good].perishable // ce qui se gâte part d'abord
    || (cls.get(a) === 6 ? orderValuePerT(b) - orderValuePerT(a) : a.qty * GOODS[a.good].tons - b.qty * GOODS[b.good].tons));
  for (const o of byTons) {
    o.cls = cls.get(o);
    const from = depotById(o.from);
    const well = GOODS[o.good].well && from.id === state.port.depotId; // le puits du port ne tarit pas
    let available = well ? Infinity : from.stock[o.good] || 0;
    // Lots entiers : un ordre part par lots ; le reste d'un ordre plus petit qu'un lot (partie antérieure) part tel quel, s'il est là
    let want = o.qty < lotUp(o.good, 1e-5) - 1e-9 ? (available >= o.qty - 1e-9 ? o.qty : 0) : lotDown(o.good, Math.min(o.qty, available));
    if (want <= 1e-9) { o.blocked = available > 1e-9 ? `moins d’un lot (${qtyLabel(o.good, available)}) ${from.id === state.port.depotId ? 'au port' : 'à ' + from.name}, en attente d’arrivage` : `stock vide ${from.id === state.port.depotId ? 'au port' : 'à ' + from.name}, en attente d’arrivage`; continue; }
    // Entre deux ports, le cabotage par mer quand il revient moins cher que la charrette
    const toD = depotById(o.to);
    if (isPortDepot(from) && isPortDepot(toD) && CABOTAGE.freightPerTon < landCost(o.good, from, toD) / Math.max(1e-9, tonsOf(o))) {
      const cost = want * tonsOf(o) * CABOTAGE.freightPerTon;
      if (!well) from.stock[o.good] = available - want;
      o.qty -= want;
      o.blocked = null;
      if (o.project) haulBill(projectById(o.project), cost); else sndCarry(o.good, cost, 'caboteur');
      flow('cabotage', cost);
      toHH('profits', cost, 'services');      // revenu privé (patrons de barque)
      state.inTransit.push({ order: o.id, project: o.project, facility: o.facility, contract: o.contract, siteTo: o.siteTo, good: o.good, qty: want, total: o.total, to: o.to, arriveDay: state.day + CABOTAGE.weeks * 7, cabotage: true });
      continue;
    }
    // Sur la même case, rien à transporter (27 décembre 2026, demande de l'auteur) : ni charrette, ni prix, ni attente ; la marchandise change de dépôt tout de suite
    if (cellOf(from) === cellOf(toD)) { if (!well) from.stock[o.good] = available - want; o.qty -= want; o.blocked = null; state.inTransit.push({ order: o.id, project: o.project, facility: o.facility, contract: o.contract, siteTo: o.siteTo, good: o.good, qty: want, total: o.total, to: o.to, arriveDay: state.day, fee: 0, atelierMat: o.atelierMat }); near = true; continue; }
    noteFlow(from, toD, want * tonsOf(o));
    // Le rail entre deux gares de la même ligne (12 décembre 2026) : dans la limite de la capacité et du quota de la gare de départ
    if (from.lineId && toD.lineId && !(o.facility && !o.contract && !o.payer)) {
      const r = railShip(o, from, toD, want);
      if (r && r.q > 1e-9) {
        if (!well) from.stock[o.good] = available - r.q;
        o.qty -= r.q; o.blocked = null; available -= r.q; want -= r.q;
        const carrier = r.parts ? 'rail:' + r.parts.map(([id, f]) => id + '*' + (r.fee > 0 ? f / r.fee : 0.5)).join('+') : 'rail:' + r.L.id; // deux lignes : le prix se partage selon leurs trajets
        state.inTransit.push({ order: o.id, project: o.project, facility: o.facility, contract: o.contract, siteTo: o.siteTo, good: o.good, qty: r.q, total: o.total, to: o.to, arriveDay: state.day + r.days, rail: true, carrier, fee: o.contract ? r.fee : undefined , atelierMat: o.atelierMat });
        if (!o.contract) { payOrderFee(o, r.fee); if (r.parts) for (const [id, f] of r.parts) railBill(railLines().find(x => x.id === id), f); else railBill(r.L, r.fee); }
        if (want <= 1e-9) continue;
      }
    }
    // Le fleuve entre deux ports fluviaux : moins cher que la charrette, dans la limite des chalands de la semaine (12 décembre 2026)
    let wantLeft = want;
    if (state.stf && !(o.facility && !o.contract && !o.payer)) {
      const V = from.id !== toD.id && !o.tonsEach ? riverRoute(from, toD, o.good) : null;
      if (V) {
        const R = V.R, perBargeWeek = bargeLoad() * 7 / R.roundDays, hs = haulersOf(o), T1 = tonsOf(o), ops = riverOps().sort((x, y) => riverPrice(V, x.S) - riverPrice(V, y.S));
        const legWeeks = V.legs.reduce((t, [a, b]) => t + 1 / Math.max(1e-9, cartTonsPerWeek({ ...o, from: a.id, to: b.id })), 0);
        // Ce que les charrettes des deux bouts, la route et les deux quais laissent passer
        const ends = () => { const mine = hs.reduce((t, h) => t + Math.max(0, free.get(h.id) || 0), 0); return Math.min(legWeeks > 0 ? mine / legWeeks : Infinity, ...V.legs.map(([a, b]) => roadRoom(cellOf(a), cellOf(b))), quayLeft.get(V.P.id) ?? 0, quayLeft.get(V.Q.id) ?? 0); };
        // Le moins cher d'abord, puis le suivant quand ses chalands sont pleins (la concurrence, 26 décembre 2026)
        for (const { k, S } of ops) {
          const perT = riverPrice(V, S), tot = V.cartT + V.dues + R.toll + perT; if (tot >= landCost(o.good, from, toD) / Math.max(1e-9, GOODS[o.good].tons) * RIVER.wins) continue;
          const q = lotDown(o.good, Math.max(0, Math.min(wantLeft, Math.min(S.free * perBargeWeek, ends()) / T1))); if (!(q > 1e-9)) continue;
          const t = q * T1, fee = t * tot, s1 = Math.round(perT / tot * 1e5) / 1e5, f1 = Math.round(V.dues / tot * 1e5) / 1e5, c1 = Math.round(R.toll / tot * 1e5) / 1e5, carrier = `riv|${k}|${s1}|${f1}|${V.P.id}|${V.Q.id}${c1 ? '|' + c1 : ''}`; let cw = t * legWeeks;
          for (const h of hs) { if (cw <= 1e-9) break; const f = Math.max(0, free.get(h.id) || 0), n = Math.min(f, cw); if (n > 0) { free.set(h.id, f - n); cw -= n; } } for (const [a, b] of V.legs) roadPass(cellOf(a), cellOf(b), t);
          S.free -= t / perBargeWeek; S.cur.t += t; S.moved = (S.moved || 0) + t; for (const d of [V.P, V.Q]) { quayLeft.set(d.id, quayLeft.get(d.id) - t); d.quayT = (d.quayT || 0) + t; }
          { const X = state.stf.ways = state.stf.ways || {}, w = X[V.P.id + '>' + V.Q.id] = X[V.P.id + '>' + V.Q.id] || { t: 0, v: 0, last: 0 }; w.t += t; w.v += t * perT; w.last = state.day; }
          if (!well) from.stock[o.good] = available - (want - wantLeft) - q;
          o.qty -= q; o.blocked = null; wantLeft -= q;
          state.inTransit.push({ order: o.id, project: o.project, facility: o.facility, contract: o.contract, siteTo: o.siteTo, good: o.good, qty: q, total: o.total, to: o.to, arriveDay: state.day + Math.ceil(V.days), river: true, carrier, fee: o.contract ? fee : undefined, atelierMat: o.atelierMat });
          if (!o.contract) { payOrderFee(o, fee); carrierBill(carrier, fee); }
          if (wantLeft <= 1e-9) break;
        }
        if (wantLeft > 1e-9) { const w = Math.max(0, Math.min(wantLeft * T1, ends())); for (const { S } of ops) S.waitT += w / ops.length; } // ce qui aurait pris l'eau avec plus de chalands
        if (wantLeft <= 1e-9) continue;
      }
    }
    if (wantLeft < want) { if (!well) available -= want - wantLeft; want = wantLeft; }
    // Les charrettes de l'entrepôt qui reçoit d'abord (il vient chercher), puis celles de l'entrepôt de départ
    // Voyages entiers : un voyage prend une charrette entière, aller et retour, même à moitié vide ; une charrette fait plusieurs voyages
    // dans la semaine sur un trajet court. Ce qui part est un nombre de lots entiers.
    const unitsPerCart = cartTonsPerWeek(o) / tonsOf(o);
    const tripsPerCartWeek = 7 / (2 * Math.max(1e-6, tripDays(o))), unitsPerTrip = unitsPerCart / tripsPerCartWeek;
    const hs = haulersOf(o);
    const freeCartWeeks = hs.reduce((t, h) => t + Math.max(0, free.get(h.id) || 0), 0);
    // Une charrette libre d'un autre entrepôt, à moins de `reachDays` de route, vient chercher ce qui attend : elle roule à vide jusque-là et rentre chez elle
    // ensuite (24 décembre 2026) ; `eff` est la part utile de sa semaine
    const need1 = want / unitsPerCart, far = []; let extra = 0;
    if (freeCartWeeks < need1 - 1e-9) {
      const A = cellOf(from), B = cellOf(toD), t2 = 2 * tripDays(o);
      for (const w of warehouses()) { const f = hs.some(h => h.id === w.id) ? 0 : Math.max(0, free.get(w.id) || 0); if (f < 1) continue; const a = cartDays(cellOf(w), A); if (a <= NATIONAL_TRANSPORT.reachDays) far.push({ id: w.id, f, a, eff: t2 / (t2 + a + cartDays(B, cellOf(w))) }); }
      far.sort((x, y) => x.a - y.a);
      for (const x of far) { x.n = Math.min(x.f, (need1 - freeCartWeeks - extra) / x.eff); if (x.n <= 1e-9) { x.n = 0; break; } extra += x.n * x.eff; }
    }
    // Ce que la route laisse encore passer cette semaine (sim_roads.js)
    const room = roadRoom(cellOf(from), cellOf(toD)) / tonsOf(o), full = room < want - 1e-9;
    let sent = Math.min(want, Math.max(0, room), Math.floor((freeCartWeeks + extra) * tripsPerCartWeek + 1e-9) * unitsPerTrip);
    if (sent < want - 1e-9) sent = lotDown(o.good, sent);
    let cartWeeks = sent > 1e-9 ? Math.ceil(sent / unitsPerTrip - 1e-9) / tripsPerCartWeek : 0;
    for (const h of hs) {
      if (cartWeeks <= 1e-9) break;
      const f = Math.max(0, free.get(h.id) || 0), n = Math.min(f, cartWeeks);
      if (n > 0) { free.set(h.id, f - n); cartWeeks -= n; }
    }
    for (const x of far) { if (cartWeeks <= 1e-9) break; const n = Math.min(x.f, cartWeeks / x.eff); free.set(x.id, x.f - n); cartWeeks -= n * x.eff; }
    if (sent > 1e-9) roadPass(cellOf(from), cellOf(toD), sent * tonsOf(o));
    // Ce qui attend des charrettes (pas du stock) : en charrettes·semaines, pour la Société de transport (R2f)
    if (want - sent > 1e-9) { const k = hs[0].id; waiting[k] = (waiting[k] || 0) + (want - sent) / unitsPerCart; waitingT[k] = (waitingT[k] || 0) + (want - sent) * tonsOf(o); }
    // Faute de charrettes, les porteurs : un bien de 25 kg au plus par contenant, si le contrat les accepte à cette distance ;
    // payés à la journée comme des N, aller et retour, par celui qui paie le charroi ; revenu des ménages (indépendants)
    let carried = 0, porterFee = 0;
    const km = depotKm(from, depotById(o.to));
    const porters = portersAt(cellOf(from));
    if (want - sent > 1e-9 && porters >= 1 && portable(o.good) && portersAllowed(o, km) && !(o.facility && !o.contract && !o.payer)) {
      const days = Math.max(0.5, km / TRANSPORT_MARKET.porterKmDay), perPorterWeek = PORTER_LOAD_KG / 1000 * 7 / (2 * days) / tonsOf(o);
      const need = want - sent, nPort = Math.min(porters, Math.ceil(need / perPorterWeek - 1e-9));
      carried = lotDown(o.good, Math.min(need, nPort * perPorterWeek));
      if (carried > 1e-9) {
        const used = Math.ceil(carried / perPorterWeek - 1e-9);
        portersLeft.set(cellOf(from).x + ',' + cellOf(from).y, porters - used);
        porterFee = carried * tonsOf(o) * 1000 / PORTER_LOAD_KG * 2 * days * WAGES.N / 30;
        state.portersWeek.n += used; state.portersWeek.t += carried * tonsOf(o); state.portersWeek.cost += porterFee;
        if (!well) from.stock[o.good] = (from.stock[o.good] ?? available) - carried;
        o.qty -= carried;
        state.inTransit.push({ order: o.id, project: o.project, facility: o.facility, contract: o.contract, siteTo: o.siteTo, good: o.good, qty: carried, total: o.total, to: o.to, arriveDay: state.day + Math.ceil(days), porters: true, porterFee: o.contract ? porterFee : undefined , atelierMat: o.atelierMat });
        if (!o.contract) { payOrderFee(o, porterFee); toHH('profits', porterFee, 'services'); }
      }
    }
    // Retard faute de transport : la marchandise était prête mais pas la charrette ; au-delà d'une semaine, le transporteur paie
    // 2 % de la valeur en retard par semaine à l'acheteur d'un contrat
    const stuck = want - sent - carried;
    if (stuck > 1e-9) {
      o.lateWeeks = (o.lateWeeks || 0) + 1;
      if (o.contract && o.lateWeeks > TRANSPORT_MARKET.franchiseWeeks) {
        const hit = findContract(o.contract), fb = hit && siteById(hit.c.siteTo);
        if (hit && fb) latePenalty('snt', entOf(fb), stuck * hit.c.unitPrice * TRANSPORT_MARKET.penaltyWeek, 'carrier');
      }
    } else o.lateWeeks = 0;
    if (sent <= 1e-9) {
      const h = hs[0];
      o.blocked = carried > 1e-9 ? null : full && room < unitsPerTrip ? 'la route est pleine : l’élargir ou l’empierrer (Travaux publics › Routes)' : h.carts ? `toutes les charrettes de ${hs.map(x => x.name).join(' et de ')} sont occupées` : `${h.name} n’a aucune charrette, et aucune n’est libre à portée`;
      hs.forEach(x => short.add(x.id));
      continue;
    }
    if (!well) from.stock[o.good] = available - sent - carried;
    o.qty -= sent;
    o.blocked = null;
    // Une charrette à moitié pleine est une charrette consommée (12 décembre 2026) : la facture compte des voyages entiers
    const tripFee = Math.ceil(sent / unitsPerTrip - 1e-9) * unitsPerTrip * landCost(o.good, from, depotById(o.to)) * tonsOf(o) / GOODS[o.good].tons;
    state.inTransit.push({ order: o.id, project: o.project, facility: o.facility, contract: o.contract, siteTo: o.siteTo, good: o.good, qty: sent, total: o.total, to: o.to, arriveDay: state.day + Math.ceil(tripDays(o)), fee: o.contract ? tripFee : undefined, atelierMat: o.atelierMat });
    // Les autres trajets (logistique de l'État, collectes, livraisons de chantiers) : la Société de distribution paie la société de transport
    if (o.atelierPays && state.snt) { payOrderFee(o, tripFee); sntBill(tripFee); } // les Ateliers paient le transport de ce qu'ils livrent
    else if (o.payer && state.snt) { const fee = tripFee; entCost(centralState().accts[o.payer], 'transport', fee); sntBill(fee); } // lot V4A-1c : les charrettes d'une centrale sont payées par sa caisse
    else if (!o.facility && !o.contract && state.snt) { payOrderFee(o, tripFee); sntBill(tripFee); } // un contrat de la bourse : le transport est payé par l'acheteur à l'arrivée
  }
  for (const w of warehouses()) {
    w.cartsUsed = cartsInService(w) - (free.get(w.id) || 0);
    w.waitCartWeeks = waiting[w.id] || 0; w.waitT = waitingT[w.id] || 0;
    w.blockedWeeks = short.has(w.id) ? (w.blockedWeeks || 0) + 1 : 0;
  }
  state.cartsUsed = warehouses().reduce((s, w) => s + w.cartsUsed, 0);
  state.cartsBlockedWeeks = Math.max(0, ...warehouses().map(w => w.blockedWeeks));
  state.transports = state.transports.filter(o => o.qty > 1e-6);
  if (near) deliverArrivals();
}
