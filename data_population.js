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
  family: { active: 1, dependents: 3 }, // un N ne travaille pas pour moins que les vivres de sa famille, au prix moyen de l'année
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
  activeShare: 0.25,              // un actif pour 4 habitants (1 actif, une femme, deux enfants)
  ucActive: 1,                    // unités de consommation : 1 pour l'actif
  ucDependent: 0.6,               // … 0,8 pour la femme et 0,5 par enfant : 1,8 pour 3 personnes à charge (2,8 par ménage)
  foodNeedTPerUCMonth: 0.0167,    // besoin alimentaire : 0,0167 t par unité et par mois (200 kg par an)
  fishShare: 0.12,                // cuisine côtière : les ménages veulent 12 % de leur besoin en poisson, même un peu plus cher (s'il y en a)
  meatShare: 0.05,                // lot R5 : 5 % du poids de la nourriture en viande (achetée d'abord, même plus chère ; ce qui manque se mange en vivres)
  milkShare: 0.08,                // … et 10 % du besoin en lait et en laitages, comptés à leur valeur nourrissante : 8 % en lait frais (1 litre = 0,2 kg de vivres)…
  milkFoodKgPerLitre: 0.2,
  dairyShare: 0.02,               // … et 2 % en produits laitiers (22 décembre 2026) : 1 kg vaut les 8 litres de lait qu'il contient, soit 1,6 kg de vivres
  dairyFoodKgPerKg: 1.6,
  oilShare: 0.04,                 // l'huile de palme rouge est une huile alimentaire : 4 % du poids de la nourriture
  independentTPerHaMonth: 0.05,   // un indépendant récolte 0,6 t par hectare et par an ; la famille mange, le surplus se vend
  inflationAlert: 0.05,           // alerte « À surveiller » au-delà de 5 % d'inflation sur un an
  cpiBasket: { food: 0.467, rawWood: 0.1, consumerGoods: 1, soap: 0.002 }, // panier de référence d'un ménage par mois (unités de chaque bien)
  independentIncomeMonth: 100,    // revenu d'un indépendant
  independentFoodTMonth: 0.1,     // vivres qu'un indépendant vend au marché (t par mois)
  // Panier : l'alimentation d'abord (selon le besoin réel), puis le reste : logement 30 %, énergie 20 %, biens 35 %, épargne 15 %, mobilité 0
  basket: { rent: 0.30, energy: 0.20, goods: 0.35, savings: 0.15, mobility: 0 },
  palmShareOfGoods: 0,            // (lot R5 : l'huile de palme est désormais dans l'alimentation : oilShare)
};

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
  visiwani: { everyWeeks: 13, quotaPerYear: 60, years: 2, wage: 1.2, dependentsPerWorker: 0.1, savingsPerActive: 0, remitShare: 0.3,
              qualPerYearMax: 40, // ouvriers qualifiés (Q) sous contrat : un quota à part, réglé par l'Intérieur (0 à 40 par an ; les T d'avant le lot R2e finissent leur contrat)
              familyAtRenewal: 2,   // regroupement familial : à son 2e renouvellement, le contractuel fait venir sa famille…
              familyDependents: 3,  // … 3 personnes à charge comme un résident ; il rejoint les migrants et n'envoie plus rien au pays
              quotaMaxShare: 0.1 }, // garde-fou : le quota annuel (N et Q ensemble) ne dépasse pas 10 % de la population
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
  durable: { perPlace: { bricks: 0.6, sawnWood: 0.05, limestone: 0.1 }, upkeepYear: 0.01, minPlaces: 5 }, // briques en milliers, planches et calcaire en tonnes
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
