'use strict';
// Rasi – secteur privé : investisseurs, chantiers privés, sociétés, faillites et friches.


// ================= Secteur privé =================
const privateProjects = () => state.projects.filter(p => p.private && p.status === 'active');
// Un chantier qui embauche et paie lui-même : celui d'une société privée, ou l'agrandissement financé par une entreprise publique
const selfBuilt = p => p.private || !!p.entType;
// Ce qu'un chantier privé achète par semaine d'un matériau, à son rythme minimal : sa demande aux marchands, même quand il est bloqué (lot R2)
const privateWeeklyNeed = (p, g) => p.materials[g] / Math.max(1, projectPlan(p).minWeeks || 1);
// Chantiers privés (correctifs avant la v3, lot 4) : autoconstruction, hors régie ; compteurs depuis le début de la partie
// Chantiers privés lancés et achevés depuis le début de la partie (les projets achevés restent dans la liste)
const privateStats = () => ({ started: state.projects.filter(p => p.private).length, done: state.projects.filter(p => p.private && p.status === 'done').length });
// Qui paie une dépense du chantier : la société, l'entreprise publique, ou l'État (achats de l'État)
function payProject(p, cost) {
  if (p.private) firmById(p.firmId).cash -= cost;
  else if (p.entType) { const e = enterpriseFor(p.entType); e.cash -= cost; bookAdd(e, 'capex', cost); }
  else flow('stateBuys', cost);
}
// Chaque mois, pour chaque société : intérêts à l'épargne, impôt sur les sociétés, remboursement, revenu des propriétaires
function firmsMonth() {
  let tax = 0, owners = 0;
  // Une société fermée qui vend encore ses restes : l'argent va à ses créanciers (l'épargne)
  for (const x of state.firms.filter(f => f.closed && f.cash > 0)) { state.debt.reserve += x.cash; x.recovered = (x.recovered || 0) + x.cash; x.cash = 0; }
  frichesMonth();
  for (const x of state.firms.filter(f => !f.closed)) {
    const interest = x.loan * (PRIVATE.loanRate + fxA('privateLoanRate')) / 12;
    const profit = x.monthMargin - interest;
    x.monthMargin = 0;
    x.cash -= interest;
    state.debt.reserve += interest;
    x.interestPaid = (x.interestPaid || 0) + interest;
    x.lossMonths = profit < 0 ? (x.lossMonths || 0) + 1 : 0;
    // Six mois de pertes d'affilée : faillite. Le site ferme, l'épargne prêtée est perdue.
    if (x.lossMonths >= PRIVATE.bankruptMonths) {
      liquidateFirm(x);
      continue;
    }
    // Concessions du sous-sol : une redevance sur les ventes du mois des mines privées, au Trésor
    if (fxA('royalty') > 0 && MINING_TYPES.includes(x.type)) {
      const sales = (x.cum || {}).sales || 0, r = Math.min(Math.max(0, x.cash), Math.max(0, sales - (x.royaltyBase ?? sales)) * fxA('royalty'));
      x.royaltyBase = sales;
      if (r > 0) { x.cash -= r; x.royaltyPaid = (x.royaltyPaid || 0) + r; tax += r; }
    } else x.royaltyBase = (x.cum && x.cum.sales) || 0;
    if (profit <= 0 || x.cash <= 0) { x.lastProfit = profit; continue; }
    const t = profit * state.corporateTaxRate;
    x.cash -= t;
    x.taxPaid = (x.taxPaid || 0) + t;
    tax += t;
    const after = Math.min(profit - t, Math.max(0, x.cash));
    const repay = Math.min(x.loan, after * (x.loan > 0 ? PRIVATE.repayShare : 0));
    x.loan -= repay;
    x.cash -= repay;
    state.debt.reserve += repay;
    const paidOut = Math.max(0, Math.min(after - repay, x.cash - x.wagesMonth * PRIVATE.workingCapitalMonths / 2));
    x.cash -= paidOut;
    x.paidOut = (x.paidOut || 0) + paidOut;
    owners += paidOut;
    state.ownersCash += paidOut; // versé aux propriétaires au fil du mois suivant
    x.lastProfit = profit;
    if (x.loan < 1 && !x.repaid) { x.loan = 0; x.repaid = true; addLog(`${x.name} a remboursé son prêt : ses propriétaires peuvent réinvestir l’épargne dans une autre affaire.`); }
  }
  state.lastCorporateTax = tax;
  flow('corporateTax', tax);
  state.privateIncomeMonth = owners; // revenu des propriétaires (fondateurs), versé au mois suivant
}
// ---------- Faillite et friches ----------
// Faillite : les ouvriers retournent au marché du travail, les stocks sont rachetés à prix réduit (Société nationale ;
// les vivres par les commerçants), la caisse rembourse les créanciers, et le bâtiment devient une friche qui ne bloque plus la case.
function liquidateFirm(x) {
  x.closed = true;
  const f = facilityById(x.facilityId);
  if (f) for (const q in f.wanted) f.wanted[q] = 0;
  let sold = 0;
  for (const g in x.unsold) {
    const q = Math.max(0, x.unsold[g] || 0);
    if (q < 1e-6) continue;
    const price = marketPrice(g) * FRICHE.liquidationShare;
    const food = false; // les commerçants ne rachètent plus en commun : la Société nationale rachète tout
    const buyerCash = state.snd.cash;
    const take = Math.min(q, Math.max(0, buyerCash) / Math.max(1e-9, price));
    if (take <= 1e-6) continue;
    if (food) {
      // Les vivres : rachetés par les commerçants, qui les sortent de l'entrepôt et les revendent aux ménages
      state.traders.cash -= take * price;
      state.market.stock.food = (state.market.stock.food || 0) + take;
      let left = take;
      for (const w of warehouses()) { const k = Math.min(left, Math.max(0, w.stock.food || 0)); w.stock.food -= k; left -= k; if (left <= 1e-9) break; }
    } else {
      state.snd.cash -= take * price; state.snd.week.purchases += take * price; state.snd.cum.purchases += take * price;
      sndReceive(g, take, price);
    }
    x.unsold[g] -= take; x.cash += take * price; sold += take * price;
  }
  // La caisse rembourse ce qu'elle peut aux prêteurs ; le reste du prêt est perdu pour l'épargne
  const back = Math.max(0, Math.min(x.cash, x.loan));
  x.cash -= back; state.debt.reserve += back;
  x.lostLoan = x.loan - back;
  x.loan = 0;
  if (f) f.ruin = { since: state.day, firmName: x.name };
  if (f) pushEvent('friche:' + f.id, 1, `Nouvelle friche : ${x.name} a fait faillite en ${cellName(f)} (reprise, démolition ou abandon).`, goTo('holdings', 'Friches'));
  state.bankruptcies = (state.bankruptcies || 0) + 1;
  addLog(`Faillite de ${x.name} : six mois de pertes. Les ouvriers retournent au marché du travail ; stocks rachetés ${fmt(sold)} ; ${fmt(back)} remboursés à l’épargne, ${fmt(x.lostLoan)} perdus. Le site devient une friche${f ? ` en ${cellName(f)}` : ''} : reprise, démolition ou abandon (Économie).`);
}
const friches = () => state.facilities.filter(f => f.ruin);
// Coût de construction d'origine d'un site, et prix de reprise d'une friche
const siteBuildCost = type => { const tpl = PROJECTS[facilityTemplate(type)]; return Object.entries(tpl.materials).reduce((s, [m, q]) => s + q * sndPrice(m), 0) + Object.entries(tpl.labor).reduce((s, [q, l]) => s + l.monthMen * WAGES[q], 0); };
const takeoverPrice = f => { const tpl = PROJECTS[facilityTemplate(f.type)];
  const c = stoneOfFacility(f);
  return (specCost(stoneSpec(tpl, c)) + ((f.level || 1) - 1) * specCost(stoneSpec(tpl.levelSpec, c)) + (f.ext || 0) * specCost(stoneSpec(tpl.extensionSpec, c))) * FRICHE.takeoverShare; };
// Chaque mois : une friche sans repreneur se dégrade ; au bout de quelques mois, elle tombe en ruine et la case se libère
function frichesMonth() {
  for (const f of friches()) {
    if (state.day - f.ruin.since < FRICHE.decayMonths * 30.44) continue;
    removeFacility(f);
    addLog(`La friche de ${f.ruin.firmName} en ${cellName(f)} est tombée en ruine, faute de repreneur : la case est libre.`);
  }
}
function removeFacility(f) {
  state.facilities = state.facilities.filter(x => x !== f);
  for (const x of state.firms) if (x.facilityId === f.id) x.facilityId = null;
}
// Reprise d'une friche par une régie publique : le Trésor paie le prix aux créanciers, puis le fonds de roulement de l'entreprise
function takeOverPublic(f) {
  if (!f || !f.ruin) return 'Ce site n’est pas une friche.';
  const price = takeoverPrice(f);
  const def = FACILITIES[f.type];
  const capital = Object.entries(def.start).reduce((s, [q, n]) => s + n * WAGES[q], 0) * ENTERPRISE.capitalMonths;
  if (price + capital > spendableCapital()) return NO_CAPITAL;
  state.treasury -= price;
  state.debt.reserve += price; // payé aux créanciers de la société
  const name = f.ruin.firmName;
  f.ruin = null; delete f.firm; f.wanted = { ...def.start };
  f.bookTakeover = { cost: price, day: state.day }; // comptes annuels : le prix payé par le Trésor, apporté à l'entreprise
  const ent = enterpriseFor(f.type);
  ent.cash += capital; ent.capital += capital; state.pendingCapital += capital;
  addLog(`Reprise de la friche de ${name} en ${cellName(f)} par les ${ENTERPRISES[f.type].name} : ${fmt(price)} aux créanciers, ${fmt(capital)} de fonds de roulement.`);
  return null;
}
// Reprise par un investisseur privé : il emprunte à l'épargne le prix (versé aux créanciers) et son fonds de roulement
function takeOverPrivate(f) {
  const def = FACILITIES[f.type];
  const price = takeoverPrice(f);
  const wagesMonth = Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0);
  const cash = wagesMonth * PRIVATE.workingCapitalMonths;
  if (state.debt.reserve - cash < PRIVATE.keepReserveMonths * monthlyExpenses()) return false;
  // Le prix va aux créanciers (l'épargne) : seul le fonds de roulement sort vraiment de la réserve
  state.debt.reserve -= cash;
  const name = f.ruin.firmName;
  const firm = { id: state.nextId++, type: f.type, name: `${def.name} privée ${cellName(f)} (reprise)`, private: true, cash, loan: price + cash, borrowed: price + cash,
    unsold: {}, week: emptyAccounts(), cum: emptyAccounts(), monthMargin: 0, wagesMonth, startDay: state.day, facilityId: f.id, leader: makeLeader(false) };
  state.firms.push(firm);
  f.ruin = null; f.firm = firm.id; f.wanted = { ...def.start };
  addLog(`Un investisseur reprend la friche de ${name} en ${cellName(f)} : ${fmt(price)} aux créanciers, ${fmt(cash)} de fonds de roulement, empruntés à l’épargne.`);
  return true;
}
// Démolition : une petite équipe locale, payée par le Trésor ; la case est libre tout de suite
function demolish(f) {
  if (!f || !f.ruin) return 'Ce site n’est pas une friche.';
  if (FRICHE.demolishCost > spendableCapital()) return NO_CAPITAL;
  state.pendingOther += FRICHE.demolishCost;
  removeFacility(f);
  addLog(`Friche de ${f.ruin.firmName} en ${cellName(f)} démolie (${fmt(FRICHE.demolishCost)}) : la case est libre.`);
  return null;
}

// Le dépôt d'un entrepôt démoli : ce que ses chantiers, camps et sites n'attendent pas part aux entrepôts les plus proches qui ont de la place
function evacuate(d, held) {
  for (const g of Object.keys(d.stock)) {
    if (GOODS[g].well) continue;
    let q = (d.stock[g] || 0) - (held[d.id + ':' + g] || 0) - sumQty(state.transports, o => o.from === d.id && o.good === g);
    for (const w of byDistanceFrom(d, warehouses().filter(x => takesOutput(x, g) || whAccepts(x, g, 'reserve')))) {
      if (q < 1) break;
      const n = Math.min(q, freeSpace(w) / GOODS[g].tons);
      if (n >= 1) { addTransport(g, n, d.id, w.id); q -= n; }
    }
  }
}
// Démolir un bâtiment : entrepôt, quai sauvage ou port (jamais le dernier), site public (une friche suit sa propre règle).
// Une équipe locale payée par le Trésor (DEMOLITION.cost), tout de suite. Un entrepôt démoli laisse son stock sur place : la
// logistique le reprend quand on en a besoin ailleurs ; ses charrettes rejoignent l'entrepôt le plus proche ; les navires
// attendus à un port démoli vont au port d'arrivée (s'il l'était, ce rôle passe à un autre port). Un site démoli rend sa terre et ses ouvriers.
function demolishBuilding(kind, id) {
  if (kind === 'site') {
    const f = facilityById(id);
    if (!f) return 'Ce site n’existe plus.';
    if (f.ruin) return demolish(f);
    if (f.firm) return 'Ce site appartient à une société privée : elle seule peut le fermer.';
    if (state.projects.some(p => p.facilityId === f.id && p.status !== 'done')) return 'Un agrandissement est en cours sur ce site.';
    if (DEMOLITION.cost > spendableCapital()) return NO_CAPITAL;
    state.pendingOther += DEMOLITION.cost;
    const name = facilityName(f);
    removeFacility(f);
    addLog(`${name} démoli (${fmt(DEMOLITION.cost)}) : la terre est libre, les ouvriers retournent au marché du travail ; le stock reste sur place jusqu’à ce que la logistique le reprenne.`);
    return null;
  }
  const d = depotById(id);
  if (!d || !d.warehouse) return 'Cet entrepôt n’existe plus.';
  if (isPortDepot(d) && allPorts().length <= 1) return 'Le dernier port ne se démolit pas : les navires ont besoin d’un point d’arrivée.';
  const growing = p => p.status !== 'done' && (p.warehouseId === d.id || (p.depotId === d.id && ((PROJECTS[p.type] || {}).effect || {}).portLevel));
  if (state.projects.some(growing)) return 'Un agrandissement est en cours sur ce bâtiment.';
  if (DEMOLITION.cost > spendableCapital()) return NO_CAPITAL;
  state.pendingOther += DEMOLITION.cost;
  const name = d.name, P = portAt(d);
  if (P) {
    if (P === state.port) reassignLanding(P); // son rôle de port d'arrivée passe à un autre port
    state.extraPorts = state.extraPorts.filter(x => x !== P);
    for (const sh of state.ships) if (sh.portId === d.id) sh.portId = state.port.depotId;
  }
  const to = byDistanceFrom(d, warehouses().filter(w => w !== d))[0];
  if (to) to.carts = (to.carts || 0) + (d.carts || 0);
  d.carts = 0; d.warehouse = false; d.reserve = {}; delete d.level; delete d.annexes;
  d.name = `Dépôt ${cellName(d)} (${P ? 'port' : 'entrepôt'} démoli)`;
  d.demolished = true; // chaque semaine, ce dont ses chantiers et sites n'ont pas besoin part aux entrepôts voisins (evacuate)
  addLog(`${name} démoli (${fmt(DEMOLITION.cost)})${to ? ` : ses charrettes rejoignent ${to.name}` : ''}${P ? `, les navires attendus vont à ${portDepot().name}` : ''} ; son stock (${fmt(stockTons(d))} t) part aux entrepôts voisins à mesure qu’ils ont de la place, sauf ce qu’attendent les chantiers et les sites de la case.`);
  return null;
}
// Une société à court de trésorerie emprunte encore à l'épargne ; si l'épargne est vide, ses ouvriers ne sont plus payés
function firmsOverdraft() {
  for (const x of state.firms.filter(f => !f.closed)) {
    if (x.cash >= 0) continue;
    const need = -x.cash;
    const lent = Math.min(need, state.debt.reserve);
    state.debt.reserve -= lent;
    x.loan += lent;
    x.cash += lent;
    x.repaid = false;
    x.unpaid = x.cash < 0;
  }
}
// Où la demande n'est pas servie par la production locale : ce qui s'importe, ou ce qu'on n'arrive pas à livrer
// Demande d'exportation non servie d'un bien, par mois (patch 2, lot 7) : les volumes des contrats non livrés le mois écoulé,
// et les volumes encore libres des lignes d'accords commerciaux plafonnées ; en quantité et en valeur (au prix de l'acheteur)
function exportDemandMonth(g) {
  let q = 0, v = 0;
  for (const c of state.contracts || []) if (c.good === g && c.lastMonth) {
    const s = Math.max(0, c.lastMonth.required - c.lastMonth.delivered);
    q += s; v += s * (c.price ?? exportPrice(g, c.partner));
  }
  for (const a of activeAgreements()) for (const l of a.lines) {
    if (l.good !== g || l.side !== 'buy' || !(l.monthly > 0) || !(l.price > 0) || !routeOpen(a.country)) continue;
    if ((state.contracts || []).some(c => c.partner === a.country && c.good === g)) continue; // ligne servie par un contrat ferme
    const f = Math.max(0, l.monthly - (l.lastMonth || 0));
    q += f; v += f * l.price;
  }
  return { q, v };
}
function privateSignals() {
  const m = WEEKS_PER_MONTH, sig = {};
  const h = state.hh;
  // Demande non servie : importations et manques des ateliers (marché intérieur), plus la demande d'exportation non servie ;
  // moins les invendus des producteurs du pays. L'huile de palme suit la règle commune.
  const unserved = (g, domestic) => {
    const ex = exportDemandMonth(g), unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    const total = domestic + ex.q, net = Math.max(0, total - unsold);
    return total > 1e-9 ? net * (domestic * marketPrice(g) + ex.v) / total : 0;
  };
  sig.farm = unserved('food', h ? qOf('food', h.supply.importT) * m : 0);
  for (const type of PRIVATE.types.filter(t => t !== 'farm')) {
    const g = FACILITIES[type].output;
    sig[type] = unserved(g, (GOODS[g].exportOnly ? 0 : state.trade.imports[g] || 0) + (((state.lastWk || {}).short || {})[g] || 0) * m);
    const cd = constructionDemand(g); // matériaux de construction : le manque projeté sur l'année qui vient (moins les invendus), par mois
    if (cd) sig[type] = Math.max(0, cd.total - cd.cap - sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0)) / 12 * marketPrice(g);
  }
  // Moins ce que produiront les sites en chantier (publics ou privés) : on n'investit pas deux fois sur la même demande
  for (const t of PRIVATE.types) {
    const def = FACILITIES[t];
    const building = state.projects.filter(p => p.status === 'active' && (p.type === facilityTemplate(t) || (p.type === 'expand' && (facilityById(p.facilityId) || {}).type === t))).length;
    const perSite = siteOutputMonth(def);
    sig[t] = Math.max(0, (sig[t] || 0) - building * perSite * marketPrice(def.output));
    // Un atelier sans intrant produit sur place ne trouve pas d'investisseur
    if (Object.entries(inputsOf(def)).some(([g, per]) => localOutput(g) * m < perSite * per)) sig[t] = 0;
  }
  return sig;
}
// Mines et carrières : propriété du sous-sol (choix fondateur de l'Économie)
const MINING_TYPES = ['quarry', 'clayPit', 'ironMine'];
const privateTypes = () => { const m = fxS('privateMining', 'mixed'); return m === 'none' ? PRIVATE.types.filter(t => !MINING_TYPES.includes(t)) : m === 'all' ? [...PRIVATE.types, 'ironMine'] : PRIVATE.types; };
function privateInvest() {
  if (privateProjects().length >= PRIVATE.maxProjects) return;
  const sig = privateSignals();
  // Une société rentable, à plein effectif, dont la demande n'est pas servie : elle emprunte pour agrandir son site
  for (const x of state.firms.filter(f => !f.closed && f.facilityId && (f.lastProfit || 0) > 0 && f.loan < f.borrowed * 0.5)) {
    const f = facilityById(x.facilityId);
    if (!f || (f.level || 1) >= siteMaxLevel(f) || (sig[x.type] || 0) < PRIVATE.minSignal) continue;
    if (Object.keys(FACILITIES[f.type].max).some(q => (f.wanted[q] || 0) < maxOf(f, q))) {
      // Avant d'agrandir, elle embauche jusqu'au plafond de son site
      for (const q in FACILITIES[f.type].max) f.wanted[q] = maxOf(f, q);
      return;
    }
    const before = state.projects.length;
    if (createExpansion(f)) continue;
    const p = state.projects[before];
    const cost = projectPlan(p).total;
    if (state.debt.reserve - cost < PRIVATE.keepReserveMonths * monthlyExpenses()) { state.projects = state.projects.filter(y => y !== p); continue; }
    state.debt.reserve -= cost;
    x.loan += cost; x.borrowed += cost; x.cash += cost; x.repaid = false; // l'argent emprunté va dans sa caisse : il paie le chantier
    addLog(`${x.name} emprunte ${fmt(cost)} à l’épargne pour agrandir son site (niveau ${fmt((f.level || 1) + 1)}).`);
    return;
  }
  // Une friche du type demandé se reprend avant de bâtir du neuf (prix réduit)
  for (const t of privateTypes().filter(t => sig[t] >= PRIVATE.minSignal).sort((a, b) => sig[b] - sig[a])) {
    const f = friches().find(x => x.type === t);
    if (f && takeOverPrivate(f)) return;
  }
  const type = privateTypes().filter(t => sig[t] >= PRIVATE.minSignal).sort((a, b) => sig[b] - sig[a])
    .find(t => { const tpl = PROJECTS[facilityTemplate(t)]; return !siteError(tpl, privateSite(tpl)); });
  if (!type) return;
  const tpl = PROJECTS[facilityTemplate(type)];
  const site = privateSite(tpl);
  // Palmeraie, pêcherie, forêt : il faut l'accord explicite du ministère de tutelle (un dossier, que le joueur tranche)
  if (CONCESSION.types.includes(type) && !fxS('concessionAuto', false)) { // titres privés : la concession est accordée d'office
    if (state.dossiers.some(d => d.type === 'concession' && d.data.type === type)) return;
    if (((state.concessionRefused || {})[type] || 0) > state.day) return;
    const m = siteMinistry(type);
    state.dossiers.push({ id: state.nextId++, type: 'concession', ministry: m, day: state.day, until: 0,
      title: `Demande de concession : ${FACILITIES[type].name.toLowerCase()} en ${cellName(site)}`,
      text: `Un investisseur privé demande à exploiter ${type === 'palm' ? 'la palmeraie naturelle' : type === 'fishery' ? 'le rivage et le poisson' : 'la forêt'} de la case ${cellName(site)}. Il emprunterait à l’épargne privée pour bâtir et embaucher lui-même.`,
      effect: `Une ${FACILITIES[type].name.toLowerCase()} privée en ${cellName(site)}, à côté des sites publics ; ${type === 'palm' ? 'les palmiers de la case sont partagés' : type === 'fishery' ? 'le stock de poisson de la case est partagé' : 'la forêt de la case recule plus vite'}.`,
      cost: 0, delay: 'chantier privé, sans file des Travaux publics', refusal: `L’investisseur attend ${fmt(CONCESSION.refusedWaitWeeks)} semaines avant de redemander.`,
      acceptLabel: 'Accorder la concession', refuseLabel: 'Refuser', noPenalty: true, groups: {}, data: { type, x: site.x, y: site.y } });
    addLog(`${bureauName(m)} : un investisseur demande une concession (${FACILITIES[type].name.toLowerCase()} en ${cellName(site)}).`);
    return;
  }
  return startPrivateSite(type, site);
}
// Un investisseur privé bâtit un site : il emprunte le chantier et son fonds de roulement à l'épargne privée
function startPrivateSite(type, site) {
  const tpl = PROJECTS[facilityTemplate(type)];
  if (siteError(tpl, site)) return siteError(tpl, site);
  const p = createProject(facilityTemplate(type));
  p.x = site.x; p.y = site.y;
  const def = FACILITIES[type];
  const wagesMonth = Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0);
  const cost = projectPlan(p).total + wagesMonth * PRIVATE.workingCapitalMonths;
  if (state.debt.reserve - cost < PRIVATE.keepReserveMonths * monthlyExpenses()) { state.projects = state.projects.filter(x => x !== p); return 'L’épargne privée ne suffit plus à financer l’investisseur.'; }
  const firm = { id: state.nextId++, type, name: `${def.name} privée ${cellName(site)}`, private: true, cash: cost, loan: cost, borrowed: cost, // le prêt paie le chantier et le fonds de roulement
    unsold: {}, week: emptyAccounts(), cum: emptyAccounts(), monthMargin: 0, wagesMonth, startDay: state.day, leader: makeLeader(false) };
  state.debt.reserve -= cost;
  state.firms.push(firm);
  p.private = true;
  p.firmId = firm.id;
  p.name = `${tpl.name} (privé)`;
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); state.firms = state.firms.filter(x => x !== firm); state.debt.reserve += cost; return err; }
  addLog(`Un investisseur privé emprunte ${fmt(cost)} à l’épargne et lance ${tpl.name.toLowerCase()} en ${cellName(site)}.`);
  return null;
}
// Le site d'un investisseur : la case valide la plus proche d'un entrepôt
function privateSite(tpl) {
  const ws = warehouses();
  return state.cells.filter(c => isLandCell(c) && !siteError(tpl, c))
    .sort((a, b) => Math.min(...ws.map(w => cartDays(cellOf(w), a))) - Math.min(...ws.map(w => cartDays(cellOf(w), b))))[0] || homeCell();
}
