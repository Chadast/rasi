'use strict';
// Rasi – interface : prospection par région, gisements, concessions des mines, et prix intérieurs.

// ---------- Prospection (23 décembre 2026) : une région à la fois, sur la carte ; les gisements classés ----------
// Un nom de case qui ouvre sa fiche détaillée (et la choisit sur la carte)
const cellLink = c => `<a href="#" class="lk" data-action="cell-detail" data-x="${c.x}" data-y="${c.y}">${cityName(c)}</a>`;
const prospectGo = (page, text) => goBtn(text, 'mines', 'Prospection');
const DEPOSIT_INK = { limestone: '#7d7a6c', clay: '#a5562c', iron: '#3b3f46', coal: '#15171a', sulfur: '#b59a1c' };
const DEPOSIT_MARK = { limestone: 'C', clay: 'A', iron: 'F', coal: 'H', sulfur: 'S' };
// La carte : le terrain, un voile sur ce qui n'est pas cartographié, une pastille par gisement ; un clic choisit la région
function prospectMapHtml(cur) {
  const k = 22, S = MAP.size; let g = '';
  for (const c of state.cells) {
    const land = isLandCell(c), R = land ? regionOf(c) : null, [r, v, b] = (TERRAINS[c.terrain] || TERRAINS.plain).color;
    g += `<rect x="${c.x * k}" y="${c.y * k}" width="${k + 0.4}" height="${k + 0.4}" fill="rgb(${r},${v},${b})"${land ? ` data-action="eco-set" data-k="pxR" data-v="${R}"` : ''}><title>${land ? `${regionLabel(R)} : ${c.reconned ? 'cartographié' : 'inconnu'}` : 'Mer'}</title></rect>`;
    if (land && !c.reconned) g += `<rect x="${c.x * k}" y="${c.y * k}" width="${k + 0.4}" height="${k + 0.4}" class="veil${R === cur ? ' on' : ''}"/>`;
  }
  // Le contour de la région choisie
  for (const c of regionCells(cur)) for (const [dx, dy, x1, y1, x2, y2] of [[0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1]]) { const n = cellAt(c.x + dx, c.y + dy); if (!n || !isLandCell(n) || regionOf(n) !== cur) g += `<line x1="${(c.x + x1) * k}" y1="${(c.y + y1) * k}" x2="${(c.x + x2) * k}" y2="${(c.y + y2) * k}" class="edge"/>`; }
  for (const c of state.cells.filter(c => c.pop >= 1000)) g += `<rect x="${(c.x + 0.3) * k}" y="${(c.y + 0.3) * k}" width="${k * 0.4}" height="${k * 0.4}" class="town"><title>${esc(cityName(c))}</title></rect>`;
  for (const c of state.cells.filter(c => c.found)) g += `<g data-action="cell-detail" data-x="${c.x}" data-y="${c.y}"><circle cx="${(c.x + 0.5) * k}" cy="${(c.y + 0.5) * k}" r="${k * 0.42}" fill="${DEPOSIT_INK[c.found]}" class="${depositBusy(c) ? 'busy' : 'free'}"/><text x="${(c.x + 0.5) * k}" y="${(c.y + 0.5) * k + 4}">${DEPOSIT_MARK[c.found]}</text><title>${DEPOSITS[c.found]}, ${tonsText(depositLeft(c))}, ${esc(cityName(c))}, ${fmt(depositOpen(c))} niveaux sur ${fmt(depositSize(c).levels)}</title></g>`;
  for (const [x, y] of prospectState().missions.flatMap(missionAt)) g += `<text x="${(x + 0.5) * k}" y="${(y + 0.5) * k + 7}" class="team">?</text>`;
  return `<svg class="pxmap" viewBox="-2 -2 ${S * k + 4} ${S * k + 4}" role="img" aria-label="Carte des régions et des gisements">${g}</svg><p class="sub px-key">${Object.keys(DEPOSITS).map(d => `<i style="background:${DEPOSIT_INK[d]}">${DEPOSIT_MARK[d]}</i> ${DEPOSITS[d].toLowerCase()}`).join(' ')} · voile : inconnu</p>`;
}
function prospectPageHtml() {
  const L = prospectState().missions, keys = Object.keys(PROG.regions).filter(R => regionCells(R).length), next = nextRegions(), cur = keys.includes(ui.pxR) ? ui.pxR : L.length ? L[0].R : next.length ? next[0].R : keys[0], n = v => fmt(Math.round(v)), M = missionOf(cur), why = teamWhy();
  let h = '<h3>Les régions</h3><table class="grid even free"><tr><th>Région</th><th>Cases connues</th><th>Peut donner</th><th>Gisements</th><th>Équipes</th></tr>' + keys.map(R => { const C = regionCells(R), k = C.filter(c => c.reconned).length, f = C.filter(c => c.found).length, m = missionOf(R);
    return `<tr class="fold-head${R === cur ? ' open' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="pxR" data-v="${R}">${regionLabel(R)}</a></td><td>${fmt(k)} sur ${fmt(C.length)}</td><td><small>${regionMay(R).map(d => DEPOSITS[d].toLowerCase()).join(', ') || 'rien'}</small></td><td>${f ? fmt(f) : '—'}</td><td>${m ? fmtP(m.teams) : '—'}</td></tr>`; }).join('') + '</table>';
  const send = label => `${button('region-map', label, `data-r="${cur}" class="go" ${why ? 'disabled' : ''}`)}`, crew = why ? `<span class="warn">${why}</span>` : 'Une équipe : 1 T et 4 N du pays.';
  if (M) {
    const map = M.done < M.cells.length, left = missionLeft(M);
    h += `<h4>La mission : ${regionLabel(cur).toLowerCase()}</h4><table>${row('Où elle en est', map ? `${fmt(M.done)} cases sur ${fmt(M.cells.length)}, encore ${spanText(left.weeks)}` : `${fmt(M.studies.filter(s => s.done).length)} études finies sur ${fmt(M.studies.length)}`)}${row('Dépensé', `${n(M.spent)} <small>reste ${n(left.cost)} au plus</small>`)}${M.why ? row('Arrêtée', `<span class="warn">${M.why}</span>`) : ''}</table><p>${send('Une équipe de plus')} ${button('region-recall', M.teams > 1 ? 'Rappeler une équipe' : 'Rappeler la mission', `data-r="${cur}"`)} <small>${crew}</small></p>`;
  } else if (!regionMapped(cur)) {
    const p = regionPlan(cur);
    h += `<h4>Cartographier ${theRegion(cur)}</h4><table>${row('Durée', `${spanText(p.weeks)} <small>pour une équipe, ${fmt(p.n)} cases${p.hard ? ', puis les études' : ''}</small>`)}${row('Prix', `${n(p.map)}${p.hard ? ` à ${n(p.max)}` : ''} <small>${n(p.month)} par mois et par équipe</small>`)}</table><p>${send('Envoyer une équipe')} <small>${crew}</small></p>`;
  } else h += `<p class="sub">${regionLabel(cur)} : tout est cartographié.</p>`;
  const D = state.cells.filter(c => c.found && MINE_OF[c.found]).map(depositView).sort((a, b) => depositBusy(a.c) - depositBusy(b.c) || b.score - a.score), K = 4, pages = Math.max(1, Math.ceil(D.length / K)), pg = clamp(Number(ui.pxP) || 0, 0, pages - 1), mv = (d, l) => button('eco-set', l, `data-k="pxP" data-v="${pg + d}" class="small" ${pg + d < 0 || pg + d >= pages ? 'disabled' : ''}`);
  h += `<h4>Les gisements${pages > 1 ? ` <small>${mv(-1, '◀')} ${fmt(pg + 1)} sur ${fmt(pages)} ${mv(1, '▶')}</small>` : ''}</h4>` + (D.length ? `<table class="grid even free"><tr><th>Lieu</th><th>Réserve</th><th>Niveaux ouverts</th><th>Port</th><th></th></tr>${D.slice(pg * K, pg * K + K).map(d => `<tr title="${esc(d.client)}"><td>${cellLink(d.c)} <small>${DEPOSITS[d.c.found].toLowerCase()}</small></td><td>${tonsText(depositLeft(d.c))}</td><td>${fmt(depositOpen(d.c))} sur ${fmt(depositSize(d.c).levels)}</td><td>${fmt(Math.max(1, Math.round(d.days)))} j</td><td>${depositFree(d.c) >= 1 ? button('prepare', 'Bâtir', `data-type="${facilityTemplate(d.t)}" data-x="${d.c.x}" data-y="${d.c.y}"`) : '<small>complet</small>'}</td></tr>`).join('')}</table>` : '<p class="sub">Aucun pour l’instant.</p>');
  return `<div class="px2"><div>${prospectMapHtml(cur)}</div><div>${h}</div></div>`;
}
// Mines et carrières : les concessions en cours, et de quoi en ouvrir une
function grantsHtml() {
  const L = grants(), D = state.cells.filter(c => c.found && MINE_OF[c.found] && depositFree(c) >= 1 && mineLawOk(MINE_OF[c.found])), ok = D.length, cur = D.find(c => String(idx(c.x, c.y)) === String(ui.grAt)) || D[0], ST = { open: 'attend un preneur', start: 'mine à ouvrir', run: 'en exploitation' };
  return '<h4>Les concessions</h4>' + (L.length ? `<table class="grid even free"><tr><th>Gisement</th><th>Niveaux</th><th>À qui</th><th>Jusqu’au</th><th>État</th></tr>${L.slice(0, 5).map(g => { const c = cellAt(g.x, g.y); return `<tr><td>${cellLink(c)} <small>${DEPOSITS[c.found].toLowerCase()}</small></td><td>${fmt(grantUsed(g))} ouverts sur ${fmt(g.n)}</td><td>${esc(grantHolder(g))}</td><td>${g.end ? shortDate(g.end) : '—'}</td><td>${g.status === 'open' && !g.country ? button('grant-withdraw', 'Retirer', `data-id="${g.id}" class="small"`) : ST[g.status]}</td></tr>`; }).join('')}</table>${L.length > 5 ? `<p class="sub">Et ${fmt(L.length - 5)} autres.</p>` : ''}` : '<p class="sub">Aucune.</p>')
    + (ok ? `<div class="form"><select data-grat="1">${D.map(c => `<option value="${idx(c.x, c.y)}" ${c === cur ? 'selected' : ''}>${esc(cityName(c))}, ${DEPOSITS[c.found].toLowerCase()} (${fmt(depositFree(c))} libres)</option>`).join('')}</select> <input type="number" id="grN" min="1" max="${depositFree(cur)}" value="${Math.min(10, depositFree(cur))}" style="width:4.5em"> niveaux ${button('grant-propose', 'Mettre en concession', `data-c="${idx(cur.x, cur.y)}"`)}</div><p class="sub">Le premier investisseur intéressé les prend, pour ${fmt(GRANT.years)} ans et ${fmt(GRANT.royalty * 100)} % de ses ventes.</p>` : `<p class="sub">${state.cells.some(c => c.found && MINE_OF[c.found] && depositFree(c) >= 1) ? 'La loi sur le sous-sol réserve les gisements connus à l’État.' : 'Aucun gisement libre à concéder.'}</p>`);
}
// Fiche de la case : ce que son sol contient, et la seule action possible
function cellDepositHtml(c) {
  const R = regionOf(c), M = missionOf(R), busy = c.found && MINE_OF[c.found] && depositFree(c) < 1, t = MINE_OF[c.found], H = Object.entries(c.hints || {});
  const st = c.found ? `${DEPOSITS[c.found].toLowerCase()}, ${tonsText(depositLeft(c))}` : studyOf(c) ? 'la mission étudie ce sol' : c.studied ? 'étudié : rien à exploiter' : c.reconned ? H.length ? `indices : ${H.map(([d, l]) => `${DEPOSITS[d].toLowerCase()} ${HINT_NAMES[l]}`).join(', ')}` : 'rien à signaler' : 'inconnu';
  return `<table>${row('Région', regionLabel(R))}${row('Sous-sol', st)}${c.found && t ? row('Niveaux ouverts', `${fmt(depositOpen(c))} sur ${fmt(depositSize(c).levels)}${grantsAt(c).length ? ` <small>${fmt(grantsAt(c).reduce((t, g) => t + g.n, 0))} concédés</small>` : ''}`) : ''}</table>`
    + (c.found && t && !busy ? button('prepare', `Préparer : ${PROJECTS[facilityTemplate(t)].name}`, `data-type="${facilityTemplate(t)}" data-x="${c.x}" data-y="${c.y}" class="wide"`) : '')
    + (!c.reconned ? M ? `<p class="sub">Une mission y travaille.</p>` : button('region-map', `Cartographier ${theRegion(R)} (${fmt(Math.round(regionPlan(R).map))} au moins)`, `data-r="${R}" class="wide" ${teamWhy() ? `disabled title="${esc(teamWhy())}"` : ''}`) : '')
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
