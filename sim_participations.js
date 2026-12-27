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
const roomNow = () => Math.max(0, spendableCapital() - (state.pendingCapital || 0));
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
  if (P && state_ > 0) { P.cash += state_; txn(P, 'subs', state_, '', 0, e.name || 'filiale'); plAdd(P, 'subs', state_); return 0; }
  return state_;
}
// ---------- La holding : une grande entreprise publique détient les petites (24 décembre 2026, décision de l'auteur) ----------
// Une petite paraît deux fois, dans la liste des entreprises et dans les actifs de la grande, mais sa valeur ne compte qu'une fois dans le patrimoine de l'État
const parentOf = e => e && e.parent && state.enterprises[e.parent] || null;
const subsOf = t => groupKeys().filter(k => state.enterprises[k].parent === t && publicSites(k).length);
const subsValue = t => subsOf(t).reduce((s, k) => s + Math.max(0, entValue(k).v) * stateShare(state.enterprises[k]), 0);
const canHold = () => liveEnts().filter(t => !state.enterprises[t].parent);
function setParent(t, to) {
  const e = state.enterprises[t]; if (!e || !isGroup(t)) return 'Seule une société de district peut entrer dans une autre.';
  if (!to) { delete e.parent; addLog(`${e.name} est de nouveau détenue directement par l’État.`); return null; }
  if (to === t || !state.enterprises[to] || state.enterprises[to].parent || subsOf(t).length) return 'Cette entreprise ne peut pas la détenir.';
  e.parent = to; addLog(`${ENTERPRISES[to].name} détient désormais ${e.name} : ses dividendes lui reviennent.`); return null;
}
// Retirer de l'argent d'une caisse : toute l'année, sans descendre sous un mois de charges. Une entreprise endettée rembourse d'abord.
const entFloor = t => (entChargesMonth(t) || 0) * RESTR.keepMonths;
const entFreeCash = t => Math.max(0, Math.floor(state.enterprises[t].cash - entFloor(t)));
function withdrawCash(t, v, force = false) {
  const e = state.enterprises[t]; if (!e) return 'Cette entreprise n’existe plus.';
  v = Math.min(Math.round(v), entFreeCash(t)); if (!(v >= 1)) return 'Rien à retirer : sa caisse ne garde que son mois de charges.';
  const debt = Math.min(v, Math.max(0, e.advance || 0)), rest = v - debt;
  if (!force && rest > 0 && e.cash - v < (entChargesMonth(t) || 0) * IDLE_CASH_MONTHS - 1) { const no = voiceBlocks(t, { kind: 'take', v }); if (no) return no; }
  e.cash -= v;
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
  { const v = Math.min(Math.round(e.lossCash || 0), entLinked(t, 'opex') ? Math.max(0, entCapLeft()) : 0);
    if (v >= 50) out.push({ id: 'aid', on: false, gain: null, cost: v, label: `Payer ses pertes : ${fmt(v)}`, text: `Pris sur le budget voté pour les entreprises publiques. Cela ne corrige rien, cela donne du temps.${isMixed(e) ? ' L’État reçoit des actions neuves.' : ''}`, say: 'Sans autre mesure, je reviendrai vous voir dans six mois.', run: () => { if (v > spendableCapital()) return NO_CAPITAL; stateBrings(t, v); e.cash += v; e.subsidies = (e.subsidies || 0) + v; state.pendingSubsidies += v; noteEntCap(t, 'subsidy', v); return null; } }); }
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
    e.cash += v; e.capital = (e.capital || 0) + v; plAdd(e, 'issue', v);
    const pay = Math.min(e.advance || 0, v); if (pay > 0) { e.cash -= pay; e.advance -= pay; flow('advanceRepaid', pay); }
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
  if (a.kind === 'office') { add(PROJECTS.houseBlock.materials, planLeft(a) / PROG.house.places); for (const L of lotsLive(a)) add(PROJECTS.houseBlock.materials, Math.max(0, L.n - L.begun)); } else if (a.status === 'works') for (const R of a.rounds.slice(a.round, a.series ? undefined : a.round + 1)) for (const it of R.items) if (it.t === 'p' && !it.p && !it.done) add(PROJECTS[it.type].materials);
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
  for (const k of state.pacts) { const x = pactFirm(k.s), a = k.b.startsWith('ag:') && agencyById(Number(k.b.slice(3))); if (k.s.startsWith('firm:') && (!x || x.closed) || k.b.startsWith('ag:') && (!a || a.status === 'done') || k.b === 'a:' + OFFICE_ID && !worksOffice()) continue; if (k.until <= state.day) { addLog(`Le pacte entre ${pactName(k.b)} et ${pactName(k.s)} (${GOODS[k.g].name.toLowerCase()}) est arrivé à son terme.`); continue; } keep.push(k); }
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
