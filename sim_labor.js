'use strict';
// Rasi – travail : budget de fonctionnement des ministères (OPEX), corps des ouvriers, marché du travail, ajustement des effectifs.


// ================= Budget de fonctionnement (OPEX) =================
const budgetShare = id => state.budgets[id] ?? 1;          // curseur : part du besoin allouée
const funded = id => Math.min(1, budgetShare(id));          // part du besoin effectivement financée
const bureauName = id => BUREAUS.find(b => b.id === id).name;
// « des Finances », « de l’Intérieur », « de la Santé », « du Commerce » : le nom d'un ministère après « ministère »
const duMinistere = id => { const n = id === 'governor' ? 'Gouverneur' : bureauName(id); return (['finance', 'works', 'transport', 'mines', 'foreign'].includes(id) ? 'des ' : /^[AEIOUÉ]/.test(n) ? 'de l’' : ['commerce', 'governor'].includes(id) ? 'du ' : 'de la ') + n; };
// « les Finances », « l’Économie », « le Commerce », « le Gouverneur » (les hôtes des portefeuilles)
const theMinistry = id => id === 'governor' ? 'le Gouverneur' : id === 'finance' ? 'les Finances' : id === 'holdings' ? 'la Veille économique' : ['justice', 'health', 'defense', 'research'].includes(id) ? 'la ' + bureauName(id) : (/^[AEÉIOU]/.test(bureauName(id)) ? 'l’' : 'le ') + bureauName(id);

// ---------- Marché du travail (jalon 8) ----------
// Réserve de main-d'œuvre : les actifs de chaque qualification, tous groupes confondus.
// L'administration y puise d'abord, puis les exploitations, puis le corps des Travaux publics.
const QS = ['N', 'Q', 'T', 'D'];
const groupActives = g => QS.reduce((s, q) => s + (g.actives[q] || 0), 0);
const groupPop = g => groupActives(g) + g.dependents + (g.trainees || 0); // lot R6 : les stagiaires (N en formation de Q) sont des habitants du groupe, ni actifs ni à charge
const laborPool = q => Object.values(state.groups).reduce((s, g) => s + (g.actives[q] || 0), 0);
const immigrationOpen = () => Object.values(state.channels).some(c => c.open);
// Postes de l'administration, par ministère : personnel des ministères, des bureaux, de l'immigration, charretiers
function adminPosts() {
  const by = {};
  const add = (id, q, n) => { by[id] = by[id] || {}; by[id][q] = (by[id][q] || 0) + n; };
  for (const id in MINISTRY_OPEX) if (founded(id)) for (const q in MINISTRY_OPEX[id].staff || {}) add(id, q, MINISTRY_OPEX[id].staff[q]); // v3 : pas de personnel avant la fondation
  for (const o of state.offices) if (!o.district) for (const q in OFFICE_TYPES[o.type].staff || {}) add(OFFICE_TYPES[o.type].ministry, q, OFFICE_TYPES[o.type].staff[q]);
  if (immigrationOpen()) for (const q in IMMIGRATION.officeStaff) add('interior', q, IMMIGRATION.officeStaff[q]);
  add('transport', 'N', totalCarts());
  for (const a of state.ateliers || []) { add('industry', 'Q', a.staffQ || 0); add('industry', 'N', a.staffN || 0); } // les Ateliers et Chantiers
  for (const k of state.cartParks || []) { add('transport', 'Q', CART_PARK.crew.Q); add('transport', 'N', CART_PARK.crew.N); } // les dresseurs et bouviers des parcs à charrettes
  for (const L of state.railLines || []) { add('transport', 'T', L.locos * RAIL.crew.T); add('transport', 'Q', L.locos * RAIL.crew.Q + L.stations.length * RAIL.stationCrew.Q + RAIL.shopCrew.Q); add('transport', 'N', L.locos * RAIL.crew.N + Math.ceil(L.km / RAIL.cantonnierKm) + L.stations.length * RAIL.stationCrew.N); } // équipes des trains, cantonniers, personnel des gares et atelier de la ligne
  if (state.stf) { add('transport', 'N', state.stf.barges * RIVER.crew.N); add('transport', 'Q', state.stf.barges * RIVER.crew.Q); } // bateliers et patrons des chalands
  for (const P of allPorts()) { for (const [q, n] of Object.entries(QUAY.staff)) add('transport', q, n * (portQuays(P) - portWild(P))); add('transport', 'N', QUAY.wildStaff.N * portWild(P)); for (const c of quayCats(P)) add('transport', 'N', QUAY_CATS[c].N); } // lot V4-L1 : un chef de quai et douze dockers par quai
  if (hqBuilt('foreign')) add('foreign', 'D', state.diplomats); // le corps diplomatique attend le bâtiment des Relations extérieures
  add('works', 'T', state.worksTechs || 0); // techniciens permanents des chantiers
  const teams = state.prospect ? state.prospect.teams || 0 : 0; // équipes permanentes de prospection de l'Économie
  if (teams && founded('economy')) for (const [q, n] of Object.entries(SURVEY.team)) add('mines', q, n * teams);
  if (state.defense) for (const c in state.defense.staff) for (const q in state.defense.staff[c]) if (state.defense.staff[c][q]) add('defense', q, state.defense.staff[c][q]); // lot R13a : les corps de la Défense (douane, gardes-pêche, gardes forestiers, troupes)
  return by;
}
const adminVacant = q => state.labor ? Math.max(0, (state.labor.total[q] || 0) - laborPool(q)) : 0;
// Actifs libres pour le corps : après l'administration et les exploitations
const availableLabor = q => Math.max(0, (state.workforce[q] || 0) - (state.facilityWorkers[q] || 0));
const corpsHired = q => Math.floor(Math.min((state.corpsStaff || state.corps)[q] || 0, availableLabor(q)) + 1e-9); // embauchés (payés), en personnes entières
const corpsSize = q => Math.floor(corpsHired(q) * funded('works') + 1e-9);          // présents si le budget suit
// Corps payé au chantier : seuls les ouvriers qu'appellent les chantiers publics en cours (non suspendus, qui ont encore
// du travail de cette qualification, dans la limite de leur effectif maximal) sont à l'œuvre et payés ; les autres restent
// inscrits au corps, sans salaire, comptés au chômage, et les autres employeurs peuvent les prendre
const corpsDemand = q => state.projects.reduce((s, p) => { const L = (p.labor || {})[q];
  return s + (p.status === 'active' && p.type !== 'road' && !selfBuilt(p) && !p.hold && L && p.laborDone[q] < L.monthMen - 1e-9 ? L.max : 0); }, 0);
const corpsPayroll = q => Math.min(corpsHired(q), corpsDemand(q));  // le besoin de budget : les appelés
const corpsAtWork = q => Math.min(corpsSize(q), corpsDemand(q));    // sur les chantiers (payés)
const corpsIdle = q => Math.max(0, corpsHired(q) - corpsAtWork(q)); // inscrits sans chantier : sans salaire
// Les autres employeurs qui puisent après le corps à l'œuvre : chantiers privés, commerçants, équipes de recherche
const corpsRivals = q => ((state.privateBuilders || {})[q] || 0) + merchantJobs(q) + ((state.researchStaff || {})[q] || 0) + districtJobs(q);
// Corps des ouvriers : le personnel de chantier embauché (state.corpsStaff) suit l'effectif maximal voulu (state.corps),
// par rappel des renvoyés encore disponibles, puis par recrutement, avec un délai. Le personnel administratif est à part (OPEX).
function corpsWeek() {
  const S = state.corpsStaff, R = state.corpsRecall;
  for (const q in state.corps) {
    const avail = availableLabor(q), keep = corpsAtWork(q);
    S[q] = Math.floor(Math.min(S[q] || 0, avail) + 1e-9); // pris par d'autres employeurs (administration, exploitations)
    // Les inscrits sans chantier ne sont pas payés : les chantiers privés, les commerçants et la recherche peuvent les prendre
    S[q] = Math.floor(Math.min(S[q], Math.max(keep, avail - corpsRivals(q))) + 1e-9);
    if (state.corpsDismissed) { S[q] = 0; continue; }
    const target = corpsWanted(q);
    if (S[q] > target) { R[q] = (R[q] || 0) + S[q] - target; S[q] = target; continue; }
    let gap = target - S[q], room = Math.max(0, avail - corpsRivals(q) - S[q]);
    const back = Math.min(gap, room, Math.floor(R[q] || 0));
    S[q] += back; R[q] = (R[q] || 0) - back; gap -= back; room -= back;
    S[q] += Math.min(gap, room, Math.max(WORKS.recruitMin, Math.ceil(target * WORKS.recruitShare)));
  }
  for (const q in R) R[q] = R[q] * (1 - WORKS.recallDecay) < 0.5 ? 0 : R[q] * (1 - WORKS.recallDecay);
}
const corpsBusy = () => worksOrder().some(p => p.status === 'active');
// Tant que les Travaux publics n'ont pas leur siège, le personnel de chantier engageable est plafonné
const corpsCap = q => !hqBuilt('works') ? (MINISTRY_HQ.interimCorps[q] ?? Infinity) : Infinity;
const corpsWanted = q => Math.min(state.corps[q] || 0, corpsCap(q));
// Renvoyer le personnel de chantier quand il n'y a plus de chantier : il retourne dans la réserve de main-d'œuvre
function dismissCorps() {
  if (corpsBusy()) return 'Des chantiers sont en cours : le personnel de chantier ne peut pas être renvoyé.';
  const n = Object.values(state.corpsStaff).reduce((t, x) => t + x, 0);
  for (const q in state.corpsStaff) { state.corpsRecall[q] = (state.corpsRecall[q] || 0) + state.corpsStaff[q]; state.corpsStaff[q] = 0; }
  state.corpsDismissed = true;
  addLog(`Travaux publics : ${fmtP(n)} ouvriers de chantier renvoyés ; ils retournent dans la réserve de main-d’œuvre (autre emploi ou chômage).`);
  return null;
}
function recallCorps() {
  if (!state.corpsDismissed) return 'Le personnel de chantier n’est pas renvoyé.';
  state.corpsDismissed = false;
  const back = Object.entries(state.corpsRecall).map(([q, n]) => `${fmtP(Math.min(n, availableLabor(q)))} ${q}`).join(', ');
  addLog(`Travaux publics : rappel du personnel de chantier. Reviennent ceux encore disponibles (${back || 'aucun'}) ; le reste se recrute peu à peu.`);
  return null;
}
function makeLeader(isPublic) {
  const r = makeRng(state.seed * 7919 + state.nextId * 31 + state.day);
  // Le chef vient des groupes présents : les fondateurs surtout (plus encore pour une entreprise publique)
  const w = Object.entries(ETHNICITIES).map(([k, e]) => [e, groupPop(state.groups[k]) * (k === 'founders' ? (isPublic ? 6 : 3) : 1)]);
  const tot = w.reduce((t, [, v]) => t + v, 0) || 1;
  let x = r() * tot, ethnicity = 'Adjedji';
  for (const [e, v] of w) { if (x < v) { ethnicity = e; break; } x -= v; }
  const N = LEADERS.names[ethnicity];
  const pick = a => a[Math.floor(r() * a.length)];
  const comp = clamp(Math.round(1 + r() * 2 + r() * 2), 1, 5);
  return { name: `${pick(N.first)} ${pick(N.last)}`, age: Math.round(28 + r() * 30), ethnicity, competence: comp,
    fortune: Math.round((isPublic ? 300 + r() * 1500 : 1500 + r() * 8000) / 50) * 50 };
}
const leaderFactor = ent => ent && ent.leader ? 1 + LEADERS.competenceEffect * (ent.leader.competence - 3) : 1;
const leaderText = L => L ? `${L.name}, ${fmt(L.age)} ans, ${L.ethnicity} · compétence ${fmt(L.competence)}/5 (${fmtSigned(LEADERS.competenceEffect * (L.competence - 3) * 100)} % de production) · fortune ${fmt(L.fortune)}` : '—';
function ensureLeaders() {
  for (const t in state.enterprises) if (!state.enterprises[t].leader) state.enterprises[t].leader = makeLeader(true);
  for (const x of state.firms || []) if (!x.leader) x.leader = makeLeader(false);
  if (state.snd && !state.snd.leader) state.snd.leader = makeLeader(true);
  if (state.snt && !state.snt.leader) state.snt.leader = makeLeader(true);
  // Personnalités de l'État : le gouverneur, un ministre par ministère, un directeur par direction
  const P = state.people = state.people || { ministers: {}, directors: {} };
  const fresh = () => { state.nextId++; return makeLeader(true); }; // chaque tirage a sa graine
  if (!P.governor) P.governor = fresh();
  for (const b of BUREAUS) if (b.group === 'Ministères' && b.id !== 'justice' && !P.ministers[b.id]) P.ministers[b.id] = fresh(); // la Justice : nommé à sa fondation, le tirage des autres ne bouge pas
  for (const m in DIRECTIONS) for (const d of DIRECTIONS[m]) if (!P.directors[m + ':' + d.id]) P.directors[m + ':' + d.id] = fresh();
}
// L'annuaire des personnalités du pays : fonction et fiche de chacun
function personalities() {
  const P = state.people || { ministers: {}, directors: {} }, list = [];
  if (P.governor) list.push({ group: 'Gouvernement', role: 'Gouverneur de Rasi', L: P.governor, ref: { ministry: 'governor' } });
  for (const b of BUREAUS) if (b.group === 'Ministères' && P.ministers[b.id] && ministryShown(b.id)) list.push({ group: 'Gouvernement', role: `Ministre ${duMinistere(b.id)}`, L: P.ministers[b.id], ref: { ministry: b.id } });
  for (const d of state.districts || []) list.push({ group: 'Chefs de district', role: `Chef du ${d.name.replace(/^District/, 'district')}`, L: d.chief, ref: { district: d.id } });
  for (const m in DIRECTIONS) for (const d of DIRECTIONS[m]) if (P.directors[m + ':' + d.id]) list.push({ group: 'Directeurs', role: `${d.name} (${bureauName(m)})`, L: P.directors[m + ':' + d.id] });
  for (const t in state.enterprises) if (state.enterprises[t].leader) list.push({ group: 'Entreprises publiques', role: ENTERPRISES[t].name, L: state.enterprises[t].leader, ref: { enterprise: t } });
  if (state.snd && state.snd.leader) list.push({ group: 'Entreprises publiques', role: DISTRIBUTION.name, L: state.snd.leader, ref: { enterprise: 'snd' } });
  if (state.snt && state.snt.leader) list.push({ group: 'Entreprises publiques', role: 'Société des charrettes de Rasi', L: state.snt.leader, ref: { enterprise: 'snt' } });
  for (const x of state.firms || []) if (x.leader && !x.closed) list.push({ group: 'Sociétés privées', role: x.name, L: x.leader, ref: { firm: x.id } });
  for (const x of (state.merchants || []).filter(y => y.negociant)) list.push({ group: 'Négociants', role: `Négociant en ${MERCHANTS.specialtyNames[x.specialty]}, ${marketName(state.markets[x.market])}`,
    L: { name: x.name, ethnicity: x.ethnicity, age: x.age, competence: 3, fortune: Math.round(merchantWealth(x)) } });
  return list;
}

// ================= Ajustement des effectifs (patch 2, lot 6) =================
// Ventes hebdomadaires moyennes d'un producteur (4 semaines), exportations comprises
const avgWeeklySales = (e, g) => { const H = e.soldHist || []; return H.length ? H.reduce((t, h) => t + (h[g] || 0), 0) / H.length : 0; };
// L'unité d'ajustement : une équipe type pour un atelier, un ouvrier N pour une exploitation (le contremaître ne bouge pas)
const staffUnit = f => FACILITIES[f.type].crew || { N: 1 };
const unitsOf = (f, staff) => Math.floor(Math.min(...Object.entries(staffUnit(f)).map(([q, n]) => (staff[q] || 0) / n)) + 1e-9);
const unitSize = f => Object.values(staffUnit(f)).reduce((t, n) => t + n, 0);
const adjStaff = f => Object.keys(staffUnit(f)).reduce((t, q) => t + (f.wanted[q] || 0), 0);
// Sites publics : mode automatique ou fixe, et effectif minimal (plancher, en personnes) ; les sociétés privées sont toujours en automatique.
// État entrepreneur : l'État règle l'emploi à sa guise, site par site (fixe par défaut, ou automatique au-dessus du plancher).
// Doctrine mixte : les entreprises embauchent selon leurs ventes (toujours automatique) et suivent le plancher fixé par l'État.
function staffMode(f) {
  if (f.firm) return 'auto';
  const d = fxS('entDoctrine');
  return d === 'mixte' ? 'auto' : d === 'etat' ? f.staffMode || 'fixed' : f.staffMode || 'auto';
}
// Plancher de l'État : au plus STAFFING.floorMaxShare (50 %) de l'effectif maximal du site, en personnes entières
const staffFloorMax = f => Math.floor(Object.keys(staffUnit(f)).reduce((t, q) => t + maxOf(f, q), 0) * STAFFING.floorMaxShare + 1e-9);
const staffMin = f => f.firm ? 0 : Math.min(f.staffMin || 0, staffFloorMax(f));
const freeActives = q => Math.max(0, freeForResearch(q) - ((state.researchStaff || {})[q] || 0));
const siteOwnerName = f => f.firm ? (firmById(f.firm) || {}).name || 'Société privée' : ENTERPRISES[f.type].name;
const coverText = c => c === null || c === undefined ? '—' : c === Infinity || c > 99 ? 'plus de 99 sem.' : `${fmt(c)} sem.`;
// Parties antérieures (à chaque chargement, sans effet la seconde fois) : le plancher par défaut (l'effectif de départ du site,
// qui empêchait toute baisse) disparaît, un plancher réglé par le joueur reste ; en doctrine mixte, il n'y a plus d'effectif fixe :
// un site qui l'était garde son effectif comme plancher.
// Bâtiments (design v3) : un site ou un entrepôt (docks compris) déjà au-delà de 10 niveaux reçoit les extensions qu'il lui
// faut, déjà payées ; rien de plus à payer ; un agrandissement en cours finit à son ancien prix (le chantier garde ses quantités).
function migrateBuildings() {
  for (const f of state.facilities) { const over = (f.level || 1) - typeMaxLevel(f.type); if (over > 0 && (f.ext || 0) * BUILDING.extensionPlaces < over) f.ext = Math.ceil(over / BUILDING.extensionPlaces); }
  for (const w of state.depots) { if (!w.warehouse && !isPortDepot(w)) continue; const over = whLevel(w) - WAREHOUSE_EXPAND.maxLevel; if (over > 0 && (w.ext || 0) * BUILDING.extensionPlaces < over) w.ext = Math.ceil(over / BUILDING.extensionPlaces); }
}
function migrateMixedStaffing() {
  if (!state.floorsReset) {
    state.floorsReset = true;
    const reset = state.facilities.filter(f => !f.firm && f.staffMin > 0 && f.staffMin === Object.values(FACILITIES[f.type].start || {}).reduce((t, n) => t + n, 0));
    for (const f of reset) f.staffMin = 0;
    if (reset.length) addLog(`Planchers d’effectif : ${fmtP(reset.length)} site${reset.length > 1 ? 's' : ''} public${reset.length > 1 ? 's' : ''} perd${reset.length > 1 ? 'ent' : ''} le plancher par défaut (son effectif de départ), qui empêchait toute baisse ; l’État fixe désormais lui-même les planchers qu’il veut (fiche d’entreprise).`);
  }
  // un plancher au-delà de la moitié de l'effectif maximal (parties antérieures) est ramené à cette moitié
  for (const f of state.facilities) if (!f.firm && (f.staffMin || 0) > staffFloorMax(f)) f.staffMin = staffFloorMax(f);
  if (fxS('entDoctrine') !== 'mixte') return;
  const moved = state.facilities.filter(f => !f.firm && f.staffMode === 'fixed');
  for (const f of moved) { f.staffMin = Math.min(staffFloorMax(f), Math.max(f.staffMin || 0, adjStaff(f))); f.staffMode = 'auto'; }
  if (moved.length) addLog(`Doctrine mixte : ${fmtP(moved.length)} site${moved.length > 1 ? 's' : ''} en effectif fixe passe${moved.length > 1 ? 'nt' : ''} en automatique, avec leur effectif comme plancher de l’État.`);
}
// Effectif voulu d'un site (lot R10, partie 4), en unités d'ajustement : la production que le marché attend de lui (sa part de la demande attendue du bien,
// plus la correction du stock des producteurs sur 3 mois), divisée par ce que produit une unité d'effectif ; jamais au-dessus du maximum du site ni sous le plancher
function staffTargetUnits(f, o, minU, maxU) {
  const def = FACILITIES[f.type], perUnit = siteOutputMonth(def, staffUnit(f));
  const fullOut = siteOutputMonth(def, Object.fromEntries(Object.keys(def.max).map(q => [q, maxOf(f, q)])));
  const capSites = o.cap - (o.indep || 0), share = capSites > 1e-9 ? Math.min(1, fullOut / capSites) : 1; // la part du site dans ce que les sites du pays peuvent produire
  const weeks = siteHasCat(f, 'occasional') ? SUPPLY_RULES.occasionalWeeks : STAFFING.stockTargetWeeks; // un vendeur occasionnel garde 8 semaines de production pour les chantiers
  const need = (o.expected + (weeks * o.expected / WEEKS_PER_MONTH - o.stock) / STAFFING.stockDrainMonths) * share;
  return clamp(Math.ceil(need / Math.max(1e-9, perUnit) - 1e-9), minU, maxU);
}
// Un ouvrier de plus (une unité d'effectif) rapporte-t-il plus que son salaire ? Sa production au prix du marché, moins ce qu'elle coûte hors salaires
// (intrants, charroi, outils, mesurés sur le site ; à défaut, les intrants au prix du marché)
function workerPays(f, g) {
  const def = FACILITIES[f.type], U = staffUnit(f), s = siteCostSummary(f);
  const nonWage = s && s.out > 1e-6 ? (s.cost.inputs + s.cost.transport + s.cost.wear) / s.out : Object.entries(inputsOf(def)).reduce((t, [gi, per]) => t + per * marketPrice(gi), 0);
  return siteOutputMonth(def, U) * (marketPrice(g) - nonWage) > Object.entries(U).reduce((t, [q, k]) => t + k * WAGES[q], 0);
}
function staffAdjustMonth() {
  const S = STAFFING, done = [];
  const free = Object.fromEntries(QS.map(q => [q, Math.floor(freeActives(q) + 1e-9)]));
  for (const f of state.facilities) {
    if (f.ruin) continue;
    const e = entOf(f);
    if (!e || e.closed) continue;
    // Lot R5 : un ranch emploie un ouvrier par 20 têtes (ses soigneurs), quelles que soient ses ventes : son cheptel se constitue
    // Borne (lot V4A-1q) : un ranch qui vend peu de son lait n'embauche pas tous les soigneurs du cheptel : au plus la part du lait vendue sur les 8 dernières semaines
    // (au moins un soigneur ; sans huit semaines d'ouverture, pas de borne)
    if (f.type === 'ranch') {
      let need = Math.ceil((f.herd || 0) / RANCH.headsPerWorker - 1e-9);
      const eR = entOf(f), H = eR && eR.soldHist8 || [];
      if (H.length >= STAFFING.ranchSalesWeeks && state.day - (f.openDay ?? -1e9) >= STAFFING.ranchSalesWeeks * 7 && f.herd > 0) {
        const sold = H.reduce((t, h) => t + (h[FACILITIES.ranch.output] || 0), 0) / H.length, pot = f.herd * RANCH.milkPerHeadMonth / WEEKS_PER_MONTH;
        need = Math.min(need, Math.max(1, Math.ceil(need * Math.min(1, sold / Math.max(1e-9, pot)) - 1e-9)));
      }
      const n = Math.min(maxOf(f, 'N'), Math.max(f.staffMin || 0, need), Math.floor(free.N + (f.wanted.N || 0) + 1e-9)); if (n !== f.wanted.N) { free.N -= n - (f.wanted.N || 0); f.wanted.N = n; } continue; }
    const g = FACILITIES[f.type].output, o = goodOutlook(g, e), cover = o.cover; // la perspective du bien (lot R10, partie 2)
    // La famine appelle les fermes : le manque de vivres des ménages est une demande de plus (perspective du bien) ; un site vivrier embauche alors sans regarder sa marge
    const famine = isFoodSite(f) && !!state.hh && state.hh.coverage < HEALTH.famineBelow;
    f.cover = cover;
    if (staffMode(f) !== 'auto' || state.day - (f.openDay ?? -1e9) < S.graceWeeks * 7) continue;
    if (!(o.expected > 1e-9) && !(o.stock > 1e-9)) continue; // ni demande ni stock : rien à lire
    const U = staffUnit(f), n = unitsOf(f, f.wanted), size = unitSize(f);
    const minU = Math.ceil(staffMin(f) / size - 1e-9);
    const maxU = Math.floor(Math.min(...Object.entries(U).map(([q, k]) => maxOf(f, q) / k)) + 1e-9);
    let target = staffTargetUnits(f, o, minU, maxU), why = '';
    if (target > n) {
      if (f.fishCapped) continue; // pêcherie bridée par le quota ou le repos : le stock bas ne vient pas d'un manque de pêcheurs
      if (!famine && !workerPays(f, g)) { target = n; why = 'un ouvrier de plus ne rapporte pas son salaire'; }
    }
    if (target === n) continue;
    // Chaque mois, l'effectif comble un quart de l'écart avec l'effectif voulu, à la hausse comme à la baisse (au moins une unité)
    const step = Math.max(1, Math.round(Math.abs(target - n) * S.targetGap));
    let n2;
    if (target > n) n2 = Math.min(target, n + step, n + Math.floor(Math.min(...Object.entries(U).map(([q, k]) => (free[q] || 0) / k)) + 1e-9));
    else n2 = Math.max(target, n - step, Math.min(n, minU));
    if (n2 === n) continue;
    const before = adjStaff(f);
    for (const [q, k] of Object.entries(U)) { if (n2 > n) free[q] -= (n2 - n) * k; f.wanted[q] = n2 * k; }
    const after = adjStaff(f);
    done.push({ id: f.id, name: f.firm ? siteOwnerName(f) : `${siteOwnerName(f)} ${dePlace(cellAt(f.x, f.y))}` /* une société privée porte déjà le nom du lieu */, before, after, cover, target: target * size, famine });
    addLog(`${siteOwnerName(f)} ${cellName(f)} : effectif voulu ${fmtP(target * size)}, effectif ${fmtP(before)} → ${fmtP(after)}${n2 > n ? (famine ? ' ; famine : les fermes embauchent' : ' ; la demande attendue dépasse la production') : ' ; la production dépasse la demande attendue'}.`);
  }
  state.staffAdj = { day: state.day, list: done };
  if (done.length) {
    const down = done.filter(x => x.after < x.before), up = done.filter(x => x.after > x.before);
    const sum = xs => xs.reduce((t, x) => t + Math.abs(x.after - x.before), 0);
    pushEvent('staffadj', 2, `Effectifs ajustés ce mois : ${[down.length && `${fmtP(down.length)} site${down.length > 1 ? 's' : ''} réduit${down.length > 1 ? 's' : ''} (−${fmtP(sum(down))} personnes, production au-dessus de la demande attendue)`, up.length && `${fmtP(up.length)} augmenté${up.length > 1 ? 's' : ''} (+${fmtP(sum(up))}, demande attendue au-dessus de la production)`].filter(Boolean).join(', ')} : ${done.map(x => `${x.name} ${fmtP(x.before)} → ${fmtP(x.after)} (voulu ${fmtP(x.target)})`).join(' ; ')}.`, goTo('holdings'));
  }
}
// ================= Formation des N en Q (lot R6) =================
// Chaque mois, si des postes Q sont vacants au-delà des Q déjà en formation, jusqu'à TRAINING.perMonth (réglable de 0 à 10) N commencent une
// formation de 6 mois : d'abord des chômeurs, puis des indépendants, chez les fondateurs et les migrants (jamais les contractuels). Le stagiaire
// ne travaille pas (il sort des actifs : ni chômeur, ni actif libre) ; le Trésor paie 720 par Q, au fonctionnement de l'Économie : 100 par mois
// de bourse au ménage du stagiaire, 20 par mois aux formateurs (versés aux ménages comme un salaire). Sans trésorerie, aucun nouveau départ.
// À la fin, il devient un actif Q de son groupe, libre d'être embauché : aucun poste ne lui est réservé.
const trainingState = () => (state.training = state.training || { perMonth: TRAINING.perMonth, batches: [], started: 0, finished: 0, costYear: {}, last: null });
const trainingCount = () => (state.training ? state.training.batches.length : 0);
const trainingMonthCost = () => trainingCount() * (TRAINING.stipendMonth + TRAINING.trainerMonth);
// Postes Q vacants : administration, sites, corps des ouvriers (ce qu'appellent les chantiers)
function qVacancies() {
  const admin = adminVacant('Q');
  const sites = state.facilities.reduce((s, f) => s + Math.max(0, (f.wanted.Q || 0) - (f.workers.Q || 0)), 0);
  const corps = 'Q' in state.corps ? Math.max(0, Math.min(state.corps.Q || 0, corpsDemand('Q')) - corpsAtWork('Q')) : 0;
  return { admin, sites, corps, total: admin + sites + corps };
}
// Les N qu'on peut former : chômeurs d'abord, puis indépendants, fondateurs et migrants seulement
function trainingSources() {
  const out = { unemployed: 0, indep: 0 };
  for (const k of TRAINING.groups) { const x = state.hh && state.hh.groups ? state.hh.groups[k] : null, g = state.groups[k]; if (x && g) { const n = Math.floor(g.actives.N || 0); out.unemployed += Math.min(n, Math.max(0, Math.floor(x.unemployed + 1e-9))); out.indep += Math.min(n, Math.max(0, Math.floor(x.indep + 1e-9))); } }
  return out;
}
function trainingMonth() {
  const T = TRAINING, S = trainingState(), L = S.last = { day: state.day, started: 0, blocked: null };
  const want = Math.max(0, Math.floor(S.perMonth));
  let n = Math.min(want, qVacancies().total - trainingCount());
  if (want <= 0) { L.blocked = 'les départs en formation sont réglés à zéro'; return; }
  if (n <= 0) { L.blocked = 'aucun poste Q vacant au-delà des stagiaires en cours'; return; }
  let cash = state.treasury - (state.penaltiesDue || 0);
  const left = {};
  for (const k of T.groups) { const x = state.hh && state.hh.groups ? state.hh.groups[k] : null; left[k] = { unemployed: x ? Math.floor(x.unemployed + 1e-9) : 0, indep: x ? Math.floor(x.indep + 1e-9) : 0 }; }
  for (; n > 0; n--) {
    if (cash < T.costPerQ) { L.blocked = 'trésorerie insuffisante pour un nouveau départ'; break; }
    let from = null;
    for (const src of ['unemployed', 'indep']) { from = T.groups.find(k => left[k][src] >= 1 && (state.groups[k].actives.N || 0) >= 1); if (from) { left[from][src]--; break; } }
    if (!from) { L.blocked = 'aucun N sans emploi ni indépendant à former'; break; }
    const g = state.groups[from];
    g.actives.N -= 1; g.trainees = (g.trainees || 0) + 1;
    S.batches.push({ id: state.nextId++, group: from, start: state.day, end: state.day + Math.round(T.months * 30.44) });
    S.started++; L.started++; cash -= T.costPerQ;
  }
  if (L.started) addLog(`Formation : ${fmtP(L.started)} ouvrier${L.started > 1 ? 's' : ''} non qualifié${L.started > 1 ? 's' : ''} (N) commence${L.started > 1 ? 'nt' : ''} six mois de formation pour devenir qualifié${L.started > 1 ? 's' : ''} (Q) ; ${fmtP(qVacancies().total)} poste${qVacancies().total > 1 ? 's' : ''} Q vacant${qVacancies().total > 1 ? 's' : ''}.`);
}
// Chaque semaine : les formations finies donnent des Q, et le coût de l'année se cumule
function trainingWeek() {
  const S = state.training;
  if (!S) return;
  const y = gameDate().getUTCFullYear();
  S.costYear[y] = (S.costYear[y] || 0) + opexConsumed('economy') / WEEKS_PER_MONTH;
  const done = S.batches.filter(b => b.end <= state.day);
  if (!done.length) return;
  S.batches = S.batches.filter(b => b.end > state.day);
  for (const b of done) { const g = state.groups[b.group]; g.trainees = Math.max(0, (g.trainees || 0) - 1); g.actives.Q = (g.actives.Q || 0) + 1; S.finished++; }
  addLog(`Formation : ${fmtP(done.length)} ouvrier${done.length > 1 ? 's' : ''} qualifié${done.length > 1 ? 's' : ''} (Q) de plus${done.length > 1 ? ', libres' : ', libre'} d’être embauché${done.length > 1 ? 's' : ''}.`);
}
// ================= Encadrement (lot R6) =================
// Les sites n'emploient plus de Q en permanence : chaque mois, chaque site en effectif automatique (public ou privé) appelle autant de contremaîtres
// que valent leur salaire : le k-ième Q est appelé si la production qu'il fait gagner, au prix du marché, dépasse un salaire Q. Les contremaîtres
// se pourvoient parmi les Q libres, sinon le poste reste vacant (il compte pour la formation). En effectif fixe (État entrepreneur), les contremaîtres
// suivent les N chaque semaine, assez pour les encadrer tous (foremenFor, sim_production.js ; correctif du 1er décembre) : le calcul mensuel n'y touche pas.
// Valeur mensuelle de la production d'un site à l'effectif N voulu, sans effet d'encadrement : sortie au prix du marché, moins les intrants d'un atelier
function siteValueMonth(f) {
  const def = FACILITIES[f.type], n = f.wanted.N || 0;
  if (n < 1) return 0;
  const base = siteOutputMonth(def, { N: n });
  return Math.max(0, base * marketPrice(def.output) - Object.entries(inputsOf(def)).reduce((t, [g, per]) => t + base * per * marketPrice(g), 0));
}
function foremenWanted(f) {
  const n = f.wanted.N || 0;
  if (n <= FOREMAN.free) return 0;
  const base = siteValueMonth(f);
  let k = 0;
  while (k < maxOf(f, 'Q') && base * (supervisionFactor(n, k + 1) - supervisionFactor(n, k)) > WAGES.Q) k++;
  return k;
}
function foremenMonth() {
  for (const f of state.facilities) { if (f.ruin || (!f.firm && staffMode(f) === 'fixed')) continue; f.wanted.Q = foremenWanted(f); }
}
// Producteurs d'un bien, au pluriel (« fermes » pour les vivres)
const producersName = g => { const t = Object.keys(FACILITIES).find(k => FACILITIES[k].output === g); return t && ENTERPRISES[t] ? ENTERPRISES[t].name.replace(/ publi(que|c)s$/, '').toLowerCase() : 'producteurs'; };
// Alertes « Information » : un prix intérieur qui a baissé de plus de 10 % en un an, avec la raison
function priceDropAlerts() {
  const out = [];
  for (const g of Object.keys(state.prices || {})) {
    const r = priceYearAgo(g), now = marketPrice(g);
    if (!r || now > r.p[g] * (1 - DOMESTIC_PRICE.dropAlert)) continue;
    const c0 = r.c[g], c1 = avgUnitCost(g), I = (state.priceInfo || {})[g] || {};
    const why = [c0 && c1 && c1 < c0 * 0.98 ? `productivité des ${producersName(g)} en hausse` : null, I.cover > DOMESTIC_PRICE.coverHigh || I.cover === undefined ? `stocks invendus de ${fmt(Math.min(99, I.cover ?? 99))} semaines de demande` : null].filter(Boolean).join(', ') || 'offre supérieure à la demande';
    out.push({ key: 'pdrop:' + g, text: `${GOODS[g].name} : prix intérieur ${fmtSigned((now / r.p[g] - 1) * 100)} % en un an (${fmt(r.p[g])} → ${fmt(now)}) ; ${why}.` });
  }
  return out;
}
// Le relevé du prix intérieur d'il y a un an (courbe mensuelle)
function priceYearAgo(g) { const H = state.priceHist || []; const r = H.length >= 13 ? H[H.length - 13] : null; return r && r.p[g] ? r : null; }

// ---------- L'emploi par case (12 décembre 2026, demande de l'auteur) ----------
// Chaque semaine, les postes de chaque case (sites, chantiers, Ateliers, charretiers de ses entrepôts) sont pris d'abord par ses habitants
// actifs, puis par ceux des huit cases voisines ; ce qui reste d'actifs est le chômage de la case, ramené au chômage du pays
// (c.jobs, c.actives, c.unemployed). Les porteurs viennent de là.
function localEmployment() {
  const cells = state.cells, jobs = new Map(), key = (x, y) => x + ',' + y, addJ = (x, y, n) => { if (n > 0) jobs.set(key(x, y), (jobs.get(key(x, y)) || 0) + n); };
  for (const f of state.facilities) if (!f.ruin) addJ(f.x, f.y, Object.values(f.workers || {}).reduce((t, n) => t + n, 0));
  for (const p of state.projects) if (p.status === 'active') addJ(p.x, p.y, Object.values(p.workers || {}).reduce((t, n) => t + n, 0));
  for (const a of state.ateliers || []) { const d = depotById(a.depotId); if (d) addJ(d.x, d.y, (a.staffQ || 0) + (a.staffN || 0)); }
  for (const w of warehouses()) addJ(w.x, w.y, Math.ceil(w.cartsUsed || 0));
  for (const k of state.cartParks || []) { const d = depotById(k.depotId); if (d) addJ(d.x, d.y, CART_PARK.crew.Q + CART_PARK.crew.N); } // le parc, sur la case de son entrepôt
  for (const L of state.railLines || []) for (const id of L.stations) { const d = depotById(id); if (d) addJ(d.x, d.y, RAIL.stationCrew.Q + RAIL.stationCrew.N); } // le personnel de chaque gare, sur sa case
  // L'administration : le personnel de chaque ministère sur la case de son siège (sinon la capitale), celui des bureaux sur leur case
  const capC = cellOf(capitalDepot() || portDepot());
  for (const id in MINISTRY_OPEX) if (founded(id)) { const hq = state.projects.find(p => p.type === hqType(id) && p.status === 'done'), n = Object.values(MINISTRY_OPEX[id].staff || {}).reduce((t, v) => t + v, 0); addJ(hq ? hq.x : capC.x, hq ? hq.y : capC.y, n); }
  for (const o of state.offices) addJ(o.x, o.y, Object.values((OFFICE_TYPES[o.type] || {}).staff || {}).reduce((t, v) => t + v, 0));
  const U = Object.values((state.hh && state.hh.groups) || {}).reduce((t, x) => t + Math.max(0, x.unemployed || 0), 0);
  const popAll = cells.reduce((t, c) => t + (c.pop || 0), 0), E = [...jobs.values()].reduce((t, n) => t + n, 0);
  const rate = popAll > 0 ? Math.min(1, (E + U) / popAll) : 0;
  const free = new Map();
  for (const c of cells) if (c.pop > 0) free.set(key(c.x, c.y), c.pop * rate);
  for (const [k, n] of jobs) {
    const [x, y] = k.split(',').map(Number); let need = n;
    const own = free.get(k) || 0, t0 = Math.min(own, need); free.set(k, own - t0); need -= t0;
    if (need > 0) { const nb = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if ((dx || dy) && free.get(key(x + dx, y + dy)) > 0) nb.push(key(x + dx, y + dy));
      const avail = nb.reduce((t, kk) => t + free.get(kk), 0), take = Math.min(need, avail);
      for (const kk of nb) free.set(kk, free.get(kk) - take * free.get(kk) / Math.max(1e-9, avail)); }
  }
  const rawU = [...free.values()].reduce((t, v) => t + Math.max(0, v), 0), scale = rawU > 0 ? U / rawU : 0;
  for (const c of cells) { const k = key(c.x, c.y); c.jobs = Math.round(jobs.get(k) || 0); c.actives = Math.round((c.pop || 0) * rate); c.unemployed = Math.floor(Math.max(0, free.get(k) || 0) * scale); }
}

