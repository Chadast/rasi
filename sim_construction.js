'use strict';
// Rasi – construction : file des chantiers des Travaux publics, camps, lancement, avancement, ouvriers et matériaux des chantiers.

// ---------- File des chantiers des Travaux publics (maître d'œuvre) ----------
// Les ministères commandent (maîtres d'ouvrage) ; les Travaux publics exécutent, dans l'ordre de priorité réglé par le joueur
const publicWork = p => !selfBuilt(p) && p.type !== 'segment';
const prioOf = p => p.priority ?? p.id;
const worksOrder = () => state.projects.filter(p => publicWork(p) && (p.status === 'active' || p.status === 'queued')).sort((a, b) => prioOf(a) - prioOf(b));
// Les entreprises seules (loi sur la construction) : la régie n'a plus d'équipe à elle. Elle ne garde un technicien et des ouvriers que le temps des chantiers
// déjà commencés et de ceux que personne n'a voulus ; la page du corps disparaît (25 décembre 2026, décision de l'auteur)
const corpsGone = () => founded('works') && (worksLaw() === 'entreprises' || !!worksOffice()); // et dès que l'Office de construction existe
const regieLeft = () => worksOrder().filter(p => !p.btp && !p.tender && (p.status === 'active' || p.noBid > state.day));
const worksTechsKept = () => corpsGone() ? Math.min(state.worksTechs || 0, regieLeft().length) : state.worksTechs || 0;
const crewSize = () => hqBuilt('works') ? WORKS.crewPerSiteHq : WORKS.crewPerSite;
function worksSlots() {
  const fillT = state.labor ? state.labor.fill.T ?? 1 : 1;
  const techs = Math.floor(worksTechsKept() * fillT + 1e-9);          // techniciens présents (postes pourvus)
  const budget = Math.floor(techs * funded('works') + 1e-9);                  // techniciens payés si le budget suit
  const crews = Math.floor(corpsWanted('N') / crewSize());                    // une équipe du corps par chantier
  const n = Math.min(techs, budget, crews) + (budget > 0 ? fxA('worksSlots') : 0); // les entrepreneurs encadrent des chantiers en plus
  const why = corpsGone() ? '' : n >= techs && n >= crews && n >= budget ? '' : techs <= crews && techs <= budget ? 'manque de techniciens'
    : budget <= crews ? 'manque de budget' : 'manque d’ouvriers';
  return { techs, budget, crews, n, why };
}
// Lance les chantiers en attente tant qu'il reste de la place, dans l'ordre de priorité
function startQueued() {
  roadsTidy(); fiveSweep(); // ce que le pays peut porter (sim_quinquennat.js)
  const slots = worksSlots();
  let running = worksOrder().filter(p => p.status === 'active' && !(p.hold && p.hold.kind === 'plan')).length; // suspendu jusqu'au 1er janvier : sa place se libère
  const openRoom = Object.fromEntries(workEnvs().map(k => [k, tresOpenRoom(k)])); const noFunds = state.fundsShort || heldProjects('treasury').length > 0; // défaut du Trésor : rien ne démarre tant que des chantiers attendent des fonds
  for (const p of worksOrder()) {
    if (p.status !== 'queued') continue;
    if (waitsRoad(p)) { const r = projectById(p.waitRoad); p.blockers = [`attend sa piste (${fmtP((r.progress || 0) * 100)} %) : il démarre quand elle arrive`]; continue; }
    if (p.tender) continue; // ses offres arrivent
    if (p.fiveHold) continue; // un secrétaire le retient
    if (worksOffice()) { if (!/^attend|^appel d’offres|^offres|terrain|tracé/.test(p.blockers[0] || '')) p.blockers = [noFunds ? 'attend des fonds : le compte Investissement est vide' : stateOwn(p) ? 'attend l’Office de construction' : 'attend son appel d’offres']; continue; }
    if ((worksLaw() === 'entreprises' || tenderDue(p) && (cellsLiveIn(projectRegion(p)) > 0 || batchOf(p) && !state.worksCells)) && !(p.noBid > state.day)) { if (!/^appel d’offres|^offres/.test(p.blockers[0] || '')) p.blockers = [noFunds ? 'attend des fonds : le compte Investissement est vide' : worksCapLeft(p) <= 0 ? `attend de l’argent : caisse vide (${envIn(p)})` : cellsLiveIn(projectRegion(p)) ? 'attend une place dans une cellule de marchés publics' : 'attend une cellule de marchés publics dans sa région']; continue; } // la loi, ou plus de 5 000 : un appel d'offres ; la régie reprend ce que personne ne veut, et ce qu'aucune cellule ne peut suivre
    if (noFunds) { p.blockers = ['en file d’attente : fonds (compte Investissement vide, des chantiers suspendus attendent avant lui)']; continue; }
    if (worksCapLeft(p) <= 0) { p.blockers = [`en file d’attente : caisse vide (${envIn(p)})`]; continue; }
    if (ministryPaused(p.ministry)) { p.blockers = [`en file d’attente : ministère en pause jusqu’au ${shortDate(state.pauses[p.ministry])}`]; continue; }
    if (running >= slots.n) { p.blockers = [corpsGone() ? 'aucune entreprise n’en veut : les Travaux publics cherchent un technicien pour le prendre' : `en file d’attente : ${fmt(slots.n)} chantier${slots.n > 1 ? 's' : ''} à la fois (${slots.why || 'toutes les places sont prises'})`]; continue; }
    const month = projectMonthNeed(p); if (month > openRoom[workEnv(p)]) { p.blockers = [`en file d’attente : la caisse (${envIn(p)}) ne couvre pas son premier mois (${fmt(Math.round(month))})`]; continue; }
    const err = launchProject(p, true);
    if (err) { p.blockers = [err]; continue; }
    openRoom[workEnv(p)] -= month; delete p.tender; running++;
  }
}
// Changer l'ordre de la file : monter ou descendre d'un rang
function moveInQueue(p, dir, toTop) {
  const list = worksOrder();
  list.forEach((x, i) => { x.priority = i + 1; });
  const i = list.indexOf(p), j = toTop ? 0 : i + dir; // lot R14b : Maj ou Ctrl + ↑ met le chantier en tête
  if (toTop && i > 0) { list.splice(i, 1); list.unshift(p); list.forEach((x, k) => { x.priority = k + 1; }); return null; }
  if (i < 0 || j < 0 || j >= list.length) return 'Déjà en tête ou en fin de file.';
  [list[i].priority, list[j].priority] = [list[j].priority, list[i].priority];
  return null;
}

// Besoin mensuel de fonctionnement d'un ministère
function opexNeed(id) {
  const o = MINISTRY_OPEX[id];
  if (!o || (!ministryActive(id) && id !== 'defense')) return 0; // la Défense paie ses corps dès 1860, avant son siège
  let m = 0;
  const live = founded(id); // v3 : un ministère non fondé n'a ni personnel ni équipes (il ne paie que ses ouvrages)
  if (live) { const c = crewOf(id); for (const q in c) m += c[q] * WAGES[q] * civilPay(); }
  if (o.corps) for (const q in state.corps) m += corpsPayroll(q) * corpsWage(q); // payé au chantier : les seuls appelés
  if (o.offices) m += state.offices.filter(x => !x.district && OFFICE_TYPES[x.type].ministry === id).reduce((s, x) => s + officeOpex(x), 0) * fxM('officeOpex') * civilPay(); // loi sur la fonction publique
  if (o.carts && !state.snt) m += totalCarts() * TRANSPORT.driverWageMonth; // la société de transport paie ses charretiers
  if (o.ports) m += allPorts().reduce((t, P) => t + QUAY.opexMonth * (portQuays(P) - portWild(P)) + QUAY.wildOpex * portWild(P), 0);
  if (o.diplomats && hqBuilt(id)) m += state.diplomats * WAGES.D + embsCost(); // les envoyés, puis nos postes à l'étranger (sim_postes.js)
  if (live) for (const k in state.bodies || {}) if (HOUSES_STATE[k].host === id) m += bodyCost(); // le directeur d'une agence (sim_agences.js)
  if (id === 'finance') m += secCostNow(); // les secrétariats du Cabinet
  if (id === 'works' && live) m += cellsMonth(); // les cellules de marchés publics
  if (id === 'works') m += worksTechsKept() * WAGES.T; // techniciens permanents, jamais licenciés
  if (o.defense) m += defenseOpexMonth(); // lot R13a : salaires des quatre corps, entretien des postes et des chaloupes
  if (o.training) m += trainingMonthCost(); // bourses des lycéens et des futurs techniciens, payées aux ménages
  if (o.camps) m += roadUpkeep(roadKm(null)); // lot D : pistes et routes empierrées hors de tout district (dans un district, c'est sa caisse)
  if (o.camps) m += keptCamps().reduce((s, p) => s + maxWorkers(p) * CAMP.upkeepPerPlaceMonth, 0);
  if (o.immigration) m += contractPremiumMonth() + (immigrationOpen() ? Object.entries(IMMIGRATION.officeStaff).reduce((s, [q, n]) => s + n * WAGES[q], 0) : 0);
  return m;
}
// Lot D : kilomètres de piste et de route empierrée dans un district (d) ou hors de tout district (null) ; une case empierrée compte comme route
function roadKm(d) {
  const k = { track: 0, paved: 0 };
  for (const c of state.cells) if ((c.road || c.paved) && (districtOf(c) || null) === d) k[c.paved ? 'paved' : 'track'] += MAP.cellKm;
  return k;
}
// Ce que coûte l'entretien de ces kilomètres par mois : 1 par km de piste, 4 par km de route empierrée (cantonniers : un paiement de service aux ménages)
const roadUpkeep = k => k.track * ROAD.trackUpkeepPerKmMonth + k.paved * ROAD.pavedUpkeepPerKmMonth;
// Chaque semaine, sans entretien payé : l'empierrement s'use et redevient piste, la piste s'use puis disparaît (lot D).
// La part non payée : hors district, celle du budget des Travaux publics ; dans un district, celle que sa caisse n'a pas couverte ce mois-ci.
function roadsWeek() {
  roadTrafficWeek();
  const out = 1 - funded('works') * staffed('works'), lost = { paved: 0, track: {} };
  for (const c of state.cells) {
    if (!c.road && !c.paved) continue;
    const dd = districtOf(c), unpaid = dd ? (dd.road ? dd.road.unpaid : 0) : out;
    if (c.paved) {
      const wear = ROAD.pavedDecayPerWeek * unpaid;
      if (wear <= 0) { c.condition = Math.min(1, (c.condition ?? 1) + 0.01); continue; }
      c.condition = (c.condition ?? 1) - wear;
      if (c.condition <= 0) { c.paved = false; lost.paved++; }
    } else {
      const wear = ROAD.trackDecayPerWeek * unpaid;
      if (wear <= 0) { if (c.trackCondition < 1) c.trackCondition = Math.min(1, c.trackCondition + 0.01); continue; }
      c.trackCondition = (c.trackCondition ?? 1) - wear;
      if (c.trackCondition <= 0) { c.road = false; delete c.trackCondition; delete c.lanes; const k = dd ? dd.name : 'hors district'; lost.track[k] = (lost.track[k] || 0) + 1; }
    }
  }
  const tracks = Object.entries(lost.track);
  if (lost.paved) addLog(`Faute d’entretien, ${fmt(lost.paved * MAP.cellKm)} km de route empierrée redeviennent piste.`);
  for (const [k, n] of tracks) addLog(`Faute d’entretien (${k}), ${fmt(n * MAP.cellKm)} km de piste disparaissent.`);
  if (lost.paved || tracks.length) afterMapChange();
}
// Supplément de salaire promis aux travailleurs sous contrat, payé par l'Intérieur
const contractPremiumMonth = () => ((state.groups.contract.actives.N || 0) * WAGES.N + (state.groups.contract.actives.T || 0) * WAGES.T) * Math.max(0, state.channels.visiwani.wage - 1);
// Camps laissés habités, hors des bourgs officiels : la commune n'existe pas encore, les Travaux publics les entretiennent
const keptCamps = () => state.projects.filter(p => p.camp && p.camp.status === 'hamlet' && !townAt(cellAt(p.x, p.y)));

// ================= Chantiers =================
const projectById = id => byId(state.projects, id);
const projectAt = c => state.projects.find(p => p.x === c.x && p.y === c.y && p.type !== 'road' && p.status !== 'draft' && p.status !== 'queued' && p.status !== 'planned');
const ownerName = p => p.btp ? `${tenderClient(btpTop(p)) === 'etat' ? bureauName(btpTop(p).ministry) : clientName(btpTop(p))} (bâti par ${(btpBySite(p) || { name: 'une entreprise' }).name})` : p.agency ? (agencyById(p.agency) || { name: 'Agence' }).name : p.district ? (districtById(p.district) || { name: 'District' }).name : p.private ? `Secteur privé (${(firmById(p.firmId) || {}).name || 'société'})` : p.entType ? `${ENTERPRISES[p.entType].name} (sur ses bénéfices)` : p.ownerPay === 'snt' ? `${NATIONAL_TRANSPORT.name} (sur sa caisse)` : p.ownerPay ? `${WH_OWNER_NAME[p.ownerPay] || p.ownerPay} (sur sa caisse)` : bureauName(p.ministry);
const topProjects = () => state.projects.filter(p => p.type !== 'segment' && !(p.forOrder && p.status === 'draft')); // les segments s'affichent dans la fiche de leur piste
const homeCell = () => cellAt(state.landing.x, state.landing.y); // les colons logent au débarquement
const neighbors4 = c => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => cellAt(c.x + dx, c.y + dy)).filter(Boolean);
const isCoast = c => isLandCell(c) && neighbors4(c).some(n => n.terrain === 'sea');
const maxWorkers = p => Object.values(p.labor).reduce((s, l) => s + l.max, 0);
// Les équipes de piste logent toujours au camp, qui suit le front
// Logements : le débarquement et les bourgs officiels ; temps de marche jusqu'au plus proche
const homeDays = c => Math.min(travelDays(homeCell(), c), ...state.towns.map(t => travelDays(cellOf(t), c)));
const needsCamp = p => p.type === 'segment' || !housedNear(cellAt(p.x, p.y));
const campKit = p => Object.fromEntries(Object.entries(CAMP.kitPerPlace).map(([g, q]) => [g, Math.ceil(q * maxWorkers(p))]));
// Lot V4-B3 : ce que le chantier consomme sort de ce qu'il a acheté à la bourse (son site) : plus d'achat de repli au propriétaire du stock du dépôt
const chantierUse = (p, g, q) => siteUse(chantierSiteOf(p), g, q);
const chantierOwned = (p, g) => { const z = chantierSiteOf(p); return z ? ownedBy(z, g) : 0; };
// Un camp ne demande que des vivres : l'eau a été retirée du jeu le 8 décembre 2026 (décision de l'auteur : elle bloquait des chantiers sans rien apporter au jeu)
const campNeeds = p => [['food', qOf('food', CAMP.foodTPerWorkerWeek)]].filter(n => n[1] > 0);
const sumQty = (list, f) => list.filter(f).reduce((s, x) => s + x.qty, 0);
// « de planches », « d’outils »
const ofGood = g => (/^[aeiouyéèêàâîôûh]/i.test(GOODS[g].name) ? 'd’' : 'de ') + GOODS[g].name.toLowerCase();

const ONE_PER_CELL = ['quarry', 'clayPit', 'ironMine', 'coalMine'];
const DISTRICT_ONLY = ['town', 'police', 'dispensary', 'civil']; // lot BV4-11 : sur un territoire de district, c'est le district qui les bâtit
function siteError(tpl, c, self = null) {
  if (!isLandCell(c)) return 'Le chantier doit être à terre.';
  if ((state.blocs || []).length) { const t = (tpl.effect || {}).facility, b = t && blocAt(c, t); if (b && !(self && self.bloc === b.id)) return 'Ce lot est en concession.'; }
  if (!(self && (self.district || self.agency)) && DISTRICT_ONLY.includes(Object.keys(PROJECTS).find(k => PROJECTS[k] === tpl))) { const dd = districtOf(c); if (dd) return `Territoire de « ${dd.name} » : c’est le district qui bâtit ici.`; }
  if (tpl.needsTech && !techDone(tpl.needsTech)) return `Il faut d’abord la recherche « ${TECHS[tpl.needsTech].name} » (${FACILITIES[TECHS[tpl.needsTech].type].name.toLowerCase()}).`;
  if (tpl.site === 'coast' && !isCoast(c) && !(tpl.effect && tpl.effect.quay && lagoonPort(c))) return 'Ce projet doit être au bord de la mer.';
  if (tpl.site === 'river' && !waterSide(c)) return 'Ce projet doit être au bord du fleuve ou de la lagune.';
  if (tpl.effect && tpl.effect.riverPort && state.depots.some(d => d.riverPort && d.x === c.x && d.y === c.y)) return 'Il y a déjà un port fluvial ici.';
  // Lot R8 : l'agence de la réserve stratégique (une seule, après le bureau du commerce) et ses entrepôts (un par bien, près du port, une fois l'agence bâtie)
  if (tpl.effect && tpl.effect.reserveAgency) {
    if (!hqBuilt('commerce')) return 'Il faut d’abord le bureau du commerce.';
    if (reserveState().agency || state.projects.some(p => p.type === 'reserveAgency' && p.status !== 'done' && p !== self && p.status !== 'draft')) return 'L’agence de la réserve stratégique existe déjà.';
  }
  if (tpl.needsAgency && !reserveState().agency) return 'Il faut d’abord l’agence de la réserve stratégique.';
  if (tpl.effect && tpl.effect.reserveStore) {
    const g = tpl.effect.reserveStore;
    if (reserveStoreOf(g) || state.projects.some(p => p.type === 'reserveStore_' + g && p.status === 'active' && p !== self)) return `La réserve a déjà (ou bâtit déjà) son entrepôt de réserve (${GOODS[g].name.toLowerCase()}).`;
    const port = cellOf(portDepot());
    if (Math.max(Math.abs(c.x - port.x), Math.abs(c.y - port.y)) > RESERVE.storeDistance) return `L’entrepôt de réserve se bâtit près du port (à ${fmt(RESERVE.storeDistance)} cases au plus).`;
  }
  if (tpl.site === 'forest' && !c.forest) return 'Il faut une case boisée.';
  if (tpl.site === 'plain' && !['plain', 'plateau', 'river'].includes(c.terrain)) return 'Il faut une terre plate (plaine, plateau ou vallée du fleuve).';
  if (tpl.site === 'fishing' && !isCoast(c)) return 'Il faut une case au bord de la mer.';
  if (tpl.site === 'fishing' && shoreFreeM(c) < SPACE.fisheryShoreM) return `Plus de rivage accostable libre ici (${fmt(shoreFreeM(c))} m ; il en faut ${fmt(SPACE.fisheryShoreM)} par pêcherie).`;
  if (tpl.site === 'palm' && !palmHa(c)) return 'Il faut une case de plage ou une case à palmiers (basses terres humides).';
  if (tpl.site === 'palm' && state.facilities.filter(x => x.type === 'palm' && !x.ruin && x.x === c.x && x.y === c.y).reduce((t, x) => t + (x.wanted.N || 0), 0) >= palmMaxWorkers(c)) return 'Les palmiers de cette case sont tous cueillis.';
  if (tpl.site === 'forest' && forestHa(c) < 1) return 'La forêt de cette case est entièrement coupée.';
  { const need = PROJECTS[Object.keys(PROJECTS).find(k => PROJECTS[k] === tpl)] && projectHa({ type: Object.keys(PROJECTS).find(k => PROJECTS[k] === tpl) });
    if (need > 0 && freeHa(c) + (self && self.type ? projectHa(self) : 0) < need) return `Pas assez de terre libre : ${fmt(freeHa(c))} ha utiles libres sur la case, il en faut ${fmt(need)}.`; }
  if (tpl.site === 'border' && c.y !== 0) return 'Il faut une case de la frontière nord.';
  if (tpl.effect && tpl.effect.post) { // poste juxtaposé : sur la case de notre poste frontière, face à un pays qui a signé l'accord de commerce
    const k = borderCountryOf(c), at = k && borderPostCell(k);
    if (!k) return 'Il faut une case de la frontière nord.';
    if (!tradeAccord(k)) return `Il faut d’abord un accord de commerce avec ${BORDER_COUNTRIES[k].name}.`;
    if (!at) return `Il faut d’abord un poste frontière (ou l’avant-poste nord) face à ${BORDER_COUNTRIES[k].name}.`;
    if (at.x !== c.x || at.y !== c.y) return `Le poste juxtaposé se bâtit à côté de notre poste frontière, ${atCell(at)}.`;
    if (postOf(k)) return `Il y a déjà un poste juxtaposé face à ${BORDER_COUNTRIES[k].name}.`;
  }
  if (tpl.effect && tpl.effect.office === 'borderPost') { // lot R13b : un seul poste frontière par pays frontalier, l'avant-poste nord tenant déjà le sien
    if (!state.border) return 'Il faut d’abord l’avant-poste nord, le premier poste frontière.';
    const k = borderCountryOf(c), at = borderPostCountries(self);
    if (at[k]) return `Il y a déjà un poste frontière face à ${BORDER_COUNTRIES[k].name} (${at[k]}) : un seul par pays.`;
  }
  if (tpl.site === 'market' && !(isCapital(c) || townsAt(c).length)) return 'Il faut le terrain de marché d’un bourg officiel ou de la capitale.';
  if (tpl.site === 'settlement' && !townAt(c) && !state.stages.some(x => x.x === c.x && x.y === c.y)) return 'Il faut un bourg officiel ou une étape de piste.';
  const portHere = allPorts().find(P => { const d = depotById(P.depotId); return d.x === c.x && d.y === c.y; });
  if (tpl.effect && tpl.effect.quay && portHere && !(self && self.redo !== undefined) && portQuays(portHere) >= quayLimit(portHere)) return `La côte de cette case ne permet pas d’autre quai (${fmt(quayLimit(portHere))} quai${quayLimit(portHere) > 1 ? 's' : ''} de ${fmt(QUAY.lengthM)} m).`;
  if (tpl.effect && tpl.effect.quay && !portHere && c.terrain !== 'beach' && !lagoonPort(c)) return 'Un port se bâtit sur la plage du sud, ou au bord de la lagune près d’un canal de mer.'; // l'auteur, 22 décembre 2026 ; ceux qui existent déjà ailleurs restent
  if (tpl.effect && tpl.effect.quay && !portHere && quayShoreM(c) < QUAY.lengthM) return 'La côte de cette case est trop courte pour un quai de 100 m.';
  if (tpl.site === 'limestone' && c.found !== 'limestone') return 'Il faut un gisement de calcaire confirmé : faire une étude détaillée d’abord.';
  if (tpl.site === 'iron' && c.found !== 'iron') return 'Il faut un gisement de fer confirmé par une étude détaillée.';
  if (tpl.site === 'coal' && c.found !== 'coal') return 'Il faut un gisement de charbon confirmé par une étude détaillée.';
  if (tpl.site === 'clay' && c.found !== 'clay') return 'Il faut un gisement d’argile confirmé par une étude détaillée.';
  if (tpl.effect && tpl.effect.facility === 'brickworks' && !(self && self.id) && ![c, ...neighbors4(c)].some(n => n.found === 'clay')) return 'L’argile voyage mal : une briqueterie se bâtit sur un gisement d’argile confirmé, ou juste à côté.';
  if (tpl.site === 'forestEdge' && !(c.forest || neighbors4(c).some(n => n.forest))) return 'Il faut une case boisée ou en lisière de forêt.';
  if (tpl.site === 'town' && !townAt(c) && !isCapital(c) && !(state.districts || []).some(d => d.x === c.x && d.y === c.y)) return 'Il faut un bourg officiel, la capitale ou le siège d’un district.';
  if (tpl.effect && ['tribunal', 'peace'].includes(tpl.effect.office)) { const e = courtSiteError(tpl.effect.office, c); if (e) return e; }
  const manyHere = tpl.effect && ['primarySchool', 'lycee'].includes(tpl.effect.office); // une ville a autant d'écoles qu'il lui en faut
  if (tpl.effect && SCHOOL.level[tpl.effect.office]) { const e = schoolSiteError(tpl.effect.office, c); if (e) return e; }
  if (tpl.effect && ['prison', 'arrest'].includes(tpl.effect.office) && !justiceFounded()) return courts().length ? 'Il faut d’abord un ministère de la Justice (Bureau de la justice).' : 'Il faut d’abord un tribunal, puis un ministère de la Justice.';
  if (tpl.effect && tpl.effect.office === 'arrest' && arrestIn(districtOf(c))) return 'Ce district a déjà sa maison d’arrêt.';
  if (tpl.hq && hqBuilt(tpl.ministry)) return 'Ce bâtiment est déjà construit.';
  if (tpl.hq && state.projects.some(p => p !== self && p.type === Object.keys(PROJECTS).find(k => PROJECTS[k] === tpl) && ['active', 'queued', 'planned'].includes(p.status))) return 'Ce bâtiment est déjà en chantier.';
  const dist = !!(self && self.district); // lot B : un service du district se bâtit même si l'État a déjà son bureau (un seul par case)
  if (tpl.effect && tpl.effect.office && !tpl.repeatable && !dist && state.offices.some(o => !o.district && o.type === tpl.effect.office)) return 'Ce bureau existe déjà.';
  if (tpl.effect && tpl.effect.office && (tpl.repeatable || dist) && !manyHere && !(dist && OFFICE_TYPES[tpl.effect.office].capacity) && state.offices.some(o => o.type === tpl.effect.office && o.x === c.x && o.y === c.y)) return `Il y a déjà un ${OFFICE_TYPES[tpl.effect.office].name.toLowerCase()} sur cette case.`;
  // Public et privé bâtissent côte à côte sur une case, dans la limite de la terre libre ; une palmeraie
  // naturelle n'a qu'un site par case ; un gisement a ses niveaux, partagés entre ses exploitants
  const kind = tpl.effect && tpl.effect.facility;
  if (kind && MINE_ORE[kind]) { const e = mineSiteError(kind, c, self); if (e) return e; } // les niveaux du gisement, ou de la concession (sim_prospection.js)
  if (!isFinite(travelDays(homeCell(), c))) return 'Site inaccessible à pied.';
  return null;
}

// Les pays frontaliers qui ont déjà un poste (l'avant-poste nord, un poste bâti, ou un chantier de poste en cours) : pays → lieu
function borderPostCountries(self = null) {
  const out = {};
  if (state.border) { const d = depotById(state.border.depotId); if (d) out[borderCountryOf(d)] = `l’avant-poste ${dePlace(cellOf(d))}`; }
  for (const o of state.offices) if (o.type === 'borderPost') out[borderCountryOf(o)] = `le poste ${dePlace(cellOf(o))}`;
  for (const p of state.projects) if (p !== self && p.type === 'borderPost' && ['active', 'queued', 'planned'].includes(p.status) && p.x !== undefined && p.x !== null) { const k = borderCountryOf(p); if (!out[k]) out[k] = `le chantier ${cellName(p)}`; }
  return out;
}

// Emplacement proposé : le débarquement s'il convient, sinon la case valide la plus proche du port
function defaultSite(tpl) {
  const home = homeCell();
  if (!siteError(tpl, home)) return home;
  const port = cellOf(portDepot());
  const ok = state.cells.filter(c => isLandCell(c) && !siteError(tpl, c)).sort((a, b) => travelDays(port, a) - travelDays(port, b));
  return ok[0] || home;
}

// ---------- Bon de commande : plusieurs cases, une quantité par case (lot R2d) ----------
// Un chantier en préparation porte ses emplacements (p.order : { x, y, qty }) ; la première ligne est toujours (p.x, p.y).
// Un bâtiment qui ne se bâtit qu'une fois (siège, bâtiment d'institution, avant-poste) n'a qu'une ligne, de quantité 1.
const orderSingle = type => !PROJECTS[type].repeatable;
function orderLines(p) {
  if (p.type === 'road' || p.type === 'segment') return [{ x: p.x, y: p.y, qty: 1 }];
  if (!p.order || !p.order.length) p.order = [{ x: p.x, y: p.y, qty: 1 }];
  return p.order;
}
const orderSync = p => { const l = orderLines(p)[0]; p.x = l.x; p.y = l.y; };
// Ce qu'une case peut recevoir de ce chantier : 0 (et pourquoi), ou le nombre maximal d'unités
function orderCap(type, c) {
  const tpl = PROJECTS[type], err = siteError(tpl, c);
  if (err) return { max: 0, err };
  const e = tpl.effect || {};
  if (orderSingle(type) || e.office && !['primarySchool', 'lycee'].includes(e.office) || e.quay || e.facility && ONE_PER_CELL.includes(e.facility) || tpl.site === 'palm') return { max: 1, err: null };
  const ha = projectHa({ type });
  let max = ha > 0 ? Math.floor((freeHa(c) + 1e-9) / ha) : 99;
  if (tpl.site === 'fishing') max = Math.min(max, Math.floor(shoreFreeM(c) / SPACE.fisheryShoreM + 1e-9));
  return { max: Math.max(1, max), err: null };
}
// Les coûts prévus d'une unité sur une case (le camp dépend de la case)
function planAt(p, c) {
  const x = p.x, y = p.y;
  p.x = c.x; p.y = c.y;
  try { return projectPlan(p); } finally { p.x = x; p.y = y; }
}
// Totaux d'un bon de commande : nombre de chantiers, coût, matériaux (camps compris)
function orderTotals(p) {
  const t = { n: 0, cost: 0, materials: {}, camp: {} }; // materials : sans les camps ; camp : baraques et outillage des camps, à part
  for (const l of orderLines(p)) {
    const c = cellAt(l.x, l.y), q = l.qty || 0;
    if (!c || q <= 0) continue;
    const x = p.x, y = p.y;
    p.x = c.x; p.y = c.y;
    const plan = projectPlan(p), kit = p.status === 'draft' && needsCamp(p) ? campKit(p) : {};
    p.x = x; p.y = y;
    t.n += q; t.cost += plan.total * q;
    for (const m in p.materials) t.materials[m] = (t.materials[m] || 0) + p.materials[m] * q;
    for (const m in kit) t.camp[m] = (t.camp[m] || 0) + kit[m] * q;
  }
  return t;
}
// Commander le bon : un chantier par unité, ligne par ligne ; le brouillon sert à la première unité qui part.
// Rend { done, fails: [« case : raison »] }
function launchOrder(p) {
  const lines = orderLines(p).filter(l => l.qty > 0).map(l => ({ ...l }));
  const units = [];
  for (const l of lines) for (let i = 0; i < l.qty; i++) units.push(l);
  if (publicWork(p) && p.type !== 'road' && units.length > 1) { p.batchT = Math.round(orderTotals(p).cost); p.batch = 'b' + state.nextId++; } // des ouvrages pareils commandés ensemble font un seul marché, jamais découpé (sim_btp.js)
  const failed = {}, tmpl = JSON.stringify(p); // le brouillon d'origine, avant tout lancement
  const roads = p.type === 'road' ? [] : orderRoads(p); // leurs pistes partent d'abord, chacune au premier chantier de sa case
  const fail = (c, why) => { const k = `${cityName(c)} : ${String(why).replace(/\.$/, '')}`; failed[k] = (failed[k] || 0) + 1; };
  let done = 0, used = false;
  for (const l of units) {
    const c = cellAt(l.x, l.y);
    const room = p.type === 'road' ? { max: 1, err: null } : orderCap(p.type, c);
    if (room.max < 1) { fail(c, room.err || 'plus de place'); continue; }
    let u = p;
    if (used) { u = JSON.parse(tmpl); u.id = state.nextId++; u.status = 'draft'; delete u.order; u.history = []; state.projects.push(u); }
    u.x = c.x; u.y = c.y;
    const r = roads.find(r => r.dest.x === c.x && r.dest.y === c.y); if (r && r.status === 'draft') { const e = siteError(PROJECTS[u.type], c, u) || launchProject(r); if (e) fail(c, `la piste ne part pas (${lowerFirst(String(e))})`); else delete r.forOrder; }
    if (r && r.status !== 'draft') u.waitRoad = r.id;
    const err = launchProject(u);
    if (err) {
      fail(c, err);
      if (u !== p) state.projects = state.projects.filter(x => x !== u);
      continue;
    }
    done++;
    if (!used) { used = true; delete p.order; }
  }
  if (used) state.projects = state.projects.filter(x => !roads.includes(x) || x.status !== 'draft');
  if (!used) { p.x = lines[0] ? lines[0].x : p.x; p.y = lines[0] ? lines[0].y : p.y; }
  return { done, fails: Object.entries(failed).map(([k, n]) => n > 1 ? `${k} (${fmt(n)} chantiers)` : k) };
}

// Fiche vierge commune à tous les projets : chacun porte ses propres quantités
function newProjectRecord(fields) {
  const p = {
    id: state.nextId++, status: 'draft', ministry: 'works',
    materials: {}, labor: {}, consumed: {}, laborDone: {}, workers: {},
    progress: 0, working: false, limiting: null, blockers: [], eta: null, etaReason: null,
    depotId: null, camp: null, spent: 0, startDay: null, endDay: null, history: [],
    ...fields,
  };
  p.materials = mortarNow(p.materials); for (const m in p.materials) p.consumed[m] = 0;
  for (const q in p.labor) { p.laborDone[q] = 0; p.workers[q] = 0; }
  return p;
}

// Projet en préparation : emplacement à choisir avant le lancement (les matériaux viennent tout seuls)
function createProject(type) {
  const tpl = PROJECTS[type];
  const port = portDepot();
  let p;
  if (tpl.kind === 'road') {
    const end = defaultRoadEnd();
    p = newProjectRecord({ type, name: state.projects.some(x => x.type === 'road') ? 'Route' : tpl.name, ministry: tpl.ministry, x: port.x, y: port.y,
      from: { x: port.x, y: port.y }, dest: { x: end.x, y: end.y }, paved: false, segments: [], plan: [], route: [] });
    planRoad(p);
  } else {
    const site = defaultSite(tpl);
    // Les urbanismes suivants ne sont plus « premiers »
    const name = tpl.laterName && state.projects.some(x => x.type === type) ? tpl.laterName : tpl.name;
    p = newProjectRecord({ type, name, ministry: tpl.ministry, x: site.x, y: site.y,
      materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) });
    if (tpl.stoneSwap) { p.stoneT = tpl.materials[BUILDING.stone.infrastructure] || 0; placeStone(p); } // briques pour un bâtiment, calcaire pour une infrastructure
  }
  state.projects.push(p);
  return p;
}

// Coûts prévus : matériaux importés (fret compris), salaires, vivres du camp
function projectPlan(p) {
  if (p.type === 'town' && p.status === 'draft' && !p.est) townPipes(p); // près d'une grande conduite, le raccordement est compris dans le bourg
  if (p.type === 'road') {
    // Somme des segments (prévus, ou lancés)
    const segs = p.segments.length ? p.segments.map(projectById)
      : p.plan.map(s => ({ type: 'segment', materials: s.materials, labor: s.labor }));
    const sum = { lines: {}, materials: 0, labor: 0, camp: 0, total: 0, minWeeks: 0 };
    for (const s of segs) {
      const q = projectPlan(s);
      for (const k of ['materials', 'labor', 'camp', 'total', 'minWeeks']) sum[k] += q[k];
    }
    return sum;
  }
  const lines = {};
  let materials = 0;
  // Au brouillon, le matériel du camp n'est pas encore ajouté aux matériaux : on le compte quand même
  const all = { ...p.materials };
  if (p.status === 'draft' && p.type !== 'segment' && needsCamp(p)) for (const [g, q] of Object.entries(campKit(p))) all[g] = (all[g] || 0) + q;
  for (const m in all) {
    lines[m] = all[m] * sndPrice(m);
    materials += lines[m];
  }
  let labor = 0;
  for (const q in p.labor) labor += p.labor[q].monthMen * WAGES[q];
  const minWeeks = Math.max(...Object.values(p.labor).map(l => l.monthMen / l.max)) * WEEKS_PER_MONTH;
  const camp = needsCamp(p) ? maxWorkers(p) * qOf('food', CAMP.foodTPerWorkerWeek) * minWeeks * marketPrice('food') : 0;
  // Un chantier de district loin des ports : les charrettes y coûtent plus que tout le reste, le devis les compte (22 décembre 2026)
  const base = materials + labor + camp, haul = p.district ? remoteHaul(all, cellAt(p.x, p.y), base) : p.agency ? remoteHaul(all, cellAt(p.x, p.y), 0) : 0;
  return { lines, materials, labor, camp, haul, total: base + haul, minWeeks };
}
// La piste d'abord (24 décembre 2026) : ce que coûte le transport des matériaux d'un chantier depuis l'entrepôt ou le port le moins cher, avec les chemins d'aujourd'hui
// et si une piste y menait ; road : cette piste (son départ, sa longueur, son prix). null si le chantier est à portée d'une piste
function roadAdvice(mats, c) {
  const tons = Object.entries(mats).reduce((t, [g, q]) => t + (GOODS[g].well ? 0 : q * GOODS[g].tons), 0);
  if (!c || c.road || !(tons > 0.5)) return null;
  const from = [...warehouses(), portDepot()].filter(Boolean).map(w => cellOf(w)).filter(a => isFinite(cartDays(a, c))).sort((a, b) => landCost('sawnWood', a, c) - landCost('sawnWood', b, c))[0];
  if (!from || from === c) return null;
  const now = Object.entries(mats).reduce((t, [g, q]) => t + (GOODS[g].well ? 0 : q * landCost(g, from, c)), 0);
  const r = { type: 'road', from: { x: from.x, y: from.y }, dest: { x: c.x, y: c.y }, paved: false, segments: [], plan: [], route: [] };
  planRoad(r);
  if (!r.plan.length) return null;
  const T = CART_SURFACE.track, days = r.route.slice(1).reduce((t, [x, y], i) => t + stepKm(r.route[i], [x, y]) / (WALK_KM_PER_DAY * T.speed * (isMountain(cellAt(x, y)) ? 0.7 : 1)), 0);
  const after = tons * (CART_TARIFF.roundTrip * days + CART_TARIFF.handlingDays) * cartDayCost() * (1 + CART_TARIFF.wear) / T.load;
  const cost = projectPlan(r).total, km = r.plan.reduce((t, s) => t + s.km, 0);
  return { now, after, cost, km, days: cartDays(from, c), from: r.from, pays: now - after > cost };
}
// Les charrettes depuis le port le moins cher ; 0 tant qu'elles coûtent moins que le reste du devis (le chantier est à portée)
function remoteHaul(mats, c, base) {
  let best = Infinity;
  for (const P of allPorts()) { const d = depotById(P.depotId); if (d && !d.demolished) best = Math.min(best, Object.keys(mats).reduce((t, m) => t + (GOODS[m].well ? 0 : mats[m] * landCost(m, d, c)), 0)); }
  return isFinite(best) && best > base ? best : 0;
}

function addTransport(good, qty, from, to, project = null, facility = null) {
  const open = state.transports.find(o => o.good === good && o.from === from && o.to === to && o.project === project && (o.facility || null) === facility && !o.contract && !o.siteTo && !o.payer && !o.atelierMat && !o.atelierPays); // jamais dans la livraison d'un contrat : son acheteur paierait tout (25 décembre 2026)
  if (open) { open.qty += qty; open.total += qty; return; }
  state.transports.push({ id: state.nextId++, good, qty, total: qty, from, to, project, facility, blocked: null });
}

// Un ministère commande un chantier : il entre dans la file des Travaux publics, qui le lancent dès qu'ils ont de la place.
// promote : le lancement effectif, par la file (ou un chantier d'entreprise ou privé, qui ne passe pas par la file).
function launchProject(p, promote = false) {
  const tplL = PROJECTS[p.type];
  if (p.type === 'town' && !p.progress) townPipes(p);
  placeStone(p); // briques pour un bâtiment, calcaire pour une infrastructure
  { const e = projectDeliveryError(p); if (e) { const c = cellAt(p.x, p.y), M = Object.keys(projectMachines(p)).map(machineOf).filter(Boolean); noteDeliveryNeed(c, Math.max(0, ...M.map(m => m.piece)), p.name); return e; } } // livrabilité des machines lourdes (12 décembre 2026) ; le besoin remonte aux Transports (13 décembre)
  // Les districts et le privé ne lancent pas un chantier dont les machines n'arriveraient pas avant 6 mois (13 décembre 2026, décision de l'auteur)
  if ((p.private || p.district) && !(p.status === 'queued' || p.status === 'active') && p.materials && p.materials.machines > 0 && typeof projectMachineQuote === 'function' && ateliers().length) {
    const q = projectMachineQuote(p);
    if (!q) return 'Aucun Atelier ne prend la commande de ses machines (carnets de plus de 6 mois) : le chantier attend.';
    if (q.due > state.day + ATELIERS.autoMaxWeeks * 7) return `Les Ateliers ne livreraient ses machines que le ${shortDate(q.due)} : le chantier attend.`;
  }
  if (!selfBuilt(p) && p.type !== 'segment' && p.ministry) {
    if (!ministryActive(p.ministry) && !(tplL && hqType(p.ministry) === p.type)) return `Le ministère ${duMinistere(p.ministry)} n’existe pas encore : bâtir d’abord ${theBuilding(p.ministry)}.`;
  }
  if (!promote && p.type === 'warehouse' && publicWork(p)) storageTake(p); // loué plutôt que bâti par l'État (sim_btp.js)
  if (!promote && publicWork(p)) {
    const err0 = p.type === 'road' ? (p.plan.length ? null : roadWhy(p)) : siteError(PROJECTS[p.type], cellAt(p.x, p.y), p);
    if (err0) return err0;
    p.status = 'queued';
    p.priority = Math.max(0, ...worksOrder().map(prioOf)) + 1;
    markOffProgram(p); // objectifs annuels : un chantier hors programme passe devant les chantiers prévus encore en file
    p.blockers = [];
    p.history.unshift({ day: state.day, msg: `Commandé par ${bureauName(p.ministry)} aux Travaux publics : en file d’attente.` });
    if (state.corpsDismissed) recallCorps();
    startQueued();
    return null;
  }
  if (!promote && selfBuilt(p) && tenderDue(p)) return awaitTender(p); // un district, une entreprise publique, une agence ou un privé : au-dessus de 5 000, il passe par un appel d'offres
  if (!promote && selfBuilt(p) && smallWork(p)) return null; // sous 5 000 : une entreprise d'ici, si une a de la place
  if (p.type === 'road') return launchRoad(p);
  const site = cellAt(p.x, p.y);
  const err = p.type === 'segment' ? (isLandCell(site) ? null : 'Le chantier doit être à terre.') : siteError(PROJECTS[p.type], site, p);
  if (err) return err;
  const plan = projectPlan(p);
  let d;
  if (p.type === 'segment') {
    // Le camp de piste reprend le dépôt du segment précédent (et ce qu'il reste dedans)
    const prev = p.index > 0 && projectById(projectById(p.parent).segments[p.index - 1]);
    d = prev && depotById(prev.depotId);
    if (!d) { d = { id: state.nextId++, name: 'Camp de la piste', x: site.x, y: site.y, stock: {}, mobile: true }; state.depots.push(d); }
  } else {
    const here = state.depots.filter(x => x.x === site.x && x.y === site.y && !x.mobile), eff = (PROJECTS[p.type] || {}).effect || {};
    if (eff.quay) d = here.find(x => isPortDepot(x)); // un port grandit sur place, n'avale rien
    else if (eff.facility) d = here.find(x => !x.warehouse); // un site : le dépôt des sites de la case
    else {
      d = here[0];
      if (d && (eff.post || (d.warehouse && eff.warehouse))) d = null; // le poste juxtaposé a son propre dépôt, comme un entrepôt // un entrepôt est un bâtiment à part : là où il y a déjà un entrepôt ou un port, il a son propre dépôt
    }
    if (!d) { d = { id: state.nextId++, name: 'Chantier : ' + p.name, x: site.x, y: site.y, stock: {} }; state.depots.push(d); }
  }
  p.depotId = d.id;
  for (const m in p.materials) {
  }
  p.status = 'active';
  p.startDay = state.day;
  if (needsCamp(p)) {
    p.camp = { status: 'active', occupants: 0 };
    // Baraques et outillage du camp : livrés avec les matériaux (le camp mobile de la piste se contente de tentes)
    if (p.type !== 'segment') {
      p.campKit = campKit(p);
      for (const g in p.campKit) { p.materials[g] = (p.materials[g] || 0) + p.campKit[g]; p.consumed[g] = p.consumed[g] || 0; }
    }
  }
  estimateEta(p, d);
  const msg = `Lancement du chantier ${atCell(site)}${p.camp ? ', avec camp d’ouvriers' : ''}.`;
  p.history.unshift({ day: state.day, msg });
  addLog(`${p.name} : ${msg}`);
  return null;
}


// Où se trouve un matériau manquant : sur place, en route, au port, en mer (avec les dates d'arrivée les plus proches)
function materialWhere(m, d) {
  const trs = d ? state.inTransit.filter(t => t.to === d.id && t.good === m && !t.gift) : [];
  const seas = state.ships.filter(s => s.good === m && !commissionShip(s)); // la cargaison de la commission est comptée à part
  const afloat = seas.filter(s => s.status !== 'anchor');
  return {
    site: d ? d.stock[m] || 0 : 0,
    road: sumQty(trs, () => true),
    roadDay: trs.length ? Math.min(...trs.map(t => t.arriveDay)) : null,
    port: warehouses().filter(w => !d || w.id !== d.id).reduce((s, w) => s + (w.stock[m] || 0), 0),
    sea: sumQty(seas, () => true),
    seaDay: afloat.length ? Math.min(...afloat.map(s => s.arriveDay)) : null, // null : tout est déjà au mouillage
  };
}
// Lot V4A-1b-chantiers : où en est la demande d'un chantier à la bourse, pour un matériau.
// Rend { want, onSite, road, held, contracts, text } ; text dit pourquoi rien n'arrive quand rien n'arrive.
function chantierDemand(p, m) {
  const z = chantierSiteOf(p), d = depotById(p.depotId), w = materialWhere(m, d);
  const want = chantierWant(p, m), held = z ? ownedBy(z, m) : 0;
  // Ce qui est à lui : payé et au dépôt (held), ou acheté et en route vers lui (transports et charrettes de ses contrats) ; le reste du dépôt est à d'autres
  const mineRoad = z ? [...state.transports, ...state.inTransit].filter(t => t.siteTo === z.id && t.good === m).reduce((t, x) => t + (x.qty || 0), 0) : 0;
  const others = Math.max(0, w.site - (z ? Math.max(0, z.paid[m] || 0) : 0)), missing = Math.max(0, want - held - mineRoad);
  const cs = z ? activeContracts().filter(c => c.siteTo === z.id && c.good === m) : [];
  const flow = cs.reduce((t, c) => t + c.flowMonthly, 0);
  const need = (state.bourseNeeds || []).find(n => z && n.site === z.id && n.good === m);
  let text, short = null; // short : le même motif en deux mots, pour le tableau des matériaux
  const cash = p.btp ? btpShare(p) : p.agency ? (agencyById(p.agency) || { cash: 0 }).cash : p.district ? (districtById(p.district) || { cash: 0 }).cash : p.private ? (firmById(p.firmId) || { cash: 0 }).cash : Infinity;
  if (p.hold) { text = 'chantier suspendu faute de fonds : il ne demande rien'; short = 'suspendu'; }
  else if (want >= 0.5 && cash <= 0) { text = p.btp ? 'l’entreprise n’a plus d’argent : le chantier ne signe rien' : p.district ? 'la caisse du district est vide : le chantier ne signe rien' : 'la caisse de la société est vide : le chantier ne signe rien'; short = 'caisse vide'; }
  else if (want < 0.5) text = 'rien à demander (assez sur place, ou tout reçu)';
  else if (missing >= 0.5 && worksCovers(p, m)) { const a = btpBySite(p), sea = worksSea(a, m), S = state.ships.filter(s => s.owner === 'works:' + a.id && s.good === m && s.status !== 'done').sort((x, y) => x.arriveDay - y.arriveDay)[0]; text = sea > 0.5 ? `importé par ${a.name} : ${S && S.status === 'anchor' ? 'le navire attend au quai' : `navire attendu le ${shortDate(S.arriveDay)}`}` : `dans le stock de ${a.name}, au port`; short = sea > 0.5 ? 'en mer' : 'au port'; }
  else if (missing < 0.5) text = 'couvert';
  else if (flow > 0.01) text = 'acheté à la bourse, en route vers le chantier';
  else if (z && (text = transportTooDear(m, d, bidPrice(z, m)))) short = 'transport trop cher'; // le bien est à vendre dans le pays
  else if (need && (short = need.noBuy ? 'importation trop chère' : 'attend un navire')) text = need.noBuy ? 'sans vendeur, et le prix du chantier est sous le prix d’importation : la Société n’importe pas' : 'sans vendeur à la bourse : la Société l’importe, en attente du navire';
  else if (!GOODS[m].well && !importableGood(m) && (short = 'sans vendeur')) text = 'aucun vendeur à la bourse, et ce bien ne s’importe pas';
  else { text = 'demande publiée à la bourse, aucun vendeur ne l’accepte à ce prix'; short = 'sans vendeur'; }
  return { want, onSite: w.site, road: w.road, held, mineRoad, others, missing, flow, text, short };
}
// Le bien est en vente dans le pays (stock de la Société, invendu d'un producteur), mais l'offre la moins chère rendue au dépôt (prix + charrettes)
// dépasse ce que l'acheteur paie : rend le texte, sinon null
function transportTooDear(m, d, bid) {
  if (!d || GOODS[m].well) return null;
  let best = null;
  const see = (dep, q, ask) => { if (q < 1 || dep.id === d.id) return; const tc = landCost(m, dep, d); if (!best || ask + tc < best.ask + best.tc) best = { ask, tc, q }; };
  for (const dep of state.depots) {
    if (dep.demolished || !state.snd || !((state.snd.stock[m] || 0) > 1)) continue;
    const q = sndOwnAt(dep, m), z = q >= 1 && centralState().sites.find(s => s.id === sndSiteId(dep)); // lecture seule : on ne crée pas le site de la Société
    if (z) see(dep, q, askPrice(z, m));
  }
  for (const f of state.facilities) if (!f.ruin && siteGoods(f).includes(m)) { const dep = depotById(f.depotId); if (dep) see(dep, Math.min(siteOwn(f)[m] || 0, dep.stock[m] || 0), askPrice(f, m)); }
  if (!best || best.ask + best.tc <= bid) return null;
  return `en vente dans le pays, mais trop cher rendu ici : ${fmt(best.ask)} le bien + ${fmt(best.tc)} de charrettes, le chantier paie au plus ${fmt(bid)}`;
}
// La chaîne d'un bien qui manque (BV4-2), de la plus lointaine à la plus proche : rien (à commander), en mer, dans le pays mais pas
// acheminé, en route. Rend { stage: 'none' | 'sea' | 'country' | 'road', text, why } : « country » et « none » demandent une
// action ; « sea » et « road » attendent seulement. Le « sur place » n'est plus le bien : c'est autre chose.
function materialChain(m, d, p = null) {
  const w = materialWhere(m, d);
  const parts = [];
  if (w.sea >= 0.5) parts.push(w.seaDay == null ? `${qtyLabel(m, w.sea)} en mer, au mouillage (déchargement en cours)` : `${qtyLabel(m, w.sea)} en mer, arrivée prévue le ${shortDate(w.seaDay)}`);
  let why = null;
  if (w.port >= 0.5 && w.road < 0.5) {
    why = supplyWhyText(d, m, p);
    parts.push(`${qtyLabel(m, w.port)} dans le pays, mais pas acheminé (${why})`);
  } else if (w.port >= 0.5) parts.push(`${qtyLabel(m, w.port)} en entrepôt`);
  if (w.road >= 0.5) parts.push(`${qtyLabel(m, w.road)} en route, arrivée dans ${fmt(Math.max(1, w.roadDay - state.day))} jour${w.roadDay - state.day >= 2 ? 's' : ''}`);
  const stage = w.port >= 0.5 && w.road < 0.5 ? 'country' : w.road >= 0.5 ? 'road' : w.sea >= 0.5 ? 'sea' : 'none';
  // Lot V4A-1r : un dépôt sans place pour le bien ne manque pas d'une commande : le texte dit « dépôt plein »
  const full = stage === 'none' && !!d && (d.warehouse || isPortDepot(d)) && freeSpace(d) < 0.5;
  if (p && stage === 'none' && !full) parts.push(chantierDemand(p, m).text); // lot V4A-1b-chantiers : la demande à la bourse dit pourquoi rien n'arrive
  return { stage, why, w, full, text: parts.length ? parts.join(' ; ') : full ? `${d.name} plein (${d.warehouse ? whOwnerText(d) : 'stock du site'}) : pas de place pour recevoir ce bien` : 'ni dans le pays ni commandé : il faut commander' };
}
// Pourquoi un bien en entrepôt ne vient pas à un dépôt : ce que la logistique a noté quand le besoin est resté sans source,
// sinon ce qui bloque le transport déjà décidé
function supplyWhyText(d, m, p) {
  const y = d && (state.supplyWhy || {})[d.id + ':' + m];
  if (y && y.reserved && y.reserved.length) return `stock réservé aux besoins de ${y.reserved.slice(0, 2).join(', ')}${y.reserved.length > 2 ? '…' : ''}`;
  if (y && y.promised) return 'stock déjà promis à d’autres transports';
  const o = d && state.transports.find(x => x.to === d.id && x.good === m && x.blocked);
  if (o) return o.blocked.replace(/ \(à affecter au Commerce\)$/, '').replace(/^stock vide /, 'source vide ');
  if (state.transports.some(x => x.to === (d && d.id) && x.good === m)) return 'transport décidé, départ la semaine prochaine';
  if (p && !(GOODS[m].well)) return chantierDemand(p, m).text; // aucun transport n'existe : ce que dit la bourse (prix, transport trop cher, vendeur)
  return 'aucun transport décidé';
}

// 6. Chantiers : ouvriers dans la limite du plafond, avancement selon le facteur le plus limitant
function workSites() {
  state.weekWages = 0;
  // Les exploitations ont pris leurs ouvriers à l'étape 5 ; les chantiers se partagent le reste
  const free = {};
  for (const q in state.workforce) free[q] = corpsSize(q); // le corps des Travaux publics, dans la limite des capacités
  // Les chantiers privés embauchent eux-mêmes parmi les actifs libres (hors corps et exploitations)
  const pfree = {};
  for (const q in state.workforce) pfree[q] = Math.max(0, availableLabor(q) - corpsAtWork(q) - districtJobs(q)); // les inscrits du corps sans chantier sont libres ; le personnel des services de district est pris
  state.privateBuilders = {}; state.buildOpen = {}; // et les places qu'ils n'ont pas trouvé à remplir
  const crews = {}; for (const a of [...btpAll(), ...ateliers().filter(z => z.btp && z.btp.shop)]) { const M = guestsOf(a); M.want = M.used = 0; crews[a.id] = M.here; } // les Q venus du dehors avec une entreprise de travaux
  // Les ouvriers du corps vont aux chantiers dans l'ordre de priorité de la file (un segment suit sa piste)
  const rank = p => selfBuilt(p) ? 0 : p.type === 'segment' ? prioOf(projectById(p.parent) || p) : prioOf(p);
  const homeFirst = new Set(btpAll().filter(homeBtp).map(a => a.id)), late = p => homeFirst.size && p.btp && !homeFirst.has(p.sub || p.btp) ? 1 : 0; // une entreprise d'ici embauche avant les étrangères
  for (const p of [...state.projects].sort((a, b) => rank(a) - rank(b) || late(a) - late(b))) {
    if (p.status !== 'active' || p.type === 'road') continue;
    const d = depotById(p.depotId);
    const blockers = [], blockMat = [];

    const pool = selfBuilt(p) ? pfree : free;
    // Suspendu faute de fonds (Trésor vide, ou plafond des Travaux publics) : en liste avec son avancement, sans ouvriers ni salaires ni vivres
    if (!selfBuilt(p) && p.hold) {
      for (const q in p.workers) p.workers[q] = 0;
      if (p.camp) p.camp.occupants = 0;
      p.working = false;
      p.blockers = [['plan', 'pause'].includes(p.hold.kind) ? `suspendu : ${p.hold.cause}` : `suspendu : fonds (${p.hold.cause})`];
      p.eta = null;
      p.etaReason = ['plan', 'pause'].includes(p.hold.kind) ? `suspendu : ${p.hold.cause}` : `suspendu : fonds (${p.hold.cause})`;
      continue;
    }
    // Lot A1 : un chantier de district ne travaille que si la caisse du district peut payer sa semaine (la caisse ne descend jamais sous zéro)
    if (p.district && !p.btp && !districtCanPay(p) || p.agency && !p.btp && !agencyCanPay(p)) {
      for (const q in p.workers) p.workers[q] = 0;
      p.working = false;
      p.blockers = [`la caisse ${p.agency ? 'de l’agence' : 'du district'} ne couvre pas la semaine`];
      p.eta = null; p.etaReason = p.blockers[0];
      continue;
    }
    if (p.btp && !(btpShare(p) > 0)) { for (const q in p.workers) p.workers[q] = 0; p.working = false; p.blockers = ['l’entreprise n’a plus d’argent pour ce chantier']; p.eta = null; p.etaReason = p.blockers[0]; continue; }
    const spent0 = p.spent || 0; // dépense de la semaine, comptée au plafond des Travaux publics (chantiers publics)

    const present = {};
    for (const q in p.labor) {
      const needed = p.laborDone[q] < p.labor[q].monthMen - 1e-9;
      p.workers[q] = needed ? Math.floor(Math.min(p.btp ? Math.max(1, p.labor[q].max * worksPace(p)) : p.labor[q].max, Math.max(0, pool[q] || 0)) + 1e-9) : 0;
      pool[q] = (pool[q] || 0) - p.workers[q];
      if (selfBuilt(p)) { state.privateBuilders[q] = (state.privateBuilders[q] || 0) + p.workers[q]; if (needed && !p.btp) state.buildOpen[q] = (state.buildOpen[q] || 0) + Math.max(0, p.labor[q].max - p.workers[q]); }
      if (q === 'Q') { // l'entreprise complète avec les siens, payés par le chantier ; ce qui manque encore, elle le fera venir
        p.guests = 0; const a = p.btp && needed && !p.sub ? btpBySite(p) : null; // une locale ne travaille qu'avec des gens du pays
        if (a) { const M = guestsOf(a), lack = Math.max(0, p.labor[q].max - p.workers[q]), g = Math.min(lack, crews[a.id] || 0); crews[a.id] -= g; M.used += g; M.want += lack - g; p.guests = g; p.workers[q] += g;
          if (g) { const v = g * menWage(), P = btpTop(p); btpPay(p, v); P.btpMenSpent = (P.btpMenSpent || 0) + v; flow('goldOutPrivate', v); extOut('foreign', v); } }
      }
      present[q] = p.workers[q];
      if (needed && !p.workers[q] && selfBuilt(p)) blockers.push(q === 'Q' && p.btp ? menSay(p) : `aucun actif ${q} libre à embaucher`);
      else if (needed && !p.workers[q]) blockers.push(corpsSize(q) ? `les ouvriers ${q} du corps sont tous pris`
        : corpsWanted(q) > corpsHired(q) ? `postes vacants au corps : aucun actif ${q} libre sur le marché du travail`
        : `aucun ouvrier ${q} dans le corps des Travaux publics`);
    }

    // Camp : sans ravitaillement, les ouvriers ne peuvent pas rester
    if (p.camp) {
      const total = Object.values(present).reduce((s, n) => s + n, 0);
      let fed = 1;
      for (const [good, rate] of campNeeds(p)) {
        if (!total) break;
        const share = Math.min(d.stock[good] || 0, chantierOwned(p, good)) / (total * rate); // lot V4-B3 : les vivres du camp sont ceux que le chantier a achetés
        if (share < 1) {
          const w = materialWhere(good, d);
          const none = good === 'food' && w.road + w.port + w.sea < 0.5 ? ' ; plus aucun vivre au port ni en mer : en commander au Commerce' : '';
          blockers.push(`camp : pas assez ${ofGood(good)} (${fmt(tOf(good, d.stock[good] || 0) * 1000)} kg pour ${fmt(tOf(good, total * rate) * 1000)} kg)${none}`);
        }
        fed = Math.min(fed, share);
      }
      for (const q in present) present[q] = Math.floor(present[q] * Math.min(1, fed));
      const stay = Object.values(present).reduce((s, n) => s + n, 0);
      for (const [good, rate] of campNeeds(p)) {
        const eaten = chantierUse(p, good, Math.min(d.stock[good] || 0, stay * rate));
        gflow(good, 'state', eaten);
        d.stock[good] = Math.max(0, (d.stock[good] || 0) - eaten); // déjà payé à l'arrivée par la caisse du chantier
      }
      p.camp.occupants = stay;
    }

    let laborCap = 1;
    const prod = (selfBuilt(p) ? 1 : worksProd()) * healthFactorAt(cellAt(p.x, p.y)); // maître d'œuvre ; famine et fièvres ralentissent
    for (const q in p.labor) laborCap = Math.min(laborCap, (p.laborDone[q] + present[q] * prod / WEEKS_PER_MONTH) / p.labor[q].monthMen);
    let matCap = 1;
    const capOf = {};
    for (const m in p.materials) {
      if (!(p.materials[m] > 0)) continue; // un matériau demandé à 0 (route empierrée sur une piste : ni bois ni outils) ne freine rien ; sinon 0 ÷ 0
      let fromDepot = commissionCover(p, m) > giftOn(p, m) + 1e-6 ? 0 : Math.min(d.stock[m] || 0, chantierOwned(p, m)); // la commission en apporte encore : on l'attend
      capOf[m] = (p.consumed[m] + fromDepot + giftOn(p, m)) / p.materials[m];
      if (p.materials[m] - p.consumed[m] < tailOf(p.materials[m])) capOf[m] = 1; // une miette ne retient pas un chantier fini
      matCap = Math.min(matCap, capOf[m]);
    }
    const next = Math.max(p.progress, Math.min(laborCap, matCap, 1));
    if (matCap < Math.min(laborCap, 1) - 1e-9) {
      for (const m in p.materials) {
        if (capOf[m] > matCap + 1e-9) continue;
        const ch = materialChain(m, d, p);
        blockMat.push({ good: m, stage: ch.stage });
        blockers.push(`manque ${ofGood(m)} sur le chantier : ${ch.text}`);
      }
    }
    const before = p.progress;
    const advanced = next > before + 1e-9;
    for (const m in p.materials) {
      const use = next * p.materials[m] - p.consumed[m];
      if (use > 0) {
        const gift = Math.min(use, giftOn(p, m)); // livré par la commission : rien à payer
        if (gift > 0) p.gift[m] -= gift;
        const bought = use - gift;
        const fromDepot = chantierUse(p, m, bought); // lot V4-B3 : ce que le chantier a acheté à la bourse est à lui et déjà payé (à l'arrivée) ; rien d'autre ne se consomme
        d.stock[m] = Math.max(0, (d.stock[m] || 0) - fromDepot); p.consumed[m] += gift + fromDepot;
        gflow(m, p.private ? 'private' : 'state', gift + fromDepot);
        gflow(m, 'build', gift + fromDepot); // la construction : demande projetée des matériaux
      }
    }
    for (const q in p.labor) p.laborDone[q] = next * p.labor[q].monthMen;
    p.progress = next;
    p.limiting = matCap < laborCap ? 'matériaux' : 'ouvriers';

    // Salaires : on paie le travail fait ; sans matériaux, les ouvriers retournent à leurs affaires
    const possible = Math.min(laborCap, 1) - before; // ce que les ouvriers présents pouvaient faire
    const used = possible > 1e-9 ? clamp((next - before) / possible, 0, 1) : 0;
    let wages = 0;
    for (const q in present) wages += Math.max(0, present[q] - (q === 'Q' ? p.guests || 0 : 0)) * (selfBuilt(p) ? WAGES[q] : corpsWage(q)) / WEEKS_PER_MONTH * used;
    siteSpent(p, wages);
    if (selfBuilt(p)) { payProject(p, wages); toHH('wages', wages); flow('privateBuildWages', wages); if (p.sub) subPay(p, wages); } // payés par la société ou l'entreprise, pas par le Trésor
    else state.weekWages += wages;

    if (advanced !== p.working || (!advanced && blockers.join().replace(/[\d,\s]+/g, '#') !== p.blockers.join().replace(/[\d,\s]+/g, '#'))) {
      p.history.unshift({ day: state.day, msg: advanced ? 'Le chantier avance.' : 'Arrêt : ' + (blockers.join(' ; ') || 'cause inconnue') + '.' });
      if (p.history.length > 8) p.history.length = 8; // la fiche en montre six
    }
    p.working = advanced; p.matWeeks = !advanced && blockMat.length ? (p.matWeeks || 0) + 1 : 0;
    p.blockers = blockers;
    p.blockMat = blockMat; // les biens qui manquent, avec leur étape dans la chaîne (alertes par cause)
    p.qBlockedWeeks = blockers.some(b => b.includes('ouvrier Q')) ? (p.qBlockedWeeks || 0) + 1 : 0;

    if (!selfBuilt(p)) noteWorksSpend((p.spent || 0) - spent0, p.ministry, false, p);
    if (p.type === 'segment') moveFront(p, d);
    if (p.progress >= 1 - 1e-9) completeProject(p);
    else estimateEta(p, d);
  }
  for (const r of state.projects) if (r.type === 'road' && r.status === 'active') updateRoad(r);
  corpsRecord();
}

// Relevé hebdomadaire du corps des ouvriers (lot R2d) : où il a travaillé cette semaine, 8 semaines gardées
function corpsRecord() {
  const pub = state.projects.filter(p => p.status === 'active' && publicWork(p) && p.type !== 'road' && !p.hold);
  const waits = q => pub.filter(p => p.labor[q] && p.laborDone[q] < p.labor[q].monthMen - 1e-9 && !p.workers[q]).length;
  const row = { day: state.day, served: pub.filter(p => Object.values(p.workers).some(n => n > 0)).length, waitN: waits('N'), waitQ: waits('Q') };
  for (const q of ['N', 'Q']) { row['at' + q] = pub.reduce((t, p) => t + (p.workers[q] || 0), 0); row['idle' + q] = Math.floor(corpsIdle(q) + 1e-9); }
  state.corpsHist = [...(state.corpsHist || []), row].slice(-WORKS.historyWeeks);
}

// ETA : le plus lent des ouvriers (au rythme actuel possible) et de l'acheminement des matériaux manquants
function estimateEta(p, d) {
  const tpl = PROJECTS[p.type];
  let weeks = 0;
  p.etaReason = null;
  for (const q in p.labor) {
    const left = p.labor[q].monthMen - p.laborDone[q];
    if (left <= 1e-9) continue;
    // Chantier public : le corps des Travaux publics, à leur productivité ; chantier d'une société ou d'une entreprise : ses propres embauches
    const crew = selfBuilt(p) ? (p.workers[q] || Math.min(p.labor[q].max, Math.max(0, availableLabor(q)))) : Math.min(p.labor[q].max, corpsSize(q));
    const rate = crew * (selfBuilt(p) ? 1 : worksProd()) / WEEKS_PER_MONTH;
    if (rate <= 0) { p.eta = null; p.etaReason = selfBuilt(p) ? (q === 'Q' && p.btp ? menSay(p) : `aucun actif ${q} libre à embaucher`) : `aucun ouvrier ${q} dans le corps`; return; }
    weeks = Math.max(weeks, left / rate);
  }
  const port = portDepot();
  const trip = Math.max(0.25, cartDays(cellOf(port), cellOf(d)));
  const atPort = d.id === port.id;
  for (const m in p.materials) {
    const missing = p.materials[m] - p.consumed[m] - (d.stock[m] || 0) - giftOn(p, m);
    if (missing <= 1e-6) continue;
    const w = materialWhere(m, d);
    let have = w.road + w.port, shipWeeks = 0;
    if (have < missing) {
      let last = null;
      for (const s of [...state.ships].sort((a, b) => a.arriveDay - b.arriveDay)) {
        if (s.good !== m) continue;
        have += s.qty;
        last = s;
        if (have >= missing) break;
      }
      if (have < missing - 1e-6) {
        if (state.importBlocked[m]) { p.eta = null; p.etaReason = `importation ${ofGood(m)} bloquée : ${state.importBlocked[m].toLowerCase().replace(/\.$/, '')}`; return; }
        // Le reste sera importé à son tour : traversée, puis déchargement de toute la file
        const rest = (missing - have) * GOODS[m].tons;
        const seaT = state.ships.reduce((t, x) => t + x.qty * GOODS[x.good].tons, 0);
        shipWeeks = Math.max(shipWeeks, orderedLeadWeeks((bestRoute(m, d) || { route: 'bahari' }).route) + (seaT + rest) / state.port.unloadTPerWeek);
        last = null;
      }
      // Pas de navire retenu : le stock en route et au port suffit (à un arrondi près)
      const queueT = !last ? 0 : state.ships.filter(s => s.arriveDay <= last.arriveDay).reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0);
      if (last) shipWeeks = Math.max(shipWeeks, Math.max(0, last.arriveDay - state.day) / 7 + queueT / state.port.unloadTPerWeek);
    }
    // Charroi : les charrettes du port d'arrivée, sinon celles du pays (le port d'arrivée peut en être dépourvu)
    const carts = cartsInService(portDepot()) || cartsInService();
    if (!atPort && carts < 1) { p.eta = null; p.etaReason = 'aucune charrette en service pour acheminer les matériaux (Veille économique › Société des charrettes)'; return; }
    const cartWeeks = atPort ? 0 : missing * GOODS[m].tons / (carts * cartLoad(cellOf(port), cellOf(d)) * 7 / (2 * trip)) + trip / 7;
    weeks = Math.max(weeks, shipWeeks + (atPort ? 0 : trip / 7), cartWeeks);
  }
  // Au-delà de dix ans au rythme actuel, l'échéance ne veut plus rien dire
  if (!(weeks <= ETA_MAX_WEEKS)) { p.eta = null; p.etaReason = 'plus de dix ans au rythme actuel'; return; }
  p.eta = state.day + Math.ceil(weeks) * 7;
}

function completeProject(p) {
  const tpl = PROJECTS[p.type];
  p.status = 'done';
  p.endDay = state.day;
  p.eta = state.day;
  for (const q in p.workers) p.workers[q] = 0;
  if (tpl && tpl.effect && tpl.effect.gear) gearQuay(p); // lot V4-L1 : l'équipement d'un quai
  if (tpl && tpl.effect && tpl.effect.quay) { buildQuay(p, tpl.effect.quay); reassignLanding(); } houseDeliver(p);  // lot V4-L1 // le port d'arrivée : le plus grand quai d'import
  if (tpl && tpl.effect && tpl.effect.facility) openFacility(p, tpl.effect.facility);
  if (p.type === 'expand' && p.warehouseId) {
    const w = depotById(p.warehouseId);
    if (w && p.extension) { w.ext = (w.ext || 0) + 1; addLog(`${isPortDepot(w) ? `Docks de ${w.name}` : w.name} : extension bâtie, ${fmt(whBuildingSize(w))} niveaux possibles.`); }
    else if (w && isPortDepot(w)) { w.annexes = (w.annexes || 0) + 1; addLog(`Docks de ${w.name} agrandis : ${fmt(capacityOf(w))} t.`); }
    else if (w) { w.level = (w.level || 1) + 1; addLog(`${w.name} agrandi : niveau ${fmt(w.level)}, ${fmt(capacityOf(w))} t.`); }
  }
  if (p.type === 'expand' && p.facilityId && p.extension) { // l'extension : 5 places de plus dans le bâtiment, le niveau ne change pas
    const f = facilityById(p.facilityId);
    if (f) { f.ext = (f.ext || 0) + 1; addLog(`${facilityName(f)} : extension bâtie, ${fmt(buildingSize(f))} niveaux possibles.`); }
  }
  if (p.type === 'expand' && p.facilityId && p.techKey) { // lot V4I-1 : la modernisation finie, l'équipement est en place et l'adaptation commence
    const f = facilityById(p.facilityId);
    const a0 = f && (f.techs || {})[p.techKey];
    if (p.replace && a0) { a0.machineDay = state.day; a0.worn = false; addLog(`${facilityName(f)} : ${machineOf(p.techKey).name} remplacé${MACHINES[p.techKey][0].endsWith('s') ? 's' : ''}, l’amélioration retrouve tout son effet.`); }
    else if (f && !f.ruin && !a0) { adoptTech(f, p.techKey); addLog(`${facilityName(f)} : modernisation achevée (${TECHS[p.techKey].name.toLowerCase()}, ${TECH_KIND_NAMES[techKind(p.techKey)]}) ; l’effet monte de 0 à 100 % en ${fmt(RESEARCH.practiceMonths)} mois d’activité.`); }
  }
  if (p.type === 'expand' && p.facilityId && !p.extension && !p.techKey) {
    const f = facilityById(p.facilityId);
    if (f && (f.firm || p.entType)) for (const q in f.wanted) if (q !== 'Q') f.wanted[q] = maxOf({ ...f, level: (f.level || 1) + 1 }, q); // la société (ou l'entreprise) embauche aux nouveaux postes
    if (f) for (const [k, a] of Object.entries(f.techs || {})) { if (a.kind === 'tools' || a.kind === undefined) a.equip = (a.equip || 0) + equipOf(k); if (a.kind === 'machine') a.machines = (a.machines || 1) + 1; if (a.oxen !== undefined) a.oxen += equipOxenOf(k); } // lot V4I-1 : l'équipement du niveau de plus (dans le chantier) ; une machine de plus (13 décembre 2026)
    if (f) { f.level = (f.level || 1) + 1; addLog(`${facilityName(f)} agrandie : niveau ${fmt(f.level)}, ${Object.keys(FACILITIES[f.type].max).map(q => `${fmtP(maxOf(f, q))} postes ${q}`).join(', ')}.`); }
  }
  if (p.type === 'expand' && p.facilityId && !p.private && !p.entType) { const f = facilityById(p.facilityId); if (f && !f.firm) stateBrings(entKeyOf(f), p.spent || 0, true); } // travaux payés par l'État dans une société mixte : des actions
  if (p.private && p.type === 'expand' && p.privateFunding) settlePrivateExpansionFinance(p); // les fonds non dépensés se libèrent, le crédit inutilisé retourne à l'épargne
  if (tpl && tpl.effect && tpl.effect.reserveAgency) { reserveState().agency = true; addLog('Agence de la réserve stratégique ouverte : la réserve peut acheter dès qu’un entrepôt de réserve est bâti pour un bien (Commerce › Stocks de l’État › Réserve stratégique).'); }
  if (tpl && tpl.effect && tpl.effect.reserveStore) { const g = tpl.effect.reserveStore; reserveState().stores.push({ good: g, x: p.x, y: p.y, depotId: p.depotId }); reserveGood(g); addLog(`Entrepôt de réserve ouvert ${atCell(cellAt(p.x, p.y))} : ${fmt(reserveCapacityQ(g))} ${GOODS[g].unit} de ${GOODS[g].name.toLowerCase()} (${fmt(WAREHOUSE.capacityT)} t), réservé à l’État.`); }
  if (tpl && tpl.effect && tpl.effect.office && p.district) districtOpenOffice(p); // lot B : le service du district s'ouvre, son personnel est embauché
  else if (tpl && tpl.effect && tpl.effect.office) {
    const o = { type: tpl.effect.office, x: p.x, y: p.y }, dd = TRANSFERRED_OFFICES.includes(o.type) ? districtOf(cellAt(p.x, p.y)) : null;
    state.offices.push(o);
    if (dd) { districtTakeOffice(dd, o); districtStaffRecount(); addLog(`${dd.name} : reçoit de l’État ${districtTakenText([o])} à ${cityName(o)}, chantier de l’État fini sur son territoire.`); } // lot BV4-11
    if (SCHOOL.level[o.type]) { schoolFill(); updateLabor(); } // ses premières classes ouvrent
    computeCoverage();
  }
  if (tpl && tpl.effect && tpl.effect.market) { const m = ensureMarket(cellAt(p.x, p.y)); for (const z in MARKET.zones) m[z] = (m[z] || 0) + (tpl.effect.market[z] || 0); botOpen(p, m); addLog(`${marketName(m)} agrandi : ${fmt(m.shops)} boutiques de vivres, ${fmt(m.homes)} de la maison et ${fmt(m.depots)} dépôts.`); }
  if (tpl && tpl.effect && tpl.effect.office === 'borderPost') {
    const d = depotById(p.depotId), k = borderCountryOf(p);
    if (d && !d.warehouse) d.name = `Poste frontière ${dePlace(cellOf(d))}`;
    addLog(`Poste frontière ${dePlace(cellOf(p))} ouvert, face à ${BORDER_COUNTRIES[k].name} : une section de l’armée et une brigade des Douanes s’y affectent. Il n’ouvre aucune route.`);
  }
  // L'avant-poste nord est aussi le poste frontière : les routes de terre (Agba, Aarin, Miji) s'ouvrent, son dépôt devient un entrepôt
  if (tpl && tpl.effect && tpl.effect.office === 'outpost' && !state.border) {
    const d = depotById(p.depotId);
    d.warehouse = true;
    d.reserve = d.reserve || {};
    d.name = `Poste frontière ${dePlace(cellOf(d))}`;
    d.capacity = WAREHOUSE.borderCapacityT;
    d.carts = d.carts || 0;
    state.border = { depotId: d.id };
    addLog(`${d.name} ouvert : il administre la frontière. Une route de terre vers Agba, Aarin ou Miji s’ouvre par un accord de commerce et un poste juxtaposé (Commerce) ; Irin, par un accord de transit.`);
  }
  if (tpl && tpl.effect && tpl.effect.post) { // le poste juxtaposé : son dépôt devient l'entrepôt de transit (100 t par niveau), le stock de personne
    const d = depotById(p.depotId), k = borderCountryOf(p);
    d.warehouse = true; d.reserve = d.reserve || {}; d.owner = 'border'; d.capacity = POSTS.transitTPerLevel; d.level = 1; d.carts = d.carts || 0;
    d.name = `Poste juxtaposé ${dePlace(cellOf(d))} (${BORDER_COUNTRIES[k].name})`;
    (state.posts = state.posts || {})[k] = { depotId: d.id, level: 1, tWeek: 0, heads: 0, jam: 0 };
    addLog(`${d.name} ouvert : la route de terre d’${BORDER_COUNTRIES[k].name} est ouverte (${fmt(POSTS.tPerLevel)} t par semaine, ${fmt(POSTS.transitTPerLevel)} t d’entrepôt de transit).`);
  }
  if (p.type === 'expand' && p.postCountry && postOf(p.postCountry)) {
    const P = postOf(p.postCountry), d = depotById(P.depotId);
    P.level = Math.min(POSTS.maxLevel, P.level + 1); d.level = P.level;
    addLog(`${d.name} agrandi : niveau ${fmt(P.level)}, ${fmt(postCapT(P))} t par semaine, ${fmt(capacityOf(d))} t de transit.`);
  }
  if (tpl && tpl.effect && tpl.effect.town) foundTown(p);
  if (tpl && tpl.effect && tpl.effect.link) pipeDone(p, tpl.effect.link);
  if (tpl && tpl.effect && tpl.effect.cartPark) { // le parc à charrettes : au propriétaire qui l'a bâti (la Société des charrettes)
    const d = depotById(p.depotId);
    const at = p.private ? ateliers().find(a => a.firmId === p.firmId) : null; // le parc d'un Atelier : il vend ses charrettes dressées
    (state.cartParks = state.cartParks || []).push(at ? { id: p.id, depotId: p.depotId, owner: 'atelier', atelierId: at.id, training: [], ready: 0, readyCost: 0 } : { id: p.id, depotId: p.depotId, owner: 'snt' });
    if (at) at.parkBuilding = null;
    addLog(`Parc à charrettes ouvert à ${d ? d.name : 'l’entrepôt'} : ${fmt(CART_PARK.slots)} charrettes en dressage à la fois.`);
  }
  if (tpl && tpl.effect && tpl.effect.riverPort && depotById(p.depotId).warehouse) { // sur la case d'un port ou d'un entrepôt : les chalands accostent là, le dépôt garde son nom
    const d = depotById(p.depotId); d.riverPort = true; riverCompany(); addLog(`${d.name} : les chalands y accostent, au même tarif que dans les autres ports fluviaux.`);
  } else if (tpl && tpl.effect && tpl.effect.warehouse && allPorts().some(P => P.depotId === p.depotId) && depotById(p.depotId).warehouse) {
    const d = depotById(p.depotId);
    d.annexes = (d.annexes || 0) + 1;
    addLog(`Entrepôt annexe du port ${d.name} : ${fmt(WAREHOUSE.capacityT)} t de plus sur les docks (${fmt(capacityOf(d))} t en tout).`);
  } else if (tpl && tpl.effect && tpl.effect.riverQuay) {
    const d = state.depots.find(x => x.riverPort && x.x === p.x && x.y === p.y); if (d) { d.quaysMore = (d.quaysMore || 0) + 1; d.quayFull = 0; addLog(`${d.name} : un appontement de plus, ${fmt(riverQuayT(d))} t par semaine.`); }
  } else if (tpl && tpl.effect && tpl.effect.warehouse) {
    const d = depotById(p.depotId);
    d.warehouse = true;
    d.reserve = d.reserve || {};
    if (p.warehouseOwner && !d.owner) d.owner = p.warehouseOwner; // l'entrepôt bâti par une centrale de ville est le sien
    assignWarehouseOwner(d); // lot V4E
    const others = warehouses().filter(w => w !== d && w.x === d.x && w.y === d.y).length;
    if (d.id !== state.port.depotId) d.name = `Entrepôt ${dePlace(cellAt(d.x, d.y), others ? ' ' + (others + 1) : '')}`;
    d.capacity = d.capacity || WAREHOUSE.capacityT;
    if (tpl.effect.riverPort) { d.riverPort = true; d.name = `Port fluvial ${dePlace(cellOf(d))}`; riverCompany(); addLog(`${d.name} ouvert : son autorité loue le quai à tous les bateliers, au même tarif.`); }
    // Une première flotte, prise au port s'il en a assez ; le reste s'affecte ou s'achète au Commerce
    const port = portDepot();
    const moved = d.id === port.id ? 0 : Math.min(2, Math.max(0, (port.carts || 0) - 4));
    port.carts -= moved;
    d.carts = (d.carts || 0) + moved;
    addLog(`${d.name} ouvert (${fmt(capacityOf(d))} t) : la production voisine y est livrée, les chantiers voisins s’y servent${moved ? `, ${fmt(moved)} charrettes y sont rattachées` : ' ; il n’a pas encore de charrettes'}. Ses réserves se règlent sur la fiche de la Société de distribution.`);
  }
  if (p.agency) agencyDone(p);
  if (p.type === 'segment') finishSegment(p);
  if (p.type === 'railLine') openRailLine(p);
  if (p.type === 'atelierSite') { const a = firmById(p.firmId); if (a) { (a.sites = a.sites || []).push({ depotId: p.depotId, level: 1, river: cellAt(p.x, p.y).terrain === 'river' }); a.buildingSite = null; addLog(`${a.name} ouvre un nouvel Atelier ${atCell(cellAt(p.x, p.y))}.`); } }
  if (p.type === 'atelierLevel') { const a = firmById(p.firmId); if (a) { a.level++; a.building = null; addLog(`${a.name} ouvre un hall de plus (niveau ${fmt(a.level)}).`); } } // 12 décembre 2026 : la ligne ouvre, ses gares et sa compagnie
  // Le camp d'un chantier privé est démonté par la société elle-même : ce n'est pas un dossier de l'État
  if (p.camp && selfBuilt(p)) p.camp.status = 'dismantled';
  else if (p.camp) { p.camp.status = 'pending'; decideCamp(p, true); } // le camp reste (décision de l'auteur, 21 décembre 2026) : il ne disparaît que lorsqu'un bourg le remplace
  const msg = 'Chantier achevé.' + (p.camp && !selfBuilt(p) ? ' Son camp reste, jusqu’à ce qu’un bourg le remplace.' : '');
  p.history.unshift({ day: state.day, msg });
  addLog(`${p.name} : ${msg}`);
}

// Lot V4-L1 : l'équipement achevé spécialise le premier quai libre du port dans sa catégorie
function gearQuay(p) {
  const P = allPorts().find(x => { const q = depotById(x.depotId); return q && q.x === p.x && q.y === p.y; }), c = QUAY_CATS[p.gear], d = P && depotById(P.depotId);
  if (!P || !c) return;
  const i = p.quay !== undefined && p.quay < (P.cats || []).length ? p.quay : (P.cats || []).findIndex(x => !x); // le quai choisi par le joueur
  if (i < 0) { addLog(`${d.name} : l’équipement (${c.gear}) n’a plus de quai libre à spécialiser.`); return; }
  P.cats[i] = p.gear;
  addLog(`${d.name} : le quai ${fmt(i + 1)} est équipé pour ${c.name.toLowerCase()} (${c.gear}) : +${fmt(c.gain * 100)} % de débit pour ces biens, ${fmt(c.N)} dockers de plus.`);
}
// Lot V4-L1 : un quai achevé s'ajoute au port de la case (jusqu'à ce que la côte en permette), ou ouvre un port à un quai sur une case qui n'en a pas
function buildQuay(p, kind) {
  const d = depotById(p.depotId), what = kind === 'stone' ? 'en pierre' : kind === 'wild' ? 'sauvage' : 'en bois';
  const P = allPorts().find(x => x.depotId === d.id);
  if (P && p.redo !== undefined) { // un quai refait en pierre, sur place
    if (p.redo === 'wild' && portWild(P)) { P.wild = portWild(P) - 1; setQuays(P, portQuays(P)); P.mat[P.mat.length - 1] = 's'; } else if (P.mat[p.redo]) P.mat[p.redo] = 's';
    addLog(`${d.name} : un quai est refait en pierre. Il peut maintenant se spécialiser.`); return;
  }
  if (P) {
    if (kind === 'wild') P.wild = portWild(P) + 1;
    setQuays(P, portQuays(P) + 1); if (kind === 'stone') P.mat[P.mat.length - 1] = 's';
    if (P === state.port && d.name === PORT.name) d.name = `${PORT.builtName} ${dePlace(cellOf(d))}`;
    addLog(`${d.name} : quai ${what} achevé, ${fmt(portQuays(P))} quai${portQuays(P) > 1 ? 's' : ''} (${fmt(P.unloadTPerWeek)} t par semaine à quai, entrepôt de ${fmt(capacityOf(d))} t).`);
    return;
  }
  d.warehouse = true;
  d.reserve = d.reserve || {};
  d.carts = d.carts || 0;
  d.name = `Port ${dePlace(cellAt(d.x, d.y))}`;
  state.extraPorts = state.extraPorts || [];
  const NP = { depotId: d.id, quays: 0, unloadTPerWeek: 0, anchorage: lagoonAnchor(d) || findAnchorage(state.cells, d), lastUnloadedT: 0, built: true, wild: kind === 'wild' ? 1 : 0 };
  setQuays(NP, 1); if (kind === 'stone') NP.mat[0] = 's';
  state.extraPorts.push(NP);
  addLog(`${d.name} ouvert : un quai ${what}, ${fmt(quayCapacity(NP))} t par semaine. Il importe et il exporte ; affectez-lui des charrettes.`);
}

// Premier urbanisme achevé : la case devient un bourg officiel, où les ouvriers peuvent loger
function foundTown(p) {
  const c = cellAt(p.x, p.y);
  const atLanding = c.x === state.landing.x && c.y === state.landing.y;
  const n = townsAt(c).length;
  const name = (atLanding ? 'Bourg du débarquement' : c.hamlet ? `Bourg ${affDe(cityName(c))} (ancien hameau)` : `Bourg ${affDe(cityName(c))}`) + (n ? ` (${n + 1})` : '');
  const wasHamlet = !!c.hamlet;
  c.hamlet = false;
  state.towns.push({ x: c.x, y: c.y, name, housing: TOWN.housing, day: state.day, ...(p.pipes ? { pipes: { ...p.pipes } } : {}) });
  addLog(`${name} : ${wasHamlet ? 'le hameau devient officiel. ' : ''}${fmt(TOWN.housing)} lots tracés : les ménages y bâtiront leurs places.`);
}
const townsText = c => { const n = townsAt(c).length; return n > 1 ? `${fmt(n)} bourgs` : 'bourg'; };
const townAt = c => state.towns.find(t => t.x === c.x && t.y === c.y);
// Un projet du socle est « fait » quand un projet de ce type est achevé
const foundationDone = type => state.projects.some(p => p.type === type && p.status === 'done');

// À la fin du chantier : démonter le camp, ou le laisser habité (hameau non officiel)
function decideCamp(p, keep) {
  if (!p.camp || p.camp.status !== 'pending') return;
  const c = cellAt(p.x, p.y);
  if (keep) {
    const home = homeCell();
    const settlers = Math.min(home.pop, Math.round(maxWorkers(p) * CAMP.settleShare));
    home.pop -= settlers;
    c.pop += settlers;
    p.camp.status = 'hamlet';
    const town = townAt(c);
    if (town) {
      // Sur un bourg officiel, ceux qui restent s'installent simplement dans le bourg
      addLog(`Le camp du chantier « ${p.name} » est laissé : ${fmtP(settlers)} ouvriers s’installent au ${town.name.charAt(0).toLowerCase() + town.name.slice(1)}.`);
    } else {
      c.hamlet = true;
      addLog(`Le camp du chantier « ${p.name} » reste habité : hameau non officiel de ${fmtP(settlers)} habitants ${atCell(c)}.`);
    }
  } else {
    p.camp.status = 'dismantled';
    // Une partie du matériel du camp revient au dépôt du chantier
    const d = depotById(p.depotId);
    const back = [];
    for (const [g, q] of Object.entries(p.campKit || {})) {
      const n = Math.floor(q * CAMP.recoverShare);
      if (n > 0 && d) { d.stock[g] = (d.stock[g] || 0) + n; back.push(cargo(g, n)); }
    }
    addLog(`Le camp du chantier « ${p.name} » est démonté${back.length ? ' : ' + back.join(' et ') + ' récupérés' : ''}.`);
  }
  state.dossiers = state.dossiers.filter(x => !(x.type === 'camp' && x.data.projectId === p.id));
  p.history.unshift({ day: state.day, msg: keep ? 'Camp laissé : il devient un hameau.' : 'Camp démonté.' });
}
