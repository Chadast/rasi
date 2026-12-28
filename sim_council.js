'use strict';
// Rasi – conseil local : neuf sièges, leur opinion, les lois, les ordonnances et les deux sessions de l'année (valeurs : COUNCIL et suivants, data_institutions_publiques.js).
// Les lois sont les choix fondateurs devenus modifiables : une loi votée change `state.foundings[ministère].choices`, donc les mêmes effets (fxAll).

const dayOfDate = (y, m, d) => Math.round((Date.UTC(y, m, d) - Date.UTC(START.year, 0, 1)) / 86400000);
const COUNCIL_IDS = Object.keys(COUNCIL_SEATS);
const councilLaw = id => COUNCIL_LAWS.find(l => l.id === id);
const COUNCIL_RANK = { seul: 0, avis: 1, vote: 2 };
const councilMinMaker = () => { const y = gameDate().getUTCFullYear(); return y >= COUNCIL.years.vote ? 'vote' : y >= COUNCIL.years.avis ? 'avis' : 'seul'; };

function councilNextSession(from) {
  for (let y = dateOf(from).getUTCFullYear(); ; y++) for (const s of COUNCIL.sessions) {
    const vote = dayOfDate(y, ...s.vote);
    if (vote > from) return { label: `${s.label} ${y}`, open: dayOfDate(y, ...s.open), prog: dayOfDate(y, ...s.prog), vote, stage: 'calme', steps: COUNCIL.steps, items: [] };
  }
}
function councilState() {
  if (!state.council) {
    state.council = { maker: councilMinMaker(), rel: {}, frozen: {}, members: {}, n: 0, no: 1, papers: [], changed: {}, asked: {}, pledges: [], decrees: [], votes: [], used: {}, next: councilNextSession(state.day) };
    councilMembers(true);
  }
  return state.council;
}
// Parties d'avant le conseil : il se réunit à la date du chargement, avec le pouvoir que la tutelle lui donne à cette date
function migrateCouncil() {
  state.council = null;
  const C = councilState();
  addLog(`Conseil local : ${fmt(councilOpen().length)} sièges sur ${fmt(COUNCIL_IDS.length)} sont occupés. Les choix fondateurs deviennent des lois, qu’on peut modifier (Conseil › Lois). ${COUNCIL_MAKER.options[C.maker].name}.`);
}

// ---------- Les textes : une variante ne revient qu'une fois toutes les autres servies ----------
function councilPick(block, list) {
  const C = state.council, used = (C.used[block] = (C.used[block] || []).filter(i => i < list.length));
  if (used.length >= list.length) C.used[block] = used.slice(-1);
  const free = list.map((_, i) => i).filter(i => !C.used[block].includes(i));
  const i = free.length ? free[Math.floor(makeRng(state.seed * 31 + ++C.n * 977)() * free.length)] : 0;
  C.used[block].push(i);
  return list[i];
}

// ---------- Les sièges : ouverts quand leur couche existe, tenus par une personne du jeu quand il y en a une ----------
const councilSum = (o, qs) => qs.reduce((t, q) => t + (o[q] || 0), 0);
const ATELIER_TYPES = ['toolworks', 'cartwright', 'charcoal', 'bloomery', 'brickworks', 'limeKiln', 'cementWorks', 'soapworks', 'oilMill', 'sawpit', 'slaughterhouse', 'dairyWorks', 'saltworks', 'curing', 'weaving', 'tailor', 'fineTailor', 'tannery', 'pottery', 'furnitureWorks', 'applianceWorks'];
const councilTroops = () => { const p = state.defense && state.defense.view && state.defense.view.present; return p && p.troops ? councilSum(p.troops, ['N', 'Q']) : 0; };
// Combien de gens (ou de sociétés) parlent par ce siège
function councilCount(seat) {
  const G = Object.values(state.groups), hh = (state.hh && state.hh.groups) || {}, firms = (state.firms || []).filter(x => !x.closed);
  switch (seat) {
    case 'terre': return Math.round(Object.values(hh).reduce((t, x) => t + (x.indep || 0), 0));
    case 'atelier': return Math.round(state.facilities.filter(f => ATELIER_TYPES.includes(f.type) && !f.ruin).reduce((t, f) => t + councilSum(f.workers || {}, ['N', 'Q']), 0) + (state.ateliers || []).reduce((t, a) => t + (a.staffQ || 0) + (a.staffN || 0), 0));
    case 'commerce': return (state.merchants || []).length;
    case 'capital': return firms.length;
    case 'travail': return Math.round(Object.values(hh).reduce((t, x) => t + ((x.salaried || {}).N || 0) + ((x.salaried || {}).Q || 0), 0)) || G.reduce((t, g) => t + (g.actives.N || 0), 0);
    case 'savoir': return Math.round(G.reduce((t, g) => t + councilSum(g.actives, ['T', 'D']), 0));
    case 'foi': return Math.round(groupPop(state.groups.migrants) + groupPop(state.groups.contract));
    case 'districts': return (state.districts || []).length;
    default: return Math.round(councilTroops());
  }
}
function councilTied(seat) {
  const as = (L, tie) => L ? { name: L.name, ethnicity: L.ethnicity, age: Math.round(L.age), tie } : null, best = (xs, f) => xs.slice().sort((a, b) => f(b) - f(a))[0];
  if (seat === 'commerce') { const m = best(state.merchants || [], merchantWealth); return m && as(m, 'm' + m.id); }
  if (seat === 'capital') { const x = best((state.firms || []).filter(f => !f.closed && f.leader), f => f.cash + (f.monthMargin || 0) * 12); return x && as(x.leader, 'f' + x.id); }
  if (seat === 'districts') { const d = best((state.districts || []).filter(x => x.chief && !x.naming), districtPop); return d && as(d.chief, 'd' + d.id + d.chief.name); }
  if (seat === 'armee') { const L = state.defense && state.defense.cmd && state.defense.cmd.troops; return L ? as(L, 'c' + L.name) : null; }
  return null;
}
function councilPerson(seat) {
  const C = state.council, r = makeRng(state.seed * 613 + ++C.n * 131);
  const e = seat === 'foi' ? (groupPop(state.groups.migrants) >= groupPop(state.groups.contract) ? 'Wakulima' : 'Wavisiwani') : 'Adjedji', N = LEADERS.names[e];
  return { name: freshName(N, r, new Set(Object.values(C.members).filter(Boolean).map(m => lastNameOf(m.name)))), ethnicity: e, age: Math.round(30 + r() * 28), tie: null }; // jamais deux fois la même famille dans la salle
}
const councilOpen = () => COUNCIL_IDS.filter(s => state.council.members[s]);
function councilSeat(seat, rel) {
  const C = state.council;
  C.members[seat] = { ...(councilTied(seat) || councilPerson(seat)), since: state.day, until: state.day + Math.round(COUNCIL.termYears * 365.25) };
  if (rel !== undefined) C.rel[seat] = rel;
}
const councilRest = s => s === 'districts' || s === 'armee' ? COUNCIL.restNamed : COUNCIL.rest;
// Chaque mois : sièges qui s'ouvrent, personnes qui ne sont plus à leur place, fins de mandat
function councilMembers(quiet) {
  const C = state.council;
  for (const s of COUNCIL_IDS) {
    const m = C.members[s];
    if (!m) {
      if (councilCount(s) < 1) continue;
      councilSeat(s, Math.max(COUNCIL.startRel, councilRest(s)));
      if (!quiet) addLog(`Conseil local : le siège ${COUNCIL_SEATS[s].of} s’ouvre. ${C.members[s].name} l’occupe.`);
      continue;
    }
    const t = councilTied(s), gone = m.tie && !(t && councilTieAlive(s, m)), first = !m.tie && t;
    if (gone || first) { councilSeat(s); addLog(`Conseil local : ${C.members[s].name} prend le siège ${COUNCIL_SEATS[s].of}.`); }
    else if (state.day >= m.until) {
      councilSeat(s, Math.round((C.rel[s] + Math.max(COUNCIL.startRel, councilRest(s))) / 2)); // un nouveau mandat efface la moitié des rancunes (ou de la faveur)
      addLog(`Conseil local : mandat de quatre ans achevé au siège ${COUNCIL_SEATS[s].of}. ${C.members[s].name} l’occupe${C.members[s].name === m.name ? ' de nouveau' : ''}.`);
    }
  }
}
function councilTieAlive(s, m) {
  if (s === 'commerce') return (state.merchants || []).some(x => 'm' + x.id === m.tie);
  if (s === 'capital') return (state.firms || []).some(x => !x.closed && 'f' + x.id === m.tie);
  if (s === 'districts') return (state.districts || []).some(d => d.chief && 'd' + d.id + d.chief.name === m.tie);
  const L = state.defense && state.defense.cmd && state.defense.cmd.troops;
  return !!L && 'c' + L.name === m.tie;
}
function councilRevoke(seat) {
  const C = councilState(), old = C.members[seat];
  if (!old) return 'Ce siège est vide.';
  if (old.tie) return `${old.name} siège par sa place dans le pays : on ne peut pas le révoquer d’ici.`;
  councilSeat(seat, COUNCIL.revokedRel);
  addLog(`Conseil local : vous révoquez ${old.name}. ${C.members[seat].name} prend le siège ${COUNCIL_SEATS[seat].of}, sans vous en savoir gré.`);
  return null;
}
const councilRel = (seat, d) => { const C = state.council; if (C.rel[seat] !== undefined) C.rel[seat] = clamp(C.rel[seat] + d, 0, 100); };

// ---------- La situation d'une couche : 0 calme, 1 tendue, 2 grave ; lignes affichées et phrase pour les lettres ----------
function councilSituation(seat) {
  const pc = v => fmtP(v * 100) + ' %', lines = [], add = (label, value, lvl, say) => lines.push({ label, value, lvl, say });
  const hh = (state.hh && state.hh.groups) || {}, firms = (state.firms || []).filter(x => !x.closed), step = (v, a, b) => v >= b ? 2 : v >= a ? 1 : 0;
  // Les institutions nouvelles entrent dans la situation des sièges qu'elles touchent (22 décembre 2026), une fois qu'elles existent
  const judge = () => { if (courts().length) { const d = justiceState().delay; add('Attente d’un jugement', `${fmtP(d)} mois`, step(d, JUSTICE.fairMonths * 2, JUSTICE.lostMonths), `Une affaire portée au tribunal attend ${fmtP(d)} mois.`); } };
  if (seat === 'terre') {
    let n = 0, inc = 0;
    for (const k in hh) { n += hh[k].indep || 0; inc += (hh[k].independent || 0) * WEEKS_PER_MONTH; }
    inc += ((state.hh && state.hh.kindValue) || 0) * WEEKS_PER_MONTH; // la récolte qu'ils mangent compte aussi
    const m = n >= 1 && inc > 0 ? inc / n : null, r = m === null ? 1 : m / WAGES.N;
    add('Ce que gagne un cultivateur', m === null ? '—' : `${fmtP(m)} par mois`, r < 0.5 ? 2 : r < 0.8 ? 1 : 0, `Un cultivateur ne gagne plus que ${fmtP(m || 0)} par mois.`);
    add('Couverture des vivres', pc(state.hh ? state.hh.coverage : 1), state.hh ? step(1 - state.hh.coverage, 0.25, 0.5) : 0, 'Les greniers se vident avant la récolte.');
  } else if (seat === 'atelier') {
    const G = ['tools', 'sawnWood', 'bricks', 'soap'].filter(g => GOODS[g]).map(goodMonth), prod = G.reduce((t, g) => t + g.prod, 0), imp = G.reduce((t, g) => t + g.imp, 0), s = prod + imp > 0.01 ? imp / (prod + imp) : 0;
    const bad = firms.filter(x => ATELIER_TYPES.includes(x.type) && (x.lossMonths || 0) >= 3).length;
    add('Biens d’atelier importés', prod + imp > 0.01 ? pc(s) : '—', step(s, 0.6, 0.9), `${pc(s)} des biens d’atelier viennent de l’étranger.`);
    add('Ateliers privés en perte', fmtP(bad), bad ? 1 : 0, `${fmtP(bad)} atelier${bad > 1 ? 's perdent' : ' perd'} de l’argent depuis plus de trois mois.`);
    if (openHouses().length) { const g = houseCraft().sort((x, y) => houseShare(y) - houseShare(x))[0], h = g ? houseShare(g) : 0; add('Vendu par les maisons étrangères', g ? `${pc(h)} (${GOODS[g].name.toLowerCase()})` : 'peu', step(h, HOUSES.craftShare, 0.6), g ? `Les maisons étrangères vendent ${pc(h)} de ce que le pays achète en ${GOODS[g].name.toLowerCase()}.` : ''); }
  } else if (seat === 'commerce') {
    const M = state.merchants || [], bad = M.filter(x => (x.lossMonths || 0) >= 2).length, s = M.length ? bad / M.length : 0;
    const ref = importerList().filter(x => (derogOf(x.k) || {}).st === 'off').length;
    add('Commerçants en perte', M.length ? `${fmtP(bad)} sur ${fmtP(M.length)}` : '—', step(s, 0.3, 0.6), `${fmtP(bad)} commerçant${bad > 1 ? 's sur ' : ' sur '}${fmtP(M.length)} ${bad > 1 ? 'vendent' : 'vend'} à perte.`);
    if (ref) add('Dérogations d’importation retirées', fmtP(ref), step(ref, 1, 3), `Vous avez retiré à ${fmtP(ref)} maison${ref > 1 ? 's' : ''} le droit d’importer.`);
    judge();
  } else if (seat === 'capital') {
    const bad = firms.filter(x => (x.lossMonths || 0) >= 3).length, s = firms.length ? bad / firms.length : 0;
    add('Sociétés en perte', firms.length ? `${fmtP(bad)} sur ${fmtP(firms.length)}` : '—', step(s, 0.34, 0.67), `${fmtP(bad)} société${bad > 1 ? 's' : ''} sur ${fmtP(firms.length)} ${bad > 1 ? 'perdent' : 'perd'} de l’argent.`);
    add('Impôt sur les bénéfices', pc(state.corporateTaxRate), step(state.corporateTaxRate, 0.25, 0.4), `L’État prend ${pc(state.corporateTaxRate)} de nos bénéfices.`);
    judge();
  } else if (seat === 'travail') {
    const u = unemploymentRate(), w = realWage('N') / WAGES_BASE.N;
    add('Chômage', pc(u), step(u, 0.08, 0.15), `Un actif sur ${fmtP(1 / Math.max(0.01, u))} n’a pas de travail.`);
    add('Salaire, une fois les prix payés', `${fmtP(realWage('N'))} par mois`, step(1 - w, 0.1, 0.25), `Un ouvrier n’achète plus que pour ${fmtP(realWage('N'))} de ce que ${fmtP(WAGES_BASE.N)} payaient en 1860.`);
    { const k = Math.round((state.refugees || {}).unreg || 0), n = Math.max(1, laborPool('N')); if (k >= 1) add('Réfugiés qui travaillent au noir', fmtP(k), step(k / n, 0.05, 0.15), `Environ ${fmtP(k)} personnes sans papiers travaillent un quart moins cher que nous.`); }
    if (labourLaw()) { const l = labourApplied(); add('Emplois visités par l’inspection', pc(l), step(1 - l, 0.5, 0.9), `La loi sur le travail ne vaut que pour ${pc(l)} des emplois.`); }
  } else if (seat === 'savoir') {
    const u = Math.max(unemploymentOf('T'), unemploymentOf('D')), c = coverageShare();
    add('Techniciens et diplômés sans poste', pc(u), step(u, 0.2, 0.4), `${pc(u)} des nôtres n’ont pas de poste.`);
    add('Territoire administré', pc(c), 0, '');
    if (schoolOpen()) { const s = state.school ? state.school.share : 0, w = schoolWork(SCHOOL.primary); add('Enfants à l’école primaire', pc(s), w < 0.6 ? 2 : w < 0.9 || s < 0.15 ? 1 : 0, w < 0.9 ? 'Des écoles sont ouvertes, et il leur manque un maître ou un directeur.' : `${pc(s)} des enfants seulement vont à l’école.`); }
    judge();
  } else if (seat === 'foi') {
    const d = Math.max(state.discontent.migrants || 0, state.discontent.contract || 0), u = ['migrants', 'contract'].reduce((t, k) => t + ((hh[k] || {}).unemployed || 0), 0);
    add('Colère des arrivants', `${fmtP(d)} sur 100`, step(d, 40, 70), 'Dans les baraquements, la colère monte.');
    add('Arrivants sans travail', fmtP(u), 0, '');
    { const T = refugeeTables(), n = T.reduce((t, o) => t + (o.people ?? o.n), 0), f = n ? T.reduce((t, o) => t + (o.people ?? o.n) * (o.fed ?? 1), 0) / n : 1, w = Math.round((state.refugees || {}).wait || 0);
      if (n >= 20) add('Vivres livrés dans les camps', pc(f), step(1 - f, 0.3, 0.6), `Dans les camps, on ne livre que ${pc(f)} des vivres promis.`);
      if (w >= 1) add('Réfugiés sans abri à la frontière', fmtP(w), step(w, 50, 300), `${fmtP(w)} personnes attendent un toit à la frontière.`); }
  } else if (seat === 'districts') {
    const D = state.districts || [], low = D.filter(d => (d.cash || 0) < 500).length, closed = (state.offices || []).filter(o => o.district && !o.open).length;
    add('Districts presque sans caisse', `${fmtP(low)} sur ${fmtP(D.length)}`, D.length ? step(low / D.length, 0.34, 0.75) : 0, `${fmtP(low)} district${low > 1 ? 's n’ont' : ' n’a'} presque plus rien en caisse.`);
    add('Services fermés', fmtP(closed), closed ? 1 : 0, `${fmtP(closed)} service${closed > 1 ? 's' : ''} de district ${closed > 1 ? 'ont' : 'a'} fermé.`);
    { const B = D.map(d => districtBudgetFor(d, gameDate().getUTCFullYear())).filter(b => b && b.voted && (b.ask || 0) + (b.opAsk || 0) > 0), ask = B.reduce((t, b) => t + (b.ask || 0) + (b.opAsk || 0), 0), got = B.reduce((t, b) => t + (b.granted || 0) + (b.opGranted || 0), 0);
      if (ask > 0) add('Dotations accordées cette année', pc(got / ask), step(1 - got / ask, 0.3, 0.7), `Vous nous avez accordé ${pc(got / ask)} de ce que nous demandions.`); }
  } else {
    const V = (state.defense && state.defense.view && state.defense.view.needs || []).filter(n => n.corps === 'troops'), f = V.length ? V.reduce((t, n) => t + (n.fill || 0), 0) / V.length : 1;
    add('Sections au complet', V.length ? pc(f) : '—', step(1 - f, 0.25, 0.5), `Les sections ne sont remplies qu’à ${pc(f)}.`);
    add('Confiance de la Défense', trustWord('defense'), step(100 - loyaltyOf('defense'), 62, 78), 'Le corps se sent oublié.');
  }
  const lvl = Math.max(...lines.map(l => l.lvl)), worst = lines.find(l => l.lvl === lvl && l.lvl > 0);
  return { lvl, lines, say: worst ? worst.say : '' };
}
const COUNCIL_LEVELS = ['calme', 'tendue', 'grave'];

// ---------- Les volets : l'option en vigueur, ce qu'on peut changer ----------
const voletParts = key => key.split('.');
const voletDef = key => { const [m, k] = voletParts(key); return m === 'council' ? COUNCIL_MAKER : FOUNDING_CHOICES[m][k]; };
const voletOption = (key, o) => voletDef(key).options[o];
const voletCur = key => { const [m, k] = voletParts(key); return m === 'council' ? councilState().maker : chosenOption(m, k) || FOUNDING_CHOICES[m][k].default; };
// Une loi s'écrit à la fondation de son ministère ; avant, son volet ne se modifie pas
const voletWritten = key => { const [m, k] = voletParts(key); if (m === 'council') return true; const F = (state.foundings || {})[m]; return !!(F && F.done && F.choices); };
const voletLocked = (key, o) => key === 'council.maker' && COUNCIL_RANK[o] < COUNCIL_RANK[councilMinMaker()] ? `La tutelle ne l’accepte plus depuis ${COUNCIL.years[councilMinMaker()]}.` : (key === 'interior.refugies' && gameDate().getUTCFullYear() < 1866) || (key.startsWith('foreign.') && gameDate().getUTCFullYear() < HOUSES.from) ? 'La question ne se pose pas encore.' : key === 'foreign.privileges' && !housesAllowed() ? 'Il n’y a encore aucune maison à favoriser.' : '';
const lawWait = id => { const d = councilState().changed[id]; return d !== undefined && state.day - d < COUNCIL.lawDays ? d + COUNCIL.lawDays : 0; };
const stakeOf = (key, o, seat) => ((COUNCIL_STAKES[key] || {})[o] || {})[seat] || [0];
// Comment une loi se change aujourd'hui : 'ordonnance' (vous seul), 'session' (avis ou vote)
const lawWay = id => { const m = councilState().maker; return m === 'seul' || (m === 'avis' && !COUNCIL.advised.includes(id)) ? 'ordonnance' : 'session'; };
const changesText = ch => Object.entries(ch).map(([k, o]) => voletOption(k, o).name).join(', ');

// ---------- L'opinion d'un siège sur un texte ----------
function councilOpinion(item, seat) {
  const C = state.council, S = councilSituation(seat);
  let interest = 0, why = '', best = 0;
  for (const [key, o] of Object.entries(item.changes)) {
    const cur = item.base && item.base[key] !== undefined ? item.base[key] : voletCur(key);
    if (cur === o) continue;
    const a = stakeOf(key, o, seat), b = stakeOf(key, cur, seat), d = clamp(a[0] - b[0], -COUNCIL.perVolet, COUNCIL.perVolet);
    interest += d;
    // La raison : ce que l'option nouvelle lui fait, ou ce qu'il quitte
    if (Math.abs(a[0]) >= Math.abs(b[0]) && Math.abs(a[0]) > best && a[1] && a[0] * d > 0) { best = Math.abs(a[0]); why = a[1]; }
    else if (Math.abs(b[0]) > best && b[1] && b[0] * d < 0) { best = Math.abs(b[0]); why = (d > 0 ? 'On en sortirait : ' : 'On y perdrait : ') + b[1].charAt(0).toLowerCase() + b[1].slice(1); }
  }
  interest = clamp(interest, -COUNCIL.perLaw, COUNCIL.perLaw);
  const side = item.from === 'seat' ? item.stance || 0 : 1, relation = (C.rel[seat] - 50) / COUNCIL.relDiv * side, move = (item.moves || {})[seat] || 0;
  const v = Math.round(interest * COUNCIL.situation[S.lvl] + relation + move);
  const mark = v >= COUNCIL.sure ? 2 : v >= COUNCIL.lean ? 1 : v > -COUNCIL.lean ? 0 : v > -COUNCIL.sure ? -1 : -2;
  if (!why || Math.abs(relation + move) > Math.abs(interest * COUNCIL.situation[S.lvl])) {
    const r = C.rel[seat], w = move > 0 ? 'Vous lui avez parlé, il vous a entendu.' : side <= 0 ? 'La question ne le touche pas.' : r >= 62 ? 'Peu concerné, mais il vous fait confiance.' : r <= 38 ? 'Il se méfie de tout ce qui vient de vous.' : 'Peu concerné. Il attend vos raisons.';
    why = why && Math.abs(interest) >= COUNCIL.lean ? why : w;
  }
  return { seat, v, interest, lvl: S.lvl, mark, why, spoken: !!(item.spoken || {})[seat] };
}
const COUNCIL_MARKS = { 2: 'Acquis', 1: 'Plutôt pour', 0: 'Hésitant', '-1': 'Plutôt contre', '-2': 'Opposé' };
const councilMajority = () => Math.floor(councilOpen().length / 2) + 1;
function councilTally(item) {
  const L = councilOpen().map(s => councilOpinion(item, s)).sort((a, b) => b.v - a.v), maj = councilMajority();
  const pour = L.filter(o => o.mark > 0).length, contre = L.filter(o => o.mark < 0).length, hes = L.length - pour - contre;
  return { list: L, pour, contre, hes, maj, status: pour >= maj ? 'acquis' : pour + hes < maj ? 'perdu' : 'disputé' };
}

// ---------- Appliquer une loi : les mêmes effets que le choix fondateur ----------
function councilApply(law, changes, how, by) {
  const C = state.council, L = councilLaw(law);
  for (const [key, o] of Object.entries(changes)) {
    if (voletCur(key) === o) continue;
    const [m, k] = voletParts(key), opt = voletOption(key, o);
    if (m === 'council') C.maker = o;
    else {
      const was = voletCur(key); state.foundings[m].choices[k] = o;
      state.fxVersion = (state.fxVersion || 0) + 1;
      if (key === 'finance.base') { state.taxRate = opt.taxRate ?? START.taxRate; state.customsRate = opt.customsRate ?? TRADE_TAX.customs; } // les taux de départ de la nouvelle base
      if (key === 'commerce.derogations') derogLawChanged(was, o);
      if (key === 'economy.doctrine') migrateMixedStaffing(); // en mixte, plus d'effectif fixe
    }
    journalOfficiel(m === 'council' ? 'governor' : m, by, `${L.name} : ${L.volets.find(v => v[0] === key)[1].toLowerCase()}`, `${opt.name} (${how})`);
  }
  C.changed[law] = state.day;
  C.papers = C.papers.filter(p => !(p.law === law && (p.type === 'voeu' || p.type === 'avis'))); // la loi vient de changer : ces demandes n'ont plus d'objet
  addLog(`${L.name} : ${changesText(changes).toLowerCase()}, ${how}. Inscrit au registre.`);
  councilCheckPledges(changes);
}
const councilGovernor = () => (state.people && state.people.governor && state.people.governor.name) || 'Le Gouverneur';
// Ce qui empêche un changement (texte), ou ''
function councilBlocked(law, changes) {
  const L = councilLaw(law), ch = Object.entries(changes || {}).filter(([k, o]) => voletCur(k) !== o);
  if (!ch.length) return 'Choisissez d’abord une option qui n’est pas en vigueur.';
  for (const [k, o] of ch) { if (!voletWritten(k)) return 'Ce volet s’écrira à la fondation de son ministère.'; if (voletLocked(k, o)) return voletLocked(k, o); }
  const w = lawWait(law);
  return w ? `${L.name} a déjà changé : prochaine modification possible le ${shortDate(w)}.` : '';
}
// Ordonnance (vous seul) ou décret (entre deux sessions, quand le conseil vote) : tout de suite, et les opposés s'en souviennent
function councilOrder(law, changes) {
  const C = councilState(), err = councilBlocked(law, changes);
  if (err) return err;
  const decree = lawWay(law) === 'session';
  if (decree && C.next.items.some(i => i.from === 'seat' && i.law === law)) return `${councilLaw(law).name} est déjà sur la table de la session : attendez le vote.`;
  if (decree && C.maker !== 'vote') return `${councilLaw(law).name} doit passer par l’avis du conseil.`;
  changes = Object.fromEntries(Object.entries(changes).filter(([k, o]) => voletCur(k) !== o));
  const item = { from: 'gov', law, changes }, against = councilOpen().filter(s => councilOpinion(item, s).interest <= -COUNCIL.lean), base = Object.fromEntries(Object.keys(changes).map(k => [k, voletCur(k)]));
  councilApply(law, changes, decree ? 'par décret' : 'par ordonnance', councilGovernor());
  for (const s of against) councilRel(s, COUNCIL.rel.decree);
  if (decree) {
    const N = C.next;
    if (N.items.some(i => i.from === 'gov' && i.law === law)) N.items = N.items.filter(i => !(i.from === 'gov' && i.law === law));
    const it = councilItem({ from: 'decree', law, changes, base });
    if (N.stage === 'programme') C.decrees.push(it); else { N.items.push(it); if (N.stage === 'travaux') councilLetters(it); }
  }
  return null;
}

// ---------- Les sujets d'une session ----------
const councilItem = o => ({ id: state.council.no++, moves: {}, spoken: {}, stance: 0, ...o });
const councilItemById = id => councilState().next.items.find(i => i.id === id);
const COUNCIL_FROM = { gov: 'Votre sujet', decree: 'Votre décret, à confirmer', seat: 'Du siège' };
const councilItemFrom = i => i.from === 'seat' ? `Du siège ${COUNCIL_SEATS[i.seat].of}` : COUNCIL_FROM[i.from];
function councilPropose(law, changes) {
  const C = councilState(), N = C.next, err = councilBlocked(law, changes);
  if (err) return err;
  if (lawWay(law) !== 'session') return 'Cette loi se change par ordonnance : pas besoin de session.';
  if (N.stage === 'programme') return `Le programme de la session d’${N.label} est sorti : plus aucun texte ne peut y entrer.`;
  if (N.items.some(i => i.from !== 'gov' && i.law === law)) return `${councilLaw(law).name} est déjà sur la table de cette session.`;
  changes = Object.fromEntries(Object.entries(changes).filter(([k, o]) => voletCur(k) !== o));
  const old = N.items.find(i => i.from === 'gov'); // un seul sujet de l'exécutif : le nouveau texte remplace l'ancien
  if (old) { N.items = N.items.filter(i => i !== old); C.papers = C.papers.filter(p => !(p.type === 'lettre' && p.item === old.id)); }
  const it = councilItem({ from: 'gov', law, changes });
  N.items.unshift(it);
  if (N.stage === 'travaux') councilLetters(it);
  return null;
}
function councilWithdraw(id) {
  const N = councilState().next, it = councilItemById(id);
  if (!it || it.from !== 'gov') return 'Ce texte ne se retire pas.';
  N.items = N.items.filter(i => i !== it);
  state.council.papers = state.council.papers.filter(p => !(p.type === 'lettre' && p.item === id));
  addLog(`Session d’${N.label} : vous retirez votre texte (${councilLaw(it.law).name.toLowerCase()}).`);
  return null;
}
// Ce qu'un siège voudrait changer d'abord : l'option qui lui ferait gagner le plus
function councilWish(seat, skip = {}, avoid = () => false) {
  let best = null;
  for (const L of COUNCIL_LAWS) for (const [key] of L.volets) {
    if (avoid(L.id) || !voletWritten(key)) continue;
    const cur = stakeOf(key, voletCur(key), seat)[0];
    for (const o in voletDef(key).options) {
      if (voletLocked(key, o) || skip[key] === o || o === voletCur(key)) continue;
      const gain = stakeOf(key, o, seat)[0] - cur;
      if (gain >= COUNCIL.wish && (!best || gain > best.gain)) best = { law: L.id, key, o, gain, why: stakeOf(key, o, seat)[1] || '' };
    }
  }
  return best;
}
// Le siège le plus mécontent dépose son texte
function councilAsker() {
  const C = state.council; let best = null;
  for (const s of councilOpen()) {
    const w = councilWish(s);
    if (!w || lawWait(w.law) || state.day - (C.asked[w.key + ':' + w.o] ?? -1e9) < COUNCIL.askDays || C.next.items.some(i => i.law === w.law)) continue;
    const score = 50 - C.rel[s] + 12 * councilSituation(s).lvl + w.gain;
    if (!best || score > best.score) best = { ...w, seat: s, score };
  }
  return best;
}
const councilTone = s => state.council.rel[s] >= 62 ? 'good' : state.council.rel[s] <= 38 ? 'bad' : 'mid';
function councilLetterText(seat, item, op) {
  const T = COUNCIL_TEXTS, S = councilSituation(seat), P = [councilPick('hello:' + councilTone(seat), T.hello[councilTone(seat)])];
  if (S.say) P.push(S.say);
  P.push(`${item.from === 'decree' ? 'Votre décret dit' : item.from === 'gov' ? 'Vous proposez' : `Le siège ${COUNCIL_SEATS[item.seat].of} propose`} : « ${changesText(item.changes)} ». ${op.why}`);
  P.push(op.mark > 0 ? councilPick('pour', T.pour) : op.mark < 0 ? councilPick('contre', T.contre) : councilPick('doute', T.doute));
  const w = op.mark <= 0 ? councilWish(seat, item.changes) : null;
  if (w && !item.changes[w.key]) P.push(councilPick('wish', T.wish).replace('{o}', voletOption(w.key, w.o).name));
  P.push(councilPick('bye', T.bye));
  return P.join(' ');
}
// Les sièges que le texte touche le plus écrivent, une lettre chacun
function councilLetters(item) {
  const C = state.council;
  const L = councilOpen().filter(s => s !== item.seat).map(s => councilOpinion(item, s)).filter(o => Math.abs(o.interest) >= COUNCIL.lean && !C.papers.some(p => p.type === 'lettre' && p.seat === o.seat)).sort((a, b) => Math.abs(b.interest) - Math.abs(a.interest)).slice(0, COUNCIL.letters);
  for (const o of L) councilPaper({ type: 'lettre', seat: o.seat, item: item.id, law: item.law, title: `Lettre du siège ${COUNCIL_SEATS[o.seat].of} : ${councilLaw(item.law).name.toLowerCase()}`, text: councilLetterText(o.seat, item, o) });
}
const councilPaper = p => { const C = state.council; C.papers.push({ id: C.no++, day: state.day, ...p }); };

// ---------- Les démarches : trois par session ----------
// Pourquoi une démarche n'est pas possible (texte), ou ''
function councilStepBlocked(item, seat, kind) {
  const C = state.council, N = C.next;
  if (!item || !C.members[seat]) return 'Choisissez un siège.';
  if (N.stage === 'calme') return `Les travaux s’ouvrent le ${shortDate(N.open)}.`;
  if (N.steps <= 0) return 'Vos trois démarches de cette session sont faites.';
  if (item.from === 'seat' && !item.stance) return 'Dites d’abord si vous soutenez ce texte ou si vous vous y opposez.';
  if (item.seat === seat) return 'C’est son propre texte.';
  if ((item.spoken[seat] || {})[kind]) return 'Déjà fait avec ce siège.';
  const op = councilOpinion(item, seat), side = item.from === 'seat' ? item.stance : 1;
  if (op.v * side <= -COUNCIL.sure) return 'Son intérêt est trop fort : rien ne le fera changer d’avis.';
  if (kind === 'clause') {
    if (item.from !== 'gov') return 'On ne cède un point que sur son propre texte.';
    if (N.stage !== 'travaux') return 'Le programme est sorti : le texte ne change plus.';
    if (Object.keys(item.changes).length < 2) return 'Votre texte ne change qu’un point : rien à céder.';
    if (!councilWorst(item, seat)) return 'Aucun point de votre texte ne lui coûte.';
  }
  if (kind === 'pledge' && !councilPledgeFor(item, seat)) return 'Il ne demande rien que vous puissiez promettre.';
  return '';
}
const councilWorst = (item, seat) => Object.entries(item.changes).map(([k, o]) => [k, stakeOf(k, o, seat)[0] - stakeOf(k, voletCur(k), seat)[0]]).filter(x => x[1] < 0).sort((a, b) => a[1] - b[1])[0];
function councilPledgeFor(item, seat) {
  if (state.council.pledges.some(p => p.seat === seat)) return null;
  const w = councilWish(seat, item.changes, l => l === item.law || lawWait(l) > state.day + COUNCIL.brokenDays / 4); // une loi qui vient ou qui va changer est bloquée un an : pas de promesse intenable
  return w && !item.changes[w.key] ? w : null;
}
function councilStep(id, seat, kind) {
  const C = councilState(), item = councilItemById(id), err = councilStepBlocked(item, seat, kind);
  if (err) return err;
  const side = item.from === 'seat' ? item.stance : 1, S = COUNCIL_SEATS[seat];
  item.spoken[seat] = { ...(item.spoken[seat] || {}), [kind]: true };
  C.next.steps--;
  if (kind === 'audience') { councilRel(seat, COUNCIL.rel.audience); item.moves[seat] = (item.moves[seat] || 0) + COUNCIL.move.audience * side; addLog(`Conseil : audience accordée au siège ${S.of}.`); }
  if (kind === 'clause') { const [k] = councilWorst(item, seat); addLog(`Conseil : vous cédez un point au siège ${S.of} (${voletOption(k, item.changes[k]).name.toLowerCase()}).`); delete item.changes[k]; councilRel(seat, COUNCIL.rel.clause); }
  if (kind === 'pledge') {
    const w = councilPledgeFor(item, seat);
    C.pledges.push({ seat, key: w.key, o: w.o, law: w.law, made: state.day, due: state.day + COUNCIL.pledgeDays });
    item.moves[seat] = (item.moves[seat] || 0) + COUNCIL.move.pledge * side;
    addLog(`Conseil : vous promettez au siège ${S.of} de porter « ${voletOption(w.key, w.o).name} » avant le ${shortDate(state.day + COUNCIL.pledgeDays)}.`);
  }
  C.papers = C.papers.filter(p => !(p.type === 'lettre' && p.seat === seat)); // on lui a parlé : sa lettre a sa réponse
  return null;
}
function councilStance(id, s) {
  const item = councilItemById(id);
  if (!item || item.from !== 'seat') return 'Ce texte est le vôtre.';
  if (item.stance) return 'Votre position est déjà connue.';
  item.stance = s;
  councilRel(item.seat, s > 0 ? COUNCIL.rel.support : COUNCIL.rel.oppose);
  return null;
}
// Une promesse est tenue quand l'option est adoptée, ou portée devant le conseil par vous
function councilCheckPledges(changes) {
  const C = state.council;
  for (const p of C.pledges.slice()) if (changes[p.key] === p.o) {
    C.pledges.splice(C.pledges.indexOf(p), 1); councilRel(p.seat, COUNCIL.rel.kept);
    addLog(`Conseil : promesse tenue envers le siège ${COUNCIL_SEATS[p.seat].of}.`);
  }
}

// ---------- Le calendrier : chaque jour ----------
function councilDay() {
  const C = councilState(), N = C.next, min = councilMinMaker(), d = gameDate();
  if (COUNCIL_RANK[C.maker] < COUNCIL_RANK[min]) {
    C.maker = min;
    journalOfficiel('governor', 'Commission de tutelle', 'Loi organique : qui fait la loi', `${COUNCIL_MAKER.options[min].name} (exigé par la tutelle)`);
    addLog(`La tutelle l’exige : ${COUNCIL_MAKER.options[min].name.toLowerCase()}, à partir de ce jour.`);
    councilPaper({ type: 'regle', law: 'organique', title: `Loi organique : ${COUNCIL_MAKER.options[min].name.toLowerCase()}`, text: `La commission de tutelle change la loi organique. ${COUNCIL_MAKER.options[min].text} Prochaine session : ${N.label}.` });
  }
  if (d.getUTCDate() === 1) {
    councilMembers();
    for (const s of councilOpen()) {
      const r = councilRest(s), frozen = (C.frozen[s] || 0) > state.day;
      if (C.rel[s] > r) C.rel[s] = Math.max(r, C.rel[s] - 1); else if (C.rel[s] < r && !frozen) C.rel[s] = Math.min(r, C.rel[s] + 1);
    }
  }
  for (const p of C.pledges.filter(x => x.due <= state.day)) {
    C.pledges.splice(C.pledges.indexOf(p), 1); councilRel(p.seat, COUNCIL.rel.broken); C.frozen[p.seat] = state.day + COUNCIL.brokenDays;
    addLog(`Conseil : la promesse faite au siège ${COUNCIL_SEATS[p.seat].of} (« ${voletOption(p.key, p.o).name} ») n’a pas été tenue. Il ne l’oubliera pas avant deux ans.`);
  }
  if (N.stage === 'calme' && state.day >= N.open) councilOpenSession();
  if (N.stage === 'travaux' && state.day >= N.prog) councilProgramme();
  if (N.stage === 'programme' && state.day >= N.vote) councilVotes();
}
function councilOpenSession() {
  const C = state.council, N = C.next, ask = councilAsker();
  N.stage = 'travaux';
  if (C.maker === 'seul') { // pas encore de session : le conseil fait un vœu, sans obligation
    for (const p of C.papers.filter(x => x.type === 'voeu')) councilRel(p.seat, COUNCIL.rel.silence); // un vœu resté sans réponse s'efface devant le suivant
    C.papers = C.papers.filter(p => p.type !== 'voeu');
    if (ask) {
      C.asked[ask.key + ':' + ask.o] = state.day;
      councilPaper({ type: 'voeu', seat: ask.seat, law: ask.law, changes: { [ask.key]: ask.o }, title: `${councilLaw(ask.law).name} : vœu du siège ${COUNCIL_SEATS[ask.seat].of}`,
        text: `${councilPick('hello:' + councilTone(ask.seat), COUNCIL_TEXTS.hello[councilTone(ask.seat)])} ${councilSituation(ask.seat).say} Nous demandons de changer un article de la ${lowerFirst(councilLaw(ask.law).name)}. Pour « ${councilLaw(ask.law).volets.find(v => v[0] === ask.key)[1]} », nous voulons « ${voletOption(ask.key, ask.o).name} ». ${ask.why} Rien ne vous y oblige : la loi, pour l’instant, c’est vous.`.replace(/ {2,}/g, ' ') });
    }
    return;
  }
  for (const it of C.decrees.splice(0)) N.items.push(it);
  const again = ask && !N.items.some(i => i.law === ask.law) ? ask : null;
  if (again) { C.asked[again.key + ':' + again.o] = state.day; N.items.push(councilItem({ from: 'seat', seat: again.seat, law: again.law, changes: { [again.key]: again.o } })); }
  for (const it of N.items) councilLetters(it);
  addLog(`Conseil : les travaux de la session d’${N.label} s’ouvrent${N.items.length ? `, ${fmtP(N.items.length)} sujet${N.items.length > 1 ? 's' : ''} sur la table` : ', sans sujet pour l’instant'}.`);
}
function councilProgramme() {
  const C = state.council, N = C.next;
  N.stage = 'programme';
  for (const it of N.items.filter(i => !Object.keys(i.changes).length)) N.items.splice(N.items.indexOf(it), 1);
  if (!N.items.length) return;
  const rows = N.items.map(it => ({ id: it.id, name: `${councilLaw(it.law).name} : ${changesText(it.changes).toLowerCase()}`, from: councilItemFrom(it), status: councilTally(it).status }));
  councilPaper({ type: 'programme', law: N.items[0].law, rows, title: `Programme de la session d’${N.label}`, text: `Le conseil se réunit le ${shortDate(N.vote)}. Les textes ne changent plus. ${rows.some(r => r.status === 'disputé') ? 'Rien n’est joué pour les sujets disputés : il reste trois semaines pour parler aux hésitants.' : 'Aucun sujet n’est disputé : les votes sont connus d’avance.'}` });
  addLog(`Conseil : le programme de la session d’${N.label} est sorti.`);
  const mine = N.items.find(i => i.from !== 'seat' && councilTally(i).status === 'disputé');
  if (mine && N.steps > 0 && typeof paraStopOn === 'function') paraStopOn('cou:' + C.papers[C.papers.length - 1].id, 'Votre texte est disputé : la partie s’arrête, il reste trois semaines pour convaincre.');
}
// Le vote : un hésitant à qui on a parlé se prononce selon son penchant, sinon il s'abstient
function councilVotes() {
  const C = state.council, N = C.next, rows = [];
  for (const p of C.papers.filter(x => x.type === 'lettre')) councilRel(p.seat, COUNCIL.rel.silence); // lettres sans réponse
  C.papers = C.papers.filter(p => p.type === 'regle'); // un avis sans décision s'éteint à la session suivante, le compte rendu remplace le précédent
  for (const it of N.items.filter(i => Object.keys(i.changes).length)) {
    const T = councilTally(it), say = o => o.mark > 0 ? 1 : o.mark < 0 ? -1 : o.spoken && o.v ? Math.sign(o.v) : 0;
    const votes = Object.fromEntries(T.list.map(o => [o.seat, say(o)])), pour = T.list.filter(o => say(o) > 0).length, contre = T.list.filter(o => say(o) < 0).length, ok = pour >= T.maj;
    const L = councilLaw(it.law), count = `${fmtP(pour)} pour, ${fmtP(contre)} contre, ${fmtP(T.list.length - pour - contre)} abstention${T.list.length - pour - contre > 1 ? 's' : ''}`;
    let result;
    if (it.from === 'gov') councilCheckPledges(it.changes); // porter le texte suffit à tenir une promesse
    if (C.maker === 'vote' || it.from === 'decree') {
      if (it.from === 'decree') {
        result = ok ? 'décret confirmé' : 'décret tombé';
        if (!ok) councilApply(it.law, it.base, 'le conseil refuse le décret', 'Conseil local');
        else journalOfficiel(voletParts(Object.keys(it.changes)[0])[0].replace('council', 'governor'), 'Conseil local', L.name, `Décret confirmé (${count})`);
      } else { result = ok ? 'adopté' : 'rejeté'; if (ok) councilApply(it.law, it.changes, `votée, ${count}`, 'Conseil local'); }
    } else {
      result = ok ? 'avis favorable' : 'avis défavorable';
      if (it.from === 'gov' && ok) councilApply(it.law, it.changes, `après avis, ${count}`, councilGovernor());
      else councilPaper({ type: 'avis', law: it.law, changes: it.changes, seat: it.seat, ok, against: T.list.filter(o => say(o) < 0).map(o => o.seat), title: `Avis du conseil : ${L.name.toLowerCase()}`,
        text: `Le conseil rend un ${result} sur ${it.from === 'gov' ? 'votre texte' : `le texte du siège ${COUNCIL_SEATS[it.seat].of}`} : « ${changesText(it.changes)} » (${count}). La décision vous revient.` });
    }
    rows.push({ name: `${L.name} : ${changesText(it.changes).toLowerCase()}`, from: councilItemFrom(it), status: result, count });
    C.votes.unshift({ day: state.day, session: N.label, law: it.law, name: changesText(it.changes), from: it.from, seat: it.seat || null, votes, pour, contre, maj: T.maj, result });
  }
  C.votes = C.votes.slice(0, 60);
  if (rows.length) {
    councilPaper({ type: 'votes', law: N.items[0].law, rows, title: `Session d’${N.label} : les votes`, text: `Le conseil s’est réuni le ${shortDate(state.day)}. ${fmtP(rows.length)} texte${rows.length > 1 ? 's étaient' : ' était'} sur la table.` });
    addLog(`Conseil, session d’${N.label} : ${rows.map(r => `${r.name}, ${r.status}`).join(' ; ')}.`);
  } else if (C.maker !== 'seul') addLog(`Conseil, session d’${N.label} : aucun texte, le conseil se sépare.`);
  C.next = councilNextSession(state.day);
}

// ---------- Les pièces du conseil au parapheur ----------
const COUNCIL_READ = ['programme', 'votes', 'regle'];
function councilPaperDo(id, what) {
  const C = councilState(), p = C.papers.find(x => x.id === id);
  if (!p) return 'Cette pièce n’est plus là.';
  let err = null;
  if (p.type === 'voeu') {
    if (what === 'oui') { err = councilOrder(p.law, p.changes); if (err) return err; councilRel(p.seat, COUNCIL.rel.support); } else councilRel(p.seat, COUNCIL.rel.silence);
  } else if (p.type === 'avis') {
    if (what === 'oui') {
      const e = councilBlocked(p.law, p.changes); if (e) return e;
      councilApply(p.law, p.changes, p.ok ? 'après avis favorable' : 'malgré l’avis du conseil', councilGovernor());
      if (!p.ok) for (const s of p.against) councilRel(s, COUNCIL.rel.ignored);
    } else if (p.ok && p.seat) councilRel(p.seat, COUNCIL.rel.ignored);
  }
  C.papers = C.papers.filter(x => x !== p);
  return null;
}
