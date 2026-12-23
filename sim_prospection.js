'use strict';
// Rasi – prospection et administration prévue : une région se cartographie en une seule décision (23 décembre 2026), et bureaux programmés.


// Administration prévue par le cahier des charges : cadastre en an 2, état civil et dispensaire en an 3
function openScheduledAdmin() {
  // Le cahier des charges exige ces bureaux à leur année : ils se bâtissent en briques (chantier « Administration ») ; un rappel
  state.adminReminded = state.adminReminded || {};
  for (const a of ADMIN_SCHEDULE) {
    if (mandateYear() < a.year || buildingDone(a.type) || state.adminReminded[a.type]) continue;
    state.adminReminded[a.type] = true;
    addLog(`La commission attend cette année : ${OFFICE_TYPES[a.type].name.toLowerCase()}. Il se bâtit en briques (Chantiers, famille « Administration »).`);
  }
}

// La prospection (décisions de l'auteur, 23 décembre 2026). Une mission cartographie une région (PROG.regions) : 2 500 par case, un mois par case et par équipe.
// Le calcaire et l'argile se voient au passage ; pour le fer, le charbon et le soufre, elle relève des indices, puis étudie d'elle-même les meilleurs.
// Une équipe, c'est un technicien (T) et quatre manœuvres (N) du pays, pris pour la durée du travail (adminPosts). Autant d'équipes que le pays a de monde libre,
// dans plusieurs régions ou dans la même. Le prix se paie semaine après semaine (state.pendingOther).
const prospectState = () => { const P = state.prospect = state.prospect || {}; P.missions = P.missions || []; return P; };
const missionOf = R => prospectState().missions.find(M => M.R === R) || null;
const teamsOut = () => state.prospect && state.prospect.missions ? state.prospect.missions.reduce((t, M) => t + M.teams, 0) : 0;
const teamWhy = () => crewWhy(SURVEY.team);
const teamWageMonth = () => Object.entries(SURVEY.team).reduce((t, [q, n]) => t + n * WAGES[q], 0);
const teamWeekCost = () => teamWageMonth() * fxM('teamCost') / WEEKS_PER_MONTH;
const reconWeeks = () => SURVEY.reconWeeksPerCell / fxM('reconSpeed');
const missionPace = () => SURVEY.missionWeeksPerCell / fxM('reconSpeed'); // semaines par case, pour une équipe
const spanText = w => { const m = Math.max(1, Math.round(w / WEEKS_PER_MONTH)), y = Math.floor(m / 12), r = m % 12; return m < 24 ? `${fmt(m)} mois` : `${fmt(y)} ans${r ? ` et ${fmt(r)} mois` : ''}`; };
const reconFee = () => SURVEY.reconCostPerCell * fxM('reconCost'); // les agences des grands programmes
const casePrice = () => SURVEY.casePrice * fxM('reconCost');
const hintRank = { weak: 1, medium: 2, strong: 3 };
const HINT_NAMES = { weak: 'faible', medium: 'moyen', strong: 'fort' };
const bestHint = c => Object.entries(c.hints || {}).sort((a, b) => hintRank[b[1]] - hintRank[a[1]])[0] || null;
// Le calcaire et l'argile ne se cachent pas : une case reconnue montre leur gisement et sa taille
function easyDeposit(z) { if (!SURVEY.easy.includes(z.deposit) || z.found) return false; z.found = z.deposit; z.foundSize = z.depositSize || 'medium'; z.studied = true; return true; }
// Reconnaissance d'une case : indices par type de gisement (faible, moyen, fort) et taille probable, sans certitude
function reconCell(z) {
  z.reconned = true;
  z.hints = {};
  z.hintSize = {};
  if (easyDeposit(z)) return z.hints;
  const sizes = Object.keys(DEPOSIT_SIZES);
  for (const type in DEPOSIT_TERRAINS) {
    if (SURVEY.easy.includes(type) || !DEPOSIT_TERRAINS[type].includes(z.terrain)) continue;
    const P = z.deposit === type ? SURVEY.hintIfDeposit : SURVEY.hintIfNone;
    const r = cellHash(state.seed, z.x, z.y, 100 + state.week + type.length);
    const level = r < P.strong ? 'strong' : r < P.strong + P.medium ? 'medium' : r < P.strong + P.medium + P.weak ? 'weak' : null;
    if (!level) continue;
    z.hints[type] = level;
    const truth = z.deposit === type ? z.depositSize || 'medium' : null;
    const r2 = cellHash(state.seed, z.x, z.y, 300 + type.length), r3 = cellHash(state.seed, z.x, z.y, 400 + type.length);
    z.hintSize[type] = truth && r2 < SURVEY.sizeHintAccuracy ? truth : sizes[Math.floor(r3 * (truth ? sizes.length : 2))]; // une fausse piste paraît petite ou moyenne
  }
  return z.hints;
}
function studyCost(c) {
  const T = SURVEY.study, r = cellHash(state.seed, c.x, c.y, 10 + (c.studies || 0));
  return { cost: Math.round(T.cost[0] + (T.cost[1] - T.cost[0]) * r), weeks: Math.round(T.weeks[0] + (T.weeks[1] - T.weeks[0]) * r) };
}
const studyOf = c => prospectState().missions.flatMap(M => M.studies).find(s => s.x === c.x && s.y === c.y);
// Les cases à étudier : un indice de la reconnaissance, ni confirmée ni déjà étudiée ; les plus forts d'abord
const studyCandidates = () => state.cells.filter(c => bestHint(c) && !c.found && !c.studied && !studyOf(c))
  .sort((a, b) => hintRank[bestHint(b)[1]] - hintRank[bestHint(a)[1]] || a.y - b.y || a.x - b.x);
function finishStudy(s, quiet = false) {
  const c = cellAt(s.x, s.y);
  s.done = true;
  c.studied = true;
  c.studies = (c.studies || 0) + 1;
  const missed = cellHash(state.seed, c.x, c.y, 200 + c.studies) < SURVEY.study.miss;
  if (c.deposit && !missed) { c.found = c.deposit; c.foundSize = c.depositSize || 'medium'; }
  if (!quiet) addLog(`Étude du sol à ${cityName(c)} : ${c.found ? `gisement de ${DEPOSITS[c.found].toLowerCase()} confirmé, ${DEPOSIT_SIZES[c.foundSize].name}` : 'aucun gisement'}.`);
}

// ---------- Une région ----------
const regionLabel = R => PROG.regions[R];
const theRegion = R => ({ front: 'le front de mer', barre: 'la zone de barre', ouest: 'la plaine ouest', est: 'la plaine est', plateau: 'le plateau nord', monts: 'les montagnes' }[R]);
const regionCells = R => state.cells.filter(c => isLandCell(c) && regionOf(c) === R);
const regionMapped = R => regionCells(R).every(c => c.reconned);
// Ce que le sol d'une région peut contenir, d'après ses terrains
const regionMay = R => { const T = new Set(regionCells(R).map(c => c.terrain)); return Object.keys(DEPOSIT_TERRAINS).filter(d => DEPOSIT_TERRAINS[d].some(t => T.has(t))); };
// Le prix et la durée d'une mission : chaque case parcourue, puis au plus trois études
function regionPlan(R, teams = 1) {
  const cells = regionCells(R).filter(c => !c.reconned), hard = regionMay(R).some(d => !SURVEY.easy.includes(d)), weeks = Math.ceil(cells.length * missionPace() / teams), S = SURVEY.study;
  const map = cells.length * casePrice(), w = (S.weeks[0] + S.weeks[1]) / 2, one = (S.cost[0] + S.cost[1]) / 2 + w * teamWeekCost();
  return { R, n: cells.length, weeks, map, hard, month: teams * casePrice() / missionPace() * WEEKS_PER_MONTH, max: map + (hard ? SURVEY.missionStudies * one : 0) };
}
// Ce qu'une mission en route peut encore coûter, et le temps qu'il lui reste
function missionLeft(M) {
  const n = Math.max(0, M.cells.length - M.done - M.acc), S = SURVEY.study, open = M.picked ? M.studies.filter(s => !s.done) : regionMay(M.R).some(d => !SURVEY.easy.includes(d)) ? Array.from({ length: SURVEY.missionStudies }, () => ({ cost: (S.cost[0] + S.cost[1]) / 2, weeks: (S.weeks[0] + S.weeks[1]) / 2, weeksDone: 0 })) : [];
  return { weeks: n * missionPace() / M.teams, cost: n * casePrice() + open.reduce((t, s) => t + (s.weeks - s.weeksDone) * (s.cost / s.weeks + teamWeekCost()), 0) };
}
// Envoyer une équipe : elle ouvre la mission de la région, ou renforce celle qui y travaille
function startRegion(R) {
  const P = prospectState(), M = missionOf(R), why = teamWhy(); if (why) return why;
  if (!PROG.regions[R] || !M && regionMapped(R)) return 'Cette région est déjà cartographiée.';
  if (M && M.teams >= Math.max(1, M.done < M.cells.length ? M.cells.length - M.done : M.studies.filter(s => !s.done).length)) return 'Il ne reste pas assez de travail pour une équipe de plus.';
  if (casePrice() > spendableCapital()) return NO_CAPITAL;
  if (M) { M.teams++; addLog(`Mines : une équipe de plus part cartographier ${theRegion(R)} (${fmtP(M.teams)} en tout).`); }
  else {
    const port = cellOf(portDepot()), cells = regionCells(R).filter(c => !c.reconned).sort((a, b) => Math.hypot(a.x - port.x, a.y - port.y) - Math.hypot(b.x - port.x, b.y - port.y)), plan = regionPlan(R);
    P.missions.push({ R, teams: 1, day: state.day, cells: cells.map(c => idx(c.x, c.y)), done: 0, acc: 0, spent: 0, studies: [], picked: false, why: null });
    addLog(`Le Service des mines envoie une mission cartographier ${theRegion(R)} : ${fmt(cells.length)} cases, ${spanText(plan.weeks)}${plan.hard ? ', puis l’étude des meilleurs indices' : ''}.`);
    recordChoice('Mines', `cartographier ${theRegion(R)}`, `${fmt(Math.round(plan.map))} à ${fmt(Math.round(plan.max))}`);
  }
  updateLabor(); return null;
}
// Les cases où elle travaille aujourd'hui
const missionAt = M => M.done < M.cells.length ? M.cells.slice(M.done, M.done + M.teams).map(i => [state.cells[i].x, state.cells[i].y]) : M.studies.filter(s => !s.done).slice(0, M.teams).map(s => [s.x, s.y]);
// Rappeler une équipe : ce qui est cartographié reste acquis
function recallTeam(R) {
  const P = prospectState(), M = missionOf(R); if (!M) return 'Aucune mission dans cette région.';
  if (--M.teams < 1) { P.missions = P.missions.filter(x => x !== M); addLog(`La mission quitte ${theRegion(R)} : ${fmtP(M.done)} case${M.done > 1 ? 's' : ''} sur ${fmtP(M.cells.length)} cartographiée${M.done > 1 ? 's' : ''}.`); }
  updateLabor(); return null;
}
// Chaque semaine : chaque mission avance de case en case, puis étudie ; sans argent, elle attend
function prospectWeek() {
  for (const M of prospectState().missions.slice()) missionWeek(M);
}
function missionWeek(M) {
  const P = prospectState(), pay = v => { if (v > spendableCapital()) { M.why = 'le Trésor ne peut pas payer la semaine'; return false; } state.pendingOther += v; M.spent += v; return true; };
  M.why = null;
  if (M.done < M.cells.length) {
    const step = Math.min(M.teams / missionPace(), M.cells.length - M.done - M.acc);
    if (!pay(step * casePrice())) return;
    M.acc += step; const n = Math.floor(M.acc + 1e-6); M.acc = Math.max(0, M.acc - n);
    for (let i = 0; i < n && M.done < M.cells.length; i++) { const c = state.cells[M.cells[M.done++]]; if (!c.reconned) reconCell(c); }
    return;
  }
  if (!M.picked) { // les meilleurs indices de la région, un par sorte de gisement d'abord
    const L = studyCandidates().filter(c => regionOf(c) === M.R && bestHint(c)[1] !== 'weak'), seen = new Set(), first = L.filter(c => { const t = bestHint(c)[0]; return !seen.has(t) && seen.add(t); });
    M.studies = [...first, ...L.filter(c => !first.includes(c))].slice(0, SURVEY.missionStudies).map(c => ({ x: c.x, y: c.y, ...studyCost(c), weeksDone: 0 })); M.picked = true;
  }
  const open = M.studies.filter(s => !s.done).slice(0, M.teams);
  for (const s of open) { if (!pay(s.cost / s.weeks + teamWeekCost())) return; if (++s.weeksDone >= s.weeks) finishStudy(s); }
  if (M.studies.every(s => s.done)) {
    const found = regionCells(M.R).filter(c => c.found && !depositBusy(c));
    P.report = { R: M.R, day: state.day, spent: Math.round(M.spent), n: found.length }; P.missions = P.missions.filter(x => x !== M); updateLabor();
    addLog(`La mission rentre : ${theRegion(M.R)}, ${found.length ? `${fmt(found.length)} gisement${found.length > 1 ? 's' : ''} à ouvrir` : 'rien à exploiter'}. Coût : ${fmt(P.report.spent)}.`);
    pushEvent('region:' + M.R, 2, `La carte de la région « ${regionLabel(M.R)} » est finie : ${found.length ? `${fmt(found.length)} gisement${found.length > 1 ? 's' : ''} à ouvrir` : 'rien à exploiter'}.`, goTo('mines', 'Prospection'));
  }
}

// ---------- Les gisements connus, du meilleur au moins bon ----------
const MINE_OF = { limestone: 'quarry', clay: 'clayPit', iron: 'ironMine', coal: 'coalMine' };
// Un gisement (auteur, 23 décembre 2026) : une réserve en tonnes qui s'épuise, et un nombre de niveaux ouverts en même temps, tous exploitants réunis.
// Plusieurs mines, publiques et privées, y travaillent côte à côte. Une concession donne un nombre de ces niveaux à une société.
const tonsText = t => t >= 1e6 ? `${fmt(Math.round(t / 1e5) / 10)} million${t >= 2e6 ? 's' : ''} de t` : `${fmt(Math.round(t / 1000) * 1000)} t`;
const depositSize = c => DEPOSIT_SIZES[c.foundSize || c.depositSize || 'medium'];
const depositTons = c => Math.round(depositSize(c).tons * (DEPOSIT_RICH[c.found || c.deposit] || 1) * (0.8 + 0.4 * cellHash(state.seed, c.x, c.y, 7)) / 1000) * 1000;
const depositLeft = c => Math.max(0, depositTons(c) - (c.mined || 0));
const grants = () => state.grants || [];
const grantById = id => grants().find(g => g.id === id) || null;
const grantsAt = c => grants().filter(g => g.x === c.x && g.y === c.y);
const minesAt = c => state.facilities.filter(f => f.x === c.x && f.y === c.y && MINE_ORE[f.type] && !f.ruin);
// Les niveaux qu'un chantier en cours ajoutera : un site neuf, ou un niveau de plus
const minesComing = (c, self = null) => state.projects.filter(p => p !== self && p.x === c.x && p.y === c.y && ['active', 'queued', 'planned'].includes(p.status) && (p.type === 'expand' ? !p.extension && p.facilityId && MINE_ORE[(facilityById(p.facilityId) || {}).type] : MINE_ORE[((PROJECTS[p.type] || {}).effect || {}).facility]));
const comingGrant = p => p.type === 'expand' ? (facilityById(p.facilityId) || {}).grant || null : p.grant || null;
const grantUsed = (g, self = null) => { const c = cellAt(g.x, g.y); return minesAt(c).filter(f => f.grant === g.id).reduce((t, f) => t + (f.level || 1), 0) + minesComing(c, self).filter(p => comingGrant(p) === g.id).length; };
const depositOpen = c => minesAt(c).reduce((t, f) => t + (f.level || 1), 0); // les niveaux qui existent
const depositFree = (c, self = null) => Math.max(0, depositSize(c).levels - grantsAt(c).reduce((t, g) => t + g.n, 0) - minesAt(c).filter(f => !grantById(f.grant)).reduce((t, f) => t + (f.level || 1), 0) - minesComing(c, self).filter(p => !grantById(comingGrant(p))).length);
const depositRoom = f => { if (depositLeft(cellOf(f)) <= 1e-6) return 0; const g = grantById(f.grant); return g ? Math.max(0, g.n - grantUsed(g)) : depositFree(cellOf(f)); };
const depositFull = f => { const c = cellOf(f), g = grantById(f.grant); return depositLeft(c) <= 1e-6 ? 'Le gisement est épuisé.' : g ? `Sa concession porte sur ${fmt(g.n)} niveaux : ils sont tous ouverts.` : `Le gisement porte ${fmt(depositSize(c).levels)} niveaux : ils sont tous pris ou concédés.`; };
// Peut-on ouvrir une mine ici ? self : un chantier, ou { grant } pour une société qui a sa concession
function mineSiteError(type, c, self = null) {
  if (depositLeft(c) <= 1e-6) return 'Ce gisement est épuisé.';
  const g = self && grantById(self.grant);
  if (g) return grantUsed(g, self) < g.n ? null : 'Tous les niveaux de la concession sont ouverts.';
  return depositFree(c, self) >= 1 ? null : `Les ${fmt(depositSize(c).levels)} niveaux de ce gisement sont pris ou concédés.`;
}

// ---------- Les concessions ----------
// state.grants : { id, x, y, type, n, royalty, status, day, end, firm, country } ; status : 'open' (offerte, sans preneur), 'start' (accordée, à ouvrir), 'run'
const mineLawOk = t => privateTypes().includes(t);
const grantAsk = (t, c) => { const b = goodMonth(FACILITIES[t].output), per = FACILITIES[t].perWorkerMonth * FACILITIES[t].max.N, miss = Math.max(b.imp, b.use - b.prod, 0); return Math.max(1, Math.min(depositFree(c), Math.floor(depositSize(c).levels / 4), clamp(Math.ceil(miss / per), ...GRANT.ask))); };
function grantNew(t, c, n, o = {}) { const g = { id: state.nextId++, x: c.x, y: c.y, type: t, n, royalty: GRANT.royalty, status: 'start', day: state.day, end: null, firm: null, ...o }; (state.grants = state.grants || []).push(g); return g; }
const grantOffer = t => grants().find(g => g.type === t && g.status === 'open' && !g.country && !(state.privateFinanceQueue || []).some(q => q.grant === g.id)) || null;
// L'État met des niveaux en concession : le premier investisseur intéressé les prend
function grantPropose(c, n) {
  const t = MINE_OF[c.found]; n = Math.floor(n); if (!t) return 'Ce gisement ne s’exploite pas encore.';
  if (!(n >= 1)) return 'Il faut au moins un niveau.';
  if (!mineLawOk(t)) return 'La loi sur le sous-sol réserve cette mine à l’État.';
  if (n > depositFree(c)) return `Il ne reste que ${fmt(depositFree(c))} niveaux libres.`;
  grantNew(t, c, n, { status: 'open' }); recordChoice('Mines', `mettre en concession ${fmt(n)} niveaux ${dePlace(c)}`, `${fmt(GRANT.years)} ans, ${fmt(GRANT.royalty * 100)} % des ventes`);
  addLog(`Mines : ${fmt(n)} niveaux ${dePlace(c)} (${DEPOSITS[c.found].toLowerCase()}) sont mis en concession.`); return null;
}
function grantWithdraw(id) { const g = grantById(id); if (!g || g.status !== 'open') return 'Cette concession a déjà un preneur.'; state.grants = grants().filter(x => x !== g); return null; }
// Le dossier d'un investisseur est refusé par l'épargne : une offre de l'État se rouvre, une demande s'éteint
const grantBack = id => { const g = grantById(id); if (!g) return; if (g.offered) g.status = 'open'; else state.grants = grants().filter(x => x !== g); };
// La mine d'une société ouvre : sa concession commence (une usine d'un conglomérat reçoit dix niveaux, s'ils existent)
function grantOpen(f, firm, id) {
  const c = cellOf(f), g = grantById(id) || grantNew(f.type, c, Math.max(1, Math.min(10, depositFree(c) + (f.level || 1))));
  f.grant = g.id; g.status = 'run'; g.firm = f.firm; g.end = state.day + Math.round(GRANT.years * 365.25);
}
const grantOfFirm = x => grants().find(g => g.status === 'run' && g.firm === (x.firmId || x.id)) || null;
const grantHolder = g => { const x = (state.firms || []).find(x => x.id === g.firm) || (state.ateliers || []).find(a => a.firmId === g.firm); return x ? x.name : g.country ? `une société ${affDe(MARKETS[g.country].name)}` : g.status === 'open' ? 'personne encore' : 'un investisseur'; };
// La fin d'une concession : l'État reprend la mine et paie ses installations ; la société rembourse son prêt et ferme
function grantTake(g) {
  const f = state.facilities.find(f => f.grant === g.id && !f.ruin), x = f && (state.firms || []).find(x => x.facilityId === f.id && !x.closed);
  if (!f || !x) { state.grants = grants().filter(y => y !== g); return null; }
  const price = takeoverPrice(f); if (price * 1.5 > spendableCapital()) return NO_CAPITAL;
  liquidateFirm(x, true); delete f.grant; state.grants = grants().filter(y => y !== g);
  return takeOverPublic(f);
}
function grantsWeek() {
  for (const g of grants().slice()) {
    const c = cellAt(g.x, g.y), sites = minesAt(c).filter(f => f.grant === g.id), busy = sites.length || minesComing(c).some(p => p.grant === g.id) || (state.privateFinanceQueue || []).some(q => q.grant === g.id), drop = why => { state.grants = grants().filter(x => x !== g); addLog(`Concession de ${fmt(g.n)} niveaux ${dePlace(c)} : ${why}. Les niveaux reviennent à l’État.`); };
    if (g.status === 'open' && g.country && !busy) { g.status = 'start'; g.day = state.day; queuePrivateFinance({ kind: 'new', type: g.type, x: g.x, y: g.y, grant: g.id }); continue; } // une société étrangère vient avec son argent
    if (g.status === 'open' && state.day - g.day > GRANT.offerDays) drop('personne n’en a voulu en un an');
    else if (g.status === 'start' && !busy && state.day - g.day > GRANT.startDays) drop('la mine n’a jamais ouvert');
    else if (g.status === 'run' && !busy) drop('la mine a fermé');
    else if (g.status === 'run' && state.day >= g.end) {
      if (g.take) { const e = grantTake(g); if (!e) continue; addLog(`La mine concédée ${dePlace(c)} n’a pas pu être reprise : ${e}`); g.take = false; }
      g.end += GRANT.more; g.asked = false; addLog(`Concession ${dePlace(c)} : elle court un an de plus.`);
    }
  }
}
const depositBusy = c => !!MINE_OF[c.found] && (minesAt(c).length > 0 || minesComing(c).length > 0 || grantsAt(c).length > 0); // quelqu'un y travaille, ou va le faire
// Un gisement en clair : les jours de charrette jusqu'au port, qui achèterait, ce que le site gagnerait par mois avec son équipe de départ
function depositView(c) {
  const t = MINE_OF[c.found]; if (!t) return { c, t: null, gain: 0 };
  const def = FACILITIES[t], g = def.output, out = siteOutM(t), b = goodMonth(g), port = cellOf(portDepot()), days = cartDays(port, c), haul = Math.hypot(port.x - c.x, port.y - c.y) * MAP.cellKm * GOODS[g].tons * LAND.costPerTonKm * out;
  const gain = out * marketPrice(g) - Object.entries(def.start).reduce((s, [q, n]) => s + n * WAGES[q], 0) - haul, users = [...new Set(state.facilities.filter(f => !f.ruin && Object.keys(inputsOf(FACILITIES[f.type], f)).includes(g)).map(f => FACILITIES[f.type].name.toLowerCase()))];
  const abroad = Object.keys(MARKETS).filter(k => (MARKETS[k].buys || {})[g]);
  const client = b.imp > 0.05 ? `au lieu d’importer ${cargo(g, b.imp)} par mois` : users.length ? `pour vos ateliers (${users.slice(0, 2).join(', ')})` : b.use > 0.05 ? 'pour les chantiers' : abroad.length ? `à vendre à l’étranger (${MARKETS[abroad[0]].name})` : 'aucun client pour l’instant';
  return { c, t, g, days, out, gain, client, sold: b.imp > 0.05 || users.length > 0 || b.use > 0.05, score: gain + (b.imp > 0.05 ? 500 : 0) + (users.length ? 300 : 0) - days * 20 };
}
const openDeposits = () => state.cells.filter(c => c.found && MINE_OF[c.found] && !depositBusy(c) && depositLeft(c) > 0).map(depositView).sort((a, b) => b.score - a.score);
// La région qu'il vaut mieux cartographier d'abord : ce que le pays achète dehors, puis la plus proche du port
function nextRegions() {
  const port = cellOf(portDepot()), good = { limestone: 'limestone', clay: 'clay', iron: 'ironOre', coal: 'coal', sulfur: null };
  return Object.keys(PROG.regions).filter(R => regionCells(R).length && !regionMapped(R)).map(R => { const C = regionCells(R), may = regionMay(R), use = may.filter(d => good[d] && (goodMonth(good[d]).imp > 0.05 || goodMonth(good[d]).use > 0.05 || state.facilities.some(f => !f.ruin && good[d] in inputsOf(FACILITIES[f.type], f)))), km = Math.min(...C.map(c => Math.hypot(c.x - port.x, c.y - port.y))) * MAP.cellKm;
    return { ...regionPlan(R), may, use, km, score: use.length * 100 + may.length * 10 - km }; }).sort((a, b) => b.score - a.score);
}
