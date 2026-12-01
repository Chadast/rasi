'use strict';
// Rasi – prospection et administration prévue : équipe permanente, campagnes, études de gisements, bureaux programmés.


// Administration prévue par le cahier des charges : cadastre en an 2, état civil et dispensaire en an 3
function openScheduledAdmin() {
  // Le cahier des charges exige ces bureaux à leur année : ils se bâtissent en briques (chantier « Administration ») ; un rappel
  state.adminReminded = state.adminReminded || {};
  for (const a of ADMIN_SCHEDULE) {
    if (mandateYear() < a.year || state.offices.some(o => stateOffice(o) && o.type === a.type) || state.adminReminded[a.type]) continue;
    state.adminReminded[a.type] = true;
    addLog(`La commission attend cette année : ${OFFICE_TYPES[a.type].name.toLowerCase()}. Il se bâtit en briques (Chantiers, famille « Administration »).`);
  }
}

// Prospection en campagnes (patch 2, lot 3). L'Économie a une équipe permanente (1 T et 4 N par équipe) : des postes de
// l'administration, pourvus avant les exploitations, payés sur son budget, jamais licenciés.
// – Premier tour : une campagne de reconnaissance sur une zone (un district, ou un rayon autour d'une case), éventuellement
//   pour une ressource cible ; les équipes passent de case en case, les terrains de la ressource cible d'abord, puis les plus
//   proches. Chaque case reçoit des indices (faible, moyen, fort) et une taille probable, sans certitude.
// – Second tour : chaque case à indice rejoint la liste des cases à étudier ; l'étude détaillée (même équipe) confirme le
//   gisement et sa taille, avec une petite chance de passer à côté.
const prospectState = () => state.prospect = state.prospect || { teams: 0, campaigns: [], studies: [] };
const teamWageMonth = () => Object.entries(SURVEY.team).reduce((t, [q, n]) => t + n * WAGES[q], 0);
// Équipes au travail : postes pourvus (administration) et payés (budget de l'Économie)
function prospectTeams() {
  const P = prospectState();
  if (!P.teams) return 0;
  const fill = state.labor ? Math.min(...Object.keys(SURVEY.team).map(q => state.labor.fill[q] ?? 1)) : 1;
  return Math.floor(P.teams * fill * Math.min(1, funded('mines')) + 1e-9);
}
const zoneOf = c => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => cellAt(c.x + dx, c.y + dy))).filter(isLandCell);
const hintRank = { weak: 1, medium: 2, strong: 3 };
const HINT_NAMES = { weak: 'faible', medium: 'moyen', strong: 'fort' };
const bestHint = c => Object.entries(c.hints || {}).sort((a, b) => hintRank[b[1]] - hintRank[a[1]])[0] || null;
const liveCampaigns = () => prospectState().campaigns.filter(k => k.status === 'active' || k.status === 'paused');
const inCampaign = c => liveCampaigns().some(k => k.cells.slice(k.done).includes(idx(c.x, c.y)));
// Les cases d'une campagne : la terre pas encore reconnue de la zone ; les terrains de la ressource cible d'abord, puis les plus proches
function campaignCells(o, radius, target, district = null) {
  const near = c => Math.hypot(c.x - o.x, c.y - o.y), match = c => target && (DEPOSIT_TERRAINS[target] || []).includes(c.terrain) ? 0 : 1;
  // Un district : les cases de son territoire (jusqu'au fleuve), pas son carré
  return state.cells.filter(c => isLandCell(c) && !c.reconned && (district ? inDistrict(district, c) : Math.abs(c.x - o.x) <= radius && Math.abs(c.y - o.y) <= radius) && !inCampaign(c))
    .sort((a, b) => match(a) - match(b) || near(a) - near(b));
}
function startCampaign(x, y, radius = 1, target = null, districtId = null) {
  const P = prospectState();
  if (!P.teams) return 'Aucune équipe de prospection : réglez d’abord l’équipe permanente (Mines, Prospection).';
  const district = districtId ? (state.districts || []).find(d => d.id === districtId) : null;
  const c = district ? cellAt(district.x, district.y) : cellAt(x, y);
  if (!c) return 'Case inconnue.';
  radius = district ? DISTRICT.radius : clamp(Math.round(Number(radius) || 0), 0, SURVEY.radiusMax);
  if (!DEPOSIT_TERRAINS[target]) target = null;
  const cells = campaignCells(c, radius, target, district);
  if (!cells.length) return 'Toutes les cases de terre de cette zone sont déjà reconnues, ou dans une campagne en cours.';
  const name = district ? district.name : `autour de ${cellName(c)}${radius ? ` (rayon ${radius})` : ''}`;
  P.campaigns.push({ id: state.nextId++, name, x: c.x, y: c.y, radius, district: district ? district.id : null, target, cells: cells.map(z => idx(z.x, z.y)),
    done: 0, acc: 0, status: 'active', startDay: state.day, spent: 0, teamWeeks: 0, hints: 0, strong: 0, why: null });
  addLog(`Campagne de reconnaissance ${name}${target ? `, ${DEPOSITS[target].toLowerCase()} d’abord` : ''} : ${fmt(cells.length)} case${cells.length > 1 ? 's' : ''}.`);
  return null;
}
// Mettre en pause, reprendre ou arrêter une campagne
function setCampaign(id, op) {
  const k = prospectState().campaigns.find(x => x.id === id);
  if (!k || !(k.status === 'active' || k.status === 'paused')) return 'Cette campagne est terminée.';
  if (op === 'pause') k.status = 'paused';
  else if (op === 'resume') k.status = 'active';
  else if (op === 'stop') { k.status = 'stopped'; k.endDay = state.day; addLog(`Campagne de reconnaissance ${k.name} arrêtée : ${fmt(k.done)} cases sur ${fmt(k.cells.length)}.`); }
  return null;
}
// Coût d'une campagne : frais de terrain et temps des équipes (déjà payé par l'OPEX de l'Économie), engagé et restant estimé
const teamWeekCost = () => teamWageMonth() * fxM('teamCost') / WEEKS_PER_MONTH;
// Reconnaissance d'une case : durée et frais selon le mode de prospection choisi à la fondation de l'Économie
const reconWeeks = () => SURVEY.reconWeeksPerCell / fxM('reconSpeed');
const reconFee = () => SURVEY.reconCostPerCell * fxM('reconCost');
const campaignCost = k => ({ spent: k.spent + k.teamWeeks * teamWeekCost(),
  left: (k.cells.length - k.done) * (reconFee() + reconWeeks() * teamWeekCost()) });
// Reconnaissance d'une case : indices par type de gisement (faible, moyen, fort) et taille probable, sans certitude
function reconCell(z) {
  z.reconned = true;
  z.hints = {};
  z.hintSize = {};
  const sizes = Object.keys(DEPOSIT_SIZES);
  for (const type in DEPOSIT_TERRAINS) {
    if (!DEPOSIT_TERRAINS[type].includes(z.terrain)) continue;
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
const studyOf = c => prospectState().studies.find(s => s.x === c.x && s.y === c.y);
// Les cases à étudier : un indice de la reconnaissance, ni confirmée ni déjà étudiée, pas encore à l'étude ; les plus forts d'abord
const studyCandidates = () => state.cells.filter(c => bestHint(c) && !c.found && !c.studied && !studyOf(c))
  .sort((a, b) => hintRank[bestHint(b)[1]] - hintRank[bestHint(a)[1]] || a.y - b.y || a.x - b.x);
function startStudy(c) {
  if (!c || !isLandCell(c)) return 'Seule la terre se prospecte.';
  if (c.found) return 'Gisement déjà confirmé.';
  if (studyOf(c)) return 'Étude déjà prévue ou en cours.';
  // Toujours dans l'ordre : la reconnaissance d'abord (les indices), l'étude détaillée ensuite
  if (!c.reconned && !c.studies) return 'Reconnaissez d’abord la case : une campagne de reconnaissance (rayon 0 pour cette case seule) donne les indices, l’étude détaillée vient ensuite.';
  if (!prospectState().teams) return 'Aucune équipe de prospection : réglez d’abord l’équipe permanente (Mines, Prospection).';
  const q = studyCost(c);
  prospectState().studies.push({ id: state.nextId++, x: c.x, y: c.y, weeks: q.weeks, weeksDone: 0, cost: q.cost, spent: 0, startDay: state.day, why: null });
  addLog(`Étude détaillée prévue en ${cellName(c)} : ${fmt(q.weeks)} semaines d’une équipe, ${fmt(q.cost)} de frais de forage et de laboratoire.`);
  return null;
}
// Plusieurs cases cochées dans la liste
function startStudies(cells) {
  let n = 0, err = null;
  for (const c of cells) { const e = startStudy(c); if (e) err = e; else n++; }
  return n ? null : err || 'Aucune case cochée.';
}
function finishStudy(s) {
  const c = cellAt(s.x, s.y);
  s.done = true;
  c.studied = true;
  c.studies = (c.studies || 0) + 1;
  const missed = cellHash(state.seed, c.x, c.y, 200 + c.studies) < SURVEY.study.miss;
  const go = goTo('mines', 'Prospection', 'Cases à étudier et gisements reconnus');
  if (c.deposit && !missed) {
    c.found = c.deposit;
    c.foundSize = c.depositSize || 'medium';
    addLog(`Étude détaillée en ${cellName(c)} : gisement de ${DEPOSITS[c.deposit].toLowerCase()} confirmé, ${DEPOSIT_SIZES[c.foundSize].name} (un site y montera jusqu’au niveau ${fmt(DEPOSIT_SIZES[c.foundSize].maxLevel)}).`);
    pushEvent('study:' + s.x + ':' + s.y, 2, `Étude détaillée terminée en ${cellName(c)} : gisement de ${DEPOSITS[c.deposit].toLowerCase()} confirmé, ${DEPOSIT_SIZES[c.foundSize].name}.`, go);
  } else {
    addLog(`Étude détaillée en ${cellName(c)} : aucun gisement trouvé.`);
    pushEvent('study:' + s.x + ':' + s.y, 2, `Étude détaillée terminée en ${cellName(c)} : aucun gisement trouvé.`, go);
  }
}
// Chaque semaine : les équipes au travail vont d'abord aux études (une équipe chacune), puis aux campagnes, la plus ancienne d'abord
function prospectWeek() {
  const P = prospectState(), S = SURVEY;
  let teams = prospectTeams();
  P.activeTeams = teams;
  for (const s of P.studies) {
    if (teams < 1) { s.why = P.teams ? 'en attente d’une équipe libre' : 'aucune équipe de prospection'; continue; }
    const week = s.cost / s.weeks;
    if (week > spendableCapital()) { s.why = 'frais de forage : trésorerie insuffisante'; continue; }
    teams--;
    s.why = null;
    state.pendingOther += week; s.spent += week; s.weeksDone++;
    if (s.weeksDone >= s.weeks) finishStudy(s);
  }
  P.studies = P.studies.filter(s => !s.done);
  for (const k of P.campaigns) {
    if (k.status !== 'active') continue;
    k.why = null;
    if (teams < 1) { k.why = P.teams ? 'toutes les équipes sont prises' : 'aucune équipe de prospection'; continue; }
    const use = Math.min(teams, Math.max(1, Math.ceil((k.cells.length - k.done - k.acc) * reconWeeks())));
    teams -= use;
    k.teamWeeks += use;
    k.acc += use / reconWeeks();
    while (k.acc >= 1 - 1e-9 && k.done < k.cells.length) {
      const z = state.cells[k.cells[k.done]];
      if (!z.reconned) {
        if (reconFee() > spendableCapital()) { k.why = 'frais de terrain : trésorerie insuffisante'; k.acc = 0; break; }
        state.pendingOther += reconFee(); k.spent += reconFee();
        const h = reconCell(z);
        if (Object.keys(h).length) k.hints++;
        if (Object.values(h).includes('strong')) k.strong++;
      }
      k.done++; k.acc--;
    }
    if (k.done >= k.cells.length) {
      k.status = 'done'; k.endDay = state.day;
      const msg = `Campagne de reconnaissance ${k.name} terminée : ${fmt(k.cells.length)} case${k.cells.length > 1 ? 's' : ''}, ${k.hints ? `${fmt(k.hints)} avec des indices (dont ${fmt(k.strong)} fort${k.strong > 1 ? 's' : ''}), à étudier` : 'aucun indice'}.`;
      addLog(msg);
      pushEvent('camp:' + k.id, 2, msg, goTo('mines', 'Prospection', 'Cases à étudier et gisements reconnus'));
    }
  }
  P.idleTeams = teams;
}
