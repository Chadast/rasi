'use strict';
// Rasi – population : santé, fièvres, naissances et décès, immigration et passagers, où vivent les gens.

// ---------- Santé (phase 6) ----------
// Productivité d'un lieu : la famine (tout le pays) et une fièvre en cours (le lieu)
// Les sites vivriers (fermes, pêcheries ; plus tard les ranchs) sont protégés à 60 % de la famine : au pire, ils gardent 80 % au lieu de 50 %
const isFoodSite = f => !!f && !!FACILITIES[f.type] && ['food', 'fish', 'milk'].includes(FACILITIES[f.type].output); // lot R5 : le ranch suit la règle des sites vivriers (60 % de la famine)
const famineFactorFor = f => { const k = state.famineFactor ?? 1; return isFoodSite(f) ? 1 - (1 - k) * (1 - HEALTH.famineFoodShield) : k; };
const healthFactorFor = f => famineFactorFor(f) * (f && cellOf(f).fever && cellOf(f).fever > state.day ? HEALTH.feverProductivity : 1);
const healthFactorAt = c => (state.famineFactor ?? 1) * (c && c.fever && c.fever > state.day ? HEALTH.feverProductivity : 1);
// Retirer des habitants : des groupes (actifs et personnes à charge au prorata), et des cases (le lieu d'abord, puis la capitale)
function removeFromGroups(n, keys = ['founders', 'contract', 'migrants'], cause = null) {
  const pops = keys.map(k => [k, groupPop(state.groups[k])]).filter(([, p]) => p > 0);
  const tot = pops.reduce((t, [, p]) => t + p, 0);
  let done = 0;
  for (const [k, p] of pops) {
    let m = Math.min(p, Math.round(n * p / Math.max(1, tot)));
    const g = state.groups[k];
    const act = groupActives(g);
    let fromAct = Math.round(m * act / Math.max(1, p));
    removeDependents(g, m - fromAct);
    for (const q of ['N', 'Q', 'T', 'D']) { const k2 = Math.min(fromAct, g.actives[q] || 0); g.actives[q] -= k2; fromAct -= k2; }
    if (cause) demoNote(k, cause, m);
    done += m;
  }
  return done;
}
function removePeopleAt(c, n) {
  const k = Math.min(n, c ? c.pop : 0);
  if (c) c.pop -= k;
  if (n - k > 0) removePeople(n - k);
}
const healthCoverage = () => { let p = 0, h = 0; for (const c of state.cells) if (c.pop > 0) { p += c.pop; h += c.pop * (c.health || 0); } return p ? h / p : 0; };
// Lieux exposés aux fièvres : les camps en service et les hameaux
const feverPlaces = () => {
  const out = new Map();
  for (const p of state.projects) if (p.camp && p.camp.status === 'active' && p.camp.occupants > 0) out.set(idx(p.x, p.y), { c: cellAt(p.x, p.y), n: p.camp.occupants, kind: 'camp' });
  for (const k in ((state.defense || {}).camps || {})) { const x = state.defense.camps[k]; if (!out.has(idx(x.x, x.y))) out.set(idx(x.x, x.y), { c: cellAt(x.x, x.y), n: x.n, kind: 'camp' }); } // lot R13b : les camps des détachements de la Défense
  for (const c of state.cells) if (c.hamlet && c.pop > 0 && !out.has(idx(c.x, c.y))) out.set(idx(c.x, c.y), { c, n: c.pop, kind: 'hameau' });
  // Les bourgs et la capitale, dès 1 000 habitants : plus c'est peuplé, plus le risque monte ; raccordés aux grandes conduites, il baisse
  for (const c of state.cells) if (c.pop >= HEALTH.town.from && !c.hamlet && (isCapital(c) || townsAt(c).length)) out.set('t' + idx(c.x, c.y), { c, n: c.pop, kind: 'bourg', town: true });
  return [...out.values()];
};
const feverWhere = x => x.town && isCapital(x.c) ? 'la capitale' : `le ${x.kind} de ${cellName(x.c)}`;
// Le risque d'un lieu par mois : soins, savon, conduites (pour un bourg, la part de ses lots raccordée)
function feverRisk(x) {
  const H = HEALTH, T = H.town, base = x.town ? Math.min(T.max, T.risk + T.per1000 * x.n / 1000) : H.feverRiskMonth;
  const cut = (k, f) => x.town ? 1 - (1 - f) * pipeShare(x.c, k) : x.c[k] ? f : 1;
  return base * (1 - H.healthCut * (x.c.health || 0)) * (1 - H.soapCut * (state.soapCoverage || 0)) * cut('water', PROG.main.waterFever) * cut('sewer', PROG.main.sewerFever);
}
function healthMonth() {
  const H = HEALTH;
  state.deaths = state.deaths || { famine: 0, fever: 0, left: 0 };
  // Savon des dispensaires : acheté aux producteurs par la Santé ; sans lui, leurs soins comptent à moitié
  const disp = state.offices.filter(o => o.type === 'dispensary' && !o.district); // les dispensaires de l'État (ceux des districts ont leur savon : sim_districts.js)
  if (disp.length) {
    const need = disp.length * H.dispensarySoapKgMonth / 1000;
    const r = publicTake(capitalDepot(), 'soap', need), got = r.got; // lot V4-B6 : par la centrale d'achat public, qui l'achète à la bourse
    flow('stateBuys', r.paid);
    gflow('soap', 'state', got);
    state.dispensarySoap = got >= need * 0.5 ? 1 : 0;
  }
  // Famine : sous 80 % de couverture alimentaire
  const cov = state.hh ? state.hh.coverage : 1;
  const sev = cov < H.famineBelow ? (H.famineBelow - cov) / H.famineBelow : 0;
  state.famineFactor = 1 - (1 - H.famineProductivity) * sev;
  if (sev > 0) {
    const pop = totalPopulation();
    const dead = Math.round(pop * H.famineDeathMonth * sev);
    if (dead > 0) { const n = removeFromGroups(dead, undefined, 'famine'); removePeople(n); state.deaths.famine += n; }
    const mobile = ['contract', 'migrants'];
    const leave = Math.round(mobile.reduce((t, k) => t + groupPop(state.groups[k]), 0) * H.famineLeaveMonth * sev);
    if (leave > 0) { const n = removeFromGroups(leave, mobile, 'left'); removePeople(n); state.deaths.left += n; }
    addLog(`Famine : les vivres ne couvrent que ${fmt(cov * 100)} % des besoins. Productivité à ${fmt(state.famineFactor * 100)} %, ${fmtP(dead)} morts et ${fmtP(leave)} départs ce mois.`);
  }
  // Fièvres dans les camps, les hameaux et les bourgs : risque réduit par les dispensaires et le savon
  for (const x of feverPlaces()) {
    if (x.c.fever && x.c.fever > state.day) continue;
    if (cellHash(state.seed, x.c.x, x.c.y, 300 + state.week) >= feverRisk(x)) continue;
    x.c.fever = state.day + H.feverWeeks * 7;
    const dead = Math.max(1, Math.round(x.n * (x.town ? H.town.deaths : H.feverDeaths)));
    const n = removeFromGroups(dead, undefined, 'fever');
    removePeopleAt(x.c, n);
    state.deaths.fever += n;
    addLog(`Fièvre dans ${feverWhere(x)} : ${fmtP(n)} mort${n > 1 ? 's' : ''}, travail ralenti pendant ${fmt(H.feverWeeks)} semaines. Un dispensaire à portée${x.town ? ', du savon et l’eau raccordée' : ' et du savon'} réduisent le risque.`);
  }
}
// Santé (ministère) : couverture, famine, fièvres, savon
function healthSummary() {
  const disp = state.offices.filter(o => o.type === 'dispensary' && !o.district), D = state.deaths || {};
  let html = kpis([
    ['Dispensaires', fmt(disp.length) + (state.offices.some(o => o.district && o.type === 'dispensary') ? ` (et ${fmt(state.offices.filter(o => o.district && o.type === 'dispensary' && o.open).length)} de districts ouverts)` : '')],
    ['Population soignée', fmt(healthCoverage() * 100) + ' %'],
    ['Couverture alimentaire', fmt((state.hh ? state.hh.coverage : 1) * 100) + ' %', state.hh && state.hh.coverage < HEALTH.famineBelow ? 'neg' : ''],
    ['Savon des ménages', fmt((state.soapCoverage || 0) * 100) + ' %'],
  ]);
  const fev = state.cells.filter(c => c.fever && c.fever > state.day);
  html += '<h3>Santé publique</h3><table>';
  html += row('Famine', (state.famineFactor ?? 1) < 1 ? `<span class="warn">productivité à ${fmt(state.famineFactor * 100)} %</span>` : 'non');
  html += row('Fièvres en cours', fev.length ? `<span class="warn">${fev.map(c => cellName(c)).join(', ')}</span>` : 'aucune');
  html += row('Morts de faim (depuis 1860)', fmt(D.famine || 0));
  html += row('Morts de fièvre (depuis 1860)', fmt(D.fever || 0));
  html += row('Départs dus à la famine', fmt(D.left || 0));
  html += row('Savon des dispensaires', disp.length ? (state.dispensarySoap ? 'fourni' : '<span class="warn">manque : soins à moitié</span>') : '—');
  html += '</table>';
  const places = feverPlaces();
  if (places.length) html += '<table class="grid"><tr><th>Lieu exposé</th><th>Habitants</th><th>Soins</th><th>Risque de fièvre / mois</th></tr>'
    + places.map(x => `<tr><td>${x.town && isCapital(x.c) ? 'capitale' : x.kind} ${cellName(x.c)}</td><td>${fmt(x.n)}</td><td>${fmt((x.c.health || 0) * 100)} %</td><td>${fmt(feverRisk(x) * 100)} %</td></tr>`).join('') + '</table>';
  return html + note(`Un dispensaire soigne à plein jusqu’à ${fmt(HEALTH.fullKm)} km, plus du tout au-delà de ${fmt(HEALTH.zeroKm)} km. Sous ${fmt(HEALTH.famineBelow * 100)} % de couverture alimentaire : famine (productivité en baisse, morts, départs des contractuels et migrants, mécontentement). Dans les camps et les hameaux, une fièvre par mois a ${fmt(HEALTH.feverRiskMonth * 100)} % de risque sans soins ni savon ; un dispensaire à portée la réduit de ${fmt(HEALTH.healthCut * 100)} %, le savon pour tous de ${fmt(HEALTH.soapCut * 100)} %. Un bourg y est exposé dès ${fmt(HEALTH.town.from)} habitants, de ${fmt((HEALTH.town.risk + HEALTH.town.per1000) * 100)} à ${fmt(HEALTH.town.max * 100)} % par mois selon sa taille ; raccordé, l’eau sale enlève ${fmt((1 - PROG.main.sewerFever) * 100)} % du risque et l’eau propre ${fmt((1 - PROG.main.waterFever) * 100)} %.`);
}

// ================= Démographie (lot R6) =================
// Chaque groupe garde ses enfants par année d'âge (g.children[0..17]) ; g.dependents compte les enfants et les adultes à charge.
const AGES = DEMOGRAPHY.adulthoodAge;
const kidsOf = g => (g.children = Array.isArray(g.children) && g.children.length === AGES ? g.children : new Array(AGES).fill(0));
const childCount = g => kidsOf(g).reduce((t, v) => t + v, 0);
// Ajouter n enfants, répartis également sur les âges (le reste sur des âges espacés)
function addKids(g, n) {
  const kids = kidsOf(g), base = Math.floor(n / AGES), rem = n - base * AGES;
  for (let a = 0; a < AGES; a++) kids[a] += base;
  for (let i = 0; i < rem; i++) kids[Math.floor(i * AGES / rem)] += 1;
}
// Une famille qui arrive : des personnes à charge, dont les deux tiers d'enfants sur tous les âges
function addFamily(g, deps) {
  deps = Math.round(deps);
  if (deps <= 0) return;
  g.dependents += deps;
  addKids(g, Math.round(deps * DEMOGRAPHY.childShare));
}
const biggestCohort = kids => { let a = 0; for (let i = 1; i < AGES; i++) if (kids[i] > kids[a]) a = i; return a; };
// Retirer des personnes à charge, enfants et adultes au prorata (les enfants, cohorte la plus nombreuse d'abord)
function removeDependents(g, m) {
  m = Math.min(Math.round(m), g.dependents);
  if (m <= 0) return 0;
  const kids = kidsOf(g), total = g.dependents, nk = childCount(g);
  let fromKids = Math.min(nk, Math.round(m * nk / Math.max(1, total)));
  g.dependents -= m;
  while (fromKids > 0) { const a = biggestCohort(kids); if (kids[a] <= 0) break; kids[a]--; fromKids--; }
  for (let ex = childCount(g) - g.dependents; ex > 0; ex--) kids[biggestCohort(kids)]--; // jamais plus d'enfants que de personnes à charge
  return m;
}
const newDemo = () => ({ carry: {}, m: {}, last: {}, y: {}, hist: [] });
const demoSlot = (S, k) => (S[k] = S[k] || { births: 0, deaths: 0, famine: 0, fever: 0, left: 0, young: 0 });
function demoNote(k, f, n) { const D = state.demo = state.demo || newDemo(); demoSlot(D.m, k)[f] += n; demoSlot(D.y, k)[f] += n; }
const demoSum = (S, f) => Object.values(S || {}).reduce((t, x) => t + (x[f] || 0), 0);
// n personnes réparties sur les cases au prorata de leur population (plus grand reste)
function spreadByPop(n) {
  const cs = state.cells.filter(c => c.pop > 0), tot = cs.reduce((t, c) => t + c.pop, 0);
  if (!cs.length) return [[homeCell(), n]];
  const out = cs.map(c => { const x = n * c.pop / tot; return { c, k: Math.floor(x), r: x - Math.floor(x) }; });
  let left = n - out.reduce((t, o) => t + o.k, 0);
  out.sort((a, b) => b.r - a.r || b.c.pop - a.c.pop);
  for (let i = 0; left > 0; i = (i + 1) % out.length, left--) out[i].k++;
  return out.map(o => [o.c, o.k]);
}
// Un décès ordinaire frappe tout le groupe au prorata : chaque qualification d'actifs, chaque année d'âge, les adultes à charge
function killInGroup(g, n, rng) {
  let done = 0;
  for (let i = 0; i < n; i++) {
    const kids = kidsOf(g), adults = Math.max(0, g.dependents - childCount(g));
    const pool = [...QS.map(q => ['a', q, g.actives[q] || 0]), ...kids.map((v, a) => ['c', a, v]), ['d', 0, adults]];
    const tot = pool.reduce((t, p) => t + p[2], 0);
    if (tot <= 0) break;
    let x = rng() * tot, pick = pool[pool.length - 1];
    for (const p of pool) { if (x < p[2]) { pick = p; break; } x -= p[2]; }
    if (pick[0] === 'a') g.actives[pick[1]]--; else if (pick[0] === 'c') { kids[pick[1]]--; g.dependents--; } else g.dependents--;
    done++;
  }
  return done;
}
// Au 1er janvier : chaque cohorte prend un an ; celle qui atteint l'âge actif devient des actifs N du groupe
function ageChildren() {
  for (const k in state.groups) {
    const g = state.groups[k], kids = kidsOf(g), young = kids[AGES - 1];
    for (let a = AGES - 1; a > 0; a--) kids[a] = kids[a - 1];
    kids[0] = 0;
    if (young > 0) { g.actives.N = (g.actives.N || 0) + young; g.dependents -= young; demoNote(k, 'young', young); }
  }
  schoolYear(); // chacun passe dans la classe suivante (sim_ecole.js)
}
// Chaque mois : les mois et l'année se tournent, les enfants vieillissent en janvier, puis naissances et décès ordinaires
// (en personnes entières, le reste se reporte au mois suivant)
function demographyMonth() {
  const D = DEMOGRAPHY, dm = state.demo = state.demo || newDemo(), m = gameDate().getUTCMonth();
  dm.last = dm.m; dm.m = {};
  if (m === 0) {
    dm.hist.push({ year: gameDate().getUTCFullYear() - 1, by: dm.y, pop: Math.round(totalPopulation()) });
    if (dm.hist.length > D.historyYears) dm.hist.shift();
    dm.y = {};
    ageChildren();
  }
  const rng = makeRng(state.seed * 104729 + state.week * 31 + 7);
  for (const k of D.groups) {
    const g = state.groups[k], pop = groupPop(g);
    if (pop <= 0) continue;
    const c = dm.carry[k] = dm.carry[k] || { b: 0, d: 0 };
    c.b += pop * D.birthRate / 12; c.d += pop * D.deathRate / 12;
    const b = Math.floor(c.b + 1e-9), d = Math.min(Math.floor(c.d + 1e-9), Math.max(0, pop - 1));
    c.b -= b; c.d -= d;
    if (b > 0) {
      kidsOf(g)[0] += b; g.dependents += b;
      for (const [cell, n] of spreadByPop(b)) cell.pop += n;
      demoNote(k, 'births', b);
    }
    if (d > 0) {
      const n = killInGroup(g, d, rng);
      let left = n;
      for (const [cell, x] of spreadByPop(n)) { const t = Math.min(x, Math.floor(cell.pop)); cell.pop -= t; left -= t; }
      if (left > 0) removePeople(left);
      demoNote(k, 'deaths', n);
    }
  }
}
// Parties antérieures (une fois) : les deux tiers des personnes à charge des fondateurs et des migrants deviennent des enfants répartis sur
// les âges ; la démographie commence au chargement
function migrateDemographyR6() {
  if (state.demographyR6) return;
  state.demographyR6 = true;
  state.demo = newDemo();
  for (const k in state.groups) {
    const g = state.groups[k];
    g.children = new Array(AGES).fill(0);
    if (DEMOGRAPHY.groups.includes(k) && g.dependents > 0) addKids(g, Math.round(g.dependents * DEMOGRAPHY.childShare));
  }
  const kids = Object.values(state.groups).reduce((t, g) => t + childCount(g), 0);
  addLog(`Démographie : naissances (${fmt(DEMOGRAPHY.birthRate * 100)} % par an) et décès (${fmt(DEMOGRAPHY.deathRate * 100)} %) chez les fondateurs et les migrants ; ${fmtP(kids)} personnes à charge comptent désormais comme enfants, par année d’âge, et deviennent des actifs à ${fmt(AGES)} ans.`);
}

// ---------- Chefs d'entreprise (phase 6) ----------
const ETHNICITIES = { founders: 'Adjedji', contract: 'Wavisiwani', migrants: 'Wakulima' };

// ================= Immigration (jalon 8) =================
// Postes vacants : administration, exploitations, corps des Travaux publics
// Un site en friche, ou dont les ouvriers sont au chômage technique, ne cherche personne : ses places vides ne sont pas des postes à pourvoir
const sitesVacant = q => state.facilities.reduce((s, f) => s + (f.ruin ? 0 : Math.max(0, (f.open || {})[q] || 0)), 0);
function vacancies() {
  const admin = QS.reduce((s, q) => s + adminVacant(q), 0);
  const sites = QS.reduce((s, q) => s + sitesVacant(q), 0);
  const corps = Object.keys(state.corps).reduce((s, q) => s + Math.max(0, corpsWanted(q) - corpsHired(q)), 0);
  return { admin, sites, corps, total: admin + sites + corps };
}
// ---------- Lot BV4-7 : l'immigration par pays ----------
// Chaque pays d'origine envoie chaque année : sa population × un taux de départ × une poussée (écart de salaire, guerre d'Aarin, famine).
// Rasi en capte une part, au plus IMMIGRATION.maxShare, qui monte avec la promesse (salaire × chance d'emploi, par qualification),
// le logement, la sécurité, le réseau des siens déjà là et l'effort d'attraction. Les arrivants passent par un navire (quai) ou un poste frontière.
const immigPolicy = () => chosenOption('interior', 'immigration') || 'choisie';
const isLandOrigin = o => IMMIGRATION.origin[o].way === 'land';
// Les canaux : un par pays (state.channels[pays]). Une partie d'avant le lot a « continent » (Agba, Aarin et Miji ensemble) : il se partage entre les trois.
function ensureChannels() {
  const C = state.channels, old = C.continent, out = { moved: false, continentOpen: false, subsidized: false };
  for (const c of IMMIGRATION.countries) {
    const x = C[c] = C[c] || { open: !!(old && old.open && isLandOrigin(c) && c !== 'irin') };
    if (x.effort === undefined) x.effort = c === 'bahari' && x.subsidized ? 60 : 0;
    if (!x.acc || typeof x.acc !== 'object') x.acc = {};
    if (x.total === undefined) x.total = 0;
    if (x.next === undefined) x.next = 0;
  }
  if (old) { out.moved = true; out.continentOpen = !!old.open; delete C.continent; }
  out.subsidized = !!C.bahari.subsidized;
  delete C.bahari.subsidized;
  return out;
}
const immigState = () => (state.immig = state.immig || { log: [], paid: {}, carry: {}, refugees: { total: 0, acc: 0, year: 0, logged: {} }, famine: {}, famineYear: 0, note: {} });
// Chômage d'une qualification à Rasi (actifs sans emploi ni terre ÷ actifs)
function unemploymentOf(q) {
  const h = state.hh;
  if (!h || !h.groups) return 0;
  let act = 0, emp = 0;
  for (const k in state.groups) { act += state.groups[k].actives[q] || 0; const x = h.groups[k]; if (x) emp += ((x.salaried || {})[q] || 0) + (q === 'N' ? x.indep || 0 : 0); }
  return act > 0 ? clamp(1 - emp / act, 0, 1) : 0;
}
const countryOpen = o => immigPolicy() === 'ouverte' ? true : immigPolicy() === 'qualifiee' && isLandOrigin(o) && o !== 'irin' ? false : !!state.channels[o].open;
const effortOf = o => Math.max(clamp(state.channels[o].effort || 0, 0, 100), immigPolicy() === 'ouverte' ? IMMIGRATION.openMinEffort : 0);
// Le poste frontière qui fait face à un pays (l'avant-poste nord ou un poste bâti) : sa case, ou null
function postCell(o) {
  if (o === 'irin') return routeOpen('irin') && borderDepot() ? cellOf(borderDepot()) : null;
  if (state.border) { const d = depotById(state.border.depotId); if (d && borderCountryOf(d) === o) return cellOf(d); }
  for (const x of state.offices) if (x.type === 'borderPost' && borderCountryOf(x) === o) return cellAt(x.x, x.y);
  return null;
}
// Quais des voyageurs : personnes par semaine à un port (un quai sur la case du port)
const passengerQuaysAt = P => { const d = depotById(P.depotId); return d ? state.offices.filter(x => x.type === 'passengerQuay' && x.x === d.x && x.y === d.y).length : 0; };
const passengerQuayCap = P => passengerQuaysAt(P) * IMMIGRATION.passengerQuay * Math.max(0.3, funded('transport') * staffed('transport'));
// Le port où les navires de passagers vont : celui qui a un quai des voyageurs (le plus grand), sinon le port d'arrivée
const passengerPortId = () => { const q = importPorts().filter(P => passengerQuaysAt(P) > 0).sort((a, b) => passengerQuayCap(b) - passengerQuayCap(a))[0]; return q ? q.depotId : undefined; };
// Le logement et la sécurité de Rasi, communs à tous les pays (0 à 1)
function immigrationParts() {
  const hs = housingState(), pop = Math.max(200, 0.04 * totalPopulation());
  const housing = clamp(0.5 + (hs.free - hs.total) / pop, 0, 1);
  const avgDiscontent = Object.values(state.discontent).reduce((s, d) => s + d, 0) / Object.keys(state.discontent).length;
  return { housing, security: clamp(adminShare() * (1 - avgDiscontent / 100), 0, 1) };
}
// Le modèle d'un pays : pour chaque qualification, salaire au pays, promesse de Rasi, poussée, part captée, arrivées par an
function originModel(o, parts = immigrationParts()) {
  const O = IMMIGRATION.origin[o], C = state.channels[o], P = IMMIGRATION.push, pol = immigPolicy();
  const pop = countryPop(o), I = immigState();
  const war = o === 'aarin' && state.aarinWarClosed ? P.war : 0, fam = I.famine[o] ? P.famine : 0;
  const network = 1 + Math.min(IMMIGRATION.network.max, (C.total || 0) / IMMIGRATION.network.per);
  const effort = effortOf(o), boost = 1 + IMMIGRATION.effort.boost * effort / 100;
  const quota = o === 'visiwani' ? visiwaniQuota() : null;
  const rows = {};
  let year = 0;
  for (const q of QS) {
    const home = IMMIGRATION.wages[o][q], u = unemploymentOf(q);
    const hire = marketWage(q) * (o === 'visiwani' ? state.channels.visiwani.wage : 1);
    const promise = O.lure * hire * (1 - u), ratio = promise / home;
    const push = clamp(1 + P.wageSlope * (ratio - 1), P.min, P.max) + war + fam;
    const att = (2 * clamp((ratio - 0.6) / 1.2, 0, 1) + parts.housing + parts.security) / 4;
    const barred = pol === 'qualifiee' && q === 'N';
    const share = barred ? 0 : Math.min(IMMIGRATION.maxShare, IMMIGRATION.maxShare * att * network * boost);
    let perYear = pop * O.rate * push * O.mix[q] * share;
    const market = perYear; // les candidats du marché, avant le quota
    if (quota) perYear = barred ? 0 : Math.min(market, q === 'N' ? quota.n : q === 'Q' ? quota.q : 0); // Visiwani : le quota du joueur est un plafond
    rows[q] = { home, hire, promise, ratio, u, push, att, share, perYear, market, barred };
    year += perYear;
  }
  const avgShare = year > 0 ? Object.values(rows).reduce((t, r) => t + r.share * r.perYear, 0) / year : 0;
  return { rows, year, pop, network, effort, boost, war, famine: !!fam, share: avgShare, quota };
}
// Ce que le pays demande à Rasi pour que ses gens arrivent : null si le chemin est ouvert, sinon la raison en clair
function pathBlock(o) {
  if (!countryOpen(o)) return 'canal fermé';
  if (o === 'irin') return routeOpen('irin') ? null : 'route fermée (poste frontière et accord de transit)';
  if (isLandOrigin(o)) return postCell(o) ? null : `aucun poste frontière face à ${IMMIGRATION.names[o]}`;
  return null;
}
// Des passagers embarquent : ils voyagent comme une cargaison (quai, délai de la route) ; plan : leurs personnes par qualification
function sendPassengers(good, n, route, plan = null) {
  state.ships.push({ id: state.nextId++, name: IMMIGRATION_SHIP[route] + ' ' + IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length],
    good, qty: n, orderDay: state.day, arriveDay: state.day + leadWeeks(route) * 7, status: 'sea', route, owner: 'state', portId: passengerPortId(), plan });
}
const IMMIGRATION_SHIP = { bahari: 'Navire de colons', visiwani: 'Navire de Visiwani' };
// Les arrivants s'installent : leurs actifs (par qualification), leurs personnes à charge et leur épargne rejoignent le groupe
function settle(o, byQ, cell, label) {
  const O = IMMIGRATION.origin[o] || o, g = state.groups[O.group], I = immigState(), C = state.channels[o];
  const carry = I.carry[o] = I.carry[o] || {};
  let n = 0, actives = 0, savings = 0;
  const give = {};
  for (const q of QS) {
    const k = Math.round(byQ[q] || 0);
    if (k <= 0) continue;
    n += k;
    carry[q] = (carry[q] || 0) + k * O.activeShare;
    const a = O.group === 'contract' ? k : Math.min(k, Math.floor(carry[q] + 1e-9));
    carry[q] -= O.group === 'contract' ? 0 : a;
    give[q] = a; actives += a; savings += a * (O.savings[q] || 0);
    g.actives[q] = (g.actives[q] || 0) + a;
  }
  let deps = n - actives, people = n;
  if (O.group === 'contract') { deps = Math.round(n * IMMIGRATION.visiwani.dependentsPerWorker); people = n + deps; g.dependents += deps; }
  else addFamily(g, deps);
  g.savings += savings;
  if (savings) { state.debt.reserve += savings; extIn('immigrants', savings); }
  cell.pop += people;
  if (C) { C.total = (C.total || 0) + n; I.log.push({ day: state.day, c: o, n: people }); }
  // L'effort d'attraction : recruteurs, passages payés et guides, payés à l'étranger par le Trésor
  if (C && O.effortPerHead && effortOf(o) > 0) {
    const cost = people * O.effortPerHead * effortOf(o) / 100;
    state.pendingForeign += cost; extOut('foreign', cost);
    I.paid[o] = (I.paid[o] || 0) + cost;
  }
  return { n, people, actives, give, savings };
}
// Arrivée d'un lot de passagers au port (ou d'une partie : le débarquement peut être lent)
function arrive(groupKey, n, cell, ship = null) {
  const route = ship && ship.route;
  if (ship && ship.plan && IMMIGRATION.origin[route]) {
    // Les personnes du navire par qualification : la part qui débarque, la dernière fois tout le reste
    const left = ship.plan, before = ship.qty + n, byQ = {};
    let got = 0;
    for (const q of QS) { byQ[q] = ship.qty <= 1e-6 ? left[q] || 0 : Math.min(left[q] || 0, Math.round((left[q] || 0) * n / before)); got += byQ[q]; }
    if (got < n) { const take = Math.min(n - got, left.N - byQ.N); byQ.N += take; got += take; }
    for (const q of QS) left[q] = (left[q] || 0) - byQ[q];
    const r = settle(route, byQ, cell);
    const tech = (byQ.T || 0), qual = (byQ.Q || 0);
    if (groupKey === 'contract') {
      const C = state.channels.visiwani;
      state.laborContracts.push({ id: state.nextId++, n: r.n, t: tech, q: qual, deps: r.people - r.n, arriveDay: state.day, endDay: state.day + Math.round(C.years * 365) });
      addLog(`${fmtP(r.n)} travailleurs sous contrat de Visiwani débarquent${tech ? ` (dont ${fmtP(tech)} technicien${tech > 1 ? 's' : ''} T)` : ''}${qual ? ` (dont ${fmtP(qual)} ouvrier${qual > 1 ? 's' : ''} qualifié${qual > 1 ? 's' : ''} Q)` : ''}, pour ${fmt(C.years)} ans à ${fmt(C.wage * 100)} % du salaire de référence.`);
    } else addLog(`${fmtP(r.people)} colons de Bahari débarquent (${fmtP(r.actives)} actifs) et rejoignent les fondateurs.`);
    return;
  }
  // Navire parti avant le lot BV4-7 : l'ancien débarquement
  const g = state.groups[groupKey];
  let people = n;
  if (groupKey === 'founders') {
    const C = IMMIGRATION.bahari;
    const actives = Math.round(n * C.activeShare);
    let given = 0;
    for (const [q, share] of Object.entries(C.mix)) { const k = q === 'N' ? 0 : Math.round(actives * share); g.actives[q] = (g.actives[q] || 0) + k; given += k; }
    g.actives.N += actives - given;
    addFamily(g, n - actives);
    g.savings += actives * C.savingsPerActive;
    state.debt.reserve += actives * C.savingsPerActive; extIn('immigrants', actives * C.savingsPerActive);
    addLog(`${fmtP(n)} colons de Bahari débarquent (${fmtP(actives)} actifs) et rejoignent les fondateurs.`);
  } else {
    const deps = Math.round(n * IMMIGRATION.visiwani.dependentsPerWorker);
    const t = ship ? Math.min(n, ship.techsLeft || 0) : 0;
    if (ship) ship.techsLeft = (ship.techsLeft || 0) - t;
    const q = ship ? Math.min(n - t, ship.qualsLeft || 0) : 0;
    if (ship) ship.qualsLeft = (ship.qualsLeft || 0) - q;
    g.actives.N += n - t - q;
    g.actives.T = (g.actives.T || 0) + t;
    g.actives.Q = (g.actives.Q || 0) + q;
    g.dependents += deps;
    people = n + deps;
    const ch = state.channels.visiwani;
    state.laborContracts.push({ id: state.nextId++, n, t, q, deps, arriveDay: state.day, endDay: state.day + Math.round(ch.years * 365) });
    addLog(`${fmtP(n)} travailleurs sous contrat de Visiwani débarquent, pour ${fmt(ch.years)} ans à ${fmt(ch.wage * 100)} % du salaire de référence.`);
  }
  cell.pop += people;
}
// Des habitants s'en vont : on les retire d'abord de la capitale, puis des autres cases habitées
function removePeople(n) {
  for (const c of [homeCell(), ...state.cells.filter(x => x.pop > 0)]) {
    const k = Math.min(n, c.pop);
    c.pop -= k;
    n -= k;
    if (n <= 0) break;
  }
}
// Garde-fou : le quota annuel de Visiwani (ouvriers N et qualifiés Q ensemble) ne dépasse pas 10 % de la population ; au-delà, les deux sont ramenés au prorata, en personnes entières
const visiwaniQuotaMax = () => Math.floor(IMMIGRATION.visiwani.quotaMaxShare * totalPopulation());
function visiwaniQuota() {
  const C = state.channels.visiwani, max = visiwaniQuotaMax();
  const N = C.quotaPerYear, Q = C.qualPerYear || 0, asked = N + Q, capped = asked > max;
  const n = capped ? Math.round(max * N / asked) : N, q = capped ? Math.min(Q, max - n) : Q;
  return { n, q, max, capped };
}
// Regroupement familial : au 2e renouvellement, le contractuel fait venir sa famille (3 personnes à charge), devient résident
// (groupe des migrants) et n'envoie plus de part de son salaire au pays. Sa famille a besoin d'un logement et de vivres.
function reuniteFamily(lc) {
  const C = state.groups.contract, M = state.groups.migrants, V = IMMIGRATION.visiwani;
  const nT = lc.t || 0, nQ = lc.q || 0, nN = lc.n - nT - nQ;
  const share = Math.min(1, (lc.n + lc.deps) / Math.max(1, groupPop(C)));
  const sav = C.savings * share; C.savings -= sav; M.savings += sav; // son épargne le suit
  C.actives.N = Math.max(0, C.actives.N - nN); C.actives.T = Math.max(0, (C.actives.T || 0) - nT); C.actives.Q = Math.max(0, (C.actives.Q || 0) - nQ);
  M.actives.N = (M.actives.N || 0) + nN; M.actives.T = (M.actives.T || 0) + nT; M.actives.Q = (M.actives.Q || 0) + nQ;
  removeDependents(C, lc.deps);
  const deps = lc.n * V.familyDependents, arriving = Math.max(0, deps - lc.deps);
  addFamily(M, deps);
  homeCell().pop += arriving;
  lc.gone = true;
  return arriving;
}
const deName = o => (/^[AEIOU]/.test(IMMIGRATION.names[o]) ? 'd’' : 'de ') + IMMIGRATION.names[o];
// Chaque 1er janvier : les années de famine des pays voisins (une chance par pays), qui poussent plus de gens à partir
function famineYearly() {
  const I = immigState(), year = gameDate().getUTCFullYear();
  if (I.famineYear === year) return;
  I.famineYear = year;
  I.famine = {};
  const r = makeRng(state.seed * 7919 + year * 131);
  for (const c of ['agba', 'aarin', 'miji', 'visiwani']) {
    if (r() < IMMIGRATION.push.famineChance) { I.famine[c] = true; addLog(`Famine en ${IMMIGRATION.names[c]} cette année : plus de gens songent à partir.`); }
  }
}
// Les réfugiés d'Aarin (1866 à 1870) : des signaux, puis des vagues ; ils passent la frontière face à Aarin, avec ou sans poste, que le canal soit ouvert ou non
function refugeeCell() {
  const post = postCell('aarin');
  if (post) return post;
  const B = BORDER_COUNTRIES.aarin;
  const xs = []; for (let x = B.fromX; x <= B.toX; x++) xs.push(x);
  const mid = (B.fromX + B.toX) / 2;
  for (const x of xs.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))) { const c = cellAt(x, 0); if (c && isLandCell(c)) return c; }
  return homeCell();
}
function refugeesWeek() {
  const R = immigState().refugees, year = gameDate().getUTCFullYear(), plan = IMMIGRATION.refugees.byYear;
  if (R.year !== year) {
    R.year = year; R.acc = 0;
    if (plan[year] && !R.logged[year]) {
      R.logged[year] = true;
      const post = postCell('aarin');
      if (year <= 1867) {
        addLog(`Aarin : des familles passent la frontière au nord, et le grain y renchérit${post ? ` ; le poste de ${cellName(post)} les voit passer` : ' ; sans poste face à Aarin, on ne sait que ce que disent les caravanes'}.`);
        pushEvent('refugees:' + year, 1, 'Des familles d’Aarin passent la frontière nord : un filet de réfugiés, et des incidents à la frontière.', goTo('interior', 'Immigration', 'Réfugiés'));
      } else {
        addLog(`Aarin : la guerre chasse ${fmtP(plan[year])} personnes cette année ; elles passent la frontière nord, avec ou sans poste.`);
        pushEvent('refugees:' + year, 0, `Réfugiés d’Aarin : environ ${fmtP(plan[year])} personnes passent la frontière nord cette année. Il faut des logements et des vivres.`, goTo('interior', 'Immigration', 'Réfugiés'));
      }
    }
  }
  R.acc += (plan[year] || 0) / 52;
  const n = Math.floor(R.acc);
  if (n < 1) return;
  R.acc -= n;
  refugeesArrive(n); // où ils vont : la loi, le choix de l'année, ou chacun où il peut (sim_refugies.js)
  R.total += n;
  immigState().log.push({ day: state.day, c: 'refugees', n });
  immigState().note.refugees = (immigState().note.refugees || 0) + n;
}
// Un pays qui envoie : à pied (à l'arrivée du poste) ou par mer (un navire quand il y a assez de monde)
function originWeek(o, parts) {
  const C = state.channels[o], O = IMMIGRATION.origin[o], I = immigState();
  const M = originModel(o, parts);
  if (pathBlock(o)) return;
  if (o === 'visiwani') {
    // Un navire au début de chaque trimestre, avec le quart du nombre annuel de N et de Q (le quota du joueur est un plafond)
    if (state.week < C.next) return;
    C.next = state.week + O.everyWeeks;
    const plan = { N: Math.round(M.rows.N.perYear / 4), Q: Math.round(M.rows.Q.perYear / 4), T: 0, D: 0 };
    const n = plan.N + plan.Q;
    if (n >= 1) sendPassengers('contractWorkers', n, 'visiwani', plan);
    return;
  }
  for (const q of QS) C.acc[q] = Math.min((C.acc[q] || 0) + M.rows[q].perYear / 52, M.rows[q].perYear + 1);
  if (isLandOrigin(o)) {
    const byQ = {}; let n = 0;
    for (const q of QS) { byQ[q] = Math.floor(C.acc[q] + 1e-9); C.acc[q] -= byQ[q]; n += byQ[q]; }
    if (n > 0) {
      settle(o, byQ, postCell(o));
      I.note[o] = (I.note[o] || 0) + n;
    }
    if (state.week % 4 === 0 && I.note[o] >= 1) { addLog(`${fmtP(I.note[o])} migrants ${deName(o)} sont arrivés ${o === 'irin' ? 'par la route de terre (techniciens et diplômés, avec leur épargne)' : `par le poste face à ${IMMIGRATION.names[o]}`} ces quatre dernières semaines.`); I.note[o] = 0; }
    return;
  }
  if (state.week < C.next) return;
  const total = QS.reduce((t, q) => t + Math.floor(C.acc[q] + 1e-9), 0);
  if (total < 10) { C.next = state.week + 1; return; }
  C.next = state.week + O.everyWeeks;
  const plan = {}; let n = 0;
  for (const q of QS) { plan[q] = Math.floor(C.acc[q] + 1e-9); C.acc[q] -= plan[q]; n += plan[q]; }
  sendPassengers('colonists', n, 'bahari', plan);
  addLog(`Un navire de ${fmtP(n)} colons quitte Bahari${effortOf('bahari') > 0 ? ` (passages payés au niveau ${fmt(effortOf('bahari'))} %)` : ''}.`);
}
function immigrate() {
  ensureChannels();
  const C = state.channels;
  famineYearly();
  const parts = immigrationParts();
  for (const o of IMMIGRATION.countries) originWeek(o, parts);
  refugeesWeek();
  // Journal du pays : les arrivées de 12 mois seulement
  const I = immigState();
  if (I.log.length > 400 || (I.log[0] && I.log[0].day < state.day - 400)) I.log = I.log.filter(x => x.day >= state.day - 370);
  // Fin des contrats : retour à Visiwani, sauf renouvellement (seulement pour ceux qui ont un emploi)
  // Les plus anciens gardent leur poste : les postes tenus par des contractuels vont d'abord aux lots arrivés les premiers
  let reunited = 0, families = 0;
  const held = new Map();
  {
    const sal = state.hh ? QS.reduce((t, q) => t + (state.hh.groups.contract.salaried[q] || 0), 0) : 0;
    let jobs = Math.floor(sal + 1e-6);
    for (const lc of [...state.laborContracts].sort((a, b) => a.arriveDay - b.arriveDay)) { const k = Math.min(lc.n, jobs); held.set(lc, k); jobs -= k; }
  }
  for (const lc0 of state.laborContracts.filter(x => x.endDay <= state.day)) {
    const g = state.groups.contract;
    let lc = lc0;
    const k = C.visiwani.renew ? held.get(lc0) || 0 : 0;
    if (k > 0) {
      // Ceux qui ont un emploi renouvellent ; s'ils ne sont qu'une partie du lot, le lot se scinde
      let r = lc0;
      if (k < lc0.n) {
        const t = Math.min(lc0.t || 0, Math.round((lc0.t || 0) * k / lc0.n)), q = Math.min(lc0.q || 0, Math.round((lc0.q || 0) * k / lc0.n)), deps = Math.round(lc0.deps * k / lc0.n);
        r = { ...lc0, id: state.nextId++, n: k, t, q, deps };
        lc0.n -= k; lc0.t = (lc0.t || 0) - t; lc0.q = (lc0.q || 0) - q; lc0.deps -= deps;
        state.laborContracts.push(r);
      }
      r.renewals = (r.renewals || 0) + 1;
      if (r.renewals >= IMMIGRATION.visiwani.familyAtRenewal) {
        families += reuniteFamily(r); reunited += r.n;
        addLog(`${fmtP(r.n)} contrats de Visiwani renouvelés une ${r.renewals === 2 ? 'deuxième' : 'nouvelle'} fois : ces travailleurs font venir leur famille et deviennent résidents.`);
      } else {
        r.endDay = state.day + Math.round(C.visiwani.years * 365);
        addLog(`${fmtP(r.n)} contrats de travailleurs de Visiwani sont renouvelés pour ${fmt(C.visiwani.years)} ans (ceux qui ont un emploi).`);
      }
      if (r === lc0) continue;
    }
    const share = Math.min(1, (lc.n + lc.deps) / Math.max(1, groupPop(g)));
    const taken = Math.min(g.savings * share, state.hoard + state.debt.reserve);
    g.savings -= taken;
    { const h = Math.min(state.hoard, taken); state.hoard -= h; state.debt.reserve -= taken - h; }
    extOut('departures', taken);
    g.actives.T = Math.max(0, (g.actives.T || 0) - (lc.t || 0));
    g.actives.Q = Math.max(0, (g.actives.Q || 0) - (lc.q || 0));
    g.actives.N = Math.max(0, g.actives.N - (lc.n - (lc.t || 0) - (lc.q || 0)));
    removeDependents(g, lc.deps);
    removePeople(lc.n + lc.deps);
    lc.gone = true;
    addLog(`Fin de contrat : ${fmtP(lc.n)} travailleurs repartent à Visiwani.`);
  }
  state.laborContracts = state.laborContracts.filter(x => !x.gone);
  if (reunited) {
    state.reunitedTotal = (state.reunitedTotal || 0) + reunited;
    pushEvent('reunion:' + state.day, 2, `Regroupement familial : ${fmtP(reunited)} contractuels de Visiwani font venir leur famille (${fmtP(families)} personnes arrivent) ; ils deviennent résidents (migrants) et n’envoient plus de part de leur salaire au pays. Il faut ${fmtP(families)} places de logement et des vivres en plus.`, goTo('interior', 'Immigration'));
  }
}

// ================= Où vivent les gens (Spin V3, lot 1) =================
// Les postes se pourvoient dans tout le pays, mais chacun va vivre près de son travail : les ouvriers d'un site sur la case
// habitable la plus proche (la sienne, ou une des 8 voisines), les indépendants sur les terres libres des cases habitées
// (les plus peuplées d'abord, pour bouger le moins possible), avec leur famille ; les autres restent où ils sont. Chaque
// semaine, une part de l'écart se comble (RESIDENCE) : la population suit l'activité, et avec elle le logement, les marchés.
const canDwell = c => isCapital(c) || state.offices.some(o => o.type === 'camp' && o.x === c.x && o.y === c.y) || townsAt(c).length > 0 || !!c.hamlet || state.projects.some(p => p.camp && p.camp.status === 'active' && p.x === c.x && p.y === c.y);
// Un site se pourvoit s'il y a, sur sa case ou une voisine, un lieu où ses ouvriers peuvent vivre (même encore vide)
function livableNear(c) {
  const r = SPACE.neighborRadius;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const n = cellAt(c.x + dx, c.y + dy); if (n && canDwell(n)) return true; }
  return false;
}
// Où logent les ouvriers d'un site : sa case si l'on peut y vivre, sinon la voisine habitable qui a le plus de lots libres
function homeOfJob(c) {
  if (canDwell(c)) return c;
  const r = SPACE.neighborRadius, xs = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const n = cellAt(c.x + dx, c.y + dy); if (n && (dx || dy) && canDwell(n)) xs.push(n); }
  return xs.sort((a, b) => (lotsAt(b) - placesAt(b)) - (lotsAt(a) - placesAt(a)) || (b.pop - a.pop))[0] || null;
}
// Où chacun devrait vivre : la cible de chaque case (habitants), et ce qui la fait (ouvriers des sites, indépendants)
function residenceTargets() {
  const pop = totalPopulation(), actives = Object.values(state.groups).reduce((t, g) => t + groupActives(g), 0);
  const hh = actives > 0 ? pop / actives : 1, assigned = {}, why = {};
  const add = (c, n, k) => { if (!c || !(n > 0)) return; const i = idx(c.x, c.y); assigned[i] = (assigned[i] || 0) + n * hh; const w = why[i] = why[i] || { sites: 0, indep: 0 }; w[k] += n; };
  for (const f of state.facilities) { if (f.ruin) continue; const n = Object.values(f.workers || {}).reduce((t, v) => t + v, 0); if (n > 0) add(homeOfJob(cellOf(f)), n, 'sites'); }
  let indep = state.indepLast || 0;
  for (const c of settlementCells().sort((a, b) => b.pop - a.pop)) { if (indep < 1) break; const k = Math.min(indep, Math.floor(freeHa(c) / indepHa())); add(c, k, 'indep'); indep -= k; }
  const A = Object.values(assigned).reduce((t, v) => t + v, 0), rest = Math.max(0, pop - A);
  // Les autres (administration, commerce, chantiers, chômeurs) restent où ils sont, au-delà de ce que leur case loge déjà
  const stay = {}, target = { ...assigned };
  let S = 0;
  state.cells.forEach((c, i) => { if (c.pop > 0) { const u = Math.max(0, c.pop - (assigned[i] || 0)); if (u > 0) { stay[i] = u; S += u; } } });
  if (S > 0) for (const i in stay) target[i] = (target[i] || 0) + rest * stay[i] / S;
  else if (rest > 0) { const i = idx(homeCell().x, homeCell().y); target[i] = (target[i] || 0) + rest; }
  return { target, why, hh };
}
// Chaque semaine : une part de l'écart se comble, des cases qui ont trop d'habitants vers celles qui en manquent
function residenceWeek() {
  const m = gameDate().getUTCMonth();
  if (state.movesM !== undefined && state.movesM !== m) {
    const L = state.movesMonth || {}, ins = Object.entries(L).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]), n = ins.reduce((t, [, v]) => t + v, 0);
    if (n >= 1) addLog(`Ce mois-ci, ${fmtP(n)} habitants ont déménagé pour vivre près de leur travail : ${ins.slice(0, 3).map(([i, v]) => `+${fmtP(v)} en ${cellName(state.cells[i])}`).join(', ')}.`);
    state.movesLast = L; state.movesMonth = {};
  }
  state.movesM = m;
  const { target } = residenceTargets(), recv = [], send = [];
  state.cells.forEach((c, i) => { const gap = (target[i] || 0) - (c.pop || 0); if (gap >= 1) recv.push([c, gap, i]); else if (gap <= -1) send.push([c, -gap, i]); });
  if (!recv.length || !send.length) return;
  send.sort((a, b) => b[1] - a[1]); recv.sort((a, b) => b[1] - a[1]);
  const L = state.movesMonth = state.movesMonth || {};
  for (const r of recv) {
    let want = Math.min(Math.floor(r[1]), Math.ceil(r[1] * RESIDENCE.moveShare));
    for (const s of send) {
      if (want <= 0) break;
      const k = Math.min(want, Math.floor(s[1]), Math.floor(s[0].pop));
      if (k <= 0) continue;
      s[0].pop -= k; s[1] -= k; r[0].pop += k; want -= k;
      L[r[2]] = (L[r[2]] || 0) + k; L[s[2]] = (L[s[2]] || 0) - k;
    }
  }
}
