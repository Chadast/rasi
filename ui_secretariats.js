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
const WIDE_FN = new Set(['importers', 'finYear', 'storagePage', 'chainPlan', 'poolRanks', 'officeAssets', 'officeWorks', 'tradeBoard', 'quayBoard', 'officePlan', 'officeCal', 'pactPage', 'waterRail', 'riverAgency', 'needsPage', 'productsPage', 'intlLevies', 'chainsPage', 'incentPage', 'blocPage', 'tenderBook', 'worksFirms', 'worksRules', 'worksMoney', 'missionPage', 'tresPage', 'policePage', 'policeCases', 'army', 'armyStores', 'borderPage', 'defenseForces', 'defenseCorps', 'living', 'basket', 'postList', 'postPage', 'placePage', 'urbanPage', 'lifePage', 'sideBySide', 'outsidePrices', 'guestPage', 'healthSummary', 'malaria', 'quinine', 'hospitals', 'dispensaries', 'medSteps', 'healthYears', 'refugeesWhere', 'refugeesOffice', 'refugeesCamps', 'refugeesYears', 'justiceSummary', 'justiceCourts', 'justiceOpen', 'justicePast', 'justiceRights', 'jail', 'inspectGeneral', 'inspectLabour', 'schoolSummary', 'schoolClasses', 'schoolList', 'schoolEfforts', 'schoolLawPage', 'schoolYears', 'techSchool', 'abroad', 'coop', 'graduates', 'defensePosts', 'defenseNotes', 'defenseHr', 'defenseForces', 'poolBondsPage', 'poolCredits', 'poolStakes', 'poolCall', 'civilService', 'founders', 'trSummary', 'ports', 'shipsPage', 'stocksPage', 'worksSummary', 'roads', 'waters', 'corps', 'corpsWhere', 'corpsWeeks', 'intSummary', 'popGroups', 'demography', 'housingStats', 'housingOffice', 'camps', 'attract', 'districts', 'district', 'holdTree', 'stakes', 'reforest', 'reserve', 'districtsTrade', 'specialOrder', 'countryPrices', 'researchNext', 'researchSector', 'researchBoard', 'branchHead', 'askList', 'branchSummary', 'branchPage', 'forestPage', 'farmPage', 'ranchPage', 'fishPage', 'ateliers', 'prospectPage', 'btpPage', 'pvtFirms', 'pvtLoans', 'pvtWhere', 'pvtLife', 'food', 'holdSummary', 'restr', 'groupPage', 'shares', 'exState', 'exMarket', 'exInter', 'exMoney', 'ecoSummary', 'gdp', 'gdpDetail', 'forecast', 'homes', 'institute', 'finTaxes', 'access', 'empOverview', 'empEmployers', 'goodsBalance', 'priceChain', 'costStructure', 'finRecs', 'finSummary', 'finTreasury', 'finBop', 'finIn', 'finOut', 'finMinistries', 'annualCaps', 'finDebt', 'poolBilan', 'poolResult', 'poolAssets', 'poolDebts', 'wagesPrices', 'penalties', 'treasuryDefault', 'programmes', 'schools', 'graduates', 'refugees', 'houses', 'tradePolicy', 'accounts', 'residence', 'prospectCampaigns', 'prospectStudies', 'domesticPrices', 'countries', 'marketFiles', 'transit', 'merchants', 'merchantsArchive', 'holdings', 'holdingsFriches', 'bourse', 'researchSector', 'researchNext', 'stateContracts', 'contractArchive', 'dirResearch', 'dirSites', 'dirProjects', 'worksQueue', 'licenses', 'corps', 'empOverview', 'empSkills', 'empEmployers', 'empSectors', 'council', 'annualPayouts', 'goodsBalance', 'constructionDemand', 'costStructure', 'priceChain', 'deposits', 'capitalPolicy', 'gdp', 'series', 'privateHealth', 'privateSignals']);
const SEC_FN = {
  finRecs: () => recsLineHtml('finance'),
  finSummary: () => finSummaryHtml(),
  tresPage: () => tresPageHtml(),
  finTreasury: () => finTreasuryHtml(),
  finBop: () => finBopHtml(),
  finYear: () => finYearHtml(),
  finIn: () => treasuryLedgerHtml('in'),
  finOut: () => treasuryLedgerHtml('out'),
  finMinistries: () => finMinistriesHtml(),
  finDebt: () => finDebtHtml(),
  poolBilan: () => poolBilanHtml(),
  poolRanks: () => poolRanksHtml(),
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
  officePlan: () => officePlanHtml(),
  officeCal: () => officeCalHtml(),
  officeAssets: () => officeAssetsHtml(),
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
  btpPage: () => btpPageHtml(), tenderBook: () => tenderBookHtml(), worksFirms: () => worksFirmsHtml(), worksRules: () => worksRulesHtml(), worksMoney: () => worksMoneyHtml(),
  pvtFirms: () => pvtFirmsHtml(),
  intlLevies: () => intlLeviesHtml(),
  pvtLoans: () => pvtLoansHtml(),
  pvtWhere: () => pvtWhereHtml(),
  pvtLife: () => pvtLifeHtml(),
  food: () => foodHtml(),
  holdSummary: () => holdSummaryHtml(),
  restr: () => restrHtml(),
  groupPage: () => groupPageHtml(), chainPlan: () => chainPlanHtml(),
  shares: () => sharesHtml(),
  accounts: () => accountsHtml(),
  residence: () => residenceHtml(),
  capitalPolicy: () => capitalPolicyHtml(),
  transit: () => transitHtml(),
  districtsTrade: () => districtsTradeHtml(),
  specialOrder: () => specialOrderHtml(),
  importers: () => importersHtml(),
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
  tradeBoard: () => tradeBoardHtml(),
  officeWorks: () => officeWorksHtml(),
  quayBoard: () => quayBoardHtml(),
  shipsPage: () => shipsPageHtml(),
  waterRail: () => waterRailHtml(),
  riverAgency: () => riverAgencyHtml(),
  stocksPage: () => stocksPageHtml(), storagePage: () => storagePageHtml(),
  empOverview: () => empOverviewHtml(),
  empEmployers: () => empEmployersHtml(),
  urbanPage: () => urbanPageHtml(),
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
  living: () => livingHtml(),
  basket: () => basketHtml(),
  institute: () => instituteHtml(),
  ecoSummary: () => ecoSummaryHtml(),
  finTaxes: () => finTaxesHtml(),
  series: () => seriesPageHtml(),
  // Finances › Résumé : le défaut du Trésor n'y figure que quand il arrive (lot R11)
  treasuryDefault: () => treasuryDefaultCauses().length || heldProjects().length ? treasuryDefaultHtml() : '',
  // L'indice des prix vit à l'Économie (Ménages) : ailleurs, une ligne et un lien
  offices: () => '<h3>Bureaux et couverture</h3><table class="grid"><tr><th>Bureau</th><th>Case</th><th>Ministère</th><th>Coût / mois</th></tr>'
    + state.offices.filter(o => !o.district).map(o => `<tr><td>${OFFICE_TYPES[o.type].name}</td><td>${cityName(o)}</td><td>${bureauName(OFFICE_TYPES[o.type].ministry)}</td><td>${fmt(officeOpex(o))}</td></tr>`).join('') + '</table>'
    + `<p>Couverture du territoire : ${fmt(coverageShare() * 100)} % ; population administrée : ${fmt(adminShare() * 100)} %.</p>`,
  contractArchive: () => contractArchiveHtml(),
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
  pactPage: () => pactPageHtml(),
  reforest: () => reforestHtml(),
  loans: () => {
    const loans = state.loans || [];
    return '<h3>Prêts bilatéraux</h3>' + (loans.length ? '<table class="grid"><tr><th>Prêteur</th><th>Encours</th><th>Mensualité</th><th>État</th></tr>'
      + loans.map(l => `<tr><td>${MARKETS[l.lender].name}</td><td>${fmt(l.principal)}</td><td>${fmt(l.monthly)}</td><td>${l.defaulted ? '<span class="warn">défaut</span>' : l.monthsLeft <= 0 ? 'remboursé' : l.late ? `<span class="warn">${fmt(l.late)} mois de retard</span>` : 'à jour'}</td></tr>`).join('') + '</table>' : note('Aucun prêt.'));
  },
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
// Qui bâtit : le corps des ouvriers et les entreprises, côte à côte (le point du mois et le résumé des Travaux publics)
function worksSplitHtml(B) {
  const C = B.corps, F = B.firms, n = v => v >= 1 ? fmt(v) : '—', m = v => v >= 1 ? eN(v) : '—';
  return `<table class="grid even free split"><tr><th></th><th>Corps des ouvriers</th><th>Entreprises</th></tr>${[['En cours', n(C.run), n(F.run)], ['Finis dans le mois', n(C.done), n(F.done)], ['À l’arrêt', n(C.stop), n(F.stop)], ['En retard sur la date promise', '', n(F.late)], ['En attente', C.wait ? `${fmt(C.wait)} en file` : '—', [F.open ? `${fmt(F.open)} en appel d’offres` : '', F.none ? `<span class="warn">${fmt(F.none)} sans preneur</span>` : ''].filter(Boolean).join(', ') || '—'], ['Versé dans le mois', m(C.paid), m(F.paid)], ['Reste à payer', m(C.due), m(F.due)]].map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
}
// ---------- Travaux publics : le résumé, l'inventaire des voies, le corps, les eaux (revue du lot 8, 24 décembre 2026) ----------
function worksSummaryHtml() {
  const L = state.projects.filter(p => worksOf(p) && ['active', 'queued'].includes(p.status)).sort((a, b) => prioOf(a) - prioOf(b)), live = L.filter(p => p.status === 'active'), split = worksSplit(live, state.projects.filter(p => worksOf(p) && p.status === 'done' && p.endDay >= state.day - 30), live.filter(p => !p.working && p.type !== 'road'), state.day - 30), sl = worksSlots(), run = L.filter(p => p.status === 'active').length, wait = L.length - run, W = worksCapState(), cap = W.cap || worksCapAmount(), camps = state.projects.filter(p => p.camp && p.camp.status !== 'dismantled' && !p.private), left = camps.filter(p => p.camp.status === 'hamlet').reduce((t, p) => t + maxWorkers(p) * CAMP.upkeepPerPlaceMonth, 0);
  const o = MINISTRY_OPEX.works, posts = (state.labor && state.labor.posts.works) || {}, fill = Math.min(1, ...Object.keys(posts).map(q => state.labor.fill[q])), pc = v => `${fmtP(v * 100)} %`, prod = worksProd();
  const h = recsLineHtml('works') + finTile([['Chantiers en cours', fmt(run)], ['En attente', wait ? fmt(wait) : 'aucun', wait ? 'neg' : ''], ['Ouvriers au travail', fmtP(live.reduce((t, p) => t + Object.values(p.workers || {}).reduce((s, n) => s + n, 0), 0))], ['Productivité', pc(prod), prod < 0.9 ? 'neg' : ''], [`Dépensé en ${W.year}`, `${eN(W.spent)} <small>sur ${eN(cap)}</small>`, W.spent >= cap ? 'neg' : '']]);
  const why = [['Budget versé', o.floor + (1 - o.floor) * funded('works'), `${pc(funded('works'))} du besoin`], ['Postes pourvus', fill, ''], ['Siège du ministère', hqFactor('works'), hqBuilt('works') ? '' : 'pas encore bâti'], ['Concours de recrutement', examFactor(), ''], ['Corruption', graftKeep('works'), ''], ['Lois et techniques', fxM('worksProd'), '']];
  const a = `<h3>Sources de la productivité</h3><table class="grid even free"><tr><th></th><th>Effet</th><th></th></tr>${why.map(([l, v, t]) => `<tr><td>${l}</td><td class="${v < 0.995 ? 'neg' : v > 1.005 ? 'pos' : ''}">${Math.abs(v - 1) < 0.005 ? 'aucun' : `${fmtSigned(Math.round((v - 1) * 100))} %`}</td><td><small>${t}</small></td></tr>`).join('')}<tr class="tot"><td><b>Productivité des chantiers</b></td><td><b>${pc(prod)}</b></td><td></td></tr></table><p class="sub">Les effets se multiplient. Un chantier avance d’autant plus vite.</p>`;
  const lim = corpsGone() ? [] : [['Techniciens', sl.techs], ['Budget', sl.budget], ['Équipes du corps', sl.crews]].filter(x => isFinite(x[1])), T = live.slice(0, 4);
  const b = `<h3>${corpsGone() ? 'Bâtisseurs' : 'Ce qui limite les chantiers'}</h3><table>${corpsGone() ? row('Les entreprises', `${(n => n ? `${fmt(n)} chantier${n > 1 ? 's' : ''}` : 'aucun chantier')(btpAll().reduce((t, a) => t + btpSites(a).length, 0))} ${goBtn('Marchés publics', 'works', 'Entreprises')}`) + row('Encore à l’État', regieLeft().length ? `${fmt(regieLeft().length)} <small>commencés avant la loi, ou sans preneur</small>` : 'aucun') : ''}${lim.map(([l, n]) => row(l, `<span class="${n <= sl.n ? 'warn' : ''}">de quoi en mener ${fmt(n)}</span>`)).join('')}${row('Ordre et priorités', goBtn('Chantiers', 'construction', null, null, 'Projets', ''))}${row('Camps', camps.length ? `${fmt(camps.length)}${left >= 0.5 ? `, ${eN(left)} par mois pour ceux laissés en hameau` : ''} ${goBtn('à l’Intérieur', 'interior', 'Administration territoriale', 'Camps')}` : 'aucun')}${row('Plafond de l’année', goBtn('Finances', 'finance', 'Budget', ENT_CAP_PAGE))}</table>${T.length ? `<h3>En tête</h3><table class="grid even free"><tr><th>Chantier</th><th>Fait</th></tr>${T.map(p => `<tr><td><a href="#" class="lk" data-action="open-project" data-id="${p.id}">${esc(p.name)}</a></td><td>${p.progress < 0.005 ? 'commence' : `${fmtP(p.progress * 100)} %`}</td></tr>`).join('')}</table>` : ''}` + ownMinistryHtml('works');
  return h + finSplit(`<h3>Qui bâtit</h3>${worksSplitHtml(split)}` + a, b, 'half');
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
// La paie d'une embauche, dite pendant qu'on tape, avant de valider (25 décembre 2026) : [personnes en plus, par mois]
function hireCost(d, value) {
  const n = Math.max(0, Math.floor(Number(value) || 0)), f = d.staff ? facilityById(Number(d.staff)) : null;
  if (d.corps) { const k = Math.min(n, corpsCap(d.corps)) - Math.min(state.corps[d.corps] || 0, corpsCap(d.corps)); return [k, k * corpsWage(d.corps), 'quand ils ont un chantier']; }
  if (d.worksTechs) { const k = n - (state.worksTechs || 0); return [k, k * WAGES.T * civilPay(), '']; }
  const site = (x, q, want) => { const e = entOf(x), k = clamp(want, 0, maxOf(x, q)) - (x.wanted[q] || 0), Q = q === 'N' && foremenFollow(x) ? foremenFor(x, clamp(want, 0, maxOf(x, 'N'))) - (x.wanted.Q || 0) : 0; return [k + Q, k * payOf(e, q) + Q * payOf(e, 'Q')]; };
  if (f) return [...site(f, d.q, n), ''];
  if (d.sitesStaff && fxS('entDoctrine') !== 'mixte') return [...d.sitesStaff.split(',').map(i => facilityById(Number(i))).filter(x => x && !x.firm && maxOf(x, 'N') > 0).reduce((t, x) => { const s = site(x, 'N', n); return [t[0] + s[0], t[1] + s[1]]; }, [0, 0]), ''];
  return null;
}
function payHint(t) {
  const c = t.dataset && hireCost(t.dataset, t.value); if (!c) return; let h = t.nextElementSibling; if (!h || !h.classList.contains('pay-hint')) { h = document.createElement('span'); h.className = 'pay-hint'; t.insertAdjacentElement('afterend', h); }
  h.textContent = c[0] ? `${fmtP(Math.abs(c[0]))} de ${c[0] > 0 ? 'plus' : 'moins'} : ${fmt(Math.round(Math.abs(c[1])))} ${c[0] > 0 ? 'à payer' : 'd’économie'} par mois${c[2] ? ', ' + c[2] : ''}. Entrée pour valider` : 'Rien ne change';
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
  return corpsTile() + '<h3>Ses chantiers de la semaine</h3>' + (L.length ? `<table class="grid even free lt" data-limit="17"><tr><th>Chantier</th><th>Case</th><th>N au travail</th><th>Q au travail</th><th>État</th></tr>${L.map((p, i) => { const st = corpsStateOf(p); return `<tr><td>${fmt(i + 1)}. <a href="#" class="lk" data-action="open-project" data-id="${p.id}">${esc(p.name)}</a></td><td>${cityName(cellAt(p.x, p.y))}</td><td>${w(p, 'N')}</td><td>${w(p, 'Q')}</td><td>${/attend|arrêt|suspendu/.test(st) ? `<span class="warn">${st}</span>` : st}</td></tr>`; }).join('')}</table>` : '<p>Aucun chantier public commandé.</p>');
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
  const a = `<h3>Bourg par bourg</h3>${V.length ? `<table class="grid even free one" data-limit="14"><tr><th>Bourg</th><th>Habitants</th><th>Eau sale</th><th>Eau propre</th></tr>${V.map(o => `<tr><td>${esc(o.x.t ? o.x.t.name : cityName(o.c))}</td><td>${fmtP(o.c.pop)}</td><td>${say(o, 'sewer')}</td><td>${say(o, 'water')}</td></tr>`).join('')}</table>` : '<p>Aucun bourg.</p>'}`;
  return h + finSplit(a, `<h3>Les programmes de l’État</h3>${agencyLineHtml(['eauSale', 'eauPropre'])}<p class="sub">L’État bâtit les grandes conduites, l’eau sale d’abord. Chaque district raccorde ensuite ses bourgs, sur sa caisse.${state.mainsUp >= 1 ? ` L’entretien de ses conduites coûte ${eN(state.mainsUp)} par mois à l’État${(state.mainsCond ?? 1) < 0.95 ? `, et elles ne sont plus bonnes qu’à ${fmtP(state.mainsCond * 100)} %` : ''}.` : ''}</p>${waterCosHtml()}`, 'half');
}
// Les camps (Intérieur › Administration territoriale) : ceux des chantiers et ceux laissés en hameau
function campsPageHtml() {
  const L = state.projects.filter(p => p.camp && p.camp.status !== 'dismantled' && !p.private), st = { active: 'en service', pending: 'sort à décider', hamlet: 'laissé en hameau' }, ppl = L.reduce((t, p) => t + (p.camp.occupants || 0), 0), cost = p => p.camp.status === 'hamlet' ? maxWorkers(p) * CAMP.upkeepPerPlaceMonth : 0;
  return finTile([['Camps', L.length ? fmt(L.length) : 'aucun'], ['Occupants', fmtP(ppl)], ['À décider', fmt(L.filter(p => p.camp.status === 'pending').length)], ['Entretien par mois', eN(L.reduce((t, p) => t + cost(p), 0))]]) + (L.length ? `<h3>Les camps</h3><table class="grid even free" data-limit="16"><tr><th>Chantier</th><th>Case</th><th>État</th><th>Occupants</th><th>Coût par mois</th></tr>${L.map(p => `<tr><td>${esc(p.name)}</td><td>${cityName(p)}</td><td>${st[p.camp.status] || '—'}</td><td>${fmtP(p.camp.occupants || 0)}</td><td>${cost(p) >= 0.5 ? eN(cost(p)) : '—'}</td></tr>`).join('')}</table>` : note('Aucun camp de chantier.'));
}

