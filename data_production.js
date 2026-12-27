'use strict';
// Rasi – données de production : biens (GOODS), entreprises publiques, secteur privé, friches, agrandissements, effectifs,
// demande de la construction, comptes annuels, répartition du dividende, sites et tampons.


// ---------- Marchandises et importations ----------
// tons : poids d'une unité ; importPrice : prix d'achat à l'étranger par unité (hors fret)
// fleet : l'unité rejoint la flotte de transport au lieu d'aller en stock
// well : disponible sans limite au port (puits), jamais importé
// workers : l'unité est une équipe d'ouvriers étrangers qui rejoint la main-d'œuvre au débarquement
const GOODS = {
  rawWood:   { name: 'Bois brut',          unit: 't',          tons: 1,    importPrice: 8 },
  sawnWood:  { name: 'Planches',           unit: 't',          tons: 1,    importPrice: 34, fp: true }, // 34 : une fosse de sciage reste limite rentable même quand le bois brut est à son plafond (produit de deuxième rang)
  iron:      { name: 'Fer en barres',      unit: 't',          tons: 1,    importPrice: 150 },
  limestone: { name: 'Calcaire',           unit: 't',          tons: 1,    importPrice: 5 },
  tools:     { name: 'Outils',             unit: 'caisses',    tons: 0.05, importPrice: 25 },
  food:      { name: 'Vivres',             unit: 'sacs',       tons: 0.1,  importPrice: 134.4 }, // sac de 100 kg (128 + 5 %, 21 novembre 2026 : une ferme gagne 21 % au plafond) ; rendu au port (fret, douane) ≈ 1 470 la tonne
  // Habits et objets de la maison (25 décembre 2026, chaînes de l'auteur du 16 décembre) : de vrais biens, à la place des « biens de consommation ».
  // importPrice : ce que vendent des pays déjà avancés. La confection vit dès 1860 avec du tissu importé ; le tissage et le champ de coton attendent la recherche ;
  // un meuble ou un appareil importé coûte bien moins que le premier fait ici
  cotton:    { name: 'Coton égrené',       unit: 'kg',         tons: 0.001, importPrice: 6 },
  cloth:     { name: 'Cotonnade',          unit: 'kg',         tons: 0.001, importPrice: 13 },
  clothes:   { name: 'Habits',             unit: 'tenues',     tons: 0.0004, importPrice: 8.5 },
  fineClothes: { name: 'Habits de fête',   unit: 'tenues',     tons: 0.0008, importPrice: 75 },
  leather:   { name: 'Cuir',               unit: 'kg',         tons: 0.001, importPrice: 8 },
  pottery:   { name: 'Poterie',            unit: 'pièces',     tons: 0.003, importPrice: 0.6, openFrom: ['visiwani', 'baraka', 'ugwu'], noTrade: true }, // elle casse en route : plus le vendeur est loin, plus elle coûte (FRAGILE) ; achetée sans contrat, jamais dans les accords
  furniture: { name: 'Meubles',            unit: 'pièces',     tons: 0.06, importPrice: 61 },
  appliances: { name: 'Appareils du foyer', unit: 'pièces',    tons: 0.04, importPrice: 32 }, // marmites, lampes, poêles, horloges
  // Lot R5 : le poisson, la viande et le lait ne s'importent ni ne s'exportent (pas de froid en 1860) : localOnly (le plafond de leur prix
  // est leur prix de référence) et noTrade (jamais dans les contrats, accords, offres ni études de marché)
  fish:      { name: 'Poisson',            unit: 'kg',         tons: 0.001, importPrice: 2, localOnly: true, noTrade: true, perishable: true }, // au kilo ; 13 décembre 2026 (décision du 10 décembre) : périssable, vendu deux semaines à l'avance (S-2), la pêche réglée sur ce qui est vendu
  palmOil:   { name: 'Huile de palme',     unit: 't',          tons: 1,    importPrice: 1700 }, // lot R5 : l'huile s'échange comme les autres biens (et se mange : HOUSEHOLDS.oilShare) ; seuls les périssables ne s'échangent pas
  // Phase 2 : énergie et nouvelles chaînes. localOnly : ne voyage pas par mer (trop pondéreux ou trop fragile pour son prix) ;
  // importPrice sert alors de prix de référence intérieur. Briques : prix de référence 30 les 1 000 (cahier des charges).
  charcoal:  { name: 'Charbon de bois',    unit: 't',          tons: 1,    importPrice: 150 },
  // Charbon minéral (22 décembre 2026) : 32 MJ par kg, contre 29 pour le charbon de bois et 15 pour le bois ; il remplace les deux à la forge, à la briqueterie, à la savonnerie, au train et dans les poêles (COAL)
  coal:      { name: 'Charbon minéral',    unit: 't',          tons: 1,    importPrice: 22 },
  ironOre:   { name: 'Minerai de fer',     unit: 't',          tons: 1,    importPrice: 40 },
  clay:      { name: 'Argile',             unit: 't',          tons: 1,    importPrice: 4 },
  bricks:    { name: 'Briques',            unit: 'milliers',   tons: 2.5,  importPrice: 30, fp: true },
  // Chaux et ciment (26 décembre 2026) : le mortier de tout ce qui se bâtit en briques (MORTAR). Une tonne de ciment en remplace deux de chaux ; importées par sacs au sec, elles coûtent cher : le four du pays, près de sa carrière, vit sous ce prix
  lime:      { name: 'Chaux',              unit: 't',          tons: 1,    importPrice: 70 },
  cement:    { name: 'Ciment',             unit: 't',          tons: 1,    importPrice: 160 },
  soap:      { name: 'Savon',              unit: 't',          tons: 1,    importPrice: 600 }, // prix de référence 0,6 le kg
  // Lot R5 : élevage et huilerie. Le bétail sur pied s'échange depuis le lot R5b (liveTrade) ; le lait se perd après
  // une semaine, les noix de palme aussi (perishable : ce qui reste en stock d'une semaine à l'autre est perdu) ; la viande vaut 3,5 le kg
  cattle:    { name: 'Bétail sur pied',    unit: 'têtes',      tons: 0.3,   importPrice: 380, liveTrade: true }, // lot R5b : les bœufs voyagent avec leurs vivres (CATTLE_TRIP, liveTrade) ; 13 décembre 2026 : ils s'importent comme les autres biens (la Société importe ce que la bourse ne trouve pas)
  milk:      { name: 'Lait',               unit: 'litres',     tons: 0.001, importPrice: 0.67, localOnly: true, noTrade: true, perishable: true }, // 13 décembre 2026 (validé) : le lait couvre la ration des bêtes (coût 0,56 + 20 %)
  meat:      { name: 'Viande de bœuf',     unit: 'kg',         tons: 0.001, importPrice: 3.5, localOnly: true, noTrade: true, perishable: true }, // 13 décembre 2026 (décision du 10 décembre) : périssable, vendue en S-2 comme le poisson
  hides:     { name: 'Peaux de bête',      unit: 'peaux',      tons: 0.01,  importPrice: 15, localOnly: true, fp: true },
  // Produits laitiers (22 décembre 2026 ; conception de l'auteur du 23 novembre) : un seul bien ; 8 litres de lait pour 1 kg, il se garde et s'échange, contrairement au lait
  // Sel et poisson salé ou fumé (25 décembre 2026, chaînes de l'auteur du 16 décembre) : deux biens qui se gardent et voyagent, contrairement au poisson frais
  salt:      { name: 'Sel',                unit: 'kg',         tons: 0.001, importPrice: 1.4 }, // 0,85 le kg à la première saline du pays, bouilli au bois ; importé, en petits lots, il revient plus cher : une saline vit dès 1860
  saltFish:  { name: 'Poisson salé ou fumé', unit: 'kg',       tons: 0.001, importPrice: 9 }, // 3 kg de poisson frais en donnent 1
  dairy:     { name: 'Produits laitiers',  unit: 'kg',         tons: 0.001, importPrice: 8 }, // le lait à son plafond (0,67) en coûte déjà 5,4 : une laiterie pleine vit encore, et peut exporter après le fret, le quai et la maison de commerce
  palmFruit: { name: 'Noix de palme',      unit: 't',          tons: 1,     importPrice: 222, localOnly: true, noTrade: true, perishable: true, fp: true }, // premier rang : la palmeraie est rentable (0,55 t par cueilleur, 122 %) ; l'huilerie, de deuxième rang, est limite rentable même à ce plafond (110 %)
  water:     { name: 'Eau',                unit: 't',          tons: 1,    importPrice: 0, well: true },
  // Charronnerie (12 décembre 2026) : le carrosse, corps de la charrette, fabriqué par les charrons ; la charrette = un carrosse et 2 bœufs dressés
  carriage:  { name: 'Carrosses',          unit: 'carrosses',  tons: 0.35, importPrice: 110 },
  machines:  { name: 'Machines',           unit: 'machines',   tons: 3,    importPrice: 900 }, // l'équipement des améliorations (presses, treuils, manèges…) : une pièce vaut une caisse d'outils d'équipement
  rails:     { name: 'Rails',              unit: 't',          tons: 1,    importPrice: 200 }, // rails d'acier, importés d'Irin
  barge:     { name: 'Chalands', unit: 'chalands', tons: 4, importPrice: 1000, fleet: true }, // le chaland de 20 t (8 bateliers et un patron)
  loco:      { name: 'Locomotives', unit: 'locomotives', tons: 30, importPrice: 20000, fleet: true }, // une locomotive à vapeur, livrée par navire ou par la frontière (14 décembre 2026)
  wagon:     { name: 'Wagons', unit: 'wagons', tons: 4, importPrice: 1000, fleet: true },
  cart:      { name: 'Charrettes à bœufs', unit: 'charrettes', tons: 0.5,  importPrice: 200, fleet: true },
  // Passagers des canaux d'immigration (jalon 8) : on ne les achète pas, ils voyagent sur les mêmes navires
  colonists: { name: 'Colons de Bahari',   unit: 'personnes',  tons: 0.115, importPrice: 0, migrants: 'founders' },
  contractWorkers: { name: 'Travailleurs sous contrat de Visiwani', unit: 'personnes', tons: 0.115, importPrice: 0, migrants: 'contract' },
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
  coalMine:  { name: 'Mines de charbon publiques' },
  bloomery:  { name: 'Fonderies publiques' },
  clayPit:   { name: 'Argilières publiques' },
  brickworks: { name: 'Briqueteries publiques' },
  limeKiln:  { name: 'Fours à chaux publics' },
  cementWorks: { name: 'Cimenteries publiques' },
  soapworks: { name: 'Savonneries publiques' },
  ranch:     { name: 'Ranchs publics' },
  slaughterhouse: { name: 'Abattoirs publics' },
  dairyWorks: { name: 'Laiteries publiques' },
  saltworks: { name: 'Salines publiques' },
  curing:    { name: 'Saloirs publics' },
  oilMill:   { name: 'Huileries publiques' },
  cottonField: { name: 'Champs de coton publics' },
  weaving:   { name: 'Tissages publics' },
  tailor:    { name: 'Ateliers de confection publics' },
  fineTailor: { name: 'Maisons de couture publiques' },
  tannery:   { name: 'Tanneries publiques' },
  pottery:   { name: 'Poteries publiques' },
  furnitureWorks: { name: 'Usines de meubles publiques' },
  applianceWorks: { name: 'Usines d’appareils publiques' },
  cartwright: { name: 'Charronneries publiques' },
};
// ---------- Secteur privé (investisseurs) ----------
// Un entrepreneur emprunte à l'épargne du pays (réserve privée), bâtit un site, le fait tourner, paie l'impôt sur les sociétés,
// rembourse son prêt sur ses bénéfices et verse le reste à ses propriétaires (revenu des ménages). Une fois remboursé, il recommence.
// Lot R3 : un investisseur décidé dépose un dossier ; l'épargne privée le décide un mois plus tard. Le prêt s'amortit sur 36 mois
// (mensualité fixe, première échéance à la mise en service) ; la société rembourse d'avance la moitié de son bénéfice après impôt.
// Les catégories calculées d'un site (fiches de décision par type de bâtiment, section 6, décidées le 10 décembre 2026) : un site prend ou perd
// une catégorie selon ce que coûte réellement son mois (moyenne de 13 semaines, au prix du marché, même ce qu'il produit lui-même), pas selon son type.
// Entrée au seuil in, sortie sous le seuil out (l'écart évite qu'un site change de règles d'un mois à l'autre). Les catégories se cumulent.
const SITE_CATEGORIES = {
  labor:      { name: 'exclusif de travail', in: 0.6, out: 0.5 },                    // salaires ÷ coût du mois
  mp:         { name: 'gros utilisateur de matières premières', in: 0.5, out: 0.4 },  // matières premières ÷ coût du mois
  tech:       { name: 'intrants techniques', in: 0.25, out: 0.2 },                    // outils d'usure, entretien des machines, bœufs et leurs vivres ÷ coût du mois
  herd:       { name: 'producteur différencié', in: 12, out: 8 },                    // valeur du troupeau ÷ coût du mois, en mois
  occasional: { name: 'vendeur occasionnel', in: 0.5, out: 0.4 },                    // part des ventes qui va aux chantiers
  perishable: { name: 'flux très tendu périssable' },                                // achète ou vend un bien périssable (dès le premier, tant qu'il en touche)
  tenseProd:  { name: 'producteur à flux tendu', weeks: 2 },                         // définition de l'auteur (13 décembre) : un atelier qui ne peut pas stocker 2 semaines de ses intrants (processus vorace)
  tenseSell:  { name: 'vendeur à flux tendu', share: 0.05 },                         // définition de l'auteur (13 décembre) : il vend un bien périssable, ou il tient au moins 5 % du marché de son bien (le marché sent son absence)
  weeks: 13,
};
// Les périssables (13 décembre 2026, règle de l'auteur) : le contrat se vend deux semaines à l'avance (S-2) ; le producteur règle sa production sur ce qu'il a vendu
const PERISH_SALE = { leadDays: 14, margin: 1.05, renews: 5 };
// Les prix intérieurs (économie unitaire, validée le 13 décembre 2026) : un bien produit dans le pays ouvre à son coût complet + 20 % ; certains
// suivent une règle, à la tonne : le fer vaut 10 fois le charbon de bois, l'huile 1,8 fois les vivres, le savon 0,9 fois l'huile. Le prix
// d'un vendeur n'est plus plafonné à la parité d'import : c'est la concurrence des importations qui le borne (l'acheteur prend le moins cher).
const OPENING_MARGIN = 0.2;
const PRICE_RULES = [{ g: 'palmOil', of: 'food', x: 1.8 }, { g: 'iron', of: 'charcoal', x: 10 }, { g: 'soap', of: 'palmOil', x: 0.9 }];
// Les options des fiches de décision retenues par l'auteur (13 décembre 2026)
const SUPPLY_RULES = {
  firstSupplierShare: 0.6,   // un producteur à flux tendu signe avec plusieurs fournisseurs : un contrat ne couvre que 60 % de son besoin
  stopBidStep: 0.05,         // un site arrêté faute d'intrant monte son prix maximal de 5 % par semaine d'arrêt…
  buildBidMax: 1.6, stopBidMax: 2,             // … jusqu'à deux fois
  mpMonths: 6, tenseMonths: 3, // contrats longs : 6 mois pour un gros utilisateur de matières premières, 3 pour un producteur à flux tendu
  lateMargin: 1,             // marge de sécurité : le stock visé grossit de la part des livraisons en retard de ses fournisseurs (jusqu'au double)
  offtakeRate: 0.06,         // contrat d'enlèvement palmeraie → huilerie : rabais = 6 % l'an sur le capital immobilisé (semaines de stock d'huile)…
  offtakeStockWeeks: [1, 8], // … bornées de 1 à 8 semaines…
  occasionalWeeks: 8,        // un vendeur occasionnel garde 8 semaines de production en stock pour les chantiers
  headDiscountYear: 0.06,    // valeur d'actif d'une tête : son revenu net actualisé à 6 % l'an sur sa vie restante, plus sa viande à la réforme
  headLifeMonths: 96,
};
const PRIVATE = {
  corporateTax: 0.15,        // impôt sur les sociétés : part du bénéfice du mois (réglable aux Finances)
  loanRate: 0.06,            // intérêt annuel du prêt, versé à l'épargne
  repayShare: 0.5,           // part du bénéfice après impôt qui rembourse le prêt en plus de la mensualité (au-delà de la trésorerie protégée)
  keepReserveMonths: 1,      // l'épargne garde au moins un mois de dépenses récurrentes de l'État
  maxProjects: 999,          // chantiers privés en même temps (dossiers en attente compris) : plus de plafond global (24 novembre 2026), seuls comptent les matériaux, les ouvriers, l'argent et decisionsPerMonth
  workingCapitalMonths: 6,   // fonds de roulement emprunté avec le chantier (mois de salaires)
  requestDelayMonths: 1,     // délai entre le dossier de l'investisseur et la décision de l'épargne
  loanTermMonths: 36,        // durée du prêt : mensualité fixe
  expansionOverrunShare: 0.10, // provision de dépassement ajoutée au devis d'un agrandissement privé
  decisionsPerMonth: 999,    // plus de nombre fixe de dossiers par mois (24 novembre 2026) : c'est releaseShare qui borne
  releaseShare: 0.04,        // l'épargne ne verse pas plus de 4 % de sa réserve (celle du premier versement du mois) par mois ; un dossier seul, plus gros que cela, passe s'il est le premier du mois
  releaseYearShare: 0.35,    // … ni plus de 35 % du solde projeté de fin d'année (réserve + versements déjà faits + entrées nettes attendues d'ici décembre) par an ; le premier versement de l'année passe de même
  maxReleaseWaits: 13,       // un dossier reporté faute de place sous les plafonds attend au plus 13 fois 28 jours (un an), puis il est refusé
  lookAheadMonths: 24,       // horizon des pics d'exportation (signal)
  stockHorizonMonths: 3,     // le stock commercial couvre 3 mois de demande (signal des vivres)
  openFull: 0.75,            // un site neuf (ou une friche reprise) seulement si chaque site du métier, dans le district, a au moins 75 % de ses ouvriers (24 décembre 2026)
  fillWeeks: 13,             // … mesurés en moyenne sur trois mois : un site dont les contrats vont et viennent paraît plein une semaine et vide la suivante
  outbid: 1.3,               // un métier dont l'ouvrier rapporte 30 % de plus que le prix habituel, frais déduits, s'ouvre même sans chômeurs : il prend ses ouvriers aux autres
  laborFull: 0.90,           // tous métiers confondus : plus de site neuf quand les emplois du district (le nouveau compris) dépassent 90 % de ses actifs
  growFull: 0.80,            // … et un site s'agrandit dès 80 % de ses ouvriers, avant d'être plein
  minSignal: 300,            // valeur mensuelle de la demande non servie qui décide un investisseur
  types: 'all',              // tous les sites de FACILITIES sont ouverts au privé (PRIVATE_TYPE_LIST), sous réserve du sous-sol et de la doctrine
  bankruptMonths: 6,         // (ancienne règle, plus utilisée : la faillite vient de la cessation de paiements, defaultMonths)
  // Filtre d'entrée, sursis et défense contre la faillite (8 décembre 2026, décisions de l'auteur)
  entryMargin: 0.10,         // un site neuf ne se finance que si son coût de revient estimé (salaires, intrants, charroi jusqu'à l'acheteur, mensualité) reste 10 % sous le prix du marché
  graceMonths: 6,            // sursis : ni échéance ni intérêts, ni mois de perte comptés, pendant 6 mois à partir de la mise en service
  defaultMonths: 6,          // (six mois depuis le 24 décembre 2026, règle de l'auteur) cessation de paiements : 3 mois d'affilée sans caisse (moins d'une semaine de salaires) en perte ou en retard d'échéance, alors faillite
  fireSaleFloor: 0.85,       // en difficulté, la société vend jusqu'à 85 % de son coût variable pour écouler son stock
};

// Friches : le site d'une société en faillite. Ses stocks sont rachetés à prix réduit, son bâtiment ne bloque plus la case ;
// il peut être repris (privé ou régie publique) à prix réduit, démoli pour un petit coût, ou abandonné : sans repreneur, il se dégrade.
const FRICHE = {
  liquidationShare: 0.5,   // stocks rachetés par la Société nationale (les vivres par les commerçants) à 50 % du prix du marché
  takeoverShare: 0.4,      // reprise : 40 % du coût de construction d'origine (par niveau), versés aux créanciers (l'épargne)
  demolishCost: 300,       // démolition (équipe locale, payée par le Trésor)
  decayMonths: 3,          // sans repreneur, le bâtiment est démonté et la case se libère (règle de l'auteur, 24 décembre 2026 : trois mois)
};

// Agrandissement des sites (publics et privés) : +50 % de postes par niveau, jusqu'au niveau 5
// Niveaux : au plus maxLevelByType[type] (maxLevel pour un type absent), et dans la limite de la terre libre de la case, du gisement,
// de la palmeraie ou de la forêt. Forêt (choix fondateur des forêts) : en exploitation libre, tant qu'il reste de quoi couper
// forestMinYears an au nouveau niveau (on peut raser la case) ; en coupes réglées ou avec la Sylviculture, ce que la forêt rend
// sur sa rotation (SPACE.forestRotationYears). Valeurs à calibrer.
const EXPAND = { maxLevel: 10,
  maxLevelByType: { farm: 10, logging: 10, palm: 10, fishery: 10, charcoal: 10, sawpit: 10, quarry: 10, clayPit: 10, ironMine: 10, coalMine: 10,
    bloomery: 10, toolworks: 10, cartwright: 10, brickworks: 10, limeKiln: 10, cementWorks: 10, soapworks: 10, ranch: 10, slaughterhouse: 10, dairyWorks: 10, saltworks: 10, curing: 10, oilMill: 10, cottonField: 10, weaving: 10, tailor: 10, fineTailor: 10, tannery: 10, pottery: 10, furnitureWorks: 10, applianceWorks: 10 },
  forestMinYears: 1,
  mineLevel: 1,               // une mine ou une carrière : dix ouvriers par niveau (auteur, 23 décembre 2026)
  perLevel: 0.5 };            // un niveau : +50 % des postes de départ ; son coût est fixe (BUILDING), maxLevelByType = la taille du bâtiment
// Agrandissement des entrepôts : chaque niveau ajoute la capacité de départ (300 t → 600 t → 900 t)
const WAREHOUSE_EXPAND = { growFill: 0.8, growWeeks: 8, // un entrepôt à propriétaire plein à 80 % pendant 8 semaines de suite : son propriétaire en agrandit un niveau, à ses frais
  maxLevel: 10, // un bâtiment de 10 niveaux (5 de plus par extension), 1 ha de terre par niveau
  perLevel: 1 };              // un niveau : +300 t ; coût fixe (BUILDING), au-delà de 10 une extension de 5 places
// Patch 2, lot 6 : une fois par mois, chaque site (public ou privé) ajuste son effectif selon ses ventes.
// Couverture = invendus ÷ ventes hebdomadaires moyennes sur 4 semaines, exportations comprises.
const STAFFING = {
  floorMaxShare: 0.5,        // plancher de l'État : au plus 50 % de l'effectif maximal du site (il ne peut pas imposer l'effectif maximal)
  coverLow: 2,               // sous 2 semaines de ventes en stock, avec une marge unitaire positive : l'effectif monte…
  coverHigh: 6,              // … au-delà de 6 semaines : il baisse ; entre les deux, il ne bouge pas
  targetGap: 0.25,           // lot R10 : chaque mois, l'effectif comble un quart de l'écart avec l'effectif voulu (au moins une personne ; une équipe type pour un atelier), à la hausse comme à la baisse
  stockTargetWeeks: 4,       // stock des producteurs visé : 4 semaines de la demande attendue
  stockDrainMonths: 3,       // l'écart avec ce stock se comble en 3 mois
  salesWeeks: 4,             // ventes moyennes : sur les 4 dernières semaines
  ranchSalesWeeks: 8,        // un ranch borne son effectif par ses ventes de lait des 8 dernières semaines (soigneurs au prorata de la part du lait vendue)
  graceWeeks: 8,             // un site ouvert depuis moins de 8 semaines n'est pas ajusté (pas encore de ventes)
};
const ENTERPRISE = {
  capitalMonths: 3,             // fonds de roulement versé à l'ouverture de chaque site
  dividendRate: 0.25,           // part des bénéfices de l'année qui remonte au Trésor (réglable société par société, Veille économique › Capital) ; lot R10, partie 5 : acomptes trimestriels, puis dividende final
  interimShare: 0.4,            // l'acompte d'un trimestre (fins de mars, juin et septembre) : cette part du taux, sur les bénéfices du trimestre ; le dividende final de décembre verse le reste
  lossWeeks: 26,                // lot R10, partie 5 : une entreprise publique en perte complète depuis 26 semaines (6 mois) ouvre un dossier (sa restructuration)
  reduceWeeks: 13,              // « Réduire » : sites au plancher, puis au chômage technique pendant 13 semaines
  toolWearPerWorkerMonth: 0.05, // caisses d'outils usées par ouvrier et par mois
  toolBufferWeeks: 4,           // réserve d'outils visée sur chaque site
  noToolsOutput: 0.5,           // rendement sans outils
  // Réglable société par société : réserve de sécurité gardée en caisse ; au-delà, les bénéfices non distribués
  // financent l'agrandissement automatique d'un site, aux mêmes conditions que le privé
  reserveMonths: 3,             // réserve de sécurité : mois de salaires des sites
  maxStockMonths: 2,            // invendu au-delà duquel on n'agrandit pas (mois de production)
};
// Demande projetée des matériaux de construction (Spin V3, lot 2) : les ventes des dernières semaines ne disent rien d'une
// demande qui vient par à-coups (un chantier commence, achète d'un coup, puis plus rien). Pour ces biens, la demande de l'année
// qui vient se projette depuis l'année écoulée (part de la construction et du logement dans le PIB, croissance du PIB) et se
// compare aux capacités installées (sites existants à leur effectif maximal) : c'est la couverture, l'indicateur principal.
const CONSTRUCTION_DEMAND = {
  goods: ['limestone', 'lime', 'cement', 'bricks', 'tools', 'sawnWood', 'rawWood'],
  hybrid: ['rawWood', 'tools'], // mi-matériaux, mi-intrants (ateliers, usure des outils sur les sites, essais de la recherche) : indice en deux parts
  weeks: 52,                    // l'année écoulée, en semaines glissantes (et les 52 d'avant pour la croissance du PIB)
  minWeeks: 13,                 // moins d'un trimestre de relevés : pas de projection, les indicateurs d'avant
  growthMin: -0.2,              // croissance du PIB retenue pour la projection : au moins −20 %…
  growthMax: 0.3,               // … au plus +30 %
  coverLow: 1,                  // capacités sous 100 % de la demande projetée : sur-demande (commande spéciale, investir)
  coverHigh: 1.25,              // au-delà de 125 % : surcapacité, les entreprises publiques n'agrandissent plus
  orderMonths: 3,               // commande spéciale proposée : trois mois du manque, moins le stock du pays et ce qui est en mer
  hybridBuildShare: 0.5,        // part de la construction dans l'indice d'un bien hybride au départ (deux parts égales)
  recalYears: 5,                // parts recalibrées chaque année, à partir de 1865, sur les 5 années précédentes (décision du 10 décembre)
  inputIndexMin: 0.5,           // indice des intrants (besoin au rythme d'aujourd'hui ÷ usage de l'année) : au moins 0,5…
  inputIndexMax: 2,             // … au plus 2
};
// Comptes annuels des sociétés publiques (bilan au 31 décembre, compte de résultat de l'année, Veille économique)
const ACCOUNTING = {
  siteLifeYears: 20,  // un site (bâtiment, niveaux, extensions) s'amortit en ligne droite sur 20 ans
  cartLifeYears: 10,  // une charrette, sur 10 ans
  // Les stocks d'un producteur sont comptés au plus bas de son coût de revient (8 dernières semaines) et du prix du marché ;
  // ceux de la Société nationale à leur coût d'achat moyen
};
// Les participations de l'État (23 décembre 2026, sim_participations.js) : un seul prélèvement, le dividende. Réglages à corriger en jouant.
const IDLE_CASH_MONTHS = 3; // au-delà de trois mois de charges, l'argent d'une entreprise publique dort : elle peut souscrire à une levée
const RESTR = {
  keepMonths: 1,       // un retrait de caisse laisse un mois de charges
  minLoss: 100,        // une perte plus petite par mois ne vaut pas une pièce au parapheur
  reviewDays: 182,     // une restructuration se juge six mois après
  lowOutput: 0.75,     // sous 75 % de la production ordinaire de ses ouvriers, le travail est mal organisé
  stockMonths: 2,      // au-delà de deux mois de production en stock, l'entreprise produit pour rien
  inputShare: 0.6,     // des intrants au-delà de 60 % de ce qu'elle produit
  haulShare: 0.15,     // un transport au-delà de 15 %
  hold: { q: { D: 1, T: 1 }, per: 3, half: 0.5, keep: 4 }, // une holding : un siège d'un diplômé, plus un technicien pour trois filles ; la règle de la moitié ; une fille tenue en entier garde quatre mois de charges, le reste monte au siège
  plan: { main: 0.3, near: 1, wait: 182, every: 3, enough: 0.05 }, // le plan d'ensemble : la matière d'un métier pèse 30 % au moins de ses achats ; une même société réunit des centres voisins d'une case ; une société achetée attend six mois ; un plan par filière tous les trois ans
  pauseShare: 0.25,    // treize semaines d'arrêt sur un an : un quart de la paie
};
// L'ouverture du capital (docs/V4_CAPITAL.md, 22 novembre) : 100 000 actions, un prix annoncé, un mois d'annonce puis deux mois d'offres, et l'État choisit
const SHARES = {
  count: 100000, stateMin: 0.51, minValue: 500, buyerMax: 0.25, announceDays: 30, offerDays: 61, decideDays: 60,
  idle: 0.5,           // un acheteur met au plus la moitié de l'argent qui dort dans sa caisse
  minBuy: 200,         // et rien sous cette somme
  voice: 1 / 3,        // à partir d'un tiers des actions, les actionnaires s'opposent à la fermeture d'un site qui rapporte et à un retrait qui laisse moins de trois mois de charges
  opposeDays: 60,      // sans réponse, l'ordre tombe
  hurtYears: 3,        // passer outre se paie : pendant trois ans…
  hurt: 0.12,          // … les acheteurs offrent 12 % de moins
  per: { farm: 3, fishery: 3, logging: 3, charcoal: 3, sawpit: 3, palm: 4, ranch: 4, slaughterhouse: 4, dairyWorks: 4, saltworks: 4, curing: 4, cottonField: 4, weaving: 4, tailor: 4, fineTailor: 4, tannery: 4, pottery: 4, furnitureWorks: 4, applianceWorks: 4, quarry: 5, clayPit: 5, ironMine: 5, coalMine: 5, other: 5 }, // bénéfice d'un an × ce nombre
};

// Patch 2, lot 5 : les sites qui n'emploient que des N ont un poste facultatif de contremaître (Q : 1, non pourvu au départ) ;
// il faut un Q ou un T dans l'effectif d'un site pour qu'il adopte une amélioration : depuis le lot R6, les sites n'ont plus de Q permanent,
// mais des contremaîtres (Q) appelés au-delà de FOREMAN.free ouvriers N (voir FOREMAN) ; un petit site garde sa vieille technique.
// also : les autres biens que le site vend (le bétail du ranch, les peaux de l'abattoir) ; byproducts : par unité du bien principal
// Lot R6, l'encadrement : jusqu'à `free` ouvriers N, personne n'est nécessaire ; au-delà, chaque contremaître Q (appelé par le site quand il vaut
// son salaire) en encadre `span` de plus. Chaque N non encadré retire `lossPerN` à la production de tout le site, au plus `floor` ; un site qui a
// des contremaîtres gagne `bonus` au prorata des N encadrés.
const FOREMAN = { free: 10, span: 30, lossPerN: 0.01, floor: 0.5, bonus: 0.02 };
const FACILITIES = {
  logging: { name: 'Exploitation forestière', short: 'B', color: '#3f6b2e', output: 'rawWood', perWorkerMonth: 9, max: { N: 10 }, start: { N: 5 } },
  quarry:  { name: 'Carrière de calcaire', short: 'C', color: '#8a8a80', output: 'limestone', perWorkerMonth: 12, max: { N: 10 }, start: { N: 5 } },
  // Céréales : 1 N → 450 kg par mois (cahier des charges) ; 8 N nourrissent un camp de 20 ouvriers et plus
  farm:    { name: 'Ferme vivrière', short: 'F', color: '#b08a2e', output: 'food', perWorkerMonth: 0.833, max: { N: 20 }, start: { N: 8 } },
  // Huile de palme : cueillette et pressage, 70 kg par ouvrier et par mois (juste rentable, à calibrer)
  // Poisson : 4 pêcheurs et une barque → environ 450 kg par mois
  fishery: { name: 'Pêcherie', short: 'P', color: '#2f6f8f', output: 'fish', perWorkerMonth: 112.5, max: { N: 8 }, start: { N: 4 } },
  // Lot R5 : la palmeraie ne presse pas : elle cueille des noix de palme (0,55 t par ouvrier et par mois), que l'huilerie presse
  palm:    { name: 'Palmeraie', short: 'H', color: '#c0782a', output: 'palmFruit', also: ['palmOil'], perWorkerMonth: 0.55, max: { N: 20 }, start: { N: 10 } }, // also : l'huile d'une partie antérieure, encore à vendre
  // Forge (remplace l'atelier d'outillage) : 1 Q + 1 N → 14 caisses d'outils par mois ; 30 kg de fer en barre par caisse,
  // et environ 1 t de charbon de bois par tonne de fer. Dans un bourg, près de ses clients.
  toolworks: { name: 'Forge', short: 'O', color: '#4a4a5a', output: 'tools', inputs: { iron: 0.01, charcoal: 0.03, sawnWood: 0.005 }, // 13 décembre 2026 (décision du 10 décembre) : 10 kg de fer par caisse au lieu de 30
             crew: { N: 2 }, crewOutputMonth: 14, max: { N: 8 }, start: { N: 2 } },
  // Charronnerie (12 décembre 2026) : un charron et son apprenti font un carrosse par semaine (0,3 t de planches, 20 kg de fer, une caisse d'outils)
  cartwright: { name: 'Charronnerie', short: 'C', color: '#7a5a3a', output: 'carriage', inputs: { sawnWood: 0.3, iron: 0.02, tools: 1 },
             crew: { N: 2 }, crewOutputMonth: 4.3, max: { N: 8 }, start: { N: 2 } },
  // Charbonnerie en meules, en lisière de forêt : 6 t de bois brut pour 1 t de charbon, environ 1 t par ouvrier et par mois
  charcoal: { name: 'Charbonnerie', short: 'K', color: '#2b2b2b', output: 'charcoal', inputs: { rawWood: 6 },
             crew: { N: 1 }, crewOutputMonth: 1, max: { N: 12 }, start: { N: 4 } },
  // Mine de fer sur un gisement confirmé par étude détaillée : environ 3 t de minerai par ouvrier et par mois
  // Mine de charbon (22 décembre 2026) : une couche près de la surface, au pic et au panier, environ 6 t par ouvrier et par mois
  coalMine: { name: 'Mine de charbon', short: 'N', color: '#222222', output: 'coal', perWorkerMonth: 6, max: { N: 10 }, start: { N: 5 } },
  ironMine: { name: 'Mine de fer', short: 'M', color: '#7a2e1f', output: 'ironOre', perWorkerMonth: 3, max: { N: 10 }, start: { N: 5 } },
  // Bas fourneau : 2 Q + 4 N, 2,5 t de minerai et 6 t de charbon de bois pour 1 t de fer en barre, environ 1,5 t par mois
  bloomery: { name: 'Bas fourneau', short: 'F', color: '#9a3b1b', output: 'iron', inputs: { ironOre: 2.5, charcoal: 6 },
             crew: { N: 6 }, crewOutputMonth: 1.5, max: { N: 12 }, start: { N: 6 } },
  // Carrière d'argile : environ 10 t par ouvrier et par mois
  clayPit: { name: 'Carrière d’argile', short: 'A', color: '#b5651d', output: 'clay', perWorkerMonth: 10, max: { N: 10 }, start: { N: 5 } },
  // Briqueterie : 1 Q + 4 N, 20 000 briques par mois pour environ 40 t d'argile et 15 t de bois brut (combustible)
  brickworks: { name: 'Briqueterie', short: 'Q', color: '#a0442a', output: 'bricks', inputs: { clay: 2, rawWood: 0.75 },
             crew: { N: 5 }, crewOutputMonth: 20, max: { N: 10 }, start: { N: 5 } },
  // Four à chaux (26 décembre 2026, chaînes de l'auteur : 110 000 t de calcaire pour 60 000 t de chaux ; 12 t par ouvrier et par mois au palier 1) ; 0,8 t de bois par tonne
  limeKiln: { name: 'Four à chaux', short: 'X', color: '#b9b3a0', output: 'lime', inputs: { limestone: 1.83, rawWood: 0.8 },
             crew: { N: 1 }, crewOutputMonth: 12, max: { N: 6 }, start: { N: 3 } },
  // Cimenterie, la seconde gamme : calcaire et argile cuits ensemble puis broyés ; ouverte par la recherche des fours à chaux
  cementWorks: { name: 'Cimenterie', short: 'Y', color: '#7f8a8c', output: 'cement', inputs: { limestone: 1.5, clay: 0.4, rawWood: 1.2 }, needsTech: 'limeCement',
             crew: { N: 1 }, crewOutputMonth: 7, max: { N: 8 }, start: { N: 4 } },
  // Savonnerie (phase 6) : 1 Q + 2 N, environ 150 kg de savon par mois ; huile de palme, bois brut (la cendre se fait sur place),
  // charbon de bois. Pour les ménages (poste « divers ») et les dispensaires.
  soapworks: { name: 'Savonnerie', short: 'V', color: '#5f8f8f', output: 'soap', inputs: { palmOil: 0.6, rawWood: 2, charcoal: 0.3, sawnWood: 0.12 },
             crew: { N: 3 }, crewOutputMonth: 1.2, max: { N: 9 }, start: { N: 3 } }, // 13 décembre 2026 (validé) : 1,2 t par équipe de 3 et par mois, avec le savon à 0,9 fois le prix de l'huile (PRICE_RULES)
  // Lot R5, élevage : le ranch a un cheptel (RANCH) ; son lait se vend aux ménages, ses bêtes en trop à l'abattoir (also). Les vivres sont
  // un intrant essentiel (0,1 sac par tête et par mois = 0,1 ÷ 36 sac par litre) : sans eux, ni lait ni croît. Un ouvrier pour 20 têtes
  // (le lait de 20 têtes : 720 litres par ouvrier et par mois) ; le lait est borné par le cheptel (ranchWeek)
  ranch:   { name: 'Ranch', short: 'E', color: '#8c6a3f', output: 'milk', also: ['cattle'], special: 'ranch', inputs: { food: 0.1 / 36 },
             crew: { N: 1 }, crewOutputMonth: 720, max: { N: 8 }, start: { N: 2 }, workingCapitalMonths: 36, bankruptMonths: 36 },
  // Abattoir : une unité = 1 kg de viande ; une tête (1/130 d'unité en entrée) donne 130 kg de viande et une peau. 12 têtes par équipe et par mois
  slaughterhouse: { name: 'Abattoir', short: 'D', color: '#8f2f3f', output: 'meat', inputs: { cattle: 1 / 130, sawnWood: 0.00015 }, byproducts: { hides: 1 / 130 }, also: ['hides'],
             crew: { N: 2 }, crewOutputMonth: 12 * 130, max: { N: 4 }, start: { N: 2 } },
  // Laiterie (22 décembre 2026) : 2 ouvriers passent 5 000 litres de lait par mois (le lait d'un ranch de 140 têtes) en 625 kg de produits laitiers
  dairyWorks: { name: 'Laiterie', short: 'L', color: '#c9b26a', output: 'dairy', inputs: { milk: 8 },
             crew: { N: 2 }, crewOutputMonth: 625, max: { N: 4 }, start: { N: 2 } },
  // Saline (25 décembre 2026) : la saumure se fait bouillir au bois, 1 kg de bois par kg de sel ; 150 kg par ouvrier et par mois, puis les marais salants (SEL-01)
  saltworks: { name: 'Saline', short: 'Z', color: '#9fb4c0', output: 'salt', inputs: { rawWood: 0.001 },
             crew: { N: 1 }, crewOutputMonth: 150, max: { N: 10 }, start: { N: 5 } },
  // Saloir-fumoir, sur la plage : 3 kg de poisson frais pour 1 kg ; une moitié se sale (0,25 kg de sel par kg), l'autre se fume (3 kg de bois par kg) ; 60 kg par ouvrier et par mois
  curing: { name: 'Saloir-fumoir', short: 'W', color: '#7a4a2e', output: 'saltFish', inputs: { fish: 3, salt: 0.125, rawWood: 0.0015 },
             crew: { N: 1 }, crewOutputMonth: 60, max: { N: 10 }, start: { N: 4 } },
  // Coton, tissu, habits, cuir, poterie, meubles, appareils (25 décembre 2026) ; quantités et ouvriers : chaînes de l'auteur, palier 1
  cottonField: { name: 'Champ de coton', short: 'T', color: '#c9c4ae', output: 'cotton', perWorkerMonth: 4.5, max: { N: 20 }, start: { N: 8 } }, // cueilli et égrené sur place, 1 ha par ouvrier
  weaving: { name: 'Tissage', short: 'T', color: '#6f6a9a', output: 'cloth', inputs: { cotton: 1.1 },
             crew: { N: 1 }, crewOutputMonth: 9, max: { N: 10 }, start: { N: 4 } },
  tailor:  { name: 'Atelier de confection', short: 'H', color: '#8a4a6a', output: 'clothes', inputs: { cloth: 0.4 },
             crew: { N: 1 }, crewOutputMonth: 40, max: { N: 10 }, start: { N: 4 } },
  fineTailor: { name: 'Maison de couture', short: 'H', color: '#a03a5a', output: 'fineClothes', inputs: { cloth: 0.4, leather: 0.3 },
             crew: { N: 1 }, crewOutputMonth: 2.2, max: { N: 8 }, start: { N: 3 } },
  tannery: { name: 'Tannerie', short: 'U', color: '#6a4a30', output: 'leather', inputs: { hides: 0.2, salt: 0.25 },
             crew: { N: 1 }, crewOutputMonth: 60, max: { N: 8 }, start: { N: 3 } },
  pottery: { name: 'Poterie', short: 'O', color: '#a8623a', output: 'pottery', inputs: { clay: 0.003, rawWood: 0.002 },
             crew: { N: 1 }, crewOutputMonth: 260, max: { N: 8 }, start: { N: 2 } },
  furnitureWorks: { name: 'Usine de meubles', short: 'G', color: '#7d5a34', output: 'furniture', inputs: { sawnWood: 0.06 },
             crew: { N: 1 }, crewOutputMonth: 1.2, max: { N: 10 }, start: { N: 4 } },
  applianceWorks: { name: 'Usine d’appareils', short: 'G', color: '#4f5a66', output: 'appliances', inputs: { iron: 0.04 },
             crew: { N: 1 }, crewOutputMonth: 0.6, max: { N: 10 }, start: { N: 4 } },
  // Huilerie (dès 1860) : 6,67 t de noix (15 % d'huile) et un peu de bois brut par tonne d'huile ; 3 t d'huile par équipe et par mois
  oilMill: { name: 'Huilerie', short: 'U', color: '#d19a2a', output: 'palmOil', inputs: { palmFruit: 6.67, rawWood: 0.5, sawnWood: 0.15 },
             crew: { N: 2 }, crewOutputMonth: 3, max: { N: 4 }, start: { N: 2 } },
  // Sciage de long : 1 N + 1 Q → 15 t de planches par mois, 1,25 t de bois brut par tonne
  // (juste rentable près de la forêt, à perte si le bois brut vient de loin ; à calibrer)
  sawpit:  { name: 'Fosse de sciage', short: 'S', color: '#8a5a2b', output: 'sawnWood', input: 'rawWood', inputPerOutput: 1.25,
             crew: { N: 2 }, crewOutputMonth: 15, max: { N: 8 }, start: { N: 4 } },
};
// Le charbon minéral à la place du bois (22 décembre 2026). per : tonnes de charbon minéral pour une tonne de l'ancien combustible, à chaleur égale.
// swap : les ateliers qui peuvent changer, et le combustible qu'ils quittent (le bas fourneau, non : le soufre du charbon gâte le fer). Un atelier change si le charbon
// coûte 10 % de moins, une fois sa grille payée (une caisse d'outils par niveau) ; il revient au bois si le charbon manque 4 semaines ou coûte 25 % de plus
// 27 décembre 2026 (décision de l'auteur) : au palier 5 de son métier, un site passe au charbon minéral, quel que soit son prix ; il n'en revient que si le charbon manque.
const COAL = { per: { charcoal: 0.9, rawWood: 0.47 }, swap: { toolworks: 'charcoal', bloomery: 'charcoal', soapworks: 'charcoal', brickworks: 'rawWood', limeKiln: 'rawWood', cementWorks: 'rawWood', pottery: 'rawWood', saltworks: 'rawWood', oilMill: 'rawWood' }, stage: 5, missWeeks: 4, retryDays: 365,
  stoveTools: 1, stovePeople: 5, stoveBudget: 0.05 }; // un poêle : une caisse, pour cinq personnes ; les familles qui en veulent y mettent 5 % de leur budget de bois
const PRIVATE_TYPE_LIST = PRIVATE.types === 'all' ? Object.keys(FACILITIES) : PRIVATE.types.slice();
// Tampon des sites primaires (forêts, carrières, mines, argile) : un parc de stockage sur le site, de 3 mois de production à
// plein effectif (il grandit avec les niveaux). Le site ne s'arrête que si son propre tampon est plein. Le parc est compris
// dans le coût de construction : par 100 t de tampon, 3 t de planches et 1 mois-homme N de plus (palissade, appentis, aire).
const SITE_BUFFER = { months: 3, types: ['logging', 'quarry', 'ironMine', 'coalMine', 'clayPit'], perHundredT: { sawnWood: 3 }, laborNPerHundredT: 1 };
// Robinet annuel des entreprises publiques (Finances), sur le modèle du plafond des Travaux publics : ce que le Trésor verse sur
// l'année civile aux entreprises publiques de production (avances de trésorerie, compléments des chantiers programmés ; pas la
// Société de distribution ni la Société de transport, ni le fonds de roulement d'un site neuf). Mêmes trois modes (WORKS_CAP_MODES).
// Robinet fermé : plus d'avance ; une entreprise qui ne paie plus ses charges réduit aussitôt ses effectifs (fixes compris,
// sous le plancher s'il le faut) à ce que ses ventes paient. Au 1er janvier, le compteur repart de zéro.
// Recapitaliser une entreprise publique (8 décembre 2026, demande de l'auteur) : le joueur apporte ce montant du Trésor, d'un clic, à une
// entreprise tombée sans caisse (elle ne peut plus acheter ses intrants ni payer ses ouvriers et ne s'en relève pas seule)
const ENT_RECAP = 5000;
// Les Ateliers et Chantiers (12 décembre 2026) : trois conglomérats privés fondés en 1860 au port par des hommes d'affaires immigrés, avec leur
// argent (apport de capital de l'étranger) ; sur commande, sans recette fixe : chaque produit dit ses matières et ses semaines de travail.
// profile : workers (Visiwani : paie 10 % de plus, garde ses ouvriers, marge faible), margin (Bahari : marge haute, ne paie que le travail fait),
// productivity (Irin : 25 % plus productif, garde ses Q)
const ATELIERS = {
  capital: 40000, levelQ: 10, levelN: 10, maxLevel: 5, levelCost: 20000, coreQ: 2, shortTimeWeeks: 13, shortTimePay: 0.5,
  // Les usines d'intrants d'un conglomérat (12 décembre 2026) : toujours intégrées à leur source quand la matière première souffre du transport
  // (la scierie avec son exploitation forestière, la briqueterie avec son argilière, la fonderie avec sa mine) ; la forge, au port
  chains: { sawnWood: ['logging', 'sawpit'], iron: ['ironMine', 'bloomery'], tools: ['toolworks'], bricks: ['clayPit', 'brickworks'] },
  ruptureMonths: { productivity: 1, workers: 2, margin: Infinity }, costGain: { productivity: 1, workers: 1, margin: 1.1 }, costMonths: 3, volumeShare: 0.5,
  indexAfterDays: 91,
  // Quand un fondateur n'a plus d'argent (25 décembre 2026) : il revend ce qu'on lui doit (keep : la caisse visée ; cut : la décote), puis sa maison mère avance, jusqu'à mother ; ensuite, il ferme
  dry: { low: 3000, keep: 10000, cut: 0.1, mother: 40000, back: 0.25 },
  build: { materials: { sawnWood: 40, bricks: 20, limestone: 20, tools: 10 }, labor: { N: { monthMen: 30, max: 10 }, Q: { monthMen: 6, max: 3 } } }, backlogWeeksToGrow: 13, deposit: [0.3, 0.3, 0.4], penaltyWeek: 0.02, penaltyMax: 0.1,
  // Un carnet plein (13 décembre 2026, décisions de l'auteur) : chaque profil réagit à sa façon. Bahari monte sa marge (+10 points par mois de
  // carnet au-delà du premier) ; Irin fait des heures supplémentaires (+25 % de capacité, payées 1,5 fois) au-delà de 3 mois de carnet ;
  // Visiwani garde son prix et bâtit un hall dès 2 mois de carnet. Au-delà de 6 mois de carnet, un Atelier ne répond plus aux appels d'offres.
  internalMargin: { margin: 0.05 }, // 13 décembre 2026 : Bahari veut des filiales viables seules : elles se vendent au coût + 5 % (Irin et Visiwani au coût)
  scarcityMargin: 0.1, overtime: { share: 0.25, pay: 1.5, weeks: 13 }, growWeeks: { workers: 9, productivity: 13, margin: 13 }, maxBacklogWeeks: 26,
  // Les districts et le privé ne lancent un chantier que si ses machines arrivent en moins de 6 mois ; sinon ils attendent 6 mois
  autoMaxWeeks: 26,
  // L'ordre public de priorité des commandes (ministère de l'Industrie) : la classe choisie passe avant les autres, puis la date promise
  priorities: ['Aucune', 'Chantiers de l’État', 'Bâtiments alimentaires', 'Transports'], orderDays: 183, // un ordre du Gouverneur, pour six mois
  // Les ateliers locaux (validés par l'auteur, 24 décembre 2026) : un ouvrier qualifié d'un Atelier part à son compte quand les carnets débordent pour de bon. Il commence avec
  // deux qualifiés et deux manœuvres, par le simple, et grandit s'il livre à l'heure (atelierLocal…, sim_private.js)
  local: { levelQ: 2, levelN: 2, maxLevel: 5, capital: 6000, own: 0.3, levelCost: 3000, build: 0.2, margin: 0.12, productivity: 0.9, tightWeeks: 13, tightMonths: 3, perPop: 6000, maxOrderWeeks: 13, slip: 2,
    first: ['light'], later: ['light', 'lift', 'press', 'manege'], laterLevel: 3, loanMonths: 48, closeMonths: 6 },
  founders: [
    // 13 décembre 2026 : chacun porte le mot « atelier » dans la langue de son fondateur : swahili (Visiwani), wolof (Bahari), yoruba (Irin, « fer » en yoruba)
    { id: 'visiwani', name: 'Karakana Mwinyi', origin: 'Visiwani', profile: 'workers', margin: 0.05, wage: 1.1, productivity: 1 },
    { id: 'bahari', name: 'Bérébu Ligéey de la Baie', origin: 'Bahari', profile: 'margin', margin: 0.25, wage: 1, productivity: 1 },
    { id: 'irin', name: 'Ilé-Iṣẹ́ d’Irin', origin: 'Irin', profile: 'productivity', margin: 0.12, wage: 1, productivity: 1.25 },
  ],
  products: {
    barge: { name: 'chaland', materials: { sawnWood: 4, iron: 0.2, tools: 3 }, Q: 8, N: 4 },
    wagon: { name: 'wagon', materials: { sawnWood: 1.5, iron: 0.5, tools: 2 }, Q: 2, N: 2 },
    carriage: { name: 'carrosse', materials: { sawnWood: 0.3, iron: 0.02, tools: 1 }, Q: 0.5, N: 0.5 },
    machines: { name: 'pièce de machine', materials: { iron: 0.04, sawnWood: 0.02, tools: 0.2 }, Q: 0.1, N: 0.1 },
  },
};
const ENT_CAP = {
  mode: 'absolute',           // mode par défaut : 'absolute', 'publicShare' ou 'gdpShare'
  absolute: 20000,            // valeur absolue, par an
  publicShare: 0.05,          // part des dépenses publiques de l'année close
  gdpShare: 0.02,             // part du PIB de l'année close
  warnShare: 0.75,            // alerte « À surveiller » au-delà de 75 % du robinet
  capexAbsolute: 20000,       // deux robinets (8 décembre 2026, décision de l'auteur) : celui-ci, à part, pour les apports du Trésor aux agrandissements (par an)
};
// Lot R10, partie 4 : un site dont le prix ne couvre plus ce que coûte une tonne de plus produit au minimum (son plancher, zéro en privé) ; ses ouvriers
// restent inscrits sans être payés. Après probeAfterWeeks semaines à l'arrêt, il reprend probeWeeks semaines pour mesurer son coût à nouveau.
const MARGIN_IDLE = { minWeeks: 3, probeAfterWeeks: 8, probeWeeks: 4 };
// Un chantier d'agrandissement se décide si la marge complète (avant amortissement, qui est justement le remboursement du chantier) le rembourse en ce nombre d'années
const GROWTH = { paybackYears: 5 };

// Lot R5 : le ranch (élevage bovin). Un site a un cheptel (f.herd) borné par ses hectares (SPACE.footprint.ranch × niveau) ; il vit de
// lait et de bêtes en trop. Chaque semaine : les vivres (feed, un intrant essentiel : sans eux ni lait ni croît), le lait (par tête, au
// prorata des vivres et des soigneurs), la croissance naturelle ; ce qui dépasse la capacité du pré est vendu sur pied (à l'abattoir).
// density : têtes par hectare ; headsPerWorker : têtes par ouvrier N ; startHerd : le cheptel de départ s'importe (comme tout bétail importé, avec ses vivres de voyage : lot R5b). Le cheptel de départ se constitue : 30 têtes, 30 % de croissance par an jusqu'au pré ; le ranch vit d'avances
// (ou, privé, de son capital de départ : workingCapitalMonths 36) au départ ; growthYear : croissance naturelle nette.
// Lot R5b : une bête en voyage ne broute pas, elle part avec ses vivres pour tout le trajet (retenu le 22 novembre : 3 kg par tête et par jour)
const CATTLE_TRIP = { foodKgPerDay: 3 };
const RANCH = {
  density: 3,
  headsPerWorker: 20,
  graceMonths: 12,              // prêt d'un ranch privé : un an de grâce à partir de l'arrivée du cheptel (particularité provisoire)
  loanRate: 0.08,               // … depuis l'arrivée du cheptel (secteur capitalistique, 8 ans) : an 1, grâce ; ans 2 et 3, obligation à 8 %…
  rollMonths: 24,               // … (intérêts seuls, le ranch rachète du capital avec ses excédents : buybackShare), puis…
  buybackShare: 1,
  classicTermMonths: 60,        // … ans 4 à 8 : le solde devient un crédit classique de 5 ans au taux normal (6 %)
  keepGrowthYear: 0.15,         // croissance soutenable du cheptel (la moitié des 30 %) : le croît au-delà se vend, chaque mois, si le ranch a besoin d'argent
  startHerd: 30,                // cheptel de départ : 30 têtes, importées par la Société nationale à la fin du chantier (jusque-là, ni lait ni croît)
  growthYear: 0.3,
  milkPerHeadMonth: 36,         // litres par tête et par mois (environ 40 % de vaches en lait, 3 litres par jour)
  feed: { good: 'food', perHeadMonth: 0.1 }, // 0,1 sac de vivres par tête et par mois (15 sacs pour 150 têtes)
};

// ================= Filières, incitations, blocs de concession (25 décembre 2026, décisions de l'auteur) =================
// Une filière : ses maillons dans l'ordre, et le bien qu'elle livre. home : pour le marché du pays ; export : pour les acheteurs du dehors
const CHAINS = [
  { id: 'vivres', k: 'home', name: 'Vivres', steps: ['farm'], good: 'food' },
  { id: 'viande', k: 'home', name: 'Viande et lait', steps: ['farm', 'ranch', 'slaughterhouse', 'dairyWorks'], good: 'meat' },
  { id: 'poisson', k: 'home', name: 'Poisson', steps: ['fishery', 'saltworks', 'curing'], good: 'saltFish' },
  { id: 'savon', k: 'home', name: 'Huile et savon', steps: ['palm', 'oilMill', 'charcoal', 'soapworks'], good: 'soap' },
  { id: 'habits', k: 'home', name: 'Habits', steps: ['cottonField', 'weaving', 'tailor', 'tannery', 'fineTailor'], good: 'clothes' },
  { id: 'batir', k: 'home', name: 'Matériaux pour bâtir', steps: ['quarry', 'clayPit', 'brickworks', 'logging', 'sawpit'], good: 'bricks' },
  { id: 'chaux', k: 'home', name: 'Chaux et ciment', steps: ['quarry', 'limeKiln', 'clayPit', 'cementWorks'], good: 'lime' },
  { id: 'fer', k: 'home', name: 'Fer et outils', steps: ['ironMine', 'charcoal', 'bloomery', 'toolworks'], good: 'tools' },
  { id: 'maison', k: 'home', name: 'Maison et mobilier', steps: ['clayPit', 'pottery', 'sawpit', 'furnitureWorks', 'applianceWorks'], good: 'furniture' },
  { id: 'charrettes', k: 'home', name: 'Charrettes', steps: ['sawpit', 'bloomery', 'toolworks', 'cartwright'], good: 'carriage' },
  { id: 'x-huile', k: 'export', name: 'Huile de palme', steps: ['palm', 'oilMill'], good: 'palmOil' },
  { id: 'x-poisson', k: 'export', name: 'Poisson salé', steps: ['fishery', 'saltworks', 'curing'], good: 'saltFish' },
  { id: 'x-cuir', k: 'export', name: 'Cuir', steps: ['ranch', 'slaughterhouse', 'tannery'], good: 'leather' },
  { id: 'x-coton', k: 'export', name: 'Cotonnade et habits', steps: ['cottonField', 'weaving', 'tailor'], good: 'clothes' },
  { id: 'x-charbon', k: 'export', name: 'Charbon de bois', steps: ['logging', 'charcoal'], good: 'charcoal' },
  { id: 'x-sel', k: 'export', name: 'Sel', steps: ['logging', 'saltworks'], good: 'salt' },
  { id: 'x-savon', k: 'export', name: 'Savon', steps: ['palm', 'oilMill', 'charcoal', 'soapworks'], good: 'soap' },
  { id: 'ecole', k: 'school', name: 'Former les gens' }, { id: 'sante', k: 'public', name: 'Soigner les gens' },
];
const CHAIN_KINDS = { home: 'Pour le pays', export: 'Pour l’exportation', school: 'Éducation', public: 'Services publics' };
// Les incitations : cut, part de l'impôt sur les bénéfices rendue ; share (gear), part du prix des machines ; pay, prime par mois et par emploi en plus ; share (buy), part de la demande du pays que l'État promet d'acheter
// sndShare : la part du prix payée par la Société de distribution, l'État paie le reste ; taxMargin, gearWeight, signal : ce que ces mesures changent au calcul d'un investisseur
const INCENT = {
  tools: {
    tax: { name: 'Impôt réduit de moitié', cut: 0.5, years: 5 },
    gear: { name: 'Prime à la machine', share: 0.25, years: 3 },
    jobs: { name: 'Prime à l’emploi', pay: 15, years: 2 },
    buy: { name: 'Achat garanti', share: 0.3, years: 3 },
  }, sndShare: 0.8, taxMargin: 0.5, gearWeight: 0.3, signal: 1.5,
};
// Un lot en concession : jobShare, part de l'effectif plein exigée ; due, années pour chaque promesse ; prime, part du gain d'une année qu'un groupe met sur la table ; weight, ce que chaque exigence retire à l'offre ; fine, amende (part du prix d'un site)
const BLOC = { types: ['logging', 'palm', 'fishery', 'cottonField', 'farm', 'ranch', 'quarry', 'clayPit', 'ironMine', 'coalMine'], next: { logging: 'sawpit', palm: 'oilMill', fishery: 'curing', cottonField: 'weaving', ranch: 'dairyWorks', quarry: 'limeKiln', clayPit: 'brickworks', ironMine: 'bloomery' },
  maxLevels: 6, maxOpen: 5, weeks: 6, signDays: 180, years: [15, 25, 40], royalty: [0.05, 0.1, 0.15], jobShare: 0.7, due: { open: 2, levels: 4, next: 5 }, nextFrom: 2, prime: 0.5, weight: { jobs: 0.15, next: 0.3 }, abroad: 0.35, fine: 0.1 };
