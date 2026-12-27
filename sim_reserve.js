'use strict';
// Rasi – réserve stratégique nationale (lot R8, partie 4 ; conception : docs/RESERVE_STRATEGIQUE.md).
// Un stock de l'État que l'on ne touche pas en temps normal, pour passer une rupture ou une famine (pas les prix).
// Sans l'agence (bâtie au Commerce), pas de réserve ; un bien sans son entrepôt dédié n'a pas de réserve. Le stock est à part :
// jamais vendu aux commerçants, jamais exporté, jamais compté comme stock libre du pays. Lot V4E-2 : elle suit le spread de volume de la bourse de chaque
// bien (sim_bourse.js, spreadWeek ; seuil 20 %, 10 % pour les vivres). Au-dessus de +seuil, elle vend, au prix de la bourse, juste de quoi ramener le spread au seuil ;
// en dessous de −seuil, elle achète aux producteurs le surplus sans preneur, au coût moyen du producteur, juste de quoi le ramener au seuil, jusqu'à la cible du joueur.
// Lot V4-B5 : la réserve passe par la bourse (acteur 6) : ses ventes sont des offres à la bourse (au prix de la bourse), ses achats une demande (au coût moyen des producteurs) ; aucun transfert direct.
// Jamais d'achat au stock de la Société nationale ni à l'importation. Rupture et famine la débloquent comme avant, au coût d'achat moyen. Un achat est une
// dépense en capital, une vente une recette en capital.

const reserveState = () => state.reserve || (state.reserve = { agency: false, stores: [], goods: {} });
const reserveStoreOf = g => reserveState().stores.find(s => s.good === g);
function reserveGood(g) {
  const R = reserveState();
  if (!R.goods[g]) R.goods[g] = { target: 0, qty: 0, value: 0, auto: true, notFound: 0, relUntil: 0, relWhy: '', lastRel: 0, status: '' };
  return R.goods[g];
}
// Les chiffres de l'année civile pour un bien (achats, déblocages, pertes de stockage)
function reserveYear(g) {
  const r = reserveGood(g), y = gameDate().getUTCFullYear();
  if (!r.year || r.year.y !== y) { r.prev = r.year || null; r.year = { y, bought: 0, boughtValue: 0, released: 0, releasedValue: 0, lost: 0, lostValue: 0 }; }
  return r.year;
}
const reserveCapacityQ = g => WAREHOUSE.capacityT / GOODS[g].tons;
const reserveRoomQ = g => reserveStoreOf(g) ? Math.max(0, reserveCapacityQ(g) - reserveGood(g).qty) : 0;
const reserveAvgCost = g => { const r = reserveGood(g); return r.qty > 1e-9 ? r.value / r.qty : marketPrice(g); };
// Valeur d'achat de la réserve (Finances › Synthèse)
const reserveValue = () => Object.values(reserveState().goods).reduce((t, r) => t + Math.max(0, r.value), 0);
// Consommation du pays par semaine (unités du bien) : ménages, logement, État, privé, ateliers, essais, moyenne des dernières semaines
function reserveWeeklyUse(g) {
  const h = state.goodsHist || [];
  if (!h.length) return 0;
  return h.reduce((t, w) => { const x = w[g] || {}; return t + (x.households || 0) + (x.housing || 0) + (x.state || 0) + (x.private || 0) + (x.inputs || 0) + (x.research || 0); }, 0) / h.length;
}
// Stock libre du pays, hors réserve : les entrepôts (producteurs et Société nationale), ce qui est en route à terre, les commerçants
const reserveFree = g => physicalStock(g) + (state.merchants || []).reduce((t, x) => t + Math.max(0, (x.stock || {})[g] || 0), 0);
const reserveArriving = (g, days = RESERVE.shortWeeks * 7) => state.ships.some(s => s.good === g && s.status !== 'done' && s.qty > 0 && s.arriveDay <= state.day + days);

// Met en vente à la bourse qty du bien, pour la semaine : une offre au prix de la bourse (ou au prix donné) ; les contrats qui s'en suivent sortent le stock de la réserve
// (resShip, sim_bourse.js) et le Trésor encaisse à l'arrivée (recette en capital). Rend la quantité offerte.
function reserveOffer(g, qty, why, price = null) {
  const r = reserveGood(g), q = Math.min(qty, r.qty);
  if (!(q > 1e-6)) return 0;
  r.offer = { q, price: price > 0 ? price : (bourseAvgPrice(g) || marketPrice(g)), why, until: state.day + 7 };
  return q;
}

// Chaque semaine, avant les commerçants : pertes de stockage, puis déblocage (rupture, famine) du bien
function reserveReleaseWeek() {
  stateSweep(); // les ventes des commandes de l'État reviennent au Trésor
  const R = reserveState();
  if (!R.agency) return;
  for (const g in R.goods) {
    const r = R.goods[g], y = reserveYear(g);
    if (r.qty <= 0) { r.lastRel = 0; continue; }
    // Pertes de stockage (vivres : 1 % par mois, pas de rotation) : un stock qui se gâte, compté à sa valeur d'achat
    const loss = (RESERVE.storageLossMonth[g] || 0) / WEEKS_PER_MONTH;
    if (loss > 0) { const lq = r.qty * loss, lv = r.value * loss; r.qty -= lq; r.value -= lv; y.lost += lq; y.lostValue += lv; }
    const u = reserveWeeklyUse(g), free = reserveFree(g), cov = state.hh ? state.hh.coverage : 1;
    const rupture = u > 0 && free < RESERVE.shortWeeks * u && !reserveArriving(g);
    const famine = g === 'food' && cov < HEALTH.famineBelow;
    if (!r.auto) { r.lastRel = 0; continue; }
    if (rupture || famine) {
      if (state.day > r.relUntil) {
        r.relWhy = famine ? 'famine' : 'rupture';
        addLog(`Réserve stratégique : déblocage ${famine ? 'pour famine' : 'pour rupture'} des ${GOODS[g].name.toLowerCase()} (${famine ? `couverture alimentaire à ${fmt(cov * 100)} %` : `stock libre du pays sous ${fmt(RESERVE.shortWeeks)} semaines de consommation`}).`);
      }
      r.relUntil = state.day + RESERVE.stopWeeks * 7;
      r.relWhy = famine ? 'famine' : 'rupture';
    }
    if (state.day <= r.relUntil) {
      let need = famine ? u * (1 - cov) / Math.max(cov, 0.3) : rupture ? RESERVE.shortWeeks * u - free : 0; // de quoi revenir à 100 % de couverture, ou à 2 semaines
      if (!(need > 0)) need = r.lastRel || 0;                                                               // les 2 semaines de queue : le même rythme
      r.lastRel = reserveOffer(g, Math.min(need, r.qty), r.relWhy);
    } else {
      r.lastRel = 0;
      // Lot V4E-2 : le spread au-dessus du seuil : elle vend à la bourse, au prix de la bourse, juste de quoi le ramener au seuil
      const e = (state.spread || {})[g], thr = spreadThreshold(g);
      if (e && e.spread !== null && e.spread > thr) {
        const q = reserveOffer(g, Math.min(r.qty, (e.spread - thr) * e.demandMonth / WEEKS_PER_MONTH), 'spread', bourseAvgPrice(g) || marketPrice(g));
        if (q > 0) { spreadNote(g, q); r.spreadSold = (r.spreadSold || 0) + q; r.lastSpreadSale = state.day; }
      }
    }
  }
}
// Déblocage à la main (bouton et quantité) : un bien, une quantité
function reserveManualRelease(g, qty) {
  const r = reserveGood(g);
  if (!(qty > 0)) return 'Quantité invalide.';
  if (r.qty <= 0) return 'La réserve n’a rien en stock de ce bien.';
  const got = reserveOffer(g, qty, 'manuel');
  if (!(got > 0)) return 'Rien à mettre en vente.';
  addLog(`Réserve stratégique : ${qtyLabel(g, got)} de ${GOODS[g].name.toLowerCase()} mis en vente à la bourse, au prix de la bourse, cette semaine.`);
  return null;
}

// Chaque semaine, après les ménages : sous −seuil de spread (le surplus sans preneur), la réserve l'achète aux producteurs, juste de quoi ramener le spread au seuil,
// jusqu'à la cible du joueur (lot V4E-2)
function reserveBuyWeek() {
  const R = reserveState();
  if (!R.agency) return;
  reserveCollect();
  for (const g in R.goods) {
    const r = R.goods[g], y = reserveYear(g);
    r.bid = null;
    if (!(r.target > 0)) { r.status = r.qty > 0 ? 'cible à 0 : n’achète plus' : ''; r.notFound = 0; continue; }
    if (!reserveStoreOf(g)) { r.status = 'sans entrepôt de réserve'; r.notFound = 0; continue; }
    const u = reserveWeeklyUse(g), targetQ = Math.min(r.target * u, reserveCapacityQ(g)), gap = targetQ - r.qty;
    if (!(u > 0)) { r.status = 'le pays n’en consomme pas'; continue; }
    if (gap <= 1e-6) { r.status = 'pleine'; r.notFound = 0; continue; }
    if (state.day <= r.relUntil) { r.status = `débloquée (${r.relWhy})`; continue; }
    // La réserve ne crée pas la pénurie qu'elle combat : pas d'achat quand le bien manque déjà
    if (reserveFree(g) < RESERVE.shortWeeks * u) { r.notFound++; r.status = `attend : le bien manque déjà dans le pays (${fmt(r.notFound)} sem.)`; continue; }
    const e = (state.spread || {})[g], thr = spreadThreshold(g);
    if (!e || e.spread === null) { r.status = 'attend : la bourse n’en échange pas'; continue; }
    if (e.spread > -thr) { r.status = 'attend un surplus'; continue; }
    const want = Math.min((-e.spread - thr) * e.demandMonth / WEEKS_PER_MONTH, gap, reserveRoomQ(g));
    const capLeft = annualCapLeft('reserve'), money = Math.min(capLeft, spendableCapital());
    if (capLeft <= 0) { r.status = ministryPaused('commerce') ? 'Commerce en pause pour un mois' : `budget de l’année dépensé (reprise au 1er janvier ${y.y + 1})`; continue; }
    if (money <= 1e-6) { r.status = 'trésorerie insuffisante (dépense en capital)'; continue; }
    // Lot V4-B5 : un ordre d'achat à la bourse (reserveSpecs), au prix de la bourse ; ce qui arrive est repris à la collecte de la semaine suivante
    const price = reserveBidPrice(g), q = Math.min(want, money / Math.max(1e-9, price));
    if (q > 1e-6) { r.bid = { q, price }; r.status = 'achète à la bourse'; }
    else r.status = 'trésorerie insuffisante (dépense en capital)';
  }
}
// Le prix payé par la réserve : celui de la bourse, rendu (24 décembre 2026 : elle offrait le coût moyen des producteurs, sous tous les prix demandés, et n'achetait jamais),
// et jamais moins que ce coût ; sans contrat à la bourse, le prix du marché
function reserveBidPrice(g) {
  const costs = sellersOf(g).map(sellerUnitCost).filter(x => x > 0);
  return Math.max(costs.length ? costs.reduce((t, x) => t + x, 0) / costs.length : 0, (bourseAvgPrice(g) || marketPrice(g)) * RESERVE.bidOver);
}
// Ce que la réserve a acheté à la bourse est arrivé dans le dépôt de son entrepôt : elle le reprend dans son stock à part (au prix payé)
function reserveCollect() {
  for (const z of centralSites()) {
    if (z.kind !== 'reserve') continue;
    const d = depotById(z.depotId);
    for (const g in z.paid) {
      const have = Math.max(0, z.paid[g] || 0), take = Math.min(have, d ? Math.max(0, d.stock[g] || 0) : 0);
      if (take < 1e-6) continue;
      const cost = (z.paidCost[g] || 0) * take / have, r = reserveGood(g), y = reserveYear(g);
      d.stock[g] -= take; z.paid[g] = have - take; z.paidCost[g] = Math.max(0, (z.paidCost[g] || 0) - cost);
      r.qty += take; r.value += cost; r.notFound = 0; y.bought += take; y.boughtValue += cost;
      gflow(g, 'reserveIn', take); spreadNote(g, -take);
    }
  }
}
// Les demandes de la réserve (sim_centrales.js, centralsPrepare) : un site par entrepôt de réserve
function reserveSpecs() {
  for (const z of centralSites()) if (z.kind === 'reserve') { z.specs = []; z.bids = {}; }
  const R = state.reserve;
  if (!R || !R.agency) return;
  for (const st of R.stores) {
    const r = R.goods[st.good], d = depotById(st.depotId);
    if (!r || !d || !r.bid || !(r.bid.q > 1e-6)) continue;
    const z = centralSite(-50000000 - d.id, 'reserve', 'reserve', 'Réserve stratégique', d);
    z.specs.push({ g: st.good, flowMonthly: r.bid.q * WEEKS_PER_MONTH, T: r.bid.q, kind: 'inputs' });
    z.bids[st.good] = r.bid.price;
  }
}
// L'État importe pour la réserve (bouton de la page, commande spéciale, dossier) : le Trésor paie, dans la limite de la place et du budget de la réserve. Rend une erreur, ou rien
const reserveOrderMax = g => Math.max(0, Math.floor(reserveRoomQ(g) - sumQty(state.ships, s => s.good === g && s.forReserve && s.status !== 'done')));
function reserveOrder(g, qty) {
  qty = Math.floor(qty); if (!(qty > 0)) return 'Quantité invalide.'; if (!reserveState().agency) return 'Il faut d’abord l’agence de la réserve stratégique.'; if (!reserveStoreOf(g)) return `La réserve n’a pas d’entrepôt pour ce bien (${GOODS[g].name.toLowerCase()}).`;
  if (GOODS[g].localOnly || !bestRoute(g)) return 'Aucun pays ne nous en vend.'; const room = reserveOrderMax(g); if (qty > room) return `Il reste de la place pour ${cargo(g, room)}.`;
  const cost = importQuote(g, qty).cost, left = annualCapLeft('reserve'); if (cost > left) return `Il faut ${fmt(Math.round(cost))}, et il reste ${fmt(Math.round(Math.max(0, left)))} au budget de la réserve.`;
  const err = placeImport(g, qty, false, 'state', null, null, null, { forReserve: true }); if (err) return err; noteAnnualCapSpend('reserve', cost); reserveGood(g).notFound = 0; return null;
}
// Cargaison importée pour la réserve (dossier accepté) : elle entre dans son entrepôt, à son prix d'achat
function reserveReceive(s, n) {
  const r = reserveGood(s.good), y = reserveYear(s.good), v = n * (s.unitCost || marketPrice(s.good));
  r.qty += n; r.value += v; r.notFound = 0; y.bought += n; y.boughtValue += v;
  gflow(s.good, 'reserveIn', n);
}
