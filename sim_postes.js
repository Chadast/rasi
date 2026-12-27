'use strict';
// Rasi – nos postes à l'étranger, et les comptoirs étrangers chez nous (maquettes validées par l'auteur le 24 décembre 2026).
// Un comptoir avant l'ambassade : un délégué et son manœuvre. Un service de plus, c'est une équipe de plus : un T, un Q et deux N. Le délégué tient la relation, l'étude du marché
// et les petits contrats ; l'argent et le reste montent au Gouverneur. Une relation se lit en trois : l'intérêt, la confiance (state.relations), le rapport de force.
// Miji est une confédération : trois principautés, chacune avec son intérêt et sa part de confiance ; leur confiance commune reste celle de Miji.

const ABROAD = {
  places: ['visiwani', 'bahari', 'irin', 'miji-nord', 'miji-centre', 'miji-sud', 'agba', 'aarin', 'baraka', 'ugwu', 'mashakiri'],
  parts: {
    'miji-nord': { of: 'miji', name: 'Miji du nord', what: 'le fer et les machines', buys: ['iron', 'coal', 'rawWood', 'limestone', 'charcoal', 'ironOre'], sells: ['tools', 'iron'] },
    'miji-centre': { of: 'miji', name: 'Miji du centre', what: 'la transformation', buys: ['food', 'palmOil', 'hides', 'dairy', 'cattle', 'cotton'], sells: ['cloth', 'clothes', 'soap', 'dairy'] },
    'miji-sud': { of: 'miji', name: 'Miji du sud', what: 'les navires et le négoce', buys: ['sawnWood', 'rawWood', 'bricks'], sells: ['clothes', 'soap', 'tools', 'salt', 'saltFish'] },
  },
  open: { near: 4000, far: 10000 }, farAway: ['bahari', 'irin', 'mashakiri'], openDays: 28, // création : maison louée, voyage, cadeaux ; le trajet s'ajoute au délai
  base: { D: 1, N: 1 }, crew: { T: 1, Q: 1, N: 2 },                             // le délégué arrive avec un seul N ; un service, une équipe
  gain: { comptoir: 0.5, embassy: 1 }, cap: { comptoir: 70, embassy: 90 },      // confiance regagnée par mois, et jusqu'où
  soften: 0.75,            // une livraison manquée s'explique sur place : un quart de confiance perdue en moins
  quarter: 91, ask: { cost: 300, days: 28 }, // une lettre et une étude par trimestre ; une question posée sur place : sans envoyé, réponse en quatre semaines
  limits: { cut: 5, month: 2000 },
  bias: { month: 2, lean: 40, much: 70, over: 1.5 }, // il s'attache au pays où il vit ; au-delà de « much », il signe jusqu'à une fois et demie la baisse permise
  plead: { gain: 8, cost: 2000, days: 365 }, // une ambassade plaide notre cause, une fois par an
  guests: { from: 1867, who: ['bahari', 'irin', 'visiwani', 'miji'], interest: 3, rent: 400, wait: 120, again: 730, yes: 4, no: 6, know: 0.98, talk: 0.7 }, // un comptoir étranger : loyer, délai après l'ouverture du nôtre, relation, il voit nos prix (offres 2 % plus basses), nos envoyés négocient plus vite
  edge: 0.02,              // le rapport de force déplace les prix de 2 %
};
const ABROAD_SEGS = {
  C: { name: 'Commerce', what: 'marché, offres, renouvellements' }, T: { name: 'Coopération technique', what: 'professeurs pour nos écoles' }, A: { name: 'Accords commerciaux', what: 'accords, baisse des droits, transit' },
};
const abroadState = () => state.abroad = state.abroad || { posts: [], part: {}, guests: [], asks: [], refused: {}, no: {} };
const partOf = c => ABROAD.parts[c] || null, baseOf = c => partOf(c) ? partOf(c).of : c;
const extName = c => partOf(c) ? partOf(c).name : MARKETS[c].name;
// Un pays, ou la part d'un pays qui parle pour elle-même : ses achats et ses ventes sont ceux de ses métiers
function houseM(c) {
  const P = partOf(c); if (!P) return MARKETS[c]; const M = MARKETS[P.of], only = (x, L) => Object.fromEntries(Object.entries(x || {}).filter(([g]) => L.includes(g)));
  return { name: P.name, role: P.what, buys: only(M.buys, P.buys), sells: only(M.sells, P.sells) };
}
const embOf = c => abroadState().posts.find(p => p.c === c) || null;
const embAt = c => abroadState().posts.find(p => baseOf(p.c) === c && p.status === 'open') || null; // un poste ouvert dans ce pays, où que ce soit
const openEmbs = () => (state.abroad ? state.abroad.posts : []).filter(p => p.status === 'open');
const guestOf = c => (state.abroad ? state.abroad.guests : []).find(g => g.c === c) || null;

// ---------- La relation, lue en trois ----------
// L'intérêt : ce qu'il achète dehors et que nous faisons, puis ce qui nous lie déjà. De 0 à 5
function placeInterest(c) {
  const b = baseOf(c), P = partOf(c), F = WORLD.land[b]; if (!F) return { v: 0, why: '' };
  const L = FOREIGN_FAMILIES.filter(g => GOODS[g] && (!P || P.buys.includes(g)) && landImportShare(b, g) > 0.05 && rasiMakes(g) && goodMonth(g).prod > 0).map(g => [g, landImportShare(b, g)]).sort((x, y) => y[1] - x[1]), s = L.reduce((t, x) => t + x[1], 0);
  const cons = state.contracts.filter(k => k.partner === b && k.endDay > state.day && (!P || P.buys.includes(k.good))), folk = b === 'visiwani' && (state.laborContracts || []).length > 0, tutor = b === HOUSES.tutor, house = houseOf(c), v = clamp(Math.round(Math.min(3, s / (P ? 0.8 : 1.6)) + (cons.length ? 1 : 0) + (folk || tutor || house ? 1 : 0)), 0, 5);
  const top = L[0], vital = L.find(x => x[0] === 'food');
  return { v, L, why: vital && vital[1] >= 0.4 ? `Il achète dehors ${bPc(vital[1])} de ses vivres` : top ? `Il achète dehors ${bPc(top[1])} ${ofGood(top[0])}` : 'Il n’achète rien de ce que nous faisons' };
}
// Le rapport de force : qui a le plus besoin de l'autre
function placeForce(c) {
  const b = baseOf(c), E = state.contracts.filter(k => k.endDay > state.day), val = L => L.reduce((t, k) => t + k.monthly * k.price, 0), mine = val(E) > 0 ? val(E.filter(k => k.partner === b)) / val(E) : 0, sup = Object.keys((state.suppliers || {})[b] || {}).length, owed = activeLoans().filter(l => l.lender === b).reduce((t, l) => t + l.principal, 0) / Math.max(1, gdpYear()), big = ['bahari', 'irin'].includes(b), tutor = b === HOUSES.tutor;
  const us = mine * 0.8 + Math.min(0.3, sup * 0.15) + Math.min(0.4, owed * 4) + (big ? 0.5 : 0) + (tutor ? 0.4 : 0), I = placeInterest(c), them = I.v / 5 * 0.8 + Math.min(0.2, armyForce().force / Math.max(1, foreignArmy(b)) * 0.2), d = us - them, v = d > 0.25 ? -1 : d < -0.25 ? 1 : 0;
  const why = tutor && v < 0 ? 'Il préside la Commission qui nous juge' : owed > 0.02 && v < 0 ? 'Nous lui devons de l’argent' : big && v < 0 ? 'Il est riche, et peut se passer de nous' : v < 0 ? 'Nos ventes dépendent de lui' : v > 0 ? 'Il a plus besoin de nous que nous de lui' : mine > 0.3 ? 'Il tient nos ventes, nous tenons ses achats' : 'Chacun peut se passer de l’autre';
  return { v, label: v < 0 ? 'à lui' : v > 0 ? 'à nous' : 'à égalité', why };
}
// Le prix qu'il accepte bouge un peu avec le rapport de force, et avec ce que son comptoir voit chez nous
const placeEdge = c => FOREIGN_PROFILE[baseOf(c)] ? (1 + placeForce(c).v * ABROAD.edge) * (guestOf(baseOf(c)) ? ABROAD.guests.know : 1) : 1;
const placeTrust = c => clamp(Math.round(relationOf(c) / 20), 0, 5);
function trustWhyOf(c) {
  const b = baseOf(c), E = state.contracts.filter(k => k.partner === b && k.endDay > state.day && k.lastMonth), late = E.filter(k => k.lastMonth.required > 0 && k.lastMonth.delivered < k.lastMonth.required * DIPLOMACY.deliveredOk).length;
  return E.length ? late ? `${E.length > 1 ? `${bP(E.length)} contrats` : 'Un contrat'}, ${late === E.length ? 'en retard' : `${bP(late)} en retard`}` : `${E.length > 1 ? `${bP(E.length)} contrats tenus` : 'Un contrat tenu'}` : relationOf(c) >= 50 ? 'Rien ne nous a brouillés' : 'Personne ne lui a parlé depuis longtemps';
}

// Ce qui reste à vendre : la production, moins l'usage et tout ce que nous avons déjà promis ; ce qu'on n'arrive pas à livrer ne se vend pas deux fois
const lateOn = g => state.contracts.some(k => k.good === g && k.endDay > state.day && k.lastMonth && k.lastMonth.required > 0 && k.lastMonth.delivered < k.lastMonth.required * DIPLOMACY.deliveredOk);
const freeToSell = g => { const m = goodMonth(g), due = state.contracts.filter(k => k.good === g && k.endDay > state.day).reduce((t, k) => t + k.monthly, 0), f = m.prod - m.use - Math.max(due, m.exp); return f > Math.max(1, m.prod * 0.05) ? f : 0; };
// ---------- Ouvrir, agrandir, fermer ----------
const embCost = c => ABROAD.farAway.includes(baseOf(c)) ? ABROAD.open.far : ABROAD.open.near;
const embSegs = p => Object.keys(ABROAD_SEGS).filter(s => p.seg[s]);
const embStaff = p => { const t = { ...ABROAD.base }; for (const s of embSegs(p)) for (const q in ABROAD.crew) t[q] = (t[q] || 0) + ABROAD.crew[q]; return t; };
const embMonth = p => p.status === 'open' ? crewCost(embStaff(p)) : crewCost(ABROAD.base);
const embsCost = () => (state.abroad ? state.abroad.posts : []).reduce((t, p) => t + embMonth(p), 0);
const embPeople = p => Object.values(p.status === 'open' ? embStaff(p) : ABROAD.base).reduce((a, b) => a + b, 0);
function embWhy(c) { // pourquoi on ne peut pas y ouvrir un comptoir, ou ''
  const b = baseOf(c); if (embOf(c)) return 'Nous y sommes déjà.'; if (!hqBuilt('foreign')) return 'Il faut d’abord le Bureau des relations extérieures.';
  if (!routeOpen(b)) return b === 'irin' ? 'Sa route est fermée : il faut un accord de transit.' : b === 'aarin' ? 'La guerre ou l’absence de poste frontière ferme sa route.' : 'Sa route est fermée : il faut un poste frontière.';
  if (embCost(c) + (state.pendingForeign || 0) > spendable()) return NO_MONEY; return crewWhy(ABROAD.base) || '';
}
function embOpen(c) {
  const e = embWhy(c); if (e) return e; const A = abroadState(), days = ABROAD.openDays + ROUTES[baseOf(c)].weeks * 7; abroadPay(embCost(c));
  A.posts.push({ id: state.nextId++, c, kind: 'comptoir', env: newEnvoy(), since: state.day, openDay: state.day + days, status: 'coming', seg: {}, bias: 0, limits: { ...ABROAD.limits }, letters: [], signed: [] }); updateLabor();
  addLog(`${embOf(c).env} part ouvrir un comptoir à ${extName(c)}, avec un manœuvre pour toute équipe. Arrivée vers le ${shortDate(state.day + days)}.`); return null;
}
const newEnvoy = () => { const n = makeLeader(true).name; state.nextId++; return n; };
function embSeg(id, s, on) {
  const p = abroadState().posts.find(x => x.id === id); if (!p || !ABROAD_SEGS[s] || p.status !== 'open') return 'Ce poste n’est pas ouvert.';
  if (!on) { delete p.seg[s]; updateLabor(); addLog(`${extName(p.c)} : le service « ${ABROAD_SEGS[s].name.toLowerCase()} » de notre poste ferme, son équipe rentre.`); return null; }
  const e = crewWhy(ABROAD.crew); if (e) return e; p.seg[s] = state.day; updateLabor(); if (s === 'C') marketStudy(baseOf(p.c));
  addLog(`${extName(p.c)} : notre poste ouvre un service « ${ABROAD_SEGS[s].name.toLowerCase()} », avec un technicien, un qualifié et deux manœuvres.`); return null;
}
function embUpgrade(id) {
  const p = abroadState().posts.find(x => x.id === id); if (!p || p.status !== 'open' || p.kind === 'embassy') return 'Rien à agrandir.';
  if (relationOf(p.c) < 40) return `${extName(p.c)} ne reçoit pas d’ambassadeur d’un pays en qui il n’a pas confiance (${bP(relationOf(p.c))} sur 100, il en faut 40).`; if (!embSegs(p).length) return 'Il faut au moins un service ouvert.';
  if (embCost(p.c) + (state.pendingForeign || 0) > spendable()) return NO_MONEY; abroadPay(embCost(p.c)); p.kind = 'embassy'; p.embassyDay = state.day; changeRelation(p.c, 3);
  addLog(`Notre comptoir de ${extName(p.c)} devient une ambassade. ${p.env} remet ses lettres de créance.`); return null;
}
function embClose(id) { const A = abroadState(), p = A.posts.find(x => x.id === id); if (!p) return 'Ce poste n’existe plus.'; A.posts = A.posts.filter(x => x !== p); changeRelation(p.c, -5); updateLabor(); addLog(`Notre poste de ${extName(p.c)} ferme. Relation −5.`); return null; }
function embRecall(id) { const p = abroadState().posts.find(x => x.id === id); if (!p) return 'Ce poste n’existe plus.'; const old = p.env; p.env = newEnvoy(); p.bias = 0; p.since = state.day; p.fresh = state.day + 90; addLog(`${old} rentre de ${extName(p.c)}. ${p.env} prend sa place ; il lui faudra trois mois pour se faire connaître.`); return null; }
function embLimit(id, k, v) { const p = abroadState().posts.find(x => x.id === id); if (p && isFinite(v)) p.limits[k] = clamp(Math.round(v), 0, k === 'cut' ? 25 : 50000); }
// Une question posée sur place : le poste la porte lui-même, sans envoyé
function embAsk(id, mandate) {
  const p = abroadState().posts.find(x => x.id === id); if (!p || p.status !== 'open') return 'Ce poste n’est pas ouvert.'; const c = baseOf(p.c);
  if (state.missions.some(m => m.post === id)) return 'Il porte déjà une question : une seule à la fois.'; if (ABROAD.ask.cost + (state.pendingForeign || 0) > spendable()) return NO_MONEY;
  const w = ABROAD.ask.days / 7; state.missions.push({ id: state.nextId++, country: c, startDay: state.day, endDay: state.day + ABROAD.ask.days, cost: ABROAD.ask.cost, weekly: ABROAD.ask.cost / w, spent: 0, mandate, post: id });
  addLog(`${p.env} porte notre question à ${extName(p.c)} (${mandateText(mandate)}). Réponse vers le ${shortDate(state.day + ABROAD.ask.days)}.`); return null;
}
function embPlead(id) { const p = abroadState().posts.find(x => x.id === id), K = ABROAD.plead; if (!p || p.kind !== 'embassy') return 'Il faut une ambassade.'; if (p.plead && state.day - p.plead < K.days) return `Déjà fait cette année : pas avant le ${shortDate(p.plead + K.days)}.`; if (K.cost + (state.pendingForeign || 0) > spendable()) return NO_MONEY; abroadPay(K.cost); p.plead = state.day; changeRelation(p.c, K.gain); addLog(`${p.env} plaide notre cause à ${extName(p.c)} : relation +${K.gain}.`); return null; }
// Ce qu'on peut demander sur place, selon les services ouverts
function embAsks(p) {
  const c = baseOf(p.c), out = []; if (p.seg.C) out.push(['explore', 'Chercher des offres', { kind: 'explore' }]);
  if (p.seg.T && SCHOOL.abroad.countries.includes(c) && schoolFounded()) { const N = coopNeed(); if (N.D + N.T) out.push(['coop', 'Des professeurs, au salaire normal', { kind: 'coop', pay: 'normal' }]); }
  if (p.seg.A) { out.push(['agreement', 'Un accord commercial', { kind: 'agreement' }]); if (TRANSIT.via.includes(c) && !activeTransit()) out.push(['transit', 'Le passage vers Irin', { kind: 'transit' }]); }
  if (p.kind === 'embassy' && LENDERS[c]) for (const a of [20000, 50000]) out.push(['credit' + a, `Un prêt de ${fmt(a)}`, { kind: 'credit', amount: a }]);
  return out;
}

// ---------- Ce que le délégué signe seul ----------
// Une reconduction dont le prix ne baisse pas trop, ou un petit contrat neuf que nous pouvons livrer. Le reste attend au parapheur
function embSigns(p) {
  if (!p.seg.C) return; const c = baseOf(p.c), P = partOf(p.c), over = p.bias >= ABROAD.bias.much ? ABROAD.bias.over : 1;
  for (const o of [...state.offers]) {
    if (o.country !== c || o.pending || o.locked || o.day === state.day || !['buyer', 'supplier'].includes(o.kind) || P && !(o.kind === 'buyer' ? P.buys : P.sells).includes(o.good)) continue; let ok = false, what = '';
    // il ne s'engage pas sur un bien que nous livrons déjà mal, où que ce soit
    if (o.renewal && o.kind === 'buyer') { const k = state.contracts.find(x => x.id === o.renewOf); if (k && k.price > 0) { const cut = (1 - o.price / k.price) * 100; ok = cut <= p.limits.cut * over + 1e-6 && (k.dueMonths ? (k.okMonths || 0) / k.dueMonths : 1) >= 0.5 && !lateOn(o.good); what = `${GOODS[o.good].name.toLowerCase()} reconduit à ${bN(o.price)}${cut > 0.5 ? `, ${fmt(Math.round(cut))} % de moins` : ''}`; } }
    else if (o.renewal) { const s = ((state.suppliers || {})[c] || {})[o.good], up = s ? (o.factor / s.factor - 1) * 100 : 99; ok = up <= p.limits.cut * over + 1e-6; what = `fourniture reconduite : ${GOODS[o.good].name.toLowerCase()}`; }
    else if (o.kind === 'buyer' && !o.condition) { ok = o.monthly * o.price <= p.limits.month && routeOpen(c) && freeToSell(o.good) >= o.monthly; what = `${GOODS[o.good].name.toLowerCase()} : ${cargo(o.good, o.monthly)} par mois à ${bN(o.price)}`; }
    if (!ok) continue; const e = acceptOffer(o.id); if (e) continue; p.signed.unshift({ day: state.day, t: what }); p.signed = p.signed.slice(0, 8); addLog(`${p.env} a signé seul à ${extName(p.c)} : ${what}.`);
  }
}

// ---------- La lettre du trimestre ----------
function embLetter(p) {
  const c = baseOf(p.c), P = partOf(p.c), name = extName(p.c), F = [], add = (w, tone, head, t) => F.push({ w, [tone]: head, t }), E = state.contracts.filter(k => k.partner === c && k.endDay > state.day && (!P || P.buys.includes(k.good))), months = Math.round((state.day - p.since) / 30.44);
  const late = E.filter(k => k.lastMonth && k.lastMonth.required > 0 && k.lastMonth.delivered < k.lastMonth.required * DIPLOMACY.deliveredOk).sort((a, b) => (b.lastMonth.required - b.lastMonth.delivered) * b.price - (a.lastMonth.required - a.lastMonth.delivered) * a.price), good = E.filter(k => !late.includes(k) && k.lastMonth), pen = E.reduce((t, k) => t + (k.penalties || 0), 0), I0 = placeInterest(p.c), I = { ...I0, why: I0.why.replace('Il achète', 'Ils achètent').replace('Il n’achète', 'Ils n’achètent').replace('ses vivres', 'leurs vivres') };
  if (late.length) { const k = late[0]; add(60 + Math.min(30, pen / 10000), 'bad', 'ils ne nous croient plus', `Le contrat dit ${cargo(k.good, k.monthly)} par mois. Le mois dernier, ${k.lastMonth.delivered < 0.5 ? 'rien n’est arrivé' : `${bN(k.lastMonth.delivered)} ${k.lastMonth.delivered >= 2 ? 'sont arrivés' : 'est arrivé'}`}. ${pen >= 500 ? `Nos retards nous ont déjà coûté ${bN(pen)} de pénalités, et chaque navire à moitié vide se commente sur le quai.` : 'On me le rappelle à chaque visite.'}`); }
  if (good.length) add(40, 'good', 'ils comptent sur nous', `${good.length > 1 ? `${bP(good.length)} contrats sont tenus` : `Le contrat ${ofGood(good[0].good)} est tenu`}. Ici, une livraison à l’heure vaut mieux qu’un discours, et je peux m’asseoir à toutes les tables.`);
  if (I.v >= 4) add(38, 'good', 'ils ont besoin de nous', `${I.why}. ${late.length ? 'Ils ne rompront pas demain. Mais ils cherchent ailleurs, et ils finiront par trouver.' : 'Tant que nous livrons, ils ne regarderont pas ailleurs.'}`); else if (I.v <= 1) add(30, 'bad', 'ils n’ont pas besoin de nous', `${I.why}. On me reçoit poliment, et on me raccompagne tôt.`);
  const R = state.offers.filter(o => o.country === c && o.renewal && !o.pending && (!P || !o.good || P.buys.includes(o.good) || P.sells.includes(o.good)))[0]; if (R) { const k = state.contracts.find(x => x.id === R.renewOf), cut = k && k.price > 0 && R.price ? Math.round((1 - R.price / k.price) * 100) : 0; add(50, 'bad', 'ils attendent une réponse', `${R.good ? `Leur contrat ${ofGood(R.good)}` : 'Notre accord'} finit le ${shortDate(R.expiresDay)}. ${R.kind === 'buyer' && k ? `Ils le reprendraient ${bN(R.price) === bN(k.price) ? 'au même prix' : `à ${bN(R.price)} au lieu de ${bN(k.price)}`}. ${cut > p.limits.cut ? `Vous me laissez signer jusqu’à ${fmt(p.limits.cut)} % de baisse, et cela en fait plus : c’est donc à vous de trancher.` : p.seg.C ? 'Mais nous livrons si mal que je n’ose pas signer sans vous.' : 'Sans service de commerce, je ne peux pas signer.'}` : 'Leur offre est chez vous.'}`); }
  const G = I.L.map(x => x[0]).filter(g => !GOODS[g].noTrade && !E.some(k => k.good === g) && freeToSell(g) > 0)[0]; if (G) add(34, 'good', 'il y a quelque chose à leur vendre', `Ils font venir de loin ${bPc(landImportShare(c, G))} de ce qu’ils consomment ${ofGood(G)}. Nous en avons de trop, et ils ne nous en achètent pas. ${p.seg.C ? 'Je cherche un acheteur.' : 'Avec une équipe de commerce, je leur en parlerais autrement qu’entre deux portes.'}`);
  if (c === 'visiwani') { const n = Math.round((state.laborContracts || []).reduce((t, x) => t + x.n + x.q + x.t + (x.deps || 0), 0)); if (n > 50) add(33, 'good', 'leurs familles vivent chez nous', `On me demande chaque semaine si leurs gens sont payés à Rasi. Ils sont ${bP(n)} sous contrat, familles comprises. C’est notre meilleur argument ici.`); }
  const owe = activeLoans().filter(l => l.lender === c), dl = owe.filter(l => l.late > 0).length; if (owe.length) add(dl ? 55 : 26, dl ? 'bad' : 'good', dl ? 'ils veulent être remboursés' : 'nous payons nos dettes', dl ? `Nous avons ${bP(owe.reduce((t, l) => t + l.late, 0))} mois de retard sur ce qu’ils nous ont prêté. Leur ministre des Finances ne me salue plus.` : `Il nous reste ${bN(owe.reduce((t, l) => t + l.principal, 0))} à leur rendre. Chaque mensualité payée est une porte qui reste ouverte.`);
  if (!routeOpen(c)) add(58, 'bad', 'la route est fermée', 'Plus rien ne passe, ni marchandises ni courrier régulier. Cette lettre a mis longtemps à vous parvenir.');
  if (p.signed.length && p.signed[0].day > state.day - ABROAD.quarter) add(36, 'good', 'j’ai signé en votre nom', `Dans la limite que vous m’avez donnée, j’ai signé : ${affList(p.signed.filter(s => s.day > state.day - ABROAD.quarter).slice(0, 3).map(s => s.t))}.`);
  if (!F.length) add(10, 'good', 'il ne se passe rien, et c’est une nouvelle', `Aucun contrat, aucune dette, aucune dispute. ${I.why}. Il faudra bien commencer par quelque chose.`);
  F.sort((a, b) => b.w - a.w); const g = F.find(f => f.good), x = F.find(f => f.bad), big = g && x ? `${bCap(g.good)}, mais ${x.bad}.` : `${bCap((g || x).good || (g || x).bad)}.`;
  const end = p.bias >= ABROAD.bias.much ? `Je vis parmi eux depuis ${bP(months)} mois. Leurs raisons me paraissent souvent bonnes, et je les plaide. Vous trouverez que je les défends. Il faut bien que quelqu’un le fasse.` : p.bias >= ABROAD.bias.lean ? `Voilà ${bP(months)} mois que je suis ici. Je commence à les comprendre. Méfiez-vous un peu de moi, donc.` : months < 6 ? 'Je connais encore peu de monde. Donnez-moi une saison, et je vous dirai qui décide vraiment ici.' : 'Je reste à mon poste, et j’attends vos ordres.';
  p.letters.unshift({ day: state.day, env: p.env, big, body: [...new Set([x, g, ...F])].filter(Boolean).slice(0, 5).map(f => f.t).concat(end) }); p.letters = p.letters.slice(0, 6); p.unread = true;
}

// ---------- Chaque semaine, chaque mois ----------
function embsWeek() {
  if (!state.abroad) return;
  for (const p of abroadState().posts) { if (p.status === 'coming' && state.day >= p.openDay) { p.status = 'open'; p.next = state.day + 30; changeRelation(p.c, 3); updateLabor(); addLog(`Notre comptoir ouvre à ${extName(p.c)}. ${p.env} y tient nos affaires.`); if (ABROAD.guests.who.includes(baseOf(p.c))) p.mirror = state.day + ABROAD.guests.wait; } if (p.status === 'open') { embSigns(p); if (state.day >= (p.next || 0)) { if (p.seg.C) embMarket(p); embLetter(p); p.next = state.day + ABROAD.quarter; } } }
}
// Le service de commerce : l'étude du marché à jour, et une affaire par trimestre
function embMarket(p) {
  const c = baseOf(p.c); marketStudy(c); if (state.offers.filter(o => o.country === c && !o.renewal).length >= 2) return;
  const M = houseM(p.c).buys || {}, taken = new Set(state.contracts.filter(k => k.partner === c && k.endDay > state.day).map(k => k.good)), g = Object.keys(M).filter(x => rasiMakes(x) && !taken.has(x) && freeToSell(x) > 1).sort((a, b) => goodMonth(b).prod * GOODS[b].importPrice - goodMonth(a).prod * GOODS[a].importPrice)[0]; if (!g) return;
  const free = freeToSell(g), [lo, hi, a, b] = M[g], o = clampToLimits({ id: state.nextId++, country: c, kind: 'buyer', good: g, months: 24, condition: null, day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7, monthly: Math.max(1, Math.floor(Math.min(hi, free * 0.8))), price: exportPrice(g, c) * (a + b) / 2 });
  state.offers.push(o); state.reports = [{ day: state.day, country: c, text: `notre poste a trouvé un acheteur : ${cargo(g, o.monthly)} par mois à ${fmt(o.price)}.` }, ...(state.reports || [])].slice(0, 12); addLog(`${p.env} a trouvé un acheteur à ${extName(p.c)} : ${cargo(g, o.monthly)} par mois à ${fmt(o.price)}. L’offre attend aux Relations extérieures.`);
}
function embsMonth() {
  if (!state.abroad) return; const A = abroadState();
  for (const p of openEmbs()) { p.bias = Math.min(100, (p.bias || 0) + ABROAD.bias.month); if (!(p.fresh > state.day) && relationOf(p.c) < ABROAD.cap[p.kind] && !(guestSulk(baseOf(p.c)))) changeRelation(p.c, ABROAD.gain[p.kind]); }
  for (const g of A.guests) { state.pendingForeign = (state.pendingForeign || 0) - ABROAD.guests.rent; extOut('foreign', -ABROAD.guests.rent); g.paid = (g.paid || 0) + ABROAD.guests.rent; } // leur loyer : il vient en moins de ce que nous dépensons à l'étranger
  for (const p of openEmbs()) { const c = baseOf(p.c); if (p.mirror && state.day >= p.mirror && !guestOf(c) && !A.asks.some(a => a.c === c) && !(A.refused[c] && state.day - A.refused[c] < ABROAD.guests.again) && placeInterest(p.c).v >= ABROAD.guests.interest && gameDate().getUTCFullYear() >= ABROAD.guests.from) A.asks.push({ c, day: state.day }); }
}
const guestSulk = c => { const r = abroadState().refused[c]; return r && state.day - r < 365; };
function guestAnswer(c, yes) {
  const A = abroadState(); if (!A.asks.some(a => a.c === c)) return 'Cette demande n’attend plus.'; A.asks = A.asks.filter(a => a.c !== c);
  if (yes) { A.guests.push({ c, since: state.day }); changeRelation(c, ABROAD.guests.yes); addLog(`${MARKETS[c].name} ouvre un comptoir chez nous. Il paie ${fmt(ABROAD.guests.rent)} de loyer par mois, et il ouvre l’œil.`); }
  else { A.refused[c] = state.day; changeRelation(c, -ABROAD.guests.no); addLog(`${MARKETS[c].name} n’aura pas de comptoir chez nous. Relation −${ABROAD.guests.no}, et notre poste là-bas s’en ressentira pendant un an.`); } return null;
}
function guestLeave(c) { const A = abroadState(); A.guests = A.guests.filter(g => g.c !== c); A.refused[c] = state.day; changeRelation(c, -ABROAD.guests.no * 2); addLog(`Le comptoir ${affDe(MARKETS[c].name)} ferme sur votre ordre. Relation −${ABROAD.guests.no * 2}.`); return null; }

// ---------- Notre histoire avec un pays : ce qui a une date ----------
function placeStory(c) {
  const b = baseOf(c), out = [], add = (day, t, bad) => { if (day >= 0) out.push({ day, t, bad }); }, A = state.archive || {};
  const gone = (A.contracts || []).filter(x => x.partner === b), E = [...gone, ...state.contracts.filter(x => x.partner === b)].filter(x => x.good && x.since !== undefined).sort((x, y) => x.since - y.since);
  E.forEach((k, i) => { const reg = k.dueMonths ? (k.okMonths || 0) / k.dueMonths : null; add(k.since, `${i ? k.renewal ? 'Contrat reconduit' : 'Un contrat de plus' : 'Premier contrat'} : ${cargo(k.good, k.monthly)} par mois.${reg === null ? '' : reg >= 0.8 ? ' Il a été tenu.' : reg < 0.5 ? ` Nous avons manqué ${bPc(1 - reg)} des mois.` : ''}`, reg !== null && reg < 0.5); });
  for (const l of state.loans || []) if (l.lender === b) add(l.day, `Il nous prête ${bN(l.amount)}.${l.defaulted ? ' Nous n’avons pas remboursé.' : ''}`, l.defaulted); for (const a of state.agreements || []) if (a.country === b) add(a.startDay, 'Un accord commercial est signé.');
  if (state.transit && state.transit.via === b) add(state.transit.startDay, 'Il nous laisse passer vers Irin.'); for (const p of abroadState().posts) if (p.c === c) { add(p.openDay, 'Notre comptoir ouvre.'); if (p.embassyDay) add(p.embassyDay, 'Il devient une ambassade.'); } const g = guestOf(b); if (g) add(g.since, 'Il ouvre un comptoir chez nous.');
  const h = houseOf(c); if (h && h.status === 'open') add(h.openDay, 'Sa maison de commerce ouvre au port.'); { const H = state.history.filter(r => r.relations && r.relations[b] !== undefined), i = H.findIndex((r, j) => j > 0 && r.relations[b] < 15 && H[j - 1].relations[b] >= 15); if (i > 0) add(H[i].day ?? 0, `Sa confiance passe sous 15 sur 100.`, true); }
  return out.filter(x => x.day <= state.day).sort((x, y) => x.day - y.day);
}
Object.assign(AFFAIRS, {
  postOpen: {
    subject: 'trade', ministry: 'foreign', sort: () => 'pros',
    check() { if (!hqBuilt('foreign') || mandateAsks('abroad') || (state.abroad && state.abroad.posts.some(p => p.status === 'coming'))) return []; const N = abroadState().no, L = ABROAD.places.filter(c => !embAt(baseOf(c)) && !embWhy(c) && !(N[c] > state.day)).map(c => ({ c, v: placeInterest(c).v })).filter(x => x.v >= 3).sort((a, b) => b.v - a.v || relationOf(a.c) - relationOf(b.c))[0]; return L ? [{ key: 'postOpen:' + L.c, prio: 51, v: L.v, d: { c: extName(L.c), r: bP(relationOf(L.c)), w: placeInterest(L.c).why.toLowerCase() } }] : []; },
    title: a => `Quelqu’un à nous à ${a.d.c}`,
    open: ['{w}, et personne n’y parle en notre nom. Un délégué y tiendrait un comptoir.', 'nos affaires avec {c} se règlent par lettres. La confiance est à {r} sur 100. Il nous faut quelqu’un sur place.'],
    cause: a => { const c = a.key.split(':')[1]; return `Un comptoir coûte ${fmt(embCost(c))} à ouvrir et ${bN(crewCost(ABROAD.base))} par mois. Le délégué arrive avec un seul manœuvre ; chaque service de plus demande une équipe, à ${bN(crewCost(ABROAD.crew))} par mois.`; },
    after: () => [['Sans personne', 'un retard se paie plein tarif, et les renouvellements nous surprennent']],
    options(a) { const c = a.key.split(':')[1]; return [{ id: 'open', x: 'p', label: `Ouvrir un comptoir à ${extName(c)}`, when: `Dans ${bP(ABROAD.openDays / 7 + ROUTES[baseOf(c)].weeks)} semaines`, cost: embCost(c), on: true, text: 'Il entretient la relation et vous écrit chaque trimestre. Avec une équipe de commerce, il suit le marché et signe les petits contrats.', run: () => embOpen(c) }, { id: 'no', x: 'p', label: 'Pas cette année', when: 'Tout de suite', on: false, text: 'Nos envoyés suffiront.', run: () => { abroadState().no[c] = state.day + 365; return null; } }]; },
  },
  guestAsk: {
    subject: 'trade', ministry: 'foreign', sort: () => 'diplo',
    check: () => (state.abroad ? state.abroad.asks : []).map(x => ({ key: 'guestAsk:' + x.c, prio: 66, v: bP(1), d: { c: MARKETS[x.c].name } })),
    title: a => `${a.d.c} veut son comptoir chez nous`,
    open: ['vous avez un poste chez eux. {c} demande la même porte ici.', '{c} trouve juste d’avoir chez nous ce que nous avons chez lui.'],
    cause: () => `Il paierait ${fmt(ABROAD.guests.rent)} de loyer par mois, et nos envoyés négocieraient plus vite avec lui. Mais il verrait nos prix et nos stocks : ses offres seraient un peu plus basses.`,
    after: () => [['Un refus', `coûte ${fmt(ABROAD.guests.no)} points de confiance, et notre poste là-bas n’avance plus pendant un an`]],
    options(a) { const c = a.key.split(':')[1]; return [{ id: 'yes', x: 'g', label: 'Accepter', when: 'Tout de suite', on: true, text: `Relation +${ABROAD.guests.yes}.`, run: () => guestAnswer(c, true) }, { id: 'no', x: 'g', label: 'Refuser', when: 'Tout de suite', on: false, text: `Relation −${ABROAD.guests.no}. Il ne redemandera pas avant deux ans.`, run: () => guestAnswer(c, false) }]; },
  },
});
// Partie antérieure (SAVE_VERSION 102)
function migratePostes() { abroadState(); addLog('Relations extérieures : vous pouvez ouvrir un comptoir dans un pays, puis une ambassade. Un délégué y tient la relation, vous écrit chaque trimestre et signe les petits contrats. Miji parle désormais par ses trois principautés.'); }

// ================= Engager des gens qualifiés à l'étranger (25 décembre 2026) =================
// state.staff : { id, c, q, n, pay, years, arrive, end, here, late, next, told } ; ils vivent chez nous parmi les gens sous contrat et prennent les postes vides de leur niveau.
// Leur employeur leur paie le salaire du pays ; ce que le contrat promet en plus, l'État l'envoie chez eux. state.staffAsks : les contre-offres qui attendent une réponse.
const staffWho = (q, n) => `${fmtP(n)} ${STAFF.names[q][n > 1 ? 1 : 0]} (${q})`;
const staffList = () => state.staff || [], staffAsks = () => state.staffAsks || [];
const staffNeed = q => Math.max(0, Math.round(adminVacant(q) + (q === 'Q' ? sitesVacant('Q') : 0)) - staffList().filter(s => !s.here && s.q === q).reduce((t, s) => t + s.n, 0));
const staffRoom = (c, q) => Math.max(0, Math.floor(Math.min(STAFF.cap[q], countryPop(c) / STAFF.per[q]) * clamp(relationOf(c) / 50, 0.4, 1.5)) - staffList().filter(s => s.c === c && s.q === q).reduce((t, s) => t + s.n, 0));
// La paie qu'il leur faut pour partir : celle de chez eux et un peu plus ; une relation froide ou un contrat d'un an se paient
const staffPayMin = (c, q, years) => { const home = (IMMIGRATION.wages[c] || {})[q] || WAGES[q] * 0.9; return clamp(Math.ceil((home * 1.1 / WAGES[q] + Math.max(0, 50 - relationOf(c)) / 200 + (years < 2 ? 0.1 : 0)) * 20 - 1e-9) / 20, 1, STAFF.payMax); };
const staffTrip = (c, n) => n * (STAFF.trip[c] || STAFF.trip.other);
const staffExtra = s => s.n * WAGES[s.q] * Math.max(0, s.pay - (['N', 'T'].includes(s.q) ? Math.max(1, state.channels.visiwani.wage) : 1)); // par mois ; un technicien sous contrat touche déjà le supplément de l'Intérieur
// Le retour de l'envoyé : tout est accepté, et c'est signé ; sinon une contre-offre attend au parapheur
function staffAnswer(c, M) {
  const name = MARKETS[c].name, room = c === 'far' ? 0 : staffRoom(c, M.q), pay = staffPayMin(c, M.q, M.years);
  if (relationOf(c) < STAFF.relMin) return `${name} ne laissera partir personne : la relation est trop froide.`;
  if (room < 1) return `${name} n’a personne de ce niveau à nous envoyer.`;
  const o = { id: state.nextId++, c, q: M.q, n: Math.min(M.n, room), pay: Math.max(M.pay, pay), years: M.years, want: M.n, offer: M.pay, day: state.day, until: state.day + STAFF.answerDays };
  if (o.n >= M.n && o.pay <= M.pay + 1e-9 && !staffSign(o)) return `${name} accepte : ${staffWho(o.q, o.n)} à ${fmt(Math.round(o.pay * 100))} % de notre salaire, pour ${fmt(o.years)} an${o.years > 1 ? 's' : ''}. Ils arrivent dans ${fmt(STAFF.weeks)} semaines.`;
  (state.staffAsks = staffAsks()).push(o); return `${name} propose ${staffWho(o.q, o.n)} à ${fmt(Math.round(o.pay * 100))} % de notre salaire (nous demandions ${staffWho(M.q, M.n)} à ${fmt(Math.round(M.pay * 100))} %).`;
}
function staffSign(o, n = o.n) {
  const v = staffTrip(o.c, n); if (v > spendable()) return NO_MONEY; abroadPay(v);
  const arrive = state.day + STAFF.weeks * 7; (state.staff = staffList()).push({ id: state.nextId++, c: o.c, q: o.q, n, pay: o.pay, years: o.years, arrive, end: arrive + Math.round(o.years * 365.25), here: false, late: 0 });
  state.staffAsks = staffAsks().filter(x => x !== o); addLog(`${staffWho(o.q, n)} engagé${n > 1 ? 's' : ''} ${affDe(MARKETS[o.c].name)}, pour ${fmt(o.years)} an${o.years > 1 ? 's' : ''} : ${fmt(v)} de voyage.`); return null;
}
// ---------- La diplomatie part d'un besoin (26 décembre 2026) : ce qui manque au pays, quels pays l'ont, en combien de temps, et ce qui bloque encore ----------
// Une ligne : { c, get, pay, wait, miss, md } ; md : la mission déjà remplie, ou null quand la réponse est à l'Intérieur
const mWait = (c, more = 0) => { const [a, b] = MISSIONS[c].months, k = guestOf(c) ? ABROAD.guests.talk : 1, f = v => Math.max(1, Math.round(v * k + more)); return f(a) === f(b) ? `${fmt(f(a))} mois` : `${fmt(f(a))} à ${fmt(f(b))} mois`; };
const envoyMiss = () => !hqBuilt('foreign') ? 'le Bureau des relations extérieures' : freeDiplomats() <= 0 ? 'un envoyé libre' : '';
const staffYearsOf = 3;
function staffPlaces(q, n) { // les pays qui ont des gens de ce niveau, le moins cher d'abord
  return Object.keys(MISSIONS).filter(c => c !== 'far').map(c => { const room = staffRoom(c, q), k = Math.min(n, room), pay = staffPayMin(c, q, staffYearsOf), cold = relationOf(c) < STAFF.relMin; return { c, q, room, k, pay, cost: staffTrip(c, Math.max(1, k)) / Math.max(1, k) + staffExtra({ q, n: 1, pay }) * 12 * staffYearsOf, miss: cold ? 'une relation moins froide' : room < 1 ? 'personne de ce niveau à prêter' : '' }; }).sort((a, b) => (a.miss ? 1 : 0) - (b.miss ? 1 : 0) || a.cost - b.cost);
}
function ranchWaits() { const F = state.facilities.filter(f => f.type === 'ranch' && !f.ruin && f.herdOrder && !f.herdOrder.arrived); return { n: F.length, q: F.reduce((t, f) => t + f.herdOrder.qty, 0) }; }
function foreignNeeds() {
  const out = [], vac = vacancies(), handsN = Math.round(vac.total - ['Q', 'T', 'D'].reduce((t, q) => t + adminVacant(q) + sitesVacant(q), 0)), em = envoyMiss();
  { const L = IMMIGRATION.countries.map(o => { const y = Math.round(originModel(o).year), on = countryOpen(o); return { c: o, name: IMMIGRATION.names[o], v: y, get: `${fmtP(y)} arrivants par an`, pay: on ? `effort à ${fmtP(effortOf(o))} %` : 'canal fermé', wait: on ? 'déjà ouvert' : 'quelques mois', miss: on ? '' : immigPolicy() === 'qualifiee' && isLandOrigin(o) && o !== 'irin' ? 'la loi n’admet que des qualifiés' : 'ouvrir le canal', md: null, go: 1 }; }).sort((a, b) => b.v - a.v);
    out.push({ k: 'hands', name: 'Des ouvriers', v: handsN, say: handsN >= 1 ? `${fmtP(handsN)} postes sans qualification sont vides.` : 'Aucun poste sans qualification n’est vide.', head: ['Ce qu’il envoie', 'Où en est son canal'], L }); }
  { const N = ['Q', 'T', 'D'].map(q => [q, staffNeed(q)]).filter(x => x[1] > 0), n = N.reduce((t, x) => t + x[1], 0), q = (N.sort((a, b) => b[1] - a[1])[0] || ['Q', 0]), L = staffPlaces(q[0], Math.max(1, q[1])).map(x => ({ c: x.c, v: x.room, get: x.room >= 1 ? staffWho(q[0], x.room) : 'personne', pay: `${fmt(Math.round(x.pay * 100))} % de notre salaire, ${fmt(Math.round(staffTrip(x.c, 1)))} de voyage`, wait: mWait(x.c, STAFF.weeks / WEEKS_PER_MONTH), miss: x.miss || em, md: x.miss ? null : { kind: 'staff', staffQ: q[0], staffN: Math.max(1, x.k), staffPay: x.pay, staffYears: staffYearsOf } }));
    out.push({ k: 'skilled', name: 'Des gens qualifiés', v: n, say: n >= 1 ? `Il manque ${affList(N.map(([a, b]) => staffWho(a, b)))}.` : 'Aucun poste qualifié n’est vide.', head: ['Au plus', 'Ce qu’il demande'], L }); }
  { const S = productStates().filter(x => x.trade && x.best && x.left > 0.5 && (x.rest - x.exp > Math.max(0.5, x.prod * PRODUCT.rest) || x.spare > x.cap * PRODUCT.spare)).map(x => ({ x, q: Math.max(0, x.rest - x.exp) + x.spare })).sort((a, b) => (b.x.wins ? 1 : 0) - (a.x.wins ? 1 : 0) || b.q * b.x.best.price - a.q * a.x.best.price);
    const L = S.slice(0, 4).flatMap(({ x, q }) => x.B.filter(b => b.max - b.signed >= 1).slice(0, 3).map(b => ({ c: b.c, v: b.max * b.price, get: `${cargo(x.g, Math.round(b.max - b.signed))} par mois`, pay: `${fmt(Math.round(b.price * 10) / 10)} l’unité${b.gain === null ? '' : `, ${b.gain >= 0 ? 'gain' : 'perte'} ${fmt(Math.round(Math.abs(b.gain) * 10) / 10)}`}`, bad: b.gain < 0, wait: MISSIONS[b.c] ? mWait(b.c) : '—', miss: !b.open ? 'une route ouverte' : em, md: b.open && MISSIONS[b.c] ? { kind: 'sell', good: x.g, monthly: Math.max(1, Math.round(Math.min(q, b.max - b.signed))) } : null })));
    out.push({ k: 'clients', name: 'Des clients', v: S.length, say: S.length ? `${S.length > 1 ? `${fmt(S.length)} produits pourraient` : 'Un produit pourrait'} se vendre dehors${S.length > 4 ? ', surtout' : ' :'} ${affList(S.slice(0, 4).map(z => GOODS[z.x.g].name.toLowerCase()))}.` : 'Rien ne reste à vendre aujourd’hui.', head: ['Ce qu’il prendrait', 'Prix'], L }); }
  { const W = ranchWaits(), L = Object.keys(MISSIONS).filter(c => (MARKETS[c].sells || {}).cattle).map(c => { const s = MARKETS[c].sells.cattle, has = ((state.suppliers || {})[c] || {}).cattle; return { c, v: s[1], get: `${fmt(s[1])} têtes par mois`, pay: `${fmt(Math.round(landPrice(c, 'cattle')))} la tête, chez lui`, wait: mWait(c, ROUTES[c].weeks / WEEKS_PER_MONTH), miss: !routeOpen(c) ? 'une route ouverte' : has ? 'rien : il nous en vend déjà' : em, md: routeOpen(c) && !has ? { kind: 'buy', good: 'cattle', monthly: Math.max(1, Math.min(s[1], Math.ceil(W.q / 6) || s[0])) } : null }; }).sort((a, b) => b.v - a.v);
    out.push({ k: 'herds', name: 'Du bétail', v: W.q, say: W.n ? `${fmt(W.n)} ranch${W.n > 1 ? 's attendent' : ' attend'} ${W.n > 1 ? 'leurs' : 'ses'} premières bêtes : ${fmt(W.q)} têtes.` : 'Aucun ranch n’attend ses bêtes.', head: ['Ce qu’il vend', 'Prix'], L }); }
  { const need = quarterLevy().left, T = Object.fromEntries(levyTakers({ kind: 'intl', rate: levyRate(5, 'intl') }).map(x => [x.w.slice(4), x.max])), L = Object.keys(LENDERS).filter(c => MISSIONS[c]).map(c => { const r = loanRoom(c), room = Math.max(0, r ? Math.min(r.borrowerCeiling, r.lenderCeiling) : LENDERS[c].max), odds = Math.min(1, relationOf(c) / 80); return { c, v: room, get: `${fmt(Math.round(room / 500) * 500)} en prêt${T[c] >= 500 ? `, ${fmt(Math.round(T[c] / 500) * 500)} en levée` : ''}`, pay: `${fmt(LENDERS[c].rate * 100)} % environ, ${fmt(LENDERS[c].years[0])} à ${fmt(LENDERS[c].years[1])} ans`, wait: mWait(c), miss: room < 500 ? 'de la place : il nous a déjà trop prêté' : em || (odds < 0.5 ? 'une meilleure relation : il refuse souvent' : ''), md: room >= 500 ? { kind: 'credit', amount: Math.max(500, Math.round(Math.min(room, Math.max(5000, need || room)) / 500) * 500) } : null }; }).sort((a, b) => b.v - a.v);
    out.push({ k: 'money', name: 'De l’argent', v: need >= 1000 ? Math.round(need) : 0, say: need >= 1000 ? `Il manque ${fmt(Math.round(need))} aux chantiers et aux échéances du trimestre.` : 'Rien ne manque au Trésor ce trimestre.', head: ['Ce qu’il prêterait', 'À quel prix'], L }); }
  return out;
}
// Un choix du parapheur tiré d'un besoin : l'envoyé part avec sa mission remplie
function affNeed(n, x, on) {
  if (!x || !x.md) return null; const m = x.md, M = MISSIONS[x.c], mandate = m.kind === 'staff' ? { kind: 'staff', q: m.staffQ, n: m.staffN, pay: m.staffPay, years: m.staffYears } : m.kind === 'sell' ? { kind: 'sell', good: m.good, monthly: m.monthly, price: Math.round(exportPrice(m.good, x.c)) } : m.kind === 'buy' ? { kind: 'buy', good: m.good, monthly: m.monthly, price: missionFactor({ country: x.c, good: m.good, kind: 'buy' }) } : { kind: 'credit', amount: m.amount };
  return { id: `need:${n.k}:${x.c}:${m.good || m.staffQ || ''}`, x: 'envoy', label: `${m.kind === 'staff' ? `Engager ${staffWho(m.staffQ, m.staffN)}` : m.kind === 'sell' ? `Vendre, ${GOODS[m.good].name.toLowerCase()}` : m.kind === 'buy' ? 'Acheter du bétail' : 'Demander un prêt'} : un envoyé vers ${MARKETS[x.c].name}`, when: `Réponse dans ${x.wait}`, cost: Math.round((M.cost[0] + M.cost[1]) / 200) * 100, on, why: hqBuilt('foreign') ? freeDiplomats() > 0 ? '' : 'Aucun envoyé n’est libre.' : 'Il faut d’abord le Bureau des relations extérieures.', text: `${x.get} ; ${x.pay}.`, run: () => launchMission(x.c, mandate) };
}
// Des bras qu'on libère : les sites publics qui perdent de l'argent avec un stock que personne n'achète, ramenés à la moitié (jamais un site sous cible) ; des vivres, seulement avec six mois de stock. On s'arrête quand on a libéré de quoi remplir les postes vides
function idleTrades(need = Infinity) {
  if (fxS('entDoctrine') === 'mixte') return [];
  const T = {}; for (const f of state.facilities) { if (f.firm || f.ruin || !((f.wanted || {}).N >= 2) || !((f.workers || {}).N >= 2) || goalCovers(f)) continue; const r = siteResult(f), e = state.enterprises[entKeyOf(f)], g = siteGood(f); if (!r || r.net >= 0 || !e || !(r.out > 0) || ((e.unsold || {})[g] || 0) < r.out * (FOOD_LIKE.includes(g) ? 6 : 2) || FOOD_LIKE.includes(g) && state.hh && state.hh.coverage < 0.98) continue; const x = T[f.type] = T[f.type] || { t: f.type, F: [], n: 0, save: 0 }; if (x.n >= need) continue; x.F.push(f); x.n += Math.floor(f.workers.N / 2); x.save += r.wages / 2; }
  return Object.values(T).filter(x => x.n >= 3).sort((a, b) => b.n - a.n);
}
// Une amélioration qui fait plus avec les mêmes gens, dans le métier qui manque le plus de bras
function handsTech() {
  const V = {}; for (const f of state.facilities) if (!f.ruin) V[f.type] = (V[f.type] || 0) + ((f.open || {}).N || 0); let best = null;
  for (const k in TECHS) { const T = TECHS[k], o = (T.effect || {}).output || 0; if (!(V[T.type] >= 3) || !(o > 0.02) || !techAvailable(k) || R_().programs.some(p => p.tech === k)) continue; const men = state.facilities.reduce((t, f) => t + (f.type === T.type && !f.ruin ? (f.workers || {}).N || 0 : 0), 0), n = Math.floor(men * o); if (n >= 2 && (!best || n > best.n)) best = { k, n, o, t: T.type }; }
  return best;
}
function staffLeave(s, why) {
  state.staff = staffList().filter(x => x !== s); const g = state.groups.contract, n = Math.min(s.n, Math.floor(g.actives[s.q] || 0)); g.actives[s.q] = Math.max(0, (g.actives[s.q] || 0) - s.n); removePeople(n); updateLabor();
  addLog(`${staffWho(s.q, s.n)} ${affDe(MARKETS[s.c].name)} repart${s.n > 1 ? 'ent' : ''}. ${why}`);
}
function staffWeek() {
  if (staffAsks().length) state.staffAsks = staffAsks().filter(o => o.until > state.day);
  for (const s of staffList().slice()) {
    if (!s.here) { if (state.day < s.arrive) continue; s.here = true; const g = state.groups.contract, c = homeCell(); g.actives[s.q] = (g.actives[s.q] || 0) + s.n; c.pop += s.n; updateLabor(); addLog(`${staffWho(s.q, s.n)} ${affDe(MARKETS[s.c].name)} arrive${s.n > 1 ? 'nt' : ''} et prenn${s.n > 1 ? 'ent' : 'e'} les postes vides de ${s.n > 1 ? 'leur' : 'son'} niveau.`.replace('prenne ', 'prend ')); }
    const v = staffExtra(s) / WEEKS_PER_MONTH; if (v > 0) { if (v + (state.pendingForeign || 0) > spendable()) { if (++s.late >= STAFF.lateWeeks) { staffLeave(s, 'Leur paie n’arrivait plus.'); changeRelation(s.c, -3); continue; } } else { s.late = 0; abroadPay(v); s.paid = (s.paid || 0) + v; } }
    if (state.day < s.end) continue;
    if (s.next && relationOf(s.c) >= STAFF.relMin) { s.end = state.day + Math.round(s.years * 365.25); s.next = s.told = false; addLog(`${staffWho(s.q, s.n)} ${affDe(MARKETS[s.c].name)} : le contrat est renouvelé pour ${fmt(s.years)} an${s.years > 1 ? 's' : ''}.`); }
    else staffLeave(s, 'Leur contrat est fini.');
  }
}
Object.assign(AFFAIRS, {
  staffAsk: {
    subject: 'cabinet', ministry: 'foreign', with: 'finance', sort: () => 'diplo',
    check() { return staffAsks().map(o => ({ key: 'staffAsk:' + o.id, prio: 68, v: o.n, d: { c: MARKETS[o.c].name, w: staffWho(o.q, o.n), p: fmt(Math.round(o.pay * 100)), a: staffWho(o.q, o.want), b: fmt(Math.round(o.offer * 100)), y: `${fmt(o.years)} an${o.years > 1 ? 's' : ''}`, day: shortDate(o.until) } })); },
    title: a => `${a.d.c} fait une contre-offre`,
    open: ['notre envoyé demandait {a} à {b} % de notre salaire. {c} propose {w} à {p} %, pour {y}.', '{c} laisse partir {w}, à {p} % de notre salaire et pour {y}. Nous avions demandé {a} à {b} %.'],
    cause: () => 'Leur employeur paie le salaire ordinaire. Ce que le contrat promet en plus part de notre caisse, chaque mois.',
    after: a => [[`Sans réponse le ${a.d.day}`, 'l’offre tombe']],
    options(a) { const o = staffAsks().find(x => 'staffAsk:' + x.id === a.key); if (!o) return []; const opt = (id, n, on) => ({ id, x: 's', on, label: `Engager ${staffWho(o.q, n)}`, when: `Ils arrivent dans ${fmt(STAFF.weeks)} semaines`, cost: staffTrip(o.c, n), month: staffExtra({ ...o, n }), text: 'Le voyage se paie à la signature.', run: () => staffSign(o, n) });
      return [opt('all', o.n, true), ...(o.n > 1 ? [opt('half', Math.ceil(o.n / 2), false)] : []), { id: 'no', x: 's', label: 'Refuser', when: 'Tout de suite', cost: 0, text: 'Un autre envoyé pourra négocier ailleurs.', run: () => { state.staffAsks = staffAsks().filter(x => x !== o); return null; } }, ...missionElse(o.c, { kind: 'staff', q: o.q, n: o.want, years: o.years })]; },
  },
  staffEnd: {
    subject: 'cabinet', ministry: 'foreign', sort: () => 'pros',
    check() { return staffList().filter(s => s.here && !s.next && !s.told && s.end - state.day < STAFF.warnDays).map(s => ({ key: `staffEnd:${s.id}:${s.end}`, prio: 58, v: s.n, d: { c: MARKETS[s.c].name, w: staffWho(s.q, s.n), day: shortDate(s.end) } })); },
    title: a => `${a.d.w} : le contrat finit`,
    open: ['le {day}, {w} venus de {c} auront fini leur temps.'],
    cause: () => 'S’ils partent, leurs postes restent vides jusqu’à ce que nos écoles les remplacent.',
    after: a => [[`Le ${a.d.day}`, 'ils rentrent chez eux']],
    options(a) { const s = staffList().find(x => x.id === Number(a.key.split(':')[1])); return s ? [{ id: 'again', x: 'n', on: true, label: 'Renouveler', when: `Le ${shortDate(s.end)}`, cost: 0, month: staffExtra(s), text: `Encore ${fmt(s.years)} an${s.years > 1 ? 's' : ''}, à la même paie.`, run: () => { s.next = true; return null; } }, { id: 'stop', x: 'n', label: 'Les laisser partir', when: `Le ${shortDate(s.end)}`, cost: 0, text: 'Nos propres gens prennent la suite.', run: () => { s.told = true; return null; } }] : []; },
  },
});
// ================= Une pièce par mission (27 décembre 2026, demande de l'auteur) : la réponse, sa raison, et un autre pays si celle-ci ne suffit pas =================
// state.missionBack : { id, c, mandate, text, offers (numéros), day, via } ; elle part quand elle est signée ou classée, ou quand ses offres expirent. Ses offres n'ont pas de pièce à elles, sauf si on veut les discuter (o.talk)
const missionBacks = () => state.missionBack || [];
const backOffers = b => b.offers.map(id => state.offers.find(o => o.id === id)).filter(o => o && !o.pending && !o.talk);
const backMain = b => { const M = b.mandate || {}; return backOffers(b).find(o => M.kind === 'sell' ? o.kind === 'buyer' && o.good === M.good : M.kind === 'buy' ? o.kind === 'supplier' && o.good === M.good : M.kind === 'credit' ? o.kind === 'loan' : o.kind === M.kind) || null; };
function missionNote(m, offers, text) {
  const M = m.mandate || { kind: 'explore' }; if (M.kind === 'staff' && staffAsks().some(o => o.c === m.country && o.q === M.q && o.day === state.day)) return; // la contre-offre a déjà sa pièce
  (state.missionBack = missionBacks()).push({ id: m.id, c: m.country, mandate: M, text: text || '', offers: offers.map(o => o.id), day: state.day, via: m.canal ? 'canal' : m.post ? 'post' : m.ag ? 'ag' : '', ag: m.ag || 0 }); for (const o of offers) o.back = m.id;
}
// Pourquoi il a dit non, ou moins que demandé
function missionWhy(b) {
  const c = b.c, M = b.mandate, T = MARKETS[c], rel = Math.round(relationOf(c)), o = backMain(b), cold = `La confiance manque : relation à ${fmt(rel)} sur 100.`;
  if (M.kind === 'sell') return o ? o.counter ? `${T.name} compare avec son autre fournisseur : au-dessus de ce prix ou de ce volume, il s’adresse à lui.` : '' : (T.sells || {})[M.good] ? `${T.name} en fait chez lui, et en vend.` : `${T.name} n’en manque pas aujourd’hui.`;
  if (M.kind === 'buy') return o ? o.counter ? 'C’est ce que ce bien lui coûte à produire, ou tout ce qu’il peut en céder.' : '' : (T.buys || {})[M.good] ? `${T.name} en achète lui-même dehors.` : `${T.name} n’en fait pas assez pour en vendre.`;
  if (M.kind === 'credit') { if (o) return ''; const L = LENDERS[c], R = L && loanRoom(c); return !L ? 'Il n’a pas d’épargne à placer dehors.' : R && R.lenderCeiling < (L.minAmount || 1) ? R.outstanding > 0 ? `Il nous a déjà prêté ${fmt(Math.round(R.outstanding))} : il n’ira pas plus loin avant d’être remboursé.` : 'Il n’a plus rien à placer dehors cette année.' : cold; }
  if (M.kind === 'agreement' || M.kind === 'transit') return o ? '' : M.kind === 'transit' ? '' : cold;
  return '';
}
// Un autre pays à qui demander la même chose : les deux meilleurs, avec la mission toute prête
function missionElse(c, M) {
  const free = x => x !== c && MISSIONS[x] && routeOpen(x) && !state.missions.some(m => m.country === x && (m.mandate || {}).kind === M.kind && (m.mandate || {}).good === M.good), all = Object.keys(MISSIONS).filter(free), out = [];
  const put = (x, v, mandate, text) => out.push({ c: x, v, mandate, text });
  if (M.kind === 'sell') for (const x of all) { if (!(MARKETS[x].buys || {})[M.good] || agreementLine(x, M.good, 'buy')) continue; const p = exportPrice(M.good, x), L = partnerLimits({ kind: 'buyer', country: x, good: M.good }), q = Math.max(1, Math.min(M.monthly, Math.floor(L.maxVol))); put(x, Math.min(L.maxPrice, p) * q, { kind: 'sell', good: M.good, monthly: q, price: Math.round(p) }, `Il paie d’ordinaire ${fmt(Math.round(p))} l’unité, et en prendrait ${affQ(M.good, q)} par mois.`); }
  else if (M.kind === 'buy') for (const x of all) { if (!(MARKETS[x].sells || {})[M.good]) continue; const f = missionFactor({ country: x, good: M.good, kind: 'buy' }), L = partnerLimits({ kind: 'supplier', country: x, good: M.good }), q = Math.max(1, Math.min(M.monthly || Infinity, Math.floor(L.maxVol))), land = GOODS[M.good].importPrice * f + ROUTES[x].freightPerTon * GOODS[M.good].tons; put(x, -land, { kind: 'buy', good: M.good, monthly: q, price: f }, `Rendu ici, environ ${fmt(Math.round(land))} l’unité avant douane, jusqu’à ${affQ(M.good, q)} par mois.`); }
  else if (M.kind === 'credit') for (const x of all) { const L = LENDERS[x]; if (!L || relationOf(x) < 20) continue; const R = loanRoom(x), top = Math.floor(R ? Math.min(R.ceiling, M.amount || Infinity) : Math.min(L.max, M.amount || Infinity)); if (top < (L.minAmount || 1)) continue; put(x, relationOf(x) - L.rate * 400, { kind: 'credit', amount: M.amount || top }, `Il prêterait jusqu’à ${fmt(Math.round(R ? Math.min(R.ceiling, L.max) : L.max))}, autour de ${fmt(Math.round(L.rate * 1000) / 10)} % ; relation à ${fmt(Math.round(relationOf(x)))} sur 100.`); }
  else if (M.kind === 'agreement') for (const x of all) { if (x === 'far' || activeAgreements().some(a => a.country === x)) continue; put(x, relationOf(x), { kind: 'agreement' }, `Relation à ${fmt(Math.round(relationOf(x)))} sur 100.`); }
  else if (M.kind === 'transit') for (const x of TRANSIT.via) { if (x !== c && MISSIONS[x]) put(x, relationOf(x), { kind: 'transit' }, `Relation à ${fmt(Math.round(relationOf(x)))} sur 100.`); }
  else if (M.kind === 'staff') for (const p of staffPlaces(M.q, M.n)) { if (p.c === c || p.miss) continue; put(p.c, -p.cost, { kind: 'staff', q: M.q, n: Math.max(1, p.k), pay: p.pay, years: M.years }, `Il en laisserait partir ${fmtP(p.k)}, à ${fmt(Math.round(p.pay * 100))} % de notre salaire.`); }
  const why = !hqBuilt('foreign') ? 'Il faut d’abord le Bureau des relations extérieures.' : freeDiplomats() > 0 ? '' : 'Aucun envoyé n’est libre.';
  return out.sort((a, b) => b.v - a.v).slice(0, 2).map(x => ({ id: 'else:' + x.c, x: 'envoy', label: `Demander ${x.c === 'far' ? 'au marché lointain' : `à ${MARKETS[x.c].name}`}`, when: `Réponse dans ${mWait(x.c)}`, cost: Math.round((MISSIONS[x.c].cost[0] + MISSIONS[x.c].cost[1]) / 200) * 100, on: false, why, text: x.text, run: () => launchMission(x.c, x.mandate) }));
}
const offerSign = o => o.kind === 'buyer' ? `Vendre ${cargo(o.good, Math.round(o.monthly))} par mois, à ${fmt(Math.round(o.price * 10) / 10)}` : o.kind === 'supplier' ? `Acheter ${cargo(o.good, Math.round(o.monthly || 1))} par mois, à ${fmt(Math.round(o.factor * GOODS[o.good].importPrice * 10) / 10)}` : o.kind === 'loan' ? `Signer le prêt : ${fmt(o.amount)}` : o.kind === 'transit' ? `Signer le transit : ${fmt(Math.round(o.fee * 1000) / 10)} %` : 'Signer l’accord';
const offerLine = o => o.kind === 'loan' ? `${fmt(Math.round(o.rate * 1000) / 10)} % l’an sur ${fmt(o.years)} ans, ${fmt(Math.round(o.monthly))} par mois. Garantie : ${guaranteeText(o.guarantee)}.` : o.kind === 'agreement' ? `Pour ${fmt(o.years)} ans : ${agreementText(o)}.` : o.kind === 'transit' ? `Sur la valeur de ce qui passe, pour ${fmt(o.years)} ans.` : `Pour ${fmt(o.months)} mois${o.condition ? `, avec une clause : ${o.condition}` : ''}. ${o.kind === 'buyer' ? (n => n.cover >= 1 ? 'Nous en produisons assez.' : n.prod < 0.5 ? 'Nous n’en produisons presque pas aujourd’hui.' : `Nous n’en sortons que ${affQ(o.good, n.prod)} par mois.`)(contractNeeds(o.good, o.monthly)) : `Sur notre marché : ${fmt(Math.round(marketPrice(o.good) * 10) / 10)}.`}`;
Object.assign(AFFAIRS, {
  missionBack: {
    subject: 'trade', ministry: 'foreign', with: 'commerce', sort: () => 'diplo', band: 'Retour de mission',
    check() { const L = state.missionBack = missionBacks().filter(b => state.day - b.day < DIPLOMACY.offerValidWeeks * 7 && (!b.offers.length ? state.day - b.day < 90 : backOffers(b).length)); return L.map(b => ({ key: 'missionBack:' + b.id, prio: 66, v: b.offers.length, d: { c: MARKETS[b.c].name, m: mandateText(b.mandate), w: b.via === 'canal' ? 'la maison de commerce' : b.via === 'post' ? 'notre poste' : b.via === 'ag' ? `l’envoyé du programme « ${(agencyById(b.ag) || { name: 'Programme' }).name} »` : 'notre envoyé' } })); },
    of: a => missionBacks().find(b => 'missionBack:' + b.id === a.key),
    title(a) {
      const b = this.of(a), n = a.d.c; if (!b) return n; const M = b.mandate, o = backMain(b), g = M.good ? ' : ' + GOODS[M.good].name.toLowerCase() : '';
      if (M.kind === 'explore') return b.offers.length ? `${n} propose ${b.offers.length > 1 ? `${fmt(b.offers.length)} affaires` : 'une affaire'}` : `${n} n’a rien à proposer`; if (M.kind === 'study') return `${n} : l’étude de marché`; if (M.kind === 'coop' || M.kind === 'staff') return `${n} répond`;
      if (M.kind === 'credit') return o ? `${n} propose un prêt` : `${n} refuse de prêter`; if (M.kind === 'agreement') return o ? `${n} propose un accord` : `${n} refuse l’accord`; if (M.kind === 'transit') return o ? `${n} ouvre ses routes` : `${n} refuse le passage`;
      return !o ? `${n} refuse${g}` : o.counter ? `${n} fait une contre-offre${g}` : `${n} accepte${g}`;
    },
    openOf(a) { const b = this.of(a), M = b ? b.mandate : {}; return M.kind === 'explore' || M.kind === 'study' ? '{w} rapporte ce que {c} avait à dire.' : '{w} portait notre demande à {c} : {m}. Voici sa réponse.'; }, open: ['{w} revient de {c}.'],
    cause(a) { const b = this.of(a); if (!b) return ''; const L = backOffers(b), main = backMain(b), more = L.filter(o => o !== main); return [b.text ? b.text.charAt(0).toUpperCase() + b.text.slice(1) : L.length ? '' : 'Rien à signer cette fois.', missionWhy(b), b.mandate.kind !== 'explore' && more.length ? `Sur place, une autre affaire s’est présentée : ${offerText(more[0])}.` : ''].filter(Boolean).join(' '); },
    after(a) { const b = this.of(a), L = b ? backOffers(b) : []; return L.length ? [['Sans réponse', `l’offre tombe le ${shortDate(Math.min(...L.map(o => o.expiresDay)))}`], ['Si vous classez', 'elle reste jusque-là aux Relations extérieures, page Offres']] : [['Aujourd’hui', 'rien ne change : l’envoyé est de nouveau libre']]; },
    options(a) {
      const b = this.of(a); if (!b) return []; const L = backOffers(b), main = backMain(b), done = main && !main.counter;
      return [...L.flatMap(o => [{ id: 'sign:' + o.id, x: 'o' + o.id, label: offerSign(o), when: 'Tout de suite', on: o === main && !o.counter && !!o.good, text: offerLine(o), run: () => acceptOffer(o.id) }, { id: 'talk:' + o.id, x: 'o' + o.id, label: o.good ? `Discuter, ${GOODS[o.good].name.toLowerCase()}` : 'Discuter les termes', when: 'Une pièce s’ouvre', on: false, text: `${o.kind === 'loan' ? 'Montant, taux, durée' : o.good ? 'Prix, volume, durée' : 'Durée'} : vous envoyez vos conditions, il répond.`, run: () => { o.talk = true; return null; } }]), ...(done || b.via === 'ag' ? [] : missionElse(b.c, b.mandate))];
    },
    none: a => { const K = AFFAIRS.missionBack, b = K.of(a); return b && !backOffers(b).length && !missionElse(b.c, b.mandate).length ? 'Rien à signer. L’envoyé est de nouveau libre.' : ''; },
    closed(a, what) { if (what !== 'later') state.missionBack = missionBacks().filter(b => 'missionBack:' + b.id !== a.key); },
  },
});
