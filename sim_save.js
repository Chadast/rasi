'use strict';
// Rasi – sauvegarde : migrations des parties antérieures, clé et version de sauvegarde, application d'un état chargé.

// Partie d'avant la v3 : le Gouverneur, les Finances et l'Intérieur sont fondés (choix d'avant la v3) et gardent leur pleine capacité ;
// les autres ministères sont fondés à l'achèvement de leur bâtiment, comme avant (pas de calendrier rétroactif)
function migrateFounding() {
  state.foundings = state.foundings || {};
  state.hqGranted = [...new Set([...(state.hqGranted || []), 'governor', 'finance', 'interior'])];
  for (const id of foundable()) if (hqBuilt(id) && !state.foundings[id]) state.foundings[id] = { day: state.day, done: true, legacy: true, choices: {} };
  state.foundingByBuilding = true;
  state.journal = state.journal || [];
  state.founding = null;
}
// Choix fondateurs revus (docs/V3_CHOIX_FONDATEURS.md, lot 1) : dans une partie antérieure, le régime foncier et les terres déjà
// occupées passent de l'Agriculture au régime foncier de l'Intérieur ; un choix ou une option retirés reviennent au fonctionnement
// de base, avec une ligne au Journal officiel. À chaque chargement, sans effet la seconde fois.
const RETIRED_CHOICES = { // [nom du choix, { option retirée: son nom }] : seulement ce qui n'était pas le fonctionnement de base
  governor: { administration: ['Administration du territoire', { mixte: 'Mixte', indirecte: 'Indirecte' }], missions: ['Missions de l’État', { minimal: 'État minimal', paternaliste: 'État paternaliste' }] },
  works: { execution: ['Mode d’exécution', { mixte: 'Mixte', adjudication: 'Adjudication', prestations: 'Prestations en travail' }] },
  interior: { statut: ['Statut des arrivants', { separe: 'Statut séparé' }], gouvernance: ['Gouvernance locale', { notables: 'Conseils de notables', elue: 'Conseils élus' }] },
  commerce: { exports: ['Régime d’exportation', { office: 'Office de commercialisation' }] },
  economy: { prospection: ['Prospection', { primes: 'Primes aux prospecteurs', concessions: 'Permis de recherche' }] },
};
// Pêche (lot 3) : les quotas sont tenus par des gardes-pêche, le repos ferme octobre. Une ligne au journal, une seule fois.
function migrateFishing() {
  if (state.fishLot3) return;
  state.fishLot3 = true;
  const ch = ((state.foundings || {}).agriculture || {}).choices || {};
  if (ch.peche === 'quotas') addLog('Pêche : le quota de chaque case est désormais sa prise soutenable, partagée entre ses pêcheries ; il faut un garde-pêche (Q) par case qui pêche, payé par l’Agriculture.');
  if (ch.peche === 'repos') addLog('Pêche : le repos biologique ferme désormais la pêche chaque mois d’octobre (les pêcheurs restent payés) ; le banc se refait 30 % plus vite.');
}
function migrateFoundingChoices() {
  const Fs = state.foundings || {}, who = id => (Fs[id] && Fs[id].minister) || (ministerOf(id) || {}).name || '—';
  const retired = [];
  const A = Fs.agriculture && Fs.agriculture.choices;
  if (A && ('foncier' in A || 'occupees' in A)) {
    const reg = A.occupees === 'indemnisees' ? 'baux' : A.occupees === 'confirmees' || A.foncier === 'titres' ? 'titres' : 'domaine';
    const I = Fs.interior;
    if (I && I.done && !(I.choices || {}).foncier) {
      (I.choices = I.choices || {}).foncier = reg;
      journalOfficiel('interior', who('interior'), 'Régime foncier (repris de l’Agriculture)', FOUNDING_CHOICES.interior.foncier.options[reg].name);
    }
    if (A.foncier === 'titres') { journalOfficiel('agriculture', who('agriculture'), 'Concessions des ressources (option retirée)', 'Accordées d’office jusqu’ici : chaque demande repasse en dossier'); retired.push('concessions d’office'); }
    if (A.foncier === 'coutumier') { journalOfficiel('agriculture', who('agriculture'), 'Régime foncier (option retirée)', 'Droit coutumier : le territoire est présumé vierge, 1 ha par indépendant'); retired.push('droit coutumier'); }
    delete A.foncier; delete A.occupees;
    state.fxVersion = (state.fxVersion || 0) + 1;
  }
  for (const m in Fs) {
    const C = Fs[m].choices;
    if (!C) continue;
    for (const k of Object.keys(C)) {
      const def = (FOUNDING_CHOICES[m] || {})[k];
      if (def && def.options[C[k]]) continue;
      const old = (RETIRED_CHOICES[m] || {})[k];
      if (old && old[1][C[k]]) { journalOfficiel(m, who(m), `${old[0]} (option retirée)`, `${old[1][C[k]]} : retour au fonctionnement de base`); retired.push(`${old[0].toLowerCase()} « ${old[1][C[k]]} »`); }
      if (def) C[k] = def.default; else delete C[k];
      state.fxVersion = (state.fxVersion || 0) + 1;
    }
  }
  if (retired.length) addLog(`Choix fondateurs revus : les options qui ne faisaient pas ce qu’elles annonçaient reviennent au fonctionnement de base (${retired.join(', ')}). Inscrit au Journal officiel.`);
}

// L'Industrie et les Mines (ministères de la famille de l'Économie) : les chantiers des ateliers, carrières et mines d'une partie
// antérieure passent à leur nouveau ministère porteur ; les directeurs de l'Économie suivent leur direction. Sans effet la seconde fois.
// La recherche « Coupes réglées » (une politique, jusque dans le nom) devient la scie passe-partout : mêmes effets, autre clé
function migrateTechKeys() {
  const ren = { rotation: 'crosscutSaw' }, R = state.research;
  for (const [o, n] of Object.entries(ren)) {
    if (R && R.techs && R.techs[o]) { R.techs[n] = R.techs[o]; delete R.techs[o]; } // la nouvelle clé n'a pu naître que vide au chargement
    for (const p of (R && R.programs) || []) if (p.tech === o) p.tech = n;
    for (const f of state.facilities || []) if (f.techs && f.techs[o]) { f.techs[n] = f.techs[n] || f.techs[o]; delete f.techs[o]; }
  }
}
function migrateIndustryMines() {
  for (const p of state.projects || []) {
    if (p.ministry !== 'economy') continue;
    const f = p.type === 'expand' && p.facilityId ? (state.facilities || []).find(x => x.id === p.facilityId) : null;
    const t = f ? f.type : (PROJECTS[p.type] && PROJECTS[p.type].effect || {}).facility;
    const tpl = t && PROJECTS[facilityTemplate(t)];
    if (tpl && tpl.ministry !== 'economy') p.ministry = tpl.ministry;
  }
  const D = state.people && state.people.directors;
  if (D) for (const [a, b] of [['economy:light', 'industry:light'], ['economy:heavy', 'industry:heavy'], ['economy:mining', 'industry:quarries']]) if (D[a] && !D[b]) { D[b] = D[a]; delete D[a]; }
}

// Lot R2 (chaîne commerciale), une seule fois : chaque marché reçoit ses deux files (boutiques, dépôts) ; le marché de la capitale
// reçoit 2 dépôts s'il n'en a aucun ; un marchand de matériaux passe ses places aux dépôts, les autres aux boutiques (le marché gagne
// des places si le stock dépasse la capacité convertie) ; la grâce compte depuis l'installation, les pertes depuis le chargement ;
// les négociants redeviennent commerçants (fonction en pause).
function migrateCommerceR2() {
  if (state.commerceR2) return;
  state.commerceR2 = true;
  state.markets = state.markets || {}; state.merchants = state.merchants || [];
  let moved = 0, negos = 0;
  for (const m of Object.values(state.markets)) {
    const old = Array.isArray(m.queue) ? m.queue : [];
    m.shopQueue = [...(m.shopQueue || []), ...old.filter(x => x.specialty !== 'materials')];
    m.depotQueue = [...(m.depotQueue || []), ...old.filter(x => x.specialty === 'materials')];
    delete m.queue;
    m.tradeWeek = m.tradeWeek || {}; m.tradeHist = m.tradeHist || []; m.supplyWeek = m.supplyWeek || {}; m.supplyHist = m.supplyHist || [];
    if (marketKey(cellAt(state.landing.x, state.landing.y)) === m.key && !(m.depots > 0)) m.depots = MARKET.capitalDepots;
  }
  for (const x of state.merchants) {
    x.shops = x.shops || 0; x.depots = x.depots || 0;
    const slots = x.shops + x.depots, stockT = merchantStockT(x), m = state.markets[x.market];
    if (x.specialty === 'materials') { if (x.shops > 0) moved++; x.shops = 0; x.depots = Math.max(slots, Math.ceil(stockT / MARKET.depotT)); }
    else { x.depots = 0; x.shops = Math.max(slots, Math.ceil(stockT / MARKET.shopT)); }
    if (m) { m.shops = Math.max(placesUsedShops(m), m.shops || 0); m.depots = Math.max(placesUsedDepots(m), m.depots || 0); }
    if (x.negociant) { x.negociant = false; negos++; }
    x.lossMonths = 0; x.monthMargin = 0; x.monthCost = 0; x.monthWeeks = 0;
  }
  for (const m of Object.values(state.markets)) { m.shops = Math.max(placesUsedShops(m), m.shops || 0); m.depots = Math.max(placesUsedDepots(m), m.depots || 0); }
  addLog(`Commerce : les marchés ont deux zones, des boutiques (vivres, habits, objets de la maison) et des dépôts (matériaux) ; les ménages et le privé achètent leurs matériaux chez les marchands ; une sortie demande six mois de pertes d’affilée${negos ? `, et ${fmtP(negos)} négociant${negos > 1 ? 's redeviennent' : ' redevient'} commerçant${negos > 1 ? 's' : ''} (fonction en pause)` : ''}.`);
}

// Lot R3 (financement privé), une seule fois : le prêt restant de chaque société devient un prêt à mensualité fixe sur 36 mois, à partir
// du chargement (le fonds de roulement ne change pas) ; aucun dossier en attente.
function migrateFinanceR3() {
  if (state.financeR3) return;
  state.financeR3 = true;
  ensurePrivateFinanceState();
  let n = 0;
  for (const x of state.firms || []) {
    x.committedProjectCash = x.committedProjectCash || 0; x.loanTermMonths = PRIVATE.loanTermMonths; x.loanMonthsPaid = 0;
    if (x.closed) continue;
    const f = x.facilityId ? facilityById(x.facilityId) : null;
    if (f && !f.ruin) { x.commissionedDay = Number.isFinite(f.openDay) ? f.openDay : state.day; x.loanStartDay = state.day; }
    else { x.commissionedDay = null; x.loanStartDay = null; } // le chantier tourne encore : les échéances commencent à la mise en service
    x.loanPayment = privateMonthlyPayment(x.loan || 0);
    if ((x.loan || 0) > 0) n++;
  }
  if (n) addLog(`Financement privé : les prêts des ${fmtP(n)} société${n > 1 ? 's' : ''} privée${n > 1 ? 's' : ''} s’amortissent désormais sur ${fmt(PRIVATE.loanTermMonths)} mois, à mensualité fixe, à partir d’aujourd’hui ; les investisseurs déposent un dossier que l’épargne décide ${fmt(PRIVATE.requestDelayMonths)} mois plus tard.`);
}

// Les pays voisins (25 décembre 2026) : leur vie se rejoue depuis 1860, avec nos contrats en cours ; les contrats gardent leur prix
function migrateWorld() {
  delete state.foreignEconomies; delete state.foreignR4; delete state.world; worldState(); refreshMarkets();
  addLog('Les pays voisins ont désormais leur propre vie : des familles, des champs, des ateliers, des salaires. Les prix du dehors viennent de ce que chaque bien leur coûte, et changent chaque année. Nos contrats signés gardent leur prix.');
}

// Lot R2e, une seule fois : les invendus devenus NaN (ou null après une sauvegarde) repartent de zéro ; le quota de techniciens T de
// Visiwani devient un quota d'ouvriers qualifiés Q (les contractuels T déjà là gardent leur contrat jusqu'au bout).
function migrateFarmsR2e() {
  if (state.farmsR2e) return;
  state.farmsR2e = true;
  const clean = o => { let n = 0; for (const g in o || {}) if (typeof o[g] !== 'number' || !Number.isFinite(o[g])) { o[g] = 0; n++; } return n; };
  let bad = 0;
  for (const e of Object.values(state.enterprises || {})) bad += clean(e.unsold);
  for (const x of state.firms || []) bad += clean(x.unsold);
  const v = state.channels && state.channels.visiwani;
  let moved = 0;
  if (v && v.techPerYear !== undefined) { moved = v.techPerYear || 0; v.qualPerYear = v.qualPerYear || moved; delete v.techPerYear; }
  else if (v && v.qualPerYear === undefined) v.qualPerYear = 0;
  if (moved) addLog(`Contractuels de Visiwani : le quota de techniciens T (${fmtP(moved)} par an) devient un quota d’ouvriers qualifiés Q ; les techniciens déjà arrivés gardent leur contrat jusqu’au bout.`);
  if (bad) addLog(`Invendus : ${fmtP(bad)} stock${bad > 1 ? 's' : ''} de producteurs, devenu${bad > 1 ? 's' : ''} invalide${bad > 1 ? 's' : ''}, repart${bad > 1 ? 'ent' : ''} de zéro.`);
}

// Lot R5 : une partie antérieure. Le poisson ne s'importe ni ne s'exporte plus (pas de froid en 1860) : ses contrats, ses lignes d'accord, ses
// fournisseurs et ses offres finissent sans pénalité, avec une ligne au journal ; le pressoir et la clarification passent de la palmeraie
// à l'huilerie (voir plus bas).
function migrateLivestockR5() {
  if (state.livestockR5) return;
  state.livestockR5 = true;
  const g = 'fish', ended = [];
  const keep = (state.contracts || []).filter(c => c.good !== g);
  for (const c of (state.contracts || []).filter(c => c.good === g)) { archive('contracts', c, 'fin du commerce du poisson (sans pénalité)'); ended.push(`contrat de vente à ${MARKETS[c.partner].name}`); }
  state.contracts = keep;
  for (const a of state.agreements || []) {
    const n = (a.lines || []).filter(l => l.good === g).length;
    if (n) { a.lines = a.lines.filter(l => l.good !== g); ended.push(`${n} ligne${n > 1 ? 's' : ''} de l’accord avec ${MARKETS[a.country].name}`); }
  }
  const emptied = (state.agreements || []).filter(a => !(a.lines || []).length);
  for (const a of emptied) archive('agreements', a, 'fin du commerce du poisson (sans pénalité)');
  state.agreements = (state.agreements || []).filter(a => (a.lines || []).length);
  for (const c in state.suppliers || {}) if (state.suppliers[c][g]) { delete state.suppliers[c][g]; ended.push(`fournisseur ${MARKETS[c].name}`); }
  state.offers = (state.offers || []).filter(o => o.good !== g && !(o.lines || []).some(l => l.good === g));
  if (ended.length) addLog(`Le poisson ne s’importe ni ne s’exporte plus (pas de froid en 1860) : ${ended.join(', ')} ${ended.length > 1 ? 'prennent' : 'prend'} fin sans pénalité.`);
  // Les palmeraies ne pressent plus : elles cueillent des noix. L'entreprise publique qui en a reçoit une huilerie déjà payée (son capital de
  // départ est versé par le Trésor) sur la case de sa plus grande palmeraie, avec les améliorations que ses palmeraies avaient adoptées ;
  // l'huile déjà en stock reste à vendre, et ses contrats continuent. Les sociétés privées vendent leurs noix à une huilerie à portée.
  const palms = (state.facilities || []).filter(f => f.type === 'palm' && !f.ruin && !f.firm).sort((a, b) => (b.wanted.N || 0) - (a.wanted.N || 0));
  if (palms.length && !(state.facilities || []).some(f => f.type === 'oilMill' && !f.ruin && !f.firm)) {
    const big = palms[0];
    openFacility({ x: big.x, y: big.y, depotId: big.depotId }, 'oilMill');
    const mill = state.facilities[state.facilities.length - 1], techs = {};
    for (const p of palms) for (const k of ['screwPress', 'clarifying']) if ((p.techs || {})[k]) techs[k] = p.techs[k];
    if (Object.keys(techs).length) mill.techs = techs;
    addLog(`Les palmeraies ne pressent plus : elles cueillent des noix de palme. ${cellName(big)} reçoit une huilerie déjà payée${Object.keys(techs).length ? ', avec les améliorations adoptées' : ''} ; l’huile et ses contrats continuent.`);
  }
  for (const f of state.facilities || []) if (f.type === 'palm' && f.techs) { delete f.techs.screwPress; delete f.techs.clarifying; }
  addLog('Élevage et transformation (lot R5) : ranch, abattoir et huilerie sont au catalogue ; les ménages mangent un peu de viande, de lait et d’huile de palme.');
}

// Lot R6, l'encadrement (une seule fois) : les postes Q permanents des sites disparaissent (leurs Q reviennent aux Q libres de leur groupe dès la
// semaine suivante) ; dans les ateliers, les postes Q de l'équipe deviennent des postes N, pourvus la semaine suivante ; les contremaîtres sont
// appelés au mois suivant selon la règle.
function migrateForemenR6() {
  if (state.foremenR6) return;
  state.foremenR6 = true;
  let q = 0, moved = 0;
  for (const f of state.facilities || []) {
    const def = FACILITIES[f.type];
    if (!def) continue;
    const had = f.wanted.Q || 0;
    q += had;
    if (def.crew && had) { f.wanted.N = (f.wanted.N || 0) + had; moved += had; }
    f.wanted.Q = 0;
  }
  if (q) addLog(`Encadrement : les sites n’emploient plus d’ouvriers qualifiés (Q) en permanence (${fmtP(q)} postes supprimés, dont ${fmtP(moved)} dans les équipes des ateliers, devenus des postes N) ; au-delà de ${fmt(FOREMAN.free)} ouvriers N, un site appelle des contremaîtres quand ils valent leur salaire.`);
}

// ================= Sauvegarde =================
const SAVE_KEY = 'rasi-sauvegarde';
// Lot R8, partie 3 : les quatre plafonds annuels aux Finances ; la recherche et la réserve stratégique en reçoivent un (une fois)
function migrateCapsR8() {
  if (state.capsR8) return;
  state.capsR8 = true;
  annualCapCfg('research'); annualCapCfg('reserve'); annualCapState('research'); annualCapState('reserve');
  addLog(`Finances : les quatre plafonds annuels (Travaux publics, avances aux entreprises publiques, recherche, réserve stratégique) se règlent au même endroit, Budget › Plafonds annuels. La recherche (${fmt(RESEARCH_CAP.absolute)} par an) et la réserve stratégique (${fmt(RESERVE_CAP.absolute)} par an) en reçoivent un, que le joueur peut changer.`);
}
// Lot R8, partie 4 : la réserve stratégique nationale (une fois). Le seuil de famine passe de 80 % à 60 % pour tout le jeu.
function migrateReserveR8() {
  if (state.reserveR8) return;
  state.reserveR8 = true;
  reserveState();
  addLog('Réserve stratégique nationale : elle se bâtit au Commerce (agence, puis un entrepôt par bien) ; elle protège de la rupture et de la famine, pas des prix. La famine commence désormais sous 60 % de couverture alimentaire (80 % reste affiché comme repère).');
}
// Lot R9a, point 1 : une partie en cours garde sa dotation de l'année (ancien calendrier) ; la nouvelle règle part au 1er janvier suivant
function migrateEndowmentR9a() {
  if (state.endowBase) return;
  const year = gameDate().getUTCFullYear(), tier = ENDOWMENT_LEGACY.find(e => year - START.year + 1 <= e.upToYear);
  state.endowBase = { year, amount: tier ? tier.amount : 0 };
}
// Partie antérieure (SAVE_VERSION 108) : la base de la dotation, et les deux curseurs de Visiwani
function migrateFondsDepart() {
  if (visiwaniUsed() > visiwaniQuotaMax()) { const V = visiwaniQuota(), C = state.channels.visiwani; C.quotaPerYear = V.n; C.qualPerYear = V.q; }
  addLog(`Contrats de Visiwani : la limite reste de ${fmt(IMMIGRATION.visiwani.quotaMaxShare * 100)} % de la population par an, mais les ouvriers qualifiés n’ont plus de plafond à eux. Un Q y prend ${fmt(IMMIGRATION.visiwani.qualPlaces)} places.`);
}
// Lot R9a, point 2 : la Santé et la Défense ne se fondent plus par le dispensaire ni par l'avant-poste (mais par leur bureau) :
// une partie où l'un d'eux les avait fondées les garde fondées
function migrateHqHealthDefenseR9a() {
  const F = state.foundings = state.foundings || {};
  for (const [id, type] of [['health', 'dispensary'], ['defense', 'outpost']]) {
    if (F[id] || !(state.offices.some(o => o.type === type) || state.projects.some(p => p.type === type && p.status === 'done'))) continue;
    F[id] = { day: state.day, done: false };
    addLog(`Ministère : ${bureauName(id)} reste fondé, comme avant, par ${type === 'dispensary' ? 'le dispensaire' : 'l’avant-poste'} déjà bâti ; désormais un ministère se fonde par son propre bureau (${PROJECTS[hqType(id)].name}), qui le fait passer à pleine capacité.`);
  }
}
// Lot R2f : la Société de transport garde son plan de la semaine (charrettes qu'il faut, commandées, déplacées) ; il se refait à la semaine suivante
function migrateCartsR2f() {
  if (!state.snt) return;
  state.snt.plan = state.snt.plan || [];
  addLog(`${NATIONAL_TRANSPORT.name} : elle achète désormais ses charrettes au besoin (celles qu’il faut pour écouler en ${NATIONAL_TRANSPORT.clearWeeks} semaines ce qui attend), dans la limite de sa caisse.`);
}
// Lot R2g : un navire déjà au mouillage reçoit le jour du chargement comme jour de mouillage (pas de surestaries pour le passé)
function migrateAnchorageR2g() {
  for (const sh of state.ships) if (sh.status === 'anchor' && sh.anchorDay == null) sh.anchorDay = state.day;
  state.demurrage = state.demurrage || { total: 0, manual: 0, auto: 0, byPort: {} };
  if (state.ships.some(sh => sh.status === 'anchor' && sh.owner !== 'commission')) addLog(`Navires : ${fmt(ANCHORAGE.freeWeeks)} semaines de mouillage libres, puis des surestaries ; ceux qui attendent déjà repartent à zéro à partir d’aujourd’hui.`);
}
// Lot R10 : les comptes de chaque site (f.wk, f.ucHist) se remplissent en jouant ; l'ancien chômage technique et les anciens indicateurs de caisse ne servent plus
function migratePricesR10() {
  for (const f of state.facilities) { f.wk = null; f.marginIdle = false; f.cashIdle = false; f.probe = 0; f.fullWeeks = 0; if (f.techIdle && f.idleWhy === undefined && !isWorkshop(FACILITIES[f.type])) f.techIdle = false; }
  addLog('Prix et marges (R10) : les producteurs décident sur leur marge, l’effectif voulu s’approche d’un quart par mois, et à court de caisse ou sous le coût d’une tonne de plus, les ouvriers passent au chômage technique (non payés, postes gardés) au lieu d’être licenciés.');
}
// Lot R14b : les agrandissements des entreprises publiques sont leurs propres chantiers (niveau visé par site, f.targetLevel, absent au départ) ;
// les agrandissements publics déjà lancés finissent comme avant ; un agrandissement d'entreprise resté en file est lancé par l'entreprise à la semaine suivante
function migrateEntOwnWorksR14b() {
  const stuck = state.projects.filter(p => p.entType && !p.private && p.status === 'queued').length;
  addLog(`Entreprises publiques (R14b) : un agrandissement commandé sur leur fiche devient leur propre chantier (hors de la file des Travaux publics), avec un niveau visé par site ; les agrandissements déjà lancés finissent comme avant.${stuck ? ` ${fmt(stuck)} agrandissement${stuck > 1 ? 's' : ''} d’entreprise resté${stuck > 1 ? 's' : ''} en file sera lancé par l’entreprise.` : ''}`);
}
// Lot R13a : la douane du port et les gardes-pêche passent à la Défense ; le plafond d'effectifs vaut les besoins du moment, tous les
// postes sont pourvus (rien ne change le premier jour)
function migrateDefenseR13a() {
  if (state.defense) return;
  state.offices = state.offices.filter(o => o.type !== 'customs');
  initDefense();
  const D = state.defense;
  const moved = ['la douane du port', fxA('fishQuota') > 0 ? 'les gardes-pêche' : '', state.offices.some(o => o.type === 'outpost') ? 'la garnison de l’avant-poste' : ''].filter(Boolean);
  addLog(`Défense : ${moved.length > 1 ? moved.slice(0, -1).join(', ') + ' et ' + moved[moved.length - 1] : moved[0]} ${moved.length > 1 ? 'sont désormais des corps' : 'est désormais un corps'} de la Défense (qui en a quatre : Douanes, Gardes-pêche, Gardes forestiers, Troupes), ${moved.length > 1 ? 'payés' : 'payée'} par elle. Plafond d’effectifs : ${fmtP(D.cap.Q)} Q et ${fmtP(D.cap.N)} N, soit les besoins d’aujourd’hui.`);
}
// Lot R13b : le suivi des détachements, les commandants et le parapheur ; le poste frontière (le premier est l'avant-poste)
function migrateDefenseR13b() {
  const D = state.defense;
  if (!D || D.cmd) return;
  initDefenseR13b();
  const post = state.border ? ' ; l’avant-poste nord est le premier poste frontière' : '';
  addLog(`Défense : le Secrétariat général a un parapheur (besoins non couverts, demandes de relèvement du plafond, nominations des commandants, état de situation) ; les détachements se suivent un par un, ils marchent d’un poste à l’autre et vivent en camp loin des logements${post}.`);
}
// Lot BV4-7 : l'immigration par pays. Les canaux de l'ancienne partie deviennent un canal par pays (une seule fois)
function migrateImmigrationBV47() {
  const r = ensureChannels();
  const parts = [];
  if (r && r.continentOpen) parts.push('le canal du continent ouvert est devenu trois canaux ouverts (Agba, Aarin, Miji : il faut un poste frontière face à chacun)');
  if (r && r.subsidized) parts.push('les passages payés de Bahari sont devenus un effort d’attraction de 60 %');
  addLog('Immigration par pays : ' + (parts.length ? parts.join(' ; ') : 'chaque pays voisin a maintenant son canal, son effort et sa page') + '.');
}
// Lot BV4-1 : l'identité de la partie (partie en ligne), une seule fois
function migrateGameUidBV41() {
  if (!state.gameUid) state.gameUid = cloudNewId();
}
// Lot BV4-8 : une recommandation par sujet. Pour chaque clé en double, la plus récente reste ; les autres vont aux archives, « remplacée ».
function migrateRecsDedupBV48() {
  const keep = new Map();
  for (const r of state.recs || []) { const k = keep.get(r.key); if (!k || r.day > k.day || (r.day === k.day && r.id > k.id)) keep.set(r.key, r); }
  const gone = (state.recs || []).filter(r => keep.get(r.key) !== r);
  if (!gone.length) return;
  state.recs = state.recs.filter(r => keep.get(r.key) === r);
  for (const r of gone.reverse()) archive('recs', r, 'remplacée');
  addLog(`Recommandations en double : ${fmt(gone.length)} ${gone.length > 1 ? 'remplacées' : 'remplacée'} par la plus récente du même sujet.`);
}
// Lot V4E : chaque entrepôt a un propriétaire. Attribution simple d'une ancienne partie : le premier entrepôt de la capitale (par ordre de création) est celui de la
// centrale d'achat public, les autres sont à la Société ; l'invendu des producteurs rangé dans un entrepôt public passe à la Société (au prix du marché), ce qu'ils gardent sur leurs sites reste à eux
function migrateWarehouseOwnersV4E() {
  for (const d of state.depots.filter(x => x.warehouse).sort((a, b) => a.id - b.id)) assignWarehouseOwner(d);
  let moved = 0;
  if (state.snd) for (const g in GOODS) {
    if (GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
    for (const e of sellersOf(g)) {
      const extra = Math.max(0, e.unsold[g] || 0) - sellerOnHand(e, g);
      if (extra > 0.01) { const pay = extra * marketPrice(g); e.unsold[g] -= extra; sndReceive(g, extra, marketPrice(g)); entSale(e, pay); state.snd.cash -= pay; moved += extra * GOODS[g].tons; } // la Société paie le producteur : aucun transfert gratuit
    }
  }
  addLog(`Entrepôts : chacun a désormais un propriétaire (le premier de la capitale est à la centrale d’achat public, les autres à la Société de distribution ; le port et le poste frontière ne sont que des zones de transit). La production reste sur les sites${moved > 0.5 ? ` ; ${fmt(moved)} t d’invendus des producteurs rangés en entrepôt sont achetés par la Société au prix du marché` : ''}.`);
}
// Lot V4E-2 : la Société n'importe plus sur la prévision de ses ventes (règles 2 et 3, spread de la bourse), la réserve suit ce spread, la centrale d'export bâtit son entrepôt.
// Une ancienne partie : le spread se relève dès la semaine suivante (le délai de 8 semaines recommence), la centrale lance son chantier si elle n'a pas d'entrepôt.
function migrateImportsV4E2() {
  state.spread = state.spread || {};
  if (state.snd) { delete state.snd.forecast; state.snd.rules = {}; }
  const made = foundStartWarehouses();
  addLog('Importations : la Société de distribution n’importe plus sur la prévision de ses ventes ; elle importe le déficit d’un bien produit dans le pays quand le spread de la bourse dépasse le seuil depuis ' + fmt(SPREAD.importAfterWeeks) + ' semaines, et un flux régulier pour un bien que personne ne produit'
    + (reserveState().agency ? ' ; la réserve stratégique vend et achète selon ce spread' : '') + (made.length ? ' ; vestiges de l’ancienne base arrière : ' + [made.includes('docks') ? 'le port passe à 5 niveaux' : '', made.includes('cap') ? 'la centrale d’achat public' : '', made.includes('exp') ? 'la centrale d’export' : '', made.includes('snd') ? 'la Société de distribution' : ''].filter(Boolean).join(', ').replace(/^le port passe à 5 niveaux, /, 'le port passe à 5 niveaux ; entrepôt de départ pour : ') + '.' : '.'));
}
// Lot V4-CV : les centrales d'achat de ville. Les commerçants lui passent leurs ordres et n'achètent plus aux producteurs ni à la Société ; leur stock reste le leur.
// Une centrale s'ouvre par marché qui a des commerçants (dès la semaine suivante) ; la première ville reçoit l'entrepôt de la base arrière.
// Lot V4A-1b-chantiers : les lots commandés à la Société disparaissent. Ce qui est déjà au dépôt d'un chantier ou en route lui appartient ; un lot
// commandé et pas encore acheté est annulé, le chantier le redemande à la bourse (par la centrale d'achat public).
function migrateChantiersV4A1b() {
  let n = 0;
  for (const p of state.projects) {
    if (p.lots && p.status === 'active' && p.type !== 'road') n++;
    delete p.lots;
  }
  if (n) addLog(`Chantiers : les ${fmt(n)} chantier${n > 1 ? 's' : ''} public${n > 1 ? 's' : ''} en cours ne commandent plus de lots à la Société ; ils demandent leurs matériaux à la bourse, par la centrale d’achat public. Ce qui était déjà sur place ou en route leur reste ; un lot pas encore acheté est annulé et redemandé.`);
}
// Lot V4-L1 : le port grandit par quais. Plage → 0 quai (25 t par semaine gardées), quai sauvage → 1 quai, port initial → 1 quai, port agrandi → 3 quais ;
// stocks et navires gardés. Un agrandissement de port en cours devient un quai en pierre.
function migrateQuaysV4L1() {
  const names = [];
  for (const P of allPorts()) {
    const n = portQuays(P), before = P.unloadTPerWeek || 0;
    const lvl = P.level || (P.unloadTPerWeek >= 400 ? 'extended' : P.built ? 'port' : P.jetty ? 'jetty' : 'beach'); // niveau d'avant
    P.wild = lvl === 'jetty' && n ? 1 : 0; // lot V4-L1 (correction du 7 décembre) : un ancien quai sauvage reste un quai sauvage (60 t)
    setQuays(P, n);
    delete P.level; delete P.jetty;
    if (n) names.push(`${depotById(P.depotId).name} ${fmt(n)} quai${n > 1 ? 's' : ''}`);
  }
  let moved = 0;
  for (const p of state.projects) if (p.type === 'portExpand') { p.type = 'port'; moved++; }
  addLog(names.length ? `Ports : ils grandissent désormais par quais de 100 m (150 t par semaine, un chef de quai et 12 dockers chacun) : ${names.join(', ')}.${moved ? ` ${fmt(moved)} agrandissement${moved > 1 ? 's' : ''} en cours devien${moved > 1 ? 'nent' : 't'} un quai en pierre.` : ''} La plage garde ses 25 t par semaine tant qu’il n’y a pas de quai.` : 'Ports : ils grandiront désormais par quais de 100 m (150 t par semaine) ; la plage garde ses 25 t par semaine tant qu’il n’y a pas de quai.');
}
function migrateVilleV4CV() {
  state.centrales = state.centrales || { accts: {}, sites: [] };
  delete state.merchProd; delete state.merchSnd; if (state.snd) delete state.snd.missedWeek;
  const ms = Object.values(state.markets || {}).filter(m => merchantsWithPlace(m).length).sort((a, b) => (isCapital(marketCell(b)) ? 1 : 0) - (isCapital(marketCell(a)) ? 1 : 0));
  const had = villeWarehouses().length;
  if (ms.length) villeDepotFor(ms[0]);
  addLog(ms.length ? `Centrales de ville : ${fmt(ms.length)} centrale${ms.length > 1 ? 's' : ''} d’achat de ville s’ouvre${ms.length > 1 ? 'nt' : ''} (une par marché de commerçants) ; les commerçants lui passent leurs ordres et n’achètent plus aux producteurs ni à la Société hors de la bourse, leur stock reste le leur`
    + (!had && villeWarehouses().length ? ` ; la première ville reçoit l’entrepôt de la base arrière (${villeWarehouses()[0].name}).` : '.') : 'Centrales de ville : aucune ne s’ouvre, il n’y a pas encore de commerçant ; elles s’ouvriront avec le premier.');
}
// Plus d'eau (8 décembre 2026) : les camps ne demandent plus d'eau ; les ordres d'eau en attente sont annulés
// Unités entières (12 décembre 2026) : un contrat de sacs, de caisses ou de têtes porte un nombre entier d'unités par mois
// Grille des machines (13 décembre 2026) : un chantier attend une machine par amélioration et par niveau, plus des pièces au nombre de caisses
// 13 décembre 2026 : les améliorations déjà adoptées prennent leur sorte ; seuls les outils à main gardent des caisses d'équipement ; une machine
// compte de son adoption pour sa durée de vie ; un procédé déjà adopté garde sa pratique (pas de creux rétroactif)
// 13 décembre 2026 : le parc à charrettes devient un bâtiment que la Société fait bâtir ; les charrettes déjà en dressage finissent le leur
// 13 décembre 2026 : la Société des charrettes achète elle-même ses carrosses et ses bœufs ; ceux que la centrale d'achat public détenait
// pour elle, elle les lui achète à leur coût (ils restent dans le même entrepôt)
function migrateAchatsSociteCharrettes() {
  if (!state.snt || !state.centrales) return;
  const cz = capSite(); if (!cz) return;
  const z = sntSite(); let paid = 0;
  for (const g of ['carriage', 'cattle']) {
    const r = capSell(g, ownedBy(cz, g)); if (!(r.q > 0)) continue;
    if (z.depotId !== cz.depotId) z.depotId = cz.depotId;
    z.paid[g] = (z.paid[g] || 0) + r.q; z.paidCost[g] = (z.paidCost[g] || 0) + r.paid;
    state.snt.cash -= r.paid; paid += r.paid; plAdd(state.snt, 'capex', r.paid);
  }
  addLog(`La Société des charrettes achète désormais elle-même ses carrosses et ses bœufs à la bourse${paid > 0 ? ` ; elle rachète à la centrale d'achat public ceux qu'elle détenait pour elle (${fmt(paid)})` : ''}.`);
}
function migrateParcsCharrettes() {
  state.cartParks = state.cartParks || [];
  addLog('Le parc à charrettes devient un bâtiment : la Société des charrettes le fera bâtir à l’entrepôt qui manque de charrettes ; les charrettes déjà en dressage le finissent.');
}
// Revue de l'interface : les noms de lieux. Les cases habitées ou bâties reçoivent leur nom ; « Entrepôt G17 2 » devient « Entrepôt de Kilo 2 »
// et « Pêcherie privée F17 » devient « Pêcherie privée de Saba ». Le journal garde les anciens noms.
function migrateNomsDeLieux() {
  namePlaces();
  const cellOfCode = (l, n) => cellAt('ABCDEFGHIJKLMNOPQRST'.indexOf(l), Number(n) - 1);
  const rename = (name, own) => String(name || '').replace(/ ([A-T])(\d{1,2})( \d+)?(?=$| \()/g, (all, l, n, k) => { const c = cellOfCode(l, n); return c && isLandCell(c) && (!own || c === own) ? ' ' + dePlace(c, k || '') : all; });
  let n = 0;
  for (const d of state.depots || []) { const v = rename(d.name, cellAt(d.x, d.y)); if (v !== d.name) { d.name = v; n++; } }
  for (const x of state.firms || []) { const v = rename(x.name); if (v !== x.name) { x.name = v; n++; } }
  addLog(`Les cases habitées ou bâties reçoivent un nom de lieu${n ? ` ; ${fmt(n)} entrepôts, ports et sociétés prennent le nom du leur` : ''}.`);
}
// 27 décembre 2026 : le nom et le code d'une case s'écrivent ensemble ; les noms déjà donnés reçoivent leur code, « Entrepôt d’Uzola 2 (E16) »
function migrateNomsEtCodes() {
  const cells = state.cells.filter(c => c.place).sort((a, b) => b.place.length - a.place.length); if (!cells.length) return;
  const byPlace = Object.fromEntries(cells.map(c => [c.place, c])), re = new RegExp(`((?:d’|de |vers |[:–] )(${cells.map(c => c.place).join('|')})(?: \\d+)?)(?= [(–]|, |$)(?! \\([A-T]\\d)`, 'g');
  const add = n => String(n || '').replace(re, (all, x, pl) => `${x} (${cellName(byPlace[pl])})`);
  const code = n => String(n || '').replace(/ ([A-T])(\d{1,2})( \d+)?(?= \((?:niveau|\d|\+))/g, (all, l, y, k) => { const c = cellAt('ABCDEFGHIJKLMNOPQRST'.indexOf(l), Number(y) - 1); return c && isLandCell(c) ? ' ' + dePlace(c, k || '') : all; });
  const bare = o => { const m = /^(.*[^ ]) ([A-T]\d{1,2})( \(.*)?$/.exec(o.name || ''), c = m && o.x !== undefined ? cellAt(o.x, o.y) : null; return c && isLandCell(c) && cellName(c) === m[2] ? `${m[1]} ${dePlace(c)}${m[3] || ''}` : o.name; };
  const bare2 = t => { const c = cellAt(t.x, t.y), m = /^Bourg de ([A-T]\d{1,2})(.*)$/.exec(t.name || ''); return m && c && c.place && cellName(c) === m[1] ? `Bourg ${dePlace(c)}${m[2]}` : t.name; };
  let n = 0; const put = (o, v) => { if (v !== o.name) { o.name = v; n++; } };
  for (const d of state.depots || []) { put(d, bare(d)); put(d, add(d.name)); }
  for (const x of state.firms || []) if (!/^Compagnie /.test(x.name)) put(x, add(x.name));
  for (const p of state.projects || []) put(p, add(code(p.name)));
  // les bourgs, et ce qui les désigne par leur nom
  const T = {}; for (const t of state.towns || []) { const v = bare2(t); if (v !== t.name) { T[t.name] = v; t.name = v; n++; } }
  for (const p of state.projects || []) { if (T[p.linkTown]) p.linkTown = T[p.linkTown]; for (const [a, b] of Object.entries(T)) if (p.name && p.name.endsWith(' : ' + a)) p.name = p.name.slice(0, -a.length) + b; }
  for (const a of agencies()) for (const it of Array.isArray(a.items) ? a.items : []) if (T[it.link]) it.link = T[it.link];
  if (n) addLog(`Le nom et le code d’une case s’écrivent désormais ensemble : ${fmt(n)} entrepôts, sociétés et chantiers prennent leur code.`);
}
// 27 décembre 2026 : l'Office emprunte par obligations ; chaque crédit de maison garde le taux auquel il a été signé, et les sociétés communes prennent un nom
function migrateOfficeObligations() {
  const o = housingOffice(); if (!o) return; for (const l of o.leases || []) if (!l.r) l.r = l.jv ? 0.08 : l.renew ? 0.07 : 0.06; const n = {};
  for (const L of o.lots || []) if (!L.name) { const k = idx(L.x, L.y); n[k] = (n[k] || 0) + 1; L.name = `SCI Briques B${n[k]} ${cityName(cellAt(L.x, L.y))} lot 1`; }
  addLog('L’Office du logement emprunte désormais par obligations de dix ans. Ses anciens prêts et les crédits déjà signés par les familles ne changent pas.');
}
// 27 décembre 2026 : chaque part garde le jour où elle a été prise (les sorties de l'Épargne et du fonds en dépendent)
// Version 128 (27 décembre 2026) : chaque société privée et chaque entreprise de travaux ouvre ses comptes de l'année au jour du chargement
function migrateComptes() {
  for (const x of liveFirms()) x.fy = firmOpen(x);
  for (const a of worksHolders()) { delete a.cashBook; a.fy = firmOpen(a); }
  addLog('Comptes : chaque société privée tient désormais un compte de résultat et un bilan, comme une société publique ; son exercice part d’aujourd’hui.');
}
// Version 129 (27 décembre 2026) : les machines coûtent plus cher ; une commande déjà signée garde son prix et sa recette
function migrateMachines() {
  const old = { press: { iron: 1.5, tools: 3, Q: 8 }, manege: { iron: 1, tools: 4, Q: 8 }, track: { iron: 2.5, tools: 3, Q: 4 }, heavy: { iron: 3, tools: 5, Q: 16 }, steam: { iron: 8, tools: 10, Q: 40 } };
  for (const o of state.orders || []) { if (o.status !== 'open' || !o.product || !o.product.startsWith('m:')) continue; const m = machineOf(o.product.slice(2)), z = m && old[m.cls]; if (!z) continue; const f = MACHINES[o.product.slice(2)][3] || 1; o.recipe = { materials: { ...m.materials, iron: z.iron * f, tools: z.tools * f }, Q: (z.Q + 2 * MACHINE_CLASSES[m.cls].T) * f }; }
  addLog('Machines : presses, manèges et voies coûtent deux fois plus cher, la grosse mécanique trois fois, la vapeur cinq fois, surtout en fer et en outils. Les commandes déjà signées gardent leur prix. Au palier 5 de son métier, un site à feu passe désormais au charbon minéral et n’en revient que s’il manque.');
}
// Version 135 (28 décembre 2026) : l'historique d'un chantier garde ses huit dernières lignes (sa fiche en montre six) ; les anciennes pesaient un cinquième d'une vieille partie
// Lot du 28 décembre 2026 : la rénovation des bourgs en société commune. Les programmes déjà signés reçoivent leur ligne de rénovation
// La rénovation n'a plus de plafond par an : les programmes en cours reprennent leur taille, et leur programme de financement compte toutes les levées
function migrateRenewalOpen() {
  const o = housingOffice(); if (!o) return;
  for (const P of [o.plan, o.next]) if (P && (P.status === 'draft' || P.status === 'run' && P.rounds)) { const D = planDraft(o); P.intl = D.intl; P.mates = D.mates; if (P.status === 'draft') Object.assign(P, D); else if (!P.renNo) { P.wood = D.wood; P.renUnit = D.renUnit; P.ren = (P.renAsked || 0) + D.ren; P.renCost = Math.round(P.ren * D.renUnit); P.renAsked = P.renAsked || 0; planGap(P); } }
  for (const a of affState().open) if (a.kind === 'officePlan') { const x = AFFAIRS.officePlan.check()[0]; if (x) a.d = x.d; }
}
function migrateRenewal() {
  const o = housingOffice(); if (!o) return; let n = 0;
  for (const P of [o.plan, o.next]) if (P && P.ren === undefined && (P.status === 'draft' || P.status === 'run' && P.rounds)) { const D = planDraft(o); P.ren = D.ren; P.wood = D.wood; P.renUnit = D.renUnit; P.renCost = D.renCost; P.renAsked = P.renStarted = 0; if (P.status === 'run') n = Math.max(n, P.ren); }
  for (const a of affState().open) if (a.kind === 'officePlan') { const x = AFFAIRS.officePlan.check()[0]; if (x) a.d = x.d; }
  if (n) addLog(`Office du logement : les maisons en bois se refont en briques bourg par bourg, en société commune. Son programme en prend ${fmtP(n)} places.`);
}
function migrateShortHistory() {
  for (const p of state.projects) if (p.history && p.history.length > 8) p.history.length = 8;
  addLog('Sauvegardes : le jeu garde maintenant la partie seul au début de janvier, avril, juillet et octobre (menu Partie, « Parties et sauvegardes »).');
}
// Version 134 (28 décembre 2026) : la dotation de la Commission baisse d'année en année ; celle de l'année en cours ne change pas
function migrateEndowmentFade() {
  currentEndowment(); const y = gameDate().getUTCFullYear() + 1, R = endowmentRule(y); if (y > endowmentEnd()) return;
  addLog(`Dotation de la Commission : elle baisse maintenant chaque année, et s’arrête en ${endowmentEnd()}. En ${y} : ${R.base > 0 ? `une base de ${fmt(R.base)}, plus ` : ''}${fmtP(R.share * 100)} % du PIB, ${fmt(R.cap)} au plus. Celle de cette année ne change pas.`);
}
// Version 133 (28 décembre 2026) : les comptes des entreprises de travaux et des ateliers se tiennent à l'avancement ; les anciens étaient faux, l'exercice repart de ce jour
function migrateWorksBooks() {
  for (const x of worksHolders()) { delete x.years; x.fy = worksOpenFy(x); }
  if (worksHolders().length) addLog('Comptes des entreprises de travaux et des ateliers : ils comptent maintenant un chantier à son avancement, et séparent travaux, atelier et placements. Les anciens étaient faux : l’exercice repart d’aujourd’hui.');
}
// Version 132 (27 décembre 2026) : les licences disparaissent, la loi sur les importations les remplace ; une partie en cours garde ce qu'elle pouvait faire (concession permise, dérogations d'office)
function migrateImportLaw() {
  const F = (state.foundings || {}).commerce, C = state.council, old = 'commerce.imports'; if (F && F.choices) { delete F.choices.imports; F.choices.monopole = 'concession'; F.choices.derogations = 'office'; }
  delete state.licenses; for (const f in state.tradePolicy || {}) if (state.tradePolicy[f].regime === 'licence') delete state.tradePolicy[f].regime;
  if (C) { const ok = x => !(x.changes && old in x.changes); for (const L of [C.next && C.next.items, C.decrees, C.papers]) if (L) for (let i = L.length - 1; i >= 0; i--) if (!ok(L[i])) L.splice(i, 1); for (const k of Object.keys(C.asked || {})) if (k.startsWith(old)) delete C.asked[k]; if (Array.isArray(C.pledges)) C.pledges = C.pledges.filter(p => p.key !== old); }
  const J = state.justice; if (J) { J.trials = (J.trials || []).filter(t => t.kind !== 'licence'); if (J.verdict && J.verdict.kind === 'licence') J.verdict = null; }
  state.fxVersion = (state.fxVersion || 0) + 1;
  addLog('Loi sur les importations : elle remplace les licences, que plus personne ne demandait. Elle dit si la Société de distribution peut être confiée à un concessionnaire, et qui d’autre a le droit d’importer.');
}
// Version 131 (27 décembre 2026) : le registre des importateurs commence vide, toutes les dérogations sont accordées
function migrateImports() {
  state.derog = {}; state.impBook = null; impBook();
  addLog('Importations : elles restent un monopole d’État, tenu par la Société de distribution. Les autres importateurs ont chacun leur dérogation, que vous pouvez limiter ou retirer (Commerce, Importations). Ce que l’État commande lui-même est payé par le Trésor.');
}
// Version 130 (27 décembre 2026) : le programme de l'Office court d'août à juillet ; celui d'une partie en cours va jusqu'en juillet, au rythme d'avant
function migrateFinanceurs() {
  const o = housingOffice(); state.fins = {}; if (!o || !o.plan) return; const P = o.plan;
  if (P.status === 'draft') { o.next = P; delete o.plan; } else if (P.cal) { const end = P.cal.from + P.cal.n - 1; P.cal.n += ((PROG.cal.from - 1 - end % 12) % 12 + 12) % 12; }
  addLog('Office du logement : l’état des besoins se fait en janvier, le programme s’annonce en mars et court d’août à juillet ; chaque mois, un tour de table finance les chantiers de dans trois mois. Le programme en cours va jusqu’en juillet.');
}
function migrateParts() {
  for (const x of state.firms || []) for (const h of x.sh || []) if (h.since === undefined) h.since = state.day;
  addLog('Les parts des sociétés s’achètent désormais par un protocole, à partir de 5 %. À la fin d’une concession, l’État peut prolonger, vendre les droits ou entrer dans la société.');
}
function migrateNomsAteliers() {
  for (const a of state.ateliers || []) { const F = ATELIERS.founders.find(x => x.id === a.id); if (!F || a.name === F.name) continue; const old = a.name; a.name = F.name; const z = (state.centrales && state.centrales.sites || []).find(s => s.atelier === a.id); if (z) z.name = F.name; addLog(`${old} prend le nom de ${F.name}.`); }
}
function migrateSortesAmeliorations() {
  let n = 0;
  for (const f of state.facilities) for (const [k, a] of Object.entries(f.techs || {})) {
    if (!TECHS[k]) continue;
    a.kind = techKind(k); n++;
    if (a.kind !== 'tools') a.equip = 0;
    if (a.kind === 'machine') { a.machines = f.level || 1; a.machineDay = a.since ?? state.day; }
  }
  if (n) addLog(`Les améliorations adoptées prennent leur sorte (${fmtP(n)}) : machines des Ateliers (durée de vie, entretien en outils et planches), outils à main, ouvrages, procédés.`);
}
// 13 décembre 2026 : les Ateliers achètent eux-mêmes leurs matières à la bourse ; leurs matières en stock passent à leur site d'acheteur
function migrateAteliersBourse() {
  delete state.atelierWants;
  if (!state.ateliers) return;
  for (const a of state.ateliers) { const z = atelierSite(a); for (const g in a.mat || {}) if (a.mat[g] > 0) z.paid[g] = (z.paid[g] || 0) + a.mat[g]; a.mat = {}; }
  addLog('Les Ateliers et Chantiers achètent désormais leurs matières eux-mêmes à la bourse ; ce que personne ne vend, la Société de distribution l’importe.');
}
function migrateGrilleMachines() {
  for (const p of state.projects) {
    if (!(p.materials && p.materials.machines > 0) || p.status === 'done') continue;
    if ((state.orders || []).some(o => o.client === 'proj:' + p.id && o.product === 'machines')) continue; // les commandes en pièces déjà passées vont à leur terme
    p.materials.machines = Object.values(projectMachines(p)).reduce((t, n) => t + n, 0);
  }
  addLog('Grille des machines : chaque amélioration demande désormais une machine par niveau, fabriquée par les Ateliers et Chantiers.');
}
function migrateUnitesEntieres() {
  for (const c of activeContracts()) if (isWholeGood(c.good)) c.flowMonthly = Math.max(1, Math.round(c.flowMonthly));
  addLog('Les contrats de la bourse portent désormais des unités entières (sacs, caisses, têtes) ; une charrette à moitié pleine se paie entière.');
}
function migrateSansEau() {
  for (const p of state.projects) if (p.camp) delete p.camp.water;
  state.transports = state.transports.filter(o => o.good !== 'water');
  addLog('Les camps de chantier ne demandent plus d’eau : seuls les vivres leur sont livrés.');
}
// Ports modulaires (7 décembre 2026) : la vocation des ports (import, export, biens cochés) disparaît ; tout port importe et exporte
function migratePortsModulaires() {
  let n = 0;
  for (const P of allPorts()) { if (P.vocation || P.exportGoods) n++; delete P.vocation; delete P.exportGoods; }
  reassignLanding();
  addLog(`Ports : plus de vocation import ou export ; tout port importe et exporte selon ses quais et leurs équipements, et l’autorité portuaire bâtit un quai de plus quand le sien est saturé${n ? ` (${fmt(n)} réglage${n > 1 ? 's' : ''} de vocation retiré${n > 1 ? 's' : ''})` : ''}.`);
}
// Lot V4-L1 (suite) : les quais reçoivent leurs catégories (aucune au départ) et le registre des marchandises laissées au port
function migrateQuayCatsV4L1() {
  for (const P of allPorts()) setQuays(P, portQuays(P));
  state.portHold = {};
  addLog(`Ports : chaque quai peut être équipé pour une catégorie de biens (vrac, empilé, bois, liquides, sacs, caisses). Le déchargement est facturé au propriétaire de la cargaison au coût des dockers plus ${fmt(PORT_FEES.margin * 100)} % ; une marchandise laissée au port paie ${fmt(PORT_FEES.storagePerTWeek)} par tonne et par semaine après ${fmt(PORT_FEES.storageFreeWeeks)} semaines, et ${fmt(PORT_FEES.liquidateWeeks)} semaines plus tard elle est vendue à la Société à ${fmt(PORT_FEES.liquidateShare * 100)} % du prix, le produit revenant au port.`);
}
// Lot V4A-1b-chantiers (refait) : chaque chantier en cours (public, de district, privé) est son propre acheteur de la bourse, à son dépôt. La centrale d'achat public ne lui livre plus rien,
// les chantiers privés n'achètent plus chez les marchands. Ce qui est déjà au dépôt d'un chantier ou en route pour lui reste à lui et se paie à la consommation comme avant ; ses demandes
// reprennent à la bourse dès la semaine suivante (les sites des chantiers se créent d'eux-mêmes).
function migrateChantiersAutonomesV4A1b() {
  state.capTargets = (state.capTargets || []).filter(t => !t.build);
  const n = state.projects.filter(p => p.status === 'active' && p.type !== 'road').length;
  if (n) addLog(`Chantiers : ${fmt(n)} chantier${n > 1 ? 's' : ''} en cours devien${n > 1 ? 'nent' : 't'} acheteur${n > 1 ? 's' : ''} de la bourse, chacun avec son financement ; les chantiers privés n’achètent plus chez les marchands. Ce qui est déjà sur place ou en route reste au chantier.`);
}
// Lot V4-L1 (correction du 7 décembre 2026) : le quai sauvage revient. Un port que la migration 59 avait converti d'un ancien quai sauvage (son dépôt s'appelle « Quai sauvage … »
// ou « Plage de débarquement » rebaptisée) redevient un quai sauvage de 60 t ; un quai en bois bâti depuis reste en bois.
function migrateQuayStone() { // SAVE_VERSION 140 : la matière de chaque quai, retrouvée dans l'histoire des chantiers ; à défaut, du bois
  for (const P of allPorts()) { const d = depotById(P.depotId); if (!d) continue; P.mat = []; setQuays(P, portQuays(P)); const H = state.projects.filter(p => ['port', 'jetty'].includes(p.type) && p.status === 'done' && p.x === d.x && p.y === d.y).sort((a, b) => (a.endDay || 0) - (b.endDay || 0)), n = P.mat.length; H.slice(-n).forEach((p, i, L) => { if (p.type === 'port') P.mat[n - L.length + i] = 's'; }); }
  addLog('Ports : chaque quai a sa matière. Un quai sauvage ou en bois se refait en pierre ; un quai en pierre change de spécialisation, à la fiche de son port.');
}
function migrateWildQuaysV4L1() {
  const names = [];
  for (const P of allPorts()) {
    if (P.wild !== undefined) continue;
    const d = depotById(P.depotId), n = portQuays(P);
    P.wild = d && /^Quai sauvage/.test(d.name) && n >= 1 ? 1 : 0;
    setQuays(P, n);
    if (P.wild) names.push(d.name);
  }
  addLog(names.length ? `Ports : le quai sauvage revient (appontement de bois, 60 t par semaine, 2 dockers, ni équipement ni abri). ${names.join(', ')} ${names.length > 1 ? 'redeviennent des quais sauvages' : 'redevient un quai sauvage'} ; les quais en bois bâtis depuis restent en bois.` : 'Ports : le quai sauvage revient (appontement de bois, 60 t par semaine, 2 dockers, ni équipement ni abri) ; aucun de vos quais n’en était un.');
}
// Lot V4-B6 : tout échange de biens passe par la bourse. Les ranchs qui attendaient leur cheptel de départ le demandent à la bourse (la commande directe à la Société disparaît) ;
// ce que les chantiers avaient commandé « hors bourse » (state.lotWeek) n'existe plus.
function migrateToutParLaBourseV4B6() {
  delete state.lotWeek;
  let n = 0;
  for (const f of state.facilities) if (f.herdOrder && !f.herdOrder.arrived) { f.herdOrder.shipped = true; f.herdOrder.why = null; n++; }
  addLog(`Bourse : plus aucun échange de biens hors de la bourse (sauf la vente au détail des commerçants et le transport)${n ? ` ; ${n > 1 ? n + ' ranchs demandent' : 'un ranch demande'} leur cheptel de départ à la bourse` : ''}.`);
}
// Lot V4-T1 : le commerce terrestre passe par un poste juxtaposé et un accord de commerce par pays (Agba, Aarin, Miji) ; une partie dont l'avant-poste
// ouvrait déjà ces routes reçoit un poste juxtaposé de niveau 1 sur le dépôt de l'avant-poste, pour le pays qu'il regarde, et l'accord correspondant
function migratePostesV4T1() {
  state.posts = state.posts || {}; state.tradeAccords = state.tradeAccords || {};
  const d = state.border && depotById(state.border.depotId), k = d && borderCountryOf(d);
  if (!k || state.posts[k]) return;
  state.posts[k] = { depotId: d.id, level: 1, tWeek: 0, heads: 0, jam: 0 };
  state.tradeAccords[k] = state.tradeAccords[k] || { day: state.day };
  addLog(`Commerce terrestre : l’avant-poste ne tient plus que la frontière ; un poste juxtaposé et un accord de commerce avec ${BORDER_COUNTRIES[k].name} gardent sa route ouverte (les autres routes de terre demandent leur poste).`);
}
// Lot V4I-1, une seule fois : une recherche déjà adoptée garde sa pratique et compte son équipement comme déjà présent (payée avec les anciennes règles) ;
// une ferme qui a la charrue achète ses bœufs à la bourse comme un besoin ordinaire et garde +25 % tant qu'ils ne sont pas arrivés ; aucun bien n'est donné.
// Les recherches qui remplissent déjà les conditions du standard y entrent.
function migrateEquipV4I1() {
  let sites = 0, ploughs = 0;
  for (const f of state.facilities || []) for (const [k, a] of Object.entries(f.techs || {})) {
    if (!TECHS[k] || a.equip !== undefined) continue;
    a.equip = equipOf(k) * (f.level || 1); sites++;
    if (TECHS[k].equipGoods) { a.oxen = 0; a.fed = 1; a.ageDebt = 0; ploughs++; }
  }
  updateStandards();
  addLog(`Équipement des recherches (mise à jour) : ${fmtP(sites)} adoption${sites > 1 ? 's' : ''} déjà en place comptent leur équipement comme présent ; les sites s’y usent de ${fmt(RESEARCH.equipWearYear * 100)} % par an, et ${fmtP(ploughs)} ferme${ploughs > 1 ? 's' : ''} à charrue achète${ploughs > 1 ? 'nt' : ''} leurs bœufs à la bourse (+25 % d’ici là). Moderniser est désormais un chantier payé par le propriétaire, suivi de ${fmt(RESEARCH.practiceMonths)} mois d’adaptation.`);
}
// Version 90 (23 décembre 2026) : la confiance remplace la loyauté, l'épargne populaire tient ses comptes, le registre du Trésor commence
function migrateFinances2() {
  for (const id in state.loyalty || {}) state.loyalty[id] = clamp(LOYALTY.rest + (state.loyalty[id] - 70) * 0.6, 15, 90);
  state.bopYears = [];
  for (const r of ((state.audit || {}).rows || []).slice().reverse()) if (r.inK) {
    const y = dateOf(r.day - 8).getUTCFullYear(), L = state.bopYears; let x = L[0]; if (!x || x.y !== y) L.unshift(x = { y, inK: {}, outK: {}, inflow: 0, outflow: 0 });
    for (const s of ['inK', 'outK']) for (const k in r[s]) x[s][k] = (x[s][k] || 0) + r[s][k]; x.inflow += r.inflow; x.outflow += r.outflow;
  }
  addLog('Finances refaites : quatre budgets de plus se votent en octobre (entreprises publiques, recherche, réserve stratégique) ; l’épargne populaire a son bilan et son compte de résultat ; la confiance de chaque ministre remplace la loyauté. Le détail des recettes et des dépenses, mois par mois, commence aujourd’hui.');
}
// Version 91 (23 décembre 2026) : l'Institut des statistiques se sépare du ministère de l'Économie. Celui qui avait son bâtiment garde les deux :
// l'Institut s'installe dans les mêmes murs, embauche les qualifiés sans poste, et publie son premier relevé. La mémoire des mois repart de l'historique.
function migrateInstitute() {
  const hq = state.projects.find(p => p.type === 'hqEconomy' && p.status === 'done'); state.monthly = [];
  if (hq) hq.name = PROJECTS.hqEconomy.name;
  let rows = [], k = null; for (const r of state.history) { const d = dateOf(r.day), m = d.getUTCFullYear() * 12 + d.getUTCMonth(); if (k !== null && m !== k && rows.length) { const last = rows[rows.length - 1], c = (state.cpiHist || []).filter(x => x.day <= last.day + 7).pop(); state.monthly.push(monthRow(rows, last.day, c ? c.v : 1)); rows = []; } k = m; rows.push(r); }
  if ((hq || (state.hqGranted || []).includes('economy')) && !institute()) {
    const at = hq || capitalDepot() || portDepot(); state.offices.push({ type: 'statistics', x: at.x, y: at.y, hired: { T: 0, Q: 0 }, legacy: true });
    addLog('L’Institut des statistiques se sépare du ministère de l’Économie : quatre directions, son propre personnel (un technicien, des ouvriers qualifiés sans poste), un relevé par mois que toutes les pages lisent. S’il lui manque du monde, le relevé sort tous les trois mois.');
  }
}
// SAVE_VERSION 143 : le ministère des Mines entre dans l'Industrie (Charles, 28 décembre 2026) ; tout ce qui portait son nom passe à elle, ses chiffres s'ajoutent aux siens
function migrateMines() {
  const KEEP = new Set(['foundings', 'ministers', 'loyalty', 'graft', 'trustWhy', 'recNext', 'snap']), sum = (a, b) => { for (const k in b) { if (typeof b[k] === 'number') a[k] = (typeof a[k] === 'number' ? a[k] : 0) + b[k]; else if (b[k] && typeof b[k] === 'object') { if (!a[k] || typeof a[k] !== 'object') a[k] = b[k]; else sum(a[k], b[k]); } else if (a[k] === undefined) a[k] = b[k]; } return a; };
  const was = (state.foundings || {}).mines, boss = ((state.people || {}).ministers || {}).mines, kept = !!((state.foundings || {}).industry);
  const walk = (o, name) => {
    if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { if (o[i] === 'mines') o[i] = 'industry'; else if (o[i] && typeof o[i] === 'object') walk(o[i], name); } return; }
    if ('mines' in o) { const v = o.mines; delete o.mines; if (o.industry === undefined) o.industry = v; else if (!KEEP.has(name)) { if (typeof v === 'number') o.industry += v; else if (v && typeof v === 'object' && !Array.isArray(v) && o.industry && typeof o.industry === 'object') sum(o.industry, v); } }
    for (const k of Object.keys(o)) { const v = o[k]; if (k.startsWith('mines:')) { const z = 'industry' + k.slice(5); if (o[z] === undefined) o[z] = v; delete o[k]; } if (v === 'mines') o[k] = 'industry'; else if (v === 'hqMines') o[k] = 'hqIndustry'; else if (v && typeof v === 'object') walk(v, k); }
  };
  for (const k of Object.keys(state)) if (k !== 'cells' && state[k] && typeof state[k] === 'object') { if (k === 'foundings' || k === 'loyalty' || k === 'trustWhy' || k === 'recNext') walk(state[k], k); else walk(state[k], k); }
  if (was || boss) addLog(`Le ministère des Mines entre dans l’Industrie, avec ses carrières, ses mines et ses équipes de prospection.${boss && kept ? ` ${boss.name} rend son portefeuille.` : ''}`);
}
function migrateFar() { // SAVE_VERSION 142 : le marché lointain n'existe plus ; ce qui était signé avec lui, ses navires et ses prêts passent à Mashakiri
  const K = new Set(['country', 'partner', 'route', 'lender', 'arg']); let n = 0;
  const walk = o => { if (Array.isArray(o)) { for (const x of o) if (x && typeof x === 'object') walk(x); return; } for (const k in o) { const v = o[k]; if (v === 'far' && K.has(k)) { o[k] = 'mashakiri'; n++; } else if (v && typeof v === 'object') walk(v); } };
  for (const k in state) if (k !== 'history' && state[k] && typeof state[k] === 'object') walk(state[k]);
  for (const o of [state.relations, state.suppliers, state.marketFiles]) if (o) delete o.far;
  addLog(`Le marché lointain disparaît : au-delà des mers, on traite avec Mashakiri.${n ? ' Nos contrats, nos navires et nos prêts en cours passent chez elle, aux mêmes conditions.' : ''}`);
}
const SAVE_VERSION = 143; // à augmenter quand la forme de l'état change

function toast(msg) {
  ui.lastToast = msg;
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2000);
}

// Une partie chargée (fichier importé ou mémoire du navigateur) ne doit pas pouvoir injecter de HTML dans la page :
// le jeu n'enregistre jamais de chevrons dans ses textes, on les retire donc de toutes les chaînes.
function stripMarkup(o) {
  if (!o || typeof o !== 'object') return;
  for (const k in o) {
    const v = o[k];
    if (typeof v === 'string') { if (/[<>]/.test(v)) o[k] = v.replace(/[<>]/g, ''); }
    else if (v && typeof v === 'object') stripMarkup(v);
  }
}
// Une partie d'avant les vrais biens (25 décembre 2026) : une caisse de « biens de consommation » (20) devient 2,5 habits (8) ; les quantités montent, les prix à l'unité baissent, l'argent ne bouge pas
function migrateGoods() {
  const OLD = 'consumerGoods', K = 2.5, PRICE = ['cost', 'avg', 'price', 'ask', 'bid', 'lastPaid', 'unitCost', 'unitPrice', 'transportCost', 'lo', 'hi', 'askLo', 'bidHi', 'netHi', 'landed', 'reference', 'n'],
    KEEP = ['id', 'factor', 'revenue', 'salesG', 'paidCost', 'soldWk', 'delays', 'delayHist', 'flux', 'since', 'lead', 'delay', 'clearance', 'months', 'month', 'regularity', 'over', 'spread', 'coefs', 'late', 'paidMoney', 'project', 'facility', 'contract', 'order', 'buyerBourse', 'renewStart'],
    keep = k => KEEP.includes(k) || /Day$|^day$|V$|^site|^from$|^to$|^portId$|^forDepot$|depotId/.test(k);
  const num = (v, k) => PRICE.includes(k) ? v / K : keep(k) ? v : v * K, one = (v, k) => typeof v === 'number' ? num(v, k) : Array.isArray(v) ? keep(k) ? v : v.map(x => one(x, k)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([a, x]) => [a, keep(a) ? x : one(x, a)])) : v;
  const walk = (o, key) => {
    if (Array.isArray(o)) { o.forEach((x, i) => { if (typeof x === 'string') { if (x.includes(OLD)) o[i] = x.replace(OLD, 'clothes'); } else if (x && typeof x === 'object') walk(x, key); }); return; }
    if (OLD in o) { o.clothes = one(o[OLD], key); delete o[OLD]; }
    const mine = o.good === OLD || o.g === OLD, contract = mine && 'unitPrice' in o;
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string') { if (v.includes(OLD)) o[k] = v.replace(OLD, 'clothes'); }
      else if (mine && !(contract && k === 'paid')) { o[k] = one(v, k); if (['qty', 'total', 'delivered'].includes(k)) o[k] = Math.round(o[k]); }
      else if (v && typeof v === 'object') walk(v, k);
    }
  };
  walk(state, '');
  // Trois zones au marché : les marchands d'objets passent dans la leur, avec jusqu'à 10 places prises aux boutiques vides
  for (const m of Object.values(state.markets || {})) {
    const L = (state.merchants || []).filter(x => x.market === m.key); m.homes = m.homes || 0; m.homeQueue = (m.shopQueue || []).filter(x => x.specialty === 'goods'); m.shopQueue = (m.shopQueue || []).filter(x => x.specialty !== 'goods');
    for (const x of L) { x.homes = x.homes || 0; if (x.specialty === 'goods') { x.homes += x.shops || 0; m.homes += x.shops || 0; m.shops -= x.shops || 0; x.shops = 0; } }
    const free = Math.max(0, m.shops - L.reduce((t, x) => t + (x.shops || 0), 0)), k = Math.min(free, Math.max(0, 10 - m.homes)); m.homes += k; m.shops -= k;
  }
  addLog('Les « biens de consommation » n’existent plus : le pays achète et fabrique de vrais habits, de la poterie, des meubles et des appareils. Les anciennes caisses sont devenues des habits.');
}
function applyState(s) {
  if (!s || !Array.isArray(s.cells) || s.cells.length !== S * S || !s.landing) throw new Error('format');
  stripMarkup(s);
  if (s.version > SAVE_VERSION) throw new Error('version');
  const older = s.version !== SAVE_VERSION;
  const fromVersion = s.version || 0;
  state = s;
  state.version = SAVE_VERSION;
  if (fromVersion < 143) migrateMines(); // en tête : les reprises d'après ne connaissent plus que l'Industrie
  if (fromVersion < 105) migrateGoods(); // la fin des « biens de consommation », avant tout le reste
  if (older) setTimeout(() => toast('Partie d’une version antérieure : chargée, mais certains éléments récents peuvent manquer'), 2100);
  if (!state.snd) {
    const inKind = createDistribution();
    addLog(`Création de la ${DISTRIBUTION.name} : ${fmt(state.snd.capital)} de capital versé par le Trésor, et les stocks de l’État apportés (${fmt(inKind)}).`);
  }
  ensureMoneyState();
  state.districts = state.districts || [];
  migrateFinale(fromVersion);
  // Une partie d'avant la phase 2 garde ses ministères tels quels (bâtiments considérés comme existants)
  if (fromVersion < 17 && !state.hqGranted) state.hqGranted = [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)];
  if (fromVersion < 24) migrateFounding();
  migrateIndustryMines();
  migrateCommerceR2();
  migrateFinanceR3();
  migrateFarmsR2e();
  migrateLivestockR5();
  migrateDemographyR6();
  migrateForemenR6();
  migrateCapsR8();
  migrateReserveR8();
  migrateEndowmentR9a();
  if (fromVersion < 34) migrateHqHealthDefenseR9a();
  if (fromVersion < 35) migrateCartsR2f();
  if (fromVersion < 37) migrateAnchorageR2g();
  if (fromVersion < 38) migratePricesR10();
  if (fromVersion < 41) migrateEntOwnWorksR14b();
  if (fromVersion < 42) migrateGameUidBV41();
  if (!state.gameUid) migrateGameUidBV41(); // filet : un fichier sans identité en reçoit une
  migrateDefenseR13a();
  migrateDefenseR13b();
  migrateTechKeys();
  if (fromVersion < 124) migrateOffice();
  if (fromVersion < 125) migrateNomsEtCodes();
  if (fromVersion < 126) migrateOfficeObligations();
  if (fromVersion < 127) migrateParts();
  if (fromVersion < 128) migrateComptes();
  if (fromVersion < 129) migrateMachines();
  if (fromVersion < 130) migrateFinanceurs();
  if (fromVersion < 131) migrateImports();
  if (fromVersion < 132) migrateImportLaw();
  if (fromVersion < 133) migrateWorksBooks();
  if (fromVersion < 134) migrateEndowmentFade();
  if (fromVersion < 137) migrateRenewalOpen();
  if (fromVersion < 136) migrateRenewal();
  if (fromVersion < 135) migrateShortHistory();
  migrateFoundingChoices();
  migrateResearchPrograms();
  migrateMixedStaffing();
  migrateBuildings();
  migrateFishing();
  if (fromVersion < 44) migrateDistrictsA1(); // lot A1 : caisse et historique de chaque district, taux de l'impôt du district
  if (fromVersion < 46) migrateDistrictsA2(); // lot A2 : budget, emprunts et bilans des districts, dotations dues
  if (fromVersion < 47) migrateDistrictsB(); // lot B : services des districts, impôt sur la population enregistrée
  if (fromVersion < 49) migrateDistrictsBV411(); // lot BV4-11 : les districts reçoivent les services de l'État sur leur territoire, bâtissent leurs bourgs
  if (fromVersion < 50) migrateDistrictsC(); // lot C : cadastre des districts, impôt foncier
  if (fromVersion < 51) migrateDistrictsD(); // lot D : pistes en bon état, entretien des voies, pistes du district
  if (fromVersion < 53) migrateCentralesV4A1c(); // lot V4A-1c : les centrales de la bourse
  if (fromVersion < 54) addLog('Bourse : chaque vendeur et chaque acheteur fixe désormais son prix (±1 % par semaine selon ce que la bourse lui a pris), et le prix d’un bien échangé à la bourse est la moyenne de ses contrats du mois.'); // lot V4A-1p
  if (fromVersion < 55) migrateWarehouseOwnersV4E(); // lot V4E : le propriétaire de chaque entrepôt
  if (fromVersion < 56) migrateImportsV4E2(); // lot V4E-2 : importations de la Société sur le spread, réserve sur le spread, entrepôt de la centrale d'export
  if (fromVersion < 52) migrateBourseV4A1a(); // lot V4A-1a : une bourse par district, le stock invendu réparti entre les établissements
  if (fromVersion < 45) migrateImmigrationBV47(); // lot BV4-7 : un canal par pays
  if (fromVersion < 48) migrateRecsDedupBV48(); // lot BV4-8 : une recommandation par sujet
  if (fromVersion < 43) migrateParapheurBV44(); // lot BV4-4 : dossiers, licences, offres et recommandations en cours entrent au parapheur
  if (fromVersion < 57) migrateVilleV4CV(); // lot V4-CV : les centrales d'achat de ville (la dernière : elle lit les marchés)
  if (fromVersion < 58) migrateChantiersV4A1b(); // lot V4A-1b-chantiers : les chantiers demandent à la bourse
  if (fromVersion < 59) migrateQuaysV4L1(); // lot V4-L1 : les ports par quais
  if (fromVersion < 60) migrateQuayCatsV4L1(); // lot V4-L1 : catégories de quais, droits de stationnement
  if (fromVersion < 62) migrateWildQuaysV4L1(); // lot V4-L1 (correction) : le quai sauvage revient
  if (fromVersion < 63) migrateToutParLaBourseV4B6(); // lot V4-B6
  if (fromVersion < 64) migratePostesV4T1(); // lot V4-T1
  if (fromVersion < 65) migrateEquipV4I1(); // lot V4I-1 : l'équipement des recherches déjà adoptées
  if (fromVersion < 67) migrateSansEau(); // plus d'eau dans les camps
  if (fromVersion < 68) migrateUnitesEntieres(); // contrats en unités entières
  if (fromVersion < 69) migrateGrilleMachines(); // une machine par niveau
  if (fromVersion < 70) migrateAteliersBourse(); // les Ateliers achètent leurs matières à la bourse
  if (fromVersion < 71) migrateSortesAmeliorations(); // machines, outils à main, ouvrages, procédés
  if (fromVersion < 72) migrateNomsAteliers();
  if (fromVersion < 73) migrateParcsCharrettes(); // le parc à charrettes devient un bâtiment
  if (fromVersion < 74) migrateAchatsSociteCharrettes(); // la Société des charrettes achète elle-même ses carrosses et ses bœufs // les Ateliers prennent le mot « atelier » dans la langue de leur fondateur
  if (fromVersion < 76) addLog('Les compagnies de transport achètent elles-mêmes leurs fournitures (vivres des bœufs, charbon, entretien de la voie, planches des chalands) ; locomotives, wagons et chalands importés viennent par navire.');
  if (fromVersion < 75) { state.snt && (state.snt.walking = state.snt.walking || []); state.sntWants = {}; addLog('Les charrettes vont à pied : du parc à leur entrepôt, et d’un entrepôt à l’autre ; la Société dresse au parc le plus proche ; un Atelier peut bâtir un parc pour lui vendre des charrettes dressées.'); }
  if (fromVersion < 77) migrateNomsDeLieux(); // les cases habitées ou bâties reçoivent un nom de lieu ; entrepôts et sociétés le prennent
  if (fromVersion < 81) migrateInspection(); // inspection générale : la corruption part de zéro
  if (fromVersion < 80) migrateJustice(); // justice : le préfet juge, un tribunal peut se bâtir
  if (fromVersion < 82) migrateTwoCourts(); // justices de paix, inspection du travail par district (après la justice et l'inspection)
  if (fromVersion < 93) migrateFilieres(); // la prospection par région, le personnel des ministères
  if (fromVersion < 98) migrateDistrictsE(); // chaque chef fixe son taux, une priorité par district, les bureaux commandés en double annulés
  if (fromVersion < 98 && state.wageIndex) migrateWages98();
  if (fromVersion < 108) migrateFondsDepart(); // la dotation de la Commission, et les deux curseurs de Visiwani
  if (fromVersion < 107) migrateUrban(); // les services de la ville
  if (fromVersion < 106) migrateWorld(); // la vie des pays voisins et les prix du dehors
  if (fromVersion < 104) migrateOrdre(); // police, gendarmerie, armée de terre et loi sur l'armée
  if (fromVersion < 103) migrateNiveau(); // le niveau de vie, et deux travailleurs par famille
  if (fromVersion < 102) migratePostes(); // nos postes à l'étranger
  if (fromVersion < 101) migrateHealth(); // les malades par cause, la quinine, les hôpitaux
  if (fromVersion < 100) momentsMonth(); // les grands moments d'une case : ce qui a une date dans la partie
  if (fromVersion < 99) { if (state.defense) initDefenseR13b(); if (state.pool) state.pool.call = 0; if (state.atelierPriority) state.atelierUntil = state.day + ATELIERS.orderDays; addLog('La Défense n’a plus de parapheur à elle : le plafond se demande au Gouverneur, les commandants se choisissent aux Ressources humaines militaires. L’Épargne populaire lance un appel à projets chaque année.'); }
  if (fromVersion < 95) migrateGroups(); // les patrons et leurs groupes
  if (fromVersion < 97) migrateLaborMarket(); // les salaires se fixent sur le marché du travail
  if (fromVersion < 96) migrateBooks(); // les livres de caisse, et les équipes des programmes de recherche
  if (fromVersion < 94) migrateGisements(); // les gisements en tonnes, les concessions, plusieurs missions
  if (fromVersion < 92) migrateParticipations(); // un seul prélèvement, la Bourse à part
  if (fromVersion < 91) { migrateInstitute(); const A = state.parapheur && state.parapheur.aff; if (A && A.open) A.open = A.open.filter(a => a.kind !== 'extra' || BUDGET_LINES[(a.key || '').split(':')[2]]); } // une rallonge d'avant les budgets par ligne ne désigne plus rien
  if (fromVersion < 90) migrateFinances2();
  if (fromVersion < 89) migrateProgrammes();
  if (fromVersion < 88) migrateSession(); // la session budgétaire remplace les curseurs
  if (fromVersion < 87) migratePool(); // l'épargne commune garde une réserve ; l'État lève l'argent des chantiers par des levées
  if (fromVersion < 86) migrateTutor(); // la Commission rend un avis chaque année
  if (fromVersion < 85) migrateSchool(); // l'école remplace la formation en six mois
  if (fromVersion < 84) migrateHouses(); // maisons de commerce étrangères
  if (fromVersion < 83) migrateRefugees(); // office des étrangers, camps ; les réfugiés déjà là sont installés
  if (fromVersion < 79) migrateAffaires(); // le parapheur par sujets : camps gardés, affaires au lieu des alertes et des recommandations
  if (fromVersion < 78) migrateCouncil(); // conseil local : les choix fondateurs deviennent des lois
  if (state.endowFrom) { delete state.endowFrom; addLog(`Dotation de la Commission : elle ne baisse plus d’année en année. C’est une base de ${fmt(ENDOWMENT.base)}, plus ${fmt(ENDOWMENT.gdpShare * 100)} % du PIB de l’année d’avant.`); } // parties chargées le matin du 25 décembre 2026
  if (fromVersion < 110) { for (const c of ['baraka', 'ugwu']) state.relations[c] = state.relations[c] ?? DIPLOMACY.relationStart; addLog('Deux pays de plus au dehors : Baraka, sur la côte ouest, vend son grain et son poisson salé ; Ugwu, sur la côte est, son bois scié et son minerai. Leurs routes sont ouvertes par la mer.'); }
  if (fromVersion < 109) migrateTresor(); // les cinq comptes du Trésor, une fois tout le reste en place
  if (fromVersion < 66) migratePortsModulaires(); // ports modulaires : plus de vocation
  if (fromVersion < 61) migrateChantiersAutonomesV4A1b(); // lot V4A-1b-chantiers (refait) : les chantiers achètent eux-mêmes à la bourse
  if (fromVersion < 111) migrateMandate(); // le calendrier de la Commission, une demande à la fois (après la justice, les postes et l'Institut)
  if (fromVersion < 113) { // l'école et le tribunal ne tiennent plus lieu de ministère : ceux qui sont déjà fondés le restent, sans rien perdre
    const F = state.foundings || {}, L = ['school', 'justice'].filter(id => F[id]); state.hqGranted = [...new Set([...(state.hqGranted || []), ...L])];
    addLog(`Ministères : une école ou un tribunal n’en tient plus lieu. L’Instruction publique et la Justice ont leur propre bureau à bâtir${L.length ? ` (${L.map(bureauName).join(' et ')} : déjà en place, rien ne change)` : ''}. Une ville peut avoir plusieurs écoles.`);
  }
  if (fromVersion < 121) migrateWaters();
  if (fromVersion < 123) { migrateGoals(); for (const [, e] of plHolders()) if (e.pl) e.pl.stockStart = plStockValue(e); } // une cible par produit ; le stock se compte au plus bas du coût et du marché
  if (fromVersion < 122) addLog('La chaux arrive : ce qui se bâtit en briques en demande maintenant, une tonne et demie pour 8 000 briques. Un four à chaux la fait avec du calcaire et du bois ; la recherche ouvrira la cimenterie.');
  if (fromVersion < 120) migrateEngCountries();
  if (fromVersion < 119) { state.blocs = []; state.incents = {}; addLog('Économie : une page Filières montre chaque chaîne et ses maillons manquants. L’État peut encourager un métier, ou mettre un lot en concession avec un cahier des charges.'); }
  if (fromVersion < 118) migrateEng(); // travaux, équipement, clé en main
  if (fromVersion < 117) { state.relations.mashakiri = state.relations.mashakiri ?? DIPLOMACY.relationStart; addLog('Un pays de plus au dehors : Mashakiri, puissance financière d’outre-mer. Elle vend des outils, des meubles, du fer et des appareils, achète des vivres, et prête. Bahari n’aime pas ceux qui prennent son argent.'); }
  if (fromVersion < 116) migrateWorksCapital(); // l'argent des entreprises de travaux : bons, obligations, parts, sociétés communes
  if (fromVersion < 115) migrateTenders(); // au-dessus de 5 000, tout passe par un appel d'offres ; le registre des marchés
  if (fromVersion < 114) { // les familles de biens se séparent : chacune garde la douane et le régime de celle d'où elle vient
    const P = state.tradePolicy || {}; for (const [f, from] of [['livestock', ['food']], ['foodEnd', ['food', 'salt']], ['crops', ['consumer']], ['foodMid', ['oil', 'salt']]]) { const o = from.find(k => P[k]); if (o && !P[f]) P[f] = { ...P[o] }; }
    delete P.oil; delete P.salt; if (state.tradePolicy) state.policyMonth = {};
    addLog('Douane et politique commerciale : les vivres, l’élevage, les cultures pour l’industrie, les aliments intermédiaires et les aliments finis ont chacun leur ligne. Une hausse sur l’une ne touche plus les autres.');
  }
  if (fromVersion < 142) migrateFar();
  if (fromVersion < 141) { // 28 décembre 2026 : les biens promis à l'étranger que le pays ne produit pas sortent de la demande déjà relevée
    for (const c of state.contracts) if (c.endDay > state.day && state.spread && state.spread[c.good] && localOutput(c.good) * WEEKS_PER_MONTH < c.monthly) state.spread[c.good] = { hist: [], over: 0, spread: null };
    addLog('Société de distribution : elle n’importe plus pour servir nos contrats de vente. Les vivres et les outils passent d’abord, et un stock qui dort se solde.');
  }
  if (fromVersion < 140) migrateQuayStone();
  if (fromVersion < 139) migrateDebtLaw();
  if (fromVersion < 138) migrateEnvelopes(); // en dernier : il lit les ministères et les comptes
  applyStandards(); // lot V4I-1 : la fiche des bâtiments de la partie chargée (recherches du standard)
  hover = selected = null;
  ui.project = null;
  bdReset();
  afterMapChange();
  cloudOnGameLoaded();
  render();
}

// Changement d'unité d'un bien : les quantités sont multipliées, les prix unitaires divisés
function convertFoodUnits(K) {
  const q = (o, g) => { if (o && typeof o[g] === 'number' && K[g]) o[g] *= K[g]; };
  const each = (o, f) => { if (o) for (const g in K) f(o, g); };
  for (const d of state.depots) { each(d.stock, q); each(d.reserve, q); d.hist = []; }
  each(state.snd.stock, q); for (const g in K) if (state.snd.avg[g]) state.snd.avg[g] /= K[g];
  for (const e of Object.values(state.enterprises)) each(e.unsold, q);
  for (const x of state.firms || []) each(x.unsold, q);
  if (state.market) each(state.market.stock, q);
  for (const s of [...state.ships, ...(state.transports || []), ...(state.inTransit || [])]) if (K[s.good]) { s.qty *= K[s.good]; if (s.unitCost) s.unitCost /= K[s.good]; }
  for (const c of state.contracts) if (K[c.good]) { const k = K[c.good]; for (const f of ['monthly', 'monthDelivered', 'total', 'lastQty']) if (c[f]) c[f] *= k; c.price /= k; c.weeks = []; if (c.lastMonth) { c.lastMonth.required *= k; c.lastMonth.delivered *= k; } }
  for (const o of state.offers) if (K[o.good]) { const k = K[o.good]; if (o.monthly) o.monthly *= k; if (o.price) o.price /= k; o.known = {}; }
  for (const a of state.agreements || []) for (const l of a.lines) if (K[l.good]) { const k = K[l.good]; if (l.monthly) l.monthly *= k; if (l.price) l.price /= k; if (l.lastMonth) l.lastMonth *= k; }
  for (const l of state.licenses || []) if (K[l.good]) for (const f of ['qty', 'granted', 'toShip']) if (l[f]) l[f] *= K[l.good];
  for (const l of state.loans || []) { const G = l.guarantee || {}; if (K[G.good]) { if (G.monthly) G.monthly *= K[G.good]; if (G.price) G.price /= K[G.good]; } }
  if (state.trade) { each(state.trade.imports, q); each(state.trade.exports, q); }
  for (const g in K) if (state.sales) delete state.sales[g];
  state.goodsHist = []; state.gw = {}; state.exportFeed = {};
}
