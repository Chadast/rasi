'use strict';
// Rasi – gouvernement : postes pourvus, fondation des ministères, ministres, sièges, portefeuilles, recommandations, dossiers.

// Postes pourvus (part par qualification) et actifs libres pour les exploitations et le corps
function updateLabor() {
  const posts = adminPosts(), total = {}, fill = {};
  for (const id in posts) for (const q in posts[id]) total[q] = (total[q] || 0) + posts[id][q];
  state.workforce = {};
  for (const q of QS) {
    const pool = laborPool(q);
    fill[q] = total[q] ? Math.min(1, pool / total[q]) : 1;
    state.workforce[q] = Math.max(0, pool - (total[q] || 0));
  }
  state.labor = { posts, total, fill };
}
// Part des postes d'un ministère qui sont pourvus (la plus faible de ses qualifications)
const staffed = id => { const p = (state.labor && state.labor.posts[id]) || {}; return Math.min(1, Math.min(1, ...Object.keys(p).map(q => state.labor.fill[q])) * hqFactor(id) * examFactor()) * graftKeep(id); }; // concours et corruption : sim_justice.js
// Sièges des ministères : bâti (ou hérité d'une partie antérieure) ; un essentiel sans siège agit de façon limitée,
// un périphérique sans siège n'existe pas encore
const hqType = id => MINISTRY_HQ.essential[id] || MINISTRY_HQ.peripheral[id];
const hqBuilt = id => !hqType(id) || (state.hqGranted || []).includes(id) || state.projects.some(p => p.type === hqType(id) && p.status === 'done');
// v3 : un ministère est fondé (cérémonie faite, ou institution du noyau, ou siège bâti) ; avant, c'est un portefeuille de son hôte,
// sans dépense propre. Fondé sans bâtiment, il travaille dans des bureaux de fortune (FOUNDING.makeshift).
const founded = id => !hqType(id) || !!(state.foundings || {})[id] || hqBuilt(id);
const ministryActive = id => !MINISTRY_HQ.peripheral[id] || founded(id);
// Compétence du ministre (ou du gouverneur) : ±3 % d'efficacité par point autour de 3
const ministerVacant = id => ((state.vacant || {})[id] || 0) > state.day; // démission : un mois sans ministre
const ministerOf = id => { const P = state.people || {}; return ministerVacant(id) ? null : id === 'governor' ? P.governor : (P.ministers || {})[id]; };
const ministerFactor = id => { const L = ministerOf(id); if (ministerVacant(id)) return LOYALTY.vacant; return L ? 1 + FOUNDING.ministerEffect * ((L.competence || 3) - 3) : 1; };
const makeshiftOf = id => founded(id) && !hqBuilt(id) ? FOUNDING.makeshift : 1;
const deskCapacity = id => makeshiftOf(id) * ministerFactor(id);
// Grand ministère fusionné : chaque portefeuille en plus le déborde ; tous ses portefeuilles tournent à la même efficacité
const portfoliosOf = host => [host, ...Object.keys(MINISTRY_HQ.hosts).filter(id => ministryHost(id) === host && !MINISTRY_HQ.light.includes(id))];
const overload = host => 1 / (1 + MINISTRY_HQ.overloadPerPortfolio * (portfoliosOf(host).length - 1));
const hqFactor = id => { const h = ministryHost(id); return h === 'governor' ? MINISTRY_HQ.limitedEfficiency * deskCapacity('governor') : overload(h || id) * deskCapacity(h || id); };
const hqStatus = id => {
  if (!hqType(id)) return '';
  const name = PROJECTS[hqType(id)].name, h = ministryHost(id);
  if (hqBuilt(id)) return `${name} : bâti.${portfoliosOf(id).length > 1 ? ` Porte ${fmt(portfoliosOf(id).length - 1)} portefeuille${portfoliosOf(id).length > 2 ? 's' : ''} : efficacité ${fmt(hqFactor(id) * 100)} %.` : ''}`;
  if (!h) return `Bureaux de fortune : ${fmt(hqFactor(id) * 100)} % (${fmt(FOUNDING.makeshift * 100)} % sans bâtiment${portfoliosOf(id).length > 1 ? `, ${fmt(portfoliosOf(id).length - 1)} portefeuille${portfoliosOf(id).length > 2 ? 's' : ''} en plus` : ''}). Bâtir ${name.toLowerCase()} pour passer à pleine capacité.`;
  const when = foundingDayOf(id);
  const due = when !== null ? ` Fondation prévue le ${shortDate(when)}.` : ` Fondé à l’achèvement de son siège (${name}).`;
  const of = h === 'finance' ? 'des Finances, qui en portent' : `${/^[AEÉIOU]/.test(bureauName(h)) ? 'de l’' : 'du '}${bureauName(h)}, qui en porte`;
  return h === 'governor' ? `Portefeuille du Gouverneur, à ${fmt(hqFactor(id) * 100)} %.${due}`
    : `Portefeuille ${of} ${fmt(portfoliosOf(h).length)} : efficacité ${fmt(hqFactor(id) * 100)} %.${due}`;
};
// Ministère non fondé : un portefeuille de son hôte (Finances, Intérieur, ou le Gouverneur pour les Relations extérieures) ;
// si l'hôte n'est pas fondé non plus, on remonte au sien. Le bureau apparaît dans le menu à sa fondation.
const ministryHost = id => {
  if (founded(id)) return null;
  let h = MINISTRY_HQ.hosts[id];
  while (h && !founded(h)) h = MINISTRY_HQ.hosts[h];
  return h || 'governor';
};
const deskOf = id => ministryHost(id) || id;
const ministryShown = id => founded(id);

// ---------- Fondation de l'État (v3, lot 1) ----------
// Effets des choix fondateurs (FOUNDING_CHOICES) : chaque option apporte des multiplicateurs, des ajouts ou des valeurs.
// Tant qu'un ministère n'a pas fait sa cérémonie, ses choix valent l'option d'avant la v3 (default).
const FX_MUL = ['endowment', 'officeOpex', 'coverage', 'taxCollect', 'worksProd', 'corpsNWage', 'bahariShip', 'continentFlow', 'bahariSkilled',
  'indepYield', 'indepHa', 'loggingOutput', 'forestDepletion', 'fishRegrowth', 'reconCost', 'reconSpeed', 'teamCost'];
const FX_SET = ['taxRate', 'customsRate', 'taxMax', 'customsMax', 'creditCapMonths', 'reserveMonths', 'jobOrder', 'licenseMode', 'concessionAuto',
  'publicLevels', 'expansionToDividend', 'privateMining', 'entDoctrine', 'safetyMonths', 'poolStateShare'];
let fxCache = null;
const chosenOption = (m, k) => { const F = (state.foundings || {})[m], C = FOUNDING_CHOICES[m][k], o = F && F.choices && F.choices[k]; return o && C.options[o] ? o : C.keepCurrentUntilChosen ? null : C.default; };
function fxAll() {
  if (fxCache && fxCache.state === state && fxCache.v === (state.fxVersion || 0)) return fxCache;
  const mul = {}, add = {}, set = {}, groups = {};
  for (const m in FOUNDING_CHOICES) for (const k in FOUNDING_CHOICES[m]) {
    const o = chosenOption(m, k);
    if (!o) continue; // pas encore choisi : le fonctionnement actuel
    for (const [key, v] of Object.entries(FOUNDING_CHOICES[m][k].options[o])) {
      if (key === 'discontentGroups') { for (const g in v) groups[g] = (groups[g] || 0) + v[g]; continue; }
      if (key === 'name' || key === 'text' || key === 'relations') continue;
      if (FX_MUL.includes(key)) mul[key] = (mul[key] ?? 1) * v;
      else if (FX_SET.includes(key)) set[key] = v;
      else add[key] = (add[key] || 0) + v;
    }
  }
  return fxCache = { state, v: state.fxVersion || 0, mul, add, set, groups };
}
const fxM = k => fxAll().mul[k] ?? 1;        // multiplicateur (1 sans choix)
const fxA = k => fxAll().add[k] || 0;         // ajout (0 sans choix)
const fxS = (k, d) => fxAll().set[k] ?? d;    // valeur (celle d'avant la v3 sans choix)
const fxGroup = g => fxAll().groups[g] || 0;  // mécontentement propre à un groupe (points)
// Jour du premier de chaque mois depuis le débarquement
const monthDay = m => Math.round((Date.UTC(START.year, m, 1) - Date.UTC(START.year, 0, 1)) / 86400000);
// Jour (prévu ou passé) de la fondation d'un ministère ; null : fondé à l'achèvement de son bâtiment
function foundingDayOf(id) {
  const F = (state.foundings || {})[id];
  if (F) return F.day;
  if (state.foundingByBuilding) return null; // partie d'avant la v3 : fondé à l'achèvement de son bâtiment
  if (id in FOUNDING.core) return FOUNDING.core[id] * 7;
  if (id in FOUNDING.plan) return monthDay(FOUNDING.plan[id]);
  return null;
}
const foundable = () => [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)];
// Prochaine cérémonie due : la plus ancienne fondation dont la cérémonie n'est pas faite
const nextFounding = () => Object.keys(state.foundings || {}).filter(k => !state.foundings[k].done && state.day >= state.foundings[k].day)
  .sort((a, b) => state.foundings[a].day - state.foundings[b].day)[0] || null;
// Chaque semaine (première étape) : les ministères arrivés à leur date, ou dont le bâtiment est achevé, sont fondés ; la cérémonie s'ouvre
function foundingWeek() {
  const F = state.foundings = state.foundings || {};
  for (const id of foundable()) {
    if (F[id]) continue;
    const when = foundingDayOf(id);
    if (!((when !== null && state.day >= when) || hqBuilt(id))) continue;
    // L'hôte qu'il quitte (un ministère dont le siège vient d'être achevé est déjà « fondé » : on remonte la chaîne des hôtes)
    let host = MINISTRY_HQ.hosts[id];
    while (host && !founded(host)) host = MINISTRY_HQ.hosts[host];
    host = host || 'governor';
    F[id] = { day: state.day, done: false };
    addLog(`Fondation du ministère : ${bureauName(id)}. Il quitte ${theMinistry(host)} et ouvre son propre bureau${hqBuilt(id) ? '' : `, dans des locaux de fortune (${fmt(FOUNDING.makeshift * 100)} % de capacité jusqu’à ${PROJECTS[hqType(id)].name.toLowerCase()})`}.`);
  }
  if (!state.founding) { const id = nextFounding(); if (id) openFounding(id); }
}
// Ouvrir la cérémonie : 2 ou 3 candidats tirés pour le poste
function openFounding(id) {
  const r = makeRng(state.seed * 131 + state.day * 7 + (state.nextId || 0) * 13);
  const n = FOUNDING.candidates[Math.floor(r() * FOUNDING.candidates.length)];
  const candidates = [];
  for (let i = 0; i < n; i++) { state.nextId++; candidates.push(makeLeader(true)); }
  state.founding = { id, candidates, day: state.day };
  addLog(`Cérémonie de fondation : ${foundingTitle(id)}. Nommer ${id === 'governor' ? 'le gouverneur' : 'le ministre'}${Object.values(FOUNDING_CHOICES[id] || {}).some(c => !c.quiet) ? ' et faire les choix fondateurs' : ''}.`);
}
const foundingTitle = id => id === 'governor' ? 'le Gouverneur' : `ministère : ${bureauName(id)}`;
// Clore la cérémonie : le candidat retenu, une option par choix (l'option d'avant la v3 si rien n'est dit)
function completeFounding(pick = 0, choices = {}) {
  const f = state.founding;
  if (!f) return 'Aucune cérémonie de fondation en cours.';
  const id = f.id, L = f.candidates[pick] || f.candidates[0];
  const P = state.people = state.people || { ministers: {}, directors: {} };
  if (id === 'governor') P.governor = L; else P.ministers[id] = L;
  const C = {}, F = state.foundings[id] = { ...(state.foundings[id] || { day: state.day }), done: true, doneDay: state.day, minister: L.name };
  journalOfficiel(id, L.name, id === 'governor' ? 'Nomination du gouverneur' : 'Nomination du ministre', `${L.name} (compétence ${fmt(L.competence)}/5)`);
  for (const k in FOUNDING_CHOICES[id] || {}) {
    const def = FOUNDING_CHOICES[id][k];
    C[k] = def.options[choices[k]] ? choices[k] : def.default;
    const o = def.options[C[k]];
    // Effets d'un seul coup, à la fondation : relations, taux de départ
    if (o.relations) for (const c in state.relations) changeRelation(c, c in o.relations ? o.relations[c] : o.relations.others || 0);
    if (o.taxRate !== undefined) state.taxRate = o.taxRate;
    if (o.customsRate !== undefined) state.customsRate = o.customsRate;
    if (!def.quiet) journalOfficiel(id, L.name, def.name, o.name); // une loi de départ qu'on n'a pas demandée ne s'inscrit pas
  }
  F.choices = C;
  state.fxVersion = (state.fxVersion || 0) + 1;
  state.founding = null;
  const what = Object.keys(C).filter(k => !FOUNDING_CHOICES[id][k].quiet).map(k => `${FOUNDING_CHOICES[id][k].name.toLowerCase()} : ${FOUNDING_CHOICES[id][k].options[C[k]].name.toLowerCase()}`).join(' ; ');
  recordChoice('Fondation', `${id === 'governor' ? 'Gouverneur' : bureauName(id)} : ${L.name} nommé${what ? ' ; ' + what : ''}`);
  addLog(`Fondation : ${foundingTitle(id)}. ${L.name} est nommé${what ? ` ; ${what}` : ''}. Inscrit au registre.`);
  const nx = nextFounding();
  if (nx) openFounding(nx);
  return null;
}
// Registre de l'État : chaque nomination et chaque choix fondateur (date, ministère, ministre, option). Tenu par le Gouverneur.
function journalOfficiel(id, minister, what, option) {
  (state.journal = state.journal || []).push({ day: state.day, ministry: id, minister, what, option });
}
// Partie sans joueur (tests) : chaque cérémonie se clôt sur le premier candidat et les options d'avant la v3, ou celles demandées
function autoFound(choices = {}) { let n = 0; while (state.founding && n++ < 20) completeFounding(0, choices[state.founding.id] || {}); }

// Navires de la commission : au mouillage dès le débarquement, avec exactement les matériaux des bâtiments du noyau
// (un navire par bien ; alloc : ce qui revient à chaque bâtiment). Ils ne déchargent rien dans l'entrepôt du port : chaque
// chantier reçoit ce qu'il demande, débarqué sur le quai (en concurrence avec le commerce) et porté directement sur le chantier.
function commissionShips() {
  const per = {};
  for (const t of FOUNDING.commission) for (const [g, q] of Object.entries(PROJECTS[t].materials)) (per[g] = per[g] || {})[t] = q;
  Object.keys(per).forEach((g, i) => state.ships.push({ id: state.nextId++, name: `${FOUNDING.commissionShips[i % FOUNDING.commissionShips.length]} (commission)`, good: g,
    qty: Object.values(per[g]).reduce((a, b) => a + b, 0), orderDay: 0, arriveDay: 0, status: 'anchor', route: 'bahari', owner: 'commission', portId: state.port.depotId, alloc: per[g] }));
}
const commissionShip = s => s.owner === 'commission';
// Ce que la commission couvre encore pour un chantier : sur place (p.gift), en route, et à bord pour son bâtiment
const giftOn = (p, g) => (p.gift || {})[g] || 0;
const commissionCover = (p, g) => giftOn(p, g) + sumQty(state.inTransit, t => t.gift && t.project === p.id && t.good === g)
  + state.ships.filter(s => commissionShip(s) && s.good === g && s.status !== 'done').reduce((t, s) => t + Math.min(s.qty, (s.alloc || {})[p.type] || 0), 0);
// Débarquer pour les chantiers d'institution en cours : seulement ce que chacun demande encore, dans la limite du quai
function unloadCommission(s, cap) {
  let used = 0;
  for (const t in s.alloc) if (s.alloc[t] > 1e-6 && state.projects.some(p => p.type === t && p.status === 'done')) { s.qty -= s.alloc[t]; s.alloc[t] = 0; }
  for (const p of state.projects.filter(x => x.status === 'active' && !x.hold && (s.alloc || {})[x.type] > 0 && x.materials[s.good] > 0)) {
    const onSite = giftOn(p, s.good) + sumQty(state.inTransit, t => t.gift && t.project === p.id && t.good === s.good);
    const want = Math.min(s.alloc[p.type], s.qty, p.materials[s.good] - p.consumed[s.good] - onSite, (cap - used) / GOODS[s.good].tons);
    if (want <= 1e-6) continue;
    s.qty -= want; s.alloc[p.type] -= want; used += want * GOODS[s.good].tons;
    const days = Math.max(1, Math.ceil(cartDays(cellOf(depotById(s.portId || state.port.depotId)), cellAt(p.x, p.y)) || 0));
    state.inTransit.push({ gift: true, project: p.id, good: s.good, qty: want, total: want, to: p.depotId, arriveDay: state.day + days });
  }
  if (s.qty <= 1e-6) { s.status = 'done'; addLog(`Le navire ${s.name} a débarqué toute sa cargaison et repart.`); }
  return used;
}

// La confiance des ministres : elle revient doucement vers 50 ; un ministère sous-financé se lasse ; presque nulle, le ministre démissionne. Le mécontentement retombe lentement
function updateMorale() {
  for (const id in MINISTRY_OPEX) {
    if (funded(id) < BUDGET.underfundedBelow) changeLoyalty(id, -BUDGET.loyaltyLossPerWeek, 'son ministère n’a pas de quoi fonctionner');
    const t = loyaltyOf(id), d = LOYALTY.rest - t; if (Math.abs(d) > 0.01) state.loyalty[id] = t + clamp(d, -LOYALTY.drift, LOYALTY.drift);
  }
  ministersWeek();
  for (const g in state.discontent) state.discontent[g] = Math.max(0, state.discontent[g] - 0.2);
}
const loyaltyOf = id => state.loyalty[id] ?? LOYALTY.start;
const trustWord = id => ministerVacant(id) ? 'sans ministre' : TRUST_WORDS.find(([v]) => loyaltyOf(id) >= v)[1];
const trustWhy = id => { const T = (state.trustWhy || {})[id] || [], L = loyaltyOf(id) < LOYALTY.rest - 5 ? T.find(x => x.v < 0) || T[0] : T[0]; // la raison qui explique l'avis du moment
  return L ? `${L.why} (${shortDate(L.day)})` : ''; };
const trustPad = id => clamp((LOYALTY.padBelow - loyaltyOf(id)) / LOYALTY.padBelow, 0, 1) * LOYALTY.pad; // un ministre méfiant gonfle ses demandes
// Une raison par changement : la dernière se lit avec l'avis du ministre
function changeLoyalty(id, delta, why = '') {
  if (!BUREAUS.some(b => b.id === id && b.group === 'Ministères') || !delta) return;
  const before = loyaltyOf(id);
  state.loyalty[id] = clamp(before + delta, 0, 100);
  if (why) { const T = state.trustWhy = state.trustWhy || {}, L = T[id] = T[id] || []; if (L[0] && L[0].why === why) { L[0].day = state.day; L[0].v += delta; } else L.unshift({ day: state.day, v: delta, why }); L.length = Math.min(L.length, 5); }
  if (before >= LOYALTY.warnBelow && state.loyalty[id] < LOYALTY.warnBelow) addLog(`Le ministre ${duMinistere(id)} ne vous fait presque plus confiance${why ? ` : ${why}` : ''}.`);
}
// Démission : un mois sans ministre, à 85 % de ses moyens, puis un nouveau visage qui part de 50
function ministerLeaves(id, how) {
  const L = ministerOf(id); if (!L) return 'Il n’y a déjà plus de ministre.';
  state.vacant = state.vacant || {}; state.vacant[id] = state.day + LOYALTY.vacantDays;
  if (state.trustWhy) delete state.trustWhy[id]; state.loyalty[id] = LOYALTY.rest;
  journalOfficiel(id, L.name, how === 'quit' ? 'Démission du ministre' : 'Fin de fonctions', L.name);
  addLog(`Gouvernement : ${L.name} ${how === 'quit' ? 'démissionne' : 'est remercié'} (ministère ${duMinistere(id)}). Le poste reste vide un mois.`);
  if (how === 'quit') pushEvent('quit:' + id + ':' + state.day, 0, `${L.name} démissionne du ministère ${duMinistere(id)} : un mois sans ministre, puis un nouveau est nommé.`, goTo(id));
  return null;
}
function ministersWeek() {
  for (const id in state.vacant || {}) if (state.vacant[id] <= state.day) { delete state.vacant[id]; newMinister(id); }
  for (const id in state.loyalty) if (loyaltyOf(id) < LOYALTY.quits && founded(id) && ministerOf(id)) ministerLeaves(id, 'quit');
}
function addDiscontent(groups) {
  for (const g in groups || {}) state.discontent[g] = clamp((state.discontent[g] || 0) + groups[g], 0, 100);
}

// Districts : une case qui atteint 1 000 habitants, avec ou sans bourg, devient un district (22 décembre 2026) ; il tient le carré de
// 2 cases autour de lui (10 km), sur la même rive du fleuve (lot A1 : territoire dans sim_districts.js). Une ville qui naît ensuite
// dans ce territoire en fait partie. Un chef de district à sa tête.
const districtOf = c => c && (state.districts || []).find(d => inDistrict(d, c));
function updateDistricts() {
  state.districts = state.districts || [];
  const seats = [{ x: state.landing.x, y: state.landing.y, name: 'la capitale' }, ...state.cells.filter(c => isLandCell(c) && !isCapital(c) && c.pop >= DISTRICT.minPop).sort((a, b) => b.pop - a.pop).map(c => ({ x: c.x, y: c.y, name: cellName(c) }))];
  for (const s of seats) {
    const c = cellAt(s.x, s.y);
    const launch = state.day === 0 && isCapital(c); // lot V4A-0 : la capitale est un district dès le premier jour, sans condition de population
    if ((c.pop < DISTRICT.minPop && !launch) || districtOf(c)) continue;
    state.nextId++;
    const d = { id: state.nextId++, x: s.x, y: s.y, name: launch ? 'District de la capitale' : suggestDistrictName(d0 => d0, s), day: state.day, chief: makeLeader(true), naming: true };
    ensureDistrictFinance(d);
    state.districts.push(d);
    const got = districtTakeStateServices(d); // lot BV4-11 : à sa naissance, le district reçoit les services de l'État sur son territoire
    state.namingDistrict = state.namingDistrict || d.id; // un à la fois : le joueur nomme le district et son chef (fenêtre ; la partie se met en pause)
    const towns = state.towns.filter(t => districtOf(cellAt(t.x, t.y)) === d).length;
    addLog(`${d.name} : ${launch ? 'la capitale est un district dès le lancement' : `${cellName(c)} passe ${fmt(DISTRICT.minPop)} habitants et devient un district`} (${fmt(districtTerritory(d).size)} cases, ${fmt(towns)} bourg${towns > 1 ? 's' : ''}). Chef de district proposé : ${d.chief.name}.`);
    if (got.length) addLog(`${d.name} : reçoit de l’État ${districtTakenText(got)} de son territoire ; ils sont désormais à la charge de sa caisse.`);
  }
}
// Une suggestion de nom de district (le joueur la change librement)
function suggestDistrictName(_, s) {
  const r = makeRng(state.seed * 911 + state.nextId * 7 + s.x * 31 + s.y);
  const S = DISTRICT.syllables, pick = a => a[Math.floor(r() * a.length)];
  for (let i = 0; i < 20; i++) {
    const n = pick(S.start) + pick(S.end);
    const name = `District d${/^[AEIOUÉ]/.test(n) ? '’' : 'e '}${n}`;
    if (!(state.districts || []).some(d => d.name === name)) return name;
  }
  return `District de ${s.name}`;
}
// Le joueur nomme le district et son chef
// Les trois candidats au poste de chef (revue de l'interface) : le chef tiré à la création et deux autres, gardés jusqu'à la nomination
function districtChiefCandidates(d) {
  if (!d.chiefCandidates) { d.chiefCandidates = [d.chief]; for (let i = 0; i < 2; i++) { state.nextId++; d.chiefCandidates.push(makeLeader(true)); } }
  return d.chiefCandidates;
}
// Les noms proposés : le nom du lieu (celui tiré à la création), puis trois noms de DISTRICT_NAMES que personne ne porte encore
function districtNameChoices(d) {
  const r = makeRng(state.seed * 13 + d.id * 7), used = new Set((state.districts || []).map(x => x.name));
  const free = DISTRICT_NAMES.filter(([n]) => !used.has(`District ${n}`));
  const out = [{ name: d.name, lang: '', sense: '', why: 'Un nom simple, que tout le monde connaît déjà.' }];
  while (out.length < 4 && free.length) { const [n, lang, sense, why] = free.splice(Math.floor(r() * free.length), 1)[0]; out.push({ name: `District ${n}`, lang, sense, why }); }
  return out;
}
function nameDistrict(id, name, governor, grant = 0, chief = null) {
  const d = (state.districts || []).find(x => x.id === id);
  if (!d) return;
  const clean = v => String(v || '').replace(/[<>&"]/g, '').trim().slice(0, 60); // texte libre : jamais du HTML
  const n = clean(name), g = clean(governor);
  if (n) d.name = n;
  if (chief && chief.name) d.chief = chief; // un des candidats proposés (revue de l'interface)
  else if (g) d.chief.name = g;
  delete d.chiefCandidates;
  d.naming = false;
  state.namingDistrict = ((state.districts || []).find(x => x.naming) || { id: null }).id; // le suivant à nommer, s'il y en a un
  addLog(`${d.name} : ${d.chief.name} est nommé chef du district.`);
  const gr = clamp(Math.round(Number(grant) || 0), 0, districtFirstGrantMax(d)); // lot A2 : dotation de premier établissement, versée avec les paiements de la semaine
  if (gr > 0) { const P = districtFirstGrantParts(d), v = Math.max(1, P.inv + P.op); d.firstOp = { monthly: (gr <= v ? gr * P.op / v : P.op) / P.months, until: P.until }; /* au-delà de la proposition, le surplus reste dans la caisse du district */ districtGrantDue(d, gr); addLog(`${d.name} : dotation de premier établissement de ${fmt(gr)} (investissement), versée par le Trésor.`); }
  recordChoice('Intérieur', `district nommé : ${d.name}, chef ${d.chief.name}${gr > 0 ? `, dotation de premier établissement ${fmt(gr)}` : ''}`);
}
// État civil : la population enregistrée, à 2 cases (10 km) d'un bureau de l'état civil
function registeredPop() {
  const reg = registeredCells(); // lot B : les bureaux de l'État et ceux des districts (ouverts et pourvus)
  return state.cells.reduce((t, c) => t + (reg.has(idx(c.x, c.y)) ? c.pop : 0), 0);
}

// ================= Recommandations des ministres =================
// Les alertes disent ce qui casse ; les recommandations, ce qu'un ministre propose de lui-même. Chaque ministère
// (avec ses portefeuilles) écrit un rapport à son rythme, qui dépend de la compétence de son ministre (RECOMMENDATIONS)
// et de sa charge ; un rapport porte la recommandation la plus importante du moment, qu'il n'a pas faite depuis 3 mois.
const recAuthor = desk => { if (ministerVacant(desk)) return null; const P = state.people || { ministers: {} }; return desk === 'governor' ? P.governor : P.ministers[desk]; };
function recCadence(desk) {
  const L = recAuthor(desk), base = L ? RECOMMENDATIONS.periodDays[L.competence] || 0 : 0;
  const eff = 1; // la charge du ministère ne ralentit pas ses rapports : la compétence seule fixe le rythme
  return { author: L, base, eff, days: base ? Math.round(base / eff) : 0 };
}
const recDesks = () => [...new Set(BUREAUS.filter(b => b.group === 'Ministères').map(b => deskOf(b.id)))];
// Bilan d'un bien par mois (moyenne des dernières semaines) : production, consommation, importations
function goodMonth(g) {
  const h = state.goodsHist || [], m = h.length ? WEEKS_PER_MONTH / h.length : 0;
  const s = k => h.reduce((t, w) => t + ((w[g] || {})[k] || 0), 0) * m;
  return { prod: s('prod') + s('indep'), use: s('inputs') + s('state') + s('private') + s('households') + s('housing') + s('trip'), imp: s('importState') + s('importPrivate'), exp: s('export') };
}
// Surplus net d'un bien par mois : production − consommation intérieure − exportations (tous contrats) ; avec `withImports`, les importations comptent dans l'offre
const netSurplus = (g, withImports = false) => { const b = goodMonth(g); return b.prod + (withImports ? b.imp : 0) - b.use - b.exp; };
// Ce que chaque portefeuille peut recommander aujourd'hui : { key, prio (0-100), title, text, go }
const REC_GEN = {
  // Économie et Agriculture : remplacer une importation par un site du pays
  substitution: m => {
    const out = [];
    for (const t in FACILITIES) {
      const tpl = facilityTemplate(t), g = FACILITIES[t].output;
      if (!tpl || PROJECTS[tpl].ministry !== m || !g || !GOODS[g]) continue;
      const cd = constructionDemand(g);
      if (cd) { // matériaux de construction : la demande projetée face aux capacités, pas les importations des dernières semaines
        if (!(cd.cover < CONSTRUCTION_DEMAND.coverLow)) continue;
        const short = (cd.total - cd.cap) / 12, val = short * marketPrice(g);
        if (val < RECOMMENDATIONS.importValueMonth) continue;
        const per = siteOutputMonth(FACILITIES[t]), n = per > 0 ? Math.min(5, Math.ceil(short / per)) : 0;
        out.push({ key: 'subst:' + g, prio: Math.min(90, 40 + val / 100), title: `Produire plus ${ofGood(g)} pour la construction`,
          text: `La demande projetée ${ofGood(g)} pour l’année qui vient est de ${cargo(g, cd.total)} ; les sites du pays, à leur effectif maximal, en produiraient ${cargo(g, cd.cap)} (couverture ${coverPct(cd.cover)}) : il manque environ ${cargo(g, short)} par mois. `
            + (n ? `Un site « ${FACILITIES[t].name.toLowerCase()} » en produit environ ${cargo(g, per)} par mois à son effectif de départ : ${n === 1 ? 'un site couvrirait' : `${fmtP(n)} sites couvriraient`} l’écart.` : '')
            + (FACILITIES[t].inputs || FACILITIES[t].input ? ' Il lui faudra ses intrants.' : ''),
          go: goTo('construction') });
        continue;
      }
      const b = goodMonth(g), ex = exportDemandMonth(g), val = b.imp * (GOODS[g].importPrice || 0) + ex.v;
      if (val < RECOMMENDATIONS.importValueMonth) continue;
      const per = siteOutputMonth(FACILITIES[t]), n = per > 0 ? Math.min(5, Math.ceil((b.imp + ex.q) / per)) : 0;
      out.push({ key: 'subst:' + g, prio: Math.min(90, 40 + val / 100), title: b.imp > ex.q ? `Produire ${ofGood(g).replace(/^de |^d’/, '')} dans le pays` : `Produire plus ${ofGood(g)} pour l’export`,
        text: `Le pays consomme ${cargo(g, b.use)} par mois, en produit ${cargo(g, b.prod)}${b.imp > 1e-6 ? ` et en importe ${cargo(g, b.imp)} (environ ${fmt(b.imp * (GOODS[g].importPrice || 0))} par mois qui partent à l’étranger)` : ''}${ex.q > 1e-6 ? `${b.imp > 1e-6 ? ' ; ' : ', et '}les acheteurs étrangers en attendent ${cargo(g, ex.q)} de plus par mois (contrats non livrés, accords non remplis, environ ${fmt(ex.v)})` : ''}. `
          + (n ? `Un site « ${FACILITIES[t].name.toLowerCase()} » en produit environ ${cargo(g, per)} par mois : ${n === 1 ? 'un site couvrirait' : `${fmtP(n)} sites couvriraient`} l’écart.` : '')
          + (FACILITIES[t].inputs || FACILITIES[t].input ? ' Il lui faudra ses intrants.' : ''),
        go: goTo('construction') });
    }
    return out;
  },
  economy: () => {
    const out = [];
    // Emploi : chômage élevé, postes vacants (le remède passe souvent par l'Intérieur : canaux d'immigration)
    { const u = unemploymentRate(), v = vacancies();
    if (u > RECOMMENDATIONS.unemployment) out.push({ key: 'unemp', prio: 60, title: 'Chômage élevé',
      text: `${fmt(u * 100)} % des actifs sont sans emploi. De nouveaux sites ou des chantiers les occuperaient ; fermer un canal d’immigration (Intérieur) ralentirait les arrivées.`, go: goTo('economy', 'Emploi', 'Vue d’ensemble') });
    if (v.total >= 5 && u < 0.03) out.push({ key: 'vacant', prio: 55, title: 'Postes vacants',
      text: `${fmtP(v.total)} postes vacants (administration ${fmtP(v.admin)}, sites ${fmtP(v.sites)}, corps ${fmtP(v.corps)}) et presque pas de chômeurs. Ouvrir ou élargir un canal d’immigration (Intérieur).`, go: goTo('economy', 'Emploi', 'Vue d’ensemble') });
    }
    for (const x of state.firms || []) if (!x.closed && (x.lossMonths || 0) >= 2) out.push({ key: 'firmloss:' + x.id, prio: 35, title: `${x.name} perd de l’argent`,
      text: `${x.name} est en perte depuis ${fmt(x.lossMonths)} mois. Une baisse de la douane sur ses intrants, ou une commande de l’État, l’aiderait à tenir ; sinon, faillite à ${fmt(PRIVATE.bankruptMonths)} mois.`, go: goTo('economy', 'Secteur privé') });
    return out;
  },
  industry: () => {
    const out = REC_GEN.substitution('industry');
    // 13 décembre 2026 : les Ateliers débordés ; le ministère le dit, avec le levier qu'il a (l'ordre de priorité des commandes)
    const capQ = ateliers().reduce((t, a) => t + atelierCapQ(a), 0), backQ = ateliers().reduce((t, a) => t + atelierBacklogWeeks(a) * atelierCapQ(a), 0), wait = capQ > 0 ? backQ / capQ : 0;
    if (wait > 13) out.push({ key: 'ateliersFull', prio: wait > ATELIERS.autoMaxWeeks ? 75 : 55, title: 'Les Ateliers et Chantiers débordent',
      text: `Leurs carnets font ${fmt(wait / WEEKS_PER_MONTH)} mois de travail : les chantiers attendent leurs machines${wait > ATELIERS.autoMaxWeeks ? ', et les districts et le privé ne lancent plus ceux qui en demandent' : ''}. L’ordre de priorité des commandes fait passer d’abord une classe de chantiers ; les Ateliers bâtissent leurs halls d’eux-mêmes.`, go: goTo('industry') });
    return out;
  },
  mines: () => {
    const out = REC_GEN.substitution('mines');
    // Prospection : rien de lancé, des indices forts sans étude, des gisements confirmés sans site
    const recon = state.cells.filter(c => c.reconned).length, mines = { limestone: 'quarry', clay: 'clayPit', iron: 'ironMine', coal: 'coalMine' };
    if (!recon && !liveCampaigns().length && state.week >= 26) out.push({ key: 'prospect', prio: 40, title: 'Lancer une campagne de reconnaissance',
      text: `Aucune reconnaissance n’a été menée : on ignore ce que contient le sous-sol (fer dans la chaîne de montagnes, argile, calcaire).${prospectState().teams ? '' : ` Il faut d’abord une équipe permanente de prospection (${fmt(teamWageMonth())} par mois).`} Une équipe reconnaît une zone de 3 × 3 cases en un mois environ.`, go: goTo('mines', 'Prospection', 'Prospection et campagnes') });
    for (const c of state.cells) {
      const strong = Object.keys(c.hints || {}).find(k => c.hints[k] === 'strong');
      if (strong && !c.studied && !c.found && !studyOf(c)) out.push({ key: 'study:' + c.x + ':' + c.y, prio: 50, title: `Étudier l’indice fort en ${cellName(c)}`,
        text: `La reconnaissance a relevé un indice fort de ${DEPOSITS[strong].toLowerCase()} en ${cellName(c)}. Une étude détaillée confirmerait le gisement et sa taille.`, go: goTo('mines', 'Prospection', 'Cases à étudier et gisements reconnus') });
      if (c.found && mines[c.found] && !state.facilities.some(f => f.x === c.x && f.y === c.y && f.type === mines[c.found] && !f.ruin)) out.push({ key: 'deposit:' + c.x + ':' + c.y, prio: 55, title: `Exploiter le gisement de ${cellName(c)}`,
        text: `Gisement de ${DEPOSITS[c.found].toLowerCase()} confirmé en ${cellName(c)} (${DEPOSIT_SIZES[c.foundSize || 'medium'].name}), sans site pour l’exploiter.`, go: goTo('construction') });
    }
    return out;
  },
  agriculture: () => {
    const out = REC_GEN.substitution('agriculture'), hh = state.hh;
    if (hh && hh.coverage < 0.98) out.push({ key: 'food', prio: hh.coverage < 0.9 ? 85 : 65, title: 'Nourrir le pays',
      text: `La couverture alimentaire est à ${fmt(hh.coverage * 100)} %. Une ferme vivrière ou une pêcherie de plus, près des bourgs, l’améliorerait plus sûrement que les importations.`, go: goTo('construction') });
    // 13 décembre 2026 : la Société des charrettes attend des bœufs que personne ne vend ni n'importe
    if (state.snt && (state.snt.noOxenWeeks || 0) >= 4) out.push({ key: 'oxen', prio: 70, title: 'Des bœufs pour les charrettes',
      text: `Depuis ${fmt(state.snt.noOxenWeeks)} semaines, la ${NATIONAL_TRANSPORT.name} ne peut pas assembler de charrettes : aucun bœuf n’est à vendre dans le pays et aucune route ouverte ne vend de bétail. Un ranch lui rendrait ses attelages.`, go: goTo('construction') });
    return out;
  },
  commerce: () => {
    const out = [];
    for (const g of Object.keys(GOODS)) {
      if (GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
      const b = goodMonth(g), surplus = b.prod - b.use - b.exp;
      if (surplus * (GOODS[g].importPrice || 0) > RECOMMENDATIONS.importValueMonth && !activeAgreements().some(a => (a.lines || []).some(l => l.good === g)))
        out.push({ key: 'export:' + g, prio: 45, title: `Vendre ${ofGood(g).replace(/^de |^d’/, '')} à l’étranger`,
          text: `Le pays produit ${cargo(g, surplus)} par mois de plus qu’il n’en consomme, sans acheteur à l’étranger. Le bouton « Chercher des acheteurs » du Bilan par bien envoie les missions de vente.`, go: goTo('economy', 'Production et coûts', 'Bilan par bien') });
    }
    { const d = portDepot(), fill = stockTons(d) / (capacityOf(d) || 1);
      if (fill > 0.6) out.push({ key: 'portfill', prio: 55 + fill * 35, title: 'Le port de débarquement se remplit',
        text: `Les docks de ${d.name} sont pleins à ${fmt(fill * 100)} % (${fmt(stockTons(d))} t sur ${fmt(capacityOf(d))}). Plein, le port laisse les navires au mouillage. Agrandir les docks (+${fmt(WAREHOUSE.capacityT)} t, Transports › Entrepôts), un entrepôt voisin en distribution, des charrettes pour vider les docks vers l’intérieur, ou moins de réserves au port.`, go: goTo('transport', 'Entrepôts') }); }
    { const H = state.cpiHist || [];
      if (H.length >= 4) { const now = H[H.length - 1].v, before = H[H.length - 4].v, up = before ? now / before - 1 : 0;
        if (up > 0.03) out.push({ key: 'cpi', prio: 55, title: 'Les prix montent',
          text: `L’indice des prix a pris ${fmtSigned(up * 100)} % en trois mois. Ce qui renchérit le plus le panier (vivres, bois de chauffe, biens importés) gagnerait à être produit dans le pays, ou importé à moindre douane.`, go: goTo('economy', 'Comptes de la nation', PRICE_INDEX_PAGE) }); } }
    for (const a of marketAlerts()) out.push({ key: a.key, prio: 45, title: 'Places de marché', text: a.text, go: a.go });
    for (const c of state.contracts) if (c.reason) out.push({ key: 'contract:' + c.id, prio: 60, title: `Contrat avec ${MARKETS[c.partner].name} : quelque chose coince`,
      text: `Le contrat de ${GOODS[c.good].name.toLowerCase()} avec ${MARKETS[c.partner].name} bloque : ${c.reason}. Une livraison manquée coûte une pénalité et dégrade la relation.`, go: goTo('commerce', 'Contrats') });
    // Sur-demande des matériaux de construction : une commande spéciale fait un stock d'avance
    if (hqBuilt('commerce')) for (const g of CONSTRUCTION_DEMAND.goods) {
      const q = specialOrderQty(g), d = constructionDemand(g);
      if (!q || q * importParity(g) < RECOMMENDATIONS.importValueMonth) continue;
      out.push({ key: 'csd:' + g, prio: 55, title: `Commande spéciale ${ofGood(g)}`,
        text: `La construction demandera ${cargo(g, d.total)} sur l’année qui vient ; les sites du pays, à leur effectif maximal, n’en produiraient que ${cargo(g, d.cap)} (couverture ${coverPct(d.cover)}). Une commande spéciale de ${cargo(g, q)} (trois mois du manque, moins le stock du pays et ce qui est en mer ; environ ${fmt(q * importParity(g))}) ferait un stock d’avance au lieu d’attendre les navires chantier par chantier.`,
        go: specialOrderGo(g, q) });
    }
    const L = (state.licenses || []).filter(l => l.status === 'pending');
    if (L.length) out.push({ key: 'licenses', prio: 50, title: 'Licences d’importation en attente',
      text: `${fmt(L.length)} demande${L.length > 1 ? 's' : ''} de licence attend${L.length > 1 ? 'ent' : ''} : ${L.slice(0, 3).map(l => `${l.name} (${GOODS[l.good].name.toLowerCase()})`).join(', ')}. Sans licence, ces entreprises s’arrêtent faute d’intrants.`, go: goTo('commerce', 'Importations', 'Licences d’importation') });
    return out;
  },
  transport: () => {
    const out = [];
    for (const d of warehouses()) {
      const fill = stockTons(d) / (capacityOf(d) || 1);
      if (fill > RECOMMENDATIONS.warehouseFill) out.push({ key: 'wh:' + d.id, prio: 50 + fill * 30, title: `Agrandir l’entrepôt ${d.name}`,
        text: `L’entrepôt ${d.name} est plein à ${fmt(fill * 100)} % (${fmt(stockTons(d))} t sur ${fmt(capacityOf(d))}). Plein, il refuse la production et les déchargements : un agrandissement, ou un nouvel entrepôt près des sites, donnerait de l’air.`, go: goTo('transport', 'Entrepôts') });
    }
    for (const P of allPorts()) if ((P.satWeeks || 0) >= 2) out.push({ key: 'port:' + P.depotId, prio: 60, title: `Quai saturé à ${depotById(P.depotId).name}`,
      text: `Le quai tourne à ${fmt((P.quayUse || 0) * 100)} % depuis ${fmt(P.satWeeks)} semaines : les navires attendent au mouillage. Un port plus grand, ou un second quai, s’impose.`, go: goTo('transport', 'Ports et navires') });
    const blocked = state.transports.filter(o => o.blocked && !o.project).length;
    if (blocked) out.push({ key: 'carts', prio: 45, title: 'Charrettes : des trajets bloqués',
      text: `${fmt(blocked)} trajet${blocked > 1 ? 's' : ''} attend${blocked > 1 ? 'ent' : ''} faute de charrettes ou de route. Plus de charrettes à l’entrepôt de départ, ou une piste, débloqueraient les flux.`, go: goTo('transport', 'Transport') });
    return out;
  },
  works: () => {
    const out = [], queued = worksOrder().filter(p => p.status === 'queued'), sl = worksSlots();
    if (queued.length && sl.why) out.push({ key: 'queue', prio: 55 + Math.min(20, queued.length * 4), title: 'Des chantiers attendent',
      text: `${fmt(queued.length)} chantier${queued.length > 1 ? 's' : ''} en file (${sl.why}). Plus de techniciens, de budget ou d’ouvriers au corps feraient avancer la file.`, go: goProjects() });
    for (const p of state.projects.filter(x => publicWork(x) && x.status === 'active' && x.type !== 'road')) {
      const W = warehouses(), days = W.length ? Math.min(...W.map(w => cartDays(w, p))) : Infinity;
      if (days > 2) out.push({ key: 'far:' + p.id, prio: 50, title: `Un entrepôt tampon près de « ${p.name} »`,
        text: `Le chantier « ${p.name} » est à ${days === Infinity ? 'plus de deux' : fmt(days)} jours de charrette de l’entrepôt le plus proche : chaque livraison immobilise des charrettes. Un entrepôt intermédiaire sur le trajet servirait ce chantier et les suivants.`, go: goTo('construction') });
    }
    const active = state.projects.some(p => publicWork(p) && p.status === 'active');
    const staff = Object.values(state.corpsStaff || {}).reduce((t, n) => t + n, 0);
    if (!active && !queued.length && staff > 0) out.push({ key: 'idlecorps', prio: 40, title: 'Corps des ouvriers sans chantier',
      text: `${fmtP(staff)} ouvriers du corps sont payés sans chantier. Les renvoyer dans la réserve, ou commander un chantier utile.`, go: goTo('works', 'Corps des ouvriers') });
    return out;
  },
  finance: () => {
    const out = [], aut = autonomyMonths(), bal = currentBalance(), spend = monthlyExpenses();
    if (aut < RECOMMENDATIONS.autonomyMonths) out.push({ key: 'autonomy', prio: 80, title: 'Trésorerie : moins de six mois d’autonomie',
      text: `Au rythme actuel, la trésorerie tient ${autonomyText(aut)}. Relever la douane (${fmt(customsRate() * 100)} %), ralentir les chantiers ou différer un siège ; ce qui rapporte (exploitations, port) passe d’abord.`, go: goTo('finance', 'Trésor') });
    if (bal < 0) out.push({ key: 'balance', prio: 60, title: 'Solde courant négatif',
      text: `Le solde courant est de ${fmtSigned(bal)} par mois : les recettes propres ne couvrent pas le fonctionnement. Élargir la couverture administrative (impôt) et l’activité taxable avant de grossir les ministères.`, go: goTo('finance', 'Budget') });
    { const under = Object.keys(MINISTRY_OPEX).filter(id => ministryActive(id) && opexNeed(id) > 0 && funded(id) < 0.9), over = Object.keys(MINISTRY_OPEX).filter(id => budgetShare(id) > 1.05);
      if (under.length) out.push({ key: 'under:' + under.join(','), prio: 55, title: 'Des ministères manquent de moyens',
        text: `${under.map(id => `${bureauName(id)} (${fmt(funded(id) * 100)} %)`).join(', ')} : sous-financés, ils tournent au ralenti. ${over.length ? `À l’inverse, ${over.map(bureauName).join(', ')} reçoivent plus que leur besoin.` : 'Relever leur budget, ou accepter la lenteur.'}`, go: goTo('finance', 'Budget') });
      else if (over.length) out.push({ key: 'over:' + over.join(','), prio: 35, title: 'Des budgets au-delà du besoin',
        text: `${over.map(bureauName).join(', ')} reçoivent plus que leur besoin de fonctionnement : l’excédent ne sert à rien.`, go: goTo('finance', 'Budget') }); }
    { const h = state.history.slice(-13), gOut = h.reduce((t, r) => t + (r.goldOut || 0), 0), gIn = h.reduce((t, r) => t + (r.goldIn || 0), 0);
      if (h.length >= 8 && gOut > gIn * 1.3 && gOut - gIn > 2000) out.push({ key: 'bop', prio: 50, title: 'L’or sort du pays',
        text: `Sur trois mois, ${fmt(gOut)} sont sortis du pays pour ${fmt(gIn)} entrés (${fmtSigned(gIn - gOut)}). Les importations pèsent : produire sur place ce qui s’importe le plus, ou vendre à l’étranger.`, go: goTo('finance', 'Or et balance des paiements') }); }
    { const y = gdpYear(), d = publicDebt();
      if (y > 0 && d / y > 0.4) out.push({ key: 'debt', prio: 55, title: 'La dette pèse',
        text: `La dette publique atteint ${fmt(d)}, soit ${fmt(d / y * 100)} % du PIB. Chaque emprunt de plus alourdit les intérêts : différer les chantiers qui ne rapportent rien.`, go: goTo('finance', 'Dette') }); }
    if (spend > 0 && state.treasury > spend * RECOMMENDATIONS.idleTreasuryMonths) out.push({ key: 'idle', prio: 30, title: 'De l’argent qui dort',
      text: `La trésorerie (${fmt(state.treasury)}) couvre plus de ${fmt(RECOMMENDATIONS.idleTreasuryMonths)} mois de dépenses : elle pourrait financer des sites productifs ou des routes.`, go: goTo('construction') });
    return out;
  },
  interior: () => {
    const out = [];
    for (const a of housingAlerts()) out.push({ key: a.key, prio: 65, title: 'Logements pleins', text: a.text, go: a.go });
    const bare = state.cells.filter(c => c.pop >= 50 && (c.coverage || 0) < 0.5).sort((a, b) => b.pop - a.pop);
    if (bare.length) out.push({ key: 'cover:' + bare[0].x + ':' + bare[0].y, prio: 50, title: `Administrer ${cellName(bare[0])}`,
      text: `${fmtP(bare[0].pop)} habitants vivent en ${cellName(bare[0])} hors de la présence de l’État (couverture ${fmt((bare[0].coverage || 0) * 100)} %) : ils ne paient pas l’impôt. Un poste de police y porterait l’administration.${bare.length > 1 ? ` ${fmt(bare.length - 1)} autre${bare.length > 2 ? 's' : ''} case${bare.length > 2 ? 's' : ''} dans ce cas.` : ''}`, go: goTo('construction') });
    return out;
  },
  health: () => {
    const out = [];
    if (!state.offices.some(o => o.type === 'dispensary') && (state.projects.some(p => p.camp && p.status === 'active') || state.towns.length))
      out.push({ key: 'dispensary', prio: 50, title: 'Bâtir un dispensaire', text: 'Camps et hameaux vivent sans soins : une fièvre y coûte six semaines de travail et des morts. Un dispensaire réduit le risque de 70 %.', go: goTo('construction') });
    if (state.hh && state.hh.coverage < HEALTH.famineBelow) out.push({ key: 'famine', prio: 90, title: 'Famine', text: `Couverture alimentaire à ${fmt(state.hh.coverage * 100)} % : productivité en baisse et morts. Importer des vivres sans attendre, puis bâtir des fermes.`, go: goTo('commerce', 'Importations') });
    return out;
  },
  foreign: () => {
    const out = [];
    for (const k in state.relations) if (state.relations[k] < 40) out.push({ key: 'rel:' + k, prio: 40, title: `Relation dégradée avec ${MARKETS[k].name}`,
      text: `La relation avec ${MARKETS[k].name} est à ${fmt(state.relations[k])} : ses offres se resserrent. Tenir les livraisons promises et y envoyer une mission la rétablirait.`, go: goTo('foreign', 'Relations par pays') });
    const free = hqBuilt('foreign') ? freeDiplomats() : (envoyMissions().length ? 0 : 1);
    const unknown = Object.keys(MARKETS).filter(k => !(state.marketFiles || {})[k] && !state.missions.some(m => m.country === k));
    if (free > 0) out.push({ key: 'free', prio: 40, title: free > 1 ? `${fmt(free)} envoyés sont libres` : 'Un envoyé est libre',
      text: `${free > 1 ? 'Des envoyés attendent' : 'Un envoyé attend'} à la capitale sans mission. ${unknown.length ? `On ne sait presque rien de ${unknown.slice(0, 3).map(k => MARKETS[k].name).join(', ')} : une étude de marché dirait ce qu’ils achètent et vendent.` : 'Une mission de prospection rapporterait des offres.'}`, go: goTo('foreign', 'Missions') });
    return out;
  },
  research: () => {
    if (!ministryActive('research')) return [];
    const R = R_(), k = Object.keys(TECHS).find(x => techAvailable(x) && !R.programs.some(p => p.tech === x) && state.facilities.some(f => f.type === TECHS[x].type && !f.ruin));
    return k ? [{ key: 'tech:' + k, prio: 35, title: `Programme : ${TECHS[k].name}`, text: `« ${TECHS[k].name} » est disponible pour des sites qui tournent déjà (${FACILITIES[TECHS[k].type].name.toLowerCase()}) : ${techEffectText(TECHS[k].effect)}. Un programme l’avancerait plus vite que la seule pratique.`, go: goTo('research', 'Arbres') }] : [];
  },
  holdings: () => {
    const out = [];
    for (const t in state.enterprises) {
      const e = state.enterprises[t], g = FACILITIES[t] && FACILITIES[t].output;
      if (!g) continue;
      const sites = state.facilities.filter(f => f.type === t && !f.firm && !f.ruin);
      const prod = sites.reduce((s, f) => s + siteOutputMonth(FACILITIES[t], f.wanted || FACILITIES[t].start), 0);
      const u = Math.max(0, (e.unsold || {})[g] || 0), b = goodMonth(g);
      // du stock qui s'accumule : réduire, ou trouver un débouché
      const ol = goodOutlook(g, e), cover = ol.coverSales; // invendus en semaines de ventes (perspective du bien, lot R10)
      if (u > 0 && cover !== null && cover > STAFFING.coverHigh) out.push({ key: 'unsold:' + t, prio: 60, title: `${ENTERPRISES[t].name} : du stock s’accumule`,
        text: `${ENTERPRISES[t].name} gardent ${cargo(g, u)} invendus (${coverText(cover)} de ventes). ${sites.some(f => staffMode(f) === 'auto') ? 'L’ajustement automatique réduit leurs effectifs chaque mois ; ' : 'Leurs sites sont en effectif fixe : réduire l’effectif, ou '}chercher un débouché : accord commercial, vente à l’étranger.`, go: goTo('holdings') });
      // le pays importe encore ce que l'entreprise produit : un site peut grandir
      else if (sites.length && b.imp + ol.exportUnmet.q > 0 && (cover === null || cover < STAFFING.coverLow)) {
        // le site qui peut grandir : un niveau d'abord, sinon une extension ; le plus de terre libre autour de lui
        const pick = sites.map(f => [f, nextGrowth(f)]).filter(([, gr]) => gr.kind)
          .sort((a, c) => (a[1].kind === 'level' ? 0 : 1) - (c[1].kind === 'level' ? 0 : 1) || freeHa(cellOf(c[0])) - freeHa(cellOf(a[0])))[0], ex = ol.exportUnmet;
        if (pick && fxS('publicLevels', true) && fxS('entDoctrine') !== 'mixte') out.push({ key: 'grow:' + t, prio: 45, title: `${ENTERPRISES[t].name} : un site peut grandir`,
          text: `${ENTERPRISES[t].name} vendent ce qu’elles produisent${b.imp > 1e-6 ? ` et le pays importe encore ${cargo(g, b.imp)} par mois` : ''}${ex.q > 1e-6 ? `${b.imp > 1e-6 ? ' ;' : ', et'} l’étranger en attend ${cargo(g, ex.q)} de plus par mois` : ''}. ${growthCompareText(t, pick[0], pick[1])}`, go: goTo('holdings') });
      }
    }
    { const snd = state.snd || {}, slow = Object.entries(snd.stock || {}).filter(([g, q]) => GOODS[g] && !GOODS[g].well && q > 0 && weeklyUse(g) > 0 && q > weeklyUse(g) * 16)
        .map(([g, q]) => [g, q, q * (GOODS[g].importPrice || 0)]).sort((a, b) => b[2] - a[2]);
      if (slow.length && slow[0][2] > 1000) out.push({ key: 'sndstock', prio: 45, title: `${DISTRIBUTION.name} : des stocks qui dorment`,
        text: `${DISTRIBUTION.name} garde plus de quatre mois de consommation de ${slow.slice(0, 3).map(([g, q]) => `${GOODS[g].name.toLowerCase()} (${cargo(g, q)})`).join(', ')} : de l’argent immobilisé. Baisser les réserves des entrepôts pour ces biens.`, go: goTo('transport', 'Entrepôts') }); }
    for (const t in state.enterprises) if ((state.enterprises[t].advance || 0) > 0) out.push({ key: 'adv:' + t, prio: 45, title: `${ENTERPRISES[t].name} vivent d’avances`,
      text: `${ENTERPRISES[t].name} doivent ${fmt(state.enterprises[t].advance)} au Trésor : leurs ventes ne couvrent pas leurs charges. Réduire leurs effectifs, ou vérifier qu’un site n’est pas mal placé (transport trop cher).`, go: goTo('holdings') });
    return out;
  },
  defense: () => [], // portefeuille vide pour l'instant
};
function recommendationsWeek() {
  state.recs = state.recs || [];
  state.recNext = state.recNext || {};
  for (const desk of recDesks()) {
    const c = recCadence(desk);
    if (!c.days) { delete state.recNext[desk]; continue; }
    if (state.recNext[desk] === undefined) state.recNext[desk] = state.day + c.days;
    let guard = 3;
    while (state.day >= state.recNext[desk] && guard--) { issueRecommendation(desk, c); state.recNext[desk] += c.days; }
    if (state.recNext[desk] < state.day) state.recNext[desk] = state.day + c.days;
  }
}
// Le manque de capital de la Société de distribution : son ministère de tutelle (le Commerce) le dit dès que la caisse a empêché une importation, chiffre ce qui n'a pas pu être
// commandé et propose la recapitalisation (valeur des commandes bloquées plus un mois de charges, au millier supérieur). Mise à jour chaque semaine tant que le blocage dure.
function sndCapitalNeed() {
  const snd = state.snd, items = [];
  for (const g in snd.rules || {}) { const R = snd.rules[g]; if (R && R.cashShortValue > 0) items.push({ g, qty: R.cashShort, value: R.cashShortValue }); }
  if (!items.length) return null;
  const value = items.reduce((t, x) => t + x.value, 0), month = (snd.chargesRoll || []).reduce((t, x) => t + x, 0);
  return { items, value, month, amount: Math.ceil((value + month) / 1000) * 1000 };
}
function sndCapitalRecWeek() {
  const N = sndCapitalNeed(); if (!N) return;
  const desk = deskOf('commerce'), c = recCadence(desk); if (!c.days || !recDesks().includes(desk)) return;
  const snd = state.snd;
  const text = `La ${DISTRIBUTION.name} n’a pas pu commander, faute de caisse : ${N.items.map(x => `${cargo(x.g, x.qty)} (${fmt(x.value)})`).join(', ')}, soit ${fmt(N.value)}. Sa caisse est de ${fmt(snd.cash)}${snd.advance > 0 ? ` et elle doit ${fmt(snd.advance)} d’avance au Trésor` : ''} ; ses charges courantes font environ ${fmt(N.month)} par mois. Recapitaliser la Société de ${fmt(N.amount)} (la valeur des commandes bloquées plus un mois de charges) lui rendrait ses importations.`;
  const fresh = { day: state.day, desk, ministry: 'commerce', author: c.author.name, competence: c.author.competence, key: 'sndcapital', prio: 99, title: 'La Société de distribution manque de capital',
    text, go: goTo('commerce', 'Stocks de l’État', 'Société nationale'), act: { action: 'recapitalize', amount: N.amount }, status: 'new' };
  const waiting = state.recs.find(r => r.key === 'sndcapital');
  if (waiting) { state.nextId++; Object.assign(waiting, fresh); return; }
  state.recs.unshift({ id: state.nextId++, ...fresh });
  while (state.recs.length > RECOMMENDATIONS.keep) archive('recs', state.recs.pop(), 'ancienne');
}
function issueRecommendation(desk, c) {
  const recent = new Set(state.recs.concat((state.archive || {}).recs || []).filter(r => state.day - r.day < RECOMMENDATIONS.repeatDays).map(r => r.key));
  let best = null;
  for (const m of portfoliosOf(desk)) {
    if (!REC_GEN[m]) continue;
    let xs = [];
    try { xs = REC_GEN[m](); } catch (e) { console.warn('Recommandation', m, e); }
    for (const x of xs) if (!recent.has(x.key) && (!best || x.prio > best.prio)) best = { ...x, ministry: m };
  }
  if (!best) return;
  const fresh = { day: state.day, desk, ministry: best.ministry, author: c.author.name, competence: c.author.competence,
    key: best.key, prio: Math.round(best.prio), title: best.title, text: best.text, go: best.go, status: 'new' };
  // Lot BV4-8 : une recommandation qui revient met à jour celle qui attend (elle garde son numéro), au lieu de s'empiler
  const waiting = state.recs.find(r => r.key === best.key);
  // (un numéro d'identifiant est quand même consommé : sinon tous les identifiants suivants se décalent et la suite de la partie change, sans rapport avec les recommandations)
  if (waiting) { state.nextId++; Object.assign(waiting, fresh); return; }
  state.recs.unshift({ id: state.nextId++, ...fresh });
  while (state.recs.length > RECOMMENDATIONS.keep) archive('recs', state.recs.pop(), 'ancienne');
}

// ================= Dossiers des ministères =================
// Chaque type : un ministère, un seuil réel (check), une proposition chiffrée, et ce que fait l'acceptation.
// Refuser coûte de la loyauté au ministère et du mécontentement aux groupes touchés (groups).
const DOSSIER_TYPES = {
  // Des postes restent vacants depuis un mois et aucun canal d'immigration n'est ouvert : l'Intérieur propose les colons de Bahari
  immigration: {
    ministry: 'interior',
    check() {
      if ((state.vacancyWeeks || 0) < 4 || state.channels.bahari.open) return null;
      const v = vacancies();
      return {
        title: 'Des postes restent vacants',
        text: `Depuis ${fmt(state.vacancyWeeks)} semaines, ${fmtP(v.total)} postes ne trouvent personne (administration ${fmtP(v.admin)}, exploitations ${fmtP(v.sites)}, corps ${fmtP(v.corps)}) : il manque surtout des actifs qualifiés.`,
        cost: 0, delay: `premier navire dans ${fmt(leadWeeks('bahari'))} semaines`,
        effect: 'Ouvrir le canal des colons de Bahari (onglet Réformes de l’Intérieur) : un navire de colons tous les trois mois, dont des Q et des D.',
        refusal: 'Les postes restent vacants ; chantiers et services tournent au ralenti.',
        groups: { founders: 5 },
      };
    },
    accept() { state.channels.bahari.open = true; return null; },
  },
  // Lot R8 : un bien que la réserve cherche depuis 3 mois sans le trouver dans le pays : importation spéciale destinée à son entrepôt
  reserveImport: {
    ministry: 'commerce',
    check() {
      const R = reserveState();
      if (!R.agency) return null;
      for (const g in R.goods) {
        const r = R.goods[g];
        if (!(r.target > 0) || r.notFound < RESERVE.notFoundWeeks || !reserveStoreOf(g) || !bestRoute(g)) continue;
        if (state.ships.some(s => s.good === g && s.forReserve && s.status !== 'done')) continue;
        const u = reserveWeeklyUse(g), gap = Math.min(r.target * u, reserveCapacityQ(g)) - r.qty;
        const qty = Math.floor(Math.min(gap, reserveRoomQ(g), annualCapLeft('reserve') / Math.max(1e-9, GOODS[g].importPrice)));
        if (!(qty >= 1)) continue;
        const q = importQuote(g, qty);
        return {
          title: `Importation spéciale pour la réserve : ${GOODS[g].name.toLowerCase()}`,
          text: `La réserve stratégique cherche des ${GOODS[g].name.toLowerCase()} dans le pays depuis ${fmt(r.notFound)} semaines : rien à acheter (pas produit, ou introuvable). Sa cible est de ${fmt(r.target)} semaines de consommation.`,
          cost: q.cost, delay: `arrivée le ${shortDate(q.arriveDay)}`,
          effect: `Importer ${cargo(g, qty)} pour l’entrepôt de réserve (dépense en capital, comptée au plafond annuel de la réserve). Ce stock reste à part : il ne se vend pas aux commerçants.`,
          refusal: 'La réserve reste vide de ce bien ; une rupture ne pourra pas être couverte.',
          groups: {}, noPenalty: true, data: { good: g, qty },
        };
      }
      return null;
    },
    accept(d) {
      const g = d.data.good, err = placeImport(g, d.data.qty, false, 'state', null, null, null, { forReserve: true });
      if (err) return err;
      noteAnnualCapSpend('reserve', importQuote(g, d.data.qty).cost);
      reserveGood(g).notFound = 0;
      return null;
    },
  },
  // Le rail (12 décembre 2026) : le ministère propose une ligne quand plus de 200 t par mois passent entre deux cases sans ligne
  railLine: {
    ministry: 'transport',
    check() {
      const F = state.odFlows; if (!F) return null;
      const best = Object.entries(F.last || {}).filter(([, t]) => t >= RAIL.volumeT).sort((a, b) => b[1] - a[1])
        .map(([k, t]) => { const [a, b] = k.split('>').map(s => { const [x, y] = s.split(',').map(Number); return { x, y }; }); return { a, b, t }; })
        .find(r => Math.abs(r.a.x - r.b.x) + Math.abs(r.a.y - r.b.y) >= 2 && !railLines().some(L => [r.a, r.b].every(c => L.path.some(([x, y]) => x === c.x && y === c.y)))
          && !state.projects.some(p => p.type === 'railLine' && p.status !== 'done'));
      if (!best) return null;
      const S = railSpec(best.a, best.b), cost = Object.entries(S.materials).reduce((t, [g, q]) => t + q * importParity(g), 0) + S.labor.N.monthMen * WAGES.N + S.labor.Q.monthMen * WAGES.Q;
      return {
        title: `Chemin de fer ${cellName(cellAt(best.a.x, best.a.y))} – ${cellName(cellAt(best.b.x, best.b.y))}`,
        text: `${fmt(best.t)} t ont circulé le mois dernier entre ces deux cases. Une ligne de ${fmt(S.km)} km (${S.path.length} gares${S.pass ? ', double locomotive au col' : ''}) les porterait bien moins cher que les charrettes.`,
        cost: cost + RAIL.capital, delay: 'un chantier de plusieurs mois',
        effect: `Chantier : ${fmt(S.materials.rails)} t de rails (Irin), ${fmt(S.materials.sawnWood)} t de planches, ${fmt(S.materials.limestone)} t de calcaire, ${fmtP(S.labor.N.monthMen)} mois-hommes ; puis une compagnie au capital de ${fmt(RAIL.capital)}.`,
        refusal: 'Les charrettes continuent de porter ce trafic.',
        data: { a: best.a, b: best.b },
      };
    },
    accept: d => {
      const S = railSpec(d.data.a, d.data.b);
      const p = newProjectRecord({ type: 'railLine', name: `Chemin de fer ${placeName(cellAt(d.data.a.x, d.data.a.y))} – ${placeName(cellAt(d.data.b.x, d.data.b.y))}`, ministry: 'transport',
        x: d.data.a.x, y: d.data.a.y, path: S.path, km: S.km, pass: S.pass, materials: S.materials, labor: S.labor });
      state.projects.push(p);
      const err = launchProject(p);
      if (err) state.projects = state.projects.filter(x => x !== p);
      return err;
    },
  },
  // 13 décembre 2026 (décision de l'auteur) : des sites attendent une machine qu'aucune charrette ne peut leur porter ; les Transports proposent
  // la piste (pièce jusqu'à 1,5 t) ou la route empierrée (jusqu'à 2,25 t) depuis le réseau du port. Au-delà, il faut une gare ou un port : pas de dossier.
  machineRoad: {
    ministry: 'transport',
    check() {
      const N = state.deliveryNeeds || {};
      for (const k in N) { const e = N[k], c = cellAt(e.x, e.y); if (!c || cellHeavyCap(c) >= e.piece - 1e-9 || state.day - (e.day || e.since) > 365) delete N[k]; } // réglé, ou plus personne n'attend depuis un an
      const e = Object.values(N).filter(x => x.piece <= CART_SURFACE.paved.load + 1e-9 && !state.projects.some(p => p.type === 'road' && p.dest && p.dest.x === x.x && p.dest.y === x.y && p.status !== 'done' && p.status !== 'stopped'))
        .sort((a, b) => b.labels.length - a.labels.length || a.since - b.since)[0];
      if (!e) return null;
      const dest = cellAt(e.x, e.y), paved = e.piece > CART_SURFACE.track.load + 1e-9, comp = roadComponent(cellOf(portDepot()));
      const from = comp.size ? [...comp].map(i => state.cells[i]).sort((a, b) => Math.hypot(a.x - dest.x, a.y - dest.y) - Math.hypot(b.x - dest.x, b.y - dest.y))[0] : cellOf(portDepot());
      const R = { from: { x: from.x, y: from.y }, dest: { x: dest.x, y: dest.y }, paved, plan: [], route: [] };
      planRoad(R);
      if (!R.plan.length) return null;
      const km = R.plan.reduce((t, x) => t + x.km, 0), cost = R.plan.reduce((t, x) => t + Object.entries(x.materials).reduce((u, [g, q]) => u + q * marketPrice(g), 0) + Object.entries(x.labor).reduce((u, [q, l]) => u + l.monthMen * WAGES[q], 0), 0);
      const kind = paved ? 'une route empierrée' : 'une piste', who = e.labels.slice(0, 3).join(', ') + (e.labels.length > 3 ? ` et ${fmtP(e.labels.length - 3)} autres` : '');
      return {
        title: `${paved ? 'Route empierrée' : 'Piste'} vers ${cellName(dest)} pour les machines`,
        text: `${who} attend${e.labels.length > 1 ? 'ent' : ''} une machine dont la pièce la plus lourde pèse ${fmt(e.piece)} t ; en ${cellName(dest)}, une charrette ne porte que ${fmt(cellHeavyCap(dest))} t. Les chantiers refusés ne se retentent qu'au bout de 6 mois.`,
        cost, delay: `un chantier de ${fmt(km)} km`,
        effect: `Tracer ${kind} de ${fmt(km)} km depuis ${cellName(from)} (${R.plan.length} segment${R.plan.length > 1 ? 's' : ''}) : une charrette y portera ${fmt(paved ? CART_SURFACE.paved.load : CART_SURFACE.track.load)} t.`,
        refusal: 'Ces sites gardent leur vieille technique.',
        groups: {}, noPenalty: true, data: { from: R.from, dest: R.dest, paved },
      };
    },
    accept(d) {
      const tpl = PROJECTS.road, dest = cellAt(d.data.dest.x, d.data.dest.y);
      const p = newProjectRecord({ type: 'road', name: `${d.data.paved ? 'Route empierrée' : 'Piste'} vers ${cellName(dest)}`, ministry: tpl.ministry, x: d.data.from.x, y: d.data.from.y, from: d.data.from, dest: d.data.dest, paved: d.data.paved, segments: [], plan: [], route: [] });
      planRoad(p);
      state.projects.push(p);
      const err = launchProject(p);
      if (err) state.projects = state.projects.filter(x => x !== p);
      return err;
    },
  },
  carts: {
    ministry: 'commerce',
    check() {
      if (state.snt) return null; // la société de transport achète elle-même ses charrettes
      const w = warehouses().find(x => (x.blockedWeeks || 0) >= 2);
      if (!w || state.ships.some(s => s.good === 'cart')) return null;
      const q = importQuote('cart', 5);
      return {
        title: `Charrettes saturées : ${w.name}`,
        text: `Depuis ${fmt(w.blockedWeeks)} semaines, des transports de ${w.name} attendent : ses ${fmt(cartsInService(w))} charrettes en service sont toutes occupées.`,
        cost: q.cost, delay: `arrivée le ${shortDate(q.arriveDay)}`,
        effect: `Acheter 5 charrettes à bœufs pour ${w.name} (et leurs charretiers : ${fmt(5 * TRANSPORT.driverWageMonth)} par mois).`,
        refusal: 'Les marchandises s’entassent ; chantiers et camps attendent.',
        groups: { founders: 5 }, data: { depotId: w.id },
      };
    },
    accept: d => placeImport('cart', 5, false, 'state', null, d.data.depotId),
  },
  tax: {
    ministry: 'finance',
    check() {
      const monthly = monthlyBalance();
      if (monthly >= 0 || state.treasury / -monthly > 6 || state.taxRate >= Math.min(taxMax(), 0.12)) return null;
      const gain = householdEstimate().taxable * WEEKS_PER_MONTH * 0.02 * adminShare() * efficiency('finance');
      return {
        title: 'Moins de six mois de trésorerie',
        text: `Au rythme actuel (${fmtSigned(monthly)} par mois), la trésorerie sera vide dans ${fmt(state.treasury / -monthly)} mois.`,
        cost: 0, delay: 'immédiat',
        effect: `Relever l’impôt sur les revenus de ${fmt(state.taxRate * 100)} % à ${fmt(state.taxRate * 100 + 2)} % (réglable aux Finances, Fiscalité) : environ +${fmt(gain)} par mois. Les colons s’en plaindront.`,
        refusal: 'Le déficit continue ; à trésorerie vide, les chantiers s’arrêtent ministère par ministère.',
        groups: {}, acceptGroups: { founders: 10 },
      };
    },
    accept() { state.taxRate = Math.min(taxMax(), state.taxRate + 0.02); return null; },
  },
  // Lot R13a : un besoin de la Défense sans personne depuis 8 semaines (plafond atteint) : relever le plafond d'effectifs
  defenseCap: {
    ministry: 'defense',
    check: () => defenseCapDossier(),
    accept: () => defenseCapAccept(),
    refuse: () => defenseCapRefuse(),
  },
  police: {
    ministry: 'interior',
    check() {
      const c = state.cells.find(x => x.hamlet && x.coverage <= 0.5 && !districtOf(x) && !state.offices.some(o => o.x === x.x && o.y === x.y)); // lot BV4-11 : pas sur un territoire de district
      if (!c) return null;
      return {
        title: `Hameau non administré en ${cellName(c)}`,
        text: `${fmtP(c.pop)} habitant${c.pop >= 2 ? 's vivent' : ' vit'} en ${cellName(c)}, hors de toute administration.`,
        cost: 500, delay: 'immédiat',
        effect: `Ouvrir un poste de police (${fmt(OFFICE_TYPES.police.opexMonth)} par mois) : couverture pleine dans un rayon de ${fmt(OFFICE_TYPES.police.fullKm)} km.`,
        refusal: 'Le hameau vit comme si l’État n’existait pas ; ses habitants s’en détournent.',
        groups: { founders: 10, migrants: 10 }, data: { x: c.x, y: c.y },
      };
    },
    accept(d) {
      state.pendingOther += 500;
      state.offices.push({ type: 'police', x: d.data.x, y: d.data.y });
      computeCoverage();
      return null;
    },
  },
};

// 8. Seuils : un dossier par type au plus, en attente ou reporté ; les dossiers devenus sans objet disparaissent
function checkThresholds() {
  for (const type in DOSSIER_TYPES) {
    const t = DOSSIER_TYPES[type];
    const open = state.dossiers.find(d => d.type === type);
    if (open) {
      if (open.until <= state.day && !t.check()) state.dossiers = state.dossiers.filter(d => d !== open);
      continue;
    }
    if ((state.cooldown[type] || 0) > state.day) continue;
    const made = t.check();
    if (!made) continue;
    if (made.cost && made.cost > spendableCapital()) continue; // pas de dossier qu'on ne pourrait pas payer
    state.dossiers.push({ id: state.nextId++, type, ministry: t.ministry, day: state.day, until: 0, ...made });
    addLog(`Dossier du ministère ${bureauName(t.ministry)} : ${made.title.toLowerCase()}.`);
  }
}

// Un dossier qu'on ne peut pas payer (trésorerie et crédit épuisés) attend, sans revenir à l'écran, jusqu'à ce qu'il le soit
const payable = d => !d.cost || d.cost <= spendableCapital();
const visibleDossiers = ministry => state.dossiers.filter(d => d.until <= state.day && !(d.type === 'concession' && concessionDay(d) > state.day) && payable(d) && (ministryActive(d.ministry) || ministryHost(d.ministry)) && (!ministry || d.ministry === ministry));
const waitingDossiers = () => state.dossiers.filter(d => d.until <= state.day && !payable(d));

function decideDossier(id, choice) {
  const d = state.dossiers.find(x => x.id === id);
  if (!d) return null;
  if (PLAN_EXCEPTIONS.includes(d.type) && choice !== 'postpone') return decidePlanException(d, choice === 'accept');
  if (d.type === 'agreementRenewal' && choice !== 'postpone') {
    const a = (state.agreements || []).find(x => x.id === d.data.agreementId);
    if (a && choice === 'accept') { a.endDay = Math.max(a.endDay, state.day) + Math.round(AGREEMENTS.years * 365.25); a.renewalAsked = false; addLog(`Accord avec ${MARKETS[a.country].name} renouvelé jusqu’au ${shortDate(a.endDay)}.`); }
    else if (a) { a.ended = true; addLog(`L’accord avec ${MARKETS[a.country].name} expirera le ${shortDate(a.endDay)}.`); }
    state.dossiers = state.dossiers.filter(x => x !== d);
    return null;
  }
  // Mission étrangère venue à Rasi : signer (ou emprunter), reporter, ou refuser (la relation baisse un peu)
  if (d.type === 'visit' && choice !== 'postpone') {
    if (choice === 'accept') { state.offers.push(d.data.offer); acceptOffer(d.data.offer.id); }
    else changeRelation(d.data.country, -3);
    state.dossiers = state.dossiers.filter(x => x !== d);
    addLog(`Mission de ${MARKETS[d.data.country].name} : proposition ${choice === 'accept' ? 'acceptée' : 'refusée'}.`);
    return null;
  }
  // Concession demandée par un investisseur privé : accorder (il bâtit), ou refuser (il attend un trimestre)
  if (d.type === 'concession' && choice !== 'postpone') {
    state.dossiers = state.dossiers.filter(x => x !== d);
    if (choice === 'accept') {
      const err = startPrivateSite(d.data.type, cellAt(d.data.x, d.data.y));
      if (err) { addLog(`Concession accordée, mais l’investisseur renonce : ${err}`); return `L’investisseur renonce : ${err}`; }
      addLog(`Concession accordée : ${d.title.replace(/^Demande de concession : /, '')}.`);
    } else {
      state.concessionRefused = state.concessionRefused || {};
      state.concessionRefused[d.data.type] = state.day + CONCESSION.refusedWaitWeeks * 7;
      addLog(`Concession refusée : ${d.title.replace(/^Demande de concession : /, '')}.`);
    }
    return null;
  }
  // Lot R10, partie 5 : une entreprise publique en perte depuis 6 mois : subventionner (accepter) ou réduire (refuser) ; reporter laisse le dossier
  if (d.type === 'entLoss' && choice !== 'postpone') return decideEntLoss(d, choice);
  if (d.type === 'districtGrant' && choice !== 'postpone') return decideDistrictGrant(d, choice === 'accept'); // lot BV4-11 : dotation d'un bourg de district
  // Le camp d'un chantier fini : deux choix sans pénalité (garder ou démonter)
  if (d.type === 'camp' && choice !== 'postpone') {
    decideCamp(projectById(d.data.projectId), choice === 'accept');
    state.dossiers = state.dossiers.filter(x => x !== d);
    return null;
  }
  const t = DOSSIER_TYPES[d.type];
  if (choice === 'accept') {
    if (d.cost > spendableCapital()) { d.until = state.day + DOSSIER.postponeWeeks * 7; return NO_CAPITAL + ' Le dossier attendra.'; }
    const err = t.accept(d);
    if (err) return err;
    addDiscontent(d.acceptGroups);
    changeLoyalty(d.ministry, LOYALTY.follow, 'vous avez suivi un de ses dossiers');
    state.cooldown[d.type] = state.day + DOSSIER.cooldownAcceptWeeks * 7;
    addLog(`Dossier accepté : ${d.title.toLowerCase()}.`);
  } else if (choice === 'postpone') {
    d.until = state.day + DOSSIER.postponeWeeks * 7;
    if (!d.noPenalty) changeLoyalty(d.ministry, -LOYALTY.postpone, 'un dossier attend votre réponse');
    addLog(`Dossier reporté de ${fmt(DOSSIER.postponeWeeks)} semaines : ${d.title.toLowerCase()}.`);
    return null;
  } else {
    if (t.refuse) t.refuse(d);
    changeLoyalty(d.ministry, -LOYALTY.refuse, 'vous avez refusé un de ses dossiers');
    addDiscontent(d.groups);
    state.cooldown[d.type] = state.day + DOSSIER.cooldownRefuseWeeks * 7;
    addLog(`Dossier refusé : ${d.title.toLowerCase()}. Le ministère ${bureauName(d.ministry)} le prend mal.`);
  }
  state.dossiers = state.dossiers.filter(x => x !== d);
  return null;
}
