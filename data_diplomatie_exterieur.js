'use strict';
// Rasi – données de l'extérieur : marchés et pays voisins, demande extérieure, transit, missions, prêteurs, prêts,
// accords commerciaux, renouvellements et négociation.

// ---------- Missions commerciales (jalon 9) ----------
// Tables cachées : ce que chaque pays achète (volume par mois, facteur sur le prix FOB) et vend (facteur sur le prix mondial).
// Une mission en révèle une à trois lignes, jamais toute la table. Sans mission, pas de contrat ;
// sans fournisseur trouvé, on n'achète qu'à Bahari (la tutelle vend de tout, au prix mondial).
// buys et sells : [volMin, volMax, facteurMin, facteurMax] par mois (même gabarit des deux côtés)
// Lot R4 : pour les six pays du profil (FOREIGN_PROFILE), les tables sont recalculées chaque mois par refreshMarkets (demande tirée de la
// population, de la richesse et des parts importées ; prix d'achat tiré de la productivité, de la demande et du niveau de vie) ;
// seul le marché lointain garde ses tables fixes.
const MARKETS = {
  visiwani: { name: 'Visiwani', role: 'nation insulaire, importe presque tout', buys: {}, sells: {} },
  bahari: { name: 'Bahari', role: 'puissance maritime, tutelle', buys: {}, sells: {} },
  irin: { name: 'Irin', role: 'puissance sidérurgique', buys: {}, sells: {} },
  miji: { name: 'Miji', role: 'confédération de l’est, par la frontière', buys: {}, sells: {} },
  agba: { name: 'Agba', role: 'ancien État de l’ouest, par la frontière', buys: {}, sells: {} },
  aarin: { name: 'Aarin', role: 'pays du milieu, par la frontière', buys: {}, sells: {} },
  far: { name: 'Marché lointain', role: 'au-delà des mers',
    buys: { palmOil: [20, 60, 1, 1.15], hides: [50, 200, 1, 1.1] }, // lot R5 : les peaux de l'abattoir s'exportent telles quelles
    sells: { clothes: [50, 150, 0.8, 0.9] } },
};
// ---------- Pays voisins et marchés extérieurs (v2 finale, lot 8 ; lot R4 : un profil par pays) ----------
// Le relief fait bouchon : des chaînes de montagnes longent les côtes, de vastes plaines à l'intérieur. Rasi : 10 000 km², au bout d'un cap.
const COUNTRIES = {
  visiwani: { position: 'en face, île de 40 km de long', role: 'plantations', areaKm2: 2500, pop1860: 175000 },
  agba:     { position: 'ouest (terre)', role: 'ancien État, s’élargit vers l’intérieur', areaKm2: 90000, pop1860: 1800000 },
  miji:     { position: 'est (terre)', role: 'nation commerciale, longue bande côtière', areaKm2: 55000, pop1860: 830000 },
  aarin:    { position: 'milieu (terre)', role: 'nation bipolaire, en guerre, sur la plaine', areaKm2: 50000, pop1860: 1500000 },
  irin:     { position: 'col du milieu, grande nation du nord', role: 'puissance sidérurgique', areaKm2: 300000, pop1860: 6000000 },
  bahari:   { position: 'hors carte (mer)', role: 'puissance maritime, tutelle', areaKm2: 0, pop1860: 3500000 },
};
// Secteurs de l'économie d'un pays (poids dans le PIB hors services) et niveaux de productivité.
// factor : multiplie le poids du secteur dans le PIB ; price : effet sur le prix d'achat d'un bien de ce secteur
// (un pays qui produit mal le bien le paie plus cher).
const FOREIGN_SECTORS = {
  agriculture:   { name: 'Agriculture', weight: 0.24 },
  livestock:     { name: 'Élevage', weight: 0.07 },
  fishery:       { name: 'Pêche', weight: 0.06 },
  forestry:      { name: 'Forêts', weight: 0.12 },
  mining:        { name: 'Mines', weight: 0.17 },
  manufacturing: { name: 'Industrie', weight: 0.22 },
  cashCrops:     { name: 'Cultures d’exportation', weight: 0.12 },
};
const PRODUCTIVITY = {
  advanced: { name: 'avancée', factor: 1.5, price: 0.9 },
  medium:   { name: 'moyenne', factor: 1, price: 1 },
  low:      { name: 'faible', factor: 0.6, price: 1.15 },
};
// Familles de biens du profil. Bœufs et charbon minéral n'existent pas encore dans le jeu (lot R5) : leurs chiffres sont écrits, sans effet.
const FOREIGN_FAMILIES = ['food', 'cattle', 'fish', 'rawWood', 'sawnWood', 'charcoal', 'coal', 'limestone', 'bricks', 'ironOre', 'iron', 'tools', 'soap', 'palmOil', 'hides', 'dairy', 'salt', 'saltFish', 'cotton', 'cloth', 'clothes', 'fineClothes', 'leather', 'furniture', 'appliances'];
const FUTURE_GOODS = {}; // lot R5b : les bœufs s'échangent
const GOOD_SECTOR = { food: 'agriculture', cattle: 'livestock', fish: 'fishery', hides: 'livestock', dairy: 'livestock', salt: 'mining', saltFish: 'fishery', rawWood: 'forestry', sawnWood: 'forestry', charcoal: 'forestry', coal: 'mining',
  limestone: 'mining', ironOre: 'mining', bricks: 'manufacturing', iron: 'manufacturing', tools: 'manufacturing', soap: 'manufacturing', palmOil: 'cashCrops', cotton: 'cashCrops', cloth: 'manufacturing', clothes: 'manufacturing', fineClothes: 'manufacturing', leather: 'manufacturing', furniture: 'manufacturing', appliances: 'manufacturing' };
// Le profil de chaque pays : son texte (décision de l'auteur, 21 novembre 2026), sa productivité par secteur, et pour chaque famille
// deux nombres : consume (propension à consommer, 1 = consommation de référence par habitant) et import (part du besoin achetée à
// l'étranger, 0 = il produit tout ou il exporte). Mots en chiffres : consommation forte 1,4, moyenne 1, faible 0,6 ; importation
// massive 0,9, forte 0,7, moyenne 0,5, faible 0,3 à 0,2, nulle 0. Les familles sans importation sont ses exportations.
const FOREIGN_PROFILE = {
  visiwani: {
    text: 'Nation insulaire en face de Rasi, île de plantations, grosse exportatrice d’huile de palme. Elle achète à l’étranger presque tout le reste. Sans vivres en trop, elle ne fait pas d’élevage : elle importe ses bœufs sur pied et les abat.',
    gdpPerCapita1860: 330, productivityGrowth: 0.006, serviceShare: 0.04, livestockPerCapita: 0.005, consume: 1,
    productivity: { agriculture: 'low', livestock: 'low', fishery: 'low', forestry: 'low', mining: 'low', manufacturing: 'low', cashCrops: 'advanced' },
    import: { food: 0.6, cattle: 1, dairy: 0.95, salt: 0, saltFish: 0.1, fish: 0.2, rawWood: 0.9, sawnWood: 0.8, charcoal: 0.9, coal: 0.9, limestone: 0.8, bricks: 0.9, ironOre: 0, iron: 1, tools: 1, soap: 0.8, palmOil: 0, cotton: 0, cloth: 1, clothes: 0.9, fineClothes: 0.9, leather: 0.9, furniture: 0.95, appliances: 1 },
    sellScale: { palmOil: 20 },
  },
  agba: {
    text: 'Ancien État de l’Ouest, tourné vers l’armée et les mines ; un pays minier pauvre, sans être au fond du panier. Il achète un peu de vivres, de matières premières et d’habits, presque tous ses appareils, et fabrique une bonne partie de ses outils. Ses principales exportations sont le fer et le charbon minéral ; il n’exporte pas d’outils. Il élève des bœufs mais en achète un peu : il en est importateur net, dans la mesure de ce qu’un pays pauvre mange de viande.',
    gdpPerCapita1860: 220, productivityGrowth: 0.003, serviceShare: 0.06, livestockPerCapita: 0.15, consume: 0.8, ironExportRatio: 0.8,
    productivity: { agriculture: 'low', livestock: 'low', fishery: 'low', forestry: 'low', mining: 'medium', manufacturing: 'low', cashCrops: 'low' },
    import: { food: 0.3, cattle: 0.2, dairy: 0.2, salt: 0.4, saltFish: 0.5, fish: 0.1, rawWood: 0.3, sawnWood: 0.5, charcoal: 0.1, coal: 0, limestone: 0.3, bricks: 0.1, ironOre: 0, iron: 0, tools: 0.3, soap: 0.3, palmOil: 0.5, cotton: 0, cloth: 0.3, clothes: 0.3, fineClothes: 0.3, leather: 0, furniture: 0.5, appliances: 0.95 },
  },
  miji: {
    text: 'Nation commerciale de l’Est, sur une longue bande côtière. Son industrie de transformation, trop grande pour ses ressources, ne fait pour commencer que l’alimentaire, le tissu, les habits et le savon. Elle achète la moitié de ses vivres et de son huile de palme, une bonne part de son bois, massivement du charbon minéral, et du fer en barres pour fabriquer ses outils, dont elle achète encore un peu.',
    gdpPerCapita1860: 400, productivityGrowth: 0.005, serviceShare: 0.18, livestockPerCapita: 0.08, consume: 1,
    productivity: { agriculture: 'low', livestock: 'low', fishery: 'medium', forestry: 'low', mining: 'low', manufacturing: 'medium', cashCrops: 'low' },
    import: { food: 0.5, cattle: 0.3, dairy: 0.5, salt: 0, saltFish: 0, fish: 0, rawWood: 0.4, sawnWood: 0.4, charcoal: 0, coal: 0.9, limestone: 0.3, bricks: 0.3, ironOre: 0, iron: 0.7, tools: 0.2, soap: 0, palmOil: 0.5, cotton: 0.8, cloth: 0, clothes: 0, fineClothes: 0, leather: 0.3, furniture: 0.6, appliances: 0.9 },
  },
  aarin: {
    text: 'Pays du milieu, coupé en deux et en guerre, sur la plaine ; peu productif. Il produit tous ses vivres et vit de l’élevage : les bœufs sont sa principale exportation. Pays de plaine intérieure, il vend du bois brut mais achète ses planches. Presque sans industrie, il achète presque tous ses outils ses meubles et ses appareils, et la moitié de ses habits ; il exporte peu. Une petite savonnerie fait 10 % de ses besoins en savon, il importe les 90 % restants ; il achète à l’étranger l’huile de palme de cette savonnerie (il n’a pas de palmiers).',
    gdpPerCapita1860: 150, productivityGrowth: 0.002, serviceShare: 0.03, livestockPerCapita: 0.6, consume: 0.6,
    productivity: { agriculture: 'low', livestock: 'medium', fishery: 'low', forestry: 'low', mining: 'low', manufacturing: 'low', cashCrops: 'low' },
    import: { food: 0, cattle: 0, dairy: 0, salt: 1, saltFish: 0.9, fish: 0.7, rawWood: 0, sawnWood: 0.7, charcoal: 0.5, coal: 0.5, limestone: 0.5, bricks: 0.5, ironOre: 0, iron: 0.9, tools: 0.9, soap: 0.9, palmOil: 1, cotton: 0, cloth: 0.5, clothes: 0.5, fineClothes: 0.9, leather: 0, furniture: 0.9, appliances: 1 },
  },
  irin: {
    text: 'Grande puissance du continent, très peuplée, sans accès à la mer ; industrielle, minière et riche. Elle achète ses vivres et ses matières premières, car sa population dépasse ses ressources ; elle exporte du fer, des outils, des meubles et des appareils. Avancée dans l’industrie et dans ce qui la touche directement, moyenne ailleurs (agriculture, coupe du bois, matières premières). Elle élève des bœufs, mais en achète un peu.',
    gdpPerCapita1860: 1900, productivityGrowth: 0.010, serviceShare: 0.22, livestockPerCapita: 0.2, consume: 1.4, ironExportRatio: 0.3,
    productivity: { agriculture: 'medium', livestock: 'medium', fishery: 'medium', forestry: 'medium', mining: 'medium', manufacturing: 'advanced', cashCrops: 'medium' },
    import: { food: 0.6, cattle: 0.2, dairy: 0.2, salt: 0.6, saltFish: 0.7, fish: 0.5, rawWood: 0.5, sawnWood: 0.4, charcoal: 0.5, coal: 0.4, limestone: 0.4, bricks: 0.2, ironOre: 0.3, iron: 0, tools: 0, soap: 0.4, palmOil: 0.7, cotton: 0.8, cloth: 0.3, clothes: 0.2, fineClothes: 0, leather: 0.2, furniture: 0, appliances: 0 },
  },
  bahari: {
    text: 'Puissance maritime, commerciale et financière, tutelle de Rasi. Performante partout : aucun secteur n’est en retard. Riche et très peuplée, elle consomme de tout ; elle achète ses vivres et ses matières premières et vend des produits finis.',
    gdpPerCapita1860: 2350, productivityGrowth: 0.009, serviceShare: 0.42, livestockPerCapita: 0.15, consume: 1.4, ironExportRatio: 0.3,
    productivity: { agriculture: 'advanced', livestock: 'advanced', fishery: 'advanced', forestry: 'advanced', mining: 'advanced', manufacturing: 'advanced', cashCrops: 'advanced' },
    import: { food: 0.5, cattle: 0.3, dairy: 0.3, salt: 0, saltFish: 0, fish: 0, rawWood: 0.5, sawnWood: 0.3, charcoal: 0.3, coal: 0, limestone: 0.2, bricks: 0.2, ironOre: 0.3, iron: 0, tools: 0, soap: 0, palmOil: 0.9, cotton: 1, cloth: 0, clothes: 0, fineClothes: 0, leather: 0.5, furniture: 0, appliances: 0 },
  },
};
// Chaque famille reçoit sa propension à consommer (celle du pays, sauf exception) : fait une fois au chargement
for (const c in FOREIGN_PROFILE) {
  const P = FOREIGN_PROFILE[c];
  P.goods = {};
  for (const g of FOREIGN_FAMILIES) P.goods[g] = { consume: P.consume, import: P.import[g] };
  // Lot R5 : les peaux suivent le bétail : un pays qui élève tout son bétail n'importe pas de peaux (une peau par bête abattue)
  P.goods.hides = { consume: P.goods.cattle.consume, import: P.goods.cattle.import };
}
// Évolution : la population suit le PIB par habitant (tranches), le PIB par habitant suit la productivité
const FOREIGN_GROWTH = {
  populationByGdp: [[250, 0.018], [500, 0.014], [1000, 0.011], [1800, 0.008], [Infinity, 0.006]], // [PIB par habitant au plus, croissance annuelle]
};
const DEMAND = {
  // Consommation de référence par habitant et par an (t ; briques en milliers, outils en caisses, habits en tenues, meubles et appareils en pièces ; bœufs en têtes)
  perCapitaYear: { food: 0.2, rawWood: 0.5, sawnWood: 0.02, fish: 0.008, limestone: 0.03, bricks: 0.01, soap: 0.002, charcoal: 0.03, palmOil: 0.003, tools: 0.05,
    cotton: 0.0012, cloth: 0.0011, clothes: 2.5, fineClothes: 0.15, leather: 0.0003, furniture: 0.1, appliances: 0.06, cattle: 0.02, coal: 0.02, hides: 0.02, dairy: 0.003, salt: 0.0022, saltFish: 0.0012 }, // peaux : 0,02 par habitant et par an = les bêtes que l'on mange (une peau par bête, comme le bœuf)
  countedInUnits: ['bricks', 'tools', 'clothes', 'fineClothes', 'furniture', 'appliances', 'hides', 'cattle'],
  // Effet de la richesse : (PIB par habitant ÷ celui de 1860) à la puissance 0,35 ; la viande est un produit de luxe (1,5)
  wealthExponent: 0.35, wealthExponentBy: { cattle: 1.5, hides: 1.5, dairy: 1 },
  // Produits laitiers (22 décembre 2026) : 3 kg par habitant et par an ; chaque pays fait ce qu'il n'importe pas, avec le lait de son cheptel (litres par kg)
  dairyMilkPerKg: 8,
  // Lot R5b : le cheptel d'un pays = habitants × têtes par habitant (profil de 1860) × (viande consommée aujourd'hui ÷ en 1860) ; il mange la ration
  // du ranch de Rasi (RANCH.feed). Son élevage pèse dans le PIB : les bêtes vendues ou abattues (12 % du cheptel par an, un troupeau d'éleveurs donne
  // moins que le ranch de Rasi, qui en tire 30 %) et le lait (autant par tête que le ranch), au prix du bœuf dans le pays
  herdOfftake: 0.12, herdMilkRatio: 1, livestockMaxShare: 0.6, // herdMilkRatio : autant de lait par tête que le ranch de Rasi (l'auteur, 28 novembre) ; livestockMaxShare : l'élevage ne dépasse jamais cette part du PIB hors services
  // Besoin de construction : grandit avec la richesse (PIB par habitant ÷ la moyenne de 1860 des six pays, puissance 0,3)
  wealthNeed: { goods: ['rawWood', 'sawnWood', 'limestone', 'bricks'], exponent: 0.3 },
  // Fer : consommé par habitant (t par an) ; une industrie du fer (Irin, Bahari, Agba) produit aussi ce qu'elle exporte (ironExportRatio du profil)
  ironPerCapitaYear: 0.002,
  // Ce que ses forges demandent par tonne de fer (t) ; le charbon minéral viendra avec lui
  ironPerT: { charcoal: 6, limestone: 0.5, ironOre: 0.5, rawWood: 0.3 },
  ironPerToolCase: 0.025,   // fer en barres par caisse d'outils fabriquée sur place (Miji, Aarin)
  soapOilPerT: 0.4,         // huile de palme par tonne de savon fabriquée sur place
  irinIndustryShare: 0.10,  // part de base de Rasi dans la demande industrielle d'Irin (forges)
  baseShare: { visiwani: 0.20, miji: 0.10, aarin: 0.10, agba: 0.05, irin: 0.02, bahari: 0.02 }, // part captable de base
  shareCapMult: 3,          // la part est plafonnée à 3 fois la part de base
  minOfferShare: 0.02,      // une offre propose au moins 2 % du débouché
  unlimited: 100000,        // le marché lointain : sans limite pratique (le quai de Rasi limite)
  unlimitedGoods: ['palmOil', 'soap'], // lot R5 : plus de poisson (ni importé ni exporté)
  sellFactor: [0.9, 1],     // prix de vente par défaut, en part du prix mondial (les prix de vente ne changent pas dans le lot R4)
};
// Le prix d'achat d'un pays pour un bien : prix de référence (prix mondial) × productivité du secteur du bien × demande × niveau de vie,
// borné entre 0,7 et 1,5 fois la référence ; la fourchette de négociation va de 0,9 à 1,1 fois ce prix (coefficients à calibrer)
const BUY_PRICE = { demandBase: 0.9, demandSlope: 0.2, livingExponent: 0.2, min: 0.7, max: 1.5, range: [0.9, 1.1] };
// Prix de vente des pays (facteur sur le prix mondial) : ils ne changent pas dans le lot R4, ce sont ceux de la table d'avant
const SELL_FACTORS = {
  visiwani: { cotton: [0.9, 1], palmOil: [0.95, 1.05] },
  bahari:   { tools: [0.85, 0.95], cloth: [0.9, 1], clothes: [0.9, 1], furniture: [0.9, 1], appliances: [0.9, 1], iron: [0.9, 1] },
  irin:     { iron: [0.75, 0.85], tools: [0.75, 0.85], furniture: [0.85, 0.95], appliances: [0.8, 0.9] },
  miji:     { cloth: [0.9, 1], clothes: [0.95, 1.05], tools: [0.9, 1] },
  agba:     { food: [0.8, 0.9] },
  aarin:    { food: [0.8, 0.95], cotton: [0.8, 0.95] },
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
  // Lot R4 : le plafond d'un prêt dépend de la capacité du prêteur (une petite part de son PIB, moins ce qu'il a déjà prêté à Rasi), de la taille
  // de Rasi (une part de son PIB, au moins minAmount) et d'un plafond nominal max. Le marché lointain garde son plafond fixe.
  bahari:   { max: 350000, minAmount: 30000, borrowerShareCap: 0.28, creditCapacityShare: 0.0010, rate: 0.05, years: [5, 10] },
  irin:     { max: 300000, minAmount: 30000, borrowerShareCap: 0.26, creditCapacityShare: 0.0008, rate: 0.055, years: [4, 8] },
  far:      { max: 30000, rate: 0.06, years: [3, 6] },
  visiwani: { max: 50000, minAmount: 15000, borrowerShareCap: 0.12, creditCapacityShare: 0.0008, rate: 0.07, years: [2, 5] },
  miji:     { max: 65000, minAmount: 18000, borrowerShareCap: 0.14, creditCapacityShare: 0.0003, rate: 0.08, years: [2, 4] },
  agba:     { max: 60000, minAmount: 15000, borrowerShareCap: 0.12, creditCapacityShare: 0.00015, rate: 0.09, years: [2, 3] },
  aarin:    { max: 45000, minAmount: 12000, borrowerShareCap: 0.10, creditCapacityShare: 0.00010, rate: 0.09, years: [2, 3] },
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
