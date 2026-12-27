'use strict';
// Rasi – données de construction : réglages des bâtiments par nature (BUILDING), calculés une fois au chargement.


// Bâtiment et niveaux (design v3 « Agrandir un site », validé ; docs/V3_CHOIX_FONDATEURS.md). C = coût du gabarit d'avant,
// parc de stockage des sites primaires compris (matériaux au prix mondial, travail aux salaires). Un site neuf est un bâtiment
// prévu pour 10 niveaux (building × C) ; un niveau (+50 % de postes ; +300 t pour un entrepôt ou des docks) coûte un prix fixe
// (level × C) ; au-delà, une extension de 5 places coûte la moitié du bâtiment (extensionShare). Réglage : un site monté au
// niveau 5 coûte au total environ 60 % de la règle d'avant (C + 0,6 × C × niveau atteint, à chaque niveau).
// Compositions en valeur : wages = salaires, répartis entre qualifications comme dans le gabarit ; stone = la pierre du bâtiment,
// écrite en calcaire et convertie selon la case (stone ci-dessous) ; 'template' = la composition du gabarit lui-même. À ajuster en jouant.
const BUILDING = {
  size: 10,                  // un bâtiment est prévu pour 10 niveaux (EXPAND.maxLevelByType, WAREHOUSE_EXPAND.maxLevel)
  levelCostFrom: 10, levelCostStep: 0.1, // lot V4I-1 (point 5) : à partir du niveau 10, chaque niveau d'un site de production coûte 10 % de plus que le précédent (matériaux, main-d'œuvre, durée)
  extensionPlaces: 5,        // une extension ajoute 5 places (niveaux 11 à 15, puis 16 à 20…)
  extensionShare: 0.5,       // une extension coûte la moitié du bâtiment (matériaux et travail)
  maxMonths: 5,              // un site neuf prend au plus environ 5 mois : l'équipe grandit un peu s'il le faut
  // La pierre dépend de la nature du chantier, jamais du lieu : un bâtiment (ateliers, entrepôts, avec leurs niveaux et extensions)
  // se bâtit en briques, une infrastructure (ports, quais, docks, routes) en calcaire. Les chantiers sont écrits en calcaire ;
  // pour un bâtiment, il devient des briques à valeur égale (prix mondial : 1 t de calcaire, 5, vaut 1/6 de millier de briques, 30).
  stone: { building: 'bricks', infrastructure: 'limestone' },
  natures: {
    land:      { name: 'Terre', types: ['logging', 'palm', 'farm', 'ranch', 'cottonField'], building: 1.5, buildMix: { wages: 0.6, rawWood: 0.15, sawnWood: 0.1, tools: 0.15 },
                 level: 0.68, levelMix: { wages: 0.4, sawnWood: 0.3, tools: 0.3 } },          // défricher, planter
    mine:      { name: 'Carrières et mines', types: ['quarry', 'clayPit', 'ironMine', 'coalMine'], building: 2.5, buildMix: { wages: 0.6, rawWood: 0.15, sawnWood: 0.15, tools: 0.1 },
                 level: 0.72, levelMix: { wages: 0.3, sawnWood: 0.4, tools: 0.3 } },          // dix ouvriers de plus : étais, front de taille
    workshop:  { name: 'Ateliers', types: ['sawpit', 'charcoal', 'brickworks', 'limeKiln', 'cementWorks', 'bloomery', 'toolworks', 'cartwright', 'soapworks', 'slaughterhouse', 'dairyWorks', 'saltworks', 'curing', 'oilMill', 'weaving', 'tailor', 'fineTailor', 'tannery', 'pottery', 'furnitureWorks', 'applianceWorks'], stone: 'bricks', building: 3, buildMix: { wages: 0.45, stone: 0.25, sawnWood: 0.2, tools: 0.1 },
                 level: 0.3, levelMix: { wages: 0.1, sawnWood: 0.5, tools: 0.4 } },          // établis, hangars
    fishery:   { name: 'Pêcheries', types: ['fishery'], building: 1.5, buildMix: { wages: 0.4, sawnWood: 0.4, rawWood: 0.2 },
                 level: 0.68, levelMix: { wages: 0.1, sawnWood: 0.6, tools: 0.3 } },          // débarcadère, séchoirs ; la barque
    warehouse: { name: 'Entrepôts et docks', types: ['warehouse', ...RESERVE_STORE_TYPES], stone: 'bricks', building: 2, buildMix: 'template',
                 level: 0.7, levelMix: { wages: 0.15, sawnWood: 0.6, stone: 0.25 } },        // rayonnages, charpente
  },
};
// Le mortier (26 décembre 2026) : ce qui se bâtit en briques demande de la chaux, 1,5 t pour 8 000 briques (chaînes de l'auteur). Quand le pays sait faire du ciment et qu'il revient moins cher,
// les chantiers neufs en prennent la moitié du poids (mortarWeek, sim_production.js). switchAt, backAt : prix du ciment face à la chaux qu'il remplace ; keepDays : on ne change pas de mortier pour un prix d'un mois
const MORTAR = { lime: 0.19, cement: 0.5, switchAt: 0.9, backAt: 1.1, missWeeks: 8, keepDays: 365 };
const addMortar = M => { if (M.bricks > 0) M.lime = Math.ceil(M.bricks * MORTAR.lime - 1e-9); return M; };
// Calculé une fois au chargement : P.baseCost (C), P.levelSpec (un niveau), P.extensionSpec (une extension), et le gabarit
// lui-même devient le bâtiment (ses matériaux et son travail ; l'équipe au plus grandit si le chantier dépasse maxMonths).
{
  const value = P => Object.entries(P.materials).reduce((s, [g, q]) => s + q * GOODS[g].importPrice, 0)
    + Object.entries(P.labor).reduce((s, [q, l]) => s + l.monthMen * WAGES[q], 0);
  const halfUp = x => Math.ceil(x * 2 - 1e-9) / 2; // mois-hommes au demi-mois
  const compose = (P, total, mix, growTeam) => {
    if (mix === 'template') return { materials: Object.fromEntries(Object.entries(P.materials).map(([g, q]) => [g, Math.ceil(q * total / value(P) - 1e-9)])),
      labor: Object.fromEntries(Object.entries(P.labor).map(([q, l]) => [q, { monthMen: halfUp(l.monthMen * total / value(P)), max: l.max }])) };
    const materials = {}, labor = {};
    for (const [k, share] of Object.entries(mix)) {
      if (k === 'wages') continue;
      const g = k === 'stone' ? BUILDING.stone.infrastructure : k; // la pierre, écrite en calcaire ; les bâtiments la prennent en briques (stoneSpec)
      materials[g] = (materials[g] || 0) + Math.ceil(share * total / GOODS[g].importPrice - 1e-9);
    }
    // les salaires se répartissent comme dans le gabarit ; une qualification qui ne ferait pas un quart de mois passe aux N
    const wages = (mix.wages || 0) * total, lv = Object.entries(P.labor).map(([q, l]) => [q, l.monthMen * WAGES[q]]), lt = lv.reduce((s, x) => s + x[1], 0);
    let toN = 0;
    for (const [q, v] of lv) { const mm = wages * v / lt / WAGES[q]; if (q !== 'N' && mm < 0.25) { toN += wages * v / lt; continue; } labor[q] = { monthMen: mm, max: P.labor[q].max }; }
    if (toN) labor.N = { monthMen: (labor.N ? labor.N.monthMen : 0) + toN / WAGES.N, max: (P.labor.N || { max: 1 }).max };
    for (const q in labor) { labor[q].monthMen = halfUp(labor[q].monthMen); if (growTeam) labor[q].max = Math.max(labor[q].max, Math.ceil(labor[q].monthMen / BUILDING.maxMonths - 1e-9)); }
    return { materials, labor };
  };
  for (const n of Object.values(BUILDING.natures)) for (const k of n.types) {
    const P = PROJECTS[k], C = value(P);
    const build = compose(P, n.building * C, n.buildMix, true);
    if (n.buildMix === 'template') for (const q in build.labor) build.labor[q].max = Math.max(build.labor[q].max, Math.ceil(build.labor[q].monthMen / BUILDING.maxMonths - 1e-9));
    P.baseCost = C;
    P.stoneSwap = true; // chantier de bâtiment : sa pierre suit sa nature (briques pour un bâtiment, calcaire pour une infrastructure)
    if (n.stone) P.stoneKind = n.stone;
    P.levelSpec = compose(P, n.level * C, n.levelMix, false);
    P.extensionSpec = { materials: Object.fromEntries(Object.entries(build.materials).map(([g, q]) => [g, Math.ceil(q * BUILDING.extensionShare - 1e-9)])),
      labor: Object.fromEntries(Object.entries(build.labor).map(([q, l]) => [q, { monthMen: halfUp(l.monthMen * BUILDING.extensionShare), max: l.max }])) };
    P.materials = build.materials; P.labor = build.labor;
  }
}

// Les entreprises de travaux (24 décembre 2026, sim_btp.js) : règles de l'auteur (cellule de 1 T, 1 Q et 2 N pour trois projets d'une région ;
// une entreprise a 1 T par région pour 5 chantiers) ; versements, marges et tailles : valeurs de départ, à caler en jouant
const BTP = {
  cell: { Q: 1, N: 2, projects: 3 }, maxCells: 6, sitesPerT: 5, core: { T: 2, sites: 5 },
  tenderWeeks: 4, again: 8, askQueue: 6,        // réponses après 4 semaines ; sans réponse, on repasse 8 semaines plus tard ; la pièce au parapheur dès 6 chantiers en file
  pay: [0.3, 0.3, 0.4], latePerDay: 0.001, lateMax: 0.1, // à la signature, à la moitié, à la livraison ; 0,1 % du prix par jour de retard, 10 % au plus
  // Décisions de l'auteur, 25 décembre 2026 au soir : au-dessus de `from`, tout chantier du pays passe par un appel d'offres, public ou privé ; la marge va de 15 à 30 % ;
  // un marché public immobilise 80 % de son montant au compte Investissement dès son lancement
  from: 5000, hold: 0.8, tries: 2, waitMax: 26, payWait: 13, bookMax: 1500,
  lots: { small: { name: 'Petits', max: 10000 }, mid: { name: 'Moyens', max: 20000 }, big: { name: 'Grands', max: 50000 } }, lotSites: 5, lotCut: 0.01, lotCutMax: 0.04, // des ouvrages pareils font un marché, découpé en lots ; un lot de plusieurs ouvrages coûte un peu moins cher
  group: { max: 3, over: 20000, margin: 0.01, size: 1.5 }, // un consortium : trois entreprises au plus, quand le lot est gros ou que personne ne peut le prendre seul
  margin: { home: 0.17, workers: 0.2, margin: 0.27, productivity: 0.23 }, marginMin: 0.15, marginMax: 0.3, rivalCut: 0.015, loadUp: 0.06, homeUp: 0.05, usual: 1.2, // la marge baisse avec les concurrents, monte avec le carnet d'ici et celui de chez elle
  // Les entreprises d'ingénierie des autres pays (décision de l'auteur, 25 décembre 2026 au soir) : chacune a les deux métiers, vit d'abord chez elle (home : turn, ses travaux d'une année ; cash, sa caisse là-bas),
  // et demande un jour à s'installer (ask : année et mois), une pièce au parapheur. Celles de Bahari, d'Irin et de Visiwani sont là dès le départ (ATELIERS.founders). Agba et Aarin n'en ont pas
  guests: [
    { id: 'miji-nord', name: 'Wajenzi wa Kaskazini', origin: 'Miji du nord', profile: 'productivity', margin: 0.12, wage: 1, productivity: 1.15, cls: 2, ask: [1861, 3] },
    { id: 'miji-centre', name: 'Wajenzi wa Kati', origin: 'Miji du centre', profile: 'margin', margin: 0.2, wage: 1, productivity: 1, cls: 2, ask: [1861, 11] },
    { id: 'miji-sud', name: 'Mafundi wa Pwani', origin: 'Miji du sud', profile: 'workers', margin: 0.08, wage: 1.05, productivity: 1, cls: 2, ask: [1862, 7] },
    { id: 'irin-nord', name: 'Akọ́lé Àríwá', origin: 'Irin du nord', profile: 'productivity', margin: 0.16, wage: 1, productivity: 1.25, cls: 3, ask: [1870, 3] },
    { id: 'mashakiri', name: 'Wajenzi wa Mashakiri', origin: 'Mashakiri', profile: 'productivity', margin: 0.15, wage: 1, productivity: 1.1, cls: 2, ask: [1861, 7] },
    { id: 'ugwu', name: 'Ụlọ Nka Ugwu', origin: 'Ugwu', profile: 'margin', margin: 0.2, wage: 1, productivity: 1, cls: 2, ask: [1862, 3] },
    { id: 'baraka', name: 'Gidan Magina', origin: 'Baraka', profile: 'workers', margin: 0.12, wage: 1, productivity: 1, cls: 1, ask: [1862, 11] },
  ],
  askEvery: 60, askAgain: 730, // deux demandes à deux mois au moins d'écart ; refusée, elle redemande deux ans plus tard
  // Ce que chacune cherche (décision de l'auteur) : like, les ouvrages où elle baisse sa marge de cut ; floor, la marge sous laquelle elle ne travaille pas ailleurs ; top, ce que sa maison peut avancer au plus,
  // par quarts et par trimestre, d'un coup pour les deux qui ont fast ; jv : elle propose des sociétés communes de bourgs et de logements, jusqu'à top en portefeuille
  // Cinq profils (Charles, 26 décembre 2026, 12 h 46 à 13 h 02) : la bâtisseuse et la loueuse, les grands travaux d'Irin, l'industrielle de Miji du nord, la maison de métier
  kind: { bahari: 'build', mashakiri: 'build', 'miji-centre': 'rent', ugwu: 'rent', irin: 'grand', 'irin-nord': 'grand', 'miji-nord': 'plant', visiwani: 'craft', 'miji-sud': 'craft', baraka: 'craft' },
  kinds: {
    build: { name: 'Bâtisseuse', text: 'elle bâtit le plus possible de logements, d’entrepôts et de projets qui rapportent, et confie l’exécution aux entreprises d’ici', load: 0 }, // load : ce que son carnet plein ajoute à sa marge
    rent: { name: 'Loueuse', text: 'elle garde son argent libre et revend ses chantiers publics à des entreprises d’ici : elle gagne l’écart entre les deux prix' },
    grand: { name: 'Grands travaux', text: 'routes, rail, ports, conduites et usines lourdes ; les petits ouvrages ne l’intéressent pas', T: 4 },
    plant: { name: 'Industrielle', text: 'elle monte des usines ordinaires clé en main, et confie les murs aux entreprises d’ici' },
    craft: { name: 'Maison de métier', text: 'elle bâtit avec ses propres équipes, sans sous-traiter : plus chère, plus rapide, et ses techniciens s’installent après un an', margin: 0.03, load: 2, pace: 1.15, years: 1 },
  },
  resale: { gap: 0.06, home: 0.08, mach: 0.1 }, // mach : au-delà d'un dixième du prix en machines, une usine ne se revend pas à une entreprise d'ici
  heavy: 50000, whole: { from: 100000, cut: 0.03 }, // l'écart d'une loueuse, et la marge d'une locale à qui on revend un chantier : plus basse, elle n'a ni offre à gagner ni client à suivre ; une usine lourde ; un programme confié en un seul contrat, et ce que son prix baisse
  taste: {
    visiwani: { like: [], floor: 0.2, top: 200000 }, 'miji-centre': { like: [], floor: 0.2, top: 200000 }, ugwu: { like: [], floor: 0.2, top: 200000 },
    irin: { like: ['rail', 'road', 'port', 'iron', 'heavy'], floor: 0.27, top: 1000000, water: true }, 'irin-nord': { like: ['rail', 'road', 'port', 'iron', 'heavy', 'equip'], floor: 0.27, top: 200000 }, bahari: { like: ['home', 'build'], top: 500000, jv: true }, 'miji-sud': { like: ['plateau'], floor: 0.2, top: 200000 },
    baraka: { like: [], floor: 0.2, top: 200000 }, mashakiri: { like: ['home', 'build'], top: 1000000, fast: true, jv: true, water: true }, 'miji-nord': { like: ['plant', 'equip'], floor: 0.2, top: 1000000, fast: true, water: true },
  },
  tasteCut: 0.04, ironShare: 0.2, tasteName: { port: 'les ports', heavy: 'les usines lourdes', road: 'les routes', plant: 'les usines', rail: 'le rail', equip: 'les machines', iron: 'les ouvrages en fer et les conduites', build: 'les bâtiments', plateau: 'le plateau nord', home: 'les bourgs, les maisons et les conduites' },
  // Sa ligne directe : ce que son pays vend lui vient de chez elle. land, sea : le fret par tonne, sur terre jusqu'au port de Miji du centre puis par mer ; sans ces deux chiffres, la route de mer ordinaire de son pays
  // Elle vaut sans contrat ni accord : toutes les entreprises d'ingénierie importent depuis leur marché domestique (décision de l'auteur, 26 décembre 2026), au prix qui a cours chez elles. place : le fer qu'Irin veut placer, au prix du moins cher ; sa maison paie l'écart
  lines: { irin: { r: 'irin', land: 95, sea: 14, weeks: 7, place: ['iron'] }, 'irin-nord': { r: 'irin', land: 95, sea: 14, weeks: 7 }, 'miji-nord': { r: 'miji', land: 20, sea: 14, weeks: 4 }, 'miji-centre': { r: 'miji', land: 0, sea: 14, weeks: 3 }, 'miji-sud': { r: 'miji', land: 0, sea: 14, weeks: 3 },
    visiwani: { r: 'visiwani' }, bahari: { r: 'bahari' }, ugwu: { r: 'ugwu' }, baraka: { r: 'baraka' }, mashakiri: { r: 'mashakiri' } },
  home: { visiwani: { turn: 260000, cash: 60000 }, bahari: { turn: 900000, cash: 200000 }, irin: { turn: 1100000, cash: 220000 }, 'miji-nord': { turn: 520000, cash: 130000 }, 'miji-centre': { turn: 640000, cash: 180000 }, 'miji-sud': { turn: 380000, cash: 110000 }, 'irin-nord': { turn: 800000, cash: 180000 }, mashakiri: { turn: 1000000, cash: 250000 }, ugwu: { turn: 420000, cash: 110000 }, baraka: { turn: 200000, cash: 50000 } },
  homeRun: { grow: 0.015, fixed: 0.1, line: 0.5, keep: 8000, relMin: 30, years: 6 }, // croissance de ses travaux, frais fixes, part de sa caisse de là-bas qu'elle peut engager ici, ce qu'elle garde ici, relation minimale, cycle de ses commandes
  // Ce que les chantiers n'ont pas trouvé dans le pays, elle le fait venir elle-même et le garde en stock au port
  supply: { spare: 0.15, localWeeks: 8, localShare: 0.5, dear: 1.05, homeDear: 1.3, /* au-delà, elle achète au marché de Rasi plutôt que de faire venir de chez elle */ min: 250, cash: 0.8, everyDays: 28 },
  // Un ouvrage qui dépasse à lui seul `unique` part en lot unique : les entreprises s'entendent (jusqu'à uniqueGroup) et l'État signe au parapheur (décision de l'auteur, 25 décembre 2026)
  unique: 50000, uniqueGroup: 5,
  batch: 5, // un paquet : une commande de plusieurs ouvrages, signée en une fois, jusqu'à cinq fois la limite d'un lot (le plus grand, 50 000) ; l'entreprise le redistribue (règle de Charles, 26 décembre 2026)
  // Qui emporte un marché (décision de l'auteur, 25 décembre 2026) : le prix, l'indice de capacité, le carnet le plus léger, ou les trois ensemble (mix). Une offre à plus de `over` au-dessus de la moins chère ne gagne pas :
  // la plage des marges (15 à 30 %) ne doit écarter personne d'office. full : ce qui vaut tous les points d'un volet de l'indice (25 chacun)
  award: { over: 0.3, mix: { price: 0.5, power: 0.3, load: 0.2 }, full: { techs: 4, regions: 4, stores: 2, stockMonths: 1, sources: 3 },
    modes: { price: { name: 'Moins-disant', text: 'le prix le plus bas' }, power: { name: 'Plus capacitaire', text: 'le meilleur indice de capacité' }, load: { name: 'Carnet léger', text: 'le moins de travail en cours, à moyens égaux' }, mix: { name: 'Mixte', text: 'prix 50, capacité 30, carnet 20' } },
    clients: { etat: 'État', district: 'Districts', entreprise: 'Entreprises publiques', societe: 'Sociétés de l’État', agence: 'Agences' } },
  // L'argent des entreprises de travaux (25 décembre 2026) : un bon s'appuie sur un marché signé, au plus share de ce que le client doit encore ; les obligations, au plus notes de ce qu'elle vaut ; puis des parts, open au plus
  bons: { share: 0.6, rate: 0.06, min: 500, holders: 5 },
  capital: { notes: 0.5, min: 2000, keep: 6000, rich: 30000, open: 0.49, step: 0.2, worthMin: 8000, payout: 0.5 },
  // Une société commune de matériaux : use, la part de sa production de départ que ses associés consomment ; own, la part du projet mise en argent propre ; works, la part de cet argent mise par les entreprises de travaux
  // deux : un deuxième site quand ce que ses associés paient de transport en trop, sur un an, dépasse son prix étalé sur `payback` ans (27 décembre 2026)
  jv: { payback: 5, every: 182, use: 0.4, own: 0.5, works: 0.6, members: 3, small: 0.1, goods: { limestone: 'quarry', sawnWood: 'sawpit', bricks: 'brickworks', lime: 'limeKiln', tools: 'toolworks', iron: 'bloomery' } },
  // Un entrepôt de chantier : works, les ouvrages d'une région en un an ; days, la distance au port ; months, le stock visé ; cash, la part de sa caisse libre qu'elle y met
  // Trois sortes de marchés, et qui peut les prendre (décision de l'auteur, 25 décembre 2026) : les travaux aux entreprises de travaux, l'équipement aux ateliers, l'usine clé en main à une entreprise d'ingénierie
  // ou à un consortium travaux + atelier. equip, turnkey : la part des machines dans le prix. fit : semaines de pose. merge : marchés livrés ensemble avant une fusion ; quit : chance par an qu'un directeur parte ; seek : semaines pour le remplacer ; slow : le rythme de sa branche entre-temps
  eng: { kinds: { works: 'Travaux', equip: 'Équipement', turnkey: 'Clé en main' }, equip: 0.5, turnkey: 0.01, fit: 3, merge: 2, rel: 40, quit: 0.07, seek: [13, 26], slow: 0.6, keep: 3000, full: { halls: 6, stock: 2000, sites: 3, plants: 3 } },
  store: { every: 182, works: 4, days: 1, months: 1.5, cash: 0.3, members: 3 },
  // Une usine montée à trois (Charles, 26 décembre 2026) : ep, la part de l'Épargne dans l'argent propre ; big, la part d'une usine qu'une locale doit user pour tenir 60 % au lieu de 50 ; years, le temps de racheter l'Épargne
  trio: { ep: 0.7, big: 0.5, years: 8 },
  // L'entreposage, un métier (idem) : qui bâtit et gère, dans l'ordre ; years, le contrat ; rate, ce que le loyer rapporte ; min et lead, la part du gérant ; most, ce qu'un seul gérant peut tenir quand il y en a plus de trois
  storage: { kinds: ['build', 'plant', 'grand'], years: 10, rate: 0.1, min: 0.1, lead: 0.4, most: 0.5, one: 0.3 },
  // Les entreprises de travaux nées au pays (Charles, 26 décembre 2026) : years, l'ancienneté avant de partir à son compte (sa règle). Le reste, valeurs de départ : capital, own la part du fondateur ; size, son plus gros ouvrage au début ;
  // small, le plus petit chantier qu'elle prend, dear, ce que son client accepte de payer de plus que le devis ; sub : fee, sa part sur les salaires d'un chantier sous-traité, tech, ce qu'il prend à un technicien de l'étrangère face à un chantier mené en direct (règle de Charles), until, l'avancement au-delà duquel on ne le confie plus, fault, sa part d'une pénalité ; merge : shared, les biens tenus ensemble qui mènent à la fusion, premium, ce qu'un copropriétaire qui sort touche en plus de la valeur ; expat : des gens d'Irin, au plus une fois tous les years
  locals: { years: 2, capital: 6000, own: 0.3, size: 15000, every: 60, small: 600, dear: 1.35, keep: 1500, loanMonths: 60, closeMonths: 9, sub: { fee: 0.3, tech: 0.25, until: 0.1, fault: 0.3 }, jv: 0.03, store: { works: 3, days: 0.5, join: 2, every: 91 }, merge: { shared: 2, premium: 0.1 }, expat: { capital: 12000, people: 8, years: 3 } },
  // L'Office de construction (Charles, 27 décembre 2026) : days, un an après le début du pays ; months, les mois de paie de son capital, et ce qu'il garde toujours en caisse ; least, la part du capital sans laquelle il attend ; minT, maxT, topT : ses techniciens au moins, au plus au départ, et le plus haut plafond ;
  // margin, sa marge, sous celle du privé ; use, la part de la production d'un site qu'il doit user lui-même pour le bâtir ou le reprendre ; goods, dans quel ordre il cherche ses fournisseurs ; again, un refus vaut deux ans ; lossMonths, les mois de perte qui ouvrent sa restructuration ; botKeep, ce que garde en caisse une entreprise née de lui pour prendre un marché en concession ; cheap, il n'achète qu'une société qui produit à moins de cette part du prix du marché
  office: { days: 365, months: 3, least: 0.3, minT: 2, maxT: 10, topT: 60, margin: 0.1, use: 0.5, goods: ['bricks', 'limestone', 'sawnWood', 'lime'], again: 730, lossMonths: 6, botKeep: 1.1, cheap: 0.85 },
  margins: 1.15, ratio: 1.4, slack: 1.6, startWeeks: 8,                    // le délai promis : la durée au plus vite × 1,6, plus 8 semaines de matériaux
  sizes: [5000, 20000, 80000, Infinity], upEvery: 3, // la taille des ouvrages : trois livraisons à l'heure de suite pour passer au-dessus
  stallWeeks: 13, far: { Q: 350, T: 700, D: 1500 }, // ce que coûte par mois quelqu'un venu de l'étranger (Charles, 26 décembre 2026) : ils viennent librement, mais la facture gonfle
  men: { weeks: 4, idle: 6, reserve: 8, trip: { visiwani: 120, irin: 400, bahari: 520, 'irin-nord': 420, 'miji-nord': 160, 'miji-centre': 140, 'miji-sud': 140, ugwu: 200, baraka: 200, mashakiri: 560 } }, // les Q qu'elle fait venir quand aucun n'est libre : payés au prix d'un étranger (far), quatre semaines de voyage, repartis après six semaines sans chantier ; huit semaines de leur paie en caisse ; le voyage, aller et retour
  // son technicien vient de son pays, payé une fois et demie ; 13 semaines sans un sou : l'État reprend
  aid: { years: 3, max: 6, fee: 500, lateWeeks: 8, pay: { normal: { name: 'Le salaire normal', k: 1, relMin: 40, weeks: 8 }, over: { name: 'Une fois et demie le salaire', k: 1.5, relMin: 30, weeks: 0 } } },
};
