'use strict';
// Rasi – interface : Finances (synthèse, plafonds, défaut du Trésor, ventes, audit, PIB, balance des paiements, projections).

function financeSummary() {
  const a = state.lastWeek || weeklyAccounts();
  const m = WEEKS_PER_MONTH;
  const monthExp = monthlyExpenses();
  const threshold = debtOpenMonths() * monthExp;
  const bonds = state.debt.bonds.reduce((t, b) => t + b.principal, 0);
  const loans = activeLoans().reduce((t, l) => t + l.principal + l.arrears, 0);
  const cf = cashFlow4w();
  let html = kpis([
    ['Trésorerie', fmt(state.treasury), state.treasury < 0 ? 'neg' : ''],
    ['Solde courant / mois', fmtSigned(currentBalance()), currentBalance() < 0 ? 'neg' : 'pos'],
    ['Besoin de financement / mois', fmtSigned(financingNeed()), financingNeed() < 0 ? 'neg' : 'pos'],
    ['Flux réel (4 sem.)', `${fmtSigned(cf.flow)}${cf.borrowed >= 1 ? ` dont emprunts ${fmtSigned(cf.borrowed)}` : ''}`, cf.flow < 0 ? 'neg' : 'pos'],
    ['Dette', fmt(bonds + loans)],
    ['Épargne à prêter', fmt(poolFree())],
    ['Autonomie', autonomyText(autonomyMonths()), autonomyMonths() < 6 ? 'neg' : ''],
    ['PIB (12 mois)', fmt(gdpYear())],
    ['Audit de la monnaie', state.audit && state.audit.rows.some(r => Math.abs(r.gap) > AUDIT.tolerance) ? 'écart' : 'juste', state.audit && state.audit.rows.some(r => Math.abs(r.gap) > AUDIT.tolerance) ? 'neg' : 'pos'],
  ]);
  html += priceIndexHtml() + wagesPricesHtml();
  html += `<h3>Taux et droits</h3><div class="form">Impôt sur les revenus <input type="number" min="0" max="${fmt(taxMax() * 100)}" step="1" value="${Math.round(state.taxRate * 100)}" data-rate="income" class="small"> % · Douane à l’importation <input type="number" min="0" max="${fmt(customsMax() * 100)}" step="1" value="${Math.round(customsRate() * 100)}" data-rate="customs" class="small"> % · Impôt sur les sociétés <input type="number" min="0" max="50" step="1" value="${Math.round(state.corporateTaxRate * 100)}" data-rate="corporate" class="small"> %</div>`;
  const line = (label, v, cls = '') => row(label, `<span class="${cls}">${fmtSigned(v * m)}</span>`);

  // Synthèse
  const pa = weeklyAccounts(); // même base que le solde courant de la barre du haut
  const rec = pa.own + pa.endowment, cur = pa.opex + pa.interest + pa.penalties + pa.loanPaid;
  const capex = (a.works || 0) + (a.imports || 0) + (a.other || 0) + (a.stateBuys || 0) + (a.capital || 0) + (a.advances || 0) + (a.districtGrants || 0);
  html += '<h3>Synthèse</h3><table>';
  html += row('Recettes courantes / mois', fmt(rec * m));
  html += row('Dépenses courantes / mois', fmtSigned(-cur * m));
  html += row('<b>Solde courant / mois</b>', `<b>${fmtSigned(currentBalance())}</b>`);
  html += row('Dépenses en capital / mois (4 sem.)', fmtSigned(-capexMonth()));
  html += row('<b>Besoin de financement / mois</b>', `<b>${fmtSigned(financingNeed())}</b>`);
  html += row('Flux de trésorerie réel (4 semaines)', fmtSigned(cf.flow));
  html += row('dont emprunts', fmtSigned(cf.borrowed));
  if (state.arrears > 0.5) html += row('<span class="warn">Arriérés de salaires et de fonctionnement</span>', `<span class="warn">${fmt(state.arrears)}</span>`);
  if (state.penaltiesDue > 0.5) html += row('<span class="warn">Pénalités commerciales dues</span>', `<span class="warn">${fmt(state.penaltiesDue)}</span>`);
  if (state.reserve && state.reserve.agency) { const lost = Object.values(state.reserve.goods).reduce((t, r) => t + (r.year && r.year.y === gameDate().getUTCFullYear() ? r.year.lostValue : 0), 0);
    html += row('Réserve stratégique (valeur d’achat)', `${fmt(reserveValue())}${lost >= 0.5 ? ` <small>(pertes de stockage de l’année : ${fmt(lost)})</small>` : ''} ${goBtn('Réserve', 'commerce', 'Stocks de l’État', 'Réserve stratégique')}`); }
  { const entCash = Object.values(state.enterprises).reduce((t, e) => t + e.cash, 0) + state.snd.cash + (state.snt ? state.snt.cash : 0);
    html += row('Trésor et entreprises publiques ensemble', `${fmt(state.treasury + entCash)} <small>(entreprises : ${fmt(entCash)})</small> ${goBtn('Veille économique', 'holdings')}`); }
  { const y = gdpYear(), debt = publicDebt(), spend = publicSpendingYear();
    html += row('Dette publique', `${fmt(debt)} · ${y > 0 ? fmt(debt / y * 100) : '—'} % du PIB`);
    html += row('Dépenses publiques (12 mois)', `${fmt(spend)} · ${y > 0 ? fmt(spend / y * 100) : '—'} % du PIB <small>(PIB sur 12 mois : ${fmt(y)})</small> ${goBtn('PIB', 'economy', 'Comptes de la nation', 'PIB')}`); }
  html += '</table>' + note('Solde courant : recettes moins fonctionnement, intérêts, pénalités commerciales et mensualités. Dette publique : obligations, crédit de trésorerie, prêts étrangers, arriérés et pénalités dues. Besoin de financement : le solde courant moins les dépenses en capital (chantiers, matériaux, importations, missions et dossiers, capital et avances aux entreprises, dotations aux districts). Le crédit de trésorerie ne finance que le déficit courant ; les dépenses en capital demandent de la trésorerie, des obligations ou un crédit bilatéral.');

  // Recettes par source
  html += '<h3>Recettes</h3><table>';
  html += line(`Impôt sur les revenus (${fmt(state.taxRate * 100)} %, cases administrées)`, a.tax);
  html += line(`Douane (${fmt(customsRate() * 100)} %)`, a.customs || 0);
  if (a.guarantee) html += line('Douane saisie par un prêteur (garantie)', -a.guarantee, 'warn');
  if (a.customsLost > 0.5) html += line('<i>Droits non perçus : brigades des Douanes incomplètes (contrebande), hors du total</i>', a.customsLost, 'warn');
  html += line('Droits de quai (commerçants)', a.quay || 0);
  html += line('Droits à l’exportation', a.exportDuty || 0);
  html += line('Dividendes des entreprises publiques', a.dividends || 0);
  html += line(`Impôt sur les sociétés (${fmt(state.corporateTaxRate * 100)} %)`, a.corporateTax || 0);
  if (a.stateSales) html += line('Loyers des maisons de commerce, écoles payées par les districts', a.stateSales);
  if (a.cartage) html += line('Charroi facturé aux entreprises', a.cartage);
  html += line('Dotation de la commission', a.endowment);
  html += row('<b>Total / mois</b>', `<b>${fmt(rec * m)}</b>`) + '</table>' + note('Montants par mois, d’après la semaine écoulée (dividendes et impôt sur les sociétés lissés sur le mois).');

  // Dépenses par poste
  html += '<h3>Dépenses</h3><table>';
  html += row('<i>Courantes</i>', '');
  for (const id in MINISTRY_OPEX) {
    if (!opexRunning(id)) continue;
    if (id === 'defense') { for (const [c, v] of Object.entries(defenseOpexParts())) if (v > 0.5) html += row(`Fonctionnement : Défense, ${DEFENSE.corps[c].name.toLowerCase()}`, fmtSigned(-v * funded('defense'))); continue; } // lot R13a : une ligne par corps
    html += row(id === 'economy' ? 'Formation des ouvriers qualifiés (Économie)' : `Fonctionnement : ${bureauName(id)}`, fmtSigned(-opexRunning(id)));
  }
  html += line('Intérêts de la dette', -(a.interest || 0));
  html += line('Pénalités commerciales', -(a.penalties || 0), a.penalties ? 'warn' : '');
  html += line('Mensualités des prêts bilatéraux', -(a.loanPaid || 0));
  html += row('<i>En capital</i>', '');
  html += line('Personnel de chantier des Travaux publics (ouvriers, techniciens)', -(a.works || 0));
  html += line('Achats de matériaux et de vivres', -(a.stateBuys || 0));
  html += line('Importations de l’État (charrettes)', -(a.imports || 0));
  html += line('Prospections, dossiers (payés dans le pays)', -(a.other || 0));
  html += line('Missions, passages et études (payés à l’étranger)', -(a.foreign || 0));
  html += line('Capital et avances aux entreprises', -((a.capital || 0) + (a.advances || 0)));
  if ((state.history.slice(-4).some(r => r.dgrants)) || (state.districts || []).some(d => d.budget && d.budget.voted && d.budget.granted + (d.budget.opGranted || 0) > 0)) html += line('Dotations aux districts (investissement et fonctionnement, moyenne des 4 dernières semaines)', -(state.history.slice(-4).reduce((t, r) => t + (r.dgrants || 0), 0) / 4));
  if (a.repay) html += line('Remboursement d’obligations', -a.repay);
  html += '</table>' + note('Le personnel de chantier des Travaux publics (corps des ouvriers, techniciens de chantier) est une dépense en capital, même entre deux chantiers : il ne compte jamais au fonctionnement. À l’œuvre sur un chantier, ses salaires sont imputés au projet. Il reste payé sur le budget des Travaux publics (curseur du fonctionnement).');

  html += poolHtml();
  // Dette : encours, échéances, taux
  html += '<h3>Dette</h3>';
  html += state.debt.open
    ? note(`Levées possibles : 5 ans à ${fmt(levyRate(5) * 100)} %, 10 ans à ${fmt(levyRate(10) * 100)} %. Bons à un an pour la dépense courante : ${fmt(DEBT.creditRate * 100)} %, encore ${fmt(shortRoom())} possibles.`)
    : `<p>Les levées ouvrent quand l’épargne commune atteint ${fmt(debtOpenMonths())} mois de dépenses courantes de l’État. En attendant, des bons à un an (${fmt(DEBT.creditRate * 100)} %) pour le seul déficit courant.</p>${bar(Math.min(1, state.debt.reserve / (threshold || 1)), `${fmt(state.debt.reserve)} / ${fmt(threshold)}`)}`;
  if (state.debt.bonds.length || (state.loans || []).length) {
    html += '<table class="grid"><tr><th>Dette</th><th>Encours</th><th>Taux</th><th>Mensualité</th><th>Échéance</th><th>État</th></tr>';
    for (const b of state.debt.bonds) html += `<tr><td>${b.kind === 'crédit de trésorerie' ? 'Bons à un an' : foreignShare(b) > 0.5 ? 'Levée internationale' : 'Obligations'} du ${shortDate(b.issueDay)}</td><td>${fmt(b.principal)}</td><td>${fmt(b.rate * 100)} %</td><td>—</td><td>${shortDate(b.maturityDay)}</td><td>${b.maturityDay - state.day < 120 ? '<span class="warn">bientôt due</span>' : ''}</td></tr>`;
    for (const l of (state.loans || []).filter(x => x.monthsLeft > 0 || x.defaulted)) {
      const st = l.defaulted ? '<span class="warn">défaut</span>' : l.monthsLeft <= 0 ? 'remboursé' : l.late ? `<span class="warn">${fmt(l.late)} mois de retard (arriérés ${fmt(l.arrears)})${l.stage === 9 ? ', garantie activée' : ''}</span>` : 'à jour';
      html += `<tr><td>Prêt de ${MARKETS[l.lender].name}<br><small>${guaranteeText(l.guarantee)}</small></td><td>${fmt(l.principal)}</td><td>${fmt(l.rate * 100)} %</td><td>${fmt(l.monthly)}</td><td>${shortDate(l.day + Math.round(l.monthsLeft * 30.44) + (state.day - l.day))}</td><td>${st}</td></tr>`;
    }
    html += '</table>';
  } else html += note('Aucune dette.');
  html += note('Un prêt bilatéral s’obtient par une mission « crédit » des Relations extérieures, ou quand un pays vient le proposer. Retards : notification à 1 mois, pénalité à 3, garantie activée à 9, défaut à 18 ; la relation se dégrade à chaque étape.');

  html += bopHtml();
  html += projectionHtml();
  html += auditHtml();
  // Pénalités commerciales, par contrat
  const pen = state.contracts.filter(c => c.penalties);
  html += '<h3>Pénalités commerciales</h3>';
  html += pen.length ? '<table class="grid"><tr><th>Contrat</th><th>Dernier mois</th><th>Depuis la signature</th></tr>'
    + pen.map(c => `<tr><td>${MARKETS[c.partner].name} · ${GOODS[c.good].name.toLowerCase()}</td><td>${fmt(c.lastPenalty || 0)}</td><td>${fmt(c.penalties)}</td></tr>`).join('') + '</table>'
    : note('Aucune pénalité : tous les contrats sont livrés.');

  // Flux de trésorerie des quatre dernières semaines
  const hist = state.history.slice(-4);
  html += '<h3>Flux de trésorerie (4 semaines)</h3>';
  if (hist.length) {
    html += '<table class="grid"><tr><th>Semaine du</th><th>Solde de la semaine</th><th>dont capital</th><th>Emprunts</th><th>Trésorerie en fin</th></tr>';
    for (const r of hist) html += `<tr><td>${shortDate(r.day - 7)}</td><td>${fmtSigned(r.net)}</td><td>${fmtSigned(-(r.capex || 0))}</td><td>${fmtSigned(r.borrowed || 0)}</td><td>${fmt(r.treasury)}</td></tr>`;
    html += '</table>';
  } else html += note('Pas encore de semaine écoulée.');
  // Lot R11 : le défaut du Trésor n'est plus une page ; il s'affiche au Résumé quand il arrive (SEC_FN.treasuryDefault)
  return html;
}

const foreignShare = b => (b.h || []).filter(x => x.w.startsWith('ext:')).reduce((t, x) => t + x.s, 0);
// L'épargne commune : ce qu'elle a, à qui elle l'a prêté, ce qu'elle doit ; et les levées
function poolHtml() {
  const L = poolLoans(), floor = poolFloor(), have = state.debt.reserve, P = poolState();
  let html = '<h3>Épargne commune</h3><div class="cols"><table>' + row('En caisse', fmt(have)) + row(`dont réserve de sécurité (${fmt(poolMonths())} mois de revenu${poolRamp() < 1 ? ', en cours de remplissage' : ''})`, `${fmt(Math.min(have, floor))}${have < floor ? ` <span class="warn">sur ${fmt(floor)}</span>` : ''}`) + row('<b>Encore à prêter</b>', `<b>${fmt(poolFree())}</b>`)
    + row('Prêté à l’État', `${fmt(poolBonds())} <small>(une levée peut encore en prendre ${fmt(poolStateRoom())})</small>`) + row('Prêté aux sociétés', fmt(L.firms)) + row('Prêté aux districts', fmt(L.districts)) + (L.traders >= 1 ? row('Prêté aux commerçants', fmt(L.traders)) : '') + row('Dû aux habitants', fmt(poolOwed())) + (P.yield >= 1 ? row('Intérêts versés aux épargnants', fmt(P.yield)) : '') + '</table>';
  const V = (state.levies || []).slice(-6).reverse();
  html += V.length ? `<table class="grid"><tr><th>Levée</th><th>Demandé</th><th>Souscrit</th><th>Taux</th><th>État</th></tr>${V.map(l => `<tr><td>${l.kind === 'intl' ? 'internationale, ' : ''}${fmt(l.years)} ans, ${shortDate(l.day)}</td><td>${fmt(l.amount)}</td><td>${l.status === 'open' ? '—' : fmt(l.got)}</td><td>${fmt(l.rate * 100)} %</td><td>${l.status === 'open' ? 'ouverte jusqu’au ' + shortDate(l.closes) : l.got >= l.amount * 0.99 ? 'remplie' : 'incomplète'}</td></tr>`).join('')}</table></div>` : '</div>' + note('Aucune levée pour l’instant.');
  return html;
}
// Plafond annuel de dépense des Travaux publics (Travaux publics › Secrétariat général) : réglage, plafond, dépensé, reste, exercices passés
function worksCapHtml() {
  const V = voteNow();
  if (V) { // un budget est voté : son montant remplace les trois modes
    const s = worksCapState().spent, l = V.works - s, H = heldProjects('cap');
    return '<h3>Travaux publics</h3><table>' + row(`Voté pour ${V.year}`, `<b>${fmt(Math.round(V.works))}</b>${V.renewed ? ' <small>ancien budget reconduit, sans chantier nouveau</small>' : ''}`)
      + row('Dépensé depuis le 1er janvier', `${fmt(Math.round(s))} ${bar(V.works > 0 ? Math.min(1, s / V.works) : 1, `${fmt(V.works > 0 ? s / V.works * 100 : 100)} %`)}`)
      + row('Reste', l > 0 ? fmt(Math.round(l)) : '<span class="warn">tout est dépensé : une rallonge se demande au parapheur</span>') + row('Réserve pour imprévus', fmt(Math.round(Math.max(0, V.reserve))))
      + row('Chantiers arrêtés', H.length ? H.map(p => `<a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a>`).join(', ') : 'aucun') + '</table>' + note('Le montant des chantiers publics se décide en octobre, à la session budgétaire.');
  }
  const c = worksCapCfg(), W = worksCapState(), cap = W.cap || worksCapAmount(), left = cap - W.spent;
  const weeks = state.history.filter(r => r.gdp !== undefined).length, B = W.base, early = c.mode !== 'absolute' && !B && weeks < WORKS_CAP.minStatWeeks;
  const of = (k, label) => B ? `${fmt(c[k] * 100)} % ${label} de ${B.year}, ${fmt(k === 'publicShare' ? B.publicSpending : B.gdp)}`
    : `${fmt(c[k] * 100)} % ${label} des 12 derniers mois, ${fmt(k === 'publicShare' ? publicSpendingYear() : gdpYear())} (première année, annualisés : le plafond suit les statistiques)`;
  const base = c.mode === 'publicShare' ? of('publicShare', 'des dépenses publiques') : c.mode === 'gdpShare' ? of('gdpShare', 'du PIB') : 'valeur fixée par le gouvernement';
  const modeSel = `<select data-works-cap="mode">${Object.entries(WORKS_CAP_MODES).map(([k, l]) => `<option value="${k}"${c.mode === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const val = c.mode === 'absolute' ? `<input type="number" min="0" step="1000" value="${Math.round(c.absolute)}" data-works-cap="absolute" class="small" style="width:7em"> par an`
    : `<input type="number" min="0" max="100" step="1" value="${Math.round(c[c.mode] * 100)}" data-works-cap="${c.mode}" class="small"> %`;
  let html = '<h3>Travaux publics</h3><table>' + row('Mode', modeSel) + row('Valeur', val);
  html += row(`Plafond de l’exercice ${W.year}`, `<b>${fmt(cap)}</b> <small>(${early ? `valeur absolue tant que le pays n’a pas ${fmt(WORKS_CAP.minStatWeeks)} semaines de statistiques` : base})</small>`);
  html += row('Dépensé depuis le 1er janvier', `${fmt(W.spent)} ${bar(cap > 0 ? Math.min(1, W.spent / cap) : 1, `${fmt(cap > 0 ? W.spent / cap * 100 : 100)} %`)}`);
  html += row('Reste', left > 0 ? fmt(left) : `<span class="warn">plafond atteint : reprise au 1er janvier ${W.year + 1}</span>`);
  const held = heldProjects('cap');
  html += row('Chantiers suspendus au plafond', held.length ? held.map(p => `<a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a>`).join(', ') : 'aucun');
  html += '</table>';
  const H = state.worksCapHist || [];
  if (H.length) html += '<table class="grid"><tr><th>Exercice</th><th>Mode</th><th>Plafond</th><th>Dépensé</th><th>Part du plafond</th><th>Plafond atteint</th></tr>'
    + H.slice().reverse().map(r => `<tr><td>${r.year}</td><td>${WORKS_CAP_MODES[r.mode] || ''}</td><td>${fmt(r.cap)}</td><td>${fmt(r.spent)}</td><td>${r.cap > 0 ? fmt(r.spent / r.cap * 100) + ' %' : ''}</td><td>${r.suspensions ? 'oui' : 'non'}</td></tr>`).join('') + '</table>';
  return html + note('Plafond annuel de dépense des Travaux publics : ce que coûtent les chantiers publics sur l’année civile (salaires, matériaux, vivres des camps) ; les chantiers des entreprises publiques et des sociétés privées n’en font pas partie. Trois modes : une valeur absolue, une part des dépenses publiques, ou un pourcentage du PIB ; les deux derniers sont fixés pour l’année sur l’année close (la première année, faute d’année close, ils suivent les 12 derniers mois, annualisés). Plafond atteint : rien ne démarre de la file, les chantiers en cours passent en « Suspendu : fonds » ; au 1er janvier, le compteur repart de zéro et ils reprennent, le plus ancien d’abord, dans la limite du nouveau plafond. Un changement de réglage s’applique la semaine suivante.');
}
// Robinet annuel des entreprises publiques (Finances › Budget) : même modèle que le plafond des Travaux publics
function entCapHtml() {
  const c = entCapCfg(), E = entCapState(), cap = E.cap || entCapAmount(), left = cap - E.spent, B = E.base;
  const weeks = state.history.filter(r => r.gdp !== undefined).length, early = c.mode !== 'absolute' && !B && weeks < WORKS_CAP.minStatWeeks;
  const of = (k, label) => B ? `${fmt(c[k] * 100)} % ${label} de ${B.year}, ${fmt(k === 'publicShare' ? B.publicSpending : B.gdp)}`
    : `${fmt(c[k] * 100)} % ${label} des 12 derniers mois, ${fmt(k === 'publicShare' ? publicSpendingYear() : gdpYear())} (première année, annualisés : le plafond suit les statistiques)`;
  const base = c.mode === 'publicShare' ? of('publicShare', 'des dépenses publiques') : c.mode === 'gdpShare' ? of('gdpShare', 'du PIB') : 'valeur fixée par le gouvernement';
  const modeSel = `<select data-ent-cap="mode">${Object.entries(WORKS_CAP_MODES).map(([k, l]) => `<option value="${k}"${c.mode === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const val = c.mode === 'absolute' ? `<input type="number" min="0" step="1000" value="${Math.round(c.absolute)}" data-ent-cap="absolute" class="small" style="width:7em"> par an`
    : `<input type="number" min="0" max="100" step="1" value="${Math.round(c[c.mode] * 100)}" data-ent-cap="${c.mode}" class="small"> %`;
  let html = '<h3>Robinet de l’exploitation (subventions, avances de paie)</h3><table>' + row('Mode', modeSel) + row('Valeur', val);
  html += row(`Plafond de l’exercice ${E.year}`, `<b>${fmt(cap)}</b> <small>(${early ? `valeur absolue tant que le pays n’a pas ${fmt(WORKS_CAP.minStatWeeks)} semaines de statistiques` : base})</small>`);
  html += row('Versé depuis le 1er janvier', `${fmt(E.spent)} ${bar(cap > 0 ? Math.min(1, E.spent / cap) : 1, `${fmt(cap > 0 ? E.spent / cap * 100 : 100)} %`)}`);
  html += row('Reste', left > 0 ? fmt(left) : `<span class="warn">robinet fermé : plus de subvention jusqu’au 1er janvier ${E.year + 1}</span>`);
  html += '</table>';
  const by = Object.entries(E.by || {}).filter(([, b]) => (b.advance || 0) + (b.topup || 0) + (b.subsidy || 0) >= 0.5);
  html += by.length ? '<table class="grid"><tr><th>Entreprise</th><th>Subventions</th><th>Avances (anciennes)</th><th>Compléments de chantiers</th><th>Total</th><th>Avance à rembourser</th><th>Perte depuis (sem.)</th></tr>'
    + by.sort((a, b) => (b[1].advance + (b[1].topup || 0) + (b[1].subsidy || 0)) - (a[1].advance + (a[1].topup || 0) + (a[1].subsidy || 0))).map(([t, b]) => {
      const ent = state.enterprises[t] || {}, drink = ent.lossWeeks || 0;
      return `<tr><td>${ENTERPRISES[t] ? ENTERPRISES[t].name : t}</td><td>${fmt(b.subsidy || 0)}</td><td>${fmt(b.advance || 0)}</td><td>${fmt(b.topup || 0)}</td><td>${fmt((b.advance || 0) + (b.topup || 0) + (b.subsidy || 0))}</td><td>${fmt(ent.advance || 0)}</td><td>${drink >= 1 ? `<span class="warn">${fmt(drink)}</span>` : '—'}</td></tr>`;
    }).join('') + '</table>' : note('Aucun versement cette année : les entreprises publiques vivent de leurs ventes.');
  const H = state.entCapHist || [];
  if (H.length) html += '<table class="grid"><tr><th>Exercice</th><th>Mode</th><th>Plafond</th><th>Versé</th><th>Part du plafond</th><th>Robinet fermé</th></tr>'
    + H.slice().reverse().map(r => `<tr><td>${r.year}</td><td>${WORKS_CAP_MODES[r.mode] || ''}</td><td>${fmt(r.cap)}</td><td>${fmt(r.spent)}</td><td>${r.cap > 0 ? fmt(r.spent / r.cap * 100) + ' %' : ''}</td><td>${r.cuts ? 'oui' : 'non'}</td></tr>`).join('') + '</table>';
  return html + note(`Le robinet compte ce que le Trésor verse sur l’année civile aux entreprises publiques de production : les subventions des dossiers « perte depuis 6 mois » (jamais au-delà de ce que le robinet laisse), les compléments des chantiers programmés et, dans les parties antérieures, des avances. Pas la ${DISTRIBUTION.name} ni la ${NATIONAL_TRANSPORT.name}, ni le fonds de roulement d’un site neuf. Trois modes, comme le plafond des Travaux publics : une valeur absolue, une part des dépenses publiques, ou un pourcentage du PIB (fixés pour l’année sur l’année close). Il n’y a plus d’avance automatique : à court de caisse, une entreprise met ses ouvriers au chômage technique ; en perte complète depuis 6 mois, elle ouvre un dossier (subventionner, réduire, reporter) ; fermer se fait depuis sa fiche. Au 1er janvier, le compteur repart de zéro.`);
}
// Le second robinet (8 décembre 2026) : les apports du Trésor aux agrandissements des entreprises publiques, et qui est branché à quoi
function entCapexHtml() {
  const C = entCapexState(), cap = entCapexCfgAmount(), left = cap - C.spent;
  let html = '<h3>Robinet des agrandissements (apports en capital)</h3><table>'
    + row('Plafond par an', `<input type="number" min="0" step="1000" value="${Math.round(cap)}" data-ent-capex="1" class="small" style="width:7em">`)
    + row('Versé depuis le 1er janvier', `${fmt(C.spent)} ${bar(cap > 0 ? Math.min(1, C.spent / cap) : 1, `${fmt(cap > 0 ? C.spent / cap * 100 : 100)} %`)}`)
    + row('Reste', left > 0 ? fmt(left) : '<span class="warn">fermé jusqu’au 1er janvier</span>') + '</table>';
  html += '<table class="grid"><tr><th>Entreprise</th><th>Apports cette année</th><th>Branchements</th></tr>'
    + Object.keys(state.enterprises).filter(t => publicSites(t).some(f => !f.ruin)).map(t => `<tr><td>${ENTERPRISES[t].name}</td><td>${fmt((C.by || {})[t] || 0)}</td><td>${entLinkButtons(t)}</td></tr>`).join('') + '</table>';
  return html + note('Une entreprise débranchée des agrandissements ne s’agrandit que sur sa caisse, au-delà de sa réserve ; débranchée de l’exploitation, elle ne reçoit ni subvention de perte ni avance de paie. Le bouton « Recapitaliser » de sa fiche reste toujours possible.');
}
// Lot R8 : recherche et réserve stratégique, aux mêmes trois modes ; ce que dit le plafond de chacune est dans sa note
function capCardHtml(key) {
  const c = annualCapCfg(key), S = annualCapState(key), cap = S.cap || annualCapAmount(key), left = cap - S.spent, B = S.base;
  const weeks = state.history.filter(r => r.gdp !== undefined).length, early = c.mode !== 'absolute' && !B && weeks < WORKS_CAP.minStatWeeks;
  const of = (k, label) => B ? `${fmt(c[k] * 100)} % ${label} de ${B.year}, ${fmt(k === 'publicShare' ? B.publicSpending : B.gdp)}`
    : `${fmt(c[k] * 100)} % ${label} des 12 derniers mois, ${fmt(k === 'publicShare' ? publicSpendingYear() : gdpYear())} (première année, annualisés : le plafond suit les statistiques)`;
  const base = c.mode === 'publicShare' ? of('publicShare', 'des dépenses publiques') : c.mode === 'gdpShare' ? of('gdpShare', 'du PIB') : 'valeur fixée par le gouvernement';
  const modeSel = `<select data-cap-key="${key}" data-cap="mode">${Object.entries(WORKS_CAP_MODES).map(([k, l]) => `<option value="${k}"${c.mode === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const val = c.mode === 'absolute' ? `<input type="number" min="0" step="1000" value="${Math.round(c.absolute)}" data-cap-key="${key}" data-cap="absolute" class="small" style="width:7em"> par an`
    : `<input type="number" min="0" max="100" step="1" value="${Math.round(c[c.mode] * 100)}" data-cap-key="${key}" data-cap="${c.mode}" class="small"> %`;
  let html = `<h3>${key === 'research' ? 'Recherche' : 'Réserve stratégique nationale'}</h3><table>` + row('Mode', modeSel) + row('Valeur', val);
  html += row(`Plafond de l’exercice ${S.year}`, `<b>${fmt(cap)}</b> <small>(${early ? `valeur absolue tant que le pays n’a pas ${fmt(WORKS_CAP.minStatWeeks)} semaines de statistiques` : base})</small>`);
  html += row('Dépensé depuis le 1er janvier', `${fmt(S.spent)} ${bar(cap > 0 ? Math.min(1, S.spent / cap) : 1, `${fmt(cap > 0 ? S.spent / cap * 100 : 100)} %`)}`);
  html += row('Reste', left > 0 ? fmt(left) : `<span class="warn">plafond atteint : reprise au 1er janvier ${S.year + 1}</span>`);
  if (key === 'research') { const n = R_().programs.filter(p => p.paused && p.paused.startsWith('plafond')).length; html += row('Programmes suspendus au plafond', n ? `<span class="warn">${fmt(n)}</span> ${goBtn('Recherche', 'research', 'Arbres')}` : 'aucun'); }
  html += '</table>';
  const H = (state.capHist || {})[key] || [];
  if (H.length) html += '<table class="grid"><tr><th>Exercice</th><th>Mode</th><th>Plafond</th><th>Dépensé</th><th>Part du plafond</th></tr>'
    + H.slice().reverse().map(r => `<tr><td>${r.year}</td><td>${WORKS_CAP_MODES[r.mode] || ''}</td><td>${fmt(r.cap)}</td><td>${fmt(r.spent)}</td><td>${r.cap > 0 ? fmt(r.spent / r.cap * 100) + ' %' : ''}</td></tr>`).join('') + '</table>';
  return html + note(key === 'research'
    ? 'Le plafond compte ce que les programmes de recherche coûtent sur l’année civile (salaires des équipes et biens des essais). Plafond atteint : aucun nouveau programme, les programmes en cours sont suspendus et leurs équipes rendues ; ils reprennent au 1er janvier. L’apprentissage issu de la production ne coûte rien et continue.'
    : 'Le plafond compte ce que la réserve stratégique achète sur l’année civile (une dépense en capital). Plafond atteint : elle n’achète plus avant le 1er janvier ; ses déblocages en cas de rupture ou de famine ne sont jamais limités. Elle se règle au Commerce › Stocks de l’État › Réserve stratégique.');
}
// Finances › Budget › Plafonds annuels : les quatre plafonds, chacun aux trois modes
function annualCapsHtml() {
  const W = worksCapState(), E = entCapState(), Rr = annualCapState('research'), Rs = annualCapState('reserve');
  const line = (name, S, cap) => `<tr><td>${name}</td><td>${fmt(S.spent)} / ${fmt(cap)}</td><td>${bar(cap > 0 ? Math.min(1, S.spent / cap) : 1, `${fmt(cap > 0 ? S.spent / cap * 100 : 100)} %`)}</td></tr>`;
  return '<h3>Plafonds annuels</h3><table class="grid"><tr><th>Plafond</th><th>Dépensé / plafond</th><th></th></tr>'
    + line('Travaux publics', W, W.cap || worksCapAmount()) + line('Entreprises publiques : exploitation', E, E.cap || entCapAmount()) + line('Entreprises publiques : agrandissements', entCapexState(), entCapexCfgAmount())
    + line('Recherche', Rr, Rr.cap || annualCapAmount('research')) + line('Réserve stratégique nationale', Rs, Rs.cap || annualCapAmount('reserve')) + '</table>'
    + worksCapHtml() + '<hr>' + entCapHtml() + '<hr>' + entCapexHtml() + '<hr>' + capCardHtml('research') + '<hr>' + capCardHtml('reserve');
}
// Défaut du Trésor (Finances › Trésor) : ce qui n'est pas payé, les chantiers suspendus faute de fonds, leur reprise, où libérer des ressources
function treasuryDefaultHtml() {
  const causes = treasuryDefaultCauses(), E = state.defaultEpisode;
  let html = '<h3>Défaut du Trésor</h3>';
  html += causes.length
    ? `<p><span class="stamp">Défaut</span> ${E ? `depuis le ${shortDate(E.day)}` : 'cette semaine'} : ${causes.join(' ; ')}.</p>`
    : '<p>Le Trésor paie tout : pas d’arriéré, pas de chantier suspendu faute de trésorerie.</p>';
  const held = heldProjects().sort((a, b) => (a.startDay ?? a.id) - (b.startDay ?? b.id) || a.id - b.id);
  if (held.length) {
    html += '<table class="grid"><tr><th>Chantier (le plus ancien d’abord)</th><th>Porteur</th><th>État</th><th>Suspendu le</th><th>Avancement</th><th>Un mois de dépenses à la reprise</th></tr>'
      + held.map(p => `<tr><td><a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a></td><td>${bureauName(p.ministry)}</td><td>${blockStamp(p.blockers.length ? p.blockers : ['suspendu : fonds'])} ${p.hold.cause}</td><td>${shortDate(p.hold.day)}</td><td>${fmt(p.progress * 100)} %</td><td>${fmt(projectMonthNeed(p))}</td></tr>`).join('') + '</table>';
    const t = held.filter(p => p.hold.kind === 'treasury');
    if (t.length) html += `<p>Fonds disponibles pour la reprise : <b>${fmt(Math.max(0, resumeFunds()))}</b> <small>(trésorerie ${fmt(state.treasury)}, moins arriérés et pénalités dues, moins une réserve de ${fmt(BUDGET.resumeMonths)} mois de dépenses récurrentes)</small>. Le plus ancien, ${t[0].name}, reprend quand ils couvrent ${fmt(projectMonthNeed(t[0]))}.</p>`;
  }
  if (causes.length || held.length) html += `<p>Libérer des ressources : ${button('goto', 'Budgets des ministères', 'data-id="finance" data-sec="Budget"')} ${button('goto', 'File des chantiers', 'data-id="construction" data-page="Projets"')} ${button('goto', 'Dette', 'data-id="finance" data-sec="Dette"')}</p>`;
  html += note('Défaut du Trésor : il ne peut plus payer une dépense (dépenses en capital sans financement, salaires et fonctionnement, pénalités commerciales, mensualités d’un prêt). À l’entrée en défaut, la partie se met en pause et le Résumé des Finances s’ouvre, une seule fois par épisode : la pause revient seulement après un retour à la solvabilité. Les chantiers publics sont suspendus un ministère par semaine, dans cet ordre : ' + STOP_ORDER.map(bureauName).join(', ') + ' ; un chantier suspendu garde son avancement, ne paie ni ouvriers ni vivres, et rien de nouveau ne démarre. Ils reprennent seuls, le plus ancien d’abord, quand les fonds couvrent un mois de leurs dépenses au-delà d’une réserve d’un mois de dépenses récurrentes.');
  return html;
}
// Entrée en défaut du Trésor (appelée par la simulation, une fois par épisode) : pause, et la page du défaut aux Finances
function treasuryDefaultAlarm(causes) {
  setSpeed(0);
  ui.project = null; ui.enterprise = null; ui.cellView = null; ui.fullscreen = false;
  ui.bureau = 'finance'; ui.tab = 0;
  ui.portfolio = ui.portfolio || {}; ui.portfolio.finance = 'finance';
  ui.secs.finance = 'Secrétariat général';
  ui.subs = ui.subs || {}; ui.subs['finance|Secrétariat général'] = 'Résumé';
  toast(`Défaut du Trésor : partie en pause. ${causes[0][0].toUpperCase() + causes[0].slice(1)}.`);
}
// Ventes d'un bien en une ligne (fiche de site, case) : le mois écoulé, l'invendu
function salesBrief(g) {
  const x = salesOf(g), M = Object.keys(x.lastMonth).length ? x.lastMonth : x.month;
  const dom = M.domesticQ || 0, exp = M.exportQ || 0, unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
  return `vendu ${qtyLabel(g, dom + exp)} ${Object.keys(x.lastMonth).length ? 'le mois dernier' : 'ce mois-ci'}${exp > 0.5 ? ` (dont ${qtyLabel(g, exp)} exportés)` : ''}, recette ${fmt((M.domesticV || 0) + (M.exportV || 0))} ; ${qtyLabel(g, unsold)} invendus${x.piling ? ' — le stock s’accumule' : ''}`;
}
const producedGoods = () => [...new Set(Object.keys(FACILITIES).flatMap(goodsOfType))].filter(g => sellersOf(g).length || state.sales && state.sales[g]);
// Ventes par produit (Commerce) : production, ventes intérieures, exportations par pays, stock, prix obtenu, recettes
function salesTableHtml() {
  const goods = producedGoods();
  if (!goods.length) return '<h3>Ventes par produit</h3>' + note('Aucune production locale pour l’instant.');
  let html = '<h3>Ventes par produit</h3><table class="grid"><tr><th>Produit</th><th>Production (mois)</th><th>Ventes intérieures (mois)</th><th>Exportations (mois)</th><th>Stock invendu</th><th>Prix obtenu</th><th>Recette (semaine)</th><th>Recette (mois)</th></tr>';
  for (const g of goods) {
    const x = salesOf(g), done = Object.keys(x.lastMonth).length > 0, M = done ? x.lastMonth : x.month, W = x.lastWeek;
    const q = (M.domesticQ || 0) + (M.exportQ || 0), v = (M.domesticV || 0) + (M.exportV || 0);
    const to = Object.entries(M.by || {}).map(([c, n]) => `${MARKETS[c] ? MARKETS[c].name : c} ${qtyLabel(g, n)}`).join(', ');
    const unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    html += `<tr><td>${GOODS[g].name}</td><td>${qtyLabel(g, M.prodQ || 0)}</td><td>${qtyLabel(g, M.domesticQ || 0)}</td><td>${qtyLabel(g, M.exportQ || 0)}${to ? `<br><small>${to}</small>` : ''}</td>`
      + `<td class="${x.piling ? 'warn' : ''}">${qtyLabel(g, unsold)}${x.piling ? '<br><small>s’accumule sans se vendre</small>' : ''}</td><td>${q > 0 ? fmt(v / q) + ' / ' + GOODS[g].unit.replace(/s$/, '') : '—'}</td>`
      + `<td>${fmt((W.domesticV || 0) + (W.exportV || 0))}</td><td>${fmt(v)}</td></tr>`;
  }
  html += '</table>' + note('Ventes des producteurs (entreprises publiques et sociétés privées) : à l’intérieur (chantiers de l’État, Société de distribution, entreprises, commerçants) et à l’étranger. Mois écoulé, ou mois en cours avant la première fin de mois. Une alerte s’affiche (et s’inscrit au journal) quand l’invendu monte six semaines de suite sans presque rien vendre.');
  return html;
}
// Audit de la monnaie (Finances) : comptes, entrées et sorties d'or, écarts mois par mois avec leur cause probable
function auditHtml() {
  const A = state.audit;
  if (!A) return '<h3>Audit de la monnaie</h3>' + note('Pas encore d’audit.');
  const acc = moneyAccounts();
  let html = '<h3>Audit de la monnaie</h3>';
  const last = A.rows[0];
  const bad = A.rows.filter(r => Math.abs(r.gap) > AUDIT.tolerance);
  html += `<p>${bad.length ? `<span class="warn">Écart constaté sur ${fmt(bad.length)} mois (cumul ${fmtSigned(A.totalGap)}) : de la monnaie apparaît ou disparaît sans contrepartie. Détail ci-dessous et dans la console.</span>` : `Aucun écart : chaque mois, la somme des comptes = mois précédent + or entré − or sorti${last ? ` (dernier mois contrôlé : ${last.label})` : ''}.`}</p>`;
  html += '<table class="grid"><tr><th>Compte</th><th>Solde</th></tr>' + Object.entries(acc).map(([k, v]) => `<tr><td>${MONEY_LABELS[k]}</td><td class="${v < -0.5 ? 'warn' : ''}">${fmt(v)}</td></tr>`).join('')
    + `<tr><td><b>Monnaie du pays</b></td><td><b>${fmt(moneyTotal())}</b></td></tr></table>`;
  const neg = Object.entries(acc).filter(([, v]) => v < -0.5);
  if (neg.length) html += `<p class="warn">Solde négatif : ${neg.map(([k, v]) => `${MONEY_LABELS[k]} ${fmt(v)}`).join(', ')}. Un solde négatif est une dette envers les autres comptes : il doit être couvert (avance, crédit, arriérés).</p>`;
  html += `<p>Créances entre agents du pays (pas de la monnaie) : obligations et crédit de trésorerie ${fmt(state.debt.bonds.reduce((t, b) => t + b.principal, 0))} · arriérés de l’État ${fmt(state.arrears || 0)} · prêts aux sociétés ${fmt((state.firms || []).reduce((t, x) => t + (x.loan || 0), 0))} · crédit aux commerçants ${fmt(state.traders.loan || 0)} · avances du Trésor ${fmt(Object.values(state.enterprises).reduce((t, e) => t + (e.advance || 0), 0) + (state.snd.advance || 0))}.</p>`;
  const ext = state.ext;
  html += '<table class="grid"><tr><th>Or entré depuis l’ouverture de l’audit</th><th></th><th>Or sorti</th><th></th></tr>';
  const ins = Object.entries(ext.in), outs = Object.entries(ext.out);
  for (let i = 0; i < Math.max(ins.length, outs.length); i++) {
    const a = ins[i], b = outs[i];
    html += `<tr><td>${a ? EXT_LABELS[a[0]] || a[0] : ''}</td><td>${a ? fmt(a[1]) : ''}</td><td>${b ? EXT_LABELS[b[0]] || b[0] : ''}</td><td>${b ? fmt(b[1]) : ''}</td></tr>`;
  }
  html += '</table>';
  if (A.rows.length) {
    html += '<table class="grid"><tr><th>Mois</th><th>Comptes au début</th><th>Or entré</th><th>Or sorti</th><th>Comptes à la fin</th><th>Écart</th><th>Cause probable</th></tr>';
    for (const r of A.rows) html += `<tr><td>${r.label}</td><td>${fmt(r.start)}</td><td>${fmt(r.inflow)}</td><td>${fmt(r.outflow)}</td><td>${fmt(r.end)}</td>`
      + `<td class="${Math.abs(r.gap) > AUDIT.tolerance ? 'warn' : ''}">${fmtSigned(r.gap)}</td><td>${Math.abs(r.gap) > AUDIT.tolerance ? r.steps.slice(0, 3).map(([k, v]) => `${AUDIT_STEPS[k] || k} ${fmtSigned(v)}`).join(' ; ') : '—'}</td></tr>`;
    html += '</table>';
  }
  return html + note('Monnaie du pays : Trésor, entreprises publiques, Société de distribution, sociétés privées, commerçants, ménages (épargne thésaurisée, réserve privée, revenus de la semaine) et propriétaires. Elle ne change que par l’or qui entre (dotation, exportations, prêts étrangers, épargne des immigrants) ou qui sort (importations, mensualités, pénalités, missions, épargne emportée). Les comptes du mois incluent ce que le Trésor a engagé ou gagné sans l’avoir encore réglé.');
}
// PIB (Économie › Comptes de la nation) ; les ratios dette/PIB et dépenses/PIB restent aux Finances, dans la Synthèse
// PIB : vues public / privé, par secteur (avec les entités), par emploi, par ministère de tutelle (le mois, semaine × 4,33)
// V : vues du PIB (par défaut celles de la semaine, ramenées au mois) ; le rapport annuel passe les sommes de l'année (m = 1)
function gdpViewsHtml(V = state.gdpViews, m = WEEKS_PER_MONTH, per = 'Par mois') {
  if (!V) return '';
  const tot = V.total || 1, pc = v => fmt(v / tot * 100) + ' %';
  ui.gdpView = ui.gdpView || 'product';
  const tabs = [['product', 'Par produit'], ['owner', 'Public / privé'], ['sector', 'Par secteur'], ['uses', 'Par emploi'], ['ministry', 'Par ministère de tutelle']]
    .map(([k, l]) => `<button data-action="gdp-view" data-view="${k}" class="${ui.gdpView === k ? 'active' : ''}">${l}</button>`).join(' ');
  let html = `<p class="gdp-tabs">${tabs}</p>`;
  // Par produit (vue par défaut) : une ligne par type ; un clic la déplie sur les produits qui la forment, un seul type à la fois
  if (ui.gdpView === 'product') {
    const P = V.products || {};
    html += `<table class="grid fold"><tr><th>Type de produit</th><th>${per}</th><th>Part du PIB</th></tr>`;
    for (const k of Object.keys(GDP_PRODUCT_TYPES)) {
      const s = P[k];
      if (!s || Math.abs(s.total) < 1e-6) continue;
      const open = ui.gdpOpen === k;
      html += `<tr class="fold-head${open ? ' open' : ''}" data-action="gdp-type" data-type="${k}" title="${open ? 'Replier' : 'Voir les produits'}"><td><span class="fold-mark">${open ? '▾' : '▸'}</span> ${GDP_PRODUCT_TYPES[k].name}</td><td>${fmt(s.total * m)}</td><td>${pc(s.total)}</td></tr>`;
      if (open) html += Object.entries(s.items).filter(([, v]) => Math.abs(v) > 1e-6).sort((a, b) => b[1] - a[1]).map(([n, v]) => {
        // un produit à plusieurs sources (fermes publiques, privées, indépendants, différentiel d'export…) se déplie sur ses sous-lignes
        const subs = Object.entries((s.subs || {})[n] || {}).filter(([, x]) => Math.abs(x) > 1e-6).sort((a, b) => b[1] - a[1]);
        const key = k + '|' + n, more = subs.length > 1, po = more && ui.gdpOpenProd === key;
        return `<tr class="fold-item${more ? ' fold-head' : ''}"${more ? ` data-action="gdp-prod" data-key="${key}" title="${po ? 'Replier' : 'Voir le détail'}"` : ''}><td>${more ? `<span class="fold-mark">${po ? '▾' : '▸'}</span> ` : ''}${n}</td><td>${fmt(v * m)}</td><td>${pc(v)}</td></tr>`
          + (po ? subs.map(([sn, sv]) => `<tr class="fold-item"><td>&nbsp;&nbsp;&nbsp;&nbsp;<small>${sn}</small></td><td><small>${fmt(sv * m)}</small></td><td><small>${pc(sv)}</small></td></tr>`).join('') : '');
      }).join('');
    }
    html += `<tr><td><b>PIB</b></td><td><b>${fmt(tot * m)}</b></td><td>100 %</td></tr></table>`;
  }
  if (ui.gdpView === 'owner') html += `<table class="grid"><tr><th>Producteur</th><th>${per}</th><th>Part</th></tr>`
    + `<tr><td>Public (État, entreprises publiques, sociétés nationales, impôts sur les produits)</td><td>${fmt(V.owner.public * m)}</td><td>${pc(V.owner.public)}</td></tr>`
    + `<tr><td>Privé (sociétés, indépendants, commerçants, logement, charroi)</td><td>${fmt(V.owner.private * m)}</td><td>${pc(V.owner.private)}</td></tr></table>`;
  if (ui.gdpView === 'sector') {
    html += `<table class="grid"><tr><th>Secteur et entités</th><th>${per}</th><th>Part</th></tr>`;
    for (const k of ['primary', 'secondary', 'tertiary', 'taxes']) {
      const s = V.sectors[k];
      if (!s) continue;
      html += `<tr class="ent-head"><td><b>${SECTOR_NAMES[k]}</b></td><td><b>${fmt(s.total * m)}</b></td><td>${pc(s.total)}</td></tr>`
        + s.items.sort((a, b) => b[1] - a[1]).map(([n, v]) => `<tr><td>${n}</td><td>${fmt(v * m)}</td><td>${pc(v)}</td></tr>`).join('');
    }
    html += '</table>';
  }
  if (ui.gdpView === 'uses') {
    const U = V.uses, L = { current: 'Dépenses courantes (ménages et État)', capital: 'Formation de capital (chantiers de l’État)', interest: 'Intérêts', investment: 'Investissement privé (chantiers des sociétés)', netExports: 'Exportations nettes' };
    const sumU = Object.values(U).reduce((t, v) => t + v, 0);
    html += `<table class="grid"><tr><th>Emploi</th><th>${per}</th><th>Part</th></tr>` + Object.keys(L).map(k => `<tr><td>${L[k]}</td><td>${fmt(U[k] * m)}</td><td>${pc(U[k])}</td></tr>`).join('')
      + `<tr><td><b>Total des emplois</b></td><td><b>${fmt(sumU * m)}</b></td><td></td></tr><tr><td><small>Écart avec la production (stocks qui varient, récolte mangée en nature, épargne)</small></td><td><small>${fmtSigned((tot - sumU) * m)}</small></td><td></td></tr></table>`;
  }
  if (ui.gdpView === 'ministry') html += `<table class="grid"><tr><th>Ministère de tutelle</th><th>${per}</th><th>Part</th></tr>`
    + Object.entries(V.ministries).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<tr><td>${bureauName(id)}</td><td>${fmt(v * m)}</td><td>${pc(v)}</td></tr>`).join('') + '</table>';
  return html;
}
function gdpHtml() {
  const y = gdpYear(), mo = gdpMonth(), pop = totalPopulation(), yi = gdpYear('gdpIncome');
  const weeks = state.history.filter(r => r.gdp !== undefined).length;
  let html = '<h3>Produit intérieur brut</h3><table>';
  html += row('PIB du mois (4 dernières semaines)', fmt(mo));
  const F = gdpFiscal(), pct = v => `${fmtSigned(v * 100)} %`;
  html += row(`PIB en glissement annuel (${weeks >= WEEKS_PER_YEAR ? '12 derniers mois' : `annualisé sur ${fmt(weeks)} semaines`})`,
    `<b>${fmt(y)}</b>${F.yoy !== null ? ` <small>(${pct(F.yoy)} sur les 12 mois d’avant)</small>` : ''}`);
  html += row(`PIB de l’année fiscale ${F.year - 1} (close)`, F.prevTotal !== null ? fmt(F.prevTotal) : '<small>pas encore connu</small>');
  html += row(`Année fiscale ${F.year} à ce jour (${fmt(F.weeks)} semaines)`, `${fmt(F.ytd)}${F.prevSame !== null ? ` <small>· même période en ${F.year - 1} : ${fmt(F.prevSame)}${F.growth !== null ? `, soit ${pct(F.growth)}` : ''}</small>` : ''}`);
  html += row(`Projection de l’année fiscale ${F.year}`, `<b>${fmt(F.projection)}</b> <small>${F.growth !== null ? `(${F.year - 1} × la croissance à période égale)` : '(annualisée : pas d’année close pour comparer)'}</small>`);
  html += row('PIB par habitant', fmt(pop ? y / pop : 0) + ' par an');
  { const ix = priceIndex(); // calculé à l'affichage : le PIB courant divisé par l'indice des prix du jour (1 en 1860)
    html += row('PIB à prix de 1860 (indice des prix du jour)', `${fmt(mo / ix)} par mois · ${fmt(y / ix)} sur 12 mois <small>(indice des prix ${fmt(ix * 100)} ; le PIB ci-dessus est en prix courants)</small>`); }
  if (!hqBuilt('economy')) return html + '</table>' + `<p><span class="stamp">Bloqué</span> Ni vérification par les revenus, ni PIB par produit, par secteur ou par ministère tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
  html += row('Vérification par les revenus', `${fmt(yi)} <small>(écart ${fmtSigned(yi - y)} : salaires dus non payés, ou arriérés payés)</small>`);
  html += row('Ratios des finances publiques', `dette et dépenses publiques en % du PIB ${goBtn('Finances', 'finance', 'Secrétariat général', 'Résumé')}`);
  html += '</table>';
  if (state.gdpParts && state.gdpIncome) {
    const P = state.gdpParts, I = state.gdpIncome, m = WEEKS_PER_MONTH;
    const pk = Object.keys(GDP_PARTS), ik = Object.keys(GDP_INCOME);
    html += '<table class="grid"><tr><th>Par la production (semaine × 4,33)</th><th>Par mois</th><th>Par les revenus</th><th>Par mois</th></tr>';
    for (let i = 0; i < Math.max(pk.length, ik.length); i++) {
      html += `<tr><td>${pk[i] ? GDP_PARTS[pk[i]] : ''}</td><td>${pk[i] ? fmt(P[pk[i]] * m) : ''}</td><td>${ik[i] ? GDP_INCOME[ik[i]] : ''}</td><td>${ik[i] ? fmt(I[ik[i]] * m) : ''}</td></tr>`;
    }
    html += `<tr><td><b>Total</b></td><td><b>${fmt(Object.values(P).reduce((t, v) => t + v, 0) * m)}</b></td><td><b>Total</b></td><td><b>${fmt(Object.values(I).reduce((t, v) => t + v, 0) * m)}</b></td></tr></table>`;
  }
  html += gdpViewsHtml();
  return html + note('Production : valeur de la production au prix du marché moins les achats d’intrants, de transport et d’outils ; salaires des chantiers ; services publics au coût ; marges ; loyers ; transport privé ; l’écart entre le prix de vente d’une exportation (hors droit de sortie) et le prix intérieur compté à la production ; plus douane, droit de sortie et droits de quai. Revenus : salaires réellement reçus, revenu des indépendants (récolte mangée en nature et ventes), excédent des entreprises, marges, loyers et services, impôts sur les produits. Les importations et la dotation de la commission n’en font pas partie.');
}
// Balance des paiements (Finances), tirée des mêmes flux d'or que l'audit de la monnaie : le total est la variation de l'or du pays
const BOP_LINES = [
  ['Exportations', r => r.inK.exports || 0],
  ['Importations', r => -(r.outK.imports || 0)],
  ['Dotation de la commission', r => r.inK.endowment || 0],
  ['Épargne apportée par les immigrants', r => r.inK.immigrants || 0],
  ['Envois des travailleurs sous contrat', r => -(r.outK.remittances || 0)],
  ['Épargne emportée au départ', r => -(r.outK.departures || 0)],
  ['Prêts étrangers reçus', r => r.inK.loans || 0],
  ['Prêts étrangers remboursés', r => -(r.outK.loanPaid || 0)],
  ['Intérêts payés à l’étranger', r => -(r.outK.loanInterest || 0)],
  ['Pénalités et garanties', r => -((r.outK.penalties || 0) + (r.outK.guarantee || 0))],
  ['Missions, passages et études à l’étranger', r => -(r.outK.foreign || 0)],
];
function bopHtml() {
  const rows = ((state.audit || {}).rows || []).filter(r => r.inK).slice(0, 6);
  const acc = moneyAccounts();
  let html = '<h3>Balance des paiements</h3>';
  html += `<p>Or du pays : <b>${fmt(moneyTotal())}</b> — Trésor ${fmt(acc.treasury)} · entreprises publiques ${fmt(acc.enterprises + acc.snd)} · ménages ${fmt(acc.households + acc.owners)} · commerçants ${fmt(acc.traders)} · sociétés privées ${fmt(acc.firms)}.</p>`;
  if (!rows.length) return html + note('Première balance à la fin du premier mois.');
  html += '<table class="grid"><tr><th></th>' + rows.map(r => `<th>${r.label}</th>`).join('') + '</tr>';
  const lines = [...BOP_LINES.slice(0, 2), ['<i>Solde commercial</i>', r => (r.inK.exports || 0) - (r.outK.imports || 0)], ...BOP_LINES.slice(2)];
  for (const [label, f] of lines) {
    if (!rows.some(r => Math.abs(f(r)) >= 0.5) && !label.startsWith('<i>')) continue;
    html += `<tr><td>${label}</td>` + rows.map(r => `<td class="${f(r) < 0 ? 'warn' : ''}">${fmtSigned(f(r))}</td>`).join('') + '</tr>';
  }
  html += '<tr><td><b>Variation de l’or du pays</b></td>' + rows.map(r => `<td><b>${fmtSigned(r.inflow - r.outflow)}</b></td>`).join('') + '</tr>';
  html += '<tr><td><small>Contrôle : variation des comptes</small></td>' + rows.map(r => `<td><small>${fmtSigned(r.end - r.start)}</small></td>`).join('') + '</tr></table>';
  return html + note('Par mois. La douane payée sur les importations reste dans le pays (elle va au Trésor) : seuls la valeur et le fret sortent. La variation de l’or doit égaler la variation des comptes ; sinon, l’audit de la monnaie signale l’écart.');
}
// Or payé à l'étranger pour une unité importée : valeur et fret, sans la douane (qui reste au Trésor)
const goldPrice = g => { const b = bestRoute(g); if (!b) return GOODS[g].importPrice; const q = importQuote(g, 1, b.route); return q.value + q.freight; };
// Délai de retour en or d'un investissement : ce qu'il coûte en importations (matériaux que le pays n'a ni en stock ni en
// production), comparé à ce qu'il rapporte chaque année en exportations ou évite en importations (moins ses intrants importés)
function goldReturn(materials, tpl) {
  let cost = 0;
  for (const [m, q] of Object.entries(materials || {})) {
    const local = physicalStock(m) + localOutput(m) * WEEKS_PER_MONTH * 3;
    cost += Math.max(0, q - local) * goldPrice(m);
  }
  const fac = tpl && tpl.effect && tpl.effect.facility;
  if (!fac) return { cost, gain: 0, years: null, text: `coût en or ≈ ${fmt(cost)} ; ne rapporte pas d’or directement` };
  const def = FACILITIES[fac], g = def.output;
  const out = siteOutputMonth(def);
  const unit = GOODS[g].exportOnly ? GOODS[g].importPrice : goldPrice(g); // exporté au prix mondial, ou importation évitée
  const crew = Object.values(def.start).reduce((s, n) => s + n, 0);
  let inputs = crew * toolWear() * goldPrice('tools');
  for (const [gi, per] of Object.entries(inputsOf(def))) if (!GOODS[gi].localOnly && localOutput(gi) * WEEKS_PER_MONTH < out * per) inputs += out * per * goldPrice(gi);
  const gain = (out * unit - inputs) * 12;
  const years = gain > 0 ? cost / gain : null;
  const how = GOODS[g].exportOnly ? 'en exportations' : 'en importations évitées';
  return { cost, gain, years, text: `coût en or ≈ ${fmt(cost)} ; rapporte ≈ ${fmt(gain)} par an ${how} ; retour en or ${years === null ? 'jamais' : years < 0.1 ? 'immédiat' : `en ${years < 10 ? years.toFixed(1).replace('.', ',') : fmt(years)} an${years >= 2 ? 's' : ''}`}` };
}

// Projection sur cinq ans (Finances)
function projectionHtml() {
  const P = budgetProjection();
  const m = autonomyMonths();
  let html = `<h3>Projection sur 5 ans</h3><p>Autonomie de trésorerie : <b>${autonomyText(m)}</b> (trésorerie ${fmt(state.treasury)} ÷ besoin de financement ${fmtSigned(financingNeed())} par mois). `
    + (P.trouble ? `<span class="warn">Si rien ne change, la trésorerie serait épuisée en ${P.trouble}.</span>` : 'Si rien ne change, la trésorerie tient sur les cinq ans.') + '</p>';
  html += '<table class="grid"><tr><th>Année</th><th>Recettes propres</th><th>Dotation</th><th>Fonctionnement et intérêts</th><th>Investissements engagés</th><th>Échéances de dette</th><th>Solde</th><th>Trésorerie en fin d’année</th></tr>';
  for (const r of P.rows) html += `<tr><td>${r.year}${r === P.rows[0] ? ' <small>(reste de l’année)</small>' : ''}</td><td>${fmt(r.own)}</td><td>${fmt(r.endowment)}</td><td>${fmtSigned(-r.opex)}</td><td>${fmtSigned(-r.invest)}</td><td>${fmtSigned(-r.debt)}</td>`
    + `<td class="${r.balance < 0 ? 'warn' : ''}">${fmtSigned(r.balance)}</td><td class="${r.cash < 0 ? 'warn' : ''}">${fmt(r.cash)}</td></tr>`;
  html += '</table>';
  return html + note('Hypothèses : recettes propres et fonctionnement au rythme de la semaine écoulée ; dotation de la commission (' + fmt(ENDOWMENT.initial) + ' la première année, puis ' + fmt(ENDOWMENT.gdpShare * 100) + ' % du PIB de l’année d’avant, au plus ' + fmt(ENDOWMENT.annualCap) + '; les années à venir sont comptées sur le PIB des 12 derniers mois) ; investissements engagés : le reste à payer des chantiers publics en cours, réparti jusqu’à leur fin prévue ; échéances : obligations, crédit de trésorerie et mensualités des prêts étrangers. Les nouveaux chantiers, emprunts et réformes n’y sont pas.');
}
// Politique du capital des entreprises publiques (Finances) : dividende, réserve de sécurité, agrandissements automatiques
// Doctrine industrielle (choix fondateur de l'Économie) : qui décide pour les entreprises publiques
function doctrineLine() {
  const d = fxS('entDoctrine'), F = (state.foundings || {}).economy;
  const txt = d === 'etat' ? 'État entrepreneur. Vous choisissez où bâtir les nouveaux sites et quand les agrandir ; vous réglez l’emploi de chaque site à votre guise (fixe par défaut, ou automatique au-dessus d’un plancher). Les entreprises ne bâtissent rien d’elles-mêmes.'
    : d === 'mixte' ? 'mixte. Sur leurs bénéfices, les entreprises montent leurs sites de niveau, et bâtissent un site neuf là où elles le choisissent quand tous leurs sites sont à leur niveau maximal ; elles embauchent selon leurs ventes, sans descendre sous le plancher que vous fixez à chaque site (au plus la moitié de son effectif maximal). Vous pouvez bâtir de nouveaux sites, pas les agrandir, et vous n’imposez pas leur effectif.'
    : d === 'privee' ? 'initiative privée. Les sites publics ne grandissent plus et leurs effectifs suivent les ventes ; le privé prend le relais.'
    : `${F && F.done ? 'celle d’origine (partie commencée avant la v3)' : 'pas encore choisie (cérémonie de l’Économie)'}. Les entreprises embauchent selon leurs ventes et s’agrandissent par niveaux sur leurs bénéfices.`;
  const E = entCapState(), cap = E.cap || entCapAmount();
  return `<p><b>Doctrine industrielle</b> : ${txt}</p><p>Garde-fous, quelle que soit la doctrine : une entreprise en perte complète depuis 6 mois ouvre un dossier (subventionner, réduire, reporter), et le robinet annuel des Finances borne les subventions (${fmt(E.spent)} versés sur ${fmt(cap)} en ${E.year}). ${goBtn('Robinet', 'finance', 'Budget', ENT_CAP_PAGE)}</p>`;
}
// Croissance d'une entreprise publique sur ses bénéfices, lue en direct (la doctrine s'applique dès la cérémonie)
function growthStatus(t) {
  const e = state.enterprises[t], busy = state.projects.find(p => p.entType === t && p.status === 'active');
  if (busy) return `en chantier : ${busy.name} (${fmt(busy.progress * 100)} %)`;
  const st = entInvestStatus(t);
  if (!st.ok) return `<small>${st.why}</small>`;
  if (e.investFail) return `<small>${e.investFail}</small>`;
  return st.newSite ? 'nouveau site possible au prochain mois' : `${facilityName(st.site)} : niveau ${fmt((st.site.level || 1) + 1)} possible au prochain mois`;
}
function capitalPolicyHtml() {
  const ents = Object.keys(state.enterprises);
  const entCash = ents.reduce((t, k) => t + state.enterprises[k].cash, 0) + state.snd.cash;
  let html = '<h3>Politique du capital</h3>';
  html += `<div class="form">Dividende <input type="number" min="0" max="100" step="5" value="${Math.round(state.dividendRate * 100)}" data-rate="dividend" class="small"> % des bénéfices de l’année (acomptes trimestriels faibles, le reste en décembre) · Réserve de sécurité <input type="number" min="0" max="24" step="1" value="${entReserveMonths()}" data-rate="entReserve" class="small"> mois de salaires</div>`;
  html += `<table class="grid"><tr><th>Trésor</th><th>Entreprises publiques (Société comprise)</th><th>Ensemble</th></tr><tr><td>${fmt(state.treasury)}</td><td>${fmt(entCash)}</td><td><b>${fmt(state.treasury + entCash)}</b></td></tr></table>`;
  if (ents.length) {
    html += '<table class="grid"><tr><th>Entreprise</th><th>Trésorerie</th><th>Réserve de sécurité</th><th>Disponible pour investir</th><th>Marge (3 derniers mois)</th><th>Croissance sur ses bénéfices</th></tr>';
    for (const t of ents) {
      const e = state.enterprises[t], res = entSafetyReserve(t);
      html += `<tr><td>${ENTERPRISES[t].name}</td><td>${fmt(e.cash)}</td><td>${fmt(res)}</td><td>${fmt(Math.max(0, e.cash - res))}</td><td>${(e.marginHist || []).slice(0, 3).map(v => fmtSigned(v)).join(' · ') || '—'}</td>`
        + `<td>${growthStatus(t)}</td></tr>`;
    }
    html += '</table>';
  }
  return html + doctrineLine() + note(`Chaque mois, chaque entreprise publique verse le dividende au Trésor, garde sa réserve de sécurité, et le reste de ses bénéfices finance automatiquement sa croissance (selon la doctrine industrielle : en doctrine mixte, monter un site d’un niveau, ou bâtir un site neuf quand tous sont à leur niveau maximal ; rien en État entrepreneur ni en initiative privée ; avant le choix de la doctrine, l’agrandissement d’un site), aux mêmes conditions que le privé : une marge (avant amortissement) qui rembourse le chantier en ${fmt(GROWTH.paybackYears)} ans, invendu sous ${fmt(ENTERPRISE.maxStockMonths)} mois de production, actifs libres pour les nouveaux postes, matériaux présents dans le pays. L’agrandissement reste un chantier : l’entreprise achète les matériaux et embauche elle-même.`);
}
// Répartition annuelle de l'excédent des sociétés publiques (patch v2, Finances) : au bilan, par société, l'excédent de
// trésorerie au-delà d'un seuil de sécurité (mois de charges) se répartit en dividende, réserve, et programme d'expansion.
function annualPayoutsHtml() {
  const explain = note(`Au bilan annuel, l’excédent de trésorerie d’une société publique au-delà de ${fmt(ANNUAL_PAYOUT.reserveMonths)} mois de charges se répartit en dividende (${fmt(ANNUAL_PAYOUT.dividendShare * 100)} % au Trésor), réserve (${fmt(ANNUAL_PAYOUT.reserveShare * 100)} % gardée dans la société) et programme d’expansion (${fmt(ANNUAL_PAYOUT.expansionShare * 100)} %). Le budget d’expansion est bloqué aussitôt et finance autant de chantiers que possible (agrandissements d’abord, puis de nouvelles exploitations), programmés à intervalles réguliers sur l’année qui vient. Si le coût réel d’un chantier dépasse la somme prévue (le prix a monté), le Trésor complète ; si un chantier devient impossible (case indisponible), sa somme reste bloquée.`);
  const P = state.lastPayouts;
  let html = '<h3>Répartition annuelle</h3>';
  if (!P || !P.list.length) { html += note('Rien réparti pour l’instant : au prochain bilan, le 1er janvier.'); }
  else {
    html += `<p class="sub">Bilan de ${P.year}.</p>`;
    html += '<table class="grid"><tr><th>Société</th><th>Charges mensuelles</th><th>Seuil de sécurité</th><th>Excédent</th><th>Dividende</th><th>Réserve</th><th>Budget d’expansion</th><th>Chantiers programmés</th></tr>';
    for (const info of P.list) html += `<tr><td>${ENTERPRISES[info.type].name}</td><td>${fmt(info.charges)}</td><td>${fmt(info.threshold)}</td><td>${fmt(info.surplus)}</td><td>${fmt(info.dividend)}</td><td>${fmt(info.reserve)}</td><td>${fmt(info.budget)}</td><td>${fmt(info.n)}</td></tr>`;
    html += '</table>';
  }
  // Calendrier des chantiers programmés : toutes les sociétés, tant qu'il reste un programme en cours
  const items = [];
  for (const t in state.enterprises) for (const s of ((state.enterprises[t].expansion || {}).schedule || [])) items.push({ t, ...s });
  html += '<h4>Calendrier des chantiers programmés</h4>';
  if (!items.length) html += note('Aucun programme d’expansion en cours.');
  else {
    html += '<table class="grid"><tr><th>Société</th><th>Échéance</th><th>Genre</th><th>Somme débloquée</th><th>État</th></tr>';
    for (const s of items.sort((a, b) => a.dueDay - b.dueDay)) html += `<tr><td>${ENTERPRISES[s.t].name}</td><td>${shortDate(s.dueDay)}</td><td>${s.kind === 'expand' ? 'agrandissement' : s.kind === 'extension' ? 'extension du bâtiment' : 'nouvelle exploitation'}</td>`
      + `<td>${fmt(s.cost)}${s.realCost && s.realCost > s.cost + 0.5 ? ` <small>(réel ${fmt(s.realCost)}, Trésor +${fmt(s.realCost - s.cost)})</small>` : ''}</td>`
      + `<td>${s.status === 'launched' ? '<span class="stamp blue">Lancé</span>' : s.status === 'impossible' ? `<span class="stamp">Impossible</span> <small>${s.why || ''}</small>` : 'en attente'}</td></tr>`;
    html += '</table>';
  }
  return html + explain;
}
