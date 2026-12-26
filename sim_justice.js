'use strict';
// Rasi – justice (22 décembre 2026) : où l'on juge, les affaires et leur délai, les crimes et la prison, les procès contre l'État, les litiges
// que le Gouverneur tranche. Valeurs : JUSTICE (data_institutions_publiques.js). Les lois (justice et pénale) sont des volets du Conseil.
// Sans tribunal, le préfet juge ce qu'il peut : un petit pays n'en souffre pas, un pays qui grandit, si.

const justiceState = () => state.justice || (state.justice = { pending: 0, pendingCrime: 0, judged: 0, delay: 0, share: 1, score: JUSTICE.trust.gouverneur, crime: 0, crimes: 0, convicts: 0, held: 0, crowd: 0, fines: 0, grief: 0, first: true,
  quick: 0, peace: 0, trials: [], verdict: null, litige: null, sued: {}, won: 0, lost: 0, no: 1, nextTrial: 0, nextLitige: state.day + 240, scandal: null, hist: [] });
const courts = () => state.offices.filter(o => o.type === 'tribunal');
const peaces = () => state.offices.filter(o => o.type === 'peace');
const districtSeat = c => (state.districts || []).some(d => d.x === c.x && d.y === c.y);
const prisons = () => state.offices.filter(o => o.type === 'prison');
const arrests = () => state.offices.filter(o => o.type === 'arrest');
const arrestIn = d => arrests().find(o => (districtOf(cellAt(o.x, o.y)) || null) === (d || null)) || null; // la maison d'arrêt d'un district (ou de ce qui est hors district)
const heldRoom = () => policeCells() + arrests().length * JUSTICE.arrestPlaces; // ceux qui attendent : cellules de police et maisons d'arrêt
const justiceOpt = k => chosenOption('justice', k);
const justiceFounded = () => courts().length > 0 && !!((state.foundings || {}).justice || {}).done;
const justiceWant = () => courts().length ? 'Il faut d’abord un ministère de la Justice (Bureau de la justice).' : 'Il faut d’abord un tribunal, puis un ministère de la Justice.';
const judgeBy = () => justiceFounded() ? justiceOpt('juge') : 'gouverneur'; // sans ministère, le préfet juge au nom du Gouverneur
const judgesTour = () => justiceFounded() && justiceOpt('acces') === 'itinerants';
const justiceScandal = () => { const s = justiceState().scandal; return s != null && state.day - s < JUSTICE.scandalDays; };
const justiceTrust = () => Math.max(0.3, JUSTICE.trust[judgeBy()] - (justiceScandal() ? JUSTICE.scandal : 0));
const delaySpeed = d => clamp(1 - (d - JUSTICE.fairMonths) / (JUSTICE.lostMonths - JUSTICE.fairMonths), 0, 1);
// La marche d'un service de la Justice : son budget, le ministre, la corruption, et ses seuls postes (il manque un diplômé au tribunal, la justice de paix tourne quand même)
const justiceWork = qs => funded('justice') * Math.min(1, Math.min(...qs.map(q => ((state.labor || {}).fill || {})[q] ?? 1)) * hqFactor('justice') * examFactor()) * graftKeep('justice');
// Pourquoi un tribunal ou une justice de paix ne se bâtit pas ici (texte), ou ''
function courtSiteError(type, c) {
  const law = justiceFounded() ? justiceOpt('acces') : null;
  if (type === 'tribunal') return isCapital(c) ? '' : !law ? 'Le premier tribunal se bâtit à la capitale ; les suivants demandent un ministère de la Justice.' : law === 'capitale' ? 'La loi sur la justice n’ouvre de tribunal qu’à la capitale (Conseil › Lois).' : districtSeat(c) ? '' : 'Un tribunal de district se bâtit à la capitale d’un district.';
  if (!law) return justiceWant();
  if (law !== 'paix') return 'La loi sur la justice ne prévoit pas de justice de paix (Conseil › Lois).';
  if ((c.pop || 0) < JUSTICE.peace.minPop) return `Il faut une case habitée (${fmtP(JUSTICE.peace.minPop)} habitants au moins).`;
  if (peaces().some(o => o.x === c.x && o.y === c.y)) return 'Il y a déjà une justice de paix sur cette case.';
  if (courts().some(o => o.x === c.x && o.y === c.y)) return 'Le tribunal de district juge déjà ici.';
  const d = districtOf(c);
  return d && !courts().some(o => districtOf(cellAt(o.x, o.y)) === d) ? `Il faut d’abord un tribunal dans ${districtLabel(d)}.` : ''; // hors de tout district, elle dépend du tribunal le plus proche
}
const districtLabel = d => /^district/i.test(d.name || '') ? `le ${d.name.charAt(0).toLowerCase()}${d.name.slice(1)}` : `le district ${/^[AEIOUÉÈ]/.test(d.name || '') ? 'd’' : 'de '}${d.name || 'cette case'}`;
// Les affaires jugées qui ont un nom (24 décembre 2026) : procès contre l'État et litiges tranchés par le Gouverneur ; celles entre groupes sont dans casesState().past
const justicePast = e => { const J = justiceState(); (J.past = J.past || []).unshift({ day: state.day, ...e }); if (J.past.length > 40) J.past.length = 40; };
// Où appuyer : crimes, juge et police à portée, par district
function justiceByDistrict() {
  const D = (state.districts || []).map(d => ({ d, C: districtCells(d) })), X = new Set(D.flatMap(x => x.C)), rest = state.cells.filter(c => c.pop > 0 && !X.has(c)); if (rest.length) D.push({ d: null, C: rest });
  return D.map(({ d, C }) => { const pop = C.reduce((t, c) => t + (c.pop || 0), 0), w = f => pop > 0 ? C.reduce((t, c) => t + (c.pop || 0) * Math.min(1, f(c) || 0), 0) / pop : 0; return { d, pop, crimes: C.reduce((t, c) => t + (c.crimes || 0), 0), court: w(c => c.court), police: w(c => c.coverage) }; }).filter(x => x.pop >= 1).sort((a, b) => b.pop - a.pop);
}
const jailDraft = (c, type = 'prison') => affBuild(type, 1, { near: [c], on: true, text: '' });
// Affaires jugées par mois : l'équipe en place, le budget et le ministre
const peaceCapacity = () => peaces().length * JUSTICE.peace.cases * justiceWork(['T', 'N']);
function courtCapacity() {
  const n = courts().length;
  return n ? n * JUSTICE.casesMonth * (judgesTour() ? JUSTICE.tour.capacity : 1) * justiceWork(['D', 'Q', 'N']) : JUSTICE.prefectMonth * funded('interior') * staffed('interior');
}
// Où l'on juge (c.court, de 0 à 1) : la distance au tribunal, ou à la préfecture tant qu'il n'y en a pas ; calculé avec la couverture (computeCoverage)
function justiceCover() {
  const T = courts(), P = OFFICE_TYPES.prefecture, near = peaces(), Z = JUSTICE.peace, from = T.length ? T : state.offices.filter(o => o.type === 'prefecture'), tour = judgesTour();
  for (const c of state.cells) {
    let v = 0;
    if (isLandCell(c)) for (const o of from) v = Math.max(v, T.length ? officeReach(JUSTICE.fullKm, JUSTICE.zeroKm, o, c, ROAD.coverageKm) : officeReach(P.fullKm, P.zeroKm, o, c, ROAD.coverageKm));
    c.peace = 0; if (isLandCell(c)) for (const o of near) c.peace = Math.max(c.peace, officeReach(Z.fullKm, Z.zeroKm, o, c, ROAD.coverageKm));
    c.court = Math.max(tour && isLandCell(c) ? Math.max(v, JUSTICE.tour.reach) : v, c.peace);
  }
}
// Chaque mois : les affaires portées, jugées, en attente ; les crimes ; les cellules et la prison
function justiceMonth() {
  const J = justiceState(), K = JUSTICE, h = state.hh, peine = justiceOpt('peines'), limit = K.detention[justiceOpt('detention')], prison = prisons().length > 0;
  justiceCover();
  const pre = h && h.housing && h.housing.precarious ? Object.values(h.housing.precarious).reduce((t, v) => t + v, 0) / Math.max(1, totalPopulation()) : 0;
  const social = 1 + K.crime.unemployment * unemploymentRate() + K.crime.hunger * (1 - (h ? h.coverage : 1)) + K.crime.precarious * Math.min(1, pre);
  const quick = J.quick || 0, speed = quick + (1 - quick) * delaySpeed(J.delay), fear = K.deter[peine] * (peine === 'prison' && (!prison || J.full) ? 0.5 : 1) * (J.delay > limit ? 0.7 : 1);
  let pop = 0, civil = 0, crimes = 0, seen = 0, smallC = 0, smallX = 0;
  for (const c of state.cells) {
    if (!(c.pop > 0)) continue;
    const n = c.pop / 1000 * K.crimePer1000 * social * schoolCalm() * (1 - K.crime.policeCut * Math.min(1, c.coverage || 0)) * orderDeter(c) * (1 - fear * c.court * speed);
    const m = c.pop / 1000 * K.civilPer1000 * c.court * (judgesTour() ? K.tour.cases : 1) * (0.4 + 0.6 * speed), near = c.court > 0 ? Math.min(1, (c.peace || 0) / c.court) : 0; // quand il faut un an, on renonce à se plaindre
    c.crimes = n; pop += c.pop; crimes += n; seen += n * c.court; civil += m; smallC += m * near * K.peace.civil; smallX += n * c.court * near * K.peace.crime;
  }
  civil += herdCases() * homeCell().court; // les bêtes des réfugiés dans les champs
  J.pending += civil + seen; J.pendingCrime += seen;
  // La justice de paix d'abord : les petites affaires de son voisinage, puis celles qui attendent au tribunal
  const small = smallC + smallX, capP = peaceCapacity(), all = civil + seen, here = all > 0 ? small / all : 0, fast = Math.min(small, capP), spare = Math.min(capP - fast, Math.max(0, J.pending - all) * here);
  const peaceX = (small > 0 ? fast * smallX / small : 0) + (J.pending > all ? spare * Math.max(0, J.pendingCrime - seen) / (J.pending - all) : 0);
  J.pending -= fast + spare; J.pendingCrime = Math.max(0, J.pendingCrime - peaceX);
  const cap = courtCapacity(), judged = Math.min(J.pending, cap), crimeJudged = (J.pending > 0 ? judged * J.pendingCrime / J.pending : 0) + peaceX;
  J.pending -= judged; J.pendingCrime = Math.max(0, J.pendingCrime - crimeJudged + peaceX);
  J.peace = fast + spare; J.quick = all > 0 ? fast / all : 0; // part des affaires jugées tout de suite, au village
  if (cap > 0.01 && J.pending > cap * K.maxMonths) { J.pendingCrime *= cap * K.maxMonths / J.pending; J.pending = cap * K.maxMonths; } // au-delà de deux ans d'attente, on n'y va plus
  J.delay = cap > 0.01 ? J.pending / cap : J.pending > 0.5 ? K.maxMonths : 0;
  J.judged = judged; J.brought = civil + seen; J.crimes = crimes; J.crime = pop > 0 ? crimes / pop * 1000 : 0;
  const q = J.quick + (1 - J.quick) * delaySpeed(J.delay);
  J.share = pop > 0 ? state.cells.reduce((t, c) => t + (c.pop > 0 ? c.pop * c.court : 0), 0) / pop * q : 1;
  J.score = J.share * justiceTrust();
  // Ceux qu'on garde avant jugement, puis les condamnés
  J.held = Math.min(J.pendingCrime + seen * 0.25, seen * Math.min(J.delay + 0.25, limit));
  const guilty = crimeJudged * K.convicted, places = prisons().length * K.prisonPlaces;
  J.convicts = Math.max(0, J.convicts * (1 - 1 / K.sentenceMonths));
  const spill = Math.max(0, J.held - heldRoom()); // faute de cellules et de maisons d'arrêt, ils prennent la place des condamnés
  let jailed = 0;
  if (peine === 'prison' && prison) { jailed = Math.min(guilty, Math.max(0, places - spill - J.convicts)); J.full = jailed < guilty - 0.01; J.convicts += jailed; } else J.full = false;
  J.guilty = guilty; J.fines = peine === 'reparation' ? guilty * K.fine.reparation : peine === 'prison' ? (guilty - jailed) * K.fine.prison : 0;
  J.places = heldRoom() + places; J.spill = Math.min(spill, places);
  J.crowd = J.places > 0 ? (J.held + J.convicts) / J.places : J.held > 0 ? 2 : 0;
  const G = K.grief;
  J.grief = G.share * Math.max(0, G.enough - J.share) + clamp((J.crime - G.crimeFrom) * G.crime, 0, 8) + clamp((J.crowd - 1) * G.crowd, 0, 6);
  J.first = false;
  J.hist.push({ day: state.day, delay: J.delay, share: J.share, crime: J.crime }); if (J.hist.length > 60) J.hist.shift();
}
const policeCells = () => state.offices.filter(o => o.type === 'police' || o.type === 'prefecture').length * JUSTICE.cells;
const justiceGrief = () => state.justice ? state.justice.grief || 0 : 0;           // points de mécontentement, tous groupes (householdsWeek)
const justiceFinesWeek = () => state.justice ? (state.justice.fines || 0) / WEEKS_PER_MONTH : 0; // payées par les ménages au Trésor avec l'impôt
// Ce qu'un investisseur retient d'un projet : il bâtit moins là où un contrat ne se défend pas
const justiceConfidence = () => !state.justice || state.justice.first ? 1 : clamp(0.6 + 0.4 * state.justice.score / JUSTICE.confidence.ref, JUSTICE.confidence.min, JUSTICE.confidence.max);

// ---------- Les droits : absent, écrit, appliqué, garanti ----------
const RIGHT_STEPS = ['Absent', 'Écrit', 'Appliqué', 'Garanti'];
function justiceRights() {
  const J = justiceState(), fair = justiceFounded() && J.share >= 0.5, sure = fair && judgeBy() === 'vie' && ['moitie', 'entiere'].includes(justiceOpt('recours')) && !justiceScandal();
  const land = chosenOption('interior', 'foncier') !== 'domaine', person = justiceFounded() && justiceOpt('detention') !== 'libre', soft = justiceOpt('peines') !== 'chatiments';
  const why = (written, law, applied) => !written ? law : !fair ? justiceFounded() ? 'Trop de gens sont jugés trop tard, ou trop loin.' : courts().length ? 'Il manque un ministère de la Justice pour le faire respecter.' : 'Aucun tribunal ne le fait respecter.' : applied ? applied : !sure ? 'Il manque des juges à vie et un recours au tribunal contre l’État.' : 'On peut gagner contre l’État.';
  const work = labour('contrat') !== 'libre' || labour('duree') !== 'aucune', held = labourApplied() >= 0.5;
  return [
    { name: 'Biens et contrats', step: !land ? 0 : !fair ? 1 : !sure ? 2 : 3, why: why(land, 'La terre est à l’État : la loi foncière ne protège personne.') },
    { name: 'Personne', step: !person ? 0 : !fair || !soft ? 1 : !sure ? 2 : 3, why: why(person, 'Aucune loi ne limite la garde avant jugement.', soft ? '' : 'La loi permet encore les châtiments.') },
    { name: 'Travail', step: !work ? 0 : !held ? 1 : !sure ? 2 : 3, why: !work ? 'Aucune loi ne protège un ouvrier.' : !held ? 'L’inspection ne passe pas chez assez d’employeurs.' : why(true) },
  ];
}

// ---------- Les procès contre l'État et les litiges : chaque semaine ----------
const justiceName = seat => { const e = seat === 'foi' ? 'Wakulima' : 'Adjedji', N = LEADERS.names[e], r = makeRng(state.seed * 877 + ++justiceState().no * 53), p = a => a[Math.floor(r() * a.length)]; return `${p(N.first)} ${p(N.last)}`; };
const seatRel = (seat, d) => { const C = councilState(); if (C.members[seat]) councilRel(seat, d); };
const roundTo = (v, n) => Math.max(n, Math.round(v / n) * n);
// Une plainte vraie aujourd'hui : un champ pris sans indemnité, une licence refusée, un suspect qui attend trop
function justiceGrievance() {
  const J = justiceState(), since = state.day - 180, L = [];
  if (!fxA('compensationPerHa')) for (const f of state.facilities) if (!f.firm && !f.ruin && f.openDay >= since && siteHa(f.type) >= 4 && !J.sued['f' + f.id]) L.push({ key: 'f' + f.id, seat: 'terre', kind: 'terre', sum: roundTo(siteHa(f.type) * 40, 50), where: placeLabel(cellAt(f.x, f.y)), what: FACILITIES[f.type].name.toLowerCase(), merit: 0.5 });
  if (!fxA('compensationPerHa')) for (const z of (housingOffice() || {}).lots || []) if (z.d && !z.paid && z.day >= since && !J.sued['j' + z.id]) L.push({ key: 'j' + z.id, seat: 'terre', kind: 'terre', sum: roundTo((z.ha || 4) * 40, 50), where: placeLabel(cellAt(z.x, z.y)), what: 'bourg', merit: 0.5 });
  for (const l of state.licenses || []) if (l.status === 'refused' && l.decidedDay >= since && !J.sued['l' + l.id]) L.push({ key: 'l' + l.id, seat: 'commerce', kind: 'licence', who: l.name, lic: l.id, sum: Math.min(2000, roundTo(l.qty * (GOODS[l.good].importPrice || 0) * 0.1, 50)), what: cargo(l.good, l.qty), merit: 0.4 });
  if (justiceOpt('detention') === 'libre' && J.delay > 6 && J.held >= 1 && !(J.sued.garde > state.day - 365)) L.push({ key: 'garde', seat: 'foi', kind: 'garde', sum: 300, months: Math.round(J.delay), merit: 0.8 });
  return L.sort((a, b) => b.sum * b.merit - a.sum * a.merit)[0] || null;
}
function justiceWeek() {
  const J = justiceState(), way = justiceFounded() ? justiceOpt('recours') : 'aucun';
  for (const k in J.sued) if (J.sued[k] < state.day - 730) delete J.sued[k];
  if (way !== 'aucun' && state.day >= J.nextTrial && J.trials.length < 2) {
    const g = justiceGrievance();
    if (g) {
      J.sued[g.key] = state.day; J.nextTrial = state.day + JUSTICE.trialEvery;
      const t = { ...g, id: J.no++, who: g.who || justiceName(g.seat), day: state.day, court: way !== 'gouverneur' };
      if (t.court) t.hearing = state.day + Math.max(JUSTICE.hearingDays, Math.round(J.delay * 30));
      J.trials.push(t);
      addLog(`Justice : ${t.who} attaque une décision de l’État${t.court ? ` (audience le ${shortDate(t.hearing)})` : ''}.`);
    }
  }
  for (const t of J.trials.slice()) if (t.court && state.day >= t.hearing) justiceVerdict(t);
    else if (!t.court && state.day - t.day > 120) { trialDone(t, 'restée sans réponse'); seatRel(t.seat, -3); addLog(`Justice : la plainte de ${t.who} est restée sans réponse.`); }
  // Tant que le Gouverneur est le juge, des litiges montent jusqu'à lui ; sans réponse, le préfet tranche
  if (J.litige && (state.day - J.litige.day > JUSTICE.litigeDays || judgeBy() !== 'gouverneur')) { J.litige = null; J.nextLitige = state.day + JUSTICE.litigeEvery; }
  if (!J.litige && judgeBy() === 'gouverneur' && state.day >= J.nextLitige) {
    const open = JUSTICE_LITIGES.map((x, i) => i).filter(i => JUSTICE_LITIGES[i].seats.every(s => councilState().members[s]) && (!JUSTICE_LITIGES[i].when || JUSTICE_LITIGES[i].when()));
    if (open.length) { const left = open.filter(i => !(J.seen || []).includes(i)), from = left.length ? left : open, i = from[Math.floor(makeRng(state.seed * 41 + J.no++ * 97)() * from.length)]; J.seen = left.length ? [...(J.seen || []), i] : [i]; J.litige = { i, id: J.no++, day: state.day }; J.nextLitige = state.day + JUSTICE.litigeEvery; }
  }
  if (J.verdict && state.day - J.verdict.day > 90) J.verdict = null;
}
function justicePay(sum, t) { state.pendingOther += sum; J_paid(sum); addLog(`Justice : le Trésor verse ${fmt(sum)} à ${t.who}.`); }
const J_paid = sum => { const J = justiceState(); J.paid = (J.paid || 0) + sum; };
function justiceVerdict(t) {
  const J = justiceState(), full = justiceOpt('recours') === 'entiere', L = ministerOf('justice');
  J.trials.splice(J.trials.indexOf(t), 1);
  const p = clamp(t.merit + (judgeBy() === 'vie' ? 0.1 : judgeBy() === 'nommes' ? -0.05 : -0.15) - 0.04 * ((L ? L.competence || 3 : 3) - 3) - (t.leaned ? JUSTICE.lean : 0), 0.05, 0.95);
  const lost = makeRng(state.seed * 3301 + t.id * 71)() < p, sum = lost ? Math.round(t.sum * (full ? 1 : JUSTICE.half)) : 0;
  if (lost) {
    J.lost++; justicePay(sum, t); seatRel(t.seat, 3); seatRel('savoir', 2);
    if (full && t.lic) { const l = (state.licenses || []).find(x => x.id === t.lic); if (l) l.decidedDay = -1e6; } // le refus tombe : il peut redemander tout de suite
  } else { J.won++; seatRel(t.seat, -1); }
  justicePast({ kind: t.kind, who: t.who, seat: t.seat, sum: t.sum, paid: sum, text: TRIAL_FACTS[t.kind](t), how: lost ? 'l’État a perdu' : 'l’État a gagné' });
  J.verdict = { id: t.id, day: state.day, lost, sum, who: t.who, seat: t.seat, lic: !!t.lic && full, kind: t.kind, what: t.what };
  addLog(`Justice : ${lost ? `l’État perd contre ${t.who}` : `l’État gagne contre ${t.who}`}.`);
}
const trialById = id => justiceState().trials.find(t => t.id === Number(id));
const trialDone = (t, how, paid = 0) => { const J = justiceState(); J.trials.splice(J.trials.indexOf(t), 1); justicePast({ kind: t.kind, who: t.who, seat: t.seat, sum: t.sum, paid, text: TRIAL_FACTS[t.kind](t), how }); };
const TRIAL_FACTS = {
  terre: t => `À ${t.where}, le chantier (${t.what}) a pris un champ cultivé, sans indemnité. ${t.who} demande ${fmt(t.sum)}.`,
  licence: t => `Sa demande d’importer ${t.what} a été refusée. ${t.who} parle d’une perte de ${fmt(t.sum)}, et réclame cette somme.`,
  garde: t => `Le frère de ${t.who} attend son jugement depuis ${fmtP(t.months)} mois, en cellule. La famille demande ${fmt(t.sum)}.`,
};
// Les litiges que le Gouverneur tranche lui-même : deux sièges, deux façons d'avoir tort
const JUSTICE_LITIGES = [
  { seats: ['terre', 'atelier'], names: ['au cultivateur', 'au charbonnier'], text: 'Un cultivateur accuse un charbonnier d’avoir brûlé la lisière de son champ. Le charbonnier jure que le feu est venu du champ. Personne n’a rien vu, tout le monde a un avis.', then: ['Le charbonnier replante la lisière à ses frais.', 'Le champ brûlé reste à la charge de celui qui le cultive.'] },
  { seats: ['commerce', 'travail'], names: ['au commerçant', 'aux dockers'], text: 'Un commerçant a vendu à crédit à des dockers, un mois de disette. La paie est venue, pas le remboursement. Les dockers disent que les sacs étaient à moitié vides.', then: ['La dette sera prise sur la prochaine paie.', 'La dette est effacée : le commerçant pèsera mieux ses sacs.'] },
  { seats: ['capital', 'travail'], names: ['à la société', 'aux ouvriers'], text: 'Une société a renvoyé six hommes la veille de la paie. Ils réclament leur mois. Le patron dit qu’ils ne travaillaient plus depuis dix jours.', then: ['Le renvoi tient, le mois est perdu.', 'Le mois est dû, jusqu’au dernier jour.'] },
  { seats: ['terre', 'foi'], names: ['au fondateur', 'aux arrivants'], text: 'Des arrivants cultivent une friche depuis deux saisons. Un fondateur revient et montre la borne de son père. La récolte est encore sur pied.', then: ['Il reprend sa terre, après la récolte.', 'La terre reste à ceux qui l’ont travaillée.'] },
  { seats: ['commerce', 'atelier'], names: ['au marchand', 'à l’atelier'], text: 'Un marchand a payé d’avance vingt caisses d’outils. L’atelier en a livré douze, et dit que le fer est arrivé en retard. Le marchand veut son argent.', then: ['L’atelier rend la part non livrée.', 'Le marchand attendra ses huit caisses.'] },
  { seats: ['districts', 'capital'], names: ['au chef de district', 'à la société'], text: 'Un chef de district veut faire déplacer un dépôt privé, trop près du marché. La société répond qu’elle était là avant les étals.', then: ['Le dépôt recule de cent pas.', 'Le dépôt reste, les étals s’arrangeront.'] },
  { seats: ['terre', 'foi'], when: () => refugeeHerd() > 50, names: ['au cultivateur', 'à l’éleveur'], text: 'Trente bêtes d’Aarin ont passé la nuit dans un champ mûr. L’éleveur n’a plus que son troupeau, le cultivateur n’a plus de récolte. Aucun des deux n’a tort d’avoir faim.', then: ['L’éleveur donne deux bêtes pour la récolte perdue.', 'Le champ sera clos la saison prochaine, chacun garde le sien.'] },
];

// ---------- Les pièces du parapheur ----------
AFF_BYE.justice = ['La salle est pleine chaque matin. On attend de voir ce que vaut la parole de l’État.', 'Quoi que vous décidiez, cela se saura avant ce soir.', 'Je vous donne les faits, pas mon avis.', 'Le dossier est mince. Les gens, eux, attendent.', 'Un mot de vous suffit.'];
PARA_SUBJECTS.justice = 'Justice';
// Changer une loi depuis une pièce : par ordonnance, ou en la portant à la prochaine session du conseil
function lawLever(law, changes, label, text, on = true) {
  const way = lawWay(law), C = councilState();
  if (councilBlocked(law, changes) || way === 'session' && (C.next.stage === 'programme' || C.next.items.some(i => i.law === law))) return null;
  return { id: 'law:' + law, label, when: way === 'session' ? `À la session d’${C.next.label}` : 'Tout de suite, par ordonnance', on, text: `${text}${way === 'session' && C.next.items.some(i => i.from === 'gov') ? ' Ce texte remplacera celui que vous aviez déposé.' : ''}`, run: () => way === 'session' ? councilPropose(law, changes) : councilOrder(law, changes) };
}
const courtTowns = () => state.cells.filter(c => urbanCell(c) || districtSeat(c)).sort((a, b) => (b.pop || 0) * (1 - (b.court || 0)) - (a.pop || 0) * (1 - (a.court || 0)) || (b.pop || 0) - (a.pop || 0));
// Les diplômés libres, et comment en faire venir : sans eux, un tribunal ralentit toute l'administration
const freeGrads = () => Math.max(0, Math.floor(postPool('D') - ((state.labor && state.labor.total.D) || 0) + 1e-6));
const gradsText = n => { const f = freeGrads(); return f >= n ? `Il y faudra ${fmtP(n)} diplômé${n > 1 ? 's' : ''} (D) ; le pays en a ${fmtP(f)} sans poste.` : `Attention : il y faudra ${fmtP(n)} diplômé${n > 1 ? 's' : ''} (D), et le pays en a ${f ? `seulement ${fmtP(f)}` : 'zéro'} sans poste. Sans eux, toute l’administration ralentit.`; };
function gradsLever(on) {
  const shut = ['irin', 'bahari'].filter(k => !countryOpen(k)), o = shut.find(k => routeOpen(k)) || shut[0]; if (!o || immigPolicy() === 'ouverte') return null; // d'abord un pays dont le chemin est ouvert
  return { id: 'grads', label: `Ouvrir le canal ${affDe(IMMIGRATION.names[o])}`, when: 'Les premiers arrivent dans quelques mois', on, text: o === 'irin' ? 'Peu de monde, mais presque trois arrivants actifs sur dix sont des diplômés. Il faut un passage à la frontière nord.' : 'Beaucoup de manœuvres et quelques diplômés. Il faudra les loger.', run: () => { state.channels[o].open = true; updateLabor(); addLog(`L’Intérieur ouvre le canal ${affDe(IMMIGRATION.names[o])}.`); return null; } };
}
const officeAhead = type => state.projects.some(p => p.type === type && ['active', 'queued', 'planned'].includes(p.status));
Object.assign(AFFAIRS, {
  court: {
    subject: 'justice', ministry: () => justiceFounded() ? 'justice' : 'interior', sort: a => a.v >= JUSTICE.lostMonths ? 'urgent' : 'pros',
    check() {
      const J = justiceState(), M = MANDATE.find(s => s.id === 'court'); if (officeAhead('tribunal') || mandateAsks('court')) return []; // la Commission demande déjà le premier
      const late = J.delay > JUSTICE.fairMonths * 2, due = !courts().length && gameDate().getUTCFullYear() >= 1870, far = Math.round(state.cells.reduce((t, c) => t + (c.pop || 0) * (1 - (c.court || 0)), 0)), away = courts().length > 0 && far >= 400 && far > totalPopulation() * 0.2;
      if (officeAhead('peace')) return [];
      return late || due || away ? [{ prio: 58, v: Math.round(J.delay), d: { d: fmtP(J.delay), p: fmtP(J.pending), f: fmtP(far), far: !late && away, m: `${mandateDue(M) < state.day ? 'depuis' : 'avant'} ${mandateWhen(M)}` } }] : [];
    },
    title: a => !courts().length ? 'Il faut un tribunal' : a.d.far ? 'Trop loin du juge' : 'Les affaires s’empilent',
    openOf: (a, i) => (a.d.far ? ['environ {f} personnes vivent trop loin d’un juge pour en voir un.', 'dans les hameaux, on règle les querelles à coups de bâton. {f} personnes n’ont pas de juge à portée.', 'la loi s’arrête là où s’arrête la route du tribunal : {f} personnes sont au-delà.'] : a.v < 2 ? ['nous n’avons toujours pas de tribunal, et la Commission en attend un {m}.', 'le préfet juge encore entre deux tournées. La Commission veut des juges {m}.', 'un pays qui a des lois et pas de tribunal n’a que du papier. La Commission en demande un {m}.'] : AFFAIRS.court.open)[i % 3],
    open: ['une affaire portée aujourd’hui sera jugée dans {d} mois. {p} dossiers attendent.', '{p} dossiers dorment au greffe. Il faut {d} mois pour voir un juge.', 'les gens ne viennent plus se plaindre : il faut {d} mois pour être entendu.'],
    cause() {
      const C = courts(), need = OFFICE_TYPES.tribunal.staff.D * C.length + (justiceFounded() ? MINISTRY_OPEX.justice.staff.D : 0);
      if (!C.length) return 'Sans tribunal, le préfet tranche ce qu’il peut, près de la préfecture. Le pays a grandi, ses journées non.';
      return (state.labor && state.labor.fill.D < 0.95 ? `Il manque des diplômés : le ministère en demande ${fmtP(need)}, et le pays n’en a pas assez. ` : `${C.length > 1 ? `Nos ${fmtP(C.length)} tribunaux jugent` : 'Notre tribunal juge'} ${fmtP(courtCapacity())} affaires par mois ; il en arrive ${fmtP(justiceState().brought || 0)}. `) + (justiceFounded() && justiceOpt('acces') === 'capitale' ? 'La loi n’ouvre de tribunal qu’à la capitale.' : '');
    },
    worse: true,
    after: () => [['Cette année', 'le privé ouvre moins d’entreprises : un contrat ne se défend plus'], ['Ensuite', 'le mécontentement monte dans tous les groupes'], ['Devant la commission', 'des droits écrits, mais pas appliqués']],
    options() {
      const b = budgetShare('justice') < 0.95 && justiceFounded(), far = state.cells.filter(c => (c.pop || 0) >= JUSTICE.peace.minPop).sort((x, y) => y.pop * (1.2 - (y.court || 0)) - x.pop * (1.2 - (x.court || 0))), n = clamp(Math.ceil(Math.max(0, (justiceState().brought || 0) - courtCapacity() - peaceCapacity()) / JUSTICE.peace.cases), 1, 3);
      return [affBuild('tribunal', 1, { near: courtTowns(), on: !courts().length, text: courts().length ? `Environ ${fmtP(JUSTICE.casesMonth)} affaires de plus par mois. ${gradsText(1)}` : `Il juge à la place du préfet. ${gradsText(1)}` }),
        courts().length > 0 && !founded('justice') && affBuild('hqJustice', 1, { on: true, text: `Il fonde le ministère de la Justice et ouvre deux lois : la justice, les peines. ${gradsText(1)}` }),
        affBuild('peace', n, { near: far, on: true, text: `Les petites affaires jugées sur place, jusqu’à ${fmtP(JUSTICE.peace.zeroKm)} km. Il y faut un technicien (T) par lieu, pas de diplômé.` }),
        justiceFounded() && justiceOpt('acces') !== 'paix' && lawLever('justice', { 'justice.acces': 'paix' }, 'Permettre des justices de paix', 'La loi ouvre un tribunal par district et, dans les villages, des juges sans diplôme pour les petites affaires.'),
        freeGrads() < 1 && gradsLever(!courts().length),
        b && { id: 'budget', label: 'Budget complet : Justice', when: 'Tout de suite', month: opexNeed('justice') * (1 - budgetShare('justice')), on: true, text: `Financée à ${fmtP(funded('justice') * 100)} % aujourd’hui.`, run: () => { setBudgetFull('justice'); computeCoverage(); return null; } }];
    },
  },
  courtDesk: {
    subject: 'justice', ministry: 'interior', sort: () => 'pros',
    check() { return courts().length && !founded('justice') && !officeAhead('hqJustice') ? [{ prio: 49, v: courts().length, d: { n: fmtP(justiceState().judged || 0) } }] : []; },
    title: () => 'Un ministère pour la justice',
    open: ['notre tribunal juge, et c’est encore ma police qui le nourrit. Un juge ne devrait pas dépendre de celui qui arrête.', 'le tribunal est ouvert, et aucune loi ne dit qui y siège.', 'je tiens la police et le greffe. C’est trop pour un seul homme.'],
    cause: () => 'Le tribunal juge sans ministère. Mais sans lui, il n’y a ni loi sur la justice, ni loi pénale, ni prison, ni tribunal dans les districts.',
    after: () => [['D’ici là', 'vous jugez au nom de tous, et peu de gens s’y fient']],
    options: () => [affBuild('hqJustice', 1, { on: true, text: `Il fonde le ministère de la Justice et ouvre deux lois : la justice, les peines. ${gradsText(1)}` }), freeGrads() < 1 && gradsLever(false)],
  },
  jail: {
    subject: 'justice', ministry: 'justice', sort: () => 'pros',
    check() { const J = justiceState(); return justiceFounded() && !officeAhead('prison') && !officeAhead('arrest') && (!prisons().length || J.crowd > 1.2) && ((justiceOpt('peines') === 'prison' && (J.guilty || 0) >= 1) || J.crowd > 1.2) ? [{ prio: 54, v: Math.round(J.held), d: { h: fmtP(J.held), c: fmtP(heldRoom()) } }] : []; },
    title: () => prisons().length || justiceOpt('peines') !== 'prison' ? 'Trop de monde en cellule' : 'Des peines sans prison',
    openOf: a => justiceOpt('peines') === 'prison' && !prisons().length ? 'la loi parle de prison, et nous n’en avons pas. Les condamnés paient une amende et rentrent chez eux.' : `${a.d.h} personnes attendent leur jugement, pour ${a.d.c} places en cellule.`,
    open: [''],
    cause: () => 'Les postes de police n’ont que quelques cellules, faites pour une nuit.',
    after: () => [['Chaque mois', 'une loi qui fait moins peur, ou des cellules pleines à craquer']],
    options: () => [affBuild('arrest', 1, { near: courtTowns().filter(c => !arrestIn(districtOf(c))), on: justiceState().held > heldRoom(), text: `${fmtP(JUSTICE.arrestPlaces)} places pour ceux qui attendent leur jugement, une maison par district.` }), affBuild('prison', 1, { near: courtTowns(), on: justiceOpt('peines') === 'prison', text: `${fmtP(JUSTICE.prisonPlaces)} places de plus pour les condamnés.` })],
  },
  crime: {
    subject: 'justice', ministry: 'interior', sort: a => a.v >= 40 ? 'urgent' : 'pros',
    check() { const J = justiceState(); return J.crime > 2 && !officeAhead('police') ? [{ prio: 57, v: Math.round(J.crime * 10), d: { n: fmtP(Math.max(1, J.crimes)), r: fmtP(J.crime * 12) } }] : []; },
    title: () => 'Les vols et les coups se multiplient',
    open: ['environ {n} crimes ce mois-ci. À ce rythme, {r} par an pour mille habitants.', 'on ferme les portes à clé, maintenant. {n} crimes en un mois.', 'mes brigadiers courent d’une plainte à l’autre : {n} crimes ce mois-ci.'],
    cause() { const u = unemploymentRate() * JUSTICE.crime.unemployment, h = (1 - (state.hh ? state.hh.coverage : 1)) * JUSTICE.crime.hunger; return h > u && h > 0.2 ? 'On vole d’abord pour manger.' : u > 0.2 ? 'Trop d’hommes sans travail, et trop de temps devant eux.' : 'Des lieux entiers n’ont ni police ni juge à proximité.'; },
    worse: true,
    after: () => [['Ce trimestre', 'le mécontentement monte'], ['Ensuite', 'des affaires de plus chez des juges déjà débordés']],
    options() { return [affBuild('police', 1, { near: state.cells.filter(c => isLandCell(c) && c.pop > 30).sort((a, b) => b.pop * (1 - b.coverage) - a.pop * (1 - a.coverage)), on: true, text: 'Là où l’on est le plus loin d’un poste. Près d’un poste, les crimes tombent de moitié.' })]; },
  },
  trial: {
    subject: 'justice', ministry: 'justice', sort: () => 'justice',
    check: () => justiceState().trials.filter(t => !t.answer).map(t => ({ key: 'trial:' + t.id, prio: 76, v: t.sum, d: {} })),
    title: a => { const t = trialById(a.key.split(':')[1]); return t ? `${t.who} contre l’État` : 'Un procès contre l’État'; },
    openOf: a => { const t = trialById(a.key.split(':')[1]); return t ? (t.court ? `l’État est attendu au tribunal le ${shortDate(t.hearing)}.` : 'on vous demande justice contre l’un de vos propres ministères.') : 'l’affaire est close.'; },
    open: ['', '', ''],
    cause: a => { const t = trialById(a.key.split(':')[1]); return t ? TRIAL_FACTS[t.kind](t) : ''; },
    after: a => { const t = trialById(a.key.split(':')[1]); return !t ? [] : t.court ? [['Sans réponse', 'nous nous défendrons à l’audience'], ['Si nous perdons', `${fmt(Math.round(t.sum * (justiceOpt('recours') === 'entiere' ? 1 : JUSTICE.half)))} à payer`]] : [['Sans réponse', `le siège ${COUNCIL_SEATS[t.seat].of} s’en souviendra`]]; },
    options(a) {
      const t = trialById(a.key.split(':')[1]), S = t && COUNCIL_SEATS[t.seat]; if (!t) return [];
      const settle = Math.round(t.sum * JUSTICE.settle);
      if (!t.court) return [
        { id: 'grant', x: 'a', label: `Donner raison à ${t.who}`, when: 'Tout de suite', cost: t.sum, on: false, text: `Le Trésor paie. Le siège ${S.of} vous en sait gré.`, run: () => { justicePay(t.sum, t); seatRel(t.seat, 4); trialDone(t, 'vous lui avez donné raison', t.sum); return null; } },
        { id: 'reject', x: 'a', label: 'Rejeter la plainte', when: 'Tout de suite', on: false, text: `Rien à payer. Le siège ${S.of} y verra un État juge et partie.`, run: () => { seatRel(t.seat, -4); trialDone(t, 'plainte rejetée'); return null; } }];
      return [
        { id: 'settle', x: 'a', label: 'Transiger avant l’audience', when: 'Tout de suite', cost: settle, on: false, text: `Un peu plus de la moitié, et l’affaire s’arrête là. Le siège ${S.of} apprécie.`, run: () => { justicePay(settle, t); seatRel(t.seat, 3); trialDone(t, 'réglée avant l’audience', settle); return null; } },
        { id: 'defend', x: 'a', label: 'Se défendre', when: `Jugement le ${shortDate(t.hearing)}`, on: true, text: t.merit >= 0.7 ? 'Le dossier est contre nous.' : t.merit >= 0.5 ? 'Le dossier peut tomber d’un côté comme de l’autre.' : 'Le dossier est plutôt pour nous.', run: () => { t.answer = 'defend'; return null; } },
        judgeBy() === 'nommes' && { id: 'lean', x: 'a', label: 'Parler au juge avant l’audience', when: `Jugement le ${shortDate(t.hearing)}`, on: false, text: 'Vos chances montent nettement. Mais quatre fois sur dix, cela se sait : le Commerce, le Capital et le Savoir ne l’oublieront pas, et la confiance dans les juges tombe pour un an.',
          run: () => { t.answer = 'lean'; t.leaned = true; if (makeRng(state.seed * 733 + t.id * 19)() < JUSTICE.leak) { justiceState().scandal = state.day; for (const s of ['commerce', 'capital', 'savoir']) seatRel(s, -8); addLog('Justice : on apprend que le Gouverneur a parlé au juge avant une audience. La confiance dans les tribunaux tombe.'); pushEvent('scandal:' + t.id, 1, 'On sait que vous avez parlé au juge : la confiance dans les tribunaux tombe pour un an.', goTo('justice')); } return null; } }];
    },
  },
  verdict: {
    subject: 'justice', ministry: 'justice', sort: () => 'justice',
    check() { const V = justiceState().verdict; return V ? [{ key: 'verdict:' + V.id, prio: 60, v: V.sum, d: {} }] : []; },
    title: () => { const V = justiceState().verdict; return !V ? 'Le jugement est rendu' : V.lost ? `L’État perd contre ${V.who}` : `L’État gagne contre ${V.who}`; },
    openOf: () => { const V = justiceState().verdict; return !V ? 'le jugement est rendu.' : V.lost ? 'le juge nous a donné tort.' : 'le juge nous a donné raison.'; },
    open: ['', '', ''],
    cause: () => { const V = justiceState().verdict; return !V ? '' : V.lost ? `Le Trésor a versé ${fmt(V.sum)}.${V.lic ? ' Le refus de licence tombe : la demande peut être refaite tout de suite.' : ''} Dans la rue, on répète qu’un homme a gagné contre l’État.` : `${V.who} repart sans rien. Le siège ${COUNCIL_SEATS[V.seat].of} trouve que l’État gagne bien souvent.`; },
    none: 'Rien à décider : le jugement est rendu, et l’État s’y tient.',
    after: () => [], options: () => [],
  },
  litige: {
    subject: 'justice', ministry: 'interior', sort: () => 'justice',
    check() { const L = justiceState().litige; return L ? [{ key: 'litige:' + L.id, prio: 50, v: 0, d: {} }] : []; },
    title: () => { const L = justiceState().litige, X = L && JUSTICE_LITIGES[L.i]; return X ? `Un litige à trancher : ${COUNCIL_SEATS[X.seats[0]].name} et ${COUNCIL_SEATS[X.seats[1]].name}` : 'Un litige à trancher'; },
    openOf: () => courts().length ? 'la loi fait de vous le juge : le tribunal vous transmet cette affaire.' : 'le préfet ne veut pas trancher seul.',
    open: ['', '', ''],
    cause: () => { const L = justiceState().litige; return L ? JUSTICE_LITIGES[L.i].text : ''; },
    after: () => [['Sans réponse', 'le préfet tranchera à votre place']],
    options() {
      const J = justiceState(), L = J.litige, X = L && JUSTICE_LITIGES[L.i]; if (!X) return [];
      return [0, 1].map(k => ({ id: 'side' + k, x: 'a', label: `Donner raison ${X.names[k]}`, when: 'Tout de suite', on: false, text: `${X.then[k]} Le siège ${COUNCIL_SEATS[X.seats[k]].of} vous en sait gré, celui ${COUNCIL_SEATS[X.seats[1 - k]].of} non.`,
        run: () => { seatRel(X.seats[k], 3); seatRel(X.seats[1 - k], -3); justicePast({ kind: 'litige', who: X.seats.map(s => COUNCIL_SEATS[s].name).join(' et '), sum: 0, paid: 0, text: X.text, how: `vous avez donné raison ${X.names[k]}` }); J.litige = null; J.nextLitige = state.day + JUSTICE.litigeEvery; addLog(`Justice : le Gouverneur donne raison ${X.names[k]}.`); return null; } }));
    },
  },
});
// Partie antérieure (SAVE_VERSION 80) : la justice part du jour du chargement ; dès 1870, la commission laisse trois ans (repris par migrateMandate)
function migrateJustice() {
  state.justice = null;
  const J = justiceState(), y = gameDate().getUTCFullYear();
  if (y >= 1870) J.dueYear = y + 3;
  computeCoverage();
  addLog(`Justice : ${courts().length ? '' : 'le préfet juge encore les affaires du pays. '}Un tribunal peut se bâtir à la capitale. La Commission en attend un pour la fin de ${J.dueYear || 1871}.`);
}

// ================= Les deux inspections : la générale (corruption des ministères), et celle du travail (un bureau par district) =================
// La générale siège à la préfecture. La corruption (state.inspect.graft, de 0 à 0,3) vient avec la taille du pays et la méfiance d'un ministre ; elle mange
// son efficacité. Personne ne la voit tant que l'inspection ne passe pas. La loi sur le travail ne vaut que dans un district
// qui a son bureau du travail, à hauteur des employeurs qu'il a le temps de visiter (state.inspect.by, par district ; `applied`, la moyenne du pays pondérée par les emplois).
const inspectState = () => state.inspect || (state.inspect = { graft: {}, known: {}, seen: {}, applied: 0, by: {}, cases: [], nextCase: 0, no: 1, report: null, recovered: 0 });
const inspectors = () => state.offices.find(o => o.type === 'inspection');
const civil = k => chosenOption('interior', k) || FOUNDING_CHOICES.interior[k].default, labour = k => chosenOption('economy', k) || FOUNDING_CHOICES.economy[k].default;
const graftOf = id => (state.inspect && state.inspect.graft[deskOf(id)]) || 0;
const graftKeep = id => 1 - graftOf(id);
const examFactor = () => civil('recrutement') === 'concours' ? 1 + INSPECT.examGain : 1;
const civilPay = () => INSPECT.payCost[civil('paie')] + (civil('recrutement') === 'concours' ? INSPECT.examCost : 0);
const labourApplied = () => state.inspect ? state.inspect.applied || 0 : 0;
const minWageRise = () => state && state.foundings && labour('contrat') === 'minimum' ? INSPECT.minWage * labourApplied() : 0;
const labourBy = d => (d && state.inspect && (state.inspect.by || {})[d.id]) || 0, labourAt = o => labourBy(districtOf(cellAt(o.x, o.y)));
const dayLoss = f => { const s = INSPECT.slow[labour('duree')]; return s ? s * labourAt(f) : 0; };
const labourLaw = () => labour('contrat') !== 'libre' || labour('duree') !== 'aucune';
const inspectGrief = () => (civil('paie') === 'basse' ? 2 : 0) - labourApplied() * ((INSPECT.relief[labour('contrat')] || 0) + (INSPECT.relief[labour('duree')] || 0));
const inspectedMinistries = () => Object.keys(MINISTRY_OPEX).filter(id => founded(id) && opexNeed(id) > 0);
const inspectVisits = () => inspectors() ? INSPECT.visits * justiceWork(['D', 'T']) : 0;
// Le bureau du travail d'un district, et tous ceux qui y emploient quelqu'un
const labourOffice = d => state.offices.find(o => o.type === 'labour' && o.dist === d.id);
const labourVisits = d => labourOffice(d) ? INSPECT.labour.visits * justiceWork(['T', 'Q']) : 0;
function employersOf(d) {
  const inside = o => !!o && districtOf(cellAt(o.x, o.y)) === d, n = { sites: 0, chantiers: 0, ateliers: 0, commerçants: 0, transports: 0 };
  for (const f of state.facilities) if (!f.ruin && inside(f)) n.sites++;
  for (const p of state.projects) if (p.status === 'active' && p.type !== 'road' && inside(p)) n.chantiers++;
  for (const a of state.ateliers || []) if (inside(depotById(a.depotId))) n.ateliers++;
  for (const x of state.merchants || []) if (inside((state.markets || {})[x.market])) n.commerçants++;
  for (const P of allPorts()) if (inside(depotById(P.depotId))) n.transports++;
  for (const k of state.cartParks || []) if (inside(depotById(k.depotId))) n.transports++;
  return { n, all: Object.values(n).reduce((t, v) => t + v, 0), need: (n.sites + n.chantiers + n.ateliers + n.transports) * INSPECT.labour.year + n.commerçants * INSPECT.labour.merchant };
}
function labourToggle(id, open) {
  const d = districtById(Number(id)) || districtById(id);
  if (!d) return 'Ce district n’existe plus.';
  if (!open) { state.offices = state.offices.filter(o => !(o.type === 'labour' && o.dist === d.id)); }
  else {
    if (!justiceFounded()) return justiceWant();
    if (labourOffice(d)) return 'Ce district a déjà son inspection du travail.';
    state.offices.push({ type: 'labour', dist: d.id, x: d.x, y: d.y });
  }
  updateLabor(); computeCoverage();
  addLog(`Justice : l’inspection du travail ${open ? 'ouvre' : 'ferme'} dans ${districtLabel(d)}.`);
  return null;
}
function inspectOffice(open) {
  if (!open) { state.offices = state.offices.filter(o => o.type !== 'inspection'); }
  else {
    if (!justiceFounded()) return justiceWant();
    if (inspectors()) return 'L’inspection générale existe déjà.';
    const at = state.offices.find(o => o.type === 'prefecture') || homeCell();
    state.offices.push({ type: 'inspection', x: at.x, y: at.y });
  }
  updateLabor(); computeCoverage();
  addLog(open ? 'Justice : l’inspection générale ouvre à la préfecture.' : 'Justice : l’inspection générale ferme.');
  return null;
}
// Un ministre ferme les yeux plus ou moins : tiré de son nom, il change avec lui (0,6 à 1,5)
const ministerLax = id => { const L = ministerOf(id), n = L ? [...L.name].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 1e6, 7) : 0; return L ? 0.6 + 0.9 * makeRng(n)() : 1; };
function graftTarget(id) {
  const G = INSPECT.graft, I = inspectState(), size = clamp((totalPopulation() - G.from) / 1000 * G.per1000, 0, G.sizeMax), pub = civil('controle') === 'public' && inspectors() ? INSPECT.open : 0;
  const base = Math.max(0, size + INSPECT.recruit[civil('recrutement')] + INSPECT.pay[civil('paie')] + pub), loyal = clamp(1 + (G.loyal - loyaltyOf(id)) / G.loyal, 0.6, 2);
  return Math.min(G.max, base * loyal * ministerLax(id) * (state.day - (I.seen[id] ?? -1e9) < INSPECT.fresh ? INSPECT.deter : 1));
}
function inspectMonth() {
  const I = inspectState(), ids = inspectedMinistries(), v = civil('controle') !== 'aucun' ? inspectVisits() : 0;
  for (const id of ids) { const g = I.graft[id] || 0, t = graftTarget(id); I.graft[id] = t > g ? Math.min(t, g + INSPECT.graft.step) : Math.max(t, g - INSPECT.graft.step / 2); }
  // Les ministères : celui qu'on n'a pas vu depuis le plus longtemps d'abord
  let n = I.left = (I.left || 0) + v;
  for (const id of ids.filter(id => state.day - (I.seen[id] ?? -1e9) >= INSPECT.revisit).sort((a, b) => (I.seen[a] ?? -1) - (I.seen[b] ?? -1))) {
    if (n < 1) break;
    n--; I.seen[id] = state.day; I.known[id] = { day: state.day, v: I.graft[id] };
    if (I.graft[id] < INSPECT.graft.case) continue;
    if (state.day >= I.nextCase && !I.cases.some(c => c.id === id)) { I.cases.push({ no: I.no++, id, day: state.day, v: I.graft[id] }); I.nextCase = state.day + INSPECT.caseEvery; }
    else I.graft[id] *= 0.7; // une petite affaire, réglée sur place
  }
  I.left = Math.min(n, 2);
  I.cases = I.cases.filter(c => state.day - c.day < 180);
  // Les employeurs, district par district
  const D = state.districts || []; I.by = I.by || {};
  state.offices = state.offices.filter(o => o.type !== 'labour' || D.some(d => d.id === o.dist)); // un district disparu ferme son bureau
  for (const k in I.by) if (!D.some(d => String(d.id) === k)) delete I.by[k];
  let held = 0; const jobs = state.cells.reduce((t, c) => t + (c.jobs || 0), 0);
  for (const d of D) {
    const need = employersOf(d).need / 12, goal = labourOffice(d) ? need > 0 ? Math.min(1, labourVisits(d) / need) : 1 : 0, now = I.by[d.id] || 0;
    I.by[d.id] = goal > now ? Math.min(goal, now + 0.1) : Math.max(goal, now - 0.1);
    held += I.by[d.id] * districtCells(d).reduce((t, c) => t + (c.jobs || 0), 0);
  }
  I.applied = jobs > 0 ? Math.min(1, held / jobs) : 0;
  applyWages();
  // Contrat écrit : un mois de salaire à chaque ouvrier renvoyé par une société
  const owed = labour('contrat') !== 'libre'; let paid = 0;
  for (const x of state.firms || []) {
    const f = !x.closed && x.facilityId ? facilityById(x.facilityId) : null, now = f && !f.ruin ? (f.wanted.N || 0) + (f.wanted.Q || 0) : 0, off = Math.max(0, (x.crewSeen || 0) - now);
    x.crewSeen = now;
    const due = owed && f && off > 0 ? labourAt(f) : 0;
    if (off > 0 && due > 0 && x.cash > 0) { const c = Math.min(x.cash, off * WAGES.N * due); x.cash -= c; toHH('profits', c, 'compensation'); paid += c; }
  }
  I.severance = paid;
  if (gameDate().getUTCMonth() === 0 && inspectors()) I.report = { day: state.day, year: gameDate().getUTCFullYear() - 1, rows: ids.filter(id => I.known[id]).map(id => [id, I.known[id].v]), applied: I.applied };
  if (I.report && state.day - I.report.day > 60) I.report = null;
}
const graftWord = v => v < 0.02 ? 'rien de sérieux' : v < 0.06 ? 'des petits arrangements' : v < 0.12 ? 'une habitude' : 'un système';
const GRAFT_FACTS = {
  finance: 'Des percepteurs gardent pour eux une part de l’impôt, et rendent des registres sans rature.', works: 'Des chefs de chantier font payer des journées que personne n’a faites.', interior: 'À la préfecture, un papier signé plus vite a son prix, et tout le monde le connaît.',
  commerce: 'Des commis vendent une place dans la file des licences.', health: 'Du savon et des remèdes sortent par la porte de derrière.', defense: 'Au port, des douaniers ferment les yeux contre quelques pièces.', transport: 'Des agents louent le matériel du service, le soir, pour leur compte.',
  justice: 'Au greffe, un dossier remonte la pile contre un cadeau.', economy: 'Des places en formation ont été vendues.', foreign: 'Des frais de voyage ont été payés pour des voyages que personne n’a faits.',
};
function newMinister(id) {
  const P = state.people, old = P.ministers[id]; state.nextId++;
  P.ministers[id] = makeLeader(true); state.loyalty[id] = LOYALTY.rest; if (state.trustWhy) delete state.trustWhy[id];
  journalOfficiel(id, P.ministers[id].name, 'Nomination du ministre', `${P.ministers[id].name} (compétence ${fmt(P.ministers[id].competence)}/5)`);
  addLog(`Gouvernement : ${P.ministers[id].name} remplace ${old ? old.name : 'le ministre'} au ministère ${duMinistere(id)}.`);
}
const caseOf = a => inspectState().cases.find(c => c.no === Number(a.key.split(':')[1]));
Object.assign(AFFAIRS, {
  rumour: {
    subject: 'justice', ministry: 'justice', sort: () => 'pros',
    check() {
      if (!justiceFounded()) return [];
      const ids = inspectedMinistries(), g = ids.reduce((t, id) => t + graftOf(id), 0) / Math.max(1, ids.length);
      return g > 0.03 && (!inspectors() || civil('controle') === 'aucun') ? [{ prio: 53, v: Math.round(g * 100), d: {} }] : [];
    },
    title: () => inspectors() ? 'Personne ne contrôle les ministères' : 'Il nous faut des inspecteurs',
    openOf: (a, i) => inspectors() ? 'nos inspecteurs n’ont pas le droit d’entrer dans les ministères.' : AFFAIRS.rumour.open[i % 3],
    open: ['on raconte au marché qu’un papier de l’État a deux prix : celui du tarif, et l’autre.', 'des bruits courent sur nos ministères. Je ne peux ni les confirmer, ni les faire taire.', 'l’État travaille moins bien qu’il ne coûte. Je voudrais savoir où cela se perd.'],
    cause: () => inspectors() ? 'La loi sur la fonction publique ne le prévoit pas.' : 'Un petit pays se surveille tout seul. Le nôtre ne tient plus dans une rue.',
    after: () => [['Chaque mois', 'une part du travail des ministères se perd, sans qu’on sache où'], ['À la longue', 'l’impôt rentre moins, et les chantiers traînent']],
    options: () => [!inspectors() && { id: 'open', label: 'Ouvrir l’inspection générale', when: 'Tout de suite, à la préfecture', month: OFFICE_TYPES.inspection.opexMonth, on: true, text: `Quatre ministères visités par mois. ${gradsText(1)} Il faut aussi un technicien (T).`, run: () => inspectOffice(true) },
      civil('controle') === 'aucun' && lawLever('fonction', { 'interior.controle': 'inspection' }, 'La laisser entrer dans les ministères', 'Sans ce changement de la loi sur la fonction publique, elle ne peut rien contrôler.'), !inspectors() && freeGrads() < 1 && gradsLever(false)],
  },
  labour: {
    subject: 'jobs', ministry: 'justice', with: 'economy', sort: () => 'pros',
    check() { const L = justiceFounded() && labourLaw() ? (state.districts || []).filter(d => !labourOffice(d) && employersOf(d).all >= 3) : []; return L.length ? [{ prio: 51, v: L.length, d: { n: fmtP(L.length), e: fmtP(L.reduce((t, d) => t + employersOf(d).all, 0)) } }] : []; },
    title: () => 'Une loi sur le travail, et personne pour la faire tenir',
    open: ['{e} employeurs n’ont jamais vu un inspecteur.', 'la loi sur le travail est affichée partout, et suivie nulle part. {e} employeurs attendent leur première visite.', 'un contremaître m’a demandé si la loi était sérieuse. {e} employeurs se posent la question.'],
    cause: () => 'Chaque district a besoin de son bureau : un inspecteur ne peut pas être partout.',
    worse: true,
    after: () => [['Chaque mois', 'la loi reste un papier dans ces districts'], ['Au Conseil', 'le siège du Travail demandera à quoi elle a servi']],
    options: () => (state.districts || []).filter(d => !labourOffice(d)).map(d => ({ d, e: employersOf(d) })).filter(x => x.e.all > 0).sort((a, b) => b.e.all - a.e.all).slice(0, 4).map((x, i) => ({ id: 'lab:' + x.d.id, label: `Un bureau dans ${districtLabel(x.d)}`, when: 'Tout de suite', month: OFFICE_TYPES.labour.opexMonth, on: i === 0, text: `${fmtP(x.e.all)} employeurs à visiter. Il y faut un technicien (T) et un ouvrier qualifié (Q).`, run: () => labourToggle(x.d.id, true) })),
  },
  graft: {
    subject: 'justice', ministry: 'justice', sort: () => 'justice',
    check: () => inspectState().cases.map(c => ({ key: 'graft:' + c.no, prio: 74, v: Math.round(c.v * 100), d: {} })),
    title: a => { const c = caseOf(a); return c ? `Ce que l’inspection a trouvé : ${bureauName(c.id)}` : 'Une affaire close'; },
    openOf: (a, i) => { const c = caseOf(a); return c ? [`mes inspecteurs sortent du ministère ${duMinistere(c.id)}, et ils n’en sortent pas contents.`, `nous avons ouvert les registres du ministère ${duMinistere(c.id)}. Il fallait bien que quelqu’un le fasse.`, `le ministère ${duMinistere(c.id)} n’aimera pas cette lettre.`][i % 3] : 'l’affaire est close.'; },
    open: ['', '', ''],
    cause: a => { const c = caseOf(a); return c ? `${GRAFT_FACTS[c.id] || 'Des agents se servent avant de servir.'} C’est ${graftWord(c.v)} : environ ${fmtP(c.v * 100)} % du travail de ce ministère se perd.` : ''; },
    after: () => [['Sans suite', 'cela continue, et cela s’apprend'], ['Ailleurs', 'les autres ministères regardent ce que vous faites']],
    options(a) {
      const c = caseOf(a), I = inspectState(); if (!c) return [];
      const end = k => { I.graft[c.id] = (I.graft[c.id] || 0) * k; I.cases.splice(I.cases.indexOf(c), 1); };
      return [
        { id: 'fire', x: 'a', label: 'Renvoyer les fautifs', when: 'Tout de suite', on: true, text: 'Le plus gros s’arrête. Le ministre perd ses gens, et vous en veut.', run: () => { end(0.3); changeLoyalty(c.id, -8, 'vous avez renvoyé ses gens'); return null; } },
        { id: 'judge', x: 'a', label: 'Les envoyer au tribunal', when: 'Tout de suite', on: false, text: 'Presque tout s’arrête, et cela se voit : le Savoir et le Travail approuvent. Le ministre s’en souviendra. Quelques affaires de plus pour les juges.', run: () => { end(0.1); changeLoyalty(c.id, -14, 'ses gens sont passés au tribunal'); const J = justiceState(); J.pending += 4; J.pendingCrime += 4; seatRel('savoir', 3); seatRel('travail', 2); return null; } },
        c.v >= INSPECT.graft.big && { id: 'minister', x: 'a', label: 'Remplacer le ministre', when: 'Tout de suite', on: false, text: 'À ce point, il savait. Un nouveau ministre arrive, avec sa propre compétence, bonne ou mauvaise.', run: () => { end(0.2); newMinister(c.id); return null; } },
        civil('controle') !== 'public' && { id: 'hush', x: 'a', label: 'Étouffer l’affaire', when: 'Tout de suite', on: false, text: 'Rien ne change, le ministre vous remercie. Une fois sur trois, cela se sait : le Savoir, le Commerce et le Travail s’en souviendront.',
          run: () => { end(1); changeLoyalty(c.id, 5, 'vous avez étouffé une affaire'); if (makeRng(state.seed * 577 + c.no * 37)() < INSPECT.leak) { for (const s of ['savoir', 'commerce', 'travail']) seatRel(s, -7); addLog(`Justice : on apprend qu’une affaire au ministère ${duMinistere(c.id)} a été étouffée.`); pushEvent('hush:' + c.no, 1, `On sait que l’affaire du ministère ${duMinistere(c.id)} a été étouffée.`, goTo('justice')); } return null; } }];
    },
  },
  inspection: {
    subject: 'justice', ministry: 'justice', sort: () => 'justice',
    check() { const R = inspectState().report; return R && (R.rows.length || labourLaw()) ? [{ key: 'inspection:' + R.year, prio: 40, v: 0, d: {} }] : []; },
    title: () => `L’année de l’inspection générale${inspectState().report ? ', ' + inspectState().report.year : ''}`,
    openOf: () => { const R = inspectState().report, W = R ? R.rows.slice().sort((a, b) => b[1] - a[1]) : [], w = W[0]; return !w ? 'nous n’avons visité aucun ministère cette année.' : w[1] < 0.02 ? `nous avons visité ${fmtP(W.length)} ministère${W.length > 1 ? 's' : ''}. Rien de sérieux nulle part.` : `nous avons visité ${fmtP(W.length)} ministère${W.length > 1 ? 's' : ''}. Le plus atteint : ${bureauName(w[0])}, où ${fmtP(w[1] * 100)} % du travail se perdait à notre passage.`; },
    open: ['', '', ''],
    cause: () => { const R = inspectState().report; return !R || !labourLaw() ? '' : `La loi sur le travail couvre ${fmtP(R.applied * 100)} % des emplois du pays.${R.applied < 0.5 ? ' Des districts entiers n’ont pas d’inspection du travail, ou pas assez de monde.' : ''}`; },
    none: 'Un compte rendu : rien à décider.',
    after: () => [], options: () => [],
  },
});
// Partie antérieure (SAVE_VERSION 82) : l'inspection se sépare ; un pays qui en avait une garde la loi sur le travail tenue à la capitale
function migrateTwoCourts() {
  const I = inspectState(), d = (state.districts || [])[0];
  I.by = {}; delete I.focus;
  if (inspectors() && I.applied > 0 && d) { state.offices.push({ type: 'labour', dist: d.id, x: d.x, y: d.y }); I.by[d.id] = I.applied; }
  computeCoverage();
  addLog('Justice : la loi peut maintenant ouvrir des justices de paix dans les villages, et chaque district peut avoir son inspection du travail. L’inspection générale garde les ministères.');
}
function migrateInspection() { state.inspect = null; inspectState(); addLog('Justice : une inspection générale pourra ouvrir à la préfecture, une fois le tribunal bâti. Deux lois de plus au Conseil : la fonction publique et le travail.'); }
