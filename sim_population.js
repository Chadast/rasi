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
  return [...out.values()];
};
function healthMonth() {
  const H = HEALTH;
  state.deaths = state.deaths || { famine: 0, fever: 0, left: 0 };
  // Savon des dispensaires : acheté aux producteurs par la Santé ; sans lui, leurs soins comptent à moitié
  const disp = state.offices.filter(o => o.type === 'dispensary');
  if (disp.length) {
    const need = disp.length * H.dispensarySoapKgMonth / 1000;
    let got = 0;
    for (const w of byDistanceFrom(portDepot(), warehouses())) {
      const k = Math.min(need - got, Math.max(0, freeStock(w, 'soap')));
      if (k <= 1e-9) continue;
      w.stock.soap -= k; got += k;
      flow('stateBuys', buyGoods('soap', k, w));
      if (got >= need - 1e-9) break;
    }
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
  // Fièvres dans les camps et les hameaux : risque réduit par les dispensaires et le savon
  for (const x of feverPlaces()) {
    if (x.c.fever && x.c.fever > state.day) continue;
    const risk = H.feverRiskMonth * (1 - H.healthCut * (x.c.health || 0)) * (1 - H.soapCut * (state.soapCoverage || 0));
    if (cellHash(state.seed, x.c.x, x.c.y, 300 + state.week) >= risk) continue;
    x.c.fever = state.day + H.feverWeeks * 7;
    const dead = Math.max(1, Math.round(x.n * H.feverDeaths));
    const n = removeFromGroups(dead, undefined, 'fever');
    removePeopleAt(x.c, n);
    state.deaths.fever += n;
    addLog(`Fièvre dans le ${x.kind} de ${cellName(x.c)} : ${fmtP(n)} mort${n > 1 ? 's' : ''}, travail ralenti pendant ${fmt(H.feverWeeks)} semaines. Un dispensaire à portée et du savon réduisent le risque.`);
  }
}
// Santé (ministère) : couverture, famine, fièvres, savon
function healthSummary() {
  const disp = state.offices.filter(o => o.type === 'dispensary'), D = state.deaths || {};
  let html = kpis([
    ['Dispensaires', fmt(disp.length)],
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
    + places.map(x => `<tr><td>${x.kind} ${cellName(x.c)}</td><td>${fmt(x.n)}</td><td>${fmt((x.c.health || 0) * 100)} %</td><td>${fmt(HEALTH.feverRiskMonth * (1 - HEALTH.healthCut * (x.c.health || 0)) * (1 - HEALTH.soapCut * (state.soapCoverage || 0)) * 100)} %</td></tr>`).join('') + '</table>';
  return html + note(`Un dispensaire soigne à plein jusqu’à ${fmt(HEALTH.fullKm)} km, plus du tout au-delà de ${fmt(HEALTH.zeroKm)} km. Sous ${fmt(HEALTH.famineBelow * 100)} % de couverture alimentaire : famine (productivité en baisse, morts, départs des contractuels et migrants, mécontentement). Dans les camps et les hameaux, une fièvre par mois a ${fmt(HEALTH.feverRiskMonth * 100)} % de risque sans soins ni savon ; un dispensaire à portée la réduit de ${fmt(HEALTH.healthCut * 100)} %, le savon pour tous de ${fmt(HEALTH.soapCut * 100)} %.`);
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
function vacancies() {
  const admin = QS.reduce((s, q) => s + adminVacant(q), 0);
  const sites = state.facilities.reduce((s, f) => s + Object.keys(f.wanted).reduce((t, q) => t + Math.max(0, (f.wanted[q] || 0) - (f.workers[q] || 0)), 0), 0);
  const corps = Object.keys(state.corps).reduce((s, q) => s + Math.max(0, corpsWanted(q) - corpsHired(q)), 0);
  return { admin, sites, corps, total: admin + sites + corps };
}
// Attractivité pour un pays d'origine : postes vacants, salaire comparé à celui de l'origine, logement, sécurité.
// Chaque composante entre 0 et 1 ; le total va de 0 à 2 (1 = moyen).
function attractiveness(origin) {
  const h = state.hh || householdEstimate();
  const v = vacancies().total;
  const jobs = clamp(0.5 + (v - (h.unemployed || 0)) / 60, 0, 1);
  const hs = housingState();
  const housing = clamp(0.5 + (hs.free - hs.total) / 200, 0, 1);
  const avgDiscontent = Object.values(state.discontent).reduce((s, d) => s + d, 0) / Object.keys(state.discontent).length;
  const security = clamp(adminShare() * (1 - avgDiscontent / 100), 0, 1);
  const pay = WAGES.N * (origin === 'visiwani' ? state.channels.visiwani.wage : 1);
  const wage = clamp(pay / IMMIGRATION.originWage[origin] / 2, 0, 1);
  return { total: Math.max(0, (jobs + housing + security + wage) / 2 + fxA('attract')), parts: { jobs, wage, housing, security } }; // + choix fondateurs
}
// Des passagers embarquent : ils voyagent comme une cargaison (quai, délai de la route)
function sendPassengers(good, n, route) {
  state.ships.push({ id: state.nextId++, name: IMMIGRATION_SHIP[route] + ' ' + IMPORT.shipNames[state.shipCount++ % IMPORT.shipNames.length],
    good, qty: n, orderDay: state.day, arriveDay: state.day + leadWeeks(route) * 7, status: 'sea', route, owner: 'state' });
}
const IMMIGRATION_SHIP = { bahari: 'Navire de colons', visiwani: 'Navire de Visiwani' };
// Arrivée : les nouveaux venus rejoignent leur groupe et s'installent sur la case d'arrivée
function arrive(groupKey, n, cell, ship = null) {
  const g = state.groups[groupKey];
  let people = n;
  if (groupKey === 'founders') {
    const C = IMMIGRATION.bahari;
    const actives = Math.round(n * C.activeShare);
    let given = 0;
    for (const [q, share] of Object.entries(C.mix)) { const k = q === 'N' ? 0 : Math.round(actives * share * fxM('bahariSkilled')); g.actives[q] = (g.actives[q] || 0) + k; given += k; }
    g.actives.N += actives - given;
    addFamily(g, n - actives);
    g.savings += actives * C.savingsPerActive;
    state.debt.reserve += actives * C.savingsPerActive; extIn('immigrants', actives * C.savingsPerActive);
    addLog(`${fmtP(n)} colons de Bahari débarquent (${fmtP(actives)} actifs) et rejoignent les fondateurs.`);
  } else if (groupKey === 'contract') {
    const deps = Math.round(n * IMMIGRATION.visiwani.dependentsPerWorker);
    const t = ship ? Math.min(n, ship.techsLeft || 0) : 0; // (navire parti avant le lot R2e : ses techniciens T débarquent d'abord)
    if (ship) ship.techsLeft = (ship.techsLeft || 0) - t;
    const q = ship ? Math.min(n - t, ship.qualsLeft || 0) : 0; // les ouvriers qualifiés Q du navire débarquent ensuite
    if (ship) ship.qualsLeft = (ship.qualsLeft || 0) - q;
    g.actives.N += n - t - q;
    g.actives.T = (g.actives.T || 0) + t;
    g.actives.Q = (g.actives.Q || 0) + q;
    g.dependents += deps;
    people = n + deps;
    const ch = state.channels.visiwani;
    state.laborContracts.push({ id: state.nextId++, n, t, q, deps, arriveDay: state.day, endDay: state.day + Math.round(ch.years * 365) });
    addLog(`${fmtP(n)} travailleurs sous contrat de Visiwani débarquent${t ? ` (dont ${fmtP(t)} technicien${t > 1 ? 's' : ''} T)` : ''}${q ? ` (dont ${fmtP(q)} ouvrier${q > 1 ? 's' : ''} qualifié${q > 1 ? 's' : ''} Q)` : ''}, pour ${fmt(ch.years)} ans à ${fmt(ch.wage * 100)} % du salaire de référence.`);
  } else {
    const C = IMMIGRATION.continent;
    const actives = Math.round(n * C.activeShare);
    g.actives.N += actives;
    addFamily(g, n - actives);
    g.savings += actives * C.savingsPerActive;
    state.debt.reserve += actives * C.savingsPerActive; extIn('immigrants', actives * C.savingsPerActive);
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
function immigrate() {
  const C = state.channels;
  if (C.bahari.open && state.week >= C.bahari.next) {
    C.bahari.next = state.week + IMMIGRATION.bahari.everyWeeks;
    const n = Math.round(IMMIGRATION.bahari.baseShip * attractiveness('bahari').total * (C.bahari.subsidized ? IMMIGRATION.bahari.subsidyBoost : 1) * fxM('bahariShip'));
    if (n > 0) {
      if (C.bahari.subsidized) { state.pendingForeign += n * IMMIGRATION.bahari.subsidyPerHead; extOut('foreign', n * IMMIGRATION.bahari.subsidyPerHead); }
      sendPassengers('colonists', n, 'bahari');
      addLog(`Un navire de ${fmtP(n)} colons quitte Bahari${C.bahari.subsidized ? ` (passage subventionné : ${fmt(n * IMMIGRATION.bahari.subsidyPerHead)})` : ''}.`);
    }
  }
  if (C.visiwani.open && state.week >= C.visiwani.next) {
    C.visiwani.next = state.week + IMMIGRATION.visiwani.everyWeeks;
    const Q = visiwaniQuota(), quarter = Q.n / 4, qualQuarter = Q.q / 4, at = attractiveness('visiwani').total;
    const n = Math.round(Math.min(quarter, quarter * at)), nq = Math.round(Math.min(qualQuarter, qualQuarter * at));
    if (n + nq > 0) { sendPassengers('contractWorkers', n + nq, 'visiwani'); state.ships[state.ships.length - 1].qualsLeft = nq; }
  }
  // Migrants du continent : spontanés, à pied, par le poste frontière
  if (C.continent.open && borderDepot()) {
    C.continent.acc += IMMIGRATION.continent.basePerWeek * attractiveness('continent').total * fxM('continentFlow');
    const n = Math.floor(C.continent.acc);
    if (n > 0) {
      C.continent.acc -= n;
      arrive('migrants', n, cellOf(borderDepot()));
      C.continent.total = (C.continent.total || 0) + n;
    }
  }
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
const canDwell = c => isCapital(c) || townsAt(c).length > 0 || !!c.hamlet || state.projects.some(p => p.camp && p.camp.status === 'active' && p.x === c.x && p.y === c.y);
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
