'use strict';
// Rasi – districts (lot A1) : territoire coupé au fleuve, caisse, impôt sur le revenu du district, loyers des places de marché,
// marchés bâtis par le district lui-même.

// ================= Territoire =================
// Une rive : des cases de terre (ni mer, ni fleuve, ni lagune) reliées par leurs 4 voisines sans passer par l'eau.
// Calculée en mémoire une fois (la carte ne change pas), jamais sauvegardée.
const isBankCell = c => !!c && c.terrain !== 'sea' && c.terrain !== 'river' && c.terrain !== 'lagoon';
let banksCache = null;
function riverBanks() {
  if (banksCache && banksCache.cells === state.cells) return banksCache;
  const id = new Int32Array(state.cells.length).fill(-1), sizes = [];
  for (const c of state.cells) {
    if (id[idx(c.x, c.y)] >= 0 || !isBankCell(c)) continue;
    const b = sizes.length, stack = [c];
    let n = 0;
    id[idx(c.x, c.y)] = b;
    while (stack.length) {
      const u = stack.pop();
      n++;
      for (const v of neighbors4(u)) if (id[idx(v.x, v.y)] < 0 && isBankCell(v)) { id[idx(v.x, v.y)] = b; stack.push(v); }
    }
    sizes.push(n);
  }
  return banksCache = { cells: state.cells, id, sizes };
}
// Le territoire d'un district : les cases de son carré (DISTRICT.radius) sur la même rive que son siège, et les cases d'eau
// intérieure (fleuve, lagune) du carré qui touchent cette rive. Siège sur l'eau : la rive qui a le plus de terre dans son carré.
const territories = new WeakMap();
function districtTerritory(d) {
  const t = territories.get(d);
  if (t && t.cells === state.cells) return t.set;
  const B = riverBanks(), R = DISTRICT.radius, square = [];
  for (let y = d.y - R; y <= d.y + R; y++) for (let x = d.x - R; x <= d.x + R; x++) { const c = cellAt(x, y); if (c) square.push(c); }
  let bank = B.id[idx(d.x, d.y)];
  if (bank < 0) {
    const n = {};
    for (const c of square) { const b = B.id[idx(c.x, c.y)]; if (b >= 0) n[b] = (n[b] || 0) + 1; }
    const best = Object.entries(n).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    bank = best ? Number(best[0]) : -1;
  }
  const set = new Set([idx(d.x, d.y)]);
  for (const c of square) {
    const i = idx(c.x, c.y);
    if (isBankCell(c)) { if (B.id[i] === bank) set.add(i); }
    else if (c.terrain !== 'sea' && bank >= 0 && neighbors4(c).some(v => B.id[idx(v.x, v.y)] === bank)) set.add(i);
  }
  territories.set(d, { cells: state.cells, set });
  return set;
}
const inDistrict = (d, c) => !!c && districtTerritory(d).has(idx(c.x, c.y));
// Les cases dont ce district est le district (une case dans deux territoires va au plus ancien) : habitants et cases se comptent sans doublon
const districtCells = d => [...districtTerritory(d)].map(i => state.cells[i]).filter(c => districtOf(c) === d);
const districtPop = d => districtCells(d).reduce((t, c) => t + (c.pop || 0), 0);
const districtById = id => (state.districts || []).find(d => d.id === id);

// ================= Caisse =================
const districtMonthKey = () => { const dt = dateOf(state.day); return dt.getUTCFullYear() * 12 + dt.getUTCMonth(); };
const districtYearNow = () => dateOf(state.day).getUTCFullYear();
const newDistrictYtd = () => ({ y: districtYearNow(), from: state.day, rents: 0, tax: 0, works: 0, grants: 0, drawn: 0, loanPaid: 0, ext: 0 });
function ensureDistrictFinance(d) {
  if (d.cash === undefined) d.cash = 0;
  d.month = d.month || { key: districtMonthKey(), rents: 0, tax: 0, works: 0 };
  d.hist = d.hist || [];
  // lot A2 : budget de l'année (d.budget, et celui d'avant), emprunts, arriéré de mensualités, bilans des années closes
  if (d.budget === undefined) d.budget = null;
  if (d.budgetPrev === undefined) d.budgetPrev = null;
  d.loans = d.loans || [];
  d.review = d.review || [];
  d.launched = d.launched || [];
  if (d.arrears === undefined) d.arrears = 0;
  d.ytd = d.ytd || newDistrictYtd();
}
// Un mouvement de la caisse, compté dans le mois en cours et dans l'année
function districtBook(d, kind, v) {
  d.month[kind] = (d.month[kind] || 0) + v;
  d.ytd[kind] = (d.ytd[kind] || 0) + v;
}
// Une recette (kind : rents ou tax) entre dans la caisse du district
function districtCredit(d, kind, v) {
  if (!(v > 0)) return;
  ensureDistrictFinance(d);
  d.cash += v;
  districtBook(d, kind, v);
}
// Un chantier du district paie ses salaires et ses matériaux sur sa caisse (appelé par payProject)
function districtPay(p, cost) {
  const d = districtById(p.district);
  if (!d || !(cost > 0)) return;
  ensureDistrictFinance(d);
  d.cash -= cost;
  districtBook(d, 'works', cost);
}
// Ce que les chantiers en cours du district doivent encore dépenser (devis moins dépensé) : l'argent déjà promis
const districtProjects = d => state.projects.filter(p => p.district === d.id && ['active', 'queued'].includes(p.status));
const districtCommitted = d => districtProjects(d).reduce((t, p) => t + Math.max(0, projectPlan(p).total - (p.spent || 0)), 0);
// La caisse peut-elle payer la semaine de ce chantier ? (sinon il attend, la caisse ne descend jamais sous zéro)
function districtCanPay(p) {
  const d = districtById(p.district);
  if (!d) return false;
  const plan = projectPlan(p);
  return (d.cash || 0) - districtReserve(d) >= Math.min(Math.max(0, plan.total - (p.spent || 0)), plan.total / Math.max(1, plan.minWeeks) * 2);
}

// ================= Emprunts, réserve, arriéré (lot A2) =================
// Les mensualités en cours d'un district (par mois), son excédent courant des 12 derniers mois sans elles, et la réserve qu'elles exigent
const districtLoanPay = d => (d.loans || []).reduce((t, l) => t + (l.left > 0 ? l.payment : 0), 0);
function districtRev12(d) { // recettes propres des 12 derniers mois clos ; moins de 12 mois connus : la moyenne des mois connus × 12
  const h = (d.hist || []).slice(0, 12);
  return h.length ? h.reduce((t, r) => t + (r.rents || 0) + (r.tax || 0), 0) / h.length * 12 : 0;
}
const districtReserve = d => DISTRICT.reserveMonths * districtLoanPay(d) + (d.arrears || 0);
// Pourquoi ce district ne lance plus de chantier ni n'emprunte : un arriéré de mensualités, ou des recettes qui ne couvrent plus les mensualités
function districtStop(d) {
  if ((d.arrears || 0) > 0.5) return `arriéré de mensualités : ${fmt(d.arrears)}`;
  if ((d.loans || []).length && districtLoanPay(d) > 0 && districtRev12(d) < districtLoanPay(d) * 12) return 'ses recettes des 12 derniers mois ne couvrent plus ses mensualités';
  return null;
}

// ================= Impôt sur le revenu du district =================
// Le taux : réglé par le joueur, réduit pour que celui de l'État plus celui du district ne dépasse jamais le maximum
const districtRateSet = () => state.districtTaxRate ?? DISTRICT.taxRate;
const districtRateEff = () => clamp(Math.min(districtRateSet(), Math.max(0, taxMax() - state.taxRate)), 0, 1);
// Où vit la population : par district (le plus ancien d'abord pour une case dans deux territoires) et au total
function districtPops() {
  const by = new Map();
  let all = 0;
  for (const c of state.cells) {
    if (!(c.pop > 0)) continue;
    all += c.pop;
    const d = districtOf(c);
    if (d) by.set(d, (by.get(d) || 0) + c.pop);
  }
  return { by, all, inside: [...by.values()].reduce((t, v) => t + v, 0) };
}
// La part de la population qui vit dans un district (elle seule paie l'impôt du district)
const districtCover = () => { const P = districtPops(); return P.all > 0 ? P.inside / P.all : 0; };
// Le partage de l'impôt de la semaine : [id du district, part], figé au moment où les ménages le paient
function districtTaxShares() {
  const P = districtPops();
  return P.inside > 0 ? [...P.by].map(([d, n]) => [d.id, n / P.inside]) : [];
}
// À l'étape des paiements, en même temps que l'impôt de l'État : l'impôt du district entre dans la caisse de chaque district
function districtsCollectTax() {
  const hh = state.hh;
  if (!hh || !hh.taxPending || !(hh.dtax > 0)) return;
  for (const [id, share] of hh.dShares || []) { const d = districtById(id); if (d) districtCredit(d, 'tax', hh.dtax * share); }
}

// ================= Marchés =================
// Les habitants servis par chaque marché (le plus proche, comme marketShares)
function marketPops() {
  const out = {};
  for (const c of state.cells) if (c.pop > 0) { const m = marketOf(c); if (m) out[m.key] = (out[m.key] || 0) + c.pop; }
  return out;
}
const districtMarkets = d => Object.values(state.markets || {}).filter(m => districtOf(marketCell(m)) === d);
const marketTarget = (m, pops = marketPops()) => Math.ceil((pops[m.key] || 0) / DISTRICT.peoplePerShop);
// Un chantier d'extension de ce marché, de n'importe quel maître d'ouvrage (le district ou l'État), déjà prévu ou en cours
const marketWork = (m, type) => state.projects.find(p => p.type === type && p.x === m.x && p.y === m.y && ['planned', 'queued', 'active'].includes(p.status));
const MARKET_EXT = { marketShops: '10 boutiques', marketDepots: '2 dépôts' };
// Lance l'extension : si la caisse couvre le devis (avec une marge pour les prix), sinon le district attend
function districtLaunch(d, m, type) {
  const tpl = PROJECTS[type];
  const p = newProjectRecord({ type, name: tpl.name, ministry: tpl.ministry, x: m.x, y: m.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), district: d.id });
  const stop = districtStop(d);
  if (stop) { d.stop = stop; return false; } // lot A2 : arriéré ou mensualités non couvertes : plus de nouveau chantier
  const quote = projectPlan(p).total, need = quote * DISTRICT.safetyMargin, free = d.cash - districtReserve(d) - districtCommitted(d);
  const wait = why => { if (!d.wait) d.wait = { market: marketName(m), ext: MARKET_EXT[type], need, have: Math.max(0, free), why: why || null }; };
  if (free < need) { wait(); return false; }
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); wait(err); return false; }
  d.launched.push({ day: state.day, type });
  d.launched = d.launched.filter(l => state.day - l.day <= 730);
  d.ytd.ext = (d.ytd.ext || 0) + 1;
  addLog(`${d.name} : extension du ${marketName(m)} (${MARKET_EXT[type]}), devis ${fmt(quote)}.`);
  return true;
}
// Une fois par mois : pour chaque marché de son territoire, d'un coup autant d'extensions de boutiques qu'il en faut pour atteindre une boutique pour 100 habitants
// servis (moins celles déjà en chantier), une de plus si la file attend sans place libre ; des dépôts si la file le demande. Chacune doit être couverte par la caisse.
const marketWorks = (m, type) => state.projects.filter(p => p.type === type && p.x === m.x && p.y === m.y && ['planned', 'queued', 'active'].includes(p.status)).length;
function districtBuildMarkets(d) {
  const pops = marketPops();
  d.wait = null;
  d.stop = null;
  // Le marché le plus en retard d'abord (boutiques manquantes, puis file d'attente) : c'est lui qui passe en premier sur la caisse
  const late = m => Math.max(0, marketTarget(m, pops) - (m.shops || 0)) + (m.shopQueue || []).length + (m.depotQueue || []).length;
  for (const m of districtMarkets(d).sort((a, b) => late(b) - late(a) || a.key - b.key)) {
    const target = marketTarget(m, pops), shops = m.shops || 0, running = marketWorks(m, 'marketShops');
    let n = Math.max(0, Math.ceil((target - shops - 10 * running) / 10));
    if (!n && !running && (m.shopQueue || []).length > 0 && placesUsedShops(m) >= shops) n = 1;
    for (let i = 0; i < n; i++) if (!districtLaunch(d, m, 'marketShops')) break;
    if ((m.depotQueue || []).length > 0 && placesUsedDepots(m) >= (m.depots || 0) && !marketWork(m, 'marketDepots')) districtLaunch(d, m, 'marketDepots');
  }
  if (d.wait) d.waitSince = d.waitSince || state.day; else d.waitSince = null;
}

// ================= Budget du 1er septembre (lot A2) =================
// Le coût d'une extension de marché au devis du jour (sans créer de chantier)
function districtQuote(m, type) {
  const tpl = PROJECTS[type];
  return projectPlan({ type, status: 'draft', x: m.x, y: m.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), consumed: {}, spent: 0 }).total;
}
// La croissance de la population sur les 12 derniers mois : celle du district si son relevé remonte à un an, sinon celle du pays
function districtGrowth(d) {
  const old = (d.hist || [])[11];
  if (old && old.pop > 0) return { value: clamp(districtPop(d) / old.pop, 1, 2), src: 'du district' };
  const h = state.history || [], then = h[h.length - WEEKS_PER_YEAR];
  if (then && then.pop > 0) return { value: clamp(totalPopulation() / then.pop, 1, 2), src: 'du pays' };
  return { value: 1, src: 'aucune' };
}
// Le programme chiffré : les extensions de boutiques qu'il faudra pour une boutique pour 100 habitants (population × croissance) moins celles
// bâties et en chantier, plus autant d'extensions de dépôts qu'il en a lancé ces 12 derniers mois, chacune au devis du jour
function districtProgram(d, growth = 1) {
  const pops = marketPops(), items = [], ms = districtMarkets(d).sort((a, b) => a.key - b.key);
  let cost = 0, shops = 0, depots = 0;
  for (const m of ms) {
    const target = Math.ceil((pops[m.key] || 0) * growth / DISTRICT.peoplePerShop);
    const n = Math.max(0, Math.ceil((target - (m.shops || 0) - 10 * marketWorks(m, 'marketShops')) / 10));
    if (!n) continue;
    const unit = districtQuote(m, 'marketShops');
    items.push({ market: marketName(m), type: 'marketShops', n, unit });
    cost += n * unit; shops += n;
  }
  const nd = (d.launched || []).filter(l => l.type === 'marketDepots' && state.day - l.day <= 365).length;
  if (nd && ms.length) {
    const unit = districtQuote(ms[0], 'marketDepots');
    items.push({ market: marketName(ms[0]), type: 'marketDepots', n: nd, unit });
    cost += nd * unit; depots = nd;
  }
  return { items, cost, shops, depots, n: shops + depots };
}
// L'emprunt que permet le budget pour une dotation accordée donnée : le besoin (programme moins caisse, excédent et dotation), plafonné
// par la règle (mensualités au plus la moitié de l'excédent courant des 12 derniers mois) ; le reste est un programme qui ne sera pas financé
function districtLoanCalc(d, b, granted) {
  const need = Math.max(0, b.program.cost - b.free - Math.max(0, b.surplus) - granted);
  const unit = privateMonthlyPayment(1, bondRate(), 12 * DISTRICT.loanYears);
  const maxPay = districtStop(d) ? 0 : Math.max(0, DISTRICT.loanShare * Math.max(0, b.rev12 - b.services) - districtLoanPay(d));
  const loan = Math.min(need, Math.floor(maxPay / unit)), cut = need - loan;
  const per = b.program.n > 0 ? b.program.cost / b.program.n : 0;
  return { need, loan, pay: loan * unit, cut, cutN: cut > 1 && per > 0 ? Math.ceil(cut / per - 1e-9) : 0, rate: bondRate() };
}
const districtBudgetFor = (d, year) => d.budget && d.budget.year === year ? d.budget : d.budgetPrev && d.budgetPrev.year === year ? d.budgetPrev : null;
// Le district a-t-il un budget à présenter pour cette année ? (nommé, créé avant septembre, sans budget déjà présenté)
function districtBudgetDue(d, year) {
  const born = dateOf(d.day), bornKey = born.getUTCFullYear() * 12 + born.getUTCMonth();
  return !d.naming && !(d.budget && d.budget.year >= year) && bornKey < (year - 1) * 12 + DISTRICT.budgetMonth;
}
function districtBudgetPresent(d, year) {
  ensureDistrictFinance(d);
  const rev12 = districtRev12(d), services = 0, pay12 = districtLoanPay(d) * 12, g = districtGrowth(d), program = districtProgram(d, g.value);
  const free = Math.max(0, d.cash - districtReserve(d) - districtCommitted(d)), surplus = rev12 - services - pay12;
  const ask = Math.ceil(Math.max(0, program.cost - free - Math.max(0, surplus)));
  const b = { year, day: state.day, rev12, services, pay12, surplus, growth: g.value, growthSrc: g.src, program, free, ask, granted: ask, voted: false, months: 0, drawn: 0 };
  const L = districtLoanCalc(d, b, ask);
  Object.assign(b, { loan: L.loan, loanPay: L.pay, cut: L.cut, cutN: L.cutN, loanLeft: 0 });
  d.budgetPrev = d.budget;
  d.budget = b;
  return b;
}
// Au premier relevé de septembre (et à l'ouverture de l'écran d'octobre pour une partie chargée entre-temps) : chaque district présente son budget de l'année suivante
function districtsPresentBudgets(year) {
  const done = [];
  for (const d of state.districts || []) if (districtBudgetDue(d, year)) done.push(districtBudgetPresent(d, year));
  if (!done.length) return;
  const cost = done.reduce((t, b) => t + b.program.cost, 0), ask = done.reduce((t, b) => t + b.ask, 0);
  addLog(`${done.length > 1 ? `Les ${fmt(done.length)} districts présentent leur` : 'Le district présente son'} budget ${year} : programme ${fmt(cost)}, dotation demandée ${fmt(ask)}.`);
}
// Le vote (validation de l'écran d'octobre) : dotation accordée par district (par défaut la demande), emprunt recalculé ; renvoie le total accordé
function districtsVote(year, grants = {}) {
  let total = 0;
  for (const d of state.districts || []) {
    const b = d.budget;
    if (!b || b.voted || b.year !== year) continue;
    const g = clamp(Math.round(Number(grants[d.id] ?? b.ask) || 0), 0, b.ask), L = districtLoanCalc(d, b, g);
    Object.assign(b, { granted: g, voted: true, loan: L.loan, loanPay: L.pay, cut: L.cut, cutN: L.cutN, loanLeft: L.loan });
    total += g;
  }
  return total;
}
// Dotation de premier établissement : le coût des extensions qu'il faut tout de suite pour une boutique pour 100 habitants (le premier programme)
const districtFirstGrantProposal = d => Math.ceil(districtProgram(d, 1).cost);

// ================= Versements et emprunts (lot A2) =================
// L'argent que le Trésor doit aux districts, payé à l'étape des paiements de la semaine (state.grantsDue : id du district → somme)
function districtGrantDue(d, v) {
  if (!(v > 0)) return;
  state.grantsDue = state.grantsDue || {};
  state.grantsDue[d.id] = (state.grantsDue[d.id] || 0) + v;
}
const districtGrantsTotal = () => Object.values(state.grantsDue || {}).reduce((t, v) => t + v, 0);
function districtsPayGrants() {
  for (const id in state.grantsDue || {}) {
    const d = districtById(Number(id)), v = state.grantsDue[id];
    if (d && v > 0) { ensureDistrictFinance(d); d.cash += v; districtBook(d, 'grants', v); }
  }
  state.grantsDue = {};
}
// Le tirage de l'emprunt : dans l'enveloppe mensuelle de l'épargne qui finance déjà les prêts aux sociétés, après elles (étape placée après la
// décision des dossiers privés) ; au plus ce que permet la règle des mensualités ; en général une seule fois, la première semaine de janvier
function districtLoansWeek() {
  const year = districtYearNow(), key = districtMonthKey();
  for (const d of state.districts || []) {
    const b = districtBudgetFor(d, year);
    if (!b || !b.voted || !(b.loanLeft > 1) || d.loanTry === key) continue;
    ensureDistrictFinance(d);
    d.loanTry = key;
    if (districtStop(d)) continue;
    const rel = releaseState(), floor = PRIVATE.keepReserveMonths * monthlyExpenses();
    const room = Math.min(PRIVATE.releaseShare * rel.base - rel.spent, PRIVATE.releaseYearShare * projectedYearReserve(rel) - rel.ySpent, state.debt.reserve - floor);
    const unit = privateMonthlyPayment(1, bondRate(), 12 * DISTRICT.loanYears);
    const maxPrincipal = Math.max(0, DISTRICT.loanShare * districtRev12(d) - districtLoanPay(d)) / unit;
    const amount = Math.floor(Math.min(b.loanLeft, room, maxPrincipal));
    if (amount < 1) continue;
    const rate = bondRate(), months = 12 * DISTRICT.loanYears, payment = privateMonthlyPayment(amount, rate, months);
    state.debt.reserve -= amount; rel.spent += amount; rel.ySpent += amount;
    d.cash += amount;
    d.loans.push({ principal: amount, bal: amount, rate, months, payment, left: months, day: state.day });
    districtBook(d, 'drawn', amount);
    b.drawn = (b.drawn || 0) + amount; b.loanLeft -= amount;
    addLog(`${d.name} : emprunt de ${fmt(amount)} sur ${fmt(DISTRICT.loanYears)} ans à ${fmt(rate * 100)} %, mensualité ${fmt(payment)}.`);
  }
}
// Au changement de mois : les mensualités se paient avant tout (l'arriéré d'abord) ; ce que la caisse ne couvre pas passe au mois suivant
function districtPayLoans(d) {
  let due = d.arrears || 0;
  for (const l of d.loans) {
    if (!(l.left > 0)) continue;
    const interest = l.bal * l.rate / 12, pay = l.left === 1 ? l.bal + interest : Math.min(l.payment, l.bal + interest);
    l.bal = Math.max(0, l.bal - (pay - interest)); l.left--;
    due += pay;
  }
  d.loans = d.loans.filter(l => l.left > 0);
  if (!(due > 0)) return;
  const paid = Math.min(Math.max(0, d.cash), due), before = d.arrears || 0;
  d.cash -= paid;
  state.debt.reserve += paid; // capital et intérêts reviennent à l'épargne privée, comme ceux des obligations de l'État
  districtBook(d, 'loanPaid', paid);
  d.arrears = due - paid < 0.5 ? 0 : due - paid;
  if (d.arrears > 0 && !(before > 0)) addLog(`${d.name} : la caisse ne couvre pas la mensualité (${fmt(d.arrears)} impayés) ; plus de nouveau chantier tant que l’arriéré dure.`);
  else if (before > 0 && !(d.arrears > 0)) addLog(`${d.name} : l’arriéré de mensualités est réglé.`);
}
// Au 1er janvier : le bilan de l'année close, prévu face à l'exécuté
function districtCloseYear(d) {
  const y = d.ytd, b = districtBudgetFor(d, y.y);
  d.review.unshift({ year: y.y, from: y.from, partial: dateOf(y.from).getUTCMonth() > 0 || dateOf(y.from).getUTCDate() > 7, planned: b ? { rev12: b.rev12, surplus: b.surplus, cost: b.program.cost, n: b.program.n, ask: b.ask, granted: b.voted ? b.granted : null, loan: b.voted ? b.loan : null, loanPay: b.voted ? b.loanPay : null, cutN: b.cutN } : null,
    done: { rents: y.rents, tax: y.tax, grants: y.grants, drawn: y.drawn, loanPaid: y.loanPaid, works: y.works, ext: y.ext || 0 }, cash: d.cash, arrears: d.arrears || 0 });
  d.review.length = Math.min(d.review.length, DISTRICT.reviewYears);
  if (b) b.loanLeft = 0;
  d.ytd = newDistrictYtd();
}
// Les dotations versées aux districts pendant une année (pour le bilan de l'État)
function districtGrantsYear(year) {
  return (state.districts || []).reduce((t, d) => { const r = (d.review || []).find(x => x.year === year); return t + (r ? r.done.grants : d.ytd && d.ytd.y === year ? d.ytd.grants || 0 : 0); }, 0);
}

// ================= La semaine d'un district =================
function districtsWeek() {
  const key = districtMonthKey(), date = dateOf(state.day), month = date.getUTCMonth(), year = date.getUTCFullYear();
  for (const d of state.districts || []) {
    ensureDistrictFinance(d);
    if (d.naming) continue; // un district que le joueur n'a pas encore nommé ne bâtit pas encore
    if (d.ytd.y !== year) districtCloseYear(d);
    if (d.month.key !== key) { // le mois a changé : relevé du mois écoulé, versement du douzième, mensualités, puis le district décide ses chantiers
      d.hist.unshift({ ...d.month, cash: d.cash, pop: districtPop(d) });
      d.hist.length = Math.min(d.hist.length, DISTRICT.historyMonths);
      d.month = { key, rents: 0, tax: 0, works: 0 };
      const b = districtBudgetFor(d, year);
      if (b && b.voted && b.granted > 0 && b.months < 12) { b.months++; districtGrantDue(d, b.granted / 12); }
      districtPayLoans(d);
      districtBuildMarkets(d);
    }
  }
  // Premier relevé de septembre : les budgets de l'année suivante
  if (month === DISTRICT.budgetMonth) districtsPresentBudgets(year + 1);
}
// Alertes (une ligne par cause) : des districts attendent l'argent d'un marché ; des districts ne couvrent plus leurs mensualités
function districtAlerts() {
  const late = (state.districts || []).filter(d => d.wait && d.waitSince && state.day - d.waitSince > DISTRICT.waitAlertMonths * 30.44);
  const out = late.map(d => ({ key: 'dwait:' + d.id, level: 1, text: `${d.name} attend l’argent d’une extension de marché depuis plus de ${fmt(DISTRICT.waitAlertMonths)} mois.`, go: goTo('interior', 'Administration territoriale', 'Districts'),
    grp: { id: 'dwait', noun: `districts qui attendent l’argent d’un marché depuis plus de ${fmt(DISTRICT.waitAlertMonths)} mois`, name: d.name } }));
  for (const d of state.districts || []) {
    const why = (d.loans || []).length || (d.arrears || 0) > 0 ? districtStop(d) : null;
    if (why) out.push({ key: 'dloan:' + d.id, level: 2, text: `${d.name} ne couvre plus ses mensualités : ${why}. Plus de nouveau chantier ni d’emprunt.`, go: goTo('interior', 'Administration territoriale', 'Districts'),
      grp: { id: 'dloan', noun: 'districts qui ne couvrent plus leurs mensualités', name: d.name } });
  }
  return out;
}
// Partie antérieure (une seule fois, SAVE_VERSION 44) : chaque district reçoit sa caisse et son historique ; le taux de l'impôt du district
function migrateDistrictsA1() {
  if (state.districtTaxRate === undefined) state.districtTaxRate = DISTRICT.taxRate;
  for (const d of state.districts || []) ensureDistrictFinance(d);
  addLog(`Districts : le territoire s’arrête au fleuve, chaque district a sa caisse, lève un impôt de ${fmt(state.districtTaxRate * 100)} % sur le revenu et touche les loyers des places de marché de son territoire ; il bâtit lui-même ses boutiques (une pour ${fmt(DISTRICT.peoplePerShop)} habitants) et ses dépôts.`);
}
// Partie antérieure (une seule fois, SAVE_VERSION 46) : chaque district reçoit son budget (vide), ses emprunts et ses bilans ; pas de dotation
// pour l'année en cours, le premier budget est présenté au prochain 1er septembre
function migrateDistrictsA2() {
  state.grantsDue = state.grantsDue || {};
  for (const d of state.districts || []) ensureDistrictFinance(d);
  if ((state.districts || []).length) addLog('Districts : chacun présente son budget de l’année suivante au 1er septembre ; la dotation aux investissements se vote avec les objectifs du 1er octobre et se verse par douzièmes ; un district peut emprunter à l’épargne privée sur 10 ans pour bâtir ses marchés. Pas de dotation pour l’année en cours.');
}
