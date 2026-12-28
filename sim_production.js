'use strict';
// Rasi – production locale : sites en régie, ateliers et intrants, tampons, forêts, emprises, production hebdomadaire.


// ================= Production locale (exploitations en régie) =================
const facilityById = id => byId(state.facilities, id);
// Lot R5 : le bien principal d'un site, les autres biens qu'il
// vend (le bétail du ranch, les peaux de l'abattoir), et tous les biens qu'un type de site peut vendre
const siteGood = f => FACILITIES[f.type].output;
const goodsOfType = t => [FACILITIES[t].output, ...(FACILITIES[t].also || [])];
const siteGoods = f => [siteGood(f), ...(FACILITIES[f.type].also || [])];
const typesOf = g => Object.keys(FACILITIES).filter(t => goodsOfType(t).includes(g));
const siteOut = (f, g) => siteGood(f) === g ? (f.lastOutput || 0) : ((f.lastAlso || {})[g] || 0); // production de la semaine d'un site, pour un bien
const ranchCapacity = f => RANCH.density * (f.techs && Object.keys(f.techs).length ? techEffects(f).density : 1) * siteHa('ranch', f.level || 1); // lot BV4-6 : têtes par hectare des recherches d'élevage
// Intrants d'un atelier : { bien: quantité par unité produite } (la charbonnerie, le bas fourneau, la forge, la briqueterie…)
const inputsBase = def => def.inputs || (def.input ? { [def.input]: def.inputPerOutput } : {});
// f : le site, s'il compte ; un site passé au charbon minéral (f.coal) en brûle à la place de son ancien combustible
const coalRecipe = {};
function inputsOf(def, f) {
  const B = inputsBase(def); if (!f || !f.coal || !COAL.swap[f.type]) return B;
  if (!coalRecipe[f.type]) { const o = COAL.swap[f.type], R = { ...B, coal: B[o] * COAL.per[o] }; delete R[o]; coalRecipe[f.type] = R; }
  return coalRecipe[f.type];
}
// Le charbon minéral se trouve-t-il ? Une mine du pays, ou un pays voisin qui en vend
const coalAround = () => localOutput('coal') > 0 || Object.keys(MARKETS).some(c => ((MARKETS[c].sells || {}).coal || [])[1] > 0 && ROUTES[c] && routeOpen(c));
// Le palier d'un site : le plus haut stade des améliorations posées chez lui
const siteStage = f => Object.keys(f.techs || {}).reduce((n, k) => Math.max(n, (TECHS[k] || {}).stage || 1), 1);
// Un combustible face au charbon : prix du charbon à chaleur égale ÷ prix de l'ancien
const coalRatio = old => marketPrice('coal') * COAL.per[old] / Math.max(1e-9, marketPrice(old));
function coalWeek() {
  const ok = coalAround(); let wait = 0;
  for (const f of state.facilities) {
    const old = COAL.swap[f.type]; if (!old || f.ruin) continue;
    const d = depotById(f.depotId);
    if (f.coal) {
      f.coalMiss = d && inputStock(f, 'coal', d) < 1e-6 && (f.noInputWeeks || 0) > 0 ? (f.coalMiss || 0) + 1 : 0;
      if (f.coalMiss >= COAL.missWeeks) { f.coalNo = state.day + COAL.retryDays; f.coal = false; f.coalMiss = 0; addLog(`${facilityName(f)} revient au ${GOODS[old].name.toLowerCase()} : le charbon minéral manque.`); }
      continue;
    }
    // Au palier 5, il commande sa grille et son premier mois de charbon ; il change de feu quand les deux sont là, et attend un an après une panne
    const month = siteOutputMonth(FACILITIES[f.type], f.wanted) * (inputsBase(FACILITIES[f.type])[old] || 0) * COAL.per[old], want = ok && !(f.coalNo > state.day) && month > 0 && siteStage(f) >= COAL.stage; if (!want) { delete f.hearth; delete f.coalFirst; continue; }
    f.coalFirst = month; wait++; if (!d || inputStock(f, 'coal', d) < month * 0.8) { f.hearth = Math.max(0, (f.level || 1) - (f.grate || 0)); continue; }
    if (f.grate >= (f.level || 1)) { f.coal = true; delete f.coalFirst; continue; }
    f.hearth = Math.max(1, (f.level || 1) - (f.grate || 0)); // sa grille : les caisses d'outils à recevoir (siteSpecs)
    const ent = entOf(f);
    if (d && ent && inputStock(f, 'tools', d) >= f.hearth) { d.stock.tools -= f.hearth; useInput(f, ent, 'tools', f.hearth, 'wear', d); f.grate = f.level || 1; delete f.hearth; delete f.coalFirst; f.coal = true; addLog(`${facilityName(f)} passe du ${GOODS[old].name.toLowerCase()} au charbon minéral : son métier est au palier ${COAL.stage}.`); }
  }
  if (wait && !(localOutput('coal') > 0) && regimeOf('coal') === 'closed' && !(state.coalSaid > state.day)) { state.coalSaid = state.day + 365; addLog(`${fmtP(wait)} site${wait > 1 ? 's' : ''} au palier ${COAL.stage} attend${wait > 1 ? 'ent' : ''} du charbon minéral pour changer de feu : aucune mine n’en sort, et son importation est fermée (Commerce, politique commerciale).`); }
}
const isWorkshop = def => !!def.crew;
const crewsOf = (def, staff) => Math.min(...Object.keys(def.crew).map(q => (staff[q] || 0) / def.crew[q]));
const siteOutputMonth = (def, staff = def.start) => isWorkshop(def) ? def.crewOutputMonth * crewsOf(def, staff) : def.perWorkerMonth * (staff.N || 0);
const facilitiesAt = c => state.facilities.filter(f => f.x === c.x && f.y === c.y);
const facilityName = f => `${f.ruin ? 'Friche : ' + FACILITIES[f.type].name.toLowerCase() : FACILITIES[f.type].name} ${dePlace(cellAt(f.x, f.y), siteRank(f))}`; // « Pêcherie d’Uzola (E16) », « Pêcherie d’Uzola 2 (E16) »
// Le rang d'un site parmi ceux du même métier sur la même case, du plus ancien au plus récent ; le premier n'en porte pas
const siteRank = f => { let n = 1; for (const x of state.facilities) if (x !== f && x.type === f.type && x.x === f.x && x.y === f.y && x.id < f.id) n++; return n > 1 ? ' ' + n : ''; };
// Postes d'un site selon son niveau d'agrandissement
// Lot R6 : les sites n'ont plus de Q permanent ; les contremaîtres (Q) viennent au-delà de FOREMAN.free ouvriers N, leur nombre possible suit
// l'effectif maximal en N du site. Les postes d'un site : ses qualifications (N) plus les contremaîtres.
const staffKeys = def => (def.max.Q === undefined ? [...Object.keys(def.max), 'Q'] : Object.keys(def.max));
const foremanCap = f => Math.max(0, Math.ceil((maxOf(f, 'N') - FOREMAN.free) / FOREMAN.span - 1e-9));
const maxOf = (f, q) => FACILITIES[f.type].max[q] === undefined ? (q === 'Q' ? foremanCap(f) : 0) : landCap(f, q, rawPosts(f, q));
// Facteur d'encadrement : bonus de management au prorata des N encadrés, moins 1 % par N non encadré au-delà du seuil (au plus 50 %)
const supervisionFactor = (n, q) => n < 1 ? 1
  : 1 + FOREMAN.bonus * Math.min(1, q * FOREMAN.span / n) - Math.min(FOREMAN.floor, FOREMAN.lossPerN * Math.max(0, n - FOREMAN.free - q * FOREMAN.span));
const foremanFactor = f => supervisionFactor(f.workers.N || 0, f.workers.Q || 0);
const unsupervised = f => Math.max(0, (f.workers.N || 0) - FOREMAN.free - (f.workers.Q || 0) * FOREMAN.span);
// Correctif du 1er décembre : en effectif fixe (État entrepreneur), les contremaîtres suivent les N, assez pour les encadrer tous
const foremenFor = (f, n) => Math.min(maxOf(f, 'Q'), Math.max(0, Math.ceil((n - FOREMAN.free) / FOREMAN.span - 1e-9)));
const foremenFollow = f => FACILITIES[f.type].max.Q === undefined && !f.firm && staffMode(f) !== 'auto';
const TEMPLATE_OF = {}; // trouvé une fois, gardé : la liste des projets ne change pas en cours de partie
const facilityTemplate = type => TEMPLATE_OF[type] || (TEMPLATE_OF[type] = Object.keys(PROJECTS).find(k => PROJECTS[k].effect && PROJECTS[k].effect.facility === type));
// Postes d'un site à un niveau donné, avant le plafond de la terre
// Lot BV4-6 : les recherches de main-d'œuvre divisent les postes N du site par leur facteur (laborFactor, au rendement de la pratique) ;
// la production par ouvrier est multipliée d'autant (techEffects). Lot V4I-1 : un demi-poste s'arrondit vers le haut (55 ÷ 2 = 28), pour que la production
// du site ne passe jamais sous son niveau d'avant pendant l'adaptation.
const levelShare = t => MINE_ORE[t] ? EXPAND.mineLevel : EXPAND.perLevel; // ce qu'un niveau de plus ajoute aux postes de départ
const rawPosts = (f, q, lvl = f.level || 1) => {
  const n = Math.round(FACILITIES[f.type].max[q] * (1 + levelShare(f.type) * (lvl - 1)));
  return q === 'N' && n > 0 ? Math.max(1, Math.ceil(n / laborFactor(f) - 1e-6)) : n;
};
// Un site sans emprise (forêt, palmeraie) est borné par la terre de sa case : la palmeraie par ses cueilleurs possibles, la forêt
// par les bûcherons qu'elle nourrit durablement (rotation de 30 ans) ; les sites d'une même case se partagent la terre
// Forêt qu'on peut couper : ce qui n'est pas en réserve (choix fondateur des forêts, Agriculture)
// Lot R13a : la règle forestière (réserves, coupes réglées) n'existe que dans une case couverte par un poste de gardes forestiers
const forestProtectedAt = c => forestRuleHeld(c) ? fxA('forestProtected') : 0;
const cuttableHa = c => Math.max(0, forestHa(c) - forestProtectedAt(c) * forestHa0(c));
// Coupe durable : en coupes réglées (politique) ou avec la Sylviculture (recherche), une exploitation ne grandit pas au-delà de ce
// que la forêt rend sur sa rotation ; en exploitation libre, tant qu'il reste de quoi couper un an au nouveau niveau (on peut raser la case)
const forestPolicy = f => hasRegrowth(f) ? 'silviculture' : chosenOption('agriculture', 'forets') === 'reglees' && forestRuleHeld(cellOf(f)) ? 'reglees' : 'libre';
function landPostsN(f) {
  if (f.type !== 'palm' && f.type !== 'logging') return Infinity;
  const c = cellOf(f), others = state.facilities.filter(x => x !== f && x.type === f.type && !x.ruin && x.x === f.x && x.y === f.y).reduce((t, x) => t + rawPosts(x, 'N'), 0);
  if (f.type === 'palm') return palmMaxWorkers(c) / laborFactor(f) - others;
  const years = forestPolicy(f) === 'libre' ? EXPAND.forestMinYears : forestRotation(f);
  return Math.floor(cuttableHa(c) / years / Math.max(1e-9, haPerLogger(f))) - others;
}
// Le niveau suivant ne sert que si le niveau actuel n'a pas déjà tous les postes que la terre permet (null s'il sert, sinon pourquoi)
function landLevelBlock(f, lvl = f.level || 1) {
  const cap = landPostsN(f);
  if (rawPosts(f, 'N', lvl) < cap) return null;
  if (f.type === 'palm') return `La palmeraie de la case (${fmt(palmHa(cellOf(f)))} ha) ne fait vivre que ${fmt(Math.max(0, cap))} cueilleurs pour ce site : il les a déjà.`;
  const c = cellOf(f), pol = forestPolicy(f), ha = `${fmt(cuttableHa(c))} ha${fxA('forestProtected') ? ' hors réserve' : ''}`;
  return pol === 'libre' ? `La forêt qui reste sur la case (${ha}) ne donnerait plus un an de coupe à d’autres bûcherons : ce site en a déjà ${fmt(rawPosts(f, 'N', lvl))}.`
    : `La forêt de la case (${ha}) ne rend durablement que ${fmt(Math.max(0, cap))} bûcherons pour ce site (rotation de ${fmt(forestRotation(f))} ans, ${pol === 'reglees' ? 'coupes réglées' : 'sylviculture'}) : il les a déjà.`;
}
// Niveau maximal d'un type de site (EXPAND.maxLevelByType) ; un site sur gisement ne dépasse pas non plus ce que la taille du gisement permet
const typeMaxLevel = t => EXPAND.maxLevelByType[t] ?? EXPAND.maxLevel;
const depositMaxLevel = f => MINE_ORE[f.type] ? (f.level || 1) + depositRoom(f) : Infinity; // les niveaux encore libres du gisement, ou de sa concession (sim_prospection.js)
// Taille du bâtiment (design v3) : prévu pour 10 niveaux (typeMaxLevel), 5 places de plus par extension bâtie (f.ext)
const buildingSize = f => typeMaxLevel(f.type) + BUILDING.extensionPlaces * (f.ext || 0);
const siteMaxLevel = f => Math.min(buildingSize(f), depositMaxLevel(f));
// Entrepôts et docks d'un port : le même bâtiment de 10 niveaux (docks : 1 + agrandissements), 5 de plus par extension (w.ext)
const whLevel = w => isPortDepot(w) ? (w.annexes || 0) + 1 : w.level || 1;
const whBuildingSize = w => WAREHOUSE_EXPAND.maxLevel + BUILDING.extensionPlaces * (w.ext || 0);
// Un chantier (matériaux et travail) : son coût aux prix de la Société nationale et aux salaires, sa durée minimale en mois
const specCost = s => Object.entries(s.materials).reduce((t, [m, q]) => t + q * sndPrice(m), 0) + Object.entries(s.labor).reduce((t, [q, l]) => t + l.monthMen * WAGES[q], 0);
const specMonths = s => Math.max(0, ...Object.values(s.labor).map(l => l.monthMen / Math.max(1, l.max)));
// Lot V4I-1 (point 5) : le niveau n d'un site de production coûte la fiche d'un niveau × 1,1^(n − 10) à partir du niveau 10 (1,6 au niveau 15, 2,6 au 20, 4,3 au 25) ;
// un seul calcul pour le chantier, les choix d'investissement, les textes, la valeur de reprise et l'amortissement. L'extension et les entrepôts ne changent pas.
const levelCostFactor = n => Math.pow(1 + BUILDING.levelCostStep, Math.max(0, n - BUILDING.levelCostFrom));
function levelSpecAt(f, n = (f.level || 1) + 1) { // la fiche (avant conversion en pierre) du niveau n du site f
  const t = PROJECTS[facilityTemplate(f.type)].levelSpec, k = levelCostFactor(n);
  if (k === 1) return t;
  const labor = JSON.parse(JSON.stringify(t.labor));
  for (const q in labor) labor[q].monthMen *= k; // plus de travail pour la même équipe : la durée monte du même facteur
  return { ...t, materials: Object.fromEntries(Object.entries(t.materials).map(([g, v]) => [g, v * k])), labor };
}
const levelsCostOf = (f, upTo = f.level || 1, c = null) => { let t = 0; for (let n = 2; n <= upTo; n++) { const s = levelSpecAt(f, n); t += specCost(c ? stoneSpec(s, c) : s); } return t; }; // ce que les niveaux 2 à upTo ont coûté
const cloneSpec = s => ({ materials: { ...s.materials }, labor: JSON.parse(JSON.stringify(s.labor)) });
// La pierre suit la nature du chantier, jamais le lieu : un bâtiment (ateliers, entrepôts) se bâtit en briques, une infrastructure
// (ports, quais, docks, routes) en calcaire. Les chantiers sont écrits en calcaire, converti à valeur égale au prix mondial.
const stoneOfType = type => (PROJECTS[type] && PROJECTS[type].stoneKind) || BUILDING.stone.infrastructure;
const stoneOfFacility = f => stoneOfType(facilityTemplate(f.type));
const stoneOfDepot = w => isPortDepot(w) ? BUILDING.stone.infrastructure : BUILDING.stone.building; // les docks d'un port : calcaire
function stoneSpec(s, kind) {
  const out = cloneSpec(s), rock = BUILDING.stone.infrastructure, q = out.materials[rock] || 0;
  if (!q || kind === rock) { out.materials = mortarNow(addMortar(out.materials)); return out; }
  delete out.materials[rock];
  out.materials[kind] = (out.materials[kind] || 0) + Math.ceil(q * GOODS[rock].importPrice / GOODS[kind].importPrice - 1e-9);
  out.materials = mortarNow(addMortar(out.materials));
  return out;
}
// Le mortier (26 décembre 2026) : la chaux d'une fiche devient du ciment quand le pays l'a adopté (state.cement)
function mortarNow(M, whole = true) { if (!state.cement || !(M.lime > 0)) return M; const { lime, ...R } = M, q = lime * MORTAR.cement; return { ...R, cement: (R.cement || 0) + (whole ? Math.ceil(q - 1e-9) : q) }; }
const brickHome = () => mortarNow(HOUSING.durable.perPlace, false); // une place en briques, avec le mortier du jour
const cementRatio = () => marketPrice('cement') * MORTAR.cement / Math.max(1e-9, marketPrice('lime'));
function mortarWeek() {
  const made = localOutput('cement') > 0; state.cementMiss = made ? 0 : (state.cementMiss || 0) + 1; const r = cementRatio();
  const long = state.day - (state.cementDay ?? -1e9) >= MORTAR.keepDays; // le mortier du pays tient au moins un an, sauf si le ciment manque
  if (!state.cement && long && made && techDone('limeCement') && r < MORTAR.switchAt) { state.cement = true; state.cementDay = state.day; addLog('Les chantiers neufs passent au ciment : une tonne en remplace deux de chaux, et elle revient moins cher.'); }
  else if (state.cement && (long && r > MORTAR.backAt || state.cementMiss >= MORTAR.missWeeks)) { addLog(`Les chantiers neufs reviennent à la chaux : le ciment ${state.cementMiss >= MORTAR.missWeeks ? 'manque' : 'coûte trop cher'}.`); state.cement = false; state.cementDay = state.day; }
}
// La pierre d'un chantier de bâtiment qui n'est pas encore commandé (brouillon, programme) : p.stoneT garde son calcaire d'origine
function projectStone(p) {
  if (p.warehouseId) { const w = depotById(p.warehouseId); return w ? stoneOfDepot(w) : BUILDING.stone.building; }
  if (p.facilityId) { const f = facilityById(p.facilityId); return f ? stoneOfFacility(f) : BUILDING.stone.infrastructure; }
  return stoneOfType(p.type);
}
function placeStone(p) {
  if (!p || p.stoneT === undefined || !['draft', 'planned'].includes(p.status)) return;
  const { building, infrastructure } = BUILDING.stone, m = { ...p.materials };
  delete m[infrastructure]; delete m[building]; delete m.lime; delete m.cement;
  if (p.stoneT > 0) m[infrastructure] = p.stoneT;
  p.materials = stoneSpec({ materials: m, labor: {} }, projectStone(p)).materials;
  p.consumed = Object.fromEntries(Object.keys(p.materials).map(g => [g, (p.consumed || {})[g] || 0]));
}
// Ce qui vient ensuite pour un site : un niveau (prix fixe), une extension quand le bâtiment est plein, ou rien (et pourquoi)
function nextGrowth(f) {
  const lvl = f.level || 1, tpl = PROJECTS[facilityTemplate(f.type)], size = buildingSize(f);
  if (lvl >= depositMaxLevel(f)) return { why: depositFull(f) };
  { const why = landLevelBlock(f, lvl); if (why) return { why }; }
  { const extra = siteHa(f.type, lvl + 1) - siteHa(f.type, lvl); if (extra > freeHa(cellOf(f)) + 1e-9) return { why: `Pas assez de terre libre pour agrandir : ${fmt(freeHa(cellOf(f)))} ha libres, il en faut ${fmt(extra)}.` }; }
  if (lvl >= size) return { kind: 'extension', base: tpl.extensionSpec, spec: stoneSpec(tpl.extensionSpec, stoneOfFacility(f)), name: `Extension : ${facilityName(f)} (niveaux ${fmt(size + 1)} à ${fmt(size + BUILDING.extensionPlaces)})` };
  const lvSpec = levelSpecAt(f, lvl + 1);
  return { kind: 'level', base: lvSpec, spec: nextLevelSpec(f), name: `Agrandissement : ${facilityName(f)} (niveau ${fmt(lvl + 1)})` };
}
// Le niveau suivant tel qu'il sera bâti, équipement des recherches compris : un seul prix pour l'estimer et pour le payer
const nextLevelSpec = f => withEquip(f, stoneSpec(levelSpecAt(f), stoneOfFacility(f)));
// Lot V4I-1 : un niveau de plus porte l'équipement de ses recherches adoptées (les outils, et les bœufs de la charrue)
function withEquip(f, spec) {
  const s = cloneSpec(spec);
  for (const k of Object.keys(f.techs || {})) {
    if (machineOf(k)) s.materials.machines = (s.materials.machines || 0) + 1; else if (equipOf(k) > 0) s.materials.tools = (s.materials.tools || 0) + equipOf(k);
    for (const [g, n] of Object.entries(TECHS[k].equipGoods || {})) s.materials[g] = (s.materials[g] || 0) + n;
  }
  return s;
}
function warehouseGrowth(w) {
  const lvl = whLevel(w), size = whBuildingSize(w), tpl = PROJECTS.warehouse, docks = isPortDepot(w);
  if (lvl >= size) return { kind: 'extension', base: tpl.extensionSpec, spec: stoneSpec(tpl.extensionSpec, stoneOfDepot(w)), name: docks ? `Extension des docks : ${w.name} (${fmt(BUILDING.extensionPlaces)} agrandissements de plus)` : `Extension : ${w.name} (niveaux ${fmt(size + 1)} à ${fmt(size + BUILDING.extensionPlaces)})` };
  return { kind: 'level', base: tpl.levelSpec, spec: stoneSpec(tpl.levelSpec, stoneOfDepot(w)), name: docks ? `Agrandissement des docks : ${w.name} (+${fmt(WAREHOUSE.capacityT)} t)` : `Agrandissement : ${w.name} (niveau ${fmt(lvl + 1)})` };
}
// Le chantier d'agrandissement d'un entrepôt ou des docks (niveau, ou extension si le bâtiment est plein), sans le lancer
function warehouseGrowthRecord(w) {
  const g = warehouseGrowth(w);
  return { type: 'expand', name: g.name, ministry: PROJECTS.warehouse.ministry, x: w.x, y: w.y, ...cloneSpec(g.spec), stoneT: g.base.materials[BUILDING.stone.infrastructure] || 0, warehouseId: w.id, ...(g.kind === 'extension' ? { extension: true } : {}) };
}
// Lot V4-L1 : bâtir un quai de plus sur le port même (en bois ou en pierre) : un chantier des Transports, borné par la côte de la case
function expandPort(P, kind = 'wood', redo, by) { // by : qui paie, si ce n'est pas la caisse du port (l'Agence de commercialisation)
  // redo : le quai à refaire en pierre sur place, 'wild' ou son rang
  const d = depotById(P.depotId), type = kind === 'stone' ? 'port' : kind === 'wild' ? 'wildQuay' : 'jetty', tpl = PROJECTS[type];
  if (redo !== undefined ? redo === 'wild' ? !portWild(P) : (P.mat || [])[redo] !== 'w' : false) return 'Ce quai est déjà en pierre.';
  if (redo === undefined && portQuays(P) >= quayLimit(P)) return `La côte de cette case ne permet pas d’autre quai (${fmt(quayLimit(P))} au plus).`;
  if (state.projects.some(p => ['port', 'jetty', 'wildQuay'].includes(p.type) && p.x === d.x && p.y === d.y && ['active', 'queued', 'planned'].includes(p.status))) return 'Un quai est déjà en chantier ici.';
  const p = newProjectRecord({ type, ...(redo === undefined ? {} : { redo }), name: `${redo === undefined ? tpl.name : 'Quai refait en pierre'} : ${d.name}`, ministry: tpl.ministry, x: d.x, y: d.y, ownerPay: by || 'port:' + P.depotId, // le quai se bâtit sur la caisse de l'autorité portuaire

    materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) });
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}
// Changer la spécialisation d'un quai en pierre (28 décembre 2026) : un chantier de l'autorité du port, un seul à la fois ; le quai tourne au débit de base pendant les travaux
function equipPort(P, cat, i, by) {
  const d = depotById(P.depotId), tpl = PROJECTS.quayGear, c = QUAY_CATS[cat];
  if (!c) return 'Catégorie inconnue.';
  if ((P.mat || [])[i] !== 's') return 'Seul un quai en pierre se spécialise.';
  if (P.cats[i] === cat) return 'Ce quai fait déjà ce métier.';
  if (quayGearBusy(P)) return 'Un équipement est déjà en chantier ici.';
  const p = newProjectRecord({ type: 'quayGear', gear: cat, quay: i, ownerPay: by || 'port:' + P.depotId, name: `${tpl.name} (${c.name.toLowerCase()}) : ${d.name}`, ministry: tpl.ministry, x: d.x, y: d.y,
    materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) });
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}
// Agrandir un entrepôt ou les docks : un niveau à prix fixe (BUILDING), une extension de 5 places au-delà de 10 ; la capacité de départ s'ajoute à chaque niveau
function expandWarehouse(w) {
  if (postByDepot(w)) return 'Un poste juxtaposé s’agrandit depuis la table des routes (Commerce).';
  if (state.projects.some(p => p.type === 'expand' && p.warehouseId === w.id && ['active', 'queued'].includes(p.status))) return 'Un agrandissement de cet entrepôt est déjà en cours.';
  const key = warehouseOwnerKey(w);
  const p = newProjectRecord({ ...warehouseGrowthRecord(w), ...(key ? { ownerPay: key } : {}) }); // l'agrandissement est payé par le propriétaire de l'entrepôt (l'État ne bâtit plus d'entrepôt) ; un niveau à prix fixe, ou une extension de 5 places si le bâtiment est plein
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}
// Chantier d'agrandissement (design v3) : un niveau à prix fixe (PROJECTS[type].levelSpec) ; bâtiment plein, une extension de
// 5 places (extensionSpec, la moitié du bâtiment) ; le gisement, la forêt, la palmeraie et la terre libre bornent toujours
// byEnt : l'entreprise publique agrandit elle-même, sur ses bénéfices (doctrine mixte, programme d'expansion) ; sinon c'est l'État
function createExpansion(f, byEnt = false) {
  const lvl = f.level || 1;
  if (!f.firm && !byEnt && fxS('entDoctrine') === 'mixte') return 'Doctrine industrielle (Économie), mixte : ce sont les entreprises publiques qui montent leurs sites de niveau, sur leurs bénéfices ; vous pouvez bâtir de nouveaux sites (catalogue des chantiers) et fixer le plancher d’effectif.';
  if (!f.firm && !fxS('publicLevels', true)) return 'Doctrine industrielle (Économie), initiative privée : les sites publics ne grandissent plus.';
  if (state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && ['active', 'queued'].includes(p.status))) return 'Un agrandissement de ce site est déjà en cours.';
  const g = nextGrowth(f);
  if (!g.kind) return g.why;
  const tpl = PROJECTS[facilityTemplate(f.type)];
  const p = newProjectRecord({ type: 'expand', name: g.name, ministry: tpl.ministry, x: f.x, y: f.y, ...cloneSpec(g.spec), stoneT: g.base.materials[BUILDING.stone.infrastructure] || 0, facilityId: f.id, ...(g.kind === 'extension' ? { extension: true } : {}) });
  if (f.firm) { p.private = true; p.firmId = f.firm; p.name += ' (privé)'; }
  else if (byEnt) p.entType = entKeyOf(f); // lot R14b : le chantier est celui de l'entreprise dès sa création, jamais dans la file des Travaux publics
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); return err; }
  return null;
}

// Le chantier achevé devient une exploitation : son dépôt garde ce qui reste du chantier
function openFacility(p, type) {
  const def = FACILITIES[type];
  for (const r of friches().filter(x => x.type === type && x.x === p.x && x.y === p.y)) removeFacility(r); // la friche est déblayée
  const d = depotById(p.depotId);
  const f = { id: state.nextId++, type, x: p.x, y: p.y, depotId: d.id, wanted: { ...def.start }, workers: {}, lastOutput: 0, totalOutput: 0, blockers: [], openDay: state.day,
    staffMin: 0 };
  if (def.special === 'ranch') { f.herd = 0; f.herdOrder = { qty: RANCH.startHerd, day: state.day }; orderStartHerd(f); } // le cheptel de départ s'importe // plancher de l'État : aucun tant que le joueur n'en fixe pas (l'effectif de départ bloquait toute baisse, d'où la crise des vivres)
  for (const q of staffKeys(def)) f.workers[q] = 0;
  // Le dépôt du port garde son nom ; un dépôt partagé par plusieurs exploitations prend un nom commun
  const shared = state.facilities.some(o => o.depotId === d.id);
  if (d.id !== state.port.depotId && d.id !== (state.border || {}).depotId) d.name = shared ? `Exploitations ${dePlace(cellOf(f))}` : facilityName(f);
  state.facilities.push(f);
  adoptStandards(f); // lot V4I-1 : les recherches du standard du pays, à pratique 1
  const comp = siteHa(type) * fxA('compensationPerHa'); // régime foncier (Intérieur) : indemnité aux cultivateurs, par hectare d'emprise
  if (comp > 0) { if (p.firmId) { const x = firmById(p.firmId); x.cash -= comp; txn(x, 'land', -comp, '', 0, 'occupants des terres'); toHH('profits', comp, 'compensation'); } else state.pendingOther += comp;
    addLog(`${facilityName(f)} : ${fmt(comp)} d’indemnités versées aux occupants des terres.`); }
  if (p.firmId) {
    const firm = firmById(p.firmId);
    f.firm = firm.firmId || firm.id;
    if (MINE_ORE[type]) grantOpen(f, firm, p.grant);
    if (firm.profile) { (firm.plants = firm.plants || []).push(f.id); addLog(`${firm.name} ouvre ${FACILITIES[type].name.toLowerCase()} ${atCell(f)}, intégrée à sa chaîne.`); return; } // une usine d'un conglomérat (12 décembre 2026)
    firm.facilityId = f.id;
    // Mise en service : les échéances du prêt et le décompte des mois de pertes commencent. Un ranch attend son cheptel : sa période de grâce
    // ne commence qu'à l'arrivée des bêtes (receiveStartHerd), pas à la fin du chantier
    if (def.special === 'ranch') { firm.commissionedDay = null; firm.loanStartDay = null; firm.awaitHerd = true; }
    else { firm.commissionedDay = state.day; firm.loanStartDay = state.day; firm.loanPayment = privateMonthlyPayment(firm.loan); }
    firm.lossMonths = 0; firm.monthMargin = 0;
    addLog(`${firm.name} ouvre son site ${atCell(f)}, sur un prêt de l’épargne de ${fmt(firm.loan)}.`);
    return;
  }
  // L'entreprise publique du thème reçoit du Trésor son fonds de roulement : trois mois de salaires du site
  const co = isGroup(p.entType) && state.enterprises[p.entType] ? p.entType : null, key = co || type, ent = enterpriseFor(key); // le site bâti par une société de district est à elle
  if (co) { f.co = co; groupRefresh(co); }
  const capital = Object.entries(def.start).reduce((s, [q, n]) => s + n * WAGES[q], 0) * ENTERPRISE.capitalMonths;
  stateBrings(key, capital + (p.entType ? 0 : p.spent || siteWorth(f)), true); // une société mixte : le site bâti par l'État se paie en actions
  ent.cash += capital; txn(ent, 'recap', capital, '', 0, 'Trésor');
  ent.capital += capital;
  if (p.agency && agencyById(p.agency)) { agencyById(p.agency).cash -= capital; agencySpent(agencyById(p.agency), capital); } else if (ent.works && worksOffice()) { worksOffice().cash -= capital; txn(worksOffice(), 'put', -capital, '', 0, facilityName(f)); } else state.pendingCapital += capital;
  addLog(`${facilityName(f)} ouverte, rattachée à l’entreprise ${ENTERPRISES[key].name} (capital versé par ${p.agency ? 'son agence' : ent.works ? 'l’Office de construction' : 'le Trésor'} : ${fmt(capital)}).`);
}
// Vocation d'un entrepôt (Transports › Entrepôts) : polyvalent ; collecte (il reçoit la production des sites, sans réserves) ;
// distribution (ses réserves servent chantiers, camps et ateliers ; il ne reçoit pas la production) ; dédié (les biens cochés seulement).
// Les besoins des chantiers, camps et ateliers installés dans l'entrepôt passent toujours. Un port suit sa propre vocation.
const whVocationOf = w => !w.vocation || w.vocation === 'collect' ? 'mixed' : w.vocation; // lot V4E : la collecte n'existe plus (la production reste sur le site)
const whAccepts = (w, g, kind) => { if (portAt(w)) return true; const v = whVocationOf(w);
  return v === 'mixed' || (v === 'collect' ? kind === 'output' : v === 'distrib' ? kind === 'reserve' : (w.goods || []).includes(g)); };
// Un entrepôt reçoit-il la production des sites ? Un port est un lieu de transit : il ne garde pas la production du pays,
// sauf un port pour un bien qu'un contrat ou un accord fera partir ; un entrepôt : selon sa vocation
const takesOutput = (w, g) => { const P = portAt(w); return P ? exportsGood(P, g) : whAccepts(w, g, 'output'); };
function setWarehouseVocation(id, vocation, good = null, on = true) {
  const w = depotById(id);
  if (!w || !w.warehouse || portAt(w)) return 'Cet entrepôt n’existe plus.';
  if (good) { const set = new Set(w.goods || []); if (on) set.add(good); else set.delete(good); w.goods = [...set]; }
  else w.vocation = WAREHOUSE_VOCATIONS[vocation] ? vocation : 'mixed';
  return null;
}
// Tampon d'un site primaire (SITE_BUFFER) : 3 mois de sa production à plein effectif, à son niveau
const bufferedSite = f => SITE_BUFFER.types.includes(f.type);
const siteBufferT = f => { const def = FACILITIES[f.type]; return SITE_BUFFER.months * def.perWorkerMonth * maxOf(f, 'N') * GOODS[def.output].tons; };
const depotBufferT = (d, g) => state.facilities.reduce((t, f) => t + (f.depotId === d.id && bufferedSite(f) && FACILITIES[f.type].output === g ? siteBufferT(f) : 0), 0);
// Stockage d'un site (SITE_STORAGE_T) : il ne compte que ce que les autres sites de son dépôt produisent (ni le tampon des sites
// primaires, ni les matériaux des chantiers)
const siteStockTons = d => { const fs = state.facilities.filter(f => f.depotId === d.id), out = new Set(fs.map(f => FACILITIES[f.type].output));
  for (const f of fs) if (bufferedSite(f)) out.delete(FACILITIES[f.type].output);
  return Object.entries(d.stock).reduce((t, [g, q]) => t + (out.has(g) && !GOODS[g].well ? Math.max(0, q) * GOODS[g].tons : 0), 0); };
// Où va la production : à l'entrepôt le plus proche qui a de la place ; si aucun n'en a, elle reste sur le site
// (stockage du site, puis arrêt) : un entrepôt plein refuse, il ne déborde plus
// Lot V4E : la production reste sur le site, qui est son entrepôt ; elle part sous contrat de la bourse, du site vers l'acheteur
function outputDestination(f, g = siteGood(f)) { return depotById(f.depotId); }

// Cheptel de départ d'un ranch (lot R5) : la Société nationale l'importe par mer (ou par la frontière), par la route la moins chère parmi les
// pays qui élèvent des bœufs dans leur profil (sinon Bahari) : prix mondial, fret (0,3 t par tête) et douane ; le ranch le paie à la livraison
// au prix de la Société (5 % de plus). Il voyage avec ses vivres (lot R5b : importQuote les compte dans le prix rendu).
function cattleRoute() {
  let best = null;
  for (const r in ROUTES) {
    if (!WORLD.land[r] || !landSells(r, 'cattle') || !routeOpen(r)) continue;
    const cost = (GOODS.cattle.importPrice * (sellsAt(r, 'cattle') || 1) + routeFreight(r) * GOODS.cattle.tons) * (1 + customsFor(r, 'cattle'));
    if (!best || cost < best.cost) best = { r, cost };
  }
  return best ? best.r : 'bahari';
}
const startHerdCost = () => importQuote('cattle', RANCH.startHerd, cattleRoute()).cost * (1 + DISTRIBUTION.margin);
// Lot V4-B6 : le cheptel de départ est une demande du ranch à la bourse (la Société l'importe pour son stock et l'offre) ; plus de commande directe
function orderStartHerd(f) {
  const o = f.herdOrder;
  if (!o || o.shipped) return;
  o.shipped = true; o.why = null;
}
// Le ranch a-t-il besoin d'argent ? Caisse sous sa trésorerie protégée, avance du Trésor en cours, ou (ranch privé) mensualité due
// La valeur d'actif d'une tête gardée sous le pré : chaque mois, son lait et son croît moins sa ration et son soigneur, sur sa vie restante,
// actualisés à 6 % l'an, plus sa viande à la réforme (options des fiches de décision, retenues le 13 décembre 2026)
function headAssetValue(f) {
  const R = SUPPLY_RULES, r = R.headDiscountYear / 12, n = R.headLifeMonths, tk = techEffects(f);
  const net = RANCH.milkPerHeadMonth * (tk.milk || 1) * marketPrice('milk') + RANCH.growthYear * (tk.growth || 1) / 12 * marketPrice('cattle')
    - RANCH.feed.perHeadMonth * marketPrice(RANCH.feed.good) - WAGES.N / RANCH.headsPerWorker;
  const annuity = (1 - Math.pow(1 + r, -n)) / r, meat = 130 * marketPrice('meat'); // une tête donne 130 kg de viande (abattoir)
  return Math.max(0, net) * annuity + meat * Math.pow(1 + r, -n);
}
function ranchNeedsCash(f, ent) {
  if (f.firm) return ent.cash < protectedCash(ent) || (!inGrace(ent) && !ent.awaitHerd && ent.cash < (ent.loanPayment || 0) + protectedCash(ent));
  return (ent.advance || 0) > 0 || ent.cash < entSafetyReserve(entKeyOf(f));
}
// Un ranch qui attend son cheptel : le bétail arrivé au port est amené par les charrettes (stockTargets) ; à l'arrivée, le ranch le paie
function receiveStartHerd(f, d, ent) {
  const o = f.herdOrder;
  if (!o || o.arrived) return;
  if (!o.shipped) { orderStartHerd(f); }
  if (o.shipped && ((f.paid && f.paid.cattle) || 0) >= o.qty - 1e-9) {
    const have = f.paid.cattle, paid = (f.paidCost.cattle || 0) * o.qty / have; // payé à l'arrivée du contrat de la bourse
    f.paid.cattle = have - o.qty; f.paidCost.cattle = Math.max(0, (f.paidCost.cattle || 0) - paid);
    d.stock.cattle = Math.max(0, (d.stock.cattle || 0) - o.qty);
    bookAdd(ent, 'herd', paid); // déjà débité de la caisse à l'arrivée du contrat
    f.herd = o.qty; f.herdCost = paid; f.herdDay = state.day; o.arrived = true; f.keepHerd = o.qty; f.herdStartMonth = o.qty;
    if (f.firm && ent.awaitHerd) { ent.awaitHerd = false; ent.commissionedDay = state.day; ent.loanStartDay = state.day; ent.graceUntil = state.day + Math.round(RANCH.graceMonths * 30.44); ent.loanPayment = privateMonthlyPayment(ent.loan, firmRate(ent), firmTerm(ent)); ent.lossMonths = 0; ent.monthMargin = 0; } // le prêt et la grâce commencent à l'arrivée du cheptel
    addLog(`${facilityName(f)} : le cheptel de départ (${fmt(o.qty)} têtes) est arrivé ; il a coûté ${fmt(paid)} (prix de la bourse).`);
    return;
  }
  f.blockers.push('cheptel de départ demandé à la bourse (la Société l’importe et l’offre) : ni lait ni croît');
}

// Lot R5 : les biens périssables (lait, régimes de palme) ne se gardent pas d'une semaine à l'autre. Au début de la production, ce qui
// était déjà en stock à la fin de la semaine dernière et n'a pas été pris est perdu ; à la fin de la semaine (après les achats des ménages : spoilMerchants), on relève ce qui reste. Les stocks des
// commerçants (le lait) sont perdus après les achats des ménages (spoilMerchants). La perte sort aussi des invendus de leur propriétaire.
const perishableGoods = () => Object.keys(GOODS).filter(g => GOODS[g].perishable);
function spoilStart() {
  const snap = state.perishSnap || {}, lost = {};
  for (const d of state.depots) for (const g of perishableGoods()) {
    // Ce qu'un atelier de la case a payé dans la semaine lui reste pour sa production du jour (22 décembre 2026) : avant, le lait ou les noix livrés par un
    // voisin du même dépôt se perdaient avant de servir. Se perd : ce qui était déjà payé la semaine dernière, et le reste du vieux stock
    const S = snap[d.id] || {}, st = Math.max(0, d.stock[g] || 0), old = S['paid:' + g] || 0, paid = bourseSitesPaid(d, g);
    const lostPaid = Math.min(old, paid, st), q = Math.min(st, lostPaid + Math.min(Math.max(0, st - paid), Math.max(0, (S[g] || 0) - old)));
    if (q > 1e-9) { d.stock[g] -= q; lost[g] = (lost[g] || 0) + q; bourseSpoilPaid(d, g, lostPaid); }
  }
  spoilReconcile(lost);
  spoilOrders();
  state.perishSnap = {};
}
// Un envoi qui attendait une charrette perd ce qui s'est gâté (24 décembre 2026) : sinon l'ordre vide restait pour toujours, l'acheteur le croyait en route et ne
// commandait plus rien (poisson, lait, noix de palme). Rien n'était payé : un contrat se paie à l'arrivée
function spoilOrders() {
  const P = new Set(perishableGoods()), left = new Map();
  for (const o of state.transports) if (P.has(o.good)) {
    const k = o.from + '|' + o.good, d = depotById(o.from), has = left.has(k) ? left.get(k) : Math.max(0, d && d.stock[o.good] || 0), q = Math.min(o.qty, has);
    o.qty = q; if (o.total > q) o.total = q; left.set(k, has - q);
  }
  state.transports = state.transports.filter(o => !P.has(o.good) || o.qty > 1e-6);
}
function spoilEnd() {
  const snap = {};
  for (const d of state.depots) for (const g of perishableGoods()) { const q = d.stock[g] || 0; if (q > 1e-9) { const S = snap[d.id] = snap[d.id] || {}, p = bourseSitesPaid(d, g); S[g] = q; if (p > 1e-9) S['paid:' + g] = Math.min(p, q); } }
  state.perishSnap = snap;
}
function spoilMerchants() {
  const lost = {};
  for (const x of state.merchants || []) for (const g of perishableGoods()) { const q = x.stock[g] || 0; if (q > 1e-9) { x.stock[g] = 0; lost[g] = (lost[g] || 0) + q; } }
  for (const g in lost) { const w = state.gw = state.gw || {}; (w[g] = w[g] || {}).spoiled = ((w[g] || {}).spoiled || 0) + lost[g]; }
}
// Les invendus d'un producteur ne dépassent jamais ce qu'il y a vraiment en stock
function spoilReconcile(lost) {
  for (const g in lost) {
    let phys = state.depots.reduce((t, d) => t + Math.max(0, d.stock[g] || 0), 0);
    for (const e of sellersOf(g)) { e.unsold[g] = Math.min(Math.max(0, e.unsold[g] || 0), phys); phys = Math.max(0, phys - (e.unsold[g] || 0)); }
    state.spoiled = state.spoiled || {}; state.spoiled[g] = (state.spoiled[g] || 0) + lost[g];
  }
}

// Lot V4E : le stockage d'un site croît de 25 % de sa capacité initiale par niveau (60 t, 75 t, 90 t…) : celui de son plus haut niveau
// Chaque site apporte sa cour (26 décembre 2026) : avant, six fosses de sciage d'une même case se partageaient une seule place de 60 t et s'arrêtaient ensemble
const siteStorageT = d => Math.max(SITE_STORAGE_T, state.facilities.reduce((t, f) => t + (f.depotId === d.id && !f.ruin ? SITE_STORAGE_T * (1 + SITE_STORAGE_LEVEL * ((f.level || 1) - 1)) : 0), 0));
// Place qu'a le site pour sa production, en unités du bien (lot R10 : lue aussi pour rappeler les ouvriers d'un site au chômage technique)
function siteRoomUnits(f, d, def, og) {
  const unitT = GOODS[og].tons;
  const netT = unitT - (isWorkshop(def) ? Object.entries(inputsOf(def)).reduce((t, [g, per]) => t + per * GOODS[g].tons, 0) : 0);
  const bufT = !d.warehouse && bufferedSite(f) ? depotBufferT(d, og) : 0;
  return GOODS[og].perishable ? Infinity // lait, régimes : perdus après une semaine, la place ne les arrête pas (les charrettes viennent les prendre)
    : d.warehouse ? outputRoom(d, og) / unitT
    : bufT ? Math.max(0, bufT - Math.max(0, d.stock[og] || 0) * unitT) / unitT
    : netT > 1e-9 ? Math.max(0, siteStorageT(d) - siteStockTons(d)) / netT : siteStockTons(d) < siteStorageT(d) ? Infinity : 0;
}
// Ce que coûterait le site à bâtir : son chantier d'origine et ses niveaux (lot R10 : sert à l'amortissement du coût complet)
function siteCapex(f) {
  const tpl = PROJECTS[facilityTemplate(f.type)];
  if (!tpl || !tpl.materials) return 0;
  return specCost(tpl) + (tpl.levelSpec && tpl.levelSpec.materials ? levelsCostOf(f) : 0);
}
const siteAmortWeek = f => siteCapex(f) / (ACCOUNTING.siteLifeYears * WEEKS_PER_YEAR);
// Ce qu'un site a coûté et produit sur ses semaines relevées (f.ucHist, 8 semaines) ; null sans relevé
function siteCostSummary(f) {
  const H = f.ucHist || [];
  if (!H.length) return null;
  const sum = k => H.reduce((t, x) => t + (x[k] || 0), 0), q = sum('out');
  const cost = { wages: sum('wages') - sum('idle'), inputs: sum('inputs'), transport: sum('transport'), wear: sum('wear'), idle: sum('idle'), amort: sum('amort') };
  const variable = cost.wages + cost.inputs + cost.transport + cost.wear, total = variable + cost.idle + cost.amort;
  return { weeks: H.length, out: q, perWeek: q / H.length, cost, variable, total, unitVariable: q > 1e-6 ? variable / q : null, unit: q > 1e-6 ? total / q : null,
    perUnit: Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, q > 1e-6 ? v / q : null])) };
}
// Ce que coûte une tonne de plus à ce site (coût variable par unité, mesuré sur ses semaines de production) ; null avant MARGIN_IDLE.minWeeks semaines de production
function siteMarginalCost(f) {
  const H = f.ucHist || [];
  if (H.filter(x => (x.out || 0) > 1e-9).length < MARGIN_IDLE.minWeeks) return null;
  const s = siteCostSummary(f);
  return s && s.unitVariable;
}
// 5. Production : les exploitations prennent leurs ouvriers en premier, produisent, expédient
function produce() {
  spoilStart();
  state.weekProdWages = 0;
  state.facilityWorkers = { N: 0, Q: 0 };
  for (const f of state.facilities) f.open = {}; // les postes que le site voulait pourvoir cette semaine, sans trouver personne
  state.techIdle = {};
  const free = { ...state.workforce };
  // Lot R10, partie 4 : une entreprise publique ne paie ses ouvriers qu'avec sa caisse ; à court, la part qu'elle ne peut pas payer passe au
  // chômage technique (non payés, postes gardés). Une société privée emprunte à l'épargne, sinon ses ouvriers partent (plus bas).
  // Correctif du 24 novembre (choix de l'auteur) : en État entrepreneur, le Trésor avance ce qui manque à la caisse pour la paie de la semaine
  // (avance remboursée sur les ventes, `treasuryAdvances`) ; le Trésor emprunte s'il le faut (`financeDeficit` compte l'avance dans le déficit courant).
  const cashShare = new Map(), directed = fxS('entDoctrine') === 'etat';
  for (const t in state.enterprises) {
    const e = state.enterprises[t], payroll = publicSites(t).filter(x => !x.ruin).reduce((a, x) => a + payrollMonth(e, x.wanted), 0) / WEEKS_PER_MONTH;
    if (directed && entLinked(t, 'opex') && payroll > 0 && e.cash < payroll) {
      const adv = payroll - e.cash;
      if (!(e.advance > 0)) addLog(`Le Trésor avance la paie des ${ENTERPRISES[t].name} (État entrepreneur) : leur caisse ne la couvre plus. L’avance se rembourse sur leurs ventes ; le Trésor emprunte s’il le faut.`);
      e.cash += adv; txn(e, 'advance', adv, '', 0, 'Trésor'); e.advance = (e.advance || 0) + adv;
      state.pendingAdvances = (state.pendingAdvances || 0) + adv; flow('wageAdvances', adv);
    }
    cashShare.set(e, payroll > 0 ? clamp(Math.max(0, e.cash) / payroll, 0, 1) : 1);
  }
  const kept = allotWorkers(free); // les postes gardés par les sites qui n'ont pas encore eu leur tour (marché du travail)
  for (const f of state.facilities) {
    const def = FACILITIES[f.type];
    const d = depotById(f.depotId);
    for (const q in f.hold || {}) kept[q] -= f.hold[q];
    if (f.ruin) { for (const q in f.workers) f.workers[q] = 0; f.lastOutput = 0; f.blockers = ['friche : société en faillite']; continue; }
    const ent = entOf(f);
    const og = siteGood(f), unitT = GOODS[og].tons;
    f.blockers = [];
    f.wk = { wages: 0, inputs: 0, transport: 0, wear: 0, idle: 0, out: 0, amort: siteAmortWeek(f), catMP: 0, catTech: 0, sales: 0, salesBuild: 0, bought: 0 }; costSite = f; // lot R10 : le compte du site pour la semaine ; 13 décembre 2026 : ses parts pour les catégories (au prix du marché)
    // Salaires impayés (subvention refusée) : les ouvriers sont partis
    if (ent.unpaid && ent.cash <= 0) f.blockers.push('salaires impayés : les ouvriers sont partis (subvention refusée)');
    if (ent.unpaid && ent.cash > 0) ent.unpaid = false;
    // Chômage technique : un atelier sans intrants depuis 2 semaines a renvoyé ses ouvriers dans la réserve ;
    // ils reviennent quand une semaine d'intrants est sur place, s'ils sont encore disponibles
    const insMonth = isWorkshop(def) ? Object.entries(inputsOf(def, f)) : [];
    const weekNeed = siteOutputMonth(def, f.wanted) / WEEKS_PER_MONTH;
    const inputWeeks = insMonth.length && weekNeed > 0 ? Math.min(...insMonth.map(([g, per]) => inputStock(f, g, d) / per)) / weekNeed : Infinity;
    // Un atelier dont un intrant est périssable repart dès qu'il en a sur place : il produit en proportion de ce qu'il a
    const perishIn = insMonth.some(([g]) => GOODS[g].perishable);
    // Lot R10 : un site primaire (forêt, ferme, carrière, pêcherie) dont le stock du site est plein, sans charrette pour le vider, ne peut plus produire :
    // ses ouvriers passent au chômage technique (non payés, postes gardés) et reviennent quand la place d'une semaine de production est revenue
    if (f.techIdle && f.idleWhy === 'stock' && siteRoomUnits(f, d, def, og) >= Math.max(1e-9, weekNeed)) {
      f.techIdle = false; f.idleWhy = null; f.fullWeeks = 0;
      addLog(`${facilityName(f)} : le stock du site s’est vidé, les ouvriers en chômage technique sont rappelés.`);
    }
    if (f.techIdle && f.idleWhy !== 'stock' && inputWeeks >= (perishIn ? 0.05 : 1)) { f.techIdle = false; f.noInputWeeks = 0; addLog(`${facilityName(f)} : les intrants sont là, les ouvriers en chômage technique sont rappelés.`); }
    if (f.techIdle) {
      for (const q of staffKeys(def)) { f.workers[q] = 0; state.techIdle[q] = (state.techIdle[q] || 0) + Math.min(f.wanted[q] || 0, maxOf(f, q)); }
      f.blockers.push(f.idleWhy === 'stock' ? `chômage technique : stock du site plein (${fmt(siteStorageT(d))} t), la production attend un acheteur à la bourse ; les ouvriers ne sont pas payés` : `chômage technique : pas d’intrants (${insMonth.map(([g]) => ofGood(g).replace(/^d(e |’)/, '')).join(', ')})`);
      f.lastOutput = 0;
      if (f.idleWhy === 'stock') bourseShipSite(f); // les contrats de la bourse continuent de vider le site
      continue;
    }
    // Un poste est pourvu par les habitants de la case ou des 8 voisines ; au-delà, il faut un bourg, un hameau ou un camp
    if (!livableNear(cellOf(f))) {
      for (const q of staffKeys(def)) f.workers[q] = 0;
      f.blockers.push('aucun lieu où habiter à moins d’une case : garder le camp du chantier (hameau) ou bâtir un bourg à côté');
      f.lastOutput = 0;
      continue;
    }
    if (f.type === 'logging' && forestHa(cellOf(f)) < 0.01) {
      for (const q of staffKeys(def)) f.workers[q] = 0;
      f.blockers.push('forêt épuisée : la case est défrichée (la sylviculture la fait repousser)');
      f.lastOutput = 0;
      continue;
    }
    // Lot R10, partie 4 : deux raisons de laisser des ouvriers au chômage technique. 1) le prix ne couvre plus ce que coûte une tonne de plus : le site produit au minimum
    // (son plancher, zéro en privé), après quoi il reprend quelques semaines pour mesurer son coût à nouveau ; 2) la caisse d'une entreprise publique ne paie pas toute la paie.
    let workShare = 1;
    f.marginIdle = !!f.marginIdle; f.cashIdle = false;
    if (def.special !== 'ranch') { // les soigneurs d'un ranch ne se mettent pas au chômage : le cheptel meurt
      const price = Math.max(marketPrice(og), fillFloor(f)), mc = siteMarginalCost(f); // un contrat de remplissage peut garantir le prix
      // Un site vivrier ne s'arrête pas sur sa marge tant que les ménages ne mangent pas à leur faim (la famine est une demande de vivres de plus) ;
      // en État entrepreneur, aucun site public ne s'arrête sur sa marge : il produit jusqu'à remplir son stock (correctif du 24 novembre)
      const hungry = isFoodSite(f) && !!state.hh && state.hh.coverage < 1, noMarginStop = hungry || (!f.firm && directed);
      if (noMarginStop) f.marginIdle = false;
      if (f.probe > 0) f.probe--;
      else if (noMarginStop) { /* pas d'arrêt sur la marge */ }
      else if (mc !== null && !f.marginIdle && price < mc - 1e-9) { f.marginIdle = true; f.marginWeeks = 0; addLog(`${facilityName(f)} : le prix (${fmt(price)}) ne couvre plus ce que coûte une tonne de plus (${fmt(mc)}), la production descend au minimum ; les ouvriers sont au chômage technique.`); }
      else if (mc !== null && f.marginIdle && price >= mc) { f.marginIdle = false; addLog(`${facilityName(f)} : le prix (${fmt(price)}) couvre de nouveau ce que coûte une tonne de plus (${fmt(mc)}), la production reprend.`); }
      if (f.marginIdle) {
        f.marginWeeks = (f.marginWeeks || 0) + 1;
        if (f.marginWeeks >= MARGIN_IDLE.probeAfterWeeks) { f.marginIdle = false; f.probe = MARGIN_IDLE.probeWeeks; }
        else { const tot = Object.values(f.wanted).reduce((a, n) => a + n, 0); workShare = f.firm ? 0 : tot > 0 ? Math.min(1, staffMin(f) / tot) : 0; }
      }
      if (!f.firm) { const cs = cashShare.get(ent); if (cs !== undefined && cs < 0.999) { workShare *= cs; f.cashIdle = true; } }
      if (!f.firm && (f.reducedUntil || 0) > state.day) { workShare = 0; f.reducedIdle = true; } else f.reducedIdle = false; // dossier « Réduire » (lot R10, partie 5) : chômage technique pendant 13 semaines
      // Un périssable (13 décembre 2026, règle S-2) : le site produit ce qu'il a vendu pour cette semaine, plus 5 % ; le reste de ses ouvriers chôme (non payé)
      f.perishCap = null;
      if (GOODS[og] && GOODS[og].perishable) {
        const sold = activeContracts().filter(c => c.siteFrom === f.id && c.good === og && c.status !== 'done' && !(c.startDay > state.day)).reduce((t, c) => t + c.flowMonthly / WEEKS_PER_MONTH, 0);
        const capW = siteOutputMonth(def, f.wanted) / WEEKS_PER_MONTH * (techEffects(f).output || 1);
        if (capW > 1e-9) { const sh = Math.min(1, sold * PERISH_SALE.margin / capW); f.perishCap = sold; if (sh < workShare) { workShare = sh; f.blockers.push(`production réglée sur ce qui est vendu (${fmt(sold)} par semaine, contrats en S-2) : ${fmt((1 - sh) * 100)} % des ouvriers chôment`); } }
      }
    }
    for (const q of staffKeys(def)) {
      // Lot BV4-6 : une recherche de main-d'œuvre baisse le maximum du site ; l'effectif voulu suit, les ouvriers en trop redeviennent libres
      if (laborFactor(f) > 1 && (f.wanted[q] || 0) > maxOf(f, q)) f.wanted[q] = maxOf(f, q);
      // Effectif fixe : les postes de contremaître suivent les N voulus ; on n'en embauche pas plus que n'en demandent les N présents
      if (q === 'Q' && foremenFollow(f)) f.wanted.Q = foremenFor(f, f.wanted.N || 0);
      let want = Math.floor((f.wanted[q] || 0) * workShare + 1e-9);
      if (q === 'Q' && foremenFollow(f)) want = Math.min(want, foremenFor(f, f.workers.N || 0));
      f.workers[q] = ent.unpaid ? 0 : Math.floor(Math.max(0, Math.min(want, maxOf(f, q), (free[q] || 0) - (kept[q] || 0))) + 1e-9);
      free[q] -= f.workers[q];
      state.facilityWorkers[q] += f.workers[q];
      if (!ent.unpaid && want > f.workers[q]) f.open[q] = Math.min(want, maxOf(f, q)) - f.workers[q];
      if (want > 0) { (f.ask4 = f.ask4 || {})[q] = (f.ask4[q] || 0) + want; (f.vac = f.vac || {})[q] = (f.vac[q] || 0) + (f.open[q] || 0); } // relevé du mois, pour le salaire proposé
      if (!ent.unpaid && want > f.workers[q]) f.blockers.push(`${fmtP(want - f.workers[q])} ouvriers ${q} manquent`);
      if (workShare < 1) state.techIdle[q] = (state.techIdle[q] || 0) + Math.max(0, Math.min(f.wanted[q] || 0, maxOf(f, q)) - want);
    }
    if (workShare < 1 && f.marginIdle) f.blockers.push(`prix sous le coût d’une tonne de plus : production au minimum, ${fmtP(Object.values(f.wanted).reduce((a, n) => a + n, 0) - Object.values(f.workers).reduce((a, n) => a + n, 0))} ouvriers au chômage technique (non payés, postes gardés)`);
    else if (f.reducedIdle) f.blockers.push('dossier « Réduire » : sites au plancher, ouvriers au chômage technique jusqu’au ' + shortDate(f.reducedUntil) + ' (non payés, postes gardés)');
    else if (f.cashIdle) f.blockers.push('caisse insuffisante : une part des ouvriers est au chômage technique (non payés, postes gardés)');
    // Outils : chaque ouvrier en use un peu ; sans outils sur le site, le rendement baisse
    const crew = Object.values(f.workers).reduce((s, n) => s + n, 0);
    oxenWeek(f, ent, d); // lot V4I-1 : l'attelage de la charrue (bœufs arrivés, renouvelés, nourris)
    const wear = crew * toolWear() / WEEKS_PER_MONTH; // l'usure par ouvrier seule fait baisser le rendement
    const toolsUsed = Math.min(wear, inputStock(f, 'tools', d));
    d.stock.tools = (d.stock.tools || 0) - toolsUsed;
    useInput(f, ent, 'tools', toolsUsed, 'wear', d); // les outils payés par contrat à la bourse
    const toolFactor = wear > 0 && toolsUsed < wear - 1e-9 ? ENTERPRISE.noToolsOutput + (1 - ENTERPRISE.noToolsOutput) * toolsUsed / wear : 1;
    if (toolFactor < 1) f.blockers.push(`outils usés : rendement à ${fmt(toolFactor * 100)} %`);
    equipWeek(f, ent, d); // lot V4I-1 : l'usure de l'équipement (10 % par an) ne touche que l'effet des recherches
    machinesWeek(f, ent, d); // 13 décembre 2026 : l'entretien et la durée de vie des machines
    // Le site n'a qu'un petit stockage : plein, il attend que les charrettes de l'entrepôt viennent chercher
    // Place pour la production : dans un entrepôt, celle qu'il accorde à la production (au port, sa part : le reste attend
    // les navires). Sur un site, son stockage, où un atelier libère la place de ses intrants (seul compte ce qu'il ajoute en
    // tonnes) ; s'il en retire (fosse de sciage), il travaille tant que le stockage du site n'est pas plein
    // Un site primaire a son propre tampon (3 mois de production) : il ne s'arrête que s'il est plein
    const bufT = !d.warehouse && bufferedSite(f) ? depotBufferT(d, og) : 0;
    const room = siteRoomUnits(f, d, def, og);
    const store = bufT ? `tampon du site plein (${fmt(bufT)} t, ${fmt(SITE_BUFFER.months)} mois de production)` : `stockage du site plein (${fmt(siteStorageT(d))} t)`;
    const full = () => f.blockers.push(d.warehouse ? `${d.name} plein${isPortDepot(d) ? ` (le port garde ${fmt(portReserveT(d))} t libres pour décharger les navires)` : ''} : la production attend que le stock se vende`
      : `${store} : la production attend que le stock se vende à la bourse`);
    let out, potential = 0; // potential : ce que les ouvriers d'un site primaire auraient produit sans stock plein, quota, repos ni forêt épuisée
    const tk = techEffects(f);
    const passing = healthFactorFor(f); // causes passagères (avec les outils manquants plus bas) : le coût normal les écarte
    tk.output *= leaderFactor(ent) * passing * foremanFactor(f) * (1 - dayLoss(f)); // lot R6 : l'encadrement joue comme les autres facteurs ; dayLoss : la journée limitée, là où l'inspection passe
    if (unsupervised(f) > 0) f.blockers.push(`${fmtP(unsupervised(f))} ouvriers N sans contremaître au-delà de ${fmt(FOREMAN.free)} : production −${fmt(Math.min(FOREMAN.floor, FOREMAN.lossPerN * unsupervised(f)) * 100)} %`);
    if (isWorkshop(def)) {
      // Transformation : par équipe type, dans la limite du plus rare des intrants disponibles sur place
      const crews = crewsOf(def, f.workers);
      let byLabor = crews * def.crewOutputMonth / WEEKS_PER_MONTH * toolFactor * tk.output * tk.meatHead; // viande par tête : la même équipe abat les mêmes têtes, qui donnent plus de kilos
      // Lot BV4-6 : la ration se règle par tête (vivres par tête), le lait par tête ; les vivres d'un litre suivent l'un sur l'autre
      if (f.type === 'slaughterhouse') tk.inputs.cattle = (tk.inputs.cattle || 1) / tk.meatHead; // moins de têtes par kilo de viande
      if (def.special === 'ranch') { tk.inputs.food = (tk.inputs.food || 1) * tk.feed / tk.milk; byLabor *= tk.milk; }
      const ins = Object.entries(inputsOf(def, f)).map(([g, per]) => [g, per * (tk.inputs[g] || 1)]);
      const byInput = Math.min(...ins.map(([g, per]) => inputStock(f, g, d) / per));
      // Ranch : le lait vient du cheptel (au prorata des soigneurs) ; les vivres mangés sont ceux du lait produit
      let herdMilk = null;
      if (def.special === 'ranch') {
        if (f.herd === undefined) f.herd = 0;
        receiveStartHerd(f, d, ent);
        herdMilk = f.herd * RANCH.milkPerHeadMonth / WEEKS_PER_MONTH * Math.min(1, (f.workers.N || 0) * RANCH.headsPerWorker / Math.max(1e-9, f.herd)) * toolFactor * tk.output * tk.milk;
        byLabor = Math.min(byLabor, herdMilk);
        f.ranchFeed = herdMilk > 1e-9 ? Math.min(1, byInput / herdMilk) : 1;
      }
      out = Math.min(byLabor, byInput, room);
      if (room < Math.min(byLabor, byInput) - 1e-9) full();
      // Lot V4A-1q : un atelier dont le site et les entrepôts sont pleins ne paie pas ses ouvriers à vide : comme un site primaire, deux semaines sans place
      // pour sa production et ses ouvriers passent au chômage technique (non payés, postes gardés) jusqu'à ce que la place d'une semaine soit revenue
      if (def.special !== 'ranch' && room < 1e-9 && Math.min(byLabor, byInput) > 1e-9) {
        f.fullWeeks = (f.fullWeeks || 0) + 1;
        if (f.fullWeeks >= TECH_IDLE_WEEKS) { f.techIdle = true; f.idleWhy = 'stock'; addLog(`${facilityName(f)} : ${fmt(TECH_IDLE_WEEKS)} semaines sans place pour sa production (stock du site plein), les ouvriers passent au chômage technique (non payés, postes gardés).`); }
      } else if (def.special !== 'ranch') f.fullWeeks = 0;
      for (const [g, per] of ins) {
        const have = inputStock(f, g, d);
        if (have / per < byLabor - 1e-9) {
          f.blockers.push(`manque ${ofGood(g)} (${qtyLabel(g, have)} sur place)`);
          const sh = state.wk.short = state.wk.short || {}; sh[g] = (sh[g] || 0) + (byLabor - have / per) * per; addDomesticDemand(g, (byLabor - have / per) * per);
        }
      }
      for (const [g, per] of ins) {
        d.stock[g] = (d.stock[g] || 0) - out * per;
        useInput(f, ent, g, out * per, 'inputs', d);
      }
    } else {
      out = (f.workers.N || 0) * def.perWorkerMonth / WEEKS_PER_MONTH * toolFactor * tk.output;
      potential = out;
      const cf = cellOf(f);
      if (f.type === 'fishery') {
        const y = fishYield(cf); f.fishCapped = false;
        if (y < 0.99) f.blockers.push(`poisson raréfié : la pêche rend ${fmt(y * 100)} % (surpêche)`);
        out *= y;
        if (fishRestNow()) { out = 0; f.fishCapped = true; f.blockers.push('repos biologique : la pêche est fermée en octobre (les pêcheurs sont payés)'); }
        else if (fxA('fishQuota') > 0 && out > 0) {
          // Quota : la part de la pêcherie dans la prise permise de la case ; les gardes-pêche de la Défense le font tenir dans les cases couvertes, à proportion de leur effectif
          const allow = fishAllowWeek(f) / GOODS.fish.tons;
          if (out > allow + 1e-9) {
            const cov = clamp(defenseCover('fishing', cf), 0, 1), take = allow + (1 - cov) * (out - allow);
            // Les pêcheurs en trop chôment : la pêcherie garde ceux qu'il faut pour la prise permise
            const n = f.workers.N || 0, keep = Math.min(n, Math.ceil(take / Math.max(1e-9, out / Math.max(1, n)) - 1e-9)), off = n - keep;
            if (off > 0) { f.workers.N = keep; free.N += off; state.facilityWorkers.N -= off; state.techIdle.N = (state.techIdle.N || 0) + off; }
            out = take; potential = take; f.fishCapped = true; // les pêcheurs en trop sont déjà rentrés : ils ne sont pas payés
            f.blockers.push(`quota de pêche : ${fmt(allow * GOODS.fish.tons * 1000)} kg permis cette semaine${cov < 0.99 ? `, ${fmt(take * GOODS.fish.tons * 1000)} kg pris (${cov <= 0 ? 'case non couverte par les Gardes-pêche : quota non tenu' : `quota tenu à ${fmt(cov * 100)} % : gardes-pêche en poste`})` : ''}${off > 0 ? ` ; ${fmtP(off)} pêcheur${off > 1 ? 's' : ''} au chômage` : ''}`);
          }
        }
      }
      if (f.type === 'logging') {
        const held = forestRuleHeld(cf), open = Math.max(0, forestHa(cf) - forestProtectedAt(cf) * forestHa0(cf)); // les réserves forestières ne se coupent pas
        out = Math.min(out * (held ? fxM('loggingOutput') : 1), open * SPACE.forestTPerHa * tk.forestT / GOODS.rawWood.tons / (held ? fxM('forestDepletion') : 1));
        if (open < 0.01 && forestHa(cf) >= 0.01) f.blockers.push('forêt en réserve : plus rien à couper hors de la réserve');
      }
      // Le gisement : on n'en tire pas plus que ce qu'il reste
      if (MINE_ORE[f.type]) { const left = depositLeft(cf) / GOODS[og].tons; if (out > left) { out = left; potential = Math.min(potential, left); } if (left <= 1e-6) f.blockers.push('gisement épuisé'); }
      if (out > room + 1e-9) { full(); out = room; }
      // Lot R10 : deux semaines sans produire une tonne faute de place : chômage technique (le stock du site plein ne se vide pas)
      if (potential > 1e-9 && out <= 1e-9 && room < 1e-9) {
        f.fullWeeks = (f.fullWeeks || 0) + 1;
        if (f.fullWeeks >= TECH_IDLE_WEEKS) { f.techIdle = true; f.idleWhy = 'stock'; addLog(`${facilityName(f)} : ${fmt(TECH_IDLE_WEEKS)} semaines sans place pour sa production (stock du site plein), les ouvriers passent au chômage technique (non payés, postes gardés).`); }
      } else f.fullWeeks = 0;
      // La ressource : les hectares coupés disparaissent (sans sylviculture), le poisson pris sort du stock
      if (f.type === 'logging' && !hasRegrowth(f)) { cf.forestHa0 = forestHa0(cf); cf.forestHa = forestHa(cf) - out * GOODS.rawWood.tons / (SPACE.forestTPerHa * tk.forestT) * (forestRuleHeld(cf) ? fxM('forestDepletion') : 1); if (cf.forestHa <= 0.01) { cf.forestHa = 0; cf.forest = false; afterMapChange(); addLog(`La forêt ${affDe(cityName(cf))} est entièrement coupée : la case est défrichée.`); } }
      if (MINE_ORE[f.type] && out > 0) { const was = depositLeft(cf); cf.mined = (cf.mined || 0) + out * GOODS[og].tons; if (was > 0 && depositLeft(cf) <= 1e-6) { addLog(`Le gisement ${dePlace(cf)} est épuisé.`); pushEvent('spent:' + idx(cf.x, cf.y), 2, `Le gisement ${dePlace(cf)} est épuisé : ses mines n’ont plus rien à tirer.`, goTo('mines', 'Mines et carrières')); } }
      if (f.type === 'fishery') { const F = fishOf(cf); F.stock = Math.max(0, F.stock - out * GOODS.fish.tons); F.wk = (F.wk || 0) + out * GOODS.fish.tons; }
    }
    d.stock[og] = (d.stock[og] || 0) + out;
    ent.unsold[og] = (ent.unsold[og] || 0) + out; // à l'entreprise tant qu'il n'est pas vendu ; à l'établissement qui l'a produit (lot V4A-1a)
    siteOwn(f)[og] = (siteOwn(f)[og] || 0) + out;
    gflow(og, 'prod', out);
    recordOutput(og, out);
    f.lastOutput = out;
    f.totalOutput += out;
    // Autres biens du site : les peaux de l'abattoir (par kg de viande), les bêtes en trop du ranch (la croissance du cheptel)
    const also = {};
    for (const [g, per] of Object.entries(def.byproducts || {})) also[g] = out * per / (f.type === 'slaughterhouse' ? tk.meatHead : 1); // une tête, une peau : moins de peaux par tonne si la tête donne plus de viande
    if (def.special === 'ranch') {
      const cap = ranchCapacity(f), feed = f.ranchFeed ?? 1, care = Math.min(1, (f.workers.N || 0) * RANCH.headsPerWorker / Math.max(1e-9, f.herd));
      f.herd += f.herd * RANCH.growthYear * tk.growth / WEEKS_PER_YEAR * feed * care; // croissance naturelle, au prorata des vivres et des soigneurs
      let sell = Math.floor(f.herd - cap + 1e-9); // au-dessus du pré, tout le surplus se vend
      // Sous le pré : le ranch libère du bétail quand il a besoin d'argent et que la croissance soutenable (RANCH.keepGrowthYear) est assurée,
      // une fois par mois, jamais sous son cheptel du début du mois. Le cheptel soutenable grandit chaque semaine de la croissance soutenable.
      const day = gameDate(), mk = day.getUTCFullYear() * 12 + day.getUTCMonth();
      if (f.keepHerd === undefined || !(f.herd > 0)) f.keepHerd = f.herd;
      f.keepHerd = Math.max(f.keepHerd, 0) * (1 + (RANCH.keepGrowthYear || 0) / WEEKS_PER_YEAR);
      if (f.herdMonth !== mk) { f.herdMonth = mk; f.herdStartMonth = f.herd; f.soldThisMonth = false; }
      if (!(f.herd > 0)) { f.keepHerd = 0; }
      // Sous le pré, une tête ne se vend que si son prix dépasse sa valeur d'actif (option retenue le 13 décembre 2026)
      if (sell < 1 && RANCH.keepGrowthYear && f.herd > 0 && !f.soldThisMonth && ranchNeedsCash(f, ent) && marketPrice('cattle') >= headAssetValue(f)) {
        const extra = Math.floor(f.herd - Math.max(f.keepHerd, f.herdStartMonth || 0) + 1e-9);
        if (extra >= 1) { sell = extra; f.soldThisMonth = true; f.keepHerd = f.herd - extra; }
      }
      if (sell >= 1) { f.herd -= sell; also.cattle = sell; }
      if (feed < 0.999) f.blockers.push(`cheptel mal nourri : vivres à ${fmt(feed * 100)} % de la ration (ni lait ni croît au-delà)`);
      if (f.herd > cap + 1e-9) f.blockers.push('pré plein : les bêtes en trop se vendent à l’abattoir');
    }
    f.lastAlso = also;
    let alsoValue = 0;
    for (const [g, q] of Object.entries(also)) {
      if (!(q > 0)) continue;
      d.stock[g] = (d.stock[g] || 0) + q; ent.unsold[g] = (ent.unsold[g] || 0) + q; siteOwn(f)[g] = (siteOwn(f)[g] || 0) + q;
      gflow(g, 'prod', q); recordOutput(g, q);
      alsoValue += q * marketPrice(g);
    }
    f.wk.extra = alsoValue; ent.week.extra = (ent.week.extra || 0) + alsoValue; ent.cum.extra = (ent.cum.extra || 0) + alsoValue;
    if (insMonth.length && weekNeed > 0) {
      f.noInputWeeks = out > 1e-9 || inputWeeks >= 0.05 ? 0 : (f.noInputWeeks || 0) + 1; // à l'arrêt faute d'intrants (pas faute d'ouvriers)
      if (f.noInputWeeks >= TECH_IDLE_WEEKS) {
        f.techIdle = true;
        addLog(`${facilityName(f)} : ${fmt(TECH_IDLE_WEEKS)} semaines sans intrants, les ouvriers passent au chômage technique et retournent dans la réserve de main-d’œuvre.`);
      }
    }
    // Salaires, payés par l'entreprise : on paie les ouvriers présents ; sans intrant, ceux qui n'ont rien à faire rentrent chez eux
    const busy = def.special === 'ranch' ? (out > 0 ? 1 : 0) : isWorkshop(def) ? (out > 0 ? out / Math.max(1e-9, crewsOf(def, f.workers) * def.crewOutputMonth / WEEKS_PER_MONTH * tk.output) : 0) : 1;
    practiceTechs(f, out > 0);
    let wages = 0;
    for (const q in f.workers) wages += f.workers[q] * payOf(ent, q) / WEEKS_PER_MONTH * clamp(busy, 0, 1);
    // Une société privée ne paie que ce qu'elle a (ou peut emprunter à l'épargne) : sinon ses ouvriers partent
    if (f.firm) {
      if (ent.cash < wages && !ent.profile) { const lent = Math.min(wages - Math.max(0, ent.cash), poolFree()); state.debt.reserve -= lent; ent.cash += lent; txn(ent, 'loan', lent, '', 0, 'Épargne populaire'); ent.loan += lent; ent.repaid = false; }
      const paid = Math.max(0, Math.min(wages, ent.cash));
      if (paid < wages - 1e-6) { ent.unpaid = true; f.blockers.push('salaires impayés : la société n’a plus de trésorerie'); }
      wages = paid;
    }
    state.weekProdWages += wages;
    // Lot R10 : les salaires payés pour un travail qui n'a pas eu lieu (stock du site plein, quota, repos, forêt épuisée) : le coût fixe du site
    const idleShare = potential > 1e-9 ? Math.max(0, 1 - out / potential) : 0;
    f.wk.idle = wages * idleShare; f.wk.out = out;
    ent.week.idleWages = (ent.week.idleWages || 0) + f.wk.idle;
    entCost(ent, 'wages', wages, '', 0, facilityName(f));
    toHH('wages', wages); // reçus par les ménages
    const mainOut = !ent.co || og === FACILITIES[ent.type].output; // une société de district : ses autres biens comptent en valeur
    if (mainOut) ent.week.output += out; else { ent.week.extra = (ent.week.extra || 0) + out * marketPrice(og); ent.cum.extra = (ent.cum.extra || 0) + out * marketPrice(og); }
    if (mainOut) { const r = toolFactor * passing; ent.normalWk = (ent.normalWk || 0) + (r > 1e-6 ? out / r : out); } // ce que le site aurait produit sans les causes passagères
    if (mainOut) ent.cum.output += out;
    ent.week.valued += out * marketPrice(og);
    ent.cum.valued += out * marketPrice(og);
    bourseShipSite(f); // lot V4A-1a : les contrats de la bourse partent, dès que la production sort ; le reste reste sur le site (lot V4E)
  }
  costSite = null;
  bourseShipRest();
  prospectWeek();
}
