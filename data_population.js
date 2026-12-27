'use strict';
// Rasi – données de la population : salaires, ménages, groupes (Fondateurs, contractuels, migrants), corps des ouvriers,
// mécontentement, immigration, logement, qualifications et camps.


// Salaires mensuels par qualification (N = étalon)
// Le marché du travail (24 décembre 2026, décision de l'auteur) : plus d'indexation sur les prix. Chaque entreprise fixe ce qu'elle propose, par qualification.
const LABOR_MARKET = {
  step: 0.01,        // la surenchère : 1 % de plus par semaine tant qu'un poste est vide
  ease: 0.0025,      // et la baisse pour les nouveaux, quand les chômeurs sont là : un quart de point par semaine
  usualMin: 4,       // le prix habituel d'un district se lit sur quatre entreprises au moins, sinon avec les plus proches
  idle: 0.10,        // aucun poste vide et plus de 10 % de chômeurs dans la qualification : elle propose moins aux nouveaux
  keepShare: 0.9,    // jamais plus que 90 % de ce qu'un ouvrier lui rapporte, au prix moyen des douze derniers mois
  priceMonths: 12,
  above: 1.2,        // un Q ne descend pas sous 1,2 fois le salaire d'un N, un T sous 1,2 fois celui d'un Q, un D de même
  family: { workers: 2, uc: 2.8 }, // un N ne travaille pas pour moins que sa part des vivres de sa famille (deux travailleurs), au prix moyen de l'année
  far: 0.05,         // personne sans travail à une case du site : sa proposition vaut 5 % de moins (il faut déménager)
  gap: 0.03,         // on ne quitte son poste que pour au moins 3 % de mieux…
  move: 0.025,       // … et au plus 2,5 % des salariés changent d'employeur dans la semaine
  stateMax: 0.05,    // l'État (bureaux, chantiers, ports) revoit son barème en janvier : il rejoint le marché, au plus +5 % par an, jamais à la baisse
  stateHeads: 10,    // … pour une qualification dont les entreprises emploient au moins 10 personnes
};
const WAGES = { N: 100, Q: 160, T: 250, D: 400 };

// ---------- Ménages et commerçants (agrégés) ----------
// Les actifs sans emploi salarié sont des cultivateurs et artisans indépendants : revenu proche de l'étalon,
// en partie des vivres vendues au marché ; ce revenu informel n'est pas imposé (l'impôt porte sur les salaires et les bénéfices privés).
const HOUSEHOLDS = {
  ucActive: 1,                    // unités de consommation : 1 pour l'ouvrier d'un camp…
  ucDependent: 0.6,               // … 0,6 pour une personne à sa charge ; une famille de quatre compte pour 2,8 (LIVING.familyUC)
  foodNeedTPerUCMonth: 0.025,     // besoin en vivres : 300 kg par unité et par an (ration doublée par l'auteur, 14 décembre 2026) ; le reste de l'assiette est dans BASKET
  independentTPerHaMonth: 0.05,   // un indépendant récolte 0,6 t par hectare et par an ; la famille mange, le surplus se vend
  inflationAlert: 0.05,           // alerte « À surveiller » au-delà de 5 % d'inflation sur un an
  independentIncomeMonth: 100,    // revenu d'un indépendant
  independentFoodTMonth: 0.1,     // vivres qu'un indépendant vend au marché (t par mois)
};

// ---------- Le panier et le niveau de vie (25 décembre 2026, conception de l'auteur : « demande des ménages par étages », 13 et 14 décembre) ----------
// q : par unité de consommation et par an, au vital (niveau 1), puis aux tranches I à IV (niveaux 2, 4, 6, 8) ; good : le bien du jeu, et per : combien d'unités du jeu par unité du panier.
// Sans good, le bien n'existe pas encore : son argent va à l'épargne et sa demande compte comme non servie. dur : un bien qui dure (HOME_GOODS).
// price : prix de référence ; inland : à l'intérieur, multiplié (x) ou augmenté (add) ; eat : mangé au camp par ceux qui y vivent
const BASKET = {
  food:      { name: 'Vivres', unit: 'kg', fam: 'food', good: 'food', per: 0.01, price: 1.34, q: [300, 300, 290, 276, 256], eat: true }, // ration doublée (14 décembre)
  fish:      { name: 'Poisson frais', unit: 'kg', fam: 'protein', good: 'fish', per: 1, price: 2, q: [22, 22, 25, 28, 30], inland: { x: 0.3 }, eat: true },
  saltFish:  { name: 'Poisson salé ou fumé', unit: 'kg', fam: 'protein', good: 'saltFish', per: 1, price: 6, q: [0, 0, 0.5, 1, 1], inland: { add: 3 }, eat: true },
  meat:      { name: 'Viande', unit: 'kg', fam: 'protein', good: 'meat', per: 1, price: 3.5, q: [0, 4, 8, 13, 20], inland: { add: 2 }, eat: true },
  milk:      { name: 'Lait', unit: 'L', fam: 'protein', good: 'milk', per: 1, price: 0.67, q: [0, 1, 5, 12, 30], eat: true },
  dairy:     { name: 'Produits laitiers', unit: 'kg', fam: 'protein', good: 'dairy', per: 1, price: 8, q: [0, 0, 0, 0.5, 1.5], eat: true },
  palmOil:   { name: 'Huile de palme', unit: 'kg', fam: 'food', good: 'palmOil', per: 0.001, price: 1.7, q: [7, 7, 8.5, 10, 11], eat: true },
  salt:      { name: 'Sel', unit: 'kg', fam: 'food', good: 'salt', per: 1, price: 0.8, q: [3, 3, 3, 3.5, 3.5] },
  sugar:     { name: 'Sucre', unit: 'kg', fam: 'drink', price: 3, q: [0, 0.5, 2, 5, 10] },
  palmWine:  { name: 'Vin de palme', unit: 'L', fam: 'drink', price: 0.2, q: [0, 15, 25, 30, 20], inland: { x: 0.6 } },
  beer:      { name: 'Bière', unit: 'L', fam: 'drink', price: 0.4, q: [0, 0, 5, 15, 25] },
  rum:       { name: 'Rhum', unit: 'L', fam: 'drink', price: 2, q: [0, 0, 0.5, 1.5, 2] },
  kola:      { name: 'Cola', unit: 'kg', fam: 'drink', price: 1.5, q: [0, 1, 1.5, 2, 2] },
  tobacco:   { name: 'Tabac', unit: 'kg', fam: 'drink', price: 3, q: [0, 0.5, 1, 1.5, 2] },
  coffee:    { name: 'Café', unit: 'kg', fam: 'drink', price: 3, q: [0, 0, 0.2, 1, 2.5] },
  soap:      { name: 'Savon', unit: 'kg', fam: 'home', good: 'soap', per: 0.001, price: 0.6, q: [2.5, 2.5, 2.8, 3.2, 3.6] },
  clothes:   { name: 'Habits', unit: 'tenues', fam: 'home', good: 'clothes', per: 1, price: 8.5, q: [2, 2, 3, 4, 5] },
  pottery:   { name: 'Poterie', unit: 'pièces', fam: 'home', good: 'pottery', per: 1, price: 0.6, q: [1, 1, 1.5, 2, 2] },
  rawWood:   { name: 'Bois de chauffe', unit: 't', fam: 'fuel', good: 'rawWood', per: 1, price: 8, q: [0.43, 0.43, 0.35, 0.25, 0.15] },
  charcoal:  { name: 'Charbon de bois', unit: 't', fam: 'fuel', good: 'charcoal', per: 1, price: 150, q: [0, 0, 0.02, 0.05, 0.09] },
};
// Les biens qui durent (chaînes de l'auteur, 16 décembre 2026) : la part des familles qui en ont monte en S avec le niveau (mid : la moitié en a ; slope : la pente) ;
// own : combien en a une famille équipée, aux niveaux 1, 2, 4, 6, 8 ; life : années ; raw : la part que la famille fait elle-même, avec des planches et du bois brut.
// Le panier reçoit ce qu'il faut remplacer chaque année ; la première fois s'ajoute à l'achat (sim_niveau.js)
const HOME_GOODS = {
  furniture:   { name: 'Meubles', price: 61, mid: 4.5, slope: 1.2, own: [2, 2, 4, 6, 9], life: 15, raw: [0.9, 0.9, 0.6, 0.3, 0.1] },
  appliances:  { name: 'Appareils du foyer', price: 32, mid: 6.5, slope: 1.2, own: [1, 1, 1.5, 2.5, 4], life: 10, raw: [0.9, 0.9, 0.6, 0.3, 0.1] },
  fineClothes: { name: 'Habits de fête', price: 75, mid: 6, slope: 1, own: [1, 1, 2, 4, 6], life: 5, raw: [0, 0, 0, 0, 0] }, // deux adultes par famille
};
const LIVING = {
  familySize: 4, familyUC: 2.8, uc: 0.7,     // une famille : quatre personnes, 2,8 unités de consommation
  home: [5, 10, 20, 40, 70],                 // logement, par famille et par mois, aux mêmes niveaux ; suit le prix du bois, puis des briques
  equipYears: 3,                             // une famille qui monte s'équipe en trois ans
  services: [0, 2.7, 7.2, 18, 43.2],         // artisans, porteurs, marchandes : payés aux indépendants
  roof: { none: 3, wood: 5 },                // en ville : sans logement, une famille ne vit pas au-dessus de 3 ; dans une maison en bois, pas au-dessus de 5 (Charles, 27 décembre 2026)
  prudence: 0.1,                             // un dixième du revenu reste de côté
  up: 0.1, down: 0.2, smooth: 0.25,          // par mois : on monte d'un dixième au plus ; l'épargne vide, on descend de deux dixièmes ; le revenu se lit sur un mois
  warm: 8,                                   // une sorte de famille qui apparaît prend son niveau d'après ses huit premières semaines
  reserveWeeks: 8,                           // l'épargne qu'une famille peut prendre dans la semaine : un huitième de sa part
  least: 0.6,                                // la faim : jamais moins de 60 % de la ration dans son calcul
  fishFloor: 0.7, coastCells: 4,             // sur la côte, 70 % du poisson ne se remplace pas ; la côte : à 20 km de la mer au plus
  ownersMax: 0.3,                            // les familles des patrons et des commerçants : au plus trois familles de fondateurs sur dix
  grief: 10, griefMax: 25,                   // colère visée : 10 points par niveau perdu en un an, 25 au plus
  bands: [{ to: 1, name: 'Faim', color: '#d9a79c' }, { to: 2, name: 'Survie', color: '#e2c39a' }, { to: 4, name: 'Modeste', color: '#ead9a8' }, { to: 6, name: 'Confortable', color: '#d3d9b4' }, { to: 8, name: 'Aisé', color: '#b3c8b0' }, { to: 10.01, name: 'Riche', color: '#9db8c6' }],
  types: { WW: ['Famille N', 'deux salaires'], WF: ['Famille N, un champ', 'un salaire et un champ'], FF: ['Cultivateurs', 'deux champs'], one: ['Famille N, un seul travail', 'l’autre cherche'], none: ['Famille sans travail', 'ni salaire ni champ'], Q: ['Famille Q', 'un Q et un N'], T: ['Famille T', 'un T et un N'], D: ['Famille D', 'un D et un N'], P: ['Patrons et commerçants', 'des bénéfices en plus'], S: ['Contractuel seul', 'il envoie 30 % au pays'] },
};
// Les services de la ville (25 décembre 2026, sim_services.js). split : ce que les familles paient à chaque gamme, aux niveaux 1, 2, 4, 6, 8
const URBAN = {
  ranges: {
    // crew : l'équipe ; full : ce qu'elle encaisse par mois quand elle travaille tout son temps ; buy : la part qui part en fournitures ; needs et kit : ce qu'elle achète, en parts ; capital : pour s'installer
    N: { name: 'Petits services', who: 'porteurs, lavandières, cuisine de rue, gardiens', crew: { N: 1 }, full: 140, buy: 0.15, needs: { food: 0.4, charcoal: 0.35, soap: 0.25 }, kit: { pottery: 1 }, capital: 10 },
    Q: { name: 'Métiers de la ville', who: 'coiffeurs, tailleurs, réparateurs, gargotes, logeurs', crew: { Q: 1, N: 1 }, full: 400, buy: 0.2, needs: { cloth: 0.4, tools: 0.35, sawnWood: 0.25 }, kit: { tools: 0.5, furniture: 0.5 }, capital: 150 },
    T: { name: 'Services de savoir', who: 'soigneurs, comptables, photographes, petites écoles', crew: { T: 1, Q: 1, N: 2 }, full: 910, buy: 0.2, needs: { soap: 0.3, furniture: 0.35, appliances: 0.35 }, kit: { furniture: 0.6, appliances: 0.4 }, capital: 500 },
  },
  split: { N: [1, 1, 0.65, 0.4, 0.25], Q: [0, 0, 0.35, 0.45, 0.4], T: [0, 0, 0, 0.15, 0.35] },
  reach: 2,                // les clients d'une ville vivent à deux cases au plus
  rush: 1.25,              // une équipe débordée fait un quart de plus, pas davantage
  firmShare: 0.02,         // les sociétés paient leurs comptes : 2 % de leur masse salariale
  floor: 0.5,              // sans champ ni poste, on s'accroche à un petit métier tant qu'il rapporte la moitié d'un salaire
  first: 3, grow: 0.12, quit: 0.1, fromLand: 0.1, // par mois : la part des places à prendre qui se remplit (au moins 3), les départs, la part des cultivateurs qui se décident
  smooth: 0.15, keepWeeks: 2, kitWeeks: 8,
};
// Qui travaille : la moitié des habitants (décision de l'auteur, 14 décembre 2026). Hommes 95 %, femmes 80 %, adolescents 70 %
const WORK = { partner: 0.75, teens: 0.7, teenAge: 14, grown: 0.58 }; // partner : adultes à charge qui prennent un travail ; grown : ceux qui ne travaillaient pas à 14 ans et commencent à 18

// ---------- Population en groupes et marché du travail (jalon 8) ----------
// Chaque groupe : actifs par qualification, personnes à charge, épargne, mécontentement.
const GROUP_DEFS = {
  founders: { name: 'Fondateurs', ethnicity: 'Adjedji', note: 'surtout N et Q, quelques D' },
  contract: { name: 'Travailleurs sous contrat', ethnicity: 'Wavisiwani', note: 'N, hommes seuls' },
  migrants: { name: 'Migrants du continent', ethnicity: 'Wakulima', note: 'N, familles nombreuses' },
};
// Lot R6 : démographie. Naissances et décès ordinaires pour les groupes qui s'installent (les contractuels, de passage, n'en ont pas) ;
// les enfants sont rangés par année d'âge (0 à 17 ans) dans chaque groupe et deviennent des actifs N à l'âge actif (au 1er janvier).
// Deux tiers des personnes à charge sont des enfants (un actif, une femme, deux enfants), répartis également sur les âges ; le tiers restant
// (conjointes, anciens) reste à charge.
const DEMOGRAPHY = {
  birthRate: 0.04,           // naissances par an, sur la population du groupe
  deathRate: 0.011,          // décès de l'âge et du reste, par an ; les maladies, les naissances et les accidents sont comptés à part (MED, sim_sante.js)
  groups: ['founders', 'migrants'],
  adulthoodAge: 18,          // à cet âge, la cohorte devient des actifs N du groupe
  childShare: 2 / 3,         // part des personnes à charge qui sont des enfants (au départ et pour toute famille qui arrive)
  historyYears: 20,
};
// Les 800 colons de 1860 : 200 actifs, 600 personnes à charge, et l'épargne apportée
const START_GROUPS = {
  founders: { actives: { N: 168, Q: 20, T: 5, D: 7 }, dependents: 600, savings: 200 * 300 }, // 200 actifs pour 800 colons ; épargne : 3 mois de revenu N par actif (60 000)
  contract: { actives: { N: 0, Q: 0, T: 0, D: 0 }, dependents: 0, savings: 0 },
  migrants: { actives: { N: 0, Q: 0, T: 0, D: 0 }, dependents: 0, savings: 0 },
};
// Travail indépendant : les terres et ateliers autour des lieux habités. Au-delà, les actifs sans emploi sont au chômage.
// (lot 4 : les places d'indépendants sont les hectares libres des cases habitées, voir SPACE)
// Corps des ouvriers de chantier, employé par les Travaux publics : effectif voulu au départ.
// Il est payé au chantier : seuls les ouvriers qu'appellent les chantiers publics en cours touchent un salaire ; les autres
// restent inscrits, sans salaire, au chômage, et d'autres employeurs peuvent les prendre. Dans la limite des actifs libres.
const CORPS_START = { N: 25, Q: 3 };
// Mécontentement : niveau visé selon le taux de chômage, la part du besoin alimentaire non couverte et la part en habitat précaire ;
// il s'en approche de 5 % par semaine (les refus de dossiers s'y ajoutent, et tout retombe de 0,2 par semaine)
const DISCONTENT = { unemployment: 80, hunger: 100, precarious: 40, rate: 0.05 };

// ---------- Immigration : canaux ouverts et réglés par l'Intérieur (onglet Réformes) ----------
// Rien n'arrive par magie : navire au port, ou à pied au poste frontière.
const IMMIGRATION = {
  bahari: { everyWeeks: 13, baseShip: 50, subsidyPerHead: 40, subsidyBoost: 1.6,
            activeShare: 0.25, mix: { N: 0.79, Q: 0.12, T: 0.06, D: 0.03 }, savingsPerActive: 300 }, // 6 % de techniciens (T) // épargne apportée : 3 mois de salaire de base par actif
  // Contractuels : ils n'apportent rien et renvoient chez eux une part de leur salaire (sortie d'or)
  visiwani: { everyWeeks: 13, quotaPerYear: 40, qualPerYear: 20, years: 2, wage: 1.2, dependentsPerWorker: 0.1, savingsPerActive: 0, remitShare: 0.3,
              qualPlaces: 2, // un ouvrier qualifié (Q) prend la place de deux N dans la limite annuelle (25 décembre 2026, décision de l'auteur) ; plus de plafond propre aux Q
              familyAtRenewal: 2,   // regroupement familial : à son 2e renouvellement, le contractuel fait venir sa famille…
              familyDependents: 3,  // … 3 personnes à charge comme un résident ; il rejoint les migrants et n'envoie plus rien au pays
              quotaMaxShare: 0.1 }, // la limite de l'année, en places : 10 % de la population
  continent: { activeShare: 0.25, savingsPerActive: 100 },  // 1 mois de salaire de base par actif (famille des migrants à pied)
  officeStaff: { Q: 1 },  // bureau de l'immigration, dès qu'un canal est ouvert

  // ---- Lot BV4-7 : l'immigration par pays ----
  // Chaque pays envoie, par an, sa population × un taux de départ × une poussée (écart de salaire, guerre, famine) ; Rasi en capte une part,
  // au plus maxShare, qui monte avec la promesse (salaire × chance d'emploi), le logement, la sécurité, le réseau et l'effort d'attraction.
  maxShare: 0.2,
  countries: ['bahari', 'visiwani', 'agba', 'aarin', 'miji', 'irin'],
  names: { bahari: 'Bahari', visiwani: 'Visiwani', agba: 'Agba', aarin: 'Aarin', miji: 'Miji', irin: 'Irin' },
  origin: {
    // way : 'sea' (navire de passagers) ou 'land' (poste frontière) ; group : groupe de Rasi où ils s'installent ; rate : taux de départ annuel de base
    // lure : ce que Rasi promet en plus du salaire (la terre pour les colons, une industrie à fonder pour Irin) ; activeShare : part d'actifs de la famille
    // mix : qualification des actifs (N, Q, T, D) ; savings : épargne apportée par actif ; effortPerHead : coût d'un arrivant au curseur d'effort maximal
    bahari:   { way: 'sea',  group: 'founders', rate: 0.003,  lure: 1.3, activeShare: 0.25, mix: { N: 0.79, Q: 0.12, T: 0.06, D: 0.03 }, savings: { N: 300, Q: 300, T: 300, D: 300 }, effortPerHead: 50, everyWeeks: 6 },
    visiwani: { way: 'sea',  group: 'contract', rate: 0.008,  lure: 1,   activeShare: 1,    mix: { N: 0.8, Q: 0.2, T: 0, D: 0 }, savings: { N: 0, Q: 0, T: 0, D: 0 }, effortPerHead: 40, everyWeeks: 13 },
    agba:     { way: 'land', group: 'migrants', rate: 0.003,  lure: 1,   activeShare: 0.25, mix: { N: 0.94, Q: 0.05, T: 0.01, D: 0 }, savings: { N: 100, Q: 100, T: 100, D: 100 }, effortPerHead: 20 },
    aarin:    { way: 'land', group: 'migrants', rate: 0.003,  lure: 1,   activeShare: 0.25, mix: { N: 0.93, Q: 0.06, T: 0.01, D: 0 }, savings: { N: 100, Q: 100, T: 100, D: 100 }, effortPerHead: 20 },
    miji:     { way: 'land', group: 'migrants', rate: 0.003,  lure: 1,   activeShare: 0.25, mix: { N: 0.9, Q: 0.08, T: 0.015, D: 0.005 }, savings: { N: 100, Q: 100, T: 100, D: 100 }, effortPerHead: 20 },
    // les réfugiés d'Aarin : sans taux de départ (un calendrier), sans épargne
    refugees: { way: 'land', group: 'migrants', rate: 0, lure: 1, activeShare: 0.25, mix: { N: 0.95, Q: 0.05, T: 0, D: 0 }, savings: { N: 0, Q: 0, T: 0, D: 0 }, effortPerHead: 0 },
    irin:     { way: 'land', group: 'migrants', rate: 0.0012, lure: 1.4, activeShare: 0.6,  mix: { N: 0, Q: 0.15, T: 0.55, D: 0.3 }, savings: { N: 0, Q: 600, T: 1500, D: 2500 }, effortPerHead: 60 },
  },
  // Salaire d'un travailleur au pays d'origine, par qualification (étalon : N à Rasi = 100). Irin et Bahari paient bien leurs T et D ; Visiwani a peu de techniciens.
  wages: {
    bahari:   { N: 130, Q: 210, T: 330, D: 520 },
    visiwani: { N: 80,  Q: 120, T: 180, D: 300 },
    agba:     { N: 60,  Q: 100, T: 170, D: 280 },
    aarin:    { N: 55,  Q: 95,  T: 160, D: 260 },
    miji:     { N: 70,  Q: 120, T: 200, D: 330 },
    irin:     { N: 150, Q: 230, T: 280, D: 450 },
  },
  push: { wageSlope: 0.8, min: 0.4, max: 3, war: 1, famine: 0.8, famineChance: 0.08 }, // poussée = 1 + pente × (promesse ÷ salaire au pays − 1) + guerre (Aarin) + famine
  network: { per: 5000, max: 0.4 },    // réseau : +1 % de part pour 50 des siens déjà à Rasi, au plus +40 %
  effort: { boost: 0.8, step: 5 },     // curseur d'effort (0 à 100) : jusqu'à +80 % de la part captée
  slowUnload: 25,                      // sans quai des voyageurs : passagers débarqués par semaine et par port, sur les quais commerciaux
  passengerQuay: 200,                  // personnes débarquées par semaine par un quai des voyageurs, sans toucher aux quais commerciaux
  openMinEffort: 25,                   // politique Ouverte : le curseur ne descend pas sous ce niveau
  // Réfugiés d'Aarin (V3, 9.2) : signaux dès 1866, puis des vagues ; ils passent la frontière face à Aarin, avec ou sans poste, sans épargne
  refugees: { byYear: { 1866: 40, 1867: 150, 1868: 500, 1869: 2000, 1870: 2500 }, staysNorth: 0.25 },
};
// Logement : les cases d'habitation des colons au débarquement, puis les bourgs (urbanisme) et les camps laissés
// Phase 3 : le logement léger en bois est une demande intérieure de matériaux, financée par l'épargne des ménages.
// Chaque habitant a besoin d'une place ; une place se bâtit avec du bois brut et un peu de planches, achetées aux producteurs ;
// l'entretien consomme environ 5 % du stock par an. On ne bâtit que là où l'État est présent (bâtiment public ou couverture),
// dans la limite des lots : ceux de la capitale, ceux d'un bourg (urbanisme), quelques-uns ailleurs.
// Le garde-manger des familles (24 décembre 2026, décision de l'auteur) : elles achètent leurs vivres d'avance, et mangent dessus la semaine où rien n'arrive
const PANTRY = { weeks: 4, fill: 0.25 }; // quatre semaines de vivres visées ; au plus un quart de ce qui manque acheté par semaine
const HOUSING = {
  capitalStart: 450,             // places déjà bâties au débarquement (1860)
  capitalLots: 1500,             // lots de la capitale
  unplannedLots: 150,            // lots d'un hameau ou d'une étape sans urbanisme
  perPlace: { rawWood: 0.5, sawnWood: 0.05 }, // matériaux d'une place (t)
  upkeepYear: 0.05,              // entretien : part du stock refaite chaque année
  // Lot R8 : en ville (capitale, bourg), les ménages bâtissent des places durables en briques quand les matériaux sont là (le bois sinon)
  durable: { perPlace: { bricks: 0.6, sawnWood: 0.05, lime: 0.11 }, upkeepYear: 0.01, minPlaces: 5 }, // briques en milliers, planches et chaux en tonnes (la chaux à la place du calcaire, 26 décembre 2026)
  maxPlacesPerWeek: 40,          // ce que les ménages bâtissent au plus en une semaine
  vacancy: 0.05,                 // marge de places libres visée pour les arrivants
  reserveShareWeek: 0.01,        // part de la réserve privée que les ménages engagent au plus chaque semaine (en plus de l'épargne de la semaine)
  reachCartDays: 2,              // matériaux pris dans les entrepôts à moins de 2 jours de charrette
};
const QUALIFICATIONS = { N: 'Non qualifiés (N)', Q: 'Qualifiés (Q)', T: 'Techniciens (T)', D: 'Diplômés (D)' };

// Camp de chantier : obligatoire quand le site est hors du rayon de trajet quotidien des logements
const CAMP = {
  commuteMaxDays: 0.2,        // ≈ 6 km, 2 h de marche ; au-delà, les ouvriers logent au camp
  foodTPerWorkerWeek: 0.005,  // 5 kg de vivres par ouvrier et par semaine (260 kg par an, travail de force)
  waterTPerWorkerWeek: 0.1,   // 100 l d'eau par semaine, à livrer s'il n'y a pas d'eau douce à côté
  bufferWeeks: 2,             // réserve visée au camp
  settleShare: 0.3,           // part des ouvriers qui restent si le camp est laissé (hameau)
  kitPerPlace: { sawnWood: 0.4, tools: 0.1 }, // baraques et outillage du camp, livrés avec les matériaux du chantier
  recoverShare: 0.5,          // part du matériel récupérée quand on démonte le camp
  upkeepPerPlaceMonth: 3,     // entretien d'un camp laissé, payé par les Travaux publics tant qu'il n'est pas un bourg
};
const GROUPS = { founders: 'Fondateurs (Adjedji)', contract: 'Travailleurs sous contrat (Wavisiwani)', migrants: 'Migrants du continent (Wakulima)' };
