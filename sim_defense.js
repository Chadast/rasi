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
    const d = depotById(P.depotId), arrival = P === state.port, lvl = portLevel(P);
    if (!d || (!arrival && lvl === 'beach')) continue; // le port d'arrivée a sa douane dès 1860, même sur la plage
    const units = lvl === 'extended' ? DEFENSE.extendedBrigades : 1;
    for (let i = 1; i <= units; i++) add({ key: `customs:port:${P.depotId}:${i}`, corps: 'customs', kind: 'port', rankId: arrival ? 'customsArrival' : 'customsPort', depotId: P.depotId, x: d.x, y: d.y,
      label: `Douane de ${d.name}${units > 1 ? ` (brigade ${i})` : ''}` });
  }
  if (state.border) {
    const d = depotById(state.border.depotId);
    if (d) {
      add({ key: 'customs:border', corps: 'customs', kind: 'border', rankId: 'customsBorder', depotId: d.id, x: d.x, y: d.y, label: `Douane de ${d.name}` });
      add({ key: 'troops:border', corps: 'troops', kind: 'garrison', rankId: 'garrison', depotId: d.id, x: d.x, y: d.y, label: `Garnison de ${d.name}` });
    }
  }
  const byYX = (a, b) => a.y - b.y || a.x - b.x;
  if (fxA('fishQuota') > 0) {
    const cells = fishedCells().slice().sort(byYX);
    const cands = [...allPorts().map(P => depotById(P.depotId)).filter(Boolean).map(d => ({ x: d.x, y: d.y, name: d.name })),
      ...cells.map(c => ({ x: c.x, y: c.y, name: `la plage de ${cellName(c)}` }))];
    for (const b of coverBases(cells, cands, DEFENSE.corps.fishing.reach)) add({ key: `fishing:${b.x},${b.y}`, corps: 'fishing', kind: 'fishBase', rankId: 'fishing', x: b.x, y: b.y, cells: b.cells, label: `Gardes-pêche de ${b.name}` });
  }
  if (chosenOption('agriculture', 'forets') !== 'libre') {
    const seen = new Set(), cells = [];
    for (const f of state.facilities) if (f.type === 'logging' && !f.ruin) { const c = cellOf(f); if (!seen.has(c)) { seen.add(c); cells.push(c); } }
    cells.sort(byYX);
    for (const b of coverBases(cells, cells.map(c => ({ x: c.x, y: c.y, name: cellName(c) })), DEFENSE.corps.forest.reach)) add({ key: `forest:${b.x},${b.y}`, corps: 'forest', kind: 'forestPost', rankId: 'forest', x: b.x, y: b.y, cells: b.cells, label: `Gardes forestiers de ${b.name}` });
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
    n.auth = DEF_QS.every(q => (n.staff[q] || 0) <= left[q] + 1e-9);
    if (n.auth) for (const q of DEF_QS) { left[q] -= n.staff[q] || 0; target[n.corps][q] += n.staff[q] || 0; }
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
  D.view = { needs, target, demand: defenseSum(needs), left, week: state.week };
}

// Après le marché du travail : les agents présents (embauchés × postes pourvus × budget), répartis dans chaque corps selon les rangs
function defenseAssign() {
  const D = state.defense, v = D && D.view;
  if (!v) return;
  const fill = (state.labor && state.labor.fill) || {}, f = funded('defense'), present = {}, pool = {};
  for (const c of defenseCorpsIds()) {
    present[c] = {}; pool[c] = {};
    for (const q of DEF_QS) pool[c][q] = present[c][q] = Math.floor((D.staff[c][q] || 0) * (fill[q] ?? 1) * f + 1e-9);
  }
  for (const n of v.needs) {
    n.got = { Q: 0, N: 0 };
    if (n.auth) for (const q of DEF_QS) { const k = Math.min(n.staff[q] || 0, pool[n.corps][q]); n.got[q] = k; pool[n.corps][q] -= k; }
    const req = (n.staff.Q || 0) + (n.staff.N || 0);
    n.fill = req ? (n.got.Q + n.got.N) / req : 1;
    n.covered = n.fill >= 1 - 1e-9;
  }
  v.present = present;
}

// Au départ d'une partie, ou au chargement d'une partie d'avant R13a : le plafond vaut les besoins du moment, tous les postes sont pourvus
function initDefense() {
  const demand = defenseSum(defenseNeeds());
  const D = state.defense = { cap: { Q: demand.Q, N: demand.N }, staff: {}, order: Object.keys(DEFENSE.ranks), wait: {}, boats: {}, boatMonth: 0, view: null };
  for (const c of defenseCorpsIds()) D.staff[c] = { Q: 0, N: 0 };
  for (const n of defenseNeeds()) if (n.corps === 'fishing') D.boats[n.key] = true; // les chaloupes d'avant sont déjà à l'eau
  defenseWeek();
  for (const c of defenseCorpsIds()) for (const q of DEF_QS) D.staff[c][q] = D.view.target[c][q];
  updateLabor();
  defenseAssign();
}

// ---------- Les effets ----------
// Part de la couverture d'une case par un corps (0 à 1) : le détachement de sa base, à proportion de ses agents en poste ; 0 si aucune base ne la couvre
function defenseCover(corps, c) {
  const v = state.defense && state.defense.view;
  if (!v) return 1;
  const k = defenseCellKey(c), n = v.needs.find(x => x.corps === corps && x.cells && x.cells.includes(k));
  return n ? n.fill || 0 : 0;
}
// Une règle forestière (coupes réglées, réserves) ne s'applique que dans une case dont le poste de gardes forestiers est complet ;
// en exploitation libre, il n'y a rien à tenir
const forestRuleHeld = c => chosenOption('agriculture', 'forets') === 'libre' || defenseCover('forest', c) >= 1 - 1e-9;
// Part des droits de douane perçue à un port (depotId) ou au poste frontière ('border') : les agents en poste sur ceux qu'il faut
function customsKept(where) {
  const v = state.defense && state.defense.view;
  if (!v) return 1;
  const ns = v.needs.filter(n => n.corps === 'customs' && (where === 'border' ? n.kind === 'border' : n.depotId === where));
  if (!ns.length || ns.some(n => !n.got)) return 1;
  const req = defenseSum(ns), got = ns.reduce((t, n) => t + n.got.Q + n.got.N, 0), all = req.Q + req.N;
  return all ? Math.min(1, got / all) : 1;
}

// ---------- La paie : tout au budget de la Défense ----------
// Par mois et par corps : les salaires des agents embauchés ; l'entretien des postes (troupes) et des chaloupes (gardes-pêche)
function defenseOpexParts() {
  const D = state.defense, out = {};
  for (const c of defenseCorpsIds()) out[c] = 0;
  if (!D) return out;
  for (const c of defenseCorpsIds()) for (const q of DEF_QS) out[c] += (D.staff[c][q] || 0) * WAGES[q];
  out.troops += state.offices.filter(o => o.type === 'outpost').length * OFFICE_TYPES.outpost.opexMonth * fxM('officeOpex');
  out.fishing += Object.keys(D.boats).length * (D.boatMonth || 0);
  return out;
}
const defenseOpexMonth = () => Object.values(defenseOpexParts()).reduce((t, x) => t + x, 0);

// ---------- Le plafond ----------
// Le dossier au Gouverneur : un besoin sans personne depuis 8 semaines (le plafond est atteint)
function defenseCapDossier() {
  const D = state.defense, v = D && D.view;
  if (!v || !v.needs.some(n => !n.auth && n.wait >= DEFENSE.raiseWeeks)) return null;
  const addQ = Math.max(0, v.demand.Q - D.cap.Q), addN = Math.max(0, v.demand.N - D.cap.N);
  if (!addQ && !addN) return null;
  const unc = v.needs.filter(n => !n.auth), month = addQ * WAGES.Q + addN * WAGES.N;
  const staff = (q, n) => n ? `${fmtP(n)} ${q}` : '';
  return {
    title: 'Plafond d’effectifs de la Défense',
    text: `${fmt(unc.length)} besoin${unc.length > 1 ? 's' : ''} sans personne (au moins ${fmt(DEFENSE.raiseWeeks)} semaines pour le plus ancien) : ${unc.slice(0, 4).map(n => n.label.toLowerCase()).join(' ; ')}${unc.length > 4 ? ` et ${fmt(unc.length - 4)} autre${unc.length > 5 ? 's' : ''}` : ''}. Le plafond autorisé (${fmtP(D.cap.Q)} Q, ${fmtP(D.cap.N)} N) est atteint.`,
    cost: 0, delay: 'recrutement à 15 % de l’écart par semaine',
    effect: `Relever le plafond de ${[staff('Q', addQ), staff('N', addN)].filter(Boolean).join(' et ')} : ${fmt(month)} par mois de salaires, ${fmt(unc.length)} besoin${unc.length > 1 ? 's' : ''} couvert${unc.length > 1 ? 's' : ''}.`,
    refusal: 'Les besoins restent sans personne : droits de douane non perçus, quotas de pêche ou règles forestières non tenus dans les cases sans garde.',
    groups: {}, data: {},
  };
}
function defenseCapAccept() {
  const D = state.defense, v = D && D.view;
  if (!v) return 'La Défense n’a pas encore de besoins connus.';
  D.cap = { Q: Math.max(D.cap.Q, v.demand.Q), N: Math.max(D.cap.N, v.demand.N) };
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
    if (s.type === 'portExpand') extra++;
    else if ((s.type === 'jetty' || s.type === 'port') && !known.has(s.x + ',' + s.y) && !seen.has(s.x + ',' + s.y)) { seen.add(s.x + ',' + s.y); extra++; }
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
