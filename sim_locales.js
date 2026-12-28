'use strict';
// Rasi – les entreprises de travaux nées au pays (décisions de Charles, 26 décembre 2026, 11 h 50 à 12 h 06). Un technicien d'ici, après deux ans dans une entreprise étrangère,
// démissionne et s'installe ; ou des expatriés d'Irin viennent avec leur argent et deviennent de Rasi. La suivante ne naît que si le carnet de toutes les locales est plein.
// Trois sources de travail : les marchés jusqu'à leur taille, les petits chantiers des districts et du privé, et la sous-traitance des lots de plusieurs bâtiments. Valeurs : BTP.locals.
const nationals = () => (state.btpGuests || []).filter(a => homeBtp(a) && !a.public); // l'Office de construction est à part
const homeTechMax = a => a.public ? a.maxT : 1 + a.btp.cls + (a.extra || 0); // une jeune entreprise a un technicien, son fondateur ; elle en prend un de plus à chaque taille ; extra, ceux des maisons qu'elle a absorbées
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
  p.via = a.id; p.viaGap = full - z.q; p.viaPaid = paid - own; a.cash -= own; txn(a, 'sale', -own, '', 0, 'marché revendu'); a.btp.sales -= own; a.btp.gain = (a.btp.gain || 0) + p.viaPaid; a.btp.resaleGain = (a.btp.resaleGain || 0) + p.viaPaid; a.btp.resold = (a.btp.resold || 0) + 1;
  h.cash += own; txn(h, 'sale', own, '', 0, p.name); h.btp.sales += own; Object.assign(p, { btp: h.id, btpPrice: z.q, btpEst: z.est, btpPaid: own }); for (const s of p.segments || []) { const q = projectById(s); if (q) q.btp = h.id; }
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
function subPay(p, wages) { if (!p.btp) { delete p.sub; return; } /* l'entreprise qui avait confié le chantier l'a quitté : le client le reprend, la locale n'est plus payée */ const a = subFirm(p), v = a ? wages * BTP.locals.sub.fee : 0; if (!(v > 0)) return; btpPay(p, v); a.cash += v; txn(a, 'sale', v, '', 0, 'sous-traitance'); a.btp.sales += v; a.btp.gain = (a.btp.gain || 0) + v; p.subPaid = (p.subPaid || 0) + v; }
// Livré : à l'heure, elle prend de la taille ; en retard, elle rend à l'étrangère une part des pénalités, jamais plus que ce qu'elle a touché
function subEnd(p, late, cut) {
  const a = subFirm(p), g = btpBySite(p); if (!a || p.subDone) return; p.subDone = true; a.btp.done++; if (late <= 0) { a.btp.onTime++; a.btp.streak++; homeGrow(a); return; } a.btp.streak = 0;
  const v = Math.min(cut * BTP.locals.sub.fault, p.subPaid || 0, Math.max(0, a.cash)); if (g && v > 0) { a.cash -= v; txn(a, 'penalties', -v, '', 0, g.name); g.cash += v; txn(g, 'penaltiesIn', v, '', 0, a.name); a.btp.penalties += v; a.btp.gain = (a.btp.gain || 0) - v; }
}
function homeGrow(a) { const B = a.btp; if (B.streak < BTP.upEvery || B.cls >= BTP.sizes.length - 1) return; B.cls++; B.streak = 0; addLog(`${a.name} a livré ${fmt(BTP.upEvery)} chantiers à l’heure : elle peut prendre des ouvrages ${isFinite(btpMax(a)) ? `jusqu’à ${fmt(btpMax(a))}` : 'de toute taille'}, et un technicien de plus.`); }

// ---------- Le mois : son prêt, ce que le fondateur se verse, et sa fin ----------
function homeMonths() {
  const K = BTP.locals;
  for (const a of nationals()) {
    const keep = K.keep + fixedPay(a) * 3;
    if (a.loan > 0) { const i = Math.min(a.loan * privateRate() / 12, Math.max(0, a.cash)); a.cash -= i; txn(a, 'interest', -i); payHolder(a.lender, i, a.lender !== 'ep'); if (a.lender === 'ep') poolEarn('firms', i); const back = Math.min(a.loan, a.loan0 / K.loanMonths, Math.max(0, btpFree(a) - keep)); if (back > 0) { a.cash -= back; txn(a, 'repay', -back); payHolder(a.lender, back, false); a.loan -= back; } if (a.loan < 1) { a.loan = 0; addLog(`${a.name} a remboursé ce qu’on lui avait avancé.`); } }
    else if (btpFree(a) > K.capital * 3) { const v = (btpFree(a) - K.capital * 3) * 0.25, p = patronById(a.boss); if (p) { a.cash -= v; txn(a, 'div', -v, '', 0, 'son patron'); p.purse += v; p.got = (p.got || 0) + v; } }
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
    for (const b of old) { const z = btpFirm(b.a); z.cash += got * b.s / all; txn(z, 'put', got * b.s / all, '', 0, 'entrepôt de chantier'); } for (const b of S.by) b.s *= 1 - s; S.by.push({ a: a.id, s }); addLog(`${a.name} prend une place dans l’entrepôt de chantier ${REGIONS_IN[S.R]}, pour ${fmt(Math.round(got))} : ses matériaux l’attendent près de ses chantiers.`);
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
  { const o = housingOffice(); if (o) { for (const l of o.leases) for (const h of stakesOf(l)) if (h.k === 'a:' + b.id) h.k = 'a:' + a.id; for (const L of o.lots || []) { if (L.xb === b.id) L.xb = a.id; if (L.f === 'a:' + b.id) L.f = 'a:' + a.id; for (const f of L.fs || []) if (f.k === 'a:' + b.id) f.k = 'a:' + a.id; } } } // ses parts dans les sociétés de logement
  // L'argent et les dettes s'additionnent ; ce qu'on avait avancé à la seconde devient une obligation
  a.cash += b.cash; txn(a, 'recap', b.cash, '', 0, b.name); a.capital = (a.capital || 0) + (b.capital || 0); b.cash = 0; if (b.notes && b.notes.length) a.notes = [...(a.notes || []), ...b.notes]; if (b.bons && b.bons.length) a.bons = [...(a.bons || []), ...b.bons];
  if (b.loan > 1) (a.notes = a.notes || []).push({ k: b.lender, v: b.loan, of: b.loan, rate: privateRate(), end: state.day + PATRONS.notes.years * 365, day: state.day });
  const A = a.btp, B = b.btp; for (const k of ['done', 'onTime', 'sales', 'cost', 'penalties', 'subs', 'small', 'gain', 'shared', 'interest', 'bonsAll', 'divIn', 'dropped']) if (B[k]) A[k] = (A[k] || 0) + B[k];
  const max = homeTechMax(a) + homeTechMax(b), was = a.name; A.cls = Math.min(BTP.sizes.length - 1, Math.max(A.cls, B.cls) + 1); a.extra = Math.max(0, max - 1 - A.cls); btpTechs(a).home += btpTechs(b).home;
  const pa = patronById(a.boss), pb = patronById(b.boss), last = p => p ? p.L.name.split(' ').slice(1).join(' ') || p.L.name : ''; if (pb) pb.atelier = a.id; a.name = a.merged || !pa || !pb || last(pa) === last(pb) ? a.name : `Travaux ${last(pa)} et ${last(pb)}`; a.merged = (a.merged || 0) + 1;
  for (const k of Object.keys(state.duos || {})) if (k.startsWith(b.id + '+')) delete state.duos[k]; state.btpGuests = state.btpGuests.filter(x => x !== b); if (ui.enterprise === 'works:' + b.id) ui.enterprise = 'works:' + a.id; updateLabor();
  addLog(`${was} et ${b.name} fusionnent : elles possédaient déjà ${fmt(n)} biens ensemble. ${a.name} suit ${fmt(homeTechMax(a) * BTP.sitesPerT)} chantiers au plus, et prend des ouvrages ${isFinite(btpMax(a)) ? `jusqu’à ${fmt(btpMax(a))}` : 'de toute taille'}. ${pb ? `${pb.L.name} garde ${fmtP(sh.filter(h => h.k === 'p:' + b.boss).reduce((t, h) => t + h.s, 0) * 100)} %.` : ''}`);
  homeEvent(a, `${was} et ${b.name} n’en font plus qu’une`);
}
// Une maison née d'une fusion sort les autres entreprises de travaux de ses sociétés communes, une à la fois : sa caisse d'abord, des obligations ensuite (l'Épargne populaire en prend)
function homeBuyout(a) {
  const me = 'a:' + a.id;
  for (const x of jvFirms()) { const mine = shareOfK(x, me); if (!(mine > 0)) continue;
    const h = x.sh.filter(z => z.k.startsWith('a:') && z.k !== me && z.s < mine).sort((p, q) => p.s - q.s)[0], v = h ? h.s * Math.max(0, simpleWorth(x)) * (1 + BTP.locals.merge.premium) : 0, b = h && btpFirm(h.k.slice(2)); if (!b || !(v > 50)) continue;
    const own = Math.max(0, btpFree(a) - BTP.locals.keep), miss = v - own; if (miss > 0 && (miss < BTP.capital.min || noteCap(a) < miss || worksNotes(a, miss, `pour racheter la part de ${b.name} dans ${x.name}`) < miss * 0.98)) continue; if (a.cash - btpHeld(a) < v) continue;
    a.cash -= v; txn(a, 'put', -v, '', 0, x.name); payHolder(h.k, v, false); x.sh = x.sh.filter(z => z !== h); x.sh.find(z => z.k === me).s += h.s; addLog(`${a.name} rachète les ${fmtP(h.s * 100)} % de ${b.name} dans ${x.name}, pour ${fmt(Math.round(v))}.`); return; }
}
function homeClose(a) {
  worksQuit(a); for (const p of state.projects) if (p.sub === a.id && p.status === 'active') delete p.sub;
  for (const z of worksSites(a)) { const d = depotById(z.depotId); for (const g in z.paid) { const q = Math.min(Math.max(0, z.paid[g] || 0), d ? Math.max(0, d.stock[g] || 0) : 0); if (!(q > 1e-6)) continue; const u = marketPrice(g) * 0.7; state.snd.cash -= q * u; sndReceive(g, q, u); txn(state.snd, 'buy', -q * u, g, q, a.name); a.cash += q * u; } z.paid = {}; z.paidCost = {}; z.specs = []; }
  worksDebtEnd(a); const back = Math.min(Math.max(0, a.cash), a.loan || 0); if (back > 0) { a.cash -= back; txn(a, 'repay', -back); payHolder(a.lender, back, false); a.loan -= back; } if (a.loan > 0 && a.lender === 'ep') poolEarn('lost', a.loan);
  if (a.cash > 0) savingsIn(a.cash); else if (a.cash < 0) { state.debt.reserve += a.cash; poolEarn('lost', -a.cash); } a.cash = 0;
  for (const p of patrons().filter(p => p.atelier === a.id)) { delete p.atelier; retire(p); } state.btpGuests = state.btpGuests.filter(x => x !== a); centralState().sites = centralState().sites.filter(z => z.works !== a.id); state.homeNext = state.day + BTP.locals.every; updateLabor();
  addLog(`${a.name} ferme, faute de chantiers ou d’argent.${a.loan > 1 ? ` ${fmt(Math.round(a.loan))} de son prêt sont perdus.` : ''}`);
}

// ================= L'Office de construction (Charles, 27 décembre 2026, 6 h 30 à 7 h 30) =================
// La loi a trois régimes. « Office seul » : il bâtit tous les chantiers directs de l'État. « Mise en concurrence » : il répond aux mêmes appels d'offres que les entreprises.
// « État ordonnateur » : l'État commande, paie et contrôle ; l'Office se fracture en entreprises d'ici, qui reçoivent chacune des marchés en concession.
// Il naît un an après le début du pays, avec un capital versé par l'État. C'est une entreprise de travaux comme les autres (state.btpGuests, public: true) ; ce qui lui manque face aux étrangères,
// c'est un réseau de fournisseurs : sa marge paie des sites à lui, et il peut reprendre ceux des entreprises publiques, pour avoir leurs biens à prix coûtant. Valeurs : BTP.office.
const OFFICE_ID = 'office';
const worksOffice = () => (state.btpGuests || []).find(a => a.public) || null;
const officeAlone = () => worksLaw() === 'regie' && !!worksOffice();
// Les chantiers de l'État qui ne passent pas par un appel d'offres : la petite régie de la première année, puis ceux de l'Office seul (sauf la pose d'une machine, un métier d'atelier)
const stateOwn = p => worksLaw() === 'regie' && (worksOffice() ? workKind(p) !== 'equip' : !tenderDue(p));
// Il ne bâtit ni pour le privé, ni les maisons de l'Office du logement
const officeBids = p => { const c = tenderClient(p); return c !== 'prive' && !(c === 'agence' && (agencyById(p.agency) || {}).kind === 'office'); };
const officePay = a => btpTechs(a).home * WAGES.T; // ses techniciens, payés tous les mois
const officeKeep = a => officePay(a) * BTP.office.months;
const officeCapital = () => { const c = state.corps || {}; return Math.round(BTP.office.months * (Math.max(BTP.office.minT, state.worksTechs || 0) * WAGES.T + Object.keys(c).reduce((t, q) => t + (c[q] || 0) * WAGES[q], 0))); };
function officeFound() {
  const K = BTP.office, need = officeCapital(), v = Math.min(need, Math.max(0, spendableCapital() - (state.pendingCapital || 0))); if (v < need * K.least) return;
  const a = { id: OFFICE_ID, num: 9001, national: true, public: true, guest: true, name: 'Office de construction', origin: 'Rasi', from: 'fondé par l’État', profile: 'workers', margin: K.margin, markup: K.margin, wage: 1, productivity: 1, boss: 0, born: state.day, firmId: state.nextId++, week: emptyAccounts(), cum: emptyAccounts(), unsold: {}, cash: v, capital: v, loan: 0, maxT: Math.max(K.maxT, state.worksTechs || 0), months: [],
    btp: { regions: [], cls: BTP.sizes.length - 1, done: 0, onTime: 0, streak: 0, sales: 0, cost: 0, penalties: 0, born: state.day, names: {}, techs: { home: 0, far: 0 } } };
  state.pendingCapital += v; (state.btpGuests = state.btpGuests || []).push(a); officeShift(a); updateLabor();
  addLog(`L’Office de construction est fondé, avec ${fmt(v)} de capital versé par l’État. ${worksLaw() === 'regie' ? 'Il bâtit tous les chantiers directs de l’État.' : 'Il répond aux appels d’offres de l’État, comme les entreprises.'} Il reprend les techniciens des Travaux publics à mesure que leurs chantiers finissent.`);
  recordChoice('Travaux publics', 'fondation de l’Office de construction', `${fmt(v)} de capital`);
}
// Les techniciens de la régie passent à l'Office quand leur chantier est fini
function officeShift(a) { const left = regieLeft().filter(p => p.status === 'active').length, d = Math.floor((state.worksTechs || 0) - left); if (d > 0) { state.worksTechs -= d; btpTechs(a).home += d; a.maxT = Math.max(a.maxT, Math.min(btpTechs(a).home, BTP.office.topT)); updateLabor(); } }
// Combien il lui en faut : un pour cinq chantiers, ceux qui attendent compris. Il ne renvoie personne de lui-même : c'est la restructuration, ou le plafond du Gouverneur
function officeTechNeed(a) { const have = Math.floor(btpTechs(a).home), want = Math.ceil((btpLots(a).length + (a.btp.waitN || 0)) / BTP.sitesPerT - 1e-9); return clamp(Math.max(have, a.cash > officeKeep(a) ? want : have), Math.min(BTP.office.minT, a.maxT), a.maxT); }
const officeSetMax = n => { const a = worksOffice(); if (!a) return 'L’Office n’existe pas.'; a.maxT = clamp(Math.round(n) || 0, 1, BTP.office.topT); return null; };
function officeWeekWorks() {
  const a = worksOffice(); if (worksLaw() === 'entreprises') { if (a) officeSplit(a); return; }
  if (!a) { if (state.day >= BTP.office.days) officeFound(); return; } officeShift(a);
}
// ---------- De gré à gré : tout ce que l'Office bâtit seul, ce que personne n'a voulu, et les petits chantiers de l'État, au moins cher de l'Office et des entreprises d'ici ----------
function stateDirect(Q) {
  const a = worksOffice(), seul = officeAlone(); if (a) a.btp.waitN = 0; if (!corpsGone() || state.fundsShort || heldProjects('treasury').length) return;
  let cash = spendableCapital() - (state.pendingCapital || 0);
  for (const p of Q) {
    if (p.status !== 'queued' || p.tender || ministryPaused(p.ministry) || worksCapLeft() <= 0) continue; const kind = workKind(p); if (kind === 'equip') continue;
    const orphan = !!a && p.noBid > state.day, small = !batchOf(p) && !tenderDue(p) && kind !== 'turnkey'; if (!seul && !orphan && !small) continue;
    const bad = p.type === 'road' ? (p.plan.length ? '' : 'son tracé manque') : siteError(PROJECTS[p.type], cellAt(p.x, p.y), p); if (bad) { p.blockers = [bad]; continue; }
    const plan = lotPlan([p]), R = projectRegion(p), W = seul || orphan ? [a] : [...(a ? [a] : []), ...nationals()];
    const B = (kind === 'turnkey' ? turnkeyBids([p], plan, R).filter(b => b.a === a) : W.map(x => btpBid(x, p, plan, R, W.length)).filter(Boolean)).sort((x, y) => x.price - y.price), win = B[0];
    if (!win) { if (seul || orphan) { const full = homeSpace(a) < 1; if (full) a.btp.waitN++; p.blockers = [full ? `attend un technicien de l’Office de construction : il en a ${fmtP(btpTechs(a).home)}, et chacun suit ${fmt(BTP.sitesPerT)} chantiers` : kind === 'turnkey' && !ateliers().some(s => shopCan(s, [p])) ? 'aucun atelier ne peut fournir ses machines' : 'l’Office de construction n’a pas de quoi avancer les travaux']; } continue; }
    const hold = win.price * BTP.hold; if (hold > cash) { p.blockers = [`attend des fonds : il faut bloquer ${fmt(Math.round(hold))} au compte Investissement (80 %), il en reste ${fmt(Math.round(Math.max(0, cash)))}`]; continue; }
    if (awardTender(p, { ...win, kind: kind === 'direct' ? 'works' : kind }, B, plan, R)) { cash -= hold; p.noBid = 0; }
  }
}

// ---------- Ses fournisseurs : une société publique à lui (state.officeSup) ----------
const officeSup = () => state.officeSup && state.enterprises[state.officeSup] ? state.officeSup : null;
const officeOwn = f => !f.firm && !!f.co && f.co === state.officeSup;
const officeSites = () => state.facilities.filter(f => !f.ruin && officeOwn(f));
const officeOut = g => officeSites().reduce((t, f) => t + (siteGoods(f).includes(g) ? siteOut(f, g) : 0), 0) * WEEKS_PER_MONTH;
const officeShield = g => (officeOut(g) + pacts().filter(k => k.b === 'a:' + OFFICE_ID && k.g === g).reduce((t, k) => t + pactVolume(k), 0)) * PROG.pact.hedge; // ce qu'il n'importe pas : ses sites et ses pactes y pourvoient
// Ce qu'il lui faut par mois : ses chantiers de l'année, et ce que mangent ses propres sites
function officeNeeds(a = worksOffice()) {
  const N = {}; if (!a) return N; const k = 365 / clamp(state.day - a.born, 90, 365), U = worksUse()[a.id] || {}; for (const g in U) if (worksGood(g)) N[g] = U[g] * k;
  for (const f of officeSites()) for (const [g, q] of Object.entries(inputsOf(FACILITIES[f.type], f))) N[g] = (N[g] || 0) + q * siteOutputMonth(FACILITIES[f.type], f.workers); return N;
}
function officeSupKey(type) {
  if (officeSup()) return state.officeSup; let n = 1; while (state.enterprises['grp' + n]) n++; if (n > 60) return null; const t = 'grp' + n, e = enterpriseFor(t);
  Object.assign(e, { co: true, wide: true, works: true, main: type, goods: [], district: 0, born: state.day, divRate: 0, name: 'Fournisseurs de l’Office' }); state.officeSup = t; return t;
}
// Le prochain fournisseur : le premier bien, dans l'ordre de BTP.office.goods, dont il use au moins la moitié de ce que donne un site ; ce que ce site mange vient avant, si personne n'en fait
function officeNext(a = worksOffice()) {
  const N = officeNeeds(a), K = BTP.office, room = t => { const T = PROJECTS[facilityTemplate(t)], c = privateSite(T); return c && !siteError(T, c); }; // sans terrain ni gisement, il passe au bien suivant
  next: for (const g of K.goods) {
    const types = ATELIERS.chains[g] || [{ limestone: 'quarry', lime: 'limeKiln' }[g]], last = types[types.length - 1], one = siteOutputMonth(FACILITIES[last]), miss = (N[g] || 0) - officeOut(g); if (!(miss >= one * K.use)) continue;
    for (const t of types.slice(0, -1)) { const h = FACILITIES[t].output; if (!madeHere(h) && !state.facilities.some(f => f.type === t && !f.ruin)) { if (!room(t)) continue next; return { g, type: t, miss, h }; } } if (room(last)) return { g, type: last, miss, h: g };
  }
  return null;
}
const officeBusy = () => state.projects.find(p => p.entType && p.entType === state.officeSup && ['active', 'queued'].includes(p.status)) || null;
const officeSpare = a => Math.max(0, btpFree(a) - officeKeep(a)); // sa réserve : ce qui dépasse trois mois de paie
const officeFloat = f => Object.entries(f.wanted).reduce((t, [q, n]) => t + n * WAGES[q], 0) * 2; // deux mois de paie : le fonds de roulement d'un site acheté
// Il achète la société entière : ses propriétaires sont payés, son prêt est rendu, et son site entre chez « Fournisseurs de l'Office »
function officeBuys1(a, x, v, g) {
  const f = siteOfFirm(x), t = officeSupKey(f.type); if (!t) return; const e = state.enterprises[t], wc = officeFloat(f) + Math.max(0, x.cash), loan = x.loan || 0;
  for (const h of x.sh.slice()) { const q = v * h.s; payHolder(h.k, q, false); if (h.k === 'ep') { const w = q - (h.cost || 0); if (w > 0) poolEarn('shares', w); else poolEarn('lost', -w); } }
  a.cash -= v + loan + officeFloat(f) - Math.min(0, x.cash); txn(a, 'capex', -(v + loan + officeFloat(f) - Math.min(0, x.cash)), '', 0, x.name); state.debt.reserve += loan; x.loan = 0; x.cash = 0; payRank(x); x.closed = true; x.closedDay = state.day; x.facilityId = null; delete f.firm; f.co = t;
  e.cash += wc; e.capital += wc; txn(e, 'recap', wc, '', 0, a.name); plAdd(e, 'recap', wc); for (const k in x.unsold) e.unsold[k] = (e.unsold[k] || 0) + x.unsold[k]; x.unsold = {}; a.put = (a.put || 0) + v + loan + wc; groupRefresh(t);
  state.pacts = (state.pacts || []).filter(k => k.s !== 'firm:' + x.id); groupState().sales = groupState().sales.filter(s => s.x !== x.id); groupsRefresh(); addLog(`L’Office de construction achète ${x.name} pour ${fmt(v)}${loan > 1 ? `, et rend son prêt de ${fmt(Math.round(loan))}` : ''} : sa production de ${GOODS[g].name.toLowerCase()} va à ses chantiers, à prix coûtant.`);
}
function officeSupplyMonth(a) {
  a.goal = null; if (officeBusy()) return; const z = officeNext(a); if (!z) return; const free = officeSpare(a);
  // Une société à vendre va plus vite qu'un chantier
  const L = liveFirms().filter(x => siteOfFirm(x) && FACILITIES[x.type] && FACILITIES[x.type].output === z.h && !jvMembers(x) && !ownedBuyer('firm:' + x.id) && siteOut(siteOfFirm(x), z.h) > 0 && (siteMarginalCost(siteOfFirm(x)) ?? Infinity) < marketPrice(z.h) * BTP.office.cheap && x.boss && openTo(patronById(x.boss)) && !(patronById(x.boss) || {}).admin).filter(x => !(x.notes || []).length).map(x => ({ x, v: buyWhole(x) })).filter(r => r.v + (r.x.loan || 0) + officeFloat(siteOfFirm(r.x)) <= free).sort((p, q) => p.v - q.v)[0];
  if (L) return officeBuys1(a, L.x, L.v, z.h);
  const k = facilityTemplate(z.type), T = PROJECTS[k], cost = Math.round(buildCost(typeCost(k)) * 1.1), start = Object.entries(FACILITIES[z.type].start).reduce((s, [q, n]) => s + n * WAGES[q], 0) * ENTERPRISE.capitalMonths; a.goal = { type: z.type, g: z.g, cost: cost + start }; if (cost + start > free) return;
  const c = privateSite(T); if (!c || siteError(T, c)) { a.goal.why = 'aucun terrain ne convient'; return; } const t = officeSupKey(z.type); if (!t) return; const e = state.enterprises[t];
  const p = newProjectRecord({ type: k, name: `${FACILITIES[z.type].name} de l’Office`, ministry: T.ministry, x: c.x, y: c.y, materials: { ...T.materials }, labor: JSON.parse(JSON.stringify(T.labor)), entType: t }); state.projects.push(p);
  a.cash -= cost; e.cash += cost; e.capital += cost; txn(e, 'recap', cost, '', 0, a.name); plAdd(e, 'recap', cost);
  const err = launchProject(p); if (err) { state.projects = state.projects.filter(q => q !== p); a.cash += cost; e.cash -= cost; e.capital -= cost; txn(e, 'recap', -cost, '', 0, a.name); plAdd(e, 'recap', -cost); a.goal.why = err; return; }
  a.put = (a.put || 0) + cost; a.goal = null; addLog(`L’Office de construction bâtit ${FACILITIES[z.type].name.toLowerCase()} ${dePlace(c)}, sur sa réserve : ${fmt(cost)}.`);
}
// ---------- Reprendre un site d'une entreprise publique : seulement ce qu'il use lui-même, pour au moins la moitié ----------
function officeTakes(only = null) {
  const a = worksOffice(), out = []; if (!a) return out; const N = officeNeeds(a), eat = new Set([...BTP.office.goods, ...officeSites().flatMap(f => Object.keys(inputsOf(FACILITIES[f.type], f)))]);
  for (const g of eat) {
    let miss = (N[g] || 0) - officeOut(g); if (!(miss > 0.5)) continue;
    for (const t of Object.keys(state.enterprises)) {
      if (t === state.officeSup || only && t !== only) continue; const S = publicSites(t).filter(f => !f.ruin && siteGoods(f).includes(g)).map(f => ({ f, q: siteOut(f, g) * WEEKS_PER_MONTH || siteOutputMonth(FACILITIES[f.type], f.wanted) })).filter(s => s.q > 0.5).sort((x, y) => x.q - y.q);
      const ids = []; let q = 0; for (const s of S) { if (miss - q < s.q * BTP.office.use) break; ids.push(s.f.id); q += s.q; } if (!ids.length) continue;
      const c = S.map(s => siteMarginalCost(s.f)).filter(v => v > 0), unit = c.length ? c.reduce((x, v) => x + v, 0) / c.length : null, save = unit ? Math.max(0, marketPrice(g) - unit) * Math.min(miss, q) : 0; out.push({ t, g, ids, all: S.length, q, miss, unit, save, loss: Math.max(0, -ids.reduce((x, i) => { const r = siteResult(facilityById(i)); return x + (r ? r.net : 0); }, 0)) });
    }
  }
  return out.sort((x, y) => y.save + y.loss - x.save - x.loss);
}
function officeTake(z) { const t = officeSupKey(facilityById(z.ids[0]).type); if (!t) return 'Il y a déjà soixante sociétés.'; const was = ENTERPRISES[z.t].name, e = joinSites(z.ids, t); if (e) return e; state.enterprises[t].divRate = 0; addLog(`${was} : ${fmt(z.ids.length)} site${z.ids.length > 1 ? 's passent' : ' passe'} à l’Office de construction, avec ${z.ids.length > 1 ? 'leur' : 'sa'} part de caisse et de dette. Il aura ${GOODS[z.g].name.toLowerCase()} à prix coûtant.`); return null; }

// ---------- Le mois : son résultat, son réseau. Six mois de perte ouvrent sa restructuration ----------
const officeIndex = a => (a.btp.gainSum || 0) + (a.btp.gain || 0) + btpSites(a).reduce((t, p) => t + ((p.btpPrice || 0) - Math.max((p.btpEst || 0) - (p.btpFix || 0), p.btpSpent || 0)) * (p.progress || 0), 0); // ce qu'il a gagné, chantiers en cours compris
function officeMonth(a) { const v = officeIndex(a); if (a.idx !== undefined) a.months = [{ day: state.day, r: Math.round(v - a.idx), T: Math.round(btpTechs(a).home), n: btpLots(a).length }, ...(a.months || [])].slice(0, 24); a.idx = v; officeSupplyMonth(a); }
const officeLoss = a => { const M = (a.months || []).slice(0, BTP.office.lossMonths); return M.length < BTP.office.lossMonths ? 0 : Math.max(0, -M.reduce((t, m) => t + m.r, 0) / M.length); };

// ---------- L'État ordonnateur : l'Office se fracture, une entreprise d'ici pour deux techniciens ----------
function officeSplit(a) {
  const K = BTP.locals, T = Math.max(1, Math.floor(btpTechs(a).home + (state.worksTechs || 0) - regieLeft().filter(p => p.status === 'active').length)), n = Math.max(1, Math.ceil(T / 2)), born = [], next = state.homeNext;
  for (let i = 0; i < n; i++) {
    const need = K.capital * (1 - K.own), by = poolFree() >= need * 2 ? 'ep' : 'etat', own = savingsOut(K.capital * K.own); if (by === 'ep') state.debt.reserve -= need; else payHolder('etat', -need, false);
    const L = makeLeader(false); L.age = clamp(L.age, 28, 50); const k = Math.min(2, T - i * 2), b = homeFound(L, { cash: own + need, own, loan: need, lender: by, from: 'technicien de l’Office de construction' }); btpTechs(b).home = k; b.btp.cls = k > 1 ? 1 : 0; b.bot = k; born.push(b);
  }
  btpTechs(a).home = 0; state.homeNext = next;
  // Les chantiers en cours partent avec l'équipe qui les suivait, et l'argent que le client a versé d'avance
  btpSites(a).forEach((p, i) => { const b = born[i % n], v = Math.min(Math.max(0, a.cash), btpFund(p)); a.cash -= v; txn(a, 'div', -v, '', 0, b.name); b.cash += v; txn(b, 'recap', v, '', 0, a.name); const L = lotOf(p); if (L && L.firm === a.id) { L.firm = b.id; L.name = b.name; } if (bonOf(p) > 0) { for (const o of a.bons || []) if (o.p === p.id) (b.bons = b.bons || []).push(o); a.bons = (a.bons || []).filter(o => o.p !== p.id); } p.btp = b.id; for (const s of p.segments || []) { const q = projectById(s); if (q && q.btp === a.id) q.btp = b.id; } p.history.unshift({ day: state.day, msg: `L’Office de construction est dissous : ${b.name} reprend le chantier.` }); });
  for (const p of state.projects) if (p.btp === a.id && !(p.status === 'active')) { if (p.btpPrice > 0 && !p.btpClosed) p.btp = born[0].id; else p.btp = p.status === 'done' ? a.id : null; }
  // Son stock se vend à la Société, ses cargaisons aussi ; ses dettes se paient ; ses parts et sa caisse reviennent à l'État
  for (const z of worksSites(a)) { const d = depotById(z.depotId); for (const g in z.paid) { const q = Math.min(Math.max(0, z.paid[g] || 0), d ? Math.max(0, d.stock[g] || 0) : 0); if (!(q > 1e-6)) continue; const u = marketPrice(g) * 0.7; state.snd.cash -= q * u; sndReceive(g, q, u); txn(state.snd, 'buy', -q * u, g, q, a.name); a.cash += q * u; } z.paid = {}; z.paidCost = {}; z.specs = []; }
  for (const s of state.ships) if (s.owner === 'works:' + a.id && s.status !== 'done') { const v = s.qty * (s.unitCost || 0); state.snd.cash -= v; a.cash += v; txn(state.snd, 'buy', -v, s.good, s.qty, a.name); s.owner = 'snd'; }
  for (const x of liveFirms()) for (const h of x.sh || []) if (h.k === 'a:' + a.id) { const e = x.sh.find(z => z.k === 'etat'); if (e) { e.s += h.s; h.s = 0; } else h.k = 'etat'; } for (const x of liveFirms()) if (x.sh) x.sh = x.sh.filter(h => h.s > 1e-9);
  worksDebtEnd(a); const back = a.cash; payHolder('etat', back, false); a.cash = 0; if (officeSup()) { const e = state.enterprises[state.officeSup]; e.works = false; delete e.divRate; } delete state.officeSup;
  state.btpGuests = state.btpGuests.filter(x => x !== a); centralState().sites = centralState().sites.filter(z => z.works !== a.id); state.worksTechs = Math.max(2, state.worksTechs || 0); groupsRefresh(); updateLabor();
  addLog(`L’État devient ordonnateur : l’Office de construction est dissous. ${fmtP(T)} technicien${T > 1 ? 's' : ''}, ${fmt(n)} entreprise${n > 1 ? 's' : ''} d’ici : ${affList(born.map(b => b.name))}. Elles reprennent ses chantiers, et chacune a droit à un marché en concession par technicien. ${back >= 0 ? `${fmt(Math.round(back))} reviennent au Trésor.` : `Le Trésor paie ${fmt(Math.round(-back))} de dettes.`}`);
  recordChoice('Travaux publics', 'dissolution de l’Office de construction', `${fmt(n)} entreprises d’ici`); pushEvent('officeEnd', 1, `L’Office de construction est dissous : ${fmt(n)} entreprises d’ici en naissent.`, goTo('works', 'Entreprises', 'Entreprises de travaux'));
}
Object.assign(AFFAIRS, {
  officeTake: {
    subject: 'works', ministry: 'holdings', with: 'works', sort: () => 'pros',
    check() { const z = officeTakes().find(z => !((state.officeNo || {})[z.t + '|' + z.g] > state.day)); return z ? [{ key: `officeTake:${z.t}|${z.g}`, prio: 56, v: Math.round(z.save + z.loss), d: { e: ENTERPRISES[z.t].name, g: GOODS[z.g].name.toLowerCase(), n: `${fmt(z.ids.length)} site${z.ids.length > 1 ? 's' : ''}`, a: fmt(z.all) } }] : []; },
    title: a => `L’Office demande ${a.d.n} : ${a.d.e}`,
    open: ['nos chantiers paient {g} au prix du marché. {e} en produit : l’Office demande {n} sur {a}, pour l’avoir à prix coûtant.'],
    cause(a) { const [t, g] = a.key.slice(11).split('|'), z = officeTakes(t).find(z => z.g === g); return z ? `L’Office en use ${fmt(Math.round(z.miss))} par mois de plus qu’il n’en produit. ${z.unit ? `Prix du marché : ${fmt(Math.round(marketPrice(g)))} ; coût sur place : ${fmt(Math.round(z.unit))}. ` : ''}${z.loss > 1 ? `Ces sites perdent ${fmt(Math.round(z.loss))} par mois : la perte passe à l’Office.` : 'Le Trésor perd leur dividende.'}` : ''; },
    after: () => [['Si vous refusez', 'il ne le redemande pas avant deux ans']],
    options(a) { const [t, g] = a.key.slice(11).split('|'), z = officeTakes(t).find(z => z.g === g); if (!z) return []; const no = () => { (state.officeNo = state.officeNo || {})[t + '|' + g] = state.day + BTP.office.again; return null; };
      return [{ id: 'all', x: 'way', on: true, label: `Céder ${fmt(z.ids.length)} site${z.ids.length > 1 ? 's' : ''}`, when: 'Tout de suite', month: z.save ? -Math.round(z.save) : undefined, monthBy: 'l’Office', text: 'Leur part de caisse et de dette les suit. Le surplus se vend au marché.', run: () => officeTake(z) },
        z.ids.length > 1 && { id: 'one', x: 'way', label: 'Un seul site', when: 'Tout de suite', text: 'Le reste demeure où il est.', run: () => { const e = officeTake({ ...z, ids: z.ids.slice(0, 1) }); return e || no(); } },
        { id: 'pact', x: 'way', label: 'Un pacte de fournisseur', when: 'Tout de suite', text: `La moitié de sa production réservée à l’Office, au prix du marché, pendant ${fmt(PROG.pact.years)} ans.`, run: () => pactSign('a:' + OFFICE_ID, g, 'ent:' + t) || no() },
        { id: 'no', x: 'way', label: 'Refuser', when: 'Tout de suite', text: 'L’Office achète au marché, ou bâtit le sien.', run: no }]; },
  },
  officeRestr: {
    subject: 'works', ministry: 'works', with: 'finance', sort: () => 'pros', worse: true,
    check() { const a = worksOffice(), v = a ? officeLoss(a) : 0; return a && v >= RESTR.minLoss && !(a.restr && state.day < a.restr.due) ? [{ key: 'officeRestr:' + (a.restr ? a.restr.day : 0), prio: 63, v: Math.round(v), d: { l: fmt(Math.round(v)), t: fmtP(btpTechs(a).home), n: fmt(btpLots(a).length) } }] : []; },
    title: () => 'L’Office de construction : à restructurer',
    open: ['six mois de pertes, {l} chaque mois. L’Office paie {t} techniciens pour {n} chantiers.'],
    cause() { const a = worksOffice(); if (!a) return ''; const W = homeWeak(a).filter(w => w.loss >= 1)[0], idle = btpTechs(a).home - Math.ceil(btpLots(a).length / BTP.sitesPerT); return `${idle >= 1 ? `${fmtP(idle)} technicien${idle > 1 ? 's' : ''} de trop pour son carnet. ` : ''}${W ? `Il paie ${GOODS[W.g].name.toLowerCase()} ${fmt(Math.round(W.mine))} ; ${W.by.name} ${fmt(Math.round(W.best))}. ` : ''}On jugera dans six mois.`; },
    after: () => [['Si vous classez cette pièce', 'sa caisse se vide, et ses chantiers s’arrêtent']],
    options() { const a = worksOffice(); if (!a) return []; const mark = l => { a.restr = { day: state.day, due: state.day + RESTR.reviewDays, done: [...(a.restr && a.restr.day === state.day ? a.restr.done : []), l] }; a.months = []; return null; }, n = Math.max(1, Math.ceil(btpLots(a).length / BTP.sitesPerT)), cut = Math.floor(btpTechs(a).home) - n, z = officeNext(a), cost = z ? Math.round((buildCost(typeCost(facilityTemplate(z.type))) * 1.1 + Object.entries(FACILITIES[z.type].start).reduce((s, [q, k]) => s + k * WAGES[q], 0) * ENTERPRISE.capitalMonths) / 100) * 100 : 0, aid = Math.round(officeKeep(a) / 100) * 100;
      const put = v => { if (v > spendableCapital() - (state.pendingCapital || 0)) return NO_CAPITAL; a.cash += v; txn(a, 'recap', v, '', 0, 'Trésor'); a.capital += v; state.pendingCapital += v; return null; };
      return [cut >= 1 && { id: 'cut', on: true, label: `${fmtP(cut)} technicien${cut > 1 ? 's' : ''} de moins`, when: 'Cette semaine', month: -Math.round(cut * WAGES.T), monthBy: 'l’Office', text: 'Il garde de quoi suivre son carnet. Les autres iront dans les entreprises.', run: () => { a.maxT = n; btpTechs(a).home = n; updateLabor(); return mark('moins de techniciens'); } },
        (a.markup || BTP.office.margin) < BTP.marginMin - 1e-9 && { id: 'price', on: false, label: `Répondre plus cher : ${fmt(BTP.marginMin * 100)} % de marge`, when: 'Dès le prochain chantier', text: 'Il gagnera moins de marchés, et plus sur chacun.', run: () => { a.markup = BTP.marginMin; return mark('une marge plus haute'); } },
        z && { id: 'sup', on: !cut, label: `Un fournisseur à lui : ${FACILITIES[z.type].name.toLowerCase()}`, when: 'Le mois prochain', cost, text: 'L’État verse de quoi la bâtir ; l’Office aura ce bien à prix coûtant.', run: () => put(cost) || mark(`un fournisseur : ${FACILITIES[z.type].name.toLowerCase()}`) },
        { id: 'aid', on: false, label: `Payer ses pertes : ${fmt(aid)}`, when: 'Tout de suite', cost: aid, text: 'Trois mois de paie de ses techniciens. Cela ne corrige rien, cela donne du temps.', run: () => put(aid) || mark('un secours de l’État') },
        lawLever('construction', { 'works.construction': 'entreprises' }, 'L’État ordonnateur', 'L’Office se fracture en entreprises d’ici.', false)].filter(Boolean); },
  },
});
// À la mise à jour (SAVE_VERSION 124) : une partie en cours passe à la mise en concurrence, ce qu'elle vivait déjà au-dessus de 5 000 ; la règle d'emprunt change de nom
function migrateOffice() {
  const Fs = state.foundings || {}, F = (Fs.finance || {}).choices, W = Fs.works; if (W && (W.done || W.choices)) { W.choices = W.choices || {}; if (!W.choices.construction || W.choices.construction === 'regie') W.choices.construction = 'mixte'; }
  if (F) { F.emprunt = F.emprunt === 'prudent' ? 'plafond' : 'libre'; delete F.priorite; } state.fxVersion = (state.fxVersion || 0) + 1;
  addLog('La loi sur la construction a trois régimes : l’Office seul, la mise en concurrence, l’État ordonnateur. Votre partie passe à la mise en concurrence : l’Office de construction naît dès que l’État peut verser son capital, et répond aux mêmes appels d’offres que les entreprises.');
}
