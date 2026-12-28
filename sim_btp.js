'use strict';
// Rasi – les entreprises de travaux (24 décembre 2026) : la loi sur la construction, les cellules de marchés publics par région, les appels d'offres,
// les contrats payés en trois fois, et les techniciens prêtés par un pays. Valeurs : BTP (data_construction.js).
// Chaque Atelier ouvre une filiale de travaux : sa caisse est celle du groupe. L'entreprise achète les matériaux et embauche elle-même ; l'État paie un prix ferme.

// ---------- La loi : qui bâtit ----------
const worksLaw = () => chosenOption('works', 'construction') || FOUNDING_CHOICES.works.construction.default; // regie, mixte, entreprises
const worksOpen = () => founded('works'); // au-dessus de BTP.from, un appel d'offres ; sauf les chantiers directs de l'État sous « Office seul » (Charles, 27 décembre 2026 ; sim_locales.js)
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
const btpAll = () => [...ateliers().filter(a => a.btp && !a.btp.shop), ...(state.btpGuests || [])]; // les filiales des Ateliers d'ici, et les entreprises des régions du continent
const btpFirm = id => (state.btpGuests || []).find(a => a.id === id) || ateliers().find(a => String(a.id) === String(id)) || null;
const btpBySite = p => p.btp ? btpFirm(p.btp) : null;
const btpSites = a => state.projects.filter(p => p.btp === a.id && p.status === 'active' && p.type !== 'segment');
const btpFund = p => Math.max(0, (p.btpPaid || 0) + (p.btpPut || 0) + (p.btpBon || 0) - (p.btpSpent || 0)); // ce que le client a versé pour ce chantier, la mise de ses associés et ses bons, pas encore dépensés
const btpLots = a => state.projects.filter(p => (p.sub || p.btp) === a.id && p.status === 'active' && p.type !== 'segment' && p.btpKind !== 'equip'); // ses chantiers de bâtisseur : la pose d'une machine ne prend pas de technicien
// Le travail de ses techniciens : un chantier en direct compte pour un, un chantier sous-traité pour un quart (règle de Charles, 26 décembre 2026) ; un technicien en suit donc cinq en direct, ou vingt sous-traités
const btpSubbed = a => state.projects.filter(p => (p.via === a.id || p.sub && p.btp === a.id) && p.status === 'active' && p.type !== 'segment' && p.btpKind !== 'equip');
const kindOf = a => BTP.kind[a.id] || null, kindInfo = a => BTP.kinds[kindOf(a)] || {};
// Un chantier revendu (p.via) : le client paie le tout, la loueuse garde l'écart (viaGap), la locale reçoit son prix
const fullPrice = p => (p.btpPrice || 0) + (p.viaGap || 0), fullPaid = p => (p.btpPaid || 0) + (p.viaPaid || 0);
const btpUnits = (a, R = null) => { const at = p => R === null || projectRegion(p) === R; return btpLots(a).filter(at).length + btpSubbed(a).filter(at).length * BTP.locals.sub.tech; };
const btpHeld = a => a.btp ? btpSites(a).reduce((t, p) => t + btpFund(p), 0) : 0;
const btpTop = p => p.type === 'segment' ? projectById(p.parent) || p : p;
// Ce qu'un chantier peut dépenser : son propre acompte, puis sa part de la caisse libre du groupe
function btpShare(p) { const a = btpBySite(p), P = btpTop(p); return a ? btpFund(P) + Math.max(0, a.cash - btpHeld(a)) / Math.max(1, btpSites(a).length) : 0; }
function btpPay(p, v) { const a = btpBySite(p), P = btpTop(p); if (!a || !v) return; a.cash -= v; txn(a, 'site', -v, '', 0, p.name); a.btp.cost += v; P.btpSpent = (P.btpSpent || 0) + v; }
// Ce que les chantiers coûtent vraiment, face au devis : la moyenne des douze derniers achevés (matériaux au prix payé, charrettes, retards)
function worksRatio() {
  const L = state.projects.filter(p => p.status === 'done' && p.type !== 'segment' && p.type !== 'road' && p.btpKind !== 'equip' && (statePaid(p) || p.btpPrice) && (p.btpSpent || p.spent) > 100).sort((a, b) => (b.endDay || 0) - (a.endDay || 0)).slice(0, 12).map(p => p.btpPrice ? (p.btpSpent - (p.btpMenSpent || 0) * (1 - WAGES.Q / farWage('Q'))) / Math.max(1, p.btpPlan || p.btpEst) : p.spent / Math.max(1, projectPlan(p).total));
  return clamp((L.reduce((t, r) => t + clamp(r, 0.8, 2.5), 0) + BTP.ratio * 3) / (L.length + 3), 1, 2.2); // trois chantiers d'expérience au départ
}
// Le même calcul, d'abord sur les ouvrages du même genre : une entreprise connaît le vrai coût de ce qu'elle a déjà bâti, et sa marge reste celle qu'elle demande
function kindRatio(type) {
  const all = worksRatio(), L = []; for (let i = state.projects.length - 1; i >= 0 && L.length < 8; i--) { const p = state.projects[i]; if (p.type === type && p.btpKind !== 'equip' && p.btpPrice > 0 && p.status === 'done' && p.btpPlan > 100 && p.btpSpent > 100) L.push(clamp(p.btpSpent / p.btpPlan, 0.7, 2.5)); }
  return (L.reduce((t, r) => t + r, 0) + all) / (L.length + 1);
}
// ---------- Les ouvriers qualifiés que l'entreprise fait venir (25 décembre 2026) : quand aucun Q n'est libre au pays, elle en appelle du sien, à ses frais ----------
// Comme son technicien, ils ne s'installent pas : ils vivent au chantier, leur paie part chez eux, et ils rentrent quand le travail est fini.
const guestsOf = a => a.btp.men = a.btp.men || { here: 0, used: 0, idle: 0, want: 0, trips: [] };
const menComing = a => guestsOf(a).trips.reduce((t, k) => t + k.n, 0);
const menTrip = a => (BTP.men.trip[a.id] || 300);
const farWage = q => Math.max(BTP.far[q], WAGES[q] * 1.5); // la paie d'un étranger, par mois : jamais moins d'une fois et demie la nôtre
const menWage = () => farWage('Q') / WEEKS_PER_MONTH;
const localQ = () => Math.max(0, Math.floor(availableLabor('Q') + underOut('Q') - corpsAtWork('Q') - districtJobs('Q') - ((state.privateBuilders || {}).Q || 0) + 1e-9));
// Ce que le manque de Q ajoute à une offre : le voyage, et l'écart entre leur paie et la nôtre
function btpMenCost(a, ps) {
  const L = [].concat(ps).flatMap(p => p.type === 'road' ? (p.segments.length ? p.segments.map(projectById).filter(Boolean) : p.plan) : [p]).map(x => (x.labor || {}).Q).filter(Boolean); if (!L.length) return { n: 0, cost: 0 };
  if (homeBtp(a)) return { n: 0, cost: 0 };
  const top = Math.max(...L.map(x => x.max)), mm = L.reduce((t, x) => t + x.monthMen, 0), n = Math.max(0, top - localQ() - Math.max(0, guestsOf(a).here - guestsOf(a).used)); return { n, cost: mm * n / top * (farWage('Q') - WAGES.Q) + n * menTrip(a) };
}
function menWeek(a) {
  const M = guestsOf(a), X = BTP.men, c = MARKETS[a.id] ? MARKETS[a.id].name : a.origin;
  for (const k of M.trips.slice()) if (state.day >= k.arrive) { M.trips.splice(M.trips.indexOf(k), 1); M.here += k.n; addLog(`${a.name} : ${fmtP(k.n)} ouvrier${k.n > 1 ? 's' : ''} qualifié${k.n > 1 ? 's' : ''} ${affDe(c)} arrive${k.n > 1 ? 'nt' : ''} sur ses chantiers.`); }
  const rest = Math.max(0, M.here - M.used); if (rest > 0) { const v = rest * menWage(); a.cash -= v; txn(a, 'wages', -v, '', 0, 'ouvriers étrangers'); a.btp.cost += v; flow('goldOutPrivate', v); extOut('foreign', v); } // sans chantier cette semaine : payés quand même
  M.idle = rest > 0 ? M.idle + 1 : 0; if (M.idle > X.idle) { M.here -= rest; M.idle = 0; addLog(`${a.name} : ${fmtP(rest)} ouvrier${rest > 1 ? 's' : ''} qualifié${rest > 1 ? 's' : ''} rentre${rest > 1 ? 'nt' : ''} au pays, faute de chantier.`); }
  if (homeBtp(a)) return; const free = a.cash, each = menTrip(a) + menWage() * X.reserve, n = Math.min(M.want - menComing(a) - rest, Math.floor(free / each)); M.short = M.want - menComing(a) - rest > 0 && n < 1;
  if (n >= 1) { const v = n * menTrip(a); a.cash -= v; txn(a, 'wages', -v, '', 0, 'voyage des ouvriers'); a.btp.cost += v; flow('goldOutPrivate', v); extOut('foreign', v); M.trips.push({ n, arrive: state.day + X.weeks * 7 }); addLog(`${a.name} fait venir ${fmtP(n)} ouvrier${n > 1 ? 's' : ''} qualifié${n > 1 ? 's' : ''} ${affDe(c)}, à ses frais : aucun n’est libre chez nous.`); }
}
const menSay = p => { const a = btpBySite(p), M = a && guestsOf(a); return !M || homeBtp(a) ? 'aucun actif Q libre à embaucher' : M.trips.length ? `aucun qualifié libre chez nous : l’entreprise en fait venir ${fmtP(menComing(a))}, arrivée le ${shortDate(Math.min(...M.trips.map(k => k.arrive)))}` : M.short ? 'aucun qualifié libre, et l’entreprise n’a pas de quoi en faire venir' : 'aucun qualifié libre chez nous : l’entreprise en cherche au dehors'; };
// Ses techniciens (26 décembre 2026) : un pour cinq chantiers dans une région, un au moins ; plus de plafond. Elle prend d'abord un T libre du pays, au salaire du pays ; sinon il vient de chez elle, à farWage
const sitesPerTech = a => BTP.sitesPerT * (a.home && a.home.load > 1 ? 0.6 : 1) * dirPace(a, 'works'); // chez elle le carnet déborde, ou son directeur est parti : un technicien suit moins de chantiers
const btpTechsIn = (a, R, more = 0) => Math.max(1, Math.ceil((btpUnits(a, R) + more) / sitesPerTech(a) - 1e-9));
// Sa charge fixe (décision de Charles, 26 décembre 2026) : un D qui la dirige, et deux T au moins, payés même sans chantier
const coreT = a => homeBtp(a) ? 1 : kindInfo(a).T || BTP.core.T; // une maison de grands travaux garde une grosse équipe
const btpTechNeed = a => a.public ? officeTechNeed(a) : homeBtp(a) ? clamp(Math.ceil(btpLots(a).length / BTP.sitesPerT - 1e-9), 1, homeTechMax(a)) : Math.max(coreT(a), a.btp.regions.reduce((t, R) => t + btpTechsIn(a, R), 0));
const btpTechs = a => a.btp.techs = a.btp.techs || { home: 0, far: btpTechNeed(a) };
const chiefPay = a => { const h = btpTechs(a).chief; return h ? WAGES.D : homeBtp(a) ? 0 : farWage('D'); }; // une entreprise d'ici sans D libre : son patron la dirige lui-même
const fixedPay = a => { if (a.public) return officePay(a); const X = btpTechs(a), n = Math.max(1, X.home + X.far); return chiefPay(a) + coreT(a) * (X.home * WAGES.T + X.far * farWage('T')) / n; }; // par mois
// Ce qu'un chantier en porte dans son prix : la charge se partage sur les chantiers en main, cinq au moins
const fixedShare = (a, n, weeks) => fixedPay(a) * weeks / WEEKS_PER_MONTH * n / Math.max(BTP.core.sites, btpUnits(a) + n);
// Une entreprise d'ici (décision de Charles, 26 décembre 2026) : pas d'étrangers, et la priorité à l'embauche. : voir sim_locales.js
const homeBtp = a => !!a.national;
const localT = () => Math.max(0, Math.floor(freeActives('T') + 1e-9));
function techsWeek(a) {
  const X = btpTechs(a), need = btpTechNeed(a); let d = need - X.home - X.far;
  if (d < 0) { const k = Math.min(X.far, -d); X.far -= k; X.home = Math.max(0, X.home + d + k); }
  if (X.far + Math.max(0, d) > 0) { const k = Math.min(X.far + Math.max(0, d), localT()); if (k > 0) { X.home += k; const q = Math.min(X.far, k); X.far -= q; d -= k - q; updateLabor(); } } // un T d'ici remplace un étranger dès qu'il est libre
  if (d > 0 && homeBtp(a)) for (const b of btpAll()) { if (homeBtp(b) || d <= 0) continue; const Y = btpTechs(b), k = Math.min(d, Y.home); Y.home -= k; Y.far += k; X.home += k; d -= k; } // l'étrangère lui rend un technicien du pays, et en fait venir un
  if (homeBtp(a)) X.far = 0; else if (d > 0) X.far += d;
  if (!homeBtp(a)) techsSince(a);
  if (!X.chief && !homeBtp(a) && freeActives('D') >= 1) { X.chief = true; updateLabor(); }
  const D = chiefPay(a), far = (X.far * farWage('T') + (X.chief ? 0 : D)) / WEEKS_PER_MONTH, home = (X.home * WAGES.T + (X.chief ? D : 0)) / WEEKS_PER_MONTH, B = a.btp;
  if (far > 0) { a.cash -= far; txn(a, 'wages', -far, '', 0, 'techniciens étrangers'); flow('goldOutPrivate', far); extOut('foreign', far); } if (home > 0) { a.cash -= home; txn(a, 'wages', -home, '', 0, 'techniciens'); toHH('wages', home); } B.cost += far + home; B.gain = (B.gain || 0) - far - home;
}
const btpNeed = (total, price) => Math.max(0, total * BTP.margins - price * (BTP.pay[0] + BTP.pay[1])); // ce que l'entreprise avance avant le dernier versement
const btpMax = a => homeBtp(a) && !a.btp.cls ? BTP.locals.size : BTP.sizes[Math.min(BTP.sizes.length - 1, a.btp.cls)];
// Ce que cherche une entreprise d'ingénierie (décision de l'auteur, 25 décembre 2026) : elle baisse sa marge sur ce qu'elle aime, et celles qui visent la bonne marge ne descendent pas sous leur plancher ailleurs
const tasteOf = a => BTP.taste[a.id] || null;
function workTags(p, R = projectRegion(p)) {
  const e = (PROJECTS[p.type] || {}).effect || {}, k = workKind(p), out = [], M = Object.entries(p.materials || {}), all = M.reduce((t, [g, q]) => t + q * (GOODS[g].importPrice || 0), 0), road = p.type === 'road', rail = p.type === 'railLine';
  if (road) out.push('road'); if (rail) out.push('rail'); if (e.quay) out.push('port'); if (k === 'turnkey' && projectPlan(p).total > BTP.heavy) out.push('heavy'); if (k === 'turnkey' || BUILDING.natures.workshop.types.includes(e.facility)) out.push('plant'); if (k !== 'works') out.push('equip');
  if (all > 0 && ((p.materials.iron || 0) * GOODS.iron.importPrice) / all >= BTP.ironShare) out.push('iron'); if (e.town || e.houses || e.renew || e.main || e.link) out.push('home'); if (!road && !rail && k !== 'equip') out.push('build'); if (R === 'plateau') out.push('plateau'); return out;
}
const likesWork = (a, ps) => { const T = tasteOf(a), p = T && ps && ps[0]; return !!p && workTags(p).some(k => T.like.includes(k)); };
const tasteCut = (a, ps) => likesWork(a, ps) ? BTP.tasteCut : 0;
function btpMargin(a, n, works = 1, ps = null) {
  if (a.public) return a.markup ?? BTP.office.margin;
  const load = homeBtp(a) ? btpUnits(a) / (BTP.sitesPerT * homeTechMax(a)) : btpUnits(a) / Math.max(1, a.btp.regions.length * BTP.sitesPerT), home = a.home ? Math.max(0, a.home.load - 0.7) : 0;
  return clamp((BTP.margin[homeBtp(a) ? 'home' : a.profile] || 0.2) - BTP.rivalCut * (n - 1) + BTP.loadUp * load * (kindInfo(a).load ?? 1) + BTP.homeUp * home - Math.min(BTP.lotCutMax, BTP.lotCut * (works - 1)) - tasteCut(a, ps) + (kindInfo(a).margin || 0), ps && !likesWork(a, ps) && (tasteOf(a) || {}).floor || BTP.marginMin, BTP.marginMax);
}
// ---------- Qui commande, et ce qui passe par un appel d'offres ----------
const tenderClient = p => p.agency ? 'agence' : p.district ? 'district' : p.private ? 'prive' : p.entType ? 'entreprise' : p.ownerPay ? 'societe' : 'etat';
function clientName(p) {
  return p.agency ? (agencyById(p.agency) || { name: 'Agence' }).name : p.district ? (districtById(p.district) || { name: 'District' }).name : p.private ? (firmById(p.firmId) || { name: 'Société fermée' }).name
    : p.entType ? (ENTERPRISES[p.entType] || { name: 'Entreprise publique' }).name : p.ownerPay ? (p.ownerPay === 'snd' ? DISTRIBUTION.name : p.ownerPay === 'snt' ? NATIONAL_TRANSPORT.name : (ownerAcctOf(p.ownerPay) || {}).name || 'Société publique') : `État, ${bureauName(p.ministry)}`;
}
// Au-dessus de BTP.from, bâtir est un métier : l'État, les districts, les entreprises publiques, les agences et les sociétés privées passent par un appel d'offres.
// Pas concernés : une amélioration dont la machine ne fait pas la moitié du prix (les bœufs d'une charrue), et ce qu'une entreprise de travaux bâtit pour elle-même
function tenderDue(p) {
  if (p.btp || p.type === 'segment' || p.techKey && workKind(p) !== 'equip' || !worksOpen() || p.private && btpAll().some(a => a.firmId && a.firmId === p.firmId)) return false;
  if (p.estT === undefined) { if (p.type === 'road' && !(p.plan || []).length) return false; const v = Math.round(tenderPlan(p).total); if (p.status === 'draft') return Math.max(v, p.batchT || 0) > BTP.from; p.estT = v; }
  return Math.max(p.estT, p.batchT || 0) > BTP.from;
}
// Ce qu'un chantier coûtera à son client : son devis, ou le prix d'un marché quand il passe par une entreprise
const buildCost = v => v * worksRatio() * (v > BTP.from ? BTP.usual : 1);
const tenderCost = p => { const v = projectPlan(p).total; return tenderDue(p) ? v * worksRatio() * BTP.usual : v; };
// Un client autre que l'État : son chantier attend son appel d'offres au lieu de démarrer (launchProject)
function awaitTender(p) {
  const e = p.type === 'road' ? (p.plan.length ? null : roadWhy(p)) : siteError(PROJECTS[p.type], cellAt(p.x, p.y), p); if (e) return e;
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
  h.cash += res; const over = h.cash - h.base * 1.5; if (over > 0) { const q = Math.min(over, h.top || 0); h.top = (h.top || 0) - q; h.cash -= over; h.div += over - q; } // l'avance du siège se rend d'abord
  h.months = [{ day: state.day, s: Math.round(sales), r: Math.round(res) }, ...h.months].slice(0, 24);
}
// L'argent passe d'une caisse à l'autre : de chez elle vers ses chantiers d'ici, et retour quand il ne sert plus
// La rallonge du siège : au plus top, par quarts et par trimestre, d'un coup chez celles qui ont fast. Ce qu'une entreprise a déjà dans des sociétés communes compte dans son plafond
const topSpent = a => { const h = a.home, q = Math.floor(state.day / 91); return h && h.tq === q ? h.tu || 0 : 0; };
const jvOut = a => (tasteOf(a) || {}).water ? jvHeld(a) : 0;
function topLeft(a) { const T = tasteOf(a), h = a.home; if (!T || !h || guestShut(a)) return 0; return Math.max(0, Math.min(T.top - Math.max(h.top || 0, jvOut(a)), T.fast ? Infinity : T.top / 4 - topSpent(a))); }
function homeSend(a, v) {
  const h = a.home; if (!h) return 0; const own = Math.min(Math.max(0, v), Math.max(0, h.cash)), up = Math.min(Math.max(0, v - own), topLeft(a)); v = own + up; if (!(v > 1)) return 0;
  h.cash -= own; if (up > 0) { const q = Math.floor(state.day / 91); if (h.tq !== q) { h.tq = q; h.tu = 0; } h.tu += up; h.top = (h.top || 0) + up; } h.sent += v; a.cash += v; txn(a, 'recap', own, '', 0, 'sa maison'); txn(a, 'loan', up, '', 0, 'sa maison'); flow('goldIn', v); extIn('investment', v); return v; }
// Installée ici, elle garde ses gains ; mais dès que sa caisse le permet, elle rend l'avance de son siège
function topBack(a) { const h = a.home; if (!h || a.guest || !(h.top > 1)) return; const v = Math.min(h.top, btpFree(a) - notesOf(a) - ATELIERS.capital); if (v < 500) return; a.cash -= v; txn(a, 'repay', -v, '', 0, 'sa maison'); h.top -= v; h.back += v; flow('goldOutPrivate', v); extOut('houseProfit', v); }
function homeBack(a) { const h = a.home; if (h && !a.guest) { topBack(a); return; } if (!a.guest || !h) return; let v = btpFree(a) - BTP.homeRun.keep - btpSites(a).length * 2000 - notesOf(a) - bonsLoose(a).reduce((t, b) => t + b.v, 0); if (v < 500) return; /* ce qu'elle doit ici passe d'abord */ const v0 = v; v -= engShare(a, v0); a.cash -= v; txn(a, 'div', -v, '', 0, 'sa maison'); h.cash += v; h.back += v; flow('goldOutPrivate', v); extOut('houseProfit', v); }
function guestsWeek() {
  state.btpGuests = state.btpGuests || [];
  for (const a of btpAll()) { homeInit(a); if (!a.firmId) a.firmId = state.nextId++; if (a.guest && !a.week) Object.assign(a, { week: emptyAccounts(), cum: emptyAccounts(), unsold: {} }); } // elle achète et bâtit pour elle-même comme une société
}
const btpFree = a => a.cash - btpHeld(a) - btpSites(a).reduce((t, q) => t + Math.max(0, btpNeed(q.btpEst || 0, (q.btpPrice || 0) * (q.btpShare ?? 1)) - bonOf(q)), 0);
const homeLine = a => a.home ? Math.max(0, a.home.cash) * BTP.homeRun.line : 0, btpLine = a => homeLine(a) + topLeft(a); // ce que sa caisse de là-bas peut encore avancer
const guestShut = a => !homeBtp(a) && !!(a.guest || a.came !== undefined) && relationOf(a.id.startsWith('irin') ? 'irin' : a.id) < BTP.homeRun.relMin;
// ---------- L'installation d'une entreprise d'ingénierie étrangère (décision de l'auteur, 25 décembre 2026) ----------
const engBase = id => id === 'irin-nord' ? 'irin' : baseOf(id); // le pays derrière une région
const engHere = id => ateliers().some(a => a.id === id) || (state.btpGuests || []).some(a => a.id === id);
const engDue = G => { const d = gameDate(), y = d.getUTCFullYear(); return y > G.ask[0] || y === G.ask[0] && d.getUTCMonth() + 1 >= G.ask[1]; };
// Celle qui demande aujourd'hui : une à la fois, dans l'ordre des dates, si la relation est assez bonne et si la loi admet les étrangers
const engAsking = () => worksOpen() && state.ateliers && !(state.engNext > state.day) && ownLaw('etrangers') !== 'ferme' ? BTP.guests.slice().sort((x, y) => x.ask[0] * 12 + x.ask[1] - y.ask[0] * 12 - y.ask[1]).find(G => engDue(G) && !engHere(G.id) && !((state.engNo || {})[G.id] > state.day) && relationOf(G.id === 'irin-nord' ? 'irin' : G.id) >= BTP.homeRun.relMin) : null;
// Elle ouvre un atelier au port et une branche de travaux, avec le même capital que les fondateurs. Une entreprise de travaux déjà venue garde ses chantiers, sa caisse et ses dettes
function engInstall(id) {
  const G = BTP.guests.find(x => x.id === id), old = (state.btpGuests || []).find(a => a.id === id), d = portDepot(); if (!G || ateliers().some(a => a.id === id) || old && old.ei) return 'Elle est déjà là.';
  const a = { ...(old || {}), id, name: G.name, origin: G.origin, profile: G.profile, margin: G.margin, wage: G.wage, productivity: G.productivity, firmId: old && old.firmId || state.nextId++, week: old && old.week || emptyAccounts(), unsold: old && old.unsold || {}, mat: {}, sites: [], plants: [], stall: {}, stallMonths: {}, costMonths: {}, consMonth: {}, lostLoc: {},
    cash: (old ? old.cash : 0) + ATELIERS.capital, capital: ATELIERS.capital, level: 1, depotId: d && d.id, siteId: -70000100 - BTP.guests.indexOf(G), staffQ: ATELIERS.coreQ, staffN: 0, keptQ: ATELIERS.coreQ, keptN: 0, idleWeeks: 0, months: [], cum: { ...emptyAccounts(), sales: 0, wages: 0, inputs: 0, penalties: 0 }, came: state.day,
    btp: old ? old.btp : { regions: [], cls: G.cls, done: 0, onTime: 0, streak: 0, sales: 0, cost: 0, penalties: 0, born: state.day, names: {} }, dirs: { works: newDir(), shop: newDir() } };
  delete a.guest; state.btpGuests = (state.btpGuests || []).filter(x => x !== old); state.ateliers.push(a); flow('goldIn', ATELIERS.capital); extIn('investment', ATELIERS.capital); homeInit(a); groupsInit(); state.engNext = state.day + BTP.askEvery;
  addLog(`${a.name}, entreprise d’ingénierie ${affDe(G.origin)}, s’installe au port avec ${fmt(ATELIERS.capital)} : un atelier et des équipes de travaux.`); return null;
}
const tasteText = id => { const T = BTP.taste[id]; return T && T.like.length ? affList(T.like.map(k => BTP.tasteName[k])) : ''; };
// La filiale de travaux ouvre quand la loi l'admet ; le fondateur remet une fois son groupe à flot, avec son argent
function btpOpen(a) {
  a.btp = { regions: [], cls: 1, done: 0, onTime: 0, streak: 0, sales: 0, cost: 0, penalties: 0, born: state.day, names: {} };
  const v = Math.max(0, ATELIERS.capital - a.cash);
  if (v > 1) { a.cash += v; txn(a, 'recap', v, '', 0, 'sa maison'); a.capital += v; flow('goldIn', v); extIn('investment', v); }
  addLog(`${a.name} ouvre une entreprise de travaux${v > 1 ? ` ; ses fondateurs y mettent ${fmt(Math.round(v))} venus de l’étranger` : ''}. Elle répondra aux appels d’offres de l’État.`);
}
// Une réponse à un appel d'offres, ou rien. ps : l'ouvrage, ou les ouvrages du lot ; s : la part du prix versée au fil du chantier ; le reste, l'entreprise l'avance
// Ce que ses propres importations lui coûtent de plus ou de moins que le devis : une maison dont le pays vend le fer bon marché répond moins cher
const supplyGap = (a, L) => lineOf(a) ? L.reduce((t, p) => t + Object.entries(p.type === 'road' ? {} : p.materials || {}).reduce((s, [g, q]) => { if (!worksGood(g) || !(q > 0)) return s; const w = supplyAbroad(g, q, a); return w && w.line ? s + q * (w.unit - sndPrice(g)) : s; }, 0), 0) : 0;
const planSize = plan => plan.size || plan.total; // dans un paquet, la limite d'une entreprise se juge ouvrage par ouvrage : son argent et ses techniciens bornent le reste
function btpBid(a, ps, plan, R, n, s = 1, solo = true) {
  if (a.public && ![].concat(ps).every(officeBids)) return null; const B = a.btp, L = [].concat(ps), mine = homeBtp(a), here = mine || B.regions.includes(R); if (mine && homeSpace(a) < L.length) return null; /* sans technicien du pays, elle ne prend pas un chantier de plus */ if (!here && B.regions.length >= Object.keys(PROG.regions).length || guestShut(a)) return null;
  if (solo && planSize(plan) > btpMax(a)) return null;
  if (solo && s === 1 && kindOf(a) === 'rent') { const z = rentBid(a, L, plan, R, here); if (z) return z; } // une loueuse part du prix des locales
  const out = !mine && subPlans(a, L), units = L.length * (out ? BTP.locals.sub.tech : 1), subFee = out ? L.reduce((t, p) => t + (tenderPlan(p).labor || 0), 0) * BTP.locals.sub.fee : 0; // elle compte déjà la locale à qui elle confiera l'ouvrage
  const moreT = mine ? 0 : btpTechsIn(a, R, units) - (here ? btpTechsIn(a, R) : 0);
  const techPay = mine || localT() >= moreT ? WAGES.T : farWage('T'), techCost = here ? moreT * techPay * plan.minWeeks / WEEKS_PER_MONTH : 0; // le technicien de plus entre dans son prix
  const men = btpMenCost(a, L), all = Math.max(plan.total * 0.5, plan.total + men.cost + techCost + subFee + fixedShare(a, units, plan.minWeeks) + supplyGap(a, L)), price = Math.round(all * (1 + btpMargin(a, n, L.length, L)) / 10) * 10, free = btpFree(a) + btpLine(a) + bonAhead(a, price * s), need = btpNeed(all, price * s) + (here ? 0 : techPay * 6) + (s < 1 ? ATELIERS.dry.keep : 0);
  if (solo && free < need) { a.btp.miss = Math.max(a.btp.miss || 0, need - free); return null; } // un ouvrage qu'elle avance se rembourse en dix ans : elle garde de quoi prendre d'autres marchés
  return { a, price, men, est: all, ...(a.public ? { fix: fixedShare(a, units, plan.minWeeks) } : {}), need, free: Math.max(0, free), weeks: Math.ceil(plan.minWeeks * BTP.slack * (1 + 0.1 * (L.length - 1)) + Math.max(BTP.startWeeks, supplyLead(L, a))) };
}
// Un consortium : une entreprise mène, une ou deux autres mettent leur part de l'argent. Ensemble elles prennent plus gros, et se partagent le gain ou la perte
function groupBids(ps, plan, R, n, max = BTP.group.max) {
  const C = btpAll().filter(a => !homeBtp(a)).map(a => btpBid(a, ps, plan, R, n, 1, false)).filter(b => b && b.free > 1000).sort((x, y) => y.free - x.free).slice(0, 6), out = [];
  for (const lead of C.slice(0, 3)) {
    const T = [lead]; for (const b of C) { if (b === lead) continue; if (T.length >= max || T.length > 1 && fits(T)) break; T.push(b); } if (T.length < 2 || !fits(T)) continue;
    const m = T.reduce((t, b) => t + b.price, 0) / T.length, price = Math.round(m * (1 + BTP.group.margin) / 10) * 10, need = btpNeed(lead.est, price), all = T.reduce((t, b) => t + b.free, 0);
    if (out.some(o => o.with.length === T.length - 1 && [o.a, ...o.with.map(w => w.a)].every(a => T.some(b => b.a === a)))) continue;
    out.push({ ...lead, price, need, weeks: Math.max(...T.map(b => b.weeks)), with: T.slice(1).map(b => ({ a: b.a, s: Math.round(b.free / all * 100) / 100 })) });
  }
  function fits(T) { return T.reduce((t, b) => t + btpMax(b.a), 0) * BTP.group.size >= planSize(plan) && T.reduce((t, b) => t + b.free, 0) >= Math.max(...T.map(b => b.need)); }
  return out;
}
function lotBids(ps, plan, R, who = tenderClient(ps[0])) {
  const kind = plan.kind || 'works', L = kind === 'equip' ? shopBids(ps, plan) : kind === 'turnkey' ? turnkeyBids(ps, plan, R) : worksBids(ps, plan, R); for (const b of L) b.kind = kind; return rankBids(L, who);
}
function worksBids(ps, plan, R) {
  const one = plan.total > BTP.unique, able = btpAll().map(a => btpBid(a, ps, plan, R, 1)).filter(Boolean), n = able.length, solo = able.map(b => btpBid(b.a, ps, plan, R, n) || b), G = n < 2 || plan.total > BTP.group.over ? groupBids(ps, plan, R, Math.max(1, n), one ? BTP.uniqueGroup : BTP.group.max) : [];
  return [...solo, ...G];
}

// ---------- Trois sortes de marchés : travaux, équipement, clé en main ----------
const machNeed = p => p.materials && p.materials.machines > 0 ? projectMachines(p) : {};
const machOne = (a, k, own = false) => atelierUnitCost(a, 'm:' + k) * (own ? 1 : 1 + atelierMargin(a));
const machPrice = (a, ps, own = false) => ps.reduce((t, p) => t + Object.entries(machNeed(p)).reduce((s, [k, n]) => s + n * machOne(a, k, own), 0), 0);
// Ce que coûtent les machines d'un chantier, chacune chez l'atelier le moins cher qui sait la faire
const machLow = p => Object.entries(machNeed(p)).reduce((t, [k, n]) => { const L = ateliers().filter(a => canMake(a, 'm:' + k)); return t + n * (L.length ? Math.min(...L.map(a => machOne(a, k))) : marketPrice('machines')); }, 0);
// La sorte d'un ouvrage, d'après la part des machines dans son prix. 'direct' : une amélioration où la machine compte peu, commandée sans appel d'offres
function workKind(p) {
  if (p.workK) return p.workK; const m = machLow(p); let k = 'works';
  if (p.techKey || m > 0) { const P = projectPlan(p), rest = P.total - ((P.lines || {}).machines || 0), share = m / Math.max(1, m + rest); k = p.techKey ? m > 0 && share >= BTP.eng.equip ? 'equip' : 'direct' : share >= BTP.eng.turnkey ? 'turnkey' : 'works'; }
  if (p.status !== 'draft') p.workK = k; return k;
}
const makerOf = a => !a.guest ? a : a.ei ? ateliers().find(x => x.id === a.ei) || null : null; // l'atelier d'une entreprise d'ingénierie ; une entreprise de travaux seule n'en a pas
const isEng = a => !a.local && !!makerOf(a);
const shopCapQ = a => a.local ? atelierCapQ(a) : Math.min(atelierCapQ(a), ATELIERS.levelQ * a.productivity);
const shopQ = ps => ps.reduce((t, p) => t + Object.entries(machNeed(p)).reduce((s, [k, n]) => s + n * prodDef('m:' + k).Q, 0), 0);
const shopCan = (a, ps) => atelierBacklogWeeks(a) <= ATELIERS.maxBacklogWeeks && ps.every(p => Object.keys(machNeed(p)).every(k => canMake(a, 'm:' + k))) && !(a.local && shopQ(ps) / Math.max(0.1, shopCapQ(a)) > ATELIERS.local.maxOrderWeeks);
const shopWeeks = (a, ps) => Math.ceil(atelierBacklogWeeks(a) + (a.slip || 0) + shopQ(ps) / Math.max(0.1, shopCapQ(a)) + Math.max(0, ...ps.flatMap(p => Object.keys(machNeed(p)).map(k => atelierMatWait(a, 'm:' + k)))));
function shopBook(a) { if (!a.btp) a.btp = { shop: true, regions: [], cls: 0, done: 0, onTime: 0, streak: 0, sales: 0, cost: 0, penalties: 0, born: state.day, names: {} }; return a; } // un atelier seul : ses marchés ont leurs comptes, il ne bâtit pas
const shopFree = a => btpFree(shopBook(a)) - (a.local ? 800 : 0);
// Une amélioration : l'atelier fabrique, livre et pose. Sa marge d'atelier sur la machine, sa marge simple sur la pose
function shopBids(ps, plan) {
  const rest = Math.max(0, plan.total - plan.mach), out = [];
  for (const a of ateliers()) { if (!shopCan(a, ps)) continue; const own = machPrice(a, ps, true), est = own + rest, price = Math.round(Math.max(est, machPrice(a, ps) + rest * (1 + a.margin) - est * tasteCut(a, ps)) / 10) * 10, need = btpNeed(est, price), free = shopFree(a); if (free < need) continue; out.push({ a, price, est, need, free, maker: a, weeks: shopWeeks(a, ps) + BTP.eng.fit }); }
  return out;
}
// Une usine avec ses machines : une entreprise d'ingénierie y répond seule, avec une seule marge sur le tout ; une entreprise de travaux s'entend avec un atelier, et chacun met sa marge sur sa part
function turnkeyBids(ps, plan, R) {
  const W = { ...plan, total: plan.total - plan.mach, soft: plan.mach <= plan.total * BTP.resale.mach }, out = [], shops = ateliers().filter(a => shopCan(a, ps)).sort((x, y) => machPrice(x, ps) - machPrice(y, ps)); if (!shops.length) return [];
  for (const b of worksBids(ps, W, R)) {
    if (b.resale) { out.push({ ...b, maker: shops[0], weeks: Math.max(b.weeks, shopWeeks(shops[0], ps) + BTP.eng.fit) }); continue; } // le prix des entreprises d'ici compte déjà les machines
    const mine = [b.a, ...(b.with || []).map(w => w.a)].map(makerOf).filter(x => x && shopCan(x, ps)).sort((x, y) => machPrice(x, ps) - machPrice(y, ps))[0];
    if (mine && !b.with) { const own = machPrice(mine, ps, true), k = b.price / b.est, need = b.need + btpNeed(own, own * k); if (b.free < need) { b.a.btp.miss = Math.max(b.a.btp.miss || 0, need - b.free); continue; } out.push({ ...b, price: Math.round((b.est + own) * k / 10) * 10, est: b.est + own, need, maker: mine, weeks: Math.max(b.weeks, shopWeeks(mine, ps) + BTP.eng.fit) }); continue; }
    const S = mine || shops.find(s => { const v = machPrice(s, ps); return shopFree(s) + Math.max(0, b.free - b.need) >= btpNeed(v, v); }); if (!S) continue;
    const v = machPrice(S, ps), price = Math.round((b.price + v) * (1 + (b.with ? 0 : BTP.group.margin)) / 10) * 10, q = v / price; if (mine && !b.with) continue;
    out.push({ ...b, price, est: b.est + v, need: b.need + btpNeed(v, v), maker: S, weeks: Math.max(b.weeks, shopWeeks(S, ps) + BTP.eng.fit), with: mine ? b.with : [...(b.with || []).map(w => ({ ...w, s: w.s * (1 - q) })), { a: S, s: Math.round(q * 100) / 100, shop: true }] });
  }
  return out;
}
const shopLoad = a => Math.min(1, atelierBacklogWeeks(a) / ATELIERS.maxBacklogWeeks);
function shopPower(a) { const F = BTP.eng.full, part = (v, full) => Math.min(1, v / full), z = atelierSite(a), stock = Object.entries(z.paid).reduce((t, [g, q]) => t + Math.max(0, q) * marketPrice(g), 0); const techs = 25 * part(atelierHalls(a), F.halls) * (1 - 0.5 * shopLoad(a)), store = 25 * part(stock, F.stock), land = 25 * part(1 + (a.sites || []).length, F.sites), chain = 25 * part((a.plants || []).filter(id => { const f = facilityById(id); return f && !f.ruin; }).length, F.plants); return { techs, store, land, chain, all: techs + store + land + chain }; }
const powerOf = (a, shop) => shop || a.btp && a.btp.shop ? shopPower(a) : btpPower(a), loadOf = (a, shop) => shop || a.btp && a.btp.shop ? shopLoad(a) : btpLoad(a);

// ---------- Une entreprise d'ingénierie : deux métiers, une caisse, deux directeurs ----------
const dirsOf = a => { const m = a.local && a.ei ? btpFirm(a.ei) : a; return m && m.dirs || null; };
const dirPace = (a, k) => { const D = a && dirsOf(a); return D && D[k] && D[k].gone ? BTP.eng.slow : 1; }; // sans son directeur, une branche tourne au ralenti
const worksPace = p => { const a = btpBySite(p); return a ? dirPace(a, p.btpKind === 'equip' ? 'shop' : 'works') * (kindInfo(a).pace || 1) : 1; };
const DIR_NAMES = { works: 'directeur des travaux', shop: 'directeur des ateliers' };
const newDir = () => { state.nextId++; const L = makeLeader(false); return { name: L.name, age: L.age || 45, day: state.day }; };
const engFirms = () => btpAll().filter(isEng);
const engLocal = g => g.ei ? ateliers().find(x => x.id === g.ei) || null : null;
const shopWorth = l => Math.max(500, l.cash - btpHeld(l) + Object.entries(atelierSite(l).paid).reduce((t, [g, q]) => t + Math.max(0, q) * marketPrice(g), 0) + l.level * ATELIERS.local.levelCost - (l.loan || 0));
function engMonth() {
  const E = BTP.eng;
  for (const a of engFirms()) { a.dirs = a.dirs || { works: newDir(), shop: newDir() };
    ['works', 'shop'].forEach((k, i) => { const d = a.dirs[k], r = makeRng(state.seed * 53 + state.day + String(a.id).length * 101 + i * 7919 + (a.firmId || 0));
      if (d.gone) { if (state.day >= d.back) { a.dirs[k] = newDir(); addLog(`${a.name} a trouvé son nouveau ${DIR_NAMES[k]} : ${a.dirs[k].name}.`); } return; }
      const age = d.age + (state.day - d.day) / 365, x = r(); if (x < E.quit / 12 * (age > 65 ? 3 : 1)) { d.gone = state.day; d.back = state.day + Math.round((E.seek[0] + r() * (E.seek[1] - E.seek[0])) * 7); addLog(`${d.name}, ${DIR_NAMES[k]} de ${a.name}, s’en va. ${k === 'works' ? 'Ses chantiers' : 'Ses ateliers'} tournent au ralenti jusqu’à son remplacement, vers le ${shortDate(d.back)}.`); } }); }
  for (const [key, n] of Object.entries(state.duos || {})) { if (n < E.merge) continue; const [gi, li] = key.split('+'), g = btpFirm(gi), l = ateliers().find(x => x.id === li); if (!g || !l) { delete state.duos[key]; continue; } if (g.ei || l.ei || guestShut(g) || g.cash - btpHeld(g) < 0 || l.cash - btpHeld(shopBook(l)) < 0) continue; engMerge(g, l); }
}
// Deux maisons qui ont déjà livré ensemble s'unissent : les parts selon ce que vaut chacune, la caisse commune, un directeur par métier
function engMerge(g, l) {
  const a = Math.max(1, worksWorth(g) + homeLine(g)), b = shopWorth(l), was = g.name, p = patronById(l.boss); g.ei = l.id; l.ei = g.id; g.eiPart = b / (a + b); g.eiDay = state.day; g.name = `${was} Ingénierie`; g.dirs = { works: newDir(), shop: { name: p ? p.L.name : l.name, age: p ? patronAge(p) : 40, day: state.day } };
  for (const k of Object.keys(state.duos || {})) if (k.startsWith(g.id + '+') || k.endsWith('+' + l.id)) delete state.duos[k];
  if (homeBtp(g) && g.btp.cls < BTP.sizes.length - 1) { g.btp.cls++; g.btp.streak = 0; addLog(`${g.name}, née de deux maisons d’ici, change d’échelle : des ouvrages ${isFinite(btpMax(g)) ? `jusqu’à ${fmt(btpMax(g))}` : 'de toute taille'}, et un technicien de plus.`); }
  addLog(`${was} et ${l.name} fusionnent après ${fmt(BTP.eng.merge)} marchés livrés ensemble : ${g.name} prend des usines clé en main à elle seule. ${l.name} en tient ${fmtP(g.eiPart * 100)} %.`); pushEvent('eng:' + g.id, 1, `${was} et ${l.name} fusionnent : une entreprise d’ingénierie de plus.`, goTo('works', 'Entreprises', 'Entreprises de travaux'));
}
// La caisse commune : la branche qui en a donne à celle qui en manque
function engWeek() { for (const g of btpAll()) { const l = engLocal(g); if (!l) { if (g.ei) { delete g.ei; delete g.eiPart; delete g.dirs; g.name = g.name.replace(/ Ingénierie$/, ''); } continue; } const k = BTP.eng.keep, fl = shopFree(l); if (fl < 0 && btpFree(g) - k < -fl) homeSend(g, Math.min(btpLine(g), k - fl)); /* sa maison avance ce que la caisse d'ici n'a pas */ const fg = btpFree(g), move = (x, y, v) => { if (v > 50) { x.cash -= v; y.cash += v; } }; if (fl < k && fg > k) move(g, l, Math.min(k - fl, (fg - k) * 0.5)); else if (fg < k && fl > k) move(l, g, Math.min(k - fg, (fl - k) * 0.5)); } }
// Ce qui sort de la caisse commune se partage selon les parts : rend ce qui va à l'autre associé
function engShare(a, v) {
  if (a.guest && a.ei) { const l = engLocal(a), p = l && patronById(l.boss), q = v * a.eiPart; if (!p || !(q > 1)) return 0; a.cash -= q; txn(a, 'div', -q, '', 0, 'son associé d’ici'); p.purse += q; p.got = (p.got || 0) + q; return q; }
  if (a.local && a.ei) { const g = btpFirm(a.ei), q = g && g.home ? v * (1 - g.eiPart) : 0; if (!(q > 1)) return 0; a.cash -= q; txn(a, 'div', -q, '', 0, 'son associé étranger'); g.home.cash += q; g.home.back += q; flow('goldOutPrivate', q); extOut('houseProfit', q); return q; }
  return 0;
}
// Un atelier ou un fondateur ferme : l'argent versé d'avance revient à ses clients, et ils reprennent leurs chantiers
function worksQuit(a) {
  for (const p of state.projects) if (p.via === a.id) viaDrop(p); for (const p of btpSites(a)) viaBack(p);
  for (const p of btpSites(a)) { groupSettle(p); p.btpBon = 0; const v = Math.min(Math.max(0, a.cash), Math.max(0, (p.btpPaid || 0) - (p.btpSpent || 0))); if (!(v > 0)) continue; a.cash -= v; txn(a, 'sale', -v, '', 0, 'rendu à un client'); p.btpPaid -= v; p.spent = Math.max(0, (p.spent || 0) - v); if (tenderClient(p) === 'etat') payHolder('etat', v); else { const b = p.btp; p.btp = null; refundProject(p, v); p.btp = b; } }
  for (const p of state.projects) if (p.btp === a.id) { if (p.type !== 'segment' && !p.btpClosed) { const L = lotOf(p); if (L) L.why = `${a.name} a fait faillite`; p.btpClosed = true; lotEnd(p); } p.btp = null; if (p.status === 'active') { p.btpStill = 0; if (p.camp) p.camp.occupants = 0; p.history.unshift({ day: state.day, msg: `${a.name} a fait faillite : ${tenderClient(p) === 'etat' ? 'les Travaux publics reprennent' : 'son client reprend'} le chantier.` }); } }
}

const btpWhyNone = (p, plan, R) => { const L = btpAll(); return !L.length ? 'aucune entreprise de travaux n’est encore là' : planSize(plan) > Math.max(0, ...L.map(btpMax)) * BTP.group.size * 2 ? 'l’ouvrage est trop gros pour les entreprises d’aujourd’hui' : 'aucune n’a de quoi avancer les travaux'; };

// ---------- L'indice de capacité, et la règle d'attribution de chaque client ----------
// Quatre volets de 25 points : ses techniciens (combien, combien de libres), sa logistique (entrepôts de chantier, stock), les régions qu'elle tient, et ce qui la fournit (ses usines, ses sociétés communes, son Atelier)
const btpLoad = a => btpUnits(a) / Math.max(1, Math.max(1, a.btp.regions.length) * BTP.sitesPerT); // son carnet, face à ses techniciens
function btpPower(a) {
  const F = BTP.award.full, part = (v, full) => Math.min(1, v / full), n = a.btp.regions.length, U = Object.entries(a.btp.need || {}).reduce((t, [g, q]) => t + q * marketPrice(g), 0), stock = paperStock(a);
  const techs = 25 * part(n, F.techs) * (0.5 + 0.5 * clamp(1 - btpLoad(a), 0, 1)), store = 25 * (0.6 * part(storesOf(a).length, F.stores) + 0.4 * (stock > 1 ? part(stock, Math.max(1000, U * F.stockMonths)) : 0));
  const land = 25 * part(new Set([...a.btp.regions, ...storesOf(a).map(S => S.R)]).size, F.regions), chain = 25 * part((a.plants || []).filter(id => { const f = facilityById(id); return f && !f.ruin; }).length + liveFirms().filter(x => siteOfFirm(x) && shareOfK(x, 'a:' + a.id) > 0).length + (makerOf(a) ? 1 : 0), F.sources);
  return { techs, store, land, chain, all: techs + store + land + chain };
}
const awardRule = who => who === 'prive' ? 'price' : (state.awardRules || {})[who] || 'price';
// Un consortium vaut la moyenne de ses membres, chacun selon sa part
function bidScore(b, low, mode) {
  const eq = b.kind === 'equip', M = [{ a: b.a, s: 1 - (b.with || []).reduce((t, w) => t + w.s, 0) }, ...(b.with || [])], power = M.reduce((t, m) => t + powerOf(m.a, eq || m.shop).all * m.s, 0) / 100, load = clamp(1 - M.reduce((t, m) => t + loadOf(m.a, eq || m.shop) * m.s, 0), 0, 1), price = clamp(1 - (b.price / low - 1) / BTP.award.over, 0, 1), W = BTP.award.mix;
  b.power = Math.round(power * 100); b.load = Math.round((1 - load) * 100); return mode === 'price' ? price : mode === 'power' ? power : mode === 'load' ? load : price * W.price + power * W.power + load * W.load;
}
function rankBids(L, who) {
  if (!L.length) return L; const mode = awardRule(who), low = Math.min(...L.map(b => b.price)); for (const b of L) { b.out = b.price > low * (1 + BTP.award.over); b.score = bidScore(b, low, mode); }
  return L.sort((x, y) => x.out - y.out || (mode === 'price' ? 0 : y.score - x.score) || x.price - y.price);
}
// ---------- Chaque semaine : ouvrir les appels d'offres, choisir, payer ----------
function btpWeek() {
  aidWeek();
  if (worksOpen()) {
    if (!state.ateliers) ateliersInit();
    for (const a of ateliers()) if (!a.btp && !a.local) btpOpen(a);
    officeWeekWorks(); guestsWeek();
    fiveSweep(); const Q = worksOrder().filter(p => p.status === 'queued' && !p.fiveHold && !waitsRoad(p)); state.worksCells = state.worksCells || {};
    if (!state.worksCellsSet) for (const p of Q) { const R = projectRegion(p); if (!worksCells(R) && !stateOwn(p)) setCells(R, 1); }
    batchMend(); stateDirect(Q); tendersOpen(Q.filter(p => p.status === 'queued')); tendersClose();
  } else for (const p of state.projects) if (p.tender) delete p.tender;
  subWeek();
  for (const a of btpAll().sort((x, y) => homeBtp(y) - homeBtp(x))) btpMonth(a);
  for (const a of btpAll()) bonsWeek(a);
  for (const p of state.projects) if (p.btp && p.type !== 'segment' && !p.btpClosed) contractWeek(p);
  for (const a of btpAll()) { supplyWeek(a); storeWeek(a); }
  const mi = Math.floor(state.day / 30.44); if (state.btpMonthIdx !== mi) { state.btpMonthIdx = mi; for (const a of btpAll()) { homeMonth(a); homeBack(a); } if (worksOpen()) engMonth(); homeMonths(); { const o = worksOffice(); if (o) officeMonth(o); } }
  engWeek();
  heldRefresh();
}
const btpHaul = p => p.type === 'road' ? 0 : remoteHaul(p.materials, cellAt(p.x, p.y), projectPlan(p).total * 0.25); // un ouvrage loin des ports : ses charrettes, comptées à part
// Le devis d'un appel d'offres : ce que la commission apporte pour ce chantier n'est pas à payer
const tenderPlan = p => { const P0 = projectPlan(p), P = (P0.lines || {}).machines ? { ...P0, total: P0.total - P0.lines.machines + machLow(p) } : P0, v = Object.entries(p.materials || {}).reduce((t, [m, q]) => t + Math.min(q, commissionCover(p, m)) * sndPrice(m), 0); return v > 0 ? { ...P, total: Math.max(P.labor, P.total - v) } : P; };
const lotPlan = (ps, ratio = kindRatio(ps[0].type)) => { const L = ps.map(p => { const P = tenderPlan(p), m = machLow(p); return { P, m, est: Math.max(0, P.total - m) * ratio + m + btpHaul(p) }; }); return { kind: workKind(ps[0]), ...(ps.length > 1 && !ps[0].batchCut && batchOf(ps[0]) ? { size: Math.max(...L.map(x => x.est)) } : {}), mach: L.reduce((t, x) => t + x.m, 0), total: L.reduce((t, x) => t + x.est, 0), base: L.reduce((t, x) => t + x.P.total, 0), minWeeks: Math.max(...L.map(x => x.P.minWeeks)), each: L.map(x => x.est), bases: L.map(x => x.P.total) }; };
// ---------- Le registre : un marché, ses lots, toutes ses offres, ses versements, ses dates ----------
const tenderBook = () => state.tenderBook = state.tenderBook || { n: 0, list: [] };
const setAward = (who, mode) => { (state.awardRules = state.awardRules || {})[who] = mode; };
const lotSize = () => BTP.lots[state.lotSize] || BTP.lots.mid;
function bookNew(ps, R, lots) {
  const B = tenderBook(), p = ps[0], d = gameDate(), r = { id: ++B.n, day: state.day, y: d.getUTCFullYear(), q: Math.floor(d.getUTCMonth() / 3) + 1, who: tenderClient(p), whoN: clientName(p), type: p.type, kind: workKind(p), name: ps.length > 1 ? `${fmt(ps.length)} × ${p.type === 'expand' ? `${p.techKey ? 'machines' : 'agrandissement'}, ${lowerFirst(expandWhat(p))}` : p.name.split(' : ')[0].replace(/ \([^)]*\)/g, '')}` : p.name.replace(' (sur ordre, par l’entreprise)', ''), R, n: ps.length,
    lots: lots.map((L, i) => ({ i, ...(L.R ? { R: L.R } : {}), ids: L.ps.map(x => x.id), at: L.ps.map(x => x.type === 'road' ? cellName(cellAt(x.dest.x, x.dest.y)) : cellName(cellAt(x.x, x.y))), est: Math.round(L.plan.total), hold: Math.round(L.hold || 0), ...(L.plan.total > BTP.unique ? { unique: true } : {}), status: 'open', bids: [], pays: [] })) };
  B.list.unshift(r); if (B.list.length > BTP.bookMax) B.list.length = BTP.bookMax;
  lots.forEach((L, i) => L.ps.forEach(x => { x.tender = { day: state.day, R: L.R || R, rec: r.id }; x.lotKey = r.id + ':' + i; x.history.unshift({ day: state.day, msg: `Appel d’offres n° ${fmt(r.id)} ouvert ${REGIONS_IN[L.R || R]}${lots.length > 1 ? `, lot ${fmt(i + 1)} sur ${fmt(lots.length)}` : ''} : réponses dans ${fmt(BTP.tenderWeeks)} semaines.` }); x.blockers = [`appel d’offres : réponses le ${shortDate(state.day + BTP.tenderWeeks * 7)}`]; }));
  return r;
}
const lotOf = p => { if (!p.lotKey) return null; const [id, i] = p.lotKey.split(':').map(Number), r = tenderBook().list.find(r => r.id === id); return r && r.lots[i] || null; };
// Le chef de file, en tête, est celui qui a la plus grosse part du prix
const bidTeam = b => [{ a: b.a, s: 1 - (b.with || []).reduce((t, w) => t + w.s, 0) }, ...(b.with || [])].sort((x, y) => b.kind === 'turnkey' ? y.s - x.s : 0);
const bidRow = b => ({ a: bidTeam(b).map(m => m.a.id), n: bidTeam(b).map(m => m.a.name), price: b.price, weeks: b.weeks, ...(b.power === undefined ? {} : { power: b.power, load: b.load }), ...(b.out ? { out: 1 } : {}) });
// ---------- Ce que l'État a bloqué au compte Investissement : 80 % d'un marché dès son lancement, moins ce qui est déjà versé ----------
const heldFor = p => p.btpHold && !p.btpClosed && p.status !== 'stopped' ? Math.max(0, p.btpHold - fullPaid(p)) : 0;
function heldRefresh() { let v = 0; const by = {}, add = (k, x) => { v += x; by[k] = (by[k] || 0) + x; }; for (const r of (state.tenderBook || { list: [] }).list) { if (state.day - r.day > 400) break; if (r.who === 'etat') for (const L of r.lots) if (L.status === 'open') add(workEnv(projectById(L.ids[0])), L.hold); } for (const p of state.projects) if (p.btpHold) { const x = heldFor(p); if (x > 0) add(workEnv(p), x); } state.heldBy = by; return (state.heldWorks = v); }
// Ce que le client doit avoir pour signer. L'État a déjà bloqué l'argent ; un district ou une entreprise publique doit en avoir 80 % ; une agence, un privé, le premier versement
function clientShort(p, price, all = price) {
  const k = tenderClient(p), first = all * BTP.pay[0], o = k === 'prive' ? firmById(p.firmId) : k === 'entreprise' ? enterpriseFor(p.entType) : k === 'societe' ? (p.ownerPay === 'snd' ? state.snd : p.ownerPay === 'snt' ? state.snt : ownerAcctOf(p.ownerPay)) : null;
  if (k === 'etat') return '';
  if (k === 'agence') { const a = agencyById(p.agency); return !a ? 'son agence a fermé' : a.cash < first ? 'la caisse de l’agence ne couvre pas le premier versement' : ''; }
  if (k === 'district') { const d = districtById(p.district); return !d ? 'son district n’existe plus' : d.cash - districtReserve(d) < all * BTP.hold ? `la caisse du district n’a pas 80 % du prix (${fmt(Math.round(Math.max(0, d.cash - districtReserve(d))))} sur ${fmt(Math.round(all * BTP.hold))})` : ''; }
  if (!o) return 'son client a fermé'; const need = k === 'entreprise' ? all * BTP.hold : first; return o.cash < need ? `la caisse du client ne couvre pas ${k === 'entreprise' ? '80 % du prix' : 'le premier versement'} (${fmt(Math.round(Math.max(0, o.cash)))} sur ${fmt(Math.round(need))})` : '';
}
const expandWhat = p => { const f = p.facilityId && facilityById(p.facilityId); return f ? FACILITIES[f.type].name : p.warehouseId ? 'Entrepôt' : 'Site'; };
const uniqueWork = p => !p.tender && lotPlan([p]).total > BTP.unique; // un ouvrage qui dépasse à lui seul 50 000 fait son propre marché, en un seul lot
// Une commande de plusieurs ouvrages (launchOrder) fait un paquet par région, jusqu'à BTP.batch fois le plus grand lot. Si personne ne peut le prendre, il se coupe en deux, et ainsi de suite (batchMax), puis en lots ordinaires (batchCut)
const batchOf = p => p.batchCut || p.type === 'road' ? null : p.batch || (p.batchT ? 't' + p.batchT : null);
const batchWaits = b => state.projects.some(q => q.status === 'queued' && !q.tender && batchOf(q) === b && waitsRoad(q) && state.day - (q.tryDay || (q.tryDay = state.day)) < BTP.waitMax * 7); // une de ses pistes n'est pas finie
const sameWork = p => batchOf(p) ? '|' + batchOf(p) : uniqueWork(p) ? '|' + p.id : p.type === 'road' ? '|' + p.id : p.type === 'expand' ? '|' + expandWhat(p) + (p.techKey || '') + workKind(p) : '';
// Des ouvrages pareils, d'un même client et d'une même région, font un seul marché, découpé en lots
const packMax = () => BTP.lots.big.max * BTP.batch;
function packs(ps, R) {
  const each = lotPlan(ps).each, cut = max => { const out = []; let c = null; ps.forEach((p, i) => { if (!c || c.v + each[i] > max) out.push(c = { R, ps: [], v: 0 }); c.ps.push(p); c.v += each[i]; }); return out; }, top = Math.min(packMax(), ...ps.map(p => p.batchMax || Infinity));
  for (let max = top, L = cut(max); ; max /= 2, L = cut(max)) { const big = L.reduce((a, b) => b.v > a.v ? b : a); if (lotBids(big.ps, lotPlan(big.ps), R).length) return L; if (L.every(z => z.ps.length < 2)) return cut(top); } // personne aujourd'hui, même pour un seul : il part entier
}
function lotsOf(ps) {
  const max = lotSize().max, ratio = kindRatio(ps[0].type), out = []; let cur = null;
  if (batchOf(ps[0])) { const G = {}; for (const p of ps) (G[projectRegion(p)] = G[projectRegion(p)] || []).push(p); for (const [R, Q] of Object.entries(G)) out.push(...packs(Q, R)); }
  else for (const p of ps) { const P = lotPlan([p], ratio); if (!cur || p.type === 'road' || cur.ps.length >= BTP.lotSites || cur.v + P.total > max) { cur = { ps: [], v: 0 }; out.push(cur); } cur.ps.push(p); cur.v += P.total; }
  return out.map(L => { const plan = lotPlan(L.ps, ratio); return { ps: L.ps, plan, hold: plan.total * BTP.usual * BTP.hold, ...(L.R ? { R: L.R } : {}) }; });
}
// Une fois, à la mise à jour : une commande déjà éparpillée en plusieurs appels d'offres encore ouverts se réunit (ce qui est signé le reste)
function batchMend() {
  if (state.batchMended) return; state.batchMended = true; const G = {}; for (const p of state.projects) if (p.status === 'queued' && batchOf(p)) { const k = batchOf(p) + '|' + p.type; (G[k] = G[k] || []).push(p); }
  for (const ps of Object.values(G)) { if (ps.length < 2 || new Set(ps.map(p => p.lotKey || '-')).size < 2 && !ps.every(p => !p.tender)) continue; for (const p of ps) { const L = p.tender && lotOf(p); if (L && L.status === 'open') { L.status = 'stop'; L.why = 'réuni avec le reste de son paquet'; delete L.sign; delete L.wait; } delete p.tender; p.lotKey = null; p.noBid = 0; p.blockers = ['appel d’offres : le paquet repart entier']; } addLog(`${fmt(ps.length)} × ${ps[0].name.split(' : ')[0]} : la commande était éparpillée en plusieurs marchés, elle repart en un seul appel d’offres.`); }
}
function tendersOpen(Q) {
  const noFunds = state.fundsShort || heldProjects('treasury').length > 0, room = {}, T = state.tenderStats = state.tenderStats || { open: 0, won: 0, none: 0 }, G = new Map(); heldRefresh();
  const cash = Object.fromEntries(workEnvs().map(k => [k, spendableCapital(k)]));
  const add = (k, p) => { if (!G.has(k)) G.set(k, []); G.get(k).push(p); }, bad = p => p.type === 'road' ? (p.plan.length ? '' : 'son tracé manque') : siteError(PROJECTS[p.type], cellAt(p.x, p.y), p);
  for (const p of Q) { if (p.tender || p.noBid > state.day || stateOwn(p) || noFunds || cash[workEnv(p)] <= 0 || ministryPaused(p.ministry) || bad(p)) continue; const R = projectRegion(p); if (room[R] === undefined) room[R] = cellRoom(R); if (batchOf(p)) { if (batchWaits(batchOf(p))) p.blockers = ['appel d’offres en attente : le paquet part entier, quand toutes ses pistes sont finies']; else add(`etat|${p.ministry}|${p.type}|${sameWork(p)}`, p); } else if (room[R] >= 1) add(`etat|${p.ministry}|${p.type}|${R}${sameWork(p)}`, p); }
  for (const p of state.projects) { if (!inTender(p) || p.tender || p.noBid > state.day) continue; const e = bad(p); if (e) { p.blockers = [e]; if (state.day - p.await > BTP.waitMax * 7) { p.status = 'stopped'; p.endDay = state.day; } continue; } add(`${tenderClient(p)}|${p.agency || p.district || p.firmId || p.entType || p.ownerPay}|${p.type}|${projectRegion(p)}${sameWork(p)}`, p); }
  for (const [k, ps] of G) {
    const R = projectRegion(ps[0]), st = k.startsWith('etat|'); let lots = lotsOf(ps);
    if (st) { const ok = []; for (const L of lots) { const R1 = L.R || R; if (room[R1] < 1) { if (L.R) for (const p of L.ps) p.blockers = [`appel d’offres en attente : ${L.ps.length > 1 ? 'le paquet' : 'l’ouvrage'} attend une place dans une cellule de marchés publics ${REGIONS_IN[R1]}`]; continue; } const E = workEnv(L.ps[0]); if (L.hold > cash[E]) { for (const p of L.ps) p.blockers = [`appel d’offres en attente : ${L.ps.length > 1 && L.R ? `le paquet de ${fmt(L.ps.length)} part entier, ` : ''}il faut bloquer ${fmt(Math.round(L.hold))} dans la caisse (${ENV[E].name}, 80 %), il en reste ${fmt(Math.round(Math.max(0, cash[E])))}`]; continue; } room[R1]--; cash[E] -= L.hold; ok.push(L); } lots = ok; }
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
      const R = L.R || r.R, plan = lotPlan(ps), bids = lotBids(ps, plan, R), win = bids[0]; L.bids = bids.map(bidRow); L.closed = state.day;
      if (!win) {
        const why = plan.kind === 'equip' ? 'aucun atelier ne sait la faire à temps, ou n’a de quoi l’avancer' : plan.kind === 'turnkey' && !ateliers().some(a => shopCan(a, ps)) ? 'aucun atelier ne peut fournir ses machines' : btpWhyNone(ps[0], plan, R); L.status = 'none'; L.why = why; T.none++; free(`appel d’offres sans réponse : ${why}`);
        if (ps.length > 1 && batchOf(ps[0])) { const max = plan.total / 2, cut = max <= lotSize().max; addLog(`Appel d’offres n° ${fmt(r.id)} (${r.name}) : personne ne peut prendre le paquet entier (${why}). Il repart en ${cut ? 'lots ordinaires' : 'paquets plus petits'}.`); for (const p of ps) { if (cut) p.batchCut = true; else p.batchMax = max; p.history.unshift({ day: state.day, msg: `Personne ne peut prendre les ${fmt(ps.length)} ouvrages ensemble : ${why}. Le paquet se coupe.` }); } continue; }
        for (const p of ps) { p.noBid = state.day + (r.who === 'etat' ? BTP.again : 4) * 7; p.noBidWhy = why; p.tries = (p.tries || 0) + 1; p.history.unshift({ day: state.day, msg: `Appel d’offres n° ${fmt(r.id)} sans réponse : ${why}.` }); if (p.await && p.tries >= BTP.tries) selfBuild(p, 'personne n’a répondu'); }
        continue;
      }
      const short = r.who === 'etat' ? win.price * BTP.pay[0] > spendableCapital(workEnv(ps[0])) + L.hold ? `la caisse (${envIn(ps[0])}) n’a pas de quoi verser l’acompte` : '' : clientShort(ps[0], win.price);
      if (short) { for (const p of ps) p.blockers = [`offres reçues, ${short}`]; L.wait = short; if (state.day - r.day > BTP.waitMax * 7) { L.status = 'none'; L.why = short; free(`appel d’offres annulé : ${short}`); for (const p of ps) { p.noBid = state.day + BTP.again * 7; if (p.await) selfBuild(p, short); } } continue; }
      if (L.unique) { // l'État signe : le choix attend au parapheur
        L.sign = L.sign || state.day; L.wait = 'à signer au parapheur'; for (const p of ps) p.blockers = ['offres reçues, à signer au parapheur']; if (state.day - r.day > BTP.waitMax * 7) lotDrop(r, L, 'resté sans signature'); continue; }
      if (awardLot(ps, win, bids, plan, R, r, L)) T.won++; else { L.status = 'stop'; L.why = 'le terrain ne convient plus'; for (const p of ps) if (p.status === 'queued') { delete p.tender; p.lotKey = null; p.noBid = state.day + 28; } }
    }
  }
}
// Un lot unique : l'État choisit une des offres, ou relance l'appel
const lotWorks = (r, L) => L.ids.map(projectById).filter(p => p && p.status === 'queued' && p.tender && p.tender.rec === r.id);
function lotDrop(r, L, why) { for (const p of lotWorks(r, L)) { delete p.tender; p.lotKey = null; p.noBid = state.day + BTP.again * 7; p.noBidWhy = why; p.blockers = [`appel d’offres ${why}`]; } L.status = 'none'; L.why = why; delete L.sign; delete L.wait; heldRefresh(); }
function lotSign(id, i, key) {
  const r = tenderBook().list.find(x => x.id === id), L = r && r.lots[i], ps = L ? lotWorks(r, L) : []; if (!L || L.status !== 'open' || !ps.length) return 'Cet appel d’offres est clos.';
  const R = L.R || r.R, plan = lotPlan(ps), bids = lotBids(ps, plan, R), win = bids.find(b => bidRow(b).a.join('+') === key); if (!win) return 'Cette offre ne tient plus : l’entreprise n’a plus de quoi mener ce chantier.';
  const short = r.who === 'etat' ? win.price * BTP.pay[0] > spendableCapital(workEnv(ps[0])) + L.hold ? `la caisse (${envIn(ps[0])}) n’a pas l’acompte` : '' : clientShort(ps[0], win.price); if (short) return r.who === 'etat' ? `Impossible de signer : ${short}.` : `Son client ne peut pas payer : ${short}.`;
  const all = [win, ...bids.filter(b => b !== win)]; L.bids = all.map(bidRow); delete L.sign; if (!awardLot(ps, win, all, plan, R, r, L)) { lotDrop(r, L, 'annulé : le terrain ne convient plus'); return 'Le terrain ne convient plus.'; } state.tenderStats.won++; return null;
}
// Personne n'a répondu deux fois, ou le client n'a pas l'argent d'un marché : il embauche lui-même, à son rythme
function selfBuild(p, why) { delete p.await; delete p.tender; const e = launchProject(p, true); if (e) { p.await = state.day; p.blockers = [e]; p.noBid = state.day + 28; return; } p.history.unshift({ day: state.day, msg: `Le client bâtit lui-même : ${why}.` }); }
function awardLot(ps, win, bids, plan, R, r, L) {
  let ok = 0; const each = plan.each || [plan.total], sum = each.reduce((t, v) => t + v, 0) || 1; L.hold = 0;
  { const a = win.a, need = win.need + 0 - Math.max(0, btpFree(a)); let left = Math.max(0, need); for (const w of win.with || []) { w.put = Math.min(win.need * w.s, Math.max(0, btpFree(w.a)) + btpLine(w.a)); const miss = w.put - Math.max(0, btpFree(w.a)); if (miss > 0) homeSend(w.a, miss); w.put = Math.min(w.put, Math.max(0, w.a.cash)); left -= w.put; } if (left > 0) homeSend(a, left); }
  ps.forEach((p, i) => { const k = each[i] / sum; if (awardTender(p, { ...win, resale: win.resale ? [win.resale[i]] : null, price: Math.round(win.price * k / 10) * 10, est: win.est * k, men: win.men && win.men.n && i === 0 ? win.men : null, with: (win.with || []).map(w => ({ ...w, put: (w.put || 0) * k })) }, bids, { total: each[i], base: (plan.bases || [plan.base])[i] }, R, L)) ok++; });
  if (!ok) return false;
  Object.assign(L, { status: 'run', win: 0, rule: awardRule(r.who), name: bidRow(win).n.join(' et '), firm: win.a.id, price: win.price, weeks: win.weeks, start: state.day, due: state.day + win.weeks * 7 }); delete L.wait;
  addLog(`Appel d’offres n° ${fmt(r.id)}${r.lots.length > 1 ? `, lot ${fmt(L.i + 1)}` : ''} (${r.name}) : ${L.name} ${win.with && win.with.length ? 'emportent' : 'emporte'} le marché, ${fmt(win.price)}.`);
  return true;
}
function awardTender(p, win, bids, plan, R, L = null) {
  const a = win.a, was = p.await; p.btp = a.id; delete p.tender; delete p.await;
  const err = launchProject(p, true); if (err) { p.btp = null; if (was) p.await = was; p.blockers = [err]; return false; }
  p.btpKind = win.kind || 'works'; if (win.maker) p.btpMaker = win.maker.id;
  if (p.btpKind !== 'equip' && !homeBtp(a) && !a.btp.regions.includes(R)) { a.btp.regions.push(R); addLog(`${a.name} installe un technicien ${REGIONS_IN[R]} : il suit ${fmt(BTP.sitesPerT)} chantiers ; au-delà, elle en paie un de plus.`); }
  Object.assign(p, { btpPrice: win.price, btpEst: win.est || plan.total, btpPlan: plan.base, btpMen: win.men && win.men.n ? win.men : null, btpMenSpent: 0, btpPaid: 0, btpSpent: 0, btpStep: 0, btpDue: state.day + win.weeks * 7, btpBids: bids.map(b => ({ a: b.a.id, price: b.price })) });
  if (win.fix) p.btpFix = win.fix; if (tenderClient(p) === 'etat') p.btpHold = win.price * BTP.hold;
  if (win.with && win.with.length) { p.btpGroup = win.with.map(w => ({ a: w.a.id, s: w.shop ? 0 : w.s, put: w.put || 0, ...(w.shop ? { shop: true } : {}) })); p.btpPut = 0; for (const g of p.btpGroup) { const b = btpFirm(g.a); g.put = Math.min(g.put, Math.max(0, b.cash)); b.cash -= g.put; txn(b, 'shared', -g.put, '', 0, a.name); a.cash += g.put; txn(a, 'shared', g.put, '', 0, b.name); p.btpPut += g.put; } }
  if (!L) { const r = bookNew([p], R, [{ ps: [p], plan: { total: win.est || plan.total } }]); delete p.tender; L = r.lots[0]; Object.assign(L, { status: 'run', bids: bids.map(bidRow), win: 0, name: a.name, firm: a.id, price: win.price, weeks: win.weeks, closed: state.day, start: state.day, due: p.btpDue }); addLog(`${p.name} : ${a.name} emporte le marché, ${fmt(win.price)}.`); }
  contractPay(p, 0); if (win.resale && win.resale[0] && (p.btpShare ?? 1) === 1) resell(p, a, win.resale[0]); p.blockers = []; p.history.unshift({ day: state.day, msg: `Marché confié à ${bidRow(win).n.join(' et ')} pour ${fmt(win.price)}, livraison le ${shortDate(p.btpDue)}${bids.length > 1 ? ` (${fmt(bids.length)} offres)` : ' (une seule offre)'}.` });
  return true;
}
// Un versement du client : 30 % à la signature, 30 % à la moitié, 40 % à la livraison (moins les pénalités). Rend false s'il n'a pas l'argent : le retard se note au registre
function contractPay(p, k, cut = 0) {
  const a = btpBySite(p), v = Math.max(0, fullPrice(p) * (p.btpShare ?? 1) * BTP.pay[k] - cut), who = tenderClient(p), L = lotOf(p); if (!a || !(v > 0)) { p.btpStep = k + 1; return true; }
  const late = p.btpWait || 0, max = late > (who === 'agence' ? BTP.waitMax : BTP.payWait), o = who === 'prive' ? firmById(p.firmId) : who === 'entreprise' ? enterpriseFor(p.entType) : null;
  const can = who === 'etat' ? k === 0 || max || spendableCapital(workEnv(p)) + heldFor(p) >= v : who === 'district' ? (districtById(p.district) || { cash: Infinity }).cash >= v : who === 'agence' ? max || (agencyById(p.agency) || { cash: Infinity }).cash >= v || k === 0 : who === 'prive' ? !!o && (max || k === 0 || o.cash >= v) : max || k === 0 || !o || o.cash >= v;
  if (!can) { p.btpWait = late + 1; if (L) L.payLate = (L.payLate || 0) + 1; return false; }
  p.btpWait = 0; p.btpStep = k + 1; { const g = p.via && btpFirm(p.via), gv = g ? v * (p.viaGap || 0) / fullPrice(p) : 0; if (gv > 0) { g.cash += gv; txn(g, 'sale', gv, '', 0, 'marché revendu'); g.btp.sales += gv; g.btp.gain = (g.btp.gain || 0) + gv; g.btp.resaleGain = (g.btp.resaleGain || 0) + gv; p.viaPaid = (p.viaPaid || 0) + gv; } a.cash += v - gv; txn(a, 'sale', v - gv, '', 0, p.name); a.btp.sales += v - gv; p.btpPaid += v - gv; } p.spent = (p.spent || 0) + v; if (L) L.pays.push([state.day, Math.round(v)]);
  if (who === 'etat') { state.pendingCapital += v; noteWorksSpend(v, p.ministry, true, p); heldRefresh(); } else { const b = p.btp; p.btp = null; payProject(p, v); p.btp = b; }
  bonRepay(p, k === 2); return true;
}
// La fin d'un marché en consortium : chacun reprend sa mise, avec sa part du gain ou de la perte
function groupSettle(p) {
  if (!p.btpGroup || p.btpSettled) return; p.btpSettled = true; const a = btpBySite(p), r = (p.btpPaid || 0) - (p.btpSpent || 0); if (!a) return;
  for (const g of p.btpGroup) { const b = btpFirm(g.a), v = g.put + g.s * r; if (!b) continue; a.cash -= v; txn(a, 'shared', -v, '', 0, b.name); b.cash += v; txn(b, 'shared', v, '', 0, a.name); const gain = g.s * r; b.btp.shared = (b.btp.shared || 0) + gain; a.btp.shared = (a.btp.shared || 0) - gain; }
  p.btpPut = 0;
}
function lotEnd(p) {
  const L = lotOf(p); if (!L) return; const ps = L.ids.map(projectById).filter(Boolean); if (ps.some(q => q.btpPrice && !q.btpClosed)) return;
  const done = ps.filter(q => q.status === 'done'); L.status = done.length ? 'done' : 'stop'; { const q = done.find(x => x.btpMaker && x.btp), g = q && btpFirm(q.btp), l = q && ateliers().find(x => x.id === q.btpMaker); if (g && l && g.guest && !g.public && l.local && !g.ei && !l.ei) { const k = g.id + '+' + l.id; state.duos = state.duos || {}; state.duos[k] = (state.duos[k] || 0) + 1; } } L.end = Math.max(p.endDay || state.day, ...done.map(q => q.endDay || 0)); L.late = Math.max(0, ...ps.map(q => q.btpLate || 0)); L.cut = Math.round(ps.reduce((t, q) => t + (q.btpCut || 0), 0)); L.real = Math.round(ps.reduce((t, q) => t + (q.btpSpent || 0), 0)); if (!done.length) L.why = L.why || 'chantier abandonné';
}
function contractWeek(p) {
  const a = btpBySite(p); if (!a) { p.btp = null; return; }
  if (p.status === 'stopped' || p.private && !firmById(p.firmId)) { contractEnd(p); p.btpClosed = true; lotEnd(p); return; }
  if (p.btpStep === 1 && p.status !== 'done' && (p.progress >= 0.5 || (p.btpSpent || 0) >= p.btpEst * 0.5)) contractPay(p, 1); // à la moitié des travaux, ou quand la moitié du devis est déjà en matériaux sur place
  if (p.status === 'done') {
    const B = a.btp, late = Math.max(0, (p.endDay || state.day) - p.btpDue);
    if (p.btpLate === undefined) {
      p.btpLate = late; B.done++; if (late <= 0) { B.onTime++; if (++B.streak >= BTP.upEvery && B.cls < BTP.sizes.length - 1 && !B.shop && p.btpKind !== 'equip') { B.cls++; B.streak = 0; addLog(`${a.name} a livré ${fmt(BTP.upEvery)} chantiers à l’heure : elle peut prendre des ouvrages ${isFinite(btpMax(a)) ? `jusqu’à ${fmt(btpMax(a))}` : 'de toute taille'}.`); } } else B.streak = 0;
      addLog(`${p.name} : livré par ${a.name}${late > 0 ? `, ${fmt(Math.ceil(late / 7))} semaine${late > 7 ? 's' : ''} de retard` : ', à l’heure'}.`);
    }
    if (p.btpStep === 1 && !contractPay(p, 1)) return;
    const cut = fullPrice(p) * Math.min(BTP.lateMax, late * BTP.latePerDay); if (p.btpStep === 2 && !contractPay(p, 2, cut)) return;
    subEnd(p, late, cut); B.penalties += cut * (p.btpPrice || 0) / Math.max(1, fullPrice(p)); p.btpCut = cut; { const g = p.via && btpFirm(p.via); if (g) { g.btp.done++; if (late <= 0) g.btp.onTime++; } } worksClosed(p, cut); contractEnd(p); p.btpClosed = true; lotEnd(p); return;
  }
  // Un chantier que l'entreprise ne peut plus payer revient à son client : ce qui est bâti reste, le contrat s'arrête
  const run = p.type === 'road' ? p.segments.map(projectById).some(s => s && s.working) : p.working; p.btpStill = run ? 0 : (p.btpStill || 0) + 1;
  if (!run && btpShare(p) < 50) homeSend(a, Math.min(btpLine(a), Math.max(500, (p.btpEst || 0) * (1 - p.progress) * 0.3)));
  if (p.btpStill > BTP.stallWeeks && btpShare(p) < 50 && viaBack(p)) return; // la loueuse reprend le chantier de la locale qui n'a plus d'argent
  if (p.btpStill > BTP.stallWeeks && btpShare(p) < 50) {
    contractEnd(p); for (const s of p.segments || []) { const q = projectById(s); if (q && q.status !== 'done') q.btp = null; }
    const L = lotOf(p); if (L) L.why = `${a.name} n’avait plus de quoi payer`; p.btpClosed = true; lotEnd(p); p.btp = null; p.btpStill = 0; if (p.camp) p.camp.occupants = 0; a.btp.dropped = (a.btp.dropped || 0) + 1; a.btp.streak = 0; const to = tenderClient(p) === 'etat' ? 'les Travaux publics reprennent' : 'son client reprend'; p.history.unshift({ day: state.day, msg: `${a.name} n’a plus de quoi payer : ${to} le chantier.` }); addLog(`${p.name} : ${a.name} abandonne, ${to}.`);
  }
}
// ---------- Les matériaux : l'entreprise fait venir elle-même ce que le pays ne produit pas, et garde son stock au port (décision de l'auteur, 25 décembre 2026) ----------
const worksOwner = o => typeof o === 'string' && o.startsWith('works:') ? btpFirm(o.slice(6)) : null;
function worksSite(a, make = false) {
  const C = centralState(), d = portDepot(), i = [...ATELIERS.founders, ...BTP.guests].findIndex(x => x.id === a.id), id = a.num ? -74000000 - a.num : -72000000 - Math.max(0, i); let z = C.sites.find(s => s.id === id);
  if (!z && make) { z = { id, kind: 'works', atelier: a.id, works: a.id, name: a.public ? 'Stock de l’Office de construction' : `Stock ${dePlaceName(a.name)}`, depotId: d.id, x: d.x, y: d.y, paid: {}, paidCost: {}, out: {}, specs: [], bids: {} }; C.sites.push(z); }
  return z || null;
}
const dePlaceName = n => /^[AEIOUÉÈÊẸỌ]/i.test(n) ? `d’${n}` : `de ${n}`;
const worksStock = (a, g) => worksSites(a).reduce((t, z) => t + Math.max(0, z.paid[g] || 0), 0); // au port et dans ses entrepôts de chantier
const worksSea = (a, g) => sumQty(state.ships, s => s.owner === 'works:' + a.id && s.good === g && s.status !== 'done');
const worksGood = g => GOODS[g] && !GOODS[g].well && !GOODS[g].fleet && !GOODS[g].migrants && !GOODS[g].perishable && !GOODS[g].exportOnly && !GOODS[g].localOnly && g !== 'machines' && g !== 'food';
const worksCover = (p, g) => { const a = btpBySite(p); if (!a || !worksGood(g)) return 0; const have = worksStock(a, g) + worksSea(a, g); return have > 0.5 ? Math.min(1, have / Math.max(1e-9, (a.btp.need || {})[g] || 0)) : 0; }; // la part de ce que ses chantiers attendent qu'elle a déjà
const worksCovers = (p, g) => { const a = btpBySite(p); return !!a && worksGood(g) && worksStock(a, g) + worksSea(a, g) > 0.5; }; // son stock ou son navire y pourvoit : le chantier ne le demande pas à la bourse
// La ligne directe d'une entreprise d'ingénierie avec son pays (décision de l'auteur, 25 décembre 2026) : le prix de chez elle, la terre jusqu'au port de Miji du centre, puis la mer
const lineOf = a => a && BTP.lines[a.id] || null;
// Le prix d'un bien sur son marché à elle, en part du prix de référence : ce que son pays en fait, ou ce qu'il l'a payé à un voisin
function lineFactor(l, g) { if (!WORLD.goods[g] || WORLD.machines.inner.includes(g)) return 1; const f = landFactor(l.r, g); if (f > 0) return f; const P = worldNow().P; return Math.min(...LANDS.filter(j => wCan(j, g)).map(j => wLanded(P, j, l.r, g))) * WORLD.margin / GOODS[g].importPrice; }
const lineWeeks = l => l.weeks ? l.weeks + IMPORT.loadingWeeks : leadWeeks(l.r); // la commande part de sa maison : pas de voyage pour la passer
function lineQuote(l, g, q) {
  const G = GOODS[g], tons = q * G.tons, value = q * G.importPrice * breakK(l.r, g) * lineFactor(l, g), freight = tons * (l.weeks ? l.land + l.sea : routeFreight(l.r)), full = (value + freight) * customsFor(l.r, g), customs = full * customsKept(state.port.depotId, l.r);
  return { route: l.r, tons, value, freight, customs, customsLost: full - customs, cost: value + freight + customs, orderWeeks: 0, arriveDay: state.day + lineWeeks(l) * 7 };
}
// Une entreprise d'ingénierie importe depuis son marché domestique, et de nulle part ailleurs. Une entreprise sans maison dehors, ou dont la route est fermée, prend le navire le moins cher d'un pays qui vend ce bien
function supplyRoute(g, a = null) {
  if (regimeOf(g) === 'closed' || a && derogShut('works:' + a.id, g) || state.importBlocked && state.importBlocked[g]) return null; let best = null; const l = lineOf(a);
  const own = l && !guestShut(a) && (l.weeks || routeOpen(l.r)) ? { r: l.r, unit: lineQuote(l, g, 10).cost / 10, line: l, weeks: lineWeeks(l) } : null; if (own && !(l.place || []).includes(g)) return own;
  for (const r in ROUTES) { if (ROUTES[r].mode !== 'sea' || !sellsAt(r, g) || !routeOpen(r)) continue; const c = importQuote(g, 10, r).cost / 10; if (!best || c < best.unit) best = { r, unit: c }; }
  if (own) return best && own.unit > best.unit && a.home && a.home.cash > 20000 ? { ...own, unit: best.unit, gap: own.unit - best.unit } : own; // Irin place son fer : au prix du concurrent, sa maison paie la différence
  return best;
}
const madeHere = g => localOutput(g) > 1e-6;
const unsoldHere = g => sellersOf(g).reduce((t, e) => t + (e.unsold[g] || 0), 0);
// Le pays ne suffit pas : personne n'en produit, trop peu, ou plus cher que le navire. La loi « Acheter au pays d'abord » ne laisse que la première raison
function supplyAbroad(g, need, a = null) { const w = supplyRoute(g, a); if (!w || w.line && w.unit > sndPrice(g) * BTP.supply.homeDear) return null; /* trop cher chez elle : elle achète au marché de Rasi */ if (!madeHere(g)) return w; if (localLaw()) return null; return localOutput(g) * BTP.supply.localWeeks + unsoldHere(g) < need * BTP.supply.localShare || marketPrice(g) > w.unit * BTP.supply.dear ? w : null; }
const siteLeft = (p, g) => { const z = chantierSiteOf(p); return Math.max(0, (p.materials[g] || 0) - (p.consumed[g] || 0) - commissionCover(p, g) - (z ? ownedBy(z, g) : 0)); };
// Les semaines d'attente de ses matériaux, promises dans l'offre : la traversée, s'il faut un navire
function supplyLead(ps, a = null) { let w = 0; for (const p of ps) if (p.materials && p.materials.machines > 0) { const q = projectMachineQuote(p); w = Math.max(w, q ? (q.due - state.day) / 7 + 3 : ATELIERS.autoMaxWeeks); } /* ses machines viennent des Ateliers, à leur date */ for (const p of ps) for (const M of p.type === 'road' ? p.plan : [p]) for (const g in M.materials || {}) { if (!worksGood(g) || !(M.materials[g] > 0)) continue; if (a && worksStock(a, g) >= M.materials[g]) continue; const x = supplyAbroad(g, M.materials[g], a); if (x) w = Math.max(w, (x.weeks || orderedLeadWeeks(x.r)) + 2); } return w; }
function supplyWeek(a) {
  const P = state.projects.filter(p => p.btp === a.id && p.materials && p.type !== 'road' && (p.status === 'active' || p.type === 'segment' && p.status === 'queued')), S = BTP.supply, need = {}, Z = worksSites(a);
  for (const p of P) for (const g in p.materials) if (worksGood(g)) need[g] = (need[g] || 0) + siteLeft(p, g);
  a.btp.need = { ...need }; // ce que ses chantiers attendent encore : une société commune le garde pour elle
  const shop = shopShare(a);
  for (const L of (housingOffice() || {}).lots || []) if (L.a === a.id && L.st === 'town') for (const [g, q] of Object.entries(PROJECTS.houseBlock.materials)) if (worksGood(g)) shop[g] = (shop[g] || 0) + q * PROG.plan.per * 2; // un bourg de société commune : les matériaux des premières maisons partent pendant qu'on le trace
  // 1. Du port et de ses entrepôts aux chantiers, le plus proche d'abord : ce qu'ils consommeront dans les semaines qui viennent
  for (const p of Z.length ? P : []) { if (p.status !== 'active' || !p.depotId) continue; const z = chantierSiteOf(p), d = depotById(p.depotId); if (!z || !d) continue;
    for (const z0 of Z.length > 1 ? Z.slice().sort((x, y) => cartDays(cellOf(x), cellOf(d)) - cartDays(cellOf(y), cellOf(d))) : Z) { const from = depotById(z0.depotId); if (!from) continue;
    for (const g in p.materials) { const have = Math.min(Math.max(0, z0.paid[g] || 0), Math.max(0, (from.stock[g] || 0) - promisedFrom(from, g))); if (!(have > 0.01)) continue; const want = Math.min(siteLeft(p, g), Math.max(0, chantierWant(p, g) - ownedBy(z, g) - contractIncoming(z, g))); if (!(want > 0.01)) continue;
      const q = Math.min(have, lotUp(g, want)), c = (z0.paidCost[g] || 0) * q / z0.paid[g], T = btpTop(p); z0.paid[g] -= q; z0.paidCost[g] = Math.max(0, (z0.paidCost[g] || 0) - c); z.paidCost[g] = (z.paidCost[g] || 0) + c; T.btpSpent = (T.btpSpent || 0) + c; a.btp.cost += c; need[g] = Math.max(0, need[g] - q);
      if (from.id === d.id) z.paid[g] = (z.paid[g] || 0) + q; else { z.out[g] = (z.out[g] || 0) + q; state.transports.push({ id: state.nextId++, good: g, qty: q, total: q, from: from.id, to: d.id, project: p.id, facility: null, siteTo: z.id, blocked: null }); } } } }
  // 2. Du dehors au port : un navire par bien et par mois, payé de sa caisse, sa caisse de là-bas avançant ce qui manque
  for (const g in shop) need[g] = (need[g] || 0) + shop[g]; // et ce que son atelier n'a trouvé ni chez elle ni au pays
  for (const g in need) {
    const left = need[g] * (1 + S.spare) - worksStock(a, g) - worksSea(a, g) - ((state.pacts || []).length ? pactShield(P, g) : 0) - (a.public ? officeShield(g) : 0); if (!(left > 0) || !(need[g] > worksStock(a, g) + worksSea(a, g) + 0.01) || state.ships.some(s => s.owner === 'works:' + a.id && s.good === g && state.day - s.orderDay < S.everyDays)) continue;
    const w = supplyAbroad(g, need[g], a); if (!w) continue; let q = Math.ceil(left); const cost = q * w.unit; if (cost < S.min && need[g] * w.unit < S.min * 0.4) continue;
    if (cost > a.cash * S.cash) homeSend(a, Math.min(btpLine(a), cost / S.cash - Math.max(0, a.cash))); q = Math.min(q, Math.floor(Math.max(0, a.cash) * S.cash / w.unit), Math.floor(derogRoom('works:' + a.id, g))); if (!(q >= 1)) continue; worksImport(a, g, q, w.r, w.line, w.gap);
  }
}
// Les deux branches d'une entreprise d'ingénierie partagent leur stock : l'atelier prend d'abord dans celui des chantiers, au même port. Rend ce qui lui manque encore, bien par bien
function shopShare(a) {
  const out = {}; if (a.guest || a.local || a.btp.shop) return out; const z = atelierSite(a), W = worksSites(a).find(x => x.depotId === z.depotId), need = {}; let room = atelierCapQ(a) * 4;
  for (const o of orderQueue(a)) { const P = ordDef(o), n = Math.max(0, Math.min(o.qty - o.done - (o.started ? 1 : 0), Math.floor(room / P.Q))); room -= n * P.Q; for (const [g, q] of Object.entries(P.materials)) need[g] = (need[g] || 0) + n * q; }
  for (const g in need) {
    if (!worksGood(g)) continue; let miss = need[g] - ownedBy(z, g) - contractIncoming(z, g) - sumQty(state.transports, t => t.atelierMat === a.id && t.good === g) - sumQty(state.inTransit, t => t.atelierMat === a.id && t.good === g); if (!(miss > 1e-6)) continue;
    const d = W && depotById(W.depotId), have = W ? Math.min(Math.max(0, W.paid[g] || 0), Math.max(0, d ? (d.stock[g] || 0) - promisedFrom(d, g) : 0)) : 0, q = Math.min(miss, have); if (q > 1e-6) { const c = (W.paidCost[g] || 0) * q / W.paid[g]; W.paid[g] -= q; W.paidCost[g] = Math.max(0, (W.paidCost[g] || 0) - c); z.paid[g] = (z.paid[g] || 0) + q; z.paidCost[g] = (z.paidCost[g] || 0) + c; miss -= q; }
    if (miss > 1e-6 && (a.stall[g] || 0) > 0) out[g] = miss; }
  return out;
}
function worksImport(a, g, q, r, line = null, gap = 0) {
  const Q = line ? lineQuote(line, g, q) : importQuote(g, q, r), P = state.port, per = IMPORT.shipCapacityT / GOODS[g].tons; worksSite(a, true);
  const gift = gap > 0 ? Math.min(gap * q, Math.max(0, a.home.cash)) : 0; if (gift > 0) { a.home.cash -= gift; a.home.gift = (a.home.gift || 0) + gift; a.cash += gift; txn(a, 'recap', gift, '', 0, 'sa maison'); flow('goldIn', gift); extIn('investment', gift); }
  impNote('works:' + a.id, g, q); policyCount(g, q);
  a.cash -= Q.cost; txn(a, 'import', -Q.cost, '', 0, 'matériaux'); a.btp.supply = (a.btp.supply || 0) + Q.cost - gift; flow('customs', Q.customs); if (Q.customsLost > 0) { flow('customsLost', Q.customsLost); if (state.defense) state.defense.leak = (state.defense.leak || 0) + Q.customsLost; }
  flow('goldOutPrivate', Q.value + Q.freight); extOut('imports', Q.value + Q.freight); worldTrade(Q.route, g, -q); gflow(g, 'importPrivate', q);
  for (let left = q; left > 0.5; left -= per) state.ships.push({ id: state.nextId++, name: IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length], good: g, qty: Math.min(left, per), orderDay: state.day, arriveDay: Q.arriveDay, status: Q.orderWeeks > 0 ? 'order' : 'sea', orderUntil: state.day + Q.orderWeeks * 7, route: Q.route, owner: 'works:' + a.id, land: false, forDepot: null, portId: P.depotId, unitCost: (Q.cost - gift) / q });
  addLog(`${a.name} fait venir ${cargo(g, q)} de ${ROUTES[Q.route].name} pour ses chantiers : ${madeHere(g) ? 'le pays n’en produit pas assez' : 'le pays n’en produit pas'}.`);
}
const worksFee = (o, fee) => { const a = worksOwner(o); if (a) { a.cash -= fee; txn(a, 'quay', -fee); a.btp.cost += fee; } };
function worksReceive(s, n, P) { const a = worksOwner(s.owner), port = depotById(P.depotId), z = a && worksSite(a, true); port.stock[s.good] = (port.stock[s.good] || 0) + n; if (!z) { sndReceive(s.good, n, s.unitCost || 0); return; } z.depotId = port.id; z.paid[s.good] = (z.paid[s.good] || 0) + n; z.paidCost[s.good] = (z.paidCost[s.good] || 0) + n * (s.unitCost || 0); }
// Une entreprise qui ferme : la Société rachète son stock, au plus au prix du marché
function worksStockSell(a) { for (const z of worksSites(a)) { const d = depotById(z.depotId); for (const g in z.paid) { const q = Math.min(Math.max(0, z.paid[g] || 0), d ? Math.max(0, d.stock[g] || 0) : 0); if (!(q > 1e-6)) continue; const u = marketPrice(g) * 0.7; state.snd.cash -= q * u; sndReceive(g, q, u); txn(state.snd, 'buy', -q * u, g, q, a.name); a.cash += q * u; } centralState().sites = centralState().sites.filter(s => s !== z); } }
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
// Partie antérieure (SAVE_VERSION 116) : les entreprises du continent ont un numéro de société, comme les fondateurs ; rien n'est encore levé
function migrateEng() { for (const a of ateliers()) if (a.btp && !a.local) a.dirs = { works: newDir(), shop: newDir() }; addLog('Trois sortes de marchés : les travaux vont aux entreprises de travaux, l’équipement aux ateliers, l’usine clé en main à une entreprise d’ingénierie ou à un consortium. Deux maisons qui livrent ensemble peuvent fusionner.'); }
// Partie antérieure (SAVE_VERSION 120) : les entreprises de travaux déjà venues du continent ouvrent leur atelier ; celle qui a fusionné ici garde son atelier d'ici
function migrateEngCountries() {
  for (const a of (state.btpGuests || []).slice()) if (!a.ei) engInstall(a.id); state.engNext = state.day + 30;
  const o = housingOffice(); if (o) { o.lots = []; o.at = {}; for (const l of o.leases) if (!l.renew) { const k = idx(l.x, l.y); o.at[k] = (o.at[k] || 0) + (l.homes || PROG.house.homes) * PROG.house.places / PROG.house.homes; } }
  addLog('Chaque pays a son entreprise d’ingénierie, avec un atelier, une ligne directe vers chez elle et ses goûts. L’Office du logement annonce chaque année un programme et ses financements.');
}
function migrateWorksCapital() {
  state.worksStores = []; for (const a of state.btpGuests || []) { a.firmId = a.firmId || state.nextId++; Object.assign(a, { week: emptyAccounts(), cum: emptyAccounts(), unsold: {} }); }
  addLog(`Les entreprises de travaux peuvent lever des bons sur un marché signé, des obligations, puis ouvrir leur capital aux gens d’ici. Un ouvrage de plus de ${fmt(BTP.unique)} part en lot unique, et l’État signe.`);
}
// Chaque mois : la paie des techniciens de l'entreprise, venus de son pays ; une région sans chantier depuis six mois est quittée
function btpMonth(a) {
  menWeek(a);
  techsWeek(a); const B = a.btp;
  B.quiet = B.quiet || {}; for (const R of B.regions.slice()) { B.quiet[R] = [...btpSites(a), ...btpLots(a)].some(p => projectRegion(p) === R) ? 0 : (B.quiet[R] || 0) + 1; if (B.quiet[R] > 26) { B.regions = B.regions.filter(r => r !== R); delete B.quiet[R]; } }
}

// ================= L'argent des entreprises de travaux (25 décembre 2026, décisions de l'auteur) =================
// Elles ne prêtent à personne : bâtir avale déjà leur caisse. Dans l'ordre, elles lèvent des bons sur un marché signé, des obligations, puis ouvrent leur capital aux gens d'ici.
// Ensemble, elles fondent des sociétés communes de matériaux, tenues par quelqu'un du métier, et bâtissent des entrepôts près de leurs chantiers.
const payNote = (k, v, income) => { if (k !== 'ep') { payHolder(k, v, income); return; } state.debt.reserve += v; if (income) poolEarn('firms', v); };
const worksCost = (a, v) => { a.btp.interest = (a.btp.interest || 0) + v; a.btp.gain = (a.btp.gain || 0) - v; };
// Ce que l'Épargne populaire a prêté à une entreprise de travaux, et ce qu'elle peut encore y mettre : jamais plus que dans un autre groupe, et dans le rang des obligations longues
const epPaper = a => (a.notes || []).filter(n => n.k === 'ep').reduce((t, n) => t + n.v, 0) + (a.bons || []).reduce((t, b) => t + b.v * b.h.filter(h => h.k === 'ep').reduce((s, h) => s + h.s, 0), 0);
const epWorksRoom = a => Math.max(0, Math.min(poolRoom('long'), Math.max(PATRONS.epFirst, epBase() * PATRONS.epGroup) - epPaper(a) - (a.sh || []).filter(h => h.k === 'ep').reduce((t, h) => t + (h.cost || 0), 0)));
// Les prêteurs se partagent un titre selon ce que chacun peut mettre, comme pour une levée de l'État
function paperSplit(a, v) { const L = noteBuyers(a.boss, a).slice(0, BTP.bons.holders), all = L.reduce((t, b) => t + b.v, 0), got = Math.min(v, all); return got < 100 ? { got: 0, h: [] } : { got, h: L.map(b => ({ k: b.k, s: b.v / all })) }; }

// ---------- Les bons de chantier ----------
const bonOf = p => p.btpBon || 0;
const bonsOf = a => (a.bons || []).reduce((t, b) => t + b.v, 0);
const clientLeft = p => Math.max(0, (p.btpPrice || 0) * (p.btpShare ?? 1) - (p.btpPaid || 0)); // ce que le client doit encore
// Ce qu'un bon apporterait encore juste avant le dernier versement : une entreprise le compte quand elle répond à un appel d'offres
const bonAhead = (a, price) => Math.min(BTP.bons.share * price * BTP.pay[2], noteRoom(a.boss, a) * 0.5);
// Le chantier a besoin d'argent avant le prochain versement de son client : elle en lève, dans la limite de ce que ce client doit encore
function bonRaise(a, p) {
  if (p.status !== 'active' || !(p.btpStep >= 1) || p.btpStep > 2) return; const est = p.btpEst || 0, goal = p.btpStep === 1 ? est * 0.5 : est, spent = p.btpSpent || 0;
  const need = Math.max(goal * 1.1 - spent, est * (1 - (p.progress || 0)) * 0.2) - btpFund(p) - Math.max(0, a.cash - btpHeld(a)) / Math.max(1, btpSites(a).length), v = Math.min(need, clientLeft(p) * BTP.bons.share - bonOf(p)); if (v < BTP.bons.min) return;
  const S = paperSplit(a, v); if (S.got < BTP.bons.min * 0.5) return; for (const h of S.h) payNote(h.k, -S.got * h.s, false);
  a.cash += S.got; txn(a, 'loan', S.got, '', 0, 'obligations'); p.btpBon = bonOf(p) + S.got; (a.bons = a.bons || []).push({ p: p.id, name: p.name, day: state.day, at: state.day, of: S.got, v: S.got, rate: BTP.bons.rate, h: S.h }); a.btp.bonsAll = (a.btp.bonsAll || 0) + S.got;
}
// Rendre sur des bons : les intérêts depuis la dernière fois, puis le capital. Rend ce qui a été rendu
function bonPay(a, L, v) {
  let got = 0; for (const b of L) {
    const i = Math.min(Math.max(0, a.cash), b.v * b.rate * (state.day - b.at) / 365); if (i > 0) { a.cash -= i; txn(a, 'interest', -i, '', 0, 'obligations'); for (const h of b.h) payNote(h.k, i * h.s, true); worksCost(a, i); } b.at = state.day;
    const q = Math.min(b.v, v - got, Math.max(0, a.cash)); if (q > 0) { a.cash -= q; txn(a, 'repay', -q, '', 0, 'obligations'); b.v -= q; got += q; for (const h of b.h) payNote(h.k, q * h.s, false); }
  }
  a.bons = a.bons.filter(b => b.v > 0.5 || (b.v > 0 && (got += b.v, false))); if (!a.bons.length) delete a.bons; return got;
}
// À chaque versement du client, ce qui dépasse la limite est rendu ; à la fin, tout. Un marché perdu laisse un bon sans gage : il se rend sur la caisse libre
function bonRepay(p, all = false) {
  const a = btpBySite(p); if (!a || !(bonOf(p) > 0)) return; const over = bonOf(p) - (all ? 0 : clientLeft(p) * BTP.bons.share); if (over > 0.5) p.btpBon = Math.max(0, bonOf(p) - bonPay(a, (a.bons || []).filter(b => b.p === p.id), over));
  if (all) { for (const b of a.bons || []) if (b.p === p.id) b.p = null; p.btpBon = 0; }
}
const bonsLoose = a => (a.bons || []).filter(b => !b.p);
function bonsWeek(a) {
  for (const p of btpSites(a)) if (p.btpPrice) bonRaise(a, p);
  const L = bonsLoose(a), free = Math.max(0, a.cash - btpHeld(a)); if (L.length && free > 10) bonPay(a, L, Math.min(free, L.reduce((t, b) => t + b.v, 0)));
}
// La fin d'un marché : les bons, puis les associés du consortium, puis ce que l'entreprise a gagné
function contractEnd(p) {
  if (p.btpEnded) return; p.btpEnded = true; const a = btpBySite(p), G = p.btpGroup || []; bonRepay(p, true); const r = (p.btpPaid || 0) - (p.btpSpent || 0) + (p.status === 'done' ? (p.btpPrice || 0) * (1 - (p.btpShare ?? 1)) : 0); /* ce qu'elle a avancé lui revient en dix ans */ groupSettle(p); if (!a) return;
  a.btp.gain = (a.btp.gain || 0) + r * (1 - G.reduce((t, g) => t + g.s, 0)); for (const g of G) { const b = btpFirm(g.a); if (b) b.btp.gain = (b.btp.gain || 0) + r * g.s; }
}

// ---------- Les obligations, puis des parts ----------
const paperStock = a => worksSites(a).reduce((t, z) => t + Object.values(z.paidCost).reduce((s, v) => s + Math.max(0, v || 0), 0), 0);
const jvStake = a => liveFirms().reduce((t, x) => { const s = shareOfK(x, 'a:' + a.id); return s > 0 ? t + s * Math.max(0, simpleWorth(x)) : t; }, 0);
// Ce que vaut son affaire d'ici : sa caisse libre, son stock, ce qu'on lui doit, ses parts ; moins ses dettes
const worksWorth = a => Math.max(0, a.cash - btpHeld(a)) + paperStock(a) + (a.guest ? 0 : founderClaims(a).reduce((t, c) => t + c.v, 0)) + jvStake(a) - notesOf(a) - bonsLoose(a).reduce((t, b) => t + b.v, 0) - (a.loan || 0) - (a.mother || 0);
const noteCap = a => Math.max(0, (worksWorth(a) + notesOf(a) + homeLine(a)) * BTP.capital.notes - notesOf(a));
function worksNotes(a, v, why) {
  v = Math.min(v, noteCap(a)); if (v < BTP.capital.min) return 0; const S = paperSplit(a, v); if (S.got < BTP.capital.min * 0.5) return 0;
  for (const h of S.h) { const q = S.got * h.s; payNote(h.k, -q, false); (a.notes = a.notes || []).push({ k: h.k, v: q, of: q, rate: PATRONS.notes.rate, end: state.day + PATRONS.notes.years * 365, day: state.day }); }
  a.cash += S.got; txn(a, 'loan', S.got, '', 0, 'obligations'); addLog(`${a.name} lève ${fmt(Math.round(S.got))} d’obligations à ${fmt(PATRONS.notes.rate * 100)} % sur ${fmt(PATRONS.notes.years)} ans, ${why}. ${affList(S.h.map(h => holderThe(h.k))).replace(/^l/, 'L')} ${S.h.length > 1 ? 'les prennent' : 'les prend'}.`); return S.got;
}
const localPart = a => (a.sh || []).filter(h => h.k !== 'home').reduce((t, h) => t + h.s, 0);
// Elle ouvre son capital d'ici : l'Épargne populaire (après toutes les obligations), le fonds des diplômés, les patrons qui placent leur argent. Sa maison garde la majorité
function openCapital(a, v) {
  if (a.public) return 0;
  const K = BTP.capital, W = worksWorth(a), left = K.open - localPart(a); if (W < K.worthMin || left < 0.02) return 0;
  const B = []; if (!state.worksWait) B.push({ k: 'ep', v: Math.min(epWorksRoom(a), Math.max(0, epBase() * PATRONS.ep.shares - epShares())) }); if (state.vc && state.vc.cash > 3000) B.push({ k: 'vc', v: state.vc.cash * 0.2 });
  for (const p of patrons()) if (!p.atelier && !p.country && !p.admin && p.amb === 'fin' && p.purse > 3000) B.push({ k: 'p:' + p.id, v: p.purse * 0.4 });
  const L = B.filter(b => b.v >= 100), all = L.reduce((t, b) => t + b.v, 0), sMax = Math.min(K.step, left / (1 - localPart(a))), got = Math.min(v, all, W * sMax / (1 - sMax)); if (got < K.min * 0.5) return 0; const s = got / (W + got);
  a.sh = a.sh || [{ k: 'home', s: 1 }]; for (const h of a.sh) h.s *= 1 - s;
  for (const b of L) { const q = got * b.v / all, h = a.sh.find(h => h.k === b.k) || a.sh[a.sh.push({ k: b.k, s: 0, cost: 0 }) - 1]; payHolder(b.k, -q, false); h.s += s * b.v / all; h.cost = (h.cost || 0) + q; }
  a.cash += got; txn(a, 'recap', got, '', 0, 'capital d’ici'); addLog(`${a.name} ouvre son capital d’ici : ${fmtP(s * 100)} % pour ${fmt(Math.round(got))}, à ${affList(L.map(b => holderThe(b.k)))}.`); return got;
}
// Une fois par an, la moitié de ce qu'elle a gagné se partage : ses associés d'ici touchent leur part, celle de sa maison reste dans sa caisse
function worksDividends(a) {
  if (a.public && a.btp.year !== undefined && a.btp.year !== gameDate().getUTCFullYear()) a.btp.gainSum = (a.btp.gainSum || 0) + (a.btp.gain || 0); const B = a.btp, y = gameDate().getUTCFullYear(); if (B.year === undefined) B.year = y; if (B.year === y) return; const g = B.gain || 0; let paid = 0;
  if (g > 0) for (const h of a.sh || []) { if (h.k === 'home') continue; const v = Math.min(g * BTP.capital.payout * h.s, Math.max(0, a.cash - btpHeld(a))); if (v < 1) continue; a.cash -= v; txn(a, 'div', -v, '', 0, 'ses propriétaires'); payHolder(h.k, v, true); h.got = (h.got || 0) + v; paid += v; }
  B.years = [{ y: B.year, gain: Math.round(g), paid: Math.round(paid) }, ...(B.years || [])].slice(0, 10); B.gain = 0; B.year = y;
}
// Le mois : ce qui lui a manqué pour répondre aux appels d'offres se lève en obligations, puis en parts ; puis les dossiers communs
function worksCapitalMonth() {
  state.worksWait = false; if (!worksOpen()) return;
  for (const a of btpAll()) { worksDividends(a); const miss = (a.btp.miss || 0) * 1.1; a.btp.miss = 0;
    if (miss < BTP.capital.min) { let v = (btpFree(a) - BTP.capital.rich) * 0.5; for (const n of (a.notes || []).slice()) { if (v < 100) break; const q = Math.min(v, n.v); a.cash -= q; txn(a, 'repay', -q, '', 0, 'obligations'); n.v -= q; v -= q; payNote(n.k, q, false); if (n.v < 1) a.notes = a.notes.filter(z => z !== n); } continue; } // riche et sans besoin : elle rend ses obligations avant l'heure
    const cap = Math.min(miss, noteCap(a)), got = worksNotes(a, cap, 'pour prendre plus de chantiers'); if (cap - got >= BTP.capital.min && poolRoom('long') < cap - got) state.worksWait = true; a.btp.more = miss - got; }
  for (const a of btpAll()) { if (a.btp.more >= BTP.capital.min) openCapital(a, a.btp.more); delete a.btp.more; }
  if (!(state.jvNext > state.day)) { state.jvNext = state.day + 30; if (jvTry()) state.jvNext = state.day + BTP.jv.every; }
  trioMonth(); storageMonth(); storesSync(); if (!(state.storeNext > state.day)) { state.storeNext = state.day + 30; if (storeTry()) state.storeNext = state.day + BTP.store.every; }
}
// Elle ferme : les bons, les obligations, puis ses associés. Ses parts dans les sociétés communes passent aux autres associés
function worksDebtEnd(a) {
  for (const b of a.bons || []) { const q = Math.min(Math.max(0, a.cash), b.v); a.cash -= q; txn(a, 'repay', -q, '', 0, 'obligations'); for (const h of b.h) { payNote(h.k, q * h.s, false); if (h.k === 'ep') poolEarn('lost', (b.v - q) * h.s); } } delete a.bons;
  for (const n of a.notes || []) { const q = Math.min(Math.max(0, a.cash), n.v); a.cash -= q; txn(a, 'repay', -q, '', 0, 'obligations'); payNote(n.k, q, false); if (n.k === 'ep') poolEarn('lost', n.v - q); } a.notes = []; epLost(a);
  for (const x of liveFirms()) { const h = (x.sh || []).find(z => z.k === 'a:' + a.id), rest = h && x.sh.filter(z => z !== h); if (!h || !rest.length) continue; const t = rest.reduce((s, z) => s + z.s, 0); for (const z of rest) z.s += h.s * z.s / t; x.sh = rest; }
  for (const S of state.worksStores || []) S.by = S.by.filter(b => b.a !== a.id);
}

// ---------- Les sociétés communes de matériaux ----------
const jvMembers = x => { const L = x && x.private && x.sh ? x.sh.filter(h => h.k.startsWith('a:') && h.s > 1e-6).map(h => h.k.slice(2)) : []; return L.length ? L : null; };
const worksBuyer = f => f.works || (f.kind === 'build' && (projectById(f.project) || {}).btp) || null; // l'entreprise de travaux derrière un acheteur de la bourse
const jvKeep = (ids, g) => ids.reduce((t, id) => { const a = btpFirm(id); return t + (a && a.btp.need ? a.btp.need[g] || 0 : 0); }, 0);
const jvOne = type => type === 'limeKiln' ? ['un', 'commun'] : ['une', 'commune'];
const jvName = (type, c) => { const base = `${FACILITIES[type].name} ${jvOne(type)[1]} ${dePlace(cellAt(c.x, c.y))}`; return base; };
const jvFirms = () => liveFirms().filter(jvMembers);
// Ce que chaque entreprise a mis dans ses chantiers depuis un an, par bien
function worksUse() { const U = {}; for (const p of state.projects) if (p.btp && p.btpKind !== 'equip' && p.materials && p.type !== 'road' && (p.startDay ?? -1e9) > state.day - 365) for (const g in p.materials) { const u = U[p.btp] = U[p.btp] || {}; u[g] = (u[g] || 0) + p.materials[g] / 12; } return U; }
// Ce qu'elle peut mettre dans un projet commun : sa caisse libre, ce que sa maison avance, et des obligations pour la moitié au plus
const canPut = (a, want) => { const own = Math.max(0, btpFree(a) - (homeBtp(a) ? BTP.locals.keep : BTP.capital.keep)) + btpLine(a), n = Math.min(want * 0.5, noteCap(a), noteRoom(a.boss, a)); return own + (n >= BTP.capital.min ? n : 0); };
function putIn(a, v, why) { let miss = v - Math.max(0, btpFree(a) - (homeBtp(a) ? BTP.locals.keep : BTP.capital.keep)); if (miss > 0) miss -= worksNotes(a, Math.min(miss, v * 0.5), why); if (miss > 0) homeSend(a, Math.min(miss, btpLine(a))); const q = Math.min(v, Math.max(0, a.cash - btpHeld(a))); a.cash -= q; txn(a, 'put', -q, '', 0, why || ''); return q; }
// Les entreprises qui consomment assez d'un matériau pour nourrir une usine ou une carrière s'entendent, et cherchent quelqu'un du métier
// Les plus gros consommateurs ; une locale y a sa place dès qu'elle en use un peu, en plus des trois autres
const jvWho = (L, all) => { const S = L.filter(x => x.u >= all * (homeBtp(x.a) ? BTP.locals.jv : BTP.jv.small)).sort((x, y) => y.u - x.u), B = S.slice(0, BTP.jv.members), h = S.find(x => homeBtp(x.a) && !B.includes(x)); return h ? [...B, h] : B; };
// Le deuxième site : leurs chantiers s'éloignent de l'usine commune, et le transport payé en trop dépasse ce qu'un site de plus coûterait
function jvSecond() {
  const J = BTP.jv, P = state.projects.filter(p => p.btp && p.btpKind !== 'equip' && p.materials && p.type !== 'road' && (p.startDay ?? -1e9) > state.day - 365), out = [];
  for (const [g, type] of Object.entries(J.goods)) {
    if (!privateTypes().includes(type) || ((state.concessionRefused || {})[type] || 0) > state.day || !Object.keys(inputsOf(FACILITIES[type])).every(madeHere)) continue;
    const X = jvFirms().filter(x => x.type === type && siteOfFirm(x)); if (!X.length) continue; const tpl = PROJECTS[facilityTemplate(type)], one = siteOutputMonth(FACILITIES[type]), pay = buildCost(projectPlan0(type)) / J.payback / 12;
    const who = new Set(X.flatMap(jvMembers)), S = X.map(x => cellOf(siteOfFirm(x))), at = {}; // ce que leurs chantiers ont demandé en un an, case par case, et ce que la charrette coûte depuis l'usine la plus proche
    for (const p of P) if (who.has(p.btp) && p.materials[g] > 0) { const k = p.x + ',' + p.y, z = at[k] = at[k] || { c: cellAt(p.x, p.y), q: 0 }; z.q += p.materials[g] / 12; }
    const D = Object.values(at).map(z => ({ ...z, now: Math.min(...S.map(s => landCost(g, s, z.c))) })).filter(z => isFinite(z.now)); if (D.reduce((t, z) => t + z.q * z.now, 0) < pay) continue;
    const best = state.cells.filter(c => isLandCell(c) && !S.includes(c) && !siteError(tpl, c)).map(c => { let save = 0, q = 0; for (const z of D) { const v = z.now - landCost(g, c, z.c); if (v > 0) { save += v * z.q; q += z.q; } } return { c, save, q }; }).filter(z => z.save > pay && z.q >= one * J.use).sort((a, b) => b.save - a.save).find(z => !siteError(tpl, z.c, offerSelf(type, z.c)) && newSiteViability(type, z.c).ok);
    if (!best) continue; const jv = jvWho([...who].map(id => ({ a: btpFirm(id), u: P.reduce((t, p) => t + (p.btp === id ? p.materials[g] || 0 : 0), 0) })).filter(x => x.a), 1).map(x => x.a.id); if (!jv.length) continue;
    const near = X.slice().sort((a, b) => landCost(g, cellOf(siteOfFirm(a)), best.c) - landCost(g, cellOf(siteOfFirm(b)), best.c))[0]; out.push({ g, type, c: best.c, jv, v: best.save, far: { name: near.name, save: best.save } });
  }
  return out.sort((a, b) => b.v - a.v)[0] || null;
}
function jvTry() {
  if ((state.privateFinanceQueue || []).some(q => q.jv) || state.dossiers.some(d => d.data && d.data.jv) || jvFirms().some(x => !siteOfFirm(x))) return false;
  const J = BTP.jv, U = worksUse(), out = [];
  for (const [g, type] of Object.entries(J.goods)) {
    if (!privateTypes().includes(type) || ((state.concessionRefused || {})[type] || 0) > state.day) continue; const def = FACILITIES[type], one = siteOutputMonth(def), L = btpAll().map(a => ({ a, u: (U[a.id] || {})[g] || 0 })), all = L.reduce((t, x) => t + x.u, 0);
    if (!(one > 0) || all < one * J.use * (1 + jvFirms().filter(x => x.type === type).length * 2) || !Object.keys(inputsOf(def)).every(madeHere)) continue;
    const by = jvWho(L, all), tot = buildCost(projectPlan0(type)) * J.own * J.works, sum = by.reduce((t, x) => t + x.u, 0); if (by.reduce((t, x) => t + canPut(x.a, tot * x.u / sum), 0) < tot) continue;
    const tpl = PROJECTS[facilityTemplate(type)], c = privateSite(tpl); if (siteError(tpl, c, offerSelf(type, c)) || !newSiteViability(type, c).ok) continue; out.push({ g, type, c, jv: by.map(x => x.a.id), v: all * marketPrice(g) });
  }
  const b = jvSecond() || out.sort((x, y) => y.v - x.v)[0]; if (!b) return false; const names = affList(b.jv.map(id => btpFirm(id).name)), what = FACILITIES[b.type].name.toLowerCase();
  if (CONCESSION.types.includes(b.type) && !fxS('concessionAuto', false)) { // un gisement : il faut l'accord du ministère
    const N = MINE_ORE[b.type] ? grantAsk(b.type, b.c) : 0, m = siteMinistry(b.type);
    state.dossiers.push({ id: state.nextId++, type: 'concession', ministry: m, day: state.day, until: 0, title: `Demande de concession : ${what} ${atCell(b.c)}${N ? `, ${fmt(N)} niveaux` : ''}`,
      text: `${names} ${b.jv.length > 1 ? 'veulent' : 'veut'} ouvrir ${jvOne(b.type)[0]} ${what} ${jvOne(b.type)[1]} ${dePlace(b.c)}, tenue par quelqu’un du métier, pour servir d’abord ${b.jv.length > 1 ? 'leurs' : 'ses'} chantiers.${b.far ? ` Leur premier site, ${esc(b.far.name)}, est trop loin : ils paient ${fmt(Math.round(b.far.save))} de transport en trop par mois.` : ''}`, effect: N ? `Elle pourra grandir jusqu’à ${fmt(N)} niveaux, pendant ${fmt(GRANT.years)} ans, et verse ${fmt(GRANT.royalty * 100)} % de ses ventes au Trésor.` : `Une ${what} privée ${dePlace(b.c)}.`,
      cost: 0, delay: 'chantier privé, sans file des Travaux publics', refusal: `Les entreprises attendent ${fmt(CONCESSION.refusedWaitWeeks)} semaines avant de redemander.`, acceptLabel: 'Accorder la concession', refuseLabel: 'Refuser', noPenalty: true, groups: {}, data: { type: b.type, x: b.c.x, y: b.c.y, n: N, jv: b.jv } });
    addLog(`${names} ${b.jv.length > 1 ? 'demandent' : 'demande'} une concession pour ${jvOne(b.type)[0]} ${what} ${jvOne(b.type)[1]} ${dePlace(b.c)}.`); return true;
  }
  const g = MINE_ORE[b.type] ? grantNew(b.type, b.c, grantAsk(b.type, b.c)) : null, e = startPrivateSite(b.type, b.c, g, b.jv); if (e) { if (g) grantBack(g.id); return false; }
  addLog(`${names} ${b.jv.length > 1 ? 's’entendent' : 'veut un associé'} pour bâtir ${jvOne(b.type)[0]} ${what} ${jvOne(b.type)[1]} ${dePlace(b.c)}.${b.far ? ` ${esc(b.far.name)} est trop loin de leurs chantiers : ${fmt(Math.round(b.far.save))} de transport en trop par mois.` : ''}`); return true;
}
// Le jour du financement : les entreprises de travaux mettent leur part, le reste de l'argent propre vient de quelqu'un du métier, qui la dirige
function jvFund(q, total) {
  const J = BTP.jv, own = total * J.own, U = worksUse(), g = FACILITIES[q.type].output, L = q.jv.map(btpFirm).filter(Boolean).map(a => ({ a, u: Math.max(0.01, (U[a.id] || {})[g] || 0) })), sum = L.reduce((t, x) => t + x.u, 0); if (!L.length) return null;
  { const T = trioFund(q, own, L); if (T) return T; }
  let left = own * J.works; const jv = []; for (const x of L) { const w = own * J.works * x.u / sum, v = Math.min(w, canPut(x.a, w)); if (v > 1) jv.push({ a: x.a, v }); left -= Math.max(0, v); }
  if (!jv.length || left > own * J.works * 0.25) return null; const need = own * (1 - J.works) + Math.max(0, left);
  let p = patrons().filter(z => !z.atelier && !z.country && !z.admin && tradesOf(z).includes(q.type) && groupCash(z) >= need && mgmtRoom(z) > 0 && canStart(z, q.type)).sort((a, b) => b.purse - a.purse)[0] || null;
  if (!p) { const got = savingsOut(need); if (got < need * 0.9) { savingsIn(got); return null; } p = newPatron({ type: q.type, amb: 'bat', from: 'directeur' }); p.purse = got; }
  return { p, own: Math.min(need, groupCash(p)), jv };
}
function jvPay(F) {
  const mine = takeOwn(F.p, F.own), sh = []; let all = mine.got; if (F.ep) { state.debt.reserve -= F.ep; sh.push({ k: 'ep', s: F.ep, cost: F.ep }); all += F.ep; } for (const z of F.jv) { const v = putIn(z.a, z.v, 'pour une société commune'); if (v > 0) { sh.push({ k: 'a:' + z.a.id, s: v }); all += v; } }
  return { got: all, sh: [...sh.map(h => ({ ...h, s: h.s / all, since: state.day })), ...mine.sh.map(h => ({ k: h.k, s: h.s * mine.got / all }))] };
}

// L'usine montée à trois : l'Épargne finance, quelqu'un du métier opère, l'entreprise d'ici est associée et n'achète plus ailleurs. L'Épargne est rachetée en huit ans ; il reste 60-40 ou 50-50
function trioFund(q, own, L) {
  const T = BTP.trio, h = L.filter(x => homeBtp(x.a)).sort((a, b) => b.u - a.u)[0]; if (!h) return null; const s = h.u >= siteOutputMonth(FACILITIES[q.type]) * T.big ? 0.6 : 0.5, ep = Math.round(own * T.ep), mine = (own - ep) * s, need = own - ep - mine;
  if (ep > poolRoom('shares') || canPut(h.a, mine) < mine) return null; let p = patrons().filter(z => !z.atelier && !z.country && !z.admin && tradesOf(z).includes(q.type) && groupCash(z) >= need && mgmtRoom(z) > 0 && canStart(z, q.type)).sort((a, b) => b.purse - a.purse)[0] || null;
  if (!p) { const got = savingsOut(need); if (got < need * 0.9) { savingsIn(got); return null; } p = newPatron({ type: q.type, amb: 'bat', from: 'directeur' }); p.purse = got; }
  return { p, own: Math.min(need, groupCash(p)), jv: [{ a: h.a, v: mine }], ep, trio: { a: h.a.id, s, next: state.day + 365 } };
}
// Chaque année où l'usine gagne, elle rachète un huitième de la part de l'Épargne ; une année de perte repousse le rachat
function trioMonth() {
  for (const x of liveFirms()) { const T = x.trio; if (!T || state.day < T.next) continue; const h = x.sh.find(z => z.k === 'ep'); if (!h) { delete x.trio; x.partner = T.a; continue; } T.from = T.from || h.s; T.next = state.day + 90; if (!(yearProfit(x) > 0) || (x.lossMonths || 0) > 0) continue;
    const s = Math.min(h.s, T.from / BTP.trio.years), v = Math.round(Math.max(h.cost * s / h.s, firmWorth(x) * s)); if (v < 1 || freeCashOf(x) < v) continue; const back = h.cost * s / h.s; x.cash -= v; payHolder('ep', v, false); if (v > back) poolEarn('shares', v - back); h.cost -= back; h.s -= s; if (h.s < 1e-4) x.sh = x.sh.filter(z => z !== h); for (const z of x.sh) z.s /= 1 - s; T.next = state.day + 365; groupsRefresh();
    addLog(`${x.name} rachète ${fmtP(s * 100)} % à l’Épargne populaire, pour ${fmt(v)}.${x.sh.some(z => z.k === 'ep') ? '' : ` Elle est toute à ${affList(x.sh.map(z => holderThe(z.k)))}.`}`); }
}
// L'entreprise d'ici associée d'une usine n'achète ce bien qu'à elle, tant qu'elle en a
const captiveOf = x => x && x.private ? (x.trio ? x.trio.a : x.partner || null) : null;

// ---------- L'entreposage, un métier : bâtir un entrepôt, le louer dix ans à un seul client, puis le lui laisser ----------
// state.storage : { id, p, depot, name, by: [{ k, s, bal }], lead, cost, rent, from, until, due, paid }
const storages = () => state.storage || [];
const storagePool = () => storages().reduce((t, b) => t + b.by.reduce((s, h) => s + (h.k === 'ep' ? h.bal || 0 : 0), 0), 0);
function storageLead(cost) {
  const K = BTP.storage, all = storages().length; return btpAll().filter(a => !a.public && (homeBtp(a) || K.kinds.includes(kindOf(a))) && !(all > 3 && storages().filter(b => b.lead === a.id).length >= all * K.most)).map(a => ({ a, r: homeBtp(a) ? K.kinds.length : K.kinds.indexOf(kindOf(a)), can: canPut(a, cost * K.lead) })).filter(x => x.can >= cost * K.min).sort((x, y) => x.r - y.r || y.can - x.can)[0] || null;
}
// Un entrepôt commandé pour la Société de distribution : si une entreprise peut le bâtir et le louer, le Trésor n'avance rien
function storageTake(p) {
  const K = BTP.storage; if (p.type !== 'warehouse' || p.private || p.ownerPay || p.warehouseOwner || p.agency || p.district || p.btp || !worksOpen() || !state.depots.some(d => d.warehouse && d.owner === 'cap')) return false; const cost = typeCost('warehouse') * worksRatio(), z = storageLead(cost); if (!z) return false;
  const by = [{ k: 'a:' + z.a.id, v: Math.min(z.can, cost * K.lead) }]; let left = cost - by[0].v; const ep = Math.min(left, poolRoom('sci')); if (ep >= 100) { by.push({ k: 'ep', v: ep }); left -= ep; }
  for (const q of patrons().filter(q => !q.atelier && !q.country && !q.admin && ['fin', 'bat'].includes(q.amb) && q.purse > 3000).sort((a, b) => b.purse - a.purse)) { if (left < 1) break; const v = Math.min(left, q.purse * K.one); if (v >= 100) { by.push({ k: 'p:' + q.id, v }); left -= v; } } if (left > 1) return false;
  const a = z.a, own = putIn(a, by[0].v, 'pour un entrepôt à louer'); if (own < by[0].v * 0.9) { a.cash += own; txn(a, 'put', own); return false; } a.cash += own; txn(a, 'put', own); for (const h of by.slice(1)) { payHolder(h.k, -h.v, false); a.cash += h.v; txn(a, 'shared', h.v, '', 0, 'associés de l’entrepôt'); }
  if (!a.firmId) a.firmId = state.nextId++; Object.assign(p, { private: true, firmId: a.firmId, warehouseOwner: 'snd', storage: true }); p.name += ' (loué)';
  (state.storage = storages()).push({ id: state.nextId++, p: p.id, depot: 0, name: p.name, lead: a.id, by: by.map(h => ({ k: h.k, s: h.v / cost, bal: h.v })), cost: Math.round(cost), rent: 0, from: null, until: null, due: 0, paid: 0 });
  addLog(`${a.name} bâtit l’entrepôt ${dePlace(cellAt(p.x, p.y))} à ses frais${by.length > 1 ? `, avec ${affList(by.slice(1).map(h => holderThe(h.k)))}` : ''}, et le louera ${fmt(K.years)} ans à la Société de distribution. Le Trésor n’avance rien.`); return true;
}
function storageMonth() {
  const K = BTP.storage; for (const b of storages().slice()) {
    if (!b.depot) { const p = projectById(b.p); if (!p || p.status === 'stopped') { state.storage = storages().filter(x => x !== b); for (const h of b.by) if (h.k === 'ep') poolEarn('lost', h.bal); continue; } if (p.status !== 'done') continue; const d = depotById(p.depotId); b.depot = p.depotId; b.name = d ? d.name : b.name; b.cost = Math.max(b.cost, Math.round(p.spent || 0)); b.rent = Math.round(privateMonthlyPayment(b.cost, K.rate, K.years * 12)); b.from = state.day; b.until = state.day + Math.round(K.years * 365.25); addLog(`${b.name} ouvre : la Société de distribution le loue ${fmt(b.rent)} par mois, jusqu’au ${shortDate(b.until)}.`); continue; }
    const S = state.snd, want = b.rent + b.due, v = Math.min(want, Math.max(0, S.cash)); b.due = want - v; if (v > 0) { S.cash -= v; txn(S, 'rent', -v, '', 0, b.name); bookAdd(S, 'rent', v); b.paid += v; for (const h of b.by) { const q = v * h.s, i = Math.min(q, h.bal * K.rate / 12), a = h.k.startsWith('a:') && btpFirm(h.k.slice(2)); h.bal = Math.max(0, h.bal - (q - i)); if (h.k === 'ep') { state.debt.reserve += q; poolEarn('shares', i); } else payHolder(h.k, q); if (a) h.got = (h.got || 0) + q; } }
    if (state.day >= b.until && b.due < 1) { state.storage = storages().filter(x => x !== b); for (const h of b.by) if (h.k === 'ep' && h.bal > 1) poolEarn('lost', h.bal); addLog(`${b.name} : le contrat est fini, l’entrepôt est à la Société de distribution. Elle ne paie plus de loyer.`); }
  }
  for (const S of state.worksStores || []) for (const t of S.by) { if (!t.rent || !S.depot) continue; const a = btpFirm(t.a), I = S.by.filter(b => b.s > 0), all = I.reduce((n, b) => n + b.s, 0); if (state.day - S.open > K.years * 365 || !all) { delete t.rent; continue; } if (!a) continue; const v = Math.min(t.rent, Math.max(0, a.cash - btpHeld(a))); a.cash -= v; txn(a, 'rent', -v, '', 0, 'entrepôt de chantier'); for (const b of I) payHolder('a:' + b.a, v * b.s / all); t.paid = (t.paid || 0) + v; } // une loueuse loue sa place au lieu de bâtir
}

// ---------- Les entrepôts de chantier : bâtis à plusieurs, chacun y garde son propre stock ----------
const worksSites = a => centralSites().filter(z => z.works === a.id);
const storesOf = a => (state.worksStores || []).filter(S => S.depot && S.by.some(b => b.a === a.id));
function storeSite(a, S) {
  const d = depotById(S.depot); if (!d) return null; let z = centralSites().find(z => z.works === a.id && z.store === S.id); if (!a.firmId) a.firmId = state.nextId++;
  if (!z) { z = { id: -73000000 - state.nextId++, kind: 'works', atelier: a.id, works: a.id, store: S.id, firm: a.firmId, name: `Stock ${dePlaceName(a.name)}`, depotId: d.id, x: d.x, y: d.y, paid: {}, paidCost: {}, out: {}, specs: [], bids: {} }; centralState().sites.push(z); } return z;
}
function storesSync() {
  for (const S of (state.worksStores || []).slice()) { if (S.depot) { if (!depotById(S.depot) || depotById(S.depot).demolished || !S.by.length) { state.worksStores = state.worksStores.filter(x => x !== S); for (const z of centralSites()) if (z.store === S.id) z.specs = []; } continue; }
    const p = projectById(S.p); if (!p || p.status === 'stopped') { state.worksStores = state.worksStores.filter(x => x !== S); continue; }
    if (p.status === 'done') { S.depot = p.depotId; S.open = state.day; const d = depotById(p.depotId); if (d) d.owner = 'works:' + S.by[0].a; addLog(`${affList(S.by.map(b => (btpFirm(b.a) || { name: '?' }).name))} : entrepôt de chantier ouvert ${REGIONS_IN[S.R]}.`); } }
}
function storeTry(home = false) { // home : entre entreprises d'ici, dès trois ouvrages dans l'année
  const T = home ? { ...BTP.store, works: BTP.locals.store.works, days: BTP.locals.store.days } : BTP.store, port = cellOf(portDepot()), by = {}; if ((state.worksStores || []).some(S => !S.depot)) return false;
  for (const p of state.projects) if (p.btpPrice > 0 && p.btp && p.btp !== OFFICE_ID && (!home || homeBtp(btpBySite(p) || {})) && p.type !== 'road' && p.type !== 'segment' && (p.startDay ?? -1e9) > state.day - 365) { const R = projectRegion(p), x = by[R] = by[R] || { n: 0, a: {}, c: {} }; x.n++; x.a[p.btp] = (x.a[p.btp] || 0) + 1; const k = p.x + ',' + p.y; x.c[k] = (x.c[k] || 0) + 1; }
  for (const [R, x] of Object.entries(by).sort((a, b) => b[1].n - a[1].n)) {
    if (x.n < T.works || (state.worksStores || []).some(S => S.R === R)) continue; const tpl = PROJECTS.warehouse, heart = Object.entries(x.c).sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number), h = cellAt(heart[0], heart[1]); if (cartDays(port, h) < T.days) continue;
    const c = state.cells.filter(c => isLandCell(c) && regionOf(c) === R && !siteError(tpl, c)).sort((a, b) => cartDays(h, a) - cartDays(h, b))[0], cost = typeCost('warehouse') * worksRatio(); if (!c || cartDays(h, c) > 1) continue;
    const L = Object.entries(x.a).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ a: btpFirm(id), n })).filter(z => z.a).slice(0, T.members), rent = home ? [] : L.filter(z => kindOf(z.a) === 'rent'), own = L.filter(z => !rent.includes(z)); // une loueuse garde son argent pour ses chantiers : elle paie un loyer, un bâtisseur met les murs
    if (rent.length && !own.length) { const b = storageLead(cost); if (!b || b.can < cost * BTP.storage.lead) continue; own.push({ a: b.a, n: 1 }); } const sum = own.reduce((t, z) => t + z.n, 0), all = L.reduce((t, z) => t + z.n, 0); if (!own.length || own.some(z => canPut(z.a, cost * z.n / sum) < cost * z.n / sum)) continue;
    const lead = own[0].a; if (!lead.firmId) lead.firmId = state.nextId++; const p = newProjectRecord({ type: 'warehouse', name: `Entrepôt de chantier ${dePlace(c)}`, ministry: tpl.ministry, x: c.x, y: c.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), private: true, firmId: lead.firmId, warehouseOwner: 'works:' + lead.id });
    state.projects.push(p); if (launchProject(p)) { state.projects = state.projects.filter(q => q !== p); continue; } for (const z of own) { const q = putIn(z.a, cost * z.n / sum, 'pour un entrepôt de chantier'); lead.cash += q; txn(lead, 'put', q, '', 0, 'entrepôt de chantier'); }
    (state.worksStores = state.worksStores || []).push({ id: state.nextId++, R, p: p.id, day: state.day, cost: Math.round(cost), by: [...own.map(z => ({ a: z.a.id, s: z.n / sum })), ...rent.map(z => ({ a: z.a.id, s: 0, rent: Math.round(privateMonthlyPayment(cost * z.n / Math.max(all, 1), BTP.storage.rate, BTP.storage.years * 12)) }))], depot: 0 });
    addLog(`${affList(own.map(z => z.a.name))} ${own.length > 1 ? 'bâtissent ensemble' : 'bâtit'} un entrepôt de chantier ${dePlace(c)}, pour ${fmt(Math.round(cost))}.${rent.length ? ` ${affList(rent.map(z => z.a.name))} y ${rent.length > 1 ? 'louent' : 'loue'} une place.` : ''}`); return true;
  }
  return false;
}
// Chaque semaine : elle remplit son entrepôt chez les producteurs du pays, au prix du marché, de ce que ses chantiers usent en un mois et demi
function storeWeek(a) {
  const L = storesOf(a); if (!L.length) return; const T = BTP.store, U = worksUse()[a.id] || {}; let cash = Math.max(0, btpFree(a) - (homeBtp(a) ? BTP.locals.keep : BTP.capital.keep)) * T.cash;
  for (const S of L) { const z = storeSite(a, S); if (!z) continue; z.specs = []; for (const g in U) { if (!worksGood(g) || !madeHere(g)) continue; const T0 = U[g] * T.months / L.length, q = Math.min(T0 - ownedBy(z, g) - contractIncoming(z, g), cash / Math.max(1e-9, marketPrice(g))); if (q < 1) continue; cash -= q * marketPrice(g); z.specs.push({ g, flowMonthly: q, T: T0, kind: 'inputs' }); } }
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
  engAsk: {
    subject: 'works', ministry: 'works', with: 'foreign', sort: () => 'pros',
    check() { const G = engAsking(); return G ? [{ key: 'engAsk:' + G.id, prio: 62, v: 1, d: { id: G.id, w: G.name, o: G.origin, dc: affDe(G.origin) } }] : []; },
    title: a => `${a.d.o} veut installer son entreprise d’ingénierie`,
    open: ['{w}, entreprise d’ingénierie {dc}, demande à s’installer chez nous.'],
    cause: a => { const T = BTP.taste[a.d.id] || {}, t = tasteText(a.d.id); return `Elle a les deux métiers, un atelier et des équipes de travaux. ${(BTP.kinds[BTP.kind[a.d.id]] || {}).name || 'Entreprise'} : ${(BTP.kinds[BTP.kind[a.d.id]] || {}).text || ''}. ${t ? `Elle cherche surtout ${t} : elle y baisse sa marge.` : 'Elle n’a pas de préférence.'}${T.floor ? ` Ailleurs, elle ne travaille pas à moins de ${fmtP(T.floor * 100)} % de marge.` : ''}${T.jv ? ' Elle propose aussi de bâtir des bourgs avec leurs maisons, en société commune avec l’Office du logement.' : ''}`; },
    after: () => [['Sans elle', 'moins d’offres sur nos marchés, et des prix qui montent']],
    options(a) { const T = BTP.taste[a.d.id] || { top: 0 }; return engHere(a.d.id) ? [] : [{ id: 'yes', x: 'eng', on: true, label: 'L’accueillir', when: 'Tout de suite', text: `Elle arrive avec ${fmt(ATELIERS.capital)}. Sa maison peut lui avancer jusqu’à ${fmt(T.top)} de plus.`, run: () => engInstall(a.d.id) },
      { id: 'no', x: 'eng', label: 'Refuser', when: `Elle redemandera dans ${fmt(Math.round(BTP.askAgain / 365))} ans`, text: 'Nos entreprises gardent leurs marchés.', run: () => { (state.engNo = state.engNo || {})[a.d.id] = state.day + BTP.askAgain; state.engNext = state.day + BTP.askEvery; addLog(`Nous refusons l’installation de ${BTP.guests.find(G => G.id === a.d.id).name}.`); return null; } }]; },
  },
  lotSign: {
    subject: 'works', ministry: 'works', with: 'finance', sort: () => 'budget',
    check() { return tenderBook().list.slice(0, 60).flatMap(r => r.lots.filter(L => L.status === 'open' && L.sign && L.bids.length).map(L => ({ key: `lot:${r.id}:${L.i}`, prio: 84, v: Math.round(L.bids[0].price), d: { r: r.id, i: L.i, w: r.name, o: r.whoN, n: fmt(L.bids.length), p: fmt(Math.min(...L.bids.map(b => b.price))) } }))); },
    title: a => `Un marché à signer : ${a.d.w}`,
    openOf: a => a.d.n === '1' ? 'une seule offre est arrivée pour {w}, à {p}.' : '{n} offres sont arrivées pour {w}. La moins chère est à {p}.', open: [''],
    cause: a => `${/^\d+ × /.test(a.d.w) ? `Ces ouvrages partent en un seul paquet, au-dessus de ${fmt(BTP.unique)}` : `Cet ouvrage dépasse ${fmt(BTP.unique)} à lui seul : il part en lot unique`}, et l’État signe. Client : ${a.d.o}.`,
    after: () => [['Sans signature', `le chantier attend ; six mois après l’appel, les offres tombent`]],
    options(a) { const r = tenderBook().list.find(x => x.id === a.d.r), L = r && r.lots[a.d.i]; if (!L || L.status !== 'open') return [];
      return [...L.bids.slice(0, 4).map((b, i) => ({ id: 'o:' + b.a.join('+'), x: 'lot', on: i === 0, label: b.n.join(', '), when: `${fmt(b.weeks)} semaines`, text: `${fmt(b.price)}${b.n.length > 1 ? `, à ${fmt(b.n.length)} ensemble` : ', seule'}. Capacité ${fmt(b.power || 0)} sur 100, carnet plein à ${fmt(b.load || 0)} %.${b.out ? ` Plus de ${fmtP(BTP.award.over * 100)} % au-dessus de la moins chère.` : ''}`, run: () => lotSign(a.d.r, a.d.i, b.a.join('+')) })),
        { id: 'again', x: 'lot', label: 'Relancer l’appel', when: `Dans ${fmt(BTP.again)} semaines`, text: 'Les offres d’aujourd’hui tombent.', run: () => { lotDrop(r, L, 'relancé par l’État'); return null; } }]; },
  },
  btpLaw: {
    subject: 'works', ministry: 'works', sort: () => 'pros',
    check() { const q = (worksOffice() || { btp: {} }).btp.waitN || 0; return officeAlone() && founded('works') && voletWritten('works.construction') && !lawWait('construction') && q >= BTP.askQueue ? [{ prio: 57, v: q, d: { n: fmt(q), s: fmt(btpLots(worksOffice()).length) } }] : []; },
    title: () => 'Ouvrir les chantiers de l’État aux entreprises',
    open: ['{n} chantiers attendent un technicien de l’Office, qui en mène déjà {s}.', '{n} chantiers sont en file. Avec les seuls techniciens de l’Office, elle ne se videra pas.'],
    cause: () => `La loi donne à l’Office de construction tous les chantiers directs de l’État. Un technicien en suit ${fmt(BTP.sitesPerT)}. Les entreprises ont les leurs.`,
    after: () => [['En attendant', 'des ouvrages payés au budget, et jamais commencés']],
    options: () => [lawLever('construction', { 'works.construction': 'mixte' }, 'La mise en concurrence', `L’Office et les entreprises répondent au même appel d’offres, le moins cher gagne. Une cellule de marchés publics coûte ${fmt(Math.round(cellCost()))} par mois et suit ${fmt(BTP.cell.projects)} chantiers.`),
      lawLever('construction', { 'works.construction': 'entreprises' }, 'L’État ordonnateur', 'L’Office se fracture en entreprises d’ici, et toutes répondent aux appels d’offres.', false)],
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
