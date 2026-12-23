'use strict';
// Rasi – données de construction : réglages des bâtiments par nature (BUILDING), calculés une fois au chargement.


// Bâtiment et niveaux (design v3 « Agrandir un site », validé ; docs/V3_CHOIX_FONDATEURS.md). C = coût du gabarit d'avant,
// parc de stockage des sites primaires compris (matériaux au prix mondial, travail aux salaires). Un site neuf est un bâtiment
// prévu pour 10 niveaux (building × C) ; un niveau (+50 % de postes ; +300 t pour un entrepôt ou des docks) coûte un prix fixe
// (level × C) ; au-delà, une extension de 5 places coûte la moitié du bâtiment (extensionShare). Réglage : un site monté au
// niveau 5 coûte au total environ 60 % de la règle d'avant (C + 0,6 × C × niveau atteint, à chaque niveau).
// Compositions en valeur : wages = salaires, répartis entre qualifications comme dans le gabarit ; stone = la pierre du bâtiment,
// écrite en calcaire et convertie selon la case (stone ci-dessous) ; 'template' = la composition du gabarit lui-même. À ajuster en jouant.
const BUILDING = {
  size: 10,                  // un bâtiment est prévu pour 10 niveaux (EXPAND.maxLevelByType, WAREHOUSE_EXPAND.maxLevel)
  levelCostFrom: 10, levelCostStep: 0.1, // lot V4I-1 (point 5) : à partir du niveau 10, chaque niveau d'un site de production coûte 10 % de plus que le précédent (matériaux, main-d'œuvre, durée)
  extensionPlaces: 5,        // une extension ajoute 5 places (niveaux 11 à 15, puis 16 à 20…)
  extensionShare: 0.5,       // une extension coûte la moitié du bâtiment (matériaux et travail)
  maxMonths: 5,              // un site neuf prend au plus environ 5 mois : l'équipe grandit un peu s'il le faut
  // La pierre dépend de la nature du chantier, jamais du lieu : un bâtiment (ateliers, entrepôts, avec leurs niveaux et extensions)
  // se bâtit en briques, une infrastructure (ports, quais, docks, routes) en calcaire. Les chantiers sont écrits en calcaire ;
  // pour un bâtiment, il devient des briques à valeur égale (prix mondial : 1 t de calcaire, 5, vaut 1/6 de millier de briques, 30).
  stone: { building: 'bricks', infrastructure: 'limestone' },
  natures: {
    land:      { name: 'Terre', types: ['logging', 'palm', 'farm', 'ranch'], building: 1.5, buildMix: { wages: 0.6, rawWood: 0.15, sawnWood: 0.1, tools: 0.15 },
                 level: 0.68, levelMix: { wages: 0.4, sawnWood: 0.3, tools: 0.3 } },          // défricher, planter
    mine:      { name: 'Carrières et mines', types: ['quarry', 'clayPit', 'ironMine', 'coalMine'], building: 2.5, buildMix: { wages: 0.6, rawWood: 0.15, sawnWood: 0.15, tools: 0.1 },
                 level: 0.72, levelMix: { wages: 0.3, sawnWood: 0.4, tools: 0.3 } },          // dix ouvriers de plus : étais, front de taille
    workshop:  { name: 'Ateliers', types: ['sawpit', 'charcoal', 'brickworks', 'bloomery', 'toolworks', 'cartwright', 'soapworks', 'slaughterhouse', 'dairyWorks', 'oilMill'], stone: 'bricks', building: 3, buildMix: { wages: 0.45, stone: 0.25, sawnWood: 0.2, tools: 0.1 },
                 level: 0.3, levelMix: { wages: 0.1, sawnWood: 0.5, tools: 0.4 } },          // établis, hangars
    fishery:   { name: 'Pêcheries', types: ['fishery'], building: 1.5, buildMix: { wages: 0.4, sawnWood: 0.4, rawWood: 0.2 },
                 level: 0.68, levelMix: { wages: 0.1, sawnWood: 0.6, tools: 0.3 } },          // débarcadère, séchoirs ; la barque
    warehouse: { name: 'Entrepôts et docks', types: ['warehouse', ...RESERVE_STORE_TYPES], stone: 'bricks', building: 2, buildMix: 'template',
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
      const g = k === 'stone' ? BUILDING.stone.infrastructure : k; // la pierre, écrite en calcaire ; les bâtiments la prennent en briques (stoneSpec)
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
    P.stoneSwap = true; // chantier de bâtiment : sa pierre suit sa nature (briques pour un bâtiment, calcaire pour une infrastructure)
    if (n.stone) P.stoneKind = n.stone;
    P.levelSpec = compose(P, n.level * C, n.levelMix, false);
    P.extensionSpec = { materials: Object.fromEntries(Object.entries(build.materials).map(([g, q]) => [g, Math.ceil(q * BUILDING.extensionShare - 1e-9)])),
      labor: Object.fromEntries(Object.entries(build.labor).map(([q, l]) => [q, { monthMen: halfUp(l.monthMen * BUILDING.extensionShare), max: l.max }])) };
    P.materials = build.materials; P.labor = build.labor;
  }
}
