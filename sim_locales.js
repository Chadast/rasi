'use strict';
// Rasi – les entreprises de travaux nées au pays (décisions de Charles, 26 décembre 2026, 11 h 50 à 12 h 06). Un technicien d'ici, après deux ans dans une entreprise étrangère,
// démissionne et s'installe ; ou des expatriés d'Irin viennent avec leur argent et deviennent de Rasi. La suivante ne naît que si le carnet de toutes les locales est plein.
// Trois sources de travail : les marchés jusqu'à leur taille, les petits chantiers des districts et du privé, et la sous-traitance des lots de plusieurs bâtiments. Valeurs : BTP.locals.
const nationals = () => (state.btpGuests || []).filter(homeBtp);
const homeTechMax = a => 1 + a.btp.cls + (a.extra || 0); // une jeune entreprise a un technicien, son fondateur ; elle en prend un de plus à chaque taille ; extra, ceux des maisons qu'elle a absorbées
const homeSpace = a => BTP.sitesPerT * Math.min(homeTechMax(a), btpTechs(a).home + localT() + foreignTechs()) - btpLots(a).length; // ce qu'elle peut encore suivre
const foreignTechs = () => btpAll().reduce((t, b) => t + (homeBtp(b) ? 0 : btpTechs(b).home), 0); // les techniciens d'ici chez les étrangères : une locale peut les reprendre
const homeFull = a => btpLots(a).length >= BTP.sitesPerT * homeTechMax(a);
const homeStuck = a => homeFull(a) || homeSpace(a) < 2; // la dernière place reste pour un marché à elle, ou un chantier qu'on lui revend

// ---------- Naître ----------
// L'ancienneté des techniciens d'ici chez une entreprise étrangère : le jour où chacun y est entré
function techsSince(a) { const X = btpTechs(a), L = X.since = X.since || []; while (L.length < Math.floor(X.home)) L.push(state.day); if (L.length > X.home) L.length = Math.max(0, Math.floor(X.home)); }
const homeYears = a => Math.min(BTP.locals.years, kindInfo(a).years || BTP.locals.years); // une maison de métier forme plus vite
const techReady = () => btpAll().filter(a => !homeBtp(a) && btpTechs(a).home >= 1 && ((btpTechs(a).since || [])[0] ?? Infinity) <= state.day - homeYears(a) * 365).sort((x, y) => btpTechs(x).since[0] - btpTechs(y).since[0])[0] || null;
const expatsReady = () => ownLaw('etrangers') !== 'ferme' && relationOf('irin') >= BTP.homeRun.relMin && !(state.expatNext > state.day);
function homeBirth() {
  if (!worksOpen() || !state.patrons || state.homeNext > state.day) return; const N = nationals(); if (N.some(a => !homeStuck(a))) return;
  if (btpAll().reduce((t, a) => t + btpLots(a).length, 0) < BTP.sitesPerT) return; // il faut du travail
  const from = techReady(); if (from) homeResign(from); else if (expatsReady()) homeExpats();
}
function homeFound(L, o) {
  const num = state.homeN = (state.homeN || 0) + 1, id = 'pays' + num, last = L.name.split(' ').slice(1).join(' ') || L.name, name = `Travaux ${last}`, p = newPatron({ L, atelier: id, amb: 'bat', style: 'seul', from: o.from });
  const a = { id, num, national: true, guest: true, name: btpAll().some(x => x.name === name) ? `${name} ${num}` : name, origin: 'Rasi', from: o.from, profile: 'workers', margin: 0.12, wage: 1, productivity: 1, boss: p.id, born: state.day, firmId: state.nextId++, week: emptyAccounts(), cum: emptyAccounts(), unsold: {}, cash: o.cash, capital: o.own, loan: o.loan || 0, loan0: o.loan || 0, lender: o.lender || null,
    btp: { regions: [], cls: 0, done: 0, onTime: 0, streak: 0, sales: 0, cost: 0, penalties: 0, born: state.day, names: {}, techs: { home: 1, far: 0 } } };
  state.btpGuests.push(a); state.homeNext = state.day + BTP.locals.every; updateLabor(); return a;
}
// Il démissionne : son entreprise perd un technicien, et doit en trouver un autre
function homeResign(from) {
  const K = BTP.locals, need = K.capital * (1 - K.own), B = [...(state.vc && state.vc.cash >= need * 1.5 ? ['vc'] : []), ...patrons().filter(p => !p.atelier && !p.country && !p.admin && p.purse >= need * 2).sort((x, y) => y.purse - x.purse).slice(0, 1).map(p => 'p:' + p.id), ...(poolFree() >= need * 2 ? ['ep'] : [])], by = B[0]; if (!by) return;
  const own = savingsOut(K.capital * K.own); if (own < K.capital * K.own * 0.5) { if (own > 0) savingsIn(own); return; }
  if (by === 'ep') state.debt.reserve -= need; else payHolder(by, -need, false);
  const L = makeLeader(false); L.age = clamp(L.age, 26, 45); const X = btpTechs(from); X.home--; X.since.shift(); const a = homeFound(L, { cash: own + need, own, loan: need, lender: by, from: `technicien de ${from.name}` });
  addLog(`${L.name}, technicien de ${from.name} depuis ${homeYears(from) === 1 ? 'un an' : `${fmt(homeYears(from))} ans`}, démissionne et s’installe : ${a.name}. ${by === 'ep' ? 'L’Épargne populaire lui prête' : by === 'vc' ? 'Le fonds des diplômés lui avance' : `${patronById(Number(by.slice(2))).L.name} lui avance`} ${fmt(Math.round(need))}. ${from.name} doit trouver un autre technicien.`);
  homeEvent(a, `un technicien de ${from.name} part à son compte`);
}
// Des gens d'Irin viennent travailler à leur compte, avec leur argent : leur entreprise est de Rasi, sous les mêmes règles que les autres
function homeExpats() {
  const K = BTP.locals.expat, v = K.capital; state.expatNext = state.day + K.years * 365; state.nextId++; const S = settle('irin', { T: K.people }, homeCell()), L = makeLeader(false); L.age = clamp(L.age, 28, 50);
  flow('goldIn', v); extIn('investment', v); updateLabor(); const a = homeFound(L, { cash: v, own: v, from: 'venu d’Irin' });
  addLog(`${fmtP(S.people)} personnes arrivent d’Irin avec ${fmt(v)} pour bâtir à leur compte : ${a.name}, entreprise de Rasi.`); homeEvent(a, 'des gens venus d’Irin s’installent à leur compte');
}
const homeEvent = (a, why) => pushEvent('home:' + a.id, 1, `${a.name}, entreprise de travaux d’ici : ${why}.`, goTo('works', 'Entreprises', 'Entreprises de travaux'));

// ---------- Les petits chantiers : sous le seuil des appels d'offres, un district, une agence ou un privé traite avec elle de gré à gré ----------
function smallWork(p) {
  const K = BTP.locals, N = nationals(); if (!N.length || p.btp || !(p.private || p.district || p.agency) || p.jv || p.techKey || p.type === 'road' || p.type === 'segment' || !p.materials || !worksOpen()) return false;
  const plan = lotPlan([p]), R = projectRegion(p); if (plan.kind !== 'works' || plan.total < K.small || plan.total > BTP.from || siteError(PROJECTS[p.type], cellAt(p.x, p.y), p)) return false;
  const B = N.map(a => homeSpace(a) >= 1 ? btpBid(a, p, plan, R, N.length) : null).filter(Boolean).sort((x, y) => x.price - y.price), win = B[0]; if (!win || win.price > plan.total * K.dear || clientShort(p, win.price)) return false;
  if (!awardTender(p, { ...win, kind: 'works' }, B, plan, R)) return false; win.a.btp.small = (win.a.btp.small || 0) + 1; return true;
}

// ---------- La sous-traitance : une étrangère confie un par un les bâtiments d'un lot. Elle fournit les matériaux et paie les ouvriers ; la locale les encadre, contre une part des salaires ----------
const subFirm = p => p.sub ? (state.btpGuests || []).find(a => a.id === p.sub) || null : null;
// Qui sous-traite quoi, selon son profil (BTP.kinds) : la maison de métier jamais ; la loueuse, ses chantiers publics ; les autres, tout, sauf le rail et les conduites que les grands travaux posent eux-mêmes
const subOk = (a, p) => { const k = kindOf(a); return !homeBtp(a) && k !== 'craft' && p.type !== 'road' && (k !== 'rent' || tenderClient(p) !== 'prive') && !(k === 'grand' && (p.type === 'railLine' || ((PROJECTS[p.type] || {}).effect || {}).main)); };
const subWorth = p => { const g = btpBySite(p); return !!g && !p.via && subOk(g, p); };
const homeRoom = () => nationals().reduce((t, a) => t + Math.max(0, Math.floor(homeSpace(a))), 0);
const subPlans = (a, ps) => { const L = [].concat(ps); return L.every(p => subOk(a, p)) && homeRoom() >= L.length; };
// ---------- La revente : une loueuse gagne le marché et le revend, bâtiment par bâtiment, à des locales. Elle ne garde que l'écart, et répond du marché devant le client ----------
function rentBid(a, L, plan, R, here) {
  if (!nationals().length || !((plan.kind || 'works') === 'works' || plan.kind === 'turnkey' && plan.soft) || L.some(p => tenderClient(p) === 'prive' || p.type === 'road')) return null;
  const N = nationals().map(h => ({ h, left: Math.floor(homeSpace(h)), used: 0 })), out = [], own = []; // own : dans un paquet, ce qu'aucune entreprise d'ici ne peut prendre ; la loueuse le bâtit elle-même
  for (const p of L) {
    const P = lotPlan([p]), z = N.filter(x => x.left >= 1).map(x => ({ x, b: btpBid(x.h, p, P, R, 1) })).filter(q => q.b).map(q => { const v = Math.round(q.b.est * (1 + BTP.resale.home) / 10) * 10; return { ...q, v, need: btpNeed(q.b.est, v) }; }).filter(q => q.b.free - q.x.used >= q.need).sort((q, r) => q.v - r.v)[0]; if (!z) { if (!plan.size) return null; own.push(p); out.push(null); continue; }
    z.x.left--; z.x.used += z.need; out.push({ id: z.x.h.id, q: z.v, est: z.b.est, weeks: z.b.weeks });
  }
  if (own.length === L.length) return null; const mine = own.length ? btpBid(a, own, lotPlan(own), R, 1, 1, false) : null; if (own.length && (!mine || mine.free < mine.need)) return null; const S = out.filter(Boolean);
  const units = S.length * BTP.locals.sub.tech, more = btpTechsIn(a, R, units) - (here ? btpTechsIn(a, R) : 0), pay = localT() >= more ? WAGES.T : farWage('T'), est = S.reduce((t, z) => t + z.q, 0) + (mine ? mine.price / (1 + BTP.resale.gap) : 0) + fixedShare(a, units, plan.minWeeks) + more * pay * plan.minWeeks / WEEKS_PER_MONTH;
  return { a, price: Math.round(est * (1 + BTP.resale.gap) / 10) * 10, men: mine ? mine.men : null, est, need: mine ? mine.need : 0, free: mine ? mine.free : Math.max(0, btpFree(a)), weeks: Math.max(mine ? mine.weeks : 0, ...S.map(z => z.weeks)) + 1, resale: out };
}
// Le marché signé, le chantier passe à la locale avec sa part du premier versement
function resell(p, a, z) {
  const h = btpFirm(z.id); if (!h || !homeBtp(h) || p.btp !== a.id || !(z.q < p.btpPrice)) return; const full = p.btpPrice, paid = p.btpPaid || 0, own = paid * z.q / full;
  p.via = a.id; p.viaGap = full - z.q; p.viaPaid = paid - own; a.cash -= own; a.btp.sales -= own; a.btp.gain = (a.btp.gain || 0) + p.viaPaid; a.btp.resaleGain = (a.btp.resaleGain || 0) + p.viaPaid; a.btp.resold = (a.btp.resold || 0) + 1;
  h.cash += own; h.btp.sales += own; Object.assign(p, { btp: h.id, btpPrice: z.q, btpEst: z.est, btpPaid: own }); for (const s of p.segments || []) { const q = projectById(s); if (q) q.btp = h.id; }
  h.btp.bought = (h.btp.bought || 0) + 1; p.history.unshift({ day: state.day, msg: `${a.name} revend le chantier à ${h.name} pour ${fmt(Math.round(z.q))} et garde ${fmt(Math.round(p.viaGap))}.` });
}
// La locale ne peut plus : la loueuse reprend le chantier, avec ce qui restait de l'argent versé
function viaBack(p) {
  const g = p.via && btpFirm(p.via), h = btpBySite(p); if (!g || !h || p.status === 'done') return false; const v = Math.min(Math.max(0, h.cash), Math.max(0, (p.btpPaid || 0) - (p.btpSpent || 0))); bonRepay(p, true);
  const w = Math.min(v, Math.max(0, h.cash)); h.cash -= w; g.cash += w; h.btp.streak = 0; h.btp.dropped = (h.btp.dropped || 0) + 1; Object.assign(p, { btp: g.id, btpPrice: fullPrice(p), btpPaid: fullPaid(p), btpStill: 0 }); delete p.via; delete p.viaGap; delete p.viaPaid;
  p.history.unshift({ day: state.day, msg: `${h.name} n’a plus de quoi bâtir : ${g.name} reprend le chantier.` }); addLog(`${p.name} : ${h.name} s’arrête, ${g.name} reprend le chantier.`); return true;
}
// La loueuse ferme : la locale garde le chantier, à son prix
function viaDrop(p) { delete p.via; delete p.viaGap; delete p.viaPaid; }
function subWeek() {
  for (const p of state.projects) if (p.sub && p.status === 'active' && !subFirm(p)) delete p.sub;
  const N = nationals(); if (!N.length) return;
  const P = state.projects.filter(p => { if (!p.btp || p.sub || p.status !== 'active' || p.type === 'segment' || p.type === 'road' || p.btpKind === 'equip' || (p.progress || 0) > BTP.locals.sub.until || homeBtp(btpBySite(p) || {})) return false; return subWorth(p); });
  for (const p of P) { const a = N.filter(x => homeSpace(x) >= 2).sort((x, y) => btpLoad(x) - btpLoad(y))[0]; if (!a) break; p.sub = a.id; a.btp.subs = (a.btp.subs || 0) + 1; p.history.unshift({ day: state.day, msg: `${btpBySite(p).name} le confie à ${a.name} : elle fournit les matériaux, ${a.name} mène les ouvriers.` }); }
}
// Avec la paie de la semaine, la part de la locale
function subPay(p, wages) { const a = subFirm(p), v = a ? wages * BTP.locals.sub.fee : 0; if (!(v > 0)) return; btpPay(p, v); a.cash += v; a.btp.sales += v; a.btp.gain = (a.btp.gain || 0) + v; p.subPaid = (p.subPaid || 0) + v; }
// Livré : à l'heure, elle prend de la taille ; en retard, elle rend à l'étrangère une part des pénalités, jamais plus que ce qu'elle a touché
function subEnd(p, late, cut) {
  const a = subFirm(p), g = btpBySite(p); if (!a || p.subDone) return; p.subDone = true; a.btp.done++; if (late <= 0) { a.btp.onTime++; a.btp.streak++; homeGrow(a); return; } a.btp.streak = 0;
  const v = Math.min(cut * BTP.locals.sub.fault, p.subPaid || 0, Math.max(0, a.cash)); if (g && v > 0) { a.cash -= v; g.cash += v; a.btp.penalties += v; a.btp.gain = (a.btp.gain || 0) - v; }
}
function homeGrow(a) { const B = a.btp; if (B.streak < BTP.upEvery || B.cls >= BTP.sizes.length - 1) return; B.cls++; B.streak = 0; addLog(`${a.name} a livré ${fmt(BTP.upEvery)} chantiers à l’heure : elle peut prendre des ouvrages ${isFinite(btpMax(a)) ? `jusqu’à ${fmt(btpMax(a))}` : 'de toute taille'}, et un technicien de plus.`); }

// ---------- Le mois : son prêt, ce que le fondateur se verse, et sa fin ----------
function homeMonths() {
  const K = BTP.locals;
  for (const a of nationals()) {
    const keep = K.keep + fixedPay(a) * 3;
    if (a.loan > 0) { const i = Math.min(a.loan * privateRate() / 12, Math.max(0, a.cash)); a.cash -= i; payHolder(a.lender, i, a.lender !== 'ep'); if (a.lender === 'ep') poolEarn('firms', i); const back = Math.min(a.loan, a.loan0 / K.loanMonths, Math.max(0, btpFree(a) - keep)); if (back > 0) { a.cash -= back; payHolder(a.lender, back, false); a.loan -= back; } if (a.loan < 1) { a.loan = 0; addLog(`${a.name} a remboursé ce qu’on lui avait avancé.`); } }
    else if (btpFree(a) > K.capital * 3) { const v = (btpFree(a) - K.capital * 3) * 0.25, p = patronById(a.boss); if (p) { a.cash -= v; p.purse += v; p.got = (p.got || 0) + v; } }
    { const p = patronById(a.boss); if (p) patronLiving(p); }
    a.badMonths = a.cash < 0 || !btpLots(a).length ? (a.badMonths || 0) + 1 : 0;
    if (a.badMonths >= K.closeMonths && !a.ei && !state.ships.some(s => s.owner === 'works:' + a.id && s.status !== 'done')) homeClose(a);
  }
  homeSupply(); homeBirth();
}
// ---------- Sa faiblesse face aux étrangères : l'approvisionnement ----------
// Bien par bien, ce qu'elle paie au marché du pays et ce que paie l'étrangère la mieux placée, par sa ligne directe ; use : ce qu'elle en met par mois dans ses chantiers
function homeWeak(a) {
  const U = worksUse()[a.id] || {}, F = btpAll().filter(b => !homeBtp(b) && lineOf(b) && !guestShut(b));
  return Object.entries(U).filter(([g]) => worksGood(g)).map(([g, use]) => { const mine = sndPrice(g), L = F.map(b => { const l = lineOf(b); return l.weeks || routeOpen(l.r) ? { b, u: lineQuote(l, g, 10).cost / 10 } : null; }).filter(Boolean).sort((x, y) => x.u - y.u)[0]; return L ? { g, use, mine, best: L.u, by: L.b, loss: Math.max(0, mine - L.u) * use } : null; }).filter(Boolean).sort((x, y) => y.loss - x.loss || y.use * y.mine - x.use * x.mine);
}
// Tous les trois mois : une place dans l'entrepôt de chantier de sa région, ou un entrepôt bâti entre locales. Les sociétés communes de matériaux passent par jvTry
function homeSupply() {
  if (state.homeStore > state.day) return; const K = BTP.locals.store; state.homeStore = state.day + K.every;
  for (const a of nationals()) for (const S of state.worksStores || []) {
    if (!S.depot || S.by.some(b => b.a === a.id)) continue; const n = state.projects.filter(p => p.btp === a.id && p.btpPrice > 0 && p.type !== 'road' && (p.startDay ?? -1e9) > state.day - 365 && projectRegion(p) === S.R).length; if (n < K.join) continue;
    const s = 1 / (S.by.length + 1) / 2, v = S.cost * s, old = S.by.filter(b => btpFirm(b.a)); if (!old.length || canPut(a, v) < v) continue; const got = putIn(a, v, 'pour une place d’entrepôt'), all = old.reduce((t, b) => t + b.s, 0); if (!(got > 0)) continue;
    for (const b of old) btpFirm(b.a).cash += got * b.s / all; for (const b of S.by) b.s *= 1 - s; S.by.push({ a: a.id, s }); addLog(`${a.name} prend une place dans l’entrepôt de chantier ${REGIONS_IN[S.R]}, pour ${fmt(Math.round(got))} : ses matériaux l’attendent près de ses chantiers.`);
  }
  if (nationals().length) storeTry(true);
  homeMerge(); for (const a of nationals()) if (a.merged) homeBuyout(a);
}
// ---------- La fusion entre locales (Charles, 26 décembre 2026, 12 h 28) : à force de posséder la même chose à deux, elles n'en font qu'une ----------
const homeShared = (a, b) => (state.worksStores || []).filter(S => S.by.some(z => z.a === a.id) && S.by.some(z => z.a === b.id)).length + jvFirms().filter(x => shareOfK(x, 'a:' + a.id) > 0 && shareOfK(x, 'a:' + b.id) > 0).length;
function homeMerge() {
  const N = nationals().filter(a => a.cash >= 0).sort((x, y) => worksWorth(y) - worksWorth(x));
  for (const a of N) for (const b of N) if (N.indexOf(b) > N.indexOf(a) && !b.ei && homeShared(a, b) >= BTP.locals.merge.shared) { homeUnite(a, b); return; } // une à la fois
}
function homeUnite(a, b) {
  const K = 'works:', wa = Math.max(1, worksWorth(a)), wb = Math.max(1, worksWorth(b)), n = homeShared(a, b), sh = [], put = (h, w, own) => { const k = h.k === 'home' && !own ? 'p:' + b.boss : h.k, s = h.s * w / (wa + wb), z = sh.find(q => q.k === k); if (z) { z.s += s; z.cost = (z.cost || 0) + (h.cost || 0); } else sh.push({ k, s, cost: h.cost || 0 }); };
  for (const h of a.sh || [{ k: 'home', s: 1 }]) put(h, wa, true); for (const h of b.sh || [{ k: 'home', s: 1 }]) put(h, wb, false); a.sh = sh;
  // Les chantiers, les marchés, les navires, les dépôts et les stocks changent de nom, pas de place
  for (const p of state.projects) { if (p.btp === b.id) p.btp = a.id; if (p.sub === b.id) p.sub = a.id; if (p.private && p.firmId === b.firmId) p.firmId = a.firmId; if (p.warehouseOwner === K + b.id) p.warehouseOwner = K + a.id; for (const g of p.btpGroup || []) if (g.a === b.id) g.a = a.id; for (const z of p.btpBids || []) if (z.a === b.id) z.a = a.id; }
  for (const r of tenderBook().list) for (const L of r.lots) { if (L.firm === b.id) L.firm = a.id; for (const z of L.bids || []) if (z.a.includes(b.id)) z.a = [...new Set(z.a.map(i => i === b.id ? a.id : i))]; }
  for (const s of state.ships) if (s.owner === K + b.id) s.owner = K + a.id; for (const d of state.depots) if (d.owner === K + b.id) d.owner = K + a.id;
  for (const z of worksSites(b)) Object.assign(z, { works: a.id, atelier: a.id, name: `Stock ${dePlaceName(a.name)}`, ...(z.firm ? { firm: a.firmId } : {}) });
  for (const S of state.worksStores || []) { const y = S.by.find(z => z.a === b.id), x = S.by.find(z => z.a === a.id); if (!y) continue; if (x) { x.s += y.s; S.by = S.by.filter(z => z !== y); } else y.a = a.id; }
  for (const x of liveFirms()) { const y = (x.sh || []).find(z => z.k === 'a:' + b.id), m = (x.sh || []).find(z => z.k === 'a:' + a.id); if (!y) continue; if (m) { m.s += y.s; x.sh = x.sh.filter(z => z !== y); } else y.k = 'a:' + a.id; }
  // L'argent et les dettes s'additionnent ; ce qu'on avait avancé à la seconde devient une obligation
  a.cash += b.cash; a.capital = (a.capital || 0) + (b.capital || 0); b.cash = 0; if (b.notes && b.notes.length) a.notes = [...(a.notes || []), ...b.notes]; if (b.bons && b.bons.length) a.bons = [...(a.bons || []), ...b.bons];
  if (b.loan > 1) (a.notes = a.notes || []).push({ k: b.lender, v: b.loan, of: b.loan, rate: privateRate(), end: state.day + PATRONS.notes.years * 365, day: state.day });
  const A = a.btp, B = b.btp; for (const k of ['done', 'onTime', 'sales', 'cost', 'penalties', 'subs', 'small', 'gain', 'shared', 'interest', 'bonsAll', 'divIn', 'dropped']) if (B[k]) A[k] = (A[k] || 0) + B[k];
  const max = homeTechMax(a) + homeTechMax(b), was = a.name; A.cls = Math.min(BTP.sizes.length - 1, Math.max(A.cls, B.cls) + 1); a.extra = Math.max(0, max - 1 - A.cls); btpTechs(a).home += btpTechs(b).home;
  const pa = patronById(a.boss), pb = patronById(b.boss), last = p => p ? p.L.name.split(' ').slice(1).join(' ') || p.L.name : ''; if (pb) pb.atelier = a.id; a.name = a.merged || !pa || !pb || last(pa) === last(pb) ? a.name : `Travaux ${last(pa)} et ${last(pb)}`; a.merged = (a.merged || 0) + 1;
  for (const k of Object.keys(state.duos || {})) if (k.startsWith(b.id + '+')) delete state.duos[k]; state.btpGuests = state.btpGuests.filter(x => x !== b); if (ui.worksFirm === b.id) ui.worksFirm = a.id; updateLabor();
  addLog(`${was} et ${b.name} fusionnent : elles possédaient déjà ${fmt(n)} biens ensemble. ${a.name} suit ${fmt(homeTechMax(a) * BTP.sitesPerT)} chantiers au plus, et prend des ouvrages ${isFinite(btpMax(a)) ? `jusqu’à ${fmt(btpMax(a))}` : 'de toute taille'}. ${pb ? `${pb.L.name} garde ${fmtP(sh.filter(h => h.k === 'p:' + b.boss).reduce((t, h) => t + h.s, 0) * 100)} %.` : ''}`);
  homeEvent(a, `${was} et ${b.name} n’en font plus qu’une`);
}
// Une maison née d'une fusion sort les autres entreprises de travaux de ses sociétés communes, une à la fois : sa caisse d'abord, des obligations ensuite (l'Épargne populaire en prend)
function homeBuyout(a) {
  const me = 'a:' + a.id;
  for (const x of jvFirms()) { const mine = shareOfK(x, me); if (!(mine > 0)) continue;
    const h = x.sh.filter(z => z.k.startsWith('a:') && z.k !== me && z.s < mine).sort((p, q) => p.s - q.s)[0], v = h ? h.s * Math.max(0, simpleWorth(x)) * (1 + BTP.locals.merge.premium) : 0, b = h && btpFirm(h.k.slice(2)); if (!b || !(v > 50)) continue;
    const own = Math.max(0, btpFree(a) - BTP.locals.keep), miss = v - own; if (miss > 0 && (miss < BTP.capital.min || noteCap(a) < miss || worksNotes(a, miss, `pour racheter la part de ${b.name} dans ${x.name}`) < miss * 0.98)) continue; if (a.cash - btpHeld(a) < v) continue;
    a.cash -= v; payHolder(h.k, v, false); x.sh = x.sh.filter(z => z !== h); x.sh.find(z => z.k === me).s += h.s; addLog(`${a.name} rachète les ${fmtP(h.s * 100)} % de ${b.name} dans ${x.name}, pour ${fmt(Math.round(v))}.`); return; }
}
function homeClose(a) {
  worksQuit(a); for (const p of state.projects) if (p.sub === a.id && p.status === 'active') delete p.sub;
  for (const z of worksSites(a)) { const d = depotById(z.depotId); for (const g in z.paid) { const q = Math.min(Math.max(0, z.paid[g] || 0), d ? Math.max(0, d.stock[g] || 0) : 0); if (!(q > 1e-6)) continue; const u = marketPrice(g) * 0.7; state.snd.cash -= q * u; sndReceive(g, q, u); txn(state.snd, 'buy', -q * u, g, q, a.name); a.cash += q * u; } z.paid = {}; z.paidCost = {}; z.specs = []; }
  worksDebtEnd(a); const back = Math.min(Math.max(0, a.cash), a.loan || 0); if (back > 0) { a.cash -= back; payHolder(a.lender, back, false); a.loan -= back; } if (a.loan > 0 && a.lender === 'ep') poolEarn('lost', a.loan);
  if (a.cash > 0) savingsIn(a.cash); else if (a.cash < 0) { state.debt.reserve += a.cash; poolEarn('lost', -a.cash); } a.cash = 0;
  for (const p of patrons().filter(p => p.atelier === a.id)) { delete p.atelier; retire(p); } state.btpGuests = state.btpGuests.filter(x => x !== a); centralState().sites = centralState().sites.filter(z => z.works !== a.id); state.homeNext = state.day + BTP.locals.every; updateLabor();
  addLog(`${a.name} ferme, faute de chantiers ou d’argent.${a.loan > 1 ? ` ${fmt(Math.round(a.loan))} de son prêt sont perdus.` : ''}`);
}
