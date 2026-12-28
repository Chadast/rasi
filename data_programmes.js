'use strict';
// Rasi – les grands programmes (22 décembre 2026) : seuils, tailles et montage. Conception : « le catalogue des programmes » (projet Rasi).
// Un programme naît d'un ratio qui passe son seuil, jamais d'une date. À partir de 2 % du PIB, une agence naît, avec sa propre caisse.
const PROG = {
  minProject: 10000, // un projet de l'Office du logement ou de l'appel à projets ne vaut jamais moins (décision de l'auteur, 24 décembre 2026)
  small: ['vivrier', 'elevage', 'refugies', 'logement', 'port', 'etat', 'sante', 'ecole', 'defense'], // sous la barre, ceux que le ministère ouvre comme de simples chantiers
  bar: 0.02,              // part du PIB à partir de laquelle un chantier devient un programme
  officeWait: 1,          // l'Office du logement ouvre un an après le mars où il pourrait naître : le temps que le pays produise son bois et ses vivres (Charles, 27 décembre 2026)
  minPop: 2000,           // un pays plus petit n'a pas les bras d'une agence : ses ministères ouvrent de simples chantiers
  freeHands: 0.02,        // il faut au moins 2 % d'actifs libres pour bâtir (sauf moderniser, réfugiés, santé)
  stallWeeks: 52,         // une agence où rien ne bouge pendant un an ferme et rend sa caisse
  waitShare: 0.02,        // au-delà de 2 % du PIB attendus par les agences, on n'en propose pas de nouvelle
  again: 0.1,             // un programme refusé revient quand son ratio s'est aggravé de 10 points
  siteMax: 24,            // sites d'un même type dans un round, au plus
  quayWeeks: 5,           // les agences n'ouvrent pas plus d'ouvrages que ce que les quais débarquent en cinq semaines, navires en attente compris
  foodMin: 0.92,          // sous cette part des vivres servis, plus aucun ouvrage nouveau, sauf ceux qui nourrissent
  haulMax: 1,             // un ouvrage où les charrettes coûtent plus que le reste attend une route, un quai fluvial ou un rail
  parallel: 14,           // chantiers d'une agence menés de front
  tranches: 3, nextAt: 0.8, // l'argent d'un round s'appelle en trois fois, la suivante quand la précédente est dépensée à 80 %
  staffMonth: 900,        // un directeur (D) et deux techniciens (T), par mois
  followMonths: 6,        // l'objectif se juge six mois après le dernier chantier
  grant: 0.25,            // moderniser : 25 % de subvention, 75 % de crédit subordonné
  creditShare: 0.5,       // ce crédit se rend sur la moitié de ce que la caisse a de trop, après les autres dettes
  herd: 25, herdYears: 5, // bêtes par ranch vide ; leur valeur se rend par cinquièmes
  serviceMonths: 24,      // un service public : ses bâtiments et deux ans de salaires
  // Le montage : ce que chaque source peut donner au plus
  pact: { share: 0.5, stake: 0.1, years: 3, notice: 90, hedge: 2, floor: 0.05 }, // un pacte de fournisseur : la part de la production promise, sa durée, le préavis en jours, les mois d'importation qu'il remplace, la part minimale d'une production pour en parler ; stake : les parts nouvelles que le client peut prendre en signant
  jv: { s: 0.4, min: 0.15, years: 20 }, // un programme en société commune : la part de l'entreprise, et les années pendant lesquelles elle touche sa part du gain des sites
  mount: { budget: 0.3, budgetMix: 0.4, levy: 0.5, foreign: 1.25, partner: 0.4, partnerYears: 15, partnerRel: 45, years: 8 },
  // Les grandes conduites (Charles, 22 décembre) : 20 km au plus, soit quatre cases ; la case traversée et ses deux voisines sont servies
  main: { cells: 4, pop: 1000,
    water: { iron: 40, N: 27, Q: 3 },      // par km : 40 t de fonte (tuyau de 200 mm, 40 kg par mètre)
    sewer: { bricks: 130, N: 30, Q: 3 },   // par km : 130 000 briques (collecteur ovale de 60 sur 90 cm, une demi-brique d'épaisseur)
    waterFever: 0.7, sewerFever: 0.6 },    // risque de fièvre des hameaux et des camps servis
  // Le raccordement d'un bourg à une grande conduite (auteur, 23 décembre 2026) : payé par le district ; 1 km si la conduite traverse sa case, 5 km depuis la case voisine
  link: { on: 1, near: 5,                  // kilomètres
    water: { iron: 18, N: 13.5, Q: 1.5 },  // par km : 18 t de fonte (tuyau de 100 mm)
    sewer: { bricks: 65, N: 15, Q: 1.5 } }, // par km : 65 000 briques (la moitié du grand collecteur)
  // Le logement : un lot de dix maisons de briques (cinquante places), en crédit-bail sur vingt ans à 6 %
  house: { places: 50, homes: 10, N: 3, Q: 1, years: 20, rate: 0.1 }, // 10 % sur vingt ans, soit environ 14 par mois et par maison (Charles, 27 décembre 2026)
  // Les obligations de l'Office (Charles, 27 décembre 2026) : dix ans, des coupons, le capital à l'échéance ; rate et la prime ; après swapAge ans et avec ses propres revenus, il les refait à swap et la prime
  // prime : selon ce qu'il reçoit face à ce qu'il doit (une fois et demie, une fois, moins) ; trans : la part de ses rentrées gardée pour la prochaine transformation des maisons
  bond: { years: 10, rate: 0.085, swapAge: 3, swap: 0.06, prime: [0.005, 0.01, 0.02], cover: [1.5, 1], trans: 0.1, buy: 3 },
  // Les places en bois passent à la brique (24 décembre 2026, décision de l'auteur) : la famille prend un crédit, une entreprise fait le travail. L'Office paie s'il a l'argent (appel d'offres) ;
  // sinon un groupe avance tout, ou le reste (société commune avec l'Office), et se rembourse sur les mensualités
  // sci (Charles, 28 décembre 2026) : un bourg entier passe à la brique en société commune ; places au moins et au plus, places par an, mois de maisons neuves à garder payés avant
  renew: { years: 20, rate: 0.1, live: 4, share: 0.5, jv: 0.2, sci: { min: 200, max: 600, year: 1800, keep: 3 } }, // crédit ; projets à la fois ; part de ce qui reste du poste logement que les familles peuvent engager ; part de l'Office au moins dans une société commune
  // Les compagnies des eaux (sim_eaux.js) : cap, le prix plafonné par famille et par mois ; rate, ce que l'argent demande par an (irinRate chez Irin) ; life, la durée d'un réseau en années ; up, upAge, upMax : l'entretien d'un an, en part de la valeur, et ce qu'il gagne avec l'âge ;
  // land, la part du district ; third, ce que l'État peut mettre ; every, les jours entre deux offres ; live, les chantiers à la fois ; leak, mend : ce que le réseau perd en un mois sans entretien, et reprend quand il est payé ; keep, les mois d'entretien gardés en caisse
  eaux: { cap: 3, caps: [2, 3, 4], rate: 0.08, irinRate: 0.06, life: 30, up: 0.015, upAge: 0.001, upMax: 0.04, land: 0.1, third: 1 / 3, every: 120, live: 6, leak: 0.05, mend: 0.02, keep: 3 },
  // Le programme annuel de l'Office (décision de l'auteur, 25 décembre 2026) : en janvier il compte les besoins des villes et annonce ses financements ; levy, sa part de ce que l'État peut emprunter à l'Épargne ;
  // le vide se remplit en sociétés communes « bourg et logements » avec une entreprise d'ingénierie : rate par an sur l'argent avancé, aucune marge ; land, la part du district qui apporte la terre ;
  // max, min : la part de l'entreprise ; blocks, per : lots de dix maisons par bourg, et par chantier ; live : bourgs en chantier par entreprise ; families : la part d'un bourg ordinaire laissée aux familles
  // sci : une société commune à quatre, l'Office, le district (land), un financeur et une entreprise d'ici (exec) ; yield : ce que demande qui rachète des parts de maisons livrées ; sell : ventes par mois
  sci: { land: 0.05, exec: 0.05, max: 0.6, yield: { ep: 0.08, ag: 0.09, p: 0.085 }, sell: 3 },
  // Le calendrier (27 décembre 2026, décision de Charles) : janvier, l'état des besoins ; mars, l'annonce du programme d'août à juillet ; chaque mois, le tour de table des chantiers de dans trois mois
  cal: { need: 0, from: 7, lead: 3, open: 0.5, intl: 0.01 },
  plan: { land: 0.1, rate: 0.1, years: 20, max: 0.9, min: 0.2, blocks: 12, per: 4, live: 6, families: 0.4, sign: 2, min0: 50, pay: 0.5 },
  plant: { ha: 400, N: 0.25, tools: 0.02, years: 25 }, // reboiser : hectares par case, travail et outils par hectare, années avant la première coupe
  townDrains: { iron: 9, bricks: 40 },     // un bourg neuf : 9 t de fonte pour l'eau et les branchements, 40 000 briques pour l'évacuation des rues
  regions: { front: 'Front de mer', barre: 'Zone de barre', ouest: 'Plaine ouest', est: 'Plaine est', plateau: 'Plateau nord', monts: 'Montagnes' },
};
// Une conduite, un lot de maisons, une plantation : des chantiers que seules les agences ouvrent
Object.assign(PROJECTS, {
  waterMain: { cat: 'urbanisme', name: 'Conduite d’eau propre', ministry: 'works', site: 'land', repeatable: true, hidden: true, agencyOnly: true, description: 'Cinq kilomètres de tuyaux de fonte, de la prise au fleuve jusqu’aux bourgs. Les bourgs de la case traversée et des cases voisines peuvent s’y raccorder.',
    materials: { iron: PROG.main.water.iron * 5 }, labor: { N: { monthMen: PROG.main.water.N * 5, max: 15 }, Q: { monthMen: PROG.main.water.Q * 5, max: 2 } }, effect: { main: 'water' } },
  sewerMain: { cat: 'urbanisme', name: 'Collecteur d’eaux sales', ministry: 'works', site: 'land', repeatable: true, hidden: true, agencyOnly: true, description: 'Cinq kilomètres de collecteur en briques. Les eaux usées et la pluie y coulent sans pression, jusqu’au fleuve, à la mer ou à la lagune, en aval des prises.',
    materials: { bricks: PROG.main.sewer.bricks * 5 }, labor: { N: { monthMen: PROG.main.sewer.N * 5, max: 15 }, Q: { monthMen: PROG.main.sewer.Q * 5, max: 2 } }, effect: { main: 'sewer' } },
  sewerLink: { cat: 'urbanisme', name: 'Raccordement à l’eau sale', ministry: 'works', site: 'land', repeatable: true, hidden: true, description: 'Un collecteur de briques, des rues du bourg jusqu’à la grande conduite d’eau sale. Le district le bâtit et le paie.',
    materials: { bricks: PROG.link.sewer.bricks }, labor: { N: { monthMen: PROG.link.sewer.N, max: 15 }, Q: { monthMen: PROG.link.sewer.Q, max: 2 } }, effect: { link: 'sewer' } },
  waterLink: { cat: 'urbanisme', name: 'Raccordement à l’eau propre', ministry: 'works', site: 'land', repeatable: true, hidden: true, description: 'Un tuyau de fonte, de la grande conduite d’eau jusqu’aux rues du bourg. Le district le bâtit et le paie.',
    materials: { iron: PROG.link.water.iron }, labor: { N: { monthMen: PROG.link.water.N, max: 15 }, Q: { monthMen: PROG.link.water.Q, max: 2 } }, effect: { link: 'water' } },
  houseBlock: { cat: 'urbanisme', name: 'Lot de dix maisons', ministry: 'interior', site: 'land', repeatable: true, hidden: true, agencyOnly: true, description: 'Cinquante places dans un bourg, remises à l’office du logement. Les familles les paient chaque mois, et la maison est à elles au dernier paiement.',
    materials: Object.fromEntries(Object.entries(HOUSING.durable.perPlace).map(([g, q]) => [g, Math.ceil(q * PROG.house.places)])), labor: { N: { monthMen: PROG.house.N * PROG.house.homes, max: 15 }, Q: { monthMen: PROG.house.Q * PROG.house.homes, max: 5 } }, effect: { houses: true } },
  houseRenew: { cat: 'urbanisme', name: 'Dix maisons à passer en briques', ministry: 'interior', site: 'land', repeatable: true, hidden: true, agencyOnly: true, description: 'Cinquante places en bois rebâties en briques, sans déloger personne. Les familles les remboursent chaque mois.',
    materials: Object.fromEntries(Object.entries(HOUSING.durable.perPlace).map(([g, q]) => [g, Math.ceil(q * PROG.house.places)])), labor: { N: { monthMen: PROG.house.N * PROG.house.homes, max: 15 }, Q: { monthMen: PROG.house.Q * PROG.house.homes, max: 5 } }, effect: { renew: true } },
  plantation: { cat: 'production', name: 'Plantation d’arbres', ministry: 'agriculture', site: 'land', repeatable: true, hidden: true, agencyOnly: true, description: 'Des arbres plantés sur des terres vides. La première coupe attend vingt-cinq ans.',
    materials: { tools: Math.ceil(PROG.plant.ha * PROG.plant.tools) }, labor: { N: { monthMen: PROG.plant.ha * PROG.plant.N, max: 40 } }, effect: { plantation: true } },
});
for (const T of Object.values(PROJECTS)) if (!T.stoneSwap && T.effect && !T.effect.houses && !T.effect.renew) addMortar(T.materials || {}); addMortar(ATELIERS.build.materials); // le mortier des chantiers en briques (MORTAR) ; ceux qui choisissent leur pierre le reçoivent dans stoneSpec
{ const T = PROJECTS.town; T.materials = addMortar({ ...T.materials, ...PROG.townDrains }); T.description = (T.description || '') + ' L’eau, les branchements des maisons et l’évacuation des rues sont posés avec le bourg, pour n’ouvrir les rues qu’une fois.'; }

// Les programmes en chaîne (26 décembre 2026, sim_chaines.js) : kinds, ceux qui bâtissent une chaîne ; neckDays, au-delà un entrepôt ferait goulot ; next, part d'un maillon livrée avant de bâtir le suivant ; over, dépassement permis sans autre signature ; buyers, pays que l'envoyé va voir avant de renoncer
// lab : trois améliorations au plus ; fill, le contrat de remplissage : posts, part des postes à tenir ; months, le délai ; stockMonths, la matière avancée ; risk, la part d'une avance comptée comme perdue ; cheaper, l'aide coûte au plus cette part de ce que coûterait un site neuf
// Les financeurs du dehors (27 décembre 2026, Charles ; noms, taux et parts : choix de Claude). after : années après les premières maisons de l'Office ; share : budget d'un an, en part
// de notre PIB ; cap : au plus, d'après la taille du fonds ; g monte de `rise` après une bonne année et baisse de `fall` après une perte ; lbo : rachat à crédit ; short : bons de douze mois ; stake : 5 % d'un géant
const FINS = {
  after: 2, min: 1000, rise: 1.15, fall: 0.7, bound: [0.4, 2],
  list: {
    dhamana: { c: 'mashakiri', name: 'Dhamana', what: 'l’assureur public', of: 'de Mashakiri', share: 0.006, cap: 5e6 },
    akiba: { c: 'mashakiri', name: 'Akiba ya Wazee', what: 'le fonds de retraite', of: 'de Mashakiri', share: 0.01, cap: 5e7 },
    kiiraay: { c: 'bahari', name: 'Kiiraay', what: 'l’assureur public', of: 'de Bahari', share: 0.006, cap: 5e6 },
    aabo: { c: 'irin', name: 'Ààbò Irin', what: 'l’assureur', of: 'd’Irin', share: 0.005, cap: 4e6 },
  },
  sci: { share: 0.5, max: 0.6, yield: 0.082 }, levy: 0.3,
  lbo: { part: 0.6, share: 0.4, rate: 0.1, years: 5 }, short: { months: 2, rate: 0.07, share: 0.15 }, stake: { s: 0.05, months: 24, worth: 0.01, lead: 0.3, share: 0.4 },
};
const PSERIES = { kinds: ['importer', 'exporter', 'conquete', 'materiaux', 'elevage'], neckDays: 2, next: 0.8, over: 0.15, buyers: 3, minPop: 2000, lab: { max: 3 }, fill: { posts: 0.75, months: 6, stockMonths: 1, risk: 0.3, cheaper: 0.8, max: 8 } };
