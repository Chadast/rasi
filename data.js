'use strict';
// data.js – valeurs et définitions du prototype Rasi.
// Aucune logique ici : seulement des constantes lues par sim.js.

// ---------- Étalon et temps ----------
const WEEKS_PER_MONTH = 4.33;
const WEEKS_PER_YEAR = 52;
const WALK_KM_PER_DAY = 30;

// Salaires mensuels par qualification (N = étalon)
const WAGES = { N: 100, Q: 160, T: 250, D: 400 };

// ---------- Départ (1860) ----------
const START = {
  year: 1860,
  colonists: 400,
  treasury: 150000,
  taxRate: 0.10, // impôt simple sur les revenus (cahier des charges §8.1)
};

// Ce que le premier navire a débarqué avec les colons (au port)
const START_STOCK = { food: 30, tools: 10 };

// ---------- Marchandises et importations ----------
// tons : poids d'une unité ; importPrice : prix d'achat à l'étranger par unité (hors fret)
// fleet : l'unité rejoint la flotte de transport au lieu d'aller en stock
// well : disponible sans limite au port (puits), jamais importé
// workers : l'unité est une équipe d'ouvriers étrangers qui rejoint la main-d'œuvre au débarquement
const GOODS = {
  rawWood:   { name: 'Bois brut',          unit: 't',          tons: 1,    importPrice: 8 },
  sawnWood:  { name: 'Bois scié',          unit: 't',          tons: 1,    importPrice: 28 },
  iron:      { name: 'Fer en barres',      unit: 't',          tons: 1,    importPrice: 150 },
  limestone: { name: 'Calcaire',           unit: 't',          tons: 1,    importPrice: 5 },
  tools:     { name: 'Outils',             unit: 'caisses',    tons: 0.05, importPrice: 25 },
  food:      { name: 'Vivres',             unit: 't',          tons: 1,    importPrice: 250 },
  consumerGoods: { name: 'Biens de consommation', unit: 'caisses', tons: 0.05, importPrice: 20 }, // vêtements, savon, divers
  fish:      { name: 'Poisson',            unit: 't',          tons: 1,    importPrice: 1000 }, // prix de référence : 1 le kg
  palmOil:   { name: 'Huile de palme',     unit: 't',          tons: 1,    importPrice: 1700, exportOnly: true },
  water:     { name: 'Eau',                unit: 't',          tons: 1,    importPrice: 0, well: true },
  cart:      { name: 'Charrettes à bœufs', unit: 'charrettes', tons: 0.5,  importPrice: 200, fleet: true },
  // Passagers des canaux d'immigration (jalon 8) : on ne les achète pas, ils voyagent sur les mêmes navires
  colonists: { name: 'Colons de Bahari',   unit: 'personnes',  tons: 0.05, importPrice: 0, migrants: 'founders' },
  contractWorkers: { name: 'Travailleurs sous contrat de Visiwani', unit: 'personnes', tons: 0.05, importPrice: 0, migrants: 'contract' },
};

// ---------- Logistique automatique (façon Victoria 3) ----------
// Chaque semaine : chantiers, camps et ateliers sont servis depuis l'entrepôt le plus proche qui a du stock ;
// les entrepôts se réapprovisionnent depuis le port jusqu'à leurs réserves ; le Commerce importe ce qui manque au pays.
const LOGISTICS = {
  importLeadWeeks: 6,     // la production locale attendue sur ce délai compte avant d'importer
  inputBufferWeeks: 4,    // stock d'intrant visé dans un atelier (bois brut d'une scierie)
  minImportValue: 100,    // en dessous de cette valeur, on n'affrète pas de navire
  supplyHorizonWeeks: 8,  // flux tendus : un chantier ne réclame que ce qu'il consommera dans ces semaines
  nextSegmentAt: 0.5,     // à mi-segment, les besoins du segment suivant de la piste comptent déjà
};
// Réserves du port par défaut : ce que le Commerce garde en stock, en plus des besoins des chantiers
const PORT_RESERVES = { food: 20, tools: 10 };

// ---------- Commerce extérieur (jalon 7) ----------
// importPrice des biens = prix mondial. Chaque route a son délai et son fret par tonne (frais fixes + distance).
// sells : ce que le pays vend, avec un facteur de prix ('all' = la tutelle vend de tout, sauf ce qui ne s'exporte que de Rasi).
// Routes de terre : seulement par un poste frontière (l'avant-poste nord) ; fret jusqu'à la frontière, puis transport terrestre.
const ROUTES = {
  visiwani: { name: 'Visiwani',        mode: 'sea',  weeks: 1, freightPerTon: 6,  sells: { consumerGoods: 1 } },
  bahari:   { name: 'Bahari',          mode: 'sea',  weeks: 4, freightPerTon: 22, sells: 'all' },
  irin:     { name: 'Irin',            mode: 'sea',  weeks: 6, freightPerTon: 28, sells: { iron: 0.85, tools: 0.85 } },
  far:      { name: 'Marché lointain', mode: 'sea',  weeks: 7, freightPerTon: 30, sells: { consumerGoods: 0.9 } },
  agba:     { name: 'Agba',            mode: 'land', weeks: 2, freightPerTon: 10, sells: { food: 1 } },
  aarin:    { name: 'Aarin',           mode: 'land', weeks: 2, freightPerTon: 10, sells: { food: 1 } },
  miji:     { name: 'Miji',            mode: 'land', weeks: 3, freightPerTon: 10, sells: { consumerGoods: 1, food: 1 } },
};
// Transport terrestre en charrette, compté dans les prix et dans les comptes des entreprises
const LAND = { costPerTonKm: 0.7 };
// Droits : douane à l'importation (réglable aux Finances), droit de sortie sur les produits de valeur, droit de quai
const TRADE_TAX = { customs: 0.08, customsMax: 0.20, exportDuty: 0.03, exportDutyGoods: ['palmOil'], quayPerTon: 1 };
// Exportations : prix « départ port » (FOB). L'acheteur paie ce bien au prix mondial plus son fret habituel (refFreightPerTon),
// moins le fret depuis Rasi : un produit lourd et bon marché ne s'exporte qu'à courte distance.
const EXPORT = { refFreightPerTon: 22 };
// ---------- Missions commerciales (jalon 9) ----------
// Tables cachées : ce que chaque pays achète (volume par mois, facteur sur le prix FOB) et vend (facteur sur le prix mondial).
// Une mission en révèle une à trois lignes, jamais toute la table. Sans mission, pas de contrat ;
// sans fournisseur trouvé, on n'achète qu'à Bahari (la tutelle vend de tout, au prix mondial).
const MARKETS = {
  visiwani: { name: 'Visiwani', role: 'nation insulaire, importe presque tout',
    buys: { rawWood: [60, 150, 0.95, 1.1], sawnWood: [20, 60, 0.95, 1.1], limestone: [60, 150, 0.95, 1.1], food: [10, 30, 0.95, 1.05], fish: [2, 8, 0.95, 1.05] },
    sells: { consumerGoods: [0.9, 1] } },
  bahari: { name: 'Bahari', role: 'puissance maritime, tutelle',
    buys: { palmOil: [10, 30, 0.95, 1.05] },
    sells: { tools: [0.85, 0.95], consumerGoods: [0.9, 1], iron: [0.9, 1] } },
  irin: { name: 'Irin', role: 'puissance sidérurgique',
    buys: { palmOil: [10, 25, 1, 1.1] },
    sells: { iron: [0.75, 0.85], tools: [0.75, 0.85] } },
  miji: { name: 'Miji', role: 'confédération de l’est, par la frontière',
    buys: { rawWood: [50, 150, 0.9, 1.05], limestone: [30, 80, 0.9, 1.05], fish: [2, 6, 0.9, 1.05] },
    sells: { consumerGoods: [0.95, 1.05], food: [0.85, 0.95] } },
  agba: { name: 'Agba', role: 'ancien État de l’ouest, par la frontière',
    buys: { sawnWood: [5, 15, 0.9, 1], tools: [5, 20, 0.9, 1] },
    sells: { food: [0.8, 0.9] } },
  aarin: { name: 'Aarin', role: 'pays du milieu, par la frontière',
    buys: { limestone: [10, 30, 0.9, 1], palmOil: [1, 4, 0.9, 1] },
    sells: { food: [0.8, 0.95] } },
  far: { name: 'Marché lointain', role: 'au-delà des mers',
    buys: { palmOil: [20, 60, 1, 1.15] },
    sells: { consumerGoods: [0.8, 0.9] } },
};
// Durée (mois) et coût total (envoyé D, deux assistants Q, voyage, frais de représentation) selon la destination
const MISSIONS = {
  visiwani: { months: [1, 2], cost: [1500, 2500] },
  agba: { months: [1, 2], cost: [1500, 3000] },
  aarin: { months: [1, 2], cost: [1500, 3000] },
  miji: { months: [1, 2], cost: [1500, 3000] },
  bahari: { months: [4, 6], cost: [6000, 9000] },
  irin: { months: [4, 6], cost: [6000, 9000] },
  far: { months: [5, 7], cost: [8000, 10000] },
};
// Crédit bilatéral : ce que chaque pays peut prêter (montant au plus), à quel taux annuel, sur combien d'années.
// Garanties possibles : une part des droits de douane affectée au prêteur, ou un contrat d'exportation à prix réduit envers lui.
const LENDERS = {
  bahari:   { max: 60000, rate: 0.05, years: [5, 10] },
  irin:     { max: 40000, rate: 0.055, years: [4, 8] },
  far:      { max: 30000, rate: 0.06, years: [3, 6] },
  visiwani: { max: 15000, rate: 0.07, years: [2, 5] },
  miji:     { max: 10000, rate: 0.08, years: [2, 4] },
  agba:     { max: 5000, rate: 0.09, years: [2, 3] },
  aarin:    { max: 5000, rate: 0.09, years: [2, 3] },
};
const LOANS = {
  customsShare: [0.15, 0.3],   // part des droits de douane affectée au prêteur si la garantie est activée
  exportDiscount: 0.8,         // contrat d'exportation garanti : 80 % du prix habituel
  lateNotice: 1, latePenalty: 3, lateGuarantee: 9, lateDefault: 18, // retards (mois) : notification, pénalité, garantie, défaut
  penaltyShare: 0.1,           // pénalité de retard : 10 % des arriérés
  relation: { 1: -2, 3: -5, 9: -10, 18: -30 },
};
// Missions étrangères spontanées : un à deux pays par an au début, selon la relation, les ressources et les infrastructures
const VISITS = { perYear: 1.5 };
// Accords commerciaux : une liste de produits, 5 ans puis renégociation, volumes plafonnés ou non ;
// clause facultative : baisse réciproque de moitié des droits de douane sur les produits couverts
const AGREEMENTS = { years: 5, lines: [2, 4], capChance: 0.5, cutChance: 0.5, cut: 0.5 };
const DIPLOMACY = {
  startDiplomats: 1,       // un seul envoyé au départ ; chaque autre coûte un salaire D permanent
  relationStart: 50,       // relation de départ avec chaque pays (0 à 100)
  offerMonths: [12, 36],   // durée des contrats proposés
  offerValidWeeks: 26,     // une offre non acceptée expire
  exclusiveChance: 0.2, preferenceChance: 0.3,
  preferenceBonus: 1.05,   // une clause de préférence améliore le prix de 5 % et la relation
  penaltyShare: 0.25,      // pénalité : 25 % de la valeur non livrée
  deliveredOk: 0.9,        // livrer au moins 90 % du volume du mois
  relationLossMax: 10,     // relation perdue pour un mois sans rien livrer
  relationGain: 1,         // relation gagnée pour un mois bien livré
  noticeMonths: 3,         // préavis : aucune livraison exigée pendant les 3 premiers mois
  rampMonths: 3,           // puis 50 % du volume pendant un trimestre, 100 % ensuite
  rampShare: 0.5,
};

// ---------- Ménages et commerçants (agrégés) ----------
// Les actifs sans emploi salarié sont des cultivateurs et artisans indépendants : revenu proche de l'étalon,
// en partie des vivres vendues au marché ; ce revenu informel n'est pas imposé (l'impôt porte sur les salaires et les bénéfices privés).
const HOUSEHOLDS = {
  activeShare: 0.6,               // part d'actifs dans la population
  independentIncomeMonth: 100,    // revenu d'un indépendant
  independentFoodTMonth: 0.1,     // vivres qu'un indépendant vend au marché (t par mois)
  foodNeedTPerPersonMonth: 0.09,  // besoin alimentaire par personne
  basket: { rent: 0.30, food: 0.45, energy: 0.05, goods: 0.10, mobility: 0.05, savings: 0.05 },
  palmShareOfGoods: 0.02,         // une petite part du « divers » va à l'huile de palme locale
};
const TRADERS = {
  margin: 0.08,                   // marge des commerçants sur ce qu'ils revendent
  stockWeeks: 4,                  // stock visé par les commerçants (semaines de ventes)
  minImportValue: 300,            // pas de navire pour moins que cela
};
// Ce que les colons ont apporté en 1860 : le premier stock des commerçants
const START_MARKET = { food: 40, consumerGoods: 150 };

// ---------- Population en groupes et marché du travail (jalon 8) ----------
// Chaque groupe : actifs par qualification, personnes à charge, épargne, mécontentement.
const GROUP_DEFS = {
  founders: { name: 'Fondateurs', ethnicity: 'Adjedji', note: 'surtout N et Q, quelques D' },
  contract: { name: 'Travailleurs sous contrat', ethnicity: 'Wavisiwani', note: 'N, hommes seuls' },
  migrants: { name: 'Migrants du continent', ethnicity: 'Wakulima', note: 'N, familles nombreuses' },
};
// Les 400 colons de 1860 : 240 actifs, 160 personnes à charge, et l'épargne apportée
const START_GROUPS = {
  founders: { actives: { N: 211, Q: 20, T: 2, D: 7 }, dependents: 160, savings: 30000 },
  contract: { actives: { N: 0, Q: 0, T: 0, D: 0 }, dependents: 0, savings: 0 },
  migrants: { actives: { N: 0, Q: 0, T: 0, D: 0 }, dependents: 0, savings: 0 },
};
// Travail indépendant : les terres et ateliers autour des lieux habités. Au-delà, les actifs sans emploi sont au chômage.
const INDEPENDENT_SLOTS = { capital: 200, perTown: 100, perHamlet: 25 };
// Corps des ouvriers de chantier, employé par les Travaux publics : effectif voulu au départ.
// Il est payé en entier ; dans la limite des actifs libres (après l'administration et les exploitations).
const CORPS_START = { N: 25, Q: 3 };
// Mécontentement : niveau visé selon le taux de chômage, la part du besoin alimentaire non couverte et la part en habitat précaire ;
// il s'en approche de 5 % par semaine (les refus de dossiers s'y ajoutent, et tout retombe de 0,2 par semaine)
const DISCONTENT = { unemployment: 80, hunger: 100, precarious: 40, rate: 0.05 };

// ---------- Immigration : canaux ouverts et réglés par l'Intérieur (onglet Réformes) ----------
// Rien n'arrive par magie : navire au port, ou à pied au poste frontière.
const IMMIGRATION = {
  originWage: { bahari: 130, visiwani: 80, continent: 60 }, // salaire d'un manœuvre au pays d'origine
  bahari: { everyWeeks: 13, baseShip: 50, subsidyPerHead: 40, subsidyBoost: 1.6,
            activeShare: 0.6, mix: { N: 0.85, Q: 0.12, D: 0.03 }, savingsPerHead: 20 },
  visiwani: { everyWeeks: 13, quotaPerYear: 60, years: 2, wage: 1.2, dependentsPerWorker: 0.1 },
  continent: { basePerWeek: 2.5, activeShare: 0.4, savingsPerHead: 3 },
  officeStaff: { Q: 1 },  // bureau de l'immigration, dès qu'un canal est ouvert
};
// Logement : les cases d'habitation des colons au débarquement, puis les bourgs (urbanisme) et les camps laissés
const HOUSING = { capitalStart: 450 };
const QUALIFICATIONS = { N: 'Non qualifiés (N)', Q: 'Qualifiés (Q)', T: 'Techniciens (T)', D: 'Diplômés (D)' };

// Camp de chantier : obligatoire quand le site est hors du rayon de trajet quotidien des logements
const CAMP = {
  commuteMaxDays: 0.2,        // ≈ 6 km, 2 h de marche ; au-delà, les ouvriers logent au camp
  foodTPerWorkerWeek: 0.025,  // 25 kg de vivres par ouvrier et par semaine
  waterTPerWorkerWeek: 0.1,   // 100 l d'eau par semaine, à livrer s'il n'y a pas d'eau douce à côté
  bufferWeeks: 2,             // réserve visée au camp
  settleShare: 0.3,           // part des ouvriers qui restent si le camp est laissé (hameau)
  kitPerPlace: { sawnWood: 0.4, tools: 0.1 }, // baraques et outillage du camp, livrés avec les matériaux du chantier
  recoverShare: 0.5,          // part du matériel récupérée quand on démonte le camp
  upkeepPerPlaceMonth: 3,     // entretien d'un camp laissé, payé par les Travaux publics tant qu'il n'est pas un bourg
};

// ---------- Gabarits de projets ----------
// ministry : ministère porteur (coûts et suivi dans son CAPEX) ; les Travaux publics sont maître d'œuvre de tout
// labor : mois-hommes par qualification et effectif maximal simultané
// site : 'coast' = case de terre au bord de la mer
// Familles de chantiers, pour parcourir le catalogue
const PROJECT_CATS = { production: 'Production', transport: 'Transport', ports: 'Ports', administration: 'Administration', urbanisme: 'Urbanisme' };
const PROJECTS = {
  // Agrandissement d'un port initial : 400 t par semaine à quai, entrepôt de 2 000 t
  portExpand: {
    name: 'Agrandissement du port',
    ministry: 'commerce', cat: 'ports',
    description: 'Nouveaux quais, grues à bras, magasins : 400 t par semaine à quai et un entrepôt de 2 000 t.',
    site: 'coast', repeatable: true, hidden: true,
    materials: { sawnWood: 400, limestone: 1200, tools: 40 },
    labor: { N: { monthMen: 120, max: 25 }, Q: { monthMen: 40, max: 8 } },
    effect: { portLevel: 'extended' },
  },
  // Quai sauvage : un appontement de bois sur pilotis, sans maçonnerie, en attendant le port moderne
  jetty: {
    cat: 'ports',
    name: 'Quai sauvage',
    ministry: 'commerce',
    description: 'Appontement de bois sur pilotis, sans maçonnerie : 60 t par semaine au lieu de 25 sur la plage, pour un dixième du prix d’un port. Sur la plage du débarquement, il accélère le débarquement ; ailleurs sur la côte, il ouvre un petit point d’arrivée. Un port moderne pourra ensuite s’y bâtir.',
    site: 'coast', repeatable: true,
    materials: { sawnWood: 30, tools: 5 },
    labor: { N: { monthMen: 8, max: 8 }, Q: { monthMen: 2, max: 2 } },
    effect: { jetty: 60 },
  },
  port: {
    cat: 'ports',
    name: 'Port initial',
    ministry: 'commerce',
    description: 'Quai, appontement et entrepôt : multiplie la capacité de déchargement des navires. On peut en bâtir plusieurs : chaque port reçoit les importations destinées à sa région.',
    site: 'coast', repeatable: true, laterName: 'Port secondaire',
    materials: { sawnWood: 300, limestone: 600, tools: 20 },
    labor: { N: { monthMen: 60, max: 15 }, Q: { monthMen: 20, max: 5 } },
    effect: { unloadTPerWeek: 150 },
  },
  // Exploitations : construites par les Travaux publics, exploitées en régie par l'Économie (FACILITIES)
  // site : 'forest' = case boisée ; 'limestone' = gisement de calcaire reconnu par prospection ; 'land' = toute case de terre
  logging: {
    cat: 'production',
    name: 'Exploitation forestière',
    ministry: 'economy',
    description: 'Coupe et débardage : du bois brut sur une case boisée.',
    site: 'forest', repeatable: true,
    materials: { tools: 10, sawnWood: 5 },
    labor: { N: { monthMen: 6, max: 6 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'logging' },
  },
  quarry: {
    cat: 'production',
    name: 'Carrière de calcaire',
    ministry: 'economy',
    description: 'Extraction de calcaire sur un gisement reconnu par prospection.',
    site: 'limestone', repeatable: true,
    materials: { tools: 15, sawnWood: 10 },
    labor: { N: { monthMen: 10, max: 8 }, Q: { monthMen: 2, max: 2 } },
    effect: { facility: 'quarry' },
  },
  toolworks: {
    cat: 'production',
    name: 'Atelier d’outillage',
    ministry: 'economy',
    description: 'Forge et atelier de forgerons : des outils faits sur place avec du fer en barres importé. Encore plus chers qu’importés tant que la main-d’œuvre est peu productive.',
    site: 'land', repeatable: true,
    materials: { sawnWood: 20, limestone: 15, tools: 5 },
    labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 4, max: 2 } },
    effect: { facility: 'toolworks' },
  },
  farm: {
    cat: 'production',
    name: 'Ferme vivrière',
    ministry: 'agriculture',
    description: 'Champs de céréales et potagers en plaine : des vivres pour les camps et les colons, au lieu de les importer.',
    site: 'plain', repeatable: true,
    materials: { tools: 10, sawnWood: 10 },
    labor: { N: { monthMen: 8, max: 8 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'farm' },
  },
  // Pêche : une barque et quatre pêcheurs sur une plage accostable ou dans un port
  fishery: {
    cat: 'production',
    name: 'Pêcherie',
    ministry: 'agriculture',
    description: 'Une barque, des filets et quatre pêcheurs : du poisson pour les ménages, à vendre ou à exporter, sur une plage accostable ou dans un port.',
    site: 'fishing', repeatable: true,
    materials: { sawnWood: 6, tools: 3 },
    labor: { N: { monthMen: 4, max: 4 }, Q: { monthMen: 0.5, max: 1 } },
    effect: { facility: 'fishery' },
  },
  palm: {
    cat: 'production',
    name: 'Palmeraie',
    ministry: 'agriculture',
    description: 'Cueillette des régimes et pressage : de l’huile de palme, produit d’exportation, sur une case à palmiers des basses terres humides.',
    site: 'palm', repeatable: true,
    materials: { tools: 10, sawnWood: 5 },
    labor: { N: { monthMen: 8, max: 8 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'palm' },
  },
  // Sciage artisanal : des scieurs de long en fosse (la scierie mécanique reviendra par un PPP ou la technologie)
  sawpit: {
    cat: 'production',
    name: 'Fosse de sciage de long',
    ministry: 'economy',
    description: 'Scieurs de long en fosse : du bois scié à partir du bois brut, à la main. Mieux vaut l’ouvrir près de la forêt.',
    site: 'land', repeatable: true,
    materials: { tools: 5, sawnWood: 2 },
    labor: { N: { monthMen: 3, max: 3 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'sawpit' },
  },
  warehouse: {
    cat: 'transport',
    name: 'Entrepôt',
    ministry: 'commerce',
    description: 'Entrepôt intermédiaire, n’importe où à terre : il reçoit la production voisine, sert les chantiers, camps et ateliers de son rayon, se réapprovisionne auprès des autres entrepôts selon ses réserves, et a sa propre flotte de charrettes.',
    site: 'land', repeatable: true,
    materials: { sawnWood: 40, limestone: 30, tools: 5 },
    labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 3, max: 2 } },
    effect: { warehouse: true },
  },
  // Agrandissement d'un site de production (depuis la fiche de son entreprise) : chiffré d'après le gabarit du site
  expand: {
    name: 'Agrandissement',
    ministry: 'economy',
    description: 'Agrandit un site de production sur sa case : plus de postes, donc plus de production, sans chercher une nouvelle case.',
    site: 'land', repeatable: true, hidden: true, kind: 'expand',
  },
  // Socle obligatoire du mandat
  outpost: {
    cat: 'administration',
    name: 'Avant-poste nord',
    ministry: 'defense',
    description: 'Poste fortifié sur la frontière nord, tenu par la Défense : il administre ses environs et surveille la frontière. Exigé par la commission en l’an 5.',
    site: 'border',
    materials: { sawnWood: 60, limestone: 40, tools: 10 },
    labor: { N: { monthMen: 20, max: 10 }, Q: { monthMen: 6, max: 3 } },
    effect: { office: 'outpost' },
  },
  town: {
    cat: 'urbanisme',
    name: 'Premier urbanisme',
    ministry: 'interior',
    description: 'Trace un bourg officiel : rues, lots à bâtir, puits et place. Les ouvriers peuvent y loger ; un hameau ainsi aménagé devient officiel.',
    site: 'land', repeatable: true, laterName: 'Urbanisme d’un bourg',
    materials: { sawnWood: 80, limestone: 120, tools: 15 },
    labor: { N: { monthMen: 40, max: 15 }, Q: { monthMen: 10, max: 4 } },
    effect: { town: true },
  },
  // La piste n'a pas de quantités fixes : chaque segment est chiffré d'après le terrain traversé (ROAD)
  road: {
    cat: 'transport',
    name: 'Piste nord-sud',
    ministry: 'works',
    description: 'Piste charretière du port à la frontière nord, par segments d’une journée de marche. Chaque segment a son camp, qui avance avec le front ; chaque fin de segment est une étape, site possible d’un futur bourg.',
    kind: 'road',
  },
};

// ---------- Exploitations en régie (production locale) ----------
// Rendements du cahier des charges (§14.1) ; calcaire réglé pour que 1 N couvre son salaire au prix de 5/t
// perWorkerMonth : production par ouvrier N et par mois ; crew : équipe type d'une ligne de transformation
// start : effectif demandé à l'ouverture (5 bûcherons = 70 t de bois brut, de quoi nourrir une équipe de scierie)
// Entreprises publiques : chaque type d'exploitation est regroupé sous une entreprise, avec ses comptes de gestion.
// Chiffre d'affaires = production au prix de cession (prix de référence = ce que l'État paierait à l'import) ;
// coûts = salaires + intrants (achetés à l'autre entreprise ou importés, au même prix de référence).
// Jalon 7 : chaque entreprise a sa trésorerie, un capital de départ versé par le Trésor (trois mois de salaires de ses sites),
// paie ses salaires sur ses recettes, vend au prix du marché (à l'État, aux commerçants, à l'export) et verse un dividende.
const ENTERPRISES = {
  logging:   { name: 'Régie des forêts' },
  quarry:    { name: 'Carrières publiques' },
  sawpit:    { name: 'Scieurs de long publics' },
  farm:      { name: 'Fermes publiques' },
  palm:      { name: 'Palmeraies publiques' },
  fishery:   { name: 'Pêcheries publiques' },
  toolworks: { name: 'Ateliers d’outillage publics' },
};
// ---------- Secteur privé (investisseurs) ----------
// Un entrepreneur emprunte à l'épargne du pays (réserve privée), bâtit un site, le fait tourner, paie l'impôt sur les sociétés,
// rembourse son prêt sur ses bénéfices et verse le reste à ses propriétaires (revenu des ménages). Une fois remboursé, il recommence.
const PRIVATE = {
  corporateTax: 0.15,        // impôt sur les sociétés : part du bénéfice du mois (réglable aux Finances)
  loanRate: 0.06,            // intérêt annuel du prêt, versé à l'épargne
  repayShare: 0.6,           // part du bénéfice après impôt qui rembourse le prêt
  keepReserveMonths: 1,      // l'épargne garde au moins un mois de dépenses récurrentes de l'État
  maxProjects: 2,            // chantiers privés en même temps
  workingCapitalMonths: 2,   // fonds de roulement emprunté avec le chantier (mois de salaires)
  minSignal: 300,            // valeur mensuelle de la demande non servie qui décide un investisseur
  types: ['farm', 'logging', 'quarry', 'palm', 'sawpit', 'fishery'],
  bankruptMonths: 6,         // mois de pertes d'affilée avant la faillite
};

// Agrandissement des sites : chaque niveau ajoute 50 % de postes ; il coûte 60 % du chantier d'origine par niveau atteint
// ---------- Société nationale de distribution (entreprise publique) ----------
// Elle importe ce que l'État commande, détient les stocks du port et des entrepôts (biens d'équipement, intermédiaires,
// matériaux, vivres des camps) et les revend au coût rendu plus sa marge à qui en a besoin : chantiers de l'État,
// entreprises publiques, sociétés privées. Les commerçants privés gardent les biens de consommation des ménages.
const DISTRIBUTION = {
  name: 'Société nationale de distribution',
  capital: 30000,        // capital de départ versé par le Trésor (les stocks de l'État s'y ajoutent, à leur valeur)
  margin: 0.05,          // marge de distribution sur le coût rendu
  recapital: 10000,      // recapitalisation par le Trésor, à la demande du joueur
};

// Agrandissement des sites (publics et privés) : +50 % de postes par niveau, jusqu'au niveau 5
const EXPAND = { maxLevel: 5, perLevel: 0.5, costFactor: 0.6 };
// Agrandissement des entrepôts : chaque niveau ajoute la capacité de départ (300 t → 600 t → 900 t)
const WAREHOUSE_EXPAND = { maxLevel: 3, perLevel: 1, costFactor: 0.6 };
const ENTERPRISE = {
  capitalMonths: 3,             // fonds de roulement versé à l'ouverture de chaque site
  dividendRate: 0.5,            // part des bénéfices du mois qui remonte au Trésor (réglable aux Finances)
  toolWearPerWorkerMonth: 0.05, // caisses d'outils usées par ouvrier et par mois
  toolBufferWeeks: 4,           // réserve d'outils visée sur chaque site
  noToolsOutput: 0.5,           // rendement sans outils
};

const FACILITIES = {
  logging: { name: 'Exploitation forestière', short: 'B', color: '#3f6b2e', output: 'rawWood', perWorkerMonth: 9, max: { N: 10 }, start: { N: 5 } },
  quarry:  { name: 'Carrière de calcaire', short: 'C', color: '#8a8a80', output: 'limestone', perWorkerMonth: 12, max: { N: 10 }, start: { N: 5 } },
  // Céréales : 1 N → 450 kg par mois (cahier des charges) ; 8 N nourrissent un camp de 20 ouvriers et plus
  farm:    { name: 'Ferme vivrière', short: 'F', color: '#b08a2e', output: 'food', perWorkerMonth: 0.45, max: { N: 20 }, start: { N: 8 } },
  // Huile de palme : cueillette et pressage, 70 kg par ouvrier et par mois (juste rentable, à calibrer)
  // Poisson : 4 pêcheurs et une barque → environ 450 kg par mois
  fishery: { name: 'Pêcherie', short: 'P', color: '#2f6f8f', output: 'fish', perWorkerMonth: 0.1125, max: { N: 8 }, start: { N: 4 } },
  palm:    { name: 'Palmeraie', short: 'H', color: '#c0782a', output: 'palmOil', perWorkerMonth: 0.07, max: { N: 20 }, start: { N: 10 } },
  // Outils : 2 N + 2 Q → 28 caisses par mois, 30 kg de fer par caisse (juste rentable, à calibrer)
  toolworks: { name: 'Atelier d’outillage', short: 'O', color: '#4a4a5a', output: 'tools', input: 'iron', inputPerOutput: 0.03,
             crew: { N: 2, Q: 2 }, crewOutputMonth: 28, max: { N: 4, Q: 4 }, start: { N: 2, Q: 2 } },
  // Sciage de long : 1 N + 1 Q → 15 t de bois scié par mois, 1,25 t de bois brut par tonne
  // (juste rentable près de la forêt, à perte si le bois brut vient de loin ; à calibrer)
  sawpit:  { name: 'Fosse de sciage', short: 'S', color: '#8a5a2b', output: 'sawnWood', input: 'rawWood', inputPerOutput: 1.25,
             crew: { N: 1, Q: 1 }, crewOutputMonth: 15, max: { N: 4, Q: 4 }, start: { N: 2, Q: 2 } },
};

// Prospection : une équipe de géologues reconnaît le sous-sol d'une case
const SURVEY = { cost: 150, weeks: 2 };

// Bourg officiel issu du premier urbanisme : lots à bâtir pour les futurs arrivants
const TOWN = { housing: 600 };

// Cahier des charges du mandat (1860-1885) ; check : clé d'un état calculé par le jeu, sinon hors prototype
const MANDATE = [
  { when: '6 mois', what: 'Liste des 12 membres du conseil' },
  { when: 'Tous les 6 mois', what: 'Renouvellement du conseil par tiers' },
  { when: 'Chaque année', what: 'Rapport financier' },
  { when: 'An 2', what: 'Bureau du cadastre ouvert', offices: ['cadastre'] },
  { when: 'An 3', what: 'État civil et dispensaire dans la capitale', offices: ['civil', 'dispensary'] },
  { when: 'An 5', what: 'Avant-poste nord opérationnel', check: 'outpost', year: 5 },
  { when: 'An 5', what: 'Surveillance côtière du détroit' },
  { when: 'An 5', what: 'La moitié des terres agricoles des zones administrées titrées' },
  { when: 'An 10', what: 'Recettes propres couvrant 70 % du budget ordinaire', check: 'ownRevenue', year: 10 },
  { when: 'Permanent', what: 'Neutralité dans les conflits voisins ; milice seulement' },
  { when: 'Dès 1869', what: 'Accueil des réfugiés selon un quota de la commission' },
  { when: '1880', what: 'Lancement de la constituante' },
];
// Socle obligatoire : les quatre projets d'ancrage du territoire
const FOUNDATION = ['port', 'road', 'outpost', 'town'];

// ---------- Pistes ----------
// Valeurs de départ, à calibrer
const ROAD = {
  segmentKm: 30,          // un segment = une journée de marche
  minLastKm: 10,          // un dernier bout plus court est rattaché au segment précédent
  speed: 1.25,            // vitesse à pied sur piste (1 = marche en plaine hors piste)
  cartSpeed: 2.5,         // charrettes sur piste : elles roulent, hors piste elles vont au pas
  cartMountainSpeed: 1.5, // charrettes sur piste de montagne
  mountainSpeed: 0.75,    // piste de montagne, en lacets
  laborNPerKm: 1.5,       // mois-hommes N par km en terrain dégagé
  laborQPerKm: 0.1,       // mois-hommes Q par km (tracé, ouvrages)
  sawnWoodPerKm: 1,       // t de bois scié par km (ponceaux, soutènements)
  toolsPerKm: 0.5,        // caisses d'outils par km
  terrainFactor: { plain: 1, plateau: 1, ridge: 1.2, beach: 1.3, lagoon: 3, mountain: 3, pass: 2 },
  forestFactor: 2,        // défrichement
  riverCrossing: { N: 10, Q: 3, sawnWood: 20 }, // gué aménagé ou bac à chaque traversée du fleuve
  maxWorkers: { N: 25, Q: 2 },
  // Route empierrée : calcaire et travail en plus de la piste, cantonniers payés par les Travaux publics
  pavedLimestonePerKm: 25, pavedLaborFactor: 1.5,
  pavedUpkeepPerKmMonth: 4,    // cantonniers : environ 1 N pour 25 km
  pavedDecayPerWeek: 0.02,     // sans entretien, l'empierrement s'use (de 1 à 0 en un an à budget nul) puis redevient piste
  coverageKm: 5,               // le long d'une route, l'administration porte 5 km plus loin
};

// Valeurs de départ, à calibrer
// Le fret et la traversée dépendent de la route (ROUTES) ; la route la moins chère, rendu au dépôt, est choisie
const IMPORT = {
  shipCapacityT: 150,  // cargaison maximale d'un navire
  loadingWeeks: 1,     // chargement au port d'origine
  shipNames: ['Albatros', 'Mouette', 'Étoile du Sud', 'Fortune', 'Hirondelle', 'Alcyon',
              'Persévérance', 'Cormoran', 'Vigilante', 'Espérance', 'Goéland', 'Concorde'],
};

// Sans quai, on décharge à la plage par chaloupes : capacité faible
const PORT = { name: 'Port de débarquement', builtName: 'Port', beachUnloadTPerWeek: 25 };
// Niveaux d'un port : déchargement (t par semaine), entrepôt du port (t), fonctionnement (dockers, entretien) et postes
const PORT_LEVELS = {
  beach:    { name: 'Débarquement sur la plage', unload: 25,  capacityT: 300,  opexMonth: 0,    staff: {} },
  jetty:    { name: 'Quai sauvage',              unload: 60,  capacityT: 300,  opexMonth: 250,  staff: { N: 2 } },
  port:     { name: 'Port initial',              unload: 150, capacityT: 600,  opexMonth: 800,  staff: { Q: 1, N: 6 } },
  extended: { name: 'Port agrandi',              unload: 400, capacityT: 2000, opexMonth: 1800, staff: { Q: 2, N: 14 } },
};
// Fret selon le port d'arrivée : un port proche du côté d'où vient le navire paie moins de fret et attend moins
// (côté de la carte par route maritime ; jusqu'à ±15 % de fret, une semaine de plus pour le côté opposé)
const ROUTE_SIDE = { visiwani: 'east', bahari: 'south', irin: 'west', far: 'south' };
const PORT_FREIGHT = { near: 0.85, far: 1.15, extraWeekBeyond: 0.6 };
// Cabotage : petit navire côtier entre deux ports, fret bas par tonne
const CABOTAGE = { freightPerTon: 3, weeks: 1 };

// Transport à terre hors route : charrettes à bœufs à la vitesse de marche
const TRANSPORT = { startCarts: 10, cartTons: 1, driverWageMonth: WAGES.N };
// Charrettes à bœufs selon la surface (vitesse par rapport à la marche, 1 = 30 km par jour ; charge par charrette).
// Le gain des routes vient surtout de la charge et de la régularité.
const CART_SURFACE = {
  offroad: { name: 'hors piste',      speed: 0.4, load: 0.5 },  // ~12 km par jour, sur terrain plat
  track:   { name: 'piste',           speed: 0.7, load: 1 },    // ~20 km par jour
  paved:   { name: 'route empierrée', speed: 0.9, load: 1.5 },  // ~27 km par jour, praticable toute l'année
};
// Coût d'une charrette (attelage et charretier) par jour de route : hors piste, 0,5 t à 12 km/j → 0,7 par tonne et par km
const CART_DAY_COST = 4.2;
// Entrepôts : capacité de stockage (t). Les charrettes sont rattachées à un entrepôt : elles partent de lui ou viennent à lui.
const WAREHOUSE = { capacityT: 300, borderCapacityT: 200, startCartsBorder: 0 };
// Stockage d'un site de production sans entrepôt sur sa case : plein, la production s'arrête jusqu'à la collecte
const SITE_STORAGE_T = 60;
// Avance du Trésor : une entreprise publique à court de trésorerie reçoit une avance, remboursée sur ses ventes futures
// quand sa trésorerie dépasse un mois de salaires. Pas de dividende tant que l'avance n'est pas remboursée.
const ADVANCE = { keepMonths: 1 };

// Dotation annuelle de la commission selon l'année de mandat
const ENDOWMENT = [
  { upToYear: 5, amount: 40000 },
  { upToYear: 10, amount: 30000 },
  { upToYear: 15, amount: 15000 },
];

// Bureaux administratifs : coût mensuel et portée de couverture (km)
// staff : postes de chaque bureau, pourvus sur le marché du travail (sinon postes vacants)
const OFFICE_TYPES = {
  prefecture: { name: 'Préfecture', short: 'P', ministry: 'interior', opexMonth: 1750, staff: { D: 1, Q: 3, N: 5 }, fullKm: 8, zeroKm: 15 },
  police: { name: 'Poste de police', short: 'G', ministry: 'interior', opexMonth: 900, staff: { Q: 1, N: 6 }, fullKm: 5, zeroKm: 10 },
  // Avant-poste : un chef Q, six miliciens N, entretien ; tenu par la Défense
  outpost: { name: 'Avant-poste', short: 'A', ministry: 'defense', opexMonth: 1200, staff: { Q: 1, N: 6 }, fullKm: 5, zeroKm: 10 },
  // Services sans portée de couverture (administration minimale du cahier des charges)
  customs: { name: 'Douane du port', short: 'D', ministry: 'finance', opexMonth: 560, staff: { Q: 1, N: 4 }, noCoverage: true },
  cadastre: { name: 'Bureau du cadastre', short: 'K', ministry: 'interior', opexMonth: 720, staff: { D: 1, Q: 2 }, noCoverage: true },
  civil: { name: 'État civil', short: 'E', ministry: 'interior', opexMonth: 260, staff: { Q: 1, N: 1 }, noCoverage: true },
  dispensary: { name: 'Dispensaire', short: '+', ministry: 'health', opexMonth: 450, staff: { T: 1, N: 2 }, noCoverage: true },
};
// Administration minimale : active dès 1860 (Trésor, douane, préfecture, police), puis selon le cahier des charges
const START_OFFICES = ['prefecture', 'police', 'customs'];
const ADMIN_SCHEDULE = [
  { year: 2, type: 'cadastre' },
  { year: 3, type: 'civil' },
  { year: 3, type: 'dispensary' },
];

// ---------- Budget de fonctionnement des ministères (OPEX) ----------
// staff : postes permanents payés au salaire de référence ; offices : bureaux sur le territoire ; carts : charretiers
// effect : ce qu'un budget insuffisant dégrade (part financée f entre 0 et 1)
const MINISTRY_OPEX = {
  finance:  { label: 'Trésor, perception de l’impôt et douane', staff: { D: 1, Q: 1 }, offices: true, effect: 'Perception de l’impôt', floor: 0.7 },
  works:    { label: 'Bureau des ingénieurs, corps des ouvriers et camps laissés', staff: { D: 1, Q: 2 }, corps: true, camps: true, effect: 'Productivité des chantiers', floor: 0.5 },
  interior: { label: 'Préfecture, postes de police, cadastre, état civil et immigration', offices: true, immigration: true, effect: 'Portée de l’administration', floor: 0 },
  health:   { label: 'Dispensaire', offices: true, effect: 'Soins', floor: 0 },
  foreign:  { label: 'Corps diplomatique', diplomats: true, effect: 'Missions', floor: 0 },
  defense:  { label: 'Avant-postes de la frontière', offices: true, effect: 'Portée des avant-postes', floor: 0 },
  commerce: { label: 'Charretiers, dockers et entretien des ports', carts: true, ports: true, effect: 'Charrettes et quais en service', floor: 0 },
};
const BUDGET = {
  maxShare: 1.5,              // curseur : de 0 à 150 % du besoin
  underfundedBelow: 0.8,      // sous ce seuil, la loyauté du ministère baisse chaque semaine
  loyaltyLossPerWeek: 0.5,
  resumeMonths: 1,            // les chantiers arrêtés reprennent quand la trésorerie couvre un mois de dépenses
};
// Arrêt des chantiers quand la trésorerie est vide (avant l'ouverture de la dette locale) : du premier au dernier
const STOP_ORDER = ['economy', 'agriculture', 'health', 'commerce', 'foreign', 'works', 'defense', 'interior', 'finance'];

// ---------- Dette locale ----------
const DEBT = {
  reserveMonths: 3,           // ouverture quand la réserve privée (épargne des ménages) atteint 3 mois de dépenses récurrentes
  ratePerYear: 0.06,          // à calibrer : plafond 1,5 × productivité du capital
  maturityYears: 5,
  // Crédit de trésorerie : avant l'ouverture du marché obligataire, l'État emprunte quand même à l'épargne privée
  // pour payer ses urgences (importations, missions, dossiers), à court terme et plus cher
  creditRate: 0.08,
  creditYears: 1,
};

// ---------- Loyauté des ministères et mécontentement ----------
const LOYALTY = { start: 70, refuse: 10, postpone: 2, warnBelow: 30 };
const GROUPS = { founders: 'Fondateurs (Adjedji)', contract: 'Travailleurs sous contrat (Wavisiwani)', migrants: 'Migrants du continent (Wakulima)' };
const DOSSIER = { postponeWeeks: 4, cooldownAcceptWeeks: 8, cooldownRefuseWeeks: 12 };

// Prix de référence
const PRICES = {
  grain: 0.25, fish: 1,                   // par kg
  rawWood: 8, sawnWood: 28, limestone: 5, // par tonne
  bricks: 30,                             // les 1 000
};

// ---------- Carte ----------
// Grille de 20 × 20 cases de 5 km. y = 0 au nord (frontière), y = 19 au sud (mer).
const MAP = {
  seed: 1860,
  size: 20,
  cellKm: 5,
  plateauRows: [0, 3],
  mountainRows: [4, 6],
  passCols: [9, 10],     // col central de la chaîne
  plainRows: [7, 13],
  riverRow: 13,          // le fleuve coule d'est en ouest sur cette rangée
  riverEastCol: 14,      // colonne où il descend du nord
  riverMouthCol: 6,      // colonne où il perce le dos d'âne vers la lagune
  coastRows: [16, 18],   // lagune et plage ; le dos d'âne occupe les rangées entre plaine et côte
  southmostLandRow: 18,
};

// speed : vitesse de marche relative à 30 km/jour (0 = infranchissable à pied)
const TERRAINS = {
  sea:      { name: 'Mer',              color: [52, 98, 130],   speed: 0 },
  beach:    { name: 'Plage',            color: [228, 212, 160], speed: 1 },
  lagoon:   { name: 'Lagune',           color: [120, 170, 172], speed: 0.3 },
  ridge:    { name: 'Dos d’âne côtier', color: [168, 176, 110], speed: 0.9 },
  river:    { name: 'Fleuve',           color: [70, 130, 170],  speed: 0.4 },
  plain:    { name: 'Plaine',           color: [180, 198, 124], speed: 1 },
  mountain: { name: 'Montagne',         color: [150, 128, 104], speed: 0.35 },
  pass:     { name: 'Col',              color: [176, 154, 120], speed: 0.6 },
  plateau:  { name: 'Plateau',          color: [208, 190, 132], speed: 0.9 },
};
const FOREST_SPEED = 0.6;
// Seuil de bruit au-dessus duquel une case est boisée (plus bas = plus de forêt)
const FOREST_THRESHOLD = { ridge: 0.45, plain: 0.6, mountain: 0.68, pass: 0.62, plateau: 0.78 };

// Palmeraies naturelles : basses terres humides (bords de lagune, vallée du fleuve), hors forêt
const PALMS = { maxAlt: 120, chance: 0.55 };

// Gisements possibles (cachés tant qu'ils ne sont pas prospectés)
const DEPOSITS = { limestone: 'Calcaire', clay: 'Argile', iron: 'Fer', coal: 'Charbon', sulfur: 'Soufre' };

// ---------- Interface ----------
// L'horloge avance jour par jour ; la simulation tourne chaque semaine (tous les 7 jours).
// ×1 = 100 ans de jeu en 40 heures réelles, soit environ 4 s par jour.
const BASE_DAYS_PER_SECOND = 36525 / (40 * 3600);
const SPEEDS = [0, 0.5, 1, 4, 16]; // multiplicateurs de la vitesse de base (0 = pause)

const LAYERS = [
  { id: 'relief', name: 'Relief' },
  { id: 'coverage', name: 'Couverture' },
  { id: 'population', name: 'Population' },
  { id: 'flows', name: 'Flux et navires' },
  { id: 'sites', name: 'Chantiers et camps' },
];

// role : ce que fait le bureau, affiché en tête de son volet
const BUREAUS = [
  { id: 'construction', name: 'Chantiers', group: 'Construction', role: 'Toute la construction du territoire.' },
  { id: 'governor', name: 'Gouverneur', group: 'Institutions', role: 'Vue d’ensemble du territoire et alertes.' },
  { id: 'council', name: 'Conseil', group: 'Institutions', role: 'Conseil des locaux.' },
  { id: 'commission', name: 'Commission', group: 'Institutions', role: 'Cahier des charges du mandat.' },
  { id: 'stats', name: 'Institut des statistiques', group: 'Institutions', role: 'Séries chiffrées du territoire, semaine par semaine.' },
  { id: 'finance', name: 'Finances', group: 'Ministères', role: 'Trésor, recettes et dépenses.' },
  { id: 'economy', name: 'Économie', group: 'Ministères', role: 'Stratégie économique et grands choix.' },
  { id: 'commerce', name: 'Commerce', group: 'Ministères', role: 'Port, navires, importations et flux de marchandises.' },
  { id: 'interior', name: 'Intérieur', group: 'Ministères', role: 'Administration du territoire.' },
  { id: 'works', name: 'Travaux publics', group: 'Ministères', role: 'Chantiers publics : projets, ouvriers, matériaux.' },
  { id: 'health', name: 'Santé', group: 'Ministères', role: 'Santé publique.' },
  { id: 'agriculture', name: 'Agriculture', group: 'Ministères', role: 'Terres et production agricole.' },
  { id: 'defense', name: 'Défense', group: 'Ministères', role: 'Milice et sécurité.' },
  { id: 'foreign', name: 'Relations extérieures', group: 'Ministères', role: 'Missions et relations avec les voisins.' },
];
const BUREAU_TABS = ['Résumé exécutif', 'OPEX', 'CAPEX', 'Réformes'];
