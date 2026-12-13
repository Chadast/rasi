'use strict';
// Rasi – données de la carte et de l'espace : surfaces utiles, carte et terrains, forêts, palmeraies, gisements, vitesses du jeu et calques.


// ---------- Espace (v2 finale, lot 4) ----------
// Une case fait 5 × 5 km, soit 2 500 ha. Surface utile : part de la case où l'on peut bâtir, cultiver ou loger.
const SPACE = {
  cellHa: 2500,              // hectares d'une case
  usefulShare: { plain: 0.85, plateau: 0.8, ridge: 0.6, beach: 0.5, pass: 0.4, lagoon: 0.3, mountain: 0.25 }, // part utile par terrain
  forestUseful: 0.3,         // case boisée : 30 % utile, le reste est de la forêt (en hectares)
  levelShare: 0.5,           // un agrandissement ajoute la moitié de l'emprise de base par niveau
  farmHaPerWorker: 1,        // ferme vivrière : 1 ha par ouvrier (20 ha au niveau 1)
  footprint: { charcoal: 2, quarry: 5, clayPit: 3, ironMine: 5, fishery: 0.5, sawpit: 0.5, toolworks: 0.1, cartwright: 0.1, bloomery: 1, brickworks: 2, soapworks: 0.2, logging: 0, palm: 0, ranch: 50, slaughterhouse: 0.3, oilMill: 0.3 }, // ha au niveau 1 ; ranch : le pré du cheptel (3 têtes par hectare)
  warehouseHa: 1,            // entrepôt : 1 ha, plus 1 ha par niveau
  portHa: 5,                 // port
  officeHa: 0.4,             // bureaux, dispensaire, police : sur la réserve administrative d'un bourg, sinon 0,4 ha
  outpostHa: 1,              // avant-poste
  roadHaPerKm: 1,            // piste ou route : 1 ha par km traversé
  townHa: 18.5,              // bourg de 600 places : 18,5 ha (65 % de lots, 20 % de voirie, 10 % de réserve administrative, 5 % de marché)
  townPlaces: 600,           // places d'un bourg
  townShares: { lots: 0.65, roads: 0.2, admin: 0.1, market: 0.05 }, // découpage d'un bourg
  lotM2PerPerson: 200,       // 200 m² de lot par habitant
  independentHa: 1,          // un indépendant cultive 1 ha, sur la case où il habite
  neighborRadius: 1,         // un poste est pourvu par les habitants de sa case ou des 8 cases voisines
  coastKmPerSide: 5,         // 5 km de côte par côté bordé par la mer
  coastShare: { beach: 0.6, plain: 0.6, ridge: 0.3, lagoon: 0.3, plateau: 0.1, mountain: 0.1, pass: 0.1 }, // part accostable
  fisheryShoreM: 200,        // une pêcherie prend 200 m de rivage accostable
  palmShare: 0.3,            // une case de plage porte une palmeraie naturelle sur 30 % de sa surface (750 ha)
  palmTPerHaYear: 2.75,      // noix de palme par hectare et par an (lot R5 : l'équivalent de 0,41 t d'huile)
  palmTPerWorkerYear: 6.6,   // un cueilleur récolte 6,6 t de noix par an (≈ 2,4 ha)
  forestTPerHa: 108,         // bois brut par hectare coupé (1 ha par bûcheron et par an = 9 t par mois)
  forestRotationYears: 30,   // avec la sylviculture, la forêt se régénère sur 30 ans
  fishKPerCoastKm: 24,       // stock de poisson à l'équilibre, par km de côte (t)
  fishGrowthMonth: 0.1,      // reconstitution : 10 % par mois au plus (logistique) ; prise soutenable = 3 t par mois et par côté (5 km)
};

// ---------- Carte ----------
// Grille de 20 × 20 cases de 5 km. y = 0 au nord (frontière), y = 19 au sud (mer).
// Mise à jour géographique, lot G1 (13 décembre 2026) : la carte vient de la carte réelle du territoire (MAP_REAL, data_carte_reelle.js).
const MAP = {
  seed: 1860,
  size: 20,
  cellKm: 5,
};
// Règles qui tirent le terrain d'une case de ses 400 points mesurés (validées par l'auteur le 13 décembre 2026)
const MAP_RULES = {
  landMin: 0.25,        // moins de 25 % de terre : mer, ou lagune si l'eau est surtout de la lagune
  coastMax: 0.9,        // de 25 à 90 % de terre : côte
  plainMaxAlt: 100,     // plaine sous 100 m d'altitude moyenne
  hillsMaxAlt: 300,     // collines de 100 à 300 m
  plateauMaxAlt: 700,   // plateau de 300 à 700 m, si la pente moyenne reste sous 5° ; montagne au-delà
  plateauMaxSlope: 5,
  passes: 2,            // deux cols : les passages les plus bas du nord à la plaine
  passGapCols: 2,       // le second col est à plus de 2 colonnes du premier
  forestShare: 0.3,     // une case est dite boisée quand la forêt couvre 30 % de ses terres (sa forêt se compte toujours en hectares)
  palmMinHa: 50,        // une palmeraie compte à partir de 50 ha
  depositShares: [0.5, 0.85], // taille d'un gisement, par rang de volume parmi ceux du même minerai : 50 % petits, 35 % moyens, 15 % grands
};

// speed : vitesse de marche relative à 30 km/jour (0 = infranchissable à pied)
// color : teintes de relief de la charte « carte d'état-major » (haute mer rayée au rendu)
const TERRAINS = {
  sea:      { name: 'Mer',              color: [95, 136, 164],  speed: 0 },   // haute mer #5F88A4 (eaux côtières #93B3C6)
  beach:    { name: 'Côte',            color: [239, 220, 161], speed: 1 },   // côte sableuse #EFDCA1
  lagoon:   { name: 'Lagune',           color: [167, 203, 207], speed: 0.3 }, // #A7CBCF
  ridge:    { name: 'Collines', color: [199, 156, 109], speed: 0.9 }, // collines #C79C6D
  plain:    { name: 'Plaine',           color: [184, 199, 140], speed: 1 },   // #B8C78C (plaine humide #9EAE70 au bord du fleuve)
  mountain: { name: 'Montagne',         color: [172, 127, 86],  speed: 0.35 },// collines hautes #AC7F56
  pass:     { name: 'Col',              color: [190, 146, 100], speed: 0.6 },
  plateau:  { name: 'Plateau',          color: [228, 207, 153], speed: 0.9 }, // savane sèche #E4CF99
};
const FOREST_SPEED = 0.6;
// Gisements possibles (cachés tant qu'ils ne sont pas prospectés)
const DEPOSITS = { limestone: 'Calcaire', clay: 'Argile', iron: 'Fer', coal: 'Charbon', sulfur: 'Soufre' };

// ---------- Interface ----------
// L'horloge avance jour par jour ; la simulation tourne chaque semaine (tous les 7 jours).
// ×1 = 100 ans de jeu en 40 heures réelles, soit environ 4 s par jour.
const BASE_DAYS_PER_SECOND = 36525 / (40 * 3600);
const SPEEDS = [0, 0.5, 1, 4, 16]; // multiplicateurs de la vitesse de base (0 = pause)

const LAYERS = [
  { id: 'relief', name: 'Relief', key: '#C79C6D' },
  { id: 'coverage', name: 'Couverture', key: '#2F5A7A' },
  { id: 'population', name: 'Population', key: '#B23A2E' },
  { id: 'flows', name: 'Flux et navires', key: '#9A6A45' },
  { id: 'sites', name: 'Chantiers et camps', key: '#C9A25A' },
  { id: 'defense', name: 'Défense', key: '#7A3E5C' },
];
