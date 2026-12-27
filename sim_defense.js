'use strict';
// Rasi – Défense (lot R13a) : quatre corps (Douanes, Gardes-pêche, Gardes forestiers, Troupes), des besoins calculés chaque semaine,
// un plafond d'effectifs (Q, N) autorisé par le Gouverneur, un recrutement et une affectation par rang de priorité, les effets
// (douane, quota de pêche, politique forestière). Les corps travaillent déjà avant le siège : la Défense est alors un portefeuille de l'Intérieur.
// state.defense : { cap {Q,N}, staff {corps: {Q,N}} (embauchés), order [rangs], wait {besoin: semaines}, boats {besoin: true},
// boatMonth, view } ; view = les besoins de la semaine, avec leur autorisation (n.auth), leur effectif présent (n.got) et leur taux (n.fill).

const DEF_QS = ['Q', 'N'];
const defenseCellKey = c => c.x + ',' + c.y;
const defenseCorpsIds = () => Object.keys(DEFENSE.corps);

// Les bases qui couvrent des cases : au plus de cases possibles d'un coup, à deux cases ou moins (diagonales comprises)
function coverBases(cells, cands, reach) {
  const left = new Set(cells), out = [];
  const near = (b, c) => Math.max(Math.abs(c.x - b.x), Math.abs(c.y - b.y)) <= reach;
  while (left.size) {
    let best = null, bestN = 0;
    for (const b of cands) { const n = [...left].filter(c => near(b, c)).length; if (n > bestN) { best = b; bestN = n; } }
    if (!best) break;
    const covered = [...left].filter(c => near(best, c));
    for (const c of covered) left.delete(c);
    out.push({ ...best, cells: covered.map(defenseCellKey) });
  }
  return out;
}

// Les besoins du moment : une brigade par port ou quai achevé (deux pour un port agrandi) et par poste frontière, une garnison
// par poste frontière, des bases de gardes-pêche sous quotas, des postes de gardes forestiers sous coupes réglées ou réserves
function defenseNeeds() {
  const out = [];
  const add = n => out.push({ staff: { ...DEFENSE.corps[n.corps].staff }, ministry: DEFENSE.corps[n.corps].ministry, ...n });
  for (const P of allPorts()) {
    const d = depotById(P.depotId), arrival = P === state.port, nq = portQuays(P);
    if (!d || (!arrival && nq === 0)) continue; // le port d'arrivée a sa douane dès 1860, même sur la plage
    const units = Math.max(1, Math.ceil(nq / DEFENSE.quaysPerBrigade));
    for (let i = 1; i <= units; i++) add({ key: `customs:port:${P.depotId}:${i}`, corps: 'customs', kind: 'port', rankId: arrival ? 'customsArrival' : 'customsPort', depotId: P.depotId, x: d.x, y: d.y,
      label: `Douane de ${d.name}${units > 1 ? ` (brigade ${i})` : ''}` });
  }
  const posts = []; // les postes frontière ouverts, un par pays : une section de l'armée devant chacun (armyNeeds, sim_ordre.js)
  if (state.border) {
    const d = depotById(state.border.depotId);
    if (d) {
      const country = borderCountryOf(d);
      add({ key: 'customs:border', corps: 'customs', kind: 'border', rankId: 'customsBorder', depotId: d.id, x: d.x, y: d.y, country, label: `Douane de ${d.name}` });
      posts.push({ key: 'troops:border', depotId: d.id, x: d.x, y: d.y, country, at: d.name });
    }
  }
  // Lot R13b : un poste frontière de plus par pays frontalier, avec sa garnison et sa brigade des Douanes
  for (const o of state.offices) if (o.type === 'borderPost') {
    const country = borderCountryOf(o), nm = `${cityName(o)}, face à ${BORDER_COUNTRIES[country].name}`;
    add({ key: `customs:post:${country}`, corps: 'customs', kind: 'post', rankId: 'customsBorder', x: o.x, y: o.y, country, label: `Douane du poste frontière ${nm}` });
    posts.push({ key: `troops:post:${country}`, x: o.x, y: o.y, country, at: `${cityName(o)}, face à ${BORDER_COUNTRIES[country].name}` });
  }
  armyNeeds(add, posts);
  gendarmeNeeds(add);
  { // les plages habitées loin des ports : une brigade des Douanes
    const near = c => out.some(n => n.corps === 'customs' && Math.max(Math.abs(n.x - c.x), Math.abs(n.y - c.y)) <= ORDER.coast.reach), cells = state.cells.filter(c => c.pop >= ORDER.coast.minPop && isCoast(c) && !near(c));
    if (cells.length) for (const b of coverBases(cells, cells.map(c => ({ x: c.x, y: c.y, name: cityName(c) })), ORDER.coast.reach)) add({ key: `customs:coast:${b.x},${b.y}`, corps: 'customs', kind: 'coast', rankId: 'customsPort', x: b.x, y: b.y, label: `Douane des plages de ${b.name}` });
  }
  const byYX = (a, b) => a.y - b.y || a.x - b.x;
  if (fxA('fishQuota') > 0) {
    const cells = fishedCells().slice().sort(byYX);
    const cands = [...allPorts().map(P => depotById(P.depotId)).filter(Boolean).map(d => ({ x: d.x, y: d.y, name: d.name })),
      ...cells.map(c => ({ x: c.x, y: c.y, name: `la plage ${affDe(cityName(c))}` }))];
    for (const b of coverBases(cells, cands, DEFENSE.corps.fishing.reach)) add({ key: `fishing:${b.x},${b.y}`, corps: 'fishing', kind: 'fishBase', rankId: 'fishing', x: b.x, y: b.y, cells: b.cells, staff: { Q: 1, N: DEFENSE.corps.fishing.staff.N + Math.floor(state.facilities.filter(f => f.type === 'fishery' && !f.ruin && b.cells.includes(defenseCellKey(f))).length / DEFENSE.fisheriesPerGuard) }, label: `Gardes-pêche de ${b.name}` });
  }
  if (chosenOption('agriculture', 'forets') !== 'libre') {
    const seen = new Set(), cells = [];
    for (const f of state.facilities) if (f.type === 'logging' && !f.ruin) { const c = cellOf(f); if (!seen.has(c)) { seen.add(c); cells.push(c); } }
    cells.sort(byYX);
    for (const b of coverBases(cells, cells.map(c => ({ x: c.x, y: c.y, name: cityName(c) })), DEFENSE.corps.forest.reach)) add({ key: `forest:${b.x},${b.y}`, corps: 'forest', kind: 'forestPost', rankId: 'forest', x: b.x, y: b.y, cells: b.cells, staff: { Q: 1, N: DEFENSE.corps.forest.staff.N + Math.floor(cells.filter(c => b.cells.includes(defenseCellKey(c))).reduce((t, c) => t + forestHa(c), 0) / DEFENSE.forestHaPerGuard) }, label: `Gardes forestiers de ${b.name}` });
  }
  return out;
}

const defenseSum = (needs, f = () => true) => { const s = { Q: 0, N: 0 }; for (const n of needs) if (f(n)) for (const q of DEF_QS) s[q] += n.staff[q] || 0; return s; };

// Chaque semaine, avant le marché du travail : les besoins, ce que le plafond autorise (dans l'ordre des rangs), le recrutement
function defenseWeek() {
  const D = state.defense;
  if (!D) return;
  const needs = defenseNeeds(), order = D.order;
  needs.sort((a, b) => order.indexOf(a.rankId) - order.indexOf(b.rankId) || (a.key < b.key ? -1 : 1));
  const left = { Q: D.cap.Q, N: D.cap.N }, target = {};
  for (const c of defenseCorpsIds()) target[c] = { Q: 0, N: 0 };
  for (const n of needs) {
    const law = n.corps === 'troops'; // l'armée : la loi dit combien, pas le plafond
    n.auth = law || DEF_QS.every(q => (n.staff[q] || 0) <= left[q] + 1e-9);
    if (n.auth) for (const q of DEF_QS) { if (!law) left[q] -= n.staff[q] || 0; target[n.corps][q] += n.staff[q] || 0; }
  }
  const wait = {};
  for (const n of needs) { n.wait = n.auth ? 0 : (D.wait[n.key] || 0) + 1; if (n.wait) wait[n.key] = n.wait; }
  D.wait = wait;
  // La chaloupe d'une base de gardes-pêche : 2 t de planches et 2 caisses d'outils à la construction (payées dans le pays), puis son entretien
  const boats = {}, B = DEFENSE.corps.fishing.boat;
  D.boatMonth = DEFENSE.corps.fishing.boatUpkeepT * sndPrice('sawnWood');
  for (const n of needs) if (n.corps === 'fishing' && n.auth) {
    boats[n.key] = true;
    if (!D.boats[n.key]) {
      const cost = Object.entries(B).reduce((t, [g, q]) => t + q * sndPrice(g), 0);
      state.pendingOther += cost;
      addLog(`Gardes-pêche : une chaloupe en bois est mise à l’eau pour ${n.label.replace(/^Gardes-pêche de /, '')} (${Object.entries(B).map(([g, q]) => `${qtyLabel(g, q)} ${GOODS[g].name.toLowerCase()}`).join(', ')} : ${fmt(cost)}).`);
    }
  }
  D.boats = boats;
  // Recrutement : 15 % de l'écart par semaine, comme le corps des ouvriers ; un corps qui a trop d'agents les libère aussitôt
  for (const c of defenseCorpsIds()) for (const q of DEF_QS) {
    const S = D.staff[c][q] || 0, t = target[c][q];
    D.staff[c][q] = S > t ? t : S + Math.min(t - S, Math.max(WORKS.recruitMin, Math.ceil((t - S) * WORKS.recruitShare)));
  }
  D.view = { needs, target, demand: defenseSum(needs, n => n.corps !== 'troops'), left, week: state.week }; // demand : ce que le plafond doit couvrir, l'armée à part
}

// Après le marché du travail : les agents présents (embauchés × postes pourvus × budget). Lot R13b : ils sont suivis par détachement —
// en poste (D.post), en marche (D.march) ou libres, à la capitale ou là où un poste a fermé (D.free). Un détachement qui change de poste
// marche (temps de trajet à pied) et n'est pas disponible pendant le trajet ; les nouvelles recrues partent de la capitale.
const defenseWalkDays = (a, b) => { const d = travelDays(a, b); return isFinite(d) ? Math.max(0, Math.ceil(d)) : 7; };
function defenseAssign() {
  const D = state.defense, v = D && D.view;
  if (!v) return;
  const fill = (state.labor && state.labor.fill) || {}, f = funded('defense'), present = {}, home = homeCell();
  const first = !D.post; // premier passage (partie neuve, ou partie d'avant R13b) : tout le monde est déjà en poste, rien ne change le premier jour
  if (first) { D.post = {}; D.march = []; D.free = []; }
  for (const c of defenseCorpsIds()) { present[c] = {}; for (const q of DEF_QS) present[c][q] = Math.floor((D.staff[c][q] || 0) * (fill[q] ?? 1) * f + 1e-9); }
  const byKey = {}; for (const n of v.needs) byKey[n.key] = n;
  // Un poste dont le besoin a disparu (infrastructure démolie, politique changée) : ses agents sont libres sur place
  for (const key of Object.keys(D.post)) if (!byKey[key]) { const P = D.post[key]; D.free.push({ corps: P.corps, x: P.x, y: P.y, Q: P.Q, N: P.N }); delete D.post[key]; }
  const posted = (key, q) => (D.post[key] || {})[q] || 0, marching = (key, q) => D.march.filter(m => m.key === key).reduce((t, m) => t + (m[q] || 0), 0);
  // Les détachements arrivés prennent leur poste
  for (const m of D.march.filter(x => x.arrive <= state.day)) {
    const n = byKey[m.key];
    if (n) { const P = D.post[m.key] = D.post[m.key] || { corps: m.corps, x: n.x, y: n.y, Q: 0, N: 0 }; for (const q of DEF_QS) P[q] += m[q] || 0; }
    else D.free.push({ corps: m.corps, x: m.x, y: m.y, Q: m.Q || 0, N: m.N || 0 });
  }
  D.march = D.march.filter(x => x.arrive > state.day);
  for (const c of defenseCorpsIds()) {
    const mine = v.needs.filter(n => n.corps === c);
    for (const q of DEF_QS) {
      // Le suivi suit l'effectif présent : les agents en trop (licenciés) partent d'abord des libres, puis des marcheurs, puis des postes les moins prioritaires ; les nouveaux arrivent à la capitale
      let tracked = D.free.filter(x => x.corps === c).reduce((t, x) => t + x[q], 0) + D.march.filter(x => x.corps === c).reduce((t, x) => t + (x[q] || 0), 0) + mine.reduce((t, n) => t + posted(n.key, q), 0);
      let excess = tracked - present[c][q];
      for (const x of D.free.filter(y => y.corps === c && y[q] > 0)) { const k = Math.min(excess, x[q]); if (k > 0) { x[q] -= k; excess -= k; } }
      for (const m of D.march.filter(y => y.corps === c && (y[q] || 0) > 0)) { const k = Math.min(excess, m[q]); if (k > 0) { m[q] -= k; excess -= k; } }
      for (const n of mine.slice().reverse()) { const P = D.post[n.key]; if (P && P[q] > 0 && excess > 0) { const k = Math.min(excess, P[q]); P[q] -= k; excess -= k; } }
      if (excess < 0) D.free.push({ corps: c, x: home.x, y: home.y, Q: q === 'Q' ? -excess : 0, N: q === 'N' ? -excess : 0 });
      // Ce que chaque besoin doit avoir en poste : dans l'ordre des rangs, ce que le plafond autorise, dans la limite des agents présents
      let pool = present[c][q];
      const want = {};
      for (const n of mine) { want[n.key] = n.auth ? Math.min(n.staff[q] || 0, pool) : 0; pool -= want[n.key]; }
      // Surplus : les marcheurs de trop font demi-tour (libres là où ils étaient), les agents de trop en poste sont libres sur place
      for (const n of mine) {
        let over = posted(n.key, q) + marching(n.key, q) - want[n.key];
        for (const m of D.march.filter(y => y.key === n.key && (y[q] || 0) > 0)) { const k = Math.min(over, m[q]); if (k > 0) { m[q] -= k; over -= k; D.free.push({ corps: c, x: m.x, y: m.y, Q: q === 'Q' ? k : 0, N: q === 'N' ? k : 0 }); } }
        const P = D.post[n.key];
        if (P && over > 0 && P[q] > 0) { const k = Math.min(over, P[q]); P[q] -= k; D.free.push({ corps: c, x: P.x, y: P.y, Q: q === 'Q' ? k : 0, N: q === 'N' ? k : 0 }); }
      }
      // Manque : les libres les plus proches (à pied) partent, dans l'ordre des rangs ; sur place, ils prennent leur poste tout de suite
      for (const n of mine) {
        let need = want[n.key] - posted(n.key, q) - marching(n.key, q);
        if (need <= 0) continue;
        const cands = D.free.filter(x => x.corps === c && x[q] > 0).map(x => ({ x, days: first ? 0 : defenseWalkDays(x, n) })).sort((a, b) => a.days - b.days);
        for (const e of cands) {
          if (need <= 0) break;
          const k = Math.min(need, e.x[q]); e.x[q] -= k; need -= k;
          if (e.days <= 0) { const P = D.post[n.key] = D.post[n.key] || { corps: c, x: n.x, y: n.y, Q: 0, N: 0 }; P[q] += k; }
          else D.march.push({ corps: c, key: n.key, x: e.x.x, y: e.x.y, [q]: k, arrive: state.day + e.days });
        }
      }
    }
  }
  D.free = D.free.filter(x => x.Q > 0 || x.N > 0);
  D.march = D.march.filter(x => (x.Q || 0) > 0 || (x.N || 0) > 0);
  // Les agents réellement en poste de chaque besoin, et ce qui marche vers lui
  for (const n of v.needs) {
    n.got = { Q: posted(n.key, 'Q'), N: posted(n.key, 'N') };
    n.marching = { Q: marching(n.key, 'Q'), N: marching(n.key, 'N') };
    n.arrive = D.march.filter(m => m.key === n.key).reduce((t, m) => Math.max(t, m.arrive), 0);
    const req = (n.staff.Q || 0) + (n.staff.N || 0);
    n.fill = req ? (n.got.Q + n.got.N) / req : 1;
    n.covered = n.fill >= 1 - 1e-9;
  }
  v.present = present;
  defenseCampsWeek(); armyStoresWeek();
  defenseOffice();
}

// Au départ d'une partie, ou au chargement d'une partie d'avant R13a : le plafond vaut les besoins du moment, tous les postes sont pourvus
function initDefense() {
  const demand = defenseSum(defenseNeeds(), n => n.corps !== 'troops');
  const D = state.defense = { cap: { Q: demand.Q, N: demand.N }, staff: {}, order: Object.keys(DEFENSE.ranks), wait: {}, boats: {}, boatMonth: 0, view: null };
  for (const c of defenseCorpsIds()) D.staff[c] = { Q: 0, N: 0 };
  for (const n of defenseNeeds()) if (n.corps === 'fishing') D.boats[n.key] = true; // les chaloupes d'avant sont déjà à l'eau
  defenseWeek();
  for (const c of defenseCorpsIds()) for (const q of DEF_QS) D.staff[c][q] = D.view.target[c][q];
  initDefenseR13b();
  updateLabor();
  defenseAssign();
  armyState().arms = D.staff.troops.Q + D.staff.troops.N;
}
// Lot R13b : suivi des détachements, commandants, parapheur (partie neuve, ou partie d'avant R13b)
function initDefenseR13b() {
  const D = state.defense;
  D.cmd = D.cmd || {}; D.docNo = D.docNo || 0; D.camps = D.camps || {}; D.noms = D.noms || {}; D.notes = D.notes || [];
  D.capSent = !!D.capSent; D.capHold = D.capHold || 0; delete D.docs; delete D.archive; delete D.seen; delete D.capAsk; // l'ancien parapheur de la Défense
}

// ---------- Les effets ----------
// Le commandant d'un corps : sa compétence joue sur l'effet de son corps comme celle d'un ministre (±3 % par point autour de 3) ; un point de
// plus tous les 5 ans de commandement, au plus 5. Sans commandant nommé, le corps travaille à 3 (neutre).
const commanderYears = L => L ? Math.max(0, (state.day - (L.since ?? state.day)) / 365.25) : 0;
const commanderCompetence = L => L ? Math.min(DEFENSE.commander.maxCompetence, (L.competence || 3) + Math.floor(commanderYears(L) / DEFENSE.commander.yearsPerPoint)) : 3;
const commanderOf = corps => (state.defense && state.defense.cmd && state.defense.cmd[corps]) || null;
const defenseFactor = corps => 1 + FOUNDING.ministerEffect * (commanderCompetence(commanderOf(corps)) - 3);
// Part de la couverture d'une case par un corps (0 à 1) : le détachement de sa base, à proportion de ses agents en poste (et de la compétence
// du commandant du corps) ; 0 si aucune base ne la couvre
function defenseCover(corps, c) {
  const v = state.defense && state.defense.view;
  if (!v) return 1;
  const k = defenseCellKey(c), n = v.needs.find(x => x.corps === corps && x.cells && x.cells.includes(k));
  return n ? Math.min(1, (n.fill || 0) * defenseFactor(corps)) : 0;
}
// Une règle forestière (coupes réglées, réserves) ne s'applique que dans une case dont le poste de gardes forestiers est complet ;
// en exploitation libre, il n'y a rien à tenir (le poste est tout ou rien : la compétence du commandant n'y joue pas)
const forestRuleHeld = c => chosenOption('agriculture', 'forets') === 'libre' || rawFillCover('forest', c) >= 1 - 1e-9;
function rawFillCover(corps, c) {
  const v = state.defense && state.defense.view;
  if (!v) return 1;
  const k = defenseCellKey(c), n = v.needs.find(x => x.corps === corps && x.cells && x.cells.includes(k));
  return n ? n.fill || 0 : 0;
}
// Part des droits de douane perçue à un port (depotId) ou aux postes frontière ('border') : les agents en poste sur ceux qu'il faut, selon la
// compétence du commandant des Douanes. Pour une route de terre, la brigade du poste qui fait face à ce pays, s'il y en a un (R13b) ;
// sinon celle de l'avant-poste nord (le premier poste frontière)
function customsKept(where, route = null) {
  const v = state.defense && state.defense.view;
  if (!v) return 1;
  let ns;
  if (where === 'border') {
    const face = route && BORDER_COUNTRIES[route] ? v.needs.filter(n => n.corps === 'customs' && n.kind === 'post' && n.country === route) : [];
    ns = face.length ? face : v.needs.filter(n => n.corps === 'customs' && n.kind === 'border');
  } else ns = v.needs.filter(n => n.corps === 'customs' && n.depotId === where);
  if (!ns.length || ns.some(n => !n.got)) return 1;
  const req = defenseSum(ns), got = ns.reduce((t, n) => t + n.got.Q + n.got.N, 0), all = req.Q + req.N;
  return all ? Math.min(1, got / all * defenseFactor('customs')) : 1;
}

// ---------- La paie : tout au budget de la Défense ----------
// Par mois et par corps : les salaires des agents embauchés ; l'entretien des postes (troupes) et des chaloupes (gardes-pêche)
function defenseOpexParts() {
  const D = state.defense, out = {};
  for (const c of defenseCorpsIds()) out[c] = 0;
  if (!D) return out;
  for (const c of defenseCorpsIds()) if (c === 'troops') out[c] += armyPay(); else for (const q of DEF_QS) out[c] += (D.staff[c][q] || 0) * WAGES[q];
  out.troops += state.offices.filter(o => ['outpost', 'borderPost', 'barracks'].includes(o.type)).reduce((t, o) => t + OFFICE_TYPES[o.type].opexMonth, 0) * fxM('officeOpex');
  out.fishing += Object.keys(D.boats).length * (D.boatMonth || 0);
  return out;
}
const defenseOpexMonth = () => Object.values(defenseOpexParts()).reduce((t, x) => t + x, 0);

// ---------- Le plafond ----------
// Le dossier au Gouverneur : la demande de relèvement approuvée au parapheur (R13b), tant qu'un besoin reste sans personne
function defenseCapDossier() {
  const D = state.defense, v = D && D.view;
  if (!v || !D.capSent) return null;
  const draft = defenseCapDraft();
  if (!draft || !draft.unc.length) return null;
  const { addQ, addN, unc, month } = draft;
  const staff = (q, n) => n ? `${fmtP(n)} ${q}` : '';
  return {
    title: 'Plafond d’effectifs de la Défense',
    text: `${fmt(unc.length)} besoin${unc.length > 1 ? 's' : ''} sans personne : ${unc.slice(0, 4).map(n => lowerFirst(n.label)).join(' ; ')}${unc.length > 4 ? ` et ${fmt(unc.length - 4)} autre${unc.length > 5 ? 's' : ''}` : ''}. Le plafond autorisé (${fmtP(D.cap.Q)} Q, ${fmtP(D.cap.N)} N) est atteint. Le ministre de la Défense a approuvé la demande de son secrétariat général.`,
    cost: 0, delay: 'recrutement à 15 % de l’écart par semaine',
    effect: `Relever le plafond de ${[staff('Q', addQ), staff('N', addN)].filter(Boolean).join(' et ')} : ${fmt(month)} par mois de salaires, ${fmt(unc.length)} besoin${unc.length > 1 ? 's' : ''} couvert${unc.length > 1 ? 's' : ''}.`,
    refusal: 'Les besoins restent sans personne : droits de douane non perçus, quotas de pêche ou règles forestières non tenus dans les cases sans garde ; les commandants concernés le prennent mal.',
    groups: {}, data: {},
  };
}
function defenseCapAccept() {
  const D = state.defense, v = D && D.view;
  if (!v) return 'La Défense n’a pas encore de besoins connus.';
  D.cap = { Q: Math.max(D.cap.Q, v.demand.Q), N: Math.max(D.cap.N, v.demand.N) };
  D.capSent = false;
  addLog(`Défense : le plafond d’effectifs passe à ${fmtP(D.cap.Q)} Q et ${fmtP(D.cap.N)} N.`);
  return null;
}
// Objectifs annuels : le plafond proposé pour l'année qui vient = les besoins du moment plus ceux des chantiers du programme (un quai ou
// un port de plus, un agrandissement de port : une brigade des Douanes chacun)
function defensePlanProposal(pl) {
  const D = state.defense, v = D && D.view, base = v ? v.demand : { Q: 0, N: 0 };
  const known = new Set(allPorts().map(P => depotById(P.depotId)).filter(Boolean).map(defenseCellKey)), seen = new Set();
  let extra = 0;
  for (const o of pl.objectives.filter(x => x.keep)) for (const s of pl.steps[o.id] || []) {
    if (!s.keep || s.kind !== 'project') continue;
    if ((s.type === 'jetty' || s.type === 'port') && !known.has(s.x + ',' + s.y) && !seen.has(s.x + ',' + s.y)) { seen.add(s.x + ',' + s.y); extra++; }
  }
  const b = DEFENSE.corps.customs.staff;
  return { Q: base.Q + extra * b.Q, N: base.N + extra * b.N, extra };
}
const defensePlanCap = pl => pl.defenseCap || defensePlanProposal(pl);
// Le 1er janvier : le plafond de l'année (celui du joueur tel quel ; sinon la proposition, sans jamais baisser le plafond déjà autorisé)
function defenseApplyPlanCap(P) {
  const D = state.defense;
  if (!D || !P.defenseCap) return;
  const c = P.defenseCapEdited ? P.defenseCap : { Q: Math.max(D.cap.Q, P.defenseCap.Q), N: Math.max(D.cap.N, P.defenseCap.N) };
  if (c.Q === D.cap.Q && c.N === D.cap.N) return;
  D.cap = { Q: c.Q, N: c.N };
  addLog(`Défense : plafond d’effectifs de l’année ${P.year} arrêté à ${fmtP(c.Q)} Q et ${fmtP(c.N)} N.`);
}
// Changer l'ordre de priorité (↑ ↓) ; il joue à la semaine suivante
function defenseMoveRank(id, dir) {
  const D = state.defense;
  if (!D) return 'La Défense n’est pas organisée.';
  const i = D.order.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= D.order.length) return null;
  [D.order[i], D.order[j]] = [D.order[j], D.order[i]];
  return null;
}

// ---------- Les camps des détachements (lot R13b) ----------
// Un détachement en poste loin d'un lieu habitable vit dans un camp : ses agents mangent (et boivent, sans eau douce sur la case) ce que l'entrepôt le plus
// proche peut livrer, comme les ouvriers d'un camp de chantier ; les camps sont exposés aux fièvres (sim_population.js). Faute de vivres, le camp est signalé.
// L'entrepôt (hors entrepôts privés) le plus proche d'un camp : c'est là que la centrale d'achat public livre ses vivres
const campDepotFor = c => byDistanceFrom(c, warehouses().filter(w => !whPrivate(w) && !w.demolished))[0] || portDepot();
function defenseCampsWeek() {
  const D = state.defense, v = D && D.view;
  if (!v) return;
  const camps = {}, ws = sndWarehouses(); // l'eau du puits vient du port ; les vivres, de l'entrepôt le plus proche, que la centrale d'achat public approvisionne (lot V4-B6)
  for (const n of v.needs) {
    const agents = (n.got.Q || 0) + (n.got.N || 0);
    if (!agents) continue;
    const c = cellAt(n.x, n.y);
    if (!c || housedNear(c)) continue;
    const camp = camps[n.key] = { x: n.x, y: n.y, n: agents, fed: 1, label: n.label, corps: n.corps };
    for (const [good, t] of [['food', DEFENSE.campFoodTPerAgentWeek]]) { // l'eau des camps est retirée du jeu (8 décembre 2026)
      if (!(t > 0)) continue;
      const need = qOf(good, agents * t);
      let got = 0;
      if (GOODS[good].well) { // le puits du port ne tarit pas et n'a pas de prix : l'eau en vient sans achat ni baisse de stock
        for (const w of ws.slice().sort((a, b) => travelDays(c, cellOf(a)) - travelDays(c, cellOf(b)))) { const k = Math.min(need - got, Math.max(0, freeStock(w, good))); if (k > 1e-9 && isFinite(k)) got += k; if (got >= need - 1e-9) break; }
      } else {
        const w = campDepotFor(c), r = w ? publicTake(w, good, need) : { got: 0, paid: 0 };
        got = r.got; flow('stateBuys', r.paid);
      }
      gflow(good, 'state', got);
      camp.fed = Math.min(camp.fed, need > 0 ? got / need : 1);
    }
  }
  D.camps = camps;
}
const defenseCampAgents = () => Object.values((state.defense && state.defense.camps) || {}).reduce((t, x) => t + x.n, 0);

// ---------- Les commandants ----------
// Un commandant par corps, nommé par le parapheur (document « Nomination d'un commandant ») ; sa loyauté baisse quand ses demandes sont refusées
function defenseLoyaltyHit(corpsList, amount) {
  const D = state.defense;
  for (const c of corpsList) {
    const L = D.cmd[c];
    if (!L) continue;
    const before = L.loyalty ?? LOYALTY.commander;
    L.loyalty = clamp(before - amount, 0, 100);
    if (L.loyalty <= 0) {
      addLog(`Défense : ${L.name}, commandant ${DEFENSE.corps[c].of}, démissionne : il ne vous fait plus confiance.`);
      D.cmd[c] = null;
    } else if (L.loyalty < LOYALTY.warnBelow && before >= LOYALTY.warnBelow) addLog(`Défense : ${L.name}, commandant ${DEFENSE.corps[c].of}, ne vous fait presque plus confiance.`);
  }
}
const defenseCommanderText = c => { const L = commanderOf(c); return L ? `${L.name}, ${fmt(L.age)} ans, ${L.ethnicity} · compétence ${fmt(commanderCompetence(L))}/5 (${fmtSigned(FOUNDING.ministerEffect * (commanderCompetence(L) - 3) * 100)} % sur l’effet du corps) · ${fmt(commanderYears(L))} an${commanderYears(L) >= 2 ? 's' : ''} de commandement · confiance ${TRUST_WORDS.find(([v]) => (L.loyalty ?? LOYALTY.commander) >= v)[1]}` : 'aucun commandant nommé (le corps travaille à la compétence 3)'; };
// Le tirage d'un candidat n'use pas la suite des numéros du jeu (le reste de la partie ne change pas) : un numéro à part, hors de sa plage
const lowerFirst = t => t.charAt(0).toLowerCase() + t.slice(1); // « Garnison du poste C1 » → « garnison du poste C1 » (les noms de cases gardent leur majuscule)
const newCandidate = () => { const keep = state.nextId; state.nextId = 900000 + (state.defense.docNo = (state.defense.docNo || 0) + 1) * 7; const L = makeLeader(true); state.nextId = keep; return L; };

// ---------- Effectifs, commandants et notes annuelles (24 décembre 2026, décision de l'auteur) ----------
// La Défense n'a plus de parapheur à elle. Un besoin sans agents depuis DEFENSE.raiseWeeks : le ministère demande lui-même le relèvement du plafond au Gouverneur.
// Un corps sans commandant : trois candidats (Ressources humaines militaires) ; sans choix au bout de DEFENSE.nameDays, le ministre nomme le meilleur.
// Au 1er janvier, chaque corps rend sa note de l'année, gardée DEFENSE.notesKeep ans.
const defenseUncovered = () => { const v = state.defense && state.defense.view; return v ? v.needs.filter(n => !n.auth) : []; };
const corpsOfUncovered = () => [...new Set(defenseUncovered().map(n => n.corps))];
// Ce que coûterait le relèvement du plafond jusqu'aux besoins du moment
function defenseCapDraft() {
  const D = state.defense, v = D && D.view;
  if (!v) return null;
  const addQ = Math.max(0, v.demand.Q - D.cap.Q), addN = Math.max(0, v.demand.N - D.cap.N);
  if (!addQ && !addN) return null;
  return { addQ, addN, month: addQ * WAGES.Q + addN * WAGES.N, unc: v.needs.filter(n => !n.auth) };
}
function defenseOffice() {
  const D = state.defense, v = D && D.view; if (!v) return;
  const unc = defenseUncovered(), draft = defenseCapDraft();
  if (!draft || !unc.length) D.capSent = false;
  else if (!D.capSent && D.capHold <= state.day && unc.some(n => n.wait >= DEFENSE.raiseWeeks)) { D.capSent = true; addLog(`Défense : ${fmt(unc.length)} besoin${unc.length > 1 ? 's' : ''} sans agents, le ministère demande au Gouverneur de relever le plafond.`); }
  for (const c of defenseCorpsIds()) {
    if (D.cmd[c] || !v.needs.some(n => n.corps === c)) { delete D.noms[c]; continue; }
    if (!D.noms[c]) { D.noms[c] = { day: state.day, L: [0, 1, 2].map(newCandidate) }; pushEvent('cmd:' + c, 2, `${DEFENSE.corps[c].name} : trois candidats pour le commandement.`, goTo('defense', 'Ressources humaines militaires')); }
    else if (state.day - D.noms[c].day >= DEFENSE.nameDays) { const L = D.noms[c].L; defenseName(c, L.indexOf(L.slice().sort((a, b) => b.competence - a.competence)[0]), true); }
  }
  const y = gameDate().getUTCFullYear(); if (D.noteYear === undefined) D.noteYear = y;
  if (y > D.noteYear) {
    const row = {}, opex = defenseOpexParts();
    for (const c of defenseCorpsIds()) { const N = v.needs.filter(n => n.corps === c), s = defenseSum(N); if (N.length || (D.staff[c].Q + D.staff[c].N) > 0) row[c] = { posts: N.length, held: N.filter(n => n.covered).length, need: s, has: { ...D.staff[c] }, cost: opex[c] || 0, cmd: D.cmd[c] ? D.cmd[c].name : null, camps: Object.values(D.camps || {}).filter(x => x.corps === c).length }; }
    if (Object.keys(row).length) { D.notes.unshift({ y: y - 1, row }); D.notes.length = Math.min(D.notes.length, DEFENSE.notesKeep); pushEvent('defnotes', 2, `Les corps de la Défense rendent leur note de ${y - 1}.`, goTo('defense', 'Secrétariat général', 'Notes annuelles')); }
    D.noteYear = y;
  }
}
function defenseName(corps, i, auto = false) {
  const D = state.defense, N = D && D.noms[corps], c = N && N.L[i]; if (!c) return 'Ce candidat n’est plus libre.';
  D.cmd[corps] = { name: c.name, age: c.age, ethnicity: c.ethnicity, competence: c.competence, fortune: c.fortune, loyalty: LOYALTY.commander, since: state.day }; delete D.noms[corps];
  addLog(`Défense : ${c.name} est nommé commandant ${DEFENSE.corps[corps].of}${auto ? ' par le ministre' : ''} (compétence ${fmt(c.competence)}/5).`); return null;
}
// Le Gouverneur refuse : les commandants des corps concernés le prennent mal, une nouvelle demande attend 8 semaines
function defenseCapRefuse() {
  const D = state.defense;
  if (!D) return;
  defenseLoyaltyHit(corpsOfUncovered(), LOYALTY.refuse);
  D.capSent = false; D.capHold = state.day + DEFENSE.rejectWaitDays;
}
