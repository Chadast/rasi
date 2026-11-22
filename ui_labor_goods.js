'use strict';
// Rasi – interface : listes de projets, marché du travail, emploi (4 vues), demande de la construction, bilan par bien.


// Travaux publics : chantiers en cours et main-d'œuvre
// Archive des chantiers : les achevés, à part des chantiers en cours
function archiveProjectsHtml(doneList) {
  if (!doneList.length) return '';
  return '<h3>Archive des chantiers</h3><table class="grid"><tr><th>Projet</th><th>Porteur</th><th>Lieu</th><th>Achevé le</th><th>Coût engagé</th></tr>'
    + [...doneList].sort((a, b) => (b.endDay || 0) - (a.endDay || 0)).map(p => `<tr><td><a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a></td><td>${ownerName(p)}</td><td>${p.type === 'road' ? cellName(p.dest) : cellName(p)}</td><td>${p.endDay ? shortDate(p.endDay) : '—'}</td><td>${fmt(p.type === 'road' ? p.segments.reduce((t, x) => t + (projectById(x) || { spent: 0 }).spent, 0) : p.spent)}</td></tr>`).join('') + '</table>';
}
function projectList(list, withArchive = true) {
  const done = list.filter(p => p.status === 'done');
  if (withArchive && done.length) return projectList(list.filter(p => p.status !== 'done'), false) + archiveProjectsHtml(done);
  if (!list.length) return note('Aucun chantier en cours.');
  return '<ul class="list">' + list.map(p => `<li>
      <a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a> · ${statusText(p)}${p.status !== 'draft' ? ' · ' + cellName(p) : ''}
      ${p.status === 'draft' ? '' : bar(p.progress)}
      ${p.status === 'active' ? `ETA : ${etaText(p)}` : ''}
      ${p.status === 'active' && !p.working && p.blockers.length ? ' ' + blockStamp(p.blockers) : ''}
    </li>`).join('') + '</ul>';
}

function workforceTable() {
  const used = {};
  for (const p of state.projects) if (p.status === 'active') for (const q in p.workers) used[q] = (used[q] || 0) + p.workers[q];
  return '<table class="grid"><tr><th></th><th>Actifs</th><th>Administration</th><th>Exploitations</th><th>Corps voulu</th><th>Corps présent</th><th>Sur chantier</th></tr>' + QS.map(q =>
    `<tr><td>${QUALIFICATIONS[q]}</td><td>${fmtP(laborPool(q))}</td><td>${fmt(Math.min(laborPool(q), state.labor ? state.labor.total[q] || 0 : 0))}${adminVacant(q) ? ` <small class="warn">(${fmtP(adminVacant(q))} vacants)</small>` : ''}</td><td>${fmtP(state.facilityWorkers[q] || 0)}</td><td>${q in state.corps ? fmtP(state.corps[q]) : '—'}</td><td>${q in state.corps ? fmtP(corpsSize(q)) : '—'}</td><td>${fmtP(used[q] || 0)}</td></tr>`).join('') + '</table>'
    + note('Réserve de main-d’œuvre : les actifs de tous les groupes. L’administration y puise d’abord, puis les exploitations, puis le corps des ouvriers des Travaux publics (effectif réglé dans leur OPEX, payé au chantier, salaires imputés aux chantiers). Pour plus d’actifs : les canaux d’immigration de l’Intérieur.');
}

// ---------- Marché du travail : offre, demande, postes vacants, par qualification ----------
// Demande = postes de l'administration + effectifs voulus des sites + corps voulu + ouvriers des chantiers privés.
function laborMarket() {
  const rows = {};
  for (const q of QS) {
    const pool = laborPool(q);
    const admin = state.labor ? state.labor.total[q] || 0 : 0;
    const sitesWanted = state.facilities.reduce((t, f) => t + (f.wanted[q] || 0), 0);
    const sitesHave = state.facilityWorkers[q] || 0;
    const corpsWanted = Math.min(state.corps[q] || 0, corpsDemand(q)); // ce qu'appellent les chantiers en cours
    const corpsHave = q in state.corps ? corpsAtWork(q) : 0;
    const priv = (state.privateBuilders || {})[q] || 0;
    const demand = admin + sitesWanted + corpsWanted + priv;
    const filled = Math.min(pool, admin) + sitesHave + corpsHave + priv;
    const vac = { admin: adminVacant(q), sites: Math.max(0, sitesWanted - sitesHave), corps: Math.max(0, corpsWanted - corpsHave) };
    rows[q] = { pool, demand, filled, vac, vacant: vac.admin + vac.sites + vac.corps, free: Math.max(0, pool - filled) };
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
        r.vac += Math.max(0, ((f.wanted || {})[q] || 0) - ((f.workers || {})[q] || 0));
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
  // Indépendants (la compétence n'est pas suivie) et chômeurs
  const h = state.hh || householdEstimate();
  add('indep', 'Indépendants (cultures vivrières)', { total: state.indepLast ?? h.independents ?? 0 }, 0, 'primary', 'food', (h.independent || 0) * m);
  add('unemp', 'Chômeurs', { total: h.unemployed || 0 }, 0, null, null, 0);
  return rows;
}
// Où le travail manque, en une phrase
function laborDiagnosis() {
  const L = laborMarket(), h = state.hh || householdEstimate();
  const short = QS.filter(q => L[q].vacant > 0).sort((a, b) => L[b].vacant - L[a].vacant);
  const sent = short.length
    ? `Il manque surtout des ${QUALIFICATIONS[short[0]].split(' (')[0].toLowerCase()} (${short[0]}) : ${fmtP(L[short[0]].vacant)} postes vacants, et plus aucun actif ${short[0]} libre. Pour en avoir : un canal d’immigration (Intérieur), ou moins de postes demandés. ${goBtn('Canaux d’immigration', 'interior', 'Immigration', 'Canaux')}`
    : (h.unemployed || 0) > 0 ? `Tous les postes sont pourvus ; ${fmtP(h.unemployed)} actifs n’ont ni emploi ni terre : de la main-d’œuvre pour de nouveaux sites ou le corps.` : 'Tous les postes sont pourvus ; les actifs restants vivent de leurs terres (indépendants).';
  return `<p class="${short.length ? 'warn' : 'note'}">${sent}</p>`;
}
function empOverviewHtml() {
  const R = employment(), h = state.hh || householdEstimate(), L = laborMarket();
  const sal = R.filter(r => r.group !== 'indep' && r.group !== 'unemp').reduce((t, r) => t + r.total, 0);
  const vac = QS.reduce((t, q) => t + L[q].vacant, 0), u = unemploymentRate();
  let html = '<h3>Vue d’ensemble</h3>' + kpis([
    ['Actifs', fmtP(h.actives || 0)], ['Salariés', fmtP(sal)], ['Indépendants', fmtP(state.indepLast ?? h.independents ?? 0)],
    ['Chômeurs', fmtP(h.unemployed || 0), h.unemployed >= 1 ? 'neg' : ''], ['En formation', fmtP(trainingCount())], ['Taux de chômage', fmt(u * 100) + ' %', u > 0.05 ? 'neg' : ''], ['Postes vacants', fmtP(vac), vac >= 1 ? 'neg' : ''],
  ]);
  html += laborDiagnosis();
  html += `<div class="chart-card"><p class="chart-title"><b>Chômage (%)</b> <small>dont chômage technique et corps sans chantier</small></p>${unemploymentChart(state.history.slice(-156))}</div>`;
  return html;
}
// Formation des N en Q (lot R6) : postes Q vacants, stagiaires, départs par mois, coût
function empTrainingHtml() {
  const S = trainingState(), V = qVacancies(), src = trainingSources(), y = gameDate().getUTCFullYear(), T = TRAINING;
  let html = '<h3>Formation</h3>' + kpis([
    ['Postes Q vacants', fmtP(V.total), V.total ? 'neg' : ''], ['Stagiaires en formation', fmtP(trainingCount())], ['Formés depuis le début', fmtP(S.finished)],
    [`Coût en ${y}`, fmt(S.costYear[y] || 0)],
  ]);
  html += `<table><tr><th>Départs en formation par mois</th><td><input type="number" min="0" max="${T.maxPerMonth}" step="1" value="${Math.floor(S.perMonth)}" data-training-per-month="1" class="small"> <small>(de 0 à ${fmt(T.maxPerMonth)})</small></td></tr>`
    + row('Postes Q vacants', `${fmtP(V.total)}${V.total ? ` <small>(administration ${fmtP(V.admin)}, sites ${fmtP(V.sites)}, corps des ouvriers ${fmtP(V.corps)})</small>` : ''}`)
    + row('N à former', `${fmtP(src.unemployed)} chômeurs, puis ${fmtP(src.indep)} indépendants <small>(fondateurs et migrants)</small>`)
    + row('Dernier départ', S.last ? (S.last.started ? `${fmtP(S.last.started)} le ${shortDate(S.last.day)}` : `aucun le ${shortDate(S.last.day)} : ${S.last.blocked || '—'}`) : 'aucun encore')
    + row('Un Q formé coûte', `${fmt(T.costPerQ)} en ${fmt(T.months)} mois`) + '</table>';
  if (S.batches.length) html += '<table class="grid"><tr><th>Groupe</th><th>Début</th><th>Fin</th></tr>' + [...S.batches].sort((a, b) => a.end - b.end).map(b => `<tr><td>${GROUP_DEFS[b.group].name}</td><td>${shortDate(b.start)}</td><td>${shortDate(b.end)}</td></tr>`).join('') + '</table>';
  return html + note(`Chaque mois, si des postes Q sont vacants au-delà des stagiaires en cours, jusqu’au nombre de départs réglé ici des N commencent ${fmt(T.months)} mois de formation : d’abord des chômeurs, puis des indépendants, chez les fondateurs et les migrants (jamais les contractuels). Le stagiaire ne travaille pas pendant la formation ; il devient un Q de son groupe, libre d’être embauché (aucun poste ne lui est réservé). Le Trésor paie ${fmt(T.costPerQ)} par Q, au fonctionnement de l’Économie : ${fmt(T.stipendMonth)} par mois de bourse au ménage du stagiaire, ${fmt(T.trainerMonth)} par mois aux formateurs. Sans trésorerie, aucun nouveau départ ; les formations en cours continuent.`);
}
// Par compétence : actifs, demande, postes pourvus, vacants (administration, sites, corps), sans poste, et ce qui travaille sur les chantiers
function empSkillsHtml() {
  const L = laborMarket(), used = {};
  for (const p of state.projects) if (p.status === 'active' && !selfBuilt(p)) for (const q in p.workers) used[q] = (used[q] || 0) + p.workers[q];
  let html = '<h3>Par compétence</h3><table class="grid"><tr><th></th><th>Actifs</th><th>Demande</th><th>Postes pourvus</th><th>dont sur les chantiers</th><th>Postes vacants</th><th>Actifs sans poste salarié</th></tr>';
  for (const q of QS) {
    const r = L[q];
    if (!r.pool && !r.demand) continue;
    const detail = [r.vac.admin && `administration ${fmtP(r.vac.admin)}`, r.vac.sites && `sites ${fmtP(r.vac.sites)}`, r.vac.corps && `corps ${fmtP(r.vac.corps)}`].filter(Boolean).join(', ');
    html += `<tr><td>${QUALIFICATIONS[q]}</td><td>${fmtP(r.pool)}</td><td>${fmtP(r.demand)}</td><td>${fmtP(r.filled)}</td><td>${fmtP(used[q] || 0)}</td>`
      + `<td class="${r.vacant ? 'warn' : ''}">${fmtP(r.vacant)}${detail ? `<br><small>${detail}</small>` : ''}</td><td>${fmtP(r.free)}</td></tr>`;
  }
  html += '</table>';
  return html + laborDiagnosis() + note('Les actifs sans poste salarié vivent de leurs terres (indépendants) tant qu’il reste des places autour des lieux habités ; les autres sont au chômage. Les contractuels de Visiwani sont embauchés après les résidents.');
}
const empBlocked = title => `<h3>${title}</h3><p><span class="stamp">Bloqué</span> Pas de relevé détaillé de l’emploi tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
const empCells = r => r.group === 'indep' || r.group === 'unemp' ? QS.map(() => '<td>—</td>').join('') : QS.map(q => `<td>${(r.n[q] || 0) >= 1 ? fmtP(r.n[q]) : '—'}</td>`).join('');
// Par employeur : fonction publique, entreprises publiques, conglomérats, PME, indépendants, chômeurs ; un clic déplie la catégorie
function empEmployersHtml() {
  if (!hqBuilt('economy')) return empBlocked('Par employeur');
  const R = employment(), all = R.reduce((t, r) => t + r.total, 0) || 1;
  let html = `<h3>Par employeur</h3><table class="grid fold"><tr><th>Employeur</th>${QS.map(q => `<th>${q}</th>`).join('')}<th>Total</th><th>Part des actifs</th><th>Salaires / mois</th><th>Postes vacants</th></tr>`;
  for (const [g, name] of Object.entries(EMP_GROUPS)) {
    const xs = R.filter(r => r.group === g), fold = xs.length > 0 && g !== 'indep' && g !== 'unemp', open = ui.empOpen === g && fold;
    const sum = { group: g, n: {}, total: 0, wages: 0, vacant: 0 };
    for (const r of xs) { for (const q of QS) sum.n[q] = (sum.n[q] || 0) + (r.n[q] || 0); sum.total += r.total; sum.wages += r.wages; sum.vacant += r.vacant; }
    const head = fold ? `<span class="fold-mark">${open ? '▾' : '▸'}</span> ` : '';
    html += `<tr class="${fold ? `fold-head${open ? ' open' : ''}` : ''}" ${fold ? `data-action="emp-open" data-key="${g}" title="${open ? 'Replier' : 'Voir le détail'}"` : ''}><td>${head}<b>${name}</b>${!xs.length ? ' <small>aucun pour l’instant</small>' : ''}</td>`
      + `${empCells(sum)}<td><b>${fmtP(sum.total)}</b></td><td>${fmt(sum.total / all * 100)} %</td><td>${g === 'unemp' ? '—' : fmt(sum.wages)}${g === 'indep' ? ' <small>(revenu)</small>' : ''}</td><td class="${sum.vacant >= 1 ? 'warn' : ''}">${sum.vacant >= 1 ? fmtP(sum.vacant) : '—'}</td></tr>`;
    if (open) for (const r of xs.sort((a, b) => b.total - a.total)) html += `<tr class="fold-item"><td>${r.name}</td>${empCells(r)}<td>${fmtP(r.total)}</td><td>${fmt(r.total / all * 100)} %</td><td>${fmt(r.wages)}</td><td>${r.vacant >= 1 ? fmtP(r.vacant) : '—'}</td></tr>`;
  }
  html += `<tr><td><b>Actifs</b></td>${QS.map(() => '<td></td>').join('')}<td><b>${fmtP(all)}</b></td><td>100 %</td><td></td><td></td></tr></table>`;
  return html + note('Fonction publique : postes des ministères pourvus (bureaux, port et dockers, techniciens des Travaux publics, équipes de prospection et de recherche, corps diplomatique). Entreprises publiques : leurs sites, la Société de transport (un charretier par charrette) et le corps des ouvriers, régie des travaux de l’État. PME : sociétés privées, chantiers privés, commerçants et leurs vendeurs. La compétence des indépendants n’est pas suivie.');
}
// Par secteur : primaire, secondaire, tertiaire, administration ; un clic déplie le secteur par filière ; valeur ajoutée par actif
function empSectorsHtml() {
  if (!hqBuilt('economy')) return empBlocked('Par secteur');
  const R = employment().filter(r => r.sector), all = R.reduce((t, r) => t + r.total, 0) || 1, m = WEEKS_PER_MONTH;
  const V = state.gdpViews || {}, S = V.sectors || {}, P = V.products || {};
  const sv = k => { const x = S[k]; return x == null ? 0 : typeof x === 'number' ? x : x.total || 0; };
  const pub = (P.publicServices || {}).total || 0;
  const va = { primary: sv('primary'), secondary: sv('secondary'), tertiary: Math.max(0, sv('tertiary') - pub), admin: pub };
  // une filière n'a sa valeur ajoutée que si tous ses sites sont du même secteur
  const ptVa = (k, sec) => { const sites = (GDP_PRODUCT_TYPES[k] || {}).sites || []; return sites.every(t => (SITE_SECTOR[t] || 'secondary') === sec) && P[k] ? P[k].total : null; };
  let html = `<h3>Par secteur</h3><table class="grid fold"><tr><th>Secteur</th>${QS.map(q => `<th>${q}</th>`).join('')}<th>Total</th><th>Part de l’emploi</th><th>Valeur ajoutée / mois</th><th>par actif</th></tr>`;
  for (const [s, name] of Object.entries(EMP_SECTORS)) {
    const xs = R.filter(r => r.sector === s), open = ui.empOpen === 's:' + s && xs.length;
    const n = {}; let tot = 0;
    for (const r of xs) { for (const q of QS) n[q] = (n[q] || 0) + (r.group === 'indep' ? 0 : r.n[q] || 0); tot += r.total; }
    html += `<tr class="${xs.length ? `fold-head${open ? ' open' : ''}` : ''}" ${xs.length ? `data-action="emp-open" data-key="s:${s}" title="${open ? 'Replier' : 'Voir les filières'}"` : ''}><td>${xs.length ? `<span class="fold-mark">${open ? '▾' : '▸'}</span> ` : ''}<b>${name}</b></td>`
      + `${QS.map(q => `<td>${(n[q] || 0) >= 1 ? fmtP(n[q]) : '—'}</td>`).join('')}<td><b>${fmtP(tot)}</b></td><td>${fmt(tot / all * 100)} %</td><td>${fmt(va[s] * m)}</td><td>${tot >= 1 ? fmt(va[s] * m / tot) : '—'}</td></tr>`;
    if (!open) continue;
    const by = {};
    for (const r of xs) { const b = by[r.ptype] = by[r.ptype] || { n: {}, total: 0, indep: 0 }; for (const q of QS) b.n[q] = (b.n[q] || 0) + (r.group === 'indep' ? 0 : r.n[q] || 0); b.total += r.total; if (r.group === 'indep') b.indep += r.total; }
    for (const [k, b] of Object.entries(by).sort((a, c) => c[1].total - a[1].total)) {
      const v = ptVa(k, s);
      html += `<tr class="fold-item"><td>${(GDP_PRODUCT_TYPES[k] || {}).name || k}${b.indep >= 1 ? ` <small>(dont ${fmtP(b.indep)} indépendants)</small>` : ''}</td>${QS.map(q => `<td>${(b.n[q] || 0) >= 1 ? fmtP(b.n[q]) : '—'}</td>`).join('')}`
        + `<td>${fmtP(b.total)}</td><td>${fmt(b.total / all * 100)} %</td><td>${v == null ? '—' : fmt(v * m)}</td><td>${v == null || b.total < 1 ? '—' : fmt(v * m / b.total)}</td></tr>`;
    }
  }
  html += `<tr><td><b>Actifs occupés</b></td>${QS.map(() => '<td></td>').join('')}<td><b>${fmtP(all)}</b></td><td>100 %</td><td></td><td></td></tr></table>`;
  return html + note('Valeur ajoutée de la semaine écoulée, par mois (vues du PIB). L’administration compte les services publics au coût ; le tertiaire, le commerce, le transport et les loyers. Une filière partagée entre deux secteurs (le bois : coupe et sciage) n’a sa valeur ajoutée qu’au niveau du secteur.');
}

// ---------- Économie › Production et coûts › Demande de la construction (Spin V3, lot 2) ----------
// Par matériau : ce que la construction, les intrants et les autres usages en ont pris sur l'année écoulée, l'indice, la demande
// projetée de l'année qui vient (export compris), la capacité installée, la couverture et le verdict ; les parts des biens hybrides.
function constructionVerdict(d) {
  const C = CONSTRUCTION_DEMAND;
  if (d.cover === null) return '—';
  if (d.cover < C.coverLow) {
    const q = specialOrderQty(d.g);
    return `<span class="warn">sur-demande : investir</span>${q && hqBuilt('commerce') ? `<br>${alertLink({ text: `Commande spéciale de ${cargo(d.g, q)}`, go: specialOrderGo(d.g, q) })}` : ''}`;
  }
  return d.cover >= C.coverHigh ? 'surcapacité : ne pas investir' : 'équilibre';
}
// Résumé de l'Économie : la couverture la plus basse (avec le siège seulement, comme la page)
function constructionKpi() {
  if (!hqBuilt('economy')) return [];
  const r = CONSTRUCTION_DEMAND.goods.map(constructionDemand).filter(d => d && d.cover !== null).sort((a, b) => a.cover - b.cover)[0];
  return r ? [['Construction : couverture la plus basse', `${coverPct(r.cover)} (${GOODS[r.g].name.toLowerCase()})`, r.cover < CONSTRUCTION_DEMAND.coverLow ? 'neg' : '']] : [];
}
function constructionDemandHtml() {
  const C = CONSTRUCTION_DEMAND;
  if (!hqBuilt('economy')) return `<h3>Demande de la construction</h3><p><span class="stamp">Bloqué</span> Pas de demande projetée tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
  const rows = C.goods.map(constructionDemand).filter(Boolean);
  let html = '<h3>Demande de la construction</h3>';
  if (!rows.length) return html + note(`Pas encore de projection : il faut ${fmt(C.minWeeks)} semaines de relevés (${fmt((state.constHist || []).length)} pour l’instant).`);
  const a = rows[0];
  html += kpis([['PIB des 12 derniers mois', fmt(a.Y)], ['Construction et logement', `${fmt(a.share * 100)} % du PIB`], ['Croissance retenue du PIB', `${fmtSigned(a.growth * 100)} %`], ['Construction et logement projetés', fmt(a.V2)]]);
  html += '<table class="grid"><tr><th>Bien</th><th>Construction et logement</th><th>Intrants et recherche</th><th>Autres usages</th><th>Indice</th><th>Demande projetée</th><th>Capacité installée</th><th>Couverture</th><th>Verdict</th></tr>';
  const q = (g, v) => v > 0.005 ? qtyLabel(g, v) : '—';
  for (const d of rows) {
    const idx = d.w === null ? fmt(d.idxC) : `${fmt(d.idx)}<br><small>construction ${fmt(d.w * 100)} % × ${fmt(d.idxC)} · intrants ${fmt((1 - d.w) * 100)} % × ${fmt(d.idxI)}</small>`;
    html += `<tr><td>${GOODS[d.g].name}</td><td>${q(d.g, d.c)}</td><td>${d.w === null ? '—' : q(d.g, d.i)}</td><td>${q(d.g, d.other)}</td><td>${idx}</td>`
      + `<td><b>${q(d.g, d.total)}</b>${d.exportQ > 0.005 ? `<br><small>dont export ${qtyLabel(d.g, d.exportQ)}</small>` : ''}</td><td>${q(d.g, d.cap)}</td>`
      + `<td class="${d.cover !== null && d.cover < C.coverLow ? 'neg' : ''}">${coverPct(d.cover)}</td><td>${constructionVerdict(d)}</td></tr>`;
  }
  html += '</table>';
  let next = gameDate().getUTCFullYear() + 1;
  while ((next - START.year) % C.recalYears) next++;
  html += '<h3>Biens hybrides : parts de l’indice</h3><table class="grid"><tr><th>Bien</th><th>Construction</th><th>Intrants</th><th>Calibrées sur</th><th>Prochaine recalibration</th></tr>';
  for (const g of C.hybrid) {
    const W = (state.hybridW || {})[g], w = hybridWeight(g);
    html += `<tr><td>${GOODS[g].name}</td><td>${fmt(w * 100)} %</td><td>${fmt((1 - w) * 100)} %</td><td>${W ? (W.from === W.to ? W.from : `${W.from}-${W.to}`) : 'parts égales (départ)'}</td><td>1er janvier ${next}</td></tr>`;
  }
  html += '</table>';
  return html + note(`Pour ces biens, les ventes des dernières semaines ne disent rien : un chantier qui commence achète d’un coup, puis plus rien. La demande de l’année qui vient part des ${fmt(Math.min(C.weeks, a.weeks))} dernières semaines : ce que la construction et le logement en ont pris grandit comme la construction projetée (sa part du PIB appliquée au PIB projeté, soit la croissance du PIB, bornée entre ${fmtSigned(C.growthMin * 100)} % et ${fmtSigned(C.growthMax * 100)} %) ; les autres usages restent ; les contrats d’export ajoutent leurs volumes des douze mois qui viennent. Le bois brut et les outils sont mi-matériaux, mi-intrants (ateliers, usure des outils sur les sites, essais de la recherche) : leur indice a deux parts, égales au départ, recalibrées tous les ${fmt(C.recalYears)} ans sur les années précédentes ; l’indice des intrants compare le besoin des ateliers et des sites à leur effectif d’aujourd’hui (et la recherche) à leur usage de l’année. Couverture : capacité installée (sites existants à leur effectif maximal) ÷ demande projetée. Sous ${fmt(C.coverLow * 100)} %, sur-demande : une commande spéciale de ${fmt(C.orderMonths)} mois du manque (Commerce) fait un stock d’avance, et un site de plus couvrirait l’écart ; au-delà de ${fmt(C.coverHigh * 100)} %, les entreprises publiques n’agrandissent plus. Les producteurs règlent leurs effectifs sur leur part de la demande projetée, les investisseurs privés sur le manque projeté.`);
}

// ---------- Économie › Production et coûts › Bilan par bien (fusion du Tableau de bord et du Bilan des ressources) ----------
// Par bien et par mois (moyenne des dernières semaines) : capacité installée (sites à leur effectif maximal, indépendants pour ce
// qu'ils produisent) et sites à l'arrêt, production réelle, consommation par usage, contrats d'achat et d'export, importations,
// exportations, stock du pays et couverture. L'écart compare la production réelle et les contrats d'achat à la demande installée :
// ateliers à pleine capacité, chantiers et camps, ménages, volumes exigés ce mois par les contrats d'export.
// Couverture : stock du pays en semaines de consommation (la même partout, Politique commerciale comprise)
const stockCover = g => { const u = weeklyUse(g); return u > 1e-6 ? physicalStock(g) / u : null; };
const stockCoverText = g => { const w = stockCover(g); return w === null ? '—' : w >= 52 ? 'plus d’un an' : fmt(w) + ' sem.'; };
function goodsBalance() {
  const rows = {}, row = g => rows[g] = rows[g] || { cap: 0, buy: 0, wsFull: 0, req: 0, stopped: 0, causes: {}, prod: 0, indep: 0, ws: 0, sites: 0, hh: 0, impS: 0, impP: 0, exp: 0 };
  const full = f => Object.fromEntries(Object.keys(FACILITIES[f.type].max).map(q => [q, maxOf(f, q)]));
  for (const f of state.facilities) {
    if (f.ruin) continue;
    const def = FACILITIES[f.type];
    if (def.output && GOODS[def.output]) {
      const r = row(def.output);
      r.cap += siteOutputMonth(def, full(f));
      if (!(f.lastOutput > 1e-9)) { r.stopped++; const why = ((f.blockers || [])[0] || 'sans ouvriers').split(/ : | \(/)[0]; r.causes[why] = (r.causes[why] || 0) + 1; }
    }
    if (isWorkshop(def)) for (const [g, per] of Object.entries(inputsOf(def))) row(g).wsFull += def.crewOutputMonth * crewsOf(def, full(f)) * per;
  }
  for (const country in state.suppliers || {}) for (const g in state.suppliers[country]) {
    const s = state.suppliers[country][g];
    if (s.endDay > state.day && s.monthly > 0) row(g).buy += s.monthly;
  }
  for (const c of state.contracts || []) row(c.good).req += requiredVolume(c);
  const h = state.goodsHist || [], m = h.length ? WEEKS_PER_MONTH / h.length : 0;
  const sum = (g, k) => h.reduce((t, w) => t + ((w[g] || {})[k] || 0), 0) * m;
  for (const g of new Set([...Object.keys(rows), ...h.flatMap(w => Object.keys(w))])) {
    if (!GOODS[g] || GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
    const r = row(g);
    r.indep = sum(g, 'indep'); r.prod = sum(g, 'prod') + r.indep; r.cap += r.indep; // les indépendants : leur production réelle compte comme installée
    r.ws = sum(g, 'inputs'); r.sites = sum(g, 'state') + sum(g, 'private'); r.hh = sum(g, 'households') + sum(g, 'housing');
    r.impS = sum(g, 'importState'); r.impP = sum(g, 'importPrivate'); r.exp = sum(g, 'export');
  }
  for (const g in rows) { const r = rows[g]; r.demand = Math.max(r.ws, r.wsFull) + r.sites + r.hh + r.req; r.gap = r.prod + r.buy - r.demand; }
  return rows;
}
// Filtre du Bilan par bien : une direction de sites (« ministère:direction »), ses biens produits
const goodsFilterOptions = () => [['', 'tous les biens'], ...Object.entries(DIRECTIONS).flatMap(([m, ds]) => ds.filter(d => d.sites).map(d => [m + ':' + d.id, `${d.name} (${bureauName(m)})`]))];
function goodsBalanceHtml() {
  if (!hqBuilt('economy')) return `<h3>Bilan par bien</h3><p><span class="stamp">Bloqué</span> Pas de bilan par bien tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
  const R = goodsBalance(), order = Object.keys(GOODS), flt = ui.goodsFilter || '';
  const d = flt && directionOf(flt), only = d ? new Set(d.sites.map(t => FACILITIES[t].output)) : null;
  const goods = Object.keys(R).filter(g => GOODS[g] && (!only || only.has(g)) && (only || Object.entries(R[g]).some(([k, v]) => typeof v === 'number' && k !== 'stopped' && Math.abs(v) > 0.005) || physicalStock(g) >= 0.5))
    .sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const c = (g, q) => q > 0.005 ? qtyLabel(g, q) : '—';
  let html = `<h3>Bilan par bien</h3><p>Afficher <select data-goods-filter="1">${goodsFilterOptions().map(([v, l]) => `<option value="${v}" ${v === flt ? 'selected' : ''}>${l}</option>`).join('')}</select> <small>par mois, moyenne des dernières semaines</small></p>`;
  if (!goods.length) return html + note('Aucun site, aucun échange.');
  html += '<table class="grid"><tr><th>Bien</th><th>Capacité installée</th><th>Production réelle</th><th>Ateliers</th><th>Chantiers et camps</th><th>Ménages</th><th>Contrats d’achat · d’export</th><th>Écart</th><th>Importé</th><th>Exporté</th><th>Stock du pays (couverture)</th></tr>';
  const gaps = [];
  for (const g of goods) {
    const r = R[g];
    if (Math.abs(r.gap) > 0.005) gaps.push({ g, gap: r.gap, value: r.gap * marketPrice(g) });
    const stop = r.stopped ? `<br><small class="warn">${fmtP(r.stopped)} site${r.stopped > 1 ? 's' : ''} à l’arrêt : ${Object.entries(r.causes).map(([k, n]) => n > 1 ? `${k} (${fmtP(n)})` : k).join(', ')}</small>` : '';
    const ws = r.wsFull > r.ws + 0.005 ? `${c(g, r.ws)}<br><small>à pleine capacité : ${qtyLabel(g, r.wsFull)}</small>` : c(g, r.ws);
    const cw = stockCover(g);
    html += `<tr><td>${GOODS[g].name}</td><td>${c(g, r.cap)}${stop}</td><td>${c(g, r.prod)}${r.indep >= 0.005 ? `<br><small>dont indépendants ${qtyLabel(g, r.indep)}</small>` : ''}</td><td>${ws}</td><td>${c(g, r.sites)}</td><td>${c(g, r.hh)}</td><td>${r.buy + r.req > 0.005 ? `${c(g, r.buy)} · ${c(g, r.req)}` : '—'}</td>`
      + `<td class="${r.gap < -0.005 ? 'neg' : r.gap > 0.005 ? 'pos' : ''}">${Math.abs(r.gap) > 0.005 ? (r.gap > 0 ? '+' : '−') + qtyLabel(g, Math.abs(r.gap)) : '—'}</td>`
      + `<td>${c(g, r.impS + r.impP)}${r.impP > 0.005 ? `<br><small>dont commerçants ${qtyLabel(g, r.impP)}</small>` : ''}</td><td>${c(g, r.exp)}</td><td>${c(g, physicalStock(g))}${cw !== null ? `<br><small class="${cw < 2 ? 'warn' : ''}">${stockCoverText(g)}</small>` : ''}</td></tr>`;
  }
  html += '</table>';
  // En une phrase : le plus gros manque et la plus grosse surcapacité, en valeur
  const short = gaps.filter(x => x.gap < 0).sort((a, b) => a.value - b.value)[0], over = gaps.filter(x => x.gap > 0).sort((a, b) => b.value - a.value)[0];
  const sent = [short && `Le plus gros manque : ${GOODS[short.g].name.toLowerCase()}, ${qtyLabel(short.g, -short.gap)} par mois de plus que ce que le pays produit ou achète sous contrat (environ ${fmt(-short.value)})${R[short.g].stopped ? ` ; ${fmtP(R[short.g].stopped)} site${R[short.g].stopped > 1 ? 's' : ''} à l’arrêt` : ''}.`,
    over && `La plus grosse surcapacité : ${GOODS[over.g].name.toLowerCase()}, ${qtyLabel(over.g, over.gap)} par mois sans acheteur prévu (environ ${fmt(over.value)}) ; un contrat d’export ou un atelier qui le transforme l’écoulerait.`].filter(Boolean).join(' ');
  if (sent) html += `<p class="${short ? 'warn' : 'note'}">${sent}</p>`;
  return html + note('Capacité installée : ce que les sites produiraient à leur effectif maximal, plus ce que produisent les indépendants, avec les sites à l’arrêt et leur cause. Ateliers : leur consommation réelle d’intrants (et à pleine capacité quand elle est plus haute). L’écart compare la production réelle et les contrats d’achat à la demande installée (ateliers à pleine capacité, chantiers et camps, ménages, volumes exigés ce mois par les contrats d’export) : négatif, il manque de quoi tenir, le reste s’importe ou manque. Couverture : le stock du pays en semaines de consommation. Les ventes, leurs destinations et les prix obtenus sont au Commerce (Ventes par produit).');
}
