'use strict';
// Rasi – la bourse de district (lot V4A-1a) : le stock possédé par établissement, les annonces des unités de production (offres et demandes
// d'intrants, outils compris), l'appariement de chaque semaine, les contrats (signature, livraison, paiement à l'arrivée), la commission du
// district, les avances mensuelles du Trésor aux entreprises publiques, et les besoins sans preneur que la Société importe.
// Ce que le lot remplace pour les unités de production : l'achat au prix national (buyInput, supprimé au lot V4-B4) de leurs intrants et de leurs outils, l'expédition
// d'office de leur production vers les ateliers voisins, et leur part de stockTargets (intrants, outils). Voir REGLES_DU_JEU.md, « Bourse ».

// ---------- Le stock possédé par un établissement ----------
// f.own[bien] : ce que cet établissement possède (sa production non vendue) ; la somme sur les établissements d'une entreprise égale son invendu
// (ent.unsold) : l'invendu reste le total de l'entreprise pour les chemins qui ne passent pas encore par la bourse (commerçants, export, chantiers).
// f.paid[bien] : l'intrant ou l'outil acheté par contrat, arrivé et payé, dans le dépôt de l'acheteur ; f.paidCost[bien] : ce qu'il a coûté (rendu).
const siteOwn = f => f.own || (f.own = {});
const sitePaid = f => f.paid || (f.paid = {});
const sitePaidCost = f => f.paidCost || (f.paidCost = {});
const entPrivate = e => !!e.private;
// Lot V4-B1 (tranche 1) : la Société nationale de distribution vend par la bourse comme tout vendeur. Un « site » à numéro négatif par entrepôt où elle a du stock
// (kind 'snd', sans caisse propre : l'argent est celui de state.snd) publie son stock en offre ; le contrat sort la marchandise du dépôt, la Société encaisse à l'arrivée.
const sndSiteId = d => -40000000 - d.id; // hors des plages des autres centrales (-1, -10000000, -20000000 ville, -30000000 chantiers)
function sndSite(d) {
  const C = centralState();
  let z = C.sites.find(s => s.id === sndSiteId(d));
  if (!z) { z = { id: sndSiteId(d), kind: 'snd', snd: true, name: DISTRIBUTION.name, depotId: d.id, x: d.x, y: d.y, paid: {}, paidCost: {}, out: {}, specs: [], bids: {} }; C.sites.push(z); }
  return z;
}
// La réserve stratégique vend aussi par la bourse : un site (kind 'res') au dépôt du port, dont l'offre est ce que reserveOffer a décidé pour la semaine
function resSite() {
  const C = centralState(), d = portDepot();
  let z = C.sites.find(s => s.id === -60000000);
  if (!z) { z = { id: -60000000, kind: 'res', res: true, name: 'Réserve stratégique', depotId: d.id, x: d.x, y: d.y, paid: {}, paidCost: {}, out: {}, specs: [], bids: {} }; C.sites.push(z); }
  z.depotId = d.id; z.x = d.x; z.y = d.y;
  return z;
}
// Les commandes de l'État (27 décembre 2026) : payées par le Trésor, vendues à la bourse au prix de la bourse depuis le port où elles arrivent ; l'argent des ventes revient au Trésor.
// Un site de centrale (kind 'etat') par dépôt d'arrivée, un seul compte ('etat') vidé chaque semaine.
const stateSites = () => centralSites().filter(z => z.etat);
const statePrice = g => bourseAvgPrice(g) || marketPrice(g);
function stateReceive(d, g, n, unit) { const z = centralSite(-95000000 - d.id, 'etat', 'etat', 'Commandes de l’État', d); z.etat = true; d.stock[g] = (d.stock[g] || 0) + n; z.paid[g] = (z.paid[g] || 0) + n; z.paidCost[g] = (z.paidCost[g] || 0) + n * unit; }
function stateOffers(bourses, used, offers) {
  for (const z of stateSites()) { const d = depotById(z.depotId); if (!d) continue; const bx = bourseOfCell(cellOf(z)); if (!bourses.has(bx.key)) bourses.set(bx.key, bx);
    for (const g in z.paid) { const free = Math.min(Math.max(0, z.paid[g] || 0), Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g))); if (!(free > 0.01)) continue;
      const price = statePrice(g), a = newAnnonce('offer', { actor: 'etat', site: z.id, good: g, flowMonthly: free * WEEKS_PER_MONTH, price, stockAvail: free, week: state.week });
      a.res = Math.max(0, a.flowMonthly - (used.get(z.id + '|' + g + '|o') || 0)); a.b = bx; a.f = z; a.depot = d; (z.ask = z.ask || {})[g] = price; weekOfBourse(bx.B, g).offerQ += a.flowMonthly; offers.push(a); } }
}
// La caisse des commandes de l'État se vide chaque semaine au Trésor (recette en capital, comme la réserve)
function stateSweep() { const e = (state.centrales || {}).accts && state.centrales.accts.etat; if (e && e.cash > 0) { flow('reserveSales', e.cash); e.cash = 0; } }
const sellerOf = f => f.snd ? state.snd : f.res ? null : entOf(f);
const fixedBid = f => f.acct && (f.kind === 'exp' || f.kind === 'reserve' || f.kind === 'house'); // un acheteur à prix fixe : la centrale d'export, la réserve, une maison de commerce
// Sans la part que freeStock garde pour les chantiers du même dépôt (siteHold) : un chantier achète à la bourse, et depuis que la Société laisse sa marchandise au port, cette part lui interdisait de la vendre au chantier qui l'attendait (25 décembre 2026)
const sndOwnAt = (d, g) => !(d.stock[g] > 0) ? 0 : Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g) - centralPaidAtAll(d, g) - depotPaid(d, g) - depotOwnHere(d, g) - publicHere(d, g)); // ce que personne d'autre ne possède dans ce dépôt est à la Société (le rapprochement des stocks, settleStateUse)
// Ce que la Société a de libre dans chaque entrepôt (à elle, ni promis, ni payé par un acheteur, ni à un producteur), au plus son stock comptable
function sndOfferSpecs() {
  const out = [], snd = state.snd;
  if (!snd) return out;
  const ws = state.depots.filter(d => !d.demolished);
  for (const g in snd.stock) {
    if (!GOODS[g] || GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants || !(snd.stock[g] > 0.01)) continue;
    const here = ws.map(d => ({ d, q: Math.max(0, sndOwnAt(d, g) - (bourseHold.get(d.id + ':' + g) || 0)) })).filter(x => x.q > 0.01);
    const total = here.reduce((t, x) => t + x.q, 0), k = total > snd.stock[g] ? snd.stock[g] / total : 1;
    for (const x of here) out.push({ z: sndSite(x.d), g, free: x.q * k });
  }
  return out;
}
// Le rapprochement de la propriété : chaque entreprise garde la somme de ses établissements égale à son invendu (une vente par un autre chemin
// que la bourse réduit tous ses établissements au prorata), et ce qui est payé par contrat ne dépasse jamais ce que le dépôt contient.
function siteOwnSync() {
  const by = new Map();
  for (const f of state.facilities) { const e = entOf(f); if (e) { const l = by.get(e); if (l) l.push(f); else by.set(e, [f]); } }
  for (const [e, sites] of by) {
    const goods = new Set();
    for (const f of sites) for (const g of siteGoods(f)) goods.add(g);
    for (const g of goods) {
      const mine = sites.filter(f => siteGoods(f).includes(g));
      let S = 0;
      for (const f of mine) { const o = siteOwn(f); if (!(o[g] > 0)) o[g] = 0; S += o[g]; }
      const U = Math.max(0, (e.unsold || {})[g] || 0);
      if (S > U + 1e-9) { const k = S > 0 ? U / S : 0; for (const f of mine) siteOwn(f)[g] *= k; }
      else if (U > S + 1e-9) {
        // l'excédent va à l'établissement qui a le plus de ce bien dans son dépôt (sinon au premier)
        let best = mine[0], bq = -1;
        for (const f of mine) { const q = (depotById(f.depotId).stock[g] || 0); if (q > bq) { bq = q; best = f; } }
        siteOwn(best)[g] += U - S;
      }
    }
  }
  const per = new Map(); // « dépôt:bien » → { total, sites }
  for (const f of state.facilities) if (f.paid) for (const g in f.paid) {
    if (!(f.paid[g] > 1e-9)) { f.paid[g] = 0; if (f.paidCost) f.paidCost[g] = 0; continue; }
    const k = f.depotId + ':' + g, x = per.get(k) || { total: 0, sites: [] };
    x.total += f.paid[g]; x.sites.push(f); per.set(k, x);
  }
  for (const [k, x] of per) {
    const [did, g] = k.split(':'), have = Math.max(0, depotById(Number(did)).stock[g] || 0);
    if (x.total > have + 1e-9) { const m = have / x.total; for (const f of x.sites) { f.paid[g] *= m; if (f.paidCost) f.paidCost[g] *= m; } }
  }
}
// Ce que les établissements d'un dépôt possèdent déjà (leur production, leurs intrants payés) : le reste du stock du dépôt vient d'ailleurs
// (importation de la Société, entrepôt) est à la Société, qui l'offre à la bourse
const depotPaid = (d, g) => { let t = 0; for (const f of state.facilities) if (f.depotId === d.id && f.paid) t += f.paid[g] || 0; return t; };
const depotOwnHere = (d, g) => { let t = 0; for (const f of state.facilities) if (f.depotId === d.id && f.own) t += f.own[g] || 0; return t; };
// Lot V4-B4 : ce dont un établissement dispose comme intrant (ou outil) : ce qu'il a acheté à la bourse, payé à l'arrivée ; rien d'autre (plus d'achat de repli)
const inputStock = (f, g, d) => Math.max(0, (f.paid && f.paid[g]) || 0);
// Un intrant ou un outil consommé : ce qui est payé par contrat (son coût est inscrit au site à cette occasion, sans mouvement d'argent).
// Le stock du dépôt est déjà diminué par l'appelant.
function useInput(f, ent, g, qty, kind, d, part) {
  if (!(qty > 0)) return;
  if (f.wk) { const v = qty * marketPrice(g); if (part === 'tech' || kind === 'wear') f.wk.catTech += v; else f.wk.catMP += v; f.wk.bought = 1; } // les parts du coût du mois, au prix du marché (catégories calculées)
  const P = sitePaid(f), C = sitePaidCost(f), have = P[g] || 0, used = Math.min(qty, have);
  if (used > 1e-12) {
    const cost = have > 1e-12 ? (C[g] || 0) * used / have : 0;
    P[g] = have - used; C[g] = Math.max(0, (C[g] || 0) - cost);
    gflow(g, 'inputs', used);
    if (costSite && costSite.wk && costSite.wk[kind] !== undefined) costSite.wk[kind] += cost;
  }
}
// Le stock d'un bien périssable perdu dans un dépôt : ce qui était payé par contrat part d'abord (le reste sort de l'invendu, spoilReconcile)
const bourseSitesPaid = (d, g) => state.facilities.reduce((t, f) => t + (f.depotId === d.id && f.paid ? Math.max(0, f.paid[g] || 0) : 0), 0);
function bourseSpoilPaid(d, g, q) {
  let left = q;
  for (const f of state.facilities) if (f.depotId === d.id && f.paid && f.paid[g] > 0 && left > 0) {
    const k = Math.min(left, f.paid[g]), c = f.paid[g] > 0 ? (f.paidCost[g] || 0) * k / f.paid[g] : 0;
    f.paid[g] -= k; f.paidCost[g] = Math.max(0, (f.paidCost[g] || 0) - c); left -= k;
  }
}

// ---------- Les bourses ----------
const capitalDistrict = () => (state.districts || []).find(d => isCapital(cellAt(d.x, d.y)));
// La bourse d'une case : celle de son district, sinon celle de la capitale ; sans aucun district (partie d'avant), la bourse « hors district »
function bourseOfCell(c) {
  const d = districtOf(c) || capitalDistrict();
  if (d) return { key: d.id, B: d.bourse || (d.bourse = newBourse()), d };
  return { key: 0, B: state.bourseHD || (state.bourseHD = newBourse()), d: null };
}
const allBourses = () => [...(state.districts || []).filter(d => d.bourse).map(d => d.bourse), ...(state.bourseHD ? [state.bourseHD] : [])];
function findContract(id) {
  for (const B of allBourses()) {
    const c = B.contracts.find(x => x.id === id) || B.closed.find(x => x.id === id);
    if (c) return { c, B };
  }
  return null;
}
const activeContracts = () => allBourses().flatMap(B => B.contracts);
const siteLabel = f => f.firm ? ((firmById(f.firm) || {}).name || 'société') : ENTERPRISES[entKeyOf(f)].name;

// ---------- Les annonces d'un établissement ----------
let specCache = null;
// Ce qu'un établissement demande : intrants de son atelier et outils de ses ouvriers. flowMonthly : sa consommation ; T : le stock visé
// (workshopInputNeed pour un intrant, ENTERPRISE.toolBufferWeeks semaines d'usure pour les outils : une réserve fixe)
function demandSpecs(f) {
  if (f.acct || f.atelier) return f.specs || []; // une centrale : ses demandes sont calculées par sim_centrales.js ; un Atelier, par ateliersWeek
  if (f.supplyRisk > 0 && !f.kind) return demandSpecsRaw(f).map(s => s.kind === 'inputs' ? { ...s, T: s.T * (1 + f.supplyRisk) } : s); // marge de sécurité selon les retards de ses fournisseurs
  return demandSpecsRaw(f);
}
function demandSpecsRaw(f) {
  const c = specCache && specCache.day === state.day && specCache.state === state ? specCache : (specCache = { day: state.day, state, map: new Map() });
  const hit = c.map.get(f);
  if (hit) return hit;
  const out = [], def = FACILITIES[f.type];
  if (!f.ruin) {
    if (isWorkshop(def)) {
      const outMonth = siteOutputMonth(def, f.wanted);
      for (const [g, per] of Object.entries(inputsOf(def, f))) {
        const flow = outMonth * per;
        if (flow > 1e-6) out.push({ g, flowMonthly: flow, T: workshopInputNeed(f, g), kind: 'inputs' });
      }
    }
    if (def.special === 'ranch' && f.herdOrder && !f.herdOrder.arrived) out.push({ g: 'cattle', flowMonthly: f.herdOrder.qty, T: f.herdOrder.qty, kind: 'inputs' }); // lot V4-B6 : le cheptel de départ
    const crew = Object.values(f.wanted).reduce((s, n) => s + n, 0);
    if (crew > 0 || siteEquipTools(f) > 0 || f.hearth) { // lot V4I-1 : les outils des ouvriers d'abord ; ceux de l'équipement ne sont demandés que quand la réserve des ouvriers est faite (sinon ils les privent de leurs outils)
      const wk = siteToolWearMonth(f, crew) - equipWearMonth(f), ok = wk <= 0 || inputStock(f, 'tools', null) + contractIncoming(f, 'tools') >= wk / WEEKS_PER_MONTH * ENTERPRISE.toolBufferWeeks - 1e-9;
      const flow = ok ? siteToolWearMonth(f, crew) : wk;
      if (flow > 0 || f.hearth) out.push({ g: 'tools', flowMonthly: flow + (f.hearth || 0), T: flow / WEEKS_PER_MONTH * ENTERPRISE.toolBufferWeeks + (f.hearth || 0), kind: 'wear' });
    }
    if (f.coalFirst > 0) out.push({ g: 'coal', flowMonthly: f.coalFirst, T: f.coalFirst, kind: 'inputs' }); // son premier mois de charbon minéral, avant de changer de feu
    out.push(...siteEquipNeeds(f)); // lot V4I-1 : vivres et renouvellement des bœufs de la charrue
  }
  c.map.set(f, out);
  return out;
}
// Lot V4E : l'invendu d'un producteur reste sur ses sites (son stock) ; on ne l'achète qu'à lui, et la marchandise sort de ses dépôts, le plus fourni d'abord.
// Rend les dépôts de ses sites qui produisent ce bien, sans doublon, avec ce qui y est libre (ni promis à un transport, ni sous contrat de la bourse, ni payé par un atelier du dépôt)
function sellerDepots(ent, g) {
  const seen = new Set(), out = [];
  for (const f of state.facilities) {
    if (f.ruin || seen.has(f.depotId) || !siteGoods(f).includes(g) || entOf(f) !== ent) continue;
    seen.add(f.depotId);
    const d = depotById(f.depotId);
    if (d) out.push({ d, free: Math.max(0, (d.stock[g] || 0) - promisedFrom(d, g) - (bourseHold.get(d.id + ':' + g) || 0) - depotPaid(d, g)) });
  }
  return out.sort((a, b) => b.free - a.free);
}
const sellerOnHand = (ent, g) => Math.min(Math.max(0, ent.unsold[g] || 0), sellerDepots(ent, g).reduce((t, x) => t + x.free, 0));
// Le prix maximal d'une demande (lot V4A-1p : chacun fixe son prix). La borne : pour une société privée, le prix au-delà duquel la marge du site devient
// négative (prix de vente de son bien, moins ses autres coûts variables par unité, divisé par ce qu'il faut d'intrant par unité) ; une entreprise publique :
// 2 fois le prix du bien ; la centrale d'achat public : la parité import (le Trésor paie) ; la centrale d'export a un prix fixe (le prix du contrat moins sa marge).
// Le transport terrestre du stock de la Société (son dépôt) jusqu'au dépôt de l'acheteur public : sans lui, la parité import +5 % ne couvre jamais l'offre rendue
const publicHaul = (f, g) => { const d = depotById(f.depotId); return d ? landCost(g, sndStockDepot(), d) : 0; };
// Un chantier arrêté faute de matériaux monte son prix de 5 % par semaine d'arrêt, comme un site (24 décembre 2026) : sinon des planches en vente à côté lui restent « trop chères »
const siteHurry = f => { const p = projectById(f.project); return p && p.matWeeks > 0 ? Math.min(SUPPLY_RULES.buildBidMax, Math.pow(1 + SUPPLY_RULES.stopBidStep, p.matWeeks)) : 1; };
function bidBound(f, g) {
  // La Société des charrettes (13 décembre 2026) : au plus le prix que la Société de distribution demande pour ce qu'elle a importé, rendu chez elle
  // (ses bœufs importés par la terre lui coûtent plus que la parité import) ; sinon comme un acheteur public
  if ((f.acct && f.kind === 'snt' || f.atelier) && (g === 'cattle' || g === 'carriage')) { const base = sndTop(g) + publicHaul(f, g), d = depotById(f.depotId);
    const asks = sndOfferSpecs().filter(s => s.g === g && s.free > 0.01).map(s => askPrice(s.z, g) + (d ? landCost(g, depotById(s.z.depotId), d) : 0));
    return Math.max(base, ...asks); }
  if (f.acct) return fixedBid(f) ? ((f.bids && f.bids[g]) || marketPrice(g)) : f.kind === 'ville' ? marketPrice(g) * BOURSE.publicBidFactor : (sndTop(g) + publicHaul(f, g)) * (f.kind === 'build' ? BOURSE.buildBidFactor * siteHurry(f) : 1); // lot V4-B6 : plus le transport depuis le stock de la Société (son offre est au dépôt, +5 %) ; lot V4-B1 : un acheteur public paie au plus le prix de la Société (parité import + sa marge) ; lot V4-CV : la centrale de ville paie le transport d'un producteur du pays : le double du prix du bien (comme une unité de production publique)
  if (f.store) return marketPrice(g); // le stock d'avance d'un entrepôt de chantier : au prix du marché, jamais plus
  if (f.atelier) { const d = depotById(f.depotId), A = d ? sndOfferSpecs().filter(s => s.g === g && s.free > 0.01).map(s => askPrice(s.z, g) + landCost(g, depotById(s.z.depotId), d)) : []; return Math.max(sndTop(g) + publicHaul(f, g), A.length ? Math.min(...A) : 0); } // … rendu depuis le dépôt où elle l'a vraiment, même loin (25 décembre 2026). Un Atelier (13 décembre 2026) : au plus le prix de la Société rendu chez lui, qu'il répercute dans ses prix
  const p = marketPrice(g);
  const def = FACILITIES[f.type], S = siteCostSummary(f);
  // Un intrant technique (les outils d'usure) : le site paie jusqu'à ce que lui coûterait la rupture (fiches de décision 2.3, 13 décembre 2026) :
  // sans outils il ne produit que la moitié ; la production perdue d'un mois, rapportée aux caisses qu'il use par mois. Jamais moins qu'avant.
  if (g === 'tools' && S && S.out > 1e-6) {
    const crew = Object.values(f.workers || {}).reduce((t, n) => t + n, 0), need = siteToolWearMonth(f, crew);
    const lost = (1 - ENTERPRISE.noToolsOutput) * S.perWeek * WEEKS_PER_MONTH * marketPrice(siteGood(f));
    if (need > 1e-6) return Math.max(p * (f.firm ? BOURSE.noMarginBidFactor : BOURSE.publicBidFactor), lost / need);
  }
  // Un site arrêté faute d'intrant monte son prix maximal de 5 % par semaine d'arrêt (option retenue le 13 décembre 2026), jusqu'à deux fois
  if (inputsOf(def, f)[g] && (f.noInputWeeks || 0) > 0) return bidBoundBase(f, g, p, def, S) * Math.min(SUPPLY_RULES.stopBidMax, Math.pow(1 + SUPPLY_RULES.stopBidStep, f.noInputWeeks));
  return bidBoundBase(f, g, p, def, S);
}
function bidBoundBase(f, g, p, def, S) {
  // Un gros utilisateur de matières premières, public compris (fiches de décision 2.2) : au plus ce que sa marge permet sur sa matière
  if (!f.firm && !(siteHasCat(f, 'mp') && inputsOf(def, f)[g])) return p * BOURSE.publicBidFactor;
  const per = g === 'tools' ? null : inputsOf(def, f)[g];
  if (!per || !S || S.out < 1e-6) return p * BOURSE.noMarginBidFactor;
  const unitOther = (S.cost.wages + S.cost.transport + S.cost.wear) / S.out; // autres coûts variables par unité, hors intrants
  const room = marketPrice(siteGood(f)) - unitOther;
  return Math.max(p * BOURSE.minBidFactor, room / per);
}
// Le prix gardé d'une semaine à l'autre (f.bid[g]) ; au départ, la borne d'une unité de production (la centrale d'achat public : le double du prix du bien, sans dépasser la parité import)
function bidPrice(f, g) {
  if (fixedBid(f)) return (f.bids && f.bids[g]) || marketPrice(g);
  const b = bidBound(f, g), cur = f.bid && f.bid[g];
  if (f.kind === 'snt' && (g === 'cattle' || g === 'carriage')) return b; // la Société des charrettes paie tout de suite sa borne pour son parc : ses entrepôts attendent des charrettes
  if (cur > 0) return Math.min(cur, b);
  if (f.kind === 'build' || f.atelier) return b; // un chantier (et un Atelier) ouvre à sa borne : il veut ses matériaux tout de suite, pas après des semaines de +1 %
  return f.acct ? Math.min(marketPrice(g) * BOURSE.publicBidFactor, b) : b;
}
// Le prix demandé par un vendeur (f.ask[g]), gardé d'une semaine à l'autre ; au départ, le prix du bien. Jamais sous son coût variable d'une unité ; plus de plafond à la parité import depuis le 13 décembre 2026
// Un stock de plus de deux mois de sa pleine production est déjà payé : son coût ne compte plus, il part au prix du marché. Avant (24 décembre 2026), une ferme qui
// ne vendait plus s'arrêtait, son coût par sac montait, elle demandait encore plus cher, et des dizaines de milliers de sacs dormaient pendant que le pays avait faim.
function siteGlut(f, g) {
  if (f.ruin || f.acct || GOODS[g].perishable || g !== siteGood(f)) return false;
  const full = Object.fromEntries(Object.keys(staffUnit(f)).map(q => [q, maxOf(f, q)]));
  return Math.max(0, siteOwn(f)[g] || 0) > BOURSE.glutMonths * Math.max(siteOutputMonth(FACILITIES[f.type], full), siteOut(f, g) * WEEKS_PER_MONTH, 1);
}
// Un stock qui dort (Charles, 28 décembre 2026) : les tailleurs gardaient 2 893 tenues plutôt que d'en céder à un pays pour un peu moins que leur coût. Le stock se compte en mois de ventes :
// au-delà de deux, le plancher du vendeur descend chaque semaine (f.cut), et remonte quand il n'en reste qu'un. Jamais pour les vivres et les outils
function siteSleepWeek(used) {
  for (const f of state.facilities) {
    const g = !f.ruin && !f.acct && FACILITIES[f.type] ? siteGood(f) : null; if (!g || GOODS[g].perishable || SND_FIRST.includes(g)) { if (f.cut) delete f.cut; continue; }
    const own = Math.max(0, siteOwn(f)[g] || 0), sold = used.get(f.id + '|' + g + '|o') || 0; if (!(own > 1) && !f.cut) continue;
    const months = own / Math.max(sold, 0.1 * siteOutputMonth(FACILITIES[f.type], Object.fromEntries(Object.keys(staffUnit(f)).map(q => [q, maxOf(f, q)]))), 1), cut = clamp((f.cut || 0) + (months > BOURSE.sleepMonths * (f.cut ? 0.5 : 1) ? 1 : -1) * BOURSE.sleepStep, 0, BOURSE.sleepCut);
    if (cut > 1e-9) f.cut = cut; else delete f.cut;
  }
}
// Ce qu'une unité coûte au site quand il tourne à plein, aux salaires et aux prix du jour. Un site arrêté faute d'acheteur ne produit presque rien : son coût par unité s'envole, et il demandait
// quatre à six fois le prix du marché (des planches à 373 pour 58, 24 décembre 2026) : il ne vendait plus, ne repartait plus, et les chantiers attendaient ces mêmes planches
function fullRunCost(f, g) {
  const def = FACILITIES[f.type], staff = Object.fromEntries(Object.keys(staffUnit(f)).map(q => [q, maxOf(f, q)])), out = siteOutputMonth(def, staff), e = entOf(f); if (!(out > 0)) return null;
  return (Object.entries(staff).reduce((t, [q, n]) => t + n * payOf(e, q), 0) / out + Object.entries(inputsOf(def, f)).reduce((t, [i, per]) => t + per * Math.min(marketPrice(i), (f.lastPaid || {})[i] || Infinity), 0)) * BOURSE.fullRunMargin; // sa matière au prix qu'il la paie vraiment : le prix du pays compte le charroi des autres (une scierie à côté de sa forêt payait son bois 27, on le lui comptait 44)
}
function askBounds(f, g) {
  if (f.etat) { const p = statePrice(g); return { floor: p, ceil: p }; } // l'État vend ses commandes au prix de la bourse
  if (f.house) { const p = housePrice(f.house, g); return { floor: p, ceil: p }; } // une maison de commerce fixe son prix elle-même (sim_maisons.js)
  if (f.snd) { const cost = state.snd.avg[g] || marketPrice(g); const cl = (state.snd.clearance || {})[g], low = cost * (cl ? SND_FIRST.includes(g) ? 1 : 1 - cl : 1 + sndMargin() / 2); return { floor: low, ceil: Math.max(low, sndTop(g)) }; } // la Société : jamais sous son coût rendu et la moitié de sa marge ; un stock qui dort part jusqu’à 30 % sous son coût, pour rendre de l’argent à la caisse (28 décembre 2026) ; les vivres et les outils, jamais sous leur coût : les fermes d’ici n’y survivraient pas
  const ceil = Infinity; // 13 décembre 2026 : le prix d'un vendeur n'est plus plafonné à la parité d'import ; l'acheteur prend le moins cher
  let floor = priceBand(g).floor;
  if (siteGlut(f, g)) return { floor, ceil: Math.max(floor, marketPrice(g)) };
  if (g === siteGood(f) && !f.acct && !GOODS[g].perishable && !(siteOut(f, g) > 1e-6) && (siteOwn(f)[g] || 0) > 0.01) return { floor, ceil: Math.max(floor, marketPrice(g) * BOURSE.idleAsk) }; // arrêté avec du stock : ce stock est déjà payé, il repart près du prix du marché
  if (g === siteGood(f)) { const e = entOf(f), v0 = e ? variableUnitCost(e) : null, nc = v0 > 0 ? fullRunCost(f, g) : null, v = nc ? Math.min(v0, nc) : v0; if (v > 0) floor = Math.max(floor, v * Math.min(1 - (f.cut || 0), e.distress || (!f.firm && e.cash <= 0 && siteHasCat(f, 'tenseSell')) ? PRIVATE.fireSaleFloor : 1)); } // en difficulté : vente à prix bas ; une entreprise publique à caisse vide qui vend à flux tendu aussi (fiches de décision 2.6)
  return { floor: Math.min(floor, ceil), ceil };
}
function askPrice(f, g) {
  const b = askBounds(f, g), cur = f.ask && f.ask[g];
  if (f.snd) return clamp(cur > 0 ? cur : b.floor * (1 + sndMargin()), b.floor, b.ceil); // départ : coût rendu plus 5 %
  return clamp(cur > 0 ? cur : marketPrice(g), b.floor, b.ceil);
}
// Le prix d'un bien échangé à la bourse : la moyenne, pondérée par le débit, des contrats en vigueur et de ceux clos depuis un mois, hors export (null s'il n'y en a pas)
function bourseAvgPrice(g) {
  let v = 0, q = 0;
  for (const B of allBourses()) for (const c of [...B.contracts, ...B.closed]) {
    if (c.good !== g || c.scope === 'inner' || houseBuyer(c) || c.status === 'failed' || c.endDay < state.day - 31) continue;
    v += c.unitPrice * c.flowMonthly; q += c.flowMonthly;
  }
  return q > 0.01 ? v / q : null;
}
// Après l'appariement : le vendeur dont l'offre est prise en entier monte son prix de 1 %, celui dont moins de la moitié est prise le baisse de 1 % (10 % pour un bien périssable) ;
// l'acheteur servi en entier baisse son prix maximal de 1 % (sans passer sous le dernier prix payé), servi à moins de la moitié le monte de 1 %, jusqu'à sa borne
function bourseUpdatePrices(offers, demands) {
  const stepOf = g => GOODS[g].perishable ? PERISHABLE.priceMaxStep : 0.01;
  for (const a of offers) {
    if (!a.f || a.f.acct || a.f.res || !(a.flowMonthly > 0.01)) continue;
    const taken = (a.flowMonthly - a.res) / a.flowMonthly, cur = askPrice(a.f, a.good), st = stepOf(a.good), b = askBounds(a.f, a.good);
    // Trop de stock (lot V4A-1q) : au-delà de BOURSE.stockCoverWeeks semaines de couverture de l'offre, la baisse prend 1 % de plus par tranche de 4 semaines, au plus 5 % par semaine
    const cover = (a.stockAvail || 0) / (a.flowMonthly / WEEKS_PER_MONTH), dn = GOODS[a.good].perishable ? st : a.f.snd && !SND_FIRST.includes(a.good) && (state.snd.clearance || {})[a.good] || a.f.cut ? BOURSE.dropMax : Math.min(BOURSE.dropMax, Math.max(st, Math.ceil((cover - BOURSE.stockCoverWeeks) / BOURSE.stockCoverStep - 1e-9) * 0.01));
    const next = taken >= 0.99 ? cur * (1 + st) : taken < 0.5 ? cur * (1 - dn) : cur;
    (a.f.ask = a.f.ask || {})[a.good] = clamp(next, b.floor, b.ceil);
    a.price = a.f.ask[a.good];
  }
  for (const a of demands) {
    const f = a.f;
    if (!f || fixedBid(f) || !(a.full > 0.01)) continue;
    const served = (a.full - a.res) / a.full, cur = bidPrice(f, a.good), st = stepOf(a.good), bound = bidBound(f, a.good);
    let next = cur;
    if (served >= 0.99) next = Math.max(cur * (1 - st), (f.lastPaid && f.lastPaid[a.good]) || 0);
    else if (served < 0.5) { // mal servi : il va tout de suite jusqu'à l'offre restée sans preneur la moins chère, rendue chez lui, si sa borne le permet (27 décembre 2026) ; sinon il monte de 1 %
      let best = Infinity; for (const o of offers) if (o.good === a.good && o.res > 0.01 && o.site !== a.site) best = Math.min(best, o.price + landCost(o.good, o.depot, a.depot));
      next = Math.max(cur * (1 + st), best <= bound ? best + 1e-6 : 0);
    }
    (f.bid = f.bid || {})[a.good] = Math.min(Math.max(next, 0), bound);
  }
}
// Ce qu'un établissement peut offrir : sa production prévue (au mois) et ce qu'il a déjà en dépôt, à vendre dans le mois
function offerSpecs(f) {
  const out = [];
  if (f.ruin) return out;
  const d = depotById(f.depotId), def = FACILITIES[f.type], O = siteOwn(f);
  for (const g of siteGoods(f)) {
    let held = 0;
    if (g === 'cattle' && f.herdOrder && !f.herdOrder.arrived) held = f.herdOrder.qty; // le cheptel de départ du ranch n'est pas à vendre
    const avail = Math.max(0, Math.min(O[g] || 0, (d.stock[g] || 0) - promisedFrom(d, g) - held));
    let fc = siteOut(f, g) * WEEKS_PER_MONTH;
    if (!(fc > 0) && g === siteGood(f) && !isWorkshop(def) && !f.techIdle) fc = siteOutputMonth(def, f.workers) * 0.9; // site primaire qui démarre : sa capacité présente
    // Un périssable ne se produit que vendu d'avance : un site arrêté propose ce qu'une équipe ferait, sinon il ne vend plus rien et ne repart jamais
    if (!(fc > 1e-6) && g === siteGood(f) && GOODS[g].perishable && !f.techIdle && !f.reducedIdle && Object.values(f.wanted).some(n => n > 0)) { let cap = siteOutputMonth(def, f.wanted) * 0.9; for (const [i, per] of Object.entries(inputsOf(def, f))) if (GOODS[i].perishable !== true && per > 0) cap = Math.min(cap, (inputStock(f, i, null) + contractIncoming(f, i)) / per * WEEKS_PER_MONTH); if (g !== 'milk') fc = Math.max(0, cap); }
    const flow = fc + avail;
    if (flow > 0.01) out.push({ g, flowMonthly: flow, stockAvail: avail });
  }
  return out;
}

// ---------- Une semaine de bourse ----------
const weekOfBourse = (B, g) => B.week[g] || (B.week[g] = { offerQ: 0, demandQ: 0, signedQ: 0, inForceQ: 0, unmetDemandQ: 0, unmetOfferQ: 0, lo: null, hi: null, tonsOut: 0 });
function notePrice(B, g, p) {
  const P = B.prices[g] || (B.prices[g] = { lo: p, hi: p });
  const w = weekOfBourse(B, g);
  w.lo = w.lo === null ? p : Math.min(w.lo, p); w.hi = w.hi === null ? p : Math.max(w.hi, p);
  P.lo = P.lo === undefined ? p : Math.min(P.lo, p); P.hi = P.hi === undefined ? p : Math.max(P.hi, p);
}
// Avance mensuelle du Trésor à une entreprise publique dont la caisse ne couvre pas ses contrats d'achat du mois
function bourseAdvances(demandsByEnt) {
  const mk = districtMonthKey();
  for (const t in state.enterprises) {
    const e = state.enterprises[t];
    if (e.bourseAdvMonth === mk) continue;
    e.bourseAdvMonth = mk;
    const M = (demandsByEnt.get(e) || 0), need = M - Math.max(0, e.cash);
    if (need < 1) continue;
    if (!(e.advance > 0)) addLog(`Le Trésor avance à ${ENTERPRISES[t].name} ses achats d’intrants et d’outils du mois (${fmt(need)}) : sa caisse ne couvre pas ses contrats. L’avance se rembourse sur ses ventes.`);
    e.cash += need; txn(e, 'advance', need, '', 0, 'Trésor'); e.advance = (e.advance || 0) + need;
    state.pendingAdvances = (state.pendingAdvances || 0) + need; flow('inputAdvances', need);
  }
}
function closeContract(B, c, status) {
  c.status = status;
  B.contracts = B.contracts.filter(x => x !== c);
  B.closed.unshift(c);
  if (B.closed.length > BOURSE.closedKept) B.closed.length = BOURSE.closedKept;
}
// Étape de la semaine, avant la logistique : rapprochement de la propriété, échéances, annonces, appariement, besoins sans preneur
// Ce que les contrats en vigueur font partir cette semaine de chaque dépôt (clé « dépôt:bien ») : la logistique n'y touche pas
let bourseHold = new Map();
// Ce que les producteurs possèdent encore dans chaque dépôt (même clé) : un entrepôt ne se remplit pas chez eux, il achète à la bourse (23 décembre 2026 :
// la logistique emportait la récolte d'une ferme à l'entrepôt de la Société sans l'acheter, et personne ne pouvait plus la vendre)
let ownHold = new Map();
function ownHoldCompute() {
  const m = new Map();
  for (const f of state.facilities) if (f.own) for (const g in f.own) if (f.own[g] > 1e-9) { const k = f.depotId + ':' + g; m.set(k, (m.get(k) || 0) + f.own[g]); }
  ownHold = m;
}
// Une marchandise de producteur qui dort dans l'entrepôt d'un autre (parties d'avant cette correction) : la Société de distribution l'achète, au prix du marché.
// Ce que le producteur doit au Trésor passe d'abord à la Société (aucun argent ne bouge), le reste se paie sur la caisse de la Société, semaine après semaine.
function strandedWeek() {
  const snd = state.snd; if (!snd) return;
  const lots = new Map(); // bien → [{ f, e, q }]
  for (const f of state.facilities) { const e = entOf(f); if (!e || f.ruin || !f.own) continue;
    const d = depotById(f.depotId); if (!d) continue;
    for (const g in f.own) { if (!(f.own[g] > 1) || !GOODS[g]) continue;
      const all = depotOwnHere(d, g), out = f.own[g] * Math.max(0, 1 - Math.max(0, (d.stock[g] || 0) - depotPaid(d, g)) / all);
      if (out >= 1) { if (!lots.has(g)) lots.set(g, []); lots.get(g).push({ f, e, q: out }); } } }
  for (const [g, L] of lots) {
    // ce qui existe vraiment ailleurs et que personne d'autre ne possède : le stock du pays, moins celui de la Société, des centrales et de ce qui est à sa place
    let room = state.depots.reduce((t, d) => t + sndOwnAt(d, g), 0) - (snd.stock[g] || 0);
    const price = marketPrice(g); let sold = 0, val = 0;
    for (const { f, e, q } of L) {
      let n = Math.floor(Math.min(q, room, (e.unsold || {})[g] || 0)); if (n < 1) continue;
      const debt = entPrivate(e) ? 0 : Math.max(0, e.advance || 0);
      n = Math.min(n, Math.floor((debt + Math.max(0, snd.cash) * (allBourses().some(B => ((B.week[g] || {}).unmetDemandQ || 0) > 1) ? STRANDED_HUNGRY : STRANDED_CASH)) / price + 1e-9)); if (n < 1) continue;
      const v = n * price, swap = Math.min(v, debt), cash = v - swap;
      if (swap > 0) { e.advance -= swap; snd.advance = (snd.advance || 0) + swap; e.week.sales += swap; e.cum.sales += swap; }
      if (cash > 0) { snd.cash -= cash; txn(snd, 'buy', -cash, g, n, e.type && ENTERPRISES[e.type] && !entPrivate(e) ? ENTERPRISES[e.type].name : e.name || ''); entSale(e, cash, g, n, DISTRIBUTION.name); }
      snd.week.purchases += v; snd.cum.purchases += v;
      noteSold(e, g, n); recordSale(g, n, v, 'domestic'); sndReceive(g, n, price);
      e.unsold[g] -= n; f.own[g] -= n; room -= n; sold += n; val += v;
    }
    if (sold >= 1) addLog(`La ${DISTRIBUTION.name} achète ${cargo(g, sold)} qui dormaient dans ses entrepôts sans être vendus : ${fmt(val)} aux producteurs.`);
  }
}
const STRANDED_CASH = 0.25; // part de sa caisse que la Société y met au plus chaque semaine…
const STRANDED_HUNGRY = 0.9; // … presque toute quand des acheteurs attendent ce bien : elle le revend aussitôt, et sa caisse revient plus grosse
function bourseHoldCompute() {
  ownHoldCompute();
  const m = new Map();
  for (const c of activeContracts()) {
    if (c.status === 'done') continue;
    const fs = siteById(c.siteFrom);
    if (!fs || (fs.id < 0 && !fs.snd) || fs.res) continue;
    const k = fs.depotId + ':' + c.good;
    m.set(k, (m.get(k) || 0) + c.flowMonthly / WEEKS_PER_MONTH);
  }
  bourseHold = m;
}
// Ce qui se gâte se vend deux semaines d'avance : un contrat échu laissait trois semaines sans vente, donc sans production, et les pêcheurs partaient ailleurs. Il est reconduit
// d'un mois au même prix, cinq fois au plus, tant que le prix couvre le coût du vendeur et que l'acheteur en veut encore (24 décembre 2026)
function perishRenew(c, fs, fb) {
  if (!GOODS[c.good].perishable || (c.renewed || 0) >= PERISH_SALE.renews || c.siteFrom <= 0 || !entOf(fs) || entOf(fs).closed) return false;
  if (!demandSpecs(fb).some(s => s.g === c.good) || c.unitPrice < askBounds(fs, c.good).floor * 0.98 || c.unitPrice > bidBound(fb, c.good) * 1.02) return false;
  c.renewed = (c.renewed || 0) + 1; c.endDay = state.day + 30; return true;
}
function bourseWeek() {
  specCache = null;
  siteOwnSync();
  strandedWeek();
  const bourses = new Map(); // clé → { B, d }
  for (const f of state.facilities) { const b = bourseOfCell(cellOf(f)); f.bourse = b.key; if (!bourses.has(b.key)) bourses.set(b.key, b); }
  for (const B of allBourses()) { B.week = {}; B.unmet = []; }
  for (const x of bourses.values()) { x.B.week = {}; x.B.unmet = []; }
  // Échéances : un contrat échu, dont un établissement a disparu, ou défaillant (en retard depuis la durée de vie d'une annonce), se clôt
  for (const B of allBourses()) for (const c of [...B.contracts]) {
    const fs = siteById(c.siteFrom), fb = siteById(c.siteTo);
    if (c.status === 'failed') closeContract(B, c, 'failed');
    else if (state.day >= c.endDay && fs && fb && !fs.ruin && !fb.ruin && perishRenew(c, fs, fb)) continue;
    else if (state.day >= c.endDay || !fs || !fb || fs.ruin || fb.ruin) closeContract(B, c, 'done');
  }
  // Annonces
  const offers = [], demands = [], demandsByEnt = new Map();
  const used = new Map(); // « établissement|bien|côté » → débit déjà sous contrat
  for (const B of allBourses()) for (const c of B.contracts) {
    if (c.status === 'done') continue;
    used.set(c.siteFrom + '|' + c.good + '|o', (used.get(c.siteFrom + '|' + c.good + '|o') || 0) + c.flowMonthly);
    used.set(c.siteTo + '|' + c.good + '|d', (used.get(c.siteTo + '|' + c.good + '|d') || 0) + c.flowMonthly);
  }
  siteSleepWeek(used);
  const firmBudget = new Map();
  for (const f of state.facilities) {
    if (f.ruin) continue;
    const bx = bourses.get(f.bourse), ent = entOf(f);
    if (!ent) continue;
    for (const s of offerSpecs(f)) {
      const a = newAnnonce('offer', { actor: licKeyOf(f), site: f.id, good: s.g, flowMonthly: s.flowMonthly, price: askPrice(f, s.g), stockAvail: s.stockAvail, week: state.week });
      a.res = Math.max(0, s.flowMonthly - (used.get(f.id + '|' + s.g + '|o') || 0)); a.b = bx; a.f = f; a.depot = depotById(f.depotId);
      weekOfBourse(bx.B, s.g).offerQ += s.flowMonthly;
      offers.push(a);
    }
    for (const s of demandSpecs(f)) {
      const price = marketPrice(s.g);
      let post = s.flowMonthly;
      if (entPrivate(ent)) { // solvabilité : une société ne poste que ce que sa caisse couvre sur un mois
        const left = firmBudget.has(ent) ? firmBudget.get(ent) : Math.max(0, ent.cash);
        const value = post * price, ok = Math.min(value, left);
        post = value > 1e-9 ? post * ok / value : post;
        firmBudget.set(ent, left - ok);
      } else demandsByEnt.set(ent, (demandsByEnt.get(ent) || 0) + post * price);
      const a = newAnnonce('demand', { actor: licKeyOf(f), site: f.id, good: s.g, flowMonthly: post, price: bidPrice(f, s.g), kind: s.kind, week: state.week });
      a.res = Math.max(0, post - (used.get(f.id + '|' + s.g + '|d') || 0)); a.b = bx; a.f = f; a.depot = depotById(f.depotId); a.full = s.flowMonthly;
      weekOfBourse(bx.B, s.g).demandQ += s.flowMonthly;
      demands.push(a);
    }
  }
  for (const s of sndOfferSpecs()) { // l'offre de la Société : son stock libre, entrepôt par entrepôt
    const bx = bourseOfCell(cellOf(s.z)); if (!bourses.has(bx.key)) bourses.set(bx.key, bx);
    const flow = s.free + (used.get(s.z.id + '|' + s.g + '|o') || 0);
    const a = newAnnonce('offer', { actor: 'snd', site: s.z.id, good: s.g, flowMonthly: flow, price: askPrice(s.z, s.g), stockAvail: s.free, week: state.week });
    a.res = s.free; a.b = bx; a.f = s.z; a.depot = depotById(s.z.depotId);
    weekOfBourse(bx.B, s.g).offerQ += flow;
    offers.push(a);
  }
  for (const g in (state.reserve && state.reserve.agency ? state.reserve.goods : {})) { // l'offre de la réserve : ce qu'elle a décidé de mettre en vente cette semaine
    const r = state.reserve.goods[g], o = r.offer;
    if (!o || o.until < state.day || !(r.qty > 1e-6)) continue;
    const z = resSite(), bx = bourseOfCell(cellOf(z)); if (!bourses.has(bx.key)) bourses.set(bx.key, bx);
    const flow = Math.min(o.q, r.qty) * WEEKS_PER_MONTH;
    z.ask = z.ask || {}; z.ask[g] = o.price;
    const a = newAnnonce('offer', { actor: 'res', site: z.id, good: g, flowMonthly: flow, price: o.price, stockAvail: Math.min(o.q, r.qty), week: state.week });
    a.res = Math.max(0, flow - (used.get(z.id + '|' + g + '|o') || 0)); a.b = bx; a.f = z; a.depot = depotById(z.depotId);
    weekOfBourse(bx.B, g).offerQ += flow; offers.push(a);
  }
  stateOffers(bourses, used, offers); // ce que l'État a commandé et met au marché
  houseOffers(bourses, used, offers); // les maisons de commerce : leur stock importé (sim_maisons.js)
  centralsPrepare(); centralDemands(bourses, used, demands);
  bourseAdvances(demandsByEnt);
  // Appariement : d'abord dans chaque bourse, puis ce qui reste entre les bourses (repli provisoire en attendant le marché interdistrict, V4A-1b)
  bourseMatch(offers, demands, 'local');
  if (bourses.size > 1) bourseMatch(offers, demands, 'interdistrict');
  bourseUpdatePrices(offers, demands);
  bourseHoldCompute();
  // Résultats de la semaine
  // Le couloir de prix : le prix le plus bas et le plus haut des contrats en vigueur ; sans contrat, la meilleure offre (la moins chère) et la demande la plus offrante
  for (const B of allBourses()) for (const c of B.contracts) { const w = weekOfBourse(B, c.good); w.inForceQ += c.flowMonthly; if (c.scope !== 'inner') notePrice(B, c.good, c.unitPrice); }
  for (const a of offers) { const w = weekOfBourse(a.b.B, a.good); if (a.res > 0.01) w.unmetOfferQ += a.res; w.askLo = Math.min(w.askLo ?? Infinity, a.price); }
  for (const a of demands) {
    if (a.f.house) continue; // ce qu'une maison achète pour l'étranger n'est pas un besoin du pays
    const w = weekOfBourse(a.b.B, a.good); w.bidHi = Math.max(w.bidHi ?? 0, a.price);
    if (a.res > 0.01 && a.f.kind !== 'exp') w.netHi = Math.max(w.netHi ?? -Infinity, a.price); // lot V4E-2 : le plus offrant des acheteurs sans preneur ; sa borne est déjà la parité import (bidBound)
  }
  for (const B of allBourses()) for (const g in B.week) { const w = B.week[g]; if (w.lo === null && Number.isFinite(w.askLo)) w.lo = w.askLo; if (w.hi === null && w.bidHi > 0) w.hi = w.bidHi; }
  state.bourseNeeds = [];
  for (const a of demands) if (a.res > 0.01 && !a.f.house) {
    const w = weekOfBourse(a.b.B, a.good), unmet = Math.min(a.res, a.full - (used.get(a.site + '|' + a.good + '|d') || 0));
    w.unmetDemandQ += a.res;
    // Un besoin resté sans preneur, et que le pays peut importer : la Société nationale l'importe (stockTargets)
    // Lot V4A-1r : la quantité importée ne dépasse pas la place libre du dépôt acheteur (essai : ne rien importer d'un bien déjà en vente sans preneur a vidé la caisse de l'État sur la partie jouée, retiré)
    const cheap = a.price < sndTop(a.good) - 1e-6; // lot V4-B1 : son prix maximal ne couvre pas le prix de la Société (parité import + marge) // lot V4E-2 : son prix maximal ne couvre pas le prix rendu de l'importation : pas un déficit à importer
    if (unmet > 0.01 && !(a.f.acct && a.f.kind === 'reserve') && !GOODS[a.good].well && !GOODS[a.good].fleet && (bestRoute(a.good, a.depot) || (state.snd && (state.snd.stock[a.good] || 0) > 1))) { // importable, ou déjà en stock à la Société (une route fermée ne coupe pas ce qu'elle a)
      let sd = sndStockDepot(); // lot V4-B1 : la Société importe pour son stock, jamais au dépôt de l'acheteur ; elle l'offre ensuite à la bourse
      const rt = bestRoute(a.good, a.depot), lead = rt ? orderedLeadWeeks(rt.route) : LOGISTICS.importLeadWeeks; // le délai réel de la route
      let want = unmet / WEEKS_PER_MONTH * (LOGISTICS.inputBufferWeeks + lead); // lot V4-B6 : le délai réel de la route
      if ((sd.stock[a.good] || 0) + freeSpace(sd) / GOODS[a.good].tons < want && portDepot().id !== sd.id) sd = portDepot(); // lot V4-B6 : son entrepôt est plein (du bois que personne n'achète) : le bien reste au port, d'où elle l'offre
      const sp = a.f.kind && a.f.specs ? a.f.specs.find(x => x.g === a.good) : null; // une centrale n'importe pas plus que son stock visé
      if (sp) want = Math.min(want, Math.max(0, sp.T) + (a.f.kind === 'ville' ? sp.flowMonthly / WEEKS_PER_MONTH * (lead + 3) : 0)); // le stock visé ; la centrale de ville y ajoute ce que ses commerçants consomment pendant le voyage de la commande (sinon elle ne l'a jamais en stock)
      const room = (sd.stock[a.good] || 0) + freeSpace(sd) / GOODS[a.good].tons; // la place libre de son entrepôt, sans compter ce qui s'y trouve déjà
      if (room > 0.01) state.bourseNeeds.push({ site: a.site, depotId: sd.id, good: a.good, qty: Math.min(want, room), noBuy: cheap || SHELF_GOODS.includes(a.good) && a.site < 0, unmet });
    }
    a.b.B.unmet.push({ good: a.good, site: a.site, flowMonthly: a.res });
  }
  for (const x of bourses.values()) { x.B.posted = Object.values(x.B.week).reduce((t, w) => t + w.offerQ + w.demandQ, 0); }
  spreadWeek();
}
// Pour chaque offre, de la moins chère à la plus chère, les demandes de la plus offrante à la moins offrante (prix maximal moins transport) ;
// contrats partiels des deux côtés ; la bourse ne vérifie rien et valide tout ce qui se recoupe.
// Le frais d'abord (22 décembre 2026) : une laiterie ne prend que le lait que les villes ne demandent pas, un saloir que le poisson dont elles ne veulent pas (25 décembre).
// Ce qui leur reste = ce qui est offert, moins ce que veulent les centrales de ville qu'un producteur peut servir à leur prix
const FRESH_TO = { milk: 'dairyWorks', fish: 'curing' };
function freshLeft(g, offers, demands) {
  const O = offers.filter(o => o.good === g && o.res > 0.01);
  const fresh = demands.filter(d => d.good === g && d.f.kind === 'ville' && d.res > 0.01 && O.some(o => d.price + 1e-9 >= o.price + landCost(g, o.depot, d.depot))).reduce((t, d) => t + d.res, 0);
  return Math.max(0, O.reduce((t, o) => t + o.res, 0) - fresh);
}
function bourseMatch(offers, demands, scope) {
  const PX = pactBook(), who = new Map(), buyer = f => { if (!who.has(f)) who.set(f, pactBuyer(f)); return who.get(f); }, tied = new Set(); // les pactes de fournisseur : ceux qui en ont un signent les premiers, jusqu'au volume promis
  if (PX.size) { const B = new Set(demands.filter(d => d.res > 0.01).map(d => d.good + '|' + buyer(d.f))); for (const [k, v] of PX) { const [s, g, b] = k.split('|'); if (v > 0.01 && B.has(g + '|' + b)) tied.add(s + '|' + g); } }
  const isTied = o => tied.size > 0 && o.site > 0 && tied.has(o.actor + '|' + o.good);
  const CP = new Map(); for (const o of offers) if (o.site > 0 && o.res > 0.01) { const a = captiveOf(entOf(o.f)); if (a) CP.set(a + '|' + o.good, o); } // une entreprise d'ici, associée d'une usine, n'achète pas ailleurs tant que cette usine peut la servir
  const todo = offers.filter(o => o.res > 0.01).sort((a, b) => isTied(b) - isTied(a) || a.price - b.price);
  for (const o of todo) {
    const ours = o.site > 0 && officeOwn(o.f), cands = [], pals = jvMembers(o.site > 0 ? entOf(o.f) : null); let keep = pals ? jvKeep(pals, o.good) : 0; // une société commune sert d'abord ses associés, et leur garde ce que leurs chantiers attendent encore
    for (const dm of demands) {
      if (dm.good !== o.good || dm.res <= 0.01 || dm.site === o.site || (dm.f.house && o.f.house)) continue; // une maison n'achète pas à une autre : elle vient pour les produits du pays
      if (scope === 'local' ? dm.b.key !== o.b.key : dm.b.key === o.b.key) continue;
      const desk = ours && worksBuyer(dm.f) === OFFICE_ID, kin = desk || o.site > 0 && dm.site > 0 && sameHouse(entOf(o.f), entOf(dm.f)); // desk : un site de l'Office de construction sert d'abord ses chantiers, à prix coûtant ; deux sites d'une même maison : à offre égale, ils se servent d'abord entre eux
      const tc = landCost(o.good, o.depot, dm.depot);
      if (CP.size) { const x = CP.get(worksBuyer(dm.f) + '|' + o.good); if (x && x !== o && x.res > 0.01 && dm.price + 1e-9 >= x.price + landCost(o.good, x.depot, dm.depot)) continue; }
      if (dm.price + 1e-9 < o.price + tc) continue; // prix maximal ≥ prix de l'offre + transport (règle actuelle)
      const pal = desk || !!pals && pals.includes(worksBuyer(dm.f));
      const rank = (dm.price - tc) * (kin ? BOURSE.kinRank : 1) + (pal ? 1e6 : 0), pk = isTied(o) ? `${o.actor}|${o.good}|${buyer(dm.f)}` : '';
      if (pk && PX.get(pk) > 0.01) cands.push({ dm, tc, kin, pal, pk, rank: rank + 2e6 });
      cands.push({ dm, tc, kin, pal, rank });
    }
    // Un contrat de l'État passe avant une maison de commerce, même si elle offre plus
    { const st = cands.filter(x => x.dm.actor === 'cen:exp'); if (st.length) { const lo = Math.min(...st.map(x => x.rank)); for (const x of cands) if (x.dm.f.house && !x.pk) x.rank = Math.min(x.rank, lo - 1e-6); } }
    cands.sort((a, b) => b.rank - a.rank);
    for (const x of cands) {
      if (o.res <= 0.01) break;
      // Unités entières (12 décembre 2026) : un contrat de sacs, de caisses ou de têtes porte un nombre entier d'unités ; arrondi au-dessus
      // si le vendeur l'a, sinon au-dessous ; seule la consommation entame une unité
      let raw = Math.min(o.res - (x.pal ? 0 : keep), x.dm.res, x.pk ? PX.get(x.pk) : Infinity); if (raw <= 0.01) continue;
      const fbs = x.dm.site > 0 ? facilityById(x.dm.site) : null, fs = o.site > 0 ? facilityById(o.site) : null;
      // Un producteur à flux tendu signe avec plusieurs fournisseurs : un contrat ne couvre que 60 % de sa demande de la semaine
      if (fbs && siteHasCat(fbs, 'tenseProd')) raw = Math.min(raw, Math.max(lotUp(o.good, 0.01), x.dm.flowMonthly * SUPPLY_RULES.firstSupplierShare));
      // Contrat d'enlèvement : l'huilerie prend toute la récolte de la palmeraie (jusqu'à une fois et demie sa demande)
      const offtake = fs && fbs && fs.type === 'palm' && fbs.type === 'oilMill' && o.good === 'palmFruit';
      if (offtake) raw = Math.min(o.res, x.dm.res * 1.5);
      if (fbs && FRESH_TO[o.good] === fbs.type) raw = Math.min(raw, freshLeft(o.good, offers, demands));
      let q = raw;
      if (isWholeGood(o.good)) { q = Math.ceil(raw - 1e-6); if (q > o.res + 1e-6) q = Math.floor(raw + 1e-6); if (q < 1) continue; }
      if (q <= 0.01) continue;
      bourseSign(x.kin ? { ...o, ask: o.price, price: Math.min(o.price, siteMarginalCost(o.f) ?? o.price) } : o, x.dm, q, x.tc, x.kin ? 'inner' : scope, offtake); // entre soi, à prix coûtant
      o.res -= q; x.dm.res = Math.max(0, x.dm.res - q); if (x.pk) PX.set(x.pk, Math.max(0, PX.get(x.pk) - q)); if (x.pal) keep = Math.max(0, keep - q);
    }
  }
}
// Le rabais d'un contrat d'enlèvement : 6 % l'an sur le capital que l'huilerie immobilise (ses semaines de stock d'huile, de 1 à 8), plus une prime
// pour le risque de prix (l'écart moyen du prix de l'huile sur les dernières semaines, en part de sa moyenne)
function offtakeDiscount(fb) {
  const e = entOf(fb), S = siteCostSummary(fb), wk = S && S.perWeek > 1e-9 ? ((e && e.unsold && e.unsold.palmOil) || 0) / S.perWeek : 1;
  const [lo, hi] = SUPPLY_RULES.offtakeStockWeeks, H = ((state.avgHist || {}).palmOil || []).filter(v => v > 0);
  const m = H.length ? H.reduce((t, v) => t + v, 0) / H.length : 0, vol = m > 0 ? H.reduce((t, v) => t + Math.abs(v - m), 0) / H.length / m : 0;
  return Math.min(0.5, SUPPLY_RULES.offtakeRate * clamp(wk, lo, hi) / 52 + vol);
}
function bourseSign(o, dm, q, tc, scope, offtake = false) {
  const fbS = dm.site > 0 ? facilityById(dm.site) : null;
  const B = dm.b.B, months = fbS && siteHasCat(fbS, 'mp') ? SUPPLY_RULES.mpMonths : fbS && siteHasCat(fbS, 'tenseProd') ? SUPPLY_RULES.tenseMonths : dm.f.house || o.f.house || o.f.etat ? 1 : BOURSE.commitMonths; // une maison ne s'engage que pour un mois
  // contrats longs (options retenues)
  // La centrale d'export est un intermédiaire à prix fixe : le producteur reçoit le prix du contrat étranger moins sa marge et moins le transport (son prix maximal moins le transport), pas son prix de demande ;
  // la centrale paie le transport à part et ne garde que sa marge
  // Le vendeur assume le transport (12 décembre 2026) : le prix du contrat est rendu chez l'acheteur (prix de l'offre + transport) ;
  // le vendeur réserve et paie le charroi. Option porteurs : acceptés jusqu'à la distance par défaut
  const disc = offtake && fbS ? offtakeDiscount(fbS) : 0; // le rabais du contrat d'enlèvement, sur le prix de la palmeraie
  const price = (dm.actor === 'cen:exp' ? Math.max(o.price, dm.price - tc) : o.price * (1 - disc)) + tc;
  const c = { id: state.nextId++, scope, buyer: dm.actor, seller: o.actor, siteFrom: o.site, siteTo: dm.site, good: o.good, flowMonthly: q, unitPrice: price,
    offtake: offtake || undefined, discount: disc || undefined, transportCost: tc, sellerPays: true, porterMaxKm: TRANSPORT_MARKET.porterMaxKm, months, period: 'semaine', startDay: state.day, endDay: state.day + Math.round(months * 30.44), delivered: 0, paid: 0, late: 0, status: 'valid', kind: dm.kind, buyerBourse: dm.b.key };
  if (o.ask !== undefined) c.ask = Math.max(price, o.ask + tc, Math.min(dm.price, marketPrice(o.good) + tc)); // entre soi : le prix du marché, pour juger chaque site (siteResult)
  if (GOODS[o.good].perishable && o.site > 0) { c.startDay += PERISH_SALE.leadDays; c.endDay += PERISH_SALE.leadDays; } // un périssable se vend deux semaines à l'avance (S-2) : la première livraison part dans deux semaines
  (dm.f.lastPaid = dm.f.lastPaid || {})[o.good] = price;
  B.contracts.push(c); B.signed++;
  const w = weekOfBourse(B, o.good); w.signedQ += q;
  if (scope !== 'inner') notePrice(B, o.good, price);
}

// ---------- L'exécution : la livraison part dès que la production sort ----------
const contractIncoming = (fb, g) => sumQty(state.transports, o => o.contract && o.siteTo === fb.id && o.good === g) + sumQty(state.inTransit, t => t.contract && t.siteTo === fb.id && t.good === g);
// Ce que l'acheteur voudrait recevoir cette semaine : de quoi remonter son stock payé jusqu'à la cible plus une semaine de consommation
function buyerWeekNeed(fb, g) {
  const s = demandSpecs(fb).find(x => x.g === g);
  if (!s) return 0;
  return Math.max(0, s.T + s.flowMonthly / WEEKS_PER_MONTH - ((fb.paid && fb.paid[g]) || 0) - contractIncoming(fb, g));
}
function bourseShipSite(f) {
  f.bDay = state.day;
  const mine = activeContracts().filter(c => c.siteFrom === f.id && c.status !== 'done' && !(c.startDay > state.day)); // un contrat vendu à l'avance (S-2) ne livre qu'à partir de sa date
  if (!mine.length) return;
  const ent = sellerOf(f), ds = depotById(f.depotId), O = f.snd || f.house || f.etat ? null : siteOwn(f);
  const late = c => FRESH_TO[c.good] && (siteById(c.siteTo) || {}).type === FRESH_TO[c.good] ? 1 : 0; // le lait et le poisson frais des villes partent avant ceux des ateliers
  for (const c of mine.sort((a, b) => late(a) - late(b) || a.id - b.id)) {
    const fb = siteById(c.siteTo);
    if (!fb || !ent && !f.res) continue; // la réserve n'a pas de caisse à elle : le Trésor vend (27 décembre 2026 : ses ventes ne partaient jamais)
    const db = depotById(fb.depotId), g = c.good;
    const total = activeContracts().filter(x => x.siteTo === fb.id && x.good === g && x.status !== 'done').reduce((t, x) => t + x.flowMonthly, 0);
    const need = buyerWeekNeed(fb, g) * (total > 0 ? c.flowMonthly / total : 1);
    const want = need > 1e-3 ? lotUp(g, need) : 0; // lots entiers : l'acheteur reçoit des unités entières, au moins une
    const cap = lotUp(g, c.flowMonthly / (fb.kind === 'build' ? 1 : WEEKS_PER_MONTH) * BOURSE.weeklyCapFactor); // lot V4-B6 : un lot de chantier (un seul voyage de matériaux) part en une ou deux semaines, pas étalé sur le mois : sinon le dernier reste d'un chantier (0,05 caisse) le bloque des semaines
    const held = g === 'cattle' && f.herdOrder && !f.herdOrder.arrived ? f.herdOrder.qty : 0;
    // le contrat passe avant les envois ordinaires du même dépôt (vers les entrepôts des commerçants) : seuls les autres contrats sont déjà promis
    const avail = f.res ? Math.max(0, Math.min((state.reserve.goods[g] || {}).qty || 0, freeSpace(ds) / GOODS[g].tons)) : f.snd ? Math.max(0, Math.min(state.snd.stock[g] || 0, sndOwnAt(ds, g))) : f.house || f.etat ? Math.max(0, Math.min(f.paid[g] || 0, (ds.stock[g] || 0) - promisedFrom(ds, g))) : Math.max(0, Math.min(O[g] || 0, (ds.stock[g] || 0) - sumQty(state.transports, o => o.contract && o.from === ds.id && o.good === g) - held));
    const q = lotDown(g, Math.min(want, cap, avail)); // le vendeur expédie des lots entiers ; la fraction reste chez lui
    if (GOODS[g].perishable && (c.late || 0) + 1 >= BOURSE.lifeWeeks && q >= cap * 0.1 && q < want * 0.5 && q < cap * 0.5) { c.flowMonthly = q * WEEKS_PER_MONTH; c.late = 0; c.status = 'valid'; } // il livre, mais trop peu : le contrat est ramené à ce qu'il sort vraiment, au lieu de tomber (24 décembre 2026 : une pêcherie à moitié pourvue perdait son acheteur, donc ses pêcheurs)
    else if (want > 0.05 && q < want * 0.5 && q < cap * 0.5) {
      c.late = (c.late || 0) + 1; c.status = c.late >= BOURSE.lifeWeeks ? 'failed' : c.late >= BOURSE.lateWeeks ? 'late' : 'valid';
      if (c.late === BOURSE.lifeWeeks && f.firm) brokenDeal(ent, entOf(fb), g, (Math.min(want, cap) - q) * c.unitPrice * BOURSE.lifeWeeks); // l'acheteur peut porter plainte (sim_groupes.js)
      // Rien à charger : le vendeur paie à l'acheteur 2 % de la valeur en retard par semaine, au-delà d'une semaine (12 décembre 2026)
      if (c.sellerPays && c.late > TRANSPORT_MARKET.franchiseWeeks) latePenalty(f.res ? 'res' : f.snd ? 'snd' : ent, entOf(fb), (Math.min(want, cap) - q) * c.unitPrice * TRANSPORT_MARKET.penaltyWeek, 'seller');
    }
    else if (q >= Math.min(want, cap) * 0.5 - 1e-9) { c.late = 0; c.status = 'valid'; }
    if (q < 1e-4) continue;
    if (f.res) { // la réserve sort son stock à part : il entre dans le dépôt du port, d'où il part
      const r = reserveGood(g), y = reserveYear(g), avg = reserveAvgCost(g);
      r.qty = Math.max(0, r.qty - q); r.value = Math.max(0, r.value - q * avg); if (r.qty < 1e-6) { r.qty = 0; r.value = 0; }
      if (r.offer) r.offer.q = Math.max(0, r.offer.q - q);
      y.released += q; y.releasedValue += q * c.unitPrice; gflow(g, 'reserveOut', q);
      ds.stock[g] = (ds.stock[g] || 0) + q;
    } else if (f.snd) state.snd.stock[g] = Math.max(0, (state.snd.stock[g] || 0) - q); else if (f.house || f.etat) { f.paidCost[g] = Math.max(0, (f.paidCost[g] || 0) * (1 - q / f.paid[g])); f.paid[g] -= q; } else { ent.unsold[g] = (ent.unsold[g] || 0) - q; O[g] = Math.max(0, (O[g] || 0) - q); if (f.wk) { f.wk.sales += q * c.unitPrice; if (g === siteGood(f)) { f.wk.soldQ = (f.wk.soldQ || 0) + q; f.wk.soldV = (f.wk.soldV || 0) + q * ((c.ask ?? c.unitPrice) - (c.sellerPays ? c.transportCost || 0 : 0)); } if (fb.kind === 'build') f.wk.salesBuild += q * c.unitPrice; } } // la marchandise appartient désormais à l'acheteur ; il la paie à l'arrivée ; ses ventes de la semaine, dont aux chantiers (catégories)
    if (ds.id === db.id) { bourseArrive({ contract: c.id, siteTo: fb.id, good: g, qty: q, to: db.id }); continue; }
    state.transports.push({ id: state.nextId++, good: g, qty: q, total: q, from: ds.id, to: db.id, project: null, facility: null, contract: c.id, siteTo: fb.id, blocked: null });
  }
}
// Après la boucle des sites : les établissements dont le contrat attend et qui n'ont pas produit cette semaine
function bourseShipRest() {
  for (const f of state.facilities) if (f.bDay !== state.day && !f.ruin) bourseShipSite(f);
  for (const z of centralSites()) if ((z.snd || z.res || z.house || z.etat) && z.bDay !== state.day) bourseShipSite(z); // la Société, la réserve et les maisons de commerce : leurs contrats de la bourse
}
// Une livraison de contrat est arrivée : l'acheteur paie le vendeur (prix du contrat), le transport à la Société de transport et la commission
// à la caisse du district qui tient la bourse ; la marchandise est à lui
function bourseArrive(t) {
  const hit = findContract(t.contract), q = t.qty;
  if (!hit) return;
  const { c, B } = hit, g = c.good;
  const fs = siteById(c.siteFrom), fb = siteById(t.siteTo || c.siteTo);
  const seller = fs && sellerOf(fs), buyer = fb && entOf(fb);
  if (!buyer) return;
  if (!fs || (!seller && !fs.res)) return; // vendeur disparu : la marchandise arrivée n'a plus de propriétaire, le rapprochement des stocks la reprend
  const amount = q * c.unitPrice, fee = t.fee != null ? t.fee : q * c.transportCost, porterFee = t.porterFee || 0; // le charroi se facture au voyage entier (transportGoods)
  const d = (state.districts || []).find(x => x.bourse === B);
  const inner = !!seller && seller === buyer, comm = inner ? 0 : amount * exchange().rate; // deux sites d'une même maison ne paient pas de commission
  addDomesticDemand(g, q);
  if (fs.res) { flow('reserveSales', amount); recordSale(g, q, amount, 'domestic'); } // la réserve : recette en capital du Trésor
  else { noteSold(seller, g, q); bookSite = fs; entSale(seller, amount, g, q, actorName(fb)); bookSite = null; recordSale(g, q, amount, 'domestic'); }
  if (fs.snd) { // la Société encaisse : ventes et coût des ventes comme sndSell
    const snd = state.snd, cogs = q * (snd.avg[g] || marketPrice(g));
    snd.soldWeek = snd.soldWeek || {}; snd.soldWeek[g] = (snd.soldWeek[g] || 0) + q;
    snd.week.cogs += cogs; snd.cum.cogs += cogs;
  }
  if (c.sellerPays) { // le vendeur paie le charroi et les porteurs ; l'acheteur paie le prix rendu et la commission
    bookSite = fb; entCost(buyer, c.kind || 'inputs', amount + comm, g, q, actorName(fs)); bookSite = null;
    const carriage = fee + porterFee;
    if (carriage > 0) { if (fs.res) flow('reserveSales', -carriage); else if (fs.snd) { state.snd.cash -= carriage; txn(state.snd, 'transport', -carriage, g, 0, NATIONAL_TRANSPORT.name); bookAdd(state.snd, 'transport', carriage); } else if (seller) { bookSite = fs; entCost(seller, 'transport', carriage, g, 0, NATIONAL_TRANSPORT.name); bookSite = null; } }
    if (fee > 0) carrierBill(t.carrier, fee);
    if (porterFee > 0) toHH('profits', porterFee, 'services');
  } else {
    bookSite = fb; entCost(buyer, c.kind || 'inputs', amount + fee + porterFee + comm, g, q, actorName(fs)); bookSite = null;
    if (fee > 0) carrierBill(t.carrier, fee);
    if (porterFee > 0) toHH('profits', porterFee, 'services');
  }
  if (inner && c.ask > c.unitPrice) fb.innerCost = (fb.innerCost || 0) + q * (c.ask - c.unitPrice);
  if (!inner) exchangeNote(d ? d.id : 0, amount, comm, c.scope === 'interdistrict'); B.commission += comm;
  const P = sitePaid(fb), C = sitePaidCost(fb);
  P[g] = (P[g] || 0) + q; C[g] = (C[g] || 0) + amount + comm + (c.sellerPays ? 0 : fee + porterFee);
  c.delivered += q; c.paid += amount;
  const w = weekOfBourse(B, g); w.tonsOut += q;
}
// ---------- La Bourse, une institution à part (23 décembre 2026) ----------
// Sa caisse reçoit les commissions et paie ses gens : une direction par marché (1 Q, 1 N), et une direction des échanges entre districts dès le deuxième marché.
// Ce qui manque à la paie, le Trésor le verse ; ce qu'elle a de trop lui revient le 1er janvier.
const bourseList = () => [...(state.districts || []).filter(d => d.bourse).map(d => ({ key: d.id, name: d.name, B: d.bourse, d })), ...(state.bourseHD ? [{ key: 0, name: 'Hors district', B: state.bourseHD, d: null }] : [])];
const exchange = () => state.exchange || (state.exchange = { cash: 0, rate: BOURSE.commission, since: state.day, m: null, staff: {}, now: { comm: 0, trade: 0, wages: 0, aid: 0, by: {} }, hist: [] });
const exchangeDesks = () => { const L = bourseList().map(x => String(x.key)); return L.length > 1 ? [...L, 'inter'] : L; };
const exchangeStaff = q => Object.values(exchange().staff).reduce((t, s) => t + (s[q] || 0), 0);
const exchangeWages = () => Object.keys(BOURSE.desk).reduce((t, q) => t + exchangeStaff(q) * WAGES[q], 0);
function exchangeNote(key, amount, comm, inter) {
  const X = exchange(), N = X.now; X.cash += comm; N.comm += comm; N.trade += amount;
  const b = N.by[key] = N.by[key] || { comm: 0, trade: 0 }; b.comm += comm; b.trade += amount;
  if (inter) { const i = N.by.inter = N.by.inter || { comm: 0, trade: 0 }; i.comm += comm; i.trade += amount; } // les échanges entre districts, comptés aussi à part
}
function exchangeWeek() {
  const X = exchange(), D = exchangeDesks(), free = { Q: Math.floor(freeActives('Q') + 1e-6), N: Math.floor(freeActives('N') + 1e-6) };
  for (const k of Object.keys(X.staff)) if (!D.includes(k)) delete X.staff[k];
  for (const k of D) { const s = X.staff[k] = X.staff[k] || { Q: 0, N: 0 }; for (const q in BOURSE.desk) while (s[q] < BOURSE.desk[q] && free[q] >= 1) { s[q]++; free[q]--; } }
  const pay = exchangeWages() / WEEKS_PER_MONTH, aid = Math.max(0, pay - X.cash);
  if (aid > 0) { X.cash += aid; state.pendingSubsidies += aid; X.now.aid += aid; }
  if (pay > 0) { X.cash -= pay; X.now.wages += pay; toHH('wages', pay); flow('districtServices', pay); }
  const d = gameDate(), m = d.getUTCFullYear() * 12 + d.getUTCMonth();
  if (X.m === null || X.m === undefined) X.m = m;
  if (m === X.m) return;
  X.hist = [{ day: state.day - 8, ...X.now }, ...X.hist].slice(0, 60); X.now = { comm: 0, trade: 0, wages: 0, aid: 0, by: {} }; X.m = m;
  const over = X.cash - exchangeWages() * BOURSE.keepMonths;
  if (d.getUTCMonth() === 0 && over >= 1) { X.cash -= over; X.given = (X.given || 0) + over; flow('dividends', over); addLog(`La Bourse verse au Trésor ${fmt(Math.round(over))}, au-delà de ${fmt(BOURSE.keepMonths)} mois de paie.`); }
}
const setExchangeRate = v => { exchange().rate = clamp(v, BOURSE.commissionMin, BOURSE.commissionMax); };
// ---------- Le spread de volume (lot V4E-2) ----------
// Chaque semaine, par bien : le volume demandé et le volume offert (flux mensuels), toutes bourses ensemble. La demande compte aussi celle des commerçants (ils achètent
// aux producteurs hors bourse : sans elle, le spread des vivres ne verrait jamais le manque) ; l'offre, celle des producteurs, avec ce que la réserve a vendu (en plus)
// ou acheté (en moins) la semaine passée. Le spread est lu sur les 4 dernières semaines : (demandé − offert) ÷ demandé.
const spreadThreshold = g => MERCHANTS.specialties.food.includes(g) ? SPREAD.foodThreshold : SPREAD.threshold;
function spreadWeek() {
  const S = state.spread = state.spread || {}, tot = {};
  for (const B of allBourses()) for (const g in B.week) { const w = B.week[g], t = tot[g] || (tot[g] = { d: 0, o: 0, x: 0 }); t.d += w.demandQ; t.x += w.expQ || 0; t.o += w.offerQ; if (w.netHi !== undefined) t.n = Math.max(t.n ?? -Infinity, w.netHi); }
  for (const g in S) if (!tot[g]) tot[g] = { d: 0, o: 0, x: 0 };
  // Ce qu'on a promis à un pays étranger n'est pas un besoin du pays : il ne compte que pour ce que le pays produit (28 décembre 2026 : la Société importait 7 700 kg de poisson salé pour servir un contrat de vente)
  for (const g in tot) { const t = tot[g]; if (t.x > 0) t.d -= Math.max(0, t.x - localOutput(g) * WEEKS_PER_MONTH); }
  for (const g in tot) {
    const e = S[g] || (S[g] = { hist: [], over: 0, spread: null });
    e.hist.unshift({ d: tot[g].d, o: Math.max(0, tot[g].o + (e.extra || 0)), n: tot[g].n ?? null });
    e.extra = 0;
    e.hist.length = Math.min(e.hist.length, SPREAD.histWeeks);
    const h = e.hist.slice(0, SPREAD.weeks), D = h.reduce((t, x) => t + x.d, 0), O = h.reduce((t, x) => t + x.o, 0);
    e.spread = D > 0.01 ? (D - O) / D : null;
    e.demandMonth = D / h.length; e.offerMonth = O / h.length;
    const ns = h.map(x => x.n).filter(x => x !== null && x !== undefined); e.netHi = ns.length ? Math.max(...ns) : null; // le meilleur prix net au port des demandes sans preneur, sur 4 semaines
    e.over = e.spread !== null && e.spread > spreadThreshold(g) ? (e.over || 0) + 1 : 0;
  }
}
// Un bien est produit dans le pays tant qu'un établissement qui le fait existe ou se bâtit (sinon : règle du flux régulier de la Société)
const spreadProduced = g => state.facilities.some(f => !f.ruin && siteGoods(f).includes(g)) || (state.projects || []).some(p => p.status === 'active' && FACILITIES[p.type] && [FACILITIES[p.type].output, ...(FACILITIES[p.type].also || [])].includes(g)); // des établissements de ce bien existent (ou leur chantier est ouvert) : pas une offre vue sur 4 semaines
// Ce que la réserve vend ou achète change le volume offert de la semaine suivante (flux mensuel : une quantité hebdomadaire × semaines par mois)
function spreadNote(g, qty) { const e = ((state.spread = state.spread || {})[g] = state.spread[g] || { hist: [], over: 0, spread: null }); e.extra = (e.extra || 0) + qty * WEEKS_PER_MONTH; }

// Contrats en cours ou clos d'un produit (page Bourse)
function bourseContractsOf(B, g) { return [...B.contracts, ...B.closed].filter(c => c.good === g); }

// ---------- Sauvegarde : migration (une seule fois, version 52) ----------
// Chaque district existant reçoit sa bourse ; l'invendu de chaque entreprise est réparti entre ses établissements au prorata de ce qui est
// physiquement dans leurs dépôts (ce qui ne se retrouve nulle part reste à l'établissement qui a le plus de stock, sinon au premier : l'invendu
// de l'entreprise ne change pas).
function migrateBourseV4A1a() {
  for (const d of state.districts || []) d.bourse = d.bourse || newBourse();
  let n = 0, lost = 0;
  const by = new Map();
  for (const f of state.facilities) { const e = entOf(f); if (e) { const l = by.get(e); if (l) l.push(f); else by.set(e, [f]); } }
  for (const [e, sites] of by) {
    const goods = new Set();
    for (const f of sites) for (const g of siteGoods(f)) goods.add(g);
    for (const g of goods) {
      const U = Math.max(0, (e.unsold || {})[g] || 0), mine = sites.filter(f => siteGoods(f).includes(g));
      for (const f of mine) siteOwn(f)[g] = 0;
      if (U <= 1e-9) continue;
      const phys = mine.map(f => Math.max(0, depotById(f.depotId).stock[g] || 0));
      const P = phys.reduce((t, x) => t + x, 0);
      if (P > 1e-9) mine.forEach((f, i) => { siteOwn(f)[g] = U * phys[i] / P; });
      else { siteOwn(mine[0])[g] = U; lost += U; }
      n++;
    }
  }
  if (n) addLog(`Bourse de district : le stock invendu (${fmt(n)} couple${n > 1 ? 's' : ''} entreprise-bien) est réparti entre les établissements, au prorata de leurs dépôts` + (lost > 0.5 ? ` (${fmt(Math.round(lost))} unités introuvables en dépôt sont rattachées au premier établissement).` : '.'));
  else addLog('Bourse de district : ouverte ; chaque établissement possède désormais son propre stock invendu.');
}

// Ce que la bourse a déjà transféré à un acheteur sans que la marchandise ait fini d'arriver, ou qu'il a payée et gardée : à lui, pas à la Société
// (le rapprochement des stocks, settleStateUse, en tient compte)
const boursePaidStock = g => centralPaidStock(g) + state.facilities.reduce((t, f) => t + Math.max(0, (f.paid && f.paid[g]) || 0), 0)
  + sumQty(state.transports, o => o.contract && o.good === g) + sumQty(state.inTransit, t => t.contract && t.good === g);
