'use strict';
// Rasi – données des projets : concessions, catégories, gabarits de chantiers (PROJECTS), résidence, bourgs.

// Concessions : un investisseur privé qui veut exploiter une palmeraie, une pêcherie ou une forêt en fait la demande au ministère de tutelle
const CONCESSION = { types: ['palm', 'fishery', 'logging', 'quarry', 'clayPit', 'ironMine', 'coalMine'], refusedWaitWeeks: 13 }; // après un refus, il attend un trimestre

// ---------- Gabarits de projets ----------
// ministry : ministère porteur (coûts et suivi dans son CAPEX) ; les Travaux publics sont maître d'œuvre de tout
// labor : mois-hommes par qualification et effectif maximal simultané
// site : 'coast' = case de terre au bord de la mer
// Familles de chantiers, pour parcourir le catalogue
const PROJECT_CATS = { production: 'Production', transport: 'Transport', ports: 'Ports', proximite: 'Services publics de proximité', centres: 'Grands centres de services publics', administration: 'Administration publique', urbanisme: 'Urbanisme' };
// Gabarit des cartes (20 décembre 2026, décision de l'auteur) : la production se range en trois lignes, comme les trois compartiments des industries
const PROJECT_TIERS = {
  primary:      { name: 'Production primaire', types: ['logging', 'quarry', 'clayPit', 'ironMine', 'coalMine', 'farm', 'fishery', 'palm', 'saltworks'] },
  intermediate: { name: 'Production intermédiaire', types: ['charcoal', 'bloomery', 'sawpit', 'oilMill', 'ranch'] },
  final:        { name: 'Produits finaux', types: ['toolworks', 'soapworks', 'brickworks', 'slaughterhouse', 'dairyWorks', 'curing', 'cartwright'] },
};
const PROJECTS = {
  // Lot V4-L1 : le port grandit par quais. « jetty » est le quai en bois, « port » le quai en pierre (les noms internes restent) : chacun ajoute un quai
  // de 100 m (150 t par semaine) à la case côtière ; sur une case sans port, il ouvre un port à un quai.
  jetty: {
    cat: 'ports',
    name: 'Quai en bois',
    ministry: 'transport',
    description: 'Un quai de 100 m en bois sur pilotis : 150 t par semaine, 1 chef de quai et 12 dockers, entretien de 2 t de planches par mois. Sur la plage du débarquement, le premier quai remplace les 25 t de la plage. Le nombre de quais d’une case est borné par sa côte.',
    site: 'coast', repeatable: true,
    materials: { sawnWood: 100, tools: 10 },
    labor: { N: { monthMen: 20, max: 10 }, Q: { monthMen: 4, max: 2 } },
    effect: { quay: 'wood' },
  },
  port: {
    cat: 'ports',
    name: 'Quai en pierre',
    ministry: 'transport',
    description: 'Un quai de 100 m maçonné : 150 t par semaine, 1 chef de quai et 12 dockers, durable. Le nombre de quais d’une case est borné par sa côte ; chaque quai porte 600 t d’entrepôt de port.',
    site: 'coast', repeatable: true,
    materials: { sawnWood: 150, limestone: 500, bricks: 40, tools: 15 },
    labor: { N: { monthMen: 60, max: 15 }, Q: { monthMen: 20, max: 5 } },
    effect: { quay: 'stone' },
  },
  // Le quai sauvage (la solution intermédiaire de l'auteur, rendu le 7 décembre 2026) : un appontement de bois, 60 t par semaine, 2 dockers ; il compte pour un quai dans la limite de côte
  wildQuay: {
    cat: 'ports',
    name: 'Quai sauvage',
    ministry: 'transport',
    description: 'Appontement de bois sur pilotis, sans maçonnerie : 60 t par semaine au lieu de 25 sur la plage, pour un dixième du prix d’un port. Sur la plage du débarquement, le premier quai sauvage remplace les 25 t de la plage ; ailleurs sur la côte, il ouvre un petit point d’arrivée. Il compte pour un quai dans la limite de la côte, ne s’équipe pas, et un quai en bois ou en pierre peut s’y ajouter.',
    site: 'coast', repeatable: true,
    materials: { sawnWood: 30, tools: 5 },
    labor: { N: { monthMen: 8, max: 8 }, Q: { monthMen: 2, max: 2 } },
    effect: { quay: 'wild' },
  },
  // Lot V4-L1 : l'équipement d'un quai (une catégorie de biens, au choix à la commande) : le tiers d'un quai en bois
  quayGear: {
    cat: 'ports',
    name: 'Équipement de quai',
    ministry: 'transport',
    description: 'Spécialise un quai du port dans une catégorie de biens (vrac, briques, bois, liquides, sacs, caisses) : son débit pour elle monte, il lui faut des dockers de plus. Le prix est le tiers d’un quai en bois ; un quai porte un seul équipement.',
    site: 'coast', repeatable: true, hidden: true,
    materials: { sawnWood: 33, tools: 3 },
    labor: { N: { monthMen: 7, max: 4 }, Q: { monthMen: 1, max: 1 } },
    effect: { gear: true },
  },
  // Lot BV4-7 : le quai des passagers. Les navires de colons et de contractuels y débarquent jusqu'à 200 personnes par semaine, sans prendre
  // la capacité des quais commerciaux ; sans lui, ils débarquent lentement (25 par semaine et par port) sur les quais commerciaux.
  passengerQuay: {
    cat: 'ports',
    name: 'Quai des voyageurs',
    ministry: 'transport',
    description: 'Un quai réservé aux passagers, avec abri et bureau d’accueil : il débarque jusqu’à 200 personnes par semaine sans prendre la capacité des quais commerciaux. Il ne sert qu’à la condition d’être bâti sur la case d’un port ou d’un quai sauvage ; sans lui, les navires de colons et de contractuels débarquent lentement (25 personnes par semaine et par port) sur les quais commerciaux.',
    site: 'coast', repeatable: true,
    materials: { sawnWood: 40, limestone: 30, tools: 6 },
    labor: { N: { monthMen: 10, max: 8 }, Q: { monthMen: 4, max: 3 } },
    effect: { office: 'passengerQuay' },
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
  atelierSite: {
    cat: 'production',
    name: 'Nouvel Atelier',
    ministry: 'industry',
    description: 'Un second Atelier d’un des conglomérats : au bord du fleuve pour les chalands, ou là où son carnet déborde. Bâti et payé par le conglomérat.',
    site: 'land', hidden: true, materials: {}, labor: {},
    effect: { atelierSite: true },
  },
  atelierLevel: {
    cat: 'production',
    name: 'Agrandissement d’un Atelier',
    ministry: 'industry',
    description: 'Un hall de plus pour un des Ateliers et Chantiers : 10 Q et 10 N de plus. Bâti et payé par l’Atelier.',
    site: 'land', hidden: true, materials: {}, labor: {},
    effect: { atelierLevel: true },
  },
  railLine: {
    cat: 'ports',
    name: 'Ligne de chemin de fer',
    ministry: 'transport',
    description: 'Une voie métrique unique, une gare dans chaque case traversée : proposée par le ministère des Transports quand le volume entre deux cases le justifie.',
    site: 'land', hidden: true, materials: {}, labor: {},
    effect: { railLine: true },
  },
  riverPort: {
    cat: 'ports',
    name: 'Port fluvial',
    ministry: 'transport',
    description: 'Un appontement de bois et un entrepôt au bord du fleuve : les chalands de la Société des transports fluviaux y chargent. Le premier se bâtit au poste frontière nord, là où le fleuve entre dans Rasi.',
    site: 'river', repeatable: true,
    materials: { sawnWood: 30, bricks: 6, tools: 5 },
    labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 3, max: 2 } },
    effect: { warehouse: true, riverPort: true },
  },
  cartwright: {
    cat: 'production',
    name: 'Charronnerie',
    ministry: 'industry',
    description: 'Un charron et son apprenti : un carrosse de charrette par semaine, avec des planches, un peu de fer et des outils. Le parc de la Société des charrettes y ajoute deux bœufs dressés.',
    site: 'town', repeatable: true,
    materials: { sawnWood: 8, bricks: 3, tools: 3 },
    labor: { N: { monthMen: 4, max: 3 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'cartwright' },
  },
  cartPark: {
    cat: 'transport',
    name: 'Parc à charrettes',
    ministry: 'transport',
    description: 'Un enclos, une étable et un hangar à côté d’un entrepôt : on y assemble les charrettes (un carrosse et deux bœufs) et on dresse les bœufs pendant 8 semaines, dix charrettes à la fois. Bâti sur sa caisse par qui veut un service de charrettes.',
    site: 'land', repeatable: true, hidden: true,
    materials: { sawnWood: 10, bricks: 3, tools: 3 },
    labor: { N: { monthMen: 4, max: 3 }, Q: { monthMen: 1, max: 1 } },
    effect: { cartPark: true },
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
  coalMine: {
    cat: 'production',
    name: 'Mine de charbon',
    ministry: 'mines',
    description: 'Galeries et boisages sur un gisement de charbon confirmé par une étude détaillée. Le charbon minéral remplace le bois et le charbon de bois dans les forges, les briqueteries, les savonneries, les trains et les poêles.',
    site: 'coal', repeatable: true,
    materials: { tools: 20, sawnWood: 25 },
    labor: { N: { monthMen: 16, max: 8 }, Q: { monthMen: 3, max: 2 } },
    effect: { facility: 'coalMine' },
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
    description: 'Chaudrons et cendre de bois : du savon d’huile de palme pour les ménages et les dispensaires. Il réduit le risque de fièvres. Un savon à l’huile de palme sort 20 % moins vite (0,12 t par équipe et par mois). Dans un bourg ou au débarquement.',
    site: 'town', repeatable: true,
    materials: { bricks: 4, sawnWood: 6, tools: 3 },
    labor: { N: { monthMen: 4, max: 3 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'soapworks' },
  },
  dispensaryExtra: {
    cat: 'proximite', name: 'Dispensaire de district', ministry: 'health', repeatable: true,
    description: 'Un dispensaire de plus, en briques : soins pleins à 5 km, rien au-delà de 10 km.',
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
    description: 'Cueillette des noix de palme sur une case à palmiers des basses terres humides : elles ne se gardent pas plus d’une semaine, une huilerie à portée les presse en huile de palme.',
    site: 'palm', repeatable: true,
    materials: { tools: 10, sawnWood: 5 },
    labor: { N: { monthMen: 8, max: 8 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'palm' },
  },
  // Lot R5 : élevage (Agriculture) et transformation alimentaire (Industrie). Gabarits de l'archive : le ranch vaut trois fermes ;
  // l'huilerie n'est ouverte que par la recherche « Huilerie » (needsTech)
  ranch: {
    cat: 'production',
    name: 'Ranch',
    ministry: 'agriculture',
    description: 'Élevage bovin sur de grands pâturages (50 ha, 3 têtes par hectare) : du lait pour les ménages, des bêtes pour l’abattoir. Le cheptel mange des vivres : sans eux, ni lait ni croît.',
    site: 'plain', repeatable: true,
    materials: { tools: 30, sawnWood: 30 },
    labor: { N: { monthMen: 24, max: 8 }, Q: { monthMen: 3, max: 1 } },
    effect: { facility: 'ranch' },
  },
  slaughterhouse: {
    cat: 'production',
    name: 'Abattoir',
    ministry: 'industry',
    description: 'Abattage du bétail : 130 kg de viande et une peau par tête, 12 têtes par équipe et par mois. Il achète ses bêtes aux ranchs ; la viande va aux ménages, les peaux à l’exportation.',
    site: 'land', repeatable: true,
    materials: { sawnWood: 10, bricks: 4, tools: 3 },
    labor: { N: { monthMen: 4, max: 3 }, Q: { monthMen: 2, max: 1 } },
    effect: { facility: 'slaughterhouse' },
  },
  dairyWorks: {
    cat: 'production',
    name: 'Laiterie',
    ministry: 'industry',
    description: 'Fait des produits laitiers avec le lait des ranchs à portée : 8 litres pour 1 kg, 5 000 litres par équipe et par mois. Le lait se perd en une semaine ; les produits laitiers se gardent, se vendent aux ménages et s’exportent.',
    site: 'land', repeatable: true,
    materials: { sawnWood: 8, bricks: 6, tools: 4 },
    labor: { N: { monthMen: 5, max: 3 }, Q: { monthMen: 2, max: 1 } },
    effect: { facility: 'dairyWorks' },
  },
  saltworks: {
    cat: 'production',
    name: 'Saline',
    ministry: 'industry',
    description: 'Au bord de la mer : l’eau salée bout dans des chaudrons jusqu’à laisser le sel. 150 kg par ouvrier et par mois, un kilo de bois par kilo de sel. Tout le monde en achète, riche ou pauvre.',
    site: 'coast', repeatable: true,
    materials: { sawnWood: 5, limestone: 10, tools: 4 },
    labor: { N: { monthMen: 6, max: 4 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'saltworks' },
  },
  curing: {
    cat: 'production',
    name: 'Saloir-fumoir',
    ministry: 'industry',
    description: 'Sur la plage, près des pêcheurs : 3 kg de poisson frais donnent 1 kg de poisson salé ou fumé, avec du sel et du bois. Il se garde, part vers l’intérieur et s’exporte.',
    site: 'coast', repeatable: true,
    materials: { sawnWood: 8, bricks: 4, tools: 3 },
    labor: { N: { monthMen: 4, max: 3 }, Q: { monthMen: 1, max: 1 } },
    effect: { facility: 'curing' },
  },
  oilMill: {
    cat: 'production',
    name: 'Huilerie',
    ministry: 'industry',
    description: 'Presse et cuves pour extraire l’huile des noix de palme (15 % du poids) : les palmeraies à portée y envoient leurs noix, qui ne se gardent pas plus d’une semaine. L’huile de palme rouge se mange, se vend et s’exporte.',
    site: 'land', repeatable: true,
    materials: { bricks: 15, clay: 20, tools: 8, sawnWood: 5 },
    labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 4, max: 2 } },
    effect: { facility: 'oilMill' },
  },
  // Sciage artisanal : des scieurs de long en fosse (la scierie mécanique reviendra par un PPP ou la technologie)
  sawpit: {
    cat: 'production',
    name: 'Fosse de sciage de long',
    ministry: 'industry',
    description: 'Scieurs de long en fosse : des planches à partir du bois brut, à la main. Mieux vaut l’ouvrir près de la forêt.',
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
    site: 'land', repeatable: true, hidden: true, // l'État ne bâtit plus d'entrepôt : chaque propriétaire bâtit le sien sur sa caisse
    materials: { sawnWood: 40, limestone: 30, tools: 5 },
    labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 3, max: 2 } },
    effect: { warehouse: true },
  },
  // Poste juxtaposé : les douanes des deux pays au même endroit, face à Agba, Aarin ou Miji (un accord de commerce l'exige) ; il ouvre la route de terre de ce pays
  juxtaPost: {
    cat: 'transport', name: 'Poste juxtaposé', ministry: 'commerce',
    description: 'Poste de dédouanement commun avec un pays voisin (Agba, Aarin ou Miji), à côté de notre poste frontière : il exige un accord de commerce avec ce pays et ouvre sa route de terre. Débit : 50 t par semaine et par niveau (5 niveaux), 100 t d’entrepôt de transit par niveau.',
    site: 'border', hidden: true,
    materials: { sawnWood: 30, limestone: 20, bricks: 10, tools: 6 },
    labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 4, max: 2 } },
    effect: { post: true },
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
    cat: 'proximite', name: 'Bureau du cadastre', ministry: 'interior',
    description: 'Bureau en briques pour le cadastre : levés des terres, titres de propriété. Exigé par la commission en l’an 2.',
    site: 'town', materials: { bricks: 12, sawnWood: 10, limestone: 10, tools: 3 },
    labor: { N: { monthMen: 8, max: 5 }, Q: { monthMen: 3, max: 2 } }, effect: { office: 'cadastre' },
  },
  civil: {
    cat: 'proximite', name: 'Bureau de l’état civil', ministry: 'interior',
    description: 'Bureau en briques pour l’état civil : naissances, mariages, décès. Il enregistre la population à 10 km alentour, que l’on suit alors dans les statistiques. Le premier est exigé par la commission en l’an 3.',
    site: 'town', repeatable: true, materials: { bricks: 8, sawnWood: 6, limestone: 6, tools: 2 },
    labor: { N: { monthMen: 6, max: 4 }, Q: { monthMen: 2, max: 2 } }, effect: { office: 'civil' },
  },
  police: {
    cat: 'proximite', name: 'Poste de police', ministry: 'interior',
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
  // Lot R8, partie 4 : l'agence de la réserve stratégique (sans elle, pas de réserve), du Commerce
  reserveAgency: { cat: 'administration', name: 'Agence de la réserve stratégique', ministry: 'commerce', site: 'town',
    description: 'L’agence qui gère la réserve stratégique nationale : elle achète, garde et débloque les stocks de l’État (Commerce › Stocks de l’État › Réserve stratégique). Sans elle, pas de réserve ; elle ouvre au catalogue les entrepôts de réserve, un par bien.',
    materials: { bricks: 15, sawnWood: 15, limestone: 10, tools: 4 }, labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 4, max: 3 } }, effect: { reserveAgency: true } },
  hqTransport: { cat: 'administration', name: 'Capitainerie et bureau des transports', ministry: 'transport', site: 'coast', hq: true,
    description: 'Capitainerie et bureau des transports : quais et charrettes à plein régime.',
    materials: { bricks: 15, sawnWood: 15, limestone: 10, tools: 4 }, labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 4, max: 3 } } },
  hqHoldings: { cat: 'administration', name: 'Bureau de la veille économique', ministry: 'holdings', site: 'town', hq: true,
    description: 'Les comptes et les leviers de toutes les entreprises publiques réunis dans un même bureau : la Veille économique devient un ministère indépendant.',
    materials: { bricks: 10, sawnWood: 8, limestone: 6, tools: 2 }, labor: { N: { monthMen: 8, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  hqEconomy: { cat: 'administration', name: 'Ministère de l’Économie', ministry: 'economy', site: 'town', hq: true,
    description: 'Siège du ministère du Plan et de la Stratégie : plus de deux chantiers de production à la fois. Il pourra ensuite bâtir l’Institut des statistiques.',
    materials: { bricks: 12, sawnWood: 10, limestone: 8, tools: 3 }, labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  statsInstitute: { cat: 'administration', name: 'Institut des statistiques', ministry: 'economy', site: 'town',
    description: 'Une institution à part du ministère : elle compte, chaque mois, ce que le pays produit, consomme, gagne et emploie. Quatre directions : PIB, Emploi, Production et prix, Ménages. Elle n’embauche que des techniciens et des ouvriers qualifiés sans poste ; s’il en manque, son relevé sort tous les trois mois.',
    materials: { bricks: 14, sawnWood: 10, limestone: 8, tools: 3 }, labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 3, max: 2 } }, effect: { office: 'statistics' } },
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
  // Lot R9a : la Santé et la Défense sont fondées par leur propre bureau, comme les autres ministères
  hqHealth: { cat: 'administration', name: 'Bureau de la santé', ministry: 'health', site: 'town', hq: true,
    description: 'Le bureau du ministère de la Santé : registres, pharmacie centrale et inspection des soins. Il fonde le ministère ; les dispensaires s’ouvrent ensuite sous sa tutelle.',
    materials: { bricks: 10, sawnWood: 8, limestone: 6, tools: 2 }, labor: { N: { monthMen: 8, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  hqDefense: { cat: 'administration', name: 'Bureau de la défense', ministry: 'defense', site: 'town', hq: true,
    description: 'Le bureau du ministère de la Défense : état-major de la milice, arsenal et registres. Il fonde le ministère ; l’avant-poste nord et les postes suivent sous sa tutelle.',
    materials: { bricks: 10, sawnWood: 8, limestone: 6, tools: 2 }, labor: { N: { monthMen: 8, max: 6 }, Q: { monthMen: 3, max: 2 } } },
  // Justice : le premier tribunal fonde le ministère, qui y siège ; la prison sert la loi pénale
  tribunal: { cat: 'centres', name: 'Tribunal de district', ministry: 'justice', site: 'land', repeatable: true,
    description: 'Le premier fonde le ministère de la Justice, qui s’y installe. Une salle d’audience, un greffe et des archives, en briques. Attendu par la commission en 1872.',
    materials: { bricks: 20, sawnWood: 12, limestone: 12, tools: 4 }, labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 4, max: 3 } }, effect: { office: 'tribunal' } },
  peace: { cat: 'proximite', name: 'Justice de paix', ministry: 'justice', site: 'land', repeatable: true,
    description: 'Un technicien y juge les querelles de voisins et les petits vols, dans une case habitée. Il envoie les affaires graves au tribunal de district.',
    materials: { bricks: 6, sawnWood: 5, limestone: 4, tools: 1 }, labor: { N: { monthMen: 4, max: 4 }, Q: { monthMen: 1, max: 1 } }, effect: { office: 'peace' } },
  primarySchool: { cat: 'proximite', name: 'École primaire', ministry: 'school', site: 'land', repeatable: true,
    description: 'La première fonde le ministère de l’Instruction publique. Une classe de 20 enfants par âge, de 7 à 12 ans, un maître par classe et un directeur technicien.',
    materials: { bricks: 14, sawnWood: 14, limestone: 8, tools: 3 }, labor: { N: { monthMen: 9, max: 8 }, Q: { monthMen: 3, max: 3 } }, effect: { office: 'primarySchool' } },
  lycee: { cat: 'centres', name: 'Lycée', ministry: 'school', site: 'land', repeatable: true,
    description: 'Il prend les enfants qui ont fini le primaire, de 13 à 16 ans, et en fait des ouvriers qualifiés. Une classe de 20 par âge, un professeur technicien par classe.',
    materials: { bricks: 24, sawnWood: 14, limestone: 14, tools: 5 }, labor: { N: { monthMen: 14, max: 8 }, Q: { monthMen: 5, max: 3 } }, effect: { office: 'lycee' } },
  techSchool: { cat: 'centres', name: 'Établissement spécialisé', ministry: 'school', site: 'land',
    description: 'Trois ans d’études pour faire d’un ouvrier qualifié un technicien. Vingt élèves par an, des adultes aussi. Huit professeurs diplômés et un directeur diplômé.',
    materials: { bricks: 22, sawnWood: 12, limestone: 12, tools: 12 }, labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 6, max: 4 } }, effect: { office: 'techSchool' } },
  refugeeCamp: { cat: 'centres', name: 'Camp de réfugiés', ministry: 'interior', site: 'land', repeatable: true,
    description: 'Des tentes, des feux et une citerne pour mille personnes. L’État les nourrit. Le camp se vide quand il y a des logements ailleurs, puis il ferme.',
    materials: { sawnWood: 12, tools: 6 }, labor: { N: { monthMen: 8, max: 8 }, Q: { monthMen: 1, max: 1 } }, effect: { office: 'camp' } },
  prison: { cat: 'centres', name: 'Prison', ministry: 'justice', site: 'town', repeatable: true,
    description: 'Soixante places pour les condamnés, si la loi pénale prévoit la prison. Faute de maison d’arrêt, elle garde aussi ceux qui attendent leur jugement.',
    materials: { bricks: 30, sawnWood: 10, limestone: 15, tools: 5 }, labor: { N: { monthMen: 14, max: 8 }, Q: { monthMen: 4, max: 3 } }, effect: { office: 'prison' } },
  arrest: { cat: 'centres', name: 'Maison d’arrêt', ministry: 'justice', site: 'town', repeatable: true,
    description: 'Trente places pour ceux qui attendent leur jugement, une par district. Ils ne sont plus mêlés aux condamnés.',
    materials: { bricks: 15, sawnWood: 6, limestone: 8, tools: 3 }, labor: { N: { monthMen: 8, max: 6 }, Q: { monthMen: 2, max: 2 } }, effect: { office: 'arrest' } },
  dispensary: { cat: 'proximite', name: 'Dispensaire', ministry: 'health', site: 'town',
    description: 'Un dispensaire en briques : soins aux alentours, savon consommé chaque mois. Exigé par la commission en l’an 3.',
    materials: { bricks: 15, sawnWood: 10, limestone: 10, tools: 4 }, labor: { N: { monthMen: 10, max: 6 }, Q: { monthMen: 4, max: 2 } }, effect: { office: 'dispensary' } },
  hospital: { cat: 'centres', name: 'Hôpital', ministry: 'health', site: 'town', repeatable: true,
    description: 'Un médecin, et jusqu’à quatre services : médecine, maternité, chirurgie, contagieux. Chaque service demande son équipe. Il reçoit les cas graves des dispensaires, à trente kilomètres au plus.',
    materials: { bricks: 70, sawnWood: 35, limestone: 30, tools: 14 }, labor: { N: { monthMen: 36, max: 14 }, Q: { monthMen: 12, max: 5 } }, effect: { office: 'hospital' } },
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
  // Lot R13b : un poste frontière par pays frontalier (Agba, Aarin, Miji), après l'avant-poste nord (le premier). Il ne change aucune route :
  // il ajoute une garnison (Troupes) et une brigade des Douanes face à son pays, qui perçoit les droits des caravanes de ce pays
  borderPost: {
    cat: 'administration',
    name: 'Poste frontière',
    ministry: 'defense',
    description: 'Poste fortifié sur la frontière nord, face à un des trois pays voisins (Agba à l’ouest, Aarin au milieu, Miji à l’est) : une section de l’armée et une brigade des Douanes. Un seul poste par pays ; l’avant-poste nord tient déjà le sien. Il n’ouvre ni ne ferme aucune route.',
    site: 'border', repeatable: true,
    materials: { sawnWood: 30, limestone: 20, bricks: 10, tools: 6 },
    labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 4, max: 2 } },
    effect: { office: 'borderPost' },
  },
  barracks: {
    cat: 'administration', name: 'Camp de garnison', ministry: 'defense', site: 'land', repeatable: true,
    description: 'Des places pour deux compagnies, une cour d’exercice et un dépôt militaire : 800 sacs de vivres et 150 000 cartouches. Sans camp, la réserve loge chez l’habitant, vaut un peu moins, et n’a pas où garder ses stocks.',
    materials: { bricks: 30, sawnWood: 20, limestone: 15, tools: 6 }, labor: { N: { monthMen: 16, max: 8 }, Q: { monthMen: 5, max: 3 } }, effect: { office: 'barracks' },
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
for (const t of SITE_BUFFER.types) {
  const F = FACILITIES[t], P = PROJECTS[t];
  P.bufferT = SITE_BUFFER.months * F.perWorkerMonth * F.max.N * GOODS[F.output].tons;
  for (const [g, q] of Object.entries(SITE_BUFFER.perHundredT)) P.materials[g] = (P.materials[g] || 0) + Math.ceil(P.bufferT / 100 * q);
  P.labor.N.monthMen += Math.ceil(P.bufferT / 100 * SITE_BUFFER.laborNPerHundredT);
}
// Lot R8, partie 4 : un entrepôt de réserve par bien (catalogue ouvert par l'agence), bâti comme un entrepôt ordinaire, près du port
const RESERVE_GOODS = ['tools', 'food', 'soap', 'consumerGoods', 'iron', 'sawnWood', 'rawWood', 'limestone', 'bricks', 'palmOil', 'charcoal', 'coal', 'clay', 'ironOre'].filter(g => GOODS[g]);
const RESERVE_STORE_TYPES = RESERVE_GOODS.map(g => 'reserveStore_' + g);
for (const g of RESERVE_GOODS) PROJECTS['reserveStore_' + g] = {
  cat: 'transport', name: `Entrepôt de réserve : ${GOODS[g].name.toLowerCase()}`, ministry: 'commerce', site: 'land', needsAgency: true,
  description: `Entrepôt de la réserve stratégique de l'État, dédié aux ${GOODS[g].name.toLowerCase()} : bâti près du port, comme un entrepôt ordinaire, mais jamais ouvert aux autres (ni transport, ni vente, ni exportation). Un seul par bien ; il faut l'agence de la réserve stratégique.`,
  materials: { sawnWood: 40, limestone: 30, tools: 5 }, labor: { N: { monthMen: 12, max: 8 }, Q: { monthMen: 3, max: 2 } },
  effect: { reserveStore: g },
};
// Où vivent les gens (Spin V3, lot 1) : chaque semaine, les ouvriers des sites (publics et privés) et les indépendants vont
// habiter, avec leur famille, près de leur travail : la case habitable la plus proche du site (la case même ou une des 8
// voisines : capitale, bourg, hameau, camp), les terres libres des cases habitées pour les indépendants ; les autres restent
const RESIDENCE = {
  moveShare: 0.1,   // chaque semaine, 10 % de l'écart entre où les gens vivent et où ils devraient vivre se comble (l'essentiel en 6 mois)
};


// Bourg officiel issu du premier urbanisme : lots à bâtir pour les futurs arrivants
const TOWN = { housing: 600 };
// Échéance d'un chantier : au-delà de dix ans au rythme actuel, elle est « indéterminée »
const ETA_MAX_WEEKS = 520;
// Avance du Trésor : une entreprise publique à court de trésorerie reçoit une avance, remboursée sur ses ventes futures
// quand sa trésorerie dépasse un mois de salaires. Pas de dividende tant que l'avance n'est pas remboursée.
const ADVANCE = { keepMonths: 1 };
