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
      <h2>${p.name}</h2><span class="sub">Porteur : ${bureauName(p.ministry)} · maître d’œuvre : Travaux publics · montage public · ${cellName(port)} → ${cellName(dest)} · ${statusText(p)}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;
  const now = travelDays(port, dest);
  html += kpis([
    ['Longueur', fmt(km) + ' km'],
    ['Segments', fmt(segs.length)],
    ['En charrette, départ → arrivée', planned ? `${formatTravel(cartDays(port, dest))} aujourd’hui` : `${formatTravel(cartDays(port, dest))} (avant : ${formatTravel(p.travelBefore)})`],
    ['Avancement', fmt(p.progress * 100) + ' %'],
    ['ETA', draft ? `≥ ${fmt(plan.minWeeks)} sem.` : etaText(p)],
  ]);
  if (!draft) html += bar(p.progress);
  if (p.status === 'queued') html += queuedLine(p);
  if (p.status === 'active' && p.blockers.length) html += `<p class="warn"><b>${p.working ? 'Ralenti' : 'Arrêté'} :</b> ${p.blockers.join(' ; ')}.</p>`;
  if (draft) {
    html += `<p>${PROJECTS.road.description}</p>`;
    const pts = roadPoints();
    const sel = (key, cur) => `<select data-road="${key}" data-id="${p.id}">${pts.map(q => `<option value="${q.x},${q.y}" ${q.x === cur.x && q.y === cur.y ? 'selected' : ''}>${q.name} (${cellName(q)})</option>`).join('')}${pts.some(q => q.x === cur.x && q.y === cur.y) ? '' : `<option selected value="${cur.x},${cur.y}">${cellName(cur)}</option>`}</select>`;
    html += `<div class="form">De ${sel('from', p.from || cellOf(portDepot()))} à ${sel('dest', p.dest)} · revêtement <select data-road="paved" data-id="${p.id}"><option value="0" ${p.paved ? '' : 'selected'}>piste (charrettes 20 km/j, 1 t)</option><option value="1" ${p.paved ? 'selected' : ''}>route empierrée (27 km/j, 1,5 t, calcaire et cantonniers)</option></select> ${button('pick-road-start', 'Départ sur la carte…', `data-id="${p.id}"`)} ${button('pick-road-end', 'Arrivée sur la carte…', `data-id="${p.id}"`)}</div>`;
    html += note('Le départ et l’arrivée se choisissent dans les listes (capitale, ports et entrepôts, bourgs, hameaux, étapes, sites, chantiers, avant-poste) ou n’importe où à terre sur la carte. Une route empierrée se paie en calcaire et en cantonniers ; sans entretien, elle redevient piste.');
    if (!segs.length) html += '<p class="warn">Aucun tracé possible jusqu’à cette destination.</p>';
  }

  html += '<h3>Segments</h3><table class="grid"><tr><th>#</th><th>De → à</th><th>km</th><th>Gués</th><th>N</th><th>Q</th><th>Planches</th><th>Calcaire</th><th>Outils</th><th>État</th><th>Avancement</th><th>ETA</th><th>Camp</th><th></th></tr>';
  segs.forEach((s, i) => {
    const a = cellAt(...s.path[0]), b = cellAt(...s.path[s.path.length - 1]);
    const camp = !s.camp ? '—' : { active: `${fmtP(s.camp.occupants)} au front`, pending: 'à décider', hamlet: 'hameau', dismantled: 'démonté' }[s.camp.status];
    html += `<tr><td>${i + 1}</td><td>${cellName(a)} → ${cellName(b)}</td><td>${fmt(s.km)}</td><td>${fmt(s.crossings)}</td>`
      + `<td>${fmt(s.labor.N.monthMen)} m-h</td><td>${fmt(s.labor.Q.monthMen)} m-h</td><td>${fmt(s.materials.sawnWood)} t</td><td>${fmt(s.materials.limestone || 0)} t</td><td>${fmt(s.materials.tools)}</td>`
      + `<td>${planned ? 'prévu' : statusText(s)}</td><td>${planned ? '' : fmt(s.progress * 100) + ' %'}</td><td>${planned ? '' : s.status === 'queued' ? '' : etaText(s)}</td><td>${planned ? '' : camp}</td>`
      + `<td>${planned ? '' : button('open-project', 'Fiche', `data-id="${s.id}"`)}</td></tr>`;
  });
  html += '</table>';
  if (!draft) {
    const pending = segs.filter(s => s.camp && s.camp.status === 'pending');
    for (const s of pending) html += `<p>Camp du segment ${s.index + 1} (étape en ${cellName(s)}) : ${button('camp-remove', 'Démonter', `data-id="${s.id}"`)} ${button('camp-keep', 'Laisser (hameau)', `data-id="${s.id}"`)}</p>`;
  }

  html += '<div class="cols"><div><h3>Coûts</h3><table>';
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
  if (!draft) html += '<div><h3>Historique</h3><ul class="journal">' + p.history.map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul></div>';
  return html + '</div></div>';
}

// ---------- Bon de commande : un chantier en préparation, sur une seule page (lot R2d) ----------
// Ce que fait le bâtiment, ses coûts par unité, la liste des emplacements (case et quantité), les totaux, un seul bouton.
function orderSheetHtml(p) {
  const tpl = PROJECTS[p.type], lines = orderLines(p), single = orderSingle(p.type), own = selfBuilt(p);
  const plan0 = planAt(p, cellAt(lines[0].x, lines[0].y)), tot = orderTotals(p);
  let html = `
    <div class="bureau-head">
      ${button('back', '← Chantiers')}
      <h2>${p.name} : bon de commande</h2><span class="sub">Porteur : ${ownerName(p)} · ${p.private ? 'montage privé' : p.entType ? 'financé sur les bénéfices de l’entreprise, qui embauche elle-même' : 'maître d’œuvre : Travaux publics · montage public'} · en préparation</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body order-sheet">
    <p>${tpl.description}</p>
    <h4 class="order-h">Par unité</h4>
    <table class="grid"><tr><th>Coût prévu</th><th>Matériaux (hors camp)</th><th>Travail (effectif maximal)</th><th>Durée minimale</th><th>Retour en or</th></tr><tr>
      <td>${fmt(plan0.total)}</td>
      <td>${Object.keys(p.materials).map(m => `${GOODS[m].name} ${qtyLabel(m, p.materials[m])}`).join(', ') || '—'}</td>
      <td>${Object.entries(p.labor).map(([q, l]) => `${q} : ${fmt(l.monthMen)} mois-h. (${fmt(l.max)} au plus)`).join(' ; ')}</td>
      <td>${fmt(plan0.minWeeks)} sem.</td>
      <td>${p.materials ? goldReturn(p.materials, tpl).text : '—'}</td></tr></table>
    <h4 class="order-h">Emplacements</h4>`;
  html += '<table class="grid"><tr><th>Case</th><th>Terrain</th><th>Logements</th><th>Camp</th><th>État</th><th>Quantité</th><th>Coût</th><th></th></tr>';
  lines.forEach((l, i) => {
    const c = cellAt(l.x, l.y), room = orderCap(p.type, c), pl = planAt(p, c), camp = (() => { const x = p.x, y = p.y; p.x = c.x; p.y = c.y; const r = needsCamp(p); p.x = x; p.y = y; return r; })();
    html += `<tr><td><b>${cellName(c)}</b></td><td>${TERRAINS[c.terrain].name}${c.forest ? ', boisé' : ''}</td><td>${formatTravel(homeDays(c))}</td><td>${camp ? 'camp nécessaire' : 'rentrent le soir'}</td>`
      + `<td>${room.err ? `<span class="warn">${room.err}</span>` : `possible, jusqu’à ${fmt(room.max)}`}</td>`
      + `<td>${single || room.max <= 1 ? '1' : `<input type="number" class="small" min="1" max="${room.max}" step="1" value="${l.qty}" data-order-qty="1" data-id="${p.id}" data-line="${i}">`}</td>`
      + `<td>${fmt(pl.total * (single ? 1 : l.qty))}</td>`
      + `<td>${button('pick-site', 'Changer', `data-id="${p.id}" data-line="${i}" title="Choisir une autre case sur la carte"`)} ${lines.length > 1 ? button('order-remove', '✕', `data-id="${p.id}" data-line="${i}" title="Retirer cette case"`) : ''}</td></tr>`;
  });
  html += '</table>';
  if (!single) html += `<p>${button('order-add', 'Ajouter une case', `data-id="${p.id}"`)} <small>pour choisir une autre case sur la carte ; les cases retenues y sont marquées</small></p>`;
  const off = own ? null : offProgramImpact(tot.cost); // objectifs annuels : une commande hors programme
  const bad = lines.every(l => orderCap(p.type, cellAt(l.x, l.y)).max < 1);
  html += machinesLine(p);
  html += `<h4 class="order-h">Totaux</h4><table>${row('Chantiers', fmt(tot.n))}${row('Coût prévu', `<b>${fmt(tot.cost)}</b>`)}`
    + `${row('Matériaux (sans les camps)', Object.keys(tot.materials).map(m => `${GOODS[m].name} ${qtyLabel(m, tot.materials[m])}`).join(', ') || '—')}`
    + `${Object.keys(tot.camp).length ? row('Matériel des camps (en plus)', Object.keys(tot.camp).map(m => `${GOODS[m].name} ${qtyLabel(m, tot.camp[m])}`).join(', ')) : ''}</table>`;
  if (off) html += `<p class="warn"><b>Hors programme :</b> une décision lourde, prise sur le plafond ${off.year} des Travaux publics (reste ${fmt(off.capLeft)}) ; les chantiers passent devant ceux du programme encore en file. `
    + (off.bumped.length ? `Passe${off.bumped.length > 1 ? 'nt' : ''} alors à l’année suivante : ${off.bumped.map(n => `« ${n} »`).join(', ')}.` : 'Le programme tient encore sous le plafond.') + '</p>';
  const label = own ? 'Lancer' + (tot.n > 1 ? ` ${fmt(tot.n)} chantiers` : ' le chantier') : `${off ? 'Commander hors programme' : 'Commander'} ${fmt(tot.n)} chantier${tot.n > 1 ? 's' : ''}`;
  html += `<p>${button('launch', label, `data-id="${p.id}" ${bad ? 'disabled' : ''}`)} ${button('cancel-project', 'Abandonner', `data-id="${p.id}"`)}</p>`;
  return html + '</div></div>';
}

// Une quantité courte : unités entières pour les caisses, sacs, têtes ; une décimale au plus pour le reste ; un tiret pour rien
const qtyShort = (m, v) => v < 0.05 ? '—' : isWholeGood(m) ? fmt(Math.round(v)) : fmt(Math.round(v * 10) / 10);
// ---------- Fiche de suivi de projet ----------
// Lot V4A-1b-chantiers : la demande d'un chantier à la bourse, matériau par matériau
function lotsHtml(p) {
  let h = '<h3>Demandes à la bourse</h3>';
  // Uniquement ce qui est au chantier (à lui) ; le stock des autres propriétaires du même dépôt est à part : il faut l'acheter (8 décembre 2026)
  const rows = Object.keys(p.materials).filter(m => p.materials[m] > 0 && p.consumed[m] < p.materials[m] - 1e-6).map(m => {
    const c = chantierDemand(p, m);
    return `<tr><td>${GOODS[m].name}</td><td>${qtyShort(m, c.want)}</td><td>${qtyShort(m, c.held)}</td><td>${qtyShort(m, c.mineRoad)}</td><td class="${c.missing >= 0.5 ? 'warn' : ''}">${qtyShort(m, c.missing)}</td><td>${qtyShort(m, c.others)}</td><td><small>${c.text}</small></td></tr>`;
  }).join('');
  if (!rows) return h + note('Plus rien à demander : tout est reçu ou consommé.');
  h += `<table class="grid"><tr><th></th><th>Besoin</th><th>En stock</th><th>En livraison</th><th>Manque</th><th>Dépôt, autres</th><th>État</th></tr>${rows}</table>`;
  return h + note(`Le chantier demande lui-même à la bourse de quoi couvrir ses ${fmt(LOGISTICS.lotCoverWeeks)} prochaines semaines de travaux. Il paie à l’arrivée, sur son financement, et ce qui est arrivé est à lui jusqu’à ce qu’il le consomme ; le transport jusqu’au chantier est à sa charge.`);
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
  if (p.type === 'road') return roadSheetHtml(p);
  if (p.status === 'draft') return orderSheetHtml(p); // un chantier en préparation est un bon de commande, sur une seule page
  const tpl = PROJECTS[p.type];
  const site = cellAt(p.x, p.y);
  const d = p.depotId ? depotById(p.depotId) : null;
  const plan = projectPlan(p);
  const seg = p.type === 'segment';
  let html = `
    <div class="bureau-head">
      ${seg ? button('open-project', '← Piste entière', `data-id="${p.parent}"`) : button('back', '← Chantiers')}
      <h2>${p.name}</h2><span class="sub">Porteur : ${ownerName(p)} · ${p.district ? 'chantier du district : ouvriers embauchés parmi les actifs libres, salaires et matériaux payés sur la caisse du district' : p.private ? 'montage privé, ouvriers embauchés par la société, matériaux achetés à la bourse' : p.entType ? 'financé sur les bénéfices de l’entreprise, qui embauche elle-même' : 'maître d’œuvre : Travaux publics · montage public'} · ${seg ? `${fmt(p.km)} km, ${cellName(cellAt(...p.path[0]))} → ${cellName(cellAt(...p.path[p.path.length - 1]))} · front en ${cellName(site)}` : cellName(site)} · ${statusText(p)}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;

  // En-tête : avancement et ETA
  html += kpis([
    ['Avancement', fmt(p.progress * 100) + ' %'],
    ['ETA', etaText(p)],
    ['Durée minimale', fmt(plan.minWeeks) + ' sem.'],
    ['Facteur limitant', p.status === 'active' ? p.limiting : '—'],
  ]) + bar(p.progress);
  if (p.status === 'active' && p.blockers.length) html += `<p class="warn"><b>${p.working ? 'Ralenti' : 'Arrêté'} :</b> ${p.blockers.join(' ; ')}.</p>`;
  if (p.status === 'queued') html += queuedLine(p);
  if (p.status === 'planned') html += plannedLine(p);

  html += '<div class="cols">';

  // Matériaux
  const byCommission = FOUNDING.commission.includes(p.type); // bâtiment d'institution : la commission en apporte les matériaux
  html += `<div><h3>Matériaux</h3><table class="grid"><tr><th></th><th>Requis</th><th>Utilisé</th><th>En stock</th><th>En livraison</th>${byCommission ? '<th>Commission</th>' : ''}</tr>`;
  for (const m in p.materials) {
    const c = p.status === 'active' ? chantierDemand(p, m) : { held: 0, mineRoad: 0 }; // seulement ce qui est à lui, pas le stock des autres ni les navires du pays
    html += `<tr><td>${GOODS[m].name}</td><td>${qtyLabel(m, p.materials[m])}</td><td>${qtyShort(m, p.consumed[m] || 0)}</td><td>${qtyShort(m, c.held)}</td><td>${qtyShort(m, c.mineRoad)}</td>${byCommission ? `<td>${fmt(commissionCover(p, m))}</td>` : ''}</tr>`;
  }
  html += '</table>';
  if (byCommission) html += note('Les navires de la commission apportent les matériaux de ce bâtiment : débarqués sur le quai (en concurrence avec le commerce) et portés directement sur le chantier, sans rien payer.');
  html += note('Les matériaux viennent de la bourse (voir plus bas) ; la commission apporte seulement ceux de ses bâtiments.');
  if (p.status === 'active') html += lotsHtml(p);
  html += machinesLine(p);
  html += '</div>';

  // Ouvriers et logement
  html += '<div><h3>Ouvriers et logement</h3><table class="grid"><tr><th></th><th>Travail</th><th>Fait</th><th>Présents</th><th>Plafond</th></tr>';
  for (const q in p.labor) {
    const l = p.labor[q];
    html += `<tr><td>${q}</td><td>${fmt(l.monthMen)} mois-h.</td><td>${fmt(p.laborDone[q])}</td><td>${fmtP(p.workers[q])}</td><td>${fmt(l.max)}</td></tr>`;
  }
  html += '</table>';
  if (p.camp) {
    const cs = { active: 'en service', pending: 'chantier fini, à démonter ou laisser', hamlet: 'laissé : hameau non officiel', dismantled: 'démonté' }[p.camp.status];
    html += `<table>${row('Camp d’ouvriers', cs)}${row('Occupants', fmtP(p.camp.occupants))}${row('Vivres sur place', fmt(d.stock.food || 0) + ' t')}</table>`;
    if (p.camp.status === 'pending') html += `<p>Décision en attente au dossier des Travaux publics. ${button('camp-keep', 'Garder le camp', `data-id="${p.id}"`)} ${button('camp-remove', 'Démonter', `data-id="${p.id}"`)}</p>`;
  } else html += note('Site dans le rayon de trajet quotidien des logements : pas de camp.');
  html += '</div>';

  // Coûts
  html += '<div><h3>Coûts</h3><table>';
  html += row('Matériaux importés (prévu)', fmt(plan.materials));
  html += row('Salaires (prévu)', fmt(plan.labor));
  if (plan.camp) html += row('Vivres du camp (valeur prévue)', fmt(plan.camp));
  html += row('<b>Total prévu</b>', `<b>${fmt(plan.total)}</b>`);
  html += row('<b>Engagé à ce jour</b>', `<b>${fmt(p.spent)}</b>`);
  html += '</table>';
  html += '</div>';

  // Historique
  html += '<div><h3>Historique</h3><ul class="journal">' + p.history.map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul></div>';
  return html + '</div></div>';
}
