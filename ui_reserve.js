'use strict';
// Rasi – interface : Commerce › Réserve stratégique (lot R8, partie 4). La règle est dans sim_reserve.js.

const RESERVE_PAGE = 'Réserve stratégique';
function reserveHtml() {
  const R = reserveState(), prep = type => `${button('prepare', 'Préparer', `data-type="${type}"`)}`;
  let html = '<h3>Réserve stratégique nationale</h3>';
  if (!R.agency) {
    const wip = state.projects.find(p => p.type === 'reserveAgency' && p.status !== 'done');
    html += `<p><span class="stamp">Pas d’agence</span> Sans l’agence de la réserve stratégique, pas de réserve : ni achat, ni stock, ni déblocage.</p>`
      + (wip ? `<p>Chantier : <a href="#" data-action="open-project" data-id="${wip.id}">${wip.name}</a>.</p>`
        : hqBuilt('commerce') ? `<p>${PROJECTS.reserveAgency.name} : ${prep('reserveAgency')} ou ${goBtn('Chantiers', 'construction')}</p>` : `<p>Il faut d’abord le bureau du commerce. ${goBtn('Chantiers', 'construction')}</p>`);
    return html + note('La réserve protège de la rupture et de la famine (pas des prix). Elle suit le spread de la bourse de chaque bien : elle achète aux producteurs leur surplus sans preneur, vend quand le bien manque, et se débloque seule en cas de rupture ou de famine. Une fois l’agence bâtie, chaque bien a son entrepôt dédié, près du port.');
  }
  const cap = annualCapState('reserve'), capV = cap.cap || annualCapAmount('reserve');
  let lostV = 0; for (const g in R.goods) { const y = R.goods[g].year; if (y && y.y === gameDate().getUTCFullYear()) lostV += y.lostValue; }
  html += kpis([['Valeur d’achat de la réserve', fmt(reserveValue())], [`Achats ${cap.year} / plafond`, `${fmt(cap.spent)} / ${fmt(capV)}`, cap.spent >= capV ? 'neg' : ''], ['Pertes de stockage (année)', fmt(lostV)]]);
  html += `<p>${goBtn('Régler le plafond annuel', 'finance', 'Budget', ENT_CAP_PAGE)}</p>`;
  const goods = Object.keys(R.goods);
  html += '<table class="grid"><tr><th>Bien</th><th>Stock</th><th>Cible (semaines)</th><th>Couverture</th><th>Spread de la bourse</th><th>État</th><th>Achats de l’année</th><th>Ventes et déblocages de l’année</th><th>Déblocage automatique</th><th>Débloquer</th></tr>';
  for (const g of goods) {
    const r = R.goods[g], y = reserveYear(g), st = reserveStoreOf(g), u = reserveWeeklyUse(g);
    const state_ = !st ? `<span class="warn">pas d’entrepôt de réserve</span> ${prep('reserveStore_' + g)}` : (r.status || '—');
    html += `<tr><td>${GOODS[g].name}</td><td>${qtyLabel(g, r.qty)}${st ? `<br><small>sur ${fmt(reserveCapacityQ(g))} (entrepôt de ${fmt(WAREHOUSE.capacityT)} t)</small>` : ''}</td>`
      + `<td><input type="number" min="0" max="${RESERVE.maxTargetWeeks}" step="1" value="${r.target}" data-reserve-target="${g}" class="small" style="width:4em"></td>`
      + `<td>${u > 0 ? fmt(r.qty / u) + ' sem.' : '—'}<br><small>consommation : ${fmt(u)} ${GOODS[g].unit} par semaine</small></td>`
      + `<td>${(() => { const e = (state.spread || {})[g], thr = spreadThreshold(g); if (!e || e.spread === null) return '—'; const sv = fmtSigned(e.spread * 100) || '0'; return `${sv} %<br><small>seuil ±${fmt(thr * 100)} % : ${e.spread > thr ? 'elle vend' : e.spread < -thr ? 'elle achète' : 'elle attend'}</small>`; })()}</td>`
      + `<td>${r.relUntil >= state.day && r.lastRel > 0 ? `<span class="warn">débloquée : ${r.relWhy}</span>` : state_}</td>`
      + `<td>${fmt(y.bought)} <small>(${fmt(y.boughtValue)})</small></td><td>${fmt(y.released)} <small>(${fmt(y.releasedValue)})</small>${y.lost > 0.005 ? `<br><small>pertes de stockage : ${fmt(y.lost)}</small>` : ''}</td>`
      + `<td><label><input type="checkbox" data-reserve-auto="${g}"${r.auto ? ' checked' : ''}> oui</label></td>`
      + `<td><input type="number" min="0" step="1" value="0" id="reserveRel_${g}" class="small" style="width:5em"> ${button('reserve-release', 'Débloquer', `data-good="${g}"`)}</td></tr>`;
  }
  html += '</table>';
  const addable = RESERVE_GOODS.filter(g => !R.goods[g]);
  if (addable.length) html += `<p>Ajouter un bien à la réserve : <select id="reserveAddSel">${addable.map(g => `<option value="${g}">${GOODS[g].name}</option>`).join('')}</select> ${button('reserve-add', 'Ajouter')}</p>`;
  const recent = Object.entries(R.goods).filter(([, r]) => r.notFound >= 4 && r.target > 0).map(([g, r]) => `${GOODS[g].name.toLowerCase()} (${fmt(r.notFound)} semaines)`);
  if (recent.length) html += `<p><span class="warn">Introuvable dans le pays :</span> ${recent.join(', ')}. Au bout de ${fmt(RESERVE.notFoundWeeks)} semaines, un dossier d’importation spéciale arrive au Gouverneur.</p>`;
  return html + note(`Elle suit le spread de la bourse de chaque bien, (volume demandé − volume offert) ÷ volume demandé sur 4 semaines (la demande compte celle des commerçants). Au-dessus de +${fmt(SPREAD.threshold * 100)} % (+${fmt(SPREAD.foodThreshold * 100)} % pour les vivres), elle vend à la ${DISTRIBUTION.name}, au prix de la bourse, juste de quoi le ramener au seuil, tant que le déblocage automatique est coché. En dessous de −${fmt(SPREAD.threshold * 100)} % (−${fmt(SPREAD.foodThreshold * 100)} %), elle achète aux producteurs le surplus sans preneur, à leur coût moyen, juste de quoi le ramener au seuil, jusqu’à sa cible ; jamais à l’importation, jamais au stock de la ${DISTRIBUTION.name}, et jamais quand le bien manque déjà dans le pays (stock libre sous ${fmt(RESERVE.shortWeeks)} semaines de consommation). Elle se débloque aussi seule en cas de rupture (stock libre du pays sous ${fmt(RESERVE.shortWeeks)} semaines, rien qui arrive) ou de famine (couverture alimentaire sous ${fmt(HEALTH.famineBelow * 100)} %), et s’arrête ${fmt(RESERVE.stopWeeks)} semaines après la fin de la condition. Elle vend à la ${DISTRIBUTION.name} au coût d’achat moyen. Les vivres perdent ${fmt(RESERVE.storageLossMonth.food * 100)} % par mois (pertes de stockage). Son stock est à part : jamais vendu aux commerçants, jamais exporté, jamais compté comme stock libre du pays. Une dépense de la réserve est une dépense en capital ; son plafond annuel se règle aux Finances.`);
}
