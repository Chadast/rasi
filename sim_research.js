'use strict';
// Rasi – recherche : améliorations, programmes, équipes, rythmes, essais, adoption par les sites.


// ---------- Recherche (phase 5) ----------
const R_ = () => state.research = state.research || { techs: {}, programs: [], learn: {} };
const techState = k => R_().techs[k] = R_().techs[k] || { points: 0, done: false };
// Lot BV4-6 : une recherche compte pour au point si une recherche d'un palier plus haut du même arbre l'est déjà (une lecture, rien d'écrit
// dans la partie : une partie antérieure où seul le palier haut est acquis garde les paliers du dessous)
const TECHS_OF_TREE = {};
for (const k in TECHS) if (TECHS[k].tree) (TECHS_OF_TREE[TECHS[k].tree] = TECHS_OF_TREE[TECHS[k].tree] || []).push(k);
const higherDoneTech = k => { const T = TECHS[k]; return T.tree ? (TECHS_OF_TREE[T.tree] || []).find(j => TECHS[j].stage > T.stage && (R_().techs[j] || {}).done) || null : null; };
const techDone = k => !!techState(k).done || !!higherDoneTech(k);
const techDoneDay = k => techState(k).doneDay ?? (higherDoneTech(k) ? techState(higherDoneTech(k)).doneDay : undefined) ?? state.day;
// Lot R7 : une amélioration est disponible quand ses prérequis sont au point, que le stade d'avant de son arbre est franchi
// (toutes les améliorations de ce stade au point), que les liens bloquants de son arbre sont ouverts et que sa condition propre tient
const techsOfStage = (tree, level) => (TECHS_OF_TREE[tree] || []).filter(j => TECHS[j].stage === level);
const stageDone = (tree, level) => techsOfStage(tree, level).every(techDone); // un stade sans amélioration compte pour franchi
const STAGE_BEFORE = {};
const stageBefore = k => k in STAGE_BEFORE ? STAGE_BEFORE[k] : (STAGE_BEFORE[k] = Math.max(0, ...Object.values(TECHS).filter(T => T.tree === TECHS[k].tree && T.stage < TECHS[k].stage).map(T => T.stage)) || null);
const blockingLinks = tree => RESEARCH_LINKS.filter(l => l.blocking && l.from === tree);
const openLinks = tree => blockingLinks(tree).filter(l => !stageDone(l.to, l.stage)); // liens bloquants encore fermés
const linkWaitText = l => RESEARCH_TREES[l.to].name.toLowerCase() + ', stade ' + l.stage + ' (' + RESEARCH_TREES[l.to].stages[l.stage].name.toLowerCase() + ')';
// Ce qui fait attendre une amélioration, en clair (vide : rien ne l'empêche)
function techWaiting(k) {
  const T = TECHS[k], out = [];
  for (const j of T.requires || []) if (!techDone(j)) out.push(TECHS[j].name);
  if (T.tree) {
    const before = stageBefore(k);
    if (before) for (const j of techsOfStage(T.tree, before)) if (!techDone(j) && !out.includes(TECHS[j].name)) out.push(TECHS[j].name);
    for (const l of openLinks(T.tree)) out.push(linkWaitText(l));
  }
  if (TECH_NEEDS[k] && !TECH_NEEDS[k].ok()) out.push(TECH_NEEDS[k].text);
  return out;
}
const techAvailable = k => !techDone(k) && techWaiting(k).length === 0;
const techMinistry = k => PROJECTS[facilityTemplate(TECHS[k].type)].ministry;
const techLeft = k => Math.max(0, TECHS[k].effort - techState(k).points);
// L'apprentissage d'un secteur va à sa première amélioration disponible
const learnsNow = k => Object.keys(TECHS).find(j => TECHS[j].type === TECHS[k].type && techAvailable(j)) === k;
// Texte d'un effet, en clair (chiffres arrondis)
const pctText = v => `${v < 0 ? '−' : '+'}${fmt(Math.abs(v) * 100)} %`;
const techEffectText = e => [
  e.regrowth ? `la forêt se régénère (rotation de ${fmt(SPACE.forestRotationYears)} ans) ; bûcherons limités à ce qu’elle rend` : '',
  e.output ? `${pctText(e.output)} de production par ouvrier` : '',
  e.labor ? `${fmtP((1 - 1 / e.labor) * 100)} % d’ouvriers en moins pour la même production` : '',
  ...Object.entries(e.inputs || {}).map(([g, v]) => `${fmt(v * 100)} % ${ofGood(g)} par unité`),
  e.density ? `${pctText(e.density)} de têtes par hectare` : '',
  e.growth ? `croît ${pctText(e.growth)}` : '',
  e.feed ? `vivres par tête ${pctText(e.feed)}` : '',
  e.milk ? `lait ${pctText(e.milk)} par tête` : '',
  e.meatHead ? `viande par tête ${pctText(e.meatHead)}` : '',
  e.forestT ? `bois par hectare ${pctText(e.forestT)}` : '',
  e.rotation ? `rotation de la forêt ramenée à ${fmt(e.rotation)} ans` : '',
].filter(Boolean).join(', ');
// Effet des améliorations adoptées par un site, au rendement atteint par la pratique (0 → 100 % en RESEARCH.practiceMonths mois d'activité).
// Toutes suivent la pratique : facteur atteint = 1 + effet × pratique. labor : les postes du site sont divisés par r.labor (maxOf), la production
// par ouvrier (r.output) multipliée d'autant ; density, growth, feed, milk, meatHead, forestT : multiplicateurs ; rotation : années de la forêt (la plus courte)
// Lot V4I-1 : la charrue donne +40 % avec son troupeau de trait au complet et nourri ; sans lui, +25 % (ploughEffect)
const oxenTarget = (f, k) => ((TECHS[k].equipGoods || {}).cattle || 0) * (f.level || 1);
function ploughEffect(f, k, a) {
  const T = TECHS[k], target = oxenTarget(f, k), share = target > 0 && a.oxen !== undefined ? Math.min(1, a.oxen / target) : 1;
  return (T.effectNoOxen + (T.effect.output - T.effectNoOxen) * share) * (a.fed ?? 1);
}
// Le gain attendu d'une amélioration, en part de la production (pour le creux d'un changement de procédé)
const techGainShare = k => { const e = TECHS[k].effect; return Math.max(0.05, (e.output || 0) + (e.labor ? e.labor - 1 : 0) - Object.values(e.inputs || {}).reduce((t, v) => t + v, 0)
  + ['density', 'growth', 'milk', 'meatHead', 'forestT'].reduce((t, m) => t + Math.max(0, e[m] || 0), 0) + (e.feed ? -e.feed : 0)); };
// La part de l'effet que donne une amélioration (13 décembre 2026) : l'équipement en place (outils à main), une machine usée la moitié
const techHave = (f, k, a) => (a.kind === 'tools' || a.kind === undefined ? equipHave(f) : 1) * (a.worn ? 0.5 : 1);
function techEffects(f) {
  const r = { output: 1, inputs: {}, labor: 1, density: 1, growth: 1, feed: 1, milk: 1, meatHead: 1, forestT: 1, rotation: SPACE.forestRotationYears };
  for (const [k, a] of Object.entries(f.techs || {})) {
    if (a.practice < 0) { r.output *= 1 + a.practice * RESEARCH.processDip * techGainShare(k); continue; } // le creux d'un changement de procédé
    const e = TECHS[k].effect, y = a.practice * techHave(f, k, a), o = TECHS[k].effectNoOxen !== undefined ? ploughEffect(f, k, a) : e.output;
    if (o) r.output *= 1 + o * y;
    if (e.labor) { const x = 1 + (e.labor - 1) * y; r.labor *= x; r.output *= x; }
    for (const m of ['density', 'growth', 'feed', 'milk', 'meatHead', 'forestT']) if (e[m]) r[m] *= 1 + e[m] * y;
    if (e.rotation) r.rotation = Math.min(r.rotation, SPACE.forestRotationYears + (e.rotation - SPACE.forestRotationYears) * y);
    for (const [g, v] of Object.entries(e.inputs || {})) r.inputs[g] = (r.inputs[g] || 1) * (1 + v * y);
  }
  if (f.coal) r.inputs.coal = r.inputs[COAL.swap[f.type]] || 1; // ce qu'on économisait de l'ancien combustible s'économise aussi sur le charbon minéral
  return r;
}
// Facteur de main-d'œuvre atteint par un site (1 sans recherche de main-d'œuvre) : produit de 1 + (F − 1) × pratique
const laborFactor = f => { let x = 1; for (const [k, a] of Object.entries(f.techs || {})) { const F = TECHS[k].effect.labor; if (F && a.practice > 0) x *= 1 + (F - 1) * a.practice * techHave(f, k, a); } return x; };
function practiceTechs(f, active) {
  if (!active) return;
  for (const a of Object.values(f.techs || {})) a.practice = Math.min(1, a.practice + (a.kind === 'process' ? 2 / (RESEARCH.processMonths * WEEKS_PER_MONTH) : 1 / (RESEARCH.practiceMonths * WEEKS_PER_MONTH))); // un procédé part de −1 (le creux) et atteint 1 en processMonths
}
// Un programme (choix fondateurs revus, lot 2) : une quantité de travail (l'effort qui reste), menée par 1, 2 ou 3 équipes, à un
// rythme (normal, urgent, très urgent). Une équipe seule au rythme normal coûte ses salaires (RESEARCH.programTeam) et ses essais
// (l'effort étalé sur le rythme normal), achetés en outils et en matière du métier (trialMix). Avec plus d'équipes, le temps ne baisse que
// jusqu'à RESEARCH.teamTime (elles refont en partie les mêmes essais). L'urgence : le même travail en moins de semaines, avec les
// mêmes équipes, payé en heures supplémentaires et en prime de stress, et des biens achetés d'un coup (RESEARCH.paces).
const nominalWeeks = k => TECHS[k].months * WEEKS_PER_MONTH;
const maxTeams = () => RESEARCH.teamTime.length;
const paceOf = id => RESEARCH.paces[id] || RESEARCH.paces.normal;
const trialsWeek = k => TECHS[k].effort / nominalWeeks(k);                 // essais d'une équipe au rythme normal, par semaine (valeur au prix mondial)
// Une équipe : 2 T et 4 N, menés par un diplômé (D), à défaut par un technicien (T) de plus. La direction de la filière a elle aussi son directeur, D ou à défaut T,
// le temps de ses programmes. Un T à la tête d'une équipe ou d'une direction : l'avancement baisse selon le stade (RESEARCH.leadMalus), et les deux pertes se cumulent.
const sectorOf = k => (RESEARCH_TREES[TECHS[k].tree] || {}).sector;
const leadMalus = k => RESEARCH.leadMalus.find(x => (TECHS[k].stage || 2) <= x.upTo).loss;
const teamCrew = (n, led) => ({ D: led, T: RESEARCH.programTeam.T * n + (n - led), N: RESEARCH.programTeam.N * n });
const wageWeek = S => Object.entries(S).reduce((t, [q, n]) => t + n * WAGES[q], 0) / WEEKS_PER_MONTH;
const leadFactor = (k, n, led, head) => n > 0 ? (1 - leadMalus(k) * (n - led) / n) * (head === 'T' ? 1 - leadMalus(k) : 1) : 0;
// Qui prendrait un programme de n équipes aujourd'hui : le directeur de la direction (s'il en manque un), les diplômés à la tête des équipes, et ce qui manque
function programCrew(k, n) {
  const R = R_(), run = R.programs.find(p => p.tech === k), head = (R.heads || {})[sectorOf(k)] || null;
  if (run) return { n, led: Math.min(n, run.leadD || 0), head: head || 'T', lack: {} };
  const f = Object.fromEntries(['D', 'T', 'N'].map(q => [q, Math.floor(freeActives(q) + 1e-9)])), newHead = head ? null : f.D > 0 ? 'D' : 'T';
  const led = Math.min(n, f.D - (newHead === 'D' ? 1 : 0)), need = teamCrew(n, led); if (newHead) need[newHead]++;
  const lack = Object.fromEntries(Object.entries(need).map(([q, x]) => [q, x - f[q]]).filter(([, x]) => x > 0));
  return { n, led, head: head || newHead, newHead, need, lack };
}
// Salaire d'une équipe par semaine, en part du salaire normal : les heures normales, les heures supplémentaires (le même travail en
// moins de semaines, payées avec la majoration) et la prime de stress
const paceWage = P => ({ base: 1, overtime: (1 / P.time - 1) * (1 + RESEARCH.overtimePremium), stress: P.stress });
const paceWageFactor = P => { const w = paceWage(P); return w.base + w.overtime + w.stress; };
const programRate = (k, n, pace = 'normal') => n > 0 ? trialsWeek(k) / RESEARCH.teamTime[Math.min(n, maxTeams()) - 1] / paceOf(pace).time : 0; // points par semaine
const learnRate = k => (R_().learn[TECHS[k].type] || 0); // points d'apprentissage par semaine (moyenne récente)
// Biens des essais pour une valeur d'effort (au prix mondial), achats massifs de l'urgence compris
// Avec quoi on essaie : des outils, et ce que le métier travaille (son intrant le plus cher), sinon ce qu'il fabrique ; des outils seuls si le pays n'en a pas et ne peut pas en faire venir
function trialMix(k) {
  const t = TECHS[k].type, I = Object.entries(inputsOf(FACILITIES[t])).sort((a, b) => b[1] * (GOODS[b[0]].importPrice || 0) - a[1] * (GOODS[a[0]].importPrice || 0)).map(x => x[0]);
  const g = [...I, FACILITIES[t].output].find(g => g && g !== 'tools' && g !== 'cattle' && GOODS[g] && !GOODS[g].well && !GOODS[g].perishable && (GOODS[g].importPrice || 0) / Math.max(1e-9, GOODS[g].tons) >= RESEARCH.trialMin && (localOutput(g) > 0 || physicalStock(g) >= 1 || importableGood(g)));
  return g ? { tools: 1 - RESEARCH.trialShare, [g]: RESEARCH.trialShare } : { tools: 1 };
}
const trialGoodsFor = (k, value, pace = 'normal') => Object.fromEntries(Object.entries(trialMix(k)).map(([g, sh]) => [g, value * sh * (1 + paceOf(pace).bulk) / GOODS[g].importPrice]));
// Valeur des essais d'un programme par semaine (au prix mondial, sans les achats massifs) : chaque équipe fait 1 ÷ time semaines de travail
const trialValueWeek = (k, n, pace = 'normal') => n * trialsWeek(k) / paceOf(pace).time;
// Lieu de la recherche : le Bureau de la recherche (sinon la case du débarquement). Il a son dépôt, comme un chantier : la logistique
// y amène les biens des essais (et la Société nationale les importe s'il en manque), les commerçants n'y puisent pas. Les essais
// se servent d'abord à ce dépôt, puis aux entrepôts à portée, le plus proche d'abord.
const researchCell = () => { const p = state.projects.find(x => x.type === 'hqResearch' && x.status === 'done'); return p ? cellAt(p.x, p.y) : homeCell(); };
function researchDepot(create = false) {
  const R = R_(), c = researchCell();
  let d = R.depotId ? depotById(R.depotId) : null;
  if (d && (d.x !== c.x || d.y !== c.y)) d = null; // le Bureau de la recherche est ailleurs : un dépôt là-bas (le stock laissé repart par la logistique)
  if (!d && create) { d = { id: state.nextId++, name: `Recherche ${dePlace(c)}`, x: c.x, y: c.y, stock: {} }; state.depots.push(d); R.depotId = d.id; }
  return d || null;
}
function researchStores() {
  // lot V4E : un bâtiment public n'a pas de stock hors de son dépôt : la centrale d'achat public lui livre ses biens, il ne prend plus dans les entrepôts
  return [researchDepot()].filter(Boolean);
}
const trialPrice = g => priceNear(researchCell(), g); // prix d'aujourd'hui, au plus cher à portée (producteurs ou Société nationale)
// Avec n équipes et un rythme : semaines jusqu'au bout (la pratique continue d'aider) et ce que cela coûte, poste par poste
function programPlan(k, n, pace = 'normal') {
  const P = paceOf(pace), C = programCrew(k, n), lead = leadFactor(k, n, C.led, C.head), rate = programRate(k, n, pace) * lead, weeks = techLeft(k) / Math.max(1e-9, rate + learnRate(k));
  const mates = R_().programs.filter(p => p.tech !== k && sectorOf(p.tech) === sectorOf(k)).length;
  const W = (wageWeek(teamCrew(n, C.led)) + wageWeek({ [C.head]: 1 }) / (mates + 1)) * weeks, w = paceWage(P);
  const base = W * w.base, overtime = W * w.overtime, stress = W * w.stress, wages = base + overtime + stress;
  const goods = trialGoodsFor(k, weeks * trialValueWeek(k, n, pace), pace);
  const goodsCost = Object.entries(goods).reduce((t, [g, q]) => t + q * trialPrice(g), 0);
  return { teams: n, crew: C, lead, pace, weeks, months: weeks / WEEKS_PER_MONTH, base, overtime, stress, wages, goods, goodsCost,
    bulkCost: goodsCost * P.bulk / (1 + P.bulk), cost: wages + goodsCost };
}
const programCost = (k, n, pace) => programPlan(k, n, pace).cost;
// ETA d'un programme (ou de la pratique seule), en semaines
function techEtaWeeks(k, prog = R_().programs.find(p => p.tech === k)) {
  const left = techLeft(k);
  if (left <= 0) return 0;
  const rate = learnRate(k) + (prog ? programRate(k, prog.held || prog.teams, prog.pace) * leadFactor(k, prog.held || prog.teams, prog.held ? prog.leadD || 0 : 0, (R_().heads || {})[sectorOf(k)]) : 0);
  return rate > 0 ? left / rate : Infinity;
}
const paceLabel = id => paceOf(id).name.toLowerCase();
// État d'un programme en quelques mots : équipes, rythme, et ce qui le freine (gens, biens des essais)
const programStatus = prog => prog.paused ? `<span class="warn">à l’arrêt : ${prog.paused}</span>${prog.idleSince && prog.held ? ` <small>(demi-salaire jusqu’au ${shortDate(prog.idleSince + RESEARCH.idleDays)}, puis l’équipe part)</small>` : ''}`
  : `programme, ${teamsLabel(prog.teams)}, rythme ${paceLabel(prog.pace)}${prog.short ? ` <span class="warn">(${prog.short})</span>` : ''}${prog.waiting ? ` <span class="warn">(${prog.waiting})</span>` : ''}`;
const teamsLabel = n => `${fmt(n)} équipe${n > 1 ? 's' : ''}`;
function startProgram(k, teams, pace = 'normal') {
  if (!TECHS[k] || !techAvailable(k)) return 'Amélioration indisponible (déjà acquise, ou prérequis manquant).';
  if (R_().programs.some(p => p.tech === k)) return 'Un programme est déjà en cours sur cette amélioration.';
  if (!hqBuilt('research')) return `Le ministère de la Recherche n’a pas encore son bâtiment : bâtir d’abord le ${PROJECTS.hqResearch.name.toLowerCase()} (il centralise la recherche).`;
  if (!hqBuilt(techMinistry(k))) return `Le ministère de tutelle (${bureauName(techMinistry(k))}) n’a pas encore son siège : pas de programme pour cette filière.`;
  const n = Math.round(Number(teams));
  if (!(n >= 1 && n <= maxTeams())) return `Nombre d’équipes invalide : de 1 à ${fmt(maxTeams())}.`;
  if (!RESEARCH.paces[pace]) return 'Rythme inconnu.';
  const miss = teamMissing(k, n);
  if (miss) return `Il manque ${miss} pour ${teamsLabel(n)} : un programme ne part qu’avec des équipes au complet, et les garde.`;
  if (annualCapLeft('research') <= 0) if (ministryPaused('research')) return 'La Recherche est en pause pour un mois.'; else return `L’enveloppe de la recherche est vide (${fmt(annualCapState('research').spent)} dépensés cette année) : il faut un virement (Finances, Comptes du Trésor) ou une rallonge.`;
  const plan = programPlan(k, n, pace);
  if (plan.crew.newHead) (R_().heads = R_().heads || {})[sectorOf(k)] = plan.crew.newHead;
  const p = { id: state.nextId++, tech: k, teams: n, held: n, leadD: plan.crew.led, pace, startDay: state.day, spent: 0, cost: plan.cost };
  R_().programs.push(p);
  holdTeams();
  researchDepot(true);
  addLog(`${bureauName(techMinistry(k))} : programme de recherche « ${TECHS[k].name} » lancé avec ${teamsLabel(n)}, rythme ${paceLabel(pace)} (fin estimée ${etaWeeksText(plan.weeks)}, coût estimé ${fmt(plan.cost)}).`);
  return null;
}
// Les gens retenus par les programmes en cours et par la tête de leurs directions : comptés ici, ôtés des actifs pour tous les autres employeurs (updateLabor)
function holdTeams() {
  const R = R_(), S = state.researchStaff = {}, add = o => { for (const q in o) if (o[q]) S[q] = (S[q] || 0) + o[q]; };
  for (const h of Object.keys(R.heads || {})) if (!R.programs.some(p => !p.ag && (p.held || 0) > 0 && sectorOf(p.tech) === h)) delete R.heads[h]; // une direction sans programme n'a pas besoin de son directeur
  for (const p of R.programs) if (!p.ag) add(teamCrew(p.held || 0, p.leadD || 0)); else if (p.home) add({ ...teamCrew(1, 1), D: teamCrew(1, 1).D + 1 }); // l'équipe d'une agence est du pays quand il a les gens, sinon elle vient de l'étranger
  for (const q of Object.values(R.heads || {})) add({ [q]: 1 });
  updateLabor();
}
// Ce qui manque pour lancer n équipes sur une amélioration : « 1 technicien et 2 ouvriers » (vide quand tout le monde est là ; un diplômé ne manque jamais, un technicien le remplace)
const TEAM_WORDS = { D: 'diplômé', T: 'technicien', Q: 'ouvrier qualifié', N: 'ouvrier' };
const teamMissing = (k, n) => affList(Object.entries(programCrew(k, n).lack).map(([q, m]) => `${fmtP(m)} ${m > 1 ? TEAM_WORDS[q].split(' ').map(w => w + 's').join(' ') : TEAM_WORDS[q]}`));
// Programmes d'une partie antérieure : un programme à délai fixé garde son équipe et prend le rythme le plus proche de son délai
// (l'urgence d'alors) ; à somme fixée, une équipe au rythme normal. Sans effet la seconde fois.
function migrateResearchPrograms() {
  for (const p of (state.research && state.research.programs) || []) {
    if (!TECHS[p.tech]) continue;
    if (!p.teams) {
      const r = p.mode === 'delay' && p.months ? p.months / TECHS[p.tech].months : 1;
      p.teams = 1;
      p.pace = r <= RESEARCH.paces.rush.time ? 'rush' : r <= RESEARCH.paces.urgent.time ? 'urgent' : 'normal';
      p.spent = (p.spent || 0) + (p.wagesPaid || 0); // les essais seuls jusqu'ici : désormais tout ce que le programme a coûté
      p.cost = p.spent + programCost(p.tech, p.teams, p.pace);
      delete p.mode; delete p.months; delete p.deadline; delete p.amount;
      addLog(`Recherche : le programme « ${TECHS[p.tech].name} » passe au compte des équipes (${teamsLabel(p.teams)}, rythme ${paceLabel(p.pace)}, fin estimée ${etaWeeksText(techEtaWeeks(p.tech, p))}).`);
    }
    if (!p.pace) p.pace = 'normal';
  }
  if (state.research && (state.research.programs || []).length) researchDepot(true);
}
// Partie antérieure (SAVE_VERSION 96) : un programme lancé avant la règle des équipes cherche les siennes dès cette semaine, et se ferme au bout de deux mois sans personne ;
// l'ancien journal par étape des entreprises publiques laisse la place au livre de caisse
function migrateBooks() {
  const R = R_(); R.heads = R.heads || {};
  for (const p of R.programs) { p.held = 0; p.leadD = 0; delete p.alone; }
  for (const e of [state.snd, state.snt, ...Object.values(state.enterprises || {})]) if (e) delete e.ledger;
  if (R.programs.length) addLog('Recherche : chaque programme cherche maintenant ses équipes et un directeur, et les garde jusqu’à la fin.');
}
const etaWeeksText = w => !isFinite(w) || w > 5200 ? 'jamais à ce rythme' : `le ${shortDate(state.day + Math.round(w * 7))}`;
// Chaque semaine : l'apprentissage (production du secteur) et les programmes font avancer les améliorations
// Actifs libres pour l'équipe d'un programme : après l'administration, les exploitations, le corps, les chantiers privés et les commerçants
// (les siens : ceux qui tiennent un poste plus bas comptent, car ils peuvent remonter)
const freeForResearch = q => Math.max(0, ownPool(q) - ((state.labor && state.labor.total[q]) || 0) - postsHeld(q));
// Des gens sont partis ou morts : la recherche retient au plus ce que le pays compte (le dernier programme lancé perd d'abord)
function crewLosses() {
  const R = R_(); R.heads = R.heads || {}; holdTeams();
  for (const q of ['D', 'T', 'N']) for (let i = 0; i < 60 && (state.researchStaff[q] || 0) > laborPool(q) + 1e-9; i++) {
    const L = R.programs.filter(p => !p.ag && (p.held || 0) > 0 && (q !== 'D' || p.leadD > 0)), p = L[L.length - 1];
    if (p) { p.held--; p.leadD = Math.min(p.held, q === 'D' ? p.leadD - 1 : p.leadD || 0); } else { const h = Object.keys(R.heads).find(x => R.heads[x] === q); if (!h) break; delete R.heads[h]; }
    holdTeams();
  }
}
// Un programme cherche les équipes et le directeur qui lui manquent ; un diplômé libre prend la place d'un technicien à la tête d'une direction, puis d'une équipe
function recruitTeams(p) {
  const R = R_(), h = sectorOf(p.tech), free = q => Math.floor(freeActives(q) + 1e-9);
  p.held = p.held || 0; p.leadD = p.leadD || 0;
  while (p.held < p.teams) {
    const head = R.heads[h] ? null : free('D') > 0 ? 'D' : 'T', led = free('D') - (head === 'D' ? 1 : 0) > 0 ? 1 : 0, need = teamCrew(1, led); if (head) need[head]++;
    if (Object.keys(need).some(q => need[q] > free(q))) break;
    if (head) R.heads[h] = head; p.held++; p.leadD += led; holdTeams();
  }
  if (p.held > 0 && !R.heads[h]) { R.heads[h] = free('D') > 0 ? 'D' : 'T'; holdTeams(); }
  if (R.heads[h] === 'T' && free('D') > 0) { R.heads[h] = 'D'; holdTeams(); }
  if (p.leadD < p.held && free('D') > 0) { p.leadD += Math.min(p.held - p.leadD, free('D')); holdTeams(); }
}
const teamMissingNow = p => { const f = q => Math.floor(freeActives(q) + 1e-9), d = f('D') > 0 ? 1 : 0, need = teamCrew(1, d); if (!R_().heads[sectorOf(p.tech)]) need[f('D') > d ? 'D' : 'T']++;
  return affList(Object.entries(need).filter(([q, x]) => x > f(q)).map(([q, x]) => `${fmtP(x - f(q))} ${q}`)) || 'du monde'; };
// La semaine d'une équipe d'agence : les mêmes essais, payés par la caisse du programme (26 décembre 2026) ; des gens du pays quand il y en a, sinon des étrangers à leur prix (farWage)
function agencyLab(p, freeAt, stores) {
  const a = agencyById(p.ag), k = p.tech, left = techLeft(k); if (!a || !agencyLive(a)) { R_().programs = R_().programs.filter(x => x !== p); return; }
  const rate = programRate(k, 1, 'normal'), share = Math.min(1, left / rate), need = trialGoodsFor(k, trialValueWeek(k, 1, 'normal') * share, 'normal'), mix = trialMix(k), has = g => need[g] > 1e-9 ? Math.min(1, freeAt(g) / need[g]) : 1, got = Object.keys(need).reduce((t, g) => t + mix[g] * has(g), 0);
  const crew = teamCrew(1, 1), far = p.home ? 0 : ((crew.D + 1) * farWage('D') + crew.T * farWage('T')) / WEEKS_PER_MONTH * share, near = (wageWeek({ N: crew.N }) + (p.home ? wageWeek({ D: crew.D + 1, T: crew.T }) : 0)) * share; if (a.cash < far + near + 50) { p.paused = 'la caisse de l’agence est vide'; p.staffed = false; p.working = 0; return; }
  p.paused = null; p.staffed = true; p.working = 1; p.held = 1; let paid = 0;
  for (const g in need) { let q = need[g] * has(g); gflow(g, 'state', q); gflow(g, 'research', q); for (const w of stores) { const r = publicTake(w, g, q); paid += r.paid; q -= r.got; if (q <= 1e-9) break; } }
  flow('stateBuys', paid); state.treasury += paid; a.cash -= paid + far + near; agencySpent(a, paid + far + near); extOut('foreign', far); toHH('wages', near);
  p.waiting = got < 0.999 ? `manque ${Object.keys(need).filter(g => has(g) < 0.999).map(g => GOODS[g].name.toLowerCase()).join(' et ')}` : null; p.spent += paid + far + near; p.lastSpend = paid + far + near; const pts = rate * share * got; techState(k).points += pts; techState(k).funded = (techState(k).funded || 0) + pts;
}
// Chômage technique : demi-salaire pendant deux mois, puis l'équipe part ; ce qui est trouvé reste trouvé
function idleProgram(p, why) {
  p.paused = why; p.staffed = false; p.working = 0; p.waiting = null; p.short = null;
  if (!(p.held > 0)) return;
  if (!p.idleSince) { p.idleSince = state.day; pushEvent('ridle:' + p.tech, 2, `Recherche « ${TECHS[p.tech].name} » à l’arrêt (${why}) : l’équipe touche un demi-salaire pendant deux mois, puis elle part.`, goTo('research', 'Secrétariat général', 'Résumé')); }
  if (state.day - p.idleSince >= RESEARCH.idleDays) {
    const n = Object.values(teamCrew(p.held, p.leadD || 0)).reduce((t, x) => t + x, 0);
    R_().programs = R_().programs.filter(x => x !== p); holdTeams();
    addLog(`Recherche : l’équipe de « ${TECHS[p.tech].name} » (${fmtP(n)} personnes) est partie chercher du travail ailleurs, faute de budget. Ce qui est trouvé est gardé : le programme peut se relancer.`); return;
  }
  const half = wageWeek(teamCrew(p.held, p.leadD || 0)) * RESEARCH.idlePay;
  if (half > spendableCapital('research')) return;
  state.pendingOther += half; p.spent += half; p.wagesPaid = (p.wagesPaid || 0) + half; p.lastSpend = half; noteAnnualCapSpend('research', half, TECHS[p.tech].name);
}
function researchWeek() {
  const R = R_();
  // Apprentissage : une part de la valeur produite par chaque secteur cette semaine
  const learn = {};
  for (const f of state.facilities) if (!f.ruin) learn[f.type] = (learn[f.type] || 0) + siteGoods(f).reduce((t, g) => t + siteOut(f, g) * marketPrice(g), 0) * RESEARCH.learnShare;
  for (const t in FACILITIES) R.learn[t] = (R.learn[t] || 0) * 0.75 + (learn[t] || 0) * 0.25; // moyenne glissante
  for (const k in TECHS) {
    if (techDone(k)) continue;
    // L'apprentissage profite d'abord à la première amélioration disponible du secteur
    if (learnsNow(k)) { const v = learn[TECHS[k].type] || 0; techState(k).points += v; techState(k).learned = (techState(k).learned || 0) + v; }
  }
  // Chaque programme garde ses gens du lancement à la fin (24 décembre 2026, demande de l'auteur) : ni les ministères, ni les sites, ni les chantiers ne peuvent les
  // prendre, et il ne s'abandonne pas. Budget voté épuisé, ministère en pause ou Trésor à sec : l'équipe passe en chômage technique (demi-salaire, RESEARCH.idleDays) et une
  // rallonge est demandée au parapheur (affaire « extra », sim_session.js) ; si rien ne vient, elle part vers d'autres emplois, et l'avancement est gardé.
  // Les essais prennent des outils et la matière du métier au dépôt de la recherche : ce qui manque ralentit d'autant, l'équipe est payée.
  crewLosses();
  const staff = {};
  if (R.programs.length) researchDepot(true);
  const stores = R.programs.length ? researchStores() : [];
  const freeAt = g => stores.reduce((t, w) => t + Math.max(0, freeStock(w, g)), 0);
  const noMoney = ministryPaused('research') ? 'ministère en pause d’un mois' : annualCapLeft('research') <= 0 ? 'budget de la recherche épuisé' : '';
  if (ministryPaused('research') && R.programs.length) annualCapState('research').paused = (annualCapState('research').paused || 0) + 1;
  for (const p of [...R.programs]) {
    const k = p.tech, left = techLeft(k), sector = sectorOf(k);
    if (left <= 0) continue;
    if (p.ag) { agencyLab(p, freeAt, stores); continue; }
    if (p.held > 0) delete p.alone; else if (state.day - (p.alone = p.alone || state.day) >= RESEARCH.idleDays) { R.programs = R.programs.filter(x => x !== p); addLog(`Recherche : le programme « ${TECHS[k].name} » est fermé, faute d’équipe depuis deux mois. Ce qui est trouvé est gardé.`); continue; }
    if (noMoney) { idleProgram(p, noMoney); continue; }
    recruitTeams(p);
    const can = p.held || 0, crew = teamCrew(can, p.leadD || 0);
    if (can <= 0) { p.paused = `aucune équipe (il manque ${teamMissingNow(p)})`; p.staffed = false; p.working = 0; p.waiting = null; continue; }
    p.short = can < p.teams ? `${fmt(can)} équipe${can > 1 ? 's' : ''} sur ${fmt(p.teams)}` : null;
    const mates = R.programs.filter(x => (x.held || 0) > 0 && sectorOf(x.tech) === sector).length;
    const P = paceOf(p.pace), rate = programRate(k, can, p.pace) * leadFactor(k, can, p.leadD || 0, R.heads[sector]);
    const share = Math.min(1, left / rate);         // la dernière semaine n'est payée qu'au prorata du travail qui restait
    const need = trialGoodsFor(k, trialValueWeek(k, can, p.pace) * share, p.pace), mix = trialMix(k);
    const avail = Object.fromEntries(Object.keys(need).map(g => [g, freeAt(g)]));
    // Un bien qui manque ne ralentit que sa part des essais : l'autre moitié avance (26 décembre 2026 ; avant, le plus rare arrêtait tout)
    const has = g => need[g] > 1e-9 ? Math.min(1, avail[g] / need[g]) : 1;
    const got = Object.keys(need).reduce((t, g) => t + mix[g] * has(g), 0);
    const wages = (wageWeek(crew) + wageWeek({ [R.heads[sector]]: 1 }) / Math.max(1, mates)) * paceWageFactor(P) * share;
    const estGoods = Object.entries(need).reduce((t, [g, q]) => t + q * has(g) * trialPrice(g), 0);
    if (estGoods + wages > spendableCapital('research')) { idleProgram(p, 'enveloppe de la recherche insuffisante'); continue; }
    p.paused = null; delete p.idleSince;
    p.staffed = true;
    p.working = can;
    for (const q in crew) staff[q] = (staff[q] || 0) + crew[q];
    // Les biens des essais : achetés à leurs propriétaires (producteurs, Société nationale) dans les entrepôts à portée
    let paid = 0;
    for (const g in need) {
      let q = need[g] * has(g);
      gflow(g, 'state', q);
      gflow(g, 'research', q); // les essais de la recherche : part « intrants » des biens hybrides
      for (const w of stores) { // lot V4-B6 : ce que la centrale d'achat public y a livré (acheté à la bourse), à son prix de revient
        const r = publicTake(w, g, q);
        paid += r.paid; q -= r.got;
        if (q <= 1e-9) break;
      }
    }
    flow('stateBuys', paid);
    const lack = Object.keys(need).filter(g => need[g] > 1e-9 && avail[g] < need[g] - 1e-6);
    p.waiting = got < 0.999 ? `manque ${lack.map(g => GOODS[g].name.toLowerCase()).join(' et ') || 'de biens'} : ${fmt(got * 100)} % des essais de la semaine` : null;
    state.pendingOther += wages;  // salaires des équipes, primes comprises (payés par le Trésor) : des gens du pays
    p.spent += paid + wages;
    noteAnnualCapSpend('research', paid + wages, TECHS[p.tech].name);
    p.wagesPaid = (p.wagesPaid || 0) + wages;
    p.goodsPaid = (p.goodsPaid || 0) + paid;
    p.lastSpend = paid + wages;
    const points = rate * share * got;
    techState(k).points += points;
    techState(k).funded = (techState(k).funded || 0) + points;
  }
  if (R.programs.length) holdTeams();
  // Statistique : diplômés et techniciens mobilisés par la recherche (moyenne sur l'année)
  R.staffHist = [{ D: staff.D || 0, T: staff.T || 0 }, ...(R.staffHist || [])].slice(0, 52);
  for (const k in TECHS) {
    const t = techState(k);
    if (t.done) continue;
    const stage = RESEARCH_STAGES.filter(s => s.share < 1 && t.points >= TECHS[k].effort * s.share - 1e-6).length;
    if (stage > (t.stage || 0)) { t.stage = stage; pushEvent('rstage:' + k, 2, `Recherche « ${TECHS[k].name} » : étape franchie (${RESEARCH_STAGES[stage - 1].name.toLowerCase()}).`, goTo('research', 'Arbres')); }
    if (t.points < TECHS[k].effort - 1e-6) continue;
    t.done = true; t.doneDay = state.day;
    pushEvent('rdone:' + k, 2, `Recherche terminée : « ${TECHS[k].name} » est au point ; chaque site doit l’adopter (modernisation).`, goTo('research', 'Arbres'));
    R.programs = R.programs.filter(p => p.tech !== k);
    addLog(`Recherche : « ${TECHS[k].name} » est au point (${techEffectText(TECHS[k].effect)}). Chaque ${FACILITIES[TECHS[k].type].name.toLowerCase()} doit maintenant l’adopter (modernisation).`);
  }
  holdTeams(); // les équipes d'une recherche finie sont libres
  // Les sociétés privées et les entreprises publiques (24 décembre 2026, demande de l'auteur) modernisent d'elles-mêmes : voir adoptBlock. Une société lance un chantier à la fois
  // par semaine, une entreprise publique au plus RESEARCH.publicPerWeek
  const pub = {};
  for (const f of state.facilities) {
    if (f.ruin) continue; const x = entOf(f), key = f.firm ? null : entKeyOf(f);
    if (!x || x.closed || (key && (pub[key] || 0) >= RESEARCH.publicPerWeek)) continue;
    for (const k of adoptableTechs(f)) {
      if (adoptBlock(f, k)) continue;
      const err = startModernization(f, k);
      if (!err) { if (key) pub[key] = (pub[key] || 0) + 1; break; }
    }
  }
  machineReplacements();
  updateStandards();
}
// Une machine usée se remplace (13 décembre 2026) : un chantier d'une machine par niveau, commandée aux Ateliers, payé par le propriétaire du site
// (la société ou l'entreprise), quand sa caisse le permet ; un remplacement à la fois par site
function machineReplacements() {
  for (const f of state.facilities) {
    if (f.ruin) continue;
    for (const [k, a] of Object.entries(f.techs || {})) {
      if (!a.worn || state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && p.replace && !['done', 'stopped'].includes(p.status))) continue;
      if (deliveryError(f, k)) { noteDeliveryNeed(cellOf(f), machineOf(k).piece, facilityName(f)); continue; }
      const owner = f.firm ? firmById(f.firm) : enterpriseFor(entKeyOf(f)), n = a.machines || f.level || 1;
      const p = newProjectRecord({ type: 'expand', name: `Remplacement : ${machineOf(k).name} (${facilityName(f)})`, ministry: PROJECTS[facilityTemplate(f.type)].ministry, x: f.x, y: f.y,
        materials: { machines: n }, labor: { N: { monthMen: RESEARCH.modernCrew.N * RESEARCH.modernWeeks / WEEKS_PER_MONTH, max: RESEARCH.modernCrew.N } }, facilityId: f.id, techKey: k, replace: true });
      if (!owner || owner.closed || owner.cash < projectPlan(p).total) continue;
      if (f.firm) { p.private = true; p.firmId = f.firm; } else p.entType = entKeyOf(f);
      state.projects.push(p);
      const err = launchProject(p);
      if (err) state.projects = state.projects.filter(x => x !== p);
      break;
    }
  }
}
// Ce qui empêche un site d'adopter une amélioration au point, ou rien : 'crew' (ni Q ni T), 'process' (un changement de procédé à la fois), 'road' (sa machine ne peut pas arriver),
// 'pay' (un an de gain ne paie pas le chantier), 'cash' (la caisse ne suffit pas, les salaires d'un mois gardés)
const siteWagesMonth = L => L.reduce((t, f) => t + Object.entries(f.workers || {}).reduce((s, [q, n]) => s + n * (WAGES[q] || 0), 0), 0);
function adoptBlock(f, k) {
  if (!canAdopt(f)) return 'crew';
  const kind = techKind(k);
  if (kind === 'process' && Object.values(f.techs || {}).some(a => a.kind === 'process' && a.practice < 1)) return 'process';
  if (((f.refused || {})[k] || {}).until > state.day || deliveryError(f, k)) return 'road';
  const x = entOf(f), gain = techGainMonth(k, marketPrice) * (f.level || 1);
  const c = modernCost(f, k) + (kind === 'process' ? gain * RESEARCH.processMonths / 8 : 0); // le creux d'un procédé coûte environ 1,5 mois de gain
  // Le bond technologique d'un conglomérat (13 décembre 2026) : Irin accepte 3 ans de remboursement, Visiwani 2, Bahari 1 (comme une société)
  if (gain * (x.profile ? { productivity: 36, workers: 24, margin: 12 }[x.profile] : 12) <= c) return 'pay';
  const keep = f.firm ? x.wagesMonth || 0 : siteWagesMonth(publicSites(entKeyOf(f))) + state.projects.filter(p => p.type === 'expand' && p.techKey && p.entType === entKeyOf(f) && !p.private && ['active', 'queued'].includes(p.status)).length * c;
  return x.cash > c + keep ? '' : 'cash';
}
// Pour adopter une amélioration, un site doit compter au moins un technicien (T) ou un ouvrier qualifié (Q) dans son effectif
const canAdopt = f => RESEARCH.adoptNeeds.some(q => (f.workers[q] || 0) >= 1);
const modernProject = (f, k) => state.projects.find(p => p.type === 'expand' && p.facilityId === f.id && p.techKey === k && ['active', 'queued'].includes(p.status));
const adoptableTechs = f => Object.keys(TECHS).filter(k => TECHS[k].type === f.type && techDone(k) && !(f.techs || {})[k] && !modernProject(f, k));
// ---------- Lot V4I-1 : équipement, chantier de modernisation, standard ----------
const equipOf = k => TECHS[k].equip || 0;                          // caisses d'outils par niveau de site
const equipOxenOf = k => (TECHS[k].equipGoods || {}).cattle || 0;   // bœufs d'attelage par niveau (la charrue)
const siteEquipTools = f => Object.values(f.techs || {}).reduce((t, a) => t + (a.equip || 0), 0);
const equipWearMonth = f => siteEquipTools(f) * RESEARCH.equipWearYear / 12; // caisses d'outils usées par mois, en plus de celles des ouvriers
// Part de l'équipement du site qui est en place (0 à 1) : l'usure de l'équipement non remplacée la fait baisser, des outils en plus la refont monter.
// Elle ne multiplie que l'effet des recherches (jamais la production de base) : sans outils, le site perd ses gains, pas sa production d'avant
const equipHave = f => f.equipHave ?? 1;
function equipWeek(f, ent, d) {
  const total = siteEquipTools(f);
  if (total <= 0) { f.equipHave = 1; return; }
  const h = equipHave(f), wear = equipWearMonth(f) / WEEKS_PER_MONTH, want = wear + (1 - h) * total;
  const reserve = ENTERPRISE.toolBufferWeeks * Object.values(f.workers || {}).reduce((t, n) => t + n, 0) * toolWear() / WEEKS_PER_MONTH; // les outils des ouvriers passent d'abord : la réserve de 4 semaines (toolBufferWeeks) est gardée
  const used = Math.min(want, Math.max(0, inputStock(f, 'tools', d) - reserve));
  if (used > 0) { d.stock.tools = (d.stock.tools || 0) - used; useInput(f, ent, 'tools', used, 'wear', d); }
  f.equipHave = Math.max(0, Math.min(1, h + (used - wear) / total));
  if (f.equipHave < 0.999) f.blockers.push(`équipement usé : ${fmt(f.equipHave * 100)} % des outils d’équipement en place, les recherches adoptées ne donnent que cette part de leur effet`);
}
// Les machines d'un site, chaque semaine (13 décembre 2026) : leur entretien (outils, planches) pris au stock payé du site ; sans lui, elles
// vieillissent deux fois plus vite ; passé leur durée de vie, elles sont usées (moitié de l'effet) jusqu'au remplacement
function machinesWeek(f, ent, d) {
  const up = machineUpkeepMonth(f);
  if (!(up.tools + up.sawnWood > 0)) return;
  const reserve = ENTERPRISE.toolBufferWeeks * Object.values(f.workers || {}).reduce((t, n) => t + n, 0) * toolWear() / WEEKS_PER_MONTH;
  let short = false;
  for (const g in up) {
    const want = up[g] / WEEKS_PER_MONTH, own = siteOwn(f);
    // un site qui produit ce bien (la scierie et ses planches) se sert d'abord dans sa production
    const self = ent && FACILITIES[f.type].output === g ? Math.min(want, Math.max(0, own[g] || 0), Math.max(0, (ent.unsold && ent.unsold[g]) || 0), Math.max(0, d.stock[g] || 0)) : 0;
    if (self > 0) { d.stock[g] -= self; ent.unsold[g] -= self; own[g] -= self; if (f.wk) f.wk.catTech += self * marketPrice(g); }
    const used = Math.min(want - self, Math.max(0, inputStock(f, g, d) - (g === 'tools' ? reserve : 0)));
    if (used > 0) { d.stock[g] = (d.stock[g] || 0) - used; useInput(f, ent, g, used, 'wear', d); }
    if (self + used < want - 1e-9) short = true;
  }
  for (const [k, a] of Object.entries(f.techs || {})) {
    if (a.kind !== 'machine' || a.covered || !MACHINES[k]) continue;
    if (short) a.machineDay = (a.machineDay ?? a.since) - 7; // sans entretien, une semaine de plus
    const life = MACHINE_CLASSES[MACHINES[k][1]].life * 365;
    a.worn = state.day - (a.machineDay ?? a.since) > life;
    if (a.worn) f.blockers.push(`${machineOf(k).name} usé${MACHINES[k][0].endsWith('s') ? 's' : ''} : l’amélioration ne donne plus que la moitié de son effet jusqu’au remplacement`);
  }
  if (short) f.blockers.push('entretien des machines incomplet (outils ou planches) : elles s’usent deux fois plus vite');
}
// L'usure des outils par ouvrier : les caisses de la forge du pays durent plus longtemps quand ses procédés sont devenus le standard (TOOL_DURABILITY)
const toolDurability = () => Object.entries(TOOL_DURABILITY).reduce((t, [k, v]) => t * (TECHS[k] && techStandard(k) ? v : 1), 1);
const toolWear = () => ENTERPRISE.toolWearPerWorkerMonth * toolDurability();
// L'entretien des machines d'un site, par mois (caisses d'outils, tonnes de planches) : leur classe, une machine par niveau
function machineUpkeepMonth(f) {
  const out = { tools: 0, sawnWood: 0 };
  for (const [k, a] of Object.entries(f.techs || {})) { const m = MACHINES[k] && MACHINE_CLASSES[MACHINES[k][1]]; if (!m || a.kind !== 'machine' || a.covered) continue; for (const g in m.upkeep) out[g] += m.upkeep[g] * (a.machines || f.level || 1) / 12; }
  return out;
}
const siteToolWearMonth = (f, crew) => crew * toolWear() + equipWearMonth(f) + machineUpkeepMonth(f).tools;
// Gain mensuel d'une recherche pour un site de niveau 1 à effectif maximal, à un prix donné (d'import pour les données, de la bourse pour le privé) :
// production en plus, intrants économisés, postes en moins (1 − 1/F) × postes × 100 ; les effets d'élevage et de forêt se comptent sur la valeur du bien
function techGainMonth(k, price = g => GOODS[g].importPrice) {
  const T = TECHS[k], def = FACILITIES[T.type], e = T.effect, ins = inputsOf(def);
  const outMonth = isWorkshop(def) ? def.crewOutputMonth * Math.floor(crewsOf(def, def.max) + 1e-9) : def.perWorkerMonth * def.max.N;
  const value = outMonth * price(def.output);
  let gain = (e.output || 0) * value;
  for (const [g, v] of Object.entries(e.inputs || {})) gain += -v * (ins[g] || 0) * outMonth * price(g);
  if (e.labor) gain += (1 - 1 / e.labor) * def.max.N * WAGES.N;
  for (const m of ['density', 'milk', 'meatHead', 'forestT']) if (e[m]) gain += e[m] * value;
  if (e.growth) gain += e.growth * RANCH.growthYear / 12 * def.max.N * RANCH.headsPerWorker * price('cattle');
  if (e.feed) gain += -e.feed * (ins.food || 0) * outMonth * price('food');
  if (e.rotation) gain += (SPACE.forestRotationYears - e.rotation) / SPACE.forestRotationYears * value;
  if (e.regrowth) gain += 0.1 * value;
  return gain;
}
const ficheValue = type => { const tpl = PROJECTS[facilityTemplate(type)], m = tpl.baseMaterials || tpl.materials;
  return Object.entries(m).reduce((t, [g, q]) => t + q * GOODS[g].importPrice, 0) + Object.values(tpl.labor).reduce((t, l, i) => t + l.monthMen * WAGES[Object.keys(tpl.labor)[i]], 0); };
// Le calcul des valeurs de TECH_EQUIP (data_research.js) : 3 mois de gain ÷ 25, plafonné à la fiche ÷ 25 pour les paliers 2 à 5 ; la charrue est fixée à 30
const techEquipCalc = k => { const T = TECHS[k], raw = techGainMonth(k) * 3 / GOODS.tools.importPrice, cap = T.stage <= 5 ? ficheValue(T.type) / GOODS.tools.importPrice : Infinity;
  return T.equipGoods ? 30 : Math.max(1, Math.round(Math.min(raw, cap))); };
// Le chantier de modernisation : les outils d'équipement (et les bœufs), 10 % des matériaux de base du bâtiment, une petite équipe
// Le chantier d'une amélioration, selon sa sorte (13 décembre 2026) : une machine par niveau et 10 % des matériaux de base (son installation) ;
// des outils à main, leurs caisses ; un ouvrage, 30 % des matériaux de base et 6 semaines de travail ; un procédé, rien (seulement les bœufs
// d'un attelage s'il en demande)
function modernSpec(f, k) {
  const tpl = PROJECTS[facilityTemplate(f.type)], lvl = f.level || 1, materials = {}, labor = {}, kind = techKind(k);
  const share = kind === 'machine' ? RESEARCH.modernMatShare : kind === 'build' ? RESEARCH.rebuildMatShare : 0, weeks = kind === 'build' ? RESEARCH.rebuildWeeks : RESEARCH.modernWeeks;
  if (share) for (const [g, q] of Object.entries(tpl.baseMaterials || tpl.materials)) { const n = Math.ceil(q * share - 1e-9); if (n > 0) materials[g] = n; }
  if (kind === 'machine') materials.machines = lvl; // une machine par niveau
  else if (kind === 'tools' && equipOf(k) > 0) materials.tools = equipOf(k) * lvl;
  for (const [g, n] of Object.entries(TECHS[k].equipGoods || {})) materials[g] = (materials[g] || 0) + n * lvl;
  if (kind !== 'process' || Object.keys(materials).length) for (const [q, n] of Object.entries(RESEARCH.modernCrew)) labor[q] = { monthMen: n * weeks / WEEKS_PER_MONTH, max: n };
  return { materials, labor };
}
const modernCost = (f, k, price = marketPrice) => { const s = modernSpec(f, k);
  return Object.entries(s.materials).reduce((t, [g, q]) => t + q * price(g), 0) + Object.entries(s.labor).reduce((t, [q, l]) => t + l.monthMen * WAGES[q], 0); };
// Ce qu'une case peut recevoir d'une pièce (t) : charrette selon la route, illimité avec une gare, un port fluvial ou un port de mer
function cellHeavyCap(c) {
  if (state.depots.some(d => d.x === c.x && d.y === c.y && (d.lineId || d.riverPort)) || allPorts().some(P => { const d = depotById(P.depotId); return d && d.x === c.x && d.y === c.y; })) return Infinity;
  return c.paved ? CART_SURFACE.paved.load : c.road ? CART_SURFACE.track.load : CART_SURFACE.offroad.load;
}
// Livrabilité de tout chantier (12 décembre 2026) : la pièce la plus lourde des machines qu'il attend (site neuf au standard du pays,
// agrandissement d'un site et ses améliorations, modernisation) doit pouvoir arriver dans sa case
// Les machines qu'un chantier attend, par amélioration : une par niveau (modernisation), une par amélioration adoptée (agrandissement),
// une par amélioration standard (site neuf)
function projectMachines(p) {
  const f = p.facilityId ? facilityById(p.facilityId) : null, tpl = PROJECTS[p.type], type = f ? f.type : tpl && tpl.effect && tpl.effect.facility, out = {};
  if (p.techKey) { if (machineOf(p.techKey)) out[p.techKey] = f ? f.level || 1 : 1; }
  else for (const k of f ? Object.keys(f.techs || {}).filter(k => machineOf(k) && !f.techs[k].covered) : type ? startMachines(type) : []) out[k] = 1;
  return out;
}
// Ce qu'une machine peut recevoir dans une case : un bateau arrive par la mer sur une case de côte
const machineDeliverable = (k, c) => { const m = machineOf(k); return !m || m.piece <= cellHeavyCap(c) + 1e-9 || (m.bySea && isCoast(c)); };
function projectDeliveryError(p) {
  if (!(p.materials && p.materials.machines > 0)) return null;
  const c = cellAt(p.x, p.y), k = c && Object.keys(projectMachines(p)).filter(x => !machineDeliverable(x, c)).sort((a, b) => machineOf(b).piece - machineOf(a).piece)[0];
  if (!k) return null;
  const t = machineOf(k).piece;
  return `${machineOf(k).name[0].toUpperCase() + machineOf(k).name.slice(1)} (« ${TECHS[k].name} ») a une pièce de ${fmt(t)} t : ${cityName(c)} ne peut pas la recevoir (une charrette y porte ${fmt(cellHeavyCap(c))} t). Il faut ${t > CART_SURFACE.track.load ? 'une route empierrée' : 'une piste'}${t > CART_SURFACE.paved.load ? ', une gare, un port fluvial ou un port de mer' : ''}.`;
}
function deliveryError(f, k) {
  const c = cellOf(f), t = machineOf(k) && machineOf(k).piece;
  if (!t || !c || machineDeliverable(k, c)) return null;
  return `L’équipement de « ${TECHS[k].name} » a une pièce de ${fmt(t)} t : ${cityName(c)} ne peut pas la recevoir (une charrette y porte ${fmt(cellHeavyCap(c))} t). Il faut une route empierrée${t > CART_SURFACE.paved.load ? ', une gare, un port fluvial ou un port de mer' : ''}.`;
}
// Un chantier refusé faute de pouvoir recevoir sa machine (13 décembre 2026, décision de l'auteur) : le site ne retente qu'au bout de 6 mois,
// et le besoin remonte au ministère des Transports (noteDeliveryNeed), qui propose la piste ou la route (dossier machineRoad)
function noteDeliveryNeed(c, piece, label) {
  if (!c || !(piece > 0)) return;
  const N = state.deliveryNeeds = state.deliveryNeeds || {}, key = c.x + ',' + c.y, e = N[key] || (N[key] = { x: c.x, y: c.y, piece: 0, labels: [], since: state.day });
  e.piece = Math.max(e.piece, piece); e.day = state.day;
  if (label && !e.labels.includes(label)) e.labels.push(label);
}
function startModernization(f, k) {
  const R = f.refused = f.refused || {};
  if (R[k] && R[k].until > state.day) return R[k].why;
  { const e = deliveryError(f, k); if (e) { R[k] = { until: state.day + RESEARCH.refusedRetryDays, why: e }; noteDeliveryNeed(cellOf(f), machineOf(k).piece, facilityName(f)); return e; } }
  const spec = modernSpec(f, k), tpl = PROJECTS[facilityTemplate(f.type)];
  if (!Object.keys(spec.materials).length) { // un changement de procédé : aucune marchandise, aucun chantier ; la production baisse d'abord
    adoptTech(f, k); addLog(`${facilityName(f)} : nouveau procédé (${TECHS[k].name.toLowerCase()}) ; la production baisse d’abord, revient à son niveau en ${fmt(RESEARCH.processMonths / 2)} mois et atteint le gain plein en ${fmt(RESEARCH.processMonths)} mois.`);
    return null;
  }
  const sp = stoneSpec(spec, stoneOfFacility(f));
  const p = newProjectRecord({ type: 'expand', name: `Modernisation : ${TECHS[k].name.toLowerCase()} (${facilityName(f)})`, ministry: tpl.ministry, x: f.x, y: f.y,
    materials: sp.materials, labor: sp.labor, stoneT: spec.materials[BUILDING.stone.infrastructure] || 0, facilityId: f.id, techKey: k });
  if (f.firm) { p.private = true; p.firmId = f.firm; p.name += ' (privé)'; } else p.entType = entKeyOf(f); // le propriétaire paie : la société, ou l'entreprise du site
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); if (f.firm) R[k] = { until: state.day + RESEARCH.refusedRetryDays, why: err }; return err; } // une société ne retente qu'au bout de 6 mois
  return null;
}
// Le chantier fini : l'équipement est en place, l'adaptation commence (pratique 0). Un bâtiment neuf du standard part à pratique 1.
function adoptTech(f, k, fresh = false) {
  f.techs = f.techs || {};
  const kind = techKind(k), lvl = f.level || 1;
  const a = f.techs[k] = { since: state.day, kind, practice: fresh ? 1 : kind === 'process' ? -1 : 0, equip: kind === 'tools' ? equipOf(k) * lvl : 0 };
  if (kind === 'machine') { a.machines = lvl; a.machineDay = state.day; }
  if (TECHS[k].equipGoods) { a.oxen = oxenTarget(f, k); a.fed = 1; a.ageDebt = 0; }
}
// Les bœufs d'attelage d'un site : ceux qui arrivent de la bourse rejoignent l'attelage, un bœuf vieilli est remplacé par un acheté (sinon l'attelage diminue),
// les vivres de la semaine sont pris au stock payé du site ; a.fed est la part nourrie
function oxenWeek(f, ent, d) {
  for (const [k, a] of Object.entries(f.techs || {})) {
    if (a.oxen === undefined) continue;
    const target = oxenTarget(f, k), arrive = Math.min(Math.floor(inputStock(f, 'cattle', d) + 1e-9), Math.max(0, Math.ceil(target - a.oxen - 1e-9)));
    if (arrive > 0) { d.stock.cattle = (d.stock.cattle || 0) - arrive; useInput(f, ent, 'cattle', arrive, 'inputs', d, 'tech'); a.oxen += arrive; }
    a.ageDebt = (a.ageDebt || 0) + a.oxen / (RESEARCH.oxLifeYears * WEEKS_PER_YEAR);
    if (a.ageDebt >= 1) {
      a.ageDebt -= 1;
      if (inputStock(f, 'cattle', d) >= 1 - 1e-9) { d.stock.cattle = (d.stock.cattle || 0) - 1; useInput(f, ent, 'cattle', 1, 'inputs', d, 'tech'); } // le bœuf de réserve prend la place
      else a.oxen = Math.max(0, a.oxen - 1);
    }
    // Une ferme nourrit ses bœufs de sa propre récolte d'abord (autoconsommation : ni achat ni vente, le coût est déjà dans sa production) ;
    // elle n'achète à la bourse que ce qui manque (8 décembre 2026, demande de l'auteur)
    const eat = a.oxen * RESEARCH.oxFoodMonth / WEEKS_PER_MONTH;
    const own = siteOwn(f), self = ent && FACILITIES[f.type].output === 'food' ? Math.min(eat, Math.max(0, own.food || 0), Math.max(0, (ent.unsold && ent.unsold.food) || 0), Math.max(0, d.stock.food || 0)) : 0;
    if (self > 0) { d.stock.food -= self; ent.unsold.food -= self; own.food -= self; if (f.wk) f.wk.catTech += self * marketPrice('food'); } // sa récolte mangée compte au prix du marché (catégories)
    const bought = Math.min(eat - self, inputStock(f, 'food', d)), got = self + bought;
    if (bought > 0) { d.stock.food = (d.stock.food || 0) - bought; useInput(f, ent, 'food', bought, 'inputs', d, 'tech'); }
    a.fed = eat > 1e-9 ? got / eat : 1;
    if (a.fed < 0.999) f.blockers.push(`attelage de la charrue : ${fmt(a.fed * 100)} des vivres des bœufs (la charrue y perd son effet)`);
    else if (target - a.oxen > 0.5) f.blockers.push(`attelage de la charrue : ${fmt(a.oxen)} bœufs sur ${fmt(target)} (l’effet reste à ${fmt(ploughEffect(f, k, a) * 100)} %)`);
  }
}
// Ce que l'équipement d'un site demande à la bourse en plus des outils : vivres et renouvellement de ses bœufs
function siteEquipNeeds(f) {
  const out = [];
  { const w = machineUpkeepMonth(f).sawnWood; if (w > 1e-6 && FACILITIES[f.type].output !== 'sawnWood') out.push({ g: 'sawnWood', flowMonthly: w, T: w / WEEKS_PER_MONTH * ENTERPRISE.toolBufferWeeks, kind: 'wear' }); } // les planches de l'entretien des machines
  for (const [k, a] of Object.entries(f.techs || {})) {
    if (a.oxen === undefined) continue;
    const short = Math.max(0, oxenTarget(f, k) - a.oxen), food = a.oxen * RESEARCH.oxFoodMonth;
    if (food > 1e-6 && FACILITIES[f.type].output !== 'food') out.push({ g: 'food', flowMonthly: food, T: food / WEEKS_PER_MONTH * ENTERPRISE.toolBufferWeeks, kind: 'inputs' }); // une ferme se nourrit de sa récolte
    if (short > 0 || a.oxen > 0) out.push({ g: 'cattle', flowMonthly: a.oxen / (RESEARCH.oxLifeYears * 12) + short / 24, T: Math.min(short, Math.ceil(oxenTarget(f, k) / 16)) + (a.oxen > 0 ? 1 : 0), kind: 'inputs' }); // l'attelage se bâtit en deux ans, par lots d'un seizième : le bœuf coûte 380
  }
  return out;
}
// Standard du pays : une recherche l'est 7 ans après sa mise au point, ou dès que 70 % des sites de ce type l'ont adoptée (acquis pour toujours)
const techStandard = k => !!techState(k).standardDay;
const standardTechs = type => Object.keys(TECHS).filter(k => TECHS[k].type === type && techStandard(k));
// Un site neuf ne commande que la machine du dernier palier devenu standard (24 décembre 2026, décision de l'auteur) : elle fait le travail de celles d'avant
const startMachines = type => { const L = standardTechs(type).filter(machineOf), top = Math.max(0, ...L.map(k => TECHS[k].stage || 0)); return L.filter(k => (TECHS[k].stage || 0) === top); };
function updateStandards() {
  let changed = false;
  for (const k in TECHS) {
    const T = TECHS[k], t = techState(k);
    if (t.standardDay || !techDone(k)) continue;
    const sites = state.facilities.filter(f => f.type === T.type && !f.ruin), share = sites.length ? sites.filter(f => (f.techs || {})[k]).length / sites.length : 0;
    const old = state.day - techDoneDay(k) >= RESEARCH.standardYears * 365;
    if (!old && (sites.length < RESEARCH.standardMinSites || share < RESEARCH.standardShare - 1e-9)) continue;
    t.standardDay = state.day; changed = true;
    addLog(`Standard : « ${T.name} » entre dans la fiche des ${FACILITIES[T.type].name.toLowerCase()}s neuves (${old ? `${fmt(RESEARCH.standardYears)} ans après sa mise au point` : `${fmt(share * 100)} % des sites l’ont adoptée`}) : un bâtiment neuf l’a d’emblée, à pratique 1, et coûte ${fmt(equipOf(k))} caisses d’outils${equipOxenOf(k) ? ` et ${fmt(equipOxenOf(k))} bœufs` : ''} de plus.`);
  }
  if (changed) applyStandards();
}
// La fiche d'un bâtiment est sa fiche de base plus les recherches du standard (les outils d'équipement, et les bœufs de la charrue) : PROJECTS[…].materials la porte
// pour tous les écrans ; un chantier déjà lancé garde la sienne (il en a copié les matériaux)
function applyStandards() {
  for (const t in FACILITIES) {
    const key = facilityTemplate(t), tpl = key && PROJECTS[key];
    if (!tpl) continue;
    if (!tpl.baseMaterials) tpl.baseMaterials = { ...tpl.materials };
    const m = { ...tpl.baseMaterials };
    for (const k of standardTechs(t)) {
      if (machineOf(k)) { if (startMachines(t).includes(k)) m.machines = (m.machines || 0) + 1; } else if (equipOf(k) > 0) m.tools = (m.tools || 0) + equipOf(k);
      for (const [g, n] of Object.entries(TECHS[k].equipGoods || {})) m[g] = (m[g] || 0) + n;
    }
    tpl.materials = m;
  }
}
// Un bâtiment neuf ouvre avec les recherches du standard, à pratique 1
const adoptStandards = f => { const S = startMachines(f.type); for (const k of standardTechs(f.type)) { adoptTech(f, k, true); if (machineOf(k) && !S.includes(k)) f.techs[k].covered = true; } }; // covered : la machine du dernier palier fait aussi ce travail, rien à entretenir ni à remplacer
// Modernisation des sites publics d'une entreprise : un petit chantier par site et par recherche, payé par l'entreprise
function modernize(type, ids = null, only = null) { // ids : les sites d'une ligne de la fiche (lot R14b) ; sans ids, tous les sites de l'entreprise ; only : une seule amélioration
  const ent = enterpriseFor(type);
  let n = 0, noForeman = 0, noRoad = 0, cost = 0, short = null;
  for (const f of publicSites(type).filter(x => !ids || ids.includes(x.id))) {
    const todo = adoptableTechs(f).filter(k => !only || k === only);
    if (todo.length && !canAdopt(f)) { noForeman++; continue; }
    for (const k of todo) {
      if (deliveryError(f, k)) { noRoad++; noteDeliveryNeed(cellOf(f), machineOf(k).piece, facilityName(f)); continue; } // sa machine ne peut pas arriver : le reste continue
      const c = modernCost(f, k);
      if (ent.cash < cost + c) { short = c; break; }
      const err = startModernization(f, k);
      if (err) return err;
      cost += c; n++;
    }
    if (short !== null) break;
  }
  const why = noForeman ? `${fmtP(noForeman)} site${noForeman > 1 ? 's' : ''} trop petit${noForeman > 1 ? 's' : ''} pour avoir un contremaître (Q) : un site garde sa vieille technique tant qu’il a ${fmt(FOREMAN.free)} ouvriers N ou moins ; il adoptera dès qu’il grandit.` : '';
  const roadWhy = noRoad ? `${fmtP(noRoad)} amélioration${noRoad > 1 ? 's' : ''} attend${noRoad > 1 ? 'ent' : ''} une piste ou une route pour recevoir sa machine : les Transports le savent.` : '';
  if (n) addLog(`${ENTERPRISES[type].name} : ${fmtP(n)} chantier${n > 1 ? 's' : ''} de modernisation lancé${n > 1 ? 's' : ''} (environ ${fmt(cost)} aux prix d’aujourd’hui, payés par l’entreprise) ; ensuite l’adaptation (les changements de procédé font d’abord baisser la production).${short !== null ? ' La trésorerie de l’entreprise ne suffit pas pour la suite.' : ''}${why ? ' ' + why : ''}${roadWhy ? ' ' + roadWhy : ''}`);
  if (n) return null;
  return short !== null ? `Trésorerie de l’entreprise insuffisante (environ ${fmt(short)} par chantier).` : why || roadWhy || 'Rien à moderniser.';
}
// Diplômés, techniciens et ouvriers libres pour la recherche (après les équipes au travail) : combien d'équipes de plus, et où en trouver
const teamsPossible = () => { const f = q => Math.floor(freeActives(q) + 1e-9); let n = 0; while (n < 50) { const S = teamCrew(n + 1, Math.min(n + 1, f('D'))); if (S.T > f('T') || S.N > f('N')) break; n++; } return n; };
const researchStaffTip = () => { const B = IMMIGRATION.bahari.mix;
  return `Une équipe : 1 D qui la dirige, 2 T et 4 N ; chaque direction qui a un programme demande aussi son directeur (D). Sans D, un T dirige, et la recherche avance moins vite. Les diplômés viennent des colons de Bahari (${fmt(B.D * 100)} % de leurs actifs) et des études à l’étranger ; les techniciens, de l’école technique, de Bahari (${fmt(B.T * 100)} %) et des contrats de Visiwani.`; };
// Ministère de la Recherche : résumé, programmes en cours, améliorations au point
function researchSummary() {
  const R = R_(), done = Object.keys(TECHS).filter(techDone), f = q => Math.floor(freeActives(q) + 1e-9), n = teamsPossible();
  const N = done.map(techNational), now = N.reduce((t, x) => t + x.now, 0), left = N.reduce((t, x) => t + x.left, 0), sites = state.facilities.filter(x => !x.ruin);
  return kpis([
    ['Améliorations au point', `${fmtP(done.length)} sur ${fmtP(Object.keys(TECHS).length)}`],
    ['Sites équipés', `${fmtP(sites.filter(x => Object.keys(x.techs || {}).length).length)} sur ${fmtP(sites.length)}`],
    ['Ce qu’elles rapportent', `${fmtSigned(Math.round(now))} / mois`, now > 0 ? 'pos' : ''],
    ['Encore à prendre', `${fmt(Math.round(left))} / mois`, left > now ? 'warn' : ''],
    ['Dépense des programmes', fmt(Math.round(R.programs.reduce((t, p) => t + (p.lastSpend || 0), 0) * WEEKS_PER_MONTH)) + ' / mois'],
  ]) + `<div title="${esc(researchStaffTip())}">${kpis([
    ['Diplômés libres (D)', fmtP(f('D')), f('D') < RESEARCH.programTeam.D ? 'warn' : ''],
    ['Techniciens libres (T)', fmtP(f('T')), f('T') < RESEARCH.programTeam.T ? 'warn' : ''],
    ['Ouvriers libres (N)', fmtP(f('N')), f('N') < RESEARCH.programTeam.N ? 'warn' : ''],
    ['Équipes de plus possibles', fmtP(n), n ? '' : 'warn'],
  ])}</div>`;
}

// Ce que la recherche demande à un site, en clair (lot V4I-1)
function equipText(k, short = false) {
  const kind = techKind(k), n = equipOf(k), ox = equipOxenOf(k), M = machineOf(k), C = MACHINES[k] && MACHINE_CLASSES[MACHINES[k][1]];
  const oxT = ox ? ` et ${fmt(ox)} bœufs` : '';
  const gear = kind === 'machine' ? `1 ${M.name} par niveau${oxT}` : kind === 'tools' ? `${fmt(n)} caisses d’outils par niveau${oxT}` : kind === 'build' ? `un ouvrage à rebâtir${oxT}` : `un changement de procédé${ox ? `, ${fmt(ox)} bœufs par niveau` : ''}`;
  if (short) return gear;
  const crew = w => `${fmt(RESEARCH.modernCrew.N)} ouvriers N pendant ${fmt(w)} semaines`;
  const body = kind === 'machine' ? `Machine : ${gear}, commandée aux Ateliers et Chantiers, installée par un chantier (${fmt(RESEARCH.modernMatShare * 100)} % des matériaux de base du bâtiment, ${crew(RESEARCH.modernWeeks)}). Elle dure ${fmt(C.life)} ans et demande chaque année ${NUM_FR.format(C.upkeep.tools)} caisse d’outils et ${NUM_FR.format(C.upkeep.sawnWood)} t de planches d’entretien ; sans entretien, elle s’use deux fois plus vite ; usée, l’amélioration ne donne que la moitié de son effet jusqu’au remplacement, que le propriétaire lance seul.`
    : kind === 'tools' ? `Outils à main : ${gear}, achetés à la bourse par un petit chantier (${crew(RESEARCH.modernWeeks)}) ; ils s’usent de ${fmt(RESEARCH.equipWearYear * 100)} % par an et se rachètent à la bourse.`
    : kind === 'build' ? `Ouvrage : ${fmt(RESEARCH.rebuildMatShare * 100)} % des matériaux de base du bâtiment et ${crew(RESEARCH.rebuildWeeks)}, achetés et payés par le propriétaire du site.`
    : `Changement de procédé : aucune marchandise${ox ? ' (sauf les bœufs de l’attelage)' : ''}, mais la production baisse d’abord (jusqu’à ${pctText(-RESEARCH.processDip * techGainShare(k))}), revient à son niveau en ${fmt(RESEARCH.processMonths / 2)} mois et atteint le gain plein en ${fmt(RESEARCH.processMonths)} mois.`;
  const ramp = kind === 'process' ? '' : ` Ensuite ${fmt(RESEARCH.practiceMonths)} mois d’adaptation (pratique de 0 à 100 %).`;
  return body + ramp + ` Payé par le propriétaire du site.${ox ? ` Chaque bœuf mange ${NUM_FR.format(RESEARCH.oxFoodMonth)} sac de vivres par mois et se renouvelle en ${fmt(RESEARCH.oxLifeYears)} ans (achetés à la bourse) ; sans son troupeau, la charrue ne donne que +${fmt(TECHS[k].effectNoOxen * 100)} %.` : ''}`;
}
