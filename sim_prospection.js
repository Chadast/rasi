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

// La prospection (décisions de l'auteur, 23 décembre 2026). Une mission de géologues cartographie une région entière (PROG.regions), pour un prix et
// une durée annoncés. Le calcaire et l'argile se voient dès le passage de la mission (validé en novembre, V3_CHOIX_FONDATEURS.md) ; pour le fer,
// le charbon et le soufre, elle relève des indices, puis étudie d'elle-même les meilleurs. Ce qu'elle trouve arrive au parapheur, classé.
// La mission est louée : elle ne prend ni technicien ni poste au pays. Son prix se paie semaine après semaine (state.pendingOther).
const prospectState = () => state.prospect = state.prospect || { teams: 0, campaigns: [], studies: [], mission: null };
const teamWageMonth = () => Object.entries(SURVEY.team).reduce((t, [q, n]) => t + n * WAGES[q], 0);
const teamWeekCost = () => teamWageMonth() * fxM('teamCost') / WEEKS_PER_MONTH;
const reconWeeks = () => SURVEY.reconWeeksPerCell / fxM('reconSpeed');
const missionPace = () => SURVEY.missionWeeksPerCell / fxM('reconSpeed'); // semaines par case, pour toute la mission
const spanText = w => { const m = Math.max(1, Math.round(w / WEEKS_PER_MONTH)), y = Math.floor(m / 12), r = m % 12; return m < 24 ? `${fmt(m)} mois` : `${fmt(y)} ans${r ? ` et ${fmt(r)} mois` : ''}`; };
const reconFee = () => SURVEY.reconCostPerCell * fxM('reconCost');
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
const studyOf = c => { const M = prospectState().mission; return M ? M.studies.find(s => s.x === c.x && s.y === c.y) : undefined; };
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
// Le prix et la durée d'une mission : ses géologues, chaque case parcourue, puis au plus trois études
function regionPlan(R) {
  const cells = regionCells(R).filter(c => !c.reconned), hard = regionMay(R).some(d => !SURVEY.easy.includes(d)), weeks = Math.ceil(cells.length * missionPace()), S = SURVEY.study;
  const map = SURVEY.missionStart + cells.length * reconFee() + weeks * SURVEY.missionTeams * teamWeekCost(), w = (S.weeks[0] + S.weeks[1]) / 2, one = (S.cost[0] + S.cost[1]) / 2 + w * teamWeekCost();
  return { R, n: cells.length, weeks, map, hard, month: (map - SURVEY.missionStart) / Math.max(1, weeks) * WEEKS_PER_MONTH, max: map + (hard ? SURVEY.missionStudies * one : 0), maxWeeks: weeks + (hard ? Math.ceil(SURVEY.missionStudies / SURVEY.missionTeams) * w : 0) };
}
// Ce qu'une mission en route peut encore coûter, et le temps qu'il lui reste
function missionLeft(M) {
  const n = M.cells.length - M.done, w = n * missionPace(), S = SURVEY.study, one = (S.cost[0] + S.cost[1]) / 2, sw = (S.weeks[0] + S.weeks[1]) / 2, open = M.picked ? M.studies.filter(s => !s.done) : regionMay(M.R).some(d => !SURVEY.easy.includes(d)) ? Array.from({ length: SURVEY.missionStudies }, () => ({ cost: one, weeks: sw, weeksDone: 0 })) : [];
  return { weeks: w, cost: n * reconFee() + w * SURVEY.missionTeams * teamWeekCost() + open.reduce((t, s) => t + (s.weeks - s.weeksDone) * (s.cost / s.weeks + teamWeekCost()), 0) };
}
function startRegion(R) {
  const P = prospectState(); if (P.mission) return `Une mission travaille déjà : ${theRegion(P.mission.R)}.`;
  if (!PROG.regions[R] || regionMapped(R)) return 'Cette région est déjà cartographiée.';
  if (SURVEY.missionStart > spendableCapital()) return NO_CAPITAL;
  const port = cellOf(portDepot()), cells = regionCells(R).filter(c => !c.reconned).sort((a, b) => Math.hypot(a.x - port.x, a.y - port.y) - Math.hypot(b.x - port.x, b.y - port.y)), plan = regionPlan(R);
  state.pendingOther += SURVEY.missionStart;
  P.mission = { R, day: state.day, cells: cells.map(c => idx(c.x, c.y)), done: 0, acc: 0, spent: SURVEY.missionStart, studies: [], picked: false, why: null };
  addLog(`Le Service des mines envoie une mission cartographier ${theRegion(R)} : ${fmt(cells.length)} cases, ${spanText(plan.weeks)}, puis l’étude des meilleurs indices.`);
  recordChoice('Mines', `cartographier ${theRegion(R)}`, `${fmt(Math.round(plan.map))} à ${fmt(Math.round(plan.max))}`);
  return null;
}
// Chaque semaine : la mission avance de case en case, puis étudie ; sans argent, elle attend
function prospectWeek() {
  const P = prospectState(), M = P.mission; if (!M) return;
  const pay = v => { if (v > spendableCapital()) { M.why = 'le Trésor ne peut pas payer la semaine'; return false; } state.pendingOther += v; M.spent += v; return true; };
  M.why = null;
  if (M.done < M.cells.length) {
    const n = Math.min(M.cells.length - M.done, Math.floor(M.acc + 1 / missionPace() + 1e-9));
    if (!pay(SURVEY.missionTeams * teamWeekCost() + n * reconFee())) return;
    M.acc += 1 / missionPace() - n;
    for (let i = 0; i < n; i++) { const c = state.cells[M.cells[M.done++]]; if (!c.reconned) reconCell(c); }
    return;
  }
  if (!M.picked) { // les meilleurs indices de la région, un par sorte de gisement d'abord
    const L = studyCandidates().filter(c => regionOf(c) === M.R && bestHint(c)[1] !== 'weak'), seen = new Set(), first = L.filter(c => { const t = bestHint(c)[0]; return !seen.has(t) && seen.add(t); });
    M.studies = [...first, ...L.filter(c => !first.includes(c))].slice(0, SURVEY.missionStudies).map(c => ({ x: c.x, y: c.y, ...studyCost(c), weeksDone: 0 })); M.picked = true;
  }
  const open = M.studies.filter(s => !s.done).slice(0, SURVEY.missionTeams);
  for (const s of open) { if (!pay(s.cost / s.weeks + teamWeekCost())) return; if (++s.weeksDone >= s.weeks) finishStudy(s); }
  if (M.studies.every(s => s.done)) {
    const found = regionCells(M.R).filter(c => c.found && !depositBusy(c));
    P.report = { R: M.R, day: state.day, spent: Math.round(M.spent), n: found.length }; P.mission = null;
    addLog(`La mission rentre : ${theRegion(P.report.R)}, ${found.length ? `${fmt(found.length)} gisement${found.length > 1 ? 's' : ''} à ouvrir` : 'rien à exploiter'}. Coût : ${fmt(P.report.spent)}.`);
    pushEvent('region:' + P.report.R, 2, `La carte de la région « ${regionLabel(P.report.R)} » est finie : ${found.length ? `${fmt(found.length)} gisement${found.length > 1 ? 's' : ''} à ouvrir` : 'rien à exploiter'}.`, goTo('mines', 'Prospection'));
  }
}

// ---------- Les gisements connus, du meilleur au moins bon ----------
const MINE_OF = { limestone: 'quarry', clay: 'clayPit', iron: 'ironMine', coal: 'coalMine' };
const depositBusy = c => !!MINE_OF[c.found] && (state.facilities.some(f => f.x === c.x && f.y === c.y && f.type === MINE_OF[c.found] && !f.ruin) || state.projects.some(p => p.x === c.x && p.y === c.y && p.type === facilityTemplate(MINE_OF[c.found]) && !['done', 'stopped', 'draft'].includes(p.status)));
// Un gisement en clair : les jours de charrette jusqu'au port, qui achèterait, ce que le site gagnerait par mois avec son équipe de départ
function depositView(c) {
  const t = MINE_OF[c.found]; if (!t) return { c, t: null, gain: 0 };
  const def = FACILITIES[t], g = def.output, out = siteOutM(t), b = goodMonth(g), port = cellOf(portDepot()), days = cartDays(port, c), haul = Math.hypot(port.x - c.x, port.y - c.y) * MAP.cellKm * GOODS[g].tons * LAND.costPerTonKm * out;
  const gain = out * marketPrice(g) - Object.entries(def.start).reduce((s, [q, n]) => s + n * WAGES[q], 0) - haul, users = [...new Set(state.facilities.filter(f => !f.ruin && Object.keys(inputsOf(FACILITIES[f.type], f)).includes(g)).map(f => FACILITIES[f.type].name.toLowerCase()))];
  const abroad = Object.keys(MARKETS).filter(k => (MARKETS[k].buys || {})[g]);
  const client = b.imp > 0.05 ? `au lieu d’importer ${cargo(g, b.imp)} par mois` : users.length ? `pour vos ateliers (${users.slice(0, 2).join(', ')})` : b.use > 0.05 ? 'pour les chantiers' : abroad.length ? `à vendre à l’étranger (${MARKETS[abroad[0]].name})` : 'aucun client pour l’instant';
  return { c, t, g, days, out, gain, client, sold: b.imp > 0.05 || users.length > 0 || b.use > 0.05, score: gain + (b.imp > 0.05 ? 500 : 0) + (users.length ? 300 : 0) - days * 20 };
}
const openDeposits = () => state.cells.filter(c => c.found && MINE_OF[c.found] && !depositBusy(c)).map(depositView).sort((a, b) => b.score - a.score);
// La région qu'il vaut mieux cartographier d'abord : ce que le pays achète dehors, puis la plus proche du port
function nextRegions() {
  const port = cellOf(portDepot()), good = { limestone: 'limestone', clay: 'clay', iron: 'ironOre', coal: 'coal', sulfur: null };
  return Object.keys(PROG.regions).filter(R => regionCells(R).length && !regionMapped(R)).map(R => { const C = regionCells(R), may = regionMay(R), use = may.filter(d => good[d] && (goodMonth(good[d]).imp > 0.05 || goodMonth(good[d]).use > 0.05 || state.facilities.some(f => !f.ruin && good[d] in inputsOf(FACILITIES[f.type], f)))), km = Math.min(...C.map(c => Math.hypot(c.x - port.x, c.y - port.y))) * MAP.cellKm;
    return { ...regionPlan(R), may, use, km, score: use.length * 100 + may.length * 10 - km }; }).sort((a, b) => b.score - a.score);
}
