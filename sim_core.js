'use strict';
// Rasi – noyau de la simulation : outils (arrondis, formats, cases, aléa), objet d'état, avance du jour et tick hebdomadaire.

// sim.js – état du jeu, génération de la carte, boucle hebdomadaire, journal des choix, sauvegarde (le rendu est dans ui.js).

// ================= Outils =================
const S = MAP.size;
const idx = (x, y) => y * S + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < S && y < S;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Formateurs créés une seule fois (toLocaleString en recrée un à chaque appel, ce qui coûte cher dans les tableaux)
const NUM_FR = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
// Au centième quand le nombre n'est pas entier (productivités, tonnages, prix unitaires, pourcentages) ;
// au-delà de 1 000, à l'unité (sommes d'argent, grands tonnages) ; jamais « −0 »
const fmt = n => { const v = Math.abs(n) >= 1000 ? Math.round(n) : Math.round(n * 100) / 100; return NUM_FR.format(v === 0 ? 0 : v); };
// Texte venu de l'extérieur (saisi par le joueur, ou lu dans un fichier importé) : jamais interprété comme du HTML
const esc = t => String(t ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
// Personnes : toujours en entier (pas de demi-humain), partout, journal CSV compris
const fmtP = n => fmt(Math.round(n));
const fmtSigned = n => (fmt(Math.abs(n)) === '0' ? '' : n > 0 ? '+' : '−') + fmt(Math.abs(n));
const cellName = c => 'ABCDEFGHIJKLMNOPQRST'[c.x] + (c.y + 1);
// Revue de l'interface : une case reçoit un nom de lieu à sa première installation (premiers habitants ou premier bâtiment), et le garde.
// Syllabes des districts (inspiration yoruba, swahili…, jamais togolaise) ; un nom n'est porté que par une case.
function placeName(c) {
  if (!c) return '';
  if (c.place) return c.place;
  const S = DISTRICT.syllables, used = new Set(state.cells.map(x => x.place).filter(Boolean));
  const r = makeRng(state.seed * 4099 + c.x * 131 + c.y * 7 + 17), pick = a => a[Math.floor(r() * a.length)];
  let n = '';
  for (let i = 0; i < 60 && (!n || used.has(n)); i++) n = pick(S.start) + pick(S.end);
  for (let i = 2; used.has(n); i++) n = pick(S.start) + pick(S.end) + ' ' + ['', '', 'II', 'III', 'IV', 'V'][Math.min(i, 5)];
  return (c.place = n);
}
// Le nom et le code vont toujours ensemble (27 décembre 2026, demande de l'auteur) : « d’Uzola 2 (E16) » ; rang : le numéro d'un deuxième entrepôt ou site sur la même case
const dePlace = (c, rank = '') => { const n = placeName(c); return `${/^[AEIOUÉÈÊ]/.test(n) ? 'd’' : 'de '}${n}${rank} (${cellName(c)})`; };
const deOnly = c => { const n = placeName(c); return /^[AEIOUÉÈÊ]/.test(n) ? `d’${n}` : `de ${n}`; };   // sans le code : un nom de compagnie
const placeOf = c => c ? c.place || (cellAt(c.x, c.y) || {}).place || '' : '';
const atCell = c => placeOf(c) ? `à ${placeOf(c)} (${cellName(c)})` : 'en ' + cellName(c);             // « à Kilo (G17) », ou « en G17 »
const codeBeside = o => (o.name || '').includes(`(${cellName(o)})`) ? '' : ` <small>${cellName(o)}</small>`; // le code à côté d'un nom qui ne le porte pas
const placeLabel = c => placeOf(c) ? `${placeOf(c)} (${cellName(c)})` : c ? cellName(c) : '';      // « Kilo (G17) », ou le code seul
// Chaque semaine : les cases où quelqu'un s'est installé reçoivent leur nom
function namePlaces() {
  const at = new Set();
  for (const o of [...(state.facilities || []), ...(state.depots || []), ...(state.offices || []), ...(state.towns || [])]) if (o && o.x !== undefined) at.add(o.x + ',' + o.y);
  for (const c of state.cells) if (!c.place && isLandCell(c) && (c.pop > 0 || at.has(c.x + ',' + c.y))) placeName(c);
}
const cellAt = (x, y) => (inMap(x, y) ? state.cells[idx(x, y)] : null);
const isLandCell = c => c && c.terrain !== 'sea';

// Aléatoire déterministe (mulberry32)
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bruit de valeur lissé : grille de valeurs aléatoires interpolées, pas en cases
function makeNoise(rng, step) {
  const n = Math.ceil(S / step) + 2;
  const lattice = [];
  for (let i = 0; i < n * n; i++) lattice.push(rng());
  const v = (i, j) => lattice[j * n + i];
  const smooth = t => t * t * (3 - 2 * t);
  return function (x, y) {
    const gx = x / step, gy = y / step;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const fx = smooth(gx - x0), fy = smooth(gy - y0);
    const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * fx;
    const bot = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * fx;
    return top + (bot - top) * fy;
  };
}

// ================= État =================
let state = null;
const dateOf = day => new Date(Date.UTC(START.year, 0, 1 + day));
const frDate = month => { const F = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month, year: 'numeric' }); return { format: t => F.format(t).replace(/^1 /, '1er ') }; }; // « 1er janvier », pas « 1 janvier »
const DATE_SHORT = frDate('short');
const DATE_LONG = frDate('long');
// Une date hors de portée (échéance absurde, valeur manquante) s'affiche « — » au lieu de faire planter la page
const shortDate = day => { const t = dateOf(day); return isNaN(t.getTime()) ? '—' : DATE_SHORT.format(t); };
// « 1 caisse », « 12 caisses » : la table des biens écrit l'unité au pluriel ; un bien qui se compte à la pièce n'a pas de décimales à partir de dix
const unitOf = (good, q) => { const u = GOODS[good].unit; return Math.abs(q) < 2 && u.length > 2 ? u.replace(/[sx]$/, '') : u; };
const qtyLabel = (good, q) => `${fmt(isWholeGood(good) && Math.abs(q) >= 10 ? Math.round(q) : q)} ${unitOf(good, q)}`;
// Tonnes ↔ unités d'un bien (vivres en sacs de 100 kg, poisson en kg)
const tOf = (g, q) => q * GOODS[g].tons;
const qOf = (g, t) => t / GOODS[g].tons;
// Poids d'une cargaison quand le bien ne se compte pas en tonnes (outils : caisses de 50 kg)
const tonsNote = (good, q) => GOODS[good].unit === 't' || GOODS[good].migrants ? '' : ` (${fmt(q * GOODS[good].tons)} t)`;
// « 300 t de planches », mais « 5 charrettes à bœufs », « 1 équipe de 5 ouvriers qualifiés (Q) », et « 12 carrosses » ou « 3 peaux de bête » (le nom dit déjà l'unité)
const cargo = (good, q) => {
  const G = GOODS[good], name = G.name.charAt(0).toLowerCase() + G.name.slice(1);
  return G.fleet || G.migrants ? `${fmt(q)} × ${name}` : `${qtyLabel(good, q)}${name.startsWith(G.unit) ? name.slice(G.unit.length) : ' ' + ofGood(good)}`;
};

function addLog(msg) {
  state.log.unshift({ day: state.day, msg });
  if (state.log.length > 40) state.log.length = 40;
}

// ================= Boucle hebdomadaire =================
// L'horloge avance d'un jour ; tous les 7 jours, le tick hebdomadaire s'exécute
function advanceDay() {
  // Veille d'une semaine : on garde l'état, pour pouvoir la rejouer si elle s'interrompt sur une erreur
  if ((state.day + 1) % 7 === 0) { tickBackup = JSON.stringify(state); tickStep = 'début de semaine'; }
  state.day += 1;
  deliverArrivals();
  // Journal des choix : un relevé le premier jour de chaque mois, même sans choix du joueur (séries sans trou)
  if (gameDate().getUTCDate() === 1) recordChoice('Relevé mensuel', `relevé du ${shortDate(state.day)}`);
  if (gameDate().getUTCDate() === 1 && gameDate().getUTCMonth() === ANNUAL_PLAN.month) annualPlanOpen();
  if (gameDate().getUTCDate() === 1 && gameDate().getUTCMonth() === 0) { const P = planOf(planYearNow()); if (P && !P.launched) launchAnnualPlan(P); }
  parapheurDay();
  tutorDay(); // Commission de tutelle : demandes, rapport, avis
  councilDay(); // conseil local : sessions, sièges, promesses
  if (state.day % 7 === 0) tick();
  tresDay(); // le dernier jour du mois : la réserve du Trésor se refait (sim_tresor.js)
  if (state.day % 7 !== 0) { renderHud(); renderMap(); }
}

// Reprise après erreur : l'état d'avant la semaine, et l'étape en cours (lus par l'horloge, dans ui.js)
let tickStep = null, tickBackup = null;
// Les comptes d'une nouvelle semaine : ce qui s'est ajouté depuis la fermeture de la précédente (une partie d'avant le 23 décembre 2026 n'a pas de fermeture : zéro)
function openWeek(x, empty) {
  const w = x.week || {}, done = x.weekDone;
  if (done) for (const k in w) if (typeof w[k] === 'number') { const v = w[k] - (done[k] || 0); if (Math.abs(v) > 1e-9) empty[k] = v; }
  delete x.weekDone;
  return empty;
}
function tick() {
  auditMark('between');  //    ce qui a bougé entre deux semaines (décisions du joueur)
  state.week += 1;     // 1. la date a avancé jour par jour : compter la semaine
  const year = gameDate().getUTCFullYear();
  if (state.lastYear && year > state.lastYear) { yearlyChoiceReview(state.lastYear); stateWagesYear(); }
  if (!state.cpiBase) state.cpiBase = basketCost();
  if (gameDate().getUTCDate() <= 7) state.cpiHist = [...(state.cpiHist || []), { day: state.day, v: priceIndex(), w: state.wageIndex || 1 }].slice(-120);
  state.lastYear = year;
  //    les flux de la semaine (douane, quai, ventes…) ont été remis à zéro au dernier paiement
  if (state.gw && Object.keys(state.gw).length) state.goodsHist = [state.gw, ...(state.goodsHist || [])].slice(0, 4);
  state.gw = {}; stockRoll();
  rollSales();
  // Une semaine de comptes va d'une fermeture à l'autre : ce qui est livré et payé entre deux semaines (deliverArrivals, chaque jour) compte dans la suivante
  for (const t in state.enterprises) state.enterprises[t].week = openWeek(state.enterprises[t], emptyAccounts());
  for (const x of state.firms) x.week = openWeek(x, emptyAccounts());
  state.snd.week = openWeek(state.snd, { sales: 0, cogs: 0, purchases: 0 });
  // Chaque étape est suivie par l'audit de la monnaie : un écart dit où l'argent apparaît ou disparaît
  const steps = [
    ['namePlaces', namePlaces],           //    les cases habitées ou bâties reçoivent leur nom de lieu
    ['foundingWeek', foundingWeek],       //    fondation de l'État : ministères fondés à leur date, cérémonies
    ['updateDistricts', updateDistricts], //    districts : une case de 1 000 habitants prend les cases autour de lui
    ['techWeek', techWeek],               //    l'école : des Q sortent techniciens, des T rentrent diplômés
    ['defenseWeek', defenseWeek],         //    lot R13a : besoins de la Défense, plafond d'effectifs, recrutement de ses corps
    ['updateLabor', updateLabor],         //    marché du travail : postes de l'administration, actifs libres
    ['localEmployment', localEmployment], //    12 décembre 2026 : l'emploi et le chômage par case
    ['defenseAssign', defenseAssign],     //    lot R13a : agents présents de chaque corps, répartis selon les rangs
    ['corpsWeek', corpsWeek],             //    corps des ouvriers : rappels et recrutements, avec un délai
    ['pausesWeek', pausesWeek],           //    ministères en pause d'un mois : les chantiers reprennent
    ['worksCapWeek', worksCapWeek],       //    plafond annuel des Travaux publics : exercice, suspensions et reprises
    ['annualCapsWeek', annualCapsWeek],   //    lot R8 : plafonds annuels de la recherche et de la réserve stratégique : exercice
    ['annualPlanWeek', annualPlanWeek],   //    objectifs annuels : écran du 1er octobre, préparation, démarrage du programme au 1er janvier
    ['startQueued', startQueued],         //    file des Travaux publics : les chantiers en attente démarrent s'il y a de la place
    ['btpWeek', btpWeek],                 //    entreprises de travaux : appels d'offres, versements, techniciens prêtés
    ['advanceShips', advanceShips],       // 2. navires et caravanes d'importation
    ['immigrate', immigrate],             //    canaux d'immigration, fins de contrat
    ['progressMissions', progressMissions], //  missions commerciales : coût, retour avec des offres
    ['negotiationAnswers', negotiationAnswers], // réponses des partenaires aux contre-propositions
    ['foreignVisits', foreignVisits],     //    missions étrangères venues d'elles-mêmes
    ['roadsWeek', roadsWeek],             //    entretien des routes empierrées
    ['unloadPort', unloadPort],           // 3. déchargement au port
    ['mortarWeek', mortarWeek],           //    26 décembre 2026 : les chantiers neufs passent de la chaux au ciment, ou en reviennent
    ['coalWeek', coalWeek],               //    22 décembre 2026 : les ateliers passent au charbon minéral, ou en reviennent
    ['bourseWeek', bourseWeek],           //    lot V4A-1a : bourses de district : annonces des unités de production, appariement, contrats, besoins sans preneur
    ['centralesWeek', centralesWeek],     //    lot V4A-1c : les centrales (achat public, export) livrent, rapprochent leurs stocks, remboursent le Trésor
    ['exchangeWeek', exchangeWeek],       //    la Bourse paie ses gens sur ses commissions
    ['logistics', logistics],             // 4. logistique automatique : besoins, entrepôts, importations, exportations
    ['sndClearSites', sndClearSites],     //    la Société vide les sites de ce qui est à elle
    ['transportGoods', transportGoods],   //    les charrettes partent
    ['transportWeek', transportWeek],     //    société de transport : charretiers, achats de charrettes
    ['riverWeek', riverWeek],
    ['railWeek', railWeek],
    ['ateliersWeek', ateliersWeek],       //    12 décembre 2026 : les Ateliers et Chantiers (commandes publiques)               //    12 décembre 2026 : les compagnies de chemin de fer             //    12 décembre 2026 : la compagnie du fleuve (bateliers, chalands, prix)
    ['produce', produce],                 // 5. production locale et prospections
    ['wagesWeek', wagesWeek],             //    24 décembre 2026 : la surenchère entre employeurs, sur les postes restés vides cette semaine
    ['domesticPricesWeek', domesticPricesWeek], // prix intérieurs : l'offre locale face à la demande intérieure
    ['researchWeek', researchWeek],       //    recherche : apprentissage, programmes, modernisation des sociétés privées
    ['landWeek', landWeek],               //    espace : poisson qui se reconstitue, indépendants chassés
    ['residenceWeek', residenceWeek],     //    où vivent les gens : chacun va habiter près de son travail
    ['refugeeCampsWeek', refugeeCampsWeek], //  camps de réfugiés et familles installées : vivres de l'État (avant les ménages)
    ['reserveReleaseWeek', reserveReleaseWeek], //  lot R8 : réserve stratégique : déblocage (rupture, famine) avant les commerçants
    ['merchantsWeek', merchantsWeek],     //    commerçants : places, entrées et sorties, réassort, prix
    ['districtsWeek', districtsWeek],     //    lot A1 : districts : relevé du mois, marchés à bâtir
    ['households', households],           //    ménages : revenus, panier, achats chez les commerçants
    ['surveyJobsWeek', surveyJobsWeek],   //    l'Institut compte l'emploi (les mois de relevé)
    ['housingWeek', housingWeek],         //    logement : places bâties et entretenues sur l'épargne, abris du quai
    ['vacancies', () => { state.vacancyWeeks = vacancies().total >= 5 ? (state.vacancyWeeks || 0) + 1 : 0; }],
    ['workSites', workSites],             // 6. chantiers
    ['reserveBuyWeek', reserveBuyWeek],   //    lot R8 : la réserve stratégique achète au marché (une ligne de demande de plus)
    ['adminWeek', adminWeek],             //    lot R8 : l'administration achète des biens pour une part de son fonctionnement
    ['settleStateUse', settleStateUse],   //    rapprochement des stocks et de leurs propriétaires
    ['treasuryAdvances', treasuryAdvances], //  avances du Trésor aux entreprises à court de trésorerie, et remboursements
    ['firmsOverdraft', firmsOverdraft],   //    les sociétés privées à court empruntent à l'épargne
    ['processPrivateFinanceQueue', processPrivateFinanceQueue], // dossiers des investisseurs privés arrivés à échéance : versés ou refusés
    ['districtLoansWeek', districtLoansWeek], //  lot A2 : emprunts des districts, sur l'enveloppe de l'épargne, après les dossiers privés
    ['payDividends', payDividends],       //    dividendes du mois
    ['expansionProgramsWeek', expansionProgramsWeek], //  chantiers programmés par les répartitions annuelles, à leur échéance
    ['plantationsWeek', plantationsWeek], //  22 décembre 2026 : les jeunes forêts
    ['agenciesWeek', agenciesWeek],       //    22 décembre 2026 : les agences des grands programmes
    ['epWeek', epWeek],                   //    l'Épargne populaire paie ses gens
    ['poolYearWeek', poolYearWeek],       //    l'épargne populaire ferme son année : impôt, dividende, part réinvestie
    ['filieresWeek', filieresWeek],       //    la mémoire des productions, et les embauches votées au 1er janvier
    ['sharesWeek', sharesWeek],           //    ouvertures de capital : les offres arrivent au bout de trois mois
    ['debtJanuary', debtJanuary],         //    1er janvier : ce que chacun doit, départ de la limite d'emprunt de l'année
    ['leviesWeek', leviesWeek],           //    levées publiques arrivées au bout de leur mois : souscription, obligations
    ['payAndCollect', payAndCollect],     // 7. dépenses et recettes, dette, arrêt en cascade
  ];
  ledgerMark('between');
  goodsAuditMark('between');
  for (const [name, fn] of steps) { tickStep = name; fn(); auditMark(name); goodsAuditMark(name); ledgerMark(name); }
  for (const [name, fn] of [
    ['auditWeek', auditWeek],             //    audit de la monnaie : la semaine, et le mois quand il change
    ['producerCostsWeek', producerCostsWeek], // coût de revient des producteurs (8 dernières semaines) ; courbe des prix
    ['recordStats', recordStats],         //    statistiques de la semaine
    ['instituteWeek', instituteWeek],     //    l'Institut : embauches, mémoire des mois, relevé, pertes des producteurs
    ['cloudWeek', cloudWeek],             //    lot BV4-1 : registre de la partie en ligne (lecture seule ; rien sans connexion)
    ['alertsWeek', alertsWeek],           //    suivis des alertes (quai saturé, solde négatif)
    ['treasuryDefaultWeek', treasuryDefaultWeek], // défaut du Trésor : pause et Finances à l'entrée d'un épisode
    ['computeCoverage', computeCoverage], //    la couverture suit le budget de l'Intérieur
    ['updateMorale', updateMorale],       //    confiance des ministres, mécontentement
    ['checkThresholds', checkThresholds], // 8. seuils et dossiers des ministères
    ['recommendationsWeek', recommendationsWeek], // rapports spontanés des ministres (selon leur compétence)
    ['sndCapitalRecWeek', sndCapitalRecWeek], // le manque de capital de la Société de distribution (le Commerce)
    ['parapheurWeek', parapheurWeek],     //    lot BV4-4 : numéros des pièces, relevés des décisions à 3 et 12 mois
  ]) { tickStep = name; fn(); }
  for (const x of [...Object.values(state.enterprises), ...state.firms, state.snd]) x.weekDone = { ...x.week }; // les comptes de la semaine sont lus : la suite ira à la suivante (openWeek)
  tickStep = null;     //    la semaine est complète : plus rien à défaire
  tickBackup = null;
  render();            // 9. redessiner
}
