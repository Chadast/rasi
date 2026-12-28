'use strict';
// Rasi – le niveau de vie (25 décembre 2026) : le panier à étages, le niveau de 0 à 10, les sortes de familles, ce que chacune achète.
// Conception de l'auteur : « demande des ménages par étages » (13 et 14 décembre) et rapport d'intégration de la V4, partie A1 (branche conception-refonte, docs/livrables).
// Valeurs : BASKET, LIVING, WORK (data_population.js). Les achats eux-mêmes restent dans households() (sim_households.js).

const livingState = () => state.living = state.living || { fam: {}, want: {}, got: {}, day: state.day };
const LIVE_AT = [1, 2, 4, 6, 8]; // le vital, puis les tranches I à IV
// Une table { 1, 2, 4, 6, 8 } lue à n'importe quel niveau ; au-delà de 8, la pente continue jusqu'à 10. Sous 1, le vital (la faim se règle à l'achat)
function atLevel(T, L) {
  if (L <= 1) return T[0]; if (L >= 8) return Math.max(0, T[4] + (T[4] - T[3]) * (Math.min(10, L) - 8) / 2);
  let i = 1; while (LIVE_AT[i] < L) i++; const a = LIVE_AT[i - 1], b = LIVE_AT[i]; return T[i - 1] + (T[i] - T[i - 1]) * (L - a) / (b - a);
}
// Les biens qui durent entrent dans le panier : ce qu'une famille remplace chaque année, et les planches et le bois de ce qu'elle fait elle-même
const homeOwn = (k, L) => { const H = HOME_GOODS[k]; return atLevel(H.own, L) / (1 + Math.exp(-H.slope * (L - H.mid))); }; // ce qu'a une famille, en moyenne
for (const k in HOME_GOODS) { const H = HOME_GOODS[k]; BASKET[k] = { name: H.name, unit: GOODS[k].unit, fam: 'home', good: k, per: 1, price: H.price, dur: true, q: LIVE_AT.map((L, i) => homeOwn(k, L) * (1 - H.raw[i]) / H.life / LIVING.familyUC) }; }
{ const H = HOME_GOODS.furniture, kg = LIVE_AT.map((L, i) => homeOwn('furniture', L) * H.raw[i] / H.life / LIVING.familyUC * 30); BASKET.planks = { name: 'Planches pour la maison', unit: 'kg', fam: 'home', good: 'sawnWood', per: 0.001, price: 0.034, q: kg }; } // un meuble fait à la maison : 30 kg de planches, le reste en bois ramassé
// La part des habitants qui vivent près de la mer : à quatre cases au plus. Ailleurs, moins de poisson frais, plus de viande et de poisson salé
let coastMemo = { map: null, near: null };
function coastShare() {
  if (coastMemo.map !== state.cells) { const sea = state.cells.filter(isCoast); coastMemo = { map: state.cells, near: state.cells.map(c => sea.some(s => Math.max(Math.abs(s.x - c.x), Math.abs(s.y - c.y)) <= LIVING.coastCells)) }; }
  let a = 0, p = 0; state.cells.forEach((c, i) => { if (c.pop > 0) { p += c.pop; if (coastMemo.near[i]) a += c.pop; } }); return p > 0 ? a / p : 1;
}
// Le prix de détail d'une unité du panier (kg, litre, tenue…) : celui du marché, sinon le prix de référence du bien qui n'existe pas encore
const basketPrice = k => { const B = BASKET[k]; return B.good ? marketRetail(B.good) * B.per : B.price * (1 + TRADERS.margin); };
// Les prix du jour, une fois par semaine de calcul ; les protéines se remplacent un peu entre elles selon leur prix
function livingPrices() {
  const P = {}, cs = coastShare(), sub = {}; for (const k in BASKET) P[k] = basketPrice(k);
  const prot = Object.keys(BASKET).filter(k => BASKET[k].fam === 'protein' && BASKET[k].good), rel = k => P[k] / BASKET[k].price, mean = prot.reduce((t, k) => t + rel(k), 0) / prot.length;
  for (const k of prot) sub[k] = clamp(2 - rel(k) / mean, k === 'fish' ? 1 - (1 - LIVING.fishFloor) : 0.5, 1.5);
  const H = HOUSING, cost = (R, f) => Object.entries(R).reduce((t, [g, q]) => t + q * f(g), 0), hm = R => clamp(cost(R, sndPrice) / Math.max(1e-9, cost(R, g => GOODS[g].importPrice)), 0.5, 2);
  return { P, cs, sub, home: [hm(H.perPlace), hm(brickHome())] };
}
// Quantité d'un bien par unité de consommation et par an, à un niveau, dans le pays tel qu'il est peuplé
const basketQty = (k, L, W) => { const B = BASKET[k], q = atLevel(B.q, L); return (B.inland ? q * W.cs + (q * (B.inland.x ?? 1) + (B.inland.add || 0)) * (1 - W.cs) : q) * (W.sub[k] || 1); };
// Le logement, l'équipement et les services d'une famille, par mois
const familyLines = (L, W) => ({ home: atLevel(LIVING.home, L) * (L < 4 ? W.home[0] : W.home[1]), services: atLevel(LIVING.services, L) });
// Ce que coûte un niveau, par unité de consommation et par mois
function levelCosts(W) {
  const c = LIVE_AT.map(L => { let s = 0; for (const k in BASKET) s += basketQty(k, L, W) * W.P[k] / 12; const F = familyLines(L, W); return s + (F.home + F.services) / LIVING.familyUC; });
  for (let i = 1; i < c.length; i++) c[i] = Math.max(c[i], c[i - 1] * 1.02); return [...c, c[4] * c[4] / c[3]];
}
// La part des meubles et des appareils que les familles font elles-mêmes, au niveau moyen du pays
const homeRawShare = k => { const R = livingRows(), n = R.reduce((t, r) => t + r.n, 0); return atLevel(HOME_GOODS[k].raw, n > 0 ? R.reduce((t, r) => t + r.L * r.n, 0) / n : 2); };
const LEVEL_PTS = [...LIVE_AT, 10];
function levelFor(y, C) { // le niveau le plus haut que paie y, par unité de consommation et par mois
  if (!(y > 0)) return 0; if (y < C[0]) return y / C[0]; if (y >= C[5]) return 10;
  let i = 1; while (C[i] < y) i++; const a = LEVEL_PTS[i - 1], b = LEVEL_PTS[i]; return a + (b - a) * Math.log(y / C[i - 1]) / Math.log(C[i] / C[i - 1]);
}
const levelBand = L => LIVING.bands.find(b => L < b.to) || LIVING.bands[LIVING.bands.length - 1];

// ---------- Les sortes de familles ----------
// Deux travailleurs pour quatre personnes. Un Q, un T ou un D vit avec un N ; les autres N se marient entre eux, au hasard de leur situation :
// un salaire, un champ, ou rien. Le contractuel vit seul. Les propriétaires sont les familles des patrons et des commerçants.
function familyTypes(k, x) {
  const A = state.groups[k].actives, out = [], sal = x.salaried || {}, add = (t, n, w, f, own = 0) => { if (n > 0.01) out.push({ t, n, uc: LIVING.familyUC, w, f, own }); };
  if (x.pop <= 0) return out;
  if (k === 'contract') { const act = Math.max(1, x.actives), w = {}; for (const q of QS) w[q] = (sal[q] || 0) / act; return [{ t: 'S', n: x.actives, uc: 1 + Math.max(0, x.pop - x.actives) * LIVING.uc / act, w, f: 0, own: 0 }]; }
  const F = x.pop / LIVING.familySize, high = ['Q', 'T', 'D'].map(q => [q, Math.min(F / 3, A[q] || 0)]), nHigh = high.reduce((t, h) => t + h[1], 0), own = k === 'founders' && x.profits > 0 ? Math.min((F - nHigh) * LIVING.ownersMax, (state.firms || []).filter(f => !f.closed).length + (state.merchants || []).length) : 0;
  const N = Math.max(1e-9, A.N || 0), land = x.actives - x.salariedN > 1e-6 ? Math.min(1, x.indep / (x.actives - x.salariedN)) : 0, eN = Math.min(1, Math.max(0, (sal.N || 0) - ((x.under || {}).Q || 0)) / N), iN = (1 - eN) * land, rest = Math.max(0, F - nHigh - own), slots = nHigh + 2 * (own + rest), full = slots > 0 ? N / slots : 0, m = Math.max(1, full), r = Math.min(1, full), pe = r * eN, pf = r * iN, p0 = Math.max(0, 1 - pe - pf);
  for (const [q, n] of high) { const e = (A[q] || 0) > 0 ? Math.min(1, Math.max(0, (sal[q] || 0) - ((x.under || {})[ABOVE[q]] || 0)) / A[q]) : 0; const z = Math.max(1, (A[q] || 0) / Math.max(1e-9, n)); const u = (A[q] || 0) > 0 ? Math.min(1 - e, ((x.under || {})[q] || 0) / A[q]) : 0, w = { [q]: e * z }; if (u > 0) w[BELOW[q]] = u * z; w.N = (w.N || 0) + pe * m; add(q, n, w, pf * m + (1 - e - u) * land * z); }
  add('P', own, { N: 2 * pe * m }, 2 * pf * m, 1);
  add('WW', rest * pe * pe, { N: 2 * m }, 0); add('WF', rest * 2 * pe * pf, { N: m }, m); add('FF', rest * pf * pf, {}, 2 * m);
  add('one', rest * 2 * (pe + pf) * p0, { N: m * pe / Math.max(1e-9, pe + pf) }, m * pf / Math.max(1e-9, pe + pf)); add('none', rest * p0 * p0, {}, 0);
  return out;
}

// ---------- Le toit (27 décembre 2026, décision de l'auteur) : en ville, une famille sans logement ou dans une maison en bois ne monte pas plus haut que son toit ----------
// La part des habitants qui vivent dans un bourg, et là, en briques, en bois ou sans rien
function roofShares() {
  let all = 0, urban = 0, brick = 0, wood = 0; for (const c of state.cells) { if (!(c.pop > 0)) continue; all += c.pop; if (!urbanCell(c)) continue; const p = Math.min(c.pop, placesAt(c)), b = Math.min(p, (state.placesDurable || {})[idx(c.x, c.y)] || 0); urban += c.pop; brick += b; wood += p - b; }
  return all > 0 ? { urban: urban / all, brick: brick / all, wood: wood / all, none: Math.max(0, urban - brick - wood) / all } : { urban: 0, brick: 0, wood: 0, none: 0 };
}
// Ceux qui vivent d'un salaire habitent en ville avant ceux qui vivent de leurs champs ; les mieux payés se logent d'abord. Pour chaque sorte de famille : la part en briques, en bois et sans toit
function roofDeal(R, L, left) {
  let town = R.urban; for (const f of L.slice().sort((a, b) => a.field - b.field)) { f.town = Math.min(1, town / Math.max(1e-9, f.share)); town = Math.max(0, town - f.share); }
  for (const f of L) { let need = f.town; const take = k => { const v = Math.min(need, left[k] / Math.max(1e-9, f.share)); left[k] -= v * f.share; need -= v; return v; }; f.brick = take('brick'); f.wood = take('wood'); f.none = Math.max(0, need); }
}
const roofLevel = (L, f) => { const K = LIVING.roof; return f && f.none !== undefined ? L - f.wood * Math.max(0, L - K.wood) - f.none * Math.max(0, L - K.none) : L; };

// ---------- La semaine ----------
// Pour chaque sorte de famille : ce qu'elle gagne, le niveau qu'elle peut payer, le niveau où elle vit, et son panier. Rend, par groupe et en tout, l'argent et les quantités voulues
function livingWeek(h, atHome, harvest) {
  const S = livingState(), W = livingPrices(), C = levelCosts(W), G = {}, T = { disposable: 0, needT: 0, kindT: 0, surplusT: 0, drawn: 0, remitted: 0, home: 0, services: 0, svc: { N: 0, Q: 0, T: 0 }, own: {}, planned: 0, qty: {} }, wk = 1 / WEEKS_PER_MONTH, foodKg = W.P.food;
  for (const k in BASKET) T.qty[k] = 0; S.cost = C.map(v => v * LIVING.familyUC); S.seen = {};
  { const R = S.roof = roofShares(), F = Object.entries(S.fam).filter(([, s]) => s.n > 0).map(([id, s]) => { s.field = id.endsWith(':FF') ? 2 : id.endsWith(':WF') || id.endsWith(':one') ? 1 : 0; return s; }), all = F.reduce((t, s) => t + s.n * (s.uc || LIVING.familyUC), 0); for (const s of F) s.share = s.n * (s.uc || LIVING.familyUC) / Math.max(1e-9, all); roofDeal(R, F.sort((a, b) => (b.y || 0) - (a.y || 0)), { brick: R.brick, wood: R.wood }); }
  for (const k in h.groups) {
    const x0 = h.groups[k], x = x0.svcN > 0 ? { ...x0, salaried: Object.fromEntries(QS.map(q => [q, ((x0.salaried || {})[q] || 0) + (x0.svc[q] || 0)])), salariedN: x0.salariedN + x0.svcN, wages: x0.wages + (x0.urban || 0) } : x0, grp = state.groups[k], remit = k === 'contract' ? Math.max(0, x.income - x.tax - x.dtax) * IMMIGRATION.visiwani.remitShare : 0, disposable = Math.max(0, x.income - x.tax - x.dtax - remit), L = familyTypes(k, x), g = G[k] = { disposable, needT: 0, kindT: 0, food: 0, drawn: 0, planned: 0, uc: 0, needCost: 0 };
    T.remitted += remit; T.disposable += disposable; if (!L.length) { if (x.pop > 0) g.planned = 0; continue; }
    // Les salaires du groupe, partagés selon la qualification ; l'argent des champs, selon les champs ; les bénéfices, aux propriétaires
    const pay = {}, W0 = QS.reduce((t, q) => t + ((x.salaried || {})[q] || 0) * usualWage(q), 0), f0 = W0 > 0 ? x.wages / W0 : 0, keep = x.taxable > 0 ? 1 - Math.min(1, (x.tax + x.dtax) / x.taxable) : 1; for (const q of QS) pay[q] = usualWage(q) * f0 * keep;
    T.payN = (T.payN || 0) + pay.N * ((x.salaried || {}).N || 0); T.menN = (T.menN || 0) + ((x.salaried || {}).N || 0);
    const fields = L.reduce((t, f) => t + f.n * f.f, 0), cash = fields > 0 ? x.independent / fields : 0, owners = L.reduce((t, f) => t + f.n * f.own, 0), gain = owners > 0 ? x.profits * keep / owners : 0;
    for (const f of L) f.raw = QS.reduce((t, q) => t + (f.w[q] || 0) * pay[q], 0) + f.f * cash + f.own * gain;
    const raw = L.reduce((t, f) => t + f.n * f.raw, 0), all = L.reduce((t, f) => t + f.n, 0), scale = raw > 0 ? disposable / raw : 0, plots = fields > 0 ? Math.min(1, x.indep / fields) : 0;
    for (const f of L) {
      const id = k + ':' + f.t, st = S.fam[id] = S.fam[id] || {}, uc = f.n * f.uc, inc = raw > 0 ? f.raw * scale : disposable / all, crop = f.f * plots * harvest; // tonnes de vivres de ses champs, par semaine
      const vital = f.uc * atHome * BASKET.food.q[0] / 1000 / WEEKS_PER_YEAR, eats = Math.min(crop, vital), y = (inc + eats * 1000 * foodKg) * WEEKS_PER_MONTH / f.uc;
      st.y = st.y === undefined ? y : st.y + (y - st.y) * LIVING.smooth; st.pays = levelFor(st.y * (1 - LIVING.prudence), C); st.to = roofLevel(st.pays, st); if (st.L === undefined) { st.L = st.to; st.new = LIVING.warm; } else if (st.new > 0) { st.new--; st.L = st.to; } st.n = f.n; st.day = state.day; { const s = (k, v) => { st[k] = st[k] === undefined ? v : st[k] + (v - st[k]) * LIVING.smooth; }; s('inc', inc * WEEKS_PER_MONTH); s('kind', eats * 1000 * foodKg * WEEKS_PER_MONTH); } st.uc = f.uc; S.seen[id] = 1; if (st.L < 1) st.L = Math.max(st.L, Math.min(1, st.to)); // on ne reste pas affamé par habitude
      if (st.to > st.L) st.L = Math.min(st.to, st.L + LIVING.up * wk); else if (st.pays > st.to + 1e-9 && st.L > st.to) st.L = Math.max(st.to, st.L - LIVING.down * wk); // l'argent suffirait, le toit manque
      // Son panier au niveau où elle vit ; l'argent de la semaine, puis son épargne ; sinon, le niveau que l'argent paie
      const have = inc + eats * 1000 * foodKg; let buy = Math.max(1, st.L), need = levelMoney(buy, W, f, atHome) * wk, draw = 0;
      if (need > have) { draw = Math.min(need - have, Math.max(0, grp.savings) * f.n / all / LIVING.reserveWeeks); if (have + draw < need - 1e-9) { buy = Math.min(buy, levelFor((have + draw) * WEEKS_PER_MONTH / f.uc, C)); need = Math.min(have + draw, levelMoney(buy, W, f, atHome) * wk); if (st.to < st.L) st.L = Math.max(st.to, st.L - LIVING.down * wk); } }
      if (st.L < 1) st.L = Math.max(st.L, Math.min(1, buy)); // l'épargne tient la faim à distance
      st.held = draw > 0 && buy >= st.L - 1e-6 && st.to < st.L;
      const own = crop / Math.max(1e-9, f.uc * atHome * basketQty('food', Math.max(1, buy), W) / 1000 / WEEKS_PER_YEAR), short = Math.min(1, Math.max(LIVING.least, own, buy)), money = Math.min(1, buy); // sous le niveau 1, on rogne sur tout ; jamais sur sa propre récolte
      let foodT = 0, plan = 0;
      for (const b in BASKET) { const eat = BASKET[b].eat ? atHome : 1, q = basketQty(b, buy, W) * uc / WEEKS_PER_YEAR * eat * (b === 'food' ? short : money); T.qty[b] += q; if (b === 'food') foodT = q / 1000; else plan += q * W.P[b]; }
      const F = familyLines(buy, W); T.home += F.home * f.n * wk * money; T.services += F.services * f.n * wk * money; for (const r in T.svc) T.svc[r] += F.services * f.n * wk * money * atLevel(URBAN.split[r], buy); plan += (F.home + F.services) * f.n * wk * money; for (const b in HOME_GOODS) T.own[b] = (T.own[b] || 0) + homeOwn(b, buy) * uc / LIVING.familyUC;
      const kind = Math.min(crop * f.n, foodT), over = Math.max(0, crop * f.n - kind); let foodM = (foodT - kind) * 1000 * foodKg; foodM = Math.min(foodM, Math.max(0, (inc + draw) * f.n)); // les vivres d'abord
      let left = Math.max(0, (inc + draw) * f.n - foodM - plan);
      if (st.L >= 9.99 && left > 0) { const more = Math.max(0, left - inc * f.n * LIVING.prudence); T.services += more; T.svc.Q += more / 2; T.svc.T += more / 2; left -= more; plan += more; } // au plafond, le reste part en services
      g.needT += foodT / short; g.kindT += kind; g.food += foodM; g.needCost += Math.max(0, foodT / short - kind) * 1000 * foodKg; g.drawn += draw * f.n; g.uc += uc; g.planned += left; T.surplusT += over;
    }
    grp.savings -= g.drawn; T.needT += g.needT; T.kindT += g.kindT; T.drawn += g.drawn; T.planned += g.planned; T.food = (T.food || 0) + g.food; T.needCost = (T.needCost || 0) + g.needCost;
  }
  for (const id in S.fam) if (!S.seen[id]) { S.fam[id].n = 0; if (state.day - (S.fam[id].day || 0) > 730) delete S.fam[id]; } delete S.seen; if (T.menN > 0) { const v = T.payN / T.menN * WEEKS_PER_MONTH; S.payN = S.payN === undefined ? v : S.payN + (v - S.payN) * LIVING.smooth; } S.day = state.day; T.W = W; return { G, T };
}
// Ce que coûte le panier d'une famille à un niveau, par mois
function levelMoney(L, W, f, atHome = 1) { let s = 0; for (const b in BASKET) s += basketQty(b, L, W) * (BASKET[b].eat ? atHome : 1) * W.P[b] * f.uc / 12; const F = familyLines(L, W); return s + F.home + F.services; }
// Voulu et trouvé, par mois, lissés sur un mois : ce que le pays cherche au marché
function livingNote(want, got) { const S = livingState(), r = 1 / WEEKS_PER_MONTH; for (const k in BASKET) { const w = (want[k] || 0) * WEEKS_PER_MONTH, v = (got[k] || 0) * WEEKS_PER_MONTH; S.want[k] = S.want[k] === undefined ? w : S.want[k] + (w - S.want[k]) * r; S.got[k] = S.got[k] === undefined ? v : S.got[k] + (v - S.got[k]) * r; } }

// ---------- Ce que lisent les pages, le mécontentement et l'indice des prix ----------
// L'indice des prix : ce que coûte le niveau 4 à une famille, au prix du jour
const basketCost = () => { const W = livingPrices(); return levelMoney(4, W, { uc: LIVING.familyUC }); };
const livingRows = () => { const by = {}; for (const [id, s] of Object.entries(livingState().fam)) { const t = id.split(':')[1]; if (!(s.n > 0)) continue; const o = by[t] = by[t] || { t, n: 0, L: 0, to: 0, inc: 0, kind: 0, uc: 0 }; o.n += s.n; o.kind += (s.kind || 0) * s.n; o.uc += (s.uc || LIVING.familyUC) * s.n; o.L += s.L * s.n; o.to += s.to * s.n; o.pays = (o.pays || 0) + (s.pays ?? s.to) * s.n; o.inc += s.inc * s.n; } return Object.keys(LIVING.types).filter(t => by[t]).map(t => { const o = by[t]; return { t, n: o.n, L: o.L / o.n, to: o.to / o.n, pays: o.pays / o.n, inc: o.inc / o.n, kind: o.kind / o.n, uc: o.uc / o.n }; }); };
// Le relevé des ménages pour les pages : pris avec les autres chiffres du mois (surveyHomes, sim_institut.js)
function livingSnap() {
  const S = livingState(), H = S.hist || [], a = H[H.length - 13], W = livingPrices(), rows = livingRows();
  return { rows, roof: { ...roofShares(), pop: totalPopulation() }, mean: livingMean(), what: livingWhatIf(), cost: basketCost(), was: a ? a.cost : null, before: a && a.all != null ? a.all : null, P: W.P, W: { cs: W.cs, sub: W.sub, home: W.home, P: W.P }, want: { ...S.want }, got: { ...S.got }, dist: [...(state.districts || []), null].map(d => { const x = districtLevel(d); return x && { name: d ? d.name : 'Hors des districts', pop: x.pop, L: x.L }; }).filter(Boolean).sort((p, q) => q.pop - p.pop) };
}
function livingMean(k = null) { let p = 0, v = 0; for (const [id, s] of Object.entries(livingState().fam)) { if (k && !id.startsWith(k + ':') || !(s.n > 0)) continue; const w = s.n * (id.endsWith(':S') ? 1 : LIVING.familySize); p += w; v += s.L * w; } return p > 0 ? v / p : null; }
// Chaque mois : le niveau de chaque groupe, gardé deux ans. Une baisse sur un an nourrit la colère
function livingMonth() { const S = livingState(), r = { day: state.day, cost: basketCost(), all: livingMean() }; for (const k in state.groups) r[k] = livingMean(k); S.hist = [...(S.hist || []), r].slice(-25); }
const livingFall = k => { const H = livingState().hist || [], a = H[H.length - 13], b = H[H.length - 1]; return a && b && a[k] != null && b[k] != null ? Math.max(0, a[k] - b[k]) : 0; };
const livingGrief = k => Math.min(LIVING.griefMax, livingFall(k) * LIVING.grief);
const netPayN = () => livingState().payN ?? usualWage('N') * 0.9; // ce qu'un N touche vraiment, impôts payés
// Un district : ce que peuvent payer ses familles N, avec ses salaires et ses emplois
function districtLevel(d) {
  const cs = state.cells.filter(c => c.pop > 0 && (districtOf(c) || null) === d); let pop = 0, act = 0, jobs = 0, no = 0; for (const c of cs) { pop += c.pop; act += c.actives || 0; jobs += c.jobs || 0; no += c.unemployed || 0; } if (pop < 1) return null;
  const W = livingPrices(), C = levelCosts(W), h = state.hh || {}, at = d ? cellAt(d.x, d.y) : cs.sort((a, b) => b.pop - a.pop)[0], e = act > 0 ? Math.min(1, jobs / act) : 0, u = act > 0 ? Math.min(1 - e, no / act) : 0, field = indepHarvestMonth() * 1000 * W.P.food + (h.independents > 0 ? h.independent * WEEKS_PER_MONTH / h.independents : 0);
  return { d, pop, L: levelFor((1 - LIVING.prudence) * 2 * (e * netPayN() * usualWage('N', at) / usualWage('N') + (1 - e - u) * field) / LIVING.familyUC, C) };
}
// Ce qui bouge une famille à deux salaires N : son niveau si un prix, un salaire, un impôt ou un emploi change
function livingWhatIf() {
  const W = livingPrices(), w = netPayN(), h = state.hh || {}, tax = h.taxable > 0 ? Math.min(1, ((h.tax || 0) + (h.dtax || 0)) / h.taxable) : 0, f = (p = {}, o = {}) => { const V = { ...W, P: { ...W.P, ...p } }; return levelFor((1 - LIVING.prudence) * w * (o.w || 1) * (1 - (o.tax ?? tax)) / Math.max(0.05, 1 - tax) * (o.jobs ?? 2) / LIVING.familyUC, levelCosts(V)); }, sac = W.P.food / BASKET.food.per, at = s => f({ food: s * BASKET.food.per });
  return { now: f(), sac, rows: [['Les salaires montent de 10 %', f({}, { w: 1.1 })], ['L’impôt baisse de 3 points', f({}, { tax: Math.max(0, tax - 0.03) })], [`Le sac de vivres tombe à ${fmtP(sac * 0.85)}`, at(sac * 0.85)], [`Le sac de vivres monte à ${fmtP(sac * 1.35)}`, at(sac * 1.35)], [`Le sac de vivres double, à ${fmtP(sac * 2)}`, at(sac * 2)], ['L’un des deux perd son travail', f({}, { jobs: 1 })]] };
}

// ---------- Qui travaille ----------
// La moitié des habitants : les hommes, quatre femmes sur cinq (aux champs, au marché, à l'atelier), et sept adolescents sur dix dès 14 ans, sauf les lycéens.
// Une famille arrive avec son premier travailleur ; le deuxième et les adolescents se comptent ici
function familyWork(g, adults, kids0 = null) {
  const kids = kidsOf(g), a = Math.round(adults * WORK.partner); let teens = 0; // le deuxième travailleur de la famille
  for (let y = WORK.teenAge; y < AGES; y++) { const base = kids0 ? kids[y] - kids0[y] : kids[y], n = Math.round(Math.max(0, base) * WORK.teens); kids[y] -= n; teens += n; }
  const n = Math.min(g.dependents, a + teens); g.dependents -= n; g.actives.N = (g.actives.N || 0) + n; return n;
}
// En janvier, ceux qui ont 14 ans et ne sont pas au lycée : sept sur dix se mettent au travail
function teensWork() {
  const S = state.school, y = WORK.teenAge; for (const k of DEMOGRAPHY.groups) { const g = state.groups[k], kids = kidsOf(g), inS = S ? schoolRow(S, 'in', k)[y] || 0 : 0, free = Math.max(0, kids[y] - inS), n = Math.min(g.dependents, Math.round(free * WORK.teens)); if (n < 1) continue; if (S) { const D = schoolRow(S, 'done', k), r = Math.min(D[y], Math.round(D[y] * n / free)); D[y] -= r; S.read[k] = (S.read[k] || 0) + r; } kids[y] -= n; g.dependents -= n; g.actives.N = (g.actives.N || 0) + n; demoNote(k, 'young', n); }
}

// Partie antérieure (SAVE_VERSION 103) : le deuxième travailleur de chaque famille, les adolescents ; l'indice des prix garde sa valeur
function migrateNiveau() {
  let n = 0; for (const k of DEMOGRAPHY.groups) { const g = state.groups[k]; n += familyWork(g, Math.max(0, g.dependents - childCount(g))); }
  if (state.cpiBase) { const H = state.cpiHist || [], v = H.length ? H[H.length - 1].v : 1; state.cpiBase = basketCost() / Math.max(0.05, v); }
  addLog(`Niveau de vie : chaque famille a un niveau, de 0 à 10, et son panier. Les vivres comptent double. ${fmtP(n)} femmes et adolescents travaillent désormais, aux champs ou pour un salaire. Voir Économie, Ménages.`);
}
