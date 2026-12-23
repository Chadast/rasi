'use strict';
// Rasi – page Intérieur › Districts (lot A1) : territoire, caisse, recettes et dépenses du mois, marchés et leurs extensions.
// Lot B : les services du district (état civil, police, dispensaire), la population enregistrée.
// Lot A2 : budget de l'année, dotation, emprunts, bilan ; page 4 de l'écran des objectifs ; dotation de premier établissement.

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
  let html = `<h3>Districts</h3><p>La capitale est un district dès le lancement ; une case qui atteint ${fmt(DISTRICT.minPop)} habitants, avec ou sans bourg, en devient un à son tour : il tient les cases à ${fmt(DISTRICT.radius)} cases autour de lui (${fmt(DISTRICT.radius * MAP.cellKm)} km), jusqu’au fleuve sans le passer. `
    + `Chaque district a sa caisse : elle reçoit les loyers des places de marché de son territoire et l’impôt du district sur le revenu, et elle paie les extensions de marché que le district bâtit lui-même (une boutique pour ${fmt(DISTRICT.peoplePerShop)} habitants servis, plus si des commerçants attendent une place). Il trace aussi lui-même ses bourgs (« Premier urbanisme ») quand une case de son territoire est pleine : sans l’argent, il attend ou demande au Gouverneur une dotation versée en six fois. L’État ne bâtit plus ni bourg, ni état civil, ni police, ni dispensaire sur un territoire de district, et lui transfère à sa naissance ceux qu’il y avait, avec douze mois de fonctionnement. Il bâtit aussi, un à la fois et dans cet ordre, son état civil, ses postes de police et ses dispensaires là où des habitants ne sont pas servis (un poste ou un dispensaire sert ${fmt(OFFICE_TYPES.police.capacity)} habitants), et paie leur personnel et le savon : un service ne s’ouvre que si la caisse couvre le devis et si les recettes d’un mois couvrent les mensualités et les services avec ${fmt((DISTRICT.serviceMargin - 1) * 100)} % de marge. L’impôt du district ne porte que sur la population enregistrée à l’état civil. Une fois l’état civil ouvert, le district ouvre dans son bâtiment un cadastre (un bureau pour ${fmt(DISTRICT.cadastrePop)} habitants), qui enregistre ${fmt(DISTRICT.cadastreStep)} habitants par mois et par bureau : le district touche ${fmt(DISTRICT.landTaxRate * 100)} % des loyers des logements enregistrés, pris sur les bénéfices des propriétaires. Il paie aussi, avant ses services, l’entretien des voies de son territoire (pistes et routes empierrées) et relie son siège, par des pistes, aux points de son territoire qui n’y sont pas reliés.</p>`;
  html += `<div class="form">Impôt du district sur le revenu <input type="number" min="0" max="${fmt(taxMax() * 100)}" step="0.5" value="${Math.round(set * 1000) / 10}" data-rate="district" class="small"> % (un seul taux pour tous les districts, en plus de l’impôt de l’État : ${fmt(state.taxRate * 100)} %, au plus ${fmt(taxMax() * 100)} % à eux deux)</div>`;
  if (eff < set - 1e-9) html += `<p class="warn">Le taux appliqué est de ${fmt(eff * 100)} % : l’impôt de l’État et celui du district ne dépassent jamais ${fmt(taxMax() * 100)} % à eux deux.</p>`;
  if (!D.length) return html + '<p>Aucun district pour l’instant.</p>' + districtCivilHtml(pop, reg);
  html += '<table class="grid"><tr><th>District</th><th>Siège</th><th>Depuis</th><th>Habitants</th><th>Cases</th><th>Bourgs</th><th>Chef</th><th>Caisse</th><th>Loyers du mois</th><th>Impôt du mois</th><th>Impôt foncier du mois</th><th>Chantiers du mois</th><th>Services du mois</th></tr>'
    + D.map(d => {
      ensureDistrictFinance(d);
      const m = d.month, towns = state.towns.filter(t => districtOf(cellAt(t.x, t.y)) === d).length;
      return `<tr><td>${d.name}</td><td>${cellName(d)}</td><td>${shortDate(d.day)}</td><td>${fmt(districtPop(d))}</td><td>${fmt(districtCells(d).length)}</td><td>${fmt(towns)}</td><td>${d.chief.name}, ${fmt(d.chief.age)} ans, ${d.chief.ethnicity}</td>`
        + `<td>${fmt(d.cash)}</td><td>${fmt(m.rents)}</td><td>${fmt(m.tax)}</td><td>${fmt(m.land || 0)}</td><td>${fmt(m.works)}</td><td>${fmt(m.svc || 0)}</td></tr>`;
    }).join('') + '</table>';
  html += `<p>Chaque district tient une bourse où les unités de production vendent et achètent leurs intrants (commission de ${fmt(BOURSE.commission * 1000)} pour mille à sa caisse) : ${goBtn('Ouvrir la bourse', 'holdings', 'Bourse', 'Bourse')}</p>`;
  for (const d of D) {
    const ms = districtMarkets(d), h = d.hist.slice(0, 12), sum = k => h.reduce((t, r) => t + (r[k] || 0), 0);
    html += `<h4>${d.name} : marchés</h4>`;
    html += ms.length ? '<table class="grid"><tr><th>Marché</th><th>Habitants servis</th><th>Boutiques prises / total</th><th>Cible</th><th>Candidats en attente</th><th>Dépôts pris / total</th><th>Chantier</th></tr>'
      + ms.map(m => `<tr><td>${marketName(m)}</td><td>${fmtP(pops[m.key] || 0)}</td><td>${fmt(placesUsedShops(m))} / ${fmt(m.shops || 0)}</td><td>${fmt(marketTarget(m, pops))}</td>`
        + `<td>${fmt((m.shopQueue || []).length)} pour une boutique, ${fmt((m.depotQueue || []).length)} pour un dépôt</td><td>${fmt(placesUsedDepots(m))} / ${fmt(m.depots || 0)}</td><td>${districtMarketWorkText(d, m)}</td></tr>`).join('') + '</table>'
      : '<p>Aucun marché sur ce territoire.</p>';
    html += h.length ? `<p><small>Les ${fmt(h.length)} derniers mois clos : loyers ${fmt(sum('rents'))}, impôt ${fmt(sum('tax'))}, impôt foncier ${fmt(sum('land'))}, chantiers ${fmt(sum('works'))}.</small></p>` : '';
    html += districtServicesHtml(d);
    html += districtRoadsHtml(d);
    html += districtBudgetHtml(d);
  }
  return html + districtCivilHtml(pop, reg);
}
function districtCivilHtml(pop, reg) {
  return `<h3>État civil</h3><p>Population enregistrée : <b>${fmtP(reg)}</b> sur ${fmtP(pop)} (${fmt(pop ? reg / pop * 100 : 0)} %), à ${fmt(OFFICE_TYPES.civil.registerCells * MAP.cellKm)} km d’un bureau de l’état civil, de l’État ou d’un district (ouvert, avec au moins un poste pourvu).</p>`;
}
// Lot B : les services d'un district : bureaux, postes pourvus, coût du mois, ce que le district attend pour le suivant
const pctOf = (a, b) => fmt(b > 0 ? a / b * 100 : 0) + ' %';
function districtServicesHtml(d) {
  const offs = districtOffices(d), S = d.services || {}, P = districtPops(), cells = districtCells(d), pop = districtPop(d);
  const reg = P.by.get(d) || 0, present = cells.reduce((t, c) => t + (c.coverage > 0.5 ? c.pop || 0 : 0), 0), healed = cells.reduce((t, c) => t + (c.pop || 0) * (c.health || 0), 0);
  let html = `<h4>${esc(d.name)} : services</h4>`;
  html += `<p>Enregistrés à l’état civil : <b>${fmtP(reg)}</b> sur ${fmtP(pop)} (${pctOf(reg, pop)}) : seuls eux paient l’impôt du district. Présence de l’État dans le district : ${pctOf(present, pop)} des habitants. Soignés : ${pctOf(healed, pop)}.</p>`;
  if (offs.length) html += '<table class="grid"><tr><th>Service</th><th>Lieu</th><th>Postes pourvus</th><th>État</th><th>Coût du mois</th></tr>'
    + offs.map(o => {
      const [got, all] = officePosts(o), cost = o.open ? serviceWages(o.type, o.staff || {}) + serviceSoapEst(o.type) : 0;
      const state_ = o.open ? `ouvert${o.type === 'dispensary' && !o.soap ? ' <span class="warn">(sans savon : soins à moitié)</span>' : ''}` : `<span class="warn">fermé faute de recettes depuis le ${shortDate(o.closedDay)}</span>`;
      return `<tr><td>${SERVICE_NAME[o.type]}${o.fromState ? ' <small>(reçu de l’État)</small>' : ''}</td><td>${cellName(o)}</td><td class="${o.open && got < all ? 'warn' : ''}">${o.open ? `${fmt(got)} sur ${fmt(all)}` : '—'}</td><td>${state_}</td><td>${o.open ? fmt(cost) : '—'}</td></tr>`;
    }).join('') + '</table>';
  else html += '<p>Aucun service du district pour l’instant.</p>';
  html += districtCadastreHtml(d, pop);
  if (offs.some(o => o.open && officePosts(o)[0] < officePosts(o)[1])) html += '<p><small>Un poste non pourvu (aucun actif de cette qualification libre) ne se paie pas et baisse l’effet du service ; l’embauche reprend chaque mois.</small></p>';
  const works = districtProjects(d).filter(p => ((PROJECTS[p.type] || {}).effect || {}).office);
  for (const p of works) html += `<p>En chantier : ${SERVICE_NAME[PROJECTS[p.type].effect.office]} à ${cellName(p)}, ${p.status === 'active' ? `${fmt(p.progress * 100)} %${p.blockers && p.blockers.length ? ` (${p.blockers[0]})` : ''}` : 'en attente'}.</p>`;
  const w = S.wait, next = districtServiceNeeds(d)[0];
  if (!works.length) {
    if (w) html += `<p class="warn">Prochain service, ${w.label} : ${w.kind === 'cash' ? `attend l’argent : ${fmt(w.have)} sur ${fmt(w.need)}` : w.kind === 'rev' ? `attend des recettes : ${fmt(w.have)} par mois sur ${fmt(w.need)}` : w.why}.</p>`;
    else if (!next) html += '<p><small>Tout le territoire est couvert : plus rien à bâtir pour l’instant.</small></p>';
  }
  return html + districtTownHtml(d);
}
// Lot D : les voies du territoire : kilomètres de piste et de route empierrée, leur état, l'entretien du mois, la piste en chantier ou ce qu'elle attend
function districtRoadsHtml(d) {
  const R = d.road || {}, k = roadKm(d), cost = roadUpkeep(k), cells = state.cells.filter(c => c.road && !c.paved && districtOf(c) === d);
  const worn = cells.filter(c => (c.trackCondition ?? 1) < ROAD.trackWornBelow).length, avg = cells.length ? cells.reduce((t, c) => t + (c.trackCondition ?? 1), 0) / cells.length : 1;
  let html = `<h4>${esc(d.name)} : voies</h4><p>${fmt(k.track)} km de piste (état moyen ${fmt(avg * 100)} %${worn ? `, <span class="warn">${fmt(worn * MAP.cellKm)} km usés</span>` : ''}) · ${fmt(k.paved)} km de route empierrée. `
    + `Entretien : ${fmt(cost)} par mois (${fmt(ROAD.trackUpkeepPerKmMonth)} par km de piste, ${fmt(ROAD.pavedUpkeepPerKmMonth)} par km de route empierrée), payé par la caisse avant les services${R.cost > 0.5 ? ` ; le mois dernier : ${fmt(R.paid)} payés sur ${fmt(R.cost)}` : ''}.`;
  if (R.unpaid > 0.01) html += ` <span class="warn">Entretien non couvert : les voies du district s’usent, et le district ne lance plus de chantier.</span>`;
  const w = districtRoadWork(d);
  if (w) html += `</p><p>En chantier : ${esc(w.name)} vers ${esc(cellName(w.dest))}, ${w.status === 'active' ? `${fmt(w.progress * 100)} %${w.blockers && w.blockers.length ? ` (${w.blockers[0]})` : ''}` : 'en attente'}.`;
  else if (R.wait) html += `</p><p class="warn">Prochaine ${R.wait.label} : ${R.wait.kind === 'cash' ? `attend l’argent : ${fmt(R.wait.have)} sur ${fmt(R.wait.need)}` : R.wait.kind === 'rev' ? `attend des recettes : ${fmt(R.wait.have)} par mois sur ${fmt(R.wait.need)}` : R.wait.why}.`;
  else if (!R.next) html += ' Tous les points de son territoire sont reliés à son siège (ou sans tracé possible).';
  return html + '</p>';
}
// Lot C : le cadastre : part enregistrée et sa progression, impôt foncier du mois et des 12 derniers mois
function districtCadastreHtml(d, pop) {
  const C0 = d.cadastre || { share: 0 }, C = { ...C0, share: Math.min(C0.share, pop) }, cads = districtCadastreOffices(d), open = cads.filter(o => o.open).length, h = (d.hist || []).slice(0, 12);
  const land12 = h.reduce((t, r) => t + (r.land || 0), 0), cap = Math.min(DISTRICT.cadastrePop * open, pop);
  let t = `<p><b>Cadastre</b> : ${fmt(cads.length)} bureau${cads.length > 1 ? 'x' : ''} (${fmt(open)} ouvert${open > 1 ? 's' : ''}) pour ${fmt(Math.ceil(pop / DISTRICT.cadastrePop))} nécessaire${Math.ceil(pop / DISTRICT.cadastrePop) > 1 ? 's' : ''} ; `
    + `logements enregistrés : <b>${fmtP(C.share)}</b> sur ${fmtP(pop)} (${pctOf(C.share, pop)}), ${C0.step > 0.5 ? `+${fmt(C0.step)} le mois dernier` : C.share >= pop - 0.5 ? 'tous les habitants sont enregistrés' : open ? (C0.share >= cap - 0.5 ? 'au plus de ce que les bureaux ouverts peuvent enregistrer' : 'pas de progression le mois dernier : postes non pourvus') : 'plus de progression sans bureau ouvert'} ; `
    + `impôt foncier (${fmt(DISTRICT.landTaxRate * 100)} % des loyers des logements enregistrés) : ${fmt(d.month.land || 0)} ce mois-ci, ${fmt(land12)} sur les ${fmt(h.length)} derniers mois clos.</p>`;
  return t;
}
// Lot BV4-11 : le bourg que le district bâtit, sa demande de dotation et ses versements
function districtTownHtml(d) {
  const T = d.town || {}, work = districtTownWork(d), ask = districtAskDossier(d), full = districtFullCells(d);
  const parts = [];
  if (work) parts.push(`Bourg en chantier à ${cellName(work)} : ${work.status === 'active' ? `${fmt(work.progress * 100)} %${work.blockers && work.blockers.length ? ` (${work.blockers[0]})` : ''}` : 'en attente'}.`);
  else if (T.wait) parts.push(`<span class="warn">Bourg attendu, ${T.wait.label} : ${T.wait.kind === 'cash' ? `attend l’argent, ${fmt(T.wait.have)} sur ${fmt(T.wait.need)}` : T.wait.why}.</span>`);
  else if (!full.length) parts.push('Aucune case pleine : pas de bourg à tracer.');
  if (ask) parts.push(`Demande de dotation de ${fmt(ask.data.amount)} au parapheur du Gouverneur.`);
  if (T.grant) parts.push(`Dotation accordée : ${fmt(T.grant.total)}, ${fmt(DISTRICT.grantInstalments - T.grant.left)} versement${DISTRICT.grantInstalments - T.grant.left > 1 ? 's' : ''} sur ${fmt(DISTRICT.grantInstalments)} (${fmt(T.grant.per)} par mois).`);
  if (T.noAskUntil > state.day) parts.push(`Pas de nouvelle demande avant le ${shortDate(T.noAskUntil)} (${T.noAskWhy || 'demande refusée'}).`);
  if (!parts.length) parts.push(d.naming ? 'le district n’est pas encore nommé : il ne bâtit pas encore.' : 'rien à tracer pour l’instant.');
  return `<p><b>Bourgs</b> : ${parts.join(' ')}</p>` + districtPipesHtml(d);
}
// Les bourgs raccordés aux grandes conduites, le chantier en cours ou ce qu'il attend
function districtPipesHtml(d) {
  const L = districtCells(d).filter(isLandCell).flatMap(c => cellTowns(c).map(x => ({ c, x })));
  if (!L.some(o => o.c.sewer || o.c.water)) return '';
  const w = districtPipeWork(d), W = (d.pipe || {}).wait, count = k => `${fmt(L.filter(o => pipesOf(o.x.t)[k]).length)} sur ${fmt(L.length)}`;
  return `<p><b>Raccordés aux grandes conduites</b> : eau sale, ${count('sewer')} ; eau propre, ${count('water')}. ` + (w ? `En chantier : ${esc(w.name)}, ${w.status === 'active' ? `${fmt(w.progress * 100)} %${w.blockers && w.blockers.length ? ` (${w.blockers[0]})` : ''}` : 'en attente'}.`
    : W ? `<span class="warn">Prochain, ${esc(W.label)} : ${W.kind === 'cash' ? `attend l’argent, ${fmt(W.have)} sur ${fmt(W.need)}` : W.why}.</span>` : '') + '</p>';
}

// ---------- Lot A2 ----------
const progText = pr => pr.n ? `${fmt(pr.n)} chantier${pr.n > 1 ? 's' : ''} (${[pr.shops ? `extensions de boutiques : ${fmt(pr.shops)}` : '', pr.depots ? `extensions de dépôts : ${fmt(pr.depots)}` : '', pr.services ? `services : ${fmt(pr.services)}` : '', pr.towns ? `bourgs : ${fmt(pr.towns)}` : '', pr.pipes ? `raccordements à l’eau : ${fmt(pr.pipes)}` : '', pr.roads ? `pistes : ${fmt(pr.roads)}` : ''].filter(Boolean).join(', ')}), ${fmt(pr.cost)}` : 'aucun chantier';
// Ce que dit le calcul de l'emprunt pour une dotation accordée
function districtLoanText(d, b, granted) {
  const L = districtLoanCalc(d, b, granted), stop = districtStop(d);
  let t = L.need < 1 ? 'Aucun emprunt : la caisse, l’excédent et la dotation couvrent le programme' : L.loan > 0 ? `Emprunt prévu ${fmt(L.loan)} sur ${fmt(DISTRICT.loanYears)} ans à ${fmt(L.rate * 100)} %, mensualité ${fmt(L.pay)}` : 'Aucun emprunt possible';
  if (L.need >= 1 && stop) t += ` (le district ne peut pas emprunter : ${stop})`;
  if (L.cutN > 0) t += `.<br><span class="warn">Programme réduit d’environ ${fmt(L.cutN)} extension${L.cutN > 1 ? 's' : ''} (${fmt(L.cut)}) : les mensualités ne dépassent jamais la moitié de l’excédent courant des 12 derniers mois</span>`;
  return t;
}
// V4A-0 : ce que change la dotation de fonctionnement accordée (à la saisie)
function districtOpCutText(d, b, og) {
  const free = (b.opFree || 0) > 0.5 ? ` Caisse disponible déduite : ${fmt(b.opFree)}.` : '';
  return free + districtOpCutCore(d, b, og);
}
function districtOpCutCore(d, b, og) {
  if (!(b.opAsk > 0)) return 'Ses recettes propres couvrent son fonctionnement : pas de dotation de fonctionnement demandée.';
  if (og >= b.opAsk) return `Dotation de fonctionnement : le manque de ${fmt(b.opAsk)} est couvert, le budget de fonctionnement est à l’équilibre.`;
  const open = districtOffices(d).filter(o => o.open).reverse().map(o => SERVICE_NAME[o.type]).join(', ');
  return `<span class="warn">Dotation de fonctionnement réduite de ${fmt(b.opAsk - og)} : le budget de fonctionnement est en déficit de ce montant ; dès que la caisse ne couvre plus le mois des services, le dernier ouvert ferme${open ? ` (dans l’ordre inverse de l’ouverture : ${open})` : ''}.</span>`;
}
// Page 4 de l'écran des objectifs : le vote des dotations
function planDistrictsHtml(pl) {
  const Ds = (state.districts || []).filter(d => d.budget && d.budget.year === pl.year);
  let html = `<p>Chaque district a présenté son budget ${pl.year} (au 1er septembre, ou à l’ouverture de cet écran pour une partie chargée après cette date) : ses recettes propres, ses mensualités, le programme de chantiers qu’il lui faut (extensions de marché pour une boutique pour ${fmt(DISTRICT.peoplePerShop)} habitants à la fin de l’année, et les services à bâtir : état civil, police, dispensaire, et la piste qu’il attend), le fonctionnement de ses services et l’entretien de ses voies (douze mois de ceux qui sont ouverts, plus ceux du programme à partir de leur achèvement estimé) et ce qu’il demande à l’État. Son budget de fonctionnement n’est jamais négatif : si ses recettes propres ne couvrent pas ses services, l’entretien de ses voies et ses mensualités, il demande le manque en <b>dotation de fonctionnement</b>. À côté, la <b>dotation d’investissement</b> finance son programme. Les deux sont versées par douzièmes, du 1er janvier au 1er décembre. Vous pouvez baisser chacune ou la mettre à 0 ; ce que la coupe change est écrit sous chaque district.</p>`;
  if (!Ds.length) return html + '<p>Aucun district n’a de budget à présenter.</p>';
  html += '<table class="grid plan"><tr><th>District</th><th>Recettes propres (12 mois)</th><th>Fonctionnement</th><th>Mensualités (12 mois)</th><th>Excédent courant</th><th>Programme</th><th>Caisse libre</th><th>Investissement demandé</th><th>Investissement accordé</th><th>Fonctionnement demandé</th><th>Fonctionnement accordé</th></tr>';
  let total = 0;
  for (const d of Ds) {
    const b = d.budget, g = clamp(Math.round(pl.dgrants[d.id] ?? b.ask), 0, b.ask), og = clamp(Math.round((pl.ogrants || {})[d.id] ?? b.opAsk ?? 0), 0, b.opAsk || 0);
    total += g + og;
    html += `<tr><td><b>${esc(d.name)}</b></td><td>${fmt(b.rev12)}${b.land12 > 0.5 ? ` <small>(dont impôt foncier ${fmt(b.land12)})</small>` : ''}</td><td>${b.services ? fmt(b.services) : '0 <small>(aucun service, aucune voie à entretenir)</small>'}</td><td>${fmt(b.pay12)}</td><td class="${b.surplus < 0 ? 'neg' : ''}">${fmtSigned(b.surplus)}</td>`
      + `<td>${progText(b.program)}</td><td>${fmt(b.free)}</td><td>${fmt(b.ask)}</td><td><input type="number" class="small" min="0" max="${b.ask}" step="1000" value="${g}" data-plan-dgrant="${d.id}"></td><td>${fmt(b.opAsk || 0)}</td><td><input type="number" class="small" min="0" max="${b.opAsk || 0}" step="1000" value="${og}" data-plan-ogrant="${d.id}"></td></tr>`
      + `<tr><td colspan="11"><small>${districtOpCutText(d, b, og)} ${b.growthSrc === 'aucune' ? 'Population supposée stable (pas encore un an de relevé)' : `Population attendue : ×${String(Math.round(b.growth * 100) / 100).replace('.', ',')} (croissance des 12 derniers mois ${b.growthSrc})`}.${b.rev12 < 0.5 ? ' Aucun mois clos au moment du budget : les recettes propres sont comptées à 0.' : ''} ${districtLoanText(d, b, g)}.</small></td></tr>`;
  }
  return html + `</table><p>Total accordé : <b>${fmt(total)}</b>, inscrit au budget prévisionnel de l’État sous « Dotations aux districts ».</p>`;
}
// Fenêtre de nommage : la dotation de premier établissement
function districtFirstGrantHtml(d) {
  const P = districtFirstGrantParts(d), v = P.inv + P.op, pr = P.program;
  if (v < 1) return '<p><small>Aucune extension de marché ni aucun service n’est nécessaire tout de suite : pas de dotation de premier établissement. Le premier budget du district sera présenté au 1er septembre.</small></p>';
  return `<p><label>Dotation de premier établissement (investissement et fonctionnement)<br><input id="districtGrant" type="number" min="0" max="${v}" step="1000" value="${v}"></label><br><small>Investissement, ${fmt(P.inv)} : le coût des chantiers qu’il faut tout de suite (les bourgs des cases pleines, une boutique pour ${fmt(DISTRICT.peoplePerShop)} habitants, état civil, police et dispensaire là où il en manque) : ${progText(pr)}. Fonctionnement, ${fmt(P.op)} : ses services (ceux reçus de l’État sur son territoire et ceux du programme, une fois ouverts) et l’entretien de ses voies jusqu’au 31 décembre qui suit son premier budget, soit ${fmt(P.months)} mois. Versée en une fois par le Trésor ; vous pouvez la baisser ou la mettre à 0 (sans fonctionnement, les services ferment quand la caisse ne couvre plus le mois). Ensuite le district suit le calendrier : son premier budget au 1er septembre, avec sa dotation de fonctionnement.</small></p>`;
}
// Sur la page Districts : le budget de l'année, les versements, les emprunts, le dernier bilan
function districtBudgetHtml(d) {
  const year = districtYearNow(), b = d.budget, cur = districtBudgetFor(d, year), y = d.ytd || {};
  let html = `<h4>${esc(d.name)} : budget</h4>`;
  const show = [cur, b && b !== cur ? b : null].filter(Boolean);
  if (!show.length) html += '<p>Pas de budget : le premier est présenté au 1er septembre.</p>';
  for (const x of show) {
    const lbl = x.year === year ? `Budget ${x.year} (en cours)` : `Budget ${x.year} ${x.voted ? '(voté, commence le 1er janvier)' : '(présenté, vote au 1er octobre)'}`;
    html += `<p><b>${lbl}</b> : recettes propres ${fmt(x.rev12)}${x.land12 > 0.5 ? ` (dont impôt foncier ${fmt(x.land12)})` : ''}, fonctionnement ${fmt(x.services)}, mensualités ${fmt(x.pay12)}, excédent courant ${fmtSigned(x.surplus)}${x.opAsk > 0 ? ` (comblé par la dotation de fonctionnement demandée, ${fmt(x.opAsk)}${x.voted ? `, accordée ${fmt(x.opGranted || 0)}` : ''})` : ''} ; programme : ${progText(x.program)} ; dotation d’investissement demandée ${fmt(x.ask)}`
      + (x.voted ? `, accordée ${fmt(x.granted)}${x.granted + (x.opGranted || 0) > 0 ? ` (${fmt(x.months)} douzième${x.months > 1 ? 's' : ''} versé${x.months > 1 ? 's' : ''} sur 12)` : ''} ; ${x.loan > 0 ? `emprunt prévu ${fmt(x.loan)}${x.drawn ? `, tiré ${fmt(x.drawn)}` : x.loanLeft > 1 ? ', pas encore tiré' : ''}` : 'aucun emprunt prévu'}${x.cutN > 0 ? `<span class="warn">, programme réduit d’environ ${fmt(x.cutN)} extension${x.cutN > 1 ? 's' : ''}</span>` : ''}.` : '.') + '</p>';
  }
  html += `<p><small>Reçu de l’État cette année : ${fmt(y.grants || 0)} · emprunté : ${fmt(y.drawn || 0)} · mensualités payées : ${fmt(y.loanPaid || 0)}.</small></p>`;
  if ((d.loans || []).length) html += '<table class="grid"><tr><th>Emprunt du</th><th>Capital emprunté</th><th>Taux</th><th>Mensualité</th><th>Restant dû</th><th>Mois restants</th></tr>'
    + d.loans.map(l => `<tr><td>${shortDate(l.day)}</td><td>${fmt(l.principal)}</td><td>${fmt(l.rate * 100)} %</td><td>${fmt(l.payment)}</td><td>${fmt(l.bal)}</td><td>${fmt(l.left)}</td></tr>`).join('') + '</table>';
  const stop = districtStop(d);
  if (stop) html += `<p class="warn">Plus de nouveau chantier ni d’emprunt : ${stop}.</p>`;
  else if ((d.loans || []).length) html += `<p><small>Réserve de ${fmt(DISTRICT.reserveMonths)} mois de mensualités : ${fmt(districtReserve(d))} ; un chantier du district ne se lance que sur la caisse au-dessus.</small></p>`;
  const r = (d.review || [])[0];
  if (r) {
    const P = r.planned, D = r.done;
    html += `<p><b>Bilan ${r.year}</b>${P ? '' : ' <small>(le district n’avait pas de budget cette année-là : rien à comparer)</small>'}${r.partial ? ` <small>(relevé tenu depuis le ${shortDate(r.from)})</small>` : ''}</p>`
      + '<table class="grid"><tr><th></th><th>Prévu</th><th>Exécuté</th></tr>'
      + `<tr><td>Recettes propres (loyers, impôt et impôt foncier)</td><td>${P ? fmt(P.rev12) : '—'}</td><td>${fmt(D.rents + D.tax + (D.land || 0))}</td></tr>`
      + `<tr><td>Dotation de l’État</td><td>${P && P.granted !== null ? fmt(P.granted) : '—'}</td><td>${fmt(D.grants)}</td></tr>`
      + `<tr><td>Emprunt tiré</td><td>${P && P.loan !== null ? fmt(P.loan) : '—'}</td><td>${fmt(D.drawn)}</td></tr>`
      + `<tr><td>Mensualités payées</td><td>—</td><td>${fmt(D.loanPaid)}</td></tr>`
      + `<tr><td>Services (personnel et savon) et entretien des voies${P && P.services !== undefined ? '' : ''}</td><td>${P && P.services !== undefined ? fmt(P.services) : '—'}</td><td>${fmt((D.svc || 0) + (D.roads || 0))}${D.roads > 0.5 ? ` <small>(dont voies ${fmt(D.roads)})</small>` : ''}</td></tr>`
      + `<tr><td>Chantiers</td><td>${P ? `${fmt(P.n)} chantier${P.n > 1 ? 's' : ''}, ${fmt(P.cost)}` : '—'}</td><td>${fmt(D.ext)} extension${D.ext > 1 ? 's' : ''} lancée${D.ext > 1 ? 's' : ''}${D.pistes ? `, ${fmt(D.pistes)} piste${D.pistes > 1 ? 's' : ''}` : ''}, ${fmt(D.works)} dépensés</td></tr>`
      + `<tr><td>Caisse au 31 décembre</td><td></td><td>${fmt(r.cash)}${r.arrears > 0.5 ? ` <span class="warn">(arriéré ${fmt(r.arrears)})</span>` : ''}</td></tr></table>`;
  }
  return html;
}
