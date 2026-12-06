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
const stageBefore = k => Math.max(0, ...Object.values(TECHS).filter(T => T.tree === TECHS[k].tree && T.stage < TECHS[k].stage).map(T => T.stage)) || null;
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
  e.labor ? `postes ÷ ${fmt(e.labor)} : même production avec moins d’ouvriers` : '',
  ...Object.entries(e.inputs || {}).map(([g, v]) => `${fmt(v * 100)} % ${ofGood(g)} par unité`),
  e.density ? `${pctText(e.density)} de têtes par hectare` : '',
  e.growth ? `croît ${pctText(e.growth)}` : '',
  e.feed ? `vivres par tête ${pctText(e.feed)}` : '',
  e.milk ? `lait ${pctText(e.milk)} par tête` : '',
  e.meatHead ? `viande par tête ${pctText(e.meatHead)}` : '',
  e.forestT ? `bois par hectare ${pctText(e.forestT)}` : '',
  e.rotation ? `rotation de la forêt ramenée à ${fmt(e.rotation)} ans` : '',
].filter(Boolean).join(', ');
// Effet des améliorations adoptées par un site, au rendement atteint par la pratique (50 % → 100 %). Toutes suivent la pratique :
// facteur atteint = 1 + effet × pratique. labor : les postes du site sont divisés par r.labor (maxOf), la production par ouvrier (r.output)
// multipliée d'autant ; density, growth, feed, milk, meatHead, forestT : multiplicateurs ; rotation : années de la forêt (la plus courte)
function techEffects(f) {
  const r = { output: 1, inputs: {}, labor: 1, density: 1, growth: 1, feed: 1, milk: 1, meatHead: 1, forestT: 1, rotation: SPACE.forestRotationYears };
  for (const [k, a] of Object.entries(f.techs || {})) {
    const e = TECHS[k].effect, y = a.practice;
    if (e.output) r.output *= 1 + e.output * y;
    if (e.labor) { const x = 1 + (e.labor - 1) * y; r.labor *= x; r.output *= x; }
    for (const m of ['density', 'growth', 'feed', 'milk', 'meatHead', 'forestT']) if (e[m]) r[m] *= 1 + e[m] * y;
    if (e.rotation) r.rotation = Math.min(r.rotation, SPACE.forestRotationYears + (e.rotation - SPACE.forestRotationYears) * y);
    for (const [g, v] of Object.entries(e.inputs || {})) r.inputs[g] = (r.inputs[g] || 1) * (1 + v * y);
  }
  return r;
}
// Facteur de main-d'œuvre atteint par un site (1 sans recherche de main-d'œuvre) : produit de 1 + (F − 1) × pratique
const laborFactor = f => { let x = 1; for (const [k, a] of Object.entries(f.techs || {})) { const F = TECHS[k].effect.labor; if (F) x *= 1 + (F - 1) * a.practice; } return x; };
function practiceTechs(f, active) {
  if (!active) return;
  for (const a of Object.values(f.techs || {})) a.practice = Math.min(1, a.practice + (1 - RESEARCH.startYield) / (RESEARCH.practiceMonths * WEEKS_PER_MONTH));
}
// Un programme (choix fondateurs revus, lot 2) : une quantité de travail (l'effort qui reste), menée par 1, 2 ou 3 équipes, à un
// rythme (normal, urgent, très urgent). Une équipe seule au rythme normal coûte ses salaires (RESEARCH.programTeam) et ses essais
// (l'effort étalé sur le rythme normal), achetés en outils et en biens de consommation. Avec plus d'équipes, le temps ne baisse que
// jusqu'à RESEARCH.teamTime (elles refont en partie les mêmes essais). L'urgence : le même travail en moins de semaines, avec les
// mêmes équipes, payé en heures supplémentaires et en prime de stress, et des biens achetés d'un coup (RESEARCH.paces).
const nominalWeeks = k => TECHS[k].months * WEEKS_PER_MONTH;
const maxTeams = () => RESEARCH.teamTime.length;
const paceOf = id => RESEARCH.paces[id] || RESEARCH.paces.normal;
const trialsWeek = k => TECHS[k].effort / nominalWeeks(k);                 // essais d'une équipe au rythme normal, par semaine (valeur au prix mondial)
const programTeamWageWeek = () => Object.entries(RESEARCH.programTeam).reduce((t, [q, n]) => t + n * WAGES[q], 0) / WEEKS_PER_MONTH;
// Salaire d'une équipe par semaine, en part du salaire normal : les heures normales, les heures supplémentaires (le même travail en
// moins de semaines, payées avec la majoration) et la prime de stress
const paceWage = P => ({ base: 1, overtime: (1 / P.time - 1) * (1 + RESEARCH.overtimePremium), stress: P.stress });
const paceWageFactor = P => { const w = paceWage(P); return w.base + w.overtime + w.stress; };
const programRate = (k, n, pace = 'normal') => n > 0 ? trialsWeek(k) / RESEARCH.teamTime[Math.min(n, maxTeams()) - 1] / paceOf(pace).time : 0; // points par semaine
const learnRate = k => (R_().learn[TECHS[k].type] || 0); // points d'apprentissage par semaine (moyenne récente)
// Biens des essais pour une valeur d'effort (au prix mondial), achats massifs de l'urgence compris
const trialGoodsFor = (value, pace = 'normal') => Object.fromEntries(Object.entries(RESEARCH.trialGoods).map(([g, sh]) => [g, value * sh * (1 + paceOf(pace).bulk) / GOODS[g].importPrice]));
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
  if (!d && create) { d = { id: state.nextId++, name: `Recherche ${cellName(c)}`, x: c.x, y: c.y, stock: {} }; state.depots.push(d); R.depotId = d.id; }
  return d || null;
}
function researchStores() {
  // lot V4E : un bâtiment public n'a pas de stock hors de son dépôt : la centrale d'achat public lui livre ses biens, il ne prend plus dans les entrepôts
  return [researchDepot()].filter(Boolean);
}
const trialPrice = g => priceNear(researchCell(), g); // prix d'aujourd'hui, au plus cher à portée (producteurs ou Société nationale)
// Avec n équipes et un rythme : semaines jusqu'au bout (la pratique continue d'aider) et ce que cela coûte, poste par poste
function programPlan(k, n, pace = 'normal') {
  const P = paceOf(pace), rate = programRate(k, n, pace), weeks = techLeft(k) / Math.max(1e-9, rate + learnRate(k));
  const W = programTeamWageWeek() * n * weeks, w = paceWage(P);
  const base = W * w.base, overtime = W * w.overtime, stress = W * w.stress, wages = base + overtime + stress;
  const goods = trialGoodsFor(weeks * trialValueWeek(k, n, pace), pace);
  const goodsCost = Object.entries(goods).reduce((t, [g, q]) => t + q * trialPrice(g), 0);
  return { teams: n, pace, weeks, months: weeks / WEEKS_PER_MONTH, base, overtime, stress, wages, goods, goodsCost,
    bulkCost: goodsCost * P.bulk / (1 + P.bulk), cost: wages + goodsCost };
}
const programCost = (k, n, pace) => programPlan(k, n, pace).cost;
// ETA d'un programme (ou de la pratique seule), en semaines
function techEtaWeeks(k, prog = R_().programs.find(p => p.tech === k)) {
  const left = techLeft(k);
  if (left <= 0) return 0;
  const rate = learnRate(k) + (prog ? programRate(k, prog.teams, prog.pace) : 0);
  return rate > 0 ? left / rate : Infinity;
}
const paceLabel = id => paceOf(id).name.toLowerCase();
// État d'un programme en quelques mots : équipes, rythme, et ce qui le freine (gens, biens des essais)
const programStatus = prog => prog.paused ? `<span class="warn">arrêté : ${prog.paused}</span>`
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
  if (annualCapLeft('research') <= 0) return `Plafond annuel de la recherche atteint (${fmt(annualCapState('research').spent)} dépensés sur ${fmt(annualCapState('research').cap)}) : aucun nouveau programme avant le 1er janvier (Finances › Budget › Plafonds annuels).`;
  const plan = programPlan(k, n, pace);
  const p = { id: state.nextId++, tech: k, teams: n, pace, startDay: state.day, spent: 0, cost: plan.cost };
  R_().programs.push(p);
  researchDepot(true);
  addLog(`${bureauName(techMinistry(k))} : programme de recherche « ${TECHS[k].name} » lancé avec ${teamsLabel(n)}, rythme ${paceLabel(pace)} (fin estimée ${etaWeeksText(plan.weeks)}, coût estimé ${fmt(plan.cost)}).`);
  return null;
}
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
const etaWeeksText = w => !isFinite(w) || w > 5200 ? 'jamais à ce rythme' : `le ${shortDate(state.day + Math.round(w * 7))}`;
// Chaque semaine : l'apprentissage (production du secteur) et les programmes font avancer les améliorations
// Actifs libres pour l'équipe d'un programme : après l'administration, les exploitations, le corps, les chantiers privés et les commerçants
const freeForResearch = q => Math.max(0, availableLabor(q) - corpsAtWork(q) - ((state.privateBuilders || {})[q] || 0) - merchantJobs(q) - districtJobs(q));
const QNAMES_FREE = { D: 'pas de diplômé (D) libre', T: 'pas de technicien (T) libre', Q: 'pas d’ouvrier qualifié (Q) libre', N: 'pas d’ouvrier (N) libre' };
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
  // Chaque programme emploie ses équipes (1 D, 2 T, 4 N chacune), prises sur les actifs libres : il travaille avec celles qu'on
  // peut pourvoir, et se met en pause s'il n'en pourvoit aucune. Ses essais prennent des outils et des biens de consommation aux
  // entrepôts à portée du Bureau de la recherche : s'ils manquent, l'équipe attend (payée) et le programme avance d'autant moins.
  const staff = state.researchStaff = {};
  const free = Object.fromEntries(QS.map(q => [q, Math.floor(freeForResearch(q) + 1e-9)]));
  if (R.programs.length) researchDepot(true);
  const stores = R.programs.length ? researchStores() : [];
  const freeAt = g => stores.reduce((t, w) => t + Math.max(0, freeStock(w, g)), 0);
  for (const p of R.programs) {
    const k = p.tech, left = techLeft(k);
    if (left <= 0) continue;
    // Lot R8 : plafond annuel de la recherche atteint : le programme est suspendu, ses équipes rendues, jusqu'au 1er janvier
    if (annualCapLeft('research') <= 0) { p.paused = 'plafond annuel de la recherche atteint (reprise au 1er janvier)'; p.staffed = false; p.working = 0; p.waiting = null; annualCapState('research').paused = (annualCapState('research').paused || 0) + 1; continue; }
    const can = Math.min(p.teams, ...Object.entries(RESEARCH.programTeam).map(([q, n]) => Math.floor((free[q] || 0) / n)));
    const miss = Object.entries(RESEARCH.programTeam).find(([q, n]) => (free[q] || 0) < n * p.teams);
    p.short = can < p.teams && can > 0 ? `${fmt(can)} équipe${can > 1 ? 's' : ''} sur ${fmt(p.teams)} : ${QNAMES_FREE[miss[0]]}` : null;
    if (can <= 0) { p.paused = QNAMES_FREE[miss[0]]; p.staffed = false; p.working = 0; p.waiting = null; continue; }
    const P = paceOf(p.pace), rate = programRate(k, can, p.pace);
    const share = Math.min(1, left / rate);         // la dernière semaine n'est payée qu'au prorata du travail qui restait
    const need = trialGoodsFor(trialValueWeek(k, can, p.pace) * share, p.pace);
    const avail = Object.fromEntries(Object.keys(need).map(g => [g, freeAt(g)]));
    let got = 1;
    for (const g in need) if (need[g] > 1e-9) got = Math.min(got, avail[g] / need[g]);
    const wages = can * programTeamWageWeek() * paceWageFactor(P) * share;
    const estGoods = Object.entries(need).reduce((t, [g, q]) => t + q * got * trialPrice(g), 0);
    if (estGoods + wages > spendableCapital()) { p.paused = 'trésorerie insuffisante'; p.staffed = false; p.working = 0; p.waiting = null; continue; }
    p.paused = null;
    p.staffed = true;
    p.working = can;
    for (const [q, n] of Object.entries(RESEARCH.programTeam)) { free[q] -= n * can; staff[q] = (staff[q] || 0) + n * can; }
    // Les biens des essais : achetés à leurs propriétaires (producteurs, Société nationale) dans les entrepôts à portée
    let paid = 0;
    for (const g in need) {
      let q = need[g] * got;
      gflow(g, 'state', q);
      gflow(g, 'research', q); // les essais de la recherche : part « intrants » des biens hybrides
      for (const w of stores) {
        const take = Math.min(q, Math.max(0, freeStock(w, g)));
        if (take <= 1e-9) continue;
        w.stock[g] -= take;
        paid += buyGoods(g, take, w);
        q -= take;
        if (q <= 1e-9) break;
      }
    }
    flow('stateBuys', paid);
    const lack = Object.keys(need).filter(g => need[g] > 1e-9 && avail[g] < need[g] - 1e-6);
    p.waiting = got < 0.999 ? `manque ${lack.map(g => GOODS[g].name.toLowerCase()).join(' et ') || 'de biens'} : ${fmt(got * 100)} % des essais de la semaine` : null;
    state.pendingOther += wages;  // salaires des équipes, primes comprises (payés par le Trésor) : des gens du pays
    p.spent += paid + wages;
    noteAnnualCapSpend('research', paid + wages);
    p.wagesPaid = (p.wagesPaid || 0) + wages;
    p.goodsPaid = (p.goodsPaid || 0) + paid;
    p.lastSpend = paid + wages;
    const points = rate * share * got;
    techState(k).points += points;
    techState(k).funded = (techState(k).funded || 0) + points;
  }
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
  // Les sociétés privées modernisent d'elles-mêmes quand leur caisse le permet
  // (il leur faut un contremaître (Q) ou un technicien (T) sur le site ; elles n'embauchent plus de Q pour cela : lot R6)
  for (const f of state.facilities.filter(x => x.firm && !x.ruin)) {
    const x = firmById(f.firm);
    if (!adoptableTechs(f).length || !x || x.closed) continue;
    if (!canAdopt(f)) continue; // lot R6 : un site de 10 N ou moins n'a pas de contremaître et garde sa vieille technique
    for (const k of adoptableTechs(f)) {
      const c = adoptCost(f);
      if (x.cash > c + (x.wagesMonth || 0)) { x.cash -= c; toHH('wages', c); adoptTech(f, k); }
    }
  }
}
// Pour adopter une amélioration, un site doit compter au moins un technicien (T) ou un ouvrier qualifié (Q) dans son effectif
const canAdopt = f => RESEARCH.adoptNeeds.some(q => (f.workers[q] || 0) >= 1);
// Formation des ouvriers : pendant 4 semaines après une adoption, le site produit 25 % de moins
const trainingUntil = f => Math.max(0, ...Object.values(f.techs || {}).map(a => a.since + RESEARCH.trainingWeeks * 7));
const trainingFactor = f => state.day < trainingUntil(f) ? 1 - RESEARCH.trainingCut : 1;
const adoptableTechs = f => Object.keys(TECHS).filter(k => TECHS[k].type === f.type && techDone(k) && !(f.techs || {})[k]);
const adoptCost = f => RESEARCH.adoptCost * (f.level || 1);
function adoptTech(f, k) {
  f.techs = f.techs || {};
  f.techs[k] = { since: state.day, practice: RESEARCH.startYield };
}
// Modernisation des sites publics d'une entreprise : son entreprise paie les artisans du pays
function modernize(type, ids = null) { // ids : les sites d'une ligne de la fiche (lot R14b) ; sans ids, tous les sites de l'entreprise
  const ent = enterpriseFor(type);
  let n = 0, cost = 0, noForeman = 0; const blocked = [];
  for (const f of publicSites(type).filter(x => !ids || ids.includes(x.id))) {
    if (adoptableTechs(f).length && !canAdopt(f)) { noForeman++; continue; }
    for (const k of adoptableTechs(f)) {
      const c = adoptCost(f);
      if (ent.cash < c) return n ? `${fmtP(n)} adoptions faites ; la trésorerie de l’entreprise ne suffit pas pour la suite.` : `Trésorerie de l’entreprise insuffisante (${fmt(c)} par site).`;
      ent.cash -= c; toHH('wages', c); bookAdd(ent, 'modern', c); cost += c; n++;
      adoptTech(f, k);
    }
  }
  const why = noForeman ? `${fmtP(noForeman)} site${noForeman > 1 ? 's' : ''} trop petit${noForeman > 1 ? 's' : ''} pour avoir un contremaître (Q) : un site garde sa vieille technique tant qu’il a ${fmt(FOREMAN.free)} ouvriers N ou moins ; il adoptera dès qu’il grandit.` : '';
  if (n) addLog(`${ENTERPRISES[type].name} : ${fmtP(n)} modernisation${n > 1 ? 's' : ''} de site (${fmt(cost)}) ; ${fmt(RESEARCH.trainingWeeks)} semaines de formation à −${fmt(RESEARCH.trainingCut * 100)} %, puis rendement à ${fmt(RESEARCH.startYield * 100)} %, et 100 % avec la pratique.${why ? ' ' + why : ''}`);
  const bl = blocked.length ? `${blocked[0][0].toUpperCase()}${blocked[0].slice(1)}${blocked.length > 1 ? ` (et ${fmt(blocked.length - 1)} autre${blocked.length > 2 ? 's' : ''} site${blocked.length > 2 ? 's' : ''})` : ''}.` : '';
  return n ? null : why || bl || 'Rien à moderniser.';
}
// Veille technologique d'un ministère : les améliorations dont il a la tutelle (lancement des programmes ici aussi),
// et ce qui vient d'aboutir ailleurs dans le pays
function watchHtml(id) {
  const mine = Object.keys(TECHS).some(k => techMinistry(k) === id);
  let html = mine ? researchHtml(id) : '<h3>Veille technologique</h3>' + note('Aucune amélioration ne relève de ce ministère pour l’instant.');
  const R = R_();
  const recent = Object.keys(TECHS).filter(techDone).sort((a, b) => techDoneDay(b) - techDoneDay(a)).slice(0, 5);
  if (!mine) {
    html += `<p>Dans le pays : ${fmt(Object.keys(TECHS).filter(techDone).length)} améliorations au point sur ${fmt(Object.keys(TECHS).length)}, ${fmt(R.programs.length)} programme${R.programs.length > 1 ? 's' : ''} en cours.</p>`;
    if (recent.length) html += '<ul class="list">' + recent.map(k => `<li>${TECHS[k].name} (${FACILITIES[TECHS[k].type].name.toLowerCase()}) : au point le ${shortDate(techDoneDay(k))}</li>`).join('') + '</ul>';
  }
  return html + `<p>${button('open-bureau', 'Toutes les recherches (ministère de la Recherche)', 'data-id="research"')}</p>`;
}
// Diplômés, techniciens et ouvriers libres pour la recherche (après les équipes au travail) : combien d'équipes de plus, et où en trouver
const teamsPossible = () => Math.max(0, Math.min(...Object.entries(RESEARCH.programTeam).map(([q, n]) => Math.floor(freeActives(q) / n + 1e-9))));
function researchStaffText() {
  const B = IMMIGRATION.bahari.mix, f = q => fmtP(Math.floor(freeActives(q) + 1e-9)), n = teamsPossible();
  return `Libres aujourd’hui : diplômés (D) ${f('D')}, techniciens (T) ${f('T')}, ouvriers (N) ${f('N')} ; de quoi pourvoir ${n ? `${fmt(n)} équipe${n > 1 ? 's' : ''} de plus` : 'aucune équipe de plus'} `
    + `(une équipe : ${Object.entries(RESEARCH.programTeam).map(([q, k]) => `${fmtP(k)} ${q}`).join(', ')}). Où en trouver : les diplômés n’arrivent qu’avec les colons de Bahari (${fmt(B.D * 100)} % de leurs actifs) ; `
    + `les techniciens avec eux (${fmt(B.T * 100)} %) et par le quota d’ouvriers qualifiés Q sous contrat de Visiwani (Intérieur › Immigration) ; la politique d’immigration « Qualifiée » (choix fondateur de l’Intérieur) double la part des Q, T et D parmi les colons.`;
}
// Ministère de la Recherche : résumé, programmes en cours, améliorations au point
function researchSummary() {
  const R = R_(), done = Object.keys(TECHS).filter(techDone);
  const spentMonth = R.programs.reduce((t, p) => t + (p.lastSpend || 0), 0) * WEEKS_PER_MONTH;
  let html = kpis([
    ['Améliorations au point', `${fmt(done.length)} sur ${fmt(Object.keys(TECHS).length)}`],
    ['Programmes en cours', fmt(R.programs.length)],
    ['Dépense des programmes', fmt(spentMonth) + ' / mois'],
    ['Sites modernisés', fmt(state.facilities.filter(f => Object.keys(f.techs || {}).length).length)],
    ['Équipes de plus possibles', fmt(teamsPossible())],
  ]);
  html += `<p>${researchStaffText()}</p>`;
  // Programmes et améliorations au point : sur la page « Arbres » (une information n'apparaît qu'une fois)
  return html;
}

// Ce qui avance, comme la liste des chantiers : programmes payés et apprentissage seul
function researchRunningTable(keys, showTutelle) {
  const R = R_();
  let html = `<table class="grid"><tr><th>Amélioration</th>${showTutelle ? '<th>Tutelle</th>' : ''}<th>État</th><th>Avancement</th><th>Fin</th><th>Apprentissage</th><th>Dépensé</th><th></th></tr>`;
  for (const k of keys) {
    const T = TECHS[k], t = techState(k), prog = R.programs.find(p => p.tech === k);
    const status = prog ? programStatus(prog) : 'apprentissage seul';
    html += `<tr><td><b>${T.name}</b><br><small>${FACILITIES[T.type].name} · ${techEffectText(T.effect)}</small></td>${showTutelle ? `<td>${bureauName(techMinistry(k))}</td>` : ''}`
      + `<td>${status}</td><td>${bar(Math.min(1, t.points / T.effort))}</td><td>${etaWeeksText(techEtaWeeks(k, prog || null))}</td>`
      + `<td>${fmt(learnRate(k) * WEEKS_PER_MONTH)} / mois</td><td>${prog ? `${fmt(prog.spent)} sur ${fmt(prog.cost)} prévus` : '—'}</td>`
      + `<td>${prog ? button('research-stop', 'Arrêter', `data-tech="${k}"`) : ''}</td></tr>`;
  }
  return html + '</table>';
}

// Améliorations au point : adoption site par site
function researchDoneTable(keys, showTutelle) {
  let html = `<table class="grid"><tr><th>Amélioration</th>${showTutelle ? '<th>Tutelle</th>' : ''}<th>Au point le</th><th>Sites</th><th>Rendement</th><th></th></tr>`;
  for (const k of keys) {
    const T = TECHS[k], sites = state.facilities.filter(f => f.type === T.type && !f.ruin), adopted = sites.filter(f => (f.techs || {})[k]);
    const canAdopt = publicSites(T.type).some(f => !f.ruin && !(f.techs || {})[k]);
    html += `<tr><td><b>${T.name}</b><br><small>${FACILITIES[T.type].name} · ${techEffectText(T.effect)}</small></td>${showTutelle ? `<td>${bureauName(techMinistry(k))}</td>` : ''}`
      + `<td>${shortDate(techDoneDay(k))}</td><td>${fmt(adopted.length)} sur ${fmt(sites.length)}</td>`
      + `<td>${adopted.length ? adopted.map(f => fmt(f.techs[k].practice * 100) + ' %').join(', ') : '—'}</td>`
      + `<td>${canAdopt ? button('modernize', `Moderniser (${fmt(RESEARCH.adoptCost)} par site et niveau)`, `data-type="${T.type}"`) : ''}</td></tr>`;
  }
  return html + '</table>';
}

// Page « Recherche » : comme les Chantiers, ce qui est en cours, un catalogue pour lancer un programme, ce qui est au point
function researchHtml(ministry, title = ministry ? 'Veille technologique' : 'Toutes les améliorations') {
  const R = R_();
  const keys = Object.keys(TECHS).filter(k => !ministry || techMinistry(k) === ministry);
  if (ministry && !ministryActive(ministry)) return `<h3>${title}</h3>` + note('Le ministère n’existe pas encore.');
  if (!keys.length) return `<h3>${title}</h3>`;
  const showTutelle = !ministry;
  const running = keys.filter(k => !techDone(k) && (R.programs.some(p => p.tech === k) || (learnsNow(k) && learnRate(k) > 0)));
  const done = keys.filter(techDone);
  const open = keys.filter(k => !techDone(k) && !R.programs.some(p => p.tech === k));

  let html = kpis([
    ['En cours', fmt(running.length)],
    ['À lancer', fmt(open.filter(techAvailable).length)],
    ['Au point', `${fmt(done.length)} sur ${fmt(keys.length)}`],
  ]);
  html += '<h3>En cours</h3>' + (running.length ? researchRunningTable(running, showTutelle)
    : note('Rien n’avance : aucun programme, et aucun secteur ne produit assez pour apprendre seul.'));

  // Catalogue : une carte par amélioration à lancer, filtrable par secteur
  html += '<h3>Lancer un programme</h3>';
  if (!open.length) html += note('Toutes les améliorations sont lancées ou au point.');
  else {
    const sectors = [...new Set(open.map(k => TECHS[k].type))];
    const filter = sectors.includes(ui.researchFilter) ? ui.researchFilter : '';
    html += `<div class="form">Secteur ${button('research-filter', 'tout', `data-filter="" class="${filter ? '' : 'active'}"`)} ${sectors.map(t => button('research-filter', FACILITIES[t].name, `data-filter="${t}" class="${filter === t ? 'active' : ''}"`)).join(' ')}</div>`;
    if (!hqBuilt('research')) html += note(`Programmes impossibles tant que le ${PROJECTS.hqResearch.name.toLowerCase()} n’est pas bâti ; l’apprentissage continue.`);
    html += '<div class="catalog">';
    for (const k of open.filter(k => !filter || TECHS[k].type === filter).sort((a, b) => techAvailable(b) - techAvailable(a))) html += techCardHtml(k, false, showTutelle);
    html += '</div>';
  }

  html += '<h3>Au point</h3>' + (done.length ? researchDoneTable(done, showTutelle) : note('Aucune pour l’instant.'));
  return html + note(`Pas de points de recherche communs : chaque amélioration avance par l’apprentissage (${fmt(RESEARCH.learnShare * 100)} % de la valeur produite par son secteur va à la première amélioration disponible) et par un programme, mené par 1 à ${fmt(maxTeams())} équipes, à un rythme normal, urgent ou très urgent : une équipe seule au rythme normal coûte le moins ; plus d’équipes vont plus vite mais coûtent plus au total (elles refont en partie les mêmes essais), l’urgence aussi (heures supplémentaires, prime de stress, achats massifs). Les essais prennent des outils et des biens de consommation aux entrepôts à portée du Bureau de la recherche. Une amélioration au point s’adopte site par site (modernisation, payée par l’entreprise ; les sociétés privées le font d’elles-mêmes) ; son rendement part de ${fmt(RESEARCH.startYield * 100)} % et monte à 100 % en ${fmt(RESEARCH.practiceMonths)} mois d’activité (adaptation au climat tropical).`);
}
