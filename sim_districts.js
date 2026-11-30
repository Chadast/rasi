'use strict';
// Rasi – districts (lot A1) : territoire coupé au fleuve, caisse, impôt sur le revenu du district, loyers des places de marché,
// marchés bâtis par le district lui-même.

// ================= Territoire =================
// Une rive : des cases de terre (ni mer, ni fleuve, ni lagune) reliées par leurs 4 voisines sans passer par l'eau.
// Calculée en mémoire une fois (la carte ne change pas), jamais sauvegardée.
const isBankCell = c => !!c && c.terrain !== 'sea' && c.terrain !== 'river' && c.terrain !== 'lagoon';
let banksCache = null;
function riverBanks() {
  if (banksCache && banksCache.cells === state.cells) return banksCache;
  const id = new Int32Array(state.cells.length).fill(-1), sizes = [];
  for (const c of state.cells) {
    if (id[idx(c.x, c.y)] >= 0 || !isBankCell(c)) continue;
    const b = sizes.length, stack = [c];
    let n = 0;
    id[idx(c.x, c.y)] = b;
    while (stack.length) {
      const u = stack.pop();
      n++;
      for (const v of neighbors4(u)) if (id[idx(v.x, v.y)] < 0 && isBankCell(v)) { id[idx(v.x, v.y)] = b; stack.push(v); }
    }
    sizes.push(n);
  }
  return banksCache = { cells: state.cells, id, sizes };
}
// Le territoire d'un district : les cases de son carré (DISTRICT.radius) sur la même rive que son siège, et les cases d'eau
// intérieure (fleuve, lagune) du carré qui touchent cette rive. Siège sur l'eau : la rive qui a le plus de terre dans son carré.
const territories = new WeakMap();
function districtTerritory(d) {
  const t = territories.get(d);
  if (t && t.cells === state.cells) return t.set;
  const B = riverBanks(), R = DISTRICT.radius, square = [];
  for (let y = d.y - R; y <= d.y + R; y++) for (let x = d.x - R; x <= d.x + R; x++) { const c = cellAt(x, y); if (c) square.push(c); }
  let bank = B.id[idx(d.x, d.y)];
  if (bank < 0) {
    const n = {};
    for (const c of square) { const b = B.id[idx(c.x, c.y)]; if (b >= 0) n[b] = (n[b] || 0) + 1; }
    const best = Object.entries(n).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    bank = best ? Number(best[0]) : -1;
  }
  const set = new Set([idx(d.x, d.y)]);
  for (const c of square) {
    const i = idx(c.x, c.y);
    if (isBankCell(c)) { if (B.id[i] === bank) set.add(i); }
    else if (c.terrain !== 'sea' && bank >= 0 && neighbors4(c).some(v => B.id[idx(v.x, v.y)] === bank)) set.add(i);
  }
  territories.set(d, { cells: state.cells, set });
  return set;
}
const inDistrict = (d, c) => !!c && districtTerritory(d).has(idx(c.x, c.y));
// Les cases dont ce district est le district (une case dans deux territoires va au plus ancien) : habitants et cases se comptent sans doublon
const districtCells = d => [...districtTerritory(d)].map(i => state.cells[i]).filter(c => districtOf(c) === d);
const districtPop = d => districtCells(d).reduce((t, c) => t + (c.pop || 0), 0);
const districtById = id => (state.districts || []).find(d => d.id === id);

// ================= Caisse =================
const districtMonthKey = () => { const dt = dateOf(state.day); return dt.getUTCFullYear() * 12 + dt.getUTCMonth(); };
function ensureDistrictFinance(d) {
  if (d.cash === undefined) d.cash = 0;
  d.month = d.month || { key: districtMonthKey(), rents: 0, tax: 0, works: 0 };
  d.hist = d.hist || [];
}
// Une recette (kind : rents ou tax) entre dans la caisse du district
function districtCredit(d, kind, v) {
  if (!(v > 0)) return;
  ensureDistrictFinance(d);
  d.cash += v;
  d.month[kind] += v;
}
// Un chantier du district paie ses salaires et ses matériaux sur sa caisse (appelé par payProject)
function districtPay(p, cost) {
  const d = districtById(p.district);
  if (!d || !(cost > 0)) return;
  ensureDistrictFinance(d);
  d.cash -= cost;
  d.month.works += cost;
}
// Ce que les chantiers en cours du district doivent encore dépenser (devis moins dépensé) : l'argent déjà promis
const districtProjects = d => state.projects.filter(p => p.district === d.id && ['active', 'queued'].includes(p.status));
const districtCommitted = d => districtProjects(d).reduce((t, p) => t + Math.max(0, projectPlan(p).total - (p.spent || 0)), 0);
// La caisse peut-elle payer la semaine de ce chantier ? (sinon il attend, la caisse ne descend jamais sous zéro)
function districtCanPay(p) {
  const d = districtById(p.district);
  if (!d) return false;
  const plan = projectPlan(p);
  return (d.cash || 0) >= Math.min(Math.max(0, plan.total - (p.spent || 0)), plan.total / Math.max(1, plan.minWeeks) * 2);
}

// ================= Impôt sur le revenu du district =================
// Le taux : réglé par le joueur, réduit pour que celui de l'État plus celui du district ne dépasse jamais le maximum
const districtRateSet = () => state.districtTaxRate ?? DISTRICT.taxRate;
const districtRateEff = () => clamp(Math.min(districtRateSet(), Math.max(0, taxMax() - state.taxRate)), 0, 1);
// Où vit la population : par district (le plus ancien d'abord pour une case dans deux territoires) et au total
function districtPops() {
  const by = new Map();
  let all = 0;
  for (const c of state.cells) {
    if (!(c.pop > 0)) continue;
    all += c.pop;
    const d = districtOf(c);
    if (d) by.set(d, (by.get(d) || 0) + c.pop);
  }
  return { by, all, inside: [...by.values()].reduce((t, v) => t + v, 0) };
}
// La part de la population qui vit dans un district (elle seule paie l'impôt du district)
const districtCover = () => { const P = districtPops(); return P.all > 0 ? P.inside / P.all : 0; };
// Le partage de l'impôt de la semaine : [id du district, part], figé au moment où les ménages le paient
function districtTaxShares() {
  const P = districtPops();
  return P.inside > 0 ? [...P.by].map(([d, n]) => [d.id, n / P.inside]) : [];
}
// À l'étape des paiements, en même temps que l'impôt de l'État : l'impôt du district entre dans la caisse de chaque district
function districtsCollectTax() {
  const hh = state.hh;
  if (!hh || !hh.taxPending || !(hh.dtax > 0)) return;
  for (const [id, share] of hh.dShares || []) { const d = districtById(id); if (d) districtCredit(d, 'tax', hh.dtax * share); }
}

// ================= Marchés =================
// Les habitants servis par chaque marché (le plus proche, comme marketShares)
function marketPops() {
  const out = {};
  for (const c of state.cells) if (c.pop > 0) { const m = marketOf(c); if (m) out[m.key] = (out[m.key] || 0) + c.pop; }
  return out;
}
const districtMarkets = d => Object.values(state.markets || {}).filter(m => districtOf(marketCell(m)) === d);
const marketTarget = (m, pops = marketPops()) => Math.ceil((pops[m.key] || 0) / DISTRICT.peoplePerShop);
// Un chantier d'extension de ce marché, de n'importe quel maître d'ouvrage (le district ou l'État), déjà prévu ou en cours
const marketWork = (m, type) => state.projects.find(p => p.type === type && p.x === m.x && p.y === m.y && ['planned', 'queued', 'active'].includes(p.status));
const MARKET_EXT = { marketShops: '10 boutiques', marketDepots: '2 dépôts' };
// Lance l'extension : si la caisse couvre le devis (avec une marge pour les prix), sinon le district attend
function districtLaunch(d, m, type) {
  const tpl = PROJECTS[type];
  const p = newProjectRecord({ type, name: tpl.name, ministry: tpl.ministry, x: m.x, y: m.y, materials: { ...tpl.materials }, labor: JSON.parse(JSON.stringify(tpl.labor)), district: d.id });
  const quote = projectPlan(p).total, need = quote * DISTRICT.safetyMargin, free = d.cash - districtCommitted(d);
  const wait = why => { if (!d.wait) d.wait = { market: marketName(m), ext: MARKET_EXT[type], need, have: Math.max(0, free), why: why || null }; };
  if (free < need) { wait(); return false; }
  state.projects.push(p);
  const err = launchProject(p);
  if (err) { state.projects = state.projects.filter(x => x !== p); wait(err); return false; }
  addLog(`${d.name} : extension du ${marketName(m)} (${MARKET_EXT[type]}), devis ${fmt(quote)}.`);
  return true;
}
// Une fois par mois : pour chaque marché de son territoire, d'un coup autant d'extensions de boutiques qu'il en faut pour atteindre une boutique pour 100 habitants
// servis (moins celles déjà en chantier), une de plus si la file attend sans place libre ; des dépôts si la file le demande. Chacune doit être couverte par la caisse.
const marketWorks = (m, type) => state.projects.filter(p => p.type === type && p.x === m.x && p.y === m.y && ['planned', 'queued', 'active'].includes(p.status)).length;
function districtBuildMarkets(d) {
  const pops = marketPops();
  d.wait = null;
  // Le marché le plus en retard d'abord (boutiques manquantes, puis file d'attente) : c'est lui qui passe en premier sur la caisse
  const late = m => Math.max(0, marketTarget(m, pops) - (m.shops || 0)) + (m.shopQueue || []).length + (m.depotQueue || []).length;
  for (const m of districtMarkets(d).sort((a, b) => late(b) - late(a) || a.key - b.key)) {
    const target = marketTarget(m, pops), shops = m.shops || 0, running = marketWorks(m, 'marketShops');
    let n = Math.max(0, Math.ceil((target - shops - 10 * running) / 10));
    if (!n && !running && (m.shopQueue || []).length > 0 && placesUsedShops(m) >= shops) n = 1;
    for (let i = 0; i < n; i++) if (!districtLaunch(d, m, 'marketShops')) break;
    if ((m.depotQueue || []).length > 0 && placesUsedDepots(m) >= (m.depots || 0) && !marketWork(m, 'marketDepots')) districtLaunch(d, m, 'marketDepots');
  }
  if (d.wait) d.waitSince = d.waitSince || state.day; else d.waitSince = null;
}

// ================= La semaine d'un district =================
function districtsWeek() {
  const key = districtMonthKey();
  for (const d of state.districts || []) {
    ensureDistrictFinance(d);
    if (d.naming) continue; // un district que le joueur n'a pas encore nommé ne bâtit pas encore
    if (d.month.key !== key) { // le mois a changé : relevé du mois écoulé, puis le district décide ses chantiers
      d.hist.unshift({ ...d.month, cash: d.cash });
      d.hist.length = Math.min(d.hist.length, DISTRICT.historyMonths);
      d.month = { key, rents: 0, tax: 0, works: 0 };
      districtBuildMarkets(d);
    }
  }
}
// Alerte : des districts attendent l'argent d'un marché depuis plus de 2 mois
function districtAlerts() {
  const late = (state.districts || []).filter(d => d.wait && d.waitSince && state.day - d.waitSince > DISTRICT.waitAlertMonths * 30.44);
  return late.map(d => ({ key: 'dwait:' + d.id, level: 1, text: `${d.name} attend l’argent d’une extension de marché depuis plus de ${fmt(DISTRICT.waitAlertMonths)} mois.`, go: goTo('interior', 'Administration territoriale', 'Districts'),
    grp: { id: 'dwait', noun: `districts qui attendent l’argent d’un marché depuis plus de ${fmt(DISTRICT.waitAlertMonths)} mois`, name: d.name } }));
}
// Partie antérieure (une seule fois, SAVE_VERSION 44) : chaque district reçoit sa caisse et son historique ; le taux de l'impôt du district
function migrateDistrictsA1() {
  if (state.districtTaxRate === undefined) state.districtTaxRate = DISTRICT.taxRate;
  for (const d of state.districts || []) ensureDistrictFinance(d);
  addLog(`Districts : le territoire s’arrête au fleuve, chaque district a sa caisse, lève un impôt de ${fmt(state.districtTaxRate * 100)} % sur le revenu et touche les loyers des places de marché de son territoire ; il bâtit lui-même ses boutiques (une pour ${fmt(DISTRICT.peoplePerShop)} habitants) et ses dépôts.`);
}
