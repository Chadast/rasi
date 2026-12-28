'use strict';
// Rasi – objectifs annuels : objectifs, marche à suivre, programme, ouverture et validation de l'écran d'octobre, budget, bilan et exceptions.



// ================= Objectifs annuels (gouvernement, lot 2 de la consigne v3) =================
// Le 1er octobre (dès 1861), l'écran des objectifs de l'année suivante : chaque ministre propose 2 à 4 objectifs mesurables
// tirés de ses recommandations, son ministère la marche à suivre (chantiers et autres étapes), puis vient le programme de
// l'année face au plafond des Travaux publics. Les chantiers validés sont « prévus » (status 'planned') ; d'octobre à
// décembre, la Société nationale commande les matériaux des premiers et le corps des ouvriers recrute ; le 1er janvier, ils
// entrent dans la file des Travaux publics, dans l'ordre du programme, et démarrent seuls selon les équipes et le plafond.
// state.planning : l'écran ouvert ; state.plans[année] : le programme validé de chaque année ; state.planDoneFor : la
// dernière année dont l'écran est passé.
const planYearNow = () => gameDate().getUTCFullYear();
const planOf = y => (state.plans || {})[y] || null;
const objDef = o => OBJECTIVES[o.kind];
// Les ministres qui proposent : chaque ministère fondé qui a son responsable (le Gouverneur pour ses portefeuilles)
const planDesks = () => recDesks().filter(d => founded(d) && ministerOf(d));
// Le bien et sa filière : le type de site qui le produit (le moins cher à bâtir s'il y en a plusieurs) et son ministère
function produceFacility(g) {
  const ts = Object.keys(FACILITIES).filter(t => FACILITIES[t].output === g && facilityTemplate(t) && !PROJECTS[facilityTemplate(t)].hidden);
  return ts.sort((a, b) => siteBuildCost(a) - siteBuildCost(b))[0] || null;
}
// La matière d'une usine : ce qui se coupe, se creuse ou se récolte (un site sans intrant le produit). Un ministre ne propose pas l'usine sans elle (25 décembre 2026)
// 26 décembre 2026 : la règle remonte toute la chaîne (une laiterie veut un ranch, une tannerie un abattoir, donc un ranch), et l'on propose toujours le premier maillon qui manque en partant du bas.
// Une matière qui s'importe à un prix raisonnable ne retient personne.
const RAW_FROM = { cattle: 'ranch', hides: 'slaughterhouse' }, RAW_IMPORT = 1.5; // les bêtes viennent des ranchs, les peaux des abattoirs ; une matière importée jusqu'à une fois et demie son prix de référence convient
const rawMaker = g => RAW_FROM[g] || (GOODS[g].well ? null : produceFacility(g));
const rawBought = g => { if (g === 'cattle' || !importableGood(g)) return false; const r = bestRoute(g); return !!r && r.cost <= GOODS[g].importPrice * RAW_IMPORT; };
const rawNeeds = t => Object.keys(inputsOf(FACILITIES[t])).filter(g => { const p = rawMaker(g); return p && (RAW_FROM[g] || GOODS[g].localOnly || GOODS[g].perishable || !Object.keys(inputsOf(FACILITIES[p])).length) && !rawBought(g); });
const rawThere = (g, p = rawMaker(g)) => goodMonth(g).prod >= 1 || state.facilities.some(f => f.type === p && !f.ruin) || state.projects.some(q => q.type === facilityTemplate(p) && ['active', 'queued'].includes(q.status));
function rawMissing(t, seen = []) { // les biens dont il faut d'abord le premier producteur
  if (seen.includes(t)) return []; const out = [];
  for (const g of rawNeeds(t)) { if (rawThere(g)) continue; const up = rawMissing(rawMaker(g), [...seen, t]); out.push(...(up.length ? up : [g])); }
  return [...new Set(out)];
}
const rawPossible = t => rawMissing(t).every(g => { const tpl = PROJECTS[facilityTemplate(rawMaker(g))]; return ministryActive(tpl.ministry) && state.cells.some(c => isLandCell(c) && !siteError(tpl, c)); });
// ---------- Un seul effort par besoin (Charles, 28 décembre 2026) : ce qui est déjà en route compte, qui que ce soit qui le bâtisse ----------
const agencyNext = () => agencies().filter(agencyLive).flatMap(a => (a.rounds || []).slice(a.round).flatMap(R => R.items || [])).filter(it => it.t === 'p' && !it.p && !it.done); // les ouvrages signés d'un programme, pas encore ouverts
// Les sites (ou bureaux) d'un type déjà décidés : en chantier, en file, prévus, ou inscrits à un programme
const typeOnWay = type => state.projects.filter(p => p.type === type && ['active', 'queued', 'planned'].includes(p.status)).length + agencyNext().filter(it => it.type === type).length;
// Ce que donneront par mois les sites d'un bien déjà décidés : chantiers, agrandissements, programmes, dossiers privés
function goodOnWay(g) {
  const T = Object.keys(FACILITIES).filter(t => FACILITIES[t].output === g), on = p => ['active', 'queued', 'planned'].includes(p.status), full = f => siteOutputMonth(FACILITIES[f.type], fullStaff(f)) * (techEffects(f).output || 1); let s = 0;
  for (const t of T) { const tpl = facilityTemplate(t); if (tpl) s += (typeOnWay(tpl) + (state.privateFinanceQueue || []).filter(q => q.kind === 'new' && q.type === t).length) * siteOutputMonth(FACILITIES[t]); }
  for (const p of state.projects) if (p.type === 'expand' && on(p)) { const f = facilityById(p.facilityId); if (f && T.includes(f.type)) s += full(f) * 0.5 / Math.max(1, f.level || 1); }
  return s;
}
// Le programme qui travaille déjà à un bien, pour le pays comme pour l'étranger ; celui que l'on propose aujourd'hui pour ce bien (but : sans lui)
const goodAgency = g => agencies().find(a => agencyLive(a) && a.kind !== 'moderniser' && (a.good === g || a.kind === 'materiaux' && GOOD_HEAVY.includes(g))) || null;
const GOOD_PROGS = ['exporter', 'conquete', 'importer', 'materiaux', 'bassin']; // dans cet ordre : le premier garde le bien
const goodSaid = (g, but = '') => GOOD_PROGS.slice(0, but ? GOOD_PROGS.indexOf(but) : GOOD_PROGS.length).some(k => progPending(k) && (k === 'materiaux' ? !!progCheap(k) && PROGRAMMES[k].gap().some(x => x.g === g) : (progCheap(k) || {}).g === g));
const GOOD_HEAVY = ['bricks', 'sawnWood', 'limestone', 'lime'];
const goodTaken = (g, but = '') => !!goodAgency(g) || goodSaid(g, but);
// Ce qui manque vraiment d'un bien, par mois (26 décembre 2026) : ce qu'on importe et ce que l'étranger attend, moins ce que nos sites feraient à effectif plein, moins ce qui est déjà en chantier
function goodGap(g) {
  const b = goodMonth(g), t = produceFacility(g), miss = b.imp + exportDemandMonth(g).q; if (!t) return { miss, spare: 0, pub: 0, coming: 0, sites: 0, net: miss };
  const S = state.facilities.filter(f => !f.ruin && FACILITIES[f.type].output === g), full = f => siteOutputMonth(FACILITIES[f.type], fullStaff(f)) * (techEffects(f).output || 1), room = L => L.reduce((s, f) => s + Math.max(0, full(f) - (f.lastOutput || 0) * WEEKS_PER_MONTH), 0), spare = room(S), pub = room(S.filter(f => !f.firm && maxOf(f, 'N') > (f.wanted.N || 0)));
  const coming = goodOnWay(g);
  return { t, miss, spare, pub, coming, sites: S.length, net: Math.max(0, miss - spare - coming) };
}
const produceMinistry = g => { const t = produceFacility(g); return t ? PROJECTS[facilityTemplate(t)].ministry : 'economy'; };
// Une cible lisible : arrondie vers le haut (unités sous 10, puis par 5, par 10, par 50)
const roundTarget = x => x <= 10 ? Math.ceil(x) : x <= 100 ? Math.ceil(x / 5) * 5 : x <= 1000 ? Math.ceil(x / 10) * 10 : Math.ceil(x / 50) * 50;
const buildingParts = arg => { const [type, at] = String(arg).split('@'); const [x, y] = at ? at.split(',').map(Number) : [null, null]; return { type, at: !!at, x, y }; };
// Un bâtiment est là : siège bâti, bureau ouvert, site en service, ou chantier achevé (sur sa case quand elle est fixée)
function buildingDone(arg) {
  const b = buildingParts(arg), tpl = PROJECTS[b.type], eff = (tpl && tpl.effect) || {};
  const here = o => !b.at || (o.x === b.x && o.y === b.y);
  const m = [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)].find(id => hqType(id) === b.type);
  if (m && !b.at) return hqBuilt(m);
  if (eff.office && state.offices.some(o => stateOffice(o) && o.type === eff.office && here(o))) return true;
  if (eff.facility && state.facilities.some(f => f.type === eff.facility && !f.ruin && here(f))) return true;
  return state.projects.some(p => p.type === b.type && p.status === 'done' && here(p));
}
// Part de la population qui vit sous la présence de l'État (case couverte à plus de moitié)
function adminCoverage() {
  let pop = 0, adm = 0;
  for (const c of state.cells) if (c.pop > 0) { pop += c.pop; if ((c.coverage || 0) >= 0.5) adm += c.pop; }
  return pop ? adm / pop * 100 : 0;
}
const nominalQuay = () => allPorts().reduce((t, P) => t + (P.unloadTPerWeek || 0), 0);
// La mesure d'un objectif aujourd'hui, dans l'unité de sa cible
function objValue(o) {
  const a = o.arg;
  switch (o.kind) {
    case 'food': return state.hh ? state.hh.coverage * 100 : 0;
    case 'produce': return goodMonth(a).prod;
    case 'exports': return goodMonth(a).exp;
    case 'quay': return nominalQuay();
    case 'storage': return Math.max(0, ...warehouses().map(d => stockTons(d) / (capacityOf(d) || 1) * 100));
    case 'precarious': return housingState().risk * 100;
    case 'coverage': return adminCoverage();
    case 'unemployment': return unemploymentRate() * 100;
    case 'balance': return currentBalance();
    case 'autonomy': return autonomyMonths();
    case 'debt': { const y = gdpYear(); return y > 0 ? publicDebt() / y * 100 : 0; }
    case 'relation': return state.relations[a] || 0;
    case 'tech': return TECHS[a] && techDone(a) ? 1 : 0;
    case 'prospect': return state.cells.filter(c => c.reconned).length;
    case 'study': { const [x, y] = String(a).split(',').map(Number), c = cellAt(x, y); return c && c.studied ? 1 : 0; }
    case 'building': return buildingDone(a) ? 1 : 0;
    case 'mandate': return mandateStep(MANDATE.find(s => s.id === a)) === 'done' ? 1 : 0;
  }
  return 0;
}
function objMet(o, v = objValue(o)) {
  const s = objDef(o).sense;
  return s === 'done' ? v >= 1 : s === 'max' ? v <= o.target + 1e-9 : v >= o.target - 1e-9;
}
function objTitle(o) {
  const a = o.arg;
  switch (o.kind) {
    case 'produce': return `Production ${ofGood(a)} par mois`;
    case 'exports': return `Exportations ${ofGood(a)} par mois`;
    case 'relation': return `Relation avec ${MARKETS[a].name}`;
    case 'tech': return `Amélioration au point : ${TECHS[a].name}`;
    case 'study': { const [x, y] = String(a).split(',').map(Number); return `Étude détaillée ${affDe(cityName(cellAt(x, y)))}`; }
    case 'building': { const b = buildingParts(a); return `${PROJECTS[b.type].name}${b.at ? ' ' + atCell(cellAt(b.x, b.y)) : ''}`; }
    case 'mandate': return MANDATE.find(s => s.id === a).want;
  }
  return objDef(o).name;
}
function objFmt(o, v) {
  const u = objDef(o).unit;
  if (objDef(o).sense === 'done') return v >= 1 ? 'fait' : 'pas encore';
  if (u === 'good') return cargo(o.arg, v);
  if (u === 'money') return fmtSigned(v);
  if (u === 'mois') return v === Infinity ? 'sans limite' : `${fmt(v)} mois`;
  if (u === '%') return `${fmt(v)} %`;
  return `${fmt(v)} ${u}`;
}
const objTargetText = o => { const s = objDef(o).sense; return s === 'done' ? 'achevé au 31 décembre' : `${s === 'max' ? 'au plus' : 'au moins'} ${objFmt(o, o.target)}`; };
// Un objectif candidat (sans numéro) ; le ministère porteur suit le genre d'objectif
function mkObjective(kind, arg = null, f = {}) {
  const def = OBJECTIVES[kind];
  const ministry = f.ministry || def.ministry || (kind === 'building' ? PROJECTS[buildingParts(arg).type].ministry : kind === 'produce' ? produceMinistry(arg) : 'governor');
  const o = { kind, arg, key: kind + (arg !== null && arg !== undefined ? ':' + arg : ''), ministry, target: f.target ?? def.target ?? null,
    prio: f.prio || 30, why: f.why || '', source: f.source || 'minister', mandatory: !!f.mandatory, keep: true };
  o.base = objValue(o);
  return o;
}
// Quai : un quai de plus au port d'arrivée (lot V4-L1), ou un quai en bois sur une autre case si la côte est pleine
function quayNext() {
  const P = state.port;
  return { gain: QUAY.tPerWeek - (portQuays(P) ? 0 : QUAY.beachT), type: 'jetty', at: portQuays(P) < quayLimit(P) ? cellOf(portDepot()) : null }; // un quai en bois de plus au port d'arrivée, ou un nouveau port
}
const quayObjective = f => mkObjective('quay', null, { ...f, target: roundTarget(nominalQuay() + quayNext().gain) });
const coverageTarget = () => Math.min(100, Math.ceil((adminCoverage() + 10) / 5) * 5);
// Une recommandation du ministre ramenée à un objectif mesurable (null si elle n'en donne pas)
function recObjective(r) {
  const [k, a, b] = String(r.key).split(':'), T = (kind, arg, target, f = {}) => mkObjective(kind, arg, { target, why: r.title, prio: r.prio, ...f });
  switch (k) {
    case 'subst': case 'grow': {
      const g = k === 'subst' ? a : FACILITIES[a] && FACILITIES[a].output;
      if (!g || !GOODS[g] || !produceFacility(g) || goodTaken(g) || !rawPossible(produceFacility(g))) return null; // un programme s'en occupe déjà
      const m = goodMonth(g), ex = exportDemandMonth(g);
      return T('produce', g, roundTarget(m.prod + m.imp + ex.q));
    }
    case 'food': case 'famine': return T('food', null, 100);
    case 'export': { const m = goodMonth(a); return T('exports', a, roundTarget(m.exp + Math.max(0, m.prod - m.use - m.exp))); }
    case 'portfill': case 'wh': return T('storage', null, OBJECTIVES.storage.target);
    case 'port': return quayObjective({ why: r.title, prio: r.prio });
    case 'unemp': return T('unemployment', null, OBJECTIVES.unemployment.target);
    case 'autonomy': return T('autonomy', null, OBJECTIVES.autonomy.target);
    case 'balance': return T('balance', null, 0);
    case 'debt': return T('debt', null, OBJECTIVES.debt.target);
    case 'cover': return T('coverage', null, coverageTarget());
    case 'housing': return T('precarious', null, OBJECTIVES.precarious.target);
    case 'dispensary': return T('building', 'dispensary', null);
    case 'rel': return MARKETS[a] ? T('relation', a, OBJECTIVES.relation.target) : null;
    case 'tech': return TECHS[a] ? T('tech', a, null) : null;
    case 'prospect': return T('prospect', null, state.cells.filter(c => c.reconned).length + 9);
    case 'study': return T('study', a + ',' + b, null);
    case 'deposit': {
      const c = cellAt(Number(a), Number(b)), t = c && { limestone: 'quarry', clay: 'clayPit', iron: 'ironMine', coal: 'coalMine' }[c.found];
      return t && facilityTemplate(t) ? T('building', facilityTemplate(t) + '@' + a + ',' + b, null) : null;
    }
  }
  return null;
}
// Ce qu'un ministre propose de lui-même quand ses recommandations ne suffisent pas (priorité basse)
function standingObjectives(m) {
  const out = [], T = (kind, arg, target) => out.push(mkObjective(kind, arg, { target, prio: 20, why: 'proposition du ministre' }));
  // La plus grosse importation d'une filière du ministère : la remplacer
  const subst = () => {
    let best = null;
    for (const t in FACILITIES) {
      const g = FACILITIES[t].output, tpl = facilityTemplate(t);
      if (!g || !GOODS[g] || !tpl || PROJECTS[tpl].ministry !== m || produceFacility(g) !== t) continue;
      const b = goodMonth(g), v = b.imp * (GOODS[g].importPrice || 0);
      if (v > 0 && (goodTaken(g) || goodOnWay(g) > b.imp * 0.8 || !rawPossible(t))) continue;
      if (v > 0 && (!best || v > best.v)) best = { g, v, target: roundTarget(b.prod + b.imp) };
    }
    if (best) T('produce', best.g, best.target);
  };
  switch (m) {
    case 'agriculture': T('food', null, 100); subst(); break;
    case 'industry': subst(); { const L = prospectState().missions, year = Math.floor(12 / (missionPace() / WEEKS_PER_MONTH)); if (L.length) T('prospect', null, state.cells.filter(c => c.reconned).length + L.reduce((t, M) => t + Math.min(M.cells.length - M.done, year * M.teams), 0)); } break;
    case 'finance': T('balance', null, 0); if (isFinite(autonomyMonths())) T('autonomy', null, OBJECTIVES.autonomy.target); break;
    case 'interior': T('coverage', null, coverageTarget()); T('precarious', null, OBJECTIVES.precarious.target); break;
    case 'transport': out.push(mkObjective('quay', null, { target: roundTarget(nominalQuay() + quayNext().gain), prio: 20, why: 'proposition du ministre' })); T('storage', null, OBJECTIVES.storage.target); break;
    case 'economy': T('unemployment', null, OBJECTIVES.unemployment.target); break;
    case 'health': if (affSites('dispensary', 1).length) T('building', 'dispensary', null); break; // hors des districts seulement : chez eux, ce sont eux qui bâtissent
    case 'research': {
      const k = Object.keys(TECHS).find(k => techAvailable(k) && state.facilities.some(f => f.type === TECHS[k].type));
      if (k) T('tech', k, null);
      break;
    }
    case 'foreign': {
      const k = Object.keys(state.relations || {}).filter(x => MARKETS[x] && state.relations[x] < 70).sort((a, b) => state.relations[b] - state.relations[a])[0];
      if (k) T('relation', k, Math.min(100, Math.ceil((state.relations[k] + 10) / 5) * 5));
      break;
    }
  }
  return out;
}
// Les étapes du calendrier de la Commission (MANDATE) dont la date tombe au plus tard dans l'année visée (ou déjà passée) : d'office.
// Une filière au choix n'y entre que si le joueur l'a choisie ; une étape sans bâtiment y entre par son nom.
function commissionObjectives(year) {
  const out = [], add = (s, kind, arg, more = '') => { const o = mkObjective(kind, arg, { mandatory: true, source: 'commission', prio: 100, why: `exigé par la Commission avant ${mandateWhen(s)}${more}` }); if (!objMet(o) && !out.some(x => x.key === o.key)) out.push({ ...o, id: state.nextId++, desk: 'commission', author: 'Commission de tutelle', dueDay: mandateDue(s) }); };
  for (const s of MANDATE) {
    if (mandateStep(s) === 'done' || dateOf(mandateDue(s)).getUTCFullYear() > year) continue;
    if (!s.build) { add(s, 'mandate', s.id); continue; }
    const L = mandateParts(s), free = s.id === 'research' && L[1].st === 'todo';
    for (const x of L) if (!['done', 'wait'].includes(x.st) && !(free && x === L[1])) add(s, 'building', x.p ? x.p.type : x.types[0], free ? ', avec un ministère de filière à votre choix' : '');
  }
  return out;
}
// Les propositions de l'écran : les échéances de la commission, puis 2 à 4 objectifs par ministre (les plus importants
// de ses recommandations, puis ses propositions propres), sans doublon ni objectif déjà atteint
function proposeObjectives(year) {
  const out = commissionObjectives(year), seen = new Set(out.map(o => o.key));
  for (const desk of planDesks()) {
    const L = ministerOf(desk), cands = [];
    for (const m of portfoliosOf(desk)) {
      let xs = [];
      try { xs = REC_GEN[m] ? REC_GEN[m]() : []; } catch (e) { console.warn('Objectifs', m, e); }
      for (const r of xs) { let o = null; try { o = recObjective(r); } catch (e) { console.warn('Objectif', r.key, e); } if (o) cands.push(o); }
      try { cands.push(...standingObjectives(m)); } catch (e) { console.warn('Objectifs du ministre', m, e); }
    }
    cands.sort((a, b) => b.prio - a.prio);
    let n = 0;
    for (const o of cands) {
      if (n >= ANNUAL_PLAN.perMinister[1]) break;
      if (seen.has(o.key) || objMet(o)) continue;
      seen.add(o.key);
      out.push({ ...o, id: state.nextId++, desk, author: L.name });
      n++;
    }
    for (const o of cands) {
      if (n >= ANNUAL_PLAN.perMinister[0]) break;
      if (seen.has(o.key) || ['building', 'tech', 'study'].includes(o.kind)) continue;
      seen.add(o.key);
      out.push({ ...o, id: state.nextId++, desk, author: L.name, why: 'déjà atteint : à tenir' });
      n++;
    }
  }
  return out;
}
// Les objectifs qu'on peut ajouter à la main : [clé, libellé]
function addableObjectives() {
  const out = [['food', 'Couverture alimentaire']];
  for (const g of Object.keys(GOODS).filter(produceFacility)) out.push(['produce:' + g, `Production ${ofGood(g)} par mois`]);
  for (const g of Object.keys(GOODS).filter(g => produceFacility(g) && !GOODS[g].localOnly && !GOODS[g].noTrade)) out.push(['exports:' + g, `Exportations ${ofGood(g)} par mois`]);
  for (const k of ['quay', 'storage', 'precarious', 'coverage', 'unemployment', 'balance', 'autonomy', 'debt', 'prospect']) out.push([k, OBJECTIVES[k].name]);
  for (const k of Object.keys(state.relations || {}).filter(x => MARKETS[x])) out.push(['relation:' + k, `Relation avec ${MARKETS[k].name}`]);
  for (const k of Object.keys(TECHS).filter(techAvailable)) out.push(['tech:' + k, `Amélioration au point : ${TECHS[k].name}`]);
  for (const id of [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)]) if (!hqBuilt(id) && PROJECTS[hqType(id)]) out.push(['building:' + hqType(id), PROJECTS[hqType(id)].name]);
  if (!buildingDone('outpost')) out.push(['building:outpost', PROJECTS.outpost.name]);
  return out.filter((x, i, a) => a.findIndex(y => y[0] === x[0]) === i);
}
// Un objectif ajouté par le joueur, avec une cible par défaut tirée de la situation d'aujourd'hui
function playerObjective(key) {
  const i = key.indexOf(':'), kind = i < 0 ? key : key.slice(0, i), arg = i < 0 ? null : key.slice(i + 1);
  if (!OBJECTIVES[kind]) return null;
  const f = { source: 'player', prio: 50, why: 'ajouté par vous' };
  if (kind === 'produce') { const t = produceFacility(arg), m = goodMonth(arg); f.target = roundTarget(m.prod + (t ? siteOutputMonth(FACILITIES[t]) : 1)); }
  if (kind === 'exports') { const m = goodMonth(arg); f.target = roundTarget(m.exp + Math.max(1, m.prod * 0.2)); }
  if (kind === 'quay') f.target = roundTarget(nominalQuay() + quayNext().gain);
  if (kind === 'coverage') f.target = coverageTarget();
  if (kind === 'prospect') f.target = state.cells.filter(c => c.reconned).length + 9;
  if (kind === 'relation') f.target = Math.min(100, Math.ceil(((state.relations[arg] || 0) + 10) / 5) * 5);
  const o = mkObjective(kind, arg, f);
  const desk = deskOf(o.ministry), L = ministerOf(desk) || ministerOf('governor');
  return { ...o, id: state.nextId++, desk: ministerOf(desk) ? desk : 'governor', author: L ? L.name : '' };
}

// ---------- La marche à suivre : les chantiers et les autres étapes de chaque objectif ----------
// Le lieu d'un nouveau chantier : comme « Préparer » (le débarquement s'il convient, sinon la case valide la plus proche
// du port, ou de la case visée), sans reprendre une case déjà prise par une autre étape du même genre
function planCell(type, taken, near = null) {
  const tpl = PROJECTS[type], home = homeCell(), free = c => !taken.has(type + ':' + c.x + ':' + c.y) && !siteError(tpl, c);
  if (!near && free(home)) return home;
  const from = near || cellOf(portDepot());
  const ok = state.cells.filter(c => isLandCell(c) && free(c)).sort((a, b) => travelDays(from, a) - travelDays(from, b));
  return ok[0] || null;
}
// Agrandir un entrepôt ou les docks d'un port : le même chantier que expandWarehouse (un niveau à prix fixe, ou une extension)
function warehouseExpansionSpec(w) {
  if (state.projects.some(p => p.type === 'expand' && p.warehouseId === w.id && ['active', 'queued', 'planned'].includes(p.status))) return 'un agrandissement de cet entrepôt est déjà commandé';
  return warehouseGrowthRecord(w);
}
// Une étape « chantier » : le gabarit (ou un agrandissement), son lieu, son coût prévu, ses matériaux et sa durée minimale
function projectStep(type, c, spec = null) {
  const tpl = PROJECTS[type];
  const rec = spec ? { ...spec, status: 'draft' } : { type, x: c.x, y: c.y, status: 'draft', materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)) };
  const plan = projectPlan(rec);
  return { key: 'p:' + type + ':' + rec.x + ':' + rec.y + (spec ? ':' + spec.warehouseId : ''), kind: 'project', type, x: rec.x, y: rec.y,
    name: spec ? spec.name : tpl.laterName && state.projects.some(p => p.type === type) ? tpl.laterName : tpl.name,
    ministry: rec.ministry || tpl.ministry, cost: plan.total, minWeeks: plan.minWeeks, materials: rec.materials, spec };
}
const actionStep = (key, text, where, apply = null) => ({ key: 'a:' + key, kind: 'action', text, where, apply });
// Des sites de production pour combler un écart (en tonnes par mois), au plus ANNUAL_PLAN.maxSites
function siteSteps(t, gapT, taken) {
  const tpl = facilityTemplate(t), def = FACILITIES[t];
  if (!tpl || !def.output) return [];
  const per = siteOutputMonth(def) * GOODS[def.output].tons, out = [];
  // Les sites de ce type déjà commandés (en cours, en file, prévus) comptent d'abord : on ne les recommande pas
  for (const p of state.projects.filter(p => p.type === tpl && ['active', 'queued', 'planned'].includes(p.status))) { out.push(existingStep(p)); gapT -= per; }
  gapT -= per * agencyNext().filter(it => it.type === tpl).length; // et ceux qu'un programme signé va ouvrir
  if (gapT <= 1e-9) return out;
  const n = per > 0 ? clamp(Math.ceil(gapT / per - 1e-9), 1, ANNUAL_PLAN.maxSites) : 1;
  for (let i = 0; i < n; i++) {
    const c = planCell(tpl, taken);
    if (!c) break;
    taken.add(tpl + ':' + c.x + ':' + c.y);
    out.push(projectStep(tpl, c));
  }
  return out;
}
// Ce qui est déjà commandé pour un bâtiment (en cours, en file, prévu) : pas de second chantier
const existingStep = p => ({ key: 'e:' + p.id, kind: 'existing', projectId: p.id, name: p.name, text: `Chantier déjà commandé : ${p.name}` });
function objSteps(o, taken) {
  const a = o.arg, out = [], gap = () => Math.max(0, objDef(o).sense === 'max' ? objValue(o) - o.target : o.target - objValue(o));
  switch (o.kind) {
    case 'food': {
      const need = state.hh ? state.hh.needT * WEEKS_PER_MONTH : 0, gapT = need * gap() / 100;
      const xs = siteSteps('farm', gapT, taken);
      out.push(...(xs.length ? xs : siteSteps('fishery', gapT, taken)));
      break;
    }
    case 'produce': {
      const t = produceFacility(a), def = t && FACILITIES[t];
      if (!t) break;
      // Des sites publics en effectif fixe sous leur maximum : les porter au maximum (fait à la validation)
      for (const f of publicSites(t).filter(f => !f.ruin && staffMode(f) !== 'auto' && Object.keys(def.max).some(q => (f.wanted[q] || 0) < maxOf(f, q))))
        out.push(actionStep('staff:' + f.id, `Porter l’effectif de ${facilityName(f)} au maximum`, 'fait à la validation', { do: 'staffMax', facilityId: f.id }));
      const raw = rawMissing(t); // la matière d'abord : son site entre dans la marche à suivre, avant l'usine
      for (const g of raw) { const xs = siteSteps(rawMaker(g), gap() * (inputsOf(def)[g] || 0.1) * GOODS[g].tons, taken); out.push(...(xs.length ? xs : [actionStep('raw:' + g, `Trouver ${ofGood(g).replace(/^de |^d’/, m => m === 'de ' ? 'du ' : 'de l’')} d’abord : aucun lieu connu pour en produire`, 'Mines › Prospection')])); }
      if (!raw.length) out.push(...siteSteps(t, Math.max(0, gap() - goodGap(a).spare) * GOODS[a].tons, taken)); // sans sa matière, l'usine attend ; ce que nos sites feraient à effectif plein compte d'abord
      for (const g of Object.keys(inputsOf(def))) if (!raw.includes(g) && goodMonth(g).prod < 1) out.push(actionStep('input:' + g,
        `Intrant : ${GOODS[g].name.toLowerCase()} n’est pas produit dans le pays${GOODS[g].localOnly ? ' et ne s’importe pas : bâtir aussi sa filière' : ' : il sera importé'}`, GOODS[g].localOnly ? 'à prévoir' : 'automatique'));
      break;
    }
    case 'exports': out.push(actionStep('sell:' + a, `Trouver un acheteur ${ofGood(a)} : mission de vente ou accord commercial`, 'Relations extérieures › Missions')); break;
    case 'quay': {
      const q = quayNext(), c = q.at && !siteError(PROJECTS[q.type], q.at) ? q.at : planCell(q.type, taken);
      const busy = state.projects.find(p => ['port', 'jetty', 'wildQuay'].includes(p.type) && ['active', 'queued', 'planned'].includes(p.status));
      if (busy) out.push(existingStep(busy)); else if (c) { taken.add(q.type + ':' + c.x + ':' + c.y); out.push(projectStep(q.type, c)); }
      break;
    }
    case 'storage': {
      const full = warehouses().filter(d => stockTons(d) / (capacityOf(d) || 1) * 100 > o.target).sort((x, y) => stockTons(y) / (capacityOf(y) || 1) - stockTons(x) / (capacityOf(x) || 1));
      for (const w of full.slice(0, ANNUAL_PLAN.maxSites)) {
        const spec = warehouseExpansionSpec(w);
        if (typeof spec !== 'string') { out.push(projectStep('expand', null, spec)); continue; }
        const c = planCell('warehouse', taken, cellOf(w));
        if (c) { taken.add('warehouse:' + c.x + ':' + c.y); out.push(projectStep('warehouse', c)); }
      }
      break;
    }
    case 'precarious': {
      const cap = homeCell(), lots = lotsAt(cap);
      if (!districtOf(cap) && cap.pop >= lots * ALERTS.housingFull) { const c = planCell('town', taken, cap); if (c) { taken.add('town:' + c.x + ':' + c.y); out.push(projectStep('town', c)); } }
      out.push(actionStep('wood', 'Bois des places (bois brut et quelques planches) : le garder en stock à portée des bourgs', 'Économie › Bilan par bien'));
      break;
    }
    case 'coverage': {
      const cells = state.cells.filter(c => c.pop >= 50 && (c.coverage || 0) < 0.5 && !siteError(PROJECTS.police, c) && !taken.has('police:' + c.x + ':' + c.y)).sort((x, y) => y.pop - x.pop);
      for (const c of cells.slice(0, ANNUAL_PLAN.maxSites)) { taken.add('police:' + c.x + ':' + c.y); out.push(projectStep('police', c)); }
      if (!cells.length) out.push(actionStep('interior', 'Budget de l’Intérieur à son besoin : la couverture suit le budget', 'Finances › Budget'));
      break;
    }
    case 'unemployment': out.push(actionStep('jobs', 'Ouvrir des sites de production (Industrie, Mines, Agriculture) ; ralentir un canal d’immigration', 'Intérieur › Immigration')); break;
    case 'balance': case 'autonomy': case 'debt':
      out.push(actionStep('fin', 'Relever la douane ou l’impôt, différer les chantiers qui ne rapportent rien', 'Finances › Taux et droits')); break;
    case 'mandate': out.push(actionStep('mandate:' + a, 'Répondre à la lettre de la Commission', 'Parapheur, Tutelle')); break;
    case 'relation': out.push(actionStep('rel:' + a, `Une mission auprès de ${MARKETS[a].name}, et des livraisons tenues`, 'Relations extérieures › Missions')); break;
    case 'tech': out.push(actionStep('tech:' + a, `Programme de recherche « ${TECHS[a].name} » : lancé le 1er janvier avec 1 équipe, rythme normal${ministryActive('research') ? '' : ' (il faut d’abord le Bureau de la recherche)'}`, 'Recherche › Arbres')); break;
    case 'prospect': out.push(actionStep('prospect', 'Une mission de géologues dans une région de plus', 'Mines › Prospection')); break;
    case 'study': { const [x, y] = String(a).split(',').map(Number); out.push(actionStep('study:' + a, `Lancer l’étude détaillée ${affDe(cityName(cellAt(x, y)))}`, 'Mines › Prospection')); break; }
    case 'building': {
      const b = buildingParts(a), here = p => !b.at || (p.x === b.x && p.y === b.y);
      const busy = state.projects.find(p => p.type === b.type && here(p) && ['active', 'queued', 'planned'].includes(p.status));
      if (busy) { out.push(existingStep(busy)); break; }
      const c = b.at ? cellAt(b.x, b.y) : planCell(b.type, taken);
      if (c && !siteError(PROJECTS[b.type], c)) { taken.add(b.type + ':' + c.x + ':' + c.y); out.push(projectStep(b.type, c)); }
      else out.push(actionStep('nosite:' + b.type, `Aucun emplacement possible aujourd’hui pour ${PROJECTS[b.type].name.toLowerCase()}`, 'à revoir'));
      break;
    }
  }
  return out;
}
// Les étapes de tous les objectifs gardés (les lignes retirées par le joueur restent retirées), puis l'ordre du programme
function computePlanSteps(pl) {
  const taken = new Set(), removed = pl.removed || {};
  pl.steps = {};
  const cut = propsCutter(pl); // les orientations de septembre écartent des chantiers (sim_propos.js)
  for (const o of pl.objectives.filter(x => x.keep)) {
    let xs = [];
    try { xs = objSteps(o, taken); } catch (e) { console.warn('Marche à suivre', o.key, e); }
    for (const s of xs) { const k = o.id + '|' + s.key; s.cut = cut(o, s); s.keep = !removed[k] && !(s.cut && !(pl.rescue || {})[k]); }
    pl.steps[o.id] = xs;
  }
  pl.order = programOrder(pl);
}

// ---------- Le programme de l'année face au plafond des Travaux publics ----------
// Plafond de l'année qui vient, estimé : la valeur absolue, ou la part des dépenses publiques ou du PIB des 12 derniers mois
function nextCapEstimate() {
  if (state.planning && state.planning.session) return Object.values(state.planning.session.grant).reduce((t, g) => t + g.capex, 0); // ce que l'arbitrage accorde aux chantiers
  const c = worksCapCfg();
  if (c.mode === 'absolute') return c.absolute;
  return c.mode === 'publicShare' ? c.publicShare * publicSpendingYear() : c.gdpShare * gdpYear();
}
// Ce qui reste à dépenser sur un chantier public
function projectLeft(p) {
  const total = p.btp ? fullPrice(p) : projectPlan(p).total;
  if (p.type === 'road' && !p.btp) return Math.max(0, total - p.segments.map(projectById).filter(Boolean).reduce((t, x) => t + (x.spent || 0), 0));
  return Math.max(0, total - (p.spent || 0));
}
// Les chantiers de l'année en cours probablement reportés : en suivant la file, chacun dépense au plus à son rythme
// (coût ÷ durée minimale) jusqu'au 31 décembre, dans ce qui reste du plafond ; un chantier en file ne démarre que s'il reste
// une place aux Travaux publics. Ce qui ne tient pas passe à l'année suivante (carry).
function carryOver() {
  const end = Date.UTC(planYearNow(), 11, 31), weeks = Math.max(0, (end - gameDate().getTime()) / (7 * 86400000));
  let capLeft = Math.max(0, budgetLeft('works')), running = 0;
  const slots = worksSlots().n, out = [];
  const drop = (state.planning || {}).drop || {}; // ce que le Gouverneur abandonne pendant la session
  for (const p of worksOrder()) {
    if (drop[p.id]) continue; const left = projectLeft(p), plan = projectPlan(p);
    let can = 0;
    const runs = p.status === 'active' ? !(p.hold && ['cap', 'plan'].includes(p.hold.kind)) : running < slots;
    if (runs && !(p.hold && p.hold.kind === 'treasury')) { can = Math.min(left, plan.total / Math.max(1, plan.minWeeks) * weeks, capLeft); running++; }
    capLeft -= can;
    if (left - can > 1) out.push({ p, left, carry: left - can, started: p.status === 'active' });
  }
  return out;
}
// L'ordre du programme : les chantiers en file reportés d'abord, puis les chantiers gardés dans l'ordre des objectifs ;
// l'ordre déjà réglé par le joueur est gardé pour ce qui reste
function programOrder(pl) {
  const keys = carryOver().filter(x => !x.started).map(x => 'c:' + x.p.id);
  for (const o of pl.objectives) if (o.keep) for (const s of pl.steps[o.id] || []) if (s.kind === 'project' && s.keep) keys.push('s:' + o.id + ':' + s.key);
  const prev = (pl.order || []).filter(k => keys.includes(k));
  return [...prev, ...keys.filter(k => !prev.includes(k))];
}
// Les lignes du programme : les chantiers en cours qui débordent (en tête, fixes), puis l'ordre réglé ; coût sur l'année,
// cumul et place sous le plafond estimé
function programRows(pl) {
  const carry = carryOver(), cap = nextCapEstimate(), rows = [];
  for (const x of carry.filter(x => x.started)) rows.push({ kind: 'carry', key: 'c:' + x.p.id, p: x.p, name: x.p.name, cost: x.carry, fixed: true, ministry: x.p.ministry, where: x.p.type === 'road' ? 'piste' : cityName(x.p) });
  for (const k of pl.order || []) {
    if (k.startsWith('c:')) { const x = carry.find(y => 'c:' + y.p.id === k); if (x) rows.push({ kind: 'carry', key: k, p: x.p, name: x.p.name, cost: x.carry, ministry: x.p.ministry, where: x.p.type === 'road' ? 'piste' : cityName(x.p) }); continue; }
    const [, oid, ...rest] = k.split(':'), sk = rest.join(':'), o = pl.objectives.find(y => y.id === Number(oid)), s = o && (pl.steps[o.id] || []).find(y => y.key === sk);
    if (s && s.keep) rows.push({ kind: 'step', key: k, o, s, name: s.name, cost: s.cost, ministry: s.ministry, where: cityName(cellAt(s.x, s.y)) });
  }
  let cum = 0;
  const paid = pl.session ? sessionPaid(pl, rows) : null;
  if (paid) rows.sort((a, b) => paid.has(b.key) - paid.has(a.key)); // les chantiers payés d'abord, dans leur ordre
  for (const r of rows) { cum += r.cost; r.cum = cum; r.beyond = paid ? !paid.has(r.key) : cum > cap + 1e-6; }
  return { rows, cap, total: cum, carry: rows.filter(r => r.kind === 'carry').reduce((t, r) => t + r.cost, 0) };
}
// ---------- L'écran : ouverture, validation, préparation, démarrage ----------
function openPlanning(year) {
  districtsPresentBudgets(year); // lot A2 : un district qui n'a pas présenté son budget en septembre (partie chargée entre-temps) le présente à l'ouverture de l'écran
  state.planning = { year, day: state.day, page: 0, objectives: proposeObjectives(year), removed: {}, order: null, steps: {}, defenseCap: null, defenseCapEdited: false, dgrants: {}, ogrants: {} };
  computePlanSteps(state.planning);
  bilanWrite(year); // les quatre dossiers du 1er septembre (sim_bilan.js)
  addLog(`Budget ${year} : les quatre groupes remettent leur bilan, et les ministères présentent leurs demandes. Leurs propositions viennent le 15 septembre, la session s’ouvre le 1er octobre. Les bilans se lisent au Cabinet.`);
}
// Retirer ou reprendre un objectif (les échéances de la commission restent), changer sa cible, en ajouter un
function planToggleObjective(id) {
  const o = (state.planning || {}).objectives?.find(x => x.id === id);
  if (!o || o.mandatory) return 'Une échéance de la commission ne se retire pas.';
  o.keep = !o.keep;
  computePlanSteps(state.planning);
  return null;
}
function planSetTarget(id, v) {
  const o = (state.planning || {}).objectives?.find(x => x.id === id);
  if (!o || objDef(o).sense === 'done' || !isFinite(v)) return;
  o.target = objDef(o).unit === 'money' ? v : Math.max(0, v);
  computePlanSteps(state.planning);
}
// Plafond d'effectifs de la Défense (lot R13a) : proposé = besoins actuels + besoins des chantiers du programme ; modifiable
function planSetDefenseCap(q, v) {
  const pl = state.planning;
  if (!pl || !isFinite(v)) return;
  pl.defenseCap = { ...defensePlanCap(pl), [q]: Math.max(0, Math.round(v)) };
  pl.defenseCapEdited = true;
}
// La dotation d'un district pour l'année : une somme (24 décembre 2026) ; elle couvre d'abord le manque de son fonctionnement, puis ses chantiers
function planSetDistrictGrant(id, v) {
  const pl = state.planning, d = districtById(id);
  if (!pl || !d || !d.budget || d.budget.year !== pl.year || !isFinite(v)) return;
  const op = Math.min(Math.max(0, Math.round(v)), d.budget.opAsk || 0);
  (pl.ogrants = pl.ogrants || {})[id] = op; pl.dgrants[id] = clamp(Math.round(v) - op, 0, d.budget.ask);
}
function planAddObjective(key) {
  const pl = state.planning;
  if (!pl) return null;
  if (pl.objectives.some(o => o.key === key)) { const o = pl.objectives.find(x => x.key === key); o.keep = true; computePlanSteps(pl); return null; }
  const o = playerObjective(key);
  if (!o) return 'Objectif inconnu.';
  pl.objectives.push(o);
  computePlanSteps(pl);
  return null;
}
function planToggleStep(oid, key) {
  const pl = state.planning;
  if (!pl) return;
  const k = oid + '|' + key;
  const s = (pl.steps[oid] || []).find(x => x.key === key);
  if (s && s.cut && !s.keep) { delete pl.removed[k]; (pl.rescue = pl.rescue || {})[k] = true; } // écarté par une orientation de septembre : on le reprend
  else if (pl.removed[k]) delete pl.removed[k]; else pl.removed[k] = true;
  computePlanSteps(pl);
}
function planMove(key, dir) {
  const pl = state.planning, o = pl && pl.order, i = o ? o.indexOf(key) : -1, j = i + dir;
  if (i < 0 || j < 0 || j >= o.length) return;
  [o[i], o[j]] = [o[j], o[i]];
}
// Un chantier prévu : le chantier tel que « Préparer » le fait (ou l'agrandissement), au statut « prévu » ; son lieu est revu
// s'il ne convient plus
function createPlannedProject(s, o, year) {
  let p;
  if (s.spec) {
    const sp = warehouseExpansionSpec(depotById(s.spec.warehouseId) || {});
    if (typeof sp === 'string') return sp;
    p = newProjectRecord(sp);
    state.projects.push(p);
  } else {
    let c = cellAt(s.x, s.y);
    if (siteError(PROJECTS[s.type], c)) c = planCell(s.type, new Set());
    if (!c) return 'aucun emplacement possible';
    p = createProject(s.type);
    p.x = c.x; p.y = c.y;
    placeStone(p);
  }
  p.status = 'planned';
  p.planYear = year;
  p.planCost = s.cost || projectPlan(p).total;
  p.objectiveId = o.id;
  p.history.unshift({ day: state.day, msg: `Prévu au programme ${year} (objectif : ${objTitle(o).toLowerCase()}).` });
  return p;
}
function applyPlanAction(s) {
  if (!s.apply) return;
  if (s.apply.do === 'staffMax') { const f = facilityById(s.apply.facilityId); if (f) for (const q of staffKeys(FACILITIES[f.type])) f.wanted[q] = maxOf(f, q); }
}
// Valider le programme : les chantiers gardés deviennent « prévus », les réglages simples sont faits, le programme est gardé
function validatePlanning() {
  const pl = state.planning;
  if (!pl) return 'Aucun écran des objectifs ouvert.';
  computePlanSteps(pl);
  sessionState(pl);
  { const X = sessionSums(pl); if (X.left < -Math.max(100, X.envelope * 0.01) && X.left < sessionFloor(pl) - 100) return `Il manque ${fmt(Math.round(-X.left))} : coupez, ou empruntez.`; }
  for (const id in pl.drop || {}) { const p = projectById(Number(id)); if (p && p.status === 'queued' && !p.tender) { p.status = 'stopped'; p.endDay = state.day; } }
  const year = pl.year, objs = pl.objectives.filter(o => o.keep), order = [], paid = sessionPaid(pl, programRows(pl).rows), vote = sessionVoteOf(pl);
  for (const k of pl.order) {
    if (k.startsWith('s:') && !paid.has(k)) continue; // pas d'argent cette année : le ministère le redemandera
    if (k.startsWith('c:')) { const p = projectById(Number(k.slice(2))); if (p && p.status === 'queued') { order.push(p.id); p.carriedTo = year; } continue; }
    const [, oid, ...rest] = k.split(':'), sk = rest.join(':'), o = objs.find(x => x.id === Number(oid)), s = o && (pl.steps[o.id] || []).find(x => x.key === sk);
    if (!s || !s.keep) continue;
    const p = createPlannedProject(s, o, year);
    if (typeof p === 'string') { s.dropped = p; addLog(`Programme ${year} : « ${s.name} » retiré (${p}).`); continue; }
    s.projectId = p.id;
    order.push(p.id);
  }
  for (const o of objs) for (const s of pl.steps[o.id] || []) if (s.kind === 'action' && s.keep) applyPlanAction(s);
  const est = programRows(pl);
  est.districtGrants = districtsVote(year, pl.dgrants || {}, pl.ogrants || {}); // lot A2 : dotations accordées aux districts
  state.plans = state.plans || {};
  state.plans[year] = { year, validatedDay: state.day, launched: false, cap: est.cap, total: est.total, order, vote, budget: planBudget(est, year),
    objectives: objs.map(o => ({ id: o.id, kind: o.kind, arg: o.arg, key: o.key, ministry: o.ministry, desk: o.desk, author: o.author, target: o.target, base: o.base, source: o.source, mandatory: o.mandatory, why: o.why, dueDay: o.dueDay ?? null,
      steps: (pl.steps[o.id] || []).filter(s => s.keep).map(s => ({ key: s.key, kind: s.kind, name: s.name || s.text, where: s.where || null, projectId: s.projectId ?? null, cost: s.cost || 0, dropped: s.dropped || null })) })) };
  state.plans[year].defenseCap = defensePlanCap(pl); // lot R13a : plafond d'effectifs de la Défense
  state.plans[year].defenseCapEdited = !!pl.defenseCapEdited;
  propsVote(pl, state.plans[year]); // les programmes et les missions prévalidés partent le 1er janvier (sim_propos.js)
  for (const y in state.plans) if (Number(y) < year - 10) delete state.plans[y];
  state.planning = null;
  state.planDoneFor = year;
  const n = order.length, gov = ministerOf('governor');
  addLog(`Programme ${year} arrêté : ${fmt(objs.length)} objectif${objs.length > 1 ? 's' : ''}, ${fmt(n)} chantier${n > 1 ? 's' : ''} (${fmt(vote.works)} votés pour les chantiers, ${fmt(vote.borrow)} d’emprunt). D’octobre à décembre, on prépare ; les chantiers démarrent le 1er janvier.`);
  recordChoice('Objectifs annuels', `programme ${year} : ${objs.map(objTitle).join(' ; ')}`, `${fmt(n)} chantiers, ${fmt(est.total)} pour un plafond estimé de ${fmt(est.cap)}`);
  journalOfficiel('governor', gov ? gov.name : '', `Objectifs de l’année ${year}`, `${fmt(objs.length)} objectifs, ${fmt(n)} chantiers prévus`);
  return null;
}
// Partie sans joueur (tests) : l'écran se clôt sur les propositions telles quelles
function autoPlan() { let n = 0; while (state.planning && n++ < 3) validatePlanning(); }
// Les premiers chantiers prévus, préparés d'octobre à décembre : autant que de places libres aux Travaux publics au 1er janvier,
// et au moins ANNUAL_PLAN.prepSlots
function planPrepProjects() {
  const P = planOf(planYearNow() + 1);
  if (!P || P.launched) return [];
  const list = P.order.map(projectById).filter(p => p && p.status === 'planned');
  const free = worksSlots().n - worksOrder().filter(p => p.status === 'active').length;
  return list.slice(0, Math.max(ANNUAL_PLAN.prepSlots, free));
}
// Préparation : la Société nationale commande leurs matériaux (stockTargets, au port d'arrivée) et le corps recrute
// jusqu'à l'effectif maximal des chantiers en cours et des premiers chantiers prévus
function prepareAnnualPlan(P) {
  const prep = planPrepProjects();
  if (!prep.length) return;
  if (state.corpsDismissed) recallCorps();
  const need = {}, raised = [];
  for (const p of [...worksOrder().filter(x => x.status === 'active' && x.type !== 'road' && !x.hold), ...prep]) for (const q in p.labor) need[q] = (need[q] || 0) + p.labor[q].max;
  for (const q in need) if (q in state.corps && (state.corps[q] || 0) < need[q]) { state.corps[q] = need[q]; raised.push(`${fmtP(need[q])} ${q}`); }
  if (raised.length) addLog(`Préparation du programme ${P.year} : le corps des ouvriers recrute (effectif visé : ${raised.join(', ')}).`);
  if (!P.prepNoted) {
    P.prepNoted = true;
    addLog(`Préparation du programme ${P.year} : la ${DISTRIBUTION.name} commande les matériaux de ${prep.map(p => `« ${p.name} »`).join(', ')}, livrés au port d’arrivée.`);
  }
}
// Le 1er janvier : les chantiers prévus entrent dans la file, dans l'ordre du programme, derrière les chantiers en cours et
// ceux commandés hors programme ; les chantiers en file reportés gardent leur rang dans le programme
function launchAnnualPlan(P) {
  P.launched = true;
  defenseApplyPlanCap(P);
  P.launchDay = state.day;
  if (!P.refused) propsLaunch(P);
  const order = P.order.map(projectById).filter(p => p && (p.status === 'planned' || p.status === 'queued'));
  const others = worksOrder().filter(p => !order.includes(p));
  let rank = Math.max(0, ...others.map(prioOf)) + 1, n = 0;
  for (const p of order) {
    if (p.status === 'planned') {
      const guard = !ministryActive(p.ministry) && hqType(p.ministry) !== p.type ? `le ministère ${duMinistere(p.ministry)} n’existe pas encore` : null;
      const err = guard || siteError(PROJECTS[p.type], cellAt(p.x, p.y), p);
      if (err) {
        p.status = 'draft'; // revient en préparation : le joueur choisit un autre lieu ou l'abandonne
        p.history.unshift({ day: state.day, msg: `Ne peut pas entrer dans la file : ${err}. Revient en préparation.` });
        pushEvent('plandrop:' + p.id, 1, `Programme ${P.year} : « ${p.name} » ne peut pas démarrer (${err}) ; il revient en préparation.`, goProjects());
        continue;
      }
      p.status = 'queued';
      p.blockers = [];
      p.history.unshift({ day: state.day, msg: `Programme ${P.year} : entre dans la file des Travaux publics.` });
      n++;
    }
    p.priority = rank++;
  }
  // Lot BV4-6 : une étape « Programme de recherche » gardée se lance seule, avec 1 équipe au rythme normal ; un refus laisse une ligne au journal
  for (const o of P.objectives || []) for (const s of o.steps || []) {
    if (s.kind !== 'action' || !String(s.key).startsWith('a:tech:')) continue;
    const k = String(s.key).slice(7);
    if (!TECHS[k]) continue;
    const err = startProgram(k, 1, 'normal');
    if (err) addLog(`Programme ${P.year} : le programme de recherche « ${TECHS[k].name} » n’a pas pu partir (${err.replace(/\.$/, '')}) ; il reste à lancer à la main (Recherche › Arbres).`);
  }
  for (const p of state.projects.filter(x => x.hold && x.hold.kind === 'plan')) releaseProject(p, `programme ${P.year}`);
  if (state.corpsDismissed && n) recallCorps();
  addLog(`Programme ${P.year} : ${fmt(n)} chantier${n > 1 ? 's' : ''} prévu${n > 1 ? 's' : ''} entre${n > 1 ? 'nt' : ''} dans la file des Travaux publics ; ils démarrent dans l’ordre, selon les équipes et le plafond.`);
}
// Un chantier commandé hors programme : il passe devant les chantiers du programme encore en file (décision prise sur le plafond)
function markOffProgram(p) {
  const y = planYearNow(), P = planOf(y), N = planOf(y + 1);
  if (p.planYear || (!P && !N)) return;
  p.offProgram = (P || N).year;
  const prog = worksOrder().filter(x => x.status === 'queued' && x !== p && (x.planYear === y || x.carriedTo === y));
  if (prog.length) p.priority = Math.min(...prog.map(prioOf)) - 0.5;
}
// Ce qu'un chantier hors programme ferait au programme : le plafond qu'il prend, et les chantiers prévus qui passeraient alors
// à l'année suivante (ceux qui tenaient sous le plafond et n'y tiennent plus)
function offProgramImpact(cost) {
  const y = planYearNow(), P = planOf(y), N = planOf(y + 1);
  if (!P && !N) return null;
  const list = [];
  let capLeft;
  if (P && P.launched) {
    capLeft = Math.max(0, budgetLeft('works'));
    for (const p of worksOrder()) list.push({ name: p.name, cost: projectLeft(p), prog: p.status === 'queued' && (p.planYear === y || p.carriedTo === y) });
  } else {
    capLeft = N.cap;
    for (const x of carryOver()) list.push({ name: x.p.name, cost: x.carry, prog: !x.started });
    for (const p of N.order.map(projectById).filter(p => p && p.status === 'planned')) list.push({ name: p.name, cost: projectPlan(p).total, prog: true });
  }
  // Les chantiers en cours et ceux déjà commandés hors programme passent devant : leur reste compte d'abord
  const ahead = list.filter(r => !r.prog).reduce((t, r) => t + r.cost, 0);
  const fits = extra => { let cum = ahead + extra; return list.map(r => r.prog ? (cum += r.cost) <= capLeft + 1e-6 : true); };
  const before = fits(0), after = fits(cost);
  return { year: P && P.launched ? y : N.year, capLeft, bumped: list.filter((r, i) => r.prog && before[i] && !after[i]).map(r => r.name) };
}
// Chaque semaine, après le plafond et avant la file : écran du 1er octobre, préparation, démarrage du 1er janvier
function annualPlanWeek() {
  annualPlanInit();
  const y = planYearNow();
  sessionApply(y); // le budget voté s'applique, ou l'ancien est reconduit
  budgetVoteDay();
  const P = planOf(y);
  if (P && !P.launched) launchAnnualPlan(P);
  if (P) planYearWeek(P);
  const Q = planOf(y - 1);
  if (Q && Q.launched && !Q.reviewed) reviewAnnualPlan(Q);
  planExceptionsWeek(y);
  const N = planOf(y + 1);
  if (N && !N.launched) prepareAnnualPlan(N);
  annualPlanOpen();
}
// Partie antérieure chargée après le 1er octobre : son premier écran viendra au prochain 1er octobre
function annualPlanInit() {
  if (state.planInit) return;
  state.planInit = true;
  const y = planYearNow(), m = gameDate().getUTCMonth();
  if (m >= ANNUAL_PLAN.month && y >= ANNUAL_PLAN.firstYear && !planOf(y + 1) && !state.planning) state.planDoneFor = Math.max(state.planDoneFor || 0, y + 1);
}
// L'écran s'ouvre le 1er octobre (vérifié chaque jour par l'horloge, et chaque semaine par sécurité)
function annualPlanOpen() {
  bilanDay();
  annualPlanInit();
  const y = planYearNow(), first = y > ANNUAL_PLAN.firstYear || (y === ANNUAL_PLAN.firstYear && gameDate().getUTCMonth() >= SESSION.asks[0]);
  if (first && state.day >= sessionDay(y, SESSION.asks) && (state.planDoneFor || 0) < y + 1 && !state.planning) openPlanning(y + 1);
  propsDay();
  if (state.planning && !state.planning.show && !state.planning.later && gameDate().getUTCMonth() >= ANNUAL_PLAN.month) { state.planning.show = true; state.planning.page = 0; } // le 1er octobre, la conférence s'ouvre d'elle-même
}

// ---------- Objectifs annuels, lot 2 : budget prévisionnel et exécuté, bilan du 1er janvier, exceptions en dossiers ----------
// Budget prévisionnel, figé à la validation (octobre) : recettes propres et dépenses courantes au rythme des 12 derniers mois,
// dotation de l'année visée, chantiers publics du programme ; par ministère, son fonctionnement (au rythme d'aujourd'hui)
// et ses chantiers au programme (porteur)
function planBudget(est, year) {
  const H = state.history.slice(-WEEKS_PER_YEAR), k = H.length ? WEEKS_PER_YEAR / H.length : 0;
  const sum = f => H.reduce((t, r) => t + (r[f] || 0), 0) * k;
  const by = {};
  const add = (m, f, v) => { if (!m || !(v > 0.5)) return; const x = by[m] = by[m] || { opex: 0, capex: 0 }; x[f] += v; };
  for (const m in MINISTRY_OPEX) add(m, 'opex', opexRunning(m) * 12);
  for (const r of est.rows) add(r.ministry, 'capex', r.cost);
  return { own: sum('own'), endowment: endowmentForecast(year), current: sum('recurring'), works: est.total, cap: est.cap, by, districtGrants: est.districtGrants || 0 };
}
// Relevés de l'année du programme : au premier relevé de l'année, la dépense déjà faite par chaque chantier public en cours ;
// chaque semaine, le fonctionnement consommé par chaque ministère
function planYearWeek(P) {
  if (!P.exec) {
    P.exec = { opex: {}, base: {}, maxId: state.nextId };
    for (const p of state.projects) if (statePaid(p) && p.status !== 'done') P.exec.base[p.id] = p.spent || 0;
  }
  for (const m in MINISTRY_OPEX) { const v = opexRunning(m) / WEEKS_PER_MONTH; if (v > 0) P.exec.opex[m] = (P.exec.opex[m] || 0) + v; }
}
// Pourquoi un chantier du programme n'est pas achevé au 31 décembre (matériaux, ouvriers, plafond, fonds)
function projectMissReason(p, capHit) {
  if (!p) return 'chantier retiré du programme';
  if (p.status === 'done') return null;
  const n = `« ${p.name} »`;
  if (p.status === 'draft' || p.status === 'planned') return `${n} : n’a pas pu entrer dans la file`;
  if (p.hold) return `${n} : ${p.hold.kind === 'cap' ? 'plafond' : p.hold.kind === 'plan' ? 'dépassement de coût refusé' : p.hold.kind === 'pause' ? 'ministère en pause' : 'fonds'}`;
  if (p.status === 'queued') return `${n} : jamais démarré (${capHit ? 'plafond' : 'pas de place dans la file'})`;
  const b = (p.blockers || [])[0] || '';
  return `${n} : ${!p.working && /manque|camp/.test(b) ? 'matériaux' : !p.working && /ouvrier|corps|actif/.test(b) ? 'ouvriers' : 'pas fini'} (${fmt(Math.round(p.progress * 100))} %)`;
}
function objMissReason(o, capHit) {
  const ids = (o.steps || []).map(s => s.projectId).filter(x => x !== null && x !== undefined);
  const why = [...new Set(ids.map(id => projectMissReason(projectById(id), capHit)).filter(Boolean))];
  if (why.length) return why.join(' ; ');
  if (ids.length) return 'chantiers achevés : leur effet n’a pas suffi';
  return (o.steps || []).length ? 'les étapes engagées n’ont pas suffi' : 'aucune étape engagée';
}
// La fiche du ministre : celui qui a proposé l'objectif ; pour une échéance de la commission, le ministre du porteur
function objMinister(o) {
  const P = state.people || {}, all = [P.governor, ...Object.values(P.ministers || {})].filter(Boolean);
  return (o.desk !== 'commission' && all.find(L => L.name === o.author)) || ministerOf(deskOf(o.ministry)) || null;
}
// Le 1er janvier (premier relevé de l'année), le bilan de l'année close : chaque objectif atteint ou manqué, avec la raison ;
// le budget prévu en octobre face à l'exécuté ; noté dans la fiche de chaque ministre et rangé aux archives du Gouverneur
function reviewAnnualPlan(Q) {
  Q.reviewed = true;
  const R = state.yearReports = state.yearReports || { economy: [], enterprises: [] };
  const eco = (R.economy || []).find(e => e.year === Q.year) || null;
  const W = (state.worksCapHist || []).find(h => h.year === Q.year) || null;
  const capHit = !!W && W.cap > 0 && W.spent >= W.cap - 1;
  const objectives = Q.objectives.map(o => {
    const v = objValue(o), met = !!objMet(o, v), L = objMinister(o);
    return { title: objTitle(o), target: objTargetText(o), value: objFmt(o, v), met, why: met ? '' : objMissReason(o, capHit), ministry: o.ministry, minister: L ? L.name : null, mandatory: !!o.mandatory };
  });
  // Exécuté : comptes de l'année close (rapport annuel), exercice des Travaux publics, relevés du programme
  const X = Q.exec || { opex: {}, base: {}, maxId: Infinity }, by = {};
  const add = (m, f, v) => { if (!m || !(v > 0.5)) return; const x = by[m] = by[m] || { opex: 0, capex: 0 }; x[f] += v; };
  for (const m in X.opex) add(m, 'opex', X.opex[m]);
  for (const p of state.projects) if (statePaid(p)) add(p.ministry, 'capex', p.id in X.base ? (p.spent || 0) - X.base[p.id] : p.id >= X.maxId ? p.spent || 0 : 0);
  const done = { own: eco ? eco.own : null, endowment: eco ? eco.endowment : null, current: eco ? eco.current : null, works: W ? W.spent : null, cap: W ? W.cap : null, by, districtGrants: districtGrantsYear(Q.year) };
  const projects = Q.order.map(id => { const p = projectById(id); return { name: p ? p.name : 'chantier retiré', ministry: p ? p.ministry : null, state: !p ? 'retiré' : p.status === 'done' ? 'achevé' : 'reporté' }; });
  const met = objectives.filter(x => x.met).length;
  R.plans = [{ year: Q.year, objectives, met, projects, budget: Q.budget || null, done, partial: !Q.exec }, ...(R.plans || []).filter(x => x.year !== Q.year)].slice(0, 40);
  // La confiance : un ministre dont les objectifs sont atteints
  { const M = {}; Q.objectives.forEach((o, i) => { if (objectives[i].met && !o.mandatory) M[o.ministry] = (M[o.ministry] || 0) + LOYALTY.goal; }); for (const m in M) changeLoyalty(m, Math.min(LOYALTY.goalMax, M[m]), `ses objectifs de ${Q.year} ont été atteints`); }
  // Fiche du ministre : objectifs atteints sur proposés, et ceux qu'il a manqués
  const per = new Map();
  Q.objectives.forEach((o, i) => {
    const L = objMinister(o);
    if (!L) return;
    const x = per.get(L) || { year: Q.year, met: 0, total: 0, missed: [] };
    x.total++;
    if (objectives[i].met) x.met++; else x.missed.push(objectives[i].title);
    per.set(L, x);
  });
  for (const [L, x] of per) L.record = [...(L.record || []).filter(r => r.year !== Q.year), x].slice(-20);
  const late = projects.filter(x => x.state === 'reporté').length, gov = ministerOf('governor');
  addLog(`Bilan des objectifs ${Q.year} : ${fmt(met)} sur ${fmt(objectives.length)} atteints ; ${fmt(late)} chantier${late > 1 ? 's' : ''} du programme reporté${late > 1 ? 's' : ''}. Rangé aux archives du Gouverneur, noté dans la fiche des ministres.`);
  journalOfficiel('governor', gov ? gov.name : '', `Bilan des objectifs ${Q.year}`, `${fmt(met)} objectifs atteints sur ${fmt(objectives.length)}`);
}

// Exceptions du programme, en dossier (au parapheur quand il existera) : chantier arrêté, dépassement de coût, échéance de la commission
const PLAN_EXCEPTIONS = ['planBlocked', 'planOverrun', 'planUrgent'];
// Le remède d'un chantier du programme arrêté : une commande hors réserves (bien importable, ni en stock ni commandé, avec le
// siège du Commerce), ou un recrutement du corps (ouvriers tous pris, sans poste vacant) ; sans remède, pas de dossier
function blockedRemedy(p) {
  const d = depotById(p.depotId);
  if (d && hqBuilt('commerce')) for (const m in p.materials) {
    const short = p.materials[m] - p.consumed[m] - (d.stock[m] || 0) - giftOn(p, m), w = materialWhere(m, d);
    if (short < 1e-6 || GOODS[m].localOnly || w.road + w.port + w.sea >= 0.5) continue;
    const qty = Math.ceil(short), q = importQuote(m, qty);
    return { kind: 'import', good: m, qty, cost: q.cost, delay: `arrivée le ${shortDate(q.arriveDay)}`,
      text: `${GOODS[m].name.toLowerCase()} manque${GOODS[m].fp ? 'nt' : ''}, ni en stock ni commandé`, effect: `Commander ${cargo(m, qty)} hors réserves, livrés au chantier.` };
  }
  for (const q in p.labor) {
    if (p.laborDone[q] >= p.labor[q].monthMen - 1e-9 || (p.workers[q] || 0) > 0 || corpsWanted(q) > corpsHired(q)) continue;
    const target = Math.min(corpsCap(q), (state.corps[q] || 0) + p.labor[q].max);
    if (target <= corpsWanted(q)) continue;
    return { kind: 'corps', q, target, cost: 0, delay: 'le corps recrute 15 % de l’écart par semaine', text: `les ouvriers ${q} du corps sont tous pris`, effect: `Porter le corps des ouvriers à ${fmtP(target)} ${q}.` };
  }
  return null;
}
function planExceptionCheck(type, p, y) {
  const A = ANNUAL_PLAN;
  if (type === 'planBlocked') {
    if (p.status !== 'active' || p.hold || (p.stuckWeeks || 0) < A.blockedWeeks) return null;
    const r = blockedRemedy(p);
    if (!r) return null;
    return { ministry: 'works', title: `Chantier arrêté : ${p.name}`, text: `Depuis ${fmt(p.stuckWeeks)} semaines, ${p.name} (programme ${y}) n’avance plus : ${r.text}.`,
      cost: r.cost, delay: r.delay, effect: r.effect, refusal: 'Le chantier attend ; l’objectif peut être manqué.', data: { kind: r.kind, good: r.good, qty: r.qty, q: r.q, target: r.target } };
  }
  if (type === 'planOverrun') {
    if (p.status !== 'active' || p.hold || p.overrunOk || !p.planCost) return null;
    const est = (p.spent || 0) + projectPlan(p).total * Math.max(0, 1 - p.progress);
    if (est <= p.planCost * (1 + A.overrunShare)) return null;
    return { ministry: p.ministry, title: `Dépassement de coût : ${p.name}`, noPenalty: true, acceptLabel: 'Continuer', refuseLabel: 'Suspendre jusqu’au 1er janvier',
      text: `Prévu ${fmt(p.planCost)} au programme, ${p.name} coûtera environ ${fmt(est)} (+${fmt((est / p.planCost - 1) * 100)} %) : ${fmt(p.spent || 0)} déjà dépensés, le reste au prix d’aujourd’hui.`,
      cost: 0, delay: 'immédiat', effect: 'Continuer : le surcoût est pris sur le plafond des Travaux publics de l’année.', refusal: `Suspendre le chantier : il reprend le 1er janvier ${y + 1}, en tête du programme.`, data: {} };
  }
  // Échéance de la commission : le chantier attend encore dans la file, derrière un chantier sans échéance de la commission
  // (hors programme, ou ordre changé) ; un seul dossier de ce genre à la fois
  const P = planOf(y), dueOf = x => { const o = P && P.objectives.find(z => z.mandatory && z.dueDay !== null && z.dueDay !== undefined && z.steps.some(s => s.projectId === x.id)); return o ? o.dueDay : null; };
  const due = dueOf(p);
  if (due === null || p.status !== 'queued' || due - state.day > A.urgentMonths * 30.44 || state.dossiers.some(d => d.type === 'planUrgent')) return null;
  const order = worksOrder().filter(x => x.status === 'queued'), rank = order.indexOf(p) + 1;
  if (!order.slice(0, rank - 1).some(x => dueOf(x) === null)) return null;
  const o = { dueDay: due };
  return { ministry: p.ministry, title: `Échéance de la commission : ${p.name}`, text: `La commission exige ${p.name} avant le ${shortDate(o.dueDay)} ; il attend encore dans la file des Travaux publics (rang n° ${fmt(rank)}).`,
    cost: 0, delay: 'immédiat', effect: 'Le mettre en tête de la file : il démarre à la première place libre.', refusal: 'Il garde son rang ; l’échéance de la commission peut être manquée.', data: {} };
}
// Un dossier d'exception toujours d'actualité ?
function planExceptionStill(d) {
  const p = projectById(d.data.projectId);
  if (!p) return false;
  if (d.type === 'planUrgent') return p.status === 'queued';
  return p.status === 'active' && !p.hold && (d.type !== 'planBlocked' || (p.stuckWeeks || 0) >= ANNUAL_PLAN.blockedWeeks);
}
// Chaque semaine : avancement des chantiers du programme, dossiers devenus sans objet retirés, nouveaux dossiers
function planExceptionsWeek(y) {
  state.dossiers = state.dossiers.filter(d => !PLAN_EXCEPTIONS.includes(d.type) || planExceptionStill(d));
  for (const p of state.projects) {
    if (!statePaid(p) || !(p.planYear === y || p.carriedTo === y) || !['active', 'queued'].includes(p.status)) continue;
    if (p.status === 'active' && !p.hold) { p.stuckWeeks = p.progress > (p.lastProg ?? -1) + 1e-9 ? 0 : (p.stuckWeeks || 0) + 1; p.lastProg = p.progress; }
    else p.stuckWeeks = 0;
    for (const type of PLAN_EXCEPTIONS) {
      if (state.dossiers.some(d => d.type === type && d.data.projectId === p.id) || ((p.excAt || {})[type] || 0) > state.day) continue;
      const made = planExceptionCheck(type, p, y);
      if (!made) continue;
      state.dossiers.push({ id: state.nextId++, type, day: state.day, until: 0, groups: {}, ...made, data: { ...made.data, projectId: p.id } });
      addLog(`Exception au programme ${y}, dossier du ministère ${duMinistere(made.ministry)} : ${made.title.toLowerCase()}.`);
    }
  }
}
// Décision sur un dossier d'exception (accepter ou refuser ; reporter suit la règle commune)
function decidePlanException(d, accept) {
  const p = projectById(d.data.projectId);
  if (accept && d.cost > spendableCapital()) { d.until = state.day + DOSSIER.postponeWeeks * 7; return NO_CAPITAL + ' Le dossier attendra.'; }
  state.dossiers = state.dossiers.filter(x => x !== d);
  if (!p) return null;
  p.excAt = { ...(p.excAt || {}), [d.type]: !accept && d.type === 'planUrgent' ? Math.round((Date.UTC(planYearNow() + 1, 0, 1) - Date.UTC(START.year, 0, 1)) / 86400000) : state.day + ANNUAL_PLAN.exceptionWeeks * 7 };
  const what = d.title.toLowerCase();
  if (accept) {
    if (d.type === 'planBlocked' && d.data.kind === 'import') placeImport(d.data.good, d.data.qty, false, 'state', null, p.depotId);
    else if (d.type === 'planBlocked' && d.data.kind === 'corps') { if (state.corpsDismissed) recallCorps(); state.corps[d.data.q] = Math.max(state.corps[d.data.q] || 0, d.data.target); }
    else if (d.type === 'planOverrun') p.overrunOk = true;
    else if (d.type === 'planUrgent') p.priority = Math.min(...worksOrder().map(prioOf)) - 1;
    p.history.unshift({ day: state.day, msg: `Dossier accepté : ${what}.` });
    addLog(`Dossier accepté : ${what}.`);
  } else {
    if (d.type === 'planOverrun') holdProject(p, 'plan', 'reporté au 1er janvier (dépassement de coût refusé)');
    else changeLoyalty(d.ministry, -LOYALTY.refuse, 'vous avez refusé un de ses dossiers');
    p.history.unshift({ day: state.day, msg: `Dossier refusé : ${what}.` });
    addLog(`Dossier refusé : ${what}.${d.noPenalty ? '' : ` Le ministère ${duMinistere(d.ministry)} le prend mal.`}`);
  }
  return null;
}
