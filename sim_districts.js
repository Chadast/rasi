'use strict';
// Rasi – districts (lot A1) : territoire coupé au fleuve, caisse, impôt sur le revenu du district, loyers des places de marché,
// marchés bâtis par le district lui-même. Lot A2 : budget, dotation, emprunt. Lot B : services du district (état civil, police, dispensaire).
// Lot BV4-11 : le district bâtit ses bourgs (ou demande une dotation sur 6 mois) et reçoit à sa naissance les services de l'État sur son territoire.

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
const newDistrictYtd = () => ({ y: districtYearNow(), from: state.day, rents: 0, tax: 0, land: 0, works: 0, grants: 0, drawn: 0, loanPaid: 0, ext: 0, svc: 0, roads: 0, pistes: 0 });
function ensureDistrictFinance(d) {
  if (d.cash === undefined) d.cash = 0;
  d.month = d.month || { key: districtMonthKey(), rents: 0, tax: 0, land: 0, works: 0 };
  d.hist = d.hist || [];
  // lot A2 : budget de l'année (d.budget, et celui d'avant), emprunts, arriéré de mensualités, bilans des années closes
  if (d.budget === undefined) d.budget = null;
  if (d.budgetPrev === undefined) d.budgetPrev = null;
  d.loans = d.loans || [];
  d.review = d.review || [];
  d.launched = d.launched || [];
  if (d.arrears === undefined) d.arrears = 0;
  d.services = d.services || { wait: null }; // lot B : ce que le district attend pour son service suivant
  d.town = d.town || { wait: null, ask: null, grant: null, noAskUntil: 0, noAskWhy: null, since: null }; // lot BV4-11 : son bourg attendu, sa demande de dotation, ses versements
  d.road = d.road || { unpaid: 0, wait: null, next: null, skip: {} }; // lot D : l'entretien des voies du mois (part non payée), la piste attendue, les points sans tracé
  d.cadastre = d.cadastre || { share: 0 }; // lot C : la part enregistrée des logements du district (habitants), qui ne baisse jamais
  d.ytd = d.ytd || newDistrictYtd();
}
// Un mouvement de la caisse, compté dans le mois en cours et dans l'année
function districtBook(d, kind, v) {
  d.month[kind] = (d.month[kind] || 0) + v;
  d.ytd[kind] = (d.ytd[kind] || 0) + v;
}
// Une recette (kind : rents, tax ou land) entre dans la caisse du district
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
const districtCommitted = d => districtProjects(d).filter(p => p.type !== 'road' && !p.btp).reduce((t, p) => t + Math.max(0, projectPlan(p).total - (p.spent || 0)), 0) + districtProjects(d).filter(p => p.btp).reduce((t, p) => t + Math.max(0, fullPrice(p) - fullPaid(p)), 0); // un marché signé : ce qui reste à verser ; une concession bâtie par une entreprise ne coûte rien à la caisse
// La caisse peut-elle payer la semaine de ce chantier ? (sinon il attend, la caisse ne descend jamais sous zéro)
function districtCanPay(p) {
  const d = districtById(p.district);
  if (!d) return false;
  const plan = projectPlan(p);
  const pace = plan.total / Math.max(1, plan.minWeeks); // lot D : au moins une semaine de dépense, même quand le devis est déjà dépensé (un camp de piste qui attend des ouvriers continue de dépenser)
  return (d.cash || 0) - districtReserve(d) >= Math.max(Math.min(Math.max(0, plan.total - (p.spent || 0)), pace * 2), pace);
}

// ================= Emprunts, réserve, arriéré (lot A2) =================
// Les mensualités en cours d'un district (par mois), son excédent courant des 12 derniers mois sans elles, et la réserve qu'elles exigent
const districtLoanPay = d => (d.loans || []).reduce((t, l) => t + (l.left > 0 ? l.payment : 0), 0);
function districtRev12(d) { // recettes propres des 12 derniers mois clos ; moins de 12 mois connus : la moyenne des mois connus × 12
  const h = (d.hist || []).slice(0, 12);
  return h.length ? h.reduce((t, r) => t + (r.rents || 0) + (r.tax || 0) + (r.land || 0), 0) / h.length * 12 : 0;
}
function districtLand12(d) { // dont l'impôt foncier (lot C), même rythme
  const h = (d.hist || []).slice(0, 12);
  return h.length ? h.reduce((t, r) => t + (r.land || 0), 0) / h.length * 12 : 0;
}
const districtReserve = d => DISTRICT.reserveMonths * (districtLoanPay(d) + districtServicesCost(d) + districtRoadCost(d)) + (d.arrears || 0); // V4A-0 : la réserve garde aussi 3 mois de services et d'entretien : un chantier ne mange pas l'argent des salaires
// Pourquoi ce district ne lance plus de chantier ni n'emprunte : un arriéré de mensualités, ou des recettes qui ne couvrent plus les mensualités
let districtSaving = null; // le district qui met de côté pour sa priorité, pendant qu'il passe ses chantiers en revue
function districtStop(d) {
  if (districtSaving === d) return `le district garde son argent pour sa priorité (${DISTRICT_PRIORITY[d.priority].toLowerCase()})`;
  if ((d.arrears || 0) > 0.5) return `arriéré de mensualités : ${fmt(d.arrears)}`;
  if (d.road && d.road.unpaid > 0.01) return `entretien des voies impayé (${fmt(d.road.cost - d.road.paid)} sur ${fmt(d.road.cost)} le mois dernier)`;
  if ((d.loans || []).length && districtLoanPay(d) > 0 && districtRev12(d) < districtLoanPay(d) * 12) return 'ses recettes des 12 derniers mois ne couvrent plus ses mensualités';
  return null;
}

// ================= Impôt sur le revenu du district =================
// Le taux : réglé par le joueur, réduit pour que celui de l'État plus celui du district ne dépasse jamais le maximum
// 24 décembre 2026 : chaque chef fixe le sien, sous ce plafond ; le taux moyen (pondéré par les habitants enregistrés) sert au calcul des ménages
const districtRateSet = () => state.districtTaxRate ?? DISTRICT.rateCap;
const districtRateMax = () => clamp(Math.min(districtRateSet(), Math.max(0, taxMax() - state.taxRate)), 0, 1);
const districtRateOf = d => Math.min(d.rate ?? DISTRICT.taxRate, districtRateMax());
const districtRateEff = () => { const P = districtPops(); return P.inside > 0 ? [...P.by].reduce((t, [d, n]) => t + districtRateOf(d) * n, 0) / P.inside : 0; };
// Chaque 1er janvier : le chef monte son taux quand ses recettes ne couvrent pas son fonctionnement, et le baisse quand la caisse déborde
function districtSetRate(d) {
  const run = districtLoanPay(d) + districtServicesCost(d) + districtRoadCost(d), own = districtRev12(d) / 12, was = d.rate ?? DISTRICT.taxRate, max = districtRateMax();
  if (run < 1) return;
  if (own < run && was < max - 1e-9) d.rate = Math.min(max, was + DISTRICT.rateStep);
  else if (own > run * 1.5 && d.cash > run * 24 && was > DISTRICT.rateStep) d.rate = was - DISTRICT.rateStep;
  if (Math.abs((d.rate ?? was) - was) > 1e-9) addLog(`${d.name} : le chef ${d.rate > was ? 'monte' : 'baisse'} l’impôt du district de ${fmt(was * 100)} à ${fmt(d.rate * 100)} %.`);
}
// Où vit la population : par district (le plus ancien d'abord pour une case dans deux territoires) et au total.
// Lot B : seule la population enregistrée à l'état civil (`by`) paie l'impôt du district ; `byAll` compte tous les habitants du district.
function districtPops() {
  const reg = registeredCells(), by = new Map(), byAll = new Map();
  let all = 0;
  for (const c of state.cells) {
    if (!(c.pop > 0)) continue;
    all += c.pop;
    const d = districtOf(c);
    if (!d) continue;
    byAll.set(d, (byAll.get(d) || 0) + c.pop);
    if (reg.has(idx(c.x, c.y))) by.set(d, (by.get(d) || 0) + c.pop);
  }
  const sum = m => [...m.values()].reduce((t, v) => t + v, 0);
  return { by, byAll, all, inside: sum(by), insideAll: sum(byAll) };
}
// La part de la population qui vit dans un district et y est enregistrée (elle seule paie l'impôt du district)
const districtCover = () => { const P = districtPops(); return P.all > 0 ? P.inside / P.all : 0; };
// Le partage de l'impôt de la semaine : [id du district, part], figé au moment où les ménages le paient
function districtTaxShares() {
  const P = districtPops();
  const all = [...P.by].reduce((t, [d, n]) => t + n * districtRateOf(d), 0);
  return all > 0 ? [...P.by].map(([d, n]) => [d.id, n * districtRateOf(d) / all]) : [];
}
// À l'étape des paiements, en même temps que l'impôt de l'État : l'impôt du district entre dans la caisse de chaque district
function districtsCollectTax() {
  const hh = state.hh;
  if (!hh || !hh.taxPending || !(hh.dtax > 0)) return;
  for (const [id, share] of hh.dShares || []) { const d = districtById(id); if (d) districtCredit(d, 'tax', hh.dtax * share); }
}

// ================= Impôt foncier (lot C) =================
// Chaque semaine, à l'étape du loyer (housingWeek) : 10 % des loyers touchés par les propriétaires pour les locataires du district, × la part enregistrée
// par son cadastre. Pris sur les loyers des propriétaires (leurs bénéfices), versé à la caisse du district ; renvoie le total prélevé.
function districtsLandTax(rent) {
  if (!(rent > 0)) return 0;
  const P = districtPops();
  if (!(P.all > 0)) return 0;
  let total = 0;
  for (const d of state.districts || []) {
    ensureDistrictFinance(d);
    const share = d.cadastre.share, pop = P.byAll.get(d) || 0;
    if (!(share > 0) || !(pop > 0)) continue;
    const v = rent * DISTRICT.landTaxRate * (pop / P.all) * Math.min(1, share / pop);
    districtCredit(d, 'land', v);
    total += v;
  }
  return total;
}

// ================= Marchés =================
// Les habitants servis par chaque marché (le plus proche, comme marketShares)
function marketPops() {
  const out = {};
  for (const c of state.cells) if (c.pop > 0) { const m = marketOf(c); if (m) out[m.key] = (out[m.key] || 0) + c.pop; }
  return out;
}
const districtMarkets = d => Object.values(state.markets || {}).filter(m => districtOf(marketCell(m)) === d);
const zoneTarget = (m, z, pops, growth = 1) => Math.ceil((pops[m.key] || 0) * growth / MARKET.zones[z].per);
// Les tranches de 10 places qu'il faut à une zone : seulement si elle est presque pleine, ou si quelqu'un attend sans place
function zoneTranches(m, z, pops = marketPops(), growth = 1) {
  const tot = m[z] || 0, used = zoneUsed(m, z), Z = MARKET.zones[z], wait = zoneQueue(m, z).length > 0 && used >= tot;
  if (marketWorks(m, Z.type) || marketWorks(m, 'marketBase') || !wait && used < tot * MARKET.fullAt) return 0;
  return clamp(Math.max(wait ? 1 : 0, Math.ceil((zoneTarget(m, z, pops, growth) - tot) / MARKET.step)), 0, MARKET.maxTranches);
}
// Un chantier d'extension de ce marché, de n'importe quel maître d'ouvrage (le district ou l'État), déjà prévu ou en cours
const marketWork = (m, type) => state.projects.find(p => p.type === type && p.x === m.x && p.y === m.y && ['planned', 'queued', 'active'].includes(p.status));
const MARKET_EXT = { marketBase: '30 places', marketShops: '10 boutiques de vivres', marketHomes: '10 boutiques de la maison', marketDepots: '10 dépôts' };
// ---------- Les marchés en concession, ou BOT (24 et 25 décembre 2026, décisions de l'auteur) ----------
// Un district dont la caisse ne suffit pas, ou qui vit surtout de sa dotation, fait payer un marché neuf (les 30 premières places, ou une tranche) par un autre, qui en touche les loyers
// quelques années ; puis le marché revient au district. Trois payeurs, dans cet ordre : un commerçant qui a de l'épargne (il verse, le district bâtit et garde le reste) ;
// une entreprise de travaux (elle bâtit elle-même, sur sa caisse) ; l'Épargne populaire (elle verse, comme un placement).
const districtGranted = (d, y = districtYearNow()) => { const b = districtBudgetFor(d, y); return b && b.voted ? (b.granted || 0) + (b.opGranted || 0) : 0; };
const districtNeedsPartner = d => { const g = districtGranted(d); return g > 0.5 && districtRev12(d) < g; };
const annuity = (years, r) => (1 - Math.pow(1 + r, -years)) / r;
const botRights = () => (state.btpGuests || []).filter(a => a.bot > 0);
const botZones = type => type === 'marketBase' ? Object.keys(MARKET.zones) : Object.keys(MARKET.zones).filter(z => MARKET.zones[z].type === type);
const botLive = b => b.from !== null && state.day < b.until;
// Les loyers d'une année pleine de ces places : occupées comme la zone l'est aujourd'hui ; pour un premier marché, selon les habitants qu'il servira
const botYear = (m, type) => { const pop = marketPops()[m.key] || cellAt(m.x, m.y).pop || 0; return botZones(type).reduce((t, z) => t + 10 * MARKET.placeRentWeek * WEEKS_PER_YEAR * clamp((m[z] || 0) > 0 ? zoneUsed(m, z) / m[z] : pop / MARKET.zones[z].per / 10, 0.3, 1), 0); };
// Combien d'années de loyers valent la somme versée, par demi-année ; rien au-delà du plafond
const botYears = (v, year, r) => { for (let n = 1; n <= DISTRICT.bot.max; n += 0.5) if (year * annuity(n, r) >= v - 1) return n; return null; };
function botOffer(m, type, p, quote) {
  const B = DISTRICT.bot, year = botYear(m, type), least = quote * Math.max(B.margin, worksRatio() * B.over), full = Math.max(least, year * annuity(B.min, B.yield)), out = (k, w, v, r) => { const n = botYears(v, year, r); return n ? { k, ...w, v: Math.round(v), n } : null; };
  // Une entreprise née de l'Office de construction a droit à un marché par technicien (Charles, 27 décembre 2026) : elle passe la première
  { const P0 = projectPlan(p), plan = { ...P0, total: P0.total * worksRatio(), base: P0.total }, R = projectRegion(p), w = botRights().filter(a => a.cash - btpHeld(a) >= plan.total * BTP.office.botKeep).map(a => btpBid(a, p, plan, R, 1, 0) || { a, price: plan.total * (1 + BTP.margin.home) }).sort((x, y) => y.a.bot - x.a.bot)[0], o = w && homeSpace(w.a) >= 1 ? out('btp', { id: w.a.id, name: w.a.name, plan, R }, w.price, B.yield) : null; if (o) return o; }
  // Un commerçant : il garde une part de son épargne ; plus il verse, plus il garde le marché longtemps
  const x = (state.merchants || []).filter(x => (x.savings || 0) >= least * B.keep).sort((a, b) => b.savings - a.savings)[0], vx = x ? Math.min(full, x.savings / B.keep) : 0;
  if (x && state.debt.reserve >= vx) { const o = out('m', { id: x.id, name: x.name }, vx, B.yield); if (o) return o; }
  // Une entreprise de travaux : elle avance tout le chantier, au coût réel, avec sa marge
  if (worksOpen()) { const P0 = projectPlan(p), plan = { ...P0, total: P0.total * worksRatio(), base: P0.total }, R = projectRegion(p), L = btpAll().filter(a => a.cash - btpHeld(a) >= plan.total * B.btpKeep).map(a => btpBid(a, p, plan, R, 1, 0)).filter(Boolean).sort((a, b) => a.price - b.price)[0], o = L && out('btp', { id: L.a.id, name: L.a.name, plan, R }, L.price, B.yield); if (o) return o; }
  return poolRoom('sci') >= least ? out('pool', { id: 0, name: 'L’Épargne populaire' }, least, B.poolYield) : null;
}
// Le loyer de la semaine d'un commerçant, zone par zone : la part des places en concession va à ceux qui les ont payées ; rend ce qui revient au district
function botRent(m, x) {
  let left = 0;
  for (const z in MARKET.zones) {
    const rent = (x[z] || 0) * MARKET.placeRentWeek; if (!(rent > 0)) continue; left += rent;
    for (const b of m.bot || []) if (botLive(b) && botZones(b.type || 'marketShops').includes(z)) { const v = Math.min(left, rent * Math.min(1, 10 / Math.max(1, m[z] || 0))); left -= v; botPay(b, v); }
  }
  return left;
}
function botPay(b, v) {
  b.got += v; const x = !b.k || b.k === 'm' ? (state.merchants || []).find(y => y.id === b.id) : b.k === 'btp' ? btpFirm(b.id) : null;
  if (b.k === 'pool') { state.debt.reserve += v; const back = Math.min(b.bal, v * b.paid / Math.max(1, b.due)); b.bal -= back; poolEarn('districts', v - back); } // une part rend la somme versée, le reste est un gain
  else if (x) x.cash += v; else state.ownersCash = (state.ownersCash || 0) + v; // le payeur parti, sa famille garde le marché jusqu'au bout
}
const poolBots = () => Object.values(state.markets || {}).reduce((t, m) => t + (m.bot || []).reduce((s, b) => s + (b.k === 'pool' ? b.bal || 0 : 0), 0), 0) + storagePool();
function botOpen(p, m) { for (const b of m.bot || []) if (b.p === p.id && b.from === null) { if (b.k === 'btp') b.paid = Math.round(p.btpSpent || b.paid); b.from = state.day; b.until = state.day + Math.round(b.years * 365); addLog(`${marketName(m)} : les ${fmt(b.n)} places payées par ${b.name} ouvrent ; ses loyers sont à ${b.k === 'btp' || b.k === 'pool' ? 'elle' : 'lui'} jusqu’au ${shortDate(b.until)}, puis elles reviennent au district.`); } }
// Chaque mois : une concession finie rend ses places ; ce que l'Épargne n'a pas récupéré est perdu. Un chantier abandonné ferme la sienne
function botMonth() {
  for (const m of Object.values(state.markets || {})) for (const b of (m.bot || []).slice()) {
    if (b.from === null) { const p = projectById(b.p), d = p && districtById(p.district);
      if (b.k === 'pool' && p && d && p.status === 'active' && !p.btp && !districtCanPay(p)) { // le chantier coûte plus que prévu : l'Épargne complète, et garde les places plus longtemps
        const v = Math.min(poolRoom('sci'), Math.max(projectPlan(p).total * 0.3, b.paid * 0.2)), n = botYears(b.paid + v, botYear(m, b.type), DISTRICT.bot.poolYield); if (v > 0 && n) { state.debt.reserve -= v; d.cash += v; districtBook(d, 'bot', v); b.paid += v; b.bal += v; b.years = n; b.due = botYear(m, b.type) * n; addLog(`${marketName(m)} : l’Épargne populaire ajoute ${fmt(Math.round(v))} pour finir le chantier.`); }
      }
      if (b.k === 'btp' && p && p.status !== 'done' && p.btp !== b.id || !p) { if (b.k === 'pool' && b.bal > 0) { poolBook().lost += b.bal; b.bal = 0; } m.bot = m.bot.filter(y => y !== b); } }
    else if (!botLive(b) && b.k === 'pool' && b.bal > 0) { poolBook().lost += b.bal; b.bal = 0; }
  }
}

// Lance l'extension : si la caisse couvre le devis (avec une marge pour les prix), sinon le district attend
function districtLaunch(d, m, type) {
  const tpl = PROJECTS[type];
  const p = newProjectRecord({ type, name: tpl.name, ministry: tpl.ministry, x: m.x, y: m.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), district: d.id });
  const stop = districtStop(d); if (stop) d.stop = stop; // lot A2 : arriéré ou mensualités non couvertes : plus de chantier sur sa caisse ; un marché payé par un autre reste possible (25 décembre 2026)
  const quote = tenderCost(p), need = quote * DISTRICT.safetyMargin, free = d.cash - districtReserve(d) - districtCommitted(d);
  const wait = why => { if (!d.wait) d.wait = { market: marketName(m), ext: MARKET_EXT[type], need, have: Math.max(0, free), why: why || null }; };
  const bot = stop || free < need || districtNeedsPartner(d) || botRights().length ? botOffer(m, type, p, quote) : null, btp = bot && bot.k === 'btp';
  if (!btp && (bot ? Math.max(0, free) + bot.v : stop ? 0 : free) < need) { wait(bot ? null : 'personne ne peut encore le payer d’avance'); return false; }
  state.projects.push(p);
  if (btp) p.btp = bot.id; // elle bâtit et paie : la caisse du district n'y touche pas
  const err = launchProject(p, btp);
  if (err) { state.projects = state.projects.filter(x => x !== p); wait(err); return false; }
  if (bot) {
    if (bot.k === 'm') { const x = state.merchants.find(y => y.id === bot.id); x.savings -= bot.v; } // l'épargne d'un commerçant est déposée à l'Épargne populaire
    if (btp) { const A = btpBySite(p); if (A.bot > 0) A.bot--; const days = Math.ceil(bot.plan.minWeeks * BTP.slack + BTP.startWeeks) * 7; if (!A.btp.regions.includes(bot.R)) A.btp.regions.push(bot.R); Object.assign(p, { btpPrice: 0, btpEst: bot.plan.total, btpPlan: bot.plan.base, btpPaid: 0, btpSpent: 0, btpStep: 0, btpDue: state.day + days }); }
    else { state.debt.reserve -= bot.v; d.cash += bot.v; districtBook(d, 'bot', bot.v); }
    const M = ensureMarket(cellAt(m.x, m.y)); (M.bot = M.bot || []).push({ k: bot.k, id: bot.id, name: bot.name, p: p.id, type, n: botZones(type).length * 10, paid: bot.v, bal: bot.k === 'pool' ? bot.v : 0, due: botYear(M, type) * bot.n, years: bot.n, day: state.day, from: null, until: null, got: 0 });
    addLog(`${d.name} : ${bot.name} ${btp ? 'bâtit à ses frais' : `verse ${fmt(bot.v)} pour`} ${MARKET_EXT[type]} au ${marketName(m)} ; ${bot.k === 'm' ? 'il' : 'elle'} en touche les loyers pendant ${fmt(bot.n)} ans, puis tout revient au district.`);
  }
  d.launched.push({ day: state.day, type });
  d.launched = d.launched.filter(l => state.day - l.day <= 730);
  d.ytd.ext = (d.ytd.ext || 0) + 1;
  addLog(`${d.name} : extension du ${marketName(m)} (${MARKET_EXT[type]}), devis ${fmt(quote)}.`);
  return true;
}
// Une fois par mois : un marché sans place reçoit ses 30 premières places d'un seul chantier ; ensuite, chaque zone presque pleine reçoit ses tranches de 10 (zoneTranches)
// Chacune doit être couverte par la caisse.
const marketWorks = (m, type) => state.projects.filter(p => p.type === type && p.x === m.x && p.y === m.y && ['planned', 'queued', 'active'].includes(p.status)).length;
function districtBuildMarkets(d) {
  const pops = marketPops();
  d.wait = null;
  d.stop = null;
  // Le marché le plus en retard d'abord (boutiques manquantes, puis file d'attente) : c'est lui qui passe en premier sur la caisse
  const late = m => (placesTotal(m) ? 0 : 100) + Object.keys(MARKET.zones).reduce((t, z) => t + zoneTranches(m, z, pops) * 10 + zoneQueue(m, z).length, 0);
  // Un district sans marché ouvre le sien, dans son bourg le plus peuplé (24 décembre 2026)
  if (!districtMarkets(d).length) {
    const c = districtCells(d).filter(c => (isCapital(c) || townsAt(c).length) && c.pop >= 100).sort((a, b) => b.pop - a.pop)[0], m = c && { key: idx(c.x, c.y), x: c.x, y: c.y, shops: 0, homes: 0, depots: 0 };
    if (m && !marketWork(m, 'marketBase')) districtLaunch(d, m, 'marketBase');
  }
  for (const m of districtMarkets(d).sort((a, b) => late(b) - late(a) || a.key - b.key)) {
    if (!placesTotal(m)) { if (!marketWork(m, 'marketBase') && (pops[m.key] || 0) >= 100) districtLaunch(d, m, 'marketBase'); continue; }
    for (const z in MARKET.zones) for (let i = zoneTranches(m, z, pops); i > 0; i--) if (!districtLaunch(d, m, MARKET.zones[z].type)) break;
  }
  if (d.wait) d.waitSince = d.waitSince || state.day; else d.waitSince = null;
}

// ================= Les voies du district (lot D) =================
// Dans son territoire, la caisse du district paie l'entretien des voies (1 par km de piste, 4 par km de route empierrée, ROAD) au changement de mois, après
// les mensualités et avant les services ; ailleurs ce sont les Travaux publics (opexNeed). Une part non payée use les voies (roadsWeek) : la piste perd 1/52
// par semaine et disparaît à 0. Une fois par mois, après les marchés et les services, il relie son siège au point le plus proche de son territoire qui ne l'est pas.
const districtRoadCost = d => roadUpkeep(roadKm(d)); // par mois
function districtRoadsMonth(d) {
  const k = roadKm(d), cost = roadUpkeep(k), paid = Math.min(Math.max(0, d.cash), cost);
  if (paid > 0) { d.cash -= paid; districtBook(d, 'roads', paid); toHH('wages', paid); flow('districtServices', paid); }
  const R = d.road;
  R.track = k.track; R.paved = k.paved; R.cost = cost; R.paid = paid; R.unpaid = cost > 0.5 ? Math.max(0, 1 - paid / cost) : 0;
  if (R.unpaid > 0.01 && !R.warned) { R.warned = true; addLog(`${d.name} : la caisse ne couvre pas l’entretien des voies (${fmt(paid)} payés sur ${fmt(cost)}) ; les pistes s’usent.`); }
  else if (R.unpaid <= 0.01) R.warned = false;
}
const districtRoadWork = d => state.projects.find(p => p.type === 'road' && p.district === d.id && ['planned', 'queued', 'active'].includes(p.status));
// Les cases reliées au siège par des pistes (huit voisines), siège compris s'il a une piste
function roadComponent(seat) {
  const seen = new Set();
  if (!seat || !(seat.road || seat.paved)) return seen;
  const todo = [seat];
  seen.add(idx(seat.x, seat.y));
  while (todo.length) {
    const c = todo.pop();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const n = (dx || dy) && cellAt(c.x + dx, c.y + dy);
      if (n && (n.road || n.paved) && !seen.has(idx(n.x, n.y))) { seen.add(idx(n.x, n.y)); todo.push(n); }
    }
  }
  return seen;
}
// Le point reliable (bourg, hameau, site, entrepôt, chantier) de son territoire, le plus proche du siège, qui n'est pas encore relié à lui par la route
function districtRoadTarget(d, comp) {
  const seat = cellAt(d.x, d.y), skip = d.road.skip || {};
  return roadPoints().filter(pt => {
    const c = cellAt(pt.x, pt.y);
    return districtOf(c) === d && c !== seat && !comp.has(idx(pt.x, pt.y)) && !(state.day - (skip[pt.x + ',' + pt.y] ?? -1e9) < DISTRICT.roadSkipDays);
  }).sort((a, b) => Math.hypot(a.x - seat.x, a.y - seat.y) - Math.hypot(b.x - seat.x, b.y - seat.y))[0] || null;
}
function districtBuildRoad(d) {
  const R = d.road;
  R.wait = null; R.next = null;
  if (districtRoadWork(d)) return;
  const seat = cellAt(d.x, d.y), comp = roadComponent(seat), pt = districtRoadTarget(d, comp);
  if (!pt) return;
  const from = comp.size ? [...comp].map(i => state.cells[i]).sort((a, b) => Math.hypot(a.x - pt.x, a.y - pt.y) - Math.hypot(b.x - pt.x, b.y - pt.y))[0] : seat;
  const tpl = PROJECTS.road;
  const p = newProjectRecord({ type: 'road', name: `Piste vers ${cityName(cellAt(pt.x, pt.y))}`, ministry: tpl.ministry, x: from.x, y: from.y, from: { x: from.x, y: from.y }, dest: { x: pt.x, y: pt.y }, paved: false, segments: [], plan: [], route: [], district: d.id });
  planRoad(p);
  if (!p.plan.length) { R.skip[pt.x + ',' + pt.y] = state.day; return; }
  const quote = tenderCost(p), need = quote * DISTRICT.safetyMargin, free = d.cash - districtReserve(d) - districtCommitted(d);
  const up = (p.route || []).filter(([x, y]) => !cellAt(x, y).road).length * MAP.cellKm * ROAD.trackUpkeepPerKmMonth, label = `piste vers ${cityName(cellAt(pt.x, pt.y))}`;
  R.next = { name: cityName(cellAt(pt.x, pt.y)), x: pt.x, y: pt.y, quote, up, weeks: projectPlan(p).minWeeks, km: p.plan.reduce((t, s) => t + s.km, 0) };
  const wait = (kind, n, h, why) => { R.wait = { label, kind, need: n, have: h, why: why || null }; R.waitSince = R.waitSince || state.day; };
  const stop = districtStop(d);
  if (stop) { wait('stop', 0, 0, stop); return; }
  const rev = districtIncome(d), needRev = (districtLoanPay(d) + districtRoadCost(d) + up + districtServicesCost(d)) * DISTRICT.serviceMargin;
  if (rev < needRev) { wait('rev', needRev, rev); return; }
  if (free < need) { wait('cash', need, Math.max(0, free)); return; }
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); R.skip[pt.x + ',' + pt.y] = state.day; wait('err', need, free, err); return; }
  addLog(`${d.name} : ${label} (${fmt(R.next.km)} km), devis ${fmt(quote)}.`);
  R.waitSince = null; R.next = null;
  d.ytd.pistes = (d.ytd.pistes || 0) + 1;
}

// ================= Budget du 1er septembre (lot A2) =================
// Le coût d'une extension de marché au devis du jour (sans créer de chantier)
function districtQuote(m, type) {
  const tpl = PROJECTS[type];
  return projectPlan({ type, district: true, status: 'draft', x: m.x, y: m.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), consumed: {}, spent: 0 }).total;
}
// La croissance de la population sur les 12 derniers mois : celle du district si son relevé remonte à un an, sinon celle du pays
function districtGrowth(d) {
  const old = (d.hist || [])[11];
  if (old && old.pop > 0) return { value: clamp(districtPop(d) / old.pop, 1, 2), src: 'du district' };
  const h = state.history || [], then = h[h.length - WEEKS_PER_YEAR];
  if (then && then.pop > 0) return { value: clamp(totalPopulation() / then.pop, 1, 2), src: 'du pays' };
  return { value: 1, src: 'aucune' };
}
// Le programme chiffré : les places de marché qu'il faudra (population × croissance), au devis du jour
function districtProgram(d, growth = 1) {
  const pops = marketPops(), items = [], ms = districtMarkets(d).sort((a, b) => a.key - b.key);
  let cost = 0, shops = 0, depots = 0;
  for (const m of ms) {
    const L = placesTotal(m) ? Object.keys(MARKET.zones).map(z => [MARKET.zones[z].type, zoneTranches(m, z, pops, growth)]) : [['marketBase', marketWorks(m, 'marketBase') || (pops[m.key] || 0) < 100 ? 0 : 1]];
    for (const [type, n] of L) if (n) { const unit = districtQuote(m, type); items.push({ market: marketName(m), type, n, unit }); cost += n * unit; if (type === 'marketDepots') depots += n; else shops += n; }
  }
  const sv = districtServicesProgram(d); // lot B : les bâtiments de service prévus, au devis du jour
  items.push(...sv.items);
  cost += sv.cost;
  const tw = districtTownProgram(d, growth); // lot BV4-11 : les bourgs des cases pleines
  items.push(...tw.items);
  cost += tw.cost;
  const pp = districtPipesProgram(d); // les bourgs à raccorder aux grandes conduites
  items.push(...pp.items);
  cost += pp.cost;
  const nx = !districtRoadWork(d) && d.road && d.road.next, monthsToJan = 12 - dateOf(state.day).getUTCMonth(); // lot D : la piste qu'il attend (devis du dernier relevé du mois), son entretien dès son achèvement
  let run12 = sv.run12, runMonth = sv.runMonth;
  if (nx) { items.push({ market: `piste vers ${nx.name}`, type: 'road', n: 1, unit: nx.quote }); cost += nx.quote; run12 += nx.up * clamp(12 - (1 + Math.ceil(nx.weeks / WEEKS_PER_MONTH) - monthsToJan), 0, 12); runMonth += nx.up; }
  return { items, cost, shops, depots, services: sv.items.length, towns: tw.items.length, pipes: pp.items.length, roads: nx ? 1 : 0, run12, runMonth, n: shops + depots + sv.items.length + tw.items.length + pp.items.length + (nx ? 1 : 0) };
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
  const rev12 = districtRev12(d), pay12 = districtLoanPay(d) * 12, g = districtGrowth(d), program = districtProgram(d, g.value), services = (districtServicesCost(d) + districtRoadCost(d)) * 12 + program.run12; // lot B : 12 mois des services ouverts, plus ceux du programme à partir de leur achèvement
  const free = Math.max(0, d.cash - districtReserve(d) - districtCommitted(d)), surplus = rev12 - services - pay12;
  // V4A-0 : le fonctionnement n'est jamais présenté en négatif : le district demande à l'État le manque pour faire tourner tous ses services, ouverts et prévus (une année pleine), mensualités comprises, avec la marge des services (DISTRICT.serviceMargin)
  // La caisse libre passe d'abord au fonctionnement, puis à l'investissement ; la dotation ne couvre que le reste
  const opGap = Math.max(0, ((districtServicesCost(d) + districtRoadCost(d) + program.runMonth) * 12 + pay12) * DISTRICT.serviceMargin - rev12), opFree = Math.min(free, opGap);
  const opAsk = Math.ceil(opGap - opFree), ask = Math.ceil(Math.max(0, program.cost - (free - opFree) - Math.max(0, surplus)));
  const b = { year, day: state.day, rev12, land12: districtLand12(d), services, servicesOpen: districtServicesCost(d) * 12, roads12: districtRoadCost(d) * 12, pay12, surplus, growth: g.value, growthSrc: g.src, program, free: free - opFree, ask, granted: ask, opAsk, opFree, opGranted: opAsk, voted: false, months: 0, drawn: 0 };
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
  const cost = done.reduce((t, b) => t + b.program.cost, 0), ask = done.reduce((t, b) => t + b.ask, 0), opAsk = done.reduce((t, b) => t + b.opAsk, 0);
  addLog(`${done.length > 1 ? `Les ${fmt(done.length)} districts présentent leur` : 'Le district présente son'} budget ${year} : programme ${fmt(cost)}, dotation d’investissement demandée ${fmt(ask)}, dotation de fonctionnement demandée ${fmt(opAsk)}.`);
}
// Le vote (validation de l'écran d'octobre) : dotation accordée par district (par défaut la demande), emprunt recalculé ; renvoie le total accordé
function districtsVote(year, grants = {}, opGrants = {}) {
  let total = 0;
  for (const d of state.districts || []) {
    const b = d.budget;
    if (!b || b.voted || b.year !== year) continue;
    const g = clamp(Math.round(Number(grants[d.id] ?? b.ask) || 0), 0, b.ask), L = districtLoanCalc(d, b, g);
    const og = clamp(Math.round(Number(opGrants[d.id] ?? b.opAsk) || 0), 0, b.opAsk || 0); // V4A-0 : dotation de fonctionnement accordée
    Object.assign(b, { granted: g, opGranted: og, voted: true, loan: L.loan, loanPay: L.pay, cut: L.cut, cutN: L.cutN, loanLeft: L.loan });
    total += g + og;
  }
  return total;
}
// Dotation de premier établissement : le coût des extensions qu'il faut tout de suite pour une boutique pour 100 habitants (le premier programme)
// Lot BV4-11 : plus douze mois de fonctionnement des services reçus de l'État (ceux du programme sont déjà dans le budget de septembre)
// V4A-0 : elle couvre aussi le fonctionnement de ses services jusqu'au 31 décembre qui suit son premier budget (au moins 12 mois), services ouverts et services du programme
function districtFirstGrantParts(d) {
  const dt = dateOf(state.day), m = dt.getUTCMonth(), y = dt.getUTCFullYear() + (m < DISTRICT.budgetMonth ? 1 : 2);
  const months = Math.max(DISTRICT.serviceYearMonths, (y - dt.getUTCFullYear()) * 12 - m), pr = districtProgram(d, 1);
  const free = Math.max(0, d.cash - districtReserve(d) - districtCommitted(d));
  const op = Math.max(0, Math.ceil((districtServicesCost(d) + districtRoadCost(d) + pr.runMonth) * months * DISTRICT.serviceMargin) - free); // tous ses services, ouverts et prévus, avec la marge, moins la caisse libre
  return { inv: Math.ceil(pr.cost), op, months, until: Math.round((Date.UTC(y, 0, 1) - Date.UTC(START.year, 0, 1)) / 86400000), program: pr };
}
const districtFirstGrantProposal = d => { const p = districtFirstGrantParts(d); return p.inv + p.op; };
// Le joueur peut donner plus ou moins que la proposition, jusqu'à ce que le Trésor peut dépenser
// La somme écrite d'avance : la proposition, sans dépasser la moitié de ce que le Trésor peut dépenser (un district lointain coûte cher en charrettes)
const districtFirstGrantStart = d => Math.min(districtFirstGrantProposal(d), Math.max(0, Math.floor(spendable() / 2)));
const districtFirstGrantMax = () => Math.max(0, Math.floor(spendable()));
// Ce que la dotation de fonctionnement versée (ou celle du premier établissement) apporte par mois : elle compte avec les recettes propres pour ouvrir et garder les services
function districtOpSupport(d) {
  const b = districtBudgetFor(d, dateOf(state.day).getUTCFullYear());
  if (b && b.voted) return (b.opGranted || 0) / 12;
  return d.firstOp && state.day < d.firstOp.until ? d.firstOp.monthly : 0;
}
// Une caisse pleine compte aussi : ce qui dépasse sa réserve, étalé sur cinq ans (24 décembre 2026 ; un district riche restait sans service faute de recettes)
const districtIncome = d => districtRev12(d) / 12 + districtOpSupport(d) + Math.max(0, d.cash - districtReserve(d)) / DISTRICT.cashMonths; // par mois

// ================= Versements et emprunts (lot A2) =================
// L'argent que le Trésor doit aux districts, payé à l'étape des paiements de la semaine (state.grantsDue : id du district → somme)
function districtGrantDue(d, v, run = false) {
  if (!(v > 0)) return;
  state.grantsDue = state.grantsDue || {};
  state.grantsDue[d.id] = (state.grantsDue[d.id] || 0) + v; if (run) state.grantsRun = (state.grantsRun || 0) + v; // la dotation de fonctionnement : au compte Services ; le reste, au compte Investissement
}
const districtGrantsTotal = () => ministryPaused('interior') ? 0 : Object.values(state.grantsDue || {}).reduce((t, v) => t + v, 0);
function districtsPayGrants() {
  if (ministryPaused('interior')) return; // l'Intérieur en pause : les dotations attendent le mois suivant
  for (const id in state.grantsDue || {}) {
    const d = districtById(Number(id)), v = state.grantsDue[id];
    if (d && v > 0) { ensureDistrictFinance(d); d.cash += v; districtBook(d, 'grants', v); }
  }
  state.grantsDue = {}; state.grantsRun = 0;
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
    const rel = releaseState(), floor = poolFloor();
    const room = Math.min(PRIVATE.releaseShare * rel.base - rel.spent, PRIVATE.releaseYearShare * projectedYearReserve(rel) - rel.ySpent, state.debt.reserve - floor, poolRoom('long'), debtCap('districts'));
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
  let due = d.arrears || 0, gain = 0;
  for (const l of d.loans) {
    if (!(l.left > 0)) continue;
    const interest = l.bal * l.rate / 12, pay = l.left === 1 ? l.bal + interest : Math.min(l.payment, l.bal + interest);
    l.bal = Math.max(0, l.bal - (pay - interest)); l.left--;
    due += pay; gain += interest;
  }
  d.loans = d.loans.filter(l => l.left > 0);
  if (!(due > 0)) return;
  const paid = Math.min(Math.max(0, d.cash), due), before = d.arrears || 0;
  d.cash -= paid;
  state.debt.reserve += paid; poolEarn('districts', Math.min(paid, gain)); // capital et intérêts reviennent à l'épargne ; les intérêts font son résultat
  districtBook(d, 'loanPaid', paid);
  d.arrears = due - paid < 0.5 ? 0 : due - paid;
  if (d.arrears > 0 && !(before > 0)) addLog(`${d.name} : la caisse ne couvre pas la mensualité (${fmt(d.arrears)} impayés) ; plus de nouveau chantier tant que l’arriéré dure.`);
  else if (before > 0 && !(d.arrears > 0)) addLog(`${d.name} : l’arriéré de mensualités est réglé.`);
}
// Au 1er janvier : le bilan de l'année close, prévu face à l'exécuté
function districtCloseYear(d) {
  const y = d.ytd, b = districtBudgetFor(d, y.y);
  d.review.unshift({ year: y.y, from: y.from, partial: dateOf(y.from).getUTCMonth() > 0 || dateOf(y.from).getUTCDate() > 7, planned: b ? { rev12: b.rev12, surplus: b.surplus, cost: b.program.cost, n: b.program.n, services: b.services, ask: b.ask, granted: b.voted ? b.granted + (b.opGranted || 0) : null, loan: b.voted ? b.loan : null, loanPay: b.voted ? b.loanPay : null, cutN: b.cutN } : null,
    done: { svc: y.svc || 0, rents: y.rents, tax: y.tax, land: y.land || 0, grants: y.grants, drawn: y.drawn, loanPaid: y.loanPaid, works: y.works, ext: y.ext || 0, roads: y.roads || 0, pistes: y.pistes || 0 }, cash: d.cash, arrears: d.arrears || 0 });
  d.review.length = Math.min(d.review.length, DISTRICT.reviewYears);
  if (b) b.loanLeft = 0;
  d.ytd = newDistrictYtd();
}
// Les dotations versées aux districts pendant une année (pour le bilan de l'État)
function districtGrantsYear(year) {
  return (state.districts || []).reduce((t, d) => { const r = (d.review || []).find(x => x.year === year); return t + (r ? r.done.grants : d.ytd && d.ytd.y === year ? d.ytd.grants || 0 : 0); }, 0);
}

// ================= Services du district (lot B) =================
// Des bureaux de state.offices avec district: d.id (mêmes types et mêmes effets que ceux de l'État), mais leur facteur est celui du district :
// ouvert ou fermé × la part de leurs postes pourvus (× 0,5 pour un dispensaire sans savon). Ils n'entrent ni dans le fonctionnement des
// ministères, ni dans leurs postes. Le personnel est embauché parmi les actifs libres (state.districtStaff : compté comme employé).
const SERVICE_ORDER = ['civil', 'districtCadastre', 'police', 'dispensary']; // l'ordre dans lequel les services s'ouvrent (et, à l'envers, ferment)
const SERVICE_NAME = { civil: 'état civil', districtCadastre: 'cadastre', police: 'poste de police', dispensary: 'dispensaire' };
const districtJobs = q => (state.districtStaff || {})[q] || 0;
const districtOffices = d => state.offices.filter(o => o.district === d.id).sort((a, b) => SERVICE_ORDER.indexOf(a.type) - SERVICE_ORDER.indexOf(b.type) || (a.seq || 0) - (b.seq || 0));
const districtCadastreOffices = d => districtOffices(d).filter(o => o.type === 'districtCadastre');
function districtStaffRecount() {
  const S = state.districtStaff = {};
  for (const o of state.offices) if (o.district && o.open) for (const q in o.staff) S[q] = (S[q] || 0) + o.staff[q];
}
// La part des postes pourvus (la plus basse des qualifications, comme `staffed`) : 0 pour un bureau fermé
function districtOfficeFill(o) {
  if (!o.open) return 0;
  const need = OFFICE_TYPES[o.type].staff, qs = Object.keys(need);
  return qs.length ? Math.min(1, ...qs.map(q => ((o.staff || {})[q] || 0) / need[q])) : 1;
}
const districtOfficeFactor = o => districtOfficeFill(o) * (o.type === 'dispensary' && !o.soap ? 0.5 : 1);
// Les cases enregistrées : à 2 cases d'un bureau de l'état civil de l'État, ou d'un district ouvert et dont au moins un poste est pourvu
function registeredCells() {
  const r = OFFICE_TYPES.civil.registerCells, out = new Set();
  for (const o of state.offices) {
    if (o.type !== 'civil' || (o.district && !(o.open && districtOfficeFill(o) > 0))) continue;
    for (let y = o.y - r; y <= o.y + r; y++) for (let x = o.x - r; x <= o.x + r; x++) if (cellAt(x, y)) out.add(idx(x, y));
  }
  return out;
}
// Ce que coûte un service par mois : les salaires au barème (WAGES) des postes, plus le savon d'un dispensaire (estimé au prix du marché)
const serviceWages = (type, staff = OFFICE_TYPES[type].staff) => Object.entries(staff).reduce((t, [q, n]) => t + n * WAGES[q], 0);
const serviceSoapEst = type => type === 'dispensary' ? HEALTH.dispensarySoapKgMonth / 1000 * marketPrice('soap') : 0;
const serviceCost = type => serviceWages(type) + serviceSoapEst(type);
// Le coût du mois d'un bureau ouvert : ses postes pourvus (un poste non pourvu ne se paie pas), au prorata si le bureau a ouvert en cours de mois
const officeMonthRatio = o => clamp((state.day - (o.paid ?? state.day)) / 28, 0, 1);
const officeMonthCost = o => (serviceWages(o.type, o.staff || {}) + serviceSoapEst(o.type) * 1.5) * officeMonthRatio(o);
const districtServicesCost = d => districtOffices(d).filter(o => o.open).reduce((t, o) => t + serviceCost(o.type), 0); // par mois, postes tous pourvus
// Embauche : les postes manquants d'un bureau, parmi les actifs libres (jamais le corps des Travaux publics ni les autres employeurs)
function districtHire(o) {
  const need = OFFICE_TYPES[o.type].staff;
  o.staff = o.staff || {};
  for (const q in need) {
    const n = Math.min(need[q] - (o.staff[q] || 0), Math.floor(hireable(q) + 1e-9));
    if (n > 0) { o.staff[q] = (o.staff[q] || 0) + n; state.districtStaff = state.districtStaff || {}; state.districtStaff[q] = (state.districtStaff[q] || 0) + n; }
  }
}
// Postes pourvus et postes du bureau
const officePosts = o => { const need = OFFICE_TYPES[o.type].staff; return [o.open ? Object.keys(need).reduce((t, q) => t + Math.min(need[q], (o.staff || {})[q] || 0), 0) : 0, Object.values(need).reduce((t, v) => t + v, 0)]; };
// Un chantier de service achevé : le bureau du district s'ouvre, son personnel est embauché
function districtOpenOffice(p) {
  const d = districtById(p.district), type = PROJECTS[p.type].effect.office;
  const o = { type, x: p.x, y: p.y, district: p.district, open: true, staff: {}, soap: true, seq: state.nextId++, since: state.day, paid: state.day };
  state.offices.push(o);
  districtHire(o);
  computeCoverage();
  const [got, all] = officePosts(o);
  if (d) addLog(`${d.name} : ${SERVICE_NAME[type]} ouvert à ${cityName(o)}, ${fmt(got)} postes pourvus sur ${fmt(all)}.`);
}
// Lot C : le bureau de l'état civil où s'installe le cadastre : celui qui l'abrite déjà, sinon le plus peuplé du territoire (de l'État, ou d'un district et ouvert)
function districtCadastreHost(d) {
  const civ = state.offices.filter(o => o.type === 'civil' && (!o.district || o.open) && districtOf(cellAt(o.x, o.y)) === d);
  const own = districtCadastreOffices(d)[0], same = own && civ.find(o => o.x === own.x && o.y === own.y);
  return same || civ.sort((a, b) => (cellAt(b.x, b.y).pop || 0) - (cellAt(a.x, a.y).pop || 0) || (a.seq || 0) - (b.seq || 0))[0] || null;
}
// Ce qui manque au district, dans l'ordre état civil, cadastre, police, dispensaire (les bureaux et les chantiers déjà là, de l'État comme des districts, comptent) :
// la liste de ce qu'il faut bâtir pour tout couvrir, un lieu à la fois (le plus peuplé d'abord ; l'état civil commence par le siège)
function districtServiceNeeds(d) {
  const seat = cellAt(d.x, d.y), landing = state.landing && cellAt(state.landing.x, state.landing.y);
  const places = [seat, landing, ...state.towns.map(t => cellAt(t.x, t.y))].filter((c, i, a) => c && a.indexOf(c) === i && districtOf(c) === d).sort((a, b) => (b.pop || 0) - (a.pop || 0));
  const have = type => [...state.offices.filter(o => o.type === type || (type === 'police' && o.type === 'prefecture')),
    ...state.projects.filter(p => p.type === type && ['planned', 'queued', 'active'].includes(p.status))].map(o => ({ x: o.x, y: o.y }));
  const near = (list, c, km) => list.some(o => Math.hypot(o.x - c.x, o.y - c.y) * MAP.cellKm <= km + 1e-9);
  const out = [], r = OFFICE_TYPES.civil.registerCells;
  const civil = have('civil');
  for (const c of [seat, ...places.filter(x => x !== seat)].filter(Boolean)) {
    if (districtOf(c) !== d || civil.some(o => Math.abs(o.x - c.x) <= r && Math.abs(o.y - c.y) <= r)) continue;
    civil.push({ x: c.x, y: c.y }); out.push({ type: 'civil', c });
  }
  // Cadastre (lot C) : un bureau de plus tant que la population dépasse 2 500 × ses bureaux, dans le bureau de l'état civil du territoire (sans chantier)
  const missing = Math.ceil(districtPop(d) / DISTRICT.cadastrePop - 1e-9) - districtCadastreOffices(d).length, host = missing > 0 ? districtCadastreHost(d) : null;
  if (host) for (let i = 0; i < missing; i++) out.push({ type: 'districtCadastre', c: cellAt(host.x, host.y) });
  // Police et dispensaire : un poste sert `capacity` habitants, partagés entre les cases qu'il atteint (computeCoverage) ; le district bâtit dans la
  // case de son territoire qui a le plus d'habitants non servis, tant qu'une case en garde au moins DISTRICT.serviceMinUnserved (plusieurs postes par case possibles)
  const cells = districtCells(d).filter(c => c.pop > 0);
  for (const type of ['police', 'dispensary']) {
    const kind = o => type === 'police' ? (o.type === 'police' || o.type === 'prefecture') : o.type === 'dispensary';
    const list = [...state.offices.filter(o => kind(o) && (!o.district || o.open)), // un bureau ouvert sans personnel compte : en bâtir un autre ne le pourvoirait pas
      ...state.projects.filter(p => kind(p) && ['planned', 'queued', 'active'].includes(p.status))].map(o => ({ type: o.type, x: o.x, y: o.y }));
    for (let n = 0; n < DISTRICT.serviceMaxPerKind; n++) {
      const f = capacityFactor(list, capacityReach);
      let worst = null, most = DISTRICT.serviceMinUnserved - 1e-9;
      for (const c of cells) { const u = c.pop * (1 - f(c)); if (u > most) { most = u; worst = c; } }
      if (!worst) break;
      list.push({ type, x: worst.x, y: worst.y }); out.push({ type, c: worst });
    }
  }
  return out;
}
// Une fois par mois, après les marchés : un seul service en chantier à la fois. Il ne se lance que si la caisse couvre le devis ET si les recettes
// d'un mois couvrent les mensualités et le fonctionnement des services (déjà ouverts et nouveau), avec la marge de DISTRICT.serviceMargin.
function districtBuildServices(d) {
  const S = d.services;
  S.wait = null;
  if (districtProjects(d).some(p => ((PROJECTS[p.type] || {}).effect || {}).office)) return;
  const next = districtServiceNeeds(d)[0];
  if (!next) { S.waitSince = null; return; }
  const label = `${SERVICE_NAME[next.type]} à ${cityName(next.c)}`, tpl = PROJECTS[next.type] || null;
  const wait = (kind, need, have, why) => { S.wait = { type: next.type, label, kind, need, have, why: why || null }; S.waitSince = S.waitSince || state.day; };
  const closed = districtOffices(d).find(o => !o.open && SERVICE_ORDER.indexOf(o.type) <= SERVICE_ORDER.indexOf(next.type)); // V4A-0 : un service fermé plus loin dans l'ordre ne bloque pas celui qui le précède
  if (closed) { wait('closed', 0, 0, `${SERVICE_NAME[closed.type]} ${affDe(cityName(closed))} fermé : il rouvre d’abord`); return; }
  const stop = districtStop(d);
  if (stop) { wait('stop', 0, 0, stop); return; }
  const rev = districtIncome(d), needRev = (districtLoanPay(d) + districtRoadCost(d) + districtServicesCost(d) + serviceCost(next.type)) * DISTRICT.serviceMargin;
  if (rev < needRev) { wait('rev', needRev, rev); return; }
  if (next.type === 'districtCadastre') { // lot C : pas de chantier, le bureau s'ouvre dans l'état civil si la caisse couvre un mois et demi de ses salaires
    const need = serviceCost(next.type) * 1.5, free = d.cash - districtReserve(d) - districtCommitted(d);
    if (free < need) { wait('cash', need, Math.max(0, free)); return; }
    const o = { type: next.type, x: next.c.x, y: next.c.y, district: d.id, open: true, staff: {}, seq: state.nextId++, since: state.day, paid: state.day };
    state.offices.push(o);
    districtHire(o); districtStaffRecount();
    const [got, all] = officePosts(o);
    S.waitSince = null;
    addLog(`${d.name} : ${districtCadastreOffices(d).length > 1 ? 'un bureau de plus du cadastre' : 'cadastre ouvert'} dans l’état civil ${affDe(cityName(o))}, ${fmt(got)} postes pourvus sur ${fmt(all)}.`);
    return;
  }
  const p = newProjectRecord({ type: next.type, name: tpl.name, ministry: tpl.ministry, x: next.c.x, y: next.c.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), district: d.id });
  const quote = tenderCost(p), need = quote * DISTRICT.safetyMargin, free = d.cash - districtReserve(d) - districtCommitted(d);
  if (free < need) { wait('cash', need, Math.max(0, free)); return; }
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); wait('err', need, free, err); return; }
  S.waitSince = null;
  addLog(`${d.name} : ${label}, devis ${fmt(quote)}.`);
}
// Fermeture : le dernier service ouvert ferme, son personnel part ; il n'a plus d'effet ni de coût
function districtCloseOffice(d, o, why) {
  o.open = false; o.staff = {}; o.closedDay = state.day;
  addLog(`${d.name} : ${SERVICE_NAME[o.type]} ${affDe(cityName(o))} fermé faute de recettes (${why}).`);
}
// Soin : 20 kg de savon par mois, pris dans les entrepôts les plus proches du port comme ceux des dispensaires de l'État, payés au vendeur sur la caisse
function districtSoap(d, o) {
  const need = HEALTH.dispensarySoapKgMonth / 1000 * officeMonthRatio(o);
  const r = publicTake(capitalDepot(), 'soap', need), got = r.got, paid = r.paid; // lot V4-B6 : le savon vient de la centrale d'achat public (acheté à la bourse), payé par la caisse du district
  gflow('soap', 'state', got);
  d.cash -= paid;
  districtBook(d, 'svc', paid);
  o.soap = got >= need * 0.5 - 1e-9;
}
// Lot C : l'enregistrement continu. La part enregistrée monte de 250 habitants par bureau du cadastre ouvert (× ses postes pourvus), sans dépasser
// 2 500 par bureau ouvert ni la population du district ; elle ne baisse jamais (un bureau fermé n'enregistre plus, ce qui l'est le reste)
function districtRegisterMonth(d, open) {
  const C = d.cadastre, cads = open.filter(o => o.type === 'districtCadastre');
  const step = cads.reduce((t, o) => t + DISTRICT.cadastreStep * districtOfficeFill(o), 0), cap = Math.min(DISTRICT.cadastrePop * cads.length, districtPop(d));
  const was = C.share;
  C.share = Math.max(was, Math.min(was + step, cap));
  C.step = C.share - was; // ce qui s'est ajouté ce mois-ci
}
// Au changement de mois, après les mensualités et avant les chantiers : embauche des postes vacants, fermeture du dernier service si la caisse
// ne couvre pas le mois, salaires et savon payés sur la caisse, réouverture d'un service fermé quand les recettes le permettent
function districtServicesMonth(d) {
  const offs = districtOffices(d);
  if (!offs.length) return;
  for (const o of offs) if (o.open) districtHire(o);
  const open = offs.filter(o => o.open);
  const total = () => open.reduce((t, o) => t + officeMonthCost(o), 0);
  const due = (state.grantsDue || {})[d.id] || 0; // une dotation due cette semaine arrive avec les paiements : elle compte déjà
  while (open.length && d.cash + due < total()) districtCloseOffice(d, open.pop(), `la caisse, ${fmt(d.cash)}, ne couvre pas le mois des services`);
  districtStaffRecount();
  districtRegisterMonth(d, open);
  for (const o of open) {
    const wages = serviceWages(o.type, o.staff) * officeMonthRatio(o);
    if (wages > 0) { d.cash -= wages; districtBook(d, 'svc', wages); toHH('wages', wages); flow('districtServices', wages); }
    if (o.type === 'dispensary') districtSoap(d, o);
    o.paid = state.day;
  }
  // Réouverture : le plus ancien service fermé, quand les recettes d'un mois couvrent mensualités et services avec la marge, et la caisse le mois
  const shut = offs.find(o => !o.open && o.closedDay !== state.day);
  if (shut && !districtStop(d)) {
    const run = districtRoadCost(d) + districtServicesCost(d) + serviceCost(shut.type);
    if (districtIncome(d) >= (districtLoanPay(d) + run) * DISTRICT.serviceMargin && d.cash - districtReserve(d) >= run * 1.5) {
      shut.open = true; shut.staff = {}; shut.paid = state.day; shut.soap = true;
      districtHire(shut); districtStaffRecount();
      addLog(`${d.name} : ${SERVICE_NAME[shut.type]} ${affDe(cityName(shut))} rouvert, les recettes le permettent de nouveau.`);
    }
  }
}
// Pour le budget : les services qu'il faudra bâtir (au devis du jour), et leur fonctionnement à partir de leur achèvement estimé (un à la fois)
function districtServicesProgram(d) {
  const items = [], monthsToJan = 12 - dateOf(state.day).getUTCMonth();
  let cost = 0, run12 = 0, at = 0, runMonth = 0; // runMonth : ce que coûteront par mois tous les services prévus, une fois ouverts
  for (const n of districtServiceNeeds(d)) {
    runMonth += serviceCost(n.type);
    if (n.type === 'districtCadastre') { // lot C : pas de chantier, il s'ouvre le mois suivant ; son fonctionnement entre dans le budget
      at += 1;
      run12 += serviceCost(n.type) * clamp(12 - (at - monthsToJan), 0, 12);
      continue;
    }
    const tpl = PROJECTS[n.type], q = { type: n.type, district: true, status: 'draft', x: n.c.x, y: n.c.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), consumed: {}, spent: 0 };
    const plan = projectPlan(q);
    at += 1 + Math.ceil(plan.minWeeks / WEEKS_PER_MONTH);
    const months = clamp(12 - (at - monthsToJan), 0, 12);
    items.push({ market: `${SERVICE_NAME[n.type]} à ${cityName(n.c)}`, type: n.type, n: 1, unit: plan.total, haul: plan.haul });
    cost += plan.total; run12 += serviceCost(n.type) * months;
  }
  return { items, cost, run12, runMonth };
}

// ================= Les bourgs du district (lot BV4-11) =================
// Une case de son territoire est pleine quand ses habitants atteignent ALERTS.housingFull de ses lots (la règle de l'objectif « Habitat précaire ») :
// le district y lance « Premier urbanisme », un bourg à la fois, payé par sa caisse. Sans l'argent il attend, ou il demande au Gouverneur (pièce du
// parapheur) une dotation du manque, versée en six fois à chaque changement de mois ; refusée, il n'en redemande pas avant 6 mois.
const townWorkAt = c => state.projects.some(p => p.type === 'town' && p.x === c.x && p.y === c.y && ['planned', 'queued', 'active'].includes(p.status));
const districtTownWork = d => state.projects.find(p => p.type === 'town' && p.district === d.id && ['planned', 'queued', 'active'].includes(p.status));
const cellFull = (c, growth = 1) => c.pop > 0 && c.pop * growth >= lotsAt(c) * ALERTS.housingFull;
// Les cases pleines du territoire, sans bourg déjà en chantier, la plus en excès d'abord
const districtFullCells = (d, growth = 1) => districtCells(d).filter(c => isLandCell(c) && cellFull(c, growth) && !townWorkAt(c)).sort((a, b) => (b.pop - lotsAt(b)) - (a.pop - lotsAt(a)) || a.y - b.y || a.x - b.x);
function districtTownProgram(d, growth = 1) {
  const tpl = PROJECTS.town, items = [];
  let cost = 0;
  for (const c of districtFullCells(d, growth)) {
    const unit = projectPlan({ type: 'town', district: true, status: 'draft', x: c.x, y: c.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), consumed: {}, spent: 0 });
    items.push({ market: `bourg ${affDe(cityName(c))}`, type: 'town', n: 1, unit: unit.total, haul: unit.haul });
    cost += unit.total;
  }
  return { items, cost };
}
// La demande de dotation : une pièce du parapheur (dossier de l'Intérieur) ; une seule par district
const districtAskDossier = d => d.town.ask && state.dossiers.find(x => x.id === d.town.ask.dossier && x.type === 'districtGrant');
function districtAskGrant(d, c, need, have, haul = 0) {
  const T = d.town, amount = Math.ceil(need - have), per = Math.ceil(amount / DISTRICT.grantInstalments);
  const id = state.nextId++;
  state.dossiers.push({ id, type: 'districtGrant', ministry: 'interior', day: state.day, until: 0, cost: amount, noPenalty: true, groups: {}, data: { districtId: d.id, x: c.x, y: c.y, amount },
    title: `Demande de dotation : bourg ${affDe(cityName(c))} (${d.name})`,
    text: `${d.name} a une case pleine à ${cityName(c)}, ${fmt(c.pop)} habitants pour ${fmt(lotsAt(c))} lots, et veut y tracer un bourg, « Premier urbanisme ». Le devis, avec la marge de sécurité, est de ${fmt(need)}${haul > 0 ? `, dont ${fmt(haul)} de charrettes : une route le ferait baisser` : ''} ; sa caisse libre n’en a que ${fmt(have)}. Il demande le manque, ${fmt(amount)}.`,
    effect: `Accorder : le Trésor verse ${fmt(amount)} à la caisse du district en ${fmt(DISTRICT.grantInstalments)} fois (environ ${fmt(per)} à chaque changement de mois) ; le chantier part dès que la caisse couvre le devis. Refuser : le district attend d’avoir l’argent et ne redemande pas avant ${fmt(Math.round(DISTRICT.askRefusedDays / 30.44))} mois.`,
    delay: `${fmt(DISTRICT.grantInstalments)} mois`, refusal: 'Le district attend son argent ; les habitants restent mal logés.', acceptLabel: 'Accorder', refuseLabel: 'Refuser' });
  T.ask = { dossier: id, day: state.day, amount };
  addLog(`Dossier du ministère ${duMinistere('interior')} : demande de dotation ${ofPlace(d.name)} pour un bourg à ${cityName(c)} (${fmt(amount)}).`);
}
// Le Gouverneur décide (appelé par decideDossier) : accorder = six versements ; refuser = pas de nouvelle demande avant 6 mois
function decideDistrictGrant(dos, accept) {
  state.dossiers = state.dossiers.filter(x => x !== dos);
  const d = districtById(dos.data.districtId);
  if (!d) return null;
  ensureDistrictFinance(d);
  d.town.ask = null;
  if (accept) {
    d.town.grant = { total: dos.data.amount, left: DISTRICT.grantInstalments, per: dos.data.amount / DISTRICT.grantInstalments, day: state.day };
    addLog(`${d.name} : dotation de ${fmt(dos.data.amount)} accordée pour son bourg, versée en ${fmt(DISTRICT.grantInstalments)} fois.`);
  } else {
    d.town.noAskUntil = state.day + DISTRICT.askRefusedDays; d.town.noAskWhy = 'demande refusée';
    addLog(`${d.name} : dotation refusée pour son bourg ; le district attend d’avoir l’argent (pas de nouvelle demande avant le ${shortDate(d.town.noAskUntil)}).`);
  }
  return null;
}
// Une fois par mois, avec les marchés : versement du sixième de la dotation, puis le bourg
function districtTownMonth(d) {
  const T = d.town;
  if (T.grant && T.grant.left > 0) { // le Trésor verse avec les paiements de la semaine, comme les douzièmes
    districtGrantDue(d, T.grant.per);
    T.grant.left--;
    if (T.grant.left <= 0) { addLog(`${d.name} : dernier versement de la dotation du bourg.`); T.grant = null; T.noAskUntil = state.day + DISTRICT.askRefusedDays; T.noAskWhy = 'dotation versée'; }
  }
  T.wait = null;
  const open = districtAskDossier(d);
  if (T.ask && !open) T.ask = null;
  const work = districtTownWork(d), c = work ? null : districtFullCells(d)[0];
  if (work || !c) { // un bourg en chantier, ou plus de case pleine : plus de demande en cours
    T.since = null;
    if (open) { state.dossiers = state.dossiers.filter(x => x !== open); T.ask = null; }
    return;
  }
  const tpl = PROJECTS.town, label = `bourg ${affDe(cityName(c))}`;
  const p = newProjectRecord({ type: 'town', name: tpl.name, ministry: tpl.ministry, x: c.x, y: c.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), district: d.id });
  const stop = districtStop(d);
  if (stop) { T.wait = { label, kind: 'stop', why: stop }; T.since = T.since || state.day; return; }
  const quote = tenderCost(p), need = quote * DISTRICT.safetyMargin, free = d.cash - districtReserve(d) - districtCommitted(d);
  const wait = (kind, why) => { T.wait = { label, kind, need, have: Math.max(0, free), why: why || null }; T.since = T.since || state.day; };
  if (free < need) {
    wait('cash');
    if (!open && !(T.grant && T.grant.left > 0) && state.day >= (T.noAskUntil || 0)) districtAskGrant(d, c, need, Math.max(0, free), projectPlan(p).haul);
    return;
  }
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); wait('err', err); return; }
  T.since = null;
  if (open) { state.dossiers = state.dossiers.filter(x => x !== open); T.ask = null; }
  d.ytd.ext = (d.ytd.ext || 0) + 1;
  addLog(`${d.name} : ${label} (Premier urbanisme), devis ${fmt(quote)}.`);
}

// ================= Raccorder les bourgs aux grandes conduites (auteur, 23 décembre 2026) =================
// L'État bâtit la grande conduite (sim_programmes.js : c.mains sur la case traversée, c.sewer et c.water sur les cases à portée) ; le district raccorde ses
// bourgs, un à la fois, l'eau sale avant l'eau propre. Un bourg raccordé porte pipes = { sewer, water } ; la capitale, state.capitalPipes.
const pipesOf = t => (t ? t.pipes : state.capitalPipes) || {};
const pipeKm = (c, kind) => (c.mains || {})[kind] ? PROG.link.on : PROG.link.near;
const cellTowns = c => [...(isCapital(c) ? [{ t: null, name: 'la capitale', lots: HOUSING.capitalLots }] : []), ...townsAt(c).map(t => ({ t, name: t.name, lots: t.housing }))];
// La part des lots d'une case raccordée à une conduite
const pipeShare = (c, kind) => pipeLots(c, kind) * waterCond(c); // un réseau qui fuit protège moins (sim_eaux.js)
const pipeLots = (c, kind) => { const L = cellTowns(c), n = L.reduce((s, x) => s + x.lots, 0); return n > 0 ? L.reduce((s, x) => s + (pipesOf(x.t)[kind] ? x.lots : 0), 0) / n : 0; };
const pipeMatter = (kind, km) => { const { N, Q, ...m } = PROG.link[kind]; return { materials: mortarNow(addMortar(Object.fromEntries(Object.entries(m).map(([g, q]) => [g, q * km])))), labor: { N: N * km, Q: Q * km } }; };
// Un bourg neuf à portée d'une conduite : le raccordement est dans son chantier, pour n'ouvrir les rues qu'une fois
function townPipes(p) {
  const T = PROJECTS.town, c = cellAt(p.x, p.y), pipes = {};
  p.materials = mortarNow({ ...T.materials }); p.labor = JSON.parse(JSON.stringify(T.labor));
  for (const kind of ['sewer', 'water']) if (c && c[kind] && (kind === 'sewer' || c.sewer)) {
    const M = pipeMatter(kind, pipeKm(c, kind)); pipes[kind] = true;
    for (const g in M.materials) p.materials[g] = (p.materials[g] || 0) + M.materials[g];
    for (const q in M.labor) p.labor[q].monthMen += M.labor[q];
  }
  p.consumed = Object.fromEntries(Object.keys(p.materials).map(g => [g, (p.consumed || {})[g] || 0])); if (pipes.sewer || pipes.water) p.pipes = pipes; else delete p.pipes;
}
// Ce qu'un district doit encore raccorder : les bourgs les plus peuplés d'abord
function districtPipeNeeds(d) {
  const out = [];
  for (const c of districtCells(d).filter(c => isLandCell(c) && (c.sewer || c.water) && !waterOf(c)).sort((a, b) => b.pop - a.pop)) for (const x of cellTowns(c)) { // une compagnie des eaux branche elle-même ses bourgs
    const P = pipesOf(x.t);
    if (c.sewer && !P.sewer) out.push({ c, x, kind: 'sewer' });
    if (c.water && c.sewer && !P.water) out.push({ c, x, kind: 'water' });
  }
  return out.sort((a, b) => (a.kind === 'water') - (b.kind === 'water'));
}
const pipeRecord = (d, n) => { const T = PROJECTS[n.kind + 'Link'], M = pipeMatter(n.kind, pipeKm(n.c, n.kind)), labor = JSON.parse(JSON.stringify(T.labor)); for (const q in labor) labor[q].monthMen = M.labor[q];
  return { type: n.kind + 'Link', name: `${T.name} : ${n.x.name}`, ministry: T.ministry, x: n.c.x, y: n.c.y, materials: M.materials, labor, district: d.id, linkTown: n.x.t ? n.x.t.name : '' }; };
const districtPipeWork = d => districtProjects(d).find(p => ((PROJECTS[p.type] || {}).effect || {}).link);
function districtPipesProgram(d) {
  const items = [], work = districtPipeWork(d); let cost = 0;
  for (const n of districtPipeNeeds(d)) {
    if (work && work.type === n.kind + 'Link' && work.linkTown === (n.x.t ? n.x.t.name : '')) continue;
    const q = projectPlan({ ...pipeRecord(d, n), status: 'draft', consumed: {}, spent: 0 }); items.push({ market: n.x.name, type: n.kind + 'Link', n: 1, unit: q.total, haul: q.haul }); cost += q.total;
  }
  return { items, cost };
}
// Une fois par mois, après les marchés, les bourgs et les services : un raccordement à la fois, si la caisse le couvre
function districtPipeMonth(d) {
  const P = d.pipe = d.pipe || {}; P.wait = null;
  if (districtPipeWork(d)) return;
  const n = districtPipeNeeds(d)[0]; if (!n) return;
  const label = `${n.x.name}, ${n.kind === 'sewer' ? 'eau sale' : 'eau propre'}`, stop = districtStop(d);
  if (stop) { P.wait = { label, kind: 'stop', why: stop }; return; }
  const before = d.town.wait && d.town.wait.kind === 'cash' ? `le bourg attendu passe avant` : d.services.wait && d.services.wait.kind === 'cash' ? `le service attendu passe avant` : '';
  if (before) { P.wait = { label, kind: 'stop', why: before }; return; }
  const p = newProjectRecord(pipeRecord(d, n)), quote = tenderCost(p), need = quote * DISTRICT.safetyMargin, free = d.cash - districtReserve(d) - districtCommitted(d);
  if (free < need) { P.wait = { label, kind: 'cash', need, have: Math.max(0, free) }; return; }
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); P.wait = { label, kind: 'err', why: err }; return; }
  addLog(`${d.name} : ${p.name}, devis ${fmt(quote)}.`);
}
function pipeDone(p, kind) {
  const t = p.linkTown ? state.towns.find(t => t.name === p.linkTown) : null, o = t || (p.linkTown ? null : (state.capitalPipes = state.capitalPipes || {}));
  if (!o) return;
  if (t) (t.pipes = t.pipes || {})[kind] = true; else o[kind] = true;
  addLog(`${t ? t.name : 'La capitale'} : raccordé${t ? '' : 'e'} à la grande conduite d’${kind === 'sewer' ? 'eau sale' : 'eau propre'}. Moins de fièvres à craindre.`);
}

// ================= Les services de l'État reçus à la naissance du district (lot BV4-11) =================
// Les bureaux de l'État (état civil, police, dispensaire) sur son territoire deviennent des bureaux du district (aux règles du lot B). Ni la préfecture
// ni les bureaux des ministères. `fromState` : ils comptent encore comme présents pour les exigences de la commission (le Mandat).
const TRANSFERRED_OFFICES = ['civil', 'police', 'dispensary'];
const stateOffice = o => !o.district || !!o.fromState;
function districtTakeOffice(d, o) {
  Object.assign(o, { district: d.id, open: true, staff: {}, soap: true, seq: state.nextId++, since: state.day, paid: state.day, fromState: true });
  districtHire(o);
}
function districtTakeStateServices(d) {
  const got = state.offices.filter(o => !o.district && TRANSFERRED_OFFICES.includes(o.type) && districtOf(cellAt(o.x, o.y)) === d);
  for (const o of got) districtTakeOffice(d, o);
  if (got.length) { districtStaffRecount(); computeCoverage(); }
  return got;
}
const SERVICE_PLURAL = { civil: ['bureau d’état civil', 'bureaux d’état civil'], police: ['poste de police', 'postes de police'], dispensary: ['dispensaire', 'dispensaires'] };
const districtTakenText = got => TRANSFERRED_OFFICES.map(t => [t, got.filter(o => o.type === t).length]).filter(x => x[1]).map(([t, n]) => `${fmt(n)} ${SERVICE_PLURAL[t][n > 1 ? 1 : 0]}`).join(', ');

// ================= La semaine d'un district =================
function districtsWeek() {
  const key = districtMonthKey(), date = dateOf(state.day), month = date.getUTCMonth(), year = date.getUTCFullYear();
  for (const d of state.districts || []) {
    ensureDistrictFinance(d);
    if (d.naming) continue; // un district que le joueur n'a pas encore nommé ne bâtit pas encore
    if (d.ytd.y !== year) { districtCloseYear(d); districtSetRate(d); }
    if (d.month.key !== key) { // le mois a changé : relevé du mois écoulé, versement du douzième, mensualités, puis le district décide ses chantiers
      d.hist.unshift({ ...d.month, cash: d.cash, pop: districtPop(d) });
      d.hist.length = Math.min(d.hist.length, DISTRICT.historyMonths);
      d.month = { key, rents: 0, tax: 0, land: 0, works: 0 };
      const b = districtBudgetFor(d, year);
      if (b && b.voted && b.granted + (b.opGranted || 0) > 0 && b.months < 12) { b.months++; districtGrantDue(d, b.granted / 12); districtGrantDue(d, (b.opGranted || 0) / 12, true); }
      districtPayLoans(d);
      districtRoadsMonth(d); // lot D : l'entretien des voies, avant les services
      districtServicesMonth(d); // lot B : personnel, salaires, savon, fermeture faute de recettes
      // Les chantiers, un métier après l'autre : marchés, bourgs, services, raccordements, pistes ; la priorité du Gouverneur passe la première, et tant qu'elle
      // attend son argent le reste attend aussi (24 décembre 2026)
      const steps = { marches: [districtBuildMarkets, () => d.wait], logement: [districtTownMonth, () => d.town.wait], services: [districtBuildServices, () => d.services.wait], eau: [districtPipeMonth, () => d.pipe.wait], routes: [districtBuildRoad, () => d.road.wait] };
      const first = steps[d.priority] ? d.priority : null;
      if (d.priority === 'caisse') districtSaving = d;
      if (first) { steps[first][0](d); const w = steps[first][1](); if (w && w.kind !== 'stop' && w.need > 0) districtSaving = d; }
      for (const k in steps) if (k !== first) steps[k][0](d);
      districtSaving = null;
    }
  }
  // Premier relevé de septembre : les budgets de l'année suivante
  if (month === DISTRICT.budgetMonth) districtsPresentBudgets(year + 1);
  // V4A-0 : avant le premier écran des objectifs (octobre 1861), il n'y a pas de page de vote : à partir du 1er octobre, les dotations demandées sont accordées telles quelles
  if (month > DISTRICT.budgetMonth && year + 1 <= ANNUAL_PLAN.firstYear && (state.districts || []).some(d => d.budget && d.budget.year === year + 1 && !d.budget.voted)) {
    const total = districtsVote(year + 1);
    if (total > 0) addLog(`Les dotations demandées par les districts pour ${year + 1} sont accordées telles quelles (${fmt(total)}) : l’écran des objectifs ne s’ouvre qu’à partir de ${ANNUAL_PLAN.firstYear}.`);
  }
}
// Alertes (une ligne par cause) : des districts attendent l'argent d'un marché ; des districts ne couvrent plus leurs mensualités
function districtAlerts() {
  const late = (state.districts || []).filter(d => d.wait && d.waitSince && state.day - d.waitSince > DISTRICT.waitAlertMonths * 30.44);
  const out = late.map(d => ({ key: 'dwait:' + d.id, level: 1, text: `${d.name} attend l’argent d’une extension de marché depuis plus de ${fmt(DISTRICT.waitAlertMonths)} mois.`, go: goTo('districts'),
    grp: { id: 'dwait', noun: `districts qui attendent l’argent d’un marché depuis plus de ${fmt(DISTRICT.waitAlertMonths)} mois`, name: d.name } }));
  for (const d of state.districts || []) {
    const why = (d.loans || []).length || (d.arrears || 0) > 0 ? districtStop(d) : null;
    if (why) out.push({ key: 'dloan:' + d.id, level: 2, text: `${d.name} ne couvre plus ses mensualités : ${why}. Plus de nouveau chantier ni d’emprunt.`, go: goTo('districts'),
      grp: { id: 'dloan', noun: 'districts qui ne couvrent plus leurs mensualités', name: d.name } });
  }
  for (const d of state.districts || []) { // lot B : un service fermé faute de recettes
    const shut = districtOffices(d).filter(o => !o.open);
    if (shut.length) out.push({ key: 'dsvc:' + d.id, level: 2, text: `${d.name} a fermé ${shut.length > 1 ? fmt(shut.length) + ' services' : 'un service'} faute de recettes : ${shut.map(o => `${SERVICE_NAME[o.type]} ${affDe(cityName(o))}`).join(', ')}.`, go: goTo('districts'),
      grp: { id: 'dsvc', noun: 'districts qui ont fermé un service faute de recettes', name: d.name } });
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
// Partie antérieure (une seule fois, SAVE_VERSION 47) : chaque district peut bâtir ses services ; l'impôt du district ne porte plus que sur la population enregistrée
function migrateDistrictsB() {
  state.districtStaff = state.districtStaff || {};
  for (const d of state.districts || []) ensureDistrictFinance(d);
  if ((state.districts || []).length) addLog('Districts : chacun bâtit et tient ses services, dans l’ordre état civil, postes de police et dispensaires, tant que ses recettes couvrent leur fonctionnement ; l’impôt du district ne porte plus que sur la population enregistrée à l’état civil.');
}
// Partie antérieure (une seule fois, SAVE_VERSION 49) : chaque district né reçoit les services de l'État sur son territoire, avec 12 mois de fonctionnement
// (Trésor → caisse, versés avec les paiements de la semaine) ; il bâtit désormais lui-même ses bourgs
function migrateDistrictsBV411() {
  state.grantsDue = state.grantsDue || {};
  for (const d of state.districts || []) {
    ensureDistrictFinance(d);
    const got = districtTakeStateServices(d);
    if (!got.length) continue;
    if (d.naming) { addLog(`${d.name} : reçoit de l’État ${districtTakenText(got)} de son territoire ; la dotation de premier établissement, proposée au nommage, couvre ${fmt(DISTRICT.serviceYearMonths)} mois de leur fonctionnement.`); continue; }
    const sum = Math.round(districtServicesCost(d) * DISTRICT.serviceYearMonths);
    districtGrantDue(d, sum);
    addLog(`${d.name} : reçoit de l’État ${districtTakenText(got)} de son territoire, désormais à la charge de sa caisse ; dotation de ${fmt(sum)} pour ${fmt(DISTRICT.serviceYearMonths)} mois de fonctionnement. Le district bâtit lui-même ses bourgs.`);
  }
}
// Partie antérieure (une seule fois, SAVE_VERSION 50) : chaque district reçoit son cadastre (part enregistrée à 0) ; l'impôt foncier de 10 % des loyers
// ne porte que sur ce que le cadastre a enregistré
function migrateDistrictsC() {
  for (const d of state.districts || []) { ensureDistrictFinance(d); d.cadastre = { share: 0 }; }
  if ((state.districts || []).length) addLog(`Districts : chacun ouvre un cadastre dans son état civil (un bureau pour ${fmt(DISTRICT.cadastrePop)} habitants, après l’état civil et avant la police), qui enregistre ${fmt(DISTRICT.cadastreStep)} habitants par mois et par bureau ; le district touche ${fmt(DISTRICT.landTaxRate * 100)} % des loyers des logements enregistrés, pris sur les bénéfices des propriétaires.`);
}
// Partie antérieure (une seule fois, SAVE_VERSION 51) : toutes les pistes sont en bon état ; chaque district paie l'entretien des voies de son territoire
// (les Travaux publics, celui des autres) et relie son siège aux points de son territoire par des pistes
function migrateDistrictsD() {
  for (const c of state.cells) if (c.road && !c.paved) c.trackCondition = 1;
  for (const d of state.districts || []) { ensureDistrictFinance(d); d.road = { unpaid: 0, wait: null, next: null, skip: {} }; }
  addLog(`Entretien des voies : ${fmt(ROAD.trackUpkeepPerKmMonth)} par km de piste et ${fmt(ROAD.pavedUpkeepPerKmMonth)} par km de route empierrée et par mois, payé par le district dans son territoire, par les Travaux publics ailleurs ; sans entretien, une piste s’use en un an puis disparaît. Toutes les pistes sont en bon état.${(state.districts || []).length ? ' Chaque district relie son siège, par des pistes, aux points de son territoire qui n’y sont pas reliés.' : ''}`);
}
// Partie antérieure (une seule fois, SAVE_VERSION 98) : chaque chef part du taux commun d'avant et le règle lui-même chaque janvier, sous un plafond ;
// les bureaux de l'État commandés plusieurs fois dans la même case, ou dans une case de district, sont annulés
function migrateDistrictsE() {
  const old = state.districtTaxRate ?? DISTRICT.taxRate;
  for (const d of state.districts || []) { ensureDistrictFinance(d); if (d.rate === undefined) d.rate = old; }
  state.districtTaxRate = Math.max(old, DISTRICT.rateCap);
  const seen = new Set(), dead = state.projects.filter(p => { if (!['queued', 'planned'].includes(p.status) || p.district || p.agency || !((PROJECTS[p.type] || {}).effect || {}).office) return false; const k = p.type + ':' + p.x + ':' + p.y, inD = DISTRICT_ONLY.includes(p.type) && districtOf(cellAt(p.x, p.y)); if (inD || seen.has(k) || state.offices.some(o => o.type === PROJECTS[p.type].effect.office && o.x === p.x && o.y === p.y)) return true; seen.add(k); return false; });
  for (const p of dead) { p.status = 'stopped'; p.endDay = state.day; }
  if (dead.length) addLog(`${fmtP(dead.length)} bureau${dead.length > 1 ? 'x commandés' : ' commandé'} en double ${dead.length > 1 ? 'sont annulés' : 'est annulé'} : ils n’avaient pas commencé.`);
  if ((state.districts || []).length) addLog(`Districts : ils ont leur institution. Chaque chef fixe son impôt chaque 1er janvier, sous votre plafond (${fmt(state.districtTaxRate * 100)} %), et vous lui donnez une priorité. Quand la dotation dépasse ses recettes propres, il fait payer ses halles d’avance par un commerçant.`);
}
