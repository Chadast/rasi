// ================= Les programmes en chaîne (26 décembre 2026) =================
// Un programme qui bâtit une chaîne annonce tout avant la signature : les sites, les gens, la recherche, l'ouvrage qui ferait goulot, les sociétés privées à remplir. Une seule signature.
// L'argent vient maillon par maillon : le suivant se prépare au deuxième versement du précédent, et se bâtit quand le précédent est livré. L'agence a son équipe de recherche et son envoyé.
// Valeurs : PSERIES (data_programmes.js). Conception : claude/parts-holdings-programmes-rasi.md, partie 8
const seriesDepth = (t, seen = []) => seen.includes(t) ? 0 : 1 + Math.max(0, ...Object.keys(inputsOf(FACILITIES[t])).map(g => typesOf(g).find(k => FACILITIES[k].output === g)).filter(Boolean).map(k => seriesDepth(k, [...seen, t])));
const itemTrade = it => it.t === 'p' ? ((PROJECTS[it.type].effect) || {}).facility || null : null;
// Remplir avant de bâtir : les sociétés privées du métier dont moins de la moitié des postes sont tenus, avec l'aide qui lève ce qui les bloque
const fillOf = x => agencies().flatMap(a => a.fills || []).find(z => z.firm === x.id && z.status === 'run') || null;
const fillFloor = f => { const z = f.firm && (state.agencies || []).length ? agencies().flatMap(a => a.fills || []).find(y => y.firm === f.firm && y.status === 'run' && y.price) : null; return z ? z.price : 0; };
function fillHelp(x, f) { // ce qui l'arrête d'abord, et l'enveloppe que l'agence y met ; null : rien que l'argent puisse lever
  const def = FACILITIES[f.type], per = siteOutputMonth(def, Object.fromEntries(Object.keys(def.max).map(q => [q, maxOf(f, q)]))) * PSERIES.fill.posts, why = (f.blockers || [])[0] || '', g = siteGood(f), mk = marketPrice(g);
  if (def.special === 'ranch') return f.herdOrder && !f.herdOrder.arrived ? { help: 'herd', v: PROG.herd * (GOODS.cattle.importPrice + 60), per } : null;
  const mc = siteMarginalCost(f) || mk, price = Math.max(mc * 1.05, mk); if (price > mk * 1.5) return null; // il produirait à perte même aidé
  const inp = Object.entries(inputsOf(def, f)).reduce((t, [i, q]) => t + q * per * marketPrice(i), 0), pay = fillPay(f), gap = (price - mk * INCENT.sndShare) * per;
  const help = /intrant|matière|impayé|trésorerie|caisse/.test(why) ? 'stock' : f.marginIdle || /prix sous|stock du site plein|chômage technique/.test(why) ? 'buy' : Object.values(f.open || {}).reduce((t, n) => t + n, 0) >= 1 ? 'jobs' : 'buy';
  const loan = inp * PSERIES.fill.stockMonths + pay, gift = gap * 2 + (help === 'jobs' ? INCENT.tools.jobs.pay * firmPosts(f) * PSERIES.fill.months : 0);
  return { help, price, per, v: Math.max(200, loan + gift), net: gift + loan * PSERIES.fill.risk }; // l'avance se rend : on n'en compte que le risque
}
const fillPay = f => Object.keys(FACILITIES[f.type].max).reduce((t, q) => t + maxOf(f, q) * PSERIES.fill.posts * WAGES[q], 0); // un mois de paie, postes promis tenus
const firmPosts = f => Object.keys(FACILITIES[f.type].max).reduce((t, q) => t + maxOf(f, q), 0), firmHeld = f => Object.values(f.workers || {}).reduce((t, n) => t + n, 0);
function fillsFor(t, need) { // jusqu'à couvrir « need » par mois, l'aide la moins chère d'abord ; jamais plus cher que bâtir
  const unit = typeCost(facilityTemplate(t)) / Math.max(1e-9, siteOutM(t)), out = []; let got = 0;
  const L = liveFirms().filter(x => x.type === t && !fillOf(x)).map(x => ({ x, f: siteOfFirm(x) })).filter(o => o.f && firmPosts(o.f) >= 2 && firmHeld(o.f) < firmPosts(o.f) * 0.5)
    .map(o => { const h = fillHelp(o.x, o.f), gain = h ? h.per - (o.f.lastOutput || 0) * WEEKS_PER_MONTH : 0; return h && gain > 0 && (h.net ?? h.v) < unit * gain * PSERIES.fill.cheaper ? { ...o, h, gain } : null; }).filter(Boolean).sort((a, b) => a.h.v / a.gain - b.h.v / b.gain);
  for (const o of L) { if (got >= need * 0.95 || out.length >= PSERIES.fill.max) break; got += o.gain; out.push({ t: 'fill', firm: o.x.id, f: o.f.id, trade: t, help: o.h.help, price: o.h.price, v: Math.round(o.h.v), cost: Math.round(o.h.v), x: o.f.x, y: o.f.y }); }
  return { items: out, got };
}
// L'ouvrage qui ferait goulot : une piste si un site n'est pas relié au port, un entrepôt si le plus proche est à plus de deux jours
function seriesNeck(S) {
  const cells = [...new Set(S.map(s => idx(s.x, s.y)))].map(i => state.cells[i]); if (!cells.length) return null;
  const f = cellOf(portDepot()), comp = roadComponent(f), off = cells.filter(c => !comp.has(idx(c.x, c.y)) && !c.road).sort((a, b) => cartDays(f, b) - cartDays(f, a));
  const W = warehouses().map(cellOf), far = cells.map(c => ({ c, d: Math.min(99, ...W.map(w => cartDays(w, c))) })).sort((a, b) => b.d - a.d)[0];
  if (far && far.d > PSERIES.neckDays && !state.projects.some(p => p.type === 'warehouse' && ['active', 'queued'].includes(p.status) && cartDays(p, far.c) <= 2)) { const s = progSites('warehouse', 1, [far.c])[0]; if (s) return { it: { ...s, urgent: true }, why: `Le premier entrepôt est à ${fmt(Math.round(far.d * 10) / 10)} jours de charrette de ${cityName(far.c)} : tout s’y arrêterait.`, to: 'Transports' }; }
  if (off[0] && off.length >= cells.length / 2) return { it: { t: 'road', from: { x: f.x, y: f.y }, dest: { x: off[0].x, y: off[0].y }, paved: false, urgent: true }, why: `Aucune piste ne relie ${cityName(off[0])} au port.`, to: 'Travaux publics' };
  return null;
}
// La recherche dont la chaîne a besoin pour ne pas travailler à perte : les améliorations qui la rendent moins chère que l'import, ou que le prix de l'acheteur
function seriesLab(g) {
  const S = substitutions().find(x => x.g === g); if (!S) return [];
  return S.path.filter(k => !techDone(k) && !R_().programs.some(p => p.tech === k)).slice(0, PSERIES.lab.max);
}
const labFar = k => !!teamMissing(k, 1); // l'équipe se prend au pays ; s'il y manque quelqu'un, elle vient de l'étranger, à son prix
const labCost = k => { const P = programPlan(k, 1, 'normal'), c = teamCrew(1, 1); return P.cost + (labFar(k) ? P.months * ((c.D + 1) * (farWage('D') - WAGES.D) + c.T * (farWage('T') - WAGES.T)) : 0); };
// Les rounds d'un programme deviennent des maillons, de la matière au produit
function seriesOf(k, a, R) {
  const all = R.flatMap(r => r.items), S = all.filter(itemTrade), G = {}, rest = all.filter(it => !itemTrade(it)); for (const it of S) (G[itemTrade(it)] = G[itemTrade(it)] || []).push(it);
  const T = Object.keys(G).sort((x, y) => seriesDepth(x) - seriesDepth(y)), fills = {}; if (!T.length) return null;
  for (const t of T) { const n = G[t].length, F = fillsFor(t, n * siteOutM(t)); if (F.items.length) { fills[t] = F.items; G[t] = G[t].slice(0, Math.max(0, n - Math.floor(F.got / siteOutM(t) + 0.2))); } }
  const neck = seriesNeck(T.flatMap(t => G[t])), rounds = T.map(t => ({ name: FACILITIES[t].name, link: t, items: [...(fills[t] || []), ...G[t]] })).filter(r => r.items.length); if (!rounds.length) return null;
  if (neck) { rounds[0].items.unshift(neck.it); rounds[0].neck = neck; } if (rest.length) rounds.push({ name: 'Machines et reste', items: rest });
  const lab = a.good ? seriesLab(a.good) : [], extra = lab.reduce((t, x) => t + labCost(x), 0) + (a.buyer ? envoyCost(a.buyer.c) * 2 : 0); for (const r of rounds) r.extra = extra / rounds.length;
  return { rounds, lab, neck };
}
const envoyCost = c => Math.round((MISSIONS[c].cost[0] + MISSIONS[c].cost[1]) / 200) * 100;
// Ce que la chaîne demande, maillon par maillon
function seriesNeeds(rounds) {
  return rounds.map(r => { const def = r.link && FACILITIES[r.link], n = r.items.filter(it => itemTrade(it) === r.link).length, men = {}, mat = {}; if (def) for (const q in def.start) men[q] = def.start[q] * n; for (const it of r.items) if (it.t === 'p') for (const [g, q] of Object.entries(PROJECTS[it.type].materials || {})) if (!GOODS[g].well) mat[g] = (mat[g] || 0) + q; return { r, n, fill: r.items.filter(it => it.t === 'fill' || it.t === 'herd').length, men, mat, cost: roundCost(r) + (r.extra || 0) }; });
}
const menText = M => Object.entries(M).filter(([, n]) => n > 0).map(([q, n]) => `${fmtP(n)} ${q}`).join(', ');

// ---------- L'argent d'une série : signé en une fois, appelé maillon par maillon ----------
function openLink(a, i) { const R = a.rounds[i]; if (!R || R.signed !== undefined) return; Object.assign(R, { parts: a.parts, cost: roundCost(R) * 1.05 + (R.items.length ? PROG.staffMonth * 6 : 0) + (R.extra || 0), called: 0, calls: 0, spent: 0, signed: state.day }); agencyCall(a, R); }
function signSeries(a, parts, X) {
  a.parts = parts; a.total = X.cost; a.status = 'works'; a.signed = state.day; if (parts.partner) a.partner = { c: X.partner, s: parts.partner, until: state.day + PROG.mount.partnerYears * 365 };
  openLink(a, a.round); addLog(`${a.name} : une signature pour toute la chaîne, ${fmt(Math.round(X.cost))} en ${fmt(a.rounds.length)} maillon${a.rounds.length > 1 ? 's' : ''}.${a.lab && a.lab.length ? ` L’équipe de l’agence commence « ${TECHS[a.lab[0]].name} ».` : ''}`); return null;
}
const buyerOk = a => !a.buyer || (state.contracts || []).some(c => c.good === a.good && c.endDay > state.day && c.id > a.id) || activeAgreements().some(g => g.id > a.id && (g.lines || []).some(l => l.side === 'buy' && l.good === a.good));
// Chaque semaine : la recherche et l'envoyé de l'agence, et le maillon suivant
function seriesWeek(a) {
  const R = a.rounds[a.round], next = a.rounds[a.round + 1];
  if (next && next.signed === undefined && ((R.calls || 0) >= 2 || R.called >= R.cost - 1 && (R.spent || 0) >= R.called * PROG.nextAt)) { openLink(a, a.round + 1); addLog(`${a.name} : « ${next.name.toLowerCase()} » se prépare, son argent est appelé. Il se bâtira quand « ${R.name.toLowerCase()} » sera livré aux quatre cinquièmes.`); }
  if (a.lab && a.lab.length && !R_().programs.some(p => p.ag === a.id)) { a.lab = a.lab.filter(k => !techDone(k)); const k = a.lab.find(x => techAvailable(x) && !R_().programs.some(p => p.tech === x)); if (k && a.cash > 500) { const far = labFar(k); R_().programs.push({ id: state.nextId++, tech: k, teams: 1, held: 1, leadD: 1, pace: 'normal', startDay: state.day, spent: 0, cost: labCost(k), ag: a.id, ...(far ? {} : { home: true }) }); holdTeams(); researchDepot(true); addLog(`${a.name} : son équipe${far ? ', venue de l’étranger,' : ''} travaille à « ${TECHS[k].name} ».`); } }
  if (a.buyer && !buyerOk(a)) buyerWeek(a);
}
// L'envoyé de l'agence : il propose le bien au meilleur acheteur ; sans réponse signée, il va voir le suivant ; après trois pays, le programme s'arrête
function buyerWeek(a) {
  const B = a.buyer, m = state.missions.find(x => x.ag === a.id), O = state.offers.filter(o => o.good === a.good && o.kind === 'buyer'); if (m || O.length) return;
  if (B.day && state.day - B.day < 14) return; const L = chainBuyers(a.good).filter(b => b.open && MISSIONS[b.c] && !(B.seen || []).includes(b.c)), b = !B.seen ? L.find(x => x.c === B.c) || L[0] : L[0];
  if (!b || (B.seen || []).length >= PSERIES.buyers) { a.status = 'done'; a.end = state.day; a.verdict = 'aucun acheteur n’a signé'; addLog(`${a.name} : aucun acheteur n’a signé. L’agence s’arrête avant de bâtir et rend ${fmt(Math.round(Math.max(0, a.cash)))} au Trésor.`); (state.progDay = state.progDay || {})[a.kind] = state.day + 730; agencyEmpty(a); return; }
  const v = envoyCost(b.c); if (a.cash < v) { a.wait = 'argent'; return; } a.cash -= v; agencySpent(a, v); extOut('foreign', v);
  const w = Math.max(1, Math.round((MISSIONS[b.c].months[0] + MISSIONS[b.c].months[1]) / 2 * WEEKS_PER_MONTH)); B.seen = [...(B.seen || []), b.c]; B.c = b.c; B.day = state.day + w * 7;
  state.missions.push({ id: state.nextId++, country: b.c, startDay: state.day, endDay: state.day + w * 7, cost: v, weekly: 0, spent: v, mandate: { kind: 'sell', good: a.good, monthly: Math.max(1, Math.round(Math.min(a.vol, b.max))), price: Math.round(b.price * 100) / 100 }, ag: a.id });
  addLog(`${a.name} : son envoyé part vers ${MARKETS[b.c].name} vendre ${cargo(a.good, Math.round(Math.min(a.vol, b.max)))} par mois.`);
}
// ---------- Le contrat de remplissage : l'agence lève ce qui bloque, la société tient 75 % de ses postes en six mois ----------
const FILL_SAY = { herd: 'des bêtes à crédit', stock: 'matière et paie avancées, achat garanti', buy: 'achat garanti, paie avancée', jobs: 'une prime par embauche, achat garanti' };
function fillStart(a, it) {
  const x = firmById(it.firm), f = facilityById(it.f); if (!x || x.closed || !f || f.ruin) { it.done = true; it.fail = 'la société a fermé'; return null; } if (a.cash < it.v) return 'caisse';
  const z = { firm: x.id, f: f.id, name: x.name, t: f.type, help: it.help, price: it.price, v: it.v, left: it.v, spent: 0, base: firmHeld(f), posts: firmPosts(f), day: state.day, due: state.day + Math.round(PSERIES.fill.months * 30.44), status: 'run' };
  if (it.help === 'herd') { const r = cattleRoute(), v = PROG.herd * (GOODS.cattle.importPrice * (sellsAt(r, 'cattle') || 1) + routeFreight(r) * GOODS.cattle.tons); if (a.cash < v) return 'caisse'; a.cash -= v; agencySpent(a, v); extOut('imports', v); worldTrade(r, 'cattle', -PROG.herd); a.herds = [...(a.herds || []), { ids: [f.id], day: state.day + (ROUTES[r].weeks || 4) * 14 }]; z.spent = v; z.left = 0; }
  (a.fills = a.fills || []).push(z); it.done = true; addLog(`${a.name} : contrat de remplissage avec ${x.name}, ${FILL_SAY[it.help]}. Elle doit tenir ${fmtP(PSERIES.fill.posts * 100)} % de ses postes le ${shortDate(z.due)}.`); return null;
}
function fillWeek(a, z) {
  const x = firmById(z.firm), f = facilityById(z.f); if (!x || x.closed || !f || f.ruin) { z.status = 'gone'; return; }
  for (const q in FACILITIES[f.type].max) { const w = Math.ceil(maxOf(f, q) * PSERIES.fill.posts - 1e-9); if ((f.wanted[q] || 0) < w) f.wanted[q] = w; } // le contrat l'engage à ouvrir ses postes
  const g = siteGood(f), aid = v => { v = Math.min(z.left, Math.max(0, a.cash), v); if (!(v > 0.01)) return 0; a.cash -= v; agencySpent(a, v); x.cash += v; txn(x, 'subs', v, '', 0, 'contrat de remplissage'); z.left -= v; z.spent += v; return v; };
  if (z.help === 'jobs' && z.left > 0) aid(Math.max(0, firmHeld(f) - z.base) * INCENT.tools.jobs.pay / WEEKS_PER_MONTH);
  if (z.help !== 'herd' && z.left > 1) {
    // Une avance quand la caisse ne paie plus un mois de matière et de salaires : elle se rend sur ses ventes
    const def = FACILITIES[f.type], per = siteOutputMonth(def, f.wanted), want = Object.entries(inputsOf(def, f)).reduce((t, [i, q]) => t + q * per * marketPrice(i), 0) + fillPay(f), lack = Math.min(want - x.cash, z.left, a.cash);
    if (lack > 20) { a.cash -= lack; agencySpent(a, lack); x.cash += lack; txn(x, 'subs', lack, '', 0, 'contrat de remplissage'); z.left -= lack; z.spent += lack; const c = a.credits.find(k => k.fill && k.w === 'firm:' + x.id); if (c) { c.bal += lack; c.of += lack; } else a.credits.push({ w: 'firm:' + x.id, bal: lack, of: lack, day: state.day, fill: true }); }
    // L'achat garanti : la Société de distribution prend l'invendu à une part du prix du marché, l'agence paie la différence
    if (state.snd) { const pm = Math.min(z.price, marketPrice(g)) * INCENT.sndShare, gap = Math.max(0.01, z.price - pm), n = Math.min(Math.max(0, x.unsold[g] || 0), Math.max(0, state.snd.cash) / Math.max(1e-9, pm), z.left / gap, Math.max(0, a.cash) / gap); if (n > 0.05) { const v = n * pm; state.snd.cash -= v; state.snd.week.purchases += v; state.snd.cum.purchases += v; x.unsold[g] -= n; x.cash += v; txn(x, 'sale', v, g, n, 'achat garanti'); sndReceive(g, n, pm); sndCollect(f, g, n); aid(n * gap); } }
  }
  z.posts = firmPosts(f); const last = state.day >= z.due - 91; if (last) { z.sum = (z.sum || 0) + firmHeld(f); z.n = (z.n || 0) + 1; } z.held = last ? Math.round(z.sum / z.n) : firmHeld(f); if (state.day < z.due) return; // jugée sur la moyenne des trois derniers mois, pas sur un seul jour
  const ok = z.held >= z.posts * PSERIES.fill.posts - 0.5; z.status = ok ? 'ok' : 'ko'; if (ok) { addLog(`${z.name} tient son contrat : ${fmtP(z.held)} postes occupés sur ${fmtP(z.posts)}.`); return; }
  const c = a.credits.find(k => k.fill && k.w === 'firm:' + x.id && k.bal > 0.5), v = c ? Math.min(c.bal, Math.max(0, x.cash - protectedCash(x))) : 0; if (v > 0) { x.cash -= v; c.bal -= v; a.cash += v; a.in.back = (a.in.back || 0) + v; txn(x, 'repay', -v, '', 0, a.name); }
  addLog(`${z.name} n’a pas tenu son contrat : ${fmtP(z.held)} postes occupés sur ${fmtP(z.posts)}.${v >= 1 ? ` Elle rend ${fmt(Math.round(v))}.` : ''}`);
}
// À la fin, les sites bâtis par l'agence entrent dans la même société
function seriesCompany(a) {
  const F = [], seen = new Set(); for (const it of a.rounds.flatMap(R => R.items)) { const t = itemTrade(it); if (!t || !(it.p > 0) || it.fail) continue; const f = state.facilities.find(z => z.type === t && z.x === it.x && z.y === it.y && !z.firm && !z.ruin && !seen.has(z.id) && !isGroup(entKeyOf(z))); if (f) { seen.add(f.id); F.push(f); } }
  if (F.length < 2 || new Set(F.map(f => f.type)).size < 2) return; const no = createGroup(F.map(f => f.id), `Compagnie ${ofGood(a.good)}`.slice(0, 40), true); a.company = no ? null : Object.keys(state.enterprises).filter(isGroup).pop(); if (no) addLog(`${a.name} : ses sites restent aux entreprises de leur métier. ${no}`);
}
// ---------- Un complexe en un seul contrat : une chaîne signée peut être confiée entière à une maison de grands travaux (Charles, 26 décembre 2026) ----------
const grandFirms = () => btpAll().filter(a => kindOf(a) === 'grand' && !guestShut(a));
const wholeKinds = a => new Set(a.rounds.flatMap(R => R.items).map(itemTrade).filter(Boolean)).size;
const wholeAsk = a => a.series && a.status === 'works' && a.whole === undefined && (a.total || 0) >= BTP.whole.from && wholeKinds(a) >= 2 && worksOpen() && grandFirms().length > 0;
// Ce que coûteraient ses ouvrages : au devis, avec la marge de la maison moins la remise du contrat unique
const wholePrice = (a, g) => Math.round(a.rounds.flatMap(R => R.items).filter(it => !it.p && !it.done && !['fill', 'pay', 'herd'].includes(it.t)).reduce((t, it) => t + itemCost(it), 0) / BTP.usual * (1 + btpMargin(g, 1, 5)) * (1 - BTP.whole.cut) / 100) * 100;
// Un ouvrage de la chaîne va droit à elle, sans appel d'offres ; si elle ne peut pas le prendre, il suit la voie ordinaire
function wholeAward(a, p) {
  const g = btpFirm(a.whole); if (!g || guestShut(g) || p.type !== 'road' && siteError(PROJECTS[p.type], cellAt(p.x, p.y), p)) return false; const plan = lotPlan([p]), R = projectRegion(p), b = lotBids([p], plan, R, 'agence').find(x => x.a === g && !(x.with || []).length); if (!b) return false;
  const win = { ...b, price: Math.round(b.price * (1 - BTP.whole.cut) / 10) * 10, out: false }; return !clientShort(p, win.price) && awardTender(p, win, [win], plan, R);
}
Object.assign(AFFAIRS, {
  progwhole: { // une grande chaîne vient d'être signée : un seul contrat, ou des appels d'offres maillon par maillon
    subject: 'works', ministry: 'works', with: 'economy', sort: () => 'pros', check: () => agencies().filter(wholeAsk).map(a => ({ key: `progwhole:${a.id}`, prio: 70, v: Math.round(a.total), d: { n: a.name } })),
    ag: a => agencyById(Number(a.key.split(':')[1])), title(a) { const g = this.ag(a); return `${g ? g.name : 'Programme'} : qui bâtit la chaîne`; }, open: ['la chaîne est signée. Une maison de grands travaux peut la bâtir en entier, sur un seul contrat.'],
    cause(a) { const g = this.ag(a); if (!g) return ''; return `Ses maillons : ${g.rounds.map(R => R.name.toLowerCase()).join(', ')}. Par appels d’offres, chaque ouvrage attend ${fmt(BTP.tenderWeeks)} semaines avant de commencer.`; },
    after: () => [['Sans réponse', 'chaque ouvrage part en appel d’offres']],
    options(a) { const g = this.ag(a); if (!g || g.whole !== undefined) return []; return [{ id: 'no', x: 'w', on: true, label: 'Des appels d’offres', when: 'Ouvrage par ouvrage', text: 'Plusieurs entreprises se partagent la chaîne, et les prix se comparent.', run: () => { g.whole = null; return null; } },
      ...grandFirms().map(x => ({ id: 'w' + x.id, x: 'w', on: false, label: `Un seul contrat avec ${x.name}`, when: 'Dès maintenant, sans appel d’offres', text: `Environ ${fmt(wholePrice(g, x))} pour les ouvrages, soit ${fmt(BTP.whole.cut * 100)} % de moins que son prix ordinaire. Elle répond de tous les retards. Aucun autre prix à comparer.`, run: () => { g.whole = x.id; addLog(`${g.name} : ${x.name} bâtit toute la chaîne, sur un seul contrat.`); return null; } }))]; },
  },
  progover: { // le devis de la chaîne déborde de plus de 15 % : l'agence ne prend pas l'argent sans une autre signature
    subject: 'treasury', ministry: 'finance', sort: () => 'budget', check: () => agencies().filter(a => a.status === 'works' && a.more > 0).map(a => ({ key: `progover:${a.id}:${a.round}`, prio: 84, v: Math.round(a.more), d: { n: a.name, c: fmt(Math.round(a.more)) } })),
    ag: a => agencyById(Number(a.key.split(':')[1])), title(a) { const g = this.ag(a); return `${g ? g.name : 'Programme'} : le devis déborde`; }, open: ['les travaux coûtent plus que ce que vous aviez signé. Il manque {c}.'],
    cause(a) { const g = this.ag(a); if (!g) return ''; return `Signé : ${fmt(Math.round(g.total))}. Déjà ajouté : ${fmt(Math.round(g.over || 0))}. Le maillon en cours est « ${g.rounds[g.round].name.toLowerCase()} », ${fmt(g.round + 1)} sur ${fmt(g.rounds.length)}.`; },
    after: () => [['Sans réponse', 'l’agence attend, ses chantiers s’arrêtent faute d’argent']],
    options(a) { const g = this.ag(a); if (!g) return []; const v = g.more, pay = f => () => { f(); g.over = (g.over || 0) + v; g.more = 0; const R = g.rounds[g.round]; R.over = (R.over || 0) + v; R.cost += v; R.called += v; g.total += v; return null; };
      return [{ id: 'state', x: 'o', on: true, label: 'L’État ajoute l’argent', when: 'Dès que le Trésor le peut', cost: v, text: 'La chaîne va au bout.', run: pay(() => { g.due += v; }) }, { id: 'levy', x: 'o', label: 'Une levée au pays', when: 'Dans un mois', on: false, why: levyCapacity() < v ? 'L’épargne n’a pas de quoi.' : '', text: `À rendre dans ${fmt(PROG.mount.years)} ans.`, run: pay(() => { (g.toLevy = g.toLevy || {}).levy = (g.toLevy.levy || 0) + v; }) },
        { id: 'cut', x: 'o', label: 'S’arrêter à ce maillon', when: 'L’agence finit ce qui est commencé', on: false, text: 'Les maillons suivants ne se bâtissent pas.', run: () => { g.rounds.length = g.round + 1; for (const it of g.rounds[g.round].items) if (!it.p && !it.done) it.done = true; g.more = 0; return null; } }]; },
  },
});
