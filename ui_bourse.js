'use strict';
// Rasi – interface : la Bourse, une institution (refaite le 23 décembre 2026) : l'état de tous les marchés, une direction par marché, les échanges entre
// districts, et ses finances (la commission contre la paie de ses gens). Elle ne dit que ce que la bourse fait : sites, chantiers, centrales et maisons de commerce y achètent et y vendent.

// Ses directions suivent les marchés : une par district, et celle des échanges entre districts
Object.defineProperty(MINISTRIES, 'exchange', { get: () => [['État des marchés', [['État des marchés', ['@fn:exState']]]], ...bourseList().map(x => [exName(x), [[exName(x), ['@fn:exMarket:' + x.key]]]]), ['Entre districts', [['Entre districts', ['@fn:exInter']]]], ['Finances de la Bourse', [['Finances de la Bourse', ['@fn:exMoney']]]]] });
const exName = x => x.d ? x.name.replace(/^District/, 'Marché') : 'Marché hors district';
const exPrice = v => fmt(v >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
const exLast = () => { const X = exchange(); return X.hist[0] || X.now; };
const bourseSiteName = id => { const z = id < 0 ? siteById(id) : null; if (z) return z.name.includes(cellName(z)) ? z.name : `${z.name} (${cellName(z)})`; const f = byId(state.facilities, id); return f ? siteLabel(f).includes(cellName(f)) ? siteLabel(f) : `${siteLabel(f)}, ${cityName(f)}` : 'établissement disparu'; };
// ---------- L'état des marchés ----------
function exchangeStateHtml() {
  const L = bourseList(), X = exchange(), N = exLast(); if (!L.length) return '<h3>État des marchés</h3>' + note('Aucun marché : celui de la capitale s’ouvre avec son district.');
  const all = L.flatMap(x => x.B.contracts), late = all.filter(c => c.status === 'late' || c.status === 'failed').length, gap = {}, over = {};
  for (const x of L) for (const g in x.B.week) { const w = x.B.week[g]; if (!GOODS[g]) continue; if (w.unmetDemandQ > 0.05) gap[g] = (gap[g] || 0) + w.unmetDemandQ; if (w.unmetOfferQ > 0.05) over[g] = (over[g] || 0) + w.unmetOfferQ; }
  const top = o => Object.entries(o).map(([g, q]) => ({ g, q, v: q * marketPrice(g) })).sort((a, b) => b.v - a.v).slice(0, 6), G = top(gap), O = top(over);
  const h = '<h3>État des marchés</h3>' + finTile([['Marchés', fmt(L.length)], ['Contrats en cours', fmt(all.length)], ['En retard', fmt(late), late ? 'neg' : ''], [X.hist.length ? 'Échangé le mois dernier' : 'Échangé ce mois', eN(N.trade)], ['Commission', hPct(X.rate)]]);
  const t = `<h3>Par marché</h3><table class="grid even free"><tr><th>Marché</th><th>Contrats</th><th>Échangé par mois</th><th>Biens sans vendeur</th><th>Biens sans acheteur</th></tr>${L.map(x => { const W = Object.values(x.B.week); return `<tr><td>${goBtn(exName(x), 'exchange', exName(x))}</td><td>${fmt(x.B.contracts.length)}</td><td>${eN((N.by[x.key] || {}).trade)}</td><td>${fmt(W.filter(w => w.unmetDemandQ > 0.05).length)}</td><td>${fmt(W.filter(w => w.unmetOfferQ > 0.05).length)}</td></tr>`; }).join('')}</table>`;
  const li = (T, L2, empty) => `<h3>${T}</h3>${L2.length ? `<table class="grid even free"><tr><th>Bien</th><th>Par mois</th><th>Valeur</th></tr>${L2.map(x => `<tr><td>${GOODS[x.g].name}</td><td>${eQ(x.q)} <small>${GOODS[x.g].unit}</small></td><td>${eN(x.v)}</td></tr>`).join('')}</table>` : `<p>${empty}</p>`}`;
  const H = X.hist.slice(0, 36).slice().reverse(), c = H.length > 1 ? `<div class="chart-card"><p class="chart-title"><b>Échangé, par mois</b></p>${seriesChart(H, [['Valeur des livraisons', r => r.trade]])}</div>` : '';
  return h + finSplit(t + buyersHtml(), c + li('Demandé, sans vendeur', G, 'Tout ce qui est demandé trouve un vendeur.') + li('Offert, sans acheteur', O, 'Tout ce qui est offert trouve un acheteur.') + '<p class="sub">Un bien sans vendeur que le pays peut importer est importé par la Société de distribution.</p>');
}
// ---------- La direction d'un marché ----------
function exchangeMarketHtml(key) {
  const x = bourseList().find(b => String(b.key) === String(key)); if (!x) return note('Ce marché n’existe plus.');
  const B = x.B, S = exchange().staff[x.key] || { Q: 0, N: 0 }, N = exLast(), b = N.by[x.key] || {}, W = Object.entries(B.week).filter(([g]) => GOODS[g]).sort((p, q) => (q[1].offerQ + q[1].demandQ) * marketPrice(q[0]) - (p[1].offerQ + p[1].demandQ) * marketPrice(p[0])), late = B.contracts.filter(c => c.status !== 'valid').length;
  let h = `<h3>${exName(x)}</h3>` + finTile([['Contrats en cours', fmt(B.contracts.length)], ['En retard', fmt(late), late ? 'neg' : ''], ['Signés depuis l’ouverture', fmt(B.signed || 0)], ['Échangé par mois', eN(b.trade)], ['Personnel', `${fmtP(S.Q)} Q, ${fmtP(S.N)} N`, S.Q + S.N < 2 ? 'neg' : '']]);
  if (!W.length) return h + note('Aucune annonce cette semaine.');
  const cur = W.some(([g]) => g === ui.exGood) ? ui.exGood : W[0][0], q = (g, v) => v > 0.005 ? eQ(v) : '—';
  const tr = g => { const a = (state.avgHist || {})[g]; const v = a && a[0] != null && a[4] > 0 ? Math.round((a[0] / a[4] - 1) * 100) : 0; return v ? `${fmtSigned(v)} %` : '—'; };
  const t = `<table class="grid even free"><tr><th>Bien, par mois</th><th>Offert</th><th>Demandé</th><th>Sous contrat</th><th>Sans vendeur</th><th>Prix</th><th>Sur 4 semaines</th></tr>${W.slice(0, BOURSE.topOnPage).map(([g, w]) => `<tr class="fold-head${g === cur ? ' open' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="exGood" data-v="${g}">${GOODS[g].name}</a> <small>(${GOODS[g].unit})</small></td><td>${q(g, w.offerQ)}</td><td>${q(g, w.demandQ)}</td><td>${q(g, w.inForceQ)}</td><td>${w.unmetDemandQ > 0.05 ? `<span class="warn">${q(g, w.unmetDemandQ)}</span>` : '—'}</td><td>${w.lo === null ? '—' : !(w.hi > w.lo * 1.005) ? exPrice(w.lo) : `${exPrice(w.lo)} à ${exPrice(w.hi)}`}</td><td>${tr(g)}</td></tr>`).join('')}</table>`;
  const C = bourseContractsOf(B, cur).filter(c => c.status !== 'done').slice(0, 12);
  const c = `<h3>${GOODS[cur].name} : les contrats</h3>${C.length ? `<table class="grid even free"><tr><th>Vendeur</th><th>Acheteur</th><th>Par mois</th><th>Prix rendu</th><th>État</th></tr>${C.map(k => `<tr><td>${bourseSiteName(k.siteFrom)}</td><td>${bourseSiteName(k.siteTo)}</td><td>${eQ(k.flowMonthly)}</td><td>${exPrice(k.sellerPays ? k.unitPrice : k.unitPrice + k.transportCost)}${k.scope === 'inner' ? ' <small>(entre soi)</small>' : ''}</td><td>${k.status === 'valid' ? 'livre' : `<span class="warn">${CONTRACT_STATUS[k.status] || k.status}</span>`}</td></tr>`).join('')}</table>` : '<p>Aucun contrat en cours pour ce bien.</p>'}<p class="sub">L’offre la moins chère passe d’abord. Le vendeur paie le transport, l’acheteur la commission.</p>`;
  return h + finSplit(t, c, 'half');
}
// ---------- La direction des échanges entre districts ----------
function exchangeInterHtml() {
  const L = bourseList(), h = '<h3>Entre districts</h3>'; if (L.length < 2) return h + note('Il n’y a qu’un marché. Cette direction ouvre avec le deuxième district.');
  const N = exLast(), b = N.by.inter || {}, C = L.flatMap(x => x.B.contracts).filter(c => c.scope === 'interdistrict'), nm = k => { const x = L.find(y => String(y.key) === String(k)); return x ? exName(x) : '—'; }, home = id => { const z = siteById(id); return z ? bourseOfCell(cellOf(z)).key : null; };
  const goods = [...new Set(L.flatMap(x => Object.keys(x.B.week)))].filter(g => GOODS[g]).map(g => ({ g, P: L.map(x => { const w = x.B.week[g]; return w && w.lo !== null ? { lo: w.lo, miss: w.unmetDemandQ || 0, over: w.unmetOfferQ || 0 } : null; }) })).filter(r => r.P.filter(Boolean).length > 1).map(r => { const V = r.P.filter(Boolean).map(p => p.lo); return { ...r, d: Math.max(...V) / Math.max(0.01, Math.min(...V)) - 1 }; }).sort((p, q) => q.d - p.d).slice(0, 12);
  const a = `<h3>Contrats d’un district à l’autre</h3>${C.length ? `<table class="grid even free"><tr><th>Bien</th><th>Du</th><th>Au</th><th>Par mois</th><th>Prix rendu</th><th>Dont transport</th></tr>${C.slice(0, 14).map(c => `<tr><td>${GOODS[c.good].name}</td><td>${nm(home(c.siteFrom))}</td><td>${nm(c.buyerBourse)}</td><td>${eQ(c.flowMonthly)}</td><td>${exPrice(c.unitPrice)}</td><td>${exPrice(c.transportCost)}</td></tr>`).join('')}</table>` : '<p>Aucun. Chaque marché se sert d’abord chez lui ; ce qui reste cherche preneur ailleurs, si le transport ne mange pas l’écart de prix.</p>'}`;
  const p = `<h3>Les écarts de prix</h3>${goods.length ? `<table class="grid even free"><tr><th>Bien</th>${L.map(x => `<th>${exName(x).replace(/^Marché (de la |de |d’|du )?/, '').replace(/^./, c => c.toUpperCase())}</th>`).join('')}<th>Écart</th></tr>${goods.map(r => `<tr><td>${GOODS[r.g].name}</td>${r.P.map(v => `<td>${v ? exPrice(v.lo) : '—'}</td>`).join('')}<td>${r.d >= 0.005 ? hPct(r.d) : '—'}</td></tr>`).join('')}</table>` : '<p>Aucun bien ne se vend sur deux marchés à la fois.</p>'}`;
  return h + finTile([['Contrats en cours', fmt(C.length)], ['Échangé par mois', eN(b.trade)], ['Personnel', (s => `${fmtP(s.Q)} Q, ${fmtP(s.N)} N`)(exchange().staff.inter || { Q: 0, N: 0 })]]) + finSplit(a, p, 'half');
}
// ---------- Les finances de la Bourse ----------
function exchangeMoneyHtml() {
  const X = exchange(), H = X.hist.slice(0, 12), n = H.length || 1, av = k => H.length ? H.reduce((t, r) => t + r[k], 0) / n : X.now[k], W = exchangeWages(), be = X.rate > 0 ? W / X.rate : 0, nm = k => { if (k === 'inter') return 'Entre districts'; const x = bourseList().find(y => String(y.key) === String(k)); return x ? exName(x) : null; }, N = exLast();
  const h = '<h3>Finances de la Bourse</h3>' + finTile([['En caisse', eN(X.cash)], ['Commissions par mois', eN(av('comm'))], ['Paie par mois', eN(W)], ['Aide du Trésor par mois', eN(av('aid')), av('aid') >= 1 ? 'neg' : ''], ['Versé au Trésor depuis l’ouverture', eN(X.given || 0)]]);
  const t = `<h3>Ses directions</h3><table class="grid even free"><tr><th>Direction</th><th>Personnel</th><th>Paie par mois</th><th>Commissions</th><th>Reste</th></tr>${exchangeDesks().map(k => { const s = X.staff[k] || { Q: 0, N: 0 }, p = s.Q * WAGES.Q + s.N * WAGES.N, c = (N.by[k] || {}).comm || 0; return `<tr><td>${nm(k) || '—'}</td><td>${fmtP(s.Q)} Q, ${fmtP(s.N)} N${s.Q < BOURSE.desk.Q || s.N < BOURSE.desk.N ? ' <span class="warn">incomplet</span>' : ''}</td><td>${eN(p)}</td><td>${eN(c)}</td><td>${hNeg(c - p)}</td></tr>`; }).join('')}</table>${exchangeDesks().includes('inter') ? '<p class="sub">Les commissions entre districts sont aussi comptées au marché de l’acheteur.</p>' : ''}
    <h3>La commission</h3><p><input type="number" min="${BOURSE.commissionMin * 100}" max="${BOURSE.commissionMax * 100}" step="0.1" value="${Math.round(X.rate * 1000) / 10}" data-rate="exchange" class="small"> % de chaque livraison, payés par l’acheteur.</p><p>${W > 0 ? `À ce taux, la Bourse couvre sa paie à partir de <b>${eN(be)}</b> d’échanges par mois. Elle en fait ${eN(av('trade'))}.` : 'Elle n’a encore personne à payer.'}</p><p class="sub">Tant que les marchés sont petits, le Trésor complète. Le 1er janvier, ce qui dépasse ${fmt(BOURSE.keepMonths)} mois de paie va au Trésor. Deux sites d’une même entreprise ne paient rien.</p>`;
  const R = H.slice(0, 10), m = `<h3>Mois par mois</h3>${R.length ? `<table class="grid even free"><tr><th>Mois</th><th>Échangé</th><th>Commissions</th><th>Paie</th><th>Aide</th></tr>${R.map(r => `<tr><td>${monthName(r.day)}</td><td>${eN(r.trade)}</td><td>${eN(r.comm)}</td><td>${eN(r.wages)}</td><td>${r.aid >= 0.5 ? eN(r.aid) : '—'}</td></tr>`).join('')}</table>` : note('Le premier mois se ferme bientôt.')}`;
  return h + finSplit(t, m, 'half');
}

// ---------- Les centrales : une ligne chacune (demandes, contrats, sans preneur) et une fiche courte (lot V4A-1c) ----------
// Regroupées par caisse : la centrale d'achat public, la centrale d'export (un point de réception par port), puis les centrales de ville
function centralesView() {
  const C = state.centrales;
  if (!C) return [];
  return Object.keys(C.accts).filter(k => !k.startsWith('build:')).map(k => { // les chantiers ont leur ligne à part
    const e = C.accts[k], sites = C.sites.filter(z => z.acct === k), ids = new Set(sites.map(z => z.id));
    const stock = {};
    for (const z of sites) for (const g of new Set([...Object.keys(z.paid), ...Object.keys(z.out || {})])) { const q = ownedBy(z, g); if (q > 0.05) stock[g] = (stock[g] || 0) + q; }
    const demands = sites.reduce((t, z) => t + (z.specs || []).length, 0);
    const contracts = activeContracts().filter(c => ids.has(c.siteTo));
    const unmet = [];
    for (const B of allBourses()) for (const u of B.unmet) if (ids.has(u.site)) unmet.push(u);
    const carts = state.transports.filter(o => o.payer === k);
    return { key: k, e, sites, stock, demands, contracts, unmet, carts };
  });
}
// Les acheteurs : les sites, les chantiers, puis chaque centrale ; un clic sur une centrale montre ce qui lui manque
function buyersHtml() {
  const L = centralesView().filter(x => x.demands || x.contracts.length || x.e.cash >= 1 || (x.e.advance || 0) >= 1), un = B => (ids, b) => B.reduce((t, x) => t + x.unmet.filter(u => ids(u.site)).length, 0), U = un(allBourses()), bs = centralSites().filter(z => z.kind === 'build'), bids = new Set(bs.map(z => z.id)), cur = L.find(x => x.key === ui.exBuyer);
  const line = (n, d, c, u, cash, adv) => `<tr><td>${n}</td><td>${fmt(d)}</td><td>${fmt(c)}</td><td>${u ? `<span class="warn">${fmt(u)}</span>` : '—'}</td><td>${cash}</td><td>${adv}</td></tr>`;
  let h = '<h3>Acheteurs</h3><table class="grid even free"><tr><th></th><th>Demandes</th><th>Contrats</th><th>Sans vendeur</th><th>Caisse</th><th>Avance du Trésor</th></tr>';
  h += line('Sites et ateliers', state.facilities.filter(f => !f.ruin).reduce((t, f) => t + demandSpecs(f).length, 0), activeContracts().filter(c => c.siteTo > 0).length, U(id => id > 0), '—', '—') + line('Chantiers', bs.reduce((t, z) => t + (z.specs || []).length, 0), activeContracts().filter(c => bids.has(c.siteTo)).length, U(id => bids.has(id)), '—', '—');
  for (const x of L.slice(0, 7)) h += line(`<a href="#" class="lk" data-action="eco-set" data-k="exBuyer" data-v="${x === cur ? '' : x.key}">${x.e.name}</a>`, x.demands, x.contracts.length, x.unmet.length, eN(x.e.cash), (x.e.advance || 0) >= 1 ? eN(x.e.advance) : '—');
  h += '</table>';
  if (cur) { const S = Object.entries(cur.stock).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g, q]) => qtyLabel(g, q)); h += `<p><b>${cur.e.name}</b> : ${S.length ? `en stock ${S.join(', ')}` : 'rien en stock'}. ${cur.unmet.length ? `Il lui manque ${cur.unmet.slice(0, 5).map(u => `${GOODS[u.good].name.toLowerCase()} (${qtyLabel(u.good, u.flowMonthly)} par mois)`).join(', ')}.` : 'Il ne lui manque rien.'}</p>`; }
  return h;
}
