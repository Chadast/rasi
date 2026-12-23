'use strict';
// Rasi – interface : prospection (équipe, campagnes, cases à étudier, gisements) et prix intérieurs.

// ---------- Prospection (23 décembre 2026) : une région à la fois, sur la carte ; les gisements classés ----------
// Un nom de case qui ouvre sa fiche détaillée (et la choisit sur la carte)
const cellLink = c => `<a href="#" class="lk" data-action="cell-detail" data-x="${c.x}" data-y="${c.y}">${cityName(c)}</a>`;
const prospectGo = (page, text) => goBtn(text, 'mines', 'Prospection');
const DEPOSIT_INK = { limestone: '#7d7a6c', clay: '#a5562c', iron: '#3b3f46', coal: '#15171a', sulfur: '#b59a1c' };
const DEPOSIT_MARK = { limestone: 'C', clay: 'A', iron: 'F', coal: 'H', sulfur: 'S' };
// La carte : le terrain, un voile sur ce qui n'est pas cartographié, une pastille par gisement ; un clic choisit la région
function prospectMapHtml(cur) {
  const k = 22, S = MAP.size, M = prospectState().mission; let g = '';
  for (const c of state.cells) {
    const land = isLandCell(c), R = land ? regionOf(c) : null, [r, v, b] = (TERRAINS[c.terrain] || TERRAINS.plain).color;
    g += `<rect x="${c.x * k}" y="${c.y * k}" width="${k + 0.4}" height="${k + 0.4}" fill="rgb(${r},${v},${b})"${land ? ` data-action="eco-set" data-k="pxR" data-v="${R}"` : ''}><title>${land ? `${regionLabel(R)} : ${c.reconned ? 'cartographié' : 'inconnu'}` : 'Mer'}</title></rect>`;
    if (land && !c.reconned) g += `<rect x="${c.x * k}" y="${c.y * k}" width="${k + 0.4}" height="${k + 0.4}" class="veil${R === cur ? ' on' : ''}"/>`;
  }
  // Le contour de la région choisie
  for (const c of regionCells(cur)) for (const [dx, dy, x1, y1, x2, y2] of [[0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1]]) { const n = cellAt(c.x + dx, c.y + dy); if (!n || !isLandCell(n) || regionOf(n) !== cur) g += `<line x1="${(c.x + x1) * k}" y1="${(c.y + y1) * k}" x2="${(c.x + x2) * k}" y2="${(c.y + y2) * k}" class="edge"/>`; }
  for (const c of state.cells.filter(c => c.pop >= 1000)) g += `<rect x="${(c.x + 0.3) * k}" y="${(c.y + 0.3) * k}" width="${k * 0.4}" height="${k * 0.4}" class="town"><title>${esc(cityName(c))}</title></rect>`;
  for (const c of state.cells.filter(c => c.found)) g += `<g data-action="cell-detail" data-x="${c.x}" data-y="${c.y}"><circle cx="${(c.x + 0.5) * k}" cy="${(c.y + 0.5) * k}" r="${k * 0.42}" fill="${DEPOSIT_INK[c.found]}" class="${depositBusy(c) ? 'busy' : 'free'}"/><text x="${(c.x + 0.5) * k}" y="${(c.y + 0.5) * k + 4}">${DEPOSIT_MARK[c.found]}</text><title>${DEPOSITS[c.found]}, ${DEPOSIT_SIZES[c.foundSize || 'medium'].name}, ${esc(cityName(c))}${depositBusy(c) ? ' : exploité' : ''}</title></g>`;
  if (M) for (const c of (M.done < M.cells.length ? M.cells.slice(M.done, M.done + 1).map(i => state.cells[i]) : M.studies.filter(s => !s.done).slice(0, SURVEY.missionTeams).map(s => cellAt(s.x, s.y)))) g += `<text x="${(c.x + 0.5) * k}" y="${(c.y + 0.5) * k + 7}" class="team">?</text>`;
  return `<svg class="pxmap" viewBox="-2 -2 ${S * k + 4} ${S * k + 4}" role="img" aria-label="Carte des régions et des gisements">${g}</svg><p class="sub px-key">${Object.keys(DEPOSITS).map(d => `<i style="background:${DEPOSIT_INK[d]}">${DEPOSIT_MARK[d]}</i> ${DEPOSITS[d].toLowerCase()}`).join(' ')} · voile : inconnu</p>`;
}
function prospectPageHtml() {
  const P = prospectState(), M = P.mission, keys = Object.keys(PROG.regions).filter(R => regionCells(R).length), next = nextRegions(), cur = keys.includes(ui.pxR) ? ui.pxR : M ? M.R : next.length ? next[0].R : keys[0], n = v => fmt(Math.round(v));
  let h = '<h3>Les régions</h3><table class="grid even free"><tr><th>Région</th><th>Cases connues</th><th>Peut donner</th><th>Gisements</th></tr>' + keys.map(R => { const C = regionCells(R), k = C.filter(c => c.reconned).length, f = C.filter(c => c.found).length;
    return `<tr class="fold-head${R === cur ? ' open' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="pxR" data-v="${R}">${regionLabel(R)}</a></td><td>${fmt(k)} sur ${fmt(C.length)}</td><td><small>${regionMay(R).map(d => DEPOSITS[d].toLowerCase()).join(', ') || 'rien'}</small></td><td>${f ? fmt(f) : '—'}</td></tr>`; }).join('') + '</table>';
  if (M) {
    const map = M.done < M.cells.length;
    h += `<h4>La mission : ${regionLabel(M.R).toLowerCase()}</h4><table>${row('Où elle en est', map ? `${fmt(M.done)} cases sur ${fmt(M.cells.length)} ${bar(M.done / M.cells.length)}` : `${fmt(M.studies.filter(s => s.done).length)} études finies sur ${fmt(M.studies.length)}`)}${row('Temps restant', map ? `${spanText(missionLeft(M).weeks)}` : 'les études')}${row('Dépensé', `${n(M.spent)} <small>reste ${n(missionLeft(M).cost)} au plus</small>`)}${M.why ? row('Arrêtée', `<span class="warn">${M.why}</span>`) : ''}</table>`;
  } else if (!regionMapped(cur)) {
    const p = regionPlan(cur);
    h += `<h4>Cartographier ${theRegion(cur)}</h4><table>${row('Cases à parcourir', fmt(p.n))}${row('Durée', `${spanText(p.weeks)} <small>un mois par case${p.hard ? ', puis les études' : ''}</small>`)}${row('Prix', `${n(p.map)}${p.hard ? ` à ${n(p.max)} <small>si trois indices valent une étude</small>` : ''}`)}</table><p>${button('region-map', 'Envoyer la mission', `data-r="${cur}" class="go"`)} <small>${n(SURVEY.missionStart)} au départ, puis ${n(p.month)} par mois.</small></p>`;
  } else h += `<p class="sub">${regionLabel(cur)} : tout est cartographié.</p>`;
  const L = state.cells.filter(c => c.found && MINE_OF[c.found]).map(depositView).map(d => ({ ...d, busy: depositBusy(d.c) })).sort((a, b) => a.busy - b.busy || b.score - a.score);
  h += '<h4>Les gisements</h4>' + (L.length ? `<table class="grid even free"><tr><th>Lieu</th><th>Taille</th><th>Port</th><th>Gain par mois</th><th></th></tr>${L.slice(0, 7).map(d => `<tr title="${esc(d.client)}"><td>${cellLink(d.c)} <small>${DEPOSITS[d.c.found].toLowerCase()}</small></td><td>${DEPOSIT_SIZES[d.c.foundSize || 'medium'].name}</td><td>${fmt(Math.max(1, Math.round(d.days)))} j</td><td>${hNeg(d.gain)}</td><td>${d.busy ? '<small>exploité</small>' : button('prepare', 'Bâtir', `data-type="${facilityTemplate(d.t)}" data-x="${d.c.x}" data-y="${d.c.y}"`)}</td></tr>`).join('')}</table>${L.length > 7 ? `<p class="sub">Et ${fmt(L.length - 7)} autres, sur la carte.</p>` : ''}` : '<p class="sub">Aucun pour l’instant.</p>');
  return `<div class="px2"><div>${prospectMapHtml(cur)}</div><div>${h}</div></div>`;
}
// Fiche de la case : ce que son sol contient, et la seule action possible
function cellDepositHtml(c) {
  const R = regionOf(c), M = prospectState().mission, busy = c.found && depositBusy(c), t = MINE_OF[c.found], H = Object.entries(c.hints || {});
  const st = c.found ? `gisement de ${DEPOSITS[c.found].toLowerCase()}, ${DEPOSIT_SIZES[c.foundSize || 'medium'].name}` : studyOf(c) ? 'la mission étudie ce sol' : c.studied ? 'étudié : rien à exploiter' : c.reconned ? H.length ? `indices : ${H.map(([d, l]) => `${DEPOSITS[d].toLowerCase()} ${HINT_NAMES[l]}`).join(', ')}` : 'rien à signaler' : 'inconnu';
  return `<table>${row('Région', regionLabel(R))}${row('Sous-sol', st)}${busy ? row('Exploitation', 'un site ou un chantier y travaille') : ''}</table>`
    + (c.found && t && !busy ? button('prepare', `Préparer : ${PROJECTS[facilityTemplate(t)].name}`, `data-type="${facilityTemplate(t)}" data-x="${c.x}" data-y="${c.y}" class="wide"`) : '')
    + (!c.reconned ? M ? `<p class="sub">Une mission travaille : ${regionLabel(M.R).toLowerCase()}.</p>` : button('region-map', `Cartographier ${theRegion(R)} (${fmt(Math.round(regionPlan(R).map))} au moins)`, `data-r="${R}" class="wide"`) : '')
    + `<p class="sub">${prospectGo('', 'Toute la prospection')}</p>`;
}
// Commerce : prix intérieurs des biens produits à Rasi, sous la parité import ; couverture en semaines de demande
const coverLabel = I => I.cover === undefined ? '—' : I.cover === Infinity ? 'sans demande' : `${fmt(I.cover)} sem.`;
function domesticPricesHtml() {
  const goods = Object.keys(state.prices || {});
  if (!goods.length) return '<h3>Prix intérieurs</h3>' + note('Aucun bien produit dans le pays : tout se vend à la parité import.');
  let html = '<h3>Prix intérieurs</h3><table class="grid"><tr><th>Bien</th><th>Prix intérieur</th><th>Parité export</th><th>Plafond (parité import)</th><th>Coût de revient moyen</th><th>Marge unitaire</th><th>Couverture</th><th>Sur un an</th></tr>';
  for (const g of goods) {
    const I = (state.priceInfo || {})[g] || priceBand(g), p = marketPrice(g), c = avgUnitCost(g), r = priceYearAgo(g);
    const D = DOMESTIC_PRICE, cv = I.cover, hi = GOODS[g].perishable ? Math.min(D.coverHigh, PERISHABLE.shelfWeeks) : D.coverHigh, lo = GOODS[g].perishable ? Math.min(D.coverLow, PERISHABLE.shelfWeeks) : D.coverLow;
    html += `<tr><td>${GOODS[g].name} <small>(${GOODS[g].unit === 't' ? 'la t' : GOODS[g].unit === 'sacs' ? 'le sac' : 'l’unité'})</small></td><td><b>${fmt(p)}</b></td>`
      + `<td>${I.export > 0 ? fmt(I.export) + (p < I.export ? ' <small>(export d’abord)</small>' : '') : '<small>sans débouché</small>'}</td><td>${fmt(I.ceil)}</td>`
      + `<td>${c === null ? '—' : fmt(c)}</td><td class="${c !== null && p < c ? 'warn' : ''}">${c === null ? '—' : fmtSigned(p - c)}</td>`
      + `<td class="${cv > hi ? 'warn' : ''}">${coverLabel(I)} <small>${cv > hi ? '(baisse)' : cv < lo ? '(hausse)' : '(stable)'}</small></td>`
      + `<td>${r ? fmtSigned((p / r.p[g] - 1) * 100) + ' %' : '—'}</td></tr>`;
  }
  html += '</table>';
  const H = (state.priceHist || []).slice(-DOMESTIC_PRICE.histMonths - 1);
  html += '<div class="charts">';
  for (const g of goods) {
    const h = H.filter(x => x.p[g]);
    html += `<div class="chart-card"><p class="chart-title"><b>${GOODS[g].name} : prix intérieur sur 2 ans</b></p>${seriesChart(h, [['Prix intérieur', r => r.p[g]], ['Plafond', r => r.ceil[g]], ['Coût de revient', r => r.c[g] || 0]])}</div>`;
  }
  html += '</div>';
  return html + note(`Chaque semaine, les invendus des producteurs sont comptés en semaines de demande intérieure (commerçants, chantiers, camps, entreprises, logement ; moyenne des ${fmt(DOMESTIC_PRICE.demandWeeks)} dernières semaines). Entre ${fmt(DOMESTIC_PRICE.coverLow)} et ${fmt(DOMESTIC_PRICE.coverHigh)} semaines, le prix ne bouge pas ; au-delà, il baisse, en deçà, il monte, d’au plus ${fmt(DOMESTIC_PRICE.maxStep * 100)} % par semaine selon l’écart. Un bien périssable (lait, noix de palme) se juge sur une semaine de couverture et son prix bouge jusqu’à ${fmt(PERISHABLE.priceMaxStep * 100)} % par semaine. Le plafond est la parité import ; il n’y a pas de plancher : ce qui arrête la baisse, ce sont les producteurs, qui réduisent leurs effectifs, font faillite, ou vendent d’abord à l’étranger quand un acheteur paie plus que le marché intérieur. Les biens que Rasi ne produit pas gardent la parité import ; les importations de la ${DISTRIBUTION.name} restent vendues à la parité import.`);
}
