'use strict';
// Rasi – page « Bourse » (lot V4A-1a) : par district et par produit, l'offre et la demande de la semaine (débit mensuel), les contrats en vigueur,
// ce qui reste sans preneur des deux côtés et le couloir des prix ; un clic sur un produit ouvre ses contrats.
// Elle ne dit que ce que la bourse fait : elle n'apparie que les unités de production (intrants et outils, production à vendre).

const bourseList = () => [...(state.districts || []).filter(d => d.bourse).map(d => ({ key: d.id, name: d.name, B: d.bourse, d })),
  ...(state.bourseHD ? [{ key: 0, name: 'Hors district', B: state.bourseHD, d: null }] : [])];
const bourseSiteName = id => { const z = id < 0 ? siteById(id) : null; if (z) return `${z.name} (${cellName(cellOf(z))})`; const f = byId(state.facilities, id); return f ? `${siteLabel(f)} (${cellName(f)})` : 'établissement disparu'; };
function bourseHtml() {
  const list = bourseList();
  let html = '<h3>Bourse</h3>';
  if (!list.length) return html + '<p>Aucune bourse pour l’instant : la bourse de la capitale s’ouvre avec son district.</p>';
  const sel = list.find(x => String(x.key) === String(ui.bourseKey)) || list[0], B = sel.B;
  html += `<p>Chaque semaine, les unités de production (sites de l’État et sociétés privées) y publient ce qu’elles ont à vendre et ce que leur production consomme (intrants et outils). L’offre la moins chère passe en premier, les contrats peuvent être partiels des deux côtés, l’acheteur paie un prix rendu chez lui (le vendeur réserve et paie le transport) et une commission de ${fmt(BOURSE.commission * 1000)} pour mille au district. La bourse de la capitale sert aussi tout ce qui est hors district. Les ventes à la Société, à la réserve, et aux chantiers gardent leurs règles ; les centrales d’achat public, d’export et de ville achètent à la bourse comme les unités de production (les commerçants ne s’approvisionnent plus qu’auprès de la centrale de leur ville).</p>`;
  { // chiffres clés : le pays, puis le district choisi (contrats, débit échangé et sans preneur par mois, commission, avances du Trésor)
    const sum = (Bs, f) => Bs.reduce((t, b) => t + f(b), 0), flowOf = (b, k) => Object.values(b.week).reduce((t, w) => t + (w[k] || 0), 0);
    const line = (name, Bs) => `<tr><td><b>${name}</b></td><td>${fmt(sum(Bs, b => b.contracts.length))}</td><td>${fmt(sum(Bs, b => flowOf(b, 'inForceQ')))}</td><td>${fmt(sum(Bs, b => flowOf(b, 'unmetDemandQ')))}</td><td>${fmt(sum(Bs, b => flowOf(b, 'unmetOfferQ')))}</td><td>${fmt(sum(Bs, b => b.commission || 0))}</td></tr>`;
    const adv = Object.values(state.enterprises).reduce((t, e) => t + (e.advance || 0), 0) + (state.centrales ? Object.values(state.centrales.accts).reduce((t, e) => t + (e.advance || 0), 0) : 0);
    html += '<table class="grid"><tr><th></th><th>Contrats en vigueur</th><th>Débit sous contrat (unités/mois)</th><th>Demande sans preneur</th><th>Offre sans preneur</th><th>Commission encaissée</th></tr>'
      + line('Pays', list.map(x => x.B)) + (list.length > 1 ? line(sel.name, [B]) : '') + `</table><p><small>Avances du Trésor en cours aux entreprises publiques et aux centrales : ${fmt(adv)}.</small></p>`;
  }
  if (list.length > 1) html += '<div class="form">' + list.map(x => button('bourse-good', x.name, `data-key="${x.key}" data-good="" ${x === sel ? 'class="small on"' : 'class="small"'}`)).join(' ') + '</div>';
  html += centralesHtml();
  const bourseAvgCell = g => { const h = (state.avgHist || {})[g]; return h && h[0] != null ? fmt(h[0]) : '—'; };
  const bourseTrendCell = g => { const h = (state.avgHist || {})[g]; return h && h[0] != null && h[4] != null && h[4] > 0 ? `${fmtSigned((h[0] / h[4] - 1) * 100)} %` : '—'; };
  const week = Object.entries(B.week).filter(([g]) => GOODS[g]).sort((a, b) => (b[1].offerQ + b[1].demandQ) - (a[1].offerQ + a[1].demandQ)).slice(0, BOURSE.topOnPage);
  const act = B.contracts.length, late = B.contracts.filter(c => c.status !== 'valid').length;
  html += `<p><b>${sel.name}</b> : ${fmt(act)} contrat${act > 1 ? 's' : ''} en vigueur${late ? ` (dont ${fmt(late)} en retard)` : ''}, ${fmt(B.signed || 0)} signés depuis l’ouverture, commission encaissée ${sel.d ? fmt(B.commission || 0) : '0 (aucun district pour la recevoir)'}.</p>`;
  if (!week.length) return html + '<p>Aucune annonce cette semaine.</p>';
  const goodSel = ui.bourseGood && GOODS[ui.bourseGood] && String(ui.bourseKey) === String(sel.key) ? ui.bourseGood : week[0][0];
  const q = (g, v) => v > 0.005 ? qtyLabel(g, v) : '—';
  let left = '<table class="grid"><tr><th>Produit</th><th>Offre / mois</th><th>Demande / mois</th><th>Sous contrat / mois</th><th>Offre sans preneur</th><th>Demande sans preneur</th><th>Prix le plus bas</th><th>Prix le plus haut</th><th>Moyenne des contrats</th><th>Tendance 4 sem.</th></tr>';
  for (const [g, w] of week) {
    left += `<tr${g === goodSel ? ' class="sel"' : ''}><td>${button('bourse-good', GOODS[g].name, `data-key="${sel.key}" data-good="${g}" class="small"`)}</td><td>${q(g, w.offerQ)}</td><td>${q(g, w.demandQ)}</td><td>${q(g, w.inForceQ)}</td>`
      + `<td class="${w.unmetOfferQ > 0.005 ? 'warn' : ''}">${q(g, w.unmetOfferQ)}</td><td class="${w.unmetDemandQ > 0.005 ? 'warn' : ''}">${q(g, w.unmetDemandQ)}</td>`
      + `<td>${w.lo === null ? '—' : fmt(w.lo)}</td><td>${w.hi === null ? '—' : fmt(w.hi)}</td><td>${bourseAvgCell(g)}</td><td>${bourseTrendCell(g)}</td></tr>`;
  }
  left += '</table>';
  const cs = bourseContractsOf(B, goodSel).slice(0, 14);
  let right = `<h4>Contrats : ${GOODS[goodSel].name.toLowerCase()}</h4>`;
  right += cs.length ? '<table class="grid"><tr><th>Vendeur</th><th>Acheteur</th><th>Débit / mois</th><th>Prix rendu</th><th>Dont transport</th><th>Livré</th><th>État</th><th>Échéance</th></tr>'
    + cs.map(c => `<tr><td>${bourseSiteName(c.siteFrom)}</td><td>${bourseSiteName(c.siteTo)}</td><td>${qtyLabel(goodSel, c.flowMonthly)}</td><td>${fmt(c.sellerPays ? c.unitPrice : c.unitPrice + c.transportCost)}</td><td>${fmt(c.transportCost)}</td><td>${qtyLabel(goodSel, c.delivered)}</td>`
      + `<td class="${c.status === 'valid' ? '' : 'warn'}">${CONTRACT_STATUS[c.status] || c.status}${c.scope === 'interdistrict' ? ' (entre districts)' : ''}</td><td>${shortDate(c.endDay)}</td></tr>`).join('') + '</table>'
    : '<p>Aucun contrat pour ce produit.</p>';
  html += `<div style="display:grid;grid-template-columns:1.25fr 1fr;gap:14px;align-items:start"><div>${left}</div><div>${right}</div></div>`;
  html += '<p><small>Débits en unités du bien par mois. « Sans preneur » : ce qui reste de l’offre ou de la demande après l’appariement de la semaine. Une demande sans preneur pour un bien que le pays peut importer est importée par la Société nationale, sans licence.</small></p>';
  return html;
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
function centralesHtml() {
  const L = centralesView();
  const stockTxt = s => { const l = Object.entries(s).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g, q]) => qtyLabel(g, q)); return l.length ? l.join(', ') : '—'; };
  // la ligne des unités de production : ce qu'elles demandent, reçoivent (contrats livrés) et ce qui reste sans preneur
  const units = { demands: 0, contracts: 0, unmet: 0 };
  for (const B of allBourses()) { units.contracts += B.contracts.filter(c => c.siteTo > 0).length; units.unmet += B.unmet.filter(u => u.site > 0).length; }
  units.demands = state.facilities.filter(f => !f.ruin).reduce((t, f) => t + demandSpecs(f).length, 0);
  let html = '<table class="grid"><tr><th>Acheteur</th><th>Demandes</th><th>Contrats en vigueur</th><th>Sans preneur</th><th>Stock</th><th>Caisse</th><th>Avance du Trésor</th></tr>';
  html += `<tr><td>Unités de production</td><td>${fmt(units.demands)}</td><td>${fmt(units.contracts)}</td><td class="${units.unmet ? 'warn' : ''}">${fmt(units.unmet)}</td><td colspan="3">intrants et outils des sites de l’État et des sociétés</td></tr>`;
  // lot V4A-1b-chantiers : chaque chantier en cours (public, de district, privé) est un acheteur à part ; une ligne pour tous
  const bs = centralSites().filter(z => z.kind === 'build'), bids = new Set(bs.map(z => z.id)), bu = [];
  for (const B of allBourses()) for (const u of B.unmet) if (bids.has(u.site)) bu.push(u);
  html += `<tr><td>Chantiers</td><td>${fmt(bs.reduce((t, z) => t + (z.specs || []).length, 0))}</td><td>${fmt(activeContracts().filter(c => bids.has(c.siteTo)).length)}</td><td class="${bu.length ? 'warn' : ''}">${fmt(bu.length)}</td><td colspan="3">${fmt(bs.length)} chantier${bs.length > 1 ? 's' : ''} en cours : chacun demande ce qu’il lui faut pour ${fmt(LOGISTICS.lotCoverWeeks)} semaines de travaux et le paie sur son financement ; sa fiche dit où en est chaque matériau</td></tr>`;
  for (const x of L) html += `<tr${x.key === ui.bourseCentrale ? ' class="sel"' : ''}><td>${button('bourse-central', x.e.name, `data-key="${x.key}" class="small"`)}</td><td>${fmt(x.demands)}</td><td>${fmt(x.contracts.length)}</td>`
    + `<td class="${x.unmet.length ? 'warn' : ''}">${fmt(x.unmet.length)}</td><td>${stockTxt(x.stock)}</td><td>${fmt(x.e.cash)}</td><td>${fmt(x.e.advance || 0)}</td></tr>`;
  html += '</table>';
  const sel = L.find(x => x.key === ui.bourseCentrale);
  if (sel && sel.key === 'ville') { // une ligne par centrale de ville : sa ville, son stock, les ordres de ses commerçants de la semaine passée
    html += `<div class="panel"><h4>${sel.e.name}</h4><p>Une centrale par marché de commerçants, une caisse commune : caisse ${fmt(sel.e.cash)}, avance du Trésor ${fmt(sel.e.advance || 0)}. Elle livre les commerçants au coût rendu plus ${fmt(CENTRALES.villeMargin * 100)} %, avec un stock d’un mois de leurs ventes.</p>`
      + '<table class="grid"><tr><th>Ville</th><th>Entrepôt</th><th>Stock</th><th>Ordres de la semaine</th><th>Servis</th><th>Ruptures</th><th>Charrettes</th></tr>'
      + sel.sites.map(z => {
        const o = Object.values(z.last || {}).reduce((t, v) => t + v.ord, 0), got = Object.values(z.last || {}).reduce((t, v) => t + v.got, 0);
        const miss = Object.entries(z.last || {}).filter(([g, v]) => v.ord > 0.5 && v.ord - v.got > 0.2 * v.ord).sort((a, b) => (b[1].ord - b[1].got) - (a[1].ord - a[1].got)).slice(0, 3).map(([g]) => GOODS[g].name.toLowerCase());
        const st = {}; for (const g of Object.keys(z.paid)) { const q = ownedBy(z, g); if (q > 0.05) st[g] = q; }
        const carts = state.transports.filter(t => t.payer === 'ville' && t.to === z.depotId).length;
        return `<tr><td>${z.market in state.markets ? marketName(state.markets[z.market]) : '—'}</td><td>${(depotById(z.depotId) || { name: '—' }).name}${z.noStock ? '<br><small class="warn">sans entrepôt : flux tendu, pas de stock</small>' : ''}</td><td>${stockTxt(st)}</td><td>${fmt(o)}</td><td>${fmt(got)}</td><td class="${miss.length ? 'warn' : ''}">${miss.length ? miss.join(', ') : '—'}</td><td>${fmt(carts)}</td></tr>`;
      }).join('') + '</table></div>';
  } else if (sel) {
    const miss = sel.unmet.slice(0, 6).map(u => `${GOODS[u.good].name.toLowerCase()} (${qtyLabel(u.good, u.flowMonthly)} par mois)`);
    const cartsQ = sel.carts.reduce((t, o) => t + o.qty, 0);
    html += `<div class="panel"><h4>${sel.e.name}</h4><p>Stock : ${stockTxt(sel.stock)}. Caisse ${fmt(sel.e.cash)}, avance du Trésor ${fmt(sel.e.advance || 0)} (reçue ${fmt(sel.e.advanced || 0)} depuis l’ouverture). `
      + `${fmt(sel.demands)} demande${sel.demands > 1 ? 's' : ''} publiée${sel.demands > 1 ? 's' : ''}, ${fmt(sel.contracts.length)} contrat${sel.contracts.length > 1 ? 's' : ''} en vigueur. `
      + `Charrettes : ${sel.carts.length ? `${fmt(sel.carts.length)} livraison${sel.carts.length > 1 ? 's' : ''} en attente de départ (${fmt(cartsQ)} unités), payées par la caisse de la centrale` : 'aucune livraison en attente'}. `
      + `${miss.length ? 'Ce qui manque, sans preneur à la bourse : ' + miss.join(', ') + '.' : 'Rien ne manque : toutes ses demandes ont un contrat.'}</p></div>`;
  }
  return html;
}
