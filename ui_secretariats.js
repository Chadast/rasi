'use strict';
// Rasi – interface : secrétariats (SECRETARIATS), contenu de leurs sections (SEC_FN), cache de vues.

const isMinistryId = id => (BUREAUS.find(b => b.id === id) || {}).group === 'Ministères';
const SECRETARIATS = {
  finance: [
    ['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']], ['Synthèse', ['Synthèse']], ['Indice des prix', ['Indice des prix']]]],
    ['Trésor', ['Salaires et prix', 'Projection sur 5 ans', 'Flux de trésorerie (4 semaines)', 'Défaut du Trésor']],
    ['Or et balance des paiements', ['Balance des paiements', 'Audit de la monnaie']],
    ['Budget', ['Recettes', 'Dépenses', '@opex', '@fn:entCap']],
    ['Dette', ['Dette', 'Pénalités commerciales']],
    ['Fiscalité et douanes', ['Taux et droits', '@fn:customs']],
  ],
  economy: [
    ['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']]]],
    ['Emploi', [['Vue d’ensemble', ['@fn:empOverview']], ['Par compétence', ['@fn:empSkills']], ['Par employeur', ['@fn:empEmployers']], ['Par secteur', ['@fn:empSectors']], ['Formation', ['@fn:empTraining']]]],
    ['Production et coûts', [['Bilan par bien', ['@fn:goodsBalance']], ['Demande de la construction', ['@fn:constructionDemand']], ['Structure des coûts', ['@fn:costStructure']]]],
    ['Comptes de la nation', [['PIB', ['@fn:gdp']], ['Ménages', ['Ménages']], ['Panier', ['Panier (par mois)']], ['Alimentation', ['Alimentation']]]],
    ['Séries', SERIES_THEMES.map(([theme], i) => [theme, ['@fn:series:' + i]])],
    ['Secteur privé', [['Santé du secteur privé', ['@fn:privateHealth']], ['Signaux d’investissement', ['@fn:privateSignals']]]],
  ],
  commerce: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ['Importations', ['Commande spéciale (sans attendre le Commerce)', 'Routes']],
    ['Politique commerciale', ['@fn:tradePolicy']],
    ['Licences d’importation', ['@fn:licenses']],
    ['Société nationale', [DISTRIBUTION.name]],
    ['Marché intérieur', [['Marchés et commerçants', ['@fn:merchants']], ['Échanges par marché', ['@fn:marketTrade']], ['Prix intérieurs', ['@fn:domesticPrices']], ['Ventes par produit', ['Ventes par produit', 'economy:Prix du marché (au port)']], ['Indice des prix', ['finance:Indice des prix']], ['Archive', ['@fn:merchantsArchive']]]],
    ['Contrats', [['En cours', ['@fn:stateContracts']], ['Accords commerciaux', ['Accords commerciaux']]]],
  ],
  transport: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ['Ports et navires', ['commerce:Ports', 'commerce:Navires']],
    ['Entrepôts', [['Entrepôts', ['commerce:Entrepôts']], ['Stocks par bien', ['commerce:Stocks par entrepôt']]]],
    ['Transport', ['@fn:carts', 'commerce:Flux en cours']],
  ],
  industry: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ...DIRECTIONS.industry.map(d => [d.name, directionPages('industry', d)]),
  ],
  mines: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ...DIRECTIONS.mines.map(d => [d.name, directionPages('mines', d)]),
    ['Prospection', [['Prospection', ['@fn:prospectTeam']], ['Campagnes', ['@fn:prospectCampaigns']], ['Cases à étudier', ['@fn:prospectStudies']], ['Gisements reconnus', ['@fn:deposits']]]],
  ],
  holdings: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ['Entreprises publiques', ['@fn:holdings']],
    ['Comptes annuels', ['@fn:accounts']],
    ['Politique du capital', [['Politique du capital', ['@fn:capitalPolicy']], ['Répartition annuelle', ['@fn:annualPayouts']]]],
    ['Friches', ['@fn:holdingsFriches']],
  ],
  works: [
    ['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']], ['Plafond de dépense', ['@fn:worksCap']]]],
    ['Routes', ['@fn:roads']],
    ['Camps', ['@fn:camps']],
    ['Corps des ouvriers', ['@fn:corps']],
  ],
  interior: [
    ['Secrétariat général', [
      ['Résumé', ['@kpis', '@dossiers', '@totals']],
      ['Population', ['Groupes de population']],
    ]],
    ['Administration territoriale', [
      ['Bureaux', ['@fn:offices']],
      ['Districts', ['@fn:districts']],
      ['Où vivent les gens', ['@fn:residence']],
      ['Logement', ['Logement']],
    ]],
    ['Immigration', [
      ['Attractivité', ['Attractivité']],
      ['Canaux', ['@reforms']],
    ]],
    ['Police', ['@fn:police']],
  ],
  foreign: [
    ['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']], ['Comptes rendus', ['Comptes rendus des missions']]]],
    ['Missions', [['En cours', ['Préparer une mission', 'Destinations', 'Missions en cours']], ['Archive', ['@fn:archiveMissions']]]],
    ['Offres', [['En cours', ['Offres rapportées par les missions']], ['Archive', ['@fn:archiveOffers']]]],
    ['Relations par pays', [['Relations', ['@fn:relations', 'Fournisseurs trouvés']], ['Pays voisins', ['@fn:countries']], ['Dossiers de marché', ['@fn:marketFiles']], ['Transit vers Irin', ['@fn:transit']]]],
  ],
  agriculture: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ...DIRECTIONS.agriculture.map(d => [d.name, directionPages('agriculture', d)]),
  ],
  research: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ['Filières', [['Prochaine marche', ['@fn:researchNext']], ...Object.keys(DIRECTIONS).filter(m => DIRECTIONS[m].some(d => d.sites)).flatMap(m => DIRECTIONS[m].filter(d => d.sites).map(d => [d.name, ['@fn:researchDir:' + m + ':' + d.id]]))]],
  ],
  health: [['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']], ['Santé publique', ['Santé publique']]]]],
  defense: [['Secrétariat général', ['@kpis', '@dossiers', '@totals']]],
};
// Chaque ministère a un onglet « Recommandations » : les rapports spontanés de son ministre (ou de celui qui porte le portefeuille)
for (const id in SECRETARIATS) if (isMinistryId(id)) SECRETARIATS[id].splice(1, 0, ['Recommandations', ['@fn:recs']]);
// La recherche d'une filière est dans la direction qui gère ses sites ; un ministère sans filière n'a pas de page de veille
// (toutes les améliorations sont au ministère de la Recherche, et une amélioration au point fait une alerte)
// Le secrétariat qui traite chaque type de dossier
const DOSSIER_SEC = { concession: 'Secrétariat général', camp: 'Camps', visit: 'Offres', agreementRenewal: 'Offres', immigration: 'Immigration', police: 'Police', tax: 'Fiscalité et douanes', carts: 'Charroi' };

// Découpe une vue en sections : { head, sections: Map(titre → html) }
function viewSections(html) {
  const box = document.createElement('div');
  box.innerHTML = html;
  const sections = new Map();
  for (const h3 of [...box.querySelectorAll('h3')]) {
    const wrap = document.createElement('div');
    const parts = [h3];
    let n = h3.nextSibling;
    while (n && !(n.nodeType === 1 && (n.tagName === 'H3' || (n.querySelector && n.querySelector('h3'))))) { parts.push(n); n = n.nextSibling; }
    for (const p of parts) wrap.appendChild(p);
    sections.set(h3.textContent.trim(), wrap.innerHTML);
  }
  for (const c of [...box.querySelectorAll('.cols > div, .cols')]) if (!c.textContent.trim()) c.remove();
  return { head: box.innerHTML, sections };
}
const viewCache = {};
const viewOf = id => viewCache[id] || (viewCache[id] = viewSections(id === 'construction' ? constructionHtml() : BUREAU_VIEWS[id] ? BUREAU_VIEWS[id]() : ''));

// Pages faites pour les secrétariats, à partir de ce qui existe déjà
// Les pages dont le contenu a besoin de toute la largeur du classeur (tableaux larges, catalogues)
const WIDE_FN = new Set(['tradePolicy', 'accounts', 'residence', 'prospectCampaigns', 'prospectStudies', 'domesticPrices', 'recs', 'countries', 'marketFiles', 'transit', 'merchants', 'merchantsArchive', 'holdings', 'holdingsFriches', 'researchAll', 'researchDir', 'researchNext', 'stateContracts', 'dirResearch', 'dirSites', 'dirProjects', 'worksQueue', 'licenses', 'corps', 'empOverview', 'empSkills', 'empEmployers', 'empSectors', 'council', 'annualPayouts', 'goodsBalance', 'constructionDemand', 'costStructure', 'deposits', 'capitalPolicy', 'gdp', 'series', 'privateHealth', 'privateSignals']);
const SEC_FN = {
  tradePolicy: () => tradePolicyHtml(),
  privateHealth: () => privateHealthHtml(),
  privateSignals: () => privateSignalsHtml(),
  recs: id => recsHtml(id),
  annualPayouts: () => annualPayoutsHtml(),
  accounts: () => accountsHtml(),
  constructionDemand: () => constructionDemandHtml(),
  residence: () => residenceHtml(),
  capitalPolicy: () => capitalPolicyHtml(),
  countries: () => countriesHtml(),
  marketFiles: () => marketFilesHtml(),
  transit: () => transitHtml(),
  merchants: () => merchantsHtml(),
  marketTrade: () => marketTradeHtml(),
  domesticPrices: () => domesticPricesHtml(),
  prospectTeam: () => prospectTeamHtml(),
  prospectCampaigns: () => prospectCampaignsHtml(),
  prospectStudies: () => prospectStudiesHtml(),
  deposits: () => depositsHtml(),
  fishBanks: () => fishBanksHtml(),
  herdCounter: () => herdCounterHtml(),
  merchantsArchive: () => { const L = (state.archive || {}).merchants || []; return '<h3>Commerçants sortis</h3>' + (L.length ? '<table class="grid"><tr><th>Date</th><th>Commerçant</th><th>Spécialité</th><th>Installé le</th><th>Issue</th></tr>' + L.map(x => `<tr><td>${shortDate(x.archivedDay)}</td><td>${x.name}</td><td>${MERCHANTS.specialtyNames[x.specialty]}</td><td>${shortDate(x.since)}</td><td>${x.outcome}</td></tr>`).join('') + '</table>' : note('Aucun.')); },
  holdings: () => holdingsHtml(),
  holdingsFriches: () => holdingsFrichesHtml(),
  archiveOffers: () => archivedOffersHtml() || '<h3>Archive des offres</h3>' + note('Aucune offre archivée.'),
  archiveMissions: () => archivedMissionsHtml() || '<h3>Archive des missions</h3>' + note('Aucune mission revenue.'),
  customs: () => `<h3>Douane par produit</h3><table class="grid"><tr><th>Bien</th><th>Route la moins chère</th><th>Taux</th></tr>`
    + stockGoods().filter(g => !GOODS[g].exportOnly).map(g => { const b = bestRoute(g); return b ? `<tr><td>${GOODS[g].name}</td><td>${ROUTES[b.route].name}</td><td>${fmt(customsFor(b.route, g) * 100)} %</td></tr>` : ''; }).join('') + '</table>'
    + note('Un accord commercial avec baisse réciproque réduit la douane sur ses produits.'),
  // Directions : les sites qu'elles gèrent (publics et privés)
  dirSites: (id, k) => {
    const d = directionOf(k), sites = state.facilities.filter(f => d.sites.includes(f.type));
    const links = `<p>Production, consommation, échanges et stock de ses biens : ${button('goto', 'Bilan par bien', `data-id="economy" data-sec="Production et coûts" data-sub="Bilan par bien" data-gfilter="${k}" class="small"`)} · ventes et prix obtenus : ${goBtn('Ventes par produit', 'commerce', 'Marché intérieur', 'Ventes par produit')}</p>`;
    let html = `<h3>Sites</h3>`;
    if (!sites.length) return html + note('Aucun site.') + links;
    html += '<table class="grid"><tr><th>Site</th><th>Exploitant</th><th>Ouvriers</th><th>Production / mois</th><th>État</th></tr>';
    for (const f of sites) {
      const def = FACILITIES[f.type], firm = f.firm && firmById(f.firm);
      const who = firm ? firm.name : `<a href="#" data-action="open-enterprise" data-type="${f.type}">${ENTERPRISES[f.type].name}</a>`;
      const staff = Object.keys(def.max).map(q => `${fmtP(f.workers[q] || 0)}/${fmtP(maxOf(f, q))} ${q}`).join(' · ');
      const state_ = f.ruin ? '<span class="stamp">Friche</span>' : f.techIdle ? '<span class="stamp">Chômage technique</span>' : f.blockers.length ? blockStamp(f.blockers) : 'en activité';
      html += `<tr><td>${facilityName(f)}</td><td>${who}</td><td>${staff}</td><td>${f.lastOutput >= 0.005 ? qtyLabel(def.output, f.lastOutput * WEEKS_PER_MONTH) : '—'}</td><td>${state_}</td></tr>`;
    }
    return html + '</table>' + links;
  },
  // Directions : les chantiers de leurs sites, et de quoi en préparer de nouveaux
  dirProjects: (id, k) => {
    // La liste des chantiers vit aux Chantiers : ici, une ligne, un lien filtré sur la direction, et de quoi en préparer
    const d = directionOf(k), tpls = d.sites.map(facilityTemplate);
    const list = topProjects().filter(p => p.status !== 'done' && dirProjectMatch(p, d));
    const act = list.filter(p => p.status === 'active').length;
    let html = '<h3>Projets</h3><p>' + (list.length ? `${fmt(list.length)} chantier${list.length > 1 ? 's' : ''} (${fmt(act)} en cours). ` : 'Aucun chantier en cours. ')
      + goBtn('Voir aux Chantiers', 'construction', null, null, 'Projets', 'd:' + k) + '</p>';
    return html + `<p>${tpls.map(t => button('prepare', `Préparer : ${PROJECTS[t].name.toLowerCase()}`, `data-type="${t}"`)).join(' ')}</p>`;
  },
  dirResearch: (id, k) => { const d = directionOf(k); return nextStepsHtml(d.sites) + '<h3>Améliorations</h3>' + d.sites.map(techLadder).join(''); },
  // Travaux publics : la file unique des chantiers commandés par les ministères, dans l'ordre de priorité
  worksCap: () => worksCapHtml(),
  entCap: () => entCapHtml(),
  worksQueue: () => {
    const list = worksOrder(), sl = worksSlots(), running = list.filter(p => p.status === 'active').length;
    let html = `<h3>File des chantiers</h3><p><b>${fmt(running)}</b> en cours sur <b>${fmt(sl.n)}</b> à la fois <small>(techniciens : ${fmt(sl.techs)} · budget : ${fmt(sl.budget)} · équipes du corps de ${fmt(crewSize())} ouvriers : ${fmt(sl.crews)})</small></p>`;
    let rank = 0;
    if (!list.length) return html + note('Aucun chantier commandé.');
    html += '<table class="grid"><tr><th>Rang</th><th>Projet</th><th>Maître d’ouvrage</th><th>État</th><th>Avancement</th><th>ETA</th><th></th></tr>';
    list.forEach((p, i) => {
      html += `<tr><td>${i + 1}</td><td><a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a></td><td>${bureauName(p.ministry)}</td>`
        + `<td>${statusText(p)}${p.status === 'active' && !p.working && p.blockers[0] ? ' ' + blockStamp(p.blockers) : ''}${p.status === 'queued' ? `<br><small>démarre dès qu’une place se libère : rang n° ${fmt(++rank)}${running >= sl.n ? ` (${sl.why || 'toutes les places sont prises'})` : p.blockers && p.blockers[0] && !/file d’attente/.test(p.blockers[0]) ? ` (${p.blockers[0]})` : ''}</small>` : ''}</td>`
        + `<td>${p.status === 'active' ? bar(p.progress) : '—'}</td><td>${p.status === 'active' ? etaText(p) : '—'}</td>`
        + `<td>${button('prio-up', '↑', `data-id="${p.id}" title="Monter" ${i === 0 ? 'disabled' : ''}`)} ${button('prio-down', '↓', `data-id="${p.id}" title="Descendre" ${i === list.length - 1 ? 'disabled' : ''}`)}</td></tr>`;
    });
    return html + '</table>';
  },
  // Travaux publics : personnel administratif (permanent) et personnel de chantier (effectif maximal, renvoi, rappel)
  corps: () => {
    const o = MINISTRY_OPEX.works, fill = q => state.labor ? state.labor.fill[q] ?? 1 : 1;
    let html = '<h3>Personnel des Travaux publics</h3><table class="grid"><tr><th>Personnel</th><th>Qualif.</th><th>Effectif maximal</th><th>Inscrits</th><th>Au travail, payés</th><th>Sans chantier, sans salaire</th><th>Renvoyés rappelables</th></tr>';
    const fT = Math.floor((state.worksTechs || 0) * fill('T'));
    html += `<tr><td>Techniciens de chantier (permanents, un par chantier)</td><td>T</td><td><input type="number" min="0" step="1" value="${state.worksTechs || 0}" data-works-techs="1" class="small"></td><td>${fmt(fT)}</td><td>${fmt(fT)}</td><td>—</td><td>—</td></tr>`;
    for (const q in o.staff || {}) html += `<tr><td>Administratif (permanent)</td><td>${q}</td><td>${fmt(o.staff[q])}</td><td>${fmt(Math.floor(o.staff[q] * fill(q)))}</td><td>${fmt(Math.floor(o.staff[q] * fill(q)))}</td><td>—</td><td>—</td></tr>`;
    for (const q in state.corps) html += `<tr><td>Chantier</td><td>${q}</td><td><input type="number" min="0" step="1" ${isFinite(corpsCap(q)) ? `max="${corpsCap(q)}"` : ''} value="${Math.min(state.corps[q], corpsCap(q))}" data-corps="${q}" class="small">${isFinite(corpsCap(q)) ? ` <small>plafond ${fmt(corpsCap(q))} tant que les Travaux publics sont un portefeuille</small>` : ''}</td>`
      + `<td>${fmtP(corpsHired(q))}</td><td>${fmtP(corpsAtWork(q))}</td><td>${corpsIdle(q) >= 1 ? fmtP(corpsIdle(q)) : '—'}</td><td>${(state.corpsRecall || {})[q] >= 1 ? fmtP(state.corpsRecall[q]) : '—'}</td></tr>`;
    html += '</table>' + note('Le corps est payé au chantier : seuls les ouvriers qu’appellent les chantiers en cours touchent un salaire. Les autres restent inscrits, sans salaire, au chômage : un site, un commerçant, un chantier privé ou la recherche peuvent les embaucher, et il faudra recruter de nouveau. Les techniciens de chantier sont permanents.');
    if (state.corpsDismissed) html += `<p><span class="stamp">Personnel renvoyé</span> ${button('corps-recall', 'Rappeler le personnel de chantier')}</p>`;
    else html += `<p>${button('corps-dismiss', 'Renvoyer le personnel de chantier', corpsBusy() ? 'disabled title="Des chantiers sont en cours"' : '')}</p>`;
    html += corpsDeployHtml();
    // Le marché du travail a sa page : ici, ce qu'il reste à embaucher
    const L = laborMarket(), vac = QS.reduce((t, q) => t + (L[q].vacant || 0), 0);
    html += `<p>Actifs libres : ${['N', 'Q', 'T'].map(q => `${fmtP(L[q].free)} ${q}`).join(', ')} ; ${fmtP(vac)} poste${vac >= 2 ? 's' : ''} vacant${vac >= 2 ? 's' : ''} dans le pays. ${laborLink('Emploi')}</p>`;
    return html;
  },
  // Commerce : licences d'importation demandées par les entreprises et les commerçants
  licenses: () => {
    const L = state.licenses || [], pending = L.filter(l => l.status === 'pending');
    const twoLicences = note('La licence d’importation est celle des entreprises (publiques ou privées) qui veulent un bien que ni le marché de détail ni la Société nationale n’ont. La licence de commerçant est autre chose : le droit d’avoir sa place de marché (Commerce › Marché intérieur) ; un commerçant achète à la Société nationale et ne demande aucune licence d’importation.');
    let html = '<h3>Demandes en attente</h3>' + twoLicences;
    html += pending.length ? '<table class="grid"><tr><th>Demandeur</th><th>Produit</th><th>Volume</th><th>Couverture</th><th>Valeur (sortie d’or)</th><th>Dans le pays</th><th>Décision</th></tr>'
      + pending.map(l => `<tr><td>${l.name}</td><td>${GOODS[l.good].name}</td><td>${cargo(l.good, l.qty)}</td><td>${fmt(l.months)} mois</td><td>${fmt(importQuote(l.good, l.qty).cost)}</td><td>${licenseContext(l.good)}</td>`
        + `<td>${licenseButtons(l)}</td></tr>`).join('') + '</table>'
      : note('Aucune demande.');
    const done = L.filter(l => l.status !== 'pending').slice(0, 8);
    if (done.length) html += '<h3>Décisions récentes</h3><table class="grid"><tr><th>Date</th><th>Demandeur</th><th>Produit</th><th>Accordé</th><th>Suite</th></tr>'
      + done.map(l => `<tr><td>${shortDate(l.decidedDay ?? l.day)}</td><td>${l.name}</td><td>${GOODS[l.good].name}</td><td>${l.status === 'refused' ? '<span class="warn">refusé</span>' : `${cargo(l.good, l.granted)} <small>(${fmt((l.share ?? l.granted / Math.max(1, l.qty)) * 100)} % de ${cargo(l.good, l.qty)})</small>`}</td>`
        + `<td>${l.blocked ? `<span class="warn">${l.blocked}</span>` : l.toShip > 0.5 ? 'à importer' : state.ships.some(s => s.license === l.id) ? 'en mer' : l.status === 'refused' ? '—' : 'livré'}</td></tr>`).join('') + '</table>';
    return html;
  },
  // Courbe du chômage : taux total, dont chômage technique et corps sans chantier
  carts: () => {
    const T = state.snt, L = T && (T.lastWeek || { revenue: 0, wages: 0 });
    return '<h3>Charrettes par entrepôt</h3><table class="grid"><tr><th>Entrepôt</th><th>Charrettes</th><th>En service</th><th>Occupées</th><th>Capacité (t / sem.)</th><th>Saturation</th></tr>'
      + warehouses().map(w => { const used = (w.cartsUsed || 0) / Math.max(1, cartsInService(w));
        return `<tr><td>${w.name}</td><td>${w.id === state.port.depotId ? fmt(w.carts || 0) : `<input type="number" min="0" step="1" value="${w.carts || 0}" data-carts="${w.id}" class="small">`}</td><td>${fmt(cartsInService(w))}</td><td>${fmt(w.cartsUsed || 0)}</td><td>${fmt(cartCapacityWeek(w))}</td>`
          + `<td class="${w.blockedWeeks ? 'warn' : ''}">${fmt(used * 100)} %${w.blockedWeeks ? ` · saturé depuis ${fmt(w.blockedWeeks)} sem.` : ''}</td></tr>`; }).join('') + '</table>'
      + (T ? `<p>${NATIONAL_TRANSPORT.name} : trésorerie ${fmt(T.cash)}, marge ${fmtSigned((L.revenue - L.wages) * WEEKS_PER_MONTH)} / mois, ${fmt(T.busyCarts || 0)} charrettes en route sur ${fmt(totalCarts())}. ${button('open-enterprise', 'Fiche de la Société', 'data-type="snt"')}</p>` : '')
      + note('Surfaces : hors piste ~12 km par jour et 0,5 t par charrette ; piste ~20 km et 1 t ; route empierrée ~27 km et 1,5 t. La Société achète des charrettes quand un entrepôt est saturé et que sa caisse le permet.');
  },
  roads: () => {
    const roads = topProjects().filter(p => p.type === 'road');
    let html = `<h3>Routes</h3><p>${fmt(state.cells.filter(c => c.road && !c.paved).length * MAP.cellKm)} km de piste · ${fmt(pavedKm())} km de route empierrée (cantonniers : ${fmt(pavedKm() * ROAD.pavedUpkeepPerKmMonth)} par mois)</p>`;
    html += roads.length ? projectList(roads) : note('Aucune route. On la lance depuis « Chantiers », entre deux entrepôts, bourgs ou l’avant-poste.');
    return html + button('prepare', 'Préparer une route', 'data-type="road"');
  },
  camps: () => {
    const list = state.projects.filter(p => p.camp && p.camp.status !== 'dismantled' && !p.private);
    return '<h3>Camps</h3>' + (list.length ? '<table class="grid"><tr><th>Chantier</th><th>Case</th><th>État</th><th>Occupants</th></tr>'
      + list.map(p => `<tr><td>${p.name}</td><td>${cellName(p)}</td><td>${{ active: 'en service', pending: 'sort à décider', hamlet: 'laissé (hameau)' }[p.camp.status]}</td><td>${fmtP(p.camp.occupants || 0)}</td></tr>`).join('') + '</table>' : note('Aucun camp.'))
      + note(`Un camp laissé coûte ${fmt(CAMP.upkeepPerPlaceMonth)} par place et par mois tant qu’il n’est pas un bourg.`);
  },
  empOverview: () => empOverviewHtml(),
  empSkills: () => empSkillsHtml(),
  empEmployers: () => empEmployersHtml(),
  empSectors: () => empSectorsHtml(),
  empTraining: () => empTrainingHtml(),
  goodsBalance: () => goodsBalanceHtml(),
  costStructure: () => costStructureHtml(),
  gdp: () => gdpHtml(),
  series: (id, i) => seriesHtml(+i),
  offices: () => '<h3>Bureaux et couverture</h3><table class="grid"><tr><th>Bureau</th><th>Case</th><th>Ministère</th><th>Coût / mois</th></tr>'
    + state.offices.map(o => `<tr><td>${OFFICE_TYPES[o.type].name}</td><td>${cellName(o)}</td><td>${bureauName(OFFICE_TYPES[o.type].ministry)}</td><td>${fmt(OFFICE_TYPES[o.type].opexMonth)}</td></tr>`).join('') + '</table>'
    + `<p>Couverture du territoire : ${fmt(coverageShare() * 100)} % ; population administrée : ${fmt(adminShare() * 100)} %.</p>`,
  police: () => {
    const posts = state.offices.filter(o => o.type === 'police');
    const unadmin = state.cells.filter(c => c.pop > 0 && c.coverage <= 0.5);
    return '<h3>Police</h3>' + (posts.length ? '<ul class="list">' + posts.map(o => `<li>Poste de police en ${cellName(o)}</li>`).join('') + '</ul>' : note('Aucun poste.'))
      + '<h3>Lieux habités hors administration</h3>' + (unadmin.length ? '<ul class="list">' + unadmin.map(c => `<li>${cellName(c)} : ${fmtP(c.pop)} habitants${c.hamlet ? ' (hameau)' : ''}</li>`).join('') + '</ul>' : note('Aucun.'));
  },
  stateContracts: () => stateContractsHtml(),
  researchNext: () => nextStepsHtml([...new Set(Object.values(TECHS).map(T => T.type))]) + (hqBuilt('research') ? `<p>${researchStaffText()}</p>` : note(`Programmes impossibles tant que le ${PROJECTS.hqResearch.name.toLowerCase()} n’est pas bâti ; la pratique continue.`)),
  researchDir: (id, k) => { const d = directionOf(k); return `<h3>${d.name}</h3>` + d.sites.map(techLadder).join(''); },
  // Recherche : pas d'arbre, une échelle par type de site ; en tête, la prochaine marche de chaque filière
  researchAll: () => {
    const types = [...new Set(Object.values(TECHS).map(T => T.type))];
    let html = nextStepsHtml(types);
    if (!hqBuilt('research')) html += note(`Programmes impossibles tant que le ${PROJECTS.hqResearch.name.toLowerCase()} n’est pas bâti ; la pratique continue.`);
    for (const m of [...new Set(types.map(t => PROJECTS[facilityTemplate(t)].ministry))]) {
      html += `<h3>${bureauName(m)}</h3>` + types.filter(t => PROJECTS[facilityTemplate(t)].ministry === m).map(techLadder).join('');
    }
    return html;
  },
  transport: () => transportHtml(),
  // Gouverneur (sans Relations extérieures) : une mission de prospection libre à la fois, n'importe où
  govMission: () => {
    const busy = state.missions[0];
    let html = '<h3>Mission de prospection</h3>';
    if (busy) return html + `<p>Mission en cours vers <b>${MARKETS[busy.country].name}</b>, partie le ${shortDate(busy.startDay)}, retour le ${shortDate(busy.endDay)} (${fmt(busy.spent)} dépensés). Une seule à la fois.</p>`;
    const c = MISSIONS[ui.mission.country] ? ui.mission.country : Object.keys(MISSIONS)[0];
    html += `<div class="form">Destination <select data-mission="country">${Object.keys(MISSIONS).map(k => `<option value="${k}" ${k === c ? 'selected' : ''}>${MARKETS[k].name}</option>`).join('')}</select> `
      + `<small>${fmt(MISSIONS[c].months[0])} à ${fmt(MISSIONS[c].months[1])} mois · ${fmt(MISSIONS[c].cost[0])} à ${fmt(MISSIONS[c].cost[1])}</small> `
      + button('gov-mission', 'Envoyer la mission', `data-country="${c}"`) + '</div>';
    return html + '<p>Prospection libre : l’envoyé rapporte une à trois offres choisies par le pays.</p>';
  },
  // Intérieur : les districts, leur chef, et la population enregistrée à l'état civil
  districts: () => {
    const D = state.districts || [], pop = totalPopulation(), reg = registeredPop();
    let html = `<h3>Districts</h3><p>Un bourg (ou la capitale) de ${fmt(DISTRICT.minPop)} habitants devient un district : il tient les cases à ${fmt(DISTRICT.radius)} cases autour de lui (${fmt(DISTRICT.radius * MAP.cellKm)} km).</p>`;
    html += D.length ? '<table class="grid"><tr><th>District</th><th>Siège</th><th>Depuis</th><th>Habitants</th><th>Bourgs</th><th>Gouverneur</th></tr>'
      + D.map(d => {
        const cells = state.cells.filter(c => districtOf(c) === d);
        return `<tr><td>${d.name}</td><td>${cellName(d)}</td><td>${shortDate(d.day)}</td><td>${fmt(cells.reduce((t, c) => t + c.pop, 0))}</td><td>${fmt(state.towns.filter(t => districtOf(cellAt(t.x, t.y)) === d).length)}</td><td>${d.chief.name}, ${fmt(d.chief.age)} ans, ${d.chief.ethnicity}</td></tr>`;
      }).join('') + '</table>' : '<p>Aucun district pour l’instant.</p>';
    html += `<h3>État civil</h3><p>Population enregistrée : <b>${fmtP(reg)}</b> sur ${fmtP(pop)} (${fmt(pop ? reg / pop * 100 : 0)} %), à ${fmt(OFFICE_TYPES.civil.registerCells * MAP.cellKm)} km d’un bureau de l’état civil.</p>`;
    return html;
  },
  loans: () => {
    const loans = state.loans || [];
    return '<h3>Prêts bilatéraux</h3>' + (loans.length ? '<table class="grid"><tr><th>Prêteur</th><th>Encours</th><th>Mensualité</th><th>État</th></tr>'
      + loans.map(l => `<tr><td>${MARKETS[l.lender].name}</td><td>${fmt(l.principal)}</td><td>${fmt(l.monthly)}</td><td>${l.defaulted ? '<span class="warn">défaut</span>' : l.monthsLeft <= 0 ? 'remboursé' : l.late ? `<span class="warn">${fmt(l.late)} mois de retard</span>` : 'à jour'}</td></tr>`).join('') + '</table>' : note('Aucun prêt.'));
  },
  relations: () => '<h3>Relations par pays</h3><table class="grid"><tr><th>Pays</th><th>Relation</th><th>Accord</th><th>Contrats</th><th>Prêts</th></tr>'
    + Object.keys(MARKETS).map(c => `<tr><td>${MARKETS[c].name} <small>(${MARKETS[c].role})</small></td><td>${bar((state.relations[c] ?? 50) / 100, fmt(state.relations[c] ?? 50))}</td>`
      + `<td>${activeAgreements().some(a => a.country === c) ? 'oui' : '—'}</td><td>${fmt(state.contracts.filter(x => x.partner === c).length)}</td><td>${fmt((state.loans || []).filter(l => l.lender === c && !l.defaulted && l.monthsLeft > 0).length)}</td></tr>`).join('') + '</table>',
};

// Travaux publics › Corps des ouvriers : où travaille le corps cette semaine, et les 8 dernières semaines (lot R2d)
function corpsStateOf(p) {
  if (p.hold) return 'suspendu';
  if (p.status === 'queued') return 'en file, attend une place';
  const need = q => p.labor[q] && p.laborDone[q] < p.labor[q].monthMen - 1e-9 && !p.workers[q];
  const bl = p.blockers || [], miss = bl.some(b => /manque/.test(b)) || (!p.working && p.limiting === 'matériaux');
  const waits = ['N', 'Q'].filter(need);
  if (waits.length) return `attend des ouvriers ${waits.join(' et ')}`;
  if (miss) return 'attend des matériaux';
  if (bl.some(b => /camp/.test(b))) return 'attend le ravitaillement du camp';
  if (!p.working && p.limiting === 'ouvriers') return 'attend des ouvriers';
  return p.working ? 'au travail' : bl.length ? 'à l’arrêt : ' + bl[0] : 'démarre';
}
function corpsDeployHtml() {
  const list = worksOrder();
  let html = '<h3>Cette semaine : où travaille le corps</h3>';
  if (!list.length) html += note('Aucun chantier public commandé : le corps n’a nulle part où travailler.');
  else {
    html += '<table class="grid"><tr><th>Rang</th><th>Chantier</th><th>Case</th><th>N au travail</th><th>Q au travail</th><th>Technicien</th><th>État</th></tr>';
    list.forEach((p, i) => {
      const w = q => p.labor[q] ? `${fmtP(p.status === 'active' && !p.hold ? p.workers[q] || 0 : 0)} / ${fmt(p.labor[q].max)}` : '—';
      const st = corpsStateOf(p);
      html += `<tr><td>${i + 1}</td><td><a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a></td><td>${cellName(cellAt(p.x, p.y))}</td><td>${w('N')}</td><td>${w('Q')}</td>`
        + `<td>${p.status === 'active' && !p.hold ? '1' : '—'}</td><td>${/attend|arrêt|suspendu/.test(st) ? `<span class="warn">${st}</span>` : st}</td></tr>`;
    });
    html += '</table>';
  }
  const idle = q => Math.floor(corpsIdle(q) + 1e-9), rec = q => Math.floor((state.corpsRecall || {})[q] || 0);
  html += `<p>Sans chantier (inscrits, sans salaire) : ${fmtP(idle('N'))} N, ${fmtP(idle('Q'))} Q · renvoyés rappelables : ${fmtP(rec('N'))} N, ${fmtP(rec('Q'))} Q.</p>`;
  const hist = (state.corpsHist || []).slice().reverse();
  html += '<h3>Les 8 dernières semaines</h3>';
  if (!hist.length) html += note('Pas encore de relevé : il s’écrit chaque semaine.');
  else {
    html += '<table class="grid"><tr><th>Semaine du</th><th>N au travail</th><th>Q au travail</th><th>Sans chantier</th><th>Chantiers servis</th><th>Attendaient des N</th><th>Attendaient des Q</th></tr>';
    for (const r of hist) html += `<tr><td>${shortDate(r.day)}</td><td>${fmtP(r.atN)}</td><td>${fmtP(r.atQ)}</td><td>${fmtP(r.idleN + r.idleQ)}</td><td>${fmt(r.served)}</td><td>${r.waitN ? `<span class="warn">${fmt(r.waitN)}</span>` : '—'}</td><td>${r.waitQ ? `<span class="warn">${fmt(r.waitQ)}</span>` : '—'}</td></tr>`;
    html += '</table>';
  }
  return html;
}
