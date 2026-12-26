'use strict';
// Rasi – données de la carte et de l'espace : surfaces utiles, carte et terrains, forêts, palmeraies, gisements, vitesses du jeu et calques.


// ---------- Espace (v2 finale, lot 4) ----------
// Une case fait 5 × 5 km, soit 2 500 ha. Surface utile : part de la case où l'on peut bâtir, cultiver ou loger.
const SPACE = {
  cellHa: 2500,              // hectares d'une case
  usefulShare: { plain: 0.85, plateau: 0.8, river: 0.7, ridge: 0.6, beach: 0.5, pass: 0.4, lagoon: 0.3, mountain: 0.25 }, // part utile par terrain
  forestUseful: 0.3,         // case boisée : 30 % utile, le reste est de la forêt (en hectares)
  levelShare: 0.5,           // un agrandissement ajoute la moitié de l'emprise de base par niveau
  farmHaPerWorker: 1,        // ferme vivrière et champ de coton : 1 ha par ouvrier (20 ha au niveau 1)
  footprint: { charcoal: 2, quarry: 5, clayPit: 3, ironMine: 5, coalMine: 5, fishery: 0.5, sawpit: 0.5, toolworks: 0.1, cartwright: 0.1, bloomery: 1, brickworks: 2, limeKiln: 1, cementWorks: 2, soapworks: 0.2, logging: 0, palm: 0, ranch: 50, slaughterhouse: 0.3, dairyWorks: 0.3, saltworks: 2, curing: 0.3, oilMill: 0.3, weaving: 0.3, tailor: 0.1, fineTailor: 0.1, tannery: 0.5, pottery: 0.3, furnitureWorks: 0.3, applianceWorks: 0.3 }, // ha au niveau 1 ; ranch : le pré du cheptel (3 têtes par hectare)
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
  coastShare: { beach: 0.6, plain: 0.6, ridge: 0.3, lagoon: 0.3, river: 0.3, plateau: 0.1, mountain: 0.1, pass: 0.1 }, // part accostable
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
// color : teintes de relief de la charte « carte d'état-major » (haute mer rayée au rendu)
const TERRAINS = {
  sea:      { name: 'Mer',              color: [95, 136, 164],  speed: 0 },   // haute mer #5F88A4 (eaux côtières #93B3C6)
  beach:    { name: 'Plage',            color: [239, 220, 161], speed: 1 },   // côte sableuse #EFDCA1
  lagoon:   { name: 'Lagune',           color: [167, 203, 207], speed: 0.3 }, // #A7CBCF
  ridge:    { name: 'Dos d’âne côtier', color: [199, 156, 109], speed: 0.9 }, // collines #C79C6D
  river:    { name: 'Fleuve',           color: [47, 90, 122],   speed: 0.4 }, // bleu de Prusse #2F5A7A
  plain:    { name: 'Plaine',           color: [184, 199, 140], speed: 1 },   // #B8C78C (plaine humide #9EAE70 au bord du fleuve)
  mountain: { name: 'Montagne',         color: [172, 127, 86],  speed: 0.35 },// collines hautes #AC7F56
  pass:     { name: 'Col',              color: [190, 146, 100], speed: 0.6 },
  plateau:  { name: 'Plateau',          color: [228, 207, 153], speed: 0.9 }, // savane sèche #E4CF99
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
  { id: 'relief', name: 'Relief', key: '#C79C6D' },
  { id: 'coverage', name: 'Couverture', key: '#2F5A7A' },
  { id: 'population', name: 'Population', key: '#B23A2E' },
  { id: 'flows', name: 'Flux et navires', key: '#9A6A45' },
  { id: 'sites', name: 'Chantiers et camps', key: '#C9A25A' },
  { id: 'defense', name: 'Défense', key: '#7A3E5C' },
  { id: 'court', name: 'Justice', key: '#5B3D68', title: 'Accès au juge : plus la case est foncée, plus le tribunal (ou, sans tribunal, le préfet) est proche.' },
  { id: 'places', name: 'Bâtiments et pistes', key: '#6B4423' },
  // Calques à thème (revue de l'interface) : cumulables ; éteindre les autres pour ne voir qu'un thème
  { id: 'owners', name: 'Propriétaires', key: '#7A3E5C', title: 'Bleu : à l’État. Sable : une société seule. Autre couleur : un groupe, avec le nom de son patron.' },
  { id: 'jobs', name: 'Emplois et chômeurs', key: '#2F5A7A', title: 'En haut à gauche, les emplois de la case ; en haut à droite, ses chômeurs (la case rougit avec leur nombre).' },
  { id: 'agri', name: 'Production agricole', key: '#3D7A3D', title: 'Ce que produisent par mois les fermes, palmeraies, ranchs, pêcheries et exploitations forestières de la case, aux prix du marché (au milieu de la case).' },
  { id: 'output', name: 'Valeur produite', key: '#B08A2E', title: 'Ce que produisent par mois tous les sites de la case, aux prix du marché (en bas de la case).' },
];
