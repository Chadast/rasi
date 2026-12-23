'use strict';
// Rasi – interface : secrétariats (SECRETARIATS), contenu de leurs sections (SEC_FN), cache de vues.

// Lot R11 : la structure des ministères est une donnée (MINISTRIES, data_institutions_publiques.js) ; ce fichier n'en garde que le contenu des parties (SEC_FN)
const SECRETARIATS = MINISTRIES;
// Lot R9a : les recommandations des ministres se lisent au seul Gouverneur ; chaque ministère n'en garde qu'une ligne et un lien (recsLineHtml, dans son Résumé)
// La recherche d'une filière est dans la direction qui gère ses sites ; un ministère sans filière n'a pas de page de veille
// (toutes les améliorations sont au ministère de la Recherche, et une amélioration au point fait une alerte)
// La page de l'indice des prix (Économie › Ménages), où le jeu renvoie
const PRICE_INDEX_PAGE = 'Indice des prix';
// Direction retirée par le lot R11 → direction qui l'a reprise (une partie chargée rouverte sur l'ancienne page)
const SEC_RENAMED = { 'holdings|Politique du capital': 'Capital', 'economy|Production et coûts': 'Production et prix', 'economy|Comptes de la nation': 'PIB', 'economy|Séries': 'Institut', 'commerce|Politique commerciale': 'Importations', 'commerce|Licences d’importation': 'Importations', 'commerce|Société nationale': 'Stocks de l’État', 'commerce|Réserve stratégique': 'Stocks de l’État' };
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
const WIDE_FN = new Set(['pvtFirms', 'pvtLoans', 'pvtWhere', 'pvtLife', 'food', 'holdSummary', 'restr', 'groupPage', 'shares', 'exState', 'exMarket', 'exInter', 'exMoney', 'ecoSummary', 'gdp', 'gdpDetail', 'forecast', 'homes', 'institute', 'finTaxes', 'access', 'empOverview', 'empEmployers', 'goodsBalance', 'priceChain', 'costStructure', 'finRecs', 'finSummary', 'finTreasury', 'finBop', 'finIn', 'finOut', 'finMinistries', 'annualCaps', 'finDebt', 'poolBilan', 'poolResult', 'poolAssets', 'poolDebts', 'wagesPrices', 'penalties', 'treasuryDefault', 'programmes', 'schools', 'graduates', 'refugees', 'houses', 'tradePolicy', 'accounts', 'residence', 'prospectCampaigns', 'prospectStudies', 'domesticPrices', 'countries', 'marketFiles', 'transit', 'merchants', 'merchantsArchive', 'holdings', 'holdingsFriches', 'bourse', 'researchSector', 'researchNext', 'stateContracts', 'dirResearch', 'dirSites', 'dirProjects', 'worksQueue', 'licenses', 'corps', 'empOverview', 'empSkills', 'empEmployers', 'empSectors', 'council', 'annualPayouts', 'goodsBalance', 'constructionDemand', 'costStructure', 'priceChain', 'deposits', 'capitalPolicy', 'gdp', 'series', 'privateHealth', 'privateSignals']);
const SEC_FN = {
  finRecs: () => recsLineHtml('finance'),
  finSummary: () => finSummaryHtml(),
  finTreasury: () => finTreasuryHtml(),
  finBop: () => finBopHtml(),
  finIn: () => treasuryLedgerHtml('in'),
  finOut: () => treasuryLedgerHtml('out'),
  finMinistries: () => finMinistriesHtml(),
  finDebt: () => finDebtHtml(),
  poolBilan: () => poolBilanHtml(),
  poolResult: () => poolResultHtml(),
  poolAssets: () => poolAssetsHtml(),
  poolDebts: () => poolDebtsHtml(),
  wagesPrices: () => wagesPricesHtml(),
  penalties: () => penaltiesHtml(),
  programmes: () => programmesHtml(),
  housingOffice: () => housingOfficeHtml(),
  refugees: () => refugeesPageHtml(),
  houses: () => housesPageHtml(),
  tradePolicy: () => tradePolicyHtml(),
  pvtFirms: () => pvtFirmsHtml(),
  pvtLoans: () => pvtLoansHtml(),
  pvtWhere: () => pvtWhereHtml(),
  pvtLife: () => pvtLifeHtml(),
  food: () => foodHtml(),
  holdSummary: () => holdSummaryHtml(),
  restr: () => restrHtml(),
  groupPage: () => groupPageHtml(),
  shares: () => sharesHtml(),
  accounts: () => accountsHtml(),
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
  defenseForces: () => defenseForcesHtml(),
  defenseDocs: () => defenseDocsHtml(),
  defenseCorps: (id, corps) => defenseCorpsHtml(corps),
  herdCounter: () => herdCounterHtml(),
  merchantsArchive: () => { const L = (state.archive || {}).merchants || []; return '<h3>Commerçants sortis</h3>' + (L.length ? '<table class="grid"><tr><th>Date</th><th>Commerçant</th><th>Spécialité</th><th>Installé le</th><th>Issue</th></tr>' + L.map(x => `<tr><td>${shortDate(x.archivedDay)}</td><td>${x.name}</td><td>${MERCHANTS.specialtyNames[x.specialty]}</td><td>${shortDate(x.since)}</td><td>${x.outcome}</td></tr>`).join('') + '</table>' : note('Aucun.')); },
  holdings: () => holdingsHtml(),
  exState: () => exchangeStateHtml(), // la Bourse, une institution (ui_bourse.js)
  exMarket: (id, k) => exchangeMarketHtml(k),
  exInter: () => exchangeInterHtml(),
  exMoney: () => exchangeMoneyHtml(),
  holdingsFriches: () => holdingsFrichesHtml(),
  archiveOffers: () => archivedOffersHtml() || '<h3>Archive des offres</h3>' + note('Aucune offre archivée.'),
  archiveMissions: () => archivedMissionsHtml() || '<h3>Archive des missions</h3>' + note('Aucune mission revenue.'),
  // Directions : les sites qu'elles gèrent (publics et privés)
  dirSites: (id, k) => {
    const d = directionOf(k), sites = state.facilities.filter(f => d.sites.includes(f.type));
    const links = `<p>Production, consommation, échanges et stock de ses biens : ${button('goto', 'Bilan par bien', `data-id="economy" data-sec="Production et prix" data-sub="Bilan par bien" data-gfilter="${k}" class="small"`)} · ventes et prix obtenus : ${goBtn('Ventes par produit', 'commerce', 'Marché intérieur', 'Prix')}</p>`;
    let html = `<h3>Sites</h3>`;
    if (!sites.length) return html + note('Aucun site.') + links;
    html += '<table class="grid"><tr><th>Site</th><th>Exploitant</th><th>Ouvriers</th><th>Production / mois</th><th>État</th></tr>';
    for (const f of sites) {
      const def = FACILITIES[f.type], firm = f.firm && firmById(f.firm);
      const who = firm ? firm.name : `<a href="#" data-action="open-enterprise" data-type="${entKeyOf(f)}">${ENTERPRISES[entKeyOf(f)].name}</a>`;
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
  dirResearch: (id, k) => directionResearchHtml(directionOf(k)),
  // Travaux publics : la file unique des chantiers commandés par les ministères, dans l'ordre de priorité
  // Lot R8 : les plafonds annuels se règlent aux Finances ; les Travaux publics gardent une ligne et un lien
  annualCaps: () => annualCapsHtml(),
  reserve: () => reserveHtml(),
  worksCapLink: () => { const W = worksCapState(), cap = W.cap || worksCapAmount();
    return '<h3>Plafond de dépense</h3><table>' + row(`Plafond ${W.year}`, `${fmt(W.spent)} / ${fmt(cap)} ${bar(cap > 0 ? Math.min(1, W.spent / cap) : 1, `${fmt(cap > 0 ? W.spent / cap * 100 : 100)} %`)}`)
      + row('Réglage', goBtn('Finances, plafonds annuels', 'finance', 'Budget', ENT_CAP_PAGE)) + '</table>'; },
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
        + `<td>${button('prio-up', '↑', `data-id="${p.id}" title="Monter d’un rang (Maj + clic ou Ctrl + clic : en tête de file)"${i === 0 ? 'disabled' : ''}`)} ${button('prio-down', '↓', `data-id="${p.id}" title="Descendre" ${i === list.length - 1 ? 'disabled' : ''}`)}</td></tr>`;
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
    const out = roadKm(null), inside = state.cells.filter(c => (c.road || c.paved) && districtOf(c)).length * MAP.cellKm, cond = state.cells.filter(c => c.road && !c.paved && !districtOf(c)), avg = cond.length ? cond.reduce((t, c) => t + (c.trackCondition ?? 1), 0) / cond.length : 1;
    const unpaid = 1 - funded('works') * staffed('works');
    let html = `<h3>Routes</h3><p>Hors des districts : ${fmt(out.track)} km de piste (état moyen ${fmt(avg * 100)} %) · ${fmt(out.paved)} km de route empierrée. Entretien à la charge des Travaux publics : ${fmt(roadUpkeep(out))} par mois (${fmt(ROAD.trackUpkeepPerKmMonth)} par km de piste, ${fmt(ROAD.pavedUpkeepPerKmMonth)} par km de route empierrée, payé aux cantonniers, compté dans leur fonctionnement). `
      + (unpaid > 0.005 ? `<span class="warn">Le fonctionnement des Travaux publics n’est pas couvert : les pistes perdent ${fmt(unpaid * ROAD.trackDecayPerWeek * 100)} % d’état par semaine et disparaissent à 0 (en un an sans aucun entretien).</span> ` : '')
      + `Dans les districts : ${fmt(inside)} km de voies, entretenues par la caisse de chaque district.</p>`;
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
  empEmployers: () => empEmployersHtml(),
  schools: () => schoolsPageHtml(),
  graduates: () => graduatesPageHtml(),
  goodsBalance: () => goodsBalanceHtml(),
  costStructure: () => costStructureHtml(),
  priceChain: () => priceChainHtml(),
  gdp: () => gdpHtml(),
  gdpDetail: () => gdpDetailHtml(),
  forecast: () => forecastHtml(),
  homes: () => homesHtml(),
  institute: () => instituteHtml(),
  ecoSummary: () => ecoSummaryHtml(),
  finTaxes: () => finTaxesHtml(),
  access: () => accessHtml(),
  series: () => seriesPageHtml(),
  // Finances › Résumé : le défaut du Trésor n'y figure que quand il arrive (lot R11)
  treasuryDefault: () => treasuryDefaultCauses().length || heldProjects().length ? treasuryDefaultHtml() : '',
  // L'indice des prix vit à l'Économie (Ménages) : ailleurs, une ligne et un lien
  priceIndexLine: () => `<h3>Indice des prix</h3><p>Indice du panier : <b>${fmt(priceIndex() * 100)}</b> <small>(100 au départ)</small> ${goBtn('Détail à l’Économie', 'economy', 'Ménages', PRICE_INDEX_PAGE)}</p>`,
  offices: () => '<h3>Bureaux et couverture</h3><table class="grid"><tr><th>Bureau</th><th>Case</th><th>Ministère</th><th>Coût / mois</th></tr>'
    + state.offices.filter(o => !o.district).map(o => `<tr><td>${OFFICE_TYPES[o.type].name}</td><td>${cellName(o)}</td><td>${bureauName(OFFICE_TYPES[o.type].ministry)}</td><td>${fmt(officeOpex(o))}</td></tr>`).join('') + '</table>'
    + `<p>Couverture du territoire : ${fmt(coverageShare() * 100)} % ; population administrée : ${fmt(adminShare() * 100)} %.</p>`,
  police: () => {
    const posts = state.offices.filter(o => o.type === 'police');
    const dposts = posts.filter(o => o.district), spost = posts.filter(o => !o.district);
    const unadmin = state.cells.filter(c => c.pop > 0 && c.coverage <= 0.5);
    return '<h3>Police</h3>' + (posts.length ? '<ul class="list">' + spost.map(o => `<li>Poste de police en ${cellName(o)}</li>`).join('') + dposts.map(o => `<li>Poste de police du district ${(districtById(o.district) || { name: '' }).name} en ${cellName(o)}${o.open ? '' : ' (fermé faute de recettes)'}</li>`).join('') + '</ul>' : note('Aucun poste.'))
      + '<h3>Lieux habités hors administration</h3>' + (unadmin.length ? '<ul class="list">' + unadmin.map(c => `<li>${cellName(c)} : ${fmtP(c.pop)} habitants${c.hamlet ? ' (hameau)' : ''}</li>`).join('') + '</ul>' : note('Aucun.'));
  },
  stateContracts: () => stateContractsHtml(),
  researchNext: () => nextStepsHtml() + (hqBuilt('research') ? `<p>${researchStaffText()}</p>` : ''),
  researchSector: (id, i) => researchSectorHtml(Number(i)),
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
  districts: () => districtsPageHtml(), // lot A1 : voir ui_districts.js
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

// Défense › État des forces (lot R13a, page provisoire) : effectifs et plafond, besoins par rang, détachements par lieu
function defenseForcesHtml() {
  const D = state.defense, v = D && D.view;
  if (!D || !v) return '<p>Les corps de la Défense ne sont pas encore organisés.</p>';
  const ids = defenseCorpsIds(), tot = { Q: 0, N: 0 };
  for (const c of ids) for (const q of DEF_QS) tot[q] += D.staff[c][q] || 0;
  let html = kpis([['Plafond d’effectifs', `${fmtP(D.cap.Q)} Q, ${fmtP(D.cap.N)} N`], ['Embauchés', `${fmtP(tot.Q)} Q, ${fmtP(tot.N)} N`],
    ['Besoins du moment', `${fmtP(v.demand.Q)} Q, ${fmtP(v.demand.N)} N`], ['Besoins non couverts', fmtP(v.needs.filter(n => !n.covered).length), v.needs.some(n => !n.covered) ? 'neg' : '']]);
  html += `<p>Les besoins se calculent chaque semaine d’après le pays (ports, postes frontière, cases qui pêchent, forêts exploitées). Le plafond fixe les agents que le Gouverneur autorise ; il se relève aux objectifs annuels du 1er octobre ou sur un dossier au Gouverneur.</p>`;
  html += '<h3>Effectifs par corps</h3><table class="grid"><tr><th>Corps</th><th>Ministère</th><th>Besoin (Q / N)</th><th>Autorisé (Q / N)</th><th>Embauchés (Q / N)</th><th>En poste (Q / N)</th><th>Fonctionnement / mois</th></tr>';
  const parts = defenseOpexParts();
  for (const c of ids) {
    const need = defenseSum(v.needs.filter(n => n.corps === c)), t = v.target[c], p = (v.present || {})[c] || { Q: 0, N: 0 };
    html += `<tr><td>${esc(DEFENSE.corps[c].name)}</td><td>${bureauName(DEFENSE.corps[c].ministry)}</td><td>${fmtP(need.Q)} / ${fmtP(need.N)}</td><td>${fmtP(t.Q)} / ${fmtP(t.N)}</td><td>${fmtP(D.staff[c].Q)} / ${fmtP(D.staff[c].N)}</td><td>${fmtP(p.Q || 0)} / ${fmtP(p.N || 0)}</td><td>${fmt(parts[c] || 0)}</td></tr>`;
  }
  html += `<tr><th colspan="2">Total</th><td>${fmtP(v.demand.Q)} / ${fmtP(v.demand.N)}</td><td>${fmtP(D.cap.Q - v.left.Q)} / ${fmtP(D.cap.N - v.left.N)}</td><td>${fmtP(tot.Q)} / ${fmtP(tot.N)}</td><td></td><td>${fmt(defenseOpexMonth())}</td></tr></table>`;
  html += '<h3>Ordre de priorité</h3><p>Quand le plafond ne suffit pas, les rangs du haut sont servis d’abord.</p><table class="grid"><tr><th>Rang</th><th>Besoins</th><th>Agents (Q / N)</th><th>Couverts</th><th></th></tr>';
  D.order.forEach((r, i) => {
    const ns = v.needs.filter(n => n.rankId === r), s = defenseSum(ns), ok = ns.filter(n => n.covered).length;
    html += `<tr><td>${i + 1}. ${esc(DEFENSE.ranks[r].name)}</td><td>${fmtP(ns.length)}</td><td>${fmtP(s.Q)} / ${fmtP(s.N)}</td><td>${ns.length ? `${fmtP(ok)} sur ${fmtP(ns.length)}` : '—'}</td>`
      + `<td>${i > 0 ? button('defense-rank', '↑', `data-rank="${r}" data-dir="-1" class="small"`) : ''} ${i < D.order.length - 1 ? button('defense-rank', '↓', `data-rank="${r}" data-dir="1" class="small"`) : ''}</td></tr>`;
  });
  html += '</table><h3>Détachements par lieu</h3>';
  if (!v.needs.length) return html + '<p>Aucun besoin pour le moment.</p>';
  html += '<table class="grid"><tr><th>Lieu</th><th>Corps</th><th>Agents requis (Q / N)</th><th>En poste (Q / N)</th><th>En marche</th><th>État</th></tr>';
  for (const n of v.needs) {
    const got = n.got || { Q: 0, N: 0 };
    const st = !n.auth ? `Non couvert : plafond atteint${n.wait ? ` depuis ${fmtP(n.wait)} sem.` : ''}` : n.covered ? 'Au complet' : `Incomplet (${fmt((n.fill || 0) * 100)} %)`;
    html += `<tr class="${n.covered ? '' : 'warn'}"><td>${esc(n.label)}</td><td>${esc(DEFENSE.corps[n.corps].name)}</td><td>${fmtP(n.staff.Q || 0)} / ${fmtP(n.staff.N || 0)}</td><td>${fmtP(got.Q)} / ${fmtP(got.N)}</td><td>${n.marching && n.marching.Q + n.marching.N ? `${fmtP(n.marching.Q + n.marching.N)} (arrivée le ${esc(shortDate(n.arrive))})` : '—'}</td><td>${st}${(D.camps || {})[n.key] ? ' · camp' : ''}</td></tr>`;
  }
  return html + '</table>';
}

// Défense › Secrétariat général › Parapheur (lot R13b) : les documents à traiter rangés par priorité ; le premier est ouvert, le traiter ouvre le suivant
function defenseDocHtml(d) {
  const G = DOC_GENRES[d.genre];
  let html = `<div class="doc" style="border:1px solid #8a7a5a;padding:10px 14px;background:#fbf7ec;margin:8px 0"><p style="margin:0"><small>Ministère de la Défense — Secrétariat général</small></p>`
    + `<p style="margin:4px 0"><b>N° ${fmt(d.no)}</b> — ${esc(shortDate(d.day))} — <b>${esc(G.name)}</b></p>`
    + `<p style="margin:2px 0"><b>Objet</b> : ${esc(d.subject)}</p><p style="margin:2px 0"><b>De</b> : ${esc(d.from)} · <b>À</b> : ${esc(d.to)}</p>`
    + `<p>${esc(d.body)}</p><p>`;
  for (const [c, label] of DOC_DECISIONS[d.genre]) html += button('defense-doc', label, `data-id="${d.id}" data-choice="${c}"`) + ' ';
  return html + '</p></div>';
}
function defenseDocsHtml() {
  const D = state.defense;
  if (!D || !D.docs) return '<p>Le parapheur n’est pas encore ouvert.</p>';
  const q = defenseDocQueue(), later = D.docs.filter(d => d.until > state.day).sort((a, b) => a.until - b.until);
  let html = kpis([['Documents à traiter', fmt(q.length), q.length ? 'neg' : ''], ['Ajournés', fmt(later.length)], ['Traités (récents)', fmt(D.archive.length)]]);
  html += '<p>La secrétaire range les documents par priorité : le plus urgent est ouvert, et traiter un document ouvre le suivant. Une demande de relèvement du plafond approuvée part chez le Gouverneur (dossier du ministère de la Défense).</p>';
  if (!q.length) html += '<p><b>Le parapheur est vide.</b></p>';
  else {
    html += `<h3>À traiter : ${esc(DOC_GENRES[q[0].genre].name)} n° ${fmt(q[0].no)}</h3>` + defenseDocHtml(q[0]);
    if (q.length > 1) {
      html += '<h3>Les suivants, par priorité</h3><table class="grid"><tr><th>N°</th><th>Date</th><th>Genre</th><th>Objet</th></tr>';
      for (const d of q.slice(1)) html += `<tr><td>${fmt(d.no)}</td><td>${esc(shortDate(d.day))}</td><td>${esc(DOC_GENRES[d.genre].name)}</td><td>${esc(d.subject)}</td></tr>`;
      html += '</table>';
    }
  }
  if (later.length) {
    html += '<h3>Ajournés</h3><table class="grid"><tr><th>N°</th><th>Genre</th><th>Objet</th><th>Revient le</th></tr>';
    for (const d of later) html += `<tr><td>${fmt(d.no)}</td><td>${esc(DOC_GENRES[d.genre].name)}</td><td>${esc(d.subject)}</td><td>${esc(shortDate(d.until))}</td></tr>`;
    html += '</table>';
  }
  if (D.archive.length) {
    html += '<h3>Derniers documents traités</h3><table class="grid"><tr><th>N°</th><th>Genre</th><th>Objet</th><th>Décision</th><th>Le</th></tr>';
    for (const a of D.archive) html += `<tr><td>${fmt(a.no)}</td><td>${esc(DOC_GENRES[a.genre].name)}</td><td>${esc(a.subject)}</td><td>${esc(a.how)}</td><td>${esc(shortDate(a.closed))}</td></tr>`;
    html += '</table>';
  }
  return html;
}

// Une page par corps : le commandant, la chaîne de commandement, les compagnies, les besoins et les détachements par lieu, avec leur fiche
function defenseCorpsHtml(corps) {
  const D = state.defense, v = D && D.view, C = DEFENSE.corps[corps];
  if (!D || !v || !C) return '<p>Les corps de la Défense ne sont pas encore organisés.</p>';
  const ns = v.needs.filter(n => n.corps === corps), tgt = v.target[corps], pres = (v.present || {})[corps] || { Q: 0, N: 0 };
  const minister = ministerOf('defense');
  let html = kpis([['Besoins', fmt(ns.length)], ['Couverts', `${fmt(ns.filter(n => n.covered).length)} sur ${fmt(ns.length)}`, ns.some(n => !n.covered) ? 'neg' : ''],
    ['Embauchés (Q / N)', `${fmtP(D.staff[corps].Q)} / ${fmtP(D.staff[corps].N)}`], ['En marche', fmt(D.march.filter(m => m.corps === corps).length)]]);
  html += `<h3>Commandement</h3><p><b>Commandant</b> : ${esc(defenseCommanderText(corps))}.</p>`
    + `<p>Chaîne de commandement : ministre de la Défense${minister ? ` (${esc(minister.name)})` : ''} → commandant des ${esc(C.name)} → chef de compagnie → chef de détachement. `
    + `La compétence du commandant joue sur l’effet du corps (±${fmt(FOUNDING.ministerEffect * 100)} % par point autour de 3)${corps === 'forest' ? ' ; le poste de gardes forestiers est tout ou rien, elle n’y joue pas' : corps === 'troops' ? ' ; une garnison n’a aucun effet aujourd’hui' : ''}.</p>`;
  // Les compagnies : les agents du corps dans un district (le pays tant qu'il n'y a pas de district), sous un Q
  const co = {};
  for (const n of ns) { const c = cellAt(n.x, n.y), d = districtOf(c), k = d ? d.name : 'le pays'; const e = co[k] = co[k] || { Q: 0, N: 0, units: 0 }; e.Q += n.got.Q; e.N += n.got.N; e.units++; }
  if (Object.keys(co).length) {
    html += '<h3>Compagnies</h3><table class="grid"><tr><th>Compagnie</th><th>Détachements</th><th>Agents en poste (Q / N)</th><th>Chef</th></tr>'
      + Object.entries(co).map(([k, e]) => `<tr><td>${esc(C.name)} — ${esc(k)}</td><td>${fmt(e.units)}</td><td>${fmtP(e.Q)} / ${fmtP(e.N)}</td><td>${e.Q ? 'un Q de la compagnie' : '—'}</td></tr>`).join('') + '</table>';
  }
  html += `<h3>Besoins et affectations par lieu</h3>`;
  if (!ns.length) html += '<p>Aucun besoin pour ce corps pour le moment.</p>';
  else {
    html += '<table class="grid"><tr><th>Lieu</th><th>Requis (Q / N)</th><th>En poste (Q / N)</th><th>En marche</th><th>Situation</th><th></th></tr>';
    for (const n of ns) {
      const mq = n.marching ? n.marching.Q + n.marching.N : 0, camp = (D.camps || {})[n.key];
      const st = !n.auth ? `<span class="warn">Non couvert : plafond atteint</span>` : n.covered ? 'Au complet' : mq ? `Incomplet : ${fmt(mq)} agent${mq > 1 ? 's' : ''} en route` : `Incomplet (${fmt(n.fill * 100)} %)`;
      html += `<tr class="${n.covered ? '' : 'warn'}"><td>${esc(n.label)}</td><td>${fmtP(n.staff.Q || 0)} / ${fmtP(n.staff.N || 0)}</td><td>${fmtP(n.got.Q)} / ${fmtP(n.got.N)}</td><td>${mq ? `${fmt(mq)}, arrivée le ${esc(shortDate(n.arrive))}` : '—'}</td><td>${st}${camp ? ' · camp' : ''}</td>`
        + `<td>${button('defense-unit', ui.defUnit === n.key ? 'Fermer' : 'Fiche', `data-key="${esc(n.key)}" class="small"`)}</td></tr>`;
    }
    html += '</table>';
    const sel = ns.find(n => n.key === ui.defUnit);
    if (sel) html += defenseUnitHtml(sel);
  }
  const cm = Object.values(D.camps || {}).filter(x => x.corps === corps);
  if (cm.length) html += `<h3>Camps</h3><table class="grid"><tr><th>Camp</th><th>Agents</th><th>Ravitaillement</th></tr>${cm.map(x => `<tr><td>${esc(x.label)} (${esc(cellName(cellAt(x.x, x.y)))})</td><td>${fmtP(x.n)}</td><td>${x.fed >= 1 - 1e-9 ? 'assuré' : `<span class="warn">insuffisant (${fmt(x.fed * 100)} %)</span>`}</td></tr>`).join('')}</table><p>Les agents d’un camp mangent ce que l’entrepôt le plus proche livre, au prix du marché ; ils sont exposés aux fièvres comme les ouvriers d’un camp de chantier.</p>`;
  html += `<p>Plafond et agents autorisés pour ce corps : ${fmtP(tgt.Q)} Q, ${fmtP(tgt.N)} N ; en poste ou libres : ${fmtP(pres.Q || 0)} Q, ${fmtP(pres.N || 0)} N.</p>`;
  return html;
}
// La fiche d'un détachement : chaîne de commandement, effectifs, trajet, logement
function defenseUnitHtml(n) {
  const D = state.defense, C = DEFENSE.corps[n.corps], c = cellAt(n.x, n.y), camp = (D.camps || {})[n.key], dist = districtOf(c), minister = ministerOf('defense');
  const marches = D.march.filter(m => m.key === n.key);
  let html = `<div class="doc" style="border:1px solid #8a7a5a;padding:8px 12px;margin:8px 0"><h4 style="margin:0 0 4px">${esc(n.label)}</h4>`
    + `<p style="margin:2px 0">Chaîne de commandement : ministre de la Défense${minister ? ` (${esc(minister.name)})` : ''} → commandant (${D.cmd[n.corps] ? esc(D.cmd[n.corps].name) : 'non nommé'}) → chef de compagnie (un Q de la compagnie de ${esc(dist ? dist.name : 'le pays')}) → chef de détachement (${n.got.Q ? 'un Q du détachement' : 'poste vacant'}).</p>`
    + `<p style="margin:2px 0">Détachement : ${esc(C.unit)} de ${fmtP(n.staff.Q || 0)} Q et ${fmtP(n.staff.N || 0)} N ; en poste ${fmtP(n.got.Q)} Q et ${fmtP(n.got.N)} N.</p>`;
  for (const m of marches) html += `<p style="margin:2px 0">En marche depuis ${esc(cellName(cellAt(m.x, m.y)))} : ${fmtP((m.Q || 0) + (m.N || 0))} agent${(m.Q || 0) + (m.N || 0) > 1 ? 's' : ''}, arrivée le ${esc(shortDate(m.arrive))} (non disponibles pendant le trajet).</p>`;
  html += `<p style="margin:2px 0">Logement : ${camp ? `camp (loin de tout lieu habitable) ; ravitaillement ${camp.fed >= 1 - 1e-9 ? 'assuré' : 'insuffisant'}` : (n.got.Q + n.got.N) ? 'loge près d’un lieu habitable, comme les ouvriers des sites' : '—'}.</p></div>`;
  return html;
}
