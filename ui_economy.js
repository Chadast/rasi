'use strict';
// Rasi – interface : Économie (structure des coûts, logement, commission, synthèses de l'industrie, des mines et de l'économie).

// ---------- Économie › Production et prix › Structure des coûts (remplace « Coûts de production comparés ») ----------
// Pour chaque produit de l'économie : 1) son coût théorique (un site type à son effectif de départ, aux rendements du moment,
// améliorations au point comprises : main-d'œuvre par compétence, intrants chacun à son propre coût théorique quand sa filière existe,
// usure des outils, transport jusqu'au lieu choisi) ; 2) son prix réel s'il est fabriqué à Rasi (prix intérieur, coût de revient
// moyen sur 8 semaines, marge, sites) ; 3) la comparaison internationale (prix mondial, parité import au port et rendue au lieu,
// prix d'un acheteur connu). Le prix d'un pays précis reste caché tant qu'une mission, une étude, une offre ou un contrat ne l'a pas dit.
const LAND_RATE = 0.7; // transport terrestre de référence : par tonne et par km
const kmCells = (a, b) => { const d = travelDays(a, b); return isFinite(d) ? d * WALK_KM_PER_DAY : null; };
// Le nord : le poste frontière s'il existe, sinon la case de terre la plus au nord sur l'axe du col
function northCell() {
  if (borderDepot()) return cellOf(borderDepot());
  return state.cells.filter(c => isLandCell(c) && isFinite(travelDays(homeCell(), c))).sort((a, b) => a.y - b.y || Math.abs(a.x - state.landing.x) - Math.abs(b.x - state.landing.x))[0];
}
const COST_PLACES = { port: 'au port d’arrivée', north: 'au nord', cell: 'sur la case choisie' };
function costPlace() {
  const k = ui.costPlace || 'port', sel = typeof selected !== 'undefined' && selected && isLandCell(selected) ? selected : null;
  if (k === 'north') return { key: k, cell: northCell(), name: 'au nord' };
  if (k === 'cell' && sel) return { key: k, cell: sel, name: `${atCell(sel)}` };
  return { key: 'port', cell: cellOf(portDepot()), name: 'au port d’arrivée', missing: k === 'cell' };
}
const PRODUCER_OF = {};
const producerType = g => PRODUCER_OF[g] || (PRODUCER_OF[g] = Object.keys(FACILITIES).find(k => FACILITIES[k].output === g));
// Coût théorique d'une unité, sans transport : main-d'œuvre, usure des outils, intrants (null si aucun site ne le produit)
// has : les améliorations comptées (celles au point, par défaut) ; cheap : un intrant se compte au moins cher de sa fabrication et de l'import
function theoCost(g, seen = new Set(), has = techDone, cheap = false) {
  const type = producerType(g);
  if (!type || seen.has(g)) return null;
  seen.add(g);
  const def = FACILITIES[type];
  const fx = techEffects({ techs: Object.fromEntries(Object.keys(TECHS).filter(k => TECHS[k].type === type && has(k)).map(k => [k, { practice: 1 }])) });
  const out = siteOutputMonth(def) * fx.output;
  if (!(out > 0)) return null;
  const labor = {};
  for (const [q, n] of Object.entries(def.start)) if (n) labor[q] = n * WAGES[q] / out;
  const crew = Object.values(def.start).reduce((t, n) => t + n, 0);
  const tools = crew * toolWear() * marketPrice('tools') / out;
  const inputs = {};
  for (const [gi, per] of Object.entries(inputsOf(def))) {
    const sub = theoCost(gi, new Set(seen), has, cheap), qty = per * (fx.inputs[gi] || 1);
    inputs[gi] = { qty, unit: !sub ? marketPrice(gi) : cheap && !GOODS[gi].localOnly && !GOODS[gi].exportOnly ? Math.min(sub.total, importParity(gi)) : sub.total, own: !!sub };
  }
  const laborT = Object.values(labor).reduce((t, v) => t + v, 0), inputsT = Object.values(inputs).reduce((t, x) => t + x.qty * x.unit, 0);
  return { type, labor, laborT, tools, inputs, inputsT, total: laborT + tools + inputsT, techs: Object.keys(TECHS).filter(k => TECHS[k].type === type && has(k)) };
}
// Fabriquer ce qu'on importe (24 décembre 2026) : les améliorations qui manquent, dans tous les arbres de la chaîne, pour qu'un bien fait ici coûte moins que l'import.
// On prend à chaque pas celle qui baisse le plus le coût pour son prix, avec ce qu'elle attend elle-même ; null si le bien est déjà rentable, ou ne s'importe pas
const chainTypes = (g, seen = new Set()) => { const t = producerType(g); if (!t || seen.has(t)) return seen; seen.add(t); for (const gi in inputsOf(FACILITIES[t])) chainTypes(gi, seen); return seen; };
function techNeeds(k, have, out = []) { // une amélioration et tout ce qu'elle attend, dans l'ordre
  if (have.has(k) || out.includes(k)) return out;
  const T = TECHS[k], tree = TECHS_OF_TREE[T.tree] || [];
  for (const j of tree) if (TECHS[j].stage < T.stage) techNeeds(j, have, out);
  for (const j of T.requires || []) techNeeds(j, have, out);
  for (const l of RESEARCH_LINKS) if (l.blocking && l.from === T.tree) for (const j of TECHS_OF_TREE[l.to] || []) if (TECHS[j].stage <= l.stage) techNeeds(j, have, out);
  if (!out.includes(k)) out.push(k); return out;
}
let substCache = null;
function substitutions() {
  const key = state.day + '|' + Object.keys(TECHS).filter(techDone).length; if (substCache && substCache.key === key && substCache.st === state) return substCache.L;
  const L = [];
  for (const g in GOODS) {
    if (GOODS[g].localOnly || GOODS[g].exportOnly || !producerType(g)) continue;
    const parity = importParity(g), C = theoCost(g, new Set(), techDone, true); if (!C || !(parity > 0) || C.total <= parity) continue;
    const types = chainTypes(g), have = new Set(Object.keys(TECHS).filter(techDone)), path = []; let cost = C.total;
    while (cost > parity && path.length < 60) {
      let best = null;
      for (const k in TECHS) { if (have.has(k) || !types.has(TECHS[k].type)) continue;
        const N = techNeeds(k, have), h = new Set([...have, ...N]), c = theoCost(g, new Set(), j => h.has(j), true).total, v = (cost - c) / N.reduce((t, j) => t + TECHS[j].effort, 0);
        if (c < cost - 1e-6 && (!best || v > best.v)) best = { v, N, c }; }
      if (!best) break;
      for (const j of best.N) { have.add(j); path.push(j); } cost = best.c;
    }
    const B = goodNeed(g); L.push({ g, cost: C.total, parity, path, end: cost, ok: cost <= parity, imp: B.imp, need: B.need, sites: state.facilities.some(f => !f.ruin && f.type === C.type) });
  }
  substCache = { key, st: state, L }; return L;
}
// D'où part le produit : le site du pays le plus proche du lieu ; sans site, le gisement confirmé le plus proche ; sinon sur place
function costSource(g, place) {
  const type = producerType(g), sites = state.facilities.filter(f => f.type === type && !f.ruin);
  const near = xs => xs.map(c => ({ c, d: travelDays(c, place) })).filter(x => isFinite(x.d)).sort((a, b) => a.d - b.d)[0];
  const s = near(sites.map(cellOf));
  if (s) return { cell: s.c, how: `site ${dePlace(s.c)}` };
  const dep = (PROJECTS[facilityTemplate(type)] || {}).site;
  if (DEPOSITS[dep]) { const d = near(state.cells.filter(c => c.found === dep)); return d ? { cell: d.c, how: `gisement ${dePlace(d.c)}` } : { cell: null, how: 'aucun gisement confirmé' }; }
  return { cell: place, how: 'site supposé sur place' };
}
// Les prix d'achat connus d'un bien (départ Rasi), pays par pays : contrats, lignes d'accords, offres, dossiers de marché
function knownBuyerPrices(g) {
  const out = [];
  for (const c of state.contracts || []) if (c.good === g && c.endDay > state.day) out.push({ country: c.partner, price: c.price, from: 'contrat' });
  for (const a of state.agreements || []) if (a.endDay > state.day) for (const l of a.lines || []) if (l.good === g && l.side === 'buy' && l.price) out.push({ country: a.country, price: l.price, from: 'accord' });
  for (const o of state.offers || []) if (o.good === g && o.kind === 'buyer' && o.price) out.push({ country: o.country, price: o.price, from: 'offre' });
  for (const [c, f] of Object.entries(state.marketFiles || {})) for (const b of f.buys || []) if (b.good === g) out.push({ country: c, price: b.price[1], low: b.price[0], from: 'étude de marché' });
  return out.sort((a, b) => b.price - a.price);
}
// Lot R14a, « Chercher des acheteurs » (Bilan par bien) : les pays dont le dossier de marché achète ce bien, au volume du surplus mensuel
// et au prix le plus haut des dossiers connus (source « étude de marché »), du pays le plus offrant au moins offrant
function buyerSearchPlan(g) {
  const surplus = netSurplus(g), buyers = knownBuyerPrices(g).filter(b => b.from === 'étude de marché' && MISSIONS[b.country]);
  return { surplus, monthly: Math.floor(surplus), price: buyers.length ? buyers[0].price : 0, countries: buyers.map(b => b.country) };
}
function seekBuyers(g) {
  const P = buyerSearchPlan(g);
  if (P.monthly < 1) return 'Pas de surplus à vendre ce mois-ci.';
  if (!P.countries.length) { // aucun dossier de marché n'achète ce bien : une étude de marché d'abord
    ui.mission.kind = 'study';
    if (ministryShown('foreign')) { ui.project = null; ui.enterprise = null; ui.cellView = null; ui.bureau = 'foreign'; ui.tab = 0; ui.portfolio = ui.portfolio || {}; ui.portfolio.foreign = 'foreign'; ui.secs.foreign = 'Missions'; ui.subs = ui.subs || {}; ui.subs['foreign|Missions'] = 'Préparer une mission'; }
    return 'Aucun pays connu n’achète ' + GOODS[g].name.toLowerCase() + ' : lancez une étude de marché (Relations extérieures › Missions).';
  }
  const sent = [], stayed = [];
  for (const c of P.countries) {
    const why = launchMission(c, { kind: 'sell', good: g, monthly: P.monthly, price: Math.round(P.price) });
    (why ? stayed : sent).push(why ? { c, why } : c);
  }
  return `Missions de vente de ${cargo(g, P.monthly)} par mois à ${fmt(P.price)} : ${sent.length ? 'envoyées vers ' + sent.map(c => MARKETS[c].name).join(', ') : 'aucune ne part'}`
    + (stayed.length ? ` ; ne partent pas : ${stayed.map(x => MARKETS[x.c].name).join(', ')} (${stayed[0].why})` : '') + '.';
}
function costStructure() {
  const P = costPlace(), port = cellOf(portDepot());
  const kmPortPlace = kmCells(port, P.cell) ?? 0;
  const rows = [];
  for (const ptype of Object.keys(GDP_PRODUCT_TYPES)) for (const type of GDP_PRODUCT_TYPES[ptype].sites || []) {
    const g = FACILITIES[type].output;
    if (!GOODS[g] || rows.some(r => r.g === g)) continue;
    const T = theoCost(g), src = costSource(g, P.cell), t = GOODS[g].tons;
    const km = src.cell ? kmCells(src.cell, P.cell) : null, kmPort = src.cell ? kmCells(src.cell, port) : null;
    const transport = km === null ? null : t * km * LAND_RATE;
    const sites = state.facilities.filter(f => f.type === type && !f.ruin).length;
    const real = sites ? { price: marketPrice(g), unit: avgUnitCost(g), sites } : null;
    const world = GOODS[g].importPrice, imports = !GOODS[g].localOnly && !GOODS[g].exportOnly;
    const parityPort = imports ? importParity(g) : null, parityPlace = imports ? parityPort + t * kmPortPlace * LAND_RATE : null;
    const buyers = knownBuyerPrices(g), best = buyers[0] || null;
    const atPlace = T && transport !== null ? T.total + transport : null, atPort = T && kmPort !== null ? T.total + t * kmPort * LAND_RATE : null;
    const cheaper = atPlace !== null && parityPlace !== null && atPlace < parityPlace;
    const exportable = atPort !== null && best && best.price > atPort;
    const verdict = cheaper && exportable ? 'moins cher que l’import, exportable' : cheaper ? 'moins cher que l’import' : exportable ? 'exportable'
      : atPlace === null ? (src.cell ? 'non chiffré' : 'pas de gisement connu') : !imports && !best ? (GOODS[g].exportOnly ? 'aucun acheteur connu' : 'ne s’importe pas ; aucun acheteur connu') : 'ni l’un ni l’autre';
    rows.push({ ptype, type, g, T, src, km, transport, atPlace, atPort, real, world, imports, parityPort, parityPlace, buyers, best, cheaper, exportable, verdict });
  }
  return { place: P, rows };
}
// ---------- Économie › Production et prix › Chaîne de prix (lot R10) ----------
// De l'étranger au ménage, pour chaque bien produit à Rasi : prix mondial, fret, douane, parité au port ; prix intérieur ; ce que coûte
// une unité aux producteurs (sur 8 semaines, site par site) et la marge ; ce que paie le commerçant et ce que paie le ménage.
// Rien n'est décidé ici : la page lit ce que le jeu fait.
// Parts du coût d'une unité : le coût variable (une tonne de plus) et ce qui s'y ajoute pour le coût complet
const COST_VARIABLE = [['wages', 'salaires'], ['inputs', 'intrants'], ['transport', 'transport'], ['wear', 'outils']], COST_FIXED = [['idle', 'salaires sans travail'], ['amort', 'amortissement']];
// De l'étranger au ménage, pour un bien : les maillons connus du jeu
function priceChainRow(g) {
  const price = marketPrice(g), world = GOODS[g].importPrice;
  let parts = null;
  if (!GOODS[g].localOnly && !GOODS[g].exportOnly) {
    const b = bestRoute(g);
    if (b) {
      const cif = cifAt(b.route, g, b.port || state.port), duty = cif * customsFor(b.route, g);
      parts = { route: b.route, world, freight: cif - world, duty, land: b.cost - cif - duty, parity: b.cost };
    }
  }
  const sums = state.facilities.filter(f => !f.ruin && siteGood(f) === g).map(f => ({ f, s: siteCostSummary(f) })).filter(x => x.s);
  const out = sums.reduce((a, x) => a + x.s.out, 0), per = k => out > 1e-6 ? sums.reduce((a, x) => a + x.s.cost[k], 0) / out : null;
  const unit = Object.fromEntries([...COST_VARIABLE, ...COST_FIXED].map(([k]) => [k, per(k)]));
  const variable = out > 1e-6 ? COST_VARIABLE.reduce((a, [k]) => a + unit[k], 0) : null, cost = variable === null ? null : variable + unit.idle + unit.amort;
  const ms = (state.merchants || []).filter(x => (x.stock[g] || 0) > 1e-6 && x.price[g]), w = ms.reduce((a, x) => a + x.stock[g], 0);
  const trader = w > 0 ? { buys: ms.reduce((a, x) => a + (x.cost[g] || 0) * x.stock[g], 0) / w, asks: ms.reduce((a, x) => a + x.price[g] * x.stock[g], 0) / w } : null;
  return { g, price, parts, sites: sums, variable, cost, unit, marginVariable: variable === null ? null : price - variable, margin: cost === null ? null : price - cost, trader, household: marketRetail(g) };
}
const hintsText = c => Object.entries(c.hints || {}).sort((a, b) => hintRank[b[1]] - hintRank[a[1]]).map(([t, l]) => `${DEPOSITS[t].toLowerCase()} ${HINT_NAMES[l]}`).join(', ');

// Logement (Intérieur) : une vue de statistiques, du pays aux districts, puis aux cases. On agit à l'Office du logement.
function housingStatsHtml() {
  const hs = housingState(), W = state.housingWk || {}, M = state.lastHousingMonth || state.housingMonth || {}, all = state.cells.filter(c => isLandCell(c) && (c.pop >= 1 || placesAt(c) >= 1)), dk = c => { const d = districtOf(c); return d ? String(d.id) : '0'; }, by = {}; for (const c of all) (by[dk(c)] = by[dk(c)] || []).push(c);
  const sum = (L, f) => L.reduce((t, c) => t + f(c), 0), dur = c => (state.placesDurable || {})[idx(c.x, c.y)] || 0, keys = Object.keys(by).sort((a, b) => sum(by[b], c => c.pop) - sum(by[a], c => c.pop)), cur = keys.includes(String(ui.hsDist)) ? String(ui.hsDist) : keys[0], nm = k => k === '0' ? 'Hors district' : dTitle(districtById(Number(k)));
  const bt = Object.values(state.places || {}).reduce((t, n) => t + n, 0), bd = Object.values(state.placesDurable || {}).reduce((t, n) => t + n, 0);
  const h = finTile([['Sans logement', hs.total >= 1 ? fmtP(hs.total) : 'personne', hs.total >= 1 ? 'neg' : ''], ['Places bâties', eN(bt)], ['Dont en briques', bt > 0 ? `${fmtP(bd / bt * 100)} %` : '—'], ['Bâties le mois dernier', eN(M.built)], ['Une place en bois coûte', eN(placeCost())]]);
  if (!keys.length) return h + note('Personne n’habite encore le pays.');
  const free = c => Math.max(0, lotsAt(c) - placesAt(c)), t = `<h3>Par district</h3><table class="grid even free"><tr><th>District</th><th>Habitants</th><th>Places</th><th>En briques</th><th>Sans logement</th><th>Lots libres</th></tr>${keys.map(k => { const L = by[k], p = sum(L, placesAt), no = sum(L, dNoRoof); return `<tr class="fold-head${k === cur ? ' open' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="hsDist" data-v="${k}">${esc(nm(k))}</a></td><td>${fmtP(sum(L, c => c.pop))}</td><td>${eN(p)}</td><td>${p > 0 ? `${fmtP(sum(L, dur) / p * 100)} %` : '—'}</td><td class="${no >= 1 ? 'neg' : ''}">${no >= 1 ? fmtP(no) : '—'}</td><td>${eN(sum(L, free))}</td></tr>`; }).join('')}</table>`;
  const why = [W.why && W.why.split(' : ')[0], W.durableShort && 'les briques, les planches ou le calcaire manquent'].filter(Boolean), more = `<h3>Ce qui se bâtit</h3><table>${row('Le mois dernier', `${eN(M.built)} places par les familles, pour ${eN(M.cost)}`)}${row('Refaites par mois', `${eN((W.upkeep || 0) * WEEKS_PER_MONTH)} places`)}${why.length ? row('Ce qui les freine', `<span class="warn">${why.join(' ; ')}</span>`) : ''}${row('L’État', goBtn('Office du logement', 'interior', 'Office du logement'))}</table>`;
  const C = by[cur].slice().sort((a, b) => dNoRoof(b) - dNoRoof(a) || b.pop - a.pop), r = `<h3>${esc(nm(cur))}, case par case</h3><table class="grid even free" data-limit="14"><tr><th>Case</th><th>Ce qu’il y a</th><th>Habitants</th><th>Places</th><th>Sans logement</th><th>Lots libres</th></tr>${C.map(c => `<tr><td>${cityName(c)}</td><td>${isCapital(c) ? 'capitale' : townsAt(c).length ? townsText(c) : c.hamlet ? 'hameau' : 'campement'}</td><td>${fmtP(c.pop)}</td><td>${eN(placesAt(c))}</td><td class="${dNoRoof(c) >= 1 ? 'neg' : ''}">${dNoRoof(c) >= 1 ? fmtP(dNoRoof(c)) : '—'}</td><td>${free(c) >= 1 ? eN(free(c)) : '—'}</td></tr>`).join('')}</table>`;
  return h + finSplit(t + more, r, 'half');
}

// Commission de tutelle : les cinq axes d'aujourd'hui, les cinq membres et leur dernier vote, les demandes en cours, les faits de l'année
function commissionSummary() {
  const T = tutorState(), y = tutorYear(), A = tutorAxes(), o = T.opinions[0], tag = v => `<b class="${tutorMark(v)[1]}">${tutorMark(v)[0]}</b>`, past = state.day >= tutorDate(TUTOR.meet), next = Math.max(TUTOR.first, past ? y + 1 : y);
  let html = kpis([['Dernier avis', o ? `${paraUp(TUTOR.words[o.verdict])} <small>${o.year}</small>` : 'aucun encore', o ? { favorable: 'pos', defavorable: 'neg' }[o.verdict] || '' : ''],
    ['Dotation de l’année', `${fmt(currentEndowment())}${tutorFactor(y) === 1 ? '' : ` <small>${fmtSigned(Math.round((tutorFactor(y) - 1) * 100))} %</small>`}`], [`Dotation de ${y + 1}, prévue`, endowmentForecast(y + 1) >= 1 ? eN(endowmentForecast(y + 1)) : 'aucune'], ['Elle s’arrête en', String(endowmentEnd())], ['Prochain rapport', shortDate(tutorDate(TUTOR.report, next))], ['Prochain avis', shortDate(tutorDate(TUTOR.meet, next))]]);
  html += `<div class="tu"><div class="tu-axes"><h4>Ce qu’elle verrait aujourd’hui, et ce qu’elle attend</h4>${A.map(a => `<section><header><b>${a.name}</b>${tag(a.score)}</header><table>${a.lines.map(l => `<tr><td>${l.label}</td><td class="${l.v < TUTOR.fail ? 'neg' : l.v < TUTOR.pass ? 'warn' : ''}">${l.value}</td><td>${l.want}</td></tr>`).join('')}</table></section>`).join('')}</div>`;
  const V = o ? o.votes : tutorMembers(y).map(([who, look, n]) => ({ who, n, say: null, why: `regarde d’abord : ${TUTOR.axes[look].toLowerCase()}` }));
  const now = mandateNow(), asks = [...(now ? [[now.want, `Ouvre : ${lowerFirst(now.opens)}`, mandateDue(now)]] : []), ...T.asks.map(a => { const K = TUTOR_ASKS[a.kind]; return [K.name, `${K.say(K.now())}, pour ${K.say(a.goal)}`, a.until]; }), ...(T.law ? [['Une loi', `« ${changesText(T.law.changes)} »`, T.law.until]] : [])], facts = T.facts.filter(f => f.day > T.met).slice(0, 5);
  html += `<div class="tu-side"><section><h4>Les cinq voix${o ? `, en ${o.year}` : ''}</h4>${V.map(v => `<div class="co-row"><span>${v.who}${v.n > 1 ? `, ${fmtP(v.n)} voix` : ''}<small>${esc(v.why)}</small></span>${v.say === null ? '' : `<b class="${v.say > 0 ? 'st-pour' : v.say < 0 ? 'st-contre' : 'st-reserve'}">${v.say > 0 ? 'pour' : v.say < 0 ? 'contre' : 'réservé'}</b>`}</div>`).join('')}</section>`
    + `<section><h4>Ce qu’elle attend de nous</h4>${asks.length ? asks.map(([n, t, d]) => `<div class="co-row"><span>${n}<small>${t}</small></span><b>${shortDate(d)}</b></div>`).join('') : '<p>Aucune demande en cours.</p>'}<p>${goBtn('Voir le calendrier du Mandat', 'governor', undefined, undefined, 'Mandat')}</p></section>`
    + `<section><h4>Les faits retenus cette année</h4>${facts.length ? facts.map(f => `<div class="co-row"><span>${esc(f.text)}</span><b class="${f.w > 0 ? 'st-pour' : 'st-contre'}">${f.w > 0 ? 'pour nous' : 'contre nous'}</b></div>`).join('') : '<p>Rien pour l’instant.</p>'}</section></div></div>`;
  return html;
}

// Économie : stratégie et grands choix
// Le marché des commandes publiques (12 décembre 2026) : les Ateliers et Chantiers, leurs carnets, les commandes ouvertes
function ateliersHtml() {
  if (!ateliers().length) return '';
  // Le carnet national (13 décembre 2026) : la capacité, le travail en attente, les mois d'attente ; l'ordre public de priorité
  const capQ = ateliers().reduce((t, a) => t + atelierCapQ(a), 0), backQ = ateliers().reduce((t, a) => t + atelierBacklogWeeks(a) * atelierCapQ(a), 0), full = ateliers().filter(a => atelierBacklogWeeks(a) > ATELIERS.maxBacklogWeeks).length;
  const pr = state.atelierPriority || 0;
  const oldest = Math.max(0, ...(state.orders || []).filter(o => o.status === 'open').map(o => o.lateWeeks || 0));
  let h = '<h3>Ateliers et Chantiers : les commandes</h3>' + finTile([['Capacité', `${fmt(capQ)} semaines de Q par semaine`], ['Carnet national', `${fmt(backQ)} semaines de Q`], ['Attente moyenne', `${fmt(capQ > 0 ? backQ / capQ / WEEKS_PER_MONTH : 0)} mois`, backQ / Math.max(1e-9, capQ) > ATELIERS.autoMaxWeeks ? 'neg' : ''], ['Plus gros retard', oldest ? `${fmt(oldest)} semaines` : 'aucun', oldest ? 'neg' : ''], ['Ne répondent plus', full ? `${fmt(full)} Atelier${full > 1 ? 's' : ''} (carnet de plus de 6 mois)` : 'aucun']])
    + `${pr ? `<p>Ordre en vigueur : <b>${lowerFirst(ATELIERS.priorities[pr])} d’abord</b>, jusqu’au ${shortDate(state.atelierUntil)}. ${goBtn('L’ordre de priorité', 'industry', 'Ateliers et Chantiers', 'Fondateurs')}</p>` : ''}<h4>Les Ateliers</h4>`
    + '<table class="grid even free"><tr><th>Atelier</th><th>Fondateur</th><th>Niveau</th><th>Caisse</th><th>Carnet</th><th>Marge</th><th>Ouvriers</th></tr>';
  h += ateliers().map(a => `<tr><td>${worksLink(a)}</td><td>${founderLink(a)}</td><td>${fmt(a.level)}</td><td class="${a.cash < 0 ? 'warn' : ''}">${fmt(Math.round(a.cash))}</td><td>${fmt(atelierBacklogWeeks(a))} sem.${a.overtime ? ' · heures sup.' : ''}</td><td>${fmt(atelierMargin(a) * 100)} %</td><td>${fmtP(a.staffQ || 0)} Q, ${fmtP(a.staffN || 0)} N</td></tr>`).join('') + `</table><p class="sub">${ateliers().some(a => a.cash < 0) ? 'Une caisse négative : la maison mère avance l’argent, et l’Atelier ne garde que ses meilleurs ouvriers tant qu’il manque de commandes. ' : ''}Au-delà de six mois de carnet, un Atelier ne répond plus.</p>`;
  const open = (state.orders || []).filter(o => o.status === 'open' || state.day - (o.doneDay || 0) < 60).slice(-Math.max(4, 11 - ateliers().length));
  h += '<h4>Les commandes</h4>' + (open.length ? '' : '<p class="sub">Aucune commande en cours.</p>');
  if (open.length) h += '<table class="grid even free"><tr><th>Client</th><th>Commande</th><th>Atelier</th><th>Prix</th><th>Livré</th><th>Date promise</th></tr>'
    + open.map(o => `<tr><td>${orderClientName(o.client)}</td><td>${prodLabel(o.product, o.qty)}</td><td>${(ateliers().find(a => a.id === o.atelier) || {}).name || ''}</td><td>${fmt(o.price)}</td><td>${fmtP(o.done)} / ${fmtP(o.qty)}</td><td class="${o.lateWeeks ? 'warn' : ''}">${shortDate(o.dueDay)}${o.lateWeeks ? ` · ${fmt(o.lateWeeks)} sem. de retard` : ''}</td></tr>`).join('') + '</table>';
  return h;
}

// Les fondateurs : qui ils sont, comment ils gèrent, et l'ordre de priorité, un vrai choix (24 décembre 2026)
const founderOf = a => patrons().find(p => p.atelier === a.id);
const founderLink = a => { const p = founderOf(a); return `<a href="#" class="lk" data-action="founder-see" data-id="${a.id}">${p ? esc(p.L.name) : a.origin}</a>`; };
function foundersHtml() {
  const L = ateliers(); if (!L.length) return note('Les Ateliers ne sont pas encore fondés.');
  const a = L.find(x => x.id === ui.founderSee) || L[0], p = founderOf(a), K = { workers: ['Les travailleurs d’abord', 'Il paie dix pour cent de plus et garde sa marge basse.', 'Il bâtit un hall de plus.'], margin: ['La marge d’abord', 'Il vend cher et travaille au salaire du marché.', 'Il monte ses prix.'], productivity: ['La productivité d’abord', 'Un quart de travail en plus par ouvrier, au salaire du marché.', 'Il fait des heures supplémentaires.'], local: ['Vivre de son métier', `Parti de ${a.from || 'chez un autre'}, il commence par les charrues, les outils de ferme et les carrosses. Au troisième agrandissement, il fait aussi les treuils, les presses et les manèges.`, 'Il s’agrandit, s’il a livré à l’heure.'] }[a.profile];
  const left = `<h3>Les fondateurs</h3><table class="grid even free"><tr><th>Fondateur</th><th>Atelier</th><th>Venu de</th><th>Sa ligne</th></tr>${L.map(x => `<tr class="fold-head${x === a ? ' open' : ''}"><td>${founderLink(x)}</td><td>${x.name}</td><td>${x.origin}</td><td>${{ workers: 'les travailleurs', margin: 'la marge', productivity: 'la productivité', local: 'son métier' }[x.profile]}</td></tr>`).join('')}</table>`
    + `<h3>${p ? esc(p.L.name) : a.origin}</h3><table>${row('Ce qu’il cherche', K[0])}${row('Sa méthode', K[1])}${row('Quand son carnet est plein', K[2])}${row('Quand il manque de commandes', a.local ? 'Il renvoie ses hommes et reste seul à l’établi. Au bout de six mois, il ferme.' : 'Il garde ses meilleurs ouvriers.')}${a.local ? '' : row('Quand il n’a plus d’argent', `Il revend ce qu’on lui doit, puis sa maison mère avance jusqu’à ${fmt(ATELIERS.dry.mother)}. Ensuite, il ferme.`) + row('En caisse', `${fmt(Math.round(a.cash))}${btpHeld(a) >= 1 ? `, dont ${fmt(Math.round(btpHeld(a)))} versés pour ses chantiers` : ''}`) + row('Ce qu’on lui doit', fmt(Math.round(founderClaims(a).reduce((t, c) => t + c.v, 0)))) + (a.mother >= 1 ? row('Avancé par sa maison mère', fmt(Math.round(a.mother))) : '')}${a.local ? row('Équipe complète', `${fmt(a.level * ATELIERS.local.levelQ)} Q, ${fmt(a.level * ATELIERS.local.levelN)} N`) + row('Son prêt', a.loan > 0 ? `${fmt(a.loan)} dus à ${esc(holderThe(a.lender))}` : 'remboursé') : ''}${row('Marge aujourd’hui', `${fmt(atelierMargin(a) * 100)} %`)}${row('Carnet', `${fmt(atelierBacklogWeeks(a))} semaines`)}</table>`;
  const pr = state.atelierPriority || 0;
  const b = `<h3>L’ordre de priorité</h3><p>Le Gouverneur peut ordonner aux Ateliers de servir une sorte de commande avant les autres. L’ordre vaut six mois. Toutes les autres commandes attendent, et leur retard se paie : ${fmt(2)} % du prix par semaine, versés aux clients par les Ateliers.</p>${pr ? `<p><b>${ATELIERS.priorities[pr]}</b>, jusqu’au ${shortDate(state.atelierUntil)}. ${button('atelier-priority', 'Lever l’ordre', 'data-k="0"')}</p>` : `<table class="grid even free">${ATELIERS.priorities.slice(1).map((t, k) => `<tr><td>${t}</td><td>${button('atelier-priority', 'Donner l’ordre', `data-k="${k + 1}" class="small"`)}</td></tr>`).join('')}</table>`}`;
  return finSplit(left, b);
}

// ---------- Économie › Programmes : les agences à gauche, celle qu'on regarde à droite ----------
const AG_WAIT = { quai: 'attend le quai', vivres: 'attend les vivres', argent: 'attend l’argent', acheteur: 'cherche son acheteur', bras: 'ne trouve pas de bras' };
const AG_STATUS = { montage: 'à signer', works: 'travaux', follow: 'résultat à juger', done: 'fermée' };
const agencyWorks = () => agencies().filter(a => !['office', 'water', 'river'].includes(a.kind)).sort((a, b) => agencyLive(b) - agencyLive(a) || b.born - a.born);
const agencyPart = a => { const I = a.rounds.flatMap(R => R.items).filter(it => it.t !== 'pay'); return I.length ? I.reduce((t, it) => t + (it.done ? 1 : it.p > 0 ? ((projectById(it.p) || {}).progress || 0) : 0), 0) / I.length : 0; };
// La page d'une agence, comme celle de l'Office du logement (Charles, 26 décembre 2026) : son but, son argent, ses maillons, et chaque chantier
const agTabs = first => `<p class="gdp-tabs">${[['', first], ['cash', 'Flux financiers']].map(([k, l]) => `<button data-action="eco-set" data-k="agTab" data-v="${k}" class="${(ui.agTab || '') === k ? 'active' : ''}">${l}</button>`).join(' ')}</p>`; // les comptes d'une agence, un onglet de sa page
function agencyPageHtml(a) {
  const n = v => eN(v), K = PROGRAMMES[a.kind], v = K.goal.get(a), signed = a.series ? a.total || 0 : a.rounds.reduce((t, R) => t + (R.signed !== undefined ? R.cost || 0 : 0), 0), spent = a.series ? a.spent || 0 : a.rounds.reduce((t, R) => t + (R.spent || 0), 0), cur = a.rounds[Math.min(a.round, a.rounds.length - 1)];
  const H = finTile([['Fait', `${fmt(Math.round(agencyPart(a) * 100))} %`], ['Signé', signed ? n(signed) : 'pas encore'], ['Dépensé', n(spent)], ['En caisse', n(a.cash)], ['L’État doit encore', a.due > 1 ? n(a.due) : 'rien', a.due > 1 ? 'neg' : ''], ['Situation', a.status === 'done' ? a.verdict || 'fermée' : a.status === 'works' && a.wait ? AG_WAIT[a.wait] : AG_STATUS[a.status], a.wait && a.status === 'works' ? 'neg' : '']]);
  const inn = [['Budget de l’État', a.in.budget], ['Levées', a.in.levy], [a.partner ? MARKETS[a.partner.c].name : 'Partenaire', a.in.partner], [a.jv ? (btpFirm(a.jv.a) || { name: 'Son associée' }).name : 'Son associée', a.in.jv], ['Crédits rendus', a.in.back]].filter(x => x[1] > 0.5);
  const goal = `<h3>Son but</h3><table>${row(K.goal.label, `${goalText(K, a.start)} au départ, <b>${goalText(K, v)}</b> aujourd’hui`)}${row('À atteindre', goalText(K, goalTarget(K, a)))}${inn.length ? row('Son argent vient de', inn.map(x => `${x[0]} ${n(x[1])}`).join(', ')) : ''}${a.partner ? row('En échange', `${MARKETS[a.partner.c].name} prend ${fmt(a.partner.s * 100)} % du gain des sites jusqu’en ${dateOf(a.partner.until).getUTCFullYear()}`) : ''}${a.jv ? row('En société commune', `${esc((btpFirm(a.jv.a) || { name: 'une entreprise partie' }).name)} touche ${fmt(a.jv.s * 100)} % du gain des sites jusqu’en ${dateOf(a.jv.until).getUTCFullYear()}${a.jv.got >= 1 ? `, ${n(a.jv.got)} à ce jour` : ''}`) : ''}${a.credits.some(c => c.bal > 1) ? row('Prêté aux entreprises', n(a.credits.reduce((t, c) => t + c.bal, 0))) : ''}</table>`;
  const at = (R, i) => R.end || i < a.round ? 'livré' : a.status === 'done' ? 'pas fait' : a.status === 'montage' ? 'à signer' : i === a.round ? `${fmt(R.items.filter(it => it.done).length)} sur ${fmt(R.items.length)} livrés` : R.signed !== undefined ? 'se prépare' : 'à venir';
  const steps = a.series ? seriesHtml(a, true) : `<h3>Ses étapes</h3><table class="grid even free"><tr><th>Étape</th><th>Dépensé</th><th>Prévu</th><th>Où elle en est</th></tr>${a.rounds.map((R, i) => `<tr${i === a.round && agencyLive(a) ? ' class="sel"' : ''}><td>${R.name}</td><td>${R.spent >= 1 ? n(R.spent) : '—'}</td><td>${n(R.cost || roundCost(R))}</td><td>${at(R, i)}</td></tr>`).join('')}</table>`;
  // Chaque chantier : les ouverts d'abord, puis ce qui vient, puis ce qui est fini
  const W = a.rounds.flatMap((R, i) => R.items.map(it => ({ it, i, p: it.p > 0 ? projectById(it.p) : null }))).filter(x => !['pay', 'fill', 'herd'].includes(x.it.t)), rank = x => x.it.fail ? 3 : x.it.done ? 2 : x.p ? 0 : 1; W.sort((x, y) => rank(x) - rank(y) || x.i - y.i);
  const who = p => { if (!p) return '—'; const s = p.sub && btpFirm(p.sub), g = btpBySite(p), v = p.via && btpFirm(p.via); return v ? `${esc(g ? g.name : '—')} <small>pour ${esc(v.name)}</small>` : s ? `${esc(s.name)} <small>pour ${esc(g ? g.name : '—')}</small>` : g ? esc(g.name) : p.status === 'done' ? '—' : p.tender || p.await ? 'appel d’offres' : 'l’agence'; };
  const say = x => x.it.fail ? `<span class="warn">${typeof x.it.fail === 'string' ? x.it.fail : 'abandonné'}</span>` : x.it.done ? 'fini' : !x.p ? 'à venir' : `${fmt(Math.round((x.p.progress || 0) * 100))} %${(x.p.blockers || []).length ? ` <small class="warn">${esc(x.p.blockers[0].split(' : ')[0].split(' (')[0].replace(' sur le chantier', ''))}</small>` : ''}`;
  const place = it => it.x !== undefined ? cityName(cellAt(it.x, it.y)) : it.dest ? cityName(cellAt(it.dest.x, it.dest.y)) : '';
  const works = `<h3>Chantier par chantier</h3>${W.length ? `<table class="grid even free" data-limit="${a.cal && agencyLive(a) ? 7 : 14}"><tr><th>Ouvrage</th><th>Lieu</th><th>Bâtit</th><th>Avancement</th></tr>${W.map(x => `<tr><td>${x.p ? `<a href="#" class="lk" data-action="open-project" data-id="${x.p.id}">${itemName(x.it)}</a>` : itemName(x.it)}</td><td>${esc(place(x.it))}</td><td>${who(x.p)}</td><td>${say(x)}</td></tr>`).join('')}</table>` : '<p>Aucun chantier.</p>'}`;
  const C = a.cal, cal = C && agencyLive(a) ? `<h3>Mois par mois</h3>${calHtml(C, C.base, { in: C.cost, out: C.cost, done: C.works }, [{ k: 'in', t: 'À trouver', f: 'Rentré' }, { k: 'out', t: 'À verser', f: 'Versé' }, { k: 'done', t: 'À livrer', f: 'Livré', p: true }], 7)}` : '', K2 = 'ag:' + a.id, pact = pacts().some(k => k.b === K2) ? pactList(K2) : '';
  return `<h3>${esc(a.name)}</h3>${agTabs('Programme')}${ui.agTab === 'cash' ? cashBookHtml(a) : H + finSplit(goal + steps, works + cal + pact, 'half')}`;
}
// Cabinet › Agences : les sept maisons, une ligne chacune ; un clic ouvre la fiche, quatre pages toujours les mêmes (sim_agences.js)
function bodiesHtml() {
  const n = v => v === null ? '—' : v >= 0.5 ? eN(v) : '—', L = Object.keys(HOUSES_STATE).map(houseView);
  const Z = L.filter(v => v.open), sum = f => Z.reduce((t, v) => t + (f(v) || 0), 0);
  const say = v => v.k === 'trade' && !v.on && !v.wait ? (n => n ? `${fmtP(n)} contrat${n > 1 ? 's' : ''} à servir` : 'aucun contrat')(tradeDeals().length) : v.on || v.wait ? [v.on ? `${fmtP(v.on)} chantier${v.on > 1 ? 's' : ''} en cours` : '', v.wait ? `${fmtP(v.wait)} en attente` : ''].filter(Boolean).join(', ') : 'aucun chantier';
  return `<h3>Agences</h3>${finTile([['Agences ouvertes', `${fmtP(Z.length)} sur ${fmtP(L.length)}`], ['En caisse', n(sum(v => v.cash))], ['Engagé', n(sum(v => v.due))], ['Sans financement', n(sum(v => v.short)), sum(v => v.short) >= 1 ? 'warn' : '']])}<table class="grid even free houses"><tr><th>Agence</th><th>En ce moment</th><th>Voté</th><th>En caisse</th><th>Engagé</th><th>Sans financement</th></tr>`
    + L.map(v => v.open ? `<tr><td><a href="#" class="lk" data-action="eco-set" data-k="bodySee" data-v="${v.k}">${v.H.name}</a><small>${v.H.pays}${v.dir ? ` · ${esc(v.dir.name)}` : ''}</small></td><td>${say(v)}</td><td>${n(v.voted)}</td><td>${n(v.cash)}</td><td>${n(v.due)}</td><td class="${v.short >= 1 ? 'warn' : ''}">${n(v.short)}</td></tr>`
      : `<tr class="off"><td>${v.H.name}<small>${v.H.pays}</small></td><td colspan="4">${AGENCY_NEW.includes(v.k) ? houseWhy(v.k) || `Pas encore créée. Son directeur coûtera ${eN(bodyCost())} par mois.` : 'Pas encore ouverte.'}</td><td>${AGENCY_NEW.includes(v.k) && !houseWhy(v.k) ? button('body-create', 'Créer', `data-k="${v.k}" class="small"`) : ''}</td></tr>`).join('') + '</table>'
    + `<p class="sub">${voteNow() ? 'Chaque caisse est fermée : ce qu’une agence n’a pas, elle ne le bâtit pas. Un virement se fait aux ' + goBtn('Comptes du Trésor', 'finance', 'Comptes du Trésor') + '.' : 'Aucun budget voté cette année : l’argent de l’Investissement est commun, chaque agence y prend. Les caisses se ferment au premier vote.'}</p>`;
}
// L'Agence de commercialisation : bien par bien, ce qui est promis, ce qui part, ce qui bloque et ce qu'elle fait
function tradeBoardPage() {
  const L = tradeLines(), B = tradeBook(), doing = x => { const w = houseWorks('trade').find(p => ['active', 'queued', 'planned'].includes(p.status) && x.P && (d => d.x === p.x && d.y === p.y)(depotById(x.P.depotId))), l = B.loans.find(l => l.g === x.g && l.left > 0.5); return x.why === 'ok' || x.why === 'start' ? '' : x.why === 'price' ? 'rien : le prix se joue avec le pays' : x.why === 'port' && w ? 'elle bâtit au port' : l ? `elle a prêté à ${esc(l.name)}` : (B.why || {})[x.g] || 'revue au début du trimestre'; };
  const t = `<h4>Contrats signés</h4>${L.length ? `<table class="grid even free" data-limit="10"><tr><th>Bien</th><th>Pays</th><th>Promis par mois</th><th>Parti le mois dernier</th><th>Produit ici</th><th>Ce qui bloque</th><th>Ce qu’elle fait</th></tr>${L.map(x => `<tr><td>${GOODS[x.g].name}</td><td><small>${x.L.map(c => MARKETS[c.partner].name).filter((n, i, a) => a.indexOf(n) === i).join(', ')}</small></td><td>${qtyLabel(x.g, x.due)}</td><td class="${x.why !== 'ok' && x.why !== 'start' ? 'warn' : ''}">${x.on ? qtyLabel(x.g, x.sent) : '—'}</td><td>${qtyLabel(x.g, x.prod)}</td><td>${x.why === 'ok' ? '—' : cap1(tradeWhy(x))}</td><td>${cap1(doing(x))}</td></tr>`).join('')}</table>` : '<p>Aucun contrat de vente en cours.</p>'}<p>${goBtn('Contrats', 'commerce', 'Contrats')}</p>`;
  const d = `<h4>Ses dernières décisions</h4>${B.log.length ? `<table class="grid even free" data-limit="6">${B.log.map(l => `<tr><td style="white-space:nowrap">${shortDate(l.day)}</td><td>${cap1(l.text)}</td></tr>`).join('')}</table>` : '<p>Aucune encore. Elle revoit les contrats en janvier, avril, juillet et octobre.</p>'}`;
  return t + d;
}
const tradeLoansHtml = () => { const L = tradeBook().loans; return `<h4>Prêts aux producteurs</h4>${L.length ? `<table class="grid even free" data-limit="8"><tr><th>Producteur</th><th>Pour livrer</th><th>Prêté</th><th>Reste dû</th></tr>${L.map(l => `<tr><td>${esc(l.name)}</td><td>${GOODS[l.g].name}</td><td>${eN(l.v)}</td><td>${l.lost ? 'perdu' : l.left > 0.5 ? eN(l.left) : 'rendu'}</td></tr>`).join('')}</table>` : '<p>Aucun prêt.</p>'}`; };
function bodyHtml(v, tab) {
  const n = z => z === null ? '—' : Math.abs(z) >= 0.5 ? eN(z) : '—', W = houseWorks(v.k), y = gameDate().getUTCFullYear(), E = v.H.env, place = p => p.type === 'road' ? '' : cityName(cellAt(p.x, p.y)), none = t => `<p>${t}</p>`;
  const name = p => `<a href="#" class="lk" data-action="open-project" data-id="${p.id}">${p.type === 'road' ? cutName(p.name, 40) : PROJECTS[p.type].name}</a>`, why = p => p.fiveHold ? 'Retenu par un secrétaire' : cap1(plainText((p.blockers || [])[0] || ''));
  const list = (L, h) => L.length ? `<table class="grid even free" data-limit="9"><tr><th>${h}</th><th>Montant</th></tr>${L.map(([l, z, id]) => `<tr><td>${id ? `<a href="#" class="lk" data-action="open-project" data-id="${id}">${cutName(l, 44)}</a>` : esc(l)}</td><td>${n(z)}</td></tr>`).join('')}</table>` : none('Rien pour l’instant.');
  const see = v.H.see ? `<p>${goBtn(v.H.see[0], v.H.see[1], v.H.see[2])}</p>` : '', paid = E.flatMap(envPaid).sort((a, b) => b[1] - a[1]), due = E.flatMap(envDue).sort((a, b) => b[1] - a[1]), live = v.W.slice().sort((a, b) => (a.status !== 'active') - (b.status !== 'active') || prioOf(a) - prioOf(b));
  const prog = L => L.length ? `<table class="grid even free" data-limit="13"><tr><th>Ouvrage</th><th>Lieu</th><th>État</th><th>Reste à payer</th><th>Ce qui bloque</th></tr>${L.map(p => `<tr><td>${name(p)}</td><td>${place(p)}</td><td>${p.status === 'active' ? `${fmtP((p.progress || 0) * 100)} %${p.eta ? `, vers le ${shortDate(p.eta)}` : ''}` : statusText(p)}</td><td>${n(projectLeft(p))}</td><td>${p.working ? '' : why(p)}</td></tr>`).join('')}</table>` : none('Aucun chantier à son programme.');
  let body = '';
  if (v.k === 'trade' && tab === 'board') body = tradeBoardPage(); else if (v.k === 'trade' && tab === 'prog') body = finSplit(`<h4>Ses chantiers</h4>${prog(live)}`, tradeLoansHtml(), 'half'); else if (v.k === 'trade' && tab === 'book') body = tradeAcct() ? cashBookHtml(tradeAcct()) : none('Rien encore.');
  else if (tab === 'board') { const done = W.filter(p => p.status === 'done' && dateOf(p.endDay).getUTCFullYear() === y), stuck = live.filter(p => !p.working && (p.blockers || []).length);
    body = finSplit(`<h4>Ce qui bloque</h4>${stuck.length ? `<table class="grid even free" data-limit="8">${stuck.map(p => `<tr><td>${name(p)}</td><td>${why(p)}</td></tr>`).join('')}</table>` : none(live.length ? 'Tout avance.' : 'Aucun chantier.')}`, `<h4>Livré en ${y}</h4>${done.length ? `<table class="grid even free" data-limit="8">${done.map(p => `<tr><td>${name(p)}</td><td>${place(p)}</td><td>${shortDate(p.endDay)}</td></tr>`).join('')}</table>` : none('Rien encore.')}${see}`, 'half'); }
  else if (tab === 'prog') body = v.k === 'btp' ? prog(btpSites(worksOffice()).filter(p => p.type !== 'segment')) : live.length || !v.H.see ? prog(live) : see;
  else if (tab === 'firms') { const by = {}; for (const p of W) { const f = btpBySite(p); if (!f || !(p.btpPrice > 0)) continue; const z = by[f.id] = by[f.id] || { f, n: 0, on: 0, v: 0, late: 0 }; z.n++; z.v += fullPrice(p); if (p.status === 'active') { z.on++; if (state.day > p.btpDue) z.late++; } } const L = Object.values(by).sort((a, b) => b.v - a.v);
    const T = tenderBook().list.flatMap(r => r.lots.filter(x => x.status === 'open' && W.some(p => p.id === x.ids[0])).map(x => ({ r, x })));
    body = finSplit(`<h4>Ses entreprises</h4>${L.length ? `<table class="grid even free" data-limit="10"><tr><th>Entreprise</th><th>Marchés</th><th>En cours</th><th>En retard</th><th>Montant</th></tr>${L.map(z => `<tr><td>${worksLink(z.f)}</td><td>${fmtP(z.n)}</td><td>${z.on || '—'}</td><td class="${z.late ? 'warn' : ''}">${z.late || '—'}</td><td>${n(z.v)}</td></tr>`).join('')}</table>` : none('Aucun marché signé.')}`, `<h4>Appels d’offres ouverts</h4>${T.length ? `<table class="grid even free" data-limit="8">${T.map(({ r, x }) => `<tr><td>${lotLink(r, x)}</td><td>${lotState(r, x)[0]}</td></tr>`).join('')}</table>` : none('Aucun.')}${see}`, 'half'); }
  else body = v.k === 'btp' ? cashBookHtml(worksOffice()) : finSplit(`<h4>Payé depuis janvier</h4>${list(paid, 'Payé')}`, `${AGENCY_NEW.includes(v.k) ? `<h4>Ses emprunts</h4>${bodyDebtHtml(v)}` : ''}<h4>Engagé, pas encore payé</h4>${list(due, 'Engagé')}<p>${goBtn('Comptes du Trésor', 'finance', 'Comptes du Trésor')}</p>`, 'half');
  return ''
    + (v.k === 'trade' ? finTile([['En caisse', n(v.cash)], ['Gardé pour deux semaines d’achats', n(tradeKeep())], ['Libre pour investir', n(tradeFund())], ['Prêté', n(tradeBook().loans.reduce((t, l) => t + l.left, 0))], ['Biens servis', (L => `${fmtP(L.filter(x => x.why === 'ok').length)} sur ${fmtP(L.length)}`)(tradeLines().filter(x => x.on))]]) : finTile([['Voté', n(v.voted)], ['Payé', n(v.paid)], ['En caisse', n(v.cash)], ['Engagé', n(v.due)], ['Reste à payer', n(v.cost)], ['Sans financement', n(v.short), v.short >= 1 ? 'warn' : '']]))
    + body;
}
// Ses emprunts : le montant de l'année, que le joueur fixe ; le reste, elle le fait seule
function bodyDebtHtml(v) {
  const k = v.k, n = z => Math.abs(z) >= 0.5 ? eN(z) : '—', y = gameDate().getUTCFullYear(), G = state.debtPlan && state.debtPlan.y === y ? state.debtPlan.v[k] : undefined, L = levyOpen('house:' + k), own = debtOn('house:' + k), ports = k === 'infra' ? debtOwe('infra') - own : 0;
  return `<table>${row(`Peut emprunter en ${y}`, `<input type="number" min="0" step="1000" class="debt-in" data-debt="${k}" value="${G ?? ''}" placeholder="rien" aria-label="Montant de l’année">`)}${row('Manque à ses chantiers', n(houseNeed(k)))}${row('Emprunté depuis janvier', n(Math.max(0, debtNet(k))))}${row('Doit', `${n(own)}${ports >= 1 ? `, et ses ports ${n(ports)}` : ''}`)}${L ? row('Levée ouverte', `${n(L.amount)}, jusqu’au ${shortDate(L.closes)}`) : ''}</table>`;
}
// Cabinet : les programmes en cours, d'une ligne chacun
function agencyCabinetHtml() {
  const L = agencyWorks().filter(agencyLive);
  return `<h3>Programmes en cours</h3>${L.length ? `<table class="grid even free"><tr><th>Programme</th><th>Ministère</th><th>Fait</th><th>En caisse</th><th>Son but</th><th>Situation</th></tr>${L.map(a => { const K = PROGRAMMES[a.kind]; return `<tr><td><a href="#" class="lk" data-action="agency-see" data-id="${a.id}">${esc(a.name)}</a></td><td>${bureauName(a.ministry)}</td><td>${fmt(Math.round(agencyPart(a) * 100))} %</td><td>${eN(a.cash)}</td><td>${goalText(K, K.goal.get(a))} <small>sur ${goalText(K, goalTarget(K, a))}</small></td><td>${a.wait && a.status === 'works' ? `<span class="warn">${AG_WAIT[a.wait]}</span>` : AG_STATUS[a.status]}</td></tr>`; }).join('')}</table>` : `<p>Aucun programme en cours. ${goBtn('Ce que les ministères préparent', 'economy', 'Programmes')}</p>`}`;
}
const officeFlowHtml = () => { const o = housingOffice(); return o ? cashBookHtml(o) : note('L’Office n’existe pas encore.'); };
function programmesHtml() {
  const L = agencyWorks(), live = L.filter(agencyLive), a = L.find(x => x.id === ui.agency);
  const short = x => x.name.length > 30 ? x.name.split(' : ')[0] : x.name, T = a && !live.includes(a) ? [...live, a] : live, tabs = T.length ? `<div class="bil-tabs">${[[0, 'Tous les programmes'], ...T.slice(0, 7).map(x => [x.id, esc(short(x))])].map(([id, t]) => button('agency-see', t, `data-id="${id}" class="${(a ? a.id : 0) === id ? 'on' : ''}"`)).join('')}</div>` : '';
  return tabs + (a ? agencyPageHtml(a) : programmesAllHtml());
}
function programmesAllHtml() {
  const L = agencies().filter(a => !['office', 'water', 'river'].includes(a.kind)).sort((a, b) => agencyLive(b) - agencyLive(a) || b.born - a.born), n = v => fmt(Math.round(v));
  const why = { habitants: `le pays n’a pas ${fmt(PROG.minPop)} habitants`, bras: 'personne n’est libre pour y travailler', argent: 'pas d’argent pour le payer' }, wish = progOnce('wish', () => Object.keys(PROGRAMMES).filter(progPending).map(k => { const c = progCheap(k), D = c && progBest(k), b = D && D.R.length ? progBlock(k, D) : 'petit'; return c && b !== 'petit' ? { k, n: progName(k, c.g), c: D.cost, b } : null; }).filter(Boolean)).slice(0, 7);
  const later = wish.length ? `<h4>Ce que les ministères ont en tête</h4><table class="grid"><tr><th>Programme</th><th>Coût</th><th>Aujourd’hui</th></tr>${wish.map(w => `<tr${ui.progSee === w.k ? ' class="sel"' : ''}><td><a href="#" class="lk" data-action="prog-see" data-k="${w.k}">${w.n}</a></td><td>${n(w.c)}</td><td>${w.b ? why[w.b] : 'bientôt au parapheur'}</td></tr>`).join('')}</table>` : '';
  const seen = ui.progSee && PROGRAMMES[ui.progSee] && progPending(ui.progSee) ? progBest(ui.progSee) : null, plan = seen && seen.R.length ? draftHtml(ui.progSee, seen) : '';
  if (!L.length) return (plan ? `<div class="cols2" style="display:grid;grid-template-columns:1fr 1fr;gap:28px;align-items:start"><div>${later}</div><div>${plan}</div></div>` : later) + note(`Aucun programme en cours. Un ministère en propose un quand un problème dépasse ${n(progBar())} (${fmt(PROG.bar * 100)} % de ce que le pays produit en un an) ; la proposition arrive au parapheur.`);
  const left = `<h4>Les agences</h4><table class="grid even free"><tr><th>Programme</th><th>Situation</th><th>Fait</th><th>Caisse</th></tr>${L.slice(0, wish.length ? 8 : 14).map(x => `<tr><td><a href="#" class="lk" data-action="agency-see" data-id="${x.id}">${esc(x.name)}</a></td><td>${x.status === 'done' ? x.verdict || 'fermée' : x.status === 'works' && x.wait ? `<span class="warn">${AG_WAIT[x.wait]}</span>` : AG_STATUS[x.status]}</td><td>${fmt(Math.round(agencyPart(x) * 100))} %</td><td>${n(x.cash)}</td></tr>`).join('')}</table>`;
  return plan ? finSplit(left + later, plan, 'half') : finSplit(left, later || note('Aucun ministère n’a d’autre programme en tête.'), 'half');
}
// Un programme avant la signature : ce que la chaîne demandera, maillon par maillon (26 décembre 2026)
function draftHtml(k, D) {
  const K = PROGRAMMES[k], n = v => fmt(Math.round(v)), N = seriesNeeds(D.R), tot = {}; for (const x of N) for (const q in x.men) tot[q] = (tot[q] || 0) + x.men[q];
  const mats = x => Object.entries(x.mat).sort((p, q) => q[1] * marketPrice(q[0]) - p[1] * marketPrice(p[0])).slice(0, 2).map(([g, q]) => cargo(g, Math.round(q))).join(', ') || '—';
  return `<h4>${progName(k, D.c.g)}</h4><p>${D.c.why}</p><table class="grid even free"><tr><th>${D.series ? 'Maillon' : 'Étape'}</th><th>Sites</th><th>Gens</th><th>Matériaux</th><th>Argent</th></tr>${N.map(x => `<tr><td>${x.r.name}</td><td>${x.n || (D.series ? '—' : fmt(x.r.items.length))}${x.fill ? ` <small>+ ${fmt(x.fill)} à remplir</small>` : ''}</td><td>${menText(x.men) || '—'}</td><td>${mats(x)}</td><td>${n(x.cost)}</td></tr>`).join('')}<tr class="tot"><td><b>En tout</b></td><td></td><td><b>${menText(tot) || '—'}</b></td><td></td><td><b>${n(D.cost)}</b></td></tr></table>
    <table>${D.series ? row('Recherche, en parallèle', D.lab.length ? D.lab.map(x => TECHS[x].name).join(', ') : 'aucune à faire') : ''}${D.neck ? row('L’ouvrage qui ferait goulot', `${itemName(D.neck.it)} <small>${D.neck.why}</small>`) : ''}${D.a.buyer ? row('L’acheteur visé', `${MARKETS[D.a.buyer.c].name}, ${cargo(D.a.good, D.a.vol)} par mois`) : ''}${row('Gens libres aujourd’hui', fmtP(state.hh ? state.hh.unemployed + (state.hh.independents || 0) : 0))}</table><p class="sub">${D.series ? 'Une seule signature. L’argent vient maillon par maillon : le suivant se prépare au deuxième versement du précédent.' : 'Chaque étape se signe à part.'}</p>`;
}
const FILL_STATE = { run: 'en cours', ok: '<span class="pos">tenu</span>', ko: '<span class="warn">manqué</span>', gone: 'société fermée' };
function seriesHtml(a, page = false) { // page : sur la page de l'agence, le but et l'argent sont déjà dits au-dessus
  const n = v => fmt(Math.round(v)), K = PROGRAMMES[a.kind], done = R => R.items.filter(it => it.done).length, at = (R, i) => R.end ? 'livré' : a.status === 'montage' ? 'à signer' : i === a.round ? a.wait ? `<span class="warn">${AG_WAIT[a.wait]}</span>` : `${fmt(done(R))} sur ${fmt(R.items.length)} livrés` : R.signed !== undefined ? 'se prépare' : 'à venir', prog = R_().programs.find(p => p.ag === a.id), m = state.missions.find(x => x.ag === a.id), O = state.offers.filter(o => o.ag === a.id);
  const v = K.goal.get(a), T = seriesNeeds(a.rounds), deal = a.buyer && (state.contracts || []).find(c => c.good === a.good && c.endDay > state.day && c.id > a.id);
  return (page ? `<h3>Ses maillons</h3>${a.more > 0 ? `<p class="warn">Le devis déborde : il manque ${n(a.more)}, au parapheur.</p>` : ''}` : `<h4>${a.name}</h4><table>${row(K.goal.label, `${goalText(K, a.start)} au départ, <b>${goalText(K, v)}</b> aujourd’hui, objectif ${goalText(K, goalTarget(K, a))}`)}${row('Argent', a.total ? `${n(a.spent)} dépensés sur ${n(a.total)} signés${a.over ? `, dont ${n(a.over)} ajoutés` : ''}` : 'à signer au parapheur')}${a.due > 1 ? row('L’État doit encore', n(a.due)) : ''}${a.more > 0 ? row('Devis dépassé', `<span class="warn">il manque ${n(a.more)}, au parapheur</span>`) : ''}</table>`) + `
    <table class="grid even free"><tr><th>Maillon</th><th>Sites</th><th>Gens</th><th>Argent</th><th>Où il en est</th></tr>${a.rounds.map((R, i) => `<tr><td>${i === a.round && a.status === 'works' ? `<b>${R.name}</b>` : R.name}</td><td>${T[i].n || '—'}${T[i].fill ? ` <small>+ ${fmt(T[i].fill)}</small>` : ''}</td><td>${menText(T[i].men) || '—'}</td><td>${R.signed !== undefined ? `${n(R.spent || 0)} sur ${n(R.cost)}` : n(T[i].cost)}</td><td>${at(R, i)}</td></tr>`).join('')}</table>
    <table>${a.lab && (a.lab.length || prog) ? row('Son équipe de recherche', prog ? `${TECHS[prog.tech].name}, ${fmtP(techState(prog.tech).points / TECHS[prog.tech].effort * 100)} %${prog.paused || prog.waiting ? ` <small class="warn">${prog.paused || prog.waiting}</small>` : ''}` : `attend : ${a.lab.map(k => TECHS[k].name.toLowerCase()).join(', ')}`) : ''}${a.buyer ? row('Son acheteur', deal ? `${MARKETS[deal.partner].name}, ${cargo(deal.good, deal.monthly)} par mois à partir du ${shortDate(deal.startDay || deal.since)}` : m ? `envoyé en ${MARKETS[m.country].name}, retour le ${shortDate(m.endDay)}` : O.length ? '' : 'pas encore trouvé') : ''}</table>
    ${O.map(o => `<p><b>${MARKETS[o.country].name}</b> prend ${cargo(o.good, o.monthly)} par mois à ${fmt(Math.round(o.price * 100) / 100)}, pendant ${fmt(Math.round(o.months / 12))} ans. Première livraison dans ${fmt(o.notice || 3)} mois. ${button('accept-offer', 'Signer', `data-id="${o.id}" class="small"`)}</p>`).join('')}
    ${(a.fills || []).length ? `<h4>Sociétés à remplir</h4><table class="grid even free"><tr><th>Société</th><th>Aide</th><th>Versé</th><th>Postes occupés</th><th>Contrat</th></tr>${a.fills.slice(0, 6).map(z => `<tr><td>${esc(z.name)}</td><td>${FILL_SAY[z.help]}</td><td>${n(z.spent)}</td><td>${fmtP(z.held ?? z.base)} sur ${fmtP(z.posts)}</td><td>${z.status === 'run' ? `jusqu’au ${shortDate(z.due)}` : FILL_STATE[z.status]}</td></tr>`).join('')}</table>` : ''}
    ${a.company && state.enterprises[a.company] ? `<p>Ses sites forment ${hName(a.company)}.</p>` : ''}`;
}
// Le programme de l'année de l'Office : le besoin, les financements, les bourgs un par un, et qui fait quoi
// L'état des besoins de janvier, et le programme qui vient
function officeAheadHtml(o) {
  const N = state.officeNeed, X = o && o.next, y = gameDate().getUTCFullYear(), say = !X ? gameDate().getUTCMonth() < PATRONS.ep.callMonth ? 'annoncé en mars' : '—' : X.status === 'draft' ? '<span class="warn">attend votre signature au parapheur</span>' : X.status === 'run' ? `${fmtP(X.size)} places, ${eN(X.cost)}` : 'aucun';
  return `<h3>L’année qui vient</h3><table>${N && N.y === y ? row(`État des besoins, janvier ${N.y}`, `${fmtP(N.now)} sans logement en ville`) + row('Les plus à l’étroit', N.at.slice(0, 3).map(z => `${esc(cityOnly(cellAt(z.x, z.y)))} ${fmtP(z.n)}`).join(', ')) : row('État des besoins', 'en janvier')}${row(`Programme d’août ${X ? X.y : y} à juillet ${(X ? X.y : y) + 1}`, o && o.plan && !X && o.plan.y === y ? 'commencé' : say)}</table>`;
}
const ROUND_SRC = [['own', 'Office et Trésor'], ['levy', 'Levée d’ici'], ['intl', 'Levée des pays'], ['fin', 'Financeurs'], ['ei', 'Ingénierie'], ['local', 'Groupes d’ici']];
const roundSrc = (r, k) => (r.src[k] || 0) + (k === 'own' ? r.src.state || 0 : 0);
function officeRoundsHtml(o) {
  const R = [o.plan, o.next].flatMap(P => P && P.rounds ? P.rounds.map(r => ({ r, P })) : []).slice(-12), n = v => v >= 1 ? eN(v) : '—'; if (!R.length) return `<h3>Les tours de table</h3><p>Le premier se tient en mai, pour les chantiers d’août.</p>`;
  const st = r => !r.W.length ? '—' : r.done ? r.back ? `${fmtP(r.back)} reportées` : 'ouverts' : r.t > ymOf() ? 'à venir' : `<span class="warn">${fmtP(r.W.filter(w => w.ok).reduce((t, w) => t + w.n, 0))} ouvertes</span>`;
  return `<h3>Les tours de table</h3><table class="grid even free rnd" data-limit="7"><tr><th>Chantiers de</th><th>Tour tenu en</th><th>Places</th><th>Rénovées</th><th>Prix</th>${ROUND_SRC.map(([, l]) => `<th>${l}</th>`).join('')}<th>Pas trouvé</th><th></th></tr>${R.slice().reverse().map(({ r }) => `<tr><td>${ymName(r.t)}</td><td>${ymName(r.m)}</td><td>${(v => v ? fmtP(v) : '—')(r.W.reduce((t, w) => t + (w.ren ? 0 : w.n), 0))}</td><td>${(v => v ? fmtP(v) : '—')(r.W.reduce((t, w) => t + (w.ren ? w.n : 0), 0))}</td><td>${n(r.cost)}</td>${ROUND_SRC.map(([k]) => `<td>${n(roundSrc(r, k))}</td>`).join('')}<td class="${r.miss ? 'warn' : ''}">${n(r.miss)}</td><td>${st(r)}</td></tr>`).join('')}</table><p class="sub">L’argent se cherche dans l’ordre des colonnes, trois mois avant les chantiers. Ce qu’un tour ne trouve pas passe au mois suivant. Un mois sans place nouvelle finit les bourgs déjà ouverts. L’argent levé rentre à mesure des chantiers. Financeurs : assureurs et fonds de retraite des pays voisins.</p>`;
}
function officePlanHtml() {
  const o = housingOffice(), P = o && (o.plan || o.next), K = PROG.plan; if (!P && officeOpens()) return note(`Des gens manquent de logement en ville. L’Office ouvre en mars ${officeOpens()} : ses chantiers prennent beaucoup de place au quai, et le pays doit d’abord produire son bois et ses vivres.`); if (!P) return note(`L’Office annoncera son premier programme quand le pays aura ${fmt(PROG.minPop)} habitants, et que des gens manqueront de logement en ville.`);
  const run = P.status === 'run', late = P.rounds || P === o.next, U = settled().filter(urbanCell), H = finTile([[late ? `Places, août ${P.y} à juillet ${P.y + 1}` : `Places prévues en ${P.y}`, P.size ? fmtP(P.size) : 'aucune'], ['Commandées', fmtP(P.started)], ['Livrées cette année', fmtP(P.done || 0)], ['Coût du programme', P.size || P.ren ? eN((P.size ? P.cost : 0) + (P.ren ? P.renCost || 0 : 0)) : '—'], ['À refaire en briques', P.ren > 0 ? `${fmtP(P.renStarted || 0)} sur ${fmtP(P.ren)}` : 'rien'], ['Sans logement en ville', fmtP(U.reduce((t, c) => t + dNoRoof(c), 0))], ['En caisse', eN(o.cash)]]);
  const say = P.status === 'draft' ? '<p class="warn">Il attend votre signature au parapheur.</p>' : !run ? `<p>Pas de programme cette année : ${P.why || 'vous n’en avez pas voulu'}.</p>` : !o.plan ? `<p>Il est annoncé. Ses chantiers commencent en ${ymName(P.cal ? P.cal.from : P.y * 12 + PROG.cal.from)}.</p>` : planLeft(o) < housePlaces() ? '<p>Tout le programme est commandé.</p>' : P.why ? `<p>Il reste ${fmtP(planLeft(o))} places à commander. <span class="warn">${cap1(P.why)}.</span></p>` : `<p>Il reste ${fmtP(planLeft(o))} places à commander.</p>`;
  const f = officeAheadHtml(o) + (P.rounds ? `<h3>Son financement</h3><table class="grid even free"><tr><th>D’où vient l’argent</th><th>On peut lever</th><th>Prévu</th><th>Trouvé</th></tr>${(U => U.L.filter(x => x.can >= 1 || x.k !== 'state').map(x => { const v = P.rounds.reduce((t, r) => t + (x.k === 'mates' ? r.src.fin + r.src.ei + r.src.local : r.src[x.k] || 0), 0); return `<tr><td>${x.name}</td><td>${x.can >= 1 ? eN(x.can) : '—'}</td><td>${x.use >= 1 ? eN(x.use) : '—'}</td><td>${v >= 1 ? eN(v) : '—'}</td></tr>`; }).join('') + (U.left >= 1 ? `<tr><td>Reste à trouver</td><td></td><td class="warn">${eN(U.left)}</td><td></td></tr>` : ''))(planUse(P))}</table><p class="sub">Maisons neuves et rénovation ensemble. Associés : assureurs, fonds de retraite, entreprises d’ingénierie et groupes d’ici.</p>${say}` : `<h3>Ses financements</h3><table class="grid even free"><tr><th>D’où vient l’argent</th><th>Prévu</th><th>Trouvé</th></tr>${[['Sa caisse et ses mensualités', P.own, null], ['Ses obligations, mois par mois', Math.min(P.levy, Math.max(0, P.cost - P.own - (P.state || 0) - (P.jv || 0))), P.got.levy], ['Sociétés communes', P.jv ?? P.gap, P.got.jv], ...(P.state || P.got.state ? [['L’État, mois par mois', P.state || P.got.state, P.got.state]] : [])].map(([l, a, b]) => `<tr><td>${l}</td><td>${a >= 1 ? eN(a) : '—'}</td><td>${b === null ? '' : b >= 1 ? eN(b) : '—'}</td></tr>`).join('')}</table>${say}`);
  const role = `<h3>Qui fait quoi</h3><table>${row('Le district', `apporte la terre des bourgs, et touche ${fmtP(PROG.sci.land * 100)} ou ${fmtP(K.land * 100)} % des mensualités`)}${row('L’État', 'fixe la taille du programme, et peut combler le vide')}${row('L’Office', 'choisit, finance et encaisse, et ouvre ses bourgs en société commune toute l’année')}${row('Les entreprises', `bâtissent ; en société commune, elles avancent l’argent à ${fmtP(K.rate * 100)} % par an, sans marge`)}${row('Les familles', `paient ${fmt(K.years)} ans, ou bâtissent elles-mêmes : ${fmtP(K.families * 100)} % des lots d’un bourg ordinaire, tous ceux d’un hameau`)}${row('Mines et chantiers', 'logent leurs ouvriers')}</table>`;
  const past = (o.past || []).length ? `<h3>Années passées</h3><table class="grid even free"><tr><th>Année</th><th>Prévu</th><th>Commandé</th><th>Livré</th><th>Rénové</th><th>Sociétés communes</th></tr>${o.past.slice(0, 3).map(z => `<tr><td>${z.y}</td><td>${fmtP(z.size)}</td><td>${fmtP(z.started)}</td><td>${fmtP(z.done)}</td><td>${z.ren ? fmtP(z.ren) : '—'}</td><td>${z.jv >= 1 ? eN(z.jv) : '—'}</td></tr>`).join('')}</table>` : '';
  const at = L => { if (L.st === 'fail') return `<span class="warn">${L.why}</span>`; if (L.st === 'done') return 'livré'; const X = L.ids.map(projectById).filter(p => p && ['active', 'queued'].includes(p.status)); if (L.st === 'town') return X[0] ? X[0].status === 'queued' ? 'en appel d’offres' : `tracé à ${fmtP(X[0].progress * 100)} %` : 'à tracer'; const w = X.find(p => (p.blockers || []).length); return L.wait ? `<span class="warn">${L.wait}</span>` : w ? `<span class="warn">${esc(w.blockers[0].split(' : ')[0].replace(' sur le chantier', ''))}</span>` : X.length ? 'en chantier' : 'à commander'; };
  const Ls = (o.lots || []).slice().sort((a, b) => lotLive(b) - lotLive(a) || b.day - a.day), lots = `<h3>Bourg par bourg</h3>${Ls.length ? `<table class="grid even free"><tr><th>Bourg</th><th>Terre</th><th>Bâtit</th><th>Maisons</th><th>Où il en est</th></tr>${Ls.slice(0, 8).map(L => { const a = L.a && btpFirm(L.a), d = L.d && districtById(L.d); return `<tr><td>${esc(cityOnly(cellAt(L.x, L.y)))} <small>${cellName(L)}${L.ren ? ', rénovation' : ''}</small></td><td><small>${L.ren ? '—' : d ? esc(d.name.replace(/^District (de |d’)/, '')) : 'l’État'}</small></td><td>${a ? `${esc(a.origin)}, ${fmtP(L.e * 100)} %${L.fs && L.fs.length ? ' et ' + esc(finTitle(L.fs[0].k)) : ''}` : L.a ? 'fermée' : L.xb ? esc((btpFirm(L.xb) || { name: 'une entreprise d’ici' }).name) : 'appel d’offres'}</td><td>${fmt(L.done * PROG.house.homes)}/${fmt(L.n * PROG.house.homes)}</td><td>${at(L)}</td></tr>`; }).join('')}</table>${Ls.length > 8 ? `<p class="sub">Et ${fmt(Ls.length - 8)} autres. Le pourcentage : la part de l’argent avancée par l’entreprise associée.</p>` : ''}` : '<p>Aucun bourg neuf en cours. L’Office bâtit d’abord sur les lots libres.</p>'}`;
  const J = jvFirmsHome(), jv = `<h3>Entreprises associées</h3>${J.length ? `<table class="grid even free"><tr><th>Entreprise</th><th>Déjà placé</th><th>Peut encore mettre</th></tr>${J.map(a => `<tr><td>${worksLink(a)}</td><td>${eN(jvHeld(a))}</td><td>${guestShut(a) ? '<span class="warn">relation trop froide</span>' : eN(jvRoom(a))}</td></tr>`).join('')}</table>` : '<p>Aucune n’est installée. Celles de Mashakiri et de Miji du nord proposent des sociétés communes ; leur demande d’installation vient au parapheur.</p>'}`;
  const M = PROJECTS.houseBlock.materials, can = Object.entries(M).filter(([g]) => worksGood(g)).map(([g, q]) => ({ g, n: Math.floor(localOutput(g) * WEEKS_PER_YEAR / q) * PROG.house.homes })).sort((a, b) => a.n - b.n)[0], mat = can ? `<p class="sub">${can.n ? `Avec ce que le pays produit de ${GOODS[can.g].name.toLowerCase()} en un an, on bâtirait ${fmt(can.n)} maisons, sans rien laisser aux autres chantiers. Le reste s’importe.` : `Le pays ne produit presque pas de ${GOODS[can.g].name.toLowerCase()} : tout vient par bateau, et les chantiers attendent.`}</p>` : '';
  return H + finSplit(f + (P.rounds ? '' : role) + past, lots + jv + mat, 'half');
}
// Le calendrier d'un programme : le prévu et le fait, mois par mois. r : { cost, works, unit } du programme
function calHtml(C, S0, plan, head, rows = 12) {
  const now = ymOf(), L = C.log, at = m => { let b = S0; for (const x of L) { if (x.m > m) break; b = x; } return b; }, last = Math.max(C.from + C.n - 1, Math.min(now, L.length ? L[L.length - 1].m : now)), first = last - C.from + 1 > rows ? clamp(now - 5, C.from, last - rows + 1) : C.from, n = v => v >= 0.5 ? eN(v) : '—', p = v => v >= 0.5 ? fmtP(v) : '—';
  const T = []; for (let m = first; m <= Math.min(last, first + rows - 1); m++) { const a = at(m), b = m > C.from ? at(m - 1) : S0, past = m <= now, d = k => past ? Math.max(0, (a[k] || 0) - (b[k] || 0)) : null, i = m - C.from, R = v => Math.round(v), q = h => i >= C.n ? 0 : h.p ? R((plan[h.k] || 0) * (i + 1) / C.n) - R((plan[h.k] || 0) * i / C.n) : (plan[h.k] || 0) / C.n; T.push(`<tr${m === now ? ' class="sel"' : ''}><td>${cap1(ymName(m))}</td>${head.map(h => `<td>${(h.p ? p : n)(q(h))}</td><td>${past ? (h.p ? p : n)(d(h.k)) : ''}</td>`).join('')}</tr>`); }
  const E = at(now), tot = `<tr class="tot"><td><b>En tout</b></td>${head.map(h => `<td><b>${(h.p ? p : n)(plan[h.k])}</b></td><td><b>${(h.p ? p : n)((E[h.k] || 0) - (S0[h.k] || 0))}</b></td>`).join('')}</tr>`;
  return `<table class="grid even free cal"><tr><th>Mois</th>${head.map(h => `<th>${h.t}</th><th>${h.f}</th>`).join('')}</tr>${T.join('')}${tot}</table>`;
}
const CAL_NONE = { in: 0, jv: 0, out: 0, open: 0, done: 0 };
// Le calendrier de l'Office, ses fournisseurs, et les sociétés qu'il peut acheter
function officeCalHtml() {
  const o = housingOffice(), P = o && (o.plan || o.next); if (!P || !P.cal) return note('Janvier : l’état des besoins. Mars : l’annonce du programme, d’août à juillet. Chaque mois ensuite : le tour de table des chantiers de dans trois mois.');
  const C = P.cal, k = 'ag:' + o.id, base = Math.max(0, P.cost - (P.jv || 0)), lev = Math.min(P.levy, Math.max(0, P.cost - P.own - (P.state || 0) - (P.jv || 0))) + (P.state || 0);
  const cal = `<h3>Mois par mois</h3>${calHtml(C, CAL_NONE, { in: lev, out: base, open: P.size }, [{ k: 'in', t: 'À lever', f: 'Rentré' }, { k: 'out', t: 'À verser', f: 'Versé' }, { k: 'open', t: 'Places dues', f: 'Prises', p: true }])}<p class="sub">Levée et argent de l’État, versements aux chantiers, puis places. Les versements comptent aussi les bourgs de l’an passé. Un retard se rattrape le mois suivant.</p>`;
  const N = pactNeeds(k), G = Object.entries(N).filter(([, q]) => q > 0.5).sort((a, b) => b[1] * marketPrice(b[0]) - a[1] * marketPrice(a[0])).slice(0, 5), sure = g => pacts().filter(z => z.b === k && z.g === g).reduce((t, z) => t + pactVolume(z), 0) + pactBookOwned(k, g).reduce((t, v) => t + v, 0);
  const need = `<h3>Ses matériaux, par mois</h3>${G.length ? `<table class="grid even free"><tr><th>Bien</th><th>Il lui faut</th><th>Le pays produit</th><th>Réservé pour lui</th></tr>${G.map(([g, q]) => `<tr><td>${GOODS[g].name}</td><td>${affN(g, q)}</td><td>${affN(g, localOutput(g) * WEEKS_PER_MONTH)}</td><td>${sure(g) > 0.5 ? affN(g, sure(g)) : '—'}</td></tr>`).join('')}</table>` : '<p>Rien à commander aujourd’hui.</p>'}`;
  const mine = liveFirms().filter(x => ownedBuyer('firm:' + x.id) === k), B = officeBuys().slice(0, 5), free = officeFree();
  const buy = `<h3>Sociétés à acheter</h3>${mine.length ? `<p>À lui : ${mine.map(firmLink).join(', ')}.</p>` : ''}${B.length ? `<table class="grid even free"><tr><th>Société</th><th>Produit par mois</th><th>Prix</th><th>Ses dettes</th><th></th></tr>${B.map(r => `<tr><td>${firmLink(r.x)}</td><td>${affQ(r.g, r.q)}</td><td>${eN(r.v)}</td><td>${(r.x.loan || 0) + notesOf(r.x) >= 1 ? eN((r.x.loan || 0) + notesOf(r.x)) : '—'}</td><td>${button('office-buy', 'Acheter', `class="small" data-id="${r.x.id}" ${free < r.v ? `disabled title="L’Office n’a que ${eN(free)} de libre"` : ''}`)}</td></tr>`).join('')}</table><p class="sub">L’Office paie, sur ${eN(free)} de libre. Sa production va d’abord à ses chantiers.</p>` : '<p>Aucun fabricant de matériaux ne vend sa société aujourd’hui.</p>'}`;
  const E = o.plan ? calSum(o) : CAL_NONE, H = finTile([['Rentré', eN(E.in), E.in < lev * calShare(C) - 1000 ? 'neg' : ''], ['Versé aux chantiers', eN(E.out)], ['Places commandées', `${fmtP(P.started)} sur ${fmtP(P.size)}`], ['Dues à la fin du mois', fmtP(planDue(P))], ['Libre en caisse', eN(free)], ['Mois restants', fmt(calLeft(C))]]);
  return H + (P.rounds || (o.next && o.next.rounds) ? officeRoundsHtml(o) + finSplit(need, buy, 'half') : finSplit(cal + pactList(k), need + buy, 'half'));
}
// Ce que l'Office possède et ce qu'il doit : ses sociétés communes une par une, son bilan, ses obligations. Il ne vend jamais ses parts
function officeAssetsHtml(debts = false) {
  const o = housingOffice(); if (!o) return note('L’Office n’est pas encore ouvert.'); const live = o.leases.filter(l => l.left > 0), wm = WEEKS_PER_MONTH, by = {}; for (const l of live) (by[l.jv || (l.renew ? 'renew' : 'old')] = by[l.jv || (l.renew ? 'renew' : 'old')] || []).push(l);
  const sum = (L, f) => L.reduce((t, l) => t + f(l), 0), val = L => sum(L, l => leaseWorth(l) * leaseMine(l)), mon = L => sum(L, l => l.week * leaseMine(l)) * wm, all = L => sum(L, leaseWorth), who = k => k === 'ep' ? 'l’Épargne' : finTitle(k);
  const mates = L => { const M = {}; for (const l of L) { for (const h of stakesOf(l)) M[who(h.k)] = (M[who(h.k)] || 0) + leaseWorth(l) * h.s; if (l.d) { const d = districtById(l.d.id), n = d ? districtShort(d) : 'le district'; M[n] = (M[n] || 0) + leaseWorth(l) * l.d.s; } } const T = Math.max(1, all(L)); return Object.entries(M).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, v]) => `${esc(n)} ${fmtP(v / T * 100)} %`).join(', ') || '—'; };
  const S = (o.lots || []).filter(L => L.st !== 'fail'), part = X => all(X) > 0 ? `${fmtP(val(X) / all(X) * 100)} %` : '—';
  // Tout ce que l'Office a fait bâtir : un bourg en société commune par ligne ; les maisons ordinaires et celles refaites en briques, une ligne par lieu
  const H = PROG.house, W = state.projects.filter(p => p.agency === o.id && p.type !== 'segment' && p.status !== 'stopped'), going = p => p.status === 'active', sumH = L => L.reduce((t, p) => t + (p.lots || 1) * H.homes, 0), at = (x, y) => `${esc(cityOnly(cellAt(x, y)))} <small>${cellName({ x, y })}</small>`, R = [];
  const add = (n, homes, todo, st, X, own, who2, live2, day) => R.push({ homes, todo, live2, day, h: `<tr><td>${n}</td><td>${todo ? `${fmt(homes)} sur ${fmt(homes + todo)}` : fmt(homes)}</td><td>${st}</td><td>${X.length ? eN(val(X)) : '—'}</td><td>${X.length ? part(X) : own || '—'}</td><td>${X.length ? eN(mon(X)) : '—'}</td><td><small>${X.length ? mates(X) : who2 || '—'}</small></td></tr>` });
  for (const L of S) {
    const P = L.ids.map(projectById).filter(Boolean), end = Math.max(0, ...P.map(p => p.endDay || 0)), done = L.st === 'done', own = (1 - (L.d ? L.xb ? PROG.sci.land : PROG.plan.land : 0) - (L.xb ? PROG.sci.exec : 0)) * (1 - (L.e || 0) - (L.fs || []).reduce((t, f) => t + f.s, 0));
    add(esc(L.name || 'SCI'), L.done * H.homes, (L.n - L.done) * H.homes, done ? end ? `fini en ${ymName(ymOf(end))}` : 'fini' : L.st === 'town' ? 'bourg à tracer' : P.some(p => (p.type === 'houseBlock' || p.type === 'houseRenew') && going(p)) ? 'en chantier' : 'maisons à commander', by[L.id] || [], `${fmtP(own * 100)} %`, [...(L.fs || (L.f ? [{ k: L.f }] : [])).map(f => finTitle(f.k)), L.a ? holderThe('a:' + L.a) : '', L.xb ? (btpFirm(L.xb) || { name: '' }).name : '', L.d ? districtShort(districtById(L.d)) : ''].filter(Boolean).map(esc).join(', '), !done, end || L.day);
  }
  const spots = (P, X, more = []) => [...new Set([...P.map(p => idx(p.x, p.y)), ...X.map(l => idx(l.x, l.y)), ...more])].map(k => ({ k, P: P.filter(p => idx(p.x, p.y) === k), X: X.filter(l => idx(l.x, l.y) === k) }));
  const state2 = (P, paid) => { const a = sumH(P.filter(going)), q = sumH(P.filter(p => p.status === 'queued')), e = Math.max(0, ...P.map(p => p.status === 'done' ? p.endDay || 0 : 0)); return a || q ? [a ? `${fmt(a)} en chantier` : '', q ? `${fmt(q)} en attente` : ''].filter(Boolean).join(', ') : paid ? 'payées par les familles' : e ? `fini en ${ymName(ymOf(e))}` : 'fini'; };
  const cellOf = k => { const c = state.cells[k]; return [c.x, c.y]; };
  for (const z of spots(W.filter(p => p.type === 'houseBlock' && !p.jv), by.old || [], Object.keys(o.at || {}).map(Number))) { const left = sumH(z.P.filter(p => p.status !== 'done')), n = Math.max(Math.round(((o.at || {})[z.k] || 0) / H.places * H.homes), sumH(z.P) - left); add(`Maisons, ${at(...cellOf(z.k))}`, n, left, state2(z.P, !z.X.length), z.X, '', '', left > 0, Math.max(0, ...z.P.map(p => p.endDay || 0))); }
  for (const z of spots(W.filter(p => p.type === 'houseRenew' && !p.jv), by.renew || [])) { const left = sumH(z.P.filter(p => p.status !== 'done')); add(`Bois refait en briques, ${at(...cellOf(z.k))}`, sumH(z.P) - left, left, state2(z.P, !z.X.length), z.X, '', '', left > 0, Math.max(0, ...z.P.map(p => p.endDay || 0))); }
  for (const p of W.filter(p => p.type === 'town' && !p.jv)) R.push({ homes: 0, todo: 0, live2: p.status !== 'done', day: p.endDay || 0, h: `<tr><td>${esc(p.name)}, ${at(p.x, p.y)}</td><td>—</td><td>${p.status === 'done' ? `tracé en ${ymName(ymOf(p.endDay))}` : 'bourg à tracer'}</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>` });
  R.sort((a, b) => a.live2 - b.live2 || b.day - a.day); const redo = sumH(W.filter(p => p.type === 'houseRenew' && p.status === 'done')), wait = R.reduce((t, r) => t + r.todo, 0);
  const t = `<h3>Tout ce qu’il a fait bâtir</h3><p>${[`${fmt(o.homes)} maisons neuves`, redo ? `${fmt(redo)} refaites en briques` : '', wait ? `${fmt(wait)} à finir` : ''].filter(Boolean).join(', ')}.</p>${R.length ? `<table class="grid even free cal" data-limit="14"><tr><th>Ouvrage</th><th>Maisons</th><th>Où il en est</th><th>Sa part vaut</th><th>Sa part</th><th>Par mois</th><th>Ses associés</th></tr>${R.map(r => r.h).join('')}</table>` : '<p>Rien pour l’instant.</p>'}<p class="sub">SCI : un bourg bâti, ou refait en briques, en société commune. L’Office ne vend pas ses parts et ne les met pas en gage. Il peut racheter celles des autres, quand il a de l’argent de côté.</p>`;
  const V = val(live), site = agencyProjects(o).filter(p => p.status === 'active').reduce((s, p) => s + (p.btp ? fullPaid(p) : p.spent || 0), 0), own = liveFirms().reduce((s, x) => s + shareOfK(x, 'ag:' + o.id) * Math.max(0, simpleWorth(x)), 0), debt = officeDebt(o), A = V + o.cash + site + own, cover = officeCover(o), K = PROG.bond;
  const b = `<h3>Son bilan</h3><table>${row('Mensualités à venir, sa part', eN(V))}${row('En caisse', `${eN(o.cash)}${o.trans >= 1 ? ` <small>dont ${eN(Math.min(o.trans, o.cash))} pour refaire le bois en briques</small>` : ''}`)}${site >= 1 ? row('Payé sur les chantiers en cours', eN(site)) : ''}${own >= 1 ? row('Ses fournisseurs', eN(own)) : ''}${row('Il doit', eN(debt))}${row('Il lui reste', hNeg(A - debt))}</table>`;
  const B = (o.bonds || []).slice().sort((x, y) => x.end - y.end), loans = (o.loans || []).reduce((s, l) => s + l.bal, 0), hold = z => z.h.slice().sort((x, y) => y.s - x.s).slice(0, 2).map(h => `${esc(who(h.k))} ${fmtP(h.s * 100)} %`).join(', ');
  const d = `<h3>Ses obligations</h3>${B.length ? `<table class="grid even free" data-limit="5"><tr><th>Émise en</th><th>Montant</th><th>Taux</th><th>À rendre en</th><th>Prêteurs</th></tr>${B.map(z => `<tr><td>${ymName(ymOf(z.day))}</td><td>${eN(z.v)}</td><td>${fmt(z.rate * 100)} %</td><td>${dateOf(z.end).getUTCFullYear()}</td><td><small>${hold(z)}</small></td></tr>`).join('')}</table>` : '<p>Aucune.</p>'}${loans >= 1 ? `<p>Anciens prêts de l’Épargne, à ${fmt(PATRONS.ep.office.rate * 100)} % : ${eN(loans)}.</p>` : ''}<p>Aujourd’hui, il emprunterait à ${fmt(officeRate(o) * 100)} % sur dix ans : ${fmt(K.rate * 100)} %, plus une prime qui suit ce qu’il reçoit face à ce qu’il doit.</p>`;
  const T = (o.trades || []).slice(0, 2), tr = T.length ? `<h3>Dernières parts revendues</h3><table class="grid even free"><tr><th>Date</th><th>Vendeur</th><th>Acheteur</th><th>Prix</th></tr>${T.map(z => `<tr><td>${shortDate(z.day)}</td><td>${esc(z.a)}</td><td>${z.k === 'ag' ? 'l’Office' : esc(who(z.k))}</td><td>${eN(z.v)}</td></tr>`).join('')}</table>` : '';
  return finTile([['Il possède', eN(A)], ['Il doit', eN(debt)], ['Il reçoit par an', eN(officeIn(o))], ['Il paie par an', eN(officeOwes(o))], ['Reçu pour 1 à payer', isFinite(cover) ? fmt(Math.round(cover * 100) / 100) : '—', cover < 1 ? 'neg' : ''], ['Sociétés communes', S.length ? fmt(S.length) : 'aucune']]) + (debts ? finSplit(b + tr, d, 'half') : t);
}
// Les pactes d'une maison, ou tous
function pactList(b = null) {
  const L = pacts().filter(k => !b || k.b === b); return `<h3>${b ? 'Ses pactes' : 'Pactes en cours'}</h3>${L.length ? `<table class="grid even free" data-limit="${b ? 3 : 8}"><tr>${b ? '' : '<th>Client</th>'}<th>Fournisseur</th><th>Réservé par mois</th><th>Sous contrat</th><th>Jusqu’au</th><th></th></tr>${L.map(k => `<tr>${b ? '' : `<td>${esc(pactName(k.b))}</td>`}<td>${esc(pactName(k.s))}</td><td>${affQ(k.g, pactVolume(k))}</td><td>${pactServed(k) > 0.5 ? affN(k.g, pactServed(k)) : '—'}</td><td>${shortDate(k.until)}</td><td>${k.off ? '' : button('pact-end', 'Rompre', `class="small" data-id="${k.id}" title="Trois mois de préavis"`)}</td></tr>`).join('')}</table>` : `<p>Aucun pacte.${b ? ` ${goBtn('En signer un', 'holdings', 'Participations', 'Pactes de fournisseurs')}` : ''}</p>`}`;
}
// Les pactes de fournisseurs de toutes les maisons publiques (Participations de l'État)
function pactPageHtml() {
  const W = pactWants(), t = `<h3>Ce que nos maisons cherchent</h3>${W.length ? `<table class="grid even free" data-limit="8"><tr><th>Client</th><th>Il lui faut, par mois</th><th>Fournisseur</th><th>Il réserverait</th><th></th></tr>${W.map(w => { const s = w.S[0]; return `<tr><td>${esc(pactName(w.b))}</td><td>${affQ(w.g, w.need)}</td><td>${esc(pactName(s.k))}${pactFirm(s.k) ? '' : ' <small>public</small>'}</td><td>${affN(w.g, s.q * PROG.pact.share)}</td><td>${button('pact-sign', 'Signer', `class="small" data-b="${w.b}" data-g="${w.g}" data-s="${s.k}"`)}${pactFirm(s.k) && !pactStakeNo(w.b, pactFirm(s.k)) ? ` ${button('pact-stake', `Avec ${fmtP(PROG.pact.stake * 100)} %`, `class="small" title="${eN(newSharePrice(pactFirm(s.k), PROG.pact.stake))}, payés par le client ; le pacte dure tant qu’il garde ses parts" data-b="${w.b}" data-g="${w.g}" data-s="${s.k}"`)}` : ''}</td></tr>`; }).join('')}</table>` : '<p>Aucune maison publique ne manque d’un bien que le pays produit.</p>'}<p class="sub">Le fournisseur le plus gros est proposé d’abord.</p>`;
  const L = pacts(), H = finTile([['Pactes en cours', L.length ? fmt(L.length) : 'aucun'], ['Réservé par mois', eN(L.reduce((t, k) => t + pactVolume(k) * marketPrice(k.g), 0))], ['Sous contrat par mois', eN(L.reduce((t, k) => t + pactServed(k) * marketPrice(k.g), 0))], ['Besoins sans pacte', W.length ? fmt(W.length) : 'aucun']]);
  return H + finSplit(pactList() + `<p class="sub">Un pacte réserve la moitié de la production d’un fournisseur, au prix du marché, pendant ${fmt(PROG.pact.years)} ans. Il sert ce client d’abord, et ce client achète d’abord chez lui. Les contrats déjà signés vont à leur terme.</p>`, t, 'half');
}
// L'Office du logement (Intérieur) : ses maisons, ses comptes, et où il bâtit
function housingOfficeHtml() {
  const o = housingOffice(), live = o ? o.leases.filter(l => l.left > 0) : [], cost = houseCost(), H = PROG.house, nH = houseLots() * PROG.house.homes, P = o ? agencyProjects(o).filter(p => p.type === 'houseBlock') : [], RN = o ? renewing(o) : [], allP = Object.values(state.places || {}).reduce((t, n) => t + n, 0), dur = Object.values(state.placesDurable || {}).reduce((t, n) => t + n, 0), due = live.reduce((t, l) => t + l.week * l.left, 0), cash = o ? o.cash : 0;
  const h = finTile([['Maisons bâties', o ? fmt(o.homes) : 'aucune'], ['Encore à crédit', fmt(live.filter(l => !l.renew).reduce((t, l) => t + (l.homes || H.homes), 0))], ['Déjà aux familles', fmt(o ? o.sold : 0)], ['Rentre par mois', eN(live.reduce((t, l) => t + l.week, 0) * WEEKS_PER_MONTH)], ['En briques, dans le pays', allP ? `${fmtP(dur / allP * 100)} %` : '—'], ['En caisse', eN(cash)]]);
  const S = officeSpots(), can = cash >= cost, a = `<h3>Terrains pour ${fmt(nH)} maisons</h3>${S.length ? `<table class="grid even free" data-limit="12"><tr><th>Bourg</th><th>Sans logement</th><th>Lots libres</th><th></th></tr>${S.map(c => { const w = P.find(p => p.x === c.x && p.y === c.y); return `<tr><td>${esc(cityOnly(c))} <small>${cellName(c)}</small></td><td class="${dNoRoof(c) >= 1 ? 'neg' : ''}">${dNoRoof(c) >= 1 ? fmtP(dNoRoof(c)) : '—'}</td><td>${eN(lotsAt(c) - placesAt(c))}</td><td>${w ? w.status === 'active' ? `en chantier, ${fmtP(w.progress * 100)} %` : 'commandées' : button('office-build', 'Bâtir', `data-x="${c.x}" data-y="${c.y}" ${can ? '' : `disabled title="Il faut ${eN(cost)} en caisse"`}`)}</td></tr>`; }).join('')}</table>` : `<p>Aucun bourg n’a la place pour ${fmt(nH)} maisons. Il faut tracer un nouveau bourg.</p>`}<p class="sub">Un projet vaut au moins ${eN(PROG.minProject)} : ${fmt(nH)} maisons, ${eN(cost)}, pour ${fmt(housePlaces())} personnes.</p>`;
  const inn = o ? [['Versé par le Trésor', o.in.budget], ['Emprunté', o.in.credit], ['Payé par les familles', o.in.leases], ['Payé à ses prêteurs', o.paidBack], ['Il doit encore', officeDebt(o)], ['Avancé par des groupes', o.in.groups], ['Dépensé en chantiers', o.spent]].filter(x => x[1] >= 1) : [];
  const b = `<h3>Garnir sa caisse</h3><p>${[1, 2, 5].map(k => Math.ceil(cost * k * 1.05 / 100) * 100).map((v, i) => button('office-fund', `Verser ${eN(v)}`, `data-v="${v}" title="de quoi bâtir ${fmt([1, 2, 5][i] * nH)} maisons"`)).join(' ')}</p><p class="sub">Payé par le Trésor, en capital.</p><h3>Depuis sa création</h3><table>${inn.map(([l, v]) => row(l, eN(v))).join('')}${row('Les familles lui doivent encore', due >= 1 ? eN(due) : '—')}${row('Conditions', `${fmt(H.years)} ans, à ${fmt(H.rate * 100)} %`)}</table><p class="sub">Une famille paie sa maison chaque mois. Au dernier paiement, elle est à elle. Son programme de l’année dit où va cet argent.</p>`;
  const nR = renewLots() * H.homes, r = o ? `<h3>Du bois à la brique</h3><table>${row('Maisons refaites', o.renewed ? fmt(o.renewed) : 'aucune')}${row('En chantier', RN.length ? RN.map(p => `${esc(cityName(cellAt(p.x, p.y)))} ${fmtP(p.progress * 100)} %`).join(', ') : `aucune${o.renewWhy ? ` : ${o.renewWhy}` : ''}`)}${row('Argent avancé par', RN.length ? RN.map(p => p.leaseBy ? `${esc(p.leaseBy.k.startsWith('a:') ? (ateliers().find(a => 'a:' + a.id === p.leaseBy.k) || { name: 'un groupe' }).name : holderName(p.leaseBy.k))}${p.leaseBy.s < 0.99 ? ', avec l’Office' : ''}` : 'l’Office').filter((x, i, L) => L.indexOf(x) === i).join(', ') : '—')}</table><p class="sub">Un bourg de ${fmtP(PROG.renew.sci.min)} places en bois et plus se refait d’un coup, en société commune, dans le programme de l’année. Ailleurs, par ${fmt(nR)} maisons. La famille rembourse en ${fmt(PROG.renew.years)} ans, à ${fmt(PROG.renew.rate * 100)} %, et son entretien tombe de 5 % à 1 % par an.</p>` : '';
  return h + finSplit(a + r, b, 'half');
}
