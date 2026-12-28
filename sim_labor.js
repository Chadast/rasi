'use strict';
// Rasi – travail : budget de fonctionnement des ministères (OPEX), corps des ouvriers, marché du travail, ajustement des effectifs.


// ================= Budget de fonctionnement (OPEX) =================
const budgetShare = id => votedShare(id) ?? state.budgets[id] ?? 1; // part du besoin payée : le montant voté face au besoin (sim_session.js) ; en entier avant le premier budget
const funded = id => Math.min(1, budgetShare(id));          // part du besoin effectivement financée
const bureauName = id => BUREAUS.find(b => b.id === id).name;
// « des Finances », « de l’Intérieur », « de la Santé », « du Commerce » : le nom d'un ministère après « ministère »
const duMinistere = id => { const n = id === 'governor' ? 'Gouverneur' : bureauName(id); return (['finance', 'works', 'transport', 'mines', 'foreign'].includes(id) ? 'des ' : /^[AEIOUÉ]/.test(n) ? 'de l’' : ['commerce', 'governor'].includes(id) ? 'du ' : 'de la ') + n; };
// « les Finances », « l’Économie », « le Commerce », « le Gouverneur » (les hôtes des portefeuilles)
const theMinistry = id => id === 'governor' ? 'le Gouverneur' : ['finance', 'works', 'transport', 'mines', 'foreign'].includes(id) ? 'les ' + bureauName(id) : id === 'holdings' ? 'la Veille économique' : ['justice', 'health', 'defense', 'research'].includes(id) ? 'la ' + bureauName(id) : (/^[AEÉIOU]/.test(bureauName(id)) ? 'l’' : 'le ') + bureauName(id);

// « le Bureau du commerce », « l’Hôtel des finances », « la Préfecture en dur » : le bâtiment d'un ministère, au milieu d'une phrase
const theBuilding = id => { const n = PROJECTS[hqType(id)].name; return (/^[AEÉIOUH]/.test(n) ? 'l’' : /^(Résidence|Préfecture|Capitainerie)/.test(n) ? 'la ' : 'le ') + n; };

// ---------- Marché du travail (jalon 8) ----------
// Réserve de main-d'œuvre : les actifs de chaque qualification, tous groupes confondus.
// L'administration y puise d'abord, puis les exploitations, puis le corps des Travaux publics.
const QS = ['N', 'Q', 'T', 'D'];
const groupActives = g => QS.reduce((s, q) => s + (g.actives[q] || 0), 0);
const groupPop = g => groupActives(g) + g.dependents + (g.trainees || 0); // lot R6 : les élèves de l'établissement spécialisé et ceux de l'étranger sont des habitants du groupe, ni actifs ni à charge
// Les équipes des programmes de recherche sont réservées (24 décembre 2026, demande de l'auteur) : personne d'autre ne peut les prendre
const researchHeld = q => (state.researchStaff || {})[q] || 0;
const ownPool = q => Math.max(0, laborPool(q) - researchHeld(q) - urbanHeld(q)); // les gens des services de la ville tiennent leur place (sim_services.js)
// Le sous-emploi (Charles, 28 décembre 2026) : un poste N revient d'abord à un N ; resté vide, un Q sans poste le prend, payé au salaire du poste.
// De même un T sur un poste Q, un D sur un poste T. Il remonte dès qu'un poste de son niveau l'attend. state.under[q] : ceux du dessus qui tiennent un poste q.
const ABOVE = { N: 'Q', Q: 'T', T: 'D' }, BELOW = { Q: 'N', T: 'Q', D: 'T' };
const underIn = q => (state.under || {})[q] || 0, underOut = q => BELOW[q] ? underIn(BELOW[q]) : 0;
const postPool = q => Math.max(0, ownPool(q) - underOut(q) + underIn(q));
// Les postes tenus à ce niveau, puis ceux qui attendent quelqu'un
const postsHeld = q => (state.facilityWorkers[q] || 0) + (state.corps && q in state.corps ? corpsAtWork(q) : 0) + ((state.privateBuilders || {})[q] || 0) + merchantJobs(q) + districtJobs(q);
const postsAsked = q => sitesVacant(q) + (state.corps && q in state.corps ? Math.max(0, Math.min(corpsWanted(q), corpsDemand(q)) - corpsAtWork(q)) : 0) + ((state.buildOpen || {})[q] || 0);
function underSet(total) {
  const has = {}, asks = {}, U = {}; for (const q of QS) { has[q] = ownPool(q); asks[q] = (total[q] || 0) + postsHeld(q) + postsAsked(q); }
  for (const q in ABOVE) { const n = Math.floor(Math.min(Math.max(0, asks[q] - has[q]), Math.max(0, has[ABOVE[q]] - asks[ABOVE[q]])) + 1e-6); if (n >= 1) U[q] = n; }
  state.under = U;
}
// Qui peut être embauché à ce niveau : les siens sans poste, puis ceux du dessus qui n'en ont pas non plus
const hireable = q => freeActives(q) + (ABOVE[q] ? Math.max(0, freeActives(ABOVE[q]) - underIn(q)) : 0);
const laborPool = q => Object.values(state.groups).reduce((s, g) => s + (g.actives[q] || 0), 0);
const immigrationOpen = () => Object.values(state.channels).some(c => c.open);
// Postes de l'administration, par ministère : personnel des ministères, des bureaux, de l'immigration, charretiers
function adminPosts() {
  const by = {};
  const add = (id, q, n) => { by[id] = by[id] || {}; by[id][q] = (by[id][q] || 0) + n; };
  for (const id in MINISTRY_OPEX) if (founded(id)) for (const q in crewOf(id)) add(id, q, crewOf(id)[q]); // pas de personnel avant la fondation ; l'effectif grandit équipe par équipe (sim_filieres.js)
  for (const o of state.offices) if (!o.district) for (const [q, n] of Object.entries(officeStaff(o))) add(OFFICE_TYPES[o.type].ministry, q, n); // une école : selon ses classes ouvertes
  if (immigrationOpen()) for (const q in IMMIGRATION.officeStaff) add('interior', q, IMMIGRATION.officeStaff[q]);
  add('transport', 'N', totalCarts());
  for (const q in BOURSE.desk) add('commerce', q, exchangeStaff(q)); // les directions de la Bourse
  for (const a of state.ateliers || []) { add('industry', 'Q', a.staffQ || 0); add('industry', 'N', a.staffN || 0); } // les Ateliers et Chantiers
  for (const k of state.cartParks || []) { add('transport', 'Q', CART_PARK.crew.Q); add('transport', 'N', CART_PARK.crew.N); } // les dresseurs et bouviers des parcs à charrettes
  for (const L of state.railLines || []) { add('transport', 'T', L.locos * RAIL.crew.T); add('transport', 'Q', L.locos * RAIL.crew.Q + L.stations.length * RAIL.stationCrew.Q + RAIL.shopCrew.Q); add('transport', 'N', L.locos * RAIL.crew.N + Math.ceil(L.km / RAIL.cantonnierKm) + L.stations.length * RAIL.stationCrew.N); } // équipes des trains, cantonniers, personnel des gares et atelier de la ligne
  { const n = btpAll().reduce((t, a) => t + ((a.btp.techs || {}).home || 0), 0); if (n > 0) add('works', 'T', n); const d = btpAll().filter(a => (a.btp.techs || {}).chief).length; if (d > 0) add('works', 'D', d); } // les techniciens d'ici employés par les entreprises de travaux
  if (state.stf) { add('transport', 'N', armedBarges() * RIVER.crew.N); add('transport', 'Q', armedBarges() * RIVER.crew.Q); } // bateliers et patrons des chalands
  for (const P of allPorts()) { for (const [q, n] of Object.entries(QUAY.staff)) add('transport', q, n * (portQuays(P) - portWild(P))); add('transport', 'N', QUAY.wildStaff.N * portWild(P)); for (const c of quayCats(P)) add('transport', 'N', QUAY_CATS[c].N); } // lot V4-L1 : un chef de quai et douze dockers par quai
  for (const p of (state.abroad ? state.abroad.posts : [])) { const S = p.status === 'open' ? embStaff(p) : ABROAD.base; for (const q in S) add('foreign', q, S[q]); } // nos postes à l'étranger
  if (hqBuilt('foreign')) add('foreign', 'D', state.diplomats); // le corps diplomatique attend le bâtiment des Relations extérieures
  { const n = hqPosts(); if (n) add('industry', 'D', n); const e = epPosts(); for (const q in e) add('finance', q, e[q]); } // les sièges des groupes privés ; l'Épargne populaire (payés par eux)
  { const s = cellStaff(); for (const q in s) if (s[q]) add('works', q, s[q]); } // les cellules de marchés publics
  for (const k in state.secOffices || {}) for (const q in state.secOffices[k]) add('finance', q, state.secOffices[k][q]); // les secrétariats du Cabinet (sim_session.js)
  for (const k in state.bodies || {}) add(HOUSES_STATE[k].host, 'D', 1); // les directeurs des agences
  add('works', 'T', worksTechsKept()); // techniciens permanents des chantiers
  { const n = teamsOut(); if (n) for (const q in SURVEY.team) add('mines', q, SURVEY.team[q] * n); } // les équipes de prospection
  if (state.defense) for (const c in state.defense.staff) for (const q in state.defense.staff[c]) if (state.defense.staff[c][q]) add('defense', q, state.defense.staff[c][q]); // lot R13a : les corps de la Défense (douane, gardes-pêche, gardes forestiers, troupes)
  return by;
}
const adminVacant = q => state.labor ? Math.max(0, (state.labor.total[q] || 0) - postPool(q)) : 0;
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
// Les autres employeurs qui puisent après le corps à l'œuvre : chantiers privés, commerçants (les équipes de recherche sont déjà ôtées des actifs, updateLabor)
const corpsRivals = q => ((state.privateBuilders || {})[q] || 0) + merchantJobs(q) + districtJobs(q);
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
// Les noms déjà portés par quelqu'un qu'on voit : deux personnalités ne s'appellent plus pareil, et un nom de famille ne revient pas dans la même assemblée (24 décembre 2026)
function namesTaken() {
  const P = state.people || {}, D = state.defense || {}, L = [P.governor, ...Object.values(P.ministers || {}), ...Object.values(P.directors || {}), ...Object.values((state.council || {}).members || {}), ...Object.values(D.cmd || {}), ...(state.districts || []).map(d => d.chief), ...patrons().map(p => p.L || p), ...(state.firms || []).map(x => x.leader), ...Object.values(state.enterprises || {}).map(e => e.leader)];
  return new Set(L.filter(x => x && x.name).map(x => x.name));
}
const lastNameOf = n => String(n).split(' ').slice(1).join(' ');
// Un nom tiré qui n'est à personne ; keep : les noms de famille à éviter en plus
function freshName(N, r, keep = null) {
  const pick = a => a[Math.floor(r() * a.length)], T = namesTaken(); let n = '';
  for (let i = 0; i < 12; i++) { n = `${pick(N.first)} ${pick(N.last)}`; if (!T.has(n) && !(keep && keep.has(lastNameOf(n)))) return n; }
  return n;
}
function makeLeader(isPublic) {
  const r = makeRng(state.seed * 7919 + state.nextId * 31 + state.day);
  // Le chef vient des groupes présents : les fondateurs surtout (plus encore pour une entreprise publique)
  const w = Object.entries(ETHNICITIES).map(([k, e]) => [e, groupPop(state.groups[k]) * (k === 'founders' ? (isPublic ? 6 : 3) : 1)]);
  const tot = w.reduce((t, [, v]) => t + v, 0) || 1;
  let x = r() * tot, ethnicity = 'Adjedji';
  for (const [e, v] of w) { if (x < v) { ethnicity = e; break; } x -= v; }
  const N = LEADERS.names[ethnicity];
  const name = freshName(N, r), comp = clamp(Math.round(1 + r() * 2 + r() * 2), 1, 5);
  return { name, age: Math.round(28 + r() * 30), ethnicity, competence: comp,
    fortune: Math.round((isPublic ? 300 + r() * 1500 : 1500 + r() * 8000) / 50) * 50 };
}
const leaderFactor = ent => (ent && ent.leader ? 1 + LEADERS.competenceEffect * (ent.leader.competence - 3) : 1) * mgmtOf(ent); // la gestion du groupe (sim_groupes.js)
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
  for (const b of BUREAUS) if (b.group === 'Ministères' && !['justice', 'school'].includes(b.id) && !P.ministers[b.id]) P.ministers[b.id] = fresh(); // la Justice : nommé à sa fondation, le tirage des autres ne bouge pas
  for (const m in DIRECTIONS) for (const d of DIRECTIONS[m]) if (!P.directors[m + ':' + d.id]) P.directors[m + ':' + d.id] = fresh();
}
// L'annuaire des personnalités du pays : fonction et fiche de chacun
function personalities() {
  const P = state.people || { ministers: {}, directors: {} }, list = [];
  if (P.governor) list.push({ group: 'Gouvernement', role: 'Gouverneur de Rasi', L: P.governor, ref: { ministry: 'governor' } });
  for (const b of BUREAUS) if (b.group === 'Ministères' && ministerOf(b.id) && ministryShown(b.id)) list.push({ group: 'Gouvernement', role: `Ministre ${duMinistere(b.id)}`, L: P.ministers[b.id], ref: { ministry: b.id } });
  for (const d of state.districts || []) list.push({ group: 'Chefs de district', role: `Chef du ${d.name.replace(/^District/, 'district')}`, L: d.chief, ref: { district: d.id } });
  for (const m in DIRECTIONS) for (const d of DIRECTIONS[m]) if (P.directors[m + ':' + d.id]) list.push({ group: 'Directeurs', role: `${d.name} (${bureauName(m)})`, L: P.directors[m + ':' + d.id] });
  for (const t in state.enterprises) if (state.enterprises[t].leader) list.push({ group: 'Entreprises publiques', role: ENTERPRISES[t].name, L: state.enterprises[t].leader, ref: { enterprise: t } });
  if (state.snd && state.snd.leader) list.push({ group: 'Entreprises publiques', role: DISTRIBUTION.name, L: state.snd.leader, ref: { enterprise: 'snd' } });
  if (state.snt && state.snt.leader) list.push({ group: 'Entreprises publiques', role: 'Société des charrettes de Rasi', L: state.snt.leader, ref: { enterprise: 'snt' } });
  list.push(...patronCards()); // les patrons, et ce qu'ils possèdent (ui_groupes.js)
  for (const x of (state.merchants || []).filter(y => y.negociant)) list.push({ group: 'Négociants', role: `Négociant en ${MERCHANTS.specialtyNames[x.specialty]}, ${marketName(state.markets[x.market])}`,
    L: { name: x.name, ethnicity: x.ethnicity, age: x.age, competence: 3, fortune: Math.round(merchantWealth(x)) } });
  return list;
}

// ================= Le marché du travail : le salaire de chaque entreprise (24 décembre 2026) =================
// Chaque entreprise a, par qualification, ce qu'elle paie (w, la moyenne de ses salariés) et ce qu'elle propose à un nouveau (o). WAGES est le barème de l'État.
// Celui qui est en poste ne baisse jamais ; une nouvelle embauche peut se faire moins cher quand il y a des chômeurs. Aucun lien avec l'indice des prix.
const payOf = (e, q) => { const p = e && e.pay && e.pay[q]; return p ? p.w : WAGES[q]; };
const offerOf = (e, q) => { const p = e && e.pay && e.pay[q]; return p ? p.o : WAGES[q]; };
const payrollMonth = (e, staff) => Object.entries(staff || {}).reduce((t, [q, n]) => t + n * payOf(e, q), 0);
// Le prix moyen des douze derniers mois : une pénurie de deux mois ne fait pas bouger les salaires
const yearPrice = g => { const H = (state.priceHist || []).slice(-LABOR_MARKET.priceMonths).map(r => r.p && r.p[g]).filter(v => v > 0); return H.length ? H.reduce((t, v) => t + v, 0) / H.length : marketPrice(g); };
// Ce que gagne un indépendant sur sa terre, récolte mangée comprise, en moyenne sur l'année
const landNow = () => { const h = state.hh, n = h && h.groups ? Object.values(h.groups).reduce((t, x) => t + (x.indep || 0), 0) : 0; return n >= 1 ? ((h.independent || 0) + (h.kindValue || 0)) * WEEKS_PER_MONTH / n : null; };
// jamais plus que la récolte d'une parcelle au prix de l'année : quand ils ne sont plus que quelques-uns, les ventes des récoltes d'avant, partagées entre eux, faisaient croire
// à une fortune, et tous les salaires montaient derrière (sauvegarde de 1870, 24 décembre 2026)
const landMost = () => qOf('food', indepHarvestMonth()) * yearPrice('food');
const landIncome = () => Math.min(state.landPay ?? landNow() ?? 0, landMost());
function landIncomeWeek() {
  const v = landNow();
  if (v !== null) { const v = Math.min(landNow(), landMost()); state.landPay = state.landPay === undefined ? v : state.landPay + (v - state.landPay) / WEEKS_PER_YEAR; }
}
// Le salaire moyen que paient les entreprises (le barème de l'État si elles n'emploient personne)
function marketWage(q) {
  let n = 0, v = 0;
  for (const f of state.facilities) { const k = f.ruin ? 0 : f.workers[q] || 0; if (k > 0) { n += k; v += k * payOf(entOf(f), q); } }
  return n >= 1 ? v / n : WAGES[q];
}
const familyFood = () => { const F = LABOR_MARKET.family; return qOf('food', HOUSEHOLDS.foodNeedTPerUCMonth * F.uc / F.workers) * yearPrice('food'); };
// Le prix habituel d'une qualification autour d'une case (24 décembre 2026, demande de l'auteur) : ce que paient les entreprises du district, entre le 25e et le 75e percentile.
// Chaque entreprise compte pour une : un groupe qui paie très bien ne tire personne. À moins de quatre entreprises, on ajoute les plus proches. Une entreprise neuve commence à ce prix ; il ne s'impose à personne
let usualMemo = { day: -1, state: null, ents: null, at: new Map(), land: new Map() };
const usualNow = () => usualMemo.day === state.day && usualMemo.state === state ? usualMemo : (usualMemo = { day: state.day, state, ents: null, at: new Map(), land: new Map() });
function usualWage(q, c = homeCell()) {
  const M = usualNow(), k = q + idx(c.x, c.y); if (M.at.has(k)) return M.at.get(k);
  M.ents = M.ents || [...sitesByEnt()];
  const d = districtOf(c), xs = [];
  for (const [e, sites] of M.ents) {
    const S = e.pay && e.pay[q] ? sites.filter(f => (f.workers[q] || 0) >= 1) : []; if (!S.length) continue;
    xs.push({ v: e.pay[q].w, own: d && S.some(f => districtOf(cellOf(f)) === d), far: Math.min(...S.map(f => Math.hypot(f.x - c.x, f.y - c.y))) });
  }
  const own = xs.filter(x => x.own), L = (own.length >= LABOR_MARKET.usualMin ? own : [...own, ...xs.filter(x => !x.own).sort((a, b) => a.far - b.far)].slice(0, LABOR_MARKET.usualMin)).map(x => x.v).sort((a, b) => a - b);
  const mid = L.slice(Math.floor(L.length / 4), Math.ceil(L.length * 3 / 4)), v = mid.length ? mid.reduce((t, x) => t + x, 0) / mid.length : WAGES[q];
  M.at.set(k, v); return v;
}
// La terre ne retient quelqu'un que là où il reste une parcelle libre : dans le district de la case (sans case : quelque part dans le pays)
function landOpen(c) {
  const M = usualNow(), d = c && districtOf(c), k = c ? d ? d.id : 'hors' : 'pays'; if (M.land.has(k)) return M.land.get(k);
  const v = settlementCells().some(x => (!c || districtOf(x) === d) && freeHa(x) >= indepHa()); M.land.set(k, v); return v;
}
const landHere = c => landOpen(c) ? landIncome() : 0;
// Ce qu'un ouvrier accepte au moins, autour d'une case
const wageFloor = (q, c) => q === 'N' ? Math.max(landHere(c), familyFood(), minWageRise() > 0 ? WAGES_BASE.N * (1 + minWageRise()) : 0) : LABOR_MARKET.above * (c ? usualWage(QS[QS.indexOf(q) - 1], c) : marketWage(QS[QS.indexOf(q) - 1]));
// Ce qu'un ouvrier rapporte à l'entreprise par mois, au prix de l'année : sa production moins intrants, transport et usure ; une équipe se partage au prorata des salaires
function wageCap(sites, q) {
  let best = 0;
  for (const f of sites) {
    const def = FACILITIES[f.type], U = staffUnit(f), s = siteCostSummary(f), g = def.output;
    const other = s && s.out > 1e-6 ? (s.cost.inputs + s.cost.transport + s.cost.wear) / s.out : Object.entries(inputsOf(def, f)).reduce((t, [i, per]) => t + per * marketPrice(i), 0);
    const per = siteOutputMonth(def, U) * (yearPrice(g) - other) * (techEffects(f).output || 1) / Object.entries(U).reduce((t, [k, n]) => t + n * WAGES_BASE[k], 0);
    best = Math.max(best, per * WAGES_BASE[q]);
  }
  return best * LABOR_MARKET.keepShare;
}
const sitesByEnt = () => { const M = new Map(); for (const f of state.facilities) if (!f.ruin) { const e = entOf(f); if (e && !e.closed) { if (!M.has(e)) M.set(e, []); M.get(e).push(f); } } return M; };
// Le plus qu'une entreprise offre pour les ouvriers qui lui manquent : la hausse vaut aussi pour ceux qu'elle a déjà. Elle monte donc tant que l'équipe complète, payée plus cher,
// rapporte plus que l'équipe incomplète au prix habituel. Une usine neuve à moitié vide va loin ; une entreprise à qui il manque un seul homme bouge peu, jusqu'à ce qu'on lui en prenne d'autres
const topBid = (cap, usual, have, open) => cap <= usual ? cap : cap - have * (cap - usual) / Math.max(1, have + open);
// Chaque semaine, la surenchère : qui a des postes vides offre 1 % de plus, qui n'en a pas et voit des chômeurs offre moins aux nouveaux ; l'entreprise qui perd ses ouvriers monte à son tour
function wagesWeek() {
  const L = LABOR_MARKET, U = Object.fromEntries(QS.map(q => [q, unemploymentOf(q)]));
  for (const [e, sites] of sitesByEnt()) for (const q of new Set(sites.flatMap(f => staffKeys(FACILITIES[f.type])))) {
    const c = cellOf(sites[0]), usual = usualWage(q, c), floor = wageFloor(q, c), sum = k => sites.reduce((t, f) => t + ((f[k] || {})[q] || 0), 0);
    const heads = sum('wanted'), pay = e.pay = e.pay || {}, p = pay[q] = pay[q] || { w: Math.max(floor, usual), o: Math.max(floor, usual), n: heads }; // une entreprise neuve commence au prix habituel
    const open = sum('vac'), asked = sum('ask4');
    if (heads > p.n) p.w = (p.n * p.w + (heads - p.n) * p.o) / heads; // les nouveaux entrent au salaire proposé
    p.n = heads; p.why = '';
    // Des ouvriers au repos ne sont pas payés : n'importe qui peut les prendre. À la reprise, l'entreprise réembauche au prix du jour (24 décembre 2026)
    if (heads && !asked) p.back = true; else if (asked && p.back) { delete p.back; if (usual > p.o) { p.o = usual; p.w = Math.max(p.w, p.o); } }
    if (!heads && !asked) { p.o = Math.max(floor, usual); p.w = p.o; continue; } // plus personne : elle repartira du prix habituel
    const cap = wageCap(sites, q), top = topBid(cap, Math.max(floor, usual), asked - open, open);
    if (open >= 1) { if (top > p.o * (1 + 1e-6)) { p.o = Math.min(top, p.o * (1 + L.step)); p.why = 'postes vides'; } else p.why = 'plafond'; }
    else if (U[q] > L.idle) { p.o *= 1 - L.ease; p.why = 'chômage'; }
    if (p.o > cap && p.o > floor) { p.o = Math.max(floor, p.o * (1 - L.step)); p.why = 'plafond'; } // elle ne peut plus suivre : elle propose moins aux nouveaux
    p.o = Math.max(p.o, floor); p.w = Math.max(p.w, p.o); // celui qui est en poste suit la hausse, jamais la baisse
  }
  for (const f of state.facilities) { delete f.vac; delete f.ask4; }
  // La Société des charrettes suit la course : 1 % de plus par semaine jusqu'au prix habituel du pays, et son tarif avec
  if (state.snt) { const u = usualWage('N'), w = driverPay(); if (u > w * (1 + 1e-6)) state.snt.pay = Math.min(u, w * (1 + L.step)); }
  state.wageIndex = marketWage('N') / WAGES_BASE.N;
}
// Une fois par an, en janvier : le barème de l'État rejoint ce que paient les entreprises
function stateWagesYear() {
  const L = LABOR_MARKET, was = { ...WAGES }, idx = state.wageIdx = state.wageIdx || {};
  for (const q of QS) {
    const n = state.facilities.reduce((t, f) => t + (f.ruin ? 0 : f.workers[q] || 0), 0), rise = clamp(marketWage(q) / WAGES[q] - 1, 0, L.stateMax);
    if (n >= L.stateHeads && rise > 0.0005) idx[q] = (idx[q] || 1) * (1 + rise);
  }
  applyWages();
  const up = QS.filter(q => WAGES[q] > was[q] + 0.01);
  state.lastWages = { day: state.day, up: up.map(q => [q, was[q], WAGES[q]]) };
  addLog(up.length ? `Barème de l’État : il rejoint ce que paient les entreprises (${up.map(q => `${q} ${fmtP(was[q])} → ${fmtP(WAGES[q])}`).join(', ')} par mois).` : `Barème de l’État inchangé : les entreprises ne paient pas mieux (N ${fmtP(WAGES.N)} par mois).`);
}
// Partie antérieure (une seule fois, SAVE_VERSION 97) : chaque entreprise part de ce qu'elle payait ; rien ne change le premier jour
function migrateLaborMarket() {
  delete state.cpiAtIndex; delete state.lastIndexation;
  addLog(`Marché du travail : les salaires ne suivent plus l’indice des prix. Chaque entreprise fixe les siens ; elles partent toutes de ${fmtP(WAGES.N)} par mois pour un N.`);
}
// Partie antérieure (une seule fois, SAVE_VERSION 98) : les salaires montés par l'erreur sur le gain d'un paysan reviennent à ce qu'un ouvrier rapporte, ou au plancher
function migrateWages98() {
  let n = 0; state.landPay = state.landPay === undefined ? undefined : Math.min(state.landPay, landMost());
  for (const q of QS) for (const [e, sites] of sitesByEnt()) { const p = (e.pay || {})[q]; if (!p) continue; const top = Math.max(wageCap(sites, q), wageFloor(q), WAGES[q]); if (p.w > top * 1.02 || p.o > top * 1.02) { p.w = Math.min(p.w, top); p.o = Math.min(p.o, top); n++; } }
  if (n) { state.wageIndex = marketWage('N') / WAGES_BASE.N; addLog(`Salaires corrigés : ${fmt(n)} entreprises payaient bien plus qu’un ouvrier ne rapporte, à cause d’une erreur sur ce que gagne un paysan.`); }
}
// Qui travaille où, chaque semaine : chacun garde son poste ; ceux qui cherchent vont au mieux payé, distance comptée ; quelques-uns quittent le moins bien payé
// pour un poste vide mieux payé. Quand les bras manquent, le moins bien payé perd les siens. Rend ce que chaque site garde pour la semaine (f.hold).
function allotWorkers(free) {
  const L = LABOR_MARKET, near = c => { let n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const k = cellAt(c.x + x, c.y + y); n += k ? k.unemployed || 0 : 0; } return n; };
  const sites = state.facilities.filter(f => !f.ruin), kept = {};
  for (const f of sites) f.hold = {};
  for (const q of QS) {
    const S = sites.filter(f => (f.wanted[q] || 0) > 0).map(f => { const want = Math.min(f.wanted[q], maxOf(f, q)), e = entOf(f), o = Math.max(offerOf(e, q), payOf(e, q)); return { f, want, n: Math.floor(Math.min(want, f.workers[q] || 0) + 1e-9), o: offerOf(e, q) * (near(f) > 0 ? 1 : 1 - L.far), w: o }; });
    let pool = Math.floor((free[q] || 0) + 1e-9) - S.reduce((t, x) => t + x.n, 0);
    const low = [...S].sort((a, b) => a.w - b.w), high = [...S].sort((a, b) => b.o - a.o);
    for (const x of low) { if (pool >= 0) break; const k = Math.min(x.n, -pool); x.n -= k; pool += k; }
    for (const x of high) { if (pool <= 0) break; const k = Math.min(pool, Math.max(0, Math.floor(x.want - x.n + 1e-9))); x.n += k; pool -= k; }
    let moves = Math.ceil(S.reduce((t, x) => t + x.n, 0) * L.move);
    for (const x of high) for (const y of low) { if (moves <= 0 || x.want - x.n < 1 || x.o < y.w * (1 + L.gap)) break; const k = Math.min(moves, Math.floor(x.want - x.n + 1e-9), y.n); if (y !== x && k > 0) { x.n += k; y.n -= k; moves -= k; } }
    for (const x of S) x.f.hold[q] = x.n;
    kept[q] = S.reduce((t, x) => t + x.n, 0);
  }
  return kept;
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
  return d === 'mixte' ? 'auto' : d === 'etat' ? goalCovers(f) ? 'auto' : f.staffMode || 'up' : f.staffMode || 'auto'; // « up », en État entrepreneur (27 décembre 2026) : le site embauche quand la demande monte et ne renvoie personne de lui-même ; avant, il restait gelé à son effectif de départ. Et // une cible règle elle-même l'effectif
}
// Plancher de l'État : au plus STAFFING.floorMaxShare (50 %) de l'effectif maximal du site, en personnes entières
const staffFloorMax = f => Math.floor(Object.keys(staffUnit(f)).reduce((t, q) => t + maxOf(f, q), 0) * STAFFING.floorMaxShare + 1e-9);
const staffMin = f => f.firm ? 0 : Math.min(f.staffMin || 0, staffFloorMax(f));
const freeActives = q => freeForResearch(q); // les équipes de recherche sont déjà ôtées (updateLabor)
const siteOwnerName = f => f.firm ? (firmById(f.firm) || {}).name || 'Société privée' : ENTERPRISES[entKeyOf(f)].name;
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
  const nonWage = s && s.out > 1e-6 ? (s.cost.inputs + s.cost.transport + s.cost.wear) / s.out : Object.entries(inputsOf(def, f)).reduce((t, [gi, per]) => t + per * marketPrice(gi), 0);
  return siteOutputMonth(def, U) * (marketPrice(g) - nonWage) > Object.entries(U).reduce((t, [q, k]) => t + k * offerOf(entOf(f), q), 0);
}
function staffAdjustMonth() {
  const S = STAFFING, done = [];
  const free = Object.fromEntries(QS.map(q => [q, Math.floor(hireable(q) + 1e-9)]));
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
      const n = Math.min(maxOf(f, 'N'), Math.max(f.staffMin || 0, need)); if (n !== f.wanted.N) { free.N -= n - (f.wanted.N || 0); f.wanted.N = n; } continue; }
    const g = FACILITIES[f.type].output, o = goodOutlook(g, e), cover = o.cover; // la perspective du bien (lot R10, partie 2)
    // La famine appelle les fermes : le manque de vivres des ménages est une demande de plus (perspective du bien) ; un site vivrier embauche alors sans regarder sa marge
    const famine = isFoodSite(f) && !!state.hh && state.hh.coverage < HEALTH.famineBelow;
    f.cover = cover;
    if (staffMode(f) === 'fixed' || state.day - (f.openDay ?? -1e9) < S.graceWeeks * 7) continue;
    const goal = !f.firm && goalCovers(f);
    if (!goal && !(o.expected > 1e-9) && !(o.stock > 1e-9)) continue; // ni demande ni stock : rien à lire
    const U = staffUnit(f), n = unitsOf(f, f.wanted), size = unitSize(f);
    const minU = Math.ceil(staffMin(f) / size - 1e-9);
    const maxU = Math.floor(Math.min(...Object.entries(U).map(([q, k]) => maxOf(f, q) / k)) + 1e-9);
    let target = staffTargetUnits(f, o, minU, maxU), why = '';
    { const w = goal ? goalUnits(f, maxU) : 0; if (w > target) { target = w; f.goalPush = true; } else f.goalPush = false; } // la cible fixée par l'État
    if (target > n) {
      if (f.fishCapped) continue; // pêcherie bridée par le quota ou le repos : le stock bas ne vient pas d'un manque de pêcheurs
      if (!famine && !(f.goalPush && stateRuns()) && !workerPays(f, g)) { target = n; why = 'un ouvrier de plus ne rapporte pas son salaire'; }
    }
    if (target === n || target < n && staffMode(f) === 'up') continue;
    // Chaque mois, l'effectif comble un quart de l'écart avec l'effectif voulu, à la hausse comme à la baisse (au moins une unité)
    const step = Math.max(1, Math.round(Math.abs(target - n) * (f.goalPush && stateRuns() ? GOAL.step : S.targetGap)));
    let n2;
    if (target > n) n2 = Math.min(target, n + step); // sans personne de libre, le poste s'ouvre quand même : elle ira chercher ses ouvriers chez les autres (24 décembre 2026)
    else n2 = Math.max(target, n - step, Math.min(n, minU));
    if (n2 === n) continue;
    const before = adjStaff(f);
    for (const [q, k] of Object.entries(U)) { if (n2 > n) free[q] -= (n2 - n) * k; f.wanted[q] = n2 * k; }
    const after = adjStaff(f);
    done.push({ id: f.id, name: f.firm ? siteOwnerName(f) : `${siteOwnerName(f)} ${dePlace(cellAt(f.x, f.y))}` /* une société privée porte déjà le nom du lieu */, before, after, cover, target: target * size, famine });
    addLog(`${siteOwnerName(f)}, ${cityName(f)} : effectif voulu ${fmtP(target * size)}, effectif ${fmtP(before)} → ${fmtP(after)}${n2 > n ? (famine ? ' ; famine : les fermes embauchent' : ' ; la demande attendue dépasse la production') : ' ; la production dépasse la demande attendue'}.`);
  }
  state.staffAdj = { day: state.day, list: done };
  if (done.length) {
    const down = done.filter(x => x.after < x.before), up = done.filter(x => x.after > x.before);
    const sum = xs => xs.reduce((t, x) => t + Math.abs(x.after - x.before), 0);
    pushEvent('staffadj', 2, `Effectifs ajustés ce mois : ${[down.length && `${fmtP(down.length)} site${down.length > 1 ? 's' : ''} réduit${down.length > 1 ? 's' : ''} (−${fmtP(sum(down))} personnes, production au-dessus de la demande attendue)`, up.length && `${fmtP(up.length)} augmenté${up.length > 1 ? 's' : ''} (+${fmtP(sum(up))}, demande attendue au-dessus de la production)`].filter(Boolean).join(', ')} : ${done.map(x => `${x.name} ${fmtP(x.before)} → ${fmtP(x.after)} (voulu ${fmtP(x.target)})`).join(' ; ')}.`, goTo('holdings'));
  }
}
// La formation des N en Q en six mois (lot R6) a disparu le 22 décembre 2026 : les Q se forment à l'école (sim_ecole.js)
const trainingMonthCost = () => state.school ? pupilsIn(SCHOOL.lycee) * studyGrant('Q') + techCount() * studyGrant('T') : 0; // les bourses des lycéens et des futurs techniciens, versées aux familles
// Postes Q vacants : administration, sites, corps des ouvriers (ce qu'appellent les chantiers)
function qVacancies() {
  const admin = adminVacant('Q');
  const sites = sitesVacant('Q');
  const corps = 'Q' in state.corps ? Math.max(0, Math.min(state.corps.Q || 0, corpsDemand('Q')) - corpsAtWork('Q')) : 0;
  return { admin, sites, corps, total: admin + sites + corps };
}
// ================= Encadrement (lot R6) =================
// Les sites n'emploient plus de Q en permanence : chaque mois, chaque site en effectif automatique (public ou privé) appelle autant de contremaîtres
// que valent leur salaire : le k-ième Q est appelé si la production qu'il fait gagner, au prix du marché, dépasse un salaire Q. Les contremaîtres
// se pourvoient parmi les Q libres, sinon le poste reste vacant (il attend un Q de l'immigration ou du lycée). En effectif fixe (État entrepreneur), les contremaîtres
// suivent les N chaque semaine, assez pour les encadrer tous (foremenFor, sim_production.js ; correctif du 1er décembre) : le calcul mensuel n'y touche pas.
// Valeur mensuelle de la production d'un site à l'effectif N voulu, sans effet d'encadrement : sortie au prix du marché, moins les intrants d'un atelier
function siteValueMonth(f) {
  const def = FACILITIES[f.type], n = f.wanted.N || 0;
  if (n < 1) return 0;
  const base = siteOutputMonth(def, { N: n });
  return Math.max(0, base * marketPrice(def.output) - Object.entries(inputsOf(def, f)).reduce((t, [g, per]) => t + base * per * marketPrice(g), 0));
}
function foremenWanted(f) {
  const n = f.wanted.N || 0;
  if (n <= FOREMAN.free) return 0;
  const base = siteValueMonth(f);
  // le nombre qui laisse le plus au site (27 décembre 2026) : compter un par un s'arrêtait à zéro dans un grand site, où le premier contremaître seul ne change rien
  const pay = offerOf(entOf(f), 'Q'); let k = 0, best = base * supervisionFactor(n, 0);
  for (let i = 1; i <= maxOf(f, 'Q'); i++) { const v = base * supervisionFactor(n, i) - i * pay; if (v > best + 1e-9) { best = v; k = i; } }
  return k;
}
function foremenMonth() {
  for (const f of state.facilities) { if (f.ruin || (!f.firm && staffMode(f) !== 'auto')) continue; f.wanted.Q = foremenWanted(f); }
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
  for (const id in MINISTRY_OPEX) if (founded(id)) { const hq = state.projects.find(p => p.type === hqType(id) && p.status === 'done'), n = Object.values(crewOf(id)).reduce((t, v) => t + v, 0); addJ(hq ? hq.x : capC.x, hq ? hq.y : capC.y, n); }
  for (const o of state.offices) addJ(o.x, o.y, Object.values(officeStaff(o)).reduce((t, v) => t + v, 0));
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

