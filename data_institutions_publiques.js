'use strict';
// Rasi – données de l'État : plafond des Travaux publics, pêche, secteurs du PIB, alertes, impôts, recommandations,
// licences, politique commerciale, santé, chefs d'entreprise, transport, fondation, ministères, dette, audit et objectifs annuels.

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
  historyWeeks: 8,       // relevé hebdomadaire du corps : semaines gardées (page Corps des ouvriers)
  recallDecay: 0.1,      // renvoyés encore rappelables : −10 % par semaine
};
// Lot R13a : le ministère de la Défense. Quatre corps ; un détachement tient un poste ; les besoins sont calculés chaque semaine
// (defenseNeeds, sim_defense.js), jamais saisis. Le plafond d'effectifs (Q, N) est autorisé par le Gouverneur.
const DEFENSE = {
  corps: {
    customs: { name: 'Douanes', of: 'des Douanes', unit: 'brigade', staff: { Q: 1, N: 4 }, ministry: 'finance' },
    fishing: { name: 'Gardes-pêche', of: 'des Gardes-pêche', unit: 'détachement', staff: { Q: 1, N: 4 }, ministry: 'agriculture', reach: 2,
      boat: { sawnWood: 2, tools: 2 }, boatUpkeepT: 0.05 }, // la chaloupe en bois : à la construction, puis 0,05 t de planches par mois
    forest: { name: 'Gardes forestiers', of: 'des Gardes forestiers', unit: 'poste', staff: { Q: 1, N: 2 }, ministry: 'agriculture', reach: 2 },
    gendarmes: { name: 'Gendarmerie', of: 'de la Gendarmerie', unit: 'brigade', staff: { Q: 1, N: 5 }, ministry: 'interior', reach: 2 }, // commandée par la Défense, aux ordres de l'Intérieur en temps de paix (25 décembre 2026)
    troops: { name: 'Armée de terre', of: 'de l’Armée de terre', unit: 'section', staff: { Q: 1, N: 6 }, ministry: 'defense' }, // sa taille : le noyau et la loi (ORDER.army, sim_ordre.js), jamais le plafond
  },
  quaysPerBrigade: 2,   // une brigade des Douanes pour deux quais (300 t par semaine), une au moins par port
  fisheriesPerGuard: 3, forestHaPerGuard: 1500, // un garde de plus par trois pêcheries ; un par 1 500 ha de forêt au-delà des deux premiers
  // Rangs de priorité, du premier servi au dernier ; le joueur change l'ordre (↑ ↓)
  ranks: {
    garrison: { name: 'Sections de la frontière', corps: 'troops' },
    reserve: { name: 'Compagnies de réserve', corps: 'troops' },
    customsArrival: { name: 'Douane du port d’arrivée', corps: 'customs' },
    customsBorder: { name: 'Douane des postes frontière', corps: 'customs' },
    customsPort: { name: 'Douane des autres ports et des plages', corps: 'customs' },
    gendarmes: { name: 'Brigades de gendarmerie', corps: 'gendarmes' },
    fishing: { name: 'Gardes-pêche', corps: 'fishing' },
    forest: { name: 'Gardes forestiers', corps: 'forest' },
  },
  raiseWeeks: 8,        // un besoin non couvert depuis 8 semaines : le ministère demande le relèvement du plafond au Gouverneur
  // Lot R13b : le détachement qui change de poste marche (temps de trajet à pied), le camp des détachements loin d'un lieu habitable,
  // le commandant de chaque corps
  campFoodTPerAgentWeek: 0.005, // vivres d'un agent en camp : comme les ouvriers d'un camp de chantier (CAMP.foodTPerWorkerWeek)
  campWaterTPerAgentWeek: 0.1,  // eau d'un agent en camp, quand la case n'a pas d'eau douce (CAMP.waterTPerWorkerWeek)
  commander: { yearsPerPoint: 5, maxCompetence: 5 }, // un point de compétence tous les 5 ans de commandement, au plus 5
  rejectWaitDays: 56, nameDays: 60, notesKeep: 12, // après un refus, 8 semaines ; un commandant non choisi en deux mois : le ministre le nomme ; notes annuelles gardées
};
// ---------- Ordre public et armée (25 décembre 2026, sim_ordre.js). Structure validée par l'auteur ; chiffres de départ, à caler en jouant ----------
const ORDER = {
  kinds: { vol: 0.5, rixe: 0.3, fraude: 0.12, contre: 0.08 }, // la part de chaque sorte parmi les faits du mois ; contrebande : sur la côte et à la frontière, le double là où aucun douanier ne passe
  names: { vol: 'Vol', rixe: 'Rixe', fraude: 'Fraude', contre: 'Contrebande', raid: 'Pillage', trouble: 'Trouble' },
  prio: { egal: 'Tout traiter pareil', vol: 'Les vols d’abord', rixe: 'Les rixes d’abord', fraude: 'La fraude d’abord', contre: 'La contrebande d’abord' },
  solve: { base: 0.12, reach: 0.45, prio: 1.35, other: 0.88, max: 0.85 }, // la chance de résoudre : un fond, la présence, la priorité
  gend: { minPop: 150, perAgent: 400, presence: 0.8 },     // une brigade pour les campagnes hors district ; un gendarme de plus par 400 habitants ; sa présence vaut 80 % d'un poste
  coast: { minPop: 80, reach: 2 },                         // une brigade des Douanes pour les plages habitées, loin des ports
  raid: { odds: 0.05, depth: 4, minPop: 20, take: [150, 600] },
  trouble: { from: 45, share: 0.08, perMan: 10, pay: 5, loot: 0.25 }, // colère moyenne à partir de laquelle la rue bouge ; un agent en tient dix
  army: {
    core: 180, corePer1000: 10, section: 30, company: 90,  // le noyau : 10 pour 1 000 habitants, 180 au plus (décision de l'auteur) : une section devant chaque pays, le reste en réserve
    per1000: { noyau: 0, dix: 10, vingt: 20, trente: 30 },
    draftPay: 0.5, draftMonths: 24, careerMonths: 72, fade: 0.08, griefPer1000: 0.2,
    worth: { career: 1, drafted: 0.6, mob: 0.4 }, rifle: { irin: 15, bahari: 18 },
    camp: 180,                                             // les places d'un camp de garnison (consigne de l'auteur, 21 novembre 2026)
    room: { camp: { food: 800, cart: 150000 }, post: { food: 45, cart: 10000 } }, // ce que gardent le dépôt d'un camp et le magasin d'un poste frontière
    wearYear: { clothes: 3, leather: 2 }, // tenues et kg de cuir par soldat et par an
    sacksYear: 4.5, drillYear: 200, pouch: 50, cartPrice: { irin: 18, bahari: 22 }, spoil: 0.01, rifleYears: 15, // par soldat et par an : 4,5 sacs, 200 cartouches d'exercice (chaînes, 16 décembre) ; giberne : 50 cartouches ; prix du millier
    stores: [[1866, 1, 50], [1871, 2, 100], [1877, 3, 200], [1881, 4, 200], [9999, 6, 300]], // ce que la tutelle attend : jusqu'à l'année, mois de vivres, cartouches par homme
    lead: 8, call: [0.02, 0.04], mobAnger: 4,              // un soldat de métier encadre huit mobilisés ; les classes d'âge appelées, en part des habitants
  },
  armies: { visiwani: 1, miji: 6, aarin: 8, irin: 10, bahari: 10, agba: 15, baraka: 8, ugwu: 7, mashakiri: 6 }, // soldats pour 1 000 habitants chez les voisins
};
// Les trois pays de la frontière nord (rangée y = 0), décidé le 28 novembre : Agba l'ouest (A1 à E1), Aarin le milieu (F1 à M1, le col J–K),
// Miji de la case du fleuve à l'est (N1 à T1). Un poste frontière fait face au pays de sa case ; un seul poste par pays.
const BORDER_COUNTRIES = {
  agba:  { name: 'Agba',  fromX: 0,  toX: 4 },
  aarin: { name: 'Aarin', fromX: 5,  toX: 12 },
  miji:  { name: 'Miji',  fromX: 13, toX: 19 },
};
const borderCountryOf = c => Object.keys(BORDER_COUNTRIES).find(k => c.x >= BORDER_COUNTRIES[k].fromX && c.x <= BORDER_COUNTRIES[k].toX);
// Pêche (choix fondateurs revus, lot 3) : quotas tenus par des gardes-pêche, repos biologique ; bancs de poisson à l'Agriculture
const FISHING = {
  recoveryShare: 0.5,       // quotas : sous la moitié du banc, la prise permise est la moitié de ce qu'il se refait (il remonte)
  restMonth: 9,             // repos biologique : la pêche est fermée en octobre (0 = janvier)
  collapsedBelow: 0.25,     // banc effondré : sous le quart de son équilibre (les filets rapportent moitié moins)
  overfishedBelow: 0.5,     // banc surpêché : sous la moitié de son équilibre…
  overCatch: 1.05,          // … ou une prise du mois au-delà de 105 % de la prise soutenable (alerte « À surveiller »)
  statusNames: { collapsed: 'effondré', overfished: 'surpêché', healthy: 'sain' },
};

// Secteur de chaque type de site (vues du PIB) : primaire (terre, mer, mines), secondaire (transformation), tertiaire (services)
const SITE_SECTOR = { logging: 'primary', quarry: 'primary', farm: 'primary', ranch: 'primary', fishery: 'primary', palm: 'primary', ironMine: 'primary', coalMine: 'primary', clayPit: 'primary', saltworks: 'primary', cottonField: 'primary',
  charcoal: 'secondary', sawpit: 'secondary', bloomery: 'secondary', toolworks: 'secondary', cartwright: 'secondary', brickworks: 'secondary', limeKiln: 'secondary', cementWorks: 'secondary', soapworks: 'secondary', slaughterhouse: 'secondary', dairyWorks: 'secondary', curing: 'secondary', oilMill: 'secondary',
  weaving: 'secondary', tailor: 'secondary', fineTailor: 'secondary', tannery: 'secondary', pottery: 'secondary', furnitureWorks: 'secondary', applianceWorks: 'secondary' };
const SECTOR_NAMES = { primary: 'Primaire', secondary: 'Secondaire', tertiary: 'Tertiaire', taxes: 'Impôts sur les produits' };
// PIB par type de produit (Finances, PIB et ratios, vue par défaut) : une ligne par type, qui se déplie sur les produits qui le forment.
// sites : les types de sites (publics et privés) dont la valeur ajoutée va à ce type, un produit par bien fabriqué.
// Les autres types reçoivent les valeurs ajoutées hors des sites (chantiers, services, commerce, logement, impôts).
const GDP_PRODUCT_TYPES = {
  food:         { name: 'Vivres et pêche', sites: ['farm', 'fishery', 'ranch', 'slaughterhouse', 'dairyWorks', 'saltworks', 'curing'] },
  wood:         { name: 'Bois et charbon de bois', sites: ['logging', 'sawpit', 'charcoal'] },
  materials:    { name: 'Matériaux de construction', sites: ['quarry', 'clayPit', 'brickworks', 'limeKiln', 'cementWorks'] },
  metal:        { name: 'Fer et outils', sites: ['ironMine', 'bloomery', 'toolworks'] },
  coal:         { name: 'Charbon minéral', sites: ['coalMine'] },
  oil:          { name: 'Huile de palme et savon', sites: ['palm', 'oilMill', 'soapworks'] },
  textile:      { name: 'Tissu, habits et cuir', sites: ['cottonField', 'weaving', 'tailor', 'fineTailor', 'tannery'] },
  household:    { name: 'Poterie, meubles et appareils', sites: ['pottery', 'furnitureWorks', 'applianceWorks'] },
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
// Politique commerciale par famille de produits (Commerce) : régime d'importation, droit de douane propre (vide = taux général),
// plafond en valeur par mois (au prix mondial), stock de sécurité au port d'arrivée en semaines de consommation du pays
const TRADE_FAMILIES = {
  // La terre et la table, étage par étage (25 décembre 2026) : on peut protéger l'éleveur sans taxer le pain
  food:      { name: 'Produits agricoles alimentaires', goods: ['food'] },
  livestock: { name: 'Produits de l’élevage', goods: ['cattle', 'milk', 'hides'] },
  crops:     { name: 'Produits agricoles pour l’industrie', goods: ['cotton', 'palmFruit'] },
  foodMid:   { name: 'Aliments intermédiaires', goods: ['palmOil', 'salt'] },
  foodEnd:   { name: 'Aliments finis', goods: ['meat', 'fish', 'saltFish', 'dairy'] },
  wood:      { name: 'Bois et charbon', goods: ['rawWood', 'sawnWood', 'charcoal', 'coal'] },
  materials: { name: 'Matériaux de construction', goods: ['limestone', 'lime', 'cement', 'bricks', 'clay'] },
  metal:     { name: 'Fer et outils', goods: ['iron', 'tools', 'ironOre'] },
  consumer:  { name: 'Tissu, habits et cuir', goods: ['cloth', 'clothes', 'fineClothes', 'leather'] },
  household: { name: 'Savon, meubles et appareils', goods: ['soap', 'furniture', 'appliances', 'pottery'] },
};
const TRADE_POLICY = {
  regimes: { open: 'Ouvert', capped: 'Plafonné', closed: 'Fermé' },
  derogCap: 2000, // la limite proposée, par mois, à un importateur qui demande sa dérogation
  maxSafetyWeeks: 26,
};
// Zone du quai : entrepôts et abris en planches, entretenus par le Commerce (t par mois selon le niveau du port)
const QUAY_SHEDS = { perQuay: 2.5, shortQuay: 0.85 }; // planches par mois et par quai (abris et magasins) ; sans eux le quai tourne à 85 %
// Démolir un bâtiment (entrepôt, quai sauvage ou port hors port principal, site public) : une équipe locale payée par le Trésor,
// tout de suite. Le stock reste sur place, sans entrepôt : la logistique le reprend quand on en a besoin ailleurs.
const DEMOLITION = { cost: 300 };
// Directions des ministères (mise à jour qualité de vie) : chacune gère des types de sites, avec leurs projets,
// leur recherche et leurs statistiques ; un directeur à sa tête
const DIRECTIONS = {
  industry: [
    { id: 'light', name: 'Industrie légère', sites: ['sawpit', 'soapworks'] },
    { id: 'building', name: 'Matériaux', sites: ['brickworks', 'limeKiln', 'cementWorks'] },
    { id: 'heavy', name: 'Industrie lourde', sites: ['charcoal', 'bloomery', 'toolworks', 'cartwright'] },
    { id: 'textile', name: 'Textile et cuir', sites: ['weaving', 'tailor', 'fineTailor', 'tannery'] },
    { id: 'home', name: 'Maison et mobilier', sites: ['pottery', 'furnitureWorks', 'applianceWorks'] },
    { id: 'food', name: 'Transformation alimentaire', sites: ['slaughterhouse', 'dairyWorks', 'saltworks', 'curing', 'oilMill'] },
  ],
  mines: [
    { id: 'quarries', name: 'Mines et carrières', sites: ['quarry', 'clayPit', 'ironMine', 'coalMine'] }, // une seule direction (23 décembre 2026)
  ],
  agriculture: [
    { id: 'agroforestry', name: 'Agroforesterie', sites: ['logging', 'palm', 'cottonField'] },
    { id: 'farms', name: 'Agriculture vivrière', sites: ['farm'] },
    { id: 'livestock', name: 'Élevage', sites: ['ranch'] },
    { id: 'fisheries', name: 'Pêcheries', sites: ['fishery'] },
  ],
  interior: [
    { id: 'territory', name: 'Administration territoriale' },
    { id: 'immigration', name: 'Immigration' },
    { id: 'police', name: 'Police' },
  ],
};

// ---------- Santé (phase 6) ----------
// Couverture des dispensaires comme celle des bureaux : pleine à 5 km, nulle au-delà de 10 km.
// Famine : sous 60 % de couverture alimentaire (lot R8 ; 80 % avant), productivité, mortalité, départs et mécontentement (déjà compté par la faim).
// Fièvres dans les camps et les hameaux : risque mensuel réduit par les dispensaires et par le savon.
const HEALTH = {
  fullKm: 5, zeroKm: 10,
  famineBelow: 0.6,           // seuil de couverture alimentaire (lot R8 : 60 %, pour tout le jeu ; 80 % reste une donnée affichée, pas une famine)
  famineProductivity: 0.5,    // productivité au pire de la famine (couverture nulle)
  famineFoodShield: 0.6,      // fermes vivrières et pêcheries (leurs ouvriers mangent sur place) : 60 % de ce que la famine retire aux autres leur est épargné
  famineDeathMonth: 0.02,     // part de la population qui meurt par mois au pire
  famineLeaveMonth: 0.04,     // part des contractuels et migrants qui repartent par mois au pire
  feverRiskMonth: 0.06,       // risque mensuel d'épidémie dans un camp sans soins ni savon (le paludisme est à part : MED)
  healthCut: 0.4,             // un dispensaire à portée réduit le risque d'épidémie de 40 %
  soapCut: 0.5,               // du savon pour tous le réduit de 50 %
  feverProductivity: 0.7,     // productivité pendant une fièvre
  town: { from: 1000, risk: 0.01, per1000: 0.003, max: 0.04, deaths: 0.01 }, // bourgs et capitale, dès 1 000 habitants sur la case : 1 % de risque d'épidémie par mois, plus 0,3 % par millier d'habitants, 4 % au plus ; 1 % de morts
  feverWeeks: 6,
  feverDeaths: 0.02,          // part des habitants du lieu emportée par une fièvre
  soapKgPerPersonMonth: 0.15, // savon voulu par habitant et par mois
  dispensarySoapKgMonth: 20,  // savon d'un dispensaire par mois (sans lui, ses soins comptent à moitié)
};
// ---------- La santé, à partir des malades (24 décembre 2026, décision de l'auteur ; sim_sante.js). Valeurs de départ, à caler en jouant ----------
// En milieu tropical, le paludisme est la première cause : présent toute l'année, il monte avec les pluies. Taux par habitant ; deaths par an, cases par mois.
const MED = {
  // Le paludisme selon le lieu : morts par an sans soins, accès par mois (adultes nés ici, enfants de moins de cinq ans)
  malaria: { very: { name: 'très fort', death: 0.013, adult: 0.11, kid: 0.30 }, high: { name: 'fort', death: 0.010, adult: 0.08, kid: 0.22 }, mid: { name: 'moyen', death: 0.005, adult: 0.045, kid: 0.12 }, low: { name: 'faible', death: 0.0015, adult: 0.015, kid: 0.04 } },
  season: [0.5, 0.5, 0.7, 1.2, 1.6, 1.8, 1.5, 0.8, 1.0, 1.2, 0.8, 0.4], // de janvier à décembre, moyenne 1 : grandes pluies d'avril à juillet, petites de septembre à novembre
  kidAge: 5, kidShare: 0.8,        // moins de cinq ans : quatre morts du paludisme sur cinq
  fresh: 2, freshMonths: 24,       // un nouveau venu est touché deux fois plus, pendant deux ans
  days: { malaria: 9, water: 6, accident: 25 }, // jours de travail perdus sans soins
  drainCut: 0.25,                  // une ville dont les eaux sont évacuées
  water: { town: { cases: 0.05, death: 0.005 }, land: { cases: 0.02, death: 0.002 }, pipe: 0.6, sewer: 0.5, soap: 0.4 }, // maladies de l'eau ; ce que l'eau propre, l'évacuation et le savon évitent
  birth: 0.14,                     // enfants perdus à la naissance ou dans les premières semaines, sans soins
  accident: { year: { ironMine: 0.10, coalMine: 0.12, quarry: 0.08, clayPit: 0.05, logging: 0.07, fishery: 0.05, sawpit: 0.05, bloomery: 0.06, toolworks: 0.05, brickworks: 0.04, limeKiln: 0.05, cementWorks: 0.06 }, other: 0.02, works: 0.07, death: 0.08, watch: 0.4 }, // blessés par ouvrier et par an ; morts parmi eux ; ce que l'inspection du travail évite
  // Ce que chaque soin évite de morts, à pleine portée : dispensaire (disp), puis le service de l'hôpital
  cut: { malaria: { disp: 0.45, med: 0.25 }, water: { disp: 0.4, med: 0.2 }, birth: { disp: 0.15, mat: 0.5 }, accident: { disp: 0.1, chir: 0.6 }, epidemic: { cont: 0.6 } },
  healed: 0.5,                     // jours de travail rendus par un soin
  noQuinine: 0.35,                 // sans quinine, ce qui reste du soin contre le paludisme
  quinine: { price: 40, dose: 0.008, guard: 0.015, months: 6, low: 4, weeks: 8, from: 'bahari', guardCut: 0.25 }, // par kg ; kg par malade soigné ; kg par personne protégée et par mois ; mois visés et seuil de commande ; semaines de mer ; accès évités chez les protégés
  ward: { capacity: 10000, fullKm: 10, zeroKm: 30, portKm: 10, quarantine: 0.4 }, // un service d'hôpital ; à portée d'un port, les contagieux tiennent la quarantaine
  fee: 1, noFee: 0.75, boss: { from: 20, month: 2, others: 0.85 }, // une visite ; familles qui viennent quand il faut payer ; employeurs de 20 ouvriers et plus, par ouvrier et par mois, et ce que les autres familles y perdent
};
const WARDS = {
  med:  { name: 'Médecine', of: 'de médecine', what: 'paludisme et maladies de l’eau' },
  mat:  { name: 'Maternité', of: 'de maternité', what: 'naissances' },
  chir: { name: 'Chirurgie', of: 'de chirurgie', what: 'accidents' },
  cont: { name: 'Contagieux', of: 'des contagieux', what: 'épidémies, et la quarantaine si le port est à moins de 10 km' },
};
const WARD_CREW = { T: 1, Q: 1, N: 2 }; // un T vient toujours avec son Q et ses deux N (auteur)
// Ce que la médecine apprend : une année à partir de laquelle on le sait dans le monde, un service qui l'apprend aux autres, un prix payé à l'étranger (matériel et formation)
const MED_STEPS = {
  vaccine:    { name: 'Vaccin contre la variole', from: 1862, cost: 9000, months: 12, ward: 'med', text: 'Une épidémie sur trois n’arrive plus.' },
  antisepsis: { name: 'Mains et instruments lavés au phénol', from: 1870, cost: 6000, months: 9, ward: 'chir', text: 'La chirurgie et la maternité sauvent un quart de malades en plus.' },
  parasite:   { name: 'Le paludisme au microscope', from: 1882, cost: 8000, months: 12, ward: 'med', text: 'La quinine va aux vrais malades : il en faut un tiers de moins.' },
  mosquito:   { name: 'Moustiquaires et mares asséchées', from: 1899, cost: 15000, months: 18, ward: 'med', text: 'On sait enfin que le moustique porte le mal : un accès sur trois n’a plus lieu.' },
};
// ---------- Chefs d'entreprise (phase 6) : des données, sans comportement politique pour l'instant ----------
const LEADERS = {
  competenceEffect: 0.04,     // chaque point de compétence au-dessus (au-dessous) de 3 : +4 % (−4 %) de production
  names: {
    Adjedji: { first: ['Ayodé', 'Folami', 'Kemi', 'Tundé', 'Awa', 'Binta', 'Aliou', 'Ifé', 'Oumi', 'Sipho', 'Nandi', 'Amadou', 'Lindiwe', 'Oyé', 'Bisi', 'Yétundé', 'Sadé', 'Kunlé', 'Dayo', 'Rémi', 'Fatou', 'Coumba', 'Ndèye', 'Ousmane', 'Mariama', 'Demba', 'Samba', 'Penda', 'Thabo', 'Zanele', 'Themba', 'Nomsa', 'Andilé', 'Bongani'], last: ['Adéola', 'Bamidé', 'Ndiayé', 'Sowané', 'Kaïré', 'Balo', 'Oyéla', 'Sékou', 'Ayéni', 'Mthembé', 'Dialo', 'Omolé', 'Akindé', 'Adéwalé', 'Olaniyi', 'Oguntola', 'Fagbémi', 'Ajibadé', 'Olatundé', 'Ladipo', 'Akanbi', 'Oyéwolé', 'Fayé', 'Thiamé', 'Guèyé', 'Mbodjé', 'Sarré', 'Ndoyé', 'Kébé', 'Badiané', 'Sallé', 'Barryé', 'Kané', 'Diko', 'Boiro', 'Souaré', 'Bandia', 'Dlamini', 'Nkosana', 'Zulané', 'Mabuza', 'Khumalo', 'Ndlovu', 'Sibiya', 'Mokoéna', 'Nxumalo', 'Vilakazi'] },
    Wavisiwani: { first: ['Juma', 'Bakari', 'Amina', 'Rehema', 'Hamisi', 'Mwanaisha', 'Salma', 'Omari', 'Zuhura', 'Faraji', 'Rashidi', 'Khadija', 'Athumani', 'Saida', 'Mwinyi', 'Tatu', 'Ramadhani', 'Asha', 'Seif', 'Zainabu'], last: ['Mbaraka', 'Salim', 'Kombo', 'Shamte', 'Mzee', 'Hamadi', 'Bwana', 'Makame', 'Khamis', 'Mwinyi', 'Kassim', 'Haji', 'Vuai', 'Ngwali', 'Shehe', 'Mkubwa', 'Ameir', 'Juma', 'Mshindo', 'Pandu', 'Simai', 'Faki', 'Machano', 'Ussi', 'Bakar'] },
    Wakulima: { first: ['Wanjiru', 'Otieno', 'Achieng', 'Mwangi', 'Njeri', 'Kiprono', 'Atieno', 'Kamande', 'Wairimu', 'Ochieng', 'Wambui', 'Muthoni', 'Kipchoge', 'Jepkosgei', 'Akinyi', 'Onyango', 'Nafula', 'Simiyu', 'Kioko', 'Mumbua'], last: ['Kamau', 'Odhiambo', 'Wekesa', 'Mutua', 'Njoroge', 'Chepkoech', 'Barasa', 'Owino', 'Karanja', 'Kariuki', 'Gitau', 'Macharia', 'Ndungu', 'Omondi', 'Okoth', 'Ouma', 'Wafula', 'Masinde', 'Kiplagat', 'Rotich', 'Cheruiyot', 'Musyoka', 'Kilonzo', 'Nzioka', 'Mwende'] },
  },
};
// ---------- Société nationale de transport (phase 6) ----------
// Les charrettes passent à une entreprise publique : trésorerie propre, charroi facturé à qui le demande (État, Société de
// distribution, entreprises publiques, privé), salaires des charretiers à sa charge, achats de charrettes comme investissements.
const NATIONAL_TRANSPORT = {
  name: 'Société des charrettes de Rasi',
  capitalMonths: 3,           // capital de départ : trois mois de salaires des charretiers, versés par le Trésor
  buyAfterWeeks: 3,           // elle n'achète que pour ce qui attend depuis trois semaines de suite, jamais pour une pointe
  reachDays: 6,               // une charrette libre vient chercher jusqu'à six jours de route de son entrepôt
  clearWeeks: 2,              // elle compte les charrettes qu'il faut pour écouler en 2 semaines ce qui attend (R2f), et commande le manque d'un coup
  keepMonths: 1,              // elle garde un mois de salaires avant d'investir
};

// Prospection (phase 2) : deux étapes.
// Reconnaissance : une zone de 3 × 3 cases, 1 T et 4 N, environ un mois : des indices par case (faible, moyen, fort), sans certitude.
// Étude détaillée : une case, 1 D (géologue), 1 T et 4 N, 2 à 3 mois : gisement confirmé (type et taille) ou absence,
// avec une petite probabilité de passer à côté. Coûts payés à l'équipe (dans le pays) au lancement.
// Prospection en campagnes (patch 2, lot 3) : l'Économie a une équipe permanente, réglée en nombre d'équipes
const SURVEY = {
  team: { T: 1, N: 4 },      // une équipe : 1 technicien et 4 ouvriers
  casePrice: 2500,           // une case cartographiée, tout compris (auteur, 23 décembre 2026) ; autant de missions que le pays a d'équipes libres
  missionWeeksPerCell: 4.35, // un mois par case (réglage de l'auteur, 23 décembre 2026) ; les programmes de prospection des agences gardent reconWeeksPerCell
  missionStudies: 3,         // elle étudie au plus trois indices moyens ou forts
  easy: ['limestone', 'clay'], // le calcaire et l'argile se voient dès que la mission passe
  reconWeeksPerCell: 0.5,    // une équipe reconnaît une case en une demi-semaine (une zone de 3 × 3 en un mois environ)
  reconCostPerCell: 60,      // frais de terrain par case reconnue (guides, porteurs, vivres, échantillons) ; 25 avant le 23 décembre 2026
  study: { cost: [1500, 2500], weeks: [9, 13], miss: 0.1 }, // étude détaillée : une équipe pendant 2 à 3 mois, frais de forage et de laboratoire
  sizeHintAccuracy: 0.7,     // la taille probable annoncée par la reconnaissance est juste 7 fois sur 10
  // Indice selon qu'il y a un gisement ou non : probabilités de fort, moyen, faible (le reste : rien)
  hintIfDeposit: { strong: 0.55, medium: 0.3, weak: 0.1 },
  hintIfNone: { strong: 0.02, medium: 0.08, weak: 0.2 },
};
// Le personnel d'un ministère (règle de l'auteur, 23 décembre 2026) : un D ministre, un T directeur, et par page un Q et deux N
const CREW = {
  page: { Q: 1, N: 2 },
  // Les bureaux d'un ministère : un Q et deux N chacun. Un nombre fixe : découper une page à l'écran n'embauche personne (24 décembre 2026)
  desks: { finance: 13, economy: 20, commerce: 10, transport: 4, industry: 5, mines: 3, holdings: 10, works: 7, interior: 11, foreign: 9, agriculture: 6, research: 9, justice: 3, school: 3, health: 2, defense: 5 },
  perYear: 2,       // équipes de plus demandées chaque octobre, au plus
  months: 6,        // rien de plus tant que le Trésor n'a pas six mois devant lui
  lateWeeks: 8,     // sans aucune équipe, une note de prospective s'écrit huit semaines plus tard ; toutes les pages tenues, aussitôt
};
// Taille d'un gisement : niveau maximal du site qui l'exploite
// (23 décembre 2026, ordres de grandeur de la refonte) : une réserve en tonnes qui s'épuise, et un nombre de niveaux ouverts en même temps, tous exploitants réunis
const DEPOSIT_SIZES = { small: { name: 'petit', levels: 20, tons: 0.5e6 }, medium: { name: 'moyen', levels: 60, tons: 5e6 }, large: { name: 'grand', levels: 200, tons: 20e6 } };
const MINE_ORE = { quarry: 'limestone', clayPit: 'clay', ironMine: 'iron', coalMine: 'coal' }; // la mine, et ce qu'elle creuse
const DEPOSIT_RICH = { iron: 1, sulfur: 1, coal: 2, limestone: 10, clay: 10 }; // la réserve, selon ce qu'on y trouve
// Une concession porte sur un nombre de niveaux d'un gisement
const GRANT = { years: 20, royalty: 0.1, ask: [5, 40], offerDays: 365, startDays: 900, warnDays: 365, more: 365, rights: { mine: 5, other: 3 }, middle: [0.25, 0.51] }; // niveaux demandés ; offre sans preneur ; délai pour ouvrir ; avis avant la fin ; une année de plus faute de réponse
// Terrains où chaque gisement est géologiquement possible (les fausses pistes aussi)
const DEPOSIT_TERRAINS = { limestone: ['ridge'], clay: ['plain', 'river', 'lagoon'], iron: ['mountain', 'pass'], coal: ['plateau'], sulfur: ['mountain', 'pass'] };

// Sièges des ministères : Finances et Intérieur existent dès 1860, en grands ministères fusionnés. Un ministère sans siège est
// un portefeuille de son hôte (hosts), avec toutes ses pages ; l'hôte est débordé : chaque portefeuille en plus fait baisser
// l'efficacité de tous les siens (overloadPerPortfolio). Bâtir un siège détache le portefeuille et allège l'hôte.
// Les Relations extérieures sont au Gouverneur (une mission de prospection à la fois, effet 50 %).
const MINISTRY_HQ = {
  limitedEfficiency: 0.5,      // portefeuille tenu par le Gouverneur
  overloadPerPortfolio: 0.1,   // efficacité d'un ministère = 1 / (1 + 0,1 × portefeuilles en plus)
  interimCorps: { N: 16, Q: 3 }, // personnel de chantier engageable tant que les Travaux publics n'ont pas leur siège
  // v3 : le Gouverneur, les Finances et l'Intérieur ont aussi leur bâtiment (sans lui, ils travaillent dans des bureaux de fortune)
  essential: { governor: 'hqGovernor', finance: 'hqFinance', interior: 'hqInterior', works: 'hqWorks', commerce: 'hqCommerce', transport: 'hqTransport', economy: 'hqEconomy', holdings: 'hqHoldings', industry: 'hqIndustry', mines: 'hqMines', agriculture: 'hqAgriculture', health: 'hqHealth', defense: 'hqDefense', justice: 'hqJustice', school: 'hqSchool' }, // chaque ministère a son bâtiment : une école, un tribunal ou un dispensaire n'en tiennent plus lieu (25 décembre 2026)
  light: ['justice', 'school'], // un portefeuille qui ne charge pas son hôte
  // Hôte de chaque ministère sans siège ; si l'hôte n'existe pas lui-même, on remonte au sien (Recherche → Économie → Finances).
  // Quatre grands ministères : Finances (flux de l'État et d'argent), Économie (flux réels : Industrie, Mines, Veille économique, Recherche,
  // Agriculture), Commerce (flux avec l'extérieur : Transports), Intérieur (territoire : Santé, Défense) ; les Relations extérieures au Gouverneur
  hosts: { works: 'finance', commerce: 'finance', transport: 'commerce', holdings: 'economy', economy: 'finance', industry: 'economy', mines: 'economy', agriculture: 'economy', research: 'economy', health: 'interior', defense: 'interior', justice: 'interior', school: 'interior', foreign: 'governor' },
  peripheral: { foreign: 'hqForeign', research: 'hqResearch' },
};
// ---------- Justice (22 décembre 2026) : tribunal, affaires, crimes et prison (sim_justice.js). Valeurs de départ, à caler en jouant ----------
const JUSTICE = {
  fullKm: 10, zeroKm: 25,       // portée d'un tribunal
  casesMonth: 20,               // affaires jugées par mois et par tribunal de district, équipe complète (environ 5 000 habitants)
  peace: { cases: 8, fullKm: 5, zeroKm: 10, minPop: 30, civil: 0.8, crime: 0.7 }, // justice de paix : litiges et petits délits seulement (parts des affaires qu'elle peut juger) ; le reste monte au tribunal
  prefectMonth: 8,              // sans tribunal, le préfet tranche ce qu'il peut, à portée de la préfecture
  civilPer1000: 3.2,            // litiges portés par mois pour 1 000 habitants servis
  crimePer1000: 1,              // crimes par mois pour 1 000 habitants, avant ce qui les fait monter ou baisser
  crime: { unemployment: 4, hunger: 3, precarious: 1.5, policeCut: 0.5 }, // chômage, faim et abris précaires les multiplient ; un poste de police les réduit de moitié
  fairMonths: 3, lostMonths: 12, maxMonths: 24, // délai : plein effet jusqu'à 3 mois, plus aucun à 12
  trust: { gouverneur: 0.7, nommes: 0.9, vie: 1 }, scandal: 0.2, scandalDays: 365, // ce que vaut un jugement selon qui juge ; une affaire où l'on a pesé sur le juge
  tour: { reach: 0.6, capacity: 0.75, cases: 1.25 }, // juges itinérants et justice gratuite
  deter: { chatiments: 0.35, prison: 0.4, reparation: 0.25 }, // part des crimes évités là où l'on juge vite
  detention: { libre: 24, mois: 1, jours: 0.1 }, // garde avant jugement, en mois
  convicted: 0.6, sentenceMonths: 6, prisonPlaces: 60, arrestPlaces: 30, cells: 5, // coupables parmi les jugés ; durée moyenne ; cellules par poste de police
  fine: { reparation: 15, prison: 10 }, // amende moyenne, au Trésor (sous la prison : ceux qui n'y trouvent pas de place)
  grief: { share: 20, enough: 0.8, crime: 4, crimeFrom: 1.5, crowd: 4 }, // mécontentement : habitants mal jugés, crimes, cellules pleines
  confidence: { min: 0.6, max: 1.15, ref: 0.64 }, // ce que l'investisseur privé retient d'un projet
  trialEvery: 120, hearingDays: 60, settle: 0.6, half: 0.5, // procès contre l'État
  leak: 0.4, lean: 0.4, litigeEvery: 150, litigeDays: 60,
};
// Inspection générale (22 décembre 2026) : un bureau à la préfecture, sous la Justice, qui visite les ministères (corruption).
// Inspection du travail : un bureau par district, à sa capitale, qui visite les employeurs (loi sur le travail).
// L'école, partie 1 (22 décembre 2026, sim_ecole.js), sans le niveau A. Classes de 20 par âge, un professeur par classe, un directeur par école
// (décision de l'auteur) ; à l'établissement spécialisé, 8 professeurs D et un directeur D, pour 20 entrées par an (décision de l'auteur). Les autres valeurs sont de départ, à caler en jouant
const SCHOOL = {
  size: 20, minClass: 3, minPop: 60,     // élèves par classe ; une classe du primaire n'ouvre pas pour moins ; habitants d'une case pour y bâtir une école
  primary: { from: 7, to: 12, lastEntry: 9, prof: 'Q', head: 'T', gear: 20, fullKm: 5, zeroKm: 10 }, // âges ; on n'entre plus après 9 ans ; matériel par classe et par mois ; distance à pied
  lycee: { from: 13, to: 16, prof: 'T', head: 'T', gear: 20 },
  tech: { years: 3, prof: 'D', head: 'D', profs: 8, gear: 60, fromPosts: 0.2 }, // il n'embauche que des D sans poste, et prend des élèves à proportion de ses professeurs ; au-delà des Q sans poste, au plus un Q sur cinq quitte le sien dans l'année, et seulement s'il manque des T
  level: null,                           // école → ses réglages (ci-dessous)
  will: { max: 0.95, aucune: 0.5, garcons: 0.72, tous: 0.95, fees: 0.6, noWork: 1.1 }, // familles qui envoient leurs enfants, selon l'obligation ; × 0,6 si elles paient ; × 1,1 si le travail des enfants est interdit
  fee: 4,                                // par élève et par mois, quand les familles paient
  toLycee: { lire: 0.3, metier: 0.6, longues: 0.45 }, // part de ceux qui finissent le primaire et vont au lycée, selon le programme
  pass: { lire: 0.7, metier: 0.7, longues: 0.9 },     // part des élèves de l'établissement spécialisé qui sortent T
  wanted: 20,                            // départs voulus par an vers l'établissement spécialisé
  // fee : études par mois, payées d'avance une année à la fois ; trip : le voyage, pour un sens ; relGo, relBack : la relation gagnée au départ, puis au retour d'un diplômé (auteur, 23 décembre 2026)
  abroad: { countries: ['bahari', 'irin', 'miji'], fee: { bahari: 300, irin: 200, miji: 120 }, trip: { bahari: 400, irin: 300, miji: 100 }, relGo: 2, relBack: 3, years: 4, perYear: 3, relMin: 40, cold: 35, stay: 0.05, stayCold: 0.5 }, // un T part et revient D ; il peut rester ; trois départs par an au plus (auteur, 23 décembre 2026)
  // La coopération (auteur, 23 décembre 2026) : un pays envoie ses professeurs pour trois ans. pay : × le salaire ; relMin pour signer, relLeave en dessous de quoi
  // ils repartent ; share : part de ce qu'on demande ; weeks : attente après la signature. Les autres valeurs sont de départ, à caler en jouant
  coop: { years: 3, warnDays: 180, lateWeeks: 8, answerDays: 60, favorFirst: 180, favorEvery: 365, dutyYears: 3, dutyCut: 0.5, levels: 10, trust: -8, relEnd: 2, relRefuse: -5, recall: 0.1,
    pay: { none: { name: 'Rasi ne paie rien', k: 0, relMin: 60, relLeave: 45, share: 0.5, weeks: 16 }, normal: { name: 'Le salaire normal', k: 1, relMin: 40, relLeave: 30, share: 1, weeks: 8 }, over: { name: 'Une fois et demie le salaire', k: 1.5, relMin: 30, relLeave: 20, share: 1, weeks: 0 } } },
  grant: 0.6,                            // bourse pendant les études : 60 % du salaire du palier visé (auteur, 23 décembre 2026) : Q au lycée, T à l'établissement spécialisé, D à l'étranger
  crimeCut: 0.2,                         // crimes en moins si tous les enfants sont à l'école
  askKids: 80, askFrom: 1862,            // la première demande d'école
};
// L'Institut des statistiques (23 décembre 2026, sim_institut.js), à part du ministère de l'Économie : quatre directions, un chef technicien (T),
// deux calculateurs (Q) par direction et un enquêteur (Q) par tranche de 2 000 habitants (effectif validé par l'auteur)
const INSTITUTE = {
  directions: ['PIB', 'Emploi', 'Production et prix', 'Ménages'], chief: 1, perDirection: 2, popPerAgent: 2000,
  full: 0.9,        // au-delà de 90 % des Q en poste et payés, avec le chef : un relevé par mois ; sinon un par trimestre
  lossMonths: 3,    // un bien vendu à perte depuis trois mois : une pièce au parapheur
  lossShare: 0.03,  // la perte compte au-delà de 3 % du prix
};
// L'accès au marché : un indice de 0 à 100, les places par habitant et la distance (demande de l'auteur ; seuils de départ)
const ACCESS = { places: 12, nearKm: 5, farKm: 25 }; // 12 places pour mille habitants ; entier à 5 km (une heure à pied), nul à 25 km (la journée)
SCHOOL.level = { primarySchool: SCHOOL.primary, lycee: SCHOOL.lycee, techSchool: SCHOOL.tech };
// Maisons de commerce étrangères (22 décembre 2026, sim_maisons.js). Valeurs de départ, à caler en jouant
const HOUSES = {
  countries: ['visiwani', 'bahari', 'irin', 'aarin', 'miji-nord', 'agba', 'miji-centre', 'miji-sud', 'baraka', 'ugwu', 'mashakiri'], // une maison par pays, une par principauté miji (24 décembre 2026)
  via: { irin: 'miji', aarin: 'agba' },  // un pays sans côte passe par le port de son voisin
  tutor: 'bahari',                       // préside la tutelle : sa maison ne porte pas de question discrète
  from: 1867, max: 11, interest: 2, relMin: 50, relClose: 35, // première année ; maisons au plus ; relation pour venir, et pour rester
  openDays: 56, capital: 15000, keep: 25000, reserve: 1500, // ouverture ; capital apporté ; caisse gardée, le reste repart ; fonds pour ses frais
  rent: 300, staff: { N: 2, Q: 1 },      // loyer du terrain par mois ; ses commis
  margin: 0.10, minMargin: 0.03,         // marge sur ce qu'elle vend et sur ce qu'elle exporte ; au moins, pour passer sous le prix de la Société
  dominant: 0.5, step: 0.02, dryCeiling: 1.25, // au-delà de la moitié d'un marché, +2 % par semaine jusqu'au prix de la Société ; si elle est à sec, un quart au-dessus
  slowWeeks: 6, clear: 0.7, lossMax: 2,  // un stock invendu depuis 6 semaines se solde, 2 % de moins par semaine ; elle part quand son pays y a mis deux fois son capital
  share: 0.7, minOrder: 300, perOrder: 0.4, // une commande n'engage pas plus de 40 % de sa caisse ; part de ce qu'elle peut espérer vendre qu'elle fait venir ; pas de navire pour moins
  outWeeks: 2, foodMonths: 1, foodCover: 0.95, // stock visé pour l'exportation ; mois de vivres qui restent au pays ; couverture sous laquelle elle n'achète plus de vivres
  craftShare: 0.4, barRelation: 3, leaveRelation: 10, refuseRelation: 3, refuseDays: 730, askDays: 365, waitDays: 300, leaveShare: 0.5,
  dutyCut: 0.5,                          // privilège : moitié de la douane
  canal: { cost: 500, days: 30, leak: 1 / 7, leakRelation: 10, loans: [10000, 20000, 40000] },
};
// La concession de la Société de distribution (25 décembre 2026, décision de l'auteur) : un groupe du pays ou une maison étrangère la gère dix ans, avec son argent
const CONC = {
  years: 10, askDays: 42, openDays: 60, noticeDays: 180, // durée ; réponses après six semaines, valables deux mois ; préavis de fin
  capital: 100000, size: { mashakiri: 1.2, bahari: 1, irin: 0.9, agba: 0.6, miji: 0.6, aarin: 0.5, visiwani: 0.5, ugwu: 0.6, baraka: 0.3 }, relMin: 45, relClose: 35, // ce qu'un pays peut y mettre ; la confiance qu'il faut pour venir, et pour rester
  patronMin: 40000, patronShare: 0.6,      // un patron du pays : sa poche, et ce qu'il en met
  margin: [0.08, 0.14], marginMax: 0.12,   // la marge demandée selon la confiance, et le prix plafond du cahier des charges
  fee: [0.05, 0.25],                       // la part du bénéfice laissée à l'État
  keepMonths: 3, lowMonths: 1, cureDays: 30, cureMonths: 2, putMax: 3, lossYears: 2, // caisse gardée ; sous un mois d'achats, trente jours pour remettre de quoi en tenir deux ; jamais plus de trois fois sa mise ; deux années de perte et il ne remet plus rien
  poolShare: 0.1,                          // l'Épargne populaire lui prête au plus un dixième de ce qu'elle a à prêter
  foodWeeks: 2, foodLate: 12,              // le stock de vivres du cahier des charges ; au-delà de douze semaines sans lui, il a manqué à sa parole
};
// Réfugiés d'Aarin (22 décembre 2026) : office des étrangers, camps, terres, troupeaux (sim_refugies.js). Valeurs de départ, à caler en jouant
const REFUGEES = {
  places: 1000,                 // places d'un camp
  office: 60, wicket: 70,       // enregistrés par mois : l'office, chaque guichet
  aid: 3, aidDays: 365, aidFood: 0.5, // aide de la Commission : par mois et par réfugié enregistré pendant un an, et part des vivres livrés par l'État qu'elle paie (à hauteur des enregistrés)
  ration: 0.6,                  // part du besoin que l'État livre à un camp ou à une famille installée : le lait et les bêtes font le reste
  black: 0.25,                  // ce qu'un employeur retient sur un salaire au noir
  herd: 0.25, herdPrice: 0.6, sellMonth: 0.04, sndHerd: 40, tame: 0.02, // têtes de bétail par personne ; vendues à la Société de distribution tant qu'elle en a moins de 40 ; part qui trouve un pré chaque mois
  trample: 0.05, trampleMax: 0.08, herdCases: 5, // pour mille bêtes errantes : part de récolte perdue, litiges par mois
  landRows: 6, landCell: 600, landDays: 183, landCost: 3, // terres du nord : rangées de la carte, habitants par hameau, durée de l'aide, installation par personne
  leave: 0.12, closeUnder: 20,  // part d'un camp qui part chaque mois s'il y a des logements ailleurs ; en dessous, le camp ferme
  townFrom: 700, longDays: 730, // population à partir de laquelle le camp devient une ville ; camp qui n'en finit pas
  grief: { camp: 5, long: 15, hunger: 30 }, // mécontentement des migrants, à proportion de ceux qui vivent au camp
  ways: { camps: 'les arrivants vont dans des camps', districts: 'les arrivants sont répartis dans les districts', terres: 'les arrivants reçoivent des terres au nord' },
  seats: { camps: { travail: 1, foi: -1 }, districts: { travail: -4, foi: 3, capital: 2 }, terres: { terre: -4, foi: 4, travail: 1 } },
};
const INSPECT = {
  visits: 4,                    // inspection générale : ministères visités par mois, équipe complète
  labour: { visits: 8, year: 1, merchant: 0.5 }, // inspection du travail, par bureau de district : visites par mois ; visites par an qu'il faut à un employeur (une demie à un commerçant)
  revisit: 120, deter: 0.5, fresh: 365, // jours entre deux visites d'un ministère ; visité dans l'année, il triche moitié moins
  graft: { from: 1500, per1000: 0.02, sizeMax: 0.12, max: 0.3, step: 0.01, loyal: 55, case: 0.04, big: 0.12 }, // corruption : elle vient avec la taille du pays et la méfiance du ministre
  caseEvery: 45, leak: 0.35,
  recruit: { proches: 0, diplome: -0.02, concours: -0.04 }, pay: { marche: 0, haute: -0.04, basse: 0.06 }, open: -0.03,
  payCost: { marche: 1, haute: 1.15, basse: 0.85 }, examCost: 0.05, examGain: 0.03,
  minWage: 0.1, relief: { ecrit: 1.5, minimum: 3, douze: 2, dix: 5 }, slow: { aucune: 0, douze: 0.02, dix: 0.06 }, // là où la loi est appliquée
};
// ---------- Fondation de l'État (v3, lot 1) ----------
// Les quatre institutions du noyau (Gouverneur, Finances, Intérieur, Travaux publics) travaillent dès le premier jour, dans des
// bureaux de fortune ; leur cérémonie de fondation (nomination, choix fondateurs) a lieu une toutes les deux semaines.
// Les autres ministères sont fondés à date fixe (`plan`), ou plus tôt si leur siège est bâti : avant, ils sont un
// portefeuille de leur hôte et ne dépensent rien. Fondé, un ministère travaille à capacité réduite jusqu'à son bâtiment.
const FOUNDING = {
  makeshift: 0.75,            // capacité d'un ministère fondé tant que son bâtiment n'est pas achevé (bureaux de fortune)
  ministerEffect: 0.03,       // chaque point de compétence du ministre au-dessus (au-dessous) de 3 : +3 % (−3 %) d'efficacité
  candidates: [2, 3],         // candidats proposés à chaque nomination
  core: { governor: 0, finance: 2, interior: 4, works: 6 }, // noyau : semaine de la cérémonie de fondation
  plan: { commerce: 3, economy: 6, agriculture: 9, foreign: 12, research: 15 }, // autres ministères : mois de leur fondation
  // Fondés à l'achèvement de leur bâtiment (nomination seulement)
  onBuilding: ['transport', 'holdings', 'industry', 'mines', 'health', 'defense', 'justice', 'school'],
  // Navires de la commission : les matériaux des bâtiments du noyau, au mouillage dès le débarquement, taillés sur mesure
  commission: ['hqGovernor', 'hqFinance', 'hqInterior', 'hqWorks'],
  commissionShips: ['Bienveillance', 'Tutelle', 'Mandat', 'Charte', 'Protectorat', 'Concorde'],
};
// La première page d'une cérémonie : la scène, puis ce qui attend l'institution (lettre du secrétaire)
const FOUNDING_STORY = {
  governor: ['La commission de tutelle remet Rasi à un gouverneur : un rivage, quelques centaines d’habitants, des navires au mouillage, et derrière eux un pays où presque tout reste à bâtir.',
    'Il faudra nourrir ces gens, les loger et ouvrir des chemins vers l’intérieur. Chaque année, la commission demandera ce qui a été fait.'],
  finance: ['Le coffre du Trésor est descendu du navire avec les premiers habitants. Chaque bâtiment et chaque salaire en sortira.',
    'La somme paraît grande ; elle ne le restera pas. Il faut dire dès maintenant qui paiera l’impôt, et jusqu’où le pays pourra s’endetter.'],
  interior: ['Des familles s’installent, d’autres demandent à venir. Quelqu’un doit les inscrire, tenir la police et dire à qui est la terre.',
    'Ce qui se décide ici dira qui vient vivre à Rasi, et à quelles conditions.'],
  works: ['Les plans sont déroulés sur une caisse, les outils sont encore dans la paille. Une petite équipe d’ouvriers attend ses premiers ordres.',
    'Les bras et les techniciens manqueront : il faudra choisir ce qui se bâtit d’abord, et accepter que le reste attende.'],
  commerce: ['Au port, les marchands demandent ce qu’ils ont le droit de faire entrer. Personne ne leur a encore répondu.',
    'Une porte trop ouverte gêne nos ateliers ; une porte trop fermée vide les étals. Il faut trouver la mesure.'],
  economy: ['Des fermes, des ateliers et des sociétés naissent sans que personne ne les compte. Ce ministère tiendra les chiffres et donnera la direction.',
    'Reste le grand choix : la production à l’État, ou aux particuliers.'],
  agriculture: ['La forêt et la mer nourrissent déjà le pays. On y prend sans compter.',
    'Elles ne sont pas sans fond. Ce qu’on prend trop vite aujourd’hui manquera à ceux qui viendront après.'],
  foreign: ['Les pays voisins regardent ce petit territoire neuf. Jusqu’ici, leurs envoyés ne savaient pas à qui parler.',
    'Il faut une voix à Rasi pour vendre, pour acheter et, parfois, pour refuser.'],
  research: ['Ici, on apprend en travaillant, lentement, et chacun garde pour soi ce qu’il a compris. Ce ministère rassemblera ces trouvailles.',
    'On ne peut pas tout apprendre à la fois. Il faudra choisir par quoi commencer.'],
  transport: ['Quand une caisse attend au quai, un chantier s’arrête plus loin. Ce ministère prend en main le port, les entrepôts et les charrettes.',
    'Plus le pays s’étend, plus la route est longue. Rien n’arrivera tout seul.'],
  holdings: ['Les sociétés de l’État gagnent ou perdent de l’argent, chacune de son côté. Ce ministère les suivra toutes.',
    'Certaines demanderont du capital, d’autres en rendront. Il faudra trancher.'],
  industry: ['Scier, cuire, forger : c’est dans les ateliers qu’une matière brute devient un bien qu’on peut vendre.',
    'Il leur faut des bras formés, des outils et des matières qui arrivent à l’heure.'],
  mines: ['Personne ne sait encore tout ce qui dort sous le pays.',
    'Chercher coûte cher et ne paie pas toujours. Mais sans pierre ni fer à lui, Rasi les achètera aux autres.'],
  health: ['Jusqu’ici, on se soignait comme on pouvait. Le pays a désormais un bureau pour s’en occuper.',
    'Loin d’un dispensaire, un malade n’a toujours personne vers qui se tourner.'],
  defense: ['La frontière est longue et ceux qui la gardent sont peu nombreux.',
    'Il faudra tenir la douane, la côte et les forêts avec les hommes qu’on voudra bien donner à ce ministère.'],
  justice: ['Jusqu’ici, un litige se réglait chez le préfet, ou pas du tout. Le pays a désormais un ministère pour s’en occuper.',
    'Il faut dire qui juge, où l’on juge, et si un habitant peut se plaindre de l’État.'],
  school: ['L’école a désormais son ministère. Chaque enfant assis en classe manque aux champs ou à l’atelier.',
    'C’est pourtant de là que sortiront les ouvriers qualifiés du pays. Il faut dire qui doit venir, et qui paie.'],
};
// Choix fondateurs : pour chaque ministère, ses choix ; pour chaque choix, ses options. default : le fonctionnement d'avant la v3.
// Design : docs/V3_CHOIX_FONDATEURS.md. Règle : une option ne dit que ce que le jeu fait ; une option dont la mécanique n'existe pas
// encore n'apparaît pas (elle arrive avec son lot), et un choix qui n'a plus qu'une option n'est pas proposé. Aucune option ne
// touche au mécontentement (il attend la sociologie). Les choix retirés d'une partie antérieure : migrateFoundingChoices (sim.js).
// Clés d'effet (une option n'a que celles qui la concernent) :
//  multiplicateurs : endowment (dotation),
//    indepYield (récolte des indépendants), loggingOutput, forestDepletion, fishRegrowth ;
//  additions : attract (attractivité de tous les canaux), compensationPerHa (indemnité par hectare d'emprise d'un nouveau site),
//    forestProtected (part de la forêt de chaque case mise en réserve), fishQuota (1 : quotas tenus par des gardes-pêche), fishRest (1 : repos d'octobre),
//    privateLoanRate (taux des prêts aux sociétés privées), royalty (redevance des mines privées), bondRate, capitation, landTax, landTaxPlace ;
//  valeurs : borrowCap (limite d'emprunt, part du PIB), guarantee, taxRate, customsRate (taux de départ), taxMax, customsMax, creditCapMonths, reserveMonths, jobOrder,
//    publicLevels, privateMining, entDoctrine ; relations (une fois, à la fondation).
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
    // La loi sur l'endettement public (Charles, 28 décembre 2026) : une limite dure, pour tous ceux dont la dette compte
    emprunt: { name: 'Limite d’emprunt', default: 'sept', options: {
      trois: { name: '3 % du PIB', text: 'Tous ensemble, les emprunteurs publics ne lèvent pas plus de 3 % du PIB par an, une fois déduit ce qu’ils rendent. Des bons à un an paient un mois de dépenses courantes au plus. L’épargne demande 1 point d’intérêt de moins.', borrowCap: 0.03, creditCapMonths: 1, bondRate: -0.01 },
      cinq: { name: '5 % du PIB', text: 'La limite est à 5 % du PIB par an. Des bons à un an paient deux mois de dépenses courantes au plus. L’épargne demande un demi-point d’intérêt de moins.', borrowCap: 0.05, creditCapMonths: 2, bondRate: -0.005 },
      sept: { name: '7 % du PIB', text: 'La limite est à 7 % du PIB par an. Des bons à un an paient jusqu’à trois mois de dépenses courantes.', borrowCap: 0.07, creditCapMonths: 3 },
    } },
    dette: { name: 'Ce qui compte dans la dette', default: 'etat', quiet: true, options: {
      etat: { name: 'L’État seul', text: 'Seuls les emprunts de l’État et de ses programmes comptent, pour la limite et devant la Commission. Les agences, l’Office du logement et les districts empruntent à côté. La Commission peut l’apprendre.' },
      garantie: { name: 'Ce que l’État garantit', text: 'Les agences et l’Office du logement comptent aussi si la loi garantit leur dette. Les districts restent à côté.' },
      tout: { name: 'Tout', text: 'L’État, ses programmes, ses agences, l’Office du logement et les districts comptent tous, pour la limite et devant la Commission.' },
    } },
    garantie: { name: 'Garantie de l’État', default: 'non', quiet: true, options: {
      non: { name: 'Aucune', text: 'L’Office du logement fait attendre ses prêteurs quand il ne peut plus payer. Une agence qui ne paie plus ses intérêts pendant trois mois laisse sa dette à l’État. Toutes empruntent au taux du marché.' },
      oui: { name: 'L’État garantit', text: 'Les agences et l’Office du logement empruntent 1 point moins cher. S’ils ne peuvent plus payer un coupon, le Trésor le paie à leur place.', guarantee: true },
    } },
    reserve: { name: 'Réserve de sécurité', default: 'trois', quiet: true, options: {
      un:    { name: 'Un mois de revenu', text: 'L’épargne commune garde un mois de revenu des habitants. Plus d’argent à prêter ; une mauvaise année peut vider la caisse.', safetyMonths: 1 },
      trois: { name: 'Trois mois', text: 'L’épargne commune garde trois mois de revenu des habitants, jamais prêtés.' },
      six:   { name: 'Six mois', text: 'L’épargne commune garde six mois de revenu des habitants. Leur argent est sûr, les prêts sont rares.', safetyMonths: 6 },
    } },
  },
  works: {
    construction: { name: 'Bâtisseurs de l’État', default: 'regie', intro: `La première année, une petite régie bâtit les chantiers de l’État sous ${BTP.from}. Ensuite, la loi décide. Un appel d’offres dure quatre semaines, et l’offre la moins chère l’emporte. On paie 30 % à la signature, 30 % à la moitié et 40 % à la livraison. L’État bloque 80 % du montant dès le lancement. Une cellule de marchés publics (1 T, 1 Q, 2 N) suit trois de ses marchés.`, options: {
      regie: { name: 'Office seul', text: `Un an après le début du pays, l’Office de construction bâtit tous les chantiers directs de l’État, sans appel d’offres, au coût plus ${BTP.office.margin * 100} %. Un technicien en suit ${BTP.sitesPerT}. Les districts, le privé et les logements restent ouverts aux entreprises.` },
      mixte: { name: 'Mise en concurrence', text: `L’Office de construction et les entreprises répondent au même appel d’offres, le moins cher gagne. L’Office prend aussi ce que personne ne veut. Sous ${BTP.from}, l’Office et les entreprises d’ici traitent de gré à gré.` },
      entreprises: { name: 'État ordonnateur', text: 'L’État commande, paie et contrôle ; les entreprises bâtissent. L’Office se fracture en entreprises d’ici, une pour deux techniciens : elles reprennent ses chantiers, et chacune a droit à un marché en concession par technicien.' },
    } },
    local: { name: 'Matériaux des chantiers', default: 'libre', quiet: true, options: {
      libre: { name: 'Achat libre', text: 'Une entreprise de travaux importe elle-même ce que le pays ne produit pas assez, ou vend plus cher. Elle garde son stock au port.' },
      local: { name: 'Acheter au pays d’abord', text: 'Une entreprise de travaux n’importe que ce que personne ne produit dans le pays. Elle achète le reste ici, même plus cher, même s’il faut attendre.' },
    } },
  },
  foreign: {
    presence: { name: 'La présence étrangère', default: 'passage', quiet: true, options: {
      passage: { name: 'Missions de passage', text: 'Les étrangers viennent, négocient et repartent. Aucun marchand étranger ne s’installe.' },
      maisons: { name: 'Maisons déclarées', text: `Une maison de commerce par pays, et une par principauté miji, peut s’installer au port avec son entrepôt. Elle importe et exporte avec son argent, et verse ${HOUSES.rent} de loyer par mois.` },
    } },
    privileges: { name: 'Les privilèges des maisons', default: 'aucun', quiet: true, options: {
      aucun: { name: 'Aucun', text: 'Elles paient la douane, le quai et le loyer de leur terrain.' },
      douane: { name: 'Douane réduite', text: `Elles paient la moitié de la douane : leurs prix baissent, nos recettes aussi.` },
      terrain: { name: 'Terrain gratuit', text: `Elles ne versent plus les ${HOUSES.rent} de loyer par mois.` },
    } },
  },
  defense: {
    type: { name: 'De qui est faite l’armée', default: 'metier', quiet: true, options: {
      metier: { name: 'Une armée de métier', text: 'Des volontaires payés plein salaire, qui restent. Ils valent le plus, et coûtent le plus.' },
      conscription: { name: 'La conscription', text: 'Au-delà du noyau, des hommes tirés au sort pour deux ans, à demi-paie. Ils manquent aux champs et aux ateliers, leurs familles grognent, et ils deviennent des réservistes.' },
      mixte: { name: 'Une armée mixte', text: 'Au-delà du noyau, la moitié de métier, la moitié d’appelés.' },
    } },
    nombre: { name: 'Effectif', default: 'noyau', quiet: true, options: {
      noyau: { name: 'Le noyau seul', text: 'Le noyau de métier : 10 hommes pour 1 000 habitants, 180 au plus. Il tient la frontière en temps de paix, et rien de plus.' },
      dix: { name: '10 pour 1 000', text: 'Dix hommes sous les drapeaux pour mille habitants, noyau compris.' },
      vingt: { name: '20 pour 1 000', text: 'Vingt hommes pour mille habitants, noyau compris : plus qu’Agba.' },
      trente: { name: '30 pour 1 000', text: 'Trente hommes pour mille habitants, noyau compris : un pays en armes.' },
    } },
  },
  interior: {
    refugies: { name: 'Les réfugiés', default: 'cas', quiet: true, options: {
      cas: { name: 'Vague par vague', text: 'Aucune règle : le Gouverneur choisit à chaque grande arrivée. Sans choix, les réfugiés vont où ils peuvent.' },
      camps: { name: 'Dans des camps', text: 'Les réfugiés vont dans les camps bâtis près de la frontière, abrités et nourris par l’État. S’il n’y a plus de place, ils attendent à la frontière.' },
      districts: { name: 'Dans les districts', text: 'Les réfugiés sont répartis dans les districts, là où il reste le plus de logements. Ils cherchent un emploi comme les autres ; leurs bêtes piétinent des champs.' },
      terres: { name: 'Sur des terres', text: `Les réfugiés reçoivent des terres au nord : ${REFUGEES.landCost} par personne pour s’installer, six mois de vivres, puis ils vivent de leur récolte.` },
    } },
    statut: { name: 'Statut des arrivants', default: 'preference', options: {
      preference: { name: 'Préférence aux fondateurs', text: 'Les emplois vont d’abord aux fondateurs, puis aux migrants, puis aux contractuels ; la terre des indépendants aux fondateurs, puis aux migrants.' },
      egalite:    { name: 'Égalité', text: 'Quand les emplois manquent, chaque groupe en reçoit à proportion de ses actifs. Un contractuel garde le poste de son contrat. La terre des indépendants reste aux fondateurs, puis aux migrants.', jobOrder: 'equal' },
    } },
    immigration: { name: 'Politique d’immigration', default: 'choisie', options: {
      choisie:   { name: 'Choisie', text: 'Chaque pays s’ouvre ou se ferme à la main, avec son effort d’attraction.' },
      ouverte:   { name: 'Ouverte', text: 'Tous les pays sont ouverts, avec au moins 25 % d’effort d’attraction ; il faut toujours un port (quai) ou un poste frontière face au pays.' },
      qualifiee: { name: 'Qualifiée', text: 'Plus aucun ouvrier N n’est accepté, ni de personne qui vient à pied d’Agba, d’Aarin ou de Miji ; Bahari, Visiwani (Q seulement) et Irin restent ouverts.' },
    } },
    // Régime foncier (venu de l'Agriculture) : comment on tient la terre ; il absorbe les « terres déjà occupées »
    foncier: { name: 'Régime foncier', default: 'domaine', options: {
      domaine: { name: 'Domaine de l’État', text: 'La terre est à l’État, les colons la cultivent par permission. Un nouveau site prend la terre qu’il lui faut sans indemnité.' },
      baux:    { name: 'Baux', text: 'Les cultivateurs tiennent leur terre à bail : chaque nouveau site paie 20 par hectare de son emprise pour leurs améliorations, versés aux ménages.', compensationPerHa: 20 },
      titres:  { name: 'Titres de propriété', text: 'Les cultivateurs ont des titres : chaque nouveau site rachète la terre, 40 par hectare de son emprise, versés aux ménages ; les indépendants récoltent 10 % de plus (on soigne sa terre).', compensationPerHa: 40, indepYield: 1.1 },
    } },
  },
  commerce: {
    // L'importation est un monopole d'État (décisions de l'auteur, 27 décembre 2026) ; remplace les licences, que plus personne ne demandait
    monopole: { name: 'Monopole d’importation', default: 'public', options: {
      public:     { name: 'Monopole public', text: 'La Société de distribution importe pour tout le pays et reste à l’État : ses bénéfices, et ses pertes. Une concession en cours s’arrête.' },
      concession: { name: 'Monopole en concession', text: 'L’État peut confier la Société pour dix ans à un groupe du pays ou à une maison étrangère, qui y met son argent, garde le bénéfice et porte les pertes. Il peut aussi la garder.' },
    } },
    derogations: { name: 'Dérogations au monopole', default: 'office', options: {
      office:  { name: 'Accordées d’office', text: 'Une entreprise de travaux ou une maison de commerce importe pour son usage dès qu’elle s’installe. Vous pouvez limiter ou retirer chaque dérogation.' },
      demande: { name: 'Sur demande', text: 'Une nouvelle entreprise de travaux du pays attend votre accord pour importer. Ceux qui importent déjà gardent leur droit. Une maison de commerce le reçoit quand vous la laissez s’installer. Les entreprises d’ingénierie ont un statut à part, et les compagnies de transport font venir leur matériel.' },
      aucune:  { name: 'Aucune', text: 'Tout passe par la Société de distribution : les entreprises de travaux du pays achètent au marché, et les maisons de commerce ne font plus qu’exporter. Les entreprises d’ingénierie ont un statut à part, et les compagnies de transport font venir leur matériel.' },
    } },
  },
  agriculture: {
    forets: { name: 'Forêts', default: 'libre', options: {
      libre:   { name: 'Exploitation libre', text: 'On coupe ce qu’il faut : la forêt recule au rythme des coupes, et une exploitation peut s’agrandir jusqu’à raser sa case (tant qu’il reste un an de coupe).' },
      reglees: { name: 'Coupes réglées', text: 'Des coupes mesurées : 15 % de bois en moins, la forêt recule deux fois moins vite, et une exploitation ne s’agrandit pas au-delà de ce que la forêt de sa case rend sur 30 ans. Chaque case qui a une exploitation doit être couverte par un poste de Gardes forestiers de la Défense (1 Q et 2 N, deux cases alentour) ; dans une case non couverte, la règle ne s’applique pas.', loggingOutput: 0.85, forestDepletion: 0.5 },
      reserves:{ name: 'Réserves forestières', text: 'Un tiers de la forêt de chaque case est mis en réserve et ne se coupe jamais : les exploitations ne s’agrandissent que sur les deux tiers qui restent. Chaque case qui a une exploitation doit être couverte par un poste de Gardes forestiers de la Défense (1 Q et 2 N, deux cases alentour) ; dans une case non couverte, la réserve n’existe pas.', forestProtected: 1 / 3 },
    } },
    // Pêche (lot 3) : chaque case côtière a son banc. intro : les repères, montrés à la cérémonie au-dessus des options.
    peche: { name: 'Zones de pêche', default: 'libre',
      intro: 'Repères : chaque côté de mer d’une case porte 120 t de poisson à l’équilibre et se refait de 3 t par mois au plus (le plus vite à moitié plein). Une pêcherie de 4 pêcheurs prend 450 kg par mois. Sous la moitié du banc, les filets rapportent moins (à un quart, la moitié) ; si les pêcheries d’une case peuvent prendre plus de 6 t par mois et par côté, le banc s’effondre et met environ 4 ans à revenir à moitié.',
      options: {
      libre:  { name: 'Pêche libre', text: 'Rien n’est contrôlé : chaque pêcherie prend ce qu’elle peut, et un banc trop pêché peut s’effondrer.' },
      quotas: { name: 'Quotas', text: 'Chaque case pêche au plus sa prise soutenable (3 t par mois par côté ; moins tant que le banc est sous la moitié, pour qu’il remonte), partagée entre ses pêcheries ; les pêcheurs en trop chôment. Il faut un détachement des Gardes-pêche de la Défense (1 Q et 4 N, une chaloupe) pour couvrir les cases à deux cases ou moins de sa base. Le quota n’est tenu que dans les cases couvertes, à proportion des gardes en poste : à 75 %, un quart de ce qui dépasse le quota est pêché quand même ; dans une case non couverte, il n’est pas tenu.', fishQuota: 1 },
      repos:  { name: 'Repos biologique', text: 'La pêche est fermée chaque année en octobre : aucune prise ce mois-là, les pêcheries paient leurs pêcheurs sans rien prendre. Le banc se refait 30 % plus vite : par côté, environ 4,3 t par mois de pêche restent soutenables au lieu de 3. Pas de gardes, mais rien n’empêche l’effondrement si l’on pêche trop.', fishRest: 1, fishRegrowth: 1.3 },
    } },
  },
  economy: {
    etrangers: { name: 'Ce qu’un étranger peut posséder', default: 'minoritaire', quiet: true, options: {
      ferme: { name: 'Presque rien', text: 'Un étranger ne prend jamais plus de cinq pour cent d’une société, et plus aucune entreprise d’ingénierie étrangère ne s’installe. Celles qui sont là ont un statut à part.' },
      minoritaire: { name: 'Une part, jamais la majorité', text: 'Un étranger peut prendre jusqu’à 49 % d’une société. Au-delà de cinq pour cent, les Finances répondent à chaque offre. Les entreprises d’ingénierie ont un statut à part.' },
      ouvert: { name: 'Tout', text: 'Un étranger peut racheter une société entière. Son argent entre, et ses bénéfices repartent.' },
    } },
    concurrence: { name: 'Taille limite d’un groupe', default: 'aucune', quiet: true, options: {
      aucune: { name: 'Aucune limite', text: 'Un groupe peut prendre tout un marché.' },
      haut: { name: 'Au-delà de 65 %', text: 'Un groupe qui vend plus de 65 % d’un bien dans le pays peut être jugé, et cassé si l’État le demande.' },
      bas: { name: 'Au-delà de la moitié', text: 'Un groupe qui vend plus de la moitié d’un bien dans le pays peut être jugé, et cassé si l’État le demande.' },
    } },
    faillite: { name: 'Dettes d’une faillite', default: 'biens', quiet: true, options: {
      biens: { name: 'Le patron, sur ses biens', text: 'Quand sa société tombe, il rend ce qu’il doit avec la moitié de sa poche.' },
      limitee: { name: 'La société seule', text: 'Il ne perd que ses parts. Ceux qui ont prêté perdent le reste.' },
      sursis: { name: 'La société seule, avec un sursis', text: 'Une société qui ne paie plus a un an au lieu de six mois, et ne rembourse plus son prêt après trois mois. Son patron ne perd que ses parts.' },
    } },
    nationaliser: { name: 'Reprendre une société', default: 'interdit', quiet: true, options: {
      interdit: { name: 'Interdit', text: 'L’État ne reprend pas une société privée.' },
      indemnite: { name: 'À sa valeur', text: 'L’État peut reprendre une société en la payant. Les investisseurs se méfient pendant deux ans.' },
      sans: { name: 'Sans rien verser', text: 'L’État prend et ne paie pas. Les investisseurs se méfient pendant cinq ans.' },
    } },
    // Qui décide pour les entreprises publiques : vous (État entrepreneur), elles (mixte), ou le privé prend le relais.
    // keepCurrentUntilChosen : sans cérémonie (avant la fondation de l'Économie, anciennes parties), le fonctionnement actuel, aucune des trois.
    doctrine: { name: 'Doctrine industrielle', default: 'etat', keepCurrentUntilChosen: true, options: {
      etat:   { name: 'État entrepreneur', text: 'Vous pilotez les entreprises publiques : vous choisissez où bâtir leurs nouveaux sites et quand les agrandir (par niveaux), et vous réglez l’emploi de chaque site à votre guise. Sans réglage, un site embauche quand la demande monte et ne renvoie personne de lui-même ; vous pouvez aussi le fixer, ou le laisser suivre les ventes au-dessus du plancher que vous fixez. Une cible par produit règle l’emploi à votre place : elles la suivent même à perte, et montent leurs sites de niveau quand leur caisse le permet. Leurs sites produisent même quand le prix ne couvre plus leur coût, jusqu’à remplir leur stock, et le Trésor avance leur paie quand leur caisse est vide (il emprunte s’il le faut). Sans cible, elles ne bâtissent rien d’elles-mêmes : l’argent qu’elles gardent se retire quand vous le voulez.', entDoctrine: 'etat' },
      mixte:  { name: 'Mixte', text: 'Les entreprises publiques se gèrent seules : sur leurs bénéfices, elles montent leurs sites de niveau, et bâtissent un site neuf là où elles le choisissent quand tous leurs sites sont à leur niveau maximal ; elles embauchent selon leurs ventes, sans jamais descendre sous le plancher d’effectif que l’État fixe à chaque site (au plus la moitié de son effectif maximal). L’État peut bâtir de nouveaux sites, mais ne les agrandit pas et n’impose pas leur effectif : vous réglez le dividende et les planchers.', entDoctrine: 'mixte' },
      privee: { name: 'Initiative privée', text: 'Les sites publics ne grandissent plus, ni par niveaux ni par de nouveaux sites ; leurs effectifs suivent les ventes ; les prêts aux sociétés privées coûtent 1 point de moins : le privé prend le relais.', entDoctrine: 'privee', publicLevels: false, privateLoanRate: -0.01 },
    } },
    // Prospection : primes et permis de recherche arrivent avec les prospecteurs privés (les équipes de l'État seules en attendant)
    sousSol: { name: 'Propriété du sous-sol', default: 'mixte', options: {
      etat:        { name: 'Domaine de l’État', text: 'Toutes les mines et carrières sont publiques : aucune société privée n’en ouvre.', privateMining: 'none' },
      mixte:       { name: 'Mixte', text: 'Le calcaire, l’argile et le charbon peuvent être concédés à des sociétés privées, contre 10 % de leurs ventes ; le fer est réservé à l’État.' },
      concessions: { name: 'Concessions', text: 'Toutes les mines peuvent être concédées, fer compris, contre 10 % de leurs ventes au Trésor. Une concession porte sur un nombre de niveaux.', privateMining: 'all', royalty: 0.1 },
    } },
  },
};

// Justice : la loi sur la justice se choisit à la fondation du ministère ; la loi pénale (quiet) part de ses usages de 1860, sans être demandée à la cérémonie
FOUNDING_CHOICES.school = {
  obligation: { name: 'Obligation d’aller à l’école', default: 'aucune', options: {
    aucune: { name: 'École libre', text: 'Aucune obligation : la moitié des familles qui vivent près d’une école y envoient leurs enfants.' },
    garcons: { name: 'Les garçons', text: 'Les garçons y vont jusqu’à onze ans, et des filles suivent : environ sept enfants sur dix.' },
    tous: { name: 'Tous les enfants', text: 'Presque tous les enfants à portée d’une école y vont. Il faut des classes pour eux.' },
  } },
  payeur: { name: 'Frais de l’école primaire', default: 'familles', options: {
    familles: { name: 'Les familles', text: `Elles versent ${SCHOOL.fee} par élève et par mois ; l’État paie le reste. Quatre familles sur dix renoncent.` },
    district: { name: 'Le district', text: 'Le district paie ses écoles avec ce qu’il a en caisse ; ce qui manque est à l’État.' },
    etat: { name: 'L’État', text: 'Le Trésor paie tout. Aucune famille ne renonce à cause du prix.' },
  } },
  programme: { name: 'Ce qu’on y apprend', default: 'lire', options: {
    lire: { name: 'Lire et compter', text: 'Trois enfants sur dix continuent au lycée après le primaire.' },
    metier: { name: 'Plus un métier', text: 'Six enfants sur dix continuent au lycée : plus d’ouvriers qualifiés (Q).' },
    longues: { name: 'Plus de longues études', text: 'Un peu plus de lycéens, et neuf élèves sur dix réussissent à l’établissement spécialisé, au lieu de sept.' },
  } },
};
// La santé : qui paie les soins. Le départ (l'État) est ce que le jeu faisait déjà
FOUNDING_CHOICES.health = {
  payeur: { name: 'Frais des soins', default: 'etat', quiet: true, options: {
    etat: { name: 'L’État', text: 'Personne ne paie à la porte. Le Trésor paie les hôpitaux et la quinine, chaque district ses dispensaires.' },
    familles: { name: 'Les familles', text: `Une visite coûte ${MED.fee}. Une famille sur quatre ne vient plus.` },
    district: { name: 'Le district', text: 'Chaque district paie aussi son hôpital, avec ce qu’il a en caisse ; ce qui manque est à l’État.' },
    employeur: { name: 'Les gros employeurs', text: `Une entreprise de ${MED.boss.from} ouvriers et plus verse ${MED.boss.month} par ouvrier et par mois. Les autres familles passent après : une sur sept renonce.` },
  } },
};
FOUNDING_CHOICES.justice = {
  juge: { name: 'Juges', default: 'nommes', fresh: true, options: { // fresh : rien de tel n'existait avant la cérémonie
    gouverneur: { name: 'Le Gouverneur', text: 'Le tribunal instruit, vous tranchez : des litiges arrivent au parapheur. Un jugement ne vaut que 70 % aux yeux des gens, et aucun droit n’est garanti.' },
    nommes: { name: 'Des juges nommés', text: 'Le tribunal juge seul, sous le ministère. Vous pouvez encore peser sur un procès contre l’État ; si cela se sait, la confiance tombe pour un an.' },
    vie: { name: 'Des juges nommés à vie', text: 'Personne ne commande au juge : vous recevez ses jugements sans pouvoir y toucher. C’est ce qui rassure le plus ceux qui bâtissent et ceux qui prêtent.' },
  } },
  recours: { name: 'Recours contre l’État', default: 'aucun', options: {
    aucun: { name: 'Aucun', text: 'Personne ne peut attaquer une décision de l’État.' },
    gouverneur: { name: 'Devant le Gouverneur', text: 'Les plaintes contre l’État vous arrivent : vous donnez raison, et le Trésor paie, ou vous rejetez.' },
    moitie: { name: 'Au tribunal, moitié payée', text: 'Le tribunal juge l’État. S’il perd, le Trésor paie la moitié de ce qui était demandé.' },
    entiere: { name: 'Au tribunal, tout payé', text: 'Le tribunal juge l’État. S’il perd, le Trésor paie tout ce qui était demandé, et une dérogation d’importation retirée est rendue.' },
  } },
  acces: { name: 'Accès au juge', default: 'capitale', options: {
    capitale: { name: 'À la capitale', text: `Un seul tribunal, à la capitale. Plein effet jusqu’à ${JUSTICE.fullKm} km, nul à ${JUSTICE.zeroKm} km.` },
    districts: { name: 'Un tribunal par district', text: 'Un tribunal peut se bâtir à la capitale de chaque district. Chacun demande un diplômé (D).' },
    paix: { name: 'Justices de paix', text: `Un tribunal par district, et des justices de paix dans les cases habitées : un technicien (T) y juge les querelles et les petits vols, jusqu’à ${JUSTICE.peace.zeroKm} km. Les affaires graves montent au tribunal.` },
    itinerants: { name: 'Juges itinérants', text: 'Les juges font la tournée : chaque lieu habité est servi à 60 % au moins. Mais un tribunal juge un quart d’affaires de moins, et en reçoit plus. Chaque district peut aussi avoir son tribunal.' },
  } },
  detention: { name: 'Garde avant jugement', default: 'libre', quiet: true, options: {
    libre: { name: 'Sans limite', text: 'On garde un suspect jusqu’à son jugement : si les juges sont lents, les cellules se remplissent.' },
    mois: { name: 'Trente jours', text: 'Passé trente jours sans jugement, le suspect sort. Si les juges sont plus lents, la loi fait moins peur.' },
    jours: { name: 'Trois jours', text: 'Presque personne n’attend en cellule. Si les juges tardent, la loi fait moins peur.' },
  } },
  peines: { name: 'Les peines', default: 'chatiments', quiet: true, options: {
    chatiments: { name: 'Châtiments et corvées', text: 'Le fouet ou la corvée, tout de suite. Aucun bâtiment, mais le droit des personnes n’est jamais reconnu comme appliqué.' },
    prison: { name: 'Prison, sinon amende', text: `La peine qui fait le plus peur, si la prison existe et a de la place (${JUSTICE.prisonPlaces} places). Sans elle, une amende, deux fois moins dissuasive.` },
    reparation: { name: 'Amende et réparation', text: 'Le coupable paie. Aucun bâtiment, une petite recette pour le Trésor, mais la loi fait moins peur.' },
  } },
};
// Deux lois sans question à la cérémonie : la fonction publique (Intérieur) et le travail (Économie). Leur départ est l'usage de 1860
Object.assign(FOUNDING_CHOICES.interior, {
  recrutement: { name: 'Recrutement', default: 'proches', quiet: true, options: {
    proches: { name: 'Par le ministre', text: 'Le ministre prend qui il connaît. C’est simple, et c’est là que la corruption s’installe quand le pays grandit.' },
    diplome: { name: 'Sur diplôme', text: 'On regarde les papiers avant la famille : deux points de corruption en moins.' },
    concours: { name: 'Par concours', text: 'Des agents meilleurs (efficacité +3 %) et quatre points de corruption en moins, pour 5 % de dépenses de personnel en plus.' },
  } },
  paie: { name: 'La paie des agents', default: 'marche', quiet: true, options: {
    marche: { name: 'Celle du marché', text: 'Un agent gagne ce que gagnerait un autre.' },
    haute: { name: 'Au-dessus du marché', text: '15 % de dépenses de personnel en plus, et quatre points de corruption en moins.' },
    basse: { name: 'En dessous', text: '15 % de dépenses de personnel en moins. Les agents se paient sur les gens : six points de corruption en plus, et du mécontentement.' },
  } },
  controle: { name: 'Contrôle des ministères', default: 'aucun', quiet: true, options: {
    aucun: { name: 'Personne', text: 'L’inspection générale, si elle existe, n’a pas le droit d’entrer dans les ministères.' },
    inspection: { name: 'L’inspection générale', text: 'Elle visite les ministères et vous dit ce qu’elle trouve. Vous seul décidez de la suite.' },
    public: { name: 'L’inspection, en public', text: 'Ses rapports se lisent sur la place : trois points de corruption en moins, mais plus aucune affaire ne peut être étouffée.' },
  } },
});
Object.assign(FOUNDING_CHOICES.economy, {
  contrat: { name: 'Contrat et salaire', default: 'libre', quiet: true, options: {
    libre: { name: 'Libres', text: 'Le patron et l’ouvrier s’arrangent. On renvoie quand on veut.' },
    ecrit: { name: 'Contrat écrit', text: 'Une société qui renvoie doit un mois de salaire à chaque ouvrier renvoyé. Seulement là où l’inspection passe.' },
    minimum: { name: 'Salaire minimum', text: 'Le contrat écrit, et un salaire de base relevé de 10 % pour les non qualifiés (N), partout où l’inspection passe : l’État paie aussi.' },
  } },
  duree: { name: 'La journée et les enfants', default: 'aucune', quiet: true, options: {
    aucune: { name: 'Aucune règle', text: 'On travaille du lever au coucher du soleil, enfants compris.' },
    douze: { name: 'Douze heures, dès dix ans', text: 'Là où l’inspection passe, les sites produisent 2 % de moins et la colère baisse un peu.' },
    dix: { name: 'Dix heures, dès treize ans', text: 'Là où l’inspection passe, les sites produisent 6 % de moins et la colère baisse nettement.' },
  } },
});
// ================= La Commission de tutelle (22 décembre 2026) =================
// Cinq axes, un rapport en novembre, un avis le 15 décembre, la dotation de l'année suivante (sim_commission.js). Cibles : grille de la tutelle (1860-1885)
const TUTOR = {
  first: 1861,                                   // premier avis
  report: [10, 15], due: [11, 5], meet: [11, 15], // le rapport se prépare le 15 novembre, part le 5 décembre, se juge le 15 ; [mois de 0 à 11, jour]
  endow: { favorable: 1.1, reserve: 1, defavorable: 0.9, twice: 0.75 }, aid: 0.05, // la dotation de l'année suivante ; ce que rapporte une demande acceptée
  words: { favorable: 'favorable', reserve: 'réservé', defavorable: 'défavorable' },
  pass: 0.65, fail: 0.5,                         // une voix pour, une voix contre ; un axe tenu, un axe manqué
  look: 0.35, relDiv: 400,                       // ce que pèse l'axe que chaque membre regarde d'abord ; la relation : (relation − 50) ÷ 400
  front: 0.08, own: 0.08, leak: 1 / 3, hideCost: 0.25, askCost: 0.05, // le rapport : mettre en avant, reconnaître, taire (une fois sur trois, cela se sait), demander plus
  kept: 0.06, broken: 0.15, unsigned: 0.1, effort: 0.2, // une demande tenue ou manquée, un rapport sans signature, une dette ou un déficit qui baisse
  maxAsks: 2, askEvery: 75, askDays: 540,        // demandes en cours ; jours entre deux lettres ; avant de redemander la même chose
  axes: { rights: 'Droits', services: 'Services à la population', finance: 'Finances publiques', diplomacy: 'Diplomatie', defense: 'Frontières' },
  from: { finance: 1865, diplomacy: 1865, defense: 1865 }, // les frontières, après l'avant-poste (calendrier du 25 décembre 2026)
  rights: [ // la marche attendue, à partir de l'année : 1 écrit, 2 appliqué, 3 garanti
    ['Biens et contrats', [[1861, 1], [1874, 2]]], ['Travail', [[1868, 1], [1875, 2]]], ['Personne', [[1872, 2], [1879, 3]]], ['Étrangers et réfugiés', [[1866, 1], [1870, 2], [1883, 3]]], ['Voix publique', [[1865, 1], [1873, 2]]]],
  laws: { // la loi qui ferait monter chaque droit
    'Biens et contrats': [['fonciere', { 'interior.foncier': 'baux' }]], 'Travail': [['travail', { 'economy.contrat': 'ecrit' }]], 'Personne': [['penale', { 'justice.detention': 'mois' }], ['penale', { 'justice.peines': 'reparation' }]], 'Étrangers et réfugiés': [['nationalite', { 'interior.refugies': 'districts' }]] },
  services: { years: [1860, 1864, 1870, 1875, 1880, 1884], admin: [0, 50, 25, 60, 80, 95], police: [0, 50, 35, 65, 80, 90], health: [0, 20, 20, 40, 55, 70], roads: [0, 40, 40, 55, 70, 80], school: [0, 5, 5, 15, 30, 40] },
  finance: [{ to: 1868, debt: 20, deficit: 5, tax: 5 }, { to: 1870, debt: 20, deficit: 7, tax: 5 }, { to: 1875, debt: 30, deficit: 5, tax: 7 }, { to: 1880, debt: 40, deficit: 4, tax: 9 }, { to: 9999, debt: 40, deficit: 3, tax: 10 }], // en % du PIB
  fifth: [[1863, 'Miji'], [1865, 'Aarin'], [1869, 'Baraka'], [1871, 'Agba'], [1873, 'Ugwu'], [1877, 'Miji'], [1879, 'Visiwani'], [1881, 'Aarin'], [9999, 'Baraka']], // le siège tournant, jusqu'à l'année
};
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
  sawnWoodPerKm: 1,       // t de planches par km (ponceaux, soutènements)
  toolsPerKm: 0.5,        // caisses d'outils par km
  terrainFactor: { plain: 1, plateau: 1, ridge: 1.2, beach: 1.3, lagoon: 3, mountain: 3, pass: 2 },
  forestFactor: 2,        // défrichement
  riverCrossing: { N: 10, Q: 3, sawnWood: 20 }, // gué aménagé ou bac à chaque traversée du fleuve
  maxWorkers: { N: 25, Q: 2 },
  // Route empierrée : calcaire et travail en plus de la piste, cantonniers payés par les Travaux publics
  pavedLimestonePerKm: 25, pavedLaborFactor: 1.5,
  pavedUpkeepPerKmMonth: 4,    // cantonniers : environ 1 N pour 25 km
  pavedDecayPerWeek: 0.02,     // sans entretien, l'empierrement s'use (de 1 à 0 en un an à budget nul) puis redevient piste
  trackUpkeepPerKmMonth: 1,    // lot D : cantonniers d'une piste (district dans son territoire, Travaux publics ailleurs)
  trackDecayPerWeek: 1 / 52,   // lot D : sans entretien, l'état d'une piste baisse de 1 à 0 en un an, puis la piste disparaît
  trackWornBelow: 0.5,         // lot D : sous cet état, la piste se voit plus pâle sur la carte
  coverageKm: 5,               // le long d'une route, l'administration porte 5 km plus loin
  // Ce qu'une voie laisse passer (conçu avec Duet le 16 décembre, repris le 24 décembre 2026) : la plus petite limite entre la voie et la pâture des bœufs, en t par an
  lanes: [1, 2, 4], laneNames: { 1: 'une voie', 2: 'deux voies', 4: 'quatre voies' },
  capacityT: { track: { 1: 34000, 2: 114000, 4: 216000 }, paved: { 1: 91000, 2: 304000, 4: 577000 } },
  pastureT: { track: 136000, paved: 364000 }, // savane humide
  relief: { ridge: 0.85, pass: 0.6, mountain: 0.4 },
  repairShare: 0.5,            // gros entretien : la moitié du travail (et de la pierre) d'une voie neuve, pour la part usée
  repairBelow: 0.95,
};

// Dotation annuelle de la commission (lot R9a ; base revue le 25 décembre 2026, décision de l'auteur) : une base de 240 000 la première année,
// 20 000 de moins chaque année, plus 20 % du PIB de l'année civile d'avant, 600 000 au plus. À partir de la 11e année (1870), un point de PIB et 40 000 de plafond de moins chaque année : plus rien en 1884 (règle de l'auteur, 28 décembre 2026). Le multiplicateur « endowment » du choix fondateur s'applique par-dessus. À l'arrivée, la caisse reçoit 240 000 (START.treasury).
const ENDOWMENT = { base: 240000, baseStep: 20000, gdpShare: 0.20, annualCap: 600000, fadeFrom: 1870, shareStep: 0.01, capStep: 40000 };
// Ancien calendrier (avant R9a) : sert aux parties d'avant et aux relevés anciens qui n'ont pas gardé leur dotation
const ENDOWMENT_LEGACY = [
  { upToYear: 5, amount: 40000 },
  { upToYear: 10, amount: 30000 },
  { upToYear: 15, amount: 15000 },
];

// Bureaux administratifs : coût mensuel et portée de couverture (km)
// staff : postes de chaque bureau, pourvus sur le marché du travail (sinon postes vacants)
const OFFICE_TYPES = {
  prefecture: { name: 'Préfecture', short: 'P', ministry: 'interior', opexMonth: 1750, staff: { D: 1, Q: 3, N: 5 }, capacity: 2000, fullKm: 8, zeroKm: 15 },
  police: { name: 'Poste de police', short: 'G', ministry: 'interior', opexMonth: 900, staff: { Q: 1, N: 6 }, capacity: 2000, fullKm: 5, zeroKm: 10 },
  // Avant-poste (R13a) : l'entretien du poste seulement (440 par mois) ; la garnison (Troupes) et la brigade des Douanes sont des
  // corps de la Défense (DEFENSE), recrutés et payés par elle. La douane du port n'est plus un bureau : c'est une brigade (DEFENSE.corps.customs)
  outpost: { name: 'Avant-poste', short: 'A', ministry: 'defense', opexMonth: 440, staff: {}, fullKm: 5, zeroKm: 10 },
  // Poste frontière (R13b) : un par pays frontalier, comme l'avant-poste (le premier) ; garnison et brigade des Douanes sont des corps de la Défense
  borderPost: { name: 'Poste frontière', short: 'F', ministry: 'defense', opexMonth: 440, staff: {}, fullKm: 5, zeroKm: 10 },
  // La caserne (25 décembre 2026) : le toit de deux compagnies de réserve ; sans elle, elles logent en ville et valent moins
  barracks: { name: 'Camp de garnison', short: 'C', ministry: 'defense', opexMonth: 120, staff: {}, noCoverage: true },
  // Services sans portée de couverture (administration minimale du cahier des charges)
  cadastre: { name: 'Bureau du cadastre', short: 'K', ministry: 'interior', opexMonth: 720, staff: { D: 1, Q: 2 }, noCoverage: true },
  civil: { name: 'État civil', short: 'E', ministry: 'interior', opexMonth: 260, staff: { Q: 1, N: 1 }, noCoverage: true, registerCells: 2 }, // enregistre la population à 2 cases (10 km)
  dispensary: { name: 'Dispensaire', short: '+', ministry: 'health', opexMonth: 610, staff: { T: 1, Q: 1, N: 2 }, capacity: 2000, noCoverage: true }, // capacity : habitants soignés (lot B)
  hospital: { name: 'Hôpital', short: 'H', ministry: 'health', opexMonth: 400, staff: { D: 1 }, noCoverage: true }, // un médecin, plus une équipe par service ouvert (officeStaff, o.wards)
  // Quai des voyageurs (BV4-7) : débarque 200 personnes par semaine au port de sa case (IMMIGRATION.passengerQuay)
  // Cadastre du district (lot C) : service continu du district, sans chantier ; il s'installe dans un bureau de l'état civil de son territoire ; noSite : ni emprise, ni pastille sur la carte
  districtCadastre: { name: 'Cadastre du district', short: 'K', ministry: 'interior', opexMonth: 260, staff: { Q: 1, N: 1 }, noCoverage: true, noSite: true },
  // Justice : la portée du tribunal est à part (JUSTICE, c.court) ; il n'administre pas le territoire
  tribunal: { name: 'Tribunal de district', short: 'J', ministry: 'justice', opexMonth: 900, staff: { D: 1, Q: 1, N: 2 }, noCoverage: true },
  peace: { name: 'Justice de paix', short: 'j', ministry: 'justice', opexMonth: 400, staff: { T: 1, N: 1 }, noCoverage: true },
  // L'inspection générale : un bureau dans la préfecture ; l'inspection du travail : un bureau par district (`dist`), chez le chef de district. Ni chantier ni pastille
  labour: { name: 'Inspection du travail', short: 'I', ministry: 'justice', opexMonth: 450, staff: { T: 1, Q: 1 }, noCoverage: true, noSite: true },
  inspection: { name: 'Inspection générale', short: 'I', ministry: 'justice', opexMonth: 650, staff: { D: 1, T: 1 }, noCoverage: true, noSite: true },
  // Office des étrangers : un bureau dans la préfecture, et un guichet au port et à chaque poste frontière (sans chantier) ; camp de réfugiés : un chantier près de la frontière
  strangers: { name: 'Office des étrangers', short: 'É', ministry: 'interior', opexMonth: 570, staff: { T: 1, Q: 2 }, noCoverage: true, noSite: true },
  wicket: { name: 'Guichet des étrangers', short: 'é', ministry: 'interior', opexMonth: 160, staff: { Q: 1 }, noCoverage: true, noSite: true },
  camp: { name: 'Camp de réfugiés', short: 'R', ministry: 'interior', opexMonth: 970, staff: { T: 1, Q: 2, N: 4 }, noCoverage: true },
  // L'Institut des statistiques : son personnel suit la population et ce qu'il trouve à embaucher (officeStaff, sim_institut.js) ; ici, au départ
  statistics: { name: 'Institut des statistiques', short: 'i', ministry: 'economy', opexMonth: 1530, staff: { T: 1, Q: 8 }, noCoverage: true },
  // Écoles : le personnel suit les classes ouvertes (officeStaff, officeOpex, sim_ecole.js) ; ici, une école pleine
  primarySchool: { name: 'École primaire', short: 'e', ministry: 'school', opexMonth: 1330, staff: { Q: 6, T: 1 }, noCoverage: true },
  lycee: { name: 'Lycée', short: 'L', ministry: 'school', opexMonth: 1330, staff: { T: 5 }, noCoverage: true },
  techSchool: { name: 'Établissement spécialisé', short: 'S', ministry: 'school', opexMonth: 3780, staff: { D: 9 }, noCoverage: true },
  prison: { name: 'Prison', short: 'O', ministry: 'justice', opexMonth: 750, staff: { Q: 1, N: 5 }, noCoverage: true },
  arrest: { name: 'Maison d’arrêt', short: 'A', ministry: 'justice', opexMonth: 400, staff: { Q: 1, N: 2 }, noCoverage: true }, // une par district : ceux qui attendent leur jugement
  passengerQuay: { name: 'Quai des voyageurs', short: 'V', ministry: 'transport', opexMonth: 500, staff: { Q: 1, N: 2 }, noCoverage: true },
};
// Administration minimale, active dès 1860 : la préfecture et le poste de police
const START_OFFICES = ['prefecture', 'police'];
// Districts : une case de 1 000 habitants, avec ou sans bourg, devient un district, qui tient les cases à 2 cases (10 km) autour ;
// une ville qui naît ensuite dans ce carré en fait partie. Un chef de district à sa tête.
// Lot A1 : le carré s'arrête au fleuve (une case est au district si elle est sur la même rive que son siège) ; caisse du district ;
// impôt sur le revenu de 2 % en plus de celui de l'État ; une boutique de marché pour 100 habitants servis.
// Lot A2 : budget présenté le 1er septembre (budgetMonth 8 = septembre), dotation aux investissements votée en octobre et versée par douzièmes,
// emprunt sur l'épargne privée (loanYears ans, au taux des obligations, mensualités au plus loanShare de l'excédent courant), réserve de trésorerie.
// La priorité que le Gouverneur donne au chef d'un district (24 décembre 2026) : elle passe la première sur la caisse, et le reste attend qu'elle soit payée
const DISTRICT_PRIORITY = { equilibre: 'Équilibre', marches: 'Marchés', logement: 'Logement', services: 'Services', routes: 'Routes', caisse: 'Garder la caisse' };
const DISTRICT = { cashMonths: 60, rateCap: 0.05, rateStep: 0.005, // le chef fixe son taux chaque janvier, sous le plafond du Gouverneur
  bot: { min: 5, max: 15, yield: 0.15, poolYield: 0.08, margin: 1.3, over: 1.15, btpKeep: 2, keep: 1.5 }, // marchés en concession : ce qu'un commerçant aisé paie d'avance (années), durée au plus, rendement voulu (commerçant, entreprise ; Épargne), ce qui se verse au moins pour un devis (et 15 % de plus que ce que coûtent vraiment les chantiers), la caisse qu'une entreprise doit avoir face au chantier, ce qu'un commerçant garde d'épargne
  minPop: 1000, radius: 2, taxRate: 0.02, peoplePerShop: 100, historyMonths: 24, safetyMargin: 1.15, waitAlertMonths: 2,
  serviceMargin: 1.1, serviceMinUnserved: 1000, serviceMaxPerKind: 10, // choix des lieux des postes de police et dispensaires (districtServiceNeeds) : au moins 1 000 habitants non servis dans une case, 10 postes de chaque sorte au plus dans le programme
   landTaxRate: 0.1, cadastrePop: 2500, cadastreStep: 250, // lot C : impôt foncier = 10 % des loyers ; un bureau du cadastre pour 2 500 habitants, il enregistre 250 habitants par mois
   roadSkipDays: 365, // lot D : un point que la piste du district n'a pas pu rejoindre (aucun tracé) n'est pas retenté avant un an
   budgetMonth: 8, loanYears: 10, loanShare: 0.5, reserveMonths: 3, reviewYears: 3,
   grantInstalments: 6, askRefusedDays: 183, serviceYearMonths: 12, // lot BV4-11 : dotation d'un bourg versée en six fois ; délai avant une nouvelle demande refusée ; mois de fonctionnement des services reçus de l'État
  // Suggestion de nom (lot 7) : syllabes courtes, riches en voyelles, d'inspiration yoruba, swahili, wolof, peule, xhosa
  syllables: { start: ['Ilé', 'Oyo', 'Ama', 'Kilo', 'Ndo', 'Saba', 'Tiwa', 'Lagu', 'Mbo', 'Ewa', 'Uzo', 'Kaya', 'Nali', 'Ifa', 'Sowa'], end: ['ra', 'wé', 'ni', 'la', 'ko', 'dé', 'mba', 'si', 'yé', 'ta', 'no', 'lé'] } };
// Revue de l'interface (fenêtre du district) : les noms que propose le secrétaire, chacun avec son sens et sa langue (jamais togolais)
// nom, langue, sens, et ce qu'en dit le secrétaire
const DISTRICT_NAMES = [
  ['Amani', 'swahili', 'la paix', 'Un havre de paix, ouvert à ceux qui viennent de loin.'],
  ['Umoja', 'swahili', 'l’unité', 'Des gens venus de partout, et une seule communauté.'],
  ['Tumaini', 'swahili', 'l’espoir', 'Pour ceux qui ont tout quitté en espérant mieux.'],
  ['Baraka', 'swahili', 'la bénédiction', 'Une terre qu’on dit bénie, pour appeler de bonnes récoltes.'],
  ['Kesho', 'swahili', 'demain', 'On y bâtit pour les enfants d’aujourd’hui.'],
  ['Njia', 'swahili', 'le chemin', 'On voudrait que toutes les pistes du pays s’y croisent.'],
  ['Nguzo', 'swahili', 'le pilier', 'Le reste du pays doit pouvoir s’appuyer sur lui.'],
  ['Jàmm', 'wolof', 'la paix', 'Une promesse de repos après une longue route.'],
  ['Teranga', 'wolof', 'l’hospitalité', 'On y reçoit l’étranger avant de lui demander son nom.'],
  ['Ndimbal', 'wolof', 'l’entraide', 'Chacun y prête ses bras à la maison du voisin.'],
  ['Alafia', 'yoruba', 'la paix et la santé', 'Le souhait qu’on fait à ceux qu’on veut voir vieillir ici.'],
  ['Ireti', 'yoruba', 'l’espérance', 'On attend beaucoup de cette terre, et on le dit.'],
  ['Ayo', 'yoruba', 'la joie', 'Un nom de fête, pour donner envie de s’y installer.'],
  ['Ola', 'yoruba', 'l’honneur', 'Ses habitants auront un nom à défendre.'],
  ['Ubuntu', 'xhosa', 'l’humanité partagée', 'On n’y est quelqu’un que grâce aux autres.'],
  ['Ithemba', 'xhosa', 'l’espoir', 'Un nom pour tenir les premières années, les plus dures.'],
  ['Ilanga', 'xhosa', 'le soleil', 'Le jour se lève sur un pays neuf.'],
  ['Imbewu', 'xhosa', 'la semence', 'Ce qu’on plante ici doit nourrir le reste du pays.'],
  ['Hakkille', 'peul', 'le bon sens', 'Une terre qu’on veut gouverner avec mesure.'],
];
// Le calendrier de la Commission (validé par l'auteur le 25 décembre 2026) : treize demandes, une à la fois, la suivante dès que la précédente est en chantier.
// Elle n'exige que ce qui ouvre quelque chose ; la date est une limite. Règles et état : sim_commission.js.
// by : [année, mois], limite à la fin de ce mois ; build : les morceaux attendus, chacun une liste de bâtiments dont un seul suffit ;
// more : ouvriers qualifiés de plus qu'au débarquement ; want : ce qu'elle demande ; opens : ce que cela ouvre ; say : sa lettre
const MANDATE = [
  { id: 'works', by: [1860, 6], build: [['hqWorks']], want: 'Le Bureau des ingénieurs', opens: 'Des équipes de 6 au lieu de 8, et plus d’équipes à la fois',
    say: 'vos chantiers avancent à vue. Nous avons envoyé de quoi bâtir un Bureau des ingénieurs : des plans, des équipes, et quelqu’un qui sait où elles vont.' },
  { id: 'quay', by: [1860, 10], build: [['jetty', 'port']], want: 'Un quai en bois', opens: '150 t déchargées par semaine, au lieu de 25 sur la plage',
    say: 'tout ce que ce pays reçoit traverse une plage, à dos d’homme. Un État commence par un quai.' },
  { id: 'skilled', by: [1860, 12], more: 10, want: 'Dix ouvriers qualifiés (Q) de plus', opens: 'Les chantiers eux-mêmes : sans un qualifié libre, ils s’arrêtent',
    say: 'vous avez {q} ouvriers qualifiés pour bâtir un pays. Vos plans sont prêts, il leur manque des mains qui sachent les lire.' },
  { id: 'commerce', by: [1861, 3], build: [['hqCommerce']], want: 'Le Bureau du commerce', opens: 'Les commandes spéciales, la réserve, les accords commerciaux',
    say: 'vous achetez ce que les navires apportent. Un Bureau du commerce commanderait ce dont vous avez besoin.' },
  { id: 'finance', by: [1861, 6], build: [['hqFinance']], want: 'L’Hôtel des finances', opens: 'Des Finances à pleine capacité, donc un impôt qui rentre mieux',
    say: 'les matériaux de votre Hôtel des finances ont fait le voyage avec vous. Une part de l’impôt se perd encore, faute de bureaux pour le lever.' },
  { id: 'foreign', by: [1861, 12], build: [['hqForeign']], want: 'Le Bureau des relations extérieures', opens: 'Vendre, acheter, emprunter à l’étranger ; plusieurs missions',
    say: 'vous n’avez qu’un envoyé, et il ne peut que regarder. Un pays qui vend a des gens pour signer.' },
  { id: 'institute', by: [1862, 3], build: [['statsInstitute']], want: 'L’Institut des statistiques', opens: 'Les pages de chiffres : produits, emploi, prix, revenus',
    say: 'combien de bras, combien de sacs, à quel prix ? Vos réponses changent d’un courrier à l’autre. Faites compter.' },
  { id: 'research', by: [1862, 12], build: [['hqResearch'], ['hqAgriculture', 'hqIndustry', 'hqMines']], want: 'La recherche, et un ministère de filière au choix', opens: 'Les programmes de recherche de cette filière',
    say: 'nous ne vous imposons pas un métier. Choisissez une filière, donnez-lui un ministère, et des gens pour l’améliorer.' },
  { id: 'school', by: [1863, 12], build: [['primarySchool']], want: 'Une école primaire', opens: 'Le lycée, et un jour des ouvriers qualifiés nés ici',
    say: 'vos ouvriers qualifiés viennent tous d’ailleurs, et beaucoup repartent. Une école vous en donnerait qui restent.' },
  { id: 'outpost', by: [1864, 12], build: [['outpost']], want: 'Un avant-poste au nord', opens: 'Les postes frontière et les garnisons',
    say: 'votre frontière du nord est une ligne sur une carte. Mettez-y des hommes avant qu’un autre le fasse.' },
  { id: 'abroad', by: [1865, 12], want: 'Un comptoir à l’étranger', opens: 'Un délégué sur place, qui signe seul les petits contrats',
    say: 'un pays que personne ne représente est représenté par ses retards. Ouvrez un comptoir, où vous voudrez.' },
  { id: 'reserve', by: [1866, 12], build: [['reserveAgency'], ['reserveStore_food']], want: 'Une réserve de vivres', opens: 'De quoi tenir une mauvaise récolte, ou la guerre d’un voisin',
    say: 'une mauvaise récolte, une guerre chez un voisin, et vos greniers seraient vides. Remplissez-en un avant d’en avoir besoin.' },
  { id: 'court', by: [1871, 12], build: [['tribunal']], want: 'Un tribunal', opens: 'Des juges à la place du préfet ; la prison, avec un ministère de la Justice',
    say: 'un préfet qui juge seul juge vite, et rarement bien. Il faut un tribunal à ce pays.' },
];
// Ce qu'un ministère fusionné ne peut pas faire tant que son portefeuille n'a pas de siège (les fonctions bloquées)
const BLOCKED_WITHOUT_HQ = {
  works: 'plus de 16 N et 3 Q de personnel de chantier ; les équipes de 6 ouvriers (8 sans siège)',
  foreign: 'les missions autres que la prospection libre (vente, achat, crédit, accord) ; plus d’une mission à la fois ; le corps diplomatique',
  research: 'les programmes de recherche (seule la pratique fait avancer les améliorations)',
  commerce: 'les commandes spéciales (pas de stock de précaution : on reste fragile) ; les accords commerciaux attendent aussi les Relations extérieures',
  industry: 'les programmes de recherche des ateliers et des usines (bois, briques, fer, outils, savon, tissu…)',
  mines: 'les programmes de recherche des carrières et des mines',
  agriculture: 'les programmes de recherche des champs, des ranchs, des palmeraies, des pêcheries et des forêts',
};
// Un programme de recherche demande le ministère de la Recherche ET le siège du ministère de tutelle de la filière

// ---------- Budget de fonctionnement des ministères (OPEX) ----------
// staff : postes permanents payés au salaire de référence ; offices : bureaux sur le territoire ; carts : charretiers
// effect : ce qu'un budget insuffisant dégrade (part financée f entre 0 et 1)
const MINISTRY_OPEX = {
  finance:  { label: 'Trésor et perception de l’impôt (la douane est une brigade de la Défense)', staff: { D: 1, Q: 1 }, offices: true, effect: 'Perception de l’impôt', floor: 0.7 },
  works:    { label: 'Bureau des ingénieurs, corps des ouvriers et camps laissés', staff: { D: 1, Q: 2 }, corps: true, camps: true, effect: 'Productivité des chantiers', floor: 0.5 },
  interior: { label: 'Préfecture, postes de police, cadastre, état civil et immigration', offices: true, immigration: true, effect: 'Portée de l’administration', floor: 0 },
  health:   { label: 'Hôpitaux, et dispensaires hors des districts', offices: true, effect: 'Soins', floor: 0 },
  justice:  { label: 'Ministère, tribunaux, inspections et prison', staff: { D: 1, Q: 1 }, offices: true, effect: 'Affaires jugées', floor: 0 },
  school:   { label: 'Ministère, écoles et bourses', staff: { Q: 1, N: 1 }, offices: true, training: true, effect: 'Classes tenues', floor: 0 },
  foreign:  { label: 'Corps diplomatique', diplomats: true, effect: 'Missions', floor: 0 },
  defense:  { label: 'Corps de la Défense : douanes, gardes-pêche, gardes forestiers, gendarmerie, armée de terre', defense: true, effect: 'Effectifs en poste (le plafond d’effectifs et les besoins sont à l’État des forces)', floor: 0 },
  commerce: { label: 'Bureau des importations et des marchés', staff: { Q: 1 }, effect: 'Importations et marchés', floor: 0 },
  agriculture: { label: 'Ministère (les gardes-pêche et les gardes forestiers sont des corps de la Défense)', effect: 'Notes et rapports', floor: 0 },
  economy:  { label: 'Ministère, et Institut des statistiques', staff: { Q: 2 }, offices: true, effect: 'Relevés de l’Institut', floor: 0 },
  mines:    { label: 'Service des mines', effect: 'Notes et rapports', floor: 0 },
  industry: { label: 'Bureau de l’industrie', staff: { Q: 1 }, effect: 'Suivi des ateliers', floor: 0 },
  holdings: { label: 'Bureau de la veille économique', staff: { Q: 1 }, effect: 'Suivi des entreprises publiques', floor: 0 },
  transport: { label: 'Charretiers, dockers et entretien des ports', carts: true, ports: true, effect: 'Suivi des ports, des navires et des stocks', floor: 0 },
};
// Lot R8 : l'administration achète des biens avec une part de son fonctionnement (l'archive : 8 %, ici 20 %), répartie entre ces biens
const ADMIN_CONSUMPTION = { share: 0.20, goods: { furniture: 0.4, clothes: 0.3, sawnWood: 0.3 } }; // des meubles et des uniformes (25 décembre 2026)
const BUDGET = {
  maxShare: 1.5,              // curseur : de 0 à 150 % du besoin
  underfundedBelow: 0.8,      // sous ce seuil, la confiance du ministre baisse chaque semaine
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
// Lot R8 : les deux autres plafonds annuels des Finances, aux mêmes trois modes (l'archive n'en donnait pas les valeurs : « sans plafond »).
// Valeurs de départ : de quoi ne pas gêner une partie normale (un programme d'une équipe coûte ~22 000 à 43 000 sur un à deux ans ;
// 1 000 caisses d'outils coûtent 25 000).
const RESEARCH_CAP = { name: 'Recherche', mode: 'absolute', absolute: 100000, publicShare: 0.1, gdpShare: 0.05 };
const RESERVE_CAP = { name: 'Réserve stratégique nationale', mode: 'absolute', absolute: 50000, publicShare: 0.05, gdpShare: 0.02 };
// Lot R8, partie 4 : la réserve stratégique nationale (docs/RESERVE_STRATEGIQUE.md)
const RESERVE = {
  maxTargetWeeks: 26,        // cible par bien : de 0 à 26 semaines de consommation du pays
  bidOver: 1.05,             // elle offre 5 % de plus que la bourse, pour passer avant les autres acheteurs
  shortWeeks: 2,             // un bien manque déjà (pas d'achat, déblocage) sous 2 semaines de consommation libre du pays
  stopWeeks: 2,              // le déblocage s'arrête 2 semaines après la fin de la condition
  notFoundWeeks: 13,         // introuvable 3 mois : dossier d'importation spéciale au Gouverneur
  storageLossMonth: { food: 0.01 }, // pertes de stockage par mois (vivres), sans rotation
  storeDistance: 4,          // un entrepôt de réserve se bâtit à 4 cases au plus du port (le sud)
  startTargets: { tools: 0, food: 0 }, // biens suivis au départ (cible 0 : à régler)
};
const WORKS_CAP_MODES = { absolute: 'Valeur absolue', publicShare: 'Part des dépenses publiques', gdpShare: 'Pourcentage du PIB' };
// Arrêt des chantiers quand la trésorerie est vide (avant l'ouverture de la dette locale) : du premier au dernier
const STOP_ORDER = ['economy', 'school', 'industry', 'mines', 'holdings', 'agriculture', 'health', 'commerce', 'transport', 'foreign', 'justice', 'works', 'defense', 'governor', 'interior', 'finance'];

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

// ---------- L'épargne commune (sim_epargne.js, 22 décembre 2026) ----------
const POOL = {
  months: 3,              // réserve de sécurité : mois de revenu des habitants, jamais prêtés (loi sur les finances)
  rampMonths: 24,         // une partie antérieure la remplit en deux ans
  // L'ordre des placements, du plus sûr au plus risqué (Charles, 27 décembre 2026) : la part de ce que possède l'Épargne que chaque rang ne dépasse pas. Personne n'a de droit de tirage
  ranks: {
    short: { max: 0.2, name: 'Court terme, un an au plus', safe: 'l’argent revient vite' },
    sci: { max: 0.3, name: 'Maisons livrées et marchés en concession', safe: 'des familles et des marchands paient chaque mois' },
    long: { max: 0.25, name: 'Obligations longues', safe: 'des comptes en ordre, et une prime selon le risque' },
    firms: { max: 0.2, name: 'Prêts aux sociétés', safe: 'leurs murs en garantie' },
    shares: { max: 0.15, name: 'Participations', safe: 'seulement des sociétés qui gagnent' },
  },
  trade: 0.5,             // un seul métier ne prend pas plus de la moitié de ce qu'elle prête aux sociétés (Charles, 28 décembre 2026) : en 1873, les ranchs prenaient tout, et tous les autres dossiers étaient refusés
  one: 0.1, big: 0.2, least: 15000, // sur un même emprunteur ; l'État ou l'Office du logement ; un petit emprunteur passe toujours jusqu'à cette somme
  levyDays: 30,           // un mois de souscription
  longSpread: 0.005,      // une levée de plus de 5 ans : un demi-point de plus
  idleShare: 0.4,         // part de l'argent qui dort qu'une entreprise ou une société place dans une levée
  keep: 40,
  dividend: 0.5,          // part du bénéfice après impôt versée aux épargnants
  equity: 0.1,            // fonds propres à garder, en part des dépôts : en dessous, pas de dividende
  intl: { rate: 0.055, relMin: 45, gdpShare: 0.06 }, // levée internationale : taux, relation minimale, ce que le plus gros prêteur met au plus (part du PIB)
};

// ---------- Audit de la monnaie (Finances) ----------
// Chaque semaine et chaque mois : somme des comptes = somme précédente + or entré − or sorti. Au-delà de la tolérance, l'écart s'affiche.
const AUDIT = { tolerance: 1, months: 24 };

// ---------- Loyauté des ministères et mécontentement ----------
// La confiance de chaque ministre envers le Gouverneur (23 décembre 2026, à la place de la loyauté), de 0 à 100. Elle revient doucement vers 50.
// Le joueur ne lit pas de points, mais un avis et sa raison.
const LOYALTY = { start: 55, commander: 70, refuse: 8, postpone: 2, warnBelow: 30, rest: 50, drift: 0.2,
  follow: 3, filed: 3, full: 6, goal: 3, goalMax: 9, pause: 4, cut: 8, back: 4, // note suivie, note classée, budget accordé en entier, objectif atteint, chantiers en pause, budget baissé, budget remonté
  high: 65, low: 35, late: { mid: 7, low: 21 },  // une dépêche urgente : tout de suite, une semaine ou trois semaines après, selon la confiance
  pad: 0.25, padBelow: 40,                       // sous 40, il gonfle ses demandes, jusqu'à 25 %
  thinks: 20, quits: 5, vacantDays: 30, vacant: 0.85, talk: 12, talkDays: 365 };
const TRUST_WORDS = [[70, 'entière'], [55, 'bonne'], [40, 'correcte'], [25, 'fragile'], [0, 'presque perdue']];
const DOSSIER = { postponeWeeks: 4, cooldownAcceptWeeks: 8, cooldownRefuseWeeks: 12 };

// role : ce que fait le bureau, affiché en tête de son volet
const BUREAUS = [
  { id: 'construction', name: 'Chantiers', group: 'Construction', role: 'Toute la construction du territoire.' },
  { id: 'governor', name: 'Gouverneur', group: 'Institutions', role: 'Mandat, registre, décisions et rapports.' },
  { id: 'council', name: 'Conseil', group: 'Institutions', role: 'Neuf sièges, deux sessions par an.' },
  { id: 'commission', name: 'Commission', group: 'Institutions', role: 'Un rapport en novembre, un avis en décembre, la dotation au bout.' },
  { id: 'exchange', name: 'Bourse', group: 'Institutions', role: 'Une direction par marché, payée par la commission.' },
  { id: 'districts', name: 'Districts', group: 'Institutions', role: 'Une direction par district, son chef, votre consigne.' },
  { id: 'finance', name: 'Finances', group: 'Ministères', role: 'Trésor, recettes et dépenses.' },
  { id: 'economy', name: 'Économie', group: 'Ministères', role: 'Plan et Stratégie : les flux réels du pays.' },
  { id: 'commerce', name: 'Commerce', group: 'Ministères', role: 'Importations, commerçants, marchés et réserve.' },
  { id: 'transport', name: 'Transports', group: 'Ministères', role: 'Les ports, les navires et les stocks.' },
  { id: 'industry', name: 'Industrie', group: 'Ministères', role: 'Les ateliers : sciage, briques, savon, charbon de bois, fer, outils.' },
  { id: 'mines', name: 'Mines', group: 'Ministères', role: 'Carrières, mines de fer et prospection du sous-sol.' },
  { id: 'holdings', name: 'Veille économique', group: 'Ministères', role: 'Les entreprises publiques et les parts de l’État.' },
  { id: 'interior', name: 'Intérieur', group: 'Ministères', role: 'La population, le logement, l’immigration, les bureaux de l’État.' },
  { id: 'works', name: 'Travaux publics', group: 'Ministères', role: 'Les chantiers publics, les voies, les eaux.' },
  { id: 'health', name: 'Santé', group: 'Ministères', role: 'Santé publique.' },
  { id: 'agriculture', name: 'Agriculture', group: 'Ministères', role: 'Terres et production agricole.' },
  { id: 'defense', name: 'Défense', group: 'Ministères', role: 'Milice et sécurité.' },
  { id: 'foreign', name: 'Relations extérieures', group: 'Ministères', role: 'Missions et relations avec les voisins.' },
  { id: 'research', name: 'Recherche', group: 'Ministères', role: 'Toutes les améliorations techniques et les programmes de recherche.' },
  { id: 'justice', name: 'Justice', group: 'Ministères', role: 'Tribunaux, inspections et prison.' },
  { id: 'school', name: 'Instruction publique', group: 'Ministères', role: 'Écoles, techniciens et diplômés.' },
];
// Ordre de la colonne de gauche (lot R14b) : chaque ministère sous celui qui le porte (MINISTRY_HQ.hosts), en retrait ;
// BUREAUS garde son ordre (le tirage des ministres le suit).
const MINISTRY_MENU_ORDER = ['finance', 'works', 'economy', 'holdings', 'industry', 'mines', 'agriculture', 'research', 'commerce', 'transport', 'interior', 'justice', 'school', 'health', 'defense', 'foreign'];
const BUREAU_TABS =['Résumé exécutif', 'OPEX', 'CAPEX', 'Réformes'];

// ================= Objectifs annuels (gouvernement, lot 2 de la consigne v3) =================
// Le 1er octobre, la partie s'arrête sur l'écran des objectifs de l'année suivante : chaque ministre propose ses objectifs
// (tirés de ses recommandations), son ministère la marche à suivre (chantiers et autres étapes), puis vient le programme de
// l'année face au plafond des Travaux publics. D'octobre à décembre, on prépare ; les chantiers démarrent le 1er janvier.
// La session budgétaire (sim_session.js) : [mois, jour] ; council : l'année où le conseil commence à donner son avis, puis à voter
const SESSION = {
  asks: [8, 1], framing: [9, 1], wanted: [10, 1], councilDay: [9, 25],
  spare: 0.05,            // réserve pour imprévus, part des recettes et de la dotation
  growth: 0.03,           // un ministère demande un peu plus que son besoin d'aujourd'hui
  slack: 0.1,             // un ministère servi en entier peut dépasser son montant de 10 %
  hurt: 0.2,              // une coupe de plus de 20 % coûte de la confiance
  worksMargin: 0.05,      // les chantiers votés, plus 5 %
  labourShare: 0.35,      // part des salaires dans le coût d'un chantier : le corps des ouvriers ne se compte pas deux fois
  levyYear: 2,            // l'emprunt de l'année : au plus deux fois ce qu'une levée peut réunir aujourd'hui
  gesture: 0.1,           // un geste vers le conseil : un dixième des chantiers
  council: { avis: 1865, vote: 1872 },
  seats: { terre: { m: ['agriculture'], what: 'les champs' }, atelier: { m: ['industry'], what: 'les ateliers' }, commerce: { m: ['commerce', 'transport'], what: 'le port et les marchés' }, capital: {}, travail: {},
    savoir: { m: ['school', 'health', 'justice'], what: 'l’école, la santé et la justice' }, foi: { m: ['interior'], what: 'l’accueil des arrivants' }, districts: {}, armee: { m: ['defense'], what: 'les garnisons' } },
};
// Les budgets votés en octobre à côté des ministères (23 décembre 2026) : chacun a son défenseur. Le montant voté est un plafond : le joueur le baisse et le remonte
// librement jusqu'au voté ; au-dessus, une rallonge dit d'où vient l'argent.
const BUDGET_LINES = {
  works: { name: 'Chantiers publics', ministry: 'works', who: 'Travaux publics', what: 'ce que coûtent les chantiers de tous les ministères' },
  entOpex: { name: 'Entreprises publiques : exploitation', ministry: 'holdings', who: 'Veille économique', what: 'les subventions aux entreprises en perte' },
  entCapex: { name: 'Entreprises publiques : agrandissements', ministry: 'holdings', who: 'Veille économique', what: 'ce que le Trésor apporte quand leur caisse ne suffit pas' },
  research: { name: 'Recherche', ministry: 'research', who: 'Recherche', what: 'les salaires des équipes et les biens des essais' },
  reserve: { name: 'Réserve stratégique', ministry: 'commerce', who: 'Agence de la réserve', what: 'les stocks achetés, produit par produit' },
};
// Les secrétaires (24 décembre 2026, décision de l'auteur) : le budget se lit en quatre groupes de ministères. Un secrétaire, choisi parmi les ministres du groupe,
// propose le partage de l'enveloppe de son groupe ; le Gouverneur valide. Les Finances restent à part, pour pouvoir dire non aux quatre.
const SECRETARIES = {
  productivity: { name: 'Productivité', short: 'à la Productivité', mins: ['economy', 'industry', 'mines', 'agriculture', 'commerce', 'transport', 'works', 'research', 'holdings', 'exchange'] },
  human: { name: 'Capital humain', short: 'au Capital humain', mins: ['school', 'health'] },
  security: { name: 'Sécurité et relations extérieures', short: 'à la Sécurité et aux Relations extérieures', mins: ['defense', 'foreign'] },
  politics: { name: 'Affaires politiques', short: 'aux Affaires politiques', mins: ['interior', 'justice', 'districts', 'governor', 'council', 'commission'] },
};
const SECRETARY = { from: 2, bias: 40, skill: 6, crew: { T: 1, Q: 1, N: 2 } }; // deux ministres au moins dans le groupe ; points de faveur pour son propre ministère, moins sa compétence ; le personnel d'un secrétariat : un T vient toujours avec son Q et ses deux N (auteur)
const BUDGET_RULES = {
  lossMonths: 6,          // exploitation : six mois des pertes d'aujourd'hui
  round: 500,
  reserveWeeks: { food: 8, tools: 6 }, reserveDefault: 4, // ce que l'agence vise pour un produit nouveau, en semaines de consommation
  pauseDays: 30,          // ralentir un ministère : ses chantiers s'arrêtent un mois
  noteMonths: 9, backMonths: 18, // les Finances proposent de baisser sous 9 mois d'autonomie, de remonter au-dessus de 18
  cut: 0.3,               // la baisse qu'elles proposent, sur ce qui reste à dépenser
};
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
  mandate:      { name: 'Demande de la Commission', ministry: 'foreign', sense: 'done' }, // une étape du calendrier sans bâtiment (le comptoir)
};

// Lot R11 : les ministères en données. Un ministère = ses directions ; une direction = ses pages ; une page = ses parties, lues l'une sous l'autre
// comme un dossier. Une partie est le titre d'une section de la vue du ministère, « ministère:titre » (la section d'un autre ministère), ou « @… » :
// @kpis, @dossiers, @totals, @opex, @capex, @reforms, ou @fn:nom[:argument] (SEC_FN, ui_secretariats.js). Une direction à une seule page garde
// le nom de la direction. Une page n'est jamais découpée en plusieurs : pour en ajouter une, l'écrire ici (ui_bureaux.js, secretariatPage, la montre).
const MINISTRY_HEAD = ['@kpis', '@dossiers', '@totals'];
// Une branche : ses sites et pourquoi ils s'arrêtent, ce qu'il manque au pays, de quoi bâtir (ui_filieres.js) ; l'Agriculture a une page propre à chaque branche
const directionEntry = (m, d) => [d.name, [[d.name, [{ agroforestry: '@fn:forestPage', farms: '@fn:farmPage', livestock: '@fn:ranchPage', fisheries: '@fn:fishPage' }[d.id] || '@fn:branchPage:' + m + ':' + d.id]]]];
const BRANCH_HEAD = ['@fn:branchHead', '@fn:askList', '@fn:branchSummary'];
const MINISTRIES = {
  finance: [
    ['Secrétariat général', [['Résumé', ['@fn:finRecs', '@dossiers', '@fn:treasuryDefault', '@fn:finSummary']]]],
    ['Comptes du Trésor', [['Comptes', ['@fn:tresPage']]]],
    ['Trésorerie', [['Trésorerie', ['@fn:finTreasury']]]],
    ['Or et balance des paiements', [['Balance des paiements', ['@fn:finBop']]]],
    ['Budget', [['Année exécutée', ['@fn:finYear']], ['Recettes', ['@fn:finIn']], ['Dépenses', ['@fn:finOut']], ['Par ministère', ['@fn:finMinistries']]]],
    ['Dette', [['Endettement public', ['@fn:debtTable']], ['Dette de l’État', ['@fn:finDebt']], ['Levées internationales', ['@fn:intlLevies']]]],
    ['Épargne populaire', [['Bilan', ['@fn:poolBilan']], ['Ordre des placements', ['@fn:poolRanks']], ['Compte de résultat', ['@fn:poolResult']], ['Obligations', ['@fn:poolBondsPage']], ['Crédits', ['@fn:poolCredits']], ['Participations', ['@fn:poolStakes']], ['Appel à projets', ['@fn:poolCall']], ['Engagements', ['@fn:poolDebts']]]],
    ['Fiscalité et douanes', [['Impôts et douane', ['@fn:finTaxes']]]],
    ['Fonction publique', [['Personnel des ministères', ['@fn:civilService']]]],
  ],
  economy: [
    ['Secrétariat général', [['Résumé', ['@fn:ecoSummary', '@dossiers']]]],
    ['Programmes', [['Programmes', ['@fn:programmes']]]],
    ['Filières', [['Filières', ['@fn:chainsPage']], ['Incitations', ['@fn:incentPage']], ['Lots en concession', ['@fn:blocPage']]]],
    ['PIB', [['Croissance', ['@fn:gdp']], ['Producteurs', ['@fn:gdpDetail']]]],
    ['Emploi', [['Vue d’ensemble', ['@fn:empOverview']], ['Par employeur et par secteur', ['@fn:empEmployers']], ['Services de la ville', ['@fn:urbanPage']]]],
    ['Production et prix', [['Bilan par bien', ['@fn:goodsBalance']], ['Prévision de la demande', ['@fn:forecast']], ['Chaîne de prix', ['@fn:priceChain']], ['Structure des coûts', ['@fn:costStructure']]]],
    ['Ménages', [['Niveau de vie', ['@fn:living']], ['Panier d’une famille', ['@fn:basket']], ['Ce que dépensent les ménages', ['@fn:homes']], ['Salaires et prix', ['@fn:wagesPrices']], ['Alimentation', ['@fn:food']], ['Indice des prix', ['finance:Indice des prix']]]],
    ['Secteur privé', [['Sociétés', ['@fn:pvtFirms']], ['Demandes de prêt', ['@fn:pvtLoans']], ['Projets du privé', ['@fn:pvtWhere']], ['Créations et faillites', ['@fn:pvtLife']]]],
    ['Institut', [['L’Institut des statistiques', ['@fn:institute']], ['Séries', ['@fn:series']]]],
  ],
  commerce: [
    ['Produits', [['Produits', ['@fn:productsPage']]]],
    ['Secrétariat général', [['Résumé', MINISTRY_HEAD]]],
    ['Imports et exports', [['Imports et exports', ['@fn:tradeBoard']]]],
    ['Importations', [['Commande spéciale', ['@fn:specialOrder']], ['Qui importe', ['@fn:importers']], ['Routes', ['Routes']], ['Politique commerciale', ['@fn:tradePolicy']]]],
    ['Réserve stratégique', [['Réserve stratégique', ['@fn:reserve']]]],
    ['Marché intérieur', [['Districts', ['@fn:districtsTrade']], ['Prix du pays', ['@fn:countryPrices']]]],
    ['Contrats', [['Contrats', ['@fn:stateContracts', 'Accords commerciaux']], ['Pénalités', ['@fn:penalties']], ['Archive', ['@fn:contractArchive']]]],
  ],
  transport: [
    ['Secrétariat général', [['Résumé', ['@fn:trSummary']]]],
    ['Ports', [['Ports', ['@fn:ports']]]],
    ['Manutention', [['Manutention', ['@fn:quayBoard']]]],
    ['Navires', [['Navires', ['@fn:shipsPage']]]],
    ['Fleuve et rail', [['Fleuve et rail', ['@fn:waterRail']]]],
    ['Agence du fleuve', [['Agence du fleuve', ['@fn:riverAgency']]]],
    ['Stocks', [['Stocks', ['@fn:stocksPage']], ['Entreposage', ['@fn:storagePage']]]],
  ],
  industry: [['Secrétariat général', [['Résumé', BRANCH_HEAD]]], ['Ateliers et Chantiers', [['Commandes', ['@fn:ateliers']], ['Fondateurs', ['@fn:founders']]]], ...DIRECTIONS.industry.map(d => directionEntry('industry', d))],
  mines: [
    ['Secrétariat général', [['Résumé', BRANCH_HEAD]]],
    ...DIRECTIONS.mines.map(d => directionEntry('mines', d)),
    ['Prospection', [['Prospection', ['@fn:prospectPage']]]],
  ],
  holdings: [
    ['Secrétariat général', [['Résumé', ['@fn:holdSummary', '@dossiers']]]],
    ['Entreprises publiques', [['Entreprises publiques', ['@fn:holdings']], ['Holdings', ['@fn:holdTree']]]],
    ['Participations', [['Participations', ['@fn:stakes']], ['Pactes de fournisseurs', ['@fn:pactPage']]]],
    ['Comptes annuels', [['Comptes annuels', ['@fn:accounts']]]],
    ['Restructuration', [['Diagnostic et mesures', ['@fn:restr']], ['Plan d’ensemble', ['@fn:chainPlan']], ['Sociétés de district', ['@fn:groupPage']]]],
    ['Capital', [['Dividende et caisse', ['@fn:capitalPolicy']], ['Ouverture du capital', ['@fn:shares']]]],
    ['Friches', [['Friches', ['@fn:holdingsFriches']]]],
  ],
  works: [
    ['Secrétariat général', [['Résumé', ['@fn:worksSummary']]]],
    ['Office de construction', [['Office de construction', ['@fn:officeWorks']]]],
    ['Entreprises', [['Appels d’offres', ['@fn:btpPage']], ['Règles', ['@fn:worksRules']], ['Entreprises de travaux', ['@fn:worksFirms']], ['Financement', ['@fn:worksMoney']], ['Archives', ['@fn:tenderBook']]]],
    ['Routes', [['Routes', ['@fn:roads']]]],
    ['Eaux', [['Eaux', ['@fn:waters']]]],
    ['Corps des ouvriers', [['Effectif', ['@fn:corps']], ['Lieux de travail', ['@fn:corpsWhere']], ['Semaine par semaine', ['@fn:corpsWeeks']]]],
  ],
  interior: [
    ['Secrétariat général', [['Résumé', ['@fn:intSummary']]]],
    ['Population et statistiques', [['Groupes', ['@fn:popGroups']], ['Démographie', ['@fn:demography']], ['Répartition des habitants', ['@fn:residence']]]],
    ['Logement', [['Logement', ['@fn:housingStats']]]],
    ['Office du logement', [['Programme de l’année', ['@fn:officePlan']], ['Calendrier et fournisseurs', ['@fn:officeCal']], ['Actifs', ['@fn:officeAssets']], ['Bilan et dettes', ['@fn:officeDebts']], ['Flux financiers', ['@fn:officeFlow']], ['Terrains et caisse', ['@fn:housingOffice']]]],
    ['Administration territoriale', [['Bureaux', ['@fn:offices']], ['Camps', ['@fn:camps']]]],
    ['Police', [['Les faits et les agents', ['@fn:policePage']], ['Affaire par affaire', ['@fn:policeCases']]]],
    ['Immigration', [['Attractivité', ['@fn:attract']], ['Pays', ['@reforms']]]],
    ['Réfugiés', [['Leurs lieux de vie', ['@fn:refugeesWhere']], ['Office des étrangers', ['@fn:refugeesOffice']], ['Camps de réfugiés', ['@fn:refugeesCamps']], ['Arrivées', ['@fn:refugeesYears']]]],
  ],
  foreign: [
    ['Nos besoins', [['Nos besoins', ['@fn:needsPage']]]],
    ['Secrétariat général', [['Résumé', MINISTRY_HEAD], ['Comptes rendus', ['Comptes rendus des missions']]]],
    ['Nos postes', [['Nos postes', ['@fn:postList']], ['Un poste', ['@fn:postPage']]]],
    ['Les pays', [['La fiche', ['@fn:placePage']], ['Sa vie', ['@fn:lifePage']], ['Côte à côte', ['@fn:sideBySide']], ['Les prix du dehors', ['@fn:outsidePrices']], ['Transit vers Irin', ['@fn:transit']]]],
    ['Ceux qui s’installent chez nous', [['Demandes et comptoirs', ['@fn:guestPage']], ['Maisons de commerce', ['@fn:houses']]]],
    ['Missions', [['Préparer une mission', ['@fn:missionPage']], ['Missions', ['Missions en cours', '@fn:archiveMissions']]]],
    ['Offres', [['Offres', ['Offres rapportées par les missions', '@fn:archiveOffers']]]],
  ],
  agriculture: [['Secrétariat général', [['Résumé', BRANCH_HEAD]]], ...DIRECTIONS.agriculture.map(d => directionEntry('agriculture', d)), ['Reboisement', [['Reboisement', ['@fn:reforest']]]]],
  research: [
    ['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@fn:researchBoard', '@totals']]]],
    ['Arbres', [['Prochaine marche', ['@fn:researchNext']], ...RESEARCH_SECTORS.map((sec, i) => [sec, ['@fn:researchSector:' + i]])]],
  ],
  justice: [
    ['Secrétariat général', [['Résumé', ['@fn:justiceSummary', '@dossiers', '@totals']]]],
    ['Tribunaux', [['Tribunaux', ['@fn:justiceCourts']]]],
    ['Affaires', [['En cours', ['@fn:justiceOpen']], ['Jugées', ['@fn:justicePast']]]],
    ['Droits', [['Droits', ['@fn:justiceRights']]]],
    ['Direction pénitentiaire', [['Prisons et détenus', ['@fn:jail']]]],
    ['Inspection générale', [['Les ministères', ['@fn:inspectGeneral']]]],
    ['Inspection du travail', [['Les employeurs', ['@fn:inspectLabour']]]],
  ],
  school: [
    ['Secrétariat général', [['Résumé', ['@fn:schoolSummary', '@dossiers', '@totals']]]],
    ['Écoles et élèves', [['Classe par classe', ['@fn:schoolClasses']], ['Les écoles', ['@fn:schoolList']], ['Ce qu’il faut bâtir', ['@fn:schoolEfforts']], ['La loi', ['@fn:schoolLawPage']], ['Les promotions', ['@fn:schoolYears']]]],
    ['Techniciens et diplômés', [['Établissement spécialisé', ['@fn:techSchool']], ['Étudier à l’étranger', ['@fn:abroad']], ['Professeurs envoyés', ['@fn:coop']], ['Le vivier', ['@fn:graduates']]]],
  ],
  health: [
    ['Secrétariat général', [['Résumé', ['@fn:healthSummary', '@dossiers', '@totals']]]],
    ['Paludisme', [['Zones touchées', ['@fn:malaria']], ['La quinine', ['@fn:quinine']]]],
    ['Hôpitaux', [['Les hôpitaux', ['@fn:hospitals']]]],
    ['Dispensaires', [['District par district', ['@fn:dispensaries']]]],
    ['Médecine', [['Ce qu’on apprend', ['@fn:medSteps']]]],
    ['Archives', [['Année par année', ['@fn:healthYears']]]],
  ],
  defense: [
    ['Secrétariat général', [['Résumé', MINISTRY_HEAD], ['État des forces', ['@fn:defenseForces']], ['Détachements', ['@fn:defensePosts']], ['Notes annuelles', ['@fn:defenseNotes']]]],
    ['Ressources humaines militaires', [['Commandants', ['@fn:defenseHr']]]],
    ['Douanes', [['Douanes', ['@fn:defenseCorps:customs']]]],
    ['Gardes-pêche', [['Gardes-pêche', ['@fn:defenseCorps:fishing']]]],
    ['Gardes forestiers', [['Gardes forestiers', ['@fn:defenseCorps:forest']]]],
    ['Gendarmerie', [['Gendarmerie', ['@fn:defenseCorps:gendarmes']]]],
    ['Armée de terre', [['L’armée', ['@fn:army']], ['Camps et réserves', ['@fn:armyStores']], ['Implantation', ['@fn:defenseCorps:troops']], ['Frontière', ['@fn:borderPage']]]],
  ],
};

// ================= Conseil local et lois (22 décembre 2026) =================
// Neuf sièges, deux sessions par an ; l'opinion d'un siège = intérêt × situation de sa couche + relation avec le Gouverneur (sim_council.js)
const COUNCIL = {
  years: { avis: 1865, vote: 1873 },   // la tutelle exige un avis du conseil, puis son vote
  // Une session : ouverture des travaux, sortie du programme (texte figé), vote ; [mois de 0 à 11, jour]
  sessions: [{ label: 'avril', open: [1, 1], prog: [2, 15], vote: [3, 5] }, { label: 'octobre', open: [7, 1], prog: [8, 15], vote: [9, 5] }],
  steps: 3,                            // démarches par session, tous sujets confondus
  letters: 4,                          // lettres au plus par sujet
  termYears: 4,
  startRel: 65, revokedRel: 20,        // relation d'un siège dont le Gouverneur nomme le membre ; après une révocation
  rest: 50, restNamed: 70,             // la relation y revient d'un point par mois ; Districts et Armée : vous nommez leurs gens
  perVolet: 30, perLaw: 40,            // bornes de l'intérêt
  situation: [1, 1.5, 2], relDiv: 2.5, // calme, tendu, grave ; relation : (relation − 50) ÷ 2,5, soit −20 à +20
  sure: 25, lean: 8,                   // au-delà de 25 : acquis ou opposé ; de 8 à 25 : plutôt ; en dessous : hésitant
  rel: { kept: 10, clause: 6, audience: 3, silence: -3, ignored: -6, decree: -10, broken: -20, support: 6, oppose: -6 },
  move: { audience: 6, pledge: 12 },   // ce qu'une démarche ajoute à l'opinion sur ce sujet
  pledgeDays: 365, brokenDays: 730, lawDays: 365, askDays: 730,
  wish: 8,                             // gain à partir duquel un siège demande un changement
  advised: ['organique', 'fonciere', 'nationalite', 'impots'], // 1865-1872 : les lois qui doivent passer par un avis ; les autres restent à l'ordonnance
};
const COUNCIL_SEATS = {
  terre:     { name: 'Terre', of: 'de la Terre', who: ['cultivateur indépendant', 'cultivateurs indépendants'] },
  atelier:   { name: 'Atelier', of: 'de l’Atelier', who: ['ouvrier d’atelier', 'ouvriers d’atelier'] },
  commerce:  { name: 'Commerce', of: 'du Commerce', who: ['commerçant', 'commerçants'] },
  capital:   { name: 'Capital', of: 'du Capital', who: ['société privée', 'sociétés privées'] },
  travail:   { name: 'Travail', of: 'du Travail', who: ['ouvrier', 'ouvriers'] },
  savoir:    { name: 'Savoir', of: 'du Savoir', who: ['technicien ou diplômé', 'techniciens et diplômés'] },
  foi:       { name: 'Foi', of: 'de la Foi', who: ['arrivant', 'arrivants'] },
  districts: { name: 'Districts', of: 'des Districts', who: ['chef de district', 'chefs de district'] },
  armee:     { name: 'Armée', of: 'de l’Armée', who: ['soldat', 'soldats'] },
};
const COUNCIL_OPENS = { terre: 'aux premiers cultivateurs indépendants', atelier: 'aux premiers ateliers', commerce: 'aux premiers commerçants', capital: 'à la première société privée', travail: 'aux premiers ouvriers',
  savoir: 'aux premiers techniciens', foi: 'aux premiers arrivants installés', districts: 'au premier district', armee: 'à la première garnison' };
// Le seul volet qui n'était pas un choix fondateur : qui fait la loi
const COUNCIL_MAKER = { name: 'Pouvoir de faire la loi', options: {
  seul: { name: 'Le Gouverneur seul', text: 'Vous changez la loi par ordonnance, quand vous voulez, une fois par an au plus pour chaque loi.' },
  avis: { name: 'Après avis du conseil', text: 'Le conseil donne son avis sur la loi organique, la terre, les étrangers et l’impôt. Vous pouvez passer outre, il s’en souviendra. Les autres lois restent à l’ordonnance.' },
  vote: { name: 'Le conseil vote', text: 'Une loi ne change que si le conseil la vote. Entre deux sessions, un décret s’applique tout de suite et tombe si le conseil ne le confirme pas.' } } };
// Les lois et leurs volets : seulement ce qui a un effet dans le jeu. `key` : ministère.choix (FOUNDING_CHOICES)
// Les types de lois : ceux du corpus légal de l'auteur (22 décembre 2026) ; rangement de la page demandé le 25 décembre
const LAW_TYPES = { etat: 'L’État', gens: 'Les personnes', justice: 'La justice', eco: 'L’économie', argent: 'L’argent', service: 'Services et force' };
const COUNCIL_LAWS = [
  { id: 'organique', type: 'etat', name: 'Loi organique', ministry: 'interior', volets: [['council.maker', 'Pouvoir de faire la loi']] },
  { id: 'fonciere', type: 'eco', name: 'Loi foncière', ministry: 'interior', volets: [['interior.foncier', 'Propriété de la terre']] },
  { id: 'nationalite', type: 'gens', name: 'Loi sur les étrangers', ministry: 'interior', volets: [['interior.immigration', 'Droit d’entrer'], ['interior.statut', 'Priorité à l’embauche'], ['interior.refugies', 'Accueil des réfugiés']] },
  { id: 'ressources', type: 'eco', name: 'Loi sur les ressources naturelles', ministry: 'economy', volets: [['economy.sousSol', 'Propriété du sous-sol'], ['agriculture.forets', 'Coupe de la forêt'], ['agriculture.peche', 'Règles de pêche']] },
  { id: 'finances', type: 'argent', name: 'Loi sur l’épargne populaire', ministry: 'finance', volets: [['finance.reserve', 'Ce que l’épargne garde']] },
  { id: 'endettement', type: 'argent', name: 'Loi sur l’endettement public', ministry: 'finance', volets: [['finance.dette', 'Ce qui compte dans la dette'], ['finance.emprunt', 'Limite d’emprunt par an'], ['finance.garantie', 'Garantie de l’État']] },
  { id: 'impots', type: 'argent', name: 'Loi sur les impôts et la douane', ministry: 'finance', volets: [['finance.base', 'Sur quoi repose l’impôt']] },
  { id: 'importations', type: 'eco', name: 'Loi sur les importations', ministry: 'commerce', volets: [['commerce.monopole', 'Qui tient le monopole'], ['commerce.derogations', 'Qui d’autre peut importer']] },
  { id: 'entreprises', type: 'eco', name: 'Loi sur les entreprises publiques', ministry: 'economy', volets: [['economy.doctrine', 'Direction des entreprises']] },
  { id: 'justice', type: 'justice', name: 'Loi sur la justice', ministry: 'justice', volets: [['justice.juge', 'Juges'], ['justice.recours', 'Peut-on attaquer l’État'], ['justice.acces', 'Accès au juge']] },
  { id: 'penale', type: 'justice', name: 'Loi pénale', ministry: 'justice', volets: [['justice.detention', 'Durée de la détention d’un suspect'], ['justice.peines', 'Les peines']] },
  { id: 'fonction', type: 'etat', name: 'Loi sur la fonction publique', ministry: 'interior', volets: [['interior.recrutement', 'Recrutement'], ['interior.paie', 'La paie des agents'], ['interior.controle', 'Contrôle des ministères']] },
  { id: 'ecole', type: 'service', name: 'Loi sur l’école', ministry: 'school', volets: [['school.obligation', 'Obligation'], ['school.payeur', 'Frais du primaire'], ['school.programme', 'Ce qu’on y apprend']] },
  { id: 'soins', type: 'service', name: 'Loi sur les soins', ministry: 'health', volets: [['health.payeur', 'Frais des soins']] },
  { id: 'societes', type: 'eco', name: 'Loi sur les sociétés', ministry: 'economy', volets: [['economy.etrangers', 'Ce qu’un étranger peut posséder'], ['economy.concurrence', 'Taille limite d’un groupe'], ['economy.faillite', 'Dettes d’une faillite'], ['economy.nationaliser', 'Reprendre une société']] },
  { id: 'construction', type: 'service', name: 'Loi sur la construction', ministry: 'works', volets: [['works.construction', 'Bâtisseurs de l’État'], ['works.local', 'Matériaux des chantiers']] },
  { id: 'armee', type: 'service', name: 'Loi sur l’armée', ministry: 'defense', volets: [['defense.type', 'De qui est faite l’armée'], ['defense.nombre', 'Effectif']] },
  { id: 'diplomatie', type: 'etat', name: 'Loi sur la diplomatie', ministry: 'foreign', volets: [['foreign.presence', 'Droit de s’installer'], ['foreign.privileges', 'Ce qu’on leur accorde']] },
  { id: 'travail', type: 'eco', name: 'Loi sur le travail', ministry: 'economy', volets: [['economy.contrat', 'Contrat et salaire'], ['economy.duree', 'La journée et les enfants']] },
];
// Une option en une ligne, pour les cartes ; le texte complet du choix se lit au survol
const COUNCIL_SHORT = {
  'council.maker': { seul: 'Par ordonnance, sans attendre personne.', avis: 'On consulte sur la terre, l’impôt et les étrangers.', vote: 'Rien ne change sans une majorité.' },
  'interior.foncier': { domaine: 'Un site prend la terre sans indemnité.', baux: 'Un site paie 20 par hectare pris.', titres: 'Un site paie 40 par hectare, les récoltes montent de 10 %.' },
  'interior.immigration': { choisie: 'Vous ouvrez pays par pays.', ouverte: 'Tous les pays, avec un effort d’accueil.', qualifiee: 'Plus de non qualifiés, plus d’entrées à pied.' },
  'interior.refugies': { cas: 'Vous choisissez à chaque vague.', camps: 'Abrités et nourris par l’État.', districts: 'Un toit et un emploi comme les autres.', terres: 'Six mois d’aide, puis leur récolte.' },
  'school.obligation': { aucune: 'La moitié des familles.', garcons: 'Sept enfants sur dix.', tous: 'Presque tous.' },
  'health.payeur': { etat: 'Gratuit pour tous.', familles: `${MED.fee} par visite ; une famille sur quatre renonce.`, district: 'Sur sa caisse, l’État complète.', employeur: `${MED.boss.month} par ouvrier, dès ${MED.boss.from} ouvriers.` },
  'school.payeur': { familles: `${SCHOOL.fee} par élève et par mois.`, district: 'Sur sa caisse, l’État complète.', etat: 'Tout au Trésor.' },
  'school.programme': { lire: 'Trois sur dix iront au lycée.', metier: 'Six sur dix iront au lycée.', longues: 'Plus de réussite pour devenir T.' },
  'economy.etrangers': { ferme: 'Cinq pour cent au plus.', minoritaire: '49 % au plus.', ouvert: 'Tout peut s’acheter.' },
  'economy.concurrence': { aucune: 'Un seul vendeur peut tout tenir.', haut: 'La Justice s’en mêle.', bas: 'La Justice s’en mêle.' },
  'economy.faillite': { biens: 'Jusqu’à la moitié de sa poche.', limitee: 'Il ne perd que ses parts.', sursis: 'Un an pour se relever.' },
  'economy.nationaliser': { interdit: 'L’État n’y touche pas.', indemnite: 'Les investisseurs se méfient deux ans.', sans: 'Les investisseurs se méfient cinq ans.' },
  'works.construction': { regie: 'L’Office bâtit tout ce que l’État commande.', mixte: 'L’Office face aux entreprises, le moins cher gagne.', entreprises: 'L’État commande, les entreprises bâtissent.' },
  'works.local': { libre: 'Elles importent ce qui manque.', local: 'Rien d’importé si le pays en produit.' },
  'foreign.presence': { passage: 'Ils négocient et repartent.', maisons: 'Trois maisons au plus, au port.' },
  'foreign.privileges': { aucun: 'Douane, quai et loyer.', douane: 'La moitié de la douane.', terrain: 'Plus de loyer à payer.' },
  'defense.type': { metier: 'Des volontaires, plein salaire.', conscription: 'Deux ans, à demi-paie.', mixte: 'Moitié métier, moitié appelés.' },
  'defense.nombre': { noyau: '180 hommes au plus.', dix: 'Le noyau, et un peu plus.', vingt: 'Plus qu’Agba.', trente: 'Un pays en armes.' },
  'interior.statut': { preference: 'Les fondateurs, puis les autres.', egalite: 'Chaque groupe à sa proportion.' },
  'economy.sousSol': { etat: 'Aucune mine privée.', mixte: 'Le fer à l’État, le reste ouvert.', concessions: 'Tout ouvert, contre 10 % des ventes.' },
  'agriculture.forets': { libre: 'On coupe ce qu’il faut.', reglees: '15 % de bois en moins, avec des gardes.', reserves: 'Un tiers jamais coupé, avec des gardes.' },
  'agriculture.peche': { libre: 'Chacun prend ce qu’il peut.', quotas: 'Une prise maximale, avec des gardes.', repos: 'La mer fermée en octobre.' },
  'finance.emprunt': { trois: 'Peu de dette, un point moins cher.', cinq: 'Un demi-point moins cher.', sept: 'De la place pour bâtir.' },
  'finance.dette': { etat: 'Les autres empruntent à côté.', garantie: 'L’État, et l’Office s’il est garanti.', tout: 'Office et districts compris.' },
  'finance.garantie': { non: 'Chacun répond de sa dette.', oui: 'L’Office paie 1 point de moins, le Trésor répond.' },
  'finance.reserve': { un: 'Plus de prêts, plus de risque.', trois: 'Trois mois jamais prêtés.', six: 'Solide, mais peu de prêts.' },
  'finance.base': { douanes: 'Tout pèse sur le port.', capitation: 'Trois par mois et par actif.', foncier: 'Les champs et les logements paient.', mixte: 'Revenus et douane, un peu de tout.' },
  'commerce.monopole': { public: 'La Société reste à l’État.', concession: 'Dix ans, avec l’argent d’un autre.' },
  'commerce.derogations': { office: 'Chacun importe pour son usage.', demande: 'Une nouvelle maison du pays vous le demande.', aucune: 'Tout passe par la Société. L’ingénierie a un statut à part.' },
  'economy.doctrine': { etat: 'Vous pilotez tout, le Trésor avance la paie.', mixte: 'Elles se gèrent seules.', privee: 'Elles ne grandissent plus, le privé prend le relais.' },
  'justice.juge': { gouverneur: 'Vous tranchez vous-même.', nommes: 'Ils jugent, vous pouvez encore peser.', vie: 'Personne ne leur commande.' },
  'justice.recours': { aucun: 'L’État a toujours raison.', gouverneur: 'Vous jugez les plaintes.', moitie: 'S’il perd, il paie la moitié.', entiere: 'S’il perd, il paie tout.' },
  'justice.acces': { capitale: 'Les autres font la route.', districts: 'Un diplômé pour chacun.', paix: 'Et un technicien au village.', itinerants: 'Gratuits, partout, plus lents.' },
  'justice.detention': { libre: 'Jusqu’au jugement, même lointain.', mois: 'Un mois, puis il sort.', jours: 'Presque personne en cellule.' },
  'justice.peines': { chatiments: 'Fouet ou corvée.', prison: `Il faut une prison, ${JUSTICE.prisonPlaces} places.`, reparation: 'Le coupable paie.' },
  'interior.recrutement': { proches: 'Il prend qui il connaît.', diplome: 'Moins de corruption.', concours: 'Meilleurs agents, un peu plus chers.' },
  'interior.paie': { marche: 'Ni plus ni moins qu’ailleurs.', haute: '15 % de plus, moins de tentations.', basse: '15 % de moins, ils se servent.' },
  'interior.controle': { aucun: 'Chacun se surveille lui-même.', inspection: 'Elle vous rend compte, à vous seul.', public: 'Tout se sait, rien ne s’étouffe.' },
  'economy.contrat': { libre: 'On renvoie quand on veut.', ecrit: 'Un mois dû à l’ouvrier renvoyé.', minimum: 'Et 10 % de plus pour les manœuvres.' },
  'economy.duree': { aucune: 'Du lever au coucher du soleil.', douze: 'Production −2 % là où l’on inspecte.', dix: 'Production −6 % là où l’on inspecte.' },
};
// Ce que chaque siège gagne (+) ou perd (−) sous chaque option, et pourquoi. L'intérêt compare l'option nouvelle à celle en vigueur.
const COUNCIL_STAKES = {
  'council.maker': {
    seul: { districts: [2], armee: [8, 'Un seul chef, des ordres clairs.'] },
    avis: { terre: [2], atelier: [2], commerce: [3], capital: [2], travail: [4, 'On écoute les ouvriers avant de décider.'], savoir: [6, 'Les textes sont enfin lus avant d’être signés.'], foi: [3], districts: [2] },
    vote: { terre: [5, 'La voix des champs compte autant que celle du port.'], atelier: [4, 'La voix des ateliers compte autant que celle du port.'], commerce: [6, 'Plus de taxe décidée sans les commerçants.'], capital: [5, 'Les règles ne changent plus du jour au lendemain.'],
      travail: [8, 'Les ouvriers votent les lois qui les touchent.'], savoir: [12, 'L’État de droit commence là.'], foi: [5, 'Les arrivants ont une voix.'], districts: [4, 'Les districts pèsent sur la loi.'], armee: [-10, 'Une assemblée marchandera les crédits de l’armée.'] } },
  'interior.foncier': {
    domaine: { terre: [-12, 'Un chantier peut prendre un champ sans rien payer.'], capital: [-8, 'On ne bâtit pas sur une terre qu’on peut perdre.'], armee: [5, 'Un terrain se prend sans discuter.'] },
    baux: { districts: [3] },
    titres: { terre: [15, 'Le champ appartient à celui qui le cultive, puis à ses enfants.'], commerce: [4, 'Une terre titrée rassure un acheteur.'], capital: [10, 'Une propriété se vend, s’achète et se défend.'], armee: [-3] } },
  'interior.immigration': {
    choisie: { capital: [-4, 'Les bras arrivent au compte-gouttes.'], travail: [6, 'Peu d’arrivants, donc des places qui tiennent.'], savoir: [4, 'L’État sait qui entre.'], foi: [-5, 'Des familles restent à la porte.'], armee: [5, 'Chaque entrée est contrôlée.'] },
    ouverte: { terre: [-4, 'Il faudra partager la terre.'], commerce: [5, 'Des clients de plus à chaque arrivée.'], capital: [10, 'Des bras, enfin.'], travail: [-12, 'Trop de monde pour les mêmes places.'], foi: [15, 'Les familles peuvent venir.'], armee: [-6, 'On ne saura plus qui passe.'] },
    qualifiee: { terre: [-2], atelier: [3], capital: [-5, 'Plus aucun manœuvre n’arrivera.'], travail: [10, 'Plus de concurrence à l’embauche des manœuvres.'], savoir: [-5, 'Des diplômés étrangers prendront les places.'], foi: [-12, 'Ceux qui viennent à pied sont refusés.'] } },
  'interior.refugies': {
    cas: { savoir: [-2, 'Une règle vaudrait mieux qu’une humeur.'], armee: [2] },
    camps: { terre: [3, 'Leurs bêtes restent loin des champs.'], capital: [-4, 'Des bras qui attendent derrière une corde.'], travail: [6, 'Ils ne prendront pas notre place à l’embauche.'], foi: [-6, 'On n’élève pas ses enfants sous une tente.'], armee: [8, 'On sait où ils sont.'] },
    districts: { terre: [-6, 'Leurs bêtes sont dans nos champs.'], commerce: [4, 'Des clients de plus à chaque marché.'], capital: [8, 'Des bras, et tout de suite.'], travail: [-12, 'Ils acceptent la moitié de notre paie.'], savoir: [2], foi: [8, 'Ils vivront parmi nous.'], districts: [-6, 'Chaque chef devra leur trouver un toit.'], armee: [-4] },
    terres: { terre: [-10, 'On donne à d’autres la terre de nos fils.'], capital: [-2], travail: [5, 'Ils auront leurs champs, pas nos places.'], savoir: [4, 'Le nord sera enfin habité.'], foi: [12, 'Une terre, et ils sont chez eux.'], districts: [3], armee: [-5, 'Des étrangers en armes à la frontière.'] } },
  'school.obligation': {
    aucune: { terre: [6, 'Aux récoltes, il faut toutes les mains.'], savoir: [-7, 'Un pays qui ne lit pas se fait lire ses contrats.'], capital: [-1] },
    garcons: { terre: [-4, 'On nous prend les fils, juste quand ils servent.'], savoir: [5, 'Un garçon qui lit en vaut deux.'], atelier: [3], foi: [-2], districts: [2] },
    tous: { terre: [-12, 'Plus personne pour garder les bêtes.'], savoir: [13, 'Tous les enfants, et pas seulement ceux du port.'], travail: [6, 'Nos enfants auront le choix.'], foi: [4, 'Les filles aussi.'], atelier: [4], capital: [3], armee: [3, 'Un soldat qui lit une carte.'] } },
  'school.payeur': {
    familles: { terre: [-5, 'On paie pour perdre une paire de bras.'], travail: [-7, 'Il faut choisir entre l’école et le repas.'], foi: [-5, 'Les plus pauvres restent dehors.'], capital: [4, 'Celui qui en profite paie.'], districts: [2] },
    district: { travail: [3], foi: [3], terre: [2], districts: [-9, 'Encore une charge, et pas un sou avec.'], capital: [1] },
    etat: { travail: [8, 'L’école ne coûte plus un repas.'], foi: [7, 'Riche ou pauvre, le même banc.'], terre: [3], savoir: [7, 'Enfin une école qui ne dépend de personne.'], districts: [6, 'Des écoles, et la note ailleurs.'], capital: [-8, 'Cette école sortira de nos impôts.'] } },
  'health.payeur': {
    etat: { travail: [8, 'On se soigne sans compter ses pièces.'], foi: [7, 'Un malade n’a pas à montrer sa bourse.'], terre: [4], savoir: [4], capital: [-6, 'Encore un service pris sur nos impôts.'], districts: [4] },
    familles: { travail: [-9, 'On attend d’être mourant pour y aller.'], foi: [-7, 'Les plus pauvres meurent chez eux.'], terre: [-5], capital: [5, 'Celui qui se soigne paie.'], savoir: [-3] },
    district: { districts: [-9, 'L’hôpital, et pas un sou avec.'], travail: [3], foi: [2], capital: [2] },
    employeur: { travail: [10, 'Il nous use, qu’il nous soigne.'], capital: [-10, 'On nous fait payer la fièvre des autres.'], atelier: [-4, 'Rien pour les maisons de vingt ouvriers.'], terre: [-2], savoir: [3] } },
  'school.programme': {
    lire: { foi: [3, 'Lire suffit à qui veut prier.'], terre: [2] },
    metier: { atelier: [11, 'Des apprentis qui savent déjà tenir un outil.'], capital: [7, 'Des ouvriers formés sans les payer.'], travail: [5, 'Un métier, donc une meilleure paie.'], savoir: [2], terre: [-3] },
    longues: { savoir: [12, 'Nos propres techniciens, un jour.'], capital: [3], districts: [2], terre: [-3, 'Des années d’école, et des mains blanches.'], atelier: [-2] } },
  'economy.etrangers': {
    ferme: { capital: [-6, 'Des acheteurs en moins pour nos parts.'], atelier: [5, 'Nos maisons restent à nous.'], commerce: [-3], armee: [4, 'Personne ne nous achètera.'] },
    minoritaire: { capital: [3, 'Leur argent, et nous gardons la main.'], atelier: [1] },
    ouvert: { capital: [6, 'Le meilleur prix pour qui veut vendre.'], atelier: [-9, 'Ils auront tout, et nous serons leurs employés.'], commerce: [4], travail: [-3, 'Les bénéfices partiront avec eux.'], armee: [-7, 'Un pays vendu ne se défend plus.'] } },
  'economy.concurrence': {
    aucune: { capital: [6, 'Rien n’arrête celui qui réussit.'], commerce: [-5, 'Un seul vendeur, et c’est lui qui fait le prix.'] },
    haut: { commerce: [4, 'Il faut au moins deux vendeurs.'], capital: [-3], savoir: [3] },
    bas: { commerce: [6, 'Aucun marché à un seul homme.'], capital: [-9, 'On punit ceux qui réussissent.'], savoir: [3], travail: [2] } },
  'economy.faillite': {
    biens: { capital: [-4, 'Une mauvaise année, et on perd sa maison.'], travail: [3, 'Celui qui ferme en répond.'], terre: [2] },
    limitee: { capital: [7, 'On ose, quand on ne risque pas tout.'], commerce: [3], travail: [-4, 'Il ferme, et il rentre dîner.'] },
    sursis: { capital: [5, 'Un an, c’est assez pour se relever.'], travail: [4, 'On garde nos places un peu plus longtemps.'], commerce: [-5, 'Pendant ce temps, personne ne nous paie.'] } },
  'economy.nationaliser': {
    interdit: { capital: [8, 'Ce qu’on bâtit reste à nous.'], travail: [-3] },
    indemnite: { capital: [-7, 'L’État peut tout reprendre.'], travail: [5, 'Une maison qui ferme peut être sauvée.'], savoir: [2], armee: [3] },
    sans: { capital: [-20, 'C’est du vol.'], commerce: [-12, 'C’est du vol.'], travail: [8, 'Ce qui sert à tous est à tous.'], armee: [3] } },
  'works.construction': {
    regie: { travail: [6, 'Un employeur sûr, payé par l’État.'], capital: [-8, 'Des millions de travaux, et rien pour les entreprises.'], atelier: [-5, 'Les chantiers de l’État nous sont fermés.'], districts: [-3, 'Les ouvrages de l’État attendent leur tour.'] },
    mixte: { capital: [7, 'Des commandes sûres, payées en trois fois.'], atelier: [8, 'De quoi vivre en attendant les commandes de machines.'], districts: [5, 'Les ouvrages de l’État sortiront de la file.'], travail: [2] },
    entreprises: { capital: [10, 'Tous les chantiers du pays à prendre.'], atelier: [9, 'Tous les chantiers du pays à prendre.'], travail: [-10, 'L’Office ferme, et ses gens changent de patron.'], districts: [2], armee: [-3] } },
  'works.local': {
    libre: { capital: [4, 'Un chantier n’attend pas une briqueterie en retard.'], commerce: [3], atelier: [-3, 'Leurs navires passent devant nos fours.'], terre: [-2] },
    local: { atelier: [8, 'Nos briques et nos planches ont enfin leur client.'], terre: [3, 'Notre bois se vendra.'], travail: [4, 'Du travail pour les gens d’ici.'], capital: [-6, 'On paiera plus cher, et on attendra.'], commerce: [-4, 'Le port verra passer moins de navires.'] } },
  'foreign.presence': {
    passage: { atelier: [3], travail: [1], armee: [2] },
    maisons: { atelier: [-12, 'Leurs outils et leurs étoffes arriveront moins chers que les nôtres.'], commerce: [11, 'Des fournisseurs à deux pas, et moins chers.'], capital: [9, 'De l’argent qui entre, et des acheteurs au port.'], terre: [3, 'Un acheteur de plus pour nos récoltes.'], travail: [2], savoir: [2], armee: [-5, 'Des étrangers à demeure voient tout.'] } },
  'foreign.privileges': {
    aucun: { atelier: [2] },
    douane: { atelier: [-9, 'On leur ouvre la porte que nous payons.'], commerce: [6, 'Des prix plus bas au port.'], capital: [4, 'Les commandes coûteront moins.'], travail: [2], savoir: [-3, 'Le Trésor perd sa meilleure recette.'], armee: [-2] },
    terrain: { atelier: [-4, 'Un terrain gratuit pour eux, un loyer pour nous.'], commerce: [2], capital: [2], districts: [-3, 'Un bon terrain qui ne rapporte rien.'] } },
  'interior.statut': {
    preference: { terre: [4, 'Les fils de cultivateurs passent devant à l’embauche.'], capital: [-3], travail: [5, 'Les anciens passent devant à l’embauche.'], foi: [-15, 'Les arrivants sont servis en dernier.'] },
    egalite: { terre: [-4, 'Les fils de cultivateurs ne passent plus devant.'], capital: [3], travail: [-5, 'Les anciens perdent leur tour.'], foi: [15, 'Un arrivant vaut un fondateur à l’embauche.'] } },
  'economy.sousSol': {
    etat: { commerce: [-4, 'Rien à acheter aux mines sans passer par l’État.'], capital: [-12, 'Les mines sont fermées aux sociétés.'], travail: [3], savoir: [4, 'Le sous-sol profite à tout le pays.'], armee: [3] },
    mixte: {},
    concessions: { terre: [-6, 'Des mines partout, jusque dans les champs.'], atelier: [3], commerce: [6, 'Du minerai à vendre.'], capital: [15, 'Toutes les mines s’ouvrent aux sociétés, fer compris.'], travail: [-4, 'Le patron de la mine fera la loi.'], savoir: [-4, 'On vend ce qui ne repousse pas.'] } },
  'agriculture.forets': {
    libre: { terre: [-2], atelier: [6, 'Du bois sans compter.'], capital: [5, 'Aucune limite aux coupes.'], savoir: [-5, 'La forêt recule chaque année.'] },
    reglees: { terre: [3], atelier: [-4, 'Moins de bois, donc plus cher.'], capital: [-3], savoir: [5, 'La forêt a le temps de se refaire.'] },
    reserves: { terre: [2], atelier: [-8, 'Un tiers du bois échappe aux ateliers.'], capital: [-6, 'Un tiers de la forêt est fermé aux coupes.'], savoir: [8, 'Un tiers de la forêt est sauvé.'], districts: [-3] } },
  'agriculture.peche': {
    libre: { terre: [3], capital: [2], savoir: [-3] },
    quotas: { terre: [-6, 'Les pêcheurs en trop resteront à terre.'], savoir: [4, 'Les bancs ont une chance de tenir.'] },
    repos: { terre: [-2], travail: [-2], savoir: [6, 'Un mois de repos, et la mer se refait.'] } },
  'finance.emprunt': {
    trois: { capital: [8, 'L’argent des prêteurs ira aux sociétés.'], savoir: [-6, 'On ne bâtit pas d’écoles avec si peu.'], travail: [-7, 'Moins d’emprunts, moins de chantiers.'], districts: [-4, 'Moins d’argent pour les pistes et les marchés.'], armee: [-4, 'Les demandes de l’armée attendront.'] },
    cinq: { capital: [2], travail: [-1], savoir: [-1] },
    sept: { capital: [-7, 'L’État puise dans l’épargne avant les sociétés.'], travail: [7, 'Des chantiers, donc du travail.'], savoir: [6, 'De quoi bâtir des écoles et des dispensaires.'], districts: [3], armee: [3] } },
  'finance.dette': {
    etat: { capital: [-4, 'Un prêteur veut savoir ce que le pays doit.'], savoir: [-5, 'Un compte qui cache n’est pas un compte.'], districts: [3] },
    garantie: { capital: [2], savoir: [2] },
    tout: { capital: [5, 'Enfin un compte entier.'], savoir: [7, 'Le pays saura ce qu’il doit.'], travail: [-4, 'Moins de maisons à bâtir.'], districts: [-5, 'Nos emprunts prendront sur la part de l’État.'] } },
  'finance.garantie': {
    non: { capital: [-2] },
    oui: { capital: [7, 'Un prêt garanti ne se perd pas.'], travail: [3, 'Des maisons moins chères.'], savoir: [-4, 'Le Trésor paiera pour les autres.'], foi: [-3] } },
  'finance.reserve': {
    un: { commerce: [3], capital: [6, 'Plus d’argent pour bâtir.'], travail: [-5, 'Une mauvaise année, et nos économies ne sont plus là.'], foi: [-4, 'Les économies des familles servent à d’autres.'], districts: [4, 'Il restera de quoi prêter aux districts.'], terre: [-3] },
    trois: {},
    six: { terre: [4, 'De quoi passer deux mauvaises récoltes.'], travail: [7, 'Nos économies sont à nous, même en mauvaise année.'], foi: [5, 'L’argent des familles reste aux familles.'], capital: [-8, 'L’argent dort pendant que les ateliers attendent.'], districts: [-5, 'Plus rien à prêter aux districts.'], savoir: [2] } },
  'finance.base': {
    douanes: { terre: [3], atelier: [6, 'Les outils étrangers coûtent plus cher que ceux d’ici.'], commerce: [-12, 'Tout pèse sur ce qu’on fait venir.'], capital: [-4, 'Les sociétés paient au port.'], travail: [-4, 'Les prix montent au marché.'] },
    capitation: { terre: [-10, 'Une tête, un impôt, même après une mauvaise récolte.'], commerce: [5, 'Le port respire.'], capital: [8, 'Un riche paie comme un pauvre.'], travail: [-12, 'Un manœuvre paie autant qu’un patron.'], foi: [-8, 'L’impôt frappe des familles qui n’ont rien.'] },
    foncier: { terre: [-15, 'Chaque hectare paie, bon ou mauvais.'], commerce: [6, 'Le port respire.'], capital: [-8, 'Les logements paient.'], travail: [4, 'Le salaire est moins touché.'] },
    mixte: { commerce: [-3], capital: [-4, 'Les revenus des propriétaires sont imposés.'], travail: [-4, 'Une part du salaire s’en va.'], savoir: [-4, 'Une part du salaire s’en va.'] } },
  'commerce.monopole': {
    public: { commerce: [-2], capital: [-4, 'La plus grosse affaire du pays reste fermée.'], travail: [5, 'Le bénéfice du port reste au pays.'], savoir: [3], armee: [3] },
    concession: { commerce: [4, 'Un patron tient mieux un stock qu’un ministère.'], capital: [10, 'La plus grosse affaire du pays s’ouvre enfin.'], travail: [-6, 'Un particulier fixera le prix des vivres.'], savoir: [-2], armee: [-4, 'Nos vivres seraient dans la main d’un marchand.'] } },
  'commerce.derogations': {
    office: { atelier: [-5, 'Chacun fait venir de loin ce que nous savons faire.'], commerce: [4], capital: [6, 'On ne perd pas un mois pour un navire.'] },
    demande: { atelier: [2], commerce: [-2], capital: [-3] },
    aucune: { atelier: [10, 'Les chantiers devront acheter ici.'], commerce: [-6, 'Un seul guichet pour tout le port.'], capital: [-8, 'Un seul guichet pour tout le port.'], travail: [2] } },
  'economy.doctrine': {
    etat: { commerce: [-4, 'L’État vend avant les marchands.'], capital: [-10, 'L’État fait concurrence aux sociétés avec l’argent du Trésor.'], travail: [8, 'La paie tombe même quand les ventes baissent.'], savoir: [8, 'Des places dans les sites publics.'], armee: [3] },
    mixte: {},
    privee: { commerce: [8, 'Des sociétés privées à servir.'], capital: [15, 'L’État laisse la place, et le crédit.'], travail: [-10, 'Plus d’emploi garanti par l’État.'], savoir: [-8, 'Les sites publics ne grandissent plus.'] } },
  'interior.recrutement': {
    proches: { commerce: [-3], capital: [-2], savoir: [-9, 'Un diplôme pèse moins qu’un cousin.'], districts: [6, 'Un chef place ses gens.'] },
    diplome: { savoir: [6, 'Un diplôme sert enfin à quelque chose.'], commerce: [2], districts: [-2] },
    concours: { commerce: [3], savoir: [13, 'La même épreuve pour tous.'], foi: [3], travail: [3], capital: [-4, 'Encore des dépenses de bureau.'], districts: [-9, 'Les places échapperont aux chefs de district.'] } },
  'interior.paie': {
    marche: {},
    haute: { savoir: [9, 'Un agent bien payé ne tend pas la main.'], commerce: [3], districts: [4, 'De quoi garder de bons agents.'], capital: [-8, 'Cette paie sortira de nos impôts.'], terre: [-4, 'L’impôt des champs paiera des bureaux.'], armee: [3] },
    basse: { capital: [5, 'Un État qui coûte moins.'], terre: [-6, 'Chaque papier aura son prix.'], commerce: [-9, 'Il faudra payer deux fois, le Trésor et l’agent.'], savoir: [-11, 'On affame ceux qui font marcher l’État.'], travail: [-3], foi: [-5, 'Les pauvres paieront à chaque guichet.'], armee: [-6, 'Des hommes mal payés gardent mal.'] } },
  'interior.controle': {
    aucun: { commerce: [-4, 'Personne ne sait où passe l’argent.'], capital: [-3], travail: [-2], savoir: [-7, 'Un État sans contrôle se sert.'], districts: [4] },
    inspection: { commerce: [4, 'On compte enfin l’argent public.'], capital: [3], savoir: [6, 'Quelqu’un regarde.'], districts: [-2] },
    public: { terre: [3], commerce: [6, 'On saura où passe l’impôt.'], capital: [2], travail: [6, 'Ce que l’État fait se lit sur la place.'], savoir: [11, 'Ce qui se sait se corrige.'], foi: [4], districts: [-7, 'Les comptes des chefs seront sur la place.'], armee: [-7, 'Les comptes de l’armée n’ont pas à être lus.'] } },
  'defense.type': {
    metier: { terre: [3, 'Nos fils restent aux champs.'], travail: [2], armee: [6, 'Des soldats qui savent leur métier.'], commerce: [-2] },
    conscription: { terre: [-11, 'On prend nos fils à la récolte.'], travail: [-8, 'Deux ans de moitié de paie.'], atelier: [-5, 'L’apprenti part au moment où il sert.'], capital: [-4], foi: [-4, 'Les arrivants seront tirés les premiers.'], armee: [5, 'Des rangs pleins, enfin.'], commerce: [2, 'Une armée qui coûte moins d’impôt.'] },
    mixte: { terre: [-4, 'On prend encore la moitié des nôtres.'], travail: [-3], armee: [8, 'Des cadres, et des rangs à remplir.'] } },
  'defense.nombre': {
    noyau: { commerce: [4, 'Une petite armée, un petit impôt.'], capital: [3], armee: [-7, 'Cent quatre-vingts hommes pour cent kilomètres.'], savoir: [2] },
    dix: { armee: [3], commerce: [-1] },
    vingt: { armee: [10, 'De quoi se faire respecter.'], commerce: [-6, 'C’est l’impôt qui paiera les uniformes.'], capital: [-5, 'Des bras de moins dans les ateliers.'], terre: [-4], travail: [-4], savoir: [-5, 'Des casernes avant des écoles.'] },
    trente: { armee: [13, 'Plus personne ne passera.'], commerce: [-12, 'Le pays entier nourrira des soldats.'], capital: [-10, 'Un homme sur vingt sous les drapeaux.'], terre: [-9, 'Personne pour rentrer la récolte.'], travail: [-7], savoir: [-9, 'Des casernes avant des écoles.'], foi: [-5] } },
  'economy.contrat': {
    libre: { capital: [4, 'On embauche et on renvoie selon la saison.'], terre: [2], travail: [-9, 'On nous renvoie la veille de la paie.'], foi: [-3] },
    ecrit: { travail: [7, 'Un renvoi se paie.'], savoir: [4, 'Une parole écrite engage les deux.'], foi: [3], capital: [-5, 'Chaque renvoi coûtera un mois.'], atelier: [-2] },
    minimum: { travail: [15, 'Un manœuvre pourra nourrir les siens.'], savoir: [3], foi: [7, 'Les arrivants sont les plus mal payés.'], atelier: [-7, 'Les petits ateliers ne pourront pas suivre.'], capital: [-12, 'La main-d’œuvre coûtera un dixième de plus.'], terre: [-6, 'Aux récoltes, il faudra payer plus cher.'] } },
  'economy.duree': {
    aucune: { capital: [4, 'Le travail s’arrête quand il est fini.'], terre: [3], travail: [-7, 'Quatorze heures, et les enfants avec.'], savoir: [-4, 'Un enfant au travail n’apprend rien.'], foi: [-5, 'Des enfants portent des sacs plus lourds qu’eux.'] },
    douze: { travail: [4, 'La nuit redevient à nous.'], savoir: [3], foi: [4, 'Les plus petits restent à la maison.'], capital: [-3] },
    dix: { travail: [12, 'On vivra aussi en dehors du chantier.'], savoir: [9, 'Un enfant de dix ans a mieux à faire.'], foi: [9, 'Un enfant reste un enfant.'], terre: [-9, 'Aux récoltes, toutes les mains comptent.'], capital: [-10, 'Moins d’heures, pour la même paie.'], atelier: [-5, 'L’atelier ferme avant la fin des commandes.'], armee: [-2] } },
  'justice.juge': {
    gouverneur: { commerce: [-6, 'Un jugement rendu par celui qui gouverne ne rassure aucun acheteur.'], capital: [-8, 'On n’investit pas là où le Gouverneur est aussi le juge.'], travail: [-3], savoir: [-10, 'Celui qui commande ne devrait pas juger.'], districts: [3], armee: [6, 'Une décision, et l’affaire est close.'] },
    nommes: { commerce: [3], capital: [3], savoir: [3] },
    vie: { terre: [2], commerce: [8, 'Un contrat vaut enfin la même chose pour tous.'], capital: [11, 'Un juge qu’on ne peut pas renvoyer protège les biens.'], travail: [3], savoir: [13, 'Un juge ne doit rien à personne.'], foi: [2], districts: [-4, 'Un juge à vie échappe aussi aux chefs de district.'], armee: [-10, 'Des juges que personne ne commande.'] } },
  'justice.recours': {
    aucun: { terre: [-6, 'Un champ pris par l’État est perdu.'], commerce: [-6, 'Une dérogation retirée ne se discute pas.'], savoir: [-6, 'Un État sans juge au-dessus de lui.'], armee: [4, 'Une décision de l’État s’exécute.'] },
    gouverneur: { terre: [2], commerce: [1], savoir: [-3, 'L’État reste juge et partie.'], foi: [2] },
    moitie: { terre: [7, 'Un champ pris se défend enfin.'], commerce: [6, 'Un refus peut se plaider.'], capital: [6, 'L’État répond de ses décisions.'], travail: [3], savoir: [8, 'L’État obéit à sa propre loi.'], foi: [4], districts: [-2], armee: [-5, 'Des juges au-dessus des ordres.'] },
    entiere: { terre: [11, 'Un champ pris se paie en entier.'], commerce: [12, 'Un refus injuste tombe devant le juge.'], capital: [10, 'L’État répond de tout ce qu’il prend.'], travail: [5, 'Un ouvrier peut gagner contre l’État.'], savoir: [10, 'L’État obéit à sa propre loi.'], foi: [6, 'Même un arrivant peut gagner.'], districts: [-6, 'Chaque chantier risquera un procès.'], armee: [-10, 'Des juges au-dessus des ordres.'] } },
  'justice.acces': {
    capitale: { terre: [-5, 'Deux jours de marche pour voir un juge.'], foi: [-3], districts: [-8, 'Toute la justice reste au port.'] },
    districts: { terre: [6, 'Un juge à une heure de marche.'], commerce: [4, 'Un contrat se défend dans chaque district.'], capital: [-2], savoir: [4, 'Des places de juge à pourvoir.'], districts: [10, 'Chaque district aura son tribunal.'] },
    paix: { terre: [9, 'Une querelle de champ se règle au village.'], commerce: [3], travail: [4, 'Une petite affaire ne coûte plus trois jours de marche.'], savoir: [6, 'Des places pour les techniciens.'], foi: [7, 'Un juge dans les hameaux aussi.'], districts: [12, 'Un tribunal, et des juges dans les villages.'], capital: [-5, 'Des bureaux jusque dans les hameaux.'] },
    itinerants: { terre: [9, 'Le juge vient jusqu’au village, et sans frais.'], commerce: [-4, 'Les affaires du port attendront le retour du juge.'], capital: [-3], travail: [6, 'Une justice qu’on n’a pas à payer.'], savoir: [2], foi: [9, 'Le juge vient aussi dans les hameaux.'], districts: [2] } },
  'justice.detention': {
    libre: { capital: [3], travail: [-6, 'Un ouvrier peut disparaître des mois sans jugement.'], savoir: [-8, 'On enferme avant de juger.'], foi: [-10, 'Les arrivants remplissent les cellules.'], armee: [6, 'On garde un suspect le temps qu’il faut.'] },
    mois: { travail: [2], savoir: [4, 'Une limite, enfin.'], foi: [3] },
    jours: { commerce: [-4, 'Des voleurs seront dehors avant l’audience.'], capital: [-5, 'Des voleurs seront dehors avant l’audience.'], travail: [6, 'Trois jours, et un homme sort s’il n’est pas jugé.'], savoir: [8, 'On juge avant d’enfermer.'], foi: [8, 'Trois jours, et un homme sort s’il n’est pas jugé.'], armee: [-8, 'Trois jours ne suffisent à rien.'] } },
  'justice.peines': {
    chatiments: { commerce: [3], capital: [4], travail: [-6, 'La corvée est un travail qu’on ne paie pas.'], savoir: [-10, 'Le fouet n’a jamais fait un État.'], foi: [-8, 'On fouette un homme pour un sac de vivres.'], armee: [6, 'La peine tombe tout de suite.'] },
    prison: { commerce: [5, 'Un voleur enfermé ne vole plus.'], capital: [4], travail: [1], savoir: [4, 'La peine devient une règle, plus une colère.'], armee: [2] },
    reparation: { terre: [5, 'Le voisin volé est remboursé.'], commerce: [-2], capital: [-5, 'Une amende ne fait peur à personne.'], travail: [6, 'On répare, on ne casse pas un homme.'], savoir: [6, 'On répare avant de punir.'], foi: [10, 'Réparer vaut mieux que punir.'], armee: [-6, 'Une amende ne fait peur à personne.'] } },
};
// Les lettres et les conseils, en blocs à variantes (docs du projet : moteur de textes) ; une variante ne revient qu'une fois les autres servies
const COUNCIL_TEXTS = {
  hello: { good: ['Monsieur le Gouverneur, vous nous avez écoutés jusqu’ici, et je vous écris sans détour.', 'Monsieur le Gouverneur, on m’a demandé de vous écrire, et je le fais volontiers.', 'Monsieur le Gouverneur, vous savez que notre porte vous est ouverte.'],
    mid: ['Monsieur le Gouverneur, votre texte est arrivé jusqu’à nous.', 'Monsieur le Gouverneur, je parle ici pour ceux qui m’ont envoyé au conseil.', 'Monsieur le Gouverneur, permettez une lettre sans détour.', 'Monsieur le Gouverneur, on ne parle que de cela depuis une semaine.'],
    bad: ['Monsieur le Gouverneur, entre vous et nous, la confiance est usée.', 'Monsieur le Gouverneur, je vous écris parce qu’il le faut.', 'Monsieur le Gouverneur, chez nous, on ne croit plus beaucoup aux promesses.'] },
  pour: ['C’est ce que nous attendions.', 'Nous voterons pour, si rien ne change d’ici là.', 'Tenez bon : ce texte est juste.', 'Vous aurez notre voix.'],
  contre: ['En l’état, ne comptez pas sur notre voix.', 'Nous voterons contre si le texte reste ainsi.', 'Retirez ce point, ou il faudra passer sans nous.', 'Personne, ici, ne comprendrait que je l’accepte.'],
  doute: ['Nous n’avons pas encore décidé.', 'Nous pouvons encore pencher d’un côté ou de l’autre.', 'Donnez-nous une raison de vous suivre.'],
  wish: ['Si vous voulez nous parler, parlons plutôt de ceci : « {o} ».', 'Ce que nous demandons tient en trois mots : « {o} ».', 'Il y a pourtant un point qui nous rapprocherait : « {o} ».'],
  bye: ['Votre réponse sera lue à voix haute.', 'Nous attendons votre réponse avant la session.', 'Le reste, je préfère vous le dire en face.', 'Croyez que nous vous regardons faire.'],
  chief: ['Il vous manque {n}. {s} hésite encore : c’est par là que je commencerais.', '{s} n’est pas loin de vous suivre. Il vous manque {n}.', 'Comptez bien : il manque {n}. Une visite à {s}, et tout peut basculer.'],
  chiefSure: ['Le compte y est. Gardez vos démarches pour autre chose.', 'Vous avez la majorité. Ne touchez plus à rien.'],
  chiefLost: ['Même en gagnant tous les hésitants, vous n’y arriverez pas. Retirez le texte, ou changez-le.', 'Je ne vois pas de majorité possible. Mieux vaut un texte plus modeste.'],
  never: ['{s}, n’y pensez pas.', 'Laissez {s} : c’est perdu.'],
  minister: ['Sur le fond, voyez {s} : {r}', '{s} a de vraies raisons de vous suivre : {r}', 'Je parlerais d’abord avec {s} : {r}'],
  ministerNone: ['Sur le fond, personne d’autre n’y gagne vraiment. Il faudra céder quelque chose.', 'Je n’ai pas d’argument de plus à vous donner : ce texte ne parle qu’à ceux qui le soutiennent déjà.'],
};
