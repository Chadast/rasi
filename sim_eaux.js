'use strict';
// Rasi – les compagnies des eaux (décisions de l'auteur, 24 et 26 décembre 2026) : une société commune par réseau. Une entreprise d'ingénierie bâtit le collecteur, la conduite et les branchements au prix de revient
// et avance l'argent ; le district apporte la terre, l'État ses vieilles conduites et, s'il veut, un tiers de l'argent. Les familles paient l'eau chaque mois, sous un plafond ; l'entretien passe avant les dividendes.
// Irin est au premier rang : ses tuyaux y trouvent leur client. Valeurs : PROG.eaux (data_programmes.js). Une compagnie est une agence (state.agencies, kind 'water') : sa caisse et ses chantiers suivent les mêmes règles.

const waterCos = () => agencies().filter(a => a.kind === 'water');
const waterOf = c => waterCos().find(w => w.cells.includes(idx(c.x, c.y))) || null;
const waterCap = () => state.waterCap || PROG.eaux.cap;
const waterFirms = () => ateliers().filter(a => (tasteOf(a) || {}).water);
const waterRate = a => a.id === 'irin' ? PROG.eaux.irinRate : PROG.eaux.rate; // ce qu'elle demande sur son argent : Irin se rattrape sur ses tuyaux
// L'état d'un réseau : ce que ses fuites laissent passer. Celui d'une compagnie, ou les vieilles conduites de l'État
const waterCond = c => { const w = waterOf(c); return w ? w.cond : state.mainsCond ?? 1; };
const waterUp = day => Math.min(PROG.eaux.upMax, PROG.eaux.up + PROG.eaux.upAge * Math.max(0, state.day - day) / 365); // l'entretien d'un an, en part de sa valeur : il monte avec l'âge
const mainValue = k => typeCost(k + 'Main') * kindRatio(k + 'Main');
const linkCost = (c, k) => { const M = pipeMatter(k, pipeKm(c, k)); return (Object.entries(M.materials).reduce((t, [g, q]) => t + q * sndPrice(g), 0) + Object.entries(M.labor).reduce((t, [q, n]) => t + n * WAGES[q], 0)) * kindRatio(k + 'Link'); };

// ---------- Un réseau possible autour d'une ville : ce qui manque, ce que l'État a déjà, qui paiera ----------
function waterPlan(c) {
  if (waterOf(c) || !mainPath(c, 'water') || !mainPath(c, 'sewer')) return null; const items = [], S = new Set(), old = new Set();
  for (const k of ['sewer', 'water']) { if (!c[k]) items.push(...mainItems(k, [c]).map(z => ({ k, x: z.x, y: z.y }))); for (const w of mainPath(c, k)) { if ((w.mains || {})[k]) old.add(k + idx(w.x, w.y)); for (const n of [w, ...neighbors4(w)]) if (isLandCell(n) && !waterOf(n)) S.add(idx(n.x, n.y)); } }
  S.add(idx(c.x, c.y)); const reach = k => { const R = new Set(state.cells.filter(z => z[k]).map(z => idx(z.x, z.y))); for (const z of items) if (z.k === k) for (const n of [cellAt(z.x, z.y), ...neighbors4(cellAt(z.x, z.y))]) R.add(idx(n.x, n.y)); return R; }, Rs = reach('sewer'), Rw = reach('water');
  const cells = [...S].filter(i => Rs.has(i) && Rw.has(i)), links = [], towns = cells.map(i => state.cells[i]).filter(urbanCell); if (!towns.length) return null;
  for (const z of towns) for (const x of cellTowns(z)) for (const k of ['sewer', 'water']) if (!pipesOf(x.t)[k]) links.push({ k, link: x.t ? x.t.name : '', x: z.x, y: z.y });
  const linkV = links.reduce((t, l) => { const z = cellAt(l.x, l.y), M = pipeMatter(l.k, items.some(i => i.k === l.k && i.x === l.x && i.y === l.y) || (z.mains || {})[l.k] ? PROG.link.on : PROG.link.near); return t + (Object.entries(M.materials).reduce((s, [g, q]) => s + q * sndPrice(g), 0) + Object.entries(M.labor).reduce((s, [q, n]) => s + n * WAGES[q], 0)) * kindRatio(l.k + 'Link'); }, 0);
  const cost = items.reduce((t, i) => t + mainValue(i.k) + remoteHaul(PROJECTS[i.k + 'Main'].materials, cellAt(i.x, i.y), 0), 0) + linkV, gov = [...old].reduce((t, s) => t + mainValue(s.startsWith('water') ? 'water' : 'sewer'), 0) * (state.mainsCond ?? 1), pop = towns.reduce((t, z) => t + z.pop, 0);
  return { x: c.x, y: c.y, items: [...items, ...links], cells, cost: Math.round(cost), gov: Math.round(gov), pop: Math.round(pop), fam: pop / LIVING.familySize };
}
// Le prix par famille et par mois qui paie l'entretien, l'usure et ce que l'argent demande
const waterNeed = (value, fam, rate, day = state.day) => fam > 0 ? value * (rate + 1 / PROG.eaux.life + waterUp(day)) / 12 / fam : Infinity;
function waterSpots() {
  const P = bigCells(PROG.main.pop).filter(c => urbanCell(c) && !((state.waterNo || {})[idx(c.x, c.y)] > state.day) && !agencies().some(a => ['eauSale', 'eauPropre'].includes(a.kind) && agencyLive(a) && a.rounds.some(R => R.items.some(i => Math.abs(i.x - c.x) + Math.abs(i.y - c.y) <= 1)))).map(waterPlan).filter(p => p && p.items.length && p.cost >= PROG.minProject);
  return P.map(p => ({ ...p, min: waterNeed(p.cost + p.gov, p.fam, PROG.eaux.irinRate) })).sort((a, b) => a.min - b.min);
}
const waterRoom = a => { const T = tasteOf(a); return T && T.water && !guestShut(a) ? Math.max(0, T.top - Math.max(jvHeld(a), (a.home || {}).top || 0)) : 0; };
// Qui peut prendre ce réseau : Irin d'abord, puis les autres, si le prix tient sous le plafond
const waterOffers = p => waterFirms().filter(a => waterRoom(a) >= p.cost).map(a => ({ a, price: waterNeed(p.cost + p.gov, p.fam, waterRate(a)) })).filter(o => o.price <= waterCap()).sort((x, y) => (y.a.id === 'irin') - (x.a.id === 'irin') || x.price - y.price);
function waterAsking() {
  if (!worksOpen() || totalPopulation() < PROG.minPop || state.waterNext > state.day) return null;
  return progOnce('waterAsk', () => { for (const p of waterSpots()) { const O = waterOffers(p); if (O.length) return { p, O: O.slice(0, 2) }; } return null; });
}

// ---------- La société : qui y met quoi ----------
function waterSign(x, y, id, third) {
  const K = PROG.eaux, c = cellAt(x, y), p = c && waterPlan(c), a = btpFirm(id); if (!p || !p.items.length || !a) return 'Ce réseau n’est plus à bâtir.'; if (waterRoom(a) < p.cost * (third ? 1 - K.third : 1)) return `${a.name} n’a plus l’argent de ce réseau.`;
  const put = third ? Math.round(p.cost * K.third) : 0; if (put > 0 && put > spendableCapital()) return NO_CAPITAL; const D = {}, all = p.cost + p.gov; for (const i of p.cells) { const z = state.cells[i], d = urbanCell(z) && districtOf(z); if (d) D[d.id] = (D[d.id] || 0) + z.pop; } const land = Object.keys(D).length ? K.land : 0;
  const w = { id: state.nextId++, kind: 'water', name: `Eaux ${dePlaceName(cityName(c))}`, ministry: 'works', status: 'water', st: 'works', cash: put, due: 0, spent: 0, in: { budget: put, fees: 0 }, rounds: [], round: 0, credits: [], born: state.day, x, y, a: a.id, e: third ? 1 - K.third : 1, items: p.items, cells: p.cells, cost: p.cost, value: p.gov, cond: p.gov > 0 ? state.mainsCond ?? 1 : 1,
    share: { firm: (1 - land) * (p.cost - put) / all, state: (1 - land) * (p.gov + put) / all, land }, d: D, price: 0, paid: { firm: 0, state: 0, land: 0, up: 0 } };
  (state.agencies = state.agencies || []).push(w); if (put > 0) state.pendingCapital += put; state.waterNext = state.day + K.every; progMemo.k = ''; waterPrice(w); recordChoice('Travaux publics', `société des eaux : ${cityName(c)}`, a.name);
  addLog(`${w.name} : une société commune avec ${a.name}${land ? ', le district' : ''}${w.share.state > 0 ? ' et l’État' : ''} bâtit l’égout, la conduite et les branchements, pour ${fmt(p.cost)}. Les familles paieront ${priceTxt(w.price)} par mois.`); return null;
}
const priceTxt = v => String(Math.round(v * 10) / 10).replace('.', ',');
const waterFamilies = w => w.cells.reduce((t, i) => { const c = state.cells[i]; return t + (urbanCell(c) ? c.pop * pipeLots(c, 'water') : 0); }, 0) / LIVING.familySize;
// Le prix de l'année : ce qu'il faut pour tenir, au plus le plafond
function waterPrice(w) { const a = btpFirm(w.a), all = w.cells.reduce((t, i) => t + (urbanCell(state.cells[i]) ? state.cells[i].pop : 0), 0) / LIVING.familySize; w.want = waterNeed(Math.max(w.value, w.cost), Math.max(1, all), a ? waterRate(a) : PROG.eaux.rate, w.open ?? state.day); w.price = Math.min(waterCap(), w.want); }

// ---------- Les chantiers : l'égout d'abord, puis la conduite, puis les branchements ----------
function waterBuild(w, it) {
  const T = PROJECTS[it.k + (it.link !== undefined ? 'Link' : 'Main')], type = it.k + (it.link !== undefined ? 'Link' : 'Main'), c = cellAt(it.x, it.y), M = it.link !== undefined ? pipeMatter(it.k, pipeKm(c, it.k)) : null, labor = JSON.parse(JSON.stringify(T.labor)); if (M) for (const q in labor) labor[q].monthMen = M.labor[q];
  const p = newProjectRecord({ type, name: M ? `${T.name} : ${it.link || 'la capitale'}` : T.name, ministry: 'works', agency: w.id, x: it.x, y: it.y, materials: M ? M.materials : { ...T.materials }, labor, ...(M ? { linkTown: it.link } : {}) });
  const e = jvAward(w, btpFirm(w.a), w.e, p); if (e) return e; it.p = p.id; return null;
}
const waterReady = (w, it) => { const c = cellAt(it.x, it.y); return it.link === undefined ? it.k === 'sewer' || !w.items.some(z => z.k === 'sewer' && z.link === undefined && !z.done) : c[it.k] && (it.k === 'sewer' || c.sewer); };
function waterWeek(w) {
  const K = PROG.eaux; w.wait = '';
  for (const it of w.items) if (it.p && !it.done) { const p = projectById(it.p); if (!p || p.status === 'stopped') { delete it.p; continue; } if (p.status === 'done') { it.done = true; w.value += fullPrice(p) || p.spent || 0; } }
  const todo = w.items.filter(it => !it.done && !it.p), open = w.items.filter(it => it.p && !it.done).length, left = w.items.some(it => !it.done && !it.own); // un bourg né après la signature ne retarde pas l'ouverture
  if (todo.length && open < K.live) for (const it of todo.filter(z => waterReady(w, z)).slice(0, K.live - open)) { const a = btpFirm(w.a), v = it.own ? linkCost(cellAt(it.x, it.y), it.k) : 0; if (it.own && (!a || waterRoom(a) < v)) { if (!left) w.wait = 'un bourg neuf attend son argent'; continue; } const e = waterBuild(w, it); if (e) { w.wait = e; break; } w.cost += Math.round(v); }
  if (w.st === 'works' && !left) { w.st = 'run'; w.open = state.day; waterPrice(w); addLog(`${w.name} : le réseau est fini. ${fmtP(waterFamilies(w) * LIVING.familySize)} habitants ont l’eau propre et l’égout.`); }
}
// Un bourg né plus tard sur le réseau : la compagnie le branche, aux mêmes conditions
function waterNew(w) { for (const i of w.cells) { const c = state.cells[i]; if (!urbanCell(c)) continue; for (const x of cellTowns(c)) for (const k of ['sewer', 'water']) if (!pipesOf(x.t)[k] && !w.items.some(it => it.link === (x.t ? x.t.name : '') && it.k === k && it.x === c.x && it.y === c.y)) w.items.push({ k, link: x.t ? x.t.name : '', x: c.x, y: c.y, own: true }); } }

// ---------- L'argent : les familles paient sur leur poste logement, puis l'entretien, puis les associés ----------
const waterBill = w => waterFamilies(w) * w.price * w.cond / WEEKS_PER_MONTH;
function waterPay(budget) { const W = waterCos(), due = W.reduce((t, w) => t + waterBill(w), 0), v = Math.min(budget, due); if (!(v > 0)) return 0; for (const w of W) { const q = v * waterBill(w) / due; w.cash += q; txn(w, 'families', q, '', 0, 'les familles'); w.in.fees += q; w.feesM = (w.feesM || 0) + q; } return v; }
function watersMonth() {
  const K = PROG.eaux, worn = (o, need, paid) => { o = need > 0 && paid < need - 0.01 ? o - K.leak * (1 - paid / need) : o + K.mend; return clamp(o, 0.2, 1); };
  for (const w of waterCos()) {
    const up = w.open ? w.value * waterUp(w.open) / 12 : 0, v = Math.min(up, Math.max(0, w.cash - agencyLeft(w))); if (v > 0) { w.cash -= v; txn(w, 'inputs', -v, '', 0, 'entretien du réseau'); toHH('wages', v); w.paid.up += v; } w.upM = v; const was = w.cond; w.cond = worn(w.cond, up, v); if (was >= 0.8 && w.cond < 0.8) addLog(`${w.name} : l’entretien n’est plus payé, le réseau fuit. Les fièvres reviennent.`);
    w.lastFees = w.feesM || 0; w.feesM = 0; waterNew(w); if (gameDate().getUTCMonth() === 0) waterPrice(w); const free = w.cash - agencyLeft(w) - up * K.keep; w.lastDiv = 0; if (w.st !== 'run' || free < 50) continue;
    const S = w.share, a = btpFirm(w.a), part = k => free * S[k] / Math.max(1e-9, S.firm + S.state + S.land); w.cash -= free; txn(w, 'div', -free, '', 0, 'ses associés'); w.lastDiv = free; let st = part('state'); if (a) { a.cash += part('firm'); txn(a, 'subs', part('firm'), '', 0, 'concession d’eau'); a.btp.sales += part('firm'); w.paid.firm += part('firm'); } else st += part('firm');
    if (S.land > 0) { const all = Object.values(w.d).reduce((t, n) => t + n, 0); for (const id in w.d) { const d = districtById(Number(id)), q = part('land') * w.d[id] / all; if (d) districtCredit(d, 'rents', q); else st += q; } w.paid.land += part('land'); } if (st > 0) { flow('dividends', st); w.paid.state += st; }
  }
  // Les conduites que l'État a bâties seul vieillissent aussi : il en paie l'entretien
  const O = state.cells.filter(c => c.mains && !waterOf(c)); if (O.length) { const need = O.reduce((t, c) => t + ['sewer', 'water'].reduce((s, k) => s + (c.mains[k] ? mainValue(k) : 0), 0) * waterUp(c.mainsDay ?? state.day), 0) / 12, v = need <= spendable() ? need : 0; state.pendingOther += v; state.mainsUp = v; state.mainsCond = worn(state.mainsCond ?? 1, need, v); } else state.mainsUp = 0;
}
// Ce qu'une entreprise d'ingénierie a encore dans les réseaux
const waterHeld = a => waterCos().filter(w => w.a === a.id).reduce((t, w) => t + w.cost * w.e * Math.max(0, 1 - Math.max(0, state.day - w.born) / 365 / PROG.eaux.life), 0);

Object.assign(AFFAIRS, {
  waterJv: {
    subject: 'works', ministry: 'works', with: 'finance', sort: () => 'pros',
    check() { const Q = waterAsking(); if (!Q) return []; const c = cellAt(Q.p.x, Q.p.y); return [{ key: `water:${idx(c.x, c.y)}`, prio: 66, v: Math.round(Q.p.cost / 10000), d: { x: c.x, y: c.y, w: cityName(c), n: fmtP(Q.p.pop), f: Q.O[0].a.name, o: Q.O[0].a.origin, c: fmt(Q.p.cost) } }]; },
    title: a => `L’eau et l’égout pour ${a.d.w}`,
    open: ['{f} propose de bâtir l’eau et l’égout de {w} en société commune. {n} habitants, {c} de travaux.'],
    cause: a => { const p = waterPlan(cellAt(a.d.x, a.d.y)); return p ? `Elle avance l’argent et bâtit sans marge. Le district apporte la terre et touche ${fmtP(PROG.eaux.land * 100)} %.${p.gov > 0 ? ` L’État y apporte ses conduites, qui valent ${fmt(p.gov)}.` : ''} Chaque famille paie un prix par mois, jamais plus de ${priceTxt(waterCap())}.` : 'Ce réseau n’est plus à bâtir.'; },
    after: () => [['Sans réseau', 'les gens boivent l’eau des puits, et les maladies continuent']],
    options(a) { const c = cellAt(a.d.x, a.d.y), p = c && waterPlan(c); if (!p) return []; const O = waterOffers(p).slice(0, 2), T = PROG.eaux.third, no = { id: 'no', x: 'w', label: 'Refuser', when: 'On en reparle dans un an', text: 'La ville garde ses puits.', run: () => { (state.waterNo = state.waterNo || {})[idx(c.x, c.y)] = state.day + 365; state.waterNext = state.day + PROG.eaux.every; progMemo.k = ''; addLog(`Eau de ${cityName(c)} : l’offre est refusée.`); return null; } };
      return [...O.map((o, i) => ({ id: 'f:' + o.a.id, x: 'w', on: i === 0, label: `Signer avec ${o.a.origin}`, when: 'Les travaux commencent', text: `${priceTxt(o.price)} par famille et par mois. Elle garde ${fmtP((p.cost / (p.cost + p.gov)) * (1 - PROG.eaux.land) * 100)} % des bénéfices.`, run: () => waterSign(c.x, c.y, o.a.id, false) })), ...(O.length ? [{ id: 'third', x: 'w', label: `Avec ${O[0].a.origin}, et l’État met un tiers`, when: 'Les travaux commencent', cost: Math.round(p.cost * T), build: true, why: p.cost * T > spendableCapital() ? 'Le compte Investissement ne suffit pas.' : '', text: `Même prix. L’État touche ${fmtP((p.cost * T + p.gov) / (p.cost + p.gov) * (1 - PROG.eaux.land) * 100)} % des bénéfices.`, run: () => waterSign(c.x, c.y, O[0].a.id, true) }] : []), no]; },
  },
});

// ---------- La page : Travaux publics › Eaux ----------
function waterCosHtml() {
  const W = waterCos(), K = PROG.eaux, cap = `<p>Prix plafonné, par famille et par mois : ${K.caps.map(v => button('water-cap', priceTxt(v), `data-v="${v}" class="small ${waterCap() === v ? 'active' : ''}"`)).join(' ')}</p>`, w = W.find(z => z.id === ui.waterCo) || W[0];
  if (!W.length) { const S = totalPopulation() >= PROG.minPop ? waterSpots()[0] : null, F = waterFirms().filter(a => !guestShut(a)); return `<h3>Compagnies des eaux</h3>${cap}<p>Aucune. ${!S ? 'Aucune ville n’est à portée du fleuve sans avoir déjà l’eau.' : S.min > waterCap() ? `Sous ce plafond, aucun réseau ne se paie : il faudrait ${priceTxt(S.min)} à ${esc(cityName(cellAt(S.x, S.y)))}.` : !F.length ? 'Aucune entreprise étrangère ne peut en proposer une.' : 'Une offre viendra au parapheur.'}</p>`; }
  const list = `<table class="grid even free"><tr><th>Compagnie</th><th>Avec</th><th>Prix</th><th>Réseau</th></tr>${W.slice(0, 6).map(z => { const a = btpFirm(z.a), n = z.items.length, d = z.items.filter(i => i.done).length; return `<tr class="${z === w ? 'sel' : ''}"><td><a href="#" class="lk" data-action="water-see" data-id="${z.id}">${esc(z.name)}</a></td><td>${a ? esc(a.origin) : 'l’État'}</td><td>${priceTxt(z.price)}</td><td class="${z.cond < 0.8 || z.wait ? 'warn' : ''}">${d < n ? z.wait || `${fmt(d)} ouvrages sur ${fmt(n)}` : z.cond < 0.995 ? `fuit, bon à ${fmtP(z.cond * 100)} %` : 'en bon état'}</td></tr>`; }).join('')}</table>`;
  const S = w.share, one = `<h4>${esc(w.name)}</h4><table>${row('Habitants servis', fmtP(waterFamilies(w) * LIVING.familySize))}${row('Coût du réseau', eN(w.cost))}${row('Payé par les familles, le mois dernier', eN(w.lastFees || 0))}${row('Entretien, le mois dernier', eN(w.upM || 0))}${row('Partagé, le mois dernier', eN(w.lastDiv || 0))}${row('Les parts', [`${esc((btpFirm(w.a) || { origin: '—' }).origin)} ${fmtP(S.firm * 100)} %`, S.state > 0.001 ? `État ${fmtP(S.state * 100)} %` : '', S.land > 0 ? `district ${fmtP(S.land * 100)} %` : ''].filter(Boolean).join(', '))}${w.want > w.price + 0.05 ? row('Le plafond la serre', `<span class="warn">il lui faudrait ${priceTxt(w.want)}</span>`) : ''}</table>`;
  return `<h3>Compagnies des eaux</h3>${cap}${list}${one}`;
}
function migrateWaters() { for (const c of state.cells) if (c.mains && c.mainsDay === undefined) c.mainsDay = state.day; addLog('L’eau en société commune : une entreprise d’ingénierie, Irin d’abord, peut bâtir l’égout et la conduite d’une ville et les faire payer aux familles, sous un plafond. Les conduites demandent maintenant de l’entretien.'); }
