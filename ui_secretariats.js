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
const SEC_RENAMED = { 'school|Écoles': 'Écoles et élèves', 'mines|Carrières': 'Mines et carrières', 'mines|Fer': 'Mines et carrières', 'mines|Charbon': 'Mines et carrières', 'holdings|Politique du capital': 'Capital', 'economy|Production et coûts': 'Production et prix', 'economy|Comptes de la nation': 'PIB', 'economy|Séries': 'Institut', 'commerce|Politique commerciale': 'Importations', 'commerce|Licences d’importation': 'Importations', 'commerce|Stocks de l’État': 'Réserve stratégique', 'transport|Ports et navires': 'Ports', 'transport|Entrepôts': 'Stocks', 'interior|Police': 'Administration territoriale' };
// Le secrétariat qui traite chaque type de dossier
const DOSSIER_SEC = { concession: 'Secrétariat général', camp: 'Camps', visit: 'Offres', agreementRenewal: 'Offres', immigration: 'Immigration', police: 'Administration territoriale', tax: 'Fiscalité et douanes', carts: 'Charroi' };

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
const WIDE_FN = new Set(['healthSummary', 'malaria', 'quinine', 'hospitals', 'dispensaries', 'medSteps', 'healthYears', 'refugeesWhere', 'refugeesOffice', 'refugeesCamps', 'refugeesYears', 'justiceSummary', 'justiceCourts', 'justiceOpen', 'justicePast', 'justiceRights', 'jail', 'inspectGeneral', 'inspectLabour', 'schoolSummary', 'schoolClasses', 'schoolList', 'schoolEfforts', 'schoolLawPage', 'schoolYears', 'techSchool', 'abroad', 'coop', 'graduates', 'defensePosts', 'defenseNotes', 'defenseHr', 'defenseForces', 'poolBondsPage', 'poolCredits', 'poolStakes', 'poolCall', 'civilService', 'founders', 'trSummary', 'ports', 'shipsPage', 'stocksPage', 'worksSummary', 'roads', 'waters', 'corps', 'corpsWhere', 'corpsWeeks', 'intSummary', 'popGroups', 'demography', 'housingStats', 'housingOffice', 'camps', 'attract', 'districts', 'district', 'holdTree', 'stakes', 'reforest', 'reserve', 'districtsTrade', 'specialOrder', 'countryPrices', 'researchNext', 'researchSector', 'researchBoard', 'branchHead', 'askList', 'branchSummary', 'branchPage', 'forestPage', 'farmPage', 'ranchPage', 'fishPage', 'ateliers', 'prospectPage', 'btpPage', 'pvtFirms', 'pvtLoans', 'pvtWhere', 'pvtLife', 'food', 'holdSummary', 'restr', 'groupPage', 'shares', 'exState', 'exMarket', 'exInter', 'exMoney', 'ecoSummary', 'gdp', 'gdpDetail', 'forecast', 'homes', 'institute', 'finTaxes', 'access', 'empOverview', 'empEmployers', 'goodsBalance', 'priceChain', 'costStructure', 'finRecs', 'finSummary', 'finTreasury', 'finBop', 'finIn', 'finOut', 'finMinistries', 'annualCaps', 'finDebt', 'poolBilan', 'poolResult', 'poolAssets', 'poolDebts', 'wagesPrices', 'penalties', 'treasuryDefault', 'programmes', 'schools', 'graduates', 'refugees', 'houses', 'tradePolicy', 'accounts', 'residence', 'prospectCampaigns', 'prospectStudies', 'domesticPrices', 'countries', 'marketFiles', 'transit', 'merchants', 'merchantsArchive', 'holdings', 'holdingsFriches', 'bourse', 'researchSector', 'researchNext', 'stateContracts', 'dirResearch', 'dirSites', 'dirProjects', 'worksQueue', 'licenses', 'corps', 'empOverview', 'empSkills', 'empEmployers', 'empSectors', 'council', 'annualPayouts', 'goodsBalance', 'constructionDemand', 'costStructure', 'priceChain', 'deposits', 'capitalPolicy', 'gdp', 'series', 'privateHealth', 'privateSignals']);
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
  poolBondsPage: () => poolBondsHtml(),
  poolCredits: () => poolCreditsHtml(),
  poolStakes: () => poolStakesHtml(),
  poolCall: () => poolCallHtml(),
  civilService: () => civilServiceHtml(),
  founders: () => foundersHtml(),
  poolDebts: () => poolDebtsHtml(),
  wagesPrices: () => wagesPricesHtml(),
  penalties: () => penaltiesHtml(),
  programmes: () => programmesHtml(),
  housingOffice: () => housingOfficeHtml(),
  refugeesWhere: () => refugeesWhereHtml(),
  refugeesOffice: () => refugeesOfficeHtml(),
  refugeesCamps: () => refugeesCampsHtml(),
  refugeesYears: () => refugeesYearsHtml(),
  healthSummary: () => healthSummaryHtml(),
  malaria: () => malariaHtml(),
  quinine: () => quinineHtml(),
  hospitals: () => hospitalsHtml(),
  dispensaries: () => dispensariesHtml(),
  medSteps: () => medStepsHtml(),
  healthYears: () => healthYearsHtml(),
  justiceSummary: () => justiceSummaryHtml(),
  justiceCourts: () => justiceCourtsHtml(),
  justiceOpen: () => casesPageHtml(false),
  justicePast: () => casesPageHtml(true),
  justiceRights: () => justiceRightsHtml(),
  jail: () => jailHtml(),
  inspectGeneral: () => inspectGeneralHtml(),
  inspectLabour: () => inspectLabourHtml(),
  houses: () => housesPageHtml(),
  tradePolicy: () => tradePolicyHtml(),
  btpPage: () => btpPageHtml(),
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
  districtsTrade: () => districtsTradeHtml(),
  specialOrder: () => specialOrderHtml(),
  countryPrices: () => countryPricesHtml(),
  defenseForces: () => defenseForcesHtml(),

  defenseCorps: (id, corps) => defenseCorpsHtml(corps),
  holdings: () => holdingsHtml(),
  exState: () => exchangeStateHtml(), // la Bourse, une institution (ui_bourse.js)
  exMarket: (id, k) => exchangeMarketHtml(k),
  exInter: () => exchangeInterHtml(),
  exMoney: () => exchangeMoneyHtml(),
  holdingsFriches: () => holdingsFrichesHtml(),
  archiveOffers: () => archivedOffersHtml() || '<h3>Archive des offres</h3>' + note('Aucune offre archivée.'),
  archiveMissions: () => archivedMissionsHtml() || '<h3>Archive des missions</h3>' + note('Aucune mission revenue.'),
  // Industrie, Mines, Agriculture : ui_filieres.js
  branchHead: id => branchHeadHtml(id),
  askList: id => askListHtml(id),
  branchSummary: id => branchSummaryHtml(id),
  branchPage: (id, k) => branchPageHtml(k),
  forestPage: () => forestPageHtml(),
  farmPage: () => farmPageHtml(),
  ranchPage: () => ranchPageHtml(),
  fishPage: () => fishPageHtml(),
  ateliers: () => ateliersHtml() || '<h3>Ateliers et Chantiers</h3>' + note('Aucun Atelier n’est encore ouvert.'),
  prospectPage: () => prospectPageHtml(),
  annualCaps: () => annualCapsHtml(),
  reserve: () => reserveHtml(),
  // Travaux publics : personnel administratif (permanent) et personnel de chantier (effectif maximal, renvoi, rappel)
  corps: () => corpsStaffHtml(),
  corpsWhere: () => corpsWhereHtml(),
  corpsWeeks: () => corpsWeeksHtml(),
  worksSummary: () => worksSummaryHtml(),
  waters: () => watersHtml(),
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
  roads: () => roadsPageHtml(),
  camps: () => campsPageHtml(),
  trSummary: () => transportSummaryHtml(),
  ports: () => portsPageHtml(),
  shipsPage: () => shipsPageHtml(),
  stocksPage: () => stocksPageHtml(),
  empOverview: () => empOverviewHtml(),
  empEmployers: () => empEmployersHtml(),
  schoolSummary: () => schoolSummaryHtml(),
  schoolClasses: () => schoolClassesHtml(),
  schoolList: () => schoolListHtml(),
  schoolEfforts: () => schoolEffortsHtml(),
  schoolLawPage: () => schoolLawPageHtml(),
  schoolYears: () => schoolYearsHtml(),
  techSchool: () => techSchoolHtml(),
  abroad: () => abroadHtml(),
  coop: () => coopHtml(),
  graduates: () => graduatesPageHtml(),
  defensePosts: () => defensePostsHtml(),
  defenseNotes: () => defenseNotesHtml(),
  defenseHr: () => defenseHrHtml(),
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
  series: () => seriesPageHtml(),
  // Finances › Résumé : le défaut du Trésor n'y figure que quand il arrive (lot R11)
  treasuryDefault: () => treasuryDefaultCauses().length || heldProjects().length ? treasuryDefaultHtml() : '',
  // L'indice des prix vit à l'Économie (Ménages) : ailleurs, une ligne et un lien
  offices: () => '<h3>Bureaux et couverture</h3><table class="grid"><tr><th>Bureau</th><th>Case</th><th>Ministère</th><th>Coût / mois</th></tr>'
    + state.offices.filter(o => !o.district).map(o => `<tr><td>${OFFICE_TYPES[o.type].name}</td><td>${cellName(o)}</td><td>${bureauName(OFFICE_TYPES[o.type].ministry)}</td><td>${fmt(officeOpex(o))}</td></tr>`).join('') + '</table>'
    + `<p>Couverture du territoire : ${fmt(coverageShare() * 100)} % ; population administrée : ${fmt(adminShare() * 100)} %.</p>`,
  stateContracts: () => stateContractsHtml(),
  researchNext: () => nextStepsHtml(),
  researchBoard: () => researchBoardHtml(),
  researchSector: (id, i) => researchSectorHtml(Number(i)),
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
  // Les districts, une institution ; les pages de l'Intérieur
  districts: () => districtsPageHtml(), // ui_districts.js
  district: (id, arg) => districtPageHtml(...arg.split(':')),
  intSummary: () => interiorSummaryHtml(),
  popGroups: () => popGroupsHtml(),
  demography: () => demographyHtml(),
  housingStats: () => housingStatsHtml(),
  attract: () => immigrationTableHtml(),
  holdTree: () => holdTreeHtml(),
  stakes: () => stakesHtml(),
  reforest: () => reforestHtml(),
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
// ---------- Travaux publics : le résumé, l'inventaire des voies, le corps, les eaux (revue du lot 8, 24 décembre 2026) ----------
function worksSummaryHtml() {
  const L = worksOrder(), sl = worksSlots(), run = L.filter(p => p.status === 'active').length, wait = L.length - run, W = worksCapState(), cap = W.cap || worksCapAmount(), camps = state.projects.filter(p => p.camp && p.camp.status !== 'dismantled' && !p.private), left = camps.filter(p => p.camp.status === 'hamlet').reduce((t, p) => t + maxWorkers(p) * CAMP.upkeepPerPlaceMonth, 0);
  const o = MINISTRY_OPEX.works, posts = (state.labor && state.labor.posts.works) || {}, fill = Math.min(1, ...Object.keys(posts).map(q => state.labor.fill[q])), pc = v => `${fmtP(v * 100)} %`, prod = worksProd();
  const h = recsLineHtml('works') + finTile([['Chantiers en cours', fmt(run)], ['En attente', wait ? fmt(wait) : 'aucun', wait ? 'neg' : ''], ['Ouvriers au travail', fmtP(QS.reduce((t, q) => t + (state.corps[q] !== undefined ? corpsAtWork(q) : 0), 0))], ['Productivité', pc(prod), prod < 0.9 ? 'neg' : ''], [`Dépensé en ${W.year}`, `${eN(W.spent)} <small>sur ${eN(cap)}</small>`, W.spent >= cap ? 'neg' : '']]);
  const why = [['Budget versé', o.floor + (1 - o.floor) * funded('works'), `${pc(funded('works'))} du besoin`], ['Postes pourvus', fill, ''], ['Siège du ministère', hqFactor('works'), hqBuilt('works') ? '' : 'pas encore bâti'], ['Concours de recrutement', examFactor(), ''], ['Corruption', graftKeep('works'), ''], ['Lois et techniques', fxM('worksProd'), '']];
  const a = `<h3>D’où vient la productivité</h3><table class="grid even free"><tr><th></th><th>Effet</th><th></th></tr>${why.map(([l, v, t]) => `<tr><td>${l}</td><td class="${v < 0.995 ? 'neg' : v > 1.005 ? 'pos' : ''}">${Math.abs(v - 1) < 0.005 ? 'aucun' : `${fmtSigned(Math.round((v - 1) * 100))} %`}</td><td><small>${t}</small></td></tr>`).join('')}<tr class="tot"><td><b>Productivité des chantiers</b></td><td><b>${pc(prod)}</b></td><td></td></tr></table><p class="sub">Les effets se multiplient. Un chantier avance d’autant plus vite.</p>`;
  const lim = [['Techniciens', sl.techs], ['Budget', sl.budget], ['Équipes du corps', sl.crews]].filter(x => isFinite(x[1])), T = [...L].filter(p => p.status === 'active').slice(0, 6);
  const b = `<h3>Ce qui limite les chantiers</h3><table>${lim.map(([l, n]) => row(l, `<span class="${n <= sl.n ? 'warn' : ''}">de quoi en mener ${fmt(n)}</span>`)).join('')}${row('Ordre et priorités', goBtn('Chantiers', 'construction', null, null, 'Projets', ''))}${row('Camps', camps.length ? `${fmt(camps.length)}${left >= 0.5 ? `, ${eN(left)} par mois pour ceux laissés en hameau` : ''} ${goBtn('à l’Intérieur', 'interior', 'Administration territoriale', 'Camps')}` : 'aucun')}${row('Plafond de l’année', goBtn('Finances', 'finance', 'Budget', ENT_CAP_PAGE))}</table>${T.length ? `<h3>En tête</h3><table class="grid even free"><tr><th>Chantier</th><th>Fait</th></tr>${T.map(p => `<tr><td><a href="#" class="lk" data-action="open-project" data-id="${p.id}">${esc(p.name)}</a></td><td>${p.progress < 0.005 ? 'commence' : `${fmtP(p.progress * 100)} %`}</td></tr>`).join('')}</table>` : ''}` + ownMinistryHtml('works');
  return h + finSplit(a, b, 'half');
}
// Les voies du pays : une liaison par ligne ; à côté, les travaux qu'on peut y lancer
function roadsPageHtml() {
  const L = roadLinks().sort((a, b) => b.use - a.use), all = state.cells.filter(c => c.road || c.paved), pv = all.filter(c => c.paved).length, km = MAP.cellKm, worn = all.filter(c => roadCond(c) < ROAD.trackWornBelow).length, W = state.projects.filter(p => p.type === 'road' && ['planned', 'queued', 'active'].includes(p.status)), out = roadKm(null), unpaid = 1 - funded('works') * staffed('works');
  let h = finTile([['Pistes', `${eN((all.length - pv) * km)} km`], ['Routes empierrées', `${eN(pv * km)} km`], ['Voies usées', worn ? `${eN(worn * km)} km` : 'aucune', worn ? 'neg' : ''], ['La plus chargée', L.length && L[0].use >= 0.005 ? `${fmtP(L[0].use * 100)} % <small>de ce qu’elle porte</small>` : '—', L.length && L[0].use > 0.8 ? 'neg' : ''], ['Entretien par mois', eN(roadUpkeep(out)), unpaid > 0.005 ? 'neg' : '']]);
  if (unpaid > 0.005) h += `<p class="warn">L’entretien n’est payé qu’à ${fmtP((1 - unpaid) * 100)} % : hors des districts, les pistes perdent ${fmt(unpaid * ROAD.trackDecayPerWeek * 100)} % d’état par semaine.</p>`;
  const make = `<p>${button('prepare', 'Tracer une route', 'data-type="road"')}</p>`, works = W.length ? `<h3>En travaux</h3><table class="grid even free"><tr><th>Voie</th><th>Payée par</th><th>Fait</th></tr>${W.slice(0, 6).map(p => `<tr><td><a href="#" class="lk" data-action="open-project" data-id="${p.id}">${esc(p.name)}</a></td><td>${esc(ownerName(p))}</td><td>${p.status === 'active' ? p.progress < 0.005 ? 'commence' : `${fmtP(p.progress * 100)} %` : 'en attente'}</td></tr>`).join('')}</table>` : '';
  if (!L.length) return h + '<p>Aucune liaison achevée.</p>' + works + make;
  const cur = L.find(x => String(x.id) === String(ui.roadSel)) || L[0], nm = x => `${esc(cityName(x.from))} – ${esc(cityName(x.to))}`, kind = x => x.paved >= 1 ? 'empierrée' : x.paved > 0 ? `empierrée à ${fmtP(x.paved * 100)} %` : 'piste';
  const t = `<h3>Les liaisons</h3><table class="grid even free" data-limit="14"><tr><th>Liaison</th><th>Km</th><th>Sol</th><th>Largeur</th><th>État</th><th>Passage par an</th><th>Porte au plus</th></tr>${L.map(x => `<tr class="fold-head${x === cur ? ' open' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="roadSel" data-v="${x.id}">${nm(x)}</a></td><td>${eN(x.km)}</td><td>${kind(x)}</td><td>${ROAD.laneNames[x.lanes]}</td><td class="${x.cond < ROAD.trackWornBelow ? 'neg' : ''}">${fmtP(x.avg * 100)} %</td><td>${eN(x.pass)} t</td><td>${eN(x.cap)} t</td></tr>`).join('')}</table>`;
  const what = { pave: 'des charges plus lourdes, plus vite, et bien plus de passage', wide: 'une largeur de plus', repair: 'la voie remise à neuf' }, busy = roadWorkBusy(cur);
  const acts = busy ? `<p>En travaux : <a href="#" class="lk" data-action="open-project" data-id="${busy.id}">${esc(busy.name)}</a>${busy.status === 'active' ? `, ${fmtP(busy.progress * 100)} %` : ', en attente'}.</p>` : `<table class="grid even free lt"><tr><th>Travaux</th><th>Coût</th><th>Ce que ça donne</th></tr>${Object.entries(ROAD_WORKS).map(([k, l]) => { const no = roadWorkWhy(cur, k), D = no ? null : roadWorkDraft(cur, k), cost = D ? D.plan.reduce((s, x) => s + specCost(x), 0) : 0; return `<tr><td>${no || !D.plan.length ? l : button('road-work', l, `data-id="${cur.id}" data-work="${k}"`)}</td><td>${D && D.plan.length ? eN(cost) : '—'}</td><td>${no ? `<small>${no}</small>` : what[k]}</td></tr>`; }).join('')}</table>`;
  const r = `<h3>${nm(cur)}</h3><table>${row('Son tronçon le plus usé', `${fmtP(cur.cond * 100)} %`)}${row('Utilisée', `${cur.use < 0.005 ? 'presque pas' : `à ${fmtP(cur.use * 100)} %`}`)}${cur.gap ? row('Manque', `<span class="warn">${fmt(cur.gap)} case${cur.gap > 1 ? 's' : ''} sans voie</span>`) : ''}</table>${acts}${works}${make}`;
  return h + finSplit(t, r) + '<p class="sub">Une voie porte ce que permettent sa largeur, son relief et l’herbe pour les bœufs. Dans un district, sa caisse paie l’entretien ; ailleurs, les Travaux publics.</p>';
}
// Le corps des ouvriers, en trois pages : l'effectif, où il travaille, les semaines
const corpsTile = () => { const n = f => Object.keys(state.corps).reduce((t, q) => t + f(q), 0), rec = n(q => (state.corpsRecall || {})[q] || 0); return finTile([['Inscrits', fmtP(n(corpsHired))], ['Au travail', fmtP(n(corpsAtWork))], ['Sans chantier', n(corpsIdle) >= 1 ? fmtP(n(corpsIdle)) : 'aucun'], ['À rappeler', rec >= 1 ? fmtP(rec) : 'aucun'], ['Paie par mois', eN(worksStaffPaid())]]); };
function corpsStaffHtml() {
  const o = MINISTRY_OPEX.works, fill = q => state.labor ? state.labor.fill[q] ?? 1 : 1, fT = Math.floor((state.worksTechs || 0) * fill('T')), Lb = laborMarket();
  const line = (who, q, max, a, b, c) => `<tr><td>${who}</td><td>${q}</td><td>${max}</td><td>${a}</td><td>${b}</td><td>${c}</td></tr>`;
  let t = '<h3>L’effectif</h3><table class="grid even free"><tr><th></th><th></th><th>Au plus</th><th>Inscrits</th><th>Au travail</th><th>Sans chantier</th></tr>' + line('Techniciens de chantier <small>un par chantier</small>', 'T', `<input type="number" min="0" step="1" value="${state.worksTechs || 0}" data-works-techs="1" class="small">`, fmt(fT), fmt(fT), '—');
  for (const q in state.corps) { const cap = corpsCap(q); t += line('Ouvriers', q, `<input type="number" min="0" step="1" ${isFinite(cap) ? `max="${cap}" title="Au plus ${fmt(cap)} tant que les Travaux publics n’ont pas leur siège"` : ''} value="${Math.min(state.corps[q], cap)}" data-corps="${q}" class="small">`, fmtP(corpsHired(q)), fmtP(corpsAtWork(q)), corpsIdle(q) >= 1 ? fmtP(corpsIdle(q)) : '—'); }
  for (const q in o.staff || {}) { const n = fmt(Math.floor(o.staff[q] * fill(q))); t += line('Bureau des ingénieurs', q, fmt(o.staff[q]), n, n, '—'); }
  t += `</table><p>${state.corpsDismissed ? `<span class="stamp">Personnel renvoyé</span> ${button('corps-recall', 'Rappeler le personnel de chantier')}` : button('corps-dismiss', 'Renvoyer le personnel de chantier', corpsBusy() ? 'disabled title="Des chantiers sont en cours"' : '')}</p>`;
  const r = `<h3>Le marché du travail</h3><table>${['N', 'Q', 'T'].map(q => row(QUALIFICATIONS[q], `${fmtP(Lb[q].free)} libres`)).join('')}${row('Postes vacants dans le pays', fmtP(QS.reduce((s, q) => s + (Lb[q].vacant || 0), 0)))}${row('Le détail', laborLink('Emploi'))}</table><p class="sub">Le corps est payé au chantier. Sans chantier, un ouvrier reste inscrit sans salaire, et un autre employeur peut le prendre.</p>`;
  return corpsTile() + finSplit(t, r);
}
function corpsWhereHtml() {
  const L = worksOrder(), w = (p, q) => p.labor[q] ? `${fmtP(p.status === 'active' && !p.hold ? p.workers[q] || 0 : 0)} <small>sur ${fmt(p.labor[q].max)}</small>` : '—';
  return corpsTile() + '<h3>Où il travaille cette semaine</h3>' + (L.length ? `<table class="grid even free lt" data-limit="17"><tr><th>Chantier</th><th>Case</th><th>N au travail</th><th>Q au travail</th><th>État</th></tr>${L.map((p, i) => { const st = corpsStateOf(p); return `<tr><td>${fmt(i + 1)}. <a href="#" class="lk" data-action="open-project" data-id="${p.id}">${esc(p.name)}</a></td><td>${cellName(cellAt(p.x, p.y))}</td><td>${w(p, 'N')}</td><td>${w(p, 'Q')}</td><td>${/attend|arrêt|suspendu/.test(st) ? `<span class="warn">${st}</span>` : st}</td></tr>`; }).join('')}</table>` : '<p>Aucun chantier public commandé.</p>');
}
function corpsWeeksHtml() {
  const H = (state.corpsHist || []).slice().reverse();
  return corpsTile() + '<h3>Les dernières semaines</h3>' + (H.length ? `<table class="grid even free"><tr><th>Semaine du</th><th>N au travail</th><th>Q au travail</th><th>Sans chantier</th><th>Chantiers servis</th><th>Attendaient des N</th><th>Attendaient des Q</th></tr>${H.map(r => `<tr><td>${shortDate(r.day)}</td><td>${fmtP(r.atN)}</td><td>${fmtP(r.atQ)}</td><td>${fmtP(r.idleN + r.idleQ)}</td><td>${fmt(r.served)}</td><td>${r.waitN ? `<span class="warn">${fmt(r.waitN)}</span>` : '—'}</td><td>${r.waitQ ? `<span class="warn">${fmt(r.waitQ)}</span>` : '—'}</td></tr>`).join('')}</table>` : '<p>Pas encore de relevé : il s’écrit chaque semaine.</p>');
}
// Les eaux : les grandes conduites et les collecteurs que l'État bâtit, et les bourgs que les districts y raccordent
function agencyLineHtml(kinds) {
  const A = agencies().filter(a => kinds.includes(a.kind)).sort((a, b) => agencyLive(b) - agencyLive(a) || b.born - a.born).slice(0, 5);
  return A.length ? `<table class="grid even free"><tr><th>Programme</th><th>État</th><th>Caisse</th></tr>${A.map(a => `<tr><td><a href="#" class="lk" data-action="agency-see" data-id="${a.id}">${esc(a.name)}</a></td><td>${a.status === 'done' ? a.verdict || 'fini' : AG_STATUS[a.status]}${a.status === 'works' && a.wait ? ` <small>${AG_WAIT[a.wait]}</small>` : ''}</td><td>${eN(a.cash)}</td></tr>`).join('')}</table>` : '<p>Aucun programme lancé. Le ministère en propose un au parapheur quand le besoin est assez grand.</p>';
}
function watersHtml() {
  const cells = state.cells.filter(c => c.mains), n = k => cells.filter(c => c.mains[k]).length * MAP.cellKm, big = bigCells(PROG.main.pop), T = state.cells.filter(isLandCell).flatMap(c => cellTowns(c).map(x => ({ c, x }))), on = k => T.filter(o => pipesOf(o.x.t)[k]).length, dry = big.filter(c => !c.sewer).length;
  const h = finTile([['Collecteurs d’eau sale', n('sewer') ? `${eN(n('sewer'))} km` : 'aucun'], ['Conduites d’eau propre', n('water') ? `${eN(n('water'))} km` : 'aucune'], ['Villes sans collecteur', dry ? `${fmt(dry)} <small>sur ${fmt(big.length)}</small>` : 'aucune', dry ? 'neg' : ''], ['Bourgs à l’égout', `${fmt(on('sewer'))} <small>sur ${fmt(T.length)}</small>`], ['Bourgs à l’eau propre', `${fmt(on('water'))} <small>sur ${fmt(T.length)}</small>`]]);
  const V = T.slice().sort((a, b) => b.c.pop - a.c.pop), say = (o, k) => pipesOf(o.x.t)[k] ? 'raccordé' : o.c[k] ? '<span class="warn">à raccorder</span>' : 'pas encore';
  const a = `<h3>Bourg par bourg</h3>${V.length ? `<table class="grid even free one" data-limit="14"><tr><th>Bourg</th><th>Habitants</th><th>Eau sale</th><th>Eau propre</th></tr>${V.map(o => `<tr><td>${esc(o.x.t ? o.x.t.name : cityName(o.c))} <small>${cellName(o.c)}</small></td><td>${fmtP(o.c.pop)}</td><td>${say(o, 'sewer')}</td><td>${say(o, 'water')}</td></tr>`).join('')}</table>` : '<p>Aucun bourg.</p>'}`;
  return h + finSplit(a, `<h3>Les programmes de l’État</h3>${agencyLineHtml(['eauSale', 'eauPropre'])}<p class="sub">L’État bâtit les grandes conduites, l’eau sale d’abord. Chaque district raccorde ensuite ses bourgs, sur sa caisse.</p>`, 'half');
}
// Les camps (Intérieur › Administration territoriale) : ceux des chantiers et ceux laissés en hameau
function campsPageHtml() {
  const L = state.projects.filter(p => p.camp && p.camp.status !== 'dismantled' && !p.private), st = { active: 'en service', pending: 'sort à décider', hamlet: 'laissé en hameau' }, ppl = L.reduce((t, p) => t + (p.camp.occupants || 0), 0), cost = p => p.camp.status === 'hamlet' ? maxWorkers(p) * CAMP.upkeepPerPlaceMonth : 0;
  return finTile([['Camps', L.length ? fmt(L.length) : 'aucun'], ['Occupants', fmtP(ppl)], ['À décider', fmt(L.filter(p => p.camp.status === 'pending').length)], ['Entretien par mois', eN(L.reduce((t, p) => t + cost(p), 0))]]) + (L.length ? `<h3>Les camps</h3><table class="grid even free" data-limit="16"><tr><th>Chantier</th><th>Case</th><th>État</th><th>Occupants</th><th>Coût par mois</th></tr>${L.map(p => `<tr><td>${esc(p.name)}</td><td>${cellName(p)}</td><td>${st[p.camp.status] || '—'}</td><td>${fmtP(p.camp.occupants || 0)}</td><td>${cost(p) >= 0.5 ? eN(cost(p)) : '—'}</td></tr>`).join('')}</table>` : note('Aucun camp de chantier.'));
}

// Défense › État des forces (lot R13a, page provisoire) : effectifs et plafond, besoins par rang, détachements par lieu
function defenseForcesHtml() {
  const D = state.defense, v = D && D.view;
  if (!D || !v) return '<p>Les corps de la Défense ne sont pas encore organisés.</p>';
  const ids = defenseCorpsIds(), tot = { Q: 0, N: 0 };
  for (const c of ids) for (const q of DEF_QS) tot[q] += D.staff[c][q] || 0;
  let html = kpis([['Plafond d’effectifs', `${fmtP(D.cap.Q)} Q, ${fmtP(D.cap.N)} N`], ['Embauchés', `${fmtP(tot.Q)} Q, ${fmtP(tot.N)} N`],
    ['Besoins du moment', `${fmtP(v.demand.Q)} Q, ${fmtP(v.demand.N)} N`], ['Besoins non couverts', fmtP(v.needs.filter(n => !n.covered).length), v.needs.some(n => !n.covered) ? 'neg' : '']]);
  html += `<p>Les besoins se calculent chaque semaine d’après le pays (ports, postes frontière, cases qui pêchent, forêts exploitées). Le plafond fixe les agents que le Gouverneur autorise ; il se relève aux objectifs annuels du 1er octobre ou sur demande du ministère au Gouverneur, quand un besoin attend depuis deux mois.</p>`;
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
  return html + '</table>';
}

// Défense › Secrétariat général › Détachements : chaque lieu à tenir
function defensePostsHtml() {
  const D = state.defense, v = D && D.view; if (!v) return note('Les corps de la Défense ne sont pas encore organisés.');
  return '<h3>Détachements, par lieu</h3>' + (v.needs.length ? `<table class="grid even free" data-limit="16"><tr><th>Lieu</th><th>Corps</th><th>Agents (Q / N)</th><th>En marche</th><th>État</th></tr>${v.needs.map(n => { const got = n.got || { Q: 0, N: 0 };
    const st = !n.auth ? `Sans agents : plafond atteint${n.wait ? ` depuis ${fmtP(n.wait)} sem.` : ''}` : n.covered ? 'Au complet' : `Incomplet (${fmt((n.fill || 0) * 100)} %)`;
    return `<tr class="${n.covered ? '' : 'warn'}"><td>${esc(n.label)}</td><td>${esc(DEFENSE.corps[n.corps].name)}</td><td>${fmtP(got.Q)} sur ${fmtP(n.staff.Q || 0)} / ${fmtP(got.N)} sur ${fmtP(n.staff.N || 0)}</td><td>${n.marching && n.marching.Q + n.marching.N ? `${fmtP(n.marching.Q + n.marching.N)}, le ${esc(shortDate(n.arrive))}` : '—'}</td><td>${st}${(D.camps || {})[n.key] ? ' · camp' : ''}</td></tr>`; }).join('')}</table>` : note('Rien à garder pour le moment.'));
}
// Les notes annuelles des corps : l'année choisie, et les autres en onglets
function defenseNotesHtml() {
  const N = (state.defense || {}).notes || []; if (!N.length) return '<h3>Notes annuelles</h3>' + note('Chaque corps rend sa note le 1er janvier.');
  const x = N.find(n => String(n.y) === ui.defNote) || N[0], R = Object.entries(x.row);
  return `<h3>Notes annuelles</h3>${ecoTabs('defNote', N.map(n => [String(n.y), String(n.y)]), String(x.y))}<table class="grid even free"><tr><th>Corps</th><th>Commandant</th><th>Lieux tenus</th><th>Ouvriers qualifiés (Q)</th><th>Agents (N)</th><th>Camps</th><th>Coût par mois</th></tr>${R.map(([c, r]) => `<tr><td>${esc(DEFENSE.corps[c].name)}</td><td>${r.cmd ? esc(r.cmd) : 'aucun'}</td><td class="${r.held < r.posts ? 'neg' : ''}">${fmtP(r.held)} sur ${fmtP(r.posts)}</td><td>${fmtP(r.has.Q)} sur ${fmtP(r.need.Q)}</td><td>${fmtP(r.has.N)} sur ${fmtP(r.need.N)}</td><td>${r.camps ? fmt(r.camps) : '—'}</td><td>${eN(r.cost)}</td></tr>`).join('')}<tr class="tot"><td><b>Tous</b></td><td></td><td>${fmtP(R.reduce((t, [, r]) => t + r.held, 0))} sur ${fmtP(R.reduce((t, [, r]) => t + r.posts, 0))}</td><td></td><td></td><td></td><td>${eN(R.reduce((t, [, r]) => t + r.cost, 0))}</td></tr></table>`;
}
// Ressources humaines militaires : les commandants en place, et les candidats
function defenseHrHtml() {
  const D = state.defense; if (!D || !D.cmd) return note('Les corps de la Défense ne sont pas encore organisés.');
  const eff = L => `${fmtSigned(FOUNDING.ministerEffect * (commanderCompetence(L) - 3) * 100)} %`, C = defenseCorpsIds();
  let h = `<h3>Les commandants</h3><table class="grid even free"><tr><th>Corps</th><th>Commandant</th><th>Âge</th><th>Compétence</th><th>Effet sur le corps</th><th>Au commandement</th><th>Confiance</th></tr>${C.map(c => { const L = commanderOf(c); return L ? `<tr><td>${esc(DEFENSE.corps[c].name)}</td><td>${esc(L.name)}</td><td>${fmt(L.age)} ans</td><td>${fmt(commanderCompetence(L))} sur 5</td><td>${eff(L)}</td><td>${fmt(commanderYears(L))} an${commanderYears(L) >= 2 ? 's' : ''}</td><td>${TRUST_WORDS.find(([v]) => (L.loyalty ?? LOYALTY.commander) >= v)[1]}</td></tr>` : `<tr><td>${esc(DEFENSE.corps[c].name)}</td><td><span class="warn">aucun</span></td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>`; }).join('')}</table>`;
  for (const [c, N] of Object.entries(D.noms || {})) h += `<h3>${esc(DEFENSE.corps[c].name)} : trois candidats</h3><table class="grid even free"><tr><th>Nom</th><th>Peuple</th><th>Âge</th><th>Compétence</th><th></th></tr>${N.L.map((L, i) => `<tr><td>${esc(L.name)}</td><td>${esc(L.ethnicity)}</td><td>${fmt(L.age)} ans</td><td>${fmt(L.competence)} sur 5</td><td>${button('defense-name', 'Nommer', `data-corps="${c}" data-i="${i}" class="small"`)}</td></tr>`).join('')}</table><p class="sub">Sans votre choix d’ici le ${shortDate(N.day + DEFENSE.nameDays)}, le ministre nomme le meilleur.</p>`;
  return h + `<p class="sub">Un commandant gagne un point de compétence tous les ${fmt(DEFENSE.commander.yearsPerPoint)} ans. Un relèvement du plafond refusé lui coûte de la confiance.</p>`;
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
