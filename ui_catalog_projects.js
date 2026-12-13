'use strict';
// Rasi – interface : cartes de catalogue, spécifications de bâtiments, vue Chantiers, projets privés, journal.


// ---------- Vue « Chantiers » : toute la construction, quel que soit le ministère porteur ----------
// Coût indicatif d'un gabarit : matériaux au prix d'importation (au plus) et salaires
function templateEstimate(tpl) {
  if (!tpl.materials) return null;
  const materials = Object.entries(tpl.materials).reduce((t, [m, q]) => t + q * marketPrice(m), 0);
  const labor = Object.values(tpl.labor).reduce((t, l, i) => t + l.monthMen * WAGES[Object.keys(tpl.labor)[i]], 0);
  const weeks = Math.max(...Object.values(tpl.labor).map(l => l.monthMen / l.max)) * WEEKS_PER_MONTH;
  return { cost: materials + labor, weeks };
}

// ---------- Cartes des catalogues (chantiers, recherche) ----------
// Toutes de la même taille : en-tête, texte central coupé (« Voir plus » s'il dépasse), pied avec l'action.
// « Voir plus » ouvre la même carte en grand, centrée, le reste de l'écran flou derrière.
function catalogCard(key, head, text, foot, full) {
  return `<div class="card">${full ? button('card-close', '✕', 'class="close" title="Fermer (Échap)"') : ''}<div class="card-head">${head}</div>`
    + `<div class="card-text">${text}</div>${full ? '' : button('card-open', 'Voir plus', `data-card="${key}" class="card-more"`)}<div class="card-foot">${foot}</div></div>`;
}
function cardModalHtml() {
  if (!ui.cardOpen) return '';
  const [kind, id] = ui.cardOpen.split(':');
  const rec = kind === 'rec' && (state.recs || []).find(r => r.id === Number(id));
  const html = kind === 'tech' && TECHS[id] ? techCardHtml(id, true) : kind === 'project' && PROJECTS[id] ? projectCardHtml(id, null, true) : rec ? recCardHtml(rec, true)
    : kind === 'wh' ? warehouseCardHtml(Number(id))
    : kind === 'channel' && state.channels[id] ? channelCardHtml(id, true)
    : kind === 'contract' ? (x => x ? contractCard(x, true) : '')(stateContracts().find(x => contractKey(x) === id)) : '';
  if (!html) { ui.cardOpen = null; return ''; }
  return `<div class="card-modal">${html}</div>`;
}
// Montre « Voir plus » sur les cartes dont le texte central dépasse
function markCutCards(root) {
  for (const t of root.querySelectorAll('.catalog .card-text')) {
    if (!t.clientHeight) continue; // page cachée : « Voir plus » reste affiché, on mesurera quand elle s'ouvrira
    const cut = t.scrollHeight > t.clientHeight + 2;
    t.classList.toggle('cut', cut);
    const more = t.nextElementSibling;
    if (more && more.classList.contains('card-more')) more.hidden = !cut;
  }
}

// Une équipe en clair : « 5 N », « 1 Q + 1 N »
const crewText = staff => Object.entries(staff).filter(([, n]) => n).map(([q, n]) => `${fmt(n)} ${q}`).join(' + ') || 'aucun poste';
const wagesOf = staff => Object.entries(staff).reduce((t, [q, n]) => t + n * WAGES[q], 0);
// Ce que fait le bâtiment une fois achevé : production, équipe, intrants pour un site ; capacité pour un port ou un entrepôt ;
// portée pour un bureau ; effet sur le ministère pour un siège ; lots pour un bourg ; vitesse et charge pour une piste
function buildingSpecs(type) {
  const tpl = PROJECTS[type], eff = tpl.effect || {}, out = [];
  if (eff.facility) {
    const F = FACILITIES[eff.facility], g = F.output;
    const maxStaff = F.max, startOut = siteOutputMonth(F, F.start), maxOut = siteOutputMonth(F, maxStaff);
    out.push(`<b>Production</b> : ${cargo(g, startOut)} par mois à l’ouverture (${crewText(F.start)}), jusqu’à ${cargo(g, maxOut)} (${crewText(maxStaff)}) au niveau 1`);
    out.push(isWorkshop(F) ? `<b>Équipe type</b> : ${crewText(F.crew)} pour ${cargo(g, F.crewOutputMonth)} par mois` : `<b>Rendement</b> : ${cargo(g, F.perWorkerMonth)} par ouvrier et par mois`);
    const ins = inputsOf(F);
    if (Object.keys(ins).length) out.push(`<b>Intrants</b> pour ${qtyLabel(g, 1)} ${ofGood(g)} : ${Object.entries(ins).map(([i, q]) => cargo(i, q)).join(', ')}`);
    out.push(`<b>Valeur produite</b> : environ ${fmt(startOut * marketPrice(g))} par mois au prix du marché, pour ${fmt(wagesOf(F.start))} de salaires`);
    out.push(`<b>Usure des outils</b> : ${NUM_FR.format(Math.round(toolWear() * 1000) / 1000)} caisse par ouvrier et par mois`);
    out.push(PROJECTS[eff.facility] && PROJECTS[eff.facility].bufferT
      ? `<b>Stockage</b> : parc de ${fmt(PROJECTS[eff.facility].bufferT)} t sur le site, ${fmt(SITE_BUFFER.months)} mois de production à plein effectif (compris dans le coût, il grandit avec les niveaux) ; le site ne s’arrête que s’il est plein`
      : `<b>Stockage</b> : ${fmt(SITE_STORAGE_T)} t sur place sans entrepôt ; plein, le site s’arrête (ouvriers au chômage technique) jusqu’à ce que la bourse emporte sa production ; +25 % de stockage par niveau`);
    out.push(`<b>Agrandissement</b> : +${fmt(EXPAND.perLevel * 100)} % de postes par niveau, sans plafond (terre libre de la case)${['quarry', 'ironMine', 'clayPit'].includes(eff.facility) ? ' (selon la taille du gisement)' : ''}`);
    if (ENTERPRISES[eff.facility]) out.push(`<b>Exploitant</b> : ${ENTERPRISES[eff.facility].name}, avec sa propre trésorerie`);
  }
  if (eff.quay === 'wild') {
    out.push(`<b>Déchargement</b> : ${fmt(QUAY.wildT)} t par semaine (plage : ${fmt(QUAY.beachT)} t) ; il compte pour un quai dans la limite de la côte, sans équipement ni abri`);
    out.push(`<b>Fonctionnement</b> : ${fmt(QUAY.wildOpex)} par mois (Transports), ${crewText(QUAY.wildStaff)} de dockers`);
  } else if (eff.quay) {
    out.push(`<b>Déchargement</b> : ${fmt(QUAY.tPerWeek)} t par semaine et par quai de ${fmt(QUAY.lengthM)} m (plage : ${fmt(QUAY.beachT)} t) ; la côte de la case borne le nombre de quais`);
    out.push(`<b>Entrepôt du port</b> : ${fmt(QUAY.warehouseT)} t par quai ; plein, les navires attendent au mouillage`);
    out.push(`<b>Fonctionnement</b> : ${fmt(QUAY.opexMonth)} par mois (Transports), ${crewText(QUAY.staff)} de dockers et d’entretien par quai`);
    out.push(`<b>Abris du quai</b> : ${fmt(QUAY_SHEDS.perQuay)} t de planches par mois ; sans eux, le quai tourne à ${fmt(QUAY_SHEDS.shortQuay * 100)} %`);
  }
  if (eff.warehouse) {
    out.push(`<b>Capacité</b> : ${fmt(WAREHOUSE.capacityT)} t, agrandissable par niveaux (en briques, 1 ha de terre par niveau)`);
    out.push('<b>Rôle</b> : reçoit la production voisine, sert les chantiers, camps et ateliers les plus proches, garde ses réserves');
    out.push('<b>Charrettes</b> : sa propre flotte, louée à la Société des charrettes de Rasi');
  }
  if (eff.office && OFFICE_TYPES[eff.office]) {
    const O = OFFICE_TYPES[eff.office];
    out.push(O.noCoverage ? '<b>Portée</b> : service sans couverture du territoire' : `<b>Couverture</b> : pleine à ${fmt(O.fullKm)} km, nulle au-delà de ${fmt(O.zeroKm)} km`);
    if (eff.office === 'dispensary') out.push(`<b>Soins</b> : pleins à ${fmt(HEALTH.fullKm)} km, nuls au-delà de ${fmt(HEALTH.zeroKm)} km ; fièvres −${fmt(HEALTH.healthCut * 100)} % ; ${fmt(HEALTH.dispensarySoapKgMonth)} kg de savon par mois`);
    out.push(`<b>Fonctionnement</b> : ${fmt(O.opexMonth)} par mois (${bureauName(O.ministry)}), ${eff.office === 'outpost' ? `garnison de ${crewText(DEFENSE.corps.troops.staff)} (Troupes, payées par la Défense)` : eff.office === 'borderPost' ? `garnison de ${crewText(DEFENSE.corps.troops.staff)} (Troupes) et une brigade des Douanes de ${crewText(DEFENSE.corps.customs.staff)} (payées par la Défense) ; un seul poste par pays frontalier` : crewText(O.staff)}`);
  }
  if (tpl.hq) {
    const m = tpl.ministry;
    if (MINISTRY_HQ.peripheral[m]) out.push(`<b>Effet</b> : le ministère ${bureauName(m)} n’existe qu’avec ce bâtiment`);
    else out.push(`<b>Effet</b> : sans lui, le ministère ${bureauName(m)} agit à ${fmt(MINISTRY_HQ.limitedEfficiency * 100)} %${m === 'works' ? ` ; avec lui, les équipes de chantier passent de ${fmt(WORKS.crewPerSite)} à ${fmt(WORKS.crewPerSiteHq)} ouvriers` : ''}`);
  }
  if (eff.reserveAgency) {
    const ok = b => b ? '✓' : '✗';
    out.push(`<b>Conditions</b> : ${ok(hqBuilt('commerce'))} le bureau du commerce bâti ; ${ok(!reserveState().agency)} une seule agence ; sur un bourg officiel ou la capitale (✗ : il manque). Sur la case choisie, « Accès » dit ce qui l’empêche.`);
  }
  if (eff.town) {
    out.push(`<b>Lots à bâtir</b> : ${fmt(TOWN.housing)} places de logement (un hameau sans urbanisme : ${fmt(HOUSING.unplannedLots)})`);
    out.push(`<b>Logement</b> : les ménages y bâtissent leurs places en bois (${Object.entries(HOUSING.perPlace).map(([g, q]) => cargo(g, q)).join(' et ')} par place)`);
    out.push('<b>Ouvriers</b> : les chantiers voisins n’ont plus besoin de camp');
  }
  if (tpl.kind === 'road') {
    out.push(`<b>Segments</b> : ${fmt(ROAD.segmentKm)} km chacun (une journée de marche), chacun avec son camp`);
    out.push(`<b>Charrettes</b> : ${Object.values(CART_SURFACE).map(S => `${S.name} ${fmt(S.speed * 30)} km par jour et ${NUM_FR.format(S.load)} t`).join(' ; ')}`);
    out.push(`<b>Coût par km</b> : ${NUM_FR.format(ROAD.laborNPerKm)} mois-homme N, ${cargo('sawnWood', ROAD.sawnWoodPerKm)}, ${cargo('tools', ROAD.toolsPerKm)} en terrain dégagé`);
  }
  return out;
}
function projectCardHtml(type, info, full = false) {
  const tpl = PROJECTS[type];
  if (!info) {
    const est = templateEstimate(tpl);
    info = { here: null, taken: !tpl.repeatable && state.projects.some(p => p.type === type), est,
      mats: tpl.materials ? Object.entries(tpl.materials).map(([g, q]) => cargo(g, q)).join(', ') : 'selon le tracé', access: '' };
  }
  const { here, taken, est, mats, access } = info;
  const specs = buildingSpecs(type);
  const again = tpl.laterName && state.projects.some(p => p.type === type); // une deuxième route n'est plus la piste nord-sud
  const head = `<b>${again ? tpl.laterName : tpl.name}</b> <small>· ${PROJECT_CATS[tpl.cat] || ''} · porteur : ${bureauName(tpl.ministry)}${FOUNDATION.includes(type) && !again ? ' · socle obligatoire' : ''}</small>`;
  const text = `<p>${again && tpl.laterDescription ? tpl.laterDescription : tpl.description}</p>${specs.length ? `<ul class="specs">${specs.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}`
    + `<small>Matériaux : ${mats}${tpl.materials ? `<br>Or : ${goldReturn(tpl.materials, tpl).text}` : ''}${access ? `<br>Accès : ${access}` : ''}</small>`;
  const foot = `<small>${est ? `≈ ${fmt(est.cost)} · au moins ${fmt(est.weeks)} semaines` : 'Coût et durée selon le tracé'}</small><br>`
    + (taken ? '<small>Déjà engagé.</small>' : button('prepare', here ? `Préparer en ${cellName(here)}` : 'Préparer', `data-type="${type}"`));
  return catalogCard('project:' + type, head, text, foot, full);
}
// Carte d'une amélioration : courte dans le catalogue de la recherche ; en grand (frise des arbres, lot R7), elle porte aussi les étapes
// du programme et leurs dates, la grille équipes × rythme avec « Lancer », et l'adoption site par site
function techCardHtml(k, full = false, showTutelle = true) {
  const T = TECHS[k], t = techState(k), prog = R_().programs.find(p => p.tech === k), done = techDone(k);
  const canStart = !prog && techAvailable(k) && hqBuilt('research') && hqBuilt(techMinistry(k));
  let action;
  if (done) action = `<small>Au point le ${shortDate(techDoneDay(k))}.</small>`;
  else if (prog) action = '<small>Programme en cours.</small>';
  else if (!techAvailable(k)) action = `<small class="warn">Attend : ${techWaiting(k).join(', ')}.</small>`;
  else if (!hqBuilt('research')) action = '<small>Programme impossible pour l’instant.</small>';
  else if (!hqBuilt(techMinistry(k))) action = `<small>Programme impossible tant que ${bureauName(techMinistry(k))} n’a pas son siège.</small>`;
  else action = full ? '' : programPicker(k, 'Lancer le programme'); // en grand, la grille de la carte lance le programme
  const learning = learnsNow(k) && learnRate(k) > 0 ? `Apprentissage : ${fmt(learnRate(k) * WEEKS_PER_MONTH)} / mois ; seul, fin ${etaWeeksText(techEtaWeeks(k, null))}` : 'Pas d’apprentissage pour l’instant : une amélioration à la fois par secteur, et il faut des sites qui produisent.';
  const head = `<b>${T.name}</b> <small>· ${FACILITIES[T.type].name}${T.tree ? ` · ${RESEARCH_TREES[T.tree].name}, stade ${fmt(T.stage)}` : ''}${showTutelle ? ` · tutelle : ${bureauName(techMinistry(k))}` : ''}</small>`;
  let text = `<p><b>${techEffectText(T.effect)}</b></p><p>${T.description || ''}</p>`
    + `<small>Rythme normal : ${fmt(T.months)} mois, soit ${fmt(T.effort)} d’effort${(T.requires || []).length ? `<br>Prérequis : ${T.requires.map(j => TECHS[j].name).join(', ')}` : ''}${techWaiting(k).length && !done && !full ? `<br>Attend : ${techWaiting(k).join(', ')}` : ''}<br>${learning}</small>`;
  if (full) {
    text += `<h5>Les étapes</h5>${techStagesTable(k)}`;
    if (prog) text += `<p>${programStatus(prog)} ; ${fmt(prog.spent)} dépensés sur ${fmt(prog.cost)} prévus. ${button('research-stop', 'Arrêter le programme', `data-tech="${k}"`)}</p>`;
    else if (!done && techAvailable(k)) text += `<h5>Lancer un programme</h5>${programOptions(k, canStart)}`;
    text += techAdoptionHtml(k);
  }
  const foot = bar(Math.min(1, t.points / T.effort), `${fmt(t.points)} / ${fmt(T.effort)}`) + action;
  const html = catalogCard('tech:' + k, head, text, foot, full);
  return full ? html.replace('<div class="card">', '<div class="card wide">') : html;
}

// Catalogue des chantiers : par famille ou par ministère de tutelle ; seulement ce qui est possible sur la case choisie
function catalogHtml() {
  const mode = ui.catalogMode || 'cat', filter = ui.catalogFilter || '';
  const here = ui.catalogHere && selected && isLandCell(selected) ? selected : null;
  const groups = mode === 'cat' ? Object.entries(PROJECT_CATS) : [...new Set(Object.values(PROJECTS).map(t => t.ministry))].map(m => [m, bureauName(m)]);
  let html = `<div class="form">Parcourir ${button('catalog-mode', 'par type', `data-mode="cat" class="${mode === 'cat' ? 'active' : ''}"`)} ${button('catalog-mode', 'par ministère', `data-mode="ministry" class="${mode === 'ministry' ? 'active' : ''}"`)}
    · ${button('catalog-filter', 'tout', `data-filter="" class="${filter ? '' : 'active'}"`)} ${groups.map(([k, l]) => button('catalog-filter', l, `data-filter="${k}" class="${filter === k ? 'active' : ''}"`)).join(' ')}
    · <label><input type="checkbox" data-catalog-here ${ui.catalogHere ? 'checked' : ''}> seulement la case ${selected ? cellName(selected) : 'choisie sur la carte'}</label></div>`;
  html += '<div class="catalog">';
  let shown = 0;
  for (const type in PROJECTS) {
    const tpl = PROJECTS[type];
    if (tpl.hidden || (tpl.needsAgency && !reserveState().agency)) continue;
    if (filter && (mode === 'cat' ? tpl.cat : tpl.ministry) !== filter) continue;
    // L'agence de la réserve reste au catalogue même quand la case choisie ne convient pas : la fiche dit pourquoi
    if (here && tpl.kind !== 'road' && siteError(tpl, here) && !(tpl.effect && tpl.effect.reserveAgency)) continue;
    const taken = !tpl.repeatable && state.projects.some(p => p.type === type);
    const est = templateEstimate(tpl);
    const site = here || (tpl.kind === 'road' ? null : defaultSite(tpl));
    const mats = tpl.materials ? Object.entries(tpl.materials).map(([g, q]) => cargo(g, q)).join(', ') : 'selon le tracé';
    let access = '';
    if (site && tpl.kind !== 'road') {
      const near = byDistanceFrom(site, warehouses())[0];
      const err = siteError(tpl, site);
      access = err ? `<span class="warn">${err}</span>` : `${cellName(site)} : ${formatTravel(cartDays(cellOf(near), site))} en charrette depuis ${near.name}, ${homeDays(site) > CAMP.commuteMaxDays ? 'camp d’ouvriers nécessaire' : 'les ouvriers rentrent le soir'}`;
    }
    shown++;
    html += projectCardHtml(type, { here, taken, est, mats, access });
  }
  if (!shown) html += note(here ? 'Aucun projet possible sur cette case.' : 'Aucun projet dans cette famille.');
  return html + '</div>';
}
function constructionHtml() {
  const list = topProjects().filter(p => !p.private); // les chantiers privés ne passent pas par la régie : leur propre page
  const used = {};
  for (const p of state.projects) if (p.status === 'active' && !selfBuilt(p)) for (const q in p.workers) used[q] = (used[q] || 0) + p.workers[q];
  const a = state.lastWeek || weeklyAccounts();
  const count = st => list.filter(p => st(p)).length;
  let html = `
    <div class="bureau-head">
      <h2>Chantiers</h2><span class="sub">Toute la construction du territoire. Coûts et suivi restent au ministère porteur ; les Travaux publics sont maître d’œuvre.</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;
  html += kpis([
    ['En cours', fmt(count(p => p.status === 'active' && p.working))],
    ['Arrêtés', fmt(count(p => p.status === 'active' && !p.working && !p.hold)), count(p => p.status === 'active' && !p.working && !p.hold) ? 'neg' : ''],
    ['Suspendus : fonds', fmt(count(p => p.status === 'active' && p.hold)), count(p => p.status === 'active' && p.hold) ? 'neg' : ''],
    ['En file d’attente', fmt(count(p => p.status === 'queued'))],
    ['En préparation', fmt(count(p => p.status === 'draft'))],
    ['Prévus au programme', fmt(count(p => p.status === 'planned'))],
    ['Achevés', fmt(count(p => p.status === 'done'))],
    ['Ouvriers N sur chantier', `${fmtP(used.N || 0)} / ${fmtP(corpsSize('N'))} du corps`],
    ['Ouvriers Q sur chantier', `${fmtP(used.Q || 0)} / ${fmtP(corpsSize('Q'))} du corps`],
    ['Personnel de chantier (en capital)', fmt((a.works || 0) * WEEKS_PER_MONTH) + ' / mois'],
    ['Productivité', fmt(efficiency('works') * 100) + ' %', efficiency('works') < 1 ? 'neg' : ''],
  ]);

  // Une seule liste des chantiers publics : la file des Travaux publics (rang, raison de l'attente, priorité) et ceux en préparation
  html += '<h3>Projets</h3>';
  const order = worksOrder(), sl = worksSlots(), running = order.filter(p => p.status === 'active').length;
  const flt = ui.projFilter || '';
  html += `<p>File des Travaux publics : <b>${fmt(running)}</b> en cours sur <b>${fmt(sl.n)}</b> à la fois <small>(techniciens : ${fmt(sl.techs)} · budget : ${fmt(sl.budget)} · équipes du corps de ${fmt(crewSize())} ouvriers : ${fmt(sl.crews)})</small>. `
    + `Afficher <select data-proj-filter="1">${projFilterOptions(list).map(([v, l]) => `<option value="${v}" ${v === flt ? 'selected' : ''}>${l}</option>`).join('')}</select></p>`;
  // Les chantiers prévus au programme de l'année qui vient (objectifs annuels) suivent la file, dans l'ordre du programme
  const plannedList = (planOf(planYearNow() + 1) || planOf(planYearNow()) || { order: [] }).order.map(projectById).filter(p => p && p.status === 'planned' && list.includes(p));
  const live = [...order, ...plannedList, ...list.filter(p => p.status === 'draft' || (p.status === 'planned' && !plannedList.includes(p)) || (p.status === 'active' && !order.includes(p)))].filter(p => projMatch(p, flt));
  const doneList = list.filter(p => p.status === 'done');
  if (!live.length) html += note(flt ? 'Aucun projet en cours pour ce choix.' : 'Aucun projet en cours. Choisissez-en un dans « Lancer un projet ».');
  else {
    html += '<table class="grid"><tr><th>Rang</th><th>Projet</th><th>Porteur</th><th>Lieu</th><th>État</th><th>Avancement</th><th>ETA</th><th>Prévu</th><th>Engagé</th><th></th></tr>';
    let wait = 0;
    for (const p of live) {
      const i = order.indexOf(p);
      const spent = p.type === 'road' ? p.segments.reduce((t, x) => t + projectById(x).spent, 0) : p.spent;
      const where = p.type === 'road' ? `${cellName(p.from ? cellAt(p.from.x, p.from.y) : cellOf(portDepot()))} → ${cellName(p.dest)}` : cellName(p);
      const block = p.status === 'active' && !p.working && p.blockers.length ? ' ' + blockStamp(p.blockers) : '';
      const why = p.status === 'queued' ? `<br><small>démarre dès qu’une place se libère : rang n° ${fmt(++wait)}${running >= sl.n ? ` (${sl.why || 'toutes les places sont prises'})` : p.blockers && p.blockers[0] && !/file d’attente/.test(p.blockers[0]) ? ` (${p.blockers[0]})` : ''}</small>`
        : p.status === 'planned' ? `<br><small>entre dans la file le 1er janvier ${p.planYear}${plannedList.includes(p) ? `, n° ${fmt(plannedList.indexOf(p) + 1)} du programme` : ''}</small>` : '';
      const off = p.offProgram && p.status !== 'done' ? ' <span class="stamp amber">Hors programme</span>' : '';
      html += `<tr><td>${i >= 0 ? fmt(i + 1) : '—'}</td><td><a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a></td><td>${ownerName(p)}</td><td>${where}</td>`
        + `<td>${statusText(p)}${off}${block}${why}</td><td>${p.status === 'draft' || p.status === 'planned' ? '' : bar(p.progress)}</td><td>${p.status === 'active' ? etaText(p) : ''}</td>`
        + `<td>${fmt(projectPlan(p).total)}</td><td>${fmt(spent)}</td>`
        + `<td>${i >= 0 ? `${button('prio-up', '↑', `data-id="${p.id}" title="Monter d’un rang (Maj + clic ou Ctrl + clic : en tête de file)"${i === 0 ? 'disabled' : ''}`)} ${button('prio-down', '↓', `data-id="${p.id}" title="Descendre" ${i === order.length - 1 ? 'disabled' : ''}`)}` : ''}</td></tr>`;
    }
    html += '</table>';
  }
  html += archiveProjectsHtml(doneList);
  html += privateProjectsHtml();

  html += '<h3>Lancer un projet</h3>' + catalogHtml();
  html += journalHtml();
  return html + '</div>';
}

// Filtre de la liste des chantiers : par porteur (« m:ministère ») ou par direction de sites (« d:ministère:direction »)
const dirProjectMatch = (p, d) => d.sites.map(facilityTemplate).includes(p.type) || (p.type === 'expand' && p.facilityId && d.sites.includes((facilityById(p.facilityId) || {}).type));
function projMatch(p, f) {
  if (!f) return true;
  if (f.startsWith('m:')) return p.ministry === f.slice(2);
  if (f.startsWith('d:')) { const d = directionOf(f.slice(2)); return !d || dirProjectMatch(p, d); }
  return true;
}
function projFilterOptions(list) {
  const opts = [['', 'tous les chantiers']];
  for (const m of [...new Set(list.map(p => p.ministry))]) opts.push(['m:' + m, `porteur : ${bureauName(m)}`]);
  for (const m in DIRECTIONS) for (const d of DIRECTIONS[m].filter(x => x.sites)) if (list.some(p => dirProjectMatch(p, d))) opts.push([`d:${m}:${d.id}`, `direction : ${d.name}`]);
  if (ui.projFilter && !opts.some(([v]) => v === ui.projFilter)) opts.push([ui.projFilter, ui.projFilter.startsWith('m:') ? `porteur : ${bureauName(ui.projFilter.slice(2))}` : `direction : ${(directionOf(ui.projFilter.slice(2)) || {}).name || '?'}`]);
  return opts;
}

// Chantiers privés (lot 4) : les sociétés privées bâtissent elles-mêmes, hors régie ; une liste en lecture seule à côté des projets publics
function privateProjectsHtml() {
  const L = topProjects().filter(p => p.private), S = privateStats();
  const live = L.filter(p => p.status === 'active'), done = L.filter(p => p.status === 'done').sort((a, b) => b.endDay - a.endDay);
  const owner = p => (firmById(p.firmId) || {}).name || ownerName(p); // la société propriétaire
  let html = `<h3>Chantiers privés</h3><p><b>${fmt(S.started)}</b> lancés depuis le début · <b>${fmt(live.length)}</b> en cours · <b>${fmt(S.done)}</b> achevés</p>`;
  if (live.length) html += '<table class="grid"><tr><th>Propriétaire</th><th>Objet</th><th>Lieu</th><th>Ouvriers embauchés</th><th>Avancement</th><th>État</th><th>ETA</th></tr>'
    + live.map(p => `<tr><td>${owner(p)}</td><td>${p.name.replace(/ \(privé\)$/, '')}</td><td>${cellName(p)}</td><td>${Object.entries(p.workers).filter(([, n]) => n > 0).map(([q, n]) => `${fmtP(n)} ${q}`).join(', ') || '—'}</td>`
      + `<td>${bar(p.progress)}</td><td>${p.working ? 'en cours' : 'arrêté'}${!p.working && p.blockers[0] ? ' ' + blockStamp(p.blockers) : ''}</td><td>${etaText(p)}</td></tr>`).join('') + '</table>';
  else html += note('Aucun chantier privé en cours.');
  if (done.length) html += '<table class="grid"><tr><th>Achevé le</th><th>Propriétaire</th><th>Objet</th><th>Lieu</th><th>Coût</th></tr>'
    + done.map(p => `<tr><td>${shortDate(p.endDay)}</td><td>${owner(p)}</td><td>${p.name.replace(/ \(privé\)$/, '')}</td><td>${cellName(p)}</td><td>${fmt(p.spent)}</td></tr>`).join('') + '</table>';
  return html + note('Chantiers privés : les sociétés privées bâtissent et agrandissent leurs sites elles-mêmes, avec le même déroulement qu’un chantier public (ouvriers, matériaux, avancement). Elles embauchent parmi les actifs libres, jamais dans le corps des Travaux publics, paient elles-mêmes salaires et matériaux, et ne passent ni par la file, ni par le plafond annuel, ni par l’arrêt des chantiers publics quand le Trésor est vide : elles peuvent donc agrandir leur capacité avant l’État. Les Travaux publics ne les suivent pas ; cette liste est en lecture seule.');
}
// Journal des chantiers : tous les événements datés, filtrables par projet (les segments comptent pour leur piste)
function journalHtml() {
  const tops = topProjects().filter(p => p.status !== 'draft' && !p.private);
  if (!tops.length) return '';
  const owner = p => p.type === 'segment' ? projectById(p.parent) : p;
  const entries = [];
  for (const p of state.projects) {
    const o = owner(p);
    if (!o || o.status === 'draft' || o.private || (ui.journalFilter && String(o.id) !== ui.journalFilter)) continue;
    for (const e of p.history) entries.push({ day: e.day, name: p.type === 'segment' ? `${o.name}, segment ${p.index + 1}` : p.name, msg: e.msg });
  }
  entries.sort((a, b) => b.day - a.day);
  let html = `<h3>Journal des chantiers</h3><div class="form"><select id="journalFilter"><option value="">Tous les projets</option>${tops.map(p => `<option value="${p.id}" ${String(p.id) === ui.journalFilter ? 'selected' : ''}>${p.name}</option>`).join('')}</select></div>`;
  html += entries.length ? '<ul class="journal">' + entries.slice(0, 60).map(e => `<li><span>${shortDate(e.day)}</span> <b>${e.name}</b> : ${e.msg}</li>`).join('') + '</ul>' : note('Rien encore.');
  return html;
}
