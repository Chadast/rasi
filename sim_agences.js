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
