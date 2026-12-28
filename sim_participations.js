'use strict';
// Rasi – les participations de l'État (23 décembre 2026, revue des écrans 41 à 50) : un seul prélèvement, le dividende, réglé entreprise par entreprise ;
// un retrait de caisse à la demande ; la restructuration (chercher la faute de gestion, la corriger, juger à six mois) ; les sociétés de district, qui
// réunissent des sites de métiers différents et se fournissent entre eux ; l'apurement d'une dette et la première ouverture du capital.
// Valeurs : RESTR, SHARES (data_production.js). Règles du capital : docs/V4_CAPITAL.md.

// ---------- Les sociétés de district ----------
// Une société tient dans state.enterprises sous la clé « grpN » ; ses sites portent f.co. Son métier principal (main) répond pour elle partout où le jeu
// demande le métier d'une entreprise : FACILITIES.grp1 rend la fiche de ce métier, sans apparaître dans les listes.
const isGroup = t => typeof t === 'string' && t.startsWith('grp');
const mainType = t => isGroup(t) ? (state.enterprises[t] || {}).main : t;
for (let i = 1; i <= 60; i++) {
  const k = 'grp' + i;
  Object.defineProperty(FACILITIES, k, { get: () => FACILITIES[mainType(k)] });
  Object.defineProperty(SITE_SECTOR, k, { get: () => SITE_SECTOR[mainType(k)] });
  Object.defineProperty(ENTERPRISES, k, { get: () => state.enterprises[k] && { name: state.enterprises[k].name } });
}
const entKeyOf = f => f.co || f.type;
const groupKeys = () => Object.keys(state.enterprises).filter(isGroup);
// Les métiers et les biens d'une société, relus quand un site entre ou sort ; le métier principal : celui qui a le plus de valeur bâtie
function groupRefresh(t) {
  const e = state.enterprises[t], S = publicSites(t), by = {};
  for (const f of S) by[f.type] = (by[f.type] || 0) + siteWorth(f);
  if (S.length) e.main = Object.keys(by).sort((a, b) => by[b] - by[a])[0];
  e.goods = [...new Set([...S.flatMap(siteGoods), ...Object.keys(e.unsold).filter(g => e.unsold[g] > 0.01)])];
}
// Ce que vaut un site bâti : le prix de son chantier et de ses niveaux
const siteWorth = f => { const k = facilityTemplate(f.type); return (k ? specCost(PROJECTS[k]) : 0) * (1 + ((f.level || 1) - 1) * levelShare(f.type)); };
// Un site qui fournit un site de la même société est compté au prix du marché, des deux côtés (innerIn) : on juge chacun pour ce qu'il vaut, la société paie toujours le coûtant.
// Ce qu'un site gagne ou perd par mois : sa production au prix qu'il obtient (transport déduit ; au prix du marché tant qu'il a peu vendu), moins ses charges, sur ses 13 dernières semaines
function siteResult(f) {
  const H = f.catHist || []; if (!H.length) return null;
  const s = k => H.reduce((t, x) => t + (x[k] || 0), 0), m = WEEKS_PER_MONTH / H.length;
  const sold = s('soldQ'), price = sold > 0.1 * s('out') && sold > 1e-6 ? s('soldV') / sold : marketPrice(siteGood(f)), made = s('out') * price + s('extra'), inputs = s('inputs') + s('innerIn'), cost = s('wages') + inputs + s('transport') + s('wear') + s('amort');
  return { weeks: H.length, made: made * m, wages: s('wages') * m, idle: s('idle') * m, inputs: inputs * m, transport: s('transport') * m, wear: s('wear') * m, amort: s('amort') * m, out: s('out') * m, cost: cost * m, net: (made - cost) * m };
}
// Un site change d'entreprise : son stock le suit, avec sa part de la caisse et de la dette (selon la valeur bâtie des sites), et les livres des deux sociétés suivent
function moveSites(ids, to) {
  const due = [], brought = ids.map(facilityById).filter(f => f && !f.firm && !f.ruin && entKeyOf(f) !== to), gain = isMixed(state.enterprises[to]) ? [...new Set(brought.map(entKeyOf))].reduce((s, k) => s + sitesValue(k, brought.filter(f => entKeyOf(f) === k)), 0) : 0;
  for (const k of new Set(brought.map(entKeyOf))) { const e = state.enterprises[k], v = sitesValue(k, brought.filter(f => entKeyOf(f) === k)) * outShare(e); if (v > 0.5) due.push([k, v]); }
  for (const [k, v] of due) { payHolders(state.enterprises[k], v); addLog(`${ENTERPRISES[k].name} : ses actionnaires reçoivent ${fmt(Math.round(v))} pour les sites que l’État en sort.`); }
  stateBrings(to, gain);
  const F = ids.map(facilityById).filter(f => f && !f.firm && !f.ruin && entKeyOf(f) !== to), from = [...new Set(F.map(entKeyOf))], dest = enterpriseFor(to), B = state.books;
  for (const k of from) {
    const e = state.enterprises[k], mine = F.filter(f => entKeyOf(f) === k), all = publicSites(k).filter(f => !f.ruin).reduce((t, f) => t + siteWorth(f), 0), w = all > 0 ? mine.reduce((t, f) => t + siteWorth(f), 0) / all : 1;
    const cash = Math.max(0, e.cash) * w, debt = Math.max(0, e.advance || 0) * w, held = new Set(entAssets(k).map(a => a.id)); let stock = 0, stock2 = 0;
    for (const f of mine) { for (const g in f.own || {}) { const q = Math.min(f.own[g] || 0, e.unsold[g] || 0); if (!(q > 0)) continue; e.unsold[g] -= q; dest.unsold[g] = (dest.unsold[g] || 0) + q; stock += stockWorth(e, g, q); stock2 += stockWorth(dest, g, q); } if (to === f.type) delete f.co; else f.co = to; }
    e.cash -= cash; dest.cash += cash; e.advance = (e.advance || 0) - debt; dest.advance = (dest.advance || 0) + debt;
    if (B && B.base) { // rien ne se gagne ni ne se perd au passage : les reports à nouveau, les stocks et les bâtiments d'ouverture changent de livre
      const zero = () => ({ cash: 0, advance: 0, capital: 0, dividends: 0, stock: 0, enRoute: 0, assets: {}, dotations: 0, reserves: 0, flows: {}, capexCum: 0, day: state.day }), O = B.base[k] = B.base[k] || zero(), D = B.base[to] = B.base[to] || zero();
      const left = new Set(entAssets(k).map(a => a.id)); let net = 0;
      for (const id of held) if (!left.has(id) && O.assets[id] !== undefined) { net += O.assets[id]; D.assets[id] = O.assets[id]; delete O.assets[id]; }
      O.stock -= stock; D.stock += stock2; O.dotations -= net; D.dotations += net; O.reserves -= stock + cash - debt; D.reserves += stock2 + cash - debt;
    }
    if (isGroup(k)) groupRefresh(k);
    for (const y of new Set(mine.map(f => f.type))) if ((e.goals || {})[y] && !madeBy(k, y).length) { (dest.goals = dest.goals || {})[y] = dest.goals[y] || e.goals[y]; delete e.goals[y]; if (!Object.keys(e.goals).length) delete e.goals; } // tous les sites d'un métier partent : sa cible les suit
    if (e.shares && !publicSites(k).some(f => !f.ruin)) delete e.shares; // plus aucun site : ses actionnaires ont été payés, la société redevient une coquille de l'État
  }
  if (isGroup(to)) groupRefresh(to);
}
// Les sites publics d'un district (0 : hors district), et ce que chacun rapporte
const siteDistrictKey = f => { const d = districtOf(cellOf(f)); return d ? d.id : 0; };
const districtSites = key => state.facilities.filter(f => !f.firm && !f.ruin && siteDistrictKey(f) === key).map(f => ({ f, r: siteResult(f) })).sort((a, b) => (b.r ? b.r.net : 0) - (a.r ? a.r.net : 0));
// Le fonds de roulement d'un départ : un mois de charges, moins la caisse que les sites apportent
function groupNeeds(F) {
  let cash = 0, debt = 0;
  for (const k of new Set(F.map(entKeyOf))) { const e = state.enterprises[k], all = publicSites(k).filter(f => !f.ruin).reduce((t, f) => t + siteWorth(f), 0), w = all > 0 ? F.filter(f => entKeyOf(f) === k).reduce((t, f) => t + siteWorth(f), 0) / all : 1; cash += Math.max(0, e.cash) * w; debt += Math.max(0, e.advance || 0) * w; }
  const charges = F.reduce((t, f) => { const r = siteResult(f); return t + (r ? r.cost - r.amort : 0); }, 0);
  return { cash, debt, charges, top: Math.max(0, Math.round(charges - cash)) };
}
function createGroup(ids, name, wide = false) { // wide : une chaîne bâtie par un programme peut passer d'un district à l'autre
  const F = ids.map(facilityById).filter(f => f && !f.firm && !f.ruin); if (F.length < 2) return 'Choisissez au moins deux sites.';
  const d = siteDistrictKey(F[0]); if (!wide && F.some(f => siteDistrictKey(f) !== d)) return 'Ses sites doivent être dans le même district.';
  let n = 1; while (state.enterprises['grp' + n]) n++; if (n > 60) return 'Il y a déjà soixante sociétés.';
  const no = moveRefusal(ids, 'grp' + n); if (no) return no;
  const N = groupNeeds(F), t = 'grp' + n, top = Math.min(N.top, Math.max(0, Math.floor(roomNow() - moveDue(ids, 'grp' + n)))), D = (state.districts || []).find(x => x.id === d);
  const e = enterpriseFor(t); Object.assign(e, { co: true, main: F[0].type, goods: [], district: d, born: state.day, name: String(name || '').trim().slice(0, 40) || groupName(D) });
  moveSites(F.map(f => f.id), t);
  if (top > 0) { e.cash += top; txn(e, 'recap', top, '', 0, 'Trésor'); e.capital += top; state.pendingCapital += top; plAdd(e, 'recap', top); }
  addLog(`${e.name} est créée avec ${fmt(F.length)} sites : ${fmt(Math.round(N.cash))} de caisse, ${fmt(Math.round(N.debt))} de dette envers le Trésor${top > 0 ? `, et ${fmt(top)} de fonds de roulement` : ''}.`);
  recordChoice('Entreprises publiques', `nouvelle société : ${e.name}`, `${fmt(F.length)} sites réunis`);
  return null;
}
function groupName(D) { const base = `Société ${D ? ofPlace(D.name.replace(/^District (de la |de |d’|du )/, (m, a) => a === 'de la ' ? 'la ' : '')) : 'des terres libres'}`, used = new Set(groupKeys().map(k => state.enterprises[k].name)); let s = base, i = 2; while (used.has(s)) s = `${base} ${i++}`; return s; }
const ofPlace = n => /^la /.test(n) ? `de ${n}` : /^[AEIOUÉÈÊÎÔÛYaeiouéèêîôûy]/.test(n) ? `d’${n}` : `de ${n}`;
function joinSites(ids, t) {
  if (!state.enterprises[t] || !ids.length) return 'Choisissez une entreprise et au moins un site.';
  const F = ids.map(facilityById).filter(Boolean), e = state.enterprises[t];
  if (e.co && !e.wide && F.some(f => siteDistrictKey(f) !== e.district)) return 'Cette société ne prend que des sites de son district.';
  if (!e.co && F.some(f => f.type !== t)) return `${ENTERPRISES[t].name} ne prennent que leurs propres métiers.`;
  const no = moveRefusal(ids, t); if (no) return no;
  moveSites(ids, t); addLog(`${ENTERPRISES[t].name} : ${fmt(F.length)} site${F.length > 1 ? 's' : ''} de plus (${[...new Set(F.map(f => FACILITIES[f.type].name.toLowerCase()))].join(', ')}).`);
  return null;
}
// Ce que deux sites d'une même société se vendent, à prix coûtant et sans commission (bourseMatch) : ce qu'elle a épargné sur ses contrats en cours
const innerFlows = t => { const ids = new Set(publicSites(t).map(f => f.id)); return activeContracts().filter(c => c.status !== 'done' && ids.has(c.siteFrom) && ids.has(c.siteTo)); };

// ---------- Le dividende et le retrait ----------
const divRateOf = e => e.divRate ?? state.dividendRate;
const stateShare = e => { const S = e.shares; return S ? 1 - Object.values(S.h).reduce((t, x) => t + x.n, 0) / S.total : 1; };
// Un dividende se partage entre les actionnaires : la part de l'État va au Trésor, le reste à chacun selon ses actions. Rend la part de l'État.
// Une société mixte : l'État et d'autres actionnaires (décision du 23 décembre 2026). Elle paie l'impôt sur les bénéfices, l'argent de l'État y devient un prêt ou des actions,
// un site qui en sort se paie aux actionnaires, et à partir d'un tiers des actions ils peuvent s'opposer (voiceBlocks).
const isMixed = e => !!e && !!e.shares && stateShare(e) < 1 - 1e-9;
const outShare = e => isMixed(e) ? 1 - stateShare(e) : 0;
// L'impôt sur les bénéfices d'une société mixte, au taux des sociétés privées
function mixedTax(e, profit) {
  if (!isMixed(e) || !(profit > 0) || !(e.cash > 0)) return 0;
  const t = Math.min(e.cash, profit * state.corporateTaxRate); e.cash -= t; txn(e, 'tax', -t, '', 0, 'Trésor'); e.taxPaid = (e.taxPaid || 0) + t; plAdd(e, 'tax', t); bookAdd(e, 'tax', t); return t;
}
// L'État apporte de l'argent ou un site à une société mixte : il reçoit des actions neuves, à la valeur d'avant l'apport. inside : l'apport est déjà dans ses livres
function stateBrings(t, v, inside = false) {
  const e = state.enterprises[t]; if (!isMixed(e) || !(v > 0.5)) return;
  const V = entValue(t), base = Math.max(SHARES.minValue, V.v - (inside && !V.per ? v : 0)), was = stateShare(e), n = Math.round(e.shares.total * v / base);
  e.shares.total += n; const now = stateShare(e);
  addLog(`${ENTERPRISES[t].name} : l’État apporte ${fmt(Math.round(v))} et reçoit des actions neuves. Sa part passe de ${fmtP(was * 100)} à ${fmtP(now * 100)} %.`);
}
// Ce que valent des sites dans leur société : leur part de ce qui est bâti, ou leurs bénéfices s'ils valent plus ; jamais plus que la société entière
function sitesValue(t, F) {
  const V = entValue(t).v, all = publicSites(t).filter(f => !f.ruin).reduce((s, f) => s + siteWorth(f), 0), w = all > 0 ? F.reduce((s, f) => s + siteWorth(f), 0) / all : 1, net = F.reduce((s, f) => { const r = siteResult(f); return s + (r ? r.net : 0); }, 0);
  return Math.max(0, Math.min(V, Math.max(V * w, net * 12 * (1 - state.corporateTaxRate) * (SHARES.per[F[0].type] || SHARES.per.other))));
}
// Ce que l'État doit aux actionnaires pour sortir ces sites de leurs sociétés
function moveDue(ids, to) {
  const F = ids.map(facilityById).filter(f => f && !f.firm && !f.ruin && entKeyOf(f) !== to);
  return [...new Set(F.map(entKeyOf))].reduce((s, k) => s + sitesValue(k, F.filter(f => entKeyOf(f) === k)) * outShare(state.enterprises[k]), 0);
}
const roomNow = () => Math.max(0, spendableCapital());
const moveRefusal = (ids, to) => { const d = moveDue(ids, to); return d > roomNow() ? `Il faut payer ${fmt(Math.round(d))} aux actionnaires de ces sites, et le Trésor ne le peut pas.` : null; };
// Le Trésor paie les actionnaires d'une société, chacun selon ses actions
function payHolders(e, v) { if (!(v > 0.5)) return; shareOut(e, v / outShare(e), false); state.pendingCapital += v; }
// Les actionnaires s'opposent : l'ordre attend, leur lettre arrive au parapheur
const hasVoice = e => outShare(e) >= SHARES.voice - 1e-9;
function voiceBlocks(t, o) {
  const e = state.enterprises[t]; if (!hasVoice(e)) return null;
  e.oppose = { day: state.day, ...o }; addLog(`${ENTERPRISES[t].name} : les actionnaires s’opposent à ${o.kind === 'take' ? `un retrait de ${fmt(Math.round(o.v))}` : `la fermeture de ${facilityName(facilityById(o.id))}`}.`);
  return `Les actionnaires (${fmtP(outShare(e) * 100)} %) s’y opposent. Leur lettre arrive au parapheur.`;
}
// La part de l'État va au Trésor, ou à l'entreprise publique qui détient celle-ci (sa holding, 24 décembre 2026)
function shareOut(e, v, up = true) {
  const S = e.shares; if (!(v > 0)) return v;
  let state_ = v;
  for (const [k, x] of Object.entries(S ? S.h : {})) {
    const q = v * x.n / S.total, [w, id] = k.split(':'), H = w === 'm' ? (state.merchants || []).find(m => String(m.id) === id) : w === 'f' ? firmById(Number(id)) : null;
    if (w === 'p') payHolder(k, q); else if (H && !H.closed) H.cash += q; else state.ownersCash = (state.ownersCash || 0) + q; // un actionnaire parti : sa famille hérite
    x.got = (x.got || 0) + q; state_ -= q;
  }
  const P = up && parentOf(e);
  if (P && state_ > 0) { P.cash += state_; txn(P, 'subs', state_, '', 0, e.name || 'filiale'); plAdd(P, 'subs', state_); bookAdd(P, 'subs', state_); return 0; }
  return state_;
}
// ---------- La holding : une grande entreprise publique détient les petites (24 décembre 2026, décision de l'auteur) ----------
// Une petite paraît deux fois, dans la liste des entreprises et dans les actifs de la grande, mais sa valeur ne compte qu'une fois dans le patrimoine de l'État
const parentOf = e => e && e.parent && state.enterprises[e.parent] || null;
const subsOf = t => groupKeys().filter(k => state.enterprises[k].parent === t && publicSites(k).length);
const subsValue = t => subsOf(t).reduce((s, k) => s + Math.max(0, entValue(k).v) * stateShare(state.enterprises[k]), 0);
const canHold = () => liveEnts().filter(t => !state.enterprises[t].parent);
function setParent(t, to) {
  const e = state.enterprises[t]; if (!e || !isGroup(t)) return 'Seule une société à part peut entrer dans une autre.';
  if (!to) { delete e.parent; addLog(`${e.name} est de nouveau détenue directement par l’État.`); return null; }
  if (to === t || !state.enterprises[to] || state.enterprises[to].parent || subsOf(t).length) return 'Cette entreprise ne peut pas la détenir.';
  e.parent = to; holdApply(to, t); addLog(`${ENTERPRISES[to].name} détient désormais ${e.name} : ses dividendes lui reviennent.`); return null;
}
// Retirer de l'argent d'une caisse : toute l'année, sans descendre sous un mois de charges. Une entreprise endettée rembourse d'abord.
const entFloor = t => (entChargesMonth(t) || 0) * RESTR.keepMonths;
const entFreeCash = t => Math.max(0, Math.floor(state.enterprises[t].cash - entFloor(t)));
function withdrawCash(t, v, force = false) {
  const e = state.enterprises[t]; if (!e) return 'Cette entreprise n’existe plus.';
  v = Math.min(Math.round(v), entFreeCash(t)); if (!(v >= 1)) return 'Rien à retirer : sa caisse ne garde que son mois de charges.';
  const debt = Math.min(v, Math.max(0, e.advance || 0)), rest = v - debt;
  if (!force && rest > 0 && e.cash - v < (entChargesMonth(t) || 0) * IDLE_CASH_MONTHS - 1) { const no = voiceBlocks(t, { kind: 'take', v }); if (no) return no; }
  e.cash -= v; txn(e, 'advback', -debt, '', 0, 'Trésor'); txn(e, 'div', -rest, '', 0, 'retrait du Trésor');
  if (debt > 0) { e.advance -= debt; flow('advanceRepaid', debt); }
  if (rest > 0) { e.dividends += rest; plAdd(e, 'dividends', rest); flow('dividends', shareOut(e, rest)); }
  (e.takes = e.takes || []).unshift({ day: state.day, v, debt }); e.takes.length = Math.min(e.takes.length, 20);
  addLog(`${ENTERPRISES[t].name} : ${fmt(v)} retirés de sa caisse${debt > 0 ? `, dont ${fmt(Math.round(debt))} en remboursement de sa dette` : ''}.`);
  recordChoice('Entreprises publiques', `retrait de caisse : ${ENTERPRISES[t].name}`, `${fmt(v)} versés au Trésor`);
  return null;
}
// Ce qu'une entreprise a versé chaque année, et sous quel taux : la mémoire des choix passés
function noteDividend(e, v) { const y = dateOf(Math.max(0, state.day - 8)).getUTCFullYear(), H = e.divHist = e.divHist || []; let r = H[0]; if (!r || r.y !== y) { H.unshift(r = { y, v: 0, made: 0 }); H.length = Math.min(H.length, 40); } r.v += v; r.rate = divRateOf(e); return r; }

// ---------- La restructuration : le diagnostic ----------
const entResultMonth = e => { const H = (e.marginHist || []).slice(0, 3); return H.length ? H.reduce((t, v) => t + v, 0) / H.length : 0; };
const entLosing = t => { const e = state.enterprises[t]; return (e.lossWeeks || 0) >= ENTERPRISE.lossWeeks && entResultMonth(e) <= -RESTR.minLoss && publicSites(t).some(f => !f.ruin); };
const lossEnts = () => Object.keys(state.enterprises).filter(entLosing);
const entIndebted = t => { const c = entChargesMonth(t), e = state.enterprises[t]; return c > 0 && (e.advance || 0) > c * 12 && publicSites(t).some(f => !f.ruin); };
// Ce qui pèse, par mois, et de quelle nature : la gestion, le marché ou le lieu
function restrDiag(t) {
  const S = publicSites(t).filter(f => !f.ruin).map(f => ({ f, r: siteResult(f) })).filter(x => x.r), sum = k => S.reduce((a, x) => a + x.r[k], 0);
  if (!S.length) return null;
  const e = state.enterprises[t], made = sum('made'), D = { t, S, made, wages: sum('wages'), idle: sum('idle'), inputs: sum('inputs'), transport: sum('transport'), wear: sum('wear'), amort: sum('amort'), cost: sum('cost') };
  D.net = made - D.cost;
  // la production normale des ouvriers payés, au rendement de base ; et la valeur de ce qui dort en stock
  const norm = S.reduce((a, { f }) => a + siteOutputMonth(FACILITIES[f.type], f.workers) * marketPrice(siteGood(f)), 0); D.perf = norm > 1 ? made / norm : null;
  D.unsold = Object.entries(e.unsold).reduce((a, [g, q]) => a + Math.max(0, q) * marketPrice(g), 0); D.stockMonths = made > 1 ? D.unsold / made : D.unsold > 1 ? 99 : 0;
  D.brakes = Object.entries(S.flatMap(({ f }) => f.blockers).reduce((o, b) => { const k = b.split(/ ?[:(]/)[0]; o[k] = (o[k] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
  const C = [];
  if (D.idle > 0.1 * D.wages && D.idle > 1) C.push({ k: 'idle', kind: 'gestion', v: D.idle, name: 'Des ouvriers payés sans travail', text: `${fmtP(D.idle / D.wages * 100)} % de la paie` });
  if (D.perf !== null && D.perf < RESTR.lowOutput && D.wages > 0.3 * made) C.push({ k: 'work', kind: 'gestion', v: D.wages * (1 - D.perf), name: 'Des ouvriers qui produisent peu', text: `${fmtP(D.perf * 100)} % de ce que produit une équipe ordinaire` });
  if (D.stockMonths > RESTR.stockMonths) C.push({ k: 'stock', kind: 'gestion', v: D.unsold / 12, name: 'Des produits qui dorment', text: `${D.stockMonths >= 24 ? 'plus de deux ans' : fmtP(D.stockMonths) + ' mois'} de production en stock` });
  if (made > 1 && D.inputs > RESTR.inputShare * made) C.push({ k: 'inputs', kind: 'gestion', v: D.inputs - RESTR.inputShare * made, name: 'Des intrants trop chers', text: `${fmtP(D.inputs / made * 100)} % de ce qu’elle produit` });
  if (made > 1 && D.transport > RESTR.haulShare * made) C.push({ k: 'haul', kind: 'lieu', v: D.transport, name: 'Un transport trop long', text: `${fmtP(D.transport / made * 100)} % de ce qu’elle produit` });
  if (D.net < 0 && !C.length) C.push({ k: 'price', kind: 'marché', v: -D.net, name: 'Un prix trop bas', text: 'ses charges sont normales, le prix ne les paie pas' });
  D.causes = C.sort((a, b) => b.v - a.v);
  D.verdict = !C.length ? 'saine' : D.causes[0].kind;
  D.bad = S.filter(x => x.r.net < 0 && x.r.wages > 1 && x.r.made < x.r.cost - x.r.amort && x.r.weeks >= 13).sort((a, b) => a.r.net - b.r.net); D.good = S.filter(x => x.r.net > 0);
  return D;
}
// Qui, dans le pays, fournit les intrants d'un site public depuis le même district (pour réunir les deux maillons d'une chaîne)
function chainPartners(t) {
  const out = [];
  for (const f of publicSites(t).filter(x => !x.ruin)) for (const g of Object.keys(inputsOf(FACILITIES[f.type], f))) for (const s of state.facilities) if (!s.firm && !s.ruin && entKeyOf(s) !== t && siteGoods(s).includes(g) && siteDistrictKey(s) === siteDistrictKey(f)) out.push({ f, s, g });
  return out;
}
// ---------- La restructuration : les mesures ----------
// Chaque mesure : ce qu'elle change, ce qu'elle rapporte par mois (gain), ce que le ministre en dit (say), et ce qui se passe quand on signe (run)
function restrMeasures(t, D = restrDiag(t)) {
  const e = state.enterprises[t], out = [], has = k => D && D.causes.some(c => c.k === k), name = ENTERPRISES[t].name; if (!D) return out;
  const sold = (e.soldHist || []).reduce((a, w) => a + Object.entries(w).reduce((s, [g, q]) => s + q * marketPrice(g), 0), 0) / Math.max(1, (e.soldHist || []).length) * WEEKS_PER_MONTH, r = D.made > 1 ? clamp(sold / D.made, 0.3, 1) : 1;
  const bad = new Set(D.bad.map(x => x.f.id)), live = bad.size === D.S.length ? D.S : D.S.filter(x => !bad.has(x.f.id)); // si tous perdent, on les garde tous à l'étude
  const idleSites = live.filter(({ f, r: k }) => (f.wanted.N || 0) > 2 && (k.idle > 0.1 * k.wages || (has('stock') && r < 0.85)));
  if (idleSites.length && fxS('entDoctrine') !== 'mixte') {
    const cut = idleSites.map(({ f, r: k }) => ({ f, n: Math.max(staffMin(f), 2, Math.ceil((f.wanted.N || 0) * Math.min(1 - k.idle / Math.max(1, k.wages), has('stock') ? r : 1))) })).filter(x => x.n < x.f.wanted.N), men = cut.reduce((a, x) => a + x.f.wanted.N - x.n, 0);
    if (men >= 1) out.push({ id: 'staff', on: true, gain: men * WAGES.N, label: `Garder l’équipe qu’il faut : ${fmtP(men)} ouvriers de moins`, text: 'Le reste suffit à ce qui se vend. L’effectif suivra ensuite les ventes tout seul.', say: unemploymentRate() > 0.08 ? 'Ils iront grossir les chômeurs, et ils le sauront.' : 'Ils trouveront du travail ailleurs.', run: () => { for (const x of cut) { setSitesStaff([x.f.id], x.n); x.f.staffMode = 'auto'; } return null; } });
  }
  if (has('stock') && live.length) out.push({ id: 'pause', on: false, gain: D.wages * RESTR.pauseShare, label: `Vendre le stock d’abord : ${fmt(ENTERPRISE.reduceWeeks)} semaines d’arrêt`, text: 'Les ouvriers ne sont plus payés : d’autres employeurs peuvent les prendre. À la reprise, l’entreprise réembauche au prix du jour. D’ici là, elle ne vend que ce qu’elle a déjà.', say: 'Trois mois sans paie. Les familles se serreront.', run: () => { for (const { f } of live) if (f.type !== 'ranch') f.reducedUntil = state.day + ENTERPRISE.reduceWeeks * 7; return null; } });
  { const L = live.filter(({ f }) => adoptableTechs(f).length), techs = [...new Set(L.flatMap(({ f }) => adoptableTechs(f)))];
    if (L.length) out.push({ id: 'modern', on: has('work') || has('inputs'), gain: null, label: `Moderniser ${fmt(L.length)} site${L.length > 1 ? 's' : ''}`, text: `${techs.slice(0, 3).map(k => TECHS[k].name).join(', ')}. Payé par sa caisse.`, say: 'C’est là qu’on gagne pour de bon : la même équipe, plus de sacs.', run: () => { let err = null; for (const ty of new Set(L.map(({ f }) => entKeyOf(f)))) err = modernize(ty, L.map(({ f }) => f.id)) || err; return err; } }); }
  { const P = chainPartners(t), k = P.length && P.slice().sort((a, b) => (siteResult(b.s) || { made: 0 }).made - (siteResult(a.s) || { made: 0 }).made)[0];
    if (k) { const q = siteOutputMonth(FACILITIES[k.f.type], k.f.workers) * (inputsOf(FACILITIES[k.f.type], k.f)[k.g] || 0), c = siteCostSummary(k.s), g = c && c.unitVariable ? Math.max(0, marketPrice(k.g) - c.unitVariable) * q : 0;
      out.push({ id: 'chain', on: has('inputs'), gain: g, label: `Réunir la chaîne : ${FACILITIES[k.s.type].name.toLowerCase()} et ${FACILITIES[k.f.type].name.toLowerCase()}`, text: `Les deux sites entrent dans une même société. Ce que l’un fait pour l’autre (${GOODS[k.g].name.toLowerCase()}) passe à prix coûtant, sans commission.`, say: 'Le fournisseur est à côté, et il nous vend au prix fort. Autant être de la même maison.',
        run: () => { const inG = [k.f, k.s].map(entKeyOf).find(isGroup); return inG ? joinSites([k.f, k.s].filter(x => entKeyOf(x) !== inG).map(x => x.id), inG) : createGroup([k.f.id, k.s.id]); } }); } }
  if (D.bad.length) { const G = D.bad.filter(x => !(siteGood(x.f) === 'food' && state.hh && state.hh.coverage < 0.95)), men = G.reduce((a, x) => a + Object.values(x.f.workers).reduce((s, n) => s + n, 0), 0);
    if (G.length) out.push({ id: 'close', on: G.length < D.S.length, gain: G.reduce((a, x) => a + (x.r.cost - x.r.amort - x.r.made), 0), cost: G.length * DEMOLITION.cost, label: `Fermer ${G.length > 1 ? `les ${fmt(G.length)} mauvais sites` : 'le mauvais site'}`, text: `${G.slice(0, 3).map(x => facilityName(x.f)).join(', ')}${G.length > 3 ? '…' : ''}. ${fmtP(men)} ouvriers à recaser.`, say: G.length === D.S.length ? `Alors il ne reste rien de ${name}.` : 'Ils ne couvrent même pas leur paie. Les bons sites payent pour eux.', run: () => { let err = null; for (const x of G) err = demolishBuilding('site', x.f.id) || err; return err; } }); }
  { const z = officeTakes(t)[0]; if (z) out.push({ id: 'office', on: false, gain: z.loss, label: `Céder à l’Office de construction : ${fmt(z.ids.length)} site${z.ids.length > 1 ? 's' : ''}`, text: `L’Office use de ${GOODS[z.g].name.toLowerCase()} et la paie au marché : il l’aurait à prix coûtant, et ces sites un client sûr.`, say: 'Nous perdons un métier, il gagne un fournisseur.', run: () => officeTake(z) }); }
  { const v = Math.min(Math.round(e.lossCash || 0), entLinked(t, 'opex') ? Math.max(0, envRoom('ent', true)) : 0);
    if (v >= 50) out.push({ id: 'aid', on: false, gain: null, cost: v, label: `Payer ses pertes : ${fmt(v)}`, text: `Pris sur le budget voté pour les entreprises publiques. Cela ne corrige rien, cela donne du temps.${isMixed(e) ? ' L’État reçoit des actions neuves.' : ''}`, say: 'Sans autre mesure, je reviendrai vous voir dans six mois.', run: () => { if (v > envRoom('ent', true)) return NO_CAPITAL; stateBrings(t, v); e.cash += v; e.subsidies = (e.subsidies || 0) + v; state.pendingSubsidies += v; noteEntCap(t, 'subsidy', v); state.tres.ws = (state.tres.ws || 0) + v; return null; } }); }
  return out;
}
function runRestr(t, ids) {
  const D = restrDiag(t), M = restrMeasures(t, D).filter(m => ids.includes(m.id)); if (!M.length) return 'Choisissez au moins une mesure.';
  const e = state.enterprises[t], before = entResultMonth(e), done = [], err = [];
  for (const m of M) { const x = m.run(); if (x) err.push(x); else done.push(m.label); }
  if (!done.length) return err[0];
  noteRestr(t, done, before);
  return err.length ? `Une mesure n’a pas pu partir : ${err[0]}` : null;
}
function noteRestr(t, done, before = entResultMonth(state.enterprises[t])) {
  const e = state.enterprises[t]; if (!e) return;
  const R = e.restr && state.day - e.restr.day < 2 ? e.restr : (e.restr = { day: state.day, before, done: [], due: state.day + RESTR.reviewDays });
  R.done.push(...done); e.lossWeeks = 0; e.lossCash = 0;
  (e.restrHist = e.restrHist || []).unshift(R); e.restrHist = [...new Set(e.restrHist)].slice(0, 8);
  addLog(`${ENTERPRISES[t].name} : restructuration lancée (${done.join(' ; ')}). Jugement le ${shortDate(R.due)}.`);
  recordChoice('Entreprises publiques', `restructuration : ${ENTERPRISES[t].name}`, done.join(' ; '));
}

// ---------- Apurer une dette ----------
// La dette d'une entreprise envers le Trésor s'éteint de trois façons : sa caisse, une levée publique (l'argent revient au Trésor, la créance devient du capital), une ouverture de capital
function clearDebtCash(t) {
  const e = state.enterprises[t], v = Math.min(e.advance || 0, entFreeCash(t)); if (!(v >= 1)) return 'Sa caisse ne dépasse pas son mois de charges.';
  e.cash -= v; txn(e, 'advback', -v, '', 0, 'Trésor'); e.advance -= v; flow('advanceRepaid', v); addLog(`${ENTERPRISES[t].name} rembourse ${fmt(Math.round(v))} au Trésor.`); return null;
}
const clearDebtLevy = t => { const a = Math.ceil((state.enterprises[t].advance || 0) / 500) * 500; return a < 500 ? 'Cette dette est trop petite pour une levée.' : launchLevy(a, 5, 'debt:' + t); };
function levyClears(L, got) {
  const t = L.use.slice(5), e = state.enterprises[t]; if (!e) return;
  const v = Math.min(got, e.advance || 0); stateBrings(t, v); e.advance -= v; e.capital = (e.capital || 0) + v; L.settled = true;
  addLog(`${ENTERPRISES[t].name} : ${fmt(Math.round(v))} de dette effacés. Le Trésor a retrouvé son argent, il devra le rendre à ceux qui ont souscrit.`);
}

// ---------- L'ouverture du capital ----------
const bookValueOf = t => { if (!state.books) state.books = { base: {}, carts: [] }; const F = bookFigures(t, state.books, state.day); return F.assets.reduce((s, a) => s + assetNet(a, state.day), 0) + F.stock + F.cash - F.advance; };
// La valeur : le bénéfice d'un an fois le multiple du secteur ; en perte ou avant un an, ce que valent les murs, les stocks et la caisse, moins la dette
function entValue(t) {
  const e = state.enterprises[t], H = e.marginHist || [], year = H.length >= 12 ? H.slice(0, 12).reduce((s, v) => s + v, 0) : null, per = SHARES.per[mainType(t)] || SHARES.per.other;
  const kids = subsValue(t) - epOwes(e); // les filiales qu'elle détient, moins ce qu'elle doit à l'Épargne
  return year > 0 ? { v: kids + year * (1 - state.corporateTaxRate) * per, year: year * (1 - state.corporateTaxRate), per } : { v: kids + Math.max(0, bookValueOf(t)), year, per: null }; // en perte, aucun impôt
}
const sharesOf = e => e.shares || (e.shares = { total: SHARES.count, h: {} });
const shareOps = () => state.shareOps || (state.shareOps = []);
const shareOpOf = t => shareOps().find(o => o.t === t && !o.closed);
// kind : 'raise' (des actions neuves, l'argent va à l'entreprise) ou 'sale' (l'État vend les siennes, l'argent va au Trésor)
function shareBlock(t, pct, kind) {
  const e = state.enterprises[t]; if (!e) return 'Cette entreprise n’existe plus.';
  if (shareOpOf(t)) return 'Une ouverture est déjà en cours.';
  const V = entValue(t); if (V.v < SHARES.minValue) return 'Elle doit plus qu’elle ne possède : personne n’achètera ses actions. Réglez d’abord sa dette, ou sortez ses bons sites.';
  const left = kind === 'raise' ? stateShare(e) * (1 - pct) : stateShare(e) - pct;
  return left < SHARES.stateMin - 1e-9 ? `L’État garde au moins ${fmtP(SHARES.stateMin * 100)} % des actions.` : null;
}
function openShares(t, pct, kind) {
  const err = shareBlock(t, pct, kind); if (err) return err;
  const V = entValue(t), e = state.enterprises[t]; sharesOf(e);
  shareOps().push({ id: state.nextId++, t, kind, pct, value: V.v, per: V.per, day: state.day, offersDay: state.day + SHARES.announceDays, closes: state.day + SHARES.announceDays + SHARES.offerDays, offers: null });
  addLog(`${ENTERPRISES[t].name} ouvre son capital : ${fmtP(pct * 100)} % des actions, sur une valeur de ${fmt(Math.round(V.v))}. Les offres se font du ${shortDate(state.day + SHARES.announceDays)} au ${shortDate(state.day + SHARES.announceDays + SHARES.offerDays)}.`);
  recordChoice('Entreprises publiques', `ouverture du capital : ${ENTERPRISES[t].name}`, `${fmtP(pct * 100)} % des actions ${kind === 'raise' ? 'neuves' : 'de l’État'}`);
  return null;
}
// Qui a de l'argent qui dort : les commerçants, les sociétés privées, les familles des propriétaires
function shareBuyers() {
  const out = [];
  for (const x of state.merchants || []) out.push({ k: 'm:' + x.id, name: x.name, who: 'commerçant', free: (x.cash - ((x.shops || 0) + (x.homes || 0)) * MERCHANTS.startCapital - (x.depots || 0) * MERCHANTS.depotCapital) * SHARES.idle });
  for (const x of state.firms || []) if (!x.closed) out.push({ k: 'f:' + x.id, name: x.name, who: 'société privée', free: (x.cash - 2 * protectedCash(x)) * SHARES.idle });
  for (const p of patrons()) if (!p.atelier && !p.country) out.push({ k: 'p:' + p.id, name: p.L.name, who: PATRONS.amb[p.amb].name.toLowerCase(), free: p.purse * (p.amb === 'fin' ? 0.8 : 0.3) });
  return out.filter(b => b.free >= SHARES.minBuy);
}
// Le prix que chacun accepte : une entreprise en bénéfice se vend à sa valeur ou un peu plus ; une entreprise en perte n'attire presque personne
function shareOffers(op) {
  const r = makeRng(state.seed * 311 + op.id), e = state.enterprises[op.t], fine = entResultMonth(e) > 0, hurt = state.holdersHurt && state.day - state.holdersHurt < SHARES.hurtYears * 365 ? SHARES.hurt : 0, L = [];
  for (const b of shareBuyers()) { const k = (fine ? 0.97 + 0.18 * r() : 0.6 + 0.45 * r()) - hurt; if (k < 1) { op.low = (op.low || 0) + 1; continue; } const p = Math.min(SHARES.buyerMax, op.pct, b.free / shareCost(op, 1, k)); if (p >= 0.01) L.push({ name: b.name, who: b.who, w: b.k, k, p: Math.floor(p * 100) / 100 }); }
  return L.sort((a, b) => b.k - a.k);
}
// Ce que coûte une part p du capital final, au prix k fois la valeur : pour des actions neuves, la valeur comprend l'argent apporté
const shareCost = (op, p, k) => op.value * k * p / (op.kind === 'raise' ? 1 - op.pct : 1);
function takeOffer(op, i) {
  const o = op.offers[i], e = state.enterprises[op.t]; if (!e || !o || o.taken) return null;
  const v = shareCost(op, o.p, o.k), [w, id] = o.w.split(':'), S = sharesOf(e), H = w === 'm' ? (state.merchants || []).find(m => String(m.id) === id) : w === 'f' ? firmById(Number(id)) : null;
  if (w === 'p' ? !patronById(id) || patronById(id).purse < v : w === 'o' ? (state.ownersCash || 0) < v : !H || H.closed || H.cash < v) return `${o.name} n’a plus l’argent.`;
  if (w === 'p') patronById(id).purse -= v; else if (w === 'o') state.ownersCash -= v; else H.cash -= v;
  const n = Math.round(op.kind === 'raise' ? op.base * o.p / (1 - op.pct) : S.total * o.p), h = S.h[o.w] = S.h[o.w] || { n: 0, name: o.name, paid: 0 };
  h.n += n; h.paid += v; h.since = h.since ?? state.day; if (op.kind === 'raise') S.total += n;
  o.taken = true; op.got = (op.got || 0) + v;
  if (op.kind === 'raise') {
    e.cash += v; txn(e, 'recap', v, '', 0, 'actions vendues'); e.capital = (e.capital || 0) + v; plAdd(e, 'issue', v);
    const pay = Math.min(e.advance || 0, v); if (pay > 0) { e.cash -= pay; txn(e, 'advback', -pay, '', 0, 'Trésor'); e.advance -= pay; flow('advanceRepaid', pay); }
  } else { state.treasury += v; state.wk.shares = (state.wk.shares || 0) + v; }
  addLog(`${o.name} achète ${fmtP(o.p * 100)} % de ${ENTERPRISES[op.t].name} pour ${fmt(Math.round(v))}.`);
  return null;
}
function sharesWeek() {
  for (const t in state.enterprises) { const e = state.enterprises[t], o = e.oppose; if (o && (state.day - o.day > SHARES.opposeDays || !hasVoice(e) || (o.kind === 'close' && !facilityById(o.id)))) { delete e.oppose; if (state.day - o.day > SHARES.opposeDays) addLog(`${ENTERPRISES[t].name} : sans réponse aux actionnaires, l’ordre est abandonné.`); } }
  for (const op of shareOps()) {
    if (op.closed) continue;
    if (!state.enterprises[op.t]) { op.closed = 'gone'; continue; }
    if (!op.offers && state.day >= op.closes) {
      op.offers = shareOffers(op); op.base = sharesOf(state.enterprises[op.t]).total;
      if (!op.offers.length) { op.closed = 'none'; addLog(`${ENTERPRISES[op.t].name} : personne n’a offert le prix demandé${op.low ? ` (${fmt(op.low)} offre${op.low > 1 ? 's' : ''} plus basse${op.low > 1 ? 's' : ''})` : ''}. Le capital reste fermé.`); }
    } else if (op.offers && state.day > op.closes + SHARES.decideDays) op.closed = 'late';
  }
  if (shareOps().length > 30) state.shareOps = shareOps().slice(-30);
}

// ---------- Au parapheur ----------
Object.assign(AFFAIRS, {
  restr: {
    subject: 'output', ministry: 'holdings', with: 'finance', sort: () => 'pros',
    check() { return [...new Set([...lossEnts(), ...Object.keys(state.enterprises).filter(entIndebted)])].filter(t => { const R = state.enterprises[t].restr; return !R || state.day >= R.due; }).map(t => { const e = state.enterprises[t], D = restrDiag(t); return D && { key: 'restr:' + t, prio: 62, v: Math.round(-entResultMonth(e)), d: { e: ENTERPRISES[t].name, l: fmt(Math.round(Math.abs(entResultMonth(e)))), a: fmt(Math.round(e.advance || 0)), debt: !entLosing(t) } }; }).filter(Boolean); },
    title: a => `${a.d.e} : à restructurer`,
    open: ['six mois de pertes, {l} chaque mois. {e} : avant de payer encore, j’ai regardé comment la maison est tenue.', 'j’ai passé la semaine dans des livres qui font mal. {e} : {l} de perte par mois, et cette perte a des causes.', 'on ne sauve pas une maison en lui jetant de l’argent. {e} perd {l} par mois ; voici pourquoi.'],
    openOf(a, i) { return a.d.debt ? 'une dette de {a} envers le Trésor, plus d’un an de charges. {e} : je suis allé voir d’où elle vient.' : AFFAIRS.restr.open[i % 3]; },
    cause(a) { const D = restrDiag(a.key.split(':')[1]); if (!D) return ''; const V = { gestion: 'C’est une affaire de gestion : elle se corrige.', marché: 'La gestion n’est pas en cause : le prix est trop bas pour ce que coûte l’unité.', lieu: 'Le mal vient du lieu : ses sites sont trop loin.', saine: 'Je ne trouve pas de faute : la dette vient du passé.' }; return `${D.causes.slice(0, 3).map(c => `${c.name} : ${c.text}.`).join(' ')}${D.brakes.length ? ` Ce qui freine ses sites : ${D.brakes.join(', ')}.` : ''} ${V[D.verdict]}`; },
    worse: true, after: () => [['Si vous classez cette pièce', 'la perte continue, et sa caisse vide arrête la paie']],
    options(a) { const t = a.key.split(':')[1], M = restrMeasures(t); return M.map(m => ({ id: m.id, label: m.label, on: m.on, cost: m.cost, month: m.gain ? -m.gain : undefined, monthBy: 'l’entreprise', when: 'Dès la signature', text: `${m.text} « ${m.say} »`, run: () => { const b = entResultMonth(state.enterprises[t]), x = m.run(); if (!x) noteRestr(t, [m.label], b); return x; } })); },
  },
  restrReview: {
    subject: 'output', ministry: 'holdings', sort: () => 'pros',
    check() { return Object.keys(state.enterprises).filter(t => { const R = state.enterprises[t].restr; return R && !R.seen && state.day >= R.due; }).map(t => { const e = state.enterprises[t], now = Math.round(entResultMonth(e)); return { key: `restrReview:${t}:${e.restr.day}`, prio: 50, v: now, d: { e: ENTERPRISES[t].name, b: fmtSigned(Math.round(e.restr.before)) || '0', n: fmtSigned(now) || '0', ok: now > 0 } }; }); },
    title: a => a.d.ok ? `${a.d.e} : redressement réussi` : `${a.d.e} : le redressement ne suffit pas`,
    open: ['six mois ont passé. {e} : {b} par mois quand vous avez signé, {n} aujourd’hui.'],
    cause(a) { const t = a.key.split(':')[1], e = state.enterprises[t]; return e && e.restr ? `Ce qui a été fait : ${e.restr.done.join(' ; ')}.` : ''; },
    after: a => a.d.ok ? [['Ensuite', 'le dividende revient, si la dette est payée']] : [['Ensuite', 'une nouvelle pièce suivra si la perte dure']],
    options(a) { const t = a.key.split(':')[1], e = state.enterprises[t]; if (!e || !e.restr) return []; const end = () => { e.restr.seen = true; return null; };
      return [{ id: 'ok', x: 'way', on: true, label: a.d.ok ? 'Clore la restructuration' : 'Laisser encore du temps', when: 'Maintenant', text: a.d.ok ? 'Le ministère revient au suivi ordinaire.' : 'On juge que le plan n’a pas fini de porter.', run: end }, ...(a.d.ok ? [] : [{ id: 'again', x: 'way', label: 'Rouvrir le dossier', when: 'Une pièce arrive cette semaine', text: 'Nouveau diagnostic, nouvelles mesures.', run: () => { end(); e.restr.due = state.day; e.lossWeeks = ENTERPRISE.lossWeeks; return null; } }])]; },
  },
  shares: {
    subject: 'treasury', ministry: 'finance', with: 'holdings', sort: () => 'budget',
    check() { return shareOps().filter(o => o.offers && o.offers.length && !o.closed).map(o => ({ key: 'shares:' + o.id, prio: 70, v: o.offers.length, d: { e: (ENTERPRISES[o.t] || {}).name, n: o.offers.length > 1 ? `${fmtP(o.offers.length)} acheteurs se sont présentés` : 'Un seul acheteur s’est présenté', p: fmtP(o.pct * 100), w: fmt(Math.round(o.value)) } })); },
    title: a => `${a.d.e} : les offres sont là`,
    open: ['le délai est passé. {e} : {p} % des actions à prendre, sur une valeur de {w}. {n}.', 'les plis sont ouverts. {e} vaut {w} sur le papier, et nous en offrons {p} %. {n}.'],
    cause: () => 'Aucune offre n’est sous le prix annoncé. Vous choisissez qui entre, et vous pouvez n’en prendre qu’une partie.',
    after: () => [['Sans réponse d’ici deux mois', 'les offres tombent, le capital reste fermé']],
    options(a) { const op = shareOps().find(o => 'shares:' + o.id === a.key); if (!op) return []; let left = op.pct + 1e-9;
      return op.offers.map((o, i) => { const on = o.p <= left; if (on) left -= o.p; return { id: 'o' + i, label: `${o.name} : ${fmtP(o.p * 100)} % pour ${fmt(Math.round(shareCost(op, o.p, o.k)))}`, on, when: 'Payé à la signature', text: `${o.who.charAt(0).toUpperCase() + o.who.slice(1)}. ${o.k > 1.005 ? `Il paie ${fmtP((o.k - 1) * 100)} % de plus que le prix annoncé. ` : ''}Il touchera sa part de chaque dividende.`, run: () => { op.closed = 'done'; const sold = op.offers.filter(x => x.taken).reduce((s, x) => s + x.p, 0); return sold + o.p > op.pct + 1e-6 ? `Il ne reste pas assez d’actions pour ${o.name}.` : takeOffer(op, i); } }; }); },
  },
  // Les actionnaires d'une société mixte s'opposent à un ordre du Gouverneur
  holders: {
    subject: 'output', ministry: 'holdings', with: 'finance', sort: () => 'budget',
    check() { return Object.keys(state.enterprises).filter(t => { const e = state.enterprises[t]; return e.oppose && hasVoice(e); }).map(t => { const e = state.enterprises[t], o = e.oppose, f = o.kind === 'close' && facilityById(o.id), H = Object.values(e.shares.h).sort((a, b) => b.n - a.n), who = H[0] ? H[0].name : 'Les actionnaires'; if (o.kind === 'close' && !f) return null;
      return { key: `holders:${t}:${o.day}`, prio: 72, v: Math.round(outShare(e) * 100), d: { e: ENTERPRISES[t].name, p: fmtP(outShare(e) * 100), who, what: f ? `fermer le site « ${facilityName(f)} »` : `retirer ${fmt(Math.round(o.v))} de sa caisse` } }; }).filter(Boolean); },
    title: a => `${a.d.e} : les actionnaires s’opposent`,
    open: ['vous vouliez {what}. {who} est venu avec les autres actionnaires, qui tiennent {p} % : ils disent non.', '{who} parle pour {p} % des actions, et refuse de vous voir {what}. Ils ont payé pour avoir leur mot à dire.'],
    cause(a) { const t = a.key.split(':')[1], e = state.enterprises[t], o = e && e.oppose; if (!o) return ''; if (o.kind === 'take') return `Il resterait ${fmt(Math.max(0, Math.round(e.cash - o.v)))} en caisse, moins de ${fmtP(IDLE_CASH_MONTHS)} mois de charges. Au premier mauvais mois, la paie manque.`; const r = siteResult(facilityById(o.id)); return r ? `Ce site laisse ${fmt(Math.round(r.net + r.amort))} par mois à la maison, une fois la paie et les achats réglés.` : ''; },
    after: () => [['Sans réponse d’ici deux mois', 'votre ordre est abandonné']],
    options(a) { const t = a.key.split(':')[1], e = state.enterprises[t], o = e && e.oppose; if (!o) return []; const end = () => { delete e.oppose; return null; };
      const force = { id: 'force', x: 'way', label: 'Passer outre', when: 'Tout de suite', text: `Pendant ${fmtP(SHARES.hurtYears)} ans, ceux qui achètent des actions de l’État offriront ${fmtP(SHARES.hurt * 100)} % de moins. Le siège du Commerce ne l’oubliera pas.`, run: () => { const x = o.kind === 'take' ? withdrawCash(t, o.v, true) : demolishBuilding('site', o.id, true); if (x) return x; state.holdersHurt = state.day; seatRel('commerce', -5); return end(); } };
      const drop = { id: 'drop', x: 'way', label: 'Renoncer', when: 'Maintenant', text: 'Rien ne change.', run: end };
      if (o.kind === 'take') { const v = Math.floor(Math.min(entFreeCash(t), e.cash - (entChargesMonth(t) || 0) * IDLE_CASH_MONTHS)); return [...(v >= 1 ? [{ id: 'less', x: 'way', on: true, label: `Retirer ${fmt(v)} seulement`, when: 'Tout de suite', text: `La caisse garde ${fmtP(IDLE_CASH_MONTHS)} mois de charges : ils sont d’accord.`, run: () => withdrawCash(t, v) || end() }] : []), { ...drop, on: v < 1 }, force]; }
      const f = facilityById(o.id); if (!f) return []; const due = sitesValue(t, [f]) * outShare(e);
      return [{ id: 'pay', x: 'way', on: true, label: `Fermer et les payer : ${fmt(Math.round(due))}`, cost: due + DEMOLITION.cost, when: 'Tout de suite', text: 'Chacun reçoit sa part de ce que vaut le site.', run: () => { if (due + DEMOLITION.cost > roomNow()) return NO_CAPITAL; const x = demolishBuilding('site', o.id, true); if (x) return x; payHolders(e, due); return end(); } }, drop, force]; },
  },
  // La Bourse gagne plus que sa paie : son taux peut baisser (sim_bourse.js)
  exchangeRate: {
    subject: 'trade', ministry: 'commerce', sort: () => 'pros',
    check() { const X = exchange(), H = X.hist.slice(0, 12), c = H.reduce((t, r) => t + r.comm, 0), w = H.reduce((t, r) => t + r.wages, 0); return H.length >= 12 && w > 0 && c > w * BOURSE.richShare && X.rate > BOURSE.commissionMin + 1e-6 ? [{ prio: 34, v: Math.round(c / w * 100), d: { c: fmt(Math.round(c)), w: fmt(Math.round(w)), t: fmt(X.rate * 100) } }] : []; },
    title: () => 'Baisser la commission de la Bourse',
    open: ['la Bourse a touché {c} en un an et n’a dépensé que {w}. Ceux qui échangent paient plus que ce qu’elle coûte.', 'nos marchés grandissent : {c} de commissions pour {w} de paie. À {t} %, nous prenons trop.'],
    cause: () => 'La commission s’ajoute au prix de tout ce qui passe d’un producteur à un autre. Plus elle est basse, moins la chaîne coûte.',
    after: () => [['Si rien ne change', 'le surplus va au Trésor chaque 1er janvier']],
    options() { const X = exchange(), H = X.hist.slice(0, 12), c = H.reduce((t, r) => t + r.comm, 0), w = H.reduce((t, r) => t + r.wages, 0), to = Math.max(BOURSE.commissionMin, Math.ceil(X.rate * w / c * 1.15 * 1000) / 1000); return to < X.rate - 1e-6 ? [{ id: 'cut', on: true, label: `Commission à ${fmt(to * 100)} %`, when: 'Dès la prochaine livraison', month: c / 12 * (1 - to / X.rate), text: `Elle est à ${fmt(X.rate * 100)} %. La Bourse couvrirait encore sa paie.`, run: () => { setExchangeRate(to); return null; } }] : []; },
  },
});

// Partie antérieure (SAVE_VERSION 92) : un seul prélèvement désormais ; la Bourse a sa caisse et ses gens
function migrateParticipations() {
  state.dossiers = (state.dossiers || []).filter(d => d.type !== 'entLoss');
  delete state.lastPayouts; exchange();
  for (const e of Object.values(state.enterprises)) { delete e.turnHist; delete e.turnPrev; if ((state.day || 0) > 60) { e.lossWeeks = 0; e.lossCash = 0; } } // les semaines de perte d'avant oubliaient des ventes : on recompte
  if ((state.day || 0) > 30) addLog('Les entreprises publiques ne versent plus qu’un dividende, réglable une par une. La Bourse devient une institution : une direction par marché, payée par la commission (1 %).');
}
// L'argent qui dort : ce qu'une entreprise sans dette a de plus que trois mois de charges
const idleCashOf = t => { const e = state.enterprises[t], c = entChargesMonth(t) || 0; return (e.advance || 0) >= 1 ? 0 : Math.max(0, Math.floor(e.cash - Math.max(c * IDLE_CASH_MONTHS, entSafetyReserve(t)))); };
AFFAIRS.idleCash = {
  subject: 'treasury', ministry: 'holdings', with: 'finance', sort: () => 'pros',
  check() { const L = Object.keys(state.enterprises).map(t => ({ t, v: idleCashOf(t) })).filter(x => x.v >= 500), v = L.reduce((s, x) => s + x.v, 0); return v >= Math.max(3000, monthlyExpenses()) ? [{ prio: state.treasury < monthlyExpenses() * 2 ? 66 : 40, v, d: { v: fmt(Math.round(v)), n: fmt(L.length) } }] : []; },
  title: () => 'De l’argent dort dans vos entreprises',
  open: ['{v} attendent dans les caisses de vos entreprises, au-delà de trois mois de charges. Personne ne les réclame.', 'vos entreprises gagnent plus qu’elles ne dépensent : {v} de trop en caisse. Le dividende n’en prend qu’une part.'],
  cause: () => 'Cet argent peut agrandir leurs sites, payer vos chantiers ou rester là. Il ne travaille pas tout seul.',
  after: () => [['Si vous le laissez', 'il reste dans leurs caisses, et peut souscrire à vos levées']],
  options() { return Object.keys(state.enterprises).map(t => ({ t, v: idleCashOf(t) })).filter(x => x.v >= 500).sort((a, b) => b.v - a.v).slice(0, 5).map(x => ({ id: 'take:' + x.t, on: state.treasury < monthlyExpenses() * 3, label: `Retirer ${fmt(Math.round(x.v))} : ${ENTERPRISES[x.t].name}`, when: 'Cette semaine', text: `Il lui reste ${fmt(IDLE_CASH_MONTHS)} mois de charges.`, run: () => withdrawCash(x.t, x.v) })); },
};

// ---------- Les pactes de fournisseur (Charles, 26 décembre 2026) ----------
// Une maison publique (une entreprise de l'État, l'Office du logement, l'agence d'un programme) réserve au plus la moitié de ce que produit un fournisseur, au prix du marché.
// Il la sert avant les autres, et elle achète d'abord chez lui : elle est sûre de ses matériaux, lui de ses ventes. Deux entreprises publiques peuvent s'engager entre elles.
const pacts = () => (state.pacts || []).filter(k => k.until > state.day);
// Qui achète : l'agence derrière un chantier, sinon l'entreprise du site
const pactBuyer = f => { if (!f) return ''; if (f.kind === 'build') { const p = projectById(f.project), t = p && btpTop(p); return t && t.agency ? 'ag:' + t.agency : t && t.btp === OFFICE_ID ? 'a:' + OFFICE_ID : ''; } return f.kind || f.acct || f.atelier || f.snd || f.res || f.house ? '' : licKeyOf(f); };
const pactFirm = k => k.startsWith('firm:') ? firmById(Number(k.slice(5))) : null;
const pactName = k => { const [w, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)]; if (w === 'ag') return (agencyById(Number(id)) || { name: 'une agence fermée' }).name.replace('Un ensemble pour la région', 'Région'); if (w === 'firm') return (firmById(Number(id)) || { name: 'une société fermée' }).name; if (w === 'a') return (btpFirm(id) || { name: 'une entreprise fermée' }).name; const e = state.enterprises[id]; return (e && e.co && e.name) || (ENTERPRISES[id] || { name: id }).name; };
const makerOut = (k, g) => state.facilities.reduce((t, f) => t + (!f.ruin && siteGoods(f).includes(g) && licKeyOf(f) === k ? siteOut(f, g) : 0), 0) * WEEKS_PER_MONTH;
// Une société tenue par l'Office lui garde toute sa production ; un pacte signé, la moitié
const ownedBuyer = k => { const x = pactFirm(k), h = x && (x.sh || []).find(z => z.k.startsWith('ag:') && z.s > 0.5); return h ? h.k : ''; };
const pactVolume = k => makerOut(k.s, k.g) * k.share;
function pactBook() { // ce que chaque pacte peut encore signer cette semaine
  const M = new Map(); for (const k of pacts()) M.set(`${k.s}|${k.g}|${k.b}`, pactVolume(k));
  for (const x of state.firms || []) { if (x.closed || !(x.sh || []).some(h => h.k.startsWith('ag:'))) continue; const s = 'firm:' + x.id, b = ownedBuyer(s), g = b && FACILITIES[x.type] && FACILITIES[x.type].output; if (g) M.set(`${s}|${g}|${b}`, makerOut(s, g)); }
  if (M.size) for (const B of allBourses()) for (const c of B.contracts) { if (!(c.siteFrom > 0)) continue; const f = siteById(c.siteFrom), k = f && `${licKeyOf(f)}|${c.good}|${pactBuyer(siteById(c.siteTo))}`; if (M.has(k)) M.set(k, Math.max(0, M.get(k) - c.flowMonthly)); }
  return M;
}
const pactServed = k => allBourses().reduce((t, B) => t + B.contracts.reduce((s, c) => s + (c.good === k.g && c.siteFrom > 0 && licKeyOf(siteById(c.siteFrom) || {}) === k.s && pactBuyer(siteById(c.siteTo)) === k.b ? c.flowMonthly : 0), 0), 0);
// Ce qu'une maison publique consomme par mois, bien par bien
const agencyGoods = a => { const N = {}, add = (M, n = 1) => { for (const g in M || {}) if (worksGood(g) && M[g] > 0) N[g] = (N[g] || 0) + M[g] * n; }; for (const p of agencyProjects(a)) for (const g in p.materials || {}) if (worksGood(g)) N[g] = (N[g] || 0) + Math.max(0, siteLeft(p, g));
  if (a.kind === 'office') { add(PROJECTS.houseBlock.materials, planLeft(a) / PROG.house.places); for (const L of lotsLive(a)) add(PROJECTS[L.ren ? 'houseRenew' : 'houseBlock'].materials, Math.max(0, L.n - L.begun)); } else if (a.status === 'works') for (const R of a.rounds.slice(a.round, a.series ? undefined : a.round + 1)) for (const it of R.items) if (it.t === 'p' && !it.p && !it.done) add(PROJECTS[it.type].materials);
  const left = Math.max(4, a.kind === 'office' ? calLeft((a.plan || {}).cal) : calLeft(a.cal)); for (const g in N) N[g] /= left; return N; };
function pactNeeds(b) { if (b.startsWith('ag:')) { const a = agencyById(Number(b.slice(3))); return a ? agencyGoods(a) : {}; } if (b === 'a:' + OFFICE_ID) return officeNeeds(); const N = {}; for (const f of state.facilities) if (!f.ruin && licKeyOf(f) === b) for (const s of demandSpecs(f)) if (s.kind === 'inputs') N[s.g] = (N[s.g] || 0) + s.flowMonthly; return N; }
const pactBuyers = () => [...agencies().filter(a => a.kind === 'office' || a.status === 'works').map(a => 'ag:' + a.id), ...new Set(state.facilities.filter(f => !f.ruin && !f.firm).map(licKeyOf))];
// Pourquoi une société privée refuse : elle sert déjà ses associés ou son propre groupe
function pactNo(k, g) { const x = pactFirm(k); if (!x) return ''; if (ownedBuyer(k)) return 'elle travaille déjà pour l’Office'; if (jvMembers(x)) return 'elle sert d’abord ses associés'; const p = patronById(x.boss); return p && firmsOf(p).some(z => z !== x && siteOfFirm(z) && inputsOf(FACILITIES[z.type])[g]) ? 'son groupe garde sa production pour lui' : ''; }
function pactSellers(b, g) {
  const M = new Map(); for (const f of state.facilities) { if (f.ruin || !siteGoods(f).includes(g)) continue; const k = licKeyOf(f); if (k !== b) M.set(k, (M.get(k) || 0) + siteOut(f, g) * WEEKS_PER_MONTH); }
  return [...M].filter(([k, q]) => q > 0.5 && !pacts().some(z => z.s === k && z.g === g)).map(([k, q]) => ({ k, q, no: pactNo(k, g) })).sort((a, c) => !!a.no - !!c.no || c.q - a.q);
}
// Ce que nos maisons cherchent, et qui peut le leur garantir : un fournisseur par bien
function pactWants(only = null) {
  const out = []; for (const b of only || pactBuyers()) { const N = pactNeeds(b); for (const g in N) { if (!(N[g] > 0.5)) continue; const made = localOutput(g) * WEEKS_PER_MONTH; if (!(made > 0.5) || N[g] < made * PROG.pact.floor) continue; const have = pacts().filter(k => k.b === b && k.g === g).reduce((t, k) => t + pactVolume(k), 0) + [...pactBookOwned(b, g)].reduce((t, v) => t + v, 0); if (have >= N[g] * 0.9) continue; const S = pactSellers(b, g).filter(s => !s.no); if (S.length) out.push({ b, g, need: N[g], have, made, S }); } }
  return out.sort((x, y) => y.need / y.made * y.need * marketPrice(y.g) - x.need / x.made * x.need * marketPrice(x.g));
}
const pactBookOwned = (b, g) => (state.firms || []).filter(x => !x.closed && FACILITIES[x.type] && FACILITIES[x.type].output === g && ownedBuyer('firm:' + x.id) === b).map(x => makerOut('firm:' + x.id, g));
function pactSign(b, g, s) {
  if (b === s) return 'C’est la même maison.'; if (pacts().some(k => k.s === s && k.g === g)) return `${pactName(s)} a déjà promis la moitié de sa production.`; const no = pactNo(s, g); if (no) return `${pactName(s)} refuse : ${no}.`; if (!(makerOut(s, g) > 0)) return `${pactName(s)} ne produit rien aujourd’hui.`;
  (state.pacts = pacts()).push({ id: state.nextId++, b, s, g, share: PROG.pact.share, day: state.day, until: state.day + PROG.pact.years * 365 });
  addLog(`Pacte de fournisseur : ${pactName(s)} réserve à ${pactName(b)} la moitié de sa production de ${GOODS[g].name.toLowerCase()}, au prix du marché, pendant ${fmt(PROG.pact.years)} ans.`); progMemo.k = ''; return null;
}
function pactEnd(id) { const k = pacts().find(z => z.id === Number(id)); if (!k) return 'Ce pacte est déjà fini.'; if (k.until <= state.day + PROG.pact.notice) return `Il s’arrête déjà le ${shortDate(k.until)}.`; k.until = state.day + PROG.pact.notice; k.off = true; addLog(`Le pacte entre ${pactName(k.b)} et ${pactName(k.s)} s’arrêtera le ${shortDate(k.until)}.`); return null; }
function pactsWeek() {
  if (!state.pacts || !state.pacts.length) return; const keep = [];
  for (const k of state.pacts) { const x = pactFirm(k.s), a = k.b.startsWith('ag:') && agencyById(Number(k.b.slice(3))); if (k.s.startsWith('firm:') && (!x || x.closed) || k.b.startsWith('ag:') && (!a || a.status === 'done') || k.b === 'a:' + OFFICE_ID && !worksOffice()) continue; if (k.until <= state.day && !k.off && x && shareOfK(x, stakeKey(k.b)) > 0) k.until += PROG.pact.years * 365; if (k.until <= state.day) { addLog(`Le pacte entre ${pactName(k.b)} et ${pactName(k.s)} (${GOODS[k.g].name.toLowerCase()}) est arrivé à son terme.`); continue; } keep.push(k); }
  state.pacts = keep;
}
// Ce qu'une entreprise de travaux n'importe pas : son client a un pacte au pays pour ce bien
function pactShield(P, g) { let v = 0; const L = pacts().filter(k => k.g === g && k.b.startsWith('ag:')); for (const k of L) { const id = Number(k.b.slice(3)), mine = P.reduce((t, p) => t + (btpTop(p).agency === id ? siteLeft(p, g) : 0), 0); if (!(mine > 0)) continue; const all = agencyProjects(agencyById(id)).reduce((t, p) => t + siteLeft(p, g), 0); v += Math.min(mine, pactVolume(k) * PROG.pact.hedge * mine / Math.max(mine, all)); } return v; }
// L'Office achète une société entière, à ses propriétaires et à leur prix ; elle travaille ensuite d'abord pour lui, et lui verse ses bénéfices
const OFFICE_GOODS = () => Object.keys(PROJECTS.houseBlock.materials).filter(worksGood);
const buyWhole = x => Math.max(1, Math.round(sellerMin(patronById(x.boss), x, 1)));
const officeBuys = () => { const G = OFFICE_GOODS(); return liveFirms().filter(x => siteOfFirm(x) && FACILITIES[x.type] && G.includes(FACILITIES[x.type].output) && !ownedBuyer('firm:' + x.id) && !jvMembers(x) && (!x.boss || openTo(patronById(x.boss))) && !(patronById(x.boss) || {}).admin).map(x => ({ x, g: FACILITIES[x.type].output, v: buyWhole(x), q: makerOut('firm:' + x.id, FACILITIES[x.type].output) })).filter(r => r.q > 0.5).sort((a, b) => b.q * marketPrice(b.g) - a.q * marketPrice(a.g)); };
const officeFree = () => { const o = housingOffice(); return o ? Math.max(0, o.cash - agencyLeft(o) - lotsDue(o)) : 0; };
function officeBuy(id) {
  const o = housingOffice(), r = officeBuys().find(z => z.x.id === Number(id)); if (!o || !r) return 'Cette société n’est pas à vendre.'; if (officeFree() < r.v) return `L’Office n’a que ${fmt(Math.round(officeFree()))} de libre.`; const x = r.x, k = 'ag:' + o.id;
  for (const h of x.sh.slice()) { const v = r.v * h.s; o.cash -= v; payHolder(h.k, v, false); if (h.k === 'ep') { const g = v - (h.cost || 0); if (g > 0) poolEarn('shares', g); else poolEarn('lost', -g); } }
  agencySpent(o, r.v); o.in.bought = (o.in.bought || 0) + r.v; x.sh = [{ k, s: 1, cost: r.v, since: state.day }]; x.runner = null; x.pact = null; state.pacts = (state.pacts || []).filter(z => z.s !== 'firm:' + x.id); groupState().sales = groupState().sales.filter(z => z.x !== x.id); groupsRefresh();
  addLog(`L’Office du logement achète ${x.name} pour ${fmt(r.v)} : sa production de ${GOODS[r.g].name.toLowerCase()} va d’abord à ses chantiers.`); progMemo.k = ''; return null;
}

// ================= Acheter et vendre des parts (27 décembre 2026, décisions de l'auteur) =================
// Trois affaires, un même papier : des parts de l'associé (il est payé), des parts nouvelles (la société est payée, pour un chantier nommé), la société entière
const stakeCap = x => x.mixed ? PATRONS.stake.mixed : PATRONS.stake.max;
const fullHouse = x => (x.sh || []).filter(h => !h.k.startsWith('fi:')).length >= PATRONS.stake.owners; // les 5 % d'un financeur du dehors ne prennent pas de place
const shareLotOf = x => (groupState().lots || []).find(l => l.x === x.id) || null;
const growPlan = x => { // ce que l'argent des parts nouvelles paie : un niveau de plus si ses postes sont pleins, sinon le prêt qu'elle doit
  const f = siteOfFirm(x); if (!f || !((x.lastProfit || 0) > 0) || state.projects.some(p => p.facilityId === f.id && ['active', 'queued'].includes(p.status))) return null;
  if ((f.level || 1) < siteMaxLevel(f) && (f.type === 'fishery' ? fishLeft(cellOf(f)) : siteFill(f) >= PRIVATE.growFull)) { const g = nextGrowth(f); if (g.kind && growthPaysBack(x, f, specCost(g.spec)).ok) return { cost: specCost(g.spec) * PATRONS.stake.margin, name: g.kind === 'extension' ? 'agrandir son bâtiment' : `ouvrir un niveau ${fmt((f.level || 1) + 1)}`, f }; }
  return (x.loan || 0) >= PATRONS.minDeal ? { cost: x.loan, name: 'rembourser son prêt', loan: true } : null;
};
// Qui dirige après : quelqu'un doit garder la majorité, sinon la vente est refusée
function sharesAfter(x, to, s, from) { const M = new Map(); for (const h of x.sh || []) M.set(h.k, h.s * (from ? 1 : 1 - s)); if (from) M.set(from, Math.max(0, (M.get(from) || 0) - s)); M.set(to, (M.get(to) || 0) + s); return [...M].filter(([, v]) => v > 1e-6).sort((a, b) => b[1] - a[1]); }
function shareNo(x, to, s, from) {
  const K = PATRONS.stake, has = shareOfK(x, to); if (jvMembers(x)) return 'Cette société sert ses associés : ses parts ne se vendent pas.'; if (!from && !(firmWorth(x) > 0)) return 'Ses dettes dépassent ce qu’elle vaut.'; if (!has && s < K.enter - 1e-9) return `Un nouvel associé entre avec ${fmtP(K.enter * 100)} % au moins.`; if (!has && fullHouse(x) && !(from && shareOfK(x, from) <= s + 1e-6)) return `Elle a déjà ${fmt(K.owners)} propriétaires.`;
  const A = sharesAfter(x, to, s, from); return A[0] && A[0][1] > 0.5 ? '' : 'Plus personne n’aurait la majorité.';
}
function shareTake(k, v) { // l'acheteur paie : son argent sort de sa caisse
  const [w, id] = k.split(':'); if (w === 'etat') state.pendingCapital += v; else if (w === 'ep') state.debt.reserve -= v; else if (w === 'vc') state.vc.cash -= v; else if (w === 'fi') finPay(id, -v, false); else if (w === 'f' || w === 'e') { const z = w === 'f' ? firmById(Number(id)) : state.enterprises[id]; z.cash -= v; txn(z, 'put', -v); } else if (w === 'ag') { const a = agencyById(Number(id)); a.cash -= v; agencySpent(a, v); a.in.bought = (a.in.bought || 0) + v; } else patronById(id).purse -= v;
}
const planFor = P => P.loan ? 'pour rembourser son prêt' : `afin d’${P.name}`;
const newSharePrice = (x, s) => Math.max(1, Math.round(Math.max(0, firmWorth(x)) * s / (1 - s))); // ce qu'il faut mettre pour tenir s, une fois l'argent dans la société
function shareIssue(x, k, s, v) { shareTake(k, v); x.cash += v; txn(x, 'recap', v, '', 0, 'parts neuves'); for (const h of x.sh) { h.s *= 1 - s; } const h = x.sh.find(z => z.k === k); if (h) { h.s += s; h.cost = (h.cost || 0) + v; } else x.sh.push({ k, s, cost: v, since: state.day }); x.lotDay = state.day; groupsRefresh(); }
const planGo = (x, P) => { if (P && P.loan) { const v = Math.min(x.loan || 0, freeCashOf(x)); if (v >= 1) { x.cash -= v; txn(x, 'repay', -v, '', 0, 'Épargne populaire'); x.loan -= v; state.debt.reserve += v; if (x.loan < 0.5) x.repaid = true; refreshLoanPayment(x); } return; } if (P && P.f && firmById(x.id) && siteOfFirm(x) === P.f) queuePrivateFinance({ kind: 'expansion', type: x.type, facilityId: P.f.id, firmId: x.id }); };
// L'État souscrit des parts nouvelles, hors séance
function stateSubscribe(id, s) {
  const x = firmById(Number(id)), P = x && !x.closed ? growPlan(x) : null; if (!x || x.closed) return 'Cette société n’est plus là.'; if (!P) return `${x.name} n’a ni chantier ni prêt à payer : elle ne vend pas de parts nouvelles.`; if (x.boss && !openTo(patronById(x.boss))) return `${patronById(x.boss).L.name} ne veut pas d’associé.`;
  if (state.day - (x.lotDay ?? -1e9) < 365) return 'Elle a déjà vendu des parts nouvelles cette année.'; if (shareLotOf(x)) return 'Son lot est à la séance de mars : inscrivez-y l’État.'; s = Math.min(s, PATRONS.stake.block); if (etatPart(x) * (1 - s) + s > stakeCap(x) + 1e-9) return `L’État ne tient pas plus de ${fmtP(stakeCap(x) * 100)} % de cette société.`;
  const no = shareNo(x, 'etat', s), v = newSharePrice(x, s); if (no) return no; if (v > roomNow()) return NO_CAPITAL; shareIssue(x, 'etat', s, v); planGo(x, P); noteDeal(patronById(x.boss), `L’État entre dans ${x.name} par des parts nouvelles : ${fmt(v)} pour ${fmtP(s * 100)} %, ${planFor(P)}.`); return null;
}
// La société entière : tous les propriétaires sortent au même prix, et la société reste entière, à l'État. Six mois plus tard, un plan d'ensemble peut la reprendre. Un achat, pas une nationalisation
function wholeNo(x) {
  const p = patronById(x.boss); if (!stateRuns()) return 'La doctrine ne laisse pas l’État acheter une société entière : il faut l’État entrepreneur.'; if (jvMembers(x)) return 'Elle sert ses associés.'; if (p && p.admin) return 'Le tribunal la dirige.'; if (liveFirms().some(z => shareOfK(z, 'f:' + x.id) > 0)) return 'Elle possède d’autres sociétés.';
  return p && !openTo(p) && (x.unpaidMonths || 0) < 2 ? `${p.L.name} ne vend pas.` : '';
}
function stateBuyWhole(id) {
  const x = firmById(Number(id)), f = x && !x.closed && siteOfFirm(x); if (!f) return 'Cette société n’est plus à vendre.'; const no = wholeNo(x); if (no) return no; const all = buyWhole(x), v = Math.round(all * (1 - etatPart(x))); if (v + Object.entries(f.wanted).reduce((t, [q, n]) => t + n * WAGES[q], 0) * 2 > roomNow()) return NO_CAPITAL;
  state.pendingCapital += v; for (const h of x.sh) { if (h.k === 'etat') continue; const q = all * h.s; payHolder(h.k, q * v / Math.max(1e-9, all * (1 - etatPart(x))), false); if (h.k === 'ep') { const g = q - (h.cost || 0); if (g > 0) poolEarn('shares', g); else poolEarn('lost', -g); } }
  const p = patronById(x.boss), pay = Math.min(Math.max(0, x.cash), x.loan || 0); x.cash -= pay; state.debt.reserve += pay; const owed = (x.loan || 0) - pay; if (owed > 0) { state.pendingCapital += owed; state.debt.reserve += owed; } x.loan = 0; x.sh = [{ k: 'etat', s: 1 }]; payRank(x); x.closed = true; x.closedDay = state.day; x.facilityId = null; const own = ownCompany(f, x.name); toPublic(x, f, own); if (own) groupRefresh(own);
  groupState().sales = groupState().sales.filter(z => z.x !== x.id); groupsRefresh(); noteDeal(p, `L’État achète ${x.name} en entier pour ${fmt(v)}, avec l’accord de ses propriétaires.`); return null;
}
const wholeCost = x => { const f = siteOfFirm(x); return Math.round(buyWhole(x) * (1 - etatPart(x)) + Math.max(0, (x.loan || 0) - Math.max(0, x.cash)) + (f ? Object.entries(f.wanted).reduce((t, [q, n]) => t + n * WAGES[q], 0) * 2 : 0)); };
// ---------- Les sorties ----------
// La société rachète ses propres parts : elles disparaissent, et celles des autres grossissent d'autant
function buyBack(x, k, s = shareOfK(x, k)) {
  const L = PATRONS.stake.leave, v = Math.round(Math.max(0, firmWorth(x)) * s * L.price); if (!(s > 0) || s > 0.6 || v < 1 || !(yearProfit(x) > 0) || freeCashOf(x) < v * L.cash) return false; const h = x.sh.find(z => z.k === k); if (!h) return false;
  if (k === 'ep') { const g = v - (h.cost || 0) * Math.min(1, s / h.s); if (g > 0) poolEarn('shares', g); else poolEarn('lost', -g); } x.cash -= v; txn(x, 'back', -v, '', 0, 'parts rachetées'); payHolder(k, v, false); if (h.cost) h.cost *= 1 - Math.min(1, s / h.s); h.s -= s; x.sh = x.sh.filter(z => z.s > 1e-6); for (const z of x.sh) z.s /= 1 - s; groupsRefresh(); noteDeal(patronById(x.boss), `${x.name} rachète ${fmtP(s * 100)} % de ses parts à ${holderThe(k)}, pour ${fmt(v)}.`); return true;
}
function exitsMonth() {
  const L = PATRONS.stake.leave; for (const x of liveFirms()) { if (!siteOfFirm(x) || (x.sh || []).length < 2) continue; for (const h of x.sh.slice()) { const old = (state.day - (h.since ?? state.day)) / 365; if (h.s > 0.5) continue;
    const why = h.k === 'ep' && old > L.ep && (x.lossMonths || 0) >= L.ep * 12 ? 'argent' : h.k === 'vc' && old > L.vc ? 'part' : h.k.startsWith('e:') && !pacts().some(k => k.s === 'firm:' + x.id && stakeKey(k.b) === h.k) || h.k.startsWith('ag:') && !pacts().some(k => k.s === 'firm:' + x.id && k.b === h.k) ? 'part' : ''; if (!why) continue; if (!buyBack(x, h.k)) sellNote(x, h.s, why, 0.95, h.k); break; } }
}
// ---------- La séance de mars : un lot par société, à un seul acheteur, au prix du deuxième. À part : l'enlever ne casse rien d'autre ----------
function lotSellers() {
  const K = PATRONS.stake; return liveFirms().filter(x => siteOfFirm(x) && x.boss && !(x.lossMonths > 0) && (x.hist || []).length >= 12 && yearProfit(x) > 0 && simpleWorth(x) >= K.min && openTo(patronById(x.boss)) && !(patronById(x.boss) || {}).admin && !jvMembers(x) && state.day - (x.lotDay ?? -1e9) > 330 && !groupState().sales.some(z => z.x === x.id)).map(x => ({ x, P: growPlan(x) })).filter(r => r.P && r.P.cost > freeCashOf(r.x)).map(r => {
    const need = r.P.cost - freeCashOf(r.x), w = Math.max(1, firmWorth(r.x)), s = clamp(Math.ceil(need / (w + need) * 100) / 100, K.enter, K.block); return { ...r, s, v: newSharePrice(r.x, s), need }; }).filter(r => r.v >= r.need * 0.5 && sharesAfter(r.x, 'new', r.s)[0][1] > 0.5);
}
function stakeBids(l, x) { // ce que chacun paierait pour ce lot ; les associés déjà là passent les premiers, au prix demandé
  const w = l.v, out = [], add = (k, v, cash) => { if (v >= w && cash >= w) out.push({ k, v: Math.min(v, cash), first: shareOfK(x, k) > 0 && k !== 'p:' + x.boss }); };
  for (const p of patrons()) { if (p.atelier || p.country || p.admin || p.id === x.boss) continue; const T = tradesOf(p), near = T.some(t => feeds(x.type, t) || feeds(t, x.type)), k = p.amb === 'fin' ? 1.15 : p.amb === 'flux' && near ? 1.25 : 0; if (!k) continue; const F = p.amb === 'flux' ? firmsOf(p).filter(z => z.whole).sort((a, b) => freeCashOf(b) - freeCashOf(a))[0] : null; if (F && freeCashOf(F) >= w) add('f:' + F.id, w * k, freeCashOf(F)); else add('p:' + p.id, w * k, Math.max(0, p.purse) * 0.9); }
  add('ep', w * 1.02, Math.min(epRoom(patronById(x.boss)), poolRoom('shares'))); if (state.vc) add('vc', w * 1.05, state.vc.cash * 0.6); return out.filter(b => b.first || !fullHouse(x)).sort((a, b) => b.first - a.first || b.v - a.v);
}
function shareSession() {
  const G = groupState(), K = PATRONS.stake, d = gameDate(), y = d.getUTCFullYear(), m = d.getUTCMonth(); G.lots = G.lots || [];
  for (const l of G.lots.slice()) { if (state.day < l.until) continue; G.lots = G.lots.filter(z => z !== l); const x = firmById(l.x), P = x && !x.closed ? growPlan(x) : null; if (!P || !x.boss) continue; l.v = newSharePrice(x, l.s); const B = stakeBids(l, x), st = l.state && !shareNo(x, 'etat', l.s) && roomNow() >= l.v, first = B[0] && B[0].first ? B[0] : null; let k = '', v = l.v;
    if (first) k = first.k; else if (st) { v = Math.min(Math.round(Math.max(l.v, B[0] ? B[0].v : 0)), roomNow()); k = 'etat'; } else if (B[0]) { k = B[0].k; v = Math.round(B[1] ? Math.min(B[0].v, B[1].v) : l.v); }
    if (!k) { addLog(`Séance de mars : personne n’a pris les ${fmtP(l.s * 100)} % de ${x.name}.`); x.lotDay = state.day; continue; }
    shareIssue(x, k, l.s, v); planGo(x, P); G.lotLog = [{ y, name: x.name, x: x.id, s: l.s, v, to: k, why: P.name }, ...(G.lotLog || [])].slice(0, 24); noteDeal(patronById(x.boss), `Séance de mars : ${holderThe(k)} prend ${fmtP(l.s * 100)} % de ${x.name} pour ${fmt(v)}. L’argent va à la société, ${planFor(P)}.`); }
  if (m >= PATRONS.ep.callMonth && m < PATRONS.ep.callMonth + K.months && G.lotYear !== y) { G.lotYear = y; G.lots = lotSellers().map(r => ({ x: r.x.id, s: r.s, v: r.v, plan: r.P.name, day: state.day, until: state.day + K.days })); if (G.lots.length) addLog(`Séance de mars : ${fmt(G.lots.length)} ${G.lots.length > 1 ? 'sociétés cherchent' : 'société cherche'} un associé.`); }
}
function stakeLotAsk(id) { const l = (groupState().lots || []).find(z => z.x === Number(id)), x = l && firmById(l.x); if (!l || !x) return 'La séance est finie.'; if (l.state) { l.state = false; return null; } const no = shareNo(x, 'etat', l.s) || (etatPart(x) * (1 - l.s) + l.s > stakeCap(x) + 1e-9 ? `L’État ne tient pas plus de ${fmtP(stakeCap(x) * 100)} %.` : l.v > roomNow() ? NO_CAPITAL : ''); if (no) return no; l.state = true; return null; }
// ---------- Le pacte avec dix pour cent : le client entre chez son fournisseur, et le pacte dure tant qu'il y reste ----------
const isOffice = b => { const o = housingOffice(); return !!o && b === 'ag:' + o.id; };
const stakeKey = b => b.startsWith('ag:') ? isOffice(b) ? b : 'etat' : state.enterprises[b] ? 'e:' + b : ''; // un programme ferme un jour : le Trésor paie, et les parts sont à l'État (Charles, 28 décembre 2026)
const pactStakeCash = b => b.startsWith('ag:') ? (isOffice(b) ? officeFree() : roomNow()) : state.enterprises[b] ? entFreeCash(b) : 0;
function pactStakeNo(b, x) { const k = stakeKey(b), p = x && patronById(x.boss); if (!k || !x) return 'Pas de parts à prendre ici.'; if (p && p.amb === 'int') return `${p.L.name} garde tout son capital.`; if (shareOfK(x, k) > 0) return k === 'etat' ? 'L’État y est déjà.' : 'Il y est déjà.'; return shareNo(x, k, PROG.pact.stake) || (pactStakeCash(b) < newSharePrice(x, PROG.pact.stake) ? k === 'etat' ? NO_CAPITAL : `Il lui manque de quoi payer ${fmt(newSharePrice(x, PROG.pact.stake))}.` : ''); }
function pactSignStake(b, g, s) { const x = pactFirm(s), no = pactStakeNo(b, x); if (no) return no; const e = pactSign(b, g, s); if (e) return e; const v = newSharePrice(x, PROG.pact.stake), P = growPlan(x), k = stakeKey(b); shareIssue(x, k, PROG.pact.stake, v); if (P && P.f) planGo(x, P); addLog(`${k === 'etat' ? `L’État, pour ${pactName(b)},` : pactName(b)} prend ${fmtP(PROG.pact.stake * 100)} % de ${x.name}, en parts nouvelles, pour ${fmt(v)}${P && P.f ? ` ; elle va ${P.name}` : ''}. Le pacte dure tant que ces parts sont tenues${k === 'etat' ? ' et que le programme travaille' : ''}.`); return null; }

// ================= La fin d'une concession : trois issues, chacune à son prix (27 décembre 2026) =================
// Prolonger ; vendre les droits, et le site devient privé pour de bon ; ou entre les deux, l'État apporte ses droits et devient associé
const rightsOf = id => { const g = grantById(id); if (g) return { g, b: g.bloc ? blocs().find(z => z.id === g.bloc) : null, type: g.type, end: g.end, x: firmById(g.firm) || null, c: cellAt(g.x, g.y), n: g.n, r: g.royalty }; const b = blocs().find(z => z.id === id); return b ? { g: null, b, type: b.type, end: b.end, x: firmById(b.firm) || null, c: cellAt(b.x, b.y), n: b.n, r: b.royalty } : null; };
const rightsPrice = R => { const f = R.x && siteOfFirm(R.x); return f ? Math.round(siteOut(f, siteGood(f)) * WEEKS_PER_MONTH * 12 * marketPrice(siteGood(f)) * (R.r || GRANT.royalty) * GRANT.rights[MINE_ORE[R.type] ? 'mine' : 'other']) : 0; };
// L'État apporte ses droits : ils pèsent déjà une part ; il paie le reste en parts nouvelles, jusqu'à la part choisie
function middleOf(R, t) { const w = Math.max(1, firmWorth(R.x)), v = rightsPrice(R), s = Math.max(t, Math.round(v / (w + v) * 100) / 100); return { s, pay: Math.max(0, Math.round((s * (w + v) - v) / (1 - s))) }; }
function rightsFree(R, own) { if (R.g) { R.g.royalty = 0; R.g.own = own; R.g.end = null; R.g.asked = true; } if (R.b) { R.b.royalty = 0; R.b.own = own; if (!R.g) { R.b.status = 'over'; R.b.why = own === 'mixte' ? 'l’État y est associé' : 'la société a acheté les droits'; } } }
function rightsRenew(id) { const R = rightsOf(id); if (!R) return 'Cette concession est finie.'; const y = R.b ? R.b.years : GRANT.years, end = R.end + Math.round(y * 365.25); if (R.g) { R.g.end = end; R.g.asked = false; } if (R.b) { R.b.end = end; R.b.asked = false; } addLog(`Concession ${dePlace(R.c)} : prolongée de ${fmt(y)} ans.`); return null; }
function rightsSellNo(R) { if (!R.x || !siteOfFirm(R.x)) return 'La société n’a plus de site.'; if (MINE_ORE[R.type] && !mineLawOk(R.type)) return 'La loi réserve ce sous-sol à l’État.'; return rightsPay(R) < rightsPrice(R) ? 'La société n’a pas cette somme, et l’Épargne ne la prêterait pas.' : ''; }
const rightsLoan = R => { const p = patronById(R.x.boss); return p && firmWorth(R.x) > 0 ? Math.max(0, Math.min(epRoom(p), firmRoom(R.type), firmWorth(R.x) * 0.5)) : 0; };
const rightsPay = R => { const p = patronById(R.x.boss); return freeCashOf(R.x) + (p ? Math.max(0, groupCash(p) - (R.x.whole ? freeCashOf(R.x) : 0)) : 0) + rightsLoan(R); }; // sa caisse, son groupe, puis un prêt de l'Épargne
function rightsSell(id) {
  const R = rightsOf(id); if (!R) return 'Cette concession est finie.'; const no = rightsSellNo(R); if (no) return no; const v = rightsPrice(R), q = Math.min(v, freeCashOf(R.x)), p = patronById(R.x.boss); R.x.cash -= q; let got = q + (v - q > 0.5 && p ? takeOwn(p, v - q).got : 0); const lend = Math.min(v - got, rightsLoan(R)); if (lend > 0.5) { state.debt.reserve -= lend; R.x.loan = (R.x.loan || 0) + lend; R.x.borrowed = (R.x.borrowed || 0) + lend; R.x.repaid = false; refreshLoanPayment(R.x); got += lend; } flow('stateSales', got); txn(R.x, 'rights', -got, '', 0, 'Trésor'); rightsFree(R, 'firm'); addLog(`${R.x.name} achète les droits de sa concession ${dePlace(R.c)} pour ${fmt(Math.round(got))} : le site est à elle, sans redevance.`); return null;
}
function rightsMiddle(id, t) {
  const R = rightsOf(id); if (!R || !R.x || !siteOfFirm(R.x)) return 'Cette concession est finie.'; const M = middleOf(R, t); if (M.pay > roomNow()) return NO_CAPITAL; const x = R.x, day = x.lotDay; x.mixed = true; shareIssue(x, 'etat', M.s, M.pay); x.lotDay = day; rightsFree(R, 'mixte');
  addLog(`${x.name} devient une société mixte : l’État y apporte ses droits${M.pay ? ` et ${fmt(M.pay)}` : ''}, et tient ${fmtP(M.s * 100)} %.${M.s > 0.5 ? ' Il la dirige.' : ''}`); return null;
}
const rightsBuyer = R => { const f = R.x && siteOfFirm(R.x), g = f && siteGood(f); return g ? pactBuyers().filter(b => state.enterprises[b] && (pactNeeds(b)[g] || 0) > 0.5 && !pactStakeNo(b, R.x) && !pactNo('firm:' + R.x.id, g)).sort((a, b) => pactNeeds(b)[g] - pactNeeds(a)[g])[0] || '' : ''; };
function rightsPact(id, b) { const R = rightsOf(id); if (!R || !R.x) return 'Cette concession est finie.'; const e = pactSignStake(b, siteGood(siteOfFirm(R.x)), 'firm:' + R.x.id); return e || rightsRenew(id); }
function rightsOptions(id, from) {
  const R = rightsOf(id); if (!R || !R.end) return []; const y = R.b ? R.b.years : GRANT.years, f = R.x && siteOfFirm(R.x), O = [{ id: 'renew', x: 'g', on: true, label: `La prolonger de ${fmt(y)} ans`, when: 'À la fin', cost: 0, text: R.r ? `${fmtP(R.r * 100)} % de ses ventes continuent d’aller au Trésor.` : 'Elle continue de ne rien verser au Trésor.', run: () => rightsRenew(id) }]; if (!f) return O;
  const v = rightsPrice(R), no = rightsSellNo(R), k = GRANT.rights[MINE_ORE[R.type] ? 'mine' : 'other']; if (v >= 1) O.push({ id: 'sell', x: 'g', label: 'Lui vendre les droits', when: 'Tout de suite', cost: 0, why: no, text: `${fmt(v)} pour le Trésor, soit ${fmt(k)} ans de redevance. Le site est à elle pour de bon, et ne verse plus rien.`, run: () => rightsSell(id) });
  if (!jvMembers(R.x) && !fullHouse(R.x)) { let last = 0; for (const t of GRANT.middle) { const M = middleOf(R, t); if (M.s === last || M.s > PATRONS.stake.mixed) continue; last = M.s; O.push({ id: 'mid' + t, x: 'g', label: `Entrer pour ${fmtP(M.s * 100)} %`, when: 'Tout de suite', cost: M.pay, why: affPay(M.pay), text: `L’État apporte ses droits, comptés ${fmt(v)}${M.pay ? `, et ${fmt(M.pay)}` : ''}. ${M.s > 0.5 ? 'Il dirige la société' : 'Le patron dirige toujours'} ; plus de redevance, mais une part des bénéfices.`, run: () => rightsMiddle(id, t) }); } }
  const b = rightsBuyer(R); if (b) O.push({ id: 'pact', x: 'g', label: `${pactName(b)} y prend ${fmtP(PROG.pact.stake * 100)} %`, when: 'Tout de suite', cost: 0, text: `Payés ${fmt(newSharePrice(R.x, PROG.pact.stake))} par cette entreprise, avec un contrat sur la moitié de la production. La concession est prolongée de ${fmt(y)} ans.`, run: () => rightsPact(id, b) });
  if (R.g) O.push({ id: 'take', x: 'g', label: 'Reprendre la mine', when: `Le ${shortDate(R.end)}`, cost: 0, text: `L’État paiera ses installations (environ ${fmt(Math.round(takeoverPrice(f)))}) et le fonds de roulement. La mine rejoint les ${ENTERPRISES[f.type].name}.`, run: () => { R.g.asked = true; R.g.take = true; return null; } });
  return O;
}

// ================= La holding dirige ses filles (27 décembre 2026, décisions de l'auteur) =================
// Le gouverneur parle à la holding, la holding à ses filles. Une fille tenue en entier vend et achète à prix coûtant dans la maison, et partage la caisse ; avec un associé, prix du marché
const rootOf = e => parentOf(e) || e;
const sameHolding = (e1, e2) => !!(e1 && e2 && !e1.private && !e2.private && (e1.parent || e2.parent) && rootOf(e1) === rootOf(e2) && !isMixed(e1) && !isMixed(e2));
const newGroupKey = () => { let n = 1; while (state.enterprises['grp' + n]) n++; return n > 60 ? null : 'grp' + n; };
function ownCompany(f, name) { // une société d'un seul site, achetée : elle garde son nom et ses comptes
  const t = newGroupKey(); if (!t) return null; Object.assign(enterpriseFor(t), { co: true, wide: true, main: f.type, goods: [], district: siteDistrictKey(f), born: state.day, bought: state.day, name: String(name).slice(0, 40) }); return t;
}
const holders = () => canHold().filter(t => subsOf(t).length);
const hqCost = t => { const H = RESTR.hold, n = subsOf(t).length; return n ? WAGES.D * H.q.D + WAGES.T * Math.ceil(n / H.per) : 0; };
// Les ordres de la holding : la part du bénéfice qui remonte, et l'effectif. Une fille qui entre les reçoit
function holdApply(P, t) { const D = (state.enterprises[P] || {}).direct, e = state.enterprises[t]; if (!D || !e) return; if (D.div !== undefined) e.divRate = D.div; if (D.staff) for (const f of publicSites(t)) f.staffMode = D.staff; }
function holdOrder(P, k, v) {
  const e = state.enterprises[P]; if (!e || !subsOf(P).length) return 'Cette entreprise ne détient personne.'; e.direct = { ...(e.direct || {}), [k]: v }; for (const t of subsOf(P)) holdApply(P, t);
  addLog(`${ENTERPRISES[P].name} : ${k === 'div' ? `ses filles lui versent ${fmtP(v * 100)} % de leurs bénéfices` : `effectif de ses filles, ${({ auto: 'selon les ventes', up: 'il suit la demande sans renvoyer', fixed: 'fixe' })[v]}`}.`); return null;
}
const holdTrades = P => { const M = {}; for (const t of [P, ...subsOf(P)]) for (const y of topTrades(t)) { const r = M[y] = M[y] || { y, now: 0, cap: 0, want: 0, L: [] }; const c = tradeCap(t, y); r.now += tradeOut(t, y); r.cap += c; r.want += ((goalsOf(t)[y] || {}).n || 0); r.L.push({ t, c }); } return Object.values(M).sort((a, b) => b.cap * marketPrice(FACILITIES[b.y].output) - a.cap * marketPrice(FACILITIES[a.y].output)); };
function holdGoal(P, y, n, years = 2) { // une cible pour toute la maison, partagée selon ce que chacune peut faire
  const r = holdTrades(P).find(z => z.y === y), C = r && r.L.reduce((s, x) => s + x.c, 0); if (!r) return 'Aucune fille ne fait ce produit.'; for (const { t, c } of r.L) { const e = setGoal(t, y, n > 0 ? Math.max(1, Math.round(n * (C > 0 ? c / C : 1 / r.L.length))) : 0, years); if (e) return e; } return null;
}
// Chaque mois : la paie du siège, puis la caisse commune des filles tenues en entier
function holdMonth() {
  for (const P of holders()) {
    const p = state.enterprises[P], pay = Math.min(hqCost(P), Math.max(0, p.cash)); if (pay > 0) { p.cash -= pay; toHH('wages', pay); txn(p, 'hq', -pay); plAdd(p, 'wages', pay); bookAdd(p, 'hq', pay); }
    for (const t of subsOf(P)) { const e = state.enterprises[t], c = entChargesMonth(t) || 0; if (isMixed(e) || isMixed(p) || !(c > 0)) continue;
      const need = Math.round(c - e.cash), can = entFreeCash(P); if (need > 0 && can >= 1) { const v = Math.min(need, can); p.cash -= v; txn(p, 'subs', -v, '', 0, e.name); plAdd(p, 'subs', -v); bookAdd(p, 'subs', -v); e.cash += v; e.capital += v; txn(e, 'recap', v, '', 0, ENTERPRISES[P].name); plAdd(e, 'recap', v); }
      else if (!((e.advance || 0) > 0) && e.cash > c * RESTR.hold.keep + 100) { const v = Math.round(e.cash - c * RESTR.hold.keep); e.cash -= v; txn(e, 'div', -v, '', 0, ENTERPRISES[P].name); e.dividends = (e.dividends || 0) + v; plAdd(e, 'dividends', v); shareOut(e, v); } }
  }
  plansMonth();
}
// ---------- La règle de la moitié : qui dépend de l'autre pour plus de la moitié entre dans la même maison ----------
const entIdOf = f => !f ? '' : f.firm ? 'firm:' + f.firm : f.kind || f.acct || f.atelier || f.snd || f.res || f.house ? '' : entKeyOf(f);
function halfRule() {
  return progOnce('half', () => {
    const S = new Map(), out = [], add = (a, b, g, q) => { const k = a + '|' + g; if (!S.has(k)) S.set(k, { a, g, all: 0, to: {} }); const r = S.get(k); r.all += q; if (b) r.to[b] = (r.to[b] || 0) + q; };
    for (const B of allBourses()) for (const c of B.contracts) { if (c.status === 'done' || !(c.siteFrom > 0) || !(c.flowMonthly > 0)) continue; add(entIdOf(siteById(c.siteFrom)), c.siteTo > 0 ? entIdOf(siteById(c.siteTo)) : '', c.good, c.flowMonthly); }
    for (const r of S.values()) { if (!r.a) continue; const [b, q] = Object.entries(r.to).sort((x, y) => y[1] - x[1])[0] || []; if (!b || b === r.a || b.startsWith('firm:') || q <= r.all * RESTR.hold.half) continue; if (q * marketPrice(r.g) < RESTR.minLoss) continue;
      const ea = r.a.startsWith('firm:') ? firmById(Number(r.a.slice(5))) : state.enterprises[r.a], eb = state.enterprises[b]; if (!ea || !eb || sameHolding(ea, eb) || shareOfK(ea, 'e:' + b) > 0 || ea.works || eb.works) continue; out.push({ a: r.a, b, g: r.g, share: q / r.all, v: q * marketPrice(r.g) }); }
    return out.sort((x, y) => y.v - x.v);
  });
}
const halfName = k => k.startsWith('firm:') ? (firmById(Number(k.slice(5))) || { name: 'une société' }).name : ENTERPRISES[k].name;
const waitBought = t => { const e = state.enterprises[t]; return !!(e && e.bought && state.day - e.bought < RESTR.plan.wait); };
function halfMerge(a, b) { if (waitBought(a) || waitBought(b)) return 'Une société achetée reste entière six mois.'; if (!isGroup(b) || !isGroup(a)) return 'Ces deux entreprises ne se réunissent pas.'; state.enterprises[b].wide = true; return joinSites(publicSites(a).map(f => f.id), b); }

// ================= Le plan d'ensemble : tous les sites d'une filière sur la table =================
// Le centre est le site qui transforme. Chaque fournisseur public va au centre où livrer coûte le moins, jusqu'à ce qu'il soit servi ; les autres redeviennent fournisseurs de tous.
// Une société par centre, toutes détenues par l'entreprise du métier. Une seule signature, un jugement à six mois, un plan tous les trois ans par filière.
const plansOf = () => state.chainPlans = state.chainPlans || [];
const planLast = T => plansOf().find(p => p.T === T);
const planSite = (f, T = null) => !f.firm && !f.ruin && !(f.co && (f.co === state.officeSup || waitBought(f.co))) && !plansOf().some(p => p.T !== T && p.how === 'chain' && state.day - p.day < RESTR.plan.every * 365 && p.sites.includes(f.id)); // un site déjà placé par le plan d'une autre filière y reste trois ans
const mainInputs = f => { const E = Object.entries(inputsOf(FACILITIES[f.type], f)), all = E.reduce((t, [g, q]) => t + q * marketPrice(g), 0); return E.filter(([g, q]) => q * marketPrice(g) >= all * RESTR.plan.main); }; // la matière du métier, pas le bois de ses tonneaux
const cellGap = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const siteFull = f => siteOutputMonth(FACILITIES[f.type], fullStaff(f));
function planTrades() { // les métiers qui transforment, avec au moins un fournisseur public
  const S = state.facilities.filter(f => planSite(f, f.type)), made = new Set(S.flatMap(siteGoods)); return [...new Set(S.map(f => f.type))].filter(t => mainInputs(S.find(f => f.type === t)).some(([g]) => made.has(g) && S.some(f => f.type !== t && siteGoods(f).includes(g))));
}
function chainPlan(T, how = 'chain') {
  const S = state.facilities.filter(f => planSite(f, T)), C = S.filter(f => f.type === T), K = []; if (!C.length) return null; const used = new Map();
  if (how === 'trade') { K.push({ sites: C.slice(), centre: C[0] }); C.forEach(f => used.set(f.id, 0)); }
  else if (how === 'split') { const bad = C.filter(f => { const r = siteResult(f); return r && r.weeks >= 13 && r.net < 0; }), good = C.filter(f => !bad.includes(f)); if (bad.length > 1 && good.length) K.push({ sites: bad, centre: bad[0], bad: true }); }
  else {
    for (const f of C.slice().sort((a, b) => siteFull(b) - siteFull(a))) { const i = K.findIndex(k => k.sites.some(z => cellGap(z, f) <= RESTR.plan.near)); if (i >= 0) { K[i].sites.push(f); used.set(f.id, i); } else { used.set(f.id, K.length); K.push({ sites: [f], centre: f }); } }
    let level = K.map(k => k.sites.slice());
    for (let deep = 0; deep < 4 && level.some(L => L.length); deep++) { // du centre vers la matière, un maillon à la fois
      const need = level.map(L => { const N = {}; for (const f of L) for (const [g, q] of mainInputs(f)) N[g] = (N[g] || 0) + q * siteFull(f); return N; }), all = need.map(N => ({ ...N })), next = K.map(() => []), goods = [...new Set(need.flatMap(N => Object.keys(N)))];
      for (const g of goods) { const P = []; for (const f of S) if (!used.has(f.id) && f.type !== T && siteGoods(f).includes(g)) K.forEach((k, i) => { if (need[i][g] > 0 && level[i].length) P.push({ f, i, c: Math.min(...level[i].map(z => landCost(g, f, z))) }); });
        for (const p of P.sort((a, b) => a.c - b.c)) { if (used.has(p.f.id) || need[p.i][g] <= all[p.i][g] * RESTR.plan.enough) continue; used.set(p.f.id, p.i); K[p.i].sites.push(p.f); next[p.i].push(p.f); need[p.i][g] -= siteFull(p.f); } }
      level = next; }
    { const out = FACILITIES[T].output, D = S.filter(f => !used.has(f.id) && mainInputs(f).some(([g]) => g === out)), room = K.map(k => k.sites.filter(f => f.type === T).reduce((s, f) => s + siteFull(f), 0)); // l'aval servi par un seul centre entre dans sa société ; servi par plusieurs, il reste à part
      for (const f of D) { const q = inputsOf(FACILITIES[f.type], f)[out] * siteFull(f), i = K.map((k, j) => ({ j, c: Math.min(...k.sites.filter(z => z.type === T).map(z => landCost(out, z, f))) })).filter(z => room[z.j] >= q).sort((a, b) => a.c - b.c)[0]; if (i) { room[i.j] -= q; used.set(f.id, i.j); K[i.j].sites.push(f); } } }
  }
  const names = new Set(groupKeys().map(k => state.enterprises[k].name)); for (const k of K) { const base = k.bad ? `${FACILITIES[T].name} à redresser` : how === 'trade' ? ENTERPRISES[T].name : `${GOODS[FACILITIES[T].output].name} ${deOnly(cellOf(k.centre))}`; let n = base, i = 2; while (names.has(n) && !k.sites.every(f => f.co && state.enterprises[f.co].name === n)) n = `${base} ${i++}`; names.add(n); k.name = n; }
  const freed = how === 'chain' ? S.filter(f => !used.has(f.id) && f.co && C.some(z => z.co === f.co)) : [], ids = new Set(K.flatMap(k => k.sites.map(f => f.id))), at = new Map(); K.forEach((k, i) => k.sites.forEach(f => at.set(f.id, i)));
  // Le transport, avant et après, pour ce qui se livre aujourd'hui entre ces sites : au même volume, chez le fournisseur du plan
  let was = 0, then = 0; for (const c of activeContracts()) { if (c.status === 'done' || !(c.siteFrom > 0) || !(c.siteTo > 0) || !ids.has(c.siteTo) || !(c.flowMonthly > 0)) continue; const to = facilityById(c.siteTo), from = facilityById(c.siteFrom); if (!to || !from) continue; const now = landCost(c.good, from, to) * c.flowMonthly, own = K[at.get(to.id)].sites.filter(z => z !== to && siteGoods(z).includes(c.good)).map(z => landCost(c.good, z, to)); was += now; then += Math.min(now, ...own.map(v => v * c.flowMonthly)); }
  const move = K.flatMap(k => k.sites).filter(f => true).map(f => f.id), due = moveDue(move, 'grp0');
  const top = how === 'trade' ? 0 : K.reduce((s, k) => s + (k.sites.length > 1 && !(new Set(k.sites.map(entKeyOf)).size === 1 && isGroup(entKeyOf(k.sites[0])) && publicSites(entKeyOf(k.sites[0])).length === k.sites.length) ? groupNeeds(k.sites).top : 0), 0);
  return { T, how, K, freed, was, then, due, top, from: [...new Set([...K.flatMap(k => k.sites), ...freed].map(entKeyOf))], net: K.flatMap(k => k.sites).reduce((s, f) => { const r = siteResult(f); return s + (r ? r.net : 0); }, 0) };
}
function planNo(T) { const p = planLast(T), e = state.enterprises[T]; if (e && e.parent) return `${ENTERPRISES[T].name} est elle-même une fille.`; return p && state.day - p.day < RESTR.plan.every * 365 ? `Un plan par filière tous les ${fmt(RESTR.plan.every)} ans : le prochain à partir du ${shortDate(p.day + RESTR.plan.every * 365)}.` : ''; }
function runChainPlan(T, how = 'chain') {
  const no = planNo(T), P = chainPlan(T, how); if (no) return no; if (!P || !P.K.length) return 'Rien à réorganiser ici.'; if (P.due > roomNow()) return `Il faut payer ${fmt(Math.round(P.due))} aux actionnaires de ces sites, et le Trésor ne le peut pas.`; enterpriseFor(T); let made = 0;
  for (const k of P.K) { const ids = k.sites.map(f => f.id), now = new Set(k.sites.map(entKeyOf)), one = [...now][0]; let t = null;
    if (how === 'trade') { const e = ids.filter(i => entKeyOf(facilityById(i)) !== T); if (e.length) moveSites(e, T); continue; }
    if (ids.length < 2) { if (one !== T && !isGroup(one)) moveSites(ids, T); t = isGroup(one) ? one : null; } // seul, il reste où il est, ou va à la holding
    else if (now.size === 1 && isGroup(one) && publicSites(one).length === ids.length) t = one;
    else { const e = createGroup(ids, k.name, true); if (e) return e; t = entKeyOf(facilityById(ids[0])); state.enterprises[t].wide = true; made++; }
    if (t && isGroup(t) && t !== T && P.K.length > 1 && !subsOf(t).length) setParent(t, T); }
  for (const f of P.freed) if (f.co && !moveRefusal([f.id], f.type)) moveSites([f.id], f.type);
  plansOf().unshift({ T, how, day: state.day, due: state.day + RESTR.reviewDays, before: P.net, sites: P.K.flatMap(k => k.sites.map(f => f.id)), n: P.K.length }); if (plansOf().length > 20) plansOf().length = 20;
  addLog(`Plan d’ensemble, ${FACILITIES[T].name.toLowerCase()} : ${fmt(P.K.reduce((s, k) => s + k.sites.length, 0))} sites réorganisés${made ? `, ${fmt(made)} sociétés créées` : ''}${P.freed.length ? `, ${fmt(P.freed.length)} rendus fournisseurs` : ''}. Jugement le ${shortDate(state.day + RESTR.reviewDays)}.`); recordChoice('Entreprises publiques', `plan d’ensemble : ${FACILITIES[T].name.toLowerCase()}`, `${fmt(P.K.length)} sociétés`); progMemo.k = ''; return null;
}
function plansMonth() { for (const p of state.chainPlans || []) { if (p.after !== undefined || state.day < p.due) continue; p.after = p.sites.reduce((s, i) => { const f = facilityById(i), r = f && !f.ruin && siteResult(f); return s + (r ? r.net : 0); }, 0); addLog(`Plan d’ensemble, ${FACILITIES[p.T].name.toLowerCase()}, six mois après : ${p.after > p.before + 1 ? 'il paie' : p.after < p.before - 1 ? 'il coûte' : 'rien n’a changé'}. Résultat par mois : ${fmtSigned(Math.round(p.before)) || '0'} avant, ${fmtSigned(Math.round(p.after)) || '0'} aujourd’hui.`); } }
const planFeeds = r => planTrades().includes(r.b) && !planNo(r.b) ? r.b : null;
Object.assign(AFFAIRS, {
  holdHalf: { // une revue par an, une seule pièce
    subject: 'output', ministry: 'economy', sort: () => 'pros',
    check() { if ((state.halfNext || 0) > state.day) return []; const r = halfRule()[0]; return r ? [{ key: `half:${r.a}:${r.b}:${r.g}`, prio: 36, v: Math.round(r.share * 100), d: { a: r.a, b: r.b, g: r.g, na: halfName(r.a), nb: halfName(r.b), s: fmtP(r.share * 100), w: GOODS[r.g].name.toLowerCase() } }] : []; },
    title: a => `${a.d.na} et ${a.d.nb}`,
    open: ['{na} vend {s} % de sa production ({w}) à {nb}. Au-delà de la moitié, l’une ne vit plus sans l’autre.', '{nb} achète {s} % de ce que fait {na} ({w}) : leurs comptes sont séparés, leur sort ne l’est plus.'],
    cause: () => 'Dans une même maison, elles se vendent à prix coûtant et partagent leur caisse.',
    after: () => [['Sans réponse', 'rien ne change ; la prochaine revue est dans un an']],
    options(a) {
      const { b, g } = a.d, k = a.d.a, done = f => () => { const e = f(); if (!e) { state.halfNext = state.day + 365; progMemo.k = ''; } return e; }, O = [], T = planFeeds({ b });
      if (k.startsWith('firm:')) { const x = firmById(Number(k.slice(5))); if (x && !x.closed) { const no = pactStakeNo(b, x) || pactNo(k, g); O.push({ id: 'stake', x: 'r', label: `Entrer pour ${fmtP(PROG.pact.stake * 100)} %, avec un pacte`, when: 'Tout de suite', cost: 0, on: !no, why: no, text: `Payés par ${a.d.nb}, en parts nouvelles. La moitié de la production lui est réservée tant qu’elle les tient.`, run: done(() => pactSignStake(b, g, k)) }); if (stateRuns()) O.push({ id: 'whole', x: 'r', label: 'L’acheter en entier', when: 'Tout de suite', cost: wholeCost(x), why: wholeNo(x) || affPay(wholeCost(x)), text: 'Elle reste une société à part, à l’État, et peut ensuite entrer dans la maison.', run: done(() => stateBuyWhole(x.id)) }); } }
      else {
        if (isGroup(k) && !subsOf(k).length && !state.enterprises[b].parent) O.push({ id: 'hold', x: 'r', label: `${a.d.nb} la détient`, when: 'Tout de suite', cost: 0, on: true, text: 'Elle garde ses comptes ; ses dividendes, ses ordres et sa caisse passent par la holding.', run: done(() => setParent(k, b)) });
        if (isGroup(k) && isGroup(b)) O.push({ id: 'merge', x: 'r', label: 'Les réunir en une société', when: 'Tout de suite', cost: Math.round(moveDue(publicSites(k).map(f => f.id), b)), why: waitBought(k) || waitBought(b) ? 'Une société achetée reste entière six mois.' : '', text: 'Une seule caisse, un seul compte.', run: done(() => halfMerge(k, b)) });
        if (T) { const P = chainPlan(T); O.push({ id: 'plan', x: 'r', label: 'Réorganiser toute la filière', when: 'Tout de suite', cost: Math.round(P.due + P.top), on: !O.length, why: affPay(P.due), text: `${fmt(P.K.reduce((s, z) => s + z.sites.length, 0))} sites en ${fmt(P.K.length)} ${P.K.length > 1 ? 'sociétés' : 'société'}, chacun là où livrer coûte le moins${P.K.length > 1 ? `, détenues par ${ENTERPRISES[T].name}` : ''}.${P.top >= 1 ? ` Le Trésor complète leurs caisses jusqu’à un mois de charges : ${fmt(P.top)}, selon ce qu’il a.` : ''}`, run: done(() => runChainPlan(T)) }); } }
      O.push({ id: 'no', x: 'r', label: 'Les laisser séparées', when: 'Tout de suite', on: !O.some(o => o.on), text: 'Elles continuent au prix du marché.', run: done(() => null) }); return O;
    },
  },
});
