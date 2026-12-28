'use strict';
// Rasi – l'Institut des statistiques (23 décembre 2026, décisions de l'auteur) : une institution à part du ministère de l'Économie, avec son
// bâtiment et son personnel. Il relève le pays une fois par mois, et toutes les pages de l'Économie lisent ce même relevé. S'il lui manque du
// monde, le relevé sort tous les trois mois : les chiffres sont en retard, jamais faux. Valeurs : INSTITUTE (data_institutions_publiques.js).

const institute = () => state.offices.find(o => o.type === 'statistics');
// Le personnel voulu : un chef technicien, deux calculateurs (Q) par direction, et des enquêteurs (Q) selon la population
const instituteNeed = () => ({ T: INSTITUTE.chief, Q: INSTITUTE.directions.length * INSTITUTE.perDirection + Math.floor(totalPopulation() / INSTITUTE.popPerAgent) });
const instituteHas = q => { const o = institute(); return o ? (o.hired || {})[q] || 0 : 0; };
// Il n'embauche que des gens sans poste : il ne prend personne aux ministères, aux écoles ni aux sites
function instituteHire() {
  const o = institute(); if (!o) return;
  const need = instituteNeed(), H = o.hired = o.hired || {};
  for (const q in need) { const over = Math.max(0, ((state.labor && state.labor.total[q]) || 0) - postPool(q)); H[q] = clamp(over > 0 ? (H[q] || 0) - Math.ceil(over) : (H[q] || 0) + Math.floor(freeActives(q) + 1e-6), 0, need[q]); }
}
// Mois entre deux relevés : 1 au complet, 3 s'il manque du monde ou de l'argent, 0 sans personne
function surveyEvery() {
  if (!institute()) return 0;
  const need = instituteNeed(), q = instituteHas('Q') * funded('economy');
  return instituteHas('T') >= need.T && q >= need.Q * INSTITUTE.full - 1e-6 ? 1 : q >= 1 ? 3 : 0;
}
const surveyMissing = () => { const n = instituteNeed(), L = ['T', 'Q'].map(q => [q, n[q] - instituteHas(q)]).filter(x => x[1] > 0); return L.map(([q, k]) => `${fmtP(k)} ${q}`).join(' et '); };
// Le prochain relevé : le premier jour du mois, ou du trimestre
function surveyNext() {
  const k = surveyEvery(); if (!k) return null;
  const d = gameDate(); let m = d.getUTCMonth() + 1; while (m % k) m++;
  return Math.round((Date.UTC(d.getUTCFullYear(), m, 1) - Date.UTC(START.year, 0, 1)) / 864e5);
}

// ---------- Le relevé : tout ce que lisent les pages de l'Économie, pris le même jour ----------
const r3 = v => Math.round((v || 0) * 1000) / 1000;
function surveyJobs() {
  const h = state.hh || householdEstimate(), L = laborMarket(), rows = employment().filter(r => r.total >= 0.5 || r.vacant >= 1);
  return { actives: h.actives, employed: h.employed, indep: h.independents, svc: Math.round(urbanJobs()), under: Math.round(urbanIdle()), unemployed: h.unemployed, away: schoolAway(), rate: unemploymentRate(), parts: unemploymentParts(),
    vacant: QS.reduce((t, q) => t + L[q].vacant, 0), skills: Object.fromEntries(QS.map(q => [q, { pool: r3(L[q].pool), filled: r3(L[q].filled), vacant: r3(L[q].vacant), low: r3(L[q].low), vac: L[q].vac }])),
    rows: rows.map(r => ({ group: r.group, name: r.name, n: Object.fromEntries(QS.map(q => [q, r3(r.n[q])])), total: r3(r.total), vacant: r3(r.vacant), sector: r.sector, ptype: r.ptype, wages: r3(r.wages) })) };
}
// Un bien : ce qui entre (production, importations), ce qui sort (usages, exportations), ce que le stock y gagne, puis la prévision des douze mois qui viennent
// Le stock du pays : les dépôts, ce qui roule entre eux, et les étals des commerçants ; relevé chaque semaine, au moment où la semaine d'avant se ferme
const countryStock = g => physicalStock(g) + (state.merchants || []).reduce((t, x) => t + Math.max(0, x.stock[g] || 0), 0) + Math.max(0, ((state.market || {}).stock || {})[g] || 0);
function stockRoll() { const S = {}; for (const g of surveyGoods()) { const q = countryStock(g); if (q > 1e-6) S[g] = r3(q); } state.stockHist = [S, ...(state.stockHist || [])].slice(0, 5); }
// Entrées − sorties = variation du stock : les importations comptent quand elles touchent terre. Ce qui manque au compte s'est gâté, ou s'est perdu ;
// ce qu'il y a en trop a été récupéré (camp démonté) ou ramassé (le bois des familles)
function surveyGood(g) {
  const o = goodOutlook(g), F = o.forecast, H = state.goodsHist || [], W = state.stockHist || [], n = H.length, full = n > 0 && W.length > n; // les mêmes semaines pour les flux et pour le stock ; sinon (partie qui vient d'arriver), les commandes
  const imp = full ? H.reduce((t, w) => t + ((w[g] || {}).landed || 0), 0) * WEEKS_PER_MONTH / n : o.impS + o.impP, out = o.ws + o.sites + o.hh + o.trip + o.exp, stock = countryStock(g), real = full ? ((W[0][g] || 0) - (W[n][g] || 0)) * WEEKS_PER_MONTH / n : null;
  const x = { prod: o.prod - o.indep, indep: o.indep, imp, ws: o.ws, sites: o.sites, hh: o.hh + o.trip, exp: o.exp, delta: real ?? o.prod + imp - out, other: real === null ? 0 : real - (o.prod + imp - out), stock, cover: out > 1e-6 ? stock / (out / WEEKS_PER_MONTH) : null,
    cap: o.cap - o.indep, stopped: o.stopped, causes: o.causes, price: marketPrice(g), f: { hh: F.hh, ws: F.ws, sites: F.sites, exp: F.exp, imp: F.imp, indep: F.indep, total: F.total, need: F.need } };
  if (!produceFacility(g)) x.cap = Math.max(x.cap, x.prod); // un bien tiré d'un autre (le bétail d'un ranch) : ce qui en sort aujourd'hui
  if (Math.abs(x.other) < 0.01 * Math.max(1, out + o.prod)) { x.delta -= x.other; x.other = 0; } // l'arrondi des semaines
  for (const s of [x, x.f]) for (const k in s) if (typeof s[k] === 'number') s[k] = r3(s[k]);
  return x;
}
const surveyGoods = () => Object.keys(GOODS).filter(g => !GOODS[g].well && !GOODS[g].fleet && !GOODS[g].migrants);
// Les prix de la chaîne : tous les biens vendus en boutique, échangés à la bourse ou produits à Rasi
function surveyChain(g) {
  const r = priceChainRow(g), P = r.parts;
  const x = { price: r.price, cost: r.cost, variable: r.variable, unit: r.unit, retail: r.trader ? r.household : null, trader: r.trader ? r.trader.buys : null, margin: r.margin, sites: r.sites.length };
  if (P) Object.assign(x, { route: P.route, world: P.world, freight: P.freight, duty: P.duty, land: P.land, parity: P.parity });
  for (const k in x) if (typeof x[k] === 'number') x[k] = r3(x[k]);
  for (const k in x.unit) x.unit[k] = x.unit[k] === null ? null : r3(x.unit[k]);
  return x;
}
const tradedGoods = () => { const S = new Set([...domesticGoods(), ...(state.merchants || []).flatMap(x => Object.keys(x.stock).filter(g => x.stock[g] > 1e-6 && x.price[g])), ...Object.keys(state.avgHist || {}).filter(g => (state.avgHist[g] || [])[0] != null)]); return surveyGoods().filter(g => S.has(g)); };
// Ce que gagnent, dépensent et épargnent les ménages, et ce qu'ils n'ont pas trouvé au marché
function surveyHomes() {
  const h = state.hh; if (!h) return null;
  const m = WEEKS_PER_MONTH, sp = h.spent || {}, X = { pop: h.pop, homes: h.actives, wages: h.wages * m, indep: h.independent * m, profits: h.profits * m, tax: h.tax * m, dtax: (h.dtax || 0) * m, remitted: (h.remitted || 0) * m,
    disposable: h.disposable * m, drawn: (h.drawn || 0) * m, kind: (h.kindValue || 0) * m, food: (sp.food || 0) * m, rent: (sp.rent || 0) * m, energy: (sp.energy || 0) * m, goods: (sp.goods || 0) * m, mobility: (sp.mobility || 0) * m, saved: (sp.savings || 0) * m,
    savings: Object.values(state.groups).reduce((t, g) => t + (g.savings || 0), 0), need: h.needT * m, coverage: h.coverage };
  for (const k in X) if (typeof X[k] === 'number') X[k] = r3(X[k]);
  X.groups = Object.entries(h.groups || {}).filter(([, x]) => x.pop >= 1).map(([k, x]) => ({ k, pop: r3(x.pop), actives: r3(x.actives), unemployed: r3(x.unemployed), income: r3(((x.wages || 0) + (x.independent || 0) + (x.profits || 0)) * m), savings: r3((state.groups[k] || {}).savings || 0) }));
  X.living = livingSnap();
  X.unmet = Object.keys(GOODS).map(g => { const M = Object.values(state.markets || {}), s = f => M.reduce((t, mk) => t + marketPeriod(mk, g, f, 4), 0); return { g, asked: r3(s('demand')), sold: r3(s('sold')), unmet: r3(s('unmet')) }; }).filter(x => x.asked > 1e-6);
  return X;
}
// ---------- L'accès au marché : les places par habitant et la distance, en un seul indice (demande de l'auteur) ----------
// Pour chaque case habitée : 100 × racine(places × distance). Places : celles de son marché pour mille habitants servis, face à ACCESS.places.
// Distance : entière jusqu'à ACCESS.nearKm, nulle à ACCESS.farKm. L'indice du pays est la moyenne des habitants.
function marketAccess() {
  const M = {}, km = (c, m) => Math.hypot(c.x - m.x, c.y - m.y) * MAP.cellKm;
  for (const c of state.cells) if (c.pop > 0) { const m = marketOf(c); if (!m) continue; const x = M[m.key] = M[m.key] || { key: m.key, name: marketName(m), places: placesTotal(m), used: placesUsed(m), pop: 0, km: 0, near: 0, L: [] }; const d = km(c, m); x.pop += c.pop; x.km += d * c.pop; if (d <= ACCESS.nearKm) x.near += c.pop; x.L.push([c.pop, d]); }
  let all = 0, sum = 0, dist = 0, places = 0, near = 0;
  const rows = Object.values(M).map(x => {
    const per = x.places / x.pop * 1000, a = Math.min(1, per / ACCESS.places), S = x.L.reduce((t, [p, d]) => t + p * Math.sqrt(a * clamp((ACCESS.farKm - d) / (ACCESS.farKm - ACCESS.nearKm), 0, 1)), 0);
    all += x.pop; sum += S; dist += x.km; places += x.places; near += x.near;
    return { name: x.name, places: x.places, used: x.used, pop: Math.round(x.pop), per: r3(per), km: r3(x.km / x.pop), near: r3(x.near / x.pop), index: r3(S / x.pop * 100) };
  }).sort((a, b) => b.pop - a.pop);
  return { index: all ? r3(sum / all * 100) : 0, per: all ? r3(places / all * 1000) : 0, km: all ? r3(dist / all) : 0, near: all ? r3(near / all) : 0, rows };
}
// Le détail du PIB du mois : la moyenne des quatre dernières semaines, pour que les parts fassent bien le total affiché
function monthViews() {
  const R = state.gdpRecent || [], n = R.length; if (!n) return { views: JSON.parse(JSON.stringify(state.gdpViews || null)), income: { ...(state.gdpIncome || {}) } };
  const sum = R.reduce((t, x) => sumInto(t, JSON.parse(JSON.stringify(x))), null), div = v => typeof v === 'number' ? r3(v / n) : Array.isArray(v) ? v.map(([k, x]) => [k, r3(x / n)]) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, div(x)]));
  const D = div(sum); return { views: D.v, income: D.i };
}
// Les ventes et la marge des producteurs, publics et privés, sur huit semaines (state.firmWeeks) : une seule semaine ne dirait rien, un site vend par à-coups
function producersWeek() { const L = [...Object.values(state.enterprises), ...(state.firms || []).filter(x => !x.closed)]; state.firmWeeks = [[r3(L.reduce((t, e) => t + (e.week.sales || 0), 0)), r3(L.reduce((t, e) => t + margin(e.week), 0)), L.length], ...(state.firmWeeks || [])].slice(0, 8); }
function producersMonth() { const W = state.firmWeeks || [], k = W.length ? WEEKS_PER_MONTH / W.length : 0; return { n: W.length ? W[0][2] : 0, sales: W.reduce((t, x) => t + x[0], 0) * k, margin: W.reduce((t, x) => t + x[1], 0) * k }; }
function takeSurvey() {
  const F = gdpFiscal(), pop = totalPopulation(), E = producersMonth();
  const S = { day: state.day, partial: (state.stockHist || []).length < 5 || undefined, jobs: surveyJobs(), goods: {}, chain: {}, homes: surveyHomes(), access: marketAccess(), growth: { pop: r3(popGrowth()), gdp: F.yoy === null ? r3(gdpGrowth()) : r3(F.yoy) }, firms: { n: E.n, sites: state.facilities.filter(f => !f.ruin).length, sales: r3(E.sales), margin: r3(E.margin) },
    gdp: { month: r3(gdpMonth()), year: r3(gdpYear()), fiscal: F, pop: Math.round(pop), index: r3(priceIndex()), ...monthViews(), weeks: Math.min(WEEKS_PER_YEAR, state.history.length) } };
  for (const g of surveyGoods()) { const x = surveyGood(g); if (['prod', 'indep', 'imp', 'ws', 'sites', 'hh', 'exp', 'cap'].some(k => x[k] > 0.005) || x.f.total > 0.005 || x.stock >= 0.5) S.goods[g] = x; }
  for (const g of tradedGoods()) S.chain[g] = surveyChain(g);
  return S;
}
// Ce que lisent les pages : le dernier relevé de l'Institut ; sans Institut, les quelques chiffres du jour que l'état civil et les caisses connaissent
let liveSurvey = null;
function survey() {
  if (institute() && state.survey) return state.survey;
  const key = `${state.day}|${state.week}`; if (!liveSurvey || liveSurvey.st !== state || liveSurvey.key !== key) liveSurvey = { st: state, key, S: takeSurvey() };
  return liveSurvey.S;
}
const surveyed = () => !!(institute() && state.survey); // les pages détaillées s'ouvrent avec le premier relevé

// ---------- La semaine de l'Institut ----------
// L'emploi se relève juste après la paie des ménages : salariés, indépendants et chômeurs y sont comptés au même instant
const surveyDue = () => { const k = surveyEvery(), o = institute(); return !!o && (state.survey ? (state.survey.partial && (state.stockHist || []).length >= 5) || !!k && gameDate().getUTCDate() <= 7 && gameDate().getUTCMonth() % k === 0 : k > 0 || !!o.legacy); };
let jobsDraft = null;
function surveyJobsWeek() { jobsDraft = surveyDue() ? { day: state.day, J: surveyJobs() } : null; }
// Une ligne par mois, gardée depuis 1860 : chômage, PIB du mois, habitants, prix (la mémoire des courbes)
function monthRow(rows, day, v = priceIndex()) {
  const n = rows.length, av = k => rows.reduce((t, r) => t + (r[k] || 0), 0) / n;
  return { day, u: r3(av('unemployment') * 100), t: r3(av('unempTech') * 100), l: r3(av('unempLayoff') * 100), g: Math.round(av('gdp') * WEEKS_PER_MONTH), p: Math.round(rows[n - 1].pop || 0), v: r3(v) };
}
function instituteWeek() {
  producersWeek();
  instituteHire();
  const first = gameDate().getUTCDate() <= 7, o = institute();
  if (first) {
    const M = state.monthly = state.monthly || [], from = M.length ? M[M.length - 1].day : -1, rows = state.history.filter(r => r.day > from);
    if (rows.length) {
      const x = monthRow(rows, state.day), h = state.hh, E = producersMonth(), P = unemploymentParts();
      x.u = r3(unemploymentRate() * 100); x.t = r3(P.unempTech * 100); x.l = r3(P.unempLayoff * 100); x.g = Math.round(gdpMonth()); // le jour du relevé, comme les pages
      if (h && h.actives > 0) x.w = r3((h.wages + h.independent + h.profits) * WEEKS_PER_MONTH / h.actives); // revenu moyen d'un travailleur
      if (E.sales > 0.5) x.m = r3(E.margin / E.sales * 100); // marge des entreprises, en % des ventes
      x.a = r3(marketAccess().index); M.push(x);
    }
    lossMonth();
  }
  if (!o) return;
  if (surveyDue()) { state.survey = takeSurvey(); if (jobsDraft && jobsDraft.day === state.day) state.survey.jobs = jobsDraft.J; }
}
// Les biens dont les producteurs perdent de l'argent, mois après mois (coût complet au-dessus du prix) : la pièce du parapheur part au troisième
function lossMonth() {
  const L = state.lossMonths = state.lossMonths || {}, seen = new Set();
  if (institute()) for (const g of domesticGoods()) { if (GOODS[g].fleet) continue; const r = priceChainRow(g); if (r.margin !== null && r.margin < -INSTITUTE.lossShare * r.price) { L[g] = (L[g] || 0) + 1; seen.add(g); } }
  for (const g of Object.keys(L)) if (!seen.has(g)) delete L[g];
}
// La douane qui met le bien importé au prix de revient des producteurs du pays (null : le bien ne s'importe pas, ou l'écart ne vient pas de là)
function dutyForCost(g, cost) {
  const b = !GOODS[g].localOnly && !GOODS[g].exportOnly && bestRoute(g); if (!b) return null;
  const cif = cifAt(b.route, g, b.port || state.port), land = b.cost - cif - cif * customsFor(b.route, g);
  return Math.ceil(((cost - land) / cif - 1) * 100 - 1e-9) / 100;
}
const LOSS_CAUSES = { wages: 'les salaires', inputs: 'les intrants', transport: 'le transport jusqu’au marché', wear: 'l’usure des outils', idle: 'des ouvriers payés sans travail', amort: 'l’amortissement des bâtiments' };
// Baisser le coût : ce que l'affaire propose dépend de ce qui pèse le plus
function lossCuts(g) {
  const out = [], techs = hqBuilt('research') && teamsPossible() ? REC_GEN.research().map(r => r.key.split(':')[1]).filter(k => FACILITIES[TECHS[k].type] && FACILITIES[TECHS[k].type].output === g && hqBuilt(techMinistry(k))) : [];
  for (const k of techs.slice(0, 1)) { const P = programPlan(k, 1, 'normal'); out.push({ id: 'prog:' + k, x: 'way', label: `Chercher : ${TECHS[k].name}`, when: `Résultat ${etaWeeksText(P.weeks)}`, month: P.cost / Math.max(1, P.weeks) * WEEKS_PER_MONTH, text: `${techEffectText(TECHS[k].effect)}. Coût estimé en tout : ${fmt(Math.round(P.cost))}.`, run: () => startProgram(k, 1, 'normal') }); }
  return out;
}

Object.assign(AFFAIRS, {
  // Un pays sans Institut : on gouverne à l'aveugle
  institute: {
    subject: 'output', ministry: 'economy', sort: () => 'pros',
    check() { return founded('economy') && !institute() && !mandateAsks('institute') && !state.projects.some(p => p.type === 'statsInstitute' && ['active', 'queued'].includes(p.status)) ? [{ prio: 58, v: 0, d: { q: fmtP(instituteNeed().Q) } }] : []; },
    title: () => 'Un Institut des statistiques',
    open: ['on me demande combien d’hommes cherchent du travail. Je réponds au jugé, et je n’aime pas cela.', 'chaque ministère a ses chiffres, et aucun ne ressemble à celui du voisin. Il nous faut quelqu’un qui compte pour tous.', 'nous décidons de bâtir, d’importer et de taxer sans savoir ce que le pays produit. Un Institut nous le dirait chaque mois.'],
    cause: () => 'Mon ministère prépare les programmes ; il n’a personne pour aller compter dans les fermes, les ateliers et les marchés.',
    after: () => [['Sans Institut', 'ni bilan par bien, ni prévision de la demande, ni détail de l’emploi et du PIB']],
    options() { const n = instituteNeed(); return [affBuild('statsInstitute', 1, { on: true, text: `Il emploie ${fmtP(n.T)} technicien (T) et ${fmtP(n.Q)} ouvriers qualifiés (Q) sans poste, soit ${fmt(n.T * WAGES.T + n.Q * WAGES.Q)} par mois au complet.` })]; },
  },
  // Un bien vendu à perte depuis trois mois : la douane, le coût, ou rien
  loss: {
    subject: 'output', ministry: 'economy', with: 'finance', sort: () => 'pros',
    check() { const L = state.lossMonths || {}; return Object.keys(L).filter(g => L[g] >= INSTITUTE.lossMonths).map(g => { const r = priceChainRow(g); return r.margin === null || !(r.margin < 0) ? null : { key: 'loss:' + g, prio: 60 + Math.min(15, Math.round(-r.margin / r.price * 50)), v: Math.round(-r.margin / r.price * 100), d: { g: affWhat(g), G: GOODS[g].name, n: fmt(L[g]), p: fmt(r.price), c: fmt(r.cost) } }; }).filter(Boolean); },
    title: a => `${a.d.G} : le pays produit à perte`,
    open: ['l’Institut me l’écrit pour le {n}e mois de suite. {G} : nos producteurs dépensent {c} pour vendre à {p}.', 'nos producteurs travaillent à perte. {G} : {c} de dépenses pour {p} de recette, et cela fait {n} mois.', 'le prix ne paie plus ceux qui produisent. {G} : vendu {p}, l’unité leur revient à {c}. Le relevé le dit depuis {n} mois.'],
    cause(a) {
      const g = a.key.split(':')[1], r = priceChainRow(g), P = r.parts, top = Object.keys(LOSS_CAUSES).filter(k => r.unit[k] > 0).sort((x, y) => r.unit[y] - r.unit[x])[0], tied = P && r.price >= P.parity * 0.98;
      return `${tied ? `Le prix ne peut pas monter seul : au-dessus de ${fmt(P.parity)}, l’acheteur prend le bien importé.` : 'Le prix suit ce que les acheteurs du pays prennent : il y a plus à vendre que de preneurs.'}${top ? ` Ce qui pèse le plus dans leur coût : ${LOSS_CAUSES[top]} (${fmtP(r.unit[top] / r.cost * 100)} %).` : ''}`;
    },
    worse: true,
    after: () => [['Si vous classez cette pièce', 'le marché trie : les producteurs les plus chers ferment, et les entreprises publiques vivent d’avances du Trésor']],
    options(a) {
      const g = a.key.split(':')[1], r = priceChainRow(g), P = r.parts, f = familyOf(g), out = [], now = customsGood(g);
      if (P && f && r.price >= P.parity * 0.98) {
        const want = dutyForCost(g, r.cost), max = customsMax(), d = want === null ? null : Math.min(want, max), imp = famImports(f).reduce((t, k) => t + (goodMonth(k).imp || 0) * (GOODS[k].importPrice || 0), 0);
        if (d !== null && d > now + 0.004) out.push({ id: 'duty', x: 'way', label: `Douane à ${fmt(d * 100)} % : ${TRADE_FAMILIES[f].name.toLowerCase()}`, when: 'Dès le prochain navire', month: -imp * (d - now), on: true, text: `Elle est à ${fmt(now * 100)} %. Le bien importé coûterait ${fmt(P.parity + (P.parity - P.land) / (1 + now) * (d - now))}${want > max ? ` : la loi s’arrête à ${fmt(max * 100)} %, cela ne suffira pas tout à fait` : ', autant que le nôtre'}. Les ménages le paieront.`, run: () => setTradePolicy(f, 'duty', d * 100) });
      }
      out.push(...lossCuts(g));
      const F = state.facilities.filter(s => !s.firm && !s.ruin && siteGood(s) === g && !((s.reducedUntil || 0) > state.day));
      if (F.length && !(g === 'food' && state.hh && state.hh.coverage < 1)) out.push({ id: 'stop', x: 'way', label: `Arrêter ${F.length > 1 ? `les ${fmt(F.length)} sites publics` : 'le site public'} ${fmt(ENTERPRISE.reduceWeeks)} semaines`, when: 'Cette semaine', text: 'Les ouvriers gardent leur poste, sans salaire. Le stock se vend, et l’entreprise ne perd plus rien.', run: () => { for (const s of F) s.reducedUntil = state.day + ENTERPRISE.reduceWeeks * 7; return null; } });
      return out;
    },
  },
});
