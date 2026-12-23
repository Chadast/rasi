'use strict';
// Rasi – interface : Économie (structure des coûts, logement, commission, synthèses de l'industrie, des mines et de l'économie).

// ---------- Économie › Production et coûts › Structure des coûts (remplace « Coûts de production comparés ») ----------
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
  if (k === 'cell' && sel) return { key: k, cell: sel, name: `en ${cellName(sel)}` };
  return { key: 'port', cell: cellOf(portDepot()), name: 'au port d’arrivée', missing: k === 'cell' };
}
const producerType = g => Object.keys(FACILITIES).find(k => FACILITIES[k].output === g);
// Coût théorique d'une unité, sans transport : main-d'œuvre, usure des outils, intrants (null si aucun site ne le produit)
function theoCost(g, seen = new Set()) {
  const type = producerType(g);
  if (!type || seen.has(g)) return null;
  seen.add(g);
  const def = FACILITIES[type];
  const fx = techEffects({ techs: Object.fromEntries(Object.keys(TECHS).filter(k => TECHS[k].type === type && techDone(k)).map(k => [k, { practice: 1 }])) });
  const out = siteOutputMonth(def) * fx.output;
  if (!(out > 0)) return null;
  const labor = {};
  for (const [q, n] of Object.entries(def.start)) if (n) labor[q] = n * WAGES[q] / out;
  const crew = Object.values(def.start).reduce((t, n) => t + n, 0);
  const tools = crew * toolWear() * marketPrice('tools') / out;
  const inputs = {};
  for (const [gi, per] of Object.entries(inputsOf(def))) {
    const sub = theoCost(gi, new Set(seen)), qty = per * (fx.inputs[gi] || 1);
    inputs[gi] = { qty, unit: sub ? sub.total : marketPrice(gi), own: !!sub };
  }
  const laborT = Object.values(labor).reduce((t, v) => t + v, 0), inputsT = Object.values(inputs).reduce((t, x) => t + x.qty * x.unit, 0);
  return { type, labor, laborT, tools, inputs, inputsT, total: laborT + tools + inputsT, techs: Object.keys(TECHS).filter(k => TECHS[k].type === type && techDone(k)) };
}
// D'où part le produit : le site du pays le plus proche du lieu ; sans site, le gisement confirmé le plus proche ; sinon sur place
function costSource(g, place) {
  const type = producerType(g), sites = state.facilities.filter(f => f.type === type && !f.ruin);
  const near = xs => xs.map(c => ({ c, d: travelDays(c, place) })).filter(x => isFinite(x.d)).sort((a, b) => a.d - b.d)[0];
  const s = near(sites.map(cellOf));
  if (s) return { cell: s.c, how: `site ${cellName(s.c)}` };
  const dep = (PROJECTS[facilityTemplate(type)] || {}).site;
  if (DEPOSITS[dep]) { const d = near(state.cells.filter(c => c.found === dep)); return d ? { cell: d.c, how: `gisement ${cellName(d.c)}` } : { cell: null, how: 'aucun gisement confirmé' }; }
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
    return 'Aucun dossier de marché n’achète ' + GOODS[g].name.toLowerCase() + ' : lancez une étude de marché (Relations extérieures › Missions).';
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
function costStructureHtml() {
  if (!hqBuilt('economy')) return `<h3>Structure des coûts</h3><p><span class="stamp">Bloqué</span> Pas d’étude des coûts tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
  const S = costStructure(), P = S.place;
  const sel = `<select data-cost-place="1">${Object.entries(COST_PLACES).map(([k, n]) => `<option value="${k}" ${k === (ui.costPlace || 'port') ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  let html = `<h3>Structure des coûts</h3><p>Coûts rendus ${sel} <small>(${P.name}${P.missing ? ' : choisissez d’abord une case de terre sur la carte' : ''}) · par unité</small></p>`;
  html += '<table class="grid fold"><tr><th rowspan="2">Produit</th><th colspan="3">Coût théorique</th><th colspan="3">Prix réel (si produit à Rasi)</th><th colspan="4">Comparaison internationale</th></tr>'
    + `<tr><th>Au site</th><th>Transport</th><th>Rendu</th><th>Prix intérieur</th><th>Coût de revient (8 sem.)</th><th>Sites</th><th>Prix mondial</th><th>Parité import rendue</th><th>Meilleur acheteur connu</th><th>Verdict</th></tr>`;
  const v = x => x === null || x === undefined ? '—' : fmt(x);
  for (const ptype of Object.keys(GDP_PRODUCT_TYPES)) {
    const xs = S.rows.filter(r => r.ptype === ptype);
    if (!xs.length) continue;
    const open = ui.costOpen === ptype;
    html += `<tr class="fold-head${open ? ' open' : ''}" data-action="cost-fam" data-key="${ptype}" title="${open ? 'Replier' : 'Voir les produits'}"><td colspan="11"><span class="fold-mark">${open ? '▾' : '▸'}</span> <b>${GDP_PRODUCT_TYPES[ptype].name}</b> <small>${xs.map(r => `${GOODS[r.g].name.toLowerCase()} : ${r.verdict}`).join(' · ')}</small></td></tr>`;
    if (!open) continue;
    for (const r of xs) {
      const unit = GOODS[r.g].unit.replace(/s$/, ''), det = ui.costGood === r.g;
      const realP = r.real ? `${fmt(r.real.price)}` : '<small>pas produit</small>';
      const realC = r.real ? (r.real.unit !== null ? `${fmt(r.real.unit)}<br><small class="${r.real.price - r.real.unit < 0 ? 'warn' : ''}">marge ${fmtSigned(r.real.price - r.real.unit)}</small>` : '<small>pas encore de ventes</small>') : '—';
      const buyer = r.best ? `${fmt(r.best.price)}${r.best.low ? ` <small>(${fmt(r.best.low)} à ${fmt(r.best.price)})</small>` : ''}<br><small>${MARKETS[r.best.country].name}, ${r.best.from}</small>` : '<small>inconnu</small>';
      html += `<tr class="fold-item" data-action="cost-good" data-key="${r.g}" title="${det ? 'Replier' : 'Voir la décomposition'}" style="cursor:pointer"><td>${det ? '▾' : '▸'} ${GOODS[r.g].name} <small>(${unit})</small></td>`
        + `<td>${r.T ? fmt(r.T.total) : '—'}</td><td>${r.transport === null ? '<small>pas de liaison</small>' : fmt(r.transport)}<br><small>${r.src.how}</small></td><td><b>${v(r.atPlace)}</b></td>`
        + `<td>${realP}</td><td>${realC}</td><td>${r.real ? fmt(r.real.sites) : '—'}</td>`
        + `<td>${r.imports || GOODS[r.g].exportOnly ? fmt(r.world) : '<small>ne s’importe pas</small>'}</td><td>${r.imports ? fmt(r.parityPlace) : GOODS[r.g].exportOnly ? '<small>s’exporte seulement</small>' : '—'}</td><td>${buyer}</td>`
        + `<td class="${r.cheaper || r.exportable ? 'pos' : ''}">${r.verdict}</td></tr>`;
      if (det && r.T) {
        const tot = r.atPlace || r.T.total || 1, pc = x => `${fmt(x)} (${fmt(x / tot * 100)} %)`;
        const parts = [
          `main-d’œuvre ${pc(r.T.laborT)} : ${Object.entries(r.T.labor).map(([q, x]) => `${q} ${fmt(x)}`).join(', ')}`,
          ...Object.entries(r.T.inputs).map(([gi, x]) => `${GOODS[gi].name.toLowerCase()} ${pc(x.qty * x.unit)} : ${qtyLabel(gi, x.qty)} à ${fmt(x.unit)} (${x.own ? 'coût théorique' : 'prix du marché'})`),
          `usure des outils ${pc(r.T.tools)}`,
          r.transport !== null ? `transport ${pc(r.transport)} : ${fmt(r.km)} km à ${fmt(LAND_RATE)} par tonne et par km` : 'transport : pas de liaison',
        ];
        const others = r.buyers.slice(1, 4).map(b => `${MARKETS[b.country].name} ${fmt(b.price)} (${b.from})`);
        html += `<tr class="fold-item"><td colspan="11"><small>Une unité ${P.name} : ${parts.join(' ; ')}. ${r.T.techs.length ? `Améliorations au point comptées : ${r.T.techs.map(k => TECHS[k].name).join(', ')}.` : 'Aucune amélioration au point.'}`
          + `${r.imports ? ` Importé : parité ${fmt(r.parityPort)} au port d’arrivée (prix mondial, fret, douane), ${fmt(r.parityPlace)} ${P.name}.` : ''}`
          + `${r.atPort !== null && r.best ? ` À l’export, rendu au port ${fmt(r.atPort)} face à ${fmt(r.best.price)} chez ${MARKETS[r.best.country].name}.` : ''}${others.length ? ` Autres acheteurs connus : ${others.join(', ')}.` : ''}</small></td></tr>`;
      }
    }
  }
  html += '</table>';
  const unknown = Object.keys(MARKETS).filter(c => !(state.marketFiles || {})[c]);
  if (unknown.length) html += `<p>Prix des acheteurs inconnus pour ${unknown.map(c => MARKETS[c].name).join(', ')} : à faire connaître par une mission (étude de marché). ${goBtn('Relations extérieures', 'foreign', 'Missions', 'Préparer une mission')}</p>`;
  html += `<p>Historique des prix intérieurs : ${goBtn('Prix intérieurs', 'commerce', 'Marché intérieur', 'Prix')}</p>`;
  return html + note(`Coût théorique : un site type à son effectif de départ, aux rendements du moment (améliorations au point comptées en plein), salaires, intrants (chacun à son propre coût théorique quand sa filière existe, sinon au prix du marché), usure des outils, sans marge ; puis le transport jusqu’au lieu choisi, depuis le site du pays le plus proche (ou le gisement confirmé), à ${fmt(LAND_RATE)} par tonne et par km. Prix réel : le prix intérieur et le coût de revient moyen des producteurs sur 8 semaines. Parité import : prix mondial, fret et douane au port d’arrivée, plus le transport jusqu’au lieu. Acheteur : le meilleur prix départ Rasi connu (contrat, accord, offre, étude de marché) ; le prix des autres pays reste inconnu tant qu’une mission ne l’a pas rapporté. Chiffres non retouchés : si une filière n’est compétitive que loin des ports, ou pas du tout, c’est ce que disent les paramètres.`);
}
// ---------- Économie › Production et coûts › Chaîne de prix (lot R10) ----------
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
function priceChainHtml() {
  if (!hqBuilt('economy')) return `<h3>Chaîne de prix</h3><p><span class="stamp">Bloqué</span> Pas d’étude des prix tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}).</p>`;
  const goods = domesticGoods().filter(g => state.facilities.some(f => !f.ruin && siteGood(f) === g));
  if (!goods.length) return '<h3>Chaîne de prix</h3><p>Aucun site ne produit encore : la chaîne se lit dès le premier site en activité.</p>';
  const v = x => x === null || x === undefined ? '—' : fmt(x), sg = m => m === null ? '—' : fmtSigned(m);
  let html = '<h3>Chaîne de prix</h3><p>De l’étranger au ménage, par unité du bien, pour chaque bien produit à Rasi. Cliquer sur un bien montre ses sites un par un.</p>';
  html += '<table class="grid fold"><tr><th rowspan="2">Bien</th><th colspan="4">Importé, rendu au port</th><th rowspan="2">Prix intérieur</th><th colspan="4">Producteurs (8 sem.)</th><th colspan="3">Commerce</th></tr>'
    + '<tr><th>Prix mondial</th><th>Fret</th><th>Douane</th><th>Parité</th><th>Coût variable</th><th>Coût complet</th><th>Marge variable</th><th>Marge complète</th><th>Le commerçant paie</th><th>Prix demandé</th><th>Marge</th></tr>';
  for (const g of goods) {
    const r = priceChainRow(g), det = ui.chainGood === g, P = r.parts, unit = GOODS[g].unit.replace(/s$/, '');
    const tm = r.trader ? r.trader.asks / Math.max(1e-9, r.trader.buys) - 1 : null;
    const cls = m => m === null ? '' : m < 0 ? 'neg' : 'pos';
    html += `<tr class="fold-item" data-action="chain-good" data-key="${g}" style="cursor:pointer" title="${det ? 'Replier' : 'Voir les sites'}"><td>${det ? '▾' : '▸'} ${GOODS[g].name} <small>(${unit})</small></td>`
      + (P ? `<td>${fmt(P.world)}</td><td>${fmt(P.freight)}</td><td>${fmt(P.duty)}</td><td>${fmt(P.parity)}${P.land > 0.005 ? `<br><small>dont charroi ${fmt(P.land)}</small>` : ''}</td>` : '<td colspan="4"><small>ne s’importe pas</small></td>')
      + `<td><b>${fmt(r.price)}</b></td><td>${v(r.variable)}</td><td>${v(r.cost)}${r.unit.idle > 0.005 ? `<br><small class="${r.unit.idle > 0.05 * r.cost ? 'warn' : ''}">dont ${fmt(r.unit.idle)} de salaires sans travail</small>` : ''}</td>`
      + `<td class="${cls(r.marginVariable)}">${sg(r.marginVariable)}</td><td class="${cls(r.margin)}">${sg(r.margin)}</td>`
      + (r.trader ? `<td>${fmt(r.trader.buys)}</td><td>${fmt(r.household)}</td><td>${fmtSigned(tm * 100)} %</td>` : '<td colspan="3"><small>pas en boutique</small></td>') + '</tr>';
    if (!det) continue;
    const head = [...COST_VARIABLE, ...COST_FIXED].map(([, n]) => `<th>${n}</th>`).join('');
    let body = '';
    for (const { f, s } of r.sites) {
      const mgV = s.unitVariable === null ? null : r.price - s.unitVariable, mg = s.unit === null ? null : r.price - s.unit, why = [];
      if (s.perUnit.idle > 0.1 * (s.unit || 1)) why.push('ouvriers payés sans travail');
      if (s.perUnit.transport > 0.3 * r.price) why.push('transport lourd');
      if (s.perUnit.inputs > 0.5 * r.price) why.push('intrants chers');
      if (s.perUnit.wear > 0.1 * r.price) why.push('outils');
      if (f.techIdle) why.unshift('en chômage technique');
      body += `<tr><td>${f.firm ? siteOwnerName(f) : `${siteOwnerName(f)} ${cellName(f)}`}</td><td>${fmtP(Object.values(f.workers || {}).reduce((a, n) => a + n, 0))} / ${fmtP(Object.values(f.wanted || {}).reduce((a, n) => a + n, 0))}</td><td>${fmt(s.perWeek)}</td>`
        + [...COST_VARIABLE, ...COST_FIXED].map(([k]) => `<td>${v(s.perUnit[k])}</td>`).join('') + `<td><b>${v(s.unitVariable)}</b></td><td><b>${v(s.unit)}</b></td><td class="${cls(mgV)}">${sg(mgV)}</td><td class="${cls(mg)}">${sg(mg)}</td>`
        + `<td><small>${s.unit === null ? 'rien produit sur la période' : why.join(' ; ') || (mg < 0 ? (mgV < 0 ? 'prix sous le coût variable' : 'prix sous le coût complet') : 'rentable')}</small></td></tr>`;
    }
    html += `<tr class="fold-item"><td colspan="14"><table class="grid"><tr><th>Site</th><th>Ouvriers (pourvus / voulus)</th><th>Production par semaine</th>${head}<th>Coût variable</th><th>Coût complet</th><th>Marge variable</th><th>Marge complète</th><th>Pourquoi</th></tr>${body || '<tr><td colspan="13"><small>aucun relevé encore</small></td></tr>'}</table></td></tr>`;
  }
  html += '</table>';
  html += `<p>Prix et historique : ${goBtn('Prix intérieurs', 'commerce', 'Marché intérieur', 'Prix')} · coût théorique et comparaison avec l’étranger : ${goBtn('Structure des coûts', 'economy', 'Production et coûts', 'Structure des coûts')}</p>`;
  return html + note(`Prix mondial, fret (avec la marge du vendeur étranger) et douane de la route la moins chère jusqu’au port d’arrivée : c’est le plafond du prix intérieur. Coût variable : ce que coûte une tonne de plus (salaires des ouvriers qui ont travaillé, intrants, charroi du site jusqu’à l’entrepôt, outils usés), sur les 8 dernières semaines. Coût complet : en plus, les salaires payés sans travail (stock du site plein, quota, repos, forêt épuisée) et l’amortissement du site (de quoi le rebâtir, sur ${fmt(ACCOUNTING.siteLifeYears)} ans). Un producteur produit tant que le prix couvre le coût variable ; il reste et grandit quand il couvre le coût complet. Le commerçant : ce qu’il a payé son stock et le prix qu’il demande, en moyenne pondérée par son stock ; la Société de distribution revend à son coût rendu plus ${fmt(DISTRIBUTION.margin * 100)} %.`);
}
const hintsText = c => Object.entries(c.hints || {}).sort((a, b) => hintRank[b[1]] - hintRank[a[1]]).map(([t, l]) => `${DEPOSITS[t].toLowerCase()} ${HINT_NAMES[l]}`).join(', ');

// Logement (Intérieur)
function housingHtml() {
  const hs = housingState(), W = state.housingWk || {}, M = state.lastHousingMonth || state.housingMonth || {};
  const placesT = Object.values(state.places || {}).reduce((t, n) => t + n, 0);
  let html = '<h3>Logement</h3><table>';
  const durableT = Object.values(state.placesDurable || {}).reduce((t, n) => t + n, 0);
  html += row('Places bâties', `${fmt(placesT)} (dont ${fmt(durableT)} en briques, ${fmt(placesT - durableT)} en bois)`);
  html += row('Logés en camp', fmt(hs.capacity - placesT));
  html += row('Population', fmtP(hs.pop));
  html += row('Habitat précaire', `<span class="${hs.total > 0 ? 'warn' : ''}">${fmt(hs.total)}</span>`);
  html += row('Bâties la semaine dernière', `${fmt(W.built || 0)} places (${fmt(W.cost || 0)})${W.builtDurable ? `, dont ${fmt(W.builtDurable)} en briques` : ''}`);
  html += row(`Mois ${state.lastHousingMonth ? 'écoulé' : 'en cours'}`, `${fmt(M.built || 0)} places bâties, ${fmt(M.cost || 0)} de matériaux achetés${M.builtDurable ? ` (${fmt(M.builtDurable)} places en briques)` : ''}${M.decayed >= 0.5 ? `, ${fmt(M.decayed)} places dégradées` : ''}`);
  html += row('Entretien (par mois)', `${fmt((W.upkeep || 0) * WEEKS_PER_MONTH)} places refaites (${fmt((W.upkeepCost || 0) * WEEKS_PER_MONTH)})`);
  html += row('Coût d’une place en bois', `${fmt(placeCost())} (${Object.entries(HOUSING.perPlace).map(([g, q]) => `${fmt(q * 1000)} kg ${ofGood(g)}`).join(' et ')}) ; entretien ${fmt(HOUSING.upkeepYear * 100)} % par an`);
  html += row('Coût d’une place en briques (villes)', `${fmt(Object.entries(HOUSING.durable.perPlace).reduce((t, [g, q]) => t + q * sndPrice(g), 0))} (${Object.entries(HOUSING.durable.perPlace).map(([g, q]) => cargo(g, q)).join(', ')}) ; entretien ${fmt(HOUSING.durable.upkeepYear * 100)} % par an`);
  if (W.durableShort) html += row('Briques', `<span class="warn">${W.durableShort}</span>`);
  if (W.why) html += row('Blocage', `<span class="warn">${W.why}</span>`);
  html += '</table>';
  const cells = state.cells.filter(c => c.pop > 0 || placesAt(c) > 0);
  if (cells.length) html += '<table class="grid"><tr><th>Case</th><th>Habitants</th><th>Places</th><th>Lots</th><th>État présent</th></tr>'
    + cells.map(c => `<tr><td>${cellName(c)}${townAt(c) ? ' · ' + townAt(c).name : isCapital(c) ? ' · capitale' : c.hamlet ? ' · hameau' : ''}</td><td>${fmtP(c.pop)}</td><td>${fmt(placesAt(c))}</td><td>${fmt(lotsAt(c))}</td><td>${statePresent(c) ? 'oui' : '<span class="warn">non</span>'}</td></tr>`).join('') + '</table>';
  const ports = allPorts().filter(P => quayShed(P) > 0);
  if (ports.length) html += `<p>Zone du quai : ${ports.map(P => `${depotById(P.depotId).name} ${fmt(quayShed(P))} t de planches par mois${P.shedShort ? ' <span class="warn">(abris délabrés : quai à ' + fmt(QUAY_SHEDS.shortQuay * 100) + ' %)</span>' : ''}`).join(' ; ')} (Commerce).</p>`;
  return html + note(`Chaque habitant a besoin d’une place. Les ménages bâtissent sur leur épargne, en briques dans les villes (capitale, bourgs) quand les briques, les planches et le calcaire sont à portée, en bois sinon, (celle de la semaine et ${fmt(HOUSING.reserveShareWeek * 100)} % de la réserve privée au plus), jusqu’à ${fmt(HOUSING.maxPlacesPerWeek)} places par semaine, là où l’État est présent (bâtiment public ou couverture) et dans la limite des lots (capitale ${fmt(HOUSING.capitalLots)}, bourg ${fmt(TOWN.housing)}, ailleurs ${fmt(HOUSING.unplannedLots)}). Le bois vient des entrepôts à moins de ${fmt(HOUSING.reachCartDays)} jours de charrette ; l’entretien refait ${fmt(HOUSING.upkeepYear * 100)} % du stock par an. Sans épargne ou sans bois : habitat précaire.`);
}

// Commission de tutelle : les cinq axes d'aujourd'hui, les cinq membres et leur dernier vote, les demandes en cours, les faits de l'année
const mandateDeadline = year => `1er janvier ${START.year + year}`;
function commissionSummary() {
  const T = tutorState(), y = tutorYear(), A = tutorAxes(), o = T.opinions[0], tag = v => `<b class="${tutorMark(v)[1]}">${tutorMark(v)[0]}</b>`, past = state.day >= tutorDate(TUTOR.meet), next = Math.max(TUTOR.first, past ? y + 1 : y);
  let html = kpis([['Dernier avis', o ? `${paraUp(TUTOR.words[o.verdict])} <small>${o.year}</small>` : 'aucun encore', o ? { favorable: 'pos', defavorable: 'neg' }[o.verdict] || '' : ''],
    ['Dotation de l’année', `${fmt(currentEndowment())}${tutorFactor(y) === 1 ? '' : ` <small>${fmtSigned(Math.round((tutorFactor(y) - 1) * 100))} %</small>`}`], ['Prochain rapport', shortDate(tutorDate(TUTOR.report, next))], ['Prochain avis', shortDate(tutorDate(TUTOR.meet, next))]]);
  html += `<div class="tu"><div class="tu-axes"><h4>Ce qu’elle verrait aujourd’hui, et ce qu’elle attend</h4>${A.map(a => `<section><header><b>${a.name}</b>${tag(a.score)}</header><table>${a.lines.map(l => `<tr><td>${l.label}</td><td class="${l.v < TUTOR.fail ? 'neg' : l.v < TUTOR.pass ? 'warn' : ''}">${l.value}</td><td>${l.want}</td></tr>`).join('')}</table></section>`).join('')}</div>`;
  const V = o ? o.votes : tutorMembers(y).map(([who, look, n]) => ({ who, n, say: null, why: `regarde d’abord : ${TUTOR.axes[look].toLowerCase()}` }));
  const asks = [...T.asks.map(a => { const K = TUTOR_ASKS[a.kind]; return [K.name, `${K.say(K.now())}, pour ${K.say(a.goal)}`, a.until]; }), ...(T.law ? [['Une loi', `« ${changesText(T.law.changes)} »`, T.law.until]] : [])], facts = T.facts.filter(f => f.day > T.met).slice(0, 5);
  html += `<div class="tu-side"><section><h4>Les cinq voix${o ? `, en ${o.year}` : ''}</h4>${V.map(v => `<div class="co-row"><span>${v.who}${v.n > 1 ? `, ${fmtP(v.n)} voix` : ''}<small>${esc(v.why)}</small></span>${v.say === null ? '' : `<b class="${v.say > 0 ? 'st-pour' : v.say < 0 ? 'st-contre' : 'st-reserve'}">${v.say > 0 ? 'pour' : v.say < 0 ? 'contre' : 'réservé'}</b>`}</div>`).join('')}</section>`
    + `<section><h4>Ce qu’elle attend de nous</h4>${asks.length ? asks.map(([n, t, d]) => `<div class="co-row"><span>${n}<small>${t}</small></span><b>${shortDate(d)}</b></div>`).join('') : '<p>Aucune demande en cours.</p>'}<p>${goBtn('Voir les échéances du Mandat', 'governor', undefined, undefined, 'Mandat')}</p></section>`
    + `<section><h4>Les faits retenus cette année</h4>${facts.length ? facts.map(f => `<div class="co-row"><span>${esc(f.text)}</span><b class="${f.w > 0 ? 'st-pour' : 'st-contre'}">${f.w > 0 ? 'pour nous' : 'contre nous'}</b></div>`).join('') : '<p>Rien pour l’instant.</p>'}</section></div></div>`;
  return html;
}

// Économie : stratégie et grands choix
// Industrie et Mines : ce que leurs sites font (le détail est dans leurs directions)
function sitesKpis(m) {
  const types = DIRECTIONS[m].flatMap(d => d.sites), sites = state.facilities.filter(f => types.includes(f.type) && !f.ruin);
  const workers = sites.reduce((t, f) => t + Object.values(f.workers || {}).reduce((a, n) => a + n, 0), 0);
  const value = sites.reduce((t, f) => t + (f.lastOutput || 0) * WEEKS_PER_MONTH * marketPrice(FACILITIES[f.type].output), 0);
  const stopped = sites.filter(f => !(f.lastOutput > 1e-9)).length;
  return [['Sites', fmt(sites.length)], ['Ouvriers', fmtP(workers)], ['Production / mois', fmt(value)], ['Sites à l’arrêt', fmt(stopped), stopped ? 'neg' : '']];
}
// Le marché des commandes publiques (12 décembre 2026) : les Ateliers et Chantiers, leurs carnets, les commandes ouvertes
function ateliersHtml() {
  if (!ateliers().length) return '';
  const PROF = { workers: 'les travailleurs d’abord', margin: 'la marge d’abord', productivity: 'la productivité d’abord' };
  // Le carnet national (13 décembre 2026) : la capacité, le travail en attente, les mois d'attente ; l'ordre public de priorité
  const capQ = ateliers().reduce((t, a) => t + atelierCapQ(a), 0), backQ = ateliers().reduce((t, a) => t + atelierBacklogWeeks(a) * atelierCapQ(a), 0), full = ateliers().filter(a => atelierBacklogWeeks(a) > ATELIERS.maxBacklogWeeks).length;
  const pr = state.atelierPriority || 0;
  let h = '<h4>Ateliers et Chantiers : commandes publiques</h4>' + kpis([['Capacité', `${fmt(capQ)} semaines de Q par semaine`], ['Carnet national', `${fmt(backQ)} semaines de Q`], ['Attente moyenne', `${fmt(capQ > 0 ? backQ / capQ / WEEKS_PER_MONTH : 0)} mois`, backQ / Math.max(1e-9, capQ) > ATELIERS.autoMaxWeeks ? 'neg' : ''], ['Ne répondent plus', full ? `${fmt(full)} Atelier${full > 1 ? 's' : ''} (carnet de plus de 6 mois)` : 'aucun']])
    + `<p>Priorité des commandes : ${ATELIERS.priorities.map((t, k) => `<button class="small${k === pr ? ' on' : ''}" data-action="atelier-priority" data-k="${k}">${t}</button>`).join(' ')} <small>La classe choisie passe avant les autres, puis la date promise. Un carnet plein : Bahari monte sa marge, Irin fait des heures supplémentaires (+25 %, payées 1,5 fois), Visiwani bâtit un hall dès 2 mois ; au-delà de 6 mois, un Atelier ne répond plus. Les districts et le privé attendent quand leurs machines arriveraient après 6 mois.</small></p>`
    + '<table class="grid"><tr><th>Atelier</th><th>Fondateur</th><th>Niveau</th><th>Caisse</th><th>Carnet</th><th>Marge du jour</th><th>Ouvriers Q / N</th><th>Salaires fixes dans ses prix</th><th>Retard moyen</th></tr>';
  h += ateliers().map(a => `<tr><td>${a.name}</td><td>${a.origin} : ${PROF[a.profile]}</td><td>${fmt(a.level)}</td><td class="${a.cash < 0 ? 'warn' : ''}">${fmt(a.cash)}</td><td>${fmt(atelierBacklogWeeks(a))} sem.${a.overtime ? ' · heures sup.' : ''}</td><td>${fmt(atelierMargin(a) * 100)} %</td><td>${fmtP(a.staffQ || 0)} / ${fmtP(a.staffN || 0)}</td><td>+${fmt((a.overhead || 0) * 100)} %</td><td>${fmt(a.slip || 0)} sem.</td></tr>`).join('') + '</table>';
  const open = (state.orders || []).filter(o => o.status === 'open' || state.day - (o.doneDay || 0) < 60).slice(-8);
  if (open.length) h += '<table class="grid"><tr><th>Client</th><th>Commande</th><th>Atelier</th><th>Prix</th><th>Livré</th><th>Date promise</th></tr>'
    + open.map(o => `<tr><td>${orderClientName(o.client)}</td><td>${prodLabel(o.product, o.qty)}</td><td>${(ateliers().find(a => a.id === o.atelier) || {}).name || ''}</td><td>${fmt(o.price)}</td><td>${fmtP(o.done)} / ${fmtP(o.qty)}</td><td class="${o.lateWeeks ? 'warn' : ''}">${shortDate(o.dueDay)}${o.lateWeeks ? ` · ${fmt(o.lateWeeks)} sem. de retard` : ''}</td></tr>`).join('') + '</table>';
  return h;
}
function industrySummary() {
  return ateliersHtml() + kpis(sitesKpis('industry')) + `<p>Production, consommation et stock de leurs biens : ${goBtn('Bilan par bien', 'economy', 'Production et coûts', 'Bilan par bien')} · ce que coûte chaque produit : ${goBtn('Structure des coûts', 'economy', 'Production et coûts', 'Structure des coûts')}</p>`;
}
function minesSummary() {
  const P = prospectState();
  return kpis([...sitesKpis('mines'), ['Équipes de prospection', fmt(P.teams || 0)], ['Campagnes en cours', fmt(liveCampaigns().length)], ['Gisements confirmés', fmt(state.cells.filter(c => c.found).length)]]);
}
function economySummary() {
  const a = weeklyAccounts();
  const own = a.own / (a.own + a.endowment || 1);
  const hh = state.hh;
  let html = kpis([
    ['Recettes propres', fmt(own * 100) + ' % des recettes'],
    ['Exploitations', fmt(state.facilities.length)],
    ['Marge réalisée des entreprises', fmtSigned(enterprisesMarginWeek() * WEEKS_PER_MONTH) + ' / mois', enterprisesMarginWeek() < 0 ? 'neg' : 'pos'],
    ['Revenu des ménages', hh ? fmt(hh.income * WEEKS_PER_MONTH) + ' / mois' : '—'],
    ['Couverture alimentaire', hh ? fmt(hh.coverage * 100) + ' %' : '—', hh && hh.coverage < 0.9 ? 'neg' : ''],
    ...constructionKpi(),
  ]);

  html += `<p>Entreprises publiques : comptes, leviers, politique du capital ${goBtn('Veille économique', 'holdings')}</p>`;

  // Prix du marché intérieur : parité importation
  html += '<h3>Prix du marché (au port)</h3><table class="grid"><tr><th>Bien</th><th>Prix mondial</th><th>Meilleure route</th><th>Fret</th><th>Douane</th><th>Parité import</th><th>Prix du marché</th></tr>';
  for (const g of stockGoods().filter(x => !GOODS[x].exportOnly)) {
    const b = bestRoute(g);
    if (!b) continue;
    const cif = cifAt(b.route, g);
    html += `<tr><td>${GOODS[g].name} <small>(${GOODS[g].unit === 't' ? 'la t' : 'la caisse'})</small></td><td>${fmt(GOODS[g].importPrice * sellsAt(b.route, g))}</td><td>${ROUTES[b.route].name}</td><td>${fmt(ROUTES[b.route].freightPerTon * GOODS[g].tons)}</td><td>${fmt(cif * customsRate())}</td><td>${fmt(b.cost)}</td><td><b>${fmt(marketPrice(g))}</b>${state.prices && state.prices[g] ? ' <small>(prix intérieur)</small>' : ''}</td></tr>`;
  }
  html += '</table>' + note(`Les producteurs vendent au prix du marché : le prix intérieur pour un bien produit à Rasi (Commerce, « Prix intérieurs »), sinon la parité import ; elles paient le transport jusque-là (${fmt(LAND.costPerTonKm)} par tonne et par km). Un site mal relié au port peut donc perdre de l’argent.`);

  // Ménages et commerçants
  if (hh) {
    const m = WEEKS_PER_MONTH;
    const blind = what => `<p><span class="stamp">Bloqué</span> Pas de ${what} tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
    html += '<div class="cols"><div><h3>Ménages</h3>';
    if (!hqBuilt('economy')) html += blind('compte des revenus des ménages') + '<h3>Panier (par mois)</h3>' + blind('relevé du panier des ménages');
    else {
    html += '<table>';
    html += row('Actifs', `${fmtP(hh.actives)} dont ${fmtP(hh.employed)} salariés et ${fmtP(hh.independents)} indépendants`);
    html += row('Salaires reçus', fmt(hh.wages * m) + ' / mois');
    html += row('Revenu des indépendants', fmt(hh.independent * m) + ' / mois');
    html += row('Loyers, charroi et marges', fmt(hh.profits * m) + ' / mois');
    html += row('Impôt payé', fmtSigned(-hh.tax * m) + ' / mois');
    if (hh.dtax) html += row('Impôt du district', fmtSigned(-hh.dtax * m) + ' / mois');
    html += '</table><h3>Panier (par mois)</h3><table>';
    // Ressources en monnaie : le revenu disponible (après impôt et envois des contractuels), plus l'épargne puisée pour manger
    const drawn = hh.drawn || 0, base = hh.disposable + drawn;
    html += row('Revenu disponible', fmt(hh.disposable * m));
    if (drawn * m >= 0.5) html += row('<span class="warn">Puisé dans l’épargne</span>', `<span class="warn">${fmt(drawn * m)}</span>`);
    for (const [k, label] of [['food', 'Alimentation achetée (d’abord)'], ['rent', 'Logement (entretien, construction, loyer des locataires)'], ['energy', 'Énergie (bois de chauffe)'], ['goods', 'Biens (vêtements, savon, divers)'], ['savings', 'Épargne']]) {
      if (!(hh.spent[k] * m >= 0.5)) continue;
      html += row(label, fmt(hh.spent[k] * m) + (base > 0 ? ` <small>(${fmt(hh.spent[k] / base * 100)} %)</small>` : ''));
    }
    if ((hh.kindValue || 0) * m >= 0.5) html += row('<small>Récolte mangée en nature (hors monnaie)</small>', `<small>${fmt(hh.kindValue * m)}</small>`);
    html += '</table>';
    if (hh.cuts.mobility + hh.cuts.energy > 0.5) html += `<p class="warn">Revenu trop juste : ${fmt((hh.cuts.mobility + hh.cuts.energy) * m)} par mois pris sur la mobilité et l’énergie pour manger.</p>`;
    }
    html += '</div><div><h3>Alimentation</h3><table>';
    html += row('Besoin', `${fmt(hh.needT * m)} t / mois <small>(${fmt(HOUSEHOLDS.foodNeedTPerUCMonth * 1000)} kg par unité de consommation ; 2,8 unités par ménage de 4)</small>`);
    html += row('Récolte mangée en nature', `${fmt((hh.kindT || 0) * m)} t`);
    html += row('Vivres des indépendants', `${fmt(hh.supply.indepT * m)} t`);
    html += row('Fermes publiques', `${fmt(hh.supply.farmT * m)} t`);
    html += row('Pêcheries', `${fmt((hh.supply.fishT || 0) * m)} t de poisson`);
    html += row('Importées par les commerçants', `${fmt(hh.supply.importT * m)} t`);
    html += row('<b>Couverture</b>', `<b>${fmt(hh.coverage * 100)} %</b>`);
    html += '</table><h3>Commerçants</h3><table>';
    html += row('Ventes aux ménages', fmt(hh.traderSales * m) + ' / mois');
    html += row('Marge', fmt(hh.traderMargin * m) + ' / mois');
    html += row('Commerçants', `${fmtP(merchantCount())} dont ${fmtP((state.merchants || []).filter(x => x.specialty === 'materials').length)} marchand${(state.merchants || []).filter(x => x.specialty === 'materials').length > 1 ? 's' : ''} de matériaux`);
    html += '</table>' + note('Le détail (marchés, places, prix de chacun) est au Commerce, page « Marché intérieur ».') + '</div></div>';
  }
  html += note('Le cahier des charges exige des recettes propres couvrant 70 % du budget ordinaire en l’an 10.');
  return html;
}

// Économie › Secteur privé › Santé du secteur privé : par société, puis les dossiers en attente et les décisions récentes (lot R3)
function privateHealthHtml() {
  const firms = state.firms || [], m = WEEKS_PER_MONTH, F = state.privFin || {};
  let html = '<h3>Santé du secteur privé</h3>';
  if (!firms.length) html += note('Aucune société privée.');
  else {
    html += '<table class="grid"><tr><th>Société</th><th>Activité</th><th>État</th><th>Production / mois</th><th>Marge / mois</th><th>Trésorerie</th><th>Prêt restant</th><th>Mensualité</th><th>Défense</th></tr>';
    for (const x of firms) {
      const f = x.facilityId ? facilityById(x.facilityId) : null;
      const proj = state.projects.find(p => p.firmId === x.id && p.status === 'active');
      const st = x.closed ? '<span class="warn">en faillite</span>' : proj ? `chantier ${fmt(proj.progress * 100)} %${proj.type === 'expand' ? ' (agrandissement)' : ''}` : f && !f.ruin ? (f.blockers.length ? `<span class="warn">${f.blockers[0]}</span>` : 'en activité') : '—';
      const operating = Number.isFinite(x.commissionedDay);
      const mens = x.loan > 0 ? (operating ? `${fmt(x.loanPayment || privateMonthlyPayment(x.loan))}<br><small>${fmt(x.loanMonthsPaid || 0)} / ${fmt(PRIVATE.loanTermMonths)} payées${x.paymentShortfall > 0.5 ? ' · <span class="warn">en retard</span>' : ''}</small>` : '<small>à la mise en service</small>') : '—';
      html += `<tr><td><b>${x.name}</b></td><td>${FACILITIES[x.type].name}</td><td>${st}</td><td>${f && !f.ruin && !x.closed ? cargo(FACILITIES[x.type].output, x.week.output * m) : '—'}</td><td>${x.closed ? '—' : fmtSigned(margin(x.week) * m)}</td><td class="${x.cash < 0 ? 'warn' : ''}">${fmt(x.cash)}${x.committedProjectCash > 1 ? `<br><small>dont ${fmt(x.committedProjectCash)} réservés au chantier</small>` : ''}</td><td>${fmt(x.loan)}${x.extraRepaid > 0.5 ? `<br><small>${fmt(x.extraRepaid)} remboursés d’avance</small>` : ''}</td><td>${mens}</td><td class="${(x.unpaidMonths || 0) >= 1 ? 'warn' : ''}">${x.closed ? '—' : inGrace(x) ? 'sursis' : (x.unpaidMonths || 0) > 0 ? `impayés ${fmt(x.unpaidMonths)} / ${fmt(PRIVATE.defaultMonths)}` : x.distress === 2 ? 'au plancher' : x.distress === 1 ? 'vente à prix bas' : '—'}</td></tr>`;
    }
    html += '</table>';
  }
  html += '<h3>Dossiers d’investissement</h3>';
  const queue = state.privateFinanceQueue || [], hist = state.privateFinanceHistory || [];
  html += `<p>Depuis le début : ${fmt(F.filed || 0)} déposés, ${fmt(F.funded || 0)} versés, ${fmt(F.refused || 0)} refusés. Mensualités payées en entier : ${fmt(F.installmentsPaid || 0)} sur ${fmt(F.installments || 0)} ; remboursements anticipés : ${fmt(F.early || 0)} (${fmt(F.earlyPaid || 0)}).</p>`;
  if (queue.length) html += '<table class="grid"><tr><th>Dossier</th><th>Déposé le</th><th>Décision le</th></tr>' + queue.map(q => `<tr><td>${privateRequestLabel(q)}${q.x != null ? ` en ${cellName(cellAt(q.x, q.y))}` : ''}</td><td>${shortDate(q.requestedDay)}</td><td>${shortDate(q.dueDay)}</td></tr>`).join('') + '</table>';
  else html += note('Aucun dossier en attente.');
  if (hist.length) html += '<h4>Décisions récentes</h4><table class="grid"><tr><th>Dossier</th><th>Décidé le</th><th>Résultat</th><th>Raison</th></tr>' + hist.slice(0, 12).map(q => `<tr><td>${privateRequestLabel(q)}</td><td>${shortDate(q.resolvedDay)}</td><td>${q.status === 'funded' ? 'versé' : '<span class="warn">refusé</span>'}${q.amount ? ` <small>(${fmt(q.amount)})</small>` : ''}</td><td><small>${q.reason}</small></td></tr>`).join('') + '</table>';
  return html + note(`Un investisseur décidé dépose un dossier ; l’épargne privée (réserve : ${fmt(state.debt.reserve)}) le décide ${fmt(PRIVATE.requestDelayMonths)} mois plus tard, si le site est toujours possible et si elle garde ${fmt(PRIVATE.keepReserveMonths)} mois de dépenses de l’État. Le prêt couvre le chantier et ${fmt(PRIVATE.workingCapitalMonths)} mois de salaires de fonds de roulement ; il s’amortit sur ${fmt(PRIVATE.loanTermMonths)} mois à mensualité fixe, dont la première tombe à la mise en service du site (les mois de pertes ne se comptent aussi qu’à partir de là). La société rembourse d’avance la moitié de son bénéfice après impôt (${fmt(state.corporateTaxRate * 100)} %), au-delà de sa trésorerie protégée. Un agrandissement est budgété au devis plus ${fmt(PRIVATE.expansionOverrunShare * 100)} % de provision : d’abord les fonds propres, puis un crédit complémentaire ; à la fin du chantier, le crédit non utilisé retourne à l’épargne. Ce sont des affaires privées : le joueur ne décide rien.`);
}
// Économie › Secteur privé › Signaux d'investissement : par filière, la demande non servie estimée, puis la demande des ménages sur les marchés (lot R3)
function privateSignalsHtml() {
  const parts = privateSignalParts(), keys = PRIVATE_TYPE_LIST.filter(t => t in parts), sig = privateSignals(parts);
  let html = '<h3>Signaux d’investissement</h3>';
  const cols = [['manque', 'Importé ou manquant'], ['marché', 'Marchés'], ['construction', 'Construction'], ['vivres', 'Vivres'], ['pic', 'Pic d’export'], ['capacité', 'Capacité']];
  html += `<table class="grid"><tr><th>Filière</th>${cols.map(c => `<th>${c[1]}</th>`).join('')}<th>Chantiers en cours</th><th>Signal / mois</th><th>Ouverte au privé</th></tr>`;
  const open = privateTypes();
  for (const t of keys) {
    const P = parts[t], v = sig[t] || 0, top = cols.reduce((b, c) => (P[c[0]] || 0) > (P[b[0]] || 0) ? c : b, cols[0]);
    html += `<tr><td>${FACILITIES[t].name}</td>${cols.map(c => `<td>${P[c[0]] === undefined ? '—' : c === top && v > 0 ? `<b>${fmt(P[c[0]])}</b>` : fmt(P[c[0]])}</td>`).join('')}<td>${P.chantiers > 0 ? '−' + fmt(P.chantiers) : '—'}</td><td>${fmt(v)} ${P.sansIntrant ? '<small>(un intrant manque sur place)</small>' : v >= PRIVATE.minSignal ? '<span class="stamp">Au-dessus du seuil</span>' : '<small>sous le seuil</small>'}</td><td>${open.includes(t) ? 'oui' : '<span class="warn">non : sous-sol</span>'}</td></tr>`;
  }
  html += '</table>' + note(`Seuil : ${fmt(PRIVATE.minSignal)} par mois. Les composantes lisent la perspective de chaque bien (page « Bilan par bien ») : ce qui s’importe faute de stock et les manques des ateliers, la demande des ménages non servie sur les marchés, la demande projetée des matériaux de construction, la prévision des vivres (ménages, camps, contrats, moins la production et le stock commercial), le pic des contrats d’export des ${fmt(PRIVATE.lookAheadMonths)} mois qui viennent et le manque de capacité (demande attendue moins ce que le pays peut produire). Le signal est la plus forte (en gras), moins ce que produiront les sites en chantier ou déjà demandés et les invendus des producteurs : une même demande ne compte jamais deux fois.`);
  html += '<h3>Demande des ménages sur les marchés (quatre dernières semaines)</h3>';
  const markets = Object.values(state.markets || {});
  const gaps = Object.keys(GOODS).map(g => {
    const demand = markets.reduce((t, mk) => t + marketPeriod(mk, g, 'demand', 4), 0), sold = markets.reduce((t, mk) => t + marketPeriod(mk, g, 'sold', 4), 0), unmet = markets.reduce((t, mk) => t + marketPeriod(mk, g, 'unmet', 4), 0);
    return { g, demand, sold, unmet, value: marketUnmetMonthlyValue(g) };
  }).filter(x => x.demand > 1e-6).sort((a, b) => b.value - a.value);
  if (!gaps.length) return html + note('Aucune demande enregistrée sur les marchés : le tableau se remplit après les premiers achats.');
  html += '<table class="grid"><tr><th>Bien</th><th>Demandé</th><th>Vendu</th><th>Non servi</th><th>Part non servie</th><th>Valeur du manque / mois</th></tr>';
  for (const x of gaps) html += `<tr><td>${GOODS[x.g].name}</td><td>${fmt(tOf(x.g, x.demand))} t</td><td>${fmt(tOf(x.g, x.sold))} t</td><td class="${x.unmet > 1e-6 ? 'warn' : ''}">${fmt(tOf(x.g, x.unmet))} t</td><td>${fmt(x.unmet / x.demand * 100)} %</td><td>${fmt(x.value)}</td></tr>`;
  return html + '</table>' + note('Quantités tirées des achats demandés par les ménages, bien par bien (suivi des échanges par marché, Commerce). Elles nourrissent les signaux ci-dessus, sans s’ajouter une seconde fois aux importations ni aux manques des ateliers.');
}

// ---------- Économie › Programmes : les agences à gauche, celle qu'on regarde à droite ----------
const AG_WAIT = { quai: 'attend le quai', vivres: 'attend les vivres', argent: 'attend l’argent', bras: 'ne trouve pas de bras' };
const AG_STATUS = { montage: 'financement à signer', works: 'travaux', follow: 'résultat à juger', done: 'fermée' };
function programmesHtml() {
  const L = agencies().filter(a => a.kind !== 'office').sort((a, b) => agencyLive(b) - agencyLive(a) || b.born - a.born), a = L.find(x => x.id === ui.agency) || L[0], n = v => fmt(Math.round(v));
  const why = { habitants: `le pays n’a pas ${fmt(PROG.minPop)} habitants`, bras: 'personne n’est libre pour y travailler', argent: 'ni le budget ni l’épargne ne peuvent le payer' }, wish = progOnce('wish', () => Object.keys(PROGRAMMES).filter(progPending).map(k => { const c = progCheap(k), D = c && progBest(k), b = D && D.R.length ? progBlock(k, D) : 'petit'; return c && b !== 'petit' ? { n: progName(k, c.g), c: D.cost, b } : null; }).filter(Boolean)).slice(0, 7);
  const later = wish.length ? `<h4>Ce que les ministères ont en tête</h4><table class="grid"><tr><th>Programme</th><th>Coût</th><th>Aujourd’hui</th></tr>${wish.map(w => `<tr><td>${w.n}</td><td>${n(w.c)}</td><td>${w.b ? why[w.b] : 'bientôt au parapheur'}</td></tr>`).join('')}</table>` : '';
  if (!L.length) return later + note(`Aucun programme en cours. Un ministère en propose un quand un problème dépasse ${n(progBar())} (${fmt(PROG.bar * 100)} % de ce que le pays produit en un an) ; la proposition arrive au parapheur.`);
  const pct = x => { const I = x.rounds.flatMap(R => R.items); return I.length ? I.reduce((t, it) => t + (it.done ? 1 : it.p > 0 ? ((projectById(it.p) || {}).progress || 0) : 0), 0) / I.length : 0; };
  const K = PROGRAMMES[a.kind], R = a.rounds[Math.min(a.round, a.rounds.length - 1)], v = K.goal.get(a);
  const left = `<table class="grid"><tr><th>Programme</th><th>État</th><th>Fait</th><th>Caisse</th></tr>${L.slice(0, wish.length ? 8 : 14).map(x => `<tr${x === a ? ' class="sel"' : ''}><td><a href="#" data-action="agency-see" data-id="${x.id}">${x === a ? `<b>${x.name}</b>` : x.name}</a></td><td>${x.status === 'done' ? x.verdict || 'fermée' : AG_STATUS[x.status]}${x.status === 'works' && x.wait ? `<br><small>${AG_WAIT[x.wait]}</small>` : ''}</td><td>${fmt(pct(x) * 100)} %</td><td>${n(x.cash)}</td></tr>`).join('')}</table>`;
  const inn = [['Budget de l’État', a.in.budget], ['Levées', a.in.levy], ['Partenaire', a.in.partner], ['Crédits rendus', a.in.back]].filter(x => x[1] > 0.5);
  const right = `<h4>${a.name}</h4><table>${row('Étape', `${R.name} (${fmt(Math.min(a.round + 1, a.rounds.length))} sur ${fmt(a.rounds.length)})`)}${row(K.goal.label, `${goalText(K, a.start)} au départ, <b>${goalText(K, v)}</b> aujourd’hui, objectif ${goalText(K, goalTarget(K, a))}`)}${row('Coût de l’étape', `${n(R.spent || 0)} dépensés sur ${n(R.cost || roundCost(R))}${R.over ? `, dont ${n(R.over)} de dépassement` : ''}`)}${inn.map(x => row(x[0], n(x[1]))).join('')}${a.due > 1 ? row('L’État doit encore', n(a.due)) : ''}${a.partner ? row('Partenaire', `${MARKETS[a.partner.c].name} prend ${fmt(a.partner.s * 100)} % du gain des sites jusqu’en ${dateOf(a.partner.until).getUTCFullYear()}`) : ''}${a.credits.some(c => c.bal > 1) ? row('Prêté aux entreprises', n(a.credits.reduce((t, c) => t + c.bal, 0))) : ''}</table>
    <table class="grid"><tr><th>Ouvrage</th><th>Lieu</th><th>Avancement</th></tr>${R.items.filter(it => it.t !== 'pay').slice(0, 12).map(it => { const p = it.p > 0 ? projectById(it.p) : null; return `<tr><td>${p ? `<a href="#" data-action="open-project" data-id="${p.id}">${itemName(it)}</a>` : itemName(it)}</td><td>${it.x !== undefined ? cityName(cellAt(it.x, it.y)) : it.dest ? cityName(cellAt(it.dest.x, it.dest.y)) : ''}</td><td>${it.fail ? 'abandonné' : it.done ? 'fini' : p ? `${fmt(p.progress * 100)} %` : 'à venir'}</td></tr>`; }).join('')}</table>${R.items.length > 12 ? `<small>et ${fmt(R.items.length - 12)} autres</small>` : ''}`;
  return `<div class="cols2" style="display:grid;grid-template-columns:1fr 1fr;gap:28px;align-items:start"><div>${left}${later}</div><div>${right}</div></div>`;
}
function housingOfficeHtml() {
  const o = housingOffice(), n = v => fmt(Math.round(v)); if (!o) return note('L’office du logement naît avec les premières maisons bâties par un programme.');
  const live = o.leases.filter(l => l.left > 0);
  return `<h4>Office du logement</h4><table>${row('Maisons bâties', fmt(o.homes))}${row('Encore en crédit-bail', fmt(live.length * PROG.house.homes))}${row('Devenues la propriété des familles', fmt(o.sold))}${row('Paiements du mois', n(live.reduce((t, l) => t + l.week, 0) * WEEKS_PER_MONTH))}${row('En caisse', n(o.cash))}${row('En chantier', fmt(agencyProjects(o).length * PROG.house.homes) + ' maisons')}</table>` + note(`Les familles paient ${fmt(PROG.house.years)} ans, à ${fmt(PROG.house.rate * 100)} %. Avec cet argent, l’office bâtit d’autres maisons.`);
}
