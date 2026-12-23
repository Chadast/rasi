'use strict';
// Rasi – l'école, partie 1 (22 décembre 2026), sans le niveau A : école primaire (7 à 12 ans), lycée (13 à 16 ans, qui forme les Q), établissement
// spécialisé (un Q en sort T au bout de trois ans), formation à l'extérieur (un T en revient D). Elle remplace la formation des N en Q en six mois.
// Une classe de 20 par âge, un professeur par classe, un directeur par école ; une classe n'ouvre que s'il y a des élèves. Valeurs : SCHOOL
// (data_institutions_publiques.js). Les élèves sont comptés par groupe et par âge, parmi ses enfants (kidsOf, sim_population.js).

// in : élèves par groupe et par âge (0 à 17) ; done : ceux qui ont fini le primaire et ne sont pas au lycée, par âge ; read : adultes passés par le primaire ;
// tech : les Q en formation de T ; abroad : les T à l'étranger ; wanted : départs voulus par an vers l'établissement spécialisé ; made : promotions ; people : la liste des T et des D
const schoolState = () => state.school || (state.school = { in: {}, done: {}, read: {}, tech: [], abroad: [], wanted: SCHOOL.wanted, made: { Q: 0, T: 0, D: 0, lost: 0 }, years: [], people: [], no: 1, share: 0, seat: 0, reach: 0 });
const schoolsOf = type => state.offices.filter(o => o.type === type);
const schoolFounded = () => !!((state.foundings || {}).school || {}).done;
const schoolLaw = k => chosenOption('school', k);
const schoolRow = (S, k, g) => (S[k][g] = S[k][g] || new Array(AGES).fill(0));
const kidsAged = a => DEMOGRAPHY.groups.reduce((t, k) => t + (kidsOf(state.groups[k])[a] || 0), 0);
const kidsPrimary = () => { let n = 0; for (let a = SCHOOL.primary.from; a <= SCHOOL.primary.to; a++) n += kidsAged(a); return n; };
const pupilsAged = (a, key = 'in') => { const S = state.school; return S ? DEMOGRAPHY.groups.reduce((t, k) => t + ((S[key][k] || [])[a] || 0), 0) : 0; };
const pupilsIn = L => { let n = 0; for (let a = L.from; a <= L.to; a++) n += pupilsAged(a); return n; };
const techCount = () => state.school ? state.school.tech.length : 0;
// La bourse par mois : 60 % du salaire du palier visé (Q au lycée, T à l'établissement spécialisé, D à l'étranger)
const studyGrant = q => WAGES[q] * SCHOOL.grant;
const schoolAway = () => techCount() + (state.school ? state.school.abroad.length : 0); // ni actifs ni à charge (groupPop : g.trainees)

// ---------- Les classes : combien s'ouvrent, avec qui, à quel prix ----------
// Le personnel d'un bureau : fixe, sauf pour une école, où il suit les classes ouvertes
function officeStaff(o) {
  if (o.type === 'statistics') return { T: (o.hired || {}).T || 0, Q: (o.hired || {}).Q || 0 }; // ceux qu'il a trouvés (sim_institut.js)
  const L = SCHOOL.level[o.type]; if (!L) return (OFFICE_TYPES[o.type] || {}).staff || {};
  if (L.profs) return { [L.prof]: o.hired || 0 };
  const s = { [L.head]: 1 }; s[L.prof] = (s[L.prof] || 0) + (o.classes || 0); return s;
}
const officeOpex = o => { const L = SCHOOL.level[o.type]; if (o.type === 'statistics') return Object.entries(officeStaff(o)).reduce((t, [q, n]) => t + n * WAGES[q], 0); if (!L) return OFFICE_TYPES[o.type].opexMonth; return Object.entries(officeStaff(o)).reduce((t, [q, n]) => t + n * WAGES[q], 0) + (o.classes || 0) * L.gear; };
// Ce que valent les classes : des professeurs en poste et payés ; sans directeur, une école tourne à moitié
const schoolWork = L => { const F = (state.labor || {}).fill || {}; return funded('school') * Math.min(1, F[L.prof] ?? 1) * (0.5 + 0.5 * Math.min(1, F[L.head] ?? 1)) * graftKeep('school'); };
// La part des familles qui envoient leurs enfants : la loi (obligation, qui paie), et le travail des enfants s'il est interdit
const schoolWill = () => { const L = SCHOOL.will; return Math.min(L.max, L[schoolLaw('obligation')] * (schoolLaw('payeur') === 'familles' ? L.fees : 1) * (chosenOption('economy', 'duree') === 'dix' ? L.noWork : 1)); };
// Les enfants à portée de chaque école : ceux de sa case, puis des cases voisines ; un enfant n'est compté qu'une fois
function schoolCatch() {
  const all = totalPopulation(), P = schoolsOf('primarySchool'), out = new Map(P.map(o => [o, 0])), rate = all > 0 ? kidsPrimary() / all : 0, S = SCHOOL.primary, room = SCHOOL.size * (S.to - S.from + 1) / Math.max(0.05, schoolWill()); let near = 0;
  if (!P.length) return { out, near };
  for (const { c, L } of state.cells.filter(c => c.pop > 0).map(c => ({ c, L: P.map(o => ({ o, r: officeReach(S.fullKm, S.zeroKm, o, c, ROAD.coverageKm) })).filter(x => x.r > 0).sort((a, b) => b.r - a.r) })).filter(x => x.L.length).sort((a, b) => b.L[0].r - a.L[0].r)) {
    let left = c.pop * rate * L[0].r; near += left;
    for (const x of L) { const k = Math.min(left, Math.max(0, room - out.get(x.o))); out.set(x.o, out.get(x.o) + k); left -= k; if (left < 1e-9) break; }
  }
  return { out, near };
}
// Chaque mois, et quand une école ouvre : les places, les entrées, les classes ouvertes
function schoolFill() {
  if (!state.school && !state.offices.some(o => SCHOOL.level[o.type])) return;
  const S = schoolState(), P = SCHOOL.primary, H = SCHOOL.lycee, G = DEMOGRAPHY.groups, schools = schoolsOf('primarySchool'), lycees = schoolsOf('lycee'), { out, near } = schoolCatch(), kids = kidsPrimary(), will = schoolWill();
  const cap = {}, per = new Map(schools.map(o => [o, {}])), w = schoolWork(P);
  for (let a = P.from; a <= P.to; a++) { cap[a] = 0; const part = kids > 0 ? kidsAged(a) / kids : 0; for (const o of schools) { const n = Math.min(SCHOOL.size, out.get(o) * will * part) * w; per.get(o)[a] = n; cap[a] += n; } }
  for (let a = P.from; a <= P.to; a++) {
    const have = pupilsAged(a), room = Math.floor(cap[a] + 1e-6), all = kidsAged(a);
    for (const k of G) {
      const r = schoolRow(S, 'in', k), K = kidsOf(state.groups[k])[a] || 0;
      // On entre à 7, 8 ou 9 ans ; ensuite on reste, tant que la classe a sa place
      const want = a <= P.lastEntry ? Math.floor(room * (all > 0 ? K / all : 0) + 0.5) : have > room ? Math.floor(r[a] * room / Math.max(1, have)) : r[a];
      r[a] = Math.max(0, Math.min(K, want));
    }
  }
  // Le lycée : ceux qui viennent de finir le primaire, une part d'entre eux, dans la limite des classes
  const lw = schoolWork(H), room = Math.floor(lycees.length * SCHOOL.size * lw + 1e-6), first = H.from;
  for (let a = first; a <= H.to; a++) for (const k of G) {
    const r = schoolRow(S, 'in', k), d = schoolRow(S, 'done', k), K = kidsOf(state.groups[k])[a] || 0;
    if (a === first && lycees.length) { const go = Math.max(0, Math.min(d[a], Math.round((d[a] + r[a]) * SCHOOL.toLycee[schoolLaw('programme')]) - r[a], room - pupilsAged(a))); r[a] += go; d[a] -= go; }
    const n = pupilsAged(a); if (n > room) { const cut = Math.min(r[a], Math.ceil((n - room) * r[a] / n)); r[a] -= cut; d[a] += cut; }
    r[a] = Math.min(r[a], K); d[a] = Math.max(0, Math.min(d[a], K - r[a]));
  }
  for (const o of schools) { o.pupils = 0; o.classes = 0; for (let a = P.from; a <= P.to; a++) { const n = cap[a] > 0 ? pupilsAged(a) * per.get(o)[a] / cap[a] : 0; o.pupils += n; if (n >= SCHOOL.minClass) o.classes++; } }
  lycees.forEach((o, i) => { o.pupils = 0; o.classes = 0; for (let a = H.from; a <= H.to; a++) { const n = clamp(pupilsAged(a) - i * SCHOOL.size, 0, SCHOOL.size); o.pupils += n; if (n >= 1) o.classes++; } });
  for (const o of schoolsOf('techSchool')) { o.pupils = S.tech.length; o.classes = new Set(S.tech.map(b => Math.floor((state.day - b.start) / 365.25))).size; }
  S.near = near; S.share = kids > 0 ? pupilsIn(P) / kids : 0; S.seat = schools.length * SCHOOL.size * (P.to - P.from + 1);
}
// Au 1er janvier, après le vieillissement des enfants (ageChildren) : chacun passe dans la classe suivante, les promotions sortent
function schoolYear() {
  const S = state.school; if (!S) return;
  const H = SCHOOL.lycee, P = SCHOOL.primary; let q = 0, fin = 0;
  for (const k of DEMOGRAPHY.groups) {
    const g = state.groups[k], r = schoolRow(S, 'in', k), d = schoolRow(S, 'done', k), kids = kidsOf(g), grads = Math.min(r[H.to], kids[H.to + 1] || 0), out = r[P.to];
    // Le lycéen de 17 ans est qualifié : il entre dans la vie active un an avant les autres
    if (grads > 0) { kids[H.to + 1] -= grads; g.dependents -= grads; g.actives.Q = (g.actives.Q || 0) + grads; q += grads; }
    S.read[k] = (S.read[k] || 0) + d[AGES - 1];
    for (let a = AGES - 1; a > H.from; a--) { d[a] = d[a - 1]; r[a] = a <= H.to ? r[a - 1] : 0; }
    r[H.from] = 0; d[H.from] = out; fin += out;
    for (let a = P.to; a > P.from; a--) r[a] = r[a - 1];
    r[P.from] = 0;
  }
  S.made.Q += q; S.years = [{ year: gameDate().getUTCFullYear() - 1, primary: fin, Q: q, T: S.yearT || 0, D: S.yearD || 0 }, ...S.years].slice(0, 10); S.yearT = S.yearD = 0;
  if (fin || q) addLog(`École : ${fmtP(fin)} enfant${fin > 1 ? 's' : ''} ${fin > 1 ? 'finissent' : 'finit'} le primaire${q ? `, ${fmtP(q)} lycéen${q > 1 ? 's' : ''} ${q > 1 ? 'deviennent' : 'devient'} ouvrier${q > 1 ? 's' : ''} qualifié${q > 1 ? 's' : ''} (Q)` : ''}.`);
}

// ---------- L'établissement spécialisé (Q → T) et l'étranger (T → D) ----------
// Les Q sans poste d'abord, puis des Q qui laissent le leur ; jamais les contractuels, de passage
const techStarted = () => state.school ? state.school.tech.filter(b => state.day - b.start < 365).length : 0;
// Il embauche les diplômés sans poste, le directeur d'abord : il ne prend personne aux ministères ni aux tribunaux
const techFull = SCHOOL.tech.profs + 1;
const techTeachers = () => schoolsOf('techSchool').reduce((t, o) => t + Math.max(0, (o.hired || 0) - 1), 0);
const techMissing = () => schoolsOf('techSchool').reduce((t, o) => t + techFull - (o.hired || 0), 0);
function techHire() {
  const L = schoolsOf('techSchool'); let free = Math.floor(laborPool('D') - ((state.labor && state.labor.total.D) || 0) + L.reduce((t, o) => t + (o.counted || 0), 0) + 1e-6);
  for (const o of L) { o.hired = clamp(free, 0, techFull); free -= o.hired; o.counted = o.hired; }
}
function techEnroll() {
  const S = state.school; if (!S || !schoolsOf('techSchool').length) return;
  const room = Math.floor(SCHOOL.size * techTeachers() / SCHOOL.tech.profs * funded('school') * graftKeep('school') + 1e-6), pool = laborPool('Q'), free = Math.max(0, Math.floor(pool - ((state.labor && state.labor.total.Q) || 0) - (state.facilityWorkers.Q || 0) - corpsAtWork('Q') + 1e-6));
  let n = Math.min(Math.min(S.wanted, room) - techStarted(), free + (adminVacant('T') >= 1 ? Math.floor(pool * SCHOOL.tech.fromPosts / 12) : 0)), go = 0; // un peu chaque mois : l'administration a le temps de les remplacer
  for (; n >= 1; n--) {
    const k = DEMOGRAPHY.groups.slice().sort((a, b) => (state.groups[b].actives.Q || 0) - (state.groups[a].actives.Q || 0))[0], g = state.groups[k];
    if (!(g.actives.Q >= 1)) break;
    g.actives.Q -= 1; g.trainees = (g.trainees || 0) + 1; S.tech.push({ group: k, start: state.day, end: state.day + Math.round(SCHOOL.tech.years * 365.25) }); go++;
  }
  if (go) addLog(`Établissement spécialisé : ${fmtP(go)} ouvrier${go > 1 ? 's' : ''} qualifié${go > 1 ? 's' : ''} (Q) ${go > 1 ? 'entrent' : 'entre'} pour ${fmt(SCHOOL.tech.years)} ans d’études.`);
}
function techWeek() {
  const S = state.school; if (!S || !(S.tech.length || S.abroad.length)) return;
  let ok = 0, ko = 0; const pass = SCHOOL.pass[schoolLaw('programme')] ?? SCHOOL.pass.lire;
  for (const b of S.tech.filter(b => b.end <= state.day)) {
    const g = state.groups[b.group], T = makeRng(state.seed * 911 + S.no++ * 37)() < pass; g.trainees = Math.max(0, (g.trainees || 0) - 1);
    g.actives[T ? 'T' : 'Q'] = (g.actives[T ? 'T' : 'Q'] || 0) + 1; if (T) { ok++; schoolPerson('T', b.group, 'formé à Rasi'); } else ko++;
  }
  S.tech = S.tech.filter(b => b.end > state.day);
  if (ok || ko) { S.made.T += ok; S.yearT = (S.yearT || 0) + ok; addLog(`Établissement spécialisé : ${fmtP(ok)} technicien${ok > 1 ? 's' : ''} (T) de plus${ko ? `, ${fmtP(ko)} échec${ko > 1 ? 's' : ''}` : ''}.`); }
  // La bourse d'un T à l'étranger se dépense là-bas
  for (const b of S.abroad) {
    abroadPay(studyGrant('D') / WEEKS_PER_MONTH);
    if (b.paid && b.paid < SCHOOL.abroad.years && state.day >= b.start + b.paid * 365.25) { b.paid++; abroadPay(abroadYear(b.c)); } // b.paid : années d'études déjà payées ; absent pour ceux partis avant la version 20261402
  }
  for (const b of S.abroad.filter(b => b.end <= state.day)) {
    const g = state.groups[b.group], r = makeRng(state.seed * 1213 + S.no++ * 41)(), stay = r < (relationOf(b.c) < SCHOOL.abroad.cold ? SCHOOL.abroad.stayCold : SCHOOL.abroad.stay); g.trainees = Math.max(0, (g.trainees || 0) - 1);
    if (stay) { S.made.lost++; S.people = S.people.filter(p => p.id !== b.id); removePeople(1); addLog(`${b.name} ne rentre pas : ${MARKETS[b.c].name} l’a gardé.`); pushEvent('abroad', 2, `${b.name}, parti se former à nos frais, est resté à ${MARKETS[b.c].name}.`, goTo('school', 'Écoles', 'Techniciens et diplômés')); continue; }
    if (b.paid) { abroadPay(SCHOOL.abroad.trip[b.c]); changeRelation(b.c, SCHOOL.abroad.relBack); } // le billet du retour
    g.actives.D = (g.actives.D || 0) + 1; S.made.D++; S.yearD = (S.yearD || 0) + 1; const p = S.people.find(p => p.id === b.id); if (p) { p.q = 'D'; p.from = `formé à ${MARKETS[b.c].name}`; p.since = state.day; delete p.away; }
    addLog(`${b.name} rentre de ${MARKETS[b.c].name}, diplômé (D).`); updateLabor();
  }
  S.abroad = S.abroad.filter(b => b.end > state.day);
}
const abroadPay = v => { state.pendingForeign = (state.pendingForeign || 0) + v; extOut('foreign', v); };
const abroadYear = c => SCHOOL.abroad.fee[c] * 12;
const abroadStart = c => SCHOOL.abroad.trip[c] + abroadYear(c);                                                   // payé le jour du départ : l'aller et la première année
const abroadTotal = c => { const A = SCHOOL.abroad; return 2 * A.trip[c] + A.years * (abroadYear(c) + 12 * studyGrant('D')); }; // un diplômé, du départ au retour, au salaire d'aujourd'hui
const abroadLeft = () => { const y = dateOf(state.day).getUTCFullYear(); return SCHOOL.abroad.perYear - schoolState().abroad.filter(b => dateOf(b.start).getUTCFullYear() === y).length; }; // départs encore possibles cette année
const abroadBlocked = c => { const A = SCHOOL.abroad; return !schoolFounded() ? 'Il faut d’abord un ministère de l’Instruction publique, donc une école.' : abroadLeft() <= 0 ? `Déjà ${fmtP(A.perYear)} départs cette année ; les suivants à partir de janvier.` : relationOf(c) < A.relMin ? `Relation trop froide : ${fmtP(relationOf(c))} sur 100, il en faut ${A.relMin}.` : !DEMOGRAPHY.groups.some(k => state.groups[k].actives.T >= 1) ? 'Aucun technicien à envoyer.' : ''; };
function abroadSend(c) {
  const e = abroadBlocked(c); if (e) return e;
  if (abroadStart(c) + studyGrant('D') + (state.pendingForeign || 0) > spendable()) return NO_MONEY;
  schoolPeople(); const S = schoolState(), away = new Set(S.abroad.map(b => b.id)), p = S.people.filter(p => p.q === 'T' && !away.has(p.id) && state.groups[p.group].actives.T >= 1).sort((a, b) => b.since - a.since)[0]; if (!p) return 'Aucun technicien à envoyer.';
  const g = state.groups[p.group]; g.actives.T -= 1; g.trainees = (g.trainees || 0) + 1; p.away = c;
  S.abroad.push({ id: p.id, name: p.name, group: p.group, c, start: state.day, end: state.day + Math.round(SCHOOL.abroad.years * 365.25), paid: 1 }); updateLabor();
  abroadPay(abroadStart(c)); changeRelation(c, SCHOOL.abroad.relGo);
  addLog(`${p.name}, technicien, part étudier à ${MARKETS[c].name} pour ${fmt(SCHOOL.abroad.years)} ans. Son poste reste vide.`);
  return null;
}
// ---------- La liste des T et des D : des noms, tenus à jour avec les actifs de chaque groupe ----------
function schoolPerson(q, group, from) {
  const S = schoolState(), r = makeRng(state.seed * 4241 + S.no * 97), N = LEADERS.names[ETHNICITIES[group]], pick = a => a[Math.floor(r() * a.length)];
  const p = { id: S.no++, name: `${pick(N.first)} ${pick(N.last)}`, q, group, from, since: state.day }; S.people.push(p); return p;
}
function schoolPeople() {
  const S = schoolState();
  for (const k in state.groups) for (const q of ['T', 'D']) {
    const n = Math.round(state.groups[k].actives[q] || 0), L = S.people.filter(p => p.group === k && p.q === q && !p.away);
    for (let i = L.length; i < n; i++) schoolPerson(q, k, k === 'founders' ? 'fondateur' : k === 'contract' ? 'sous contrat' : 'arrivé formé');
    if (L.length > n) { const gone = new Set(L.slice(n).map(p => p.id)); S.people = S.people.filter(p => !gone.has(p.id)); }
  }
}

// ---------- Chaque mois ----------
function schoolMonth() {
  if (!state.school && !state.offices.some(o => SCHOOL.level[o.type])) return;
  const S = schoolState(); updateLabor(); techHire(); updateLabor(); schoolFill(); techEnroll(); schoolPeople(); schoolFill(); updateLabor();
  // Le district paie ses écoles primaires, si la loi le dit, avec ce qu'il a en caisse ; le reste est à l'État
  S.paid = 0;
  if (schoolFounded() && schoolLaw('payeur') === 'district') for (const o of schoolsOf('primarySchool')) {
    const d = districtOf(cellAt(o.x, o.y)); if (!d) continue;
    const v = Math.min(officeOpex(o) * funded('school'), Math.max(0, d.cash || 0)); if (!(v > 0)) continue;
    ensureDistrictFinance(d); d.cash -= v; districtBook(d, 'school', -v); flow('stateSales', v); S.paid += v;
  }
}
// Ce que les familles versent, si la loi leur laisse la note (groupIncomes, avec l'impôt)
const schoolFeesWeek = () => state.school && schoolFounded() && schoolLaw('payeur') === 'familles' ? pupilsIn(SCHOOL.primary) * SCHOOL.fee / WEEKS_PER_MONTH : 0;
// Un enfant à l'école ne vole pas pour manger : moins de crimes, à hauteur des enfants scolarisés (justiceMonth)
const schoolCalm = () => state.school ? 1 - SCHOOL.crimeCut * Math.min(1, state.school.share || 0) : 1;

// ---------- Où l'on bâtit ----------
function schoolSiteError(type, c) {
  const S = SCHOOL;
  if (type === 'primarySchool') return (c.pop || 0) < S.minPop ? `Il faut une case habitée (${fmtP(S.minPop)} habitants au moins).` : '';
  if (!schoolsOf('primarySchool').length) return 'Il faut d’abord une école primaire.';
  if (type === 'lycee') return urbanCell(c) || districtSeat(c) || isCapital(c) ? '' : 'Un lycée se bâtit dans une ville ou à la capitale d’un district.';
  return isCapital(c) || urbanCell(c) ? '' : 'L’établissement spécialisé se bâtit en ville.';
}

// ---------- Les pièces du parapheur ----------
PARA_SUBJECTS.school = 'École';
const schoolFar = () => Math.max(0, kidsPrimary() - (state.school ? state.school.near || 0 : 0));
const schoolTowns = () => state.cells.filter(c => urbanCell(c) || districtSeat(c) || isCapital(c)).sort((a, b) => (b.pop || 0) - (a.pop || 0));
const schoolSpots = () => { const P = schoolsOf('primarySchool'); return state.cells.filter(c => isLandCell(c) && (c.pop || 0) >= SCHOOL.minPop).map(c => ({ c, v: c.pop * (1 - Math.max(0, ...P.map(o => officeReach(SCHOOL.primary.fullKm, SCHOOL.primary.zeroKm, o, c, ROAD.coverageKm)))) + c.pop * 0.1 })).sort((a, b) => b.v - a.v).map(x => x.c); };
const primaryCost = () => 6 * WAGES[SCHOOL.primary.prof] + WAGES.T + 6 * SCHOOL.primary.gear;
Object.assign(AFFAIRS, {
  schoolFirst: {
    subject: 'school', ministry: () => schoolFounded() ? 'school' : 'interior', sort: () => 'pros',
    check() {
      if (officeAhead('primarySchool')) return []; const n = kidsPrimary(), P = schoolsOf('primarySchool'), full = P.length && schoolState().near * schoolWill() > schoolState().seat * 1.15, far = schoolFar();
      return n >= SCHOOL.askKids && (!P.length ? gameDate().getUTCFullYear() >= SCHOOL.askFrom : full || far > n * 0.35 && far >= SCHOOL.askKids) ? [{ prio: 47, v: Math.round((state.school ? state.school.share : 0) * 100), d: { n: fmtP(n), f: fmtP(far), s: fmtP(pupilsIn(SCHOOL.primary)), none: !P.length } }] : [];
    },
    title: a => a.d.none ? 'Une première école' : 'Des enfants sans école',
    openOf: (a, i) => (a.d.none ? AFFAIRS.schoolFirst.open : ['{s} enfants vont en classe, sur {n} qui en ont l’âge.', '{f} enfants vivent trop loin de l’école pour y aller à pied.', 'le maître refuse du monde. {n} enfants ont l’âge d’apprendre, {s} apprennent.'])[i],
    open: ['{n} enfants ont entre 7 et 12 ans. Pas un ne sait écrire son nom.', 'nous faisons venir de loin chaque homme qui sait lire un plan. {n} enfants du pays pourraient l’apprendre.', 'mes agents signent pour les parents, et bientôt pour les fils. {n} enfants ont l’âge de l’école.'],
    cause: a => a.d.none ? 'L’école primaire ne forme aucun ouvrier à elle seule : elle ouvre le lycée, qui fera nos qualifiés dans huit à dix ans. D’ici là, elle éloigne les enfants des mauvais coups.' : `Une école a une classe de ${SCHOOL.size} par âge, et on y vient à pied, de ${fmt(SCHOOL.primary.zeroKm)} km au plus.`,
    after: () => [['Dans dix ans', 'nos qualifiés viendront toujours d’ailleurs, au prix des autres']],
    options(a) {
      const free = Math.floor(laborPool('T') - ((state.labor && state.labor.total.T) || 0) + 1e-6);
      return [affBuild('primarySchool', 1, { near: schoolSpots(), on: true, text: `${fmtP(SCHOOL.size * 6)} places, ${fmt(primaryCost())} par mois quand les six classes sont pleines. ${free >= 1 ? 'Un technicien (T) libre peut la diriger.' : 'Il y faut un directeur technicien (T), et aucun n’est libre.'}${a.d.none ? ' Elle fonde le ministère de l’Instruction publique et ouvre la loi sur l’école.' : ''}` }),
        schoolFounded() && schoolLaw('payeur') === 'familles' && !a.d.none && lawLever('ecole', { 'school.payeur': 'etat' }, 'L’école payée par l’État', 'Plus de familles enverront leurs enfants. La note passe au Trésor.', false)];
    },
  },
  schoolLycee: {
    subject: 'school', ministry: 'school', sort: () => 'pros',
    check() { const S = state.school; if (!S || !schoolFounded() || officeAhead('lycee')) return []; const n = pupilsAged(11) + pupilsAged(12) + pupilsAged(13, 'done'), L = schoolsOf('lycee').length; return n >= 10 && (!L || pupilsAged(SCHOOL.lycee.from) >= L * SCHOOL.size && n > L * SCHOOL.size * 4) ? [{ prio: 49, v: n, d: { n: fmtP(n) } }] : []; },
    title: () => schoolsOf('lycee').length ? 'Le lycée est plein' : 'Et après le primaire ?',
    open: ['{n} enfants ont fini le primaire, ou vont le finir. Rien ne les attend.', 'mes meilleurs élèves demandent ce qu’il y a après. {n} vont sortir, et je n’ai pas de réponse.', 'nous leur avons appris à lire. {n} d’entre eux pourraient apprendre un métier.'],
    cause: () => `Le lycée prend les enfants à ${SCHOOL.lycee.from} ans et rend des ouvriers qualifiés (Q) à ${SCHOOL.lycee.to + 1}. C’est la seule manière d’en former ici.`,
    after: () => [['Dès janvier', 'ils quittent l’école pour les champs, et deviennent manœuvres']],
    options: () => [affBuild('lycee', 1, { near: schoolTowns(), on: true, text: `Une classe de ${SCHOOL.size} par âge. Chaque classe demande un professeur technicien (T), et le lycée un directeur T. Chaque lycéen reçoit une bourse de ${fmt(studyGrant('Q'))} par mois.` }),
      schoolLaw('programme') !== 'metier' && lawLever('ecole', { 'school.programme': 'metier' }, 'Apprendre aussi un métier', 'Deux fois plus d’enfants continueront au lycée.', false)],
  },
  schoolTech: {
    subject: 'school', ministry: 'school', with: 'economy', sort: () => 'pros',
    check() { if (!schoolFounded() || officeAhead('techSchool') || schoolsOf('techSchool').length) return []; const n = Math.round(adminVacant('T')); return n >= 1 ? [{ prio: 53, v: n, d: { n: fmtP(n), un: n < 2 } }] : []; },
    title: () => 'Former nos techniciens',
    openOf: (a, i) => (a.d.un ? ['il nous manque un technicien, et chaque projet en demande un.', 'un poste de technicien reste vide depuis des mois.', 'nous cherchons un technicien à l’étranger. Il coûtera cher, et il viendra tard.'] : AFFAIRS.schoolTech.open)[i],
    open: ['{n} postes de technicien sont vides.', 'dispensaires, tribunaux, écoles : tous réclament un technicien. Il en manque {n}.', 'nous cherchons {n} techniciens à l’étranger. Ils coûteront cher, et ils viendront tard.'],
    cause: () => `Un ouvrier qualifié (Q) devient technicien (T) en ${fmt(SCHOOL.tech.years)} ans d’études. Des adultes peuvent commencer tout de suite.`,
    after: () => [['Chaque année', 'des services qui tournent à moitié, faute d’un homme']],
    options: () => [affBuild('techSchool', 1, { near: schoolTowns(), on: true, text: `${SCHOOL.size} élèves par an quand ses ${SCHOOL.tech.profs} professeurs et son directeur sont là. Il n’embauche que des diplômés (D) sans poste : le pays en a ${freeGrads() ? fmtP(freeGrads()) : 'zéro'}.` })],
  },
  schoolAbroad: {
    subject: 'school', ministry: 'school', with: 'foreign', sort: () => 'pros',
    check() { if (!schoolFounded()) return []; const n = Math.round(adminVacant('D')) + techMissing() - schoolState().abroad.length; /* ceux qui étudient déjà prendront une partie des postes */ return n >= 1 && SCHOOL.abroad.countries.some(c => !abroadBlocked(c)) ? [{ prio: 50, v: n, d: { n: fmtP(n) } }] : []; },
    title: () => 'Envoyer un technicien étudier',
    open: ['il nous manque des diplômés, et personne ici ne peut en former.', 'un de nos techniciens est prêt à partir. Il reviendra diplômé, si nous payons ses études.', 'postes de diplômé vides : {n}. Nous pouvons en faire venir, ou en faire un des nôtres.'],
    cause: () => `Les études durent ${fmt(SCHOOL.abroad.years)} ans. Pendant ce temps, son poste reste vide. Si la relation se gâte, il peut ne pas revenir.`,
    after: () => [['En attendant', 'des bureaux sans chef, et des chantiers sans plans']],
    options: () => SCHOOL.abroad.countries.filter(c => !abroadBlocked(c)).sort((a, b) => relationOf(b) - relationOf(a)).slice(0, 3).map((c, i) => ({ id: 'go:' + c, x: 'a', label: `L’envoyer à ${MARKETS[c].name}`, when: `Retour dans ${fmt(SCHOOL.abroad.years)} ans`, cost: abroadStart(c), month: studyGrant('D'), on: i === 0, text: `Le voyage et la première année d’études se paient au départ, puis ${fmt(abroadYear(c))} chaque année. En tout, environ ${fmt(Math.round(abroadTotal(c)))}. Relation avec ce pays : ${fmtP(relationOf(c))} sur 100 ; elle gagne ${SCHOOL.abroad.relGo} à son départ et ${SCHOOL.abroad.relBack} à son retour.`, run: () => abroadSend(c) })),
  },
});
// Partie antérieure (SAVE_VERSION 85) : la formation des N en Q s'arrête, ceux qui l'avaient commencée en sortent qualifiés
function migrateSchool() {
  const T = state.training, n = T ? T.batches.length : 0;
  if (T) for (const b of T.batches) { const g = state.groups[b.group]; g.trainees = Math.max(0, (g.trainees || 0) - 1); g.actives.Q = (g.actives.Q || 0) + 1; }
  delete state.training; state.school = null; if (state.budgets) delete state.budgets.economy;
  addLog(`École : la formation en six mois disparaît${n ? ` (${fmtP(n)} stagiaire${n > 1 ? 's' : ''} en ${n > 1 ? 'sortent' : 'sort'} qualifié${n > 1 ? 's' : ''})` : ''}. Un ouvrier qualifié (Q) se forme maintenant à l’école primaire, puis au lycée.`);
}
