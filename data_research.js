'use strict';
// Rasi – données de la recherche : étapes, réglages et améliorations (TECHS) de la première tranche.

// Étapes d'une recherche : quarts de l'effort (alerte « étape franchie »)
const RESEARCH_STAGES = [
  { share: 0.25, name: 'Relevés et premiers essais', where: 'sur un site de la filière, dans le pays', what: 'on observe le travail tel qu’il se fait et on essaie la nouvelle méthode sur une petite parcelle ou un atelier' },
  { share: 0.5, name: 'Essais comparés', where: 'sur deux sites de la filière', what: 'la nouvelle méthode tourne à côté de l’ancienne ; on compte ce qu’elle rapporte et ce qu’elle coûte' },
  { share: 0.75, name: 'Mise au point', where: 'au bureau de la recherche (ou au siège du ministère de tutelle)', what: 'on corrige ce qui casse ou ne tient pas au climat, on écrit la méthode' },
  { share: 1, name: 'Au point', where: 'partout où un site de la filière existe', what: 'l’amélioration est prête : chaque site l’adopte (modernisation) et monte en rendement avec la pratique' },
];

// ---------- Recherche, première tranche (phase 5) ----------
// Pas de points communs : chaque amélioration avance par l'apprentissage (la production cumulée de son secteur) et par des
// programmes de recherche lancés par le ministère de la Recherche, avec 1, 2 ou 3 équipes et un rythme (choix fondateurs revus, lot 2).
// effort : en monnaie, au rythme normal (months) ; output : production par ouvrier ; inputs : intrants par unité produite.
// Une amélioration acquise s'adopte site par site (modernisation : un petit chantier, puis 6 mois de pratique de 0 à 100 %).
// Patch 2, lot 5 : ces techniques existent ailleurs en 1860, mais les adapter à Rasi (climat, sols, bêtes de trait, matériaux
// locaux) demande des spécialistes, des essais ratés et plusieurs années. La recherche mobilise des gens et coûte cher.
// Les quatre sortes d'amélioration (13 décembre 2026, grille validée par l'auteur) : une machine des Ateliers (MACHINES), des outils à main de la forge
// (HAND_TECHS : leurs caisses d'équipement), un ouvrage à rebâtir (BUILD_TECHS : matériaux et chantier), sinon un savoir-faire ou un intrant
// (changement de procédé : aucune marchandise, mais la production baisse d'abord avant de monter, courbe en J)
const HAND_TECHS = ['axes', 'crosscutSaw', 'fellingTools', 'temperedSaws', 'sawSharpening', 'logHandling', 'steelBars', 'hammerDrilling', 'clayAuger', 'clayShovels', 'clayBarrows',
  'moulds', 'tableMoulding', 'mineDrilling', 'mineAir', 'dies', 'standardPatterns', 'palmHarvest', 'moldedSoap', 'cottonNets', 'beachSeine', 'milkClean', 'milkDairy', 'meatKnives', 'dairyClean', 'dairyChurn', 'saltRakes', 'cureCut', 'cotRows', 'weavFly', 'cutPattern', 'cutBench', 'fineTools', 'tanKnives', 'potWheel', 'furnTools', 'appDies', 'coalPowder', 'coalAir'];
const BUILD_TECHS = ['skidTracks', 'timberSlides', 'sawTrestles', 'airDrying', 'sawShop', 'brickKilns', 'bigKilns', 'kilnBattery', 'clayDrainage', 'clayWeathering',
  'continuousKiln', 'coveredDrying', 'openDryers', 'mineTimbering', 'mineShafts', 'tallShaft', 'brickShaft', 'toolShop', 'smallHydraulics', 'herdWater', 'herdRotation',
  'milkShelters', 'meatYard', 'meatPen', 'meatOrganized', 'dairyCool', 'dairyCellar', 'saltPans', 'saltClay', 'saltBasins', 'saltGates', 'cureRacks', 'cureSmoke', 'weavShed', 'cutShop', 'tanPits', 'tanDry', 'potKiln', 'potDry', 'limeDraw', 'limePits', 'limeBattery', 'cemKiln', 'cemRooms', 'furnDry', 'furnShop', 'appShop', 'coalTimber', 'coalShaft'];
const techKind = k => MACHINES[k] ? 'machine' : HAND_TECHS.includes(k) ? 'tools' : BUILD_TECHS.includes(k) ? 'build' : 'process';
const TECH_KIND_NAMES = { machine: 'machine des Ateliers', tools: 'outils à main', build: 'ouvrage à rebâtir', process: 'changement de procédé' };
// Les caisses d'outils de la forge du pays durent plus longtemps quand ses procédés progressent (standard du pays) : l'usure par ouvrier baisse
const TOOL_DURABILITY = { tempering: 0.85, forgeCast: 0.9, toolSeries: 0.85 };
const RESEARCH = {
  processMonths: 12,      // un changement de procédé : la production tombe d'abord (de la moitié du gain attendu), revient à son niveau au bout de 6 mois, atteint le gain plein à 12
  processDip: 0.5,
  rebuildMatShare: 0.3,   // un ouvrage à rebâtir : 30 % des matériaux de base du bâtiment …
  rebuildWeeks: 6,        // … et 4 N pendant 6 semaines
  refusedRetryDays: 182,  // 13 décembre 2026 : un chantier refusé faute de pouvoir recevoir sa machine ne se retente qu'au bout de 6 mois
  learnShare: 0.005,      // apprentissage : 0,5 % de la valeur produite par le secteur compte comme effort de recherche
  // Un programme est une quantité de travail (l'effort qui reste) ; on choisit le nombre d'équipes et le rythme. Une équipe seule,
  // au rythme normal, coûte ses salaires (programTeam) et ses essais : l'effort étalé sur le rythme normal, acheté en vrais biens
  // (trialMix). Deux équipes ne vont pas deux fois plus vite : elles refont en partie les mêmes essais.
  teamTime: [1, 0.6, 0.45], // durée avec 1, 2, 3 équipes, par rapport à une équipe seule (2 équipes : 60 % du temps ; 3 : 45 %)
  // Rythme : l'urgence fait le même travail en moins de temps. Les mêmes équipes font des heures supplémentaires (majorées),
  // touchent une prime de stress, et les biens des essais s'achètent d'un coup au lieu d'être étalés (pertes, doublons : bulk)
  paces: {
    normal: { name: 'Normal',      time: 1,    stress: 0,    bulk: 0 },
    urgent: { name: 'Urgent',      time: 0.75, stress: 0.15, bulk: 0.15 }, // 75 % du temps ; prime de stress 15 % du salaire ; 15 % de biens en plus
    rush:   { name: 'Très urgent', time: 0.6,  stress: 0.3,  bulk: 0.3 },  // 60 % du temps ; prime de stress 30 % ; 30 % de biens en plus
  },
  overtimePremium: 0.5,   // heures supplémentaires payées 50 % de plus que l'heure normale
  // Essais : la valeur de l'effort s'achète en outils et en matière du métier étudié (part de la valeur, comptée au prix mondial ; 26 décembre 2026, avant : des appareils du foyer),
  // pris aux entrepôts à portée du Bureau de la recherche ; s'ils manquent, l'équipe attend (payée) et le programme ralentit
  trialShare: 0.5, trialMin: 20, // une moitié en outils, l'autre en matière du métier (des planches pour les meubles, de l'huile pour le savon) ; pas de matière à moins de 20 la tonne : elle coûterait plus en charrettes qu'en essais
  trialStockWeeks: 4,     // le dépôt de la recherche vise 4 semaines d'essais en stock, plus la traversée si le bien s'importe (comme un atelier)
  effortFactor: 4,        // effort d'une amélioration : 4 fois sa valeur de base (la charrue attelée : 3 500 → 14 000)
  monthsFactor: 2,        // rythme normal : 2 fois sa durée de base (6 à 18 mois deviennent 12 à 36)
  programTeam: { D: 1, T: 2, N: 4 }, // une équipe : 1 diplômé qui dirige (à défaut un technicien de plus), 2 techniciens et 4 ouvriers, pris sur les actifs libres, payés par le Trésor ;
                          // on ne lance qu'avec des équipes au complet, et elles restent au programme jusqu'au bout (24 décembre 2026)
  leadMalus: [{ upTo: 4, loss: 0.25 }, { upTo: 7, loss: 0.35 }, { upTo: 10, loss: 0.45 }], // un T dirige à la place d'un D (équipe ou direction) : ce que la recherche avance en moins, selon le stade
  idleDays: 61, idlePay: 0.5, // budget épuisé : demi-salaire pendant deux mois, puis l'équipe part
  publicPerWeek: 2,       // chantiers de modernisation qu'une entreprise publique lance par semaine, au plus
  adoptNeeds: ['T', 'Q'], // pour adopter, le site doit compter au moins un technicien (T) ou un ouvrier qualifié (Q) dans son effectif
  // Lot V4I-1 : moderniser un site = un petit chantier (les outils d'équipement de la recherche, un dixième des matériaux de base du bâtiment,
  // une petite équipe), payé par le propriétaire, puis une adaptation : la pratique va de 0 à 1 en practiceMonths mois d'activité.
  // Plus de paiement aux artisans, plus de formation à −25 %, plus de départ à 50 % : la production ne descend jamais sous son niveau d'avant.
  practiceMonths: 6,      // mois d'activité pour que la pratique aille de 0 à 100 % après le chantier
  modernMatShare: 0.1,    // le chantier de modernisation : 10 % des matériaux de base de la fiche du bâtiment
  modernCrew: { N: 4 },   // … et 4 N …
  modernWeeks: 2,         // … pendant 2 semaines
  equipWearYear: 0.1,     // usure de l'équipement : 10 % des outils d'équipement du site par an (s'ajoute à l'usure par ouvrier), rachetés à la bourse
  standardYears: 7,       // une recherche devient le standard du pays 7 ans après sa mise au point…
  standardShare: 0.7, standardMinSites: 5,     // … ou plus tôt quand 70 % des sites de ce type l'ont adoptée : tout bâtiment neuf l'a alors, à pratique 1
  oxFoodMonth: 0.2,       // une charrue attelée : chaque bœuf mange 0,2 sac de vivres par mois (acheté à la bourse)
  oxLifeYears: 8,         // … et se renouvelle en 8 ans (1/8 du troupeau de trait par an, acheté à la bourse)
};
const TECHS = {
  axes:        { type: 'logging', tree: 'BOI-02', stage: 2,   name: 'Haches et coins de qualité', description: 'Des haches d’acier trempé et des coins de fer au lieu des outils de traite : l’abattage va plus vite et les manches cassent moins.', effect: { output: 0.15 }, effort: 1500, months: 6 },
  oxSkidding:  { type: 'logging', tree: 'BOI-02', stage: 3,   name: 'Débardage par bœufs', description: 'Des attelages de bœufs tirent les grumes jusqu’à la piste au lieu de les rouler à bras : moins d’hommes au débardage, plus au front de coupe.', effect: { output: 0.2 }, effort: 3000, months: 12, requires: ['axes'] },
  silviculture: { type: 'logging', tree: 'BOI-01', stage: 5, name: 'Sylviculture', description: 'Pépinières, plantations et parcelles replantées sur une rotation de 30 ans : la forêt se régénère au lieu de reculer. Le nombre de bûcherons se règle sur ce que la forêt rend chaque année.', effect: { regrowth: true }, effort: 3000, months: 12, requires: ['axes'] },
  crosscutSaw: { type: 'logging', tree: 'BOI-02', stage: 4,   name: 'Scie passe-partout', description: 'Une scie de travers à deux hommes pour abattre et tronçonner au ras du sol : moins de bois perdu en copeaux, des billes de longueur régulière.', effect: { output: 0.1 }, effort: 2500, months: 12, requires: ['oxSkidding'] },
  blasting:    { type: 'quarry', tree: 'CAR-01', stage: 2,    name: 'Poudre de mine', description: 'La poudre noire fend le banc de calcaire en gros blocs au lieu du pic et de la masse : beaucoup plus de pierre par journée.', effect: { output: 0.25 }, effort: 2500, months: 9 },
  winches:     { type: 'quarry', tree: 'CAR-01', stage: 3,    name: 'Treuils et plans inclinés', description: 'Des treuils à bras et des plans inclinés remontent les blocs du fond de la carrière : on exploite plus profond sans perdre d’hommes au portage.', effect: { output: 0.2 }, effort: 3000, months: 12, requires: ['blasting'] },
  seeds:       { type: 'farm', tree: 'CUL-01', stage: 2,      name: 'Semences adaptées au climat', description: 'Des variétés de céréales et de tubercules choisies pour la saison des pluies et la chaleur, sélectionnées sur les parcelles d’essai.', effect: { output: 0.15 }, effort: 2000, months: 12 },
  plough:      { type: 'farm', tree: 'CUL-01', stage: 3,      name: 'Charrue attelée', description: 'Une charrue tirée par des bœufs remplace la houe : un homme retourne bien plus de terre dans la journée. Le site s’équipe de charrues (outils) et d’un troupeau de trait, nourri de vivres et renouvelé en 8 ans, le tout acheté à la bourse.', effect: { output: 0.25 }, effectNoOxen: 0.15, equipGoods: { cattle: 6 }, effort: 3500, months: 18, requires: ['seeds'] },
  fallow:      { type: 'farm', tree: 'CUL-01', stage: 4,      name: 'Rotation et jachère', description: 'Les cultures tournent d’une année à l’autre et une partie des champs se repose : la terre s’épuise moins vite.', effect: { output: 0.1 }, effort: 2500, months: 12, requires: ['plough'] },
  cottonNets:  { type: 'fishery', tree: 'PEC-01', stage: 2,   name: 'Filets de coton', description: 'Des filets de coton tressé, plus légers et plus grands que les filets de fibres : plus de poisson par sortie.', effect: { output: 0.2 }, effort: 1200, months: 6 },
  sailCanoe:   { type: 'fishery', tree: 'PEC-01', stage: 4,   name: 'Pirogue à voile', description: 'Une voile sur la pirogue : on va plus loin au large, plus vite, et on rentre avec la brise.', effect: { output: 0.25 }, effort: 2500, months: 12, requires: ['cottonNets'] },
  // Lot R5 : la palmeraie cueille des noix, l'huilerie les presse : le pressoir et la clarification sont des améliorations de l'huilerie
  screwPress:  { type: 'oilMill', tree: 'PAL-02', stage: 2,   name: 'Pressoir à vis', description: 'Un pressoir à vis en bois et fer remplace le foulage au pied : on tire plus d’huile de chaque régime.', effect: { output: 0.25 }, effort: 2500, months: 12 },
  clarifying:  { type: 'oilMill', tree: 'PAL-02', stage: 3,   name: 'Clarification de l’huile', description: 'L’huile est décantée et chauffée avant d’être mise en fûts : moins de pertes, une huile qui se garde et se vend mieux.', effect: { output: 0.1 }, effort: 1500, months: 9, requires: ['screwPress'] },
  temperedSaws: { type: 'sawpit', tree: 'BOI-03', stage: 2,   name: 'Scies trempées', description: 'Des lames de scie trempées qui gardent leur voie plus longtemps : moins d’affûtage, plus de planches par jour.', effect: { output: 0.15 }, effort: 1500, months: 9 },
  cuttingPlan: { type: 'sawpit', tree: 'BOI-03', stage: 3,    name: 'Débit rationnel des grumes', description: 'Chaque grume est tracée avant d’être sciée pour en tirer le plus de planches : moins de bois brut perdu en chutes.', effect: { inputs: { rawWood: -0.15 } }, effort: 2000, months: 12, requires: ['temperedSaws'] },
  coveredKilns: { type: 'charcoal', tree: 'BOI-04', stage: 2, name: 'Meules couvertes', description: 'Des meules mieux couvertes de terre et de feuilles, mieux surveillées : moins de bois brûle pour rien.', effect: { inputs: { rawWood: -0.2 } }, effort: 1500, months: 9 },
  brickKilns:  { type: 'charcoal', tree: 'BOI-04', stage: 3,  name: 'Fours à charbon en briques', description: 'Des fours en briques remplacent les meules de terre : la cuisson se règle, le charbon est meilleur et il faut moins de bois.', effect: { output: 0.15, inputs: { rawWood: -0.15 } }, effort: 3000, months: 12, requires: ['coveredKilns'] },
  bellows:     { type: 'bloomery', tree: 'MIN-04', stage: 3,  name: 'Soufflets à double effet', description: 'Des soufflets à double effet donnent un vent continu au bas fourneau : le feu est plus chaud et la loupe se forme plus vite.', effect: { output: 0.2 }, effort: 2500, months: 12, requires: ['coveredKilns'] },
  roasting:    { type: 'bloomery', tree: 'MIN-04', stage: 3,  name: 'Grillage du minerai', description: 'Le minerai est grillé et concassé avant d’entrer au fourneau : moins de minerai et de charbon pour une tonne de fer.', effect: { inputs: { ironOre: -0.15, charcoal: -0.1 } }, effort: 3000, months: 12, requires: ['bellows'] },
  dies:        { type: 'toolworks', tree: 'OUT-01', stage: 3, name: 'Étampes et gabarits', description: 'Des étampes et des gabarits pour forger les pièces courantes en série : un forgeron fait plus d’outils dans la journée.', effect: { output: 0.2 }, effort: 1500, months: 9 },
  scrap:       { type: 'toolworks', tree: 'OUT-01', stage: 4, name: 'Récupération des chutes', description: 'Les chutes de fer et les vieux outils sont refondus à la forge : il faut moins de fer neuf par caisse d’outils.', effect: { inputs: { iron: -0.15 } }, effort: 1500, months: 9, requires: ['dies'] },
  moulds:      { type: 'brickworks', tree: 'MIN-06', stage: 2, name: 'Moules multiples', description: 'Des moules à plusieurs briques et une aire de séchage couverte : plus de briques moulées par ouvrier.', effect: { output: 0.2 }, effort: 1200, months: 6 },
  // ---------- Lot R7, partie 2 : les stades de l'archive qui ont un effet et un bâtiment dans le jeu ----------
  // L'effet est l'écart avec le stade d'avant (l'archive cumule les valeurs d'un stade à l'autre, la base les additionne) ; l'effort est
  // celui de la première amélioration de l'arbre × le palier du stade dans l'archive (1 ; 1,5 ; 2 ; 2,5 ; 3 ; 4 ; 5 : son coût ÷ 150 × effectif),
  // la durée suit le même rapport. Un arbre sans amélioration d'avant le lot (PAL-01, PAL-03, MIN-02) part d'un effort de 1500 au palier 1.
  // Non repris, faute de mécanisme dans la base : l'usure des outils de « Outils en fonte » (−10 %).
  palmHarvest:   { type: 'palm', tree: 'PAL-01', stage: 2, name: 'Techniques de récolte', description: 'Des perches à crochet et une cueillette réglée sur la maturité des régimes : on coupe plus de régimes mûrs dans la journée et moins tombent perdus.', effect: { output: 0.02 }, effort: 1500, months: 6 },
  palmCare:      { type: 'palm', tree: 'PAL-01', stage: 3, name: 'Entretien des palmeraies', description: 'Les palmiers sont dégagés des lianes et des broussailles, les vieux supports élagués : les régimes sont plus nombreux et plus faciles à atteindre.', effect: { output: 0.02 }, effort: 2250, months: 9 },
  palmSelect:    { type: 'palm', tree: 'PAL-01', stage: 4, name: 'Sélection des plants', description: 'On garde les graines des meilleurs palmiers, ceux qui donnent le plus de régimes et de pulpe : les plants nouveaux valent mieux que les anciens.', effect: { output: 0.03 }, effort: 3000, months: 12 },
  palmNursery:   { type: 'palm', tree: 'PAL-01', stage: 5, name: 'Pépinières', description: 'Des pépinières font lever et grandir les jeunes plants avant de les repiquer : les remplacements sont plus sûrs et les vides se comblent.', effect: { output: 0.01 }, effort: 3000, months: 12 },
  palmPlantation: { type: 'palm', tree: 'PAL-01', stage: 6, name: 'Plantations organisées', description: 'Les palmiers sont plantés en lignes, à bonne distance, par blocs : la cueillette suit des allées au lieu d’errer dans le fourré.', effect: { output: 0.03 }, effort: 4500, months: 18 },
  palmAgronomy:  { type: 'palm', tree: 'PAL-01', stage: 7, name: 'Gestion agronomique', description: 'Calendrier d’entretien, suivi de chaque parcelle, remplacement des arbres qui déclinent : le rendement par ouvrier se tient d’une année à l’autre.', effect: { output: 0.02 }, effort: 4500, months: 18 },
  palmMech:      { type: 'palm', tree: 'PAL-01', stage: 8, name: 'Exploitation mécanisée', description: 'Des voies légères et des chariots évacuent les régimes des parcelles, des outils de coupe plus lourds attaquent les hauts stipes : il faut un cinquième d’hommes de moins pour la même cueillette.', effect: { labor: 1.25 }, effort: 6000, months: 24 },
  palmIntensive: { type: 'palm', tree: 'PAL-01', stage: 9, name: 'Gestion intensive', description: 'Densité, engrais et calendrier serrés, parcelles suivies une à une : on tire le plus possible de chaque palmier.', effect: { output: 0.02 }, effort: 6000, months: 24 },
  palmAgro:      { type: 'palm', tree: 'PAL-01', stage: 10, name: 'Agro-industrie de plantation', description: 'La plantation tourne comme une entreprise : équipes spécialisées, transport interne, remplacement planifié ; un ouvrier y cueille un tiers de plus.', effect: { labor: 1.33 }, effort: 7500, months: 30 },
  millPrep:      { type: 'oilMill', tree: 'PAL-02', stage: 3, name: 'Préparation des fruits', description: 'Les régimes sont étuvés et égrappés avant le pressage : les fruits rendent mieux, il en faut moins pour la même huile.', effect: { inputs: { palmFruit: -0.06 } }, effort: 3750, months: 18 },
  millPress:     { type: 'oilMill', tree: 'PAL-02', stage: 4, name: 'Pressage mécanisé', description: 'Une presse robuste, mue par un manège ou une roue, remplace la force des bras : bien plus d’huile par ouvrier et moins de fruits perdus dans les tourteaux.', effect: { output: 0.4, inputs: { palmFruit: -0.09 } }, effort: 5000, months: 24 },
  millResidues:  { type: 'oilMill', tree: 'PAL-02', stage: 7, name: 'Valorisation des résidus', description: 'Les fibres et les coques des fruits pressés servent de combustible à la chaudière : l’huilerie brûle bien moins de bois brut.', effect: { inputs: { rawWood: -0.6 } }, effort: 5000, months: 24 },
  millIntegrated: { type: 'oilMill', tree: 'PAL-02', stage: 9, name: 'Huilerie intégrée', description: 'Étuvage, pressage, clarification et chaudière forment une seule chaîne : plus d’huile par ouvrier, moins de fruits et de bois pour une tonne.', effect: { output: 0.4, inputs: { palmFruit: -0.07, rawWood: -0.1 } }, effort: 10000, months: 48 },
  millComplex:   { type: 'oilMill', tree: 'PAL-02', stage: 10, name: 'Complexe agro-industriel', description: 'Plantation, huilerie et chaudière travaillent en un seul ensemble, avec leurs ateliers d’entretien : le rendement par ouvrier double presque par rapport au pressage de départ.', effect: { output: 0.2, inputs: { palmFruit: -0.03, rawWood: -0.05 } }, effort: 12500, months: 60 },
  soapCraft:     { type: 'soapworks', tree: 'PAL-03', stage: 3, name: 'Maîtrise de la saponification', description: 'Le savonnier connaît la lessive de cendres, la cuisson et le relargage : moins de ratés, moins d’huile perdue.', effect: { output: 0.2, inputs: { palmOil: -0.08 } }, effort: 2250, months: 9 },
  soapFormula:   { type: 'soapworks', tree: 'PAL-03', stage: 4, name: 'Formulation', description: 'Des recettes écrites, des proportions mesurées d’huile et d’alcali : un savon régulier avec moins d’huile.', effect: { output: 0.15, inputs: { palmOil: -0.07 } }, effort: 3000, months: 12 },
  soapKettles:   { type: 'soapworks', tree: 'PAL-03', stage: 5, name: 'Équipements de cuisson', description: 'De grandes chaudières maçonnées, des foyers mieux conduits : la cuisson va plus vite et brûle bien moins de bois et de charbon.', effect: { output: 0.15, inputs: { rawWood: -0.3, charcoal: -0.3 } }, effort: 3750, months: 15 },
  soapSemi:      { type: 'soapworks', tree: 'PAL-03', stage: 6, name: 'Savonnerie semi-mécanisée', description: 'Des cuves, des mouleurs et des trancheuses à bras ou à manège : les tâches répétitives se font à la chaîne.', effect: { output: 0.5 }, effort: 4500, months: 18 },
  soapMech:      { type: 'soapworks', tree: 'PAL-03', stage: 8, name: 'Production mécanisée', description: 'Malaxeurs et presses entraînés par une machine : un ouvrier fait le travail de plusieurs et l’huile est mieux employée.', effect: { output: 0.6, inputs: { palmOil: -0.05 } }, effort: 6000, months: 24 },
  soapSupply:    { type: 'soapworks', tree: 'PAL-03', stage: 9, name: 'Intégration des approvisionnements', description: 'Huile, alcali et combustible arrivent selon un calendrier réglé sur la fabrication : moins de pertes et de chauffe à vide.', effect: { inputs: { rawWood: -0.1, charcoal: -0.1 } }, effort: 6000, months: 24 },
  soapIndustry:  { type: 'soapworks', tree: 'PAL-03', stage: 10, name: 'Savonnerie industrielle', description: 'Une chaîne continue de la cuisson au conditionnement : le rendement par ouvrier atteint plus de trois fois celui de l’atelier artisanal.', effect: { output: 0.6, inputs: { palmOil: -0.05 } }, effort: 7500, months: 30 },
  fishCrews:     { type: 'fishery', tree: 'PEC-01', stage: 3, name: 'Organisation des équipages', description: 'Des équipages constants, un patron par pirogue, des sorties réglées sur les marées : moins de temps perdu au large.', effect: { output: 0.1 }, effort: 1800, months: 9 },
  fishPro:       { type: 'fishery', tree: 'PEC-01', stage: 5, name: 'Capture professionnelle optimisée', description: 'Les pêcheurs ne vont plus au hasard : les lieux de pêche, les saisons et les engins sont choisis d’après les prises passées.', effect: { output: 0.15 }, effort: 3600, months: 18 },
  mineWorks:     { type: 'ironMine', tree: 'MIN-02', stage: 2, name: 'Organisation des chantiers miniers', description: 'Le front de taille est tracé, les galeries étayées, le minerai trié sur place : moins d’hommes perdus à déblayer et à porter.', effect: { output: 0.2 }, effort: 1500, months: 6 },
  bloomIron:     { type: 'bloomery', tree: 'MIN-04', stage: 2, name: 'Maîtrise de la fonte et du fer en barre', description: 'Le maître fondeur règle la charge, le vent et le moment de tirer la loupe : on tire plus de fer avec moins de minerai et de charbon.', effect: { output: 0.2, inputs: { ironOre: -0.08, charcoal: -0.17 } }, effort: 2500, months: 12 },
  forgeCast:     { type: 'toolworks', tree: 'OUT-01', stage: 2, name: 'Outils en fonte', description: 'Les pièces simples (socs, pioches, marmites) sont coulées en fonte au lieu d’être forgées une à une : plus d’outils par jour, moins de fer à la pièce.', effect: { output: 0.15, inputs: { iron: -0.07 } }, effort: 1500, months: 9 },
  continuousKiln: { type: 'brickworks', tree: 'MIN-06', stage: 2, name: 'Four à feu continu', description: 'Un four où le feu avance de chambre en chambre sans s’éteindre : la cuisson demande bien moins de bois.', effect: { inputs: { rawWood: -0.3 } }, effort: 3000, months: 12, requires: ['moulds'] },
};
// ---------- Lot BV4-6 : les arbres complets des 16 bâtiments (docs/ARBRES_RECHERCHE.md, validé par l'auteur le 30 novembre) ----------
// Effort et durée : la base de l'arbre × le facteur du palier (palier 2 : ×1, 3 : ×1,5 … 10 : ×5), avant le ×4 et le ×2 ci-dessous.
// La base d'un arbre qui existait est celle de sa première amélioration ; un arbre neuf (troupeau, lait, viande, argile) part de 1 500 et 12 mois.
// Effets : output (production par ouvrier), inputs (intrant par unité) ; labor : main-d'œuvre, les postes du site ÷ F et la production par
// ouvrier × F ; density, growth, feed, milk : élevage (têtes par hectare, croît, vivres par tête, lait par tête) ; meatHead : viande par tête
// (abattoir) ; forestT : bois par hectare ; rotation : années de rotation de la forêt. Tous suivent la pratique comme output et inputs.
const TREE_BASE = {
  'CUL-01': [2000, 12], 'ELE-01': [1500, 12], 'ELE-02': [1500, 12], 'ELE-03': [1500, 12], 'PEC-01': [1200, 6],
  'BOI-01': [1200, 4.8], 'BOI-02': [1500, 6], 'BOI-03': [1500, 9], 'BOI-04': [1500, 9],
  'CAR-01': [2500, 9], 'CAR-02': [1500, 12], 'MIN-06': [1200, 6], 'CHA-01': [1200, 6], 'CIM-01': [1800, 9], 'MIN-02': [1500, 6], 'MIN-04': [2500, 12], 'OUT-01': [1500, 9],
  'PAL-02': [2500, 12], 'PAL-03': [1500, 6], 'ELE-04': [1500, 9], 'SEL-01': [1200, 6], 'PEC-02': [1200, 6], 'COT-01': [1500, 9], 'TIS-01': [1800, 9], 'COU-01': [1200, 6], 'COU-02': [1200, 6], 'TAN-01': [1200, 6], 'POT-01': [1000, 6], 'MEU-01': [1500, 9], 'APP-01': [1800, 9], 'MIN-05': [1500, 6],
};
const addTech = (id, type, tree, stage, name, description, effect) => {
  const [e, m] = TREE_BASE[tree], f = 1 + (stage - 2) * 0.5;
  TECHS[id] = { type, tree, stage, name, description, effect, effort: e * f, months: m * f };
};
// Cultures vivrières
addTech('farmTools', 'farm', 'CUL-01', 5, 'Outils attelés : herse, semoir, sarcleuse', 'Herse, semoir et sarcleuse tirés par les bœufs : un ouvrier tient presque deux fois plus de champs, la ferme a besoin de bien moins de bras.', { labor: 1.86 });
addTech('manure', 'farm', 'CUL-01', 6, 'Fumure : fumier des ranchs, compost', 'Le fumier des ranchs et le compost des déchets de la ferme sont épandus sur les champs : la terre rend plus et s’épuise moins.', { output: 0.15 });
addTech('varieties', 'farm', 'CUL-01', 7, 'Sélection des variétés, champs d’essais', 'Des champs d’essais comparent les variétés ; on ne resème que les meilleures : des récoltes plus lourdes et plus sûres.', { output: 0.2 });
addTech('threshing', 'farm', 'CUL-01', 8, 'Battage et décorticage à manège', 'Un manège à bœufs bat les grains et les décortique : le travail de la saison creuse se fait avec moins de monde.', { labor: 1.4 });
addTech('smallHydraulics', 'farm', 'CUL-01', 9, 'Petite hydraulique : drainage, rigoles, bas-fonds', 'Des rigoles drainent les bas-fonds et amènent l’eau aux planches : les champs humides deviennent cultivables toute l’année.', { output: 0.15 });
addTech('farmBlocks', 'farm', 'CUL-01', 10, 'Exploitation en blocs : attelages en équipes, calendrier des travaux', 'Les champs sont découpés en grands blocs travaillés par des équipes d’attelages, selon un calendrier fixé : il faut encore 40 % de bras en moins.', { labor: 1.67 });
// Troupeau (ranch)
addTech('herdPasture', 'ranch', 'ELE-01', 2, 'Gestion des pâturages : feux réglés, mise en défens', 'Les feux de brousse sont réglés et des parcelles mises en défens : l’herbe repousse mieux et le pré nourrit plus de bêtes.', { density: 0.1 });
addTech('herdWater', 'ranch', 'ELE-01', 3, 'Points d’eau et parcours : puits, mares', 'Des puits et des mares jalonnent les parcours : les bêtes broutent plus loin du pré sans mourir de soif.', { density: 0.1 });
addTech('herdCare', 'ranch', 'ELE-01', 4, 'Soins de base : détiquage, isolement des malades', 'Les bêtes sont détiquées, les malades isolés : moins de veaux perdus, un troupeau qui grossit plus vite.', { growth: 0.1 });
addTech('herdRotation', 'ranch', 'ELE-01', 5, 'Pâturage tournant : parcs et clôtures', 'Le pré est divisé en parcs clôturés où le troupeau passe tour à tour : l’herbe a le temps de repousser.', { density: 0.15 });
addTech('herdBreeding', 'ranch', 'ELE-01', 6, 'Choix des reproducteurs', 'Seuls les meilleurs taureaux et les meilleures vaches font souche : les veaux sont plus nombreux et plus robustes.', { growth: 0.1 });
addTech('herdVaccine', 'ranch', 'ELE-01', 7, 'Vaccination : peste bovine, péripneumonie', 'On inocule le troupeau contre la peste bovine et la péripneumonie : les épizooties ne vident plus le pré.', { growth: 0.15 });
addTech('herdReserves', 'ranch', 'ELE-01', 8, 'Réserves de saison sèche : foin, fourrage', 'Du foin et du fourrage sont mis en réserve pour la saison sèche : les bêtes mangent moins de vivres achetés.', { feed: -0.2 });
addTech('herdLots', 'ranch', 'ELE-01', 9, 'Conduite du troupeau : lots par âge, sevrage, réforme', 'Le troupeau est conduit par lots d’âge, les veaux sevrés à date fixe et les vieilles bêtes réformées : le croît se tient.', { growth: 0.1 });
addTech('herdRanching', 'ranch', 'ELE-01', 10, 'Élevage extensif organisé', 'Parcs, points d’eau et lots forment un seul système d’élevage extensif : le pré porte bien plus de têtes qu’en pâturage libre.', { density: 0.15 });
// Lait (ranch)
addTech('milkRoutine', 'ranch', 'ELE-02', 2, 'Traite réglée : heures fixes, deux traites', 'La traite se fait à heures fixes, deux fois par jour : les vaches donnent plus et plus régulièrement.', { milk: 0.1 });
addTech('milkShelters', 'ranch', 'ELE-02', 3, 'Abris et parcs de nuit', 'Des abris et des parcs de nuit protègent les laitières de la pluie et des fauves : elles maigrissent moins.', { milk: 0.05 });
addTech('milkClean', 'ranch', 'ELE-02', 4, 'Propreté de la traite : récipients, filtrage', 'Récipients lavés et lait filtré : moins de lait tourné, donc plus de lait vendu par tête.', { milk: 0.05 });
addTech('milkSupplements', 'ranch', 'ELE-02', 5, 'Compléments de saison sèche', 'Des compléments (tourteaux, sel, vivres) en saison sèche soutiennent la lactation, mais chaque bête consomme plus.', { milk: 0.15, feed: 0.1 });
addTech('milkSelect', 'ranch', 'ELE-02', 6, 'Choix des laitières', 'On garde pour la reproduction les meilleures laitières, repérées au pot : le troupeau donne plus de lait.', { milk: 0.15 });
addTech('milkRations', 'ranch', 'ELE-02', 7, 'Rations réglées', 'Les rations sont pesées selon la production de chaque vache : plus de lait pour moins de vivres gaspillés.', { milk: 0.1, feed: -0.1 });
addTech('milkDairy', 'ranch', 'ELE-02', 8, 'Laiterie de ferme : bidons, refroidissement à l’eau', 'Une laiterie de ferme avec bidons plongés dans l’eau fraîche : le lait se garde jusqu’à la vente.', { milk: 0.05 });
addTech('milkCross', 'ranch', 'ELE-02', 9, 'Croisements laitiers : taureaux importés', 'Des taureaux de races laitières importés croisent les bêtes du pays : les génisses donnent bien plus de lait.', { milk: 0.15 });
addTech('milkHerd', 'ranch', 'ELE-02', 10, 'Troupeau laitier conduit', 'Le troupeau est conduit pour le lait : lots, rations, traite et reproduction suivent un même plan.', { milk: 0.1 });
// Viande (abattoir)
addTech('meatYard', 'slaughterhouse', 'ELE-03', 2, 'Aire d’abattage pavée et lavée', 'Une aire pavée qu’on lave à grande eau : on travaille plus vite et la viande se gâte moins.', { output: 0.1 });
addTech('meatKnives', 'slaughterhouse', 'ELE-03', 3, 'Couteaux, crochets, saignée réglée', 'Des couteaux et des crochets de fer, une saignée réglée : chaque équipe abat et découpe plus de bêtes.', { output: 0.15 });
addTech('meatHoists', 'slaughterhouse', 'ELE-03', 4, 'Palans et rails de découpe', 'Des palans hissent les carcasses sur des rails de découpe : plus personne ne les porte à bras.', { output: 0.15 });
addTech('meatOffal', 'slaughterhouse', 'ELE-03', 5, 'Abats récupérés', 'Foies, rognons, langues et os sont récupérés au lieu d’être jetés : chaque tête donne plus de viande vendable.', { meatHead: 0.1 });
addTech('meatPen', 'slaughterhouse', 'ELE-03', 6, 'Parc d’attente nourri : bêtes reposées', 'Les bêtes attendent dans un parc, nourries et reposées, avant l’abattage : elles rendent plus de viande.', { meatHead: 0.1 });
addTech('meatInspect', 'slaughterhouse', 'ELE-03', 7, 'Inspection des viandes : moins de saisies', 'Un inspecteur écarte seulement les pièces vraiment malsaines : moins de carcasses saisies pour rien.', { meatHead: 0.05 });
addTech('meatLine', 'slaughterhouse', 'ELE-03', 8, 'Postes de travail en chaîne', 'Chaque ouvrier tient un poste fixe, la carcasse avance de poste en poste : l’équipe abat bien plus de bêtes.', { output: 0.2 });
addTech('meatSalt', 'slaughterhouse', 'ELE-03', 9, 'Salage des morceaux invendus : moins de pertes', 'Les morceaux qu’on ne vend pas tout de suite sont salés : presque plus rien ne se perd.', { meatHead: 0.05 });
addTech('meatOrganized', 'slaughterhouse', 'ELE-03', 10, 'Abattoir organisé : eau, hygiène, évacuation', 'Eau courante, caniveaux et évacuation des déchets : l’abattoir tourne sans arrêt ni souillure.', { output: 0.15 });
// Produits laitiers (laiterie) : arbre proposé le 23 décembre 2026, à comparer avec celui de l'auteur
addTech('dairyClean', 'dairyWorks', 'ELE-04', 2, 'Récipients ébouillantés, linges propres', 'Les récipients passent à l’eau bouillante et le lait se filtre sur des linges propres : il en tourne moins avant d’être travaillé.', { inputs: { milk: -0.05 } });
addTech('dairyCool', 'dairyWorks', 'ELE-04', 3, 'Cave fraîche et bassins d’eau', 'Une cave et des bassins d’eau gardent le lait au frais jusqu’au travail du matin : la crème monte mieux et rien ne se perd.', { inputs: { milk: -0.05 } });
addTech('dairyChurn', 'dairyWorks', 'ELE-04', 4, 'Baratte à manivelle', 'La baratte à manivelle remplace le bâton : deux ouvriers passent plus de lait dans la journée.', { output: 0.15 });
addTech('dairyMoulds', 'dairyWorks', 'ELE-04', 5, 'Postes réglés : trempe, moulage, égouttage', 'Chaque étape a sa table et son heure : on ne court plus d’un récipient à l’autre.', { output: 0.1 });
addTech('dairyRennet', 'dairyWorks', 'ELE-04', 6, 'Présure dosée', 'La présure est dosée selon le lait et la chaleur du jour : le caillé prend bien, il reste moins de matière dans le petit-lait.', { inputs: { milk: -0.05 } });
addTech('dairyPress', 'dairyWorks', 'ELE-04', 7, 'Presse à caillé', 'Une presse à vis chasse l’eau en quelques heures : le produit est plus ferme et le travail plus court.', { output: 0.15 });
addTech('dairyCellar', 'dairyWorks', 'ELE-04', 8, 'Cave d’affinage', 'Une cave à l’abri de la chaleur laisse vieillir les pièces : elles voyagent sans se gâter.', { inputs: { milk: -0.05 } });
addTech('dairySkim', 'dairyWorks', 'ELE-04', 9, 'Écrémeuse à bras', 'Une machine qui tourne sépare la crème en quelques minutes : il faut moins de lait par kilo et moins de bras.', { output: 0.15, inputs: { milk: -0.1 } });
addTech('dairyPlant', 'dairyWorks', 'ELE-04', 10, 'Laiterie organisée : collecte, pesée, analyse', 'Le lait est pesé et goûté à l’arrivée, travaillé dans l’ordre et payé selon sa qualité : la laiterie tourne sans arrêt.', { output: 0.15 });
// Sel (saline, 25 décembre 2026) : du chaudron aux marais salants ; 150 kg par ouvrier et par mois en 1860, environ 4 t au dernier palier (chaîne du sel de l'auteur)
addTech('saltPans', 'saltworks', 'SEL-01', 2, 'Marais salants : le soleil à la place du bois', 'L’eau de mer s’étale dans des bassins plats et sèche au soleil : un ouvrier fait bien plus de sel, et presque plus de bois ne brûle.', { output: 1, inputs: { rawWood: -0.95 } });
addTech('saltClay', 'saltworks', 'SEL-01', 3, 'Fonds d’argile battue', 'Le fond des bassins est tassé en argile : l’eau ne s’enfuit plus dans le sable et le sel sort propre.', { output: 0.3 });
addTech('saltBasins', 'saltworks', 'SEL-01', 4, 'Bassins en suite', 'L’eau passe de bassin en bassin, toujours plus salée, et ne dépose son sel que dans le dernier.', { output: 0.5 });
addTech('saltGates', 'saltworks', 'SEL-01', 5, 'Vannes et canaux de marée', 'Des vannes laissent entrer la marée haute et la retiennent : personne ne porte plus l’eau.', { output: 0.4 });
addTech('saltRakes', 'saltworks', 'SEL-01', 6, 'Râteaux et brouettes de saunier', 'De larges râteaux tirent le sel en tas, des brouettes le sortent du marais.', { output: 0.3 });
addTech('saltPumps', 'saltworks', 'SEL-01', 7, 'Pompes à vent', 'Le vent de mer fait monter l’eau dans les bassins hauts, jour et nuit.', { output: 0.5 });
addTech('saltSeason', 'saltworks', 'SEL-01', 8, 'Calendrier de la saison sèche', 'Remplissage, repos et récolte suivent la saison : le sel est rentré avant les pluies.', { output: 0.3 });
addTech('saltRails', 'saltworks', 'SEL-01', 9, 'Rails et wagonnets de marais', 'Des wagonnets roulent des bassins aux magasins : la récolte se rentre en quelques jours.', { output: 0.4 });
addTech('saltPlan', 'saltworks', 'SEL-01', 10, 'Saline organisée : lavage, tas couverts, pesée', 'Le sel est lavé, mis en tas couverts et pesé à la sortie : la saline tourne sans perte.', { output: 0.4 });
// Conservation du poisson (saloir-fumoir) : une technique par palier, idée de l'auteur (16 décembre) ; 60 kg par ouvrier et par mois en 1860, environ 400 au dernier palier
addTech('cureRacks', 'curing', 'PEC-02', 2, 'Séchage sur claies', 'Le poisson sèche au vent sur des claies, à l’abri du sable et des bêtes.', { output: 0.25 });
addTech('cureSalt', 'curing', 'PEC-02', 3, 'Salaison en cuves', 'Le poisson est rangé en cuves, couche par couche, avec sa mesure de sel : il se garde des mois.', { output: 0.25 });
addTech('cureSmoke', 'curing', 'PEC-02', 4, 'Fumoirs fermés', 'Des fumoirs fermés gardent la fumée et la chaleur : le poisson est prêt plus vite, avec moins de bois.', { output: 0.3, inputs: { rawWood: -0.3 } });
addTech('cureCut', 'curing', 'PEC-02', 5, 'Couteaux et tables de découpe', 'Des tables, de l’eau et de bons couteaux : une équipe ouvre et vide deux fois plus de poissons.', { output: 0.25 });
addTech('cureSort', 'curing', 'PEC-02', 6, 'Tri à l’arrivée des pirogues', 'Le poisson est trié sur la plage : ce qui est abîmé ne prend plus de sel ni de place.', { output: 0.2, inputs: { fish: -0.05 } });
addTech('cureVinegar', 'curing', 'PEC-02', 7, 'Conserve au vinaigre', 'Les petits poissons se gardent en jarres, dans le vinaigre et les épices.', { output: 0.2 });
addTech('cureKilns', 'curing', 'PEC-02', 8, 'Fours à clayettes', 'Des fours à clayettes fument de grandes quantités d’un coup, à feu réglé.', { output: 0.3, inputs: { rawWood: -0.2 } });
addTech('cureOil', 'curing', 'PEC-02', 9, 'Conserve à l’huile', 'Le poisson cuit se garde sous l’huile, en pots fermés : il voyage loin.', { output: 0.2 });
addTech('curePlant', 'curing', 'PEC-02', 10, 'Saloir organisé : équipes, pesée, magasins', 'Chaque équipe a son poste, le poisson est pesé à l’entrée et à la sortie : le saloir suit les pirogues sans attendre.', { output: 0.2 });
// Coton, tissu, habits, cuir, poterie, meubles, appareils (25 décembre 2026) : les gains cumulés rendent le palier 10 des chaînes de l'auteur (fibre ×67, cotonnade ×12, tenues ×2,25, meubles ×6, appareils ×15)
for (const [tree, type, L] of [
  ['COT-01', 'cottonField', [['cotSeed', 'Graines triées', 'On ne sème que les graines des plus beaux pieds.', 0.7], ['cotGin', 'Égreneuse à rouleaux', 'Deux rouleaux arrachent la fibre des graines : l’égrenage ne prend plus la moitié du travail.', 0.7], ['cotRows', 'Semis en lignes et sarclage', 'Le coton pousse en lignes et se sarcle à la houe, sans abîmer les pieds.', 0.6], ['cotManure', 'Fumure des champs', 'Le fumier et les tourteaux nourrissent la terre, que le coton fatigue.', 0.63], ['cotOx', 'Butteuse attelée', 'Les bœufs préparent et buttent les lignes : un homme tient bien plus de terre.', 0.55], ['cotPress', 'Égreneuse à scies et presse à balles', 'La fibre sort propre et part en balles serrées.', 0.57], ['cotVar', 'Variétés à longue fibre', 'Des champs d’essais choisissent les cotons qui donnent plus, et une fibre plus longue.', 0.5], ['cotPest', 'Lutte contre les chenilles', 'Ramassage, feux du soir et rotation des champs : la récolte ne se perd plus en une semaine.', 0.55], ['cotEstate', 'Plantation organisée', 'Semis, sarclage et cueillette suivent un calendrier, avec des équipes et une pesée.', 0.55]]],
  ['TIS-01', 'weaving', [['weavWarp', 'Fil trié et ourdi', 'Le fil est trié et la chaîne préparée d’avance : moins de casse, moins de coton perdu.', 0.05, { cotton: -0.05 }], ['weavWheel', 'Rouet', 'Le rouet remplace le fuseau : les tisserands attendent moins le fil.', 0.05], ['weavFly', 'Navette volante', 'La navette passe toute seule d’un bord à l’autre : un tisserand fait une étoffe large.', 0.25], ['weavShed', 'Atelier de métiers larges', 'Les métiers sont réunis sous un même toit, bien éclairé.', 0.25], ['weavJenny', 'Filature à broches', 'Un manège fait tourner des dizaines de fuseaux à la fois.', 1.1], ['weavMill', 'Filature et métiers à vapeur', 'La vapeur file et tisse : un ouvrier surveille plusieurs métiers.', 1.15], ['weavCard', 'Cardes mécaniques', 'La fibre est démêlée à la machine : le fil est plus régulier.', 0.15], ['weavBleach', 'Blanchiment et apprêt', 'La cotonnade est lavée, blanchie et apprêtée en série.', 0.15], ['weavMillPlan', 'Tissage organisé', 'Chaque salle a sa tâche, de la balle au rouleau.', 0.15]]],
  ['COU-01', 'tailor', [['cutLay', 'Coupe à plusieurs épaisseurs', 'On coupe dix tenues d’un coup, en perdant moins de tissu.', 0.02, { cloth: -0.04 }], ['cutPattern', 'Patrons en carton', 'Les mêmes patrons servent partout : trois tailles, plus d’essayage.', 0.03], ['cutBench', 'Tables et fers à repasser', 'De grandes tables et des fers chauds : la couture est plus vite finie.', 0.05], ['cutTeams', 'Travail à la pièce', 'L’une coud les manches, l’autre les ourlets : chacune va vite dans son geste.', 0.07], ['cutShop', 'Atelier clair', 'De hautes fenêtres : on coud plus longtemps, avec moins d’erreurs.', 0.1], ['cutSew', 'Machines à coudre', 'La machine à pédale pique dix fois plus vite que la main.', 0.11], ['cutBand', 'Coupe mécanique', 'Une lame à ruban coupe des piles entières d’étoffe.', 0.17], ['cutSizes', 'Tailles et commandes en série', 'Les commandes sont groupées par taille et par tissu.', 0.17], ['cutPlan', 'Confection organisée', 'De la coupe au ballot, la tenue avance sans attendre.', 0.17]]],
  ['COU-02', 'fineTailor', [['fineDraw', 'Carnet de modèles', 'Les modèles sont dessinés et gardés.', 0.02], ['fineTools', 'Aiguilles et cadres à broder', 'Des cadres tendent l’étoffe : la broderie est plus nette.', 0.02], ['fineDye', 'Teintures choisies', 'Indigo, cola et écorces : les couleurs tiennent au lavage.', 0.03], ['fineLeather', 'Cuir assoupli', 'Ceintures et sandales se coupent sans perte.', 0.02, { leather: -0.1 }], ['fineSchool', 'Apprentissage long', 'Une brodeuse se forme trois ans auprès d’une maîtresse.', 0.03], ['fineSew', 'Machine à broder', 'La machine fait les bordures, la main garde les motifs.', 0.03], ['fineSeason', 'Collections de saison', 'On coud d’avance pour les fêtes et les mariages.', 0.02], ['fineHouse', 'Première d’atelier', 'Une première répartit le travail et vérifie chaque pièce.', 0.02], ['fineName', 'Maison de renom', 'Les commandes viennent de loin, l’atelier ne chôme plus.', 0.03]]],
  ['TAN-01', 'tannery', [['tanSort', 'Tri des peaux', 'Les peaux sont triées et salées dès l’abattoir : on en perd moins.', 0.15, { hides: -0.05 }], ['tanKnives', 'Couteaux à écharner', 'De bons couteaux enlèvent la chair en un passage.', 0.2], ['tanPits', 'Fosses maçonnées', 'Les bains d’écorce ne fuient plus et servent plusieurs fois.', 0.2], ['tanLime', 'Bain de chaux', 'La chaux fait tomber les poils en quelques jours.', 0.25], ['tanDry', 'Séchoirs couverts', 'Le cuir sèche à l’ombre, sans se fendre.', 0.15], ['tanDrum', 'Foulon à manège', 'Le cuir est battu et assoupli dans un tambour tournant.', 0.25], ['tanSplit', 'Refendeuse', 'Une peau épaisse se fend en deux cuirs.', 0.2, { hides: -0.1 }], ['tanExtract', 'Extraits d’écorce', 'Un extrait concentré tanne en semaines, plus en mois.', 0.25], ['tanPlan', 'Tannerie organisée', 'Les bains se suivent, chacun à son jour.', 0.15]]],
  ['POT-01', 'pottery', [['potClay', 'Argile lavée', 'L’argile est lavée et reposée : moins de pots fendus.', 0.15, { clay: -0.05 }], ['potWheel', 'Tour de potier', 'Le tour remplace le colombin.', 0.35], ['potKiln', 'Four fermé', 'Un four à voûte cuit mieux, avec moins de bois.', 0.2, { rawWood: -0.3 }], ['potGlaze', 'Vernis', 'Les jarres ne suent plus, elles gardent l’huile et l’eau.', 0.15], ['potDry', 'Séchoir couvert', 'On travaille aussi pendant les pluies.', 0.2], ['potMill', 'Malaxeur d’argile', 'Un manège pétrit la terre.', 0.25], ['potPress', 'Moulage à la presse', 'Assiettes et bols sortent d’un moule, tous pareils.', 0.3], ['potPack', 'Emballage à la paille', 'Moins de casse sur la route.', 0.1], ['potPlan', 'Poterie organisée', 'Terre, tour, séchage, four : chaque équipe a sa tâche.', 0.15]]],
  ['MEU-01', 'furnitureWorks', [['furnDry', 'Bois séché', 'Les planches sèchent des mois : le meuble ne se tord plus.', 0.15, { sawnWood: -0.08 }], ['furnTools', 'Rabots et gabarits', 'Des gabarits donnent les mêmes pièces à chaque fois.', 0.25, { sawnWood: -0.08 }], ['furnJoint', 'Assemblages simples', 'Tenons et chevilles, toujours aux mêmes endroits.', 0.2], ['furnLathe', 'Tour à pédale', 'Les pieds et les barreaux se tournent.', 0.25, { sawnWood: -0.08 }], ['furnShop', 'Grand atelier', 'Le bois entre d’un côté, le meuble sort de l’autre.', 0.2], ['furnSaw', 'Scie circulaire', 'Les planches se débitent en minutes.', 0.3, { sawnWood: -0.08 }], ['furnSet', 'Modèles de série', 'Trois lits, deux coffres, une table : les pièces sont communes.', 0.2, { sawnWood: -0.08 }], ['furnSteam', 'Machines à vapeur', 'Une vapeur fait tourner scies, raboteuses et tours.', 0.3], ['furnPlan', 'Meubles en pièces', 'Le meuble voyage démonté.', 0.15, { sawnWood: -0.12 }]]],
  ['APP-01', 'applianceWorks', [['appSheet', 'Tôle battue régulière', 'Une tôle d’épaisseur égale : moins de fer par marmite.', 0.25, { iron: -0.1 }], ['appCast', 'Fonte moulée', 'Marmites et poêles se coulent au lieu de se battre.', 0.5, { iron: -0.1 }], ['appDies', 'Matrices', 'Les pièces courantes se frappent dans une matrice.', 0.3], ['appShop', 'Atelier d’assemblage', 'Les pièces se montent sur de longs établis.', 0.3], ['appPress', 'Presse à emboutir', 'La tôle prend sa forme d’un coup.', 0.5, { iron: -0.12 }], ['appParts', 'Pièces interchangeables', 'Une lampe cassée se répare avec une pièce neuve.', 0.3], ['appSteam', 'Atelier à vapeur', 'La vapeur entraîne presses, tours et meules.', 0.5], ['appEnamel', 'Émail', 'L’émail protège du feu et de la rouille : le métal peut être plus mince.', 0.2, { iron: -0.15 }], ['appPlan', 'Montage à la chaîne', 'L’appareil avance d’un poste à l’autre.', 0.4, { iron: -0.12 }]]],
  // Chaux et ciment (26 décembre 2026) : le palier 6 de la chaux ouvre la cimenterie
  ['CHA-01', 'limeKiln', [['limeSort', 'Pierre cassée au même calibre', 'Des morceaux de même taille cuisent à cœur en même temps : moins de pierre crue dans la fournée.', 0.15, { limestone: -0.05 }], ['limeDraw', 'Four à tirage continu', 'On charge par le haut, on tire la chaux par le bas : le four ne s’éteint plus.', 0.2, { rawWood: -0.3 }], ['limePits', 'Chaux éteinte en fosse', 'La chaux est éteinte à l’eau avant la vente : elle se garde et ne brûle plus les maçons.', 0.1], ['limeWater', 'Chaux hydraulique', 'Une pierre mêlée d’argile donne une chaux qui prend même sous l’eau.', 0.15], ['limeCement', 'Essais de ciment', 'Calcaire et argile cuits ensemble, puis broyés : le pays sait faire du ciment, une cimenterie peut ouvrir.', 0.05], ['limeLift', 'Monte-charge à bras', 'La pierre et le bois montent au gueulard sans passer par les épaules.', 0.2], ['limeBattery', 'Fours en batterie', 'Quatre fours, une seule équipe : l’un se charge pendant que l’autre refroidit.', 0.2], ['limeSacks', 'Mise en sacs à l’abri', 'La chaux part en sacs, au sec : rien ne se perd sous la pluie.', 0.1], ['limePlan', 'Chaufour organisé', 'Carrière, bois, cuisson et sacs suivent le même calendrier.', 0.15]]],
  ['CIM-01', 'cementWorks', [['cemDose', 'Mélange pesé', 'Calcaire et argile sont pesés avant la cuisson : moins de fournées ratées.', 0.1, { limestone: -0.05 }], ['cemMill', 'Broyeur à manège', 'Un manège écrase la roche cuite, à la place des pilons.', 0.25], ['cemKiln', 'Four plus haut', 'La chaleur de la cuisson sèche déjà la charge suivante.', 0.1, { rawWood: -0.2 }], ['cemTest', 'Essais de prise', 'Chaque lot est essayé avant de partir : les maçons lui font confiance.', 0.1], ['cemPaste', 'Pâte broyée à l’eau', 'La matière est broyée en pâte avant la cuisson : le ciment est plus régulier.', 0.15], ['cemRooms', 'Four à chambres', 'Le feu passe d’une chambre à l’autre sans s’éteindre.', 0.15, { rawWood: -0.2 }], ['cemSteam', 'Broyeur à vapeur', 'La vapeur broie jour et nuit, plus fin que le manège.', 0.5], ['cemSacks', 'Silos et sacs', 'Le ciment attend au sec et part en sacs d’un poids égal.', 0.1], ['cemPlan', 'Cimenterie organisée', 'Carrière, four, broyage et magasins se suivent sans attendre.', 0.2]]],
]) L.forEach(([id, name, text, output, inputs], i) => addTech(id, type, tree, i + 2, name, text, inputs ? { output, inputs } : { output }));
// Pêche côtière
addTech('beachSeine', 'fishery', 'PEC-01', 6, 'Sennes de plage : filets tirés du rivage', 'De grandes sennes sont tirées du rivage par des équipes entières : on prend les bancs qui longent la plage.', { output: 0.15 });
addTech('seaCanoes', 'fishery', 'PEC-01', 7, 'Grandes pirogues de mer : bordées, plus de rameurs', 'Des pirogues à bordées et à nombreux rameurs franchissent la barre : on pêche plus loin et on rapporte plus.', { output: 0.15 });
addTech('freshFish', 'fishery', 'PEC-01', 8, 'Poisson gardé frais : paniers, ombre, sel au débarquement', 'Paniers à l’ombre et sel au débarquement : moins de poisson perdu avant la vente.', { output: 0.1 });
addTech('fishCalendar', 'fishery', 'PEC-01', 9, 'Calendrier des pêches : saisons, zones, repos des fonds', 'On pêche chaque zone à sa saison et on laisse les fonds se reposer : les prises par sortie remontent.', { output: 0.1 });
addTech('fishFleet', 'fishery', 'PEC-01', 10, 'Flottille côtière organisée : patrons, entretien des pirogues', 'Des patrons dirigent la flottille, des charpentiers entretiennent les pirogues : moins de sorties perdues.', { output: 0.1 });
// Sylviculture (forêt : bois par hectare, rotation)
addTech('forestCare', 'logging', 'BOI-01', 2, 'Entretien des peuplements : dégagements, éclaircies', 'On dégage les jeunes arbres des lianes et on éclaircit les peuplements : le bois à l’hectare augmente.', { forestT: 0.05 });
addTech('seedTrees', 'logging', 'BOI-01', 3, 'Choix des semenciers : arbres porte-graines gardés', 'Les plus beaux arbres sont gardés comme porte-graines : les repousses valent mieux que l’ancienne forêt.', { forestT: 0.05 });
addTech('forestNursery', 'logging', 'BOI-01', 4, 'Pépinières forestières', 'Des pépinières élèvent les jeunes plants avant de les repiquer en forêt : les vides se comblent.', { forestT: 0.05 });
addTech('forestInventory', 'logging', 'BOI-01', 6, 'Inventaire forestier : arbres utiles comptés par parcelle', 'Chaque parcelle est comptée : on sait où couper les arbres utiles et où laisser grandir.', { forestT: 0.1 });
addTech('fastTrees', 'logging', 'BOI-01', 7, 'Essences à croissance rapide : teck, fromager', 'Le teck et le fromager, qui poussent vite, sont plantés en parcelles : la forêt se renouvelle en 25 ans au lieu de 30.', { rotation: 25 });
addTech('fireBreaks', 'logging', 'BOI-01', 8, 'Pare-feux, lutte contre les feux de brousse', 'Des pare-feux et des brûlis précoces protègent la forêt des feux de brousse : moins de bois perdu chaque saison sèche.', { forestT: 0.1 });
addTech('lineRegen', 'logging', 'BOI-01', 9, 'Régénération en lignes : plants repiqués', 'Les plants sont repiqués en lignes, bien espacés : la rotation passe de 25 à 20 ans.', { rotation: 20 });
addTech('forestPlan', 'logging', 'BOI-01', 10, 'Aménagement forestier : plan de coupe par parcelle', 'Un plan de coupe fixe chaque année les parcelles à couper et celles à laisser : la forêt rend plus, durablement.', { forestT: 0.1 });
// Exploitation forestière
addTech('skidTracks', 'logging', 'BOI-02', 5, 'Pistes de débardage, coupes par parcelle', 'Des pistes tracées à l’avance et des coupes par parcelle : les attelages ne perdent plus de temps à chercher leur chemin.', { output: 0.1 });
addTech('fellingTools', 'logging', 'BOI-02', 6, 'Outils d’abattage spécialisés : haches à double tranchant, tourne-billes', 'Haches à double tranchant et tourne-billes : l’abatteur taille et retourne le tronc sans l’aide de ses voisins.', { output: 0.1 });
addTech('logWinches', 'logging', 'BOI-02', 7, 'Treuils de débardage à bras et à bœufs', 'Des treuils à bras et à bœufs halent les grumes jusqu’à la piste : il faut moins d’hommes au débardage.', { labor: 1.5 });
addTech('timberSlides', 'logging', 'BOI-02', 8, 'Glissoirs et chemins de schlitte', 'Des glissoirs de bois laissent descendre les grumes à la pente : le débardage ne coûte presque plus d’efforts.', { output: 0.1 });
addTech('fellingCrews', 'logging', 'BOI-02', 9, 'Équipes spécialisées : abatteurs, débardeurs, tronçonneurs', 'Chaque équipe a ses abatteurs, ses débardeurs et ses tronçonneurs : personne ne change plus d’outil toute la journée.', { output: 0.1 });
addTech('lightRail', 'logging', 'BOI-02', 10, 'Voie légère de débardage : rails posés, wagonnets tirés par bœufs', 'Une voie légère et des wagonnets tirés par les bœufs évacuent le bois : la coupe se fait avec bien moins de monde.', { labor: 4 / 3 });
// Sciage
addTech('sawTrestles', 'sawpit', 'BOI-03', 4, 'Chevalets de sciage : grume levée au lieu de la fosse', 'La grume est hissée sur un chevalet au lieu d’être roulée dans la fosse : le scieur du dessus et celui du dessous travaillent mieux.', { output: 0.15 });
addTech('sawSharpening', 'sawpit', 'BOI-03', 5, 'Affûtage et avoyage réglés : un affûteur par atelier', 'Un affûteur règle les dents et la voie des scies : elles ne se coincent plus et coupent plus droit.', { output: 0.1 });
addTech('fixedSizes', 'sawpit', 'BOI-03', 6, 'Pièces aux mesures fixes : moins de reprises', 'Les planches se débitent à des mesures fixes : moins de pièces reprises ou mises au rebut.', { output: 0.05 });
addTech('logHandling', 'sawpit', 'BOI-03', 7, 'Manutention des grumes : rouleaux et leviers', 'Rouleaux et leviers déplacent les grumes sans y consacrer toute une équipe.', { output: 0.1 });
addTech('frameSaw', 'sawpit', 'BOI-03', 8, 'Scie de long à cadre', 'Une scie à cadre, tirée par deux hommes sur un chevalet : une coupe plus droite et plus rapide.', { output: 0.2 });
addTech('airDrying', 'sawpit', 'BOI-03', 9, 'Séchage à l’air sous abri : moins de planches refusées', 'Les planches sèchent à l’air sous un abri avant la vente : moins de planches gauchies ou refusées.', { output: 0.05 });
addTech('sawShop', 'sawpit', 'BOI-03', 10, 'Atelier de sciage organisé', 'Les postes de l’atelier (levage, sciage, affûtage, rangement) forment une suite réglée : l’équipe scie bien plus de planches.', { output: 0.15 });
// Charbon de bois (les deux premières améliorations viennent de l'ancien arbre de l'exploitation forestière)
addTech('driedWood', 'charcoal', 'BOI-04', 4, 'Bois choisi et séché à l’avance', 'Le bois est trié par grosseur et séché avant d’être mis en meule : il brûle moins de bois pour la même quantité de charbon.', { inputs: { rawWood: -0.1 } });
addTech('kilnControl', 'charcoal', 'BOI-04', 5, 'Conduite de la cuisson : évents, veille de nuit', 'Des évents réglés et une veille de nuit conduisent la cuisson : moins de meules ratées.', { output: 0.1 });
addTech('bigKilns', 'charcoal', 'BOI-04', 6, 'Fours plus grands, chargés par le haut', 'Des fours plus grands, chargés par le haut : une cuisson donne plus de charbon pour la même veille.', { output: 0.15 });
addTech('kilnBattery', 'charcoal', 'BOI-04', 7, 'Fours en batterie : un charbonnier, plusieurs fours', 'Plusieurs fours alignés, conduits par un seul charbonnier qui passe de l’un à l’autre.', { output: 0.15 });
addTech('charFines', 'charcoal', 'BOI-04', 8, 'Fines et poussiers récupérés', 'Les fines et les poussiers de charbon sont recueillis et agglomérés : moins de bois brûlé pour rien.', { inputs: { rawWood: -0.05 } });
addTech('metalKilns', 'charcoal', 'BOI-04', 9, 'Fours métalliques démontables', 'Des fours en tôle qu’on démonte et remonte en lisière de coupe : on ne porte plus le bois, on le carbonise sur place.', { output: 0.15 });
addTech('retorts', 'charcoal', 'BOI-04', 10, 'Cornues de carbonisation', 'Des cornues closes carbonisent le bois à l’abri de l’air : presque tout le bois devient du charbon.', { inputs: { rawWood: -0.15 } });
// Calcaire
addTech('quarryBenches', 'quarry', 'CAR-01', 4, 'Exploitation en gradins', 'Le front est taillé en gradins : on attaque plusieurs bancs à la fois sans se gêner.', { output: 0.15 });
addTech('steelBars', 'quarry', 'CAR-01', 5, 'Barres à mine et coins d’acier (achetés comme outils)', 'Des barres à mine et des coins d’acier, achetés comme outils, remplacent les outils de fer doux.', { output: 0.1 });
addTech('quarryRails', 'quarry', 'CAR-01', 6, 'Rails et wagonnets poussés à bras', 'Des rails et des wagonnets poussés à bras évacuent la pierre du front de taille.', { output: 0.15 });
addTech('hammerDrilling', 'quarry', 'CAR-01', 7, 'Forage au fleuret à deux hommes', 'Un homme tient le fleuret, l’autre frappe à la masse : les trous de mine se percent plus vite.', { output: 0.15 });
addTech('quarryCranes', 'quarry', 'CAR-01', 8, 'Chèvres et grues à bras', 'Des chèvres et des grues à bras soulèvent les blocs sans en charger dix hommes.', { output: 0.1 });
addTech('measuredBlasting', 'quarry', 'CAR-01', 9, 'Tir réglé : charges mesurées', 'Les charges de poudre sont mesurées : les blocs se détachent entiers et moins de pierre est perdue en éclats.', { output: 0.1 });
addTech('quarryPlan', 'quarry', 'CAR-01', 10, 'Carrière organisée : plan d’exploitation, équipes', 'Un plan d’exploitation et des équipes fixes par poste : la carrière tourne sans temps mort.', { output: 0.1 });
// Argile
addTech('clayAuger', 'clayPit', 'CAR-02', 2, 'Bancs repérés à la tarière', 'Des sondages à la tarière repèrent les bons bancs : on ne creuse plus à l’aveugle.', { output: 0.1 });
addTech('clayShovels', 'clayPit', 'CAR-02', 3, 'Louchets et bêches à argile', 'Des louchets et des bêches faits pour l’argile collante remplacent les pelles de jardin.', { output: 0.15 });
addTech('clayDrainage', 'clayPit', 'CAR-02', 4, 'Fosses vidées de leur eau : rigoles, seaux', 'Des rigoles et des seaux évacuent l’eau des fosses : on creuse même en saison des pluies.', { output: 0.1 });
addTech('clayBarrows', 'clayPit', 'CAR-02', 5, 'Brouettes et planches de roulage', 'Des brouettes roulent sur des planches jusqu’à l’aire de dépôt : on ne porte plus l’argile en paniers.', { output: 0.15 });
addTech('clayBenches', 'clayPit', 'CAR-02', 6, 'Extraction en gradins', 'La fosse est taillée en gradins : plusieurs fronts se travaillent à la fois sans s’ébouler.', { output: 0.1 });
addTech('clayWeathering', 'clayPit', 'CAR-02', 7, 'Argile mise à pourrir sous abri, prête à l’avance', 'L’argile est mise à pourrir sous abri avant d’être livrée : elle est prête à mouler, moins de déchets.', { output: 0.1 });
addTech('clayRails', 'clayPit', 'CAR-02', 8, 'Rails et wagonnets', 'Des rails et des wagonnets poussés à bras relient le front de la fosse à l’aire de stockage.', { output: 0.15 });
addTech('clayMill', 'clayPit', 'CAR-02', 9, 'Broyeur à manège', 'Un broyeur à manège écrase les mottes : l’argile sort prête à l’emploi, sans pétrissage à bras.', { output: 0.15 });
addTech('clayPlan', 'clayPit', 'CAR-02', 10, 'Argilière organisée', 'Fronts, brouettes, rails et broyeur sont réglés ensemble : l’argilière rend bien plus par ouvrier.', { output: 0.1 });
// Briques
addTech('coveredDrying', 'brickworks', 'MIN-06', 3, 'Aires de séchage couvertes : moins de briques fendues', 'Des aires couvertes protègent les briques crues du soleil et de la pluie : moins de briques fendues.', { output: 0.1 });
addTech('tableMoulding', 'brickworks', 'MIN-06', 4, 'Moulage à la table : sable, frappe', 'On moule à la table, avec du sable et une frappe : les briques sont plus régulières et plus vite faites.', { output: 0.15 });
addTech('pugMill', 'brickworks', 'MIN-06', 5, 'Malaxeur à manège', 'Un malaxeur à manège pétrit la terre : on ne la marche plus à pied.', { output: 0.15 });
addTech('kilnSetting', 'brickworks', 'MIN-06', 6, 'Enfournement et cuisson réglés', 'Les briques sont enfournées selon un plan et la cuisson conduite à la couleur de la flamme : moins de bois pour la même fournée.', { inputs: { rawWood: -0.1 } });
addTech('brickPress', 'brickworks', 'MIN-06', 7, 'Presse à briques à bras', 'Une presse à bras donne des briques denses et d’un seul coup : le moulage est bien plus rapide.', { output: 0.2 });
addTech('openDryers', 'brickworks', 'MIN-06', 8, 'Séchoirs à claire-voie', 'Des séchoirs à claire-voie laissent l’air circuler entre les briques : elles sèchent en moitié moins de temps.', { output: 0.1 });
addTech('brickSorting', 'brickworks', 'MIN-06', 9, 'Tri des briques : moins de rebuts', 'Les briques sont triées avant la cuisson : les défauts sont recyclés, il faut moins d’argile neuve.', { inputs: { clay: -0.1 } });
addTech('brickFlow', 'brickworks', 'MIN-06', 10, 'Briqueterie en flux', 'Malaxage, moulage, séchage et cuisson s’enchaînent sans reprise : la briqueterie sort bien plus par équipe.', { output: 0.15 });
// Mine de fer
addTech('coalBenches', 'coalMine', 'MIN-05', 2, 'Chambres et piliers', 'On taille des chambres en laissant des piliers de charbon : le toit tient et les équipes se suivent sans se gêner.', { output: 0.1 });
addTech('coalTimber', 'coalMine', 'MIN-05', 3, 'Boisage des tailles', 'Les tailles sont étayées de bois : moins d’éboulements, un travail plus régulier.', { output: 0.1 });
addTech('coalShaft', 'coalMine', 'MIN-05', 4, 'Puits et treuils à bras', 'Un puits et des treuils remontent le charbon tout droit au lieu de le porter dans les galeries.', { output: 0.15 });
addTech('coalSorting', 'coalMine', 'MIN-05', 5, 'Criblage au carreau', 'Le charbon est criblé et trié au jour : on ne transporte plus de pierre.', { output: 0.1 });
addTech('coalPowder', 'coalMine', 'MIN-05', 6, 'Fleuret et poudre', 'Le fleuret perce des trous qu’on charge de poudre : le front avance plus vite qu’au pic.', { output: 0.15 });
addTech('coalRails', 'coalMine', 'MIN-05', 7, 'Rails et berlines', 'Des berlines roulent sur rails de la taille jusqu’au puits.', { output: 0.15 });
addTech('coalPumps', 'coalMine', 'MIN-05', 8, 'Exhaure : pompes à manège', 'Des pompes à manège vident l’eau des galeries : on descend plus bas.', { output: 0.1 });
addTech('coalAir', 'coalMine', 'MIN-05', 9, 'Aérage et lampes de sûreté', 'Un puits d’aérage et des lampes de sûreté chassent la peur du grisou : on travaille plus longtemps au fond.', { output: 0.1 });
addTech('coalPlan', 'coalMine', 'MIN-05', 10, 'Mine organisée : plan des tailles, postes', 'Un plan des tailles et des postes réglés : la mine tourne sans se gêner d’un front à l’autre.', { output: 0.1 });
addTech('mineTimbering', 'ironMine', 'MIN-02', 3, 'Boisage des galeries', 'Les galeries sont étayées de bois : moins d’éboulements, des mineurs qui travaillent sans craindre le plafond.', { output: 0.1 });
addTech('mineShafts', 'ironMine', 'MIN-02', 4, 'Puits et treuils à bras', 'Des puits et des treuils à bras remontent le minerai sans le porter dans les galeries.', { output: 0.15 });
addTech('oreSorting', 'ironMine', 'MIN-02', 5, 'Tri du minerai au carreau', 'Le minerai est trié au carreau de la mine : on ne remonte plus la pierre stérile.', { output: 0.1 });
addTech('mineDrilling', 'ironMine', 'MIN-02', 6, 'Fleuret et poudre', 'Le fleuret perce des trous qu’on charge de poudre : le front avance bien plus vite qu’au pic.', { output: 0.15 });
addTech('mineRails', 'ironMine', 'MIN-02', 7, 'Rails et wagonnets de mine', 'Des rails et des wagonnets de mine roulent le minerai des galeries jusqu’au puits.', { output: 0.15 });
addTech('mineDrainage', 'ironMine', 'MIN-02', 8, 'Exhaure : pompes à bras et à manège', 'Des pompes à bras et à manège vident l’eau des galeries : on descend plus bas sans noyer le front.', { output: 0.1 });
addTech('mineAir', 'ironMine', 'MIN-02', 9, 'Aérage et lampes de sûreté', 'Des conduits d’aérage et des lampes de sûreté : on travaille longtemps au fond sans s’asphyxier.', { output: 0.1 });
addTech('minePlan', 'ironMine', 'MIN-02', 10, 'Mine organisée : plan des galeries, postes', 'Un plan des galeries et des postes de travail réglés : la mine tourne sans se gêner d’un front à l’autre.', { output: 0.1 });
// Bas fourneau
addTech('tallShaft', 'bloomery', 'MIN-04', 4, 'Cuve surélevée', 'Une cuve plus haute préchauffe la charge avant la réduction : plus de fer et moins de charbon.', { output: 0.15, inputs: { charcoal: -0.1 } });
addTech('mannerBlast', 'bloomery', 'MIN-04', 5, 'Soufflerie à manège', 'Une soufflerie mue par un manège donne un vent régulier sans qu’on pompe à bras.', { output: 0.15 });
addTech('brickShaft', 'bloomery', 'MIN-04', 6, 'Cuve en briques réfractaires', 'Une cuve en briques réfractaires garde mieux la chaleur : le charbon se consume moins vite.', { inputs: { charcoal: -0.1 } });
addTech('tiltHammer', 'bloomery', 'MIN-04', 7, 'Marteau à bascule pour la loupe', 'Un marteau à bascule cingle la loupe à la sortie du fourneau : le fer se forge plus vite.', { output: 0.15 });
addTech('richSlag', 'bloomery', 'MIN-04', 8, 'Scories riches refondues', 'Les scories riches en fer sont refondues avec la charge : moins de minerai pour une tonne de fer.', { inputs: { ironOre: -0.1 } });
addTech('hotBlast', 'bloomery', 'MIN-04', 9, 'Vent chauffé', 'Le vent est chauffé avant d’entrer dans le fourneau : on brûle bien moins de charbon.', { inputs: { charcoal: -0.15 } });
addTech('foundryPlan', 'bloomery', 'MIN-04', 10, 'Fonderie organisée : charges pesées', 'Les charges sont pesées et chaque fournée notée : le fourneau tourne régulièrement, à plein rendement.', { output: 0.1 });
// Outils (forge)
addTech('tempering', 'toolworks', 'OUT-01', 5, 'Trempe et revenu réglés', 'Trempe et revenu réglés au feu et à l’huile : moins d’outils cassés à la sortie de la forge.', { output: 0.1 });
addTech('tiltForge', 'toolworks', 'OUT-01', 6, 'Martinet à manège', 'Un martinet mû par un manège bat le fer à la place des forgerons : l’équipe forge bien plus de pièces.', { output: 0.2 });
addTech('standardPatterns', 'toolworks', 'OUT-01', 7, 'Calibres et modèles standard', 'Des calibres et des modèles standard : les pièces sont interchangeables et se finissent plus vite.', { output: 0.15 });
addTech('footGrinding', 'toolworks', 'OUT-01', 8, 'Meules à pédale, affûtage', 'Des meules à pédale affûtent les lames sans y consacrer un ouvrier à plein temps.', { output: 0.1 });
addTech('toolShop', 'toolworks', 'OUT-01', 9, 'Atelier à postes : forge, trempe, emmanchage', 'Forge, trempe et emmanchage deviennent trois postes qui se relaient sur la même pièce.', { output: 0.15 });
addTech('toolSeries', 'toolworks', 'OUT-01', 10, 'Forge en série', 'La forge travaille en série, du fer en barre à l’outil emmanché : plus de caisses, moins de fer perdu.', { output: 0.15, inputs: { iron: -0.05 } });
// Huilerie
addTech('fruitStripper', 'oilMill', 'PAL-02', 5, 'Égrappoir à manège', 'Un égrappoir à manège détache les fruits des régimes : on ne les égrène plus à la main.', { output: 0.15 });
addTech('fruitDigester', 'oilMill', 'PAL-02', 6, 'Malaxeur-digesteur : fruits chauffés avant la presse', 'Les fruits sont chauffés et malaxés avant la presse : ils rendent plus d’huile, donc il en faut moins.', { inputs: { palmFruit: -0.05 } });
addTech('settlingTanks', 'oilMill', 'PAL-02', 8, 'Décanteurs en série', 'Des cuves de décantation en série séparent l’huile de l’eau et des boues : moins d’huile perdue.', { output: 0.1 });
// Savonnerie
addTech('ashLye', 'soapworks', 'PAL-03', 2, 'Lessive de cendres réglée', 'La lessive de cendres est préparée sur place, à titre fixe : on dépense moins de bois à la faire.', { inputs: { rawWood: -0.1 } });
addTech('moldedSoap', 'soapworks', 'PAL-03', 7, 'Pains moulés et séchés sur claies', 'Le savon est coulé en pains dans des moules puis séché sur des claies : la découpe va bien plus vite.', { output: 0.1 });
// Adapter une technique à Rasi : effort × 4, rythme normal × 2 (RESEARCH.effortFactor, RESEARCH.monthsFactor)
for (const T of Object.values(TECHS)) { T.effort *= RESEARCH.effortFactor; T.months *= RESEARCH.monthsFactor; }

// ---------- Lot V4I-1 : l'équipement de chaque recherche ----------
// equip : caisses d'outils (le bien « outils », aucun bien nouveau) que la recherche demande par niveau de site : à la modernisation (chantier),
// à la construction d'un bâtiment neuf quand elle est le standard du pays, puis 10 % d'usure par an. Valeurs écrites en dur : 3 mois du gain mensuel
// de la recherche (au prix d'import, pour un niveau à effectif maximal) ÷ 25 (le prix d'une caisse) ; paliers 2 à 5 plafonnés à la valeur de la fiche
// de construction du bâtiment ÷ 25 ; paliers 6 à 10 sans plafond. Le calcul est techEquipCalc() (sim_research.js) ; la charrue : 30 caisses et 6 bœufs.
const TECH_EQUIP = {
  axes: 13, oxSkidding: 17, silviculture: 9, crosscutSaw: 9, blasting: 18, winches: 14, seeds: 40, plough: 30, fallow: 27, cottonNets: 43,
  sailCanoe: 48, screwPress: 306, clarifying: 122, temperedSaws: 37, cuttingPlan: 11, coveredKilns: 14, brickKilns: 43, bellows: 11, roasting: 38,
  dies: 34, scrap: 5, moulds: 29, palmHarvest: 29, palmCare: 29, palmSelect: 29, palmNursery: 15, palmPlantation: 44, palmAgronomy: 29,
  palmMech: 120, palmIntensive: 44, palmAgro: 144, millPrep: 64, millPress: 307, millResidues: 2, millIntegrated: 565, millComplex: 277,
  soapCraft: 9, soapFormula: 7, soapKettles: 5, soapSemi: 13, soapMech: 18, soapSupply: 1, soapIndustry: 18, fishCrews: 22, fishPro: 32,
  mineWorks: 35, bloomIron: 69, forgeCast: 27, continuousKiln: 9, farmTools: 95, manure: 40, varieties: 54, threshing: 80, smallHydraulics: 40,
  farmBlocks: 99, herdPasture: 24, herdWater: 24, herdCare: 18, herdRotation: 36, herdBreeding: 18, herdVaccine: 27, herdReserves: 52, herdLots: 18,
  herdRanching: 36, milkRoutine: 24, milkShelters: 12, milkClean: 12, milkSupplements: 10, milkSelect: 36, milkRations: 50, milkDairy: 12,
  milkCross: 36, milkHerd: 24, meatYard: 131, meatKnives: 155, meatHoists: 155, meatOffal: 131, meatPen: 131, meatInspect: 66, meatLine: 262,
  meatSalt: 66, meatOrganized: 197, beachSeine: 32, seaCanoes: 32, freshFish: 22, fishCalendar: 22, fishFleet: 22, forestCare: 4, seedTrees: 4,
  forestNursery: 4, forestInventory: 9, fastTrees: 14, fireBreaks: 9, lineRegen: 29, forestPlan: 9, skidTracks: 9, fellingTools: 9, logWinches: 40,
  timberSlides: 9, fellingCrews: 9, lightRail: 30, sawTrestles: 37, sawSharpening: 24, fixedSizes: 12, logHandling: 24, frameSaw: 49, airDrying: 12,
  sawShop: 37, driedWood: 7, kilnControl: 22, bigKilns: 32, kilnBattery: 32, charFines: 3, metalKilns: 32, retorts: 10, quarryBenches: 11,
  steelBars: 7, quarryRails: 11, hammerDrilling: 11, quarryCranes: 7, measuredBlasting: 7, quarryPlan: 7, clayAuger: 4, clayShovels: 6,
  clayDrainage: 4, clayBarrows: 6, clayBenches: 4, clayWeathering: 4, clayRails: 6, clayMill: 6, clayPlan: 4, coveredDrying: 14, tableMoulding: 22,
  pugMill: 22, kilnSetting: 3, brickPress: 29, openDryers: 14, brickSorting: 4, brickFlow: 22, mineTimbering: 17, mineShafts: 26, oreSorting: 17,
  mineDrilling: 26, mineRails: 26, mineDrainage: 17, mineAir: 17, minePlan: 17, tallShaft: 41, mannerBlast: 8, brickShaft: 32, tiltHammer: 8,
  richSlag: 4, hotBlast: 49, foundryPlan: 5, tempering: 17, tiltForge: 34, standardPatterns: 25, footGrinding: 17, toolShop: 25, toolSeries: 27,
  dairyClean: 6, dairyCool: 12, dairyChurn: 14, dairyMoulds: 8, dairyRennet: 6, dairyPress: 14, dairyCellar: 12, dairySkim: 18, dairyPlant: 14,
  coalBenches: 17, coalTimber: 17, coalShaft: 26, coalSorting: 17, coalPowder: 26, coalRails: 26, coalPumps: 17, coalAir: 17, coalPlan: 17,
  fruitStripper: 184, fruitDigester: 53, settlingTanks: 122, ashLye: 1, moldedSoap: 3,
};
for (const k in TECHS) TECHS[k].equip = TECH_EQUIP[k] ?? 0;
// L'équipement des améliorations (12 décembre 2026) : une amélioration qui ajoute des machines les commande aux Ateliers et Chantiers (bien
// « machines », une pièce par caisse d'équipement) ; les autres gardent les caisses d'outils de la forge. L'entretien se fait en outils.
const MACHINE_TECHS = ['logWinches', 'lightRail', 'frameSaw', 'metalKilns', 'retorts', 'winches', 'quarryRails', 'quarryCranes', 'clayRails', 'clayMill',
  'pugMill', 'brickPress', 'mineRails', 'mineDrainage', 'bellows', 'mannerBlast', 'tiltHammer', 'hotBlast', 'tiltForge', 'footGrinding', 'plough',
  'farmTools', 'threshing', 'palmMech', 'screwPress', 'clarifying', 'millPrep', 'millPress', 'fruitStripper', 'fruitDigester', 'settlingTanks',
  'millIntegrated', 'millComplex', 'soapKettles', 'soapSemi', 'soapMech', 'soapIndustry', 'sailCanoe', 'seaCanoes', 'meatHoists', 'meatLine', 'dairyPress', 'dairySkim', 'saltPumps', 'saltRails', 'cureKilns', 'cotGin', 'cotOx', 'cotPress', 'weavJenny', 'weavMill', 'weavCard', 'cutSew', 'cutBand', 'fineSew', 'tanDrum', 'tanSplit', 'potMill', 'potPress', 'limeLift', 'cemMill', 'cemSteam', 'furnLathe', 'furnSaw', 'furnSteam', 'appCast', 'appPress', 'appSteam', 'coalRails', 'coalPumps'];
const equipGood = k => MACHINE_TECHS.includes(k) ? 'machines' : 'tools';
// La grille des machines (13 décembre 2026, validée par l'auteur) : une machine par niveau, fabriquée par les Ateliers ; sa recette dépend de
// sa classe (matières, semaines de Q, N et T, poids, pièce la plus lourde) ; son coût se calcule sur sa fabrication, plus sur le gain
// 13 décembre 2026 (décision de l'auteur) : une machine s'use physiquement, pas en valeur : une durée de vie (life, en années ; au-delà, elle est
// usée et l'amélioration ne donne plus que la moitié de son effet jusqu'à son remplacement) et un entretien par an (upkeep : caisses d'outils,
// tonnes de planches) ; sans entretien, elle vieillit deux fois plus vite
// 27 décembre 2026 (décision de l'auteur) : les machines coûtaient trop peu. Presse, manège et voie valent deux fois plus, la grosse mécanique trois, la vapeur cinq, surtout en fer et en outils ; attelage, levage et bateau ne changent pas.
const MACHINE_CLASSES = {
  light:  { life: 8, upkeep: { tools: 0.5, sawnWood: 0.05 }, name: 'attelage léger', iron: 0.3, sawnWood: 0.5, rawWood: 0, tools: 2, Q: 3, N: 0, T: 0, weight: 0.8, piece: 0.2 },
  lift:   { life: 15, upkeep: { tools: 0.5, sawnWood: 0.1 }, name: 'levage', iron: 0.6, sawnWood: 1, rawWood: 0, tools: 2, Q: 4, N: 0, T: 0, weight: 1.6, piece: 0.4 },
  press:  { life: 15, upkeep: { tools: 0.75, sawnWood: 0.1 }, name: 'presse et cuves', iron: 4, sawnWood: 1, rawWood: 0, tools: 9, Q: 11, N: 0, T: 0, weight: 5, piece: 0.8 },
  manege: { life: 12, upkeep: { tools: 1, sawnWood: 0.2 }, name: 'manège', iron: 3.5, sawnWood: 2, rawWood: 0, tools: 12, Q: 12, N: 4, T: 0, weight: 5.5, piece: 0.8 },
  track:  { life: 10, upkeep: { tools: 0.75, sawnWood: 0.1 }, name: 'voie et wagonnets', iron: 6.5, sawnWood: 1, rawWood: 0, tools: 8, Q: 5, N: 6, T: 0, weight: 7.5, piece: 0.3 },
  heavy:  { life: 20, upkeep: { tools: 1.25, sawnWood: 0.2 }, name: 'grosse mécanique', iron: 15, sawnWood: 2, rawWood: 0, tools: 25, Q: 29, N: 8, T: 0, weight: 17, piece: 1.5 },
  steam:  { life: 25, upkeep: { tools: 2.5, sawnWood: 0.3 }, name: 'vapeur', iron: 70, sawnWood: 3, rawWood: 0, tools: 80, Q: 90, N: 0, T: 4, weight: 60, piece: 4 },
  boat:   { life: 8, upkeep: { tools: 0.25, sawnWood: 0.05 }, name: 'bateau', iron: 0.05, sawnWood: 0.5, rawWood: 3, tools: 1, Q: 3, N: 4, T: 0, weight: 3.5, piece: 3.5, bySea: true },
};
const MACHINES = {
  logWinches: ['treuil de débardage', 'lift'], lightRail: ['voie légère et wagonnets', 'track'], frameSaw: ['scie à cadre', 'heavy'],
  metalKilns: ['four métallique démontable', 'heavy'], retorts: ['cornue de carbonisation', 'heavy'], winches: ['treuil et plan incliné', 'lift'],
  quarryRails: ['rails et wagonnets de carrière', 'track'], quarryCranes: ['chèvre et grue à bras', 'lift'], clayRails: ['rails et wagonnets d’argilière', 'track'],
  clayMill: ['broyeur à manège', 'manege', 1.5], pugMill: ['malaxeur à manège', 'manege'], brickPress: ['presse à briques', 'press'],
  mineRails: ['rails et wagonnets de mine', 'track'], mineDrainage: ['pompes d’exhaure à manège', 'manege'], bellows: ['soufflets à double effet', 'lift'],
  mannerBlast: ['soufflerie à manège', 'manege'], tiltHammer: ['marteau à bascule', 'manege'], hotBlast: ['appareil à vent chauffé', 'heavy'],
  tiltForge: ['martinet à manège', 'manege'], footGrinding: ['meules à pédale', 'light'], plough: ['charrues attelées', 'light'],
  farmTools: ['herse, semoir et sarcleuse', 'light'], threshing: ['manège de battage', 'manege'], palmMech: ['voie de collecte et chariots', 'track'],
  screwPress: ['pressoir à vis', 'press'], clarifying: ['cuves de clarification', 'press'], millPrep: ['cuves et pilons de préparation', 'press'],
  millPress: ['presse hydraulique', 'heavy', 2.5], fruitStripper: ['égrappoir à manège', 'manege'], fruitDigester: ['malaxeur-digesteur', 'press'],
  settlingTanks: ['décanteurs', 'press'], millIntegrated: ['machine à vapeur d’huilerie', 'steam'], millComplex: ['usine à vapeur agro-industrielle', 'steam'],
  soapKettles: ['chaudrons de cuisson', 'press'], soapSemi: ['cuves et mélangeurs à manège', 'heavy'], soapMech: ['machine à vapeur de savonnerie', 'steam', 3],
  soapIndustry: ['savonnerie à vapeur', 'steam', 3], sailCanoe: ['pirogue à voile', 'boat'], seaCanoes: ['grande pirogue de mer', 'boat', 5, 1.5],
  dairyPress: ['presse à caillé', 'press'], dairySkim: ['écrémeuse à bras', 'light'], saltPumps: ['pompe à vent', 'lift'], saltRails: ['rails et wagonnets de saline', 'track'], cureKilns: ['four à clayettes', 'press'], cotGin: ['égreneuse à rouleaux', 'light'], cotOx: ['butteuse attelée', 'light'], cotPress: ['égreneuse à scies et presse à balles', 'manege'],
  weavJenny: ['métier à filer à broches', 'manege'], weavMill: ['machine à vapeur de filature', 'steam'], weavCard: ['cardes mécaniques', 'heavy'], cutSew: ['machines à coudre', 'light'], cutBand: ['scie à ruban pour étoffe', 'heavy'], fineSew: ['machine à broder', 'light'],
  tanDrum: ['foulon à manège', 'manege'], tanSplit: ['refendeuse', 'heavy'], potMill: ['malaxeur d’argile', 'manege'], potPress: ['presse à moules', 'press'], limeLift: ['monte-charge', 'lift'], cemMill: ['broyeur à manège', 'manege'], cemSteam: ['broyeur à vapeur', 'steam'], furnLathe: ['tour à pédale', 'light'], furnSaw: ['scie circulaire', 'heavy'], furnSteam: ['machine à vapeur de menuiserie', 'steam'],
  appCast: ['moules de fonderie', 'press'], appPress: ['presse à emboutir', 'heavy'], appSteam: ['machine à vapeur d’atelier', 'steam'], coalRails: ['rails et berlines', 'track'], coalPumps: ['pompes d’exhaure à manège', 'manege'],
  meatHoists: ['palans et rails de découpe', 'lift'], meatLine: ['chaîne d’abattage', 'heavy'],
};
// La machine d'une amélioration : nom, recette (×1,5 pour la grande pirogue), pièce la plus lourde
function machineOf(k) {
  const m = MACHINES[k]; if (!m) return null;
  const C = MACHINE_CLASSES[m[1]], f = m[3] || 1, mat = {};
  for (const g of ['iron', 'sawnWood', 'rawWood', 'tools']) if (C[g] > 0) mat[g] = C[g] * f;
  return { name: m[0], cls: m[1], materials: mat, Q: (C.Q + 2 * C.T) * f, N: C.N * f, T: C.T * f, weight: C.weight * f, piece: m[2] || C.piece, bySea: !!C.bySea }; // deux semaines de Q remplacent une semaine de T
}

// ---------- Arbres de recherche (lot R7) ----------
// Un arbre est une filière de procédés dont les stades se font dans l'ordre (arbres actifs seulement : ceux de l'archive ChatGPT
// restés en pause n'existent pas ici). Chaque amélioration (TECHS) porte son arbre (`tree`) et son stade (`stage`). Un stade n'existe
// que s'il porte au moins une amélioration (lot BV4-6 : les 18 arbres sont complets, du palier 2 au palier 10, sauf là où un palier
// attend un produit ou un bâtiment nouveau, docs/ARBRES_RECHERCHE.md) ; `start` est ce qu'on sait faire en 1860. Un stade est franchi quand toutes ses améliorations
// sont au point ; une amélioration n'est disponible que si le stade d'avant de son arbre est franchi (techWaiting, sim_research.js).
// Un arbre sans stade (pas encore d'amélioration) n'apparaît nulle part.
const RESEARCH_SECTORS = ['Bois', 'Palmier', 'Cultures et élevage', 'Pêche', 'Textile et cuir', 'Maison', 'Construction', 'Sidérurgie', 'Outils'];
const RESEARCH_TREES = {
  'CUL-01': { sector: 'Cultures et élevage', name: 'Cultures vivrières', start: 'Houe et semis à la main' },
  'ELE-01': { sector: 'Cultures et élevage', name: 'Troupeau', start: 'Pâturage libre, bêtes locales' },
  'ELE-02': { sector: 'Cultures et élevage', name: 'Lait', start: 'Traite à la main, veau sous la mère' },
  'ELE-03': { sector: 'Cultures et élevage', name: 'Viande', start: 'Abattage sur aire de terre' },
  'ELE-04': { sector: 'Cultures et élevage', name: 'Produits laitiers', start: 'Lait reposé en jattes, baratte à bâton' },
  'PEC-01': { sector: 'Pêche', name: 'Pêche côtière', start: 'Pirogue et filets de fibres' },
  'PEC-02': { sector: 'Pêche', name: 'Conservation du poisson', start: 'Salage au tonneau, fumage à l’air libre' },
  'SEL-01': { sector: 'Pêche', name: 'Sel', start: 'Eau de mer bouillie au chaudron' },
  'COT-01': { sector: 'Textile et cuir', name: 'Coton', start: 'Semis à la volée, égrenage à la main' },
  'TIS-01': { sector: 'Textile et cuir', name: 'Filature et tissage', start: 'Fuseau et métier étroit' },
  'COU-01': { sector: 'Textile et cuir', name: 'Confection', start: 'Ciseaux, fil et aiguille' },
  'COU-02': { sector: 'Textile et cuir', name: 'Haute couture', start: 'Broderie à la main' },
  'TAN-01': { sector: 'Textile et cuir', name: 'Tannerie', start: 'Peaux au sel, écorces et fosses' },
  'POT-01': { sector: 'Maison', name: 'Poterie', start: 'Colombin et cuisson en tas' },
  'MEU-01': { sector: 'Maison', name: 'Meubles', start: 'Hache, rabot et chevilles' },
  'APP-01': { sector: 'Maison', name: 'Appareils du foyer', start: 'Marmites et lampes au marteau' },
  'BOI-01': { sector: 'Bois', name: 'Sylviculture et régénération forestière', start: 'Connaissance des peuplements et des sols' },
  'BOI-02': { sector: 'Bois', name: 'Exploitation forestière et débardage', start: 'Abattage et débardage à bras' },
  'BOI-03': { sector: 'Bois', name: 'Sciage', start: 'Sciage de long à la fosse' },
  'BOI-04': { sector: 'Bois', name: 'Charbon de bois', start: 'Meules de terre' },
  'CAR-01': { sector: 'Construction', name: 'Calcaire', start: 'Pic et masse' },
  'CAR-02': { sector: 'Construction', name: 'Argile', start: 'Pelle et panier' },
  'MIN-06': { sector: 'Construction', name: 'Briques', start: 'Moulage à la main, cuisson en tas' },
  'CHA-01': { sector: 'Construction', name: 'Chaux', start: 'Four de terre, une fournée à la fois' },
  'CIM-01': { sector: 'Construction', name: 'Ciment', start: 'Pilons et petit four' },
  'MIN-02': { sector: 'Sidérurgie', name: 'Mine de fer', start: 'Exploitation artisanale' },
  'MIN-05': { sector: 'Sidérurgie', name: 'Charbon minéral', start: 'Grattage à flanc de coteau' },
  'MIN-04': { sector: 'Sidérurgie', name: 'Bas fourneau', start: 'Bas fourneau, réduction directe' },
  'OUT-01': { sector: 'Outils', name: 'Outils (forge)', start: 'Forge et outils traditionnels' },
  'PAL-01': { sector: 'Palmier', name: 'Palmeraie', start: 'Palmeraies naturelles' },
  'PAL-02': { sector: 'Palmier', name: 'Huilerie', start: 'Extraction traditionnelle : foulage' },
  'PAL-03': { sector: 'Palmier', name: 'Savonnerie', start: 'Savonnerie artisanale' },
};
// Les paliers d'un arbre viennent de ses recherches (TECHS) : le nom d'un palier est celui de sa recherche (ou de ses deux recherches)
for (const T of Object.values(TECHS)) {
  const tree = RESEARCH_TREES[T.tree], st = tree.stages = tree.stages || {};
  st[T.stage] = { name: st[T.stage] ? st[T.stage].name + ' ; ' + T.name.toLowerCase() : T.name };
}
// Liens entre arbres. Bloquant : toute amélioration de `from` attend que le stade `stage` de `to` soit franchi (un stade sans
// amélioration compte pour franchi). Les autres (`blocking: false`) disent seulement qu'une filière aide l'autre : ils ne
// paraissent que dans le détail d'un timbre.
const RESEARCH_LINKS = [
  { from: 'MIN-04', to: 'MIN-02', stage: 2, blocking: true, object: 'minerai de fer' },
  { from: 'BOI-02', to: 'OUT-01', blocking: false, object: 'outils forestiers' },
  { from: 'BOI-03', to: 'OUT-01', blocking: false, object: 'outils de sciage' },
  { from: 'BOI-01', to: 'BOI-02', blocking: false, object: 'renouvellement forestier' },
  { from: 'PAL-01', to: 'OUT-01', blocking: false, object: 'outils agricoles' },
  { from: 'PAL-03', to: 'PAL-02', blocking: false, object: 'huile de palmiste et huile' },
  { from: 'PEC-01', to: 'BOI-03', blocking: false, object: 'embarcations et bois travaillé' },
  { from: 'PEC-01', to: 'OUT-01', blocking: false, object: 'outils, filets et équipements' },
  { from: 'MIN-02', to: 'OUT-01', blocking: false, object: 'outils miniers' },
  { from: 'MIN-02', to: 'BOI-03', blocking: false, object: 'bois de mine' },
  { from: 'MIN-04', to: 'OUT-01', blocking: false, object: 'outils métalliques' },
  { from: 'OUT-01', to: 'MIN-04', blocking: false, object: 'fer, fonte et acier' },
];
// Au palier 5 d'un métier à feu, le site passe au charbon minéral (coalWeek) : la carte le dit
for (const k in TECHS) if (TECHS[k].stage === COAL.stage && COAL.swap[TECHS[k].type]) TECHS[k].description += ' Le site qui la pose passe ensuite au charbon minéral.';
// Conditions propres à une amélioration, en plus des prérequis et du stade d'avant : `ok` se lit dans l'état de la partie
const TECH_NEEDS = {
  plough: { text: 'un ranch en service dans le pays (des bœufs)', ok: () => state.facilities.some(f => f.type === 'ranch' && !f.ruin && f.herd > 0) },
};
