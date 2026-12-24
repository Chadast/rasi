'use strict';
// Rasi – diplomatie : missions commerciales, contrats entre États, négociation, prêts et pays voisins (demande extérieure, transit).


// ================= Missions commerciales (jalon 9) =================
const freeDiplomats = () => state.diplomats - envoyMissions().length; // une question portée par une maison ne prend pas d'envoyé
const between = (r, [a, b]) => a + (b - a) * r();
// Une mission part : un envoyé et deux assistants, pour une durée et un coût tirés dans la fourchette de la destination
// mandate : { kind: 'explore' | 'sell' | 'buy', good, monthly, price } — ce que l'envoyé doit obtenir
function launchMission(country, mandate = { kind: 'explore' }) {
  const byGovernor = !hqBuilt('foreign'), who = ministryShown('foreign') ? 'Les Relations extérieures, sans leur bâtiment, n’envoient' : 'Le Gouverneur n’envoie';
  if (byGovernor && mandate.kind !== 'explore') return `${who} que des missions de prospection libre : bâtir le ${PROJECTS.hqForeign.name.toLowerCase()} pour les autres mandats.`;
  if (byGovernor && envoyMissions().length) return `${who} qu’une mission à la fois : attendre son retour.`;
  if (!byGovernor && freeDiplomats() <= 0) return 'Aucun envoyé libre : recrutez-en un (salaire D permanent) ou attendez un retour.';
  const r = makeRng(state.seed * 7919 + state.nextId);
  const M = MISSIONS[country];
  const months = Math.round(between(r, M.months));
  const cost = Math.round(between(r, M.cost) / 100) * 100;
  const weeks = Math.max(1, Math.round(months * WEEKS_PER_MONTH * (guestOf(country) ? ABROAD.guests.talk : 1))); // il a un comptoir chez nous : on se parle plus vite
  // L'envoyé est déjà payé par le corps diplomatique : la mission coûte en plus les assistants, le voyage et la représentation
  // (le Gouverneur n'a pas de corps diplomatique : il paie tout)
  const extra = byGovernor ? cost : Math.max(0, cost - months * WAGES.D);
  if (extra > spendable()) return NO_MONEY;
  state.missions.push({ id: state.nextId++, country, startDay: state.day, endDay: state.day + weeks * 7, cost, weekly: extra / weeks, spent: 0, mandate, byGovernor });
  addLog(`Mission commerciale vers ${MARKETS[country].name} (${mandateText(mandate)}) : ${fmt(months)} mois, environ ${fmt(cost)}.`);
  return null;
}
// Chaque semaine : la mission coûte ; à son retour, elle rapporte une à trois offres, véridiques mais choisies
// Patch 2, lot 8 : trois mois avant la fin d'un contrat de vente, d'un fournisseur ou d'un accord, le partenaire envoie une
// délégation (sans frais) : une offre de renouvellement, recalculée (relation, demande du pays, limites de négociation) et
// selon la régularité des livraisons. Elle vaut jusqu'au terme ; sans réponse, l'engagement prend fin sans perte de relation.
const contractMonths = c => clamp(Math.round((c.endDay - contractStart(c)) / 30.44 / 6) * 6 || 12, ...NEGOTIATION.months);
const renewalDue = endDay => endDay > state.day && endDay - state.day <= RENEWAL.monthsBefore * 30.44;
// Régularité d'un fournisseur : part des dernières cargaisons déchargées dans le délai toléré (null sans historique)
const supplierRegularity = s => (s.delayHist || []).length ? s.delayHist.filter(d => d <= RENEWAL.supplierDelayOkDays).length / s.delayHist.length : null;
function renewalDelegations() {
  const R = RENEWAL;
  const send = (o, what) => {
    state.offers.push(o);
    if (typeof renewalAlarm === 'function') renewalAlarm(o); // lot R14a : le renouvellement d'un contrat international est un point d'arrêt
    state.reports = [{ day: state.day, country: o.country, text: `délégation venue à Rasi, sans frais : ${what}` }, ...(state.reports || [])].slice(0, 12);
    addLog(`Délégation de ${MARKETS[o.country].name} (sans frais pour Rasi) : ${what}. L’offre attend aux ${ministryShown('foreign') ? 'Relations extérieures' : 'mains du Gouverneur'} jusqu’au terme (${shortDate(o.expiresDay)}).`);
  };
  for (const c of state.contracts) {
    if (c.renewalOffered || !renewalDue(c.endDay)) continue;
    c.renewalOffered = true;
    const reg = c.dueMonths ? (c.okMonths || 0) / c.dueMonths : 1;
    let monthly = c.monthly, price = c.price ?? exportPrice(c.good, c.partner);
    if (reg >= R.goodShare) monthly = c.monthly * (1 + R.moreVolume);
    else if (reg < R.badShare) { monthly = c.monthly * (1 - R.lessVolume); price *= 1 - R.lowerPrice; }
    const o = clampToLimits({ id: state.nextId++, country: c.partner, kind: 'buyer', good: c.good, monthly: Math.max(1, Math.round(monthly)), price, months: contractMonths(c), notice: 0,
      condition: c.exclusive ? 'exclusivité' : null, day: state.day, expiresDay: c.endDay, renewal: true, renewOf: c.id, renewStart: c.endDay, regularity: reg });
    send(o, `renouvellement du contrat de ${GOODS[c.good].name.toLowerCase()} : ${cargo(c.good, o.monthly)} par mois (aujourd’hui ${cargo(c.good, c.monthly)}) à ${fmt(o.price)}, ${fmt(o.months)} mois ; ${fmt(reg * 100)} % des mois bien livrés`);
  }
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    const s = state.suppliers[country][g];
    if (s.renewalOffered || !renewalDue(s.endDay)) continue;
    s.renewalOffered = true;
    const sreg = supplierRegularity(s) ?? 1;
    let monthly = s.monthly || 1;
    if (sreg >= R.goodShare) monthly *= 1 + R.moreVolume;
    else if (sreg < R.badShare) monthly *= 1 - R.lessVolume;
    const o = clampToLimits({ id: state.nextId++, country, kind: 'supplier', good: g, factor: s.factor, monthly: Math.max(1, Math.round(monthly)), months: 24, condition: s.exclusive ? 'exclusivité' : null,
      day: state.day, expiresDay: s.endDay, renewal: true, renewStart: s.endDay, regularity: sreg });
    send(o, `renouvellement de la fourniture de ${GOODS[g].name.toLowerCase()} : ${cargo(g, o.monthly)} par mois (aujourd’hui ${cargo(g, s.monthly || 0)}) à ${fmt(o.factor * 100)} % du prix mondial (aujourd’hui ${fmt(s.factor * 100)} %), ${fmt(o.months)} mois ; ${fmt(sreg * 100)} % des livraisons à l’heure`);
  }
  for (const a of state.agreements || []) {
    if (a.renewalOffered || a.ended || !renewalDue(a.endDay)) continue;
    a.renewalOffered = true;
    const lines = a.lines.map(l => l.side === 'buy'
      ? { ...l, price: Math.min(l.price, partnerLimits({ kind: 'buyer', country: a.country, good: l.good }).maxPrice) }
      : { ...l, factor: Math.max(l.factor, partnerLimits({ kind: 'supplier', country: a.country, good: l.good }).minFactor) });
    const years = a.years || AGREEMENTS.years;
    const o = { id: state.nextId++, country: a.country, kind: 'agreement', lines, years, months: years * 12, customsCut: a.customsCut || 0, estLoss: 0, condition: null,
      day: state.day, expiresDay: a.endDay, renewal: true, renewOf: a.id, renewStart: a.endDay };
    send(o, `renouvellement de l’accord commercial pour ${fmt(years)} ans (${agreementText(o)})`);
  }
}
function progressMissions() {
  renewalDelegations();
  for (const m of state.missions) {
    state.pendingForeign += m.weekly;
    extOut('foreign', m.weekly);
    m.spent += m.weekly;
    if (state.day < m.endDay) continue;
    m.done = true;
    const offers = m.mandate && m.mandate.kind !== 'explore' ? negotiate(m.country, m.mandate) : makeOffers(m.country);
    archive('missions', m, `${fmt(offers.length)} offre${offers.length > 1 ? 's' : ''} rapportée${offers.length > 1 ? 's' : ''}`);
    if (m.canal) canalBack(m);
    if (m.post) { addLog(`Réponse de ${MARKETS[m.country].name}, portée par notre poste : ${fmt(offers.length)} offre${offers.length > 1 ? 's' : ''}.`); continue; }
    addLog(`${m.canal ? 'Canal discret, réponse' : 'Retour de la mission'} ${m.canal ? affDe(MARKETS[m.country].name) : 'de ' + MARKETS[m.country].name} : ${fmt(offers.length)} offre${offers.length > 1 ? 's' : ''} (${ministryActive('foreign') ? 'Relations extérieures' : 'Gouverneur'}).`);
  }
  state.missions = state.missions.filter(m => !m.done);
  // Offres non retenues : elles expirent
  for (const o of state.offers.filter(o => o.expiresDay <= state.day && !o.pending)) archive('offers', o, 'expirée');
  state.offers = state.offers.filter(o => o.expiresDay > state.day || o.pending);
}
function makeOffers(country) {
  const r = makeRng(state.seed * 104729 + state.nextId);
  const T = MARKETS[country];
  const lines = [...Object.keys(T.buys).map(g => ['buyer', g]), ...Object.keys(T.sells).map(g => ['supplier', g])];
  // Mélange déterministe, puis une à trois lignes selon la relation
  for (let i = lines.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lines[i], lines[j]] = [lines[j], lines[i]]; }
  const rel = state.relations[country] ?? DIPLOMACY.relationStart;
  const n = Math.min(lines.length, 1 + (r() < rel / 100 ? 1 : 0) + (r() < rel / 200 ? 1 : 0));
  const made = [];
  for (const [kind, g] of lines.slice(0, n)) {
    const cond = r() < DIPLOMACY.exclusiveChance ? 'exclusivité' : r() < DIPLOMACY.preferenceChance ? 'préférence' : null;
    const months = Math.round(between(r, DIPLOMACY.offerMonths) / 6) * 6;
    const o = { id: state.nextId++, country, kind, good: g, months, condition: cond, day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7 };
    if (kind === 'buyer') {
      const [vMin, vMax, pMin, pMax] = T.buys[g];
      o.monthly = Math.max(1, Math.round(between(r, [vMin, Math.min(vMax, vMin * 10)]))); // une offre reste à la mesure de Rasi (le débouché est un plafond)
      o.price = exportPrice(g, country) * between(r, [pMin, pMax]) * (cond === 'préférence' ? DIPLOMACY.preferenceBonus : 1);
    } else {
      const [vMin, vMax, pMin, pMax] = T.sells[g];
      o.monthly = Math.max(1, Math.round(between(r, [vMin, Math.min(vMax, vMin * 10)])));
      o.factor = between(r, [pMin, pMax]) / (cond === 'préférence' ? DIPLOMACY.preferenceBonus : 1);
    }
    clampToLimits(o);
    state.offers.push(o);
    made.push(o);
  }
  return made;
}
const mandateText = m => m && m.kind === 'coop' ? 'des professeurs pour nos écoles' : m && m.kind === 'study' ? 'étude de marché' : m && m.kind === 'transit' ? 'accord de transit vers Irin' : m && m.kind === 'agreement' ? 'négocier un accord commercial' : m && m.kind === 'credit' ? `obtenir un crédit de ${fmt(m.amount)}` : !m || m.kind === 'explore' ? 'prospection libre'
  : m.kind === 'sell' ? `vendre ${cargo(m.good, m.monthly)} par mois à ${fmt(m.price)} l’unité`
  : `acheter ${m.monthly ? `${cargo(m.good, m.monthly)} par mois de ` : ''}${GOODS[m.good].name.toLowerCase()} à ${fmt(m.price * 100)} % du prix mondial`;
// Mission avec mandat : le pays répond à notre proposition. Il accepte, fait une contre-offre (volume, prix),
// ou refuse en disant pourquoi ; l'envoyé peut aussi rapporter une autre offre trouvée sur place.
function negotiate(country, M) {
  const r = makeRng(state.seed * 15485863 + state.nextId);
  const T = MARKETS[country], name = T.name;
  const months = Math.round(between(r, DIPLOMACY.offerMonths) / 6) * 6;
  const base = { id: 0, country, months, condition: null, day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7 };
  const made = [];
  let report;
  if (M.kind === 'study') {
    const f = marketStudy(country);
    report = `dossier de marché : ${fmt(f.buys.length)} bien${f.buys.length > 1 ? 's' : ''} achetés, part de Rasi ${fmt(f.share * 100)} % (base ${fmt(f.base * 100)} %). À consulter aux Relations extérieures.`;
  } else if (M.kind === 'coop') report = coopAnswer(country, M.pay);
  else if (M.kind === 'transit') {
    if (!TRANSIT.via.includes(country)) report = `${name} n’est pas un pays de passage vers Irin.`;
    else {
      const L = partnerLimits({ kind: 'transit', country });
      const years = Math.round(between(r, TRANSIT.years));
      const o = { ...base, id: state.nextId++, kind: 'transit', fee: Math.min(TRANSIT.feeRange[1], L.minFee + 0.02), years, months: years * 12, cap: null };
      state.offers.push(o); made.push(o);
      report = `${name} propose un accord de transit vers Irin : droit de ${fmt(o.fee * 100)} % de la valeur, ${fmt(years)} ans (route : ${fmt(ROUTES[country].weeks + TRANSIT.colWeeks)} semaines${country === 'aarin' ? ', plus courte mais fermée par la guerre certains mois' : ', plus longue mais stable'}).`;
    }
  } else if (M.kind === 'agreement') {
    const o = agreementOffer(country, r);
    if (o) made.push(o);
    report = o ? `${name} propose un accord commercial sur ${o.lines.map(l => GOODS[l.good].name.toLowerCase()).join(', ')}${o.customsCut ? ', avec baisse réciproque des droits de douane' : ''}.` : `${name} ne veut pas d’accord pour l’instant.`;
  } else if (M.kind === 'credit') {
    const offers = loanOffers(country, M.amount, r);
    made.push(...offers);
    report = offers.length ? `${name} propose ${fmt(offers.length)} prêt${offers.length > 1 ? 's' : ''} : ${offers.map(o => `${fmt(o.amount)} sur ${fmt(o.years)} ans`).join(', ')}.` : `${name} ne prêtera pas pour l’instant${LENDERS[country] ? '' : ' : ce pays ne prête pas'}.`;
  } else if (M.kind === 'sell') {
    const line = T.buys[M.good];
    if (!line) report = `${name} n’achète pas ${ofGood(M.good)} : aucune offre sur ce bien.`;
    else {
      const L = partnerLimits({ kind: 'buyer', country, good: M.good });
      const top = L.maxPrice; // le prix le plus haut que ce pays paierait (relation comprise)
      const vol = Math.max(1, Math.min(M.monthly, Math.floor(L.maxVol)));
      const price = Math.min(M.price, top);
      const o = { ...base, id: state.nextId++, kind: 'buyer', good: M.good, monthly: vol, price, counter: price < M.price - 0.5 || vol < M.monthly };
      state.offers.push(o); made.push(o);
      report = o.counter
        ? `${name} fait une contre-offre : ${cargo(M.good, vol)} par mois à ${fmt(price)} (demandé : ${cargo(M.good, M.monthly)} à ${fmt(M.price)}).`
        : `${name} accepte : ${cargo(M.good, vol)} par mois à ${fmt(price)}.`;
    }
  } else {
    const line = T.sells[M.good];
    if (!line) report = `${name} ne vend pas ${ofGood(M.good)}.`;
    else {
      const L = partnerLimits({ kind: 'supplier', country, good: M.good }); // le prix le plus bas et le volume le plus haut qu'il accepterait (relation comprise)
      const factor = Math.max(M.price, L.minFactor);
      const vol = Math.max(1, Math.min(M.monthly || L.maxVol, Math.floor(L.maxVol)));
      const o = { ...base, id: state.nextId++, kind: 'supplier', good: M.good, factor, monthly: vol, counter: factor > M.price + 0.005 || vol < (M.monthly || vol) };
      state.offers.push(o); made.push(o);
      report = o.counter
        ? `${name} fait une contre-offre : ${cargo(M.good, vol)} par mois à ${fmt(factor * 100)} % du prix mondial (demandé : ${M.monthly ? `${cargo(M.good, M.monthly)} à ` : ''}${fmt(M.price * 100)} %).`
        : `${name} accepte de vendre ${cargo(M.good, vol)} par mois à ${fmt(factor * 100)} % du prix mondial.`;
    }
  }
  // Sur place, l'envoyé repère parfois une autre affaire (plus souvent si la relation est bonne)
  const rel = state.relations[country] ?? DIPLOMACY.relationStart;
  if (r() < rel / 100) {
    const extra = makeOffers(country);
    const keep = extra.find(o => o.good !== M.good);
    state.offers = state.offers.filter(o => !extra.includes(o) || o === keep);
    if (keep) made.push(keep);
  }
  state.reports = [{ day: state.day, country, text: report }, ...(state.reports || [])].slice(0, 12);
  addLog(`${name} répond : ${report}`);
  return made;
}

// Une offre d'accord commercial : deux à quatre produits de la table du pays, 5 ans, plafonds ou non, clause douanière facultative
function agreementOffer(country, r) {
  const T = MARKETS[country];
  const rel = state.relations[country] ?? DIPLOMACY.relationStart;
  if (r() > 0.3 + rel / 100) return null;
  const pool = [...Object.keys(T.buys).map(g => ['buy', g]), ...Object.keys(T.sells).map(g => ['sell', g])];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const n = Math.min(pool.length, Math.round(between(r, AGREEMENTS.lines)));
  const lines = pool.slice(0, n).map(([side, g]) => side === 'buy'
    ? { side, good: g, monthly: r() < AGREEMENTS.capChance ? Math.round(between(r, T.buys[g].slice(0, 2))) : null, price: exportPrice(g, country) * between(r, T.buys[g].slice(2)) }
    : { side, good: g, monthly: r() < AGREEMENTS.capChance ? Math.round(between(r, T.sells[g].slice(0, 2))) : null, factor: between(r, T.sells[g].slice(2)) });
  const customsCut = r() < AGREEMENTS.cutChance ? AGREEMENTS.cut : 0;
  // Effet estimé sur la douane : ce qui s'importe aujourd'hui de ces produits, à la douane réduite
  const hist = state.goodsHist || [];
  const imp = g => hist.length ? hist.reduce((t, w) => t + ((w[g] || {}).importState || 0) + ((w[g] || {}).importPrivate || 0), 0) / hist.length * WEEKS_PER_MONTH : 0;
  const estLoss = customsCut ? lines.filter(l => l.side === 'sell').reduce((t, l) => t + imp(l.good) * GOODS[l.good].importPrice * customsGood(l.good) * customsCut, 0) : 0;
  const o = { id: state.nextId++, country, kind: 'agreement', lines, years: AGREEMENTS.years, months: AGREEMENTS.years * 12, customsCut, estLoss, condition: null,
    day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7 };
  state.offers.push(o);
  return o;
}
const agreementText = o => o.lines.map(l => l.side === 'buy'
  ? `${MARKETS[o.country].name} achète ${GOODS[l.good].name.toLowerCase()} à ${fmt(l.price)}${l.monthly ? ` (au plus ${cargo(l.good, l.monthly)} / mois)` : ' (sans plafond)'}`
  : `vend ${GOODS[l.good].name.toLowerCase()} à ${fmt(l.factor * 100)} % du prix mondial${l.monthly ? ` (au plus ${cargo(l.good, l.monthly)} / mois)` : ''}`).join(' ; ')
  + (o.customsCut ? ` ; droits de douane réduits de ${fmt(o.customsCut * 100)} % sur ces produits (≈ −${fmt(o.estLoss)} par mois de douane)` : '');
// Ce qu'un prêteur peut prêter à Rasi (lot R4) : capacité du prêteur = une petite part de son PIB, moins ce qu'il a déjà prêté et qui reste dû ;
// taille de Rasi = une part de son PIB annuel (au moins le montant minimal) ; plafond nominal. Le marché lointain n'a que son plafond fixe.
function loanRoom(country) {
  const L = LENDERS[country];
  if (!L || L.creditCapacityShare === undefined || !FOREIGN_PROFILE[country]) return null;
  const lenderGdp = foreignMetrics(country).gdp, capacity = lenderGdp * L.creditCapacityShare;
  const outstanding = (state.loans || []).filter(x => x.lender === country).reduce((t, x) => t + Math.max(0, x.principal ?? x.amount ?? 0), 0);
  const lenderCeiling = Math.max(0, capacity - outstanding);
  const rasiGdp = Math.max(0, gdpYear());
  const borrowerCeiling = Math.max(L.minAmount || 0, rasiGdp * (L.borrowerShareCap || 0.15));
  return { lenderGdp, capacity, outstanding, lenderCeiling, rasiGdp, borrowerCeiling, ceiling: Math.min(lenderCeiling, borrowerCeiling, L.max) };
}
// Offres de prêt d'un pays : 0 à 2, selon la relation ; mensualité fixe ; garantie sur la douane ou sur un contrat d'exportation
function loanOffers(country, asked, r) {
  const L = LENDERS[country];
  if (!L) return [];
  const rel = state.relations[country] ?? DIPLOMACY.relationStart;
  const n = (r() < rel / 80 ? 1 : 0) + (r() < rel / 160 ? 1 : 0);
  const out = [];
  // Lot R4 : le plafond tient à la capacité du prêteur (une part de son PIB, moins ce qu'il a déjà prêté) et à la taille de Rasi ;
  // deux offres se partagent l'enveloppe (les accepter toutes ne dépasse pas la capacité du prêteur)
  const room = loanRoom(country);
  // Si l'enveloppe ne tient pas deux prêts d'au moins le montant minimal, il n'y en a qu'un (au lieu d'aucun)
  const count = room ? Math.min(n, Math.max(1, Math.floor(Math.min(room.borrowerCeiling, room.lenderCeiling) / (L.minAmount || 1)))) : n;
  const available = room ? Math.floor(Math.min(room.borrowerCeiling / Math.max(1, count), room.lenderCeiling / Math.max(1, count), L.max)) : 0;
  if (room && available < (L.minAmount || 1)) return out;
  for (let i = 0; i < count; i++) {
    const amount = room
      ? Math.round(Math.min(asked > 0 ? Math.max(asked, L.minAmount || 0) : available, available) * between(r, [0.9, 1]) / 1000) * 1000
      : Math.round(Math.min(asked || L.max, L.max * between(r, [0.5, 1])) / 500) * 500;
    const years = Math.round(between(r, L.years));
    const rate = L.rate * between(r, [0.9, 1.2]) * (1.3 - rel / 200);
    const months = years * 12, i_ = rate / 12;
    const monthly = amount * i_ / (1 - Math.pow(1 + i_, -months));
    // Garantie : la douane, ou un contrat d'exportation à prix réduit sur un bien que ce pays achète
    const buys = Object.keys(MARKETS[country].buys);
    const g = buys[Math.floor(r() * buys.length)];
    const guarantee = r() < 0.5 || !g
      ? { kind: 'customs', share: between(r, LOANS.customsShare) }
      : { kind: 'export', good: g, monthly: Math.max(1, Math.round(MARKETS[country].buys[g][0])), price: exportPrice(g, country) * LOANS.exportDiscount };
    const o = { id: state.nextId++, country, kind: 'loan', amount, years, rate, monthly, guarantee, day: state.day, expiresDay: state.day + DIPLOMACY.offerValidWeeks * 7, months: years * 12, condition: null };
    state.offers.push(o);
    out.push(o);
  }
  return out;
}
const guaranteeText = g => g.kind === 'customs' ? `${fmt(g.share * 100)} % des droits de douane affectés au prêteur en cas de retard`
  : g.kind === 'inKind' ? `remboursé en nature : ${GOODS[g.good].name.toLowerCase()} compté ${fmt(g.price)} l’unité (le reste en monnaie)`
  : `contrat d’exportation de ${cargo(g.good, g.monthly)} par mois à ${fmt(g.price)} (prix réduit), saisi en cas de retard`;
// Accepter un prêt : l'argent entre au Trésor ; la mensualité est une charge courante
function acceptLoan(o) {
  const name = MARKETS[o.country].name;
  const loan = { id: state.nextId++, lender: o.country, amount: o.amount, principal: o.amount, rate: o.rate, monthly: o.monthly, monthsLeft: o.years * 12,
    guarantee: o.guarantee, arrears: 0, late: 0, stage: 0, day: state.day, defaulted: false, paid: 0,
    inKind: o.guarantee.kind === 'inKind' ? { good: o.guarantee.good, price: o.guarantee.price } : null };
  state.loans = state.loans || [];
  state.loans.push(loan);
  state.treasury += o.amount;
  state.wk.loanIn = (state.wk.loanIn || 0) + o.amount;
  extIn('loans', o.amount);
  if (o.guarantee.kind === 'export') {
    const startDay = state.day + Math.round(DIPLOMACY.noticeMonths * 30.44);
    state.contracts.push({ id: state.nextId++, partner: o.country, good: o.guarantee.good, monthly: o.guarantee.monthly, price: o.guarantee.price, since: state.day, startDay,
      endDay: startDay + Math.round(o.years * 365.25), exclusive: false, total: 0, lastQty: 0, monthDelivered: 0, guaranteeLoan: loan.id });
  }
  addLog(`Prêt de ${name} : ${fmt(o.amount)} sur ${fmt(o.years)} ans à ${fmt(o.rate * 100)} %, mensualité ${fmt(o.monthly)}. Garantie : ${guaranteeText(o.guarantee)}.`);
}
const activeLoans = () => (state.loans || []).filter(l => !l.defaulted && l.monthsLeft > 0);
const loanDueMonth = () => activeLoans().reduce((t, l) => t + l.monthly, 0);
// Chaque mois : la mensualité se paie si on peut (trésorerie, ou crédit de trésorerie : c'est une charge courante) ;
// sinon les arriérés s'accumulent, avec des étapes lentes : notification, pénalité, garantie activée, défaut.
function loansMonth() {
  for (const l of activeLoans()) {
    const name = MARKETS[l.lender].name;
    let due = l.monthly + l.arrears;
    let interest = l.principal * l.rate / 12;
    // Contrat mixte : la mensualité se paie d'abord en nature (les producteurs livrent, l'État leur paie le bien),
    // le reste en monnaie
    if (l.inKind) {
      const v = deliverInKind(l, due);
      if (v > 0) {
        const vi = Math.min(v, interest);
        extOut('loanInterest', vi); extOut('loanPaid', v - vi);
        interest -= vi; due -= v;
        l.paidKind = (l.paidKind || 0) + v;
        l.lastKind = v;
      } else l.lastKind = 0;
    }
    if (due <= spendable()) {
      flow('loanPaid', due);
      extOut('loanInterest', Math.min(due, Math.max(0, interest)));
      extOut('loanPaid', due - Math.min(due, Math.max(0, interest)));
      interest = l.principal * l.rate / 12;
      l.principal = Math.max(0, l.principal - (l.monthly - interest));
      l.paid += due;
      l.arrears = 0;
      if (l.late) addLog(`Les arriérés envers ${name} sont réglés.`);
      l.late = 0; l.stage = 0;
      l.monthsLeft -= 1;
      if (l.monthsLeft <= 0) addLog(`Le prêt de ${name} est entièrement remboursé.`);
      continue;
    }
    l.arrears += l.monthly;
    l.late += 1;
    for (const st of [LOANS.lateNotice, LOANS.latePenalty, LOANS.lateGuarantee, LOANS.lateDefault]) {
      if (l.late !== st) continue;
      changeRelation(l.lender, LOANS.relation[st]);
      if (st === LOANS.lateNotice) addLog(`${name} signale une mensualité impayée (${fmt(l.arrears)} d’arriérés).`);
      if (st === LOANS.latePenalty) { const p = l.arrears * LOANS.penaltyShare; l.arrears += p; addLog(`Trois mois de retard envers ${name} : pénalité de ${fmt(p)} ajoutée aux arriérés.`); }
      if (st === LOANS.lateGuarantee) { l.stage = 9; addLog(`Neuf mois de retard : ${name} active sa garantie (${guaranteeText(l.guarantee)}).`); }
      if (st === LOANS.lateDefault) { l.defaulted = true; addLog(`Dix-huit mois de retard : défaut de paiement envers ${name}. La relation est gravement atteinte.`); }
    }
  }
}

// Livraison en nature d'une mensualité : le bien des producteurs (au plus la valeur due) part au prêteur ; l'État paie les
// producteurs au prix convenu (dépense intérieure), la dette baisse d'autant. Renvoie la valeur livrée.
function deliverInKind(l, maxValue) {
  const g = l.inKind.good, price = l.inKind.price;
  let left = Math.min(maxValue / price, exportCentralStock(g)), value = 0;
  for (const z of centralSites()) { // lot V4-B6 : la marchandise est celle que la centrale d'export a achetée à la bourse, à son port ; elle la vend au prêteur au prix convenu
    if (z.kind !== 'exp' || left <= 1e-9) continue;
    const have = Math.max(0, z.paid[g] || 0), take = Math.min(left, have), d = depotById(z.depotId);
    if (take <= 1e-9) continue;
    z.paidCost[g] = Math.max(0, (z.paidCost[g] || 0) * (1 - take / have)); z.paid[g] = have - take;
    if (d) d.stock[g] = Math.max(0, (d.stock[g] || 0) - take);
    entSale(centralAcctOf(z), take * price); left -= take; value += take * price;
  }
  if (value <= 0) return 0;
  flow('stateBuys', value);
  extIn('exports', value);
  recordSale(g, value / price, value, 'export', l.lender);
  state.trade.exports[g] = (state.trade.exports[g] || 0) + value / price;
  gflow(g, 'export', value / price);
  return value;
}

// Missions étrangères spontanées : des pays viennent proposer un prêt, un achat ou une vente, selon la relation,
// ce que Rasi a découvert ou produit, et ses infrastructures (port, poste frontière). Elles arrivent comme dossiers.
function foreignVisits() {
  // Sans le bureau des relations extérieures, le Gouverneur reçoit les missions, deux fois moins souvent
  const hosted = !hqBuilt('foreign') ? MINISTRY_HQ.limitedEfficiency : 1;
  const r = makeRng(state.seed * 31 + state.week * 7919);
  const countries = Object.keys(MARKETS);
  const discoveries = state.cells.filter(c => c.found).length + state.facilities.length;
  for (const c of countries) {
    const land = ROUTES[c].mode === 'land';
    const infra = land ? (borderDepot(c) && (c === 'irin' || postOpen(c)) ? 1.5 : 0.2) : (allPorts().some(P => P.built) ? 1.5 : 0.6);
    const rel = state.relations[c] ?? DIPLOMACY.relationStart;
    const chance = VISITS.perYear / WEEKS_PER_YEAR / countries.length * infra * (rel / 50) * (1 + Math.min(1, discoveries / 10)) * hosted;
    if (r() >= chance || state.dossiers.some(d => d.type === 'visit' && d.data.country === c)) continue;
    // Une proposition qui existe : un prêt, l'achat d'un bien que Rasi produit, ou la vente d'un bien
    const T = MARKETS[c], options = [];
    if (LENDERS[c]) options.push('loan');
    const buys = Object.keys(T.buys).filter(g => localOutput(g) > 0 || nationalStock(g) > 1);
    // Lot R5 : un pays qui importe un bien dont Rasi a de l'invendu (peaux, huile…) vient plus souvent l'acheter : l'option « acheter » compte triple,
    // et le bien proposé est de préférence l'un de ces invendus (la fréquence générale des visites ne change pas)
    const unsoldBuys = buys.filter(g => sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0) >= (GOODS[g].tons >= 0.5 ? 1 : 10));
    if (buys.length) options.push('buyer');
    if (unsoldBuys.length) options.push('buyer', 'buyer');
    if (Object.keys(T.sells).length) options.push('supplier');
    const kind = options[Math.floor(r() * options.length)];
    if (!kind) continue;
    const months = Math.round(between(r, DIPLOMACY.offerMonths) / 6) * 6;
    let o;
    if (kind === 'loan') {
      let first = true;
      const offers = loanOffers(c, 0, () => (first ? (first = false, 0) : r())); // au moins une offre ; on garde la première
      o = offers[0];
      state.offers = state.offers.filter(x => !offers.includes(x));
    } else if (kind === 'buyer') {
      const pool = unsoldBuys.length && r() < 0.7 ? unsoldBuys : buys;
      const g = pool[Math.floor(r() * pool.length)], [vMin, vMax, pMin, pMax] = T.buys[g];
      o = { id: state.nextId++, country: c, kind, good: g, months, condition: null, monthly: Math.max(1, Math.round(between(r, [vMin, vMax]))), price: exportPrice(g, c) * between(r, [pMin, pMax]) };
    } else {
      const gs = Object.keys(T.sells), g = gs[Math.floor(r() * gs.length)], [vMin, vMax, pMin, pMax] = T.sells[g];
      o = { id: state.nextId++, country: c, kind, good: g, months, condition: null, monthly: Math.max(1, Math.round(between(r, [vMin, vMax]))), factor: between(r, [pMin, pMax]) };
    }
    if (!o) continue;
    o.day = state.day;
    o.expiresDay = state.day + DIPLOMACY.offerValidWeeks * 7;
    const detail = o.kind === 'loan' ? `Garantie : ${guaranteeText(o.guarantee)}.`
      : o.kind === 'buyer' ? `Préavis de ${fmt(DIPLOMACY.noticeMonths)} mois avant la première livraison exigée ; ${needsText(o.good, o.monthly)}.`
      : `Prix rendu à Rasi : ${fmt((GOODS[o.good].importPrice * o.factor + ROUTES[c].freightPerTon * GOODS[o.good].tons) * (1 + customsGood(o.good)))}, contre ${fmt(marketPrice(o.good))} aujourd’hui.`;
    state.dossiers.push({ id: state.nextId++, type: 'visit', ministry: 'foreign', day: state.day, until: 0,
      title: `Une mission de ${T.name} à Rasi`, text: `Une délégation de ${T.name} (${T.role}) est arrivée avec une proposition.`,
      effect: `${offerText(o)} pendant ${fmt(o.months)} mois. ${detail}`, cost: 0, delay: 'immédiat',
      refusal: 'La délégation repart ; la relation baisse un peu.', acceptLabel: o.kind === 'loan' ? 'Emprunter' : 'Signer', noPenalty: true, groups: {}, data: { country: c, offer: o } });
    addLog(`Une mission de ${T.name} arrive à Rasi avec une proposition (Relations extérieures).`);
  }
}

// Coût de revient local d'une unité (entreprise publique) : salaires, intrants, transport, usure, sur ses ventes ou sa production
function localUnitCost(g) {
  const t = Object.keys(FACILITIES).find(k => FACILITIES[k].output === g);
  const e = t && state.enterprises[t];
  if (!e || e.cum.output < 1) return null;
  return (e.cum.wages + e.cum.inputs + e.cum.transport + e.cum.wear) / e.cum.output;
}
// Accepter une offre : un contrat de vente (expéditions régulières) ou un fournisseur
// Sous un accord, on signe un contrat de vente directement, sans mission
function contractUnderAgreement(agreementId, g) {
  const a = activeAgreements().find(x => x.id === agreementId);
  const l = a && a.lines.find(x => x.good === g && x.side === 'buy');
  if (!l) return 'Ce produit n’est pas couvert par un accord en vigueur.';
  if (state.contracts.some(c => c.partner === a.country && c.good === g)) return 'Un contrat est déjà signé pour ce produit.';
  const monthly = l.monthly || Math.max(1, Math.round(MARKETS[a.country].buys[g] ? MARKETS[a.country].buys[g][1] : localOutput(g) * WEEKS_PER_MONTH));
  const months = Math.max(6, Math.round((a.endDay - state.day) / 30.44));
  const o = { id: state.nextId++, country: a.country, kind: 'buyer', good: g, monthly, price: l.price, months, condition: null, day: state.day, expiresDay: state.day + 7 };
  state.offers.push(o);
  return acceptOffer(o.id);
}
// Pourquoi rien ne part pour un contrat : marchandise en route, excédent non pris en charge, ou pas d'excédent du tout
function contractShortReason(c, from, held) {
  const g = c.good, where = from.name;
  const moving = state.transports.filter(o => o.to === from.id && o.good === g && o.qty > 0.01);
  const enRoute = moving.reduce((t, o) => t + o.qty, 0);
  if (enRoute > 0.5) {
    const blocked = moving.find(o => o.blocked);
    return `${cargo(g, enRoute)} en route vers ${where}` + (blocked ? ` ; bloqué : ${blocked.blocked}` : ', livrés dès l’arrivée des charrettes');
  }
  const free = state.depots.filter(d => !d.mobile && d.id !== from.id).reduce((t, d) => t + Math.max(0, (d.stock[g] || 0) - (held[d.id + ':' + g] || 0) - promisedFrom(d, g)), 0);
  if (free > 0.5) return `${cargo(g, free)} d’excédent dans les entrepôts, pas encore acheminés vers ${where} (charrettes occupées ?)`;
  const left = Math.max(0, requiredVolume(c) - (c.monthDelivered || 0));
  const prod = localOutput(g) * WEEKS_PER_MONTH;
  return `pas d’excédent : le pays produit ${cargo(g, prod)} par mois, et les chantiers, camps et ateliers passent avant ; il manque ${cargo(g, left)} ce mois`;
}
// Provenance du mois pour un bien exporté : « Entrepôt A 80 t, Carrière 40 t »
const feedText = g => Object.entries((state.exportFeed || {})[g] || {}).filter(([, q]) => q >= 0.5)
  .map(([id, q]) => `${(depotById(Number(id)) || { name: 'dépôt fermé' }).name} ${cargo(g, q)}`).join(', ');
// Volume exigé d'un contrat à une date : rien pendant le préavis, la moitié le premier trimestre, tout ensuite
const contractStart = c => c.startDay ?? c.since ?? 0;
function requiredVolume(c, day = state.day) {
  const months = (day - contractStart(c)) / 30.44;
  if (months < 0) return 0;
  return months < DIPLOMACY.rampMonths && !c.renewal ? c.monthly * DIPLOMACY.rampShare : c.monthly; // un renouvellement continue au plein volume
}
// Ce qu'il faut pour honorer un contrat : production du pays, part couverte, ouvriers nécessaires
function contractNeeds(g, monthly) {
  const prod = localOutput(g) * WEEKS_PER_MONTH;
  const t = Object.keys(FACILITIES).find(k => FACILITIES[k].output === g);
  let perWorker = 0;
  if (t) { const def = FACILITIES[t]; perWorker = isWorkshop(def) ? def.crewOutputMonth / Object.values(def.crew).reduce((a, b) => a + b, 0) : def.perWorkerMonth; }
  return { prod, cover: monthly > 0 ? prod / monthly : 1, workers: perWorker ? Math.ceil(monthly / perWorker) : null, site: t ? FACILITIES[t].name.toLowerCase() : null };
}
const needsText = (g, monthly) => {
  const n = contractNeeds(g, monthly);
  return `production actuelle ${cargo(g, n.prod)} / mois, soit ${fmt(Math.min(9.99, n.cover) * 100)} % du contrat`
    + (n.workers ? ` ; il faut environ ${fmtP(n.workers)} ouvriers (${n.site})` : ' ; rien ne le produit ici');
};
function acceptOffer(id) {
  const o = state.offers.find(x => x.id === id);
  if (!o) return null;
  archive('offers', o, 'retenue');
  if (o.kind === 'transit') {
    if (!borderDepot()) { state.archive.offers.shift(); return 'Il faut d’abord un poste frontière ouvert (avant-poste nord).'; }
    if (activeTransit()) archive('transit', state.transit, 'remplacé');
    state.transit = { via: o.country, fee: o.fee, startDay: state.day, endDay: state.day + Math.round(o.years * 365.25), years: o.years, cap: o.cap || null };
    refreshTransitRoute(); refreshMarkets();
    addLog(`Accord de transit avec ${MARKETS[o.country].name} pour ${fmt(o.years)} ans (droit de ${fmt(o.fee * 100)} %) : Irin est joignable par la terre, en ${fmt(ROUTES.irin.weeks)} semaines.`);
    state.offers = state.offers.filter(x => x !== o);
    return null;
  }
  if (o.kind === 'loan') { acceptLoan(o); state.offers = state.offers.filter(x => x !== o); return null; }
  if (o.kind === 'agreement' && o.renewal) {
    const a = (state.agreements || []).find(x => x.id === o.renewOf);
    const start = Math.max(o.renewStart, state.day);
    if (a && a.endDay > state.day) { a.lines = o.lines; a.customsCut = o.customsCut; a.years = o.years; a.endDay = start + Math.round(o.years * 365.25); a.renewalOffered = false; a.ended = false; }
    else { state.agreements = state.agreements || []; state.agreements.push({ id: state.nextId++, country: o.country, lines: o.lines, customsCut: o.customsCut, startDay: start, endDay: start + Math.round(o.years * 365.25), years: o.years }); }
    addLog(`Accord commercial avec ${MARKETS[o.country].name} renouvelé pour ${fmt(o.years)} ans, jusqu’au ${shortDate(start + Math.round(o.years * 365.25))} : ${agreementText(o)}.`);
    state.offers = state.offers.filter(x => x !== o);
    return null;
  }
  if (o.kind === 'agreement') {
    state.agreements = state.agreements || [];
    state.agreements.push({ id: state.nextId++, country: o.country, lines: o.lines, customsCut: o.customsCut, startDay: state.day, endDay: state.day + Math.round(o.years * 365.25), years: o.years });
    addLog(`Accord commercial avec ${MARKETS[o.country].name} pour ${fmt(o.years)} ans : ${agreementText(o)}. Les produits couverts s’échangent désormais sans mission (Commerce).`);
    state.offers = state.offers.filter(x => x !== o);
    return null;
  }
  const name = MARKETS[o.country].name;
  const endDay = state.day + Math.round(o.months * 30.44);
  if (o.kind === 'buyer') {
    // L'exclusivité réserve le bien à un pays : elle ne bloque que les contrats avec les autres pays, jamais un second contrat avec le même
    const excl = state.contracts.find(c => c.id !== o.renewOf && c.good === o.good && c.partner !== o.country && (c.exclusive || o.condition === 'exclusivité'));
    if (excl) return excl.exclusive
      ? `Impossible : ${GOODS[o.good].name.toLowerCase()} ${GOODS[o.good].fp ? 'sont vendues' : 'est vendu'} en exclusivité à ${MARKETS[excl.partner].name} jusqu’au ${shortDate(excl.endDay)}.`
      : `Impossible : cette offre exige l’exclusivité, mais ${GOODS[o.good].name.toLowerCase()} ${GOODS[o.good].fp ? 'sont déjà vendues' : 'est déjà vendu'} à ${MARKETS[excl.partner].name} jusqu’au ${shortDate(excl.endDay)}.`;
    if (o.renewal) { // il prend la suite du contrat en cours, au terme, au plein volume
      const startDay = Math.max(o.renewStart, state.day);
      state.contracts.push({ id: state.nextId++, partner: o.country, good: o.good, monthly: o.monthly, price: o.price, since: state.day, startDay, endDay: startDay + Math.round(o.months * 30.44),
        exclusive: o.condition === 'exclusivité', total: 0, lastQty: 0, monthDelivered: 0, guaranteeLoan: null, renewal: true });
      addLog(`Contrat renouvelé avec ${name} : ${cargo(o.good, o.monthly)} par mois à ${fmt(o.price)} l’unité, pendant ${fmt(o.months)} mois, à partir du ${shortDate(startDay)} (sans préavis ni montée en charge).`);
      state.offers = state.offers.filter(x => x !== o);
      return null;
    }
    const startDay = state.day + Math.round((o.notice ?? DIPLOMACY.noticeMonths) * 30.44);
    state.contracts.push({ id: state.nextId++, partner: o.country, good: o.good, monthly: o.monthly, price: o.price, since: state.day, startDay, endDay: endDay + (startDay - state.day),
      exclusive: o.condition === 'exclusivité', total: 0, lastQty: 0, monthDelivered: 0, guaranteeLoan: o.guaranteeLoan || null });
    addLog(`Contrat signé avec ${name} : ${cargo(o.good, o.monthly)} par mois pendant ${fmt(o.months)} mois, à ${fmt(o.price)} l’unité départ Rasi. Première livraison exigée le ${shortDate(startDay)} (${fmt(DIPLOMACY.rampShare * 100)} % du volume le premier trimestre). ${needsText(o.good, o.monthly)}.`);
  } else {
    state.suppliers[o.country] = state.suppliers[o.country] || {};
    const old = state.suppliers[o.country][o.good];
    state.suppliers[o.country][o.good] = { factor: o.factor, monthly: Math.max(1, Math.round(o.monthly || 1)),
      endDay: o.renewal ? Math.max(o.renewStart, state.day) + Math.round(o.months * 30.44) : endDay, exclusive: o.condition === 'exclusivité',
      delayHist: o.renewal && old ? old.delayHist || [] : [] };
    addLog(`Fournisseur trouvé à ${name} : ${cargo(o.good, o.monthly)} par mois de ${GOODS[o.good].name.toLowerCase()} à ${fmt(o.factor * 100)} % du prix mondial, pendant ${fmt(o.months)} mois.`);
  }
  if (o.condition === 'préférence') changeRelation(o.country, 3);
  state.offers = state.offers.filter(x => x !== o);
  return null;
}

// ---------- Contrats entre États (phase 4) : un cadre unique ----------
// Livraisons (Rasi vend), achats (un fournisseur étranger), accords commerciaux et prêts sont lus sous la même forme :
// parties, objet, préavis, début, fin, renégociation, prix ou taux, volumes, produits couverts, garanties, pénalités, état.
// Un taux en pour cent, à une décimale
const pct1 = r => NUM_FR.format(Math.round(r * 10000) / 100);
const renewalText = (offered, end) => offered ? (state.offers.some(o => o.renewal && o.expiresDay === end) ? 'délégation venue : offre de renouvellement en attente' : 'délégation venue')
  : `délégation du partenaire vers le ${shortDate(end - Math.round(RENEWAL.monthsBefore * 30.44))} (3 mois avant le terme)`;
const CONTRACT_STATES = { notice: 'en préavis', active: 'actif', late: 'en retard', expired: 'expiré', default: 'en défaut' };
function stateContracts() {
  const out = [], day = state.day, rename = d => d === null || d === undefined ? '—' : shortDate(d);
  for (const c of state.contracts) {
    const start = contractStart(c), last = c.lastMonth;
    const st = c.endDay <= day ? 'expired' : day < start ? 'notice' : last && last.required && last.delivered < last.required * DIPLOMACY.deliveredOk ? 'late' : 'active';
    out.push({ kind: 'Livraison', partner: c.partner, object: `Rasi livre ${cargo(c.good, c.monthly)} par mois`, notice: `${fmt((start - (c.since ?? start)) / 30.44)} mois`,
      start, end: c.endDay, renegotiation: renewalText(c.renewalOffered, c.endDay) + (c.dueMonths ? ` · ${fmt((c.okMonths || 0) / c.dueMonths * 100)} % des mois bien livrés` : ''), price: `${fmt(c.price)} l’unité, départ Rasi`,
      volumes: `${fmt(c.monthly)} / mois · livré ${fmt(c.total || 0)}${last ? ` · dernier mois ${fmt(last.delivered)} sur ${fmt(last.required)}` : ''}`, goods: GOODS[c.good].name,
      guarantees: c.guaranteeLoan ? 'garantie d’un prêt (prix réduit)' : c.exclusive ? 'exclusivité' : '—', penalties: c.penalties ? `${fmt(c.penalties)} payées` : `${fmt(DIPLOMACY.penaltyShare * 100)} % du manquant`, state: st, id: c.id, raw: c });
  }
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    const x = state.suppliers[country][g], reg = supplierRegularity(x), lastLate = (x.delayHist || [])[0] > RENEWAL.supplierDelayOkDays;
    out.push({ kind: 'Achat', partner: country, object: `${MARKETS[country].name} vend ${GOODS[g].name.toLowerCase()} à Rasi`, notice: '—', start: null, end: x.endDay,
      renegotiation: renewalText(x.renewalOffered, x.endDay) + (reg !== null ? ` · ${fmt(reg * 100)} % des cargaisons déchargées à l’heure` : ''), price: `${fmt(x.factor * 100)} % du prix mondial`,
      volumes: `${cargo(g, x.monthly || 0)} par mois`, goods: GOODS[g].name,
      guarantees: x.exclusive ? 'exclusivité' : '—', penalties: '—', state: x.endDay <= day ? 'expired' : lastLate ? 'late' : 'active', raw: x, good: g, key: country + '|' + g });
  }
  for (const a of state.agreements || []) {
    out.push({ kind: 'Accord commercial', partner: a.country, object: `accord sur ${a.lines.length} produit${a.lines.length > 1 ? 's' : ''}`, notice: '—', start: a.startDay, end: a.endDay,
      renegotiation: renewalText(a.renewalOffered, a.endDay), price: a.lines.map(l => l.side === 'buy' ? `${GOODS[l.good].name.toLowerCase()} ${fmt(l.price)}` : `${GOODS[l.good].name.toLowerCase()} ${fmt(l.factor * 100)} %`).join(' · '),
      volumes: a.lines.map(l => l.monthly ? `${GOODS[l.good].name.toLowerCase()} ≤ ${fmt(l.monthly)} / mois` : `${GOODS[l.good].name.toLowerCase()} sans plafond`).join(' · '),
      goods: a.lines.map(l => GOODS[l.good].name).join(', '), guarantees: a.customsCut ? `douane réduite de ${fmt(a.customsCut * 100)} %` : '—', penalties: 'aucune', state: a.endDay <= day ? 'expired' : 'active', raw: a });
  }
  for (const l of state.loans || []) {
    const st = l.defaulted ? 'default' : l.monthsLeft <= 0 ? 'expired' : l.late ? 'late' : 'active';
    out.push({ kind: l.inKind ? 'Prêt (contrat mixte)' : 'Prêt', partner: l.lender, object: `${MARKETS[l.lender].name} prête ${fmt(l.amount)}`, notice: '—', start: l.day, end: Math.round(state.day + l.monthsLeft * 30.44),
      renegotiation: '—', price: `${pct1(l.rate)} % · mensualité ${fmt(l.monthly)}`, volumes: `encours ${fmt(l.principal)}${l.arrears ? ` · arriérés ${fmt(l.arrears)}` : ''}${l.paidKind ? ` · payé en nature ${fmt(l.paidKind)}` : ''}`, raw: l,
      goods: l.inKind ? GOODS[l.inKind.good].name : '—', guarantees: guaranteeText(l.guarantee), penalties: `pénalité à ${fmt(LOANS.latePenalty)} mois de retard, garantie à ${fmt(LOANS.lateGuarantee)}, défaut à ${fmt(LOANS.lateDefault)}`, state: st });
  }
  return out.map(x => ({ ...x, startText: rename(x.start), endText: rename(x.end) }));
}
// En cartes courtes, toutes de la même taille (format du catalogue) ; un clic ouvre le détail en grand.
// Les plus urgents d'abord (en retard ou en défaut, puis en préavis, puis actifs).
function stateContractsHtml() {
  const all = stateContracts().filter(x => !x.kind.startsWith('Prêt')), list = all.filter(x => x.state !== 'expired'); // les dettes sont aux Finances (24 décembre 2026)
  let html = '<h3>Contrats en cours</h3>';
  const arch = archivedContractsHtml(all.filter(x => x.state === 'expired'));
  if (!list.length) return html + `<p>Aucun contrat. Une mission rapporte des offres à signer : ${goBtn('Missions', 'foreign', 'Missions')}.</p>` + arch;
  const order = { late: 0, default: 0, notice: 1, active: 2, expired: 3 };
  html += '<div class="catalog contracts">' + list.sort((a, b) => order[a.state] - order[b.state]).map(x => contractCard(x)).join('') + '</div>';
  return html + arch;
}
// Archive : contrats arrivés à terme ou résiliés, fournisseurs, accords et prêts terminés, obligations remboursées
function archivedContractsHtml(expired) {
  const A = state.archive || {}, rows = [];
  for (const c of A.contracts || []) rows.push([c.archivedDay, 'Livraison', MARKETS[c.partner].name, `${cargo(c.good, c.monthly)} par mois à ${fmt(c.price)}`, c.outcome]);
  for (const x of A.suppliers || []) rows.push([x.archivedDay, 'Achat', MARKETS[x.country].name, `${GOODS[x.good].name.toLowerCase()} à ${fmt(x.factor * 100)} % du prix mondial`, x.outcome]);
  for (const x of expired) rows.push([x.end, x.kind, MARKETS[x.partner].name, x.object, 'arrivé à terme']);
  if (!rows.length) return '';
  return '<h3>Archive des contrats</h3><table class="grid"><tr><th>Fin</th><th>Type</th><th>Partie</th><th>Objet</th><th>Issue</th></tr>'
    + rows.sort((a, b) => (b[0] || 0) - (a[0] || 0)).map(r => `<tr><td>${r[0] ? shortDate(r[0]) : '—'}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join('') + '</table>';
}
// Archive des offres et des missions (Relations extérieures)
function archivedOffersHtml() {
  const L = (state.archive || {}).offers || [];
  if (!L.length) return '';
  return '<h3>Archive des offres</h3><table class="grid"><tr><th>Date</th><th>Pays</th><th>Offre</th><th>Issue</th></tr>'
    + L.map(o => `<tr><td>${shortDate(o.archivedDay)}</td><td>${MARKETS[o.country].name}</td><td>${offerText(o)}</td><td>${o.outcome}</td></tr>`).join('') + '</table>';
}
function archivedMissionsHtml() {
  const L = (state.archive || {}).missions || [];
  if (!L.length) return '';
  return '<h3>Archive des missions</h3><table class="grid"><tr><th>Retour</th><th>Destination</th><th>Mandat</th><th>Coût</th><th>Résultat</th></tr>'
    + L.map(m => `<tr><td>${shortDate(m.endDay)}</td><td>${MARKETS[m.country].name}</td><td>${mandateText(m.mandate)}</td><td>${fmt(m.spent || m.cost)}</td><td>${m.outcome}</td></tr>`).join('') + '</table>';
}

// ---------- Négociation (phase 4) ----------
// Ce que le partenaire accepte, selon ses besoins (ce qu'il achète), ses surplus (ce qu'il vend), ce qu'il peut prêter, et la relation
const relationBoost = country => ((state.relations[country] ?? DIPLOMACY.relationStart) - 50) * NEGOTIATION.relationEffect;
function partnerLimits(o) {
  const T = MARKETS[o.country], rel = state.relations[o.country] ?? DIPLOMACY.relationStart;
  const b = relationBoost(o.country);
  const pref = o.condition === 'préférence' ? DIPLOMACY.preferenceBonus : 1; // une clause de préférence élargit un peu le prix accepté
  if (o.kind === 'buyer') { const l = T.buys[o.good] || [o.monthly, o.monthly, 1, 1]; return { maxPrice: exportPrice(o.good, o.country) * l[3] * (1 + b) * pref * placeEdge(o.country), maxVol: Math.max(1, l[1] * (1 + b)) }; }
  if (o.kind === 'supplier') { const l = T.sells[o.good] || [o.monthly, o.monthly, o.factor, o.factor]; return { minFactor: l[2] * (1 - b) / pref / placeEdge(o.country), maxVol: Math.max(1, l[1] * (1 + b)) }; }
  if (o.kind === 'transit') return { minFee: TRANSIT.feeRange[0] + (TRANSIT.feeRange[1] - TRANSIT.feeRange[0]) * clamp(1 - (state.relations[o.country] ?? DIPLOMACY.relationStart) / 100, 0, 1) * 0.8, maxYears: TRANSIT.years[1] };
  if (o.kind === 'loan') { const L = LENDERS[o.country]; return { minRate: L.rate * 0.85 * (1.3 - rel / 200), maxAmount: Math.max(1, (loanRoom(o.country) ? loanRoom(o.country).ceiling : L.max)) * (1 + b), maxYears: L.years[1] + NEGOTIATION.loanExtraYears, inKind: Object.keys(T.buys) }; }
  return {};
}
// Une offre ne dépasse jamais les limites de celui qui la fait (relation comprise)
function clampToLimits(o) {
  const L = partnerLimits(o);
  if (o.kind === 'buyer') { o.price = Math.min(o.price, L.maxPrice); o.monthly = Math.max(1, Math.min(o.monthly, Math.floor(L.maxVol))); }
  if (o.kind === 'supplier') { o.factor = Math.max(o.factor, L.minFactor); o.monthly = Math.max(1, Math.min(o.monthly ?? L.maxVol, Math.floor(L.maxVol))); }
  return o;
}
// Les conditions actuelles d'une offre, sous la forme d'une demande (le formulaire part de là)
function offerTerms(o) {
  if (o.kind === 'buyer') return { price: o.price, monthly: o.monthly, months: o.months, notice: o.notice ?? DIPLOMACY.noticeMonths };
  if (o.kind === 'supplier') return { factor: o.factor, monthly: o.monthly, months: o.months };
  if (o.kind === 'loan') return { rate: o.rate, amount: o.amount, years: o.years, guarantee: o.guarantee.kind, good: o.guarantee.good || Object.keys(MARKETS[o.country].buys)[0] };
  if (o.kind === 'agreement') return { years: o.years };
  if (o.kind === 'transit') return { fee: o.fee, years: o.years, cap: o.cap || 0 };
  return {};
}
const loanMonthly = (amount, rate, years) => { const i = rate / 12, n = years * 12; return amount * i / (1 - Math.pow(1 + i, -n)); };
// La réponse du partenaire : accepter, revenir avec une autre offre (à ses limites), ou refuser en disant pourquoi
function partnerAnswer(o, ask) {
  const L = partnerLimits(o), gaps = [], terms = { ...ask };
  const gap = (v, label) => { if (v > 1e-6) gaps.push([v, label]); };
  const [nMin, nMax] = NEGOTIATION.noticeMonths, [mMin, mMax] = NEGOTIATION.months;
  if (o.kind === 'buyer') {
    gap((ask.price - L.maxPrice) / L.maxPrice, `prix : au plus ${fmt(L.maxPrice)}`);
    gap((ask.monthly - L.maxVol) / L.maxVol, `volume : au plus ${cargo(o.good, L.maxVol)} par mois`);
    if (!o.renewal) gap(ask.notice > nMax ? 0.1 : ask.notice < nMin ? 0.05 : 0, `préavis : entre ${nMin} et ${nMax} mois`);
    gap(ask.months > mMax || ask.months < mMin ? 0.1 : 0, `durée : entre ${mMin} et ${mMax} mois`);
    terms.price = Math.min(ask.price, L.maxPrice); terms.monthly = Math.max(1, Math.min(ask.monthly, Math.floor(L.maxVol)));
    terms.notice = o.renewal ? 0 : clamp(ask.notice, nMin, nMax); terms.months = clamp(ask.months, mMin, mMax);
  } else if (o.kind === 'supplier') {
    gap((L.minFactor - ask.factor) / L.minFactor, `prix : au moins ${fmt(L.minFactor * 100)} % du prix mondial`);
    gap((ask.monthly - L.maxVol) / L.maxVol, `volume : au plus ${cargo(o.good, L.maxVol)} par mois`);
    gap(ask.months > mMax || ask.months < mMin ? 0.1 : 0, `durée : entre ${mMin} et ${mMax} mois`);
    terms.factor = Math.max(ask.factor, L.minFactor); terms.monthly = Math.max(1, Math.min(ask.monthly, Math.floor(L.maxVol))); terms.months = clamp(ask.months, mMin, mMax);
  } else if (o.kind === 'loan') {
    gap((L.minRate - ask.rate) / L.minRate, `taux : au moins ${pct1(L.minRate)} %`);
    gap((ask.amount - L.maxAmount) / L.maxAmount, `montant : au plus ${fmt(L.maxAmount)}`);
    gap(ask.years > L.maxYears ? 0.1 : 0, `durée : au plus ${fmt(L.maxYears)} ans`);
    if (ask.guarantee === 'inKind' && !L.inKind.includes(ask.good)) gaps.push([1, `${MARKETS[o.country].name} n’achète pas ${ofGood(ask.good)} : pas de remboursement en nature dans ce bien`]);
    terms.rate = Math.max(ask.rate, L.minRate); terms.amount = Math.min(ask.amount, L.maxAmount); terms.years = Math.min(ask.years, L.maxYears);
  } else if (o.kind === 'transit') {
    const [a, b] = TRANSIT.years;
    gap((L.minFee - ask.fee) / L.minFee, `droit de transit : au moins ${fmt(L.minFee * 100)} %`);
    gap(ask.years > b || ask.years < a ? 0.1 : 0, `durée : entre ${a} et ${b} ans`);
    terms.fee = Math.max(ask.fee, L.minFee); terms.years = clamp(ask.years, a, b);
  } else if (o.kind === 'agreement') {
    const [a, b] = NEGOTIATION.agreementYears;
    gap(ask.years > b || ask.years < a ? 0.1 : 0, `durée : entre ${a} et ${b} ans`);
    terms.years = clamp(ask.years, a, b);
  }
  if (!gaps.length) return { verdict: 'accept', terms: ask, gaps };
  const worst = Math.max(...gaps.map(x => x[0]));
  const why = gaps.sort((x, y) => y[0] - x[0]).map(x => x[1]).join(' ; ');
  if (worst > NEGOTIATION.tolerance || (o.round || 0) + 1 >= NEGOTIATION.rounds) return { verdict: 'refuse', why, gaps };
  return { verdict: 'counter', terms, why, gaps };
}
// Appliquer des conditions à une offre (et recalculer ce qui en dépend)
function applyTerms(o, t) {
  if (o.kind === 'buyer') Object.assign(o, { price: t.price, monthly: t.monthly, months: t.months, notice: t.notice });
  else if (o.kind === 'supplier') Object.assign(o, { factor: t.factor, monthly: t.monthly, months: t.months });
  else if (o.kind === 'loan') {
    Object.assign(o, { rate: t.rate, amount: Math.round(t.amount), years: t.years, months: t.years * 12 });
    o.monthly = loanMonthly(o.amount, o.rate, o.years);
    if (t.guarantee === 'inKind') o.guarantee = { kind: 'inKind', good: t.good, price: exportPrice(t.good, o.country) * NEGOTIATION.inKindPrice };
    else if (t.guarantee === 'customs' && o.guarantee.kind !== 'customs') o.guarantee = { kind: 'customs', share: LOANS.customsShare[1] };
    else if (t.guarantee === 'export' && o.guarantee.kind !== 'export') { const g = t.good; o.guarantee = { kind: 'export', good: g, monthly: Math.max(1, Math.round((MARKETS[o.country].buys[g] || [1])[0])), price: exportPrice(g, o.country) * LOANS.exportDiscount }; }
  } else if (o.kind === 'agreement') Object.assign(o, { years: t.years, months: t.years * 12 });
  else if (o.kind === 'transit') Object.assign(o, { fee: t.fee, years: t.years, months: t.years * 12, cap: t.cap || null });
}
// Une demande du joueur, en clair (journal des choix, journal de la négociation)
function askText(o, a) {
  if (!a) return '';
  if (o.kind === 'buyer') return `${cargo(o.good, a.monthly)} par mois à ${fmt(a.price)}, ${fmt(a.months)} mois, préavis ${fmt(a.notice)} mois`;
  if (o.kind === 'supplier') return `${cargo(o.good, a.monthly)} par mois à ${fmt(a.factor * 100)} % du prix mondial, ${fmt(a.months)} mois`;
  if (o.kind === 'loan') return `${fmt(a.amount)} à ${pct1(a.rate)} % sur ${fmt(a.years)} ans`;
  if (o.kind === 'agreement') return `accord sur ${fmt(a.years)} ans`;
  if (o.kind === 'transit') return `transit à ${fmt(a.fee * 100)} % sur ${fmt(a.years)} ans${a.cap ? `, au plus ${fmt(a.cap)} t par mois` : ''}`;
  return '';
}
// Ce que la réponse révèle des limites du partenaire (gardé sur l'offre)
function learnLimits(o, ans) {
  const L = partnerLimits(o), k = o.known = o.known || {};
  for (const [, label] of ans.gaps || []) {
    if (label.startsWith('droit de transit')) k.minFee = L.minFee;
    if (label.startsWith('prix')) { if (o.kind === 'buyer') k.maxPrice = L.maxPrice; else if (o.kind === 'supplier') k.minFactor = L.minFactor; }
    if (label.startsWith('volume')) k.maxVol = L.maxVol;
    if (label.startsWith('taux')) k.minRate = L.minRate;
    if (label.startsWith('montant')) k.maxAmount = L.maxAmount;
    if (label.startsWith('durée') && o.kind === 'loan') k.maxYears = L.maxYears;
  }
}
// La contre-proposition du joueur part chez le partenaire ; son envoyé consulte sa marge de manœuvre, la réponse revient en 1 à 2 semaines
function counterOffer(id, ask) {
  const o = state.offers.find(x => x.id === id);
  if (!o) return 'Offre introuvable.';
  if (o.locked) return 'La négociation est close : le partenaire maintient sa dernière offre.';
  if (o.pending) return 'Une proposition attend déjà sa réponse.';
  const name = MARKETS[o.country].name;
  const r = makeRng(state.seed * 7919 + o.id * 31 + (o.round || 0));
  const [a, b] = NEGOTIATION.answerWeeks;
  const weeks = a + Math.floor(r() * (b - a + 1));
  o.pending = { ask, day: state.day, dueDay: state.day + weeks * 7 };
  o.expiresDay = Math.max(o.expiresDay, o.pending.dueDay + 7); // l'offre ne peut pas expirer avant la réponse
  o.log = o.log || [];
  o.log.push({ round: (o.round || 0) + 1, day: state.day, ask: askText(o, ask), answer: null });
  return `Proposition transmise à ${name} : réponse dans ${fmt(weeks)} semaine${weeks > 1 ? 's' : ''}.`;
}
// Chaque semaine : les réponses arrivées
function negotiationAnswers() {
  for (const o of [...state.offers]) if (o.pending && o.pending.dueDay <= state.day) answerCounter(o);
}
function answerCounter(o) {
  const name = MARKETS[o.country].name, ask = o.pending.ask;
  delete o.pending;
  const ans = partnerAnswer(o, ask);
  learnLimits(o, ans);
  o.round = (o.round || 0) + 1;
  o.history = o.history || [];
  o.log = o.log || [];
  const entry = o.log[o.log.length - 1] || {};
  entry.answerDay = state.day;
  if (ans.verdict === 'accept') {
    applyTerms(o, ask);
    entry.answer = 'accepte'; entry.verdict = 'accept';
    o.history.push(`Tour ${o.round} : ${name} accepte.`);
    addLog(`Négociation avec ${name} : ${name} accepte notre proposition.`);
    pushEvent('nego:' + o.id, 2, `${name} a accepté nos conditions : ${askText(o, ask)}.`, goTo('foreign', 'Offres'));
    const err = acceptOffer(o.id);
    if (err) { entry.answer += ` ; signature impossible : ${err}`; addLog(`Négociation avec ${name} : signature impossible (${err}).`); }
    return;
  }
  if (ans.verdict === 'counter') {
    applyTerms(o, ans.terms);
    entry.answer = `revient avec ${askText(o, offerTerms(o))} (${ans.why})`; entry.verdict = 'counter';
    o.history.push(`Tour ${o.round} : ${name} revient avec une autre offre (${ans.why}).`);
    addLog(`Négociation avec ${name} (tour ${o.round}) : contre-offre — ${ans.why}.`);
    return;
  }
  o.locked = true;
  changeRelation(o.country, NEGOTIATION.failRelation);
  entry.answer = `refuse (${ans.why}) et maintient sa dernière offre`; entry.verdict = 'refuse';
  o.history.push(`Tour ${o.round} : ${name} refuse (${ans.why}) et maintient sa dernière offre.`);
  addLog(`Négociation avec ${name} : refus (${ans.why}). Le partenaire maintient sa dernière offre ; la relation baisse un peu.`);
}
const counterButton = o => o.locked ? '' : o.pending ? `<small class="warn">en attente de réponse (vers le ${shortDate(o.pending.dueDay)})</small>` : button('counter-open', ui.counter === o.id ? 'Négocier…' : 'Contre-proposer', `data-id="${o.id}"`);
// Le formulaire de contre-proposition, sous la ligne de l'offre
function counterFormHtml(o) {
  const t = offerTerms(o), f = (k, v, step = 1, extra = '') => `<input type="number" step="${step}" value="${v}" data-cf="${k}" class="small" ${extra}>`;
  let html = '';
  if (o.kind === 'buyer') html = `Prix ${f('price', Math.round(t.price))} · volume ${f('monthly', Math.round(t.monthly))} ${GOODS[o.good].unit} / mois · durée ${f('months', t.months)} mois · préavis ${f('notice', t.notice)} mois`;
  else if (o.kind === 'supplier') html = `Prix ${f('factor', Math.round(t.factor * 100))} % du prix mondial · volume ${f('monthly', Math.round(t.monthly || 1))} ${GOODS[o.good].unit} / mois · durée ${f('months', t.months)} mois`;
  else if (o.kind === 'loan') html = `Montant ${f('amount', t.amount, 500)} · taux ${f('rate', Math.round(t.rate * 1000) / 10, 0.1)} % · durée ${f('years', t.years)} ans · garantie <select data-cf="guarantee">${[['customs', 'part de la douane'], ['export', 'contrat d’exportation à prix réduit'], ['inKind', 'remboursement en nature']].map(([k, l]) => `<option value="${k}" ${k === t.guarantee ? 'selected' : ''}>${l}</option>`).join('')}</select> en <select data-cf="good">${Object.keys(MARKETS[o.country].buys).concat(['palmOil']).filter((g, i, a) => a.indexOf(g) === i).map(g => `<option value="${g}" ${g === t.good ? 'selected' : ''}>${GOODS[g].name.toLowerCase()}</option>`).join('')}</select>`;
  else if (o.kind === 'agreement') html = `Durée ${f('years', t.years)} ans`;
  else if (o.kind === 'transit') html = `Droit de transit ${f('fee', Math.round(t.fee * 1000) / 10, 0.5)} % · durée ${f('years', t.years)} ans · plafond ${f('cap', t.cap || 0, 10)} t par mois (0 : sans plafond)`;
  return `<tr class="counter"><td colspan="9"><div class="form"><b>Contre-proposition (tour ${fmt((o.round || 0) + 1)} sur ${fmt(NEGOTIATION.rounds)})</b> · ${html} ${button('send-counter', 'Proposer', `data-id="${o.id}"`)} ${button('counter-close', 'Annuler')}</div>`
    + (o.history && o.history.length ? `<small>${o.history.join(' ')}</small>` : '') + '</td></tr>';
}
// Lire le formulaire : les valeurs saisies, aux unités de l'offre
function readCounterForm(o, root = document) { // root : le parapheur, ou la page des offres
  const v = k => { const el = root.querySelector(`[data-cf="${k}"]`); return el ? el.value : null; };
  const n = k => Number(String(v(k)).replace(',', '.'));
  if (o.kind === 'buyer') return { price: n('price'), monthly: Math.round(n('monthly')), months: Math.round(n('months')), notice: Math.round(n('notice')) };
  if (o.kind === 'supplier') return { factor: n('factor') / 100, monthly: Math.max(1, Math.round(n('monthly'))), months: Math.round(n('months')) };
  if (o.kind === 'loan') return { amount: n('amount'), rate: n('rate') / 100, years: Math.round(n('years')), guarantee: v('guarantee'), good: v('good') };
  if (o.kind === 'agreement') return { years: Math.round(n('years')) };
  if (o.kind === 'transit') return { fee: n('fee') / 100, years: Math.round(n('years')), cap: Math.max(0, Math.round(n('cap'))) };
  return {};
}

function changeRelation(country, delta) {
  if (partOf(country)) { const P = abroadState().part; P[country] = clamp((P[country] || 0) + delta * 0.6, -40, 40); country = baseOf(country); delta *= 0.4; } // une principauté miji garde l'essentiel pour elle, Miji entend le reste
  state.relations[country] = clamp((state.relations[country] ?? DIPLOMACY.relationStart) + delta, 0, 100);
}
// Chaque mois : livraisons tenues ou non (pénalité, relation), contrats et fournisseurs arrivés à terme
function checkContractsMonth() {
  let penaltiesMonth = 0;
  for (const c of state.contracts) {
    c.lastPenalty = 0;
    const req = requiredVolume(c, state.day - 15) * clamp((c.endDay - (state.day - 30.44)) / 30.44, 0, 1); // le mois qui vient de finir (au prorata s'il s'est terminé en cours de mois)
    if (!req) { c.monthDelivered = 0; continue; }  // préavis : rien n'est encore exigé
    const short = Math.max(0, req - c.monthDelivered);
    if (c.monthDelivered < req * DIPLOMACY.deliveredOk) {
      const penalty = short * c.price * DIPLOMACY.penaltyShare;
      state.penaltiesDue = (state.penaltiesDue || 0) + penalty; // charge courante, payée au paiement de la semaine si la trésorerie le permet
      penaltiesMonth += penalty;
      c.penalties = (c.penalties || 0) + penalty;
      c.lastPenalty = penalty;
      const loss = DIPLOMACY.relationLossMax * short / req * (embAt(c.partner) ? ABROAD.soften : 1); // notre délégué s'explique sur place
      state.deliveryHist = state.deliveryHist || {}; state.deliveryHist[c.partner] = [false, ...(state.deliveryHist[c.partner] || [])].slice(0, 12);
      changeRelation(c.partner, -loss);
      addLog(`Livraison manquée pour ${MARKETS[c.partner].name} : ${cargo(c.good, c.monthDelivered)} sur ${fmt(req)} exigés${c.reason ? ` (${c.reason})` : ''}. Pénalité de ${fmt(penalty)} ; la relation se dégrade (−${fmt(loss)}).`);
    } else {
      changeRelation(c.partner, DIPLOMACY.relationGain);
      state.deliveryHist = state.deliveryHist || {}; state.deliveryHist[c.partner] = [true, ...(state.deliveryHist[c.partner] || [])].slice(0, 12);
      const src = feedText(c.good);
      addLog(`Contrat ${MARKETS[c.partner].name} tenu : ${cargo(c.good, c.monthDelivered)} livrés sur ${fmt(req)} exigés${src ? `, venus de ${src}` : ''}.`);
    }
    c.dueMonths = (c.dueMonths || 0) + 1; // régularité du contrat : mois exigés, mois bien livrés
    if (c.monthDelivered >= req * DIPLOMACY.deliveredOk) c.okMonths = (c.okMonths || 0) + 1;
    c.lastMonth = { required: req, delivered: c.monthDelivered, from: feedText(c.good) };
    c.monthDelivered = 0;
  }
  state.lastPenalties = penaltiesMonth;
  state.exportFeed = {}; // la provenance repart de zéro chaque mois
  for (const a of activeAgreements()) {
    const sold = a.lines.filter(l => l.side === 'buy' && (state.agreementSold || {})[a.id + '|' + l.good] >= 0.5)
      .map(l => `${cargo(l.good, state.agreementSold[a.id + '|' + l.good])} (recette ${fmt((state.agreementRevenue || {})[a.id + '|' + l.good] || 0)})`);
    if (sold.length) addLog(`Accord avec ${MARKETS[a.country].name} : excédent vendu ce mois : ${sold.join(', ')}.`);
    for (const l of a.lines) l.lastMonth = (state.agreementSold || {})[a.id + '|' + l.good] || 0;
  }
  state.agreementSold = {};
  state.agreementRevenue = {};
  for (const c of state.contracts.filter(x => x.endDay <= state.day)) { addLog(`Contrat avec ${MARKETS[c.partner].name} arrivé à terme (${GOODS[c.good].name.toLowerCase()}).`); archive('contracts', c, 'arrivé à terme'); }
  state.contracts = state.contracts.filter(x => x.endDay > state.day);
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    if (state.suppliers[country][g].endDay > state.day) continue;
    archive('suppliers', { country, good: g, ...state.suppliers[country][g] }, 'arrivé à terme');
    delete state.suppliers[country][g];
    addLog(`Fin du contrat de fourniture avec ${MARKETS[country].name} (${GOODS[g].name.toLowerCase()}).`);
  }
}
// Chaque mois : un contrat d'achat (« Achat » sous les Contrats) n'attend plus la demande du pays — il part en une seule
// cargaison garantie, du volume convenu, par la Société nationale de distribution (patch : fourniture régulière)
function supplierSuppliesMonth() {
  for (const country in state.suppliers) for (const g in state.suppliers[country]) {
    const s = state.suppliers[country][g];
    if (s.endDay <= state.day || !(s.monthly > 0)) continue;
    if (!routeOpen(country)) { addLog(`Fourniture mensuelle de ${MARKETS[country].name} (${GOODS[g].name.toLowerCase()}) : pas d’envoi ce mois, la route est fermée${ROUTES[country].mode === 'land' ? ' (poste frontière)' : ''}.${s.exclusive ? ' Son exclusivité est suspendue en attendant : on achète ailleurs.' : ''}`); continue; }
    const err = placeImport(g, Math.round(s.monthly), true, 'snd', country, null, null, { supplierKey: country + '|' + g });
    if (err) addLog(`Fourniture mensuelle de ${MARKETS[country].name} (${GOODS[g].name.toLowerCase()}) : commande impossible (${err}).`);
  }
}

// Résilier avant le terme : le volume restant du mois n'est pas dû, mais la relation en souffre
function endContract(id) {
  const c = state.contracts.find(x => x.id === id);
  if (!c) return;
  state.contracts = state.contracts.filter(x => x !== c);
  archive('contracts', c, 'résilié par Rasi');
  changeRelation(c.partner, -DIPLOMACY.terminationLoss);
  addLog(`Contrat avec ${MARKETS[c.partner].name} résilié (${GOODS[c.good].name.toLowerCase()}) : la relation se dégrade.`);
}
// ================= Pays voisins, demande extérieure et transit (v2 finale, lot 8 ; lot R4 : profils des pays) =================
// L'économie de chaque pays (population, productivité) est gardée dans state.foreignEconomies ; tout le reste (PIB, secteurs, demande, prix)
// se calcule à partir du profil (FOREIGN_PROFILE) et de ces deux nombres. Une partie antérieure la reçoit au chargement (migrateForeignR4).
const foreignElapsedYears = () => Math.max(0, Math.floor(state.day / 365.25));
const foreignPopGrowth = gdpPerCapita => (FOREIGN_GROWTH.populationByGdp.find(([max]) => gdpPerCapita <= max) || FOREIGN_GROWTH.populationByGdp.at(-1))[1];
// Un an de l'économie d'un pays : sa population croît selon son PIB par habitant, sa productivité selon son profil
function foreignYearStep(E, P) {
  const gdpPc = P.gdpPerCapita1860 * E.productivityIndex;
  E.population *= 1 + foreignPopGrowth(gdpPc);
  E.productivityIndex *= 1 + P.productivityGrowth;
  E.year += 1;
  E.candidatePool = E.population * IMMIGRATION.origin[Object.keys(FOREIGN_PROFILE).find(k => FOREIGN_PROFILE[k] === P)].rate; // lot BV4-7 : les candidats au départ de base, avant la poussée
}
// L'économie de chaque pays à la date du jeu : créée comme si elle avait commencé en 1860
function ensureForeignEconomies() {
  state.foreignEconomies = state.foreignEconomies || {};
  for (const c in FOREIGN_PROFILE) {
    if (state.foreignEconomies[c]) continue;
    const P = FOREIGN_PROFILE[c];
    const E = { population: COUNTRIES[c].pop1860, productivityIndex: 1, year: START.year, candidatePool: COUNTRIES[c].pop1860 * IMMIGRATION.origin[c].rate };
    for (let i = 0; i < foreignElapsedYears(); i++) foreignYearStep(E, P);
    state.foreignEconomies[c] = E;
  }
  return state.foreignEconomies;
}
// Chaque 1er janvier (et au rattrapage d'une année manquée)
function foreignEconomyAnnual() {
  const all = ensureForeignEconomies(), year = gameDate().getUTCFullYear();
  for (const c in all) while (all[c].year < year) foreignYearStep(all[c], FOREIGN_PROFILE[c]);
}
const countryPop = c => FOREIGN_PROFILE[c] ? ensureForeignEconomies()[c].population : 0;
const meanGdpPc1860 = () => Object.values(FOREIGN_PROFILE).reduce((t, P) => t + P.gdpPerCapita1860, 0) / Object.keys(FOREIGN_PROFILE).length;
// Le PIB d'un pays : par habitant, total, par secteur (poids × facteur de productivité du niveau du secteur), plus les services
// Lot R5b : le niveau de vie d'un pays (productivité et PIB par habitant) se lit sans passer par foreignMetrics, que le prix du bœuf appelle
const foreignWealth = c => ensureForeignEconomies()[c].productivityIndex;
const foreignGdpPc = c => FOREIGN_PROFILE[c].gdpPerCapita1860 * foreignWealth(c);
// Cheptel d'un pays : habitants × têtes par habitant (1860) × (viande consommée par habitant aujourd'hui ÷ en 1860) : il grandit comme la viande
const countryHerd = c => countryPop(c) * FOREIGN_PROFILE[c].livestockPerCapita * Math.pow(foreignWealth(c), DEMAND.wealthExponentBy.cattle);
// Les vivres que mange son cheptel, par an (t) : la ration du ranch de Rasi
const herdFoodT = c => countryHerd(c) * RANCH.feed.perHeadMonth * 12 * GOODS[RANCH.feed.good].tons;
// Ce que l'élevage d'un pays donne dans l'année : les bêtes vendues ou abattues et le lait, au prix du bœuf dans le pays
function livestockOutput(c) {
  const herd = countryHerd(c), coef = buyCoefs(c, 'cattle').coef;
  const beef = herd * DEMAND.herdOfftake * GOODS.cattle.importPrice * coef;
  const milk = herd * DEMAND.herdMilkRatio * RANCH.milkPerHeadMonth * 12 * GOODS.milk.importPrice * coef;
  // Les laiteries du pays : ce qu'il mange sans l'importer, au plus ce que donne le lait de son cheptel ; le lait est déjà compté, on n'ajoute que la transformation
  const dairyKg = Math.min(qOf('dairy', madeOnSite(c, 'dairy')), herd * DEMAND.herdMilkRatio * RANCH.milkPerHeadMonth * 12 / DEMAND.dairyMilkPerKg);
  const dairy = dairyKg * Math.max(0, GOODS.dairy.importPrice - DEMAND.dairyMilkPerKg * GOODS.milk.importPrice) * coef;
  return { herd, beef, milk, dairyKg, dairy, total: beef + milk + dairy };
}
function foreignMetrics(c) {
  const P = FOREIGN_PROFILE[c], E = P && ensureForeignEconomies()[c];
  if (!E) return { population: 0, gdp: 0, gdpPerCapita: 0, sectors: {}, growth: 0, wealth: 1 };
  const gdpPerCapita = P.gdpPerCapita1860 * E.productivityIndex, gdp = E.population * gdpPerCapita;
  const base = gdp * (1 - P.serviceShare);
  // L'élevage vaut ce que le cheptel donne (borné) ; les autres secteurs se partagent le reste (poids × productivité), le PIB total ne change pas
  const L = livestockOutput(c), livestock = Math.min(L.total, base * DEMAND.livestockMaxShare);
  const raw = {}; let total = 0;
  for (const s in FOREIGN_SECTORS) { if (s === 'livestock') continue; raw[s] = FOREIGN_SECTORS[s].weight * PRODUCTIVITY[P.productivity[s]].factor; total += raw[s]; }
  const sectors = { livestock };
  for (const s in raw) sectors[s] = (base - livestock) * raw[s] / total;
  sectors.services = gdp * P.serviceShare;
  return { population: E.population, gdp, gdpPerCapita, sectors, growth: foreignPopGrowth(gdpPerCapita), wealth: E.productivityIndex, candidatePool: E.candidatePool, productivityGrowth: P.productivityGrowth,
    herd: L.herd, herdFoodT: herdFoodT(c), livestock: { ...L, value: livestock } };
}
// Régularité : part des mois de contrat bien livrés sur les 12 derniers mois
const regularity = c => { const h = (state.deliveryHist || {})[c] || []; return h.length ? h.filter(Boolean).length / h.length : 0.5; };
// La part captable par Rasi, et ses quatre facteurs
function captureShare(c, industry = false) {
  const base = industry && c === 'irin' ? DEMAND.irinIndustryShare : DEMAND.baseShare[c] || 0;
  const rel = state.relations[c] ?? DIPLOMACY.relationStart;
  const f = { relation: 0.5 + rel / 100, regularity: 0.7 + 0.3 * regularity(c), price: 1, route: routeOpen(c) ? 1 : 0 };
  return { base, f, share: Math.min(base * DEMAND.shareCapMult, base * f.relation * f.regularity * f.price * f.route) };
}
// Effet de la richesse sur la consommation : (PIB par habitant ÷ celui de 1860) à la puissance 0,35 (1,5 pour la viande) ;
// le besoin de construction grandit en plus avec le niveau de vie du pays face à la moyenne de 1860 des six pays
function wealthEffect(c, g) {
  let w = Math.pow(foreignWealth(c), DEMAND.wealthExponentBy[g] ?? DEMAND.wealthExponent);
  if (DEMAND.wealthNeed.goods.includes(g)) w *= Math.pow(foreignGdpPc(c) / meanGdpPc1860(), DEMAND.wealthNeed.exponent);
  return w;
}
// Besoin annuel d'un pays pour une famille : de ses habitants, et de son industrie (fer, outils, savon fabriqués sur place)
const consumptionYear = (c, g) => countryPop(c) * (DEMAND.perCapitaYear[g] || 0) * FOREIGN_PROFILE[c].goods[g].consume * wealthEffect(c, g);
// Fer produit par an : ce que le pays consomme, plus ce qu'il exporte (Irin, Bahari, Agba)
function ironProduction(c) {
  const P = FOREIGN_PROFILE[c];
  if (!P.ironExportRatio) return 0;
  return countryPop(c) * DEMAND.ironPerCapitaYear * P.consume * wealthEffect(c, 'iron') * (1 + P.ironExportRatio);
}
const madeOnSite = (c, g) => consumptionYear(c, g) * (1 - FOREIGN_PROFILE[c].goods[g].import); // ce qui est fabriqué dans le pays pour son propre usage
function countryDemandParts(c, g) {
  const P = FOREIGN_PROFILE[c], G = P && P.goods[g];
  if (!G) return { need: 0, industry: 0, general: 0, industrial: 0, imports: 0 };
  let need = consumptionYear(c, g);
  if (g === 'food') need += herdFoodT(c); // les vivres que mange le cheptel (lot R5b : il grandit avec la richesse)
  let industry = ironProduction(c) * (DEMAND.ironPerT[g] || 0);                                 // les forges
  if (g === 'iron') industry += madeOnSite(c, 'tools') * DEMAND.ironPerToolCase;                 // les outils fabriqués sur place
  if (g === 'palmOil') industry += madeOnSite(c, 'soap') * DEMAND.soapOilPerT;                  // la savonnerie
  const general = need * G.import / 12, industrial = industry * G.import / 12;
  return { need, industry, general, industrial, imports: general + industrial };
}
// Importation mensuelle d'un pays pour un bien (t, ou unités pour les briques, les outils et les biens de consommation)
const countryImports = (c, g) => countryDemandParts(c, g).imports;
const toUnits = (g, v) => DEMAND.countedInUnits.includes(g) ? v : qOf(g, v);
// Les pays ne s'achètent que ce que Rasi peut fabriquer : le reste n'est pas un débouché
// Lot R5 : ni le poisson, ni la viande, ni le lait, ni le bétail (noTrade) ne sont un débouché étranger
const rasiMakes = g => !!GOODS[g] && !GOODS[g].noTrade && typesOf(g).length > 0;
// Prix d'achat d'un pays : prix de référence × productivité du secteur du bien × demande × niveau de vie, entre 0,7 et 1,5
function buyCoefs(c, g) {
  const P = FOREIGN_PROFILE[c], B = BUY_PRICE;
  const prod = PRODUCTIVITY[P.productivity[GOOD_SECTOR[g]]].price;
  const demand = B.demandBase + B.demandSlope * P.goods[g].import;
  const living = Math.pow(foreignGdpPc(c) / meanGdpPc1860(), B.livingExponent);
  return { prod, demand, living, coef: clamp(prod * demand * living, B.min, B.max) };
}
// Le prix que paie le pays, départ Rasi : le prix de référence × le coefficient, avec le même ajustement du fret que partout
function foreignBuyPrice(c, g) {
  const k = buyCoefs(c, g), E = exportPrice(g, c);
  return { ...k, reference: GOODS[g].importPrice, price: E + GOODS[g].importPrice * (k.coef - 1), exportPrice: E };
}
// Chaque mois : les volumes que chaque pays achète à Rasi (débouché = importation × part captable) et vend à Rasi (ses familles sans
// importation : capacité productive × la même part de base que Rasi capte chez lui), avec leurs prix, remplacent les tables fixes
function refreshMarkets() {
  for (const c in FOREIGN_PROFILE) {
    const M = MARKETS[c], P = FOREIGN_PROFILE[c];
    if (!M) continue;
    M.buys = {}; M.sells = {};
    const { share } = captureShare(c), ind = captureShare(c, true).share;
    for (const g of FOREIGN_FAMILIES) {
      if (!GOODS[g]) continue;
      const G = P.goods[g];
      if (G.import > 0 && rasiMakes(g)) {
        const d = countryDemandParts(c, g), outlet = toUnits(g, d.general * share + d.industrial * ind);
        const q = foreignBuyPrice(c, g);
        if (outlet >= 1 && q.exportPrice > 0) M.buys[g] = [Math.max(1, Math.round(outlet * DEMAND.minOfferShare)), Math.max(1, Math.round(outlet)), q.price * BUY_PRICE.range[0] / q.exportPrice, q.price * BUY_PRICE.range[1] / q.exportPrice];
      }
      if (G.import === 0 && !(GOODS[g] || {}).noTrade) { // ce que le pays vend : une petite part de ce qu'il consomme (fer : de ce qu'il exporte)
        const flow = g === 'iron' ? ironProduction(c) * (P.ironExportRatio || 0) / (1 + (P.ironExportRatio || 0)) : consumptionYear(c, g) * ((P.sellScale || {})[g] || 1);
        const vol = toUnits(g, flow * (DEMAND.baseShare[c] || 0) / 12); // miroir : la part que Rasi capte chez eux, appliquée à leur capacité productive
        if (vol >= 1) M.sells[g] = [Math.max(1, Math.round(vol * DEMAND.minOfferShare)), Math.round(vol), ...((SELL_FACTORS[c] || {})[g] || DEMAND.sellFactor)];
      }
    }
  }
  for (const c of ['far']) for (const g of DEMAND.unlimitedGoods) {
    const old = MARKETS[c].buys[g];
    MARKETS[c].buys[g] = [old ? old[0] : 10, DEMAND.unlimited, ...(old ? [old[2], old[3]] : [1, 1.1])];
  }
}
// Accord de transit en vigueur (vers Irin) ; la guerre peut fermer la route d'Aarin
const activeTransit = () => state.transit && state.transit.endDay > state.day ? state.transit : null;
const aarinOpen = () => !state.aarinWarClosed;
function refreshTransitRoute() {
  const t = activeTransit(), R = ROUTES.irin;
  if (!t) return;
  R.weeks = ROUTES[t.via].weeks + TRANSIT.colWeeks;
  R.freightPerTon = ROUTES[t.via].freightPerTon + TRANSIT.colFreightPerTon; // fret terrestre des deux tronçons
}
// Le droit de transit, en part de la valeur
const transitFee = () => { const t = activeTransit(); return t ? t.fee : 0; };
// Chaque mois : la guerre d'Aarin, l'échéance du transit, les débouchés
function foreignMonth() {
  const r = makeRng(state.seed * 9173 + state.day);
  if (aarinOpen() && r() < TRANSIT.aarinCloseChance) { state.aarinWarClosed = true; addLog('Aarin : la guerre ferme la route de terre ce mois-ci.'); pushEvent('aarin', 1, 'La guerre ferme la route d’Aarin (vivres, transit vers Irin par Aarin).', goTo('foreign', 'Les pays')); }
  else if (!aarinOpen() && r() < TRANSIT.aarinReopenChance) { state.aarinWarClosed = false; addLog('Aarin : la route de terre rouvre.'); }
  if (state.transit && state.transit.endDay <= state.day) { archive('transit', state.transit, 'arrivé à terme'); addLog(`L’accord de transit avec ${MARKETS[state.transit.via].name} arrive à terme : Irin n’est plus joignable.`); state.transit = null; }
  refreshTransitRoute();
  foreignEconomyAnnual();
  refreshMarkets();
}
// Étude de marché : le dossier du pays visité (biens achetés et vendus, volumes, prix, concurrents, part de Rasi, leviers chiffrés)
function marketStudy(c) {
  refreshMarkets();
  const M = MARKETS[c], cap = captureShare(c), buys = [], sells = [];
  for (const g of FOREIGN_FAMILIES) {
    const imp = GOODS[g] && !GOODS[g].noTrade ? countryImports(c, g) : 0;
    if (imp <= 0) continue;
    const q = foreignBuyPrice(c, g), buy = M.buys[g];
    buys.push({ good: g, importsT: imp, outlet: buy ? buy[1] : 0, coefs: { prod: q.prod, demand: q.demand, living: q.living, coef: q.coef }, reference: q.reference, price: [q.price * BUY_PRICE.range[0], q.price * BUY_PRICE.range[1]] });
  }
  for (const [g, f] of Object.entries(M.sells || {})) sells.push({ good: g, factor: f.slice(2) });
  const competitors = ['Bahari (tout, au prix mondial)', ...Object.keys(COUNTRIES).filter(k => k !== c && k !== 'bahari' && FOREIGN_PROFILE[k].goods.food.import === 0).map(k => `${MARKETS[k].name} (vivres)`), ...(c !== 'miji' ? ['Miji (biens de consommation, savon)'] : [])];
  const rel = state.relations[c] ?? DIPLOMACY.relationStart;
  const levers = [
    ['Relation', `${fmt(rel)} → facteur ${fmt(cap.f.relation)} ; +10 points de relation : part × ${fmt((0.5 + (rel + 10) / 100) / cap.f.relation)}`],
    ['Régularité', `${fmt(regularity(c) * 100)} % des mois de contrat bien livrés (12 derniers mois) → facteur ${fmt(cap.f.regularity)} ; tout livrer : ${fmt(1)}`],
    ['Prix', `(prix des concurrents ÷ prix de Rasi)² : au prix départ Rasi de référence, facteur 1 ; 10 % moins cher : ${fmt(Math.pow(1 / 0.9, 2))}`],
    ['Route', routeOpen(c) ? 'ouverte' : (ROUTES[c] && ROUTES[c].mode === 'land' ? (c === 'irin' ? 'fermée : il faut un poste frontière et un accord de transit' : c === 'aarin' && !aarinOpen() ? 'fermée par la guerre' : 'fermée : il faut un poste frontière (avant-poste nord)') : 'ouverte')],
  ];
  state.marketFiles = state.marketFiles || {};
  state.marketFiles[c] = { day: state.day, pop: countryPop(c), share: cap.share, base: cap.base, buys, sells, competitors, levers };
  return state.marketFiles[c];
}
