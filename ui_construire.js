'use strict';
// Rasi – interface : construire (27 décembre 2026, demande de l'auteur). Une seule vue pour tout lancer : la carte à gauche, le projet à droite. On choisit un projet, les cases
// possibles s'allument, et chaque clic en ajoute une ; ou une case d'abord, et les projets possibles passent devant. Les cases, leur nombre, leurs pistes, le total et la commande
// sont au même endroit, comme le tracé d'une route. Le chantier en préparation (statut draft) garde ses cases dans p.order (orderLines, sim_construction.js).

const BD = { near: 1, rows: 4 }; // à portée : un jour de charrette ; au plus tant de lignes par partie
const bdDraft = () => { const p = ui.bdDraft && projectById(ui.bdDraft); return p && p.status === 'draft' ? p : null; };
const bdType = () => { const p = bdDraft(); return p ? p.type : ui.bdType && PROJECTS[ui.bdType] && !PROJECTS[ui.bdType].hidden ? ui.bdType : null; };
const bdCell = () => { const p = ui.bdCell && String(ui.bdCell).split(','), c = p && cellAt(Number(p[0]), Number(p[1])); return c && isLandCell(c) ? c : null; };
const bdDays = (a, b) => a === b ? 0 : cartDays(a, b);
const bdFar = d => d < 0.05 ? 'sur place' : `à ${formatTravel(d)}`;
const bdQty = (g, q) => `${eQ(q)} ${GOODS[g].unit}`;

// ---------- Le chantier en préparation : ses cases, sa piste, sa route ----------
const bdDrop = (id = ui.bdDraft) => { state.projects = state.projects.filter(p => !(p.status === 'draft' && (p.id === id || p.forOrder === id))); }; // abandonné, avec ses pistes
const bdReset = () => { Object.assign(ui, { bdDraft: null, bdType: null, bdCell: null, bdPick: null, bdLeg: null }); };
function bdSetType(type) {
  const c = bdCell(); bdDrop(); bdReset(); ui.bdType = type; if (c) ui.bdCell = `${c.x},${c.y}`;
  if (type === 'road') { ui.bdCell = null; ui.bdDraft = createProject('road').id; } else if (type && c) { if (orderCap(type, c).max > 0) bdAdd(c); else ui.bdCell = null; }
}
// Une case de plus ; un bâtiment qui ne se bâtit qu'une fois change de case
function bdAdd(c, n = 1) {
  const type = bdType(), room = orderCap(type, c); if (room.max < 1) { toast(room.err || 'Rien ne peut se bâtir ici.'); return; }
  let p = bdDraft(); const l = { x: c.x, y: c.y, qty: Math.min(Math.max(1, n), room.max) };
  if (!p) { p = createProject(type); ui.bdDraft = p.id; p.order = [l]; } else if (orderSingle(type)) p.order = [l]; else if (!orderLines(p).some(x => x.x === c.x && x.y === c.y)) orderLines(p).push(l);
  orderSync(p); placeStone(p); orderRoadSync(p); ui.bdCell = `${c.x},${c.y}`;
}
function bdOff(i) {
  const p = bdDraft(); if (!p) return; const L = orderLines(p), gone = L[i];
  if (L.length < 2) { const t = p.type; bdDrop(); bdReset(); ui.bdType = t; return; }
  L.splice(i, 1); orderSync(p); placeStone(p); orderRoadSync(p); if (gone && ui.bdCell === `${gone.x},${gone.y}`) ui.bdCell = `${L[0].x},${L[0].y}`;
}
// Un point du tracé d'une route : son départ, son arrivée, une case relais
function bdLegPoint(r, k, line, c) {
  const was = { from: r.from, dest: r.dest, via: r.via }; if (k === 'via') { const via = (r.via || []).slice(); via[line === 'new' ? via.length : Number(line)] = { x: c.x, y: c.y }; r.via = via; } else r[k] = { x: c.x, y: c.y };
  planRoad(r); if (r.plan.length) return; const why = r.linked ? roadWhy(r) : 'Aucun tracé possible par cette case.'; Object.assign(r, was); planRoad(r); toast(why);
}
function bdClick(c) { // un clic sur la carte
  if (!c) { ui.bdCell = null; return; } const P = ui.bdPick, r = P && projectById(P.id), p = bdDraft(), type = bdType(); ui.bdPick = null;
  if (r && r.type === 'road' && r.status === 'draft') { bdLegPoint(r, P.k, P.line, c); return; }
  if (type === 'road') { if (p) bdLegPoint(p, 'dest', null, c); return; }
  if (!type) { ui.bdCell = `${c.x},${c.y}`; ui.catalogFilter = 'here'; return; }
  if (p && orderLines(p).some(l => l.x === c.x && l.y === c.y)) ui.bdCell = `${c.x},${c.y}`; else bdAdd(c); ui.bdTab = 'cell';
}
function bdShow() { ui.project = null; ui.enterprise = null; ui.cellView = null; ui.cardOpen = null; ui.bureau = 'construction'; ui.tab = 0; ui.pages = ui.pages || {}; ui.pages.construction = 'Lancer un projet'; saveUiPrefs(); }
function openBuild(t, at = null, n = 1) { const p = bdDraft(); if (!(p && p.type === t && !at)) { ui.bdCell = null; bdSetType(t || null); if (at && t && t !== 'road') bdAdd(at, n); } bdShow(); }
function bdOpen(p) { const q = p.forOrder ? projectById(p.forOrder) || p : p, l = q.type !== 'road' && orderLines(q)[0]; bdReset(); ui.bdDraft = q.id; ui.bdType = q.type; if (l) ui.bdCell = `${l.x},${l.y}`; bdShow(); } // un chantier en préparation se reprend ici

// ---------- L'état de la case pour un bâtiment ----------
// Ce qu'un site produit et n'a pas encore promis par contrat, par mois ; et ce qu'un acheteur demande et ne reçoit pas encore
const bdFlows = () => { const k = state.day + ':' + state.week; if (bdFlows.k === k && bdFlows.s === state) return bdFlows.v; const out = {}, inn = {}; for (const c of activeContracts()) { if (c.status === 'done') continue; const a = c.siteFrom + c.good, b = c.siteTo + c.good; out[a] = (out[a] || 0) + (c.flowMonthly || 0); inn[b] = (inn[b] || 0) + (c.flowMonthly || 0); } bdFlows.k = k; bdFlows.s = state; return bdFlows.v = { out, inn }; };
function bdSources(g) { // qui en fait, case par case
  const F = bdFlows(), at = new Map();
  for (const f of state.facilities) { if (f.ruin || !siteGoods(f).includes(g)) continue; const made = siteOut(f, g) * WEEKS_PER_MONTH, c = cellOf(f), z = at.get(c) || { c, made: 0, free: 0, n: 0 }; z.n++; z.made += made; z.free += Math.max(0, made - (F.out[f.id + g] || 0)); at.set(c, z); }
  return [...at.values()].filter(z => z.made > 0.01);
}
function bdBuyers(g) { // qui en demande, case par case : ateliers, marchés, chantiers
  const F = bdFlows(), at = new Map(), add = (c, q, who) => { if (!(q > 0.01)) return; const z = at.get(c) || { c, q: 0, who: {} }; z.q += q; z.who[who] = (z.who[who] || 0) + q; at.set(c, z); };
  for (const f of state.facilities) { if (f.ruin) continue; for (const s of demandSpecs(f)) if (s.g === g) add(cellOf(f), s.flowMonthly - (F.inn[f.id + g] || 0), 'ateliers'); }
  for (const m of Object.values(state.markets || {})) { const h = (m.tradeHist || []).slice(0, 4); if (h.length) add(cellAt(m.x, m.y), h.reduce((t, w) => t + ((w[g] || {}).unmet || 0), 0) / h.length * WEEKS_PER_MONTH, 'marché'); }
  for (const p of state.projects) if (p.status === 'active' && p.materials && p.materials[g] > 0 && p.type !== 'road') add(cellAt(p.x, p.y), p.materials[g] * (1 - (p.progress || 0)) / 3, 'chantiers'); // ce qui reste à livrer, sur trois mois
  return [...at.values()];
}
const bdNear = (L, c) => L.map(z => ({ ...z, d: bdDays(z.c, c) })).filter(z => isFinite(z.d)).sort((a, b) => a.d - b.d);
// Le service public : les habitants à portée du bâtiment, ceux que ses pareils servent déjà
function bdService(type, c) {
  const eff = PROJECTS[type].effect || {}, o = eff.office, rows = [];
  if (eff.market) { const L = bdNear(state.cells.filter(z => z.pop > 0).map(z => ({ c: z })), c).filter(z => z.d <= BD.near), m = Object.values(state.markets || {}).map(z => ({ c: cellAt(z.x, z.y), z })), n = bdNear(m, c)[0]; rows.push(['Habitants à un jour', fmtP(L.reduce((t, z) => t + z.c.pop, 0))]); if (n) rows.push(['Marché le plus proche', `${cityName(n.c)}, ${bdFar(n.d)}`], ['Demandé là-bas, pas servi', `${fmt(Math.round(n.z.unservedMonth || 0))} par mois`]); return rows; }
  if (eff.town) { const pl = placesAt(c); return [['Habitants de la case', fmtP(c.pop || 0)], ['Logés', fmtP(Math.min(c.pop || 0, pl))], ['Sans logement', fmtP(Math.max(0, (c.pop || 0) - pl)), (c.pop || 0) > pl + 1]]; }
  if (eff.warehouse) { const W = bdNear(warehouses().map(w => ({ c: cellOf(w), w })), c)[0], S = state.facilities.filter(f => !f.ruin && bdDays(cellOf(f), c) <= BD.near), t = S.reduce((n, f) => n + siteGoods(f).reduce((s, g) => s + siteOut(f, g) * GOODS[g].tons, 0), 0) * WEEKS_PER_MONTH; rows.push(['Sites à un jour', `${fmtP(S.length)}, ${fmt(Math.round(t))} t par mois`]); if (W) rows.push(['Entrepôt le plus proche', `${cityName(W.c)}, ${bdFar(W.d)}`]); return rows; }
  if (!o || !OFFICE_TYPES[o]) return rows;
  const L = SCHOOL.level[o], R = o === 'dispensary' ? HEALTH : o === 'hospital' ? { fullKm: 0, zeroKm: MED.ward.zeroKm } : o === 'peace' ? JUSTICE.peace : o === 'tribunal' ? JUSTICE : L || OFFICE_TYPES[o], same = state.offices.filter(x => x.type === o);
  if (!(R.zeroKm > 0)) { const n = bdNear(same.map(x => ({ c: cellAt(x.x, x.y) })), c)[0]; return n ? [['Le plus proche', `${cityName(n.c)}, ${bdFar(n.d)}`]] : [['Dans le pays', 'aucun']]; }
  const cov = (a, b) => { const km = Math.hypot(a.x - b.x, a.y - b.y) * MAP.cellKm; return km <= R.fullKm ? 1 : clamp(1 - (km - R.fullKm) / Math.max(1e-9, R.zeroKm - R.fullKm), 0, 1); };
  const kids = L && o === 'primarySchool' ? kidsPrimary() / Math.max(1, totalPopulation()) : 1; let all = 0, got = 0, more = 0;
  for (const z of state.cells) { if (!(z.pop > 0)) continue; const v = cov(c, z); if (!(v > 0)) continue; const h = same.reduce((m, x) => Math.max(m, cov(x, z)), 0), p = z.pop * kids; all += p; got += p * h; more += p * Math.max(0, v - h); }
  const who = kids < 1 ? 'Enfants' : 'Habitants', cap = OFFICE_TYPES[o].capacity, n = bdNear(same.map(x => ({ c: cellAt(x.x, x.y) })), c)[0];
  rows.push([`${who} à portée`, fmtP(all)], ['Déjà servis', fmtP(got)], ['Sans service aujourd’hui', fmtP(Math.max(0, all - got)), all - got > 1], ['Servis par celui-ci en plus', fmtP(more)]);
  if (n) rows.push(['Le plus proche', `${cityName(n.c)}, ${bdFar(n.d)}`]); if (cap) rows.push(['Il en sert au plus', fmtP(cap)]);
  return rows;
}
// Le potentiel naturel : la forêt, le gisement, la terre libre, le poisson
function bdNature(type, c) {
  const tpl = PROJECTS[type], t = (tpl.effect || {}).facility, rows = [], ha = projectHa({ type });
  if (t === 'logging') rows.push(['Forêt', `${fmt(Math.round(forestHa(c)))} ha`], ['On peut y couper', `${fmt(Math.round(cuttableHa(c)))} ha`, cuttableHa(c) < 50], ['Sites qui y coupent déjà', fmtP(facilitiesAt(c).filter(f => f.type === 'logging' && !f.ruin).length)]);
  else if (MINE_ORE[t]) { if (c.found === MINE_ORE[t]) rows.push(['Gisement', `${DEPOSITS[c.found].toLowerCase()}, encore ${fmt(Math.round(depositLeft(c)))} t`], ['Niveaux libres', `${fmt(Math.max(0, depositFree(c)))} sur ${fmt(depositSize(c).levels)}`]); else rows.push(['Gisement', 'aucun confirmé ici', true]); }
  else if (t === 'fishery') rows.push(['Côte libre', `${fmt(Math.round(shoreFreeM(c)))} m`], ['Poisson', fishLeft(c) ? 'il en reste à prendre' : 'le banc est déjà pris en entier', !fishLeft(c)]);
  else if (t === 'palm') rows.push(['Palmeraie', c.palm ? 'naturelle, déjà en place' : 'à planter']);
  if (ha >= 0.5) rows.push(['Terre libre', `${fmt(Math.round(freeHa(c)))} ha, il en faut ${fmt(Math.round(ha))}`, freeHa(c) < ha]);
  return rows;
}
// L'amont : pour chaque intrant et pour les outils, la source la plus proche et ce qu'elle a de libre ; rien à un jour : la plus proche au-delà
function bdUp(type, c) {
  const F = FACILITIES[(PROJECTS[type].effect || {}).facility]; if (!F) return [];
  const M = siteOutputMonth(F, F.max) * 1, need = Object.fromEntries(Object.entries(inputsOf(F)).map(([g, q]) => [g, q * M])); need.tools = (need.tools || 0) + toolWear() * (F.max.N || 0);
  return Object.entries(need).filter(([, q]) => q > 0).sort((a, b) => b[1] * marketPrice(b[0]) - a[1] * marketPrice(a[0])).map(([g, q]) => {
    const S = bdNear(bdSources(g), c), near = S.filter(z => z.d <= BD.near), free = near.reduce((t, z) => t + z.free, 0), best = near.slice().sort((a, b) => (b.free >= q) - (a.free >= q) || a.d - b.d)[0], far = S.find(z => z.d > BD.near), W = bdNear(warehouses().filter(w => (w.stock[g] || 0) > 0.5).map(w => ({ c: cellOf(w), w })), c)[0];
    return { g, need: q, free, at: best ? best.c : null, bad: free < q * 0.5, text: best ? `${cityName(best.c)}, ${bdFar(best.d)} ; ${bdQty(g, free)} libre${free >= 2 ? 's' : ''} à un jour` : `personne à un jour${far ? ` ; ${cityName(far.c)}, ${bdFar(far.d)}, en fait` : W ? ` ; en stock à ${cityName(W.c)}, ${bdFar(W.d)}` : importableGood(g) ? ' ; à faire venir par le port' : ' ; personne dans le pays'}` };
  });
}
// L'aval : les cases qui demandent son produit et ne le reçoivent pas encore ; la plus proche, la plus grosse, puis la suivante au-delà d'un jour
function bdDown(type, c) {
  const t = (PROJECTS[type].effect || {}).facility, F = FACILITIES[t]; if (!F) return null;
  const G = goodsOfType(t), M = siteOutputMonth(F, F.max);
  return G.map((g, i) => { const B = bdNear(bdBuyers(g), c), near = B.filter(z => z.d <= BD.near), all = near.reduce((s, z) => s + z.q, 0), big = near.slice().sort((a, b) => b.q - a.q)[0], first = near[0], far = B.find(z => z.d > BD.near), port = GOODS[g].noTrade ? null : bdNear(allPorts().map(P => ({ c: cellOf(depotById(P.depotId)) })), c)[0];
    return { g, make: i ? 0 : M, all, big, first, far, port, whole: B.reduce((s, z) => s + z.q, 0) }; });
}

// ---------- La vue ----------
function bdMapHtml(type, c) {
  const k = 30, S = MAP.size, tpl = type && PROJECTS[type], ok = new Set(), draft = bdDraft(), road = type === 'road', picks = draft && !road ? orderLines(draft) : [], legs = road ? [draft].filter(Boolean) : draft ? orderRoads(draft) : [], any = road || !!ui.bdPick, U = type && c ? bdUp(type, c) : [], D = type && c ? bdDown(type, c) : null; if (tpl) for (const z of state.cells) if (isLandCell(z) && (any || !siteError(tpl, z))) ok.add(z);
  let s = '', over = '';
  for (const z of state.cells) { const x = z.x * k, y = z.y * k, land = isLandCell(z), on = !tpl || ok.has(z);
    s += `<rect x="${x}" y="${y}" width="${k}" height="${k}" fill="${rgb(TERRAINS[z.bank || z.terrain].color, 1.02)}"${land && !on ? ' opacity=".28"' : ''}${land ? ` data-action="bd-cell" data-x="${z.x}" data-y="${z.y}" class="bdc"` : ''}>${land ? `<title>${esc(cityName(z))} · ${TERRAINS[z.terrain].name.toLowerCase()}${z.forest ? ', boisé' : ''}${tpl && !on ? ` · ${esc(plainText(siteError(tpl, z) || ''))}` : ''}</title>` : ''}</rect>`;
    if (land && z.forest) s += `<path d="M${x + 6} ${y + 24}l4 -8l4 8zM${x + 15} ${y + 26}l4 -8l4 8z" fill="#5d7443" opacity="${on ? .55 : .2}" pointer-events="none"/>`;
    if (z.road || z.paved) for (const [i, j] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const w = cellAt(z.x + i, z.y + j); if (w && (w.road || w.paved) && (!(i && j) || !((cellAt(z.x + i, z.y) || {}).road || (cellAt(z.x, z.y + j) || {}).road))) over += `<path d="M${x + k / 2} ${y + k / 2}l${i * k} ${j * k}" stroke="#6b4a2a" stroke-width="${z.paved && w.paved ? 3 : 1.6}" ${z.paved && w.paved ? '' : 'stroke-dasharray="4 3"'} pointer-events="none"/>`; }
    if (tpl && land && on && !any) over += `<rect x="${x + 1.5}" y="${y + 1.5}" width="${k - 3}" height="${k - 3}" fill="none" stroke="#2f5a7a" stroke-width="1.6" pointer-events="none"/>`;
    if (c && land && z !== c && bdDays(c, z) <= BD.near) over += `<rect x="${x}" y="${y}" width="${k}" height="${k}" fill="#b23a2e" opacity=".13" pointer-events="none"/>`; }
  for (const w of warehouses()) over += `<rect x="${w.x * k + 19}" y="${w.y * k + 3}" width="8" height="8" fill="#f2ecdf" stroke="#1e2430" pointer-events="none"/>`;
  const link = (z, col) => z && z !== c ? `<path d="M${c.x * k + k / 2} ${c.y * k + k / 2}L${z.x * k + k / 2} ${z.y * k + k / 2}" stroke="${col}" stroke-width="2.4" pointer-events="none"/><circle cx="${z.x * k + k / 2}" cy="${z.y * k + k / 2}" r="5" fill="${col}" stroke="#f2ecdf" stroke-width="1.5" pointer-events="none"/>` : '';
  if (c) { for (const u of U) over += link(u.at, '#d9822b'); if (D) for (const d of D) { over += link(d.big && d.big.c, '#1f6496'); } }
  for (const r of legs) { const P = (r.plan || []).flatMap(x => x.path); if (P.length) over += `<path d="M${P.map(([x, y]) => `${x * k + k / 2} ${y * k + k / 2}`).join('L')}" fill="none" stroke="#b23a2e" stroke-width="3" stroke-dasharray="7 4" pointer-events="none"/>`; const dot = (z, big) => z ? `<circle cx="${z.x * k + k / 2}" cy="${z.y * k + k / 2}" r="${big ? 6 : 4.5}" fill="${big ? '#b23a2e' : '#f2ecdf'}" stroke="${big ? '#f2ecdf' : '#b23a2e'}" stroke-width="2" pointer-events="none"/>` : ''; over += dot(r.from, true) + (r.via || []).map(v => dot(v)).join('') + (road ? dot(r.dest, true) : ''); }
  for (const l of picks) { const me = c && c.x === l.x && c.y === l.y; over += `<rect x="${l.x * k}" y="${l.y * k}" width="${k}" height="${k}" fill="#b23a2e" fill-opacity="${me ? .5 : .32}" stroke="#b23a2e" stroke-width="${me ? 4 : 2.5}" pointer-events="none"/>${orderSingle(type) ? '' : `<text x="${l.x * k + k / 2}" y="${l.y * k + 21}" text-anchor="middle" class="bdt" pointer-events="none">${fmtP(l.qty)}</text>`}`; }
  if (c && !picks.length) over += `<rect x="${c.x * k}" y="${c.y * k}" width="${k}" height="${k}" fill="none" stroke="#b23a2e" stroke-width="3.5" pointer-events="none"/>`;
  const T = []; for (const z of state.cells.filter(z => z.pop >= 60 && z.place).sort((a, b) => b.pop - a.pop)) if (T.length < 10 && !T.some(t => Math.abs(t.y - z.y) < 1 && Math.abs(t.x - z.x) < 3)) T.push(z); for (const z of T) over += `<text x="${z.x * k + k / 2}" y="${z.y ? z.y * k + 27 : 27}" text-anchor="middle" class="bdt" pointer-events="none">${esc(z.place)}</text>`;
  return `<svg viewBox="0 0 ${S * k} ${S * k}" class="bdmap" role="img" aria-label="Carte des cases">${s}${over}</svg><p class="bdleg">${tpl && !any ? '<span><i style="border:2px solid #2f5a7a"></i>possible</span>' : ''}${picks.length ? '<span><i style="background:rgba(178,58,46,.5);border:2px solid #b23a2e"></i>choisie</span>' : ''}${legs.length ? '<span><i style="background:#b23a2e;height:3px;vertical-align:4px"></i>tracé</span>' : ''}${c ? '<span><i style="background:rgba(178,58,46,.25)"></i>à un jour de charrette</span>' : ''}${U.some(u => u.at) ? '<span><i style="background:#d9822b"></i>d’où viennent ses intrants</span>' : ''}${D && D.some(d => d.big) ? '<span><i style="background:#1f6496"></i>son plus gros acheteur</span>' : ''}<span><i style="background:#f2ecdf;border:1px solid #1e2430"></i>entrepôt</span></p>`;
}
const bdRows = L => `<table>${L.map(([a, b, bad]) => `<tr><td>${a}</td><td class="${bad ? 'warn' : ''}">${b}</td></tr>`).join('')}</table>`;
// Les projets : par famille ; une case choisie met devant ce qui s'y bâtit, et dit pourquoi le reste ne s'y bâtit pas
function bdListHtml(c) {
  const all = Object.keys(PROJECTS).filter(t => !PROJECTS[t].hidden && !(PROJECTS[t].needsAgency && !reserveState().agency)), F = [], cat = ui.catalogFilter || 'primary';
  for (const k in PROJECT_TIERS) F.push([k, PROJECT_TIERS[k].name, all.filter(t => PROJECTS[t].cat === 'production' && PROJECT_TIERS[k].types.includes(t))]);
  for (const k in PROJECT_CATS) if (k !== 'production') F.push([k, PROJECT_CATS[k], all.filter(t => PROJECTS[t].cat === k)]);
  const cur = c && cat === 'here' ? ['here', '', all] : F.find(f => f[0] === cat) || F[0], why = c ? new Map(cur[2].map(t => [t, t === 'road' ? null : siteError(PROJECTS[t], c)])) : null, L = cur[2].filter(t => cat !== 'here' || !c || !why.get(t) && t !== 'road').sort((a, b) => why ? !!why.get(a) - !!why.get(b) : 0);
  const chips = `<p class="gdp-tabs">${[...(c ? [['here', `Tout ce qui se bâtit ${atCell(c)}`]] : []), ...F.filter(f => f[2].length)].map(([k, l]) => `<button data-action="catalog-filter" data-filter="${k}" class="${cur[0] === k ? 'active' : ''}">${l}</button>`).join(' ')}</p>`;
  const rows = L.map(t => { const tpl = PROJECTS[t], est = templateEstimate(tpl), taken = !tpl.repeatable && state.projects.some(p => p.type === t && p.id !== ui.bdDraft), no = taken ? 'déjà engagé' : why && why.get(t); return `<tr class="${no ? 'off' : ''}"><td class="stp">${stampHtml(t)}</td><td>${no ? `<b>${tpl.name}</b><br><small class="warn">${plainText(no)}</small>` : `<a href="#" class="lk" data-action="bd-type" data-type="${t}"><b>${tpl.name}</b></a><br><small>${plainText(projectWhat(t)[0])}</small>`}</td><td>${est ? fmt(est.cost) : 'selon le tracé'}</td><td>${est ? daysText(est.weeks) : ''}</td></tr>`; }).join('');
  return `${chips}<table class="grid even free bdl" data-limit="9"><tr><th></th><th>Projet</th><th>Coût</th><th>Durée</th></tr>${rows}</table>`;
}
const bdHead = (type, sub, go = '') => `<div class="bdh">${go ? `<p class="bdgo">${go}</p>` : ''}${stampHtml(type)}<div><b class="bdt1">${type === 'road' && bdDraft() ? bdDraft().name : PROJECTS[type].name}</b><p class="sub">${sub ? sub + ' · ' : ''}<a href="#" class="lk" data-action="bd-type" data-type="">changer de projet</a>${type === 'road' ? '' : ` · <a href="#" class="lk" data-action="card-open" data-card="project:${type}">sa fiche</a>`}</p></div></div>`;
// Ce qu'une commande prend au plafond de l'année, en une phrase
const bdOffHtml = off => off ? `<p><small class="warn">Hors programme : pris sur le plafond ${off.year} des Travaux publics, où il reste ${fmt(off.capLeft)}.${off.bumped.length ? ` ${off.bumped.length > 1 ? 'Passent' : 'Passe'} à l’année suivante : ${off.bumped.slice(0, 3).join(', ')}${off.bumped.length > 3 ? ` et ${fmtP(off.bumped.length - 3)} autres` : ''}.` : ''}</small></p>` : '';
const bdMats = m => Object.keys(m).filter(g => m[g] > 1e-6).map(g => cargo(g, m[g])).join(' · ') || '—';
// Le tracé d'une piste ou d'une route : son départ, ses cases relais, son arrivée ; chaque point se change d'un clic sur la carte
function bdLegHtml(r, own) {
  const at = z => cityName(cellAt(z.x, z.y)), P = ui.bdPick && ui.bdPick.id === r.id ? ui.bdPick : null, pick = (k, label, line) => button('bd-pick', label, `data-id="${r.id}" data-k="${k}"${line !== undefined ? ` data-line="${line}"` : ''} class="small${P && P.k === k && String(P.line) === String(line) ? ' active' : ''}"`), via = r.via || [];
  return bdRows([['Départ', `${at(r.from)} ${pick('from', 'Changer')}`], ['Passe par', `${via.map((v, i) => `${at(v)} ${button('road-via-remove', '✕', `data-id="${r.id}" data-line="${i}" class="small" title="Retirer cette case"`)}`).join(' ') || 'le plus rapide'} ${pick('via', 'Ajouter une case', 'new')}`], ...(own ? [['Arrivée', `${at(r.dest)} ${pick('dest', 'Changer')}`]] : []),
    ['Voie', `<select data-road="paved" data-id="${r.id}"><option value="0"${r.paved ? '' : ' selected'}>piste</option><option value="1"${r.paved ? ' selected' : ''}>route empierrée</option></select>`]]) + (P ? `<p class="bdpick"><b>${{ from: 'Cliquez le départ sur la carte.', dest: 'Cliquez l’arrivée sur la carte.', via: 'Cliquez la case par où passer.' }[P.k]}</b> ${button('bd-pick', 'Annuler', 'class="small"')}</p>` : '');
}
function bdRoadHtml(p) {
  const plan = projectPlan(p), S = p.plan, km = S.reduce((t, x) => t + x.km, 0), a = cellAt(p.from.x, p.from.y), b = cellAt(p.dest.x, p.dest.y), m = {}; for (const x of S) for (const g in x.materials) m[g] = (m[g] || 0) + x.materials[g];
  return bdHead('road', 'un clic sur la carte place l’arrivée', `${button('launch', p.paved ? 'Lancer la route empierrée' : 'Lancer la piste', `data-id="${p.id}" class="active" ${S.length ? '' : 'disabled'}`)} ${button('cancel-project', 'Abandonner', `data-id="${p.id}"`)}`) + `<h4>Le tracé</h4>${bdLegHtml(p, true)}`
    + (S.length ? `<h4>Les segments</h4><table class="grid even free bds" data-limit="6"><tr><th>De</th><th>À</th><th>Longueur</th><th>Travail</th></tr>${S.map(x => `<tr><td>${cityName(cellAt(...x.path[0]))}</td><td>${cityName(cellAt(...x.path[x.path.length - 1]))}</td><td>${fmt(Math.round(x.km))} km${x.crossings ? `, ${fmtP(x.crossings)} gué${x.crossings > 1 ? 's' : ''}` : ''}</td><td>${fmt(x.labor.N.monthMen + x.labor.Q.monthMen)} mois d’ouvrier</td></tr>`).join('')}</table>` : `<p class="warn">${roadWhy(p)}</p>`)
    + `<h4>La commande</h4>${bdRows([['Longueur', `${fmt(Math.round(km))} km, ${daysText(plan.minWeeks)} au moins`], ['Charrette aujourd’hui', formatTravel(cartDays(a, b))], ['Matériaux', bdMats(m)], ['Coût', `<b>${fmt(plan.total)}</b>`]])}${fiveMoneyHtml(plan.total)}${bdOffHtml(offProgramImpact(plan.total))}`;
}
// Les cases choisies, une ligne chacune, puis le total et la commande
function bdOrderHtml(p) {
  const type = p.type, single = orderSingle(type), L = orderLines(p), tot = orderTotals(p), pub = publicWork(p), R = orderRoads(p), rc = R.reduce((t, r) => t + projectPlan(r).total, 0), cur = bdCell();
  const rows = L.map((l, i) => { const c = cellAt(l.x, l.y), room = orderCap(type, c), pl = planAt(p, c), r = pub ? orderRoadAt(p, l) : null, head = pub && !r ? roadHeadFor(c) : null, camp = homeDays(c) > CAMP.commuteMaxDays;
    return `<tr class="${cur === c ? 'on' : ''}"><td><a href="#" class="lk" data-action="bd-cell" data-x="${c.x}" data-y="${c.y}">${cityName(c)}</a>${room.err ? `<br><small class="warn">${plainText(room.err)}</small>` : ''}</td><td>${single || room.max <= 1 ? '1' : `<input type="number" class="small" min="1" max="${room.max}" step="1" value="${l.qty}" data-order-qty="1" data-id="${p.id}" data-line="${i}" title="${fmtP(room.max)} au plus sur cette case">`}</td><td>${fmt(pl.total * l.qty)}</td><td>${camp ? 'un camp' : 'rentrent le soir'}</td>`
      + `<td>${r ? `<a href="#" class="lk" data-action="bd-leg" data-id="${r.id}">${fmt(Math.round(r.plan.reduce((t, x) => t + x.km, 0)))} km, ${fmt(Math.round(projectPlan(r).total))}</a> ${button('order-road-off', '✕', `data-id="${r.id}" class="small" title="Sans piste"`)}` : head ? button('order-road', 'La tracer', `data-id="${p.id}" data-line="${i}" class="small" title="${esc(`Aucune piste n’y mène. La plus proche est ${atCell(head)}.`)}"`) : pub ? 'elle y mène' : '—'}</td><td>${button('bd-off', '✕', `data-line="${i}" class="small" title="Retirer cette case"`)}</td></tr>`; }).join('');
  const leg = R.find(r => r.id === ui.bdLeg), own = selfBuilt(p), bad = L.every(l => orderCap(type, cellAt(l.x, l.y)).max < 1), off = own ? null : offProgramImpact(tot.cost + rc);
  const go = `${button('launch', tot.n > 1 ? `Lancer ${fmtP(tot.n)} chantiers` : 'Lancer le chantier', `data-id="${p.id}" class="active" ${bad ? 'disabled' : ''}`)} ${button('cancel-project', 'Abandonner', `data-id="${p.id}"`)}`;
  const T = [...(cur ? [['cell', `La case ${cellName(cur)}`]] : []), ['mats', 'Matériaux et machines'], ...(leg ? [['leg', `La piste vers ${cellName(cellAt(leg.dest.x, leg.dest.y))}`]] : [])], tab = T.some(x => x[0] === ui.bdTab) ? ui.bdTab : T[0][0];
  return bdHead(type, '', go) + `<table class="grid even free bdc6" data-limit="6"><tr><th>Case</th><th>Nombre</th><th>Coût</th><th>Ouvriers</th><th>Piste</th><th></th></tr>${rows}</table>${single ? '' : '<p class="sub">Cliquez d’autres cases sur la carte pour en ajouter.</p>'}<p><b>${fmtP(tot.n)} chantier${tot.n > 1 ? 's' : ''}, ${fmt(tot.cost + rc)}</b>${rc ? ` dont ${fmt(rc)} de piste` : ''}</p>${own ? '' : fiveMoneyHtml(tot.cost + rc) + fiveOrderHtml(type, tot.n, p)}${bdOffHtml(off)}<p class="gdp-tabs">${T.map(([k, l]) => `<button data-action="bd-tab" data-k="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join(' ')}</p>`
    + (tab === 'cell' ? bdSiteHtml(type, cur) : tab === 'leg' ? `${bdLegHtml(leg)}<p><small>Elle se bâtit la première. Le bâtiment démarre quand elle arrive.</small></p>` :      bdRows([['Matériaux', bdMats(tot.materials)], ...(Object.keys(tot.camp).length ? [['Pour les camps', bdMats(tot.camp)]] : [])]) + machinesLine(p));
}
function bdSiteHtml(type, c) { // l'état de la case regardée
  const S = bdService(type, c), N = bdNature(type, c), U = bdUp(type, c), D = bdDown(type, c), W = bdNear(warehouses().map(w => ({ c: cellOf(w) })), c)[0];
  const up = U.length ? `<h4>Ce qu’il lui faut</h4><table class="grid even free bdu"><tr><th>Bien</th><th>Par mois, au niveau 1</th><th>Le plus proche</th></tr>${U.map(u => `<tr><td>${GOODS[u.g].name}</td><td>${bdQty(u.g, u.need)}</td><td class="${u.bad ? 'warn' : ''}">${u.text}</td></tr>`).join('')}</table>` : '';
  const down = D && D.length ? `<h4>Qui l’achèterait</h4>${D.map(d => bdRows([[`${GOODS[d.g].name}, demandé à un jour`, `${d.all > 0.05 ? `${bdQty(d.g, d.all)} par mois${d.make ? `, il en ferait ${bdQty(d.g, d.make)}` : ''}` : 'rien'}`, d.all < d.make * 0.5], ...(d.first && d.big && d.first.c !== d.big.c ? [['La demande la plus proche', `${cityName(d.first.c)}, ${bdFar(d.first.d)} : ${bdQty(d.g, d.first.q)}`]] : []), ...(d.big ? [['La plus grosse', `${cityName(d.big.c)}, ${bdFar(d.big.d)} : ${bdQty(d.g, d.big.q)} (${Object.entries(d.big.who).sort((a, b) => b[1] - a[1])[0][0]})`]] : []), ...(!d.big && d.far ? [['Au-delà d’un jour', `${cityName(d.far.c)}, ${bdFar(d.far.d)} : ${bdQty(d.g, d.far.q)}`]] : []), ...(!d.big && !d.far && d.port ? [['Vers l’étranger', `port de ${cityName(d.port.c)}, ${bdFar(d.port.d)}`]] : [])])).join('')}` : '';
  const need = S.length ? `<h4>Le service rendu</h4>${bdRows(S)}` : '', land = `<h4>La case</h4>${bdRows([['Terrain', `${TERRAINS[c.terrain].name.toLowerCase()}${c.forest ? ', boisé' : ''}`], ...N, ...(W ? [['Entrepôt', `${cityName(W.c)}, ${bdFar(W.d)}`]] : [])])}`;
  return `<div class="fin2 half bdz"><div>${need}${land}</div><div>${down}</div></div>${up}`;
}
function launchViewHtml() {
  const type = bdType(), c = bdCell(), p = bdDraft(); let right;
  if (type === 'road' && p) right = bdRoadHtml(p);
  else if (type && p) right = bdOrderHtml(p);
  else if (type) {
    const L = state.cells.filter(isLandCell), free = L.some(z => !siteError(PROJECTS[type], z)), why = free ? '' : Object.entries(L.reduce((o, z) => { const e = plainText(siteError(PROJECTS[type], z)); o[e] = (o[e] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1])[0][0], home = free ? '' : plainText(siteError(PROJECTS[type], homeCell()) || '');
    right = bdHead(type) + `<p>${cap1(plainText(projectWhat(type)[0]))}. ${firstSentence(PROJECTS[type].description)}</p>` + (free ? `<p><b>${orderSingle(type) ? 'Cliquez une case entourée de bleu.' : 'Cliquez les cases entourées de bleu, autant que vous voulez.'}</b></p>` : `<p class="warn">Aucune case possible aujourd’hui. ${why}${home && home !== why ? ` À la capitale : ${home.charAt(0).toLowerCase()}${home.slice(1)}` : ''}</p>`);
  } else right = `<p class="bdtop">${c ? `<span><b>${cityName(c)}</b> <a href="#" class="lk" data-action="bd-cell" data-x="" data-y="">toutes les cases</a></span>` : '<span>Choisissez un projet, ou une case sur la carte.</span>'}</p>` + bdListHtml(c);
  return `<div class="bd"><div>${bdMapHtml(type, type === 'road' ? null : c)}</div><div>${right}</div></div>`;
}
