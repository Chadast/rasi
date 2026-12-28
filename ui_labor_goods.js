'use strict';
// Rasi – interface : listes de projets, marché du travail, emploi (4 vues), demande de la construction, bilan par bien.


// Travaux publics : chantiers en cours et main-d'œuvre
// Archive des chantiers : les achevés, à part des chantiers en cours
function archiveProjectsHtml(doneList) {
  if (!doneList.length) return '';
  return '<h3>Archive des chantiers</h3><table class="grid"><tr><th>Projet</th><th>Porteur</th><th>Lieu</th><th>Achevé le</th><th>Coût engagé</th></tr>'
    + [...doneList].sort((a, b) => (b.endDay || 0) - (a.endDay || 0)).map(p => `<tr><td><a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a></td><td>${ownerName(p)}</td><td>${p.type === 'road' ? cityName(p.dest) : cityName(p)}</td><td>${p.endDay ? shortDate(p.endDay) : '—'}</td><td>${fmt(p.type === 'road' ? p.segments.reduce((t, x) => t + (projectById(x) || { spent: 0 }).spent, 0) : p.spent)}</td></tr>`).join('') + '</table>';
}
function projectList(list, withArchive = true) {
  const done = list.filter(p => p.status === 'done');
  if (withArchive && done.length) return projectList(list.filter(p => p.status !== 'done'), false) + archiveProjectsHtml(done);
  if (!list.length) return note('Aucun chantier en cours.');
  return '<ul class="list">' + list.map(p => `<li>
      <a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a> · ${statusText(p)}${p.status !== 'draft' ? ' · ' + cityName(p) : ''}
      ${p.status === 'draft' ? '' : bar(p.progress)}
      ${p.status === 'active' ? `ETA : ${etaText(p)}` : ''}
      ${p.status === 'active' && !p.working && p.blockers.length ? ' ' + blockStamp(p.blockers) : ''}
    </li>`).join('') + '</ul>';
}


// ---------- Marché du travail : offre, demande, postes vacants, par qualification ----------
// Demande = postes de l'administration + effectifs voulus des sites + corps voulu + ouvriers des chantiers privés.
function laborMarket() {
  const rows = {};
  for (const q of QS) {
    const pool = laborPool(q), low = underOut(q), free = Math.max(0, freeActives(q) - low), corpsHave = q in state.corps ? corpsAtWork(q) : 0;
    const vac = { admin: adminVacant(q), sites: sitesVacant(q), corps: Math.max(0, Math.min(state.corps[q] || 0, corpsDemand(q)) - corpsHave) };
    rows[q] = { pool, filled: Math.max(0, pool - free), vac, vacant: vac.admin + vac.sites + vac.corps, free, low }; // pourvus : tous les employeurs, districts et commerçants compris
  }
  return rows;
}
// ---------- Économie › Emploi : le marché du travail par compétence, par employeur et par secteur ----------
// Un emploi = un actif occupé : postes de l'administration pourvus, ouvriers des sites publics et privés, corps des ouvriers,
// chantiers privés, commerçants et vendeurs, équipes de recherche ; puis les indépendants (sans détail de compétence) et les chômeurs.
// Classement voulu par l'auteur : le corps des ouvriers est une entreprise publique (la régie des travaux), les commerçants des PME,
// les charretiers sont à la Société de transport (l'administration les compte un par charrette).
const EMP_GROUPS = { public: 'Fonction publique', soe: 'Entreprises publiques', conglo: 'Conglomérats', sme: 'PME', indep: 'Indépendants', unemp: 'Chômeurs' };
const EMP_SECTORS = { primary: 'Primaire', secondary: 'Secondaire', tertiary: 'Tertiaire', admin: 'Administration' };
const gdpPtype = t => Object.keys(GDP_PRODUCT_TYPES).find(k => (GDP_PRODUCT_TYPES[k].sites || []).includes(t)) || 'materials';
function employment() {
  const rows = [], fill = q => state.labor ? state.labor.fill[q] ?? 1 : 1, m = WEEKS_PER_MONTH;
  const add = (group, name, n, vacant, sector, ptype, wages) => {
    const total = n.total ?? QS.reduce((t, q) => t + (n[q] || 0), 0);
    rows.push({ group, name, n, total, vacant: vacant || 0, sector, ptype, wages: wages ?? QS.reduce((t, q) => t + (n[q] || 0) * WAGES[q], 0) });
  };
  // Fonction publique : postes × part pourvue, ministère par ministère
  const posts = (state.labor && state.labor.posts) || {}, carts = totalCarts();
  for (const id in posts) {
    const n = {}; let vac = 0;
    for (const q in posts[id]) { const p = id === 'transport' && q === 'N' ? Math.max(0, posts[id][q] - carts) : posts[id][q]; n[q] = p * fill(q); vac += p * (1 - fill(q)); }
    if (QS.some(q => n[q]) || vac) add('public', id === 'transport' ? `${bureauName(id)} (ports et dockers)` : bureauName(id), n, vac, 'admin', 'publicServices');
  }
  { const n = Object.fromEntries(QS.map(q => [q, districtJobs(q)])); if (QS.some(q => n[q])) add('public', 'Districts', n, 0, 'admin', 'publicServices'); }
  const rs = state.researchStaff || {};
  if (QS.some(q => rs[q])) add('public', 'Programmes de recherche', { ...rs }, 0, 'admin', 'publicServices');
  // Entreprises publiques : leurs sites, la Société de transport, le corps des ouvriers
  const sitesOf = pub => {
    const by = {};
    for (const f of state.facilities) {
      if (f.ruin || !f.firm !== pub) continue;
      const r = by[pub ? f.type : f.firm] = by[pub ? f.type : f.firm] || { n: {}, vac: 0, type: f.type };
      for (const q of new Set([...Object.keys(FACILITIES[f.type].max), ...Object.keys(f.workers || {})])) {
        r.n[q] = (r.n[q] || 0) + ((f.workers || {})[q] || 0);
        r.vac += (f.open || {})[q] || 0;
      }
    }
    return by;
  };
  for (const [t, r] of Object.entries(sitesOf(true))) add('soe', ENTERPRISES[t].name, r.n, r.vac, SITE_SECTOR[t] || 'secondary', gdpPtype(t));
  if (carts) add('soe', `${NATIONAL_TRANSPORT.name} (charretiers)`, { N: carts * fill('N') }, carts * (1 - fill('N')), 'tertiary', 'trade');
  const corps = {}; let cv = 0;
  for (const q in state.corps) { corps[q] = corpsAtWork(q); cv += Math.max(0, Math.min(state.corps[q] || 0, corpsDemand(q)) - corpsAtWork(q)); }
  if (QS.some(q => corps[q]) || cv) add('soe', 'Corps des ouvriers (régie des travaux)', corps, cv, 'secondary', 'construction');
  // PME : sociétés privées, chantiers privés, commerçants et vendeurs
  for (const [id, r] of Object.entries(sitesOf(false))) add('sme', (firmById(id) || {}).name || 'Société privée', r.n, r.vac, SITE_SECTOR[r.type] || 'secondary', gdpPtype(r.type));
  const pb = state.privateBuilders || {};
  if (QS.some(q => pb[q])) add('sme', 'Chantiers privés (auto-construction)', { ...pb }, 0, 'secondary', 'construction');
  const mj = Object.fromEntries(QS.map(q => [q, merchantJobs(q)]));
  if (QS.some(q => mj[q])) add('sme', 'Commerçants et vendeurs', mj, 0, 'tertiary', 'trade');
  for (const r of URBAN_KEYS) { const X = urbanState()[r], C = URBAN.ranges[r]; if (X.units >= 0.5) add('sme', `${C.name} (${C.who})`, Object.fromEntries(QS.map(q => [q, X.units * (C.crew[q] || 0)])), 0, 'tertiary', 'trade', X.net); }
  // Indépendants (la compétence n'est pas suivie) et chômeurs
  const h = state.hh || householdEstimate();
  add('indep', 'Indépendants (cultures vivrières)', { total: h.independents ?? 0 }, 0, 'primary', 'food', (h.independent || 0) * m);
  add('unemp', 'Chômeurs', { total: h.unemployed || 0 }, 0, null, null, 0);
  return rows;
}
// Filtre du Bilan par bien : une direction de sites (« ministère:direction »), ses biens produits
const goodsFilterOptions = () => [['', 'tous les biens'], ...Object.entries(DIRECTIONS).flatMap(([m, ds]) => ds.filter(d => d.sites).map(d => [m + ':' + d.id, `${d.name} (${bureauName(m)})`]))];
