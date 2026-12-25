'use strict';
// Rasi – les entreprises de travaux (24 décembre 2026) : la loi sur la construction, les cellules de marchés publics par région, les appels d'offres,
// les contrats payés en trois fois, et les techniciens prêtés par un pays. Valeurs : BTP (data_construction.js).
// Chaque Atelier ouvre une filiale de travaux : sa caisse est celle du groupe. L'entreprise achète les matériaux et embauche elle-même ; l'État paie un prix ferme.

// ---------- La loi : qui bâtit ----------
const worksLaw = () => chosenOption('works', 'construction') || FOUNDING_CHOICES.works.construction.default; // regie, mixte, entreprises
const worksOpen = () => worksLaw() !== 'regie';
const REGIONS_IN = { front: 'sur le front de mer', barre: 'dans la zone de barre', ouest: 'dans la plaine ouest', est: 'dans la plaine est', plateau: 'sur le plateau nord', monts: 'dans les montagnes' };
const projectRegion = p => regionOf(cellAt(p.type === 'road' && p.dest ? p.dest.x : p.x, p.type === 'road' && p.dest ? p.dest.y : p.y));

// ---------- Les cellules de marchés publics : 1 T, 1 Q, 2 N, trois projets, une région ----------
const worksCells = R => (state.worksCells || {})[R] || 0;
const cellsAll = () => Object.values(state.worksCells || {}).reduce((t, n) => t + n, 0);
const aidHere = () => (state.techAid || []).filter(k => k.here).reduce((t, k) => t + k.n, 0);
const aidComing = () => (state.techAid || []).filter(k => !k.here).reduce((t, k) => t + k.n, 0);
const cellStaff = () => { const n = worksOpen() ? cellsAll() : 0, aid = Math.min(n, aidHere()); return { T: n - aid, Q: n * BTP.cell.Q, N: n * BTP.cell.N }; };
const cellsMonth = () => { const s = cellStaff(); return (s.T * WAGES.T + s.Q * WAGES.Q + s.N * WAGES.N) * civilPay(); };
// Les cellules qui travaillent : un technicien prêté, ou un poste pourvu, et une paie qui arrive
function cellsLive() {
  const n = worksOpen() ? cellsAll() : 0; if (!n || funded('works') < 0.5) return 0;
  const aid = Math.min(n, aidHere()), f = state.labor ? state.labor.fill.T ?? 1 : 1; return Math.min(n, aid + Math.floor((n - aid) * f + 1e-9));
}
// Les cellules sans technicien sont celles des régions les moins chargées
function cellsLiveIn(R) {
  let left = cellsLive(); const L = Object.keys(PROG.regions).filter(r => worksCells(r)).sort((a, b) => cellLoad(b) - cellLoad(a) || a.localeCompare(b));
  for (const r of L) { const n = Math.min(left, worksCells(r)); if (r === R) return n; left -= n; } return 0;
}
const cellLoad = R => state.projects.filter(p => (p.btp && p.status === 'active' || p.tender && p.status === 'queued') && p.type !== 'segment' && !p.agency && projectRegion(p) === R).length;
const cellRoom = R => cellsLiveIn(R) * BTP.cell.projects - cellLoad(R);
function setCells(R, n) { (state.worksCells = state.worksCells || {})[R] = clamp(n, 0, BTP.maxCells); updateLabor(); return null; }

// ---------- Les entreprises ----------
const btpOf = a => a && a.btp;
const btpAll = () => ateliers().filter(a => a.btp);
const btpBySite = p => ateliers().find(a => a.id === p.btp) || null;
const btpSites = a => state.projects.filter(p => p.btp === a.id && p.status === 'active' && p.type !== 'segment');
const btpFund = p => Math.max(0, (p.btpPaid || 0) - (p.btpSpent || 0)); // ce que l'État a versé pour ce chantier et qui n'est pas dépensé
const btpHeld = a => a.btp ? btpSites(a).reduce((t, p) => t + btpFund(p), 0) : 0;
const btpTop = p => p.type === 'segment' ? projectById(p.parent) || p : p;
// Ce qu'un chantier peut dépenser : son propre acompte, puis sa part de la caisse libre du groupe
function btpShare(p) { const a = btpBySite(p), P = btpTop(p); return a ? btpFund(P) + Math.max(0, a.cash - btpHeld(a)) / Math.max(1, btpSites(a).length) : 0; }
function btpPay(p, v) { const a = btpBySite(p), P = btpTop(p); if (!a || !v) return; a.cash -= v; a.btp.cost += v; P.btpSpent = (P.btpSpent || 0) + v; }
// Ce que les chantiers coûtent vraiment, face au devis : la moyenne des douze derniers achevés (matériaux au prix payé, charrettes, retards)
function worksRatio() {
  const L = state.projects.filter(p => p.status === 'done' && p.type !== 'segment' && p.type !== 'road' && statePaid(p) && (p.btpSpent || p.spent) > 100).sort((a, b) => (b.endDay || 0) - (a.endDay || 0)).slice(0, 12).map(p => p.btpPrice ? (p.btpSpent - (p.btpMenSpent || 0) * (1 - 1 / BTP.men.pay)) / Math.max(1, p.btpPlan || p.btpEst) : p.spent / Math.max(1, projectPlan(p).total));
  return clamp((L.reduce((t, r) => t + clamp(r, 0.8, 2.5), 0) + BTP.ratio * 3) / (L.length + 3), 1, 2.2); // trois chantiers d'expérience au départ
}
// ---------- Les ouvriers qualifiés que l'entreprise fait venir (25 décembre 2026) : quand aucun Q n'est libre au pays, elle en appelle du sien, à ses frais ----------
// Comme son technicien, ils ne s'installent pas : ils vivent au chantier, leur paie part chez eux, et ils rentrent quand le travail est fini.
const guestsOf = a => a.btp.men = a.btp.men || { here: 0, used: 0, idle: 0, want: 0, trips: [] };
const menComing = a => guestsOf(a).trips.reduce((t, k) => t + k.n, 0);
const menTrip = a => (BTP.men.trip[a.id] || 300);
const menWage = () => WAGES.Q * BTP.men.pay / WEEKS_PER_MONTH;
const localQ = () => Math.max(0, Math.floor(availableLabor('Q') - corpsAtWork('Q') - districtJobs('Q') - ((state.privateBuilders || {}).Q || 0) + 1e-9));
// Ce que le manque de Q ajoute à une offre : le voyage, et la moitié en plus de leur paie
function btpMenCost(a, p) {
  const L = (p.type === 'road' ? (p.segments.length ? p.segments.map(projectById).filter(Boolean) : p.plan) : [p]).map(x => (x.labor || {}).Q).filter(Boolean); if (!L.length) return { n: 0, cost: 0 };
  const top = Math.max(...L.map(x => x.max)), mm = L.reduce((t, x) => t + x.monthMen, 0), n = Math.max(0, top - localQ() - Math.max(0, guestsOf(a).here - guestsOf(a).used)); return { n, cost: mm * n / top * WAGES.Q * (BTP.men.pay - 1) + n * menTrip(a) };
}
function menWeek(a) {
  const M = guestsOf(a), X = BTP.men, c = MARKETS[a.id] ? MARKETS[a.id].name : a.origin;
  for (const k of M.trips.slice()) if (state.day >= k.arrive) { M.trips.splice(M.trips.indexOf(k), 1); M.here += k.n; addLog(`${a.name} : ${fmtP(k.n)} ouvrier${k.n > 1 ? 's' : ''} qualifié${k.n > 1 ? 's' : ''} ${affDe(c)} arrive${k.n > 1 ? 'nt' : ''} sur ses chantiers.`); }
  const rest = Math.max(0, M.here - M.used); if (rest > 0) { const v = rest * menWage(); a.cash -= v; a.btp.cost += v; flow('goldOutPrivate', v); extOut('foreign', v); } // sans chantier cette semaine : payés quand même
  M.idle = rest > 0 ? M.idle + 1 : 0; if (M.idle > X.idle) { M.here -= rest; M.idle = 0; addLog(`${a.name} : ${fmtP(rest)} ouvrier${rest > 1 ? 's' : ''} qualifié${rest > 1 ? 's' : ''} rentre${rest > 1 ? 'nt' : ''} au pays, faute de chantier.`); }
  const free = a.cash, each = menTrip(a) + menWage() * X.reserve, n = Math.min(M.want - menComing(a) - rest, X.max - M.here - menComing(a), Math.floor(free / each)); M.short = M.want - menComing(a) - rest > 0 && n < 1;
  if (n >= 1) { const v = n * menTrip(a); a.cash -= v; a.btp.cost += v; flow('goldOutPrivate', v); extOut('foreign', v); M.trips.push({ n, arrive: state.day + X.weeks * 7 }); addLog(`${a.name} fait venir ${fmtP(n)} ouvrier${n > 1 ? 's' : ''} qualifié${n > 1 ? 's' : ''} ${affDe(c)}, à ses frais : aucun n’est libre chez nous.`); }
}
const menSay = p => { const a = btpBySite(p), M = a && guestsOf(a); return !M ? 'aucun actif Q libre à embaucher' : M.trips.length ? `aucun qualifié libre chez nous : l’entreprise en fait venir ${fmtP(menComing(a))}, arrivée le ${shortDate(Math.min(...M.trips.map(k => k.arrive)))}` : M.short ? 'aucun qualifié libre, et l’entreprise n’a pas de quoi en faire venir' : 'aucun qualifié libre chez nous : l’entreprise en cherche au dehors'; };
const btpNeed = (total, price) => Math.max(0, total * BTP.margins - price * (BTP.pay[0] + BTP.pay[1])); // ce que l'entreprise avance avant le dernier versement
const btpMax = a => BTP.sizes[Math.min(BTP.sizes.length - 1, a.btp.cls)];
function btpMargin(a, n) { const load = btpSites(a).length / Math.max(1, a.btp.regions.length * BTP.sitesPerT); return Math.max(BTP.marginMin, (BTP.margin[a.profile] || 0.15) - BTP.rivalCut * (n - 1) + BTP.loadUp * load); }
// La filiale de travaux ouvre quand la loi l'admet ; le fondateur remet une fois son groupe à flot, avec son argent
function btpOpen(a) {
  a.btp = { regions: [], cls: 1, done: 0, onTime: 0, streak: 0, sales: 0, cost: 0, penalties: 0, born: state.day, names: {} };
  const v = Math.max(0, ATELIERS.capital - a.cash);
  if (v > 1) { a.cash += v; a.capital += v; flow('goldIn', v); extIn('investment', v); }
  addLog(`${a.name} ouvre une entreprise de travaux${v > 1 ? ` ; ses fondateurs y mettent ${fmt(Math.round(v))} venus de l’étranger` : ''}. Elle répondra aux appels d’offres de l’État.`);
}
// Une réponse à un appel d'offres, ou pourquoi il n'y en a pas
function btpBid(a, p, plan, R, n, s = 1) { // s : la part du prix versée au fil du chantier ; le reste, l'entreprise l'avance
  const B = a.btp, here = B.regions.includes(R); if (!here && B.regions.length >= Object.keys(PROG.regions).length) return null;
  if (btpSites(a).filter(q => projectRegion(q) === R).length >= BTP.sitesPerT || plan.total > btpMax(a)) return null; const men = btpMenCost(a, p), all = plan.total + men.cost;
  const price = Math.round(all * (1 + btpMargin(a, n)) / 10) * 10, free = a.cash - btpHeld(a) - btpSites(a).reduce((t, q) => t + btpNeed(q.btpEst || 0, (q.btpPrice || 0) * (q.btpShare ?? 1)), 0);
  if (free < btpNeed(all, price * s) + (here ? 0 : WAGES.T * BTP.techPay * 6) + (s < 1 ? ATELIERS.dry.keep : 0)) return null; // un ouvrage qu'elle avance se rembourse en dix ans : elle garde de quoi prendre d'autres marchés
  return { a, price, men, est: all, weeks: Math.ceil(plan.minWeeks * BTP.slack + BTP.startWeeks) };
}
const btpWhyNone = (p, plan, R) => { const L = btpAll(); return plan.total > Math.max(0, ...L.map(btpMax)) ? 'l’ouvrage est trop gros pour les entreprises d’aujourd’hui' : L.every(a => btpSites(a).filter(q => projectRegion(q) === R).length >= BTP.sitesPerT) ? 'leurs techniciens sont pris dans cette région' : 'aucune n’a la caisse pour l’avancer'; };

// ---------- Chaque semaine : ouvrir les appels d'offres, choisir, payer ----------
function btpWeek() {
  aidWeek();
  if (worksOpen() && founded('works')) {
    if (!state.ateliers) ateliersInit();
    for (const a of ateliers()) if (!a.btp && !a.local) btpOpen(a);
    const Q = worksOrder().filter(p => p.status === 'queued' && !waitsRoad(p)); state.worksCells = state.worksCells || {};
    if (!state.worksCellsSet) for (const p of Q) { const R = projectRegion(p); if (!worksCells(R)) setCells(R, 1); }
    tendersWeek(Q);
  } else for (const p of state.projects) if (p.tender) delete p.tender;
  for (const a of btpAll()) btpMonth(a);
  for (const p of state.projects) if (p.btp && p.type !== 'segment' && !p.btpClosed) contractWeek(p);
}
const btpHaul = p => p.type === 'road' ? 0 : remoteHaul(p.materials, cellAt(p.x, p.y), projectPlan(p).total * 0.25); // un ouvrage loin des ports : ses charrettes, comptées à part
// Le devis d'un appel d'offres : ce que la commission apporte pour ce chantier n'est pas à payer
const tenderPlan = p => { const P = projectPlan(p), v = Object.entries(p.materials || {}).reduce((t, [m, q]) => t + Math.min(q, commissionCover(p, m)) * sndPrice(m), 0); return v > 0 ? { ...P, total: Math.max(P.labor, P.total - v) } : P; };
function tendersWeek(Q) {
  const noFunds = state.fundsShort || heldProjects('treasury').length > 0; let cap = worksCapLeft(), cash = spendableCapital() - (state.pendingCapital || 0); const room = {}, ratio = worksRatio(), T = state.tenderStats = state.tenderStats || { open: 0, won: 0, none: 0 };
  for (const p of Q) {
    const R = projectRegion(p); if (room[R] === undefined) room[R] = cellRoom(R);
    if (!p.tender) {
      if (noFunds || cap <= 0 || ministryPaused(p.ministry) || room[R] < 1 || p.noBid > state.day) continue;
      if (p.type === 'road' ? !p.plan.length : siteError(PROJECTS[p.type], cellAt(p.x, p.y), p)) continue;
      p.tender = { day: state.day, R }; room[R]--; T.open++; p.history.unshift({ day: state.day, msg: `Appel d’offres ouvert ${REGIONS_IN[R]} : réponses dans ${fmt(BTP.tenderWeeks)} semaines.` });
    }
    p.blockers = [`appel d’offres : réponses le ${shortDate(Math.max(state.day, p.tender.day + BTP.tenderWeeks * 7))}`];
    if (state.day - p.tender.day < BTP.tenderWeeks * 7 || noFunds) continue;
    const P0 = tenderPlan(p), plan = { ...P0, total: P0.total * ratio + btpHaul(p), base: P0.total }, able = btpAll().map(a => btpBid(a, p, plan, R, 1)).filter(Boolean), bids = able.map(b => btpBid(b.a, p, plan, R, able.length) || b).sort((x, y) => x.price - y.price), win = bids[0];
    if (!win) { T.none++; const why = btpWhyNone(p, plan, R); delete p.tender; p.noBid = state.day + BTP.again * 7; p.noBidWhy = why; p.blockers = [`appel d’offres sans réponse : ${why}`]; p.history.unshift({ day: state.day, msg: `Appel d’offres sans réponse : ${why}.` }); room[R]++; continue; }
    const first = win.price * BTP.pay[0]; if (first > cap || first > cash) { p.blockers = ['appel d’offres : l’État n’a pas de quoi verser l’acompte']; continue; }
    if (awardTender(p, win, bids, plan, R)) { cap -= first; cash -= first; T.won++; }
  }
}
function awardTender(p, win, bids, plan, R) {
  const a = win.a; p.btp = a.id; delete p.tender;
  const err = launchProject(p, true); if (err) { p.btp = null; p.blockers = [err]; return false; }
  if (!a.btp.regions.includes(R)) { a.btp.regions.push(R); addLog(`${a.name} installe un technicien ${REGIONS_IN[R]} : il y suivra jusqu’à ${fmt(BTP.sitesPerT)} chantiers.`); }
  Object.assign(p, { btpPrice: win.price, btpEst: win.est || plan.total, btpPlan: plan.base, btpMen: win.men && win.men.n ? win.men : null, btpMenSpent: 0, btpPaid: 0, btpSpent: 0, btpStep: 0, btpDue: state.day + win.weeks * 7, btpBids: bids.map(b => ({ a: b.a.id, price: b.price })) });
  contractPay(p, 0); p.history.unshift({ day: state.day, msg: `Marché confié à ${a.name} pour ${fmt(win.price)}, livraison le ${shortDate(p.btpDue)}${bids.length > 1 ? ` (${fmt(bids.length)} réponses)` : ' (une seule réponse)'}.` });
  addLog(`${p.name} : ${a.name} emporte le marché, ${fmt(win.price)}.`); return true;
}
// Un versement de l'État : 30 % à la signature, 30 % à la moitié, 40 % à la livraison (moins les pénalités)
function contractPay(p, k, cut = 0) {
  const a = btpBySite(p), v = Math.max(0, p.btpPrice * (p.btpShare ?? 1) * BTP.pay[k] - cut); p.btpStep = k + 1; if (!a || !(v > 0)) return;
  a.cash += v; a.btp.sales += v; p.btpPaid += v; if (p.agency) { agencyPay(p, v); p.spent = (p.spent || 0) + v; return; } // l'Office paie sur sa caisse
  p.spent = (p.spent || 0) + v; state.pendingCapital += v; noteWorksSpend(v, p.ministry);
}
function contractWeek(p) {
  const a = btpBySite(p); if (!a) { p.btp = null; return; }
  if (p.status === 'stopped') { p.btpClosed = true; return; }
  if (p.btpStep === 1 && (p.progress >= 0.5 || (p.btpSpent || 0) >= p.btpEst * 0.5)) contractPay(p, 1); // à la moitié des travaux, ou quand la moitié du devis est déjà en matériaux sur place
  if (p.status === 'done') {
    if (p.btpStep === 1) contractPay(p, 1);
    const late = Math.max(0, (p.endDay || state.day) - p.btpDue), cut = p.btpPrice * Math.min(BTP.lateMax, late * BTP.latePerDay), B = a.btp;
    contractPay(p, 2, cut); p.btpLate = late; p.btpClosed = true; B.penalties += cut; B.done++;
    if (late <= 0) { B.onTime++; if (++B.streak >= BTP.upEvery && B.cls < BTP.sizes.length - 1) { B.cls++; B.streak = 0; addLog(`${a.name} a livré ${fmt(BTP.upEvery)} chantiers à l’heure : elle peut prendre des ouvrages ${isFinite(btpMax(a)) ? `jusqu’à ${fmt(btpMax(a))}` : 'de toute taille'}.`); } } else B.streak = 0;
    addLog(`${p.name} : livré par ${a.name}${late > 0 ? `, ${fmt(Math.ceil(late / 7))} semaine${late > 7 ? 's' : ''} de retard, ${fmt(Math.round(cut))} de pénalités` : ', à l’heure'}.`); return;
  }
  // Un chantier que l'entreprise ne peut plus payer revient à l'État : ce qui est bâti reste, le contrat s'arrête
  const run = p.type === 'road' ? p.segments.map(projectById).some(s => s && s.working) : p.working; p.btpStill = run ? 0 : (p.btpStill || 0) + 1;
  if (p.btpStill > BTP.stallWeeks && btpShare(p) < 50) {
    for (const s of p.segments || []) { const q = projectById(s); if (q && q.status !== 'done') q.btp = null; }
    p.btp = null; p.btpStill = 0; if (p.camp) p.camp.occupants = 0; a.btp.dropped = (a.btp.dropped || 0) + 1; a.btp.streak = 0; p.history.unshift({ day: state.day, msg: `${a.name} n’a plus de quoi payer : les Travaux publics reprennent le chantier.` }); addLog(`${p.name} : ${a.name} abandonne, les Travaux publics reprennent.`);
  }
}
// Chaque mois : la paie des techniciens de l'entreprise, venus de son pays ; une région sans chantier depuis six mois est quittée
function btpMonth(a) {
  menWeek(a);
  const B = a.btp, v = B.regions.length * WAGES.T * BTP.techPay / WEEKS_PER_MONTH; if (v > 0) { a.cash -= v; B.cost += v; flow('goldOutPrivate', v); extOut('foreign', v); }
  B.quiet = B.quiet || {}; for (const R of B.regions.slice()) { B.quiet[R] = btpSites(a).some(p => projectRegion(p) === R) ? 0 : (B.quiet[R] || 0) + 1; if (B.quiet[R] > 26) { B.regions = B.regions.filter(r => r !== R); delete B.quiet[R]; } }
}

// ---------- Les techniciens prêtés par un pays : ils tiennent les cellules le temps que les nôtres soient formés ----------
const aidNeed = () => Math.max(0, (worksOpen() ? cellsAll() : 0) - aidHere() - aidComing() - Math.floor(cellStaff().T * (state.labor ? state.labor.fill.T ?? 1 : 1) + 1e-9));
const aidMonth = k => k.n * WAGES.T * BTP.aid.pay[k.pay].k;
const aidTrip = (c, n) => SCHOOL.abroad.trip[c] * n + BTP.aid.fee;
const aidBlocked = (c, pay) => !aidNeed() ? 'Aucune cellule ne manque de technicien.' : relationOf(c) < BTP.aid.pay[pay].relMin ? 'La relation est trop froide.' : (state.techAid || []).some(k => k.c === c && !k.here) ? 'Ses techniciens sont déjà en route.' : '';
// La mission internationale de recrutement : Rasi écrit à un pays, paie le voyage, et ses techniciens viennent pour trois ans
function aidHire(c, pay) {
  const e = aidBlocked(c, pay), P = BTP.aid.pay[pay], n = Math.min(BTP.aid.max, aidNeed()), v = aidTrip(c, n); if (e) return e; if (v > spendable()) return NO_MONEY;
  abroadPay(v); (state.techAid = state.techAid || []).push({ id: state.nextId++, c, pay, n, arrive: state.day + P.weeks * 7, end: state.day + P.weeks * 7 + Math.round(BTP.aid.years * 365.25), here: false, late: 0 });
  addLog(`${MARKETS[c].name} prête ${fmtP(n)} technicien${n > 1 ? 's' : ''} à Rasi pour ${fmt(BTP.aid.years)} ans : ${fmt(v)} de voyage, puis ${fmt(Math.round(aidMonth({ n, pay })))} par mois.`); return null;
}
function aidWeek() {
  for (const k of (state.techAid || []).slice()) {
    const name = MARKETS[k.c].name, leave = why => { state.techAid = state.techAid.filter(x => x !== k); updateLabor(); addLog(`Les techniciens ${affDe(name)} rentrent chez eux. ${why}`); };
    if (!k.here) { if (state.day >= k.arrive) { k.here = true; updateLabor(); addLog(`${fmtP(k.n)} technicien${k.n > 1 ? 's' : ''} ${affDe(name)} arrive${k.n > 1 ? 'nt' : ''} dans les cellules de marchés publics.`); } continue; }
    if (state.day >= k.end) { changeRelation(k.c, 2); leave(`Leurs ${fmt(BTP.aid.years)} ans sont finis.`); continue; }
    const v = aidMonth(k) / WEEKS_PER_MONTH; if (v + (state.pendingForeign || 0) > spendable()) { if (++k.late >= BTP.aid.lateWeeks) leave('Leur paie n’arrivait plus.'); } else { k.late = 0; abroadPay(v); }
  }
}

// ---------- Les pièces du parapheur ----------
Object.assign(AFFAIRS, {
  btpLaw: {
    subject: 'works', ministry: 'works', sort: () => 'pros',
    check() { const q = worksOrder().filter(p => p.status === 'queued').length; return !worksOpen() && founded('works') && voletWritten('works.construction') && !lawWait('construction') && q >= BTP.askQueue ? [{ prio: 57, v: q, d: { n: fmt(q), s: fmt(worksSlots().n) } }] : []; },
    title: () => 'Ouvrir les chantiers aux entreprises',
    open: ['{n} chantiers attendent leur tour, et nous n’en menons que {s} à la fois.', 'la file compte {n} chantiers. Avec nos seuls techniciens, elle ne se videra pas.'],
    cause: () => `Un chantier de l’État occupe un de nos techniciens. Une entreprise vient avec les siens, un par région, et en suit ${fmt(BTP.sitesPerT)} à la fois.`,
    after: () => [['En attendant', 'des ouvrages payés au budget, et jamais commencés']],
    options: () => [lawLever('construction', { 'works.construction': 'mixte' }, 'L’État et les entreprises', `Nos équipes gardent la tête de la file, le reste part en appel d’offres. Une cellule de marchés publics coûte ${fmt(Math.round(cellCost()))} par mois et suit ${fmt(BTP.cell.projects)} chantiers.`),
      lawLever('construction', { 'works.construction': 'entreprises' }, 'Les entreprises seules', 'Tout part en appel d’offres. Nos ouvriers restent sans chantier.', false)],
  },
  techAid: {
    subject: 'works', ministry: 'works', sort: () => 'pros',
    check() { const n = aidNeed(); return worksOpen() && n >= 1 && SCHOOL.abroad.countries.some(c => !aidBlocked(c, 'normal')) ? [{ prio: 58, v: n, d: { n: fmtP(n) } }] : []; },
    title: () => 'Des techniciens pour suivre les marchés',
    open: ['il manque {n} techniciens dans nos cellules de marchés publics. Sans eux, aucun appel d’offres ne part.', 'nos cellules ont des bureaux et des commis, mais pas de technicien : il en manque {n}.'],
    cause: () => `Une cellule sans technicien ne suit aucun chantier. Un pays ami peut nous en prêter pour ${fmt(BTP.aid.years)} ans.`,
    after: () => [['En attendant', 'des entreprises prêtes à bâtir, et personne pour signer']],
    options: () => ['normal', 'over'].map((p, i) => { const P = BTP.aid.pay[p], c = SCHOOL.abroad.countries.filter(c => !aidBlocked(c, p)).sort((a, b) => relationOf(b) - relationOf(a))[0]; if (!c) return null; const n = Math.min(BTP.aid.max, aidNeed());
      return { id: 'aid:' + p, x: 'c', on: i === 0, label: `${P.name}, avec ${MARKETS[c].name}`, when: P.weeks ? `Dans ${fmt(P.weeks)} semaines` : 'Tout de suite', cost: aidTrip(c, n), month: Math.round(aidMonth({ n, pay: p })), text: `${fmtP(n)} technicien${n > 1 ? 's' : ''} pour ${fmt(BTP.aid.years)} ans, payés chez eux.`, run: () => aidHire(c, p) }; }).filter(Boolean),
  },
});
const cellCost = () => (WAGES.T + BTP.cell.Q * WAGES.Q + BTP.cell.N * WAGES.N) * civilPay();
