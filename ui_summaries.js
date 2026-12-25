'use strict';
// Rasi – interface : synthèses de l'Intérieur, des Relations extérieures (offres, canaux) et des Chantiers.


// ---------- Intérieur : population, chômage, logement, immigration ----------
const unemploymentRate = () => state.hh && state.hh.actives ? state.hh.unemployed / state.hh.actives : 0;

function interiorSummaryHtml() {
  const h = state.hh || householdEstimate(), hs = housingState(), pop = totalPopulation(), R = refugeeState(), A = IMMIGRATION.countries.reduce((t, c) => t + arrivals12(c), 0), dm = state.demo || newDemo(), D = state.districts || [], ask = D.filter(d => districtAskDossier(d)).length, sick = hs.risk > 0.15 ? 'élevé' : hs.risk > 0.03 ? 'moyen' : 'faible';
  const t = recsLineHtml('interior') + finTile([['Population', fmtP(pop)], ['Arrivés en douze mois', fmtP(A)], ['Chômage', `${fmt(Math.round(unemploymentRate() * 1000) / 10)} %`, unemploymentRate() > 0.05 ? 'neg' : ''], ['Sans logement', hs.total >= 1 ? fmtP(hs.total) : 'personne', hs.total >= 1 ? 'neg' : ''], ['Risque sanitaire', sick, hs.risk > 0.03 ? 'neg' : '']]);
  const born = demoSum(dm.y, 'births'), dead = demoSum(dm.y, 'deaths') + demoSum(dm.y, 'famine') + demoSum(dm.y, 'fever'), H = (state.history || []).slice(-WEEKS_PER_YEAR * 10), ch = H.length > 20 && H[0].pop !== undefined ? `<div class="chart-card"><p class="chart-title"><b>Population</b></p>${seriesChart(H.filter((_, i) => i % 4 === 0), [['Habitants', r => r.pop]])}</div>` : '';
  const a = `${ch}<h3>Qui habite le pays</h3><table class="grid even free"><tr><th>Groupe</th><th>Personnes</th><th>Au chômage</th><th>Mal logés</th></tr>${Object.keys(state.groups).map(k => { const x = h.groups ? h.groups[k] : null; return `<tr><td>${GROUP_DEFS[k].name}</td><td>${fmtP(groupPop(state.groups[k]))}</td><td>${x && x.actives && x.unemployed >= 1 ? `${fmtP(x.unemployed / x.actives * 100)} %` : '—'}</td><td>${hs.precarious[k] >= 1 ? fmtP(hs.precarious[k]) : '—'}</td></tr>`; }).join('')}</table>`;
  const b = `<h3>À regarder</h3><table>${row(goBtn('Naissances et décès', 'interior', 'Population et statistiques', 'Démographie'), `${fmtP(born)} et ${fmtP(dead)} <small>cette année</small>`)}${row(goBtn('Réfugiés sans abri', 'interior', 'Réfugiés', 'Où ils vivent'), R.wait >= 1 ? `<span class="neg">${fmtP(R.wait)}</span>` : 'aucun')}${row(goBtn('Territoire administré', 'interior', 'Administration territoriale', 'Bureaux'), `${fmtP(coverageShare() * 100)} %`)}${row(goBtn('Districts', 'districts'), `${fmt(D.length)}${ask ? `, <span class="warn">${fmt(ask)} demande${ask > 1 ? 's' : ''} d’argent</span>` : ''}`)}${row('Politique d’immigration', `${immigrationPolicyName()} ${goBtn('Lois', 'council', undefined, undefined, 'Lois')}`)}</table>` + ownMinistryHtml('interior');
  return t + finSplit(a, b, 'half');
}
// Population et statistiques : les groupes
function popGroupsHtml() {
  const h = state.hh || householdEstimate(), hs = housingState(), pop = totalPopulation(), mad = k => state.discontent[k] || 0, sum = f => Object.keys(state.groups).reduce((t, k) => t + f(state.groups[k], h.groups ? h.groups[k] : null), 0);
  const act = sum(g => QS.reduce((t, q) => t + (g.actives[q] || 0), 0)), tile = finTile([['Population', fmtP(pop)], ['En âge de travailler', fmtP(act)], ['À leur charge', fmtP(pop - act)], ['Salariés', fmtP(sum((g, x) => x ? x.salariedN : 0))], ['À leur compte', fmtP(sum((g, x) => x ? x.indep : 0))]]);
  const L = Object.keys(state.groups).map(k => ({ k, g: state.groups[k], x: h.groups ? h.groups[k] : null, b: state.hh && state.hh.byGroup ? state.hh.byGroup[k] : null, n: groupPop(state.groups[k]) })), T = [
    ['Qui ils sont', r => `<small>${GROUP_DEFS[r.k].ethnicity}</small>`], ['Personnes', r => fmtP(r.n)], ['À charge', r => fmtP(r.g.dependents)],
    ...QS.map(q => [QUALIFICATIONS[q], r => fmtP(r.g.actives[q] || 0)]), ['Salariés', r => r.x ? fmtP(r.x.salariedN) : '—'], ['À leur compte', r => r.x ? fmtP(r.x.indep) : '—'], ['Chômeurs', r => r.x && r.x.unemployed >= 1 ? `<span class="neg">${fmtP(r.x.unemployed)}</span> <small>${fmtP(r.x.unemployed / Math.max(1, r.x.actives) * 100)} %</small>` : '—'],
    ['Revenu par mois', r => r.x ? eN(r.x.income * WEEKS_PER_MONTH) : '—'], ['Épargne', r => eN(r.g.savings)], ['Se nourrissent à', r => r.b && r.n ? `<span class="${r.b.coverage < 0.95 ? 'neg' : ''}">${fmtP(r.b.coverage * 100)} %</span>` : '—'], ['Mal logés', r => hs.precarious[r.k] >= 1 ? `<span class="neg">${fmtP(hs.precarious[r.k])}</span>` : '—'], ['Mécontentement', r => `<span class="${mad(r.k) > 50 ? 'neg' : ''}">${fmtP(mad(r.k))} <small>sur 100</small></span>`]];
  return tile + `<h3>Les groupes, côte à côte</h3><table class="grid even free" data-limit="16"><tr><th></th>${L.map(r => `<th>${GROUP_DEFS[r.k].name}</th>`).join('')}</tr>${T.map(([l, f]) => `<tr><td>${l}</td>${L.map(r => `<td>${f(r)}</td>`).join('')}</tr>`).join('')}</table>`;
}
// Démographie : l'année en cours par groupe, puis les années closes
function demographyHtml() {
  const dm = state.demo || newDemo(), keys = Object.keys(state.groups), v = (S, k, f) => (S[k] || {})[f] || 0, all = f => demoSum(dm.y, f), num = n => n >= 0.5 ? fmtP(n) : '—', kidsAll = keys.reduce((t, k) => t + childCount(state.groups[k]), 0), pop = totalPopulation();
  const h = finTile([['Naissances cette année', num(all('births'))], ['Décès, âge et maladie', num(all('deaths'))], ['Morts de faim ou d’épidémie', num(all('famine') + all('fever')), all('famine') + all('fever') >= 1 ? 'neg' : ''], ['Départs', num(all('left')), all('left') >= 1 ? 'neg' : ''], ['Enfants', pop ? `${fmtP(kidsAll / pop * 100)} %` : '—']]);
  const age = [['0 à 5 ans', 0, 6], ['6 à 11 ans', 6, 12], ['12 à 17 ans', 12, 18]].map(([l, a, b]) => [l, k => kidsOf(state.groups[k]).slice(a, b).reduce((t, n) => t + n, 0)]);
  const G = `<h3>Les âges</h3><table class="grid even free"><tr><th></th>${keys.map(k => `<th>${GROUP_DEFS[k].name}</th>`).join('')}</tr>${[...age, ['Adultes au travail', k => QS.reduce((t, q) => t + (state.groups[k].actives[q] || 0), 0)], ['Adultes à charge', k => Math.max(0, state.groups[k].dependents - childCount(state.groups[k]))]].map(([l, f]) => `<tr><td>${l}</td>${keys.map(k => `<td>${num(f(k))}</td>`).join('')}</tr>`).join('')}</table>`;
  const Y = `<h3>Cette année</h3><table class="grid even free"><tr><th></th>${keys.map(k => `<th>${GROUP_DEFS[k].name}</th>`).join('')}</tr>${[['Naissances', 'births'], ['Décès, âge et maladie', 'deaths'], ['Morts de faim', 'famine'], ['Morts d’épidémie', 'fever'], ['Départs', 'left'], ['Jeunes devenus actifs', 'young']].map(([l, f]) => `<tr><td>${l}</td>${keys.map(k => `<td>${num(v(dm.y, k, f))}</td>`).join('')}</tr>`).join('')}</table>`;
  const P = dm.hist.length ? `<h3>Les années closes</h3><table class="grid even free"><tr><th>Année</th><th>Population au 1er janvier</th><th>Naissances</th><th>Décès, âge et maladie</th><th>Morts de faim ou d’épidémie</th><th>Départs</th><th>Jeunes devenus actifs</th></tr>${dm.hist.slice(-8).reverse().map(r => `<tr><td>${r.year}</td><td>${fmtP(r.pop)}</td><td>${num(demoSum(r.by, 'births'))}</td><td>${num(demoSum(r.by, 'deaths'))}</td><td>${num(demoSum(r.by, 'famine') + demoSum(r.by, 'fever'))}</td><td>${num(demoSum(r.by, 'left'))}</td><td>${num(demoSum(r.by, 'young'))}</td></tr>`).join('')}</table>` : '';
  return h + finSplit(G, Y, 'half') + P;
}

// ---------- Relations extérieures : missions, offres, relations ----------
// L'état actuel d'une offre, en clair
function offerState(o) {
  if (o.kind === 'transit') return `accord de transit vers Irin : droit de ${fmt(o.fee * 100)} % de la valeur, ${fmt(o.years)} ans${o.cap ? `, au plus ${fmt(o.cap)} t par mois` : ''}`;
  if (o.kind === 'agreement') return `accord commercial : ${agreementText(o)} ; ${fmt(o.years)} ans${o.customsCut ? ', douane réduite' : ''}`;
  if (o.kind === 'loan') return `prête ${fmt(o.amount)} sur ${fmt(o.years)} ans à ${pct1(o.rate)} % (mensualité ${fmt(o.monthly)}) ; garantie : ${guaranteeText(o.guarantee)}`;
  if (o.kind === 'buyer') return `achète ${cargo(o.good, o.monthly)} par mois à ${fmt(o.price)} départ Rasi, ${fmt(o.months)} mois, préavis ${fmt(o.notice ?? DIPLOMACY.noticeMonths)} mois${o.condition ? ` ; ${o.condition}` : ''}`;
  return `vend ${cargo(o.good, o.monthly || 1)} par mois, livrés chaque mois, à ${fmt(o.factor * GOODS[o.good].importPrice)}, ${fmt(o.months)} mois${o.condition ? ` ; ${o.condition}` : ''}`;
}
// Rentabilité d'une offre d'achat ou de vente (repère pour le joueur)
function offerGain(o) {
  if (o.kind === 'buyer') {
    const land = ROUTES[o.country].mode === 'land', unit = localUnitCost(o.good);
    const toBorder = land ? (borderDepot() ? landCost(o.good, portDepot(), borderDepot()) : LAND.costPerTonKm * GOODS[o.good].tons * 90) : 0;
    const cost = unit === null ? null : unit + toBorder;
    return cost === null ? 'pas de production locale' : o.price > cost ? `<span class="pos">rentable : coût de revient ${fmt(cost)}</span>` : `<span class="warn">à perte : coût de revient ${fmt(cost)}</span>`;
  }
  if (o.kind === 'supplier') {
    const R = ROUTES[o.country], landed = (GOODS[o.good].importPrice * o.factor + R.freightPerTon * GOODS[o.good].tons) * (1 + customsRate()), now = marketPrice(o.good);
    const month = ` ; environ ${fmt(landed * (o.monthly || 1))} par mois`;
    return landed < now - 0.5 ? `<span class="pos">rendu ${fmt(landed)}, contre ${fmt(now)} aujourd’hui</span>${month}` : `<span class="warn">rendu ${fmt(landed)}, pas mieux que ${fmt(now)}</span>${month}`;
  }
  return '';
}
// Ce qu'on sait des limites du partenaire (révélé par ses refus et ses contre-offres)
function knownLimitsText(o) {
  const k = o.known || {}, out = [];
  if (k.maxPrice) out.push(`prix au plus ${fmt(k.maxPrice)}`);
  if (k.maxVol) out.push(`volume au plus ${cargo(o.good, k.maxVol)} par mois`);
  if (k.minFactor) out.push(`prix au moins ${fmt(k.minFactor * GOODS[o.good].importPrice)}`);
  if (k.minRate) out.push(`taux au moins ${pct1(k.minRate)} %`);
  if (k.maxAmount) out.push(`montant au plus ${fmt(k.maxAmount)}`);
  if (k.maxYears) out.push(`durée au plus ${fmt(k.maxYears)} ans`);
  if (k.minFee) out.push(`droit de transit au moins ${fmt(k.minFee * 100)} %`);
  return out.length ? out.join(' ; ') : 'rien encore : un refus ou une contre-offre les révèle';
}
// Lot R14a : l'arrivée d'une délégation de renouvellement met la partie en pause et ouvre l'offre (Relations extérieures, ou le Gouverneur sans elles)
function renewalAlarm(o) {
  setSpeed(0);
  ui.project = null; ui.enterprise = null; ui.cellView = null;
  ui.tab = 0;
  if (ministryShown('foreign')) {
    ui.bureau = 'foreign'; ui.portfolio = ui.portfolio || {}; ui.portfolio.foreign = 'foreign';
    ui.secs.foreign = 'Offres'; ui.subs = ui.subs || {}; ui.subs['foreign|Offres'] = 'Offres';
  } else ui.bureau = 'governor';
  toast(`Renouvellement à décider avec ${MARKETS[o.country].name} : partie en pause.`);
}
// Lot R14a : le bilan du mois d'un bien du contrat à renouveler, et le surplus net aujourd'hui et après le renouvellement au volume proposé
function renewalBalanceHtml(o) {
  const goods = [];
  if (o.kind === 'buyer') { const c = state.contracts.find(x => x.id === o.renewOf); goods.push({ g: o.good, old: c ? c.monthly : o.monthly, now: o.monthly, imp: false }); }
  else if (o.kind === 'supplier') { const s = (state.suppliers[o.country] || {})[o.good]; goods.push({ g: o.good, old: s ? (s.monthly || 0) : o.monthly, now: o.monthly, imp: true }); }
  else if (o.kind === 'agreement') for (const l of o.lines) if (l.side === 'buy') goods.push({ g: l.good, old: 0, now: 0, imp: false, agreement: true });
  return goods.map(x => {
    const b = goodMonth(x.g), s0 = netSurplus(x.g, x.imp), s1 = x.imp ? s0 + x.now - x.old : s0 + x.old - x.now;
    const sur = (s, label) => `<span class="${s < -0.005 ? 'neg' : ''}">${label} ${s < -0.005 ? '−' : ''}${cargo(x.g, Math.abs(s))}</span>`;
    return row(`Bilan du mois · ${GOODS[x.g].name.toLowerCase()}`,
      `production ${cargo(x.g, b.prod)}, consommation intérieure ${cargo(x.g, b.use)}, exportations (tous contrats) ${cargo(x.g, b.exp)}${x.imp ? `, importations ${cargo(x.g, b.imp)}` : ''}<br>`
      + (x.agreement ? `${sur(s0, 'surplus net aujourd’hui')} <small>(un accord fixe un plafond de vente, pas un volume obligatoire)</small>`
        : `${sur(s0, 'surplus net aujourd’hui')} ; ${sur(s1, `après le renouvellement à ${cargo(x.g, x.now)} par mois`)}${s1 < -0.005 ? ' <small class="warn">le pays ne produirait pas de quoi tenir ce volume</small>' : ''}`));
  }).join('');
}
function offerCard(o) {
  const name = MARKETS[o.country].name, rel = state.relations[o.country] ?? DIPLOMACY.relationStart, b = relationBoost(o.country);
  const [a1, a2] = NEGOTIATION.answerWeeks;
  const status = o.pending ? `<span class="stamp amber">En attente</span> réponse vers le ${shortDate(o.pending.dueDay)}` : o.locked ? '<span class="stamp">Négociation close</span>' : o.round ? '<span class="stamp blue">Contre-offre</span>' : '<span class="stamp blue">Offre</span>';
  let html = `<div class="card offer"><h4>${name} · ${o.kind === 'buyer' ? 'achat' : o.kind === 'supplier' ? 'vente' : o.kind === 'loan' ? 'prêt' : o.kind === 'transit' ? 'transit' : 'accord'}${o.good ? ' · ' + GOODS[o.good].name.toLowerCase() : ''} ${status}</h4><table>`;
  const regText = o.kind === 'supplier'
    ? r => `${fmt(r * 100)} % des cargaisons déchargées à l’heure (moins de ${fmt(RENEWAL.supplierDelayOkDays)} jours de retard) : ${r >= RENEWAL.goodShare ? `jusqu’à +${fmt(RENEWAL.moreVolume * 100)} % de volume` : r < RENEWAL.badShare ? `−${fmt(RENEWAL.lessVolume * 100)} % de volume` : 'mêmes volumes'}`
    : r => `${fmt(r * 100)} % des mois bien livrés : ${r >= RENEWAL.goodShare ? `jusqu’à +${fmt(RENEWAL.moreVolume * 100)} % de volume` : r < RENEWAL.badShare ? 'moins de volume et un prix plus bas' : 'mêmes volumes'}`;
  if (o.renewal) html += row('Renouvellement', `délégation venue à Rasi trois mois avant le terme (sans frais)${o.regularity !== undefined ? ` ; ${regText(o.regularity)}` : ''} ; il prend la suite au terme, sans préavis. Sans réponse avant le ${shortDate(o.expiresDay)}, l’engagement prend fin, sans perte de relation.`) + renewalBalanceHtml(o)
    + row('Si vous refusez', `l’engagement se termine au terme (${shortDate(o.expiresDay)}), sans perte de relation.`);
  html += row('Offre actuelle', offerState(o));
  const gain = offerGain(o);
  if (gain) html += row('Rentabilité', gain);
  html += row('Limites connues', knownLimitsText(o));
  html += row('Relation', Math.abs(b) < 1e-9 ? `${fmt(rel)} : neutre, sans effet sur ses limites` : `${fmt(rel)} : limites ${b > 0 ? 'élargies' : 'resserrées'} de ${fmt(Math.abs(b) * 100)} % ${b > 0 ? '(au-dessus de 50)' : '(sous 50)'}`);
  html += row('Tour', `${fmt(Math.min(NEGOTIATION.rounds, (o.round || 0) + (o.locked ? 0 : 1)))} sur ${fmt(NEGOTIATION.rounds)}${o.locked ? ' (terminé)' : ''}`);
  html += row('Délai de réponse', `${fmt(a1)} à ${fmt(a2)} semaines après une contre-proposition (l’envoyé consulte sa marge de manœuvre)`);
  html += row('Expire', shortDate(o.expiresDay));
  html += '</table>';
  const log = o.log || [];
  if (log.length) html += '<table class="grid"><tr><th>Tour</th><th>Rasi demande</th><th>Réponse</th></tr>' + log.map(e => `<tr><td>${fmt(e.round)}<br><small>${shortDate(e.day)}</small></td><td>${e.ask}</td><td>${e.answer ? `${name} ${e.answer}${e.answerDay ? ` <small>(${shortDate(e.answerDay)})</small>` : ''}` : '<small>en attente</small>'}</td></tr>`).join('') + '</table>';
  else if (o.history && o.history.length) html += `<p><small>${o.history.join(' ')}</small></p>`;
  html += `<p>${button('accept-offer', o.kind === 'loan' ? 'Emprunter' : o.kind === 'agreement' || o.kind === 'transit' ? 'Signer l’accord' : o.kind === 'buyer' ? 'Signer' : 'Retenir', `data-id="${o.id}"`)} ${counterButton(o)} ${button('reject-offer', 'Écarter', `data-id="${o.id}"`)}</p>`;
  if (ui.counter === o.id && !o.pending && !o.locked) html += `<table>${counterFormHtml(o)}</table>`;
  return html + '</div>';
}
// ================= La Justice (24 décembre 2026, avis de l'auteur sur les écrans 112 à 114) : une page, un concept =================
const jPc = v => `${fmtP(v * 100)} %`, jMonths = d => d < 0.5 ? 'moins d’un mois' : `${fmtP(d)} mois`, jLaw = k => FOUNDING_CHOICES.justice[k].options[justiceOpt(k)].name;
const lawsLink = (label, page = 'Lois') => goBtn(label, 'council', undefined, undefined, page);
// Le résumé : le pays, puis les districts, et où appuyer
// ---------- La Santé : les malades par cause, le paludisme, la quinine, les hôpitaux, les dispensaires, ce que la médecine apprend, les années ----------
const MED_MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avril', 'Mai', 'Juin', 'Juill.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
const medPc = v => `${fmt(Math.round(v * 1000) / 10)} %`;
function healthSummaryHtml() {
  const M = medState(), m = M.m, y = M.y.by, pop = totalPopulation(), cov = healthCoverage(), dead = medSum(m, 'dead'), months = quinineMonths(), H = hospitals();
  const open = k => { const S = { malaria: ['med'], water: ['med'], birth: ['mat'], accident: ['chir'], epidemic: ['cont'] }[k]; return S.some(wardOpen); };
  const next = { malaria: () => cov < 0.6 ? 'des dispensaires' : M.quinine.met < 0.9 ? 'de la quinine' : !open('malaria') ? 'un hôpital' : 'la suite de la médecine', water: () => 'l’eau propre et l’évacuation dans les villes', birth: () => open('birth') ? 'une maternité plus proche' : 'une maternité', accident: () => open('accident') ? 'l’inspection du travail' : 'une chirurgie', epidemic: () => open('epidemic') ? 'du savon et de l’eau propre' : 'un service des contagieux' };
  const rows = Object.keys(MED_CAUSES).map(k => { const r = m[k] || { cases: 0, treated: 0, dead: 0 }, Y = (y[k] || {}).dead || 0; return `<tr><td>${MED_CAUSES[k]}</td><td>${r.cases >= 0.5 ? fmtP(r.cases) : '—'}</td><td>${r.cases >= 0.5 ? jPc(Math.min(1, r.treated / r.cases)) : '—'}</td><td class="${r.dead >= 1 ? 'neg' : ''}">${r.dead ? fmtP(r.dead) : '—'}</td><td>${Y ? fmtP(Y) : '—'}</td><td>${next[k]()}</td></tr>`; }).join('');
  const D = (state.districts || []).map(d => { const C = state.cells.filter(c => c.pop > 0 && districtOf(c) === d), p = C.reduce((t, c) => t + c.pop, 0); return { d, p, h: p ? C.reduce((t, c) => t + c.pop * (c.health || 0), 0) / p : 0, s: p ? C.reduce((t, c) => t + c.pop * (c.sick || 0), 0) / p : 0 }; }).filter(x => x.p > 0).sort((a, b) => b.p * (1 - b.h) - a.p * (1 - a.h));
  const a = `<h3>De quoi l’on tombe malade${M.month !== undefined ? `, ${MED_MONTHS[M.month].toLowerCase()}` : ''}</h3>${M.month === undefined ? '<p>Le premier relevé vient au changement de mois.</p>' : `<table class="grid even free"><tr><th>Cause</th><th>Touchés</th><th>Soignés</th><th>Morts du mois</th><th>Morts de l’année</th><th>Ce qui aiderait le plus</th></tr>${rows}</table>`}`;
  const b = `<h3>Par district</h3>${D.length ? `<table class="grid even free" data-limit="10"><tr><th>District</th><th>Habitants</th><th>À portée de soins</th><th>Travail perdu</th></tr>${D.map(x => `<tr><td>${esc(x.d.name.replace(/^District d(e |u |’)/, ''))}</td><td>${fmtP(x.p)}</td><td class="${x.h < 0.4 ? 'neg' : ''}">${jPc(x.h)}</td><td>${medPc(x.s)}</td></tr>`).join('')}</table>` : '<p>Aucun district encore.</p>'}<table>${row('Qui paie les soins', FOUNDING_CHOICES.health.payeur.options[careLaw()].name)}</table><p>${lawsLink('Loi sur les soins')}</p>`;
  return '<h3>La santé du pays</h3>' + finTile([['Morts du mois, maladie et accidents', dead ? fmtP(dead) : '—', dead / Math.max(1, pop) > 0.002 ? 'neg' : ''], ['Travail perdu par la maladie', medPc(M.lost || 0), M.lost > 0.04 ? 'neg' : ''], ['À portée d’un dispensaire', jPc(cov), cov < 0.4 ? 'neg' : ''], ['Hôpitaux', H.length ? goBtn(fmtP(H.length), 'health', 'Hôpitaux', 'Les hôpitaux') : '—'], ['Quinine en réserve', M.quinine.plan > 0.05 ? goBtn(`${fmt(months)} mois`, 'health', 'Paludisme', 'La quinine') : '—', M.quinine.plan > 0.05 && months < 1 ? 'neg' : '']]) + finSplit(a, b);
}
function malariaHtml() {
  const M = medState(), R = MED, r = M.m.malaria || { cases: 0, treated: 0, dead: 0 }, max = Math.max(...R.season), Y = (M.y.by.malaria || {}).dead || 0, fresh = Object.values(M.fresh).reduce((a, b) => a + b, 0), kids = Object.values(state.groups).reduce((t, g) => t + kidsOf(g).slice(0, R.kidAge).reduce((a, b) => a + b, 0), 0);
  const WHERE = { very: 'Bord du fleuve et de la lagune', high: 'Côte et plaine', mid: 'Plateau et cols', low: 'Montagne' };
  const a = `<h3>Selon le lieu</h3><table class="grid even free"><tr><th>Lieu</th><th>Paludisme</th><th>Habitants</th><th>Accès du mois</th><th>Pour 100 habitants</th><th>À portée de soins</th></tr>${Object.keys(WHERE).map(k => { const B = M.by[k]; return `<tr><td>${WHERE[k]}</td><td>${R.malaria[k].name}</td><td>${B ? fmtP(B.pop) : '—'}</td><td>${B ? fmtP(B.cases) : '—'}</td><td>${B && B.pop ? fmt(Math.round(B.cases / B.pop * 1000) / 10) : '—'}</td><td>${B && B.pop ? jPc(B.care / B.pop) : '—'}</td></tr>`; }).join('')}</table>
<h3>Les plus exposés</h3><table>${row('Enfants de moins de cinq ans', `${fmtP(kids)} ; quatre morts sur cinq sont parmi eux`)}${row('Nouveaux venus', `${fmtP(fresh)} ; deux fois plus touchés pendant deux ans`)}</table>`;
  const b = `<h3>Selon le mois</h3><div class="med-bars">${R.season.map((v, i) => `<div class="${v > 1.1 ? 'wet' : ''}${i === M.month ? ' now' : ''}"><span>${MED_MONTHS[i]}</span><i style="width:${Math.round(v / max * 100)}%"></i></div>`).join('')}</div><p class="sub">Les grandes pluies vont d’avril à juillet, les petites de septembre à novembre.</p>`;
  return '<h3>Le paludisme</h3>' + finTile([['Accès du mois', r.cases ? fmtP(r.cases) : '—'], ['Soignés', r.cases ? jPc(r.treated / r.cases) : '—'], ['Morts du mois', r.dead ? fmtP(r.dead) : '—', r.dead ? 'neg' : ''], ['Morts de l’année', Y ? fmtP(Y) : '—', Y ? 'neg' : ''], ['Quinine', M.quinine.need > 0.05 ? `${jPc(M.quinine.met)} des besoins` : '—', M.quinine.need > 0.05 && M.quinine.met < 0.9 ? 'neg' : '']]) + finSplit(a, b);
}
function quinineHtml() {
  const Q = medState().quinine, K = MED.quinine, on = Q.policy === 'all', ask = Math.max(1, Math.ceil(Q.plan * K.months));
  const a = `<h3>À qui elle va</h3><table class="grid even free"><tr><th>Choix</th><th>Ce que cela fait</th><th></th></tr><tr><td>Les malades</td><td>On soigne ceux qui ont la fièvre.</td><td>${on ? button('quinine-policy', 'Choisir', 'data-v="sick" class="small"') : '<b>choisi</b>'}</td></tr><tr><td>Les malades, les petits enfants et les nouveaux venus</td><td>Une dose régulière aux plus fragiles, là où il y a un dispensaire. Il en faut bien plus.</td><td>${on ? '<b>choisi</b>' : button('quinine-policy', 'Choisir', 'data-v="all" class="small"')}</td></tr></table><p class="sub">Sans quinine, les soins contre le paludisme ne valent que ${fmt(MED.noQuinine * 100)} % de ce qu’ils valent avec.</p>`;
  const b = `<h3>Les commandes</h3><table>${row('Commande automatique', `${Q.auto ? `oui, dès qu’il reste moins de ${fmt(K.low)} mois` : 'arrêtée'} ${button('quinine-auto', Q.auto ? 'Arrêter' : 'Reprendre', 'class="small"')}`)}${row('Prix', `${fmt(K.price)} le kg, à ${MARKETS[K.from].name}`)}${row('Délai', `${fmt(K.weeks)} semaines de mer`)}${Q.orders.map(o => row(`Arrivée vers le ${shortDate(o.due)}`, `${fmt(o.kg)} kg, ${fmt(o.v)}`)).join('')}</table>${Q.plan > 0.05 ? `<p>${button('quinine-order', `Commander ${fmt(ask)} kg (${fmt(ask * K.price)})`)}</p>` : '<p>Aucun dispensaire n’en demande encore.</p>'}`;
  return '<h3>La quinine</h3>' + finTile([['En réserve', `${fmt(Q.stock)} kg`], ['Besoin d’un mois moyen', `${fmt(Q.plan)} kg`], ['De quoi tenir', Q.plan > 0.05 ? `${fmt(quinineMonths())} mois` : '—', Q.plan > 0.05 && quinineMonths() < 1 ? 'neg' : ''], ['En mer', quinineComing() ? `${fmt(quinineComing())} kg` : '—'], ['Coût d’un mois moyen', eN(Q.plan * K.price)]]) + finSplit(a, b);
}
function hospitalsHtml() {
  const H = hospitals(), crew = WAGES.T + WAGES.Q + 2 * WAGES.N, going = state.projects.filter(p => p.type === 'hospital' && ['planned', 'queued', 'active'].includes(p.status)), name = o => esc(placeName(cellAt(o.x, o.y)));
  const served = k => { let p = 0, t = 0; for (const c of state.cells) if (c.pop > 0) { p += c.pop; t += c.pop * wardAt(k, c); } return p ? t / p : 0; };
  const a = `<h3>Les services, hôpital par hôpital</h3>${H.length || going.length ? `<table class="grid even free" data-limit="10"><tr><th>Hôpital</th>${Object.values(WARDS).map(w => `<th>${w.name}</th>`).join('')}<th>Par mois</th></tr>${H.map(o => `<tr><td>${name(o)}</td>${Object.keys(WARDS).map(k => { const on = wardsOf(o).includes(k); return `<td>${on ? 'ouvert ' : ''}${button('ward-set', on ? 'Fermer' : 'Ouvrir', `data-id="${o.x},${o.y}" data-k="${k}" data-on="${on ? '' : 1}" class="small"`)}</td>`; }).join('')}<td>${eN(officeOpex(o))}</td></tr>`).join('')}${going.map(p => `<tr><td>${name(p)}, en chantier</td><td colspan="4">${p.status === 'active' ? `${fmtP(p.progress * 100)} %` : 'dans la file'}</td><td></td></tr>`).join('')}<tr><td><b>Habitants servis</b></td>${Object.keys(WARDS).map(k => `<td><b>${jPc(served(k))}</b></td>`).join('')}<td></td></tr></table>` : '<p>Aucun hôpital. Un blessé grave ou un accouchement difficile n’a personne.</p>'}
<table>${Object.entries(WARDS).map(([k, w]) => row(w.name, w.what)).join('')}</table>`;
  const S = ministryActive('health') ? hospitalSpots().filter(c => !H.some(o => o.x === c.x && o.y === c.y)).slice(0, 9).map(c => ({ c, d: jailDraft(c, 'hospital') })).filter(x => x.d) : [];
  const b = `<h3>Bâtir</h3>${!ministryActive('health') ? '<p>Il faut d’abord un ministère de la Santé.</p>' : S.length ? `<table class="grid even free"><tr><th>Ville</th><th>Habitants</th><th>Coût</th></tr>${S.map(({ c, d }) => `<tr><td>${esc(placeName(c))}</td><td>${fmtP(c.pop)}</td><td>${button('page-build', eN(d.cost), `data-type="hospital" data-x="${c.x}" data-y="${c.y}" class="small" title="Bâtir un hôpital"`)}</td></tr>`).join('')}</table>` : '<p>Aucune ville n’a la place.</p>'}<p class="sub">Un médecin (D), puis une équipe par service : 1 T, 1 Q et 2 N, ${eN(crew)} par mois. Un service soigne ${fmt(MED.ward.capacity)} habitants, à ${fmt(MED.ward.zeroKm)} km au plus. S’il est fermé ici, ses malades vont à l’hôpital voisin qui l’a.</p>`;
  return '<h3>Les hôpitaux</h3>' + finTile([['Hôpitaux', H.length ? fmtP(H.length) : '—'], ['Services ouverts', H.length ? fmtP(H.reduce((t, o) => t + wardsOf(o).length, 0)) : '—'], ['Coût par mois', H.length ? eN(H.reduce((t, o) => t + officeOpex(o), 0)) : '—'], ['Quarantaine au port', quarantineOn() ? 'tenue' : 'non']]) + finSplit(a, b);
}
function dispensariesHtml() {
  const L = state.offices.filter(o => o.type === 'dispensary'), M = medState(), T = [...(state.districts || []).map(d => ({ n: d.name, id: d.id, C: state.cells.filter(c => c.pop > 0 && districtOf(c) === d), O: L.filter(o => districtOf(cellAt(o.x, o.y)) === d) })), { n: 'Hors district', C: state.cells.filter(c => c.pop > 0 && !districtOf(c)), O: L.filter(o => !districtOf(cellAt(o.x, o.y))) }].filter(x => x.C.length || x.O.length).map(x => ({ ...x, p: x.C.reduce((t, c) => t + c.pop, 0) })).sort((a, b) => b.p - a.p);
  const full = o => o.district ? districtOfficeFill(o) : staffed('health');
  return '<h3>Les dispensaires</h3>' + finTile([['Dispensaires', L.length ? fmtP(L.length) : '—'], ['Équipes en place', L.length ? jPc(L.reduce((t, o) => t + full(o), 0) / L.length) : '—', L.length && L.reduce((t, o) => t + full(o), 0) / L.length < 0.7 ? 'neg' : ''], ['À portée de soins', jPc(healthCoverage())], ['Visites du mois', M.visits >= 1 ? fmtP(M.visits) : '—']])
    + `<table class="grid even free" data-limit="14"><tr><th>District</th><th>Habitants</th><th>Dispensaires</th><th>Équipes en place</th><th>À portée de soins</th><th>Il en faudrait</th></tr>${T.map(x => { const h = x.p ? x.C.reduce((t, c) => t + c.pop * (c.health || 0), 0) / x.p : 0, more = Math.max(0, Math.ceil(x.p * 0.8 / OFFICE_TYPES.dispensary.capacity) - x.O.length); return `<tr><td>${esc(x.n)}</td><td>${fmtP(x.p)}</td><td>${x.O.length || '—'}</td><td>${x.O.length ? jPc(x.O.reduce((t, o) => t + full(o), 0) / x.O.length) : '—'}</td><td class="${h < 0.4 ? 'neg' : ''}">${jPc(h)}</td><td>${more ? `${fmtP(more)} de plus` : 'assez'}</td></tr>`; }).join('')}</table>
<p class="sub">Un dispensaire : 1 T, 1 Q et 2 N, pour ${fmt(OFFICE_TYPES.dispensary.capacity)} habitants, à ${fmt(HEALTH.zeroKm)} km au plus. Chaque district bâtit et paie les siens. ${goBtn('Les districts', 'interior')}</p>`;
}
function medStepsHtml() {
  const S = medState().steps, y = gameDate().getUTCFullYear(), known = Object.entries(MED_STEPS).filter(([k, K]) => y >= K.from || S[k]);
  return '<h3>Ce qu’on apprend</h3>' + (known.length ? `<table class="grid even free"><tr><th>Découverte</th><th>Ce que cela change</th><th>Il faut</th><th>Durée</th><th></th></tr>${known.map(([k, K]) => { const s = S[k], e = medStepBlocked(k); return `<tr><td>${K.name}</td><td>${K.text}</td><td>un service ${WARDS[K.ward].of}</td><td>${fmt(K.months)} mois</td><td>${s ? s.done ? `en place depuis le ${shortDate(s.done)}` : `prêt vers le ${shortDate(s.end)}` : e && e !== NO_MONEY ? `<small>${e}</small>` : button('med-step', `Lancer (${fmt(K.cost)})`, `data-k="${k}" class="small"`)}</td></tr>`; }).join('')}</table>` : '<p>Rien de neuf dans le monde pour l’instant.</p>') + '<p class="sub">Une découverte arrive ici quand le monde la connaît. La somme paie le matériel et la formation, à l’étranger.</p>';
}
function healthYearsHtml() {
  const M = medState(), H = [...M.hist, { year: M.y.year, by: M.y.by, pop: totalPopulation(), now: true }].slice(-12).reverse(), K = Object.keys(MED_CAUSES);
  return `<h3>Les morts par cause, année par année</h3><table class="grid even free"><tr><th>Année</th><th>Habitants</th>${K.map(k => `<th>${MED_CAUSES[k]}</th>`).join('')}<th>Total</th><th>Pour 1 000 habitants</th></tr>${H.map(r => { const t = medSum(r.by, 'dead'); return `<tr><td>${r.year}${r.now ? ', en cours' : ''}</td><td>${fmtP(r.pop)}</td>${K.map(k => `<td>${(r.by[k] || {}).dead ? fmtP(r.by[k].dead) : '—'}</td>`).join('')}<td><b>${t ? fmtP(t) : '—'}</b></td><td>${r.now ? '—' : fmt(Math.round(t / Math.max(1, r.pop) * 10000) / 10)}</td></tr>`; }).join('')}</table>`;
}
function justiceSummaryHtml() {
  const J = justiceState(), L = justiceByDistrict(), rate = x => x.pop > 0 ? x.crimes / x.pop * 12000 : 0;
  const push = x => x.court < 0.5 ? 'un juge : trop de gens sont loin d’un tribunal' : x.police < 0.6 ? 'la police : trop peu de gens à portée d’un poste' : rate(x) > 24 ? 'le travail et les vivres : police et juge y sont déjà' : '';
  const open = J.trials.length + (J.litige ? 1 : 0) + casesState().open.length;
  return '<h3>La justice dans le pays</h3>' + finTile([['Délai de jugement', jMonths(J.delay), J.delay > JUSTICE.fairMonths * 2 ? 'neg' : ''], ['Habitants bien jugés', jPc(J.share), J.share < 0.5 ? 'neg' : ''], ['Crimes par an, pour 1 000', fmt(Math.round(J.crime * 120) / 10), J.crime > 2 ? 'neg' : ''], ['Détenus', `${fmtP(J.held + J.convicts)} pour ${fmtP(heldRoom() + prisons().length * JUSTICE.prisonPlaces)}`, J.crowd > 1 ? 'neg' : ''], ['Affaires en cours', goBtn(fmt(open), 'justice', 'Affaires', 'En cours')], ['Confiance du privé', jPc(justiceConfidence()), justiceConfidence() < 0.9 ? 'neg' : '']])
    + `<h3>Par district</h3>${L.length ? `<table class="grid even free" data-limit="12"><tr><th>District</th><th>Habitants</th><th>Crimes par an, pour 1 000</th><th>À portée d’un juge</th><th>À portée de la police</th><th>Où appuyer</th></tr>${L.map(x => `<tr><td>${x.d ? esc(x.d.name) : 'Hors district'}</td><td>${fmtP(x.pop)}</td><td class="${rate(x) > 24 ? 'neg' : ''}">${fmt(Math.round(rate(x) * 10) / 10)}</td><td class="${x.court < 0.5 ? 'neg' : ''}">${jPc(x.court)}</td><td class="${x.police < 0.6 ? 'neg' : ''}">${jPc(x.police)}</td><td>${push(x) || '—'}</td></tr>`).join('')}</table>` : note('Aucun habitant à juger.')}`;
}
function justiceCourtsHtml() {
  const J = justiceState(), C = courts(), P = peaces(), D = state.labor && state.labor.fill.D < 0.95, T = [...C.map(o => ['Tribunal', o]), ...P.map(o => ['Justice de paix', o])];
  const a = `<h3>Où l’on juge</h3>${T.length ? `<table class="grid even free" data-limit="12"><tr><th>Lieu</th><th>Ville</th><th>Personnel</th><th>Par mois</th></tr>${T.map(([n, o]) => `<tr><td>${n}</td><td>${esc(placeName(cellAt(o.x, o.y)))}</td><td>${crewText(OFFICE_TYPES[o.type].staff)}</td><td>${eN(OFFICE_TYPES[o.type].opexMonth)}</td></tr>`).join('')}</table>` : '<p>Aucun tribunal : le préfet juge près de la préfecture.</p>'}<p>${goBtn('Bâtir un tribunal : Chantiers', 'construction', null, null, 'Projets')}</p>`;
  const b = `<h3>Les règles</h3><table>${row('Qui juge', jLaw('juge'))}${row('Où l’on juge', jLaw('acces'))}${D ? row('Diplômés', `<span class="warn">${jPc(state.labor.fill.D)} de leurs postes sont pourvus</span>`) : ''}</table><p>${lawsLink('Loi sur la justice')}</p><p class="sub">Jusqu’à ${fmt(JUSTICE.fairMonths)} mois, un jugement vaut tout son poids. À ${fmt(JUSTICE.lostMonths)}, plus rien. Un tribunal suffit pour environ 5 000 habitants.</p>`;
  return '<h3>Tribunaux</h3>' + finTile([['Affaires portées par mois', fmtP(J.brought || 0)], ['Jugées au tribunal', `${fmtP(Math.min(J.judged, courtCapacity()))} sur ${fmtP(courtCapacity())} possibles`], ['Jugées au village', P.length ? `${fmtP(J.peace || 0)} sur ${fmtP(peaceCapacity())} possibles` : '—'], ['En attente', fmtP(J.pending), J.delay > JUSTICE.fairMonths ? 'neg' : ''], ['Délai', jMonths(J.delay), J.delay > JUSTICE.fairMonths * 2 ? 'neg' : '']]) + finSplit(a, b);
}
// Les affaires qui ont un nom : à gauche la liste, à droite celle qu'on ouvre
const CASE_KIND = { terre: 'Un champ pris', licence: 'Une licence refusée', garde: 'Une garde trop longue', litige: 'Un litige' };
function caseRows(past) {
  const J = justiceState(), G = casesState();
  if (past) return [...(J.past || []).map((e, i) => ({ id: 'e' + i, day: e.day, kind: CASE_KIND[e.kind] || 'Une affaire', who: e.kind === 'litige' ? e.who : `${e.who} contre l’État`, sum: e.sum, how: e.how, text: e.text, paid: e.paid })),
    ...G.past.map((e, i) => ({ id: 'g' + i, day: e.day, kind: CASES[e.kind].name, who: e.name || 'une maison fermée', sum: e.v, how: e.how || ['classée', 'amende', 'amende et contrôle', 'groupe cassé', 'administrateur public'][e.step] || '', text: '' }))].sort((a, b) => b.day - a.day);
  const L = J.litige, X = L && JUSTICE_LITIGES[L.i];
  return [...J.trials.map(t => ({ id: 't' + t.id, day: t.day, kind: CASE_KIND[t.kind] || 'Un procès', who: `${t.who} contre l’État`, sum: t.sum, how: t.court ? `audience le ${shortDate(t.hearing)}` : 'attend votre réponse', text: TRIAL_FACTS[t.kind](t) })),
    ...(X ? [{ id: 'l' + L.id, day: L.day, kind: 'Un litige', who: X.seats.map(s => COUNCIL_SEATS[s].name).join(' et '), sum: 0, how: 'attend votre jugement', text: X.text }] : []),
    ...G.open.map(c => { const p = patronById(c.p), n = p ? grpName(p) : 'une maison fermée'; return { id: 'c' + c.id, day: c.day, kind: CASES[c.kind].name, who: n, sum: c.v, how: c.hearing ? `audience le ${shortDate(c.hearing)}` : 'à l’enquête', text: CASES[c.kind].say(c, n, (firmById(c.x) || { name: 'une de ses maisons' }).name) }; })].sort((a, b) => b.day - a.day);
}
function casesPageHtml(past) {
  const L = caseRows(past), x = L.find(e => e.id === ui.caseSee) || L[0], title = past ? 'Affaires jugées' : 'Affaires en cours';
  if (!L.length) return `<h3>${title}</h3>` + note(past ? 'Aucune affaire jugée pour l’instant.' : 'Aucune affaire à votre nom, ni entre grandes maisons. Les petites affaires se comptent à la page Tribunaux.');
  const a = `<table class="grid even free" data-limit="14"><tr><th>Date</th><th>Affaire</th><th>Qui</th><th>${past ? 'Issue' : 'Où elle en est'}</th></tr>${L.map(e => `<tr class="fold-head${e === x ? ' open' : ''}"><td>${shortDate(e.day ?? state.day)}</td><td><a href="#" class="lk" data-action="eco-set" data-k="caseSee" data-v="${e.id}">${e.kind}</a></td><td>${esc(e.who)}</td><td>${esc(e.how)}</td></tr>`).join('')}</table>`;
  const b = `<h3>${x.kind}</h3><table>${row('Qui', esc(x.who))}${row(past ? 'Jugée le' : 'Portée le', shortDate(x.day ?? state.day))}${x.sum >= 1 ? row('Somme en jeu', eN(x.sum)) : ''}${x.paid >= 1 ? row('Versé par le Trésor', eN(x.paid)) : ''}${row(past ? 'Issue' : 'Où elle en est', esc(x.how))}</table>${x.text ? `<p>${esc(x.text)}</p>` : ''}${past ? '' : `<p class="sub">Elle se tranche au ${button('para-open', 'parapheur', 'class="small"')}.</p>`}`;
  const J = justiceState(); return `<h3>${title}</h3>` + (past ? finTile([['Gagnées par l’État', fmtP(J.won)], ['Perdues', fmtP(J.lost)], ['Versé aux plaignants', J.paid ? eN(J.paid) : '—'], ['Entre grandes maisons', fmt(casesState().past.length)]]) : '') + finSplit(a, b);
}
function justiceRightsHtml() {
  const J = justiceState();
  return `<h3>Les droits</h3><table class="grid even free"><tr><th>Droit</th><th>Aujourd’hui</th><th>Pourquoi</th></tr>${justiceRights().map(r => `<tr><td>${r.name}</td><td><b>${RIGHT_STEPS[r.step]}</b></td><td>${r.why}</td></tr>`).join('')}</table><table>${row('Attaquer l’État', jLaw('recours'))}${row('Garde avant jugement', jLaw('detention'))}${justiceScandal() ? row('Confiance dans les juges', `<span class="warn">entamée jusqu’au ${shortDate(J.scandal + JUSTICE.scandalDays)}</span>`) : ''}</table><p>${lawsLink('Loi sur la justice, loi pénale, loi sur le travail')}</p>`;
}
// La direction pénitentiaire : les maisons d'arrêt gardent ceux qui attendent leur jugement, les prisons les condamnés ; où ils sont, ce que cela coûte, où bâtir
function jailHtml() {
  const J = justiceState(), K = JUSTICE, P = prisons(), A = arrests(), costP = OFFICE_TYPES.prison.opexMonth, costA = OFFICE_TYPES.arrest.opexMonth, all = J.held + J.convicts, cells = policeCells(), room = heldRoom(), places = P.length * K.prisonPlaces, spill = Math.min(Math.max(0, J.held - room), places);
  const wait = Math.min(J.held, A.length * K.arrestPlaces), inCells = Math.min(Math.max(0, J.held - wait), cells), out = Math.max(0, all - room - places), going = state.projects.filter(p => ['prison', 'arrest'].includes(p.type) && ['planned', 'queued', 'active'].includes(p.status)), where = o => esc(placeName(cellAt(o.x, o.y)));
  const a = `<h3>Où ils sont</h3><table class="grid even free" data-limit="14"><tr><th>Lieu</th><th>Ville</th><th>Détenus</th><th>Places</th><th>Personnel</th><th>Par mois</th></tr><tr><td>Cellules de police</td><td>partout</td><td>${fmtP(inCells)}</td><td>${fmtP(cells)}</td><td>la police</td><td>—</td></tr>`
    + A.map(o => `<tr><td>Maison d’arrêt</td><td>${where(o)}</td><td>${fmtP(wait / A.length)}</td><td>${fmtP(K.arrestPlaces)}</td><td>${crewText(OFFICE_TYPES.arrest.staff)}</td><td>${eN(costA)}</td></tr>`).join('') + P.map(o => `<tr><td>Prison</td><td>${where(o)}</td><td>${fmtP(Math.min(places, J.convicts + spill) / P.length)}</td><td>${fmtP(K.prisonPlaces)}</td><td>${crewText(OFFICE_TYPES.prison.staff)}</td><td>${eN(costP)}</td></tr>`).join('')
    + going.map(p => `<tr><td>${PROJECTS[p.type].name}, en chantier</td><td>${where(p)}</td><td>—</td><td>${fmtP(p.type === 'prison' ? K.prisonPlaces : K.arrestPlaces)}</td><td>${p.status === 'active' ? `${fmtP(p.progress * 100)} %` : 'dans la file'}</td><td></td></tr>`).join('') + '</table>'
    + `<table>${row('Les peines', jLaw('peines'))}${row('Une peine dure', `${fmt(K.sentenceMonths)} mois en moyenne`)}${row('Coupables jugés', `${fmtP(J.guilty || 0)} par mois`)}${row('Amendes', J.fines >= 0.5 ? `${eN(J.fines)} par mois au Trésor` : '—')}${out >= 1 ? row('Entassés, sans place', `<span class="warn">${fmtP(out)}</span>`) : ''}${spill >= 1 ? row('Attendent parmi les condamnés', `<span class="warn">${fmtP(spill)}</span>`) : ''}</table>${justiceOpt('peines') !== 'prison' ? `<p class="sub">La loi pénale n’envoie personne en prison : les prisons ne servent qu’au trop-plein. ${lawsLink('Loi pénale')}</p>` : ''}`;
  const S = justiceFounded() ? courtTowns().map(c => ({ c, p: jailDraft(c), a: jailDraft(c, 'arrest') })).filter(x => x.p || x.a).slice(0, 9) : [], b1 = (c, d, type) => d ? button('page-build', eN(d.cost), `data-type="${type}" data-x="${c.x}" data-y="${c.y}" class="small" title="Bâtir : ${PROJECTS[type].name.toLowerCase()}"`) : arrestIn(districtOf(c)) && type === 'arrest' ? '<small>le district a la sienne</small>' : '—';
  const b = `<h3>Bâtir</h3>${!justiceFounded() ? `<p>${justiceWant()}</p>` : S.length ? `<table class="grid even free"><tr><th>Ville</th><th>District</th><th>Maison d’arrêt</th><th>Prison</th></tr>${S.map(({ c, p, a }) => `<tr><td>${esc(placeName(c))}</td><td>${districtOf(c) ? esc(districtOf(c).name.replace(/^District d(e |u |’)/, '')) : '—'}</td><td>${b1(c, a, 'arrest')}</td><td>${b1(c, p, 'prison')}</td></tr>`).join('')}</table>` : '<p>Aucune ville n’a la place.</p>'}<p class="sub">Maison d’arrêt : ${fmtP(K.arrestPlaces)} places pour ceux qui attendent, une par district, ${eN(costA)} par mois. Prison : ${fmtP(K.prisonPlaces)} places pour les condamnés, autant qu’il en faut, ${eN(costP)} par mois.</p>`;
  return '<h3>Direction pénitentiaire</h3>' + finTile([['Attendent leur jugement', `${fmtP(J.held)} pour ${fmtP(room)} places`, J.held > room ? 'neg' : ''], ['Condamnés', `${fmtP(J.convicts)} pour ${fmtP(places)} places`, J.convicts > places ? 'neg' : ''], ['Remplissage', jPc(room + places > 0 ? all / (room + places) : 0), all > room + places ? 'neg' : ''], ['Coût par mois', P.length + A.length ? eN(P.length * costP + A.length * costA) : '—']]) + finSplit(a, b, 'half');
}
// L'inspection générale (fraude et corruption dans les ministères) et l'inspection du travail (chez les employeurs) : deux métiers, deux directions
function inspectGeneralHtml() {
  const I = inspectState(), O = inspectors(), look = civil('controle') !== 'aucun', M = inspectedMinistries(), seen = M.filter(id => I.known[id]);
  return '<h3>Inspection générale</h3>' + (!O ? `<p>Personne ne contrôle les ministères : ce qui s’y perd ne se voit pas.</p><p>${button('inspect-open', `Ouvrir l’inspection générale (${fmt(OFFICE_TYPES.inspection.opexMonth)} par mois)`)}</p>`
    : finTile([['Ministères visités', `${fmt(seen.length)} sur ${fmt(M.length)}`], ['Travail perdu, au pire', seen.length ? jPc(Math.max(...seen.map(id => I.known[id].v))) : '—'], ['Coût par mois', eN(OFFICE_TYPES.inspection.opexMonth)], ['Affaires transmises', goBtn('Voir', 'justice', 'Affaires', 'Jugées')]]) + (look ? '' : '<p class="warn">La loi sur la fonction publique ne laisse pas l’inspection entrer dans les ministères.</p>')
    + `<table class="grid even free"><tr><th>Ministère</th><th>Visité le</th><th>Travail perdu par la fraude</th><th>Constat</th></tr>${M.map(id => { const k = I.known[id]; return `<tr><td>${bureauName(id)}</td><td>${k ? shortDate(k.day) : 'jamais'}</td><td>${k ? jPc(k.v) : '?'}</td><td>${k ? graftWord(k.v) : '—'}</td></tr>`; }).join('')}</table><p>${lawsLink('Loi sur la fonction publique')} ${button('inspect-close', 'Fermer l’inspection générale', 'class="small"')}</p>`);
}
function inspectLabourHtml() {
  const I = inspectState(), on = labourLaw(), D = state.districts || [];
  return '<h3>Inspection du travail</h3>' + finTile([['Bureaux', `${fmt(D.filter(labourOffice).length)} sur ${fmt(D.length)} districts`], ['Emplois couverts par la loi', on ? jPc(labourApplied()) : '—'], ['Contrat et salaire', voletOption('economy.contrat', labour('contrat')).name], ['La journée', voletOption('economy.duree', labour('duree')).name], ['Payé aux renvoyés, ce mois', I.severance >= 0.5 ? eN(I.severance) : '—']])
    + (on ? '' : `<p>Rien à contrôler tant que la loi sur le travail ne dit rien. ${lawsLink('Loi sur le travail')}</p>`)
    + (D.length ? `<table class="grid even free" data-limit="12"><tr><th>District</th><th>Employeurs</th><th>Visites par mois</th><th>Loi tenue</th><th></th></tr>${D.map(d => { const e = employersOf(d), off = labourOffice(d); return `<tr><td>${esc(d.name)}</td><td title="${esc(Object.entries(e.n).filter(([, v]) => v).map(([k, v]) => `${fmtP(v)} ${v > 1 ? k : k.replace(/s$/, '')}`).join(', '))}">${fmtP(e.all)}</td><td>${off ? fmtP(labourVisits(d)) : 'pas de bureau'}</td><td>${on ? jPc(labourBy(d)) : '—'}</td><td>${button(off ? 'labour-close' : 'labour-open', off ? 'Fermer' : `Ouvrir (${fmt(OFFICE_TYPES.labour.opexMonth)} par mois)`, `data-d="${d.id}" class="small"`)}</td></tr>`; }).join('')}</table>` : note('Aucun district.'));
}
function foreignSummary() {
  let html = kpis([
    ['Envoyés', `${fmtP(freeDiplomats())} libres sur ${fmtP(state.diplomats)}`, freeDiplomats() ? '' : 'neg'],
    ['Missions en cours', fmt(state.missions.length)],
    ['Offres en attente', fmt(state.offers.length), state.offers.length ? 'pos' : ''],
    ['Contrats de vente', fmt(state.contracts.length)],
    ['Fournisseurs', fmt(Object.values(state.suppliers).reduce((s, x) => s + Object.keys(x).length, 0))],
  ]);
  // Les contrats signés vivent au Commerce : ici, une ligne et un lien
  const live = stateContracts().filter(x => x.state !== 'expired'), late = live.filter(x => x.state === 'late' || x.state === 'default').length;
  if (live.length) html += `<p>${fmt(live.length)} contrat${live.length > 1 ? 's' : ''} en cours${late ? `, <span class="warn">${fmt(late)} en retard</span>` : ''} : ils se suivent au Commerce. ${goBtn('Contrats', 'commerce', 'Contrats')}</p>`;
  // Offres : une carte par négociation
  html += '<h3>Offres rapportées par les missions</h3>';
  if (!state.offers.length) html += note('Aucune offre en attente. Une mission rapporte une à trois offres : véridiques, mais jamais toute la table du pays.');
  else html += '<div class="cards">' + state.offers.map(offerCard).join('') + '</div>' + note('Un contrat de vente crée des expéditions régulières par la route du pays ; une livraison manquée coûte une pénalité et la relation. Exclusivité : on ne vend ce bien qu’à ce pays (ou on ne l’achète qu’à lui). Préférence : prix un peu meilleur et relation renforcée.');
  // Comptes rendus des dernières missions
  if ((state.reports || []).length) html += '<h3>Comptes rendus des missions</h3><ul class="journal">' + state.reports.map(x => `<li><span>${shortDate(x.day)}</span> ${x.text}</li>`).join('') + '</ul>';
  // Mandat de la prochaine mission
  const md = ui.mission;
  const goodsFor = (md.kind === 'buy' ? stockGoods().filter(g => !GOODS[g].exportOnly) : stockGoods()).filter(g => !GOODS[g].noTrade); // lot R5 : ni poisson, ni viande, ni lait, ni bétail
  if (!goodsFor.includes(md.good)) md.good = goodsFor[0];
  const ref = md.kind === 'sell' ? Math.round(exportPrice(md.good, md.country)) : 100;
  html += `<h3>Préparer une mission</h3><div class="form mission-form">
    <label>Destination<select data-mission="country">${Object.keys(MISSIONS).map(c => `<option value="${c}" ${c === md.country ? 'selected' : ''}>${MARKETS[c].name}</option>`).join('')}</select></label>
    <label>Mandat<select data-mission="kind">${[['explore', 'Prospection libre'], ['study', 'Étude de marché'], ['sell', 'Vendre un bien'], ['buy', 'Acheter un bien'], ['credit', 'Obtenir un crédit'], ['agreement', 'Accord commercial'], ['transit', 'Accord de transit (vers Irin)']].map(([k, l]) => `<option value="${k}" ${k === md.kind ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${md.kind === 'credit' ? `<label>Montant demandé<input type="text" inputmode="numeric" value="${md.amount || 20000}" data-mission="amount" class="small"></label>` : ''}
    ${md.kind === 'explore' || md.kind === 'credit' || md.kind === 'agreement' || md.kind === 'study' || md.kind === 'transit' ? '' : `<label>Bien<select data-mission="good">${goodsFor.map(g => `<option value="${g}" ${g === md.good ? 'selected' : ''}>${GOODS[g].name}</option>`).join('')}</select></label>`}
    ${md.kind === 'sell' ? `<label>Volume<input type="number" min="1" step="1" value="${md.monthly}" data-mission="monthly" class="small"> <small>${GOODS[md.good].unit} / mois</small></label><label>Prix demandé<input type="number" min="0" step="1" value="${md.price || ref}" data-mission="price" class="small"> <small>départ Rasi ; repère : ${fmt(ref)}</small></label>` : ''}
    ${md.kind === 'buy' ? `<label>Volume mensuel<input type="number" min="1" step="1" value="${md.monthly}" data-mission="monthly" class="small"> <small>${GOODS[md.good].unit} / mois, livrés chaque mois</small></label><label>Prix visé<input type="number" min="0" step="any" value="${Math.round((md.factor || missionFactor(md)) * GOODS[md.good].importPrice * 100) / 100}" data-mission="factor" class="small"> <small>chez lui, avant le voyage${landPrice(md.country, md.good) && countryKnown(md.country) ? ` ; son prix du jour : ${fmt(landPrice(md.country, md.good))}` : ''}</small></label>` : ''}
    <div class="form-action">${button('launch-mission', 'Envoyer la mission', `data-country="${md.country}" ${freeDiplomats() <= 0 ? 'disabled' : ''}`)}</div>
  </div>` + note('Avec un mandat, le pays répond à votre proposition : il accepte, fait une contre-offre (volume, prix) ou refuse s’il n’achète ou ne vend pas ce bien. En prospection libre, l’envoyé rapporte une à trois offres choisies par le pays.');
  // Destinations
  html += '<div class="cols"><div><h3>Destinations</h3><table class="grid"><tr><th>Destination</th><th>Durée</th><th>Coût</th><th>Relation</th><th></th></tr>';
  for (const c in MISSIONS) {
    const M = MISSIONS[c], busy = state.missions.find(m => m.country === c);
    html += `<tr><td>${MARKETS[c].name} <small>(${MARKETS[c].role})</small></td><td>${fmt(M.months[0])} à ${fmt(M.months[1])} mois</td><td>${fmt(M.cost[0])} à ${fmt(M.cost[1])}</td><td>${bar((state.relations[c] ?? 50) / 100, fmt(state.relations[c] ?? 50))}</td>`
      + `<td>${busy ? `<small>en mission (${mandateText(busy.mandate)}), retour le ${shortDate(busy.endDay)}</small><br>` : ''}${button('pick-mission', 'Préparer', `data-country="${c}"`)}</td></tr>`;
  }
  html += '</table>' + note(`Une mission : un envoyé (D, ${fmt(WAGES.D)} par mois, déjà payé par le corps diplomatique), deux assistants Q, le voyage et les frais de représentation. Le nombre d’envoyés limite les missions : en recruter un autre coûte un salaire D permanent.`) + button('recruit-diplomat', `Recruter un envoyé (${fmt(WAGES.D)} par mois)`) + '</div>';
  // Missions en cours et fournisseurs
  html += '<div><h3>Missions en cours</h3>' + (state.missions.length ? '<ul class="list">' + state.missions.map(m => `<li><b>${MARKETS[m.country].name}</b>${m.canal ? ' (par sa maison de commerce)' : m.post ? ' (par notre poste)' : ''} · partie le ${shortDate(m.startDay)}, retour le ${shortDate(m.endDay)} · ${fmt(m.spent)} dépensés</li>`).join('') + '</ul>' : note('Aucune.'));
  html += '<h3>Fournisseurs trouvés</h3>';
  const sup = Object.entries(state.suppliers).flatMap(([c, x]) => Object.entries(x).map(([g, s]) => `<li>${MARKETS[c].name} : ${cargo(g, s.monthly || 0)} par mois de ${GOODS[g].name.toLowerCase()} à ${fmt(s.factor * GOODS[g].importPrice)}${s.exclusive ? ' (exclusivité)' : ''}, jusqu’au ${shortDate(s.endDay)}</li>`));
  html += (sup.length ? `<ul class="list">${sup.join('')}</ul>` : note('Aucun : sans contrat, on n’achète qu’à Bahari, la tutelle, à son prix du jour. Les prix du dehors disent où ce serait moins cher.')) + '</div></div>';
  return html;
}

// Onglet Pays de l'Intérieur (lot BV4-7) : un pays, une carte. Chaque carte dit où en est le chemin (navire et quai, poste frontière), ce que le pays envoie,
// ce que Rasi en capte et ce que l'effort d'attraction coûte. Un clic l'ouvre en grand, avec les réglages.
const arrivals12 = c => immigState().log.filter(x => x.c === c && x.day >= state.day - 365).reduce((t, x) => t + x.n, 0);
const immigrationPolicyName = () => FOUNDING_CHOICES.interior.immigration.options[immigPolicy()].name;
function countryStateHtml(o) {
  const blk = pathBlock(o);
  return blk ? `<span class="warn">${blk}</span>` : 'chemin ouvert';
}
function channelCardHtml(ch, full = false) {
  ensureChannels();
  const C = state.channels[ch], O = IMMIGRATION.origin[ch], M = originModel(ch), pol = immigPolicy();
  const closedByPolicy = pol === 'qualifiee' && isLandOrigin(ch) && ch !== 'irin';
  const num = (field, min, max, step, value) => `<input type="number" min="${min}" max="${max}" step="${step}" value="${value}" data-channel="${ch}" data-field="${field}" class="small">`;
  const chk = (field, label) => `<label><input type="checkbox" data-channel="${ch}" data-field="${field}" ${C[field] ? 'checked' : ''}> ${label}</label>`;
  const head = `<b>${IMMIGRATION.names[ch]}</b><br><small>${countryOpen(ch) ? 'ouvert' : '<span class="warn">fermé</span>'} · effort ${fmt(effortOf(ch))} % · ${fmtP(M.year)} attendus par an · ${fmtP(arrivals12(ch))} arrivés en 12 mois</small>`;
  let desc;
  if (ch === 'bahari') desc = `Des familles de colons (la moitié travaille, surtout N, des Q, T et D), par navire de passagers environ toutes les ${fmt(O.everyWeeks)} semaines (traversée de ${fmt(leadWeeks('bahari'))} semaines). Ils rejoignent les fondateurs et apportent ${fmt(O.savings.N)} d’épargne par actif. Rasi promet la terre à défricher : ${fmt((O.lure - 1) * 100)} % de salaire espéré en plus.`;
  else if (ch === 'visiwani') desc = `Des hommes seuls sous contrat, N et, si vous le demandez, ouvriers qualifiés Q, par navire de passagers tous les trois mois. Un navire part au début de chaque trimestre avec le quart du nombre annuel, au plus ce que vous demandez, et jamais plus que les candidats que le salaire attire. Ils repartent à la fin du contrat, sauf renouvellement ; à leur ${fmt(IMMIGRATION.visiwani.familyAtRenewal)}e renouvellement, ils font venir leur famille (${fmt(IMMIGRATION.visiwani.familyDependents)} personnes à charge chacun), deviennent résidents et n’envoient plus rien au pays.${state.reunitedTotal ? ` Déjà ${fmtP(state.reunitedTotal)} regroupés.` : ''} Le supplément de salaire au-delà de ${fmt(WAGES.N)} est payé par l’Intérieur.`;
  else if (ch === 'irin') desc = `Peu de gens, surtout des techniciens (T) et des diplômés (D), par la route de terre quand elle est ouverte (poste frontière et accord de transit). Ils apportent une épargne élevée (${fmt(O.savings.T)} par T, ${fmt(O.savings.D)} par D), qui entre en or. Leurs sociétés ne se créent pas encore.`;
  else desc = `Des familles Wakulima, à pied, seulement par le poste frontière qui fait face à ${IMMIGRATION.names[ch]} (l’avant-poste nord ou un poste bâti) : la moitié travaille, presque tous N, beaucoup de personnes à charge, ${fmt(O.savings.N)} d’épargne par actif.`;
  const sea = O.way === 'sea';
  const how = sea ? ` Ils débarquent au quai des voyageurs (${fmt(IMMIGRATION.passengerQuay)} par semaine) ou, sans lui, lentement sur les quais commerciaux (${fmt(IMMIGRATION.slowUnload)} par semaine et par port).` : '';
  const effortLine = `Effort d’attraction (recruteurs, passages payés, guides) <input type="number" min="${pol === 'ouverte' ? IMMIGRATION.openMinEffort : 0}" max="100" step="${IMMIGRATION.effort.step}" value="${effortOf(ch)}" data-imm="${ch}" data-field="effort" class="small"> % <small>: jusqu’à +${fmt(IMMIGRATION.effort.boost * 100)} % de la part captée (au plus ${fmt(IMMIGRATION.maxShare * 100)} % des candidats) ; ${fmt(O.effortPerHead)} par arrivant à 100 %, payés à l’étranger par le Trésor${pol === 'ouverte' ? ` ; la politique Ouverte garde au moins ${fmt(IMMIGRATION.openMinEffort)} %` : ''}.</small>`;
  let controls = `<label><input type="checkbox" data-imm="${ch}" data-field="open" ${countryOpen(ch) ? 'checked' : ''} ${pol === 'ouverte' || closedByPolicy ? 'disabled' : ''}> Canal ouvert</label>${pol === 'ouverte' ? ' <small>(la politique Ouverte ne laisse rien fermé)</small>' : closedByPolicy ? ' <small>(fermé par la politique Qualifiée : pas d’arrivée à pied de manœuvres)</small>' : ''}<br>${effortLine}`;
  if (ch === 'visiwani') {
    const V = visiwaniQuota(), slide = (f, label, v, tip) => `<label class="slide" title="${tip}"><span>${label}</span><input type="range" min="0" max="${V.max}" step="1" value="${v}" data-channel="${ch}" data-field="${f}"><b>${fmtP(v)}</b></label>`;
    controls += `<div class="slides">${slide('quotaPerYear', 'Ouvriers N par an', V.n, 'Une place chacun')}${slide('qualPerYear', 'Ouvriers qualifiés Q par an', V.q, 'Deux places chacun')}</div><small>Limite : ${fmtP(V.max)} places par an, ${fmt(IMMIGRATION.visiwani.quotaMaxShare * 100)} % de la population. Un N prend 1 place, un Q en prend ${fmt(IMMIGRATION.visiwani.qualPlaces)}. <b>${V.left ? `Il en reste ${fmtP(V.left)}` : 'Tout est pris'}.</b>${['N', 'Q'].filter(q => M.rows[q].market < (q === 'N' ? V.n : V.q) - 0.5).map(q => ` <span class="warn">À ce salaire, ${fmtP(M.rows[q].market)} ${q} seulement veulent venir : montez le salaire ou l’effort.</span>`).join('')}</small><br>Durée ${num('years', 2, 3, 1, C.years)} ans · salaire ${num('wage', 100, 200, 5, Math.round(C.wage * 100))} % de l’étalon<br>${chk('renew', 'Renouveler les contrats de ceux qui ont un emploi')}`;
  }
  const text = `<p>${desc}${how}</p><p><b>Chemin</b> : ${countryStateHtml(ch)}.</p>` + (full ? `<p>${controls}</p>` + countryTableHtml(ch, M) : '');
  const card = catalogCard('channel:' + ch, head, text, '', full);
  return full ? card : card.replace('<div class="card">', `<div class="card" data-card-click="channel:${ch}" title="Cliquer pour régler ce pays">`);
}
// Le tableau d'un pays par qualification : salaire au pays, ce que Rasi promet, chômage, attrait, part captée, arrivées attendues
function countryTableHtml(o, M = originModel(o)) {
  let html = '<table class="grid"><tr><th>Qualification</th><th>Salaire au pays</th><th>Espéré à Rasi</th><th>Chômage à Rasi</th><th>Poussée</th><th>Attrait</th><th>Part captée</th><th>Attendus par an</th></tr>';
  for (const q of QS) {
    const r = M.rows[q];
    if (!(IMMIGRATION.origin[o].mix[q] > 0)) continue;
    html += `<tr><td>${QUALIFICATIONS[q]}</td><td>${fmt(r.home)}</td><td>${fmt(r.promise)}</td><td>${fmt(r.u * 100)} %</td><td>×${(Math.round(r.push * 10) / 10).toString().replace('.', ',')}</td><td>${fmt(r.att * 100)} %</td><td>${r.barred ? '<span class="warn">fermé (Qualifiée)</span>' : fmt(r.share * 100) + ' %'}</td><td>${fmtP(r.perYear)}</td></tr>`;
  }
  return html + '</table>';
}
// Page Attractivité : tous les pays, une ligne par pays ; à côté, ce qui fait l'attrait de Rasi
function immigrationTableHtml() {
  ensureChannels();
  const P = immigrationParts(), L = IMMIGRATION.countries.map(o => { const M = originModel(o, P), T = M.rows.N.barred || !IMMIGRATION.origin[o].mix.N; return { o, M, r: T ? M.rows.T : M.rows.N, q: T ? 'T' : 'N' }; }), pc = v => `${fmtP(v * 100)} %`, on = x => countryOpen(x.o) && !pathBlock(x.o), y = L.reduce((t, x) => t + (on(x) ? x.M.year : 0), 0), a12 = L.reduce((t, x) => t + arrivals12(x.o), 0);
  const h = finTile([['Attendus par an', fmtP(y)], ['Arrivés en douze mois', fmtP(a12)], ['Pays ouverts', `${fmt(L.filter(x => countryOpen(x.o)).length)} <small>sur ${fmt(L.length)}</small>`], ['Logement', pc(P.housing), P.housing < 0.7 ? 'neg' : ''], ['Sécurité', pc(P.security), P.security < 0.7 ? 'neg' : '']]);
  const t = `<table class="grid even free"><tr><th>Pays</th><th>Il gagne chez lui</th><th>Il espère à Rasi</th><th>Attrait de Rasi</th><th>Partent par an</th><th>Attendus à Rasi</th><th>Arrivés en douze mois</th></tr>${L.map(({ o, M, r, q }) => `<tr><td><b>${IMMIGRATION.names[o]}</b>${M.war ? ' <span class="warn">guerre</span>' : ''}${M.famine ? ' <span class="warn">famine</span>' : ''}${countryOpen(o) ? '' : ' <span class="warn">fermé</span>'}</td><td>${eN(r.home)}${q === 'T' ? ' <small>technicien</small>' : ''}</td><td class="${r.promise < r.home ? 'neg' : ''}">${eN(r.promise)}</td><td>${pc(r.att)}</td><td>${fmtP(M.pop * IMMIGRATION.origin[o].rate)}</td><td>${countryOpen(o) && !pathBlock(o) ? `<b>${fmtP(M.year)}</b>` : `<small>${fmtP(M.year)} s’il s’ouvrait</small>`}</td><td>${fmtP(arrivals12(o))}</td></tr>`).join('')}</table>`;
  const b = `<h3>Ce qui attire</h3><table>${row('La paie', 'pour la moitié : le salaire d’embauche, moins la chance de rester au chômage')}${row('Le logement et la sécurité', 'pour l’autre moitié')}${row('Au plus', `${fmt(IMMIGRATION.maxShare * 100)} % de ceux qui partent`)}</table>`, c = `<h3>Ce que vous pouvez faire</h3><table>${row('Recruter plus fort', goBtn('Pays', 'interior', 'Immigration', 'Pays'))}${row('Loger', goBtn('Office du logement', 'interior', 'Office du logement'))}${row('Changer la politique', `${immigrationPolicyName()} aujourd’hui ${goBtn('Lois', 'council', undefined, undefined, 'Lois')}`)}</table>`;
  return h + t + finSplit(b, c, 'half');
}
// ================= Les réfugiés, une direction de l'Intérieur (24 décembre 2026) : où ils vivent, l'office, les camps, les arrivées =================
function refugeesWhereHtml() {
  const R = refugeeState(), total = immigState().refugees.total, W = [['Dans un camp', campPeople()], ['Sur des terres, encore aidés', landPeople()], ['À la frontière, sans abri', R.wait], ['Parmi les autres habitants', Math.max(0, total - campPeople() - landPeople() - R.wait)]];
  return '<h3>Où ils vivent</h3>' + finTile([['Arrivés depuis 1866', fmtP(total)], ['Sans abri', fmtP(R.wait), R.wait >= 1 ? 'neg' : ''], ['Pas enregistrés', fmtP(R.unreg), R.unreg >= 1 ? 'neg' : ''], ['Bêtes encore à eux', fmtP(refugeeHerd())]])
    + finSplit(`<table class="grid even free"><tr><th>Où</th><th>Personnes</th><th>Part</th></tr>${W.map(([l, v]) => `<tr><td>${l}</td><td>${fmtP(v)}</td><td>${total > 0 ? `${fmtP(v / total * 100)} %` : '—'}</td></tr>`).join('')}</table><table>${row('Vivres donnés le mois dernier', R.foodLast > 0 ? eN(R.foodLast) : '—')}${row('Bêtes qui errent', R.loose >= 1 ? `<span class="warn">${fmtP(R.loose)}</span>` : 'aucune')}${row('Récoltes piétinées', trampled() >= 0.001 ? `<span class="warn">${fmt(trampled() * 100)} %</span>` : 'aucune')}</table>`, pieChart(W, 'Où ils vivent'), 'half');
}
function refugeesOfficeHtml() {
  const R = refugeeState(), O = refugeeOffice(), W = refugeeWickets().length, cost = OFFICE_TYPES.strangers.opexMonth + W * OFFICE_TYPES.wicket.opexMonth, aid = refugeeAidMonth(), y = gameDate().getUTCFullYear(), way = refugeeWay(), T = FOUNDING_CHOICES.interior.refugies.options, act = (a, label, data = '') => button(a, label, data);
  const a = O ? `<h3>Ce qu’il fait</h3><table>${row('Enregistrés', fmtP(R.reg))}${row('Pas encore enregistrés', fmtP(R.unreg))}${row('Il enregistre par mois', `${fmtP(registerMonth())} au plus`)}${row('Guichets', fmtP(W))}</table><h3>Ce qu’il coûte, par mois</h3><table>${row('Personnel et guichets', eN(cost))}${row('Aide de la Commission', `−${eN(aid)}`)}${row('Reste au Trésor', `<b>${eN(cost - aid)}</b>`)}</table><p>${act('refugee-close', 'Fermer l’office')}</p>`
    : `<p>${R.unreg >= 1 ? `<b>${fmtP(R.unreg)} réfugiés ne sont pas enregistrés</b>. Ils travaillent au noir, un quart moins cher et sans impôt.` : 'Aucun office : personne n’enregistrera les réfugiés.'}</p><p>La Commission aide seulement ceux qui sont enregistrés : ${fmt(REFUGEES.aid)} par personne et par mois pendant un an, et la moitié de leurs vivres.</p><p>${act('refugee-open', `Ouvrir l’office (${fmt(OFFICE_TYPES.strangers.opexMonth + wicketPlaces().length * OFFICE_TYPES.wicket.opexMonth)} par mois)`)}</p>`;
  const b = `<h3>Où vont les arrivants</h3><table>${row('La loi', T[refugeeLaw()].name)}${refugeeLaw() === 'cas' ? row(`Votre choix pour ${y}`, way ? T[way].name : 'aucun') : ''}</table>${(IMMIGRATION.refugees.byYear[y] || 0) > 0 && refugeeLaw() === 'cas' ? `<p>${['camps', 'districts', 'terres'].filter(w => w !== way).map(w => act('refugee-way', T[w].name, `data-way="${w}"`)).join(' ')}</p>` : ''}<p>${lawsLink('Loi sur les étrangers')}</p>`;
  return '<h3>Office des étrangers</h3>' + finSplit(a, b, 'half');
}
function refugeesCampsHtml() {
  const C = refugeeCamps(), ahead = campsAhead(), act = (a, label, data = '') => button(a, label, data), n = C.reduce((t, o) => t + (o.people || 0), 0);
  return '<h3>Camps de réfugiés</h3>' + finTile([['Camps', fmt(C.length)], ['Personnes', `${fmtP(n)} sur ${fmtP(C.length * REFUGEES.places)}`], ['En chantier', ahead ? `${fmtP(ahead)} places` : 'aucun'], ['Vivres le mois dernier', refugeeState().foodLast > 0 ? eN(refugeeState().foodLast) : '—']])
    + (C.length ? `<table class="grid even free"><tr><th>Camp</th><th>Personnes</th><th>Nourris</th><th>Ouvert depuis</th><th>Le vider</th></tr>${C.map(o => `<tr><td>${cityName(cellAt(o.x, o.y))} (${cellName(cellAt(o.x, o.y))})</td><td>${fmtP(o.people || 0)}</td><td class="${(o.fed ?? 1) < 0.8 ? 'warn' : ''}">${o.people ? fmtP((o.fed ?? 1) * 100) + ' %' : '—'}</td><td>${o.since === undefined ? 'ce mois-ci' : shortDate(o.since)}</td><td>${o.people ? act('camp-empty', 'Vers des terres', `data-x="${o.x}" data-y="${o.y}" data-way="terres" class="small"`) + ' ' + act('camp-empty', 'Vers les districts', `data-x="${o.x}" data-y="${o.y}" data-way="districts" class="small"`) : '—'}</td></tr>`).join('')}</table>` : '<p>Aucun camp ouvert.</p>') + `<p>Un camp se bâtit près de la frontière : ${goBtn('Chantiers', 'construction', null, null, 'Projets', '')}</p>`;
}
function refugeesYearsHtml() {
  const R = refugeeState(), y = gameDate().getUTCFullYear(), plan = IMMIGRATION.refugees.byYear, ys = Object.keys(plan).map(Number);
  return `<h3>Les arrivées, année par année</h3><table class="grid even free one"><tr><th>Année</th><th>Attendus</th><th>Arrivés</th></tr>${ys.map(x => `<tr><td>${x}</td><td>${x <= y ? fmtP(plan[x]) : 'inconnu'}</td><td>${x <= y ? fmtP(R.years[x] || 0) : '—'}</td></tr>`).join('')}</table>`;
}
// Page Maisons de commerce (22 décembre 2026) : la loi, le canal discret, qui inviter, puis ce que chaque maison vend et achète ; tout tient sur un écran
const canalForm = { c: null, kind: 'credit', amount: 20000, good: null };
function housesPageHtml() {
  const act = (a, label, data = '', off = false) => `<button data-action="${a}"${data}${off ? ' disabled' : ''}>${label}</button>`, y = gameDate().getUTCFullYear(), O = openHouses(), F = FOUNDING_CHOICES.foreign, m12 = (h, k) => h.months.reduce((t, m) => t + (m[k] || 0), 0) + (h.cur[k] || 0);
  const full = houseList().length >= HOUSES.max;
  let html = `<div class="cols" style="grid-template-columns:${full ? '1fr 1fr' : '1fr 1fr 2.3fr'}">`;
  html += `<div><h3>La loi</h3><table>${row('Qui peut s’installer', F.presence.options[housesAllowed() ? 'maisons' : 'passage'].name)}${row('Ce qu’on leur accorde', F.privileges.options[housePrivilege()].name)}${row('Maisons', `${fmtP(houseList().length)} sur ${fmtP(HOUSES.max)}`)}${housePrivilege() === 'terrain' ? '' : row('Loyer par maison', `${fmt(HOUSES.rent)} par mois`)}</table><p>${act('goto', 'La loi sur la diplomatie', ' data-id="council" data-page="Lois"')}</p></div>`;
  const C = canalOpen(), H = canalHouses(), K = canalForm;
  if (!H.some(h => h.c === K.c)) K.c = H.length ? H[0].c : null;
  const G = K.c ? houseBuys(K.c).filter(rasiMakes) : []; if (!G.includes(K.good)) K.good = G[0] || null;
  const kinds = [...(LENDERS[baseOf(K.c)] ? [['credit', 'Un prêt']] : []), ['agreement', 'Un accord commercial'], ...(G.length ? [['sell', 'Un prix pour un bien']] : [])]; if (!kinds.some(k => k[0] === K.kind)) K.kind = kinds[0][0];
  const sel = (k, L, v) => `<select data-canal="${k}">${L.map(([a, l]) => `<option value="${a}"${String(a) === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  html += '<div><h3>Le canal discret</h3>' + (C ? `<p>La maison ${affDe(houseM(C.house || C.country).name)} porte notre question : <b>${mandateText(C.mandate)}</b>. Réponse vers le ${shortDate(C.endDay)}.</p>`
    : H.length ? `<p>${sel('c', H.map(h => [h.c, houseM(h.c).name]), K.c)} ${sel('kind', kinds, K.kind)} ${K.kind === 'credit' ? sel('amount', HOUSES.canal.loans.map(a => [a, fmt(a)]), K.amount) : K.kind === 'sell' ? sel('good', G.map(g => [g, GOODS[g].name]), K.good) : ''}</p><p>${act('canal-ask', `Poser la question (${fmt(HOUSES.canal.cost)})`)}</p>`
    : `<p>Une maison peut porter une question à son pays, sans envoyé et sans bruit. ${O.length ? `Celle ${affDe(houseM(HOUSES.tutor).name)} ne le peut pas : ${houseM(HOUSES.tutor).name} préside la Commission.` : 'Il faut d’abord une maison ouverte.'}</p>`)
    + `<p class="sub">Réponse en un mois. Une fois sur sept, cela se sait, et notre relation avec ${houseM(HOUSES.tutor).name} baisse de ${HOUSES.canal.leakRelation}.</p></div>`;
  const free = HOUSES.countries.filter(c => !houseOf(c) && !(partOf(c) && houseOf(baseOf(c))));
  html += full ? '</div>' : `<div><h3>${housesAllowed() && y >= HOUSES.from ? 'Inviter une maison' : 'Qui pourrait venir'}</h3><table class="grid"><tr><th>Pays</th><th>Relation</th><th>Elle vendrait</th><th>Elle achèterait</th><th></th></tr>${free.map(c => { const e = houseBlocked(c), I = houseBrings(c), T = houseTakes(c); return `<tr><td>${houseM(c).name}</td><td class="${relationOf(c) < HOUSES.relMin ? 'warn' : ''}">${fmtP(relationOf(c))}</td><td>${I.length ? houseGoodsText(I.slice(0, 3)) : '—'}</td><td>${T.length ? houseGoodsText(T.slice(0, 3)) : '—'}</td><td>${act('house-invite', 'Inviter', ` data-c="${c}" title="${e.replace(/"/g, '&quot;')}"`, !!e)}</td></tr>`; }).join('')}</table>${y < HOUSES.from ? `<p class="sub">Pas avant ${HOUSES.from}.</p>` : !housesAllowed() ? '<p class="sub">La loi n’admet encore que des missions de passage.</p>' : `<p class="sub">Il faut une relation de ${HOUSES.relMin}. Sous ${HOUSES.relClose}, une maison ferme.</p>`}</div></div>`;
  html += '<h3>Les maisons</h3>' + (houseList().length ? `<table class="grid"><tr><th>Maison</th><th>Depuis</th><th>Relation</th><th>Importé en un an</th><th>Exporté en un an</th><th>Loyer et droits versés</th><th>Bénéfices renvoyés</th><th>Sa caisse</th><th></th></tr>${houseList().map(h => { const a = houseAcct(h.c); return `<tr><td>${houseM(h.c).name}</td><td>${h.status === 'coming' ? `ouvre le ${shortDate(h.openDay)}` : h.status === 'leaving' ? 'elle ferme' : shortDate(h.openDay)}</td><td class="${relationOf(h.c) < HOUSES.relClose + 10 ? 'warn' : ''}">${fmtP(relationOf(h.c))}</td><td>${fmt(m12(h, 'in'))}</td><td>${fmt(m12(h, 'out'))}</td><td>${fmt(m12(h, 'state'))}</td><td>${fmt(m12(h, 'home'))}</td><td>${a ? fmt(a.cash) : '—'}</td><td>${h.status === 'leaving' ? '' : act('house-leave', h.status === 'coming' ? 'Annuler' : 'Renvoyer', ` data-c="${h.c}"`)}</td></tr>`; }).join('')}</table>` : '<p>Aucune maison étrangère au port.</p>');
  if (O.length) {
    const bar = (h, side, g) => act('house-bar', (side === 'in' ? h.noIn : h.noOut)[g] ? 'Rouvrir' : 'Fermer', ` data-c="${h.c}" data-side="${side}" data-good="${g}" class="small"`), S = O.flatMap(h => houseSells(h.c).filter(g => h.noIn[g] || (houseSite(h.c).paid[g] || 0) > 0.5 || houseBrings(h.c).includes(g)).map(g => ({ h, g })));
    const B = O.flatMap(h => houseBuys(h.c).filter(g => rasiMakes(g) && houseBid(h.c, g) > 0).map(g => ({ h, g, q: (((h.months[0] || {}).goods || {})[g] || 0), ask: houseLocalAsk(h, g), spec: (houseSite(h.c).specs || []).some(s => s.g === g) }))).filter(x => x.ask !== null || x.q > 0 || x.h.noOut[x.g]).sort((a, b) => b.q * GOODS[b.g].importPrice - a.q * GOODS[a.g].importPrice || (a.ask || 0) / houseBid(a.h.c, a.g) - (b.ask || 0) / houseBid(b.h.c, b.g)).slice(0, 9);
    html += `<div class="cols"><div><h3>Ce qu’elles vendent ici</h3><table class="grid"><tr><th>Bien</th><th>Maison</th><th>Son prix</th><th>Prix de la Société</th><th>En stock</th><th>Sa part du marché</th><th></th></tr>${S.map(({ h, g }) => { const z = houseSite(h.c), p = houseShare(g, h.c); return `<tr><td>${GOODS[g].name}</td><td>${houseM(h.c).name}</td><td>${h.noIn[g] ? 'fermé' : fmt(housePrice(h.c, g))}</td><td>${fmt(sndCeiling(g))}</td><td>${fmtP(z.paid[g] || 0)}</td><td class="${p > HOUSES.dominant ? 'warn' : ''}">${fmtP(p * 100)} %</td><td>${bar(h, 'in', g)}</td></tr>`; }).join('')}</table></div>`;
    html += `<div><h3>Ce qu’elles achètent pour leur pays</h3>${B.length ? `<table class="grid"><tr><th>Bien</th><th>Maison</th><th>Elle paie</th><th>Nos producteurs demandent</th><th>Parti le mois dernier</th><th></th></tr>${B.map(x => { const bid = houseBid(x.h.c, x.g); return `<tr><td>${GOODS[x.g].name}</td><td>${houseM(x.h.c).name}</td><td>${x.h.noOut[x.g] ? 'fermé' : fmt(bid)}</td><td class="${x.ask !== null && x.ask > bid ? 'warn' : ''}">${x.ask === null ? '—' : fmt(x.ask)}</td><td>${fmtP(x.q)}</td><td>${bar(x.h, 'out', x.g)}</td></tr>`; }).join('')}</table>` : '<p>Rien : nous ne produisons encore rien que leur pays achète.</p>'}<p class="sub">Un mois de vivres reste toujours au pays, et les contrats de l’État chargent d’abord.${O.some(h => h.quayShort) ? ' <span class="warn">Le quai est plein : une partie attend dans leur entrepôt.</span>' : ''}</p></div></div>`;
  }
  return html;
}
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.canal; if (!k) return; canalForm[k] = k === 'amount' ? Number(e.target.value) : e.target.value; render(); });
// ================= Instruction publique (24 décembre 2026, avis de l'auteur sur les écrans 115 à 117) =================
// Le résumé : qui est à enseigner, combien de places, et ce dont le pays aura besoin par compétence ; puis deux directions, une page par sujet
const agesHtml = (L, f, t = 'td') => { let h = ''; for (let a = L.from; a <= L.to; a++) h += `<${t}>${f(a)}</${t}>`; return h; };
const popPace = () => { const H = state.history, z = H[H.length - 1], a = H[Math.max(0, H.length - 105)]; return z && a && a.pop > 0 && z.day > a.day + 180 ? clamp(Math.pow(z.pop / a.pop, 365 / (z.day - a.day)) - 1, 0, 0.12) : 0; }; // croissance par an, sur deux ans
function schoolSummaryHtml() {
  const S = schoolState(), P = SCHOOL.primary, H = SCHOOL.lycee, L = laborMarket(), kids = kidsPrimary(), inP = pupilsIn(P), g = popPace();
  let late = 0; for (let a = P.lastEntry + 1; a <= 17; a++) late += Math.max(0, kidsAged(a) - pupilsAged(a) - pupilsAged(a, 'done')); const ready = pupilsAged(H.from, 'done'), seatP = S.seat || 0, lyc = schoolsOf('lycee').length, seatL = lyc * SCHOOL.size * (H.to - H.from + 1), T = schoolsOf('techSchool').length, seatT = T * SCHOOL.size * SCHOOL.tech.years;
  const line = (l, n, seats) => `<tr><td>${l}</td><td>${fmtP(n)}</td><td>${fmtP(seats)}</td><td>${seats > 0 ? `${fmtP(n / seats * 100)} %` : '—'}</td></tr>`;
  const outQ = pupilsIn(H), outT = S.tech.length * SCHOOL.pass[schoolLaw('programme')], out = { N: null, Q: outQ, T: outT, D: S.abroad.length }, from = { N: 'l’immigration', Q: 'le lycée', T: 'l’établissement spécialisé', D: 'les études à l’étranger' };
  const need = q => { const now = L[q].filled + L[q].vacant, then = now * Math.pow(1 + g, 5), have = L[q].pool + (out[q] || 0), miss = then - have; return `<tr><td>${QUALIFICATIONS[q]}</td><td>${fmtP(L[q].pool)}</td><td>${fmtP(now)}</td><td class="${L[q].vacant >= 1 ? 'neg' : ''}">${fmtP(L[q].vacant)}</td><td>${out[q] === null ? '—' : fmtP(out[q])}</td><td>${fmtP(then)}</td><td class="${miss >= 1 ? 'neg' : ''}">${miss >= 1 ? fmtP(miss) : 'rien'}</td><td>${from[q]}</td></tr>`; };
  const a = `<h3>Qui est à enseigner</h3><table>${row('Enfants de 7 à 12 ans', fmtP(kids))}${row('En classe', `${fmtP(inP)} <small>${kids > 0 ? fmtP(inP / kids * 100) : 0} %</small>`)}${row('Trop âgés pour y entrer', `<span class="${late >= 1 ? 'warn' : ''}">${fmtP(late)}</span> <small>de ${fmt(P.lastEntry + 1)} à 17 ans, jamais passés par l’école</small>`)}${row('Sortis du primaire, prêts pour le lycée', fmtP(ready))}${row('Au lycée', fmtP(pupilsIn(H)))}</table>`;
  const b = `<h3>Les places</h3><table class="grid even free"><tr><th></th><th>Élèves</th><th>Places</th><th>Rempli</th></tr>${line('Primaire', inP, seatP)}${line('Lycée', pupilsIn(H), seatL)}${line('Établissement spécialisé', S.tech.length, seatT)}</table><p>${goBtn('Ce qu’il faut bâtir', 'school', 'Écoles et élèves', 'Ce qu’il faut bâtir')}</p>`;
  return finSplit(a, b, 'half') + `<h3>Ce dont le pays a besoin</h3><table class="grid even free"><tr><th>Compétence</th><th>Actifs</th><th>Postes</th><th>Vacants</th><th>En formation</th><th>Postes dans cinq ans</th><th>Il manquera</th><th>D’où ils viennent</th></tr>${['N', 'Q', 'T', 'D'].map(need).join('')}</table><p class="sub">Dans cinq ans, si le pays grandit de ${fmt(Math.round(g * 1000) / 10)} % par an${g >= 0.12 ? ' (il fait plus aujourd’hui, avec les arrivants)' : ', comme ces deux dernières années'}. Les arrivants qualifiés viendraient en plus.</p>`;
}
function schoolClassesHtml() {
  const S = schoolState(), P = SCHOOL.primary, H = SCHOOL.lycee, pct = (n, k) => k > 0 ? `${fmtP(n / k * 100)} %` : '—';
  return '<h3>Classe par classe</h3>' + finTile([['À l’école primaire', jPc(S.share || 0), S.share < 0.3 ? 'neg' : ''], ['À portée d’une école', jPc(kidsPrimary() ? Math.min(1, (S.near || 0) / kidsPrimary()) : 0)], ['Familles qui acceptent', jPc(schoolWill())], ['Lycéens', fmtP(pupilsIn(H))], ['Qualifiés formés au lycée', fmtP(S.made.Q)]])
    + `<h3>Le primaire</h3><table class="grid even"><tr><th></th>${agesHtml(P, a => `${a} ans`, 'th')}</tr><tr><td>Enfants du pays</td>${agesHtml(P, a => fmtP(kidsAged(a)))}</tr><tr><td>En classe</td>${agesHtml(P, a => fmtP(pupilsAged(a)))}</tr><tr><td>Part</td>${agesHtml(P, a => pct(pupilsAged(a), kidsAged(a)))}</tr></table>`
    + `<h3>Le lycée</h3><table class="grid even"><tr><th></th>${agesHtml(H, a => `${a} ans`, 'th')}</tr><tr><td>Enfants du pays</td>${agesHtml(H, a => fmtP(kidsAged(a)))}</tr><tr><td>Au lycée</td>${agesHtml(H, a => fmtP(pupilsAged(a)))}</tr><tr><td>Sortis après le primaire</td>${agesHtml(H, a => fmtP(pupilsAged(a, 'done')))}</tr></table><p class="sub">À 17 ans, le lycéen sort ouvrier qualifié (Q).</p>`;
}
function schoolListHtml() {
  const L = [...schoolsOf('primarySchool').map(o => [o, 'École primaire', SCHOOL.size * 6]), ...schoolsOf('lycee').map(o => [o, 'Lycée', SCHOOL.size * 4])];
  return '<h3>Les écoles</h3>' + (L.length ? finTile([['Écoles primaires', fmt(schoolsOf('primarySchool').length)], ['Lycées', fmt(schoolsOf('lycee').length)], ['Élèves', fmtP(L.reduce((t, [o]) => t + (o.pupils || 0), 0))], ['Coût par mois', eN(L.reduce((t, [o]) => t + officeOpex(o), 0))]])
    + `<table class="grid even free" data-limit="14"><tr><th>École</th><th>Où</th><th>Élèves</th><th>Places</th><th>Classes ouvertes</th><th>Personnel</th><th>Par mois</th></tr>${L.map(([o, n, k]) => `<tr><td>${n}</td><td>${cityName(cellAt(o.x, o.y))} (${cellName(cellAt(o.x, o.y))})</td><td>${fmtP(o.pupils || 0)}</td><td>${fmtP(k)}</td><td>${fmtP(o.classes || 0)}</td><td>${crewText(officeStaff(o))}</td><td>${eN(officeOpex(o))}</td></tr>`).join('')}</table>` : note('Aucune école.'));
}
// Ce qu'il faut bâtir : écoles, professeurs, argent, et où commencer
function schoolEffortsHtml() {
  const S = schoolState(), P = SCHOOL.primary, H = SCHOOL.lycee, want = kidsPrimary() * schoolWill(), per = SCHOOL.size * 6, n = Math.max(0, Math.ceil((want - (S.seat || 0)) / per)), ready = pupilsAged(H.from, 'done') * SCHOOL.toLycee[schoolLaw('programme')], ly = Math.max(0, Math.ceil((ready + pupilsAged(H.from)) / SCHOOL.size) - schoolsOf('lycee').length), cP = typeCost('primarySchool'), cL = typeCost('lycee'), L = laborMarket();
  const going = t => state.projects.filter(p => p.type === t && ['planned', 'queued', 'active'].includes(p.status)).length;
  const a = `<h3>Pour que chaque famille qui le veut ait une place</h3><table class="grid even free"><tr><th></th><th>Il en manque</th><th>En chantier</th><th>À bâtir</th><th>Par mois ensuite</th><th>Professeurs</th></tr><tr><td>Écoles primaires</td><td>${fmtP(n)}</td><td>${fmt(going('primarySchool'))}</td><td>${n ? eN(n * cP) : '—'}</td><td>${n ? eN(n * primaryCost()) : '—'}</td><td>${n ? `${fmtP(n * 6)} Q, ${fmtP(n)} T` : '—'}</td></tr><tr><td>Lycées</td><td>${fmtP(ly)}</td><td>${fmt(going('lycee'))}</td><td>${ly ? eN(ly * cL) : '—'}</td><td>${ly ? eN(ly * (5 * WAGES.T + 4 * H.gear)) : '—'}</td><td>${ly ? `${fmtP(ly * 5)} T` : '—'}</td></tr></table><table>${row('Ouvriers qualifiés sans poste', fmtP(L.Q.free))}${row('Techniciens sans poste', `<span class="${L.T.free < n + ly * 5 ? 'warn' : ''}">${fmtP(L.T.free)}</span>`)}</table>`;
  const G = schoolGaps(), spots = (G.some(x => x.v >= 5) ? G.filter(x => x.v >= 5) : G.slice(0, 1)).slice(0, 8), here = (L, c) => L.filter(o => o.x === c.x && o.y === c.y).length, up = schoolsOf('primarySchool'), soon = schoolGoing('primarySchool'), b = `<h3>Où commencer</h3>${spots.length ? `<table class="grid even free"><tr><th>Lieu</th><th>Habitants</th><th>Écoles</th><th>Enfants sans place</th><th></th></tr>${spots.map(({ c, v }) => `<tr><td>${esc(cityName(c))}&nbsp;<small>${cellName(c)}</small></td><td>${fmtP(c.pop || 0)}</td><td>${fmt(here(up, c))}${here(soon, c) ? ` <small>et ${fmt(here(soon, c))} en chantier</small>` : ''}</td><td>${fmtP(v)}</td><td>${button('page-build', 'Bâtir', `data-type="primarySchool" data-x="${c.x}" data-y="${c.y}" class="small" title="${eN(cP)}"`)}</td></tr>`).join('')}</table>` : `<p>Il faut une case d’au moins ${fmtP(SCHOOL.minPop)} habitants.</p>`}<p class="sub">Une ville peut avoir plusieurs écoles. Une école prend ${fmtP(SCHOOL.size * 6)} enfants.</p><p>${goBtn('Un lycée : Chantiers', 'construction', null, null, 'Projets')}</p>`;
  return finSplit(a, b, 'half');
}
function schoolLawPageHtml() {
  const S = schoolState(), law = k => FOUNDING_CHOICES.school[k].options[schoolLaw(k)];
  return `<h3>La loi sur l’école</h3><table class="grid even free"><tr><th>Question</th><th>La loi dit</th><th>Ce que cela fait</th></tr>${[['Qui doit y aller', 'obligation'], ['Qui paie le primaire', 'payeur'], ['Ce qu’on y apprend', 'programme']].map(([l, k]) => `<tr><td>${l}</td><td><b>${law(k).name}</b></td><td>${COUNCIL_SHORT['school.' + k][schoolLaw(k)] || ''}</td></tr>`).join('')}</table><table>${row('Familles qui acceptent', jPc(schoolWill()))}${row('Bourse d’un lycéen', `${fmt(studyGrant('Q'))} par mois`)}${S.paid ? row('Payé par les districts', `${eN(S.paid)} le mois dernier`) : ''}${schoolFeesWeek() ? row('Versé par les familles', `${eN(schoolFeesWeek() * WEEKS_PER_MONTH)} par mois`) : ''}</table><p>${lawsLink('Changer la loi sur l’école')}</p>`;
}
function schoolYearsHtml() {
  const S = schoolState();
  return '<h3>Les promotions, année par année</h3>' + (S.years.length ? `<table class="grid even free" data-limit="14"><tr><th>Année</th><th>Fin du primaire</th><th>Qualifiés (Q)</th><th>Techniciens (T)</th><th>Diplômés (D)</th></tr>${S.years.map(y => `<tr><td>${y.year}</td><td>${fmtP(y.primary)}</td><td>${fmtP(y.Q)}</td><td>${fmtP(y.T)}</td><td>${fmtP(y.D)}</td></tr>`).join('')}</table>` : note('La première sort en janvier.'));
}
// Les professeurs envoyés par un pays : l'accord en cours, ou de quoi en demander un (sim_ecole.js)
function coopHtml() {
  const C = SCHOOL.coop, L = coops(), N = coopNeed(), need = coopText(N), away = state.missions.find(m => m.mandate && m.mandate.kind === 'coop');
  let h = '<h3>Professeurs envoyés par un pays</h3>' + (L.length ? `<table class="grid"><tr><th>Pays</th><th>Envoyés</th><th>Paie</th><th>Par mois</th><th>Jusqu’au</th></tr>${L.map(k => `<tr><td>${MARKETS[k.c].name}</td><td>${coopText(k)}</td><td>${C.pay[k.pay].name}</td><td>${k.pay === 'none' ? '—' : fmt(Math.round(coopMonth(k)))}</td><td>${k.here ? shortDate(k.end) : `arrivent le ${shortDate(k.arrive)}`}</td></tr>`).join('')}</table>` : '');
  if (away) return h + `<p>Un envoyé en parle à ${MARKETS[away.country].name}, retour le ${shortDate(away.endDay)}.</p>`;
  if (!need) return h + `<p class="sub">${L.length ? 'Toutes les chaires sont pourvues.' : 'Aucune chaire n’est vide aujourd’hui.'}</p>`;
  return h + `<p>Il manque ${need}. Un accord dure ${fmt(C.years)} ans ; un envoyé le négocie.</p><table class="grid"><tr><th>Pays</th><th>Relation</th>${Object.values(C.pay).map(P => `<th>${P.name}</th>`).join('')}</tr>${SCHOOL.abroad.countries.map(c => `<tr><td>${MARKETS[c].name}</td><td>${fmtP(relationOf(c))}</td>${Object.keys(C.pay).map(p => { const e = coopBlocked(c, p) || (hqBuilt('foreign') ? freeDiplomats() > 0 ? '' : 'Aucun envoyé n’est libre.' : 'Il faut le bâtiment des Relations extérieures.'), n = coopSend(p); return `<td>${button('coop-ask', p === 'none' ? [n.D ? `${fmtP(n.D)} D` : '', n.T ? `${fmtP(n.T)} T` : ''].filter(Boolean).join(' et ') : `${fmt(Math.round(coopMonth({ ...n, pay: p })))} par mois`, `data-c="${c}" data-p="${p}" class="small" ${e ? `disabled title="${esc(e)}"` : ''}`)}</td>`; }).join('')}</tr>`).join('')}</table>`;
}
// L'établissement spécialisé : un Q en sort technicien
function techSchoolHtml() {
  const S = schoolState(), T = SCHOOL.tech, here = schoolsOf('techSchool'), year = y => S.tech.filter(b => Math.floor((state.day - b.start) / 365.25) === y).length;
  if (!here.length) return `<h3>L’établissement spécialisé</h3><p>Il n’existe pas encore. Un ouvrier qualifié (Q) y devient technicien (T) en ${fmt(T.years)} ans ; des adultes peuvent y entrer.</p><p>${goBtn('Le bâtir : Chantiers', 'construction', null, null, 'Projets')}</p>`;
  const a = `<h3>Les élèves</h3><table class="grid even free one"><tr><th>Année d’études</th><th>Élèves</th></tr>${[0, 1, 2].map(y => `<tr><td>${['Première', 'Deuxième', 'Troisième'][y]}</td><td>${fmtP(year(y))}</td></tr>`).join('')}</table><table>${row('Places cette année', fmtP(SCHOOL.size * techTeachers() / T.profs))}<tr><th>Entrées voulues par an</th><td><input type="number" min="0" max="${SCHOOL.size}" step="1" value="${S.wanted}" data-school-wanted="1" class="small"> <small>(${SCHOOL.size} au plus)</small></td></tr>${row('Réussite', jPc(SCHOOL.pass[schoolLaw('programme')]))}</table>`;
  const b = `<h3>Ceux qui enseignent</h3><table>${row('Directeur', here[0].hired ? '1 sur 1 D' : '<span class="warn">0 sur 1 D</span>')}${row('Professeurs', `<span class="${techTeachers() < T.profs ? 'warn' : ''}">${fmtP(techTeachers())} sur ${fmtP(T.profs)} D</span>`)}${row('Coût par mois', `${eN(officeOpex(here[0]) + techCount() * studyGrant('T'))} <small>dont ${fmt(studyGrant('T'))} de bourse par élève</small>`)}</table><p class="sub">Y entrent des ouvriers qualifiés sans poste ; s’il manque des techniciens, d’autres quittent le leur pendant ${fmt(T.years)} ans. L’école n’embauche que des diplômés sans poste.</p>`;
  return '<h3>L’établissement spécialisé</h3>' + finTile([['Élèves', fmtP(S.tech.length)], ['Techniciens formés', fmtP(S.made.T)], ['Techniciens du pays', fmtP(laborMarket().T.pool)], ['Postes T vacants', fmtP(laborMarket().T.vacant), laborMarket().T.vacant >= 1 ? 'neg' : '']]) + finSplit(a, b, 'half');
}
function abroadHtml() {
  const S = schoolState(), A = SCHOOL.abroad, act = (a, label, data = '', off = false) => `<button data-action="${a}"${data}${off ? ' disabled' : ''}>${label}</button>`;
  const a = `<h3>Où envoyer un technicien</h3><table class="grid even free"><tr><th>Pays</th><th>Relation</th><th>Au départ</th><th>Par an ensuite</th><th>En tout</th><th></th></tr>${A.countries.map(c => { const e = abroadBlocked(c); return `<tr><td>${MARKETS[c].name}</td><td class="${relationOf(c) < A.relMin ? 'warn' : ''}">${fmtP(relationOf(c))}</td><td>${fmt(abroadStart(c))}</td><td>${fmt(abroadYear(c))}</td><td>${fmt(Math.round(abroadTotal(c)))}</td><td>${act('abroad-send', 'Envoyer', ` data-c="${c}" title="${e.replace(/"/g, '&quot;')}"`, !!e)}</td></tr>`; }).join('')}</table><p class="sub">Il part ${fmt(A.years)} ans et revient diplômé (D). Au départ : l’aller et la première année d’études. En tout : le voyage, les études et la bourse de ${fmt(studyGrant('D'))} par mois. La relation gagne ${A.relGo} à chaque départ, ${A.relBack} à chaque retour.</p>`;
  const b = `<h3>Ils y sont</h3>${S.abroad.length ? `<table class="grid even free"><tr><th>Nom</th><th>Pays</th><th>Retour</th></tr>${S.abroad.map(b => `<tr><td>${esc(b.name)}</td><td>${MARKETS[b.c].name}</td><td>${shortDate(b.end)}</td></tr>`).join('')}</table>` : '<p>Personne n’étudie à l’étranger aujourd’hui.</p>'}`;
  return '<h3>Étudier à l’étranger</h3>' + finTile([['À l’étranger', fmtP(S.abroad.length)], ['Départs encore possibles', `${fmtP(Math.max(0, abroadLeft()))} cette année`], ['Revenus diplômés', fmtP(S.made.D)], ['Restés là-bas', fmtP(S.made.lost), S.made.lost ? 'neg' : '']]) + finSplit(a, b);
}
// Le vivier : les techniciens et les diplômés, un par un
function graduatesPageHtml() {
  schoolPeople(); const L = laborMarket(), S = schoolState().people.slice().sort((a, b) => a.q === b.q ? b.since - a.since : a.q === 'D' ? -1 : 1);
  return '<h3>Le vivier</h3>' + finTile([['Techniciens (T)', fmtP(L.T.pool)], ['Postes T vacants', fmtP(L.T.vacant), L.T.vacant >= 1 ? 'neg' : ''], ['Diplômés (D)', fmtP(L.D.pool)], ['Postes D vacants', fmtP(L.D.vacant), L.D.vacant >= 1 ? 'neg' : '']])
    + (S.length ? `<table class="grid even free" data-limit="14"><tr><th>Nom</th><th>Grade</th><th>D’où il vient</th><th>Depuis</th></tr>${S.map(p => `<tr><td>${esc(p.name)}</td><td>${QUALIFICATIONS[p.q]}</td><td>${p.away ? `étudie à ${MARKETS[p.away].name}` : p.from}</td><td>${shortDate(p.since)}</td></tr>`).join('')}</table>` : note('Aucun technicien ni diplômé.'));
}
function immigrationReforms() {
  ensureChannels();
  const card = o => { const M = originModel(o), C = state.channels[o], pol = immigPolicy(), shut = pol === 'qualifiee' && isLandOrigin(o) && o !== 'irin', open = countryOpen(o), sea = IMMIGRATION.origin[o].way === 'sea', blk = pathBlock(o);
    return `<div class="capcard${open && !blk ? '' : ' low'}"><h4>${IMMIGRATION.names[o]}</h4><span class="big">${fmtP(M.year)}</span><small>${open ? blk ? esc(blk) : 'attendus par an' : 'par an, si vous l’ouvrez'}</small><table>${row('Arrivés en douze mois', fmtP(arrivals12(o)))}${row('Ils viennent', sea ? 'par la mer' : 'à pied')}${row('Surtout', o === 'irin' ? 'des techniciens' : o === 'visiwani' ? 'des hommes sous contrat' : 'des familles')}${row('Effort', `<input type="number" min="${pol === 'ouverte' ? IMMIGRATION.openMinEffort : 0}" max="100" step="${IMMIGRATION.effort.step}" value="${effortOf(o)}" data-imm="${o}" data-field="effort" class="small"> %`)}</table><p><label><input type="checkbox" data-imm="${o}" data-field="open" ${open ? 'checked' : ''} ${pol === 'ouverte' || shut ? 'disabled' : ''}> Ouvert</label> &nbsp; ${button('card-open', 'Le détail', `data-card="channel:${o}"`)}</p></div>`; };
  const Q = state.offices.filter(x => x.type === 'passengerQuay'), n = state.laborContracts.reduce((t, c) => t + c.n, 0), next = state.laborContracts.slice().sort((a, b) => a.endDay - b.endDay)[0];
  return `<div class="capcards">${IMMIGRATION.countries.map(card).join('')}</div><table style="margin-top:14px">${row('Quai des voyageurs', Q.length ? Q.map(x => cellName(x)).join(', ') : `<span class="warn">aucun : ${fmt(IMMIGRATION.slowUnload)} personnes débarquent par semaine et par port</span>`)}${n ? row('Sous contrat', `${fmtP(n)} travailleurs, les prochains finissent le ${shortDate(next.endDay)}`) : ''}</table>`;
}
// Réglages d'un pays (case « ouvert » et curseur d'effort) : ils sont de l'Intérieur et passent par ce gestionnaire
document.addEventListener('change', e => {
  const o = e.target.dataset && e.target.dataset.imm;
  if (!o || !state.channels[o]) return;
  const C = state.channels[o], f = e.target.dataset.field;
  if (f === 'open') { C.open = e.target.checked; if (C.open) addLog(`L’Intérieur ouvre le canal ${deName(o)}.`); }
  else if (f === 'effort') C.effort = clamp(Math.round((Number(e.target.value) || 0) / IMMIGRATION.effort.step) * IMMIGRATION.effort.step, 0, 100);
  updateLabor();
  render();
});

const BUREAU_VIEWS = {
  council: councilHtml,
  governor: governorSummary,
  commission: commissionSummary,
  finance: financeSummary,
  economy: () => '',
  commerce: commerceSummary,
  foreign: foreignSummary,
  research: researchSummary,
};
const BUREAU_REFORMS = { interior: immigrationReforms };
