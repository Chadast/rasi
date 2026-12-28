'use strict';
// Rasi – interface : Finances (résumé, trésorerie, recettes, dépenses, budget par ministère, plafonds, balance, dette, épargne populaire, défaut du Trésor), ventes, PIB.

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
const LEDGER_IN = [['Impôt sur les revenus', 'tax'], ['Douane', 'customs'], ['Droits de quai', 'quay'], ['Droits à l’exportation', 'exportDuty'], ['Dividendes des entreprises publiques', 'dividends'], ['Impôt sur les sociétés', 'corporateTax'], ['Loyers, écoles et charroi facturés', 'stateSales'], ['Ventes et parts de l’État', 'others'], ['Dotation de la Commission', 'endowment']];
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
  const say = side === 'in' ? `<p>La Commission apporte <b>${fmtP(sum > 0 ? dot / sum * 100 : 0)} %</b> des recettes affichées. Les taux se règlent à la page ${goBtn('Taux et droits', 'finance', 'Fiscalité et douanes')}.</p>` : `<p>Le détail par ministère : ${goBtn('Par ministère', 'finance', 'Budget', 'Par ministère')}. Ce qu’il reste à chaque compte : ${goBtn('Comptes du Trésor', 'finance', 'Comptes du Trésor')}.</p>`;
  return html + finSplit(table + `<p class="sub">${finPer() === 'y' ? 'L’année en cours s’arrête à aujourd’hui.' : 'Le mois en cours s’arrête à aujourd’hui.'}</p>`, pieChart(D.map(([l, k]) => [l, C.reduce((t, r) => t + ledgerV(r, side, k), 0)]), C.length > 1 ? `${side === 'in' ? 'Recettes par source' : 'Dépenses par poste'}, ${finHead(C[C.length - 1])} à ${finHead(one)}` : finHead(one)) + say);
}
// L'année exécutée (27 décembre 2026, demande de l'auteur) : tout le budget d'une année sur un écran : d'où vient l'argent, où il va, et ce que chaque ministère a fait de son vote
function finYearHtml() {
  const Y = ledgerState().years; if (!Y.length) return '<h3>Année exécutée</h3>' + note('Le détail commence à la fin de la première semaine.');
  const r = Y.find(x => String(x.k) === String(ui.yearSee)) || Y[0], live = r.k === gameDate().getUTCFullYear(), V = r.vote || null, n = v => Math.abs(v) >= 0.5 ? fmt(Math.round(v)) : '—', part = (a, b) => b > 0 ? `${fmtP(a / b * 100)} %` : '';
  const sum = (side, D) => D.map(([l, k]) => [l, ledgerV(r, side, k), k]).filter(x => Math.abs(x[1]) >= 0.5).sort((a, b) => b[1] - a[1]), I = sum('in', LEDGER_IN), O = sum('out', LEDGER_OUT), A = I.reduce((t, x) => t + x[1], 0), S = O.reduce((t, x) => t + x[1], 0), rep = O.reduce((t, x) => t + (x[2].includes && x[2].includes('repay') ? r.out.repay || 0 : 0), 0);
  const bars = (L, tot, cls) => { const top = Math.max(1, ...L.map(x => x[1])); return `<div class="yb ${cls}">${L.map(([l, v]) => `<div><span>${l}</span><b>${n(v)}</b><i><u style="width:${(Math.max(0, v) / top * 100).toFixed(1)}%"></u></i><small>${part(v, tot)}</small></div>`).join('')}</div>`; };
  const extra = m => budgetKeys().filter(k => k !== 'works' && BUDGET_LINES[k].ministry === m), ids = [...new Set([...Object.keys(r.by), ...(V ? Object.keys(V.by) : [])])];
  const R = ids.map(m => { const b = r.by[m] || {}, v = V && V.by[m] || {}, ex = extra(m); return { m, s: (b.opex || 0) + (b.capex || 0) + (b.grants || 0) + ex.reduce((t, k) => t + ((r.spent || {})[k] || 0), 0), v: V ? (v.opex || 0) + (v.capex || 0) + (m === 'interior' ? V.districts || 0 : 0) + ex.reduce((t, k) => t + (V.lines[k] || 0), 0) : 0 }; }).filter(x => x.s >= 0.5 || x.v >= 0.5).sort((a, b) => Math.max(b.v, b.s) - Math.max(a.v, a.s));
  const vt = R.reduce((t, x) => t + x.v, 0), st = R.reduce((t, x) => t + x.s, 0), gone = live ? Math.min(1, (state.day - yearDay(r.k)) / 365) : 1;
  const mins = `<table class="grid even free ybm" data-limit="15"><tr><th>Ministère</th><th>Voté</th><th>Dépensé</th><th></th><th></th></tr>${R.map(x => `<tr><td>${goBtn(bureauName(x.m), x.m)}</td><td>${n(x.v)}</td><td>${n(x.s)}</td><td class="bul"><i><u class="${x.v > 0 && x.s > x.v * 1.02 ? 'over' : ''}" style="width:${x.v > 0 ? Math.min(100, x.s / x.v * 100).toFixed(1) : x.s > 0 ? 100 : 0}%"></u></i></td><td>${x.v > 0 ? part(x.s, x.v) : V ? 'non voté' : '—'}</td></tr>`).join('')}<tr class="tot"><td><b>Total</b></td><td><b>${n(vt)}</b></td><td><b>${n(st)}</b></td><td></td><td>${part(st, vt)}</td></tr></table>`;
  const plan = V && V.own !== null ? `<table class="grid even free"><tr><th></th><th>Prévu</th><th>Reçu</th></tr>${[['Recettes propres', V.own, A - (r.in.endowment || 0)], ['Dotation', V.endowment, r.in.endowment || 0], ['Emprunt', V.borrow, r.borrowed]].map(([l, a, b]) => `<tr><td>${l}</td><td>${n(a)}</td><td>${n(b)}</td></tr>`).join('')}</table>` : '';
  const tabs = `<p class="gdp-tabs">${Y.slice(0, 8).map(x => `<button data-action="eco-set" data-k="yearSee" data-v="${x.k}" class="${x === r ? 'active' : ''}">${x.k}</button>`).join(' ')}</p>`;
  return `<h3>Budget exécuté, ${r.k}${live ? `, au ${shortDate(state.day)}` : ''}</h3>${tabs}` + finTile([['Encaissé', n(A)], ['Dépensé', n(S)], ['Solde', fmtSigned(Math.round(A - S)), A - S < 0 ? 'neg' : 'pos'], ['Emprunté', n(r.borrowed)], ...(typeof r.cash0 === 'number' ? [['Caisse au départ', fmt(Math.round(r.cash0))]] : []), [live ? 'Caisse aujourd’hui' : 'Caisse à la fin', typeof r.cash1 === 'number' ? fmt(Math.round(r.cash1)) : '—'], ['Budget voté dépensé', vt > 0 ? part(st, vt) : 'pas de vote']])
    + `<div class="fin3 yx"><div><h3>D’où vient l’argent</h3>${bars(I, A, 'in')}${plan}</div><div><h3>Où il va</h3>${bars(O, S, 'out')}</div><div><h3>Voté et dépensé</h3>${mins}${live ? `<p class="sub">${fmtP(gone * 100)} % de l’année est passée.</p>` : ''}</div></div>`;
}
// Le Résumé : cinq chiffres de même taille, puis les flux, les stocks et le budget du ministère côte à côte
function finSummaryHtml() {
  const a = weeklyAccounts(), m = WEEKS_PER_MONTH, cf = cashFlow4w(), y = gdpYear(), debt = publicDebt(), aut = autonomyMonths(), s = v => `<span class="${v < -0.5 ? 'neg' : ''}">${fmtSigned(Math.round(v))}</span>`, pct = v => y > 0 ? `${fmtP(v / y * 100)} % du PIB` : '—';
  const entCash = Object.values(state.enterprises).reduce((t, e) => t + e.cash, 0) + state.snd.cash + (state.snt ? state.snt.cash : 0), cap = topProjects().filter(p => p.ministry === 'finance' && statePaid(p));
  let html = finTile([['Trésorerie', fmt(Math.round(state.treasury)), state.treasury < 0 ? 'neg' : ''], ['Solde courant par mois', fmtSigned(Math.round(currentBalance())), currentBalance() < 0 ? 'neg' : 'pos'], ['Dette publique', fmt(Math.round(debt))], ['Autonomie', autonomyText(aut), aut < 6 ? 'neg' : ''], ['PIB sur 12 mois', fmt(Math.round(y))]]);
  const flux = '<h3>Les flux, par mois</h3><table>' + row('Recettes propres', fmt(Math.round(a.own * m))) + row('Dotation de la Commission', fmt(Math.round(a.endowment * m))) + row('Dépenses courantes', s(-(a.opex + a.interest + a.penalties + a.loanPaid) * m)) + row('<b>Solde courant</b>', `<b>${s(currentBalance())}</b>`) + row('Investissements', s(-capexMonth())) + row('<b>Besoin de financement</b>', `<b>${s(financingNeed())}</b>`) + row('Emprunts', fmtSigned(Math.round(cf.borrowed))) + row('Caisse, sur 4 semaines', s(cf.flow)) + '</table>';
  const stock = '<h3>Les stocks, aujourd’hui</h3><table>' + row('Trésorerie', fmt(Math.round(state.treasury))) + row('Caisses des entreprises publiques', fmt(Math.round(entCash))) + (state.reserve && state.reserve.agency ? row(goBtn('Réserve stratégique', 'commerce', 'Stocks de l’État', 'Réserve stratégique'), fmt(Math.round(reserveValue()))) : '') + row('Dette publique', `${fmt(Math.round(debt))} <small>${pct(debt)}</small>`) + row('Dépenses publiques sur 12 mois', `${fmt(Math.round(publicSpendingYear()))} <small>${pct(publicSpendingYear())}</small>`) + row(goBtn('Épargne populaire', 'finance', 'Épargne populaire'), `${fmt(Math.round(poolFree()))} <small>à prêter</small>`)
    + (state.arrears > 0.5 ? row('Salaires en retard', `<span class="warn">${fmt(Math.round(state.arrears))}</span>`) : '') + (state.penaltiesDue > 0.5 ? row('Pénalités dues', `<span class="warn">${fmt(Math.round(state.penaltiesDue))}</span>`) : '') + '</table>';
  const own = '<h3>Le ministère</h3><table>' + row('Fonctionnement par mois', fmt(Math.round(opexRunning('finance')))) + row('Payé', `${fmtP(funded('finance') * 100)} % du besoin`) + row('Confiance du ministre', `<span title="${esc(trustWhy('finance'))}">${trustWord('finance')}</span>`) + row('Chantiers', cap.length ? goBtn(`${fmt(cap.length)} porté${cap.length > 1 ? 's' : ''}`, 'construction', null, null, 'Projets', 'm:finance') : 'aucun') + row('Tous les ministères', goBtn('Budget par ministère', 'finance', 'Budget', 'Par ministère')) + '</table>';
  return html + `<div class="fin3"><div>${flux}</div><div>${stock}</div><div>${own}</div></div>`;
}
// Les comptes du Trésor (28 décembre 2026) : une ligne par compte et par enveloppe, reçu, payé, en caisse, engagé, libre ; au clic, ce qui est engagé, projet par projet ; à droite, le virement
const tresLastShare = () => { const T = tresState(), L = T.m.slice(0, 3), v = Object.fromEntries(tresKeys().map(k => [k, L.reduce((t, m) => t + Math.max(0, m.in[k] || 0), 0)])), all = Object.values(v).reduce((t, x) => t + x, 0); return Object.fromEntries(tresKeys().map(k => [k, all > 0 ? Math.round(v[k] / all * 100) : 20])); };
function tresLines() {
  const T = tresSync(), y = gameDate().getUTCFullYear(), M = T.m.filter(m => Math.floor(m.k / 100) === y), yr = (f, k) => M.reduce((t, m) => t + ((m[f] || {})[k] || 0), 0), V = voteNow(), sum = L => L.reduce((t, x) => t + x[1], 0);
  const run = k => { const due = tresDue(k); return { k, voted: null, got: yr('in', k), paid: yr('out', k), cash: T.B[k], due: sum(due), more: 0 }; };
  const env = k => { const got = T.got[k], voted = V ? envTarget(k) : null; return { k, env: true, voted, got, paid: T.paid[k] + (T.w[k] || 0), cash: envNow(T, k), due: sum(envDue(k)), more: V ? Math.max(0, voted - got) : 0 }; };
  const E = envKeys().map(env), free = Math.max(0, envFree(T)), paid = yr('out', 'invest') - E.reduce((t, x) => t + x.paid, 0);
  return { run: TRES.run.map(run), env: E, free: { k: 'free', env: true, voted: V ? V.reserve || 0 : null, got: null, paid: Math.max(0, paid), cash: free, due: 0, more: 0 }, spare: { ...run('imprevu') } };
}
function tresPageHtml() {
  const T = tresSync(), goal = tresTarget(), V = voteNow(), X = tresLines(), all = [...X.run, ...X.env, X.free, X.spare, { k: 'reserve*' }], n = v => v === null || v === undefined ? '—' : Math.abs(v) >= 0.5 ? fmt(Math.round(v)) : '—', y = gameDate().getUTCFullYear();
  const com = X.env.reduce((t, r) => t + r.due, 0), left = r => !r.env ? Math.max(0, r.cash - r.due) : V ? r.cash + r.more - r.due : r.k === 'free' ? r.cash - com : 0, /* avant le vote, l'argent est commun : tout l'engagé se prend dessus */ pick = all.find(r => r.k === ui.tresRow) || X.env[0];
  const head = finTile([['En caisse', fmt(Math.round(state.treasury)), state.treasury < 1 ? 'neg' : ''], ['Investissement', fmt(Math.round(T.B.invest)), T.B.invest < 0 ? 'neg' : ''], ['Déjà engagé', n(X.env.reduce((t, r) => t + r.due, 0))], ['Non affecté', n(X.free.cash)], ['Réserve d’un mois', `pleine à ${fmtP(goal > 0 ? Math.min(100, T.reserve / goal * 100) : 100)} %`, T.reserve < goal * 0.85 ? 'neg' : 'pos'], ['La caisse tient', autonomyText(autonomyMonths()), autonomyMonths() < 6 ? 'neg' : '']]);
  const tr = r => `<tr class="${r === pick ? 'sel' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="tresRow" data-v="${r.k}">${tresName(r.k)}</a></td><td>${n(r.voted)}</td><td>${n(r.got)}</td><td>${n(r.paid)}</td><td>${n(r.cash)}</td><td>${n(r.due)}</td><td class="${left(r) < -0.5 ? 'neg' : ''}"><b>${Math.abs(left(r)) < 0.5 ? '—' : left(r) < 0 ? fmtSigned(Math.round(left(r))) : fmt(Math.round(left(r)))}</b></td></tr>`;
  const sep = t => `<tr class="tres-sep"><th colspan="7">${t}</th></tr>`;
  const table = `<table class="grid even free" data-limit="30"><tr><th>Compte</th><th>${V ? `Voté ${y}` : 'Voté'}</th><th>Reçu</th><th>Payé</th><th>En caisse</th><th>Engagé</th><th>Libre</th></tr>${sep('Dépenses courantes')}${X.run.map(tr).join('')}${sep('Investissement')}${X.env.map(tr).join('')}${tr(X.free)}${sep('Au cas où')}${tr(X.spare)}<tr class="${pick.k === 'reserve*' ? 'sel' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="tresRow" data-v="reserve*">Réserve d’un mois</a></td><td>—</td><td>—</td><td>—</td><td>${n(T.reserve)}</td><td>—</td><td>—</td></tr></table>`
    + `<p class="sub">Depuis le 1er janvier ${y}. ${V ? 'Libre : ce qui est en caisse, plus ce qui reste à recevoir du budget voté, moins ce qui est engagé. L’argent entre dans les enveloppes à mesure des recettes.' : 'Aucun budget voté : tout l’Investissement est commun, chacun y prend.'}</p>`;
  // À droite, le compte choisi : ce qu'il a payé, ce qu'il doit encore, et le virement
  const run = !pick.env, M = T.m[0] || { in: {}, out: {}, d: {} }, W = T.m[1] || { in: {}, out: {}, d: {} }, tab = ui.tresTab || 'paid', lab = ([l, , id]) => id ? `<a href="#" class="lk" data-action="open-project" data-id="${id}">${cutName(l, 44)}</a>` : esc(l), none = '<p>Rien pour l’instant.</p>';
  const byMonth = k => { const Y = {}, y1 = T.m.filter(m => Math.floor(m.k / 100) === y); for (const m of y1) for (const l in (m.d || {})[k] || {}) Y[l] = (Y[l] || 0) + m.d[k][l]; const L = Object.entries(Y).filter(([, v]) => Math.abs(v) >= 0.5).sort((a, b) => b[1] - a[1]); return L.length ? `<table class="grid even free" data-limit="9"><tr><th>Payé</th><th>Ce mois</th><th>Depuis janvier</th></tr>${L.map(([l, v]) => `<tr><td>${l}</td><td>${n(((M.d || {})[k] || {})[l] || 0)}</td><td>${n(v)}</td></tr>`).join('')}</table>` : none; };
  const list = (L, h) => L.length ? `<table class="grid even free" data-limit="9"><tr><th>${h}</th><th>Montant</th></tr>${L.map(x => `<tr><td>${lab(x)}</td><td>${n(x[1])}</td></tr>`).join('')}</table>` : none;
  const paid = pick.k === 'reserve*' ? `<p>Un mois de dépenses courantes, en moyenne sur deux ans : ${n(goal)}. Elle paie les salaires quand un compte courant est à sec, et se refait le dernier jour du mois.</p>` : ENV[pick.k] ? list(envPaid(pick.k), 'Payé depuis janvier') : pick.k === 'free' ? `<p class="sub">Tout le compte Investissement :</p>${byMonth('invest')}` : byMonth(pick.k);
  const owe = ENV[pick.k] ? list(envDue(pick.k), 'Engagé, pas encore payé') : run && pick.k !== 'reserve*' ? list(tresDue(pick.k), 'À payer d’ici la fin du mois') : none;
  const flow = run && pick.k !== 'reserve*' ? `<table class="grid even free"><tr><th></th><th>Ce mois</th><th>Le mois d’avant</th></tr><tr><td>Entré</td><td>${n(M.in[pick.k])}</td><td>${n(W.in[pick.k])}</td></tr><tr><td>Sorti</td><td>${n(M.out[pick.k])}</td><td>${n(W.out[pick.k])}</td></tr></table>` : '';
  const from = [['free', tresName('free')], ...envKeys().map(k => [k, ENV[k].name]), ...TRES.run.map(k => [k, TRES.names[k]]), ['imprevu', TRES.names.imprevu]], opt = (id, xs, on) => `<select id="${id}">${xs.map(([v, l]) => `<option value="${v}" ${v === on ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const move = `<p class="tres-move"><span>De</span> ${opt('tresFrom', from, 'free')}</p><p class="tres-move"><span>à</span> ${opt('tresTo', [...from, ['reserve*', 'Réserve d’un mois']], pick.k === 'free' ? 'works' : pick.k)}</p><p class="tres-move"><input id="tresSum" type="number" min="1" step="1000" value="10000"> ${button('tres-move', 'Virer')} <small>tout de suite, et pour de bon</small></p>${T.log.length ? `<table>${T.log.slice(0, 2).map(x => `<tr><td style="white-space:nowrap">${shortDate(x.day)}</td><td class="txt">${x.text}</td></tr>`).join('')}</table>` : ''}`;
  const S = T.share, L = tresLastShare(), K = tresKeys(), tot = S ? K.reduce((t, k) => t + S[k], 0) || 1 : 1;
  const share = `<h3>Partage des recettes</h3><div class="tres-share">${K.map(k => `<span>${TRES.names[k]} <b>${fmtP(S ? S[k] / tot * 100 : L[k])} %</b>${S ? `<input type="range" min="0" max="100" step="1" value="${S[k]}" data-tres="${k}">` : ''}</span>`).join('')}</div><p class="sub">${S ? 'Vous fixez la part de chaque compte. ' : 'Les Finances servent d’abord les comptes courants, puis la réserve ; le reste va à l’Investissement. '}${button(S ? 'tres-auto' : 'tres-own', S ? 'Laisser les Finances partager' : 'Régler moi-même', 'class="small"')}</p>`;
  const what = pick.k === 'reserve*' ? 'L’argent toujours de côté' : ENV[pick.k] ? ENV[pick.k].pays : pick.k === 'free' ? 'Les achats décidés au coup par coup, et les imprévus du budget' : TRES.pays[pick.k];
  const side = `<h3>${tresName(pick.k)}</h3><p class="sub">${what}.</p><p class="gdp-tabs">${[['paid', 'Payé'], ['due', 'Engagé'], ['move', 'Virement']].map(([k, l]) => `<button data-action="eco-set" data-k="tresTab" data-v="${k}" class="${tab === k ? 'active' : ''}">${l}</button>`).join(' ')}</p>${tab === 'move' ? move : tab === 'due' ? owe : flow + paid}`;
  return head + finSplit(table + share, side, 'wide');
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
  ['Pénalités, garanties, attente au port', r => bopK(r, [], ['penalties', 'guarantee', 'demurrage'])], ['Missions et études à l’étranger', r => bopK(r, [], ['foreign'])], ['Fusils et pillages', r => bopK(r, [], ['arms', 'raids'])],
];
function finBopHtml() {
  const Y = finPer() === 'y', C = (Y ? state.bopYears || [] : ((state.audit || {}).rows || []).filter(r => r.inK)).slice(0, 6), acc = moneyAccounts();
  let html = '<h3>Balance des paiements</h3>' + finPerTabs();
  if (!C.length) return html + note('Première balance à la fin du premier mois.');
  const cell = v => `<td class="${v < -0.5 ? 'neg' : ''}">${Math.abs(v) >= 0.5 ? fmtSigned(Math.round(v)) : '—'}</td>`, short = r => Y ? r.y : r.label.replace(/^(janv|févr|juil|sept|oct|nov|déc)\S*/, '$1.');
  const table = `<table class="grid even led"><tr><th></th>${C.map(r => `<th>${short(r)}</th>`).join('')}</tr>` + BOP_LINES.filter(([, f, keep]) => keep || C.some(r => Math.abs(f(r)) >= 0.5)).map(([l, f]) => `<tr><td>${l}</td>${C.map(r => cell(f(r))).join('')}</tr>`).join('') + `<tr class="tot"><td><b>Variation de l’or du pays</b></td>${C.map(r => cell(r.inflow - r.outflow)).join('')}</tr></table>`;
  const S = f => C.reduce((t, r) => t + f(r), 0), imp = S(r => r.outK.imports || 0), exp = S(r => r.inK.exports || 0), dot = S(r => r.inK.endowment || 0), d = S(r => r.inflow - r.outflow), over = C.length > 1 ? `Sur ces ${fmt(C.length)} ${Y ? 'années' : 'mois'}` : `Sur ${Y ? 'cette année' : 'ce mois'}`;
  const say = `<p>${over}, les exportations paient <b>${fmtP(imp > 0 ? Math.min(999, exp / imp * 100) : 100)} %</b> des importations${dot > 0.5 ? dot >= imp ? ' ; la dotation suffit à payer le tout' : `, la dotation <b>${fmtP(dot / imp * 100)} %</b>` : ''}. ${d >= 0 ? `Le pays a gagné ${fmt(Math.round(d))} d’or.` : `Le pays a perdu ${fmt(Math.round(-d))} d’or.`}</p>`;
  return html + finSplit(say + table, pieChart([['Trésor', acc.treasury], ['Entreprises publiques', (acc.enterprises || 0) + (acc.snd || 0)], ['Habitants et épargne', (acc.households || 0) + (acc.owners || 0)], ['Commerçants', acc.traders || 0], ['Sociétés privées', acc.firms || 0]], `Or du pays, par détenteur : ${fmt(Math.round(moneyTotal()))}`));
}
// Le budget par ministère : tout ce qu'il dépense dans l'année, et de quoi le ralentir
function finMinistriesHtml() {
  const V = voteNow(), B = (ledgerState().years[0] || {}).k === gameDate().getUTCFullYear() ? ledgerState().years[0].by : {}, n = v => v >= 0.5 ? fmt(Math.round(v)) : '—', extra = m => budgetKeys().filter(k => k !== 'works' && BUDGET_LINES[k].ministry === m);
  const ids = sessionMins().filter(m => ministryActive(m) || B[m]), R = ids.map(m => { const v = V && V.by[m], b = B[m] || { opex: 0, capex: 0 }, ex = extra(m);
    return { m, vo: v ? v.opex : null, so: b.opex, vi: V ? (v ? v.capex : 0) + ex.reduce((t, k) => t + (budgetVoted(k) || 0), 0) : null, si: b.capex + ex.reduce((t, k) => t + budgetSpent(k), 0), g: b.grants || 0 }; }).filter(r => r.vo || r.so >= 0.5 || r.vi || r.si >= 0.5).sort((a, b) => b.so + b.si - a.so - a.si);
  const tot = f => R.reduce((t, r) => t + (r[f] || 0), 0), Dv = V ? V.districts : null, Dg = R.reduce((t, r) => t + r.g, 0), pace = m => ministryPaused(m) ? `<small>en pause jusqu’au ${shortDate(state.pauses[m])}</small> ${button('min-resume', 'Reprendre', `data-id="${m}" class="small"`)}` : button('min-pause', 'Pause d’un mois', `data-id="${m}" class="small" title="Ses chantiers et ses versements s’arrêtent un mois, puis reprennent seuls"`);
  const left = (v, s) => v === null ? '—' : v - s < -0.5 ? `<span class="neg">${fmtSigned(Math.round(v - s))}</span>` : n(v - s);
  let html = `<h3>Budget par ministère, ${gameDate().getUTCFullYear()}</h3>` + finTile([['Voté', V ? n(tot('vo') + tot('vi') + (Dv || 0)) : 'pas encore'], ['Dépensé', n(tot('so') + tot('si') + Dg)], ['Année écoulée', `${fmtP((state.day - yearDay(gameDate().getUTCFullYear())) / 365 * 100)} %`], ['Réserve pour imprévus', V ? n(Math.max(0, V.reserve)) : '—']]);
  html += '<table class="grid even fin-min"><tr><th>Ministère</th><th>Fonctionnement voté</th><th>dépensé</th><th>Investissement voté</th><th>dépensé</th><th>Reste</th><th>Personnel</th><th>Investissements</th></tr>'
    + R.map(r => `<tr><td>${goBtn(bureauName(r.m), r.m)}</td><td>${r.vo === null ? '—' : n(r.vo)}</td><td>${n(r.so)}</td><td>${r.vi === null ? '—' : n(r.vi)}</td><td>${n(r.si)}</td><td>${left(V ? (r.vo || 0) + (r.vi || 0) : null, r.so + r.si)}</td><td>${founded(r.m) && MINISTRIES[r.m] ? `${fmtP(crewHere(r.m) * 100)} %` : '—'}</td><td>${r.vi || r.si >= 0.5 || r.m === 'interior' ? pace(r.m) : ''}</td></tr>`
      + (r.m === 'interior' && (Dv || Dg >= 0.5) ? `<tr class="sub-row"><td>dont dons aux districts</td><td></td><td></td><td>${Dv === null ? '—' : n(Dv)}</td><td>${n(Dg)}</td><td>${left(Dv, Dg)}</td><td></td><td><small>suivent l’Intérieur</small></td></tr>` : '')).join('') + '</table>';
  return html + `<p class="sub">On embauche à la ${goBtn('Fonction publique', 'finance', 'Fonction publique')}. Les salaires ne se touchent pas : seul l’investissement se ralentit. ${V ? '' : 'Le premier budget se vote en octobre. '}Compté depuis le ${shortDate(Math.max(yearDay(gameDate().getUTCFullYear()), state.ledgerFrom || 0))}.</p>`;
}
// Le personnel des ministères : présent et nécessaire, par compétence ; c'est ici, et ici seulement, qu'on embauche (24 décembre 2026)
function crewHere(m) { const c = crewOf(m), t = crewTarget(m), all = QS.reduce((s, q) => s + t[q], 0); return all > 0 ? QS.reduce((s, q) => s + Math.min(c[q] || 0, t[q]), 0) / all : 1; }
function civilServiceHtml() {
  const G = ['D', 'T', 'Q', 'N'], M = Object.keys(MINISTRY_OPEX).filter(m => founded(m) && MINISTRIES[m]).sort((a, b) => crewHere(a) - crewHere(b)), sum = (f, q) => M.reduce((t, m) => t + (f(m)[q] || 0), 0), pay = M.reduce((t, m) => t + crewCost(crewOf(m)), 0);
  if (!M.length) return '<h3>Fonction publique</h3>' + note('Aucun ministère n’est encore fondé.');
  const cell = (c, t) => `<td class="${(c || 0) < t ? 'neg' : ''}">${fmtP(c || 0)} sur ${fmtP(t)}</td>`, have = M.reduce((t, m) => t + QS.reduce((s, q) => s + Math.min(crewOf(m)[q] || 0, crewTarget(m)[q]), 0), 0), want = M.reduce((t, m) => t + QS.reduce((s, q) => s + crewTarget(m)[q], 0), 0);
  return '<h3>Personnel des ministères</h3>' + finTile([['En poste', `${fmtP(have)} sur ${fmtP(want)}`, have < want * 0.8 ? 'neg' : ''], ['Rempli', `${fmtP(want > 0 ? have / want * 100 : 100)} %`], ['Paie par mois', eN(pay)], ...G.map(q => [`${QUALIFICATIONS[q]}, sans poste`, fmtP(Math.floor(freeActives(q) + 1e-6))])])
    + `<table class="grid even free" data-limit="17"><tr><th>Ministère</th><th>Diplômés (D)</th><th>Techniciens (T)</th><th>Qualifiés (Q)</th><th>Manœuvres (N)</th><th>Rempli</th><th>Paie par mois</th><th></th></tr>${M.map(m => { const c = crewOf(m), t = crewTarget(m), nx = crewNext(m), why = nx && crewWhy(nx), txt = nx && Object.entries(nx).map(([q, n]) => `${fmtP(n)} ${q}`).join(' et '); return `<tr><td>${goBtn(bureauName(m), m)}</td>${G.map(q => cell(c[q], t[q])).join('')}<td>${fmtP(crewHere(m) * 100)} %</td><td>${eN(crewCost(c))}</td><td>${nx ? button('crew-hire', `Embaucher ${txt}, ${eN(crewCost(nx))} par mois`, `data-id="${m}" class="small" ${why ? `disabled title="${esc(why)}"` : `title="${eN(crewCost(nx))} de plus par mois"`}`) : 'au complet'}</td></tr>`; }).join('')}<tr class="tot"><td><b>Tous</b></td>${G.map(q => `<td>${fmtP(sum(crewOf, q))} sur ${fmtP(sum(crewTarget, q))}</td>`).join('')}<td></td><td>${eN(pay)}</td><td></td></tr></table><p class="sub">Un ministère sans son monde écrit ses notes plus tard. Chaque octobre, il demande un ou deux bureaux de plus ; si le budget les vote, ils arrivent en janvier. ${lawsLink('Loi sur la fonction publique')}</p>`;
}
// L'endettement public (28 décembre 2026) : qui emprunte, ce qui compte, la limite de l'année, et le montant que le joueur fixe à chacun
function debtTableHtml() {
  const g = gdpYear(), n = v => Math.abs(v) >= 0.5 ? fmt(Math.round(v)) : '—', pc = v => g > 0 ? `${fmtP(v / g * 100)} %` : '—', whole = wholeDebt(), pub = publicDebt(), lim = debtLimit(), used = debtUsed(), y = gameDate().getUTCFullYear(), law = k => FOUNDING_CHOICES.finance[k].options[chosenOption('finance', k)], G = state.debtPlan && state.debtPlan.y === y ? state.debtPlan.v : {}; debtYear();
  const K = Object.keys(DEBT_WHO).filter(k => k === 'etat' || debtOwe(k) >= 1 || debtAsk(k) >= 1 || k === 'office' && housingOffice() || k === 'districts' && (state.districts || []).length), hid = whole - pub;
  const head = finTile([['Dette que la loi compte', `${n(pub)} <small>${pc(pub)} PIB</small>`], ['Dette entière', `${n(whole)} <small>${pc(whole)} PIB</small>`, hid > g * 0.1 ? 'neg' : ''], [`Limite ${y}`, `${n(lim)} <small>${fmtP(fxS('borrowCap', 0.07) * 100)} % PIB</small>`], ['Levé, moins ce qui est rendu', n(used), used > lim * 0.9 ? 'neg' : ''], ['Encore à lever', n(Math.max(0, lim - used))]]);
  const t = `<h3>Qui emprunte</h3><table class="grid even free"><tr><th>Emprunteur</th><th>Doit</th><th>Dans la limite</th><th>Depuis janvier</th><th>Demande encore</th><th>Montant de l’année</th></tr>${K.map(k => { const v = debtNet(k), a = debtAsk(k); return `<tr><td>${DEBT_WHO[k]}</td><td>${n(debtOwe(k))}</td><td>${debtCounts(k) ? 'oui' : 'non'}</td><td>${Math.abs(v) < 0.5 ? '—' : fmtSigned(Math.round(v))}</td><td class="${a > debtCap(k) + 1 ? 'warn' : ''}">${n(a)}</td><td><input type="number" min="0" step="1000" class="debt-in" data-debt="${k}" value="${G[k] ?? ''}" placeholder="libre" aria-label="${esc(DEBT_WHO[k])}, montant de l’année"></td></tr>`; }).join('')}<tr class="tot"><td><b>Total</b></td><td><b>${n(whole)}</b></td><td></td><td>${fmtSigned(Math.round(K.reduce((t, k) => t + debtNet(k), 0))) || '—'}</td><td>${n(K.reduce((t, k) => t + debtAsk(k), 0))}</td><td></td></tr></table><p class="sub">Chacun lève seul, sans vous demander. Le montant de l’année est le plus qu’il peut devoir de nouveau d’ici le 31 décembre ; vide, seule la loi l’arrête. Une limite atteinte tient jusqu’en janvier.</p>`;
  const b = `<h3>Loi sur l’endettement public</h3><table>${row('Ce qui compte', law('dette').name)}${row('Limite par an', law('emprunt').name)}${row('Garantie de l’État', law('garantie').name)}${state.guarPaid >= 1 ? row('Payé par le Trésor pour l’Office', n(state.guarPaid)) : ''}</table><p>${button('goto', 'Lire la loi', 'data-id="council" data-page="Lois" data-law="endettement" class="small"')}</p>${hid >= 1 ? `<p>${fmt(Math.round(hid))} s’empruntent hors de la limite. La Commission ne les voit pas, mais elle peut l’apprendre en janvier.</p>` : ''}`;
  return head + finSplit(t, b, 'wide');
}
// La dette, échéance par échéance
const foreignShare = b => (b.h || []).filter(x => x.w.startsWith('ext:')).reduce((t, x) => t + x.s, 0);
function finDebtHtml() {
  const G = {}, y = d => dateOf(d).getUTCFullYear(), n = v => fmt(Math.round(v));
  for (const b of state.debt.bonds) { const k = b.kind === 'crédit de trésorerie' ? 'Bons à un an' : foreignShare(b) > 0.5 ? 'Levées internationales' : 'Obligations', id = y(b.maturityDay) + '|' + k, x = G[id] = G[id] || { y: y(b.maturityDay), k, c: 0, v: 0, i: 0 }; x.c++; x.v += b.principal; x.i += b.principal * b.rate; }
  const L = Object.values(G).sort((a, b) => a.y - b.y || a.k.localeCompare(b.k)), tot = L.reduce((t, x) => t + x.v, 0), int = L.reduce((t, x) => t + x.i, 0), F = (state.loans || []).filter(x => x.monthsLeft > 0 || x.defaulted), lent = F.reduce((t, l) => t + l.principal + l.arrears, 0), gdp = gdpYear();
  let html = '<h3>Dette de l’État</h3>' + finTile([['Dette de l’État', n(debtOwe('etat') + debtOwe('prog'))], ['Face au PIB', gdp > 0 ? `${fmtP((debtOwe('etat') + debtOwe('prog')) / gdp * 100)} %` : '—'], ['Intérêts par an', n(int + F.reduce((t, l) => t + l.principal * l.rate, 0))], ['À rendre cette année', n(bondsDue(365))]]);
  const a = '<h3>Ce qu’il faut rendre, année par année</h3>' + (L.length ? `<table class="grid even"><tr><th>Échéance</th><th>Emprunts</th><th>À rendre</th><th>Intérêts par an</th></tr>${L.map(x => `<tr><td>${x.y} · ${x.k}</td><td>${fmt(x.c)}</td><td>${n(x.v)}</td><td>${n(x.i)}</td></tr>`).join('')}<tr class="tot"><td><b>Total</b></td><td></td><td><b>${n(tot)}</b></td><td><b>${n(int)}</b></td></tr></table>` : note('Aucune obligation.'))
    + (F.length ? `<h3>Prêts des pays</h3><table class="grid even"><tr><th>Pays</th><th>Reste dû</th><th>Taux</th><th>Par mois</th><th>État</th></tr>${F.map(l => `<tr><td title="${esc(String(guaranteeText(l.guarantee)).replace(/<[^>]+>/g, ''))}">${MARKETS[l.lender].name}</td><td>${n(l.principal)}</td><td>${fmt(l.rate * 100)} %</td><td>${n(l.monthly)}</td><td>${l.defaulted ? '<span class="warn">défaut</span>' : l.late ? `<span class="warn">${fmt(l.late)} mois de retard</span>` : 'à jour'}</td></tr>`).join('')}</table>` : '');
  const V = (state.levies || []).slice(-8).reverse(), b = '<h3>Les levées</h3>' + (V.length ? `<table class="grid even"><tr><th>Levée</th><th>Demandé</th><th>Reçu</th><th>Taux</th><th>État</th></tr>${V.map(l => `<tr><td>${shortDate(l.day)}, ${fmt(l.years)} ans${l.kind === 'intl' ? ', à l’étranger' : ''}</td><td>${n(l.amount)}</td><td>${l.status === 'open' ? '—' : n(l.got)}</td><td>${fmt(l.rate * 100)} %</td><td>${l.status === 'open' ? `ouverte jusqu’au ${shortDate(l.closes)}` : l.got >= l.amount * 0.99 ? 'remplie' : 'incomplète'}</td></tr>`).join('')}</table>` : note('Aucune levée pour l’instant.'))
    + `<p class="sub">${state.debt.open ? `Une levée paie ${fmt(levyRate(5) * 100)} % sur 5 ans, ${fmt(levyRate(10) * 100)} % sur 10 ans. Elle se décide au parapheur.` : `Les levées s’ouvrent quand l’épargne atteint ${fmt(debtOpenMonths())} mois de dépenses courantes de l’État.`}</p>`;
  return html + finSplit(a, b);
}
// ---------- Finances › Dette › Levées internationales (26 décembre 2026) : une ligne par levée, ce qu'on doit à chaque pays, l'or qui sortira année par année ----------
const LEVY_USE = L => { const k = String(L.use || '').split(':'), a = k[0] === 'agency' ? agencyById(Number(k[1])) : null; return k[0] === 'agency' ? a ? a.name : 'un programme achevé' : k[0] === 'debt' ? `la dette de ${(ENTERPRISES[k[1]] || state.enterprises[k[1]] || { name: 'une entreprise' }).name}` : k[0] === 'refund' ? 'des bons et des paies en retard' : 'les chantiers de l’État'; };
function intlLeviesHtml() {
  const n = v => fmt(Math.round(v)), B = state.debt.bonds.filter(b => foreignShare(b) > 1e-6), F = (state.loans || []).filter(x => x.principal > 0.5 && (x.monthsLeft > 0 || x.defaulted)), open = (state.levies || []).filter(l => l.kind === 'intl' && l.status === 'open'), who = c => (MARKETS[c] || { name: c }).name;
  const of = b => (b.h || []).filter(x => x.w.startsWith('ext:')), ext = b => b.principal * foreignShare(b), owe = B.reduce((t, b) => t + ext(b), 0) + F.reduce((t, l) => t + l.principal + (l.arrears || 0), 0), int = B.reduce((t, b) => t + ext(b) * b.rate, 0) + F.reduce((t, l) => t + l.principal * l.rate, 0);
  const G = {}; for (const b of B) for (const x of of(b)) { const g = G[x.w.slice(4)] = G[x.w.slice(4)] || { bonds: 0, loans: 0, i: 0 }; g.bonds += b.principal * x.s; g.i += b.principal * x.s * b.rate; } for (const l of F) { const g = G[l.lender] = G[l.lender] || { bonds: 0, loans: 0, i: 0 }; g.loans += l.principal + (l.arrears || 0); g.bad = g.bad || l.defaulted; g.i += l.principal * l.rate; }
  const y0 = gameDate().getUTCFullYear(), Y = {}, add = (y, k, v) => { const r = Y[y] = Y[y] || { i: 0, p: 0 }; r[k] += v; }, end = y => dayOfDate(y + 1, 0, 1);
  for (const b of B) for (let y = y0, last = dateOf(b.maturityDay).getUTCFullYear(); y <= last; y++) { add(y, 'i', ext(b) * b.rate * Math.max(0, Math.min(end(y), b.maturityDay) - Math.max(state.day, end(y - 1))) / 365.25); if (y === last) add(y, 'p', ext(b)); }
  for (const l of F) { if (l.defaulted) continue; let bal = l.principal, k = 0; while (bal > 1 && k < Math.max(1, l.monthsLeft)) { const y = dateOf(state.day + k * 30.44).getUTCFullYear(), i = bal * l.rate / 12, p = Math.min(bal, Math.max(0, l.monthly - i)); add(y, 'i', i); add(y, 'p', p); bal -= p; k++; if (p <= 0) break; } }
  const YL = Object.entries(Y), rows = [...open.map(l => `<tr><td>${bCap(LEVY_USE(l))}</td><td><small>souscription ouverte jusqu’au ${shortDate(l.closes)}</small></td><td>—</td><td>${fmt(l.rate * 100)} %</td><td>—</td><td>—</td><td>${fmt(l.years)} ans</td></tr>`), ...B.slice().sort((a, b) => a.maturityDay - b.maturityDay).map(b => `<tr><td>${bCap(LEVY_USE(b))}</td><td>${of(b).sort((x, y) => y.s - x.s).map(x => `${who(x.w.slice(4))} <small>${fmtP(x.s * 100)} %</small>`).join(', ')}</td><td>${n(ext(b))}</td><td>${fmt(b.rate * 100)} %</td><td>${n(ext(b) * b.rate)}</td><td>${n(ext(b))}</td><td>${shortDate(b.maturityDay)}</td></tr>`)];
  const room = levyCapacity('intl'), html = '<h3>Levées internationales</h3>' + finTile([['Dû à l’étranger', n(owe)], ['Intérêts par an', n(int)], ['À sortir cette année', n(Y[y0] ? Y[y0].i + Y[y0].p : 0)], ['Encore à lever', n(room)]]);
  const a = `<h3>Levée par levée</h3>${rows.length ? `<table class="grid even free lt" data-limit="9"><tr><th>Usage</th><th>Pays prêteurs</th><th>Reçu</th><th>Taux</th><th>Intérêts par an</th><th>Reste dû</th><th>Échéance</th></tr>${rows.join('')}</table>` : note('Aucune levée internationale en cours.')}`;
  const c = `<h3>Pays par pays</h3>${Object.keys(G).length ? `<table class="grid even free lt"><tr><th>Pays</th><th>Obligations</th><th>Prêts</th><th>Intérêts par an</th></tr>${Object.entries(G).sort((x, y) => y[1].bonds + y[1].loans - x[1].bonds - x[1].loans).map(([k, g]) => `<tr><td>${who(k)}</td><td>${g.bonds >= 1 ? n(g.bonds) : '—'}</td><td>${g.loans >= 1 ? n(g.loans) : '—'}${g.bad ? ' <small class="warn">en défaut</small>' : ''}</td><td>${n(g.i)}</td></tr>`).join('')}</table>` : '<p>Aucun pays ne nous prête aujourd’hui.</p>'}`;
  const d = `<h3>L’or qui sortira</h3>${YL.length ? `<table class="grid even free lt" data-limit="9"><tr><th>Année</th><th>Intérêts</th><th>À rendre</th><th>Total</th></tr>${YL.map(([y, r]) => `<tr><td>${y}</td><td>${n(r.i)}</td><td>${r.p >= 1 ? n(r.p) : '—'}</td><td><b>${n(r.i + r.p)}</b></td></tr>`).join('')}</table><p class="sub">Une levée se rend en une fois, à son échéance.</p>` : '<p>Rien.</p>'}`;
  // Ouvrir une levée d'ici (Charles, 28 décembre 2026) : elle ne passait que par un programme
  const T = levyTakers({ kind: 'intl', rate: POOL.intl.rate }).sort((x, y) => y.max - x.max), v0 = Math.max(1000, Math.floor(Math.min(room, levyRoom(), 50000) / 500) * 500), no = room < 1000 ? `Aucun pays ne prêterait aujourd’hui : il faut une relation de ${fmt(POOL.intl.relMin)} au moins.` : levyRoom() < 1000 ? levyNo('works', 1000) : '';
  const f = `<h3>Ouvrir une levée</h3>${no ? `<p>${no}</p>` : `<p class="levy-new"><input id="intlSum" type="number" min="1000" step="500" max="${Math.floor(room)}" value="${v0}" aria-label="Montant"> sur <select id="intlYears" aria-label="Durée">${[5, 10, 20].map(y => `<option value="${y}">${fmt(y)} ans</option>`).join('')}</select> pour <select id="intlUse" aria-label="Usage"><option value="works">les chantiers de l’État</option><option value="refund">solder des bons et des paies en retard</option></select> ${button('intl-levy', 'Ouvrir', 'class="act"')}</p><p class="sub">${fmt(POOL.intl.rate * 100)} % par an, en or. Souscription ouverte ${fmt(POOL.levyDays)} jours. Peuvent souscrire : ${T.slice(0, 5).map(x => `${who(x.w.slice(4))}, ${n(x.max)}`).join(' ; ')}.</p>`}`;
  return html + f + a + `<div class="fin2 half"><div>${c}</div><div>${d}</div></div>`;
}
// ---------- L'épargne populaire, lue comme une banque : bilan, compte de résultat, actifs, engagements ----------
function poolBilanHtml() {
  const L = poolLoans(), n = v => fmt(Math.round(v)), eq = poolEquity(), owed = poolOwed(), tot = poolAssets(), line = X => X.map(([l, v, b]) => row(b ? `<b>${l}</b>` : l, b ? `<b>${n(v)}</b>` : Math.abs(v) >= 0.5 ? n(v) : '—')).join('');
  const A = [['En caisse', state.debt.reserve], ['Prêts à l’État', poolBonds()], ['Prêts aux sociétés', L.firms], ['Prêts aux districts', L.districts], ['Prêts aux commerçants', L.traders], ['Prêt à l’Office du logement', L.office], ['Prêts aux entreprises publiques', L.ents], ['Parts dans des sociétés', epShares()], ['Marchés et entrepôts en concession', poolBots()], ...(poolLeases() >= 1 ? [['Mensualités rachetées', poolLeases()]] : [])], P = [['Dépôts des habitants', Object.values(state.groups).reduce((t, g) => t + (g.savings || 0), 0)], ['Dépôts des commerçants', (state.merchants || []).reduce((t, x) => t + (x.savings || 0), 0)], ['Fonds propres', eq]];
  const floor = poolFloor(), have = state.debt.reserve;
  return '<h3>Bilan</h3>' + finTile([['Total du bilan', n(tot)], ['Fonds propres, face aux dépôts', owed > 0 ? `${fmtP(eq / owed * 100)} %` : '—', eq < POOL.equity * owed ? 'neg' : ''], ['Réserve de sécurité', `${n(Math.min(have, floor))} sur ${n(floor)}`, have < floor - 1 ? 'neg' : ''], ['Encore à prêter', n(poolFree())]])
    + `<div class="fin3 bilan"><div><h3>Actif</h3><table>${line(A)}${line([['Total', tot, 1]])}</table></div><div><h3>Passif</h3><table>${line(P)}${line([['Total', tot, 1]])}</table></div><div>${pieChart(A, 'Répartition de l’argent')}</div></div>`
    + `<p class="sub">Les fonds propres ne sont à aucun épargnant : ils paient les prêts perdus avant qu’on touche aux dépôts.${eq < 0 ? ' <span class="warn">Ils sont négatifs : les dépôts ne sont plus couverts en entier.</span>' : ''}</p>`;
}
// L'ordre des placements : ce que l'Épargne met d'abord, ce qui la protège, et ce qu'il reste à chaque rang
function poolRanksHtml() {
  const A = poolAssets(), P = poolPlaced(), n = v => v >= 0.5 ? eN(v) : '—', floor = poolFloor(), have = state.debt.reserve, B = [['L’État', poolBonds(), POOL.big], ['L’Office du logement', poolLoans().office, POOL.big], ...btpAll().map(a => [a.name, epPaper(a), POOL.one]), ...(state.districts || []).map(d => [d.name, (d.loans || []).reduce((t, l) => t + l.bal, 0), POOL.one]), ...patrons().map(p => [grpName(p), epIn(p), POOL.one])].filter(x => x[1] >= 1).sort((a, b) => b[1] / b[2] - a[1] / a[2]).slice(0, 5), T = Object.entries(tradeLoans()).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const t = `<h3>Du plus sûr au plus risqué</h3><table class="grid even free"><tr><th>Placement</th><th>Placé</th><th>Part</th><th>Au plus</th><th>Encore possible</th></tr><tr><td>1. Réserve de sécurité<br><small>${fmt(poolMonths())} mois de revenu des habitants, jamais prêtés</small></td><td>${n(Math.min(have, floor))}</td><td>${fmtP(A > 0 ? Math.min(have, floor) / A * 100 : 0)} %</td><td>—</td><td>—</td></tr>${Object.entries(POOL.ranks).map(([k, R], i) => `<tr><td>${i + 2}. ${R.name}<br><small>${R.safe}</small></td><td>${n(P[k])}</td><td class="${P[k] > poolTop(k) + 1 ? 'warn' : ''}">${fmtP(A > 0 ? P[k] / A * 100 : 0)} %</td><td>${fmtP(R.max * 100)} %</td><td>${n(k === 'firms' ? firmsRoom() : poolRoom(k))}</td></tr>`).join('')}<tr class="tot"><td>En caisse, sans placement</td><td>${n(Math.max(0, have - floor))}</td><td>${fmtP(A > 0 ? Math.max(0, have - floor) / A * 100 : 0)} %</td><td></td><td></td></tr></table>`;
  const o = `<h3>Ses plus gros emprunteurs</h3>${B.length ? `<table class="grid even free"><tr><th>Emprunteur</th><th>Doit</th><th>Part</th><th>Au plus</th></tr>${B.map(([l, v, m]) => `<tr><td>${esc(l)}</td><td>${eN(v)}</td><td class="${v > m * A + 1 && v > POOL.least ? 'warn' : ''}">${fmtP(v / Math.max(1, A) * 100)} %</td><td>${fmtP(m * 100)} %</td></tr>`).join('')}</table>` : '<p>Personne ne lui doit rien.</p>'}${T.length ? `<h3>Prêts aux sociétés, par métier</h3><table class="grid even free"><tr><th>Métier</th><th>Doit</th><th>Encore possible</th></tr>${T.map(([k, v]) => `<tr><td>${FACILITIES[k].name}</td><td class="${v > tradeTop() + 1 ? 'warn' : ''}">${eN(v)}</td><td>${n(firmRoom(k))}</td></tr>`).join('')}</table>` : ''}<p>Un métier ne prend pas plus de la moitié de ce qu’elle peut prêter aux sociétés, soit ${eN(tradeTop())} aujourd’hui. Ce qu’il doit au-delà n’enlève rien aux autres. L’Épargne décide seule. Personne n’a de droit de tirage : sans bon placement, l’argent reste en caisse.</p><p class="sub">Au-dessus de son plafond, un rang ou un métier ne reçoit plus rien, jusqu’à ce que les remboursements l’y ramènent. Un petit emprunteur passe toujours, jusqu’à ${eN(POOL.least)}. La loi fixe seulement la réserve de sécurité.</p>`;
  return finTile([['Ce qu’elle possède', eN(A)], ['Placé', eN(Object.values(P).reduce((a, b) => a + b, 0))], ['En caisse', eN(have)], ['Encore à prêter', eN(poolFree())]]) + finSplit(t, o, 'wide');
}
function poolResultHtml() {
  const Y = finPer() === 'y', B = poolBook(), now = { ...B, ...poolShare(B), live: true }, C = Y ? [now, ...(poolState().years || [])].slice(0, 6) : (poolState().months || []).slice(0, 6), n = v => Math.abs(v || 0) >= 0.5 ? fmtSigned(Math.round(v)) : '—';
  const D = [['Intérêts payés par l’État', c => c.state], ['Intérêts payés par les sociétés', c => c.firms], ['Intérêts payés par les districts', c => c.districts], ['Intérêts payés par l’Office du logement', c => c.office], ['Intérêts payés par les entreprises publiques', c => c.ents], ['Dividendes et gains sur ses parts', c => c.shares], ['Récupéré après une faillite', c => c.recovered], ['Prêts et parts perdus', c => -c.lost], ['Siège et guichets', c => -(c.cost || 0)], ['<b>Bénéfice</b>', c => c.result, 1], ...(Y ? [['Impôt sur les sociétés', c => -c.tax], ['Dividende aux épargnants', c => -c.dividend], ['<b>Réinvesti</b>', c => c.kept, 1]] : [])];
  if (!C.length) return '<h3>Compte de résultat</h3>' + finPerTabs() + note('Le premier mois se ferme au prochain changement de mois.');
  const t = `<table class="grid even"><tr><th></th>${C.map(c => `<th>${Y ? c.live ? `${c.y}, à ce jour` : c.y : finMonth(c.k)}</th>`).join('')}</tr>${D.map(([l, f, b]) => `<tr${b ? ' class="tot"' : ''}><td>${l}</td>${C.map(c => `<td class="${f(c) < -0.5 ? 'neg' : ''}">${b ? `<b>${n(f(c))}</b>` : n(f(c))}</td>`).join('')}</tr>`).join('')}</table>`;
  return '<h3>Compte de résultat</h3>' + finPerTabs() + finSplit(t, `<p>Le 1er janvier, le bénéfice paie l’impôt sur les sociétés (${fmtP(state.corporateTaxRate * 100)} %). La moitié du reste va aux épargnants, l’autre moitié est réinvestie.</p><p>Sur leur dividende, les épargnants paient l’impôt sur le revenu${now.divTax >= 0.5 ? ` : environ ${fmt(Math.round(now.divTax))} cette année` : ''}.</p><p>Tant que les fonds propres font moins de ${fmtP(POOL.equity * 100)} % des dépôts, il n’y a pas de dividende : tout reste dans la caisse.</p>`, 'wide');
}
// Ce que l'Épargne a placé (24 décembre 2026) : les obligations de l'État, les crédits, les participations, une page chacun
function poolBondsHtml() {
  const G = {}; for (const b of state.debt.bonds) { const v = b.principal * bondShare(b, 'pool'); if (v < 1) continue; const y = dateOf(b.maturityDay).getUTCFullYear(), k = `${b.kind === 'crédit de trésorerie' ? 'Bons à un an' : 'Obligations'}|${y}`, x = G[k] = G[k] || { v: 0, i: 0, n: 0, y }; x.v += v; x.i += v * b.rate; x.n++; }
  const R = Object.entries(G).sort((a, b) => a[1].y - b[1].y), all = R.reduce((t, [, x]) => t + x.v, 0);
  return '<h3>Obligations de l’État</h3>' + finTile([['Prêté à l’État', eN(all)], ['Intérêts par an', eN(R.reduce((t, [, x]) => t + x.i, 0))], ['L’État peut encore prendre', eN(poolStateRoom())], ['Levées ouvertes', fmt((state.levies || []).filter(l => l.status === 'open').length)]])
    + (R.length ? `<table class="grid even free"><tr><th>Titre</th><th>À rendre en</th><th>Nombre</th><th>Reste dû</th><th>Taux</th><th>Intérêts par an</th></tr>${R.map(([k, x]) => `<tr><td>${k.split('|')[0]}</td><td>${x.y}</td><td>${fmt(x.n)}</td><td>${eN(x.v)}</td><td>${fmt(x.i / x.v * 100)} %</td><td>${eN(x.i)}</td></tr>`).join('')}</table>` : note('L’État ne doit rien à l’épargne.')) + `<p>${goBtn('Dette de l’État', 'finance', 'Dette')}</p>`;
}
function poolCreditsHtml() {
  const L = poolLoans(), R = [], o = housingOffice(), end = m => m > 0 && m < 1200 ? dateOf(state.day + Math.round(m * 30.44)).getUTCFullYear() : '—';
  for (const x of state.firms || []) if (!x.closed && x.loan >= 1) R.push(['Société', x.name, x.loan, firmRate(x), end(x.loanPayment > 0 ? x.loan / x.loanPayment : 0), x.unpaidMonths > 0 ? `${fmt(x.unpaidMonths)} mois impayés` : x.paymentShortfall > 0.5 ? 'mensualité incomplète' : '']);
  for (const d of state.districts || []) for (const l of d.loans || []) if (l.bal >= 1) R.push(['District', d.name, l.bal, l.rate, end(l.left), d.arrears > 0 ? 'en retard' : '']);
  if (L.office >= 1) { const old = (o.loans || []).reduce((t, l) => t + l.bal, 0), mine = (o.bonds || []).filter(b => b.h.some(h => h.k === 'ep')), v = officeBondsOf('ep'), bad = o.lateDue > 0 ? 'en retard' : '';
    if (old >= 1) R.push(['Office, anciens prêts', 'Office du logement', old, PATRONS.ep.office.rate, end((Math.max(...o.loans.map(l => l.day)) - state.day) / 30.44 + PATRONS.ep.office.years * 12), bad]);
    if (v >= 1) R.push(['Obligations', 'Office du logement', v, mine.reduce((t, b) => t + b.v * b.rate, 0) / mine.reduce((t, b) => t + b.v, 0), dateOf(Math.max(...mine.map(b => b.end))).getUTCFullYear(), bad]); }
  for (const t in state.enterprises) for (const l of state.enterprises[t].epLoans || []) if (l.bal >= 1) R.push(['Entreprise publique', ENTERPRISES[t].name, l.bal, PATRONS.ep.ent.rate, end((l.day - state.day) / 30.44 + PATRONS.ep.ent.years * 12), l.late >= 1 ? 'en retard' : '']);
  for (const a of btpAll()) { const nt = (a.notes || []).filter(n => n.k === 'ep'), v = nt.reduce((t, n) => t + n.v, 0), b = epPaper(a) - v; if (v >= 1) R.push(['Obligations, travaux', a.name, v, PATRONS.notes.rate, dateOf(Math.max(...nt.map(n => n.end))).getUTCFullYear(), nt.some(n => n.late > 0) ? 'en retard' : '', a]); if (b >= 1) R.push(['Bons de chantier', a.name, b, BTP.bons.rate, '—', '', a]); }
  if (L.traders >= 1) R.push(['Commerçants', 'Avance commune', L.traders, 0, '—', '']);
  R.sort((a, b) => b[2] - a[2]); const all = R.reduce((t, r) => t + r[2], 0), bad = R.filter(r => r[5]).reduce((t, r) => t + r[2], 0);
  return '<h3>Crédits</h3>' + finTile([['Prêté', eN(all)], ['aux sociétés', eN(L.firms)], ['aux districts', eN(L.districts)], ['au logement', eN(L.office)], ['aux entreprises publiques', eN(L.ents)], ['Mal payés', eN(bad), bad >= 1 ? 'neg' : ''], ['Encore à prêter', eN(poolFree())]])
    + (R.length ? `<table class="grid even free" data-limit="14"><tr><th>Emprunteur</th><th></th><th>Reste dû</th><th>Taux</th><th>Fini en</th><th>Paiements</th></tr>${R.map(r => `<tr><td>${r[6] ? worksLink(r[6]) : esc(r[1])}</td><td>${r[0]}</td><td>${eN(r[2])}</td><td>${r[3] > 0 ? `${fmt(r[3] * 100)} %` : '—'}</td><td>${r[4]}</td><td>${r[5] ? `<span class="warn">${r[5]}</span>` : 'à jour'}</td></tr>`).join('')}</table>` : note('Aucun crédit.'));
}
function poolStakesHtml() {
  const R = [...liveFirms(), ...btpAll()].flatMap(x => (x.sh || []).filter(h => h.k === 'ep' && h.s > 1e-6).map(h => ({ x, s: h.s, cost: h.cost || 0, now: Math.max(0, x.btp ? worksWorth(x) : simpleWorth(x)) * h.s, gain: x.btp ? x.btp.gain || 0 : yearProfit(x) }))).sort((a, b) => b.now - a.now), S = f => R.reduce((t, r) => t + f(r), 0);
  return '<h3>Participations</h3>' + finTile([['Sociétés', fmt(R.length)], ['Payé', eN(S(r => r.cost))], ['Vaut aujourd’hui', eN(S(r => r.now)), S(r => r.now) < S(r => r.cost) - 1 ? 'neg' : ''], ['Dividendes et gains cette année', eN(poolBook().shares)]])
    + (R.length ? `<table class="grid even free" data-limit="14"><tr><th>Société</th><th>Dirigée par</th><th>Part</th><th>Payé</th><th>Vaut aujourd’hui</th><th>Son bénéfice d’un an</th></tr>${R.map(r => { const p = patronById(r.x.boss); return `<tr><td>${r.x.btp ? worksLink(r.x) : firmLink(r.x)}</td><td>${p ? esc(p.L.name) : '—'}</td><td>${fmtP(r.s * 100)} %</td><td>${eN(r.cost)}</td><td>${eN(r.now)}</td><td class="${r.gain < 0 ? 'neg' : ''}">${fmtSigned(Math.round(r.gain))}</td></tr>`; }).join('')}</table><p class="sub">L’Épargne touche sa part des dividendes ; elle ne dirige pas.</p>` : note('L’Épargne n’a de parts dans aucune société.'));
}
// L'appel à projets : celui de l'année, et les précédents en onglets
function poolCallHtml() {
  const L = poolState().callLog || [], K = PATRONS.ep, next = `<p class="sub">Chaque année en mars, l’Épargne annonce ${fmtP(K.share * 100)} % de ce qu’elle peut placer, sur ce qui manque au pays. L’Office du logement, les entreprises publiques, les districts, les groupes et les sociétés ont six mois pour répondre, avec des projets d’au moins ${fmt(PROG.minProject)}. Ce qui n’est pas pris reste en caisse.</p>`;
  if (!L.length) return '<h3>Appel à projets</h3>' + finTile([['Encore à prêter', eN(poolFree())]]) + note(`Le premier appel s’ouvre en mars, si l’Épargne a au moins ${fmt(K.callMin)} à placer.`) + next;
  const x = L.find(c => String(c.y) === ui.callSee) || L[0], live = state.day < x.until, T = k => k === 'homes' ? 'Logement' : k === 'shops' ? 'Halles' : k === 'grow' ? 'Un chantier qui rapporte' : k === 'new' ? 'Une société neuve' : GOODS[k] ? GOODS[k].name : '—';
  const a = `<h3>Ce qui est financé</h3>${x.items.length ? `<table class="grid even free" data-limit="12"><tr><th>Bénéficiaire</th><th>Pour</th><th>Forme</th><th>Somme</th></tr>${x.items.slice().sort((p, q) => q.v - p.v).map(i => `<tr><td>${esc(i.who)}</td><td>${T(i.theme)}</td><td>${i.kind === 'parts' ? 'des parts' : 'un crédit'}</td><td>${eN(i.v)}</td></tr>`).join('')}</table>` : note('Personne n’a encore répondu.')}`;
  const O = x === L[0] && fxS('entDoctrine') === 'etat' ? entCallOffers().slice(0, 8) : [], offers = O.length ? `<h3>Vos entreprises proposent</h3><table class="grid even free"><tr><th>Entreprise</th><th>Chantier</th><th>Crédit</th><th></th></tr>${O.map(o => `<tr><td>${ENTERPRISES[o.t].name}</td><td title="${esc(o.sites.map(facilityName).join(', '))}">${o.sites.length > 1 ? `agrandir ${fmt(o.sites.length)} sites` : `agrandir ${facilityName(o.sites[0])}`}</td><td>${eN(o.v)}</td><td>${button('call-accept', 'Accepter', `data-t="${o.t}" class="small" ${o.v > epCallRoom() ? 'disabled title="L’appel n’a plus assez d’argent."' : ''}`)}</td></tr>`).join('')}</table><p class="sub">Ces chantiers se remboursent. L’entreprise rend le crédit en ${fmt(K.ent.years)} ans ; ni sa caisse ni le Trésor ne paient les travaux.</p>` : '';
  const b = `<h3>Les thèmes</h3>${x.themes.length ? `<ul class="list">${x.themes.map(t => { const s = callThemeText(t); return `<li>${s.charAt(0).toUpperCase() + s.slice(1)}</li>`; }).join('')}</ul>` : '<p>Aucun manque : toute société qui gagne peut répondre.</p>'}${next}`;
  return `<h3>Appel à projets</h3>${L.length > 1 ? ecoTabs('callSee', L.map(c => [String(c.y), String(c.y)]), String(x.y)) : ''}` + finTile([['Annoncé', eN(x.sum)], ['Placé', eN(x.spent)], ['Reste', eN(x.sum - x.spent)], [live ? 'Ouvert jusqu’au' : 'Fermé le', shortDate(x.until)]]) + finSplit(a + offers, b);
}
function poolDebtsHtml() {
  const n = v => fmt(Math.round(v)), owed = poolOwed(), G = Object.entries(state.groups).filter(([, g]) => g.savings >= 1).sort((a, b) => b[1].savings - a[1].savings), M = (state.merchants || []).reduce((t, x) => t + (x.savings || 0), 0), pops = g => Math.max(1, Math.round(g.n ?? g.pop ?? 0));
  const rows = [...G.map(([k, g]) => [GROUPS[k] || k, g.savings, pops(g)]), ...(M >= 1 ? [['Commerçants', M, (state.merchants || []).filter(x => x.savings >= 1).length]] : [])], floor = poolFloor(), have = state.debt.reserve;
  const a = `<table class="grid even"><tr><th>Épargnants</th><th>Dépôts</th><th>Part</th></tr>${rows.map(r => `<tr><td>${r[0]}</td><td>${n(r[1])}</td><td>${fmtP(owed > 0 ? r[1] / owed * 100 : 0)} %</td></tr>`).join('')}<tr class="tot"><td><b>Total dû</b></td><td><b>${n(owed)}</b></td><td></td></tr></table>`;
  const b = `<h3>Ce qu’il faut pouvoir rendre</h3><table>${row('Réserve de sécurité demandée', `${n(floor)} <small>${fmt(poolMonths())} mois de revenu</small>`)}${row('En caisse', n(have))}${row('Encore à prêter', n(poolFree()))}${row('L’État peut encore emprunter', n(poolStateRoom()))}</table>${bar(floor > 0 ? Math.min(1, have / floor) : 1, `${fmtP(floor > 0 ? Math.min(999, have / floor * 100) : 100)} % de la réserve`)}<p class="sub">La réserve de sécurité et l’ordre des emprunteurs se fixent par la ${goBtn('Loi sur les finances et la dette', 'council', undefined, undefined, 'Lois')}.</p>`;
  return '<h3>Engagements : ce que l’épargne doit</h3>' + finSplit(a, b);
}
// Commerce › Contrats : les pénalités à suivre
function penaltiesHtml() {
  const pen = state.contracts.filter(c => c.penalties);
  return '<h3>Pénalités commerciales</h3>' + (pen.length ? '<table class="grid even"><tr><th>Contrat</th><th>Dernier mois</th><th>Depuis la signature</th></tr>' + pen.map(c => `<tr><td>${MARKETS[c.partner].name} · ${GOODS[c.good].name.toLowerCase()}</td><td>${fmt(Math.round(c.lastPenalty || 0))}</td><td>${fmt(Math.round(c.penalties))}</td></tr>`).join('') + '</table>' : '<p>Aucune pénalité : tous les contrats sont livrés.</p>');
}
// Ce que la vue des Finances garde pour d'autres pages : les taux, l'indice des prix (lu à l'Économie)
const financeSummary = () => priceIndexHtml();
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
// PIB (Économie › PIB) ; les ratios dette/PIB et dépenses/PIB restent aux Finances, dans la Synthèse
// PIB : vues public / privé, par secteur (avec les entités), par emploi, par ministère de tutelle (le mois, semaine × 4,33)
// V : vues du PIB (par défaut celles de la semaine, ramenées au mois) ; le rapport annuel passe les sommes de l'année (m = 1)
const GDP_USES = { current: 'Dépenses courantes (ménages et État)', capital: 'Formation de capital (chantiers de l’État)', interest: 'Intérêts', investment: 'Investissement privé (chantiers des sociétés)', netExports: 'Exportations nettes' };
function gdpViewsHtml(V = state.gdpViews, m = WEEKS_PER_MONTH, per = 'Par mois', bar = true) {
  if (!V) return '';
  const tot = V.total || 1, pc = v => fmt(v / tot * 100) + ' %';
  ui.gdpView = ui.gdpView || 'product';
  const tabs = [['product', 'Par produit'], ['owner', 'Public / privé'], ['sector', 'Par secteur'], ['uses', 'Par emploi'], ['ministry', 'Par ministère de tutelle']]
    .map(([k, l]) => `<button data-action="gdp-view" data-view="${k}" class="${ui.gdpView === k ? 'active' : ''}">${l}</button>`).join(' ');
  let html = bar ? `<p class="gdp-tabs">${tabs}</p>` : '';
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
        + (I => bar || I.length <= 4 ? I : [...I.slice(0, 3), ['Le reste', I.slice(3).reduce((t, x) => t + x[1], 0)]])([...s.items].sort((a, b) => b[1] - a[1])).map(([n, v]) => `<tr><td>${n}</td><td>${fmt(v * m)}</td><td>${pc(v)}</td></tr>`).join('');
    }
    html += '</table>';
  }
  if (ui.gdpView === 'uses') {
    const U = V.uses, L = GDP_USES;
    const sumU = Object.values(U).reduce((t, v) => t + v, 0);
    html += `<table class="grid"><tr><th>Emploi</th><th>${per}</th><th>Part</th></tr>` + Object.keys(L).map(k => `<tr><td>${L[k]}</td><td>${fmt(U[k] * m)}</td><td>${pc(U[k])}</td></tr>`).join('')
      + `<tr><td><b>Total des emplois</b></td><td><b>${fmt(sumU * m)}</b></td><td></td></tr><tr><td><small>Écart avec la production (stocks qui varient, récolte mangée en nature, épargne)</small></td><td><small>${fmtSigned((tot - sumU) * m)}</small></td><td></td></tr></table>`;
  }
  if (ui.gdpView === 'ministry') html += `<table class="grid"><tr><th>Ministère de tutelle</th><th>${per}</th><th>Part</th></tr>`
    + Object.entries(V.ministries).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<tr><td>${bureauName(id)}</td><td>${fmt(v * m)}</td><td>${pc(v)}</td></tr>`).join('') + '</table>';
  return html;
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
