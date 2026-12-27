'use strict';
// Rasi – les affaires du parapheur (22 décembre 2026) : ce que les ministres écrivent d'eux-mêmes au Gouverneur.
// Une affaire remplace les alertes et les recommandations : elle naît d'une situation vraie aujourd'hui, regroupe tout ce qui en parle, et
// se règle depuis la pièce (`options` : chaque choix appelle une fonction qui existe déjà). Elle s'éteint quand la situation est réglée.
// Relevé une fois par semaine (`affairsWeek`), sans rien changer à l'économie.

const AFF = {
  pros: 4,            // notes de prospective ouvertes à la fois
  prosEvery: 14,      // jours entre deux notes de prospective
  answerDays: 28,     // délai affiché sur une dépêche urgente
  quietOrder: 56,     // après un ordre : la même affaire ne revient pas avant 8 semaines…
  quietLater: 28,     // …4 après un report…
  quietFiled: 120,    // …4 mois si elle est classée
  quietPros: 270,     // une note de prospective traitée ou classée : 9 mois
  build: 5,           // chantiers proposés au plus dans un choix
};
const PARA_SUBJECTS = { food: 'Alimentation', jobs: 'Emploi', people: 'Population', treasury: 'Trésor', works: 'Chantiers', output: 'Production', trade: 'Commerce', transport: 'Transports', land: 'Territoire', council: 'Conseil', mandate: 'Tutelle', cabinet: 'Cabinet' };
const affState = () => { const P = parapheurState(); return P.aff || (P.aff = { open: [], quiet: {}, last: {}, used: {}, n: 0, nextPros: 0, works: null, brief: null, month: {} }); };

// ---------- Le moteur de textes : des blocs à plusieurs versions, tirés sans remise ----------
function affPick(block, n) {
  const A = affState(), used = (A.used[block] = (A.used[block] || []).filter(i => i < n));
  if (used.length >= n) A.used[block] = used.slice(-1);
  const free = [...Array(n).keys()].filter(i => !A.used[block].includes(i));
  const i = free.length ? free[Math.floor(makeRng(state.seed * 17 + ++A.n * 613)() * free.length)] : 0;
  A.used[block].push(i);
  return i;
}
const affFill = (t, d) => t.replace(/\{(\w+)\}/g, (m, k) => d[k] ?? m);
const AFF_BYE = {
  budget: ['Les chiffres sont justes. Le choix est à vous.', 'Un budget dit ce qu’un gouvernement préfère.', 'Je peux compter l’argent, pas en inventer.', 'Ce que vous ne tranchez pas, le calendrier le tranchera.', 'Mes services tiendront ce que vous signerez.'],
  diplo: ['Je lui ai offert du café. La réponse vous appartient.', 'Il repartira avec ce que vous lui direz, et le répétera.', 'Un port vaut par ceux qui s’y arrêtent, et par ceux qu’on y laisse s’installer.', 'J’ai été aimable. Je n’ai rien promis.', 'Prenez votre temps, mais pas toute la saison : ses navires attendent.'],
  urgent: ['Ce qui se décide cette semaine comptera plus que ce qui se décidera dans un mois.', 'Je préfère vous déranger trop tôt que trop tard.', 'Mes services sont prêts : il ne manque que votre signature.', 'Nous tiendrons encore un peu. Pas longtemps.', 'Je ne vous écris pas à la légère.', 'Dites-nous seulement par où commencer.', 'Si vous choisissez autre chose, je l’exécuterai ; mais choisissez vite.', 'Le terrain n’attend pas nos bureaux.'],
  pros: ['Rien ne presse, mais rien ne se fera tout seul.', 'C’est maintenant que cela coûte le moins cher.', 'Je vous laisse juge du moment.', 'Un petit pas cette année en évite un grand plus tard.', 'Mes services peuvent commencer dès la signature.', 'Si ce n’est pas la priorité, classez : nous y reviendrons.', 'J’y crois, et je sais ce que valent les croyances d’un ministre.', 'Le pays a les moyens de cette ambition, à condition de s’y prendre tôt.'],
};
const AFF_WORSE = ['C’est pire qu’en {m}, quand nous vous en avions déjà parlé.', 'En {m}, la situation était moins grave : elle s’est dégradée depuis.', 'Nous vous avions alerté en {m} ; depuis, cela s’est aggravé.'];
const AFF_BETTER = ['C’est un peu mieux qu’en {m}, mais le compte n’y est pas.', 'Depuis notre lettre de {m}, les choses avancent, trop lentement.', 'Le progrès est réel depuis {m}. Il ne suffit pas.'];
const AFF_SAME = ['Rien n’a vraiment bougé depuis notre lettre de {m}.', 'Nous en étions au même point en {m}.', 'Depuis {m}, la situation est restée la même.'];
const monthName = day => dateOf(day).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const affQ = (g, q) => cargo(g, q >= 10 ? Math.round(q) : Math.round(q * 10) / 10);
const affN = (g, q) => q < 0.5 ? 'presque rien' : qtyLabel(g, q >= 10 ? Math.round(q) : Math.round(q * 10) / 10); // la quantité sans le nom du bien, quand la phrase l'a déjà dit
const affList = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1] : L[0] || '';
const affDe = n => (/^[AEIOUÉ]/.test(n) ? 'd’' : 'de ') + n; // « d’Agba », « de Bahari »
const affWhat = g => GOODS[g].name.toLowerCase();
const cityName = c => placeLabel(c), cityOnly = c => placeOf(c) || cellName(c); // « Kilo (G17) » ; le nom seul quand le code est écrit à côté

// ---------- Les leviers : chacun rend un choix { id, label, when, cost, month, text, on, why, run } ----------
const affPay = cost => cost > spendableCapital() ? 'Le Trésor ne peut pas payer.' : '';
function affImport(g, qty, on = true, text = '') {
  qty = Math.ceil(qty);
  const G = GOODS[g], ok = qty > 0 && G.importPrice && !G.localOnly && !G.exportOnly && bestRoute(g);
  if (!ok) return null;
  const q = importQuote(g, qty), snd = q.cost <= state.snd.cash;
  return { id: 'imp:' + g, label: `Importer ${cargo(g, qty)}`, when: 'Tout de suite', cost: snd ? 0 : q.cost, on, why: snd ? '' : affPay(q.cost),
    text: `Arrivée le ${shortDate(q.arriveDay)}. ${snd ? `La Société de distribution paie les ${fmt(Math.round(q.cost))}.` : 'Le Trésor paie : la caisse de la Société de distribution n’y suffit pas.'}${text ? ' ' + text : ''}`,
    run: () => placeImport(g, qty, false, snd ? 'snd' : 'state') };
}
// Des chantiers identiques sur les meilleures cases, les plus proches du port d'abord ; near : les cases à servir d'abord
function affSites(type, n, near = null) {
  const tpl = PROJECTS[type], port = cellOf(portDepot()), out = [];
  const office = (tpl.effect || {}).office, has = c => office && !['primarySchool', 'lycee'].includes(office) && (state.offices.some(o => o.type === office && o.x === c.x && o.y === c.y) || state.projects.some(p => p.type === type && p.x === c.x && p.y === c.y && ['planned', 'queued', 'active'].includes(p.status))); // un bureau de plus ne va pas là où il y en a déjà un, bâti ou commandé
  const cells = (near || state.cells.filter(isLandCell)).filter(c => !siteError(tpl, c) && !has(c)).sort((a, b) => near ? 0 : travelDays(port, a) - travelDays(port, b));
  let left = n;
  for (const c of cells) { if (left < 1) break; const q = Math.min(left, orderCap(type, c).max, near ? 1 : 2); if (q > 0) { out.push({ x: c.x, y: c.y, qty: q }); left -= q; } }
  return out;
}
function affBuild(type, n, o = {}) {
  const tpl = PROJECTS[type];
  if (!tpl || (!ministryActive(tpl.ministry) && !tpl.hq)) return null;
  const L = affSites(type, Math.min(AFF.build, n), o.near), k = L.reduce((t, l) => t + l.qty, 0), name = (o.name || tpl.name).toLowerCase();
  if (!k) return null;
  const draft = { type, status: 'draft', x: L[0].x, y: L[0].y, materials: { ...tpl.materials }, labor: tpl.labor }, cost = projectPlan(draft).total * k;
  const where = L.slice(0, 3).map(l => cityName(cellAt(l.x, l.y))).join(', ');
  return { id: 'build:' + type + (o.x ? ':' + k : ''), x: o.x, label: k > 1 ? `${fmt(k)} chantiers : ${name}` : tpl.name, when: o.first ? 'En chantier, en tête de la file' : 'En chantier, à son tour dans la file', cost, on: !!o.on, build: true,
    text: `${where ? `À ${where}${L.length > 3 ? '…' : ''}. ` : ''}${o.text || ''}`,
    run: () => {
      const p = createProject(type); p.order = L.map(l => ({ ...l })); orderSync(p); placeStone(p);
      const r = launchOrder(p);
      if (!r.done) state.projects = state.projects.filter(x => x !== p);
      else if (o.first) for (const q of state.projects.filter(q => q.type === type && q.status === 'queued')) moveInQueue(q, -1, true); // une urgence passe en tête de la file
      return r.done ? null : r.fails[0] || 'Aucun chantier n’a pu partir.';
    } };
}
// Remplir les sites publics d'un bien (ou de plusieurs) à leur effectif maximal
function affStaff(goods, on, text) {
  if (fxS('entDoctrine') === 'mixte') return null; // les entreprises publiques règlent elles-mêmes leurs effectifs
  const F = state.facilities.filter(f => !f.firm && !f.ruin && goods.includes(FACILITIES[f.type].output) && maxOf(f, 'N') > (f.wanted.N || 0)), n = F.reduce((t, f) => t + maxOf(f, 'N') - (f.wanted.N || 0), 0);
  if (n < 3) return null;
  return { id: 'staff', label: 'Sites publics à effectif plein', when: 'Dans les semaines qui viennent', month: n * WAGES.N, monthBy: 'les entreprises', on: on && freeHands() > 0.02,
    text: `${fmtP(n)} embauches sur ${fmt(F.length)} site${F.length > 1 ? 's' : ''}, payées par les entreprises publiques. ${text || ''}`, run: () => { setSitesStaff(F.map(f => f.id), 1e6); return null; } };
}
const affMission = (c, kind, on, text) => { const free = hqBuilt('foreign') ? freeDiplomats() > 0 : !envoyMissions().length && kind === 'explore'; return { id: `mission:${c}`, label: `${kind === 'study' ? 'Une étude de marché' : 'Un envoyé'} vers ${MARKETS[c].name}`, when: 'Il part cette semaine', cost: Math.round((MISSIONS[c].cost[0] + MISSIONS[c].cost[1]) / 200) * 100, x: 'envoy', on, why: free ? '' : !hqBuilt('foreign') && kind !== 'explore' ? 'Il faut d’abord le Bureau des relations extérieures.' : 'Aucun envoyé n’est libre.', text, run: () => launchMission(c, { kind }) }; };

// ---------- Les situations ----------
// check() rend les affaires vraies aujourd'hui [{ key, prio, v, d }] ; v : le chiffre suivi d'une lettre à l'autre (up : plus haut = pire) ; d : ce que les textes citent.
// sort : urgent (dépêche), pros (prospective), diplo. open : les accroches ; cause(a) : pourquoi ; after : si on ne fait rien ; options(a) : les leviers.
const AFFAIRS = {
  food: {
    subject: 'food', ministry: 'agriculture', with: 'commerce', sort: a => a.v < 80 ? 'urgent' : 'pros', stop: a => a.v < HEALTH.famineBelow * 100,
    check() { const h = state.hh; return h && h.coverage < 0.95 ? [{ prio: 95 - h.coverage * 20, v: Math.round(h.coverage * 100), d: { c: fmt(Math.round(h.coverage * 100)) } }] : []; },
    title: a => a.v < HEALTH.famineBelow * 100 ? 'La famine est là' : a.v < 80 ? 'Le pays ne mange plus à sa faim' : 'Nourrir le pays',
    open: ['le pays ne couvre plus que {c} % de ses besoins en vivres.', 'sur dix repas, il en manque : nos greniers ne couvrent que {c} % des besoins.', 'je dois vous parler des marmites. {c} % des besoins sont couverts, pas davantage.', 'les vivres ne suivent plus : {c} % de couverture cette semaine.'],
    cause() {
      const F = state.facilities.filter(f => !f.ruin && FACILITIES[f.type].output === 'food'), gap = F.reduce((t, f) => t + Math.max(0, (f.wanted.N || 0) - (f.workers.N || 0)), 0), b = goodMonth('food'), un = Math.max(0, ((state.enterprises.farm || {}).unsold || {}).food || 0);
      if (un > b.prod && un > 20) return `Le plus dur à entendre : les fermes publiques gardent ${affQ('food', un)} invendus. Les vivres existent, mais les familles n’ont pas de quoi les payer, ou aucun marchand ne les leur porte.`;
      return gap >= 5 ? `Les champs ne manquent pas, les bras si : ${fmtP(gap)} postes sont vides dans les fermes et les pêcheries.` : `Nos ${fmt(F.length)} fermes et pêcheries sortent ${affQ('food', b.prod)} par mois, pour ${fmtP(totalPopulation())} bouches. La population a grandi plus vite que les champs.`;
    },
    worse: false,
    after: a => [['Dans un mois', a.v < HEALTH.famineBelow * 100 ? 'des morts, et des familles qui repartent' : 'le mécontentement monte dans tous les groupes'], ['Ensuite', `sous ${fmt(HEALTH.famineBelow * 100)} %, les ouvriers affamés produisent moins, partout`], ['À la longue', 'moins de récoltes, moins de recettes, et tout le pays s’enlise']],
    options() {
      const h = state.hh, gap = qOf('food', (1 - h.coverage) * h.needT) * WEEKS_PER_MONTH, R = state.reserve && state.reserve.goods && state.reserve.goods.food, per = siteOutputMonth(FACILITIES.farm);
      const rq = R ? Math.min(R.qty || 0, gap) : 0, un = Math.max(0, ((state.enterprises.farm || {}).unsold || {}).food || 0), q = worksOrder().filter(p => p.status === 'queued').length;
      if (un > goodMonth('food').prod && un > 20) return [ // les vivres existent : ce sont les revenus qui manquent, importer n'y changerait rien
        state.taxRate >= 0.02 && { id: 'taxcut', label: `Impôt sur les revenus à ${fmt(state.taxRate * 100 - 2)} %`, when: 'Tout de suite', month: householdEstimate().taxable * WEEKS_PER_MONTH * 0.02 * adminShare() * efficiency('finance'), on: true, text: 'Deux points de moins : autant qui reste aux familles pour acheter à manger.', run: () => { state.taxRate = Math.max(0, state.taxRate - 0.02); addDiscontent({ founders: -2 * TAX.reliefPerPoint, migrants: -TAX.reliefPerPoint }); return null; } },
        q > 0 && worksSlots().why === 'manque de techniciens' && { ...affTechs(q), text: 'Plus de chantiers menés en même temps, donc plus de salaires versés.' }];
      return [rq >= 1 && { id: 'reserve', label: 'Ouvrir la réserve', when: 'Tout de suite', on: true, text: `${affQ('food', rq)} mis en vente chez les commerçants.`, run: () => reserveManualRelease('food', rq) },
        affImport('food', gap * 2, true, 'De quoi tenir deux mois.'), affStaff(['food'], true, 'Plus de vivres dès les prochaines semaines.'),
        affBuild('farm', Math.max(1, Math.ceil(gap / Math.max(1, per))), { on: h.coverage < 0.8, text: `Pour ne plus revivre cela : environ ${affQ('food', per)} par mois et par ferme.` })];
    },
  },
  cash: {
    subject: 'treasury', ministry: 'finance', sort: () => 'urgent', stop: a => a.v < 1, absorbs: ['tax'],
    check() {
      const spend = monthlyExpenses(), m = autonomyMonths();
      return spend > 0 && (m < RECOMMENDATIONS.autonomyMonths || state.treasury < spend) ? [{ prio: 90, v: Math.round(Math.min(m, 99) * 10) / 10, d: { t: fmt(Math.round(Math.max(0, state.treasury))), s: fmt(Math.round(spend)), m: m < 0.5 ? 'quelques jours, pas davantage' : autonomyText(m) } }] : [];
    },
    title: a => a.v < 1 ? 'Le Trésor est vide' : 'Le Trésor s’épuise',
    open: ['il reste {t} en caisse, pour {s} de dépenses chaque mois.', 'j’ai refait les comptes deux fois. À ce rythme, le Trésor tient {m}.', 'nous dépensons {s} par mois et il nous reste {t}. Vous voyez où cela mène.', 'la caisse de l’État tient {m}. Je vous dois cette vérité.'],
    cause() {
      const held = heldProjects('treasury').length, a = weeklyAccounts(), own = Math.round(a.own * WEEKS_PER_MONTH), opex = Math.round(a.opex * WEEKS_PER_MONTH);
      return (held ? `${fmt(held)} chantier${held > 1 ? 's sont déjà arrêtés' : ' est déjà arrêté'}, faute de fonds. ` : '') + `Nos propres recettes rapportent ${fmt(own)} par mois ; faire marcher l’État en coûte ${fmt(opex)}.${own < opex ? ' La dotation et l’emprunt couvrent le reste.' : ' Ce sont les chantiers qui vident la caisse.'}`;
    },
    worse: false,
    after: () => [['Compte Investissement vide', 'les chantiers de l’État s’arrêtent'], ['Puis', 'la réserve d’un mois paie les salaires, et des bons à un an paient les salaires, trois mois au plus'], ['Enfin', 'les paies prennent du retard']],
    options() {
      const max = Math.min(taxMax(), 0.12), gain = householdEstimate().taxable * WEEKS_PER_MONTH * 0.02 * adminShare() * efficiency('finance'), over = Object.keys(MINISTRY_OPEX).filter(id => ministryActive(id) && budgetShare(id) > 1.05), staff = Object.values(state.corpsStaff || {}).reduce((t, n) => t + n, 0);
      const works = state.projects.some(p => publicWork(p) && (p.status === 'active' || p.status === 'queued')), imp = (state.tradeWeeks || []).reduce((t, w) => t + w.imp, 0) / Math.max(1, (state.tradeWeeks || []).length) * WEEKS_PER_MONTH;
      const loans = state.dossiers.filter(d => d.type === 'visit' && d.data.offer && d.data.offer.kind === 'loan').slice(0, 2).map(d => ({ id: 'loan:' + d.id, x: 'loan', label: `Le prêt ${affDe(MARKETS[d.data.country].name)}`, when: 'Tout de suite', on: false, text: d.effect.charAt(0).toUpperCase() + d.effect.slice(1), run: () => parapheurDecide('dossier', d.id, 'accept') }));
      const held = heldProjects('treasury').reduce((t, p) => t + projectLeft(p), 0), old = (state.arrears || 0) + (state.penaltiesDue || 0) + shortDebt();
      const lev = state.debt.open && [old > 500 && affLevy(Math.min(old, levyCapacity()), 5, 'refund', { x: 'lev1', on: state.arrears > 1, label: `Une levée pour solder ${state.arrears > 1 ? 'les paies en retard' : 'les bons à un an'} : ${fmt(Math.round(Math.min(old, levyCapacity()) / 500) * 500)}`, text: 'Une dette courte et chère devient une dette longue. Une fois, avec un plan.' }),
        held > 500 && affLevy(Math.min(held, levyCapacity()), 5, 'works', { x: 'lev2', on: true, label: `Une levée pour finir les chantiers arrêtés : ${fmt(Math.round(Math.min(held, levyCapacity()) / 500) * 500)}` })];
      return [...loans, ...(lev || []), state.taxRate + 0.02 <= max + 1e-9 && { id: 'tax', label: `Impôt sur les revenus à ${fmt(state.taxRate * 100 + 2)} %`, when: 'Tout de suite', month: -gain, on: true, text: `Deux points de plus. Les fondateurs s’en plaindront (+10 de mécontentement).`,
        run: () => { state.taxRate = Math.min(taxMax(), state.taxRate + 0.02); addDiscontent({ founders: 10 }); state.dossiers = state.dossiers.filter(d => d.type !== 'tax'); state.cooldown.tax = state.day + DOSSIER.cooldownAcceptWeeks * 7; return null; } },
      customsRate() + 0.05 <= customsMax() + 1e-9 && imp > 200 && { id: 'customs', label: `Douane à ${fmt(customsRate() * 100 + 5)} %`, when: 'Dès le prochain navire', month: -imp * 0.05, on: false, text: 'Cinq points de plus sur ce qui entre. Les prix importés montent d’autant.', run: () => { state.customsRate = Math.min(customsMax(), customsRate() + 0.05); return null; } },
      over.length > 0 && { id: 'over', label: 'Ramener les budgets au besoin', when: 'Tout de suite', month: -over.reduce((t, id) => t + opexNeed(id) * (budgetShare(id) - 1), 0), on: true, text: `${over.map(bureauName).join(', ')} : ${over.length > 1 ? 'ils reçoivent' : 'il reçoit'} plus que le fonctionnement ne demande.`, run: () => { for (const id of over) setBudgetFull(id); computeCoverage(); return null; } },
      !works && staff > 0 && !state.corpsDismissed && !corpsGone() && { id: 'corps', label: 'Renvoyer le corps des ouvriers', when: 'Cette semaine', month: -staff * WAGES.N, on: true, text: `${fmtP(staff)} ouvriers payés sans chantier. Ils reviendront avec le prochain.`, run: () => dismissCorps() || null }];
    },
  },
  budgets: {
    subject: 'treasury', ministry: 'finance', sort: () => 'pros',
    check() { const U = Object.keys(MINISTRY_OPEX).filter(id => ministryActive(id) && opexNeed(id) > 0 && funded(id) < 0.9); return U.length ? [{ prio: 55, v: U.length, d: { n: fmt(U.length), who: U.map(bureauName).join(', ') } }] : []; },
    title: () => 'Des ministères tournent au ralenti',
    open: ['{n} ministère(s) n’ont pas de quoi fonctionner : {who}.', 'vos ministres n’osent pas toujours le dire : l’argent manque chez {who}.', 'un service payé à moitié travaille à moitié. C’est le cas de : {who}.'],
    cause: () => 'Un ministère sous-financé garde ses gens, mais ses services couvrent moins de terrain et ses dossiers traînent.',
    worse: true,
    after: () => [['Chaque mois', 'des services moins présents, donc moins d’impôt rentré']],
    options() { return Object.keys(MINISTRY_OPEX).filter(id => ministryActive(id) && opexNeed(id) > 0 && funded(id) < 0.9).slice(0, 4).map(id => ({ id: 'bud:' + id, label: `Budget complet : ${bureauName(id)}`, when: 'Tout de suite', month: opexNeed(id) * (1 - budgetShare(id)), on: true, text: `Financé à ${fmt(Math.round(funded(id) * 100))} % aujourd’hui.`, run: () => { setBudgetFull(id); computeCoverage(); return null; } })); },
  },
  vacant: {
    subject: 'jobs', ministry: 'economy', with: 'interior', sort: a => a.v >= 40 ? 'urgent' : 'pros', absorbs: ['immigration'],
    check() { const v = vacancies(); return (state.vacancyWeeks || 0) >= 4 && v.total >= 5 && unemploymentRate() < 0.06 ? [{ prio: 60 + Math.min(20, v.total / 5), v: Math.round(v.total), d: { n: fmtP(v.total), w: fmt(state.vacancyWeeks) } }] : []; },
    title: () => 'Des postes ne trouvent personne',
    open: ['{n} postes sont vides depuis des semaines.', 'on embauche partout et personne ne vient : {n} postes attendent.', 'voilà {w} semaines que {n} postes restent sans candidat.'],
    cause() { const v = vacancies(), L = [['l’administration', v.admin], ['les exploitations', v.sites], ['le corps des ouvriers', v.corps]].sort((a, b) => b[1] - a[1]); return `Le manque se sent d’abord dans ${L[0][0]} (${fmtP(L[0][1])})${L[1][1] >= 1 ? `, puis dans ${L[1][0]} (${fmtP(L[1][1])})` : ''}. Le chômage est à ${fmt(Math.round(unemploymentRate() * 100))} % : le pays n’a presque plus de bras libres.`; },
    worse: true,
    after: () => [['Ce trimestre', 'chantiers et services tournent au ralenti'], ['Plus tard', 'les sites qu’on bâtit ouvrent sans personne pour y travailler']],
    options(a) {
      // Chaque ministère dit ce qu'il peut faire, avec le délai et le nombre de gens (26 décembre 2026)
      const O = IMMIGRATION.countries, N = foreignNeeds(), sk = N.find(x => x.k === 'skilled'), I = idleTrades(Math.max(3, a ? a.v || 0 : 0))[0], H = hqBuilt('research') ? handsTech() : null, plan = H ? programPlan(H.k, 1, 'normal') : null, shut = O.filter(o => !countryOpen(o) && !(immigPolicy() === 'qualifiee' && isLandOrigin(o) && o !== 'irin')), open = O.filter(countryOpen).filter(o => effortOf(o) < 80 && IMMIGRATION.origin[o].effortPerHead);
      return [...shut.slice(0, 2).map((o, i) => ({ id: 'ch:' + o, label: `Intérieur : ouvrir le canal ${affDe(IMMIGRATION.names[o])}`, when: 'Les premiers arrivent dans quelques mois', on: i === 0, text: `${fmtP(Math.round(originModel(o).year))} arrivants attendus par an. Il faudra les loger.`, run: () => { state.channels[o].open = true; updateLabor(); addLog(`L’Intérieur ouvre le canal ${affDe(IMMIGRATION.names[o])}.`); return null; } })),
        ...open.slice(0, shut.length ? 1 : 2).map(o => ({ id: 'eff:' + o, label: `Intérieur : attirer plus de monde ${affDe(IMMIGRATION.names[o])}`, when: 'Au fil des arrivées', month: originModel(o).year / 12 * IMMIGRATION.origin[o].effortPerHead * 0.2, on: !shut.length, text: 'Recruteurs, passages payés et guides : effort relevé de 20 points.', run: () => { state.channels[o].effort = Math.min(100, (state.channels[o].effort || 0) + 20); return null; } })),
        ...(sk.v >= 1 ? [affNeed(sk, sk.L.find(x => x.md), sk.v >= 3)].filter(Boolean).map(o => ({ ...o, label: 'Relations extérieures : ' + o.label.replace(/^./, c => c.toLowerCase()) })) : []),
        I && { id: 'idle:' + I.t, label: `Économie : une équipe de moitié, ${FACILITIES[I.t].name.toLowerCase()}`, when: 'Dans les semaines qui viennent', month: -I.save, on: false, text: `${fmtP(I.n)} ouvriers libérés sur ${fmt(I.F.length)} site${I.F.length > 1 ? 's' : ''} qui perd${I.F.length > 1 ? 'ent' : ''} de l’argent avec un stock que personne n’achète. Ils prendront les postes vides.`, run: () => { for (const f of I.F) setSitesStaff([f.id], Math.ceil(f.workers.N / 2)); return null; } },
        H && { id: 'tech:' + H.k, label: `Recherche : ${TECHS[H.k].name.toLowerCase()}`, when: `Dans environ ${fmt(Math.max(1, Math.round(plan.months)))} mois`, cost: plan.cost, on: false, why: teamMissing(H.k, 1) ? `Il manque ${teamMissing(H.k, 1)}.` : '', text: `${fmtSigned(Math.round(H.o * 100))} % de production à effectif égal : comme ${fmtP(H.n)} ouvriers de plus dans le métier « ${FACILITIES[H.t].name.toLowerCase()} ».`, run: () => startProgram(H.k, 1, 'normal') }].filter(Boolean);
    },
  },
  unemp: {
    subject: 'jobs', ministry: 'economy', with: 'interior', sort: a => a.v >= 15 ? 'urgent' : 'pros',
    check() { const u = unemploymentRate(); return u > RECOMMENDATIONS.unemployment ? [{ prio: 50 + u * 100, v: Math.round(u * 100), d: { u: fmt(Math.round(u * 100)) } }] : []; },
    title: () => 'Trop de gens sans travail',
    open: ['{u} % des actifs cherchent du travail et n’en trouvent pas.', 'le matin, les hommes attendent devant le port. {u} % des actifs sont sans emploi.', 'le chômage est à {u} %. Cela se voit dans les rues et cela se verra dans les colères.'],
    cause() { const q = worksOrder().filter(p => p.status === 'queued').length, s = worksSlots(); return q && s.why === 'manque de techniciens' ? `Pourtant, ${fmt(q)} chantiers attendent en file : il manque des techniciens pour les conduire, pas des bras pour les faire.` : 'Les arrivées ont été plus rapides que l’ouverture des sites et des chantiers.'; },
    worse: true,
    after: () => [['Ce trimestre', 'le mécontentement monte chez ceux qui n’ont rien'], ['Dans l’année', 'moins d’achats au marché, moins d’impôt rentré']],
    options() {
      const q = worksOrder().filter(p => p.status === 'queued').length, s = worksSlots(), best = REC_GEN.substitution('agriculture').concat(REC_GEN.substitution('industry')).sort((a, b) => b.prio - a.prio)[0], t = best && produceFacility(best.key.split(':')[1]), ch = IMMIGRATION.countries.filter(o => state.channels[o].open && immigPolicy() !== 'ouverte').sort((a, b) => originModel(b).year - originModel(a).year)[0];
      return [q > 0 && s.why === 'manque de techniciens' && affTechs(q), t && affBuild(facilityTemplate(t), 2, { on: true, text: `Des emplois qui durent, et moins ${ofGood(FACILITIES[t].output)} à importer.` }),
        ch && { id: 'close:' + ch, label: `Fermer le canal ${affDe(IMMIGRATION.names[ch])}`, when: 'Dès le prochain navire', on: false, text: `${fmtP(Math.round(originModel(ch).year))} arrivants de moins par an, le temps que l’emploi suive.`, run: () => { state.channels[ch].open = false; updateLabor(); addLog(`L’Intérieur ferme le canal ${affDe(IMMIGRATION.names[ch])}.`); return null; } }];
    },
  },
  housing: {
    subject: 'people', ministry: 'interior', with: 'works', sort: () => 'pros',
    check() { const cs = affTight(); if (!cs.length) return []; return [{ prio: 65, v: Math.max(...cs.map(c => Math.round(c.pop / lotsAt(c) * 100))), d: { where: cs.slice(0, 3).map(cityName).join(', '), p: fmtP(cs.reduce((t, c) => t + c.pop, 0)), l: fmt(cs.reduce((t, c) => t + lotsAt(c), 0)) } }]; },
    title: () => 'On ne sait plus où loger les gens',
    open: ['à {where}, il n’y a plus de place : {p} habitants pour {l} lots.', 'les familles se serrent à {where}. {p} personnes y vivent sur {l} lots tracés.', 'j’ai fait compter les lots de {where} : {l}, pour {p} habitants.'],
    cause: () => 'Tant qu’un nouveau bourg n’est pas tracé, les ménages ne peuvent pas bâtir, même quand ils en ont l’épargne.',
    worse: true,
    after: () => [['Dans l’année', 'des abris de fortune et des fièvres'], ['Ensuite', 'les nouveaux arrivants choisissent un autre pays']],
    options() {
      const cs = affTight(), far = c => Math.min(...cs.map(t => Math.hypot(c.x - t.x, c.y - t.y))), near = state.cells.filter(c => isLandCell(c) && far(c) <= 4).sort((a, b) => far(a) - far(b)), wait = worksOrder().find(p => p.type === 'town' && p.status === 'queued' && near.some(c => c.x === p.x && c.y === p.y));
      return wait ? [affFirst(wait, 'Un bourg est déjà commandé tout près : il attend son tour.')] : [affBuild('town', cs.length, { near, on: true, name: 'urbanisme d’un bourg', text: `${fmt(TOWN.housing)} lots tracés par bourg ; les familles y bâtiront.` })];
    },
  },
  care: {
    subject: 'people', ministry: 'health', sort: () => 'pros',
    check() { return ministryActive('health') && !state.offices.some(o => o.type === 'dispensary') && !state.projects.some(p => p.type === 'dispensary' && ['active', 'queued', 'planned'].includes(p.status)) && state.towns.length ? [{ prio: 50, v: 1, d: { p: fmtP(totalPopulation()) } }] : []; },
    title: () => 'Le pays n’a pas de dispensaire',
    open: ['{p} personnes, et pas un lit de soins.', 'quand la fièvre prend un ouvrier, nous n’avons que de l’eau et des prières.', 'il n’existe aucun dispensaire dans le pays.'],
    cause: () => `Le paludisme prend chaque saison des pluies des enfants et des journées de travail. Avec de la quinine, un dispensaire évite ${fmt(MED.cut.malaria.disp * 100)} % des morts autour de lui.`,
    after: () => [['D’avril à juillet', 'les grandes pluies, et le plus gros des accès']],
    options: () => [affBuild('dispensary', 1, { on: true, text: 'Les soins pour les bourgs voisins.' })],
  },
  mats: {
    subject: 'works', ministry: 'works', with: 'commerce', sort: () => 'urgent',
    check() { const M = affMissing(); return M.length ? [{ prio: 80, v: M.reduce((t, x) => t + x.n, 0), d: { n: fmt(new Set(M.flatMap(x => x.ids)).size), g: M.slice(0, 3).map(x => affWhat(x.g)).join(', ') } }] : []; },
    title: () => 'Des chantiers attendent leurs matériaux',
    open: ['{n} chantier(s) sont à l’arrêt : il manque {g}, et rien n’est commandé.', 'nos ouvriers sont sur place, les bras croisés. Il manque : {g}.', 'je ne peux pas bâtir avec du vent : {g} manquent sur {n} chantier(s).'],
    cause: () => sndCapitalNeed() ? 'La Société de distribution devait commander, mais sa caisse est vide.' : 'Le pays n’en a pas assez en stock, et aucun navire n’en apporte.',
    worse: true,
    after: () => [['Chaque semaine', 'des salaires versés pour rien, et la file qui s’allonge'], ['Après quatre semaines', 'le programme de l’année prend du retard']],
    options() { const N = sndCapitalNeed(); return [...affMissing().slice(0, 3).map(x => affImport(x.g, x.q, true, `${fmt(x.n)} chantier${x.n > 1 ? 's repartent' : ' repart'}.`)), N && affRecap(N)]; },
  },
  snd: {
    subject: 'trade', ministry: 'commerce', sort: () => 'urgent',
    check() { const N = sndCapitalNeed(); return N && N.value > state.snd.cash && !affMissing().length ? [{ prio: 85, v: Math.round(N.value), d: { v: fmt(Math.round(N.value)), c: fmt(Math.round(Math.max(0, state.snd.cash))), g: N.items.slice(0, 3).map(x => affWhat(x.g)).join(', ') } }] : []; },
    title: () => 'La Société de distribution ne peut plus commander',
    open: ['la Société de distribution a {c} en caisse, pour {v} de commandes à passer.', 'des navires ne partiront pas : {v} de commandes attendent, faute d’argent.', 'notre seul importateur est à sec. Il devait commander {g}.'],
    cause: () => 'Elle importe pour tout le pays et se paie sur ses ventes. Quand les achats vont plus vite que les ventes, sa caisse se vide.',
    worse: true,
    after: () => [['Dans deux mois', 'des étals vides et des ateliers sans matières']],
    options() { const N = sndCapitalNeed(); return [N && affRecap(N), founded('commerce') && !(state.conc && state.conc.asked) && { id: 'conc', label: 'Chercher un concessionnaire', when: `Réponses dans ${fmt(CONC.askDays / 7)} semaines`, on: false, text: 'Un groupe ou une maison étrangère la gère dix ans avec son argent. Les pertes sont pour lui, le bénéfice aussi.', run: concCall }]; },
  },
  input: {
    subject: 'output', ministry: 'industry', with: 'commerce', sort: () => 'urgent',
    check() { const S = affShort(); return S.length ? [{ prio: 70, v: S.length, d: { g: S.slice(0, 3).map(x => affWhat(x.g)).join(', '), n: fmt(S.reduce((t, x) => t + x.n, 0)) } }] : []; },
    title: () => 'Des ateliers vont manquer de matières',
    open: ['{n} site(s) vont s’arrêter : il n’y a presque plus de {g}.', 'dans moins de deux semaines, nos ateliers n’auront plus de {g}.', 'les stocks de {g} touchent le fond, et les machines n’attendront pas.'],
    cause: () => 'Ce que le pays en produit ne suit pas ce que les ateliers consomment.',
    worse: true,
    after: () => [['Dans deux semaines', 'des sites arrêtés et des ouvriers au chômage technique'], ['Ensuite', 'les biens qu’ils fabriquent manquent à leur tour']],
    options() { return affShort().slice(0, 4).map(x => affImport(x.g, Math.max(1, x.month * 2 - physicalStock(x.g)), true, 'Deux mois de besoins.')); },
  },
  contract: {
    subject: 'trade', ministry: 'commerce', with: 'foreign', sort: () => 'urgent',
    check() { const C = affContracts(); return C.length ? [{ prio: 72, v: C.length, d: { who: [...new Set(C.map(x => MARKETS[x.c.partner].name))].join(', '), g: [...new Set(C.map(x => affWhat(x.c.good)))].join(', '), q: C.slice(0, 2).map(x => affQ(x.c.good, x.left)).join(' et ') } }] : []; },
    title: () => 'Un contrat risque de ne pas être tenu',
    open: ['{who} attend encore {q} ce mois-ci, et nous ne les aurons pas.', 'nous avons promis {q}. Le compte n’y sera pas à la fin du mois.', 'je crains une pénalité : il manque {q} pour {who}.'],
    cause: () => { const x = affContracts()[0]; return x && x.c.reason ? `Ce qui bloque : ${x.c.reason.split(' (')[0]}.` : 'La production du pays ne couvre pas ce qui a été signé.'; },
    worse: true,
    after: () => [['À la fin du mois', 'une pénalité, et une relation qui se dégrade'], ['Au renouvellement', 'moins de volume, à un prix plus bas']],
    options() { const g = [...new Set(affContracts().map(x => x.c.good))], t = g.map(produceFacility).find(Boolean); return [affStaff(g, true, 'Le moyen le plus rapide de produire plus.'), t && affBuild(facilityTemplate(t), 1, { on: false, text: `Environ ${affQ(FACILITIES[t].output, siteOutputMonth(FACILITIES[t]))} de plus par mois, une fois ouvert.` })]; },
  },
  depots: {
    subject: 'transport', ministry: 'transport', sort: a => a.v >= 97 ? 'urgent' : 'pros',
    check() { const W = affFull(), Q = affQuays(); return W.length || Q.length ? [{ prio: 62, v: Math.round(Math.max(0, ...W.map(w => stockTons(w) / (capacityOf(w) || 1) * 100), ...Q.map(P => (P.quayUse || 0) * 100))), d: { who: [...W.slice(0, 2).map(w => w.name), ...Q.slice(0, 1).map(P => 'le quai de ' + depotById(P.depotId).name)].join(', ') } }] : []; },
    title: () => affQuays().length ? 'Le port ne suit plus' : 'Des entrepôts débordent',
    open: ['plus rien n’entre, ou presque. À bout de place : {who}.', 'nos marchandises attendent dehors. En cause : {who}.', 'il faut de la place, et vite, à commencer par : {who}.'],
    cause: () => affQuays().length ? 'Les navires attendent au mouillage, et chaque semaine d’attente se paie.' : 'Un entrepôt plein refuse la production des sites et les déchargements.',
    worse: true,
    after: () => [['Ce mois-ci', 'des navires au mouillage, des récoltes qui restent sur place'], ['Dans l’année', 'tout ce qu’on importe coûte plus cher et arrive plus tard']],
    options() { return [...affQuays().slice(0, 2).map(P => ({ id: 'quay:' + P.depotId, label: `Un quai de plus à ${depotById(P.depotId).name}`, when: 'En chantier, à son tour dans la file', on: true, text: 'Un quai en bois, payé par l’autorité du port.', run: () => expandPort(P, 'wood') })), ...affFull().slice(0, 3).map(w => ({ id: 'wh:' + w.id, label: `Agrandir ${w.name}`, when: 'En chantier, à son tour dans la file', on: true, text: `Plein à ${fmt(Math.round(stockTons(w) / (capacityOf(w) || 1) * 100))} %. Son propriétaire paie l’agrandissement.`, run: () => expandWarehouse(w) }))]; },
  },
  oxen: {
    subject: 'transport', ministry: 'transport', with: 'agriculture', sort: () => 'pros',
    check() { return state.snt && (state.snt.noOxenWeeks || 0) >= 4 ? [{ prio: 70, v: state.snt.noOxenWeeks, d: { w: fmt(state.snt.noOxenWeeks) } }] : []; },
    title: () => 'Des charrettes sans bœufs',
    open: ['depuis {w} semaines, nos charrettes n’ont plus d’attelage.', 'on fabrique des charrettes que personne ne tire : pas un bœuf à vendre depuis {w} semaines.'],
    cause: () => 'Aucun élevage du pays n’en vend, et aucune route ouverte n’en apporte.',
    worse: true,
    after: () => [['Dans l’année', 'les charrettes usées ne sont plus remplacées, et tout ralentit']],
    options: () => [affBuild('ranch', 1, { on: true, text: 'Du bétail pour les attelages, et du lait pour les bourgs.' })],
  },
  relation: {
    subject: 'trade', ministry: 'foreign', sort: () => 'pros',
    check() { const k = Object.keys(state.relations).filter(c => state.relations[c] < ALERTS.relationBelow && MISSIONS[c] && !state.missions.some(m => m.country === c)).sort((a, b) => state.relations[a] - state.relations[b])[0]; return k ? [{ key: 'relation:' + k, prio: 40, v: Math.round(state.relations[k]), d: { c: MARKETS[k].name, r: fmt(Math.round(state.relations[k])) } }] : []; },
    title: a => `${a.d.c} nous tourne le dos`,
    open: ['notre relation avec {c} est tombée à {r} sur 100.', 'à {c}, on ne répond plus à nos lettres. La relation est à {r} sur 100.', '{c} ne nous fait plus confiance : {r} sur 100.'],
    cause: () => 'Des livraisons manquées et des promesses non tenues laissent des traces. Les offres de ce pays se resserrent.',
    worse: false,
    after: () => [['Au prochain contrat', 'moins d’offres, et de moins bonnes']],
    options(a) { return [affMission(a.key.split(':')[1], 'explore', true, 'Il reprend contact et rapporte ce que le pays accepterait encore. La confiance, elle, revient surtout en tenant les livraisons.')]; },
  },
  envoy: {
    subject: 'trade', ministry: 'foreign', sort: () => 'pros',
    check() {
      const free = hqBuilt('foreign') ? freeDiplomats() : 0, U = Object.keys(MARKETS).filter(k => MISSIONS[k] && !(state.marketFiles || {})[k] && !state.missions.some(m => m.country === k));
      const N = free > 0 ? foreignNeeds().filter(n => n.v >= 1 && n.L.some(x => x.md && !x.bad && !state.missions.some(m => m.country === x.c))) : [];
      return free > 0 && (U.length || N.length) && spendableCapital() > 2000 ? [{ prio: 42, v: free, d: { c: U.length ? U.slice(0, 3).map(k => MARKETS[k].name).join(', ') : 'l’étranger', b: N.length ? affList(N.map(n => ({ hands: 'des ouvriers', skilled: 'des gens qualifiés', clients: 'des clients', herds: 'du bétail', money: 'de l’argent' })[n.k])) : 'savoir ce que valent nos voisins' } }] : [];
    },
    title: () => 'Un envoyé attend sa mission',
    open: ['un de mes envoyés attend à la capitale. Il nous faut {b}.', 'nous payons un envoyé qui n’a nulle part où aller, et il nous faut {b}.', 'un envoyé est libre. Voici où trouver ce qui nous manque : {b}.'],
    cause: () => foreignNeeds().filter(n => n.v >= 1).map(n => n.say).slice(0, 3).join(' ') || 'Rien ne nous manque aujourd’hui. Une étude de marché dit ce qu’un pays achète, ce qu’il vend, et à quel prix.',
    after: () => [['En attendant', 'un salaire pour rien, et des débouchés qu’on ignore']],
    options() {
      const away = c => state.missions.some(m => m.country === c), A = foreignNeeds().filter(n => n.v >= 1).map(n => affNeed(n, n.L.find(x => x.md && !x.bad && !away(x.c)), false)).filter(Boolean); if (A[0]) A[0].on = true;
      return [...A, ...Object.keys(MARKETS).filter(k => MISSIONS[k] && !(state.marketFiles || {})[k] && !away(k)).slice(0, A.length ? 1 : 3).map((k, i) => affMission(k, 'study', !A.length && i === 0, 'Il rapporte un dossier de marché.'))];
    },
  },
  subst: {
    subject: 'output', ministry: a => produceMinistry(a.key.split(':')[1]), sort: () => 'pros',
    check() { return ['industry', 'agriculture', 'mines'].flatMap(m => REC_GEN.substitution(m)).map(r => { const g = r.key.split(':')[1], b = goodMonth(g), cd = constructionDemand(g), use = Math.max(b.use, b.imp); return { key: r.key, prio: r.prio, v: Math.round(b.imp), ok: !cd || b.prod * 12 < cd.total, d: { g: affWhat(g), de: ofGood(g), use: affQ(g, use), prod: affN(g, b.prod), low: use < 0.5 } }; }).filter(x => x.ok); },
    openOf: (a, i) => a.d.low ? ['la demande {de} se réveille, et nos sites en sortent {prod} par mois.', 'on nous réclame ce que nous ne savons pas encore fournir. Production {de} : {prod} par mois.', 'il y a des clients pour ce que nous ne fabriquons pas. Nos sites sortent {prod} {de} par mois.'.replace(' {de}', '')][i % 3] : AFFAIRS.subst.open[i % 3],
    title: a => `Produire plus ${a.d.de}`,
    open: ['le pays consomme {use} par mois. Nos sites en sortent {prod}.', 'chaque mois, il nous faut {use}. Le pays en donne {prod}.', 'nous pourrions faire ici ce que nous attendons du large. Il nous faut {use} par mois. Production du pays : {prod}.'],
    cause(a) { const g = a.key.split(':')[1], b = goodMonth(g), cd = constructionDemand(g), v = b.imp * (GOODS[g].importPrice || 0); return (cd && cd.cover < CONSTRUCTION_DEMAND.coverLow ? `Les chantiers prévus en demanderont ${affN(g, cd.total)} sur un an ; nos sites, même pleins, en feraient ${affN(g, cd.cap)}.` : v > 50 ? `Le reste vient de l’étranger : environ ${fmt(Math.round(v))} qui sortent du pays chaque mois.` : 'Des acheteurs attendent, chez nous ou à l’étranger, et nous ne pouvons pas les servir.') + (G => (G.spare > G.miss * 0.2 ? ` Nos ${fmt(G.sites)} site${G.sites > 1 ? 's' : ''} ne tourne${G.sites > 1 ? 'nt' : ''} pas à plein : rempli${G.sites > 1 ? 's' : ''}, ${G.sites > 1 ? 'ils' : 'il'} en ferai${G.sites > 1 ? 'en' : ''}t ${affN(g, G.spare)} de plus.` : '') + (G.coming > 0 ? ` Les chantiers ouverts en apporteront ${affN(g, G.coming)}.` : ''))(goodGap(g)); },
    worse: true,
    after: () => [['Cette année', 'nous continuons d’acheter dehors, au prix des autres']],
    options(a) {
      const g = a.key.split(':')[1], t = produceFacility(g); if (!t) return [];
      const per = siteOutputMonth(FACILITIES[t]), b = goodMonth(g), cd = constructionDemand(g), miss = Math.max(b.imp + exportDemandMonth(g).q, cd ? (cd.total - cd.cap) / 12 : 0), G = goodGap(g), left = Math.max(0, miss - (cd ? 0 : G.spare) - G.coming), n = clamp(Math.ceil(left / Math.max(1e-9, per)), 1, AFF.build), type = facilityTemplate(t), needs = Object.keys(inputsOf(FACILITIES[t])), raw = rawMissing(t);
      const txt = k => `Environ ${affQ(g, per * k)} par mois une fois ouvert${k > 1 ? 's' : ''}.${needs.length ? ` Il faudra ${affList(needs.map(g => affWhat(g)))}.` : ''}`;
      const src = raw.map(m => { const s = rawMaker(m), k = clamp(Math.ceil((inputsOf(FACILITIES[t])[m] || 0) * per / Math.max(1e-9, siteOutputMonth(FACILITIES[s]))), 1, AFF.build); return affBuild(facilityTemplate(s), k, { on: true, first: true, text: `Personne ne produit ${ofGood(m)} chez nous. ${FACILITIES[t].name} : quand ce chantier sera ouvert, sinon elle n’aura rien à travailler.` }); }).filter(Boolean); // la matière avant l'usine : on ne propose que le premier maillon qui manque
      if (raw.length) return src;
      const fill = G.pub > miss * 0.2 ? affStaff([g], true, `De quoi en sortir ${affQ(g, G.pub)} de plus par mois, sans rien bâtir.`) : null;
      return [fill, left > per * 0.2 && affBuild(type, 1, { x: n > 1 ? 'n' : undefined, on: !fill && n === 1, text: txt(1) }), left > per * 0.2 && n > 1 && affBuild(type, n, { x: 'n', on: !fill, text: txt(n) })];
    },
  },
  export: {
    subject: 'trade', ministry: 'commerce', with: 'foreign', sort: () => 'pros',
    check() { return Object.keys(GOODS).filter(g => !GOODS[g].well && !GOODS[g].fleet && !GOODS[g].migrants && !(state.hh && state.hh.coverage < 0.95 && g === 'food') && !activeAgreements().some(a => (a.lines || []).some(l => l.good === g)) && !state.missions.some(m => m.mandate && m.mandate.good === g)).map(g => ({ g, s: netSurplus(g) })).filter(x => x.s >= 1 && x.s * (GOODS[x.g].importPrice || 0) > RECOMMENDATIONS.importValueMonth).map(x => ({ key: 'export:' + x.g, prio: 45 + Math.min(20, x.s * GOODS[x.g].importPrice / 200), v: Math.round(x.s), d: { g: affWhat(x.g), q: affQ(x.g, x.s) } })); },
    title: a => `Vendre à l’étranger : ${a.d.g}`,
    open: ['le pays produit chaque mois {q} de trop.', 'nos entrepôts se remplissent de {g} que personne n’achète : {q} de plus chaque mois.', '{q} par mois cherchent un acheteur.'],
    cause: () => 'Ce surplus dort en stock. Vendu dehors, il ferait entrer de l’or.',
    worse: true,
    after: () => [['Bientôt', 'les prix baissent, et les producteurs réduisent leurs effectifs']],
    options(a) {
      const g = a.key.split(':')[1], P = buyerSearchPlan(g), known = P.countries.slice(0, 3);
      if (known.length) return known.map((c, i) => ({ ...affMission(c, 'sell', i === 0, `Il propose ${affQ(g, P.monthly)} par mois, à ${fmt(Math.round(P.price))} l’unité.`), label: `Un vendeur vers ${MARKETS[c].name}`, run: () => launchMission(c, { kind: 'sell', good: g, monthly: P.monthly, price: Math.round(P.price) }) }));
      return Object.keys(MARKETS).filter(k => MISSIONS[k] && !(state.marketFiles || {})[k]).slice(0, 2).map((k, i) => affMission(k, 'study', i === 0, 'Aucun pays connu n’achète ce bien : il faut d’abord aller voir.'));
    },
  },
  tech: {
    subject: 'output', ministry: 'research', sort: () => 'pros',
    check() { return hqBuilt('research') && teamsPossible() ? REC_GEN.research().filter(r => hqBuilt(techMinistry(r.key.split(':')[1]))).map(r => { const k = r.key.split(':')[1]; return { key: r.key, prio: 45, v: 0, d: { t: TECHS[k].name, s: FACILITIES[TECHS[k].type].name.toLowerCase(), e: techEffectText(TECHS[k].effect) } }; }) : []; },
    title: a => `Une amélioration à portée : ${a.d.t}`,
    open: ['mes chercheurs ont une piste : « {t} ». Effet attendu : {e}.', '« {t} » est à notre portée. {e} : voilà ce que nous pourrions en tirer.', 'on peut faire mieux avec les mêmes bras. « {t} » donnerait : {e}.'],
    cause: a => `Cela servirait tout de suite à des sites qui tournent déjà (${a.d.s}).`,
    after: () => [['Sans programme', 'la pratique y mènera peut-être, en bien plus d’années']],
    options(a) { const k = a.key.split(':')[1]; return [1, 2].filter(n => n <= Math.min(maxTeams(), teamsPossible())).map(n => { const P = programPlan(k, n, 'normal'); return { id: 'prog:' + n, x: 'prog', label: n > 1 ? 'Deux équipes' : 'Une équipe', when: `Résultat ${etaWeeksText(P.weeks)}`, cost: 0, month: P.cost / Math.max(1, P.weeks) * WEEKS_PER_MONTH, on: n === 1, text: `Coût estimé en tout : ${fmt(Math.round(P.cost))}.`, run: () => startProgram(k, n, 'normal') }; }); },
  },
  ground: {
    subject: 'land', ministry: 'mines', sort: () => 'pros',
    check() { const L = ministryActive('mines') ? openDeposits() : []; if (!L.length || !L.some(d => d.gain > 0)) return []; const R = prospectState().report; return [{ key: 'ground:' + L.length + ':' + idx(L[0].c.x, L[0].c.y), prio: R && state.day - R.day < 120 ? 64 : 50, v: L.length, d: { n: fmt(L.length), one: L.length > 1 ? 0 : 1, m: DEPOSITS[L[0].c.found].toLowerCase(), c: cityName(L[0].c), t: tonsText(depositLeft(L[0].c)) } }]; },
    title: a => a.d.one ? `Un gisement à ouvrir à ${a.d.c}` : `${a.d.n} gisements attendent leur mine`,
    openOf: (a, i) => a.d.one ? ['à {c}, le sol parle : {m}.', 'le gisement de {c} est sûr : {m}, {t}. Personne ne l’exploite.'][i % 2] : ['la carte est faite : {n} gisements sont sûrs, et personne ne les exploite.', 'nous savons ce que nous avons sous les pieds. {n} gisements attendent une décision.'][i % 2],
    open: ['', ''],
    cause: () => 'Je les ai classés : ce que le site gagnerait par mois, qui achèterait, et combien de jours de charrette le séparent du port.',
    after: () => [['En attendant', 'nous achetons dehors ce que nous avons peut-être sous les pieds']],
    options() { return openDeposits().filter(d => d.gain > 0).slice(0, 4).map((d, i) => { const b = affBuild(facilityTemplate(d.t), 1, { near: [d.c] }); return b && { ...b, id: `mine:${d.c.x}:${d.c.y}`, on: i === 0 && d.sold, label: `${FACILITIES[d.t].name} à ${cityName(d.c)}`, month: -d.gain, monthBy: 'le site', text: `${tonsText(depositLeft(d.c))}, ${fmt(depositSize(d.c).levels)} niveaux au plus, à ${fmt(Math.max(1, Math.round(d.days)))} jour${d.days >= 1.5 ? 's' : ''} du port ; ${d.client}.` }; }).filter(Boolean); },
  },
  region: {
    subject: 'land', ministry: 'mines', sort: () => 'pros',
    check() { const L = ministryActive('mines') && !prospectState().missions.length && !teamWhy() && state.day > 120 && !openDeposits().some(d => d.gain > 0 && d.sold) ? nextRegions() : []; return L.length && (L[0].use.length || !Object.keys(PROG.regions).some(regionMapped)) ? [{ key: 'region:' + L[0].R, prio: L[0].use.length ? 58 : 42, v: L.length, d: { r: theRegion(L[0].R), n: fmt(L.length), may: affList(L[0].may.map(d => DEPOSITS[d].toLowerCase())), use: affList(L[0].use.map(d => DEPOSITS[d].toLowerCase())) } }] : []; },
    title: a => `Cartographier ${a.d.r}`,
    open: ['nous bâtissons sur un sol que nous ne connaissons pas. Une mission de géologues peut parcourir {r}, d’un bout à l’autre.', 'personne ne sait ce que cache {r}. Je vous propose d’y envoyer des géologues.'],
    cause: a => `Le terrain peut donner : ${a.d.may}.${a.d.use ? ` Le pays en a déjà l’usage : ${a.d.use}.` : ''} Le calcaire et l’argile se voient au passage, case après case ; pour le reste, la mission étudie elle-même les meilleurs indices.`,
    after: () => [['Chaque équipe', 'prend un technicien (T) et quatre manœuvres (N) au pays'], ['Le prix', 'se paie chaque semaine, tant que la mission marche']],
    options() { return nextRegions().slice(0, 3).map((p, i) => ({ id: 'reg:' + p.R, x: 'region', on: i === 0, cost: 0, month: p.month, label: regionLabel(p.R), when: spanText(p.weeks), text: `${fmt(p.n)} cases, un mois par case et ${fmt(casePrice())} chacune. En tout : ${fmt(Math.round(p.map))}${p.hard ? ` à ${fmt(Math.round(p.max))}` : ''}. Peut donner : ${affList(p.may.map(d => DEPOSITS[d].toLowerCase()))}.`, run: () => startRegion(p.R) })); },
  },
  grantEnd: {
    subject: 'land', ministry: 'mines', sort: () => 'pros',
    check() { return grants().filter(g => g.status === 'run' && g.end - state.day < GRANT.warnDays && !g.asked).map(g => ({ key: `grantEnd:${g.id}:${g.end}`, prio: 60, v: g.n, d: { n: fmt(g.n), c: cityName(cellAt(g.x, g.y)), who: grantHolder(g), day: shortDate(g.end) } })); },
    title: a => `La concession de ${a.d.c} prend fin`,
    open: ['la concession de {c} s’arrête le {day}. {who} y tient {n} niveaux.', '{who} demande ce que nous ferons de {c} après le {day}.'],
    cause: () => 'À la fin d’une concession, les niveaux reviennent à l’État. Il peut aussi les laisser à la société, aux mêmes conditions.',
    after: () => [['Sans réponse', 'elle court un an de plus']],
    options(a) { const g = grantById(Number(a.key.split(':')[1])), f = g && state.facilities.find(f => f.grant === g.id && !f.ruin); return g ? [
      { id: 'renew', x: 'g', on: true, label: `La prolonger de ${fmt(GRANT.years)} ans`, when: 'À la fin', cost: 0, text: g.royalty ? `${fmt(g.royalty * 100)} % de ses ventes continuent d’aller au Trésor.` : 'Elle continue de ne rien verser au Trésor.', run: () => { g.end += Math.round(GRANT.years * 365.25); g.asked = false; return null; } },
      f && { id: 'take', x: 'g', label: 'Reprendre la mine', when: `Le ${shortDate(g.end)}`, cost: 0, text: `L’État paiera ses installations (environ ${fmt(Math.round(takeoverPrice(f)))}) et le fonds de roulement. La mine rejoint les ${ENTERPRISES[f.type].name}.`, run: () => { g.asked = true; g.take = true; return null; } }].filter(Boolean) : []; },
  },
  prices: {
    subject: 'trade', ministry: 'commerce', with: 'finance', sort: () => 'pros',
    check() { const f = inflationYear(); return f !== null && f > HOUSEHOLDS.inflationAlert ? [{ prio: 52, v: Math.round(f * 100), d: { f: fmt(Math.round(f * 100)) } }] : []; },
    title: () => 'La vie devient plus chère',
    open: ['en un an, les prix ont pris {f} %.', 'au marché, on ne parle que de cela : {f} % de hausse en un an.', 'une famille paie aujourd’hui {f} % de plus qu’il y a un an pour le même panier.'],
    cause() { const L = Object.values(BASKET).map(B => B.good || B.by).filter((g, i, A) => g && A.indexOf(g) === i).map(g => ({ g, b: goodMonth(g) })).filter(x => x.b.imp > x.b.prod); return L.length ? `Le panier dépend du large : ${L.slice(0, 3).map(x => affWhat(x.g)).join(', ')} s’y achète${L.length > 1 ? 'nt' : ''} surtout à l’étranger, fret et douane compris.` : 'La demande a grandi plus vite que ce que le pays met sur ses étals.'; },
    worse: true,
    after: () => [['Au 1er janvier', 'les salaires ne rattrapent que la moitié de la hausse']],
    options() { const r = customsRate(), imp = (state.tradeWeeks || []).reduce((t, w) => t + w.imp, 0) / Math.max(1, (state.tradeWeeks || []).length) * WEEKS_PER_MONTH; return [r >= 0.02 && { id: 'customs', label: `Douane à ${fmt(Math.max(0, r * 100 - 5))} %`, when: 'Dès le prochain navire', month: imp * Math.min(0.05, r), on: true, text: 'Les biens importés baissent ; le Trésor y perd.', run: () => { state.customsRate = Math.max(0, customsRate() - 0.05); return null; } }]; },
  },
};
// La mer et la forêt qu'on use plus vite qu'elles ne se refont, les ouvriers sans règle : trois affaires qui se règlent d'abord par une loi
Object.assign(AFFAIRS, {
  fish: {
    subject: 'land', ministry: 'agriculture', with: 'defense', sort: () => 'pros',
    check() { const C = chosenOption('agriculture', 'peche') === 'libre' ? fishedCells().filter(c => ['overfished', 'collapsed'].includes(fishStatus(c))) : []; if (!C.length) return []; const w = C.slice().sort((a, b) => fishOf(a).stock / fishOf(a).K - fishOf(b).stock / fishOf(b).K)[0], F = fishOf(w); return [{ prio: 54, v: Math.round(F.stock / F.K * 100), d: { de: affDe(cityName(w)), s: fmt(Math.round(F.stock / F.K * 100)), z: fmt(C.length) } }]; },
    title: () => 'La mer se vide',
    open: ['les pêcheurs {de} rentrent avec des filets légers : il reste {s} % du poisson.', 'on pêche plus vite que la mer ne se refait. Au large {de}, le banc est à {s} %.', 'les vieux pêcheurs ne reconnaissent plus leur mer. Au large {de}, il reste {s} % du banc.'],
    cause: () => 'Aucune loi ne limite la pêche : chacun prend ce qu’il peut, avant que le voisin ne le prenne.',
    worse: false,
    after: () => [['Sous la moitié du banc', 'chaque filet rapporte moins'], ['Sous le quart', 'le banc s’effondre, et la mer met des années à se refaire']],
    options: () => [],
  },
  woods: {
    subject: 'land', ministry: 'agriculture', with: 'defense', sort: () => 'pros',
    check() { const W = affWoods(); return W.length ? [{ prio: 53, v: Math.round(W[0].y * 10) / 10, d: { de: affDe(cityName(W[0].c)), pres: `près ${affDe(cityName(W[0].c))}`, Pres: `Près ${affDe(cityName(W[0].c))}`, y: W[0].y < 1.5 ? 'environ un an' : `environ ${fmtP(W[0].y)} ans`, z: fmt(W.length) } }] : []; },
    title: () => 'On coupe la forêt plus vite qu’elle ne pousse',
    open: ['à ce rythme, la forêt {de} sera rasée dans {y}.', 'j’ai marché une heure {pres} sans croiser un grand arbre. Il en reste pour {y}.', 'les bûcherons avancent, la forêt recule. {Pres}, il reste {y} de coupe.'],
    cause: () => 'La loi laisse couper ce qu’on veut. Une forêt rasée ne donne plus ni planches, ni charbon de bois.',
    worse: false,
    after: () => [['Quand il ne restera rien', 'l’exploitation ferme, et ses bûcherons cherchent ailleurs'], ['Ensuite', 'le bois vient de plus loin, donc plus cher']],
    options: () => [],
  },
  workers: {
    subject: 'jobs', ministry: 'economy', with: 'justice', sort: () => 'pros',
    check() { const S = justiceFounded() && !labourLaw() && voletWritten('economy.contrat') ? councilSituation('travail') : null; return S && S.lvl > 0 ? [{ prio: 52, v: Math.round(unemploymentRate() * 100), d: { w: fmtP(realWage('N')), u: fmtP(unemploymentRate() * 100) } }] : []; },
    title: () => 'Aucune loi ne protège un ouvrier',
    open: ['un ouvrier renvoyé le matin n’a rien le soir. Aucune loi ne dit le contraire.', 'on embauche à la voix et on renvoie d’un geste. Les ouvriers commencent à le dire tout haut.', 'j’ai demandé à voir un contrat de travail. On m’a répondu qu’il n’y en avait pas dans tout le pays.'],
    cause: a => a.v >= 8 ? `Avec ${a.d.u} % des actifs sans emploi, celui qui se plaint est remplacé dans l’heure.` : realWage('N') < WAGES_BASE.N * 0.95 ? `Un ouvrier n’achète plus que pour ${a.d.w} de ce que ${fmtP(WAGES_BASE.N)} payaient en 1860.` : 'Des gens sans papiers travaillent un quart moins cher, et tout le monde s’aligne sur eux.',
    after: () => [['Chaque mois', 'la colère monte chez ceux qui travaillent, et chez ceux qui attendent'], ['Au Conseil', 'le siège du Travail s’éloigne de vous']],
    options: () => [],
  },
});
// Les cases dont la forêt sera rasée dans moins de dix ans au rythme d'aujourd'hui, la plus proche de la fin d'abord : { c, y : années }
function affWoods() {
  if (chosenOption('agriculture', 'forets') !== 'libre') return [];
  const M = new Map();
  for (const f of state.facilities) if (f.type === 'logging' && !f.ruin && !hasRegrowth(f)) M.set(cellOf(f), (M.get(cellOf(f)) || 0) + ((f.workers || {}).N || 0) * haPerLogger(f));
  return [...M].filter(([c, ha]) => ha > 0 && forestHa(c) >= 1).map(([c, ha]) => ({ c, y: forestHa(c) / ha })).filter(x => x.y < 10).sort((a, b) => a.y - b.y);
}
// ---------- De la pièce à la loi : ce qu'un changement de loi ferait à cette affaire. Un seul texte de loi par pièce ----------
// Ce que chaque base de l'impôt rapporterait par mois, à l'économie d'aujourd'hui (impôt sur les revenus, capitation, foncier, douane)
function affTaxBase(o) {
  const E = householdEstimate(), opt = o ? FOUNDING_CHOICES.finance.base.options[o] : null, part = adminShare() * efficiency('finance'), T = state.tradeWeeks || [], imp = T.reduce((t, w) => t + w.imp, 0) / Math.max(1, T.length) * WEEKS_PER_MONTH, places = Object.values(state.places || {}).reduce((t, v) => t + v, 0);
  const x = opt || { capitation: fxA('capitation'), landTax: fxA('landTax'), landTaxPlace: fxA('landTaxPlace') }, rate = opt ? opt.taxRate ?? START.taxRate : state.taxRate, duty = opt ? opt.customsRate ?? TRADE_TAX.customs : customsRate();
  return E.taxable * WEEKS_PER_MONTH * rate * part + ((x.capitation || 0) * E.actives + (x.landTax || 0) * E.independents * indepHa() + (x.landTaxPlace || 0) * places) * part + imp * duty;
}
const affLicences = goods => { const m = chosenOption('commerce', 'imports'), n = licPending().filter(l => goods.includes(l.good)).length;
  return m === 'strict' ? ['impots', { 'commerce.imports': 'cas' }, 'Fin du rationnement des importations', 'Aujourd’hui, seule la moitié de chaque demande passe. Vous jugeriez de nouveau chaque licence.']
    : m === 'cas' && n ? ['impots', { 'commerce.imports': 'auto' }, 'Des licences sans attendre', `${fmtP(n)} demande${n > 1 ? 's' : ''} pour ces biens ${n > 1 ? 'attendent' : 'attend'} votre signature. Tout passerait d’office ; l’or sortirait sans contrôle.`] : null; };
const AFF_LAWS = {
  food: () => chosenOption('interior', 'foncier') !== 'titres' && householdEstimate().independents >= 1 && [['fonciere', { 'interior.foncier': 'titres' }, 'Des titres de propriété', 'Les cultivateurs récoltent 10 % de plus sur une terre à eux. Chaque nouveau site la rachètera 40 par hectare.']],
  cash() {
    const now = affTaxBase(null), cur = chosenOption('finance', 'base'), best = Object.keys(FOUNDING_CHOICES.finance.base.options).filter(o => o !== cur).map(o => [o, affTaxBase(o)]).sort((a, b) => b[1] - a[1])[0], opt = FOUNDING_CHOICES.finance.base.options, m = monthlyExpenses(), e = chosenOption('finance', 'emprunt');
    return [best && best[1] > now * 1.1 && best[1] - now > 100 && ['impots', { 'finance.base': best[0] }, `Changer d’impôt : ${opt[best[0]].name.toLowerCase()}`, `${COUNCIL_SHORT['finance.base'][best[0]]} Les taux repartent de ceux de la nouvelle loi.`, { month: now - best[1] }],
      e === 'investir' && ['finances', { 'finance.emprunt': 'libre' }, 'Emprunter aussi pour les dépenses courantes', 'Des bons à un an pourront payer jusqu’à trois mois de dépenses courantes.'],
      e === 'plafond' && levyRoom() < m && ['finances', { 'finance.emprunt': 'libre' }, 'Lever le plafond des emprunts', 'Plus de limite par an, à un point d’intérêt de plus.'],
      poolFree() < 500 && chosenOption('finance', 'reserve') === 'trois' && ['finances', { 'finance.reserve': 'un' }, 'Garder un mois d’épargne au lieu de trois', 'L’épargne commune pourra prêter davantage. Une mauvaise année la viderait plus vite.']];
  },
  vacant: () => immigPolicy() === 'qualifiee' ? [['nationalite', { 'interior.immigration': 'choisie' }, 'Rouvrir la porte aux non qualifiés', 'La loi n’accepte plus que des ouvriers formés. Vous choisiriez de nouveau, pays par pays.']]
    : immigPolicy() === 'choisie' && IMMIGRATION.countries.filter(o => !countryOpen(o)).length >= 2 && [['nationalite', { 'interior.immigration': 'ouverte' }, 'Ouvrir le pays à tous', 'Tous les canaux d’un coup, avec un effort d’accueil partout. Le Travail craindra pour les places et les salaires.']],
  unemp: () => immigPolicy() === 'ouverte' && [['nationalite', { 'interior.immigration': 'choisie' }, 'Choisir de nouveau qui entre', 'La loi tient tous les canaux ouverts. Sans la changer, aucun ne peut se fermer.']],
  mats: () => [affLicences(affMissing().map(x => x.g))],
  input: () => [affLicences(affShort().map(x => x.g))],
  prices: () => [chosenOption('commerce', 'imports') === 'strict' && affLicences([])],
  ground(a) {
    const c = state.cells[Number(a.key.split(':')[2])], now = chosenOption('economy', 'sousSol'); if (!c || !c.found || now === 'concessions') return []; // la clé dit combien de gisements, puis la case du meilleur
    return c.found === 'iron' ? [['ressources', { 'economy.sousSol': 'concessions' }, 'Laisser le privé ouvrir la mine', 'Le fer est réservé à l’État. Une société pourrait l’exploiter avec son argent, contre 10 % de ses ventes.']]
      : now === 'etat' && [['ressources', { 'economy.sousSol': 'mixte' }, 'Ouvrir le sous-sol au privé', 'Le fer reste à l’État. Pour le reste, une société peut creuser avec son propre argent.']];
  },
  fish: () => [['ressources', { 'agriculture.peche': 'repos' }, 'Fermer la mer en octobre', 'Un mois sans prise, pêcheurs payés quand même. Le banc se refait 30 % plus vite, sans gardes.', { on: true }], ['ressources', { 'agriculture.peche': 'quotas' }, 'Des quotas de pêche', 'Une prise maximale par case. Il y faut des gardes-pêche de la Défense, sinon la règle reste un papier.']],
  woods: () => [['ressources', { 'agriculture.forets': 'reglees' }, 'Des coupes réglées', '15 % de bois en moins, et une forêt qui recule deux fois moins vite. Il y faut des gardes forestiers.', { on: true }], ['ressources', { 'agriculture.forets': 'reserves' }, 'Un tiers de forêt en réserve', 'Un tiers de chaque forêt ne se coupe plus jamais. Il y faut aussi des gardes.']],
  workers: () => [['travail', { 'economy.contrat': 'ecrit' }, 'Un contrat écrit pour chacun', 'Un mois de salaire dû à l’ouvrier renvoyé. La loi ne vaut que là où passe l’inspection du travail.', { on: true }], ['travail', { 'economy.duree': 'douze' }, 'Douze heures, dès dix ans', 'Les sites inspectés produisent 2 % de moins, et la colère baisse un peu.'], ['travail', { 'economy.contrat': 'ecrit', 'economy.duree': 'douze' }, 'Les deux dans la même loi', 'Le contrat écrit et la journée de douze heures, en un seul texte.']],
  crime: () => justiceFounded() && prisons().length > 0 && justiceOpt('peines') !== 'prison' && [['penale', { 'justice.peines': 'prison' }, 'Punir par la prison', 'La prison est bâtie, mais la loi ne s’en sert pas. C’est la peine qui retient le plus de voleurs.']],
  jail: () => justiceOpt('detention') === 'libre' && [['penale', { 'justice.detention': 'mois' }, 'Un mois de garde, pas plus', 'Un suspect sort au bout d’un mois s’il n’est pas jugé. Les cellules se vident.']],
  graft: () => civil('recrutement') === 'proches' ? [['fonction', { 'interior.recrutement': 'diplome' }, 'Recruter sur diplôme', 'Les ministères cessent d’embaucher leurs proches : moins de corruption, partout et pour longtemps.']] : civil('paie') === 'basse' && [['fonction', { 'interior.paie': 'marche' }, 'Payer les agents comme ailleurs', 'Un agent mal payé se paie lui-même. La paie remonterait au niveau du marché.']],
};
function affLaws(a) {
  const F = AFF_LAWS[a.kind]; if (!F) return [];
  return (F(a) || []).filter(Boolean).map(([law, ch, label, text, o = {}], i) => { const L = lawLever(law, ch, label, text, !!o.on); return L && { ...L, id: `${L.id}:${i}`, x: 'law', month: o.month }; }).filter(Boolean);
}
// ---------- Ce que les situations comptent ----------
// Les biens qui manquent aux chantiers arrêtés et que personne n'a commandés : { g, q : ce qu'il faut, n : chantiers, ids }
function affMissing() {
  const M = {};
  for (const p of state.projects) {
    if (p.type === 'road' || p.status !== 'active' || p.working || p.hold || !p.blockMat) continue;
    for (const g of new Set(p.blockMat.map(x => x.good))) {
      if (GOODS[g].fleet || materialChain(g, depotById(p.depotId), p).stage !== 'none') continue;
      const x = M[g] || (M[g] = { g, q: 0, n: 0, ids: [] });
      x.q += Math.max(0, (p.materials[g] || 0) - (p.consumed[g] || 0)); x.n++; x.ids.push(p.id);
    }
  }
  return Object.values(M).map(x => ({ ...x, q: x.q - state.ships.filter(s => s.good === x.g && s.status !== 'done').reduce((t, s) => t + s.qty, 0) })).filter(x => x.q >= 1 && bestRoute(x.g)).sort((a, b) => b.n - a.n);
}
// Les intrants dont le pays n'a plus que deux semaines, sans arrivage en vue
function affShort() {
  const S = {};
  for (const f of state.facilities) if (!f.ruin) for (const g of Object.keys(inputsOf(FACILITIES[f.type], f))) { const w = siteInputWeek(f, g); if (w > 1e-6) { const x = S[g] || (S[g] = { g, week: 0, n: 0 }); x.week += w; x.n++; } }
  return Object.values(S).filter(x => physicalStock(x.g) < x.week * ALERTS.shortageWeeks && !state.ships.some(s => s.good === x.g && s.status !== 'done') && !GOODS[x.g].localOnly && bestRoute(x.g) && x.week * WEEKS_PER_MONTH >= 0.5).map(x => ({ ...x, month: x.week * WEEKS_PER_MONTH })).sort((a, b) => b.n - a.n);
}
// Les contrats que la fin du mois ne couvrira pas
function affContracts() {
  const dom = gameDate().getUTCDate(), w = Math.max(0, (30.44 - dom) / 7), owe = {};
  if (dom < ALERTS.lateFromDay) return [];
  for (const c of state.contracts) { const left = requiredVolume(c) - (c.monthDelivered || 0); if (left > 0.5) (owe[c.good] = owe[c.good] || []).push({ c, left }); }
  return Object.entries(owe).filter(([g, L]) => stockOwners(g).prod + localOutput(g) * w < L.reduce((t, x) => t + x.left, 0)).flatMap(([, L]) => L);
}
// Les cases habitées à l'étroit, sans bourg déjà en chantier sur place
const affTight = () => housingAlerts().map(a => { const [, x, y] = a.key.split(':'); return cellAt(Number(x), Number(y)); }).filter(c => !state.projects.some(p => p.type === 'town' && p.status === 'active' && p.x === c.x && p.y === c.y));
const affGrowing = w => state.projects.some(p => p.type === 'expand' && p.warehouseId === w.id && ['active', 'queued'].includes(p.status));
const affFull = () => warehouses().filter(w => !postByDepot(w) && stockTons(w) / (capacityOf(w) || 1) > 0.85 && !affGrowing(w)).sort((a, b) => stockTons(b) / capacityOf(b) - stockTons(a) / capacityOf(a));
const affQuays = () => allPorts().filter(P => { const d = depotById(P.depotId); return (P.satWeeks || 0) >= ALERTS.quayWeeks && portQuays(P) < quayLimit(P) && !state.projects.some(p => ['port', 'jetty', 'wildQuay'].includes(p.type) && p.x === d.x && p.y === d.y && ['active', 'queued', 'planned'].includes(p.status)); });
// Un chantier déjà commandé passe en tête de la file
const affFirst = (p, text) => ({ id: 'first:' + p.id, label: `« ${p.name} » en tête de la file`, when: 'Il démarre à la première place libre', on: true, text, run: () => moveInQueue(p, -1, true) || null });
const affMineOf = c => c.found ? { limestone: 'quarry', clay: 'clayPit', iron: 'ironMine', coal: 'coalMine' }[c.found] || null : null;
const affTechs = queued => { const n = clamp(Math.ceil(queued / 8), 1, 4); return { id: 'techs', label: `${fmt(n)} technicien${n > 1 ? 's' : ''} de plus`, when: 'Dès qu’on en trouve', month: n * WAGES.T, on: true, text: `${fmt(n)} chantier${n > 1 ? 's' : ''} de plus menés en même temps. Un technicien reste payé, avec ou sans chantier.`, run: () => { state.worksTechs = (state.worksTechs || 0) + n; updateLabor(); return null; } }; };
function affRecap(N) {
  const room = Math.floor(tresRescueRoom()), amount = Math.min(N.amount, room);
  return { id: 'recap', label: 'Renflouer la Société de distribution', when: 'Tout de suite', cost: amount || N.amount, on: true, why: amount > 0 ? '' : 'Le Trésor ne peut pas payer.', text: `Du capital, versé par le Trésor.${amount < N.amount && amount > 0 ? ` Il en faudrait ${fmt(N.amount)}.` : ''}`,
    run: () => { tresRescue(amount, 'Sauvetage de la Société de distribution'); state.snd.cash += amount; state.snd.capital += amount; state.snd.recapitalized += amount; state.pendingCapital += amount; addLog(`Le Trésor recapitalise la ${DISTRIBUTION.name} : +${fmt(amount)}.`); return null; } };
}

// ---------- Chaque semaine : ouvrir, suivre, éteindre ----------
const affSort = a => AFFAIRS[a.kind].sort(a);
const affMinistry = a => { const m = AFFAIRS[a.kind].ministry; return typeof m === 'function' ? m(a) : m; };
function affairsWeek() {
  const A = affState(), live = new Map();
  for (const kind in AFFAIRS) {
    let xs = [];
    try { xs = AFFAIRS[kind].check() || []; } catch (e) { console.warn('Affaire', kind, e); }
    for (const x of xs) live.set(x.key || kind, { ...x, key: x.key || kind, kind });
  }
  for (const k in A.quiet) if (A.quiet[k] <= state.day) delete A.quiet[k];
  // Un ministre méfiant prévient tard : une dépêche urgente attend, sauf celles qui arrêtent la partie
  A.seen = A.seen || {}; for (const k in A.seen) if (!live.has(k)) delete A.seen[k]; for (const k of live.keys()) A.seen[k] = A.seen[k] ?? state.day;
  const late = x => { const K = AFFAIRS[x.kind], m = affMinistry(x), t = loyaltyOf(m); if (K.sort(x) !== 'urgent' || x.key.includes(':') || (K.stop && K.stop(x)) || !BUREAUS.some(b => b.id === m && b.group === 'Ministères')) return false; return state.day - A.seen[x.key] < (t >= LOYALTY.high ? 0 : t < LOYALTY.low ? LOYALTY.late.low : LOYALTY.late.mid); };
  const slow = x => { const m = affMinistry(x); return AFFAIRS[x.kind].sort(x) === 'pros' && MINISTRIES[m] && state.day - A.seen[x.key] < (1 - crewShare(m)) * CREW.lateWeeks * 7; }; // le personnel manque : la note s'écrit plus tard
  A.open = A.open.filter(a => AFFAIRS[a.kind] && (live.has(a.key) || (a.miss = (a.miss || 0) + 1) < 2)); // deux semaines sans la situation : la pièce n'a plus d'objet
  for (const a of A.open) { const x = live.get(a.key); if (x) { a.miss = 0; a.v = x.v; a.d = x.d; a.prio = x.prio; } }
  const fresh = [...live.values()].filter(x => !A.quiet[x.key] && !A.open.some(a => a.key === x.key) && !late(x) && !slow(x)).sort((a, b) => b.prio - a.prio);
  const open = x => {
    const K = AFFAIRS[x.kind], sort = K.sort(x);
    A.open.push({ ...x, day: state.day, pick: [affPick('open:' + x.kind, K.open.length), affPick('bye:' + sort, AFF_BYE[sort].length), affPick('trend', 3)] });
  };
  for (const x of fresh.filter(x => AFFAIRS[x.kind].sort(x) !== 'pros')) {
    open(x);
    const K = AFFAIRS[x.kind];
    if (K.stop && K.stop(x) && typeof paraStopOn === 'function') paraStopOn('aff:' + x.key, `${K.title(x)} : la partie s’arrête sur la dépêche.`);
  }
  const pros = () => A.open.filter(a => affSort(a) === 'pros');
  if (state.day >= A.nextPros) { const x = fresh.find(x => AFFAIRS[x.kind].sort(x) === 'pros' && !pros().some(a => a.kind === x.kind)); if (x && pros().length < AFF.pros) { open(x); A.nextPros = state.day + AFF.prosEvery; } }
  affWorksWeek();
}
// Ce qu'une affaire dit et propose aujourd'hui ; gardé en mémoire tant que rien ne change (la page se redessine souvent)
let affMemo = null;
function affBuildPiece(a) {
  const stamp = [a.key, state.day, state.projects.length, state.ships.length, Math.round(state.treasury), state.missions.length, state.fxVersion || 0].join('|');
  if (affMemo && affMemo.stamp === stamp && affMemo.a === a) return affMemo.out;
  const K = AFFAIRS[a.kind], d = a.d || {}, sort = K.sort(a), last = affState().last[a.key], one = d.n === '1';
  const text = [`Monsieur le Gouverneur, ${affFill(K.openOf ? K.openOf(a, a.pick[0]) : K.open[a.pick[0] % K.open.length], d).replace(/(\S+)\(s\) (sont|n’ont|vont)/, (m, w, v) => one ? `${w} ${{ sont: 'est', 'n’ont': 'n’a', vont: 'va' }[v]}` : `${w}s ${v}`).replace(/\(s\)/g, one ? '' : 's')}`];
  let cause = ''; try { cause = K.cause(a); } catch (e) { cause = ''; }
  const no = t => t.replace(/ en (\S+) presque rien/g, ' n’en $1 presque rien').replace(/ de (?=(?!un |une |onze )[aeiouéè])/g, ' d’').replace(/ de (?=[AEIOUÉÈ][a-zà-ÿ])/g, ' d’'); // « nos sites n’en sortent presque rien », « les lots d’Uzola »
  text[0] = no(text[0]); cause = no(cause);
  if (last && K.worse !== undefined && state.day - last.day < 900) {
    const diff = (a.v - last.v) * (K.worse ? 1 : -1), rel = Math.abs(diff) / Math.max(1, Math.abs(last.v)), L = rel < 0.05 ? AFF_SAME : diff > 0 ? AFF_WORSE : AFF_BETTER;
    cause += ' ' + L[a.pick[2] % 3].replace('{m}', monthName(last.day)).replace(/ de (?=[ao])/, ' d’');
  }
  let options = []; try { options = [...K.options(a), ...affLaws(a)].filter(Boolean); } catch (e) { console.warn('Affaire', a.key, e); }
  for (const o of options) if (!o.why && o.cost > 0 && !o.build) o.why = affPay(o.cost);
  const out = { sort, title: K.title(a), text, cause, after: K.after(a), bye: (K.byes || AFF_BYE[sort])[a.pick[1] % (K.byes || AFF_BYE[sort]).length], options, foot: K.foot || '', none: typeof K.none === 'function' ? K.none(a) : K.none || '', with: K.with || null, sign: K.sign ? K.sign(a) : '', by: K.by || '', band: K.band || '', head: K.head || '', act: K.act || '', afterTitle: K.afterTitle || '', table: K.table ? K.table(a) : null, empty: K.empty || '', sum: K.sum ? K.sum(a) : null };
  affMemo = { stamp, a, out };
  return out;
}
// Donner l'ordre : chaque choix retenu passe par sa fonction ; reporter ; classer
function affDecide(key, what, ids = []) {
  const A = affState(), P = parapheurState();
  if (key === 'works') { const w = A.works, R = w && affWorksOptions(), errs = [], done = []; if (!w) return ['Cette pièce n’est plus là.']; for (const o of R.filter(o => ids.includes(o.id))) { const e = o.why || o.run(); if (typeof e === 'string') errs.push(e); else done.push(o.label); } affArchive({ no: (P.seen['aff:works'] || {}).no, ministry: 'works', subject: affWorksTitle(w), text: 'Point mensuel des chantiers.', day: w.day }, done, ['treasury', 'balance', 'unemp']); A.works = null; affMemo = null; return errs; }
  if (key === 'brief') { A.brief = null; return []; }
  const a = A.open.find(x => x.key === key);
  if (!a) return ['Cette pièce n’est plus là.'];
  const K = AFFAIRS[a.kind], B = affBuildPiece(a), errs = [], done = [], pros = B.sort === 'pros';
  if (what === 'order') {
    for (const o of B.options.filter(o => ids.includes(o.id))) { const e = o.why || o.run(); if (typeof e === 'string') errs.push(`${o.label} : ${e}`); else done.push(o.label); }
    affMemo = null;
    if (!done.length) return errs.length ? errs : ['Aucun choix n’est retenu.'];
  }
  { const m = affMinistry(a); if (B.sort === 'urgent' || pros) changeLoyalty(m, what === 'order' ? LOYALTY.follow : what === 'later' ? -LOYALTY.postpone / 2 : -LOYALTY.filed, what === 'order' ? 'vous avez suivi une de ses notes' : what === 'later' ? 'une de ses notes attend' : 'vous avez classé une de ses notes'); }
  A.open = A.open.filter(x => x !== a);
  if (K.closed) K.closed(a, what);
  A.last[a.key] = { v: a.v, day: a.day };
  A.quiet[a.key] = state.day + (what === 'later' ? AFF.quietLater : pros ? AFF.quietPros : what === 'order' ? AFF.quietOrder : AFF.quietFiled);
  if (what !== 'later') affArchive({ no: (P.seen['aff:' + a.key] || {}).no, ministry: affMinistry(a), subject: B.title, text: B.text.join(' ') + ' ' + B.cause, day: a.day }, done, affWatch(a));
  affMemo = null;
  return errs;
}
const affWatch = a => ({ food: ['food', 'treasury', 'discontent'], cash: ['treasury', 'balance'], vacant: ['vacancies', 'unemp', 'pop'], unemp: ['unemp', 'discontent'], housing: ['pop', 'discontent'], relation: ['relation:' + a.key.split(':')[1]], subst: ['stock:' + a.key.split(':')[1], 'price:' + a.key.split(':')[1]], export: ['stock:' + a.key.split(':')[1], 'treasury'] }[a.kind] || ['treasury', 'balance']);
function affArchive(p, done, watch) {
  paraArchive({ ...p, no: p.no || 0, genre: 'affair', proposal: 'Choisir parmi les leviers proposés.', watch }, done.length ? done.join(' ; ') : 'Classée sans suite');
  recordChoice(bureauName(p.ministry), `parapheur, ${p.subject.toLowerCase()} : ${done.length ? done.join(' ; ').toLowerCase() : 'classée'}`);
}

// ---------- Le point mensuel des chantiers, et ce qu'il faut savoir du mois ----------
const AFF_LOST = [[/matér|manque|entrepôt|stock/i, 'les matériaux'], [/ouvrier|bras|main-d|personnel/i, 'le manque d’ouvriers'], [/camp|vivres/i, 'les camps'], [/fonds|trésor|caisse|plafond/i, 'l’argent'], [/machine/i, 'les machines']];
// Les chantiers publics, bâtis par le corps des ouvriers ou confiés à une entreprise (26 décembre 2026 : le point du mois oubliait tous les marchés signés)
const worksOf = p => p.type !== 'segment' && !p.private && (publicWork(p) || !!p.btp || !!p.tender || !!p.await);
const corpsSpent = () => state.projects.reduce((t, p) => t + (worksOf(p) && !p.btp ? p.spent || 0 : 0), 0);
function affWorksWeek() {
  const A = affState(), M = A.month;
  M.lost = M.lost || {}; M.from = M.from ?? state.day;
  { const v = corpsSpent(); if (M.last !== undefined) M.paid = (M.paid || 0) + Math.max(0, v - M.last); M.last = v; }
  for (const p of state.projects) {
    if (!worksOf(p) || p.type === 'road' || p.status !== 'active' || p.working) continue;
    const mats = [...new Set((p.blockMat || []).map(x => x.good))], b = p.hold ? 'fonds' : p.blockers[0] || '', why = mats.length ? affWhat(mats[0]) : (AFF_LOST.find(([re]) => re.test(b)) || [0, 'd’autres causes'])[1];
    M.lost[why] = (M.lost[why] || 0) + 7;
  }
}
function affMonth() {
  const A = affState(), M = A.month, from = M.from ?? Math.max(0, state.day - 30), lost = Object.entries(M.lost || {}).sort((a, b) => b[1] - a[1]);
  const pub = state.projects.filter(worksOf), ended = pub.filter(p => p.status === 'done' && p.endDay >= from), done = ended.length, active = pub.filter(p => p.status === 'active'), queue = pub.filter(p => p.status === 'queued').length, stop = active.filter(p => !p.working && p.type !== 'road');
  if (done || active.length || queue) { const prev = M.queue; A.works = { day: state.day, month: monthName(state.day - 15), done, active: active.length, stopped: stop.length, queue, by: worksSplit(active, ended, stop, from), dq: prev === undefined ? null : queue - prev, lost, pick: affPick('works', 3) }; delete parapheurState().seen['aff:works']; }
  // Le reste des alertes, qu'aucune affaire ne porte, en une page à lire
  const skip = /^(famine|housing|cash|neg|short|pshort|blockmat|blockc|hold|queue|camp|requests|recs|wdos|pile|quay|late|risk|fund|rel|renew|offer|reserve|inflation|mandate|staffadj|export|imp:|unsold|pdrop)/;
  const L = computeAlerts().filter(a => !skip.test(a.key)).slice(0, 9).map(a => ({ t: a.text, go: a.go, l: a.level }));
  if (L.length) { A.brief = { day: state.day, month: monthName(state.day - 15), list: L }; delete parapheurState().seen['aff:brief']; }
  A.month = { lost: {}, from: state.day, queue, last: M.last };
}
// Le corps d'un côté, les entreprises de l'autre : en cours, finis, arrêtés, en retard sur la date du contrat, versé dans le mois, reste à payer, lots ouverts et sans preneur
function worksSplit(active, ended, stop, from) {
  const firm = p => !!p.btp, n = (L, f) => L.filter(p => firm(p) === f).length, wait = state.projects.filter(p => worksOf(p) && p.status === 'queued'), R = active.filter(firm), late = R.filter(p => state.day > p.btpDue), due = p => Math.max(0, fullPrice(p) * (p.btpShare ?? 1) - fullPaid(p));
  const names = {}; for (const p of late) { const a = btpBySite(p); if (a) names[a.name] = (names[a.name] || 0) + 1; }
  const near = stop.filter(p => (p.blockMat || []).length && p.blockMat.every(x => materialChain(x.good, depotById(p.depotId), p).stage !== 'none')).length, lack = stop.filter(p => (p.blockMat || []).length).length;
  const paid = allLots().filter(({ r }) => r.who !== 'prive').reduce((t, { L }) => t + (L.pays || []).reduce((s, [d, v]) => s + (d >= from ? v : 0), 0), 0);
  return { corps: { run: n(active, false), done: n(ended, false), stop: n(stop, false), wait: wait.filter(p => !p.tender && !p.await && !(p.noBid > state.day)).length, paid: (affState().month || {}).paid || 0, due: active.filter(p => !firm(p) && p.type !== 'road').reduce((t, p) => t + Math.max(0, projectPlan(p).total - (p.spent || 0)), 0) },
    firms: { run: R.length, done: n(ended, true), stop: n(stop, true), late: late.length, open: wait.filter(p => p.tender || p.await && !(p.noBid > state.day)).length, none: wait.filter(p => p.noBid > state.day).length, paid, due: R.reduce((t, p) => t + due(p), 0) }, lack, near, names: Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 3) };
}
const affWorksTitle = w => `Point des chantiers, ${w.month}`;
function affWorksText(w) {
  const tot = w.lost.reduce((t, x) => t + x[1], 0), top = w.lost[0], s = worksSlots(), n = v => fmt(v);
  const brake = !tot ? 'Aucun chantier en cours ne s’est arrêté ce mois-ci : c’est assez rare pour être dit.'
    : [`Nos chantiers ont perdu ${n(tot)} journées ce mois-ci. ${top[1] / tot > 0.5 ? 'Plus de la moitié tient à une seule cause' : 'La première cause'} : ${top[0]}.`, `${n(tot)} journées perdues en un mois, d’abord à cause de : ${top[0]}.`, `Ce qui nous a le plus freinés : ${top[0]} (${n(top[1])} journées sur ${n(tot)} perdues).`][w.pick] + (w.lost[1] ? ` Ensuite : ${w.lost[1][0]}.` : '');
  const cap = s.why === 'manque de techniciens' && w.queue ? `Nous avons ${n(s.techs)} technicien${s.techs > 1 ? 's' : ''} pour conduire les chantiers, et ${n(w.queue)} attendent leur tour.` : s.why && w.queue ? `${n(w.queue)} chantiers attendent : ${s.why}.` : '';
  const B = w.by, F = B && B.firms; const more = !B ? '' : [B.lack ? `Sur ${n(B.lack)} chantier${B.lack > 1 ? 's' : ''} sans matériaux, ${B.near >= B.lack ? 'tous attendent' : `${n(B.near)} attend${B.near > 1 ? 'ent' : ''}`} une livraison déjà en route ou un bien déjà dans le pays : changer d’entreprise n’y ferait rien.` : '', F.late ? `En retard sur la date promise : ${B.names.map(([k, m]) => `${k} (${n(m)})`).join(', ')}.` : ''].filter(Boolean).join(' ');
  const lead = B && w.queue && F.open + F.none === w.queue ? `${n(F.open)} chantier${F.open > 1 ? 's attendent' : ' attend'} des offres.` : w.queue === 0 ? 'La file est vide : nous pouvons prendre de nouveaux ouvrages.' : w.dq === null ? `Il reste ${n(w.queue)} chantier${w.queue > 1 ? 's' : ''} en file.` : w.dq > 0 ? 'Nous ouvrons plus de chantiers que nous n’en finissons : la file s’allonge.' : w.dq < 0 ? 'La file se vide : le rythme est le bon.' : 'La file ne bouge pas : ce qui sort est remplacé par ce qui entre.';
  return { brake, cap, lead, more };
}
function affWorksOptions() {
  const w = affState().works, s = worksSlots(), out = [];
  for (const x of affMissing().slice(0, 2)) out.push(affImport(x.g, x.q, true, `${fmt(x.n)} chantier${x.n > 1 ? 's repartent' : ' repart'}.`));
  { const N = state.projects.filter(p => worksOf(p) && p.status === 'queued' && p.noBid > state.day); if (N.length) out.push({ id: 'rebid', label: N.length > 1 ? `Rappeler les entreprises pour ${fmt(N.length)} chantiers sans preneur` : `Rappeler les entreprises pour « ${N[0].name} »`, when: 'Dès cette semaine', on: true, text: 'Un nouvel appel d’offres, sans attendre le délai prévu.', run: () => { for (const p of N) p.noBid = 0; return null; } }); }
  if (w.queue > 0 && s.why === 'manque de techniciens') out.push(affTechs(w.queue));
  if (w.queue > 0 && s.why === 'manque de budget') out.push({ id: 'bud', label: 'Budget complet des Travaux publics', when: 'Tout de suite', month: opexNeed('works') * (1 - budgetShare('works')), on: true, text: 'Tous nos techniciens seraient payés, donc au travail.', run: () => { setBudgetFull('works'); return null; } });
  if (w.queue > 0 && s.why === 'manque d’ouvriers') { const n = crewSize() * 2; out.push({ id: 'corps', label: `${fmtP(n)} ouvriers de plus au corps`, when: 'Au fil des embauches', month: n * WAGES.N, on: true, text: 'De quoi mener deux chantiers de plus.', run: () => { if (state.corpsDismissed) recallCorps(); state.corps.N = (state.corps.N || 0) + n; return null; } }); }
  for (const d of state.dossiers.filter(d => d.type === 'planOverrun' || d.type === 'planBlocked').slice(0, 3)) {
    const p = projectById(d.data.projectId), over = d.type === 'planOverrun';
    if (p) out.push({ id: 'dos:' + d.id, label: over ? `Finir « ${p.name} » malgré le surcoût` : d.title, when: over ? 'Le chantier continue' : 'Tout de suite', cost: over ? 0 : d.cost || 0, on: false, text: over ? 'Il coûte plus cher que prévu. Sans accord, il attend votre réponse.' : d.effect, run: () => parapheurDecide('dossier', d.id, 'accept') });
  }
  return out.filter(Boolean);
}
// ---------- Les rapports de fonctionnement : en septembre, avant le budget ; le correctif en janvier ----------
// Un rapport par ministère (avec ses portefeuilles), étalés sur septembre : ce qui était prévu au programme de l'année, ce qui est fait après
// huit à neuf mois, et ce que donnerait le 31 décembre si rien ne change (la pente suivie depuis la validation du programme, prolongée).
// Pas de rapport une année sans programme. Le 20 janvier, le Cabinet corrige : l'annoncé face au réel, ministère par ministère.
const AFF_REP = { month: 8, spread: 0, fixDay: 20, rows: 5, keep: 24 };
const yearDay = (y, m = 0, d = 1) => Math.round((Date.UTC(y, m, d) - Date.UTC(START.year, 0, 1)) / 86400000);
const affRound = v => !Number.isFinite(v) ? v : Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
const reportDesks = P => planDesks().filter(d => { const ms = portfoliosOf(d); return P.objectives.some(o => ms.includes(o.ministry)) || ms.some(m => ((P.budget || {}).by || {})[m]); });
function affReportsDay() {
  const A = affState(), d = gameDate(), y = d.getUTCFullYear(), dom = d.getUTCDate();
  A.reports = A.reports || [];
  if (d.getUTCMonth() === AFF_REP.month) {
    const P = planOf(y); if (!P || !P.launched || !P.exec) return;
    const D = reportDesks(P);
    D.forEach((desk, i) => { if (dom >= 1 + Math.floor(i * AFF_REP.spread / D.length) && !A.reports.some(r => r.year === y && r.desk === desk)) A.reports.push(affReport(desk, P)); });
    while (A.reports.length > AFF_REP.keep) A.reports.shift();
  }
  if (d.getUTCMonth() === 0 && dom === AFF_REP.fixDay) affCorrectif(y - 1);
}
function affReport(desk, P) {
  const ms = portfoliosOf(desk), X = P.exec, end = yearDay(P.year, 11, 31), el = state.day - yearDay(P.year), left = end - state.day, B = (P.budget || {}).by || {}, sum = f => ms.reduce((t, m) => t + (f(m) || 0), 0);
  const opx = sum(m => X.opex[m]), cap = state.projects.filter(p => statePaid(p) && ms.includes(p.ministry)).reduce((t, p) => t + (p.id in X.base ? (p.spent || 0) - X.base[p.id] : p.id >= X.maxId ? p.spent || 0 : 0), 0);
  const money = [['Fonctionnement', sum(m => (B[m] || {}).opex), opx, opx + sum(m => opexRunning(m)) * left / 30.44], ['Chantiers', sum(m => (B[m] || {}).capex), cap, el > 0 ? cap * (el + left) / el : cap]].filter(r => r[1] >= 1 || r[2] >= 1).map(r => ({ l: r[0], a: r[1] >= 1 ? fmt(Math.round(r[1])) : 'rien', b: fmt(Math.round(r[2])), c: fmt(Math.round(r[3])) }));
  const goals = P.objectives.map((o, i) => ({ o, i })).filter(x => ms.includes(x.o.ministry)).map(({ o, i }) => {
    const v = objValue(o), S = objDef(o), now = !!objMet(o, v);
    const say = x => S.unit === 'good' ? qtyLabel(o.arg, x) : objFmt(o, x); // le nom du bien est déjà dans le titre
    let c, st;
    if (S.sense === 'done') {
      const ps = (o.steps || []).map(s => projectById(s.projectId)).filter(Boolean), eta = ps.length && ps.every(p => p.eta) ? Math.max(...ps.map(p => p.eta)) : null;
      st = now ? 'tenu' : eta && eta <= end ? 'en voie' : 'manqué'; c = now ? 'fait' : eta && eta <= end ? 'fait' : 'pas fini';
    } else {
      const gone = state.day - (P.validatedDay ?? yearDay(P.year)), u = S.unit;
      let w = Number.isFinite(v) && Number.isFinite(o.base) && gone > 0 ? v + (v - o.base) / gone * left : v;
      if (u === '%' || u === 'points') w = clamp(w, 0, 100); else if (u !== 'money') w = Math.max(0, w);
      const then = !!objMet(o, w); st = then ? now ? 'tenu' : 'en voie' : now ? 'menacé' : 'manqué'; c = say(affRound(w));
    }
    return { i, l: objTitle(o), a: S.sense === 'done' ? 'achevé' : `${S.sense === 'max' ? '≤' : '≥'} ${say(o.target)}`, b: say(affRound(v)), c, st, why: st === 'manqué' ? objMissReason(o, false).replace(/^(?!«)/, objTitle(o).toLowerCase() + ' : ') : '' };
  });
  const prog = P.order.map(projectById).filter(p => p && ms.includes(p.ministry)), done = prog.filter(p => p.status === 'done'), ok = goals.filter(g => g.st === 'tenu' || g.st === 'en voie').length;
  const mood = !goals.length ? 'mid' : ok / goals.length >= 0.7 ? 'good' : ok / goals.length >= 0.35 ? 'mid' : 'bad';
  return { desk, year: P.year, day: state.day, money, goals, ok, prog: prog.length, done: done.map(p => p.name), wait: prog.filter(p => p.status === 'queued').length, stop: prog.filter(p => p.status === 'active' && !p.working).length, mood, pick: [affPick('rep:' + mood, 3), affPick('repdo', 3), affPick('repbrake', 3), affPick('repend', 3)], read: 0 };
}
const AFF_REP_T = {
  good: ['l’année se passe comme prévu, ou presque.', 'je peux vous rendre de bons comptes.', 'mes services ont tenu l’essentiel de ce que nous avions promis.'],
  mid: ['l’année est inégale : une partie de nos engagements avance, l’autre traîne.', 'je vous dois un tableau honnête, avec ses blancs.', 'nous avons fait la moitié du chemin, et il ne reste qu’un tiers de l’année.'],
  bad: ['l’année n’est pas bonne, et il vaut mieux le lire ici qu’au 31 décembre.', 'je ne vais pas maquiller ce rapport : nous sommes loin du programme.', 'nous avions trop promis, ou trop peu reçu. Sans doute les deux.'],
  brake: ['Ce qui nous a retenus : {w}.', 'Le retard a une adresse : {w}.', 'Nous avons buté là-dessus : {w}.'],
};
function affReportText(r) {
  const n = fmt, L = r.done, G = r.goals, miss = G.filter(g => g.st === 'manqué'), risk = G.filter(g => g.st === 'menacé'), months = Math.max(1, Math.round((r.day - yearDay(r.year)) / 30.44));
  const names = L.slice(0, 3).map(x => `« ${x} »`).join(', ') + (L.length > 3 ? ` et ${n(L.length - 3)} autre${L.length > 4 ? 's' : ''}` : '');
  const did = !r.prog ? 'Nous n’avions pas de chantier au programme : notre travail a été celui des bureaux et du terrain.' : r.prog === 1 ? L.length ? `Notre chantier du programme est livré : ${names}.` : 'Notre seul chantier du programme n’est pas fini.' : !L.length ? [`En ${n(months)} mois, aucun de nos ${n(r.prog)} chantiers du programme n’est fini.`, `Nous avions ${n(r.prog)} chantier${r.prog > 1 ? 's' : ''} au programme ; aucun n’est achevé à ce jour.`, `Sur ${n(r.prog)} chantier${r.prog > 1 ? 's' : ''} prévu${r.prog > 1 ? 's' : ''}, pas un n’est livré.`][r.pick[1]] : [`En ${n(months)} mois, nous avons fini ${n(L.length)} chantier${L.length > 1 ? 's' : ''} sur ${n(r.prog)} : ${names}.`, `${n(L.length)} des ${n(r.prog)} chantiers du programme ${L.length > 1 ? 'sont livrés' : 'est livré'} : ${names}.`, `Ce qui est debout aujourd’hui : ${names}. Le programme en comptait ${n(r.prog)}.`][r.pick[1]];
  const rest = r.prog === 1 && !L.length ? r.wait ? 'Il attend encore son tour dans la file.' : r.stop ? 'Il est ouvert, mais arrêté.' : '' : r.wait || r.stop ? `${r.wait ? `${n(r.wait)} attend${r.wait > 1 ? 'ent' : ''} encore ${r.wait > 1 ? 'leur' : 'son'} tour dans la file` : ''}${r.wait && r.stop ? ', ' : ''}${r.stop ? `${n(r.stop)} ${r.stop > 1 ? 'sont ouverts mais arrêtés' : 'est ouvert mais arrêté'}` : ''}.` : '';
  const why = [...new Set(miss.map(g => g.why).filter(Boolean).flatMap(w => w.split(' ; ')))].slice(0, 2).join(' ; ');
  const brake = why ? affFill(AFF_REP_T.brake[r.pick[2]], { w: why }) : 'Rien de grave ne nous a arrêtés cette année.';
  const end = !G.length ? 'Nous n’avions pas d’objectif chiffré cette année.' : `Si rien ne change, nous ${r.ok ? `tiendrons ${n(r.ok)} engagement${r.ok > 1 ? 's' : ''}` : 'ne tiendrons aucun engagement'} sur ${n(G.length)}.${miss.length ? ` ${miss.length > 1 ? 'Seraient manqués' : 'Serait manqué'} : ${miss.slice(0, 3).map(g => g.l.charAt(0).toLowerCase() + g.l.slice(1)).join(', ')}${miss.length > 3 ? ` et ${n(miss.length - 3)} autre${miss.length > 4 ? 's' : ''}` : ''}.` : ''}${risk.length ? ` À surveiller, car tenu aujourd’hui mais en recul : ${risk.slice(0, 2).map(g => g.l.charAt(0).toLowerCase() + g.l.slice(1)).join(', ')}.` : ''}`;
  return { open: AFF_REP_T[r.mood][r.pick[0]], did, rest, brake, end };
}
// Le correctif : ce que les ministères annonçaient en septembre, face au bilan du 31 décembre
function affCorrectif(year) {
  const A = affState(), F = ((state.yearReports || {}).plans || []).find(x => x.year === year), R = (A.reports || []).filter(r => r.year === year);
  if (!F || !R.length) return;
  const rows = R.map(r => {
    const G = r.goals.filter(g => F.objectives[g.i]), met = G.filter(g => F.objectives[g.i].met), said = g => g.st === 'tenu' || g.st === 'en voie';
    return { desk: r.desk, n: G.length, said: G.filter(said).length, real: met.length, lost: G.filter(g => said(g) && !F.objectives[g.i].met).map(g => g.l), won: G.filter(g => !said(g) && F.objectives[g.i].met).map(g => g.l) };
  }).filter(x => x.n);
  for (const r of R) r.read = r.read || state.day + 1; // jamais ouverts : ils restent au Cabinet, le correctif les remplace
  if (rows.length) { A.correctif = { year, day: state.day, rows }; delete parapheurState().seen['aff:correctif']; }
}
// Les dossiers que les affaires et le point des chantiers portent déjà : ils ne font plus une pièce à part
const affHides = d => d.type === 'planOverrun' || d.type === 'planBlocked' || Object.values(AFFAIRS).some(K => (K.absorbs || []).includes(d.type));
// Partie antérieure (SAVE_VERSION 79) : les camps en attente restent, les affaires se relèvent tout de suite
function migrateAffaires() {
  for (const p of state.projects) if (p.camp && p.camp.status === 'pending') decideCamp(p, true);
  state.dossiers = (state.dossiers || []).filter(d => d.type !== 'camp');
  addLog('Le parapheur est refait : une page par sujet, des dépêches et des notes qui se règlent sur place. Les alertes et les recommandations y sont rassemblées ; un camp de chantier reste jusqu’à ce qu’un bourg le remplace.');
}
