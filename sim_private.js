'use strict';
// Rasi – secteur privé : investisseurs, chantiers privés, sociétés, faillites et friches.


// ================= Secteur privé =================
const privateProjects = () => state.projects.filter(p => p.private && (p.status === 'active' || inTender(p)));
// Un chantier qui embauche et paie lui-même : celui d'une société privée, ou l'agrandissement financé par une entreprise publique
const selfBuilt = p => p.private || !!p.entType || !!p.district || !!p.agency || !!p.ownerPay || !!p.btp; // lot A1 : le district bâtit lui-même, sur sa caisse
// Ce que l'État paie lui-même : ses chantiers en régie, et ceux qu'il confie à une entreprise (p.spent : ses versements ; p.btpSpent : ce que l'entreprise a dépensé)
const statePaid = p => !selfBuilt(p) || !!p.btp && p.type !== 'segment' && tenderClient(p) === 'etat';
const siteSpent = (p, v) => { if (!p.btp || p.type === 'segment') p.spent = (p.spent || 0) + v; };
// Chantiers privés (correctifs avant la v3, lot 4) : autoconstruction, hors régie ; compteurs depuis le début de la partie
// Chantiers privés lancés et achevés depuis le début de la partie (les projets achevés restent dans la liste)
const privateStats = () => ({ started: state.projects.filter(p => p.private).length, done: state.projects.filter(p => p.private && p.status === 'done').length });
// Qui paie une dépense du chantier : la société, l'entreprise publique, ou l'État (achats de l'État).
// Un agrandissement privé a son budget (lot R3) : le devis plus la provision, d'abord sur les fonds propres, puis sur le crédit
// complémentaire ; un dépassement au-delà de la provision se finance en cours de route (fundPrivateProjectOverrun).
// L'inverse de payProject : un reliquat de chantier racheté rend l'argent à celui qui a payé le chantier
function refundProject(p, amount) {
  if (!(amount > 0)) return;
  if (p.btp) return btpPay(p, -amount); // une entreprise de travaux : la caisse de son groupe
  if (p.agency) return agencyRefund(p, amount);
  if (p.district) { const d = districtById(p.district); if (d) { d.cash += amount; districtBook(d, 'works', -amount); } return; }
  if (p.private) { const firm = firmById(p.firmId) || state.snd; firm.cash += amount; txn(firm, 'capex', amount, '', 0, p.name); return; }
  if (p.entType) { const e = enterpriseFor(p.entType); e.cash += amount; txn(e, 'capex', amount, '', 0, p.name); bookAdd(e, 'capex', -amount); plAdd(e, 'capex', -amount); return; }
  if (p.ownerPay === 'snt') { state.snt.cash += amount; txn(state.snt, 'capex', amount, '', 0, p.name); plAdd(state.snt, 'capex', -amount); return; } // la Société des charrettes
  if (p.ownerPay) { const a = ownerAcctOf(p.ownerPay); a.cash += amount; txn(a, 'capex', amount, '', 0, 'rendu par un chantier'); plAdd(a, 'capex', -amount); return; }
  flow('stateBuys', -amount);
}
function payProject(p, cost) {
  if (p.btp) return btpPay(p, cost); // une entreprise de travaux d'abord : un marché en concession est au district, mais c'est elle qui paie
  if (p.district) return districtPay(p, cost); // lot A1 : la caisse du district
  if (p.agency) return agencyPay(p, cost); // un grand programme : la caisse de son agence
  if (p.private) {
    const firm = firmById(p.firmId);
    if (!firm) { flow('stateBuys', cost || 0); return; } // sa société a fermé : le Trésor paie ce qui arrive encore, et le garde
    const amount = Math.max(0, cost || 0), F = p.privateFunding;
    if (F && amount > Math.max(0, F.remainingBudget) + 1e-7) fundPrivateProjectOverrun(p, amount - Math.max(0, F.remainingBudget));
    firm.cash -= amount; txn(firm, 'capex', -amount, '', 0, p.name);
    if (F) {
      const covered = Math.min(amount, Math.max(0, F.remainingBudget));
      let left = covered;
      const ownUsed = Math.min(left, Math.max(0, F.ownRemaining));
      F.ownRemaining -= ownUsed; left -= ownUsed;
      const creditUsed = Math.min(left, Math.max(0, F.creditRemaining));
      F.creditRemaining -= creditUsed;
      F.remainingBudget -= covered;
      F.spent = (F.spent || 0) + amount;
      firm.committedProjectCash = Math.max(0, (firm.committedProjectCash || 0) - covered);
      if (amount > covered + 1e-7) F.unfundedOverrun = (F.unfundedOverrun || 0) + amount - covered;
    }
  } else if (p.entType) { const e = enterpriseFor(p.entType); e.cash -= cost; txn(e, 'capex', -cost, '', 0, p.name); bookAdd(e, 'capex', cost); plAdd(e, 'capex', cost); }
  else if (p.ownerPay === 'snd') { state.snd.cash -= cost; txn(state.snd, 'capex', -cost, '', 0, p.name); bookAdd(state.snd, 'capex', cost); plAdd(state.snd, 'capex', cost); } // un entrepôt bâti ou agrandi par son propriétaire : la Société…
  else if (p.ownerPay === 'snt') { state.snt.cash -= cost; txn(state.snt, 'capex', -cost, '', 0, p.name); state.snt.cum.parks = (state.snt.cum.parks || 0) + cost; plAdd(state.snt, 'capex', cost); } // son parc à charrettes : la Société des charrettes
  else if (p.ownerPay) { const a = ownerAcctOf(p.ownerPay); a.cash -= cost; txn(a, 'capex', -cost, '', 0, p.name || ''); plAdd(a, 'capex', cost); } // … ou une centrale, sur sa caisse (à découvert, le Trésor lui avance : centralCover)
  else flow('stateBuys', cost);
}

// ---------- Financement privé (lot R3) ----------
const privateRate = () => PRIVATE.loanRate + fxA('privateLoanRate');
// Lot R5 (particularité provisoire, jusqu'à la mise à jour du capital) : le prêt d'un ranch a un an de grâce (ni intérêts ni capital) à partir de
// l'arrivée du cheptel, un taux de 4 % (au lieu de 6 %) et une durée de 5 ans (au lieu de 3)
// Crédit d'un ranch (8 ans depuis l'arrivée du cheptel) : an 1, grâce ; ans 2 et 3, obligation à 8 % (intérêts seuls, le ranch rachète du capital avec ses
// excédents) ; ans 4 à 8, le solde passe en crédit classique de 5 ans au taux normal, 6 % (x.refinanced)
const ranchBond = x => !!x && x.type === 'ranch' && !x.refinanced;
const firmRate = x => privateRate() + (ranchBond(x) ? RANCH.loanRate - PRIVATE.loanRate : 0); // une obligation de ranch : 8 % au lieu de 6 %
const firmTerm = x => x && x.type === 'ranch' ? RANCH.classicTermMonths : PRIVATE.loanTermMonths; // le crédit classique d'un ranch : 5 ans
const inGrace = x => state.day < (x.graceUntil || 0);
// Mensualité fixe d'un prêt sur PRIVATE.loanTermMonths mois
function privateMonthlyPayment(principal, annualRate = privateRate(), n = PRIVATE.loanTermMonths) {
  const r = annualRate / 12;
  return principal <= 0 ? 0 : r > 0 ? principal * r / (1 - Math.pow(1 + r, -n)) : principal / n;
}
// Trésorerie protégée : le fonds de roulement (mois de salaires) et les sommes engagées dans les chantiers de la société
const wcMonths = t => FACILITIES[t].workingCapitalMonths || PRIVATE.workingCapitalMonths; // lot R5 : un ranch demande plus de fonds de départ (cheptel à constituer)
const protectedCash = x => (x.wagesMonth || 0) * wcMonths(x.type) + (x.committedProjectCash || 0);
// Le prêt a grossi (crédit complémentaire, découvert) : la mensualité se recalcule sur le capital restant, si le site est en service
function refreshLoanPayment(x) { if (Number.isFinite(x.commissionedDay)) x.loanPayment = privateMonthlyPayment(x.loan, firmRate(x), firmTerm(x)); }
function ensurePrivateFinanceState() {
  state.privateFinanceQueue = state.privateFinanceQueue || [];
  state.privateFinanceHistory = state.privateFinanceHistory || [];
  state.privFin = state.privFin || { filed: 0, funded: 0, refused: 0, installments: 0, installmentsPaid: 0, early: 0, earlyPaid: 0 };
}
// Plafond de déblocage : chaque mois, l'épargne verse au plus PRIVATE.releaseShare de sa réserve (celle du premier versement du mois)
function releaseState() {
  ensurePrivateFinanceState();
  const d = gameDate(), key = d.getUTCFullYear() * 12 + d.getUTCMonth();
  const R = state.privFin.release || (state.privFin.release = { key, spent: 0, base: state.debt.reserve, yKey: d.getUTCFullYear(), ySpent: 0, flows: [] });
  if (R.key !== key) {
    // Fin de mois : l'entrée nette d'épargne du mois écoulé (épargne des ménages, remboursements, intérêts), hors ce que l'épargne a versé
    R.flows = R.flows || [];
    if (Number.isFinite(R.base) && key > R.key) R.flows.push((state.debt.reserve - R.base + R.spent) / (key - R.key)); // plusieurs mois sans appel : la moyenne par mois
    if (R.flows.length > 3) R.flows.shift();
    Object.assign(R, { key, spent: 0, base: state.debt.reserve });
  }
  if (R.yKey !== d.getUTCFullYear()) Object.assign(R, { yKey: d.getUTCFullYear(), ySpent: 0 });
  return R;
}
// Solde projeté de fin d'année : la réserve d'aujourd'hui, ce que l'épargne a déjà versé cette année, et les entrées nettes attendues d'ici décembre
// (moyenne des derniers mois × mois restants, mois en cours compris). Le plafond annuel se prend sur ce solde, pas sur la réserve du moment.
function projectedYearReserve(R) {
  const f = R.flows || [], avg = f.length ? f.reduce((t, v) => t + v, 0) / f.length : 0, left = 12 - gameDate().getUTCMonth();
  return Math.max(0, state.debt.reserve + R.ySpent + avg * left);
}
const privateRequestLabel = q => `${q.kind === 'new' ? 'site neuf' : q.kind === 'expansion' ? 'agrandissement' : 'reprise de friche'} : ${FACILITIES[q.type].name.toLowerCase()}`;
// Un investisseur décidé dépose un dossier (site neuf, agrandissement, reprise de friche) ; l'épargne privée le décide un mois plus tard.
// Pas de doublon : même genre, même type, même case.
function queuePrivateFinance(request) {
  ensurePrivateFinanceState();
  if (state.privateFinanceQueue.some(q => q.kind === request.kind && q.type === request.type && q.facilityId === request.facilityId && q.x === request.x && q.y === request.y)) return false;
  state.privateFinanceQueue.push({ id: state.nextId++, ...request, requestedDay: state.day, dueDay: state.day + Math.round(PRIVATE.requestDelayMonths * 30.44), status: 'pending' });
  state.privFin.filed++;
  addLog(`Dossier d’investissement privé déposé (${privateRequestLabel(request)}) : l’épargne décide dans ${fmt(PRIVATE.requestDelayMonths)} mois.`);
  return true;
}
// Remboursement anticipé, décidé par la société : jamais sur la trésorerie protégée
function overpayPrivateLoan(firmId, amount) {
  const x = firmById(firmId);
  if (!x || x.closed || !Number.isFinite(x.commissionedDay) || !(amount > 0) || !(x.loan > 0)) return 0;
  const paid = Math.min(amount, x.loan, Math.max(0, x.cash - protectedCash(x)));
  if (paid <= 0) return 0;
  x.cash -= paid; txn(x, 'repay', -paid, '', 0, 'Épargne populaire'); x.loan -= paid; x.extraRepaid = (x.extraRepaid || 0) + paid; state.debt.reserve += paid;
  if (x.loan < 1) { x.loan = 0; x.repaid = true; }
  return paid;
}
// Complète un dépassement au-delà de la provision : fonds propres disponibles, puis épargne privée
function fundPrivateProjectOverrun(p, amount) {
  const firm = firmById(p && p.firmId), F = p && p.privateFunding;
  if (!firm || !(amount > 0) || !F) return 0;
  const own = Math.min(amount, Math.max(0, firm.cash - protectedCash(firm)));
  const wanted = amount - own;
  const credit = Math.min(wanted, firmRoom(firm.type));
  if (credit + 1e-7 < wanted) addLog(`${firm.name} : le dépassement du chantier va au-delà de la provision de ${fmt(PRIVATE.expansionOverrunShare * 100)} % ; les fonds disponibles ne couvrent qu’une partie du complément.`);
  if (credit > 0) {
    state.debt.reserve -= credit;
    firm.cash += credit; txn(firm, 'loan', credit, '', 0, 'Épargne populaire'); firm.loan = (firm.loan || 0) + credit; firm.borrowed = (firm.borrowed || 0) + credit; firm.repaid = false;
    refreshLoanPayment(firm);
    F.creditContribution += credit; F.creditRemaining += credit;
  }
  if (own > 0) { F.ownContribution += own; F.ownRemaining += own; }
  const funded = own + credit;
  F.budget += funded; F.remainingBudget += funded; F.overrunFinanced = (F.overrunFinanced || 0) + funded;
  firm.committedProjectCash = (firm.committedProjectCash || 0) + funded;
  return funded;
}
// Fin du chantier d'agrandissement : les fonds non dépensés se libèrent, la part de crédit inutilisée retourne aussitôt à l'épargne
function settlePrivateExpansionFinance(p) {
  const F = p && p.privateFunding;
  if (!F || F.settled) return;
  const firm = firmById(p.firmId);
  if (!firm) return;
  const otherCommitments = Math.max(0, (firm.committedProjectCash || 0) - Math.max(0, F.remainingBudget || 0));
  const refundable = Math.max(0, firm.cash - otherCommitments); // l'argent emprunté et non dépensé est rendu aussitôt, sans toucher aux sommes réservées à ses autres chantiers
  const unusedCredit = Math.min(Math.max(0, F.creditRemaining || 0), Math.max(0, firm.loan || 0), refundable);
  if (unusedCredit > 0) {
    firm.cash -= unusedCredit; txn(firm, 'repay', -unusedCredit, '', 0, 'Épargne populaire'); firm.loan -= unusedCredit; firm.borrowed = Math.max(0, (firm.borrowed || 0) - unusedCredit);
    state.debt.reserve += unusedCredit;
    refreshLoanPayment(firm);
    if (firm.loan < 1) { firm.loan = 0; firm.repaid = true; }
  }
  firm.committedProjectCash = Math.max(0, (firm.committedProjectCash || 0) - Math.max(0, F.remainingBudget || 0));
  F.freed = Math.max(0, F.remainingBudget || 0);
  F.refundedCredit = unusedCredit;
  F.unreturnedCredit = Math.max(0, F.creditRemaining - unusedCredit);
  F.remainingBudget = 0; F.creditRemaining = F.unreturnedCredit; F.settled = true;
  if (unusedCredit > 0) addLog(`${firm.name} : ${fmt(unusedCredit)} de crédit d’agrandissement non utilisé retournent à l’épargne privée.`);
  if ((F.unfundedOverrun || 0) > 0) addLog(`${firm.name} : dépassement non financé de ${fmt(F.unfundedOverrun)} sur l’agrandissement.`);
}
// Une société neuve : le prêt paie le chantier et le fonds de roulement ; les échéances commencent à la mise en service du site
function newFirm(type, name, cash, loan, extra = {}) {
  const def = FACILITIES[type];
  const wagesMonth = Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0);
  { const all = new Set(liveFirms().map(x => x.name)), base = name; for (let n = 2; all.has(name); n++) name = `${base} ${n}`; } // jamais deux sociétés du même nom
  return { id: state.nextId++, type, name, private: true, cash, loan, borrowed: loan, createdDay: state.day, commissionedDay: null, loanStartDay: null,
    loanTermMonths: PRIVATE.loanTermMonths, loanPayment: privateMonthlyPayment(loan), loanMonthsPaid: 0, committedProjectCash: 0,
    unsold: {}, week: emptyAccounts(), cum: emptyAccounts(), monthMargin: 0, wagesMonth, startDay: state.day, leader: makeLeader(false),
    fy: { from: state.day, T: {}, cash, loan, notes: 0, stock: 0, parts: 0, net: 0, gross: 0 }, ...extra };
}
// Décision de l'épargne sur les dossiers arrivés à échéance : versé, ou refusé avec sa raison (chaque semaine)
function processPrivateFinanceQueue() {
  ensurePrivateFinanceState();
  const due = state.privateFinanceQueue.filter(q => q.dueDay <= state.day);
  if (!due.length) return;
  state.privateFinanceQueue = state.privateFinanceQueue.filter(q => q.dueDay > state.day);
  for (const q of due) {
    let result = 'refused', reason = 'conditions non réunies à la date de versement', deferred = false;
    const floor = poolFloor(); // la réserve de sécurité des habitants
    const rel = releaseState();
    // Deux plafonds : par mois (releaseShare de la réserve du mois) et par an (releaseYearShare de la réserve de l'année) ; le premier versement du mois et celui de l'année passent toujours
    const wide = epCallOpen() ? PATRONS.ep.callRelease : 1; // un appel à projets de l'Épargne populaire ouvre plus grand
    const overRelease = a => a > 1e-9 && ((rel.spent > 0 && rel.spent + a > PRIVATE.releaseShare * wide * rel.base) || (rel.ySpent > 0 && rel.ySpent + a > PRIVATE.releaseYearShare * projectedYearReserve(rel)));
    const spend = a => { rel.spent += a; rel.ySpent += a; };
    if (q.kind === 'new') {
      const site = cellAt(q.x, q.y), tpl = PROJECTS[facilityTemplate(q.type)];
      const G = q.grant ? grantById(q.grant) : null, abroad = G && G.country || q.abroad, who = G || q.bloc ? { type: facilityTemplate(q.type), ...(G ? { grant: G.id } : {}), ...(q.bloc ? { bloc: q.bloc } : {}) } : null;
      if (!abroad && !privateTypes().includes(q.type)) reason = 'le régime du sous-sol ne l’autorise plus';
      else if (site && !siteError(tpl, site, who)) {
        const p = createProject(facilityTemplate(q.type));
        p.x = site.x; p.y = site.y; if (G) p.grant = G.id; if (q.bloc) p.bloc = q.bloc;
        const def = FACILITIES[q.type];
        const cash = Object.entries(def.start).reduce((t, [r, n]) => t + n * WAGES[r], 0) * wcMonths(q.type) + (q.type === 'ranch' ? startHerdCost() : 0); // le cheptel de départ entre dans le budget du dossier
        const total = buildCost(projectPlan(p).total) + cash; // ce que les chantiers coûtent vraiment, pas le seul devis
        if (abroad) { // une société étrangère vient avec son capital : ni prêt, ni épargne du pays
          const firm = newFirm(q.type, `${def.name} ${affDe(MARKETS[abroad].name)} ${dePlace(cellAt(site.x, site.y))}`, total, 0, { repaid: true }); { const F = fundSite(q, total, site, abroad); firmJoin(firm, F.p, F.sh); } state.firms.push(firm); p.private = true; p.firmId = firm.id; p.name = `${tpl.name} (privé)`;
          const err = launchProject(p);
          if (err) { state.projects = state.projects.filter(x => x !== p); state.firms = state.firms.filter(x => x !== firm); reason = err; }
          else { flow('goldIn', total); extIn('investment', total); rivalChill(abroad, total); if (q.bloc) blocFunded(q, firm); result = 'funded'; q.amount = total; reason = `capital venu de l’étranger (${fmt(total)})`; addLog(`${firm.name} s’installe avec ${fmt(total)} venus de l’étranger.`); }
        }
        else if (overRelease(total * (1 - (q.jv ? BTP.jv.own : PATRONS.ownShare)))) { state.projects = state.projects.filter(x => x !== p); deferred = true; }
        else if (state.debt.reserve - total * (1 - (q.jv ? BTP.jv.own : PATRONS.ownShare)) >= floor) {
          // Le patron met sa part ; l'Épargne prête le reste, dans la limite de ce qu'elle met dans un même groupe ; au-delà, le groupe émet des obligations
          const F = q.jv ? jvFund(q, total) : fundSite(q, total, site), alone = F && !firmsOf(F.p).length, quit = () => { if (alone) retire(F.p); };
          const rest = F ? total - F.own - (F.vc || 0) - (F.ep || 0) - (F.jv ? F.jv.reduce((t, z) => t + z.v, 0) : 0) : 0, lend = F ? Math.min(rest, epRoom(F.p), firmRoom(q.type)) : 0, notes = rest - lend;
          if (!F || notes > 1 && noteRoom(F.p.id) < notes || state.debt.reserve - lend < floor) { state.projects = state.projects.filter(x => x !== p); if (F) quit(); q.status = 'refused'; reason = F ? `${firmLendWhy(q.type, F.p, rest)} ; personne n’achète d’obligations pour le reste` : q.jv ? 'les associés n’ont pas de quoi mettre leur part' : 'aucun investisseur n’a de quoi mettre sa part'; }
          else {
          const own = F.vc ? { got: F.vc, sh: [{ k: 'p:' + F.p.id, s: 1 - PATRONS.vc.stake }, { k: 'vc', s: PATRONS.vc.stake }] } : F.jv ? jvPay(F) : takeOwn(F.p, F.own); if (F.vc) state.vc.cash -= F.vc;
          const firm = newFirm(q.type, `${def.name} ${dePlace(cellAt(site.x, site.y))}`, own.got + lend, lend);
          state.debt.reserve -= lend; state.firms.push(firm); spend(lend); if (notes > 1) issueNotes(firm, notes, F.p.id); firmJoin(firm, F.p, own.sh); firm.own = own.got; if (F.jv) { firm.name = jvName(q.type, site); firm.runner = F.p.id; firm.runDay = state.day; firm.earned = true; } if (F.trio) firm.trio = F.trio;
          p.private = true; p.firmId = firm.id; p.name = `${tpl.name} (${F.jv ? 'société commune' : 'privé'})`;
          const err = launchProject(p);
          if (err) { state.projects = state.projects.filter(x => x !== p); state.firms = state.firms.filter(x => x !== firm); state.debt.reserve += lend; spend(-lend); for (const n of firm.notes || []) payHolder(n.k, n.v, false); if (F.vc) state.vc.cash += F.vc; else giveBack(own.sh, own.got); quit(); reason = err; }
          else { if (q.bloc) blocFunded(q, firm); result = 'funded'; q.amount = total; reason = `${fmt(Math.round(own.got))} ${F.vc ? 'de fonds' : ofPlace(F.p.L.name)}, ${fmt(Math.round(lend))} prêtés`; epCallNote(firm.name, callTheme(q.type) ? FACILITIES[q.type].output : 'new', 'crédit', lend); addLog(F.trio ? `Une usine montée à trois, ${firm.name} : l’Épargne populaire met ${fmt(Math.round(F.ep))} en parts et en prête ${fmt(Math.round(lend))}, ${F.p.L.name} la dirige, ${F.jv[0].a.name} est associée et n’achètera plus ailleurs. L’Épargne sera rachetée en ${fmt(BTP.trio.years)} ans ; il restera ${fmtP(F.trio.s * 100)} % à ${F.jv[0].a.name}.` : F.jv ? `${affList(F.jv.map(z => z.a.name))} et ${F.p.L.name} fondent ${firm.name} : ${fmt(Math.round(own.got))} à eux, ${fmt(Math.round(lend))} prêtés par l’Épargne populaire. ${F.p.L.name} la dirige ; elle sert d’abord les chantiers de ses associés.` : `${F.p.L.name} lance ${firm.name} : ${fmt(Math.round(own.got))} ${F.vc ? 'du fonds des techniciens et des diplômés' : 'de sa poche'}, ${fmt(Math.round(lend))} prêtés par l’Épargne populaire.`); groupsRefresh(); }
          }
        } else { state.projects = state.projects.filter(x => x !== p); reason = `réserve privée insuffisante après maintien du plancher de sécurité (il manque ${fmt(total - (state.debt.reserve - floor))})`; }
      } else reason = site ? siteError(tpl, site, who) : 'site devenu indisponible';
    } else if (q.kind === 'expansion') {
      const f = facilityById(q.facilityId), firm = firmById(q.firmId);
      if (f && firm && !firm.closed && !f.ruin) {
        const before = state.projects.length, err = createExpansion(f);
        if (!err) {
          const p = state.projects[before];
          const estimate = Math.max(0, tenderCost(p)), margin = Math.max(0, PRIVATE.expansionOverrunShare), budget = estimate * (1 + margin);
          const committed = Math.max(0, firm.committedProjectCash || 0);
          const ownAvailable = Math.max(0, firm.cash - (firm.wagesMonth || 0) * wcMonths(firm.type) - committed);
          const own = Math.min(budget, ownAvailable), credit = Math.max(0, budget - own);
          if (overRelease(credit)) {
            state.projects = state.projects.filter(y => y !== p);
            state.log = (state.log || []).filter(e => !String(e.msg || '').startsWith(`${p.name} : Lancement du chantier`));
            deferred = true;
          } else if (credit <= 1e-9 || state.debt.reserve - credit >= floor && credit <= Math.min(epRoom(patronById(firm.boss)), firmRoom(firm.type)) + 1) {
            if (credit > 0) {
              state.debt.reserve -= credit; spend(credit);
              firm.cash += credit; txn(firm, 'loan', credit, '', 0, 'Épargne populaire'); firm.loan = (firm.loan || 0) + credit; firm.borrowed = (firm.borrowed || 0) + credit; firm.repaid = false;
              refreshLoanPayment(firm); epCallNote(firm.name, callTheme(firm.type) ? FACILITIES[firm.type].output : 'grow', 'crédit', credit);
            }
            firm.committedProjectCash = committed + budget;
            p.privateFunding = { estimate, marginRate: margin, budget, remainingBudget: budget, ownContribution: own, ownRemaining: own, creditContribution: credit, creditRemaining: credit, spent: 0, overrunFinanced: 0, settled: false };
            Object.assign(q, { estimatedCost: estimate, contingency: budget - estimate, ownContribution: own, creditContribution: credit, amount: budget });
            result = 'funded';
            reason = credit > 0 ? `fonds propres ${fmt(own)}, crédit complémentaire ${fmt(credit)}, provision de dépassement ${fmt(budget - estimate)}` : `entièrement sur fonds propres (${fmt(own)}), provision de dépassement comprise (${fmt(budget - estimate)})`;
            addLog(`${firm.name} : agrandissement engagé (devis ${fmt(estimate)}), fonds propres ${fmt(own)}, crédit complémentaire ${fmt(credit)}, provision de ${fmt(margin * 100)} % : ${fmt(budget - estimate)}.`);
          } else {
            state.projects = state.projects.filter(y => y !== p);
            state.log = (state.log || []).filter(e => !String(e.msg || '').startsWith(`${p.name} : Lancement du chantier`));
            reason = `il lui manque ${fmt(Math.round(credit))} : ${firmLendWhy(firm.type, patronById(firm.boss), credit)}`;
          }
        } else reason = err;
      } else reason = 'société ou site indisponible';
    } else if (q.kind === 'takeover') {
      const f = facilityById(q.facilityId);
      if (!privateTypes().includes(q.type)) reason = 'le régime du sous-sol ne l’autorise plus';
      else if (f && f.ruin) {
        const def = FACILITIES[f.type], price = takeoverPrice(f);
        const cash = Object.entries(def.start).reduce((t, [r, n]) => t + n * WAGES[r], 0) * wcMonths(f.type) + (f.type === 'ranch' ? startHerdCost() : 0);
        const F = overRelease(cash) ? null : fundSite(q, price + cash, cellAt(f.x, f.y)), alone = F && !firmsOf(F.p).length;
        if (overRelease(cash)) deferred = true;
        else if (!F) reason = 'aucun repreneur n’a de quoi mettre sa part';
        else if (state.debt.reserve - cash >= floor) {
          const own = takeOwn(F.p, F.own), lend = price + cash - own.got; state.debt.reserve += own.got - cash; spend(cash); // le prix va aux créanciers (l'épargne) : seul le fonds de roulement sort vraiment de la réserve
          const firm = newFirm(f.type, `${def.name} ${dePlace(cellAt(f.x, f.y))} (reprise)`, cash, lend, { commissionedDay: state.day, loanStartDay: state.day, facilityId: f.id }); firmJoin(firm, F.p, own.sh); firm.own = own.got; firm.bought = state.day;
          const name = f.ruin.firmName;
          state.firms.push(firm); f.ruin = null; f.firm = firm.id; f.wanted = { ...def.start };
          result = 'funded'; q.amount = price + cash; reason = `friche reprise (${fmt(price)} aux créanciers) et fonds de roulement versé (${fmt(cash)})`;
          groupsRefresh(); addLog(`${F.p.L.name} reprend la friche de ${name} ${atCell(f)} : ${fmt(price)} aux créanciers, ${fmt(cash)} de fonds de roulement, dont ${fmt(Math.round(own.got))} de sa poche.`);
        } else { if (alone) retire(F.p); reason = 'réserve privée insuffisante'; }
      } else reason = 'friche déjà reprise ou disparue';
    }
    // Plafond de déblocage atteint : le dossier est reporté d'un mois (au plus maxReleaseWaits fois), puis refusé
    if (deferred) {
      q.waits = (q.waits || 0) + 1;
      if (q.waits <= PRIVATE.maxReleaseWaits) { q.dueDay = state.day + 28; state.privateFinanceQueue.push(q); continue; }
      reason = `l’épargne ne verse pas plus de ${fmt(PRIVATE.releaseShare * 100)} % de sa réserve par mois ni ${fmt(PRIVATE.releaseYearShare * 100)} % par an, et ce dossier a attendu ${fmt(PRIVATE.maxReleaseWaits)} mois sans place`;
    }
    q.status = result; q.resolvedDay = state.day; q.reason = reason;
    state.privFin[result === 'funded' ? 'funded' : 'refused']++;
    state.privateFinanceHistory.unshift(q);
    state.privateFinanceHistory = state.privateFinanceHistory.slice(0, 100);
    if (result !== 'funded' && q.bloc) blocRefused(q, reason); else if (result !== 'funded' && q.grant) grantBack(q.grant);
    if (result !== 'funded') addLog(`Dossier d’investissement privé refusé (${privateRequestLabel(q)}) : ${reason}.`);
  }
}
// Chaque mois, pour chaque société : intérêts à l'épargne, impôt sur les sociétés, mensualité, remboursement anticipé, revenu des propriétaires.
// Le financement est versé au lancement, mais la société ne supporte ses échéances (et ne compte ses mois de pertes) qu'à la mise en service.
function firmsMonth() {
  ensurePrivateFinanceState();
  let tax = 0, owners = 0;
  // Une société fermée qui vend encore ses restes : l'argent va à ses créanciers (l'épargne)
  for (const x of state.firms.filter(f => f.closed && f.cash > 0)) { state.debt.reserve += x.cash; poolEarn('recovered', x.cash); x.recovered = (x.recovered || 0) + x.cash; x.cash = 0; }
  frichesMonth();
  for (const x of state.firms.filter(f => !f.closed)) {
    const site = x.facilityId ? facilityById(x.facilityId) : null;
    if (!site || site.ruin) { x.lossMonths = 0; x.lastProfit = 0; x.financeStatus = 'construction'; x.monthMargin = 0; continue; }
    if (x.awaitHerd) { x.lossMonths = 0; x.lastProfit = 0; x.financeStatus = 'construction'; x.monthMargin = 0; continue; } // ranch : pas de prêt ni de pertes comptées avant l'arrivée du cheptel
    if (!Number.isFinite(x.commissionedDay)) x.commissionedDay = Number.isFinite(site.openDay) ? site.openDay : state.day;
    if (!Number.isFinite(x.loanStartDay)) x.loanStartDay = x.commissionedDay;
    if (!x.graceSet) { x.graceSet = true; x.graceUntil = Math.max(x.graceUntil || 0, x.commissionedDay + Math.round(PRIVATE.graceMonths * 30.44)); } // sursis de démarrage
    if (!(x.loanPayment > 0) && x.loan > 0) x.loanPayment = privateMonthlyPayment(x.loan, firmRate(x), firmTerm(x));
    x.financeStatus = 'operating';
    const interest = inGrace(x) ? 0 : x.loan * firmRate(x) / 12; // année de grâce d'un ranch : ni intérêts ni capital
    const profit = x.monthMargin - interest + (x.divIn || 0); // les dividendes reçus d'une autre société se comptent le mois suivant
    x.monthMargin = 0; x.divIn = 0; (x.hist = x.hist || []).push(profit); if (x.hist.length > 12) x.hist.shift();
    x.cash -= interest; txn(x, 'interest', -interest, '', 0, 'Épargne populaire');
    state.debt.reserve += interest; poolEarn('firms', interest);
    x.interestPaid = (x.interestPaid || 0) + interest;
    x.lossMonths = inGrace(x) ? 0 : profit < 0 ? (x.lossMonths || 0) + 1 : 0; // le sursis ne compte pas les mois de perte
    // Concessions du sous-sol : une redevance sur les ventes du mois des mines privées, au Trésor
    const Bl = blocOfFirm(x), G = grantOfFirm(x), roy = Bl ? Bl.royalty : G ? G.royalty : fxA('royalty'); // chaque concession a sa redevance
    if (roy > 0 && (Bl || MINING_TYPES.includes(x.type))) {
      const sales = (x.cum || {}).sales || 0, r = Math.min(Math.max(0, x.cash), Math.max(0, sales - (x.royaltyBase ?? sales)) * roy);
      x.royaltyBase = sales;
      if (r > 0) { x.cash -= r; txn(x, 'royalty', -r, '', 0, 'Trésor'); x.royaltyPaid = (x.royaltyPaid || 0) + r; tax += r; }
    } else x.royaltyBase = (x.cum && x.cum.sales) || 0;
    // Impôt sur le bénéfice, puis la mensualité fixe : la part de capital due ce mois-ci, payée sur la trésorerie au-delà de ce qui est protégé
    let t = 0;
    if (profit > 0 && x.cash > 0) { t = profit * state.corporateTaxRate; t -= taxHidden(x, t); t -= incentTax(x, t); x.cash -= t; txn(x, 'tax', -t, '', 0, 'Trésor'); x.taxPaid = (x.taxPaid || 0) + t; tax += t; }
    // Fin du roulement d'une obligation de ranch : le solde devient un crédit classique de 3 ans, au taux normal
    if (ranchBond(x) && Number.isFinite(x.graceUntil) && state.day >= x.graceUntil + Math.round(RANCH.rollMonths * 30.44) && x.loan > 0) {
      x.refinanced = true; x.loanPayment = privateMonthlyPayment(x.loan, privateRate(), RANCH.classicTermMonths);
      addLog(`${x.name} : fin du roulement de l’obligation, le solde (${fmt(x.loan)}) devient un crédit classique de ${fmt(RANCH.classicTermMonths)} mois (mensualité ${fmt(x.loanPayment)}).`);
    }
    if (x.loan > 0 && !inGrace(x)) {
      const principalDue = ranchBond(x) || inRespite(x) ? 0 : Math.min(x.loan, Math.max(0, (x.loanPayment || privateMonthlyPayment(x.loan)) - interest)); // obligation : intérêts seuls
      const repay = Math.min(principalDue, Math.max(0, x.cash - protectedCash(x)));
      x.loan -= repay; x.cash -= repay; txn(x, 'repay', -repay, '', 0, 'Épargne populaire'); state.debt.reserve += repay;
      state.privFin.installments++;
      if (repay >= principalDue - 1e-6) { state.privFin.installmentsPaid++; x.loanMonthsPaid = (x.loanMonthsPaid || 0) + 1; }
      x.lastScheduledPayment = interest + principalDue; x.lastPrincipalPayment = repay; x.paymentShortfall = Math.max(0, principalDue - repay);
    } else x.paymentShortfall = 0;
    // Défense, puis cessation de paiements : la faillite ne vient plus des pertes seules, mais d'une caisse vide plusieurs mois de suite
    firmDefense(x, site, profit);
    if ((x.unpaidMonths || 0) >= fallMonths()) { if (groupDefault(x)) continue; const p = patronById(x.boss); addLog(`${x.name} est en défaut depuis ${fmt(fallMonths())} mois : ${p ? p.L.name : 'son directeur'} pose les clés.`); liquidateFirm(x); continue; }
    if (profit <= 0 || x.cash <= 0) { x.lastProfit = profit; continue; }
    const after = Math.min(profit - t, Math.max(0, x.cash));
    // Remboursement anticipé : la moitié du bénéfice après impôt, au-delà de la trésorerie protégée
    const early = x.loan > 0 ? overpayPrivateLoan(x.id, after * (ranchBond(x) ? RANCH.buybackShare : PRIVATE.repayShare)) : 0; // une obligation de ranch : tout l'excédent rachète du capital
    if (early > 0) { state.privFin.early++; state.privFin.earlyPaid += early; }
    const sal = patronPay(x, after - early); // le salaire du patron, quand sa première maison gagne
    const paidOut = Math.max(0, Math.min((after - early - sal) * payoutOf(x), x.cash - protectedCash(x)));
    x.cash -= paidOut; txn(x, 'div', -paidOut, '', 0, 'ses propriétaires');
    x.paidOut = (x.paidOut || 0) + paidOut;
    owners += paidOut;
    tax += payShares(x, paidOut); // à chacun selon ses parts ; un étage de plus paie l'impôt
    x.lastProfit = profit;
    if (x.loan < 1 && !x.repaid) { x.loan = 0; x.repaid = true; addLog(`${x.name} a remboursé son prêt : ses propriétaires peuvent réinvestir l’épargne dans une autre affaire.`); }
  }
  state.lastCorporateTax = tax + (state.mixedTaxMonth || 0); // sociétés mixtes comprises (payDividends)
  flow('corporateTax', tax);
  state.privateIncomeMonth = owners; // revenu des propriétaires (fondateurs), versé au mois suivant
}
// Défense d'une société contre la faillite (8 décembre 2026) : en perte, elle écoule son stock à prix bas (x.distress, askBounds) ;
// après deux mois de perte ou avec moins de deux mois de salaires en caisse, elle ramène son site au plancher (le chômage technique suit
// si la caisse ne paie plus la paie) ; revenue au bénéfice, elle sort de difficulté et réembauche (privateInvest). Elle est en cessation
// de paiements un mois où sa caisse ne couvre plus une semaine de salaires alors qu'elle perd ou n'a pas payé son échéance.
function firmDefense(x, f, profit) {
  const wagesM = x.wagesMonth || 0, broke = !inGrace(x) && x.cash < wagesM / WEEKS_PER_MONTH && (profit < 0 || (x.paymentShortfall || 0) > 0);
  x.unpaidMonths = broke ? (x.unpaidMonths || 0) + 1 : 0;
  if (x.lossMonths === 0 && !broke) {
    if (x.distress) addLog(`${x.name} sort de difficulté : elle redevient bénéficiaire.`);
    x.distress = 0; return;
  }
  if (!x.distress) { x.distress = 1; addLog(`${x.name} est en difficulté : elle écoule son stock à prix bas.`); }
  if (x.distress < 2 && f && (x.lossMonths >= 2 || x.cash < 2 * wagesM)) {
    x.distress = 2;
    const U = staffUnit(f), minU = Math.ceil(staffMin(f) / unitSize(f) - 1e-9);
    for (const [q, k] of Object.entries(U)) f.wanted[q] = Math.min(f.wanted[q] || 0, minU * k);
    addLog(`${x.name} ramène ${facilityName(f).toLowerCase()} à son effectif plancher pour tenir.`);
  }
  if (broke) addLog(`${x.name} ne peut plus payer (${fmt(x.unpaidMonths)} mois sur ${fmt(fallMonths())} avant la faillite).`);
}
// Filtre d'entrée (8 décembre 2026) : avant de déposer un dossier, l'investisseur estime le coût de revient d'une unité au lieu choisi, à
// l'effectif de départ : salaires, intrants au prix du marché, charroi jusqu'à l'entrepôt ou au port le plus proche, mensualité du prêt
// (chantier et fonds de roulement). Il n'investit que si ce coût reste PRIVATE.entryMargin sous le prix du marché.
// Un métier plein : un tiers des sociétés qui y sont perdent de l'argent ou ne tournent pas, ou trop de chantiers y sont déjà ouverts. Personne n'y met plus rien.
function tradeFull(type) {
  const L = liveFirms().filter(x => x.type === type), S = L.filter(siteOfFirm), sick = S.filter(x => (x.hist || []).length >= 3 && yearProfit(x) <= 0 && state.day - x.createdDay > 365).length;
  return sick >= 2 && sick > S.length / 3 || L.length - S.length > Math.max(1, S.length / 4);
}
// Grandir avant d'ouvrir (24 décembre 2026) : la part des ouvriers présents sur un site, et la place d'un nouveau venu dans un district
// (tout ce qui est hors des districts compte comme un seul). Il n'entre que si chaque site du métier y a ses 75 % d'ouvriers, et si aucun ne peut s'agrandir à sa place.
const siteFillNow = f => (f.workers.N || 0) / (maxOf(f, 'N') || 1), siteFill = f => f.fill ?? siteFillNow(f); // f.fill : la moyenne, tenue chaque semaine
function siteFillWeek() { for (const f of state.facilities) if (!f.ruin) f.fill = f.fill === undefined ? siteFillNow(f) : f.fill + (siteFillNow(f) - f.fill) / PRIVATE.fillWeeks; }
function firmCanGrow(x, f = siteOfFirm(x)) {
  if (!f || x.closed || (f.level || 1) >= siteMaxLevel(f) || !((x.lastProfit || 0) > 0) || !(x.loan < x.borrowed * 0.5) || !(f.type === 'fishery' ? fishLeft(cellOf(f)) : siteFill(f) >= PRIVATE.growFull)) return false;
  const gr = nextGrowth(f); return !!gr.kind && growthPaysBack(x, f, specCost(gr.spec)).ok; // la marge doit rembourser le chantier en 5 ans
}
const tradeSites = (type, c) => { const d = districtOf(c) || null; return state.facilities.filter(f => !f.ruin && f.type === type && (districtOf(cellOf(f)) || null) === d); };
// La pêche ne se juge pas à ses ouvriers mais à son banc : il reste du poisson à prendre sur la case, et les pêcheries du pays ne suffisent pas déjà à la demande
function fishLeft(c) {
  const at = state.facilities.filter(f => f.type === 'fishery' && !f.ruin && f.x === c.x && f.y === c.y), catchT = at.reduce((t, f) => t + maxOf(f, 'N') * FACILITIES.fishery.perWorkerMonth * GOODS.fish.tons, 0);
  const more = FACILITIES.fishery.max.N / 2 * FACILITIES.fishery.perWorkerMonth, o = goodOutlook('fish'); // un niveau de plus, ou l'équipe de départ
  return fishStatus(c) === 'healthy' && catchT + more * GOODS.fish.tons <= fishMsyMonth(c) + 1e-9 && o.cap + more <= o.expected + 1e-9;
}
// La main-d'œuvre d'un district, tous métiers confondus : ses emplois et ses actifs ; et les chômeurs à une case d'un lieu
let laborMemo = { day: null, by: new Map() };
function laborRoom(c) { const d = districtOf(c) || null; if (laborMemo.day !== state.day) laborMemo = { day: state.day, by: new Map() }; if (laborMemo.by.has(d)) return laborMemo.by.get(d);
  const L = { jobs: 0, actives: 0 }; laborMemo.by.set(d, L); for (const k of state.cells) if ((k.actives || k.jobs) && (districtOf(k) || null) === d) { L.jobs += k.jobs || 0; L.actives += k.actives || 0; } return L; }
const idleNear = c => { let n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const k = cellAt(c.x + x, c.y + y); if (k) n += k.unemployed || 0; } return n; };
const GROUND_TYPES = [...['quarry', 'clayPit', 'ironMine', 'coalMine'], 'logging']; // liés au sol : ils ouvrent là où est la ressource, et logent leurs ouvriers (le camp du chantier reste, à leurs frais)
// Pourquoi un nouveau venu n'a pas sa place ici (null : il l'a)
// Un métier qui rapporte par ouvrier nettement plus que le prix habituel n'a pas besoin de chômeurs pour s'installer : il surenchérit (24 décembre 2026)
function outbids(type, c) {
  const def = FACILITIES[type], U = def.crew || { N: 1 }, unit = marketPrice(def.output) - Object.entries(def.inputs || {}).reduce((t, [i, q]) => t + q * marketPrice(i), 0), men = Object.entries(U).reduce((t, [q, n]) => t + n * usualWage(q, c), 0);
  return siteOutputMonth(def, U) * unit * LABOR_MARKET.keepShare >= men * PRIVATE.outbid;
}
function newcomerBlock(type, c) {
  const crew = Object.values(FACILITIES[type].start || {}).reduce((t, n) => t + n, 0), L = laborRoom(c);
  if (type === 'fishery') { if (!fishLeft(c)) return 'bank'; }
  else if (!tradeSites(type, c).every(f => { const x = f.firm ? entOf(f) : null; return siteFill(f) >= PRIVATE.openFull && !(x && firmCanGrow(x, f)); })) return 'empty';
  if (GROUND_TYPES.includes(type)) return null;
  if (outbids(type, c)) return null; // elle paie assez pour prendre ses ouvriers aux autres
  if (L.jobs + crew > PRIVATE.laborFull * L.actives) return 'labor';
  return idleNear(c) >= crew ? null : 'crew';
}
// Ce que coûte une unité dans un site neuf ici, mensualité du bâtiment comprise ; I : ce que les incitations en retirent
// Ce qu'un atelier paierait sa matière à cet endroit : une carrière du pays qui vend moins cher, charroi compris, passe avant le prix du marché (26 décembre 2026)
const inputQuote = (g, site) => Math.min(marketPrice(g), ...(MINING_TYPES.some(t => FACILITIES[t].output === g) ? state.facilities.filter(f => !f.ruin && FACILITIES[f.type].output === g).map(f => askPrice(f, g) + landCost(g, cellOf(f), site)) : []));
function siteUnitCost(type, site, buildCost = null, I = incentView(type)) {
  const def = FACILITIES[type], g = def.output, out = Math.max(1e-9, siteOutputMonth(def));
  const wagesM = Object.entries(def.start || {}).reduce((t, [q, n]) => t + n * Math.max(0, usualWage(q, site) - I.wage), 0);
  const inputsU = Object.entries(def.inputs || {}).reduce((t, [i, q]) => t + q * inputQuote(i, site), 0);
  const buyers = [...warehouses(), portDepot()].filter(Boolean);
  const haulU = buyers.length ? Math.min(...buyers.map(w => landCost(g, site, w))) : 0;
  const build = (buildCost ?? specCost(PROJECTS[facilityTemplate(type)])) * I.build;
  const serviceM = privateMonthlyPayment(build + PRIVATE.workingCapitalMonths * wagesM);
  return wagesM / out + inputsU + haulU + serviceM / out;
}
function newSiteViability(type, site, buildCost = null) {
  const def = FACILITIES[type], g = def.output, out = siteOutputMonth(def);
  if (tradeFull(type)) return { ok: false, full: true };
  { const why = newcomerBlock(type, site); if (why) return { ok: false, [why]: true }; }
  if (!(out > 0)) return { ok: true };
  const I = incentView(type), unit = siteUnitCost(type, site, buildCost, I), price = Math.max(marketPrice(g), I.price);
  return { ok: price >= unit * (1 + PRIVATE.entryMargin * I.margin), unit, price };
}
// ---------- Faillite et friches ----------
// Faillite : les ouvriers retournent au marché du travail, les stocks sont rachetés à prix réduit (Société nationale ;
// les vivres par les commerçants), la caisse rembourse les créanciers, et le bâtiment devient une friche qui ne bloque plus la case.
function liquidateFirm(x, quiet = false) { // quiet : la fin d'une concession, pas une faillite
  x.closed = true;
  const f = facilityById(x.facilityId);
  if (f) for (const q in f.wanted) f.wanted[q] = 0;
  let sold = 0; if (!quiet) { const p = patronById(x.boss); holdingsOut(x); if (p && !p.country && x.loan > 0 && ownLaw('faillite') === 'biens') { const v = Math.min(Math.max(0, p.purse) * 0.5, x.loan); if (v > 1) { p.purse -= v; x.cash += v; addLog(`${p.L.name} paie ${fmt(Math.round(v))} sur ses biens pour ${x.name}.`); } } }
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
      for (const w of sndWarehouses()) { const k = Math.min(left, Math.max(0, w.stock.food || 0)); w.stock.food -= k; left -= k; if (left <= 1e-9) break; }
    } else {
      state.snd.cash -= take * price; txn(state.snd, 'buy', -take * price, g, take, x.name); state.snd.week.purchases += take * price; state.snd.cum.purchases += take * price;
      sndReceive(g, take, price);
    }
    x.unsold[g] -= take; x.cash += take * price; txn(x, 'sale', take * price, g, take, 'liquidation'); sold += take * price;
  }
  // La caisse rembourse ce qu'elle peut aux prêteurs ; le reste du prêt est perdu pour l'épargne
  const back = Math.max(0, Math.min(x.cash, x.loan));
  x.cash -= back; state.debt.reserve += back;
  x.lostLoan = x.loan - back; poolEarn('lost', x.lostLoan);
  x.loan = 0; x.closedDay = state.day;
  if (!quiet && x.lostLoan > 500) { const p = patronById(x.boss); if (p && !p.country && p.purse > x.lostLoan) groupWrong({ kind: 'faillite', p: p.id, x: x.id, v: Math.round(x.lostLoan * 0.5), who: 'ep' }); }
  payRank(x);
  if (quiet) { if (x.cash > 0) { toHH('profits', x.cash, 'compensation'); x.cash = 0; } if (f) f.ruin = { since: state.day, firmName: x.name }; addLog(`${x.name} : sa concession prend fin.`); return; }
  if (f) f.ruin = { since: state.day, firmName: x.name, firm: x.id };
  if (f) pushEvent('friche:' + f.id, 1, `Nouvelle friche : ${x.name} a fait faillite ${atCell(f)} (reprise, démolition ou abandon).`, goTo('holdings', 'Friches'));
  state.bankruptcies = (state.bankruptcies || 0) + 1;
  addLog(`Faillite de ${x.name} : cessation de paiements (${fmt(fallMonths())} mois sans pouvoir payer). Les ouvriers retournent au marché du travail ; stocks rachetés ${fmt(sold)} ; ${fmt(back)} remboursés à l’épargne, ${fmt(x.lostLoan)} perdus. Le site devient une friche${f ? ` ${atCell(f)}` : ''} : reprise, démolition ou abandon (Économie).`);
}
const friches = () => state.facilities.filter(f => f.ruin);
// Coût de construction d'origine d'un site, et prix de reprise d'une friche
const siteBuildCost = type => { const tpl = PROJECTS[facilityTemplate(type)]; return Object.entries(tpl.materials).reduce((s, [m, q]) => s + q * sndPrice(m), 0) + Object.entries(tpl.labor).reduce((s, [q, l]) => s + l.monthMen * WAGES[q], 0); };
const takeoverPrice = f => { const tpl = PROJECTS[facilityTemplate(f.type)];
  const c = stoneOfFacility(f);
  return (specCost(stoneSpec(tpl, c)) + levelsCostOf(f, f.level || 1, c) + (f.ext || 0) * specCost(stoneSpec(tpl.extensionSpec, c))) * FRICHE.takeoverShare; };
// Chaque mois : une friche sans repreneur se dégrade ; au bout de quelques mois, elle tombe en ruine et la case se libère
function frichesMonth() {
  for (const f of friches()) {
    if (state.day - f.ruin.since < FRICHE.decayMonths * 30.44) continue;
    endFriche(f); // démonté : ses matériaux remboursent ce qui peut l'être
    removeFacility(f);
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
  state.debt.reserve += price; poolEarn('recovered', price); // payé aux créanciers de la société
  const name = f.ruin.firmName;
  f.ruin = null; delete f.firm; f.wanted = { ...def.start };
  f.bookTakeover = { cost: price, day: state.day }; // comptes annuels : le prix payé par le Trésor, apporté à l'entreprise
  const ent = enterpriseFor(f.type);
  stateBrings(f.type, capital + price, true); ent.cash += capital; txn(ent, 'recap', capital, '', 0, 'Trésor'); ent.capital += capital; state.pendingCapital += capital;
  addLog(`Reprise de la friche de ${name} ${atCell(f)} par les ${ENTERPRISES[f.type].name} : ${fmt(price)} aux créanciers, ${fmt(capital)} de fonds de roulement.`);
  return null;
}
// Démolition : une petite équipe locale, payée par le Trésor ; la case est libre tout de suite
function demolish(f) {
  if (!f || !f.ruin) return 'Ce site n’est pas une friche.';
  if (FRICHE.demolishCost > spendableCapital()) return NO_CAPITAL;
  state.pendingOther += FRICHE.demolishCost;
  removeFacility(f);
  addLog(`Friche de ${f.ruin.firmName} ${atCell(f)} démolie (${fmt(FRICHE.demolishCost)}) : la case est libre.`);
  return null;
}

// Le dépôt d'un entrepôt démoli : ce que ses chantiers, camps et sites n'attendent pas part aux entrepôts les plus proches qui ont de la place
function evacuate(d, held) {
  for (const g of Object.keys(d.stock)) {
    if (GOODS[g].well) continue;
    let q = (d.stock[g] || 0) - (held[d.id + ':' + g] || 0) - sumQty(state.transports, o => o.from === d.id && o.good === g);
    const o = d.owner || 'snd', shared = ['snd', 'port', 'border'];
    for (const w of byDistanceFrom(d, warehouses().filter(x => (whOwner(x) === o || (shared.includes(o) && shared.includes(whOwner(x)))) && whAccepts(x, g, 'reserve')))) { // lot V4E : le stock d'un entrepôt démoli part chez le même propriétaire
      if (q < 1) break;
      const n = lotDown(g, Math.min(q, freeSpace(w) / GOODS[g].tons));
      if (n >= 1) { addTransport(g, n, d.id, w.id); q -= n; }
    }
  }
}
// Démolir un bâtiment : entrepôt, quai sauvage ou port (jamais le dernier), site public (une friche suit sa propre règle).
// Une équipe locale payée par le Trésor (DEMOLITION.cost), tout de suite. Un entrepôt démoli laisse son stock sur place : la
// logistique le reprend quand on en a besoin ailleurs ; ses charrettes rejoignent l'entrepôt le plus proche ; les navires
// attendus à un port démoli vont au port d'arrivée (s'il l'était, ce rôle passe à un autre port). Un site démoli rend sa terre et ses ouvriers.
function demolishBuilding(kind, id, force = false) {
  if (kind === 'site') {
    const f = facilityById(id);
    if (!f) return 'Ce site n’existe plus.';
    if (f.ruin) return demolish(f);
    if (f.firm) return 'Ce site appartient à une société privée : elle seule peut le fermer.';
    if (state.projects.some(p => p.facilityId === f.id && p.status !== 'done')) return 'Un agrandissement est en cours sur ce site.';
    if (DEMOLITION.cost > spendableCapital()) return NO_CAPITAL;
    if (!force) { const r = siteResult(f), no = r && r.net + r.amort > 0 && voiceBlocks(entKeyOf(f), { kind: 'close', id: f.id }); if (no) return no; } // une société mixte : ses actionnaires défendent un site qui rapporte
    state.pendingOther += DEMOLITION.cost;
    const name = facilityName(f);
    removeFacility(f);
    addLog(`${name} démoli (${fmt(DEMOLITION.cost)}) : la terre est libre, les ouvriers retournent au marché du travail ; le stock reste sur place jusqu’à ce que la logistique le reprenne.`);
    return null;
  }
  const d = depotById(id);
  if (!d || !d.warehouse) return 'Cet entrepôt n’existe plus.';
  if (isPortDepot(d) && allPorts().length <= 1) return 'Le dernier port ne se démolit pas : les navires ont besoin d’un point d’arrivée.';
  const growing = p => p.status !== 'done' && (p.warehouseId === d.id || (p.depotId === d.id && ((PROJECTS[p.type] || {}).effect || {}).quay));
  if (state.projects.some(growing)) return 'Un agrandissement est en cours sur ce bâtiment.';
  if (DEMOLITION.cost > spendableCapital()) return NO_CAPITAL;
  state.pendingOther += DEMOLITION.cost;
  const name = d.name, P = portAt(d);
  d.owner = whOwner(d); // le propriétaire de ce qui reste dans le dépôt (lot V4E)
  if (P) {
    if (P === state.port) reassignLanding(P); // son rôle de port d'arrivée passe à un autre port
    state.extraPorts = state.extraPorts.filter(x => x !== P);
    for (const sh of state.ships) if (sh.portId === d.id) sh.portId = state.port.depotId;
  }
  const to = byDistanceFrom(d, warehouses().filter(w => w !== d))[0];
  if (to) to.carts = (to.carts || 0) + (d.carts || 0);
  d.carts = 0; d.warehouse = false; d.reserve = {}; delete d.level; delete d.annexes;
  d.name = `Dépôt ${dePlace(cellOf(d))} (${P ? 'port' : 'entrepôt'} démoli)`;
  d.demolished = true; // chaque semaine, ce dont ses chantiers et sites n'ont pas besoin part aux entrepôts voisins (evacuate)
  addLog(`${name} démoli (${fmt(DEMOLITION.cost)})${to ? ` : ses charrettes rejoignent ${to.name}` : ''}${P ? `, les navires attendus vont à ${portDepot().name}` : ''} ; son stock (${fmt(stockTons(d))} t) part aux entrepôts voisins à mesure qu’ils ont de la place, sauf ce qu’attendent les chantiers et les sites de la case.`);
  return null;
}
// Une société à court de trésorerie emprunte encore à l'épargne ; si l'épargne est vide, ses ouvriers ne sont plus payés
function firmsOverdraft() {
  for (const x of state.firms.filter(f => !f.closed)) {
    if (x.cash >= 0) continue;
    const need = -x.cash;
    const lent = Math.min(need, poolFree());
    state.debt.reserve -= lent;
    x.loan += lent;
    x.cash += lent; txn(x, 'loan', lent, '', 0, 'Épargne populaire');
    x.repaid = false;
    refreshLoanPayment(x);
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
// Volume mensuel le plus haut que les contrats d'export d'un bien exigeront d'ici l'horizon d'investissement privé
// (préavis, montée en charge et fin compris) : c'est ce que l'investisseur doit anticiper, pas ce qui est exigé ce mois-ci
function exportPeakAhead(g, months = PRIVATE.lookAheadMonths) {
  let s = 0;
  for (const c of state.contracts || []) if (c.good === g) {
    let peak = 0;
    for (let k = 0; k <= months; k++) { const d = state.day + k * 30.44; if (d < c.endDay) peak = Math.max(peak, requiredVolume(c, d)); }
    s += peak;
  }
  return s;
}
// Stock commercial du pays : entrepôts et boutiques des commerçants = ce que les ménages peuvent atteindre
// (les réserves de l'État ne sont pas distinguées dans les entrepôts : approximation par le stock libre)
function commercialStock(g) {
  return sndWarehouses().reduce((t, w) => t + freeStock(w, g), 0) + sellersOf(g).reduce((t, e) => t + sellerOnHand(e, g), 0) + (state.merchants || []).reduce((t, x) => t + Math.max(0, x.stock[g] || 0), 0);
}
// Demande des ménages non servie sur les marchés (suivi des échanges, lot R2), par mois et en valeur
const marketUnmetUnits = (g, weeks = 4) => Object.values(state.markets || {}).reduce((t, m) => t + marketPeriod(m, g, 'unmet', weeks), 0);
const marketUnmetMonthlyValue = (g, weeks = 4) => marketUnmetUnits(g, weeks) * WEEKS_PER_MONTH / Math.max(1, weeks) * marketRetail(g);
// Chaque signal dit une demande non servie, par mois, en valeur ; le plus fort retenu par filière : une même demande ne compte jamais deux fois
// Lot R10, partie 7 : chaque signal est lu dans la perspective du bien (goodOutlook) ; ses composantes sont gardées une à une (privateSignalParts) pour la page
// « Signaux d'investissement ». Le signal d'une filière reste la plus forte de ses composantes, moins ce que produiront les sites en chantier ou demandés ;
// une composante de plus vient de la perspective : le manque entre ce que le pays peut produire (capacité installée) et la demande attendue, moins les invendus.
// Les matières qu'un atelier peut faire venir de l'étranger : on peut coudre du tissu importé (chaînes de l'auteur, 16 décembre 2026)
const IMPORT_INPUTS = ['cotton', 'cloth', 'leather', 'iron', 'salt'];
function privateSignalParts() {
  const m = WEEKS_PER_MONTH, parts = {};
  const h = state.hh;
  // Demande non servie : importations et manques des ateliers (marché intérieur), plus la demande d'exportation non servie ;
  // moins les invendus des producteurs du pays. L'huile de palme suit la règle commune.
  const unserved = (o, domestic) => {
    const g = o.g, ex = o.exportUnmet, unsold = o.stock;
    const total = domestic + ex.q, net = Math.max(0, total - unsold);
    return total > 1e-9 ? net * (domestic * marketPrice(g) + ex.v) / total : 0;
  };
  const capGap = o => Math.max(0, o.expected - (o.cap - o.indep) - o.stock) * marketPrice(o.g); // le manque de capacité face à la demande attendue, par mois, en valeur
  { const o = goodOutlook('food'); parts.farm = { manque: unserved(o, h ? qOf('food', h.supply.importT) * m : 0), vivres: o.foodForecast, marché: o.marketUnmet, capacité: capGap(o) }; }
  for (const type of PRIVATE_TYPE_LIST.filter(t => t !== 'farm')) {
    const g = FACILITIES[type].output, o = goodOutlook(g), P = parts[type] = {};
    P.manque = unserved(o, (GOODS[g].exportOnly ? 0 : state.trade.imports[g] || 0) + (((state.lastWk || {}).short || {})[g] || 0) * m);
    P.marché = o.marketUnmet;
    const cd = o.construction; // matériaux de construction : le manque projeté sur l'année qui vient (moins les invendus), par mois
    if (cd) P.construction = Math.max(0, cd.total - cd.cap - o.stock) / 12 * marketPrice(g);
    if (['fish', 'saltFish', 'meat', 'milk', 'dairy', 'palmOil'].includes(g)) P.vivres = o.foodForecast;
    // Contrats d'export à venir : le plus haut volume exigé d'ici l'horizon, moins la capacité déjà en place
    const peak = o.exportPeak;
    if (peak > 1e-9) P.pic = Math.max(0, peak + (cd ? cd.demand / 12 : 0) - capYear(g) / 12 - o.stock / 12) * marketPrice(g);
    P.capacité = capGap(o);
  }
  // Une cimenterie n'a pas de clients tant qu'elle n'existe pas : sa demande est la chaux qu'elle remplacerait (26 décembre 2026)
  if (parts.cementWorks && !state.cement && techDone('limeCement')) { const L = goodOutlook('lime').construction; if (L) parts.cementWorks.construction = Math.max(parts.cementWorks.construction || 0, L.total / 12 * MORTAR.cement * marketPrice('cement')); }
  const agencyAsk = agencyNext();
  // Moins ce que produiront les sites en chantier (publics ou privés) ou déjà demandés : on n'investit pas deux fois sur la même demande
  for (const t of PRIVATE_TYPE_LIST) {
    const def = FACILITIES[t];
    const building = state.projects.filter(p => (p.status === 'active' || inTender(p)) && (p.type === facilityTemplate(t) || (p.type === 'expand' && (facilityById(p.facilityId) || {}).type === t))).length;
    const queued = (state.privateFinanceQueue || []).filter(q => q.type === t).length; // dossier déposé, pas encore décidé
    const perSite = siteOutputMonth(def);
    const P = parts[t] = parts[t] || {};
    P.chantiers = (building + queued + agencyAsk.filter(it => it.type === facilityTemplate(t)).length) * perSite * marketPrice(def.output); // à retrancher, avec ce qu'un programme a déjà signé
    // Un atelier sans intrant produit sur place ne trouve pas d'investisseur
    P.sansIntrant = Object.entries(inputsOf(def)).some(([g, per]) => !IMPORT_INPUTS.includes(g) && Math.max(localOutput(g) * m, ['limestone', 'clay'].includes(g) ? capYear(g) / 12 : 0) < perSite * per); // une carrière sans client a peu d'ouvriers : ce qu'elle peut sortir compte, pas ce qu'elle sort
  }
  // Ni briqueterie sans argile, ni argilière sans briqueterie : quand l'atelier attend sa matière, la carrière qui la donnerait reçoit sa demande (26 décembre 2026)
  for (const up of ['quarry', 'clayPit']) if (parts[up]) {
    const g = FACILITIES[up].output; let v = 0;
    for (const t of PRIVATE_TYPE_LIST) { const def = FACILITIES[t], per = inputsOf(def)[g], P = parts[t]; if (!per || !P.sansIntrant || localOutput(g) * m >= siteOutputMonth(def) * per || (def.needsTech && !techDone(def.needsTech))) continue;
      const want = Math.max(0, ...['manque', 'marché', 'construction', 'capacité'].map(k => P[k] || 0)); if (want - P.chantiers >= PRIVATE.minSignal) v += Math.max(per * siteOutputMonth(def), localOutput(g) * m) * marketPrice(g); }
    if (v > 0) parts[up].aval = v;
  }
  return parts;
}
function privateSignals(parts = privateSignalParts()) {
  const sig = {};
  for (const t in parts) {
    const P = parts[t], best = Math.max(0, ...['manque', 'vivres', 'marché', 'construction', 'pic', 'capacité', 'aval'].map(k => P[k] || 0));
    sig[t] = P.sansIntrant ? 0 : Math.max(0, best - P.chantiers);
  }
  return sig;
}
// Mines et carrières : propriété du sous-sol (choix fondateur de l'Économie). Tous les sites sont ouverts au privé ; le sous-sol
// retire les mines (domaine de l'État), ou le seul fer (mixte : le fer est réservé à l'État ; concessions : tout est ouvert)
const MINING_TYPES = ['quarry', 'clayPit', 'ironMine', 'coalMine'];
const privateTypes = () => { const m = fxS('privateMining', 'mixed'); return PRIVATE_TYPE_LIST.filter(t => (m === 'all' || (m === 'none' ? !MINING_TYPES.includes(t) : t !== 'ironMine')) && !(FACILITIES[t].needsTech && !techDone(FACILITIES[t].needsTech))); };
// Chaque mois : jusqu'à PRIVATE.decisionsPerMonth dossiers, chacun sur le meilleur signal pas déjà pris
function privateInvest() {
  ensurePrivateFinanceState();
  if (state.privateFinanceQueue.some(q => q.waits)) return; // un dossier attend déjà sous le plafond de déblocage : on n'en dépose pas d'autres
  const slots = () => PRIVATE.maxProjects - privateProjects().length - state.privateFinanceQueue.length;
  const parts0 = privateSignalParts(), sig = privateSignals(parts0), sure = justiceConfidence() * natMood() * (state.smallFear > state.day ? 0.9 : 1);
  for (const t in sig) sig[t] *= sure; // un contrat qui ne se défend pas vaut moins
  for (const t in sig) if (sig[t] >= PRIVATE.minSignal && callTheme(t)) sig[t] *= PATRONS.ep.themeBoost; // un projet qui répond à l'appel de l'Épargne passe devant
  for (const t in sig) if (incentAny(t)) sig[t] = Math.max(sig[t] * INCENT.signal, parts0[t].sansIntrant ? 0 : incentDemand(t)); // un métier que l'État encourage
  let decisions = PRIVATE.decisionsPerMonth;
  // Une société rentable dont la demande attendue n'est pas servie voit venir : dès 80 % de ses ouvriers (PRIVATE.growFull), elle dépose un dossier d'agrandissement ; en dessous, elle embauche
  for (const x of state.firms.filter(f => !f.closed && f.facilityId && (f.lastProfit || 0) > 0 && f.loan < f.borrowed * 0.5)) {
    if (decisions <= 0) return;
    const f = facilityById(x.facilityId);
    if (!f || f.ruin || (f.level || 1) >= siteMaxLevel(f) || (sig[x.type] || 0) < PRIVATE.minSignal) continue;
    if (siteFill(f) < PRIVATE.growFull) {
      if (!Object.keys(FACILITIES[f.type].max).some(q => (f.wanted[q] || 0) < maxOf(f, q))) continue; // il ne lui manque que des bras
      for (const q in FACILITIES[f.type].max) f.wanted[q] = maxOf(f, q); // avant d'agrandir, elle embauche jusqu'au plafond de son site
      decisions--;
      continue;
    }
    if (slots() <= 0 || state.projects.some(p => p.facilityId === f.id && ['active', 'queued'].includes(p.status))) continue;
    if (!firmCanGrow(x, f)) continue;
    if (queuePrivateFinance({ kind: 'expansion', type: x.type, facilityId: f.id, firmId: x.id })) decisions--;
  }
  // Une friche du type demandé se reprend avant de bâtir du neuf (prix réduit)
  for (const t of privateTypes().filter(t => sig[t] >= PRIVATE.minSignal).sort((a, b) => sig[b] - sig[a])) {
    if (decisions <= 0 || slots() <= 0) return;
    const f = friches().find(x => x.type === t && !state.privateFinanceQueue.some(q => q.facilityId === x.id));
    if (f && newSiteViability(t, f, 0).ok && queuePrivateFinance({ kind: 'takeover', type: t, facilityId: f.id })) decisions--; // une reprise doit aussi tenir
  }
  const tried = new Set();
  const waiting = t => CONCESSION.types.includes(t) && !grantOffer(t) && !fxS('concessionAuto', false)
    && (state.dossiers.some(d => d.type === 'concession' && d.data.type === t) || ((state.concessionRefused || {})[t] || 0) > state.day);
  while (decisions > 0 && slots() > 0) {
    const type = privateTypes().filter(t => sig[t] >= PRIVATE.minSignal && !tried.has(t) && !waiting(t)).sort((a, b) => sig[b] - sig[a])
      .find(t => { const tpl = PROJECTS[facilityTemplate(t)], s = privateSite(tpl); if (siteError(tpl, s, offerSelf(t, s))) return false;
        const v = newSiteViability(t, s); if (!v.ok) { tried.add(t); state.privFin.notViable = (state.privFin.notViable || 0) + 1; } return v.ok; }); // filtre d'entrée
    if (!type) return;
    tried.add(type);
    decisions--;
    const tpl = PROJECTS[facilityTemplate(type)];
    const site = privateSite(tpl);
    { const g = MINE_ORE[type] && grantOffer(type); // des niveaux mis en concession par l'État : le premier intéressé les prend, sans dossier
      if (g) { g.status = 'start'; g.offered = true; g.day = state.day; const e = startPrivateSite(type, site, g); if (e) grantBack(g.id); else addLog(`Mines : un investisseur prend la concession de ${fmt(g.n)} niveaux ${dePlace(site)}.`); continue; } }
    // Palmeraie, pêcherie, forêt, et les mines : il faut l'accord explicite du ministère de tutelle (un dossier, que le joueur tranche)
    if (CONCESSION.types.includes(type) && !fxS('concessionAuto', false)) { // titres privés : la concession est accordée d'office
      const m = siteMinistry(type), N = MINE_ORE[type] ? grantAsk(type, site) : 0;
      state.dossiers.push({ id: state.nextId++, type: 'concession', ministry: m, day: state.day, until: 0,
        title: `Demande de concession : ${FACILITIES[type].name.toLowerCase()} ${atCell(site)}${N ? `, ${fmt(N)} niveaux` : ''}`,
        text: N ? `Un investisseur privé demande ${fmt(N)} niveaux du gisement ${dePlace(site)}, qui en porte ${fmt(depositSize(site).levels)} et garde ${tonsText(depositLeft(site))}. Il bâtirait sa mine avec l’argent de l’épargne privée.` : `Un investisseur privé demande à exploiter ${type === 'palm' ? 'la palmeraie naturelle' : type === 'fishery' ? 'le rivage et le poisson' : 'la forêt'} de la case ${cityName(site)}. Il emprunterait à l’épargne privée pour bâtir et embaucher lui-même.`,
        effect: N ? `Sa mine pourra grandir jusqu’à ${fmt(N)} niveaux, pendant ${fmt(GRANT.years)} ans. Il verse ${fmt(GRANT.royalty * 100)} % de ses ventes au Trésor. ${fmt(depositFree(site) - N)} niveaux restent à l’État.` : `Une ${FACILITIES[type].name.toLowerCase()} privée ${atCell(site)}, à côté des sites publics ; ${type === 'palm' ? 'les palmiers de la case sont partagés' : type === 'fishery' ? 'le stock de poisson de la case est partagé' : 'la forêt de la case recule plus vite'}.`,
        cost: 0, delay: 'chantier privé, sans file des Travaux publics', refusal: `L’investisseur attend ${fmt(CONCESSION.refusedWaitWeeks)} semaines avant de redemander.`,
        acceptLabel: 'Accorder la concession', refuseLabel: 'Refuser', noPenalty: true, groups: {}, data: { type, x: site.x, y: site.y, n: N } });
      addLog(`${bureauName(m)} : un investisseur demande une concession (${FACILITIES[type].name.toLowerCase()} ${atCell(site)}).`);
      continue;
    }
    startPrivateSite(type, site, MINE_ORE[type] ? grantNew(type, site, grantAsk(type, site)) : null);
  }
}
// Un investisseur privé dépose son dossier de site neuf : l'épargne privée décide un mois plus tard (processPrivateFinanceQueue)
const offerSelf = (t, c) => { const g = MINE_ORE[t] && grantOffer(t); return g && g.x === c.x && g.y === c.y ? { grant: g.id } : null; };
function startPrivateSite(type, site, g = null, jv = null) {
  const tpl = PROJECTS[facilityTemplate(type)], e = siteError(tpl, site, g ? { grant: g.id } : null);
  if (e) return e;
  return queuePrivateFinance({ kind: 'new', type, x: site.x, y: site.y, ...(g ? { grant: g.id } : {}), ...(jv ? { jv } : {}) }) ? null : 'Un dossier de financement semblable est déjà en attente.';
}
// Le site d'un investisseur : la case valide la plus proche d'un entrepôt, hors des cases déjà visées par un dossier
function privateSite(tpl) {
  { const t = (tpl.effect || {}).facility, g = MINE_ORE[t] && grantOffer(t); if (g) return cellAt(g.x, g.y); }
  const asked = state.privateFinanceQueue || [], def = FACILITIES[(tpl.effect || {}).facility], fresh = def ? Object.keys(inputsOf(def)).filter(g => GOODS[g].perishable) : [];
  // Un atelier qui travaille un périssable (lait, noix de palme) se pose au plus près de ceux qui le produisent ; les autres, au plus près d'un entrepôt
  const near = fresh.length ? state.facilities.filter(f => !f.ruin && siteGoods(f).some(g => fresh.includes(g))) : [], ws = near.length ? near : warehouses();
  // Parmi les cases où il a sa place et où il gagnerait sa vie, il va là où le plus de gens cherchent du travail (24 décembre 2026) ; à égalité, au plus près
  const type = (tpl.effect || {}).facility, L = state.cells.filter(c => isLandCell(c) && !siteError(tpl, c) && !asked.some(q => q.x === c.x && q.y === c.y))
    .map(c => ({ c, d: Math.min(...ws.map(w => cartDays(cellOf(w), c))), idle: def ? idleNear(c) : 0 })).sort((a, b) => (near.length ? 0 : b.idle - a.idle) || a.d - b.d);
  return ((def && L.find(x => newSiteViability(type, x.c).ok)) || L.sort((a, b) => a.d - b.d)[0] || { c: homeCell() }).c;
}

// ================= Les Ateliers et Chantiers (12 décembre 2026) =================
// Trois conglomérats privés, au port, sur commande : le marché des commandes publiques (ministère de l'Industrie). Un client publie
// une commande (produit, quantité, délai) ; chaque Atelier répond prix et date d'après son carnet ; le client retient le moins cher
// qui tient le délai, sinon le plus rapide. Acomptes 30 / 30 / 40 ; 2 % par semaine de retard, payés au client.
const ateliers = () => state.ateliers || [];
// Ce que fabrique un Atelier : un produit de la liste (chaland, wagon, carrosse), ou la machine d'une amélioration ('m:' + code, grille des machines)
const prodDef = k => { if (k && k.startsWith('m:')) { const m = machineOf(k.slice(2)); return m && { name: m.name, materials: m.materials, Q: m.Q, N: m.N, piece: m.piece, bySea: m.bySea, tech: k.slice(2) }; } return ATELIERS.products[k]; };
function ateliersInit() {
  if (state.ateliers) return;
  const port = portDepot();
  state.ateliers = ATELIERS.founders.map(F => ({ id: F.id, name: F.name, origin: F.origin, profile: F.profile, margin: F.margin, wage: F.wage, productivity: F.productivity,
    firmId: state.nextId++, week: emptyAccounts(), unsold: {}, mat: {}, sites: [], plants: [], stall: {}, stallMonths: {}, costMonths: {}, consMonth: {}, lostLoc: {}, cash: ATELIERS.capital, capital: ATELIERS.capital, level: 1, depotId: port && port.id, staffQ: ATELIERS.coreQ, staffN: 0, keptQ: ATELIERS.coreQ, keptN: 0, idleWeeks: 0, months: [], cum: { sales: 0, wages: 0, inputs: 0, penalties: 0 } }));
  state.orders = state.orders || [];
  const total = ATELIERS.capital * ATELIERS.founders.length;
  flow('goldIn', total); extIn('investment', total); // l'argent des fondateurs entre dans le pays
  addLog(`Trois Ateliers et Chantiers s'installent au port, chacun avec ${fmt(ATELIERS.capital)} venus de l'étranger : ${state.ateliers.map(a => `${a.name} (${a.origin})`).join(', ')}.`);
}
const hallQOf = a => a.local ? ATELIERS.local.levelQ : ATELIERS.levelQ, hallNOf = a => a.local ? ATELIERS.local.levelN : ATELIERS.levelN, levelsOf = a => a.local ? ATELIERS.local.maxLevel : ATELIERS.maxLevel;
const atelierCapQ = a => (a.level + (a.sites || []).reduce((t, s) => t + s.level, 0)) * hallQOf(a) * a.productivity * dirPace(a, 'shop'); // semaines de Q par semaine, tous ses Ateliers
// Un chaland se construit sur une cale au bord du fleuve : seul un conglomérat qui y a un Atelier peut répondre
const atelierRiver = a => { const d = depotById(a.depotId); return (d && (d.riverPort || cellAt(d.x, d.y).terrain === 'river')) || (a.sites || []).some(s => s.river); };
// Les limites d'un Atelier (13 décembre 2026, validées par l'auteur) : deux commandes en cours par hall ; une commande n'occupe jamais plus d'un hall ;
// une pièce de plus de 1,5 t demande un hall de niveau 3 au moins (sa grue et sa fonderie de pièces)
const atelierHalls = a => a.level + (a.sites || []).reduce((t, s) => t + s.level, 0);
const atelierBigHall = a => Math.max(a.level, ...(a.sites || []).map(s => s.level)) >= 3;
// Un atelier local fait d'abord le simple : charrues, outils de ferme, carrosses ; au troisième niveau, les treuils, les presses et les manèges
const ordDef = o => o.recipe ? { ...prodDef(o.product), ...o.recipe } : prodDef(o.product); // une commande signée avant la hausse du 27 décembre 2026 garde sa recette
const localMakes = (a, k) => k === 'carriage' || k.startsWith('m:') && (a.level >= ATELIERS.local.laterLevel ? ATELIERS.local.later : ATELIERS.local.first).includes((machineOf(k.slice(2)) || {}).cls);
const canMake = (a, k) => (!a.local || localMakes(a, k)) && (k !== 'barge' || atelierRiver(a)) && !(prodDef(k) && prodDef(k).piece > 1.5 && !prodDef(k).bySea && !atelierBigHall(a)); // un bateau se construit sur la plage, pas dans un hall
const prodLabel = (k, n) => k && k.startsWith('m:') ? `${fmtP(n)} × ${prodDef(k).name}` : `${fmtP(n)} ${prodDef(k).name}${n > 1 ? 's' : ''}`;
// L'acheteur d'un Atelier à la bourse (13 décembre 2026, décision de l'auteur) : il achète lui-même ses matières ; en face, les producteurs du pays,
// ou la Société de distribution, qui importe ce qui manque. Un « site » à numéro négatif à son dépôt ; ce qu'il a payé (ou reçu de ses usines) y attend
function atelierSite(a) {
  const C = centralState();
  if (!a.siteId) a.siteId = -70000000 - Math.max(0, ateliers().indexOf(a));
  let z = C.sites.find(s => s.id === a.siteId);
  const d = depotById(a.depotId) || portDepot();
  if (!z) { z = { id: a.siteId, kind: 'atelier', atelier: a.id, firm: a.firmId, name: a.name, depotId: d.id, x: d.x, y: d.y, paid: {}, paidCost: {}, out: {}, specs: [], bids: {} }; C.sites.push(z); }
  return z;
}
// Ce qu'une matière lui coûte : le dernier prix payé, rendu chez lui (sinon le prix du marché)
// Le coût de revient d'une usine (ses salaires de départ et ses intrants au prix du marché, par unité)
const plantUnitCost = f => { const def = FACILITIES[f.type], out = siteOutputMonth(def, def.start); return Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0) / Math.max(1e-9, out) + Object.entries(inputsOf(def)).reduce((t, [g, per]) => t + per * marketPrice(g), 0); };
// Ce qu'une matière lui coûte : ses propres usines d'abord, à leur coût (+ 5 % chez Bahari, dont chaque filiale doit vivre seule) ; sinon le dernier prix payé rendu, ou le prix du marché
const atelierMatPrice = (a, g) => { const own = (a.plants || []).map(facilityById).find(f => f && !f.ruin && FACILITIES[f.type].output === g); return own ? plantUnitCost(own) * (1 + (ATELIERS.internalMargin[a.profile] || 0)) : (atelierSite(a).lastPaid || {})[g] || marketPrice(g); };
// Le prix d'une unité : ses matières, son travail, et ses salaires fixes (ouvriers gardés sans travail) : a.overhead, la part de salaires payés
// au-delà du travail fait, mesurée chaque mois (13 décembre 2026 : un Atelier qui ne vit pas à ce prix monte ses prix)
const atelierUnitCost = (a, k) => { const P = prodDef(k); return Object.entries(P.materials).reduce((t, [g, q]) => t + q * atelierMatPrice(a, g), 0) + (P.Q * WAGES.Q + P.N * WAGES.N) * a.wage / WEEKS_PER_MONTH / a.productivity * (1 + (a.overhead || 0)); };
// La marge d'un Atelier : celle de son profil ; Bahari la monte de 10 points par mois de carnet au-delà du premier (la rareté se paie)
const atelierMargin = a => a.margin + (a.profile === 'margin' ? ATELIERS.scarcityMargin * Math.max(0, atelierBacklogWeeks(a) / WEEKS_PER_MONTH - 1) : 0);
// Les heures supplémentaires d'Irin : +25 % de capacité quand son carnet dépasse 3 mois
const atelierOvertime = a => a.profile === 'productivity' && atelierBacklogWeeks(a) > ATELIERS.overtime.weeks ? ATELIERS.overtime.share : 0;
// Le devis des Ateliers pour une commande (sans la passer) : le moins cher qui tient le délai, sinon le plus rapide ; null si personne ne répond
function atelierQuote(product, qty, wantWeeks = 8) {
  const able = ateliers().filter(a => canMake(a, product) && atelierBacklogWeeks(a) <= ATELIERS.maxBacklogWeeks);
  if (!able.length) return null;
  const bids = able.map(a => ({ a, price: qty * atelierUnitCost(a, product) * (1 + atelierMargin(a)), due: state.day + Math.ceil(atelierMatWait(a, product) + atelierBacklogWeeks(a) + qty * prodDef(product).Q / (a.local ? atelierCapQ(a) : Math.min(atelierCapQ(a), ATELIERS.levelQ * a.productivity)) + (a.slip || 0)) * 7 }));
  return bids.filter(b => b.due <= state.day + wantWeeks * 7).sort((x, y) => x.price - y.price)[0] || bids.sort((x, y) => x.due - y.due)[0];
}
// Le devis de toutes les machines d'un chantier : le prix total et la dernière date de livraison (null si une machine ne trouve personne)
function projectMachineQuote(p) {
  let price = 0, due = state.day, who = new Set();
  for (const [k, n] of Object.entries(projectMachines(p))) {
    const left = n - (state.orders || []).filter(o => o.client === 'proj:' + p.id && o.product === 'm:' + k).reduce((t, o) => t + (o.status === 'open' ? o.qty : o.done), 0);
    if (left < 1) continue;
    const q = atelierQuote('m:' + k, left); if (!q) return null;
    price += q.price; due = Math.max(due, q.due); who.add(q.a.name);
  }
  return { price, due, who: [...who] };
}
// L'ordre public de priorité (ministère de l'Industrie) : une commande de la classe choisie passe d'abord
function orderPriorityRank(o) {
  if (state.atelierPriority && state.day >= (state.atelierUntil || 0)) { state.atelierPriority = 0; addLog('Ateliers : l’ordre de priorité a pris fin, chaque commande reprend son rang.'); }
  const k = state.atelierPriority || 0;
  if (!k) return 0;
  const p = orderProject(o.client), ty = p && (p.facilityId ? (facilityById(p.facilityId) || {}).type : PROJECTS[p.type] && PROJECTS[p.type].effect && PROJECTS[p.type].effect.facility);
  const hit = k === 1 ? !!(p && !p.private && !p.district) : k === 2 ? !!(ty && FOOD_SITES.includes(ty)) : ['stf', 'snt'].includes(o.client) || /^(rail|boat):/.test(String(o.client));
  return hit ? 0 : 1;
}
const orderQueue = a => state.orders.filter(x => x.atelier === a.id && x.status === 'open').sort((x, y) => orderPriorityRank(x) - orderPriorityRank(y) || x.dueDay - y.dueDay);
// Les semaines d'attente des matières d'une première unité : déjà là, 2 semaines si le pays en produit ou si la Société en a, sinon le délai de l'importation
function atelierMatWait(a, k) {
  const z = atelierSite(a), d = depotById(z.depotId) || portDepot();
  let w = 0;
  for (const [g, q] of Object.entries(prodDef(k).materials)) {
    if ((z.paid[g] || 0) >= q - 1e-9) continue;
    const local = state.facilities.some(f => !f.ruin && siteGoods(f).includes(g)) || (state.snd && (state.snd.stock[g] || 0) >= q);
    const rt = !local && bestRoute(g, d);
    w = Math.max(w, local ? 2 : (rt ? orderedLeadWeeks(rt.route) : LOGISTICS.importLeadWeeks) + 1);
  }
  return w;
}
const atelierBacklogWeeks = a => state.orders.filter(o => o.atelier === a.id && o.status === 'open').reduce((t, o) => t + (o.qty - o.done) * ordDef(o).Q, 0) / Math.max(1e-9, atelierCapQ(a));
const orderClient = c => c === 'stf' ? state.stf : c && c.startsWith && c.startsWith('boat:') ? transportOwner(c) : c === 'snt' ? state.snt : c === 'snd' ? state.snd : c && c.startsWith('rail:') ? railLines().find(L => 'rail:' + L.id === c) : null;
// Un chantier est client par son propriétaire (État, district, société, entreprise publique) : il paie comme ses matériaux (payProject)
const orderProject = c => c && c.startsWith && c.startsWith('proj:') ? projectById(+c.slice(5)) : null;
function clientPay(c, v) { const p = orderProject(c); if (p) { payProject(p, v); siteSpent(p, v); return; } const C = orderClient(c); if (C) { C.cash -= v; plAdd(C, 'capex', v); } }
function clientReceive(c, v) { const p = orderProject(c); if (p) { refundProject(p, v); return; } const C = orderClient(c); if (C) { C.cash += v; plAdd(C, 'penaltiesIn', v); } }
const orderClientName = c => orderProject(c) ? 'Chantier ' + orderProject(c).name : c === 'stf' ? RIVER.name : c === 'snt' ? NATIONAL_TRANSPORT.name : c === 'snd' ? DISTRIBUTION.name : (orderClient(c) || {}).name || c;
// Une commande publique : l'appel d'offres, le choix, le premier acompte
function placeOrder(client, product, qty, wantWeeks) {
  ateliersInit();
  const C = orderClient(client), Pj = orderProject(client);
  if ((!C && !Pj) || !(qty >= 1)) return null;
  const only = Pj && Pj.btp && Pj.btpMaker ? ateliers().find(a => a.id === Pj.btpMaker) : null, self = only && (only.id === Pj.btp || only.ei && only.ei === Pj.btp); // un marché d'équipement ou clé en main : son atelier est déjà choisi, et sa marge déjà dans le prix du marché
  const able = only ? [only] : ateliers().filter(a => canMake(a, product) && atelierBacklogWeeks(a) <= ATELIERS.maxBacklogWeeks); // carnet de plus de 6 mois : il ne répond plus
  { const L = able.filter(a => !((a.missed || {})[client] > state.day)); if (L.length) able.splice(0, able.length, ...L); } // celui qui a perdu ce marché ne le reprend pas
  for (const a of ateliers()) if (!canMake(a, product)) a.lostLoc[product] = (a.lostLoc[product] || 0) + 1; // un marché perdu faute d'être au bon endroit
  if (!able.length) return null;
  // La date promise (13 décembre 2026) : l'attente des matières, le carnet devant elle, le travail sur un seul hall, et le retard moyen de ses
  // dernières livraisons (a.slip, appris : un Atelier qui promet trop tôt allonge ses dates)
  // Un atelier local ne prend que ce qu'il peut finir en trois mois : le client lui confie une part, et le reste part à un autre la semaine suivante
  const partOf = a => a.local && !only ? clamp(Math.floor(ATELIERS.local.maxOrderWeeks * atelierCapQ(a) / Math.max(0.1, prodDef(product).Q)), 1, qty) : qty;
  const bids = able.map(a => { const n = partOf(a); return { a, n, price: n * atelierUnitCost(a, product) * (self ? 1 : 1 + atelierMargin(a)), due: state.day + Math.ceil(atelierMatWait(a, product) + atelierBacklogWeeks(a) + n * prodDef(product).Q / (a.local ? atelierCapQ(a) : Math.min(atelierCapQ(a), ATELIERS.levelQ * a.productivity)) + (a.slip || 0)) * 7 }; });
  const inTime = bids.filter(b => b.due <= state.day + wantWeeks * 7).sort((x, y) => x.price / x.n - y.price / y.n);
  const win = inTime[0] || bids.sort((x, y) => x.due - y.due)[0];
  qty = win.n;
  const dep = win.price * ATELIERS.deposit[0];
  if (C && C.cash < dep) return null;
  clientPay(client, dep); win.a.cash += dep; txn(win.a, 'sale', dep, '', 0, 'commande');
  const P0 = prodDef(product), mat0 = Object.entries(P0.materials).reduce((t, [g, q]) => t + q * atelierMatPrice(win.a, g), 0);
  const o = { id: state.nextId++, client, product, qty, done: 0, price: win.price, paid: dep, dueDay: win.due, atelier: win.a.id, day: state.day, status: 'open', lateWeeks: 0, idx0: mat0, matShare: mat0 / Math.max(1e-9, atelierUnitCost(win.a, product)),
    bids: bids.map(b => ({ a: b.a.id, price: b.price, due: b.due })) };
  state.orders.push(o);
  addLog(`Commande publique : ${orderClientName(client)} commande ${prodLabel(product, qty)} à ${win.a.name} (${fmt(win.price)}, livraison le ${shortDate(win.due)}).`);
  return o;
}
// Une commande retirée : ce qui est livré reste, l'acompte du reste revient au client, qui commande de nouveau
function orderCancel(o, a) { const left = Math.min(Math.max(0, a.cash - btpHeld(a)), Math.max(0, o.paid - o.price * o.done / o.qty)); if (left > 0) { a.cash -= left; txn(a, 'sale', -left, '', 0, 'rendu à un client'); clientReceive(o.client, left); } o.status = 'cancelled'; o.doneDay = state.day; }
const ownOrder = (o, a) => { const p = orderProject(o.client); return !!(p && p.btp && (p.btp === a.id || a.ei && p.btp === a.ei)); }; // il travaille pour son propre marché : le retard se paie au client du marché
function orderDrop(o, a) {
  orderCancel(o, a); (a.missed = a.missed || {})[o.client] = state.day + 365; const p = orderProject(o.client); if (p && p.btpMaker === a.id) delete p.btpMaker;
  addLog(`${a.name} perd un marché : ${fmtP(o.qty - o.done)} × ${prodDef(o.product).name}, trop en retard. La commande est relancée chez un autre atelier.`);
}
function deliverUnit(o) {
  const C = orderClient(o.client);
  if (o.product === 'barge' && C) C.barges = (C.barges || 0) + 1;
  else if (o.product === 'wagon' && C) C.wagons = (C.wagons || 0) + 1;
  else if (o.product === 'carriage' && C) C.carriages = (C.carriages || 0) + 1; // au parc de la Société des charrettes
  else if ((o.product.startsWith('m:') || o.product === 'machines') && orderProject(o.client)) {
    const p = orderProject(o.client), a = ateliers().find(x => x.id === o.atelier), from = depotById(a && a.depotId) || portDepot(), to = depotById(p.depotId);
    const z = chantierSiteOf(p);
    if (z) { sitePaid(z).machines = (sitePaid(z).machines || 0) + 1; sitePaidCost(z).machines = (sitePaidCost(z).machines || 0) + o.price / o.qty; }
    // Le transport d'une machine : la pièce lourde occupe une charrette entière (indivisible), le reste compte 1,5 fois son poids
    const M = machineOf(o.product.startsWith('m:') ? o.product.slice(2) : ''), load = to ? Math.min(cellHeavyCap(cellAt(to.x, to.y)), CART_SURFACE.paved.load) : CART_SURFACE.track.load;
    const tonsEach = M ? Math.max(M.piece, load) + 1.5 * Math.max(0, M.weight - M.piece) : GOODS.machines.tons;
    const same = to && state.transports.find(t => t.good === 'machines' && t.from === from.id && t.to === to.id && t.project === p.id && t.atelierPays === (a && a.id) && t.tonsEach === tonsEach);
    if (to && to.id !== from.id) { if (same) { same.qty += 1; same.total += 1; } else state.transports.push({ id: state.nextId++, good: 'machines', qty: 1, total: 1, from: from.id, to: to.id, project: p.id, facility: null, siteTo: z ? z.id : null, atelierPays: a && a.id, tonsEach, blocked: null }); from.stock.machines = (from.stock.machines || 0) + 1; }
    else if (to) to.stock.machines = (to.stock.machines || 0) + 1;
  }
  else if (o.product === 'machines') { const d = depotById((ateliers().find(a => a.id === o.atelier) || {}).depotId) || portDepot(); d.stock.machines = (d.stock.machines || 0) + 1; sndReceive('machines', 1, o.price / o.qty); } // à la Société, qui les vend aux chantiers
}
// Chaque semaine : chaque Atelier sert son carnet par date de livraison, achète ses matières, paie ses ouvriers selon son profil
// Le parc à charrettes d'un Atelier (13 décembre 2026) : il achète lui-même ses carrosses et ses bœufs à la bourse, les dresse 8 semaines,
// et vend les charrettes dressées à la Société des charrettes (au coût de leurs carrosses, de leurs bœufs et du personnel, plus sa marge)
const atelierPark = a => (state.cartParks || []).find(k => k.owner === 'atelier' && k.atelierId === a.id) || null;
const parkCrewMonth = () => CART_PARK.crew.Q * WAGES.Q + CART_PARK.crew.N * WAGES.N;
const parkCrewPerCart = () => parkCrewMonth() * CART_REAL.trainWeeks / WEEKS_PER_MONTH / CART_PARK.slots; // le personnel d'un dressage, par charrette
const parkCartPrice = (a, k) => (k.ready > 1e-9 ? k.readyCost / k.ready : marketPrice('carriage') + CART_REAL.oxPerCart * marketPrice('cattle') + parkCrewPerCart()) * (1 + atelierMargin(a));
function atelierParkWeek(a, z, cash) {
  const k = atelierPark(a), d = depotById(a.depotId) || portDepot();
  if (!k) { atelierParkEntry(a); return; }
  const pay = parkCrewMonth() / WEEKS_PER_MONTH; a.cash -= pay; txn(a, 'wages', -pay, '', 0, 'parc de l’Agence'); a.cum.wages += pay; toHH('wages', pay); // son personnel, chaque semaine
  k.training = (k.training || []).filter(b => { if (b.readyDay > state.day) return true; k.ready += b.n; k.readyCost += b.cost + b.n * parkCrewPerCart(); return false; });
  const inTrain = k.training.reduce((t, b) => t + b.n, 0), build = Math.max(0, CART_PARK.slots - inTrain - Math.ceil(k.ready - 1e-9));
  const has = g => ownedBy(z, g), take = (g, q) => { const h = Math.max(1e-9, has(g)), c = (z.paidCost[g] || 0) * Math.min(q, h) / h, u = siteUse(z, g, q); const dd = depotById(z.depotId); if (dd) dd.stock[g] = Math.max(0, (dd.stock[g] || 0) - u); return c; };
  const n = Math.min(build, Math.floor(has('carriage') + 1e-9), Math.floor(has('cattle') / CART_REAL.oxPerCart + 1e-9));
  if (n >= 1) { const cost = take('carriage', n) + take('cattle', n * CART_REAL.oxPerCart); gflow('carriage', 'private', n); gflow('cattle', 'private', n * CART_REAL.oxPerCart);
    k.training.push({ n, readyDay: state.day + CART_REAL.trainWeeks * 7, cost }); }
  // Ce qui manque pour remplir ses places, il le demande à la bourse, dans la limite de sa caisse
  const left = build - Math.max(0, n);
  for (const [g, q0] of [['carriage', left], ['cattle', left * CART_REAL.oxPerCart]]) {
    let q = Math.max(0, q0 - has(g) - contractIncoming(z, g)); const v = q * marketPrice(g); if (v > cash) q = Math.max(0, cash) / Math.max(1e-9, marketPrice(g)); cash -= q * marketPrice(g);
    if (q > 0.05) z.specs.push({ g, flowMonthly: q, T: q, kind: 'inputs' });
  }
}
// L'entrée : chaque mois, l'Atelier qui vendrait une charrette dressée moins cher que l'import bâtit un parc à son entrepôt, si la Société importe des charrettes
function atelierParkEntry(a) {
  if (a.parkBuilding || (a.parkTryDay !== undefined && state.day - a.parkTryDay < CART_PARK.retryDays) || !state.snt) return;
  a.parkTryDay = state.day;
  const imp = (state.snt.importLog || []).filter(x => x.day > state.day - CART_PARK.privateWindowDays).reduce((t, x) => t + x.n, 0);
  if (imp < CART_PARK.privateMinImports || ateliers().some(b => b !== a && (b.parkBuilding || atelierPark(b)))) return;
  const unit = importQuote('cart', CART_PARK.slots).cost / CART_PARK.slots, price = parkCartPrice(a, { ready: 0 });
  const tpl = PROJECTS.cartPark, cost = Object.entries(tpl.materials).reduce((t, [g, q]) => t + q * marketPrice(g), 0) + Object.entries(tpl.labor).reduce((t, [k, l]) => t + l.monthMen * WAGES[k], 0);
  if (price >= unit || a.cash < cost + CART_PARK.privateCashMonths * parkCrewMonth() + CART_PARK.slots * price) return;
  const d = depotById(a.depotId) || portDepot();
  const p = newProjectRecord({ type: 'cartPark', name: `${tpl.name} : ${a.name}`, ministry: tpl.ministry, x: d.x, y: d.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) });
  p.private = true; p.firmId = a.firmId;
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return; }
  a.parkBuilding = p.id;
  addLog(`${a.name} fait bâtir un parc à charrettes : la Société des charrettes en importe (${fmtP(imp)} en six mois) et il vendrait une charrette dressée ${fmt(price)} contre ${fmt(unit)} importée.`);
}
function ateliersWeek() {
  if (!state.ateliers && state.day >= 0) ateliersInit();
  for (const a of ateliers()) { if (!a.firmId) a.firmId = state.nextId++; for (const [k, v] of Object.entries({ week: emptyAccounts(), unsold: {}, mat: {}, sites: [], plants: [], stall: {}, stallMonths: {}, costMonths: {}, consMonth: {}, lostLoc: {} })) if (a[k] === undefined) a[k] = v; for (const k in emptyAccounts()) if (a.cum[k] === undefined) a.cum[k] = 0; } // parties antérieures
  // Ses matières (13 décembre 2026, décision de l'auteur) : de quoi tenir 4 semaines de travail de son carnet. Ses propres usines d'abord
  // (12 décembre 2026 : leur production lui revient au prix de revient, par le marché du transport) ; le reste, il l'achète lui-même à la bourse,
  // dans la limite de sa caisse ; ce que personne ne vend, la Société de distribution l'importe
  delete state.atelierWants;
  for (const a of ateliers()) {
    const z = atelierSite(a), d0 = depotById(a.depotId);
    if (d0 && z.depotId !== d0.id) { z.depotId = d0.id; z.x = d0.x; z.y = d0.y; }
    const need = {}; let room = atelierCapQ(a) * 4;
    for (const o of orderQueue(a)) { const P = ordDef(o), n = Math.max(0, Math.min(o.qty - o.done - (o.started ? 1 : 0), Math.floor(room / P.Q))); room -= n * P.Q; for (const [g, q] of Object.entries(P.materials)) need[g] = (need[g] || 0) + n * q; }
    a.needMonth = a.needMonth || {}; for (const [g, q] of Object.entries(need)) a.needMonth[g] = (a.needMonth[g] || 0) + q / 4; // ce que son carnet demande, semaine après semaine
    const onWay = g => sumQty(state.transports, t => t.atelierMat === a.id && t.good === g) + sumQty(state.inTransit, t => t.atelierMat === a.id && t.good === g);
    for (const id of a.plants || []) { const f = facilityById(id); if (!f || f.ruin) continue; const g = FACILITIES[f.type].output; if (!(need[g] > 0)) continue;
      const want = need[g] - (z.paid[g] || 0) - onWay(g) - contractIncoming(z, g), fd = depotById(f.depotId), O = siteOwn(f);
      const q = lotDown(g, Math.min(want, O[g] || 0, (fd && fd.stock[g]) || 0));
      if (!(q > 0) || !fd) continue;
      O[g] -= q; a.unsold[g] = Math.max(0, (a.unsold[g] || 0) - q);
      if (fd.id === z.depotId) z.paid[g] = (z.paid[g] || 0) + q;
      else state.transports.push({ id: state.nextId++, good: g, qty: q, total: q, from: fd.id, to: z.depotId, project: null, facility: null, atelierPays: a.id, atelierMat: a.id, blocked: null });
    }
    // Ses demandes à la bourse pour la semaine suivante : ce qui manque, dans la limite de sa caisse
    z.specs = [];
    let cash = Math.max(0, a.cash - btpHeld(a)); // l'argent versé pour ses chantiers ne paie pas ses machines
    for (const [g, q] of Object.entries(need)) {
      const miss = q - (z.paid[g] || 0) - onWay(g) - contractIncoming(z, g);
      if (!(miss > 1e-6) || GOODS[g].well) continue;
      const v = q * atelierMatPrice(a, g), k = v > 1e-9 ? Math.min(1, cash / v) : 1;
      cash -= v * k;
      if (q * k > 1e-6) z.specs.push({ g, flowMonthly: q * k, T: q * k * (1 - 1 / WEEKS_PER_MONTH), kind: 'inputs' });
    }
    if (!a.local) atelierParkWeek(a, z, cash);
  }
  for (const a of ateliers()) {
    const ot = atelierOvertime(a);
    let budget = atelierCapQ(a) * (1 + ot), usedQ = 0, usedN = 0;
    const hallQ = (a.local ? atelierCapQ(a) : ATELIERS.levelQ * a.productivity) * (1 + ot);
    for (const o of orderQueue(a).slice(0, 2 * atelierHalls(a))) {
      const P = ordDef(o); let orderQ = hallQ; // une commande n'occupe jamais plus d'un hall
      const z = atelierSite(a), hasA = g => Math.max(0, z.paid[g] || 0) + Math.max(0, z.out[g] || 0);
      // Une unité commencée avance chaque semaine (les grosses machines prennent plusieurs semaines) ; ses matières s'achètent au démarrage
      while (o.done < o.qty && budget > 1e-9 && orderQ > 1e-9) {
        if (!o.started) {
          if (!Object.entries(P.materials).every(([g, q]) => hasA(g) >= q - 1e-9)) break;
          o.started = true; o.work = 0;
          for (const [g, q] of Object.entries(P.materials)) { // payées à l'arrivée (bourse) ou venues de ses usines : elles sortent du dépôt
            const used = siteUse(z, g, q), d = depotById(z.depotId); if (d) d.stock[g] = Math.max(0, (d.stock[g] || 0) - used); gflow(g, 'private', used);
            a.consMonth[g] = (a.consMonth[g] || 0) + q;
          }
        }
        const w = Math.min(budget, orderQ, P.Q - o.work);
        o.work += w; budget -= w; orderQ -= w; usedQ += w; usedN += P.N * w / Math.max(1e-9, P.Q);
        if (o.work < P.Q - 1e-6) break;
        o.started = false; o.work = 0; o.done++; deliverUnit(o);
        // Clause de révision : une commande de plus de 3 mois suit le prix de ses matières (planches, fer, outils) à chaque versement
        const idx = Object.entries(P.materials).reduce((t, [g, q]) => t + q * marketPrice(g), 0), rev = o.dueDay - o.day > ATELIERS.indexAfterDays && o.idx0 > 0 ? 1 + (o.matShare || 0) * (idx / o.idx0 - 1) : 1;
        const pay = k => { const v = o.price * ATELIERS.deposit[k] * rev; clientPay(o.client, v); a.cash += v; txn(a, 'sale', v, '', 0, 'commande'); a.cum.sales += v; o.paid += v; };
        if (o.done * 2 >= o.qty && !o.half) { o.half = true; pay(1); }
        if (o.done >= o.qty) { pay(2); o.status = 'done'; o.doneDay = state.day; a.slip = (a.slip || 0) * 0.7 + Math.max(0, (state.day - o.dueDay) / 7) * 0.3; addLog(`${a.name} a livré ${prodLabel(o.product, o.qty)} à ${orderClientName(o.client)}.`); }
      }
      // Ce qui l'a arrêté cette semaine : une matière manquante (motif « assurer ses flux »)
      if (o.done < o.qty && !o.started && budget > 1e-9) for (const [g, q] of Object.entries(P.materials)) if (hasA(g) < q - 1e-9) a.stall[g] = (a.stall[g] || 0) + 1;
      // Retard : au-delà d'une semaine après la date promise, 2 % de la commande par semaine, payés au client
      // À 10 % du prix, il perd le marché : la commande est relancée chez un autre (décision de l'auteur, 25 décembre 2026)
      if (o.status === 'open' && state.day > o.dueDay + 7 && !ownOrder(o, a)) { const before = o.fined ?? o.lateWeeks * ATELIERS.penaltyWeek * o.price, v = Math.min(o.price * ATELIERS.penaltyWeek, Math.max(0, o.price * ATELIERS.penaltyMax - before)); o.lateWeeks++; o.fined = before + v; a.cash -= v; txn(a, 'penalties', -v); a.cum.penalties += v; clientReceive(o.client, v); if (o.fined >= o.price * ATELIERS.penaltyMax - 1e-6) orderDrop(o, a); }
    }
    // Les ouvriers, de façon réaliste (12 décembre 2026, demande de l'auteur) : on n'embauche que pour les commandes ; puis chacun selon son profil.
    // Bahari ne garde que le travail fait. Irin garde ses Q formés (la moitié d'un hall), qu'il ne retrouverait pas. Visiwani garde tout le monde
    // en chômage partiel (payé à moitié) pendant 3 mois sans travail, puis ne garde que son noyau de Q ; il paie 10 % de plus.
    const fullQ = a.level * hallQOf(a), fullN = a.level * hallNOf(a), needQ = Math.ceil(usedQ / a.productivity), needN = Math.ceil(usedN / a.productivity);
    a.idleWeeks = usedQ > 1e-9 ? 0 : (a.idleWeeks || 0) + 1;
    if (usedQ > 1e-9) a.workWeeks = (a.workWeeks || 0) + 1;
    if (a.local) { a.keptQ = Math.max(needQ, 1); a.keptN = needN; } // le patron est à l'établi ; les autres viennent avec le travail
    else if (a.profile === 'margin' || a.cash - btpHeld(a) < 0) { a.keptQ = needQ; a.keptN = needN; }
    else if (a.profile === 'productivity') { a.keptQ = Math.min(fullQ, Math.max(needQ, Math.min(a.keptQ || 0, Math.ceil(fullQ / 2)), ATELIERS.coreQ)); a.keptN = needN; }
    else if (a.idleWeeks > ATELIERS.shortTimeWeeks || a.cash < 0) { a.keptQ = Math.max(needQ, ATELIERS.coreQ); a.keptN = needN; }
    else { a.keptQ = Math.min(fullQ, Math.max(a.keptQ || 0, needQ)); a.keptN = Math.min(fullN, Math.max(a.keptN || 0, needN)); }
    a.staffQ = Math.max(a.keptQ, needQ); a.staffN = Math.max(a.keptN, needN);
    // Ceux qui n'ont pas de travail cette semaine sont payés à moitié chez Visiwani (chômage partiel), à plein chez Irin (ses Q gardés)
    const idleQ = Math.max(0, a.staffQ - needQ), idleN = Math.max(0, a.staffN - needN), idlePay = a.profile === 'workers' ? ATELIERS.shortTimePay : 1;
    const wages = ((needQ + idleQ * idlePay) * WAGES.Q + (needN + idleN * idlePay) * WAGES.N) * a.wage / WEEKS_PER_MONTH;
    const overQ = Math.max(0, usedQ - atelierCapQ(a)), overPay = overQ / a.productivity * WAGES.Q * a.wage / WEEKS_PER_MONTH * (ATELIERS.overtime.pay - 1); // les heures supplémentaires : la part au-delà de la capacité, payée 1,5 fois
    if (overPay > 0) { a.cash -= overPay; txn(a, 'wages', -overPay); a.cum.wages += overPay; toHH('wages', overPay); }
    a.cash -= wages; txn(a, 'wages', -wages); a.cum.wages += wages; toHH('wages', wages);
    a.usedQ = usedQ; a.overtime = ot;
    a.ovPaid = (a.ovPaid || 0) + wages; a.ovWork = (a.ovWork || 0) + (usedQ * WAGES.Q + usedN * WAGES.N) * a.wage / WEEKS_PER_MONTH / a.productivity;
    // La direction, chaque mois : un niveau de plus quand le carnet dépasse 3 mois et que la caisse le permet (le chantier est payé aux
    // gens du bâtiment en attendant les sociétés de BTP)
    const mi = Math.floor(state.day / 30.44);
    if (mi !== a.monthIdx) {
      a.monthIdx = mi;
      // Ses salaires fixes : la part des salaires du mois payée au-delà du travail fait entre dans ses prix (moyenne glissante ; un mois sans travail ne la change pas)
      if (a.ovWork > 1e-6) { const r = clamp(a.ovPaid / a.ovWork - 1, 0, 3); a.overhead = a.overhead == null ? r : 0.5 * a.overhead + 0.5 * r; }
      a.ovPaid = 0; a.ovWork = 0;
      a.workLast = a.workWeeks || 0; a.workWeeks = 0;
      if (a.local) { if (!localMonth(a, wages)) continue; } else { if (!founderMonth(a)) continue; atelierDirection(a, wages); }
      // Capacité : l'Atelier bâtit son hall comme tout le monde : un chantier à sa charge (matériaux à la bourse, ouvriers du corps)
      if (!a.building && atelierBacklogWeeks(a) > (ATELIERS.growWeeks[a.profile] ?? ATELIERS.backlogWeeksToGrow) && a.level < levelsOf(a) && (!a.local || (a.slip || 0) <= ATELIERS.local.slip) && a.cash - btpHeld(a) > (a.local ? ATELIERS.local.levelCost : ATELIERS.levelCost) + wages * WEEKS_PER_MONTH * 3) {
        const d = depotById(a.depotId) || portDepot(), size = a.local ? ATELIERS.local.build : 1, BM = Object.fromEntries(Object.entries(ATELIERS.build.materials).map(([g, q]) => [g, q * size])), BL = Object.fromEntries(Object.entries(ATELIERS.build.labor).map(([q, l]) => [q, { monthMen: l.monthMen * size, max: Math.max(1, Math.ceil(l.max * size)) }]));
        const p = newProjectRecord({ type: 'atelierLevel', name: a.local ? `${a.name} s’agrandit` : `${a.name} : hall ${a.level + 1}`, ministry: 'industry', x: d.x, y: d.y, materials: BM, labor: BL });
        p.private = true; p.firmId = a.firmId;
        state.projects.push(p);
        const err = launchProject(p);
        if (err) state.projects = state.projects.filter(x => x !== p); else { a.building = p.id; addLog(a.local ? `${a.name} s’agrandit : il livre à l’heure et son carnet est plein.` : `${a.name} lance le chantier d'un hall de plus : son carnet dépasse trois mois.`); }
      }
    }
  }
  { const mi = Math.floor(state.day / 30.44); if (state.atelierMonth !== mi) { state.atelierMonth = mi; localBirthMonth(); } }
}
// ---------- Les ateliers locaux (validés par l'auteur, 24 décembre 2026) ----------
// Quand les carnets dépassent trois mois, trois mois de suite, et que les Ateliers travaillent vraiment (pas une panne de matières), un de leurs ouvriers qualifiés part à son compte.
// Son argent : 30 % de l'épargne de sa famille, le reste avancé par un patron du pays, sinon par l'Épargne populaire. Il s'installe près de ses clients
const localAteliers = () => ateliers().filter(a => a.local);
function localBirthMonth() {
  const K = ATELIERS.local, A = ateliers(); if (!A.length || !state.patrons) return;
  const back = A.reduce((t, a) => t + atelierBacklogWeeks(a) * atelierCapQ(a), 0) / Math.max(1e-9, A.reduce((t, a) => t + atelierCapQ(a), 0)), busy = A.some(a => (a.workLast || 0) >= 2);
  state.atelierTight = back > K.tightWeeks && busy ? (state.atelierTight || 0) + 1 : 0;
  if (state.atelierTight < K.tightMonths || localAteliers().length >= 1 + Math.floor(totalPopulation() / K.perPop)) return;
  const simple = state.orders.filter(o => o.status === 'open' && o.product.startsWith('m:') && K.first.includes((machineOf(o.product.slice(2)) || {}).cls)); if (!simple.length) return; // il lui faut du travail qu'il sait faire
  const parent = A.filter(a => !a.local).sort((a, b) => atelierBacklogWeeks(b) - atelierBacklogWeeks(a))[0], need = K.capital * (1 - K.own), rich = patrons().filter(p => !p.atelier && !p.country && !p.admin && p.purse >= need * 2).sort((a, b) => b.purse - a.purse)[0];
  if (!parent || !rich && poolFree() < need) return;
  const own = savingsOut(K.capital * K.own); if (own < K.capital * K.own * 0.5) { if (own > 0) savingsIn(own); return; }
  if (rich) rich.purse -= need; else state.debt.reserve -= need;
  // Près de ses clients : l'entrepôt le plus proche des chantiers qui attendent ces machines
  const C = simple.map(o => orderProject(o.client)).filter(Boolean), far = d => C.reduce((t, p) => t + Math.hypot(p.x - d.x, p.y - d.y), 0), all = state.depots.filter(d => d.warehouse && !d.demolished), taken = new Set(localAteliers().map(a => districtOf(cellOf(depotById(a.depotId) || portDepot())))), other = all.filter(d => !taken.has(districtOf(cellOf(d)))), W = other.length ? other : all; // un par district, tant qu'il en reste
  const d = W.sort((a, b) => far(a) - far(b))[0] || portDepot(), num = state.atelierN = (state.atelierN || 0) + 1, id = 'loc' + num, L = makeLeader(false); L.age = Math.min(L.age, 45);
  const p = newPatron({ L, atelier: id, amb: 'bat', style: 'seul', from: `ouvrier de ${parent.name}` }), last = L.name.split(' ').slice(1).join(' ') || L.name;
  state.ateliers.push({ id, local: true, name: `Atelier ${last}${A.some(a => a.name === `Atelier ${last}`) ? ' ' + num : ''}`, origin: 'Rasi', from: parent.name, profile: 'local', margin: K.margin, wage: 1, productivity: K.productivity, siteId: -71000000 - num,
    firmId: state.nextId++, week: emptyAccounts(), unsold: {}, mat: {}, sites: [], plants: [], stall: {}, stallMonths: {}, costMonths: {}, consMonth: {}, lostLoc: {}, born: state.day, monthIdx: Math.floor(state.day / 30.44), cash: own + need, capital: own, loan: need, loan0: need, lender: rich ? 'p:' + rich.id : 'ep', level: 1, depotId: d.id, staffQ: 1, staffN: 0, keptQ: 1, keptN: 0, idleWeeks: 0, months: [], cum: { sales: 0, wages: 0, inputs: 0, penalties: 0 } });
  parent.keptQ = Math.max(0, (parent.keptQ || 0) - 1); state.atelierTight = 0; const a = state.ateliers[state.ateliers.length - 1]; a.boss = p.id; a.whole = true;
  addLog(`${L.name}, ouvrier qualifié de ${parent.name}, part à son compte ${atCell(d)} : ${a.name} fera des charrues, des outils de ferme et des carrosses. ${rich ? `${rich.L.name} lui avance` : 'L’Épargne populaire lui prête'} ${fmt(need)}.`);
  pushEvent('atelier:' + id, 1, `${a.name} ouvre ${atCell(d)} : un ouvrier de ${parent.name} part à son compte.`, goTo('industry', 'Ateliers et Chantiers', 'Fondateurs'));
}
// Le mois d'un atelier local : intérêts, remboursement, ce que le patron se verse ; rend false s'il a fermé
function localMonth(a, wages) {
  const K = ATELIERS.local, rate = privateRate(), reserve = wages * WEEKS_PER_MONTH * 2 + 800, give = v => { a.cash -= v; payHolder(a.lender, v, false); };
  if (a.loan > 0) {
    const i = Math.min(a.loan * rate / 12, Math.max(0, a.cash)); if (i > 0) { a.cash -= i; txn(a, 'interest', -i); payHolder(a.lender, i, a.lender !== 'ep'); if (a.lender === 'ep') poolEarn('firms', i); }
    const back = Math.min(a.loan, a.loan0 / K.loanMonths, Math.max(0, a.cash - reserve)); if (back > 0) { give(back); a.loan -= back; } if (a.loan < 1) { a.loan = 0; addLog(`${a.name} a remboursé son prêt.`); }
  }
  else if (a.cash > reserve * 3 + K.levelCost) { const v = (a.cash - reserve * 3 - K.levelCost) * 0.25, p = patronById(a.boss), q = engShare(a, v), w = v - q; a.cash -= w; if (p) { p.purse += w; p.got = (p.got || 0) + w; } }
  { const p = patronById(a.boss); if (p) patronLiving(p); }
  const open = state.orders.some(o => o.atelier === a.id && o.status === 'open'); a.badMonths = a.cash < 0 || !open && a.idleWeeks > 8 ? (a.badMonths || 0) + 1 : 0;
  if (a.badMonths < K.closeMonths || a.building) return true;
  worksQuit(a); localClose(a); return false;
}
// Il ferme : ses matières sont rachetées par la Société, ses commandes retournent aux clients, ce qui reste rembourse son prêt
function localClose(a) {
  const z = atelierSite(a), d = depotById(z.depotId);
  for (const g in z.paid) { const q = Math.min(Math.max(0, z.paid[g] || 0), d ? Math.max(0, d.stock[g] || 0) : 0); if (!(q > 1e-6)) continue; const u = marketPrice(g) * 0.7; state.snd.cash -= q * u; sndReceive(g, q, u); txn(state.snd, 'buy', -q * u, g, q, a.name); a.cash += q * u; }
  z.paid = {}; z.paidCost = {}; z.specs = [];
  const O = state.orders.filter(o => o.atelier === a.id && o.status === 'open');
  for (const o of O) orderCancel(o, a);
  const back = Math.min(Math.max(0, a.cash), a.loan || 0); if (back > 0) { a.cash -= back; txn(a, 'repay', -back); payHolder(a.lender, back, false); a.loan -= back; }
  if (a.loan > 0 && a.lender === 'ep') poolEarn('lost', a.loan);
  const p = patronById(a.boss); if (!a.local && a.cash) { if (a.cash > 0) { flow('goldOutPrivate', a.cash); extOut('houseProfit', a.cash); } else { flow('goldIn', -a.cash); extIn('investment', -a.cash); } a.cash = 0; } // un fondateur : le reste part chez sa maison mère, qui paie aussi ce qu'il doit encore
  if (a.cash > 0) { savingsIn(a.cash); a.cash = 0; } else if (a.cash < 0) { state.debt.reserve += a.cash; poolEarn('lost', -a.cash); a.cash = 0; } // ce qu'il devait encore, l'Épargne populaire l'a perdu
  if (p) { delete p.atelier; retire(p); }
  state.ateliers = state.ateliers.filter(x => x !== a); centralState().sites = centralState().sites.filter(s => s !== z);
  addLog(`${a.name} ferme${O.length ? ` : ses ${fmt(O.length)} commandes retournent aux clients` : a.local ? ', faute de commandes' : ', faute d’argent'}.${a.loan > 1 ? ` ${fmt(a.loan)} de son prêt sont perdus.` : ''}`);
}
// ---------- Un fondateur sans argent (25 décembre 2026) ----------
// Ce qu'on lui doit : les maisons et les marchés qu'il a bâtis à ses frais, remboursés sur des années. v : ce que cela vaut aujourd'hui
function founderClaims(a) {
  const o = housingOffice(), L = [];
  for (const l of o ? o.leases : []) if (l.left > 0) for (const h of stakesOf(l)) if (h.k === 'a:' + a.id) { const w = l.week * h.s; L.push({ l, h, w, v: leaseWorth(l) * h.s + (l.owe || 0) * h.s }); }
  for (const m of Object.values(state.markets || {})) for (const b of m.bot || []) if (b.k === 'btp' && b.id === a.id && botLive(b)) { const n = (b.until - state.day) / 365, y = botYear(m, b.type); L.push({ b, y, n, v: y * annuity(n, DISTRICT.bot.yield) }); }
  return L.sort((x, y) => x.v - y.v);
}
// Il revend ces créances, la plus petite d'abord : à l'Épargne populaire, sinon (des maisons seulement) à un patron du pays
function sellClaims(a) {
  const D = ATELIERS.dry; let got = 0; const who = new Set();
  for (const c of founderClaims(a)) {
    if (a.cash - btpHeld(a) >= D.keep) break; const v = Math.floor(c.v * (1 - D.cut)); if (v < 100) continue;
    const p = poolRoom('sci') >= v ? null : c.l && patrons().filter(q => !q.atelier && !q.country && !q.admin && q.purse >= v * 1.5).sort((x, y) => y.purse - x.purse)[0]; if (p === undefined || !p && poolRoom('sci') < v) continue;
    if (p) p.purse -= v; else state.debt.reserve -= v; a.cash += v; txn(a, 'put', v, '', 0, 'loyers et mensualités vendus'); got += v; who.add(p ? p.L.name : 'l’Épargne populaire');
    if (c.l) Object.assign(c.h, { k: p ? 'p:' + p.id : 'ep', got: 0, paid: v, bal: v, due: c.w * c.l.left + (c.l.owe || 0) * c.h.s });
    else Object.assign(c.b, { k: 'pool', id: 0, name: 'L’Épargne populaire', paid: v, bal: v, due: c.y * c.n });
  }
  if (got > 0) addLog(`${a.name} manque d’argent : ${[...who].join(' et ')} lui rachète${who.size > 1 ? 'nt' : ''} pour ${fmt(got)} les mensualités et les loyers qu’on lui doit.`);
}
// Son mois : il revend ce qu'on lui doit, puis sa maison mère avance ; à court de tout pendant six mois, il ferme (rend false). Riche, il rend l'avance
function founderMonth(a) {
  const D = ATELIERS.dry, free = () => a.cash - btpHeld(a);
  if (free() < D.low) sellClaims(a);
  if (free() < 0) { const v = Math.round(Math.min(D.keep - free(), D.mother - (a.mother || 0))); if (v >= 500) { a.cash += v; txn(a, 'loan', v, '', 0, 'sa maison mère'); a.mother = (a.mother || 0) + v; flow('goldIn', v); extIn('investment', v); addLog(`${a.name} n’avait plus d’argent : sa maison mère, ${MARKETS[a.id] ? MARKETS[a.id].name : a.origin}, lui avance ${fmt(v)}. ${D.mother - a.mother >= 500 ? `Elle peut encore avancer ${fmt(D.mother - a.mother)}.` : 'Elle n’avancera plus rien.'}`); pushEvent('atelier:' + a.id, 1, `${a.name} n’avait plus d’argent : sa maison mère lui avance ${fmt(v)}.`, goTo('industry', 'Ateliers et Chantiers', 'Fondateurs')); } }
  else if (a.mother > 0 && free() > ATELIERS.capital) { const v = Math.min(a.mother, (free() - ATELIERS.capital) * D.back); a.cash -= v; txn(a, 'repay', -v, '', 0, 'sa maison mère'); a.mother -= v; flow('goldOutPrivate', v); extOut('houseProfit', v); }
  a.dry = free() < 0 ? (a.dry || 0) + 1 : 0;
  if (a.dry < fallMonths() || ateliers().filter(x => !x.local).length < 2) return true; // le dernier reste : le pays a besoin d'un Atelier
  founderClose(a); return false;
}
// Il ferme : l'argent versé pour ses chantiers revient à qui l'a versé, ses usines deviennent des friches, puis la fin ordinaire d'un atelier
function founderClose(a) {
  worksStockSell(a);
  worksQuit(a);
  for (const id of a.plants || []) { const f = facilityById(id); if (f && !f.ruin) f.ruin = { since: state.day, firmName: a.name }; }
  for (const p of state.projects) if (p.private && p.firmId === a.firmId && !['done', 'stopped'].includes(p.status)) { p.status = 'stopped'; for (const z in p.workers) p.workers[z] = 0; if (p.camp) p.camp.status = 'dismantled'; p.endDay = state.day; }
  const k = atelierPark(a), n = k ? Math.floor(k.ready + 1e-9) : 0, u = n > 0 ? k.readyCost / k.ready * 0.7 : 0, m = state.snt && u > 0 ? Math.min(n, Math.floor(Math.max(0, state.snt.cash) / u)) : 0;
  if (m >= 1) { const v = m * u, d = depotById(k.depotId) || portDepot(); state.snt.cash -= v; state.snt.cartsBought += m; state.snt.cum.carts += v; plAdd(state.snt, 'capex', v); a.cash += v; txn(a, 'sale', v, '', 0, 'charrettes'); cartsWalk(d, d, m, `${fmtP(m)} charrettes de ${a.name}, qui ferme, sont reprises pour ${fmt(v)}`); }
  if (k) state.cartParks = state.cartParks.filter(x => x !== k);
  worksDebtEnd(a); localClose(a); state.bankruptcies = (state.bankruptcies || 0) + 1;
  pushEvent('atelier:' + a.id, 1, `${a.name} a fait faillite. Ses chantiers reviennent à l’État, ses commandes à leurs clients.`, goTo('industry', 'Ateliers et Chantiers', 'Fondateurs'));
}
// La direction d'un conglomérat, chaque mois (12 décembre 2026) : un nouvel Atelier (capacité au-delà du niveau 5, ou livrabilité : un marché
// perdu faute d'être au bord du fleuve) ; une usine d'intrants intégrée à sa source (assurer ses flux, baisser son coût de revient), si sa
// consommation fait au moins la moitié d'un site de niveau 1. Chaque profil a ses seuils (ATELIERS.ruptureMonths, costGain).
function atelierChantier(a, type, c, extra) {
  const p = extra ? newProjectRecord({ type, name: `${a.name} : ${PROJECTS[type].name.toLowerCase()}`, ministry: 'industry', x: c.x, y: c.y, materials: { ...ATELIERS.build.materials }, labor: JSON.parse(JSON.stringify(ATELIERS.build.labor)) })
    : createProject(facilityTemplate(type));
  p.x = c.x; p.y = c.y; p.private = true; p.firmId = a.firmId; if (!extra) p.name = `${PROJECTS[facilityTemplate(type)].name} (${a.name})`;
  if (extra) state.projects.push(p); // createProject l'a déjà ajouté
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return null; }
  return p;
}
function atelierDirection(a, wages) {
  // Une usine qui produit plus cher que le marché pendant 6 mois est fermée (elle devient une friche, à reprendre)
  for (const id of [...(a.plants || [])]) {
    const f = facilityById(id); if (!f || f.ruin) { a.plants = a.plants.filter(x => x !== id); continue; }
    const def = FACILITIES[f.type], uc = plantUnitCost(f) * (1 + (ATELIERS.internalMargin[a.profile] || 0)); // chez Bahari, la filiale doit aussi gagner ses 5 %
    f.overMonths = marketPrice(def.output) < uc ? (f.overMonths || 0) + 1 : 0;
    if (f.overMonths >= 6) { f.ruin = { since: state.day, firmName: a.name }; a.plants = a.plants.filter(x => x !== id); addLog(`${a.name} ferme ${def.name.toLowerCase()} ${atCell(f)} : six mois plus chère que le marché.`); }
  }
  const reserve = wages * WEEKS_PER_MONTH * 3, live = id => { const p = id && projectById(id); return p && p.status !== 'done' && p.status !== 'stopped'; };
  // Livrabilité et capacité : un nouvel Atelier
  if (!live(a.buildingSite)) {
    const wantRiver = (a.lostLoc.barge || 0) > 0 && !atelierRiver(a), full = a.level >= ATELIERS.maxLevel && atelierBacklogWeeks(a) > ATELIERS.backlogWeeksToGrow;
    if ((wantRiver || full) && a.cash - btpHeld(a) > ATELIERS.levelCost + reserve) {
      const cap = capitalDepot(), rp = wantRiver ? state.depots.filter(d => d.riverPort).sort((x, y) => Math.hypot(x.x - cap.x, x.y - cap.y) - Math.hypot(y.x - cap.x, y.y - cap.y))[0] : depotById(a.depotId);
      const pay = a.profile === 'margin' ? 2 * ATELIERS.levelCost < atelierBacklogWeeks(a) * atelierCapQ(a) * 50 : true; // Bahari : seulement s'il se rembourse vite
      if (rp && pay) { const p = atelierChantier(a, 'atelierSite', cellAt(rp.x, rp.y), true); if (p) { a.buildingSite = p.id; a.lostLoc.barge = 0; addLog(`${a.name} lance un nouvel Atelier ${atCell(rp)}${wantRiver ? ' : il perdait les chalands faute de cale au bord du fleuve' : ' : son carnet déborde'}.`); } }
    }
  }
  // Usines d'intrants : par matière, la consommation du mois, les ruptures et l'écart de prix
  for (const [g, chain] of Object.entries(ATELIERS.chains)) {
    const cons = Math.max(a.consMonth[g] || 0, (a.needMonth || {})[g] || 0), fin = chain[chain.length - 1], def = FACILITIES[fin];
    a.stallMonths[g] = (a.stall[g] || 0) >= 2 ? (a.stallMonths[g] || 0) + 1 : 0;
    const own = siteOutputMonth(def, def.start), wagesU = Object.entries(def.start).reduce((t, [q, n]) => t + n * WAGES[q], 0) / Math.max(1e-9, own);
    const inputsU = Object.entries(inputsOf(def)).filter(([gi]) => !chain.includes(Object.keys(FACILITIES).find(t => FACILITIES[t].output === gi))).reduce((t, [gi, per]) => t + per * marketPrice(gi), 0);
    const ownCost = wagesU + inputsU + (chain.length > 1 ? Object.entries(inputsOf(def)).reduce((t, [gi, per]) => t + per * marketPrice(gi) * 0.5, 0) : 0);
    a.costMonths[g] = marketPrice(g) > ownCost * ATELIERS.costGain[a.profile] ? (a.costMonths[g] || 0) + 1 : 0;
    const has = (a.plants || []).some(id => { const f = facilityById(id); return f && !f.ruin && FACILITIES[f.type].output === g; }) || state.projects.some(p => p.firmId === a.firmId && p.status !== 'done' && chain.includes((PROJECTS[p.type] && PROJECTS[p.type].effect || {}).facility));
    const why = a.stallMonths[g] >= ATELIERS.ruptureMonths[a.profile] ? 'ruptures' : a.costMonths[g] >= ATELIERS.costMonths ? 'coût' : null;
    a.consMonth[g] = 0; a.stall[g] = 0; if (a.needMonth) a.needMonth[g] = 0;
    if (has || !why || cons < own * ATELIERS.volumeShare) continue;
    // Le site : la source la plus proche de l'Atelier (forêt, gisement) ; toute la chaîne y est bâtie, intégrée ; une forge au port
    const d = depotById(a.depotId), first = PROJECTS[facilityTemplate(chain[0])];
    const c = chain.length === 1 ? cellAt(d.x, d.y) : state.cells.filter(x => isLandCell(x) && !siteError(first, x)).sort((x, y) => Math.hypot(x.x - d.x, x.y - d.y) - Math.hypot(y.x - d.x, y.y - d.y))[0];
    if (!c) continue;
    const cost = chain.reduce((t, ty) => { const tp = PROJECTS[facilityTemplate(ty)]; return t + Object.entries(tp.materials).reduce((s, [m, q]) => s + q * marketPrice(m), 0) + Object.entries(tp.labor).reduce((s, [q, l]) => s + l.monthMen * WAGES[q], 0); }, 0);
    if (a.cash - btpHeld(a) < cost + reserve) continue;
    const made = chain.map(ty => atelierChantier(a, ty, c, false)).filter(Boolean);
    if (made.length) addLog(`${a.name} bâtit ${chain.map(ty => FACILITIES[ty].name.toLowerCase()).join(' et ')} ${atCell(c)} (${why === 'ruptures' ? 'pour ne plus manquer de' : 'pour payer moins cher'} ${GOODS[g].name.toLowerCase()}).`);
  }
}

