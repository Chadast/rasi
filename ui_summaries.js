'use strict';
// Rasi – interface : synthèses de l'Intérieur, des Relations extérieures (offres, canaux) et des Chantiers.


// ---------- Intérieur : population, chômage, logement, immigration ----------
const unemploymentRate = () => state.hh && state.hh.actives ? state.hh.unemployed / state.hh.actives : 0;

function interiorSummaryHtml() {
  const h = state.hh || householdEstimate(), hs = housingState(), pop = totalPopulation(), R = refugeeState(), A = IMMIGRATION.countries.reduce((t, c) => t + arrivals12(c), 0), dm = state.demo || newDemo(), D = state.districts || [], ask = D.filter(d => districtAskDossier(d)).length, sick = hs.risk > 0.15 ? 'élevé' : hs.risk > 0.03 ? 'moyen' : 'faible';
  const t = recsLineHtml('interior') + finTile([['Population', fmtP(pop)], ['Arrivés en douze mois', fmtP(A)], ['Chômage', `${fmt(Math.round(unemploymentRate() * 1000) / 10)} %`, unemploymentRate() > 0.05 ? 'neg' : ''], ['Sans logement', hs.total >= 1 ? fmtP(hs.total) : 'personne', hs.total >= 1 ? 'neg' : ''], ['Risque sanitaire', sick, hs.risk > 0.03 ? 'neg' : '']]);
  const born = demoSum(dm.y, 'births'), dead = demoSum(dm.y, 'deaths') + demoSum(dm.y, 'famine') + demoSum(dm.y, 'fever'), H = (state.history || []).slice(-WEEKS_PER_YEAR * 10), ch = H.length > 20 && H[0].pop !== undefined ? `<div class="chart-card"><p class="chart-title"><b>Population</b></p>${seriesChart(H.filter((_, i) => i % 4 === 0), [['Habitants', r => r.pop]])}</div>` : '';
  const a = `${ch}<h3>Qui habite le pays</h3><table class="grid even free"><tr><th>Groupe</th><th>Personnes</th><th>Au chômage</th><th>Mal logés</th></tr>${Object.keys(state.groups).map(k => { const x = h.groups ? h.groups[k] : null; return `<tr><td>${GROUP_DEFS[k].name}</td><td>${fmtP(groupPop(state.groups[k]))}</td><td>${x && x.actives && x.unemployed >= 1 ? `${fmtP(x.unemployed / x.actives * 100)} %` : '—'}</td><td>${hs.precarious[k] >= 1 ? fmtP(hs.precarious[k]) : '—'}</td></tr>`; }).join('')}</table>`;
  const b = `<h3>À regarder</h3><table>${row(goBtn('Naissances et décès', 'interior', 'Population et statistiques', 'Démographie'), `${fmtP(born)} et ${fmtP(dead)} <small>cette année</small>`)}${row(goBtn('Réfugiés sans abri', 'interior', 'Immigration', 'Réfugiés'), R.wait >= 1 ? `<span class="neg">${fmtP(R.wait)}</span>` : 'aucun')}${row(goBtn('Territoire administré', 'interior', 'Administration territoriale', 'Bureaux'), `${fmtP(coverageShare() * 100)} %`)}${row(goBtn('Districts', 'districts'), `${fmt(D.length)}${ask ? `, <span class="warn">${fmt(ask)} demande${ask > 1 ? 's' : ''} d’argent</span>` : ''}`)}${row('Politique d’immigration', `${immigrationPolicyName()} ${goBtn('Lois', 'council', undefined, undefined, 'Lois')}`)}</table>` + ownMinistryHtml('interior');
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
  const h = finTile([['Naissances cette année', num(all('births'))], ['Décès ordinaires', num(all('deaths'))], ['Morts de faim ou de fièvre', num(all('famine') + all('fever')), all('famine') + all('fever') >= 1 ? 'neg' : ''], ['Départs', num(all('left')), all('left') >= 1 ? 'neg' : ''], ['Enfants', pop ? `${fmtP(kidsAll / pop * 100)} %` : '—']]);
  const age = [['0 à 5 ans', 0, 6], ['6 à 11 ans', 6, 12], ['12 à 17 ans', 12, 18]].map(([l, a, b]) => [l, k => kidsOf(state.groups[k]).slice(a, b).reduce((t, n) => t + n, 0)]);
  const G = `<h3>Les âges</h3><table class="grid even free"><tr><th></th>${keys.map(k => `<th>${GROUP_DEFS[k].name}</th>`).join('')}</tr>${[...age, ['Adultes au travail', k => QS.reduce((t, q) => t + (state.groups[k].actives[q] || 0), 0)], ['Adultes à charge', k => Math.max(0, state.groups[k].dependents - childCount(state.groups[k]))]].map(([l, f]) => `<tr><td>${l}</td>${keys.map(k => `<td>${num(f(k))}</td>`).join('')}</tr>`).join('')}</table>`;
  const Y = `<h3>Cette année</h3><table class="grid even free"><tr><th></th>${keys.map(k => `<th>${GROUP_DEFS[k].name}</th>`).join('')}</tr>${[['Naissances', 'births'], ['Décès ordinaires', 'deaths'], ['Morts de faim', 'famine'], ['Morts de fièvre', 'fever'], ['Départs', 'left'], ['Jeunes devenus actifs', 'young']].map(([l, f]) => `<tr><td>${l}</td>${keys.map(k => `<td>${num(v(dm.y, k, f))}</td>`).join('')}</tr>`).join('')}</table>`;
  const P = dm.hist.length ? `<h3>Les années closes</h3><table class="grid even free"><tr><th>Année</th><th>Population au 1er janvier</th><th>Naissances</th><th>Décès ordinaires</th><th>Morts de faim ou de fièvre</th><th>Départs</th><th>Jeunes devenus actifs</th></tr>${dm.hist.slice(-8).reverse().map(r => `<tr><td>${r.year}</td><td>${fmtP(r.pop)}</td><td>${num(demoSum(r.by, 'births'))}</td><td>${num(demoSum(r.by, 'deaths'))}</td><td>${num(demoSum(r.by, 'famine') + demoSum(r.by, 'fever'))}</td><td>${num(demoSum(r.by, 'left'))}</td><td>${num(demoSum(r.by, 'young'))}</td></tr>`).join('')}</table>` : '';
  return h + finSplit(G, Y, 'half') + P;
}

// ---------- Relations extérieures : missions, offres, relations ----------
// L'état actuel d'une offre, en clair
function offerState(o) {
  if (o.kind === 'transit') return `accord de transit vers Irin : droit de ${fmt(o.fee * 100)} % de la valeur, ${fmt(o.years)} ans${o.cap ? `, au plus ${fmt(o.cap)} t par mois` : ''}`;
  if (o.kind === 'agreement') return `accord commercial : ${agreementText(o)} ; ${fmt(o.years)} ans${o.customsCut ? ', douane réduite' : ''}`;
  if (o.kind === 'loan') return `prête ${fmt(o.amount)} sur ${fmt(o.years)} ans à ${pct1(o.rate)} % (mensualité ${fmt(o.monthly)}) ; garantie : ${guaranteeText(o.guarantee)}`;
  if (o.kind === 'buyer') return `achète ${cargo(o.good, o.monthly)} par mois à ${fmt(o.price)} départ Rasi, ${fmt(o.months)} mois, préavis ${fmt(o.notice ?? DIPLOMACY.noticeMonths)} mois${o.condition ? ` ; ${o.condition}` : ''}`;
  return `vend ${cargo(o.good, o.monthly || 1)} par mois, livrés chaque mois, à ${fmt(o.factor * 100)} % du prix mondial, ${fmt(o.months)} mois${o.condition ? ` ; ${o.condition}` : ''}`;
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
  if (k.minFactor) out.push(`prix au moins ${fmt(k.minFactor * 100)} % du prix mondial`);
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
// La Justice : le délai d'abord, puis où l'on juge, les droits, les crimes et les procès
function justiceSummary() {
  const J = justiceState(), C = courts(), pc = v => `${fmtP(v * 100)} %`, months = d => d < 0.5 ? 'moins d’un mois' : `${fmtP(d)} mois`, law = k => { const o = justiceOpt(k); return FOUNDING_CHOICES.justice[k].options[o].name; };
  let html = kpis([['Délai de jugement', months(J.delay), J.delay > JUSTICE.fairMonths * 2 ? 'neg' : ''], ['Habitants bien jugés', pc(J.share), J.share < 0.5 ? 'neg' : ''], ['Confiance du privé', pc(justiceConfidence()), justiceConfidence() < 0.9 ? 'neg' : ''],
    ['Crimes pour 1 000 habitants', `${fmt(Math.round(J.crime * 120) / 10)} par an`, J.crime > 2 ? 'neg' : ''], [prisons().length ? 'Prison' : 'Cellules', `${fmtP(J.held + J.convicts)} pour ${fmtP(J.places ?? policeCells())} places`, J.crowd > 1 ? 'neg' : '']]);
  html += '<h3>Affaires et tribunaux</h3><table>' + row('Affaires portées', `${fmtP(J.brought || 0)} par mois`) + row(C.length ? 'Jugées au tribunal' : 'Jugées par le préfet', `${fmtP(J.judged)} par mois, ${fmtP(courtCapacity())} au plus`) + (peaces().length ? row('Jugées au village', `${fmtP(J.peace || 0)} par mois, ${fmtP(peaceCapacity())} au plus`) : '') + row('En attente', fmtP(J.pending)) + row('Qui juge', law('juge')) + row('Où l’on juge', law('acces')) + '</table>'
    + `<ul class="list">${C.length ? C.map(o => `<li>Tribunal ${dePlace(cellAt(o.x, o.y))}</li>`).join('') + (peaces().length ? `<li>${peaces().length > 1 ? 'Justices' : 'Justice'} de paix : ${peaces().map(o => placeName(cellAt(o.x, o.y))).join(', ')}</li>` : '') : '<li>Aucun tribunal : le préfet juge près de la préfecture.</li>'}</ul>`
    + (state.labor && state.labor.fill.D < 0.95 ? `<p class="warn">Il manque des diplômés : ${pc(state.labor.fill.D)} de leurs postes sont pourvus dans l’administration.</p>` : '')
    + `<p>${goBtn('Lois', 'council', 'Lois')}</p>`;
  html += '<h3>Les droits</h3><table>' + justiceRights().map(r => row(r.name, `<b>${RIGHT_STEPS[r.step]}</b><br><small>${r.why}</small>`)).join('') + '</table>';
  html += '<h3>Crimes et peines</h3><table>' + row('Crimes ce mois-ci', fmtP(J.crimes)) + row('Coupables jugés', `${fmtP(J.guilty || 0)} par mois`) + row('Gardés avant jugement', fmtP(J.held)) + row('Condamnés en prison', prisons().length ? fmtP(J.convicts) : 'pas de prison') + row('Garde avant jugement', law('detention')) + row('Les peines', law('peines')) + row('Amendes', J.fines >= 0.5 ? `${fmt(Math.round(J.fines))} par mois au Trésor` : 'aucune') + '</table>';
  html += '<h3>Procès contre l’État</h3><table>' + row('Recours', law('recours')) + row('Gagnés par l’État', fmtP(J.won)) + row('Perdus', fmtP(J.lost)) + row('Versé aux plaignants', J.paid ? fmt(J.paid) : 'rien') + (justiceScandal() ? row('Confiance dans les juges', `<span class="warn">entamée jusqu’au ${shortDate(J.scandal + JUSTICE.scandalDays)}</span>`) : '') + '</table>'
    + (J.trials.length ? `<ul class="list">${J.trials.map(t => `<li>${esc(t.who)}, ${fmt(t.sum)} demandés${t.court ? `, audience le ${shortDate(t.hearing)}` : ', attend votre réponse'}</li>`).join('')}</ul>` : '');
  // L'inspection : ce qu'elle sait des ministères, ce qu'elle tient chez les employeurs
  const I = inspectState(), O = inspectors(), look = civil('controle') !== 'aucun', act = (a, l, x = '') => button(a, l, x);
  html += '<h3>Les ministères</h3>' + (!O ? `<p>Personne ne contrôle les ministères : ce qui s’y perd ne se voit pas.</p><p>${act('inspect-open', `Ouvrir l’inspection générale (${fmt(OFFICE_TYPES.inspection.opexMonth)} par mois)`)}</p>`
    : `${look ? '' : '<p class="warn">La loi sur la fonction publique ne laisse pas l’inspection entrer dans les ministères.</p>'}<table class="grid"><tr><th>Ministère</th><th>Visité le</th><th>Travail perdu</th><th>Constat</th></tr>${inspectedMinistries().map(id => { const k = I.known[id]; return `<tr><td>${bureauName(id)}</td><td>${k ? shortDate(k.day) : 'jamais'}</td><td>${k ? pc(k.v) : '?'}</td><td>${k ? graftWord(k.v) : ''}</td></tr>`; }).join('')}</table>`);
  const on = labourLaw();
  html += '<h3>Les employeurs</h3><table class="grid"><tr><th>District</th><th>Employeurs</th><th>Visites par mois</th><th>Loi tenue</th><th></th></tr>' + (state.districts || []).map(d => { const e = employersOf(d), off = labourOffice(d);
    return `<tr><td>${esc(d.name)}</td><td title="${esc(Object.entries(e.n).filter(([, v]) => v).map(([k, v]) => `${fmtP(v)} ${v > 1 ? k : k.replace(/s$/, '')}`).join(', '))}">${fmtP(e.all)}</td><td>${off ? fmtP(labourVisits(d)) : 'pas de bureau'}</td><td>${on ? pc(labourBy(d)) : '—'}</td><td>${act(off ? 'labour-close' : 'labour-open', off ? 'Fermer' : `Ouvrir (${fmt(OFFICE_TYPES.labour.opexMonth)} par mois)`, `data-d="${d.id}"`)}</td></tr>`; }).join('') + '</table>'
    + `<p>Contrat et salaire : <b>${voletOption('economy.contrat', labour('contrat')).name.toLowerCase()}</b>. La journée : <b>${voletOption('economy.duree', labour('duree')).name.toLowerCase()}</b>.${on ? ` La loi couvre ${pc(labourApplied())} des emplois du pays.` : ' Rien à contrôler tant que la loi sur le travail ne dit rien.'}${I.severance >= 0.5 ? ` Payé ce mois-ci aux ouvriers renvoyés : ${fmt(Math.round(I.severance))}.` : ''}</p>`
    + (O ? `<p>${act('inspect-close', 'Fermer l’inspection générale')}</p>` : '');
  return html + note(`Le délai est ce qui compte : jusqu’à ${fmt(JUSTICE.fairMonths)} mois, un jugement vaut tout son poids ; à ${fmt(JUSTICE.lostMonths)}, plus rien. Un tribunal suffit pour environ 5 000 habitants. Mal jugé, le pays voit le privé bâtir moins et le mécontentement monter.`);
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
    ${md.kind === 'buy' ? `<label>Volume mensuel<input type="number" min="1" step="1" value="${md.monthly}" data-mission="monthly" class="small"> <small>${GOODS[md.good].unit} / mois, livrés chaque mois</small></label><label>Prix visé<input type="number" min="50" max="150" step="5" value="${Math.round((md.factor || 0.9) * 100)}" data-mission="factor" class="small"> <small>% du prix mondial</small></label>` : ''}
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
  html += '<div><h3>Missions en cours</h3>' + (state.missions.length ? '<ul class="list">' + state.missions.map(m => `<li><b>${MARKETS[m.country].name}</b>${m.canal ? ' (par sa maison de commerce)' : ''} · partie le ${shortDate(m.startDay)}, retour le ${shortDate(m.endDay)} · ${fmt(m.spent)} dépensés</li>`).join('') + '</ul>' : note('Aucune.'));
  html += '<h3>Fournisseurs trouvés</h3>';
  const sup = Object.entries(state.suppliers).flatMap(([c, x]) => Object.entries(x).map(([g, s]) => `<li>${MARKETS[c].name} : ${cargo(g, s.monthly || 0)} par mois de ${GOODS[g].name.toLowerCase()} à ${fmt(s.factor * 100)} % du prix mondial${s.exclusive ? ' (exclusivité)' : ''}, jusqu’au ${shortDate(s.endDay)}</li>`));
  html += (sup.length ? `<ul class="list">${sup.join('')}</ul>` : note('Aucun : on n’achète qu’à Bahari, la tutelle, au prix mondial.')) + '</div></div>';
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
  if (ch === 'bahari') desc = `Des familles de colons (${fmt(O.activeShare * 100)} % d’actifs, surtout N, des Q, T et D), par navire de passagers environ toutes les ${fmt(O.everyWeeks)} semaines (traversée de ${fmt(leadWeeks('bahari'))} semaines). Ils rejoignent les fondateurs et apportent ${fmt(O.savings.N)} d’épargne par actif. Rasi promet la terre à défricher : ${fmt((O.lure - 1) * 100)} % de salaire espéré en plus.`;
  else if (ch === 'visiwani') desc = `Des hommes seuls sous contrat, N et, si vous le demandez, ouvriers qualifiés Q, par navire de passagers tous les trois mois. Un navire part au début de chaque trimestre avec le quart du nombre annuel, qui est le plus petit du quota du joueur (un plafond) et des candidats du marché (l’écart de salaire). Ils repartent à la fin du contrat, sauf renouvellement ; à leur ${fmt(IMMIGRATION.visiwani.familyAtRenewal)}e renouvellement, ils font venir leur famille (${fmt(IMMIGRATION.visiwani.familyDependents)} personnes à charge chacun), deviennent résidents et n’envoient plus rien au pays.${state.reunitedTotal ? ` Déjà ${fmtP(state.reunitedTotal)} regroupés.` : ''} Le supplément de salaire au-delà de ${fmt(WAGES.N)} est payé par l’Intérieur.`;
  else if (ch === 'irin') desc = `Peu de gens, surtout des techniciens (T) et des diplômés (D), par la route de terre quand elle est ouverte (poste frontière et accord de transit). Ils apportent une épargne élevée (${fmt(O.savings.T)} par T, ${fmt(O.savings.D)} par D), qui entre en or. Leurs sociétés ne se créent pas encore.`;
  else desc = `Des familles Wakulima, à pied, seulement par le poste frontière qui fait face à ${IMMIGRATION.names[ch]} (l’avant-poste nord ou un poste bâti) : ${fmt(O.activeShare * 100)} % d’actifs, presque tous N, beaucoup de personnes à charge, ${fmt(O.savings.N)} d’épargne par actif.`;
  const sea = O.way === 'sea';
  const how = sea ? ` Ils débarquent au quai des voyageurs (${fmt(IMMIGRATION.passengerQuay)} par semaine) ou, sans lui, lentement sur les quais commerciaux (${fmt(IMMIGRATION.slowUnload)} par semaine et par port).` : '';
  const effortLine = `Effort d’attraction (recruteurs, passages payés, guides) <input type="number" min="${pol === 'ouverte' ? IMMIGRATION.openMinEffort : 0}" max="100" step="${IMMIGRATION.effort.step}" value="${effortOf(ch)}" data-imm="${ch}" data-field="effort" class="small"> % <small>: jusqu’à +${fmt(IMMIGRATION.effort.boost * 100)} % de la part captée (au plus ${fmt(IMMIGRATION.maxShare * 100)} % des candidats) ; ${fmt(O.effortPerHead)} par arrivant à 100 %, payés à l’étranger par le Trésor${pol === 'ouverte' ? ` ; la politique Ouverte garde au moins ${fmt(IMMIGRATION.openMinEffort)} %` : ''}.</small>`;
  let controls = `<label><input type="checkbox" data-imm="${ch}" data-field="open" ${countryOpen(ch) ? 'checked' : ''} ${pol === 'ouverte' || closedByPolicy ? 'disabled' : ''}> Canal ouvert</label>${pol === 'ouverte' ? ' <small>(la politique Ouverte ne laisse rien fermé)</small>' : closedByPolicy ? ' <small>(fermé par la politique Qualifiée : pas d’arrivée à pied de manœuvres)</small>' : ''}<br>${effortLine}`;
  if (ch === 'visiwani') controls += `<br>Quota ${num('quotaPerYear', 0, 400, 10, C.quotaPerYear)} ouvriers N par an · ouvriers qualifiés Q ${num('qualPerYear', 0, IMMIGRATION.visiwani.qualPerYearMax, 1, C.qualPerYear || 0)} par an · durée ${num('years', 2, 3, 1, C.years)} ans · salaire ${num('wage', 100, 200, 5, Math.round(C.wage * 100))} % de l’étalon<br>${chk('renew', 'Renouveler les contrats de ceux qui ont un emploi')}<br><small class="${visiwaniQuota().capped ? 'warn' : ''}">Quota total (N et Q) plafonné à ${fmt(IMMIGRATION.visiwani.quotaMaxShare * 100)} % de la population : ${fmtP(visiwaniQuota().max)} par an aujourd’hui${visiwaniQuota().capped ? ` ; arrivées ramenées à ${fmtP(visiwaniQuota().n)} N et ${fmtP(visiwaniQuota().q)} Q` : ''}.</small>`;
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
// Page Réfugiés (22 décembre 2026) : où ils vivent, l'office, les camps, les vagues ; tout tient sur un écran
function refugeesPageHtml() {
  const R = refugeeState(), y = gameDate().getUTCFullYear(), plan = IMMIGRATION.refugees.byYear, ys = Object.keys(plan).map(Number), O = refugeeOffice(), C = refugeeCamps(), way = refugeeWay(), total = immigState().refugees.total;
  const act = (a, label, data = '') => `<button data-action="${a}"${data}>${label}</button>`, opt = FOUNDING_CHOICES.interior.refugies.options[refugeeLaw()], ahead = campsAhead();
  let html = '<div class="cols">';
  html += '<div><h3>Où ils vivent</h3><table>' + row('Arrivés depuis 1866', fmtP(total)) + row('Dans un camp', fmtP(campPeople())) + row('Sur des terres, encore aidés', fmtP(landPeople())) + row('À la frontière, sans abri', fmtP(R.wait)) + row('Parmi les autres habitants', fmtP(Math.max(0, total - campPeople() - landPeople() - R.wait))) + row('Bêtes amenées, encore à eux', fmtP(refugeeHerd()) + (R.loose >= 1 ? `, dont ${fmtP(R.loose)} qui errent` : '')) + (R.foodLast > 0 ? row('Vivres donnés le mois dernier', fmt(R.foodLast)) : '') + (trampled() >= 0.001 ? row('Récoltes piétinées', `${fmt(trampled() * 100)} %`) : '') + '</table></div>';
  html += '<div><h3>L’office des étrangers</h3>' + (O ? '<table>' + row('Enregistrés', fmtP(R.reg)) + row('Pas encore enregistrés', fmtP(R.unreg)) + row('Il enregistre par mois', `${fmtP(registerMonth())} au plus`) + row('Guichets', fmtP(refugeeWickets().length)) + row('Coût par mois', fmt(OFFICE_TYPES.strangers.opexMonth + refugeeWickets().length * OFFICE_TYPES.wicket.opexMonth)) + row('Aide de la Commission', `${fmt(refugeeAidMonth())} par mois`) + `</table><p>${act('refugee-close', 'Fermer l’office')}</p>`
    : `<p>Aucun office : ${R.unreg >= 1 ? `<b>${fmtP(R.unreg)} réfugiés ne sont pas enregistrés</b>. Ils travaillent au noir, un quart moins cher et sans impôt.` : 'personne n’enregistrera les réfugiés.'} La Commission aide seulement ceux qui sont enregistrés : ${fmt(REFUGEES.aid)} par personne et par mois pendant un an, et la moitié de leurs vivres.</p><p>${act('refugee-open', `Ouvrir l’office (${fmt(OFFICE_TYPES.strangers.opexMonth + wicketPlaces().length * OFFICE_TYPES.wicket.opexMonth)} par mois)`)}</p>`) + '</div>';
  html += `<div><h3>Où vont les arrivants</h3><table>${row('La loi', opt.name)}${refugeeLaw() === 'cas' ? row(`Votre choix pour ${y}`, way ? FOUNDING_CHOICES.interior.refugies.options[way].name : 'aucun') : ''}</table>${(plan[y] || 0) > 0 && refugeeLaw() === 'cas' ? `<p>${['camps', 'districts', 'terres'].filter(w => w !== way).map(w => act('refugee-way', FOUNDING_CHOICES.interior.refugies.options[w].name, ` data-way="${w}"`)).join(' ')}</p>` : ''}<p>${act('goto', 'La loi sur les étrangers', ' data-id="council" data-sec="Lois"')}</p></div></div>`;
  html += `<h3>Les camps</h3>${C.length ? `<table class="grid"><tr><th>Camp</th><th>Personnes</th><th>Places</th><th>Nourris</th><th>Ouvert depuis</th><th></th></tr>${C.map(o => `<tr><td>${cityName(cellAt(o.x, o.y))} (${cellName(cellAt(o.x, o.y))})</td><td>${fmtP(o.people || 0)}</td><td>${fmtP(REFUGEES.places)}</td><td class="${(o.fed ?? 1) < 0.8 ? 'warn' : ''}">${o.people ? fmtP((o.fed ?? 1) * 100) + ' %' : '—'}</td><td>${o.since === undefined ? 'ce mois-ci' : shortDate(o.since)}</td><td>${o.people ? act('camp-empty', 'Vers des terres', ` data-x="${o.x}" data-y="${o.y}" data-way="terres"`) + ' ' + act('camp-empty', 'Vers les districts', ` data-x="${o.x}" data-y="${o.y}" data-way="districts"`) : ''}</td></tr>`).join('')}</table>` : `<p>Aucun camp${ahead ? `, ${fmtP(ahead)} en chantier` : ''}. Un camp se bâtit près de la frontière : ${goBtn('Chantiers', 'construction', null, null, 'Projets', '')}</p>`}`;
  html += '<h3>Les arrivées</h3><table class="grid"><tr><th></th>' + ys.map(x => `<th>${x}</th>`).join('') + '</tr><tr><td>Attendus</td>' + ys.map(x => `<td>${x <= y ? fmtP(plan[x]) : '?'}</td>`).join('') + '</tr><tr><td>Arrivés</td>' + ys.map(x => `<td>${x <= y ? fmtP(R.years[x] || 0) : '—'}</td>`).join('') + '</tr></table>';
  return html;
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
  const kinds = [...(LENDERS[K.c] ? [['credit', 'Un prêt']] : []), ['agreement', 'Un accord commercial'], ...(G.length ? [['sell', 'Un prix pour un bien']] : [])]; if (!kinds.some(k => k[0] === K.kind)) K.kind = kinds[0][0];
  const sel = (k, L, v) => `<select data-canal="${k}">${L.map(([a, l]) => `<option value="${a}"${String(a) === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  html += '<div><h3>Le canal discret</h3>' + (C ? `<p>La maison ${affDe(MARKETS[C.country].name)} porte notre question : <b>${mandateText(C.mandate)}</b>. Réponse vers le ${shortDate(C.endDay)}.</p>`
    : H.length ? `<p>${sel('c', H.map(h => [h.c, MARKETS[h.c].name]), K.c)} ${sel('kind', kinds, K.kind)} ${K.kind === 'credit' ? sel('amount', HOUSES.canal.loans.map(a => [a, fmt(a)]), K.amount) : K.kind === 'sell' ? sel('good', G.map(g => [g, GOODS[g].name]), K.good) : ''}</p><p>${act('canal-ask', `Poser la question (${fmt(HOUSES.canal.cost)})`)}</p>`
    : `<p>Une maison peut porter une question à son pays, sans envoyé et sans bruit. ${O.length ? `Celle ${affDe(MARKETS[HOUSES.tutor].name)} ne le peut pas : ${MARKETS[HOUSES.tutor].name} préside la Commission.` : 'Il faut d’abord une maison ouverte.'}</p>`)
    + `<p class="sub">Réponse en un mois. Une fois sur sept, cela se sait, et notre relation avec ${MARKETS[HOUSES.tutor].name} baisse de ${HOUSES.canal.leakRelation}.</p></div>`;
  const free = HOUSES.countries.filter(c => !houseOf(c));
  html += full ? '</div>' : `<div><h3>${housesAllowed() && y >= HOUSES.from ? 'Inviter une maison' : 'Qui pourrait venir'}</h3><table class="grid"><tr><th>Pays</th><th>Relation</th><th>Elle vendrait</th><th>Elle achèterait</th><th></th></tr>${free.map(c => { const e = houseBlocked(c), I = houseBrings(c), T = houseTakes(c); return `<tr><td>${MARKETS[c].name}</td><td class="${relationOf(c) < HOUSES.relMin ? 'warn' : ''}">${fmtP(relationOf(c))}</td><td>${I.length ? houseGoodsText(I.slice(0, 3)) : '—'}</td><td>${T.length ? houseGoodsText(T.slice(0, 3)) : '—'}</td><td>${act('house-invite', 'Inviter', ` data-c="${c}" title="${e.replace(/"/g, '&quot;')}"`, !!e)}</td></tr>`; }).join('')}</table>${y < HOUSES.from ? `<p class="sub">Pas avant ${HOUSES.from}.</p>` : !housesAllowed() ? '<p class="sub">La loi n’admet encore que des missions de passage.</p>' : `<p class="sub">Il faut une relation de ${HOUSES.relMin}. Sous ${HOUSES.relClose}, une maison ferme.</p>`}</div></div>`;
  html += '<h3>Les maisons</h3>' + (houseList().length ? `<table class="grid"><tr><th>Maison</th><th>Depuis</th><th>Relation</th><th>Importé en un an</th><th>Exporté en un an</th><th>Loyer et droits versés</th><th>Bénéfices renvoyés</th><th>Sa caisse</th><th></th></tr>${houseList().map(h => { const a = houseAcct(h.c); return `<tr><td>${MARKETS[h.c].name}</td><td>${h.status === 'coming' ? `ouvre le ${shortDate(h.openDay)}` : h.status === 'leaving' ? 'elle ferme' : shortDate(h.openDay)}</td><td class="${relationOf(h.c) < HOUSES.relClose + 10 ? 'warn' : ''}">${fmtP(relationOf(h.c))}</td><td>${fmt(m12(h, 'in'))}</td><td>${fmt(m12(h, 'out'))}</td><td>${fmt(m12(h, 'state'))}</td><td>${fmt(m12(h, 'home'))}</td><td>${a ? fmt(a.cash) : '—'}</td><td>${h.status === 'leaving' ? '' : act('house-leave', h.status === 'coming' ? 'Annuler' : 'Renvoyer', ` data-c="${h.c}"`)}</td></tr>`; }).join('')}</table>` : '<p>Aucune maison étrangère au port.</p>');
  if (O.length) {
    const bar = (h, side, g) => act('house-bar', (side === 'in' ? h.noIn : h.noOut)[g] ? 'Rouvrir' : 'Fermer', ` data-c="${h.c}" data-side="${side}" data-good="${g}" class="small"`), S = O.flatMap(h => houseSells(h.c).filter(g => h.noIn[g] || (houseSite(h.c).paid[g] || 0) > 0.5 || houseBrings(h.c).includes(g)).map(g => ({ h, g })));
    const B = O.flatMap(h => houseBuys(h.c).filter(g => rasiMakes(g) && houseBid(h.c, g) > 0).map(g => ({ h, g, q: (((h.months[0] || {}).goods || {})[g] || 0), ask: houseLocalAsk(h, g), spec: (houseSite(h.c).specs || []).some(s => s.g === g) }))).filter(x => x.ask !== null || x.q > 0 || x.h.noOut[x.g]).sort((a, b) => b.q * GOODS[b.g].importPrice - a.q * GOODS[a.g].importPrice || (a.ask || 0) / houseBid(a.h.c, a.g) - (b.ask || 0) / houseBid(b.h.c, b.g)).slice(0, 9);
    html += `<div class="cols"><div><h3>Ce qu’elles vendent ici</h3><table class="grid"><tr><th>Bien</th><th>Maison</th><th>Son prix</th><th>Prix de la Société</th><th>En stock</th><th>Sa part du marché</th><th></th></tr>${S.map(({ h, g }) => { const z = houseSite(h.c), p = houseShare(g, h.c); return `<tr><td>${GOODS[g].name}</td><td>${MARKETS[h.c].name}</td><td>${h.noIn[g] ? 'fermé' : fmt(housePrice(h.c, g))}</td><td>${fmt(sndCeiling(g))}</td><td>${fmtP(z.paid[g] || 0)}</td><td class="${p > HOUSES.dominant ? 'warn' : ''}">${fmtP(p * 100)} %</td><td>${bar(h, 'in', g)}</td></tr>`; }).join('')}</table></div>`;
    html += `<div><h3>Ce qu’elles achètent pour leur pays</h3>${B.length ? `<table class="grid"><tr><th>Bien</th><th>Maison</th><th>Elle paie</th><th>Nos producteurs demandent</th><th>Parti le mois dernier</th><th></th></tr>${B.map(x => { const bid = houseBid(x.h.c, x.g); return `<tr><td>${GOODS[x.g].name}</td><td>${MARKETS[x.h.c].name}</td><td>${x.h.noOut[x.g] ? 'fermé' : fmt(bid)}</td><td class="${x.ask !== null && x.ask > bid ? 'warn' : ''}">${x.ask === null ? '—' : fmt(x.ask)}</td><td>${fmtP(x.q)}</td><td>${bar(x.h, 'out', x.g)}</td></tr>`; }).join('')}</table>` : '<p>Rien : nous ne produisons encore rien que leur pays achète.</p>'}<p class="sub">Un mois de vivres reste toujours au pays, et les contrats de l’État chargent d’abord.${O.some(h => h.quayShort) ? ' <span class="warn">Le quai est plein : une partie attend dans leur entrepôt.</span>' : ''}</p></div></div>`;
  }
  return html;
}
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.canal; if (!k) return; canalForm[k] = k === 'amount' ? Number(e.target.value) : e.target.value; render(); });
// Instruction publique (22 décembre 2026) : le résumé, puis deux pages : les écoles et leurs élèves ; les techniciens et les diplômés
function schoolSummary() {
  const S = schoolState(), pc = v => `${fmtP(v * 100)} %`, L = laborMarket();
  return kpis([['Enfants de 7 à 12 ans', fmtP(kidsPrimary())], ['À l’école', `${fmtP(pupilsIn(SCHOOL.primary))} (${pc(S.share || 0)})`, S.share < 0.3 ? 'neg' : ''], ['Lycéens', fmtP(pupilsIn(SCHOOL.lycee))], ['Futurs techniciens', fmtP(S.tech.length)], ['À l’étranger', fmtP(S.abroad.length)],
    ...['Q', 'T', 'D'].map(q => [`Postes ${q} vacants`, fmtP(L[q].vacant), L[q].vacant >= 1 ? 'neg' : ''])])
    + `<p>${goBtn('Écoles et élèves', 'school', 'Écoles', 'Écoles et élèves')} ${goBtn('Techniciens et diplômés', 'school', 'Écoles', 'Techniciens et diplômés')} ${goBtn('Loi sur l’école', 'council', null, null, 'Lois')}</p>`
    + note('Une école a une classe de 20 par âge, un professeur par classe et un directeur. L’établissement spécialisé a huit professeurs diplômés. Une classe n’ouvre que s’il y a des élèves.');
}
function schoolsPageHtml() {
  const S = schoolState(), P = SCHOOL.primary, H = SCHOOL.lycee, prim = schoolsOf('primarySchool'), lyc = schoolsOf('lycee'), law = k => FOUNDING_CHOICES.school[k].options[schoolLaw(k)].name, pc = v => `${fmtP(v * 100)} %`, ages = (L, f) => { let h = ''; for (let a = L.from; a <= L.to; a++) h += `<td>${f(a)}</td>`; return h; }, heads = L => { let h = ''; for (let a = L.from; a <= L.to; a++) h += `<th>${a} ans</th>`; return h; };
  let html = kpis([['Enfants de 7 à 12 ans', fmtP(kidsPrimary())], ['À portée d’une école', pc(kidsPrimary() ? Math.min(1, (S.near || 0) / kidsPrimary()) : 0)], ['À l’école', pc(S.share || 0), S.share < 0.3 ? 'neg' : ''], ['Lycéens', fmtP(pupilsIn(H))], ['Qualifiés formés au lycée', fmtP(S.made.Q)]]);
  html += `<div class="cols" style="grid-template-columns:1.6fr 1fr"><div><h3>De classe en classe</h3><table class="grid"><tr><th>Primaire</th>${heads(P)}</tr><tr><td>Enfants du pays</td>${ages(P, a => fmtP(kidsAged(a)))}</tr><tr><td>En classe</td>${ages(P, a => fmtP(pupilsAged(a)))}</tr></table>
    <table class="grid"><tr><th>Lycée</th>${heads(H)}<th>${H.to + 1} ans</th></tr><tr><td>Enfants du pays</td>${ages(H, a => fmtP(kidsAged(a)))}<td></td></tr><tr><td>Au lycée</td>${ages(H, a => fmtP(pupilsAged(a)))}<td>qualifiés (Q)</td></tr><tr><td>Sortis après le primaire</td>${ages(H, a => fmtP(pupilsAged(a, 'done')))}<td></td></tr></table></div>`;
  html += `<div><h3>La loi</h3><table>${row('Qui doit y aller', law('obligation'))}${row('Qui paie le primaire', law('payeur'))}${row('Ce qu’on y apprend', law('programme'))}${row('Familles qui acceptent', pc(schoolWill()))}${row('Bourse d’un lycéen', `${fmt(studyGrant('Q'))} par mois`)}${S.paid ? row('Payé par les districts', `${fmt(S.paid)} le mois dernier`) : ''}${schoolFeesWeek() ? row('Versé par les familles', `${fmt(schoolFeesWeek() * WEEKS_PER_MONTH)} par mois`) : ''}</table><p>${goBtn('Loi sur l’école', 'council', null, null, 'Lois')}</p></div></div>`;
  const line = (o, name, places) => `<tr><td>${name}</td><td>${cityName(cellAt(o.x, o.y))} (${cellName(cellAt(o.x, o.y))})</td><td>${fmtP(o.pupils || 0)} sur ${fmtP(places)}</td><td>${fmtP(o.classes || 0)}</td><td>${crewText(officeStaff(o))}</td><td>${fmt(officeOpex(o))}</td></tr>`, all = [...prim.map(o => line(o, 'École primaire', SCHOOL.size * 6)), ...lyc.map(o => line(o, 'Lycée', SCHOOL.size * 4))];
  html += `<div class="cols" style="grid-template-columns:1.6fr 1fr"><div><h3>Les écoles</h3>${all.length ? `<table class="grid"><tr><th>École</th><th>Où</th><th>Élèves</th><th>Classes ouvertes</th><th>Personnel</th><th>Par mois</th></tr>${all.slice(0, 9).join('')}</table>${all.length > 9 ? `<p class="sub">Et ${fmtP(all.length - 9)} autres.</p>` : ''}` : '<p>Aucune école.</p>'}<p>${goBtn('Bâtir une école : Chantiers', 'construction', null, null, 'Projets')}</p></div>`;
  html += `<div><h3>Les promotions</h3>${S.years.length ? `<table class="grid"><tr><th>Année</th><th>Fin du primaire</th><th>Q</th><th>T</th><th>D</th></tr>${S.years.slice(0, 6).map(y => `<tr><td>${y.year}</td><td>${fmtP(y.primary)}</td><td>${fmtP(y.Q)}</td><td>${fmtP(y.T)}</td><td>${fmtP(y.D)}</td></tr>`).join('')}</table>` : '<p>La première sort en janvier.</p>'}</div></div>`;
  return html;
}
// Les professeurs envoyés par un pays : l'accord en cours, ou de quoi en demander un (sim_ecole.js)
function coopHtml() {
  const C = SCHOOL.coop, L = coops(), N = coopNeed(), need = coopText(N), away = state.missions.find(m => m.mandate && m.mandate.kind === 'coop');
  let h = '<h3>Professeurs envoyés par un pays</h3>' + (L.length ? `<table class="grid"><tr><th>Pays</th><th>Envoyés</th><th>Paie</th><th>Par mois</th><th>Jusqu’au</th></tr>${L.map(k => `<tr><td>${MARKETS[k.c].name}</td><td>${coopText(k)}</td><td>${C.pay[k.pay].name}</td><td>${k.pay === 'none' ? '—' : fmt(Math.round(coopMonth(k)))}</td><td>${k.here ? shortDate(k.end) : `arrivent le ${shortDate(k.arrive)}`}</td></tr>`).join('')}</table>` : '');
  if (away) return h + `<p>Un envoyé en parle à ${MARKETS[away.country].name}, retour le ${shortDate(away.endDay)}.</p>`;
  if (!need) return h + `<p class="sub">${L.length ? 'Toutes les chaires sont pourvues.' : 'Aucune chaire n’est vide aujourd’hui.'}</p>`;
  return h + `<p>Il manque ${need}. Un accord dure ${fmt(C.years)} ans ; un envoyé le négocie.</p><table class="grid"><tr><th>Pays</th><th>Relation</th>${Object.values(C.pay).map(P => `<th>${P.name}</th>`).join('')}</tr>${SCHOOL.abroad.countries.map(c => `<tr><td>${MARKETS[c].name}</td><td>${fmtP(relationOf(c))}</td>${Object.keys(C.pay).map(p => { const e = coopBlocked(c, p) || (hqBuilt('foreign') ? freeDiplomats() > 0 ? '' : 'Aucun envoyé n’est libre.' : 'Il faut le bâtiment des Relations extérieures.'), n = coopSend(p); return `<td>${button('coop-ask', p === 'none' ? [n.D ? `${fmtP(n.D)} D` : '', n.T ? `${fmtP(n.T)} T` : ''].filter(Boolean).join(' et ') : `${fmt(Math.round(coopMonth({ ...n, pay: p })))} par mois`, `data-c="${c}" data-p="${p}" class="small" ${e ? `disabled title="${esc(e)}"` : ''}`)}</td>`; }).join('')}</tr>`).join('')}</table>`;
}
function graduatesPageHtml() {
  schoolPeople();
  const S = schoolState(), T = SCHOOL.tech, A = SCHOOL.abroad, L = laborMarket(), here = schoolsOf('techSchool'), act = (a, label, data = '', off = false) => `<button data-action="${a}"${data}${off ? ' disabled' : ''}>${label}</button>`;
  let html = kpis([['Techniciens (T)', fmtP(L.T.pool)], ['Postes T vacants', fmtP(L.T.vacant), L.T.vacant >= 1 ? 'neg' : ''], ['Diplômés (D)', fmtP(L.D.pool)], ['Postes D vacants', fmtP(L.D.vacant), L.D.vacant >= 1 ? 'neg' : ''], ['Formés par l’école', `${fmtP(S.made.T)} T, ${fmtP(S.made.D)} D`]]);
  html += '<div class="cols" style="grid-template-columns:1fr 1.2fr"><div><h3>L’établissement spécialisé</h3>' + (here.length ? `<table>${[0, 1, 2].map(y => row(`Élèves en ${['première', 'deuxième', 'troisième'][y]} année`, fmtP(S.tech.filter(b => Math.floor((state.day - b.start) / 365.25) === y).length))).join('')}${row('Directeur', here[0].hired ? 'en poste' : '<span class="warn">manque</span>')}${row('Professeurs diplômés (D)', `${techTeachers() < SCHOOL.tech.profs ? '<span class="warn">' : '<span>'}${fmtP(techTeachers())} sur ${fmtP(SCHOOL.tech.profs)}</span>`)}${row('Places cette année', fmtP(SCHOOL.size * techTeachers() / SCHOOL.tech.profs))}${row('Coût', `${fmt(officeOpex(here[0]) + techCount() * studyGrant('T'))} par mois, dont ${fmt(studyGrant('T'))} de bourse par élève`)}${row('Réussite', `${fmtP(SCHOOL.pass[schoolLaw('programme')] * 100)} %`)}<tr><th>Entrées par an</th><td><input type="number" min="0" max="${SCHOOL.size}" step="1" value="${S.wanted}" data-school-wanted="1" class="small"> <small>(${SCHOOL.size} au plus)</small></td></tr></table><p class="sub">Y entrent des ouvriers qualifiés (Q) sans poste ; s’il manque des techniciens, d’autres quittent le leur pendant ${fmt(T.years)} ans. L’école n’embauche que des diplômés sans poste.</p>`
    : `<p>Il n’existe pas encore. Un ouvrier qualifié (Q) y devient technicien (T) en ${fmt(T.years)} ans ; des adultes peuvent y entrer.</p><p>${goBtn('Le bâtir : Chantiers', 'construction', null, null, 'Projets')}</p>`);
  html += `<h3>Étudier à l’étranger</h3><p>Un technicien part ${fmt(A.years)} ans et revient diplômé (D), avec une bourse de ${fmt(studyGrant('D'))} par mois. ${fmtP(A.perYear)} départs par an au plus ; il en reste ${fmtP(Math.max(0, abroadLeft()))} cette année.</p><table class="grid"><tr><th>Pays</th><th>Relation</th><th>Au départ</th><th>Par an ensuite</th><th>En tout</th><th></th></tr>${A.countries.map(c => { const e = abroadBlocked(c); return `<tr><td>${MARKETS[c].name}</td><td class="${relationOf(c) < A.relMin ? 'warn' : ''}">${fmtP(relationOf(c))}</td><td>${fmt(abroadStart(c))}</td><td>${fmt(abroadYear(c))}</td><td>${fmt(Math.round(abroadTotal(c)))}</td><td>${act('abroad-send', 'Envoyer', ` data-c="${c}" title="${e.replace(/"/g, '&quot;')}"`, !!e)}</td></tr>`; }).join('')}</table><p class="sub">Au départ : l’aller et la première année d’études. En tout : le voyage, les études et la bourse. La relation gagne ${A.relGo} à chaque départ, ${A.relBack} à chaque retour.</p>${S.abroad.length ? `<ul class="list">${S.abroad.map(b => `<li>${esc(b.name)}, à ${MARKETS[b.c].name}, retour le ${shortDate(b.end)}</li>`).join('')}</ul>` : ''}${S.made.lost ? `<p class="warn">${fmtP(S.made.lost)} ${S.made.lost > 1 ? 'ne sont pas revenus' : 'n’est pas revenu'}.</p>` : ''}</div>`;
  const people = S.people.slice().sort((a, b) => a.q === b.q ? b.since - a.since : a.q === 'D' ? -1 : 1), show = people.slice(0, 9);
  html += `<div>${coopHtml()}<h3>Les diplômés et les techniciens</h3>${show.length ? `<table class="grid"><tr><th>Nom</th><th>Grade</th><th>D’où il vient</th><th>Depuis</th></tr>${show.map(p => `<tr><td>${esc(p.name)}</td><td>${p.q}</td><td>${p.away ? `étudie à ${MARKETS[p.away].name}` : p.from}</td><td>${shortDate(p.since)}</td></tr>`).join('')}</table>${people.length > 9 ? `<p class="sub">Et ${fmtP(people.length - 9)} autres.</p>` : ''}` : '<p>Aucun.</p>'}</div></div>`;
  return html;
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
  health: healthSummary,
  justice: justiceSummary,
  school: schoolSummary,
};
const BUREAU_REFORMS = { interior: immigrationReforms };
