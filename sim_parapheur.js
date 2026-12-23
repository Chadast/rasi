'use strict';
// Rasi – le parapheur du Gouverneur (lot BV4-4) : les pièces, la file, les décisions, les archives.
// Une pièce n'est pas une copie : elle se lit à chaque fois dans ce qui attend une décision du Gouverneur (dossiers des ministères,
// licences d'importation en attente, recommandations des ministres, offres et renouvellements des pays, demandes de la Défense).
// Le parapheur ne garde que les numéros (`seen`) et les archives des décisions ; décider appelle les fonctions qui existent déjà.

const PARA = {
  followDays: [91, 365],   // le relevé des conséquences : 3 mois et 12 mois après la signature
  keep: 500,               // décisions gardées aux archives (les plus anciennes partent)
  spare: '—',              // un indicateur qu'on n'a pas pu lire
  concDay: 15,             // lot BV4-5 : les demandes de concession du mois se règlent le 15…
  concReadDays: 7,         // …avec sept jours de lecture : le 22, la partie s'arrête sur la pièce
  mandateDays: 183,        // une échéance du Mandat à moins de 6 mois devient une pièce
  notesKept: 24,           // notes trimestrielles lues gardées (une note non lue est classée quand la suivante du même ministère arrive)
};
const PARA_GENRES = {
  defense: { name: 'Demande de la Défense', prio: 10 },
  renewal: { name: 'Renouvellement d’un pays', prio: 15 },
  council: { name: 'Conseil local', prio: 18 },
  dossier: { name: 'Dossier d’un ministère', prio: 20 },
  country: { name: 'Offre d’un pays', prio: 25 },
  concession: { name: 'Demande de concession', prio: 30 },
  license: { name: 'Licence d’importation', prio: 40 },
  rec: { name: 'Recommandation d’un ministre', prio: 60 },
  concessions: { name: 'Demandes de concession du mois', prio: 30 },
  mandate: { name: 'Échéances du Mandat', prio: 35 },
  affair: { name: 'Affaire d’un ministre', prio: 22 }, // sim_affaires.js : dépêches urgentes et notes de prospective
  works: { name: 'Point des chantiers', prio: 26 },
  report: { name: 'Rapport de fonctionnement', prio: 45 },
  brief: { name: 'Ce qu’il faut savoir', prio: 55 },
  note: { name: 'Note trimestrielle', prio: 50 },
  notes: { name: 'Notes trimestrielles', prio: 50 }, // lot BV4-8 : les notes non lues d'un trimestre forment une liasse
};
const PARA_PREFIX = { dossier: 'dos', license: 'lic', offer: 'off', rec: 'rec' };

// notes (notes trimestrielles), snap (chiffres du trimestre d'avant), read (échéances du Mandat classées), noteQ (dernier trimestre noté) : lus
// avec leurs valeurs par défaut, sans migration (lot BV4-5)
const parapheurState = () => {
  const P = state.parapheur || (state.parapheur = { next: 1, seen: {}, archive: [] });
  if (!P.notes) { P.notes = []; P.snap = {}; P.read = {}; P.noteQ = 0; }
  return P;
};

// ---------- Lot BV4-5 : concessions du mois, Mandat, notes trimestrielles ----------
// Une demande de concession attend le premier 15 qui suit son dépôt (déposée le 15 ou après : le 15 du mois suivant)
function concessionDay(d) {
  const t = dateOf(d.day), dom = t.getUTCDate();
  return Math.round((Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + (dom < PARA.concDay ? 0 : 1), PARA.concDay) - Date.UTC(START.year, 0, 1)) / 86400000);
}
const concessionsDue = () => state.dossiers.filter(d => d.type === 'concession' && concessionDay(d) <= state.day);
// Le Mandat de la Commission : les bâtiments exigés (feuille de route de la tutelle) et les sièges des ministères ; `due` = jour de l'échéance
function mandateItems() {
  const roadmapTypes = ROADMAP.map(r => r.project || hqType(r.ministry));
  const portfolioOf = id => ministryHost(id) === 'governor' ? 'du Gouverneur' : 'des ' + bureauName(ministryHost(id));
  const hqWhy = id => founded(id) ? `${id === 'governor' ? 'le Gouverneur' : 'le ministère ' + bureauName(id)} quitte ses bureaux de fortune (${fmt(hqFactor(id) * 100)} % de capacité aujourd’hui)`
    : `détache le ministère ${bureauName(id)} (aujourd’hui un portefeuille ${portfolioOf(id)})`;
  // Ce que la commission attend, en quelques mots : installer l'État, pas construire pour construire
  const wants = id => id === 'governor' ? 'Le Gouverneur dans ses murs' : founded(id) ? `Le ministère ${duMinistere(id)} dans ses murs` : `Un ministère ${duMinistere(id)}`;
  const items = [];
  for (const r of ROADMAP) {
    if (r.ministry) {
      // Siège d'un ministère : échéance en mois depuis le débarquement
      if (hqBuilt(r.ministry)) continue;
      const dueDay = Math.round(r.months * 30.44), left = dueDay - state.day;
      items.push({ type: hqType(r.ministry), want: wants(r.ministry), due: dueDay, why: `Exigé par la commission avant le ${shortDate(dueDay)} ; ${hqWhy(r.ministry)}`,
        stamp: left < 0 ? 'En retard' : left <= 61 ? 'Bientôt' : '' });
      continue;
    }
    if (buildingDone(r.project)) continue; // même règle que les objectifs de l'année : un bureau bâti par un district compte aussi
    const ry = roadmapYear(r), late = mandateYear() > ry, due = mandateYear() >= ry;
    const m = Object.keys(MINISTRY_HQ.peripheral).find(k => MINISTRY_HQ.peripheral[k] === r.project);
    items.push({ type: r.project, want: MANDATE_WANTS[r.office] || PROJECTS[r.project].name, dueText: `fin ${START.year + ry - 1}`, why: `Exigé par la commission en ${START.year + ry - 1}${m ? ` ; ouvre le ministère ${bureauName(m)}` : ''}`, stamp: late ? 'En retard' : due ? 'Cette année' : '', due: ry * 365 });
  }
  items.sort((a, b) => a.due - b.due);
  for (const id of [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)]) {
    const type = hqType(id);
    if (hqBuilt(id) || roadmapTypes.includes(type)) continue;
    items.push({ type, want: wants(id), why: hqWhy(id).replace(/^./, c => c.toUpperCase()), stamp: '' });
  }
  return items;
}
// Pour chaque ministère : ses chiffres clés (libellé, valeur, unité). Une valeur illisible est omise.
const PARA_FIGS = {
  all: [['Confiance du ministre (sur 100)', id => loyaltyOf(id), 'n'], ['Fonctionnement financé', id => opexNeed(id) ? funded(id) * 100 : null, '%'],
    ['Chantiers en cours', id => topProjects().filter(p => p.ministry === id && p.status === 'active').length, 'n']],
  finance: [['Trésorerie', () => state.treasury, 'n'], ['Solde mensuel', () => monthlyBalance(), 's'], ['Capital disponible', () => spendableCapital(), 'n']],
  interior: [['Population', () => totalPopulation(), 'p'], ['Couverture administrative', () => coverageShare() * 100, '%']],
  economy: [['Chômage', () => unemploymentRate() * 100, '%'], ['Sociétés privées en activité', () => state.firms.filter(x => !x.closed).length, 'n'], ['Friches', () => friches().length, 'n']],
  commerce: [['Commerçants', () => (state.merchants || []).length, 'n']],
  transport: [['Charrettes en service', () => cartsInService(), 'n'], ['Charrettes en tout', () => totalCarts(), 'n']],
  agriculture: [['Couverture des vivres', () => state.hh ? state.hh.coverage * 100 : 100, '%']],
  works: [['Chantiers publics en file', () => state.projects.filter(p => p.status === 'queued').length, 'n']],
};
// Le « à surveiller » d'un trimestre, rangé par logique : la santé du secteur privé à l'Économie, le logement à l'Intérieur,
// les marchés et les commerçants au Commerce, les entrepôts et les transports aux Transports
const PARA_WATCH = [['economy', /^(loss|ruin|ev:friche|friche|staffadj)/], ['interior', /^housing/], ['commerce', /^(mfull|mnone|ev:mexit|mexit)/], ['transport', /^(pile|quay|tr:|short|pshort)/]];
const paraWatchOf = a => { const w = PARA_WATCH.find(([, re]) => re.test(a.key)); return w ? w[0] : null; };
function paraQuarterLabel() {
  const m = gameDate().getUTCMonth(), y = gameDate().getUTCFullYear(), q = m / 3; // le trimestre qui vient de finir
  return q === 0 ? `4e trimestre ${y - 1}` : `${q === 1 ? '1er' : q + 'e'} trimestre ${y}`;
}
function paraQuarterNotes() {
  const P = parapheurState(), d = gameDate(), qid = d.getUTCFullYear() * 10 + d.getUTCMonth() / 3;
  if (P.noteQ === qid) return;
  P.noteQ = qid;
  const label = paraQuarterLabel(), al = computeAlerts().filter(a => a.level === 1), pl = planOf(planYearNow());
  const staffEv = (state.events || []).filter(e => e.key === 'staffadj' && state.day - e.day <= 92).map(e => ({ key: e.key, level: 2, text: 'Effectifs ajustés dans le trimestre : ' + e.text.split(' : ')[1] + '.' })); // le résumé, sans la liste des sites
  for (const id of Object.keys(MINISTRY_OPEX).filter(ministryShown)) {
    const prev = P.snap[id] || {}, figs = [], snap = {};
    for (const [l, fn, u] of [...PARA_FIGS.all, ...(PARA_FIGS[id] || [])]) {
      let v = null; try { v = fn(id); } catch (e) { v = null; }
      if (!Number.isFinite(v)) continue;
      v = Math.round(v * 100) / 100; snap[l] = v;
      figs.push({ l, v, u, d: prev[l] === undefined ? null : Math.round((v - prev[l]) * 100) / 100 });
    }
    P.snap[id] = snap;
    const goals = [];
    for (const o of (pl && pl.objectives) || []) if (o.ministry === id) { try { goals.push(`${objTitle(o)} : ${objTargetText(o)} ; aujourd’hui ${objFmt(o, objValue(o))}${objMet(o) ? ' (atteint)' : ''}.`); } catch (e) { /* objectif illisible */ } }
    const watch = [...al, ...staffEv].filter(a => paraWatchOf(a) === id).map(a => a.text);
    const recs = (state.recs || []).filter(r => r.ministry === id).length;
    for (const o of P.notes) if (o.ministry === id && !o.read) o.read = state.day + 1; // une note non lue est classée quand la suivante du même ministère arrive
    P.notes.push({ key: `note:${id}:${qid}`, ministry: id, day: state.day, q: label, subject: `Note trimestrielle du ministère ${bureauName(id)}, ${label}`, figs, goals, watch, recs, read: 0 });
  }
  const read = P.notes.filter(n => n.read);
  for (const n of read.slice(0, Math.max(0, read.length - PARA.notesKept))) P.notes.splice(P.notes.indexOf(n), 1);
  addLog(`Notes trimestrielles (${label}) : ${fmt(P.notes.filter(n => !n.read).length)} au parapheur, à lire.`);
}
// Chaque jour : les notes aux 1er janvier, avril, juillet et octobre ; le 22, l'arrêt de la partie sur les concessions du mois
function parapheurDay() {
  const d = gameDate(), dom = d.getUTCDate();
  if (dom === 1 && d.getUTCMonth() % 3 === 0) paraQuarterNotes();
  affReportsDay(); // septembre : les rapports de fonctionnement ; janvier : leur correctif
  if (dom === 1) affMonth(); // le point des chantiers et ce qu'il faut savoir du mois
  if (dom === PARA.concDay + PARA.concReadDays && concessionsDue().some(x => concessionDay(x) === state.day - PARA.concReadDays)) {
    const p = paraList().find(x => x.kind === 'conc');
    if (p && typeof paraStopOn === 'function') paraStopOn(p.key, 'Demandes de concession du mois : la partie s’arrête, le délai de lecture est écoulé.');
  }
}
// « Lu » : les notes d'un trimestre (clé `notes:<trimestre>`) ou les échéances du Mandat (clé `mandate`) quittent le parapheur
function parapheurRead(key) {
  const P = parapheurState();
  if (key.startsWith('rep:')) { const r = (affState().reports || []).find(x => 'rep:' + x.year + ':' + x.desk === key); if (r) r.read = state.day + 1; return; }
  if (key === 'aff:correctif') { affState().correctif = null; return; }
  if (key === 'all-notes') { for (const n of P.notes) n.read = n.read || state.day + 1; return; }
  if (key.startsWith('notes:')) { for (const n of P.notes) if (!n.read && paraNoteQ(n) === key.slice(6)) n.read = state.day + 1; return; }
  if (key === 'mandate') { for (const m of paraMandateDue()) P.read['man:' + m.type] = state.day + 1; return; }
  const n = P.notes.find(x => x.key === key);
  if (n) n.read = n.read || state.day + 1;
  else if (key.startsWith('cou:')) councilPaperDo(Number(key.slice(4)), 'lu');
  else if (key.startsWith('man:')) P.read[key] = state.day + 1;
}
// Les concessions du mois : une décision par demande, ou toutes d'un coup ; chacune passe par `parapheurDecide`, comme avant
function parapheurDecideConcessions(ids, choice) {
  const due = new Set(concessionsDue().map(d => d.id)), out = { n: 0, errs: [] };
  for (const id of ids.filter(i => due.has(i))) {
    const d = state.dossiers.find(x => x.id === id);
    if (!d) continue;
    const label = choice === 'accept' ? d.acceptLabel || 'Accepter' : d.refuseLabel || 'Refuser', title = d.title, ministry = bureauName(d.ministry);
    const err = parapheurDecide('dossier', id, choice);
    recordChoice(ministry, `dossier ${label.toLowerCase()} : ${title}`, typeof err === 'string' ? err : '');
    if (err) out.errs.push(err); else out.n++;
  }
  return out;
}

// ---------- Les pièces : une description légère de chacune, numérotée à sa première apparition ----------
function paraDossierGenre(d) {
  return d.type === 'visit' ? 'country' : d.type === 'agreementRenewal' ? 'renewal' : d.type === 'concession' ? 'concession' : d.type === 'defenseCap' ? 'defense' : 'dossier';
}
const paraUp = t => t.charAt(0).toUpperCase() + t.slice(1);
// Le trimestre d'une note (la fin de sa clé `note:<ministère>:<trimestre>`) ; les échéances du Mandat à moins de 6 mois et encore à lire
const paraNoteQ = n => n.key.split(':')[2];
const paraMandateDue = () => mandateItems().filter(m => m.due !== undefined && m.due - state.day <= PARA.mandateDays && !parapheurState().read['man:' + m.type]);
// Toutes les pièces, y compris celles qu'on ne voit pas encore (dossier reporté, dossier qu'on ne peut pas payer)
function paraList() {
  const P = parapheurState(), out = [];
  const add = (key, kind, id, genre, ministry, day, subject, hidden, extra = 0) => {
    const seen = P.seen[key] || (P.seen[key] = { no: P.next++, day: state.day });
    out.push({ key, kind, id, genre, ministry, day, subject, hidden, no: seen.no, prio: PARA_GENRES[genre].prio + extra, urgent: PARA_GENRES[genre].prio < 20 }); // « Urgent » : la Défense et les renouvellements (un dossier ordinaire n'est pas urgent)
  };
  for (const d of state.dossiers || []) {
    const hidden = d.type === 'concession' || affHides(d) || !(d.until <= state.day && payable(d) && (ministryActive(d.ministry) || ministryHost(d.ministry))); // une concession passe par la pièce du mois
    add('dos:' + d.id, 'dossier', d.id, paraDossierGenre(d), d.ministry, d.day, d.title, hidden);
  }
  for (const l of licPending()) add('lic:' + l.id, 'license', l.id, 'license', 'commerce', l.day, `${l.name} : ${cargo(l.good, l.qty)} à importer`, false);
  for (const o of state.offers || []) if (!o.pending && o.expiresDay > state.day) add('off:' + o.id, 'offer', o.id, o.renewal ? 'renewal' : 'country', 'foreign', o.day || state.day, paraUp(offerText(o)), false);
  // Les affaires (sim_affaires.js) remplacent les recommandations et les alertes : une pièce par situation vraie aujourd'hui
  const A = affState();
  for (const a of A.open) { const sort = affSort(a), K = AFFAIRS[a.kind]; add('aff:' + a.key, 'aff', a.key, 'affair', affMinistry(a), a.day, K.title(a), false, (sort === 'urgent' ? -12 : 20) + (100 - Math.min(100, a.prio)) / 100); Object.assign(out[out.length - 1], { sort, subj: K.subject, urgent: sort === 'urgent' }); }
  if (A.works) add('aff:works', 'works', 'works', 'works', 'works', A.works.day, affWorksTitle(A.works), false);
  for (const r of A.reports || []) if (!r.read) { add(`rep:${r.year}:${r.desk}`, 'report', `${r.year}:${r.desk}`, 'report', r.desk, r.day, `Rapport de fonctionnement ${r.year} : ${r.desk === 'governor' ? 'Cabinet' : bureauName(r.desk)}`, false); out[out.length - 1].read = true; }
  if (A.correctif) { add('aff:correctif', 'correctif', 'correctif', 'report', 'governor', A.correctif.day, `Correctif des rapports de ${A.correctif.year}`, false); out[out.length - 1].read = true; }
  if (A.brief) { add('aff:brief', 'brief', 'brief', 'brief', 'governor', A.brief.day, `Ce qu’il faut savoir, ${A.brief.month}`, false); out[out.length - 1].read = true; }
  // Lot BV4-5 : une seule pièce pour les demandes de concession du mois, une par échéance du Mandat proche, une note par ministère et par trimestre
  const cs = concessionsDue();
  if (cs.length) { const day = Math.min(...cs.map(concessionDay)); add('conc:' + day, 'conc', day, 'concessions', 'governor', day, `Demandes de concession du mois : ${fmt(cs.length)} à régler`, false); }
  // Conseil local : lettres, vœux et avis à trancher, programme et votes à lire
  for (const c of councilState().papers) { add('cou:' + c.id, 'council', c.id, 'council', 'governor', c.day, c.title, false); const o = out[out.length - 1]; o.read = COUNCIL_READ.includes(c.type); o.urgent = c.type === 'avis'; }
  // Lot BV4-8 : une seule pièce pour les échéances du Mandat proches, une seule liasse par trimestre pour les notes non lues
  const md = paraMandateDue();
  if (md.length) add('mandate', 'mandate', 'mandate', 'mandate', 'governor', Math.max(0, Math.min(...md.map(m => m.due)) - PARA.mandateDays), `Mandat : ${fmt(md.length)} échéance${md.length > 1 ? 's' : ''} à moins de 6 mois`, false);
  const unread = P.notes.filter(n => !n.read);
  for (const q of [...new Set(unread.map(paraNoteQ))]) { const ns = unread.filter(n => paraNoteQ(n) === q); add('notes:' + q, 'notes', q, 'notes', 'governor', ns[0].day, `Notes du ${ns[0].q}`, false); }
  return out;
}
// La file que le Gouverneur voit : par priorité de genre, puis par numéro
// À décider d'abord (par priorité de genre, puis par numéro), puis À lire (le Mandat, les notes)
const paraToRead = p => p.kind === 'report' || p.kind === 'correctif' || p.kind === 'mandate' || p.kind === 'notes' || !!p.read;
// Le sujet d'une pièce (PARA_SUBJECTS) : par affaire, par sorte de pièce, ou par type de dossier
const PARA_KIND_SUBJ = { license: 'trade', offer: 'trade', conc: 'output', council: 'council', mandate: 'mandate', notes: 'cabinet', brief: 'cabinet', works: 'works', report: 'cabinet', correctif: 'cabinet' };
const PARA_DOS_SUBJ = { visit: 'trade', agreementRenewal: 'trade', reserveImport: 'trade', railLine: 'transport', machineRoad: 'transport', carts: 'transport', police: 'land', defenseCap: 'land', districtGrant: 'land', entLoss: 'output', concession: 'output', planUrgent: 'mandate', tax: 'treasury', immigration: 'jobs' };
const paraSubject = p => p.subj || PARA_KIND_SUBJ[p.kind] || PARA_DOS_SUBJ[((state.dossiers || []).find(d => d.id === p.id) || {}).type] || 'cabinet';
const parapheurQueue = () => paraList().filter(p => !p.hidden).sort((a, b) => paraToRead(a) - paraToRead(b) || a.prio - b.prio || a.no - b.no);
const parapheurCount = () => paraList().filter(p => !p.hidden).length;

// ---------- Les indicateurs des conséquences ----------
// Clé « nom » ou « nom:argument ». Chacun donne son titre et sa valeur du jour ; unité : n (nombre), p (personnes), % , s (signé)
const PARA_IND = {
  treasury: () => ['Trésorerie', state.treasury, 'n'],
  balance: () => ['Solde mensuel', monthlyBalance(), 's'],
  pop: () => ['Population', totalPopulation(), 'p'],
  unemp: () => ['Chômage', unemploymentRate() * 100, '%'],
  food: () => ['Couverture des vivres', state.hh ? state.hh.coverage * 100 : 100, '%'],
  coverage: () => ['Couverture administrative', coverageShare() * 100, '%'],
  discontent: () => ['Mécontentement moyen', Object.keys(GROUPS).reduce((t, g) => t + (state.discontent[g] || 0), 0) / Object.keys(GROUPS).length, 'n'],
  vacancies: () => ['Postes vacants', vacancies().total, 'p'],
  carts: () => ['Charrettes en service', cartsInService(), 'n'],
  loyal: m => ['Confiance du ministre, ' + bureauName(m), loyaltyOf(m), 'n'],
  stock: g => [`Stock de ${GOODS[g].name.toLowerCase()}`, nationalStock(g), 'g:' + g],
  price: g => [`Prix de ${GOODS[g].name.toLowerCase()}`, marketPrice(g), 'n'],
  relation: c => ['Relation avec ' + MARKETS[c].name, state.relations[c] ?? DIPLOMACY.relationStart, 'n'],
  sites: t => [`Sites : ${FACILITIES[t].name.toLowerCase()}`, state.facilities.filter(f => f.type === t && !f.ruin).length, 'n'],
};
function paraInd(key) {
  const [name, ...arg] = key.split(':');
  try {
    const r = PARA_IND[name](arg.join(':'));
    return { label: r[0], v: Number.isFinite(r[1]) ? Math.round(r[1] * 100) / 100 : PARA.spare, unit: r[2] };
  } catch (e) { return { label: key, v: PARA.spare, unit: 'n' }; }
}
function paraFmtInd(unit, v) {
  if (v === null || v === undefined) return 'à venir';
  if (v === PARA.spare) return PARA.spare;
  if (unit === '%') return fmt(v) + ' %';
  if (unit === 'p') return fmtP(v);
  if (unit === 's') return fmtSigned(v);
  if (unit && unit.startsWith('g:')) return cargo(unit.slice(2), v);
  return fmt(v);
}
// Les indicateurs qui concernent une pièce
function paraWatch(p, src) {
  if (p.kind === 'license') return ['stock:' + src.good, 'price:' + src.good, 'treasury'];
  if (p.kind === 'rec') return ['loyal:' + src.ministry, 'discontent', 'treasury'];
  if (p.kind === 'offer') return ['relation:' + src.country, ...(src.good ? ['price:' + src.good] : []), 'treasury'];
  const d = src, t = d.type;
  if (t === 'concession') return ['sites:' + d.data.type, 'unemp', 'treasury'];
  if (t === 'visit') return ['relation:' + d.data.country, 'treasury'];
  if (t === 'agreementRenewal') return ['relation:' + ((state.agreements || []).find(a => a.id === d.data.agreementId) || { country: Object.keys(MARKETS)[0] }).country, 'treasury'];
  if (t === 'immigration') return ['vacancies', 'unemp', 'pop'];
  if (t === 'carts') return ['carts', 'treasury'];
  if (t === 'tax') return ['balance', 'treasury', 'discontent'];
  if (t === 'police') return ['coverage', 'discontent'];
  if (t === 'reserveImport') return ['stock:' + d.data.good, 'treasury'];
  if (t === 'camp') return ['pop', 'discontent'];
  if (t === 'defenseCap') return ['balance', 'loyal:defense', 'vacancies'];
  return ['treasury', 'loyal:' + d.ministry];
}

// ---------- Le détail d'une pièce : texte, proposition, parties prenantes, visualisation ----------
// Les positions des parties prenantes se déduisent de règles simples (voir REGLES_DU_JEU.md, « Le parapheur du Gouverneur »).
function paraMinistryStake(m, line) {
  const l = loyaltyOf(m);
  return { who: bureauName(m), kind: 'Ministère', stance: l < LOYALTY.warnBelow ? 'réservé' : 'pour', line, figure: `confiance ${trustWord(m)}` };
}
function paraTreasuryStake(cost) {
  if (!(cost > 0)) return null;
  const cap = Math.max(1, spendableCapital()), share = cost / cap;
  return { who: 'Finances', kind: 'Ministère', stance: share < 0.1 ? 'pour' : share < 0.3 ? 'réservé' : 'contre',
    line: `Coût ${fmt(cost)}, soit ${fmt(share * 100)} % du capital disponible (${fmt(cap)}).`, figure: fmt(share * 100) + ' %' };
}
function paraGroupStakes(d) {
  const out = [];
  for (const g in d.groups || {}) out.push({ who: GROUPS[g], kind: 'Population', stance: 'pour', line: `Un refus les mécontenterait (+${fmt(d.groups[g])}).`, figure: `mécontentement ${fmt(state.discontent[g] || 0)}` });
  for (const g in d.acceptGroups || {}) out.push({ who: GROUPS[g], kind: 'Population', stance: 'contre', line: `Accepter les mécontenterait (+${fmt(d.acceptGroups[g])}).`, figure: `mécontentement ${fmt(state.discontent[g] || 0)}` });
  return out;
}
function paraCountryStake(c, line) {
  return { who: MARKETS[c].name, kind: 'Pays', stance: 'pour', line, figure: `relation ${fmt(state.relations[c] ?? DIPLOMACY.relationStart)}/100` };
}
const paraCellOf = d => {
  if (d.data && d.data.x !== undefined) return cellAt(d.data.x, d.data.y);
  if (d.data && d.data.projectId) { const p = projectById(d.data.projectId); return p && p.x !== undefined ? cellAt(p.x, p.y) : null; }
  return null;
};
const paraBilan = () => [['Trésorerie', fmt(state.treasury)], ['Capital disponible', fmt(spendableCapital())], ['Solde mensuel', fmtSigned(monthlyBalance())]];

function paraBuild(p) {
  const out = { ...p, genreName: PARA_GENRES[p.genre].name, facts: [], stakes: [], viz: null, text: '', proposal: '', refusal: '', cost: 0, watch: [], decisions: p.kind };
  if (p.kind === 'aff') { const a = affState().open.find(x => x.key === p.id); return a ? { ...out, a, aff: affBuildPiece(a) } : null; }
  if (p.kind === 'works') return affState().works ? { ...out, w: affState().works } : null;
  if (p.kind === 'report') { const r = (affState().reports || []).find(x => `${x.year}:${x.desk}` === p.id); return r ? { ...out, r } : null; }
  if (p.kind === 'correctif') return affState().correctif ? { ...out, cor: affState().correctif } : null;
  if (p.kind === 'brief') return affState().brief ? { ...out, brief: affState().brief } : null;
  if (p.kind === 'dossier') {
    const d = state.dossiers.find(x => x.id === p.id);
    if (!d) return null;
    Object.assign(out, { text: d.text, proposal: d.effect, refusal: d.refusal, cost: d.cost || 0, d, watch: paraWatch(p, d) });
    out.facts = [['Coût', d.cost ? fmt(d.cost) : 'aucun'], ['Délai', d.delay || '—'], [d.noPenalty ? 'Autre choix' : 'Si refus', d.refusal + (Object.keys(d.groups || {}).length ? ` Mécontentement : ${Object.entries(d.groups).map(([g, v]) => `${GROUPS[g].toLowerCase()} +${fmt(v)}`).join(', ')}.` : '') + (d.noPenalty ? '' : ' Le ministre perdra confiance.')]];
    out.stakes.push(paraMinistryStake(d.ministry, d.type === 'defenseCap' ? 'Demande le relèvement du plafond d’effectifs de ses corps.' : `Propose : ${d.title.toLowerCase()}.`));
    const tr = paraTreasuryStake(d.cost); if (tr) out.stakes.push(tr);
    out.stakes.push(...paraGroupStakes(d));
    if (d.type === 'visit') out.stakes.push(paraCountryStake(d.data.country, `Sa délégation attend la réponse. Un refus fait baisser la relation de 3.`));
    if (d.type === 'agreementRenewal') { const a = (state.agreements || []).find(x => x.id === d.data.agreementId); if (a) out.stakes.push(paraCountryStake(a.country, `L’accord arrive à terme le ${shortDate(a.endDay)}.`)); }
    if (d.type === 'concession') {
      out.stakes.push({ who: 'L’investisseur privé', kind: 'Entreprise', stance: 'pour', line: 'Emprunterait à l’épargne privée pour bâtir et embaucher lui-même.', figure: '' });
      const pub = state.facilities.filter(f => f.type === d.data.type && !f.firm && !f.ruin).length;
      if (pub) out.stakes.push({ who: ENTERPRISES[d.data.type] ? ENTERPRISES[d.data.type].name : 'Entreprise publique', kind: 'Entreprise', stance: 'réservé', line: 'Partagerait la ressource de la case avec ses propres sites.', figure: `${fmt(pub)} site${pub > 1 ? 's' : ''}` });
    }
    const cell = paraCellOf(d);
    out.viz = cell ? { kind: 'map', x: cell.x, y: cell.y } : d.type === 'tax' ? { kind: 'curve', title: 'Trésorerie', lines: [['Trésorerie', r => r.treasury]] }
      : d.type === 'immigration' ? { kind: 'curve', title: 'Chômage (%)', lines: [['Chômage', r => (r.unemployment || 0) * 100]] } : d.cost > 0 ? { kind: 'bilan', rows: paraBilan() } : null; // sans case ni courbe, le bilan ne reste que si le dossier coûte
  } else if (p.kind === 'license') {
    const l = (state.licenses || []).find(x => x.id === p.id && x.status === 'pending');
    if (!l) return null;
    let q = null; try { q = importQuote(l.good, l.qty); } catch (e) { /* aucune route */ }
    const stock = nationalStock(l.good) + (state.merchants || []).reduce((t, x) => t + Math.max(0, x.stock[l.good] || 0), 0), prod = goodMonth(l.good).prod;
    out.cost = q ? q.cost : 0;
    Object.assign(out, { src: l, watch: paraWatch(p, l),
      text: `${l.name} demande une licence pour importer ${cargo(l.good, l.qty)}, soit ${fmt(l.months)} mois de ses besoins. Le pays a ${cargo(l.good, stock)} en stock${prod >= 0.5 ? ` et produit ${cargo(l.good, prod)} par mois` : ' et ne produit presque rien de ce bien'}.`,
      proposal: 'Accorder la licence en entier, en partie (un pourcentage) ou la refuser. Accordée, la Société nationale de distribution importe, livre et facture.',
      refusal: `Refusée, la demande ne revient pas avant ${fmt(LICENSE.refusedWaitWeeks)} semaines.` });
    out.facts = [['Demandeur', l.name], ['Quantité', cargo(l.good, l.qty)], ['Sortie d’or', q ? fmt(q.cost) : '—'], ['Arrivée', q ? 'le ' + shortDate(q.arriveDay) : '—'], ['Politique du bien', regimeOf(l.good)]];
    out.stakes.push(paraMinistryStake('commerce', 'Instruit la demande ; la décision revient au Gouverneur.'));
    const tr = paraTreasuryStake(out.cost); if (tr) out.stakes.push(tr);
    out.stakes.push({ who: l.name, kind: 'Entreprise', stance: 'pour', line: `Demande ${fmt(l.months)} mois de besoins en ${GOODS[l.good].name.toLowerCase()}.`, figure: cargo(l.good, l.qty) });
    if (prod >= 0.5) out.stakes.push({ who: 'Producteurs du pays', kind: 'Entreprise', stance: prod >= l.monthly * 0.5 ? 'contre' : 'réservé',
      line: `Produisent déjà ${cargo(l.good, prod)} par mois, face à un besoin de ${cargo(l.good, l.monthly)}.`, figure: cargo(l.good, prod) + ' / mois' });
    else { const cover = l.monthly > 0 ? stock / l.monthly : 99; out.stakes.push({ who: 'Stock du pays', kind: 'Marché', stance: cover >= 6 ? 'contre' : cover >= 1 ? 'réservé' : 'pour',
      line: `Rien d’important n’est produit ici ; le stock couvre ${fmt(Math.min(cover, 99))} mois de besoins.`, figure: cargo(l.good, stock) }); }
    out.viz = { kind: 'bilan', rows: [['Stock du pays', cargo(l.good, stock)], ['Production par mois', cargo(l.good, prod)], ['Besoin par mois', cargo(l.good, l.monthly)], ['Prix du marché', fmt(marketPrice(l.good))]] };
  } else if (p.kind === 'offer') {
    const o = (state.offers || []).find(x => x.id === p.id);
    if (!o) return null;
    const name = MARKETS[o.country].name;
    Object.assign(out, { src: o, watch: paraWatch(p, o),
      text: `${name} fait une proposition${o.renewal ? ' de renouvellement' : ''} : ${offerText(o)}. Elle reste valable jusqu’au ${shortDate(o.expiresDay)} ; passé ce jour, elle disparaît.`,
      proposal: o.kind === 'loan' ? 'Emprunter aux conditions proposées.' : 'Accepter l’offre telle qu’elle est. Une contre-proposition se fait aux Relations extérieures (Offres).',
      refusal: 'L’offre est écartée et rangée aux archives des offres.' });
    out.facts = [['Pays', name], ['Valable jusqu’au', shortDate(o.expiresDay)], ['Relation', fmt(state.relations[o.country] ?? DIPLOMACY.relationStart) + '/100']];
    out.stakes.push(paraCountryStake(o.country, `Fait la proposition${o.renewal ? ' pour prolonger ce qui arrive à terme' : ''}.`));
    if (o.kind === 'buyer' && o.good) { const n = contractNeeds(o.good, o.monthly); out.stakes.push({ who: 'Producteurs du pays', kind: 'Entreprise', stance: n.cover >= 1 ? 'pour' : n.cover >= 0.5 ? 'réservé' : 'contre', line: `Production actuelle ${cargo(o.good, n.prod)} par mois, soit ${fmt(Math.min(9.99, n.cover) * 100)} % du contrat.`, figure: fmt(Math.min(9.99, n.cover) * 100) + ' %' }); }
    out.stakes.push(paraMinistryStake('foreign', 'Traite les relations avec ce pays.'));
    out.viz = { kind: 'bilan', rows: [['Relation avec ' + name, fmt(state.relations[o.country] ?? DIPLOMACY.relationStart) + '/100'], ['Trésorerie', fmt(state.treasury)], ...(o.good ? [['Prix du marché', fmt(marketPrice(o.good))], ['Stock du pays', cargo(o.good, nationalStock(o.good))]] : [])] };
  } else if (p.kind === 'conc') {
    // Lot BV4-5 : les demandes de concession du mois, réunies le 15
    const cs = concessionsDue();
    if (!cs.length) return null;
    const stop = p.day + PARA.concReadDays;
    out.rows = cs.map(d => ({ id: d.id, title: d.title.replace(/^Demande de concession : /, ''), ministry: d.ministry, type: d.data.type }));
    out.cost = 0; out.watch = ['unemp', 'treasury'];
    out.text = `${fmt(cs.length)} demande${cs.length > 1 ? 's' : ''} de concession, déposée${cs.length > 1 ? 's' : ''} par des investisseurs privés, ${cs.length > 1 ? 'sont réglées' : 'est réglée'} ce mois-ci. `
      + (state.day <= stop ? `Lecture jusqu’au ${shortDate(stop)} : ce jour-là, la partie s’arrête et le parapheur s’ouvre sur cette pièce.` : `Le délai de lecture, jusqu’au ${shortDate(stop)}, est écoulé ; les demandes restent à trancher.`);
    out.proposal = `Accorder ou refuser chaque demande, ou toutes d’un coup. Accordée, l’investisseur emprunte à l’épargne privée, bâtit et embauche lui-même ; refusée, il attend ${fmt(CONCESSION.refusedWaitWeeks)} semaines avant de redemander. Un refus ne coûte ni confiance ni mécontentement.`;
    out.facts = [['Demandes', fmt(cs.length)], ['Réglées le', shortDate(p.day)], ['Lecture jusqu’au', shortDate(stop)]];
    for (const m of [...new Set(cs.map(d => d.ministry))]) out.stakes.push(paraMinistryStake(m, `Instruit ${fmt(cs.filter(d => d.ministry === m).length)} demande${cs.filter(d => d.ministry === m).length > 1 ? 's' : ''} ; la décision revient au Gouverneur.`));
    out.stakes.push({ who: 'Investisseurs privés', kind: 'Entreprise', stance: 'pour', line: 'Emprunteraient à l’épargne privée pour bâtir et embaucher eux-mêmes.', figure: fmt(cs.length) + ' demande' + (cs.length > 1 ? 's' : '') });
    for (const t of [...new Set(cs.map(d => d.data.type))]) {
      const pub = state.facilities.filter(f => f.type === t && !f.firm && !f.ruin).length;
      if (pub) out.stakes.push({ who: ENTERPRISES[t] ? ENTERPRISES[t].name : 'Entreprise publique', kind: 'Entreprise', stance: 'réservé', line: 'Partagerait la ressource des cases avec ses propres sites.', figure: `${fmt(pub)} site${pub > 1 ? 's' : ''}` });
    }
    out.viz = { kind: 'bilan', rows: [...[...new Set(cs.map(d => d.data.type))].map(t => [FACILITIES[t].name, `${fmt(cs.filter(d => d.data.type === t).length)} demande${cs.filter(d => d.data.type === t).length > 1 ? 's' : ''} ; ${fmt(state.facilities.filter(f => f.type === t && !f.ruin).length)} site${state.facilities.filter(f => f.type === t && !f.ruin).length > 1 ? 's' : ''} en tout`]), ['Chômage', fmt(unemploymentRate() * 100) + ' %'], ['Trésorerie', fmt(state.treasury)]] };
  } else if (p.kind === 'mandate') {
    // Lot BV4-8 : une seule pièce, un tableau des échéances proches (la plus proche d'abord)
    const items = paraMandateDue().sort((x, y) => x.due - y.due);
    if (!items.length) return null;
    const late = items.filter(m => m.due < state.day).length;
    out.rows = items.map(m => {
      const proj = topProjects().find(x => x.type === m.type), left = m.due - state.day;
      return { type: m.type, name: PROJECTS[m.type].name, due: shortDate(m.due), late: left < 0, state: proj ? (proj.status === 'active' ? `en chantier, ${etaText(proj)}` : statusText(proj)) : 'à lancer' };
    });
    out.stamp = late ? 'En retard' : '';
    Object.assign(out, { watch: [], text: `${fmt(items.length)} échéance${items.length > 1 ? 's' : ''} du Mandat de la Commission ${items.length > 1 ? 'tombent' : 'tombe'} dans les six prochains mois${late ? ` (dont ${fmt(late)} déjà dépassée${late > 1 ? 's' : ''})` : ''}. Chaque bâtiment se commande aux Travaux publics.`,
      proposal: 'Prendre connaissance des échéances et les classer (« Lu »). Le Mandat se suit aussi à sa page, au Cabinet.', refusal: '' });
    out.stakes.push({ who: 'Commission de tutelle', kind: 'Tutelle', stance: late ? 'contre' : 'réservé', line: late ? `Attend ${fmt(late)} bâtiment${late > 1 ? 's' : ''} déjà exigé${late > 1 ? 's' : ''}.` : 'Attend ces bâtiments aux dates exigées.', figure: `${fmt(items.length)} échéance${items.length > 1 ? 's' : ''}` });
    out.stakes.push(paraMinistryStake('works', 'Bâtit ce qu’on lui commande.'));
  } else if (p.kind === 'council') {
    const c = councilState().papers.find(x => x.id === p.id);
    if (!c) return null;
    const L = councilLaw(c.law), S = c.seat && COUNCIL_SEATS[c.seat], m = c.seat && state.council.members[c.seat];
    Object.assign(out, { src: c, text: c.text, watch: c.type === 'avis' || c.type === 'voeu' ? ['treasury', 'discontent', 'unemp'] : [], rows: c.rows || null, byline: m && c.type !== 'avis' ? `${m.name}, siège ${S.of}` : '',
      proposal: { lettre: 'Lui répondre, ou aller plus loin à la page Session : une audience, un point cédé, une promesse. Sans réponse avant le vote, il s’en souviendra.', voeu: 'Faire droit au vœu : la loi change tout de suite, par ordonnance. Ou le refuser.',
        avis: c.ok ? 'Suivre le conseil et signer la loi, ou renoncer.' : 'Renoncer, comme le conseil le demande, ou signer malgré lui : ceux qui s’y opposent s’en souviendront.', programme: 'Prendre connaissance du programme.', votes: 'Prendre connaissance des votes.', regle: 'Prendre connaissance de la nouvelle règle.' }[c.type] });
    if (c.changes) out.facts = Object.entries(c.changes).map(([k, o]) => [L.volets.find(v => v[0] === k)[1], `${voletOption(k, o).name} (aujourd’hui : ${voletOption(k, voletCur(k)).name.toLowerCase()})`]);
    if (c.type === 'voeu') out.stakes = councilOpen().map(s => councilOpinion({ from: 'gov', law: c.law, changes: c.changes }, s)).filter(o => Math.abs(o.interest) >= COUNCIL.lean).map(o => ({ who: COUNCIL_SEATS[o.seat].name, kind: 'Conseil', stance: o.interest > 0 ? 'pour' : 'contre', line: o.why, figure: '' }));
    if (c.type === 'avis') out.stakes = c.against.map(s => ({ who: COUNCIL_SEATS[s].name, kind: 'Conseil', stance: 'contre', line: 'A voté contre.', figure: '' }));
  } else if (p.kind === 'notes') {
    // Lot BV4-8 : la liasse des notes d'un trimestre, une section par ministère
    const ns = (parapheurState().notes || []).filter(x => !x.read && paraNoteQ(x) === p.id);
    if (!ns.length) return null;
    Object.assign(out, { watch: [], text: `Les ${fmt(ns.length)} notes du ${ns[0].q}, remises le ${shortDate(ns[0].day)}. Les chiffres sont ceux du jour de la remise ; l’écart est mesuré avec la note du trimestre d’avant${ns.some(n => n.figs.some(f => f.d === null)) ? ' (pas encore de note d’avant pour certains chiffres)' : ''}.`,
      proposal: 'Prendre connaissance des notes, puis les classer (« Lu »). Elles n’appellent aucune décision.', refusal: '' });
    out.sections = ns.map(n => ({ ministry: n.ministry, title: bureauName(n.ministry),
      figs: n.figs.map(f => [f.l, paraFmtInd(f.u, f.v) + (f.d === null ? '' : ` (${fmtSigned(f.d)}${f.u === '%' ? ' pt' : ''})`)]),
      goals: n.goals, watch: n.watch, recs: n.recs }));
  } else {
    const r = (state.recs || []).find(x => x.id === p.id);
    if (!r) return null;
    Object.assign(out, { src: r, watch: paraWatch(p, r), text: r.text,
      proposal: 'Suivre la recommandation (ouvrir la page concernée, puis la classer comme suivie), ou la classer sans suite.',
      refusal: 'Classée sans suite, elle ne revient pas avant ' + fmt(RECOMMENDATIONS.repeatDays) + ' jours.' });
    out.byline = `${r.author}, compétence ${fmt(r.competence)}/5`;
    const l = loyaltyOf(r.ministry);
    out.stakes.push({ who: `${bureauName(r.ministry)}, ${r.author}`, kind: 'Ministère', stance: l < LOYALTY.warnBelow ? 'réservé' : 'pour', line: 'attend la réponse du Gouverneur.', figure: `confiance ${trustWord(r.ministry)}` });
  }
  return out;
}

// ---------- Décider : les fonctions qui existent déjà, puis l'entrée aux archives ----------
function paraArchive(P, choice, note) {
  const A = parapheurState().archive;
  A.unshift({ no: P.no, genre: P.genre, ministry: P.ministry, subject: P.subject, text: P.text, proposal: P.proposal, day: P.day, signed: state.day, choice, note: note || null,
    ind: P.watch.map(k => [k, paraInd(k).v, null, null]) });
  while (A.length > PARA.keep) A.pop();
}
// kind : dossier (choice accept | postpone | refuse), license (choice = part accordée, 0 à 1), offer (accept | refuse), rec (suivie | classée)
function parapheurDecide(kind, id, choice) {
  const key = PARA_PREFIX[kind] + ':' + id;
  const before = paraList().find(p => p.key === key);
  const snap = before ? paraBuild(before) : null;
  const d0 = kind === 'dossier' ? state.dossiers.find(x => x.id === id) : null;
  let err = null;
  if (kind === 'dossier') err = decideDossier(id, choice);
  else if (kind === 'license') err = decideLicense(id, choice);
  else if (kind === 'offer') {
    if (choice === 'accept') err = acceptOffer(id);
    else { const o = state.offers.find(x => x.id === id); if (o) archive('offers', o, 'écartée'); state.offers = state.offers.filter(x => x.id !== id); }
  } else if (kind === 'rec') {
    const r = (state.recs || []).find(x => x.id === id);
    if (r) { state.recs = state.recs.filter(x => x !== r); archive('recs', r, choice || 'classée'); }
  }
  if (snap && !paraList().some(p => p.key === key)) {
    let label;
    if (kind === 'dossier') label = choice === 'accept' ? (d0 && d0.acceptLabel) || 'Accepté' : (d0 && d0.refuseLabel) || 'Refusé';
    else if (kind === 'license') { const l = state.licenses.find(x => x.id === id); label = !l || l.status === 'refused' ? 'Refusée' : l.status === 'granted' ? 'Accordée' : `Accordée à ${fmt((l.share || 0) * 100)} %`; }
    else if (kind === 'offer') label = choice === 'accept' ? 'Retenue' : 'Écartée';
    else label = choice === 'suivie' ? 'Suivie' : 'Classée';
    paraArchive(snap, label, typeof err === 'string' ? err : null);
  }
  return err;
}

// ---------- Chaque semaine : numéroter les pièces nouvelles, oublier celles qui n'existent plus, relever les conséquences ----------
function parapheurWeek() {
  justiceWeek(); // procès contre l'État, jugements, litiges
  affairsWeek(); // les affaires s'ouvrent, se suivent et s'éteignent
  const P = parapheurState(), keys = new Set(paraList().map(p => p.key));
  for (const k in P.seen) if (!keys.has(k)) delete P.seen[k];
  for (const e of P.archive) PARA.followDays.forEach((days, i) => {
    if (state.day - e.signed < days || e['r' + i]) return;
    e['r' + i] = state.day;
    for (const row of e.ind) row[2 + i] = paraInd(row[0]).v;
  });
}
// Les parties d'avant le lot : les dossiers, licences, offres et recommandations en cours entrent au parapheur
function migrateParapheurBV44() {
  if (state.parapheur) return;
  const list = paraList(), n = g => list.filter(p => p.kind === g).length;
  const parts = [[n('dossier'), 'dossier', 'dossiers'], [n('license'), 'licence d’importation', 'licences d’importation'], [n('rec'), 'recommandation', 'recommandations'], [n('offer'), 'offre d’un pays', 'offres de pays']]
    .filter(([k]) => k > 0).map(([k, one, many]) => `${fmt(k)} ${k > 1 ? many : one}`);
  addLog(parts.length ? `Parapheur du Gouverneur : ${parts.join(', ')} en cours y entrent comme pièces numérotées ; chaque décision y sera archivée, avec le relevé de ses conséquences à 3 et 12 mois.`
    : 'Parapheur du Gouverneur : rien n’attend de décision ; chaque décision y sera archivée, avec le relevé de ses conséquences à 3 et 12 mois.');
}
