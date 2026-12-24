'use strict';
// Rasi – ménages : revenus, panier, épargne, indépendants, répartition des actifs, logement et places.


// ================= Ménages et commerçants (agrégés) =================
// Part de la population dans des cases administrées : l'impôt n'est collecté que là
function adminShare() {
  let p = 0, a = 0;
  for (const c of state.cells) if (c.pop > 0) { p += c.pop; a += c.pop * Math.min(1, c.coverage); }
  return p ? a / p : 0;
}
// Travail indépendant : les terres et ateliers autour de la capitale, des bourgs et des hameaux
// Places d'indépendants : les hectares libres des cases habitées (capitale, bourgs, hameaux), 1 ha chacun
const indepHa = () => SPACE.independentHa * fxM('indepHa'); // hectares d'un indépendant (régime foncier)
const indepHarvestMonth = () => indepHa() * HOUSEHOLDS.independentTPerHaMonth * fxM('indepYield') * (1 - trampled()); // tonnes de vivres d'un indépendant par mois
const independentSlots = () => Math.floor(settlementCells().reduce((t, c) => t + freeHa(c) / indepHa(), 0));
const GROUP_ORDER_JOBS = ['founders', 'migrants', 'contract'];   // les résidents d'abord (fondateurs, puis migrants), les contractuels ensuite
const GROUP_ORDER_LAND = ['founders', 'migrants'];               // les fondateurs ont les terres
// Répartition des actifs de chaque groupe : salariés (par qualification), indépendants, chômeurs
function allocateLabor() {
  const out = {};
  for (const k in state.groups) out[k] = { salaried: {}, salariedN: 0, indep: 0, unemployed: 0, actives: groupActives(state.groups[k]), pop: groupPop(state.groups[k]), wages: 0 };
  const left = {};
  for (const k in state.groups) left[k] = { ...state.groups[k].actives };
  for (const q of QS) {
    let jobs = Math.min(postPool(q), state.labor ? state.labor.total[q] || 0 : 0) + (state.facilityWorkers[q] || 0) + merchantJobs(q) + (state.corps[q] ? corpsAtWork(q) : 0) + ((state.privateBuilders || {})[q] || 0) + researchHeld(q) + districtJobs(q);
    const want = GROUP_ORDER_JOBS.reduce((t, k) => t + (left[k][q] || 0), 0);
    const ratio = fxS('jobOrder', 'priority') === 'equal' && want > jobs ? jobs / want : 1; // égalité : chacun à proportion de ses actifs
    for (const k of GROUP_ORDER_JOBS) {
      const n = Math.min(jobs, (left[k][q] || 0) * ratio);
      out[k].salaried[q] = n;
      out[k].salariedN += n;
      out[k].wages += n * WAGES[q] / WEEKS_PER_MONTH;
      left[k][q] -= n;
      jobs -= n;
    }
  }
  // Supplément des contractuels, versé par l'Intérieur
  out.contract.wages += ((out.contract.salaried.N || 0) * WAGES.N + (out.contract.salaried.T || 0) * WAGES.T) * Math.max(0, state.channels.visiwani.wage - 1) / WEEKS_PER_MONTH;
  let slots = independentSlots();
  for (const k of GROUP_ORDER_LAND) {
    const free = Math.max(0, QS.reduce((s, q) => s + (left[k][q] || 0), 0) - (k === 'migrants' ? campActives() : 0)); // dans un camp de réfugiés, on n'a pas de champ
    out[k].indep = Math.min(slots, free);
    slots -= out[k].indep;
  }
  state.indepLast = Object.values(out).reduce((t, x) => t + x.indep, 0);
  for (const k in out) out[k].unemployed = out[k].actives - out[k].salariedN - out[k].indep;
  return out;
}
// Revenus de la semaine par groupe : salaires, revenu des indépendants, et pour les fondateurs (propriétaires et commerçants)
// les bénéfices privés (loyers, charroi, marges, dividendes des sociétés). L'impôt porte sur les salaires et les bénéfices.
// Rien n'arrive par magie : les ménages ne dépensent que ce qu'ils ont reçu (la bourse de la semaine), payé par quelqu'un :
// salaires versés par l'État, les entreprises et les sociétés ; ventes des indépendants aux autres ménages ; bénéfices versés.
// Les salaires se répartissent entre les groupes selon leurs postes ; les ventes des indépendants selon leurs indépendants.
function groupIncomes(P = null) {
  const A = allocateLabor();
  P = P || estimatePurse(A);
  const share = adminShare() * efficiency('finance');
  const rate = state.taxRate * share * fxM('taxCollect');
  const dRate = districtRateEff() * share * fxM('taxCollect'), cover = districtCover(); // lot A1 : même facteur de collecte que l'impôt de l'État
  // Capitation (par actif) et impôt foncier (hectares des indépendants, places de logement) : base fiscale choisie à la fondation des Finances
  const placesAll = Object.values(state.places || {}).reduce((t, v) => t + v, 0), popAll = Object.values(A).reduce((t, a) => t + a.pop, 0) || 1;
  const totW = Object.values(A).reduce((t, a) => t + a.wages, 0), totI = Object.values(A).reduce((t, a) => t + a.indep, 0);
  const out = {}, black = blackShare(), held = totW > 0 ? P.wages * A.migrants.wages / totW * black * REFUGEES.black : 0; // travail au noir : ce que l'employeur garde
  for (const k in A) {
    const a = A[k];
    const wages = (totW > 0 ? P.wages * a.wages / totW : k === 'founders' ? P.wages : 0) - (k === 'migrants' ? held : 0);
    const independent = totI > 0 ? P.indep * a.indep / totI : k === 'founders' ? P.indep : 0;
    const profits = k === 'founders' ? P.profits + held : 0;
    const taxable = wages * (k === 'migrants' ? 1 - black : 1) + profits, income = wages + independent + profits;
    const direct = (fxA('capitation') * a.actives + fxA('landTax') * a.indep * indepHa() + fxA('landTaxPlace') * placesAll * a.pop / popAll) / WEEKS_PER_MONTH * share + (justiceFinesWeek() + schoolFeesWeek() + careFeesWeek()) * a.pop / popAll; // et les amendes des tribunaux, l'école payée par les familles
    const tax = Math.min(income, taxable * rate + direct); // jamais plus que le revenu
    const dtax = Math.min(Math.max(0, income - tax), taxable * dRate * cover); // lot A1 : l'impôt du district, sur la part de la population qui vit dans un district
    out[k] = { ...a, wages, profits, independent, income, taxable, direct, tax, dtax };
  }
  return out;
}
// Bourse estimée (prévisions, début de partie) : les salaires des postes pourvus, le revenu type des indépendants
function estimatePurse(A = allocateLabor()) {
  return { wages: Object.values(A).reduce((t, a) => t + a.wages, 0), indep: Object.values(A).reduce((t, a) => t + a.indep, 0) * HOUSEHOLDS.independentIncomeMonth * 0.2 / WEEKS_PER_MONTH, // l'indépendant mange surtout sa récolte
    profits: state.hh ? state.hh.profits || 0 : 0 };
}
function householdEstimate() {
  const G = groupIncomes();
  const sum = f => Object.values(G).reduce((s, x) => s + f(x), 0);
  return { groups: G, pop: sum(x => x.pop), actives: sum(x => x.actives), employed: sum(x => x.salariedN), independents: sum(x => x.indep),
    unemployed: sum(x => x.unemployed), wages: sum(x => x.wages), independent: sum(x => x.independent), profits: sum(x => x.profits),
    income: sum(x => x.income), taxable: sum(x => x.taxable), tax: sum(x => x.tax), dtax: sum(x => x.dtax || 0), direct: sum(x => x.direct || 0) };
}
// ---------- Logement (phase 3) ----------
// Places bâties par case (state.places) ; les lots disent combien on peut en bâtir sur la case
const placesAt = c => (state.places || {})[idx(c.x, c.y)] || 0;
const isCapital = c => c.x === state.landing.x && c.y === state.landing.y;
// Une case de ville : la capitale ou un bourg (lot R8 : on y bâtit en briques)
const urbanCell = c => !!c && (isCapital(c) || townsAt(c).length > 0);
const lotsAt = c => (isCapital(c) ? HOUSING.capitalLots : 0) + townsAt(c).reduce((t, x) => t + x.housing, 0) || HOUSING.unplannedLots;
// L'État est présent : un bâtiment public sur la case (bureau, entrepôt, port, site public, chantier public, bourg) ou une couverture non nulle
const statePresent = c => c.coverage > 0 || isCapital(c) || !!townAt(c) || state.offices.some(o => o.x === c.x && o.y === c.y)
  || state.depots.some(d => d.x === c.x && d.y === c.y && d.warehouse) || state.facilities.some(f => f.x === c.x && f.y === c.y && !f.firm && !f.ruin)
  || state.projects.some(p => p.x === c.x && p.y === c.y && p.status === 'active' && !p.private);
// Où les ménages peuvent bâtir : les cases habitées où l'État est présent, qui manquent de places et ont des lots
function housingSites() {
  return state.cells.filter(c => c.pop > 0 && statePresent(c)).map(c => ({ c, deficit: c.pop - placesAt(c), room: lotsAt(c) - placesAt(c) }))
    .filter(x => x.deficit > 0 && x.room > 0).sort((a, b) => (isCapital(b.c) - isCapital(a.c)) || b.deficit - a.deficit);
}
// Lot V4-B6 : le comptoir de dépannage de la Société disparaît ; les matériaux du logement s'achètent chez les marchands de matériaux du marché de la case (vente au détail), qui
// s'approvisionnent à la centrale d'achat de leur ville, donc à la bourse
const placeCost = () => Object.entries(HOUSING.perPlace).reduce((t, [g, q]) => t + q * sndPrice(g), 0); // estimation affichée
const priceNear = (c, g) => materialPriceNear(c, g);
const availableNear = (c, g) => materialAvailableNear(c, g);
// Chaque semaine : les ménages bâtissent des places là où il en manque (épargne et bois permettant), entretiennent le stock ;
// le quai entretient ses abris. Sans épargne ou sans bois : habitat précaire (mécontentement, déjà compté).
function housingWeek() {
  const H = HOUSING, P = state.places = state.places || {};
  const rec = state.housingWk = { built: 0, builtDurable: 0, cost: 0, upkeep: 0, upkeepDurable: 0, upkeepCost: 0, decayed: 0, why: null, quay: 0, quayShort: 0, durableShort: null };
  // La bourse du logement : le poste logement du panier de la semaine (plus l'épargne n'y entre plus)
  let budget = Math.max(0, state.housingPurse || 0);
  state.housingPurse = 0;
  const spend = v => { budget -= v; };
  // 1. Entretien d'abord (sinon les places se dégradent) : 5 % par an des places en bois, 1 % par an des places en briques (lot R8)
  const PD = state.placesDurable = state.placesDurable || {};
  const total = Object.values(P).reduce((t, n) => t + n, 0);
  if (total > 0) {
    let done = 1;
    for (const [i, n] of Object.entries(P)) {
      const c = state.cells[i], dur = Math.min(PD[i] || 0, n);
      for (const [kind, count, recipe, yearRate] of [['wood', n - dur, H.perPlace, H.upkeepYear], ['durable', dur, H.durable.perPlace, H.durable.upkeepYear]]) {
        const need = count * yearRate / WEEKS_PER_YEAR;
        if (need <= 1e-9) continue;
        let ok = 1;
        for (const [g, q] of Object.entries(recipe)) {
          const want = need * q, can = Math.min(want, availableNear(c, g), budget / Math.max(1e-9, materialPriceNear(c, g)));
          const r = buyMaterials(c, g, can, budget, want);
          spend(r.paid); rec.upkeepCost += r.paid;
          gflow(g, 'housing', r.got);
          ok = Math.min(ok, want > 0 ? r.got / want : 1);
        }
        const lost = need * (1 - ok);
        if (lost > 1e-9) { P[i] = Math.max(0, P[i] - lost); if (kind === 'durable') PD[i] = Math.max(0, (PD[i] || 0) - lost); rec.decayed += lost; }
        rec.upkeep += need * ok;
        if (kind === 'durable') rec.upkeepDurable += need * ok;
        done = Math.min(done, ok);
      }
    }
    if (done < 0.999) rec.why = 'entretien incomplet : matériaux ou épargne manquent, des places se dégradent';
  }
  spend(rec.lease = leasePay(Math.max(0, budget))); // les maisons en crédit-bail de l'office du logement
  // 2. Construction : les places qui manquent (avec une petite marge pour les arrivants), là où l'État est présent
  const hs = housingState();
  let want = Math.min(H.maxPlacesPerWeek, Math.max(0, Math.ceil(hs.pop * (1 + H.vacancy) - hs.usable)));
  for (const x of housingSites()) {
    if (want <= 0) break;
    const costOf = recipe => Object.entries(recipe).reduce((t, [g, q]) => t + q * materialPriceNear(x.c, g), 0); // au prix le plus haut à portée : les ménages ne dépensent jamais plus que leur poste logement
    const plan = Math.min(want, x.deficit + Math.ceil(x.c.pop * H.vacancy), x.room);
    // Lot R8 : en ville, des places en briques quand les briques, les planches et le calcaire sont à portée pour au moins quelques places
    // et que le poste logement les paie ; sinon en bois. Une demande de briques bloquée reste un signal pour les marchands de matériaux.
    let durable = false;
    if (urbanCell(x.c) && plan > 0) {
      const D = H.durable.perPlace, few = Math.min(plan, H.durable.minPlaces);
      const short = Object.entries(D).filter(([g, q]) => availableNear(x.c, g) < q * few);
      const afford = budget >= costOf(D); // au moins une place en briques payée par le poste logement de la semaine
      if (!short.length && afford) durable = true;
      else if (afford) {
        for (const [g, q] of short) buyMaterials(x.c, g, 0, 0, plan * q);
        rec.durableShort = `places en briques en ${cellName(x.c)} : ${short.map(([g]) => `${GOODS[g].name.toLowerCase()} ${qtyLabel(g, availableNear(x.c, g))} à portée`).join(', ')} ; bâti en bois en attendant`;
      } else rec.durableShort = rec.durableShort || `places en briques en ${cellName(x.c)} : poste logement des ménages insuffisant ; bâti en bois`;
    }
    const recipe = durable ? H.durable.perPlace : H.perPlace, unit = costOf(recipe);
    let n = Math.min(plan, Math.floor(budget / Math.max(1e-9, unit)));
    const nWanted = n;
    for (const [g, q] of Object.entries(recipe)) n = Math.min(n, Math.floor(availableNear(x.c, g) / q));
    // Des places qu'on ne peut pas bâtir faute de matériaux à portée : la demande reste, c'est le signal des marchands (et de la Société nationale)
    if (n < nWanted) for (const [g, q] of Object.entries(recipe)) buyMaterials(x.c, g, 0, 0, (nWanted - n) * q);
    if (n <= 0) {
      rec.why = rec.why || (budget < unit ? 'poste logement des ménages insuffisant' : `matériaux à portée insuffisants en ${cellName(x.c)} (${Object.keys(recipe).map(g => `${GOODS[g].name.toLowerCase()} ${qtyLabel(g, availableNear(x.c, g))}`).join(', ')})`);
      continue;
    }
    for (const [g, q] of Object.entries(recipe)) {
      const r = buyMaterials(x.c, g, n * q, budget);
      spend(r.paid); rec.cost += r.paid;
      gflow(g, 'housing', r.got);
    }
    const key = idx(x.c.x, x.c.y);
    P[key] = placesAt(x.c) + n;
    if (durable) { PD[key] = (PD[key] || 0) + n; rec.builtDurable += n; }
    rec.built += n;
    want -= n;
  }
  if (!rec.built && !rec.why && want > 0 && hs.total > 0) rec.why = housingSites().length ? 'rien à bâtir cette semaine' : 'les sans-logis vivent hors de la présence de l’État (pas de lots où bâtir)';
  // 3. Le loyer : payé aux propriétaires fondateurs par les seuls ménages locataires (contractuels, migrants) ; le reste est épargné
  {
    const pop = Object.values(state.groups).reduce((t, g) => t + groupPop(g), 0);
    const tenants = pop > 0 ? (groupPop(state.groups.contract) + groupPop(state.groups.migrants)) / pop : 0;
    const left = Math.max(0, budget), rentPaid = left * tenants; state.houseLeft = state.houseLeft === undefined ? left : state.houseLeft * 0.9 + left * 0.1; // ce qui reste du poste logement, lissé : de quoi prendre un crédit
    toHH('profits', rentPaid, 'rent');
    const land = districtsLandTax(rentPaid); // lot C : l'impôt foncier du district, pris sur les loyers des propriétaires
    state.purse.profits -= land;
    rec.landTax = land;
    state.debt.reserve += left - rentPaid;
    rec.rent = rentPaid;
    budget = 0;
  }
  // 4. Le quai : abris et magasins en planches, payés par le Commerce
  for (const Pt of allPorts()) {
    const need = quayShed(Pt) / WEEKS_PER_MONTH;
    if (need <= 0) { Pt.shedShort = false; continue; }
    const d = depotById(Pt.depotId);
    const r = publicTake(d, 'sawnWood', need), k = r.got; // lot V4-B6 : le bois des abris vient de la centrale d'achat public
    if (k > 1e-9) { flow('stateBuys', r.paid); gflow('sawnWood', 'state', k); }
    rec.quay += k;
    Pt.shedShort = k < need * 0.5;
    if (Pt.shedShort) rec.quayShort += need - k;
  }
  // Statistiques du mois
  const M = state.housingMonth = state.housingMonth || { built: 0, cost: 0, decayed: 0 };
  M.builtDurable = (M.builtDurable || 0) + rec.builtDurable;
  M.built += rec.built; M.cost += rec.cost + rec.upkeepCost; M.decayed += rec.decayed;
}
// Logement : les places bâties, puis les camps (en service ou laissés). Les derniers arrivés logent les derniers.
function housingState() {
  const capacity = Object.values(state.places || {}).reduce((s, n) => s + n, 0)
    + state.projects.reduce((s, p) => s + (!p.camp ? 0 : p.camp.status === 'hamlet' ? maxWorkers(p) : p.camp.status === 'active' ? p.camp.occupants || 0 : 0), 0) + campPeople() + landPeople();
  // Une place ne loge que ceux qui vivent sur sa case : les places vides d'une case ne logent pas les habitants d'une autre
  const campsAt = {};
  for (const p of state.projects) if (p.camp && p.camp.status === 'hamlet') { const i = idx(p.x, p.y); campsAt[i] = (campsAt[i] || 0) + maxWorkers(p); }
  let usable = state.projects.reduce((s, p) => s + (p.camp && p.camp.status === 'active' ? p.camp.occupants || 0 : 0), 0);
  state.cells.forEach((c, i) => { if (c.pop > 0) usable += Math.min(c.pop, placesAt(c) + (campsAt[i] || 0) + refugeeShelter(i)); });
  let left = usable;
  const precarious = {};
  let pop = 0;
  for (const k of ['founders', 'contract', 'migrants']) {
    const n = groupPop(state.groups[k]);
    pop += n;
    precarious[k] = Math.max(0, n - left);
    left = Math.max(0, left - n);
  }
  const total = Object.values(precarious).reduce((s, n) => s + n, 0);
  return { capacity, usable, pop, free: Math.max(0, capacity - pop), precarious, total, risk: pop ? total / pop : 0 };
}
const retailPrice = g => marketPrice(g) * (1 + TRADERS.margin);
// Les poêles à charbon (22 décembre 2026) : les familles qualifiées en achètent quand le charbon minéral chauffe pour moins cher que le bois, chez les marchands de matériaux.
// state.stoves : les poêles en service ; la part des habitants qu'ils chauffent achète du charbon au lieu du bois
function stoveFuel(energy) {
  const out = { spent: 0 }, pop = totalPopulation(); if (!(energy > 0) || !(pop > 0) || !coalAround() || marketRetail('coal') * COAL.per.rawWood > marketRetail('rawWood')) return out;
  const sum = qs => Object.values(state.groups).reduce((t, g) => t + qs.reduce((u, q) => u + (g.actives[q] || 0), 0), 0), all = sum(['N', 'Q', 'T', 'D']), target = all > 0 ? sum(['Q', 'T', 'D']) / all : 0, cover = Math.min(1, (state.stoves || 0) * COAL.stovePeople / pop);
  if (cover < target) { const T = shop(['tools'], energy * COAL.stoveBudget, { tools: (target - cover) * pop / COAL.stovePeople * COAL.stoveTools }, false, null); out.spent += T.spent; state.stoves = (state.stoves || 0) + (T.got.tools || 0) / COAL.stoveTools; gflow('tools', 'households', T.got.tools || 0); }
  if (cover > 0) { const C = shop(['coal'], (energy - out.spent) * cover, null, false, null); out.spent += C.spent; gflow('coal', 'households', C.got.coal || 0); }
  return out;
}
function households() {
  const B = HOUSEHOLDS.basket;
  // Les propriétaires des sociétés privées touchent leurs bénéfices au fil du mois
  const owners = Math.min(state.ownersCash, Math.max((state.privateIncomeMonth || 0) / WEEKS_PER_MONTH, state.ownersCash / 8, state.ownersCash > 1 ? 1 : 0));
  state.ownersCash -= owners;
  toHH('profits', owners, 'dividends');
  // Ce que les ménages ont reçu depuis la semaine dernière : ils le dépensent (ou l'épargnent) cette semaine
  const P = state.purse;
  state.purse = { wages: 0, profits: 0, indep: 0 };
  const G0 = groupIncomes(P);
  const sum = f => Object.values(G0).reduce((s, x) => s + f(x), 0);
  const h = { groups: G0, pop: sum(x => x.pop), actives: sum(x => x.actives), employed: sum(x => x.salariedN), independents: sum(x => x.indep),
    unemployed: sum(x => x.unemployed), wages: sum(x => x.wages), independent: sum(x => x.independent), profits: sum(x => x.profits),
    income: sum(x => x.income), taxable: sum(x => x.taxable), tax: sum(x => x.tax), dtax: sum(x => x.dtax || 0), dShares: districtTaxShares(), direct: sum(x => x.direct || 0) };
  const hs = housingState();
  // Besoin alimentaire : les ouvriers des camps mangent au camp
  const inCamps = state.projects.reduce((s, p) => s + (p.camp && p.camp.status === 'active' ? p.camp.occupants || 0 : 0), 0) + defenseCampAgents() + refugeesFed(); // les réfugiés nourris par l'État ; les agents des camps de la Défense mangent au camp (R13b)
  const atHome = h.pop > 0 ? Math.max(0, 1 - inCamps / h.pop) : 1;
  // Prix de détail à la tonne (les vivres se comptent en sacs, le poisson en kg)
  const pT = g => retailPrice(g) / GOODS[g].tons;
  const harvestWeek = indepHarvestMonth() / WEEKS_PER_MONTH; // récolte d'un indépendant
  // Chaque groupe fait son budget : l'alimentation d'abord, selon le besoin réel (unités de consommation) ;
  // les familles d'indépendants mangent leur récolte en nature et vendent le surplus ; le reste du revenu se partage selon le panier
  const G = {};
  const total = { disposable: 0, food: 0, rent: 0, energy: 0, goods: 0, mobility: 0, savings: 0, cutMobility: 0, cutEnergy: 0, needT: 0, drawn: 0, kindT: 0, surplusT: 0 };
  let remitted = 0;
  for (const k in h.groups) {
    const x = h.groups[k], grp = state.groups[k];
    const remit = k === 'contract' ? Math.max(0, x.income - x.tax - x.dtax) * IMMIGRATION.visiwani.remitShare : 0;
    remitted += remit;
    const disposable = Math.max(0, x.income - x.tax - x.dtax - remit);
    const uc = (x.actives * HOUSEHOLDS.ucActive + Math.max(0, x.pop - x.actives) * HOUSEHOLDS.ucDependent) * atHome;
    const needT = uc * HOUSEHOLDS.foodNeedTPerUCMonth / WEEKS_PER_MONTH;
    const kindShare = x.actives > 0 ? Math.min(1, x.indep / x.actives) : 0; // ménages d'indépendants
    const kindT = Math.min(needT * kindShare, x.indep * harvestWeek);
    const surplusT = Math.max(0, x.indep * harvestWeek - kindT);
    const fishPT = typeof marketRetail === 'function' ? marketRetail('fish') / GOODS.fish.tons : pT('fish');
    // Lot R5 : une part en poisson, en viande (achetée d'abord, même plus chère) et en lait (compté à sa valeur nourrissante : 1 litre = 0,2 kg de vivres)
    const meatPT = typeof marketRetail === 'function' ? marketRetail('meat') / GOODS.meat.tons : pT('meat');
    const milkPT = (typeof marketRetail === 'function' ? marketRetail('milk') : retailPrice('milk')) / (HOUSEHOLDS.milkFoodKgPerLitre / 1000);
    const dairyPT = (typeof marketRetail === 'function' ? marketRetail('dairy') : retailPrice('dairy')) / (HOUSEHOLDS.dairyFoodKgPerKg / 1000);
    const oilPT = typeof marketRetail === 'function' ? marketRetail('palmOil') / GOODS.palmOil.tons : pT('palmOil');
    const foodShare = 1 - HOUSEHOLDS.fishShare - HOUSEHOLDS.meatShare - HOUSEHOLDS.milkShare - HOUSEHOLDS.dairyShare - HOUSEHOLDS.oilShare;
    const needCost = Math.max(0, needT - kindT) * (foodShare * pT('food') + HOUSEHOLDS.fishShare * fishPT + HOUSEHOLDS.meatShare * meatPT + HOUSEHOLDS.milkShare * milkPT + HOUSEHOLDS.dairyShare * dairyPT + HOUSEHOLDS.oilShare * oilPT);
    let food = Math.min(disposable, needCost);
    // Revenu trop juste : l'épargne du groupe (thésaurisée, puis la réserve privée) paie le reste des vivres
    const gap = needCost - food;
    const drawn = Math.max(0, Math.min(gap, grp.savings, state.hoard + state.debt.reserve - total.drawn));
    grp.savings -= drawn;
    food += drawn;
    const rest = Math.max(0, disposable - Math.min(disposable, needCost));
    const rent = rest * B.rent, energy = rest * B.energy, goods = rest * B.goods, savings = rest * B.savings, mobility = rest * B.mobility;
    G[k] = { disposable, needT, food, savings, drawn, kindShare, kindT, uc, needCost };
    for (const [key, v] of Object.entries({ disposable, food, rent, energy, goods, mobility, savings, needT, drawn, kindT, surplusT, needCost })) total[key] = (total[key] || 0) + v;
  }
  { const fromHoard = Math.min(state.hoard, total.drawn); state.hoard -= fromHoard; state.debt.reserve -= total.drawn - fromHoard; } // l'épargne retirée
  extOut('remittances', remitted);
  const needT = total.needT;
  let food = total.food, energy = total.energy, goods = total.goods, savings = total.savings;
  const rent = total.rent, mobility = total.mobility, disposable = total.disposable;
  const cutMobility = 0, cutEnergy = 0;

  let traderSales = 0;
  // Alimentation achetée chez les commerçants (en tonnes) : vivres (sacs) et poisson (kg), le moins cher à la tonne d'abord.
  // Le surplus des indépendants passe par les commerçants de vivres (ils le leur achètent).
  const kindT = total.kindT;
  state.indepSurplus = qOf('food', total.surplusT);
  // Ce qu'il faut acheter (en tonnes), à proportion de l'argent qu'on y met
  const wantT = Math.max(0, total.needT - total.kindT) * (total.needCost > 0 ? Math.min(1, food / total.needCost) : 1);
  // D'abord la part de poisson (s'il y en a sur le marché), puis le reste au moins cher à la tonne
  const fishWantT = wantT * HOUSEHOLDS.fishShare;
  const F1 = shop(['fish'], Math.min(food, fishWantT * marketRetail('fish') / GOODS.fish.tons * 1.2), { fish: qOf('fish', fishWantT) }, false, null);
  // Puis la viande et le lait (s'il y en a) ; ce qui manque se mange en vivres, et compte comme demande non servie au marché
  const meatWantT = wantT * HOUSEHOLDS.meatShare, milkWantEqT = wantT * HOUSEHOLDS.milkShare, milkWantQ = milkWantEqT / (HOUSEHOLDS.milkFoodKgPerLitre / 1000);
  const M1 = shop(['meat'], Math.min(Math.max(0, food - F1.spent), meatWantT * marketRetail('meat') / GOODS.meat.tons * 1.2), { meat: qOf('meat', meatWantT) }, false, null);
  const oilWantT = wantT * HOUSEHOLDS.oilShare; // l'huile de palme rouge : une huile alimentaire (4 % du poids)
  const O1 = shop(['palmOil'], Math.min(Math.max(0, food - F1.spent - M1.spent), oilWantT * marketRetail('palmOil') / GOODS.palmOil.tons * 1.2), { palmOil: qOf('palmOil', oilWantT) }, false, null);
  const K1 = shop(['milk'], Math.min(Math.max(0, food - F1.spent - M1.spent - O1.spent), milkWantQ * marketRetail('milk') * 1.2), { milk: milkWantQ }, false, null);
  const milkEqT = (K1.got.milk || 0) * HOUSEHOLDS.milkFoodKgPerLitre / 1000;
  // Produits laitiers : du pays ou importés ; ce qui manque se mange en vivres
  const dairyWantQ = wantT * HOUSEHOLDS.dairyShare / (HOUSEHOLDS.dairyFoodKgPerKg / 1000);
  const D1 = shop(['dairy'], Math.min(Math.max(0, food - F1.spent - M1.spent - O1.spent - K1.spent), dairyWantQ * marketRetail('dairy') * 1.2), { dairy: dairyWantQ }, false, null);
  const dairyEqT = (D1.got.dairy || 0) * HOUSEHOLDS.dairyFoodKgPerKg / 1000;
  const F2 = shop(['food', 'fish'], food - F1.spent - M1.spent - O1.spent - K1.spent - D1.spent, { food: Math.max(0, wantT - tOf('fish', F1.got.fish || 0) - tOf('meat', M1.got.meat || 0) - tOf('palmOil', O1.got.palmOil || 0) - milkEqT - dairyEqT) }, true, 'food');
  const F = { spent: F1.spent + M1.spent + O1.spent + K1.spent + D1.spent + F2.spent, got: { food: F2.got.food || 0, fish: (F1.got.fish || 0) + (F2.got.fish || 0), meat: M1.got.meat || 0, milk: K1.got.milk || 0, dairy: D1.got.dairy || 0, palmOil: O1.got.palmOil || 0 } };
  const farmT = tOf('food', (F.got.food || 0)) - (F.aheadT || 0), fishT = tOf('fish', F.got.fish || 0), meatT = tOf('meat', F.got.meat || 0), oilT = tOf('palmOil', F.got.palmOil || 0), indepT = tOf('food', state.indepSold || 0), importT = 0;
  state.indepSold = 0;
  const unspentFood = Math.max(0, food - F.spent);
  savings += unspentFood; // vivres introuvables : l'argent reste
  traderSales += F.spent;
  // Le garde-manger : une fois la semaine servie, chaque groupe achète des vivres d'avance, sur l'épargne de la semaine puis sur son épargne ; un groupe qui ne paie pas sa semaine n'achète rien d'avance
  let ahead = 0, aheadDrawn = 0; {
    const unit = marketRetail('food') / GOODS.food.tons, L = [];
    for (const k in G) { const g = G[k], grp = state.groups[k], want = Math.max(0, g.needT - g.kindT); g.aheadT = grp.pantry || 0; if (!(want > 0) || g.food < g.needCost * 0.999) continue; const t = Math.min(Math.max(0, PANTRY.weeks * want - g.aheadT) * PANTRY.fill, (g.savings + Math.max(0, grp.savings)) / Math.max(1e-9, unit)); if (t > 0) L.push({ k, g, grp, t }); }
    const all = L.reduce((t, x) => t + x.t, 0), X = all > 0 ? shop(['food'], all * unit * 1.2, { food: qOf('food', all) }, true, 'food') : { spent: 0, got: {} }, gotA = tOf('food', X.got.food || 0);
    if (gotA > 0) for (const x of L) { const pay = X.spent * x.t / all, now = Math.min(pay, x.g.savings), old = Math.min(pay - now, Math.max(0, x.grp.savings)); x.g.savings -= now; savings -= now; x.grp.savings -= pay - now; aheadDrawn += pay - now; x.grp.pantry = (x.grp.pantry || 0) + gotA * x.t / all; }
    if (aheadDrawn > 0) { const h0 = Math.min(state.hoard, aheadDrawn); state.hoard -= h0; state.debt.reserve -= aheadDrawn - h0; }
    ahead = X.spent; traderSales += X.spent; F.got.food += X.got.food || 0; F.aheadT = gotA;
  }
  const boughtT = farmT + fishT + meatT + oilT + milkEqT + dairyEqT;
  let gotT = kindT + boughtT; // plus ce que les familles prennent dans leur garde-manger (ci-dessous)
  gflow('fish', 'households', F.got.fish || 0);
  gflow('meat', 'households', F.got.meat || 0);
  gflow('milk', 'households', F.got.milk || 0);
  gflow('dairy', 'households', F.got.dairy || 0);
  gflow('palmOil', 'households', F.got.palmOil || 0);
  spoilMerchants(); // le lait des commerçants ne se garde pas d'une semaine à l'autre ; relevé des périssables restants (perdus la semaine suivante)
  spoilEnd();
  gflow('food', 'indep', qOf('food', kindT));
  gflow('food', 'households', qOf('food', kindT) + (F.got.food || 0));
  // L'indépendant non vendu : sa famille le mange ou le garde (rien ne disparaît en monnaie)
  const indepPaid = { food: 0 }; // le surplus des indépendants qui reste (state.indepSurplus) est vendu aux commerçants de vivres (merchantWeek) ; l'invendu, la famille le mange ou le garde
  // Énergie : bois de chauffe chez les marchands de bois ; à défaut, ramassé et vendu par les indépendants
  const S0 = stoveFuel(energy), E = shop(['rawWood'], energy - S0.spent, null, false, 'materials');
  const regieT = E.got.rawWood || 0;
  traderSales += E.spent + S0.spent;
  indepPaid.wood = Math.max(0, energy - E.spent - S0.spent);
  gflow('rawWood', 'households', regieT);
  // Biens : savon (santé), un peu d'huile de palme, biens de consommation
  const goodsBudget = goods;
  const soapNeed = h.pop * HEALTH.soapKgPerPersonMonth / 1000 / WEEKS_PER_MONTH;
  const S1 = shop(['soap'], goods * 0.5, { soap: soapNeed }, false, 'goods');
  const soap = S1.got.soap || 0;
  goods -= S1.spent; traderSales += S1.spent;
  gflow('soap', 'households', soap);
  state.soapCoverage = soapNeed > 0 ? Math.min(1, soap / soapNeed) : 0;
  const S2 = shop(['palmOil'], goods * HOUSEHOLDS.palmShareOfGoods, null, false, 'goods');
  const palm = S2.got.palmOil || 0; goods -= S2.spent; traderSales += S2.spent;
  const S3 = shop(['consumerGoods'], goods, null, false, 'goods');
  const goodsGot = S3.got.consumerGoods || 0; traderSales += S3.spent;
  const goodsWant = goods / marketRetail('consumerGoods');
  gflow('consumerGoods', 'households', goodsGot);
  gflow('palmOil', 'households', palm);
  // Biens introuvables : les ménages se rabattent sur l'artisanat local (revenu des indépendants)
  indepPaid.crafts = Math.max(0, goods - S3.spent);
  state.debt.reserve += savings; // l'épargne alimente la réserve privée (dette locale)
  // Le poste logement va à la bourse du logement : entretien, construction, puis loyer des locataires (housingWeek)
  state.housingPurse = (state.housingPurse || 0) + rent;
  toHH('profits', mobility, 'services');
  toHH('indep', indepPaid.food + indepPaid.wood + indepPaid.crafts);

  // Par groupe : vivres obtenus (au prorata), épargne, mécontentement (chômage, faim, habitat précaire)
  const served = wantT > 0 ? Math.min(1, boughtT / wantT) : 1;
  for (const k in G) {
    const x = h.groups[k], g = G[k], grp = state.groups[k];
    let gotK = g.kindT + (total.food > 0 ? boughtT * g.food / total.food : 0); // sa part de ce qui s'est acheté, à proportion de ce qu'il y met
    { const eat = Math.min(grp.pantry || 0, Math.max(0, g.needT - gotK)); if (eat > 0) { grp.pantry -= eat; gotK += eat; g.fromPantry = eat; } } // la semaine où l'étal est vide
    g.coverage = g.needT > 0 ? Math.min(1, gotK / g.needT) : 1;
    const saved = g.savings + g.food * (1 - served);
    grp.savings += saved;
    g.unemployment = x.actives ? x.unemployed / x.actives : 0;
    g.precarious = hs.precarious[k];
    if (x.pop > 0) {
      // Le mécontentement monte vers un niveau fixé par la situation du groupe ; il retombe lentement quand elle s'améliore
      const target = clamp(DISCONTENT.unemployment * g.unemployment + DISCONTENT.hunger * (1 - g.coverage) + DISCONTENT.precarious * (hs.precarious[k] / x.pop) + fxA('discontent') + fxGroup(k) + justiceGrief() + inspectGrief() + refugeeGrief(k), 0, 100);
      const d = state.discontent[k] || 0;
      if (target > d) state.discontent[k] = d + (target - d) * DISCONTENT.rate;
    }
  }

  const pantryAte = Object.values(G).reduce((t, g) => t + (g.fromPantry || 0), 0); gotT = Math.min(Math.max(gotT, needT), gotT + pantryAte);
  const traderMargin = (state.merchants || []).reduce((t, x) => t + x.salesWeek * x.margin / (1 + x.margin), 0);
  state.hh = {
    ...h, disposable, needT, gotT, coverage: needT > 0 ? Math.min(1, gotT / needT) : 1, byGroup: G, housing: hs, week: state.week, taxPending: true,
    indepPaid, kindT, kindValue: kindT * marketPrice('food'), remitted,
    // Dépenses en monnaie : leur somme = revenu disponible + épargne puisée. La récolte mangée en nature n'y est pas.
    spent: { rent, food: food - unspentFood + ahead, energy, goods: goodsBudget, mobility, savings }, drawn: total.drawn + aheadDrawn, pantryAte,
    cuts: { mobility: cutMobility, energy: cutEnergy },
    supply: { indepT, farmT, fishT, meatT, oilT, milkEqT, milkL: F.got.milk || 0, dairyKg: F.got.dairy || 0, importT, regieT, palm, goodsGot },
    traderSales, traderMargin,
  };
  landIncomeWeek();
}
