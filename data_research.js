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
const TECHS = {
  axes:        { type: 'logging', tree: 'BOI-02', stage: 2,   name: 'Haches et coins de qualité', description: 'Des haches d’acier trempé et des coins de fer au lieu des outils de traite : l’abattage va plus vite et les manches cassent moins.', effect: { output: 0.15 }, effort: 1500, months: 6 },
  oxSkidding:  { type: 'logging', tree: 'BOI-02', stage: 3,   name: 'Débardage par bœufs', description: 'Des attelages de bœufs tirent les grumes jusqu’à la piste au lieu de les rouler à bras : moins d’hommes au débardage, plus au front de coupe.', effect: { output: 0.2 }, effort: 3000, months: 12, requires: ['axes'] },
  silviculture: { type: 'logging', tree: 'BOI-01', stage: 5, name: 'Sylviculture', description: 'Pépinières, plantations et parcelles replantées sur une rotation de 30 ans : la forêt se régénère au lieu de reculer. Le nombre de bûcherons se règle sur ce que la forêt rend chaque année.', effect: { regrowth: true }, effort: 3000, months: 12, requires: ['axes'] },
  crosscutSaw: { type: 'logging', tree: 'BOI-02', stage: 4,   name: 'Scie passe-partout', description: 'Une scie de travers à deux hommes pour abattre et tronçonner au ras du sol : moins de bois perdu en copeaux, des billes de longueur régulière.', effect: { output: 0.1 }, effort: 2500, months: 12, requires: ['oxSkidding'] },
  blasting:    { type: 'quarry', tree: 'CAR-01', stage: 2,    name: 'Poudre de mine', description: 'La poudre noire fend le banc de calcaire en gros blocs au lieu du pic et de la masse : beaucoup plus de pierre par journée.', effect: { output: 0.25 }, effort: 2500, months: 9 },
  winches:     { type: 'quarry', tree: 'CAR-01', stage: 3,    name: 'Treuils et plans inclinés', description: 'Des treuils à bras et des plans inclinés remontent les blocs du fond de la carrière : on exploite plus profond sans perdre d’hommes au portage.', effect: { output: 0.2 }, effort: 3000, months: 12, requires: ['blasting'] },
  seeds:       { type: 'farm', tree: 'CUL-01', stage: 2,      name: 'Semences adaptées au climat', description: 'Des variétés de céréales et de tubercules choisies pour la saison des pluies et la chaleur, sélectionnées sur les parcelles d’essai.', effect: { output: 0.15 }, effort: 2000, months: 12 },
  plough:      { type: 'farm', tree: 'CUL-01', stage: 3,      name: 'Charrue attelée', description: 'Une charrue tirée par des bœufs remplace la houe : un homme retourne bien plus de terre dans la journée.', effect: { output: 0.25 }, effort: 3500, months: 18, requires: ['seeds'] },
  fallow:      { type: 'farm', tree: 'CUL-01', stage: 4,      name: 'Rotation et jachère', description: 'Les cultures tournent d’une année à l’autre et une partie des champs se repose : la terre s’épuise moins vite.', effect: { output: 0.1 }, effort: 2500, months: 12, requires: ['plough'] },
  cottonNets:  { type: 'fishery', tree: 'PEC-01', stage: 2,   name: 'Filets de coton', description: 'Des filets de coton tressé, plus légers et plus grands que les filets de fibres : plus de poisson par sortie.', effect: { output: 0.2 }, effort: 1200, months: 6 },
  sailCanoe:   { type: 'fishery', tree: 'PEC-01', stage: 4,   name: 'Pirogue à voile', description: 'Une voile sur la pirogue : on va plus loin au large, plus vite, et on rentre avec la brise.', effect: { output: 0.25 }, effort: 2500, months: 12, requires: ['cottonNets'] },
  // Lot R5 : la palmeraie cueille des noix, l'huilerie les presse : le pressoir et la clarification sont des améliorations de l'huilerie
  screwPress:  { type: 'oilMill', tree: 'PAL-02', stage: 2,   name: 'Pressoir à vis', description: 'Un pressoir à vis en bois et fer remplace le foulage au pied : on tire plus d’huile de chaque régime.', effect: { output: 0.25 }, effort: 2500, months: 12 },
  clarifying:  { type: 'oilMill', tree: 'PAL-02', stage: 3,   name: 'Clarification de l’huile', description: 'L’huile est décantée et chauffée avant d’être mise en fûts : moins de pertes, une huile qui se garde et se vend mieux.', effect: { output: 0.1 }, effort: 1500, months: 9, requires: ['screwPress'] },
  temperedSaws: { type: 'sawpit', tree: 'BOI-03', stage: 2,   name: 'Scies trempées', description: 'Des lames de scie trempées qui gardent leur voie plus longtemps : moins d’affûtage, plus de planches par jour.', effect: { output: 0.15 }, effort: 1500, months: 9 },
  cuttingPlan: { type: 'sawpit', tree: 'BOI-03', stage: 3,    name: 'Débit rationnel des grumes', description: 'Chaque grume est tracée avant d’être sciée pour en tirer le plus de planches : moins de bois brut perdu en chutes.', effect: { inputs: { rawWood: -0.15 } }, effort: 2000, months: 12, requires: ['temperedSaws'] },
  coveredKilns: { type: 'charcoal', tree: 'BOI-02', stage: 4, name: 'Meules couvertes', description: 'Des meules mieux couvertes de terre et de feuilles, mieux surveillées : moins de bois brûle pour rien.', effect: { inputs: { rawWood: -0.2 } }, effort: 1500, months: 9 },
  brickKilns:  { type: 'charcoal', tree: 'BOI-02', stage: 4,  name: 'Fours à charbon en briques', description: 'Des fours en briques remplacent les meules de terre : la cuisson se règle, le charbon est meilleur et il faut moins de bois.', effect: { output: 0.15, inputs: { rawWood: -0.15 } }, effort: 3000, months: 12, requires: ['coveredKilns'] },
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
  palmHarvest:   { type: 'palm', tree: 'PAL-01', stage: 2, name: 'Techniques de récolte', description: 'Des perches à crochet et une cueillette réglée sur la maturité des régimes : on coupe plus de régimes mûrs dans la journée et moins tombent perdus.', effect: { output: 0.1 }, effort: 1500, months: 6 },
  palmCare:      { type: 'palm', tree: 'PAL-01', stage: 3, name: 'Entretien des palmeraies', description: 'Les palmiers sont dégagés des lianes et des broussailles, les vieux supports élagués : les régimes sont plus nombreux et plus faciles à atteindre.', effect: { output: 0.1 }, effort: 2250, months: 9 },
  palmSelect:    { type: 'palm', tree: 'PAL-01', stage: 4, name: 'Sélection des plants', description: 'On garde les graines des meilleurs palmiers, ceux qui donnent le plus de régimes et de pulpe : les plants nouveaux valent mieux que les anciens.', effect: { output: 0.1 }, effort: 3000, months: 12 },
  palmNursery:   { type: 'palm', tree: 'PAL-01', stage: 5, name: 'Pépinières', description: 'Des pépinières font lever et grandir les jeunes plants avant de les repiquer : les remplacements sont plus sûrs et les vides se comblent.', effect: { output: 0.05 }, effort: 3000, months: 12 },
  palmPlantation: { type: 'palm', tree: 'PAL-01', stage: 6, name: 'Plantations organisées', description: 'Les palmiers sont plantés en lignes, à bonne distance, par blocs : la cueillette suit des allées au lieu d’errer dans le fourré.', effect: { output: 0.15 }, effort: 4500, months: 18 },
  palmAgronomy:  { type: 'palm', tree: 'PAL-01', stage: 7, name: 'Gestion agronomique', description: 'Calendrier d’entretien, suivi de chaque parcelle, remplacement des arbres qui déclinent : le rendement par ouvrier se tient d’une année à l’autre.', effect: { output: 0.1 }, effort: 4500, months: 18 },
  palmMech:      { type: 'palm', tree: 'PAL-01', stage: 8, name: 'Exploitation mécanisée', description: 'Des voies légères et des chariots évacuent les régimes des parcelles, des outils de coupe plus lourds attaquent les hauts stipes : moins d’hommes au portage.', effect: { output: 0.15 }, effort: 6000, months: 24 },
  palmIntensive: { type: 'palm', tree: 'PAL-01', stage: 9, name: 'Gestion intensive', description: 'Densité, engrais et calendrier serrés, parcelles suivies une à une : on tire le plus possible de chaque palmier.', effect: { output: 0.15 }, effort: 6000, months: 24 },
  palmAgro:      { type: 'palm', tree: 'PAL-01', stage: 10, name: 'Agro-industrie de plantation', description: 'La plantation tourne comme une entreprise : équipes spécialisées, transport interne, remplacement planifié ; un ouvrier y cueille deux fois plus qu’au départ.', effect: { output: 0.1 }, effort: 7500, months: 30 },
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
// Adapter une technique à Rasi : effort × 4, rythme normal × 2 (RESEARCH.effortFactor, RESEARCH.monthsFactor)
for (const T of Object.values(TECHS)) { T.effort *= RESEARCH.effortFactor; T.months *= RESEARCH.monthsFactor; }

// ---------- Arbres de recherche (lot R7) ----------
// Un arbre est une filière de procédés dont les stades se font dans l'ordre (arbres actifs seulement : ceux de l'archive ChatGPT
// restés en pause n'existent pas ici). Chaque amélioration (TECHS) porte son arbre (`tree`) et son stade (`stage`). Un stade n'existe
// que s'il porte au moins une amélioration : les stades sans effet chiffré ne se cherchent pas, leurs noms sont écrits dans le stade
// suivant qui a un effet (`fused`) ; `start` est ce qu'on sait faire en 1860. Un stade est franchi quand toutes ses améliorations
// sont au point ; une amélioration n'est disponible que si le stade d'avant de son arbre est franchi (techWaiting, sim_research.js).
// Un arbre sans stade (pas encore d'amélioration) n'apparaît nulle part.
const RESEARCH_SECTORS = ['Bois', 'Palmier', 'Cultures et élevage', 'Pêche', 'Carrières, mines et fer', 'Outils'];
const RESEARCH_TREES = {
  'BOI-01': { sector: 'Bois', name: 'Sylviculture et régénération forestière', start: 'Connaissance des peuplements et des sols', stages: {
    5: { name: 'Sylviculture organisée et rotations', fused: ['Entretien des peuplements', 'Sélection et régénération', 'Pépinières et replantation'] },
  } },
  'BOI-02': { sector: 'Bois', name: 'Exploitation forestière et débardage', start: 'Exploitation manuelle', stages: {
    2: { name: 'Outils forestiers améliorés' },
    3: { name: 'Débardage par traction animale' },
    4: { name: 'Pistes forestières et coupes organisées' },
  } },
  'BOI-03': { sector: 'Bois', name: 'Sciage et transformation du bois', start: 'Sciage manuel traditionnel', stages: {
    2: { name: 'Scies améliorées' },
    3: { name: 'Débit rationnel des grumes' },
  } },
  'PAL-01': { sector: 'Palmier', name: 'Plantations et conduite des palmeraies', start: 'Connaissance des palmeraies naturelles', stages: {
    2: { name: 'Techniques de récolte' },
    3: { name: 'Entretien des palmeraies' },
    4: { name: 'Sélection des plants' },
    5: { name: 'Pépinières' },
    6: { name: 'Plantations organisées' },
    7: { name: 'Gestion agronomique' },
    8: { name: 'Exploitation mécanisée' },
    9: { name: 'Gestion intensive' },
    10: { name: 'Agro-industrie de plantation' },
  } },
  'PAL-02': { sector: 'Palmier', name: 'Huilerie et extraction des huiles', start: 'Extraction traditionnelle', stages: {
    2: { name: 'Pressage amélioré' },
    3: { name: 'Préparation des fruits' },
    4: { name: 'Pressage mécanisé' },
    7: { name: 'Valorisation des résidus', fused: ['Séparation des noyaux', 'Extraction de l’huile de palmiste'] },
    9: { name: 'Huilerie intégrée', fused: ['Récupération potassique des cendres'] },
    10: { name: 'Complexe agro-industriel' },
  } },
  'PAL-03': { sector: 'Palmier', name: 'Savonnerie et saponification', start: 'Savonnerie artisanale', stages: {
    3: { name: 'Maîtrise de la saponification', fused: ['Extraction de potasse et d’alcali'] },
    4: { name: 'Formulation' },
    5: { name: 'Équipements de cuisson' },
    6: { name: 'Savonnerie semi-mécanisée' },
    8: { name: 'Production mécanisée', fused: ['Utilisation de l’huile de palmiste'] },
    9: { name: 'Intégration des approvisionnements' },
    10: { name: 'Savonnerie industrielle' },
  } },
  'CUL-01': { sector: 'Cultures et élevage', name: 'Cultures vivrières', start: 'Houe', stages: {
    2: { name: 'Semences adaptées au climat' },
    3: { name: 'Charrue attelée' },
    4: { name: 'Rotation et jachère' },
  } },
  'PEC-01': { sector: 'Pêche', name: 'Pêche côtière', start: 'Pêche côtière traditionnelle', stages: {
    2: { name: 'Filets et engins améliorés' },
    3: { name: 'Organisation des équipages' },
    4: { name: 'Embarcations améliorées' },
    5: { name: 'Capture professionnelle optimisée' },
  } },
  'CAR-01': { sector: 'Carrières, mines et fer', name: 'Carrières', start: 'Pic et masse', stages: {
    2: { name: 'Poudre de mine' },
    3: { name: 'Treuils et plans inclinés' },
  } },
  'MIN-02': { sector: 'Carrières, mines et fer', name: 'Exploitation minière', start: 'Exploitation artisanale', stages: {
    2: { name: 'Organisation des chantiers miniers' },
  } },
  'MIN-04': { sector: 'Carrières, mines et fer', name: 'Métallurgie du fer et sidérurgie', start: 'Bas fourneau / réduction directe', stages: {
    2: { name: 'Maîtrise de la fonte et du fer en barre' },
    3: { name: 'Amélioration des fours et rendements' },
  } },
  'MIN-06': { sector: 'Carrières, mines et fer', name: 'Matériaux minéraux et céramiques', start: 'Extraction et préparation de l’argile', stages: {
    2: { name: 'Briqueterie et cuisson' },
  } },
  'OUT-01': { sector: 'Outils', name: 'Outils traditionnels et métalliques', start: 'Forge et outils traditionnels', stages: {
    2: { name: 'Outils en fonte' },
    3: { name: 'Étampes et gabarits' },
    4: { name: 'Récupération des chutes' },
  } },
};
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
// Conditions propres à une amélioration, en plus des prérequis et du stade d'avant : `ok` se lit dans l'état de la partie
const TECH_NEEDS = {
  plough: { text: 'un ranch en service dans le pays (des bœufs)', ok: () => state.facilities.some(f => f.type === 'ranch' && !f.ruin && f.herd > 0) },
};
