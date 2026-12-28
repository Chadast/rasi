'use strict';
// Rasi – les grands programmes (22 décembre 2026) : un ratio passe son seuil, le ministère propose un moyen, le Gouverneur choisit, une agence naît avec sa caisse,
// chaque round se finance à part, les ouvrages vont à ceux qui les exploitent. Valeurs : PROG (data_programmes.js) ; état : state.agencies ; pièces : prog, progm, progn.

// ---------- Les agences ----------
const agencies = () => state.agencies || [];
const agencyById = id => agencies().find(a => a.id === id);
const agencyLive = a => ['montage', 'works', 'follow'].includes(a.status);
const agencyOf = kind => agencies().find(a => a.kind === kind && agencyLive(a));
const agencyProjects = a => state.projects.filter(p => p.agency === a.id && p.type !== 'segment' && ['active', 'queued'].includes(p.status));
const agencyLeft = a => agencyProjects(a).reduce((t, p) => t + (p.type === 'road' ? roadCostLeft(p) : p.btp ? Math.max(0, fullPrice(p) * (p.btpShare ?? 1) - fullPaid(p)) : Math.max(0, projectPlan(p).total - (p.spent || 0))), 0);
const roadCostLeft = p => p.segments.map(projectById).filter(s => s && s.status !== 'done').reduce((t, s) => t + Math.max(0, projectPlan(s).total - (s.spent || 0)), 0);
const agencyCash = () => agencies().reduce((t, a) => t + a.cash, 0);
function agencyPay(p, v) { const a = agencyById(p.agency); if (!a || !(v > 0)) return; a.cash -= v; txn(a, 'capex', -v, '', 0, p.name); agencySpent(a, v); }
function agencyRefund(p, v) { const a = agencyById(p.agency); if (a) { a.cash += v; txn(a, 'capex', v, '', 0, p.name); agencySpent(a, -v); } else state.treasury += v; }
const agencySpent = (a, v) => { a.spent = (a.spent || 0) + v; const R = a.rounds && a.rounds[a.round]; if (R) R.spent = (R.spent || 0) + v; };
// Ce qu'un chantier peut acheter cette semaine : la caisse se partage entre les chantiers ouverts, pour ne pas la dépenser plusieurs fois
const agencyShare = p => { const a = agencyById(p.agency); return a ? Math.max(0, a.cash) / Math.max(1, state.projects.filter(q => q.agency === a.id && q.status === 'active' && q.type !== 'road').length) : 0; };
function agencyCanPay(p) { // comme un district : au moins une semaine de dépense, jamais sous zéro
  const a = agencyById(p.agency); if (!a) return false;
  const plan = projectPlan(p), pace = plan.total / Math.max(1, plan.minWeeks); return a.cash >= Math.max(Math.min(Math.max(0, plan.total - (p.spent || 0)), pace * 2), Math.min(pace, 1500));
}

// ---------- Mesurer : régions, cases, prix ----------
const riverXAt = y => { const r = state.cells.filter(c => c.y === y && c.terrain === 'river'); return r.length ? r.reduce((t, c) => t + c.x, 0) / r.length : MAP.size / 2; };
function regionOf(c) {
  const t = c.terrain === 'river' ? c.bank || 'plain' : c.terrain;
  return ['beach', 'lagoon'].includes(t) ? 'front' : t === 'ridge' ? 'barre' : t === 'plateau' ? 'plateau' : ['mountain', 'pass'].includes(t) ? 'monts' : c.x <= riverXAt(c.y) ? 'ouest' : 'est';
}
const progMemo = { k: '', m: new Map() };
// Un calcul gardé pour le mois : les programmes regardent la carte entière
function progOnce(key, f) { const k = state.gameUid + ':' + Math.floor(state.day / 30.44); if (progMemo.k !== k) { progMemo.k = k; progMemo.m.clear(); } if (!progMemo.m.has(key)) progMemo.m.set(key, f()); return progMemo.m.get(key); }
const progBar = () => PROG.bar * gdpYear();
const typePlan = t => progOnce('plan:' + t, () => { const T = PROJECTS[t], h = homeCell(), p = newProjectRecord({ type: t, est: true, x: h.x, y: h.y, materials: { ...T.materials }, labor: JSON.parse(JSON.stringify(T.labor)) }); state.nextId--; return projectPlan(p); });
const typeCost = t => typePlan(t).total;
const haulOf = (t, c) => progOnce(`haul:${t}:${idx(c.x, c.y)}`, () => remoteHaul(PROJECTS[t].materials || {}, c, 0)); // les charrettes depuis le port le moins cher
const siteOutM = t => siteOutputMonth(FACILITIES[t]);
const AG = { agency: -1 }; // une agence bâtit aussi sur le territoire d'un district
// Les meilleures cases d'un chantier : à portée des repères (marchés et ports, ou ce qu'on veut servir), avec la place qu'il faut
const schoolSites = n => { const per = SCHOOL.size * 6, G = schoolGaps().filter(x => !siteError(PROJECTS.primarySchool, x.c, AG) && haulOf('primarySchool', x.c) <= typeCost('primarySchool') * PROG.haulMax), out = []; let left = Math.min(PROG.siteMax, n); for (const x of G) { for (let i = 0; i < Math.max(1, Math.round(x.v / per)) && left > 0; i++, left--) out.push({ t: 'p', type: 'primarySchool', x: x.c.x, y: x.c.y }); if (left < 1) break; } return out; };
function progSites(type, n, near = null, ok = null) {
  const tpl = PROJECTS[type]; if (!tpl || n < 1) return [];
  const at = (near && near.length ? near : warehouses().map(cellOf)).filter(Boolean), one = ONE_PER_CELL.includes((tpl.effect || {}).facility) || !(tpl.effect || {}).facility, ha = projectHa({ type }), out = []; let left = Math.min(PROG.siteMax, Math.ceil(n));
  const L = state.cells.filter(c => isLandCell(c) && (!ok || ok(c)) && !siteError(tpl, c, AG) && haulOf(type, c) <= typeCost(type) * PROG.haulMax).map(c => ({ c, d: Math.min(99, ...at.map(a => cartDays(a, c))) })).sort((a, b) => a.d - b.d);
  for (const { c } of L) { if (left < 1) break; const q = one ? 1 : Math.min(left, 3, ha > 0 ? Math.floor((freeHa(c) + 1e-9) / ha) : 3); for (let i = 0; i < q; i++) out.push({ t: 'p', type, x: c.x, y: c.y }); left -= Math.max(0, q); }
  return out;
}
// La chaîne d'un bien : ses sites, et ceux d'amont que le pays n'a pas déjà
function progChain(type, n, near = null, depth = 0, ok = null) {
  const def = FACILITIES[type], out = progSites(facilityTemplate(type), n, near, ok); if (depth > 3 || !out.length) return out;
  for (const [g, per] of Object.entries(inputsOf(def))) {
    if (g === 'food' || g === 'cattle' || g === 'tools') continue;
    const mk = typesOf(g).find(t => FACILITIES[t].output === g); if (!mk) continue;
    const need = out.length * siteOutM(type) * per, b = goodMonth(g), miss = need - Math.max(0, b.prod - b.use), k = Math.ceil(miss / siteOutM(mk) - 0.2);
    if (k > 0) { const up = progChain(mk, k, near, depth + 1, ok); if (!up.length && rawNeeds(type).includes(g) && !rawThere(g)) return []; out.unshift(...up); } // pas de briqueterie sans argile
  }
  return out;
}
// Ce que coûte un ouvrage d'un round
function itemCost(it) {
  if (it.cost !== undefined) return it.cost;
  if (it.t === 'p') { const f = FACILITIES[((PROJECTS[it.type].effect) || {}).facility]; return it.cost = typeCost(it.type) + haulOf(it.type, cellAt(it.x, it.y)) + (f ? Object.entries(f.start).reduce((t, [q, n]) => t + n * WAGES[q], 0) * ENTERPRISE.capitalMonths : 0); } // un site ouvre avec trois mois de salaires d'avance
  if (it.t === 'road') { const R = { from: it.from, dest: it.dest, via: it.via, paved: it.paved, plan: [], route: [] }; planRoad(R); it.km = R.plan.reduce((t, s) => t + s.km, 0); return it.cost = R.plan.reduce((t, s) => t + Object.entries(s.materials).reduce((u, [g, q]) => u + q * sndPrice(g), 0) + Object.entries(s.labor).reduce((u, [q, l]) => u + l.monthMen * WAGES[q], 0), 0); }
  if (it.t === 'rail') { const S = railSpec(it.a, it.b); it.km = S.km; return it.cost = RAIL.capital + Object.entries(S.materials).reduce((t, [g, q]) => t + q * importParity(g), 0) + S.labor.N.monthMen * WAGES.N + S.labor.Q.monthMen * WAGES.Q; }
  if (it.t === 'tech') { const f = facilityById(it.f); return it.cost = f ? modernCost(f, it.k) : 0; }
  if (it.t === 'herd') { const r = cattleRoute(); it.from = r; return it.cost = it.ids.length * PROG.herd * (GOODS.cattle.importPrice * (sellsAt(r, 'cattle') || 1) + routeFreight(r) * GOODS.cattle.tons); }
  if (it.t === 'pay') return it.cost = it.month * PROG.serviceMonths;
  if (it.t === 'survey') return it.cost = it.cells.length * (reconFee() + reconWeeks() * teamWeekCost()) + 3 * (SURVEY.study.cost[1] + SURVEY.study.weeks[1] * teamWeekCost());
  if (it.t === 'stoves') return it.cost = it.n * sndPrice('tools');
  return 0;
}
const itemName = it => it.t === 'p' ? it.type === 'town' ? 'Bourg' : PROJECTS[it.type].name : it.t === 'road' ? (it.paved ? 'Route empierrée' : 'Piste') : it.t === 'rail' ? 'Chemin de fer' : it.t === 'tech' ? 'Modernisation' : it.t === 'herd' ? 'Troupeau' : it.t === 'pay' ? 'Deux ans de salaires' : it.t === 'survey' ? 'Reconnaissance et études' : it.t === 'stoves' ? 'Poêles à charbon' : it.t === 'fill' ? 'Société privée à remplir' : '';
// Un round en clair : « 6 × Ferme vivrière »
function itemsCount(items) { const n = {}; for (const it of items) { const k = itemName(it); (n[k] = n[k] || { n: 0, km: 0, c: 0 }); n[k].n += it.t === 'herd' ? it.ids.length : it.t === 'stoves' ? it.n : 1; n[k].c += itemCost(it); n[k].km += it.km || 0; } return Object.entries(n).map(([k, v]) => ({ k, ...v })).sort((a, b) => b.c - a.c); }
const itemsText = items => itemsCount(items).map(x => x.km ? `${x.k.toLowerCase()} (${fmt(Math.round(x.km))} km)` : x.n > 1 ? `${fmt(x.n)} × ${x.k.toLowerCase()}` : x.k.toLowerCase()).join(', ');
const itemsRows = (items, n) => { const L = itemsCount(items); return [...L.slice(0, n).map(x => [x.k, x.km ? `${fmt(Math.round(x.km))} km, ${fmt(Math.round(x.c))}` : `${fmt(x.n)}, pour ${fmt(Math.round(x.c))}`]), ...(L.length > n ? [['Le reste', fmt(Math.round(L.slice(n).reduce((t, x) => t + x.c, 0)))]] : [])]; };
const roundCost = R => R.items.reduce((t, it) => t + itemCost(it), 0);
// Ce qu'un round achète à l'étranger : les biens que le pays ne fait pas assez
const roundForeign = R => R.items.reduce((t, it) => t + (it.t === 'herd' || it.t === 'rail' ? itemCost(it) * 0.6 : it.t === 'p' ? Object.entries(PROJECTS[it.type].materials || {}).reduce((u, [g, q]) => u + (goodMonth(g).prod < q ? q * sndPrice(g) : 0), 0) : 0), 0);

// ---------- Les programmes : le problème (check), les moyens (means), les ouvrages (build), l'objectif (goal) ----------
const importShare = g => { const b = goodMonth(g), u = Math.max(b.use, b.imp); return u > 0 ? clamp(b.imp / u, 0, 1) : 0; };
const growthYear = () => { const h = state.history.filter(r => r.pop > 0), a = h[Math.max(0, h.length - 1 - WEEKS_PER_YEAR)], b = h[h.length - 1]; return a && b ? clamp(b.pop / a.pop - 1, 0, 0.08) : 0.02; };
const liveSites = t => state.facilities.filter(f => f.type === t && !f.ruin);
const techItems = types => state.facilities.filter(f => !f.ruin && types.includes(f.type) && canAdopt(f)).flatMap(f => adoptableTechs(f).filter(k => !deliveryError(f, k)).slice(0, 1).map(k => ({ t: 'tech', f: f.id, k }))).slice(0, PROG.siteMax);
const localCostOk = g => { const t = typesOf(g).find(x => FACILITIES[x].output === g); if (!t) return false; const def = FACILITIES[t], u = Object.entries(def.start).reduce((s, [q, n]) => s + n * WAGES[q], 0) / siteOutM(t) + Object.entries(inputsOf(def)).reduce((s, [i, q]) => s + q * marketPrice(i), 0); return u <= importParity(g) * 1.2; };
const industrial = g => !!GOODS[g] && !GOODS[g].well && !GOODS[g].fleet && !GOODS[g].migrants && !['food', 'cattle', 'fish', 'meat', 'milk', 'palmFruit'].includes(g);
const settled = () => state.cells.filter(c => c.pop > 0 && (isCapital(c) || townsAt(c).length || c.hamlet));
const bigCells = n => settled().filter(c => c.pop >= n).sort((a, b) => b.pop - a.pop);
// Le chemin d'une conduite : la case d'eau la plus proche, à quatre cases au plus ; la prise d'eau propre est au fleuve
function mainPath(c, kind) {
  const ok = kind === 'water' ? x => x.terrain === 'river' : x => ['river', 'lagoon'].includes(x.terrain) || isCoast(x); let best = null;
  if (ok(c)) return [c];
  for (const w of state.cells) if (isLandCell(w) && ok(w)) { const d = Math.max(Math.abs(w.x - c.x), Math.abs(w.y - c.y)); if (d < PROG.main.cells && (!best || d < best.d || d === best.d && (kind === 'water' ? w.y < best.w.y : w.y > best.w.y))) best = { w, d }; } // la prise en amont (au nord), le rejet en aval
  if (!best) return null;
  const P = shortestPath(best.w, c); return P && P.length <= PROG.main.cells ? P.map(([x, y]) => cellAt(x, y)) : null;
}
const mainDry = (kind, min = PROG.main.pop) => bigCells(min).filter(c => !c[kind] && !waterOf(c) && mainPath(c, kind));
const mainItems = (kind, cells) => { const seen = new Set(), out = []; for (const c of cells) { if (seen.has('s' + idx(c.x, c.y))) continue; for (const w of mainPath(c, kind) || []) { for (const n of [w, ...neighbors4(w)]) seen.add('s' + idx(n.x, n.y)); if (!seen.has(idx(w.x, w.y)) && !(w.mains || {})[kind]) { seen.add(idx(w.x, w.y)); out.push({ t: 'p', type: kind + 'Main', x: w.x, y: w.y }); } } } return out; };
const progDistrictCells = d => state.cells.filter(c => inDistrict(d, c));
const districtHas = (d, type) => state.offices.some(o => o.type === type && inDistrict(d, cellAt(o.x, o.y))) || state.projects.some(p => p.type === (type === 'dispensary' ? 'dispensaryExtra' : type) && ['active', 'queued', 'planned'].includes(p.status) && inDistrict(d, cellAt(p.x, p.y)));
const districtHome = d => progDistrictCells(d).sort((a, b) => b.pop - a.pop)[0];
const serviceItems = types => (state.districts || []).flatMap(d => { const c = districtHome(d), out = []; if (!c) return out; for (const t of types) if (!districtHas(d, t)) { const type = t === 'dispensary' ? 'dispensaryExtra' : t, s = progSites(type, 1, [c], x => inDistrict(d, x)); if (s.length) out.push(...s, { t: 'pay', month: (OFFICE_TYPES[t] || {}).opexMonth || 0, office: t, x: s[0].x, y: s[0].y }); } return out; });
const homelessRate = () => { const p = totalPopulation(), pl = Object.values(state.places || {}).reduce((t, v) => t + v, 0); return p > 0 ? clamp(1 - pl / p, 0, 1) : 0; };
const linkRoads = (n = 4) => { const comp = roadNet(cellOf(portDepot())), from = cellOf(portDepot()); return bigCells(80).filter(c => !comp.has(idx(c.x, c.y)) && (c.x !== from.x || c.y !== from.y) && !state.projects.some(p => p.type === 'road' && p.dest && p.dest.x === c.x && p.dest.y === c.y && ['active', 'queued', 'planned'].includes(p.status))).slice(0, n).map(c => ({ t: 'road', from: { x: from.x, y: from.y }, dest: { x: c.x, y: c.y }, paved: false })); };
const plantItems = (n, ok = null) => state.cells.filter(c => isLandCell(c) && !c.forest && !isCapital(c) && !(state.plantations || []).some(p => p.x === c.x && p.y === c.y) && freeHa(c) >= PROG.plant.ha * 1.5 && ['plain', 'plateau', 'ridge', 'mountain'].includes(c.terrain) && (!ok || ok(c))).map(c => ({ c, d: Math.min(...warehouses().map(w => cartDays(cellOf(w), c))) })).sort((a, b) => a.d - b.d).slice(0, n).map(({ c }) => ({ t: 'p', type: 'plantation', x: c.x, y: c.y }));
const forestLoss = () => { const L = liveSites('logging'), cut = L.reduce((t, f) => t + siteOut(f, 'rawWood') * WEEKS_PER_YEAR, 0) + goodMonth('rawWood').use * 0, ha = state.cells.reduce((t, c) => t + (c.forest ? forestHa(c) : 0), 0), grow = L.some(hasRegrowth) ? ha * SPACE.forestTPerHa / 30 : 0; return { cut, grow, ha }; };
const mineGood = () => ['limestone', 'clay', 'ironOre', 'coal'].filter(g => !goodTaken(g, 'bassin') && !(goodOnWay(g) > goodMonth(g).imp * 0.6 && goodOnWay(g) > 0)).map(g => ({ g, b: goodMonth(g), out: Math.max(0, ...Object.keys(MARKETS).map(c => ((MARKETS[c].buys || {})[g] || [])[1] || 0)) })).map(x => ({ ...x, need: Math.max(x.b.imp, x.b.prod < 1 ? x.out : 0), v: 0 })).filter(x => x.need * GOODS[x.g].importPrice > 60 && importShare(x.g) >= (x.b.imp > 0 ? 0.6 : 0)).sort((a, b) => b.need * GOODS[b.g].importPrice - a.need * GOODS[a.g].importPrice)[0];
const depositOf = g => g === 'ironOre' ? 'iron' : g, mineOf = g => ({ limestone: 'quarry', clay: 'clayPit', ironOre: 'ironMine', coal: 'coalMine' }[g]);
const P_ = (id, o) => ({ id, ...o });
const PROGRAMMES = {
  vivrier: { ministry: 'agriculture', name: 'Le programme vivrier',
    check() { const h = state.hh; if (!h) return null; const b = goodMonth('food'), r = b.use > 0 ? (b.prod + goodOnWay('food')) / (b.use * Math.pow(1 + growthYear(), 5)) : 2;
      return h.coverage < 0.65 ? { v: 1 - h.coverage, why: `Seuls ${fmt(h.coverage * 100)} % des vivres nécessaires sont servis.` } : r < 1.05 && h.coverage < 1.5 && b.use > 0 ? { v: 1.05 - r, why: `Dans cinq ans, nos récoltes ne couvriraient que ${fmt(Math.min(1, r) * 100)} % des vivres, au rythme où le pays grandit.` } : null; },
    goal: { label: 'Vivres faits au pays', get: () => { const b = goodMonth('food'); return b.use > 0 ? b.prod / b.use : 1; }, target: 1.05 },
    means: { sites: 'De nouveaux champs', modern: 'Des machines dans les fermes', mix: 'Moitié champs, moitié machines' }, advice: () => vacancies().total > 0.05 * groupsActives() ? 'modern' : 'sites',
    build(m) { const b = goodMonth('food'), miss = Math.max(0, b.use * Math.pow(1 + growthYear(), 5) * 1.05 - b.prod - goodOnWay('food')), n = Math.ceil(miss / siteOutM('farm')); return [{ name: 'Semer et récolter', items: [...(m !== 'modern' ? progSites('farm', m === 'mix' ? n / 2 : n) : []), ...(m !== 'sites' ? techItems(['farm']) : [])] }]; } },
  elevage: { ministry: 'agriculture', name: 'Des clients pour l’élevage',
    check() { const m = goodMonth('milk'); if (m.prod < 5000) return null; const r = m.use / m.prod; return r < 0.5 ? { v: 0.5 - r, why: `Nous ne vendons que ${fmt(r * 100)} % du lait de nos ranchs. Le reste se perd en une semaine.` } : null; },
    goal: { label: 'Lait vendu', get: () => { const m = goodMonth('milk'); return m.prod > 0 ? Math.min(1, m.use / m.prod) : 1; }, target: 0.8 }, means: { sites: 'Des laiteries près des ranchs, des abattoirs près des villes' },
    build() { const m = goodMonth('milk'), n = Math.ceil((m.prod * 0.8 - m.use) / (siteOutM('dairyWorks') * 8)), heads = liveSites('ranch').reduce((t, f) => t + Math.max(0, (f.herd || 0) - RANCH.density * siteHa('ranch', f.level)), 0); return [{ name: 'Laiteries et abattoirs', items: [...progSites('dairyWorks', n, liveSites('ranch').map(cellOf)), ...progSites('slaughterhouse', Math.min(4, heads / 40), bigCells(300))] }]; } },
  ranchs: { ministry: 'agriculture', name: 'Remplir les ranchs',
    check() { const R = liveSites('ranch'), E = R.filter(f => !(f.herd > 0)); return R.length >= 4 && E.length / R.length > 0.3 ? { v: E.length / R.length, why: `${fmt(E.length)} ranchs sur ${fmt(R.length)} n’ont pas de troupeau.` } : null; },
    goal: { label: 'Ranchs avec un troupeau', get: () => { const R = liveSites('ranch'); return R.length ? R.filter(f => f.herd > 0).length / R.length : 1; }, target: 0.9 }, means: { sites: 'Un contrat de bétail, signé par l’agence elle-même' },
    build() { return [{ name: 'Acheter et distribuer les bêtes', items: [{ t: 'herd', ids: liveSites('ranch').filter(f => !(f.herd > 0)).map(f => f.id) }] }]; } },
  reboiser: { ministry: 'agriculture', name: 'Le reboisement',
    check() { const F = forestLoss(); return F.cut > 500 && F.cut > F.grow * 1.05 && F.ha * SPACE.forestTPerHa / F.cut < 60 ? { v: 1 - F.grow / F.cut, why: `Nous coupons ${fmt(Math.round(F.cut))} t de bois par an, et la forêt n’en refait que ${fmt(Math.round(F.grow))}.` } : null; },
    goal: { label: 'Hectares replantés', get: () => (state.plantations || []).reduce((t, p) => t + p.ha, 0), target: () => forestLoss().cut / SPACE.forestTPerHa * 10, abs: true }, means: { sites: 'Planter sur des terres vides, attendre vingt-cinq ans' },
    build() { const F = forestLoss(); return [{ name: 'Planter', items: plantItems(clamp(Math.ceil((F.cut - F.grow) / SPACE.forestTPerHa * PROG.plant.years / PROG.plant.ha), 2, PROG.siteMax)) }]; } },
  refugies: { ministry: 'agriculture', name: 'Le parc des réfugiés',
    check() { const n = campPeople() + landPeople(); return n >= 1000 ? { v: Math.min(1, n / 5000), why: `${fmtP(n)} réfugiés vivent dans nos camps, presque sans travail.` } : null; },
    goal: { label: 'Réfugiés encore dans les camps', get: () => campPeople(), target: 300, down: true, abs: true }, means: { sites: 'De quoi manger, travailler et vendre, autour d’un bourg' },
    build() { const k = Math.min(5, Math.round((campPeople() + landPeople()) / 1000)), at = refugeeCamps().map(o => cellAt(o.x, o.y)), near = at.length ? at : [refugeeCell()]; return [{ name: 'Le bourg et les champs', items: [...progSites('town', Math.max(1, Math.round(k / 2)), near), ...progSites('farm', 7 * k, near), ...progSites('ranch', k, near), ...progSites('logging', k, near)] }, { name: 'Les ateliers et la vente', items: [...progSites('dairyWorks', k, near), ...progSites('slaughterhouse', Math.ceil(k / 2), near), ...progSites('sawpit', k, near)] }]; } },

  importer: { ministry: 'industry', name: 'Fabriquer ce qu’on importe', good: () => Object.keys(GOODS).filter(g => industrial(g) && typesOf(g).some(t => FACILITIES[t].output === g && !MINING_TYPES.includes(t)) && importShare(g) > 0.6 && localCostOk(g) && !goodTaken(g, 'importer') && goodOnWay(g) < Math.max(goodMonth(g).use, goodMonth(g).imp) * 0.4).map(g => ({ g, v: goodMonth(g).imp * GOODS[g].importPrice })).filter(x => x.v > 100).sort((a, b) => b.v - a.v)[0],
    check() { const x = this.good(); return x ? { v: importShare(x.g), g: x.g, why: `${fmt(importShare(x.g) * 100)} % ${ofGood(x.g)} consommés ici viennent de l’étranger. Cela coûte ${fmt(Math.round(x.v * 12))} par an.` } : null; },
    goal: { label: 'Part importée', get: a => importShare(a.good), target: 0.5, down: true }, means: { sites: 'De nouvelles usines, avec leurs matières', modern: 'Des machines dans les usines du pays', mix: 'Un peu des deux' },
    build(m, a) { const g = a.good, t = typesOf(g).find(x => FACILITIES[x].output === g), b = goodMonth(g), n = Math.ceil(Math.max(0, Math.max(b.use, b.imp) * 0.5 - goodGap(g).coming) / siteOutM(t)); return [{ name: `Produire ${GOODS[g].name.toLowerCase()}`, items: [...(m !== 'modern' ? progChain(t, m === 'mix' ? n / 2 : n) : []), ...(m !== 'sites' ? techItems([t]) : [])] }]; } },
  exporter: { ministry: 'industry', name: 'Une filière d’exportation', // pas de contrat signé, pas de construction
    good: () => activeAgreements().flatMap(a => (a.lines || []).filter(l => l.side === 'buy').map(l => ({ g: l.good, c: a.country, q: l.monthly || l.qty || 0 }))).concat((state.contracts || []).map(c => ({ g: c.good, c: c.partner, q: requiredVolume(c) }))).filter(x => x.g && GOODS[x.g] && typesOf(x.g).some(k => FACILITIES[k].output === x.g) && !goodAgency(x.g) && x.q > (goodMonth(x.g).prod + goodOnWay(x.g)) * 0.8).sort((a, b) => b.q * GOODS[b.g].importPrice - a.q * GOODS[a.g].importPrice)[0],
    check() { const x = this.good(), ex = Object.keys(GOODS).reduce((t, g) => t + goodMonth(g).exp * (GOODS[g].importPrice || 0), 0), im = Object.keys(GOODS).reduce((t, g) => t + goodMonth(g).imp * (GOODS[g].importPrice || 0), 0); return x && ex < im * 0.5 ? { v: 1 - ex / Math.max(1, im), g: x.g, why: `Nos ventes à l’étranger ne paient que ${fmt(ex / Math.max(1, im) * 100)} % de nos achats. ${(MARKETS[x.c] || { name: 'Un pays' }).name} a signé pour ${cargo(x.g, x.q)} par mois.` } : null; },
    goal: { label: 'Ventes à l’étranger, par mois', get: a => goodMonth(a.good).exp * GOODS[a.good].importPrice, target: a => (a.vol || 1) * GOODS[a.good].importPrice * 0.8, abs: true }, means: { sites: 'Toute la chaîne d’un coup, jusqu’au quai' },
    build(m, a) { const x = this.good(), g = a.good, t = typesOf(g).find(k => FACILITIES[k].output === g); if (!t) return []; /* un sous-produit (les peaux) n'a pas de site à lui */ a.vol = x ? x.q : a.vol || siteOutM(t) * 4; return [{ name: `La chaîne ${ofGood(g)}`, items: progChain(t, Math.ceil(Math.max(0, a.vol - goodMonth(g).prod * 0.5 - goodOnWay(g)) / siteOutM(t))) }]; } },
  conquete: { ministry: 'commerce', name: 'Conquérir un marché', // 26 décembre 2026 : l'agence trouve d'abord l'acheteur, puis bâtit la chaîne qui manque
    good: () => productGoods().filter(g => !goodTaken(g, 'conquete')).map(productState).filter(x => x.trade && x.wins && x.left * x.best.price > 800 && !(state.contracts || []).some(c => c.good === x.g && c.endDay > state.day) && !(x.raw.length && !rawPossible(x.t))).map(x => ({ x, g: x.g, q: Math.min(x.left, Math.max(x.best.max, siteOutM(x.t) * 6)), v: x.left * (x.best.price - x.cost) })).filter(y => y.q > siteOutM(y.x.t) * 4 + y.x.rest - y.x.exp + (goodGap(y.g).pub || 0) + y.x.coming).sort((a, b) => b.v - a.v)[0],
    check() { const y = this.good(); return y ? { v: clamp(y.x.left * y.x.best.price * 12 / Math.max(1, gdpYear()) * 4, 0.1, 1), g: y.g, why: `${MARKETS[y.x.best.c].name}${y.x.B.filter(b => b.open).length > 1 ? ` et ${fmt(y.x.B.filter(b => b.open).length - 1)} autres pays en achètent` : ' en achète'}, à ${fmt(Math.round(y.x.best.price * 10) / 10)} l’unité. Chez nous, un site plein en fait à ${fmt(Math.round(y.x.cost * 10) / 10)}, et personne ne le vend.` } : null; },
    goal: { label: 'Vendu à l’étranger, par mois', get: a => goodMonth(a.good).exp, target: a => (a.vol || 1) * 0.7, abs: true }, means: { sites: 'L’acheteur d’abord, puis toute la chaîne' },
    build(m, a) { const y = this.good(); if (!y || y.g !== a.good) return []; a.vol = Math.round(y.q); a.buyer = { c: y.x.best.c }; const free = Math.max(0, y.x.rest - y.x.exp) + (goodGap(y.g).pub || 0) + y.x.coming; return [{ name: `La chaîne ${ofGood(y.g)}`, items: progChain(y.x.t, Math.max(1, Math.ceil((y.q - free) / siteOutM(y.x.t)))) }]; } },
  moderniser: { ministry: 'industry', name: 'Moderniser une filière', type: () => Object.keys(FACILITIES).filter(t => t !== 'farm').map(t => ({ t, n: techItems([t]).length, all: liveSites(t).length })).filter(x => x.all >= 3 && x.n / x.all > 0.5).sort((a, b) => b.n - a.n)[0],
    check() { const x = this.type(); return x ? { v: x.n / x.all, g: x.t, why: `${fmt(x.n)} sites sur ${fmt(x.all)} (${FACILITIES[x.t].name.toLowerCase()}) travaillent encore sans une technique que le pays connaît.` } : null; },
    goal: { label: 'Sites en retard d’une technique', get: a => { const L = liveSites(a.good); return L.length ? techItems([a.good]).length / L.length : 0; }, target: 0.2, down: true }, means: { modern: 'Un quart donné, trois quarts prêtés à chaque entreprise' },
    build(m, a) { return [{ name: 'Équiper les ateliers', items: techItems([a.good]) }]; } },

  bassin: { ministry: 'industry', name: 'Un bassin minier et son client', early: true,
    check() { const x = mineGood(); return x ? { v: importShare(x.g) || 0.6, g: x.g, why: x.b.imp > 0 ? `${fmt(importShare(x.g) * 100)} % ${ofGood(x.g)} viennent de l’étranger, ${cargo(x.g, x.b.imp)} par mois.` : `Des pays voisins achètent ${cargo(x.g, x.out)} par mois. Nous n’en vendons pas.` } : null; },
    goal: { label: 'Produit par la mine, par mois', get: a => goodMonth(a.good).prod, target: a => siteOutM(mineOf(a.good)) * 0.8, abs: true }, means: { sites: 'Une agence qui explore, ouvre la mine, puis loge les mineurs' },
    build(m, a) { const g = a.good, D = depositOf(g), T = DEPOSIT_TERRAINS[D], known = state.cells.filter(c => c.found === D && !facilitiesAt(c).length), blind = state.cells.filter(c => isLandCell(c) && T.includes(c.terrain) && !c.reconned).sort((p, q) => cartDays(cellOf(portDepot()), p) - cartDays(cellOf(portDepot()), q)).slice(0, 14);
      return [{ name: 'Explorer', survey: D, items: known.length ? [] : [{ t: 'survey', target: D, cells: blind.map(c => idx(c.x, c.y)) }] }, { name: 'Ouvrir la route et la mine', late: 'mine', items: [] }, { name: 'Loger les mineurs', late: 'homes', items: [] }]; } },
  energie: { ministry: 'industry', name: 'Changer d’énergie',
    check() { const F = forestLoss(); return coalAround() && F.cut > 500 && F.cut > F.grow * 1.05 && coalRatio('rawWood') < 1.4 && (state.stoves || 0) * COAL.stovePeople < totalPopulation() * 0.5 ? { v: 1 - F.grow / F.cut, why: `La forêt recule à cause du bois brûlé, et le charbon minéral se trouve désormais.` } : null; },
    goal: { label: 'Habitants chauffés au charbon', get: () => Math.min(1, (state.stoves || 0) * COAL.stovePeople / Math.max(1, totalPopulation())), target: 0.5 }, means: { sites: 'Une mine si le gisement est connu, et un poêle par famille' },
    build() { const n = Math.ceil((totalPopulation() * 0.6 - (state.stoves || 0) * COAL.stovePeople) / COAL.stovePeople); return [{ name: 'Le charbon, puis les poêles', items: [...progSites('coalMine', localOutput('coal') > 0 ? 0 : 1), { t: 'stoves', n: Math.max(0, n) }] }]; } },

  materiaux: { ministry: 'works', name: 'Les biens de construction', gap: () => GOOD_HEAVY.filter(g => !goodTaken(g, 'materiaux')).map(g => ({ g, need: state.projects.filter(p => ['active', 'queued', 'planned'].includes(p.status) && p.type !== 'road').reduce((t, p) => t + Math.max(0, (p.materials[g] || 0) - ((p.consumed || {})[g] || 0)), 0) + agencies().filter(agencyLive).reduce((t, a) => t + a.rounds.slice(a.round).flatMap(R => R.items).reduce((u, it) => u + (it.t === 'p' && !it.done && !it.p ? (PROJECTS[it.type].materials || {})[g] || 0 : 0), 0), 0) })).map(x => ({ ...x, miss: x.need / 36 - goodMonth(x.g).prod * 0.9 - goodOnWay(x.g) })).filter(x => x.miss > 0.2 * x.need / 36 && x.miss > 1),
    check() { const L = this.gap(); return L.length ? { v: clamp(Math.max(...L.map(x => x.miss / (x.need / 36))), 0, 1), why: `Les chantiers signés demanderont ${affList(L.map(x => cargo(x.g, x.need)))} en trois ans. Le pays n’en fait pas assez.` } : null; },
    goal: { label: 'Matériaux importés', get: () => { const L = ['bricks', 'sawnWood', 'limestone', 'lime'].map(goodMonth), u = L.reduce((t, b) => t + Math.max(b.use, b.imp), 0); return u > 0 ? L.reduce((t, b) => t + b.imp, 0) / u : 0; }, target: 0.1, down: true }, means: { sites: 'De nouveaux sites', modern: 'Des machines dans ceux qui existent', mix: 'Un peu des deux' },
    build(m) { return [{ name: 'Briques, planches, calcaire et chaux', items: [...(m !== 'modern' ? this.gap().flatMap(x => progChain(typesOf(x.g).find(t => FACILITIES[t].output === x.g), Math.min(8, Math.ceil(x.miss * (m === 'mix' ? 0.5 : 1) / siteOutM(typesOf(x.g).find(t => FACILITIES[t].output === x.g)))))) : []), ...(m !== 'sites' ? techItems(['brickworks', 'limeKiln', 'sawpit', 'quarry', 'clayPit']) : [])] }]; } },
  travaux: { ministry: 'works', name: 'Les grands travaux', stop: () => unemploymentRate() < 0.05,
    check() { const u = unemploymentRate(); return u > 0.1 ? { v: u, why: `${fmt(u * 100)} % des actifs sont sans travail.` } : null; },
    goal: { label: 'Chômage', get: () => unemploymentRate(), target: 0.05, down: true }, means: { sites: 'Des travaux utiles qui demandent beaucoup de bras : pistes, plantations, bourgs' },
    build() { const n = unemploymentRate() * groupsActives(); return [{ name: 'Des bras au travail', items: [...linkRoads(5), ...progSites('town', Math.min(4, Math.ceil(n / 300)), bigCells(150)), ...plantItems(clamp(Math.ceil(n / 60), 2, 16))] }]; } },
  logement: { ministry: 'works', name: 'Le logement',
    check() { if (housingOffice()) return null; /* ouvert, l'Office du logement s'en charge avec son programme de l'année */ const h = homelessRate(); return h > 0.2 ? { v: h, why: `${fmt(h * 100)} % des habitants n’ont pas de place dans une vraie maison.` } : null; },
    goal: { label: 'Habitants sans vraie maison', get: homelessRate, target: 0.1, down: true }, means: { sites: 'Des bourgs et des maisons, que les familles paient chaque mois' },
    build() { const t = bigCells(100).filter(c => lotsAt(c) - placesAt(c) >= PROG.house.places && (townsAt(c).length || isCapital(c))), need = homelessRate() * totalPopulation() * 0.5 / PROG.house.places, H = []; for (const c of t) for (let k = Math.floor((lotsAt(c) - placesAt(c)) / PROG.house.places); k > 0 && H.length < Math.min(need, PROG.siteMax); k--) H.push({ t: 'p', type: 'houseBlock', x: c.x, y: c.y });
      const tw = progSites('town', clamp((need - H.length) / 12, H.length >= need ? 0 : 1, 5), bigCells(150)); return [{ name: 'Les bourgs et les maisons', items: [...tw, ...H] }, { name: 'Les maisons des nouveaux bourgs', items: tw.flatMap(x => Array.from({ length: 6 }, () => ({ t: 'p', type: 'houseBlock', x: x.x, y: x.y }))) }].filter(R => R.items.length); } },
  eauSale: { ministry: 'works', name: 'L’eau sale', check() { const L = mainDry('sewer'); return L.length ? { v: L.length / Math.max(1, bigCells(PROG.main.pop).length), why: `${fmt(L.length)} ville${L.length > 1 ? 's' : ''} de plus de ${fmt(PROG.main.pop)} habitants rejette${L.length > 1 ? 'nt' : ''} ses eaux sales sans conduite.`.replace('rejettent ses', 'rejettent leurs') } : null; },
    goal: { label: 'Habitants à portée du collecteur', get: () => servedShare('sewer'), target: 0.5 }, means: { sites: 'Un collecteur en briques, jusqu’au fleuve, à la mer ou à la lagune ; les districts y raccordent leurs bourgs' }, build() { return [{ name: 'Le collecteur', items: mainItems('sewer', mainDry('sewer').slice(0, 4)) }]; } },
  eauPropre: { ministry: 'works', name: 'L’eau propre', // jamais avant l'eau sale : amener l'eau à une ville sans évacuation la ferait stagner
    cells: () => mainDry('water').filter(c => c.sewer || agencyOf('eauSale')), check() { const L = this.cells(); return L.length ? { v: L.length / Math.max(1, bigCells(PROG.main.pop).length), why: `${fmt(L.length)} ville${L.length > 1 ? 's' : ''} de plus de ${fmt(PROG.main.pop)} habitants boi${L.length > 1 ? 'vent' : 't'} encore l’eau de ses puits.`.replace('boivent encore l’eau de ses', 'boivent encore l’eau de leurs') } : null; },
    goal: { label: 'Habitants à portée de la conduite', get: () => servedShare('water'), target: 0.5 }, means: { sites: 'Une conduite de fonte depuis le fleuve ; les districts y raccordent leurs bourgs' }, build() { return [{ name: 'La conduite', items: mainItems('water', this.cells().slice(0, 4)) }]; } },

  rail: { ministry: 'transport', name: 'Le chemin de fer', od: () => { const F = state.odFlows; if (!F) return null; return Object.entries(F.last || {}).filter(([, t]) => t >= RAIL.volumeT).sort((a, b) => b[1] - a[1]).map(([k, t]) => { const [a, b] = k.split('>').map(s => { const [x, y] = s.split(',').map(Number); return { x, y }; }); return { a, b, t }; }).find(r => Math.abs(r.a.x - r.b.x) + Math.abs(r.a.y - r.b.y) >= 2 && !railLines().some(L => [r.a, r.b].every(c => L.path.some(([x, y]) => x === c.x && y === c.y)))); },
    check() { const x = this.od(); return x ? { v: Math.min(1, x.t / 1000), why: `${fmt(Math.round(x.t))} t ont circulé le mois dernier entre ${cityName(cellAt(x.a.x, x.a.y))} et ${cityName(cellAt(x.b.x, x.b.y))}, sur des charrettes.` } : null; },
    goal: { label: 'Tonnes portées par le rail, par mois', get: () => railLines().reduce((t, L) => t + (L.cur.t || 0), 0), target: 200, abs: true }, means: { sites: 'Une ligne, ses gares et une compagnie publique' }, build() { const x = this.od(); return [{ name: 'La ligne', items: x ? [{ t: 'rail', a: x.a, b: x.b }] : [] }]; } },
  port: { ministry: 'transport', name: 'Un port neuf', busy: () => allPorts().filter(P => (P.quayUse || 0) > 0.85), check() { const B = this.busy(); return B.length && !typeOnWay('port') && progSites('port', 1, null, c => !allPorts().some(P => { const d = depotById(P.depotId); return d.x === c.x && d.y === c.y; })).length ? { v: Math.max(...B.map(P => P.quayUse)), why: `Le quai travaille à ${fmt(Math.max(...B.map(P => P.quayUse)) * 100)} % de ce qu’il peut faire. Les navires attendent.` } : null; },
    goal: { label: 'Charge du quai', get: () => Math.max(0, ...allPorts().map(P => P.quayUse || 0)), target: 0.6, down: true }, means: { sites: 'Un second port, sur la plage du sud' },
    build() { const s = progSites('port', 1, null, c => !allPorts().some(P => { const d = depotById(P.depotId); return d.x === c.x && d.y === c.y; }))[0]; if (!s) return []; const f = cellOf(portDepot()); return [{ name: 'Le port et sa route', items: [s, { ...s }, { t: 'road', from: { x: f.x, y: f.y }, dest: { x: s.x, y: s.y }, paved: true }, ...progSites('warehouse', 1, [cellAt(s.x, s.y)])] }]; } },

  etat: { ministry: 'interior', name: 'L’État dans chaque district', types: ['police', 'civil', 'peace'], check() { const D = state.districts || [], n = D.reduce((t, d) => t + this.types.filter(k => !districtHas(d, k)).length, 0); return D.length && n >= 3 ? { v: n / (D.length * this.types.length), why: `Il manque ${fmt(n)} bureaux dans nos ${fmt(D.length)} districts : police, état civil, juge de paix.` } : null; },
    goal: { label: 'Bureaux ouverts', get: () => { const D = state.districts || [], T = ['police', 'civil', 'peace']; return D.length ? D.reduce((t, d) => t + T.filter(k => state.offices.some(o => o.type === k && inDistrict(d, cellAt(o.x, o.y)))).length, 0) / (D.length * T.length) : 1; }, target: 0.95 }, means: { sites: 'Les bureaux, et deux ans de salaires' }, build() { return [{ name: 'Les bureaux', items: serviceItems(this.types) }]; } },
  sante: { ministry: 'health', name: 'La santé pour tous', check() { const h = healthCoverage(); const O = state.offices.filter(o => o.type === 'dispensary'); if (O.length && O.reduce((t, o) => t + (o.district ? districtOfficeFill(o) : ((state.labor || {}).fill || {}).T ?? 1), 0) / O.length < 0.5) return null; /* ceux qui existent n'ont pas leur technicien : en bâtir d'autres ne soignerait personne */ return state.districts && state.districts.length && h < 0.5 && h + (typeOnWay('dispensaryExtra') + typeOnWay('dispensary')) * OFFICE_TYPES.dispensary.capacity / Math.max(1, totalPopulation()) < 0.6 ? { v: 1 - h, why: `Seuls ${fmt(h * 100)} % des habitants vivent à portée d’un dispensaire.` } : null; },
    goal: { label: 'Habitants à portée d’un dispensaire', get: healthCoverage, target: 0.7 }, means: { sites: 'Des dispensaires, et deux ans de salaires' },
    build() { const n = clamp(Math.ceil((0.75 - healthCoverage()) * totalPopulation() / OFFICE_TYPES.dispensary.capacity), 1, 12), C = settled().filter(c => (c.health || 0) < 0.4).sort((a, b) => b.pop - a.pop).slice(0, n), I = []; for (const c of C) { const s = progSites('dispensaryExtra', 1, [c]); if (s.length && !I.some(i => i.x === s[0].x && i.y === s[0].y)) I.push(...s, { t: 'pay', month: OFFICE_TYPES.dispensary.opexMonth, office: 'dispensary', x: s[0].x, y: s[0].y }); } return [{ name: 'Les dispensaires', items: I }]; } },
  // les écoles d'un programme vont où des enfants n'ont pas de place, plusieurs dans une ville s'il le faut
  ecole: { ministry: 'school', name: 'Instruire et former', out: () => { const S = state.school; return Math.max(0, kidsPrimary() * schoolWill() - ((S || {}).seat || 0) - typeOnWay('primarySchool') * SCHOOL.size * 6); }, check() { const k = kidsPrimary(), n = this.out(); return k > 100 && n / k > 0.3 && ministryActive('school') ? { v: n / k, why: `${fmtP(n)} enfants dont la famille est prête à les envoyer à l’école n’y ont pas de place.` } : null; },
    goal: { label: 'Enfants à l’école primaire', get: () => (state.school || {}).share || 0, target: 0.5 }, means: { sites: 'Une série d’écoles bâties l’une après l’autre, au rythme des maîtres' },
    build() { const n = clamp(Math.ceil(this.out() / 120), 1, 18), C = settled().sort((a, b) => b.pop - a.pop), S = schoolSites(n); const cut = [], w = Math.max(1, Math.ceil(S.length / 3)); for (let i = 0; i < S.length; i += w) cut.push(S.slice(i, i + w)); return cut.map((L, i) => ({ name: `Vague ${fmt(i + 1)}`, wave: true, items: L.flatMap(s => [s, { t: 'pay', month: 6 * WAGES.Q + WAGES.T, office: 'primarySchool', x: s.x, y: s.y }]) })); } },
  defense: { ministry: 'defense', name: 'Défendre le pays', free: () => { const at = borderPostCountries(); return Object.keys(BORDER_COUNTRIES).filter(k => !at[k]); }, check() { const L = this.free(); return state.border && L.length && (state.relations && Object.keys(BORDER_COUNTRIES).some(k => (state.relations[k] ?? 50) < 40) || refugeeState().reg + refugeeState().unreg > 300) ? { v: L.length / 3, why: `Rien ne tient notre frontière face à ${affList(L.map(k => BORDER_COUNTRIES[k].name))}.` } : null; },
    goal: { label: 'Frontières tenues', get: () => Object.keys(borderPostCountries()).length / 3, target: 0.99 }, means: { sites: 'Des postes, une piste, et deux ans de garnison' }, build() { const I = []; for (const k of this.free()) { const s = progSites('borderPost', 1, null, c => borderCountryOf(c) === k); if (s.length) I.push(...s, { t: 'road', from: { x: cellOf(portDepot()).x, y: cellOf(portDepot()).y }, dest: { x: s[0].x, y: s[0].y }, paved: false }, { t: 'pay', month: 2600, office: 'borderPost', x: s[0].x, y: s[0].y }); } return [{ name: 'Les postes', items: I }]; } },
};
const groupsActives = () => Object.values(state.groups).reduce((t, g) => t + groupActives(g), 0);
const servedShare = kind => { const p = totalPopulation(); return p > 0 ? state.cells.reduce((t, c) => t + (c[kind] ? c.pop : 0), 0) / p : 0; };

// ---------- Les ensembles par région : ce que les cases permettent, trié par les clients et le gain ----------
const REGION_MAKES = { farm: 'food', logging: 'rawWood', palm: 'palmFruit', oilMill: 'palmOil', soapworks: 'soap', sawpit: 'sawnWood', quarry: 'limestone', clayPit: 'clay', brickworks: 'bricks', limeKiln: 'lime', ironMine: 'ironOre', coalMine: 'coal', dairyWorks: 'dairy', charcoal: 'charcoal', saltworks: 'salt', curing: 'saltFish', cottonField: 'cotton', weaving: 'cloth', tailor: 'clothes', tannery: 'leather', pottery: 'pottery', furnitureWorks: 'furniture', applianceWorks: 'appliances' };
function regionMix(R) {
  const ok = c => regionOf(c) === R, out = [];
  for (const [t, g] of Object.entries(REGION_MAKES)) {
    const b = goodMonth(g), want = Math.max(0, b.imp) + Math.max(0, ...Object.keys(MARKETS).map(c => ((MARKETS[c].buys || {})[g] || [])[1] || 0)); if (goodTaken(g) || !(want - goodOnWay(g) > siteOutM(t) * 0.5)) continue;
    if (t !== 'farm' && !localCostOk(g)) continue; if (['oilMill', 'soapworks'].includes(t) && !['front'].includes(R)) continue; if (t === 'curing' && !liveSites('fishery').some(f => ok(cellOf(f)))) continue; if (t === 'dairyWorks' && !liveSites('ranch').some(f => ok(cellOf(f)))) continue;
    const n = clamp(Math.ceil(want * 0.4 / siteOutM(t)), 1, 5), S = progChain(t, n, null, 0, ok); if (!S.some(s => s.type === facilityTemplate(t))) continue; if (t === 'oilMill' && !S.some(s => s.type === 'palm') && goodMonth('palmFruit').prod < 5) continue;
    const gain = siteOutM(t) * (marketPrice(g) - Object.entries(inputsOf(FACILITIES[t])).reduce((u, [i, q]) => u + q * marketPrice(i), 0)) / (FACILITIES[t].start.N || 1); if (gain > WAGES.N * 1.05) out.push({ t, g, S, gain });
  }
  return out.sort((a, b) => b.gain - a.gain).slice(0, 4);
}
const regionValue = R => { const C = state.cells.filter(c => isLandCell(c) && regionOf(c) === R), pop = C.reduce((t, c) => t + c.pop, 0), v = state.facilities.filter(f => !f.ruin && regionOf(cellOf(f)) === R).reduce((t, f) => t + (f.lastOutput || 0) * marketPrice(siteGood(f)) * WEEKS_PER_YEAR, 0); return pop > 0 ? v / pop : 0; };
for (const R in PROG.regions) PROGRAMMES['region_' + R] = { ministry: 'economy', region: R, name: `Un ensemble pour la région « ${PROG.regions[R]} »`,
  check() { if (state.day < 365 * 6 || agencies().filter(a => agencyLive(a) && a.kind.startsWith('region_')).length >= 6) return null; const M = progOnce('mix:' + R, () => regionMix(R)), C = state.cells.filter(c => regionOf(c) === R && c.pop > 0), pop = C.reduce((t, c) => t + c.pop, 0); return M.length >= 2 && pop >= 200 ? { v: 0.5, why: `${PROG.regions[R]} : ses cases peuvent donner ${affList(M.map(x => GOODS[x.g].name.toLowerCase()))}, et ces biens ont déjà des acheteurs.` } : null; },
  goal: { label: 'Valeur produite par habitant de la région, par an', get: () => regionValue(R), target: a => (a.start || 0) * 1.5 + 20, abs: true }, means: { sites: 'Le mélange complet', two: 'Les deux produits qui rapportent le plus' }, advice: () => 'sites',
  build(m) { const M = regionMix(R).slice(0, m === 'two' ? 2 : 4), S = M.flatMap(x => x.S), hub = settled().filter(c => regionOf(c) === R).sort((a, b) => b.pop - a.pop)[0], home = hub || (S[0] && cellAt(S[0].x, S[0].y)); if (!home || !S.length) return []; const f = cellOf(portDepot()), comp = roadComponent(f), out = [];
    out.push({ name: 'Ouvrir', items: [...(comp.has(idx(home.x, home.y)) ? [] : [{ t: 'road', from: { x: f.x, y: f.y }, dest: { x: home.x, y: home.y }, paved: false }]), ...[...new Set(S.map(s => s.x + ',' + s.y))].map(k => k.split(',').map(Number)).filter(([x, y]) => !cellAt(x, y).road && (x !== home.x || y !== home.y)).slice(0, 3).map(([x, y]) => ({ t: 'road', from: { x: home.x, y: home.y }, dest: { x, y }, paved: false })), ...progSites('warehouse', warehouses().some(w => regionOf(cellOf(w)) === R) ? 0 : 1, [home], c => regionOf(c) === R), ...(home.pop >= PROG.main.pop && !home.sewer && mainPath(home, 'sewer') ? mainItems('sewer', [home]) : [])] });
    out.push({ name: 'Produire', items: S }); const T = townsAt(home).length || isCapital(home) ? [] : progSites('town', 1, [home]);
    out.push({ name: 'Habiter', items: [...T, ...((home.health || 0) < 0.3 ? progSites('dispensaryExtra', 1, [home]) : []), ...(ministryActive('school') && !state.offices.some(o => o.type === 'primarySchool' && regionOf(cellAt(o.x, o.y)) === R) ? progSites('primarySchool', 1, [home]) : []), ...Array.from({ length: T.length || lotsAt(home) - placesAt(home) >= 150 ? 3 : 0 }, () => ({ t: 'p', type: 'houseBlock', x: (T[0] || home).x, y: (T[0] || home).y }))] }); return out.filter(x => x.items.length); } };

// ---------- La naissance ----------
const progName = (k, g) => { const K = PROGRAMMES[k]; return g && GOODS[g] ? `${K.name} : ${GOODS[g].name.toLowerCase()}` : g && FACILITIES[g] ? `${K.name} : ${FACILITIES[g].name.toLowerCase()}` : K.name; };
const goalTarget = (K, a) => typeof K.goal.target === 'function' ? K.goal.target(a) : K.goal.target;
const goalText = (K, v) => K.goal.abs ? fmt(Math.round(v)) : `${fmt(v * 100)} %`;
// Un programme possible aujourd'hui : son problème, ses rounds et leur coût, pour un moyen donné
function progDraft(k, m) { return progOnce(`draft:${k}:${m}`, () => { const K = PROGRAMMES[k], c = K.check(); if (!c) return null; const a = { good: c.g, means: m }; let R = []; try { R = K.build(m, a); } catch (e) { console.warn('Programme', k, e); } R = R.filter(x => x.items.length || x.late); if (PSERIES.kinds.includes(k) && m !== 'modern' && R.length) { const S = seriesOf(k, a, R); if (S) return { c, a, R: S.rounds, series: true, lab: S.lab, neck: S.neck, cost: S.rounds.reduce((t, x) => t + roundCost(x) + (x.extra || 0), 0) }; } const cost = R.reduce((t, x) => t + roundCost(x), 0) + (K.early ? 60000 : 0); return { c, a, R, cost }; }); }
// Une chaîne annoncée avant la signature : chaque maillon, ses sites, ses gens et son prix ; puis la recherche
const seriesSum = D => { const N = seriesNeeds(D.R); return { title: 'La chaîne, maillon par maillon', rows: [...N.map(x => [x.r.name, `${[x.n ? `${fmt(x.n)} site${x.n > 1 ? 's' : ''}` : '', x.fill ? `${fmt(x.fill)} société${x.fill > 1 ? 's' : ''} à remplir` : '', menText(x.men)].filter(Boolean).join(', ')} · ${fmt(Math.round(x.cost))}`]).slice(0, 5), ...(D.lab.length ? [['Recherche, en parallèle', affList(D.lab.map(k => TECHS[k].name.toLowerCase()))]] : []), ['En tout', fmt(Math.round(D.cost))]] }; };
const progPending = k => { const K = PROGRAMMES[k]; return !agencyOf(k) && ministryActive(K.ministry) && !(state.progDay && state.progDay[k] > state.day); };
function progBirth(k, m, half) { // half : la moitié des ouvrages (sim_propos.js)
  const K = PROGRAMMES[k], D = progDraft(k, m); if (!D || !D.R.length) return 'Ce programme n’a plus d’objet.';
  const a = { id: state.nextId++, kind: k, name: progName(k, D.c.g), ministry: K.ministry, good: D.c.g, means: m, round: 0, rounds: JSON.parse(JSON.stringify(half ? halfOf(D.R) : D.R)), cash: 0, due: 0, spent: 0, in: {}, status: 'montage', born: state.day, start: K.goal.get(D.a), vol: D.a.vol, still: 0, credits: [], ...(D.series ? { series: true, lab: (D.lab || []).slice(), ...(D.a.buyer ? { buyer: { ...D.a.buyer } } : {}) } : {}) };
  (state.agencies = state.agencies || []).push(a); if (state.gameUid) progMemo.k = '';
  addLog(`${a.name} : une agence se prépare, avec sa propre caisse. Il reste à signer son financement.`);
  if (!a.rounds[0].items.length) agencyLate(a); // gisement déjà connu : pas d'exploration, la première étape est la mine (avant le 25 décembre 2026, elle était sautée et le lancement plantait)
  return null;
}
// Sous la barre : le ministère commande les mêmes ouvrages, sans agence
function progSmall(k, m, half, year) { // year : prévalidé au programme de l'année
  const D = progDraft(k, m); let n = 0, why = ''; if (!D) return 'Ce chantier n’a plus d’objet.';
  for (const it of (half ? halfOf(D.R) : D.R).flatMap(R => R.items)) { if (it.t !== 'p' && it.t !== 'road') continue; const p = createProject(it.type || 'road'); if (year) p.planYear = year; Object.assign(p, it.t === 'p' ? { x: it.x, y: it.y } : { from: it.from, dest: it.dest, paved: !!it.paved, x: it.from.x, y: it.from.y }); if (it.t === 'road') planRoad(p); const dd = it.t === 'p' && DISTRICT_ONLY.includes(it.type) && districtOf(cellAt(it.x, it.y)); let paid = 0; if (dd) { paid = Math.round(tenderCost(p) * DISTRICT.safetyMargin); if (paid > spendableCapital('prog')) { why = NO_CAPITAL; state.projects = state.projects.filter(x => x !== p); continue; } p.district = dd.id; } /* sur un territoire de district, c'est lui qui bâtit, avec l'argent de l'État */ const e = launchProject(p); if (dd && !e) { dd.cash += paid; districtBook(dd, 'grants', paid); state.pendingCapital += paid; envSpend('prog', paid, true); } if (e) { why = e; state.projects = state.projects.filter(x => x !== p); } else n++; }
  if (n) { (state.progDay = state.progDay || {})[k] = state.day + 365; progMemo.k = ''; } return n ? null : why || 'Aucun chantier n’a pu partir.';
}
// Un round dont les ouvrages dépendent du précédent (la mine, une fois le gisement trouvé)
function agencyLate(a) {
  const R = a.rounds[a.round]; if (!R || !R.late || R.items.length) return;
  const D = depositOf(a.good), t = mineOf(a.good), at = state.cells.filter(c => c.found === D && !facilitiesAt(c).some(f => f.type === t)).sort((x, y) => cartDays(cellOf(portDepot()), x) - cartDays(cellOf(portDepot()), y));
  if (R.late === 'mine') { const c = at[0]; if (!c) { a.status = 'done'; a.end = state.day; a.verdict = 'aucun gisement trouvé'; addLog(`${a.name} : l’exploration n’a rien trouvé, l’agence ferme. Le reste de sa caisse retourne au Trésor.`); agencyEmpty(a); return; }
    a.at = { x: c.x, y: c.y }; const f = cellOf(portDepot()), use = { clay: 'brickworks', ironOre: 'bloomery' }[a.good];
    R.items = [...(c.road ? [] : [{ t: 'road', from: { x: f.x, y: f.y }, dest: { x: c.x, y: c.y }, paved: false }]), { t: 'p', type: facilityTemplate(t), x: c.x, y: c.y }, ...(use ? progSites(use, 1, [c]) : [])]; }
  if (R.late === 'homes') { const c = cellAt(a.at.x, a.at.y), T = townsAt(c).length ? [{ x: c.x, y: c.y }] : progSites('town', 1, [c]); if (T.length) R.items = [...(T[0].t ? T : []), ...[0, 1].map(() => ({ t: 'p', type: 'houseBlock', x: T[0].x, y: T[0].y }))]; }
}

// ---------- Le montage : qui paie un round ----------
function roundMount(a) {
  const R = a.series ? { items: a.rounds.slice(a.round).flatMap(x => x.items) } : a.rounds[a.round], cost = roundCost(R) * 1.05 + (R.items.length ? PROG.staffMonth * 6 * (a.series ? a.rounds.length - a.round : 1) : 0) + (a.series ? a.rounds.slice(a.round).reduce((t, x) => t + (x.extra || 0), 0) : 0), M = PROG.mount, free = Math.max(0, (state.vote && voteNow() ? voteNow().works : spendableCapital()) + endowmentForecast(gameDate().getUTCFullYear()) * 0.3), room = Math.max(0, tutorMoney(gameDate().getUTCFullYear()).debt / 100 * gdpYear() - publicDebt());
  const levy = Math.min(poolFree() * M.levy, room), foreign = Math.min(roundForeign(R) * M.foreign, levyCapacity('intl'), room), partners = Object.keys(LENDERS).filter(c => MARKETS[c] && ((state.relations || {})[c] ?? 0) >= PROG.mount.partnerRel).sort((x, y) => state.relations[y] - state.relations[x]);
  const J = worksOpen() ? jvFirmsHome().filter(f => !guestShut(f)).map(f => ({ f, v: jvRoom(f) })).sort((x, y) => y.v - x.v)[0] : null;
  return { R, cost, levy, foreign, jv: J && J.f, jvRoom: J ? J.v : 0, budget: M.budget * Math.max(free, cost * 0.1), partner: partners[0], sells: R.items.some(it => it.t === 'p' && (PROJECTS[it.type].effect || {}).facility || it.t === 'rail'), makes: R.items.some(it => it.t === 'p' && (PROJECTS[it.type].effect || {}).facility) };
}
function mountOptions(a) {
  const X = roundMount(a), c = X.cost, pc = v => Math.round(v * 100), out = [];
  const mk = (id, label, S, o = {}) => { const tot = Object.values(S).reduce((t, v) => t + v, 0), k = c / tot, parts = Object.fromEntries(Object.entries(S).filter(([, v]) => v > 0.005 * tot).map(([n, v]) => [n, v / tot])), N = { budget: 'le budget', levy: 'une levée au pays', intl: 'une levée à l’étranger', partner: X.partner && MARKETS[X.partner].name, jv: X.jv && X.jv.name };
    return { id: 'mont:' + id, x: 'mont', label, when: '', cost: 0, on: !!o.on, why: o.why || '', parts, text: `${Object.entries(parts).map(([n, v]) => `${pc(v)} % par ${N[n]} (${fmt(Math.round(c * v))})`).join(', ')}. ${o.text || ''}`, run: () => signRound(a, parts, X) }; };
  const levyWhy = X.levy < c * 0.3 ? 'L’épargne commune, ou la dette acceptée par la Commission, ne laisse pas assez de place.' : '';
  out.push(mk('state', 'L’État paie tout', { budget: c }, { on: c <= X.budget, text: 'Pas de dette. L’agence avance au rythme du Trésor.' }));
  out.push(mk('mix', 'Le budget et une levée', { budget: Math.max(c * PROG.mount.budgetMix, c - X.levy), levy: Math.min(c * (1 - PROG.mount.budgetMix), X.levy) }, { on: c > X.budget && !levyWhy, why: levyWhy, text: `À rendre dans ${fmt(PROG.mount.years)} ans, à ${fmt(levyRate(PROG.mount.years) * 100)} %.` }));
  const f = X.foreign; if (f > c * 0.1) out.push(mk('intl', 'Avec l’argent de l’étranger', { intl: Math.min(f, c * 0.6), levy: Math.min(X.levy, (c - Math.min(f, c * 0.6)) * 0.5), budget: Math.max(c * 0.1, c - Math.min(f, c * 0.6) - Math.min(X.levy, (c - Math.min(f, c * 0.6)) * 0.5)) }, { text: 'Il paie ce que le programme achète dehors. La Commission regarde cette dette.' }));
  if (X.partner && X.sells) out.push(mk('partner', `Avec ${MARKETS[X.partner].name}`, { partner: c * PROG.mount.partner, budget: Math.max(c * 0.3, c * (1 - PROG.mount.partner) - X.levy), levy: Math.min(X.levy, c * 0.3) }, { text: `En échange, ce pays prend ${fmt(PROG.mount.partner * 100)} % du gain des sites pendant ${fmt(PROG.mount.partnerYears)} ans.` }));
  if (X.jv && X.makes) { const s = Math.min(PROG.jv.s, X.jvRoom / c); if (s >= PROG.jv.min) out.push(mk('jv', `En société commune avec ${X.jv.name}`, { jv: c * s, budget: Math.max(c * 0.2, c * (1 - s) - X.levy), levy: Math.min(X.levy, c * (1 - s) - c * 0.2) }, { text: `Elle avance sa part et bâtit au prix de revient, sans marge ni appel d’offres. En échange, elle touche ${fmt(s * 100)} % du gain des sites pendant ${fmt(PROG.jv.years)} ans.` })); }
  return out;
}
// Ce que la signature engage : un pays partenaire, ou une entreprise d'ingénierie en société commune
function mountDeal(a, parts, X) {
  if (parts.partner) a.partner = { c: X.partner, s: parts.partner, until: state.day + PROG.mount.partnerYears * 365 };
  if (parts.jv && X.jv) a.jv = { a: X.jv.id, s: parts.jv, put: 0, got: 0, until: state.day + PROG.jv.years * 365 };
}
// Ce qu'une entreprise a encore dans les programmes : sa mise s'éteint avec les années du contrat
const progHeld = a => agencies().reduce((t, z) => t + (z.jv && z.jv.a === a.id && z.jv.until > state.day ? z.jv.put * (z.jv.until - state.day) / (PROG.jv.years * 365) : 0), 0);
// L'associée bâtit elle-même, au prix de revient ; un ouvrage qui n'est pas de son métier suit la voie ordinaire
function jvBuild(a, p) {
  const f = btpFirm(a.jv.a); if (!f || guestShut(f) || p.type === 'road') return false; const T = PROJECTS[p.type]; if (siteError(T, cellAt(p.x, p.y), p)) return false;
  if (T.stoneSwap && p.stoneT === undefined) { p.stoneT = T.materials[BUILDING.stone.infrastructure] || 0; placeStone(p); }
  if (!btpBid(f, p, projectPlan(p), projectRegion(p), 1, 1)) return false; return !jvAward(a, f, 0, p);
}
// Le gain d'un mois des sites publics bâtis par un programme, partagé avec ceux qui l'ont payé
function gainShare(a, s) {
  let g = 0; for (const R of a.rounds) for (const it of R.items) { if (!(it.p > 0) || it.t !== 'p') continue; const f = state.facilities.find(x => x.x === it.x && x.y === it.y && !x.firm && !x.ruin && facilityTemplate(x.type) === it.type); if (!f) continue; const W = Object.entries(f.workers).reduce((t, [q, n]) => t + n * WAGES[q], 0), v = Math.max(0, (f.lastOutput || 0) * WEEKS_PER_MONTH * (marketPrice(siteGood(f)) - Object.entries(inputsOf(FACILITIES[f.type], f)).reduce((t, [i, q]) => t + q * marketPrice(i), 0)) - W) * s, e = entOf(f), k = Math.min(v, Math.max(0, e.cash - entSafetyReserve(entKeyOf(f)))); e.cash -= k; g += k; } return g;
}
// ---------- Le calendrier d'un programme : ce qui doit rentrer, sortir et se bâtir, mois par mois, puis ce qui s'est passé ----------
const ymOf = (day = state.day) => { const d = dateOf(day); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
const ymName = m => new Date(Date.UTC(Math.floor(m / 12), m % 12, 1)).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const calLeft = C => C ? Math.max(1, C.from + C.n - ymOf()) : 6; // les mois qui restent au calendrier
const calShare = (C, m = ymOf()) => C ? clamp((m - C.from + 1) / C.n, 0, 1) : 1; // la part du programme due à la fin d'un mois
// Les mois qu'il faut à une étape : l'appel d'offres, la mise en route, puis son ouvrage le plus long
const roundMonths = R => Math.max(3, Math.ceil((BTP.tenderWeeks + BTP.startWeeks + Math.max(0, ...R.items.map(it => it.t === 'p' ? typePlan(it.type).minWeeks * BTP.slack : it.t === 'road' || it.t === 'rail' ? 20 : it.t === 'survey' ? 26 : 4))) / WEEKS_PER_MONTH));
const progWorks = a => a.rounds.flatMap(R => R.items).filter(it => it.t !== 'pay');
const calSum = a => a.kind === 'office' ? { in: a.plan.got.levy + a.plan.got.state, jv: a.plan.got.jv, out: a.spent - (a.plan.cal.spent0 || 0), open: a.plan.started, done: a.plan.done || 0 }
  : { in: ['budget', 'levy', 'intl', 'partner', 'jv'].reduce((t, k) => t + (a.in[k] || 0), 0), out: a.spent || 0, open: progWorks(a).filter(it => it.p || it.done).length, done: progWorks(a).filter(it => it.done).length };
function calPlan(a) {
  const R = a.series ? a.rounds.slice(a.round) : [a.rounds[a.round]], S = calSum(a), v = a.series ? a.total : R[0].cost, n = Math.min(60, a.series ? Math.max(3, Math.ceil(R.reduce((t, x) => t + roundMonths(x), 0) * PSERIES.next)) : roundMonths(R[0]));
  a.cal = { from: ymOf(), n, cost: v, works: R.flatMap(x => x.items).filter(it => it.t !== 'pay').length, base: S, log: [] };
}
function calWeek(a) { const C = a.kind === 'office' ? a.plan && a.plan.cal : a.cal, m = ymOf(); if (!C || a.status === 'done' || m < C.from) return; const L = C.log[C.log.length - 1]; if (L && L.m === m) Object.assign(L, calSum(a)); else { C.log.push({ m, ...calSum(a) }); if (C.log.length > 60) C.log.shift(); } }
function signRound(a, parts, X = roundMount(a)) {
  if (a.series) return signSeries(a, parts, X);
  const R = a.rounds[a.round]; Object.assign(R, { parts, cost: X.cost, called: 0, spent: 0, signed: state.day }); a.status = 'works';
  mountDeal(a, parts, X); calPlan(a);
  agencyCall(a); addLog(`${a.name} : financement signé pour « ${R.name.toLowerCase()} », ${fmt(Math.round(X.cost))} en tout.`); return null;
}
// Une tranche : chacun verse sa part ; l'étranger tout de suite, l'État et l'épargne quand ils peuvent
function agencyCall(a, R = a.rounds[a.round]) {
  const v = Math.min(R.cost - R.called, Math.max(R.cost / PROG.tranches, 15000)); if (!(v > 1)) return; R.called += v; R.calls = (R.calls || 0) + 1;
  for (const [k, s] of Object.entries(R.parts)) { const q = v * s; if (k === 'budget') a.due += q; else if (k === 'partner') { a.cash += q; txn(a, 'mates', q, '', 0, a.partner ? MARKETS[a.partner.c].name : ''); a.in.partner = (a.in.partner || 0) + q; extIn('investment', q); } else if (k === 'jv') { const f = a.jv && btpFirm(a.jv.a); let g = 0; if (f && !guestShut(f)) { homeSend(f, q); g = Math.min(q, Math.max(0, f.cash)); f.cash -= g; a.cash += g; txn(a, 'mates', g, '', 0, f.name); a.in.jv = (a.in.jv || 0) + g; a.jv.put += g; } a.due += q - g; } else (a.toLevy = a.toLevy || {})[k] = (a.toLevy[k] || 0) + q; }
}

// ---------- Le quai et les vivres : ce qui freine vraiment ----------
// Les tonnes qu'un ouvrage fait venir de l'étranger : ce que le pays ne produit pas en un mois
const importTons = (type, mats = PROJECTS[type].materials || {}, used = {}) => Object.entries(mats).reduce((t, [g, q]) => { const l = Math.max(0, q - (used[g] || 0)); return GOODS[g] && !GOODS[g].well && goodMonth(g).prod < l ? t + l * GOODS[g].tons : t; }, 0);
const itemTons = it => it.t === 'p' ? importTons(it.type) : it.t === 'rail' ? importTons('railLine', railSpec(it.a, it.b).materials) * 0.2 : it.t === 'road' && it.paved ? itemCost(it) / 40 : 0;
const quayTons = () => allPorts().reduce((t, P) => t + quayCapacity(P), 0);
function quayRoom() {
  const wait = state.ships.filter(s => !s.land && s.status === 'anchor' && !GOODS[s.good].migrants).reduce((t, s) => t + shipTons(s), 0);
  const open = state.projects.filter(p => p.agency && p.status === 'active' && p.type !== 'road').reduce((t, p) => t + Math.min(400, importTons(p.type, p.materials, p.consumed)), 0);
  return quayTons() * PROG.quayWeeks - wait - open;
}
const FEEDS = ['vivrier', 'refugies', 'ranchs'];

// ---------- Chaque semaine ----------
function agencyStart(a, it) { // lancer un ouvrage ; rend null, ou pourquoi il ne part pas
  const mk = (type, o) => newProjectRecord({ type, name: PROJECTS[type].laterName && state.projects.some(x => x.type === type) ? PROJECTS[type].laterName : PROJECTS[type].name, ministry: a.ministry, agency: a.id, x: it.x, y: it.y, materials: { ...(PROJECTS[type].materials || {}) }, labor: JSON.parse(JSON.stringify(PROJECTS[type].labor || {})), ...o });
  const go = p => { if (it.t === 'p') p.batch = `a${a.id}:${a.round}:${p.type}:${state.week}`; if (a.jv && jvBuild(a, p)) { it.p = p.id; return null; } if (PROJECTS[p.type].stoneSwap) { p.stoneT = PROJECTS[p.type].materials[BUILDING.stone.infrastructure] || 0; placeStone(p); } state.projects.push(p); if (a.whole && wholeAward(a, p)) { it.p = p.id; return null; } const e = launchProject(p); if (e) { state.projects = state.projects.filter(x => x !== p && x.parent !== p.id); return e; } it.p = p.id; return null; };
  if (it.t === 'p') { const c = cellAt(it.x, it.y), e = siteError(PROJECTS[it.type], c, AG); if (e) { const s = progSites(it.type, 1, [c])[0]; if (!s) return e; it.x = s.x; it.y = s.y; } return go(mk(it.type, it.more || {})); }
  if (it.t === 'road') { const p = mk('road', { name: it.paved ? 'Route empierrée' : 'Piste', x: it.from.x, y: it.from.y, from: it.from, dest: it.dest, via: it.via, paved: !!it.paved, segments: [], plan: [], route: [], materials: {}, labor: {} }); planRoad(p); if (!p.plan.length) { it.done = true; return null; } return go(p); }
  if (it.t === 'rail') { const S = railSpec(it.a, it.b); return go(mk('railLine', { name: `Chemin de fer ${cityName(cellAt(it.a.x, it.a.y))} – ${cityName(cellAt(it.b.x, it.b.y))}`, x: it.a.x, y: it.a.y, path: S.path, km: S.km, pass: S.pass, materials: S.materials, labor: S.labor })); }
  if (it.t === 'tech') { const f = facilityById(it.f), o = f && !f.ruin && entOf(f); if (!o || (f.techs || {})[it.k]) { it.done = true; return null; } const v = modernCost(f, it.k); if (a.cash < v) return 'caisse'; const e = startModernization(f, it.k); if (e) { it.done = true; it.fail = e; return null; } a.cash -= v; txn(a, 'lent', -v, '', 0, actorName(o.type ? { type: o.type } : o) || o.name || ''); agencySpent(a, v); o.cash += v; a.credits.push({ w: f.firm ? 'firm:' + f.firm : 'ent:' + f.type, bal: v * (1 - PROG.grant), of: v * (1 - PROG.grant), day: state.day }); it.done = true; return null; }
  if (it.t === 'herd') { const v = itemCost(it), n = Math.min(it.ids.length, Math.floor(a.cash / (v / it.ids.length))); if (n < Math.min(4, it.ids.length)) return 'caisse'; const c = v * n / it.ids.length; a.cash -= c; txn(a, 'import', -c, 'cattle', n); agencySpent(a, c); extOut('imports', c); worldTrade(it.from, 'cattle', -n * PROG.herd); a.herds = [...(a.herds || []), { ids: it.ids.splice(0, n), day: state.day + (ROUTES[it.from].weeks || 4) * 14 }]; it.cost = v - c; addLog(`${a.name} : ${fmtP(n * PROG.herd)} bœufs achetés en ${MARKETS[it.from].name}, par contrat direct.`); if (!it.ids.length) it.done = true; return null; }
  if (it.t === 'fill') return fillStart(a, it);
  if (it.t === 'pay') { it.done = true; (a.pays = a.pays || []).push({ x: it.x, y: it.y, office: it.office, month: it.month, left: PROG.serviceMonths }); return null; }
  if (it.t === 'stoves') { const u = sndPrice('tools'), want = Math.min(it.n, Math.floor(a.cash / u)), r = publicTake(capitalDepot(), 'tools', Math.min(want, 60)); if (!(r.got >= 1)) return 'poêles'; a.cash -= r.paid; txn(a, 'inputs', -r.paid, 'tools', r.got); agencySpent(a, r.paid); flow('stateBuys', r.paid); state.treasury += r.paid; gflow('tools', 'state', r.got); state.stoves = (state.stoves || 0) + r.got; it.n -= r.got; it.cost = Math.max(0, it.n) * u; if (it.n < 1) it.done = true; return null; }
  if (it.t === 'survey') { it.p = -1; it.at = 0; it.w = 0; return null; }
  it.done = true; return null;
}
// L'exploration : une équipe de l'agence reconnaît les cases, puis étudie les trois meilleurs indices
function surveyWeek(a, it) {
  const pay = v => { a.cash -= v; txn(a, 'wages', -v); agencySpent(a, v); toHH('wages', v); }, D = it.target;
  if (it.at < it.cells.length) { if (a.cash < reconFee() + teamWeekCost()) return; pay(teamWeekCost()); if (++it.w >= reconWeeks() / 2) { const c = state.cells[it.cells[it.at++]]; it.w = 0; if (!c.reconned) { pay(reconFee()); reconCell(c); } } return; } // deux équipes
  if (SURVEY.easy.includes(D)) { it.done = true; return; } // calcaire, argile : la reconnaissance suffit
  if (!it.study) { const c = state.cells.filter(x => (x.hints || {})[D] && !x.found && !x.studied && !studyOf(x)).sort((x, y) => hintRank[y.hints[D]] - hintRank[x.hints[D]])[0]; if (!c || (it.n = (it.n || 0) + 1) > 4) { it.done = true; return; } const q = studyCost(c); it.study = { x: c.x, y: c.y, weeks: q.weeks, cost: q.cost, done: 0 }; }
  const s = it.study, v = s.cost / s.weeks + teamWeekCost(); if (a.cash < v) return; pay(v); if (++s.done >= s.weeks) { finishStudy({ x: s.x, y: s.y }); it.study = null; if (cellAt(s.x, s.y).found === D) it.done = true; }
}
const itemOver = it => { if (it.done) return true; if (it.p > 0) { const p = projectById(it.p); if (!p || p.status === 'done' || p.status === 'stopped') { it.done = true; return true; } } return false; };
function agenciesWeek() {
  officeYear(); pactsWeek(); { const m = Math.floor(state.day / 30.44); if (state.waterMonth !== m) { state.waterMonth = m; watersMonth(); } }
  let quay = agencies().some(a => a.status === 'works' || ['office', 'water', 'river'].includes(a.kind)) ? quayRoom() : 0; const hungry = state.hh && state.hh.coverage < PROG.foodMin;
  for (const a of agencies()) {
    if (a.kind === 'office') { officeWeek(a); continue; }
    if (a.kind === 'water') { waterWeek(a); continue; }
    if (a.kind === 'river') { waterwayWeek(a); continue; }
    if (a.status === 'montage' && a.round === 1 && !a.at && a.rounds[1].late === 'homes' && !a.rounds[0].items.length) { a.round = 0; a.born = state.day; agencyLate(a); } // une agence bloquée par ce plantage repart de la mine
    calWeek(a); agencyMoney(a); for (const z of a.fills || []) if (z.status === 'run') fillWeek(a, z); // jusqu'au terme, même quand les travaux sont finis
    for (const h of a.herds || []) if (!h.in && state.day >= h.day) { h.in = true; let n = 0; for (const id of h.ids) { const f = facilityById(id); if (!f || f.ruin || f.herd > 0) continue; f.herd = PROG.herd; f.herdDay = state.day; f.keepHerd = PROG.herd; f.herdStartMonth = PROG.herd; if (f.herdOrder) f.herdOrder.arrived = true; n++; const v = PROG.herd * marketPrice('cattle'); a.credits.push({ w: f.firm ? 'firm:' + f.firm : 'ent:ranch', bal: v, of: v, day: state.day, herd: true }); const o = entOf(f); if (f.firm && o && o.awaitHerd) { o.awaitHerd = false; o.commissionedDay = o.loanStartDay = state.day; o.loanPayment = privateMonthlyPayment(o.loan); } } addLog(`${a.name} : le bétail est arrivé, ${fmt(n)} ranchs ont leur troupeau.`); }
    if (a.status === 'montage' && a.round === 0 && state.day - a.born > 365) { a.status = 'done'; a.end = state.day; a.verdict = 'jamais financé'; agencyEmpty(a); (state.progNo = state.progNo || {})[a.kind] = (progCheap(a.kind) || { v: 0.5 }).v; addLog(`${a.name} : un an sans financement, l’agence ferme avant d’avoir commencé.`); }
    if (a.status !== 'works') continue;
    const R = a.rounds[a.round], K = PROGRAMMES[a.kind]; if (R.items.some(it => it.p && !it.done)) { const w = Math.min(a.cash, PROG.staffMonth / WEEKS_PER_MONTH); if (w > 0) { /* le bureau ne se paie que les semaines où quelque chose est ouvert */ a.cash -= w; txn(a, 'hq', -w); agencySpent(a, w); toHH('wages', w); } }
    for (const it of R.items) if (it.t === 'survey' && it.p === -1 && !it.done) surveyWeek(a, it);
    if (a.series) { seriesWeek(a); if (a.status !== 'works') continue; } const buyer = !a.series || buyerOk(a);
    const stop = K.stop && K.stop(a); a.wait = ''; const lotKey = it => it.t === 'p' ? it.type : it, open = new Set(R.items.filter(it => it.p && !itemOver(it)).map(lotKey)); let on = open.size, free = a.cash - agencyLeft(a); // des ouvrages du même type partent en un paquet : ils comptent pour un seul
    for (const it of R.items) { if (it.p || itemOver(it)) continue; if (stop) { it.done = true; continue; } if (!buyer) { a.wait = 'acheteur'; break; } if (on >= PROG.parallel && !open.has(lotKey(it))) break; const c = itemCost(it), T = itemTons(it); if (hungry && !FEEDS.includes(a.kind) && it.t !== 'pay') { a.wait = 'vivres'; break; } if (T > 5 && T > quay && !(quay > quayTons() * (PROG.quayWeeks - 1))) { a.wait = 'quai'; continue; } if (it.t === 'fill' ? a.cash < it.v : ['tech', 'herd', 'stoves'].includes(it.t) ? a.cash < 200 : on ? free < c * 0.8 : a.cash < Math.min(c * 0.4, 20000)) { a.wait = 'argent'; break; } const e = agencyStart(a, it); if (e === 'caisse' || e === 'poêles') break; if (e) { it.tries = (it.tries || 0) + 1; it.why = e; if (it.tries > 26) { it.done = true; it.fail = e; } continue; } if (it.p > 0) { open.add(lotKey(it)); on = open.size; free -= c; quay -= T; } }
    if (R.items.every(itemOver) || a.series && a.round < a.rounds.length - 1 && R.items.every(it => it.p || it.done) && R.items.filter(itemOver).length >= R.items.length * PSERIES.next) { roundEnd(a); continue; } // une série passe au maillon suivant quand le précédent est livré aux quatre cinquièmes
    { const P = agencyProjects(a), moves = P.some(p => p.working || inTender(p) || p.type === 'road' && p.segments.map(projectById).some(s => s && s.working)) || R.items.some(it => it.t === 'survey' && it.p === -1 && !it.done); if (moves) a.still = 0; else if (++a.still > PROG.stallWeeks) { a.status = 'done'; a.end = state.day; a.verdict = 'arrêtée, plus rien n’avançait'; for (const p of P) { p.status = 'stopped'; for (const s of p.segments || []) { const q = projectById(s); if (q && q.status !== 'done') q.status = 'stopped'; } } addLog(`${a.name} : rien n’avance depuis un an. L’agence ferme et rend ${fmt(Math.round(Math.max(0, a.cash)))} au Trésor.`); agencyEmpty(a); continue; } if (!a.wait && P.length && P.every(p => (p.blockers || []).some(b => b.includes('libre à embaucher')))) a.wait = 'bras'; }
    if (R.called < R.cost - 1 && (R.spent >= R.called * PROG.nextAt || !on && a.due < 1 && !levyOpen('agency:' + a.id))) agencyCall(a);
    else if (R.called >= R.cost - 1 && a.due < 1 && a.cash < 500 && !Object.values(a.toLevy || {}).some(v => v >= 1000) && !levyOpen('agency:' + a.id)) { const v = Math.max(1000, agencyLeft(a) + R.items.filter(it => !it.p && !it.done).reduce((t, it) => t + itemCost(it), 0)); if (a.series && (a.over || 0) + v > a.total * PSERIES.over) { a.more = v; a.wait = 'argent'; continue; } a.over = (a.over || 0) + v; a.due += v; R.over = (R.over || 0) + v; R.cost += v; R.called += v; if (!R.told) { R.told = true; addLog(`${a.name} : les travaux coûtent plus cher que prévu. L’État paiera ${fmt(Math.round(v))} de plus.`); } }
  }
}
// La caisse : la part de l'État quand le Trésor le peut, les levées, les crédits qui rentrent, le partenaire, les salaires des services ouverts
function agencyMoney(a) {
  if (a.due > 0) { const v = Math.min(a.due, Math.max(0, spendableCapital(agencyEnv(a)))); if (v > 0.5) { a.due -= v; a.cash += v; txn(a, 'fund', v, '', 0, 'Trésor'); a.in.budget = (a.in.budget || 0) + v; state.pendingCapital += v; envSpend(agencyEnv(a), v, true, a.name); const y = gameDate().getUTCFullYear(); state.progPaid = { y, v: (state.progPaid && state.progPaid.y === y ? state.progPaid.v : 0) + v }; } }
  const use = 'agency:' + a.id; for (const L of state.levies || []) if (L.use === use && L.status === 'closed' && !L.settled) { L.settled = true; const s = L.amount - (L.got || 0); if (s > L.amount * 0.05 && a.status === 'works') { a.toLevy[L.kind === 'intl' ? 'intl' : 'levy'] = (a.toLevy[L.kind === 'intl' ? 'intl' : 'levy'] || 0) + s; a.levyWait = state.day + 90; if ((a.short = (a.short || 0) + 1) >= 3) { a.due += s; a.toLevy[L.kind === 'intl' ? 'intl' : 'levy'] -= s; a.short = 0; addLog(`${a.name} : trois levées incomplètes, l’État reprend les ${fmt(Math.round(s))} qui manquent.`); } } }
  if (!levyOpen(use) && !(a.levyWait > state.day)) for (const k of ['levy', 'intl']) { const v = Math.min((a.toLevy || {})[k] || 0, levyRoom('prog')); if (v >= 1000) { launchLevy(v, PROG.mount.years, use, { kind: k === 'intl' ? 'intl' : 'local' }); a.toLevy[k] -= v; break; } }
  const monthly = Math.floor(state.day / 30.44) !== Math.floor((state.day - 7) / 30.44); if (!monthly) return;
  for (const p of a.pays || []) { if (!(p.left > 0) || !state.offices.some(o => o.type === p.office && o.x === p.x && o.y === p.y)) continue; const v = Math.min(p.month, a.cash); if (v <= 0) break; a.cash -= v; txn(a, 'staffed', -v, '', 0, (OFFICE_TYPES[p.office] || {}).name || ''); agencySpent(a, v); p.left--; const o = state.offices.find(q => q.type === p.office && q.x === p.x && q.y === p.y), d = o.district && districtById(o.district); if (d) { d.cash += v; districtBook(d, 'grants', v); } else state.treasury += v; }
  for (const c of a.credits) { if (!(c.bal > 0.5)) continue; const [k, id] = c.w.split(':'), o = k === 'firm' ? firmById(Number(id)) : state.enterprises[id]; if (!o || o.closed) { c.bal = 0; continue; } const keep = k === 'firm' ? protectedCash(o) : entSafetyReserve(id), v = Math.min(c.bal, c.herd ? c.of / PROG.herdYears / 12 : Infinity, Math.max(0, o.cash - keep) * PROG.creditShare); if (v > 0.01) { o.cash -= v; c.bal -= v; if (agencyLive(a)) { a.cash += v; txn(a, 'lentback', v, '', 0, o.name || (ENTERPRISES[o.type] || {}).name || ''); } else state.treasury += v; a.in.back = (a.in.back || 0) + v; } }
  if (a.partner && a.partner.until > state.day) { const g = gainShare(a, a.partner.s); if (g > 0) { extOut('houseProfit', g); a.partner.paid = (a.partner.paid || 0) + g; } }
  if (a.jv && a.jv.until > state.day) { const f = btpFirm(a.jv.a), g = f ? gainShare(a, a.jv.s) : 0; if (g > 0) { f.cash += g; a.jv.got += g; } }
  if (a.status === 'follow' && state.day - a.worksEnd >= PROG.followMonths * 30.44) { const K = PROGRAMMES[a.kind], v = K.goal.get(a), t = goalTarget(K, a), ok = K.goal.down ? v <= t : v >= t; a.status = 'done'; a.end = state.day; a.final = v; a.verdict = ok ? 'objectif atteint' : 'objectif manqué'; tutorFact('services', ok ? 0.05 : -0.03, `${a.name} : ${a.verdict}.`); addLog(`${a.name} : ${a.verdict}. ${K.goal.label} : ${goalText(K, a.start)} au départ, ${goalText(K, v)} aujourd’hui.`); if (!(a.pays || []).some(p => p.left > 0)) agencyEmpty(a); }
  else if (a.status === 'done' && a.cash > 0.5 && !(a.pays || []).some(p => p.left > 0)) agencyEmpty(a);
}
const agencyEmpty = a => { if (a.cash > 0) { state.treasury += a.cash; a.cash = 0; } a.due = 0; a.toLevy = {}; };
function roundEnd(a) {
  const R = a.rounds[a.round]; R.end = state.day; if (!a.series) { a.toLevy = {}; a.due = 0; } for (const it of R.items) if (it.urgent && !it.fail && R.neck) addLog(`${itemName(it)} : l’ouvrage d’urgence passe au ministère des ${R.neck.to}.`); addLog(`${a.name} : « ${R.name.toLowerCase()} » est fini, pour ${fmt(Math.round(R.spent || 0))}.`);
  if (a.series && a.round < a.rounds.length - 1) { a.round++; openLink(a, a.round); return; }
  if (a.series) { a.toLevy = {}; a.due = 0; a.more = 0; seriesCompany(a); }
  if (a.round < a.rounds.length - 1) { a.round++; a.status = 'montage'; a.asked = state.day; agencyLate(a); if (a.status === 'montage' && !a.rounds[a.round].items.length) roundEnd(a); else if (a.status === 'montage' && a.rounds[a.round].wave && R.parts) signRound(a, R.parts); return; } // une série déjà signée enchaîne ses vagues
  a.status = 'follow'; a.worksEnd = state.day;
}
// Ce que l'État doit encore verser aux agences dans l'année (la session budgétaire le met de côté)
const agencyBudgetYear = () => Math.min(gdpYear() * 0.05, agencies().filter(a => a.status === 'works').reduce((t, a) => { const R = a.rounds[a.round]; return t + a.due + Math.max(0, R.cost - R.called) * ((R.parts || {}).budget || 0); }, 0) + (o => o && o.plan && o.plan.status === 'run' ? Math.max(0, (o.plan.state || 0) - o.plan.got.state) : 0)(housingOffice())); // au plus 5 % du PIB par an

// ---------- L'office du logement : il reçoit les maisons, les familles les paient, et l'argent en bâtit d'autres ----------
function housingOffice(make) { let a = agencies().find(x => x.kind === 'office'); if (!a && make) { a = { id: state.nextId++, kind: 'office', name: 'Office du logement', ministry: 'interior', status: 'office', cash: 0, due: 0, spent: 0, in: {}, rounds: [], round: 0, credits: [], leases: [], homes: 0, sold: 0 }; (state.agencies = state.agencies || []).push(a); addLog('L’office du logement est créé. Il reçoit les maisons bâties, les familles les paient chaque mois, et la maison est à elles au dernier paiement.'); } return a; }
// Un projet de l'office : autant de lots de dix maisons qu'il en faut pour valoir PROG.minProject
const houseLots = () => Math.max(1, Math.ceil(PROG.minProject / Math.max(1, typeCost('houseBlock')) - 1e-9));
const houseCost = () => houseLots() * typeCost('houseBlock');
const housePlaces = () => houseLots() * PROG.house.places;
function officeStart(o, c) {
  const n = houseLots(), T = PROJECTS.houseBlock, labor = JSON.parse(JSON.stringify(T.labor || {})); for (const q in labor) { labor[q].monthMen *= n; labor[q].max *= n; }
  return agencyStart(o, { t: 'p', type: 'houseBlock', x: c.x, y: c.y, more: { lots: n, name: `${fmt(n * PROG.house.homes)} maisons`, materials: Object.fromEntries(Object.entries(T.materials).map(([g, q]) => [g, q * n])), labor } });
}
function housesDone(p) { const o = housingOffice(true); if (!o.leases.length) o.firstHome = state.day; const H = PROG.house, m = p.lots || 1, k = idx(p.x, p.y), J = p.jv && lotById(p.jv); if (o.plan) o.plan.done = (o.plan.done || 0) + H.places * m;
  if (J) { // une maison de société commune : son prix compte sa part du bourg et la terre du district, à 10 % sur vingt ans ; les mensualités vont à chacun selon ce qu'il a apporté
    const K = PROG.plan, land = J.d ? J.xb ? PROG.sci.land : K.land : 0, exec = J.xb && p.btp === J.xb ? PROG.sci.exec : 0, v = ((fullPrice(p) || p.spent || typeCost('houseBlock') * m) + (J.townCost || 0) * m / J.n) / (1 - land - exec), fs = J.fs || (J.f ? [{ k: J.f, s: J.e }] : []), a = J.a && p.btp ? 'a:' + J.a : null, net = 1 - land - exec, put = fs.map(f => ({ k: f.k, s: f.s * net, got: 0, paid: v * f.s * net, due: leaseWeek(v, K.rate, K.years) * K.years * 52 * f.s * net })); if (a) put.unshift({ k: a, s: J.e * net, got: 0 });
    state.places[k] = (state.places[k] || 0) + H.places * m; (state.placesDurable = state.placesDurable || {})[k] = (state.placesDurable[k] || 0) + H.places * m; J.done += m; o.homes += H.homes * m;
    o.leases.push({ week: leaseWeek(v, K.rate, K.years), left: K.years * 52, x: p.x, y: p.y, homes: H.homes * m, jv: J.id, r: K.rate, by: put[0] || null, ...(put.length > 1 ? { more: put.slice(1) } : {}), d: land ? { id: J.d, s: land } : null, ex: exec ? { k: 'a:' + J.xb, s: exec, got: 0 } : null }); return;
  }
  (o.at = o.at || {})[k] = (o.at[k] || 0) + H.places * m; const v = p.spent || typeCost('houseBlock') * m, r = H.rate / 52, n = H.years * 52; state.places[k] = (state.places[k] || 0) + H.places * m; (state.placesDurable = state.placesDurable || {})[k] = (state.placesDurable[k] || 0) + H.places * m; o.leases.push({ week: v * r / (1 - Math.pow(1 + r, -n)), left: n, r: H.rate, x: p.x, y: p.y, homes: H.homes * m }); o.homes += H.homes * m; }
const leaseDue = () => { const o = housingOffice(); return o ? o.leases.reduce((t, l) => t + (l.left > 0 ? l.week : 0) + (l.owe || 0), 0) + (o.late || 0) : 0; };
// Payé sur le poste logement des familles (housingWeek) ; ce qui manque une semaine est reporté à la suivante
function leasePay(budget) { const o = housingOffice(); if (!o) return 0; const due = leaseDue(), v = Math.min(budget, due), q = due > 0 ? v / due : 0; let mine = v; o.late = (o.late || 0) * (1 - q);
  for (const l of o.leases) { const d = (l.left > 0 ? l.week : 0) + (l.owe || 0), got = d * q; l.owe = d - got; if (l.by) { const b = got * l.by.s; leaseTo(l.by.k, b, o, l.by); mine -= b; l.by.got = (l.by.got || 0) + b; } if (l.d) { const D = districtById(l.d.id), b = got * l.d.s; if (D && b > 0) { districtCredit(D, 'rents', b); mine -= b; l.d.got = (l.d.got || 0) + b; } } if (l.ex) { const b = got * l.ex.s; leaseTo(l.ex.k, b, o, l.ex); mine -= b; l.ex.got = (l.ex.got || 0) + b; } for (const h of l.more || []) { const b = got * h.s; leaseTo(h.k, b, o, h); mine -= b; h.got = (h.got || 0) + b; } if (l.left > 0 && --l.left <= 0 && !l.renew) o.sold += l.homes || PROG.house.homes; }
  o.cash += mine; txn(o, 'families', mine, '', 0, 'les familles'); o.trans = (o.trans || 0) + mine * PROG.bond.trans; o.in.leases = (o.in.leases || 0) + mine; if (o.leases.length > 60) o.leases = o.leases.filter(l => l.left > 0 || l.owe > 0.01); return v; }
// La part d'un groupe qui a avancé l'argent : la caisse de son entreprise de travaux, ou celle de son patron
function leaseTo(k, v, o, by) { if (k === 'ep') { state.debt.reserve += v; const back = Math.min(by.bal || 0, v * by.paid / Math.max(1, by.due)); by.bal -= back; poolEarn('office', v - back); return; } const [w, id] = k.split(':'), a = w === 'a' && btpFirm(id); if (a) { a.cash += v; { const back = by && by.due > 0 ? Math.min(v, v * (by.paid || 0) / by.due) : 0; txn(a, 'put', back, '', 0, 'mensualités de ses maisons'); txn(a, 'rentIn', v - back, '', 0, 'mensualités de ses maisons'); } if (a.btp) a.btp.rents = (a.btp.rents || 0) + v; } else if (w === 'p') payHolder(k, v); else if (w === 'fi') { const back = by && by.due > 0 ? Math.min(v, v * (by.paid || 0) / by.due) : 0; payHolder(k, back, false); payHolder(k, v - back, true); } else { o.cash += v; } }

// Les parts de mensualités que l'Épargne a rachetées : ce qu'elles valent encore
const poolLeases = () => { const o = housingOffice(); return o ? o.leases.reduce((t, l) => t + (l.left > 0 ? stakesOf(l).reduce((s, h) => s + (h.k === 'ep' ? h.bal || 0 : 0), 0) : 0), 0) : 0; };
// Les associés d'une maison payée à crédit : le financeur (by) et l'entreprise qui a laissé sa marge (ex) ; le district (d) à part ; le reste est à l'Office, qui ne vend jamais ses parts
const stakesOf = l => [l.by, l.ex, ...(l.more || [])].filter(h => h && h.k), leaseMine = l => Math.max(0, 1 - stakesOf(l).reduce((t, h) => t + h.s, 0) - (l.d ? l.d.s : 0));
// Les parts de sociétés communes de quelqu'un : combien, ce qu'elles valent, ce qu'elles rapportent par mois
function sciParts(k) { const o = housingOffice(), r = { n: 0, v: 0, m: 0 }, S = new Set(); for (const l of o ? o.leases : []) if (l.left > 0) for (const h of stakesOf(l)) if (h.k === k) { S.add(l.jv || 'r'); r.v += leaseWorth(l) * h.s; r.m += l.week * h.s * WEEKS_PER_MONTH; } r.n = S.size; return r; }

// ---------- Les obligations de l'Office (Charles, 27 décembre 2026) : dix ans, des coupons chaque mois, le capital à l'échéance ----------
const officeBondsOf = k => ((housingOffice() || {}).bonds || []).reduce((t, b) => t + b.v * b.h.reduce((s, h) => s + (h.k === k ? h.s : 0), 0), 0);
const officeDebt = o => (o.bonds || []).reduce((t, b) => t + b.v, 0) + (o.loans || []).reduce((t, l) => t + l.bal, 0);
// Ce qu'il reçoit et ce qu'il doit payer en un an ; la prime suit le rapport des deux
const officeIn = o => o.leases.reduce((t, l) => t + (l.left > 0 ? l.week * Math.min(52, l.left) * leaseMine(l) : 0), 0);
const officeOwes = o => (o.bonds || []).reduce((t, b) => t + b.v * b.rate, 0) + (o.loans || []).reduce((t, l) => t + privateMonthlyPayment(l.of, PATRONS.ep.office.rate, PATRONS.ep.office.years * 12) * 12, 0);
const officeCover = o => { const d = officeOwes(o); return d > 1 ? officeIn(o) / d : Infinity; };
const officeRate = (o, swap = false) => { const K = PROG.bond, c = officeCover(o); return (swap ? K.swap : K.rate) - (fxS('guarantee', false) ? 0.01 : 0) + K.prime[c >= K.cover[0] ? 0 : c >= K.cover[1] ? 1 : 2]; };
// Qui veut bien prêter : l'Épargne populaire, dans la limite de son rang et de cet emprunteur, puis des groupes riches et le fonds des techniciens
const officeLenders = () => [{ k: 'ep', v: poolRoom('long', poolLoans().office, true) }, ...noteBuyers(null)].filter(b => b.v >= 500);
// Une émission : chacun verse sa part ; rend ce qui est rentré
function officeBond(o, v, roll) { // roll : refaire un emprunt qui arrive à terme ; le reste entre dans la limite de l'année
  if (!roll) v = Math.min(v, debtCap('office'));
  const h = []; let left = v; for (const b of officeLenders()) { if (left < 1) break; const q = Math.min(left, b.v); h.push({ k: b.k, q }); left -= q; } const got = v - left; if (got < 1000) return 0; const rate = officeRate(o);
  for (const x of h) if (x.k === 'ep') state.debt.reserve -= x.q; else payHolder(x.k, -x.q, false);
  o.cash += got; txn(o, 'loan', got, '', 0, 'obligations'); o.in.credit = (o.in.credit || 0) + got; (o.bonds = o.bonds || []).push({ id: state.nextId++, v: got, rate, day: state.day, end: state.day + PROG.bond.years * 365, late: 0, h: h.map(x => ({ k: x.k, s: x.q / got })) }); return got;
}
const bondPay = (b, v, interest) => { for (const h of b.h) { const q = v * h.s; if (h.k === 'ep') { state.debt.reserve += q; if (interest) poolEarn('office', q); } else payHolder(h.k, q, interest); } };
// Chaque mois : les coupons ; à l'échéance, le capital, sur sa caisse d'abord, sinon par une nouvelle émission
function bondsMonth(o) {
  if (!(o.bonds || []).length) return;
  for (const b of o.bonds.slice()) {
    const i = b.v * b.rate / 12 + (b.late || 0), miss = i - Math.max(0, o.cash); if (miss > 0.5 && fxS('guarantee', false) && miss <= spendable()) { o.cash += miss; txn(o, 'fund', miss, '', 0, 'garantie de l’État'); state.pendingSubsidies += miss; state.guarPaid = (state.guarPaid || 0) + miss; } // la loi garantit sa dette : le Trésor paie
    const a = Math.min(i, Math.max(0, o.cash)); if (a > 0) { o.cash -= a; txn(o, 'interest', -a, '', 0, 'obligations'); bondPay(b, a, true); o.paidBack = (o.paidBack || 0) + a; } b.late = i - a < 0.01 ? 0 : i - a;
    if (state.day < b.end) continue; const spare = Math.max(0, o.cash - agencyLeft(o) - lotsDue(o)); if (spare < b.v) officeBond(o, Math.ceil(b.v - spare), true); const c = Math.min(b.v, Math.max(0, o.cash)); if (c > 0) { o.cash -= c; txn(o, 'repay', -c, '', 0, 'obligations'); bondPay(b, c, false); b.v -= c; o.paidBack = (o.paidBack || 0) + c; }
    if (b.v < 1) addLog(`Office du logement : une émission de ${dateOf(b.day).getUTCFullYear()} est rendue à ses prêteurs.`);
  }
  o.bonds = o.bonds.filter(b => b.v >= 1);
}
// Refaire ses obligations de trois ans et plus : même capital, mêmes prêteurs, dix ans de plus, à un taux plus bas ; une fois par an, si ses revenus paient tout ce qu'il doit
const swapable = o => (o.bonds || []).filter(b => state.day - b.day >= PROG.bond.swapAge * 365 && b.rate > officeRate(o, true) + 1e-4);
const swapSave = o => swapable(o).reduce((t, b) => t + b.v * (b.rate - officeRate(o, true)), 0);
function officeSwap() { const o = housingOffice(), L = o ? swapable(o) : []; if (!L.length) return 'Aucune obligation à refaire.'; const r = officeRate(o, true), v = L.reduce((t, b) => t + b.v, 0), save = swapSave(o); for (const b of L) { b.rate = r; b.day = state.day; b.end = state.day + PROG.bond.years * 365; } o.swapY = gameDate().getUTCFullYear(); addLog(`Office du logement : ${fmt(Math.round(v))} d’obligations refaites pour dix ans, à ${fmt(r * 100)} %. Il paie ${fmt(Math.round(save))} de moins par an.`); return null; }
// Les parts de maisons livrées changent de main : une entreprise de travaux recycle son argent, et l'acheteur qui demande le moins de rendement paie le plus cher
function sciMonth(o) {
  const K = PROG.sci, S = o.leases.filter(l => l.left > 52).flatMap(l => stakesOf(l).filter(h => h.k.startsWith('a:') && btpFirm(h.k.slice(2))).map(h => ({ l, h }))); let n = 0;
  for (const { l, h } of S) {
    if (n >= K.sell) break; const at = r => leaseWorth(l, r) * h.s, spare = o.cash - (o.trans || 0) - agencyLeft(o) - planMoney(o);
    const rich = patrons().filter(q => !q.atelier && !q.country && !q.admin && q.purse * 0.3 >= at(K.yield.p)).sort((x, y) => y.purse - x.purse)[0], fin = finRich(at(FINS.sci.yield), FINS.sci.share), k = poolRoom('sci') >= at(K.yield.ep) ? 'ep' : fin ? 'fi:' + fin : rich ? 'p:' + rich.id : spare >= at(K.yield.ag) * 1.5 && !(o.lateDue > 0) ? 'ag' : null; if (!k) break;
    const v = Math.floor(at(k.startsWith('fi:') ? FINS.sci.yield : K.yield[k === 'ep' ? 'ep' : k === 'ag' ? 'ag' : 'p'])), a = btpFirm(h.k.slice(2)); if (v < 50) continue; a.cash += v; txn(a, 'put', v, '', 0, 'parts revendues'); a.btp.sold = (a.btp.sold || 0) + v; n++;
    (o.trades = o.trades || []).unshift({ day: state.day, a: a.name, k, v, jv: l.jv || 0 }); o.trades.length = Math.min(o.trades.length, 8);
    if (k === 'ag') { o.cash -= v; txn(o, 'put', -v, '', 0, 'parts de SCI'); o.bought = (o.bought || 0) + v; if (l.by === h) l.by = null; else if (l.ex === h) l.ex = null; else l.more = l.more.filter(x => x !== h); continue; }
    if (k === 'ep') state.debt.reserve -= v; else payHolder(k, -v, false); Object.assign(h, { k, got: 0, paid: v, bal: v, due: l.week * h.s * l.left + (l.owe || 0) * h.s });
  }
}

// ---------- Du bois à la brique : un crédit aux familles, une entreprise au travail ----------
const woodPlaces = c => { const k = idx(c.x, c.y); return Math.max(0, placesAt(c) - ((state.placesDurable || {})[k] || 0)); };
const renewing = o => agencyProjects(o).filter(p => p.type === 'houseRenew');
const leaseWeek = (v, r, y) => { const i = r / 52, n = y * 52; return v * i / (1 - Math.pow(1 + i, -n)); };
// Assez de lots de dix maisons pour valoir PROG.minProject, au prix d'une entreprise ou au devis de l'Office
const renewLots = () => Math.max(1, Math.ceil(PROG.minProject / Math.max(1, typeCost('houseRenew') * (worksOpen() ? worksRatio() : 1)) - 1e-9));
// La rénovation d'un bourg en société commune (Charles, 28 décembre 2026) : tout son bois d'un coup, le même tour de table que les bourgs neufs, une seule entreprise, trois chantiers de quarante maisons à la fois
const renewBlock = (c = null) => typeCost('houseRenew') * kindRatio('houseRenew') + (c ? haulOf('houseRenew', c) : 0); // dix maisons
const renewLot = (o, c) => (o.lots || []).some(L => L.ren && lotLive(L) && L.x === c.x && L.y === c.y);
const renewHeld = o => roundsOpen(o).flatMap(r => r.W.filter(w => w.ren && !w.ok));
// Le bois d'un bourg que personne n'a encore pris : ni un paquet, ni une société ouverte, ni un tour de table
const renewLeft = (o, c) => { const at = z => z.x === c.x && z.y === c.y, H = PROG.house.places; return Math.max(0, woodPlaces(c) - renewing(o).filter(p => !p.jv && at(p)).reduce((t, p) => t + (p.lots || 1) * H, 0) - (o.lots || []).filter(L => L.ren && lotLive(L) && at(L)).reduce((t, L) => t + (L.n - L.done) * H, 0) - renewHeld(o).filter(at).reduce((t, w) => t + w.n, 0)); };
// Un paquet de dix maisons ne sert plus que là où il y a trop peu de bois pour une société, ou quand l'année n'a pas de programme
const renewSmall = (o, c) => !worksOpen() || !renewLot(o, c) && (woodPlaces(c) < PROG.renew.sci.min || !(o.plan && o.plan.status === 'run' && o.plan.rounds));
const renewSites = o => { const K = PROG.renew.sci; return settled().filter(urbanCell).map(c => ({ c, n: Math.floor(Math.min(K.max, renewLeft(o, c)) / PROG.house.places + 1e-9) * PROG.house.places })).filter(z => z.n >= K.min).sort((a, b) => b.n - a.n); };
const renewTrans = o => roundsOpen(o).reduce((t, r) => t + r.W.reduce((s, w) => s + (w.ok ? 0 : w.tr || 0), 0), 0); // la réserve de rénovation déjà promise
function renewWeek(o) {
  const K = PROG.renew, n = renewLots(), size = n * PROG.house.places, L = renewing(o); o.renewWhy = '';
  if (L.length >= K.live) return; if (quayRoom() < 40) { o.renewWhy = 'le quai est trop chargé'; return; }
  const c = settled().filter(c => urbanCell(c) && renewSmall(o, c) && woodPlaces(c) - L.filter(p => p.x === c.x && p.y === c.y).length * size >= size).sort((a, b) => woodPlaces(b) - woodPlaces(a))[0]; if (!c) { o.renewWhy = 'plus assez de maisons en bois dans les bourgs'; return; }
  const est = typeCost('houseRenew') * n, wk = v => leaseWeek(v, K.rate, K.years), booked = L.reduce((t, p) => t + wk(fullPrice(p) || est), 0); if (wk(est * 1.3) + booked > K.share * (state.houseLeft || 0)) { o.renewWhy = 'les familles ne peuvent pas rembourser davantage'; return; }
  const T = PROJECTS.houseRenew, labor = JSON.parse(JSON.stringify(T.labor)); for (const q in labor) { labor[q].monthMen *= n; labor[q].max *= n; }
  const homes = n * PROG.house.homes, p = newProjectRecord({ type: 'houseRenew', name: `${fmt(homes)} maisons à passer en briques`, ministry: 'interior', agency: o.id, x: c.x, y: c.y, lots: n, materials: Object.fromEntries(Object.entries(T.materials).map(([g, q]) => [g, q * n])), labor });
  const free = Math.max(Math.min(Math.max(0, (o.trans || 0) - renewTrans(o)), o.cash), o.cash - agencyLeft(o) - (planLeft(o) >= housePlaces() ? Infinity : planMoney(o))), R = projectRegion(p), P0 = projectPlan(p), plan = { ...P0, total: P0.total * worksRatio(), base: P0.total }, bidsRaw = s => worksOpen() ? btpAll().map(a => btpBid(a, p, plan, R, btpAll().length, s)).filter(Boolean) : [], bidsAt = s => rankBids(bidsRaw(s), 'agence');
  const start = (bids, s, by) => { state.projects.push(p); p.btpShare = s; if (by) p.leaseBy = by; if (awardTender(p, bids[0], bids, plan, R)) { o.trans = Math.max(0, (o.trans || 0) - bids[0].price * s); return true; } state.projects = state.projects.filter(x => x !== p); return false; };
  const full = bidsAt(1), price = full.length ? full[0].price : 0;
  if (full.length && free >= price * 1.05) { if (start(full, 1)) { o.renewHow = 'offre'; addLog(`Office du logement : ${p.name} à ${cityName(c)}, sur appel d’offres.`); } return; }
  const self = () => { state.projects.push(p); if (!launchProject(p)) return true; state.projects = state.projects.filter(x => x !== p); return false; };
  if (!worksOpen() && free >= est * 1.5) { self(); return; } // la loi garde les chantiers en régie : l'Office bâtit lui-même
  // Pas assez d'argent : l'entreprise d'un groupe avance ce qui manque, et les mensualités la remboursent
  const s = price > 0 && free >= price * K.jv ? Math.floor(Math.min(0.8, free / (price * 1.05)) * 10) / 10 : 0, own = bidsAt(s);
  if (own.length) { const w = own[0]; if (start([w], s, { k: 'a:' + w.a.id, s: 1 - s })) addLog(s > 0 ? `Office du logement et ${w.a.name} : ${p.name} à ${cityName(c)}, en société commune (l’Office met ${fmtP(s * 100)} %).` : `${w.a.name} avance l’argent de ${p.name} à ${cityName(c)} ; les familles la remboursent en ${fmt(K.years)} ans.`); return; }
  if (full.length || !worksOpen()) { const all = full.length ? price * 1.05 : est * 1.5, need = all - Math.max(0, free) * 0.9, b = noteBuyers().find(b => b.k.startsWith('p:') && b.v >= need); if (b) { payHolder(b.k, -need, false); o.cash += need; o.in.groups = (o.in.groups || 0) + need; p.leaseBy = { k: b.k, s: Math.min(1, need / all) }; if (full.length ? start(full, 1, p.leaseBy) : self()) addLog(`${holderName(b.k)} avance ${fmt(Math.round(need))} pour ${p.name} à ${cityName(c)} ; les familles le remboursent en ${fmt(K.years)} ans.`); else { payHolder(b.k, need, false); o.cash -= need; o.in.groups -= need; } return; } }
  o.renewWhy = worksOpen() ? full.length || !btpAll().length || !btpAll().some(a => btpMax(a) >= plan.total) ? full.length ? 'ni l’Office ni un groupe n’a l’argent d’un projet' : 'le projet est trop gros pour les entreprises d’aujourd’hui' : btpWhyNone(p, plan, R) : 'l’Office n’a pas l’argent d’un projet';
}
function renewDone(p) {
  const o = housingOffice(true), K = PROG.renew, k = idx(p.x, p.y), n = (p.lots || 1) * PROG.house.places, v = fullPrice(p) || p.spent || typeCost('houseRenew') * (p.lots || 1), by = p.leaseBy && (p.btp || p.leaseBy.k.startsWith('p:')) ? { ...p.leaseBy, got: 0 } : null; // une entreprise qui abandonne perd ce qu'elle avait avancé
  state.placesDurable = state.placesDurable || {}; state.placesDurable[k] = Math.min(placesAt(cellAt(p.x, p.y)), (state.placesDurable[k] || 0) + n);
  const J = p.jv && lotById(p.jv);
  if (J) { // en société commune : à chacun sa part de ce qu'il a avancé ; l'entreprise d'ici laisse sa marge en parts. Le district n'apporte pas de terre
    const exec = J.xb && p.btp === J.xb ? PROG.sci.exec : 0, w = v / (1 - exec), put = (J.fs || []).map(f => ({ k: f.k, s: f.s * (1 - exec), got: 0, paid: w * f.s * (1 - exec), due: leaseWeek(w, K.rate, K.years) * K.years * 52 * f.s * (1 - exec) })); if (J.a && p.btp) put.unshift({ k: 'a:' + J.a, s: J.e, got: 0 });
    J.done += p.lots || 1; if (o.plan) o.plan.renDone = (o.plan.renDone || 0) + n; o.renewed = (o.renewed || 0) + (p.lots || 1) * PROG.house.homes;
    o.leases.push({ week: leaseWeek(w, K.rate, K.years), left: K.years * 52, r: K.rate, x: p.x, y: p.y, homes: (p.lots || 1) * PROG.house.homes, renew: true, jv: J.id, by: put[0] || null, ...(put.length > 1 ? { more: put.slice(1) } : {}), d: null, ex: exec ? { k: 'a:' + J.xb, s: exec, got: 0 } : null }); return;
  }
  o.leases.push({ week: leaseWeek(v, K.rate, K.years), left: K.years * 52, r: K.rate, x: p.x, y: p.y, homes: (p.lots || 1) * PROG.house.homes, renew: true, by }); o.renewed = (o.renewed || 0) + (p.lots || 1) * PROG.house.homes;
}
// ---------- Le programme annuel de l'Office (décisions de l'auteur, 25 décembre 2026) ----------
// Un métier par acteur : le district apporte la terre, l'État fixe la taille du programme et peut combler le vide, l'Office choisit, finance et encaisse, les entreprises bâtissent, les familles paient ou bâtissent elles-mêmes.
// Le lieu décide : un bourg de société commune est bâti en entier ; dans un bourg ordinaire, l'Office prend 60 % des lots au plus ; un hameau se bâtit seul ; une mine ou un chantier loge ses ouvriers.
const lotById = id => ((housingOffice() || {}).lots || []).find(L => L.id === id) || null;
const lotLive = L => L.st === 'town' || L.st === 'homes';
const lotsLive = o => (o.lots || []).filter(lotLive);
const loosePend = (o, c) => agencyProjects(o).filter(p => p.type === 'houseBlock' && !p.jv && p.x === c.x && p.y === c.y).reduce((t, p) => t + (p.lots || 1) * PROG.house.places, 0);
const lotPlaces = (o, c) => (o.lots || []).filter(L => L.town && L.x === c.x && L.y === c.y).length * TOWN.housing; // les lots des bourgs bâtis en société commune sur cette case
const heldHere = (o, c) => loosePend(o, c) + (o.lots || []).filter(L => !L.ren && L.st === 'homes' && L.x === c.x && L.y === c.y).reduce((t, L) => t + (L.n - L.done) * PROG.house.places, 0);
const freeLots = (o, c) => Math.max(0, lotsAt(c) - placesAt(c) - (o ? heldHere(o, c) : 0));
// Ce que l'Office peut encore prendre dans un bourg ordinaire
const officeQuota = (o, c) => Math.max(0, Math.min(freeLots(o, c), (1 - PROG.plan.families) * (lotsAt(c) - (o ? lotPlaces(o, c) : 0)) - (o ? (o.at || {})[idx(c.x, c.y)] || 0 : 0) - (o ? loosePend(o, c) : 0)));
const planLeft = o => o && o.plan && o.plan.status === 'run' ? Math.max(0, o.plan.size - o.plan.started) : 0;
// Les lots que les familles ne peuvent pas prendre : ceux des maisons commandées, et la part de l'Office tant que son programme de l'année a de quoi les bâtir
function officeHeld(c) { const o = housingOffice(); if (!o || !urbanCell(c)) return 0; const L = planLeft(o), m = L > 0 ? Math.floor(Math.max(0, o.cash - agencyLeft(o) - lotsDue(o)) / (houseCost() * 1.3)) * housePlaces() : 0; return heldHere(o, c) + (m > 0 ? Math.min(L, m, officeQuota(o, c)) : 0); }
const officeSpots = () => { const o = housingOffice(); return settled().filter(c => (townsAt(c).length || isCapital(c)) && officeQuota(o, c) >= housePlaces()).sort((a, b) => (b.pop - placesAt(b)) - (a.pop - placesAt(a))); };
// Les prix d'aujourd'hui, au coût réel des chantiers du pays : un bourg, dix maisons
const townPrice = () => typeCost('town') * kindRatio('town'), blockPrice = () => typeCost('houseBlock') * kindRatio('houseBlock');
const lotHaul = c => haulOf('town', c) + PROG.plan.blocks * haulOf('houseBlock', c), lotPrice = (c = null) => townPrice() + PROG.plan.blocks * blockPrice() + (c ? lotHaul(c) : 0);
const lotLeft = L => L.ren ? Math.max(0, L.n - L.begun) * renewBlock(cellAt(L.x, L.y)) : (L.town ? 0 : L.st === 'town' && L.ids.length ? 0 : townPrice()) + (L.n - L.begun) * blockPrice(); // ce qui n'est pas encore commandé dans un bourg de société commune
const lotsDue = o => lotsLive(o).reduce((t, L) => t + lotLeft(L) * (1 - (L.a ? L.e : 0)), 0);
const planMoney = o => lotsDue(o) + (planLeft(o) > 0 ? planLeft(o) * o.plan.unit * (1 - (o.plan.e || 0)) : 0);
// Les entreprises d'ingénierie qui proposent des sociétés communes, et ce que chacune peut encore y mettre
// Ce que valent encore les mensualités d'un crédit, au taux qu'il porte, ou au rendement que demande un acheteur
const leaseWorth = (l, rate = l.r || PROG.plan.rate) => l.left > 0 ? l.week * (1 - Math.pow(1 + rate / 52, -l.left)) / (rate / 52) : 0, annuityLeft = l => leaseWorth(l);
const jvHeld = a => { const o = housingOffice(), w = waterHeld(a) + progHeld(a); if (!o) return w; return w + o.leases.reduce((t, l) => t + (l.by && l.by.k === 'a:' + a.id ? annuityLeft(l) * l.by.s : 0), 0) + (o.lots || []).filter(lotLive).reduce((t, L) => t + (L.fs || (L.fv ? [{ k: L.f, v: L.fv }] : [])).filter(f => f.k === 'a:' + a.id).reduce((s, f) => s + f.v, 0) * (1 - L.done / L.n), 0) + (o.lots || []).filter(L => L.a === a.id && lotLive(L)).reduce((t, L) => t + L.e * (lotLeft(L) + (L.town ? L.townCost * (1 - L.done / L.n) : 0) + L.ids.map(projectById).filter(p => p && p.btp && !['done', 'stopped'].includes(p.status)).reduce((s, p) => s + (p.btpPrice || 0), 0)), 0); };
const jvRoom = a => { const T = tasteOf(a); return T && T.jv && !guestShut(a) ? Math.max(0, T.top - Math.max(jvHeld(a), (a.home || {}).top || 0)) : 0; };
const jvCan = a => Math.min(jvRoom(a), Math.max(0, btpFree(a)) + btpLine(a)); // ce qu'elle peut avancer dès maintenant : sa caisse d'ici et ce que sa maison enverrait
const jvFirmsHome = () => ateliers().filter(a => (tasteOf(a) || {}).jv);
// Le brouillon de l'année : les sans-logis des villes et ceux qui vont arriver, ce que les familles peuvent payer, ce que l'Office a, ce qu'il peut lever, et le vide
function planDraft(o, keep = null) {
  const K = PROG.plan, U = settled().filter(urbanCell), going = agencyProjects(o).filter(p => p.type === 'houseBlock' && !p.jv).reduce((t, p) => t + (p.lots || 1) * PROG.house.places, 0) + lotsLive(o).reduce((t, L) => t + (L.ren ? 0 : (L.n - L.done) * PROG.house.places), 0);
  const here = U.reduce((t, c) => t + dNoRoof(c), 0), pop = U.reduce((t, c) => t + c.pop, 0), last = o.urban, tot = totalPopulation(), come = keep !== null ? keep : last && last.tot && state.day - last.day > 200 ? Math.max(0, (tot - last.tot) * 365 / (state.day - last.day) * pop / Math.max(1, tot)) : 0, need = Math.max(0, Math.round((here + come - going) / 50) * 50);
  const block = blockPrice() / PROG.house.places, bourg = lotPrice() / TOWN.housing, spots = U.reduce((t, c) => t + Math.floor(officeQuota(o, c) / housePlaces()) * housePlaces(), 0);
  const week = Math.max(0, K.pay * (state.houseLeft || 0) - leaseWeek(going * bourg, K.rate, K.years)), can = Math.floor(week / Math.max(1e-6, leaseWeek(bourg / (1 - K.land), K.rate, K.years)) / 50) * 50, size = Math.min(need, can);
  const first = Math.min(size, spots), cost = first * block + (size - first) * bourg, free = Math.max(0, o.cash - (o.trans || 0) - agencyLeft(o) - lotsDue(o)), rent = o.leases.reduce((t, l) => t + (l.left > 0 ? l.week * Math.min(52, l.left) * leaseMine(l) : 0), 0) - (o.bonds || []).reduce((t, b) => t + b.v * b.rate, 0) - (o.loans || []).reduce((t, l) => t + privateMonthlyPayment(l.of, PATRONS.ep.office.rate, PATRONS.ep.office.years * 12) * 12, 0);
  const own = Math.round(free + Math.max(0, rent)), cap = debtCap('office'), levy = Math.round(Math.min(cap, officeLenders(o).reduce((t, b) => t + b.v, 0)));
  const intl = o.lateDue > 0 ? 0 : Math.round(Math.min(cap - levy, intlSavers().reduce((t, b) => t + b.v, 0))), mates = Math.round(jvFirmsHome().filter(a => !guestShut(a)).reduce((t, a) => t + jvCan(a), 0) + finLive().reduce((t, id) => t + finLeft(id) * FINS.sci.share, 0) + patrons().filter(z => !z.atelier && !z.country && !z.admin).sort((x, y) => y.purse - x.purse).slice(0, 3).reduce((t, p) => t + p.purse * 0.5, 0)); // ce qu'on peut lever chez les épargnants des pays voisins, et ce que des associés peuvent mettre
  const P = { here: Math.round(here), come: Math.round(come), need, can, size, first, cost: Math.round(cost), unit: size > 0 ? cost / size : bourg, own, levy, intl, mates, pop: Math.round(pop) }; planRen(o, P); return P;
}
// La rénovation vient après les sans-logis, sans plafond (Charles, 28 décembre 2026) : tout le bois des bourgs, dans la limite de ce que les familles peuvent encore rembourser et de l'argent qu'on peut encore trouver
function planRen(o, P) {
  const K = PROG.plan, R = PROG.renew, H = PROG.house.places, bourg = lotPrice() / TOWN.housing, rb = renewBlock() / H, going = agencyProjects(o).filter(p => p.type === 'houseBlock' && !p.jv).reduce((t, p) => t + (p.lots || 1) * H, 0) + lotsLive(o).reduce((t, L) => t + (L.ren ? 0 : (L.n - L.done) * H), 0), rgo = lotsLive(o).reduce((t, L) => t + (L.ren ? (L.n - L.done) * H : 0), 0) + renewHeld(o).reduce((t, w) => t + w.n, 0);
  const week = R.share * (state.houseLeft || 0) - leaseWeek(going * bourg + P.cost / (1 - K.land) + rgo * rb, K.rate, K.years), can = Math.max(0, week / Math.max(1e-6, leaseWeek(rb, R.rate, R.years))), wood = settled().filter(urbanCell).map(c => Math.floor(renewLeft(o, c) / H + 1e-9) * H).filter(n => n >= R.sci.min).reduce((t, n) => t + n, 0);
  const money = Math.max(0, planCan(P) + Math.max(0, Math.min(o.trans || 0, o.cash) - renewTrans(o)) + (P.solo ? 0 : P.mates || 0) - P.cost), n = Math.floor(Math.min(wood, can, money / Math.max(1e-6, rb)) / H) * H;
  P.wood = Math.round(wood); P.renUnit = rb; P.ren = P.renNo || n < R.sci.min ? 0 : n; P.renCost = Math.round(P.ren * rb); planGap(P);
}
// Le programme de financement : l'argent public et les levées d'abord ; gap, ce que les associés doivent trouver, maisons neuves et rénovation ensemble
const planCan = P => P.own + P.levy + (P.intl || 0), planAll = P => (P.cost || 0) + (P.renCost || 0);
const planGap = P => { P.gap = Math.max(0, Math.round(planAll(P) - (P.state || 0) - planCan(P))); };
function planUse(P) {
  let left = planAll(P); const L = [['own', 'Sa caisse et ses mensualités', P.own], ['state', 'L’État', P.state || 0], ['levy', 'Levée d’ici', P.levy], ['intl', 'Levée des pays', P.intl || 0], ['mates', 'Associés', P.solo ? 0 : P.mates || 0]].map(([k, name, can]) => { const use = Math.min(left, can); left -= use; return { k, name, can, use }; }); return { L, left };
}
// En mars, quand la levée s'annonce, l'Office annonce son programme de réalisation et de versements ; jusque-là, celui de l'année passée continue. Sans signature au bout de deux mois, il fait ce qu'il peut payer seul
function officeYear() {
  if (!worksOpen() || !founded('works')) return; const y = gameDate().getUTCFullYear(), had = housingOffice(), nx = had && (had.next || (had.plan && !had.plan.cal ? had.plan : null)); planTurn(had);
  if (had && ((had.next && had.next.y === y) || (had.plan && had.plan.y === y))) { if (nx && nx.status === 'draft' && state.day - nx.day > PROG.plan.sign * 30.44) planSign('own', true); return; }
  if (totalPopulation() < PROG.minPop) return; // comme les grands programmes
  officeNeedNote(y);
  if (gameDate().getUTCMonth() < PATRONS.ep.callMonth) return;
  if (!had && settled().filter(urbanCell).reduce((t, c) => t + dNoRoof(c), 0) < PROG.plan.min0) return; if (!had && officeWaits(y)) return;  const o = housingOffice(true); o.lots = o.lots || []; o.at = o.at || {};
  const D = planDraft(o); o.urban = { day: state.day, pop: D.pop, tot: totalPopulation() }; o.next = { y, day: state.day, ...D, started: 0, done: 0, got: { levy: 0, jv: 0, state: 0 }, state: 0, status: D.size >= PROG.plan.min0 || D.ren > 0 ? 'draft' : 'none', why: D.need < PROG.plan.min0 ? 'personne ne manque de logement en ville' : D.size < PROG.plan.min0 ? 'les familles ne peuvent pas payer de nouvelles maisons' : '' };
}
// Il ouvre un an après le mars où il pourrait naître : ses chantiers prennent le quai, le pays doit d'abord produire son bois et ses vivres
function officeWaits(y) { if (state.officeFrom === undefined) { state.officeFrom = y + PROG.officeWait; addLog(`Des gens manquent de logement en ville. L’Office du logement ouvrira en mars ${state.officeFrom} : d’ici là, le pays doit produire son bois et ses vivres.`); } return y < state.officeFrom; }
// En janvier, l'état des besoins : combien de gens sans logement en ville, où, et ce que les familles pourraient payer
function officeNeedNote(y) {
  if (gameDate().getUTCMonth() !== PROG.cal.need || (state.officeNeed || {}).y === y) return; const U = settled().filter(urbanCell).map(c => ({ c, n: dNoRoof(c) })).filter(z => z.n >= 1).sort((a, b) => b.n - a.n), all = U.reduce((t, z) => t + z.n, 0); if (all < PROG.plan.min0) return;
  const o = housingOffice(), D = o ? planDraft(o) : null; state.officeNeed = { y, day: state.day, now: Math.round(all), need: D ? D.need : Math.round(all), can: D ? D.can : null, at: U.slice(0, 4).map(z => ({ x: z.c.x, y: z.c.y, n: Math.round(z.n) })) };
  addLog(`État des besoins en logement, janvier ${y} : ${fmtP(Math.round(all))} personnes sans logement en ville, surtout ${atCell(U[0].c)}. L’Office annoncera son programme en mars.`);
}
// Le programme signé en mars commence en août : celui d'avant finit en juillet
function planTurn(o) {
  if (!o || !o.next || o.next.status === 'draft') return; const N = o.next, P = o.plan, from = N.cal ? N.cal.from : N.y * 12 + PROG.cal.from; if (ymOf() < from) return;
  if (P && (P.size > 0 || P.renStarted)) { (o.past = o.past || []).unshift({ y: P.y, need: P.need, size: P.size, started: P.started, done: P.done || 0, jv: Math.round(P.got.jv), ren: P.renStarted || 0, why: P.started < P.size ? P.why || '' : '' }); o.past.length = Math.min(o.past.length, 8); }
  if (N.cal) N.cal.spent0 = o.spent || 0; o.plan = N; delete o.next;
}
const planPaper = o => !o ? null : o.next && o.next.status === 'draft' ? o.next : null; // le programme qui attend une signature
const officeOpens = () => !housingOffice() && state.officeFrom > gameDate().getUTCFullYear() ? state.officeFrom : 0; // l'année de son ouverture, s'il attend
// La taille choisie : tout, ce que l'Office paie seul, la moitié, rien ; l'État peut combler le vide
function planSign(how, alone = false) {
  const o = housingOffice(), P = planPaper(o); if (!P) return 'Le programme de l’année est déjà arrêté.'; const D = planDraft(o, P.come); Object.assign(P, D); const K = PROG.plan, money = planCan(P); P.solo = how === 'own' && !alone; if (P.renNo) P.ren = P.renCost = 0; P.renAsked = P.renStarted = 0; if (P.size < K.min0) { how = how === 'none' ? 'none' : 'all'; P.size = P.cost = P.first = 0; planRen(o, P); if (!(P.ren > 0)) how = 'none'; }
  if (how === 'none') { P.size = P.cost = P.first = 0; planRen(o, P); }
  if (how === 'none' && !(P.ren > 0)) { P.status = 'none'; P.why = 'aucun programme cette année'; P.size = 0; addLog('Office du logement : pas de programme cette année.'); return null; }
  if (how === 'own' || how === 'half') { const s = how === 'half' ? P.size / 2 : Math.min(P.size, money / Math.max(1, P.unit)); P.size = Math.floor(s / 50) * 50; P.cost = Math.round(P.size * P.unit); if (P.size < K.min0) { P.size = P.cost = 0; planRen(o, P); if (!(P.ren > 0)) { P.status = 'none'; P.why = 'l’Office n’a pas de quoi bâtir'; return null; } } }
  planRen(o, P); if (how === 'state') { P.state = planState(P); planGap(P); } // moins de maisons neuves laisse plus de place à la rénovation
  // L'argent public et la levée servent de base : chaque bourg neuf s'ouvre en société commune, et l'associée apporte le reste, un cinquième au moins
  const lots = planLots(P); P.e = P.solo || !(lots > 0) ? 0 : clamp(Math.max(0, P.cost - (P.state || 0) - money) / lots, K.min, K.max); P.jv = Math.round(P.e * lots); P.status = 'run'; P.signed = state.day;
  P.cal = { from: P.y * 12 + PROG.cal.from, n: 12, spent0: o.spent || 0, log: [] }; P.rounds = []; P.asked = 0; P.askedFirst = 0;
  addLog(`Office du logement, programme de ${P.y}${alone ? ' (arrêté sans vous, sur ce qu’il peut payer seul)' : ''} : ${P.size > 0 ? `${fmtP(P.size)} places pour ${fmt(P.cost)}${P.jv > 0 ? `, dont ${fmt(P.jv)} à trouver en sociétés communes` : ''}` : 'pas de maisons neuves'}${P.ren > 0 ? `, et ${fmtP(P.ren)} places en bois à refaire en briques, pour ${fmt(P.renCost)}` : ''}, mois par mois, de ${ymName(P.cal.from)} à ${ymName(P.cal.from + P.cal.n - 1)}. Chaque mois, le tour de table des chantiers de dans trois mois.`); return null;
}
// Le prix des bourgs neufs du programme, et ce que l'État doit mettre pour que les associées n'apportent que leur part minimale
const planLots = P => Math.max(0, P.size - Math.min(P.first, P.size)) * P.unit;
const planState = P => Math.max(0, Math.round(P.gap - planLots(P) * PROG.plan.min));
// Ce que le programme doit avoir commandé à la fin du mois
const planDue = P => P.size * calShare(P.cal);
// Chaque mois, l'État verse sa part au rythme du calendrier ; ce que le Trésor n'a pas pu verser passe au mois suivant
function planPublic(o) {
  const P = o.plan; if (!P || P.status !== 'run' || !(P.state > P.got.state + 1)) return; const v = Math.min(P.state * calShare(P.cal) - P.got.state, Math.max(0, spendableCapital('office'))); if (v < 1) return;
  o.cash += v; txn(o, 'fund', v, '', 0, 'Trésor'); o.in.budget = (o.in.budget || 0) + v; P.got.state += v; state.pendingCapital += v; envSpend('office', v, true, 'Office du logement');
}
// Un programme signé avant le calendrier (26 décembre 2026) : il court de ce mois à février
function planOld(o) { const P = o.plan; if (!P || P.cal || P.status !== 'run') return; const n = Math.max(1, 12 - (ymOf() - PATRONS.ep.callMonth) % 12); P.state = P.got.state; P.solo = false; const lots = planLots(P); P.e = lots > 0 ? clamp((P.gap || 0) / lots, PROG.plan.min, PROG.plan.max) : 0; P.jv = Math.max(P.got.jv, Math.round(P.e * lots)); P.cal = { from: ymOf() - (12 - n), n: 12, spent0: o.spent || 0, log: [] }; }
// À partir de mars, sa levée : des obligations à dix ans, chez ceux qui veulent bien prêter. Il les émet à mesure de ses chantiers, pour ne pas payer d'intérêts sur de l'argent qui dort
function planLevy(o) {
  const P = o.plan; if (!P || P.rounds || P.status !== 'run' || planLeft(o) < housePlaces() && !lotsLive(o).length || gameDate().getUTCMonth() < PATRONS.ep.callMonth || o.lateDue > 0 || quayRoom() < 40) return; const max = Math.min(P.levy, Math.max(0, P.cost - P.own - P.state - (P.jv || 0))) - P.got.levy, all = lotPrice(); const due = (max + P.got.levy) * calShare(P.cal) - P.got.levy; if (due < 1000 || o.cash - agencyLeft(o) - lotsDue(o) > all * 4) return; // une part par mois ; de l'argent d'avance, et elle attend
  const v = officeBond(o, Math.round(Math.min(max, due))); if (!v) return; const first = !P.got.levy; P.got.levy += v; if (epCall() && epCall().themes.some(t => t.k === 'homes')) epCallNote('Office du logement', 'homes', 'crédit', v); if (first) addLog(`L’Office du logement émet des obligations à dix ans, à ${fmt(officeRate(o) * 100)} %, pour son programme : ${fmt(v)} d’abord, ${fmt(Math.round(max + P.got.levy - v))} au plus dans l’année.`);
}
// Où ouvrir un bourg : là où il manque le plus de lots, s'il reste de la terre
function lotCell(o) {
  const T = PROJECTS.town, miss = c => dNoRoof(c) - freeLots(o, c) - heldHere(o, c) - (state.projects.filter(p => p.type === 'town' && !p.jv && p.x === c.x && p.y === c.y && ['planned', 'queued', 'active'].includes(p.status)).length + lotsLive(o).filter(L => !L.ren && !L.town && L.x === c.x && L.y === c.y).length) * TOWN.housing;
  const C = settled().map(c => ({ c, m: miss(c) })).filter(x => x.m >= TOWN.housing / 2).sort((a, b) => urbanCell(b.c) - urbanCell(a.c) || b.m - a.m); return { any: C.length > 0, c: (C.find(x => !siteError(T, x.c, AG) && lotHaul(x.c) <= lotPrice() * PROG.haulMax) || {}).c || null };
}
// La terre du bourg : le district la prend à ses occupants et l'apporte ; il paie l'indemnité de la loi foncière, l'Office complète
function landTake(o, L, c) {
  const d = districtOf(c), v = projectHa({ type: 'town' }) * fxA('compensationPerHa'); L.d = d ? d.id : 0; L.ha = projectHa({ type: 'town' }); if (!(v > 0)) return; const mine = d ? Math.min(v, Math.max(0, d.cash)) : 0;
  if (mine > 0) { d.cash -= mine; districtBook(d, 'works', mine); } if (v - mine > 0) { o.cash -= v - mine; txn(o, 'land', -(v - mine)); agencySpent(o, v - mine); } toHH('profits', v, 'compensation'); L.paid = v; addLog(`Bourg ${affDe(cityName(c))} : ${fmt(Math.round(v))} d’indemnités aux occupants des terres.`);
}
// Un ouvrage de la société commune : son entreprise le bâtit au prix de revient, l'Office paie sa part au fil du chantier. Sans associé, l'ouvrage part en appel d'offres
function lotBuild(o, L, type, n) {
  const T = PROJECTS[type], labor = JSON.parse(JSON.stringify(T.labor || {})); for (const q in labor) { labor[q].monthMen *= n; labor[q].max *= n; }
  const p = newProjectRecord({ type, name: type === 'town' ? T.laterName : `${fmt(n * PROG.house.homes)} maisons${type === 'houseRenew' ? ' à passer en briques' : ''}`, ministry: 'interior', agency: o.id, x: L.x, y: L.y, jv: L.id, materials: Object.fromEntries(Object.entries(T.materials).map(([g, q]) => [g, q * n])), labor, ...(type !== 'town' ? { lots: n } : {}) });
  if (T.stoneSwap) { p.stoneT = (T.materials[BUILDING.stone.infrastructure] || 0) * n; placeStone(p); } const a = L.a ? btpFirm(L.a) : L.xb ? (z => z && homeSpace(z) >= 1 && btpMax(z) >= projectPlan(p).total ? z : null)(btpFirm(L.xb)) : null, drop = () => { state.projects = state.projects.filter(x => x !== p); };
  if (!a) { state.projects.push(p); const e = launchProject(p); if (e) { drop(); return e; } L.ids.push(p.id); return null; }
  const e = jvAward(o, a, L.a ? L.e : 0, p); if (e) return e; L.ids.push(p.id); return null;
}
// Un ouvrage confié à l'associé d'une société commune : au prix de revient, sans marge ; il avance sa part (s), la société paie le reste au fil du chantier. Sans associé, l'ouvrage part en appel d'offres
function jvAward(o, a, s, p) {
  const drop = () => { state.projects = state.projects.filter(x => x !== p); }; if (!a) { state.projects.push(p); const e = launchProject(p); if (e) drop(); return e || null; }
  const R = projectRegion(p), P0 = projectPlan(p), men = btpMenCost(a, p), est = Math.round((P0.total * kindRatio(p.type) + men.cost) / 10) * 10, win = { a, price: est, est, men, need: btpNeed(est, est * (1 - s)), free: 0, kind: 'works', weeks: Math.ceil(P0.minWeeks * BTP.slack + Math.max(BTP.startWeeks, supplyLead([p], a))) };
  homeSend(a, Math.min(btpLine(a), est * s)); state.projects.push(p); p.btpShare = 1 - s; if (!awardTender(p, win, [win], { total: est, base: P0.total }, R)) { drop(); return 'le terrain ne convient plus'; } return null;
}
// « SCI Briques B2 Uzola lot 1 » : la matière, le numéro du bourg dans la ville, la ville, la tranche
const sciName = (o, c) => `SCI Briques B${(o.lots || []).filter(L => !L.ren && L.x === c.x && L.y === c.y && L.st !== 'fail').length + 1} ${cityName(c)} lot 1`;
// Une société à quatre : une entreprise d'ici bâtit et laisse sa marge en parts, un financeur avance l'argent, le district apporte la terre, l'Office met le reste
function sciFour(o, all) {
  const K = PROG.sci, a = nationals().filter(z => homeSpace(z) >= 1 && btpMax(z) >= blockPrice()).sort((x, y) => homeSpace(y) - homeSpace(x))[0]; if (!a) return null;
  const b = patrons().filter(p => !p.atelier && !p.country && !p.admin && p.purse * 0.5 >= all * PROG.plan.min).sort((x, y) => y.purse - x.purse)[0]; if (b) return { a, k: 'p:' + b.id, e: Math.floor(Math.min(K.max, b.purse * 0.5 / all) * 100) / 100 };
  // faute de patron assez riche, une entreprise d'ingénierie met l'argent, et l'entreprise d'ici bâtit
  const g = jvFirmsHome().filter(z => !guestShut(z) && jvCan(z) >= all * PROG.plan.min).sort((x, y) => jvCan(y) - jvCan(x))[0]; return g ? { a, k: 'a:' + g.id, e: Math.floor(Math.min(K.max, Math.max(PROG.plan.min, (o.plan || {}).e || 0), jvCan(g) / all) * 100) / 100 } : null;
}
const finTitle = k => { const p = k.startsWith('p:') && patronById(k.slice(2)); return p && p.immo ? p.immo : holderThe(k); }; // la filiale immobilière d'un groupe d'ici
// Ce que les financeurs d'une société versent à l'ouverture
function lotPaid(o, L) { const sum = L.fs.reduce((t, f) => t + f.v, 0); for (const f of L.fs) { const g = f.k.startsWith('a:') && btpFirm(f.k.slice(2)); if (g) homeSend(g, Math.min(btpLine(g), f.v)); payHolder(f.k, -f.v, false); } o.cash += sum; txn(o, 'mates', sum, '', 0, L.name || ''); o.in.groups = (o.in.groups || 0) + sum; return sum; }
// Une société de rénovation : le bois d'un bourg, la même entreprise du début à la fin
function renewOpen(o, w, c, a, e, all) {
  const P = o.plan, n = Math.min(w.n, Math.floor((renewLeft(o, c) + (renewHeld(o).includes(w) ? w.n : 0)) / PROG.house.places) * PROG.house.places); if (n < PROG.house.places * PROG.plan.per) return 'il ne reste plus assez de maisons en bois';
  const k = (o.lots || []).filter(L => L.ren && L.x === c.x && L.y === c.y).length + 1, fs = w.fs || [], L = { id: state.nextId++, ren: 1, year: P.y, name: `SCI Rénovation ${cityName(c)}${k > 1 ? ` ${k}` : ''}`, x: c.x, y: c.y, a: a ? a.id : null, e: a ? e : 0, ...(fs.length ? { x4: 1, xb: a ? null : w.xb, fs: fs.map(f => ({ k: f.k, v: f.v, s: f.v / all })) } : { xb: a ? null : w.xb || null }), n: n / PROG.house.places, begun: 0, done: 0, ids: [0], st: 'homes', day: state.day };
  (o.lots = o.lots || []).push(L); o.trans = Math.max(0, (o.trans || 0) - (w.tr || 0)); P.renStarted = (P.renStarted || 0) + n; P.got.jv += (a ? e * all : 0) + (fs.length ? lotPaid(o, L) : 0); const xb = L.xb && btpFirm(L.xb);
  addLog(`${L.name} : ${fmt(L.n * PROG.house.homes)} maisons en bois à refaire en briques ${atCell(c)}. ${a ? `${a.name} bâtit et avance ${fmtP(e * 100)} % de l’argent. ` : xb ? `${xb.name} bâtit. ` : ''}${fs.length ? `${affList(fs.map(f => cap1(finTitle(f.k))))} avance${fs.length > 1 ? 'nt' : ''} ${fmt(Math.round(fs.reduce((t, f) => t + f.v, 0)))}. ` : ''}Personne ne part ; les familles paient en ${fmt(PROG.renew.years)} ans.`); return null;
}
function lotOpen(o, c, a, e, four = null) {
  if (four && !four.fs) four.fs = [{ k: four.k, v: four.e * lotPrice(c) }]; // l'ancien montage à quatre : un seul financeur
  const P = o.plan, L = { id: state.nextId++, year: P.y, name: sciName(o, c), x: c.x, y: c.y, a: a ? a.id : null, e: a ? e : 0, ...(four ? { x4: 1, xb: a ? null : four.a ? four.a.id : null, fs: four.fs.map(f => ({ k: f.k, v: f.v, s: f.v / lotPrice(c) })) } : {}), n: PROG.plan.blocks, begun: 0, done: 0, ids: [], st: 'town', day: state.day }; (o.lots = o.lots || []).push(L);
  const err = lotBuild(o, L, 'town', 1); if (err) { o.lots = o.lots.filter(x => x !== L); return err; } landTake(o, L, c); P.started += L.n * PROG.house.places; if (a) P.got.jv += L.e * lotPrice(c);
  if (four) { const sum = lotPaid(o, L); P.got.jv += sum; addLog(`${L.name} : ${affList(L.fs.map(f => finTitle(f.k)))} avance${L.fs.length > 1 ? 'nt' : ''} ${fmt(Math.round(sum))}, ${a ? `${a.name} bâtit et avance ${fmtP(L.e * 100)} % de l’argent` : four.a ? `${four.a.name} bâtit et laisse sa marge en parts` : 'le chantier part en appel d’offres'}, l’Office du logement met le reste.`); return null; }
  addLog(a ? `${L.name} : ${a.name}${L.d ? `, ${districtById(L.d).name}` : ''} et l’Office du logement ouvrent un bourg de ${fmt(L.n * PROG.house.homes)} maisons ${atCell(c)}. ${a.name} avance ${fmtP(L.e * 100)} % de l’argent.` : `L’Office du logement ouvre un bourg de ${fmt(L.n * PROG.house.homes)} maisons ${atCell(c)}, sur son argent.`); return null;
}
function lotsWeek(o) {
  const K = PROG.plan;
  for (const L of lotsLive(o)) {
    if (L.st === 'town') { const p = projectById(L.ids[0]); if (!p || p.status === 'stopped') { L.st = 'fail'; L.why = 'le bourg n’a pas pu être tracé'; for (const f of L.fs || (L.fv > 0 ? [{ k: L.f, v: L.fv }] : [])) { payHolder(f.k, f.v, false); o.cash -= f.v; o.in.groups -= f.v; } L.fs = null; L.fv = 0; if (o.plan && o.plan.y === L.year) o.plan.started = Math.max(0, o.plan.started - L.n * PROG.house.places); continue; } if (p.status !== 'done') continue; const T = townsAt(cellAt(L.x, L.y)).filter(t => !(o.lots || []).some(z => z.town === t.name)); L.town = T.length ? T[T.length - 1].name : 'Bourg'; L.townCost = p.btpPrice || p.spent || 0; L.st = 'homes'; }
    const X = L.ids.slice(1).map(projectById).filter(Boolean); L.begun = L.done + X.filter(p => !['done', 'stopped'].includes(p.status)).reduce((t, p) => t + (p.lots || 1), 0);
    if (L.done >= L.n) { L.st = 'done'; L.end = state.day; addLog(L.ren ? `${L.name} : ses ${fmt(L.n * PROG.house.homes)} maisons sont en briques. Les familles les paient en ${fmt(PROG.renew.years)} ans.` : `${L.town} : ses ${fmt(L.n * PROG.house.homes)} maisons sont livrées. Les familles les paient en ${fmt(K.years)} ans.`); continue; }
    if (X.filter(p => !['done', 'stopped'].includes(p.status)).length >= 3 || L.begun >= L.n) continue; if (L.ren && quayRoom() < 40) { L.wait = 'le quai est trop chargé'; continue; } const bp = L.ren ? renewBlock(cellAt(L.x, L.y)) : blockPrice(), n = Math.min(K.per, L.n - L.begun, L.xb && btpFirm(L.xb) ? Math.max(1, Math.floor(btpMax(btpFirm(L.xb)) / Math.max(1, bp))) : K.per), v = n * bp * (1 - (L.a ? L.e : 0)); if (o.cash - agencyLeft(o) < v) { L.wait = 'l’Office attend ses rentrées'; continue; } L.wait = lotBuild(o, L, L.ren ? 'houseRenew' : 'houseBlock', n) || ''; if (!L.wait) L.begun += n;
  }
}
// ---------- Le tour de table du mois : les chantiers de dans trois mois ----------
// L'ordre (Charles, 27 décembre 2026) : la caisse de l'Office et le Trésor, la levée locale (Épargne populaire comprise), la levée internationale (les épargnants des pays voisins), les financeurs
// (assureurs, fonds de retraite), les entreprises d'ingénierie, puis les groupes riches d'ici, par une filiale immobilière sans personnel. Ce que le tour ne trouve pas passe au mois suivant.
const planIn = (o, t) => [o.plan, o.next].find(P => P && P.rounds && P.status === 'run' && t >= P.cal.from && t < P.cal.from + P.cal.n) || null;
const roundsOpen = o => [o.plan, o.next].flatMap(P => P && P.rounds ? P.rounds.filter(r => !r.done) : []);
// Ce qu'une levée a promis ne rentre qu'à mesure des chantiers : l'argent qui dort coûterait des intérêts
const toDraw = o => o.toDraw || (o.toDraw = { levy: 0, intl: 0 });
const officeAvail = o => o.cash - (o.trans || 0) - agencyLeft(o) - lotsDue(o) + toDraw(o).levy + toDraw(o).intl;
function officeDraw(o) {
  const D = toDraw(o), P = o.plan; const homes = P && P.rounds ? P.rounds.filter(r => !r.done && r.t <= ymOf()).reduce((t, r) => t + r.W.reduce((s, w) => s + (w.home && !w.ok ? w.cost : 0), 0), 0) : 0; const due = lotsDue(o), step = PROG.plan.per * Math.max(blockPrice(), renewBlock()) * 1.15; let need = agencyLeft(o) + homes * 1.05 + Math.max(due / 4, Math.min(due, step * Math.max(1, Math.min(3, lotsLive(o).length)))) - (o.cash - (o.trans || 0)); if (need < 1000 || D.levy + D.intl < 1000) return; // les chantiers ouverts, et un quart de ce qui reste à bâtir, de quoi lancer le prochain chantier au moins
  if (D.levy >= 1000) { const v = officeBond(o, Math.round(Math.min(D.levy, need))); D.levy -= v; need -= v; if (P) P.got.levy += v; if (!v) D.levy = 0; } if (need >= 1000 && D.intl >= 1000) { const v = officeIntl(o, Math.round(Math.min(D.intl, need))); D.intl -= v; if (P) P.got.intl = (P.got.intl || 0) + v; if (!v) D.intl = 0; } // un prêteur à sec : sa promesse tombe, le prochain tour cherchera
}
const roundsHeld = o => roundsOpen(o).reduce((t, r) => t + r.src.own - r.W.reduce((s, w) => s + (w.tr || 0), 0), 0); // la caisse déjà promise aux mois qui viennent
function intlSavers() { // ce que les épargnants de chaque pays voisin peuvent encore prêter à l'Office
  const o = housingOffice(); return levyTakers({ kind: 'intl', rate: POOL.intl.rate }).map(x => { const c = x.w.slice(4), held = o ? officeBondsOf(x.w) : 0; return { k: x.w, v: Math.max(0, (x.base ?? x.max) * 0.5 * landLend(c) - held) }; }).filter(b => b.v >= 1000).sort((a, b) => b.v - a.v);
}
const immoName = p => p.immo || (p.immo = `Immobilière ${p.L.name.split(' ').pop()}`);
// Les associés qui remplissent le vide d'un bourg, dans l'ordre : les financeurs, une entreprise d'ingénierie, un groupe d'ici ; null s'ils n'y suffisent pas
function roundPartners(o, gap, all, busy) {
  const K = PROG.plan, w = { fs: [], a: null, va: 0, xb: null }; let left = Math.min(gap, all * K.max), room = all * K.max; if (gap > all * K.max + 1) return null; const free = (k, v) => v - (busy[k] || 0);
  for (const id of finLive().sort((x, y) => finLeft(y) - finLeft(x))) { const k = 'fi:' + id, v = Math.min(left, free(k, finLeft(id) * FINS.sci.share), all * FINS.sci.max); if (left < 1 || v < all * 0.05) continue; w.fs.push({ k, v }); left -= v; }
  if (left >= 1) { const J = jvFirmsHome().filter(a => !guestShut(a) && free('a:' + a.id, jvCan(a)) >= all * K.min).sort((x, y) => (busy['a:' + x.id] || 0) - (busy['a:' + y.id] || 0) || jvCan(y) - jvCan(x))[0]; if (J) { const v = Math.min(Math.max(left, all * K.min), free('a:' + J.id, jvCan(J))); w.a = J.id; w.va = v; left -= v; } }
  for (const p of left >= 1 ? patrons().filter(z => !z.atelier && !z.country && !z.admin).sort((x, y) => y.purse - x.purse).slice(0, 3) : []) { const k = 'p:' + p.id, v = Math.min(left, free(k, p.purse * 0.5), all * PROG.sci.max); if (left < 1 || v < all * 0.05) continue; w.fs.push({ k, v }); left -= v; }
  if (left >= 1) return null; if (!w.a) { const z = nationals().filter(z => homeSpace(z) >= 1 && btpMax(z) >= blockPrice()).sort((x, y) => homeSpace(y) - homeSpace(x))[0]; w.xb = z ? z.id : null; } return w;
}
function officeRound(o) {
  const t = ymOf() + PROG.cal.lead, P = planIn(o, t); if (!P || P.rounds.some(r => r.t === t)) return; const due = Math.max(0, P.size * calShare(P.cal, t) - P.asked), busy = {}; const book = w => { for (const f of w.fs || []) busy[f.k] = (busy[f.k] || 0) + f.v; if (w.a) busy['a:' + w.a] = (busy['a:' + w.a] || 0) + w.va; }; for (const r of roundsOpen(o)) for (const w of r.W) if (!w.ok) book(w);
  const r = { t, m: ymOf(), day: state.day, W: [], src: { own: 0, state: 0, levy: 0, intl: 0, fin: 0, ei: 0, local: 0 }, cost: 0, miss: 0 }; P.rounds.push(r); let want = due;
  const cash = officeAvail(o) - roundsHeld(o), free = { own: Math.max(0, cash), state: Math.max(0, (P.state || 0) * calShare(P.cal, t) - P.got.state - roundsOpen(o).reduce((s, x) => s + x.src.state, 0)), levy: Math.max(0, officeLenders().reduce((s, b) => s + b.v, 0) - toDraw(o).levy - roundsOpen(o).filter(x => !x.paid).reduce((s, x) => s + x.src.levy, 0)), intl: o.lateDue > 0 ? 0 : Math.max(0, intlSavers().reduce((s, b) => s + b.v, 0) - toDraw(o).intl - roundsOpen(o).filter(x => !x.paid).reduce((s, x) => s + x.src.intl, 0)) };
  { const cap = Math.max(0, debtCap('office') - toDraw(o).levy - toDraw(o).intl - roundsOpen(o).filter(x => !x.paid).reduce((s, x) => s + x.src.levy + x.src.intl, 0)); free.levy = Math.min(free.levy, cap); free.intl = Math.min(free.intl, cap - free.levy); } // la limite d'emprunt de l'année
  if (o.lateDue > 0) free.levy = 0; const take = v => { const got = {}; let left = v; for (const k of ['own', 'state', 'levy', 'intl']) { const q = Math.min(left, free[k]); got[k] = q; left -= q; } return { got, left }; }, pay = got => { for (const k in got) { free[k] -= got[k]; r.src[k] += got[k]; } };
  if (cash < -1) { const { got } = take(-cash); pay(got); r.fill = Math.round(Object.values(got).reduce((s, v) => s + v, 0)); } // ce que les bourgs déjà ouverts demandent encore passe d'abord
  // 1. Les lots libres des bourgs : les maisons de l'Office, sur l'argent public et les levées
  const hp = housePlaces(), hc = houseCost(); while (want >= hp * 0.5 && P.askedFirst + hp <= P.first + 1) { const { got, left } = take(hc); if (left > 1) { r.miss += hc; break; } pay(got); r.W.push({ home: 1, n: hp, cost: hc }); r.cost += hc; want -= hp; P.asked += hp; P.askedFirst += hp; }
  // 2. Les bourgs neufs : la même base, et un associé pour ce qui manque
  const lp = PROG.plan.blocks * PROG.house.places, lc = lotPrice(lotCell(o).c) * 1.02; while (want >= lp * PROG.cal.open && P.asked + lp <= P.size + lp * PROG.cal.open) {
    let { got, left } = take(lc), w = null; if (left > 1) { w = P.solo ? null : roundPartners(o, left, lc, busy); if (!w) { r.miss += lc; break; } const put = w.va + w.fs.reduce((t, f) => t + f.v, 0); if (put > left) { let cut = put - left; for (const k of ['intl', 'levy', 'state', 'own']) { const q = Math.min(cut, got[k]); got[k] -= q; cut -= q; } } }
    pay(got); if (w) { book(w); r.src.ei += w.va; for (const f of w.fs) r.src[f.k.startsWith('fi:') ? 'fin' : 'local'] += f.v; } r.W.push({ n: lp, cost: lc, ...(w || {}) }); r.cost += lc; want -= lp; P.asked += lp;
  }
  // 3. La rénovation, avec ce qui reste une fois mis de côté les maisons neuves des mois qui viennent : autant de sociétés que l'argent en porte
  const hold = Math.min(Math.max(0, P.size - P.asked), P.size * PROG.renew.sci.keep / P.cal.n) * P.unit * (1 - (P.e || 0));
  for (let i = 0; i < 40 && !r.miss && P.ren - (P.renAsked || 0) >= PROG.renew.sci.min; i++) {
    const ask = P.ren - (P.renAsked || 0), site = renewSites(o)[0]; if (!site) break; site.n = Math.min(site.n, ask);
    const cost = site.n / PROG.house.places * renewBlock(site.c) * 1.02, tr = Math.min(cost, Math.max(0, Math.min(o.trans || 0, o.cash) - renewTrans(o))), F = {}; let keep = hold; for (const k of ['own', 'state', 'levy', 'intl']) { const h = Math.min(keep, free[k]); keep -= h; F[k] = free[k] - h; }
    const got = {}; let left = cost - tr; for (const k in F) { got[k] = Math.min(left, F[k]); left -= got[k]; } let w = null; if (left > 1) { w = P.solo ? null : roundPartners(o, left, cost, busy); if (w) { let cut = w.va + w.fs.reduce((t, f) => t + f.v, 0) - left; for (const k of ['intl', 'levy', 'state', 'own']) { const q = Math.min(Math.max(0, cut), got[k]); got[k] -= q; cut -= q; } } }
    if (left > 1 && !w) { r.short = 1; break; } pay(got); r.src.own += tr; if (w) { book(w); r.src.ei += w.va; for (const f of w.fs) r.src[f.k.startsWith('fi:') ? 'fin' : 'local'] += f.v; } else { const z = nationals().filter(z => homeSpace(z) >= 1 && btpMax(z) >= renewBlock(site.c)).sort((x, y) => homeSpace(y) - homeSpace(x))[0]; w = { xb: z ? z.id : null }; }
    r.W.push({ ren: 1, x: site.c.x, y: site.c.y, n: site.n, cost, tr, ...w }); r.cost += cost; P.renAsked = (P.renAsked || 0) + site.n;
  }
  r.late = r.miss > 0; if (r.W.length || r.miss) { const H = Object.entries(r.src).filter(([, v]) => v >= 1), who = [...new Set(r.W.flatMap(w => [...(w.fs || []).map(f => f.k), ...(w.a ? ['a:' + w.a] : [])]))].map(holderThe); addLog(`Office du logement, tour de table des chantiers ${/^[aeiouéâ]/i.test(ymName(t)) ? 'd’' : 'de '}${ymName(t)} : ${r.W.length ? `${fmtP(r.W.reduce((s, w) => s + w.n, 0))} places, ${fmt(Math.round(r.cost))} trouvés${who.length ? `, avec ${affList(who)}` : ''}` : 'rien de financé'}${r.miss ? ` ; ${fmt(Math.round(r.miss))} manquent et passent au mois suivant` : ''}.`); }
}
// Le mois venu : les levées rentrent, puis les chantiers partent. Un chantier que le mois n'a pas pu ouvrir revient au prochain tour
function officeIntl(o, v) {
  v = Math.min(v, debtCap('office'));
  const h = []; let left = v; for (const b of intlSavers()) { if (left < 1) break; const q = Math.min(left, b.v); h.push({ k: b.k, q }); left -= q; } const got = v - left; if (got < 1000) return 0; for (const x of h) { payHolder(x.k, -x.q, false); rivalChill(x.k.slice(4), x.q); }
  o.cash += got; txn(o, 'loan', got, '', 0, 'levée des pays'); o.in.intl = (o.in.intl || 0) + got; (o.bonds = o.bonds || []).push({ id: state.nextId++, v: got, rate: officeRate(o) + PROG.cal.intl, day: state.day, end: state.day + PROG.bond.years * 365, late: 0, intl: true, h: h.map(x => ({ k: x.k, s: x.q / got })) }); return got;
}
function roundsRun(o) {
  const P = o.plan, now = ymOf(); P.why = ''; if (quayRoom() < 40) { P.why = 'le quai est trop chargé'; return; }
  for (const r of P.rounds) if (!r.done && r.t <= now && !r.paid) { r.paid = true; toDraw(o).levy += r.src.levy; toDraw(o).intl += r.src.intl; } officeDraw(o);
  for (const r of P.rounds) {
    if (r.done || r.t > now) continue;
    for (const w of r.W) {
      if (w.ok) continue; if (w.home) { if (officeAvail(o) < w.cost || o.cash - (o.trans || 0) - agencyLeft(o) < w.cost) { P.why = 'l’Office attend ses rentrées'; continue; } const c = officeSpots().find(c => c.pop > placesAt(c) + loosePend(o, c)); if (!c) { P.why = 'plus de lots libres'; continue; } if (!officeStart(o, c)) { w.ok = true; P.started += w.n; } continue; }
      const S = w.ren ? { c: cellAt(w.x, w.y) } : lotCell(o); if (!S.c) { P.why = S.any ? 'plus de terre libre, ou trop de route, là où les gens manquent de maisons' : 'les bourgs ont encore des lots libres'; continue; }
      const all = w.ren ? w.cost : lotPrice(S.c), fs = w.fs || [], ef = fs.reduce((t, f) => t + f.v, 0) / all, e = w.a ? Math.min(PROG.plan.max, w.va / all) : 0; if (officeAvail(o) + (w.tr || 0) < Math.max(0, 1 - e - ef) * all * 0.9) { P.why = 'l’Office attend ses rentrées pour mettre sa part'; continue; }
      const a = w.a ? btpFirm(w.a) : null, ok = (!w.a || a && !guestShut(a) && jvCan(a) >= w.va * 0.9) && fs.every(f => f.k.startsWith('fi:') ? finLeft(f.k.slice(3)) >= f.v * 0.98 : (patronById(f.k.slice(2)) || { purse: 0 }).purse >= f.v); for (const f of fs) if (ok && f.k.startsWith('p:')) immoName(patronById(f.k.slice(2)));
      const err = !ok ? 'un associé n’a plus l’argent' : w.ren ? renewOpen(o, w, S.c, a, e, all) : lotOpen(o, S.c, a, e, fs.length ? { a: w.xb ? btpFirm(w.xb) : null, fs } : null);
      if (err) P.why = err; else w.ok = true;
    }
    if (r.W.every(w => w.ok)) r.done = true; else if (now > r.t + 1) { const back = r.W.filter(w => !w.ok); P.asked -= back.reduce((t, w) => t + (w.ren ? 0 : w.n), 0); P.renAsked = (P.renAsked || 0) - back.reduce((t, w) => t + (w.ren ? w.n : 0), 0); r.back = back.reduce((t, w) => t + w.n, 0); r.done = true; } // deux mois sans pouvoir partir : ses places reviennent au tour suivant
  }
}
function officeWeek(o) {
  o.lots = o.lots || []; planOld(o); planTurn(o); officeRound(o); planPublic(o); planLevy(o); calWeek(o); lotsWeek(o); renewWeek(o); // les maisons à refaire viennent après le programme de l'année
  if (o.plan && o.plan.rounds) { roundsRun(o); return; }
  if (!o.plan) return; const P = o.plan, K = PROG.plan; let left = planLeft(o); if (left < housePlaces()) return; P.why = ''; if (quayRoom() < 40) { P.why = 'le quai est trop chargé'; return; }
  const cost = houseCost(), free = () => o.cash - (o.trans || 0) - agencyLeft(o) - lotsDue(o); let going = agencyProjects(o).filter(p => p.type === 'houseBlock' && !p.jv).length;
  // 1. Les lots libres des bourgs ordinaires, dans la part de l'Office
  for (let i = 0; i < PATRONS.ep.office.perWeek && going < PATRONS.ep.office.houses && left >= housePlaces() && P.started < planDue(P); i++) { if (free() < cost * 1.3) { P.why = 'l’Office attend ses rentrées'; break; } const c = officeSpots().find(c => c.pop > placesAt(c) + loosePend(o, c)); if (!c || officeStart(o, c)) break; P.started += housePlaces(); left -= housePlaces(); going++; }
  if (left < TOWN.housing / 2) return; if (P.started >= planDue(P)) { P.why = P.why || ''; return; } /* le mois est tenu : la suite attend son tour */ const S = lotCell(o); if (!S.c) { P.why = S.any ? 'plus de terre libre, ou trop de route, là où les gens manquent de maisons' : P.why || 'les bourgs ont encore des lots libres'; return; }
  // 2. Un bourg neuf s'ouvre en société commune toute l'année : l'argent public et la levée paient la base, l'associée le reste ; seul, faute d'associée
  const all = lotPrice(S.c), live = id => lotsLive(o).filter(L => L.a === id).length;
  // Un bourg sur deux, au plus, naît en société à quatre, bâti par une entreprise d'ici ; l'autre avec une entreprise d'ingénierie qui avance l'argent
  if (!P.solo && live(null) < K.live && !(o.lots.length && o.lots[o.lots.length - 1].x4)) { const F = sciFour(o, all); if (F && free() >= (1 - F.e) * all * 1.1 && !lotOpen(o, S.c, null, F.e, F)) return; }
  const A = P.solo ? [] : jvFirmsHome().filter(a => !guestShut(a)), a = A.filter(a => live(a.id) < K.live && jvCan(a) >= all * K.min).sort((x, y) => live(x.id) - live(y.id) || jvCan(y) - jvCan(x))[0];
  if (a) {
    const top = Math.min(K.max, jvCan(a) / all); let e = Math.min(P.e || K.min, top); if (free() < (1 - e) * all) e = Math.min(top, Math.ceil((1 - Math.max(0, free()) / all) * 100) / 100); if (free() < (1 - e) * all) { P.why = 'l’Office attend ses rentrées pour mettre sa part'; return; } const err = lotOpen(o, S.c, a, Math.floor(e * 100 + 1e-6) / 100); if (err) P.why = err;
  } else if (live(null) < K.live && free() >= all * 1.3) { const err = lotOpen(o, S.c, null, 0); if (err) P.why = err; }
  else P.why = P.why || (live(null) >= K.live ? 'ses bourgs en chantier passent d’abord' : 'l’Office attend ses rentrées');
}

// L'office bâtit où l'on veut (24 décembre 2026) : sur sa caisse, et le Trésor peut la garnir ; ses maisons se rendent chaque mois, l'argent resservira
function officeFund(v) {
  if (!(v > 0)) return 'Une somme, d’abord.'; if (!housingOffice()) return officeOpens() ? `L’Office ouvre en mars ${officeOpens()}.` : 'L’Office n’est pas encore ouvert.'; if (v > envRoom('office', true)) return NO_CAPITAL;
  const o = housingOffice(true); o.cash += v; txn(o, 'fund', v, '', 0, 'Trésor'); o.in.budget = (o.in.budget || 0) + v; state.pendingCapital += v; envSpend('office', v, true, 'Office du logement'); addLog(`Le Trésor verse ${fmt(v)} à l’office du logement.`); return null;
}
function officeBuild(x, y) {
  const o = housingOffice(), c = cellAt(x, y); if (!o) return 'L’office n’existe pas encore : garnissez d’abord sa caisse.'; if (!officeSpots().includes(c)) return 'Plus assez de lots sur cette case.';
  if (o.cash < houseCost()) return 'Sa caisse ne suffit pas.'; const e = officeStart(o, c); if (!e && o.plan && o.plan.status === 'run') o.plan.started += housePlaces(); return e;
}

// ---------- Un ouvrage d'agence achevé ----------
function agencyDone(p) {
  const e = (PROJECTS[p.type] || {}).effect || {}, c = cellAt(p.x, p.y);
  if (e.main) { (c.mains = c.mains || {})[e.main] = true; c.mainsDay = c.mainsDay ?? state.day; for (const n of [c, ...neighbors4(c)]) if (isLandCell(n)) n[e.main] = true; }
  if (e.waterway) waterwayDone(p);
  if (e.houses) housesDone(p);
  if (e.renew) renewDone(p);
  if (e.plantation) (state.plantations = state.plantations || []).push({ x: c.x, y: c.y, ha: PROG.plant.ha, day: state.day, ready: state.day + PROG.plant.years * 365 });
}
const plantedHa = c => (state.plantations || []).reduce((t, p) => t + (p.x === c.x && p.y === c.y && !p.grown ? p.ha : 0), 0);
function plantationsWeek() { for (const p of state.plantations || []) if (!p.grown && state.day >= p.ready) { p.grown = true; const c = cellAt(p.x, p.y); c.forestHa0 = forestHa0(c) + p.ha; c.forestHa = forestHa(c) + p.ha; c.forest = true; addLog(`La plantation de ${cityName(c)} a grandi : ${fmt(p.ha)} hectares de forêt, à couper par la Régie des forêts ou par une société.`); } }

// ---------- Les pièces ----------
const progCheap = k => progOnce('chk:' + k, () => { try { return PROGRAMMES[k].check(); } catch (e) { console.warn('Programme', k, e); return null; } });
// Aucune limite au nombre d'agences ; mais on n'en propose pas une de plus tant qu'une autre attend sa signature ou beaucoup d'argent
const agencyWaits = () => agencies().reduce((t, a) => t + a.due + Object.values(a.toLevy || {}).reduce((s, v) => s + v, 0), 0);
const progBusy = () => agencies().some(a => a.status === 'montage' && a.rounds[a.round].items.length && state.day - (a.asked || a.born) < 120) || agencyWaits() > gdpYear() * PROG.waitShare;
// Les bras qu'un chantier peut prendre : les chômeurs, et ceux qui vivent de leur champ faute de poste (décision de l'auteur, 25 décembre 2026 : le chômage à zéro est virtuel)
const freeHands = () => state.hh && state.hh.actives ? (state.hh.unemployed + (state.hh.independents || 0)) / state.hh.actives : 0;
// Pourquoi un programme utile n'est pas proposé aujourd'hui : trop petit pays, pas de bras, pas d'argent ('' : rien ne l'empêche)
function progBlock(k, D) {
  if (D.cost < progBar()) return PROG.small.includes(k) && D.cost > 300 ? '' : 'petit';
  if (totalPopulation() < PROG.minPop) return 'habitants';
  if (!['moderniser', 'refugies', 'ranchs'].includes(k) && freeHands() < PROG.freeHands) return 'bras';
  if (!mountOptions({ rounds: D.R, round: 0, series: D.series }).some(o => o.on)) return 'argent';
  return '';
}
const progBest = k => { const K = PROGRAMMES[k]; return progDraft(k, K.advice ? K.advice() : Object.keys(K.means)[0]); };
const progList = () => Object.keys(PROGRAMMES).filter(progPending).map(k => ({ k, c: progCheap(k) })).filter(x => x.c && !((state.progNo || {})[x.k] !== undefined && x.c.v < state.progNo[x.k] + PROG.again));
Object.assign(AFFAIRS, {
  officePlan: {
    subject: 'interior', ministry: 'interior', with: 'finance', sort: () => 'budget',
    check() { const o = housingOffice(), P = planPaper(o); return P ? [{ key: 'officePlan:' + P.y, prio: 72, v: P.size, d: { y: String(P.y), o: `${P.size >= PROG.plan.min0 ? `il manque ${fmtP(P.need)} places en ville pour cette année. L’Office propose d’en bâtir ${fmtP(P.size)}, pour ${fmt(P.cost)}, d’août à juillet.` : 'personne ne manque de logement en ville cette année.'}${P.ren > 0 ? ` Et ${fmtP(P.ren)} places en bois peuvent passer à la brique, pour ${fmt(P.renCost)}.` : P.wood >= PROG.renew.sci.min ? ` ${fmtP(P.wood)} places en bois attendent la brique : l’argent va d’abord aux sans-logis.` : ''}` } }] : []; },
    title: a => `L’Office du logement annonce son programme, d’août ${a.d.y} à juillet ${Number(a.d.y) + 1}`,
    open: ['{o}'],
    cause(a) { const o = housingOffice(), P = planPaper(o); if (!P) return ''; const J = jvFirmsHome().filter(x => !guestShut(x)), room = J.reduce((t, x) => t + jvRoom(x), 0), small = P.size - P.first < TOWN.housing / 2; return `${P.size < P.need ? `Les familles ne peuvent pas payer plus de ${fmtP(P.can)} places de plus cette année. ` : ''}${P.gap > 0 ? `Les associés doivent mettre ${fmt(P.gap)}. ${small && !(P.ren > 0) ? 'Ces maisons vont sur les lots libres des bourgs : c’est trop peu pour ouvrir un bourg en société commune.' : J.length ? `${affList(J.map(x => x.name))} ${J.length > 1 ? 'proposent' : 'propose'} des sociétés communes : ${J.length > 1 ? 'elles avancent' : 'elle avance'} l’argent, jusqu’à ${fmt(Math.round(room))}, et bâti${J.length > 1 ? 'ssent' : 't'} le bourg avec ses maisons.` : 'Aucune entreprise étrangère ne propose encore de société commune.'}` : `Sa caisse et les levées suffisent.${!small && J.length ? ` ${affList(J.map(x => x.name))} ${J.length > 1 ? 'mettront' : 'mettra'} quand même un cinquième de chaque bourg neuf.` : ''}`}`; },
    after: () => [['Sans signature', `au bout de ${fmt(PROG.plan.sign)} mois, l’Office bâtit ce qu’il peut payer seul`]],
    head: 'Maisons neuves, et rénovation', sum() { const o = housingOffice(), P = planPaper(o); return P ? { title: 'Le financement', rows: (U => [...(P.size >= PROG.plan.min0 ? [['Maisons neuves', fmt(P.cost)]] : []), ...(P.ren > 0 ? [['Rénovation', fmt(P.renCost)]] : []), ...U.L.filter(x => x.can >= 1).map(x => [x.k === 'own' ? 'Sa caisse' : x.name, `${fmt(Math.round(x.use))} sur ${fmt(Math.round(x.can))}`]), ...(U.left >= 1 ? [['Reste à trouver', fmt(Math.round(U.left))]] : [])])(planUse(P)) } : null; },
    options() { const o = housingOffice(), P = planPaper(o); if (!P) return []; const mo = 12, pace = v => `, environ ${fmtP(Math.round(v / mo / 10) * 10)} par mois`, st = planState(P), pl = v => `${fmtP(Math.floor(v / 50) * 50)} places${pace(v)}`, alone = Math.min(P.size, planCan(P) / Math.max(1, P.unit)), J = P.size - P.first >= TOWN.housing / 2 && jvFirmsHome().some(x => !guestShut(x)), full = P.gap <= 0 || J;
      const N = P.size >= PROG.plan.min0, R = P.wood >= PROG.renew.sci.min && (N || P.ren > 0) ? [{ id: 'ren', x: 'rn', on: true, label: P.ren > 0 ? `Rénover ${fmtP(P.ren)} places en bois` : 'Rénover avec ce qui restera', when: 'Après les maisons neuves, d’août à juillet', text: `En sociétés communes de ${fmtP(PROG.renew.sci.min)} à ${fmtP(PROG.renew.sci.max)} places, avec les mêmes financeurs que les bourgs neufs. ${P.ren > 0 ? 'C’est ce que l’argent levable et les familles permettent aujourd’hui' : 'Tout le programme prend déjà l’argent levable'} ; moins de maisons neuves lui laisse plus de place. Personne ne part ; une famille paie environ ${fmt(Math.round(leaseWeek(P.renUnit * PROG.house.places / PROG.house.homes, PROG.renew.rate, PROG.renew.years) * WEEKS_PER_MONTH))} par mois pendant ${fmt(PROG.renew.years)} ans. Il reste ${fmtP(P.wood)} places en bois à refaire ainsi.`, run: () => N ? null : planSign('all') }, { id: 'norn', x: 'rn', label: 'Pas de rénovation cette année', when: 'Tout de suite', text: 'Les bourgs où il reste peu de bois continuent par petits paquets.', run: () => { const X = housingOffice(), z = [X.next, X.plan].find(q => q && q.y === P.y); if (!z) return null; z.renNo = true; z.ren = z.renCost = 0; if (z.state > 0) { z.state = 0; planGap(z); z.state = planState(z); } planGap(z); if (!N || !(z.size > 0)) { z.status = 'none'; z.size = 0; z.why = 'aucun programme cette année'; } addLog('Office du logement : pas de rénovation cette année.'); return null; } }] : [];
      if (!N) return R; return [{ id: 'all', x: 'pl', on: full, label: 'Tout le programme', when: 'Mois par mois, d’août à juillet', text: `${pl(P.size)}.${P.gap > 0 ? J ? ` Chaque bourg neuf s’ouvre en société commune, à ${fmtP(PROG.plan.rate * 100)} % par an, sans marge sur la construction.` : ' Rien ne remplit le vide aujourd’hui ; ce qui n’est pas payé est reporté à l’an prochain.' : ''}`, run: () => planSign('all') },
        P.gap > 0 && alone >= PROG.plan.min0 && { id: 'own', x: 'pl', on: !full, label: 'Ce que l’Office paie seul', when: 'Mois par mois, d’août à juillet', text: `${pl(alone)}, sans associé.`, run: () => planSign('own') },
        st > 0 && { id: 'state', x: 'pl', label: 'Tout, avec l’argent de l’État', when: 'Un versement par mois, d’août à juillet', text: `${pl(P.size)}. Le Trésor verse ${fmt(st)} en tout, environ ${fmt(Math.round(st / mo))} par mois. Les entreprises associées n’apportent plus qu’un cinquième. L’argent revient à l’Office, qui bâtira d’autres maisons.`, run: () => planSign('state') },
        { id: 'half', x: 'pl', label: 'La moitié', when: 'Mois par mois, d’août à juillet', text: `${pl(P.size / 2)}.`, run: () => planSign('half') }, { id: 'none', x: 'pl', label: 'Rien cette année', when: 'Tout de suite', text: 'Les familles bâtissent elles-mêmes, là où il reste des lots.', run: () => planSign('none') }, ...R].filter(Boolean); },
  },
  officeSwap: {
    subject: 'interior', ministry: 'interior', with: 'finance', sort: () => 'budget',
    check() { const o = housingOffice(); if (!o || o.swapY === gameDate().getUTCFullYear() || o.lateDue > 0 || !(officeCover(o) >= 1)) return []; const L = swapable(o), s = L.length ? swapSave(o) : 0; return s >= 200 ? [{ key: 'officeSwap:' + gameDate().getUTCFullYear(), prio: 44, v: Math.round(s), d: { v: fmt(Math.round(L.reduce((t, b) => t + b.v, 0))), s: fmt(Math.round(s)), r: fmt(officeRate(o, true) * 100) } }] : []; },
    title: () => 'L’Office du logement veut refaire ses obligations',
    open: ['l’Office a {v} d’obligations de plus de trois ans. Avec ses mensualités, il peut les refaire à {r} %, et payer {s} de moins par an.'],
    cause: () => `Il emprunte à ${fmt(PROG.bond.rate * 100)} % et une prime quand il débute. Une fois ses maisons payées chaque mois, on lui prête à ${fmt(PROG.bond.swap * 100)} % et une prime.`,
    after: () => [['L’an prochain', 'l’Office pourra refaire la demande']],
    options() { const o = housingOffice(); if (!o) return []; return [
      { id: 'yes', x: 'o', on: true, label: 'Refaire les obligations', when: 'Tout de suite', text: `Même somme, mêmes prêteurs, dix ans de plus. L’Office paie ${fmt(Math.round(swapSave(o)))} de moins par an ; les prêteurs reçoivent d’autant moins.`, run: () => officeSwap() },
      { id: 'no', x: 'o', label: 'Garder les anciennes', when: 'La question revient dans un an', text: 'L’Office rend le capital à la date prévue, et paie le taux de départ jusque-là.', run: () => { o.swapY = gameDate().getUTCFullYear(); return null; } }]; },
  },
  supply: { // l'Office ou un programme a besoin d'un bien que le pays produit : un pacte avec un fournisseur, ou l'achat d'une société
    subject: 'works', ministry: 'works', with: 'economy', sort: () => 'pros',
    wants: () => progOnce('supply', () => { const L = [], seen = new Set(); for (const w of pactWants(agencies().filter(a => a.kind === 'office' ? planLeft(a) > 0 || lotsLive(a).length : a.status === 'works').map(a => 'ag:' + a.id))) { const a = agencyById(Number(w.b.slice(3))); if (seen.has(w.b) || (a.noPact || {})[w.g] > state.day) continue; seen.add(w.b); L.push({ ...w, a }); } return L; }),
    of(a) { const [, id, g] = a.key.split(':'); return this.wants().find(w => w.a.id === Number(id) && w.g === g) || null; },
    check() { return this.wants().map(w => ({ key: `supply:${w.a.id}:${w.g}`, prio: 58, v: Math.round(w.need / w.made * 100), d: { n: w.a.kind === 'office' ? 'l’Office du logement' : `ce programme`, g: GOODS[w.g].name.toLowerCase(), q: affQ(w.g, w.need), p: fmtP(Math.min(999, w.need / w.made * 100)) } })); },
    title: a => `Assez ${ofGood(a.key.split(':')[2])} pour ses chantiers`,
    by(a) { const x = agencyById(Number(a.key.split(':')[1])); return x ? x.name : 'Programme'; },
    open: ['les chantiers de {n} demandent {q} par mois, soit {p} % de ce que le pays en produit.'],
    cause: () => `Un pacte lui réserve la moitié de la production d’un fournisseur, au prix du marché, pendant ${fmt(PROG.pact.years)} ans. Le fournisseur y gagne un client sûr.`,
    after: () => [['Sans pacte', 'chaque chantier achète comme tout le monde, au prix du jour']],
    sum(a) { const w = this.of(a); if (!w) return null; const q = v => affN(w.g, v), one = w.S[0].q * PROG.pact.share, miss = w.need - w.have - one; return { title: `${GOODS[w.g].name}, par mois`, rows: [['Ses chantiers en demandent', q(w.need)], ['Le pays en produit', q(w.made)], ...(w.have > 0.5 ? [['Déjà réservé', q(w.have)]] : []), ['Le premier pacte en réserverait', q(one)], miss > 0.5 ? ['Il manquera encore', q(miss)] : ['Ensuite', 'il ne manque plus rien']] }; },
    // Ce qui augmente la production : un niveau de plus chez un fournisseur public, ou un site neuf de l'État
    more(w) {
      const E = fxS('entDoctrine') === 'mixte' || !fxS('publicLevels', true) ? [] : state.facilities.filter(f => !f.firm && !f.ruin && siteGoods(f).includes(w.g) && !state.projects.some(p => p.type === 'expand' && p.facilityId === f.id && ['active', 'queued', 'planned'].includes(p.status))).map(f => ({ f, g: nextGrowth(f) })).filter(z => z.g.kind).sort((x, y) => siteOut(y.f, w.g) - siteOut(x.f, w.g)).slice(0, 1), t = produceFacility(w.g), one = t ? siteOutM(t) : 0, miss = w.need - w.have - w.S[0].q * PROG.pact.share;
      return [...E.map(({ f, g }) => ({ id: 'e:' + f.id, x: 'more', on: false, label: `Agrandir ${facilityName(f)}`, when: 'En chantier, à son tour dans la file', cost: Math.round(buildCost(specCost(g.spec))), text: 'Un site de l’État. Il lui faudra aussi des ouvriers.', run: () => createExpansion(f) })),
        t && one > 0 && miss > one * 0.2 && affBuild(facilityTemplate(t), 1, { x: 'more', on: false, text: `Environ ${affQ(w.g, one)} de plus par mois à l’ouverture, ${fmtP(Math.min(999, one / miss * 100))} % de ce qui manquera encore.` })].filter(Boolean);
    },
    options(a) { const w = this.of(a); if (!w) return []; const buys = w.a.kind === 'office' ? officeBuys().filter(r => r.g === w.g).slice(0, 2) : [], per = q => `${affQ(w.g, q)} par mois`;
      return [...w.S.slice(0, 3).map((s, i) => ({ id: 'p:' + s.k, x: 's', on: i === 0, label: `Un pacte avec ${pactName(s.k)}`, when: `Dès maintenant, pour ${fmt(PROG.pact.years)} ans`, text: `${per(s.q * PROG.pact.share)} réservés, la moitié de ce qu’elle produit.${pactFirm(s.k) ? '' : ' C’est une entreprise publique.'} Ses contrats en cours vont à leur terme.`, run: () => { const e = pactSign(w.b, w.g, s.k); if (!e) (w.a.noPact = w.a.noPact || {})[w.g] = state.day + 120; return e; } })),
        ...w.S.slice(0, 3).map(s => ({ s, x: pactFirm(s.k) })).filter(z => z.x).slice(0, 2).map(({ s, x }) => { const v = newSharePrice(x, PROG.pact.stake), st = w.a.kind !== 'office', P = growPlan(x), no = pactStakeNo(w.b, x); return { id: 's:' + s.k, x: 's', on: false, label: `Un pacte, et ${fmtP(PROG.pact.stake * 100)} % ${/^[aeiouéèh]/i.test(x.name) ? 'd’' : 'de '}${x.name}`, when: st ? 'Dès maintenant, jusqu’à la fin du programme' : 'Dès maintenant, tant qu’il garde ses parts', cost: st ? v : 0, why: no, text: `${per(s.q * PROG.pact.share)} réservés.${v < 10 ? '' : ` ${fmt(v)} de parts nouvelles, payés par ${st ? 'le Trésor ; les parts sont à l’État, et lui restent après le programme' : 'l’Office, sur sa caisse'}. L’argent entre dans la caisse de la société${P && P.f ? `, qui s’en sert pour ${P.name}` : ''}.`}`, run: () => { const e = pactSignStake(w.b, w.g, s.k); if (!e) (w.a.noPact = w.a.noPact || {})[w.g] = state.day + 120; return e; } }; }),
        ...buys.map(r => ({ id: 'b:' + r.x.id, x: 's', on: false, label: `Acheter ${r.x.name}`, when: 'Tout de suite', why: officeFree() < r.v ? `L’Office n’a que ${fmt(Math.round(officeFree()))} de libre.` : '', text: `${fmt(r.v)}, payés par l’Office à ses propriétaires${(r.x.loan || 0) >= 1 ? `, et ${fmt(Math.round(r.x.loan))} de dettes à reprendre` : ''}. Toute sa production, ${per(r.q)}, va d’abord à ses chantiers, et ses bénéfices lui reviennent.`, run: () => officeBuy(r.x.id) })),
        { id: 'no', x: 's', on: false, label: 'Aucun engagement', when: 'La question revient dans un an', text: 'Chaque chantier achète à la bourse, comme les autres.', run: () => { (w.a.noPact = w.a.noPact || {})[w.g] = state.day + 365; return null; } }, ...this.more(w)]; },
  },
  prog: {
    subject: 'cabinet', ministry: a => PROGRAMMES[a.key.slice(5)].ministry, sort: () => 'pros',
    check: () => progBusy() ? [] : progOnce('list', progList).filter(x => progPending(x.k)).map(x => { const D = progBest(x.k); return D && D.R.length && !progBlock(x.k, D) ? { key: 'prog:' + x.k, prio: 50 + x.c.v * 30, v: Math.round(x.c.v * 100), d: { c: fmt(Math.round(D.cost)), p: fmt(D.cost / Math.max(1, gdpYear()) * 100) } } : null; }).filter(Boolean),
    title: a => { const k = a.key.slice(5), c = progCheap(k); return progName(k, c && c.g); },
    open: ['nous avons un problème, et de quoi le régler. Cela coûterait {c}, soit {p} % de ce que le pays produit en un an.', 'voici ce que nous proposons. Il faut {c}, {p} % de ce que le pays produit en un an.'],
    cause: a => { const c = progCheap(a.key.slice(5)), D = progDraft(a.key.slice(5), Object.keys(PROGRAMMES[a.key.slice(5)].means)[0]); return `${(c || {}).why || ''}${D && D.neck ? ` Un ouvrage ferait goulot. ${D.neck.why} L’agence le bâtit d’abord, puis le remet au ministère des ${D.neck.to}.` : ''}${D && D.cost < progBar() ? ' À cette taille, un simple chantier du ministère suffit : aucune agence.' : ''}`; },
    after: a => { const K = PROGRAMMES[a.key.slice(5)], D = progDraft(a.key.slice(5), Object.keys(K.means)[0]); return [['Aujourd’hui', `${K.goal.label.toLowerCase()} : ${goalText(K, K.goal.get(D ? D.a : {}))}`], ['Notre objectif', goalText(K, goalTarget(K, { ...(D ? D.a : {}), start: K.goal.get(D ? D.a : {}) }))]]; }, afterTitle: 'L’objectif',
    head: 'Les moyens', sum(a) { const k = a.key.slice(5), K = PROGRAMMES[k], D = progDraft(k, K.advice ? K.advice() : Object.keys(K.means)[0]); if (!D) return null; const L = D.R.flatMap(R => R.items); if (D.series) return seriesSum(D); return { title: 'Ce qu’on bâtira', rows: [...itemsRows(L, 5), ...D.R.filter(R => !R.items.length).map(R => [R.name, 'selon ce qu’on trouve']), ['En tout', fmt(Math.round(D.cost))]].slice(0, 7) }; },
    options(a) { const k = a.key.slice(5), K = PROGRAMMES[k], best = K.advice ? K.advice() : Object.keys(K.means)[0]; return [...Object.entries(K.means).map(([m, label]) => { const D = progDraft(k, m), ok = D && D.R.some(R => R.items.length || R.late) && D.cost > 100 && !(m === 'two' && (progDraft(k, 'sites') || {}).cost === D.cost), big = D && D.cost >= progBar(); return ok ? { id: 'm:' + m, x: 'm', label, when: big ? 'L’agence se prépare, le financement se signe ensuite' : 'En chantier, dans la file des Travaux publics', on: m === best, text: `${D.R.map(R => R.items.length ? `${R.name} : ${itemsText(R.items)}` : R.name).join('. ')}. ${fmt(Math.round(D.cost))} en tout.`, run: () => big ? progBirth(k, m) : progSmall(k, m) } : null; }), { id: 'no', x: 'm', label: 'Non, pas ce programme', when: 'Il revient si le problème s’aggrave nettement', on: false, text: 'Le ministère continue avec son budget ordinaire.', run: () => { (state.progNo = state.progNo || {})[k] = (progCheap(k) || { v: 0 }).v; return null; } }]; },
  },
  progm: {
    subject: 'treasury', ministry: 'finance', sort: () => 'budget',
    check: () => agencies().filter(a => a.status === 'montage' && a.rounds[a.round].items.length).map(a => { const c = roundMount(a).cost; return { key: `progm:${a.id}:${a.round}`, prio: 82, v: Math.round(c), d: { n: a.name, r: a.rounds[a.round].name.toLowerCase(), c: fmt(Math.round(c)) } }; }),
    ag: a => agencyById(Number(a.key.split(':')[1])), title(a) { const g = this.ag(a); return g ? `${g.name} : le financement` : 'Le financement'; },
    open: ['il reste à décider qui paie « {r} ». Il faut {c}.', 'l’agence est prête pour « {r} ». Elle attend {c}, et votre choix.'],
    cause(a) { const g = this.ag(a); if (!g) return ''; const X = roundMount(g); const T = g.rounds[g.round].items.reduce((t, it) => t + itemTons(it), 0), wk = T / Math.max(1, quayTons()); return `${wk > 3 ? `Il faut débarquer ${fmt(Math.round(T))} t : ${fmt(Math.round(wk))} semaines de tout notre quai. L’agence ouvrira ses chantiers à mesure que le quai se libère. ` : ''}${mountOptions(g).some(o => o.on) ? '' : 'Nous n’avons pas de quoi le payer tout de suite : mieux vaut réduire, ou attendre. '}L’épargne commune peut donner environ ${fmt(Math.round(X.levy))}. ${X.foreign > 500 ? `L’étranger prêterait jusqu’à ${fmt(Math.round(X.foreign))}, pas plus que ce que nous lui achetons et un quart. ` : ''}${g.series ? `Une seule signature pour les ${fmt(g.rounds.length)} maillons : l’argent s’appelle à mesure. ` : g.rounds.length > 1 ? `C’est l’étape ${fmt(g.round + 1)} sur ${fmt(g.rounds.length)} : chacune se signe à part. ` : ''}${agencies().filter(x => x.status === 'works').length ? `${fmt(agencies().filter(x => x.status === 'works').length)} programme(s) déjà en cours attendent encore ${fmt(Math.round(agencies().filter(x => x.status === 'works').reduce((t, x) => t + x.due + Math.max(0, x.rounds[x.round].cost - x.rounds[x.round].called), 0)))}.` : ''}`; },
    after: () => [['Trois versements', 'le suivant part quand le précédent est dépensé à 80 %'], ['Si l’argent manque', 'l’agence attend : elle ne dépense que ce qu’elle a']], afterTitle: 'Arrivée de l’argent',
    head: 'Payeurs', sum(a) { const g = this.ag(a); return g ? { title: 'Ce que l’agence bâtira', rows: g.series ? seriesNeeds(g.rounds).map(x => [x.r.name, `${[x.n ? `${fmt(x.n)} site${x.n > 1 ? 's' : ''}` : '', x.fill ? `${fmt(x.fill)} à remplir` : '', menText(x.men)].filter(Boolean).join(', ')} · ${fmt(Math.round(x.cost))}`]).slice(0, 7) : itemsRows(g.rounds[g.round].items, 6) } : null; },
    options(a) { const g = this.ag(a); if (!g) return []; return [...mountOptions(g), { id: 'half', x: 'mont', label: 'Réduire de moitié', when: 'Une nouvelle proposition la semaine prochaine', on: false, text: 'Les ouvrages les plus proches des marchés restent.', why: (g.series ? g.rounds.flatMap(R => R.items) : g.rounds[g.round].items).length < 4 ? 'Il n’y a presque rien à retirer.' : '', run: () => { for (const R of g.series ? g.rounds : [g.rounds[g.round]]) R.items = R.items.length < 2 && g.series ? R.items : R.items.filter((it, i) => i % 2 === 0 || it.t === 'pay' && R.items.indexOf(it) % 4 === 1); return null; } }, { id: 'stop', x: 'mont', label: g.round ? 'S’arrêter là' : 'Renoncer', when: 'L’agence ferme', on: false, text: g.round ? 'Ce qui est bâti reste.' : '', run: () => { g.status = 'done'; g.end = state.day; g.verdict = 'arrêté'; agencyEmpty(g); (state.progNo = state.progNo || {})[g.kind] = (progCheap(g.kind) || { v: 0.5 }).v; return null; } }]; },
  },
});
// ---------- Les notes de prospection : le budget ordinaire du ministère, sans agence ----------
// Douze des vingt notes du catalogue existaient déjà au parapheur (intrants, quais et entrepôts, marchés étrangers, tribunal, études à l'étranger, techniques, relations, pêche, forêts, emprunts…) ; voici les huit autres
const noteRanchs = () => liveSites('ranch').filter(f => f.herd > 0).map(f => ({ f, o: entOf(f), m: Object.entries(f.wanted).reduce((t, [q, n]) => t + n * WAGES[q], 0) + f.herd * RANCH.feed.perHeadMonth * marketPrice(RANCH.feed.good) })).filter(x => x.o && x.f.firm);
const noteAxis = () => { const far = linkRoads(3).filter(r => itemCost(r) > 300)[0]; if (far) return { ...far, why: 'far' }; const F = state.odFlows; if (!F) return null; const b = Object.entries(F.last || {}).filter(([, t]) => t >= 60).sort((a, c) => c[1] - a[1]).map(([k, t]) => { const [a, c] = k.split('>').map(s => s.split(',').map(Number)); return { t: 'road', from: { x: a[0], y: a[1] }, dest: { x: c[0], y: c[1] }, tons: t, paved: true }; }).find(r => { const P = shortestPath(cellAt(r.from.x, r.from.y), cellAt(r.dest.x, r.dest.y)); return P && P.length > 1 && P.some(([x, y]) => !cellAt(x, y).paved); }); return b ? { ...b, why: 'busy' } : null; };
const noteRoad = r => ({ id: 'road' + (r.paved ? 'p' : ''), label: `${r.paved ? 'Une route empierrée' : 'Une piste'} jusqu’à ${cityName(cellAt(r.dest.x, r.dest.y))}`, when: 'En chantier, dans la file des Travaux publics', cost: itemCost(r), build: true, on: true, text: `${fmt(Math.round(r.km || 0))} km. ${r.paved ? 'Les charrettes y portent moitié plus, même sous la pluie.' : 'Les charrettes pourront y aller.'}`, run: () => { const p = createProject('road'); Object.assign(p, { from: r.from, dest: r.dest, paved: !!r.paved, x: r.from.x, y: r.from.y }); planRoad(p); const e = launchProject(p); if (e) state.projects = state.projects.filter(x => x !== p); return e; } });
const noteMarket = () => Object.values(state.markets || {}).filter(m => (m.unservedMonth || 0) > 400).sort((a, b) => b.unservedMonth - a.unservedMonth)[0];
const noteAlone = () => settled().filter(c => c.pop > 300 && (c.coverage || 0) < 0.2 && !state.projects.some(p => p.type === 'police' && ['active', 'queued', 'planned'].includes(p.status) && Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 3)).sort((a, b) => b.pop - a.pop)[0];
const noteVital = () => ['food', 'tools', 'iron'].filter(g => importShare(g) > 0.5 && goodMonth(g).imp * GOODS[g].importPrice > 200)[0];
Object.assign(AFFAIRS, {
  noteHerd: { subject: 'food', ministry: 'agriculture', sort: () => 'pros',
    bad: () => noteRanchs().filter(x => x.o.cash < x.m * 3), check() { const R = noteRanchs(), B = this.bad(); return R.length >= 4 && B.length / R.length > 0.25 ? [{ prio: 54, v: B.length, d: { n: fmt(B.length), t: fmt(R.length) } }] : []; },
    title: () => 'Des ranchs au bord de la faillite', open: ['{n} ranchs sur {t} ont moins de trois mois d’argent devant eux.', 'le cheptel est en danger : {n} ranchs sur {t} ne tiendront pas trois mois.'], cause: () => 'S’ils ferment, les bêtes sont vendues ou se perdent, et il faudra des années pour refaire le troupeau.',
    after: () => [['Dans trois mois', 'les premiers ferment']], options() { const B = this.bad(), v = B.reduce((t, x) => t + x.m * 6, 0); return [{ id: 'adv', label: `Six mois d’avance à ${fmt(B.length)} ranch${B.length > 1 ? 's' : ''}`, when: 'Tout de suite', cost: v, on: true, text: 'Un prêt, pas un don : ils rendent quand leur caisse le permet.', run: () => { const a = { id: state.nextId++, kind: 'advance', name: 'Avances aux ranchs', ministry: 'agriculture', status: 'done', verdict: 'avances à rendre', born: state.day, end: state.day, round: 0, rounds: [], cash: 0, due: 0, spent: v, in: { budget: v }, credits: [] }; for (const x of B) { const q = x.m * 6; x.o.cash += q; a.credits.push({ w: 'firm:' + x.f.firm, bal: q, of: q, day: state.day }); } state.pendingCapital += v; (state.agencies = state.agencies || []).push(a); return null; } }, affBuild('dairyWorks', 1, { near: B.map(x => cellOf(x.f)), text: 'Leur lait trouverait un acheteur.' })]; } },
  noteAxis: { subject: 'transport', ministry: 'works', sort: () => 'pros', at: () => progOnce('axis', noteAxis), check() { const r = this.at(); return r ? [{ prio: 48, v: Math.round(r.tons || 0), d: { a: cityName(cellAt(r.from.x, r.from.y)), b: cityName(cellAt(r.dest.x, r.dest.y)) } }] : []; },
    title() { const r = this.at(); return r && r.why === 'busy' ? 'Un axe trop chargé' : 'Une ville sans route'; }, open: ['nous devrions nous occuper du chemin entre {a} et {b}.', 'la route entre {a} et {b} mérite des travaux.'], cause() { const r = this.at(); return !r ? '' : r.why === 'busy' ? `${fmt(Math.round(r.tons))} t y sont passées le mois dernier, sur une simple piste.` : `${fmtP(cellAt(r.dest.x, r.dest.y).pop)} habitants y vivent, et aucune piste n’y mène. Tout y coûte plus cher.`; },
    after: () => [['Sans travaux', 'les charrettes mettent autant de temps, et les prix restent hauts']], options() { const r = this.at(); return r ? [noteRoad(r), r.why === 'busy' && cellAt(r.dest.x, r.dest.y).terrain === 'river' && affBuild('riverPort', 1, { near: [cellAt(r.dest.x, r.dest.y)], text: 'Les chalands portent plus que les charrettes.' })] : []; } },
  noteRiver: { subject: 'transport', ministry: 'transport', sort: () => 'pros', at: () => state.cells.filter(c => c.terrain === 'river' && !state.depots.some(d => d.riverPort && Math.abs(d.x - c.x) + Math.abs(d.y - c.y) < 3)).map(c => ({ c, n: state.facilities.filter(f => !f.ruin && Math.max(Math.abs(f.x - c.x), Math.abs(f.y - c.y)) <= 1).length })).filter(x => x.n >= 5).sort((a, b) => b.n - a.n)[0],
    check() { const x = progOnce('river', () => this.at() || null); return x && !state.projects.some(p => p.type === 'riverPort' && ['active', 'queued', 'planned'].includes(p.status)) ? [{ prio: 42, v: x.n, d: { n: fmt(x.n), l: cityName(x.c) } }] : []; }, title: () => 'Le fleuve ne sert pas', open: ['{n} sites travaillent au bord du fleuve, près de {l}, et tout part en charrette.', 'près de {l}, {n} sites voient passer le fleuve sans pouvoir y charger.'], cause: () => 'Un port fluvial coûte moins cher qu’une route, et un chaland porte vingt tonnes.', after: () => [['Sans port', 'les charrettes continuent']],
    options() { const x = progOnce('river', () => this.at() || null); return x ? [affBuild('riverPort', 1, { near: [x.c], on: true, text: 'Il ouvre la compagnie du fleuve si elle n’existe pas.' })] : []; } },
  noteServe: { subject: 'trade', ministry: 'commerce', sort: () => 'pros', check() { const m = noteMarket(); return m ? [{ prio: 50, v: Math.round(m.unservedMonth), d: { m: cityName(cellAt(m.x, m.y)), v: fmt(Math.round(m.unservedMonth)) } }] : []; }, title: () => 'Des clients sans marchand', open: ['à {m}, les familles avaient {v} à dépenser le mois dernier, et n’ont rien trouvé.', 'il manque des étals à {m} : {v} de demande n’ont pas été servis en un mois.'],
    cause() { const m = noteMarket(), G = Object.entries((m || {}).unservedGoods || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => affWhat(x[0])); return G.length ? `Il manque surtout ${affList(G)}.` : 'Les commerçants n’ont ni la place ni le stock.'; }, after: () => [['Sans place de plus', 'les commerçants attendent leur tour']],
    options() { const m = noteMarket(); if (!m) return []; const near = [cellAt(m.x, m.y)]; if (!placesTotal(m)) return [affBuild('marketBase', 1, { near, on: true, text: 'Un marché complet : 10 boutiques de vivres, 10 de la maison, 10 dépôts.' })]; const top = Object.entries(m.unservedGoods || {}).sort((a, b) => b[1] - a[1])[0], first = Object.keys(MARKET.zones).find(z => top && MARKET.zones[z].spec === specialtyOf(top[0])) || 'shops'; return Object.keys(MARKET.zones).sort((a, b) => (b === first) - (a === first)).map(z => affBuild(MARKET.zones[z].type, 1, { near, on: z === first, text: `${fmt(zoneUsed(m, z))} places prises sur ${fmt(m[z] || 0)}.` })); } },
  noteSupplier: { subject: 'trade', ministry: 'commerce', sort: () => 'pros', check() { const g = noteVital(); return g && !(state.projects.some(p => p.type === 'reserveAgency') && envoyMissions().length) ? [{ prio: 44, v: Math.round(importShare(g) * 100), d: { g: affWhat(g), p: fmt(importShare(g) * 100) } }] : []; }, title: () => 'Trop dépendants de l’étranger', open: ['{p} % de ce que nous consommons ({g}) vient de l’étranger.', 'si la route se ferme, il nous manque aussitôt : {g}, importés à {p} %.'], cause: () => { const g = noteVital(), r = g && bestRoute(g); return r && MARKETS[r.route] ? `Le moins cher passe par ${MARKETS[r.route].name}. Une guerre ou une brouille suffirait.` : 'Une guerre ou une brouille suffirait.'; }, after: () => [['Si la route ferme', 'pas de réserve, et des prix qui montent en quelques semaines']],
    options() { const g = noteVital(), r = g && bestRoute(g), o = Object.keys(MISSIONS).filter(c => MARKETS[c] && (!r || c !== r.route) && !state.missions.some(m => m.country === c)).sort((a, b) => (state.relations[b] || 0) - (state.relations[a] || 0))[0]; return [!state.projects.some(p => p.type === 'reserveAgency') && affBuild('reserveAgency', 1, { on: true, text: 'Elle garde des mois de stock, et les vend quand la route est fermée.' }), o && affMission(o, 'explore', true, 'Un deuxième fournisseur.')]; } },
  noteBureau: { subject: 'land', ministry: 'interior', sort: () => 'pros', check() { const c = noteAlone(); return c ? [{ prio: 46, v: Math.round(c.pop), d: { l: cityName(c), n: fmtP(c.pop) } }] : []; }, title: () => 'Une ville sans l’État', open: ['{n} personnes vivent à {l}, et aucun bureau n’y est à portée.', '{l} compte {n} habitants, et ne nous voit jamais.'], cause: () => 'Pas de police, pas d’acte de naissance, pas d’impôt non plus.', after: () => [['Sans bureau', 'ni service ni recette']],
    options() { const c = noteAlone(); return c ? [affBuild('police', 1, { near: [c], on: true, text: 'Le premier signe de l’État.' }), affBuild('civil', 1, { near: [c], text: 'Il enregistre à dix kilomètres à la ronde.' }), affBuild('dispensaryExtra', 1, { near: [c], text: 'Il lui faudra un technicien.' })] : []; } },
  noteFever: { subject: 'health', ministry: 'health', sort: () => 'urgent', at: () => feverPlaces().filter(x => x.c.fever > state.day), check() { const L = this.at(); return L.length >= 2 ? [{ prio: 78, v: L.length, d: { n: fmt(L.length), w: affList(L.slice(0, 3).map(x => cityName(x.c))) } }] : []; }, title: () => 'Une épidémie se répand', open: ['{n} lieux sont touchés en même temps : {w}.', 'l’épidémie est à {w}. On y compte des morts.'], cause: () => `Le savon couvre ${fmt((state.soapCoverage || 0) * 100)} % des besoins, et ${fmt(healthCoverage() * 100)} % des habitants vivent à portée d’un dispensaire.`, after: () => [['Sans rien faire', 'elle passe en quelques semaines, et revient']],
    options() { const L = this.at(); return [affImport('soap', Math.max(1, totalPopulation() * HEALTH.soapKgPerPersonMonth / 1000), true, 'Un mois de savon pour tout le pays.'), affBuild('dispensaryExtra', 1, { near: L.map(x => x.c), text: 'Avec un technicien, il coupe le risque.' }), hospitals().length ? null : affBuild('hospital', 1, { near: L.map(x => x.c), text: 'Avec un service des contagieux, six malades sur dix qui seraient morts guérissent.' })]; } },
  noteTax: { subject: 'treasury', ministry: 'finance', sort: () => 'pros', check() { const r = adminShare(); return state.week > 104 && r < 0.8 ? [{ prio: 45, v: Math.round(r * 100), d: { p: fmt(r * 100) } }] : []; }, title: () => 'L’impôt ne rentre pas partout', open: ['nous ne touchons que {p} % de l’impôt qui nous est dû.', 'l’impôt n’est levé que sur {p} % des revenus.'], cause: () => 'Là où aucun bureau n’est à portée, personne ne paie.', after: () => [['Sans bureau de plus', 'les villes neuves ne paieront rien']],
    options() { const L = settled().filter(c => (c.coverage || 0) < 0.5).sort((a, b) => b.pop - a.pop).slice(0, 3); return [affBuild('police', Math.min(2, L.length), { near: L, on: true, text: 'Chaque bureau couvre les cases voisines.' }), affBuild('civil', 1, { near: L, text: 'Les habitants enregistrés paient mieux.' })]; } },
});
// Partie antérieure (SAVE_VERSION 89) : les bourgs déjà bâtis reçoivent l'eau, les branchements et l'évacuation ; les agences n'existent pas encore
function migrateProgrammes() { state.agencies = state.agencies || []; addLog('Les grands programmes : quand un problème dépasse 2 % de ce que le pays produit en un an, un ministère propose une agence, avec sa propre caisse. Les bourgs ont désormais l’eau, des maisons branchées et l’évacuation des rues.'); }
