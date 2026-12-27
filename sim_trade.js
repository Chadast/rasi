'use strict';
// Rasi – commerce extérieur : importations, routes, fret et prix, douane, accords, politique commerciale par famille, licences.


// ================= Importations =================
// ---------- Routes, fret et prix ----------
const customsRate = () => state.customsRate ?? TRADE_TAX.customs;
// Facteur de prix d'un pays vendeur pour un bien (0 s'il ne le vend pas), en part du prix de référence. Bahari, la tutelle, vend de tout ;
// un autre pays, seulement sous contrat ou accord, au prix signé (sa maison de commerce, elle, importe pour son compte : sim_maisons.js). Un fournisseur exclusif ferme les autres routes de ce bien.
function sellsAt(r, g) {
  if (GOODS[g].well || GOODS[g].exportOnly || GOODS[g].migrants || (GOODS[g].localOnly && !GOODS[g].liveTrade)) return 0;
  for (const c in state.suppliers) if (c !== r && state.suppliers[c][g] && state.suppliers[c][g].exclusive && routeOpen(c)) return 0; // une exclusivité ne tient pas tant que la route de ce pays est fermée : les autres vendent (24 décembre 2026)
  const s = (state.suppliers[r] || {})[g], line = s ? null : agreementLine(r, g, 'sell'), signed = s ? s.factor : line ? line.factor : 0;
  if (signed) return signed; // au prix du contrat ou de l'accord
  if (concLand() === r && WORLD.goods[g] && landSells(r, g)) return landFactor(r, g); // le pays du concessionnaire vend par lui, à son prix du jour
  if ((GOODS[g].openFrom || []).includes(r)) return 1; // la poterie des voisins s'achète sans contrat
  return ROUTES[r].sells === 'all' ? WORLD.goods[g] && !WORLD.machines.inner.includes(g) ? landFactor(r, g) : 1 : 0; // sans contrat, seule Bahari vend, à son prix du jour ; les autres passent par un contrat, un accord ou leur maison de commerce (l'auteur, 25 décembre 2026) // 13 décembre 2026 : les bœufs s'importent comme les autres biens (Bahari vend de tout), avec leurs vivres de voyage
}
// Lot R5b : les bœufs voyagent avec leurs vivres. Vivres de voyage d'une tête (en sacs de vivres) vers ou depuis un pays : la ration par jour × les jours de
// la route (semaines × 7). Rien pour un autre bien.
const tripFoodPerHead = (g, partner) => g === 'cattle' && ROUTES[partner] ? CATTLE_TRIP.foodKgPerDay / 1000 * ROUTES[partner].weeks * 7 / GOODS.food.tons : 0;
// Poids d'une unité au quai et sur le navire : la tête et ses vivres
const unitTonsOf = (g, partner) => GOODS[g].tons + tripFoodPerHead(g, partner) * GOODS.food.tons;
// Accords commerciaux en vigueur
const activeAgreements = () => (state.agreements || []).filter(a => a.endDay > state.day);
const agreementLine = (country, g, side) => { for (const a of activeAgreements()) if (a.country === country) { const l = a.lines.find(x => x.good === g && x.side === side); if (l) return l; } return null; };
const agreementCut = (country, g) => { const a = activeAgreements().find(x => x.country === country && x.customsCut && x.lines.some(l => l.good === g)); return a ? a.customsCut : 0; };
// Politique commerciale par famille de produits (Commerce, TRADE_FAMILIES) : sous licence (par défaut : l'État importe pour ses
// besoins, les entreprises et les commerçants demandent une licence, décidée selon la règle des licences) ; libre (licences accordées
// d'office) ; plafonné (toutes les importations automatiques de la famille dans la limite d'une valeur par mois, au prix mondial) ;
// fermé (aucune importation automatique : ni la Société, ni licence, ni dérogation). Les contrats d'achat signés et les commandes de l'État passent toujours.
// Le plafond d'une famille compte aussi ce qui entre par dérogation (27 décembre 2026).
const familyOf = g => Object.keys(TRADE_FAMILIES).find(f => TRADE_FAMILIES[f].goods.includes(g)) || null;
const famPolicy = f => (state.tradePolicy || {})[f] || {};
const policyOf = g => famPolicy(familyOf(g)); // la politique d'un bien : celle de sa famille
const regimeOf = g => policyOf(g).regime || 'licence';
const customsGood = g => { const d = policyOf(g).duty; return d == null ? customsRate() : d; };
const famUsed = f => (state.policyMonth || {})[f] || 0; // valeur importée ce mois (prix mondial)
const capLeft = g => regimeOf(g) === 'capped' ? Math.max(0, (policyOf(g).cap || 0) - famUsed(familyOf(g))) / GOODS[g].importPrice : Infinity; // en unités du bien
const policyCount = (g, q) => { const f = familyOf(g); if (!f) return; const m = state.policyMonth = state.policyMonth || {}; m[f] = (m[f] || 0) + q * GOODS[g].importPrice; };
// ---------- Le monopole et ses dérogations (27 décembre 2026, décision de l'auteur : « celui qui commande paie, celui qui interdit répond ») ----------
// L'importation est un monopole d'État : la Société de distribution le tient, ou son concessionnaire. Les autres importent par dérogation : state.derog[qui] = { st: 'cap' | 'off', cap }, rien = accordée.
// state.impBook : ce que chacun a importé, au prix mondial, ce mois (m), le mois dernier (last), cette année (year), et ses biens de l'année (g)
const DEROG = { on: 'Accordée', cap: 'Limitée', off: 'Retirée' };
const derogOf = k => (state.derog || {})[k] || null;
const impBook = () => { const y = gameDate().getUTCFullYear(); let B = state.impBook; if (!B) B = state.impBook = { y, m: {}, last: {}, year: {}, g: {} }; if (B.y !== y) { B.y = y; B.year = {}; B.g = {}; } return B; };
function impNote(k, g, q) { if (!GOODS[g] || GOODS[g].migrants || !(q > 0)) return; const B = impBook(), v = q * (GOODS[g].importPrice || 0); B.m[k] = (B.m[k] || 0) + v; B.year[k] = (B.year[k] || 0) + v; const G = B.g[k] = B.g[k] || {}; G[g] = (G[g] || 0) + v; }
// Ce qu'un importateur sous dérogation peut encore faire entrer ce mois d'un bien (unités) : la dérogation, puis la politique commerciale de la famille
const derogRoom = (k, g) => { const D = derogOf(k); if (regimeOf(g) === 'closed' || D && D.st === 'off') return 0; return Math.min(capLeft(g), D && D.st === 'cap' ? Math.max(0, (D.cap || 0) - (impBook().m[k] || 0)) / Math.max(1e-9, GOODS[g].importPrice || 0) : Infinity); };
const derogShut = (k, g) => regimeOf(g) === 'closed' || !!derogOf(k) && derogOf(k).st === 'off';
const derogKind = owner => owner === 'snt' || !!transportOwner(owner); // une compagnie de transport : son matériel
function setDerog(k, field, raw) {
  const D = { st: 'on', cap: 0, ...(derogOf(k) || {}) }, S = state.derog = state.derog || {};
  if (field === 'st') { D.st = DEROG[raw] ? raw : 'on'; if (D.st === 'cap' && !(D.cap > 0)) D.cap = Math.max(100, roundTo(impBook().last[k] || impBook().m[k] || 0, 100)); } else D.cap = Math.max(0, Math.floor(Number(raw) || 0));
  if (D.st === 'on') delete S[k]; else S[k] = D; return null;
}
// Les biens d'une famille qui s'importent
const famImports = f => TRADE_FAMILIES[f].goods.filter(g => GOODS[g] && !GOODS[g].well && !GOODS[g].migrants && !GOODS[g].exportOnly && !GOODS[g].localOnly && !GOODS[g].fleet);
function setTradePolicy(f, field, raw) {
  if (!TRADE_FAMILIES[f]) return 'Famille inconnue.';
  const P = (state.tradePolicy = state.tradePolicy || {})[f] = { ...famPolicy(f) };
  const num = Number(String(raw).replace(',', '.').trim());
  if (field === 'regime') P.regime = TRADE_POLICY.regimes[raw] ? raw : 'licence';
  else if (field === 'duty') P.duty = String(raw).trim() === '' || !Number.isFinite(num) ? null : clamp(num / 100, 0, customsMax());
  else if (field === 'cap') P.cap = Math.max(0, Math.floor(num || 0));
  else if (field === 'weeks') P.safetyWeeks = clamp(Math.floor(num || 0), 0, TRADE_POLICY.maxSafetyWeeks);
  // Les demandes en attente suivent le nouveau régime : fermé, refusées ; libre, accordées
  if (field === 'regime') for (const l of licPending().filter(x => familyOf(x.good) === f)) {
    if (P.regime === 'closed') decideLicense(l.id, 0);
    else if (P.regime === 'open') decideLicense(l.id, 1);
  }
  return null;
}
// Douane d'une importation : le taux du bien (politique commerciale), réduit sur les produits couverts par un accord avec baisse réciproque
const customsFor = (r, g) => customsGood(g) * (1 - agreementCut(r, g)) * (1 - coopCut(r)); // la faveur accordée à un pays qui nous prête ses professeurs
// Commerce terrestre (conception V4 du 6 décembre) : l'avant-poste nord est administratif ; Agba, Aarin et Miji s'ouvrent chacun par un poste juxtaposé
// (state.posts[pays] : dépôt de transit, niveau, débit de la semaine), qui exige un accord de commerce (state.tradeAccords[pays]). Irin garde ses règles : l'avant-poste et l'accord de transit.
const postOf = r => (state.posts || {})[r] || null;
const postByDepot = d => d ? Object.keys(state.posts || {}).find(k => state.posts[k].depotId === d.id) || null : null;
const tradeAccord = r => !!(state.tradeAccords || {})[r];
const borderDepot = (r = null) => { const P = r && postOf(r); return P ? depotById(P.depotId) : state.border ? depotById(state.border.depotId) : null; };
const postOpen = r => !!postOf(r) && tradeAccord(r) && (r !== 'aarin' || aarinOpen());
const routeOpen = r => ROUTES[r].mode === 'sea' || (r === 'irin' ? !!borderDepot() && (!ROUTES.irin.transit || (!!activeTransit() && (activeTransit().via !== 'aarin' || aarinOpen()))) : postOpen(r));
const postCapT = P => POSTS.tPerLevel * P.level;
// Le poste est une entité publique à caisse (compte 'post:<pays>' des centrales) : son personnel (1 Q et 4 N par niveau) est payé sur sa caisse (à découvert, le Trésor avance) ;
// il facture le dédouanement au coût du personnel plus 10 % (à la tonne, au débit plein) au propriétaire de la marchandise, et encaisse les droits d'attente et les liquidations
const postAcct = k => centralAcct('post:' + k, 'Poste juxtaposé de ' + BORDER_COUNTRIES[k].name);
const postStaffWeek = P => P.level * (WAGES.Q * POSTS.staff.Q + WAGES.N * POSTS.staff.N) / WEEKS_PER_MONTH;
const postFeePerT = P => postStaffWeek(P) * (1 + POSTS.margin) / postCapT(P);
function postsWeek() {
  for (const k in state.posts || {}) { const P = state.posts[k], w = postStaffWeek(P); postAcct(k).cash -= w; toHH('wages', w); P.wages = w; }
}
// Le dédouanement d'une cargaison (tonnes) : facturé à son propriétaire, encaissé par le poste ; rend le montant
// Le compte d'une compagnie de transport, propriétaire d'une importation : une ligne de chemin de fer ('rail:<id>') ou la Société du fleuve ('stf')
const transportOwner = owner => owner === 'stf' ? state.stf : typeof owner === 'string' && owner.startsWith('boat:') ? (state.boats || []).find(B => 'boat:' + B.id === owner) || null : typeof owner === 'string' && owner.startsWith('rail:') ? railLines().find(L => 'rail:' + L.id === owner) || null : null;
// Une locomotive, un wagon ou un chaland importé arrive : il entre en service chez sa compagnie (et sort de sa commande en cours)
function fleetArrive(s, n) {
  const A = transportOwner(s.owner); if (!A) return false;
  const e = (A.ordered || []).find(b => b.ship && (s.good === 'loco' ? b.locos > 0 : s.good === 'wagon' ? b.wagons > 0 : b.n > 0));
  if (s.good === 'loco') { A.locos += n; if (e) e.locos -= n; } else if (s.good === 'wagon') { A.wagons += n; if (e) e.wagons -= n; } else { A.barges += n; if (e) e.n -= n; }
  A.ordered = (A.ordered || []).filter(b => !b.ship || (b.locos || 0) + (b.wagons || 0) + (b.n || 0) > 1e-9);
  addLog(`${A.name || RIVER.name} : ${cargo(s.good, n)} ${n > 1 ? 'arrivent' : 'arrive'} et ${n > 1 ? 'entrent' : 'entre'} en service.`);
  return true;
}
function postCharge(k, tons, owner) {
  const P = postOf(k), fee = P ? tons * postFeePerT(P) : 0;
  if (!(fee > 0)) return 0;
  if (owner === 'snd') { state.snd.cash -= fee; txn(state.snd, 'quay', -fee, '', 0, ''); bookAdd(state.snd, 'quay', fee); }
  else if (transportOwner(owner)) { const A = transportOwner(owner); A.cash -= fee; plAdd(A, 'inputs', fee); }
  else if (owner === 'exp') entCost(centralAcct('exp', CENTRALES.expName), 'transport', fee);
  else return 0; // les autres propriétaires (commission, commerçants en direct) ne paient pas encore
  postAcct(k).cash += fee; P.fees = (P.fees || 0) + fee;
  return fee;
}
// Ce que le port encaisse (droits d'attente, liquidation) : le Trésor ; au poste juxtaposé, sa caisse
const holdSink = (depotId, amount, kind = 'holdFees') => { const k = postByDepot({ id: depotId }), P = allPorts().find(x => x.depotId === depotId); if (k) postAcct(k).cash += amount; else if (P) { const a = portAcct(P); a.cash += amount; txn(a, 'dues', amount, '', 0, kind === 'liquidations' ? 'marchandises saisies' : 'droits d’attente'); plAdd(a, kind, amount); } else flow('quay', amount); };
const postRoomT = P => Math.max(0, postCapT(P) - (P.tWeek || 0));
const entryDepot = (r, d = null) => ROUTES[r].mode === 'sea' ? (d ? depotById(nearestPort(d, importPorts()).depotId) : portDepot()) : borderDepot(r);
// Le poste frontière (ou l'avant-poste) qui fait face à un pays : sa case, que le poste juxtaposé partage
function borderPostCell(k) {
  if (state.border) { const d = depotById(state.border.depotId); if (d && borderCountryOf(d) === k) return { x: d.x, y: d.y }; }
  const o = state.offices.find(x => x.type === 'borderPost' && borderCountryOf(x) === k);
  return o ? { x: o.x, y: o.y } : null;
}
function signTradeAccord(k) {
  if (!BORDER_COUNTRIES[k]) return 'Pays inconnu.';
  if (tradeAccord(k)) return 'L’accord de commerce avec ' + BORDER_COUNTRIES[k].name + ' est déjà signé.';
  (state.tradeAccords = state.tradeAccords || {})[k] = { day: state.day };
  addLog(`Accord de commerce signé avec ${BORDER_COUNTRIES[k].name} : un poste juxtaposé peut ouvrir la route de terre.`);
  return null;
}
// Bâtir le poste juxtaposé face à un pays (au Commerce) : sur la case de notre poste frontière, avec l'accord de commerce
function buildPost(k) {
  const tpl = PROJECTS.juxtaPost, at = borderPostCell(k);
  if (!BORDER_COUNTRIES[k]) return 'Pays inconnu.';
  if (postOf(k)) return 'Il y a déjà un poste juxtaposé face à ' + BORDER_COUNTRIES[k].name + '.';
  if (!tradeAccord(k)) return `Il faut d’abord un accord de commerce avec ${BORDER_COUNTRIES[k].name}.`;
  if (!at) return `Il faut d’abord un poste frontière (ou l’avant-poste nord) face à ${BORDER_COUNTRIES[k].name}.`;
  if (state.projects.some(p => p.type === 'juxtaPost' && borderCountryOf(p) === k && ['active', 'queued', 'planned'].includes(p.status))) return 'Un poste juxtaposé est déjà en chantier face à ce pays.';
  const p = newProjectRecord({ type: 'juxtaPost', name: `${tpl.name} : ${BORDER_COUNTRIES[k].name}`, ministry: tpl.ministry, x: at.x, y: at.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) });
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}
// Un niveau de plus (au plus 5) : 20 t de planches, 10 t de calcaire, 4 outils
function expandPost(k) {
  const P = postOf(k);
  if (!P) return 'Pas de poste juxtaposé face à ce pays.';
  if (P.level >= POSTS.maxLevel) return `Le poste est au niveau maximal (${fmt(POSTS.maxLevel)}).`;
  if (state.projects.some(p => p.type === 'expand' && p.postCountry === k && ['active', 'queued', 'planned'].includes(p.status))) return 'Un agrandissement de ce poste est déjà en cours.';
  const d = depotById(P.depotId), E = POSTS.expand;
  const p = newProjectRecord({ type: 'expand', name: `Agrandissement du poste juxtaposé : ${BORDER_COUNTRIES[k].name} (niveau ${fmt(P.level + 1)})`, ministry: PROJECTS.juxtaPost.ministry, x: d.x, y: d.y, materials: { ...E.materials }, labor: JSON.parse(JSON.stringify(E.labor)), postCountry: k });
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}
const kmBetween = (a, b) => travelDays(cellOf(a), cellOf(b)) * WALK_KM_PER_DAY;
// Transport terrestre en charrette d'un dépôt à l'autre
// Coût du charroi d'une unité entre deux dépôts : aller et retour, manutention, usure (le tarif de la Société de transport)
const landCost = (g, a, b) => { const ca = cellOf(a), cb = cellOf(b); if (ca === cb) return 0; return (FRAGILE[g] ? FRAGILE[g].day * cartDays(ca, cb) * GOODS[g].importPrice : 0) + (BULKY[g] || 1) * GOODS[g].tons * (CART_TARIFF.roundTrip * cartDays(ca, cb) + CART_TARIFF.handlingDays) * cartDayCost() * (1 + CART_TARIFF.wear) / cartLoad(ca, cb); };
// Coût rendu à l'entrée du pays (prix et fret), par unité
// Distance d'un port au côté d'où viennent les navires d'une route (0 = sur ce côté, 1 = à l'opposé)
function sideDistance(r, P) {
  const side = ROUTE_SIDE[r], c = cellOf(depotById(P.depotId));
  if (!side) return 0.5;
  return side === 'east' ? (S - 1 - c.x) / (S - 1) : side === 'west' ? c.x / (S - 1) : (S - 1 - c.y) / (S - 1);
}
// Fret par tonne et délai d'une route jusqu'à un port donné
const routeFreight = (r, P = state.port) => ROUTES[r].mode === 'land' ? ROUTES[r].freightPerTon
  : ROUTES[r].freightPerTon * (PORT_FREIGHT.near + (PORT_FREIGHT.far - PORT_FREIGHT.near) * sideDistance(r, P));
// Ce qu'il faut embarquer pour qu'une unité arrive entière
const breakK = (r, g) => FRAGILE[g] && ROUTES[r] ? Math.pow(1 - FRAGILE[g].week, -ROUTES[r].weeks) : 1;
const cifAt = (r, g, P = state.port) => GOODS[g].importPrice * breakK(r, g) * sellsAt(r, g) * (ROUTES[r].transit ? 1 + transitFee() : 1) + routeFreight(r, P) * GOODS[g].tons;
// Route la moins chère pour livrer g au dépôt d : prix, fret, douane, puis transport terrestre depuis l'entrée
function bestRoute(g, d = portDepot()) {
  let best = null;
  for (const r in ROUTES) {
    if (!sellsAt(r, g) || !routeOpen(r)) continue;
    // Par mer : le port le moins cher, fret de la route jusqu'à ce port puis transport terrestre jusqu'au dépôt
    const ports = ROUTES[r].mode === 'sea' ? importPorts() : [null];
    for (const P of ports) {
      const entry = P ? depotById(P.depotId) : borderDepot(r);
      const cost = cifAt(r, g, P || state.port) * (1 + customsFor(r, g)) + landCost(g, entry, d);
      if (!best || cost < best.cost) best = { route: r, cost, entry, port: P };
    }
  }
  return best;
}
// Parité importation : le coût de l'importation la moins chère, rendue au port (l'huile de palme, qui ne s'importe pas, au prix mondial)
// Sans route qui vend le bien aujourd'hui (les bœufs, achetés à un fournisseur ou sous accord), la parité est ce que la Société a payé
// pour celui qu'elle a en stock, au moins le prix de référence : sinon un chantier n'offre jamais assez pour l'acheter (8 décembre 2026)
const importParity = g => { if (GOODS[g].exportOnly) return GOODS[g].importPrice; const b = bestRoute(g); if (b) return b.cost;
  const S = state.snd; return S && (S.stock[g] || 0) > 0.5 && S.avg[g] > GOODS[g].importPrice ? S.avg[g] : GOODS[g].importPrice; };
// Prix du marché intérieur : pour un bien produit à Rasi, le prix intérieur (jamais au-dessus de la parité import) ;
// pour les autres, la parité import
const marketPrice = g => { const p = state.prices && state.prices[g]; const imp = importParity(g); return p ? Math.min(p, imp + sndHaul(g)) : imp; };
const leadWeeks = (r, P = state.port) => IMPORT.loadingWeeks + ROUTES[r].weeks + (ROUTES[r].mode === 'sea' && sideDistance(r, P) > PORT_FREIGHT.extraWeekBeyond ? 1 : 0);
// Aller passer la commande (lot R1b) : par mer, il faut traverser jusqu'au pays d'en face, commander, puis revenir avec la marchandise ;
// le voyage de commande dure autant que la traversée de la route. Par terre, le poste frontière fait passer l'information : rien de plus.
// Une commande permanente (contrat d'achat en fourniture régulière) part sans voyage de commande ; le fret ne change pas.
const orderWeeks = r => ROUTES[r].mode === 'sea' ? ROUTES[r].weeks : 0;
const orderedLeadWeeks = (r, P = state.port) => leadWeeks(r, P) + orderWeeks(r);

function importQuote(good, qty, route = null, portId = null, standing = false) {
  const g = GOODS[good];
  const r = route || (bestRoute(good) || { route: 'bahari' }).route;
  const P = (portId && allPorts().find(x => x.depotId === portId)) || state.port;
  // Lot R5b : le vendeur embarque les vivres du voyage des bêtes ; leur valeur au prix mondial s'ajoute à la marchandise, leur poids au fret
  const foodUnits = qty * tripFoodPerHead(good, r), foodValue = foodUnits * GOODS.food.importPrice;
  const tons = qty * g.tons + foodUnits * GOODS.food.tons;
  const value = qty * g.importPrice * breakK(r, good) * (sellsAt(r, good) || 1) * (ROUTES[r].transit ? 1 + transitFee() : 1) + foodValue; // droit de transit compris
  const freight = tons * routeFreight(r, P);
  // Lot R13a : une douane incomplète perd ses droits à proportion des agents qui manquent (contrebande) : l'importateur ne les paie pas non plus
  const customsFull = (value + freight) * customsFor(r, good), customs = customsFull * customsKept(ROUTES[r].mode === 'land' ? 'border' : P.depotId, r);
  return {
    route: r, tons, value, freight, customs, customsLost: customsFull - customs, foodUnits, foodValue,
    ships: Math.max(1, Math.ceil(tons / IMPORT.shipCapacityT)),
    cost: value + freight + customs,
    orderWeeks: standing ? 0 : orderWeeks(r),
    arriveDay: state.day + (leadWeeks(r, P) + (standing ? 0 : orderWeeks(r))) * 7,
  };
}

// Commande à l'étranger : une ou plusieurs cargaisons (navires, ou caravanes par la frontière).
// L'État paie au prochain tick, douane comprise (la douane revient au Trésor) ; les commerçants paient sur leurs ventes.
function placeImport(good, qty, auto = false, owner = 'state', route = null, forDepot = null, toPort = null, extra = null) {
  qty = Math.floor(qty);
  if (!(qty > 0)) return 'Quantité invalide.';
  const g = GOODS[good];
  const standing = !!(extra && extra.supplierKey); // commande permanente d'un contrat d'achat régulier
  if (derogKind(owner)) { const room = derogRoom(owner, good); if (room < qty) return room > 0 ? 'La dérogation de ce mois est épuisée.' : 'Sa dérogation d’importation est retirée.'; }
  const q = importQuote(good, qty, route, toPort, standing);
  if (owner === 'state' && q.cost > spendableCapital()) return NO_CAPITAL;
  // La Société de distribution n'importe que si sa trésorerie le permet : sinon, la pénurie s'affiche
  if (owner === 'snd' && q.cost > state.snd.cash) return `pénurie : la ${DISTRIBUTION.name} n’a que ${fmt(Math.max(0, state.snd.cash))} en caisse pour ${fmt(q.cost)}`;
  const R = ROUTES[q.route];
  const land = R.mode === 'land';
  const perShip = IMPORT.shipCapacityT / (q.tons / qty); // têtes par navire : une tête et ses vivres de voyage (lot R5b)
  for (let left = qty; left > 0; left -= perShip) {
    const name = land ? `Caravane de ${R.name}` : IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length];
    state.ships.push({ id: state.nextId++, name, good, qty: Math.min(left, perShip), orderDay: state.day, arriveDay: q.arriveDay, status: q.orderWeeks > 0 && !land ? 'order' : 'sea', orderUntil: state.day + q.orderWeeks * 7, route: q.route, owner, land, forDepot, portId: land ? null : toPort || state.port.depotId, unitCost: q.cost / qty, ...(extra || {}) });
  }
  impNote(owner, good, qty);
  flow('customs', q.customs);
  if (q.customsLost > 0) { flow('customsLost', q.customsLost); if (state.defense) state.defense.leak = (state.defense.leak || 0) + q.customsLost; }
  if (!g.migrants) gflow(good, owner === 'private' || (extra && extra.forTraders) ? 'importPrivate' : 'importState', qty);
  if (owner === 'state') { state.pendingImports += q.cost; flow('goldOutState', q.value + q.freight); }
  else if (owner === 'snd') { state.snd.cash -= q.cost; state.snd.week.purchases += q.cost; state.snd.cum.purchases += q.cost; flow('goldOutState', q.value + q.freight); txn(state.snd, 'import', -q.cost, good, qty, ROUTES[q.route].name); }
  else if (owner === 'snt') { state.snt.cash -= q.cost; txn(state.snt, 'import', -q.cost, good, qty, ROUTES[q.route].name); flow('goldOutState', q.value + q.freight); }
  else if (transportOwner(owner)) { const A = transportOwner(owner); A.cash -= q.cost; plAdd(A, 'capex', q.cost); flow('goldOutState', q.value + q.freight); } // une compagnie de chemin de fer, la Société du fleuve : leurs locomotives, wagons et chalands
  else {
    // Les commerçants paient leur cargaison (douane comprise) ; à court, ils empruntent à l'épargne
    const T = state.traders;
    T.cash -= q.cost;
    if (T.cash < 0) { const lent = Math.min(-T.cash, poolFree()); state.debt.reserve -= lent; T.cash += lent; T.loan += lent; }
    flow('goldOutPrivate', q.value + q.freight);
  }
  extOut('imports', q.value + q.freight); worldTrade(q.route, good, -qty);
  const who = owner === 'private' ? 'Les commerçants importent' : extra && extra.license ? 'Importation sous licence de la Société de distribution' : (owner === 'state' ? extra && extra.forReserve ? 'L’État importe pour la réserve,' : 'L’État importe' : auto ? 'Importation automatique' : 'Commande spéciale') + (owner === 'snd' ? ' de la Société de distribution' : '');
  if (owner !== 'private') addLog(`${who} de ${R.name} : ${cargo(good, qty)} pour ${fmt(q.cost)} (douane ${fmt(q.customs)}), ${land ? 'par la frontière' : q.ships + ' navire' + (q.ships > 1 ? 's' : '') + (q.orderWeeks > 0 ? ` (commande en cours : ${fmt(q.orderWeeks)} semaines pour aller la passer)` : '')}, arrivée prévue le ${shortDate(q.arriveDay)}.`);
  return null;
}


// ================= Licences d'importation (contrôle des changes) =================
// La Société nationale de distribution est la seule importatrice. Une entreprise (publique ou privée) ou les commerçants
// qui ont besoin d'une importation nouvelle la demandent au Commerce : produit, volume, mois de couverture. Le Commerce
// accorde, refuse ou accorde en partie ; alors seulement la Société importe, livre et facture. Ce qui est déjà en stock
// s'achète sans licence ; les chantiers de l'État passent sans demande (licence automatique).
const licKeyOf = f => f.firm ? 'firm:' + f.firm : 'ent:' + entKeyOf(f);
const licKeyOfProject = p => p.district ? null : p.private ? 'firm:' + p.firmId : p.entType ? 'ent:' + p.entType : null;
function licName(key) {
  if (key === 'traders') return 'Commerçants';
  const [k, id] = key.split(':');
  if (k === 'firm') return (firmById(Number(id)) || firmById(id) || {}).name || 'Société privée';
  return (ENTERPRISES[id] || {}).name || id;
}
// Besoin mensuel d'un bien pour une entreprise : intrants de ses ateliers, usure des outils de ses sites
function licMonthly(key, g) {
  let m = 0;
  for (const f of state.facilities) {
    if (f.ruin || licKeyOf(f) !== key) continue;
    const def = FACILITIES[f.type];
    if (g === 'tools') m += siteToolWearMonth(f, Object.values(f.wanted).reduce((s, n) => s + n, 0));
    const per = isWorkshop(def) && inputsOf(def, f)[g];
    if (per) m += crewsOf(def, f.wanted) * def.crewOutputMonth * per;
  }
  return m;
}
const licMonths = g => { const b = bestRoute(g); return b && orderedLeadWeeks(b.route) > LICENSE.longLeadWeeks ? LICENSE.longMonths : LICENSE.months; };
// Une licence encore ouverte pour ce demandeur et ce bien : en attente, à expédier, ou en mer
const licOpen = (key, g) => (state.licenses || []).find(l => l.key === key && l.good === g
  && (l.status === 'pending' || l.toShip > 0.5 || state.ships.some(s => s.license === l.id)));
const licPending = () => (state.licenses || []).filter(l => l.status === 'pending');
function requestLicense(key, g, minQty, monthly, depotId = null) {
  if (regimeOf(g) === 'closed') { state.importBlocked[g] = 'importation fermée (politique commerciale, Commerce)'; return; }
  if (licOpen(key, g)) return;
  if (state.licenses.some(l => l.key === key && l.good === g && l.status === 'refused' && state.day - l.decidedDay < LICENSE.refusedWaitWeeks * 7)) return;
  const months = licMonths(g);
  const qty = Math.ceil(Math.max(minQty, monthly * months));
  if (!(qty > 0)) return;
  const l = { id: state.nextId++, key, name: licName(key), good: g, qty, months, monthly, day: state.day, status: 'pending', granted: 0, toShip: 0, depotId };
  state.licenses.unshift(l);
  // On garde toutes les demandes en attente et les 40 dernières décisions
  let kept = 0;
  state.licenses = state.licenses.filter(x => x.status === 'pending' || x.toShip > 0.5 || kept++ < 40);
  addLog(`Commerce : demande de licence d’importation (${l.name}) : ${cargo(g, qty)}, ${fmt(months)} mois de besoins.`);
  const reg = regimeOf(g);
  if (reg === 'open') return void decideLicense(l.id, 1); // bien libre : licence d'office
  if (reg === 'capped') return void decideLicense(l.id, Math.floor(capLeft(g)) >= 1 ? Math.min(1, capLeft(g) / qty) : 0); // dans le plafond du mois
  const mode = fxS('licenseMode', 'case');
  if (mode !== 'case') decideLicense(l.id, mode === 'auto' ? 1 : 0.5); // licences automatiques, ou rationnement à moitié
}
// Décision du Commerce : la part accordée, de 0 (refuser) à 1 (tout accorder) ; le joueur choisit le pourcentage.
// C'est la soupape des importations : politique industrielle (laisser de la place aux producteurs du pays) et réserves d'or
function decideLicense(id, share) {
  const l = (state.licenses || []).find(x => x.id === id);
  if (!l || l.status !== 'pending') return 'Cette demande n’est plus en attente.';
  if (!Number.isFinite(share) || share < 0) return 'Pourcentage invalide : tapez un nombre de 0 à 100.';
  if (share > 0 && Math.ceil(l.qty * Math.min(1, share)) < 1) return 'Ce pourcentage n’accorde même pas une unité : refusez plutôt.';
  if (regimeOf(l.good) === 'capped') share = Math.min(share, capLeft(l.good) / l.qty); // jamais au-delà du plafond du mois
  if (share > 0 && Math.ceil(l.qty * Math.min(1, share)) < 1) share = 0;
  l.decidedDay = state.day;
  l.share = Math.min(1, share);
  if (!(share > 0)) {
    l.status = 'refused';
    addLog(`Commerce : licence refusée (${l.name}, ${cargo(l.good, l.qty)}). Nouvelle demande possible dans ${fmt(LICENSE.refusedWaitWeeks)} semaines.`);
    return null;
  }
  l.granted = Math.ceil(l.qty * Math.min(1, share));
  l.toShip = l.granted;
  policyCount(l.good, l.granted);
  l.status = share >= 1 ? 'granted' : 'partial';
  addLog(`Commerce : licence ${share >= 1 ? 'accordée' : `accordée à ${fmt(l.share * 100)} %`} (${l.name}) : ${cargo(l.good, l.granted)} sur ${cargo(l.good, l.qty)} demandés.`);
  shipLicenses();
  return null;
}
// La part lue sur un bouton de licence : fixe (data-share) ou tapée dans la case du pourcentage (data-pct)
function licenseShareOf(btn) {
  if (btn.dataset.pct === undefined) return Number(btn.dataset.share);
  const sel = `[data-lic-pct="${btn.dataset.id}"]`, el = (btn.parentElement && btn.parentElement.querySelector(sel)) || document.querySelector(sel); // la case du même bloc d'abord (bureau et parapheur peuvent montrer la même licence)
  const v = Number(String(el ? el.value : '').replace(',', '.').replace('%', '').trim());
  return el && el.value.trim() !== '' && Number.isFinite(v) ? clamp(v, 0, 100) / 100 : NaN;
}
// La Société importe ce que les licences accordent (si sa trésorerie le permet ; sinon elle réessaie chaque semaine)
function shipLicenses() {
  for (const l of state.licenses || []) {
    if (!(l.toShip > 0.5)) continue;
    const d = depotById(l.depotId) || portDepot();
    const b = l.key === 'traders' ? bestRoute(l.good) : bestRoute(l.good, d);
    if (!b) { l.blocked = 'aucun pays ne vend ce bien'; continue; }
    const toPort = ROUTES[b.route].mode === 'sea' ? b.entry.id : null;
    // La Société expédie ce que sa caisse permet ; le reste partira avec la caisse des semaines suivantes
    const unit = importQuote(l.good, 1, b.route).cost;
    // (pour les commerçants, elle garde un cinquième de son capital pour les besoins de l'État)
    const floor = l.key === 'traders' ? (state.snd.capital || DISTRIBUTION.capital) * 0.2 : 0;
    const qty = Math.min(l.toShip, Math.floor(Math.max(0, state.snd.cash - floor) / Math.max(1e-9, unit)));
    if (qty * GOODS[l.good].importPrice < TRADERS.minImportValue && qty < l.toShip) { l.blocked = `pénurie : la ${DISTRIBUTION.name} n’a que ${fmt(Math.max(0, state.snd.cash))} en caisse ; la cargaison partira par morceaux`; continue; }
    const err = placeImport(l.good, qty, true, 'snd', b.route, null, toPort, { license: l.id, forTraders: l.key === 'traders' });
    l.blocked = err || (qty < l.toShip ? `expédiée par morceaux : ${cargo(l.good, l.toShip - qty)} attendent la caisse de la Société` : null);
    if (!err) l.toShip -= qty;
  }
}
// Cargaison importée par la Société pour les commerçants : livrée à leurs magasins, facturée au coût rendu plus la marge de la Société
function tradersReceive(s, n) {
  // Commande groupée des commerçants : la Société l'a importée et payée ; elle la garde et la leur revend (cession au prix de la Société)
  const at = s.land ? borderDepot(s.route) : (depotById(s.portId) || portDepot());
  at.stock[s.good] = (at.stock[s.good] || 0) + n;
  sndReceive(s.good, n, s.unitCost || importParity(s.good));
  return;
  state.market.stock[s.good] = (state.market.stock[s.good] || 0) + n;
  const unit = s.unitCost || importParity(s.good);
  const amount = n * unit * (1 + sndMargin());
  const T = state.traders;
  T.cash -= amount;
  if (T.cash < 0) { const lent = Math.min(-T.cash, poolFree()); state.debt.reserve -= lent; T.cash += lent; T.loan += lent; }
  const snd = state.snd;
  snd.cash += amount;
  for (const k of ['week', 'cum']) { snd[k].sales += amount; snd[k].cogs += n * unit; }
}
