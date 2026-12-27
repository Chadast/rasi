'use strict';
// Rasi – filières, incitations par métier et blocs de concession (25 décembre 2026, décisions de l'auteur). Valeurs : CHAINS, INCENT, BLOC (data_production.js).

// ================= Les filières : chaque maillon, ce qu'il fait, ce qu'il faudrait, ce qui manque =================
// L'aval commande l'amont : ce qui manque au dernier maillon demande autant de plus à ceux d'avant
function chainLinks(C) {
  const T = C.steps, X = T.map(t => { const g = FACILITIES[t].output, b = goodMonth(g), o = goodOutlook(g), S = branchSites([t]); return { t, g, prod: b.prod, cap: o.cap, imp: b.imp, exp: b.exp, need: Math.max(b.use + b.exp, (o.forecast || {}).total || 0), n: S.length, levels: S.reduce((s, f) => s + (f.level || 1), 0), stopped: S.filter(f => !(f.lastOutput > 1e-9)).length, why: Object.entries(o.causes).sort((a, b) => b[1] - a[1])[0], soon: state.projects.filter(p => p.type === facilityTemplate(t) && ['active', 'queued', 'planned'].includes(p.status)).length }; });
  const last = X.find(x => x.g === C.good); if (last && C.k === 'export') last.need = Math.max(last.need, goodMonth(C.good).use + chainBuyers(C.good).filter(b => b.open).reduce((t, b) => t + b.max, 0));
  for (let i = X.length - 1; i >= 0; i--) for (const y of X) { if (y === X[i]) continue; const per = inputsOf(FACILITIES[y.t])[X[i].g]; if (per > 0) X[i].need += Math.max(0, y.need - y.cap) * per; }
  for (const x of X) { x.miss = Math.max(0, x.need - x.cap); x.cover = x.need > 1e-6 ? Math.min(1, x.cap / x.need) : 1; x.to = X.filter(y => inputsOf(FACILITIES[y.t])[x.g] > 0).map(y => y.t);
    x.state = x.need < 1e-6 && !x.n ? 'none' : !x.n && !(x.prod > 0.01) ? 'absent' : x.prod < Math.min(x.cap, x.need) * 0.5 ? 'slow' : x.cover < 0.9 ? 'short' : 'ok'; }
  return X;
}
const chainGaps = X => X.filter(x => ['absent', 'short', 'slow'].includes(x.state));
// Qui achète ce bien au dehors, combien et à quel prix
const chainBuyers = g => Object.keys(WORLD.land).filter(c => (MARKETS[c].buys || {})[g]).map(c => { const b = MARKETS[c].buys[g]; return { c, max: Math.max(b[0], b[1]), price: b[2] * GOODS[g].importPrice, open: routeOpen(c), known: c === 'bahari' || countryKnown(c) }; }).sort((a, b) => b.max * b.price - a.max * a.price);
// ---------- Un produit en une ligne (26 décembre 2026) : ce qu'on en fait, ce qu'on en consomme, ce qui reste, ce qu'on pourrait faire, qui l'achète et le verdict ----------
// Coût : celui d'un site qui tourne à plein, avec nos techniques d'aujourd'hui (theoCost) ; le coût réel de nos producteurs, avec leurs heures vides, se lit à côté. Le prix d'un pays est celui qu'il paie à notre port.
const PRODUCT = { gain: 0.05, spare: 0.2, rest: 0.05, clear: 0.5 }; // gain minimal pour dire « se vend bien », part des sites à remplir, part de la production qui fait un surplus
const productGoods = () => Object.keys(GOODS).filter(g => !GOODS[g].fleet && !GOODS[g].migrants && !GOODS[g].exportOnly && produceFacility(g));
function productState(g) {
  const b = goodMonth(g), G = goodGap(g), o = goodOutlook(g), t = G.t, real = avgUnitCost(g), th = theoCost(g), cost = th ? th.total : real, trade = !GOODS[g].noTrade;
  const signed = c => (state.contracts || []).filter(k => k.good === g && k.partner === c && k.endDay > state.day).reduce((s, k) => s + k.monthly, 0);
  const B = trade ? chainBuyers(g).map(x => ({ ...x, signed: signed(x.c), gain: cost === null ? null : x.price - cost })) : [], open = B.filter(x => x.open), left = open.reduce((s, x) => s + Math.max(0, x.max - x.signed), 0), best = open[0] ? open.slice().sort((a, b) => b.price - a.price)[0] : null;
  const rest = b.prod - b.use, imp = importableGood(g) ? importParity(g) : null, wins = !!best && cost !== null && best.price > cost * (1 + PRODUCT.gain), cheap = imp > 0 && cost !== null && cost < imp, raw = G.sites ? [] : rawMissing(t);
  const x = { g, t, prod: b.prod, use: b.use, imp: b.imp, exp: b.exp, rest, cap: Math.max(o.cap, b.prod), coming: G.coming, spare: Math.min(G.spare, Math.max(0, o.cap - b.prod)), sites: G.sites, cost, real, B, left, best, wins, parity: imp, cheap, raw, trade };
  const free = rest - b.exp, want = b.imp > Math.max(0.5, b.use * 0.05) || rest < -b.use * 0.1 || wins && left > 0.5;
  x.say = !G.sites && !(b.prod > 0.5) ? raw.length ? ['no', `D’abord ${GOODS[raw[0]].name.toLowerCase()}`] : G.coming > 0 ? ['wait', 'En chantier'] : wins && left > 0.5 ? ['do', 'À lancer'] : b.imp > 0.5 ? cheap ? ['do', 'À faire ici'] : ['no', 'À importer'] : ['no', 'Pas demandé']
    : free > Math.max(0.5, b.prod * PRODUCT.rest) ? wins && left > 0.5 ? ['do', 'À vendre dehors'] : best && left > 0.5 ? ['bad', 'Trop cher à faire'] : ['bad', 'Sans acheteur']
    : x.spare > Math.max(0.5, x.cap * PRODUCT.spare) ? want ? ['do', 'Sites à remplir'] : ['wait', 'Des sites en trop']
    : b.imp > Math.max(0.5, b.use * 0.05) ? G.coming >= b.imp * 0.8 ? ['wait', 'En chantier'] : cheap || cost === null ? ['do', 'Il en manque'] : ['no', 'À importer']
    : wins && left > 0.5 ? ['do', 'À agrandir'] : ['ok', b.exp > 0.5 ? 'Se vend dehors' : 'Suffit'];
  return x;
}
// Les filières qui forment des gens et servent le public : le même tableau, en personnes
function serviceLinks(k) {
  const fill = q => { const L = laborMarket()[q]; return { have: L.filled, need: L.filled + L.vacant }; }, out = [];
  if (k === 'ecole') {
    const S = schoolState(), P = SCHOOL.primary, H = SCHOOL.lycee, ready = pupilsAged(H.from, 'done'), seatL = schoolsOf('lycee').length * SCHOOL.size * (H.to - H.from + 1);
    out.push({ name: 'École primaire', what: 'enfants de 7 à 12 ans en classe', have: pupilsIn(P), need: kidsPrimary(), n: schoolsOf('primarySchool').length, go: ['school', 'Écoles et élèves', 'Ce qu’il faut bâtir'] });
    out.push({ name: 'Lycée', what: 'places pour les élèves sortis du primaire', have: seatL, need: Math.max(seatL ? pupilsIn(H) : 0, ready), n: schoolsOf('lycee').length, go: ['school', 'Écoles et élèves', 'Ce qu’il faut bâtir'] });
    out.push({ name: 'Ouvriers qualifiés', what: 'postes Q pourvus', ...fill('Q'), go: ['school', 'Techniciens et diplômés', 'Le vivier'] });
    out.push({ name: 'Techniciens', what: 'postes T pourvus', ...fill('T'), go: ['school', 'Techniciens et diplômés', 'Établissement spécialisé'] });
    out.push({ name: 'Diplômés', what: 'postes D pourvus', ...fill('D'), go: ['school', 'Techniciens et diplômés', 'Étudier à l’étranger'] });
  } else {
    const pop = totalPopulation(), M = medState(), Q = M.quinine || {}, sick = Object.values(M.m || {}).reduce((t, r) => t + (r.cases || 0), 0), cured = Object.values(M.m || {}).reduce((t, r) => t + (r.treated || 0), 0);
    out.push({ name: 'Techniciens', what: 'postes T pourvus, dispensaires compris', ...fill('T'), go: ['school', 'Techniciens et diplômés', 'Le vivier'] });
    out.push({ name: 'Dispensaires', what: 'habitants à portée de soins', have: pop * healthCoverage(), need: pop, n: state.offices.filter(o => o.type === 'dispensary').length, go: ['health', 'Dispensaires', 'District par district'] });
    out.push({ name: 'Quinine', what: 'kilos en réserve, pour trois mois', have: Q.stock || 0, need: (Q.plan || 0) * 3, go: ['health', 'Paludisme', 'La quinine'] });
    out.push({ name: 'Hôpitaux', what: 'habitants à portée d’un service de médecine', have: state.cells.reduce((t, c) => t + (c.pop > 0 ? c.pop * wardAt('med', c) : 0), 0), need: pop, n: hospitals().length, go: ['health', 'Hôpitaux', 'Les hôpitaux'] });
    out.push({ name: 'Malades soignés', what: 'le mois dernier', have: cured, need: sick, go: ['health', 'Secrétariat général', 'Résumé'] });
  }
  for (const x of out) { x.cover = x.need > 0.5 ? Math.min(1, x.have / x.need) : 1; x.state = x.need > 0.5 && !(x.have > 0.01) ? 'absent' : x.cover < 0.9 ? 'short' : 'ok'; } return out;
}

// ================= Les incitations : un métier, un outil, une date de fin, un coût suivi =================
const incents = () => state.incents = state.incents || {};
const incentOf = (t, k) => { const x = (state.incents && state.incents[t] || {})[k]; return x && x.end > state.day ? x : null; };
const incentAny = t => Object.keys(INCENT.tools).some(k => incentOf(t, k));
const incentFirms = t => liveFirms().filter(x => x.type === t && siteOfFirm(x));
const bizMen = x => { const f = siteOfFirm(x); return f ? Object.values(f.workers || {}).reduce((t, n) => t + n, 0) : 0; };
const incentGood = t => FACILITIES[t].output;
const incentCan = (t, k) => k !== 'buy' || !GOODS[incentGood(t)].perishable && !!state.snd;
const buyCap = t => Math.max(goodNeed(incentGood(t)).need * INCENT.tools.buy.share, siteOutputMonth(FACILITIES[t], FACILITIES[t].max) * 2); // ce que l'État s'engage à prendre par mois
// Le prix garanti : celui du marché, ou ce qu'il faut à un site neuf pour vivre quand c'est plus (un métier qui débute)
const buyPrice = t => { const tpl = PROJECTS[facilityTemplate(t)], c = privateSite(tpl); return Math.max(marketPrice(incentGood(t)), c ? siteUnitCost(t, c, null, { wage: 0, build: 1 }) * (1 + PRIVATE.entryMargin) * 1.02 : 0); };
// Ce qu'il coûterait par an, aux chiffres d'aujourd'hui (null : rien à compter encore)
function incentCost(t, k) {
  const T = INCENT.tools[k], F = incentFirms(t);
  if (k === 'tax') return F.reduce((s, x) => s + Math.max(0, yearProfit(x)), 0) * state.corporateTaxRate * T.cut;
  if (k === 'jobs') return T.pay * 12; if (k === 'gear') return null;
  return buyCap(t) * 12 * Math.max(0, buyPrice(t) - marketPrice(incentGood(t)) * INCENT.sndShare);
}
function incentSet(t, k) {
  const T = INCENT.tools[k]; if (!T || !FACILITIES[t] || !incentCan(t, k)) return 'Cette mesure ne convient pas à ce métier.'; if (incentOf(t, k)) return 'Elle court déjà.';
  const I = incents()[t] = incents()[t] || {}; I[k] = { day: state.day, end: state.day + Math.round(T.years * 365.25), spent: 0, ...(k === 'jobs' ? { base: Object.fromEntries(incentFirms(t).map(x => [x.id, bizMen(x)])) } : {}), ...(k === 'buy' ? { price: buyPrice(t), cap: buyCap(t) } : {}) };
  recordChoice('Économie', `${T.name.toLowerCase()} : ${FACILITIES[t].name.toLowerCase()}`, `${fmt(T.years)} ans`); addLog(`${T.name} pour le métier « ${FACILITIES[t].name.toLowerCase()} », jusqu’au ${shortDate(I[k].end)}.`); seatRel('capital', 1); return null;
}
// L'arrêter avant l'heure : ceux qui ont investi sur cette promesse s'en souviennent
function incentStop(t, k) { const x = incentOf(t, k); if (!x) return 'Elle est déjà finie.'; x.end = state.day; x.cut = true; const n = incentFirms(t).length; if (n) { seatRel('capital', -3); state.smallFear = Math.max(state.smallFear || 0, state.day + 180); } addLog(`${INCENT.tools[k].name} : arrêtée avant l’heure pour le métier « ${FACILITIES[t].name.toLowerCase()} »${n ? '. Les investisseurs se méfient' : ''}.`); return null; }
const incentPay = (x, I, v, why) => { if (!(v > 0.5)) return; x.cash += v; txn(x, 'subs', v, '', 0, why); state.pendingSubsidies += v; I.spent += v; };
const incentTax = (x, t) => { const I = incentOf(x.type, 'tax'); if (!I || !(t > 0)) return 0; const v = t * INCENT.tools.tax.cut; I.spent += v; return v; }; // retiré de l'impôt du mois (firmsMonth)
function incentMonth() {
  for (const t in incents()) {
    const J = incentOf(t, 'jobs'), G = incentOf(t, 'gear'), B = incentOf(t, 'buy'), F = J || B ? incentFirms(t) : [], T = INCENT.tools;
    if (J) for (const x of F) incentPay(x, J, Math.max(0, bizMen(x) - (J.base[x.id] || 0)) * T.jobs.pay, 'prime à l’emploi');
    if (G) for (const p of state.projects) if (p.private && !p.gearPaid && p.status === 'done' && (p.endDay || 0) >= G.day && p.materials && p.materials.machines > 0) { const x = firmById(p.firmId); if (!x || x.closed || x.type !== t) continue; p.gearPaid = true; incentPay(x, G, machLow(p) * T.gear.share, 'prime à la machine'); }
    if (B) { let left = B.cap; const g = incentGood(t); for (const x of F) { const q = Math.min(left, Math.max(0, x.unsold[g] || 0)); if (!(q > 0.05) || !state.snd) continue; // la Société de distribution prend le bien à une part de son prix ; l'État paie le reste
        const pm = Math.min(B.price, marketPrice(g)) * INCENT.sndShare, n = Math.min(q, Math.max(0, state.snd.cash) / Math.max(1e-9, pm)); if (!(n > 0.05)) break; const v = n * pm; state.snd.cash -= v; state.snd.week.purchases += v; state.snd.cum.purchases += v; x.unsold[g] -= n; x.cash += v; txn(x, 'sale', v, g, n, 'achat garanti'); sndReceive(g, n, pm); sndCollect(siteOfFirm(x), g, n); incentPay(x, B, n * (B.price - pm), 'achat garanti'); left -= n; } }
    for (const k in incents()[t]) { const I = incents()[t][k]; if (I.end <= state.day && !I.said) { I.said = true; if (!I.cut) addLog(`${INCENT.tools[k].name} : fin pour le métier « ${FACILITIES[t].name.toLowerCase()} ». Elle a coûté ${fmt(Math.round(I.spent))}.`); } }
  }
}
// La Société vient chercher ce qu'elle possède sur un site (26 décembre 2026) : sa marchandise y restait, le site se croyait plein et arrêtait ses ouvriers. Chaque semaine, dès que le site est à moitié rempli
function sndClearSites() {
  if (!state.snd) return; const busy = {}; for (const f of state.facilities) if (!f.ruin) for (const g of siteGoods(f)) { const d = depotById(f.depotId); if (d && !d.warehouse && !d.demolished && !GOODS[g].well) (busy[d.id] = busy[d.id] || new Set()).add(g); }
  for (const id in busy) { const d = depotById(+id); if (siteStockTons(d) < siteStorageT(d) * PRODUCT.clear) continue; for (const g of busy[id]) { const q = Math.floor(Math.min(sndOwnAt(d, g) - (bourseHold.get(d.id + ':' + g) || 0), state.snd.stock[g] || 0)); if (q >= 1 && q * GOODS[g].tons >= 1) sndCollect(null, g, q, d); } }
}
function sndCollect(f, g, n, at = null) {
  const d = at || f && depotById(f.depotId); if (!d || d.warehouse || !(n > 0.05)) return; const t = n * GOODS[g].tons, W = warehouses().filter(w => whOwner(w) === 'snd' && capacityOf(w) - stockTons(w) > t), L = W.length ? W : warehouses().filter(w => capacityOf(w) - stockTons(w) > t); if (!L.length) return;
  addTransport(g, n, d.id, byDistanceFrom(d, L)[0].id);
}
// Un achat garanti est une demande sûre : ce que l'État prendrait encore, en valeur par mois (privateInvest)
const incentDemand = t => { const B = incentOf(t, 'buy'); return B ? Math.max(0, B.cap - goodMonth(incentGood(t)).prod) * B.price : 0; };
// Ce que les mesures changent au calcul d'un investisseur : la paie, le bâtiment, le prix de vente, et la marge qu'il exige
function incentView(t) { const J = incentOf(t, 'jobs'), G = incentOf(t, 'gear'), B = incentOf(t, 'buy'), X = incentOf(t, 'tax'), T = INCENT.tools; return { wage: J ? T.jobs.pay : 0, build: G ? 1 - T.gear.share * INCENT.gearWeight : 1, price: B ? B.price : 0, margin: X ? INCENT.taxMargin : 1 }; }

// ================= Les blocs de concession : l'État met un lot sur le marché, avec un cahier des charges =================
// state.blocs : { id, x, y, type, n (niveaux), jobs, next (l'usine d'aval), royalty, years, status, day, bids, firm, run, end } ; status : open, sign, start, run, late, lost, none, over
const blocs = () => state.blocs = state.blocs || [];
const blocLive = b => ['open', 'sign', 'start', 'run', 'late'].includes(b.status);
const blocAt = (c, t) => (state.blocs || []).find(b => b.x === c.x && b.y === c.y && b.type === t && blocLive(b)) || null;
const blocOfFirm = x => (state.blocs || []).find(b => b.firm === x.id && ['start', 'run', 'late'].includes(b.status)) || null;
const blocName = b => `${FACILITIES[b.type].name}, ${cityName(cellAt(b.x, b.y))}`;
const blocMay = t => privateTypes().includes(t) && (!MINE_ORE[t] || mineLawOk(t));
const blocJobs = (t, n) => Math.floor((FACILITIES[t].max.N || 0) * n * BLOC.jobShare);
const blocNext = t => BLOC.next[t] && privateTypes().includes(BLOC.next[t]) ? BLOC.next[t] : null;
// Où : pour une mine, les gisements libres ; ailleurs, les cases où le site a sa place, les plus proches d'un entrepôt
function blocCells(t) {
  if (MINE_ORE[t]) return state.cells.filter(c => c.found && MINE_OF[c.found] === t && depositFree(c) >= 1 && !blocAt(c, t)).sort((a, b) => depositLeft(b) - depositLeft(a)).slice(0, 8);
  const tpl = PROJECTS[facilityTemplate(t)], W = warehouses(); return state.cells.filter(c => isLandCell(c) && !blocAt(c, t) && !siteError(tpl, c)).map(c => ({ c, d: W.length ? Math.min(...W.map(w => cartDays(cellOf(w), c))) : 0 })).filter(x => isFinite(x.d)).sort((a, b) => a.d - b.d).slice(0, 8).map(x => x.c);
}
const blocMax = (t, c) => MINE_ORE[t] ? Math.min(BLOC.maxLevels, depositFree(c)) : BLOC.maxLevels;
// Ce qu'un niveau rapporte par mois sur cette case, à effectif plein, redevance payée
function blocGain(b) { const def = FACILITIES[b.type], c = cellAt(b.x, b.y), g = def.output, out = siteOutputMonth(def, def.max), W = [...warehouses(), portDepot()].filter(Boolean), haul = W.length ? Math.min(...W.map(w => landCost(g, c, w))) : 0; return blocSells(b, out) * (out * (marketPrice(g) * (1 - b.royalty) - haul - Object.entries(inputsOf(def)).reduce((t, [i, q]) => t + q * marketPrice(i), 0)) - Object.entries(def.max).reduce((t, [q, n]) => t + n * usualWage(q, c), 0)); }
// La part qu'il vendrait : ce qui manque au pays et ce que le dehors achète, face à ce que sortirait le lot (un tiers au moins)
const blocMiss = t => { const g = incentGood(t), o = goodOutlook(g); return Math.max(0, goodNeed(g).need - o.cap) + chainBuyers(g).filter(x => x.open).reduce((s, x) => s + x.max, 0) * 0.5; };
const blocSells = (b, out) => clamp(blocMiss(b.type) / Math.max(1e-9, out * (b.n || 1)), 0.33, 1);
const blocBuild = b => buildCost(typeCost(facilityTemplate(b.type)));
function blocOpen(o) {
  const c = cellAt(o.x, o.y), t = o.type, n = Math.floor(o.n); if (!c || !BLOC.types.includes(t)) return 'Ce lot n’existe pas.'; if (!blocMay(t)) return 'La loi réserve ce métier à l’État.';
  if (!(n >= 1) || n > blocMax(t, c)) return `Ce lot porte de 1 à ${fmt(blocMax(t, c))} niveaux.`; if (blocAt(c, t)) return 'Un lot est déjà ouvert ici.'; if (!MINE_ORE[t]) { const e = siteError(PROJECTS[facilityTemplate(t)], c); if (e) return e; }
  if (blocs().filter(b => b.status === 'open').length >= BLOC.maxOpen) return `Il y a déjà ${fmt(BLOC.maxOpen)} lots à prendre : attendez les réponses.`;
  const b = { id: state.nextId++, x: c.x, y: c.y, type: t, n, royalty: o.royalty, years: o.years, jobs: o.jobs ? blocJobs(t, n) : 0, next: o.next ? blocNext(t) : null, status: 'open', day: state.day, bids: [] };
  if (MINE_ORE[t]) b.grant = grantNew(t, c, n, { royalty: b.royalty, years: b.years, bloc: b.id, status: 'held' }).id; blocs().unshift(b); if (blocs().length > 60) blocs().length = 60;
  recordChoice('Économie', `lot en concession : ${blocName(b).toLowerCase()}`, `${fmt(n)} niveaux, ${fmt(b.years)} ans`); addLog(`Concession : l’État met sur le marché le lot « ${blocName(b)} », ${fmt(n)} niveaux. Réponses dans ${fmt(BLOC.weeks)} semaines.`); return null;
}
function blocDrop(b, status, why) { b.status = status; b.why = why; if (b.grant) { const g = grantById(b.grant); if (g && !g.firm) state.grants = grants().filter(x => x !== g); } addLog(`Lot « ${blocName(b)} » : ${why}.`); }
// Les offres : ce que le lot rapporterait, moins le poids du cahier des charges. Chaque groupe y met une prime, versée le jour de la signature
function blocBids(b) {
  const gain = blocGain(b), year = gain * 12 * b.n, need = blocBuild(b) * 1.15 * PATRONS.ownShare, load = 1 - (b.jobs ? BLOC.weight.jobs : 0) - (b.next ? BLOC.weight.next : 0), c = cellAt(b.x, b.y), out = []; if (!(gain > 0)) return out;
  const rnd = id => makeRng(state.seed * 97 + b.id * 31 + id * 13)(), offer = (k, r, cash) => Math.max(0, Math.round(Math.min(year * BLOC.prime * k * load * (0.7 + 0.6 * r), Math.max(0, cash)) / 10) * 10);
  for (const p of patrons()) { if (p.atelier || p.country || p.admin || groupCash(p) < need || mgmtRoom(p) <= 0 || !canStart(p, b.type)) continue; const s = siteTaste(p, b.type, c); if (s > 0) out.push({ p: p.id, name: grpName(p), prime: offer(0.6 + s * 0.15, rnd(p.id), (groupCash(p) - need) * 0.5) }); }
  if (ownLaw('etrangers') !== 'ferme') PATRONS.foreign.countries.forEach((k, i) => { if (relationOf(k) >= PATRONS.foreign.rel && rnd(900 + i) < BLOC.abroad) out.push({ c: k, name: `Un groupe ${affDe(MARKETS[k].name)}`, prime: offer(0.9 * ((PATRONS.foreign.rich || {})[k] ? 1.4 : 1), rnd(950 + i), Infinity) }); });
  out.sort((x, y) => y.prime - x.prime).splice(3); if (state.debt.reserve > blocBuild(b) * 2) out.push({ name: 'Un nouvel entrepreneur du pays', prime: 0 }); return out; // toujours là, sans prime, quand l'Épargne peut le suivre
}
function blocSign(id, i) {
  const b = blocs().find(z => z.id === id), o = b && b.status === 'sign' && b.bids[i]; if (!o) return 'Cette offre n’est plus là.'; const c = cellAt(b.x, b.y), g = b.grant ? grantById(b.grant) : null; if (g) { g.status = 'start'; g.offered = true; g.day = state.day; if (o.c) g.country = o.c; }
  b.win = i; const who = { grant: b.grant || undefined, bloc: b.id }, e = siteError(PROJECTS[facilityTemplate(b.type)], c, who); if (e) { blocDrop(b, 'none', e); return e; }
  if (!queuePrivateFinance({ kind: 'new', type: b.type, x: b.x, y: b.y, bloc: b.id, ...(b.grant ? { grant: b.grant } : {}), ...(o.p ? { patron: o.p } : {}), ...(o.c ? { abroad: o.c } : {}) })) return 'Un dossier semblable attend déjà.';
  if (o.p) for (const z of blocs()) if (z !== b && z.status === 'sign') { z.bids = z.bids.filter(y => y.p !== o.p); if (!z.bids.length) blocDrop(z, 'none', 'le seul candidat a pris un autre lot'); } // un chantier à la fois
  b.status = 'start'; b.run = state.day; b.end = state.day + Math.round(b.years * 365.25); if (g) g.end = b.end; recordChoice('Économie', `concession signée : ${blocName(b).toLowerCase()}`, o.name); addLog(`Concession signée : « ${blocName(b)} » va à ${lowerFirst(o.name)}${o.prime ? `, pour une prime de ${fmt(o.prime)}` : ''}.`); return null;
}
// Le financement a répondu (processPrivateFinanceQueue) : la société naît et paie sa prime, ou le lot revient sur le marché
function blocFunded(q, firm) {
  const b = blocs().find(z => z.id === q.bloc); if (!b) return; b.firm = firm.id; const o = b.bids[b.win] || {}, p = patronById(firm.boss); let v = o.prime || 0; if (!v) return;
  if (o.c) { flow('goldIn', v); extIn('investment', v); rivalChill(o.c, v); } else { const T = p ? takeOwn(p, v) : { got: 0 }; v = T.got; } if (v > 0) { flow('stateSales', v); b.paid = v; }
}
function blocRefused(q, why) { const b = blocs().find(z => z.id === q.bloc); if (b && b.status === 'start') { if (b.grant) { const g = grantById(b.grant); if (g) { g.status = 'held'; delete g.country; } } b.bids.splice(b.win, 1); delete b.win; if (b.bids.length) { b.status = 'sign'; b.day = state.day; addLog(`Lot « ${blocName(b)} » : le gagnant renonce (${why}). Les autres offres tiennent toujours.`); } else blocDrop(b, 'none', `le gagnant renonce, ${why}`); } }
// Où en est le cahier des charges : [ce qui est dû, fait, à faire, avant le]
function blocDuty(b) {
  const x = firmById(b.firm), f = x && siteOfFirm(x), d = n => (b.run || b.day) + Math.round(n * 365.25), group = x ? firmsOf(patronById(x.boss) || { id: -1 }) : [], R = regionOf(cellAt(b.x, b.y));
  return [{ k: 'open', name: 'Ouvrir le site', have: f ? 1 : 0, need: 1, due: d(BLOC.due.open) }, { k: 'levels', name: 'Niveaux ouverts', have: f ? f.level || 1 : 0, need: b.n, due: d(BLOC.due.levels) }, ...(b.jobs ? [{ k: 'jobs', name: 'Emplois', have: x ? bizMen(x) : 0, need: b.jobs, due: d(BLOC.due.levels) }] : []), ...(b.next ? [{ k: 'next', name: `${FACILITIES[b.next].name} dans la région`, have: group.some(z => { const s = siteOfFirm(z); return z.type === b.next && s && regionOf(cellOf(s)) === R; }) ? 1 : 0, need: 1, due: d(BLOC.due.next) }] : [])];
}
const blocMissed = b => blocDuty(b).filter(z => z.have < z.need && state.day > Math.max(z.due, b.grace || 0));
function blocsWeek() {
  for (const b of blocs().slice()) {
    if (b.status === 'open' && state.day - b.day >= BLOC.weeks * 7) { b.bids = blocBids(b); if (!b.bids.length) { blocDrop(b, 'none', 'personne n’a répondu : ce lot ne rapporterait rien aujourd’hui'); continue; } b.status = 'sign'; b.day = state.day; }
    else if (b.status === 'sign' && state.day - b.day > BLOC.signDays) blocDrop(b, 'none', 'resté sans signature');
    else if (['start', 'run', 'late'].includes(b.status)) {
      const x = firmById(b.firm); if (b.firm && (!x || x.closed)) { blocDrop(b, 'lost', 'sa société a fermé'); continue; } const f = x && siteOfFirm(x); if (f && b.status === 'start') b.status = 'run';
      if (b.status === 'run' && !MINE_ORE[b.type] && b.end && state.day >= b.end) { b.end += GRANT.more; addLog(`Concession « ${blocName(b)} » : sans réponse, elle court un an de plus.`); continue; }
      if (b.status !== 'late' && blocMissed(b).length) { b.status = 'late'; b.lateDay = state.day; }
    }
  }
}
// Il tient ses promesses de lui-même : un niveau de plus quand il en a les moyens, l'usine d'aval la troisième année
function blocsMonth() {
  for (const b of blocs()) {
    if (!['run', 'late'].includes(b.status)) continue; const x = firmById(b.firm), f = x && siteOfFirm(x), p = x && patronById(x.boss); if (!f || !p) continue; if (b.jobs) for (const q in FACILITIES[f.type].max) f.wanted[q] = maxOf(f, q);
    const busy = state.projects.some(z => z.firmId === x.id && ['active', 'queued'].includes(z.status)) || (state.privateFinanceQueue || []).some(q => q.firmId === x.id || q.patron === p.id);
    if (busy) continue; if ((f.level || 1) < b.n && (f.level || 1) < siteMaxLevel(f)) { queuePrivateFinance({ kind: 'expansion', type: x.type, facilityId: f.id, firmId: x.id }); continue; }
    if (b.next && state.day - b.run > BLOC.nextFrom * 365 && blocDuty(b).some(z => z.k === 'next' && z.have < 1)) { const tpl = PROJECTS[facilityTemplate(b.next)], R = regionOf(cellAt(b.x, b.y)), c = state.cells.filter(z => isLandCell(z) && regionOf(z) === R && !siteError(tpl, z)).sort((m, n) => cartDays(cellOf(f), m) - cartDays(cellOf(f), n))[0]; if (c && !(p.nextBloc > state.day)) { p.nextBloc = state.day + 180; queuePrivateFinance({ kind: 'new', type: b.next, x: c.x, y: c.y, patron: p.id }); } }
  }
}
// Il n'a pas tenu : un délai contre une amende, ou l'État reprend le lot et paie les installations
function blocGrace(id) { const b = blocs().find(z => z.id === id); if (!b || b.status !== 'late') return 'Ce lot est à jour.'; const x = firmById(b.firm), v = x ? Math.min(Math.max(0, x.cash), blocFine(b)) : 0; if (v > 0) { x.cash -= v; txn(x, 'penalties', -v, '', 0, 'Trésor'); flow('stateSales', v); } b.grace = state.day + 365; b.status = x && siteOfFirm(x) ? 'run' : 'start'; b.fines = (b.fines || 0) + v; addLog(`Lot « ${blocName(b)} » : un an de plus${v ? `, contre une amende de ${fmt(Math.round(v))}` : ''}.`); return null; }
const blocFine = b => Math.round(blocBuild(b) * BLOC.fine * Math.max(1, blocMissed(b).length));
function blocTake(id) {
  const b = blocs().find(z => z.id === id); if (!b || b.status !== 'late') return 'Ce lot est à jour.'; const x = firmById(b.firm), f = x && siteOfFirm(x);
  if (f) { if (takeoverPrice(f) * 1.5 > spendableCapital()) return NO_CAPITAL; liquidateFirm(x, true); const e = takeOverPublic(f); if (e) return e; delete f.grant; } if (b.grant) state.grants = grants().filter(g => g.id !== b.grant);
  b.status = 'lost'; b.why = 'l’État l’a repris'; seatRel('capital', -2); addLog(`Lot « ${blocName(b)} » : les promesses n’ont pas été tenues, l’État le reprend${f ? ' et paie les installations' : ''}.`); return null;
}
Object.assign(AFFAIRS, {
  blocSign: {
    subject: 'trade', ministry: 'economy', sort: () => 'pros',
    check() { return (state.blocs || []).filter(b => b.status === 'sign' && b.bids.length).map(b => ({ key: `bloc:${b.id}:${b.bids.length}`, prio: 74, v: b.bids.length, d: { id: b.id, w: blocName(b), n: b.bids.length > 1 ? `${fmt(b.bids.length)} groupes répondent` : 'un seul groupe répond' } })); },
    title: a => `Un lot à concéder : ${a.d.w}`,
    open: ['{n} pour le lot « {w} ».'],
    cause: a => { const b = blocs().find(z => z.id === a.d.id); return b ? `Le cahier des charges est le même pour tous : ${fmt(b.n)} niveaux ouverts en ${fmt(BLOC.due.levels)} ans${b.jobs ? `, ${fmtP(b.jobs)} emplois` : ''}${b.next ? `, une ${FACILITIES[b.next].name.toLowerCase()} dans la région en ${fmt(BLOC.due.next)} ans` : ''}, et ${fmt(b.royalty * 100)} % des ventes à l’État pendant ${fmt(b.years)} ans.` : 'Ce lot n’est plus à prendre.'; },
    after: () => [['S’il ne tient pas', 'une amende et un an de plus, ou l’État reprend le lot']],
    options(a) { const b = blocs().find(z => z.id === a.d.id); if (!b || b.status !== 'sign') return []; return [...b.bids.map((o, i) => ({ id: 'b:' + i, x: 'bloc', on: i === 0, label: o.name, when: 'Il monte son financement en un mois', text: `${o.prime ? `Prime de ${fmt(o.prime)} à la signature.` : 'Aucune prime.'}${o.c ? ` L’argent vient du dehors.${rivalSay(o.c)}` : ''}`, run: () => blocSign(b.id, i) })), { id: 'no', x: 'bloc', label: 'Retirer le lot', when: 'Tout de suite', text: 'Il redevient libre.', run: () => { blocDrop(b, 'none', 'retiré par l’État'); return null; } }]; },
  },
  blocEnd: { // la fin d'un lot qui n'est pas une mine : les mêmes issues (sim_participations.js)
    subject: 'trade', ministry: 'economy', sort: () => 'pros',
    check() { return (state.blocs || []).filter(b => ['run', 'late'].includes(b.status) && !MINE_ORE[b.type] && b.end && b.end - state.day < GRANT.warnDays && firmById(b.firm)).map(b => ({ key: `blocEnd:${b.id}:${b.end}`, prio: 60, v: b.n, d: { id: b.id, w: blocName(b), who: firmById(b.firm).name, day: shortDate(b.end) } })); },
    title: a => `La concession prend fin : ${a.d.w}`,
    open: ['la concession « {w} » s’arrête le {day}. {who} demande la suite.', '{who} tient le lot « {w} » jusqu’au {day}, et veut savoir ce que nous ferons ensuite.'],
    cause: () => 'La société a bâti le site avec son argent ; le droit de l’exploiter est à l’État.',
    after: () => [['Sans réponse', 'elle court un an de plus']],
    options: a => rightsOptions(a.d.id),
  },
  blocLate: {
    subject: 'trade', ministry: 'economy', sort: () => 'urgent',
    check() { return (state.blocs || []).filter(b => b.status === 'late').map(b => ({ key: `blocLate:${b.id}:${b.lateDay}`, prio: 70, v: 1, d: { id: b.id, w: blocName(b), m: affList(blocMissed(b).map(z => `${z.name.toLowerCase()} : ${fmtP(z.have)} sur ${fmtP(z.need)}`)) } })); },
    title: a => `Un lot en retard : ${a.d.w}`,
    open: ['le titulaire du lot « {w} » n’a pas tenu ses promesses. {m}.'],
    cause: () => 'Le cahier des charges qu’il a signé donnait une date à chaque promesse.',
    after: () => [['Les autres titulaires', 'ils regardent ce que vous faites de celui-ci']],
    options(a) { const b = blocs().find(z => z.id === a.d.id); if (!b || b.status !== 'late') return []; const x = firmById(b.firm), f = x && siteOfFirm(x); return [{ id: 'grace', x: 'bloc', on: true, label: 'Un an de plus', when: 'Tout de suite', text: `Contre une amende de ${fmt(blocFine(b))}, dans la limite de sa caisse.`, run: () => blocGrace(b.id) }, { id: 'take', x: 'bloc', label: 'Reprendre le lot', when: 'Tout de suite', text: f ? `L’État paie ses installations, ${fmt(Math.round(takeoverPrice(f)))}, et tient le site.` : 'Rien n’est bâti : le lot redevient libre.', run: () => blocTake(b.id) }]; },
  },
});
