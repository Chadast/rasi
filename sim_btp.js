'use strict';
// Rasi – les entreprises de travaux (24 décembre 2026) : la loi sur la construction, les cellules de marchés publics par région, les appels d'offres,
// les contrats payés en trois fois, et les techniciens prêtés par un pays. Valeurs : BTP (data_construction.js).
// Chaque Atelier ouvre une filiale de travaux : sa caisse est celle du groupe. L'entreprise achète les matériaux et embauche elle-même ; l'État paie un prix ferme.

// ---------- La loi : qui bâtit ----------
const worksLaw = () => chosenOption('works', 'construction') || FOUNDING_CHOICES.works.construction.default; // regie, mixte, entreprises
const worksOpen = () => founded('works'); // au-dessus de BTP.from, tout passe par un appel d'offres, quelle que soit la loi (décision de l'auteur, 25 décembre 2026)
const localLaw = () => chosenOption('works', 'local') === 'local';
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
const cellLoad = R => new Set(state.projects.filter(p => (p.btp && p.status === 'active' || p.tender && p.status === 'queued') && p.type !== 'segment' && tenderClient(p) === 'etat' && projectRegion(p) === R).map(p => p.lotKey || p.id)).size; // un lot de plusieurs ouvrages compte pour un ; les autres clients suivent eux-mêmes leur marché
const cellRoom = R => cellsLiveIn(R) * BTP.cell.projects - cellLoad(R);
function setCells(R, n) { (state.worksCells = state.worksCells || {})[R] = clamp(n, 0, BTP.maxCells); updateLabor(); return null; }

// ---------- Les entreprises ----------
const btpOf = a => a && a.btp;
const btpAll = () => [...ateliers().filter(a => a.btp), ...(state.btpGuests || [])]; // les filiales des Ateliers d'ici, et les entreprises des régions du continent
const btpFirm = id => (state.btpGuests || []).find(a => a.id === id) || ateliers().find(a => String(a.id) === String(id)) || null;
const btpBySite = p => p.btp ? btpFirm(p.btp) : null;
const btpSites = a => state.projects.filter(p => p.btp === a.id && p.status === 'active' && p.type !== 'segment');
const btpFund = p => Math.max(0, (p.btpPaid || 0) + (p.btpPut || 0) - (p.btpSpent || 0)); // ce que le client a versé pour ce chantier, et la mise de ses associés, pas encore dépensés
const btpHeld = a => a.btp ? btpSites(a).reduce((t, p) => t + btpFund(p), 0) : 0;
const btpTop = p => p.type === 'segment' ? projectById(p.parent) || p : p;
// Ce qu'un chantier peut dépenser : son propre acompte, puis sa part de la caisse libre du groupe
function btpShare(p) { const a = btpBySite(p), P = btpTop(p); return a ? btpFund(P) + Math.max(0, a.cash - btpHeld(a)) / Math.max(1, btpSites(a).length) : 0; }
function btpPay(p, v) { const a = btpBySite(p), P = btpTop(p); if (!a || !v) return; a.cash -= v; a.btp.cost += v; P.btpSpent = (P.btpSpent || 0) + v; }
// Ce que les chantiers coûtent vraiment, face au devis : la moyenne des douze derniers achevés (matériaux au prix payé, charrettes, retards)
function worksRatio() {
  const L = state.projects.filter(p => p.status === 'done' && p.type !== 'segment' && p.type !== 'road' && (statePaid(p) || p.btpPrice) && (p.btpSpent || p.spent) > 100).sort((a, b) => (b.endDay || 0) - (a.endDay || 0)).slice(0, 12).map(p => p.btpPrice ? (p.btpSpent - (p.btpMenSpent || 0) * (1 - 1 / BTP.men.pay)) / Math.max(1, p.btpPlan || p.btpEst) : p.spent / Math.max(1, projectPlan(p).total));
  return clamp((L.reduce((t, r) => t + clamp(r, 0.8, 2.5), 0) + BTP.ratio * 3) / (L.length + 3), 1, 2.2); // trois chantiers d'expérience au départ
}
// Le même calcul, d'abord sur les ouvrages du même genre : une entreprise connaît le vrai coût de ce qu'elle a déjà bâti, et sa marge reste celle qu'elle demande
function kindRatio(type) {
  const all = worksRatio(), L = []; for (let i = state.projects.length - 1; i >= 0 && L.length < 8; i--) { const p = state.projects[i]; if (p.type === type && p.btpPrice > 0 && p.status === 'done' && p.btpPlan > 100 && p.btpSpent > 100) L.push(clamp(p.btpSpent / p.btpPlan, 0.7, 2.5)); }
  return (L.reduce((t, r) => t + r, 0) + all) / (L.length + 1);
}
// ---------- Les ouvriers qualifiés que l'entreprise fait venir (25 décembre 2026) : quand aucun Q n'est libre au pays, elle en appelle du sien, à ses frais ----------
// Comme son technicien, ils ne s'installent pas : ils vivent au chantier, leur paie part chez eux, et ils rentrent quand le travail est fini.
const guestsOf = a => a.btp.men = a.btp.men || { here: 0, used: 0, idle: 0, want: 0, trips: [] };
const menComing = a => guestsOf(a).trips.reduce((t, k) => t + k.n, 0);
const menTrip = a => (BTP.men.trip[a.id] || 300);
const menWage = () => WAGES.Q * BTP.men.pay / WEEKS_PER_MONTH;
const localQ = () => Math.max(0, Math.floor(availableLabor('Q') - corpsAtWork('Q') - districtJobs('Q') - ((state.privateBuilders || {}).Q || 0) + 1e-9));
// Ce que le manque de Q ajoute à une offre : le voyage, et la moitié en plus de leur paie
function btpMenCost(a, ps) {
  const L = [].concat(ps).flatMap(p => p.type === 'road' ? (p.segments.length ? p.segments.map(projectById).filter(Boolean) : p.plan) : [p]).map(x => (x.labor || {}).Q).filter(Boolean); if (!L.length) return { n: 0, cost: 0 };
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
function btpMargin(a, n, works = 1) {
  const load = btpSites(a).length / Math.max(1, a.btp.regions.length * BTP.sitesPerT), home = a.home ? Math.max(0, a.home.load - 0.7) : 0;
  return clamp((BTP.margin[a.profile] || 0.2) - BTP.rivalCut * (n - 1) + BTP.loadUp * load + BTP.homeUp * home - Math.min(BTP.lotCutMax, BTP.lotCut * (works - 1)), BTP.marginMin, BTP.marginMax);
}
// ---------- Qui commande, et ce qui passe par un appel d'offres ----------
const tenderClient = p => p.agency ? 'agence' : p.district ? 'district' : p.private ? 'prive' : p.entType ? 'entreprise' : p.ownerPay ? 'societe' : 'etat';
function clientName(p) {
  return p.agency ? (agencyById(p.agency) || { name: 'Agence' }).name : p.district ? (districtById(p.district) || { name: 'District' }).name : p.private ? (firmById(p.firmId) || { name: 'Société fermée' }).name
    : p.entType ? (ENTERPRISES[p.entType] || { name: 'Entreprise publique' }).name : p.ownerPay ? (p.ownerPay === 'snd' ? DISTRIBUTION.name : p.ownerPay === 'snt' ? NATIONAL_TRANSPORT.name : (ownerAcctOf(p.ownerPay) || {}).name || 'Société publique') : `État, ${bureauName(p.ministry)}`;
}
// Au-dessus de BTP.from, bâtir est un métier : l'État, les districts, les entreprises publiques, les agences et les sociétés privées passent par un appel d'offres.
// Pas concernés : la pose d'une machine (l'Atelier la livre), et ce qu'une entreprise de travaux bâtit pour elle-même
function tenderDue(p) {
  if (p.btp || p.type === 'segment' || p.techKey || !worksOpen() || p.private && btpAll().some(a => a.firmId && a.firmId === p.firmId)) return false;
  if (p.estT === undefined) { if (p.type === 'road' && !(p.plan || []).length) return false; const v = Math.round(tenderPlan(p).total); if (p.status === 'draft') return Math.max(v, p.batchT || 0) > BTP.from; p.estT = v; }
  return Math.max(p.estT, p.batchT || 0) > BTP.from;
}
// Ce qu'un chantier coûtera à son client : son devis, ou le prix d'un marché quand il passe par une entreprise
const buildCost = v => v * worksRatio() * (v > BTP.from ? BTP.usual : 1);
const tenderCost = p => { const v = projectPlan(p).total; return tenderDue(p) ? v * worksRatio() * BTP.usual : v; };
// Un client autre que l'État : son chantier attend son appel d'offres au lieu de démarrer (launchProject)
function awaitTender(p) {
  const e = p.type === 'road' ? (p.plan.length ? null : 'Aucun tracé possible jusqu’à la destination.') : siteError(PROJECTS[p.type], cellAt(p.x, p.y), p); if (e) return e;
  tenderDue(p); p.status = 'queued'; p.await = state.day; p.blockers = ['attend son appel d’offres']; p.history.unshift({ day: state.day, msg: 'Au-dessus de ' + fmt(BTP.from) + ' : il part en appel d’offres.' }); return null;
}
const inTender = p => p.status === 'queued' && !!p.await; // le chantier d'un client autre que l'État, entre sa commande et la signature

// ---------- Les entreprises du continent ----------
// Une entreprise privée vit d'abord chez elle : ses chantiers de là-bas (home) lui donnent sa caisse, et la remplissent plus ou moins selon les années
const homeSpec = a => BTP.home[a.id];
function homeInit(a) { const H = homeSpec(a); if (H && !a.home) a.home = { cash: H.cash, base: H.cash, turn: H.turn, load: 0.8, months: [], sent: 0, back: 0, div: 0 }; }
function homeMonth(a) {
  const h = a.home; if (!h) return; const R = BTP.homeRun, r = makeRng(state.seed * 911 + [...a.id].reduce((t, c) => t * 31 + c.charCodeAt(0) | 0, 7) + Math.floor(state.day / 91) * 17), y = state.day / 365, ph = [...a.id].reduce((t, c) => t + c.charCodeAt(0), 0) % 60 / 10;
  h.load = clamp(0.8 + 0.25 * Math.sin((y + ph) * 2 * Math.PI / R.years) + (r() - 0.5) * 0.2, 0.4, 1.15);
  const full = h.turn * Math.pow(1 + R.grow, y) / 12, sales = full * h.load, m = clamp((BTP.margin[a.profile] || 0.2) + BTP.homeUp * (h.load - 0.8) * 2, BTP.marginMin, BTP.marginMax), res = sales * (1 - 1 / (1 + m)) - full * R.fixed;
  h.cash += res; const over = h.cash - h.base * 1.5; if (over > 0) { h.cash -= over; h.div += over; }
  h.months = [{ day: state.day, s: Math.round(sales), r: Math.round(res) }, ...h.months].slice(0, 24);
}
// L'argent passe d'une caisse à l'autre : de chez elle vers ses chantiers d'ici, et retour quand il ne sert plus
function homeSend(a, v) { const h = a.home; v = Math.min(v, h ? Math.max(0, h.cash) : 0); if (!(v > 1)) return 0; h.cash -= v; h.sent += v; a.cash += v; flow('goldIn', v); extIn('investment', v); return v; }
function homeBack(a) { const h = a.home; if (!a.guest || !h) return; const v = btpFree(a) - BTP.homeRun.keep - btpSites(a).length * 2000; if (v < 500) return; a.cash -= v; h.cash += v; h.back += v; flow('goldOutPrivate', v); extOut('houseProfit', v); }
function guestsWeek() {
  const L = state.btpGuests = state.btpGuests || [], y = gameDate().getUTCFullYear();
  for (const G of BTP.guests) if (y >= G.from && !L.some(a => a.id === G.id)) {
    L.push({ id: G.id, guest: true, name: G.name, origin: G.origin, profile: G.profile, cash: 0, born: state.day, btp: { regions: [], cls: G.cls, done: 0, onTime: 0, streak: 0, sales: 0, cost: 0, penalties: 0, born: state.day, names: {} } });
    addLog(`${G.name}, entreprise de travaux et Atelier ${affDe(G.origin)}, répondra désormais à nos appels d’offres.`);
  }
  for (const a of btpAll()) homeInit(a);
}
const btpFree = a => a.cash - btpHeld(a) - btpSites(a).reduce((t, q) => t + btpNeed(q.btpEst || 0, (q.btpPrice || 0) * (q.btpShare ?? 1)), 0);
const btpLine = a => a.home ? Math.max(0, a.home.cash) * BTP.homeRun.line : 0; // ce que sa caisse de là-bas peut encore avancer
const guestShut = a => a.guest && relationOf(a.id.startsWith('irin') ? 'irin' : a.id) < BTP.homeRun.relMin;
// La filiale de travaux ouvre quand la loi l'admet ; le fondateur remet une fois son groupe à flot, avec son argent
function btpOpen(a) {
  a.btp = { regions: [], cls: 1, done: 0, onTime: 0, streak: 0, sales: 0, cost: 0, penalties: 0, born: state.day, names: {} };
  const v = Math.max(0, ATELIERS.capital - a.cash);
  if (v > 1) { a.cash += v; a.capital += v; flow('goldIn', v); extIn('investment', v); }
  addLog(`${a.name} ouvre une entreprise de travaux${v > 1 ? ` ; ses fondateurs y mettent ${fmt(Math.round(v))} venus de l’étranger` : ''}. Elle répondra aux appels d’offres de l’État.`);
}
// Une réponse à un appel d'offres, ou rien. ps : l'ouvrage, ou les ouvrages du lot ; s : la part du prix versée au fil du chantier ; le reste, l'entreprise l'avance
function btpBid(a, ps, plan, R, n, s = 1, solo = true) {
  const B = a.btp, L = [].concat(ps), here = B.regions.includes(R); if (!here && B.regions.length >= Object.keys(PROG.regions).length || guestShut(a)) return null;
  if (btpSites(a).filter(q => projectRegion(q) === R).length + L.length > BTP.sitesPerT * (a.home && a.home.load > 1 ? 0.6 : 1) || solo && plan.total > btpMax(a)) return null;
  const men = btpMenCost(a, L), all = plan.total + men.cost, price = Math.round(all * (1 + btpMargin(a, n, L.length)) / 10) * 10, free = btpFree(a) + btpLine(a), need = btpNeed(all, price * s) + (here ? 0 : WAGES.T * BTP.techPay * 6) + (s < 1 ? ATELIERS.dry.keep : 0);
  if (solo && free < need) return null; // un ouvrage qu'elle avance se rembourse en dix ans : elle garde de quoi prendre d'autres marchés
  return { a, price, men, est: all, need, free: Math.max(0, free), weeks: Math.ceil(plan.minWeeks * BTP.slack * (1 + 0.1 * (L.length - 1)) + Math.max(BTP.startWeeks, supplyLead(L))) };
}
// Un consortium : une entreprise mène, une ou deux autres mettent leur part de l'argent. Ensemble elles prennent plus gros, et se partagent le gain ou la perte
function groupBids(ps, plan, R, n) {
  const C = btpAll().map(a => btpBid(a, ps, plan, R, n, 1, false)).filter(b => b && b.free > 1000).sort((x, y) => y.free - x.free).slice(0, 6), out = [];
  for (const lead of C.slice(0, 3)) {
    const T = [lead]; for (const b of C) { if (b === lead) continue; if (T.length >= BTP.group.max || T.length > 1 && fits(T)) break; T.push(b); } if (T.length < 2 || !fits(T)) continue;
    const m = T.reduce((t, b) => t + b.price, 0) / T.length, price = Math.round(m * (1 + BTP.group.margin) / 10) * 10, need = btpNeed(lead.est, price), all = T.reduce((t, b) => t + b.free, 0);
    if (out.some(o => o.with.length === T.length - 1 && [o.a, ...o.with.map(w => w.a)].every(a => T.some(b => b.a === a)))) continue;
    out.push({ ...lead, price, need, weeks: Math.max(...T.map(b => b.weeks)), with: T.slice(1).map(b => ({ a: b.a, s: Math.round(b.free / all * 100) / 100 })) });
  }
  function fits(T) { return T.reduce((t, b) => t + btpMax(b.a), 0) * BTP.group.size >= plan.total && T.reduce((t, b) => t + b.free, 0) >= Math.max(...T.map(b => b.need)); }
  return out;
}
function lotBids(ps, plan, R) {
  const able = btpAll().map(a => btpBid(a, ps, plan, R, 1)).filter(Boolean), n = able.length, solo = able.map(b => btpBid(b.a, ps, plan, R, n) || b), G = n < 2 || plan.total > BTP.group.over ? groupBids(ps, plan, R, Math.max(1, n)) : [];
  return [...solo, ...G].sort((x, y) => x.price - y.price);
}
const btpWhyNone = (p, plan, R) => { const L = btpAll(); return !L.length ? 'aucune entreprise de travaux n’est encore là' : plan.total > Math.max(0, ...L.map(btpMax)) * BTP.group.size * 2 ? 'l’ouvrage est trop gros pour les entreprises d’aujourd’hui' : L.every(a => btpSites(a).filter(q => projectRegion(q) === R).length >= BTP.sitesPerT) ? 'leurs techniciens sont pris dans cette région' : 'aucune n’a de quoi avancer les travaux'; };

// ---------- Chaque semaine : ouvrir les appels d'offres, choisir, payer ----------
function btpWeek() {
  aidWeek();
  if (worksOpen()) {
    if (!state.ateliers) ateliersInit();
    for (const a of ateliers()) if (!a.btp && !a.local) btpOpen(a);
    guestsWeek();
    const Q = worksOrder().filter(p => p.status === 'queued' && !waitsRoad(p)); state.worksCells = state.worksCells || {};
    if (!state.worksCellsSet) for (const p of Q) { const R = projectRegion(p); if (!worksCells(R) && (worksLaw() !== 'regie' || tenderDue(p))) setCells(R, 1); }
    tendersOpen(Q); tendersClose();
  } else for (const p of state.projects) if (p.tender) delete p.tender;
  for (const a of btpAll()) btpMonth(a);
  for (const p of state.projects) if (p.btp && p.type !== 'segment' && !p.btpClosed) contractWeek(p);
  for (const a of btpAll()) supplyWeek(a);
  const mi = Math.floor(state.day / 30.44); if (state.btpMonthIdx !== mi) { state.btpMonthIdx = mi; for (const a of btpAll()) { homeMonth(a); homeBack(a); } }
  heldRefresh();
}
const btpHaul = p => p.type === 'road' ? 0 : remoteHaul(p.materials, cellAt(p.x, p.y), projectPlan(p).total * 0.25); // un ouvrage loin des ports : ses charrettes, comptées à part
// Le devis d'un appel d'offres : ce que la commission apporte pour ce chantier n'est pas à payer
const tenderPlan = p => { const P = projectPlan(p), v = Object.entries(p.materials || {}).reduce((t, [m, q]) => t + Math.min(q, commissionCover(p, m)) * sndPrice(m), 0); return v > 0 ? { ...P, total: Math.max(P.labor, P.total - v) } : P; };
const lotPlan = (ps, ratio = kindRatio(ps[0].type)) => { const L = ps.map(p => { const P = tenderPlan(p); return { P, est: P.total * ratio + btpHaul(p) }; }); return { total: L.reduce((t, x) => t + x.est, 0), base: L.reduce((t, x) => t + x.P.total, 0), minWeeks: Math.max(...L.map(x => x.P.minWeeks)), each: L.map(x => x.est), bases: L.map(x => x.P.total) }; };
// ---------- Le registre : un marché, ses lots, toutes ses offres, ses versements, ses dates ----------
const tenderBook = () => state.tenderBook = state.tenderBook || { n: 0, list: [] };
const lotSize = () => BTP.lots[state.lotSize] || BTP.lots.mid;
function bookNew(ps, R, lots) {
  const B = tenderBook(), p = ps[0], d = gameDate(), r = { id: ++B.n, day: state.day, y: d.getUTCFullYear(), q: Math.floor(d.getUTCMonth() / 3) + 1, who: tenderClient(p), whoN: clientName(p), type: p.type, name: ps.length > 1 ? `${fmt(ps.length)} × ${p.type === 'expand' ? `agrandissement, ${lowerFirst(expandWhat(p))}` : p.name.split(' : ')[0].replace(/ \([^)]*\)/g, '')}` : p.name.replace(' (sur ordre, par l’entreprise)', ''), R, n: ps.length,
    lots: lots.map((L, i) => ({ i, ids: L.ps.map(x => x.id), at: L.ps.map(x => x.type === 'road' ? cellName(cellAt(x.dest.x, x.dest.y)) : cellName(cellAt(x.x, x.y))), est: Math.round(L.plan.total), hold: Math.round(L.hold || 0), status: 'open', bids: [], pays: [] })) };
  B.list.unshift(r); if (B.list.length > BTP.bookMax) B.list.length = BTP.bookMax;
  lots.forEach((L, i) => L.ps.forEach(x => { x.tender = { day: state.day, R, rec: r.id }; x.lotKey = r.id + ':' + i; x.history.unshift({ day: state.day, msg: `Appel d’offres n° ${fmt(r.id)} ouvert ${REGIONS_IN[R]}${lots.length > 1 ? `, lot ${fmt(i + 1)} sur ${fmt(lots.length)}` : ''} : réponses dans ${fmt(BTP.tenderWeeks)} semaines.` }); x.blockers = [`appel d’offres : réponses le ${shortDate(state.day + BTP.tenderWeeks * 7)}`]; }));
  return r;
}
const lotOf = p => { if (!p.lotKey) return null; const [id, i] = p.lotKey.split(':').map(Number), r = tenderBook().list.find(r => r.id === id); return r && r.lots[i] || null; };
const bidRow = b => ({ a: [b.a.id, ...(b.with || []).map(w => w.a.id)], n: [b.a.name, ...(b.with || []).map(w => w.a.name)], price: b.price, weeks: b.weeks });
// ---------- Ce que l'État a bloqué au compte Investissement : 80 % d'un marché dès son lancement, moins ce qui est déjà versé ----------
const heldFor = p => p.btpHold && !p.btpClosed && p.status !== 'stopped' ? Math.max(0, p.btpHold - (p.btpPaid || 0)) : 0;
function heldRefresh() { let v = 0; for (const r of (state.tenderBook || { list: [] }).list) { if (state.day - r.day > 400) break; if (r.who === 'etat') for (const L of r.lots) if (L.status === 'open') v += L.hold; } for (const p of state.projects) if (p.btpHold) v += heldFor(p); return (state.heldWorks = v); }
// Ce que le client doit avoir pour signer. L'État a déjà bloqué l'argent ; un district ou une entreprise publique doit en avoir 80 % ; une agence, un privé, le premier versement
function clientShort(p, price, all = price) {
  const k = tenderClient(p), first = all * BTP.pay[0], o = k === 'prive' ? firmById(p.firmId) : k === 'entreprise' ? enterpriseFor(p.entType) : k === 'societe' ? (p.ownerPay === 'snd' ? state.snd : p.ownerPay === 'snt' ? state.snt : ownerAcctOf(p.ownerPay)) : null;
  if (k === 'etat') return '';
  if (k === 'agence') { const a = agencyById(p.agency); return !a ? 'son agence a fermé' : a.cash < first ? 'la caisse de l’agence ne couvre pas le premier versement' : ''; }
  if (k === 'district') { const d = districtById(p.district); return !d ? 'son district n’existe plus' : d.cash - districtReserve(d) < all * BTP.hold ? `la caisse du district n’a pas 80 % du prix (${fmt(Math.round(Math.max(0, d.cash - districtReserve(d))))} sur ${fmt(Math.round(all * BTP.hold))})` : ''; }
  if (!o) return 'son client a fermé'; const need = k === 'entreprise' ? all * BTP.hold : first; return o.cash < need ? `la caisse du client ne couvre pas ${k === 'entreprise' ? '80 % du prix' : 'le premier versement'} (${fmt(Math.round(Math.max(0, o.cash)))} sur ${fmt(Math.round(need))})` : '';
}
const expandWhat = p => { const f = p.facilityId && facilityById(p.facilityId); return f ? FACILITIES[f.type].name : p.warehouseId ? 'Entrepôt' : 'Site'; };
const sameWork = p => p.type === 'road' ? '|' + p.id : p.type === 'expand' ? '|' + expandWhat(p) : '';
// Des ouvrages pareils, d'un même client et d'une même région, font un seul marché, découpé en lots
function lotsOf(ps) {
  const max = lotSize().max, ratio = kindRatio(ps[0].type), out = []; let cur = null;
  for (const p of ps) { const P = lotPlan([p], ratio); if (!cur || p.type === 'road' || cur.ps.length >= BTP.lotSites || cur.v + P.total > max) { cur = { ps: [], v: 0 }; out.push(cur); } cur.ps.push(p); cur.v += P.total; }
  return out.map(L => { const plan = lotPlan(L.ps, ratio); return { ps: L.ps, plan, hold: plan.total * BTP.usual * BTP.hold }; });
}
function tendersOpen(Q) {
  const noFunds = state.fundsShort || heldProjects('treasury').length > 0, room = {}, T = state.tenderStats = state.tenderStats || { open: 0, won: 0, none: 0 }, G = new Map(); heldRefresh();
  let cash = spendableCapital() - (state.pendingCapital || 0), cap = worksCapLeft();
  const add = (k, p) => { if (!G.has(k)) G.set(k, []); G.get(k).push(p); }, bad = p => p.type === 'road' ? (p.plan.length ? '' : 'son tracé manque') : siteError(PROJECTS[p.type], cellAt(p.x, p.y), p);
  for (const p of Q) { if (p.tender || p.noBid > state.day || worksLaw() === 'regie' && !tenderDue(p) || noFunds || cap <= 0 || ministryPaused(p.ministry) || bad(p)) continue; const R = projectRegion(p); if (room[R] === undefined) room[R] = cellRoom(R); if (room[R] >= 1) add(`etat|${p.ministry}|${p.type}|${R}${sameWork(p)}`, p); }
  for (const p of state.projects) { if (!inTender(p) || p.tender || p.noBid > state.day) continue; const e = bad(p); if (e) { p.blockers = [e]; if (state.day - p.await > BTP.waitMax * 7) { p.status = 'stopped'; p.endDay = state.day; } continue; } add(`${tenderClient(p)}|${p.agency || p.district || p.firmId || p.entType || p.ownerPay}|${p.type}|${projectRegion(p)}${sameWork(p)}`, p); }
  for (const [k, ps] of G) {
    const R = projectRegion(ps[0]), st = k.startsWith('etat|'); let lots = lotsOf(ps);
    if (st) { const ok = []; for (const L of lots) { if (room[R] < 1) break; if (L.hold > cash) { for (const p of L.ps) p.blockers = [`appel d’offres en attente : il faut bloquer ${fmt(Math.round(L.hold))} au compte Investissement (80 %), il en reste ${fmt(Math.round(Math.max(0, cash)))}`]; continue; } room[R]--; cash -= L.hold; ok.push(L); } lots = ok; }
    if (!lots.length) continue; T.open += lots.length; bookNew(lots.flatMap(L => L.ps), R, lots);
  }
  heldRefresh();
}
function tendersClose() {
  const noFunds = state.fundsShort || heldProjects('treasury').length > 0, T = state.tenderStats;
  for (const r of tenderBook().list) {
    if (state.day - r.day > (BTP.waitMax + BTP.tenderWeeks + 2) * 7) break; if (state.day - r.day < BTP.tenderWeeks * 7) continue;
    for (const L of r.lots) {
      if (L.status !== 'open') continue;
      const ps = L.ids.map(projectById).filter(p => p && p.status === 'queued' && p.tender && p.tender.rec === r.id), free = why => { for (const p of ps) { delete p.tender; p.lotKey = null; if (why) p.blockers = [why]; } };
      if (!ps.length) { L.status = 'stop'; L.why = 'retiré par son client'; continue; } if (noFunds && r.who === 'etat') continue;
      const plan = lotPlan(ps), bids = lotBids(ps, plan, r.R), win = bids[0]; L.bids = bids.map(bidRow); L.closed = state.day;
      if (!win) {
        const why = btpWhyNone(ps[0], plan, r.R); L.status = 'none'; L.why = why; T.none++; free(`appel d’offres sans réponse : ${why}`);
        for (const p of ps) { p.noBid = state.day + (r.who === 'etat' ? BTP.again : 4) * 7; p.noBidWhy = why; p.tries = (p.tries || 0) + 1; p.history.unshift({ day: state.day, msg: `Appel d’offres n° ${fmt(r.id)} sans réponse : ${why}.` }); if (p.await && p.tries >= BTP.tries) selfBuild(p, 'personne n’a répondu'); }
        continue;
      }
      const short = r.who === 'etat' ? win.price * BTP.pay[0] > spendableCapital() + L.hold - (state.pendingCapital || 0) ? 'l’État n’a pas de quoi verser l’acompte' : win.price * BTP.pay[0] > worksCapLeft() ? 'le plafond annuel des Travaux publics est atteint' : '' : clientShort(ps[0], win.price);
      if (short) { for (const p of ps) p.blockers = [`offres reçues, ${short}`]; L.wait = short; if (state.day - r.day > BTP.waitMax * 7) { L.status = 'none'; L.why = short; free(`appel d’offres annulé : ${short}`); for (const p of ps) { p.noBid = state.day + BTP.again * 7; if (p.await) selfBuild(p, short); } } continue; }
      if (awardLot(ps, win, bids, plan, r.R, r, L)) T.won++; else { L.status = 'stop'; L.why = 'le terrain ne convient plus'; for (const p of ps) if (p.status === 'queued') { delete p.tender; p.lotKey = null; p.noBid = state.day + 28; } }
    }
  }
}
// Personne n'a répondu deux fois, ou le client n'a pas l'argent d'un marché : il embauche lui-même, à son rythme
function selfBuild(p, why) { delete p.await; delete p.tender; const e = launchProject(p, true); if (e) { p.await = state.day; p.blockers = [e]; p.noBid = state.day + 28; return; } p.history.unshift({ day: state.day, msg: `Le client bâtit lui-même : ${why}.` }); }
function awardLot(ps, win, bids, plan, R, r, L) {
  let ok = 0; const each = plan.each || [plan.total], sum = each.reduce((t, v) => t + v, 0) || 1; L.hold = 0;
  { const a = win.a, need = win.need + 0 - Math.max(0, btpFree(a)); let left = Math.max(0, need); for (const w of win.with || []) { w.put = Math.min(win.need * w.s, Math.max(0, btpFree(w.a)) + btpLine(w.a)); const miss = w.put - Math.max(0, btpFree(w.a)); if (miss > 0) homeSend(w.a, miss); w.put = Math.min(w.put, Math.max(0, w.a.cash)); left -= w.put; } if (left > 0) homeSend(a, left); }
  ps.forEach((p, i) => { const k = each[i] / sum; if (awardTender(p, { ...win, price: Math.round(win.price * k / 10) * 10, est: win.est * k, men: win.men && win.men.n && i === 0 ? win.men : null, with: (win.with || []).map(w => ({ ...w, put: (w.put || 0) * k })) }, bids, { total: each[i], base: (plan.bases || [plan.base])[i] }, R, L)) ok++; });
  if (!ok) return false;
  Object.assign(L, { status: 'run', win: 0, name: bidRow(win).n.join(' et '), firm: win.a.id, price: win.price, weeks: win.weeks, start: state.day, due: state.day + win.weeks * 7 }); delete L.wait;
  addLog(`Appel d’offres n° ${fmt(r.id)}${r.lots.length > 1 ? `, lot ${fmt(L.i + 1)}` : ''} (${r.name}) : ${L.name} ${win.with && win.with.length ? 'emportent' : 'emporte'} le marché, ${fmt(win.price)}.`);
  return true;
}
function awardTender(p, win, bids, plan, R, L = null) {
  const a = win.a, was = p.await; p.btp = a.id; delete p.tender; delete p.await;
  const err = launchProject(p, true); if (err) { p.btp = null; if (was) p.await = was; p.blockers = [err]; return false; }
  if (!a.btp.regions.includes(R)) { a.btp.regions.push(R); addLog(`${a.name} installe un technicien ${REGIONS_IN[R]} : il y suivra jusqu’à ${fmt(BTP.sitesPerT)} chantiers.`); }
  Object.assign(p, { btpPrice: win.price, btpEst: win.est || plan.total, btpPlan: plan.base, btpMen: win.men && win.men.n ? win.men : null, btpMenSpent: 0, btpPaid: 0, btpSpent: 0, btpStep: 0, btpDue: state.day + win.weeks * 7, btpBids: bids.map(b => ({ a: b.a.id, price: b.price })) });
  if (tenderClient(p) === 'etat') p.btpHold = win.price * BTP.hold;
  if (win.with && win.with.length) { p.btpGroup = win.with.map(w => ({ a: w.a.id, s: w.s, put: w.put || 0 })); p.btpPut = 0; for (const g of p.btpGroup) { const b = btpFirm(g.a); g.put = Math.min(g.put, Math.max(0, b.cash)); b.cash -= g.put; a.cash += g.put; p.btpPut += g.put; } }
  if (!L) { const r = bookNew([p], R, [{ ps: [p], plan: { total: win.est || plan.total } }]); delete p.tender; L = r.lots[0]; Object.assign(L, { status: 'run', bids: bids.map(bidRow), win: 0, name: a.name, firm: a.id, price: win.price, weeks: win.weeks, closed: state.day, start: state.day, due: p.btpDue }); addLog(`${p.name} : ${a.name} emporte le marché, ${fmt(win.price)}.`); }
  contractPay(p, 0); p.blockers = []; p.history.unshift({ day: state.day, msg: `Marché confié à ${bidRow(win).n.join(' et ')} pour ${fmt(win.price)}, livraison le ${shortDate(p.btpDue)}${bids.length > 1 ? ` (${fmt(bids.length)} offres)` : ' (une seule offre)'}.` });
  return true;
}
// Un versement du client : 30 % à la signature, 30 % à la moitié, 40 % à la livraison (moins les pénalités). Rend false s'il n'a pas l'argent : le retard se note au registre
function contractPay(p, k, cut = 0) {
  const a = btpBySite(p), v = Math.max(0, p.btpPrice * (p.btpShare ?? 1) * BTP.pay[k] - cut), who = tenderClient(p), L = lotOf(p); if (!a || !(v > 0)) { p.btpStep = k + 1; return true; }
  const late = p.btpWait || 0, max = late > (who === 'agence' ? BTP.waitMax : BTP.payWait), o = who === 'prive' ? firmById(p.firmId) : who === 'entreprise' ? enterpriseFor(p.entType) : null;
  const can = who === 'etat' ? k === 0 || max || spendableCapital() - (state.pendingCapital || 0) + heldFor(p) >= v : who === 'district' ? (districtById(p.district) || { cash: Infinity }).cash >= v : who === 'agence' ? max || (agencyById(p.agency) || { cash: Infinity }).cash >= v || k === 0 : who === 'prive' ? !!o && (max || k === 0 || o.cash >= v) : max || k === 0 || !o || o.cash >= v;
  if (!can) { p.btpWait = late + 1; if (L) L.payLate = (L.payLate || 0) + 1; return false; }
  p.btpWait = 0; p.btpStep = k + 1; a.cash += v; a.btp.sales += v; p.btpPaid += v; p.spent = (p.spent || 0) + v; if (L) L.pays.push([state.day, Math.round(v)]);
  if (who === 'etat') { state.pendingCapital += v; noteWorksSpend(v, p.ministry); heldRefresh(); } else { const b = p.btp; p.btp = null; payProject(p, v); p.btp = b; }
  return true;
}
// La fin d'un marché en consortium : chacun reprend sa mise, avec sa part du gain ou de la perte
function groupSettle(p) {
  if (!p.btpGroup || p.btpSettled) return; p.btpSettled = true; const a = btpBySite(p), r = (p.btpPaid || 0) - (p.btpSpent || 0); if (!a) return;
  for (const g of p.btpGroup) { const b = btpFirm(g.a), v = g.put + g.s * r; if (!b) continue; a.cash -= v; b.cash += v; const gain = g.s * r; b.btp.shared = (b.btp.shared || 0) + gain; a.btp.shared = (a.btp.shared || 0) - gain; }
  p.btpPut = 0;
}
function lotEnd(p) {
  const L = lotOf(p); if (!L) return; const ps = L.ids.map(projectById).filter(Boolean); if (ps.some(q => q.btpPrice && !q.btpClosed)) return;
  const done = ps.filter(q => q.status === 'done'); L.status = done.length ? 'done' : 'stop'; L.end = Math.max(p.endDay || state.day, ...done.map(q => q.endDay || 0)); L.late = Math.max(0, ...ps.map(q => q.btpLate || 0)); L.cut = Math.round(ps.reduce((t, q) => t + (q.btpCut || 0), 0)); L.real = Math.round(ps.reduce((t, q) => t + (q.btpSpent || 0), 0)); if (!done.length) L.why = L.why || 'chantier abandonné';
}
function contractWeek(p) {
  const a = btpBySite(p); if (!a) { p.btp = null; return; }
  if (p.status === 'stopped' || p.private && !firmById(p.firmId)) { groupSettle(p); p.btpClosed = true; lotEnd(p); return; }
  if (p.btpStep === 1 && p.status !== 'done' && (p.progress >= 0.5 || (p.btpSpent || 0) >= p.btpEst * 0.5)) contractPay(p, 1); // à la moitié des travaux, ou quand la moitié du devis est déjà en matériaux sur place
  if (p.status === 'done') {
    const B = a.btp, late = Math.max(0, (p.endDay || state.day) - p.btpDue);
    if (p.btpLate === undefined) {
      p.btpLate = late; B.done++; if (late <= 0) { B.onTime++; if (++B.streak >= BTP.upEvery && B.cls < BTP.sizes.length - 1) { B.cls++; B.streak = 0; addLog(`${a.name} a livré ${fmt(BTP.upEvery)} chantiers à l’heure : elle peut prendre des ouvrages ${isFinite(btpMax(a)) ? `jusqu’à ${fmt(btpMax(a))}` : 'de toute taille'}.`); } } else B.streak = 0;
      addLog(`${p.name} : livré par ${a.name}${late > 0 ? `, ${fmt(Math.ceil(late / 7))} semaine${late > 7 ? 's' : ''} de retard` : ', à l’heure'}.`);
    }
    if (p.btpStep === 1 && !contractPay(p, 1)) return;
    const cut = p.btpPrice * Math.min(BTP.lateMax, late * BTP.latePerDay); if (p.btpStep === 2 && !contractPay(p, 2, cut)) return;
    B.penalties += cut; p.btpCut = cut; groupSettle(p); p.btpClosed = true; lotEnd(p); return;
  }
  // Un chantier que l'entreprise ne peut plus payer revient à son client : ce qui est bâti reste, le contrat s'arrête
  const run = p.type === 'road' ? p.segments.map(projectById).some(s => s && s.working) : p.working; p.btpStill = run ? 0 : (p.btpStill || 0) + 1;
  if (!run && btpShare(p) < 50) homeSend(a, Math.min(btpLine(a), Math.max(500, (p.btpEst || 0) * (1 - p.progress) * 0.3)));
  if (p.btpStill > BTP.stallWeeks && btpShare(p) < 50) {
    groupSettle(p); for (const s of p.segments || []) { const q = projectById(s); if (q && q.status !== 'done') q.btp = null; }
    const L = lotOf(p); if (L) L.why = `${a.name} n’avait plus de quoi payer`; p.btpClosed = true; lotEnd(p); p.btp = null; p.btpStill = 0; if (p.camp) p.camp.occupants = 0; a.btp.dropped = (a.btp.dropped || 0) + 1; a.btp.streak = 0; const to = tenderClient(p) === 'etat' ? 'les Travaux publics reprennent' : 'son client reprend'; p.history.unshift({ day: state.day, msg: `${a.name} n’a plus de quoi payer : ${to} le chantier.` }); addLog(`${p.name} : ${a.name} abandonne, ${to}.`);
  }
}
// ---------- Les matériaux : l'entreprise fait venir elle-même ce que le pays ne produit pas, et garde son stock au port (décision de l'auteur, 25 décembre 2026) ----------
const worksOwner = o => typeof o === 'string' && o.startsWith('works:') ? btpFirm(o.slice(6)) : null;
function worksSite(a, make = false) {
  const C = centralState(), d = portDepot(), i = [...ATELIERS.founders, ...BTP.guests].findIndex(x => x.id === a.id), id = -72000000 - Math.max(0, i); let z = C.sites.find(s => s.id === id);
  if (!z && make) { z = { id, kind: 'works', atelier: a.id, works: a.id, name: `Stock ${dePlaceName(a.name)}`, depotId: d.id, x: d.x, y: d.y, paid: {}, paidCost: {}, out: {}, specs: [], bids: {} }; C.sites.push(z); }
  return z || null;
}
const dePlaceName = n => /^[AEIOUÉÈÊẸỌ]/i.test(n) ? `d’${n}` : `de ${n}`;
const worksStock = (a, g) => { const z = worksSite(a); return z ? Math.max(0, z.paid[g] || 0) : 0; };
const worksSea = (a, g) => sumQty(state.ships, s => s.owner === 'works:' + a.id && s.good === g && s.status !== 'done');
const worksGood = g => GOODS[g] && !GOODS[g].well && !GOODS[g].fleet && !GOODS[g].migrants && !GOODS[g].perishable && !GOODS[g].exportOnly && !GOODS[g].localOnly && g !== 'machines' && g !== 'food';
const worksCovers = (p, g) => { const a = btpBySite(p); return !!a && worksGood(g) && worksStock(a, g) + worksSea(a, g) > 0.5; }; // son stock ou son navire y pourvoit : le chantier ne le demande pas à la bourse
// Le navire le moins cher, d'un pays qui vend ce bien
function supplyRoute(g) {
  if (regimeOf(g) === 'closed' || state.importBlocked && state.importBlocked[g]) return null; let best = null;
  for (const r in ROUTES) { if (ROUTES[r].mode !== 'sea' || !sellsAt(r, g) || !routeOpen(r)) continue; const c = importQuote(g, 10, r).cost / 10; if (!best || c < best.unit) best = { r, unit: c }; } return best;
}
const madeHere = g => localOutput(g) > 1e-6;
const unsoldHere = g => sellersOf(g).reduce((t, e) => t + (e.unsold[g] || 0), 0);
// Le pays ne suffit pas : personne n'en produit, trop peu, ou plus cher que le navire. La loi « Acheter au pays d'abord » ne laisse que la première raison
function supplyAbroad(g, need) { const w = supplyRoute(g); if (!w) return null; if (!madeHere(g)) return w; if (localLaw()) return null; return localOutput(g) * BTP.supply.localWeeks + unsoldHere(g) < need * BTP.supply.localShare || marketPrice(g) > w.unit * BTP.supply.dear ? w : null; }
const siteLeft = (p, g) => { const z = chantierSiteOf(p); return Math.max(0, (p.materials[g] || 0) - (p.consumed[g] || 0) - commissionCover(p, g) - (z ? ownedBy(z, g) : 0)); };
// Les semaines d'attente de ses matériaux, promises dans l'offre : la traversée, s'il faut un navire
function supplyLead(ps) { let w = 0; for (const p of ps) if (p.materials && p.materials.machines > 0) { const q = projectMachineQuote(p); w = Math.max(w, q ? (q.due - state.day) / 7 + 3 : ATELIERS.autoMaxWeeks); } /* ses machines viennent des Ateliers, à leur date */ for (const p of ps) for (const M of p.type === 'road' ? p.plan : [p]) for (const g in M.materials || {}) { if (!worksGood(g) || !(M.materials[g] > 0)) continue; const x = supplyAbroad(g, M.materials[g]); if (x) w = Math.max(w, orderedLeadWeeks(x.r) + 2); } return w; }
function supplyWeek(a) {
  const P = state.projects.filter(p => p.btp === a.id && p.materials && p.type !== 'road' && (p.status === 'active' || p.type === 'segment' && p.status === 'queued')), S = BTP.supply, need = {}, z0 = worksSite(a);
  for (const p of P) for (const g in p.materials) if (worksGood(g)) need[g] = (need[g] || 0) + siteLeft(p, g);
  // 1. Du port aux chantiers : ce qu'ils consommeront dans les semaines qui viennent
  if (z0) for (const p of P) { if (p.status !== 'active' || !p.depotId) continue; const z = chantierSiteOf(p), d = depotById(p.depotId), from = depotById(z0.depotId); if (!z || !d || !from) continue;
    for (const g in p.materials) { const have = Math.min(Math.max(0, z0.paid[g] || 0), Math.max(0, (from.stock[g] || 0) - promisedFrom(from, g))); if (!(have > 0.01)) continue; const want = Math.min(siteLeft(p, g), Math.max(0, chantierWant(p, g) - ownedBy(z, g) - contractIncoming(z, g))); if (!(want > 0.01)) continue;
      const q = Math.min(have, lotUp(g, want)), c = (z0.paidCost[g] || 0) * q / z0.paid[g], T = btpTop(p); z0.paid[g] -= q; z0.paidCost[g] = Math.max(0, (z0.paidCost[g] || 0) - c); z.paidCost[g] = (z.paidCost[g] || 0) + c; T.btpSpent = (T.btpSpent || 0) + c; a.btp.cost += c; need[g] = Math.max(0, need[g] - q);
      if (from.id === d.id) z.paid[g] = (z.paid[g] || 0) + q; else { z.out[g] = (z.out[g] || 0) + q; state.transports.push({ id: state.nextId++, good: g, qty: q, total: q, from: from.id, to: d.id, project: p.id, facility: null, siteTo: z.id, blocked: null }); } } }
  // 2. Du dehors au port : un navire par bien et par mois, payé de sa caisse, sa caisse de là-bas avançant ce qui manque
  for (const g in need) {
    const left = need[g] * (1 + S.spare) - worksStock(a, g) - worksSea(a, g); if (!(left > 0) || !(need[g] > worksStock(a, g) + worksSea(a, g) + 0.01) || state.ships.some(s => s.owner === 'works:' + a.id && s.good === g && state.day - s.orderDay < S.everyDays)) continue;
    const w = supplyAbroad(g, need[g]); if (!w) continue; let q = Math.ceil(left); const cost = q * w.unit; if (cost < S.min && need[g] * w.unit < S.min * 0.4) continue;
    if (cost > a.cash * S.cash) homeSend(a, Math.min(btpLine(a), cost / S.cash - Math.max(0, a.cash))); q = Math.min(q, Math.floor(Math.max(0, a.cash) * S.cash / w.unit)); if (q < 1) continue; worksImport(a, g, q, w.r);
  }
}
function worksImport(a, g, q, r) {
  const Q = importQuote(g, q, r), P = state.port, per = IMPORT.shipCapacityT / GOODS[g].tons; worksSite(a, true);
  a.cash -= Q.cost; a.btp.supply = (a.btp.supply || 0) + Q.cost; flow('customs', Q.customs); if (Q.customsLost > 0) { flow('customsLost', Q.customsLost); if (state.defense) state.defense.leak = (state.defense.leak || 0) + Q.customsLost; }
  flow('goldOutPrivate', Q.value + Q.freight); extOut('imports', Q.value + Q.freight); worldTrade(Q.route, g, -q); gflow(g, 'importPrivate', q);
  for (let left = q; left > 0.5; left -= per) state.ships.push({ id: state.nextId++, name: IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length], good: g, qty: Math.min(left, per), orderDay: state.day, arriveDay: Q.arriveDay, status: Q.orderWeeks > 0 ? 'order' : 'sea', orderUntil: state.day + Q.orderWeeks * 7, route: Q.route, owner: 'works:' + a.id, land: false, forDepot: null, portId: P.depotId, unitCost: Q.cost / q });
  addLog(`${a.name} fait venir ${cargo(g, q)} de ${ROUTES[Q.route].name} pour ses chantiers : ${madeHere(g) ? 'le pays n’en produit pas assez' : 'le pays n’en produit pas'}.`);
}
const worksFee = (o, fee) => { const a = worksOwner(o); if (a) { a.cash -= fee; a.btp.cost += fee; } };
function worksReceive(s, n, P) { const a = worksOwner(s.owner), port = depotById(P.depotId), z = a && worksSite(a, true); port.stock[s.good] = (port.stock[s.good] || 0) + n; if (!z) { sndReceive(s.good, n, s.unitCost || 0); return; } z.depotId = port.id; z.paid[s.good] = (z.paid[s.good] || 0) + n; z.paidCost[s.good] = (z.paidCost[s.good] || 0) + n * (s.unitCost || 0); }
// Une entreprise qui ferme : la Société rachète son stock, au plus au prix du marché
function worksStockSell(a) { const z = worksSite(a), d = z && depotById(z.depotId); if (!z) return; for (const g in z.paid) { const q = Math.min(Math.max(0, z.paid[g] || 0), d ? Math.max(0, d.stock[g] || 0) : 0); if (!(q > 1e-6)) continue; const u = marketPrice(g) * 0.7; state.snd.cash -= q * u; sndReceive(g, q, u); txn(state.snd, 'buy', -q * u, g, q, a.name); a.cash += q * u; } centralState().sites = centralState().sites.filter(s => s !== z); }
// Partie antérieure (SAVE_VERSION 115) : les marchés déjà passés entrent au registre ; un appel d'offres ouvert se rouvre sous la nouvelle règle
function migrateTenders() {
  const B = state.tenderBook = { n: 0, list: [] };
  for (const p of state.projects) if (p.tender) { delete p.tender; p.blockers = ['appel d’offres à rouvrir']; }
  for (const p of state.projects.filter(p => p.btpPrice > 0 && p.type !== 'segment').sort((a, b) => (a.startDay || 0) - (b.startDay || 0))) {
    const d = dateOf(p.startDay || 0), a = btpFirm(p.btp || ((p.btpBids || [])[0] || {}).a), nm = id => (btpFirm(id) || { name: 'Entreprise fermée' }).name, end = p.status === 'done' || p.status === 'stopped' || p.btpClosed;
    B.list.unshift({ id: ++B.n, day: Math.max(0, (p.startDay || 0) - BTP.tenderWeeks * 7), y: d.getUTCFullYear(), q: Math.floor(d.getUTCMonth() / 3) + 1, who: tenderClient(p), whoN: clientName(p), type: p.type, name: p.name, R: projectRegion(p), n: 1, lots: [{ i: 0, ids: [p.id], at: [cellName(cellAt(p.x, p.y))], est: Math.round(p.btpEst || 0), hold: 0, status: p.btpClosed ? p.status === 'done' ? 'done' : 'stop' : 'run',
      bids: (p.btpBids || []).map(b => ({ a: [b.a], n: [nm(b.a)], price: b.price, weeks: 0 })), win: 0, name: a ? a.name : '—', firm: a && a.id, price: p.btpPrice, start: p.startDay || 0, due: p.btpDue, end: end ? p.endDay : undefined, late: p.btpLate || 0, cut: 0, real: Math.round(p.btpSpent || 0), pays: [], paid: Math.round(p.btpPaid || 0) }] }); p.lotKey = B.n + ':0';
  }
  addLog(`Au-dessus de ${fmt(BTP.from)}, tout chantier du pays passe par un appel d’offres, public ou privé. Trois entreprises de Miji y répondent aussi. L’État bloque 80 % du montant d’un marché dès son lancement.`);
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
    check() { const q = worksOrder().filter(p => p.status === 'queued' && !p.tender).length; return worksLaw() === 'regie' && founded('works') && voletWritten('works.construction') && !lawWait('construction') && q >= BTP.askQueue ? [{ prio: 57, v: q, d: { n: fmt(q), s: fmt(worksSlots().n) } }] : []; },
    title: () => 'Ouvrir les chantiers aux entreprises',
    open: ['{n} chantiers attendent leur tour, et nous n’en menons que {s} à la fois.', 'la file compte {n} chantiers. Avec nos seuls techniciens, elle ne se videra pas.'],
    cause: () => `Un chantier de l’État occupe un de nos techniciens. Une entreprise vient avec les siens, un par région, et en suit ${fmt(BTP.sitesPerT)} à la fois.`,
    after: () => [['En attendant', 'des ouvrages payés au budget, et jamais commencés']],
    options: () => [lawLever('construction', { 'works.construction': 'mixte' }, 'L’État et les entreprises', `Les gros chantiers partent déjà en appel d’offres ; les petits que nos équipes ne prennent pas suivraient. Une cellule de marchés publics coûte ${fmt(Math.round(cellCost()))} par mois et suit ${fmt(BTP.cell.projects)} chantiers.`),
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
