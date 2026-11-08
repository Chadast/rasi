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
const GOODS = {
  sawnWood:  { name: 'Bois scié',         unit: 't',          tons: 1,    importPrice: 28 },
  limestone: { name: 'Calcaire',          unit: 't',          tons: 1,    importPrice: 5 },
  tools:     { name: 'Outils',            unit: 'caisses',    tons: 0.05, importPrice: 25 },
  food:      { name: 'Vivres',            unit: 't',          tons: 1,    importPrice: 250 },
  cart:      { name: 'Charrettes à bœufs', unit: 'charrettes', tons: 0.5,  importPrice: 200, fleet: true },
};

// Valeurs de départ, à calibrer
const IMPORT = {
  origin: 'Bahari',
  freightPerTon: 5,    // fret maritime par tonne
  shipCapacityT: 150,  // cargaison maximale d'un navire
  loadingWeeks: 1,     // chargement au port d'origine
  crossingWeeks: 3,    // traversée
  shipNames: ['Albatros', 'Mouette', 'Étoile du Sud', 'Fortune', 'Hirondelle', 'Alcyon',
              'Persévérance', 'Cormoran', 'Vigilante', 'Espérance', 'Goéland', 'Concorde'],
};

// Sans quai, on décharge à la plage par chaloupes : capacité faible
const PORT = { name: 'Port de débarquement', beachUnloadTPerWeek: 25 };

// Transport à terre hors route : charrettes à bœufs à la vitesse de marche
const TRANSPORT = { startCarts: 10, cartTons: 1, driverWageMonth: WAGES.N };

// Dotation annuelle de la commission selon l'année de mandat
const ENDOWMENT = [
  { upToYear: 5, amount: 40000 },
  { upToYear: 10, amount: 30000 },
  { upToYear: 15, amount: 15000 },
];

// Bureaux administratifs : coût mensuel et portée de couverture (km)
const OFFICE_TYPES = {
  prefecture: { name: 'Préfecture', short: 'P', opexMonth: 1750, fullKm: 8, zeroKm: 15 },
  police: { name: 'Poste de police', short: 'G', opexMonth: 900, fullKm: 5, zeroKm: 10 },
};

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
  { id: 'sites', name: 'Chantiers' },
];

const BUREAUS = [
  { id: 'governor', name: 'Gouverneur', group: 'Institutions' },
  { id: 'council', name: 'Conseil', group: 'Institutions' },
  { id: 'commission', name: 'Commission', group: 'Institutions' },
  { id: 'finance', name: 'Finances', group: 'Ministères' },
  { id: 'interior', name: 'Intérieur', group: 'Ministères' },
  { id: 'works', name: 'Travaux publics', group: 'Ministères' },
  { id: 'health', name: 'Santé', group: 'Ministères' },
  { id: 'agriculture', name: 'Agriculture', group: 'Ministères' },
  { id: 'defense', name: 'Défense', group: 'Ministères' },
  { id: 'foreign', name: 'Relations extérieures', group: 'Ministères' },
];
const BUREAU_TABS = ['Résumé exécutif', 'OPEX', 'CAPEX', 'Réformes'];
