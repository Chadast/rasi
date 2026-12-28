'use strict';
// Rasi – l'épargne commune (22 décembre 2026) : il n'y a pas de banque. L'épargne des habitants forme un seul lot (state.debt.reserve) qu'on remplit par étages :
// une réserve de sécurité jamais prêtée, des bons à un an pour la dépense courante de l'État, puis les obligations et les prêts longs.
// Et les levées : l'État n'emprunte plus tout seul pour bâtir. Une levée s'annonce, se souscrit pendant un mois, puis se rembourse à ceux qui ont prêté.
// Valeurs : POOL (data_institutions_publiques.js). État : state.pool, state.levies ; une obligation garde ses prêteurs (b.h : { qui, part }).

const poolState = () => state.pool || (state.pool = { since: state.day, ramp: 0, short: false });
// Un mois de revenu des habitants (moyenne de 13 semaines), et la réserve de sécurité que la loi demande ; une partie antérieure la remplit en deux ans
const poolIncome = () => { const h = state.history.slice(-13).filter(r => r.income > 0); return h.length ? h.reduce((t, r) => t + r.income, 0) / h.length * WEEKS_PER_MONTH : 0; };
const poolMonths = () => fxS('safetyMonths', POOL.months);
const poolRamp = () => { const P = poolState(); return P.ramp ? clamp((state.day - P.since) / 30.44 / P.ramp, 0, 1) : 1; };
const poolFloor = () => poolMonths() * poolIncome() * poolRamp();
const poolFree = () => Math.max(0, state.debt.reserve - poolFloor()); // ce qui peut encore se prêter
// Qui a prêté : une obligation sans liste est entièrement au lot
const bondShare = (b, who) => b.h ? b.h.filter(x => x.w === who).reduce((t, x) => t + x.s, 0) : who === 'pool' ? 1 : 0;
const poolBonds = () => state.debt.bonds.reduce((t, b) => t + b.principal * bondShare(b, 'pool'), 0);
const foreignBonds = () => state.debt.bonds.reduce((t, b) => t + b.principal * (b.h || []).filter(x => x.w.startsWith('ext:')).reduce((s, x) => s + x.s, 0), 0);
const poolLoans = () => ({ firms: (state.firms || []).filter(x => !x.closed).reduce((t, x) => t + Math.max(0, x.loan || 0), 0) + (state.ateliers || []).filter(a => a.lender === 'ep').reduce((t, a) => t + Math.max(0, a.loan || 0), 0) + btpAll().reduce((t, a) => t + epPaper(a), 0), districts: (state.districts || []).reduce((t, d) => t + (d.loans || []).reduce((s, l) => s + Math.max(0, l.bal || 0), 0), 0), traders: Math.max(0, (state.traders || {}).loan || 0), office: ((housingOffice() || {}).loans || []).reduce((t, l) => t + l.bal, 0) + officeBondsOf('ep'), ents: Object.values(state.enterprises).reduce((t, e) => t + epOwes(e), 0) + epOwes(state.snd || {}) });
const epOwes = e => (e.epLoans || []).reduce((t, l) => t + l.bal, 0); // ce qu'une entreprise publique doit à l'Épargne
const poolAssets = () => { const L = poolLoans(); return state.debt.reserve + poolBonds() + L.firms + L.districts + L.traders + L.office + L.ents + epShares() + poolBots() + poolLeases(); };
const poolOwed = () => Object.values(state.groups).reduce((t, g) => t + (g.savings || 0), 0) + (state.merchants || []).reduce((t, x) => t + (x.savings || 0), 0);
// Ce que l'État peut demander au lot aujourd'hui : il emprunte comme les autres
// L'Épargne n'est pas dirigée par l'État : elle protège l'argent des épargnants. Elle place par rang de sûreté, chaque rang et chaque emprunteur ont un plafond ; sans bon placement, l'argent reste en caisse
function poolPlaced() {
  const L = poolLoans(), S = state.debt.bonds.filter(b => b.kind === 'crédit de trésorerie').reduce((t, b) => t + b.principal * bondShare(b, 'pool'), 0), bons = btpAll().reduce((t, a) => t + (a.bons || []).reduce((s, b) => s + b.v * b.h.filter(h => h.k === 'ep').reduce((x, h) => x + h.s, 0), 0), 0), notes = btpAll().reduce((t, a) => t + epPaper(a), 0) - bons;
  return { short: S + bons, sci: poolLeases() + poolBots(), long: poolBonds() - S + notes + L.districts + L.office, firms: L.firms - bons - notes + L.ents + L.traders, shares: epShares() };
}
const poolTop = k => POOL.ranks[k].max * poolAssets();
// Ce qu'elle peut encore mettre dans un rang ; on : ce que cet emprunteur lui doit déjà ; big : l'État ou l'Office du logement
const poolRoom = (k, on = null, big = false) => Math.max(0, Math.min(poolFree(), Math.max(poolTop(k), POOL.least) - poolPlaced()[k], on === null ? Infinity : Math.max((big ? POOL.big : POOL.one) * poolAssets(), POOL.least) - on));
// Les prêts aux sociétés, par métier : un métier s'arrête à POOL.trade du rang ; ce qu'il doit déjà au-delà ne prend pas la place des autres
const tradeTop = () => Math.max(poolTop('firms') * POOL.trade, POOL.least);
const tradeLoans = () => { const T = {}; for (const x of state.firms || []) if (!x.closed && x.loan > 0) T[x.type] = (T[x.type] || 0) + x.loan; return T; };
const firmsRoom = () => { const top = tradeTop(), over = Object.values(tradeLoans()).reduce((t, v) => t + Math.max(0, v - top), 0); return Math.max(0, Math.min(poolFree(), Math.max(poolTop('firms'), POOL.least) - (poolPlaced().firms - over))); };
const firmRoom = type => { const owed = tradeLoans()[type] || 0; return Math.max(0, Math.min(firmsRoom(), owed > 0 ? tradeTop() - owed : Infinity)); }; // le premier prêt d'un métier passe, même quand l'Épargne est petite
// Pourquoi l'Épargne ne prête pas tout ce qu'une société demande (want), en clair
function firmLendWhy(type, p, want) {
  const name = FACILITIES[type].name.toLowerCase(), owed = tradeLoans()[type] || 0;
  if (poolFree() < want) return 'l’Épargne populaire n’a plus d’argent libre au-delà de sa réserve de sécurité';
  if (owed > 0 && tradeTop() - owed < want) return `l’Épargne a déjà prêté ${fmt(Math.round(owed))} à ce métier (${name}), et s’arrête à ${fmt(Math.round(tradeTop()))} par métier`;
  if (firmsRoom() < want) return `l’Épargne ne prête pas plus de ${fmtP(POOL.ranks.firms.max * 100)} % de ce qu’elle possède aux sociétés, et elle y est`;
  return 'le groupe doit déjà beaucoup à l’Épargne';
}
// ---------- L'endettement public (Charles, 28 décembre 2026) ----------
// Les emprunteurs publics lèvent seuls, sans feu vert emprunt par emprunt. La loi sur l'endettement dit qui compte, et la limite de l'année : une part du PIB, pour tous ceux qui comptent,
// en déduisant ce qu'ils rendent. Le joueur fixe aussi, s'il veut, ce que chacun peut lever dans l'année (state.debtPlan).
const DEBT_WHO = { etat: 'L’État', prog: 'Grands programmes', infra: 'Infrastructures logistiques', conc: 'Concessions', human: 'Capital humain', office: 'Office du logement', districts: 'Districts' };
// À qui est un emprunt : « agency:12 » un programme, « house:infra » une agence, « mgmt:3 » la société de gestion d'un port, qui est à l'agence des infrastructures
const useWho = use => { const [k, x] = String(use || '').split(':'); return k === 'agency' ? 'prog' : k === 'house' ? x : k === 'mgmt' ? 'infra' : 'etat'; };
const bondsFor = k => state.debt.bonds.reduce((t, b) => t + (useWho(b.use) === k ? b.principal : 0), 0);
const debtOwe = k => k === 'etat' ? bondsFor('etat') + activeLoans().reduce((t, l) => t + l.principal + l.arrears, 0) + (state.arrears || 0) + (state.penaltiesDue || 0)
  : k === 'prog' || AGENCY_NEW.includes(k) ? bondsFor(k) : k === 'office' ? (o => o ? officeDebt(o) : 0)(housingOffice()) : (state.districts || []).reduce((t, d) => t + (d.loans || []).reduce((s, l) => s + l.bal, 0), 0);
const debtCounts = k => k === 'etat' || k === 'prog' || chosenOption('finance', 'dette') === 'tout' || k !== 'districts' && chosenOption('finance', 'dette') === 'garantie' && !!fxS('guarantee', false);
const publicDebt = () => Object.keys(DEBT_WHO).reduce((t, k) => t + (debtCounts(k) ? debtOwe(k) : 0), 0); // celle que la loi compte, et que la Commission juge
const wholeDebt = () => Object.keys(DEBT_WHO).reduce((t, k) => t + debtOwe(k), 0);
// Ce que chacun doit de plus qu'au 1er janvier
function debtYear() { const y = gameDate().getUTCFullYear(); if (!state.dy || state.dy.y !== y) { state.dy = { y, s: Object.fromEntries(Object.keys(DEBT_WHO).map(k => [k, debtOwe(k)])) }; if (state.debtPlan && state.debtPlan.y < y) state.debtPlan = null; } return state.dy; }
const debtNet = k => debtOwe(k) - (debtYear().s[k] || 0);
const debtLimit = () => fxS('borrowCap', 0.07) * gdpYear(), debtUsed = () => Math.max(0, Object.keys(DEBT_WHO).reduce((t, k) => t + (debtCounts(k) ? debtNet(k) : 0), 0));
const levyWait = k => (state.levies || []).reduce((t, l) => t + (l.status === 'open' && useWho(l.use) === k ? l.amount : 0), 0); // les souscriptions ouvertes prennent déjà leur place
// Ce qu'un emprunteur peut encore lever d'ici le 31 décembre ; l'État peut toujours remplacer un emprunt qui arrive à terme
function debtCap(k) {
  const G = state.debtPlan && state.debtPlan.y === gameDate().getUTCFullYear() ? state.debtPlan.v[k] : undefined, mine = G === undefined ? AGENCY_NEW.includes(k) ? 0 : Infinity : G - Math.max(0, debtNet(k)) - (AGENCY_NEW.includes(k) ? levyWait(k) : 0), all = debtCounts(k) && gdpYear() > 0 ? debtLimit() - debtUsed() - Object.keys(DEBT_WHO).reduce((t, x) => t + (debtCounts(x) ? levyWait(x) : 0), 0) : Infinity;
  const roll = k === 'etat' ? state.debt.bonds.reduce((t, b) => t + (useWho(b.use) === 'etat' && dateOf(b.maturityDay).getUTCFullYear() <= gameDate().getUTCFullYear() ? b.principal : 0), 0) : 0;
  return Math.max(0, Math.min(mine, all) + roll);
}
function setDebtPlan(k, v) { const y = gameDate().getUTCFullYear(); debtYear(); if (!state.debtPlan || state.debtPlan.y !== y) state.debtPlan = { y, v: {} }; if (v === null) delete state.debtPlan.v[k]; else state.debtPlan.v[k] = Math.max(0, Math.round(v)); recordChoice('Finances', `emprunts de l’année, ${DEBT_WHO[k].toLowerCase()}`, v === null ? 'sans montant fixé' : fmt(Math.round(v))); }
// Ce que chacun demande à lever d'ici décembre
function debtAsk(k) {
  if (AGENCY_NEW.includes(k)) return houseNeed(k); if (k === 'etat') return Math.max(0, quarterLevy().left); if (k === 'prog') return agencies().reduce((t, a) => t + Object.values(a.toLevy || {}).reduce((s, v) => s + Math.max(0, v), 0), 0);
  if (k === 'districts') { const y = districtYearNow(); return (state.districts || []).reduce((t, d) => { const b = districtBudgetFor(d, y); return t + (b && b.voted ? Math.max(0, b.loanLeft || 0) : 0); }, 0); }
  const o = housingOffice(), P = o && o.plan; return P && P.status === 'run' ? Math.max(0, planUse(P).L.filter(x => x.k === 'levy' || x.k === 'intl').reduce((t, x) => t + x.use, 0) - (P.got.levy || 0) - (P.got.intl || 0)) : 0;
}
const levyRoom = (k = 'etat') => debtCap(k);
const levyNo = (use, amount = 0) => { const k = useWho(use), r = levyRoom(k); return amount > r + 1 ? `La loi limite les emprunts publics à ${fmt(fxS('borrowCap', 0.07) * 100)} % du PIB par an${state.debtPlan && (state.debtPlan.v || {})[k] !== undefined ? ', et vous avez fixé le montant de l’année' : ''} : il reste ${fmt(Math.round(r))}.` : ''; };
// En janvier, la Commission peut apprendre ce que la loi ne compte pas
function debtJanuary() {
  const y = gameDate().getUTCFullYear(), was = state.dyRead; debtYear(); state.dyRead = y; if (!was || was === y) return;
  const hid = wholeDebt() - publicDebt(), g = gdpYear(); if (hid > g * 0.1 && Math.random() < 1 / 3) { tutorFact('finance', -0.15, `La Commission apprend que des agences et les districts doivent ${fmt(Math.round(hid))}, que nos comptes ne montrent pas.`); addLog(`La Commission de tutelle a lu les livres des prêteurs : ${fmt(Math.round(hid))} de dettes ne figurent pas dans nos comptes.`); }
}
// Partie antérieure (SAVE_VERSION 139) : la règle d'emprunt devient une limite, dans la loi sur l'endettement public ; ce qui comptait compte encore, l'État seul
function migrateDebtLaw() {
  const F = ((state.foundings || {}).finance || {}).choices, M = { libre: 'sept', investir: 'cinq', plafond: 'trois' }; if (F) F.emprunt = M[F.emprunt] || F.emprunt; state.fxVersion = (state.fxVersion || 0) + 1;
  const C = state.council, old = ch => ch && Object.prototype.hasOwnProperty.call(ch, 'finance.emprunt'); if (C) { if (C.next) C.next.items = C.next.items.filter(i => !old(i.changes)); C.papers = (C.papers || []).filter(p => !old(p.changes)); C.decrees = (C.decrees || []).filter(d => !old(d.changes)); C.pledges = (C.pledges || []).filter(p => p.key !== 'finance.emprunt'); }
  state.dy = null; state.debtPlan = null; debtYear();
  addLog(`Loi sur l’endettement public : tous les emprunteurs publics dont la dette compte ont une limite commune, ${fmt(fxS('borrowCap', 0.07) * 100)} % du PIB par an. Aujourd’hui la loi ne compte que l’État : ${fmt(Math.round(publicDebt()))} affichés, ${fmt(Math.round(wholeDebt()))} dus en tout.`);
}
const poolStateRoom = () => poolRoom('long', poolBonds(), true);
// Les bons à un an : au plus quelques mois de dépenses courantes
const shortDebt = () => state.debt.bonds.filter(b => b.kind === 'crédit de trésorerie').reduce((t, b) => t + b.principal, 0);
const shortRoom = () => Math.min(poolRoom('short', poolBonds(), true), Math.max(0, fxS('creditCapMonths', DEBT.creditCapMonths) * monthlyExpenses() - shortDebt()));

// ---------- Les comptes de l'épargne populaire (23 décembre 2026) : elle se lit comme une banque ----------
// Bilan : à l'actif la caisse et les prêts, au passif les dépôts et les fonds propres (ce qui n'est à aucun épargnant ; ils paient les prêts perdus).
// Résultat de l'année : les intérêts reçus moins les prêts perdus. Le 1er janvier : impôt sur les sociétés, puis dividende aux épargnants
// (POOL.dividend du reste, impôt sur le revenu retenu), tant que les fonds propres gardent POOL.equity des dépôts ; le reste est réinvesti.
const poolEquity = () => poolAssets() - poolOwed();
const poolBook = () => { const P = poolState(), y = dateOf(Math.max(0, state.day - 1)).getUTCFullYear(); if (!P.book) P.book = { y, state: 0, firms: 0, districts: 0, recovered: 0, lost: 0 }; return P.book; };
const poolEarn = (k, v) => { if (v > 0) { const B = poolBook(); B[k] = (B[k] || 0) + v; } };
const poolResult = B => (B.state || 0) + (B.firms || 0) + (B.districts || 0) + (B.office || 0) + (B.ents || 0) + (B.recovered || 0) + (B.shares || 0) - (B.lost || 0) - (B.cost || 0);
// Ce que donnerait la clôture d'une année : impôt, dividende, impôt sur le dividende, part réinvestie
function poolShare(B, equity = poolEquity(), owed = poolOwed()) {
  const result = poolResult(B), tax = Math.max(0, result) * state.corporateTaxRate, net = result - tax;
  const dividend = clamp(equity - tax - POOL.equity * owed, 0, Math.max(0, net) * POOL.dividend), divTax = dividend * state.taxRate * adminShare() * efficiency('finance');
  return { result, tax, net, dividend, divTax, kept: net - dividend };
}
// Chaque semaine, avant les paiements du Trésor : au changement d'année, l'exercice se ferme
function poolYearWeek() {
  const P = poolState(), B = poolBook(), y = gameDate().getUTCFullYear();
  if (B.y >= y) return;
  const S = poolShare(B), take = Math.min(S.tax + S.divTax, Math.max(0, state.debt.reserve)), k = S.tax + S.divTax > 0 ? take / (S.tax + S.divTax) : 0;
  state.debt.reserve -= take; flow('corporateTax', S.tax * k); flow('dividendTax', S.divTax * k);
  const pay = S.dividend - S.divTax, W = [...Object.values(state.groups), ...(state.merchants || [])], all = W.reduce((t, g) => t + Math.max(0, g.savings || 0), 0);
  if (pay > 0 && all > 0) for (const g of W) g.savings = (g.savings || 0) + pay * Math.max(0, g.savings || 0) / all;
  P.years = [{ ...B, ...S, deposits: poolOwed(), equity: poolEquity() }, ...(P.years || [])].slice(0, POOL.keep);
  P.book = null; poolBook().y = y;
  if (Math.abs(S.result) >= 1) addLog(`Épargne populaire, exercice ${B.y} : ${S.result >= 0 ? `bénéfice de ${fmt(S.result)}, ${fmt(S.tax)} d’impôt, ${fmt(S.dividend)} de dividende aux épargnants, ${fmt(S.kept)} réinvestis` : `perte de ${fmt(-S.result)}, payée par les fonds propres`}.`);
}
// Le résultat d'un mois : ce que l'exercice a gagné depuis le mois d'avant (24 décembre 2026) ; quinze mois gardés
const POOL_KEYS = ['state', 'firms', 'districts', 'office', 'ents', 'shares', 'recovered', 'lost', 'cost'];
function poolMonthClose() {
  const P = poolState(), B = poolBook(), S = P.snap, d = dateOf(Math.max(0, state.day - 10)), out = { k: d.getUTCFullYear() * 100 + d.getUTCMonth() }, shut = S && S.y !== B.y ? (P.years || []).find(y => y.y === S.y) : null;
  if (S) { for (const k of POOL_KEYS) out[k] = S.y === B.y ? (B[k] || 0) - (S[k] || 0) : (shut ? (shut[k] || 0) - (S[k] || 0) : 0) + (B[k] || 0); out.result = poolResult(out); if (!(P.months || []).some(m => m.k === out.k)) P.months = [out, ...(P.months || [])].slice(0, 15); }
  P.snap = { y: B.y, ...Object.fromEntries(POOL_KEYS.map(k => [k, B[k] || 0])) };
}

// ---------- L'appel à projets de l'année (24 décembre 2026, décision de l'auteur) ----------
// Chaque mois de mars, l'Épargne annonce une somme et des thèmes, tirés de ce qui manque : logements, halles des districts, biens demandés sans vendeur.
// Pendant six mois, l'Office du logement, les districts, les groupes et les sociétés y répondent, en crédit ou en parts. Ce qui n'est pas pris reste en caisse.
const epCall = () => { const c = (poolState().callLog || [])[0]; return c && state.day < c.until ? c : null; };
const epCallRoom = () => { const c = epCall(); return c ? Math.max(0, Math.min(c.sum - c.spent, poolFree())) : 0; };
const epCallNote = (who, theme, kind, v) => { const c = epCall(); if (!c || !(v >= PROG.minProject)) return; // un petit prêt reste un crédit ordinaire, hors de l'appel
  const x = c.items.find(i => i.who === who && i.kind === kind); if (x) { x.v += v; x.day = state.day; } else c.items.push({ who, theme, kind, v, day: state.day }); c.spent += v; };
// Les biens demandés à la bourse sans vendeur, en valeur par mois
function goodsWanted() {
  const Q = {}; for (const B of allBourses()) for (const [g, w] of Object.entries(B.week || {})) if (GOODS[g] && !GOODS[g].well) { const q = Math.max(0, (w.demandQ || 0) - (w.offerQ || 0)); if (q > 0) Q[g] = (Q[g] || 0) + q; }
  return Object.entries(Q).map(([g, q]) => ({ g, v: q * marketPrice(g) })).filter(x => PRIVATE_TYPE_LIST.some(t => FACILITIES[t].output === x.g)).sort((a, b) => b.v - a.v).slice(0, PATRONS.ep.themes);
}
const shopsMissing = d => { const pops = marketPops(); return districtMarkets(d).reduce((t, m) => t + (placesTotal(m) ? (zoneTranches(m, 'shops', pops) + zoneTranches(m, 'homes', pops)) * MARKET.step : marketWorks(m, 'marketBase') ? 0 : 20), 0); };
function epCallMonth() {
  const P = poolState(), K = PATRONS.ep, G = gameDate(), y = G.getUTCFullYear();
  if (G.getUTCMonth() >= K.callMonth && G.getUTCMonth() < K.callMonth + 6 && P.callYear !== y && poolFree() * K.share >= K.callMin) {
    const hs = Math.round(housingState().total), sh = (state.districts || []).reduce((t, d) => t + shopsMissing(d), 0), W = goodsWanted(), T = [];
    if (hs >= PROG.house.places) T.push({ k: 'homes', n: hs }); if (sh >= 5) T.push({ k: 'shops', n: Math.round(sh) }); for (const w of W) T.push({ k: 'good', g: w.g });
    P.callYear = y; P.call = state.day + K.callDays; P.callLog = [{ y, day: state.day, until: P.call, sum: Math.round(poolFree() * K.share / 100) * 100, spent: 0, themes: T, items: [] }, ...(P.callLog || [])].slice(0, 12);
    addLog(`L’Épargne populaire lance son appel à projets de ${y} : ${fmt(P.callLog[0].sum)} à placer. Thèmes : ${T.map(callThemeText).join(', ') || 'toute société qui gagne'}.`);
  }
  if (!epCall()) return;
  const has = k => epCall().themes.some(t => t.k === k);
  // L'Office du logement y répond par la levée de son programme de l'année (planLevy, sim_programmes.js)
  epCallEnts();
  if (has('shops')) for (const d of state.districts || []) { // un district qui attend sa caisse pour une halle, et qui peut rendre
    if (!d.wait || districtStop(d)) continue; ensureDistrictFinance(d); const months = 12 * DISTRICT.loanYears, rate = bondRate(), unit = privateMonthlyPayment(1, rate, months);
    const v = Math.floor(Math.min(epCallRoom(), debtCap('districts'), Math.max(0, (d.wait.need || 0) * Math.max(1, Math.ceil(shopsMissing(d) / 10)) - (d.wait.have || 0)), Math.max(0, DISTRICT.loanShare * districtRev12(d) - districtLoanPay(d)) / unit)); if (v < PROG.minProject) continue;
    state.debt.reserve -= v; d.cash += v; d.loans.push({ principal: v, bal: v, rate, months, payment: privateMonthlyPayment(v, rate, months), left: months, day: state.day }); districtBook(d, 'drawn', v); epCallNote(d.name, 'shops', 'crédit', v);
  }
}
// Les entreprises publiques répondent aussi (24 décembre 2026, décision de l'auteur) : l'Épargne paie leurs agrandissements, leur caisse et le Trésor soufflent.
// Un dossier réunit assez de sites pour valoir PROG.minProject ; chaque site monte d'un niveau, doit se rembourser, et l'entreprise ne doit rien au Trésor.
// État entrepreneur : le Gouverneur accepte à la page de l'appel. Doctrine mixte : elles empruntent seules, un dossier à la fois.
function entCallOffers() {
  if (!epCall() || !['etat', 'mixte'].includes(fxS('entDoctrine'))) return []; const out = [], K = PATRONS.ep.ent;
  for (const t of Object.keys(state.enterprises)) {
    const e = state.enterprises[t]; if (!FACILITIES[t] || (e.advance || 0) > 0 || e.epLate > 0 || state.projects.some(p => p.entType === t && p.epCredit && ['active', 'queued'].includes(p.status))) continue;
    const L = publicSites(t).filter(f => !f.ruin && (f.level || 1) < siteMaxLevel(f) && nextGrowth(f).kind === 'level' && !state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && ['active', 'queued'].includes(p.status)))
      .map(f => ({ f, cost: specCost(nextLevelSpec(f)) })).filter(x => growthPaysBack(e, x.f, x.cost).ok).sort((a, b) => a.cost - b.cost), S = []; let v = 0;
    for (const x of L) { if (v >= PROG.minProject) break; S.push(x.f); v += x.cost * K.margin; }
    if (v >= PROG.minProject) out.push({ t, sites: S, v: Math.round(v) });
  }
  return out.sort((a, b) => callTheme(b.t) - callTheme(a.t) || a.v - b.v);
}
function entCallAccept(t) {
  const o = entCallOffers().find(x => x.t === t); if (!o) return 'Cette proposition n’est plus d’actualité.'; if (o.v > epCallRoom()) return 'L’appel n’a plus assez d’argent.';
  const n = state.projects.length; let gone = 0, err = null; for (const f of o.sites) { const e = createExpansion(f, true); if (e) err = e; else gone++; } if (!gone) return err;
  for (const p of state.projects.slice(n)) if (p.type === 'expand') { p.entType = t; p.epCredit = true; p.name += ' (à crédit)'; }
  const e = state.enterprises[t], v = Math.round(o.v * gone / o.sites.length); state.debt.reserve -= v; e.cash += v; e.epLoans = [...(e.epLoans || []), { of: v, bal: v, day: state.day }]; txn(e, 'loan', v, '', 0, 'Épargne populaire');
  epCallNote(ENTERPRISES[t].name, callTheme(t) ? FACILITIES[t].output : 'grow', 'crédit', v); addLog(`${ENTERPRISES[t].name} : ${fmt(gone)} site${gone > 1 ? 's' : ''} agrandi${gone > 1 ? 's' : ''} sur un crédit de l’Épargne populaire (${fmt(v)}).`); return null;
}
const epCallEnts = () => { if (fxS('entDoctrine') === 'mixte') for (const o of entCallOffers()) entCallAccept(o.t); };
// Chaque mois, elles rendent leur crédit avant leurs bénéfices gardés
function entsRepay() {
  const K = PATRONS.ep.ent;
  for (const e of Object.values(state.enterprises)) {
    if (!(e.epLoans || []).length) continue;
    for (const l of e.epLoans) {
      const now = l.bal * K.rate / 12, i = now + (l.late || 0), a = Math.min(i, Math.max(0, e.cash)); e.cash -= a; state.debt.reserve += a; poolEarn('ents', a); l.late = i - a;
      const b = Math.min(l.bal, Math.max(0, privateMonthlyPayment(l.of, K.rate, K.years * 12) - now), Math.max(0, e.cash)); e.cash -= b; state.debt.reserve += b; l.bal -= b; if (a + b > 0) txn(e, 'repay', -(a + b), '', 0, 'Épargne populaire');
    }
    e.epLoans = e.epLoans.filter(l => l.bal > 0.5); e.epLate = e.epLoans.reduce((t, l) => t + (l.late || 0), 0); if (e.epLate < 1) e.epLate = 0;
  }
}
const callThemeText = t => t.k === 'homes' ? `des maisons (${fmtP(t.n)} personnes sans logement)` : t.k === 'shops' ? `des halles (${fmtP(t.n)} boutiques manquent)` : GOODS[t.g].name.toLowerCase();
const callTheme = type => { const c = epCall(); return !!c && !!FACILITIES[type] && c.themes.some(t => t.k === 'good' && FACILITIES[type].output === t.g); };
// Chaque mois, l'Office rend ce qu'il doit, sur ce que paient les familles
function officeRepay() {
  const o = housingOffice(), K = PATRONS.ep.office; if (!o) return; bondsMonth(o); sciMonth(o); const late = (o.bonds || []).reduce((t, b) => t + (b.late || 0), 0); if (!(o.loans || []).length) { o.lateDue = late < 1 ? 0 : late; return; }
  for (const l of o.loans) {
    const i = l.bal * K.rate / 12 + (l.late || 0), age = (state.day - l.day) / 30.44, n = K.years * 12 - K.grace, pay = age > K.grace ? Math.max(0, privateMonthlyPayment(l.of, K.rate, n) - l.bal * K.rate / 12) : 0;
    const a = Math.min(i, Math.max(0, o.cash)); o.cash -= a; txn(o, 'interest', -a, '', 0, 'Épargne populaire'); state.debt.reserve += a; poolEarn('office', a); l.late = i - a; const b = Math.min(l.bal, pay, Math.max(0, o.cash)); o.cash -= b; txn(o, 'repay', -b, '', 0, 'Épargne populaire'); state.debt.reserve += b; l.bal -= b; o.paidBack = (o.paidBack || 0) + a + b;
  }
  o.loans = o.loans.filter(l => l.bal > 0.5); o.lateDue = o.loans.reduce((t, l) => t + (l.late || 0), 0) + late; if (o.lateDue < 1) o.lateDue = 0;
}

// Un paiement de l'État sur une obligation, rendu à chacun de ses prêteurs
function payBond(b, v, interest) {
  if (!(v > 0)) return;
  for (const x of b.h || [{ w: 'pool', s: 1 }]) {
    const q = v * x.s, [k, id] = x.w.split(':');
    const F = k === 'firm' ? firmById(Number(id)) : null, E = k === 'ent' ? state.enterprises[id] : null;
    if (k === 'ext') extOut(interest ? 'loanInterest' : 'loanPaid', q);
    else if (F && !F.closed) F.cash += q;
    else if (E) E.cash += q;
    else { state.debt.reserve += q; if (interest) poolEarn('state', q); }
  }
}

// ---------- Les levées ----------
const levyRate = (years, kind = 'local') => kind === 'intl' ? POOL.intl.rate : bondRate() + (years > 5 ? POOL.longSpread : 0);
const levyOpen = use => (state.levies || []).find(l => l.status === 'open' && (!use || l.use === use));
// use : 'works' (les chantiers de l'année), 'refund' (factures en retard, bons à remplacer) ou 'agency:<id>' (un programme)
function launchLevy(amount, years, use, o = {}) {
  amount = Math.round(amount);
  if (!(amount >= 1)) return 'Montant nul.';
  if (levyOpen(use)) return 'Une levée est déjà ouverte pour cet usage.';
  { const no = levyNo(use, amount); if (no) return no; }
  const kind = o.kind || 'local', L = { id: state.nextId++, amount, years, kind, use, rate: (o.rate ?? levyRate(years, kind)), day: state.day, closes: state.day + POOL.levyDays, status: 'open', got: 0, by: {}, ...(o.to ? { to: o.to } : {}) };
  (state.levies = state.levies || []).push(L);
  while (state.levies.length > POOL.keep) state.levies.shift();
  addLog(`Levée ${kind === 'intl' ? 'internationale' : 'publique'} ouverte : ${fmt(amount)} sur ${fmt(years)} ans à ${fmt(L.rate * 100)} %. Souscription jusqu’au ${shortDate(L.closes)}.`);
  return null;
}
// Qui peut souscrire, et combien : le lot (dans la part de l'État), les entreprises publiques et les sociétés qui ont de l'argent qui dort, ou les pays
function levyTakers(L) {
  const out = [], pull = clamp(L.rate / Math.max(0.01, bondRate()), 0.6, 1.4);
  if (L.kind === 'intl') {
    for (const c of Object.keys(LENDERS)) {
      const rel = (state.relations || {})[c] ?? DIPLOMACY.relationStart; if (rel < POOL.intl.relMin || !MARKETS[c]) continue;
      const held = state.debt.bonds.reduce((t, b) => t + b.principal * bondShare(b, 'ext:' + c), 0), owes = activeLoans().filter(l => l.lender === c).reduce((t, l) => t + l.principal, 0);
      const base = Math.max(0, Math.max(LENDERS[c].max, gdpYear() * POOL.intl.gdpShare * (LENDERS[c].max / LENDERS.irin.max)) * rel / 100 - held - owes), F = finLive().filter(id => finDef(id).c === c).map(id => ({ id, v: finLeft(id) * FINS.levy })); // un assureur ou un fonds du pays souscrit avec ses épargnants, sur son budget
      out.push({ w: 'ext:' + c, max: base + F.reduce((t, z) => t + z.v, 0), base, F });
    }
    return out.filter(x => x.max >= 1);
  }
  const pool = poolStateRoom(); if (pool >= 1) out.push({ w: 'pool', max: pool });
  for (const [t, e] of Object.entries(state.enterprises)) { const k = entChargesMonth(t); if (k > 0) { const idle = (e.cash - IDLE_CASH_MONTHS * k) * POOL.idleShare * pull; if (idle >= 50) out.push({ w: 'ent:' + t, max: idle }); } }
  for (const x of state.firms || []) if (!x.closed) { const idle = (x.cash - 2 * protectedCash(x)) * POOL.idleShare * pull; if (idle >= 50) out.push({ w: 'firm:' + x.id, max: idle }); }
  return out;
}
const levyCapacity = (kind = 'local', rate) => levyTakers({ kind, rate: rate ?? levyRate(5, kind) }).reduce((t, x) => t + x.max, 0);
function closeLevy(L) {
  const T = levyTakers(L), all = T.reduce((t, x) => t + x.max, 0), got = Math.min(L.amount, all);
  L.status = 'closed'; L.got = got;
  if (got < 1) { if (/^house:/.test(L.use)) houseBook()[useWho(L.use)].wait = state.day + 91; addLog(`La levée de ${fmt(L.amount)} n’a trouvé aucun souscripteur.`); return; }
  const h = T.map(x => ({ w: x.w, s: x.max / all }));
  for (const x of h) {
    const v = got * x.s, [k, id] = x.w.split(':');
    L.by[k] = (L.by[k] || 0) + v;
    if (k === 'pool') state.debt.reserve -= v; else if (k === 'firm') firmById(Number(id)).cash -= v; else if (k === 'ent') state.enterprises[id].cash -= v; else { extIn('loans', v); rivalChill(id, v); const z = T.find(t => t.w === x.w); if (z && z.F) for (const f of z.F) { const q = v * f.v / Math.max(1, z.max); finOf(f.id).left -= q; finOf(f.id).put += q; } }
  }
  state.debt.bonds.push({ id: state.nextId++, principal: got, rate: L.rate, kind: 'obligation', issueDay: state.day, maturityDay: state.day + Math.round(L.years * 365.25), h, use: L.use });
  const ag = L.use.startsWith('agency:') && typeof agencyById === 'function' && agencyById(Number(L.use.slice(7)));
  if (ag) { ag.cash += got; ag.in.levy = (ag.in.levy || 0) + got; } else { state.treasury += got; state.wk.levied = (state.wk.levied || 0) + got; }
  if (L.to && !ag) levySplit(L, got); // le Gouverneur a dit où va l'argent
  else if (L.use === 'refund' && !ag) { const T = tresSync(); T.B.invest -= got; T.B.courant += got; } // pour solder des paies ou des bons : au compte courant
  if (L.use.startsWith('debt:')) levyClears(L, got);
  if (!/^(agency|debt|house):/.test(L.use)) { const B = state.vote && state.vote.year === gameDate().getUTCFullYear() ? state.vote : null; if (B) { B.levied = (B.levied || 0) + got; if (L.kind === 'intl') B.abroadGot = (B.abroadGot || 0) + got; } }
  addLog(`Levée close : ${fmt(got)} souscrits sur ${fmt(L.amount)} (${Object.entries(L.by).map(([k, v]) => `${{ pool: 'épargne des habitants', ent: 'entreprises publiques', firm: 'sociétés', ext: 'pays étrangers' }[k]} ${fmt(v)}`).join(', ')}).`);
}
// Où va l'argent d'une levée : { courant : montant, caisse : montant } ; s'il en manque, chacun reçoit sa part. Il y reste : le partage du vote n'y touche pas
function levySplit(L, got) {
  const T = tresSync(), all = Object.values(L.to).reduce((t, v) => t + v, 0) || 1, say = [];
  for (const k in L.to) { const v = got * L.to[k] / all; if (!(v > 0)) continue; if (ENV[k]) { T.E[k] += v; T.got[k] += v; T.add[k] += v; } else { T.B.invest -= v; T.B[k] += v; T.keep[k] = (T.keep[k] || 0) + v; } say.push(`${fmt(Math.round(v))} ${ENV[k] ? `en caisse (${ENV[k].name})` : 'au compte Courant'}`); }
  tresNote(`Levée reçue : ${say.join(', ')}.`); addLog(`L’argent de la levée est arrivé : ${say.join(', ')}.`); worksCapWeek(); holdForFunds();
}
// Le partage d'une levée : ce qui va aux salaires, le reste à une caisse ; rend { to } ou { err }
function levyTo(amount, pay, env) {
  pay = Math.round(pay) || 0; if (pay < 0 || pay > amount) return { err: 'La part des salaires dépasse la levée.' }; const to = {}; if (pay > 0) to.courant = pay; if (amount - pay > 0) { if (!ENV[env]) return { err: 'Il faut choisir une caisse.' }; to[env] = amount - pay; } return { to };
}
const levyToText = L => L.to ? Object.entries(L.to).map(([k, v]) => `${fmt(v)} ${ENV[k] ? ENV[k].name : 'salaires'}`).join(', ') : L.use === 'refund' ? 'compte Courant' : 'partagé entre les caisses, selon le vote';
function leviesWeek() { for (const L of state.levies || []) if (L.status === 'open' && state.day >= L.closes) closeLevy(L); houseBorrowWeek(); }
const levyWho = L => L.kind === 'intl' ? 'aux pays amis' : 'aux habitants, aux sociétés et aux entreprises publiques';
// Un choix « lever tant » pour une pièce du parapheur
function affLevy(amount, years, use, o = {}) {
  amount = Math.floor(Math.min(amount + 250, Math.max(500, levyRoom())) / 500) * 500;
  const kind = o.kind || 'local', can = levyCapacity(kind), rate = levyRate(years, kind);
  if (amount < 500) return null;
  return { id: `levy:${kind}:${amount}:${years}`, x: o.x || 'levy', label: o.label || `Lever ${fmt(amount)} sur ${fmt(years)} ans`, when: `Dans ${fmt(Math.round(POOL.levyDays / 7))} semaines`, on: !!o.on, why: levyOpen(use) ? 'Une levée est déjà ouverte pour cet usage.' : levyNo(use, amount) ? levyNo(use, amount) : can < 500 ? 'Personne n’a de quoi souscrire aujourd’hui.' : '',
    text: `${o.text ? o.text + ' ' : ''}Ouverte ${levyWho({ kind })}, à ${fmt(rate * 100)} %. ${can < amount ? `Ils ne peuvent guère donner plus de ${fmt(Math.round(can / 100) * 100)} aujourd’hui.` : 'L’argent existe.'} ${fmt(Math.round(amount * rate))} d’intérêts par an, et tout à rendre à la fin.`,
    run: () => launchLevy(amount, years, use, { kind }) };
}

// ---------- La levée du trimestre : une pièce, à confirmer, réduire ou sauter ----------
const levyAway = () => { const V = voteNow(); return V ? Math.max(0, (V.abroad || 0) - (V.abroadGot || 0)) : 0; }; // ce que le budget prévoit encore de lever aux pays
const bondsDue = days => state.debt.bonds.filter(b => b.maturityDay <= state.day + days).reduce((t, b) => t + b.principal, 0);
const quarterKey = () => { const d = gameDate(); return d.getUTCFullYear() * 10 + Math.floor(d.getUTCMonth() / 3) + 1; };
// Ce que le programme d'emprunt prévoit pour ce trimestre ; sans budget voté, ce qui manque aux chantiers déjà ouverts
function quarterLevy() {
  const V = state.vote && state.vote.year === gameDate().getUTCFullYear() ? state.vote : null, q = Math.floor(gameDate().getUTCMonth() / 3);
  if (V) return { voted: true, amount: Math.max(0, (V.borrow || 0) - (V.levied || 0)) / (4 - q), left: Math.max(0, (V.borrow || 0) - (V.levied || 0)) };
  // sans programme voté : les chantiers arrêtés, les paies en retard et les emprunts à rendre dans le trimestre, moins ce que la caisse a de trop
  const due = bondsDue(92), held = heldProjects('treasury').reduce((t, p) => t + projectLeft(p), 0), need = Math.max(0, held + (state.arrears || 0) + due - Math.max(0, tresCash('invest')));
  return { voted: false, amount: need, left: need };
}
Object.assign(AFFAIRS, {
  // Le vrai total, quand la loi ne compte que l'État
  debtWhole: {
    subject: 'treasury', ministry: 'finance', sort: () => 'budget',
    check() { const h = wholeDebt() - publicDebt(), g = gdpYear(); return g > 0 && h > g * 0.05 && chosenOption('finance', 'dette') !== 'tout' ? [{ key: 'debtWhole:' + gameDate().getUTCFullYear(), prio: 70, v: Math.round(h), d: { a: fmtP(publicDebt() / g * 100), t: fmtP(wholeDebt() / g * 100), h: fmt(Math.round(h)) } }] : []; },
    title: () => 'Ce que le pays doit vraiment',
    open: ['nos comptes montrent une dette de {a} % du PIB. Avec tout ce qui s’emprunte à côté, elle est de {t} %.', 'la dette affichée est de {a} % du PIB. La dette entière est de {t} %.'],
    cause: () => `La loi ne compte ${chosenOption('finance', 'dette') === 'garantie' ? 'que ce que l’État garantit' : 'que l’État'}. ${[...AGENCY_NEW, 'office', 'districts'].filter(k => !debtCounts(k) && debtOwe(k) >= 1).map(k => `${DEBT_WHO[k]} : ${fmt(Math.round(debtOwe(k)))}`).join(' ; ')}.`,
    after: () => [['Rien ne change', 'ils empruntent sans limite, et la Commission peut l’apprendre un jour']],
    options: () => [lawLever('endettement', { 'finance.dette': 'tout' }, 'Tout compter', `La limite de ${fmt(fxS('borrowCap', 0.07) * 100)} % du PIB vaudra pour tous. Le programme de logement pourra ralentir.`, false)].filter(Boolean),
  },
  levy: {
    subject: 'treasury', ministry: 'finance', sort: () => 'budget',
    check() { const Q = quarterLevy(), k = quarterKey(); return (state.debt.open || levyAway() >= 1000) && Q.amount >= 1000 && !levyOpen('works') && (state.levyQ || 0) !== k ? [{ key: 'levy:' + k, prio: 88, v: Math.round(Q.amount), d: { a: fmt(Math.round(Q.amount / 500) * 500), l: fmt(Math.round(Q.left)) } }] : []; },
    title: () => 'La levée du trimestre',
    open: ['il nous faut {a} ce trimestre. J’attends votre accord pour ouvrir la levée.', 'voici la levée du trimestre : {a}. Vous pouvez la confirmer, la réduire ou la sauter.', 'pour tenir nos chantiers, je vous propose de lever {a} ce trimestre.'],
    cause() { const n = heldProjects('treasury').length, F = poolFree(); return `L’épargne commune a ${fmt(Math.round(F))} à prêter, une fois mise de côté la réserve de sécurité (${fmt(Math.round(poolFloor()))}). ${n ? `${fmt(n)} chantier${n > 1 ? 's attendent' : ' attend'} cet argent.` : quarterLevy().voted ? 'Cet argent ira aux chantiers votés, pas aux salaires.' : 'Il servira surtout à rendre des emprunts qui arrivent à terme.'}`; },
    after: () => [['Sans levée', 'les chantiers avancent avec les seules recettes'], ['L’an prochain', 'rien à rendre de plus']],
    options(a) { const v = a.v, x = Math.min(v, levyAway()); return [x >= 1000 && affLevy(x, 10, 'works', { kind: 'intl', on: true, label: `Lever ${fmt(Math.floor(x / 500) * 500)} aux pays amis`, text: 'Prévu au budget, en or.' }), affLevy(v, 5, 'works', { on: x < 1000 }), affLevy(v, 10, 'works', { text: 'Plus long, un peu plus cher.' }), affLevy(v / 2, 5, 'works', { label: `La moitié seulement : ${fmt(Math.round(v / 1000) * 500)}`, text: 'Le reste attendra le trimestre prochain.' })]; },
  },
  levyshort: {
    subject: 'treasury', ministry: 'finance', sort: () => 'budget',
    check() { const L = (state.levies || []).filter(l => l.status === 'closed' && !l.settled && !/^(agency|debt):/.test(l.use) && state.day - l.closes < 60 && l.got < l.amount * 0.9)[0]; return L ? [{ key: 'levyshort:' + L.id, prio: 80, v: Math.round(L.amount - L.got), d: { a: fmt(L.amount), g: fmt(Math.round(L.got)) } }] : []; },
    title: () => 'La levée n’a pas fait le plein',
    open: ['nous demandions {a}, nous avons reçu {g}.', 'la levée s’est arrêtée à {g}, sur {a} demandés.'],
    cause: () => `L’épargne commune ne prête plus sous sa réserve de sécurité, et ne met pas plus de ${fmt(POOL.big * 100)} % de ce qu’elle possède chez l’État.`,
    after: () => [['Avec ce que nous avons', 'les chantiers du bas de la liste attendront']],
    options(a) { const L = state.levies.find(l => 'levyshort:' + l.id === a.key); if (!L) return []; const rate = L.rate + 0.01, left = L.amount - L.got; return [{ id: 'again', x: 'k', label: `Relancer le reste à ${fmt(rate * 100)} %`, when: `Dans ${fmt(Math.round(POOL.levyDays / 7))} semaines`, on: levyCapacity('local', rate) > left * 0.3, text: `${fmt(Math.round(left))} de plus, un point plus cher. Un meilleur taux attire les sociétés, pas l’épargne des habitants.`, run: () => { L.settled = true; return launchLevy(left, L.years, L.use, { rate }); } }]; },
  },
});

// Partie antérieure (SAVE_VERSION 87) : la réserve se remplit en deux ans, les obligations déjà émises restent au lot
function migratePool() {
  state.pool = { since: state.day, ramp: POOL.rampMonths, short: false };
  state.levies = state.levies || [];
  addLog(`L’épargne commune garde désormais ${fmt(POOL.months)} mois de revenu des habitants, jamais prêtés : elle les met de côté en ${fmt(POOL.rampMonths / 12)} ans. Pour bâtir à crédit, l’État ouvre une levée ; il n’emprunte plus tout seul.`);
}
