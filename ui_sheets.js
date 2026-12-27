'use strict';
// Rasi – interface : fiche d'une piste (tracé, segments) et fiche de suivi d'un projet.


// ---------- Fiche de la piste : tracé et segments ----------
function roadSheetHtml(p) {
  const draft = p.status === 'draft', planned = draft || p.status === 'queued';
  const port = p.from ? cellAt(p.from.x, p.from.y) : cellOf(portDepot()), dest = cellAt(p.dest.x, p.dest.y);
  const plan = projectPlan(p);
  const segs = planned ? p.plan : p.segments.map(projectById);
  const km = segs.reduce((s, x) => s + x.km, 0);
  const spent = planned ? 0 : segs.reduce((s, x) => s + x.spent, 0);
  let html = `
    <div class="bureau-head">
      ${button('back', '← Chantiers')}
      <h2>${p.name}</h2><span class="sub">Porteur : ${bureauName(p.ministry)} · maître d’œuvre : Travaux publics · montage public · ${cityName(port)} → ${cityName(dest)} · ${statusText(p)}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body order-cols suivi">${roadCardHtml(p.name)}<div class="order-side"><div class="order-box"><h4>Avancement</h4>`;
  const now = travelDays(port, dest);
  html += kpis([
    ['Longueur', fmt(km) + ' km'],
    ['Segments', fmt(segs.length)],
    ['En charrette, départ → arrivée', planned ? `${formatTravel(cartDays(port, dest))} aujourd’hui` : `${formatTravel(cartDays(port, dest))} (avant : ${formatTravel(p.travelBefore)})`],
    ['Avancement', fmt(p.progress * 100) + ' %'],
    ['ETA', draft ? `au moins ${daysText(plan.minWeeks)}` : etaText(p)],
  ]);
  if (!draft) html += bar(p.progress);
  if (p.status === 'queued') html += queuedLine(p);
  if (p.status === 'active' && p.blockers.length) html += `<p class="warn"><b>${p.working ? 'Ralenti' : 'Arrêté'} :</b> ${p.blockers.join(' ; ')}.</p>`;
  if (draft) {
    html += `<p>${PROJECTS.road.description}</p>`;
    const pts = roadPoints();
    const sel = (key, cur) => `<select data-road="${key}" data-id="${p.id}">${pts.map(q => `<option value="${q.x},${q.y}" ${q.x === cur.x && q.y === cur.y ? 'selected' : ''}>${q.name}${q.name.includes(`(${cellName(q)})`) ? '' : ` (${cellName(q)})`}${q.more ? ` et ${fmt(q.more)} autre${q.more > 1 ? 's' : ''}` : ''}</option>`).join('')}${pts.some(q => q.x === cur.x && q.y === cur.y) ? '' : `<option selected value="${cur.x},${cur.y}">${cityName(cur)}</option>`}</select>`;
    html += `<div class="form">De ${sel('from', p.from || cellOf(portDepot()))} à ${sel('dest', p.dest)} · revêtement <select data-road="paved" data-id="${p.id}"><option value="0" ${p.paved ? '' : 'selected'}>piste (charrettes 20 km/j, 1 t)</option><option value="1" ${p.paved ? 'selected' : ''}>route empierrée (27 km/j, 1,5 t, calcaire et cantonniers)</option></select> ${button('pick-road-start', 'Départ sur la carte…', `data-id="${p.id}"`)} ${button('pick-road-end', 'Arrivée sur la carte…', `data-id="${p.id}"`)}</div>`;
    html += note('Le départ et l’arrivée se choisissent dans les listes (capitale, ports et entrepôts, bourgs, hameaux, étapes, sites, chantiers, avant-poste) ou n’importe où à terre sur la carte. Une route empierrée se paie en calcaire et en cantonniers ; sans entretien, elle redevient piste.');
    if (!segs.length) html += `<p class="warn">${roadWhy(p)}</p>`;
  }

  html += '</div><div class="order-box"><h4>Segments</h4>';
  segs.forEach((s, i) => {
    const a = cellAt(...s.path[0]), b = cellAt(...s.path[s.path.length - 1]);
    const camp = !s.camp ? '—' : { active: `${fmtP(s.camp.occupants)} au front`, pending: 'à décider', hamlet: 'hameau', dismantled: 'démonté' }[s.camp.status];
    html += `<div class="order-site"><div class="order-site-top"><b>Segment ${i + 1}</b><span>${cityName(a)} → ${cityName(b)} · ${fmt(s.km)} km${s.crossings ? ` · ${fmt(s.crossings)} gué${s.crossings > 1 ? 's' : ''}` : ''}</span>${planned ? '' : `<span class="order-btns">${button('open-project', 'Fiche', `data-id="${s.id}"`)}</span>`}</div>`
      + cardRows([['Travail', `${fmt(s.labor.N.monthMen)} mois-homme N · ${fmt(s.labor.Q.monthMen)} mois-homme Q`], ['Matériaux', Object.keys(s.materials).filter(m => s.materials[m]).map(m => cargo(m, s.materials[m])).join(' · ')]]
        .concat(planned ? [] : [['État', `${statusText(s)} · ${fmt(s.progress * 100)} %${s.status === 'queued' ? '' : ` · ETA ${etaText(s)}`}`], ['Camp', camp]])) + '</div>';
  });
  if (!draft) {
    const pending = segs.filter(s => s.camp && s.camp.status === 'pending');
    for (const s of pending) html += `<p>Camp du segment ${s.index + 1} (étape ${atCell(s)}) : ${button('camp-remove', 'Démonter', `data-id="${s.id}"`)} ${button('camp-keep', 'Laisser (hameau)', `data-id="${s.id}"`)}</p>`;
  }

  html += '</div><div class="order-box order-tot"><h4>Coûts</h4><table>';
  html += row('Matériaux importés (prévu)', fmt(plan.materials));
  html += row('Salaires (prévu)', fmt(plan.labor));
  html += row('Vivres des camps (valeur prévue)', fmt(plan.camp));
  html += row('<b>Total prévu</b>', `<b>${fmt(plan.total)}</b>`);
  if (!draft) html += row('<b>Engagé à ce jour</b>', `<b>${fmt(spent)}</b>`);
  html += '</table>';
  if (draft) {
    html += note('Les segments sont lancés l’un après l’autre ; le Commerce fournit les matériaux de chacun, et prépare ceux du suivant à mi-parcours.');
    const off = offProgramImpact(plan.total); // objectifs annuels : une commande hors programme
    if (off) html += `<p class="warn"><b>Hors programme :</b> une décision lourde, prise sur le plafond ${off.year} des Travaux publics (reste ${fmt(off.capLeft)}). `
      + (off.bumped.length ? `Passe${off.bumped.length > 1 ? 'nt' : ''} alors à l’année suivante : ${off.bumped.map(n => `« ${n} »`).join(', ')}.` : 'Le programme tient encore sous le plafond.') + '</p>';
    html += `<p>${button('launch', p.paved ? 'Lancer la route empierrée' : 'Lancer la piste', `data-id="${p.id}" ${!segs.length ? 'disabled' : ''}`)} ${button('cancel-project', 'Abandonner', `data-id="${p.id}"`)}</p>`;
  }
  html += '</div>';
  if (!draft) html += '<div class="order-box"><h4>Historique</h4><ul class="journal">' + p.history.slice(0, 6).map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul></div>';
  return html + '</div></div>';
}

// ---------- Bon de commande : un chantier en préparation, en deux colonnes verticales (20 décembre 2026, décision de l'auteur) ----------
// À gauche le bâtiment (gabarit de carte dépliée, avec le travail du chantier), étiré jusqu'à la fin des totaux, la place en trop
// répartie entre ses sections ; à droite les emplacements, un bloc par case, puis les totaux et la commande.
function orderSheetHtml(p) {
  const tpl = PROJECTS[p.type], lines = orderLines(p), single = orderSingle(p.type), own = selfBuilt(p);
  const c0 = cellAt(lines[0].x, lines[0].y), plan0 = planAt(p, c0), tot = orderTotals(p);
  const matsText = m => Object.keys(m).map(g => cargo(g, m[g])).join(' · ') || '—';
  const card = buildingCardHtml(p.type, { cost: plan0.total, weeks: plan0.minWeeks }, matsText(p.materials), [['Travail', Object.entries(p.labor).map(([q, l]) => `${fmt(l.monthMen)} mois-homme ${q} (${fmt(l.max)} au plus)`).join(' · ')]]);
  let html = `
    <div class="bureau-head">
      ${button('back', '← Chantiers')}
      <h2>Bon de commande : ${p.name}</h2><span class="sub">Porteur : ${ownerName(p)} · ${p.private ? 'montage privé' : p.entType ? 'financé sur les bénéfices de l’entreprise, qui embauche elle-même' : 'maître d’œuvre : Travaux publics · montage public'} · ${statusText(p)}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body order-cols">
    ${card}
    <div class="order-side"><div class="order-box"><h4>Emplacements</h4>`;
  lines.forEach((l, i) => {
    const c = cellAt(l.x, l.y), room = orderCap(p.type, c), pl = planAt(p, c), camp = (() => { const x = p.x, y = p.y; p.x = c.x; p.y = c.y; const r = needsCamp(p); p.x = x; p.y = y; return r; })();
    const qty = single || room.max <= 1 ? '1' : `<input type="number" class="small" min="1" max="${room.max}" step="1" value="${l.qty}" data-order-qty="1" data-id="${p.id}" data-line="${i}">`;
    html += `<div class="order-site"><div class="order-site-top"><b>${cityName(c)}</b><span>${TERRAINS[c.terrain].name}${c.forest ? ', boisé' : ''}</span><span class="order-btns">${button('pick-site', 'Changer', `data-id="${p.id}" data-line="${i}" title="Choisir une autre case sur la carte"`)}${lines.length > 1 ? button('order-remove', 'Retirer', `data-id="${p.id}" data-line="${i}"`) : ''}</span></div>`
      + cardRows([['Accès', `${formatTravel(homeDays(c))} depuis les logements ; ${camp ? 'camp d’ouvriers nécessaire' : 'les ouvriers rentrent le soir'}`],
        ['Possible', room.err ? `<span class="warn">${room.err}</span>` : `jusqu’à ${fmt(room.max)}`], ['Quantité', `${qty} · coût ${fmt(pl.total * (single ? 1 : l.qty))}`]]) + (publicWork(p) ? orderRoadHtml(p, l, i, i === 0 ? tot : null) : '') + '</div>';
  });
  if (!single) html += button('order-add', 'Ajouter une case', `data-id="${p.id}"`);
  html += '</div>';
  const tracks = orderRoads(p), trackCost = tracks.reduce((t, r) => t + projectPlan(r).total, 0);
  const off = own ? null : offProgramImpact(tot.cost + trackCost); // objectifs annuels : une commande hors programme
  const bad = lines.every(l => orderCap(p.type, cellAt(l.x, l.y)).max < 1);
  const label = own ? 'Lancer' + (tot.n > 1 ? ` ${fmt(tot.n)} chantiers` : ' le chantier') : `${off ? 'Commander hors programme' : 'Commander'} ${fmt(tot.n)} chantier${tot.n > 1 ? 's' : ''}`;
  html += `<div class="order-box order-tot"><h4>Totaux</h4>${cardRows([['Chantiers', fmt(tot.n)], ['Coût estimé', trackCost ? `${fmt(tot.cost + trackCost)}, dont ${fmt(trackCost)} de piste` : fmt(tot.cost)], ['Matériaux', matsText(tot.materials)]]
      .concat(Object.keys(tot.camp).length ? [['Matériel des camps', `en plus : ${matsText(tot.camp)}`]] : []))}${machinesLine(p)}`
    + (off ? `<p class="warn"><b>Hors programme :</b> une décision lourde, prise sur le plafond ${off.year} des Travaux publics (reste ${fmt(off.capLeft)}) ; les chantiers passent devant ceux du programme encore en file. `
      + (off.bumped.length ? `Passe${off.bumped.length > 1 ? 'nt' : ''} alors à l’année suivante : ${off.bumped.map(n => `« ${n} »`).join(', ')}.` : 'Le programme tient encore sous le plafond.') + '</p>' : '')
    + `<p>${button('launch', label, `data-id="${p.id}" ${bad ? 'disabled' : ''}`)} ${button('cancel-project', 'Abandonner', `data-id="${p.id}"`)}</p></div>`;
  return html + '</div></div>';
}

// La piste d'une case du bon (25 décembre 2026) : tracée ici, bâtie la première, de la voie la plus proche jusqu'au bâtiment
function orderRoadHtml(p, l, i, tot) {
  const c = cellAt(l.x, l.y), r = orderRoadAt(p, l), from = r ? cellAt(r.from.x, r.from.y) : roadHeadFor(c);
  if (!r && !from) return cardRows([['Piste', 'elle mène déjà ici']]);
  const R = tot ? roadAdvice({ ...tot.materials, ...Object.fromEntries(Object.entries(tot.camp).map(([g, q]) => [g, q + (tot.materials[g] || 0)])) }, c) : null, haul = R ? [['Transport des matériaux', `${fmt(Math.round(R.now))} aujourd’hui, ${fmt(Math.round(R.after))} avec une piste`]] : [];
  if (!r) return cardRows([['Piste', `<span class="warn">aucune</span>, la voie la plus proche est ${atCell(from)} ${button('order-road', 'La tracer', `data-id="${p.id}" data-line="${i}"`)}`], ...haul]);
  const km = r.plan.reduce((t, s) => t + s.km, 0), P = projectPlan(r), via = r.via || [];
  return `<div class="order-track">${cardRows([['Piste', `de ${cityName(from)} à ${cityName(c)}, ${fmt(Math.round(km))} km, ${fmt(Math.round(P.total))} ${button('order-road-off', 'Retirer', `data-id="${r.id}"`)}`],
    ['Départ', `${cityName(from)} ${button('pick-road-start', 'Changer sur la carte', `data-id="${r.id}"`)}`],
    ['Passe par', `${via.map((v, k) => `${cellName(cellAt(v.x, v.y))} ${button('road-via-remove', '✕', `data-id="${r.id}" data-line="${k}" title="Retirer cette case"`)}`).join(' ')}${via.length ? ' ' : 'le chemin le plus rapide '}${button('pick-road-via', 'Ajouter une case', `data-id="${r.id}" data-line="new"`)}`],
    ['Voie', `<select data-road="paved" data-id="${r.id}"><option value="0" ${r.paved ? '' : 'selected'}>piste</option><option value="1" ${r.paved ? 'selected' : ''}>route empierrée</option></select>`], ...haul])}<p class="pc-sent"><small>Bâtie la première, en ${fmt(r.plan.length)} segment${r.plan.length > 1 ? 's' : ''}, de ${cityName(from)} vers ${cityName(c)}. Le bâtiment démarre quand elle arrive.</small></p></div>`;
}
// La carte de la piste (colonne de gauche du bon de commande et de la fiche de suivi)
function roadCardHtml(name) {
  const T = CART_SURFACE.track, P = CART_SURFACE.paved;
  return `<div class="order-card"><div><div class="pc-head">${stampHtml('road')}<h4>${name}</h4></div><div class="pc-por">${bureauName(PROJECTS.road.ministry)}</div></div>
      ${cardSection('Ce qu’il fait', [['Piste', `charrettes à ${fmt(T.speed * 30)} km par jour, ${NUM_FR.format(T.load)} t`], ['Route empierrée', `charrettes à ${fmt(P.speed * 30)} km par jour, ${NUM_FR.format(P.load)} t, toute l’année`]],
        '<p class="pc-sent">Par segments d’une journée de marche ; chaque segment a son camp, qui avance avec le front.</p>')}
      ${cardSection('Ce qu’il coûte, par km', [['Travail', `${NUM_FR.format(ROAD.laborNPerKm)} mois-homme N en terrain dégagé, plus selon le terrain et les gués`], ['Matériaux', `${cargo('sawnWood', ROAD.sawnWoodPerKm)} · ${cargo('tools', ROAD.toolsPerKm)} ; du calcaire en plus pour une route empierrée`], ['Camps', 'les vivres des ouvriers, en plus']])}
      ${cardSection('Règles', [['Segments', `${fmt(ROAD.segmentKm)} km chacun, lancés l’un après l’autre`], ['Camps', 'à la fin d’un segment : démonter ou laisser en hameau']])}</div>`;
}
// La carte d'un bâtiment (colonne de gauche du bon de commande et de la fiche de suivi) ; extra : lignes ajoutées à « Ce qu'il coûte »
function buildingCardHtml(type, est, mats, extra = []) {
  const tpl = PROJECTS[type], F = tplFacility(tpl), ent = F && ENTERPRISES[tpl.effect.facility];
  const S = projectSections(type, { site: null, est, mats, access: '' });
  S.cost.splice(3, 0, ...extra);
  return `<div class="order-card"><div><div class="pc-head">${stampHtml(type)}<h4>${tpl.name}</h4></div><div class="pc-por">${bureauName(catalogMinistry(tpl))}${ent ? ` · ${ent.name}` : ''}</div></div>
      ${cardSection('Ce qu’il fait', S.does, `<p class="pc-sent">${S.sentence}</p>`)}${cardSection('Ce qu’il coûte, par chantier', S.cost)}${cardSection('Pour tourner', S.run)}${cardSection('Règles', S.rules)}</div>`;
}

// ---------- Bon de commande de la piste (20 décembre 2026) : même gabarit ; le tracé va de case en case, par les cases relais ----------
function roadOrderHtml(p) {
  const port = p.from ? cellAt(p.from.x, p.from.y) : cellOf(portDepot()), dest = cellAt(p.dest.x, p.dest.y);
  const plan = projectPlan(p), segs = p.plan, km = segs.reduce((s, x) => s + x.km, 0);
  const pts = roadPoints();
  // Une liste de cases, par leur seul code
  const sel = (key, cur, line) => `<select data-road="${key}" data-id="${p.id}"${line !== undefined ? ` data-line="${line}"` : ''}>${pts.map(q => `<option value="${q.x},${q.y}" ${q.x === cur.x && q.y === cur.y ? 'selected' : ''}>${cityName(q)}</option>`).join('')}${pts.some(q => q.x === cur.x && q.y === cur.y) ? '' : `<option selected value="${cur.x},${cur.y}">${cityName(cur)}</option>`}</select>`;
  let html = `
    <div class="bureau-head">
      ${button('back', '← Chantiers')}
      <h2>Bon de commande : ${p.name}</h2><span class="sub">maître d’œuvre : Travaux publics · montage public · ${statusText(p)}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body order-cols">
    ${roadCardHtml(p.name)}
    <div class="order-side"><div class="order-box"><h4>Tracé</h4>`;
  const via = p.via || [];
  html += `<div class="pc-row"><span>De</span><span class="road-pick">${sel('from', port)}${button('pick-road-start', 'Sur la carte', `data-id="${p.id}"`)}</span></div>`;
  via.forEach((v, i) => { html += `<div class="pc-row"><span>${i ? '' : 'Par'}</span><span class="road-pick">${sel('via', v, i)}${button('pick-road-via', 'Sur la carte', `data-id="${p.id}" data-line="${i}"`)}${button('road-via-remove', 'Retirer', `data-id="${p.id}" data-line="${i}"`)}</span></div>`; });
  html += `<div class="pc-row"><span>${via.length ? '' : 'Par'}</span><span>${button('pick-road-via', 'Ajouter une case relais', `data-id="${p.id}" data-line="new"`)}</span></div>`;
  html += `<div class="pc-row"><span>À</span><span class="road-pick">${sel('dest', dest)}${button('pick-road-end', 'Sur la carte', `data-id="${p.id}"`)}</span></div>`;
  html += `<div class="pc-row"><span>Revêtement</span><span><select data-road="paved" data-id="${p.id}"><option value="0" ${p.paved ? '' : 'selected'}>piste</option><option value="1" ${p.paved ? 'selected' : ''}>route empierrée</option></select></span></div>`;
  html += cardRows([['Aujourd’hui', `${formatTravel(cartDays(port, dest))} de charrette de ${cityName(port)} à ${cityName(dest)}`]]);
  html += '<p class="pc-sent"><small>Le tracé va de case en case : du départ aux cases relais, dans l’ordre, puis à l’arrivée.</small></p>';
  if (!segs.length) html += `<p class="warn">${roadWhy(p)}</p>`;
  segs.forEach((s, i) => {
    const a = cellAt(...s.path[0]), b = cellAt(...s.path[s.path.length - 1]);
    html += `<div class="order-site"><div class="order-site-top"><b>Segment ${i + 1}</b><span>${cityName(a)} → ${cityName(b)} · ${fmt(s.km)} km${s.crossings ? ` · ${fmt(s.crossings)} gué${s.crossings > 1 ? 's' : ''}` : ''}</span></div>`
      + cardRows([['Travail', `${fmt(s.labor.N.monthMen)} mois-homme N · ${fmt(s.labor.Q.monthMen)} mois-homme Q`], ['Matériaux', Object.keys(s.materials).filter(m => s.materials[m]).map(m => cargo(m, s.materials[m])).join(' · ')], ['Camp', 'il avance avec le front']]) + '</div>';
  });
  html += '</div>';
  const off = offProgramImpact(plan.total); // objectifs annuels : une commande hors programme
  html += `<div class="order-box order-tot"><h4>Totaux</h4>${cardRows([['Longueur', `${fmt(km)} km · ${fmt(segs.length)} segment${segs.length > 1 ? 's' : ''}`], ['Coût estimé', fmt(plan.total)],
      ['dont', `matériaux ${fmt(plan.materials)} · salaires ${fmt(plan.labor)} · vivres des camps ${fmt(plan.camp)}`], ['Durée standard', daysText(plan.minWeeks)]])}`
    + (off ? `<p class="warn"><b>Hors programme :</b> une décision lourde, prise sur le plafond ${off.year} des Travaux publics (reste ${fmt(off.capLeft)}). `
      + (off.bumped.length ? `Passe${off.bumped.length > 1 ? 'nt' : ''} alors à l’année suivante : ${off.bumped.map(n => `« ${n} »`).join(', ')}.` : 'Le programme tient encore sous le plafond.') + '</p>' : '')
    + `<p>${button('launch', p.paved ? 'Lancer la route empierrée' : 'Lancer la piste', `data-id="${p.id}" ${!segs.length ? 'disabled' : ''}`)} ${button('cancel-project', 'Abandonner', `data-id="${p.id}"`)}</p></div>`;
  return html + '</div></div>';
}

// Une quantité courte : unités entières pour les caisses, sacs, têtes ; une décimale au plus pour le reste ; un tiret pour rien
const qtyShort = (m, v) => v < 0.05 ? '—' : isWholeGood(m) ? fmt(Math.round(v)) : fmt(Math.round(v * 10) / 10);
// ---------- Fiche de suivi de projet ----------
// Un tableau quadrillé : `head` = titres, `rows` = lignes de cellules (la première à gauche, les autres à droite)
const sheetTable = (head, rows, cls = '') => `<table class="calc ${cls}"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table>`;
const sheetRow = (cells, cls = '') => `<tr${cls ? ` class="${cls}"` : ''}>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
// Les matériaux d'un chantier (22 décembre 2026) : un seul tableau, où requis = utilisé + sur place + en route + commission + reste.
// Seulement ce qui est à lui (8 décembre 2026) ; une ligne rouge dit pourquoi un matériau n'arrive pas.
function materialsTable(p) {
  const active = p.status === 'active', goods = Object.keys(p.materials).filter(m => p.materials[m] > 0), given = FOUNDING.commission.includes(p.type), late = [];
  const rows = goods.map(m => {
    const need = p.materials[m], used = p.consumed[m] || 0, com = given ? Math.min(need - used, commissionCover(p, m)) : 0;
    const c = active ? chantierDemand(p, m) : { held: 0, mineRoad: 0, short: null };
    const left = Math.max(0, need - used - com - c.held - c.mineRoad), stuck = c.short && left >= 0.05;
    if (stuck) late.push(`<b>${GOODS[m].name}</b> : ${c.text}${c.others >= 0.05 ? ` (au dépôt, ${qtyShort(m, c.others)} à d’autres)` : ''}.`);
    const state = used >= need - 1e-6 ? 'fini' : stuck ? c.short : left < 0.05 ? (com > 0 && c.held + c.mineRoad < 0.05 ? 'assuré' : c.mineRoad >= 0.05 ? 'en route' : 'tout est là') : !active ? 'pas commencé' : c.flow > 0.01 || c.mineRoad >= 0.05 ? 'en route' : 'assez pour l’instant';
    return sheetRow([`${GOODS[m].name} <small>${GOODS[m].unit}</small>`, qtyShort(m, need), qtyShort(m, used), qtyShort(m, c.held), qtyShort(m, c.mineRoad), ...(given ? [qtyShort(m, com)] : []), qtyShort(m, left), state], stuck ? 'stuck' : '');
  });
  return sheetTable(['Matériau', 'Requis', 'Utilisé', 'Sur place', 'En route', ...(given ? ['Commission'] : []), 'Reste', 'État'], rows, 'state') + (late.length ? `<p class="warn calc-why">${late.join('<br>')}</p>` : '');
}
// Les machines d'un chantier (13 décembre 2026) : les commandes passées, sinon le devis des Ateliers
function machinesLine(p) {
  if (!(p.materials && p.materials.machines > 0) || typeof projectMachines !== 'function' || !ateliers().length) return '';
  const os = (state.orders || []).filter(o => o.client === 'proj:' + p.id && o.status === 'open');
  const q = projectMachineQuote(p);
  const parts = [];
  if (os.length) parts.push(`commandées : ${os.map(o => `${prodLabel(o.product, o.qty)} chez ${(ateliers().find(a => a.id === o.atelier) || {}).name || ''}, promis${o.qty > 1 ? 'es' : 'e'} le ${shortDate(o.dueDay)}`).join(' ; ')}`);
  if (q && q.who.length) parts.push(`devis des Ateliers pour le reste : ${fmt(q.price)}, livrées le ${shortDate(q.due)} (${q.who.join(', ')})`);
  else if (!q) parts.push('aucun Atelier ne prend la commande aujourd’hui (carnets de plus de 6 mois)');
  return parts.length ? `<p><small><b>Machines</b> : ${parts.join(' · ')}.</small></p>` : '';
}
function projectSheetHtml(p) {
  if (p.type === 'road') return p.status === 'draft' ? roadOrderHtml(p) : roadSheetHtml(p);
  if (p.status === 'draft') return orderSheetHtml(p); // un chantier en préparation est un bon de commande
  // Fiche de suivi (20 décembre 2026) : même gabarit que le bon de commande ; à gauche le bâtiment, à droite l'avancement, les matériaux,
  // les ouvriers, les coûts et l'historique, en blocs verticaux
  const tpl = PROJECTS[p.type];
  const d = p.depotId ? depotById(p.depotId) : null;
  const plan = projectPlan(p);
  const seg = p.type === 'segment';
  const matsText = m => Object.keys(m).map(g => cargo(g, m[g])).join(' · ') || '—';
  const travail = ['Travail', Object.entries(p.labor).map(([q, l]) => `${fmt(l.monthMen)} mois-homme ${q} (${fmt(l.max)} au plus)`).join(' · ')];
  const card = seg || !tpl ? roadCardHtml(seg && projectById(p.parent) ? projectById(p.parent).name : p.name) : buildingCardHtml(p.type, { cost: plan.total, weeks: plan.minWeeks }, matsText(p.materials), [travail]);
  let html = `
    <div class="bureau-head">
      ${seg ? button('open-project', '← Piste entière', `data-id="${p.parent}"`) : button('back', '← Chantiers')}
      <h2>${p.name}</h2><span class="sub">Porteur : ${ownerName(p)} · ${p.btp ? 'marché public à prix ferme' : p.district ? 'chantier du district : ouvriers embauchés parmi les actifs libres, salaires et matériaux payés sur la caisse du district' : p.private ? 'montage privé' : p.entType ? 'financé sur les bénéfices de l’entreprise, qui embauche elle-même' : 'maître d’œuvre : Travaux publics · montage public'} · ${cellName(p)} · ${statusText(p)}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body order-cols suivi">${card}<div class="order-side">`;
  // Avancement
  html += `<div class="order-box"><h4>Avancement</h4>${bar(p.progress)}${cardRows([['ETA', etaText(p)], ['Durée standard', daysText(plan.minWeeks)], ['Facteur limitant', (p.status === 'active' && p.limiting) || '—']])}`;
  if (p.status === 'active' && p.blockers.length) html += `<p class="warn"><b>${p.working ? 'Ralenti' : 'Arrêté'} :</b> ${p.blockers.join(' ; ')}.</p>`;
  if (p.status === 'queued') html += queuedLine(p);
  if (p.status === 'planned') html += plannedLine(p);
  html += '</div>' + contractBoxHtml(p);
  html += '<div class="order-box"><h4>Matériaux</h4>' + materialsTable(p);
  html += machinesLine(p) + '</div>';
  // Ouvriers et logement
  html += '<div class="order-box"><h4>Ouvriers et logement</h4>' + sheetTable(['Ouvriers', 'Présents', 'Au plus', 'Mois de travail faits', 'Prévus'], Object.entries(p.labor).map(([q, l]) => sheetRow([QUALIFICATIONS[q] || q, fmtP(p.workers[q]), fmt(l.max), fmt(p.laborDone[q]), fmt(l.monthMen)])));
  if (p.camp) {
    const cs = { active: 'en service', pending: 'chantier fini, à démonter ou laisser', hamlet: 'laissé : hameau non officiel', dismantled: 'démonté' }[p.camp.status];
    html += cardRows([['Camp d’ouvriers', `${cs} · ${fmtP(p.camp.occupants)} occupants · ${fmt(d ? d.stock.food || 0 : 0)} t de vivres sur place`]]);
    if (p.camp.status === 'pending') html += `<p>${button('camp-keep', 'Garder le camp', `data-id="${p.id}"`)} ${button('camp-remove', 'Démonter', `data-id="${p.id}"`)}</p>`;
  } else html += note('Site dans le rayon de trajet quotidien des logements : pas de camp.');
  html += '</div>';
  // Coûts
  html += `<div class="order-box"><h4>Coûts</h4>${sheetTable(['Matériaux', 'Salaires', ...(plan.camp ? ['Vivres du camp'] : []), ...(plan.haul ? ['Charrettes'] : []), 'Prévu', 'Engagé à ce jour'], [sheetRow([fmt(plan.materials), fmt(plan.labor), ...(plan.camp ? [fmt(plan.camp)] : []), ...(plan.haul ? [fmt(plan.haul)] : []), `<b>${fmt(plan.total)}</b>`, `<b>${fmt(p.spent)}</b>`])], 'even')}</div>`;
  // Historique : les dernières lignes
  html += `<div class="order-box"><h4>Historique</h4><ul class="journal">${p.history.slice(0, 6).map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('')}</ul></div>`;
  return html + '</div></div>';
}
