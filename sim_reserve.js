'use strict';
// Rasi – réserve stratégique nationale (lot R8, partie 4 ; conception : docs/RESERVE_STRATEGIQUE.md).
// Un stock de l'État que l'on ne touche pas en temps normal, pour passer une rupture ou une famine (pas les prix).
// Sans l'agence (bâtie au Commerce), pas de réserve ; un bien sans son entrepôt dédié n'a pas de réserve. Le stock est à part :
// jamais vendu aux commerçants, jamais exporté, jamais compté comme stock libre du pays. Il se remplit en achetant au marché
// (commerçants) comme une ligne de demande de plus, jamais au stock de la Société nationale ni à l'importation ; il se débloque
// en vendant à la Société nationale au coût d'achat moyen. Un achat est une dépense en capital, une vente une recette en capital.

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
const reserveCoverage = g => { const u = reserveWeeklyUse(g); return u > 0 ? reserveGood(g).qty / u : 0; };

// Achète chez les commerçants, les moins chers d'abord : un vendeur comme un autre, qui voit sa vente et la demande du marché
function reserveMerchantBuy(g, qty, money) {
  let left = qty, paid = 0, got = 0;
  const ms = Object.values(state.markets || {});
  for (const m of ms) {
    let soldM = 0, paidM = 0;
    for (const x of merchantsAt(m).filter(y => (y.stock[g] || 0) > 1e-9 && y.price[g]).sort((a, b) => a.price[g] - b.price[g])) {
      if (left <= 1e-9) break;
      const k = Math.min(left, x.stock[g], Math.max(0, money - paid) / x.price[g]);
      if (k <= 1e-9) continue;
      x.stock[g] -= k; x.cash += k * x.price[g]; x.sold[g] = (x.sold[g] || 0) + k; x.salesWeek += k * x.price[g];
      paid += k * x.price[g]; paidM += k * x.price[g]; soldM += k; left -= k; got += k;
    }
    recordMarketTrade(m, g, soldM, soldM, paidM);
  }
  // Ce qui n'a pas trouvé de vendeur reste une demande non servie du premier marché (signal d'entrée des commerçants)
  const m0 = ms[0];
  if (m0 && left > 1e-8 && unservedCounts(m0, g)) {
    const value = left * marketRetail(g);
    m0.unservedWeek = (m0.unservedWeek || 0) + value;
    m0.unservedGoods = m0.unservedGoods || {}; m0.unservedGoods[g] = (m0.unservedGoods[g] || 0) + value;
    const eligible = merchantsAt(m0).filter(x => canSellAtZone(x, g));
    for (const x of eligible) x.unserved[g] = (x.unserved[g] || 0) + left / eligible.length;
  }
  return { got, paid };
}

// Débloque qty du bien : vendu à la Société nationale au coût d'achat moyen, elle le distribue comme d'habitude
function reserveSell(g, qty, why) {
  const r = reserveGood(g), y = reserveYear(g), unit = reserveAvgCost(g), port = portDepot();
  let q = Math.min(qty, r.qty);
  q = Math.min(q, Math.max(0, state.snd.cash) / Math.max(1e-9, unit));                         // la Société paie : sa caisse limite
  q = Math.min(q, Math.max(0, capacityOf(port) - stockTons(port)) / GOODS[g].tons);          // et le quai doit pouvoir le recevoir
  if (!(q > 1e-6)) return 0;
  const value = q * unit;
  r.qty -= q; r.value = Math.max(0, r.value - value);
  if (r.qty < 1e-6) { r.qty = 0; r.value = 0; }
  state.snd.cash -= value; state.snd.week.purchases += value; state.snd.cum.purchases += value;
  sndDetail('Achats à la réserve stratégique', -value);
  port.stock[g] = (port.stock[g] || 0) + q;
  sndReceive(g, q, unit);
  flow('reserveSales', value);                                                               // recette en capital du Trésor
  y.released += q; y.releasedValue += value;
  gflow(g, 'reserveOut', q);
  return q;
}

// Chaque semaine, avant les commerçants : pertes de stockage, puis déblocage (rupture, famine) du bien
function reserveReleaseWeek() {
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
      r.lastRel = reserveSell(g, Math.min(need, r.qty), r.relWhy);
    } else r.lastRel = 0;
  }
}
// Déblocage à la main (bouton et quantité) : un bien, une quantité
function reserveManualRelease(g, qty) {
  const r = reserveGood(g);
  if (!(qty > 0)) return 'Quantité invalide.';
  if (r.qty <= 0) return 'La réserve n’a rien en stock de ce bien.';
  const got = reserveSell(g, qty, 'manuel');
  if (!(got > 0)) return `La ${DISTRIBUTION.name} ne peut pas payer ou recevoir cette quantité (caisse ou quai).`;
  addLog(`Réserve stratégique : déblocage à la main de ${qtyLabel(g, got)} de ${GOODS[g].name.toLowerCase()}, vendus à la ${DISTRIBUTION.name} au coût d’achat moyen.`);
  return null;
}

// Chaque semaine, après les ménages : la réserve achète au plus un huitième de l'écart, au marché, comme une demande de plus
function reserveBuyWeek() {
  const R = reserveState();
  if (!R.agency) return;
  for (const g in R.goods) {
    const r = R.goods[g], y = reserveYear(g);
    if (!(r.target > 0)) { r.status = r.qty > 0 ? 'cible à 0 : n’achète plus' : ''; r.notFound = 0; continue; }
    if (!reserveStoreOf(g)) { r.status = 'sans entrepôt de réserve'; r.notFound = 0; continue; }
    const u = reserveWeeklyUse(g), targetQ = Math.min(r.target * u, reserveCapacityQ(g)), gap = targetQ - r.qty;
    if (!(u > 0)) { r.status = 'aucune consommation relevée : rien à viser'; continue; }
    if (gap <= 1e-6) { r.status = 'pleine'; r.notFound = 0; continue; }
    if (state.day <= r.relUntil) { r.status = `débloquée (${r.relWhy})`; continue; }
    const want = Math.min(gap * RESERVE.buyShare, reserveRoomQ(g));
    // La réserve ne crée pas la pénurie qu'elle combat : pas d'achat quand le bien manque déjà
    if (reserveFree(g) < RESERVE.shortWeeks * u) { r.notFound++; r.status = `attend : le bien manque déjà dans le pays (${fmt(r.notFound)} sem.)`; continue; }
    const capLeft = annualCapLeft('reserve'), money = Math.min(capLeft, spendableCapital());
    if (capLeft <= 0) { r.status = `plafond annuel atteint (reprise au 1er janvier ${y.y + 1})`; continue; }
    if (money <= 1e-6) { r.status = 'trésorerie insuffisante (dépense en capital)'; continue; }
    const b = reserveMerchantBuy(g, want, money);
    if (b.got > 1e-9) {
      r.qty += b.got; r.value += b.paid; r.notFound = 0;
      y.bought += b.got; y.boughtValue += b.paid;
      noteAnnualCapSpend('reserve', b.paid);
      flow('stateBuys', b.paid);                      // dépense en capital : payée par le Trésor au paiement de la semaine
      gflow(g, 'reserveIn', b.got);
      r.status = 'se remplit';
    } else { r.notFound++; r.status = `rien à acheter depuis ${fmt(r.notFound)} semaine${r.notFound > 1 ? 's' : ''}`; }
  }
}
// Cargaison importée pour la réserve (dossier accepté) : elle entre dans son entrepôt, à son prix d'achat
function reserveReceive(s, n) {
  const r = reserveGood(s.good), y = reserveYear(s.good), v = n * (s.unitCost || marketPrice(s.good));
  r.qty += n; r.value += v; r.notFound = 0; y.bought += n; y.boughtValue += v;
  gflow(s.good, 'reserveIn', n);
}
