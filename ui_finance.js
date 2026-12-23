'use strict';
// Rasi – interface : Finances (résumé, trésorerie, recettes, dépenses, budget par ministère, plafonds, balance, dette, épargne publique, défaut du Trésor), ventes, PIB.

// ================= Finances (refonte du 23 décembre 2026, revue des écrans 21 à 30) =================
// Une page = des tables à gauche, un dessin à droite. Les mois ou les années se choisissent en tête (ui.finPer).
const finTile = items => `<div class="kpis even">${items.map(([l, v, cls]) => `<div><span>${l}</span><b class="${cls || ''}">${v}</b></div>`).join('')}</div>`;
const finSplit = (a, b, cls = '') => `<div class="fin2 ${cls}"><div>${a}</div><div>${b}</div></div>`;
const finPer = () => ui.finPer === 'y' ? 'y' : 'm';
const finPerTabs = () => `<p class="gdp-tabs">${[['m', 'Par mois'], ['y', 'Par année']].map(([k, l]) => `<button data-action="fin-per" data-k="${k}" class="${finPer() === k ? 'active' : ''}">${l}</button>`).join(' ')}</p>`;
const finMonth = k => dateOf(Math.round((Date.UTC(Math.floor(k / 100), k % 100, 2) - Date.UTC(START.year, 0, 1)) / 864e5)).toLocaleDateString('fr-FR', { timeZone: 'UTC', month: 'short', year: 'numeric' });
const finCols = () => (finPer() === 'y' ? ledgerState().years : ledgerState().months).slice(0, 6);
const finHead = r => finPer() === 'y' ? `${r.k}` : finMonth(r.k);
// Un camembert : les cinq plus grosses parts, et le reste
const PIE = ['#2f5a7a', '#b23a2e', '#c9a25a', '#6d7f4a', '#9a6a45', '#8b8778'];
function pieChart(items, title) {
  const L = items.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), all = L.reduce((t, [, v]) => t + v, 0);
  if (!(all > 0)) return note('Rien à dessiner sur cette période.');
  const P = L.length > 6 ? [...L.slice(0, 5), ['Le reste', L.slice(5).reduce((t, [, v]) => t + v, 0)]] : L; let a = -Math.PI / 2;
  const at = x => `${(60 + 56 * Math.cos(x)).toFixed(2)} ${(60 + 56 * Math.sin(x)).toFixed(2)}`;
  const arcs = P.map(([, v], i) => { const s = v / all * 2 * Math.PI, d = P.length === 1 ? '<circle cx="60" cy="60" r="56" fill="' + PIE[0] + '"/>' : `<path d="M60 60 L${at(a)} A56 56 0 ${s > Math.PI ? 1 : 0} 1 ${at(a + s)} Z" fill="${PIE[i]}" stroke="var(--paper)" stroke-width="1"/>`; a += s; return d; }).join('');
  return `<div class="chart-card pie"><p class="chart-title"><b>${title}</b></p><div><svg viewBox="0 0 120 120" role="img" aria-label="${esc(title)}">${arcs}</svg><ul>${P.map(([l, v], i) => `<li><i style="background:${PIE[i]}"></i><span>${l}</span><b>${fmtP(v / all * 100)} %</b></li>`).join('')}</ul></div></div>`;
}
const LEDGER_IN = [['Impôt sur les revenus', 'tax'], ['Douane', 'customs'], ['Droits de quai', 'quay'], ['Droits à l’exportation', 'exportDuty'], ['Dividendes des entreprises publiques', 'dividends'], ['Impôt sur les sociétés', 'corporateTax'], ['Loyers, écoles et charroi facturés', 'stateSales'], ['Ventes de l’État', 'others'], ['Dotation de la Commission', 'endowment']];
const LEDGER_OUT = [['Fonctionnement des ministères', 'opex'], ['Subventions aux entreprises', 'subsidies'], ['Dette : intérêts et remboursements', ['interest', 'repay', 'loanPaid']], ['Pénalités commerciales', 'penalties'], ['Ouvriers et techniciens des chantiers', 'works'], ['Matériaux et vivres achetés au pays', 'stateBuys'], ['Importations de l’État', 'imports'], ['Prospections et dossiers', 'others'], ['Missions et études à l’étranger', 'foreign'], ['Capital et avances aux entreprises', ['capital', 'adv']], ['Dotations aux districts', 'dgrants']];
const ledgerV = (r, side, k) => [].concat(k).reduce((t, x) => t + (r[side][x] || 0), 0);
function treasuryLedgerHtml(side) {
  const C = finCols(), D = side === 'in' ? LEDGER_IN : LEDGER_OUT, T = r => D.reduce((t, [, k]) => t + ledgerV(r, side, k), 0), n = v => Math.abs(v) >= 0.5 ? fmt(Math.round(v)) : '—';
  let html = `<h3>${side === 'in' ? 'Recettes' : 'Dépenses'}</h3>` + finPerTabs();
  if (!C.length) return html + note('Le détail commence à la fin de la première semaine.');
  const table = `<table class="grid even led"><tr><th></th>${C.map(r => `<th>${finHead(r)}</th>`).join('')}</tr>`
    + D.map(([l, k]) => `<tr><th scope="row">${l}</th>${C.map(r => `<td>${n(ledgerV(r, side, k))}</td>`).join('')}</tr>`).join('')
    + `<tr class="tot"><th scope="row">Total</th>${C.map(r => `<td><b>${n(T(r))}</b></td>`).join('')}</tr></table>`;
  const one = C[0], sum = C.reduce((t, r) => t + T(r), 0), dot = C.reduce((t, r) => t + (r.in.endowment || 0), 0);
  const say = side === 'in' ? `<p>La Commission apporte <b>${fmtP(sum > 0 ? dot / sum * 100 : 0)} %</b> des recettes affichées. Les taux se règlent à la page ${goBtn('Taux et droits', 'finance', 'Fiscalité et douanes')}.</p>` : `<p>Le détail par ministère : ${goBtn('Par ministère', 'finance', 'Budget', 'Par ministère')}. Les limites de l’année : ${goBtn(ENT_CAP_PAGE, 'finance', 'Budget', ENT_CAP_PAGE)}.</p>`;
  return html + finSplit(table + `<p class="sub">${finPer() === 'y' ? 'L’année en cours s’arrête à aujourd’hui.' : 'Le mois en cours s’arrête à aujourd’hui.'}</p>`, pieChart(D.map(([l, k]) => [l, C.reduce((t, r) => t + ledgerV(r, side, k), 0)]), C.length > 1 ? `${side === 'in' ? 'D’où vient l’argent' : 'Où va l’argent'}, ${finHead(C[C.length - 1])} à ${finHead(one)}` : finHead(one)) + say);
}
// Le Résumé : cinq chiffres de même taille, puis les flux, les stocks et le budget du ministère côte à côte
function finSummaryHtml() {
  const a = weeklyAccounts(), m = WEEKS_PER_MONTH, cf = cashFlow4w(), y = gdpYear(), debt = publicDebt(), aut = autonomyMonths(), s = v => `<span class="${v < -0.5 ? 'neg' : ''}">${fmtSigned(Math.round(v))}</span>`, pct = v => y > 0 ? `${fmtP(v / y * 100)} % du PIB` : '—';
  const entCash = Object.values(state.enterprises).reduce((t, e) => t + e.cash, 0) + state.snd.cash + (state.snt ? state.snt.cash : 0), cap = topProjects().filter(p => p.ministry === 'finance' && !selfBuilt(p));
  let html = finTile([['Trésorerie', fmt(Math.round(state.treasury)), state.treasury < 0 ? 'neg' : ''], ['Solde courant par mois', fmtSigned(Math.round(currentBalance())), currentBalance() < 0 ? 'neg' : 'pos'], ['Dette publique', fmt(Math.round(debt))], ['Autonomie', autonomyText(aut), aut < 6 ? 'neg' : ''], ['PIB sur 12 mois', fmt(Math.round(y))]]);
  const flux = '<h3>Les flux, par mois</h3><table>' + row('Recettes propres', fmt(Math.round(a.own * m))) + row('Dotation de la Commission', fmt(Math.round(a.endowment * m))) + row('Dépenses courantes', s(-(a.opex + a.interest + a.penalties + a.loanPaid) * m)) + row('<b>Solde courant</b>', `<b>${s(currentBalance())}</b>`) + row('Investissements', s(-capexMonth())) + row('<b>Besoin de financement</b>', `<b>${s(financingNeed())}</b>`) + row('Emprunts', fmtSigned(Math.round(cf.borrowed))) + row('Caisse, sur 4 semaines', s(cf.flow)) + '</table>';
  const stock = '<h3>Les stocks, aujourd’hui</h3><table>' + row('Trésorerie', fmt(Math.round(state.treasury))) + row('Caisses des entreprises publiques', fmt(Math.round(entCash))) + (state.reserve && state.reserve.agency ? row(goBtn('Réserve stratégique', 'commerce', 'Stocks de l’État', 'Réserve stratégique'), fmt(Math.round(reserveValue()))) : '') + row('Dette publique', `${fmt(Math.round(debt))} <small>${pct(debt)}</small>`) + row('Dépenses publiques sur 12 mois', `${fmt(Math.round(publicSpendingYear()))} <small>${pct(publicSpendingYear())}</small>`) + row(goBtn('Épargne publique', 'finance', 'Épargne publique'), `${fmt(Math.round(poolFree()))} <small>à prêter</small>`)
    + (state.arrears > 0.5 ? row('Salaires en retard', `<span class="warn">${fmt(Math.round(state.arrears))}</span>`) : '') + (state.penaltiesDue > 0.5 ? row('Pénalités dues', `<span class="warn">${fmt(Math.round(state.penaltiesDue))}</span>`) : '') + '</table>';
  const own = '<h3>Le ministère</h3><table>' + row('Fonctionnement par mois', fmt(Math.round(opexRunning('finance')))) + row('Payé', `${fmtP(funded('finance') * 100)} % du besoin`) + row('Confiance du ministre', `<span title="${esc(trustWhy('finance'))}">${trustWord('finance')}</span>`) + row('Chantiers', cap.length ? goBtn(`${fmt(cap.length)} porté${cap.length > 1 ? 's' : ''}`, 'construction', null, null, 'Projets', 'm:finance') : 'aucun') + row('Tous les ministères', goBtn('Budget par ministère', 'finance', 'Budget', 'Par ministère')) + '</table>';
  return html + `<div class="fin3"><div>${flux}</div><div>${stock}</div><div>${own}</div></div>`;
}
// Trésorerie : la projection et sa courbe, puis les quatre dernières semaines et la caisse sur un an
function finTreasuryHtml() {
  const P = budgetProjection(), T = P.trends, n = v => fmt(Math.round(v)), s = v => `<span class="${v < -0.5 ? 'neg' : ''}">${fmtSigned(Math.round(v))}</span>`, g = v => `${fmtSigned(Math.round(v * 100)) || '0'} %`;
  const say = P.dry === null ? '<p>La caisse tient sur les cinq ans.</p>' : `<p><span class="warn">La caisse serait vide en ${monthName(P.dry)}</span> si rien ne change${P.dry <= state.day ? '' : ` : ${autonomyText(autonomyMonths())} d’autonomie`}.</p>`;
  const t1 = `<h3>Projection sur 5 ans</h3>${say}<table class="grid even proj"><tr><th>Année</th><th>Recettes propres</th><th>Dotation</th><th>Emprunts votés</th><th>Fonction&shy;nement</th><th>Investis&shy;sements</th><th>Dette</th><th>Caisse à la fin</th></tr>`
    + P.rows.map((r, i) => `<tr><td>${i ? r.year : `Fin ${r.year}`}</td><td>${n(r.own)}</td><td>${n(r.endowment)}</td><td>${r.borrow >= 1 ? n(r.borrow) : '—'}</td><td>${s(-r.opex)}</td><td>${s(-r.invest)}</td><td>${s(-r.debt)}</td><td><b>${s(r.cash)}</b></td></tr>`).join('') + '</table>'
    + `<p class="sub">Tendances lues sur deux ans : habitants ${g(T.pop)}, PIB ${g(T.gdp)}, importations ${g(T.imports)}, exportations ${g(T.exports)} par an ; elles ralentissent ensuite.</p>`
    + note('Impôts et dividendes suivent le PIB ; la douane, les importations. Le fonctionnement suit les habitants, les salaires et les bureaux en chantier. Les investissements suivent le budget voté, puis leur part habituelle du PIB. Aucun emprunt au-delà de ceux qui sont votés.');
  const c1 = `<div class="chart-card"><p class="chart-title"><b>La caisse en fin d’année</b></p>${seriesChart([{ day: state.day, v: state.treasury }, ...P.rows.map(r => ({ day: r.to, v: r.cash }))], [['Caisse prévue', r => r.v]], { year: true })}</div>`;
  const H = state.history.slice(-4).reverse();
  const t2 = '<h3>Les quatre dernières semaines</h3>' + (H.length ? '<table class="grid even"><tr><th>Semaine du</th><th>Investissements</th><th>Emprunts</th><th>Solde</th><th>Caisse à la fin</th></tr>' + H.map(r => `<tr><td>${shortDate(r.day - 7)}</td><td>${s(-capexOf(r))}</td><td>${r.borrowed >= 1 ? n(r.borrowed) : '—'}</td><td>${s(r.net)}</td><td><b>${n(r.treasury)}</b></td></tr>`).join('') + '</table>' : note('Pas encore de semaine écoulée.'));
  const c2 = `<div class="chart-card"><p class="chart-title"><b>La caisse sur un an</b></p>${seriesChart(state.history.slice(-52), [['Trésorerie', r => r.treasury]])}</div>`;
  return finSplit(t1, c1, 'wide') + finSplit(t2, c2, 'wide');
}
// Balance des paiements, par mois ou par année
const bopK = (r, i, o = []) => i.reduce((t, k) => t + (r.inK[k] || 0), 0) - o.reduce((t, k) => t + (r.outK[k] || 0), 0);
const BOP_LINES = [
  ['Exportations', r => bopK(r, ['exports'])], ['Importations', r => bopK(r, [], ['imports'])], ['<b>Solde commercial</b>', r => bopK(r, ['exports'], ['imports']), 1],
  ['Dotation de la Commission', r => bopK(r, ['endowment'])], ['Épargne des immigrants', r => bopK(r, ['immigrants'], ['departures'])], ['Envois des travailleurs sous contrat', r => bopK(r, [], ['remittances'])],
  ['Prêts étrangers reçus', r => bopK(r, ['loans'])], ['Prêts étrangers payés', r => bopK(r, [], ['loanPaid', 'loanInterest'])], ['Maisons et capitaux étrangers', r => bopK(r, ['investment'], ['houseProfit'])],
  ['Pénalités, garanties, attente au port', r => bopK(r, [], ['penalties', 'guarantee', 'demurrage'])], ['Missions et études à l’étranger', r => bopK(r, [], ['foreign'])],
];
function finBopHtml() {
  const Y = finPer() === 'y', C = (Y ? state.bopYears || [] : ((state.audit || {}).rows || []).filter(r => r.inK)).slice(0, 6), acc = moneyAccounts();
  let html = '<h3>Balance des paiements</h3>' + finPerTabs();
  if (!C.length) return html + note('Première balance à la fin du premier mois.');
  const cell = v => `<td class="${v < -0.5 ? 'neg' : ''}">${Math.abs(v) >= 0.5 ? fmtSigned(Math.round(v)) : '—'}</td>`, short = r => Y ? r.y : r.label.replace(/^(janv|févr|juil|sept|oct|nov|déc)\S*/, '$1.');
  const table = `<table class="grid even led"><tr><th></th>${C.map(r => `<th>${short(r)}</th>`).join('')}</tr>` + BOP_LINES.filter(([, f, keep]) => keep || C.some(r => Math.abs(f(r)) >= 0.5)).map(([l, f]) => `<tr><td>${l}</td>${C.map(r => cell(f(r))).join('')}</tr>`).join('') + `<tr class="tot"><td><b>Variation de l’or du pays</b></td>${C.map(r => cell(r.inflow - r.outflow)).join('')}</tr></table>`;
  const S = f => C.reduce((t, r) => t + f(r), 0), imp = S(r => r.outK.imports || 0), exp = S(r => r.inK.exports || 0), dot = S(r => r.inK.endowment || 0), d = S(r => r.inflow - r.outflow), over = C.length > 1 ? `Sur ces ${fmt(C.length)} ${Y ? 'années' : 'mois'}` : `Sur ${Y ? 'cette année' : 'ce mois'}`;
  const say = `<p>${over}, les exportations paient <b>${fmtP(imp > 0 ? Math.min(999, exp / imp * 100) : 100)} %</b> des importations${dot > 0.5 ? dot >= imp ? ' ; la dotation suffit à payer le tout' : `, la dotation <b>${fmtP(dot / imp * 100)} %</b>` : ''}. ${d >= 0 ? `Le pays a gagné ${fmt(Math.round(d))} d’or.` : `Le pays a perdu ${fmt(Math.round(-d))} d’or.`}</p>`;
  return html + finSplit(say + table, pieChart([['Trésor', acc.treasury], ['Entreprises publiques', (acc.enterprises || 0) + (acc.snd || 0)], ['Habitants et épargne', (acc.households || 0) + (acc.owners || 0)], ['Commerçants', acc.traders || 0], ['Sociétés privées', acc.firms || 0]], `Qui détient l’or du pays : ${fmt(Math.round(moneyTotal()))}`));
}
// Le budget par ministère : tout ce qu'il dépense dans l'année, et de quoi le ralentir
function finMinistriesHtml() {
  const V = voteNow(), B = (ledgerState().years[0] || {}).k === gameDate().getUTCFullYear() ? ledgerState().years[0].by : {}, n = v => v >= 0.5 ? fmt(Math.round(v)) : '—', extra = m => budgetKeys().filter(k => k !== 'works' && BUDGET_LINES[k].ministry === m);
  const ids = sessionMins().filter(m => ministryActive(m) || B[m]), R = ids.map(m => { const v = V && V.by[m], b = B[m] || { opex: 0, capex: 0 }, ex = extra(m);
    return { m, vo: v ? v.opex : null, so: b.opex, vi: V ? (v ? v.capex : 0) + ex.reduce((t, k) => t + (budgetVoted(k) || 0), 0) : null, si: b.capex + ex.reduce((t, k) => t + budgetSpent(k), 0), g: b.grants || 0 }; }).filter(r => r.vo || r.so >= 0.5 || r.vi || r.si >= 0.5).sort((a, b) => b.so + b.si - a.so - a.si);
  const tot = f => R.reduce((t, r) => t + (r[f] || 0), 0), Dv = V ? V.districts : null, Dg = R.reduce((t, r) => t + r.g, 0), pace = m => ministryPaused(m) ? `<small>en pause jusqu’au ${shortDate(state.pauses[m])}</small> ${button('min-resume', 'Reprendre', `data-id="${m}" class="small"`)}` : button('min-pause', 'Pause d’un mois', `data-id="${m}" class="small" title="Ses chantiers et ses versements s’arrêtent un mois, puis reprennent seuls"`);
  const left = (v, s) => v === null ? '—' : v - s < -0.5 ? `<span class="neg">${fmtSigned(Math.round(v - s))}</span>` : n(v - s);
  let html = `<h3>Budget par ministère, ${gameDate().getUTCFullYear()}</h3>` + finTile([['Voté', V ? n(tot('vo') + tot('vi') + (Dv || 0)) : 'pas encore'], ['Dépensé', n(tot('so') + tot('si') + Dg)], ['Année écoulée', `${fmtP((state.day - yearDay(gameDate().getUTCFullYear())) / 365 * 100)} %`], ['Réserve pour imprévus', V ? n(Math.max(0, V.reserve)) : '—']]);
  html += '<table class="grid even fin-min"><tr><th>Ministère</th><th>Fonctionnement voté</th><th>dépensé</th><th>Investissement voté</th><th>dépensé</th><th>Reste</th><th>Investissements</th></tr>'
    + R.map(r => `<tr><td>${goBtn(bureauName(r.m), r.m)}</td><td>${r.vo === null ? '—' : n(r.vo)}</td><td>${n(r.so)}</td><td>${r.vi === null ? '—' : n(r.vi)}</td><td>${n(r.si)}</td><td>${left(V ? (r.vo || 0) + (r.vi || 0) : null, r.so + r.si)}</td><td>${r.vi || r.si >= 0.5 || r.m === 'interior' ? pace(r.m) : ''}</td></tr>`
      + (r.m === 'interior' && (Dv || Dg >= 0.5) ? `<tr class="sub-row"><td>dont dons aux districts</td><td></td><td></td><td>${Dv === null ? '—' : n(Dv)}</td><td>${n(Dg)}</td><td>${left(Dv, Dg)}</td><td><small>suivent l’Intérieur</small></td></tr>` : '')).join('') + '</table>';
  return html + `<p class="sub">Les salaires ne se touchent pas : seul l’investissement se ralentit. ${V ? '' : 'Le premier budget se vote en octobre. '}Compté depuis le ${shortDate(Math.max(yearDay(gameDate().getUTCFullYear()), state.ledgerFrom || 0))}.</p>`;
}
// Les plafonds : trois cartes par page ; « Régler » ouvre une fenêtre
function annualCapsHtml() {
  const K = budgetKeys(), pages = Math.ceil(K.length / 3), pg = Math.min(pages - 1, ui.capPage || 0), y = gameDate().getUTCFullYear();
  const card = k => { const L = BUDGET_LINES[k], voted = budgetVoted(k), lim = budgetLimit(k), sp = budgetSpent(k), low = voted !== null && lim < voted - 0.5, bl = budgetBlocked(k);
    return `<div class="capcard${low ? ' low' : ''}"><h4>${L.name}</h4><p class="sub">Défendu par : ${goBtn(L.who, L.ministry)}</p><b class="big">${fmt(Math.round(lim))}</b><small>${voted === null ? 'pas encore voté' : low ? `baissé, sur ${fmt(Math.round(voted))} votés` : `votés pour ${y}`}</small>${bar(lim > 0 ? Math.min(1, sp / lim) : sp > 0 ? 1 : 0, `${fmtP(lim > 0 ? sp / lim * 100 : 0)} %`)}<table>${row('Dépensé', fmt(Math.round(sp)))}${row('Reste', fmt(Math.round(Math.max(0, lim - sp))))}</table><p class="sub">${bl ? `<span class="warn">${bl.charAt(0).toUpperCase() + bl.slice(1)}</span>` : `Paie ${L.what}.`}</p>${button('cap-open', 'Régler', `data-k="${k}"`)}</div>`; };
  return `<h3>Plafonds annuels, ${y}</h3><div class="capcards">${K.slice(pg * 3, pg * 3 + 3).map(card).join('')}</div>` + (pages > 1 ? `<div class="pager">${button('cap-page', '‹', `data-page="${pg - 1}" ${pg ? '' : 'disabled'}`)} page ${fmt(pg + 1)} sur ${fmt(pages)} ${button('cap-page', '›', `data-page="${pg + 1}" ${pg < pages - 1 ? '' : 'disabled'}`)}</div>` : '')
    + '<p class="sub">Un budget est une limite : ce qui n’est pas dépensé reste au Trésor.</p>';
}
// La fenêtre d'un plafond : la limite, la rallonge, et le détail
function capDialogHtml(k) {
  const L = BUDGET_LINES[k], voted = budgetVoted(k), lim = budgetLimit(k), sp = budgetSpent(k), max = Math.round(voted ?? Math.max(lim * 2, 20000)), step = max > 20000 ? 500 : 100, V = voteNow();
  let html = `<p>${L.who} : ${L.what}.</p><div class="cap-set"><label for="capRange">Limite de l’année</label><input id="capRange" type="range" min="0" max="${max}" step="${step}" value="${Math.round(lim)}" data-cap-range="${k}"><b id="capOut">${fmt(Math.round(lim))}</b></div>`
    + `<p class="sub">${voted === null ? 'Aucun budget voté : la limite se règle librement.' : `Voté : ${fmt(Math.round(voted))}. Vous baissez et remontez librement jusqu’à ce montant.`} Déjà dépensé : ${fmt(Math.round(sp))}.</p><p>${button('cap-set', 'Appliquer', `data-k="${k}" class="act"`)}</p>`;
  if (voted !== null) html += `<div class="cap-set"><label for="capMore">Demander une rallonge de</label><input id="capMore" type="number" min="100" step="500" value="${Math.max(500, Math.round(Math.max(0, budgetNeed(k)) / 500) * 500)}"> ${button('cap-more', 'Au parapheur', `data-k="${k}"`)}</div><p class="sub">La pièce dira d’où vient l’argent : la réserve pour imprévus (${fmt(Math.round(Math.max(0, V.reserve)))}), un autre budget ou une levée.</p>`;
  if (k === 'entOpex' || k === 'entCapex') { const by = k === 'entOpex' ? entCapState().by || {} : entCapexState().by || {}, amt = t => k === 'entOpex' ? (by[t] ? (by[t].advance || 0) + (by[t].topup || 0) + (by[t].subsidy || 0) : 0) : by[t] || 0, E = Object.keys(state.enterprises).filter(t => publicSites(t).some(f => !f.ruin)).sort((a, b) => amt(b) - amt(a)); const what = k === 'entOpex' ? 'opex' : 'capex';
    if (E.length) html += `<table class="grid" data-limit="8"><tr><th>Entreprise</th><th>Reçu cette année</th><th>Aide du Trésor</th></tr>${E.map(t => `<tr><td>${ENTERPRISES[t].name}</td><td>${amt(t) >= 0.5 ? fmt(Math.round(amt(t))) : '—'}</td><td>${button('ent-link', entLinked(t, what) ? 'Autorisée' : 'Coupée', `data-type="${t}" data-kind="${what}" class="small"`)}</td></tr>`).join('')}</table>`; }
  if (k === 'reserve') { const it = V && V.lines && V.lines.reserve && V.lines.reserve.items; if (it && it.length) html += `<table class="grid"><tr><th>Produit voté</th><th>Cible</th><th>Montant</th></tr>${it.map(x => `<tr><td>${GOODS[x.g].name}</td><td>${fmt(x.weeks)} semaines</td><td>${fmt(x.cost)}</td></tr>`).join('')}</table>`; }
  const H = (k === 'works' ? state.worksCapHist : k === 'entOpex' ? state.entCapHist : k === 'entCapex' ? [] : (state.capHist || {})[k]) || [];
  if (H.length) html += `<table class="grid"><tr><th>Année</th><th>Plafond</th><th>Dépensé</th></tr>${H.slice(-4).reverse().map(r => `<tr><td>${r.year}</td><td>${fmt(Math.round(r.cap))}</td><td>${fmt(Math.round(r.spent))}</td></tr>`).join('')}</table>`;
  return html + `<p class="cap-close">${button('cap-close', 'Fermer')}</p>`;
}
function openCapDialog(k) { const d = document.getElementById('capDialog'); if (!d) return; document.getElementById('capTitle').textContent = BUDGET_LINES[k].name; document.getElementById('capBody').innerHTML = capDialogHtml(k); listLimits(document.getElementById('capBody'), 'cap:' + k); if (!d.open) d.showModal(); }
// La dette, échéance par échéance
const foreignShare = b => (b.h || []).filter(x => x.w.startsWith('ext:')).reduce((t, x) => t + x.s, 0);
function finDebtHtml() {
  const G = {}, y = d => dateOf(d).getUTCFullYear(), n = v => fmt(Math.round(v));
  for (const b of state.debt.bonds) { const k = b.kind === 'crédit de trésorerie' ? 'Bons à un an' : foreignShare(b) > 0.5 ? 'Levées internationales' : 'Obligations', id = y(b.maturityDay) + '|' + k, x = G[id] = G[id] || { y: y(b.maturityDay), k, c: 0, v: 0, i: 0 }; x.c++; x.v += b.principal; x.i += b.principal * b.rate; }
  const L = Object.values(G).sort((a, b) => a.y - b.y || a.k.localeCompare(b.k)), tot = L.reduce((t, x) => t + x.v, 0), int = L.reduce((t, x) => t + x.i, 0), F = (state.loans || []).filter(x => x.monthsLeft > 0 || x.defaulted), lent = F.reduce((t, l) => t + l.principal + l.arrears, 0), gdp = gdpYear();
  let html = '<h3>Dette de l’État</h3>' + finTile([['Dette publique', n(publicDebt())], ['Face au PIB', gdp > 0 ? `${fmtP(publicDebt() / gdp * 100)} %` : '—'], ['Intérêts par an', n(int + F.reduce((t, l) => t + l.principal * l.rate, 0))], ['À rendre cette année', n(bondsDue(365))]]);
  const a = '<h3>Ce qu’il faut rendre, année par année</h3>' + (L.length ? `<table class="grid even"><tr><th>Échéance</th><th>Emprunts</th><th>À rendre</th><th>Intérêts par an</th></tr>${L.map(x => `<tr><td>${x.y} · ${x.k}</td><td>${fmt(x.c)}</td><td>${n(x.v)}</td><td>${n(x.i)}</td></tr>`).join('')}<tr class="tot"><td><b>Total</b></td><td></td><td><b>${n(tot)}</b></td><td><b>${n(int)}</b></td></tr></table>` : note('Aucune obligation.'))
    + (F.length ? `<h3>Prêts des pays</h3><table class="grid even"><tr><th>Pays</th><th>Reste dû</th><th>Taux</th><th>Par mois</th><th>État</th></tr>${F.map(l => `<tr><td title="${esc(String(guaranteeText(l.guarantee)).replace(/<[^>]+>/g, ''))}">${MARKETS[l.lender].name}</td><td>${n(l.principal)}</td><td>${fmt(l.rate * 100)} %</td><td>${n(l.monthly)}</td><td>${l.defaulted ? '<span class="warn">défaut</span>' : l.late ? `<span class="warn">${fmt(l.late)} mois de retard</span>` : 'à jour'}</td></tr>`).join('')}</table>` : '');
  const V = (state.levies || []).slice(-8).reverse(), b = '<h3>Les levées</h3>' + (V.length ? `<table class="grid even"><tr><th>Levée</th><th>Demandé</th><th>Reçu</th><th>Taux</th><th>État</th></tr>${V.map(l => `<tr><td>${shortDate(l.day)}, ${fmt(l.years)} ans${l.kind === 'intl' ? ', à l’étranger' : ''}</td><td>${n(l.amount)}</td><td>${l.status === 'open' ? '—' : n(l.got)}</td><td>${fmt(l.rate * 100)} %</td><td>${l.status === 'open' ? `ouverte jusqu’au ${shortDate(l.closes)}` : l.got >= l.amount * 0.99 ? 'remplie' : 'incomplète'}</td></tr>`).join('')}</table>` : note('Aucune levée pour l’instant.'))
    + `<p class="sub">${state.debt.open ? `Une levée paie ${fmt(levyRate(5) * 100)} % sur 5 ans, ${fmt(levyRate(10) * 100)} % sur 10 ans. Elle se décide au parapheur.` : `Les levées s’ouvrent quand l’épargne atteint ${fmt(debtOpenMonths())} mois de dépenses courantes de l’État.`}</p>`;
  return html + finSplit(a, b);
}
// ---------- L'épargne publique, lue comme une banque : bilan, compte de résultat, actifs, engagements ----------
function poolBilanHtml() {
  const L = poolLoans(), n = v => fmt(Math.round(v)), eq = poolEquity(), owed = poolOwed(), tot = poolAssets(), line = X => X.map(([l, v, b]) => row(b ? `<b>${l}</b>` : l, b ? `<b>${n(v)}</b>` : Math.abs(v) >= 0.5 ? n(v) : '—')).join('');
  const A = [['En caisse', state.debt.reserve], ['Prêts à l’État', poolBonds()], ['Prêts aux sociétés', L.firms], ['Prêts aux districts', L.districts], ['Prêts aux commerçants', L.traders]], P = [['Dépôts des habitants', Object.values(state.groups).reduce((t, g) => t + (g.savings || 0), 0)], ['Dépôts des commerçants', (state.merchants || []).reduce((t, x) => t + (x.savings || 0), 0)], ['Fonds propres', eq]];
  const floor = poolFloor(), have = state.debt.reserve;
  return '<h3>Bilan</h3>' + finTile([['Total du bilan', n(tot)], ['Fonds propres, face aux dépôts', owed > 0 ? `${fmtP(eq / owed * 100)} %` : '—', eq < POOL.equity * owed ? 'neg' : ''], ['Réserve de sécurité', `${n(Math.min(have, floor))} sur ${n(floor)}`, have < floor - 1 ? 'neg' : ''], ['Encore à prêter', n(poolFree())]])
    + `<div class="fin3 bilan"><div><h3>Actif</h3><table>${line(A)}${line([['Total', tot, 1]])}</table></div><div><h3>Passif</h3><table>${line(P)}${line([['Total', tot, 1]])}</table></div><div>${pieChart(A, 'Où est l’argent')}</div></div>`
    + `<p class="sub">Les fonds propres ne sont à aucun épargnant : ils paient les prêts perdus avant qu’on touche aux dépôts.${eq < 0 ? ' <span class="warn">Ils sont négatifs : les dépôts ne sont plus couverts en entier.</span>' : ''}</p>`;
}
function poolResultHtml() {
  const B = poolBook(), now = { ...B, ...poolShare(B), live: true }, C = [now, ...(poolState().years || [])].slice(0, 6), n = v => Math.abs(v || 0) >= 0.5 ? fmtSigned(Math.round(v)) : '—';
  const D = [['Intérêts payés par l’État', c => c.state], ['Intérêts payés par les sociétés', c => c.firms], ['Intérêts payés par les districts', c => c.districts], ['Récupéré après une faillite', c => c.recovered], ['Prêts perdus', c => -c.lost], ['<b>Bénéfice</b>', c => c.result, 1], ['Impôt sur les sociétés', c => -c.tax], ['Dividende aux épargnants', c => -c.dividend], ['<b>Réinvesti</b>', c => c.kept, 1]];
  const t = `<table class="grid even"><tr><th></th>${C.map(c => `<th>${c.live ? `${c.y}, à ce jour` : c.y}</th>`).join('')}</tr>${D.map(([l, f, b]) => `<tr${b ? ' class="tot"' : ''}><td>${l}</td>${C.map(c => `<td class="${f(c) < -0.5 ? 'neg' : ''}">${b ? `<b>${n(f(c))}</b>` : n(f(c))}</td>`).join('')}</tr>`).join('')}</table>`;
  return '<h3>Compte de résultat</h3>' + finSplit(t, `<p>Le 1er janvier, le bénéfice paie l’impôt sur les sociétés (${fmtP(state.corporateTaxRate * 100)} %). La moitié du reste va aux épargnants, l’autre moitié est réinvestie.</p><p>Sur leur dividende, les épargnants paient l’impôt sur le revenu${now.divTax >= 0.5 ? ` : environ ${fmt(Math.round(now.divTax))} cette année` : ''}.</p><p>Tant que les fonds propres font moins de ${fmtP(POOL.equity * 100)} % des dépôts, il n’y a pas de dividende : tout reste dans la caisse.</p>`, 'wide');
}
function poolAssetsHtml() {
  const n = v => fmt(Math.round(v)), R = [];
  const G = {}; for (const b of state.debt.bonds) { const v = b.principal * bondShare(b, 'pool'); if (v < 1) continue; const y = dateOf(b.maturityDay).getUTCFullYear(), k = `${b.kind === 'crédit de trésorerie' ? 'État, bons à un an' : 'État, obligations'}|${y}`, x = G[k] = G[k] || { v: 0, i: 0, y }; x.v += v; x.i += v * b.rate; }
  for (const k in G) R.push(['État', k.split('|')[0], G[k].v, G[k].i / G[k].v, G[k].y, 'à jour']);
  for (const x of state.firms || []) if (!x.closed && x.loan >= 1) R.push(['Société', x.name, x.loan, firmRate(x), x.loanPayment > 0 ? dateOf(state.day + Math.min(20000, Math.round(x.loan / x.loanPayment * 30.44))).getUTCFullYear() : '—', x.unpaidMonths > 0 || x.paymentShortfall > 0.5 ? `<span class="warn">${x.unpaidMonths > 0 ? `${fmt(x.unpaidMonths)} mois impayés` : 'mensualité incomplète'}</span>` : 'à jour']);
  for (const d of state.districts || []) for (const l of d.loans || []) if (l.bal >= 1) R.push(['District', d.name, l.bal, l.rate, dateOf(state.day + Math.round(l.left * 30.44)).getUTCFullYear(), d.arrears > 0 ? '<span class="warn">en retard</span>' : 'à jour']);
  const T = poolLoans().traders; if (T >= 1) R.push(['Commerçants', 'Avance commune', T, 0, '—', 'à jour']);
  R.sort((a, b) => b[2] - a[2]);
  return '<h3>Actifs : à qui l’argent est prêté</h3>' + (R.length ? `<table class="grid even"><tr><th>Emprunteur</th><th>Reste dû</th><th>Taux</th><th>Dernière échéance</th><th>Paiements</th></tr>${R.map(r => `<tr><td>${esc(r[1])}</td><td>${n(r[2])}</td><td>${r[3] > 0 ? `${fmt(r[3] * 100)} %` : '—'}</td><td>${r[4]}</td><td>${r[5]}</td></tr>`).join('')}</table>` : note('Aucun prêt.')) + `<p>En caisse : <b>${n(state.debt.reserve)}</b>. Total prêté : <b>${n(R.reduce((t, r) => t + r[2], 0))}</b>.</p>`;
}
function poolDebtsHtml() {
  const n = v => fmt(Math.round(v)), owed = poolOwed(), G = Object.entries(state.groups).filter(([, g]) => g.savings >= 1).sort((a, b) => b[1].savings - a[1].savings), M = (state.merchants || []).reduce((t, x) => t + (x.savings || 0), 0), pops = g => Math.max(1, Math.round(g.n ?? g.pop ?? 0));
  const rows = [...G.map(([k, g]) => [GROUPS[k] || k, g.savings, pops(g)]), ...(M >= 1 ? [['Commerçants', M, (state.merchants || []).filter(x => x.savings >= 1).length]] : [])], floor = poolFloor(), have = state.debt.reserve;
  const a = `<table class="grid even"><tr><th>Épargnants</th><th>Dépôts</th><th>Part</th></tr>${rows.map(r => `<tr><td>${r[0]}</td><td>${n(r[1])}</td><td>${fmtP(owed > 0 ? r[1] / owed * 100 : 0)} %</td></tr>`).join('')}<tr class="tot"><td><b>Total dû</b></td><td><b>${n(owed)}</b></td><td></td></tr></table>`;
  const b = `<h3>Ce qu’il faut pouvoir rendre</h3><table>${row('Réserve de sécurité demandée', `${n(floor)} <small>${fmt(poolMonths())} mois de revenu</small>`)}${row('En caisse', n(have))}${row('Encore à prêter', n(poolFree()))}${row('dont l’État peut prendre', n(poolStateRoom()))}</table>${bar(floor > 0 ? Math.min(1, have / floor) : 1, `${fmtP(floor > 0 ? Math.min(999, have / floor * 100) : 100)} % de la réserve`)}<p class="sub">La réserve de sécurité et l’ordre des emprunteurs se fixent par la ${goBtn('Loi sur les finances et la dette', 'council', undefined, undefined, 'Lois')}.</p>`;
  return '<h3>Engagements : ce que l’épargne doit</h3>' + finSplit(a, b);
}
// Commerce › Contrats : les pénalités à suivre
function penaltiesHtml() {
  const pen = state.contracts.filter(c => c.penalties);
  return '<h3>Pénalités commerciales</h3>' + (pen.length ? '<table class="grid even"><tr><th>Contrat</th><th>Dernier mois</th><th>Depuis la signature</th></tr>' + pen.map(c => `<tr><td>${MARKETS[c.partner].name} · ${GOODS[c.good].name.toLowerCase()}</td><td>${fmt(Math.round(c.lastPenalty || 0))}</td><td>${fmt(Math.round(c.penalties))}</td></tr>`).join('') + '</table>' : note('Aucune pénalité : tous les contrats sont livrés.'));
}
// Ce que la vue des Finances garde pour d'autres pages : les taux, l'indice des prix (lu à l'Économie)
function financeSummary() {
  return priceIndexHtml() + `<h3>Taux et droits</h3><div class="form">Impôt sur les revenus <input type="number" min="0" max="${fmt(taxMax() * 100)}" step="1" value="${Math.round(state.taxRate * 100)}" data-rate="income" class="small"> % · Douane à l’importation <input type="number" min="0" max="${fmt(customsMax() * 100)}" step="1" value="${Math.round(customsRate() * 100)}" data-rate="customs" class="small"> % · Impôt sur les sociétés <input type="number" min="0" max="50" step="1" value="${Math.round(state.corporateTaxRate * 100)}" data-rate="corporate" class="small"> %</div>`;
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
  ui.project = null; ui.enterprise = null; ui.cellView = null;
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

// Politique du capital des entreprises publiques (Finances) : dividende, réserve de sécurité, agrandissements automatiques
// Doctrine industrielle (choix fondateur de l'Économie) : qui décide pour les entreprises publiques
function doctrineLine() {
  const d = fxS('entDoctrine'), F = (state.foundings || {}).economy;
  const txt = d === 'etat' ? 'État entrepreneur. Vous choisissez où bâtir les nouveaux sites et quand les agrandir ; vous réglez l’emploi de chaque site à votre guise (fixe par défaut, ou automatique au-dessus d’un plancher). Les entreprises ne bâtissent rien d’elles-mêmes.'
    : d === 'mixte' ? 'mixte. Sur leurs bénéfices, les entreprises montent leurs sites de niveau, et bâtissent un site neuf là où elles le choisissent quand tous leurs sites sont à leur niveau maximal ; elles embauchent selon leurs ventes, sans descendre sous le plancher que vous fixez à chaque site (au plus la moitié de son effectif maximal). Vous pouvez bâtir de nouveaux sites, pas les agrandir, et vous n’imposez pas leur effectif.'
    : d === 'privee' ? 'initiative privée. Les sites publics ne grandissent plus et leurs effectifs suivent les ventes ; le privé prend le relais.'
    : `${F && F.done ? 'celle d’origine (partie commencée avant la v3)' : 'pas encore choisie (cérémonie de l’Économie)'}. Les entreprises embauchent selon leurs ventes et s’agrandissent par niveaux sur leurs bénéfices.`;
  const E = entCapState(), cap = E.cap || entCapAmount();
  return `<p><b>Doctrine industrielle</b> : ${txt}</p><p>Garde-fous, quelle que soit la doctrine : une entreprise en perte complète depuis 6 mois ouvre un dossier (subventionner, réduire, reporter), et le budget voté en octobre borne les subventions (${fmt(E.spent)} versés sur ${fmt(cap)} en ${E.year}). ${goBtn('Plafonds annuels', 'finance', 'Budget', ENT_CAP_PAGE)}</p>`;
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
