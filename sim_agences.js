'use strict';
// Rasi – les sept agences de l'État (28 décembre 2026, demande de l'auteur) : chacune a sa caisse, une enveloppe fermée du compte Investissement (ENV, sim_tresor.js).
// Trois se créent ici (infrastructures, concessions, capital humain) : un directeur payé par le ministère de tutelle, et les chantiers de leurs ministères à leur charge.
// Les quatre autres existent déjà : participations, Office du logement, Office de construction, réserve stratégique. État : state.bodies = { clé : { day, dir } }.

const HOUSES_STATE = {
  infra: { name: 'Société des infrastructures logistiques', pays: 'Routes, ports, eaux, fleuve', mins: ['works', 'transport'], host: 'works', env: ['infra'] },
  conc: { name: 'Société des concessions', pays: 'Mines et lots concédés', mins: ['mines'], host: 'mines', env: ['conc'] },
  human: { name: 'Agence du capital humain', pays: 'Écoles, santé, étrangers', mins: ['school', 'health'], host: 'school', env: ['human'], types: ['refugeeCamp'] },
  part: { name: 'Participations de l’État', pays: 'Entreprises publiques et parts', env: ['ent', 'acq'], see: ['La Veille économique', 'holdings'] },
  office: { name: 'Office du logement', pays: 'Bourgs et logements', env: ['office'], see: ['L’Office', 'interior', 'Office du logement'] },
  btp: { name: 'Office de construction', pays: 'Les chantiers qu’il bâtit lui-même', env: [], see: ['L’Office', 'works', 'Office de construction'] },
  reserve: { name: 'Réserve stratégique', pays: 'Vivres, outils et matériaux de réserve', env: ['reserve'], see: ['La réserve', 'commerce', 'Réserve stratégique'] },
};
const AGENCY_NEW = ['infra', 'conc', 'human'];
const houseBook = () => state.bodies || (state.bodies = {});
const bodyOpen = k => k === 'part' ? Object.keys(state.enterprises || {}).length > 0 : k === 'office' ? !!housingOffice() : k === 'btp' ? !!worksOffice() : k === 'reserve' ? !!reserveState().agency : !!houseBook()[k];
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
const houseWorks = k => state.projects.filter(p => statePaid(p) && !p.agency && p.type !== 'segment' && (k === 'reserve' ? /^reserve/.test(p.type) : AGENCY_NEW.includes(k) && (HOUSES_STATE[k].mins.includes(p.ministry) || (HOUSES_STATE[k].types || []).includes(p.type))));
// Le partage du vote : ce que ses ministères ont obtenu pour bâtir
function voteSplit(V) {
  if (!V) return {}; if (!V.wk) V.wk = {}; const cap = k => HOUSES_STATE[k].mins.reduce((t, m) => t + (((V.by || {})[m] || {}).capex || 0), 0) * (1 + SESSION.worksMargin);
  for (const k of AGENCY_NEW) if (bodyOpen(k) && V.wk[k] === undefined) V.wk[k] = Math.min(V.works, cap(k));
  return V.wk;
}
function houseWhy(k) {
  const H = HOUSES_STATE[k]; if (bodyOpen(k)) return 'Elle existe déjà.'; if (!H.mins.some(m => founded(m))) return `Il faut d’abord un ministère ${duMinistere(H.host)}.`;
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
  const sum = f => H.env.reduce((t, e) => t + f(e), 0), cash = b ? b.cash : sum(e => envNow(tresSync(), e)) + (o ? o.cash : 0), due = b ? 0 : sum(e => envDue(e).reduce((t, x) => t + x[1], 0)), cost = W.reduce((t, p) => t + projectLeft(p), 0);
  const dir = AGENCY_NEW.includes(k) ? (houseBook()[k] || {}).dir : b ? (b.chief ? { name: b.chief.name || b.chief } : null) : null;
  return { k, H, open, W, dir, voted: b || !V ? null : sum(envTarget), cash, paid: b ? null : sum(e => T.paid[e] + (T.w[e] || 0)), due, cost, short: AGENCY_NEW.includes(k) && V ? Math.max(0, cost - cash) : 0, on: b ? btpSites(b).length : W.filter(p => p.status === 'active').length, wait: W.filter(p => p.status !== 'active').length };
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
