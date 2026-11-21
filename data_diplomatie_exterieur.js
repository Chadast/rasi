'use strict';
// Rasi – données de l'extérieur : marchés et pays voisins, demande extérieure, transit, missions, prêteurs, prêts,
// accords commerciaux, renouvellements et négociation.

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
  deliveredOk: 0.8,        // livrer au moins 80 % du volume du mois : le reste est laissé au privé
  relationLossMax: 4,      // relation perdue pour un mois sans rien livrer (proportionnelle à la part non livrée)
  relationGain: 2,         // relation gagnée pour un mois bien livré
  terminationLoss: 10,     // relation perdue quand Rasi résilie un contrat avant son terme
  noticeMonths: 3,         // préavis : aucune livraison exigée pendant les 3 premiers mois
  rampMonths: 3,           // puis 50 % du volume pendant un trimestre, 100 % ensuite
  rampShare: 0.5,
};
