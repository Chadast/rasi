'use strict';
// Rasi – interface : Commerce › Réserve stratégique (lot R8, partie 4). La règle est dans sim_reserve.js.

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
  html = finTile([['Valeur de la réserve', fmt(Math.round(reserveValue()))], [`Dépensé en ${cap.year}`, capV > 0 ? `${fmt(Math.round(cap.spent))} sur ${fmt(Math.round(capV))}` : 'aucun budget', capV <= 0 || cap.spent >= capV ? 'neg' : ''], ['Perdu en stockage cette année', fmt(Math.round(lostV))], ['Budget', goBtn('Plafonds annuels', 'finance', 'Budget', ENT_CAP_PAGE)]]);
  const goods = Object.keys(R.goods), q = (g, v) => v < 0.05 ? '—' : `${eQ(v)} ${GOODS[g].unit}`;
  // Ce que dit la bourse, en mots ; le chiffre est au survol (sans demande, il n'a pas de sens)
  const mood = g => { const e = (state.spread || {})[g], thr = spreadThreshold(g); if (!e || e.spread === null) return '—'; const tip = `Demande moins offre, sur la demande : ${e.spread < -1 ? 'plus de deux fois trop d’offre' : fmtSigned(Math.round(e.spread * 100)) + ' %'}. Elle agit au-delà de ${fmt(thr * 100)} %.`;
    return `<span title="${esc(tip)}">${e.spread > thr ? 'il en manque : elle vend' : e.spread < -thr ? 'il y en a trop : elle achète' : 'équilibrée : elle attend'}</span>`; };
  html += '<table class="grid even resv"><tr><th>Bien</th><th>En réserve</th><th title="En semaines de consommation du pays.">Cible</th><th>Elle couvre</th><th>La bourse</th><th>Avancement</th><th>Acheté cette année</th><th>Sorti cette année</th><th title="Elle vend seule quand le bien manque ou en cas de famine.">Seule</th><th title="Vendre à la bourse, ou importer : le Trésor paie, sur le budget de la réserve.">Vendre ou importer</th></tr>';
  for (const g of goods) {
    const r = R.goods[g], y = reserveYear(g), st = reserveStoreOf(g), u = reserveWeeklyUse(g);
    const state_ = !st ? `<span class="warn">pas d’entrepôt</span> ${prep('reserveStore_' + g)}` : (r.status || '—').replace(/^budget.*/, capV > 0 ? 'budget dépensé' : 'aucun budget voté');
    html += `<tr><td>${GOODS[g].name}</td><td title="${st ? esc(`Entrepôt de ${fmt(WAREHOUSE.capacityT)} t, soit ${fmt(reserveCapacityQ(g))} ${GOODS[g].unit}`) : ''}">${r.qty < 0.05 ? 'vide' : q(g, r.qty)}</td>`
      + `<td><input type="number" min="0" max="${RESERVE.maxTargetWeeks}" step="1" value="${r.target}" data-reserve-target="${g}" class="small" title="semaines"></td>`
      + `<td title="${esc(`Le pays en consomme ${u > 0 ? q(g, u) : 'rien'} par semaine`)}">${u > 0 ? `${fmtP(r.qty / u)} sem.` : '—'}</td><td>${mood(g)}</td>`
      + `<td>${r.relUntil >= state.day && r.lastRel > 0 ? `<span class="warn">débloquée : ${r.relWhy}</span>` : state_}</td>`
      + `<td>${q(g, y.bought)}</td><td>${q(g, y.released)}</td><td><input type="checkbox" data-reserve-auto="${g}"${r.auto ? ' checked' : ''}></td>`
      + `<td>${st ? `<input type="number" min="0" step="1" value="0" id="reserveRel_${g}" class="small"> ${r.qty >= 0.05 ? button('reserve-release', 'Vendre', `data-good="${g}"`) : ''} ${bestRoute(g) && !GOODS[g].localOnly ? button('reserve-import', 'Importer', `data-good="${g}" title="${esc(`Rendu au port : ${fmt(importParity(g))} l’unité. Place pour ${cargo(g, reserveOrderMax(g))}.`)}"`) : ''}` : '—'}</td></tr>`;
  }
  html += '</table>';
  const addable = RESERVE_GOODS.filter(g => !R.goods[g]);
  if (addable.length) html += `<p>Ajouter un bien à la réserve : <select id="reserveAddSel">${addable.map(g => `<option value="${g}">${GOODS[g].name}</option>`).join('')}</select> ${button('reserve-add', 'Ajouter')}</p>`;
  const recent = Object.entries(R.goods).filter(([, r]) => r.notFound >= 4 && r.target > 0).map(([g, r]) => `${GOODS[g].name.toLowerCase()} (${fmt(r.notFound)} semaines)`);
  if (recent.length) html += `<p><span class="warn">Introuvable dans le pays :</span> ${recent.join(', ')}. Au bout de ${fmt(RESERVE.notFoundWeeks)} semaines, un dossier d’importation spéciale arrive au Gouverneur.</p>`;
  return html + note(`Elle suit le spread de la bourse de chaque bien, (volume demandé − volume offert) ÷ volume demandé sur 4 semaines (la demande compte celle des commerçants). Au-dessus de +${fmt(SPREAD.threshold * 100)} % (+${fmt(SPREAD.foodThreshold * 100)} % pour les vivres), elle vend à la ${DISTRIBUTION.name}, au prix de la bourse, juste de quoi le ramener au seuil, tant que le déblocage automatique est coché. En dessous de −${fmt(SPREAD.threshold * 100)} % (−${fmt(SPREAD.foodThreshold * 100)} %), elle achète aux producteurs le surplus sans preneur, à leur coût moyen, juste de quoi le ramener au seuil, jusqu’à sa cible ; jamais à l’importation sans votre ordre, jamais au stock de la ${DISTRIBUTION.name}, et jamais quand le bien manque déjà dans le pays (stock libre sous ${fmt(RESERVE.shortWeeks)} semaines de consommation). Elle se débloque aussi seule en cas de rupture (stock libre du pays sous ${fmt(RESERVE.shortWeeks)} semaines, rien qui arrive) ou de famine (couverture alimentaire sous ${fmt(HEALTH.famineBelow * 100)} %), et s’arrête ${fmt(RESERVE.stopWeeks)} semaines après la fin de la condition. Elle vend à la ${DISTRIBUTION.name} au coût d’achat moyen. Les vivres perdent ${fmt(RESERVE.storageLossMonth.food * 100)} % par mois (pertes de stockage). Son stock est à part : jamais vendu aux commerçants, jamais exporté, jamais compté comme stock libre du pays. Une dépense de la réserve est une dépense en capital ; son plafond annuel se règle aux Finances.`);
}
