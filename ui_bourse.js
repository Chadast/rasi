'use strict';
// Rasi – page « Bourse » (lot V4A-1a) : par district et par produit, l'offre et la demande de la semaine (débit mensuel), les contrats en vigueur,
// ce qui reste sans preneur des deux côtés et le couloir des prix ; un clic sur un produit ouvre ses contrats.
// Elle ne dit que ce que la bourse fait : elle n'apparie que les unités de production (intrants et outils, production à vendre).

const bourseList = () => [...(state.districts || []).filter(d => d.bourse).map(d => ({ key: d.id, name: d.name, B: d.bourse, d })),
  ...(state.bourseHD ? [{ key: 0, name: 'Hors district', B: state.bourseHD, d: null }] : [])];
const bourseSiteName = id => { const f = byId(state.facilities, id); return f ? `${siteLabel(f)} (${cellName(f)})` : 'établissement disparu'; };
function bourseHtml() {
  const list = bourseList();
  let html = '<h3>Bourse</h3>';
  if (!list.length) return html + '<p>Aucune bourse pour l’instant : la bourse de la capitale s’ouvre avec son district.</p>';
  const sel = list.find(x => String(x.key) === String(ui.bourseKey)) || list[0], B = sel.B;
  html += `<p>Chaque semaine, les unités de production (sites de l’État et sociétés privées) y publient ce qu’elles ont à vendre et ce que leur production consomme (intrants et outils). L’offre la moins chère passe en premier, les contrats peuvent être partiels des deux côtés, l’acheteur paie le prix du vendeur, le transport à la Société nationale de transport et une commission de ${fmt(BOURSE.commission * 1000)} pour mille au district. La bourse de la capitale sert aussi tout ce qui est hors district. Les ventes aux commerçants, à la Société, à la réserve, à l’export et aux chantiers gardent leurs règles.</p>`;
  if (list.length > 1) html += '<div class="form">' + list.map(x => button('bourse-good', x.name, `data-key="${x.key}" data-good="" ${x === sel ? 'class="small on"' : 'class="small"'}`)).join(' ') + '</div>';
  const week = Object.entries(B.week).filter(([g]) => GOODS[g]).sort((a, b) => (b[1].offerQ + b[1].demandQ) - (a[1].offerQ + a[1].demandQ)).slice(0, BOURSE.topOnPage);
  const act = B.contracts.length, late = B.contracts.filter(c => c.status !== 'valid').length;
  html += `<p><b>${sel.name}</b> : ${fmt(act)} contrat${act > 1 ? 's' : ''} en vigueur${late ? ` (dont ${fmt(late)} en retard)` : ''}, ${fmt(B.signed || 0)} signés depuis l’ouverture, commission encaissée ${sel.d ? fmt(B.commission || 0) : '0 (aucun district pour la recevoir)'}.</p>`;
  if (!week.length) return html + '<p>Aucune annonce cette semaine.</p>';
  const goodSel = ui.bourseGood && GOODS[ui.bourseGood] && String(ui.bourseKey) === String(sel.key) ? ui.bourseGood : week[0][0];
  const q = (g, v) => v > 0.005 ? qtyLabel(g, v) : '—';
  let left = '<table class="grid"><tr><th>Produit</th><th>Offre / mois</th><th>Demande / mois</th><th>Sous contrat / mois</th><th>Offre sans preneur</th><th>Demande sans preneur</th><th>Prix le plus bas</th><th>Prix le plus haut</th></tr>';
  for (const [g, w] of week) {
    left += `<tr${g === goodSel ? ' class="sel"' : ''}><td>${button('bourse-good', GOODS[g].name, `data-key="${sel.key}" data-good="${g}" class="small"`)}</td><td>${q(g, w.offerQ)}</td><td>${q(g, w.demandQ)}</td><td>${q(g, w.inForceQ)}</td>`
      + `<td class="${w.unmetOfferQ > 0.005 ? 'warn' : ''}">${q(g, w.unmetOfferQ)}</td><td class="${w.unmetDemandQ > 0.005 ? 'warn' : ''}">${q(g, w.unmetDemandQ)}</td>`
      + `<td>${w.lo === null ? '—' : fmt(w.lo)}</td><td>${w.hi === null ? '—' : fmt(w.hi)}</td></tr>`;
  }
  left += '</table>';
  const cs = bourseContractsOf(B, goodSel).slice(0, 14);
  let right = `<h4>Contrats : ${GOODS[goodSel].name.toLowerCase()}</h4>`;
  right += cs.length ? '<table class="grid"><tr><th>Vendeur</th><th>Acheteur</th><th>Débit / mois</th><th>Prix</th><th>Transport / unité</th><th>Livré</th><th>État</th><th>Échéance</th></tr>'
    + cs.map(c => `<tr><td>${bourseSiteName(c.siteFrom)}</td><td>${bourseSiteName(c.siteTo)}</td><td>${qtyLabel(goodSel, c.flowMonthly)}</td><td>${fmt(c.unitPrice)}</td><td>${fmt(c.transportCost)}</td><td>${qtyLabel(goodSel, c.delivered)}</td>`
      + `<td class="${c.status === 'valid' ? '' : 'warn'}">${CONTRACT_STATUS[c.status] || c.status}${c.scope === 'interdistrict' ? ' (entre districts)' : ''}</td><td>${shortDate(c.endDay)}</td></tr>`).join('') + '</table>'
    : '<p>Aucun contrat pour ce produit.</p>';
  html += `<div style="display:grid;grid-template-columns:1.25fr 1fr;gap:14px;align-items:start"><div>${left}</div><div>${right}</div></div>`;
  html += '<p><small>Débits en unités du bien par mois. « Sans preneur » : ce qui reste de l’offre ou de la demande après l’appariement de la semaine. Une demande sans preneur pour un bien que le pays peut importer est importée par la Société nationale, sans licence.</small></p>';
  return html;
}
