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
const START_STOCK = { food: 300, tools: 10 }; // 300 sacs (30 t) de vivres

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
  food:      { name: 'Vivres',             unit: 'sacs',       tons: 0.1,  importPrice: 128 }, // sac de 100 kg ; rendu au port (fret, douane) ≈ 1 400 la tonne
  consumerGoods: { name: 'Biens de consommation', unit: 'caisses', tons: 0.05, importPrice: 20 }, // vêtements, savon, divers
  fish:      { name: 'Poisson',            unit: 'kg',         tons: 0.001, importPrice: 2 }, // au kilo ; ≈ 2 000 la tonne
  palmOil:   { name: 'Huile de palme',     unit: 't',          tons: 1,    importPrice: 1700, exportOnly: true },
  // Phase 2 : énergie et nouvelles chaînes. localOnly : ne voyage pas par mer (trop pondéreux ou trop fragile pour son prix) ;
  // importPrice sert alors de prix de référence intérieur. Briques : prix de référence 30 les 1 000 (cahier des charges).
  charcoal:  { name: 'Charbon de bois',    unit: 't',          tons: 1,    importPrice: 150, localOnly: true },
  ironOre:   { name: 'Minerai de fer',     unit: 't',          tons: 1,    importPrice: 40,  localOnly: true },
  clay:      { name: 'Argile',             unit: 't',          tons: 1,    importPrice: 4,   localOnly: true },
  bricks:    { name: 'Briques',            unit: 'milliers',   tons: 2.5,  importPrice: 30 },
  soap:      { name: 'Savon',              unit: 't',          tons: 1,    importPrice: 600, localOnly: true }, // savon local, prix de référence 0,6 le kg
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
  // Le stock du pays d'abord : tant qu'il reste au moins une unité libre d'un bien quelque part (1 t, 1 caisse, 1 millier),
  // pas d'importation automatique de ce bien ; et jamais plus de 100 t d'un même bien en mer à la fois
  minNationalStock: 1,
  maxAtSeaT: 100,
  // Le port garde libre de quoi décharger ce nombre de navires (IMPORT.shipCapacityT chacun), au plus cette part de sa place :
  // la production des sites ne remplit que le reste. Un bien attendu à l'export (contrat, accord) y entre toujours, dans la limite de la place.
  portShipReserve: 2,
  portReserveMaxShare: 0.5,
};
// Réserves du port par défaut : ce que le Commerce garde en stock, en plus des besoins des chantiers
const PORT_RESERVES = { food: 200, tools: 10 }; // 200 sacs (20 t)

// ---------- Commerce extérieur (jalon 7) ----------
// importPrice des biens = prix mondial. Chaque route a son délai et son fret par tonne (frais fixes + distance).
// sells : ce que le pays vend, avec un facteur de prix ('all' = la tutelle vend de tout, sauf ce qui ne s'exporte que de Rasi).
// Routes de terre : seulement par un poste frontière (l'avant-poste nord) ; fret jusqu'à la frontière, puis transport terrestre.
const ROUTES = {
  visiwani: { name: 'Visiwani',        mode: 'sea',  weeks: 1, freightPerTon: 6,  sells: { consumerGoods: 1, palmOil: 1 } },
  bahari:   { name: 'Bahari',          mode: 'sea',  weeks: 4, freightPerTon: 22, sells: 'all' },
  irin:     { name: 'Irin',            mode: 'land', weeks: 4, freightPerTon: 20, sells: { iron: 0.85, tools: 0.85 }, transit: true }, // par la terre, à travers le col : seulement avec un accord de transit
  far:      { name: 'Marché lointain', mode: 'sea',  weeks: 7, freightPerTon: 30, sells: { consumerGoods: 0.9 } },
  agba:     { name: 'Agba',            mode: 'land', weeks: 2, freightPerTon: 10, sells: { food: 1 } },
  aarin:    { name: 'Aarin',           mode: 'land', weeks: 2, freightPerTon: 10, sells: { food: 1 } },
  miji:     { name: 'Miji',            mode: 'land', weeks: 3, freightPerTon: 10, sells: { consumerGoods: 1, fish: 1, tools: 1 } },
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
// buys et sells : [volMin, volMax, facteurMin, facteurMax] par mois (même gabarit des deux côtés, en attendant la calibration)
const MARKETS = {
  visiwani: { name: 'Visiwani', role: 'nation insulaire, importe presque tout',
    buys: { rawWood: [60, 150, 0.95, 1.1], sawnWood: [20, 60, 0.95, 1.1], limestone: [60, 150, 0.95, 1.1], food: [100, 300, 0.95, 1.05], fish: [2000, 8000, 0.95, 1.05] },
    sells: { consumerGoods: [20, 60, 0.9, 1], palmOil: [5, 15, 0.95, 1.05] } },
  bahari: { name: 'Bahari', role: 'puissance maritime, tutelle',
    buys: { palmOil: [10, 30, 0.95, 1.05] },
    sells: { tools: [10, 30, 0.85, 0.95], consumerGoods: [20, 60, 0.9, 1], iron: [5, 20, 0.9, 1] } },
  irin: { name: 'Irin', role: 'puissance sidérurgique',
    buys: { palmOil: [10, 25, 1, 1.1] },
    sells: { iron: [10, 40, 0.75, 0.85], tools: [10, 30, 0.75, 0.85] } },
  miji: { name: 'Miji', role: 'confédération de l’est, par la frontière',
    buys: { rawWood: [50, 150, 0.9, 1.05], limestone: [30, 80, 0.9, 1.05], fish: [2000, 6000, 0.9, 1.05] },
    sells: { consumerGoods: [20, 60, 0.95, 1.05], fish: [500, 2000, 0.85, 0.95], tools: [10, 30, 0.9, 1] } },
  agba: { name: 'Agba', role: 'ancien État de l’ouest, par la frontière',
    buys: { sawnWood: [5, 15, 0.9, 1], tools: [5, 20, 0.9, 1] },
    sells: { food: [50, 200, 0.8, 0.9] } },
  aarin: { name: 'Aarin', role: 'pays du milieu, par la frontière',
    buys: { limestone: [10, 30, 0.9, 1], palmOil: [1, 4, 0.9, 1] },
    sells: { food: [50, 200, 0.8, 0.95] } },
  far: { name: 'Marché lointain', role: 'au-delà des mers',
    buys: { palmOil: [20, 60, 1, 1.15] },
    sells: { consumerGoods: [20, 60, 0.8, 0.9] } },
};
// ---------- Pays voisins et marchés extérieurs (v2 finale, lot 8) ----------
// Le relief fait bouchon : des chaînes de montagnes longent les côtes, de vastes plaines à l'intérieur. Rasi : 10 000 km², au bout d'un cap.
const COUNTRIES = {
  visiwani: { position: 'en face, île de 40 km de long', role: 'plantations', areaKm2: 2500, pop1860: 175000 },
  agba:     { position: 'ouest (terre)', role: 'ancien État, s’élargit vers l’intérieur', areaKm2: 90000, pop1860: 1800000 },
  miji:     { position: 'est (terre)', role: 'nation commerciale, longue bande côtière', areaKm2: 55000, pop1860: 830000 },
  aarin:    { position: 'milieu (terre)', role: 'nation bipolaire, en guerre, sur la plaine', areaKm2: 50000, pop1860: 1500000 },
  irin:     { position: 'col du milieu, grande nation du nord', role: 'puissance sidérurgique', areaKm2: 300000, pop1860: 6000000 },
};
const DEMAND = {
  popGrowthYear: 0.01,      // la population de chaque pays croît d'environ 1 % par an
  // Consommation par habitant et par an (t ; briques en milliers, outils en caisses)
  perCapitaYear: { food: 0.2, rawWood: 0.5, sawnWood: 0.02, fish: 0.008, limestone: 0.03, bricks: 0.01, soap: 0.002, charcoal: 0.03, palmOil: 0.003, tools: 0.05 },
  countedInUnits: ['bricks', 'tools'],
  // Part produite sur place (1 = autosuffisant ou vendeur)
  selfShare: {
    visiwani: { food: 0.4, rawWood: 0.3, sawnWood: 0.2, fish: 0.8, limestone: 0.2, bricks: 0.3, soap: 0.2, charcoal: 0.3, palmOil: 1, tools: 0 },
    agba:     { food: 1, rawWood: 0.9, sawnWood: 0.8, fish: 0.9, limestone: 0.9, bricks: 0.9, soap: 0.7, charcoal: 0.9, palmOil: 0.5, tools: 0.5 },
    miji:     { food: 0.5, rawWood: 0.6, sawnWood: 0.6, fish: 1, limestone: 0.7, bricks: 0.6, soap: 0.6, charcoal: 0.6, palmOil: 0.5, tools: 1 },
    aarin:    { food: 1, rawWood: 0.5, sawnWood: 0.4, fish: 0.3, limestone: 0.5, bricks: 0.5, soap: 0.4, charcoal: 0.5, palmOil: 0.5, tools: 0.3 },
    irin:     { food: 0.4, rawWood: 0.5, sawnWood: 0.6, fish: 0.5, limestone: 0.6, bricks: 0.8, soap: 0.6, charcoal: 0.5, palmOil: 0.3, tools: 1 },
  },
  // Demande industrielle d'Irin : 20 000 t de fer par an (par tonne de fer)
  irinIronTYear: 20000,
  irinPerIronT: { charcoal: 6, limestone: 0.5, ironOre: 0.5, clay: 0.2, rawWood: 0.3 },
  irinIndustryShare: 0.10,  // part de base de Rasi dans la demande industrielle d'Irin
  baseShare: { visiwani: 0.20, miji: 0.10, aarin: 0.10, agba: 0.05, irin: 0.02 }, // part captable de base
  shareCapMult: 3,          // la part est plafonnée à 3 fois la part de base
  minOfferShare: 0.02,      // une offre propose au moins 2 % du débouché
  unlimited: 100000,        // Bahari et le marché lointain : sans limite pratique (le quai de Rasi limite)
  unlimitedGoods: ['palmOil', 'fish', 'soap'],
  priceRange: [0.9, 1.05],  // prix offerts, en part du prix départ Rasi
};
// Accord de transit (nécessaire pour Irin) : poste frontière, puis accord avec un pays de passage
const TRANSIT = {
  via: ['agba', 'miji', 'aarin'],
  feeRange: [0.05, 0.15],   // droit de transit : 5 à 15 % de la valeur, payé au pays de passage
  years: [3, 10],           // durée
  colWeeks: 2,              // plus 2 semaines pour le col
  colFreightPerTon: 10,     // fret du tronçon du col
  aarinCloseChance: 0.15,   // la guerre ferme la route d'Aarin d'un mois à l'autre
  aarinReopenChance: 0.4,
};
// Étude de marché : un dossier du pays, qui vieillit (une nouvelle mission le met à jour)
const MARKET_STUDY = { staleMonths: 12 };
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
// Négociation (phase 4) : au lieu d'accepter ou refuser, une contre-proposition (prix, volume, durée, préavis, garanties).
// Le partenaire juge selon son intérêt (ses besoins et ses surplus : tables MARKETS et LENDERS), l'écart avec ce qu'il accepte
// et la relation. Il accepte, revient avec une autre offre, ou refuse. Trois tours au plus ; un échec fait baisser la relation.
// Patch 2, lot 8 : renégociation automatique. 3 mois avant la fin d'un contrat de vente, d'un fournisseur ou d'un accord
// commercial, le partenaire envoie une délégation (sans frais pour Rasi) avec une offre de renouvellement
const RENEWAL = {
  monthsBefore: 3,           // la délégation arrive 3 mois avant le terme
  urgentMonths: 1,           // sans réponse, alerte « Urgent » un mois avant le terme (« À surveiller » avant)
  goodShare: 0.9,            // au moins 90 % des mois bien livrés : jusqu'à +20 % de volume…
  moreVolume: 0.2,
  badShare: 0.7,             // … sous 70 % : moins de volume (−20 %) et un prix plus bas (−5 %)
  lessVolume: 0.2,
  lowerPrice: 0.05,
  supplierDelayOkDays: 10,   // fourniture régulière : une cargaison déchargée dans ce délai au-delà de l'arrivée prévue compte « à l'heure »
  supplierDelayHist: 12,     // nombre de cargaisons gardées pour juger la régularité d'un fournisseur
};
const NEGOTIATION = {
  rounds: 3,
  tolerance: 0.2,          // au-delà de 20 % d'écart avec ce qu'il accepte, le partenaire refuse
  relationEffect: 0.004,   // chaque point de relation au-dessus de 50 élargit ses limites de 0,4 % (et les resserre en dessous)
  failRelation: -2,        // relation perdue sur un échec
  answerWeeks: [1, 2],     // l'envoyé du partenaire consulte sa marge de manœuvre : réponse en 1 à 2 semaines
  noticeMonths: [1, 6],    // préavis acceptés
  months: [12, 60],        // durées de contrat acceptées (mois)
  agreementYears: [3, 10], // durées d'accord acceptées (ans)
  loanExtraYears: 2,       // un prêteur accepte d'allonger un peu la durée
  inKindPrice: 0.9,        // prêt remboursé en nature : le bien est compté à 90 % du prix que le prêteur paie d'habitude
};
const DIPLOMACY = {
  startDiplomats: 1,       // un seul envoyé au départ ; chaque autre coûte un salaire D permanent
  relationStart: 50,       // relation de départ avec chaque pays (0 à 100)
  offerMonths: [12, 36],   // durée des contrats proposés
  offerValidWeeks: 26,     // une offre non acceptée expire
  exclusiveChance: 0.2, preferenceChance: 0.3,
  preferenceBonus: 1.05,   // une clause de préférence améliore le prix de 5 % et la relation
  penaltyShare: 0.25,      // pénalité : 25 % de la valeur non livrée
  deliveredOk: 0.9,        // livrer au moins 90 % du volume du mois
  relationLossMax: 4,      // relation perdue pour un mois sans rien livrer (proportionnelle à la part non livrée)
  relationGain: 2,         // relation gagnée pour un mois bien livré
  terminationLoss: 10,     // relation perdue quand Rasi résilie un contrat avant son terme
  noticeMonths: 3,         // préavis : aucune livraison exigée pendant les 3 premiers mois
  rampMonths: 3,           // puis 50 % du volume pendant un trimestre, 100 % ensuite
  rampShare: 0.5,
};

// ---------- Ménages et commerçants (agrégés) ----------
// Les actifs sans emploi salarié sont des cultivateurs et artisans indépendants : revenu proche de l'étalon,
// en partie des vivres vendues au marché ; ce revenu informel n'est pas imposé (l'impôt porte sur les salaires et les bénéfices privés).
const HOUSEHOLDS = {
  activeShare: 0.25,              // un actif pour 4 habitants (1 actif, une femme, deux enfants)
  ucActive: 1,                    // unités de consommation : 1 pour l'actif
  ucDependent: 0.6,               // … 0,8 pour la femme et 0,5 par enfant : 1,8 pour 3 personnes à charge (2,8 par ménage)
  foodNeedTPerUCMonth: 0.0167,    // besoin alimentaire : 0,0167 t par unité et par mois (200 kg par an)
  fishShare: 0.12,                // cuisine côtière : les ménages veulent 12 % de leur besoin en poisson, même un peu plus cher (s'il y en a)
  independentTPerHaMonth: 0.05,   // un indépendant récolte 0,6 t par hectare et par an ; la famille mange, le surplus se vend
  wageIndexMonth: 0,              // les salaires sont indexés une fois par an (janvier) sur l'indice des prix du panier
  wageIndexShare: 0.5,            // indexation partielle : les salaires ne suivent que 50 % de la hausse de l'indice des prix sur l'année
  wageIndexCap: 0.05,             // au plus +5 % par an ; jamais à la baisse (le gain de productivité devient du pouvoir d'achat)
  inflationAlert: 0.05,           // alerte « À surveiller » au-delà de 5 % d'inflation sur un an
  cpiBasket: { food: 0.467, rawWood: 0.1, consumerGoods: 1, soap: 0.002 }, // panier de référence d'un ménage par mois (unités de chaque bien)
  independentIncomeMonth: 100,    // revenu d'un indépendant
  independentFoodTMonth: 0.1,     // vivres qu'un indépendant vend au marché (t par mois)
  // Panier : l'alimentation d'abord (selon le besoin réel), puis le reste : logement 30 %, énergie 20 %, biens 35 %, épargne 15 %, mobilité 0
  basket: { rent: 0.30, energy: 0.20, goods: 0.35, savings: 0.15, mobility: 0 },
  palmShareOfGoods: 0.02,         // une petite part du « divers » va à l'huile de palme locale
};
const TRADERS = {
  margin: 0.08,                   // marge des commerçants sur ce qu'ils revendent
  stockWeeks: 4,                  // stock visé par les commerçants (semaines de ventes)
  minImportValue: 300,            // pas de navire pour moins que cela
  startCash: 5000,                // fonds de roulement des commerçants en 1860 (apporté avec les colons)
};
// Commerçants individuels (v2 finale, lot 6) : chacun sa caisse, ses boutiques, sa marge ; ils achètent à la Société nationale et aux producteurs
const MERCHANTS = {
  startCount: 10,            // les 5 000 apportés en 1860 : 10 commerçants à 500, installés au marché de la capitale
  startCapital: 500,         // capital de départ d'un commerçant
  license: 100,              // licence demandée au Commerce
  entryUnservedMonth: 300,   // un candidat se présente quand la demande non servie d'un marché dépasse 300 par mois…
  entryMarginCover: 2,       // … et que la marge de référence sur sa part attendue (ventes de la spécialité et ce qui manque, partagées entre les places) paie deux fois sa place (il vit de l'autre moitié)
  marginRange: [0.10, 0.14], // marge visée, tirée au hasard
  marginRef: 0.12,           // marge de référence
  marginStep: 0.005,         // la marge monte si le stock part trop vite, baisse s'il en reste
  marginBounds: [0.03, 0.25],
  stockWeeksRange: [2, 6],   // semaines de stock visées, tirées au hasard
  refSalesPerPostMonth: 2500,// ventes de référence par poste (commerçant ou vendeur)
  exitBelow: 250,            // sort de la course sous la moitié de son capital de départ (caisse et stock)
  exitBuyback: 0.5,          // son stock est racheté à 50 % du prix du marché (par la Société nationale) ; le test de sortie le compte à ce prix
  exitNoSalesWeeks: 8,       // un commerçant qui n'a rien vendu pendant 8 semaines d'affilée sort de la course, quel que soit son patrimoine
  ownerDrawQ: 1,             // le commerçant vit de sa marge : la moitié de la marge de la semaine, au plus un salaire Q
  keepWeeks: 1,              // fonds de roulement gardé en caisse avant le réassort : une semaine de frais fixes (place, vendeurs, son salaire)
  expandStockShare: 0.5,     // pour prendre une place de plus, il faut de quoi en remplir la moitié, plus 4 semaines de frais fixes
  negociantExtraWeeks: 2,    // un négociant passe de plus grosses commandes (semaines de stock en plus)
  specialties: { food: ['food', 'fish'], goods: ['consumerGoods', 'soap', 'palmOil'], materials: ['rawWood', 'sawnWood'] },
  specialtyNames: { food: 'vivres', goods: 'biens de consommation', materials: 'bois et matériaux' },
};
// Prix intérieurs : un bien produit à Rasi a son propre prix, qui flotte chaque semaine sous la parité import (plafond).
// Il suit la couverture : invendus des producteurs ÷ demande hebdomadaire moyenne (4 semaines). Pas de plancher : quand
// l'offre grandit (gains de productivité), le prix baisse librement. Ce qui l'arrête, c'est la réaction des producteurs :
// ils réduisent leurs effectifs, une société en perte fait faillite, et sous le prix d'un acheteur étranger, ils exportent d'abord.
const DOMESTIC_PRICE = {
  coverLow: 2,               // couverture sous 2 semaines de demande : le prix monte…
  coverHigh: 6,              // … au-delà de 6 semaines : il baisse ; entre les deux, il ne bouge pas
  maxStep: 0.01,             // pas = 1 % × min(1, écart relatif à la borne) : au plus 1 % par semaine
  demandWeeks: 4,            // demande hebdomadaire moyenne : sur les 4 dernières semaines
  techFloor: 0.05,           // borne technique (jamais sous 5 % du plafond, contre un prix nul) : ne sert pas dans une partie normale
  dropAlert: 0.10,           // alerte « Information » quand le prix baisse de plus de 10 % sur un an
  histMonths: 24,            // courbe sur 2 ans (un point par mois)
  costWeeks: 8,              // coût de revient moyen des producteurs : sur les 8 dernières semaines
};
// Marchés : propriété publique du district ; places louées à la semaine ; boutiques (5 t) et dépôts (50 t)
const MARKET = {
  placeRentWeek: 10,         // loyer d'une place, par semaine
  capitalShops: 20,          // marché de départ : 20 places à la capitale
  townShops: 0,              // un nouveau bourg a son terrain de marché, à aménager (extension)
  shopT: 5, depotT: 50,      // capacité d'une boutique (12 m², 25 m² avec les allées) et d'un dépôt de bois (100 m², 300 m²)
  maxShare: 0.25,            // un commerçant ne tient pas plus de 25 % des places d'un marché
  unpaidWeeks: 4,            // une place impayée 4 semaines est reprise
  rushRelief: 1.25,          // comptoir de dépannage : dans un bourg sans commerçant, la Société vend directement à +25 %
  // Parts de marché : chaque commerçant attire une part de la demande = ses places × (prix le plus bas ÷ son prix)^4.
  // Il ne vend pas plus que son stock : ce qu'il ne peut pas servir se reporte sur les autres. 10 % plus cher : 68 % du poids.
  priceElasticity: 4,
  shareRounds: 8,            // tours de report de la demande d'un commerçant en rupture vers les autres
  // Ordre d'attribution des places libres (réforme future du Commerce : 'queue', 'seniority', 'auction')
  allocation: ['incumbents', 'queue'],
};
// Ce que les colons ont apporté en 1860 : le premier stock des commerçants
const START_MARKET = { food: 400, consumerGoods: 150 };

// ---------- Population en groupes et marché du travail (jalon 8) ----------
// Chaque groupe : actifs par qualification, personnes à charge, épargne, mécontentement.
const GROUP_DEFS = {
  founders: { name: 'Fondateurs', ethnicity: 'Adjedji', note: 'surtout N et Q, quelques D' },
  contract: { name: 'Travailleurs sous contrat', ethnicity: 'Wavisiwani', note: 'N, hommes seuls' },
  migrants: { name: 'Migrants du continent', ethnicity: 'Wakulima', note: 'N, familles nombreuses' },
};
// Les 400 colons de 1860 : 240 actifs, 160 personnes à charge, et l'épargne apportée
const START_GROUPS = {
  founders: { actives: { N: 68, Q: 20, T: 5, D: 7 }, dependents: 300, savings: 240 * 300 }, // 100 actifs pour 400 colons ; les cadres restent ; épargne apportée inchangée (72 000)
  contract: { actives: { N: 0, Q: 0, T: 0, D: 0 }, dependents: 0, savings: 0 },
  migrants: { actives: { N: 0, Q: 0, T: 0, D: 0 }, dependents: 0, savings: 0 },
};
// Travail indépendant : les terres et ateliers autour des lieux habités. Au-delà, les actifs sans emploi sont au chômage.
// (lot 4 : les places d'indépendants sont les hectares libres des cases habitées, voir SPACE)
// Corps des ouvriers de chantier, employé par les Travaux publics : effectif voulu au départ.
// Il est payé au chantier : seuls les ouvriers qu'appellent les chantiers publics en cours touchent un salaire ; les autres
// restent inscrits, sans salaire, au chômage, et d'autres employeurs peuvent les prendre. Dans la limite des actifs libres.
const CORPS_START = { N: 25, Q: 3 };
// Travaux publics, maître d'œuvre de tous les chantiers de l'État : une seule file d'attente, réglée par le joueur.
// Chantiers simultanés : selon le bâtiment (siège ou non), le budget, et les ouvriers (un chantier par équipe de 8 N du corps).
// Personnel de chantier renvoyé : il retourne dans la réserve ; au rappel, ne reviennent que ceux encore disponibles
// (10 % de moins chaque semaine), le reste se recrute peu à peu (15 % de l'écart par semaine, au moins 2).
// Chantiers simultanés = le plus petit de : techniciens (T) permanents du ministère (un par chantier), équipes du corps (N).
const WORKS = {
  techStart: 2,          // techniciens permanents des Travaux publics au départ (un par chantier mené à la fois)
  crewPerSite: 8,        // ouvriers N du corps par chantier (une équipe)
  crewPerSiteHq: 6,      // avec le siège des Travaux publics, les équipes passent à 6 ouvriers
  recruitShare: 0.15,    // recrutement : 15 % de l'écart par semaine
  recruitMin: 2,         // au moins 2 recrues par semaine
  recallDecay: 0.1,      // renvoyés encore rappelables : −10 % par semaine
};
// Concessions : un investisseur privé qui veut exploiter une palmeraie, une pêcherie ou une forêt en fait la demande au ministère de tutelle
const CONCESSION = { types: ['palm', 'fishery', 'logging'], refusedWaitWeeks: 13 }; // après un refus, il attend un trimestre

// ---------- Espace (v2 finale, lot 4) ----------
// Une case fait 5 × 5 km, soit 2 500 ha. Surface utile : part de la case où l'on peut bâtir, cultiver ou loger.
const SPACE = {
  cellHa: 2500,              // hectares d'une case
  usefulShare: { plain: 0.85, plateau: 0.8, river: 0.7, ridge: 0.6, beach: 0.5, pass: 0.4, lagoon: 0.3, mountain: 0.25 }, // part utile par terrain
  forestUseful: 0.3,         // case boisée : 30 % utile, le reste est de la forêt (en hectares)
  levelShare: 0.5,           // un agrandissement ajoute la moitié de l'emprise de base par niveau
  farmHaPerWorker: 1,        // ferme vivrière : 1 ha par ouvrier (20 ha au niveau 1)
  footprint: { charcoal: 2, quarry: 5, clayPit: 3, ironMine: 5, fishery: 0.5, sawpit: 0.5, toolworks: 0.1, bloomery: 1, brickworks: 2, soapworks: 0.2, logging: 0, palm: 0 }, // ha au niveau 1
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
  palmTPerHaYear: 0.35,      // huile de palme par hectare et par an
  palmTPerWorkerYear: 0.84,  // un cueilleur récolte 0,84 t par an (≈ 2,4 ha)
  forestTPerHa: 108,         // bois brut par hectare coupé (1 ha par bûcheron et par an = 9 t par mois)
  forestRotationYears: 30,   // avec la sylviculture, la forêt se régénère sur 30 ans
  fishKPerCoastKm: 24,       // stock de poisson à l'équilibre, par km de côte (t)
  fishGrowthMonth: 0.1,      // reconstitution : 10 % par mois au plus (logistique) ; prise soutenable = 3 t par mois et par côté (5 km)
};
// Pêche (choix fondateurs revus, lot 3) : quotas tenus par des gardes-pêche, repos biologique ; bancs de poisson à l'Agriculture
const FISHING = {
  guardsPerCell: { Q: 1 },  // quotas : un garde-pêche (ouvrier qualifié) par case qui pêche, payé par l'Agriculture
  recoveryShare: 0.5,       // quotas : sous la moitié du banc, la prise permise est la moitié de ce qu'il se refait (il remonte)
  restMonth: 9,             // repos biologique : la pêche est fermée en octobre (0 = janvier)
  collapsedBelow: 0.25,     // banc effondré : sous le quart de son équilibre (les filets rapportent moitié moins)
  overfishedBelow: 0.5,     // banc surpêché : sous la moitié de son équilibre…
  overCatch: 1.05,          // … ou une prise du mois au-delà de 105 % de la prise soutenable (alerte « À surveiller »)
  statusNames: { collapsed: 'effondré', overfished: 'surpêché', healthy: 'sain' },
};

// Secteur de chaque type de site (vues du PIB) : primaire (terre, mer, mines), secondaire (transformation), tertiaire (services)
const SITE_SECTOR = { logging: 'primary', quarry: 'primary', farm: 'primary', fishery: 'primary', palm: 'primary', ironMine: 'primary', clayPit: 'primary',
  charcoal: 'secondary', sawpit: 'secondary', bloomery: 'secondary', toolworks: 'secondary', brickworks: 'secondary', soapworks: 'secondary' };
const SECTOR_NAMES = { primary: 'Primaire', secondary: 'Secondaire', tertiary: 'Tertiaire', taxes: 'Impôts sur les produits' };
// PIB par type de produit (Finances, PIB et ratios, vue par défaut) : une ligne par type, qui se déplie sur les produits qui le forment.
// sites : les types de sites (publics et privés) dont la valeur ajoutée va à ce type, un produit par bien fabriqué.
// Les autres types reçoivent les valeurs ajoutées hors des sites (chantiers, services, commerce, logement, impôts).
const GDP_PRODUCT_TYPES = {
  food:         { name: 'Vivres et pêche', sites: ['farm', 'fishery'] },
  wood:         { name: 'Bois et charbon de bois', sites: ['logging', 'sawpit', 'charcoal'] },
  materials:    { name: 'Matériaux de construction', sites: ['quarry', 'clayPit', 'brickworks'] },
  metal:        { name: 'Fer et outils', sites: ['ironMine', 'bloomery', 'toolworks'] },
  oil:          { name: 'Huile de palme et savon', sites: ['palm', 'soapworks'] },
  construction: { name: 'Construction' },
  trade:        { name: 'Commerce et transport' },
  publicServices: { name: 'Services publics' },
  housing:      { name: 'Logement' },
  taxes:        { name: 'Impôts sur les produits' },
};
// Alertes du bureau du Gouverneur (lot 2 de la v2 finale)
const ALERTS = {
  eventWeeks: 4,            // un événement (reconnaissance, recherche, friche…) reste une alerte 4 semaines
  muteDays: 30,             // « masquer » : un mois
  shortageWeeks: 2,         // pénurie imminente : un intrant couvre moins de 2 semaines de besoin
  pileWeeks: 8,             // accumulation : un stock dépasse 8 semaines de consommation
  pileFill: 0.8,            // … ou 80 % de la capacité de l'entrepôt
  unsoldMonths: 1,          // excédent invendu : plus d'un mois de production en stock chez un producteur
  lateFromDay: 15,          // contrat : en retard à partir de la troisième semaine du mois…
  lateShare: 0.9,           // … si le cumul expédié est sous 90 % de l'exigé au prorata
  offerWeeks: 4,            // offre qui expire dans moins de 4 semaines
  relationBelow: 30,        // relation basse
  quayFill: 0.9,            // quai saturé : déchargements + chargements au-delà de 90 % de la capacité…
  quayWeeks: 2,             // … 2 semaines de suite
  lossMonths: 3,            // société privée : 3 mois de pertes d'affilée
  fricheRuinMonths: 2,      // friche qui tombera en ruine dans moins de 2 mois
  cashMonths: 3,            // trésorerie couvrant moins de 3 mois de dépenses courantes
  negativeMonths: 3,        // solde courant négatif 3 mois de suite
  housingFull: 0.9,         // logements pleins à 90 %
};
const ALERT_LEVELS = ['Urgent', 'À surveiller', 'Information'];
// Impôt sur les revenus : réglable aux Finances (0-30 %) ; chaque point de hausse mécontente, chaque point de baisse apaise un peu
const TAX = { incomeMax: 0.3, discontentPerPoint: 2, reliefPerPoint: 1 };
// Recommandations des ministres : un rapport spontané, une recommandation, selon la compétence du ministre
// (1/5 : incompétent, jamais ; 2/5 : tous les 30 jours ; 3/5 : 15 ; 4/5 : 10 ; 5/5 : 6). Un ministère qui porte
// des portefeuilles écrit pour tous, au même rythme (sa charge ne le ralentit pas).
const RECOMMENDATIONS = {
  periodDays: { 1: 0, 2: 30, 3: 15, 4: 10, 5: 6 },
  repeatDays: 90,        // la même recommandation ne revient pas avant 3 mois
  keep: 60,              // recommandations gardées (les plus anciennes partent à l'archive)
  importValueMonth: 300, // une importation compte au-delà de 300 par mois
  warehouseFill: 0.7,    // entrepôt plein à 70 % : l'agrandir
  unemployment: 0.08,    // chômage au-delà de 8 %
  autonomyMonths: 6,     // moins de 6 mois d'autonomie de trésorerie
  idleTreasuryMonths: 24, // plus de 2 ans de dépenses courantes qui dorment au Trésor
};
// Étapes d'une recherche : quarts de l'effort (alerte « étape franchie »)
const RESEARCH_STAGES = [
  { share: 0.25, name: 'Relevés et premiers essais', where: 'sur un site de la filière, dans le pays', what: 'on observe le travail tel qu’il se fait et on essaie la nouvelle méthode sur une petite parcelle ou un atelier' },
  { share: 0.5, name: 'Essais comparés', where: 'sur deux sites de la filière', what: 'la nouvelle méthode tourne à côté de l’ancienne ; on compte ce qu’elle rapporte et ce qu’elle coûte' },
  { share: 0.75, name: 'Mise au point', where: 'au bureau de la recherche (ou au siège du ministère de tutelle)', what: 'on corrige ce qui casse ou ne tient pas au climat, on écrit la méthode' },
  { share: 1, name: 'Au point', where: 'partout où un site de la filière existe', what: 'l’amélioration est prête : chaque site l’adopte (modernisation) et monte en rendement avec la pratique' },
];

// Pas d'intrants, pas de production : après 2 semaines sans intrants, les ouvriers d'un atelier passent au chômage technique
const TECH_IDLE_WEEKS = 2;
// Licences d'importation (contrôle des changes) : la Société nationale de distribution est la seule importatrice ;
// une entreprise qui a besoin d'une nouvelle importation la demande au Commerce, pour 3 mois de besoins (4 si la traversée est longue)
const LICENSE = { months: 3, longMonths: 4, longLeadWeeks: 6, refusedWaitWeeks: 4 };
// Politique commerciale par famille de produits (Commerce) : régime d'importation, droit de douane propre (vide = taux général),
// plafond en valeur par mois (au prix mondial), stock de sécurité au port d'arrivée en semaines de consommation du pays
const TRADE_FAMILIES = {
  food:      { name: 'Vivres', goods: ['food', 'fish'] },
  wood:      { name: 'Bois', goods: ['rawWood', 'sawnWood', 'charcoal'] },
  materials: { name: 'Matériaux de construction', goods: ['limestone', 'bricks', 'clay'] },
  metal:     { name: 'Fer et outils', goods: ['iron', 'tools', 'ironOre'] },
  oil:       { name: 'Huile et savon', goods: ['palmOil', 'soap'] },
  consumer:  { name: 'Biens de consommation', goods: ['consumerGoods'] },
};
const TRADE_POLICY = {
  regimes: { licence: 'Sous licence', open: 'Libre', capped: 'Plafonné', closed: 'Fermé' },
  maxSafetyWeeks: 26,
};
// Mécontentement : niveau visé selon le taux de chômage, la part du besoin alimentaire non couverte et la part en habitat précaire ;
// il s'en approche de 5 % par semaine (les refus de dossiers s'y ajoutent, et tout retombe de 0,2 par semaine)
const DISCONTENT = { unemployment: 80, hunger: 100, precarious: 40, rate: 0.05 };

// ---------- Immigration : canaux ouverts et réglés par l'Intérieur (onglet Réformes) ----------
// Rien n'arrive par magie : navire au port, ou à pied au poste frontière.
const IMMIGRATION = {
  originWage: { bahari: 130, visiwani: 80, continent: 60 }, // salaire d'un manœuvre au pays d'origine
  bahari: { everyWeeks: 13, baseShip: 50, subsidyPerHead: 40, subsidyBoost: 1.6,
            activeShare: 0.25, mix: { N: 0.79, Q: 0.12, T: 0.06, D: 0.03 }, savingsPerActive: 300 }, // 6 % de techniciens (T) // épargne apportée : 3 mois de salaire de base par actif
  // Contractuels : ils n'apportent rien et renvoient chez eux une part de leur salaire (sortie d'or)
  visiwani: { everyWeeks: 13, quotaPerYear: 60, years: 2, wage: 1.2, dependentsPerWorker: 0.1, savingsPerActive: 0, remitShare: 0.3,
              techPerYearMax: 40, // techniciens (T) sous contrat : un quota à part, réglé par l'Intérieur (0 à 40 par an)
              familyAtRenewal: 2,   // regroupement familial : à son 2e renouvellement, le contractuel fait venir sa famille…
              familyDependents: 3,  // … 3 personnes à charge comme un résident ; il rejoint les migrants et n'envoie plus rien au pays
              quotaMaxShare: 0.1 }, // garde-fou : le quota annuel (N et T) ne dépasse pas 10 % de la population
  continent: { basePerWeek: 2.5, activeShare: 0.25, savingsPerActive: 100 },  // 1 mois de salaire de base par actif
  officeStaff: { Q: 1 },  // bureau de l'immigration, dès qu'un canal est ouvert
};
// Logement : les cases d'habitation des colons au débarquement, puis les bourgs (urbanisme) et les camps laissés
// Phase 3 : le logement léger en bois est une demande intérieure de matériaux, financée par l'épargne des ménages.
// Chaque habitant a besoin d'une place ; une place se bâtit avec du bois brut et un peu de bois scié, achetés aux producteurs ;
// l'entretien consomme environ 5 % du stock par an. On ne bâtit que là où l'État est présent (bâtiment public ou couverture),
// dans la limite des lots : ceux de la capitale, ceux d'un bourg (urbanisme), quelques-uns ailleurs.
const HOUSING = {
  capitalStart: 450,             // places déjà bâties au débarquement (1860)
  capitalLots: 1500,             // lots de la capitale
  unplannedLots: 150,            // lots d'un hameau ou d'une étape sans urbanisme
  perPlace: { rawWood: 0.5, sawnWood: 0.05 }, // matériaux d'une place (t)
  upkeepYear: 0.05,              // entretien : part du stock refaite chaque année
  maxPlacesPerWeek: 40,          // ce que les ménages bâtissent au plus en une semaine
  vacancy: 0.05,                 // marge de places libres visée pour les arrivants
  reserveShareWeek: 0.01,        // part de la réserve privée que les ménages engagent au plus chaque semaine (en plus de l'épargne de la semaine)
  reachCartDays: 2,              // matériaux pris dans les entrepôts à moins de 2 jours de charrette
};
// Zone du quai : entrepôts et abris en bois scié, entretenus par le Commerce (t par mois selon le niveau du port)
const QUAY_SHEDS = { beach: 0, jetty: 1, port: 3, extended: 8, shortQuay: 0.85 };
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
    ministry: 'transport', cat: 'ports',
    description: 'Nouveaux quais, grues à bras, magasins : 400 t par semaine à quai et un entrepôt de 2 000 t.',
    site: 'coast', repeatable: true, hidden: true,
    materials: { sawnWood: 300, limestone: 1000, bricks: 120, tools: 40 },
    labor: { N: { monthMen: 120, max: 25 }, Q: { monthMen: 40, max: 8 } },
    effect: { portLevel: 'extended' },
  },
  // Quai sauvage : un appontement de bois sur pilotis, sans maçonnerie, en attendant le port moderne
  jetty: {
    cat: 'ports',
    name: 'Quai sauvage',
    ministry: 'transport',
    description: 'Appontement de bois sur pilotis, sans maçonnerie : 60 t par semaine au lieu de 25 sur la plage, pour un dixième du prix d’un port. Sur la plage du débarquement, il accélère le débarquement ; ailleurs sur la côte, il ouvre un petit point d’arrivée. Un port moderne pourra ensuite s’y bâtir.',
    site: 'coast', repeatable: true,
    materials: { sawnWood: 30, tools: 5 },
    labor: { N: { monthMen: 8, max: 8 }, Q: { monthMen: 2, max: 2 } },
    effect: { jetty: 60 },
  },
  port: {
    cat: 'ports',
    name: 'Port initial',
    ministry: 'transport',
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
    ministry: 'agriculture',
    description: 'Coupe et débardage : du bois brut sur une case boisée.',
    site: 'forest', repeatable: true,
    materials: { tools: 10, sawnWood: 5 },
    labor: { N: { monthMen: 6, max: 6 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'logging' },
  },
  quarry: {
    cat: 'production',
    name: 'Carrière de calcaire',
    ministry: 'mines',
    description: 'Extraction de calcaire sur un gisement reconnu par prospection.',
    site: 'limestone', repeatable: true,
    materials: { tools: 15, sawnWood: 10 },
    labor: { N: { monthMen: 10, max: 8 }, Q: { monthMen: 2, max: 2 } },
    effect: { facility: 'quarry' },
  },
  toolworks: {
    cat: 'production',
    name: 'Forge',
    ministry: 'industry',
    description: 'Un forgeron et son aide : des outils faits avec du fer en barre (importé ou du bas fourneau) et du charbon de bois. Dans un bourg ou au débarquement, près de ses clients.',
    site: 'town', repeatable: true,
    materials: { sawnWood: 10, bricks: 4, tools: 3 },
    labor: { N: { monthMen: 4, max: 3 }, Q: { monthMen: 2, max: 1 } },
    effect: { facility: 'toolworks' },
  },
  charcoal: {
    cat: 'production',
    name: 'Charbonnerie',
    ministry: 'industry',
    description: 'Meules de charbonniers en lisière de forêt : 6 t de bois brut pour 1 t de charbon de bois, l’énergie du bas fourneau, de la forge et plus tard de la savonnerie. On transforme près de l’intrant le plus lourd.',
    site: 'forestEdge', repeatable: true,
    materials: { tools: 6, sawnWood: 2 },
    labor: { N: { monthMen: 4, max: 4 } },
    effect: { facility: 'charcoal' },
  },
  ironMine: {
    cat: 'production',
    name: 'Mine de fer',
    ministry: 'mines',
    description: 'Galeries et boisages sur un gisement de fer confirmé par une étude détaillée : du minerai pour le bas fourneau.',
    site: 'iron', repeatable: true,
    materials: { tools: 20, sawnWood: 25 },
    labor: { N: { monthMen: 16, max: 8 }, Q: { monthMen: 3, max: 2 } },
    effect: { facility: 'ironMine' },
  },
  bloomery: {
    cat: 'production',
    name: 'Bas fourneau',
    ministry: 'industry',
    description: 'Fourneau de terre et de briques : 2,5 t de minerai et 6 t de charbon de bois pour 1 t de fer en barre. Près de la mine ou de la forêt (le charbon est l’intrant le plus lourd).',
    site: 'land', repeatable: true,
    materials: { bricks: 15, clay: 20, tools: 8, sawnWood: 5 },
    labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 4, max: 2 } },
    effect: { facility: 'bloomery' },
  },
  soapworks: {
    cat: 'production',
    name: 'Savonnerie',
    ministry: 'industry',
    description: 'Chaudrons et cendre de bois : du savon d’huile de palme pour les ménages et les dispensaires. Il réduit le risque de fièvres. Dans un bourg ou au débarquement.',
    site: 'town', repeatable: true,
    materials: { bricks: 4, sawnWood: 6, tools: 3 },
    labor: { N: { monthMen: 4, max: 3 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'soapworks' },
  },
  dispensaryExtra: {
    cat: 'administration', name: 'Dispensaire de district', ministry: 'health', repeatable: true,
    description: 'Un dispensaire de plus, en briques : soins pleins à 5 km, rien au-delà de 10 km. Il faut d’abord le premier dispensaire (le ministère de la Santé).',
    site: 'land', materials: { bricks: 12, sawnWood: 8, limestone: 8, tools: 3 }, labor: { N: { monthMen: 8, max: 5 }, Q: { monthMen: 3, max: 2 } }, effect: { office: 'dispensary' },
  },
  clayPit: {
    cat: 'production',
    name: 'Carrière d’argile',
    ministry: 'mines',
    description: 'Extraction d’argile sur un gisement reconnu : la matière de la briqueterie.',
    site: 'clay', repeatable: true,
    materials: { tools: 6, sawnWood: 3 },
    labor: { N: { monthMen: 4, max: 4 } },
    effect: { facility: 'clayPit' },
  },
  brickworks: {
    cat: 'production',
    name: 'Briqueterie',
    ministry: 'industry',
    description: 'Moules, aire de séchage et four : 20 000 briques par mois pour 40 t d’argile et 15 t de bois. Près de l’argile. Les briques bâtissent les bureaux, les entrepôts durables et les ports agrandis.',
    site: 'land', repeatable: true,
    materials: { tools: 6, sawnWood: 10, limestone: 10 },
    labor: { N: { monthMen: 8, max: 5 }, Q: { monthMen: 2, max: 1 } },
    effect: { facility: 'brickworks' },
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
    ministry: 'industry',
    description: 'Scieurs de long en fosse : du bois scié à partir du bois brut, à la main. Mieux vaut l’ouvrir près de la forêt.',
    site: 'land', repeatable: true,
    materials: { tools: 5, sawnWood: 2 },
    labor: { N: { monthMen: 3, max: 3 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'sawpit' },
  },
  warehouse: {
    cat: 'transport',
    name: 'Entrepôt',
    ministry: 'transport',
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
  // Bureaux de l'administration : en briques (phase 2)
  cadastre: {
    cat: 'administration', name: 'Bureau du cadastre', ministry: 'interior',
    description: 'Bureau en briques pour le cadastre : levés des terres, titres de propriété. Exigé par la commission en l’an 2.',
    site: 'town', materials: { bricks: 12, sawnWood: 10, limestone: 10, tools: 3 },
    labor: { N: { monthMen: 8, max: 5 }, Q: { monthMen: 3, max: 2 } }, effect: { office: 'cadastre' },
  },
  civil: {
    cat: 'administration', name: 'Bureau de l’état civil', ministry: 'interior',
    description: 'Bureau en briques pour l’état civil : naissances, mariages, décès. Il enregistre la population à 10 km alentour, que l’on suit alors dans les statistiques. Le premier est exigé par la commission en l’an 3.',
    site: 'town', repeatable: true, materials: { bricks: 8, sawnWood: 6, limestone: 6, tools: 2 },
    labor: { N: { monthMen: 6, max: 4 }, Q: { monthMen: 2, max: 2 } }, effect: { office: 'civil' },
  },
  police: {
    cat: 'administration', name: 'Poste de police', ministry: 'interior',
    description: 'Un poste en bois tenu par un brigadier et six agents : l’État est présent, couverture pleine à 5 km, rien au-delà de 10 km.',
    site: 'land', repeatable: true, materials: { sawnWood: 4, tools: 1 },
    labor: { N: { monthMen: 3, max: 3 }, Q: { monthMen: 1, max: 1 } }, effect: { office: 'police' },
  },
  // Sièges des ministères (MINISTRY_HQ) : un ministère fondé travaille dans des bureaux de fortune tant que le sien n'est pas bâti.
  // v3 : le Gouverneur, les Finances et l'Intérieur ont le leur ; leurs matériaux arrivent par les navires de la commission.
  hqGovernor: { cat: 'administration', name: 'Résidence du gouverneur', ministry: 'governor', site: 'town', hq: true,
    description: 'Résidence et cabinet du gouverneur, en dur : le Gouverneur quitte ses bureaux de fortune et tient à plein les portefeuilles qu’il porte.',
    materials: { bricks: 15, sawnWood: 12, limestone: 10, tools: 3 }, labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 4, max: 3 } } },
  hqFinance: { cat: 'administration', name: 'Hôtel des finances', ministry: 'finance', site: 'town', hq: true,
    description: 'Trésor, perception et douane en dur : les Finances quittent leurs bureaux de fortune, l’impôt rentre en entier.',
    materials: { bricks: 20, sawnWood: 15, limestone: 15, tools: 4 }, labor: { N: { monthMen: 14, max: 8 }, Q: { monthMen: 5, max: 3 } } },
  hqInterior: { cat: 'administration', name: 'Préfecture en dur', ministry: 'interior', site: 'town', hq: true,
    description: 'La préfecture quitte ses baraques de bois : l’administration du territoire porte plus loin.',
    materials: { bricks: 20, sawnWood: 15, limestone: 15, tools: 4 }, labor: { N: { monthMen: 14, max: 8 }, Q: { monthMen: 5, max: 3 } } },
  hqWorks: { cat: 'administration', name: 'Bureau des ingénieurs', ministry: 'works', site: 'town', hq: true,
    description: 'Salles de dessin et magasins des Travaux publics : les chantiers publics tournent à plein.',
    materials: { bricks: 15, sawnWood: 15, limestone: 10, tools: 4 }, labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 4, max: 3 } } },
  hqCommerce: { cat: 'administration', name: 'Bureau du commerce', ministry: 'commerce', site: 'coast', hq: true,
    description: 'Bureau du commerce : licences, commerçants, marchés et commandes spéciales.',
    materials: { bricks: 15, sawnWood: 15, limestone: 10, tools: 4 }, labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 4, max: 3 } } },
  marketShops: { cat: 'urbanisme', name: 'Extension de marché (10 boutiques)', ministry: 'commerce', site: 'market', repeatable: true,
    description: 'Dix boutiques de 12 m² sous auvent, sur le terrain de marché d’un bourg ou de la capitale : des places à louer aux commerçants.',
    materials: { sawnWood: 5, rawWood: 5 }, labor: { N: { monthMen: 10, max: 5 }, Q: { monthMen: 2, max: 2 } }, effect: { market: { shops: 10 } } },
  marketDepots: { cat: 'urbanisme', name: 'Extension de marché (2 dépôts)', ministry: 'commerce', site: 'market', repeatable: true,
    description: 'Deux dépôts de bois et de matériaux de 100 m² : les marchands de bois y tiennent 50 t chacun.',
    materials: { sawnWood: 5, rawWood: 5 }, labor: { N: { monthMen: 10, max: 5 }, Q: { monthMen: 2, max: 2 } }, effect: { market: { depots: 2 } } },
  hqTransport: { cat: 'administration', name: 'Capitainerie et bureau des transports', ministry: 'transport', site: 'coast', hq: true,
    description: 'Capitainerie et bureau des transports : quais et charrettes à plein régime.',
    materials: { bricks: 15, sawnWood: 15, limestone: 10, tools: 4 }, labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 4, max: 3 } } },
  hqHoldings: { cat: 'administration', name: 'Bureau des participations publiques', ministry: 'holdings', site: 'town', hq: true,
    description: 'Les comptes et les leviers de toutes les entreprises publiques réunis dans un même bureau : le ministère des Participations publiques devient indépendant.',
    materials: { bricks: 10, sawnWood: 8, limestone: 6, tools: 2 }, labor: { N: { monthMen: 8, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  hqEconomy: { cat: 'administration', name: 'Institut des statistiques', ministry: 'economy', site: 'town', hq: true,
    description: 'Siège du ministère du Plan et de la Stratégie : relevés détaillés (emploi par employeur et par secteur, PIB par vue, ménages, bilan par bien, structure des coûts) ; plus de deux chantiers de production à la fois.',
    materials: { bricks: 12, sawnWood: 10, limestone: 8, tools: 3 }, labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  hqIndustry: { cat: 'administration', name: 'Bureau de l’industrie', ministry: 'industry', site: 'town', hq: true,
    description: 'Le ministère de l’Industrie devient indépendant de l’Économie : il suit les ateliers (sciage, briques, savon, charbon de bois, fer, outils) et peut lancer les programmes de recherche de leurs filières.',
    materials: { bricks: 10, sawnWood: 8, limestone: 6, tools: 2 }, labor: { N: { monthMen: 8, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  hqMines: { cat: 'administration', name: 'Service des mines', ministry: 'mines', site: 'town', hq: true,
    description: 'Le ministère des Mines devient indépendant de l’Économie : carrières, mines de fer et équipes de prospection ; il peut lancer les programmes de recherche de leurs filières.',
    materials: { bricks: 10, sawnWood: 8, limestone: 6, tools: 2 }, labor: { N: { monthMen: 8, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  hqAgriculture: { cat: 'administration', name: 'Bureau de l’agriculture', ministry: 'agriculture', site: 'town', hq: true,
    description: 'Service des terres et des cultures : plus de deux chantiers agricoles à la fois.',
    materials: { bricks: 12, sawnWood: 10, limestone: 8, tools: 3 }, labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  hqForeign: { cat: 'administration', name: 'Bureau des relations extérieures', ministry: 'foreign', site: 'town', hq: true,
    description: 'Chancellerie et archives : sans elle, aucune mission ne part et aucune offre n’est reçue.',
    materials: { bricks: 12, sawnWood: 10, limestone: 8, tools: 3 }, labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  hqResearch: { cat: 'administration', name: 'Bureau de la recherche', ministry: 'research', site: 'town', hq: true,
    description: 'Laboratoire d’essais, bibliothèque et parcelles d’expérience : il centralise la recherche. Sans lui, aucun programme ne se lance (l’apprentissage des secteurs continue).',
    materials: { bricks: 15, sawnWood: 12, limestone: 10, tools: 6 }, labor: { N: { monthMen: 12, max: 6 }, Q: { monthMen: 4, max: 2 } } },
  dispensary: { cat: 'administration', name: 'Dispensaire', ministry: 'health', site: 'town', hq: true,
    description: 'Le premier dispensaire, en briques : le ministère de la Santé n’existe qu’avec lui. Exigé par la commission en l’an 3.',
    materials: { bricks: 15, sawnWood: 10, limestone: 10, tools: 4 }, labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 4, max: 2 } }, effect: { office: 'dispensary' } },
  // Socle obligatoire du mandat
  outpost: {
    cat: 'administration',
    name: 'Avant-poste nord',
    ministry: 'defense',
    description: 'Poste fortifié sur la frontière nord, tenu par la Défense : il administre ses environs et surveille la frontière. Exigé par la commission en l’an 5.',
    site: 'border',
    materials: { sawnWood: 50, limestone: 30, bricks: 15, tools: 10 },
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
    laterName: 'Route',
    ministry: 'works',
    repeatable: true,
    laterDescription: 'Piste ou route empierrée entre deux cases au choix (capitale, port, entrepôt, bourg, hameau, site, ou n’importe quelle case à terre), par segments d’une journée de marche, chacun avec son camp. Les deux bouts se choisissent dans la liste ou sur la carte.',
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
  toolworks: { name: 'Forges publiques' },
  charcoal:  { name: 'Charbonnages publics' },
  ironMine:  { name: 'Mines de fer publiques' },
  bloomery:  { name: 'Fonderies publiques' },
  clayPit:   { name: 'Argilières publiques' },
  brickworks: { name: 'Briqueteries publiques' },
  soapworks: { name: 'Savonneries publiques' },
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
  types: ['farm', 'logging', 'quarry', 'palm', 'sawpit', 'fishery', 'charcoal', 'clayPit', 'brickworks'],
  bankruptMonths: 6,         // mois de pertes d'affilée avant la faillite
};

// Friches : le site d'une société en faillite. Ses stocks sont rachetés à prix réduit, son bâtiment ne bloque plus la case ;
// il peut être repris (privé ou régie publique) à prix réduit, démoli pour un petit coût, ou abandonné : sans repreneur, il se dégrade.
const FRICHE = {
  liquidationShare: 0.5,   // stocks rachetés par la Société nationale (les vivres par les commerçants) à 50 % du prix du marché
  takeoverShare: 0.4,      // reprise : 40 % du coût de construction d'origine (par niveau), versés aux créanciers (l'épargne)
  demolishCost: 300,       // démolition (équipe locale, payée par le Trésor)
  decayMonths: 6,          // sans repreneur, la friche tombe en ruine et la case se libère
};
// Démolir un bâtiment (entrepôt, quai sauvage ou port hors port principal, site public) : une équipe locale payée par le Trésor,
// tout de suite. Le stock reste sur place, sans entrepôt : la logistique le reprend quand on en a besoin ailleurs.
const DEMOLITION = { cost: 300 };

// Agrandissement des sites : chaque niveau ajoute 50 % de postes, à prix fixe (BUILDING : bâtiment de 10 niveaux, extensions au-delà)
// ---------- Société nationale de distribution (entreprise publique) ----------
// Elle importe ce que l'État commande, détient les stocks du port et des entrepôts (biens d'équipement, intermédiaires,
// matériaux, vivres des camps) et les revend au coût rendu plus sa marge à qui en a besoin : chantiers de l'État,
// entreprises publiques, sociétés privées. Les commerçants privés gardent les biens de consommation des ménages.
const DISTRIBUTION = {
  name: 'Société nationale de distribution',
  capitalShare: 0.5,     // capital de départ : la moitié du Trésor à son lancement (tout l'approvisionnement passe par elle)
  capital: 30000,        // capital d'une partie ancienne (la Société existait avant cette règle)
  margin: 0.05,          // marge de distribution sur le coût rendu
  recapital: 10000,      // recapitalisation par le Trésor, à la demande du joueur
  forecastWeeks: 4,      // prévision de la demande : moyenne des ventes des 4 dernières semaines
  coverWeeks: 3,         // elle importe de quoi couvrir le délai de livraison plus 3 semaines de ventes
  keepCashShare: 0.2,    // elle garde un cinquième de son capital en caisse pour les besoins de l'État
  noForecastImport: ['fish'], // le poisson vient des pêcheries du pays : la Société n'en importe pas sur prévision
  // 2. Soldes : un stock qui dort (plus de 26 semaines de ventes, ou rien ne se vend) est vendu 30 % moins cher
  clearanceWeeks: 26,
  clearanceDiscount: 0.3,
  // 3. Vieux stock : ce qu'elle garde depuis plus de 26 semaines malgré les soldes (déstockage manqué), au-delà des réserves de
  // l'État, part à l'export en priorité (contrats et accords), avant le stock des producteurs
  oldStockWeeks: 26,
};

// ---------- Recherche, première tranche (phase 5) ----------
// Pas de points communs : chaque amélioration avance par l'apprentissage (la production cumulée de son secteur) et par des
// programmes de recherche lancés par le ministère de la Recherche, avec 1, 2 ou 3 équipes et un rythme (choix fondateurs revus, lot 2).
// effort : en monnaie, au rythme normal (months) ; output : production par ouvrier ; inputs : intrants par unité produite.
// Une amélioration acquise s'adopte site par site (modernisation) ; son rendement part de 70 % et monte à 100 % avec la pratique.
// Patch 2, lot 5 : ces techniques existent ailleurs en 1860, mais les adapter à Rasi (climat, sols, bêtes de trait, matériaux
// locaux) demande des spécialistes, des essais ratés et plusieurs années. La recherche mobilise des gens et coûte cher.
const RESEARCH = {
  learnShare: 0.005,      // apprentissage : 0,5 % de la valeur produite par le secteur compte comme effort de recherche
  // Un programme est une quantité de travail (l'effort qui reste) ; on choisit le nombre d'équipes et le rythme. Une équipe seule,
  // au rythme normal, coûte ses salaires (programTeam) et ses essais : l'effort étalé sur le rythme normal, acheté en vrais biens
  // (trialGoods). Deux équipes ne vont pas deux fois plus vite : elles refont en partie les mêmes essais.
  teamTime: [1, 0.6, 0.45], // durée avec 1, 2, 3 équipes, par rapport à une équipe seule (2 équipes : 60 % du temps ; 3 : 45 %)
  // Rythme : l'urgence fait le même travail en moins de temps. Les mêmes équipes font des heures supplémentaires (majorées),
  // touchent une prime de stress, et les biens des essais s'achètent d'un coup au lieu d'être étalés (pertes, doublons : bulk)
  paces: {
    normal: { name: 'Normal',      time: 1,    stress: 0,    bulk: 0 },
    urgent: { name: 'Urgent',      time: 0.75, stress: 0.15, bulk: 0.15 }, // 75 % du temps ; prime de stress 15 % du salaire ; 15 % de biens en plus
    rush:   { name: 'Très urgent', time: 0.6,  stress: 0.3,  bulk: 0.3 },  // 60 % du temps ; prime de stress 30 % ; 30 % de biens en plus
  },
  overtimePremium: 0.5,   // heures supplémentaires payées 50 % de plus que l'heure normale
  // Essais : la valeur de l'effort s'achète en outils et en biens de consommation (part de la valeur, comptée au prix mondial),
  // pris aux entrepôts à portée du Bureau de la recherche ; s'ils manquent, l'équipe attend (payée) et le programme ralentit
  trialGoods: { tools: 0.5, consumerGoods: 0.5 },
  trialStockWeeks: 4,     // le dépôt de la recherche vise 4 semaines d'essais en stock, plus la traversée si le bien s'importe (comme un atelier)
  effortFactor: 4,        // effort d'une amélioration : 4 fois sa valeur de base (la charrue attelée : 3 500 → 14 000)
  monthsFactor: 2,        // rythme normal : 2 fois sa durée de base (6 à 18 mois deviennent 12 à 36)
  programTeam: { D: 1, T: 2, N: 4 }, // une équipe : 1 diplômé, 2 techniciens et 4 ouvriers, pris sur les actifs libres, payés par le Trésor ;
                          // il travaille avec les équipes qu'on peut pourvoir, et se met en pause s'il n'en pourvoit aucune
  adoptCost: 500,         // modernisation d'un site, par niveau du site (payée par son entreprise)
  trainingWeeks: 4,       // à l'adoption, 4 semaines de formation des ouvriers…
  trainingCut: 0.25,      // … pendant lesquelles le site produit 25 % de moins
  adoptNeeds: ['T', 'Q'], // pour adopter, le site doit compter au moins un technicien (T) ou un ouvrier qualifié (Q) dans son effectif
  startYield: 0.5,        // rendement d'une amélioration à l'adoption (50 % de l'effet), puis 100 % après 12 mois d'activité
  practiceMonths: 12,     // mois d'activité pour atteindre 100 %
};
// Directions des ministères (mise à jour qualité de vie) : chacune gère des types de sites, avec leurs projets,
// leur recherche et leurs statistiques ; un directeur à sa tête
const DIRECTIONS = {
  industry: [
    { id: 'light', name: 'Industrie légère', sites: ['sawpit', 'brickworks', 'soapworks'] },
    { id: 'heavy', name: 'Industrie lourde', sites: ['charcoal', 'bloomery', 'toolworks'] },
  ],
  mines: [
    { id: 'quarries', name: 'Carrières', sites: ['quarry', 'clayPit'] },
    { id: 'iron', name: 'Fer', sites: ['ironMine'] },
  ],
  agriculture: [
    { id: 'farms', name: 'Fermes', sites: ['farm'] },
    { id: 'palms', name: 'Palmeraies', sites: ['palm'] },
    { id: 'fisheries', name: 'Pêcheries', sites: ['fishery'] },
    { id: 'forests', name: 'Forêts', sites: ['logging'] },
  ],
  interior: [
    { id: 'immigration', name: 'Immigration' },
    { id: 'territory', name: 'Administration territoriale' },
    { id: 'police', name: 'Police' },
  ],
};
const TECHS = {
  axes:        { type: 'logging',   name: 'Haches et coins de qualité', description: 'Des haches d’acier trempé et des coins de fer au lieu des outils de traite : l’abattage va plus vite et les manches cassent moins.', effect: { output: 0.15 }, effort: 1500, months: 6 },
  oxSkidding:  { type: 'logging',   name: 'Débardage par bœufs', description: 'Des attelages de bœufs tirent les grumes jusqu’à la piste au lieu de les rouler à bras : moins d’hommes au débardage, plus au front de coupe.', effect: { output: 0.2 }, effort: 3000, months: 12, requires: ['axes'] },
  silviculture: { type: 'logging', name: 'Sylviculture', description: 'Pépinières, plantations et parcelles replantées sur une rotation de 30 ans : la forêt se régénère au lieu de reculer. Le nombre de bûcherons se règle sur ce que la forêt rend chaque année.', effect: { regrowth: true }, effort: 3000, months: 12, requires: ['axes'] },
  crosscutSaw: { type: 'logging',   name: 'Scie passe-partout', description: 'Une scie de travers à deux hommes pour abattre et tronçonner au ras du sol : moins de bois perdu en copeaux, des billes de longueur régulière.', effect: { output: 0.1 }, effort: 2500, months: 12, requires: ['oxSkidding'] },
  blasting:    { type: 'quarry',    name: 'Poudre de mine', description: 'La poudre noire fend le banc de calcaire en gros blocs au lieu du pic et de la masse : beaucoup plus de pierre par journée.', effect: { output: 0.25 }, effort: 2500, months: 9 },
  winches:     { type: 'quarry',    name: 'Treuils et plans inclinés', description: 'Des treuils à bras et des plans inclinés remontent les blocs du fond de la carrière : on exploite plus profond sans perdre d’hommes au portage.', effect: { output: 0.2 }, effort: 3000, months: 12, requires: ['blasting'] },
  seeds:       { type: 'farm',      name: 'Semences adaptées au climat', description: 'Des variétés de céréales et de tubercules choisies pour la saison des pluies et la chaleur, sélectionnées sur les parcelles d’essai.', effect: { output: 0.15 }, effort: 2000, months: 12 },
  plough:      { type: 'farm',      name: 'Charrue attelée', description: 'Une charrue tirée par des bœufs remplace la houe : un homme retourne bien plus de terre dans la journée.', effect: { output: 0.25 }, effort: 3500, months: 18, requires: ['seeds'] },
  fallow:      { type: 'farm',      name: 'Rotation et jachère', description: 'Les cultures tournent d’une année à l’autre et une partie des champs se repose : la terre s’épuise moins vite.', effect: { output: 0.1 }, effort: 2500, months: 12, requires: ['plough'] },
  cottonNets:  { type: 'fishery',   name: 'Filets de coton', description: 'Des filets de coton tressé, plus légers et plus grands que les filets de fibres : plus de poisson par sortie.', effect: { output: 0.2 }, effort: 1200, months: 6 },
  sailCanoe:   { type: 'fishery',   name: 'Pirogue à voile', description: 'Une voile sur la pirogue : on va plus loin au large, plus vite, et on rentre avec la brise.', effect: { output: 0.25 }, effort: 2500, months: 12, requires: ['cottonNets'] },
  screwPress:  { type: 'palm',      name: 'Pressoir à vis', description: 'Un pressoir à vis en bois et fer remplace le foulage au pied : on tire plus d’huile de chaque régime.', effect: { output: 0.25 }, effort: 2500, months: 12 },
  clarifying:  { type: 'palm',      name: 'Clarification de l’huile', description: 'L’huile est décantée et chauffée avant d’être mise en fûts : moins de pertes, une huile qui se garde et se vend mieux.', effect: { output: 0.1 }, effort: 1500, months: 9, requires: ['screwPress'] },
  temperedSaws: { type: 'sawpit',   name: 'Scies trempées', description: 'Des lames de scie trempées qui gardent leur voie plus longtemps : moins d’affûtage, plus de planches par jour.', effect: { output: 0.15 }, effort: 1500, months: 9 },
  cuttingPlan: { type: 'sawpit',    name: 'Débit rationnel des grumes', description: 'Chaque grume est tracée avant d’être sciée pour en tirer le plus de planches : moins de bois brut perdu en chutes.', effect: { inputs: { rawWood: -0.15 } }, effort: 2000, months: 12, requires: ['temperedSaws'] },
  coveredKilns: { type: 'charcoal', name: 'Meules couvertes', description: 'Des meules mieux couvertes de terre et de feuilles, mieux surveillées : moins de bois brûle pour rien.', effect: { inputs: { rawWood: -0.2 } }, effort: 1500, months: 9 },
  brickKilns:  { type: 'charcoal',  name: 'Fours à charbon en briques', description: 'Des fours en briques remplacent les meules de terre : la cuisson se règle, le charbon est meilleur et il faut moins de bois.', effect: { output: 0.15, inputs: { rawWood: -0.15 } }, effort: 3000, months: 12, requires: ['coveredKilns'] },
  bellows:     { type: 'bloomery',  name: 'Soufflets à double effet', description: 'Des soufflets à double effet donnent un vent continu au bas fourneau : le feu est plus chaud et la loupe se forme plus vite.', effect: { output: 0.2 }, effort: 2500, months: 12, requires: ['coveredKilns'] },
  roasting:    { type: 'bloomery',  name: 'Grillage du minerai', description: 'Le minerai est grillé et concassé avant d’entrer au fourneau : moins de minerai et de charbon pour une tonne de fer.', effect: { inputs: { ironOre: -0.15, charcoal: -0.1 } }, effort: 3000, months: 12, requires: ['bellows'] },
  dies:        { type: 'toolworks', name: 'Étampes et gabarits', description: 'Des étampes et des gabarits pour forger les pièces courantes en série : un forgeron fait plus d’outils dans la journée.', effect: { output: 0.2 }, effort: 1500, months: 9 },
  scrap:       { type: 'toolworks', name: 'Récupération des chutes', description: 'Les chutes de fer et les vieux outils sont refondus à la forge : il faut moins de fer neuf par caisse d’outils.', effect: { inputs: { iron: -0.15 } }, effort: 1500, months: 9, requires: ['dies'] },
  moulds:      { type: 'brickworks', name: 'Moules multiples', description: 'Des moules à plusieurs briques et une aire de séchage couverte : plus de briques moulées par ouvrier.', effect: { output: 0.2 }, effort: 1200, months: 6 },
  continuousKiln: { type: 'brickworks', name: 'Four à feu continu', description: 'Un four où le feu avance de chambre en chambre sans s’éteindre : la cuisson demande bien moins de bois.', effect: { inputs: { rawWood: -0.3 } }, effort: 3000, months: 12, requires: ['moulds'] },
};
// Adapter une technique à Rasi : effort × 4, rythme normal × 2 (RESEARCH.effortFactor, RESEARCH.monthsFactor)
for (const T of Object.values(TECHS)) { T.effort *= RESEARCH.effortFactor; T.months *= RESEARCH.monthsFactor; }

// ---------- Santé (phase 6) ----------
// Couverture des dispensaires comme celle des bureaux : pleine à 5 km, nulle au-delà de 10 km.
// Famine : sous 80 % de couverture alimentaire, productivité, mortalité, départs et mécontentement (déjà compté par la faim).
// Fièvres dans les camps et les hameaux : risque mensuel réduit par les dispensaires et par le savon.
const HEALTH = {
  fullKm: 5, zeroKm: 10,
  famineBelow: 0.8,           // seuil de couverture alimentaire
  famineProductivity: 0.5,    // productivité au pire de la famine (couverture nulle)
  famineDeathMonth: 0.02,     // part de la population qui meurt par mois au pire
  famineLeaveMonth: 0.04,     // part des contractuels et migrants qui repartent par mois au pire
  feverRiskMonth: 0.15,       // risque mensuel de fièvre dans un camp ou un hameau sans soins ni savon
  healthCut: 0.7,             // un dispensaire à portée réduit le risque de 70 %
  soapCut: 0.5,               // du savon pour tous le réduit de 50 %
  feverProductivity: 0.7,     // productivité pendant une fièvre
  feverWeeks: 6,
  feverDeaths: 0.02,          // part des habitants du lieu emportée par une fièvre
  soapKgPerPersonMonth: 0.15, // savon voulu par habitant et par mois
  dispensarySoapKgMonth: 20,  // savon d'un dispensaire par mois (sans lui, ses soins comptent à moitié)
};
// ---------- Chefs d'entreprise (phase 6) : des données, sans comportement politique pour l'instant ----------
const LEADERS = {
  competenceEffect: 0.04,     // chaque point de compétence au-dessus (au-dessous) de 3 : +4 % (−4 %) de production
  names: {
    Adjedji: { first: ['Ayodé', 'Folami', 'Kemi', 'Tundé', 'Awa', 'Binta', 'Aliou', 'Ifé', 'Oumi', 'Sipho', 'Nandi', 'Amadou', 'Lindiwe', 'Oyé'], last: ['Adéola', 'Bamidé', 'Ndiayé', 'Sowané', 'Kaïré', 'Balo', 'Oyéla', 'Sékou', 'Ayéni', 'Mthembé', 'Dialo', 'Omolé'] },
    Wavisiwani: { first: ['Juma', 'Bakari', 'Amina', 'Rehema', 'Hamisi', 'Mwanaisha', 'Salma', 'Omari', 'Zuhura', 'Faraji'], last: ['Mbaraka', 'Salim', 'Kombo', 'Shamte', 'Mzee', 'Hamadi', 'Bwana', 'Makame'] },
    Wakulima: { first: ['Wanjiru', 'Otieno', 'Achieng', 'Mwangi', 'Njeri', 'Kiprono', 'Atieno', 'Kamande', 'Wairimu', 'Ochieng'], last: ['Kamau', 'Odhiambo', 'Wekesa', 'Mutua', 'Njoroge', 'Chepkoech', 'Barasa', 'Owino'] },
  },
};
// ---------- Société nationale de transport (phase 6) ----------
// Les charrettes passent à une entreprise publique : trésorerie propre, charroi facturé à qui le demande (État, Société de
// distribution, entreprises publiques, privé), salaires des charretiers à sa charge, achats de charrettes comme investissements.
const NATIONAL_TRANSPORT = {
  name: 'Société nationale de transport',
  capitalMonths: 3,           // capital de départ : trois mois de salaires des charretiers, versés par le Trésor
  saturatedWeeks: 3,          // un entrepôt saturé depuis 3 semaines : elle achète des charrettes
  buyCarts: 3,                // charrettes achetées à la fois
  keepMonths: 1,              // elle garde un mois de salaires avant d'investir
};

// Agrandissement des sites (publics et privés) : +50 % de postes par niveau, jusqu'au niveau 5
// Niveaux : au plus maxLevelByType[type] (maxLevel pour un type absent), et dans la limite de la terre libre de la case, du gisement,
// de la palmeraie ou de la forêt. Forêt (choix fondateur des forêts) : en exploitation libre, tant qu'il reste de quoi couper
// forestMinYears an au nouveau niveau (on peut raser la case) ; en coupes réglées ou avec la Sylviculture, ce que la forêt rend
// sur sa rotation (SPACE.forestRotationYears). Valeurs à calibrer.
const EXPAND = { maxLevel: 10,
  maxLevelByType: { farm: 10, logging: 10, palm: 10, fishery: 10, charcoal: 10, sawpit: 10, quarry: 10, clayPit: 10, ironMine: 10,
    bloomery: 10, toolworks: 10, brickworks: 10, soapworks: 10 },
  forestMinYears: 1,
  perLevel: 0.5 };            // un niveau : +50 % des postes de départ ; son coût est fixe (BUILDING), maxLevelByType = la taille du bâtiment
// Agrandissement des entrepôts : chaque niveau ajoute la capacité de départ (300 t → 600 t → 900 t)
const WAREHOUSE_EXPAND = { maxLevel: 10, // un bâtiment de 10 niveaux (5 de plus par extension), 1 ha de terre par niveau
  perLevel: 1 };              // un niveau : +300 t ; coût fixe (BUILDING), au-delà de 10 une extension de 5 places
// Patch 2, lot 6 : une fois par mois, chaque site (public ou privé) ajuste son effectif selon ses ventes.
// Couverture = invendus ÷ ventes hebdomadaires moyennes sur 4 semaines, exportations comprises.
const STAFFING = {
  floorMaxShare: 0.5,        // plancher de l'État : au plus 50 % de l'effectif maximal du site (il ne peut pas imposer l'effectif maximal)
  coverLow: 2,               // sous 2 semaines de ventes en stock, avec une marge unitaire positive : l'effectif monte…
  coverHigh: 6,              // … au-delà de 6 semaines : il baisse ; entre les deux, il ne bouge pas
  step: 0.1,                 // baisse : 10 % de l'effectif actuel ; hausse : 10 % du maximum du site (pas de l'actuel, pour ne pas stagner en partant de peu)
                             // (au moins une personne ; une équipe type pour un atelier), dans la limite du maximum et des actifs libres
  salesWeeks: 4,             // ventes moyennes : sur les 4 dernières semaines
  graceWeeks: 8,             // un site ouvert depuis moins de 8 semaines n'est pas ajusté (pas encore de ventes)
};
const ENTERPRISE = {
  capitalMonths: 3,             // fonds de roulement versé à l'ouverture de chaque site
  dividendRate: 0.5,            // part des bénéfices du mois qui remonte au Trésor (réglable aux Finances)
  toolWearPerWorkerMonth: 0.05, // caisses d'outils usées par ouvrier et par mois
  toolBufferWeeks: 4,           // réserve d'outils visée sur chaque site
  noToolsOutput: 0.5,           // rendement sans outils
  // Politique du capital (réglable aux Finances) : réserve de sécurité gardée en caisse ; au-delà, les bénéfices non distribués
  // financent l'agrandissement automatique d'un site, aux mêmes conditions que le privé
  reserveMonths: 3,             // réserve de sécurité : mois de salaires des sites
  investMonths: 3,              // mois de marge positive d'affilée avant d'agrandir
  maxStockMonths: 2,            // invendu au-delà duquel on n'agrandit pas (mois de production)
};
// Où vivent les gens (Spin V3, lot 1) : chaque semaine, les ouvriers des sites (publics et privés) et les indépendants vont
// habiter, avec leur famille, près de leur travail : la case habitable la plus proche du site (la case même ou une des 8
// voisines : capitale, bourg, hameau, camp), les terres libres des cases habitées pour les indépendants ; les autres restent
const RESIDENCE = {
  moveShare: 0.1,   // chaque semaine, 10 % de l'écart entre où les gens vivent et où ils devraient vivre se comble (l'essentiel en 6 mois)
};
// Demande projetée des matériaux de construction (Spin V3, lot 2) : les ventes des dernières semaines ne disent rien d'une
// demande qui vient par à-coups (un chantier commence, achète d'un coup, puis plus rien). Pour ces biens, la demande de l'année
// qui vient se projette depuis l'année écoulée (part de la construction et du logement dans le PIB, croissance du PIB) et se
// compare aux capacités installées (sites existants à leur effectif maximal) : c'est la couverture, l'indicateur principal.
const CONSTRUCTION_DEMAND = {
  goods: ['limestone', 'bricks', 'tools', 'sawnWood', 'rawWood'],
  hybrid: ['rawWood', 'tools'], // mi-matériaux, mi-intrants (ateliers, usure des outils sur les sites, essais de la recherche) : indice en deux parts
  weeks: 52,                    // l'année écoulée, en semaines glissantes (et les 52 d'avant pour la croissance du PIB)
  minWeeks: 13,                 // moins d'un trimestre de relevés : pas de projection, les indicateurs d'avant
  growthMin: -0.2,              // croissance du PIB retenue pour la projection : au moins −20 %…
  growthMax: 0.3,               // … au plus +30 %
  coverLow: 1,                  // capacités sous 100 % de la demande projetée : sur-demande (commande spéciale, investir)
  coverHigh: 1.25,              // au-delà de 125 % : surcapacité, les entreprises publiques n'agrandissent plus
  orderMonths: 3,               // commande spéciale proposée : trois mois du manque, moins le stock du pays et ce qui est en mer
  hybridBuildShare: 0.5,        // part de la construction dans l'indice d'un bien hybride au départ (deux parts égales)
  recalYears: 5,                // parts recalibrées tous les 5 ans (1865, 1870…) sur les années précédentes
  inputIndexMin: 0.5,           // indice des intrants (besoin au rythme d'aujourd'hui ÷ usage de l'année) : au moins 0,5…
  inputIndexMax: 2,             // … au plus 2
};
// Comptes annuels des sociétés publiques (bilan au 31 décembre, compte de résultat de l'année, Participations publiques)
const ACCOUNTING = {
  siteLifeYears: 20,  // un site (bâtiment, niveaux, extensions) s'amortit en ligne droite sur 20 ans
  cartLifeYears: 10,  // une charrette, sur 10 ans
  // Les stocks d'un producteur sont comptés au plus bas de son coût de revient (8 dernières semaines) et du prix du marché ;
  // ceux de la Société nationale à leur coût d'achat moyen
};
// Patch v2 : répartition annuelle de l'excédent des sociétés publiques, au bilan (le dividende et l'agrandissement
// automatique ci-dessus restent mensuels ; ceci vide une fois par an la trésorerie qui dort au-delà de la réserve).
// Une seule fonction de répartition (enterpriseAnnualPayout) ; ces pourcentages en paramètres pour revoir la politique.
const ANNUAL_PAYOUT = {
  reserveMonths: 3,     // seuil de sécurité : mois de charges (salaires, intrants, transport, usure) gardés sans ponction
  dividendShare: 0.5,   // part de l'excédent versée en dividende au Trésor
  reserveShare: 0.2,    // part qui reste en réserve dans la société
  expansionShare: 0.3,  // part réservée au programme d'expansion de l'année suivante (dividendShare + reserveShare + expansionShare = 1)
  minSurplus: 200,      // sous ce seuil, rien ne bouge (évite une répartition pour une poignée d'unités)
  maxNewSites: 3,       // nouvelles exploitations proposées au programme, en plus des agrandissements des sites existants
};

// Patch 2, lot 5 : les sites qui n'emploient que des N ont un poste facultatif de contremaître (Q : 1, non pourvu au départ) ;
// il faut un Q ou un T dans l'effectif d'un site pour qu'il adopte une amélioration.
const FACILITIES = {
  logging: { name: 'Exploitation forestière', short: 'B', color: '#3f6b2e', output: 'rawWood', perWorkerMonth: 9, max: { N: 10, Q: 1 }, start: { N: 5 } },
  quarry:  { name: 'Carrière de calcaire', short: 'C', color: '#8a8a80', output: 'limestone', perWorkerMonth: 12, max: { N: 10, Q: 1 }, start: { N: 5 } },
  // Céréales : 1 N → 450 kg par mois (cahier des charges) ; 8 N nourrissent un camp de 20 ouvriers et plus
  farm:    { name: 'Ferme vivrière', short: 'F', color: '#b08a2e', output: 'food', perWorkerMonth: 0.833, max: { N: 20, Q: 1 }, start: { N: 8 } },
  // Huile de palme : cueillette et pressage, 70 kg par ouvrier et par mois (juste rentable, à calibrer)
  // Poisson : 4 pêcheurs et une barque → environ 450 kg par mois
  fishery: { name: 'Pêcherie', short: 'P', color: '#2f6f8f', output: 'fish', perWorkerMonth: 112.5, max: { N: 8, Q: 1 }, start: { N: 4 } },
  palm:    { name: 'Palmeraie', short: 'H', color: '#c0782a', output: 'palmOil', perWorkerMonth: 0.07, max: { N: 20, Q: 1 }, start: { N: 10 } },
  // Forge (remplace l'atelier d'outillage) : 1 Q + 1 N → 14 caisses d'outils par mois ; 30 kg de fer en barre par caisse,
  // et environ 1 t de charbon de bois par tonne de fer. Dans un bourg, près de ses clients.
  toolworks: { name: 'Forge', short: 'O', color: '#4a4a5a', output: 'tools', inputs: { iron: 0.03, charcoal: 0.03 },
             crew: { N: 1, Q: 1 }, crewOutputMonth: 14, max: { N: 4, Q: 4 }, start: { N: 1, Q: 1 } },
  // Charbonnerie en meules, en lisière de forêt : 6 t de bois brut pour 1 t de charbon, environ 1 t par ouvrier et par mois
  charcoal: { name: 'Charbonnerie', short: 'K', color: '#2b2b2b', output: 'charcoal', inputs: { rawWood: 6 },
             crew: { N: 1 }, crewOutputMonth: 1, max: { N: 12, Q: 1 }, start: { N: 4 } },
  // Mine de fer sur un gisement confirmé par étude détaillée : environ 3 t de minerai par ouvrier et par mois
  ironMine: { name: 'Mine de fer', short: 'M', color: '#7a2e1f', output: 'ironOre', perWorkerMonth: 3, max: { N: 12, Q: 1 }, start: { N: 6 } },
  // Bas fourneau : 2 Q + 4 N, 2,5 t de minerai et 6 t de charbon de bois pour 1 t de fer en barre, environ 1,5 t par mois
  bloomery: { name: 'Bas fourneau', short: 'F', color: '#9a3b1b', output: 'iron', inputs: { ironOre: 2.5, charcoal: 6 },
             crew: { N: 4, Q: 2 }, crewOutputMonth: 1.5, max: { N: 8, Q: 4 }, start: { N: 4, Q: 2 } },
  // Carrière d'argile : environ 10 t par ouvrier et par mois
  clayPit: { name: 'Carrière d’argile', short: 'A', color: '#b5651d', output: 'clay', perWorkerMonth: 10, max: { N: 8, Q: 1 }, start: { N: 4 } },
  // Briqueterie : 1 Q + 4 N, 20 000 briques par mois pour environ 40 t d'argile et 15 t de bois brut (combustible)
  brickworks: { name: 'Briqueterie', short: 'Q', color: '#a0442a', output: 'bricks', inputs: { clay: 2, rawWood: 0.75 },
             crew: { N: 4, Q: 1 }, crewOutputMonth: 20, max: { N: 8, Q: 2 }, start: { N: 4, Q: 1 } },
  // Savonnerie (phase 6) : 1 Q + 2 N, environ 150 kg de savon par mois ; huile de palme, bois brut (la cendre se fait sur place),
  // charbon de bois. Pour les ménages (poste « divers ») et les dispensaires.
  soapworks: { name: 'Savonnerie', short: 'V', color: '#5f8f8f', output: 'soap', inputs: { palmOil: 0.6, rawWood: 2, charcoal: 0.3 },
             crew: { N: 2, Q: 1 }, crewOutputMonth: 0.15, max: { N: 6, Q: 3 }, start: { N: 2, Q: 1 } },
  // Sciage de long : 1 N + 1 Q → 15 t de bois scié par mois, 1,25 t de bois brut par tonne
  // (juste rentable près de la forêt, à perte si le bois brut vient de loin ; à calibrer)
  sawpit:  { name: 'Fosse de sciage', short: 'S', color: '#8a5a2b', output: 'sawnWood', input: 'rawWood', inputPerOutput: 1.25,
             crew: { N: 1, Q: 1 }, crewOutputMonth: 15, max: { N: 4, Q: 4 }, start: { N: 2, Q: 2 } },
};
// Tampon des sites primaires (forêts, carrières, mines, argile) : un parc de stockage sur le site, de 3 mois de production à
// plein effectif (il grandit avec les niveaux). Le site ne s'arrête que si son propre tampon est plein. Le parc est compris
// dans le coût de construction : par 100 t de tampon, 3 t de bois scié et 1 mois-homme N de plus (palissade, appentis, aire).
const SITE_BUFFER = { months: 3, types: ['logging', 'quarry', 'ironMine', 'clayPit'], perHundredT: { sawnWood: 3 }, laborNPerHundredT: 1 };
for (const t of SITE_BUFFER.types) {
  const F = FACILITIES[t], P = PROJECTS[t];
  P.bufferT = SITE_BUFFER.months * F.perWorkerMonth * F.max.N * GOODS[F.output].tons;
  for (const [g, q] of Object.entries(SITE_BUFFER.perHundredT)) P.materials[g] = (P.materials[g] || 0) + Math.ceil(P.bufferT / 100 * q);
  P.labor.N.monthMen += Math.ceil(P.bufferT / 100 * SITE_BUFFER.laborNPerHundredT);
}

// Bâtiment et niveaux (design v3 « Agrandir un site », validé ; docs/V3_CHOIX_FONDATEURS.md). C = coût du gabarit d'avant,
// parc de stockage des sites primaires compris (matériaux au prix mondial, travail aux salaires). Un site neuf est un bâtiment
// prévu pour 10 niveaux (building × C) ; un niveau (+50 % de postes ; +300 t pour un entrepôt ou des docks) coûte un prix fixe
// (level × C) ; au-delà, une extension de 5 places coûte la moitié du bâtiment (extensionShare). Réglage : un site monté au
// niveau 5 coûte au total environ 60 % de la règle d'avant (C + 0,6 × C × niveau atteint, à chaque niveau).
// Compositions en valeur : wages = salaires, répartis entre qualifications comme dans le gabarit ; stone = la pierre du bâtiment,
// écrite en calcaire et convertie selon la case (stone ci-dessous) ; 'template' = la composition du gabarit lui-même. À ajuster en jouant.
const BUILDING = {
  size: 10,                  // un bâtiment est prévu pour 10 niveaux (EXPAND.maxLevelByType, WAREHOUSE_EXPAND.maxLevel)
  extensionPlaces: 5,        // une extension ajoute 5 places (niveaux 11 à 15, puis 16 à 20…)
  extensionShare: 0.5,       // une extension coûte la moitié du bâtiment (matériaux et travail)
  maxMonths: 5,              // un site neuf prend au plus environ 5 mois : l'équipe grandit un peu s'il le faut
  // La pierre d'un bâtiment dépend de sa case : en ville (bourg officiel ou capitale) il se bâtit en briques, dans la campagne
  // en calcaire. Les chantiers sont écrits en calcaire ; sur une case de ville, le calcaire devient des briques à valeur égale
  // (prix mondial : 1 t de calcaire, 5, vaut 1/6 de millier de briques, 30). Sites, entrepôts, docks, niveaux et extensions.
  stone: { urban: 'bricks', rural: 'limestone' },
  natures: {
    land:      { name: 'Terre', types: ['logging', 'palm', 'farm'], building: 1.5, buildMix: { wages: 0.6, rawWood: 0.15, sawnWood: 0.1, tools: 0.15 },
                 level: 0.68, levelMix: { wages: 0.4, sawnWood: 0.3, tools: 0.3 } },          // défricher, planter
    mine:      { name: 'Carrières et mines', types: ['quarry', 'clayPit', 'ironMine'], building: 2.5, buildMix: { wages: 0.6, rawWood: 0.15, sawnWood: 0.15, tools: 0.1 },
                 level: 0.43, levelMix: { wages: 0.3, sawnWood: 0.4, tools: 0.3 } },          // étais, front de taille
    workshop:  { name: 'Ateliers', types: ['sawpit', 'charcoal', 'brickworks', 'bloomery', 'toolworks', 'soapworks'], building: 3, buildMix: { wages: 0.45, stone: 0.25, sawnWood: 0.2, tools: 0.1 },
                 level: 0.3, levelMix: { wages: 0.1, sawnWood: 0.5, tools: 0.4 } },          // établis, hangars
    fishery:   { name: 'Pêcheries', types: ['fishery'], building: 1.5, buildMix: { wages: 0.4, sawnWood: 0.4, rawWood: 0.2 },
                 level: 0.68, levelMix: { wages: 0.1, sawnWood: 0.6, tools: 0.3 } },          // débarcadère, séchoirs ; la barque
    warehouse: { name: 'Entrepôts et docks', types: ['warehouse'], building: 2, buildMix: 'template',
                 level: 0.7, levelMix: { wages: 0.15, sawnWood: 0.6, stone: 0.25 } },        // rayonnages, charpente
  },
};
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
      const g = k === 'stone' ? BUILDING.stone.rural : k; // la pierre, en calcaire ; en ville, des briques (stoneSpec dans sim.js)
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
    P.stoneSwap = true; // chantier de bâtiment : sa pierre suit la case (briques en ville, calcaire dans la campagne)
    P.levelSpec = compose(P, n.level * C, n.levelMix, false);
    P.extensionSpec = { materials: Object.fromEntries(Object.entries(build.materials).map(([g, q]) => [g, Math.ceil(q * BUILDING.extensionShare - 1e-9)])),
      labor: Object.fromEntries(Object.entries(build.labor).map(([q, l]) => [q, { monthMen: halfUp(l.monthMen * BUILDING.extensionShare), max: l.max }])) };
    P.materials = build.materials; P.labor = build.labor;
  }
}

// Prospection (phase 2) : deux étapes.
// Reconnaissance : une zone de 3 × 3 cases, 1 T et 4 N, environ un mois : des indices par case (faible, moyen, fort), sans certitude.
// Étude détaillée : une case, 1 D (géologue), 1 T et 4 N, 2 à 3 mois : gisement confirmé (type et taille) ou absence,
// avec une petite probabilité de passer à côté. Coûts payés à l'équipe (dans le pays) au lancement.
// Prospection en campagnes (patch 2, lot 3) : l'Économie a une équipe permanente, réglée en nombre d'équipes
const SURVEY = {
  team: { T: 1, N: 4 },      // une équipe : 1 technicien et 4 ouvriers, postes de l'administration, payés sur le budget de l'Économie
  maxTeams: 10,              // équipes au plus
  reconWeeksPerCell: 0.5,    // une équipe reconnaît une case en une demi-semaine (une zone de 3 × 3 en un mois environ)
  reconCostPerCell: 25,      // frais de terrain par case reconnue (porteurs, vivres, échantillons), payés case par case
  radiusMax: 4,              // campagne autour d'une case : rayon de 0 à 4 cases (de 1 case à 9 × 9)
  study: { cost: [1500, 2500], weeks: [9, 13], miss: 0.1 }, // étude détaillée : une équipe pendant 2 à 3 mois, frais de forage et de laboratoire
  sizeHintAccuracy: 0.7,     // la taille probable annoncée par la reconnaissance est juste 7 fois sur 10
  // Indice selon qu'il y a un gisement ou non : probabilités de fort, moyen, faible (le reste : rien)
  hintIfDeposit: { strong: 0.55, medium: 0.3, weak: 0.1 },
  hintIfNone: { strong: 0.02, medium: 0.08, weak: 0.2 },
};
// Taille d'un gisement : niveau maximal du site qui l'exploite
const DEPOSIT_SIZES = { small: { name: 'petit', maxLevel: 2 }, medium: { name: 'moyen', maxLevel: 3 }, large: { name: 'grand', maxLevel: 5 } };
// Terrains où chaque gisement est géologiquement possible (les fausses pistes aussi)
const DEPOSIT_TERRAINS = { limestone: ['ridge'], clay: ['plain', 'river', 'lagoon'], iron: ['mountain', 'pass'], coal: ['plateau'], sulfur: ['mountain', 'pass'] };

// Sièges des ministères : Finances et Intérieur existent dès 1860, en grands ministères fusionnés. Un ministère sans siège est
// un portefeuille de son hôte (hosts), avec toutes ses pages ; l'hôte est débordé : chaque portefeuille en plus fait baisser
// l'efficacité de tous les siens (overloadPerPortfolio). Bâtir un siège détache le portefeuille et allège l'hôte.
// Les Relations extérieures sont au Gouverneur (une mission de prospection à la fois, effet 50 %).
const MINISTRY_HQ = {
  limitedEfficiency: 0.5,      // portefeuille tenu par le Gouverneur
  overloadPerPortfolio: 0.1,   // efficacité d'un ministère = 1 / (1 + 0,1 × portefeuilles en plus)
  limitedProjects: 2,
  interimCorps: { N: 16, Q: 3 }, // personnel de chantier engageable tant que les Travaux publics n'ont pas leur siège
  // v3 : le Gouverneur, les Finances et l'Intérieur ont aussi leur bâtiment (sans lui, ils travaillent dans des bureaux de fortune)
  essential: { governor: 'hqGovernor', finance: 'hqFinance', interior: 'hqInterior', works: 'hqWorks', commerce: 'hqCommerce', transport: 'hqTransport', economy: 'hqEconomy', holdings: 'hqHoldings', industry: 'hqIndustry', mines: 'hqMines', agriculture: 'hqAgriculture' },
  // Hôte de chaque ministère sans siège ; si l'hôte n'existe pas lui-même, on remonte au sien (Recherche → Économie → Finances).
  // Quatre grands ministères : Finances (flux de l'État et d'argent), Économie (flux réels : Industrie, Mines, Participations, Recherche,
  // Agriculture), Commerce (flux avec l'extérieur : Transports), Intérieur (territoire : Santé, Défense) ; les Relations extérieures au Gouverneur
  hosts: { works: 'finance', commerce: 'finance', transport: 'commerce', holdings: 'economy', economy: 'finance', industry: 'economy', mines: 'economy', agriculture: 'economy', research: 'economy', health: 'interior', defense: 'interior', foreign: 'governor' },
  peripheral: { foreign: 'hqForeign', health: 'dispensary', defense: 'outpost', research: 'hqResearch' },
};
// ---------- Fondation de l'État (v3, lot 1) ----------
// Les quatre institutions du noyau (Gouverneur, Finances, Intérieur, Travaux publics) travaillent dès le premier jour, dans des
// bureaux de fortune ; leur cérémonie de fondation (nomination, choix fondateurs) a lieu une toutes les deux semaines.
// Les autres ministères sont fondés au rythme de la commission (ou plus tôt si leur siège est bâti) : avant, ils sont un
// portefeuille de leur hôte et ne dépensent rien. Fondé, un ministère travaille à capacité réduite jusqu'à son bâtiment.
const FOUNDING = {
  makeshift: 0.75,            // capacité d'un ministère fondé tant que son bâtiment n'est pas achevé (bureaux de fortune)
  ministerEffect: 0.03,       // chaque point de compétence du ministre au-dessus (au-dessous) de 3 : +3 % (−3 %) d'efficacité
  candidates: [2, 3],         // candidats proposés à chaque nomination
  core: { governor: 0, finance: 2, interior: 4, works: 6 }, // noyau : semaine de la cérémonie de fondation
  plan: { commerce: 3, economy: 6, agriculture: 9, foreign: 12, research: 15 }, // autres ministères : mois de leur fondation
  // Fondés à l'achèvement de leur bâtiment (nomination seulement)
  onBuilding: ['transport', 'holdings', 'industry', 'mines', 'health', 'defense'],
  // Navires de la commission : les matériaux des bâtiments du noyau, au mouillage dès le débarquement, taillés sur mesure
  commission: ['hqGovernor', 'hqFinance', 'hqInterior', 'hqWorks'],
  commissionShips: ['Bienveillance', 'Tutelle', 'Mandat', 'Charte', 'Protectorat', 'Concorde'],
};
// Choix fondateurs : pour chaque ministère, ses choix ; pour chaque choix, ses options. default : le fonctionnement d'avant la v3.
// Design : docs/V3_CHOIX_FONDATEURS.md. Règle : une option ne dit que ce que le jeu fait ; une option dont la mécanique n'existe pas
// encore n'apparaît pas (elle arrive avec son lot), et un choix qui n'a plus qu'une option n'est pas proposé. Aucune option ne
// touche au mécontentement (il attend la sociologie). Les choix retirés d'une partie antérieure : migrateFoundingChoices (sim.js).
// Clés d'effet (une option n'a que celles qui la concernent) :
//  multiplicateurs : endowment (dotation), bahariShip, continentFlow (arrivants), bahariSkilled (part des Q, T, D parmi les colons),
//    indepYield (récolte des indépendants), loggingOutput, forestDepletion, fishRegrowth ;
//  additions : attract (attractivité de tous les canaux), compensationPerHa (indemnité par hectare d'emprise d'un nouveau site),
//    forestProtected (part de la forêt de chaque case mise en réserve), fishQuota (1 : quotas tenus par des gardes-pêche), fishRest (1 : repos d'octobre),
//    privateLoanRate (taux des prêts aux sociétés privées), royalty (redevance des mines privées), bondRate, capitation, landTax, landTaxPlace ;
//  valeurs : taxRate, customsRate (taux de départ), taxMax, customsMax, creditCapMonths, reserveMonths, jobOrder, licenseMode,
//    publicLevels, expansionToDividend, privateMining, entDoctrine ; relations (une fois, à la fondation).
const FOUNDING_CHOICES = {
  governor: {
    // Administration du territoire et missions de l'État : avec les districts. Rapport à la tutelle : la version complète attend la diplomatie.
    tutelle: { name: 'Rapport à la tutelle', default: 'partenariat', options: {
      loyalisme:   { name: 'Loyalisme', text: 'Dotation de la commission +25 % ; relation avec Bahari +10, avec les autres pays −5.', endowment: 1.25, relations: { bahari: 10, others: -5 } },
      partenariat: { name: 'Partenariat', text: 'Dotation de la commission et relations inchangées.' },
      autonomie:   { name: 'Autonomie prudente', text: 'Dotation de la commission −25 % ; relation avec Bahari −10, avec les autres pays +5.', endowment: 0.75, relations: { bahari: -10, others: 5 } },
    } },
  },
  finance: {
    base: { name: 'Base fiscale', default: 'mixte', options: {
      douanes:    { name: 'Douanes', text: 'Douane de départ 12 %, réglable jusqu’à 30 % ; impôt sur les revenus 5 %, au plus 15 %.', customsRate: 0.12, customsMax: 0.3, taxRate: 0.05, taxMax: 0.15 },
      capitation: { name: 'Capitation', text: 'Un impôt de 3 par mois sur chaque actif des cases administrées ; impôt sur les revenus 5 % ; douane 8 %.', capitation: 3, taxRate: 0.05 },
      foncier:    { name: 'Foncier', text: 'Un impôt de 1 par mois par hectare cultivé par les indépendants et de 0,5 par place de logement, dans les cases administrées ; impôt sur les revenus 5 % ; douane 8 %.', landTax: 1, landTaxPlace: 0.5, taxRate: 0.05 },
      mixte:      { name: 'Mixte', text: 'Impôt sur les revenus 10 %, réglable jusqu’à 30 % ; douane 8 %, réglable jusqu’à 20 %.' },
    } },
    emprunt: { name: 'Règle d’emprunt', default: 'courant', options: {
      prudent: { name: 'Prudente', text: 'Crédit de trésorerie plafonné à 1 mois de dépenses récurrentes ; obligations quand l’épargne du pays atteint 4 mois de ces dépenses.', creditCapMonths: 1, reserveMonths: 4 },
      courant: { name: 'Courante', text: 'Crédit de trésorerie plafonné à 3 mois de dépenses récurrentes ; obligations quand l’épargne du pays atteint 3 mois de ces dépenses.' },
      anticipe:{ name: 'Anticipée', text: 'Obligations dès que l’épargne du pays atteint 2 mois de dépenses récurrentes, à 1 point d’intérêt de plus ; crédit de trésorerie jusqu’à 3 mois.', reserveMonths: 2, bondRate: 0.01 },
    } },
  },
  // Travaux publics : la régie seule pour l'instant (adjudication, mixte et prestations en travail arrivent avec les entreprises de travaux)
  interior: {
    statut: { name: 'Statut des arrivants', default: 'preference', options: {
      preference: { name: 'Préférence aux fondateurs', text: 'Les emplois vont d’abord aux fondateurs, puis aux migrants, puis aux contractuels ; la terre des indépendants aux fondateurs, puis aux migrants.' },
      egalite:    { name: 'Égalité', text: 'Quand les emplois manquent, chaque groupe en reçoit à proportion de ses actifs. La terre des indépendants reste aux fondateurs, puis aux migrants.', jobOrder: 'equal' },
    } },
    immigration: { name: 'Politique d’immigration', default: 'choisie', options: {
      choisie:   { name: 'Choisie', text: 'Chaque canal d’immigration s’ouvre ou se ferme à la main, avec ses réglages.' },
      ouverte:   { name: 'Ouverte', text: 'Attractivité +0,1 sur tous les canaux ; les navires de colons de Bahari arrivent 20 % plus pleins.', attract: 0.1, bahariShip: 1.2 },
      qualifiee: { name: 'Qualifiée', text: 'Deux fois plus de Q, T et D parmi les colons de Bahari ; deux fois moins de migrants du continent.', bahariSkilled: 2, continentFlow: 0.5 },
    } },
    // Régime foncier (venu de l'Agriculture) : comment on tient la terre ; il absorbe les « terres déjà occupées »
    foncier: { name: 'Régime foncier', default: 'domaine', options: {
      domaine: { name: 'Domaine de l’État', text: 'La terre est à l’État, les colons la cultivent par permission. Un nouveau site prend la terre qu’il lui faut sans indemnité.' },
      baux:    { name: 'Baux', text: 'Les cultivateurs tiennent leur terre à bail : chaque nouveau site paie 20 par hectare de son emprise pour leurs améliorations, versés aux ménages.', compensationPerHa: 20 },
      titres:  { name: 'Titres de propriété', text: 'Les cultivateurs ont des titres : chaque nouveau site rachète la terre, 40 par hectare de son emprise, versés aux ménages ; les indépendants récoltent 10 % de plus (on soigne sa terre).', compensationPerHa: 40, indepYield: 1.1 },
    } },
  },
  commerce: {
    // Régime d'exportation : l'office de commercialisation et la taxe à l'export arrivent avec leur lot (libre en attendant)
    imports: { name: 'Régime d’importation', default: 'cas', options: {
      cas:    { name: 'Licences au cas par cas', text: 'Chaque demande de licence d’importation attend votre décision.' },
      auto:   { name: 'Licences automatiques', text: 'Toute licence demandée est accordée en entier, sans passer par vous : l’or sort sans contrôle.', licenseMode: 'auto' },
      strict: { name: 'Rationnement', text: 'Toute licence demandée est accordée à moitié, sans passer par vous : l’or est économisé, les pénuries guettent.', licenseMode: 'strict' },
    } },
  },
  agriculture: {
    forets: { name: 'Forêts', default: 'libre', options: {
      libre:   { name: 'Exploitation libre', text: 'On coupe ce qu’il faut : la forêt recule au rythme des coupes, et une exploitation peut s’agrandir jusqu’à raser sa case (tant qu’il reste un an de coupe).' },
      reglees: { name: 'Coupes réglées', text: 'Des coupes mesurées : 15 % de bois en moins, la forêt recule deux fois moins vite, et une exploitation ne s’agrandit pas au-delà de ce que la forêt de sa case rend sur 30 ans.', loggingOutput: 0.85, forestDepletion: 0.5 },
      reserves:{ name: 'Réserves forestières', text: 'Un tiers de la forêt de chaque case est mis en réserve et ne se coupe jamais : les exploitations ne s’agrandissent que sur les deux tiers qui restent.', forestProtected: 1 / 3 },
    } },
    // Pêche (lot 3) : chaque case côtière a son banc. intro : les repères, montrés à la cérémonie au-dessus des options.
    peche: { name: 'Zones de pêche', default: 'libre',
      intro: 'Repères : chaque côté de mer d’une case porte 120 t de poisson à l’équilibre et se refait de 3 t par mois au plus (le plus vite à moitié plein). Une pêcherie de 4 pêcheurs prend 450 kg par mois. Sous la moitié du banc, les filets rapportent moins (à un quart, la moitié) ; si les pêcheries d’une case peuvent prendre plus de 6 t par mois et par côté, le banc s’effondre et met environ 4 ans à revenir à moitié.',
      options: {
      libre:  { name: 'Pêche libre', text: 'Rien n’est contrôlé : chaque pêcherie prend ce qu’elle peut, et un banc trop pêché peut s’effondrer.' },
      quotas: { name: 'Quotas', text: 'Chaque case pêche au plus sa prise soutenable (3 t par mois par côté ; moins tant que le banc est sous la moitié, pour qu’il remonte), partagée entre ses pêcheries ; les pêcheurs en trop chôment. Il faut un garde-pêche (Q) par case qui pêche, payé par l’Agriculture. Le quota est tenu à proportion de l’efficacité de l’Agriculture (gardes en poste, budget, bureaux) : à 75 %, un quart de ce qui dépasse le quota est pêché quand même.', fishQuota: 1 },
      repos:  { name: 'Repos biologique', text: 'La pêche est fermée chaque année en octobre : aucune prise ce mois-là, les pêcheries paient leurs pêcheurs sans rien prendre. Le banc se refait 30 % plus vite : par côté, environ 4,3 t par mois de pêche restent soutenables au lieu de 3. Pas de gardes, mais rien n’empêche l’effondrement si l’on pêche trop.', fishRest: 1, fishRegrowth: 1.3 },
    } },
  },
  economy: {
    // Qui décide pour les entreprises publiques : vous (État entrepreneur), elles (mixte), ou le privé prend le relais.
    // keepCurrentUntilChosen : sans cérémonie (avant la fondation de l'Économie, anciennes parties), le fonctionnement actuel, aucune des trois.
    doctrine: { name: 'Doctrine industrielle', default: 'etat', keepCurrentUntilChosen: true, options: {
      etat:   { name: 'État entrepreneur', text: 'Vous pilotez les entreprises publiques : vous choisissez où bâtir leurs nouveaux sites et quand les agrandir (par niveaux), et vous réglez l’emploi de chaque site à votre guise, effectif fixe ou automatique (selon les ventes, au-dessus du plancher que vous fixez). Elles ne bâtissent rien d’elles-mêmes : leur budget d’expansion annuel revient au Trésor en dividende.', entDoctrine: 'etat', expansionToDividend: true },
      mixte:  { name: 'Mixte', text: 'Les entreprises publiques se gèrent seules : sur leurs bénéfices, elles montent leurs sites de niveau, et bâtissent un site neuf là où elles le choisissent quand tous leurs sites sont à leur niveau maximal ; elles embauchent selon leurs ventes, sans jamais descendre sous le plancher d’effectif que l’État fixe à chaque site (au plus la moitié de son effectif maximal). L’État peut bâtir de nouveaux sites, mais ne les agrandit pas et n’impose pas leur effectif : vous réglez le dividende et les planchers.', entDoctrine: 'mixte' },
      privee: { name: 'Initiative privée', text: 'Les sites publics ne grandissent plus, ni par niveaux ni par de nouveaux sites (leur budget d’expansion part en dividende) ; leurs effectifs suivent les ventes ; les prêts aux sociétés privées coûtent 1 point de moins : le privé prend le relais.', entDoctrine: 'privee', publicLevels: false, expansionToDividend: true, privateLoanRate: -0.01 },
    } },
    // Prospection : primes et permis de recherche arrivent avec les prospecteurs privés (les équipes de l'État seules en attendant)
    sousSol: { name: 'Propriété du sous-sol', default: 'mixte', options: {
      etat:        { name: 'Domaine de l’État', text: 'Toutes les mines et carrières sont publiques : aucune société privée n’en ouvre.', privateMining: 'none' },
      mixte:       { name: 'Mixte', text: 'Les carrières de calcaire et d’argile sont ouvertes aux sociétés privées ; le fer est réservé à l’État.' },
      concessions: { name: 'Concessions', text: 'Toutes les mines s’ouvrent aux sociétés privées, fer compris, contre une redevance de 10 % de leurs ventes au Trésor.', privateMining: 'all', royalty: 0.1 },
    } },
  },
};


// Bourg officiel issu du premier urbanisme : lots à bâtir pour les futurs arrivants
const TOWN = { housing: 600 };

// Cahier des charges du mandat (1860-1885) ; check : clé d'un état calculé par le jeu, sinon hors prototype
const MANDATE = [
  { when: '6 mois', what: 'Liste des 12 membres du conseil' },
  { when: 'Tous les 6 mois', what: 'Renouvellement du conseil par tiers' },
  { when: 'Chaque année', what: 'Rapport financier' },
  { when: 'Mois 3 à 18', what: 'Installation de l’administration : un siège de ministère tous les 3 mois', check: 'admin' },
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
// Vocation d'un port (Transports › Ports et navires)
const PORT_VOCATIONS = { mixed: 'Polyvalent', import: 'Import', export: 'Export' };
// Vocation d'un entrepôt (Transports › Entrepôts)
const WAREHOUSE_VOCATIONS = { mixed: 'Polyvalent', collect: 'Collecte', distrib: 'Distribution', goods: 'Dédié' };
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
// Tarif du charroi : l'aller et le retour de la charrette, une demi-journée de chargement et de déchargement,
// et 10 % pour l'usure de l'attelage et de la charrette
const CART_TARIFF = { roundTrip: 2, handlingDays: 0.5, wear: 0.1 };
// Entrepôts : capacité de stockage (t). Les charrettes sont rattachées à un entrepôt : elles partent de lui ou viennent à lui.
const WAREHOUSE = { capacityT: 300, borderCapacityT: 200, startCartsBorder: 0 };
// Stockage d'un site de production sans entrepôt sur sa case : plein, la production s'arrête jusqu'à la collecte
// (les sites primaires ont leur propre tampon, SITE_BUFFER)
const SITE_STORAGE_T = 60;
// Échéance d'un chantier : au-delà de dix ans au rythme actuel, elle est « indéterminée »
const ETA_MAX_WEEKS = 520;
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
  civil: { name: 'État civil', short: 'E', ministry: 'interior', opexMonth: 260, staff: { Q: 1, N: 1 }, noCoverage: true, registerCells: 2 }, // enregistre la population à 2 cases (10 km)
  dispensary: { name: 'Dispensaire', short: '+', ministry: 'health', opexMonth: 450, staff: { T: 1, N: 2 }, noCoverage: true },
};
// Administration minimale : active dès 1860 (Trésor, douane, préfecture, police), puis selon le cahier des charges
const START_OFFICES = ['prefecture', 'police', 'customs'];
const ADMIN_SCHEDULE = [
  { year: 2, type: 'cadastre' },
  { year: 3, type: 'civil' },
  { year: 3, type: 'dispensary' },
];
// Districts : un bourg (ou la capitale) de 1 000 habitants devient un district, qui tient les cases à 2 cases (10 km) autour ;
// une ville qui naît ensuite dans ce carré en fait partie. Un chef de district à sa tête.
const DISTRICT = { minPop: 1000, radius: 2,
  // Suggestion de nom (lot 7) : syllabes courtes, riches en voyelles, d'inspiration yoruba, swahili, wolof, peule, xhosa
  syllables: { start: ['Ilé', 'Oyo', 'Ama', 'Kilo', 'Ndo', 'Saba', 'Tiwa', 'Lagu', 'Mbo', 'Ewa', 'Uzo', 'Kaya', 'Nali', 'Ifa', 'Sowa'], end: ['ra', 'wé', 'ni', 'la', 'ko', 'dé', 'mba', 'si', 'yé', 'ta', 'no', 'lé'] } };
// Feuille de route de la tutelle : les bâtiments exigés par la commission, à bâtir (missions urgentes du Gouverneur)
// Installation de l'administration exigée par la commission : un siège de ministère tous les 3 mois (mois depuis le débarquement)
// v3 : les bâtiments du noyau (Résidence, Hôtel des finances, Préfecture en dur) sont attendus au 6e mois ; un siège est
// attendu 3 mois après la fondation de son ministère (FOUNDING.plan)
const ADMIN_PLAN = [
  { months: 3, ministry: 'works' }, { months: 6, ministry: 'governor' }, { months: 6, ministry: 'finance' }, { months: 6, ministry: 'interior' },
  { months: 6, ministry: 'commerce' }, { months: 9, ministry: 'economy' },
  { months: 12, ministry: 'agriculture' }, { months: 15, ministry: 'foreign' }, { months: 18, ministry: 'research' },
];
const ROADMAP = [...ADMIN_SCHEDULE.map(a => ({ year: a.year, project: a.type, office: a.type })), { year: 5, project: 'outpost', office: 'outpost' },
  ...ADMIN_PLAN.map(a => ({ months: a.months, ministry: a.ministry }))];
// Ce qu'un ministère fusionné ne peut pas faire tant que son portefeuille n'a pas de siège (les fonctions bloquées)
const BLOCKED_WITHOUT_HQ = {
  works: 'plus de 16 N et 3 Q de personnel de chantier ; les équipes de 6 ouvriers (8 sans siège)',
  foreign: 'les missions autres que la prospection libre (vente, achat, crédit, accord) ; plus d’une mission à la fois ; le corps diplomatique',
  research: 'les programmes de recherche (seule la pratique fait avancer les améliorations)',
  commerce: 'les commandes spéciales (pas de stock de précaution : on reste fragile) ; les accords commerciaux attendent aussi les Relations extérieures',
  economy: 'les relevés détaillés de l’Institut des statistiques : bilan par bien (et la couverture de la politique commerciale), structure des coûts, emploi par employeur et par secteur, PIB par vue, revenus et panier des ménages (on avance à l’aveugle)',
  industry: 'les programmes de recherche de ses filières (sciage, briques, savon, charbon de bois, fer, outils)',
  mines: 'les programmes de recherche de ses filières (calcaire, argile, minerai de fer)',
  agriculture: 'les programmes de recherche de ses filières (fermes, palmeraies, pêcheries, forêts)',
};
// Un programme de recherche demande le ministère de la Recherche ET le siège du ministère de tutelle de la filière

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
  commerce: { label: 'Bureau des licences et des marchés', staff: { Q: 1 }, effect: 'Licences et marchés', floor: 0 },
  agriculture: { label: 'Gardes-pêche (quotas de pêche)', fishGuards: true, effect: 'Respect des quotas de pêche', floor: 0 },
  mines:    { label: 'Service des mines : équipes permanentes de prospection', prospect: true, effect: 'Prospection', floor: 0 },
  industry: { label: 'Bureau de l’industrie', staff: { Q: 1 }, effect: 'Suivi des ateliers', floor: 0 },
  holdings: { label: 'Bureau des participations de l’État', staff: { Q: 1 }, effect: 'Suivi des entreprises publiques', floor: 0 },
  transport: { label: 'Charretiers, dockers et entretien des ports', carts: true, ports: true, effect: 'Charrettes et quais en service (multiplicateur du quai)', floor: 0 },
};
const BUDGET = {
  maxShare: 1.5,              // curseur : de 0 à 150 % du besoin
  underfundedBelow: 0.8,      // sous ce seuil, la loyauté du ministère baisse chaque semaine
  loyaltyLossPerWeek: 0.5,
  resumeMonths: 1,            // les chantiers suspendus reprennent quand la trésorerie couvre un mois de dépenses récurrentes (réserve gardée)…
  resumeNeedMonths: 1,        // … et, au-delà de cette réserve, un mois des dépenses du chantier (le plus ancien d'abord)
  pauseOnDefault: true,       // défaut du Trésor : la partie se met en pause et ouvre les Finances (une fois par épisode)
};
// Plafond annuel de dépense des Travaux publics (correctifs avant la v3, lot 3) : ce que coûtent les chantiers publics sur l'année
// civile (salaires, matériaux, vivres des camps ; pas les chantiers des entreprises ni des sociétés privées). Trois modes, au choix
// du joueur aux Travaux publics : valeur absolue, part des dépenses publiques, pourcentage du PIB (ces deux-là fixés pour l'année sur
// l'année close ; la première année, sur les 12 derniers mois annualisés). Plafond atteint : rien ne démarre de la file, les chantiers en cours passent en « Suspendu : fonds » ; au 1er janvier, ils reprennent.
const WORKS_CAP = {
  mode: 'absolute',           // mode par défaut : 'absolute', 'publicShare' ou 'gdpShare'
  absolute: 100000,           // valeur absolue, par an
  publicShare: 0.5,           // part des dépenses publiques de l'année close
  gdpShare: 0.3,              // part du PIB de l'année close
  minStatWeeks: 4,            // tant que le pays n'a pas 4 semaines de statistiques, les modes relatifs prennent la valeur absolue
};
const WORKS_CAP_MODES = { absolute: 'Valeur absolue', publicShare: 'Part des dépenses publiques', gdpShare: 'Pourcentage du PIB' };
// Robinet annuel des entreprises publiques (Finances), sur le modèle du plafond des Travaux publics : ce que le Trésor verse sur
// l'année civile aux entreprises publiques de production (avances de trésorerie, compléments des chantiers programmés ; pas la
// Société de distribution ni la Société de transport, ni le fonds de roulement d'un site neuf). Mêmes trois modes (WORKS_CAP_MODES).
// Robinet fermé : plus d'avance ; une entreprise qui ne paie plus ses charges réduit aussitôt ses effectifs (fixes compris,
// sous le plancher s'il le faut) à ce que ses ventes paient. Au 1er janvier, le compteur repart de zéro.
const ENT_CAP = {
  mode: 'absolute',           // mode par défaut : 'absolute', 'publicShare' ou 'gdpShare'
  absolute: 20000,            // valeur absolue, par an
  publicShare: 0.05,          // part des dépenses publiques de l'année close
  gdpShare: 0.02,             // part du PIB de l'année close
  warnShare: 0.75,            // alerte « À surveiller » au-delà de 75 % du robinet
};
// Autocontrôle d'une entreprise publique qui vit d'avances (chaque mois, avec l'ajustement des effectifs) : ses sites en effectif
// automatique n'embauchent plus et réduisent leur effectif de la part de ses charges que ses ventes n'ont pas couverte sur les
// 4 dernières semaines (au moins 10 %, au plus 25 % par mois), jusqu'au plancher fixé par l'État.
const SELF_CONTROL = { weeks: 4, minCut: 0.1, maxCut: 0.25 };
// Arrêt des chantiers quand la trésorerie est vide (avant l'ouverture de la dette locale) : du premier au dernier
const STOP_ORDER = ['economy', 'industry', 'mines', 'holdings', 'agriculture', 'health', 'commerce', 'transport', 'foreign', 'works', 'defense', 'governor', 'interior', 'finance'];

// ---------- Dette locale ----------
const DEBT = {
  reserveMonths: 3,           // ouverture quand la réserve privée (épargne des ménages) atteint 3 mois de dépenses récurrentes
  ratePerYear: 0.06,          // à calibrer : plafond 1,5 × productivité du capital
  maturityYears: 5,
  // Crédit de trésorerie : avant l'ouverture du marché obligataire, l'État emprunte quand même à l'épargne privée
  // pour payer ses urgences (importations, missions, dossiers), à court terme et plus cher
  creditRate: 0.08,
  creditYears: 1,
  creditCapMonths: 3,         // plafond de l'encours du crédit de trésorerie : 3 mois de dépenses récurrentes
};

// ---------- Audit de la monnaie (Finances) ----------
// Chaque semaine et chaque mois : somme des comptes = somme précédente + or entré − or sorti. Au-delà de la tolérance, l'écart s'affiche.
const AUDIT = { tolerance: 1, months: 24 };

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
];

// role : ce que fait le bureau, affiché en tête de son volet
const BUREAUS = [
  { id: 'construction', name: 'Chantiers', group: 'Construction', role: 'Toute la construction du territoire.' },
  { id: 'governor', name: 'Gouverneur', group: 'Institutions', role: 'Vue d’ensemble du territoire et alertes.' },
  { id: 'council', name: 'Conseil', group: 'Institutions', role: 'Conseil des locaux.' },
  { id: 'commission', name: 'Commission', group: 'Institutions', role: 'Cahier des charges du mandat.' },
  { id: 'finance', name: 'Finances', group: 'Ministères', role: 'Trésor, recettes et dépenses.' },
  { id: 'economy', name: 'Économie', group: 'Ministères', role: 'Plan et Stratégie : les flux réels du pays.' },
  { id: 'commerce', name: 'Commerce', group: 'Ministères', role: 'Licences, commerçants, marchés et commandes spéciales auprès de la Société nationale.' },
  { id: 'transport', name: 'Transports', group: 'Ministères', role: 'Transport, logistique, port et quais, entrepôts, société de transport.' },
  { id: 'industry', name: 'Industrie', group: 'Ministères', role: 'Les ateliers : sciage, briques, savon, charbon de bois, fer, outils.' },
  { id: 'mines', name: 'Mines', group: 'Ministères', role: 'Carrières, mines de fer et prospection du sous-sol.' },
  { id: 'holdings', name: 'Participations publiques', group: 'Ministères', role: 'Toutes les entreprises publiques sur une page, avec leurs leviers.' },
  { id: 'interior', name: 'Intérieur', group: 'Ministères', role: 'Administration du territoire.' },
  { id: 'works', name: 'Travaux publics', group: 'Ministères', role: 'Chantiers publics : projets, ouvriers, matériaux.' },
  { id: 'health', name: 'Santé', group: 'Ministères', role: 'Santé publique.' },
  { id: 'agriculture', name: 'Agriculture', group: 'Ministères', role: 'Terres et production agricole.' },
  { id: 'defense', name: 'Défense', group: 'Ministères', role: 'Milice et sécurité.' },
  { id: 'foreign', name: 'Relations extérieures', group: 'Ministères', role: 'Missions et relations avec les voisins.' },
  { id: 'research', name: 'Recherche', group: 'Ministères', role: 'Toutes les améliorations techniques et les programmes de recherche.' },
];
const BUREAU_TABS = ['Résumé exécutif', 'OPEX', 'CAPEX', 'Réformes'];

// ================= Objectifs annuels (gouvernement, lot 2 de la consigne v3) =================
// Le 1er octobre, la partie s'arrête sur l'écran des objectifs de l'année suivante : chaque ministre propose ses objectifs
// (tirés de ses recommandations), son ministère la marche à suivre (chantiers et autres étapes), puis vient le programme de
// l'année face au plafond des Travaux publics. D'octobre à décembre, on prépare ; les chantiers démarrent le 1er janvier.
const ANNUAL_PLAN = {
  month: 9,             // octobre (0 = janvier) : trois mois pour commander les matériaux, recruter le corps, mener une mission
  firstYear: 1861,      // premier écran le 1er octobre 1861, pour 1862 ; avant, on lance les chantiers un à un
  perMinister: [2, 4],  // chaque ministre propose de 2 à 4 objectifs (moins s'il n'a rien de mesurable à proposer)
  maxSites: 3,          // chantiers proposés au plus pour un même objectif
  prepSlots: 2,         // d'octobre à décembre : les matériaux et le corps des 2 premiers chantiers prévus au moins (plus s'il y a plus de places)
  // Exceptions qui remontent en dossier pendant l'année (lot 2)
  blockedWeeks: 4,      // un chantier du programme qui n'avance plus depuis 4 semaines : dossier « chantier arrêté »
  overrunShare: 0.2,    // un chantier du programme qui coûtera plus de 20 % de plus que prévu en octobre : dossier « dépassement de coût »
  urgentMonths: 6,      // une échéance de la commission à moins de 6 mois, chantier encore en file : dossier « échéance de la commission »
  exceptionWeeks: 8,    // après une décision, le même dossier ne revient pas pour ce chantier avant 8 semaines
};
// Ce que le jeu sait mesurer. sense : 'min' (atteint à la cible ou au-dessus), 'max' (à la cible ou en dessous), 'done' (fait ou non).
// unit : l'unité de la cible ('good' : celle du bien, 'money' : monnaie) ; step : pas de réglage de la cible à l'écran.
// ministry : le ministère qui le porte (pour la production, celui de la filière ; pour un bâtiment, son porteur)
const OBJECTIVES = {
  food:         { name: 'Couverture alimentaire', ministry: 'agriculture', sense: 'min', unit: '%', target: 100, step: 5 },
  produce:      { name: 'Production par mois', sense: 'min', unit: 'good' },
  exports:      { name: 'Exportations par mois', ministry: 'commerce', sense: 'min', unit: 'good' },
  quay:         { name: 'Capacité des quais', ministry: 'transport', sense: 'min', unit: 't par semaine', step: 25 },
  storage:      { name: 'Entrepôt ou docks le plus plein', ministry: 'transport', sense: 'max', unit: '%', target: 70, step: 5 },
  precarious:   { name: 'Habitat précaire', ministry: 'interior', sense: 'max', unit: '%', target: 10, step: 1 },
  coverage:     { name: 'Population administrée', ministry: 'interior', sense: 'min', unit: '%', target: 90, step: 5 },
  unemployment: { name: 'Chômage', ministry: 'economy', sense: 'max', unit: '%', target: 5, step: 1 },
  balance:      { name: 'Solde courant par mois', ministry: 'finance', sense: 'min', unit: 'money', target: 0, step: 500 },
  autonomy:     { name: 'Autonomie de trésorerie', ministry: 'finance', sense: 'min', unit: 'mois', target: 6, step: 1 },
  debt:         { name: 'Dette publique', ministry: 'finance', sense: 'max', unit: '% du PIB', target: 40, step: 5 },
  relation:     { name: 'Relation', ministry: 'foreign', sense: 'min', unit: 'points', target: 50, step: 5 },
  tech:         { name: 'Amélioration au point', ministry: 'research', sense: 'done' },
  prospect:     { name: 'Cases reconnues', ministry: 'mines', sense: 'min', unit: 'cases', step: 3 },
  study:        { name: 'Étude détaillée', ministry: 'mines', sense: 'done' },
  building:     { name: 'Bâtiment achevé', sense: 'done' },
};
