'use strict';
// Rasi – données de logistique et de commerce : charrettes et entrepôts, routes et fret, douane, exportations, commerçants,
// prix intérieurs, Société nationale de distribution, importations et ports.


// ---------- Logistique automatique (façon Victoria 3) ----------
// Chaque semaine : chantiers, camps et ateliers sont servis depuis l'entrepôt le plus proche qui a du stock ;
// les entrepôts se réapprovisionnent depuis le port jusqu'à leurs réserves ; le Commerce importe ce qui manque au pays.
const LOGISTICS = {
  importLeadWeeks: 6,     // la production locale attendue sur ce délai compte avant d'importer
  inputBufferWeeks: 4,    // stock d'intrant visé dans un atelier (bois brut d'une scierie)
  minImportValue: 100,    // en dessous de cette valeur, on n'affrète pas de navire
  // Le stock du pays d'abord : tant qu'il reste au moins une unité libre d'un bien quelque part (1 t, 1 caisse, 1 millier),
  // pas d'importation automatique de ce bien. Plus de plafond de tonnage en mer par bien (lot R2c) : un navire porte au plus
  // IMPORT.shipCapacityT, et un gros lot part sur plusieurs navires à la fois.
  minNationalStock: 1,
  // Commandes des chantiers publics par lots (lot R2c) : un lot vaut au plus 5 000 (au coût rendu) ; à la réception d'un lot, un chantier qui
  // n'a pas sur place et en route de quoi couvrir ses 6 prochaines semaines de travail en commande un autre (aller commander, puis traverser)
  lotCoverWeeks: 6,
  // Le port garde libre de quoi décharger ce nombre de navires (IMPORT.shipCapacityT chacun), au plus cette part de sa place :
  // la production des sites ne remplit que le reste. Un bien attendu à l'export (contrat, accord) y entre toujours, dans la limite de la place.
  portShipReserve: 3, // lot R2c : 3 navires de 100 t = les 300 t gardés libres avant (2 navires de 150 t)
  portReserveMaxShare: 0.5,
};
// Réserves du port par défaut : ce que le Commerce garde en stock, en plus des besoins des chantiers
const PORT_RESERVES = { food: 200, tools: 10 }; // 200 sacs (20 t)

// ---------- Commerce extérieur (jalon 7) ----------
// importPrice des biens = prix mondial. Chaque route a son délai et son fret par tonne (frais fixes + distance).
// sells : ce que le pays vend, avec un facteur de prix ('all' = la tutelle vend de tout, sauf ce qui ne s'exporte que de Rasi).
// Routes de terre : seulement par un poste frontière (l'avant-poste nord) ; fret jusqu'à la frontière, puis transport terrestre.
const ROUTES = {
  visiwani: { name: 'Visiwani',        mode: 'sea',  weeks: 1, freightPerTon: 6,  sells: { cotton: 1, palmOil: 1 } },
  bahari:   { name: 'Bahari',          mode: 'sea',  weeks: 4, freightPerTon: 22, sells: 'all' },
  irin:     { name: 'Irin',            mode: 'land', weeks: 4, freightPerTon: 20, sells: { iron: 0.85, tools: 0.85, clothes: 1, furniture: 0.9, appliances: 0.85 }, transit: true }, // par la terre, à travers le col : seulement avec un accord de transit
  far:      { name: 'Marché lointain', mode: 'sea',  weeks: 7, freightPerTon: 30, sells: { clothes: 0.9 } },
  baraka:   { name: 'Baraka',          mode: 'sea',  weeks: 2, freightPerTon: 14, sells: { food: 1, saltFish: 1 } },
  ugwu:     { name: 'Ugwu',            mode: 'sea',  weeks: 2, freightPerTon: 14, sells: { sawnWood: 1, ironOre: 1, furniture: 1 } },
  mashakiri: { name: 'Mashakiri',      mode: 'sea',  weeks: 5, freightPerTon: 27, sells: { tools: 1, furniture: 1, iron: 1, appliances: 1 } },
  agba:     { name: 'Agba',            mode: 'land', weeks: 2, freightPerTon: 10, sells: { food: 1 } },
  aarin:    { name: 'Aarin',           mode: 'land', weeks: 2, freightPerTon: 10, sells: { food: 1, cotton: 0.9 } },
  miji:     { name: 'Miji',            mode: 'land', weeks: 3, freightPerTon: 10, sells: { cloth: 1, clothes: 1, tools: 1 } },
};
// Transport terrestre en charrette, compté dans les prix et dans les comptes des entreprises
const LAND = { costPerTonKm: 0.7 };
// Droits : douane à l'importation (réglable aux Finances), droit de sortie sur les produits de valeur, droit de quai
const TRADE_TAX = { customs: 0.08, customsMax: 0.20, exportDuty: 0.03, exportDutyGoods: ['palmOil'], quayPerTon: 1 };
// Exportations : prix « départ port » (FOB). L'acheteur paie ce bien au prix mondial plus son fret habituel (refFreightPerTon),
// moins le fret depuis Rasi : un produit lourd et bon marché ne s'exporte qu'à courte distance.
const EXPORT = { refFreightPerTon: 22 };
const TRADERS = {
  margin: 0.08,                   // marge des commerçants sur ce qu'ils revendent
  stockWeeks: 4,                  // stock visé par les commerçants (semaines de ventes)
  minImportValue: 300,            // pas de navire pour moins que cela
  startCash: 2500,                // fonds de roulement des commerçants en 1860 (apporté avec les colons) : 3 boutiques à 500 et 1 dépôt à 1 000
};
// Commerçants individuels (v2 finale, lot 6) : chacun sa caisse, ses boutiques, sa marge ; ils achètent à la Société nationale et aux producteurs
const MERCHANTS = {
  startCount: 4,             // les 2 500 apportés en 1860 : 2 commerçants de vivres, 1 de biens et 1 marchand de matériaux, installés au marché de la capitale (le marché est petit au départ : peu de commerçants, chacun avec de quoi vivre)
  startDepots: 1,            // dont 1 marchand de matériaux, qui prend un des 2 dépôts de départ (MARKET.capitalDepots)
  startCapital: 500,         // capital de départ d'un commerçant de boutique
  depotCapital: 1000,        // capital d'un marchand de matériaux (dépôt de 50 t) : la moitié d'un dépôt et 3 mois de frais
  graceMonths: 6,            // six mois de grâce après l'installation : aucune sortie (sauf une place reprise pour loyers impayés)
  lossMonths: 6,             // ensuite, sortie après 6 mois de pertes d'affilée (marge du mois moins loyers, vendeurs et son salaire)
  negociants: false,         // fonctions de négociant en pause (lot R12) : plus aucun commerçant ne le devient
  seedGoods: ['food', 'fish', 'clothes', 'soap', 'palmOil', 'rawWood', 'sawnWood'], // l'amorce de la première semaine ne remplit pas de stock de calcaire, briques, argile, outils
  license: 100,              // licence demandée au Commerce
  entryUnservedMonth: 300,   // un candidat se présente quand la demande non servie d'un marché dépasse 300 par mois…
  entryMarginCover: 2,       // … et que la marge de référence sur sa part attendue (ventes de la spécialité et ce qui manque, partagées entre les places) paie deux fois sa place (il vit de l'autre moitié)
  marginRange: [0.10, 0.14], // marge visée, tirée au hasard
  marginRef: 0.12,           // marge de référence
  marginStep: 0.005,         // la marge monte si le stock part trop vite, baisse s'il en reste
  marginBounds: [0.03, 0.25],
  stockWeeksRange: [2, 6],   // semaines de stock visées, tirées au hasard
  refSalesPerPostMonth: 2500,// ventes de référence par poste (commerçant ou vendeur)
  exitBuyback: 0.5,          // son stock est racheté à 50 % du prix du marché (par la Société nationale) ; le test de sortie (patrimoine sous zéro) le compte à ce prix
  exitNoSalesWeeks: 26,      // un commerçant qui n'a rien vendu pendant 26 semaines d'affilée sort de la course (après sa grâce), quel que soit son patrimoine
  ownerDrawQ: 1,             // le commerçant vit de sa marge : la moitié de la marge de la semaine, au plus un salaire Q
  keepWeeks: 1,              // fonds de roulement gardé en caisse avant le réassort : une semaine de frais fixes (place, vendeurs, son salaire)
  expandStockShare: 0.5,     // pour prendre une place de plus, il faut de quoi en remplir la moitié, plus 4 semaines de frais fixes
  negociantExtraWeeks: 2,    // un négociant passe de plus grosses commandes (semaines de stock en plus)
  specialties: { food: ['food', 'fish', 'saltFish', 'meat', 'milk', 'dairy', 'palmOil', 'salt'], goods: ['clothes', 'fineClothes', 'pottery', 'appliances', 'soap', 'cloth'], materials: ['rawWood', 'sawnWood', 'furniture', 'limestone', 'lime', 'cement', 'bricks', 'clay', 'tools', 'coal', 'charcoal'] },
  specialtyNames: { food: 'vivres', goods: 'habits et objets de la maison', materials: 'bois, matériaux et meubles' },
};
// Prix intérieurs : un bien produit à Rasi a son propre prix, qui flotte chaque semaine sous la parité import (plafond).
// Il suit la couverture : invendus des producteurs ÷ demande hebdomadaire moyenne (4 semaines). Pas de plancher : quand
// l'offre grandit (gains de productivité), le prix baisse librement. Ce qui l'arrête, c'est la réaction des producteurs :
// ils réduisent leurs effectifs, une société en perte fait faillite, et sous le prix d'un acheteur étranger, ils exportent d'abord.
const DOMESTIC_PRICE = {
  coverLow: 4,               // couverture sous 4 semaines de demande : le prix monte…
  coverHigh: 8,              // … au-delà de 8 semaines : il baisse ; entre les deux, il ne bouge pas
  maxStep: 0.01,             // pas = 1 % × min(1, écart relatif à la borne) : au plus 1 % par semaine
  demandWeeks: 4,            // demande hebdomadaire moyenne : sur les 4 dernières semaines
  techFloor: 0.05,           // borne technique (jamais sous 5 % du plafond, contre un prix nul) : ne sert pas dans une partie normale
  dropAlert: 0.10,           // alerte « Information » quand le prix baisse de plus de 10 % sur un an
  histMonths: 24,            // courbe sur 2 ans (un point par mois)
  costWeeks: 8,              // coût de revient moyen des producteurs : sur les 8 dernières semaines
};
// Lot R10, partie 8 (nouveauté 13 de l'archive) : un bien périssable (lait, noix de palme : GOODS.x.perishable) ne se garde pas au-delà de sa durée de conservation ;
// la couverture qui fait bouger son prix est plafonnée à cette durée (1 semaine), il n'y a pas de soldes différés, et son prix réagit plus vite (jusqu'à 10 % par semaine).
// Les autres horizons (stock des commerçants, des ateliers) étaient déjà limités à une semaine ; la perte est dans spoilStart / spoilEnd.
const PERISHABLE = { shelfWeeks: 1, skipClearance: true, priceMaxStep: 0.1 };
// Marchés : propriété publique du district ; places louées à la semaine ; deux zones : boutiques (5 t : vivres, habits, objets de la maison) et dépôts (50 t : matériaux)
const MARKET = {
  placeRentWeek: 10,         // loyer d'une place, par semaine
  // Trois zones, chacune avec ses places et sa file (décision de l'auteur, 25 décembre 2026) : vivres, objets de la maison, dépôts (matériaux et meubles).
  // Un marché s'ouvre d'un seul chantier de 30 places, 10 par zone ; ensuite, chaque zone s'allonge par tranches de 10 quand elle se remplit
  zones: { shops: { spec: 'food', type: 'marketShops', queue: 'shopQueue', name: 'boutiques de vivres', per: 100 }, homes: { spec: 'goods', type: 'marketHomes', queue: 'homeQueue', name: 'boutiques de la maison', per: 300 }, depots: { spec: 'materials', type: 'marketDepots', queue: 'depotQueue', name: 'dépôts', per: 600 } },
  step: 10, fullAt: 0.8, maxTranches: 3, // une zone prise à 80 % s'allonge ; per : habitants servis par place
  capitalShops: 10, capitalHomes: 10, // le marché de départ de la capitale : les mêmes 30 places
  capitalDepots: 10,
  townShops: 0,              // un nouveau bourg a son terrain de marché, à aménager (extension)
  shopT: 5, depotT: 50,      // capacité d'une boutique (12 m², 25 m² avec les allées) et d'un dépôt de bois (100 m², 300 m²)
  maxShare: 0.25,            // pas de place nouvelle au-delà de 25 % des places d'un marché, ni de 25 % des places d'un même type (BV4-2)
  unpaidWeeks: 4,            // une place impayée 4 semaines est reprise
  // Parts de marché : chaque commerçant attire une part de la demande = ses places × (prix le plus bas ÷ son prix)^4.
  // Il ne vend pas plus que son stock : ce qu'il ne peut pas servir se reporte sur les autres. 10 % plus cher : 68 % du poids.
  priceElasticity: 4,
  shareRounds: 8,            // tours de report de la demande d'un commerçant en rupture vers les autres
  // Ordre d'attribution des places libres (réforme future du Commerce : 'queue', 'seniority', 'auction')
  allocation: ['incumbents', 'queue'],
};
// Ce que les colons ont apporté en 1860 : le premier stock des commerçants
const START_MARKET = { food: 400, clothes: 300, appliances: 6 };

// Agrandissement des sites : chaque niveau ajoute 50 % de postes, à prix fixe (BUILDING : bâtiment de 10 niveaux, extensions au-delà)
// ---------- Société nationale de distribution (entreprise publique) ----------
// Elle importe ce que l'État commande, détient les stocks du port et des entrepôts (biens d'équipement, intermédiaires,
// matériaux, vivres des camps) et les revend au coût rendu plus sa marge à qui en a besoin : chantiers de l'État,
// entreprises publiques, sociétés privées. Les commerçants privés gardent les biens des ménages.
const DISTRIBUTION = {
  name: 'Société nationale de distribution',
  capitalShare: 0.5,     // capital de départ : la moitié du Trésor à son lancement (tout l'approvisionnement passe par elle)
  capital: 30000,        // capital d'une partie ancienne (la Société existait avant cette règle)
  margin: 0.05,          // marge de distribution sur le coût rendu
  recapital: 10000,      // recapitalisation par le Trésor, à la demande du joueur
  forecastWeeks: 4,      // moyenne des ventes des 4 dernières semaines : sert aux soldes (plus d'importation sur cette prévision depuis V4E-2, voir SPREAD)
  noForecastImport: ['fish'], // le poisson vient des pêcheries du pays : la Société n'en importe pas
  // 2. Soldes : un stock qui dort (plus de 26 semaines de ventes, ou rien ne se vend) est vendu 30 % moins cher
  clearanceWeeks: 26,
  clearanceDiscount: 0.3,
  // 3. Vieux stock : ce qu'elle garde depuis plus de 26 semaines malgré les soldes (déstockage manqué), au-delà des réserves de
  // l'État, part à l'export en priorité (contrats et accords), avant le stock des producteurs
  oldStockWeeks: 26,
};

// Valeurs de départ, à calibrer
// Le fret et la traversée dépendent de la route (ROUTES) ; la route la moins chère, rendu au dépôt, est choisie
const IMPORT = {
  shipCapacityT: 100,  // cargaison maximale d'un navire (lot R2c : 100 t, plusieurs navires pour un gros lot)
  loadingWeeks: 1,     // chargement au port d'origine
  shipNames: ['Albatros', 'Mouette', 'Étoile du Sud', 'Fortune', 'Hirondelle', 'Alcyon',
              'Persévérance', 'Cormoran', 'Vigilante', 'Espérance', 'Goéland', 'Concorde'],
};

// Sans quai, on décharge à la plage par chaloupes : capacité faible
const PORT = { name: 'Port de débarquement', builtName: 'Port', beachUnloadTPerWeek: 25 };
// Vocation d'un port (Transports › Ports et navires)
const PORT_VOCATIONS = { mixed: 'Polyvalent', import: 'Import', export: 'Export' }; // ancienne vocation des ports (supprimée le 7 décembre 2026) : ne sert plus qu'à lire le journal des anciennes parties
// Vocation d'un entrepôt (Transports › Entrepôts)
const WAREHOUSE_VOCATIONS = { mixed: 'Polyvalent', distrib: 'Distribution', goods: 'Dédié' };
// Un port grandit par quais (lot V4-L1) : un quai fait 100 m (le nombre de quais d'une case est bornée par sa côte utilisable, coastM ÷ 100 m), débite 150 t
// par semaine et emploie 1 Q (chef de quai) et 12 N (dockers) ; sans quai, la plage débite 25 t. L'entrepôt du port : 600 t par quai (300 t sans quai).
const QUAY = { lengthM: 100, tPerWeek: 150, beachT: 25, wildT: 60, wildStaff: { N: 2 }, wildOpex: 250, staff: { Q: 1, N: 12 }, opexMonth: 400, warehouseT: 600, beachWarehouseT: 300 };
// L'autorité portuaire (une entreprise publique) agrandit son port elle-même : quai utilisé à 80 % pendant 8 semaines de suite, elle bâtit un quai
// en bois sur ses recettes, quand sa caisse couvre le chantier (sans avance de la tutelle), dans la limite de la côte (7 décembre 2026, décision de l'auteur)
const PORT_EXPAND = { growFill: 0.8, growWeeks: 8, kind: 'wood' };
// Lot V4-L1 : un quai polyvalent prend tout à son débit de base ; un équipement le spécialise dans une catégorie de biens : son débit pour elle monte de `gain`
// (en part du débit de base), il lui faut `N` dockers de plus ; les autres biens passent au débit de base. L'équipement est un chantier des Transports (le tiers d'un quai en bois).
// Le bétail et les passagers gardent le quai des voyageurs (BV4-7) ; les biens frais ne s'échangent pas avec l'étranger.
const QUAY_CATS = {
  bulk:    { name: 'Vrac solide',        gear: 'trémies, tombereaux et pelles',  goods: ['ironOre', 'coal', 'limestone', 'clay', 'charcoal'], gain: 0.5, N: 6 },
  stacked: { name: 'Matériaux empilés',  gear: 'chaîne de manutention et aire d’empilage', goods: ['bricks'],                  gain: 0.3, N: 6 },
  timber:  { name: 'Bois et barres',     gear: 'grue à bras et parc à bois',     goods: ['rawWood', 'sawnWood', 'ironBars'],         gain: 0.5, N: 4 },
  liquid:  { name: 'Liquides',           gear: 'cuves, fûts et pompes à bras',   goods: ['palmOil'],                                 gain: 1,   N: 2 },
  sacks:   { name: 'Sacs',               gear: 'palans et magasin couvert',      goods: ['food', 'palmFruit', 'salt', 'lime', 'cement'],                       gain: 0.5, N: 4 },
  crates:  { name: 'Caisses et ballots', gear: 'palans et hangar fermé',         goods: ['tools', 'cotton', 'cloth', 'clothes', 'fineClothes', 'leather', 'furniture', 'appliances', 'soap', 'hides', 'dairy', 'saltFish'], gain: 0.5, N: 4 },
};
const quayCatOf = g => Object.keys(QUAY_CATS).find(c => QUAY_CATS[c].goods.includes(g)) || null;
// Un quai décharge au coût de ses dockers plus 10 % (la marge de toute société publique) ; une marchandise laissée au port (hors la Société, dont il est l'entrepôt de départ)
// paie un droit de stationnement après 2 semaines libres ; passé 6 mois, elle est saisie et liquidée au port à 50 % du prix du marché (le produit revient au port).
const PORT_FEES = { authKeepWeeks: 26, margin: 0.10, storageFreeWeeks: 2, storagePerTWeek: 0.5, liquidateWeeks: 26, liquidateShare: 0.5 };
// Fret selon le port d'arrivée : un port proche du côté d'où vient le navire paie moins de fret et attend moins
// (côté de la carte par route maritime ; jusqu'à ±15 % de fret, une semaine de plus pour le côté opposé)
const ROUTE_SIDE = { visiwani: 'east', bahari: 'south', irin: 'west', far: 'south' };
const PORT_FREIGHT = { near: 0.85, far: 1.15, extraWeekBeyond: 0.6 };
// Cabotage : petit navire côtier entre deux ports, fret bas par tonne
const CABOTAGE = { freightPerTon: 3, weeks: 1 };
// Mouillage (R2g) : deux semaines libres devant le port ; au-delà, le propriétaire de la cargaison paie chaque semaine au pays du navire
// la moitié de ce que le navire gagne par semaine de voyage (fret de ce qui reste à bord divisé par la durée du voyage ; l'auteur, 22 novembre) ;
// à la fin des deux semaines,
// le navire part seul, une fois, vers le port de Rasi qui le déchargera le plus tôt
const ANCHORAGE = { freeWeeks: 2, rate: 0.5 };

// Transport à terre hors route : charrettes à bœufs à la vitesse de marche
const TRANSPORT = { startCarts: 25, cartTons: 1, get driverWageMonth() { return driverPay(); } };
// Lots entiers (7 décembre 2026, décision de l'auteur) : ce qui se compte dans ces unités ne bouge que par unités entières (lotUp, lotDown, sim_logistics.js) ;
// les autres biens (tonnes, milliers de briques…) jamais par moins d'une unité. La fraction reste sur place : une caisse entamée se consomme sur le site.
const WHOLE_UNITS = ['caisses', 'sacs', 'têtes', 'peaux', 'charrettes', 'personnes', 'carrosses', 'chalands', 'pièces', 'machines', 'tenues'];
// Contenants (12 décembre 2026) : dans quoi chaque bien voyage ; ils décident des modes possibles. kg : poids d'un contenant ;
// porte : un porteur le prend (25 kg au plus) ; wagon : couvert, plat, ouvert ou bestiaux. Les unités et les prix du jeu ne changent pas.
const PORTER_LOAD_KG = 25;
const CONTAINERS = {
  rawWood: { name: 'grume', kg: 500, wagon: 'plat' },        sawnWood: { name: 'botte', kg: 100, wagon: 'plat' },
  iron: { name: 'botte', kg: 50, wagon: 'plat' },             limestone: { name: 'vrac', kg: 25, wagon: 'ouvert' },
  clay: { name: 'vrac', kg: 25, wagon: 'ouvert' },            ironOre: { name: 'vrac', kg: 25, wagon: 'ouvert' },
  coal: { name: 'vrac', kg: 25, wagon: 'ouvert' },
  charcoal: { name: 'sac', kg: 25, wagon: 'couvert' },        bricks: { name: 'charge de 10 briques', kg: 25, wagon: 'ouvert' },
  tools: { name: 'caisse', kg: 50, wagon: 'couvert' },        food: { name: 'sac', kg: 100, wagon: 'couvert' },
  cotton: { name: 'balle', kg: 100, wagon: 'couvert' },         cloth: { name: 'rouleau', kg: 25, wagon: 'couvert' },
  clothes: { name: 'ballot', kg: 25, wagon: 'couvert' },       fineClothes: { name: 'ballot', kg: 25, wagon: 'couvert' },
  leather: { name: 'rouleau', kg: 25, wagon: 'couvert' },      pottery: { name: 'panier', kg: 25, wagon: 'couvert' },
  furniture: { name: 'meuble', kg: 60, wagon: 'couvert' },     appliances: { name: 'caisse', kg: 40, wagon: 'couvert' },
  soap: { name: 'caisse', kg: 25, wagon: 'couvert' },         lime: { name: 'sac', kg: 25, wagon: 'couvert' },            cement: { name: 'sac', kg: 25, wagon: 'couvert' },
  palmOil: { name: 'fût', kg: 200, wagon: 'couvert' },        palmFruit: { name: 'panier', kg: 25, wagon: 'couvert' },
  fish: { name: 'panier', kg: 25, wagon: 'couvert' },         meat: { name: 'baril', kg: 100, wagon: 'couvert' },
  milk: { name: 'bidon', kg: 20, wagon: 'couvert' },          hides: { name: 'peau', kg: 10, wagon: 'couvert' },
  dairy: { name: 'pot', kg: 25, wagon: 'couvert' },          salt: { name: 'sac', kg: 25, wagon: 'couvert' },
  saltFish: { name: 'panier', kg: 25, wagon: 'couvert' },
  cattle: { name: 'sur pied', kg: 300, wagon: 'bestiaux', walks: true },
  carriage: { name: 'carrosse', kg: 350, wagon: 'plat' },
  rails: { name: 'botte de rails', kg: 200, wagon: 'plat' },
  machines: { name: 'machine', kg: 3000, wagon: 'plat' },
};
const portable = g => !!CONTAINERS[g] && !CONTAINERS[g].walks && CONTAINERS[g].kg <= PORTER_LOAD_KG;
// Marché du transport (12 décembre 2026) : un seul pool d'ordres, servi par classe de priorité quand les charrettes manquent ;
// la classe 0 est l'ordre public de priorité de l'État (state.transportDecree, une des classes 1 à 7)
const TRANSPORT_MARKET = {
  penaltyWeek: 0.02,   // 2 % de la valeur en retard, par semaine, payés à l'acheteur par le fautif (vendeur ou transporteur)
  franchiseWeeks: 1,   // une semaine de retard sans pénalité
  porterKmDay: 25,     // un porteur fait 25 km par jour avec sa charge
  porterMaxKm: 50,     // option porteurs d'un contrat : acceptés jusqu'à 50 km (deux jours de marche)
};
const TRANSPORT_CLASSES = ['Ordre public de priorité', 'Vivres', 'Matériaux de chantier', 'Livraisons aux bâtiments alimentaires',
  'Livraisons aux bâtiments de la construction', 'Outils', 'Le reste, au plus offrant', 'Transferts d’entrepôt à entrepôt'];
// Le fleuve (12 décembre 2026) : la Société des transports fluviaux, ses ports et ses chalands de 20 t ; prix calé sur la charrette, baissé de 5 %
// par mois tant que la demande monte sans que le bénéfice baisse (garde-fous : remonte au-delà de 90 % de remplissage ou après 2 mois de bénéfice en baisse)
const RIVER = { name: 'Société des transports fluviaux', capital: 5000, bargeT: 20, crew: { N: 8, Q: 1 }, downKmDay: 40, upKmDay: 15,
  bargeLifeYears: 15, upkeepPlanksYear: 0.2, priceStep: 0.05, fullUse: 0.9, minFactor: 0.1, startBarges: 0, takes: 0.9, wins: 0.97,
  // La concurrence et les ports fluviaux publics (Charles, 26 décembre 2026, 11 h 28 et 13 h 02). quay : les tonnes qu'un appontement manie par semaine, son droit à la tonne, chargée ou déchargée, le même pour tous, et ce que gagnent ses dockers à la tonne ;
  // enter : les chalands bien remplis qu'il faut sur le fleuve pour qu'un patron s'y lance ; every : les jours entre deux entrées ; months : ses mois de perte avant de partir ; resale : ce que vaut un chaland revendu
  quay: { t: 60, fee: 1.2, docker: 0.8, full: 0.8, weeks: 8, keep: 2500 }, enter: 2, every: 180, months: 6, resale: 0.5 }; // takes : la part de ce que la charrette laisse que la compagnie prend ; wins : le fleuve gagne à 3 % de moins
// Les canaux, la lagune et l'agence du fleuve (Charles, 26 décembre 2026, 14 h 09 à 14 h 40). Les cases, les trois canaux et l'agence permanente sont de lui ; les chiffres sont des propositions.
// lagoonKmDay, canalKmDay : ce que fait un chaland par jour ; deltaDays : ce que la vase du delta lui fait perdre ; lockDays : les écluses de la colline ; load : ce que le lit creusé ajoute à une charge
// staff : le bureau, par mois ; base : l'entretien d'un km d'eau, par an ; rate : celui d'un ouvrage, en part de sa valeur ; silt, mend : ce que le fond perd et regagne par mois ; close : sous ce niveau, les navires n'entrent plus
// calm : un port à trois cases d'un canal de mer ouvert travaille à l'abri ; toll : le péage d'une tonne, chaland dans la colline, navire à l'abri ; landing : les tonnes par mois qui valent un port de plus
const WATERWAY = { name: 'Agence du fleuve', lagoonKmDay: 30, canalKmDay: 20, deltaDays: 1, lockDays: 0.5, load: 1.5, staff: 900, base: 150, rate: 0.05, silt: 0.02, mend: 0.015, floor: 0.4, close: 0.6,
  dredge: { years: 5, margin: { grand: 0.12, plant: 0.2, other: 0.22, home: 0.17 }, wages: 0.6, alone: 1.3 }, calm: { reach: 3, gain: 0.5 }, toll: { hill: 1, ship: 0.6 }, landing: { t: 20, every: 91 }, live: 3, keepMonths: 6,
  pop: 5000, ask: 365, share: { small: 0.05, big: 0.15 }, centre: 8000,
  works: {
    delta: { name: 'Curer le delta', at: ['G17'], items: [['riverDelta', 'G17']], text: 'La vase n’arrête plus les chalands entre le fleuve et la lagune : un jour de gagné à chaque passage.' },
    ouest: { name: 'Canal de l’ouest', at: ['F18'], items: [['seaCanal', 'F18']], text: 'La mer rejoint la lagune près d’Uzola : les navires y entrent, et les ports voisins débitent la moitié de plus.' },
    lit: { name: 'Creuser le lit du fleuve', at: ['O14', 'K14', 'G15'], items: [['riverBed', 'O14'], ['riverBed', 'K14'], ['riverBed', 'G15']], text: 'Un chaland porte 30 tonnes au lieu de 20 : le transport coûte moins cher.' },
    boucle: { name: 'Couper la boucle', at: ['H14'], items: [['riverLoop', 'H14']], text: 'Le fleuve va droit de H14 à G14 : dix kilomètres de moins.' },
    centre: { name: 'Canaux du centre', big: true, at: ['K15', 'K16', 'K19'], items: [['seaCanal', 'K19'], ['hillCanal', 'K16'], ['hillCanal', 'K15'], ['hillCanal', 'K16'], ['hillCanal', 'K15'], ['riverPort', 'K14', 1], ['port', 'K16', 1], ['riverPort', 'K16', 1], ['port', 'K19', 1], ['riverPort', 'K19', 1]], text: 'Le fleuve rejoint la lagune en K15 et K16, la lagune rejoint la mer en K19, avec des quais des deux côtés. Le centre exporte et importe sans passer par l’ouest.' },
  } };
// Le rail (12 décembre 2026) : projet de l'État, une compagnie par ligne, une gare par case ; voie unique métrique ; trains de 100 t ;
// double locomotive sur une ligne qui passe par un col ; charbon de bois ; quotas par tronçon et par gare de départ (demande des 6 derniers mois)
const RAIL = { volumeT: 200, trainT: 100, wagonT: 10, kmh: 20, hoursPerDay: 11, stopHours: 0.25,
  crew: { T: 1, Q: 1, N: 2 }, cantonnierKm: 2, charcoalPer100Km: 1.2,
  locoPrice: 20000, wagonPrice: 1000, orderWeeks: 8, capital: 32000,
  perKm: { N: 60, Q: 5, T: 0.5, rails: 40, sawnWood: 70, limestone: 500, iron: 2, tools: 5 },
  upkeepKmYear: { sawnWood: 9, iron: 1, tools: 1 }, quotaMonths: 6, newStationShare: 0.5, stationCapacityT: 100,
  priceStep: 0.05, fullUse: 0.9, minFactor: 0.05,
  stationCrew: { Q: 1, N: 2 }, shopCrew: { Q: 2 } }; // 13 décembre 2026 : par gare, un chef de gare Q et deux hommes d'équipe N ; par ligne, l'atelier (ajusteur et forgeron Q)
const FOOD_SITES = ['farm', 'fishery', 'ranch', 'slaughterhouse', 'dairyWorks', 'saltworks', 'curing', 'palm', 'oilMill'];
const BUILD_SITES = ['logging', 'sawpit', 'quarry', 'clayPit', 'brickworks', 'limeKiln', 'cementWorks'];
// Charrettes à bœufs selon la surface (vitesse par rapport à la marche, 1 = 30 km par jour ; charge par charrette).
// Le gain des routes vient surtout de la charge et de la régularité. Charges relevées de 50 % le 7 décembre 2026 (décision de l'auteur) : le charroi rendait le bien plus cher que lui-même sur 5 à 15 km.
const CART_SURFACE = {
  offroad: { name: 'hors piste',      speed: 0.4, load: 0.75 },  // ~12 km par jour, sur terrain plat
  track:   { name: 'piste',           speed: 0.7, load: 1.5 },    // ~20 km par jour
  paved:   { name: 'route empierrée', speed: 0.9, load: 2.25 },  // ~27 km par jour, praticable toute l'année
};
// Lot V4-L2 : une charrette = un carrosse et 2 bœufs dressés ; son coût d'un jour de route se recalcule sur les prix (cartCosts, sim_logistics.js) :
// charretier, ration des bœufs (1 sac de vivres par bœuf et par mois, la pâture est comprise), bouviers (un pour 10 bœufs), usure du carrosse et des bœufs.
// Un carrosse : 0,3 t de planches, 0,02 t de fer, 1 caisse d'outils, et une semaine d'un charron Q avec son apprenti N ; il dure 10 ans. Un bœuf sert environ 8 ans ;
// environ 5 % des bœufs achetés sont inaptes au dressage (8 semaines, ration et bouvier compris) et revendus. Hors piste, 0,5 t à 12 km/j : le tarif suit ce coût.
// Parc à charrettes (13 décembre 2026) : un bâtiment (enclos, étable, hangar) que bâtit sur sa caisse qui veut un service de charrettes ;
// on y assemble un carrosse et 2 bœufs, dressés 8 semaines. 10 charrettes en dressage à la fois ; 2 bouviers (N) et un dresseur (Q)
const CART_PARK = { slots: 10, crew: { N: 2, Q: 1 }, retryDays: 28,
  nearDays: 5,                          // la Société dresse au parc le plus proche qui a de la place, s'il est à moins de 5 jours de marche de l'entrepôt ; sinon elle en bâtit un à l'entrepôt
  privateMinImports: 10, privateWindowDays: 182, // un Atelier bâtit un parc pour vendre des charrettes dressées si la Société en a importé au moins 10 en 6 mois…
  privateCashMonths: 3 };               // … qu'il les vend moins cher que l'import et que sa caisse couvre le chantier et 3 mois du parc
const CART_REAL = { carriage: { sawnWood: 0.3, iron: 0.02, tools: 1 }, carriageLifeYears: 10, oxPerCart: 2, oxLifeYears: 8, oxPerHerder: 10, rationSacsMonth: 1, trainWeeks: 8, unfit: 0.05, daysPerMonth: 30 };
// Tarif du charroi : l'aller et le retour de la charrette, une demi-journée de chargement et de déchargement,
// et 10 % pour l'usure de l'attelage et de la charrette
// Les biens qui voyagent mal (Charles, 26 décembre 2026). bulk : les briques et l'argile pèsent trop pour leur prix, une charrette en prend une fraction ;
// week : ce qui casse par semaine de voyage entre deux pays ; day : ce qui casse par jour de charrette
const BULKY = { bricks: 2, clay: 3 }, FRAGILE = { pottery: { week: 0.05, day: 0.01 }, bricks: { week: 0.02, day: 0 } };
const CART_TARIFF = { roundTrip: 2, handlingDays: 0.5, wear: 0.1 };
// Entrepôts : capacité de stockage (t). Les charrettes sont rattachées à un entrepôt : elles partent de lui ou viennent à lui.
// Poste juxtaposé (commerce terrestre avec Agba, Aarin, Miji ; conception du 6 décembre 2026) : un par pays, de 1 à 5 niveaux ;
// par niveau, 50 t par semaine dédouanées (entrées et sorties), 200 têtes de bétail, 100 t d'entrepôt de transit
const POSTS = { staff: { Q: 1, N: 4 }, margin: 0.10, tPerLevel: 50, cattlePerLevel: 200, transitTPerLevel: 100, maxLevel: 5,
  expand: { materials: { sawnWood: 20, limestone: 10, tools: 4 }, labor: { N: { monthMen: 6, max: 4 }, Q: { monthMen: 2, max: 1 } } } };
const WAREHOUSE = { capacityT: 300, borderCapacityT: 200, startCartsBorder: 0 };
// Stockage d'un site de production sans entrepôt sur sa case : plein, la production s'arrête jusqu'à la collecte
// (les sites primaires ont leur propre tampon, SITE_BUFFER)
const SITE_STORAGE_T = 60;
const SITE_STORAGE_LEVEL = 0.25; // lot V4E : +25 % de la capacité initiale par niveau du site

