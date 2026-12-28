'use strict';
// Rasi – les sept agences de l'État (28 décembre 2026, demande de l'auteur) : chacune a sa caisse, une enveloppe fermée du compte Investissement (ENV, sim_tresor.js).
// Trois se créent ici (infrastructures, concessions, capital humain) : un directeur payé par le ministère de tutelle, et les chantiers de leurs ministères à leur charge.
// Les cinq autres existent déjà : participations, Office du logement, Office de construction, réserve stratégique, et l'ancienne centrale d'export, devenue Agence de commercialisation. État : state.bodies = { clé : { day, dir } }.

const HOUSES_STATE = {
  infra: { name: 'Société des infrastructures logistiques', short: 'Infrastructures', pays: 'Routes, ports, eaux, fleuve', mins: ['works', 'transport'], host: 'works', env: ['infra'] },
  conc: { name: 'Société des concessions', short: 'Concessions', pays: 'Mines, prospection et lots concédés', mins: [], types: ['quarry', 'clayPit', 'ironMine', 'coalMine'], of: 'industry', host: 'industry', env: ['conc'] },
  human: { name: 'Agence du capital humain', short: 'Capital humain', pays: 'Écoles, santé, étrangers', mins: ['school', 'health'], host: 'school', env: ['human'], types: ['refugeeCamp'] },
  part: { name: 'Participations de l’État', short: 'Participations', pays: 'Entreprises publiques et parts', env: ['ent', 'acq'], see: ['La Veille économique', 'holdings'] },
  office: { name: 'Office du logement', short: 'Logement', pays: 'Bourgs et logements', env: ['office'], see: ['L’Office', 'interior', 'Office du logement'] },
  btp: { name: 'Office de construction', short: 'Construction', pays: 'Les chantiers qu’il bâtit lui-même', env: [], see: ['L’Office', 'works', 'Office de construction'] },
  reserve: { name: 'Réserve stratégique', short: 'Réserve', pays: 'Vivres, outils et matériaux de réserve', env: ['reserve'], see: ['La réserve', 'commerce', 'Réserve stratégique'] },
  trade: { name: 'Agence de commercialisation', short: 'Commercialisation', pays: 'Contrats de vente à l’étranger', env: [] },
};
// Les pages qu'une agence reprend à un ministère dès qu'elle existe (Charles, 28 décembre 2026 : « des agences, pas des tableaux de bord ») : [ministère, direction, pages (toutes si vide), nom de l'onglet].
// own : ses onglets à elle ; flat : chaque page reprise est un onglet
const HOUSE_PAGES = {
  infra: { own: ['board', 'prog', 'firms', 'book'], take: [['transport', 'Ports'], ['transport', 'Manutention'], ['transport', 'Fleuve et rail'], ['transport', 'Agence du fleuve'], ['works', 'Routes'], ['works', 'Eaux']] },
  conc: { own: ['board', 'prog', 'firms', 'book'], take: [['economy', 'Filières', ['Lots en concession', 'Incitations'], 'Concessions'], ['industry', 'Prospection']] },
  human: { own: ['board', 'prog', 'firms', 'book'], take: [['school', 'Écoles et élèves', ['Les écoles', 'Ce qu’il faut bâtir'], 'Écoles'], ['health', 'Hôpitaux'], ['health', 'Dispensaires'], ['health', 'Paludisme', ['La quinine'], 'Quinine'], ['interior', 'Réfugiés']] },
  part: { own: ['book'], take: [['holdings', 'Entreprises publiques'], ['holdings', 'Participations'], ['holdings', 'Comptes annuels'], ['holdings', 'Restructuration'], ['holdings', 'Capital'], ['holdings', 'Friches']] },
  office: { own: [], flat: true, take: [['interior', 'Office du logement']] },
  btp: { own: ['prog', 'book'], take: [['works', 'Office de construction']] },
  reserve: { own: ['prog', 'book'], take: [['commerce', 'Réserve stratégique']] },
  trade: { own: ['board', 'prog', 'firms', 'book'], take: [] },
};
const AGENCY_NEW = ['infra', 'conc', 'human'];
const houseBook = () => state.bodies || (state.bodies = {});
const bodyOpen = k => k === 'part' ? Object.keys(state.enterprises || {}).length > 0 : k === 'office' ? !!housingOffice() : k === 'btp' ? !!worksOffice() : k === 'reserve' ? !!reserveState().agency : k === 'trade' ? !!tradeAcct() || tradeDeals().length > 0 : !!houseBook()[k];
// Quelle caisse paie un chantier de l'État : celle de l'agence de son ministère, sinon celle des Travaux publics
function workEnv(p) {
  const t = p && btpTop(p); if (!t) return 'works';
  const k = AGENCY_NEW.find(k => bodyOpen(k) && (HOUSES_STATE[k].mins.includes(t.ministry) || (HOUSES_STATE[k].types || []).includes(t.type))); return k || 'works';
}
const workEnvs = () => ['works', ...AGENCY_NEW.filter(bodyOpen)];
const envIn = p => ENV[workEnv(p)].name; // « Société des infrastructures logistiques », pour dire quelle caisse est vide
const agencyEnv = a => a.kind === 'office' ? 'office' : ['river', 'water'].includes(a.kind) && bodyOpen('infra') ? 'infra' : 'prog';
// L'argent des chantiers de l'État, toutes caisses ensemble : avant le premier vote, il est commun
const worksRoomAll = () => voteNow() ? workEnvs().reduce((t, k) => t + Math.max(0, envRoom(k)), 0) : envRoom('works');
const houseWorks = k => k === 'trade' ? state.projects.filter(p => p.ownerPay === 'exp') : state.projects.filter(p => statePaid(p) && !p.agency && p.type !== 'segment' && (k === 'reserve' ? /^reserve/.test(p.type) : AGENCY_NEW.includes(k) && (HOUSES_STATE[k].mins.includes(p.ministry) || (HOUSES_STATE[k].types || []).includes(p.type))));
// Le partage du vote : ce que ses ministères ont obtenu pour bâtir
function voteSplit(V) {
  if (!V) return {}; if (!V.wk) V.wk = {}; const cap = k => HOUSES_STATE[k].mins.reduce((t, m) => t + (((V.by || {})[m] || {}).capex || 0), 0) * (1 + SESSION.worksMargin);
  // les Mines sont à l'Industrie : la Société des concessions prend la part de ses propres chantiers dans ce que l'Industrie a obtenu
  const part = k => { const m = HOUSES_STATE[k].of, L = m ? state.projects.filter(p => statePaid(p) && !p.agency && p.ministry === m && ['active', 'queued', 'planned'].includes(p.status)) : [], sum = L => L.reduce((t, p) => t + projectLeft(p), 0), all = sum(L); return all > 0 ? sum(L.filter(p => HOUSES_STATE[k].types.includes(p.type))) / all * (((V.by || {})[m] || {}).capex || 0) * (1 + SESSION.worksMargin) : 0; };
  for (const k of AGENCY_NEW) if (bodyOpen(k) && V.wk[k] === undefined) V.wk[k] = Math.min(V.works, cap(k) + part(k));
  return V.wk;
}
function houseWhy(k) {
  const H = HOUSES_STATE[k]; if (bodyOpen(k)) return 'Elle existe déjà.'; if (![...H.mins, H.host].some(m => founded(m))) return `Il faut d’abord un ministère ${duMinistere(H.host)}.`;
  return hireable('D') < 1 ? 'Aucun diplômé (D) n’est libre pour la diriger.' : '';
}
const bodyCost = () => WAGES.D * civilPay();
// Créer une agence : son directeur est nommé, et sa part de l'enveloppe des Travaux publics passe chez elle
function houseCreate(k) {
  const why = houseWhy(k); if (why) return why; const V = voteNow(), T = tresSync(), all = state.projects.filter(p => statePaid(p) && !p.agency && ['active', 'queued'].includes(p.status) && p.type !== 'segment'), cost = L => L.reduce((t, p) => t + projectLeft(p), 0), was = envNow(T, 'works'), tot = cost(all.filter(p => workEnv(p) === 'works'));
  state.nextId++; houseBook()[k] = { day: state.day, dir: makeLeader(true) }; heldRefresh();
  if (V) { const part = tot > 0 ? Math.min(1, cost(all.filter(p => workEnv(p) === k)) / tot) : 0, left = Math.max(0, V.works - Object.values(V.wk || {}).reduce((t, v) => t + v, 0) - T.paid.works), v = was * part; (V.wk = V.wk || {})[k] = left * part; T.E.works -= v; T.got.works -= v; T.E[k] += v; T.got[k] += v; envFill(); }
  const D = houseBook()[k].dir; journalOfficiel(HOUSES_STATE[k].host, (ministerOf(HOUSES_STATE[k].host) || {}).name || '—', HOUSES_STATE[k].name, `Créée, ${D.name} la dirige`);
  addLog(`${HOUSES_STATE[k].name} : l’agence est créée, ${D.name} la dirige. Elle a sa caisse, et paie ses chantiers elle-même.`); return null;
}
// Où en est une agence, d'une ligne : ses chantiers, son argent, ce qui lui manque
function houseView(k) {
  const H = HOUSES_STATE[k], open = bodyOpen(k), W = houseWorks(k).filter(p => ['active', 'queued', 'planned'].includes(p.status)), b = k === 'btp' ? worksOffice() : null, o = k === 'office' ? housingOffice() : null, T = tresState(), V = voteNow();
  const sum = f => H.env.reduce((t, e) => t + f(e), 0), cash = b ? b.cash : k === 'trade' ? (tradeAcct() || { cash: 0 }).cash : sum(e => envNow(tresSync(), e)) + (o ? o.cash : 0), due = b ? 0 : k === 'trade' ? W.reduce((t, p) => t + projectLeft(p), 0) : sum(e => envDue(e).reduce((t, x) => t + x[1], 0)), cost = W.reduce((t, p) => t + projectLeft(p), 0);
  const dir = AGENCY_NEW.includes(k) ? (houseBook()[k] || {}).dir : b ? (b.chief ? { name: b.chief.name || b.chief } : null) : null;
  return { k, H, open, W, dir, voted: b || !V || k === 'trade' ? null : sum(envTarget), cash, paid: b || k === 'trade' ? null : sum(e => T.paid[e] + (T.w[e] || 0)), due, cost, short: AGENCY_NEW.includes(k) && V ? Math.max(0, cost - cash) : 0, on: b ? btpSites(b).length : W.filter(p => p.status === 'active').length, wait: W.filter(p => p.status !== 'active').length };
}
// ---------- L'emprunt des agences et les sociétés de gestion (28 décembre 2026) ----------
// Le joueur fixe une fois par an ce qu'une agence peut lever (state.debtPlan) ; sans montant, elle ne lève rien. Ensuite elle lève seule, pour ce qui manque à ses chantiers.
// La dette suit l'ouvrage : à la livraison, un quai la donne à la société de gestion de son port, qui la paie sur ses droits ; un ouvrage qui ne gagne rien la donne au Trésor.
const HOUSE_LOAN = { years: 10, min: 1000, missWeeks: 13 }; // missWeeks : trois mois d'intérêts impayés, et l'État reprend tout
const houseNeed = k => { const V = voteNow(); if (!V || !bodyOpen(k)) return 0; const T = tresSync(), W = houseWorks(k).filter(p => ['active', 'queued', 'planned'].includes(p.status)); return Math.max(0, W.reduce((t, p) => t + projectLeft(p), 0) - envNow(T, k) - Math.max(0, envTarget(k) - T.got[k]) - levyWait(k)); };
const houseLoanRate = kind => levyRate(HOUSE_LOAN.years, kind) + (fxS('guarantee', false) ? 0 : 0.01); // sans la garantie de l'État, un point de plus, comme l'Office
function houseBorrowWeek() {
  for (const k of AGENCY_NEW) {
    if (!bodyOpen(k) || levyOpen('house:' + k) || houseBook()[k].wait > state.day) continue; const want = Math.floor(Math.min(houseNeed(k), debtCap(k)) / 500) * 500; if (want < HOUSE_LOAN.min) continue;
    const here = state.debt.open ? levyCapacity('local', houseLoanRate('local')) : 0, away = levyCapacity('intl'), kind = here >= want || here >= away ? 'local' : 'intl', v = Math.floor(Math.min(want, Math.max(here, away)) / 500) * 500;
    if (v < HOUSE_LOAN.min || launchLevy(v, HOUSE_LOAN.years, 'house:' + k, { kind, to: { [k]: v }, rate: houseLoanRate(kind) })) { houseBook()[k].wait = state.day + 91; continue; }
    addLog(`${HOUSES_STATE[k].name} : elle lève ${fmt(v)} pour ses chantiers.`);
  }
}
// ---------- L'Agence de commercialisation (Charles, 28 décembre 2026) ----------
// L'ancienne centrale d'export : elle achète à la bourse ce que les contrats promettent et le vend au pays, 2 % pour elle. Son surplus ne remonte plus au Trésor : chaque trimestre, elle cherche ce qui
// empêche de livrer un contrat signé, et paie le quai qui manque, ou prête au producteur de quoi s'agrandir. Un an sans rien à faire : le surplus part au Trésor en janvier. Compte : accts.exp ; mémoire : accts.exp.tr.
const TRADE = { keepMonths: 0.5, short: 0.9, quay: 0.85, loanMonths: 24, rate: 0.04, margin: 1.1 };
const tradeAcct = () => state.centrales ? state.centrales.accts.exp || null : null;
const tradeDeals = () => (state.contracts || []).filter(c => c.endDay > state.day);
const tradeBook = () => { const a = tradeAcct(); return a ? a.tr || (a.tr = { since: state.day, log: [], loans: [] }) : { log: [], loans: [], since: state.day }; };
const tradeKeep = () => centralSites().filter(z => z.acct === 'exp').reduce((t, z) => t + (z.specs || []).reduce((s, x) => s + x.flowMonthly * marketPrice(x.g), 0), 0) * TRADE.keepMonths;
const tradeFund = () => { const a = tradeAcct(); return a && !(a.advance > 0) ? Math.max(0, a.cash - tradeKeep() - houseWorks('trade').filter(p => ['active', 'queued', 'planned'].includes(p.status)).reduce((t, p) => t + projectLeft(p), 0)) : 0; };
const tradeIdle = () => { const B = tradeBook(); return gameDate().getUTCMonth() === 0 && state.day - B.since >= 365 && !B.log.some(l => state.day - l.day < 365); };
// Bien par bien : promis, livré, produit, et ce qui bloque : 'start' (rien n'est encore dû), 'ok', 'port', 'prod' ou 'price'
function tradeLines() {
  const G = {}; for (const c of tradeDeals()) { const x = G[c.good] = G[c.good] || { g: c.good, L: [], due: 0, sent: 0, on: false }; x.L.push(c); x.due += requiredVolume(c); if (c.lastMonth) { x.on = true; x.sent += c.lastMonth.delivered || 0; x.was = (x.was || 0) + c.lastMonth.required; } }
  return Object.values(G).map(x => { const prod = localOutput(x.g) * WEEKS_PER_MONTH, held = exportCentralStock(x.g), P = tradePort(x), miss = Math.max(0, (x.was || 0) - x.sent);
    const why = !x.due || !x.on ? 'start' : x.sent >= x.was * TRADE.short ? 'ok' : held >= miss * 0.5 && (P ? (P.quayUse || 0) >= TRADE.quay : true) ? 'port' : prod < x.due + weeklyUse(x.g) * WEEKS_PER_MONTH ? 'prod' : 'price';
    return { ...x, prod, held, miss, why, P, v: miss * x.L.reduce((t, c) => t + c.price * c.monthly, 0) / Math.max(1e-9, x.L.reduce((t, c) => t + c.monthly, 0)) }; }).sort((a, b) => b.v - a.v);
}
const tradePort = x => { if (x.L.every(c => ROUTES[c.partner].mode === 'land')) return null; const d = exportPort(x.g, x.due); return d ? allPorts().find(P => P.depotId === d.id) || null : null; };
const tradeWhy = x => ({ start: 'le premier mois est en cours', ok: 'rien : le contrat est servi', port: 'le quai ne suit pas', prod: 'le pays n’en produit pas assez', price: 'nos producteurs en demandent plus cher' })[x.why];
const dealNote = (g, text, v) => { const B = tradeBook(); B.log.unshift({ day: state.day, g, text, v }); B.log.length = Math.min(B.log.length, 30); addLog(`Agence de commercialisation : ${text}.`); };
// Le quai : le métier de ce bien sur un quai en pierre libre, sinon un quai en pierre de plus
function tradeQuay(x) {
  const P = x.P, c = quayCatOf(x.g); if (!P) return 'aucun port'; const free = (P.cats || []).findIndex((k, i) => !k && (P.mat || [])[i] === 's'), gear = c && !quayCats(P).includes(c) && free >= 0, cost = gear ? specCost(PROJECTS.quayGear) : portQuayCost('stone'); if (cost > tradeFund()) return `il lui manque ${fmt(Math.round(cost - tradeFund()))}`;
  const e = gear ? equipPort(P, c, free, 'exp') : expandPort(P, 'stone', undefined, 'exp'); if (e) return lowerFirst(e.replace(/\.$/, ''));
  dealNote(x.g, `elle paie ${gear ? `l’équipement d’un quai pour « ${QUAY_CATS[c].name.toLowerCase()} »` : 'un quai en pierre de plus'} à ${depotById(P.depotId).name}, pour livrer ${lowerFirst(GOODS[x.g].name)}`, cost); return '';
}
// Le producteur : celui dont le bien revient le moins cher au port, déjà plein d'ouvriers, et qui peut encore grandir
function tradeLend(x) {
  const B = tradeBook(), to = x.P ? depotById(x.P.depotId) : portDepot(), S = state.facilities.filter(f => !f.ruin && !f.co && siteGood(f) === x.g).map(f => ({ f, e: entOf(f) })).filter(({ f, e }) => e && !e.closed && !B.loans.some(l => l.left > 0.5 && l.site === f.id));
  if (!S.length) return B.loans.some(l => l.left > 0.5 && l.g === x.g) ? 'un prêt est déjà en cours' : 'aucun producteur à qui prêter';
  const ok = S.filter(({ f }) => siteFill(f) >= PRIVATE.growFull); if (!ok.length) return 'les ateliers n’ont pas tous leurs ouvriers : plus grand ne servirait à rien';
  const can = ok.filter(({ f }) => nextGrowth(f).kind && (f.level || 1) < siteMaxLevel(f) && (f.firm || !siteGrowthRefusal()) && !state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && ['active', 'queued', 'planned'].includes(p.status))).map(({ f, e }) => ({ f, e, c: buildCost(specCost(nextGrowth(f).spec)) * TRADE.margin, a: askPrice(f, x.g) + (to ? landCost(x.g, depotById(f.depotId), to) : 0) })).sort((a, b) => a.a - b.a); if (!can.length) return 'aucun producteur ne peut s’agrandir';
  const z = can.find(z => z.c <= tradeFund()); if (!z) return `il lui manque ${fmt(Math.round(Math.min(...can.map(z => z.c)) - tradeFund()))}`;
  const a = tradeAcct(), v = Math.round(z.c), name = z.f.firm ? z.e.name : (ENTERPRISES[z.e.type] || z.e).name; if (z.f.firm) { if (!queuePrivateFinance({ kind: 'expansion', type: z.e.type, facilityId: z.f.id, firmId: z.e.id })) return 'son dossier est déjà déposé'; } else z.f.targetLevel = (z.f.level || 1) + 1;
  a.cash -= v; txn(a, 'lent', -v, '', 0, name); z.e.cash += v; txn(z.e, 'loan', v, '', 0, 'Agence de commercialisation'); B.loans.unshift({ g: x.g, site: z.f.id, firm: z.f.firm || null, type: z.f.type, name, v, left: v, day: state.day });
  dealNote(x.g, `elle prête ${fmt(v)} à ${name} pour s’agrandir et livrer ${lowerFirst(GOODS[x.g].name)}`, v); return '';
}
// Chaque mois : les prêts reviennent ; chaque trimestre : la revue des contrats
function dealMonth() {
  const a = tradeAcct(); if (!a) return; a.name = CENTRALES.expName; for (const z of centralSites()) if (z.acct === 'exp') z.name = CENTRALES.expName; const B = tradeBook();
  for (const l of B.loans) { if (!(l.left > 0.5)) continue; const e = l.firm ? firmById(l.firm) : state.enterprises[l.type]; if (!e || e.closed) { dealNote(l.g, `${l.name} a fermé : ${fmt(Math.round(l.left))} de prêt sont perdus`, 0); l.lost = l.left; l.left = 0; continue; }
    if (state.projects.some(p => p.type === 'expand' && p.facilityId === l.site && ['active', 'queued', 'planned'].includes(p.status)) || state.day - l.day < 91) continue; // le chantier d'abord
    const room = Math.max(0, e.cash - (l.firm ? protectedCash(e) : entSafetyReserve(l.type))), i = Math.min(room, l.left * TRADE.rate / 12), back = Math.min(room - i, l.left, l.v / TRADE.loanMonths); if (!(i + back > 0)) continue;
    e.cash -= i + back; if (i > 0) txn(e, 'interest', -i); if (back > 0) txn(e, 'repay', -back, '', 0, 'Agence de commercialisation'); a.cash += i + back; txn(a, 'lentback', i + back, '', 0, l.name); l.left -= back; if (l.left < 0.5) { l.left = 0; addLog(`${l.name} a rendu son prêt à l’Agence de commercialisation.`); } }
  B.loans = B.loans.filter((l, i) => l.left > 0.5 || i < 20); if (gameDate().getUTCMonth() % 3 !== 0) return;
  B.why = {}; for (const x of tradeLines()) if (x.why === 'port') B.why[x.g] = tradeQuay(x); else if (x.why === 'prod') B.why[x.g] = tradeLend(x);
}
const debtOn = use => state.debt.bonds.reduce((t, b) => t + (b.use === use ? b.principal : 0), 0);
const bondWeekOn = use => state.debt.bonds.reduce((t, b) => t + (b.use === use ? b.principal * b.rate / WEEKS_PER_YEAR : 0), 0);
const stateInterestWeek = () => debtInterestWeek() - AGENCY_NEW.reduce((t, k) => t + bondWeekOn('house:' + k), 0); // les agences paient les leurs
// Une dette change de mains, aux mêmes conditions et chez les mêmes prêteurs : personne n'a emprunté de nouveau, l'année n'en est pas chargée
function debtMove(from, to, v) {
  let left = v; const a = useWho(from), z = useWho(to), D = debtYear();
  for (const b of state.debt.bonds.filter(b => b.use === from).sort((x, y) => x.issueDay - y.issueDay)) {
    const q = Math.min(left, b.principal); if (!(q > 0)) break; left -= q; const same = state.debt.bonds.find(x => x.use === to && x.maturityDay === b.maturityDay && x.issueDay === b.issueDay && x.rate === b.rate && (x.from || x.id) === (b.from || b.id));
    b.principal -= q; if (same) same.principal += q; else state.debt.bonds.push({ ...b, id: state.nextId++, from: b.from || b.id, principal: q, use: to });
  }
  state.debt.bonds = state.debt.bonds.filter(b => b.principal > 1e-6); const q = v - left; if (a !== z) { D.s[a] = (D.s[a] || 0) - q; D.s[z] = (D.s[z] || 0) + q; } return q;
}
const portOnCell = p => allPorts().find(P => { const d = depotById(P.depotId); return d && d.x === p.x && d.y === p.y; }) || null;
const quayWork = p => !!(PROJECTS[p.type] || {}).effect && !!(PROJECTS[p.type].effect.quay || PROJECTS[p.type].effect.gear);
function houseDeliver(p) {
  if (p.agency || !statePaid(p)) return; const k = workEnv(p); if (!AGENCY_NEW.includes(k)) return; const own = debtOn('house:' + k); if (own < 1) return;
  const P = quayWork(p) ? portOnCell(p) : null, v = debtMove('house:' + k, P ? 'mgmt:' + P.depotId : 'works', Math.min(own, fullPrice(p) || p.spent || 0)); if (v < 1) return;
  addLog(`${p.name} est livré : ${fmt(Math.round(v))} de dette passent ${P ? `à la société de gestion du port de ${depotById(P.depotId).name}, qui les paiera sur ses droits` : 'au Trésor'}.`);
}
// Les intérêts d'une agence se prennent dans sa caisse. À sec, le Trésor les avance ; trois mois de suite, il reprend toute la dette. Rend ce que les caisses paient cette semaine
function houseInterest() {
  let all = 0; const T = tresState();
  for (const k of AGENCY_NEW) { const v = bondWeekOn('house:' + k), b = houseBook()[k]; if (!(v > 0) || !b) continue;
    if (envNow(T, k) >= v) { envSpend(k, v, false, 'Intérêts de ses emprunts'); all += v; b.miss = 0; continue; }
    if (fxS('guarantee', false)) continue; b.miss = (b.miss || 0) + 1; if (b.miss < HOUSE_LOAN.missWeeks) continue;
    const q = debtMove('house:' + k, 'works', debtOn('house:' + k)); b.miss = 0; addLog(`${HOUSES_STATE[k].name} ne paie plus ses intérêts depuis trois mois : l’État reprend ses ${fmt(Math.round(q))} de dette.`); if (!debtCounts(k)) tutorFact('finance', -0.1, `${HOUSES_STATE[k].name} ne payait plus : l’État a repris ${fmt(Math.round(q))} de dette que ses comptes ne montraient pas.`); }
  return all;
}
// La société de gestion d'un port : ses intérêts d'abord, puis ce qui dépasse sa réserve rend la dette avant l'échéance
function portDebtWeek(P, a, keep) {
  const use = 'mgmt:' + P.depotId, i = Math.min(bondWeekOn(use), Math.max(0, a.cash)); if (i > 0) { a.cash -= i; txn(a, 'interest', -i); flow('quay', i); plAdd(a, 'interest', i); }
  let extra = Math.max(0, a.cash - keep); for (const b of state.debt.bonds.filter(b => b.use === use).sort((x, y) => y.rate - x.rate)) { const q = Math.min(extra, b.principal); if (!(q > 0)) break; extra -= q; a.cash -= q; b.principal -= q; txn(a, 'repay', -q); plAdd(a, 'repaid', q); payBond(b, q, false); }
  const had = state.debt.bonds.length; state.debt.bonds = state.debt.bonds.filter(b => b.principal > 1e-6); if (state.debt.bonds.length < had && debtOn(use) < 1) addLog(`Le port de ${depotById(P.depotId).name} a rendu toute sa dette.`);
}
// Ce qui finira à la charge du Trésor : la dette d'une agence, moins ses quais en chantier
const debtBack = k => k === 'prog' ? debtOwe('prog') : AGENCY_NEW.includes(k) ? Math.max(0, debtOn('house:' + k) - houseWorks(k).filter(p => ['active', 'queued', 'planned'].includes(p.status) && quayWork(p)).reduce((t, p) => t + fullPrice(p), 0)) : 0;
Object.assign(AFFAIRS, {
  houseNew: {
    subject: 'cabinet', ministry: 'governor', sort: () => 'pros',
    check() { const L = AGENCY_NEW.filter(k => !houseWhy(k) && houseWorks(k).filter(p => ['active', 'queued', 'planned'].includes(p.status) || p.status === 'done' && state.day - p.endDay < 730).length >= 3); return L.length ? [{ prio: 58, v: L.length, d: { n: L.length > 1 ? `${fmtP(L.length)} agences` : 'une agence' } }] : []; },
    title: () => 'Des agences pour les chantiers de l’État',
    open: ['les chantiers sont trop nombreux pour une seule caisse. Nous proposons {n}.', 'nous proposons {n} : à chacune ses chantiers, sa caisse et son directeur.'],
    cause: () => 'Une agence a sa propre caisse. L’argent des autres ne lui sert pas, et le sien ne sert à personne d’autre : ce qu’elle n’a pas, elle ne le bâtit pas. Un virement reste possible, aux Finances.',
    after: () => [['Sans agence', 'tout se paie sur l’enveloppe des Travaux publics']],
    options: () => AGENCY_NEW.filter(k => !houseWhy(k)).map(k => { const W = houseWorks(k).filter(p => ['active', 'queued', 'planned'].includes(p.status)); return { id: k, x: k, label: HOUSES_STATE[k].name, when: 'Tout de suite', month: bodyCost(), on: W.length > 0, text: `${HOUSES_STATE[k].pays}. ${W.length ? `Elle reprend ${fmtP(W.length)} chantier${W.length > 1 ? 's' : ''}, ${fmt(Math.round(W.reduce((t, p) => t + projectLeft(p), 0)))} à payer.` : 'Aucun chantier à reprendre aujourd’hui.'}`, run: () => houseCreate(k) }; }),
  },
});
