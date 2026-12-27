'use strict';
// Rasi – données de l'extérieur : marchés et pays voisins, demande extérieure, transit, missions, prêteurs, prêts,
// accords commerciaux, renouvellements et négociation.

// ---------- Missions commerciales (jalon 9) ----------
// Tables cachées : ce que chaque pays achète (volume par mois, facteur sur le prix FOB) et vend (facteur sur le prix mondial).
// Une mission en révèle une à trois lignes, jamais toute la table. Sans mission, pas de contrat ;
// sans fournisseur trouvé, on n'achète qu'à Bahari (la tutelle vend de tout, au prix mondial).
// buys et sells : [volMin, volMax, facteurMin, facteurMax] par mois (même gabarit des deux côtés)
// Lot R4 : pour les pays du profil (FOREIGN_PROFILE), les tables sont recalculées chaque mois par refreshMarkets (demande tirée de la
// population, de la richesse et des parts importées ; prix d'achat tiré de la productivité, de la demande et du niveau de vie) ;
// seul le marché lointain garde ses tables fixes.
const MARKETS = {
  visiwani: { name: 'Visiwani', role: 'nation insulaire, importe presque tout', buys: {}, sells: {} },
  bahari: { name: 'Bahari', role: 'puissance maritime, tutelle', buys: {}, sells: {} },
  irin: { name: 'Irin', role: 'puissance sidérurgique', buys: {}, sells: {} },
  miji: { name: 'Miji', role: 'confédération de l’est, par la frontière', buys: {}, sells: {} },
  agba: { name: 'Agba', role: 'ancien État de l’ouest, par la frontière', buys: {}, sells: {} },
  aarin: { name: 'Aarin', role: 'pays du milieu, par la frontière', buys: {}, sells: {} },
  baraka: { name: 'Baraka', role: 'théocratie de la côte ouest, vend son grain et son poisson', buys: {}, sells: {} },
  ugwu: { name: 'Ugwu', role: 'ploutocratie de la côte est, vend son bois scié et son minerai', buys: {}, sells: {} },
  mashakiri: { name: 'Mashakiri', role: 'puissance financière d’outre-mer, vend des outils et des machines, place son argent partout', buys: {}, sells: {} },
  far: { name: 'Marché lointain', role: 'au-delà des mers',
    buys: { palmOil: [20, 60, 1, 1.15], hides: [50, 200, 1, 1.1] }, // lot R5 : les peaux de l'abattoir s'exportent telles quelles
    sells: { clothes: [50, 150, 0.8, 0.9] } },
};
// ---------- Pays voisins et marchés extérieurs (v2 finale, lot 8 ; lot R4 : un profil par pays) ----------
// Le relief fait bouchon : des chaînes de montagnes longent les côtes, de vastes plaines à l'intérieur. Rasi : 10 000 km², au bout d'un cap.
const COUNTRIES = {
  visiwani: { position: 'en face, île de 40 km de long', role: 'plantations', areaKm2: 2500, pop1860: 224000 },
  agba:     { position: 'ouest (terre)', role: 'ancien État, s’élargit vers l’intérieur', areaKm2: 90000, pop1860: 1800000 },
  miji:     { position: 'est (terre)', role: 'nation commerciale, longue bande côtière', areaKm2: 55000, pop1860: 830000 },
  aarin:    { position: 'milieu (terre)', role: 'nation bipolaire, en guerre, sur la plaine', areaKm2: 50000, pop1860: 1500000 },
  baraka:   { position: 'au nord d’Agba (mer), large plaine côtière', role: 'théocratie, terres à grain de la confrérie', areaKm2: 70000, pop1860: 1050000 },
  ugwu:     { position: 'côte est (mer), derrière la cordillère', role: 'ploutocratie du bois et du minerai', areaKm2: 86000, pop1860: 860000 },
  mashakiri: { position: 'hors carte, au loin à l’est (mer)', role: 'puissance financière et industrielle, rivale de Bahari', areaKm2: 40000, pop1860: 2500000 },
  irin:     { position: 'col du milieu, grande nation du nord', role: 'puissance sidérurgique', areaKm2: 300000, pop1860: 4500000 },
  bahari:   { position: 'hors carte (mer)', role: 'puissance maritime, tutelle', areaKm2: 0, pop1860: 3500000 },
};
// Les biens que les pays s'échangent
const FOREIGN_FAMILIES = ['food', 'cattle', 'fish', 'rawWood', 'sawnWood', 'charcoal', 'coal', 'limestone', 'lime', 'cement', 'bricks', 'ironOre', 'iron', 'tools', 'soap', 'palmOil', 'hides', 'dairy', 'salt', 'saltFish', 'cotton', 'cloth', 'clothes', 'fineClothes', 'leather', 'furniture', 'appliances'];
// Le portrait de chaque pays (l'auteur, 21 novembre 2026). Ses chiffres sont dans WORLD
const FOREIGN_PROFILE = {
  visiwani: {
    text: 'Nation insulaire en face de Rasi, île de plantations, grosse exportatrice d’huile de palme. Elle achète à l’étranger presque tout le reste. Sans vivres en trop, elle ne fait pas d’élevage : elle importe ses bœufs sur pied et les abat.',
  },
  agba: {
    text: 'Ancien État de l’Ouest, tourné vers l’armée et les mines ; un pays minier pauvre, sans être au fond du panier. Il achète un peu de vivres, de matières premières et d’habits, presque tous ses appareils, et fabrique une bonne partie de ses outils. Ses principales exportations sont le fer et le charbon minéral ; il n’exporte pas d’outils. Il élève des bœufs mais en achète un peu : il en est importateur net, dans la mesure de ce qu’un pays pauvre mange de viande.',
  },
  miji: {
    text: 'Nation commerciale de l’Est, sur une longue bande côtière. Son industrie de transformation, trop grande pour ses ressources, ne fait pour commencer que l’alimentaire, le tissu, les habits et le savon. Elle achète la moitié de ses vivres et de son huile de palme, une bonne part de son bois, massivement du charbon minéral, et du fer en barres pour fabriquer ses outils, dont elle achète encore un peu.',
  },
  aarin: {
    text: 'Pays du milieu, coupé en deux et en guerre, sur la plaine ; peu productif. Il produit tous ses vivres et vit de l’élevage : les bœufs sont sa principale exportation. Pays de plaine intérieure, il vend du bois brut mais achète ses planches. Presque sans industrie, il achète presque tous ses outils ses meubles et ses appareils, et la moitié de ses habits ; il exporte peu. Une petite savonnerie fait 10 % de ses besoins en savon, il importe les 90 % restants ; il achète à l’étranger l’huile de palme de cette savonnerie (il n’a pas de palmiers).',
  },
  irin: {
    text: 'Grande puissance du continent, très peuplée, sans accès à la mer ; industrielle, minière et riche. Elle achète ses vivres et ses matières premières, car sa population dépasse ses ressources ; elle exporte du fer, des outils, des meubles et des appareils. Avancée dans l’industrie et dans ce qui la touche directement, moyenne ailleurs (agriculture, coupe du bois, matières premières). Elle élève des bœufs, mais en achète un peu.',
  },
  bahari: {
    text: 'Puissance maritime, commerciale et financière, tutelle de Rasi. Performante partout : aucun secteur n’est en retard. Riche et très peuplée, elle consomme de tout ; elle achète ses vivres et ses matières premières et vend des produits finis.',
  },
  baraka: {
    text: 'Théocratie de la côte ouest, au nord d’Agba, sur une large plaine. La confrérie possède les terres à grain : elle vend ses vivres et du poisson salé, et achète presque tous ses produits fabriqués, surtout à Bahari. Elle garde un quart de son budget pour une armée tournée vers Agba, et compte sur l’aide pour le reste.',
  },
  mashakiri: {
    text: 'Seconde puissance d’outre-mer, petite et très industrielle, plus financière que Bahari. Elle vend des outils, des meubles, du fer et des appareils, et manque de terres : elle achète ses vivres. Son argent est partout, d’abord dans les usines de Miji. Il vient vite, rachète plus qu’il ne bâtit, et repart dès que les affaires tournent. Bahari voit d’un mauvais œil ceux qui l’acceptent.',
  },
  ugwu: {
    text: 'Ploutocratie de la côte est, coincée entre la mer et la cordillère. Quelques grandes familles tiennent les scieries, les meubles et les mines : le pays vend du bois scié et du minerai de fer, un peu de coton et de savon. Il achète une partie de ses vivres, et ses riches possèdent un tiers des plantations de Visiwani.',
  },
};
// Ce que Rasi peut prendre chez un voisin : une part de ce qu'il achète dehors, une part de ce qu'il vend
const DEMAND = {
  countedInUnits: ['bricks', 'tools', 'clothes', 'fineClothes', 'furniture', 'appliances', 'hides', 'cattle'],
  baseShare: { visiwani: 0.20, miji: 0.10, aarin: 0.10, agba: 0.05, baraka: 0.08, ugwu: 0.1, irin: 0.02, bahari: 0.02, mashakiri: 0.03 }, // part captable de base
  shareCapMult: 3,          // la part est plafonnée à 3 fois la part de base
  minOfferShare: 0.02,      // une offre propose au moins 2 % du débouché
  unlimited: 100000,        // le marché lointain : sans limite pratique (le quai de Rasi limite)
  unlimitedGoods: ['palmOil', 'soap'], // lot R5 : plus de poisson (ni importé ni exporté)
};
// ================= Les pays voisins : une économie complète, un pas par an (sim_pays.js, 25 décembre 2026) =================
// Chaque pays a ses familles, qui vivent du même panier que les nôtres (BASKET), ses terres, ses ouvriers et sa technique. Ce qu'il fait mal ou cher, il l'achète au
// voisin le moins cher, rendu chez lui ; ce qu'il fait bien, il le vend. Son salaire, son chômage et son niveau de vie en sortent, et nos échanges y comptent.
const WORLD = {
  margin: 1.08,             // ce que le vendeur ajoute à son coût
  spread: 6,                // plus il est haut, plus le moins cher prend tout le marché
  abroad: 1.15,             // un acheteur préfère un peu ce qui est fait chez lui
  sells: 1.5,               // un pays vend à Rasi ce qu'il fait au plus moitié plus cher que le meilleur
  scarce: ['food', 'cattle', 'palmOil'], // le vendeur le moins cher n'en a pas pour tout le monde : l'acheteur compte au prix moyen qu'il paie
  terms: { buy: [0.88, 1], sell: [0.92, 1] }, // la fourchette d'une négociation : sous le prix de son autre fournisseur ; sous son prix du jour
  meatPerHead: 110, prudence: 0.9, uc: 0.7,   // un dixième du revenu reste de côté ; unités de consommation par habitant
  // Un bien : part des salaires dans son coût, combien de fois il coûte moins cher du palier 1 au palier 10, métier. Au palier et au salaire du meilleur vendeur de 1860, il vaut le prix d'import du jeu
  goods: {
    food: [0.6, 2.5, 'farm'], cattle: [0.6, 1.8, 'herd'], fish: [0.7, 3.5, 'fish'], saltFish: [0.6, 2.5, 'fish'], dairy: [0.5, 1.8, 'herd'], palmOil: [0.75, 2.85, 'cash'], cotton: [0.75, 2.2, 'cash'],
    salt: [0.7, 2.5, 'mine'], soap: [0.3, 4, 'fab'], rawWood: [0.8, 3, 'wood'], charcoal: [0.45, 1.9, 'wood'], sawnWood: [0.4, 3, 'fab'], limestone: [0.8, 2.5, 'mine'], bricks: [0.4, 2.7, 'fab'], lime: [0.4, 2.5, 'fab'], cement: [0.35, 3.5, 'fab'],
    clothes: [0.5, 5, 'fab'], fineClothes: [0.5, 4, 'fab'], furniture: [0.45, 4, 'fab'], appliances: [0.4, 5, 'fab'], machines: [0.45, 4, 'fab'], tools: [0.45, 4, 'fab'], cloth: [0.4, 6, 'fab'], leather: [0.4, 3, 'herd'], iron: [0.3, 3, 'mine'], coal: [0.7, 2.5, 'mine'], ironOre: [0.7, 2.5, 'mine'],
  },
  // Ce qu'un bien fabriqué demande, par unité : les recettes de nos ateliers
  parts: { saltFish: { salt: 0.2 }, soap: { palmOil: 0.4 }, clothes: { cloth: 0.4 }, fineClothes: { cloth: 0.4, leather: 0.3 }, furniture: { sawnWood: 0.06 }, appliances: { iron: 0.04 }, tools: { iron: 0.025 }, machines: { iron: 1, sawnWood: 1, tools: 2.5 }, cloth: { cotton: 1.1 }, iron: { coal: 1.2, ironOre: 0.5 } },
  // Ce que le pays consomme hors des familles, par an, au niveau 5, et comment cela monte avec le niveau : par habitant
  works: { tools: [0.0175, 0.5], bricks: [0.006, 1.5], lime: [0.0015, 1.5], cement: [0.0003, 3], sawnWood: [0.02, 1.2], limestone: [0.03, 1.2], iron: [0.002, 1] },
  never: { palmOil: ['irin', 'bahari', 'aarin', 'baraka', 'ugwu', 'mashakiri'], cotton: ['bahari', 'miji', 'baraka', 'mashakiri'], fish: ['irin', 'aarin'], saltFish: ['irin', 'aarin'], salt: ['irin', 'aarin'], ironOre: ['visiwani', 'aarin'], coal: ['visiwani', 'aarin', 'miji'], iron: ['visiwani'], machines: ['visiwani', 'agba', 'aarin', 'baraka', 'ugwu'], cement: ['visiwani', 'agba', 'aarin', 'baraka'], cattle: ['visiwani'], leather: ['visiwani'] },
  stays: ['fish', 'dairy'], // ne voyagent pas
  // Une ligne de production n'est pas au niveau de toutes les usines du pays (Charles, 26 décembre 2026) : ce qu'elle a de plus ou de moins que le palier de son métier
  lines: {
    irin: { cloth: -2.2, clothes: -1.9, fineClothes: -1.8, furniture: 0.3, appliances: 0.8, tools: 1.2, machines: 1.5, iron: 2 },
    bahari: { cloth: -0.5, fineClothes: -0.7, appliances: 0.3, machines: 0.5, tools: 0.7, iron: 0.7, leather: -1 },
    miji: { cloth: 0.8, clothes: 0.8, soap: 2, furniture: 0.6, appliances: 0.8, tools: 0.8, machines: 2.5 },
    agba: { tools: 3, furniture: 2, soap: 1 },
    aarin: { clothes: 2, leather: 1 },
    baraka: { clothes: 2.5, cloth: 1 },
    ugwu: { clothes: 0.5, soap: 1.5, tools: 0.5, furniture: 0.5 },
    visiwani: { soap: 1.5 },
  },
  // Les artisans de village : la part d'un besoin qu'ils gardent en 1860, au prix du marché. land : ce que le pays en a gardé ; elle baisse quand il apprend (fade, par palier d'usine gagné) et quand ses familles vivent mieux (rich, par niveau au-dessus de 4)
  craft: { goods: { clothes: 0.5, fineClothes: 0.35, cloth: 0.35, furniture: 0.5, tools: 0.45, soap: 0.3, leather: 0.4, appliances: 0.06 }, land: { visiwani: 0.5, bahari: 0.15, irin: 0.4, miji: 0.6, agba: 1, aarin: 1, baraka: 0.7, ugwu: 0.8, mashakiri: 0.15 }, only: { aarin: { soap: 0.1 } }, fade: 0.1, rich: 0.05, least: 0.3 },
  // Le parc de machines (sim_pays.js, wParc) : une machine de chaque sorte par site, d'après ce que le pays produit et ce qu'un site sort à son palier. grow : ce qu'il achète en plus la première année ; inner : ce bien ne se vend pas à Rasi, ses Ateliers le font
  machines: { grow: 0.02, margin: 1.2, inner: ['machines'] },
  // L'entretien des routes, des ports et des ponts : share, en part du revenu du pays (ses documents) ; mix, ce qui part en matériaux ; keep : ce que chaque État paie vraiment ; wear : par an, l'état des routes rejoint ce qu'il paie ; freight : ce que des routes ruinées ajoutent au voyage
  infra: { share: 0.002, mix: { limestone: 0.15, sawnWood: 0.12, iron: 0.15, tools: 0.08 }, wear: 0.1, freight: 0.6,
    keep: { visiwani: 0.8, bahari: 1, irin: 1, miji: 1, agba: 0.8, aarin: 0.3, baraka: 0.6, ugwu: 0.5, mashakiri: 1 } },
  // L'eau des villes : town, les citadins ; half : le niveau de vie où la moitié est desservie ; par citadin, la fonte (t) et les briques (milliers) ; life, en années ; grow : ce qui s'ajoute par an
  water: { town: { visiwani: 0.08, bahari: 0.3, irin: 0.2, miji: 0.2, agba: 0.1, aarin: 0.05, baraka: 0.07, ugwu: 0.07, mashakiri: 0.3 }, half: 5.5, iron: 0.06, bricks: 0.2, life: 30, grow: 0.02 },
  // Les maisons (Charles, 27 décembre 2026) : wear, la part des places de ville refaite chaque année ; back, la part du retard rattrapée par an ; men, les mois d'homme d'une place ; works, ce qui reste des briques, de la chaux et des planches comptées par habitant, maintenant que les maisons sont comptées à part
  // L'épargne : ce qu'un pays met de côté, en part de son revenu, monte avec le niveau de vie ; elle paie les machines en plus, les maisons, puis les ateliers et les chantiers du pays, qui donnent du travail ; le reste se prête au dehors
  homes: { wear: 0.03, back: 0.25, men: 0.8, works: 0.5, at: ['bricks', 'lime', 'sawnWood'] },
  save: { base: -0.03, level: 0.02, min: 0.02, max: 0.15, lend: [0.5, 1.5], put: 0.35, hands: 5, calm: 0.05, puts: [0.15, 0.9], pay: 0.7, open: 0.35, close: 0.012 }, // open et close : ce que l'argent placé ouvre de postes durables, et ce qui en ferme chaque année ; un pays qui épargne peu garde plus de gens sans travail
  // put : la part mise dans les ateliers, les magasins et les chantiers du pays ; elle monte de hands par point de chômage au-dessus de calm : les bras libres attirent l'argent ; pay : ce qui y devient des salaires
  // Le travail : entre low et high, rien ne corrige le chômage ; au-dessus, des gens sans poste ouvrent de petits services ; en dessous, les services perdent leurs gens
  idle: { low: 0.03, high: 0.12, calm: 0.055, up: 0.25, down: 0.5 }, // calm : au-dessus de ce chômage, les salaires reculent
  // La ferme : ce que coûte un sac, puis ce que donne un hectare (tonnes), du palier 1 au palier 10
  farm: { cost: [100, 90.3, 81.6, 73.7, 66.5, 60.1, 54.3, 49, 44.3, 40], yield: [0.6, 0.75, 0.9, 1.1, 1.3, 1.5, 1.8, 2.1, 2.5, 2.8] },
  // pop : habitants en 1860 ; grow : croissance ; act : part d'actifs ; w : salaire d'un N ; un : sans travail ; t : palier par métier, qui monte de learn par an ; land : terres à vivres (ha), qui
  // s'étendent de clear par an jusqu'à landMax ; duty : douane, strat : droit en plus sur ce qu'il protège ; road : tonnes de grain que ses routes et ses ports font entrer ; palm, herd : tonnes d'huile et têtes qu'il peut vendre
  land: {
    visiwani: { pop: 224000, grow: 0.012, act: 0.5, w: 100, un: 0.05, t: { farm: 2, herd: 2, fish: 2, cash: 8, wood: 2, fab: 2, mine: 2 }, learn: 0.03, land: 27000, farmers: 0.12, palm: 92000, duty: 0.05, road: 250000 },
    bahari:   { pop: 3500000, grow: 0.012, act: 0.44, w: 171, un: 0.05, t: { farm: 6, herd: 8, fish: 8, cash: 2, wood: 6, fab: 8.5, mine: 7 }, learn: 0.08, land: 400000, farmers: 0.08, duty: 0, road: 4000000 },
    irin:     { pop: 4500000, grow: 0.012, act: 0.5, w: 144, un: 0.05, t: { farm: 4, herd: 5, fish: 3, cash: 1, wood: 5, fab: 8, mine: 6 }, learn: 0.09, land: 900000, fallow: 0.7, farmers: 0.11, duty: 0.1, strat: { iron: 0.25, tools: 0.25, clothes: 0.25, cloth: 0.25, soap: 0.25 }, road: 200000 },
    miji:     { pop: 830000, grow: 0.012, act: 0.5, w: 140, un: 0.06, t: { farm: 5, herd: 2, fish: 5, cash: 2, wood: 2, fab: 6, mine: 2 }, learn: 0.05, land: 67000, farmers: 0.1, duty: 0.05, road: 800000 },
    agba:     { pop: 1800000, grow: 0.008, act: 0.5, w: 121, un: 0.15, t: { farm: 3, herd: 3, fish: 2, cash: 2, wood: 2, fab: 2, mine: 5 }, learn: 0.02, land: 200000, clear: 14000, landMax: 560000, farmers: 0.12, duty: 0.2, strat: { iron: 0.4, tools: 0.4, coal: 0.4, food: 0.3 }, road: 600000 },
    aarin:    { pop: 1500000, grow: 0.018, act: 0.47, w: 54, un: 0.05, t: { farm: 2, herd: 5, fish: 1, cash: 3, wood: 3, fab: 1.5, mine: 2 }, learn: 0.02, land: 616000, clear: 14000, landMax: 1300000, farmers: 0.5, herd: 135000, duty: 0.1, road: 210000 },
    // Les deux nations (16 et 17 décembre 2026, « fonctionnement des chaînes ») ; edge : ce qu'il fait mieux ou moins bien que son palier
    baraka:   { pop: 1050000, grow: 0.012, act: 0.43, w: 100, un: 0.05, t: { farm: 2.5, herd: 2, fish: 5, cash: 2, wood: 2, fab: 2, mine: 2 }, learn: 0.02, land: 700000, fallow: 0.5, farmers: 0.35, duty: 0.1, road: 300000 },
    ugwu:     { pop: 860000, grow: 0.012, act: 0.43, w: 112, un: 0.05, t: { farm: 2.5, herd: 3, fish: 5, cash: 4, wood: 5, fab: 5, mine: 3 }, learn: 0.03, land: 360000, fallow: 0.5, farmers: 0.25, duty: 0.1, road: 200000, edge: { sawnWood: 0.5, furniture: 0.8, ironOre: 0.6, tools: 1.25, charcoal: 1.6 } },
    // La seconde puissance (17 et 25 décembre 2026) : 2,5 M d'habitants, 2,7 Md de PIB, l'industrie la plus avancée, peu de terres. ref : false, elle ne sert pas à caler les prix de 1860
    mashakiri: { pop: 2500000, grow: 0.012, act: 0.46, w: 143, un: 0.1, t: { farm: 5, herd: 4, fish: 5, cash: 1, wood: 4, fab: 9, mine: 7.5 }, learn: 0.06, land: 240000, farmers: 0.09, duty: 0.05, road: 2500000, ref: false, edge: { saltFish: 1.7, fish: 1.1, soap: 1.4, clothes: 1.55, fineClothes: 1.6, cloth: 1.6, salt: 1.5, cattle: 1.4, charcoal: 1.4, tools: 1.05, iron: 1.12, appliances: 0.78, furniture: 0.88 } },
  },
  rivals: { mashakiri: { bahari: 0.15 }, bahari: { mashakiri: 0.15 } }, // ce qu'un pays ajoute à la douane d'un rival
  shut: [['bahari', 'agba']], // ne se vendent rien
  // Le fret d'une tonne entre deux pays, en 1860
  freight: { visiwani: { bahari: 68, miji: 14, agba: 18, aarin: 75, irin: 110 }, agba: { bahari: 999, miji: 20, aarin: 110, irin: 140 }, miji: { bahari: 70, aarin: 120, irin: 95 }, aarin: { bahari: 130, irin: 100 }, irin: { bahari: 150 },
    baraka: { visiwani: 22, bahari: 66, agba: 16, miji: 26, aarin: 90, irin: 110, ugwu: 30 }, ugwu: { visiwani: 20, bahari: 72, agba: 26, miji: 14, aarin: 90, irin: 95 },
    mashakiri: { visiwani: 76, bahari: 66, miji: 74, agba: 84, aarin: 135, irin: 118, baraka: 82, ugwu: 74 } },
  own: 0.05,                // ce qu'un pays fait pour lui-même et peut nous céder
  spare: 0.45,              // part au plus de son besoin d'huile ou de bœufs qu'un pays prend dans ce que le voisin peut vendre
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
// Durée (mois) et coût total (envoyé D, deux assistants Q, voyage, frais de représentation) selon la destination
// Engager des gens qualifiés à l'étranger (25 décembre 2026, demande de l'auteur) : un envoyé porte un mandat (combien, quel niveau, quelle paie, combien d'années) ; le pays accepte ou fait
// une contre-offre. per : un homme pour tant d'habitants, au plus cap ; relMin : en dessous, il refuse ; trip : le voyage d'un homme ; payMax : la paie la plus haute, en part de la nôtre
const STAFF = { per: { Q: 4000, T: 15000, D: 50000 }, cap: { Q: 60, T: 20, D: 8 }, relMin: 20, years: [1, 5], payMax: 3, weeks: 6, trip: { mashakiri: 560, bahari: 520, irin: 400, visiwani: 120, other: 80 }, answerDays: 90, warnDays: 120, lateWeeks: 8,
  names: { Q: ['ouvrier qualifié', 'ouvriers qualifiés'], T: ['technicien', 'techniciens'], D: ['diplômé', 'diplômés'] } };
const MISSIONS = {
  visiwani: { months: [1, 2], cost: [1500, 2500] },
  agba: { months: [1, 2], cost: [1500, 3000] },
  aarin: { months: [1, 2], cost: [1500, 3000] },
  miji: { months: [1, 2], cost: [1500, 3000] },
  baraka: { months: [2, 3], cost: [2000, 3500] },
  ugwu: { months: [2, 3], cost: [2000, 3500] },
  mashakiri: { months: [5, 7], cost: [7000, 10000] },
  bahari: { months: [4, 6], cost: [6000, 9000] },
  irin: { months: [4, 6], cost: [6000, 9000] },
  far: { months: [5, 7], cost: [8000, 10000] },
};
// Crédit bilatéral : ce que chaque pays peut prêter (montant au plus), à quel taux annuel, sur combien d'années.
// Garanties possibles : une part des droits de douane affectée au prêteur, ou un contrat d'exportation à prix réduit envers lui.
const LENDERS = {
  // Lot R4 : le plafond d'un prêt dépend de la capacité du prêteur (une petite part de son PIB, moins ce qu'il a déjà prêté à Rasi), de la taille
  // de Rasi (une part de son PIB, au moins minAmount) et d'un plafond nominal max. Le marché lointain garde son plafond fixe.
  bahari:   { max: 350000, minAmount: 30000, borrowerShareCap: 0.28, creditCapacityShare: 0.0017, rate: 0.05, years: [5, 10] },
  mashakiri: { max: 400000, minAmount: 40000, borrowerShareCap: 0.3, creditCapacityShare: 0.003, rate: 0.045, years: [3, 6] }, // pleine d'argent : moins cher que Bahari, mais court, et Bahari s'en souvient
  irin:     { max: 300000, minAmount: 30000, borrowerShareCap: 0.26, creditCapacityShare: 0.001648, rate: 0.055, years: [4, 8] },
  far:      { max: 30000, rate: 0.06, years: [3, 6] },
  visiwani: { max: 50000, minAmount: 15000, borrowerShareCap: 0.12, creditCapacityShare: 0.000259, rate: 0.07, years: [2, 5] },
  miji:     { max: 65000, minAmount: 18000, borrowerShareCap: 0.14, creditCapacityShare: 0.000106, rate: 0.08, years: [2, 4] },
  agba:     { max: 60000, minAmount: 15000, borrowerShareCap: 0.12, creditCapacityShare: 0.000037, rate: 0.09, years: [2, 3] },
  aarin:    { max: 45000, minAmount: 12000, borrowerShareCap: 0.10, creditCapacityShare: 0.000038, rate: 0.09, years: [2, 3] },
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
