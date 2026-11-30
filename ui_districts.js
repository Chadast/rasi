'use strict';
// Rasi – page Intérieur › Districts (lot A1) : territoire, caisse, recettes et dépenses du mois, marchés et leurs extensions.

// Le chantier d'un marché dans un district : en cours (avancement), ou en attente d'argent
function districtMarketWorkText(d, m) {
  const parts = [];
  for (const type of ['marketShops', 'marketDepots']) {
    const ps = state.projects.filter(p => p.type === type && p.x === m.x && p.y === m.y && ['planned', 'queued', 'active'].includes(p.status));
    if (!ps.length) continue;
    const own = ps.filter(p => p.district === d.id), act = ps.filter(p => p.status === 'active');
    parts.push(`${fmt(ps.length)} extension${ps.length > 1 ? 's' : ''} (${MARKET_EXT[type]}) ${own.length === ps.length ? 'du district' : own.length ? 'dont ' + fmt(own.length) + ' du district' : 'de l’État'}, ${act.length ? fmt(act.length) + ' en cours, au plus avancé ' + fmt(Math.max(...act.map(p => p.progress)) * 100) + ' %' : 'en attente'}${own.length && own[0].blockers && own[0].blockers.length ? ` (${own[0].blockers[0]})` : ''}`);
  }
  if (d.wait && d.wait.market === marketName(m)) parts.push(`<span class="warn">attend l’argent : ${fmt(d.wait.have)} sur ${fmt(d.wait.need)}${d.wait.why ? ` (${d.wait.why})` : ''}</span>`);
  return parts.length ? parts.join(' ; ') : '—';
}
function districtsPageHtml() {
  const D = state.districts || [], pop = totalPopulation(), reg = registeredPop(), pops = marketPops();
  const eff = districtRateEff(), set = districtRateSet();
  let html = `<h3>Districts</h3><p>Un bourg (ou la capitale) de ${fmt(DISTRICT.minPop)} habitants devient un district : il tient les cases à ${fmt(DISTRICT.radius)} cases autour de lui (${fmt(DISTRICT.radius * MAP.cellKm)} km), jusqu’au fleuve sans le passer. `
    + `Chaque district a sa caisse : elle reçoit les loyers des places de marché de son territoire et l’impôt du district sur le revenu, et elle paie les extensions de marché que le district bâtit lui-même (une boutique pour ${fmt(DISTRICT.peoplePerShop)} habitants servis, plus si des commerçants attendent une place).</p>`;
  html += `<div class="form">Impôt du district sur le revenu <input type="number" min="0" max="${fmt(taxMax() * 100)}" step="0.5" value="${Math.round(set * 1000) / 10}" data-rate="district" class="small"> % (un seul taux pour tous les districts, en plus de l’impôt de l’État : ${fmt(state.taxRate * 100)} %, au plus ${fmt(taxMax() * 100)} % à eux deux)</div>`;
  if (eff < set - 1e-9) html += `<p class="warn">Le taux appliqué est de ${fmt(eff * 100)} % : l’impôt de l’État et celui du district ne dépassent jamais ${fmt(taxMax() * 100)} % à eux deux.</p>`;
  if (!D.length) return html + '<p>Aucun district pour l’instant.</p>' + districtCivilHtml(pop, reg);
  html += '<table class="grid"><tr><th>District</th><th>Siège</th><th>Depuis</th><th>Habitants</th><th>Cases</th><th>Bourgs</th><th>Chef</th><th>Caisse</th><th>Loyers du mois</th><th>Impôt du mois</th><th>Chantiers du mois</th></tr>'
    + D.map(d => {
      ensureDistrictFinance(d);
      const m = d.month, towns = state.towns.filter(t => districtOf(cellAt(t.x, t.y)) === d).length;
      return `<tr><td>${d.name}</td><td>${cellName(d)}</td><td>${shortDate(d.day)}</td><td>${fmt(districtPop(d))}</td><td>${fmt(districtCells(d).length)}</td><td>${fmt(towns)}</td><td>${d.chief.name}, ${fmt(d.chief.age)} ans, ${d.chief.ethnicity}</td>`
        + `<td>${fmt(d.cash)}</td><td>${fmt(m.rents)}</td><td>${fmt(m.tax)}</td><td>${fmt(m.works)}</td></tr>`;
    }).join('') + '</table>';
  for (const d of D) {
    const ms = districtMarkets(d), h = d.hist.slice(0, 12), sum = k => h.reduce((t, r) => t + r[k], 0);
    html += `<h4>${d.name} : marchés</h4>`;
    html += ms.length ? '<table class="grid"><tr><th>Marché</th><th>Habitants servis</th><th>Boutiques prises / total</th><th>Cible</th><th>Candidats en attente</th><th>Dépôts pris / total</th><th>Chantier</th></tr>'
      + ms.map(m => `<tr><td>${marketName(m)}</td><td>${fmtP(pops[m.key] || 0)}</td><td>${fmt(placesUsedShops(m))} / ${fmt(m.shops || 0)}</td><td>${fmt(marketTarget(m, pops))}</td>`
        + `<td>${fmt((m.shopQueue || []).length)} pour une boutique, ${fmt((m.depotQueue || []).length)} pour un dépôt</td><td>${fmt(placesUsedDepots(m))} / ${fmt(m.depots || 0)}</td><td>${districtMarketWorkText(d, m)}</td></tr>`).join('') + '</table>'
      : '<p>Aucun marché sur ce territoire.</p>';
    html += h.length ? `<p><small>Les ${fmt(h.length)} derniers mois clos : loyers ${fmt(sum('rents'))}, impôt ${fmt(sum('tax'))}, chantiers ${fmt(sum('works'))}.</small></p>` : '';
  }
  return html + districtCivilHtml(pop, reg);
}
function districtCivilHtml(pop, reg) {
  return `<h3>État civil</h3><p>Population enregistrée : <b>${fmtP(reg)}</b> sur ${fmtP(pop)} (${fmt(pop ? reg / pop * 100 : 0)} %), à ${fmt(OFFICE_TYPES.civil.registerCells * MAP.cellKm)} km d’un bureau de l’état civil.</p>`;
}
