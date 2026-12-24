'use strict';
// Rasi – interface : Industrie, Mines et Agriculture (revue des écrans 51 à 60, 23 décembre 2026). Le moteur est dans sim_filieres.js.
// Un résumé par branche, puis une page par branche : ses sites et la cause de chaque arrêt à gauche, ce qu'il manque au pays et de quoi bâtir à droite.

const fPc = v => v === null || v === undefined ? '—' : `<span class="${v < -0.005 ? 'neg' : ''}">${fmtSigned(Math.round(v * 100)) || '0'} %</span>`;
const branchName = g => GOODS[g].name.toLowerCase();
// Pourquoi un site s'arrête ou tourne mal, en quelques mots ; le détail au survol
function siteWhy(f) {
  if (f.ruin) return '<span class="warn">friche</span>';
  const b = (f.blockers || [])[0]; if (!b) return f.lastOutput > 1e-9 ? 'en activité' : f.herdOrder && !f.herdOrder.arrived ? 'attend son cheptel' : 'vient d’ouvrir';
  const m = b.match(/pas d’intrants \(([^)]+)\)/) || b.match(/^manque (?:d’|de )(.+?)( \(| sur | :|$)/);
  const w = m ? `manque : ${m[1]}` : /réglée sur ce qui est vendu/.test(b) ? 'pas assez de clients' : /stock du site plein|stockage/.test(b) ? 'stock plein, sans acheteur' : /ne couvre plus/.test(b) ? 'prix trop bas' : /salaires/.test(b) ? 'caisse vide' : /ouvriers? . manqu|actif/.test(b) ? 'manque d’ouvriers' : /outils/.test(b) ? 'outils usés' : /mal nourri/.test(b) ? 'bêtes mal nourries' : /pré plein/.test(b) ? 'pré plein' : b.split(/[:;(]/)[0].trim();
  return `<span class="${f.lastOutput > 1e-9 ? '' : 'warn'}" title="${esc((f.blockers || []).join(' ; '))}">${esc(w)}</span>`;
}
const siteOwner = f => { const x = f.firm && firmById(f.firm); return x ? esc(x.name) : hLink(entKeyOf(f)); };
const siteMen = f => `${fmtP(f.workers.N || 0)} / ${fmtP(maxOf(f, 'N'))}`;
function sitesTableHtml(S, max = 12) {
  if (!S.length) return '<p class="sub">Aucun site pour l’instant.</p>';
  const L = S.map(f => ({ f, r: siteResult(f) })).sort((a, b) => (a.f.lastOutput > 1e-9) - (b.f.lastOutput > 1e-9) || (a.r ? a.r.net : 0) - (b.r ? b.r.net : 0));
  return `<table class="grid even free"><tr><th>Site</th><th>Exploitant</th><th>Ouvriers</th><th>Produit par mois</th><th>Résultat</th><th>État</th></tr>${L.slice(0, max).map(({ f, r }) => `<tr><td>${facilityName(f)}</td><td>${siteOwner(f)}</td><td>${siteMen(f)}</td><td>${f.lastOutput >= 0.005 ? qtyLabel(FACILITIES[f.type].output, f.lastOutput * WEEKS_PER_MONTH) : '—'}</td><td>${r ? hNeg(r.net) : '—'}</td><td>${siteWhy(f)}</td></tr>`).join('')}</table>${L.length > max ? `<p class="sub">Et ${fmt(L.length - max)} autres, qui tournent mieux.</p>` : ''}<p class="sub">Résultat par mois, sur treize semaines. Les sites arrêtés d’abord.</p>`;
}
// Ce qu'il manque au pays, bien par bien
function needsHtml(goods) {
  const L = goods.map(goodNeed).filter(x => x.need > 0.05 || x.prod > 0.05);
  return '<h4>Ce que le pays demande, par mois</h4>' + (L.length ? `<table class="grid even free"><tr><th></th><th>Fait ici</th><th>Demandé</th><th>Importé</th></tr>${L.map(x => `<tr><td>${GOODS[x.g].name} <small>(${GOODS[x.g].unit})</small></td><td>${eQ(x.prod)}</td><td>${eQ(x.need)}</td><td>${x.imp > 0.05 ? `<span class="warn">${eQ(x.imp)}</span>` : '—'}</td></tr>`).join('')}</table>` : '<p class="sub">Personne n’en demande aujourd’hui.</p>');
}
// De quoi bâtir : le bouton, et si cela vaut la peine
function buildHtml(types) {
  const waits = types.map(t => ({ t, tpl: facilityTemplate(t), x: goodNeed(FACILITIES[t].output), idle: branchSites([t]).filter(f => !(f.lastOutput > 1e-9)).length, soon: state.projects.filter(p => p.type === facilityTemplate(t) && ['active', 'queued', 'planned'].includes(p.status)) })).filter(w => PROJECTS[w.tpl]);
  const say = w => w.idle ? `non : ${fmt(w.idle)} site${w.idle > 1 ? 's sont arrêtés' : ' est arrêté'}` : w.x.miss < 0.05 * Math.max(1, w.x.need) || w.x.need < 0.05 ? 'pas besoin' : `oui : il en manque ${cargo(w.x.g, w.x.miss)} par mois`;
  return `<h4>Bâtir</h4><table class="grid even free">${waits.map(w => { const run = w.soon.filter(p => p.status === 'active').length, k = w.soon.length; return `<tr><td>${button('prepare', PROJECTS[w.tpl].name, `data-type="${w.tpl}"`)}</td><td><small>${say(w)}${k ? ` ; ${fmt(k)} déjà prévu${k > 1 ? 's' : ''}${run ? `, ${fmt(run)} en chantier` : ''}` : ''}</small></td></tr>`; }).join('')}</table>`;
}
const branchTech = types => { const L = [...new Set(Object.keys(TECHS).filter(k => types.includes(TECHS[k].type)).map(k => TECHS[k].tree))].filter(t => RESEARCH_TREES[t]); return L.length ? `<h4>Recherche</h4><table>${L.map(t => { const all = Object.keys(TECHS).filter(k => TECHS[k].tree === t); return row(goBtn(RESEARCH_TREES[t].name, 'research', 'Arbres', RESEARCH_TREES[t].sector), `${fmt(all.filter(techDone).length)} au point sur ${fmt(all.length)}`); }).join('')}</table>` : ''; };
const branchGoods = types => [...new Set(types.map(t => FACILITIES[t].output))];
function branchPageHtml(k) {
  const d = directionOf(k), X = branchFigures(d.sites), S = branchSites(d.sites).concat(state.facilities.filter(f => d.sites.includes(f.type) && f.ruin)), low = d.sites.length > 3 && S.length < 7; // beaucoup de métiers, peu de sites : la recherche passe sous les sites, la page tient à l'écran
  return finTile([['Ventes par mois', eN(X.sales)], ['Produit par ouvrier', X.perMan === null ? '—' : eN(X.perMan)], ['Marge', X.margin === null ? '—' : fPc(X.margin), X.margin < 0 ? 'neg' : ''], ['Ouvriers', fmtP(X.workers)], ['Sites arrêtés', X.n ? `${fmt(X.stopped)} sur ${fmt(X.n)}` : '—', X.stopped ? 'neg' : '']])
    + `<div class="fin2 wide-left"><div><h3>${d.name}</h3>${sitesTableHtml(S)}${d.sites.includes('ironMine') ? grantsHtml() : ''}${low ? branchTech(d.sites) : ''}</div><div>${needsHtml(branchGoods(d.sites))}${buildHtml(d.sites)}${low ? '' : branchTech(d.sites)}</div></div>`;
}

// ---------- Le résumé d'un ministère de production ----------
// Le personnel : ce qu'il a, ce qu'il lui faut, et de quoi embaucher
function crewHtml(m) {
  const host = founded(m) ? null : ministryHost(m); if (host) return row('Personnel', `celui ${duMinistere(host)}, ${fmtP(crewTeams(host))} page${crewTeams(host) > 1 ? 's' : ''} tenue${crewTeams(host) > 1 ? 's' : ''} sur ${fmtP(crewPages(host))}`);
  const c = crewOf(m), t = crewTarget(m), nx = crewNext(m), why = nx && crewWhy(nx), txt = nx && Object.entries(nx).map(([q, n]) => `${fmtP(n)} ${q}`).join(' et ');
  return row('Personnel', `${['D', 'T', 'Q', 'N'].map(q => `${fmtP(c[q] || 0)} ${q}`).join(', ')} <small>il en faudrait ${['D', 'T', 'Q', 'N'].map(q => `${fmtP(t[q])} ${q}`).join(', ')}</small>`)
    + row('Pages tenues', `${fmtP(crewTeams(m))} sur ${fmtP(crewPages(m))}${nx ? ` ${button('crew-hire', `Embaucher ${txt}`, `data-id="${m}" ${why ? 'disabled' : ''}`)} <small>${why || `${fmt(Math.round(crewCost(nx)))} par mois`}</small>` : ''}`);
}
const branchHeadHtml = id => ministryHeader(id) + recsLineHtml(id);
// Les demandes en attente : une liste ; la réponse se donne au parapheur
function askListHtml(id) {
  const L = state.dossiers.filter(d => d.ministry === id); if (!L.length) return '';
  return `<h4>Demandes en attente</h4><table class="grid even free">${L.slice(0, 5).map(d => `<tr><td>${esc(d.title)}</td><td>depuis le ${shortDate(d.day)}</td></tr>`).join('')}</table><p class="sub">${L.length > 5 ? `Et ${fmt(L.length - 5)} autres. ` : ''}Elles se tranchent au ${button('para-open', 'parapheur', 'class="small"')}.</p>`;
}
const YEAR_GOODS = { agriculture: ['food', 'milk', 'cattle', 'fish', 'palmFruit', 'rawWood'], industry: ['sawnWood', 'bricks', 'soap', 'charcoal', 'iron', 'tools', 'meat', 'dairy', 'palmOil'], mines: ['limestone', 'clay', 'ironOre', 'coal'] };
function branchSummaryHtml(id) {
  const B = DIRECTIONS[id].filter(d => d.sites).flatMap(d => id === 'mines' ? d.sites.map(t => ({ name: FACILITIES[t].name, sites: [t], sec: d.name })) : [{ ...d, sec: d.name }]).map(d => ({ d, X: branchFigures(d.sites), I: branchInvest(d.sites) })), gdp = Math.max(1, gdpYear()), pg = v => v >= 0.5 ? `${eN(v)} <small>${fmt(Math.round(v / gdp * 1000) / 10)} %</small>` : '—';
  const a = `<h3>Par branche</h3><table class="grid even free"><tr><th></th><th>Ventes par mois</th><th>Produit par ouvrier</th><th>Marge</th><th>Investi cette année</th><th>Prévu</th><th>Arrêtés</th></tr>${B.map(({ d, X, I }) => `<tr><td>${goBtn(d.name, id, d.sec)}</td><td>${X.sales >= 0.5 ? eN(X.sales) : '—'}</td><td>${X.perMan === null ? '—' : eN(X.perMan)}</td><td>${fPc(X.margin)}</td><td>${pg(I.done)}</td><td>${pg(I.plan)}</td><td>${X.n ? `<span class="${X.stopped ? 'warn' : ''}">${fmt(X.stopped)} sur ${fmt(X.n)}</span>` : '—'}</td></tr>`).join('')}</table><p class="sub">Produit par ouvrier : la valeur qu’il fait par mois. Investissement : chantiers publics et privés, et leur part du PIB.</p>`;
  const M = state.prodYears || {}, G = YEAR_GOODS[id].filter(g => GOODS[g]).map(g => ({ g, Y: goodYears(g), x: goodNeed(g) })).filter(o => o.Y.last > 0.01 || o.Y.cur > 0.01 || o.x.need > 0.05), y = gameDate().getUTCFullYear(), late = (M.from ?? 0) > yearStartDay(y) + 7;
  const b = `<h3>Production, d’une année sur l’autre</h3>` + (G.length ? `<table class="grid even free"><tr><th></th><th>${y - 1}</th><th>${y}, à ce jour</th><th>Au rythme actuel</th><th>Demande prévue, par an</th></tr>${G.map(({ g, Y, x }) => `<tr><td>${GOODS[g].name} <small>(${GOODS[g].unit})</small></td><td>${Y.last === null ? '—' : eQ(Y.last)}</td><td>${eQ(Y.cur)}</td><td>${Y.pace === null ? '—' : `${eQ(Y.pace)}${Y.ahead === null ? '' : ` <small>${fPc(Y.ahead)}</small>`}`}</td><td>${eQ(x.need * 12)}</td></tr>`).join('')}</table>${late ? `<p class="sub">Compté depuis le ${shortDate(M.from)}.</p>` : ''}` : '<p class="sub">Rien de produit pour l’instant.</p>');
  const projs = topProjects().filter(p => p.ministry === id && statePaid(p)), run = projs.filter(p => p.status === 'active').length, need = opexNeed(id);
  const c = `<h3>Le ministère</h3><table>${crewHtml(id)}${row('Fonctionnement', need >= 0.5 ? `${fmt(Math.round(opexRunning(id)))} par mois ${goBtn('Finances', 'finance', 'Budget', 'Par ministère')}` : '—')}${row('Chantiers', projs.filter(p => p.status !== 'done').length ? `${fmt(run)} en cours, ${fmt(projs.filter(p => ['queued', 'planned'].includes(p.status)).length)} à venir ${goBtn('Voir', 'construction', null, null, 'Projets', 'm:' + id)}` : 'aucun')}</table>`;
  return a + `<div class="fin2 wide-left"><div>${b}</div><div>${c}</div></div>`;
}

// ---------- L'Agriculture : une page propre à chaque branche ----------
const agDir = i => DIRECTIONS.agriculture.find(d => d.id === i);
function forestPageHtml() {
  const F = forestFigures(), yrs = F.cut > F.grow + 0.01 ? F.now / (F.cut - F.grow) : null, S = branchSites(['logging', 'palm']).concat(state.facilities.filter(f => ['logging', 'palm'].includes(f.type) && f.ruin)), P = state.cells.filter(c => palmHa(c) > 0), ph = P.reduce((t, c) => t + palmHa(c), 0), pw = branchSites(['palm']).reduce((t, f) => t + (f.workers.N || 0), 0);
  return finTile([['Forêt debout', `${eN(F.now)} ha`], ['Perdue depuis 1860', F.first > 0 ? `${fmt(Math.round((1 - F.now / F.first) * 1000) / 10)} %` : '—', F.now < F.first * 0.8 ? 'neg' : ''], ['Coupée par an', F.cut >= 0.5 ? `${eN(F.cut)} ha` : '—'], ['Repousse par an', F.grow >= 0.5 ? `${eN(F.grow)} ha` : '—'], ['Dure encore', yrs === null ? 'sans fin' : yrs > 200 ? 'plus de 200 ans' : `${fmt(Math.round(yrs))} ans`, yrs !== null && yrs < 40 ? 'neg' : '']])
    + `<div class="fin2 wide-left"><div><h3>Coupes et palmeraies</h3>${sitesTableHtml(S, 10)}</div><div><h4>Les palmiers</h4><table>${row('Palmeraies naturelles', `${eN(ph)} ha, sur ${fmt(P.length)} cases`)}${row('Cueilleurs', `${fmtP(pw)} <small>${fmtP(P.reduce((t, c) => t + palmMaxWorkers(c), 0))} au plus</small>`)}${row('Huileries', fmt(branchSites(['oilMill']).length) + (branchSites(['palm']).length && !branchSites(['oilMill']).length ? ' <span class="warn">personne n’achète les noix</span>' : ''))}</table>${needsHtml(['rawWood', 'palmFruit'])}${buildHtml(['logging', 'palm'])}${branchTech(['logging', 'palm'])}</div></div>`;
}
// Reboisement : une direction du ministère ; ce que la forêt perd, ce qu'on replante, et quand ça donnera du bois
function reforestHtml() {
  const F = forestFigures(), P = (state.plantations || []).slice().sort((a, b) => a.grown - b.grown || a.ready - b.ready), young = P.filter(p => !p.grown), ha = L => L.reduce((t, p) => t + p.ha, 0), gap = F.cut - F.grow;
  const h = finTile([['Coupée par an', F.cut >= 0.5 ? `${eN(F.cut)} ha` : '—'], ['Repousse par an', F.grow >= 0.5 ? `${eN(F.grow)} ha` : '—'], ['Replantée', P.length ? `${eN(ha(P))} ha` : 'rien'], ['Encore jeune', young.length ? `${eN(ha(young))} ha` : 'rien'], ['La forêt recule de', gap >= 0.5 ? `${eN(gap)} ha par an` : 'rien', gap >= 0.5 ? 'neg' : 'pos']]);
  const a = `<h3>Les plantations</h3>${P.length ? `<table class="grid even free" data-limit="12"><tr><th>Case</th><th>Hectares</th><th>Plantée le</th><th>Se coupe</th></tr>${P.map(p => `<tr><td>${esc(cityName(cellAt(p.x, p.y)))} <small>${cellName(p)}</small></td><td>${fmt(p.ha)}</td><td>${shortDate(p.day)}</td><td>${p.grown ? 'depuis ' + dateOf(p.ready).getUTCFullYear() : `en ${dateOf(p.ready).getUTCFullYear()}`}</td></tr>`).join('')}</table>` : '<p>Rien n’a encore été replanté.</p>'}`;
  const b = `<h3>Le programme</h3>${agencyLineHtml(['reboiser'])}<h3>Ce que ça demande</h3><table>${row('Par case', `${fmt(PROG.plant.ha)} hectares de terre vide`)}${row('Avant de couper', `${fmt(PROG.plant.years)} ans`)}${row('Règle de coupe', goBtn('Loi sur les ressources naturelles', 'council', undefined, undefined, 'Lois'))}</table>`;
  return h + finSplit(a, b, 'half');
}
function farmPageHtml() {
  const F = farmersFigures(), hh = state.hh || {}, pub = branchSites(['farm']).filter(f => !f.firm), prv = branchSites(['farm']).filter(f => f.firm), out = L => L.reduce((t, f) => t + (f.lastOutput || 0), 0) * WEEKS_PER_MONTH, imp = goodMonth('food').imp, all = Math.max(0.01, F.harvest + out(pub) + out(prv) + imp), line = (n, who, v) => `<tr><td>${n}</td><td>${who}</td><td>${eQ(v)}</td><td>${v >= 0.05 ? `${fmtP(v / all * 100)} %` : '—'}</td></tr>`;
  return finTile([['Besoins couverts', hh.coverage === undefined ? '—' : `${fmtP(Math.min(1, hh.coverage) * 100)} %`, hh.coverage < 0.95 ? 'neg' : ''], ['Paysans indépendants', fmtP(F.n)], ['Places encore libres', fmtP(Math.max(0, F.slots - F.n))], ['Terres libres près des habitants', `${eN(F.free)} ha`], ['Prix du sac', fmt(Math.round(marketPrice('food')))]])
    + `<div class="fin2 wide-left"><div><h3>Qui nourrit le pays</h3><table class="grid even free"><tr><th></th><th>Qui</th><th>Sacs par mois</th><th>Part</th></tr>${line('Paysans indépendants', `${fmtP(F.n)} parcelles de ${fmt(indepHa())} ha`, F.harvest)}${line('Fermes publiques', `${fmt(pub.length)} sites`, out(pub))}${line('Fermes privées', `${fmt(prv.length)} sites`, out(prv))}${line('Importation', '', imp)}</table><h3>Les fermes</h3>${sitesTableHtml(branchSites(['farm']), 7)}</div>
    <div><h4>La terre</h4><table>${row('Cultivée par les indépendants', `${eN(F.ha)} ha`)}${row('Libre là où l’on habite', `${eN(F.free)} ha`)}${row('Libre dans tout le pays', `${eN(F.all)} ha`)}</table><p class="sub">Un actif sans emploi prend une parcelle libre là où il habite. Il se nourrit d’abord, et vend ce qui reste.</p>${needsHtml(['food'])}${buildHtml(['farm'])}${branchTech(['farm'])}</div></div>`;
}
function ranchPageHtml() {
  const R = branchSites(['ranch']), n = f => Math.floor(f.herd || 0), heads = R.reduce((t, f) => t + n(f), 0), cap = R.reduce((t, f) => t + ranchCapacity(f), 0), unsold = sellersOf('cattle').reduce((t, e) => t + Math.max(0, e.unsold.cattle || 0), 0), mo = (types, k = 'lastOutput') => branchSites(types).reduce((t, f) => t + (f[k] || 0), 0) * WEEKS_PER_MONTH;
  const L = R.map(f => ({ f, r: siteResult(f) })).sort((a, b) => (a.f.lastOutput > 1e-9) - (b.f.lastOutput > 1e-9) || (a.r ? a.r.net : 0) - (b.r ? b.r.net : 0));
  return finTile([['Bêtes', `${fmtP(heads)} <small>sur ${fmtP(cap)} de pré</small>`], ['Naissances par an', fmtP(heads * RANCH.growthYear)], ['Lait par mois', `${eN(mo(['ranch']))} litres`], ['Viande par mois', `${eN(mo(['slaughterhouse']))} kg`], ['Bêtes sans acheteur', fmtP(unsold), unsold > heads * 0.1 ? 'neg' : '']])
    + `<div class="fin2 wide-left"><div><h3>Les ranchs</h3>${L.length ? `<table class="grid even free"><tr><th>Ranch</th><th>Exploitant</th><th>Soigneurs</th><th>Bêtes</th><th>Lait par mois</th><th>Résultat</th><th>État</th></tr>${L.slice(0, 12).map(({ f, r }) => `<tr><td>${facilityName(f)}</td><td>${siteOwner(f)}</td><td>${siteMen(f)}</td><td>${fmtP(n(f))} <small>/ ${fmtP(ranchCapacity(f))}</small></td><td>${f.lastOutput >= 0.5 ? eN(f.lastOutput * WEEKS_PER_MONTH) : '—'}</td><td>${r ? hNeg(r.net) : '—'}</td><td>${siteWhy(f)}</td></tr>`).join('')}</table>${L.length > 12 ? `<p class="sub">Et ${fmt(L.length - 12)} autres.</p>` : ''}` : '<p class="sub">Aucun ranch.</p>'}</div>
    <div><h4>Comment marche un ranch</h4><table>${row('Il mange', `${fmt(RANCH.feed.perHeadMonth * 10)} sac de vivres par mois pour dix bêtes. Sans vivres : ni lait, ni veaux`)}${row('Il occupe', `un soigneur pour ${fmtP(RANCH.headsPerWorker)} bêtes`)}${row('Il vend', 'le lait aux villes, le reste à la laiterie ; les bêtes en trop à l’abattoir, une fois le pré plein')}</table>${needsHtml(['milk', 'cattle', 'meat', 'dairy'])}${buildHtml(['ranch'])}${branchTech(['ranch'])}</div></div>`;
}
function fishPageHtml() {
  const C = coastIndex(), sites = C.filter(x => x.sites), opt = FOUNDING_CHOICES.agriculture.peche.options[chosenOption('agriculture', 'peche')], hurt = C.filter(x => ['overfished', 'collapsed'].includes(x.status)), stock = C.reduce((t, x) => t + fishOf(x.c).stock, 0), K = C.reduce((t, x) => t + fishOf(x.c).K, 0), word = { healthy: 'sain', overfished: '<span class="warn">trop pêché</span>', collapsed: '<span class="neg">effondré</span>' };
  const L = [...C.filter(x => x.sites || x.status !== 'healthy'), ...C.filter(x => !x.sites && x.status === 'healthy')].slice(0, 12);
  return finTile([['Cases de côte', fmt(C.length)], ['Poisson en mer', K ? `${fmtP(stock / K * 100)} % <small>du plein</small>` : '—'], ['Bancs abîmés', hurt.length ? fmt(hurt.length) : 'aucun', hurt.length ? 'neg' : ''], ['Prise par mois', `${eN(branchSites(['fishery']).reduce((t, f) => t + (f.lastOutput || 0), 0) * WEEKS_PER_MONTH)} kg`], ['Règle', opt.name]])
    + `<div class="fin2 half"><div><h3>Où pêcher</h3>${L.length ? `<table class="grid even free"><tr><th>Côte</th><th>Indice</th><th>Débouché le plus proche</th><th>Pêcheries</th><th>Banc</th></tr>${L.map(x => `<tr><td>${cellLink(x.c)}</td><td><b class="${x.v >= 60 ? 'pos' : ''}">${fmt(x.v)}</b></td><td>${esc(cityName(x.near))} <small>${x.km < 1 ? 'sur place' : `${fmt(Math.round(x.km))} km`}</small></td><td>${x.sites ? fmt(x.sites) : '—'}</td><td>${word[x.status]} <small>${fmtP(x.stock * 100)} %</small></td></tr>`).join('')}</table>` : '<p class="sub">Aucune côte habitée à portée.</p>'}<p class="sub">Indice : 100 à la porte d’une grande ville, 0 à 25 km. Le poisson frais ne voyage pas.</p></div>
    <div>${branchSites(['fishery']).length ? `<h4>Les pêcheries</h4>${sitesTableHtml(branchSites(['fishery']), 4)}` : ''}${needsHtml(['fish'])}<table>${row('Règle de pêche', `${opt.name} ${goBtn('Loi sur les ressources naturelles', 'council', undefined, undefined, 'Lois')}`)}</table>${buildHtml(['fishery'])}${branchTech(['fishery'])}</div></div>`;
}
