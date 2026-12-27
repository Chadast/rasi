'use strict';
// Rasi – les patrons et leurs groupes (24 décembre 2026) : la poche de chacun, qui possède quoi, six ambitions et quatre façons de gérer, la caisse commune,
// les rachats, la fermeture d'un site et la fin d'un groupe. Valeurs : PATRONS (data_groupes.js). Conception : projet « rasi », section 8.
// Un patron : { id, L (la personne), amb, style, purse, born, country, atelier } ; une société garde ses propriétaires dans x.sh : [{ k, s }],
// k = 'p:id' (un patron), 'f:id' (une société), 'ep' (l'Épargne populaire), 'vc' (le fonds des techniciens et des diplômés).

const patrons = () => state.patrons || [];
const patronById = id => patrons().find(p => p.id === Number(id)) || null;
const liveFirms = () => (state.firms || []).filter(x => !x.closed);
const holderName = k => { const [w, id] = k.split(':'); return w === 'p' ? (patronById(id) || { L: { name: 'une famille' } }).L.name : w === 'f' ? (firmById(Number(id)) || { name: 'une société' }).name : w === 'a' ? (btpFirm(id) || { name: 'une entreprise de travaux' }).name : w === 'ep' ? 'Épargne populaire' : w === 'vc' ? 'Fonds des techniciens et des diplômés' : w === 'etat' ? 'L’État' : w === 'ag' ? (agencyById(Number(id)) || { name: 'une agence' }).name : w === 'e' ? pactName(id) : w === 'fi' ? (finDef(id) || { name: 'un financeur' }).name : w === 'ext' ? `Épargnants ${affDe((MARKETS[id] || { name: id }).name)}` : 'inconnu'; };
const holderThe = k => k === 'ep' ? 'l’Épargne populaire' : k === 'vc' ? 'le fonds des techniciens et des diplômés' : holderName(k);
const shareOfK = (x, k) => (x.sh || []).filter(h => h.k === k).reduce((t, h) => t + h.s, 0);

// ---------- Qui dirige : la majorité ; sinon le plus gros, s'il a au moins un tiers ; à travers les sociétés qui en possèdent d'autres ----------
function bossKey(x) { const S = (x.sh || []).slice().sort((a, b) => b.s - a.s)[0]; return S && (S.s > 0.5 || S.s >= PATRONS.leadShare - 1e-9) ? S.k : null; }
function bossOf(x, depth = 0) {
  if (!x || depth > 8) return null; if (x.runner && patronById(x.runner)) return patronById(x.runner); if (x.pact) { const p = patronById(x.pact.lead); if (p && x.pact.until > state.day && x.pact.keys.reduce((t, k) => t + shareOfK(x, k), 0) > 0.5) return p; x.pact = null; } const k = bossKey(x); if (!k) return null;
  const [w, id] = k.split(':'); return w === 'p' ? patronById(id) : w === 'f' ? bossOf(firmById(Number(id)), depth + 1) : null;
}
// Tout le capital est-il dans le groupe ? Alors, et alors seulement, une caisse commune et des ventes à prix coûtant
const wholeOf = (x, p, depth = 0) => depth < 8 && (x.sh || []).every(h => { const [w, id] = h.k.split(':'); return h.s < 1e-6 || w === 'p' && Number(id) === p.id || w === 'f' && firmById(Number(id)) && wholeOf(firmById(Number(id)), p, depth + 1); });
function groupsRefresh() {
  for (const x of liveFirms()) { const b = bossOf(x); x.boss = b ? b.id : 0; x.whole = !!b && wholeOf(x, b); }
  for (const a of ateliers()) { const p = patrons().find(q => q.atelier === a.id); a.boss = p ? p.id : 0; a.whole = !!p; }
}
const firmsOf = p => liveFirms().filter(x => x.boss === p.id);
const leadOf = p => firmsOf(p).sort((a, b) => (b.lead === p.id) - (a.lead === p.id) || (b.loan < 1) - (a.loan < 1) || a.id - b.id)[0] || null; // sa première maison
const grpName = p => { if (p.atelier) return (ateliers().find(a => a.id === p.atelier) || {}).name || p.L.name; const F = firmsOf(p), last = q => q.L.name.split(' ').slice(1).join(' ') || q.L.name; return F.length > 1 ? `Groupe ${patrons().some(q => q !== p && last(q) === last(p) && firmsOf(q).length > 1) ? p.L.name : last(p)}` : F[0] ? F[0].name : p.L.name; };
const dealName = p => firmsOf(p).length > 1 ? grpName(p) : p.L.name; // dans une vente : le groupe, sinon la personne
const siteOfFirm = x => { const f = x.facilityId ? facilityById(x.facilityId) : null; return f && !f.ruin ? f : null; };
const freeCashOf = x => !siteOfFirm(x) ? 0 : Math.max(0, x.cash - protectedCash(x) - (x.loanPayment || 0) * 2);
const groupCash = p => p.purse * PATRONS.purseUse + firmsOf(p).filter(x => x.whole).reduce((t, x) => t + freeCashOf(x), 0);
const groupDebt = p => firmsOf(p).reduce((t, x) => t + Math.max(0, x.loan || 0), 0);
// Deux sites d'un même groupe, tenu en entier, se vendent à prix coûtant (bourseMatch)
const sameHouse = (e1, e2) => e1 === e2 || sameHolding(e1, e2) || !!(e1 && e2 && e1.private && e2.private && e1.whole && e2.whole && e1.boss && e1.boss === e2.boss);

// ---------- Un patron naît : un héritier, un commerçant, un directeur qui se lance ; son argent sort de l'épargne, jamais de nulle part ----------
const drawIn = (W, r) => { const L = Object.entries(W), tot = L.reduce((t, x) => t + x[1], 0); let v = r * tot; for (const [k, w] of L) { if (v < w) return k; v -= w; } return L[0][0]; };
const patronRng = (salt = 0) => makeRng(state.seed * 6007 + ++groupState().n * 131 + salt);
const groupState = () => state.groupsX || (state.groupsX = { n: 0, deals: [], sales: [], log: [], next: 1 });
function newPatron(o = {}) {
  const r = patronRng(), type = o.type, W = { ...PATRONS.birth }; if (type) for (const [a, L] of Object.entries(PATRONS.trades)) if (L.includes(type)) W[a] += PATRONS.tradePull;
  state.nextId++;
  const p = { id: groupState().next++, L: o.L || makeLeader(false), amb: o.amb || drawIn(W, r()), style: o.style || drawIn(PATRONS.firstStyle, r()), purse: 0, born: state.day, country: o.country || null, from: o.from || '', heirs: Math.floor(r() * 4), overload: 0, ...(o.atelier ? { atelier: o.atelier } : {}) };
  (state.patrons = state.patrons || []).push(p); return p;
}
const patronAge = p => Math.floor(p.L.age + (state.day - p.born) / 365.25);
// L'épargne d'une famille devient l'argent d'une affaire : elle quitte le lot commun pour la poche du patron
function savingsOut(v) {
  const G = Object.values(state.groups).filter(g => (g.savings || 0) > 0).sort((a, b) => b.savings - a.savings), room = Math.max(0, state.debt.reserve - poolFloor()); let left = Math.min(v, room, G.reduce((t, g) => t + g.savings, 0)), got = 0;
  for (const g of G) { const q = Math.min(left, g.savings); g.savings -= q; left -= q; got += q; if (left < 1e-9) break; } state.debt.reserve -= got; return got;
}
function savingsIn(v) { const g = Object.values(state.groups).sort((a, b) => (b.savings || 0) - (a.savings || 0))[0]; if (!g || !(v > 0)) return; g.savings = (g.savings || 0) + v; state.debt.reserve += v; }

// ---------- L'argent : verser à un propriétaire, partager un bénéfice ----------
function payHolder(k, v, income = true) {
  if (!v) return; const [w, id] = k.split(':');
  if (w === 'p') { const p = patronById(id); if (p) { p.purse += v; if (income) p.got = (p.got || 0) + v; return; } }
  if (w === 'f') { const x = firmById(Number(id)); if (x && !x.closed) { x.cash += v; txn(x, income ? 'subs' : 'put', v); if (income) x.divIn = (x.divIn || 0) + v; return; } }
  if (w === 'a') { const a = btpFirm(id); if (a) { a.cash += v; txn(a, income ? 'subs' : 'put', v); if (income) a.btp.divIn = (a.btp.divIn || 0) + v; return; } } // une entreprise de travaux, associée d'une société commune
  if (w === 'fi') { finPay(id, v, income); return; }
  if (w === 'ext') { if (v < 0) { flow('goldIn', -v); extIn('loans', -v); } else { flow('goldOutPrivate', v); extOut(income ? 'loanInterest' : 'loanPaid', v); } return; } // les familles d'un pays voisin
  if (w === 'ep') { state.debt.reserve += v; if (income) poolEarn('shares', v); return; }
  if (w === 'ag') { const a = agencyById(Number(id)); if (a) { a.cash += v; a.in.shares = (a.in.shares || 0) + v; return; } } // une société que l'Office a achetée
  if (w === 'e' && state.enterprises[id]) { state.enterprises[id].cash += v; return; } // une entreprise publique, associée d'un fournisseur
  if (w === 'vc' && state.vc) { state.vc.cash += v; return; }
  if (w === 'etat') { state.treasury += v; state.wk.shares = (state.wk.shares || 0) + v; return; } // au registre : « Ventes et parts de l'État »
  state.ownersCash = (state.ownersCash || 0) + v; // une famille sans nom
}
// Entre deux sociétés qui ne sont pas tenues en entier, chaque étage paie l'impôt sur le dividende : c'est ce qui freine les pyramides
function payShares(x, v) {
  if (!(v > 0)) return 0; const S = x.sh && x.sh.length ? x.sh : [{ k: 'o:0', s: 1 }]; let tax = 0;
  for (const h of S) { const q = v * h.s, firm = h.k.startsWith('f:') && !x.whole, t = firm ? q * PATRONS.stageTax : 0; tax += t; payHolder(h.k, q - t); if (h.k === 'etat') h.got = (h.got || 0) + q - t; }
  return tax;
}
const payoutOf = x => { const p = patronById(x.boss); return p ? (PATRONS.amb[p.amb] || {}).payout ?? 0.25 : 1; };
// Le salaire du patron : celui d'un diplômé, pris sur la maison qu'il dirige, et seulement quand elle gagne
function patronPay(x, after) { const p = patronById(x.boss); if (!p || p.atelier || leadOf(p) !== x) return 0; const v = Math.min(WAGES.D, after * PATRONS.payShare); x.cash -= v; txn(x, 'boss', -v, '', 0, p.L.name); p.purse += v; p.got = (p.got || 0) + v; return v; }

// ---------- Ce que vaut une société, et à qui ----------
const perOf = t => SHARES.per[t] || SHARES.per.other;
const yearProfit = x => { const H = x.hist || []; return H.length ? H.reduce((t, v) => t + v, 0) / H.length * 12 : 0; };
// Avant douze mois de comptes, une société vaut ce qu'elle a coûté, pas un bénéfice deviné sur deux mois (27 décembre 2026)
const siteValue = x => { const f = siteOfFirm(x), w = f ? siteWorth(f) : 0; return (x.hist || []).length < 12 ? w : Math.max(w * PATRONS.walls, yearProfit(x) * (1 - state.corporateTaxRate) * perOf(x.type)); };
function firmWorth(x) { // la société entière : ses bénéfices, ou ses murs si elle perd ; plus sa caisse, moins ses dettes
  const own = (state.firms || []).filter(z => !z.closed && z !== x).reduce((t, z) => { const s = shareOfK(z, 'f:' + x.id); return s > 0 && z.boss !== undefined ? t + s * Math.max(0, simpleWorth(z)) : t; }, 0);
  return siteValue(x) + own + x.cash - (x.loan || 0) - notesOf(x);
}
const simpleWorth = x => siteValue(x) + x.cash - (x.loan || 0) - notesOf(x);
const notesOf = x => (x.notes || []).reduce((t, n) => t + n.v, 0);
// Les métiers qu'il a, ce qu'ils consomment, ce qu'ils vendent
const tradesOf = p => [...new Set(firmsOf(p).map(x => x.type))];
const feeds = (up, down) => FACILITIES[up] && FACILITIES[down] && Object.keys(inputsOf(FACILITIES[down])).includes(FACILITIES[up].output);
const regionOfFirm = x => { const f = siteOfFirm(x); return f ? regionOf(cellAt(f.x, f.y)) : null; };

// ---------- Une affaire neuve : quel patron la prend, et d'où vient son argent ----------
// Un patron en place la prend si elle va à son ambition et s'il a de quoi mettre 30 % ; sinon une nouvelle personne se lance
function siteTaste(p, type, c) {
  const T = tradesOf(p), R = regionOf(c); if (p.atelier || p.country || p.admin || ['val', 'fin'].includes(p.amb)) return 0;
  if (p.amb === 'bat') return T.includes(type) ? 2 : 1.5; if (p.amb === 'int') return T.some(t => feeds(type, t) || feeds(t, type)) ? 4 : T.includes(type) ? 1 : 0;
  if (p.amb === 'flux') return T.includes(type) ? firmsOf(p).some(x => regionOfFirm(x) === R) ? 1.5 : 4 : 0; if (p.amb === 'conq') return T.includes(type) ? 3 : T.some(t => feeds(type, t)) ? 1.5 : 0; return 0;
}
const building = p => firmsOf(p).filter(x => !siteOfFirm(x)).length;
const canStart = (p, type) => { const F = firmsOf(p), S = F.filter(x => x.type === type && siteOfFirm(x)); return building(p) < 1 + Math.floor(F.length / 5) && !S.some(x => (x.paymentShortfall || 0) > 0) && !(S.length && S.reduce((t, x) => t + yearProfit(x), 0) <= 0); }; // un chantier à la fois ; pas un deuxième du même métier quand le premier perd
function fundSite(q, total, c, abroad) {
  const need = total * PATRONS.ownShare; let p = q.patron ? patronById(q.patron) : null;
  if (abroad) { p = patrons().find(z => z.country === abroad && !z.atelier) || newPatron({ country: abroad, amb: PATRONS.countryAmb[abroad] || 'bat', style: 'siege', from: 'étranger' }); return { p, own: 0, sh: [{ k: 'p:' + p.id, s: 1 }] }; }
  if (q.vc) { if (!state.vc || state.vc.cash < total * PATRONS.vc.pays) return null; p = newPatron({ type: q.type, from: 'diplômé' }); return { p, vc: total * PATRONS.vc.pays, own: 0 }; }
  if (!p) p = patrons().filter(z => groupCash(z) >= need && mgmtRoom(z) > 0 && canStart(z, q.type)).map(z => ({ z, v: siteTaste(z, q.type, c) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v || b.z.purse - a.z.purse)[0]?.z || null;
  if (p && (groupCash(p) < need || !canStart(p, q.type))) return null;
  if (!p) { const got = savingsOut(need); if (got < need * 0.5) { savingsIn(got); return null; } p = newPatron({ type: q.type, from: drawIn({ 'commerçant': 3, 'directeur': 2, 'héritier': 2 }, patronRng(3)()) }); p.purse = got; }
  return { p, own: Math.min(need, groupCash(p)) };
}
// Il paie sa part : d'abord les caisses libres de ses sociétés tenues en entier (elles deviennent propriétaires), puis sa poche
function takeOwn(p, v) {
  const sh = []; let left = v; const X = p.amb === 'conq' || p.amb === 'int' || p.amb === 'flux' ? firmsOf(p).filter(x => x.whole).sort((a, b) => freeCashOf(b) - freeCashOf(a)) : [];
  for (const x of X) { const q = Math.min(left, freeCashOf(x)); if (q < 1) continue; x.cash -= q; txn(x, 'put', -q); left -= q; sh.push({ k: 'f:' + x.id, s: q / v }); if (left < 1e-9) break; }
  if (left > 1e-9) { const q = Math.min(left, Math.max(0, p.purse)); p.purse -= q; left -= q; if (q > 0) sh.push({ k: 'p:' + p.id, s: q / v }); }
  if (left > 1) for (const x of firmsOf(p).filter(x => x.whole && !X.includes(x)).sort((a, b) => freeCashOf(b) - freeCashOf(a))) { const q = Math.min(left, freeCashOf(x)); if (q < 1) continue; x.cash -= q; txn(x, 'put', -q); left -= q; sh.push({ k: 'f:' + x.id, s: q / v }); if (left < 1e-9) break; } // sa poche ne suffit pas : les caisses comptées dans ce qu'il peut mettre (groupCash) paient le reste
  const got = v - left, tot = sh.reduce((t, h) => t + h.s, 0); return { got, sh: tot > 0 ? sh.map(h => ({ ...h, s: h.s / tot })) : [{ k: 'p:' + p.id, s: 1 }] };
}
function giveBack(sh, v) { for (const h of sh) payHolder(h.k, v * h.s, false); }
function firmJoin(firm, p, sh) {
  firm.sh = sh; firm.boss = p.id; firm.whole = true; if (!firmsOf(p).some(x => x !== firm)) { firm.lead = p.id; firm.leader = p.L; } else if (p.style === 'seul') firm.leader = p.L;
}
// Un site neuf qui n'a plus d'argent : le patron remet au pot, puis l'Épargne ; après six mois d'arrêt, il abandonne et le prêt est perdu
function stuckSites() {
  for (const x of liveFirms()) {
    if (siteOfFirm(x)) continue; const q = state.projects.find(z => z.firmId === x.id && z.private && z.status === 'active' && z.type !== 'expand'); if (!q) { if (!state.projects.some(z => z.firmId === x.id && (z.status === 'active' || inTender(z))) && !x.facilityId && state.day - x.createdDay > 60) loseSite(x, null); continue; }
    if (q.working || q.btp) { x.stuck = 0; continue; } if (x.cash > 100) { x.stuck = (x.stuck || 0) + 0.5; if (x.stuck < 24) continue; }
    x.stuck = (x.stuck || 0) + 1; const left = Math.max(300, projectPlan(q).total * (1 - q.progress) * worksRatio() * 0.6 + (x.wagesMonth || 0)), p = patronById(x.boss);
    if (p) { const v = Math.min(left, p.purse); if (v > 50) { p.purse -= v; x.cash += v; txn(x, 'recap', v, '', 0, 'son patron'); x.injected = (x.injected || 0) + v; } }
    const more = left - Math.max(0, x.cash); if (more > 50 && !x.moreLoan && more <= epRoom(p) && x.loan + more < x.borrowed * 2 + 1) { state.debt.reserve -= more; x.cash += more; txn(x, 'loan', more, '', 0, 'Épargne populaire'); x.loan += more; x.borrowed += more; x.moreLoan = true; refreshLoanPayment(x); addLog(`${x.name} : son chantier coûte plus cher que prévu, l’épargne ajoute ${fmt(Math.round(more))}.`); }
    if (x.stuck >= PATRONS.stuckMonths) loseSite(x, q);
  }
}
function loseSite(x, q) {
  if (q) { q.status = 'stopped'; for (const z in q.workers) q.workers[z] = 0; if (q.camp) q.camp.status = 'dismantled'; q.history.unshift({ day: state.day, msg: 'Abandonné : sa société n’a plus d’argent.' }); }
  const back = Math.max(0, Math.min(x.cash, x.loan)); x.cash -= back; state.debt.reserve += back; x.lostLoan = Math.max(0, x.loan - back); poolEarn('lost', x.lostLoan); x.loan = 0; epLost(x); if (x.cash > 0) { payShares(x, x.cash); x.cash = 0; } x.closed = true; x.closedDay = state.day;
  addLog(`${x.name} : chantier abandonné, faute d’argent${x.lostLoan >= 1 ? ` ; ${fmt(Math.round(x.lostLoan))} de prêt perdus` : ''}.`);
}
// Ce que l'Épargne populaire met au plus dans un même groupe, prêts et parts ensemble
const epBase = () => Math.max(0, poolFree() + poolLoans().firms + epShares());
const epShares = () => [...liveFirms(), ...btpAll()].reduce((t, x) => t + (x.sh || []).filter(h => h.k === 'ep').reduce((s, h) => s + (h.cost || 0), 0), 0);
const epIn = p => p ? firmsOf(p).reduce((t, x) => t + Math.max(0, x.loan || 0) + (x.sh || []).filter(h => h.k === 'ep').reduce((s, h) => s + (h.cost || 0), 0), 0) : 0;
const epRoom = p => Math.max(0, Math.min(poolFree(), Math.max(PATRONS.epFirst, epBase() * PATRONS.epGroup) - epIn(p)));

// ---------- La façon de gérer : combien de maisons il tient, et ce que ça coûte ----------
const mgmtLimit = p => { const S = PATRONS.style[p.style]; return p.style === 'seul' ? clamp((p.L.competence || 3) - 0, 2, 5) : S.limit; };
const mgmtRoom = p => mgmtLimit(p) + (p.style === 'seul' ? 2 : 1) - firmsOf(p).length; // seul, il va trop loin avant de céder
function mgmtFactor(p, F) { // ce que sa gestion fait à la production de ses sites
  const S = PATRONS.style[p.style], over = Math.max(0, F.length - mgmtLimit(p)); let k = 1 - Math.min(PATRONS.overMax, over * PATRONS.over);
  if (p.style === 'siege') k += p.hqOk ? S.gain : F.length > 1 ? -0.05 : 0; if (p.style === 'chiffres') k -= Math.min(S.wearMax, (state.day - (p.styleDay || p.born)) / 365 * S.wear); return k;
}
const mgmtOf = x => !x ? 1 : x.private ? x.boss ? (patronById(x.boss) || {}).k || 1 : x.alone && !x.elected ? PATRONS.lone.drag : 1 : x.mg || 1;
// Le siège : un diplômé par métier dès deux maisons, payé par le groupe ; sans diplômé libre dans le pays, il ne sert à rien
const hqNeed = p => p.style === 'siege' && !p.atelier && firmsOf(p).length > 1 ? tradesOf(p).length : 0;
const hqPosts = () => patrons().reduce((t, p) => t + (p.hq || 0), 0) + Object.values(state.enterprises).reduce((t, e) => t + (e.hq || 0), 0) + liveFirms().filter(x => x.elected).length;
// Les diplômés d'un siège : ceux que l'administration et les autres laissent libres ; s'il en manque au pays, les sièges les rendent d'abord
function takeGrads(have, need) { const G = groupState(); let n = have; if (G.gr < 0) { const d = Math.min(n, -G.gr); n -= d; G.gr += d; } if (n > need) { G.gr += n - need; n = need; } const a = Math.min(need - n, Math.max(0, G.gr)); G.gr -= a; return n + a; }
// Une entreprise publique suit les mêmes règles : dès deux cases, il lui faut un directeur au siège (un D, payé par elle) ; sans lui, elle perd un peu à chaque case de plus
const entCells = t => new Set(publicSites(t).filter(f => !f.ruin).map(f => f.x + ',' + f.y)).size;
const entDrag = n => Math.min(PATRONS.pub.max, PATRONS.pub.cell * Math.max(0, n - 1));
function publicHq() {
  for (const t in state.enterprises) { const e = state.enterprises[t], n = entCells(t); e.hq = takeGrads(e.hq || 0, n > 1 ? 1 : 0); if (e.hq && e.cash > WAGES.D) { e.cash -= WAGES.D; txn(e, 'wages', -WAGES.D, '', 0, 'directeur au siège'); toHH('wages', WAGES.D); } e.mg = e.hq ? 1 : 1 - entDrag(n); }
}
function changeStyle(p, s, why) { p.style = s; p.styleDay = state.day; p.overload = 0; noteDeal(p, `${grpName(p)} : ${p.L.name} ${PATRONS.style[s].turn}${why ? `, ${why}` : ''}.`); }
function noteDeal(p, t) { const G = groupState(); G.log.unshift({ day: state.day, p: p ? p.id : 0, t }); if (G.log.length > 120) G.log.length = 120; addLog(t); }

// ---------- Chaque mois : le conseil de chaque groupe ----------
function groupsMonth() {
  if (!state.patrons) return; groupState().gr = Math.floor(postPool('D') - ((state.labor && state.labor.total.D) || 0) + 1e-6); groupsRefresh(); stuckSites(); groupsRefresh(); publicHq();
  for (const p of patrons().slice()) {
    if (p.atelier) { p.k = 1; continue; }
    if (mortal(p)) continue;
    const F = firmsOf(p); patronLiving(p); if (F.length) { sisters(p, F); manage(p, F); if (!p.admin) growth(p, F); } else if (!liveFirms().some(x => shareOfK(x, 'p:' + p.id) > 0)) { p.idle = (p.idle || 0) + 1; if (p.idle > PATRONS.quitMonths && p.amb !== 'fin' || p.purse < 50 && p.idle > (p.country ? PATRONS.quitMonths : 3)) retire(p); }
  }
  groupsRefresh(); loneMonth(); marketMonth(); groupsRefresh();
}
// Il vit : plus il est riche, plus il dépense, et cet argent retourne aux boutiques du pays
function patronLiving(p) {
  if (p.country) { const good = relationOf(p.country) >= PATRONS.abroadRel, v = Math.max(0, p.purse) * (good ? 0.5 : 0.95); if (v > 1) { p.purse -= v; p.home = (p.home || 0) + v; flow('goldOutPrivate', v); extOut('houseProfit', v); } return; }
  const v = Math.min(Math.max(0, p.purse), PATRONS.living + p.purse * PATRONS.livingShare); p.purse -= v; state.ownersCash = (state.ownersCash || 0) + v;
}
// La caisse commune : une maison à sec reçoit d'une sœur ; entre maisons tenues en entier, sans intérêt. Sinon il devrait prêter ; certains prennent quand même.
function sisters(p, F) {
  for (const x of F) {
    const need = (x.wagesMonth || 0) + (x.loanPayment || 0) - x.cash; if (!(need > 10) || !siteOfFirm(x)) continue; let left = need;
    for (const s of F.filter(z => z !== x && z.whole && x.whole).sort((a, b) => freeCashOf(b) - freeCashOf(a))) { const v = Math.min(left, freeCashOf(s)); if (v < 1) continue; s.cash -= v; x.cash += v; txn(s, 'sister', -v, '', 0, x.name); txn(x, 'sister', v, '', 0, s.name); left -= v; x.fromSis = (x.fromSis || 0) + v; s.toSis = (s.toSis || 0) + v; if (left < 1) break; }
    if (left > 10 && (p.style === 'famille' || p.style === 'seul' && (x.lossMonths || 0) < 6)) { const v = Math.min(left, p.purse * 0.5); if (v > 1) { p.purse -= v; x.cash += v; txn(x, 'recap', v, '', 0, 'son patron'); x.injected = (x.injected || 0) + v; left -= v; } }
    // Prendre dans une maison qui a d'autres propriétaires, sans rien leur dire : interdit, mais faisable. Le lésé peut porter plainte.
    if (left > 200 && p.style !== 'siege') { const s = F.find(z => z !== x && !z.whole && freeCashOf(z) > left); if (s && makeRng(state.seed * 71 + state.day + x.id)() < PATRONS.abuse) { s.cash -= left; x.cash += left; txn(s, 'sister', -left, '', 0, x.name); txn(x, 'sister', left, '', 0, s.name); const out = (s.sh || []).filter(h => h.k !== 'p:' + p.id && !(h.k.startsWith('f:') && (firmById(Number(h.k.slice(2))) || {}).boss === p.id)); if (out.length) groupWrong({ kind: 'caisse', p: p.id, x: s.id, y: x.id, v: Math.round(left * out.reduce((t, h) => t + h.s, 0)), who: out.sort((a, b) => b.s - a.s)[0].k }); } }
  }
}
const groupWrong = w => { const J = state.groupCases = state.groupCases || { wrongs: [], open: [], past: [], next: 0, n: 1 }; J.wrongs.push({ ...w, day: state.day }); if (J.wrongs.length > 40) J.wrongs.shift(); };
function manage(p, F) {
  const need = hqNeed(p), pay = F.filter(x => x.whole).sort((a, b) => freeCashOf(b) - freeCashOf(a))[0]; p.hq = takeGrads(p.hq || 0, need);
  if (p.hq && pay) { const v = p.hq * WAGES.D; pay.cash -= v; toHH('wages', v); } p.hqOk = need > 0 && p.hq >= need; p.k = mgmtFactor(p, F);
  if (p.style === 'seul' && F.length > mgmtLimit(p)) { // il déborde
    p.overload++; if (p.overload === 1) p.overSince = state.day;
    if (p.overload >= PATRONS.crackMonths && !p.stubborn) { if ((p.L.competence || 3) <= 2) { p.stubborn = true; noteDeal(p, `${grpName(p)} : ${p.L.name} refuse de lâcher la main, et déborde.`); } else changeStyle(p, PATRONS.amb[p.amb].likes, 'trop de maisons pour une seule personne'); }
  } else p.overload = 0;
}
// Ce que chaque ambition cherche à bâtir d'elle-même, une affaire à la fois
function growth(p, F) {
  if (p.nextIdea > state.day || p.country || groupDebt(p) > 0 && F.some(x => (x.paymentShortfall || 0) > 0) || state.projects.some(q => q.private && (q.status === 'active' || inTender(q)) && F.some(x => x.id === q.firmId)) || (state.privateFinanceQueue || []).some(q => q.patron === p.id) || mgmtRoom(p) <= 0) return;
  let best = null;
  if (p.amb === 'int') for (const x of F) { const f = siteOfFirm(x); if (!f) continue; for (const [g, per] of Object.entries(inputsOf(FACILITIES[f.type], f))) { // bâtir le maillon qui lui manque, là où il coûte le moins, transport compris
      const t = typesOf(g).find(t => FACILITIES[t].output === g); if (!t || !privateTypes().includes(t) || F.some(z => z.type === t)) continue; const def = FACILITIES[t], out = siteOutputMonth(def), use = siteOut(f, g) !== undefined ? (f.lastOutput || 0) * per * WEEKS_PER_MONTH : 0; if (!(use > out * 0.4)) continue;
      const tpl = PROJECTS[facilityTemplate(t)], c = state.cells.filter(c => isLandCell(c) && !siteError(tpl, c)).map(c => ({ c, h: landCost(g, c, f) })).sort((a, b) => a.h - b.h)[0]; if (!c) continue;
      const cost = buildCost(projectPlan0(t)), unit = Object.entries(def.start).reduce((s, [q, n]) => s + n * WAGES[q], 0) / out + Object.entries(inputsOf(def)).reduce((s, [i, q]) => s + q * marketPrice(i), 0) + c.h, gain = (marketPrice(g) - unit) * Math.min(use, out); if (gain > 0 && cost / (gain * 12) <= GROWTH.paybackYears && (!best || gain > best.gain)) best = { gain, type: t, c: c.c }; } }
  if (p.amb === 'flux') { const t = F[0].type, S = privateTypes().includes(t) ? privateSignals()[t] || 0 : 0; if (S >= PRIVATE.minSignal * 0.7) { const have = F.map(regionOfFirm), tpl = PROJECTS[facilityTemplate(t)], ws = warehouses(); const c = state.cells.filter(c => isLandCell(c) && !have.includes(regionOf(c)) && !siteError(tpl, c)).map(c => ({ c, d: Math.min(...ws.map(w => cartDays(cellOf(w), c))) })).sort((a, b) => a.d - b.d)[0]; if (c && c.d < 4) best = { type: t, c: c.c }; } } // une région où il n'est pas
  if (!best) return; if (!newSiteViability(best.type, best.c).ok || CONCESSION.types.includes(best.type) && !fxS('concessionAuto', false)) { p.nextIdea = state.day + 180; return; }
  if (groupCash(p) < buildCost(projectPlan0(best.type)) * PATRONS.ownShare) return; p.nextIdea = state.day + 180;
  if (queuePrivateFinance({ kind: 'new', type: best.type, x: best.c.x, y: best.c.y, patron: p.id })) noteDeal(p, `${grpName(p)} veut bâtir : ${FACILITIES[best.type].name.toLowerCase()} ${dePlace(best.c)}, ${p.amb === 'int' ? 'pour ne plus l’acheter dehors' : 'pour être présent dans cette région'}.`);
}
const projectPlan0 = t => typeCost(facilityTemplate(t));

// ---------- La mort d'un patron : un héritier, une famille, ou un partage ----------
function mortal(p) {
  const a = patronAge(p); if (p.country) return false; if (makeRng(state.seed * 37 + p.id * 1009 + state.day)() >= (a < 55 ? 0.0004 : a < 65 ? 0.0015 : a < 75 ? 0.005 : 0.013)) return false;
  const F = firmsOf(p), n = Math.max(1, p.heirs || 1), name = p.L.name, sur = name.split(' ').slice(1).join(' '), was = grpName(p), kid = () => { state.nextId++; const L = makeLeader(false); return { ...L, name: `${L.name.split(' ')[0]} ${sur}`, ethnicity: p.L.ethnicity, age: 24 + Math.floor(patronRng(5)() * 14) }; }, debt = groupDebt(p), worth = F.reduce((t, x) => t + Math.max(0, simpleWorth(x)), 0);
  const heir = () => { p.L = kid(); p.born = state.day; p.heirs = Math.floor(patronRng(7)() * 4); p.stubborn = false; for (const x of F) if (x.lead === p.id || p.style === 'seul') x.leader = p.L; };
  if (!F.length) { heir(); return false; }
  if (n === 1) { heir(); if (patronRng(9)() < 0.4) p.amb = drawIn(PATRONS.birth, patronRng(11)()); noteDeal(p, `Décès de ${name}, à ${fmt(a)} ans. ${p.L.name} hérite de ${was}.`); return false; }
  if (F.length > 1 && debt > worth * 0.5 || F.length > 1 && patronRng(13)() < 0.3) { // partage : par métier s'il tient une chaîne, par région s'il fait le même métier partout
    const byTrade = tradesOf(p).length > 1, key = x => byTrade ? x.type : regionOfFirm(x) || 'front', keys = [...new Set(F.map(key))].slice(0, n); heir(); const purse = p.purse / Math.max(1, keys.length); p.style = 'seul';
    keys.slice(1).forEach(k => { const q = newPatron({ L: kid(), from: 'héritier' }); q.purse = purse; p.purse -= purse; for (const x of F.filter(x => key(x) === k)) { x.sh = x.sh.map(h => h.k === 'p:' + p.id ? { ...h, k: 'p:' + q.id } : h); x.leader = q.L; x.lead = q.id; if (x.runner === p.id) x.runner = q.id; } });
    noteDeal(p, `Décès de ${name}, à ${fmt(a)} ans. ${was} est partagé entre ses héritiers, ${byTrade ? 'par métier' : 'par région'}.`); if (patronRng(15)() < 0.35) groupWrong({ kind: 'heritage', p: p.id, x: F[0].id, v: Math.round(worth * 0.1), who: 'o:0' });
  } else { heir(); p.style = 'famille'; p.styleDay = state.day; p.family = true; noteDeal(p, `Décès de ${name}, à ${fmt(a)} ans. Ses ${fmtP(n)} héritiers gardent ${was} ensemble, sous la direction de ${p.L.name}.`); }
  groupsRefresh(); return true;
}
function retire(p) { if (p.purse > 0) { if (p.country) { flow('goldOutPrivate', p.purse); extOut('houseProfit', p.purse); } else savingsIn(p.purse); p.purse = 0; } state.patrons = patrons().filter(x => x !== p); }

// ---------- Les rachats : un vendeur actif, un acheteur actif, un prix que chacun peut accepter ----------
// Une cession : { x (société), k (le vendeur), s (la part), why, hurry, day }. L'acheteur paie ce que l'affaire vaut chez lui, jamais moins que ce que le vendeur en attend.
function chainGain(p, x) { // ce qu'un maillon de plus rapporte à celui qui tient déjà la chaîne, par an
  const f = siteOfFirm(x); if (!f) return 0; const out = (f.lastOutput || 0) * WEEKS_PER_MONTH, g = siteGood(f), F = firmsOf(p); let v = 0;
  for (const z of F) { if (feeds(x.type, z.type)) v += out * marketPrice(g) * 0.08; if (feeds(z.type, x.type)) v += out * marketPrice(g) * 0.05; } return v * 12;
}
// Ce que la société possède dans d'autres se paie aussi, au prix que l'acheteur y met
function buyerMax(p, x, depth = 0) { const v = buyerAlone(p, x); if (v < 0 || depth > 2) return v; return v + liveFirms().filter(z => z !== x && siteOfFirm(z)).reduce((t, z) => { const s = shareOfK(z, 'f:' + x.id); return s > 0 ? t + s * Math.max(Math.max(0, simpleWorth(z)) * 0.8, buyerMax(p, z, depth + 1)) : t; }, 0); }
function buyerAlone(p, x) { // le plus qu'il paierait pour la société entière
  const net = x.cash - (x.loan || 0) - notesOf(x), y = yearProfit(x) * (1 - state.corporateTaxRate), per = perOf(x.type), f = siteOfFirm(x), walls = f ? siteWorth(f) * PATRONS.walls : 0, base = Math.max(walls * 0.8, y * per), T = tradesOf(p);
  if (!T.length && p.amb !== 'val') return y > 0 ? base + net : -1; // il n'a encore rien : une affaire qui gagne lui suffit
  if (p.amb === 'conq') return (T.includes(x.type) ? base * 1.4 : T.some(t => feeds(x.type, t)) ? base * 1.1 : 0) + net; if (p.amb === 'int') { const g = chainGain(p, x); return g > 0 ? base + g * per + net : -1; }
  if (p.amb === 'flux') return T.includes(x.type) ? base * (firmsOf(p).some(z => regionOfFirm(z) === regionOfFirm(x)) ? 1.05 : 1.25) + net : -1;
  if (p.amb === 'val') return (y <= 0 || (x.lossMonths || 0) > 0 ? Math.max(walls * 0.9, y * per * 0.75) : base * 0.75) + net; if (p.amb === 'fin') return y > 0 ? base + net : -1; return T.includes(x.type) ? Math.min(base, f ? siteWorth(f) * worksRatio() : base) + net : -1;
}
const sellerMin = (p, x, hurry) => { const v = firmWorth(x); return (p ? Math.max(v * PATRONS.style[p.style].bond, hurry < 1 || p.amb === 'val' ? 0 : buyerMax(p, x)) : v) * hurry; }; // jamais moins que ce qu'elle vaut pour lui
const justBought = x => state.day - (x.bought ?? -1e9) < PATRONS.fixYears * 365; // une société rachetée ne se revend pas avant trois ans, sauf si l'argent manque
const buyMoney = p => p.country ? foreignPurse(p) : (['val', 'fin', 'bat'].includes(p.amb) ? Math.max(0, p.purse) * 0.9 : groupCash(p));
// Transférer une part : l'argent va au vendeur, la part à l'acheteur (sa maison mère si elle paie, sinon lui)
function moveShare(x, from, to, s) { const a = x.sh.find(h => h.k === from); if (!a) return 0; const q = Math.min(s, a.s); a.s -= q; if (a.cost) a.cost *= a.s / Math.max(1e-9, a.s + q); if (a.s < 1e-6) x.sh = x.sh.filter(h => h !== a); const b = x.sh.find(h => h.k === to); if (b) b.s += q; else x.sh.push({ k: to, s: q, since: state.day }); return q; }
function buyShare(p, x, from, s, price) {
  const T = !p.country && ['conq', 'int', 'flux'].includes(p.amb) ? firmsOf(p).filter(z => z.whole && z !== x && freeCashOf(z) >= price * 0.4).sort((a, b) => freeCashOf(b) - freeCashOf(a))[0] : null; let paid = 0;
  if (T) { const own = Math.min(price, freeCashOf(T)), lend = Math.min(price - own, price * PATRONS.buyLoan, epRoom(p)); if (own + lend + Math.max(0, p.purse) < price - 0.5) return false;
    if (lend > 0) { state.debt.reserve -= lend; T.cash += lend; txn(T, 'loan', lend, '', 0, 'Épargne populaire'); T.loan = (T.loan || 0) + lend; T.borrowed = (T.borrowed || 0) + lend; T.repaid = false; refreshLoanPayment(T); } let gap = Math.max(0, price - own - lend); if (gap >= FINS.min) gap -= finBuyout(T, gap); if (gap > 0) { p.purse -= gap; T.cash += gap; txn(T, 'recap', gap, '', 0, 'son patron'); T.injected = (T.injected || 0) + gap; } T.cash -= price; txn(T, 'capex', -price, '', 0, 'rachat'); paid = price; }
  else { if (p.purse < price) return false; p.purse -= price; paid = price; }
  payHolder(from, paid, false); if (from === 'ep') { const h = x.sh.find(z => z.k === 'ep'); if (h) { const g = paid - (h.cost || 0) * Math.min(1, s / h.s); if (g > 0) poolEarn('shares', g); else poolEarn('lost', -g); } }
  moveShare(x, from, T ? 'f:' + T.id : 'p:' + p.id, s); return true;
}
function sellNote(x, s, why, hurry, k) { const G = groupState(); if (!G.sales.some(z => z.x === x.id)) G.sales.push({ x: x.id, s, why, hurry, k, day: state.day }); }
const dealWhy = { argent: 'il lui faut de l’argent', metier: 'ce n’est pas son métier', revente: 'il l’a remise sur pied', allie: 'pour sceller un contrat', partage: 'après un héritage', ordre: 'sur ordre du tribunal', trop: 'il ne peut plus tout tenir', decoupe: 'il se recentre sur son métier', depart: 'son argent repart ailleurs' };
const packOf = x => 1 + liveFirms().filter(z => shareOfK(z, 'f:' + x.id) > 0.5).length; // les maisons qui viennent avec elle
function marketMonth() {
  const G = groupState(), live = x => x && !x.closed && siteOfFirm(x), P = patrons().filter(p => !p.atelier && !p.admin);
  hotMonth(); talksMonth(); exitsMonth(); shareSession();
  // Les vendeurs actifs
  for (const p of P) { const F = firmsOf(p); if (!F.length || p.country) continue; const T = {}; for (const x of F) T[x.type] = (T[x.type] || 0) + 1; const main = Object.keys(T).sort((a, b) => T[b] - T[a])[0];
    if (cutOut(p, F, main)) continue;
    for (const x of F) { const k = 'p:' + p.id, s = shareOfK(x, k), top = x.sh.slice().sort((a, b) => b.s - a.s)[0]; if (!live(x) || jvMembers(x)) continue; // une société commune ne change pas de mains
      if ((x.unpaidMonths || 0) >= 2 && F.length > 1) sellNote(x, top.s, 'argent', 0.75, top.k); else if (p.amb === 'val' && state.day - (x.bought ?? x.createdDay) > PATRONS.fixYears * 365 && yearProfit(x) > 0 && !(x.lossMonths > 0)) sellNote(x, top.s, 'revente', 1, top.k);
      else if (!justBought(x) && ['int', 'flux', 'conq'].includes(p.amb) && F.length > 2 && x.type !== main && !F.some(z => z !== x && (feeds(x.type, z.type) || feeds(z.type, x.type)))) sellNote(x, top.s, 'metier', 0.95, top.k); } }
  G.sales = G.sales.filter(z => live(firmById(z.x)) && firmById(z.x).sh.some(h => h.k === z.k) && state.day - z.day < PATRONS.saleDays);
  for (const z of G.sales.slice()) { const x = firmById(z.x), seller = patronById(x.boss); let best = null;
    for (const p of P) { if (p.id === x.boss || p.id === z.not || 'p:' + p.id === z.k || p.country && !foreignMay(p, z.s) || z.s > 0.5 && mgmtRoom(p) < packOf(x)) continue; const max = buyerMax(p, x) * z.s; if (max <= 0) continue; if (!best || max > best.max) best = { p, max }; }
    if (best) tryDeal(best.p, x, z.k, z.s, z.hurry, z.why, best.max); }
  // Les acheteurs actifs : chacun cherche sa cible, deux affaires par an au plus
  for (const p of P) { if ((p.nextBuy || 0) > state.day || !firmsOf(p).length && !p.country && !['val', 'fin'].includes(p.amb) || mgmtRoom(p) <= 0 && p.amb !== 'fin') continue; const money = buyMoney(p); if (money < PATRONS.minDeal) continue;
    const L = liveFirms().filter(x => x.boss !== p.id && !jvMembers(x) && !justBought(x) && siteOfFirm(x) && x.sh && x.sh.length && !shareOfK(x, 'p:' + p.id)).map(x => { const minor = p.amb === 'fin' && money < PATRONS.finBig || p.amb === 'flux' && tradesOf(p).some(t => feeds(x.type, t) || feeds(t, x.type)) && !tradesOf(p).includes(x.type), h = x.sh.slice().sort((a, b) => b.s - a.s)[0], s = minor ? Math.min(PATRONS.minor, h.s * 0.4) : h.s; return { x, h, s, minor, max: (minor ? Math.max(0, firmWorth(x)) : buyerMax(p, x)) * s }; }).filter(z => z.max >= PATRONS.minDeal * 0.3 && !['ep', 'etat'].includes(z.h.k) && !/^(ag|e):/.test(z.h.k) && !(z.minor && fullHouse(z.x)) && (p.amb !== 'val' || (z.x.lossMonths || 0) >= 3)).sort((a, b) => b.max - a.max);
    for (const z of L.slice(0, 3)) if (tryDeal(p, z.x, z.h.k, z.s, z.minor ? 1 : 1, z.minor ? p.amb === 'flux' ? 'allie' : 'part' : 'rachat', z.max)) break; p.nextBuy = state.day + 120; }
}
// Trois tours, un par mois : le vendeur cède un peu à chaque fois
function openTalk(p, x, from, s, hurry, why) { const G = groupState(); G.talks = G.talks || []; if (!G.talks.some(t => t.x === x.id || t.p === p.id)) G.talks.push({ x: x.id, p: p.id, from, s, hurry, why, n: 0 }); }
function talksMonth() {
  const G = groupState(); for (const t of (G.talks || []).slice()) { const x = firmById(t.x), p = patronById(t.p), end = () => { G.talks = G.talks.filter(z => z !== t); };
    if (!x || x.closed || !p || !siteOfFirm(x) || x.boss === p.id || shareOfK(x, t.from) < t.s - 1e-6) { end(); continue; } t.n++; x.cede = PATRONS.talk.step * t.n; const max = (t.s <= 0.5 ? Math.max(0, firmWorth(x)) : buyerMax(p, x)) * t.s, ok = tryDeal(p, x, t.from, t.s, t.hurry, t.why, max); delete x.cede; if (ok || t.n >= PATRONS.talk.rounds) end(); }
}
// La découpe : un périmètre choisi d'avance (les maisons d'un autre métier, ou celles d'une région quand il déborde) passe dans une société nouvelle, dont on vend tout ou partie
function cutOut(p, F, main) {
  if ((p.nextCut || 0) > state.day || F.length < 3) return false; const ok = x => x.whole && siteOfFirm(x) && !justBought(x) && !groupState().sales.some(z => z.x === x.id), linked = x => F.some(z => z !== x && (feeds(x.type, z.type) || feeds(z.type, x.type)));
  const by = (L, key) => { const m = {}; for (const x of L) (m[key(x)] = m[key(x)] || []).push(x); return Object.values(m).filter(l => l.length > 1).sort((a, b) => b.length - a.length)[0]; }; let L = null, why = 'decoupe';
  if (['int', 'flux', 'conq'].includes(p.amb)) L = by(F.filter(x => ok(x) && x.type !== main && !linked(x)), x => x.type);
  if (!L && F.length > mgmtLimit(p) + 1 && p.style !== 'famille') { const n = {}; for (const x of F) { const r = regionOfFirm(x); n[r] = (n[r] || 0) + 1; } const home = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; L = by(F.filter(x => ok(x) && String(regionOfFirm(x)) !== home), regionOfFirm); why = 'trop'; }
  if (!L || L.length >= F.length) return false; const y = carve(p, L); if (!y) return false; p.nextCut = state.day + PATRONS.cut.every; const poor = F.some(x => (x.unpaidMonths || 0) > 0), h = y.sh.slice().sort((a, b) => b.s - a.s)[0];
  sellNote(y, h.s * (poor || why === 'trop' ? 1 : PATRONS.cut.rest), why, poor ? 0.8 : 0.95, h.k); return true;
}
function carve(p, L) { // tout est à lui : personne n'est payé, les parts changent seulement de tiroir
  const own = new Set(L.map(x => 'f:' + x.id)), y = L.slice().sort((a, b) => simpleWorth(b) - simpleWorth(a))[0], me = 'p:' + p.id; if (!L.every(x => x.whole) || y.sh.some(h => h.k.startsWith('f:') && !own.has(h.k) && liveFirms().some(z => own.has('f:' + z.id) && shareOfK(firmById(Number(h.k.slice(2))), 'f:' + z.id) > 0))) return null;
  y.sh = y.sh.some(h => own.has(h.k)) ? [{ k: me, s: 1 }] : y.sh; for (const x of L) if (x !== y) x.sh = [{ k: 'f:' + y.id, s: 1 }];
  for (const z of firmsOf(p)) if (!L.includes(z)) for (const h of z.sh) if (own.has(h.k)) h.k = me; // ce que ces maisons tenaient ailleurs reste au groupe
  const names = L.map(x => x.name), base = `Compagnie ${deOnly(cellOf(siteOfFirm(y)))}`; let name = base; for (let n = 2; liveFirms().some(z => z.name === name); n++) name = `${base} ${n}`; y.was = y.name; y.name = name; groupsRefresh();
  noteDeal(p, `${grpName(p)} découpe : ${names.slice(0, 4).join(', ')} passent dans une société nouvelle, ${name}, inscrite au tribunal et mise en vente.`); return y;
}
// ---------- Personne n'a la majorité ni un tiers : une alliance, sinon un directeur élu, sinon le tribunal ----------
function loneMonth() {
  const L = PATRONS.lone;
  for (const x of liveFirms()) {
    if (x.boss || !siteOfFirm(x) || !(x.sh || []).length || /^(ag:|e:|etat)/.test(bossKey(x) || '')) { if (x.alone) { x.alone = 0; x.elected = null; x.trib = 0; } continue; } x.alone = (x.alone || 0) + 1;
    const P = x.sh.filter(h => h.k.startsWith('p:') && patronById(h.k.slice(2)) && !patronById(h.k.slice(2)).country).sort((a, b) => b.s - a.s), r = makeRng(state.seed * 151 + x.id * 7 + state.day);
    if (P.length && r() < L.pact) { // le plus gros rallie les autres, un par un, jusqu'à la moitié
      const keys = [P[0].k]; let t = P[0].s; for (const h of x.sh.filter(h => h !== P[0]).sort((a, b) => b.s - a.s)) { if (t > 0.5) break; if ((h.k === 'ep' || h.k === 'vc' || h.k === 'etat') && yearProfit(x) <= 0) continue; if (h.k === 'etat' && !x.stateYes) continue; keys.push(h.k); t += h.s; }
      if (t > 0.5) { const p = patronById(P[0].k.slice(2)); x.pact = { lead: p.id, keys, until: state.day + L.years * 365 }; x.leader = p.L; x.alone = 0; x.elected = null; noteDeal(p, `${p.L.name} dirige ${x.name}, avec l’accord de ${keys.slice(1).map(holderThe).join(' et ')}. L’alliance est inscrite au tribunal pour ${fmt(L.years)} ans.`); continue; } }
    if (x.elected) { const pay = Math.min(WAGES.D, Math.max(0, x.cash)); x.cash -= pay; txn(x, 'boss', -pay, '', 0, 'directeur élu'); toHH('wages', pay); if (state.day >= x.elected.until) { if (yearProfit(x) > 0) { x.elected.until = state.day + 365; } else { const old = x.elected.name; x.elected = null; addLog(`${x.name} : ${old} n’est pas réélu, la société perd de l’argent.`); } } }
    if (!x.elected && x.alone >= L.vote && takeGrads(0, 1) > 0) { state.nextId++; const M = { ...makeLeader(false), age: 30 + Math.floor(r() * 20) }; x.leader = M; x.elected = { name: M.name, until: state.day + 365 }; noteDeal(null, `Personne n’a la majorité dans ${x.name} : ses propriétaires élisent ${M.name} pour un an.`); }
    if (!x.elected && x.alone >= L.court) { if (!x.trib) { x.trib = state.day; noteDeal(null, `${x.name} n’a plus personne pour décider depuis six mois : le tribunal nomme un administrateur et la met en vente.`); } sellWhole(x); }
  }
}
function sellWhole(x) { // toutes les parts, au même acheteur, au même prix
  const v = Math.max(1, firmWorth(x) * 0.85); if (firmWorth(x) <= 0) { if (state.day - x.trib > 365) liquidateFirm(x); return false; } const B = patrons().filter(q => !q.atelier && !q.admin && !q.country && mgmtRoom(q) > 0).map(q => ({ q, m: Math.min(buyerMax(q, x), buyMoney(q)) })).filter(z => z.m >= v).sort((a, b) => b.m - a.m)[0]; if (!B) return false;
  for (const h of x.sh.slice()) if (h.k !== 'p:' + B.q.id) buyShare(B.q, x, h.k, h.s, Math.round(v * h.s)); x.bought = state.day; groupsRefresh(); groupState().deals.unshift({ day: state.day, x: x.id, name: x.name, from: 'Le tribunal', to: dealName(B.q), p: B.q.id, s: 1, price: Math.round(v), why: 'ordre' }); noteDeal(B.q, `${dealName(B.q)} reprend ${x.name} au tribunal pour ${fmt(Math.round(v))}.`); return true;
}
// L'accord : possible si le plus que l'acheteur paierait atteint le moins que le vendeur accepte ; le plus pressé cède le plus
function tryDeal(p, x, from, s, hurry, why, max) { // un étranger au-delà de 5 % : les Finances répondent d'abord (groupState().asks)
  const seller = patronById(x.boss), min = Math.max(1, sellerMin(seller, x, hurry) * s * (1 - (x.cede || 0))); if (max < min) { if (!x.cede && max >= min * PATRONS.talk.from && !p.country) openTalk(p, x, from, s, hurry, why); return false; } const control = s > 0.5, price = Math.round(min + (max - min) * (hurry < 1 ? 0.2 : 0.5)); if (p.country) { if (!foreignMay(p, shareOfK(x, 'p:' + p.id) + s) || price > foreignPurse(p)) return false; if (s > 0.05 && p.okay !== x.id) { const G = groupState(); if (!(G.asks = G.asks || []).some(q => q.x === x.id || q.p === p.id)) G.asks.push({ id: G.next++, p: p.id, x: x.id, from, s, price, day: state.day }); p.nextBuy = state.day + 180; return true; } foreignMoney(p, Math.max(0, price - Math.max(0, p.purse))); }
  if (price > buyMoney(p) * (control ? 1 + PATRONS.buyLoan : 1)) return false; const was = seller ? dealName(seller) : holderName(from), name = x.name; if (!buyShare(p, x, from, s, price)) return false;
  // Les petits propriétaires peuvent sortir au même prix quand le patron change
  if (control) { for (const h of x.sh.slice()) if (h.k !== bossKey(x) && h.s < 0.5 && !h.k.startsWith('f:') && h.k !== 'p:' + p.id && makeRng(state.seed * 53 + state.day + x.id)() < 0.5) buyShare(p, x, h.k, h.s, Math.round(price / s * h.s)); x.bought = state.day; x.lossMonths = 0; if (p.style === 'seul') x.leader = p.L; if (p.amb === 'val') { x.fix = state.day; } }
  const G = groupState(); G.sales = G.sales.filter(z => z.x !== x.id); G.deals.unshift({ day: state.day, x: x.id, name, from: was, to: dealName(p), p: p.id, s, price, why }); if (G.deals.length > 80) G.deals.length = 80; p.nextBuy = state.day + 180; groupsRefresh();
  noteDeal(p, control ? `${firmsOf(p).length > 2 ? grpName(p) : p.L.name} rachète ${name} à ${was} pour ${fmt(price)}${dealWhy[why] ? ` : le vendeur cède, ${dealWhy[why]}` : ''}.` : `${dealName(p)} prend ${fmtP(s * 100)} % de ${name} pour ${fmt(price)}${why === 'allie' ? ', pour sceller un contrat' : ''}.`); return true;
}

// ---------- La fin d'une société : six mois de défaut, le patron pose les clés ----------
// Un site seul : il s'arrête, on cherche un preneur trois mois (friches), puis on écoule, on démonte, et on rembourse dans l'ordre : salaires, prêt, obligations, propriétaires.
// Un groupe : l'administrateur ferme d'abord les mauvaises maisons, puis vend le reste, tel quel ou dans une société neuve sans dette.
function holdingsOut(x) { // ce que la société possédait ailleurs : vendu à qui veut, sinon les parts passent à l'Épargne populaire, contre sa créance
  for (const z of liveFirms()) { const k = 'f:' + x.id, s = shareOfK(z, k); if (!(s > 0)) continue; const v = Math.max(0, firmWorth(z)) * s * 0.7, B = patrons().filter(p => !p.atelier && !p.country && !p.admin && p.id !== x.boss).map(p => ({ p, m: Math.min(buyerMax(p, z) * s, p.purse) })).sort((a, b) => b.m - a.m)[0];
    if (B && B.m >= v && v > 0) { B.p.purse -= v; x.cash += v; txn(x, 'put', v, '', 0, 'parts vendues'); moveShare(z, k, 'p:' + B.p.id, s); noteDeal(B.p, `${dealName(B.p)} reprend ${fmtP(s * 100)} % de ${z.name} à ${x.name}, en faillite, pour ${fmt(Math.round(v))}.`); }
    else { const c = Math.min(x.loan || 0, v); moveShare(z, k, 'ep', s); const h = z.sh.find(q => q.k === 'ep'); h.cost = (h.cost || 0) + c; x.loan -= c; addLog(`${z.name} : l’Épargne populaire prend ${fmtP(s * 100)} % des parts, à la place d’un prêt que ${x.name} ne rendra pas.`); } }
}
// Démonter : une part des matériaux du bâtiment ressort, et se vend à la Société nationale, qui les revend aux chantiers
function dismantle(f) {
  const tpl = PROJECTS[facilityTemplate(f.type)], d = depotById(f.depotId); let v = 0; if (!tpl || !d) return 0;
  for (const [g, q0] of Object.entries(tpl.materials)) { if (GOODS[g].well || g === 'machines') continue; const price = marketPrice(g) * FRICHE.liquidationShare, q = Math.min(Math.floor(q0 * (1 + ((f.level || 1) - 1) * levelShare(f.type)) * PATRONS.salvage), Math.max(0, state.snd.cash) / Math.max(1e-9, price)); if (q < 0.5) continue; d.stock[g] = (d.stock[g] || 0) + q; sndReceive(g, q, price); state.snd.cash -= q * price; txn(state.snd, 'buy', -q * price, g, q, 'matériaux d’une friche'); state.snd.week.purchases += q * price; state.snd.cum.purchases += q * price; v += q * price; }
  return v;
}
function endFriche(f) { // personne n'a voulu du site : ses éléments remboursent ce qui peut l'être
  const x = (state.firms || []).find(z => z.id === f.ruin.firm) || null, v = dismantle(f); let left = v;
  if (x && x.lostLoan > 0) { const q = Math.min(left, x.lostLoan); state.debt.reserve += q; poolEarn('recovered', q); x.lostLoan -= q; x.recovered = (x.recovered || 0) + q; left -= q; } if (left > 0) { if (x) payShares({ ...x, whole: true }, left); else { state.debt.reserve += left; poolEarn('recovered', left); } }
  addLog(`${facilityName(f)} de ${f.ruin.firmName} ${atCell(f)} : pas de preneur en ${fmt(FRICHE.decayMonths)} mois, le bâtiment est démonté${v >= 1 ? ` et ses matériaux rapportent ${fmt(Math.round(v))}` : ''}.`);
}
// Le défaut d'une maison d'un groupe : l'administrateur prend la main
function groupDefault(x) {
  const p = patronById(x.boss); if (!p || p.atelier) return false; const F = firmsOf(p); if (F.length < 2) return false;
  const bad = F.filter(z => (z.unpaidMonths || 0) >= 3 || yearProfit(z) < 0 && (z.lossMonths || 0) >= 3).length; if (bad < Math.max(2, F.length * 0.4) && !F.some(z => z !== x && (z.loan || 0) > 0 && shareOfK(x, 'f:' + z.id) > 0)) return false; // une maison malade dans un groupe sain : elle tombe seule
  if (p.admin) return true; p.admin = { day: state.day, stage: 1 }; noteDeal(p, `${grpName(p)} ne paie plus depuis six mois : ${p.L.name} pose les clés. Le tribunal nomme un administrateur.`); return true;
}
function adminMonth() {
  for (const p of patrons().filter(q => q.admin)) { const F = firmsOf(p); if (!F.length) { delete p.admin; continue; } const A = p.admin;
    if (A.stage === 1) { for (const x of F.filter(z => yearProfit(z) < 0 || (z.unpaidMonths || 0) >= 3)) { if (F.length > 1) { const s = sellAdmin(p, x, 0.6); if (!s) liquidateFirm(x); } } A.stage = 2; A.day2 = state.day; groupsRefresh(); continue; }
    if (state.day - A.day2 < 60) continue; const left = state.day - A.day2 > 180;
    for (const x of F) { if (siteOfFirm(x) && firmWorth(x) > 0 && sellAdmin(p, x, 0.8)) continue; if (left) { if (!virginSale(p, x)) liquidateFirm(x); } } groupsRefresh(); if (!firmsOf(p).length) delete p.admin; }
}
const adminBuyers = (p, x) => patrons().filter(q => q !== p && !q.atelier && !q.admin && !q.country && mgmtRoom(q) > 0).map(q => ({ q, m: Math.min(buyerMax(q, x), buyMoney(q)) })).filter(z => z.m > 0).sort((a, b) => b.m - a.m);
function sellAdmin(p, x, k) { const v = Math.max(1, firmWorth(x) * k), B = adminBuyers(p, x)[0]; if (!B || B.m < v || firmWorth(x) <= 0) return false; const S = x.sh.slice(); let ok = true; for (const h of S) ok = buyShare(B.q, x, h.k, h.s, Math.round(v * h.s)) && ok; x.unpaidMonths = 0; x.bought = state.day; delete x.runner; groupsRefresh(); groupState().deals.unshift({ day: state.day, x: x.id, name: x.name, from: dealName(p), to: dealName(B.q), p: B.q.id, s: 1, price: Math.round(v), why: 'admin' }); noteDeal(B.q, `${dealName(B.q)} reprend ${x.name} à l’administrateur pour ${fmt(Math.round(v))}.`); return true; }
// La filiale vierge : le bon site dans une société neuve, sans dette ; son prix purge l'ancienne
function virginSale(p, x) {
  const f = siteOfFirm(x); if (!f) return false; const v = Math.round(siteWorth(f) * PATRONS.walls * 0.7), B = patrons().filter(q => q !== p && !q.atelier && !q.admin && !q.country && q.purse >= v + (x.wagesMonth || 0) * 2 && buyerMax(q, { ...x, cash: 0, loan: 0, notes: [] }) >= v).sort((a, b) => b.purse - a.purse)[0]; if (!B) return false;
  const n = newFirm(f.type, `${FACILITIES[f.type].name} ${dePlace(cellAt(f.x, f.y))} (société neuve)`, 0, 0, { commissionedDay: state.day, facilityId: f.id, repaid: true }); const wc = (x.wagesMonth || 0) * 2; B.purse -= v + wc; n.cash = wc; x.cash += v; state.firms.push(n); f.firm = n.id; n.unsold = x.unsold; x.unsold = {}; x.facilityId = null; firmJoin(n, B, [{ k: 'p:' + B.id, s: 1 }]); n.bought = state.day;
  noteDeal(B, `${dealName(B)} achète ${n.name} pour ${fmt(v)} : une société neuve, sans les anciennes dettes.`); return false; // l'ancienne se ferme ensuite, avec cet argent
}

// ================= L'Épargne populaire : elle investit =================
// Un prêt pour un site neuf ou un rachat, et des parts : 15 % au plus de ce qu'elle peut placer, à l'achat. Chaque année elle lance un appel à projets (sim_epargne.js).
const openTo = p => p && !p.country && p.amb !== 'int' && p.style !== 'famille'; // un intégrateur veut tout chez lui, une famille reste chez elle : ils refusent des associés
const epCallOpen = () => !!(state.pool && state.pool.call > state.day);
function epMonth() {
  poolMonthClose(); officeRepay(); entsRepay(); epCallMonth(); // le mois de l'Épargne, puis son appel à projets de l'année (sim_epargne.js)
  const P = poolState(), base = epBase();
  if (epCallOpen() && !state.worksWait) { // les obligations d'abord, les parts ensuite : tant qu'une obligation attend son argent, elle n'entre nulle part ; sinon, elle entre au capital de sociétés qui gagnent : leur caisse grossit, elles peuvent grandir
    const room = () => Math.min(epBase() * PATRONS.ep.shares - epShares(), epCall() ? epCallRoom() : poolFree());
    for (const x of liveFirms().filter(x => siteOfFirm(x) && x.boss && yearProfit(x) > 0 && !(x.lossMonths > 0) && !shareOfK(x, 'ep') && !fullHouse(x) && !shareLotOf(x) && openTo(patronById(x.boss)) && simpleWorth(x) >= PATRONS.ep.minWorth).sort((a, b) => yearProfit(b) - yearProfit(a)).slice(0, 2)) {
      const s = PATRONS.ep.stake, v = Math.round(Math.max(0, firmWorth(x)) * s / (1 - s)); if (v < PROG.minProject || v > room() || v > epRoom(patronById(x.boss))) continue; state.debt.reserve -= v; x.cash += v; txn(x, 'recap', v, '', 0, 'Épargne populaire'); for (const h of x.sh) h.s *= 1 - s; x.sh.push({ k: 'ep', s, cost: v, since: state.day }); noteDeal(patronById(x.boss), `L’Épargne populaire entre dans ${x.name} : ${fmt(v)} pour ${fmtP(s * 100)} %.`); epCallNote(x.name, 'grow', 'parts', v); }
  }
  const value = liveFirms().reduce((t, x) => t + shareOfK(x, 'ep') * Math.max(0, simpleWorth(x)), 0); if (value > base * PATRONS.ep.sharesMax) { const x = liveFirms().filter(z => shareOfK(z, 'ep') > 0).sort((a, b) => simpleWorth(b) * shareOfK(b, 'ep') - simpleWorth(a) * shareOfK(a, 'ep'))[0]; if (x) sellNote(x, shareOfK(x, 'ep') / 2, 'part', 0.95, 'ep'); }
  // Son siège et ses guichets : ouverts quand ses gains de l'an dernier les paient largement
  const last = (P.years || [])[0], cost = epStaffMonth(1 + (state.districts || []).length) * 12; if (!P.staffed && last && last.result > cost * 2) { P.staffed = true; addLog('L’Épargne populaire ouvre son siège et un guichet par district.'); } else if (P.staffed && last && last.result < -cost * 0.2) { P.staffed = false; addLog('L’Épargne populaire ferme ses guichets : ses gains ne les paient plus.'); }
}
const epStaffMonth = n => WAGES.D + WAGES.T + n * (WAGES.Q + 2 * WAGES.N);
const epPosts = () => state.pool && state.pool.staffed ? { D: 1, T: 1, Q: 1 + (state.districts || []).length, N: 2 * (1 + (state.districts || []).length) } : {};
function epWeek() { if (!(state.pool && state.pool.staffed)) return; const v = Math.min(Math.max(0, state.debt.reserve), epStaffMonth(1 + (state.districts || []).length) / WEEKS_PER_MONTH); state.debt.reserve -= v; toHH('wages', v); poolEarn('cost', v); }

// ---------- Les obligations d'un groupe : ce que l'Épargne ne met pas, les riches et les fonds le prêtent ----------
function noteBuyers(not, x = null) { const out = []; if (x && x.btp) { const v = epWorksRoom(x); if (v >= 100) out.push({ k: 'ep', v }); } /* l'Épargne populaire prend les obligations des entreprises de travaux au même rang que la dette longue de l'État */ for (const p of patrons()) if (p.purse > 3000 && p.id !== not && !p.country) out.push({ k: 'p:' + p.id, v: p.purse * (p.amb === 'fin' ? 0.6 : 0.25) }); if (state.vc && state.vc.cash > 3000) out.push({ k: 'vc', v: state.vc.cash * 0.2 }); return out.sort((a, b) => b.v - a.v); }
const noteRoom = (not, x) => noteBuyers(not, x).reduce((t, b) => t + b.v, 0);
function issueNotes(x, v, not) { let left = v; for (const b of noteBuyers(not)) { const q = Math.min(left, b.v); if (q < 100 && q < left) continue; payHolder(b.k, -q, false); x.cash += q; txn(x, 'loan', q, '', 0, 'obligations'); left -= q; (x.notes = x.notes || []).push({ k: b.k, v: q, of: q, rate: PATRONS.notes.rate, end: state.day + PATRONS.notes.years * 365 }); if (left < 1) break; } return v - left; }
function notesMonth() {
  for (const x of [...liveFirms(), ...btpAll()]) for (const n of (x.notes || []).slice()) {
    const i = n.v * n.rate / 12, held = x.btp ? btpHeld(x) : 0; if ((x.btp || siteOfFirm(x)) && x.cash - held > i) { x.cash -= i; payNote(n.k, i, true); txn(x, 'interest', -i, '', 0, 'obligations'); if (x.btp) worksCost(x, i); n.late = 0; } else n.late = (n.late || 0) + 1;
    if (state.day >= n.end - 365) { const q = Math.min(n.v, n.of / 12, Math.max(0, x.cash - (x.btp ? held : protectedCash(x)))); if (q > 0) { x.cash -= q; txn(x, 'repay', -q, '', 0, 'obligations'); n.v -= q; payNote(n.k, q, false); } } if (n.v < 1) x.notes = x.notes.filter(z => z !== n);
  }
}
// À la faillite, dans l'ordre : le prêt de l'Épargne, puis les obligations, puis les propriétaires
const epLost = x => { for (const z of x.sh || []) finLost(z.k, z.cost || 0); const h = (x.sh || []).find(z => z.k === 'ep'); if (h && h.cost > 0) { poolEarn('lost', h.cost); h.cost = 0; } }; // ses parts d'une société fermée ne valent plus rien
function payRank(x) { epLost(x); for (const n of x.notes || []) { const q = Math.min(Math.max(0, x.cash), n.v); if (q > 0) { x.cash -= q; payNote(n.k, q, false); } if (n.k === 'ep') poolEarn('lost', n.v - q); finLost(n.k, n.v - q); x.lostNotes = (x.lostNotes || 0) + n.v - q; } x.notes = []; if (x.cash > 0) { payShares({ ...x, whole: true }, x.cash); x.cash = 0; } }

// ================= Les étrangers =================
const ownLaw = k => chosenOption('economy', k) || FOUNDING_CHOICES.economy[k].default;
const foreignCap = () => ({ ferme: 0.05, minoritaire: 0.49, ouvert: 1 })[ownLaw('etrangers')];
const foreignMay = (p, s) => !p.country || s <= foreignCap() + 1e-9 && relationOf(p.country) >= PATRONS.foreign.rel;
const foreignPurse = p => PATRONS.foreign.purse * (PATRONS.foreign.rich[p.country] || 1) * clamp((relationOf(p.country) - 30) / 40, 0, 1.5) * landLend(baseOf(p.country)) * Math.max(1, gdpYear() / 1e6);
function foreignMoney(p, v) { p.purse += v; flow('goldIn', v); extIn('investment', v); p.brought = (p.brought || 0) + v; rivalChill(p.country, v); }
// Prendre l'argent de Mashakiri refroidit Bahari, d'autant plus que la somme est grosse (décisions de l'auteur, 17 et 25 décembre 2026)
function rivalChill(c, v) { const H = PATRONS.foreign.hot; if (c !== H.country || !(v > 0)) return; const n = clamp(v / H.per, 0.2, H.chill); changeRelation(H.rival, -n); if (n >= 1) addLog(`${MARKETS[H.rival].name} voit d’un mauvais œil les ${fmt(Math.round(v))} venus ${affDe(MARKETS[c].name)}.`); }
const rivalSay = c => c === PATRONS.foreign.hot.country ? ` ${MARKETS[PATRONS.foreign.hot.rival].name} le verra d’un mauvais œil.` : '';
// Son argent ne reste pas : une part se revend au bout de deux ans, ou tout de suite si les salaires montent vite
function hotMonth() {
  const H = PATRONS.foreign.hot, G = groupState(), w = usualWage('N'); G.wageN = [...(G.wageN || []), w].slice(-13); const up = G.wageN.length > 12 && w > G.wageN[0] * (1 + H.wageUp);
  for (const p of patrons()) if (p.country === H.country && !p.atelier) for (const x of liveFirms()) { const h = (x.sh || []).find(z => z.k === 'p:' + p.id); if (!h || !siteOfFirm(x)) continue; if (h.since === undefined) h.since = state.day; if (up || state.day - h.since > H.years * 365) { p.nextBuy = Math.max(p.nextBuy || 0, state.day + 180); sellNote(x, h.s, 'depart', H.hurry, h.k); } }
}
function abroadMonth() {
  const G = groupState(); G.asks = (G.asks || []).filter(a => state.day - a.day < 90 && firmById(a.x) && !firmById(a.x).closed && patronById(a.p));
  for (const c of PATRONS.foreign.countries) if (gameDate().getUTCFullYear() >= PATRONS.foreign.from && ownLaw('etrangers') !== 'ferme' && relationOf(c) >= PATRONS.foreign.rel + 5 && !patrons().some(p => p.country === c && !p.atelier) && makeRng(state.seed * 29 + state.day + c.length)() < 1 / 18) { const p = newPatron({ country: c, amb: PATRONS.countryAmb[c] || 'bat', style: 'siege', from: 'étranger' }); noteDeal(p, `${p.L.name}, investisseur venu ${affDe(MARKETS[c].name)}, cherche des affaires à Rasi.`); }
}
const patronLand = id => { const a = (groupState().asks || []).find(z => z.id === Number(id)), p = a && patronById(a.p); return p ? p.country : null; };
function foreignAnswer(id, yes) {
  const G = groupState(), a = (G.asks || []).find(z => z.id === Number(id)); if (!a) return 'Cette offre n’est plus d’actualité.'; G.asks = G.asks.filter(z => z !== a); const p = patronById(a.p), x = firmById(a.x); if (!p || !x) return 'Cette offre n’est plus d’actualité.';
  if (!yes) { changeRelation(p.country, -2); p.nextBuy = state.day + 365; noteDeal(p, `Les Finances refusent que ${p.L.name} prenne ${fmtP(a.s * 100)} % de ${x.name}.`); return null; }
  p.okay = a.x; const max = buyerMax(p, x) * a.s, ok = tryDeal(p, x, a.from, a.s, 1, 'rachat', Math.max(max, a.price)); p.okay = 0; return ok ? null : 'Le vendeur a changé d’avis.';
}

// ================= Nationaliser : une décision politique, jamais une peine =================
function nationalise(id) {
  const x = firmById(Number(id)), law = ownLaw('nationaliser'), f = x && siteOfFirm(x); if (!f || !x.private) return 'Ce site ne peut pas être repris.'; if (law === 'interdit') return 'La loi l’interdit.';
  const v = law === 'indemnite' ? Math.max(0, Math.round(firmWorth(x))) : 0, p = patronById(x.boss); if (v > spendableCapital()) return NO_CAPITAL;
  if (v > 0) { x.cash += v; state.pendingCapital += v; } const pay = Math.min(Math.max(0, x.cash), x.loan || 0); x.cash -= pay; state.debt.reserve += pay; x.lostLoan = (x.loan || 0) - pay; poolEarn('lost', x.lostLoan); x.loan = 0; payRank(x); x.closed = true; x.closedDay = state.day; x.facilityId = null;
  toPublic(x, f);
  state.natHurt = { day: state.day, k: law === 'indemnite' ? 0.6 : 0.3, years: law === 'indemnite' ? 2 : 5 }; if (p && p.country) changeRelation(p.country, law === 'indemnite' ? -8 : -20); seatRel('capital', law === 'indemnite' ? -8 : -18); seatRel('travail', 4);
  noteDeal(p, `${x.name} est nationalisée${v ? ` contre ${fmt(v)}` : ', sans indemnité'}. Les investisseurs se méfient.`); groupsRefresh(); return null;
}
// Son site passe à l'entreprise publique du métier, avec deux mois de paie ; sa concession s'éteint
function toPublic(x, f, own = null) { // own : achetée en entier, elle reste une société à part
  const wc = Object.entries(f.wanted).reduce((t, [q, n]) => t + n * WAGES[q], 0) * 2, ent = own ? state.enterprises[own] : enterpriseFor(f.type), b = blocOfFirm(x); delete f.firm; if (own) f.co = own; ent.cash += wc; txn(ent, 'recap', wc, '', 0, 'Trésor'); ent.capital += wc; state.pendingCapital += wc; for (const g in x.unsold) { ent.unsold[g] = (ent.unsold[g] || 0) + x.unsold[g]; } x.unsold = {};
  if (f.grant) { state.grants = grants().filter(g => g.id !== f.grant); delete f.grant; } if (b) { b.status = 'over'; b.why = 'l’État tient le site'; } state.pacts = (state.pacts || []).filter(z => z.s !== 'firm:' + x.id);
}
const natMood = () => { const N = state.natHurt; return N && state.day - N.day < N.years * 365 ? N.k : 1; };

// ================= L'État associé d'une société privée : il touche sa part, il ne dirige pas =================
const etatPart = x => shareOfK(x, 'etat');
function stateBuy(id, s, from) { // il achète au plus gros propriétaire, ou à celui qui vend
  const x = firmById(Number(id)); if (!x || x.closed || !siteOfFirm(x)) return 'Cette société n’est plus à vendre.'; const p = patronById(x.boss), h = from ? x.sh.find(z => z.k === from) : x.sh.filter(z => z.k !== 'etat').sort((a, b) => b.s - a.s)[0]; if (!h) return 'Personne ne vend.';
  s = Math.min(s, h.s, stakeCap(x) - etatPart(x)); if (s < 0.005) return `L’État ne prend pas plus de ${fmtP(stakeCap(x) * 100)} % de cette société. Au-delà, il faut l’acheter en entier.`; { const no = shareNo(x, 'etat', s, h.k); if (no) return no; } if (!from && !openTo(p)) return `${p ? p.L.name : 'Le propriétaire'} ne veut pas d’associé.`;
  const v = Math.max(1, Math.round((from ? firmWorth(x) : sellerMin(p, x, 1)) * s)); if (v > roomNow()) return NO_CAPITAL; state.pendingCapital += v; payHolder(h.k, v, false); if (h.k === 'ep') { const g = v - (h.cost || 0) * Math.min(1, s / h.s); if (g > 0) poolEarn('shares', g); else poolEarn('lost', -g); } moveShare(x, h.k, 'etat', s); { const E = x.sh.find(z => z.k === 'etat'); if (E) { E.cost = (E.cost || 0) + v; E.since = E.since || state.day; } } groupState().sales = groupState().sales.filter(z => z.x !== x.id); groupsRefresh(); noteDeal(p, `L’État prend ${fmtP(s * 100)} % de ${x.name} pour ${fmt(v)}.`); return null;
}
function stateBid(x) { // qui rachèterait les parts de l'État, et à combien
  const s = etatPart(x); if (!(s > 0) || !siteOfFirm(x)) return null; const w = Math.max(0, firmWorth(x)) * s, own = patronById(x.boss), L = patrons().filter(p => !p.atelier && !p.country && !p.admin && (p === own || p.amb === 'fin')).map(p => ({ p, v: w * (p === own ? 1.1 : 1) })).filter(z => z.v >= 50 && z.p.purse >= z.v).sort((a, b) => b.v - a.v);
  return L[0] ? { k: 'p:' + L[0].p.id, name: L[0].p.L.name, v: Math.round(L[0].v), s } : w >= 50 && w * 0.95 <= Math.min(epRoom(own), epBase() * PATRONS.ep.shares - epShares()) && yearProfit(x) > 0 ? { k: 'ep', name: 'L’Épargne populaire', v: Math.round(w * 0.95), s } : null;
}
function stateSell(id, q = 1) { // q : la part de la société à vendre, tout au plus ce que l'État tient
  const x = firmById(Number(id)), b0 = x && !x.closed ? stateBid(x) : null; if (!b0) return x && !x.closed && buyBack(x, 'etat', Math.min(q, etatPart(x))) ? null : 'Personne n’achète ces parts pour l’instant.'; const s0 = Math.min(q, b0.s), b = { ...b0, s: s0, v: Math.round(b0.v * s0 / b0.s) }; payHolder(b.k, -b.v, false); payHolder('etat', b.v, false); moveShare(x, 'etat', b.k, b.s); if (b.k === 'ep') { const h = x.sh.find(z => z.k === 'ep'); h.cost = (h.cost || 0) + b.v; } groupsRefresh(); noteDeal(patronById(x.boss), `L’État vend ses ${fmtP(b.s * 100)} % de ${x.name} à ${b.k === 'ep' ? 'l’Épargne populaire' : b.name} pour ${fmt(b.v)}.`); return null;
}

// ---------- Une chute qui menace l'Épargne populaire, un district ou un bien ----------
const menOf = f => Object.values(f.workers || {}).reduce((t, n) => t + n, 0);
const fallMonths = () => PRIVATE.defaultMonths + (ownLaw('faillite') === 'sursis' ? PRIVATE.defaultMonths : 0);
const inRespite = x => ownLaw('faillite') === 'sursis' && (x.unpaidMonths || 0) >= PATRONS.fall.months; // le sursis : il ne rembourse plus le capital
function fallThreat(x) {
  const F = PATRONS.fall, f = siteOfFirm(x); if (!f) return null; const boss = patronById(x.boss), S = boss ? firmsOf(boss).filter(z => (z.unpaidMonths || 0) >= F.months) : [x], ep = S.reduce((t, z) => t + Math.max(0, z.loan || 0) + z.sh.filter(h => h.k === 'ep').reduce((u, h) => u + (h.cost || 0), 0), 0); if (ep >= Math.max(F.epMin, epBase() * F.ep)) return S.length > 1 ? `Avec les autres maisons malades de son groupe, ${fmt(Math.round(ep))} de l’Épargne populaire sont en jeu.` : `L’Épargne populaire y a ${fmt(Math.round(ep))}.`;
  const d = districtOf(cellOf(f)); if (d && menOf(f) >= 20) { const all = state.facilities.filter(z => !z.ruin && districtOf(cellOf(z)) === d).reduce((t, z) => t + menOf(z), 0); if (menOf(f) > all * F.men) return `Elle fait vivre ${fmtP(menOf(f) / all * 100)} % des ouvriers du district.`; }
  const g = siteGood(f), b = goodMonth(g), q = (f.lastOutput || 0) * WEEKS_PER_MONTH, all = Math.max(q, b.prod) + (b.imp || 0); if (all > 1 && q > all * F.good) return `Elle fournit ${fmtP(q / all * 100)} % du pays (${GOODS[g].name.toLowerCase()}).`; return null;
}
const fallNeed = x => Math.max(500, Math.round(((x.wagesMonth || 0) + (x.loanPayment || 0)) * PATRONS.fall.help - Math.max(0, x.cash)));
function fallHelp(id, how) {
  const x = firmById(Number(id)); if (!x || x.closed) return 'Trop tard : elle a fermé.'; x.fallSeen = state.day; if (how === 'non') return null; if (how === 'take') return nationalise(id);
  const v = fallNeed(x); if (v > tresRescueRoom()) { x.fallSeen = 0; return NO_CAPITAL; } tresRescue(v, 'Sauvetage d’une société'); state.pendingCapital += v; x.cash += v; txn(x, 'recap', v, '', 0, 'Trésor'); x.unpaidMonths = 0;
  if (how === 'lend') { (x.notes = x.notes || []).push({ k: 'etat', v, of: v, rate: PATRONS.fall.rate, end: state.day + PATRONS.fall.years * 365 }); noteDeal(patronById(x.boss), `L’État prête ${fmt(v)} à ${x.name} pour la tenir debout.`); }
  else { const s = clamp(v / Math.max(v * 1.2, firmWorth(x)), 0.05, PATRONS.stake.max - etatPart(x)); for (const h of x.sh) h.s *= 1 - s; const h = x.sh.find(z => z.k === 'etat'); if (h) { h.s += s; h.cost = (h.cost || 0) + v; } else x.sh.push({ k: 'etat', s, cost: v, since: state.day }); groupsRefresh(); noteDeal(patronById(x.boss), `L’État entre dans ${x.name} : ${fmt(v)} pour ${fmtP(s * 100)} %.`); } return null;
}

// ================= Le fonds des techniciens et des diplômés, et ceux qui cherchent une société à reprendre =================
const vcPeople = () => laborPool('T') + laborPool('D');
function vcMonth() {
  const V = PATRONS.vc, n = vcPeople(); if (!state.vc) { if (n < V.min || poolFree() < 20000) return; state.vc = { cash: 0, born: state.day, put: 0 }; noteDeal(null, 'Des techniciens et des diplômés mettent en commun ce qu’ils ont de côté : un fonds naît, pour des affaires que l’Épargne populaire n’oserait pas.'); }
  const want = (laborPool('T') * WAGES.T + laborPool('D') * WAGES.D) * V.share; if (state.vc.cash < V.keep * want * 12) { const v = savingsOut(want); state.vc.cash += v; state.vc.put += v; }
  // Un métier que le pays n'a pas : le fonds paie l'essentiel, contre 40 % des parts
  if (!(state.vc.next > state.day) && !(state.privateFinanceQueue || []).some(q => q.vc)) { const have = new Set(state.facilities.filter(f => !f.ruin).map(f => f.type)), S = privateSignals(), t = privateTypes().filter(t => !have.has(t) && !CONCESSION.types.includes(t) && (S[t] || 0) >= PRIVATE.minSignal * 0.5 && projectPlan0(t) * worksRatio() * V.pays <= state.vc.cash).sort((a, b) => S[b] - S[a])[0]; if (t) { const c = privateSite(PROJECTS[facilityTemplate(t)]); state.vc.next = state.day + 240; if (c && newSiteViability(t, c).ok) queuePrivateFinance({ kind: 'new', type: t, x: c.x, y: c.y, vc: true }); } }
  searchMonth();
}
function searchMonth() {
  const V = PATRONS.vc, G = groupState(); G.search = G.search || [];
  const target = () => { const s = G.sales.find(z => state.day - z.day > 30 && z.s > 0.5 && firmById(z.x) && !firmById(z.x).closed && firmWorth(firmById(z.x)) > 500); return s ? firmById(s.x) : null; };
  if (G.search.length < 2 && target()) { const p = patrons().filter(p => p.purse > PATRONS.finBig && !p.country && !p.admin).sort((a, b) => b.purse - a.purse)[0], by = state.vc && state.vc.cash > 4000 ? 'vc' : p ? 'p:' + p.id : null; if (by && !G.search.some(s => s.by === by)) { state.nextId++; const L = { ...makeLeader(false), age: 27 }; G.search.push({ by, L, day: state.day }); noteDeal(null, `${L.name}, jeune diplômé, est payé par ${holderThe(by)} pour chercher une société à reprendre.`); } }
  for (const s of G.search.slice()) {
    const [w, id] = s.by.split(':'), money = w === 'vc' ? state.vc.cash : (patronById(id) || { purse: 0 }).purse, pay = Math.min(WAGES.T, Math.max(0, money)); payHolder(s.by, -pay, false); toHH('wages', pay); const x = target(), z = x && G.sales.find(q => q.x === x.id);
    if (x && z) { const v = Math.round(Math.max(1, sellerMin(patronById(x.boss), x, z.hurry * 0.95) * z.s)); if (v <= money * 0.7) { payHolder(s.by, -v, false); payHolder(z.k, v, false); moveShare(x, z.k, s.by, z.s); const p = newPatron({ L: s.L, amb: 'val', style: 'seul', from: 'diplômé' }); x.runner = p.id; x.runDay = state.day; x.leader = p.L; x.bought = state.day; G.search = G.search.filter(q => q !== s); G.sales = G.sales.filter(q => q !== z); G.deals.unshift({ day: state.day, x: x.id, name: x.name, from: '', to: p.L.name, p: p.id, s: z.s, price: v, why: 'recherche' }); noteDeal(p, `${p.L.name} reprend ${x.name} pour ${fmt(v)}. ${holderThe(s.by).replace(/^l/, 'L')} a payé.`); groupsRefresh(); continue; } }
    if (state.day - s.day > V.searchYears * 365) { G.search = G.search.filter(q => q !== s); noteDeal(null, `${s.L.name} n’a rien trouvé en ${fmt(V.searchYears)} ans : ce qui reste revient à qui l’a payé.`); }
  }
  for (const x of liveFirms()) if (x.runner && !x.earned && state.day - x.runDay > 3 * 365 && yearProfit(x) > 0) { const big = x.sh.slice().sort((a, b) => b.s - a.s)[0]; if (big && big.k !== 'p:' + x.runner) moveShare(x, big.k, 'p:' + x.runner, V.earn); x.earned = true; noteDeal(patronById(x.runner), `${(patronById(x.runner) || { L: { name: 'Le repreneur' } }).L.name} a réussi : ${fmtP(V.earn * 100)} % de ${x.name} sont à lui.`); }
}

// ================= Les procès entre privés =================
// Toujours sur un fait réel : une caisse prise, un contrat rompu, un impôt caché, un partage d'héritage, une faillite truquée, un marché verrouillé. Le fisc ouvre les livres ; le verdict dépend de la preuve et du juge.
// Certains cachent une part de leur bénéfice au fisc ; le fisc finit par le voir, plus vite quand les Finances marchent bien
const cheats = p => p && !p.atelier && !p.country && !(p.watch > state.day) && !p.ward && !p.admin && makeRng(state.seed * 911 + p.id * 37)() < PATRONS.court.cheats;
function taxHidden(x, t) { const p = patronById(x.boss); if (!cheats(p)) return 0; const h = t * PATRONS.court.hide; p.hid = (p.hid || 0) + h; return h; }
// Un contrat de la Bourse que le vendeur n'honore plus : l'acheteur, s'il est d'une autre maison, peut porter plainte
function brokenDeal(s, b, g, v) { const p = s && s.private ? patronById(s.boss) : null; if (!p || p.atelier || !b || b.private && b.boss === s.boss || v < PATRONS.court.least || !(b.private && b.id) && b !== state.snd && !Object.values(state.enterprises).includes(b)) return; groupWrong({ kind: 'contrat', p: p.id, x: s.id, g, v: Math.round(v), who: b.private && b.id ? 'f:' + b.id : 'etat' }); }
const CASES = {
  contrat: { name: 'Un contrat rompu', say: (c, p, x) => `${x} devait livrer (${GOODS[c.g].name.toLowerCase()}) et n’a presque rien livré pendant des semaines. ${c.who === 'etat' ? 'Notre entreprise' : 'L’acheteur'} y perd ${fmt(c.v)}.` },
  fisc: { name: 'Une triche au fisc', say: (c, p) => `${p} a caché ${fmt(c.v)} d’impôt au Trésor.` },
  caisse: { name: 'L’argent des associés', say: (c, p, x) => `${p} a pris ${fmt(c.v)} dans la caisse de ${x} pour une autre de ses maisons, sans le dire à ses associés.` },
  heritage: { name: 'Un héritage disputé', say: (c, p, x) => `Un héritier dit qu’on l’a lésé de ${fmt(c.v)} dans le partage. ${p} garde ${x}.` },
  faillite: { name: 'Une faillite truquée', say: (c, p, x) => `${p} a laissé tomber ${x} avec ${fmt(c.v)} de dettes, et sa poche était pleine.` },
  marche: { name: 'Un marché verrouillé', say: (c, p) => `${GOODS[c.g].name} : ${p} fait ${fmtP(c.sh * 100)} % des ventes du pays depuis six mois. La loi s’arrête à ${fmtP(marketLaw() * 100)} %.` },
};
const marketLaw = () => ({ aucune: 2, haut: 0.65, bas: 0.5 })[ownLaw('concurrence')];
function marketHold(p) { let best = null; const F = firmsOf(p); if (F.length < 2) return null; for (const g of new Set(F.map(x => FACILITIES[x.type].output))) { const mine = F.reduce((t, x) => { const f = siteOfFirm(x); return t + (f && siteGood(f) === g ? (f.lastOutput || 0) * WEEKS_PER_MONTH : 0); }, 0), b = goodMonth(g), all = Math.max(mine, b.prod) + (b.imp || 0); if (all > 1 && mine / all > (best ? best.sh : 0)) best = { g, sh: mine / all }; } return best; }
const casesState = () => state.groupCases || (state.groupCases = { wrongs: [], open: [], past: [], next: 0, n: 1 });
const caseById = id => casesState().open.find(c => c.id === Number(id));
function casesMonth() {
  const J = casesState(); J.wrongs = J.wrongs.filter(w => state.day - w.day < 730 && patronById(w.p));
  for (const p of patrons()) if ((p.hid || 0) >= PATRONS.court.least && makeRng(state.seed * 503 + p.id * 13 + state.day)() < 0.02 + 0.06 * efficiency('finance')) { const F = firmsOf(p); if (F.length) J.wrongs.push({ kind: 'fisc', p: p.id, x: F[0].id, v: Math.round(p.hid), who: 'etat', day: state.day }); p.hid = 0; }
  if (marketLaw() < 1) for (const p of patrons()) { if (p.atelier || p.admin || state.day - (p.sued || -1e9) < 730) continue; const m = marketHold(p); p.above = m && m.sh > marketLaw() ? (p.above || 0) + 1 : 0; if (p.above >= 6) { p.sued = state.day; J.wrongs.push({ kind: 'marche', p: p.id, x: firmsOf(p)[0].id, v: 0, who: 'etat', g: m.g, sh: m.sh, day: state.day }); } }
  if (state.day >= J.next && !J.open.length && J.wrongs.length && (justiceFounded() || state.offices.some(o => o.type === 'prefecture'))) { const w = J.wrongs.sort((a, b) => (b.kind === 'marche') - (a.kind === 'marche') || b.v - a.v).shift(); if (w) { J.next = state.day + PATRONS.court.every; const court = judgeBy() !== 'gouverneur'; J.open.push({ ...w, id: J.n++, opened: state.day, court, hearing: state.day + PATRONS.court.inquiry + (court ? Math.round(justiceState().delay * 30) : 60), proof: clamp(0.35 + 0.4 * efficiency('finance') + (w.kind === 'marche' ? 0.2 : 0), 0.2, 0.95), step: w.kind === 'marche' ? 2 : Math.min(3, 1 + ((patronById(w.p) || {}).record || 0)) }); addLog(`Justice : une plainte vise ${grpName(patronById(w.p))} (${CASES[w.kind].name.toLowerCase()}).`); } }
  for (const c of J.open.slice()) if (state.day >= c.hearing) c.court ? caseVerdict(c) : caseEnd(c, 0, 'classé');
  for (const p of patrons()) if (p.ward && state.day > p.ward) { delete p.ward; noteDeal(p, `${grpName(p)} sort du contrôle public.`); } else if (p.ward) for (const x of firmsOf(p)) if (x.cash < 0) { const v = -x.cash + (x.wagesMonth || 0); if (v <= spendable()) { x.cash += v; state.pendingCapital += v; p.wardCost = (p.wardCost || 0) + v; } } // ses pertes deviennent celles de l'État
}
function caseVerdict(c) { const trust = { gouverneur: 0.8, nommes: 0.9, vie: 1 }[judgeBy()] || 0.8, lost = makeRng(state.seed * 4409 + c.id * 61)() < clamp(c.proof * trust + (c.push || 0), 0.05, 0.97); caseEnd(c, lost ? c.step : 0, lost ? 'condamné' : 'relaxé'); }
// Les peines : 1 rembourser et payer une amende ; 2 des règles, surveillées trois ans ; 3 vendre ou être cassé (seulement si l'État le demande) ; 4 un administrateur public
function caseEnd(c, step, how) {
  const J = casesState(), p = patronById(c.p), x = firmById(c.x); J.open = J.open.filter(z => z !== c); if (step === 3 && !c.state && c.court) step = 2; J.past.unshift({ day: state.day, kind: c.kind, name: p ? grpName(p) : '', v: c.v, step, how }); if (J.past.length > 30) J.past.length = 30; if (!p) return;
  if (!step) { noteDeal(p, `Justice : ${CASES[c.kind].name.toLowerCase()}, ${how === 'relaxé' ? `${grpName(p)} est relaxé` : `la plainte contre ${grpName(p)} est classée, faute de réponse`}.`); return; } p.record = (p.record || 0) + 1;
  if (c.v > 0) { let due = c.v * 1.5, got = 0; const q = Math.min(due, Math.max(0, p.purse)); p.purse -= q; got += q; for (const z of firmsOf(p)) { const r = Math.min(due - got, freeCashOf(z)); if (r > 0) { z.cash -= r; got += r; } } const back = Math.min(got, c.v); if (c.who && c.who !== 'etat') payHolder(c.who, back, false); else state.treasury += back; state.treasury += got - back; }
  if (step >= 2) p.watch = state.day + 3 * 365; if (step === 3) breakGroup(p); if (step === 4) { p.ward = state.day + 2 * 365; }
  noteDeal(p, `Justice : ${grpName(p)} est condamné (${CASES[c.kind].name.toLowerCase()}) : ${['', 'il rembourse et paie une amende', 'il rembourse, et le fisc surveille ses comptes trois ans', 'le groupe est cassé', 'un administrateur public le dirige deux ans'][step]}.`);
}
// Casser : par métier s'il en a plusieurs, sinon par région. Il garde le plus gros morceau ; le reste se vend, ou passe à son directeur, qui le lui paie en dix ans
function breakGroup(p) {
  const F = firmsOf(p), byTrade = tradesOf(p).length > 1, key = x => byTrade ? x.type : regionOfFirm(x) || 'front', W = {}; for (const x of F) W[key(x)] = (W[key(x)] || 0) + Math.max(1, simpleWorth(x)); let keep = Object.keys(W).sort((a, b) => W[b] - W[a])[0], out = F.filter(x => key(x) !== keep); if (!out.length) out = F.slice(1).filter((x, i) => i % 2 === 0);
  for (const x of out) { const h = x.sh.slice().sort((a, b) => b.s - a.s)[0]; if (!h) continue; const v = Math.max(0, Math.round(simpleWorth(x) * h.s)), q = newPatron({ L: x.leader && x.leader !== p.L ? x.leader : undefined, type: x.type, from: 'directeur' }); if (v > 100) (x.notes = x.notes || []).push({ k: h.k, v, of: v, rate: 0.05, end: state.day + 10 * 365 }); moveShare(x, h.k, 'p:' + q.id, h.s); x.leader = q.L; x.lead = q.id; }
  groupsRefresh();
}

// ================= Au parapheur =================
Object.assign(AFFAIRS, {
  foreignAsk: {
    subject: 'output', ministry: 'finance', with: 'economy', sort: () => 'pros',
    check() { return (groupState().asks || []).map(a => { const p = patronById(a.p), x = firmById(a.x); return p && x && { key: 'fa:' + a.id, prio: 60, v: Math.round(a.s * 100), d: { id: a.id, n: p.L.name, c: affDe(MARKETS[p.country].name), x: x.name, s: fmtP(a.s * 100), v: fmt(a.price) } }; }).filter(Boolean); },
    title: a => `Un étranger veut ${a.d.s} % de ${a.d.x}`,
    open: ['{n}, investisseur {c}, offre {v} pour {s} % de {x}. Au-delà de cinq pour cent, il lui faut notre accord.'],
    cause: () => 'Son argent entre en or. Chaque année ensuite, une part des bénéfices repartira chez lui.', after: () => [['Sans réponse', 'l’offre tombe dans trois mois']],
    options: a => [{ id: 'yes', x: 'r', label: 'Accepter', when: 'Tout de suite', on: true, text: `${a.d.v} entrent dans le pays.${rivalSay(patronLand(a.d.id))}`, run: () => foreignAnswer(a.d.id, true) }, { id: 'no', x: 'r', label: 'Refuser', when: 'Tout de suite', text: 'Son pays s’en souviendra un peu.', run: () => foreignAnswer(a.d.id, false) }],
  },
  groupFall: {
    subject: 'output', ministry: 'economy', with: 'finance', sort: () => 'urgent',
    check() { return liveFirms().filter(x => (x.unpaidMonths || 0) >= PATRONS.fall.months && state.day - (x.fallSeen || -1e9) > 365).map(x => { const w = fallThreat(x); return w && { key: 'gf:' + x.id, prio: 72, v: x.unpaidMonths, d: { id: x.id, x: x.name, m: fmt(x.unpaidMonths), w, r: fmt(Math.max(1, fallMonths() - x.unpaidMonths)) } }; }).filter(Boolean).slice(0, 2); },
    title: a => `${a.d.x} va fermer`,
    open: ['{x} ne paie plus depuis {m} mois. {w}', 'Depuis {m} mois, {x} n’a plus de quoi payer. {w}'],
    cause: a => { const x = firmById(a.d.id); return x ? `Il lui reste ${fmt(Math.round(Math.max(0, x.cash)))} en caisse, et elle doit ${fmt(Math.round(Math.max(0, x.loan || 0) + notesOf(x)))}.` : 'Sa caisse est vide.'; },
    after: a => [[`Dans ${a.d.r} mois`, 'le patron pose les clés ; le site se vend ou se démonte']],
    options(a) { const x = firmById(a.d.id); if (!x || x.closed) return []; const v = fallNeed(x), why = affPay(v), law = ownLaw('nationaliser');
      const O = [{ id: 'lend', x: 'r', label: 'Lui prêter', when: 'Rendu en trois ans', cost: v, on: !why, why, text: `${fmt(v)}, six mois de paie et d’échéances, à ${fmt(PATRONS.fall.rate * 100)} %.`, run: () => fallHelp(a.d.id, 'lend') }];
      if (etatPart(x) < PATRONS.stake.max - 0.05) O.push({ id: 'cap', x: 'r', label: 'Entrer au capital', when: 'Tout de suite', cost: v, why, text: `${fmt(v)} contre des parts. L’État touchera sa part des bénéfices, sans diriger.`, run: () => fallHelp(a.d.id, 'cap') });
      if (law !== 'interdit') O.push({ id: 'take', x: 'r', label: 'La reprendre', when: 'Tout de suite', cost: law === 'indemnite' ? Math.max(0, Math.round(firmWorth(x))) : 0, text: 'Elle devient publique. Les investisseurs se méfieront.', run: () => fallHelp(a.d.id, 'take') });
      O.push({ id: 'non', x: 'r', label: 'Laisser tomber', when: 'Tout de suite', on: !!why, text: 'Elle se sauve seule, ou elle ferme.', run: () => fallHelp(a.d.id, 'non') }); return O; },
  },
  stateStake: {
    subject: 'output', ministry: 'finance', with: 'economy', sort: () => 'pros',
    check() { const G = groupState(); if ((G.nextStake || 0) > state.day) return []; for (const x of liveFirms()) if (etatPart(x) > 0 && state.day - (x.bidSeen || -1e9) > 365) { const b = stateBid(x); if (b) return [{ key: 'ss:' + x.id, prio: 40, v: Math.round(b.s * 100), d: { id: x.id, x: x.name, sell: 1, n: b.name, s: fmtP(b.s * 100), v: fmt(b.v) } }]; }
      for (const z of G.sales) { const x = firmById(z.x); if (state.day - z.day > 45 && x && !x.closed && siteOfFirm(x) && yearProfit(x) > 0 && z.k !== 'etat' && etatPart(x) < 0.05) { const s = Math.min(z.s, PATRONS.stake.max), v = Math.round(firmWorth(x) * s); if (v >= 300) return [{ key: 'sb:' + x.id, prio: 38, v: Math.round(s * 100), d: { id: x.id, x: x.name, k: z.k, q: s, n: holderName(z.k), s: fmtP(s * 100), v: fmt(v), y: fmt(Math.round(yearProfit(x))) } }]; } } return []; },
    title: a => a.d.sell ? `Nos parts de ${a.d.x}` : `${fmtP(a.d.q * 100)} % de ${a.d.x} à vendre`,
    open: [''], openOf: a => a.d.sell ? '{n} offre {v} pour nos {s} % de {x}.' : '{n} vend, et personne n’achète. L’État peut prendre {s} % de {x} pour {v}.',
    cause: a => { const x = firmById(a.d.id); return x ? `La société a gagné ${fmt(Math.round(yearProfit(x)))} sur un an.` : ''; }, after: a => [['Sans réponse', a.d.sell ? 'nous gardons nos parts' : 'le vendeur cherche ailleurs']],
    options(a) { const shut = f => () => { groupState().nextStake = state.day + PATRONS.stake.offer; const x = firmById(a.d.id); if (x) x.bidSeen = state.day; return f(); };
      if (a.d.sell) return [{ id: 'sell', x: 'r', label: 'Vendre', when: 'Tout de suite', on: true, text: `${a.d.v} pour le Trésor.`, run: shut(() => stateSell(a.d.id)) }, { id: 'keep', x: 'r', label: 'Garder', when: 'Tout de suite', text: 'Notre part des bénéfices continue d’arriver.', run: shut(() => null) }];
      const x = firmById(a.d.id), v = x ? Math.round(firmWorth(x) * a.d.q) : 0; return [{ id: 'buy', x: 'r', label: 'Acheter', when: 'Tout de suite', cost: v, why: affPay(v), text: 'L’État touchera sa part des bénéfices, sans diriger.', run: shut(() => stateBuy(a.d.id, a.d.q, a.d.k)) }, { id: 'no', x: 'r', label: 'Laisser passer', when: 'Tout de suite', on: true, text: 'Le Trésor garde son argent.', run: shut(() => null) }]; },
  },
  groupCase: {
    subject: 'output', ministry: () => justiceFounded() ? 'justice' : 'interior', with: 'finance', sort: () => 'urgent',
    check() { return casesState().open.filter(c => !c.seen).map(c => { const p = patronById(c.p); return p && { key: 'gc:' + c.id, prio: 66, v: c.id, d: { id: c.id, n: grpName(p), t: CASES[c.kind].say(c, grpName(p), (firmById(c.x) || { name: 'une société' }).name), h: shortDate(c.hearing) } }; }).filter(Boolean); },
    title: a => { const c = caseById(a.d.id); return c ? `${CASES[c.kind].name} : ${a.d.n}` : `Affaire ${a.d.n}`; },
    open: ['{t} L’audience est fixée au {h}.', '{t} Tout sera jugé le {h}.'],
    cause: a => { const c = caseById(a.d.id), p = c && patronById(c.p); return p && p.record ? `Ce n’est pas sa première affaire : il a déjà été condamné ${p.record > 1 ? `${fmt(p.record)} fois` : 'une fois'}.` : 'Le fisc a ouvert ses livres. C’est sa première affaire.'; },
    after: a => [['Le jour dit', (caseById(a.d.id) || {}).court ? 'les juges trancheront sans vous' : 'faute de réponse, la plainte est classée']],
    options(a) {
      const c = caseById(a.d.id); if (!c) return []; const p = patronById(c.p), big = c.kind === 'marche', act = f => () => { c.seen = true; f(); return null; }, O = [];
      if (!c.court) { if (c.v > 0) O.push({ id: 'p1', x: 'r', label: 'Rembourser, avec une amende', when: 'Tout de suite', on: true, text: `Il rend ${fmt(c.v)} et en paie la moitié de plus au Trésor.`, run: act(() => { caseEnd(c, 1, 'condamné'); seatRel('capital', -1); }) });
        O.push({ id: 'p2', x: 'r', label: 'Lui imposer des règles', when: 'Trois ans', on: big, text: 'Le fisc surveille ses comptes : plus d’argent pris en douce.', run: act(() => { caseEnd(c, 2, 'condamné'); seatRel('capital', -2); }) });
        if (big || p.record > 1) O.push({ id: 'p3', x: 'r', label: 'Casser le groupe', when: 'Tout de suite', text: `Il garde son plus gros morceau. Le reste passe à ses directeurs, qui le lui paient en dix ans.`, run: act(() => { c.state = true; caseEnd(c, 3, 'condamné'); seatRel('capital', -6); }) }); if (p.record > 1) O.push({ id: 'p4', x: 'r', label: 'Le diriger nous-mêmes', when: 'Deux ans', text: 'Un administrateur public prend sa place. Ses pertes deviennent les nôtres.', run: act(() => { caseEnd(c, 4, 'condamné'); seatRel('capital', -5); seatRel('travail', 3); }) });
        O.push({ id: 'p0', x: 'r', label: 'Classer la plainte', when: 'Tout de suite', text: 'Les petits propriétaires y regarderont à deux fois avant de placer leur argent.', run: act(() => { caseEnd(c, 0, 'relaxé'); state.smallFear = state.day + 730; }) }); return O; }
      O.push({ id: 'j0', x: 'r', label: 'Laisser les juges juger', when: `Le ${shortDate(c.hearing)}`, on: true, text: 'Vous ne vous en mêlez pas.', run: act(() => {}) }); if (c.v > 0) O.push({ id: 'j1', x: 'r', label: 'Proposer un compromis', when: 'Tout de suite', text: `Il rend ${fmt(c.v)}, sans amende ni procès.`, run: act(() => { const v = Math.min(c.v, Math.max(0, p.purse) + firmsOf(p).reduce((t, x) => t + freeCashOf(x), 0)); let left = v; const q = Math.min(left, Math.max(0, p.purse)); p.purse -= q; left -= q; for (const x of firmsOf(p)) { const r = Math.min(left, freeCashOf(x)); if (r > 0) { x.cash -= r; left -= r; } } if (c.who === 'etat') state.treasury += v - left; else payHolder(c.who, v - left, false); casesState().open = casesState().open.filter(z => z !== c); noteDeal(p, `Justice : ${grpName(p)} rend ${fmt(Math.round(v - left))} et évite le procès.`); }) });
      O.push({ id: 'j2', x: 'r', label: big || p.record > 1 ? 'Demander qu’on casse le groupe' : 'Attaquer au nom de l’État', when: `Le ${shortDate(c.hearing)}`, text: big ? 'Seul l’État peut le demander. S’il est condamné, le groupe est partagé.' : 'Notre voix pèse, et la peine monte d’une marche.', run: act(() => { c.state = true; c.push = 0.12; c.step = big || p.record > 1 ? 3 : Math.min(3, c.step + 1); seatRel('capital', -3); }) });
      O.push({ id: 'j3', x: 'r', label: 'Parler au juge en sa faveur', when: 'Tout de suite', text: 'Il sera sans doute relaxé. Si cela se sait, la confiance dans la justice tombe.', run: act(() => { c.push = -0.45; if (makeRng(state.seed * 811 + c.id)() < JUSTICE.leak) { justiceState().scandal = state.day; seatRel('savoir', -6); seatRel('commerce', -6); noteDeal(p, `On apprend que le Gouverneur a parlé au juge pour ${grpName(p)}.`); } }) }); return O;
    },
  },
});

// Partie antérieure (SAVE_VERSION 95) : chaque société reçoit un patron et une poche ; les trois Ateliers sont des groupes venus de l'étranger
function migrateGroups() {
  if (state.patrons) return; state.patrons = []; groupState();
  for (const a of ateliers()) { const [amb, style] = PATRONS.atelierAmb[a.id] || ['bat', 'siege']; newPatron({ atelier: a.id, country: engBase(a.id), amb, style, from: 'étranger' }); }
  { const seen = new Set(); for (const x of state.firms || []) if (!x.closed) { const base = x.name; for (let n = 2; seen.has(x.name); n++) x.name = `${base} ${n}`; seen.add(x.name); } }
  for (const x of state.firms || []) { x.sh = []; if (x.closed) continue; const G = grantOfFirm(x), p = newPatron({ L: x.leader, type: x.type, country: G && G.country || null, from: 'commerçant', ...(G && G.country ? { amb: PATRONS.countryAmb[G.country] || 'bat', style: 'siege' } : {}) }); if (!p.country) p.purse = savingsOut(PATRONS.startPurse); x.sh = [{ k: 'p:' + p.id, s: 1 }]; x.lead = p.id; x.hist = x.lastProfit ? [x.lastProfit] : []; }
  groupsRefresh(); addLog('Chaque société privée a maintenant un patron, avec son argent, son ambition et sa façon de gérer (Conseil › Personnalités).');
}
function groupsInit() { if (!state.patrons) migrateGroups(); for (const a of ateliers()) if (!patrons().some(p => p.atelier === a.id)) { const [amb, style] = PATRONS.atelierAmb[a.id] || ['bat', 'siege']; newPatron({ atelier: a.id, country: engBase(a.id), amb, style, from: 'étranger' }); } }
// Chaque mois, après les comptes des sociétés
function groupsStep() { groupsInit(); groupsMonth(); notesMonth(); finsMonth(); adminMonth(); worksCapitalMonth(); epMonth(); abroadMonth(); vcMonth(); casesMonth(); groupsRefresh(); }
