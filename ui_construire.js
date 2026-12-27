'use strict';
// Rasi – interface : construire (27 décembre 2026, demande de l'auteur). Une seule vue : la carte à gauche, les projets à droite. On choisit un projet, les cases possibles
// s'allument ; ou une case, les projets possibles passent devant. Les deux choisis, la case dit son état pour ce bâtiment, puis on règle le nombre et l'accès.

const BD = { near: 1, rows: 4 }; // à portée : un jour de charrette ; au plus tant de lignes par partie
const bdType = () => ui.bdType && PROJECTS[ui.bdType] && !PROJECTS[ui.bdType].hidden && ui.bdType !== 'road' ? ui.bdType : null;
const bdCell = () => { const p = ui.bdCell && String(ui.bdCell).split(','), c = p && cellAt(Number(p[0]), Number(p[1])); return c && isLandCell(c) ? c : null; };
const bdDays = (a, b) => a === b ? 0 : cartDays(a, b);
const bdFar = d => d < 0.05 ? 'sur place' : `à ${formatTravel(d)}`;
const bdQty = (g, q) => `${eQ(q)} ${GOODS[g].unit}`;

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
  const k = 30, S = MAP.size, tpl = type && PROJECTS[type], ok = new Set(), U = type && c ? bdUp(type, c) : [], D = type && c ? bdDown(type, c) : null; if (tpl) for (const z of state.cells) if (isLandCell(z) && !siteError(tpl, z)) ok.add(z);
  let s = '', over = '';
  for (const z of state.cells) { const x = z.x * k, y = z.y * k, land = isLandCell(z), on = !tpl || ok.has(z);
    s += `<rect x="${x}" y="${y}" width="${k}" height="${k}" fill="${rgb(TERRAINS[z.bank || z.terrain].color, 1.02)}"${land && !on ? ' opacity=".28"' : ''}${land ? ` data-action="bd-cell" data-x="${z.x}" data-y="${z.y}" class="bdc"` : ''}>${land ? `<title>${esc(cityName(z))} · ${TERRAINS[z.terrain].name.toLowerCase()}${z.forest ? ', boisé' : ''}${tpl && !on ? ` · ${esc(plainText(siteError(tpl, z) || ''))}` : ''}</title>` : ''}</rect>`;
    if (land && z.forest) s += `<path d="M${x + 6} ${y + 24}l4 -8l4 8zM${x + 15} ${y + 26}l4 -8l4 8z" fill="#5d7443" opacity="${on ? .55 : .2}" pointer-events="none"/>`;
    if (z.road || z.paved) for (const [i, j] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const w = cellAt(z.x + i, z.y + j); if (w && (w.road || w.paved) && (!(i && j) || !((cellAt(z.x + i, z.y) || {}).road || (cellAt(z.x, z.y + j) || {}).road))) over += `<path d="M${x + k / 2} ${y + k / 2}l${i * k} ${j * k}" stroke="#6b4a2a" stroke-width="${z.paved && w.paved ? 3 : 1.6}" ${z.paved && w.paved ? '' : 'stroke-dasharray="4 3"'} pointer-events="none"/>`; }
    if (tpl && land && on) over += `<rect x="${x + 1.5}" y="${y + 1.5}" width="${k - 3}" height="${k - 3}" fill="none" stroke="#2f5a7a" stroke-width="1.6" pointer-events="none"/>`;
    if (c && land && z !== c && bdDays(c, z) <= BD.near) over += `<rect x="${x}" y="${y}" width="${k}" height="${k}" fill="#b23a2e" opacity=".13" pointer-events="none"/>`; }
  for (const w of warehouses()) over += `<rect x="${w.x * k + 19}" y="${w.y * k + 3}" width="8" height="8" fill="#f2ecdf" stroke="#1e2430" pointer-events="none"/>`;
  const link = (z, col) => z && z !== c ? `<path d="M${c.x * k + k / 2} ${c.y * k + k / 2}L${z.x * k + k / 2} ${z.y * k + k / 2}" stroke="${col}" stroke-width="2.4" pointer-events="none"/><circle cx="${z.x * k + k / 2}" cy="${z.y * k + k / 2}" r="5" fill="${col}" stroke="#f2ecdf" stroke-width="1.5" pointer-events="none"/>` : '';
  if (c) { for (const u of U) over += link(u.at, '#d9822b'); if (D) for (const d of D) { over += link(d.big && d.big.c, '#1f6496'); } over += `<rect x="${c.x * k}" y="${c.y * k}" width="${k}" height="${k}" fill="none" stroke="#b23a2e" stroke-width="3.5" pointer-events="none"/>`; }
  const T = []; for (const z of state.cells.filter(z => z.pop >= 60 && z.place).sort((a, b) => b.pop - a.pop)) if (T.length < 10 && !T.some(t => Math.abs(t.y - z.y) < 1 && Math.abs(t.x - z.x) < 3)) T.push(z); for (const z of T) over += `<text x="${z.x * k + k / 2}" y="${z.y ? z.y * k + 27 : 27}" text-anchor="middle" class="bdt" pointer-events="none">${esc(z.place)}</text>`;
  return `<svg viewBox="0 0 ${S * k} ${S * k}" class="bdmap" role="img" aria-label="Carte des cases">${s}${over}</svg><p class="bdleg">${tpl ? '<span><i style="border:2px solid #2f5a7a"></i>possible</span>' : ''}${c ? '<span><i style="background:rgba(178,58,46,.25)"></i>à un jour de charrette</span>' : ''}${U.some(u => u.at) ? '<span><i style="background:#d9822b"></i>d’où viennent ses intrants</span>' : ''}${D && D.some(d => d.big) ? '<span><i style="background:#1f6496"></i>son plus gros acheteur</span>' : ''}<span><i style="background:#f2ecdf;border:1px solid #1e2430"></i>entrepôt</span></p>`;
}
const bdRows = L => `<table>${L.map(([a, b, bad]) => `<tr><td>${a}</td><td class="${bad ? 'warn' : ''}">${b}</td></tr>`).join('')}</table>`;
// Les projets : par famille ; une case choisie met devant ce qui s'y bâtit, et dit pourquoi le reste ne s'y bâtit pas
function bdListHtml(c) {
  const all = Object.keys(PROJECTS).filter(t => !PROJECTS[t].hidden && !(PROJECTS[t].needsAgency && !reserveState().agency)), F = [], cat = ui.catalogFilter || 'primary';
  for (const k in PROJECT_TIERS) F.push([k, PROJECT_TIERS[k].name, all.filter(t => PROJECTS[t].cat === 'production' && PROJECT_TIERS[k].types.includes(t))]);
  for (const k in PROJECT_CATS) if (k !== 'production') F.push([k, PROJECT_CATS[k], all.filter(t => PROJECTS[t].cat === k)]);
  const cur = c && cat === 'here' ? ['here', '', all] : F.find(f => f[0] === cat) || F[0], why = c ? new Map(cur[2].map(t => [t, t === 'road' ? null : siteError(PROJECTS[t], c)])) : null, L = cur[2].filter(t => cat !== 'here' || !c || !why.get(t) && t !== 'road').sort((a, b) => why ? !!why.get(a) - !!why.get(b) : 0);
  const chips = `<p class="gdp-tabs">${[...(c ? [['here', `Tout ce qui se bâtit ${atCell(c)}`]] : []), ...F.filter(f => f[2].length)].map(([k, l]) => `<button data-action="catalog-filter" data-filter="${k}" class="${cur[0] === k ? 'active' : ''}">${l}</button>`).join(' ')}</p>`;
  const rows = L.map(t => { const tpl = PROJECTS[t], est = templateEstimate(tpl), taken = !tpl.repeatable && state.projects.some(p => p.type === t), no = taken ? 'déjà engagé' : why && why.get(t); return `<tr class="${no ? 'off' : ''}"><td class="stp">${stampHtml(t)}</td><td>${no ? `<b>${tpl.name}</b><br><small class="warn">${plainText(no)}</small>` : `<a href="#" class="lk" data-action="${t === 'road' ? 'prepare' : 'bd-type'}" data-type="${t}"><b>${tpl.name}</b></a><br><small>${plainText(projectWhat(t)[0])}</small>`}</td><td>${est ? fmt(est.cost) : 'selon le tracé'}</td><td>${est ? daysText(est.weeks) : ''}</td></tr>`; }).join('');
  return `${chips}<table class="grid even free bdl" data-limit="9"><tr><th></th><th>Projet</th><th>Coût</th><th>Durée</th></tr>${rows}</table>`;
}
function bdSiteHtml(type, c) {
  const tpl = PROJECTS[type], est = templateEstimate(tpl), room = orderCap(type, c), n = clamp(Number(ui.bdN) || 1, 1, Math.max(1, room.max)), S = bdService(type, c), N = bdNature(type, c), U = bdUp(type, c), D = bdDown(type, c), head = `<div class="bdh">${stampHtml(type)}<div><b class="bdt1">${tpl.name}, ${cityName(c)}</b><p class="sub">${TERRAINS[c.terrain].name}${c.forest ? ', boisé' : ''} · <a href="#" class="lk" data-action="bd-type" data-type="">changer de projet</a> · <a href="#" class="lk" data-action="bd-cell" data-x="" data-y="">changer de case</a> · ${button('card-open', 'Sa fiche', `data-card="project:${type}" class="small"`)}</p></div></div>`;
  const up = U.length ? `<h4>Ce qu’il lui faut</h4><table class="grid even free bdu"><tr><th>Bien</th><th>Par mois, au niveau 1</th><th>Le plus proche</th></tr>${U.map(u => `<tr><td>${GOODS[u.g].name}</td><td>${bdQty(u.g, u.need)}</td><td class="${u.bad ? 'warn' : ''}">${u.text}</td></tr>`).join('')}</table>` : '';
  const down = D && D.length ? `<h4>Qui l’achèterait</h4>${D.map(d => bdRows([[`${GOODS[d.g].name}, demandé à un jour`, `${d.all > 0.05 ? `${bdQty(d.g, d.all)} par mois${d.make ? `, il en ferait ${bdQty(d.g, d.make)}` : ''}` : 'rien'}`, d.all < d.make * 0.5], ...(d.first && d.big && d.first.c !== d.big.c ? [['La demande la plus proche', `${cityName(d.first.c)}, ${bdFar(d.first.d)} : ${bdQty(d.g, d.first.q)}`]] : []), ...(d.big ? [['La plus grosse', `${cityName(d.big.c)}, ${bdFar(d.big.d)} : ${bdQty(d.g, d.big.q)} (${Object.entries(d.big.who).sort((a, b) => b[1] - a[1])[0][0]})`]] : []), ...(!d.big && d.far ? [['Au-delà d’un jour', `${cityName(d.far.c)}, ${bdFar(d.far.d)} : ${bdQty(d.g, d.far.q)}`]] : []), ...(!d.big && !d.far && d.port ? [['Vers l’étranger', `port de ${cityName(d.port.c)}, ${bdFar(d.port.d)}`]] : [])])).join('')}` : '';
  const need = S.length ? `<h4>Le service rendu</h4>${bdRows(S)}` : '', land = N.length ? `<h4>Ce que donne la case</h4>${bdRows(N)}` : '';
  const W = bdNear(warehouses().map(w => ({ c: cellOf(w) })), c)[0], road = roadHeadFor(c), camp = homeDays(c) > CAMP.commuteMaxDays, acc = `<h4>L’accès</h4>${bdRows([['Route', road ? `aucune ; la voie la plus proche est ${atCell(road)}, on peut la prolonger sur le bon` : 'une voie passe ici', !!road], ...(W ? [['Entrepôt', `${cityName(W.c)}, ${bdFar(W.d)}`]] : []), ['Ouvriers', camp ? 'trop loin des logements : un camp' : 'ils rentrent le soir']])}`;
  const many = room.err ? `<p class="warn">${room.err}</p>` : `<h4>Combien</h4><p class="bdn">${room.max > 1 ? `${button('bd-n', '−', `data-n="${n - 1}" ${n <= 1 ? 'disabled' : ''}`)} <b>${fmtP(n)}</b> ${button('bd-n', '+', `data-n="${n + 1}" ${n >= room.max ? 'disabled' : ''}`)} <small>${fmtP(room.max)} au plus sur cette case</small>` : '<b>1</b>'}${est ? ` &nbsp; ${fmt(est.cost * n)}` : ''}</p><p>${button('prepare', `Préparer le bon de commande`, `data-type="${type}" data-x="${c.x}" data-y="${c.y}" data-n="${n}" class="active"`)}</p>`;
  return head + `<div class="fin2 half bdz"><div>${need}${land}${down}</div><div>${acc}${many}</div></div>${up}`;
}
function launchViewHtml() {
  const type = bdType(), c = bdCell(), top = type && c ? '' : `<p class="bdtop">${type ? `<span><b>${PROJECTS[type].name}</b> <a href="#" class="lk" data-action="bd-type" data-type="">changer</a></span>` : ''}${c ? `<span><b>${cityName(c)}</b> <a href="#" class="lk" data-action="bd-cell" data-x="" data-y="">changer</a></span>` : ''}${!type && !c ? '<span>Choisissez un projet, ou une case sur la carte.</span>' : !c ? type && !state.cells.some(z => isLandCell(z) && !siteError(PROJECTS[type], z)) ? '' : '<span>Choisissez une case entourée de bleu.</span>' : ''}</p>`;
  const none = type && !c && !state.cells.some(z => isLandCell(z) && !siteError(PROJECTS[type], z)) ? Object.entries(state.cells.filter(isLandCell).reduce((o, z) => { const e = plainText(siteError(PROJECTS[type], z)); o[e] = (o[e] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1])[0][0] : '';
  const homeWhy = none ? plainText(siteError(PROJECTS[type], homeCell()) || '') : '';
  const card = type && !c ? `<div class="bdh">${stampHtml(type)}<div><b class="bdt1">${PROJECTS[type].name}</b><p>${cap1(plainText(projectWhat(type)[0]))}. ${firstSentence(PROJECTS[type].description)}</p>${none ? `<p class="warn">Aucune case possible aujourd’hui. ${none}${homeWhy && homeWhy !== none ? ` À la capitale : ${homeWhy.charAt(0).toLowerCase()}${homeWhy.slice(1)}` : ''}</p>` : ''}<p>${button('card-open', 'Sa fiche', `data-card="project:${type}" class="small"`)}</p></div></div>` : '';
  return `<div class="bd"><div>${bdMapHtml(type, c)}</div><div>${top}${type && c ? bdSiteHtml(type, c) : card + (type ? '' : bdListHtml(c))}</div></div>`;
}
function openBuild(t) { ui.project = null; ui.enterprise = null; ui.cellView = null; ui.cardOpen = null; ui.bdType = t || null; ui.bdN = 1; ui.bureau = 'construction'; ui.tab = 0; ui.pages = ui.pages || {}; ui.pages.construction = 'Lancer un projet'; saveUiPrefs(); }
