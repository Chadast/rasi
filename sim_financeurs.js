'use strict';
// Rasi – les financeurs du dehors (27 décembre 2026, demande de l'auteur) : assureurs et fonds de retraite des pays riches. Deux ans après les premières maisons de l'Office, un envoyé
// loge dans la maison de commerce de son pays, avec un budget d'un an. Présent ici, compté là-bas : ni emploi ni production chez nous ; son or entre quand il place, sort quand on le paie.
// state.fins : { id: { day, g, year, budget, left, put, got, lost } } ; ses titres portent la clé « fi:id »

const finDef = id => FINS.list[id], finState = () => state.fins || (state.fins = {});
const finOf = id => finState()[id] || null;
const finHouse = id => openHouses().some(h => h.c === finDef(id).c || baseOf(h.c) === finDef(id).c);
const finLive = () => Object.keys(finState()).filter(finHouse);
const finLeft = id => finHouse(id) ? Math.max(0, (finOf(id) || {}).left || 0) : 0;
// Ce qu'un financeur met (v > 0) : l'or entre, son budget baisse ; ce qu'on lui rend ou lui paie : l'or sort
function finPay(id, v, income) {
  const F = finOf(id); if (!F || !v) return;
  if (v < 0) { F.left -= -v; F.put += -v; flow('goldIn', -v); extIn('investment', -v); return; }
  if (income) F.got += v; else F.back = (F.back || 0) + v; flow('goldOutPrivate', v); extOut(income ? 'loanInterest' : 'finBack', v);
}
// Le premier jour des maisons de l'Office : deux ans plus tard, ils viennent voir
const officeFirst = () => { const o = housingOffice(); if (!o || !o.leases.length) return null; return o.firstHome ?? (o.firstHome = Math.min(state.day, yearDay(Math.min(...[...(o.past || []), ...(o.plan ? [o.plan] : [])].map(P => P.y), gameDate().getUTCFullYear()), 8, 1))); }; // une partie antérieure : l'automne de son premier programme
function finArrive() {
  const d = officeFirst(); if (d === null || state.day - d < FINS.after * 365) return;
  for (const id in FINS.list) { if (finOf(id) || !finHouse(id)) continue; const D = finDef(id); finState()[id] = { day: state.day, g: 1, year: 0, budget: 0, left: 0, put: 0, got: 0, lost: 0 }; addLog(`Un envoyé de ${D.name}, ${D.what} ${D.of}, s’installe à la maison de commerce de son pays.`); }
}
// Chaque année, un budget neuf : une part de notre PIB, plus grande s'il est payé de ce qu'il a placé, plus petite après une perte
function finYear() {
  const y = gameDate().getUTCFullYear(); for (const id in finState()) { const F = finOf(id), D = finDef(id); if (F.year === y) continue; if (F.year) F.g = clamp(F.g * ((F.lostY || 0) > 0 ? FINS.fall : F.put > 0 ? FINS.rise : 1), ...FINS.bound); F.lostY = 0; F.year = y; F.budget = Math.round(Math.min(D.cap, gdpYear() * D.share * F.g)); F.left = F.budget; }
}
// Une perte : la société où il avait mis son argent a fermé
const finLost = (k, v) => { if (k.startsWith('fi:') && v > 0) { const F = finOf(k.slice(3)); if (F) { F.lost += v; F.lostY = (F.lostY || 0) + v; } } };
// Qui peut mettre au moins v, le plus riche d'abord
const finRich = (v, part = 1) => finLive().filter(id => finLeft(id) * part >= v).sort((a, b) => finLeft(b) - finLeft(a))[0] || null;

// Le troisième financier d'un rachat à crédit : ce que l'acheteur et l'Épargne ne mettent pas, en obligation sur la société qui achète
function finBuyout(T, gap) {
  const v = Math.round(gap * FINS.lbo.part), id = v >= FINS.min ? finRich(v, FINS.lbo.share) : null; if (!id) return 0; const k = 'fi:' + id;
  payHolder(k, -v, false); T.cash += v; txn(T, 'loan', v, '', 0, finDef(id).name); (T.notes = T.notes || []).push({ k, v, of: v, rate: FINS.lbo.rate, end: state.day + FINS.lbo.years * 365, why: 'rachat' }); return v;
}
// Les bons privés : douze mois, pour une société qui gagne sa vie et n'a pas deux mois de charges en caisse
function finShort() {
  for (const x of liveFirms()) {
    const f = siteOfFirm(x), wc = (x.wagesMonth || 0) * FINS.short.months; if (!f || !(wc >= FINS.min) || (x.hist || []).length < 12 || !(yearProfit(x) > wc) || x.cash > wc || (x.notes || []).some(n => n.short) || (x.lossMonths || 0) > 0) continue;
    const v = Math.round(wc - Math.max(0, x.cash)), id = v >= FINS.min ? finRich(v, FINS.short.share) : null; if (!id) continue; const k = 'fi:' + id;
    payHolder(k, -v, false); x.cash += v; txn(x, 'loan', v, '', 0, finDef(id).name); (x.notes = x.notes || []).push({ k, v, of: v, rate: FINS.short.rate, end: state.day + 365, short: true });
  }
}
// Cinq pour cent au plus d'un groupe établi, le premier de son métier : des parts neuves, l'argent va à la société
function finStake() {
  const big = {}; for (const x of liveFirms()) { const f = siteOfFirm(x); if (!f || !x.boss || jvMembers(x) || (x.hist || []).length < FINS.stake.months || !(yearProfit(x) > 0) || (x.lossMonths || 0) > 0) continue; const w = firmWorth(x); if (!big[x.type] || w > big[x.type].w) big[x.type] = { x, w }; }
  const all = {}; for (const x of liveFirms()) all[x.type] = (all[x.type] || 0) + Math.max(0, simpleWorth(x));
  for (const { x, w } of Object.values(big).sort((a, b) => b.w - a.w)) {
    if (w < gdpYear() * FINS.stake.worth || w < all[x.type] * FINS.stake.lead || x.sh.some(h => h.k.startsWith('fi:'))) continue;
    const v = newSharePrice(x, FINS.stake.s), id = v >= FINS.min ? finRich(v, FINS.stake.share) : null; if (!id) continue;
    shareIssue(x, 'fi:' + id, FINS.stake.s, v); groupsRefresh(); noteDeal(patronById(x.boss), `${finDef(id).name} prend ${fmtP(FINS.stake.s * 100)} % de ${x.name}, pour ${fmt(v)}.`); addLog(`${finDef(id).name}, ${finDef(id).what} ${finDef(id).of}, prend ${fmtP(FINS.stake.s * 100)} % de ${x.name}, pour ${fmt(v)}.`); return;
  }
}
function finsMonth() { finArrive(); if (!Object.keys(finState()).length) return; finYear(); finShort(); if (gameDate().getUTCMonth() % 3 === 0) finStake(); }
