'use strict';
// Rasi – finances : couverture et population, flux de monnaie, plafond des Travaux publics, chantiers suspendus,
// robinet des entreprises publiques, dette, impôts, solde et audit de la monnaie.


// Couverture : pleine dans un rayon, puis décroissante jusqu'à zéro ; meilleure valeur retenue
// Portée d'un bureau sur une case, de 0 à 1 (pleine jusqu'à fullKm, nulle à zeroKm ; une route porte l'administration plus loin)
const officeReach = (full, zero, o, c, roadKm = 0) => {
  const d = Math.max(0, Math.hypot(c.x - o.x, c.y - o.y) * MAP.cellKm - (c.road ? roadKm : 0));
  return d <= full ? 1 : d >= zero ? 0 : 1 - (d - full) / (zero - full);
};
// Lot B : la capacité des postes. Chaque poste (police, préfecture, dispensaire : `capacity` habitants) répartit sa capacité entre les cases
// qu'il atteint, au prorata de leur population pondérée par sa portée ; le facteur d'une case = min(1, capacité reçue ÷ population), 1 pour une case vide.
function capacityFactor(list, reachOf) {
  const cells = state.cells.filter(c => isLandCell(c) && c.pop > 0), recv = new Map();
  for (const o of list) {
    const w = cells.map(c => reachOf(o, c) * c.pop), tot = w.reduce((a, b) => a + b, 0), cap = OFFICE_TYPES[o.type].capacity;
    if (tot > 0) cells.forEach((c, i) => { if (w[i] > 0) recv.set(c, (recv.get(c) || 0) + cap * w[i] / tot); });
  }
  return c => c.pop > 0 ? Math.min(1, (recv.get(c) || 0) / c.pop) : 1;
}
// Portée d'un poste à capacité (police, préfecture, dispensaire) sur une case : celle de son type
const capacityReach = (o, c) => o.type === 'dispensary' ? officeReach(HEALTH.fullKm, HEALTH.zeroKm, o, c)
  : officeReach(OFFICE_TYPES[o.type].fullKm * fxM('coverage'), OFFICE_TYPES[o.type].zeroKm * fxM('coverage'), o, c, ROAD.coverageKm);
const officeWorks = o => !o.district || districtOfficeFactor(o) > 0; // un bureau de district fermé n'a ni capacité ni portée
function computeCoverage() {
  const reach = fxM('coverage'); // portée de l'administration selon les choix fondateurs du Gouverneur
  const eff = o => o.district ? districtOfficeFactor(o) : funded(OFFICE_TYPES[o.type].ministry) * staffed(OFFICE_TYPES[o.type].ministry); // lot B : un bureau de district a son facteur propre
  const police = state.offices.filter(o => OFFICE_TYPES[o.type].capacity && !OFFICE_TYPES[o.type].noCoverage && officeWorks(o));
  const policeCap = capacityFactor(police, capacityReach);
  const doctors = state.offices.filter(o => o.type === 'dispensary' && officeWorks(o));
  const healthCap = capacityFactor(doctors, capacityReach);
  for (const c of state.cells) {
    let best = 0;
    if (isLandCell(c)) {
      for (const o of state.offices) {
        const t = OFFICE_TYPES[o.type];
        if (t.noCoverage) continue;
        const v = officeReach(t.fullKm * reach, t.zeroKm * reach, o, c, ROAD.coverageKm) * eff(o) * (t.capacity ? policeCap(c) : 1); // la police et la préfecture : × le facteur de capacité de la case
        best = Math.max(best, v);
      }
      best = Math.max(best, gendCover(c)); // hors des districts, la gendarmerie
    }
    c.coverage = best;
    // Soins : les dispensaires, pleins à 5 km, rien au-delà de 10 km (le budget et les postes de la Santé), × le facteur de capacité de la case
    let h = 0;
    if (isLandCell(c)) for (const o of state.offices.filter(x => x.type === 'dispensary')) {
      h = Math.max(h, officeReach(HEALTH.fullKm, HEALTH.zeroKm, o, c) * (o.district ? districtOfficeFactor(o) : funded('health') * staffed('health') * ((state.dispensarySoap ?? 1) ? 1 : 0.5)));
    }
    c.health = h * healthCap(c);
  }
  justiceCover(); // où l'on juge (sim_justice.js)
}

const totalPopulation = () => state.cells.reduce((s, c) => s + c.pop, 0);
const gameDate = () => dateOf(state.day);

function coverageShare() {
  let land = 0, admin = 0;
  for (const c of state.cells) if (isLandCell(c)) { land++; if (c.coverage > 0.5) admin++; }
  return land ? admin / land : 0;
}

// PIB d'une année civile close, d'après l'historique hebdomadaire (annualisé si l'année est incomplète)
function gdpOfYear(year) {
  const H = state.history.filter(r => r.gdp !== undefined && yearOfRecord(r) === year);
  if (!H.length) return gdpYear();
  const t = H.reduce((s, r) => s + r.gdp, 0);
  return H.length >= WEEKS_PER_YEAR ? t : t / H.length * WEEKS_PER_YEAR;
}
// Dotation de base d'une année (sans le choix fondateur) : fixée au 1er janvier, d'après le PIB de l'année d'avant
function endowmentRule(year) { const E = ENDOWMENT, n = Math.max(0, year - E.fadeFrom + 1); return { base: Math.max(0, E.base - E.baseStep * (year - START.year)), share: Math.max(0, E.gdpShare - E.shareStep * n), cap: Math.max(0, E.annualCap - E.capStep * n) }; }
const endowmentBaseFor = (year, gdp) => { const R = endowmentRule(year); return R.base + (year <= START.year ? 0 : Math.min(R.cap, Math.max(0, gdp) * R.share)); };
const endowmentEnd = () => { let y = START.year; while (endowmentBaseFor(y, 1e12) > 0) y++; return y; }; // la première année sans dotation
function currentEndowment() {
  const year = gameDate().getUTCFullYear();
  if (!state.endowBase || state.endowBase.year !== year) state.endowBase = { year, amount: endowmentBaseFor(year, year <= START.year ? 0 : gdpOfYear(year - 1)) };
  return state.endowBase.amount * fxM('endowment') * tutorFactor(year); // l'avis de la Commission (sim_commission.js) ; rapport à la tutelle (choix fondateur du Gouverneur)
}
// Dotation prévue pour une année à venir : le PIB des 12 derniers mois tient lieu de PIB de l'année d'avant
const endowmentForecast = year => year === gameDate().getUTCFullYear() ? currentEndowment() : endowmentBaseFor(year, gdpYear()) * fxM('endowment') * tutorFactor(year);
// Flux de la semaine en cours (douane, quai, dividendes, ventes de l'État, or…)
const flow = (k, v) => { state.wk[k] = (state.wk[k] || 0) + v; };
// Un paiement reçu par les ménages (salaires, bénéfices, ventes des indépendants), noté pour le PIB par les revenus
const toHH = (kind, v, tag = kind) => { state.purse[kind] += v; flow('hh_' + tag, v); };
// Bilan d'un bien dans la semaine : production, consommations, échanges (pour le Bilan par bien de l'Économie)
const gflow = (g, k, v) => { if (!(v > 0)) return; const x = state.gw[g] = state.gw[g] || {}; x[k] = (x[k] || 0) + v; };
const opexConsumed = id => opexNeed(id) * funded(id);
// Personnel de chantier des Travaux publics : les ouvriers du corps (N et Q) appelés par un chantier, et les techniciens de
// chantier T (permanents) ; payé sur le budget des Travaux publics, mais compté en dépense d'investissement, jamais au
// fonctionnement. Les salaires du travail fait sont imputés au projet ; le reste (techniciens, ouvriers d'un chantier qui
// attend ses matériaux) aux Travaux publics. Les inscrits du corps sans chantier ne sont pas payés.
// Salaire d'un ouvrier du corps : les prestations en travail (choix fondateur des Travaux publics) paient moins les N
const corpsWage = q => WAGES[q] * (q === 'N' ? fxM('corpsNWage') : 1) * (1 + fxA('worksMargin'));
// Productivité des chantiers publics : l'efficacité des Travaux publics et le mode d'exécution choisi à leur fondation
const worksProd = () => efficiency('works') * fxM('worksProd');
const worksStaffNeed = () => opexNeed('works') > 0 ? Object.keys(state.corps).reduce((s, q) => s + corpsPayroll(q) * corpsWage(q), 0) + worksTechsKept() * WAGES.T : 0;
const worksStaffPaid = () => worksStaffNeed() * funded('works');   // par mois
// Fonctionnement réel d'un ministère (par mois) : ce qu'il consomme, hors personnel de chantier
const opexRunning = id => Math.max(0, opexConsumed(id) - (id === 'works' ? worksStaffPaid() : 0));
// Effet du financement : 1 si tout est payé, jusqu'au plancher du ministère sinon
// Postes vacants : un ministère à moitié pourvu travaille à moitié
const efficiency = id => { const o = MINISTRY_OPEX[id]; return o ? (o.floor + (1 - o.floor) * funded(id)) * staffed(id) : 1; };
const totalCarts = () => state.depots.reduce((s, d) => s + (d.carts || 0), 0);
// Charrettes en service : d'un entrepôt, ou de tout le pays ; le budget et les postes du Commerce font rouler les charretiers
const cartsInService = w => w ? Math.floor((w.carts || 0) + 1e-9) : warehouses().reduce((s, x) => s + cartsInService(x), 0);
// Ce que l'État peut engager. Une dépense courante (mission, fonctionnement) peut passer à crédit de trésorerie ;
// une dépense en capital (chantier, matériaux, prospection, dossier d'équipement, recapitalisation) ne se finance que par
// la trésorerie : ce que les recettes, les levées et les prêts étrangers y ont mis. Pas de court pour du long.
const spendable = () => { const T = tresSync(); return state.treasury - T.reserve - Math.max(0, T.B.imprevu) - state.pendingImports - state.pendingOther + shortRoom(); }; // ni la réserve d'un mois, ni l'imprévu (sim_tresor.js)
const spendableCapital = () => Math.min(tresCash('invest'), state.treasury) - state.pendingImports - state.pendingOther - (state.heldWorks || 0); // le compte Investissement, et lui seul ; l'épargne commune ne paie plus un chantier toute seule : il faut une levée (sim_epargne.js)
const NO_MONEY = 'Trésorerie et crédit épuisés : l’épargne privée ne peut plus rien prêter.';
const NO_CAPITAL = 'Dépense en capital impossible : le compte Investissement du Trésor ne suffit pas. Il faut un virement d’un autre compte, une levée ou un prêt d’un pays (mission « crédit »).';
const debtInterestWeek = () => state.debt.bonds.reduce((s, b) => s + b.principal * b.rate / WEEKS_PER_YEAR, 0);

// Comptes récurrents d'une semaine (montants hebdomadaires = mensuels ÷ 4,33), hors dépenses ponctuelles
// Recettes propres : impôt (sur les salaires et bénéfices privés des cases administrées), douane, quai, droits de sortie,
// dividendes des entreprises publiques, charroi des charrettes de l'État, cessions de stocks aux entreprises.
// Pendant la semaine, on prend les montants de la semaine écoulée (ou une estimation en tout début de partie).
// F : flux de la semaine (state.wk au paiement) ; par défaut ceux de la semaine écoulée, pour les prévisions
function weeklyAccounts(F = state.lastWk || {}, actual = false) {
  const tax = state.hh ? state.hh.tax : householdEstimate().tax;
  // Droit de quai : seul celui des commerçants est une recette (l'État ne se paie pas son propre quai)
  const customs = F.customs || 0, quay = (F.quay || 0) - (F.quayState || 0), exportDuty = F.exportDuty || 0;
  // Dividendes : versés une fois par mois (lissés dans les prévisions)
  const dividends = actual ? F.dividends || 0 : (state.lastDividends || 0) / WEEKS_PER_MONTH;
  const cartage = F.cartage || 0, stateSales = F.stateSales || 0;
  const corporateTax = actual ? F.corporateTax || 0 : (state.lastCorporateTax || 0) / WEEKS_PER_MONTH;
  const endowment = currentEndowment() / WEEKS_PER_YEAR + refugeeAidMonth() / WEEKS_PER_MONTH; // et l'aide de la Commission aux réfugiés enregistrés
  // Le personnel de chantier (corps et techniciens) est payé sur le budget des Travaux publics mais compté en capital :
  // la part à l'œuvre est imputée aux chantiers (salaires des chantiers), le reste attend entre deux chantiers
  const works = Math.max(state.weekWages, worksStaffPaid() / WEEKS_PER_MONTH);
  const opex = Math.max(0, Object.keys(MINISTRY_OPEX).reduce((s, id) => s + opexConsumed(id), 0) / WEEKS_PER_MONTH - works);
  const interest = debtInterestWeek();
  // Pénalités commerciales et mensualités des prêts bilatéraux : charges courantes, payées une fois par mois (lissées en prévision)
  const penalties = actual ? F.penalties || 0 : (state.lastPenalties || 0) / WEEKS_PER_MONTH;
  const loanPaid = actual ? F.loanPaid || 0 : loanDueMonth() / WEEKS_PER_MONTH;
  const guarantee = F.guaranteeSeized || 0; // part de la douane saisie par un prêteur
  const dividendTax = F.dividendTax && actual ? F.dividendTax : 0; // impôt sur le dividende de l'épargne, une fois par an
  const own = dividendTax + tax + customs + quay + exportDuty + dividends + cartage + stateSales + corporateTax - guarantee;
  const customsLost = F.customsLost || 0; // lot R13a : droits non perçus faute d'agents des Douanes (information : hors des recettes)
  return { tax, customs, customsLost, quay, exportDuty, dividends, cartage, stateSales, corporateTax, dividendTax, guarantee, own, endowment, opex, works, interest, penalties, loanPaid,
           net: own + endowment - opex - works - interest - penalties - loanPaid };
}

// Solde courant (par mois) : recettes moins dépenses de fonctionnement (OPEX et intérêts)
const currentBalance = () => { const a = weeklyAccounts(); return (a.own + a.endowment - a.opex - a.interest - a.penalties - a.loanPaid) * WEEKS_PER_MONTH; };
// Dépenses en capital des quatre dernières semaines, par mois : chantiers, achats de matériaux, importations, missions et dossiers, capital et avances
// Les avances de trésorerie reviennent en quelques semaines : seul leur solde compte (un relevé d'avant le 23 décembre 2026 se corrige par la caisse)
const capexOf = r => r.adv !== undefined ? r.capex : Math.min(r.capex, Math.max(0, (r.own || 0) + (r.endow || 0) - (r.recurring || 0) - (r.net || 0)));
function capexMonth() {
  const h = state.history.slice(-4).filter(r => r.capex !== undefined);
  return h.length ? h.reduce((t, r) => t + capexOf(r), 0) / h.length * WEEKS_PER_MONTH : 0;
}
// Besoin de financement total (par mois) : le solde courant moins les dépenses en capital
const financingNeed = () => currentBalance() - capexMonth();
// Autonomie (mois) : jusqu'au jour où la projection sur cinq ans vide la caisse ; une seule définition pour tout le jeu
const autonomyMonths = () => { const P = budgetProjection(); return P.dry === null ? Infinity : Math.max(0, P.dry - state.day) / 30.44; };
const autonomyText = m => m === Infinity ? 'plus de 5 ans' : m < 24 ? `${fmtP(m)} mois` : `${fmtP(m / 12)} ans`;
const monthlyBalance = financingNeed;
// Flux de trésorerie réel des quatre dernières semaines (emprunts compris), et ce qui a été emprunté
function cashFlow4w() {
  const h = state.history;
  const back = h.length >= 5 ? h[h.length - 5].treasury : START.treasury;
  return { flow: state.treasury - back, borrowed: h.slice(-4).reduce((t, r) => t + (r.borrowed || 0), 0) };
}

// Dépenses récurrentes mensuelles moyennes de l'État (13 dernières semaines) : les dépenses en capital n'y entrent pas
function monthlyExpenses() {
  const h = state.history.slice(-13).filter(r => r.expenses !== undefined);
  const recurring = r => r.recurring ?? r.expenses;
  if (!h.length) { const a = weeklyAccounts(); return (a.opex + a.interest) * WEEKS_PER_MONTH; }
  return h.reduce((s, r) => s + recurring(r), 0) / h.length * WEEKS_PER_MONTH;
}

// Règle d'emprunt (choix fondateur des Finances) : seuil d'ouverture du marché des obligations, taux des obligations
const debtOpenMonths = () => fxS('reserveMonths', DEBT.reserveMonths);
const bondRate = () => DEBT.ratePerYear + fxA('bondRate');
// Plafonds des taux réglables (base fiscale)
const taxMax = () => fxS('taxMax', TAX.incomeMax);
const customsMax = () => fxS('customsMax', TRADE_TAX.customsMax);
// Déficit : dette locale si elle est ouverte, sinon arrêt des chantiers ministère par ministère
function financeDeficit(a) {
  const monthExp = monthlyExpenses();
  if (!state.debt.open && state.debt.reserve >= debtOpenMonths() * monthExp) {
    state.debt.open = true;
    addLog(`La réserve privée (épargne des ménages) atteint ${fmt(state.debt.reserve)}, ${fmt(debtOpenMonths())} mois de dépenses récurrentes de l’État : les levées publiques sont possibles.`);
  }
  // Trésorerie négative : des bons à un an sur l'épargne commune, à hauteur du déficit courant de la semaine seulement (fonctionnement, intérêts,
  // pénalités, mensualités), dans la limite de quelques mois de dépenses et de la part de l'État dans le lot. Pour bâtir, il faut une levée
  // la paie avancée aux entreprises publiques en État entrepreneur compte dans le déficit courant (correctif du 24 novembre)
  const currentDeficit = Math.max(0, -(a.own + a.endowment - a.opex - a.interest - (a.penalties || 0) - (a.loanPaid || 0) - (a.wageAdvances || 0)));
  if (state.treasury < 0) {
    // Crédit de trésorerie plafonné : son encours ne dépasse pas quelques mois de dépenses récurrentes
    const amount = Math.min(-state.treasury, currentDeficit, shortRoom());
    if (amount >= 1) {
      const bond = { rate: DEBT.creditRate, years: DEBT.creditYears, kind: 'crédit de trésorerie' };
      // Les emprunts d'un même mois s'ajoutent à la même ligne
      const last = state.debt.bonds[state.debt.bonds.length - 1];
      if (last && (last.kind || 'obligation') === bond.kind && dateOf(last.issueDay).getUTCMonth() === gameDate().getUTCMonth() && state.day - last.issueDay < 31) last.principal += amount;
      else state.debt.bonds.push({ id: state.nextId++, principal: amount, rate: bond.rate, kind: bond.kind, issueDay: state.day, maturityDay: state.day + Math.round(bond.years * 365.25) });
      state.debt.reserve -= amount;
      state.treasury += amount;
      a.borrowed += amount; a.credit = amount;
      if (!(last && state.day - last.issueDay < 31 && last.principal > amount)) addLog(`Bons à un an pris par l’épargne commune : ${fmt(amount)} à ${fmt(DEBT.creditRate * 100)} %, pour les dépenses courantes.`);
    }
  }
  // Rien ne finance le trou : les chantiers publics d'un ministère de plus sont suspendus faute de fonds (un par semaine, STOP_ORDER) ;
  // sinon, les chantiers suspendus reprennent, le plus ancien d'abord, dans la limite des fonds
  state.fundsShort = state.treasury < 0;
}
// Le compte Investissement est vide : la caisse paie encore les salaires, mais plus les chantiers
function holdForFunds() {
  state.fundsShort = state.fundsShort || tresCash('invest') < 0;
  if (state.fundsShort) {
    const holdable = p => p.status === 'active' && p.type !== 'road' && !selfBuilt(p) && !p.hold;
    const list = state.projects.filter(holdable); // tous à la fois (25 décembre 2026) : un chantier de plus chaque semaine mangeait la paie
    if (list.length) {
      for (const p of list) holdProject(p, 'treasury', 'compte Investissement vide');
      addLog(`Compte Investissement vide : ${fmt(list.length)} chantier${list.length > 1 ? 's' : ''} suspendu${list.length > 1 ? 's' : ''} faute de fonds (ni ouvriers ni salaires, avancement gardé). Il faut un virement d’un autre compte, une levée ou un prêt d’un pays.`);
    }
  } else resumeHeldProjects('treasury', Math.min(resumeFunds(), worksCapLeft())); // dans la limite des fonds et du plafond des Travaux publics
}
// Fonds disponibles pour reprendre des chantiers : le compte Investissement, moins ce qui reste dû
const resumeFunds = () => spendableCapital() - (state.pendingCapital || 0) - (state.arrears || 0) - (state.penaltiesDue || 0);

// ---------- Chantiers suspendus faute de fonds (correctifs avant la v3, lot 2) ----------
// Un chantier suspendu garde sa place dans la liste et son avancement, ne prend ni ouvriers, ni salaires, ni vivres,
// et reprend seul quand les fonds reviennent. p.hold = { kind, cause, day } ; kind : 'treasury' (Trésor vide) ou 'cap' (plafond des Travaux publics).
function holdProject(p, kind, cause) {
  if (p.hold) return;
  p.hold = { kind, cause, day: state.day };
  p.history.unshift({ day: state.day, msg: `Suspendu : fonds (${cause}).` });
}
function releaseProject(p, why) {
  if (!p.hold) return;
  p.hold = null;
  p.blockers = [];
  p.history.unshift({ day: state.day, msg: `Reprise : ${why}.` });
}
const heldProjects = kind => state.projects.filter(p => p.hold && (!kind || p.hold.kind === kind) && p.status === 'active');
// Ce qu'un chantier dépensera dans le mois qui vient : son coût prévu au rythme maximal (coût ÷ durée minimale),
// sans dépasser ce qui lui reste à faire
function projectMonthNeed(p) {
  const plan = projectPlan(p), left = plan.total * Math.max(0, 1 - p.progress);
  return Math.min(left, plan.total / Math.max(1, plan.minWeeks || 1) * WEEKS_PER_MONTH * BUDGET.resumeNeedMonths);
}
// Reprise : le plus ancien chantier d'abord (lancé le premier), tant que les fonds disponibles couvrent un mois de ses dépenses
function resumeHeldProjects(kind, funds, why = 'les fonds sont revenus') {
  const list = heldProjects(kind).sort((a, b) => (a.startDay ?? a.id) - (b.startDay ?? b.id) || a.id - b.id);
  const resumed = [];
  for (const p of list) {
    const need = projectMonthNeed(p);
    if (need > funds) break;
    funds -= need;
    releaseProject(p, why);
    resumed.push(p.name);
  }
  if (resumed.length) addLog(`${why[0].toUpperCase() + why.slice(1)} : ${resumed.length > 1 ? `${fmt(resumed.length)} chantiers reprennent` : 'un chantier reprend'}, le plus ancien d’abord (${resumed.join(', ')}).`);
  return resumed.length;
}
// ---------- Plafond annuel de dépense des Travaux publics (correctifs avant la v3, lot 3) ----------
// Réglage du joueur : mode et valeurs (par défaut ceux de WORKS_CAP)
const worksCapCfg = () => state.worksCapCfg || (state.worksCapCfg = { mode: WORKS_CAP.mode, absolute: WORKS_CAP.absolute, publicShare: WORKS_CAP.publicShare, gdpShare: WORKS_CAP.gdpShare });
// Base des modes relatifs : dépenses publiques et PIB de l'année civile close (null tant qu'elle n'est pas complète dans les statistiques)
function worksCapBase(year) {
  const recs = state.history.filter(r => r.gdp !== undefined && dateOf(r.day - 1).getUTCFullYear() === year - 1);
  if (recs.length < WEEKS_PER_YEAR - 2) return null;
  return { year: year - 1, publicSpending: recs.reduce((t, r) => t + (r.expenses || 0), 0), gdp: recs.reduce((t, r) => t + r.gdp, 0) };
}
// Exercice en cours : { year, spent, cap, suspensions, base } ; dépense des chantiers publics de l'année civile
function worksCapState() {
  const y = gameDate().getUTCFullYear();
  if (!state.worksCap) state.worksCap = { year: y, spent: 0, cap: 0, suspensions: 0, base: worksCapBase(y) };
  return state.worksCap;
}
// Le plafond de l'année selon le mode. Modes relatifs : fixés pour l'année sur l'année close (dépenses publiques ou PIB) ;
// la première année, faute d'année close, ils suivent les 12 derniers mois (annualisés), et la valeur absolue avant 4 semaines
function worksCapAmount() {
  const v = votedLimit('works'); if (v !== null) return v; // le montant voté pour les chantiers, ou moins si le Gouverneur a freiné (sim_session.js)
  const c = worksCapCfg(), b = worksCapState().base;
  if (c.mode === 'absolute') return c.absolute;
  if (b) return c.mode === 'publicShare' ? c.publicShare * b.publicSpending : c.gdpShare * b.gdp;
  if (state.history.filter(r => r.gdp !== undefined).length < WORKS_CAP.minStatWeeks) return c.absolute;
  return c.mode === 'publicShare' ? c.publicShare * publicSpendingYear() : c.gdpShare * gdpYear();
}
const worksCapLeft = () => { const W = worksCapState(); return (W.cap || worksCapAmount()) - W.spent; };
const noteWorksSpend = (v, m) => { if (v > 0) { worksCapState().spent += v; if (m) noteMinistry(m, 'capex', v); } };
// Chaque semaine, avant la file : changement d'exercice (bilan gardé, compteur remis à zéro), puis plafond atteint
// (chantiers publics en cours suspendus) ou place sous le plafond (chantiers suspendus au plafond repris, le plus ancien d'abord)
function worksCapWeek() {
  const y = gameDate().getUTCFullYear();
  let W = worksCapState(), newYear = false;
  if (W.year !== y) {
    state.worksCapHist = [...(state.worksCapHist || []), { year: W.year, spent: W.spent, cap: W.cap, mode: worksCapCfg().mode, suspensions: W.suspensions || 0 }].slice(-40);
    addLog(`Exercice ${W.year} des Travaux publics clos : ${fmt(W.spent)} dépensés pour un plafond de ${fmt(W.cap)}.`);
    W = state.worksCap = { year: y, spent: 0, cap: 0, suspensions: 0, base: worksCapBase(y) };
    newYear = true;
  }
  W.cap = worksCapAmount();
  const left = W.cap - W.spent;
  if (left <= 0) {
    const list = state.projects.filter(p => p.status === 'active' && p.type !== 'road' && !selfBuilt(p) && !p.hold);
    if (!list.length) return;
    for (const p of list) holdProject(p, 'cap', 'plafond annuel des Travaux publics atteint');
    W.suspensions = (W.suspensions || 0) + 1;
    addLog(`Plafond annuel des Travaux publics atteint (${fmt(W.spent)} dépensés sur ${fmt(W.cap)}) : ${fmt(list.length)} chantier${list.length > 1 ? 's' : ''} suspendu${list.length > 1 ? 's' : ''} jusqu’au nouvel exercice, rien ne démarre de la file.`);
    return;
  }
  // Trésor en défaut : un chantier libéré du plafond attend la trésorerie avec les autres
  if (heldProjects('treasury').length) { for (const p of heldProjects('cap')) p.hold = { kind: 'treasury', cause: 'compte Investissement vide', day: state.day }; return; }
  resumeHeldProjects('cap', left, newYear ? `nouvel exercice ${y} des Travaux publics` : 'le plafond des Travaux publics le permet');
}
// ---------- Plafonds annuels de la recherche et de la réserve stratégique (lot R8), sur le modèle des Travaux publics ----------
// Les quatre plafonds annuels sont réglés aux Finances (Budget › Plafonds annuels) : Travaux publics, avances aux entreprises
// publiques, recherche, réserve stratégique. Mêmes trois modes (WORKS_CAP_MODES) ; modes relatifs fixés sur l'année close.
// Recherche : plafond atteint, plus de nouveau programme avant le 1er janvier ; les équipes passent en chômage technique (idleProgram, sim_research.js).
const ANNUAL_CAPS = { research: RESEARCH_CAP, reserve: RESERVE_CAP };
const annualCapCfg = key => { const C = state.capCfg = state.capCfg || {}; return C[key] || (C[key] = { mode: ANNUAL_CAPS[key].mode, absolute: ANNUAL_CAPS[key].absolute, publicShare: ANNUAL_CAPS[key].publicShare, gdpShare: ANNUAL_CAPS[key].gdpShare }); };
function annualCapState(key) {
  const y = gameDate().getUTCFullYear(), C = state.capYear = state.capYear || {};
  if (!C[key]) C[key] = { year: y, spent: 0, cap: 0, base: worksCapBase(y) };
  return C[key];
}
function annualCapAmount(key) {
  const v = votedLimit(key); if (v !== null) return v;
  const c = annualCapCfg(key), b = annualCapState(key).base;
  if (c.mode === 'absolute') return c.absolute;
  if (b) return c.mode === 'publicShare' ? c.publicShare * b.publicSpending : c.gdpShare * b.gdp;
  if (state.history.filter(r => r.gdp !== undefined).length < WORKS_CAP.minStatWeeks) return c.absolute;
  return c.mode === 'publicShare' ? c.publicShare * publicSpendingYear() : c.gdpShare * gdpYear();
}
const annualCapLeft = key => { if (ministryPaused(BUDGET_LINES[key].ministry)) return 0; const S = annualCapState(key); return (S.cap || annualCapAmount(key)) - S.spent; };
const noteAnnualCapSpend = (key, v) => { if (v > 0) annualCapState(key).spent += v; };
// Chaque semaine : changement d'exercice (bilan gardé, compteur remis à zéro), plafond de l'année
function annualCapsWeek() {
  const y = gameDate().getUTCFullYear();
  for (const key in ANNUAL_CAPS) {
    let S = annualCapState(key);
    if (S.year !== y) {
      const H = state.capHist = state.capHist || {};
      H[key] = [...(H[key] || []), { year: S.year, spent: S.spent, cap: S.cap, mode: annualCapCfg(key).mode, ...(S.paused ? { paused: S.paused } : {}) }].slice(-40);
      addLog(`Exercice ${S.year} du plafond annuel de ${key === 'research' ? 'la recherche' : 'la réserve stratégique'} clos : ${fmt(S.spent)} dépensés pour un plafond de ${fmt(S.cap)}.`);
      S = state.capYear[key] = { year: y, spent: 0, cap: 0, base: worksCapBase(y) };
    }
    S.cap = annualCapAmount(key);
  }
}
// ---------- Robinet annuel des entreprises publiques (Finances), sur le modèle du plafond des Travaux publics ----------
// Ce que le Trésor verse sur l'année civile aux entreprises publiques de production : avances de trésorerie, compléments des
// chantiers programmés. Lot R10 : une entreprise ne paie plus ses ouvriers que de sa caisse (chômage technique sinon), plus de réduction d'effectif par le robinet.
const ENT_CAP_PAGE = 'Plafonds annuels'; // la page des quatre plafonds annuels, aux Finances › Budget (lot R8)
const entCapCfg = () => state.entCapCfg || (state.entCapCfg = { mode: ENT_CAP.mode, absolute: ENT_CAP.absolute, publicShare: ENT_CAP.publicShare, gdpShare: ENT_CAP.gdpShare });
function entCapState() {
  const y = gameDate().getUTCFullYear();
  if (!state.entCap) state.entCap = { year: y, spent: 0, cap: 0, by: {}, cuts: 0, base: worksCapBase(y) };
  return state.entCap;
}
// Le plafond de l'année selon le mode (mêmes règles que les Travaux publics : modes relatifs fixés sur l'année close)
function entCapAmount() {
  const v = votedLimit('entOpex'); if (v !== null) return v;
  const c = entCapCfg(), b = entCapState().base;
  if (c.mode === 'absolute') return c.absolute;
  if (b) return c.mode === 'publicShare' ? c.publicShare * b.publicSpending : c.gdpShare * b.gdp;
  if (state.history.filter(r => r.gdp !== undefined).length < WORKS_CAP.minStatWeeks) return c.absolute;
  return c.mode === 'publicShare' ? c.publicShare * publicSpendingYear() : c.gdpShare * gdpYear();
}
const entCapLeft = () => { const E = entCapState(); return (E.cap || entCapAmount()) - E.spent; };
// Deux robinets (8 décembre 2026, décision de l'auteur) : le premier (ci-dessus) pour l'exploitation (subventions de perte, avances de paie),
// le second pour les apports aux agrandissements (capex), avec son propre plafond annuel ; un agrandissement ne vide plus le robinet de l'exploitation.
// Chaque entreprise peut être débranchée de l'un ou de l'autre (entLinked).
const entCapexCfgAmount = () => votedLimit('entCapex') ?? state.entCapexCap ?? ENT_CAP.capexAbsolute;
function entCapexState() {
  const y = gameDate().getUTCFullYear();
  if (!state.entCapex || state.entCapex.year !== y) state.entCapex = { year: y, spent: 0, by: {} };
  return state.entCapex;
}
const entCapexLeft = () => ministryPaused('holdings') ? 0 : entCapexCfgAmount() - entCapexState().spent;
const entLinked = (t, kind) => !(state.entLinks && state.entLinks[t] && state.entLinks[t][kind] === false);
function toggleEntLink(t, kind) {
  const L = state.entLinks = state.entLinks || {}, x = L[t] = L[t] || {};
  x[kind] = !entLinked(t, kind);
  const name = t === 'snt' ? NATIONAL_TRANSPORT.name : ENTERPRISES[t].name;
  addLog(`${name} : ${kind === 'opex' ? 'subventions et avances de paie du Trésor' : 'apports du Trésor aux agrandissements'} ${x[kind] ? 'rebranchés' : 'débranchés'}.`);
}
// Un versement du Trésor à une entreprise publique, compté au robinet de l'année (par entreprise et par nature)
function noteEntCap(t, kind, v) {
  if (!(v > 0)) return;
  if (kind === 'topup') { const C = entCapexState(); C.spent += v; C.by[t] = (C.by[t] || 0) + v; return; } // robinet des agrandissements
  const E = entCapState(), b = E.by[t] = E.by[t] || { advance: 0, topup: 0 };
  E.spent += v; b[kind] = (b[kind] || 0) + v;
}
// Chaque semaine, avant les avances : changement d'exercice (bilan gardé, compteur remis à zéro), plafond de l'année
function entCapWeek() {
  const y = gameDate().getUTCFullYear();
  let E = entCapState();
  if (E.year !== y) {
    state.entCapHist = [...(state.entCapHist || []), { year: E.year, spent: E.spent, cap: E.cap, mode: entCapCfg().mode, by: E.by, cuts: E.cuts || 0 }].slice(-40);
    addLog(`Exercice ${E.year} du budget d’exploitation des entreprises publiques clos : ${fmt(E.spent)} versés par le Trésor pour un plafond de ${fmt(E.cap)}.`);
    E = state.entCap = { year: y, spent: 0, cap: 0, by: {}, cuts: 0, base: worksCapBase(y) };
  }
  E.cap = entCapAmount();
}
// Doctrine mixte (et programme d'expansion) : l'entreprise choisit elle-même où bâtir un nouveau site. Parmi les cases possibles,
// celles où quelqu'un habite à moins d'une case (sinon ses postes restent vides), au plus près en charrette d'un entrepôt ou d'un
// port qui prend sa production ; à égalité, la case qui a le plus de terre libre.
function entSiteCell(t, y = t) { // y : le métier du site, pour une société de district ; elle ne bâtit que dans son district
  const tpl = PROJECTS[facilityTemplate(y)], g = FACILITIES[y].output, at = isGroup(t) ? state.enterprises[t].district || 0 : null;
  const cells = state.cells.filter(c => isLandCell(c) && !siteError(tpl, c) && (at === null || ((districtOf(c) || {}).id || 0) === at));
  if (!cells.length) return null;
  const dests = warehouses().filter(w => takesOutput(w, g)).map(cellOf), port = cellOf(portDepot());
  const score = new Map(cells.map(c => [c, (housedNear(c) ? 0 : 1e6) + (dests.length ? Math.min(...dests.map(d => cartDays(d, c))) : travelDays(port, c))]));
  return cells.sort((a, b) => score.get(a) - score.get(b) || freeHa(b) - freeHa(a))[0];
}
// Lance un nouveau site d'une entreprise publique à l'endroit qu'elle choisit ; renvoie l'erreur, ou null
function launchEntSite(t, y = mainType(t)) {
  const c = entSiteCell(t, y);
  if (!c) return 'aucune case ne convient';
  const p0 = createProject(facilityTemplate(y));
  p0.x = c.x; p0.y = c.y;
  const err = launchProject(p0);
  if (err) state.projects = state.projects.filter(x => x !== p0);
  return err;
}
// Défaut du Trésor : ce qu'il ne peut plus payer. Quatre cas dans le jeu : dépenses en capital sans financement (chantiers suspendus),
// salaires et fonctionnement impayés (arriérés), pénalités commerciales dues, mensualités de prêts étrangers impayées.
function treasuryDefaultCauses() {
  const out = [];
  if (state.fundsShort || heldProjects('treasury').length) out.push(`dépenses en capital sans financement : ${fmt(heldProjects('treasury').length)} chantier${heldProjects('treasury').length > 1 ? 's' : ''} suspendu${heldProjects('treasury').length > 1 ? 's' : ''} faute de fonds`);
  if ((state.arrears || 0) >= 1) out.push(`salaires et fonctionnement impayés : ${fmt(state.arrears)} d’arriérés`);
  if ((state.penaltiesDue || 0) >= 1) out.push(`pénalités commerciales dues aux partenaires : ${fmt(state.penaltiesDue)}`);
  const late = activeLoans().filter(l => l.arrears > 0);
  if (late.length) out.push(`mensualités de prêts impayées : ${late.map(l => `${MARKETS[l.lender].name} ${fmt(l.arrears)}`).join(', ')}`);
  return out;
}
// Une pause par épisode : à l'entrée en défaut, la partie s'arrête et les Finances s'ouvrent ; le déclencheur se réarme
// quand le Trésor est redevenu solvable (plus rien d'impayé, plus de chantier suspendu faute de trésorerie)
function treasuryDefaultWeek() {
  const causes = treasuryDefaultCauses();
  if (causes.length && !state.defaultEpisode) {
    state.defaultEpisode = { day: state.day, causes };
    addLog(`Défaut du Trésor : ${causes.join(' ; ')}. Partie en pause : libérez des ressources aux Finances (Finances › Résumé).`);
    if (BUDGET.pauseOnDefault && typeof treasuryDefaultAlarm === 'function') treasuryDefaultAlarm(causes);
  } else if (!causes.length && state.defaultEpisode) {
    addLog('Le Trésor est de nouveau solvable : tout est payé et aucun chantier n’attend de fonds.');
    archive('defaults', { ...state.defaultEpisode, endDay: state.day }, 'solvable');
    state.defaultEpisode = null;
  }
}
// PIB de la semaine, par deux chemins :
// – production : somme des valeurs ajoutées (production au prix du marché moins les achats d'intrants, de transport et d'outils ;
//   salaires des chantiers ; services publics au coût ; marges ; loyers ; transport privé), plus les impôts sur les produits ;
// – revenus : salaires réellement reçus + loyers et services + excédent des entreprises + marges + revenu des indépendants + impôts.
// L'écart vient des salaires dus mais pas encore payés (arriérés) ou payés en retard.
function gdpWeek() {
  const prod = [...Object.values(state.enterprises), ...(state.firms || [])];
  const a = state.lastWeek || {}, hh = state.hh || {}, F = state.lastWk || {};
  const va = e => (e.week.valued || 0) - (e.week.inputs || 0) - (e.week.transport || 0) - (e.week.wear || 0);
  const indep = (hh.independent || 0) + (hh.kindValue || 0) + (hh.urban || 0); // les cultivateurs, et les services de la ville
  const sndMargin = Math.max(0, state.snd.week.sales - state.snd.week.cogs);
  const taxes = (a.customs || 0) + (a.exportDuty || 0) + (a.quay || 0);
  const services = (F.hh_services || 0) + (F.hh_rent || 0); // loyers, charroi des ménages, cabotage
  const rent = F.hh_rent || 0;
  const parts = {
    production: prod.reduce((t, e) => t + va(e), 0),
    independents: indep,
    construction: (a.works || 0) + (F.privateBuildWages || 0),
    publicServices: (a.opex || 0) + (a.other || 0) + (F.districtServices || 0), // lot B : le personnel des services de district
    trade: (hh.traderMargin || 0) + sndMargin,
    transport: Math.max(0, services - rent) + (state.snt && state.snt.lastWeek ? state.snt.lastWeek.revenue : 0),
    housing: rent,
    exportGap: F.exportGap || 0, // une exportation vendue plus (ou moins) cher que le prix intérieur compté à la production
    taxes,
  };
  const income = {
    wages: F.hh_wages || 0,
    mixed: indep,
    surplus: prod.reduce((t, e) => t + va(e) - (e.week.wages || 0), 0) + (F.exportGap || 0) + (state.snt && state.snt.lastWeek ? state.snt.lastWeek.revenue - state.snt.lastWeek.wages - (state.snt.lastWeek.feed || 0) : 0),
    margins: (hh.traderMargin || 0) + sndMargin,
    rents: services,
    taxes,
  };
  const sum = o => Object.values(o).reduce((t, v) => t + v, 0);
  return { parts, total: sum(parts), income, totalIncome: sum(income) };
}
// PIB du mois : les quatre dernières semaines ramenées au mois ; PIB annuel : les 52 dernières semaines (annualisé avant un an)
function gdpSum(weeks, key = 'gdp') {
  const h = state.history.slice(-weeks).filter(r => r[key] !== undefined);
  if (!h.length) return 0;
  const t = h.reduce((s, r) => s + r[key], 0);
  return h.length >= weeks ? t : t / h.length * weeks;
}
const gdpMonth = (key = 'gdp') => gdpSum(4, key) / 4 * WEEKS_PER_MONTH;
const gdpYear = (key = 'gdp') => gdpSum(WEEKS_PER_YEAR, key);
// PIB par année fiscale (l'année civile) : l'année close, l'année en cours à ce jour, la même période l'an dernier,
// et la projection de l'année en cours (l'année close × la croissance à période égale ; la première année, annualisée).
// Glissement annuel : les 12 derniers mois face aux 12 mois d'avant.
function gdpFiscal() {
  const yearOfRec = r => dateOf(r.day - 1).getUTCFullYear();
  const startOf = y => Math.round((Date.UTC(y, 0, 1) - Date.UTC(START.year, 0, 1)) / 864e5);
  const h = state.history.filter(r => r.gdp !== undefined);
  const year = dateOf(Math.max(0, state.day - 1)).getUTCFullYear(), doy = state.day - startOf(year);
  const cur = h.filter(r => yearOfRec(r) === year), prev = h.filter(r => yearOfRec(r) === year - 1);
  const sum = xs => xs.reduce((t, r) => t + r.gdp, 0);
  const ytd = sum(cur);
  // l'année close n'est connue que si toutes ses semaines sont dans l'historique (la première année démarre en janvier)
  const prevComplete = prev.length >= WEEKS_PER_YEAR - 1 || (prev.length && year - 1 === START.year);
  const prevTotal = prevComplete ? sum(prev) : null;
  const prevSame = prevComplete ? sum(prev.filter(r => r.day - startOf(year - 1) <= doy)) : null;
  const growth = prevSame > 0 && cur.length ? ytd / prevSame - 1 : null;
  const projection = growth !== null ? prevTotal * (1 + growth) : cur.length ? ytd / cur.length * WEEKS_PER_YEAR : 0;
  const last = h.slice(-WEEKS_PER_YEAR), before = h.slice(-2 * WEEKS_PER_YEAR, -WEEKS_PER_YEAR);
  const yoy = before.length >= WEEKS_PER_YEAR ? sum(last) / (sum(before) || 1) - 1 : null;
  return { year, ytd, weeks: cur.length, prevTotal, prevSame, growth, projection, yoy };
}
// Dette publique : obligations, crédit de trésorerie, prêts étrangers, arriérés et pénalités dues
const publicDebt = () => state.debt.bonds.reduce((t, b) => t + b.principal, 0) + activeLoans().reduce((t, l) => t + l.principal + l.arrears, 0)
  + (state.arrears || 0) + (state.penaltiesDue || 0);
// ---------- Projection du budget sur cinq ans (refaite le 23 décembre 2026) ----------
// Chaque ligne suit sa cause. Les tendances (habitants, PIB, importations, exportations) se lisent sur les deux dernières années, et s'essoufflent d'année en année.
// Impôts et dividendes suivent le PIB ; la douane et le quai, les importations ; le droit de sortie, les exportations. Le fonctionnement suit les habitants, les salaires
// et les bureaux en chantier. Les investissements suivent le budget voté, puis leur part habituelle du PIB. La dotation suit sa règle sur le PIB prévu. Emprunts : seulement ceux qui sont votés.
const PROJ = { damp: 0.75, popOpex: 0.5, min: -0.15, max: 0.2 };
function growthOf(f) {
  const H = state.history.filter(r => r.gdp !== undefined), Y = WEEKS_PER_YEAR, sum = xs => xs.reduce((t, r) => t + (f(r) || 0), 0);
  if (H.length < 26) return 0;
  const n = H.length >= 2 * Y ? Y : Math.floor(H.length / 2), a = sum(H.slice(-2 * n, -n)), b = sum(H.slice(-n));
  return a > 0 && b > 0 ? clamp(Math.pow(b / a, Y / n) - 1, PROJ.min, PROJ.max) : 0;
}
let projMemo = null;
function budgetProjection(years = 5) {
  const stamp = [state.day, Math.round(state.treasury), state.projects.length, state.debt.bonds.length, state.seed].join('|');
  if (projMemo && projMemo.stamp === stamp && years === 5) return projMemo.out;
  const a = weeklyAccounts(), Y = WEEKS_PER_YEAR, y0 = gameDate().getUTCFullYear(), V = voteNow(), gdp0 = gdpYear();
  const T = { pop: growthOf(r => r.pop), gdp: growthOf(r => r.gdp), imports: growthOf(r => r.goldOut), exports: growthOf(r => r.goldIn) };
  const yearEnd = y => Math.round((Date.UTC(y + 1, 0, 1) - Date.UTC(START.year, 0, 1)) / 86400000);
  const base = { activity: (a.tax + a.corporateTax + a.dividends + a.stateSales + a.cartage) * Y, imports: (a.customs - a.guarantee + a.quay) * Y, exports: a.exportDuty * Y, opex: (a.opex + a.penalties) * Y };
  const wage = clamp(marketWage('N') / WAGES.N - 1, 0, LABOR_MARKET.stateMax), H = state.history.slice(-Y).filter(r => r.capex !== undefined);
  const capexShare = H.length && gdp0 > 0 ? clamp(H.reduce((t, r) => t + capexOf(r), 0) / H.length * Y / gdp0, 0, 0.6) : 0;
  // Les bureaux et les écoles en chantier : leur personnel s'ajoute à leur ouverture, au rythme de la file des Travaux publics
  const queue = worksOrder(), slots = Math.max(1, worksSlots().n);
  const openings = state.projects.filter(p => !p.private && !p.district && ['active', 'queued', 'planned'].includes(p.status) && ((PROJECTS[p.type] || {}).effect || {}).office && OFFICE_TYPES[PROJECTS[p.type].effect.office]).map(p => ({ day: p.eta || state.day + 120 * Math.ceil((queue.indexOf(p) + 1 || queue.length + 1) / slots), v: (OFFICE_TYPES[PROJECTS[p.type].effect.office].opexMonth || 0) * 12 }));
  // Ce qui reste à payer des chantiers publics ouverts ou en file
  const committed = state.projects.filter(p => !p.private && !p.entType && !p.district && !p.agency && ['active', 'queued'].includes(p.status) && p.type !== 'segment').reduce((t, p) => t + Math.max(0, p.btp ? fullPrice(p) - (p.spent || 0) : projectPlan(p).total - (p.type === 'road' ? p.segments.map(projectById).filter(Boolean).reduce((s, x) => s + (x.spent || 0), 0) : p.spent || 0)), 0);
  const rows = []; let k = { gdp: 1, imports: 1, exports: 1, pop: 1, wage: 1 }, gdpBefore = gdp0, open = committed;
  for (let i = 0; i < years; i++) {
    const y = y0 + i, from = i ? yearEnd(y - 1) : state.day, to = yearEnd(y), share = (to - from) / 365.25, d = Math.pow(PROJ.damp, i);
    if (i) for (const f of ['gdp', 'imports', 'exports', 'pop']) k[f] *= 1 + T[f] * d;
    if (i) k.wage *= 1 + wage * d;
    const r = { year: y, from, to, debt: 0, borrow: 0 };
    r.own = (base.activity * k.gdp + base.imports * k.imports + base.exports * k.exports) * share;
    r.endowment = (i ? endowmentBaseFor(y, gdpBefore) * fxM('endowment') * tutorFactor(y) : currentEndowment()) * share;
    r.opex = base.opex * (1 + (k.pop - 1) * PROJ.popOpex) * k.wage * share + openings.reduce((t, o) => t + o.v * Math.max(0, to - Math.max(from, o.day)) / 365.25, 0);
    const P = planOf(y), next = i && P && P.vote ? P.vote : null, usual = capexShare * gdp0 * k.gdp * share;
    if (!i) r.invest = V ? budgetKeys().reduce((t, x) => t + Math.max(0, Math.min(budgetLeft(x), x === 'works' ? Infinity : usual)), 0) : Math.min(open, Math.max(0, worksCapLeft()), Math.max(usual, open * share));
    else r.invest = next ? next.works + Object.values(next.lines || {}).reduce((t, l) => t + l.given, 0) : usual;
    open = Math.max(0, open - r.invest);
    if (!i && V) r.borrow = Math.max(0, (V.borrow || 0) - (V.levied || 0)); else if (next) r.borrow = next.borrow || 0;
    for (const l of activeLoans()) r.debt += l.monthly * Math.max(0, Math.min(to, state.day + l.monthsLeft * 30.44) - from) / 30.44;
    for (const b of state.debt.bonds) { r.debt += b.principal * b.rate * Math.max(0, Math.min(to, b.maturityDay) - from) / 365.25; if (b.maturityDay > from && b.maturityDay <= to) r.debt += b.principal; }
    gdpBefore = gdp0 * k.gdp; rows.push(r);
  }
  let cash = state.treasury, dry = cash <= 0 ? state.day : null;
  for (const r of rows) {
    r.balance = r.own + r.endowment + r.borrow - r.opex - r.invest - r.debt;
    if (dry === null && cash + r.balance < 0) dry = Math.round(r.from + (r.to - r.from) * cash / -r.balance);
    r.cash = cash += r.balance;
  }
  const out = { rows, dry, trouble: dry === null ? null : dateOf(dry).getUTCFullYear(), trends: T };
  if (years === 5) projMemo = { stamp, out };
  return out;
}
// Dépenses publiques des 52 dernières semaines (fonctionnement, chantiers, achats, importations, intérêts…), annualisées avant un an
const publicSpendingYear = () => gdpSum(WEEKS_PER_YEAR, 'expenses');
// Une ligne de statistiques par semaine (Institut des statistiques)
// Parts du chômage (en taux) dues au chômage technique (ateliers sans intrants) et au corps des ouvriers sans chantier
// (inscrits en attente d'un chantier, sans salaire, et renvoyés)
function unemploymentParts() {
  const h = state.hh;
  if (!h || !h.actives) return { unempTech: 0, unempLayoff: 0 };
  const sum = o => Object.values(o || {}).reduce((t, n) => t + n, 0);
  const tech = Math.min(sum(state.techIdle), h.unemployed);
  const layoff = Math.min(sum(state.corpsRecall) + Object.keys(state.corps).reduce((t, q) => t + corpsIdle(q), 0), Math.max(0, h.unemployed - tech));
  return { unempTech: tech / h.actives, unempLayoff: layoff / h.actives };
}
// Vues du PIB de la semaine : public / privé, par secteur (avec les entités), par emploi, par ministère de tutelle
const siteMinistry = k => { const t = mainType(k); return (Object.keys(DIRECTIONS).find(m => DIRECTIONS[m].some(d => (d.sites || []).includes(t)))) || 'industry'; };
function gdpViews(gdp) {
  const a = state.lastWeek || {}, hh = state.hh || {}, F = state.lastWk || {};
  const va = e => (e.week.valued || 0) - (e.week.inputs || 0) - (e.week.transport || 0) - (e.week.wear || 0);
  const E = [];
  // ptype, product : le type de produit (GDP_PRODUCT_TYPES) et le produit dans ce type (vue par produit)
  const add = (name, value, sector, owner, ministry, ptype, product, sub) => { if (Math.abs(value) > 1e-6) E.push({ name, value, sector, owner, ministry, ptype, product: product || name, sub: sub || name }); };
  const goodType = g => Object.keys(GDP_PRODUCT_TYPES).find(k => (GDP_PRODUCT_TYPES[k].sites || []).some(t => FACILITIES[t] && FACILITIES[t].output === g)) || 'trade';
  const siteType = t => Object.keys(GDP_PRODUCT_TYPES).find(k => (GDP_PRODUCT_TYPES[k].sites || []).includes(mainType(t))) || 'materials';
  const siteGood = t => GOODS[FACILITIES[t].output].name;
  for (const t in state.enterprises) add(ENTERPRISES[t].name, va(state.enterprises[t]), SITE_SECTOR[t] || 'secondary', 'public', siteMinistry(t), siteType(t), siteGood(t), ENTERPRISES[t].name);
  for (const x of state.firms || []) if (!x.closed) add(x.name, va(x), SITE_SECTOR[x.type] || 'secondary', 'private', siteMinistry(x.type), siteType(x.type), siteGood(x.type), `Sociétés privées : ${FACILITIES[x.type].name}`);
  add('Indépendants (cultures vivrières)', (hh.independent || 0) + (hh.kindValue || 0), 'primary', 'private', 'agriculture', 'food', GOODS.food.name, 'Indépendants (cultures vivrières)');
  add('Chantiers de l’État', a.works || 0, 'secondary', 'public', 'works', 'construction'); // personnel de chantier compris
  add('Chantiers privés', F.privateBuildWages || 0, 'secondary', 'private', 'works', 'construction');
  // Services publics au coût, répartis par ministère selon leur fonctionnement
  const opex = (a.opex || 0) + (a.other || 0), need = Object.keys(MINISTRY_OPEX).reduce((t, id) => t + opexRunning(id), 0);
  for (const id of Object.keys(MINISTRY_OPEX)) if (need > 0) add(`Services publics : ${bureauName(id)}`, opex * opexRunning(id) / need, 'tertiary', 'public', id, 'publicServices', bureauName(id));
  add('Services publics : districts', F.districtServices || 0, 'tertiary', 'public', 'interior', 'publicServices', 'Districts');
  { // marge des commerçants : une sous-ligne par bien vendu (le reste, s'il y en a, sous « Autres biens »)
    const byG = {};
    for (const x of state.merchants || []) for (const g in x.salesG || {}) byG[g] = (byG[g] || 0) + x.salesG[g] * x.margin / (1 + x.margin);
    let rest = hh.traderMargin || 0;
    for (const g in byG) { add(`Commerçants (marges) : ${GOODS[g].name}`, byG[g], 'tertiary', 'private', 'commerce', 'trade', 'Commerçants (marges)', GOODS[g].name); rest -= byG[g]; }
    add('Commerçants (marges)', rest, 'tertiary', 'private', 'commerce', 'trade', 'Commerçants (marges)', 'Autres biens');
  }
  add(DISTRIBUTION.name, Math.max(0, state.snd.week.sales - state.snd.week.cogs), 'tertiary', 'public', 'commerce', 'trade');
  const services = (F.hh_services || 0) + (F.hh_rent || 0), rent = F.hh_rent || 0;
  add('Services de la ville', hh.urban || 0, 'tertiary', 'private', 'economy', 'trade');
  add('Charroi et cabotage privés', Math.max(0, services - rent), 'tertiary', 'private', 'transport', 'trade');
  if (state.snt && state.snt.lastWeek) add(NATIONAL_TRANSPORT.name, state.snt.lastWeek.revenue || 0, 'tertiary', 'public', 'transport', 'trade');
  add('Logement (loyers)', rent, 'tertiary', 'private', 'interior', 'housing', 'Loyers');
  { // différentiel d'export : dans la ligne du produit lui-même (vendu par la centrale d'export, publique) ; le reste sans bien connu va au commerce
    let rest = F.exportGap || 0;
    for (const k in F) if (k.startsWith('exportGap:')) {
      const g = k.slice(10);
      if (!GOODS[g]) continue;
      add(`Différentiel d’export : ${GOODS[g].name}`, F[k], 'tertiary', 'public', 'commerce', goodType(g), GOODS[g].name, `Différentiel d’export : ${GOODS[g].name}`);
      rest -= F[k];
    }
    add('Exportations au-dessus du prix intérieur', rest, 'tertiary', 'public', 'commerce', 'trade');
  }
  add('Douane, droit de sortie, droits de quai', gdp.parts.taxes || 0, 'taxes', 'public', 'finance', 'taxes');
  const sum = f => E.filter(f).reduce((t, e) => t + e.value, 0);
  const sectors = {}, ministries = {}, products = {};
  for (const e of E) {
    const s = sectors[e.sector] = sectors[e.sector] || { total: 0, items: [] };
    s.total += e.value; s.items.push([e.name, e.value]);
    ministries[e.ministry] = (ministries[e.ministry] || 0) + e.value;
    // Par produit : les producteurs publics et privés d'un même bien s'additionnent
    const p = products[e.ptype] = products[e.ptype] || { total: 0, items: {}, subs: {} };
    p.total += e.value; p.items[e.product] = (p.items[e.product] || 0) + e.value;
    const sb = p.subs[e.product] = p.subs[e.product] || {}; sb[e.sub] = (sb[e.sub] || 0) + e.value;
  }
  // Impôts sur les produits : un produit par impôt
  if (products.taxes) products.taxes.items = { 'Douane': a.customs || 0, 'Droit de sortie': a.exportDuty || 0, 'Droits de quai': a.quay || 0 };
  // Emplois : où va la production (approximation, l'écart est affiché)
  const ext = state.ext || { in: {}, out: {} }, prev = state.gdpExtPrev || { x: ext.in.exports || 0, m: ext.out.imports || 0 };
  const exportsW = (ext.in.exports || 0) - prev.x, importsW = (ext.out.imports || 0) - prev.m;
  state.gdpExtPrev = { x: ext.in.exports || 0, m: ext.out.imports || 0 };
  const sp = hh.spent || {};
  const uses = {
    current: (sp.food || 0) + (sp.energy || 0) + (sp.goods || 0) + (sp.mobility || 0) + (sp.rent || 0) + (a.opex || 0) + (a.other || 0) + (F.districtServices || 0),
    capital: (a.works || 0) + (a.stateBuys || 0),
    interest: a.interest || 0,
    investment: F.privateBuildWages || 0,
    netExports: exportsW - importsW,
  };
  return { owner: { public: sum(e => e.owner === 'public'), private: sum(e => e.owner === 'private') }, sectors, ministries, products, uses, total: sum(() => true) };
}
function recordStats() {
  const gdp = gdpWeek();
  state.gdpParts = gdp.parts;
  state.gdpIncome = gdp.income;
  state.gdpViews = gdpViews(gdp);
  state.gdpRecent = [JSON.parse(JSON.stringify({ v: state.gdpViews, i: gdp.income })), ...(state.gdpRecent || [])].slice(0, 4); // les quatre dernières semaines (le PIB du mois, vu par l'Institut)
  constructionRecord(gdp);
  { // vues du PIB additionnées sur l'année (rapport annuel), à la même date que le relevé
    const y = yearOfRecord({ day: state.day });
    if (!state.yearViews || state.yearViews.year !== y) state.yearViews = { year: y, views: null };
    state.yearViews.views = sumInto(state.yearViews.views, JSON.parse(JSON.stringify(state.gdpViews)));
  }
  const stockT = state.depots.reduce((s, d) => s + Object.entries(d.stock).reduce((t, [g, q]) => t + q * GOODS[g].tons, 0), 0);
  const used = state.projects.filter(p => p.status === 'active').reduce((s, p) => s + Object.values(p.workers).reduce((a, n) => a + n, 0), 0);
  const a = state.lastWeek;
  state.history.push({
    day: state.day, treasury: state.treasury, net: a.net, imports: a.imports, exports: a.exports, wages: a.works, expenses: a.expenses, recurring: a.recurring,
    debt: state.debt.bonds.reduce((s, b) => s + b.principal, 0), reserve: state.debt.reserve,
    capex: (a.works || 0) + (a.imports || 0) + (a.other || 0) + (a.stateBuys || 0) + (a.capital || 0) + (a.advances || 0) - (a.advanceRepaid || 0) + (a.districtGrants || 0), adv: (a.advances || 0) - (a.advanceRepaid || 0), borrowed: a.borrowed || 0,
    customs: a.customs, own: a.own, endow: a.endowment, dgrants: a.districtGrants || 0, unemployment: unemploymentRate(), ...unemploymentParts(), precarious: state.hh && state.hh.housing ? state.hh.housing.total : 0, food: state.hh ? state.hh.coverage : 1, income: state.hh ? state.hh.income : 0,
    goldOut: a.goldOut, goldIn: a.goldIn, entCash: Object.values(state.enterprises).reduce((s, e) => s + e.cash, 0) + state.snd.cash,
    pop: Math.round(totalPopulation()), kids: Object.values(state.groups).reduce((t, g) => t + childCount(g), 0), actives: Object.values(state.groups).reduce((t, g) => t + groupActives(g), 0),
    birthsM: demoSum((state.demo || {}).last, 'births'), deathsM: demoSum((state.demo || {}).last, 'deaths') + demoSum((state.demo || {}).last, 'famine') + demoSum((state.demo || {}).last, 'fever'), coverage: coverageShare(), stockT, workers: used,
    sea: state.ships.reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0),
    gdp: gdp.total, gdpIncome: gdp.totalIncome,
  });
  // L'historique ne sert qu'aux séries affichées : 4 décimales suffisent, et la sauvegarde reste légère
  const h = state.history[state.history.length - 1];
  for (const k in h) if (typeof h[k] === 'number') h[k] = Math.round(h[k] * 1e4) / 1e4;
  if (state.history.length > 520) state.history.shift();
}

// Lot R8, partie 1 : l'administration consomme. Une part du fonctionnement (ADMIN_CONSUMPTION.share) est dépensée en biens de
// consommation et en bois scié, comme une ligne de demande de plus du pays : au marché, chez les mêmes vendeurs que les ménages
// (commerçants, sinon comptoir de la Société nationale). Les vendeurs reçoivent tout de suite ; le Trésor paie au paiement de la
// semaine (flux « adminBuys »). Ce qui ne trouve pas de bien à acheter n'est pas dépensé : il reste au Trésor (payAndCollect).
function adminWeek() {
  const A = ADMIN_CONSUMPTION, F = weeklyAccounts(state.wk, true);
  const budget = Math.max(0, F.opex) * A.share;
  let spent = 0;
  const bought = {};
  if (budget > 1e-6 && state.snd) for (const [g, w] of Object.entries(A.goods)) {
    const r = shop([g], budget * w, null, false, specialtyOf(g) || 'goods');
    spent += r.spent; bought[g] = r.got[g] || 0;
    gflow(g, 'state', r.got[g] || 0);
  }
  flow('adminBudget', budget); flow('adminBuys', spent);
  state.adminWk = { budget, spent, bought };
  const y = gameDate().getUTCFullYear(), Y = state.adminYear = state.adminYear || {};
  const r = Y[y] = Y[y] || { budget: 0, spent: 0 };
  r.budget += budget; r.spent += spent;
}

// 7. Dépenses et recettes de la semaine, importations et dépenses ponctuelles comprises
function payAndCollect() {
  tresSync(); // ce que la semaine a déjà fait entrer ou sortir de la caisse, avant les comptes
  // Garantie activée : une part de la douane de la semaine va au prêteur, jusqu'à apurer les arriérés
  for (const l of (state.loans || []).filter(x => x.stage === 9 && !x.defaulted && x.arrears > 0 && x.guarantee.kind === 'customs')) {
    const seized = Math.min(l.arrears, (state.wk.customs || 0) * l.guarantee.share);
    l.arrears -= seized;
    flow('guaranteeSeized', seized);
    extOut('guarantee', seized);
  }
  const a = weeklyAccounts(state.wk, true);
  a.imports = state.pendingImports;
  a.other = state.pendingOther;                 // prospections, dossiers : payés à des équipes et fournisseurs du pays
  a.foreign = state.pendingForeign || 0;        // missions et passages subventionnés : payés à l'étranger
  a.exports = state.pendingExports;            // exportations du stock de l'État
  a.stateBuys = state.wk.stateBuys || 0;        // matériaux et vivres achetés aux entreprises publiques
  a.capital = state.pendingCapital;             // capital versé aux entreprises publiques
  a.subsidies = state.pendingSubsidies;
  a.advances = state.pendingAdvances || 0;          // avances aux entreprises publiques (prêts, hors dépenses récurrentes)
  a.wageAdvances = state.wk.wageAdvances || 0;      // dont la paie avancée en État entrepreneur (le crédit de trésorerie peut la financer)
  a.advanceRepaid = state.wk.advanceRepaid || 0;    // remboursements des entreprises
  state.pendingImports = state.pendingOther = state.pendingForeign = state.pendingExports = state.pendingCapital = state.pendingSubsidies = state.pendingAdvances = 0;
  // Obligations arrivées à échéance : remboursement du principal
  a.repay = 0;
  const repaid = [], paidInt = state.debt.bonds.map(b => [b, b.principal * b.rate / WEEKS_PER_YEAR]); // les intérêts de la semaine, obligation par obligation
  state.debt.bonds = state.debt.bonds.filter(b => {
    if (state.day < b.maturityDay) return true;
    a.repay += b.principal; if (b.kind === 'crédit de trésorerie') a.repaidShort = (a.repaidShort || 0) + b.principal;
    repaid.push(b);
    archive('bonds', b, 'remboursé');
    return false;
  });
  // Lot R8 : une part du fonctionnement est achetée en biens (adminWeek) ; le reste de cette part, sans bien à acheter, reste au Trésor
  a.adminBudget = state.wk.adminBudget || 0;
  a.adminBuys = state.wk.adminBuys || 0;
  a.net += a.adminBudget - a.adminBuys;
  a.reserveSales = state.wk.reserveSales || 0;   // lot R8 : déblocages de la réserve stratégique, vendus à la Société nationale (recette en capital)
  a.net += a.reserveSales;
  a.districtGrants = districtGrantsTotal(); a.grantsRun = Math.min(a.districtGrants, state.grantsRun || 0); // la part de fonctionnement ; lot A2 : dotations aux investissements versées aux caisses des districts (dépense en capital)
  a.net -= a.districtGrants;
  a.net += a.exports + a.advanceRepaid - a.imports - a.other - a.foreign - a.repay - a.stateBuys - a.capital - a.subsidies - a.advances;
  a.expenses = a.opex + a.works + a.interest + a.penalties + a.loanPaid + a.imports + a.other + a.foreign + a.repay + a.stateBuys + a.capital + a.subsidies + a.advances + a.districtGrants - a.adminBudget + a.adminBuys;
  // Dépenses récurrentes : fonctionnement, subventions aux entreprises publiques, intérêts (hors chantiers, achats, importations, capital, remboursements)
  a.recurring = a.opex + a.subsidies + a.interest + a.penalties + a.loanPaid - a.adminBudget + a.adminBuys;
  state.treasury += a.net;
  districtsCollectTax(); // lot A1 : l'impôt des districts entre dans leurs caisses
  districtsPayGrants();  // lot A2 : les dotations du Trésor aussi
  if (state.hh) state.hh.taxPending = false; // l'impôt de la semaine est encaissé
  // Où va l'argent du Trésor : salaires et achats de fonctionnement aux ménages ; intérêts et remboursements des obligations
  // et du crédit de trésorerie à l'épargne privée qui les a prêtés ; la dotation vient de l'étranger
  const toHouseholds = a.opex - a.adminBudget + a.works + a.other;
  toHH('wages', toHouseholds);
  for (const [b, v] of paidInt) payBond(b, v, true); // chacun de ses prêteurs : l'épargne commune, des sociétés, des entreprises, des pays
  for (const b of repaid) payBond(b, b.principal, false);
  extIn('endowment', a.endowment);
  // Or : importations payées à l'étranger (État et commerçants), exportations encaissées
  a.goldOut = (state.wk.goldOutState || 0) + (state.wk.goldOutPrivate || 0);
  a.goldIn = state.wk.goldIn || 0;
  state.gold.outState += state.wk.goldOutState || 0;
  state.gold.outPrivate += state.wk.goldOutPrivate || 0;
  state.gold.in += a.goldIn;
  a.borrowed = (state.wk.loanIn || 0) + (state.wk.levied || 0); // levées closes et prêts bilatéraux encaissés cette semaine
  // Pénalités commerciales dues : charge courante (le crédit de trésorerie peut la financer) ; ce que rien ne finance reste dû au partenaire
  const due = state.penaltiesDue || 0;
  state.treasury -= due;
  a.penalties = due;
  financeDeficit(a);
  const unpaidPen = Math.min(due, Math.max(0, -state.treasury));
  state.treasury += unpaidPen;
  state.penaltiesDue = unpaidPen;
  a.penalties = due - unpaidPen;
  a.net -= a.penalties; a.expenses += a.penalties; a.recurring += a.penalties;
  extOut('penalties', a.penalties);
  if (unpaidPen > 1 && !state.penaltiesLateLogged) addLog(`Trésorerie vide : ${fmt(unpaidPen)} de pénalités commerciales restent dues aux partenaires.`);
  state.penaltiesLateLogged = unpaidPen > 1;
  // Rien ne finance le reste du trou : les salaires et achats de fonctionnement de la semaine restent dus (arriérés).
  // Pas de solde négatif sans contrepartie : ce que le Trésor ne peut pas payer, les ménages ne le reçoivent pas.
  a.arrearsNew = a.arrearsPaid = 0;
  if (state.treasury < 0) {
    const unpaid = Math.min(-state.treasury, Math.max(0, state.purse.wages));
    if (unpaid > 0) {
      if (!state.arrears) addLog(`Trésorerie vide : ${fmt(unpaid)} de salaires et de fonctionnement ne sont pas payés cette semaine (arriérés).`);
      toHH('wages', -unpaid);
      state.treasury += unpaid;
      state.arrears += unpaid;
      a.arrearsNew = unpaid;
    }
  } else if (state.arrears > 0) {
    const pay = Math.min(state.arrears, state.treasury);
    state.treasury -= pay;
    toHH('wages', pay);
    state.arrears -= pay;
    a.arrearsPaid = pay;
    if (state.arrears < 1) { state.arrears = 0; addLog('Les arriérés de salaires et de fonctionnement sont réglés.'); }
  }
  ledgerWeek(a);
  tresWeek(a);
  holdForFunds();
  state.lastWeek = a;
  state.lastWk = state.wk;
  state.wk = {};       // les flux suivants (décisions du joueur entre deux semaines comprises) comptent pour la semaine qui vient
}

// ---------- Le registre du Trésor (23 décembre 2026) : recettes et dépenses, mois par mois et année par année, et ce que dépense chaque ministère ----------
const ledgerState = () => { if (!state.ledger) { state.ledger = { months: [], years: [] }; state.ledgerFrom = Math.max(0, state.day - 7); } return state.ledger; };
function ledgerRow(list, key, keep) { let r = list[0]; if (!r || r.k !== key) { list.unshift(r = { k: key, in: {}, out: {}, by: {}, borrowed: 0, weeks: 0 }); list.length = Math.min(list.length, keep); } return r; }
const ledgerYear = () => ledgerRow(ledgerState().years, dateOf(Math.max(0, state.day - 1)).getUTCFullYear(), 40);
function noteMinistry(m, f, v) { if (!(v > 0)) return; const B = ledgerYear().by, x = B[m] = B[m] || { opex: 0, capex: 0, grants: 0 }; x[f] = (x[f] || 0) + v; }
function ledgerWeek(a) {
  const d = dateOf(Math.max(0, state.day - 1)), L = ledgerState();
  const I = { tax: a.tax + (a.dividendTax || 0), customs: (a.customs || 0) - (a.guarantee || 0), quay: a.quay, exportDuty: a.exportDuty, dividends: a.dividends, corporateTax: a.corporateTax, stateSales: a.stateSales + a.cartage, others: (a.exports || 0) + (a.reserveSales || 0) + (state.wk.shares || 0), endowment: a.endowment };
  const O = { opex: a.opex - (a.adminBudget || 0) + (a.adminBuys || 0), subsidies: a.subsidies, interest: a.interest, penalties: a.penalties, loanPaid: a.loanPaid, works: a.works, stateBuys: a.stateBuys, imports: a.imports, others: a.other, foreign: a.foreign, capital: a.capital || 0, adv: (a.advances || 0) - (a.advanceRepaid || 0), dgrants: a.districtGrants, repay: a.repay };
  for (const r of [ledgerRow(L.months, d.getUTCFullYear() * 100 + d.getUTCMonth(), 24), ledgerRow(L.years, d.getUTCFullYear(), 40)]) {
    for (const k in I) if (I[k]) r.in[k] = (r.in[k] || 0) + I[k];
    for (const k in O) if (O[k]) r.out[k] = (r.out[k] || 0) + O[k];
    r.borrowed += a.borrowed || 0; r.weeks++; r.cash1 = state.treasury; if (r.cash0 === undefined) r.cash0 = r.weeks === 1 ? state.treasury - Object.values(I).reduce((t, v) => t + (v || 0), 0) + Object.values(O).reduce((t, v) => t + (v || 0), 0) - (a.borrowed || 0) : null;
  }
  { const Y = L.years[0], V = voteNow(); if (Y.k === gameDate().getUTCFullYear()) { Y.spent = Object.fromEntries(budgetKeys().map(k => [k, Math.round(budgetSpent(k))])); // ce que chaque budget a dépensé, et ce qui était voté : gardé avec l'année (27 décembre 2026)
    if (V) { const P = planOf(Y.k), B = P && P.budget; Y.vote = { by: Object.fromEntries(Object.entries(V.by).map(([m, x]) => [m, { opex: Math.round(x.opex || 0), capex: Math.round(x.capex || 0) }])), lines: Object.fromEntries(budgetKeys().map(k => [k, Math.round(budgetVoted(k) || 0)])), districts: V.districts || 0, reserve: V.reserve || 0, borrow: V.borrow || 0, envelope: V.envelope || 0, own: B ? Math.round(B.own || 0) : null, endowment: B ? Math.round(B.endowment || 0) : null }; } } }
  for (const m in MINISTRY_OPEX) noteMinistry(m, 'opex', opexRunning(m) / WEEKS_PER_MONTH);
  if (a.districtGrants > 0) noteMinistry('interior', 'grants', a.districtGrants);
}

// ================= Audit de la monnaie =================
// Comptes en monnaie du pays : Trésor, entreprises publiques, Société de distribution, sociétés privées, commerçants,
// ménages (épargne thésaurisée, réserve privée, revenus reçus pas encore dépensés), propriétaires (bénéfices à verser).
// Les créances entre agents du pays (obligations, avances, prêts aux sociétés, arriérés) ne sont pas de la monnaie.
// Chaque mois : somme des comptes = somme du mois précédent + or entré − or sorti. Tout écart est une création
// (ou une destruction) de monnaie : il s'affiche aux Finances et dans la console, avec l'étape de la semaine où il apparaît.
const EXT_LABELS = {
  endowment: 'Dotation de la commission', exports: 'Exportations', loans: 'Prêts étrangers reçus', immigrants: 'Épargne apportée par les immigrants',
  imports: 'Importations (État, Société, commerçants)', loanPaid: 'Prêts étrangers remboursés (principal)', loanInterest: 'Intérêts payés à l’étranger',
  demurrage: 'Surestaries des navires au mouillage',
  penalties: 'Pénalités commerciales', guarantee: 'Douane saisie par un prêteur', foreign: 'Missions, passages et études à l’étranger',
  investment: 'Capitaux étrangers investis', houseProfit: 'Bénéfices renvoyés par les maisons de commerce',
  finBack: 'Placements étrangers rendus',
  arms: 'Armes achetées à l’étranger', raids: 'Pillages de bandes venues de la frontière', departures: 'Épargne emportée au départ', remittances: 'Envois des travailleurs sous contrat',
};
const AUDIT_STEPS = {
  between: 'Décisions du joueur entre deux semaines (commandes, dossiers, prêts, recapitalisations)',
  updateDistricts: 'Districts', districtsWeek: 'Districts (relevé du mois, mensualités)', districtLoansWeek: 'Districts (emprunts à l’épargne)', updateLabor: 'Marché du travail', advanceShips: 'Navires en mer',
  immigrate: 'Immigration (épargne apportée ou emportée)', progressMissions: 'Missions (frais à l’étranger)', merchantsWeek: 'Commerçants (places, réassort)', landWeek: 'Espace (forêt, poisson, terres)', refugeeCampsWeek: 'Camps de réfugiés (vivres)', negotiationAnswers: 'Réponses des négociations', foreignVisits: 'Missions étrangères',
  roadsWeek: 'Entretien des routes', unloadPort: 'Déchargement (droits de quai)', bourseWeek: 'Bourse de district (avances aux entreprises publiques et aux centrales)', centralesWeek: 'Centrales de la bourse (livraisons, remboursements)', logistics: 'Logistique, importations et exportations',
  transportGoods: 'Charroi et cabotage', transportWeek: 'Société des charrettes de Rasi (salaires, charrettes)', riverWeek: 'Transports fluviaux (bateliers, chalands)', localEmployment: 'Emploi par case', railWeek: 'Chemins de fer (équipes, charbon, matériel)', ateliersWeek: 'Ateliers et Chantiers', produce: 'Production (salaires, intrants, charroi des entreprises)',
  households: 'Ménages et commerçants (revenus, panier, impôt, importations privées)', vacancies: 'Postes vacants',
  housingWeek: 'Logement (achats de bois par les ménages, abris du quai)',
  agenciesWeek: 'Agences des grands programmes', leviesWeek: 'Levées', sharesWeek: 'Ouvertures de capital', exchangeWeek: 'La Bourse (paie, aide du Trésor)',
  adminWeek: 'Achats de l’administration (meubles, uniformes et bois scié)',
  reserveReleaseWeek: 'Réserve stratégique (déblocages vendus à la Société nationale)', reserveBuyWeek: 'Réserve stratégique (achats au marché)',
  researchWeek: 'Recherche (programmes, modernisation des sociétés privées)',
  workSites: 'Chantiers (salaires, matériaux, vivres des camps)', settleStateUse: 'Rapprochement des stocks',
  treasuryAdvances: 'Avances du Trésor aux entreprises', firmsOverdraft: 'Découverts des sociétés privées',
  poolYearWeek: 'Épargne populaire (clôture de l’année)', payDividends: 'Fin de mois (dividendes, sociétés privées, prêts, contrats)', payAndCollect: 'Paiements du Trésor (recettes, dépenses, dette)', leviesWeek: 'Levées publiques (souscriptions)',
};
function ensureMoneyState() {
  if (!state.traders) state.traders = { cash: 0, loan: 0 };
  if (!state.purse) state.purse = { wages: 0, profits: 0, indep: 0, svcN: 0, svcQ: 0, svcT: 0, svcD: 0 };
  if (state.hoard === undefined) state.hoard = 0;
  if (state.ownersCash === undefined) state.ownersCash = 0;
  if (state.arrears === undefined) state.arrears = 0;
  // Rapports annuels (lot 5) : ils avaient pris le nom des comptes rendus des missions (state.reports), ce qui figeait la partie
  // à la première négociation ; ils passent sous state.yearReports
  if (state.reports && !Array.isArray(state.reports)) { state.yearReports = state.reports; state.reports = []; }
  if (state.tradePolicy && Object.keys(state.tradePolicy).some(k => GOODS[k] && !TRADE_FAMILIES[k])) {
    const old = state.tradePolicy, order = ['open', 'capped', 'closed'], fams = {};
    for (const [g, p] of Object.entries(old)) {
      const f = GOODS[g] ? familyOf(g) : TRADE_FAMILIES[g] ? g : null;
      if (!f) continue;
      const P = fams[f] = fams[f] || {};
      if (p.regime && order.indexOf(p.regime) > order.indexOf(P.regime || 'open')) P.regime = p.regime;
      if (p.duty != null) P.duty = Math.max(P.duty ?? 0, p.duty);
      if (p.safetyWeeks) P.safetyWeeks = Math.max(P.safetyWeeks || 0, p.safetyWeeks);
      if (p.cap && GOODS[g]) P.cap = (P.cap || 0) + p.cap * GOODS[g].importPrice;
    }
    state.tradePolicy = fams; state.policyMonth = {};
  }
  // Un quai sauvage achevé qui n'est plus un port (le port moderne bâti ailleurs l'effaçait) : il redevient un point d'arrivée.
  // S'il avait été bâti dans un entrepôt, il prend son propre dépôt : l'entrepôt reste un entrepôt
  for (const p of state.projects) {
    const e = (PROJECTS[p.type] || {}).effect;
    let d = depotById(p.depotId);
    if (p.status !== 'done' || !e || !e.jetty || !d || isPortDepot(d)) continue;
    if (d.warehouse) {
      const w = d, share = Math.floor((w.carts || 0) / 2); // le quai prend la moitié des charrettes de l'entrepôt dont il sort
      d = { id: state.nextId++, name: `Quai sauvage ${dePlace(cellAt(d.x, d.y))}`, x: d.x, y: d.y, stock: {}, carts: share };
      w.carts = (w.carts || 0) - share;
      state.depots.push(d);
      p.depotId = d.id;
    }
    d.warehouse = true; d.reserve = d.reserve || {}; d.carts = d.carts || 0;
    if (d.name === 'Plage de débarquement') d.name = `Quai sauvage ${dePlace(cellOf(d))}`;
    state.extraPorts = state.extraPorts || [];
    state.extraPorts.push({ depotId: d.id, level: 'jetty', unloadTPerWeek: e.jetty, anchorage: findAnchorage(state.cells, d), lastUnloadedT: 0, built: false, jetty: true });
  }
  // Entrepôts, bâtiments à part (parties antérieures) : chaque entrepôt payé redevient un bâtiment
  const restoreWarehouse = (d, p) => {
    p.whRestored = true;
    const n = warehouses().filter(w => w.x === d.x && w.y === d.y && !isPortDepot(w)).length;
    state.depots.push({ id: state.nextId++, name: `Entrepôt ${dePlace(cellAt(d.x, d.y), n ? ' ' + (n + 1) : '')}`, x: d.x, y: d.y, stock: {}, warehouse: true, reserve: {}, capacity: WAREHOUSE.capacityT, carts: 0 });
  };
  const whProjects = d => state.projects.filter(x => x.status === 'done' && !x.whRestored && x.depotId === d.id && ((PROJECTS[x.type] || {}).effect || {}).warehouse);
  for (const P of allPorts()) {
    const d = depotById(P.depotId);
    if (!d) continue;
    // Un site installé dans le dépôt d'un port passe dans le dépôt des sites de la case (le port est un lieu de transit)
    const sites = state.facilities.filter(f => f.depotId === d.id);
    if (sites.length) {
      let s = state.depots.find(x => x.x === d.x && x.y === d.y && !x.mobile && !x.warehouse);
      if (!s) { s = { id: state.nextId++, name: `Exploitations ${dePlace(cellAt(d.x, d.y))}`, x: d.x, y: d.y, stock: {} }; state.depots.push(s); }
      for (const f of sites) f.depotId = s.id;
    }
    // Un entrepôt bâti sur la case d'un port (annexe des docks) ou avalé par un quai bâti sur sa case redevient un bâtiment à part
    for (const p of whProjects(d)) { if (d.annexes > 0) d.annexes -= 1; restoreWarehouse(d, p); }
  }
  // Un site primaire installé dans le dépôt d'un entrepôt passe dans le dépôt des sites de la case : son tampon est à lui
  for (const w of warehouses().filter(x => !isPortDepot(x))) {
    const sites = state.facilities.filter(f => f.depotId === w.id && bufferedSite(f));
    if (!sites.length) continue;
    let s = state.depots.find(x => x.x === w.x && x.y === w.y && !x.mobile && !x.warehouse);
    if (!s) { s = { id: state.nextId++, name: `Exploitations ${dePlace(cellAt(w.x, w.y))}`, x: w.x, y: w.y, stock: {} }; state.depots.push(s); }
    for (const f of sites) f.depotId = s.id;
  }
  // Un entrepôt qui n'est pas un port : le premier entrepôt bâti est le dépôt lui-même, les suivants (sans effet autrefois,
  // ou annexes d'un quai effacé) deviennent des bâtiments à part
  for (const d of warehouses().filter(w => !isPortDepot(w))) {
    const list = whProjects(d);
    if (!list.length) continue;
    list[0].whRestored = true;
    for (const p of list.slice(1)) restoreWarehouse(d, p);
    delete d.annexes;
  }
  // Rapports annuels (lot 5) : une partie antérieure commence ses relevés au chargement (premier rapport partiel)
  if (state.books === undefined && state.day > 0) initBooks();
  if (state.reportBase === undefined && state.day > 0) { state.reportBase = enterpriseTotals(); state.reportPartialFrom = state.day; }
  // Correctifs avant la v3 (lot 2) : l'ancien arrêt par ministère devient une suspension faute de fonds, chantier par chantier
  if (state.suspended) {
    for (const id of state.suspended) for (const p of state.projects) if (p.ministry === id && p.status === 'active' && p.type !== 'road' && !selfBuilt(p)) holdProject(p, 'treasury', 'Trésor vide');
    delete state.suspended;
  }
  if (state.pendingForeign === undefined) state.pendingForeign = 0;
  if (!state.ext) state.ext = { in: {}, out: {} };
  // Mise à jour « qualité de vie » : personnel de chantier embauché, renvoyés rappelables, licences, chômage technique
  if (!state.corpsStaff) state.corpsStaff = Object.fromEntries(Object.keys(state.corps).map(q => [q, state.corps[q]]));
  if (!state.corpsRecall) state.corpsRecall = {};
  if (!state.techIdle) state.techIdle = {};
  for (const x of state.firms || []) if (x.closed) { const f = facilityById(x.facilityId); if (f && !f.ruin) f.ruin = { since: state.day, firmName: x.name }; }
  // Patch 2, lot 6 (ajout) : les sites publics d'une partie antérieure reçoivent leur effectif de départ comme minimum
  for (const f of state.facilities) if (!f.firm && f.staffMin === undefined) f.staffMin = 0;
  // Phase 2 : gisements déjà reconnus, taille des gisements, sièges des ministères hérités d'une partie antérieure
  for (const c of state.cells) {
    if (c.surveyed && c.deposit && !c.found) { c.found = c.deposit; c.studied = true; }
    if (c.deposit && !c.depositSize) c.depositSize = depositSizeOf(state.seed, c);
    if (c.found && !c.foundSize) c.foundSize = c.depositSize;
  }
  delete state.surveys; // les prospections d'avant l'équipe permanente
  for (const d of state.depots || []) if (d.carts) d.carts = Math.round(d.carts);
  // Phase 6 : la société de transport reprend les charrettes d'une partie antérieure (capital versé par le Trésor)
  if (!state.snt && state.depots) { const c = createTransportCompany(); state.treasury -= c; }
  ensureLeaders();
  // Phase 3 : les logements d'une partie antérieure deviennent des places bâties (capitale, puis bourgs à hauteur de leurs habitants)
  if (!state.places) {
    state.places = { [idx(state.landing.x, state.landing.y)]: HOUSING.capitalStart };
    for (const t of state.towns) { const c = cellAt(t.x, t.y); const i = idx(c.x, c.y); state.places[i] = Math.max(state.places[i] || 0, Math.min(t.housing, c.pop)); }
  }
  if (!state.audit) {
    state.audit = { rows: [], steps: {}, month: gameDate().getUTCMonth(), lastM: 0, lastE: 0, start: null, weekGap: 0, totalGap: 0 };
    const m = moneyEffective(), e = extNet();
    Object.assign(state.audit, { lastM: m, lastE: e, start: { m, e, ...extTotals(), inK: { ...state.ext.in }, outK: { ...state.ext.out } } });
  }
}
const extIn = (k, v) => { if (v) state.ext.in[k] = (state.ext.in[k] || 0) + v; };
const extOut = (k, v) => { if (v) state.ext.out[k] = (state.ext.out[k] || 0) + v; };
const extTotals = () => ({ inT: Object.values(state.ext.in).reduce((t, v) => t + v, 0), outT: Object.values(state.ext.out).reduce((t, v) => t + v, 0) });
const extNet = () => { const x = extTotals(); return x.inT - x.outT; };
function moneyAccounts() {
  const P = state.purse || {};
  return {
    treasury: state.treasury,
    enterprises: Object.values(state.enterprises).reduce((t, e) => t + e.cash, 0),
    snd: state.snd.cash,
    snt: state.snt ? state.snt.cash : 0,
    ateliers: (state.ateliers || []).reduce((t, a) => t + a.cash, 0) + (state.btpGuests || []).reduce((t, a) => t + a.cash, 0), // et les entreprises de travaux du continent, pour l'argent qu'elles ont ici
    carriers: (state.stf ? state.stf.cash : 0) + (state.boats || []).reduce((t, B) => t + B.cash, 0) + (state.railLines || []).reduce((t, L) => t + L.cash, 0), // 12 décembre 2026 : la compagnie du fleuve (puis celles du rail)
    firms: (state.firms || []).reduce((t, x) => t + x.cash, 0),
    traders: ((state.traders || {}).cash || 0) + (state.merchants || []).reduce((t, x) => t + x.cash, 0)
      + Object.values(state.markets || {}).reduce((t, m) => t + merchantQueue(m).reduce((s, c) => s + c.cash, 0), 0),
    households: (state.hoard || 0) + state.debt.reserve + (P.wages || 0) + (P.profits || 0) + (P.indep || 0) + QS.reduce((t, q) => t + (P['svc' + q] || 0), 0) + urbanCash() + (state.housingPurse || 0),
    owners: (state.ownersCash || 0) + patrons().reduce((t, p) => t + p.purse, 0), // et la poche de chaque patron
    vc: state.vc ? state.vc.cash : 0, // le fonds des techniciens et des diplômés
    districts: (state.districts || []).reduce((t, d) => t + (d.cash || 0), 0), // lot A1 : la caisse de chaque district
    agencies: agencyCash(), // les agences des grands programmes et l'office du logement
    exchange: (state.exchange || {}).cash || 0, // les commissions de la Bourse
    centrales: centralCash(), // lot V4A-1c : les caisses des centrales de la bourse
  };
}
const MONEY_LABELS = { treasury: 'Trésor', enterprises: 'Entreprises publiques', snd: DISTRIBUTION.name, snt: NATIONAL_TRANSPORT.name, carriers: 'Fleuve et rail', ateliers: 'Ateliers et Chantiers', firms: 'Sociétés privées', traders: 'Commerçants',
  households: 'Ménages (épargne, réserve, revenus à dépenser)', owners: 'Patrons et propriétaires', vc: 'Fonds des techniciens et des diplômés', districts: 'Districts', centrales: 'Centrales de la bourse', exchange: 'La Bourse', agencies: 'Agences des programmes' };
const moneyTotal = () => Object.values(moneyAccounts()).reduce((t, v) => t + v, 0);
// Ce que le Trésor a déjà engagé ou gagné dans la semaine sans l'avoir encore payé ou encaissé (réglé au paiement de la semaine)
function pendingNet() {
  const F = state.wk || {};
  const tax = state.hh && state.hh.taxPending ? state.hh.tax + (state.hh.dtax || 0) : 0; // l'impôt de l'État et celui des districts, payés ensemble
  const own = tax + (F.customs || 0) + (F.quay || 0) - (F.quayState || 0) + (F.exportDuty || 0) + (F.dividends || 0) + (F.cartage || 0)
    + (F.stateSales || 0) + (F.corporateTax || 0) + (F.dividendTax || 0) - (F.guaranteeSeized || 0);
  return own + (F.advanceRepaid || 0) - (F.stateBuys || 0) - (F.adminBuys || 0) + (F.reserveSales || 0) - (F.penalties || 0) - (F.loanPaid || 0)
    - state.pendingImports - state.pendingOther - (state.pendingForeign || 0) - state.pendingCapital - state.pendingSubsidies - (state.pendingAdvances || 0) + state.pendingExports;
}
const moneyEffective = () => moneyTotal() + pendingNet();
function auditMark(step) {
  const A = state.audit;
  if (!A) return;
  const m = moneyEffective(), e = extNet();
  const r = (m - A.lastM) - (e - A.lastE);
  if (Math.abs(r) > 1e-6) { A.steps[step] = (A.steps[step] || 0) + r; A.weekGap += r; }
  A.lastM = m; A.lastE = e;
}
// Fin de semaine : si le mois a changé, on clôt le mois de l'audit
function auditWeek() {
  const A = state.audit;
  if (!A) return;
  A.lastWeekGap = A.weekGap; A.weekGap = 0;
  const month = gameDate().getUTCMonth();
  if (month === A.month) return;
  const end = { m: moneyEffective(), e: extNet(), ...extTotals(), inK: { ...state.ext.in }, outK: { ...state.ext.out } };
  const diffK = (now, was = {}) => Object.fromEntries(Object.keys(now).map(k => [k, now[k] - (was[k] || 0)]).filter(([, v]) => Math.abs(v) > 1e-6));
  const gap = (end.m - A.start.m) - (end.e - A.start.e);
  const steps = Object.entries(A.steps).filter(([, v]) => Math.abs(v) >= 0.5).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
  const accounts = moneyAccounts();
  const row = { day: state.day, label: dateOf(state.day - 8).toLocaleDateString('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' }),
    start: A.start.m, end: end.m, inflow: end.inT - A.start.inT, outflow: end.outT - A.start.outT, gap, steps,
    inK: diffK(end.inK, A.start.inK), outK: diffK(end.outK, A.start.outK),
    negatives: Object.entries(accounts).filter(([, v]) => v < -0.5) };
  A.rows.unshift(row);
  { const y = dateOf(state.day - 8).getUTCFullYear(), L = state.bopYears = state.bopYears || []; let r = L[0]; if (!r || r.y !== y) L.unshift(r = { y, inK: {}, outK: {}, inflow: 0, outflow: 0 }); L.length = Math.min(L.length, 40);
    for (const s of ['inK', 'outK']) for (const k in row[s]) r[s][k] = (r[s][k] || 0) + row[s][k]; r.inflow += row.inflow; r.outflow += row.outflow; }
  A.rows.length = Math.min(A.rows.length, AUDIT.months);
  A.totalGap += gap;
  if (Math.abs(gap) > AUDIT.tolerance) {
    const cause = steps.slice(0, 3).map(([k, v]) => `${AUDIT_STEPS[k] || k} : ${fmtSigned(v)}`).join(' ; ');
    console.warn(`[Audit de la monnaie] ${row.label} : écart de ${fmtSigned(gap)} (comptes ${fmt(A.start.m)} → ${fmt(end.m)}, or entré ${fmt(row.inflow)}, sorti ${fmt(row.outflow)}). Cause probable : ${cause || 'inconnue'}.`);
  }
  A.month = month;
  A.start = end;
  A.steps = {};
}
