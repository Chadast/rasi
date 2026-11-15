'use strict';
// Rasi – interface : horloge, rendu de la carte, volets des bureaux, fiches, actions du joueur.
// Chargé après data.js et sim.js (même portée globale).

// ================= Vitesse et horloge =================
let speed = 0, acc = 0, lastFrame = performance.now();

function setSpeed(s) {
  speed = s;
  acc = 0;
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === s));
}

function frame(now) {
  requestAnimationFrame(frame); // l'image suivante est demandée d'abord : une erreur ne peut plus arrêter l'horloge
  const dt = Math.min(now - lastFrame, 250);
  lastFrame = now;
  if (speed <= 0) return;
  acc += dt;
  const interval = 1000 / (speed * BASE_DAYS_PER_SECOND); // ms par jour de jeu
  try {
    while (acc >= interval) { acc -= interval; advanceDay(); }
  } catch (e) {
    acc = 0;
    setSpeed(0);
    // Une semaine interrompue laisserait l'état à moitié mis à jour : on revient au début de la semaine
    const step = tickStep, backup = tickBackup;
    tickStep = tickBackup = null;
    const where = step ? ` à l’étape « ${AUDIT_STEPS[step] || step} »` : '';
    console.error(`Erreur pendant la simulation${where}`, e);
    let restored = false;
    if (step && backup) { try { applyState(JSON.parse(backup)); restored = true; } catch (e2) { console.error(e2); } }
    toast(`Erreur pendant la simulation${where} : partie en pause${restored ? ', remise au début de la semaine' : ''}. Si cela revient, exportez la partie.`);
  }
}

// ================= Rendu =================
const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');
const view = { cell: 30, zoom: 1, ox: 0, oy: 0, dpr: 1 };
const ZOOM = { min: 1, max: 6, step: 1.25 };

// Le décalage reste dans les bords : la carte ne sort jamais du cadre
function clampView() {
  const W = view.cell * S;
  view.ox = clamp(view.ox, W - W * view.zoom, 0);
  view.oy = clamp(view.oy, W - W * view.zoom, 0);
}

// Zoom autour d'un point de l'écran (le point sous le curseur ne bouge pas)
function zoomAt(mx, my, factor) {
  const z = clamp(view.zoom * factor, ZOOM.min, ZOOM.max);
  view.ox = mx - (mx - view.ox) * z / view.zoom;
  view.oy = my - (my - view.oy) * z / view.zoom;
  view.zoom = z;
  clampView();
  canvas.classList.toggle('zoomed', z > 1);
  renderMap();
}
const layersOn = { relief: true, coverage: false, population: true, flows: true, sites: true };
let hover = null, selected = null;
// Choix sur la carte : { kind: 'site' | 'roadEnd', projectId }
let pick = null;

// Marge autour de la carte pour le cadre de feuille (filet, bande d'échelle) et les repères A–T, 1–20
const MAP_MARGIN = 40;
const MAP_FONT = "'Archivo Narrow', 'Arial Narrow', sans-serif";
function resizeCanvas() {
  const box = document.getElementById('mapbox');
  const size = Math.max(200, Math.min(box.clientWidth, box.clientHeight) - 2 * MAP_MARGIN);
  const dpr = window.devicePixelRatio || 1;
  const before = view.cell;
  view.dpr = dpr;
  view.cell = Math.floor(size / S);
  // Garder le même endroit en vue si la taille change
  view.ox *= view.cell / before;
  view.oy *= view.cell / before;
  const px = view.cell * S;
  canvas.style.width = px + 'px';
  canvas.style.height = px + 'px';
  canvas.parentElement.style.setProperty('--k', view.cell + 'px');
  canvas.width = px * dpr;
  canvas.height = px * dpr;
  clampView();
  renderMap();
}

const rgb = (c, k = 1) => `rgb(${clamp(c[0] * k, 0, 255) | 0},${clamp(c[1] * k, 0, 255) | 0},${clamp(c[2] * k, 0, 255) | 0})`;

// Ombrage simple : lumière venant du nord-ouest
function hillshade(c) {
  const alt = (dx, dy) => { const n = cellAt(c.x + dx, c.y + dy); return isLandCell(n) ? n.alt : c.alt; };
  const slope = (alt(1, 0) - alt(-1, 0)) + (alt(0, 1) - alt(0, -1));
  return clamp(1 + slope * 0.00025, 0.85, 1.15);
}

// Un district vient d'apparaître : le joueur le nomme et nomme son chef (la partie est en pause)
function renderDistrictDialog() {
  const dlg = document.getElementById('districtDialog');
  if (!dlg || !state.namingDistrict || dlg.open) return;
  const d = (state.districts || []).find(x => x.id === state.namingDistrict);
  if (!d) { state.namingDistrict = null; return; }
  if (typeof setSpeed === 'function') setSpeed(0);
  const c = cellAt(d.x, d.y);
  document.getElementById('districtBody').innerHTML = `<p>${isCapital(c) ? 'La capitale' : cellName(c)} passe ${fmt(DISTRICT.minPop)} habitants : un district naît autour d’elle (${fmt((2 * DISTRICT.radius + 1) ** 2)} cases).</p>`
    + `<p><label>Nom du district<br><input id="districtName" type="text" maxlength="60" value="${esc(d.name)}"></label></p>`
    + `<p><label>Chef du district<br><input id="districtGov" type="text" maxlength="60" value="${esc(d.chief.name)}"></label><br><small>${esc(d.chief.ethnicity)}, ${fmt(d.chief.age)} ans, compétence ${fmt(d.chief.competence)}/5 · ${politicsText(d.chief.politics)}</small></p>`;
  dlg.showModal();
}
// v3 : cérémonie de fondation — nommer le responsable parmi 2 ou 3 candidats et faire les choix fondateurs (la partie est en pause)
function renderFoundingDialog() {
  const dlg = document.getElementById('foundingDialog');
  if (!dlg || !state.founding || dlg.open || document.getElementById('districtDialog')?.open) return;
  if (typeof setSpeed === 'function') setSpeed(0);
  const f = state.founding, id = f.id, choices = FOUNDING_CHOICES[id] || {}, hq = PROJECTS[hqType(id)];
  const gov = id === 'governor';
  let html = `<p>${gov ? 'Le chef du pays prend ses fonctions.' : id in FOUNDING.core ? 'Le ministère travaille depuis le débarquement : la cérémonie le fonde officiellement.' : 'Le ministère n’est plus un simple portefeuille : il ouvre son propre bureau, avec son budget.'} `
    + (hqBuilt(id) ? `Son bâtiment (${hq.name}) est achevé : pleine capacité.` : `Tant que son bâtiment (${hq.name}) n’est pas achevé, il travaille dans des bureaux de fortune, à ${fmt(FOUNDING.makeshift * 100)} % de sa capacité.`) + '</p>';
  html += `<h4>${gov ? 'Nommer le gouverneur' : 'Nommer le ministre'}</h4><div class="found-opts">` + f.candidates.map((L, i) => `<label class="found-opt"><input type="radio" name="fcand" value="${i}"${i === 0 ? ' checked' : ''}> <b>${esc(L.name)}</b><br><small>${esc(L.ethnicity)}, ${fmt(L.age)} ans · compétence ${fmt(L.competence)}/5 (${fmtSigned(FOUNDING.ministerEffect * (L.competence - 3) * 100)} % d’efficacité) · ${politicsText(L.politics)}</small></label>`).join('') + '</div>';
  for (const [k, c] of Object.entries(choices)) html += `<h4>${esc(c.name)}</h4>${c.intro ? `<p><small>${esc(c.intro)}</small></p>` : ''}<div class="found-opts">` + Object.entries(c.options).map(([o, x]) => `<label class="found-opt"><input type="radio" name="fc-${k}" value="${o}"${o === c.default ? ' checked' : ''}> <b>${esc(x.name)}</b>${o === c.default && !c.keepCurrentUntilChosen ? ' <small>(fonctionnement actuel)</small>' : ''}<br><small>${esc(x.text)}</small></label>`).join('') + '</div>';
  document.getElementById('foundingTitle').textContent = gov ? 'Fondation : le Gouverneur' : `Fondation du ministère : ${bureauName(id)}`;
  document.getElementById('foundingBody').innerHTML = html + `<p><small>Inscrit au Journal officiel (Gouverneur).${Object.keys(choices).length ? ' Les choix fondateurs ne se refont pas.' : ''}</small></p>`;
  dlg.showModal();
}
// ---------- Objectifs annuels : l'écran du 1er octobre, en trois pages (objectifs, marche à suivre, programme) ----------
// La partie est en pause tant que le programme n'est pas validé ; l'écran attend la fin d'une cérémonie de fondation.
const PLAN_PAGES = ['Objectifs', 'Marche à suivre', 'Programme'];
function renderPlanDialog() {
  const dlg = document.getElementById('planDialog');
  if (!dlg || !state.planning || dlg.open || state.founding || document.getElementById('foundingDialog')?.open || document.getElementById('districtDialog')?.open) return;
  if (typeof setSpeed === 'function') setSpeed(0);
  refreshPlanDialog();
  dlg.showModal();
}
function refreshPlanDialog() {
  const pl = state.planning, dlg = document.getElementById('planDialog');
  if (!pl || !dlg) return;
  document.getElementById('planTitle').textContent = `Objectifs de l’année ${pl.year}`;
  const tabs = '<p class="plan-tabs">' + PLAN_PAGES.map((t, i) => i === pl.page ? `<b>${i + 1}. ${t}</b>` : button('plan-page', `${i + 1}. ${t}`, `data-page="${i}" class="small"`)).join(' · ') + '</p>';
  const body = [planObjectivesHtml, planStepsHtml, planProgramHtml][pl.page](pl);
  const nav = `<p class="plan-nav">${pl.page > 0 ? button('plan-page', '← Précédent', `data-page="${pl.page - 1}"`) : ''} `
    + (pl.page < PLAN_PAGES.length - 1 ? button('plan-page', 'Suivant →', `data-page="${pl.page + 1}"`) : button('plan-ok', `Valider le programme ${pl.year}`)) + '</p>';
  document.getElementById('planBody').innerHTML = tabs + body + nav;
}
// La cible se règle dans l'unité de l'objectif (celle du bien pour une production)
const planUnit = o => { const u = objDef(o).unit; return u === 'good' ? `${GOODS[o.arg].unit} par mois` : u === 'money' ? 'par mois' : u; };
const planStepOf = o => objDef(o).step || Math.max(1, roundTarget((o.target || 0) / 10));
const matsText = m => Object.entries(m || {}).filter(([, q]) => q > 0).map(([g, q]) => `${qtyLabel(g, q)} ${GOODS[g].name.toLowerCase()}`).join(', ');
const deskTitle = d => d === 'commission' ? 'Échéances de la commission' : d === 'governor' ? 'Gouverneur' : bureauName(d);
function planObjectivesHtml(pl) {
  let html = `<p>Chaque ministre propose ses objectifs pour ${pl.year}, tirés de ses recommandations du moment. Gardez, retirez, changez la cible, ou ajoutez un objectif. Les échéances de la commission entrent d’office.</p>`;
  for (const d of [...new Set(pl.objectives.map(o => o.desk))]) {
    const xs = pl.objectives.filter(o => o.desk === d), L = d === 'commission' ? null : ministerOf(d);
    html += `<h4>${deskTitle(d)}${L ? ` : ${esc(L.name)} <small>(compétence ${fmt(L.competence)}/5)</small>` : ''}</h4>`;
    html += '<table class="grid plan"><tr><th>Objectif</th><th>Aujourd’hui</th><th>Cible</th><th>Pourquoi</th><th></th></tr>';
    for (const o of xs) {
      const def = objDef(o);
      const target = def.sense === 'done' ? objTargetText(o)
        : `${def.sense === 'max' ? 'au plus' : 'au moins'} <input type="number" class="small" step="${planStepOf(o)}" value="${Math.round(o.target * 100) / 100}" data-plan-target="${o.id}"${o.keep ? '' : ' disabled'}> ${planUnit(o)}`;
      const by = d !== 'commission' && deskOf(o.ministry) !== d ? `<br><small>porté par ${deskTitle(o.ministry)}</small>` : '';
      html += `<tr class="${o.keep ? '' : 'plan-off'}"><td><b>${objTitle(o)}</b>${by}</td><td>${objFmt(o, objValue(o))}</td><td>${target}</td><td><small>${esc(o.why)}</small></td>`
        + `<td>${o.mandatory ? '<small>d’office</small>' : button('plan-obj', o.keep ? 'Retirer' : 'Reprendre', `data-id="${o.id}" class="small"`)}</td></tr>`;
    }
    html += '</table>';
  }
  if (!pl.objectives.length) html += '<p>Aucune proposition : les ministres n’ont rien de mesurable à proposer cette année.</p>';
  const add = addableObjectives().filter(([k]) => !pl.objectives.some(o => o.key === k && o.keep));
  if (add.length) html += `<p>Ajouter un objectif : <select id="planAdd">${add.map(([k, l]) => `<option value="${esc(k)}">${l}</option>`).join('')}</select> ${button('plan-add', 'Ajouter', 'class="small"')}</p>`;
  return html;
}
function planStepsHtml(pl) {
  let html = '<p>Pour chaque objectif gardé, la marche à suivre que propose son ministère : les chantiers (lieu, coût, matériaux, durée) et les autres étapes. Retirez les lignes dont vous ne voulez pas. Le lieu d’un chantier se change sur sa fiche, tant qu’il n’a pas démarré.</p>';
  const kept = pl.objectives.filter(x => x.keep);
  if (!kept.length) return html + '<p>Aucun objectif gardé.</p>';
  for (const o of kept) {
    const xs = pl.steps[o.id] || [];
    html += `<h4>${objTitle(o)} : ${objTargetText(o)} <small>(aujourd’hui ${objFmt(o, objValue(o))})</small></h4>`;
    if (!xs.length) { html += '<p><small>Rien à bâtir ni à faire de plus : l’objectif dépend de la marche courante du pays.</small></p>'; continue; }
    html += '<table class="grid plan"><tr><th>Étape</th><th>Lieu</th><th>Coût</th><th>Matériaux</th><th>Durée minimale</th><th></th></tr>';
    for (const s of xs) {
      const tog = s.kind === 'existing' ? '' : button('plan-step', s.keep ? 'Retirer' : 'Reprendre', `data-id="${o.id}" data-key="${esc(s.key)}" class="small"`);
      if (s.kind === 'project') html += `<tr class="${s.keep ? '' : 'plan-off'}"><td>Chantier : <b>${s.name}</b><br><small>porteur : ${deskTitle(s.ministry)}</small></td><td>${cellName(cellAt(s.x, s.y))}</td><td>${fmt(s.cost)}</td><td><small>${matsText(s.materials)}</small></td><td>${fmt(s.minWeeks)} sem.</td><td>${tog}</td></tr>`;
      else if (s.kind === 'existing') { const p = projectById(s.projectId); html += `<tr><td colspan="5">${s.text}${p ? ` (${statusText(p)})` : ''}</td><td></td></tr>`; }
      else html += `<tr class="${s.keep ? '' : 'plan-off'}"><td colspan="4">${s.text}</td><td><small>${s.where}</small></td><td>${tog}</td></tr>`;
    }
    html += '</table>';
  }
  return html;
}
function planProgramHtml(pl) {
  const R = programRows(pl), c = worksCapCfg(), y0 = pl.year - 1;
  let html = `<p>Les chantiers de tous les ministères, dans l’ordre où ils démarreront à partir du 1er janvier ${pl.year}, selon les équipes et le plafond. En tête, ceux de ${y0} qui ne tiendront pas dans l’année : ils ont été validés d’abord. D’octobre à décembre, la ${DISTRIBUTION.name} commande les matériaux des premiers et le corps des ouvriers recrute.</p>`;
  html += kpis([[`Plafond ${pl.year} (estimé)`, `${fmt(R.cap)} <small>${WORKS_CAP_MODES[c.mode].toLowerCase()}</small>`], ['Programme', fmt(R.total), R.total > R.cap ? 'neg' : ''],
    [`Dont reports de ${y0}`, fmt(R.carry)], [`Reste du plafond ${y0}`, fmt(Math.max(0, worksCapLeft()))]]);
  if (!R.rows.length) html += '<p>Aucun chantier au programme.</p>';
  else {
    html += `<table class="grid plan"><tr><th>Rang</th><th>Chantier</th><th>Objectif</th><th>Lieu</th><th>Coût en ${pl.year}</th><th>Cumul</th><th></th></tr>`;
    let crossed = false, i = 0;
    for (const r of R.rows) {
      if (r.beyond && !crossed) { crossed = true; html += `<tr><td colspan="7"><span class="stamp">Plafond ${pl.year} : ${fmt(R.cap)}</span> au-delà, les chantiers passeront probablement à ${pl.year + 1}</td></tr>`; }
      const k = pl.order.indexOf(r.key);
      const mv = r.fixed ? '<small>en cours</small>' : `${button('plan-move', '↑', `data-key="${esc(r.key)}" data-dir="-1" class="small" ${k <= 0 ? 'disabled' : ''}`)} ${button('plan-move', '↓', `data-key="${esc(r.key)}" data-dir="1" class="small" ${k >= pl.order.length - 1 ? 'disabled' : ''}`)}`;
      html += `<tr class="${r.beyond ? 'plan-beyond' : ''}"><td>${fmt(++i)}</td><td>${r.kind === 'carry' ? `<span class="stamp amber">Report de ${y0}</span> ` : ''}<b>${r.name}</b><br><small>${deskTitle(r.ministry)}</small></td>`
        + `<td>${r.kind === 'step' ? objTitle(r.o) : '—'}</td><td>${r.where}</td><td>${fmt(r.cost)}</td><td>${fmt(r.cum)}</td><td>${mv}</td></tr>`;
    }
    html += '</table>';
  }
  // Participations publiques : le programme d'expansion des entreprises publiques, en lecture
  const ents = Object.keys(state.enterprises || {}).map(t => [t, payoutPreview(t)]).filter(([, x]) => x);
  html += '<h4>Participations publiques : programme d’expansion des entreprises publiques (estimé)</h4>';
  if (!ents.length) html += '<p><small>Aucune entreprise publique n’a encore l’historique ou l’excédent qu’il faut.</small></p>';
  else {
    html += '<table class="grid plan"><tr><th>Entreprise</th><th>Trésorerie</th><th>Seuil de sécurité</th><th>Excédent</th><th>Budget d’expansion</th><th>Chantiers</th></tr>';
    for (const [t, x] of ents) {
      const nw = x.picked.filter(p => p.kind === 'new').length, ex = x.picked.length - nw; // niveaux et extensions, sites neufs
      const what = x.toDividend ? 'part en dividende (doctrine industrielle)' : x.picked.length ? [ex ? `${fmt(ex)} agrandissement${ex > 1 ? 's' : ''}` : '', nw ? `${fmt(nw)} nouveau${nw > 1 ? 'x' : ''} site${nw > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ') + ` (${fmt(x.spent)})` : '—';
      html += `<tr><td>${ENTERPRISES[t] ? ENTERPRISES[t].name : t}</td><td>${fmt(x.cash)}</td><td>${fmt(x.threshold)}</td><td>${fmt(x.surplus)}</td><td>${fmt(x.budget)}</td><td>${what}</td></tr>`;
    }
    html += '</table>';
  }
  html += `<p><small>Fixé au 1er janvier sur la trésorerie du 31 décembre (${fmt(ANNUAL_PAYOUT.dividendShare * 100)} % de dividende, ${fmt((1 - ANNUAL_PAYOUT.dividendShare - ANNUAL_PAYOUT.expansionShare) * 100)} % de réserve, ${fmt(ANNUAL_PAYOUT.expansionShare * 100)} % d’expansion). Ces chantiers sont payés par les entreprises : ils ne comptent pas dans le plafond. Les chantiers privés restent à part.</small></p>`;
  return html;
}
// Gouverneur : les objectifs de l'année en cours (et le programme de l'année qui vient, d'octobre à décembre)
function annualPlanHtml() {
  const y = planYearNow(), P = planOf(y), N = planOf(y + 1);
  let html = '<h3>Objectifs de l’année</h3>';
  const rev = ((state.yearReports || {}).plans || []).find(x => x.year === y - 1);
  if (rev) html += `<p><b>Bilan ${rev.year}</b> : ${fmt(rev.met)} objectif${rev.met > 1 ? 's' : ''} atteint${rev.met > 1 ? 's' : ''} sur ${fmt(rev.objectives.length)}, ${fmt(rev.projects.filter(x => x.state === 'reporté').length)} chantier(s) du programme reporté(s) ; budget prévu face à l’exécuté. ${goBtn('Voir le bilan', 'governor', 'Archives : rapports annuels')}</p>`;
  if (!P && !N) {
    const next = Math.max(ANNUAL_PLAN.firstYear, (state.planDoneFor || 0) >= y + 1 || gameDate().getUTCMonth() >= ANNUAL_PLAN.month ? y + 1 : y);
    return html + `<p>Prochain écran des objectifs : le 1er octobre ${next}, pour ${next + 1}. ${next === ANNUAL_PLAN.firstYear ? 'D’ici là, les chantiers se lancent un à un, comme aujourd’hui.' : ''}</p>`;
  }
  for (const X of [P, N].filter(Boolean)) {
    const ids = X.order, ps = ids.map(projectById).filter(Boolean);
    const cnt = st => ps.filter(st).length;
    html += `<h4>Programme ${X.year}</h4><p>Arrêté le ${shortDate(X.validatedDay)} : ${fmt(X.objectives.length)} objectif${X.objectives.length > 1 ? 's' : ''}, ${fmt(ids.length)} chantier${ids.length > 1 ? 's' : ''} (${fmt(X.total)} pour un plafond estimé de ${fmt(X.cap)}). `
      + (X.launched ? `Achevés : ${fmt(cnt(p => p.status === 'done'))} · en cours : ${fmt(cnt(p => p.status === 'active'))} · en file : ${fmt(cnt(p => p.status === 'queued'))}.` : `Les chantiers entrent dans la file le 1er janvier ${X.year} ; la préparation est en cours.`) + '</p>';
    html += '<table class="grid"><tr><th>Objectif</th><th>Porté par</th><th>Cible</th><th>Aujourd’hui</th><th>Chantiers</th></tr>';
    for (const o of X.objectives) {
      const sp = o.steps.filter(s => s.projectId !== null).map(s => projectById(s.projectId)).filter(Boolean);
      const work = sp.length ? sp.map(p => `<a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a> <small>(${statusText(p)})</small>`).join('<br>') : '—';
      const met = objMet(o) ? ' <span class="stamp blue">Atteint</span>' : '';
      html += `<tr><td><b>${objTitle(o)}</b>${o.mandatory ? ' <small>(commission)</small>' : ''}</td><td>${deskTitle(o.ministry)}</td><td>${objTargetText(o)}</td><td>${objFmt(o, objValue(o))}${met}</td><td>${work}</td></tr>`;
    }
    html += '</table>';
  }
  return html;
}
// Fiche d'un chantier prévu au programme
const plannedLine = p => {
  const P = planOf(p.planYear), o = P && P.objectives.find(x => x.id === p.objectiveId);
  return `<p><span class="stamp blue">Prévu pour ${p.planYear}</span> au programme${o ? ` (objectif : ${objTitle(o).toLowerCase()})` : ''} : il entre dans la file des Travaux publics le 1er janvier ${p.planYear}. Emplacement : <b>${cellName(p)}</b> ${button('pick-site', 'Changer de lieu…', `data-id="${p.id}"`)} ${button('cancel-project', 'Retirer du programme', `data-id="${p.id}"`)}</p>`;
};
// Fiche du ministre : ses bilans annuels (objectifs atteints sur proposés), les manqués au survol
const recordLine = L => !(L.record || []).length ? '' : '<br><small>Objectifs : ' + L.record.slice(-4).map(r => `<span class="${r.missed.length ? 'kw' : ''}"${r.missed.length ? ` title="Manqués : ${esc(r.missed.join(' ; '))}"` : ''}>${r.year} : ${fmt(r.met)} sur ${fmt(r.total)}</span>`).join(' · ') + '</small>';
// Bilan d'une année du programme (1er janvier) : objectifs atteints ou manqués et pourquoi ; budget prévu en octobre face à l'exécuté
function planReviewHtml(rep) {
  let html = `<p class="dossiers-title">Objectifs de l’année ${rep.year} : ${fmt(rep.met)} atteints sur ${fmt(rep.objectives.length)}</p>`;
  html += '<table class="grid"><tr><th>Objectif</th><th>Ministre</th><th>Cible</th><th>Au 31 décembre</th><th>Résultat</th></tr>'
    + rep.objectives.map(o => `<tr><td><b>${o.title}</b>${o.mandatory ? ' <small>(commission)</small>' : ''}</td><td>${o.minister || '—'}<br><small>${bureauName(o.ministry)}</small></td><td>${o.target}</td><td>${o.value}</td>`
      + `<td>${o.met ? '<span class="stamp blue">Atteint</span>' : `<span class="stamp">Manqué</span><br><small>${esc(o.why)}</small>`}</td></tr>`).join('') + '</table>';
  const late = rep.projects.filter(x => x.state === 'reporté'), gone = rep.projects.filter(x => x.state === 'retiré');
  html += `<p>Chantiers du programme : ${fmt(rep.projects.length - late.length - gone.length)} achevés sur ${fmt(rep.projects.length)}${late.length ? ` ; reportés (en tête du programme suivant) : ${late.map(x => x.name).join(', ')}` : ''}${gone.length ? ` ; retirés : ${fmt(gone.length)}` : ''}.</p>`;
  const B = rep.budget, D = rep.done;
  if (!B) return html;
  const v = x => x === null || x === undefined ? '—' : x < -0.5 ? fmtSigned(Math.round(x)) : fmt(Math.round(x));
  // sens : +1 une recette (moins que prévu, c'est un manque), -1 une dépense (plus que prévu, c'est un dépassement), 0 neutre
  const line = (label, b, d, sense) => {
    const gap = b === null || b === undefined || d === null || d === undefined ? null : d - b, bad = gap !== null && sense * gap < -0.5;
    return `<tr><td>${label}</td><td>${v(b)}</td><td>${v(d)}</td><td class="${bad ? 'neg' : ''}">${gap === null ? '—' : fmtSigned(Math.round(gap)) + (b ? ` <small>(${fmtSigned(Math.round(gap / Math.abs(b) * 100))} %)</small>` : '')}</td></tr>`;
  };
  const cb = B.own + B.endowment - B.current, cd = D.own === null ? null : D.own + D.endowment - D.current;
  html += `<p class="dossiers-title">Budget ${rep.year} : prévu en octobre, exécuté</p>`
    + '<table class="grid"><tr><th>Poste</th><th>Prévu</th><th>Exécuté</th><th>Écart</th></tr>'
    + line('Recettes propres (impôts, douane, dividendes…)', B.own, D.own, 1) + line('Dotation de la commission', B.endowment, D.endowment, 1)
    + line('Dépenses courantes (fonctionnement, intérêts…)', B.current, D.current, -1) + line('<b>Solde courant</b>', cb, cd, 1)
    + line('Chantiers publics (programme)', B.works, D.works, -1) + line('Plafond des Travaux publics', B.cap, D.cap, 0) + '</table>';
  const ms = [...new Set([...Object.keys(B.by || {}), ...Object.keys(D.by || {})])].filter(m => BUREAUS.some(b => b.id === m));
  if (ms.length) {
    const g = (o, m, f) => Math.round(((o || {})[m] || {})[f] || 0), over = (m, f) => g(D.by, m, f) > g(B.by, m, f) * 1.05 + 1 ? 'neg' : '';
    html += '<table class="grid"><tr><th>Ministère</th><th>Fonctionnement prévu</th><th>exécuté</th><th>Chantiers prévus</th><th>exécutés</th></tr>'
      + ms.map(m => `<tr><td>${bureauName(m)}</td><td>${fmt(g(B.by, m, 'opex'))}</td><td class="${over(m, 'opex')}">${fmt(g(D.by, m, 'opex'))}</td>`
        + `<td>${fmt(g(B.by, m, 'capex'))}</td><td class="${over(m, 'capex')}">${fmt(g(D.by, m, 'capex'))}</td></tr>`).join('') + '</table>';
  }
  return html + note('Le budget prévu est figé à la validation des objectifs, le 1er octobre : recettes propres et dépenses courantes au rythme des 12 mois d’avant, dotation de l’année, chantiers du programme (reportés compris) et plafond estimé ; par ministère, son fonctionnement au rythme d’alors et ses chantiers au programme. L’exécuté vient des comptes de l’année close : rapport annuel, exercice des Travaux publics, fonctionnement consommé semaine après semaine, dépense des chantiers publics de chaque ministère porteur (programme et hors programme).');
}
// Comptes annuels des sociétés publiques (Participations publiques) : une ligne par société et par année ; un clic ouvre son
// compte de résultat de l'année et son bilan au 31 décembre
function accountsHtml() {
  const A = (state.yearReports || {}).accounts || [];
  let html = '<h3>Comptes annuels</h3>';
  if (!A.length) return html + note('Les premiers comptes sont arrêtés au 1er janvier, à la clôture de l’année : pour chaque société publique, le compte de résultat de l’année et le bilan au 31 décembre.');
  const years = A.map(a => a.year), y = years.includes(ui.accYear) ? ui.accYear : years[0], Y = A.find(a => a.year === y);
  html += `<p class="gdp-tabs">${years.map(v => `<button data-action="acc-year" data-year="${v}" class="${v === y ? 'active' : ''}">${v}</button>`).join(' ')}</p>`;
  if (Y.partial) html += note(`Comptes partiels : la partie a été chargée le ${shortDate(Y.partial)} ; cet exercice ne part que de ce jour, et les capitaux propres d’ouverture sont lus au bilan de ce jour-là.`);
  html += '<table class="grid fold"><tr><th>Société</th><th>Chiffre d’affaires</th><th>Résultat</th><th>Dividendes</th><th>Capitaux propres</th><th>Avance du Trésor</th><th>Trésorerie</th><th>Total du bilan</th></tr>';
  for (const x of Y.list) {
    const open = ui.accOpen === x.key;
    html += `<tr class="fold-head${open ? ' open' : ''}" data-action="acc-open" data-key="${x.key}" title="${open ? 'Replier' : 'Voir le compte de résultat et le bilan'}"><td><span class="fold-mark">${open ? '▾' : '▸'}</span> <b>${x.name}</b></td>`
      + `<td>${accMoney(x.lines[0][1])}</td><td class="${x.result < -0.5 ? 'neg' : ''}">${accMoney(x.result)}</td><td>${accMoney(x.dividends)}</td><td class="${x.passif.equity < -0.5 ? 'neg' : ''}">${accMoney(x.passif.equity)}</td>`
      + `<td>${accMoney(x.passif.advance)}</td><td>${accMoney(x.actif.cash)}</td><td>${accMoney(x.actif.total)}</td></tr>`;
    if (open) html += `<tr class="fold-item"><td colspan="8">${accountDetailHtml(x, y)}</td></tr>`;
  }
  html += '</table>';
  return html + note(`Comptes arrêtés au 1er janvier avec les comptes déjà tenus (ventes, charges, capital, avances, dividendes) ; rien n’est recalculé ensuite. Immobilisations : les chantiers qui ont bâti, agrandi ou étendu les sites (payés par l’État, ils sont apportés à la société : dotation en nature ; payés par elle, ils sortent de sa caisse), les charrettes de la Société de transport ; amortis en ligne droite, ${fmt(ACCOUNTING.siteLifeYears)} ans pour un site, ${fmt(ACCOUNTING.cartLifeYears)} ans pour une charrette. Stocks d’un producteur au plus bas de son coût de revient et du prix du marché ; ceux de la Société nationale à leur coût d’achat moyen. Les capitaux propres se lisent au bilan ; ce que les comptes tenus n’expliquent pas paraît en « autres produits et charges ».`);
}
const accMoney = v => { v = Math.round(v); return v < 0 ? fmtSigned(v) : fmt(v); }; // tout nombre affiché est arrondi
function accountDetailHtml(x, y) {
  const r = (label, v, b) => `<tr><td>${b ? `<b>${label}</b>` : label}</td><td>${b ? `<b>${accMoney(v)}</b>` : accMoney(v)}</td></tr>`;
  let pl = `<p class="dossiers-title">Compte de résultat ${y}</p><table>`;
  x.lines.forEach(([label, v], i) => { pl += r(label, v); if (x.sub && i === 1) pl += r(x.sub[0], x.sub[1], true); });
  pl += r('Excédent brut d’exploitation', x.ebe, true);
  if (x.kind !== 'snd') pl += r('Dotation aux amortissements', -x.amort);
  if (Math.abs(x.outs) >= 0.5) pl += r('Immobilisations sorties (site démoli, chantier abandonné)', -x.outs);
  if (Math.abs(x.other) >= 0.5) pl += r('Autres produits et charges (non ventilés)', x.other);
  pl += r('Résultat de l’exercice', x.result, true) + r('Dividendes versés au Trésor dans l’année', -x.dividends) + '</table>';
  const a = x.actif, p = x.passif;
  let bs = `<p class="dossiers-title">Bilan au 31 décembre ${y}</p><table><tr><th>Actif</th><th></th></tr>`;
  if (x.kind !== 'snd') bs += r(x.kind === 'snt' ? 'Charrettes (valeur d’achat)' : 'Sites (coût des chantiers)', a.gross) + r('Amortissements cumulés', -a.amortCum)
    + (a.wip >= 0.5 ? r('Chantiers en cours payés par la société', a.wip) : '') + r('Immobilisations nettes', a.net, true);
  bs += r(x.kind === 'snd' ? 'Marchandises en stock (coût d’achat)' : 'Stocks de produits', a.stock) + (a.enRoute >= 0.5 ? r('Marchandises en mer (déjà payées)', a.enRoute) : '')
    + r('Trésorerie', a.cash) + r('Total de l’actif', a.total, true);
  bs += '<tr><th>Passif</th><th></th></tr>' + r('Capital versé par le Trésor', p.capital) + (p.dotations >= 0.5 ? r('Dotations en nature (sites, charrettes apportés par l’État)', p.dotations) : '')
    + r('Report à nouveau (résultats passés non distribués)', p.reserves) + r('Résultat de l’exercice', p.result) + r('Dividendes versés dans l’année', -p.dividends)
    + r('Capitaux propres', p.equity, true) + r('Avance du Trésor', p.advance) + (p.overdraft >= 0.5 ? r('Découvert (avance à venir)', p.overdraft) : '') + r('Total du passif', p.total, true) + '</table>';
  const moves = [x.capitalIn >= 0.5 ? `capital reçu du Trésor ${accMoney(x.capitalIn)}` : '', x.dotIn >= 0.5 ? `apports en nature ${accMoney(x.dotIn)}` : '', x.capex >= 0.5 ? `investissements payés par la société ${accMoney(x.capex)}` : ''].filter(Boolean);
  return `<div class="cols"><div>${pl}</div><div>${bs}</div></div>` + (moves.length ? `<p><small>Dans l’année : ${moves.join(' ; ')}.</small></p>` : '');
}
// Où vivent les gens (Intérieur › Administration territoriale) : chaque case habitée, ses habitants, ceux qui devraient y
// vivre (ouvriers des sites voisins et indépendants, avec leur famille), ses places et les déménagements du mois
function residenceHtml() {
  const { target, why, hh } = residenceTargets(), M = state.movesMonth || {}, Lm = state.movesLast || {};
  const kind = c => isCapital(c) ? 'capitale' : townsAt(c).length ? townsAt(c).map(t => t.name).join(', ') : c.hamlet ? 'hameau' : canDwell(c) ? 'camp' : '—';
  const rows = state.cells.map((c, i) => ({ c, i, pop: c.pop || 0, t: target[i] || 0, w: why[i] || { sites: 0, indep: 0 } })).filter(r => r.pop >= 1 || r.t >= 1).sort((a, b) => b.pop - a.pop || b.t - a.t);
  let html = `<h3>Où vivent les gens</h3><p>${fmtP(totalPopulation())} habitants sur ${fmt(rows.filter(r => r.pop >= 1).length)} case${rows.filter(r => r.pop >= 1).length > 1 ? 's' : ''} ; ${fmt(hh)} personnes par actif.</p>`;
  html += '<table class="grid"><tr><th>Case</th><th>Lieu</th><th>Habitants</th><th>Devraient y vivre</th><th>Ouvriers des sites</th><th>Indépendants</th><th>Places</th><th>Sans place</th><th>Ce mois</th><th>Mois dernier</th></tr>'
    + rows.map(r => `<tr><td>${cellName(r.c)}</td><td>${kind(r.c)}</td><td>${fmtP(r.pop)}</td><td class="${r.t > r.pop + 0.5 ? 'kw' : ''}">${fmtP(r.t)}</td><td>${fmtP(r.w.sites)}</td><td>${fmtP(r.w.indep)}</td>`
      + `<td>${fmt(Math.floor(placesAt(r.c)))}</td><td class="${r.pop - placesAt(r.c) >= 1 ? 'neg' : ''}">${fmtP(Math.max(0, r.pop - placesAt(r.c)))}</td><td>${M[r.i] ? fmtSigned(M[r.i]) : '—'}</td><td>${Lm[r.i] ? fmtSigned(Lm[r.i]) : '—'}</td></tr>`).join('') + '</table>';
  return html + note(`Les postes se pourvoient dans tout le pays, mais chacun va vivre près de son travail : les ouvriers d’un site, avec leur famille, sur la case habitable la plus proche du site (la case même ou une des 8 voisines : capitale, bourg, hameau, camp), les indépendants sur les terres libres des cases habitées (les plus peuplées d’abord) ; les autres (administration, commerce, chantiers, chômeurs) restent où ils sont. Chaque semaine, ${fmt(RESIDENCE.moveShare * 100)} % de l’écart se comble. Là où ils arrivent, les ménages bâtissent leurs places si l’État y est présent et s’il reste des lots (un bourg en trace) ; sinon, habitat précaire.`);
}
function render() {
  renderDistrictDialog();
  renderFoundingDialog();
  renderPlanDialog();
  renderHud();
  renderMap();
  renderPanel();
  tidyPage(document.getElementById('panel'));
  renderDrawer();
  renderHoverInfo();
  renderCellView();
}

// ---------- Vue d'une case (double-clic) : tout ce qu'elle contient, en grand ----------
// Les éléments de la case, chacun avec son icône, sa couleur, une ligne d'état et l'action qui ouvre sa fiche
function cellElements(c) {
  const els = [];
  const atC = o => o.x === c.x && o.y === c.y;
  for (const P of allPorts()) {
    const d = depotById(P.depotId);
    if (atC(d)) els.push({ icon: '⚓', color: '#1E2430', name: P === state.port ? (P.built ? 'Port' : 'Débarquement (plage)') : d.name,
      info: `quai ${fmt(P.unloadTPerWeek)} t / sem. · ${fmt(state.ships.filter(sh => sh.status === 'anchor' && (sh.portId || state.port.depotId) === P.depotId).length)} navire(s) au mouillage`, action: 'open-bureau', attrs: 'data-id="commerce"' });
  }
  const d = depotAt(c), whs = state.depots.filter(x => atC(x) && x.warehouse);
  for (const w of whs) els.push({ icon: '▣', color: '#6b5a3a', name: isPortDepot(w) ? 'Entrepôt du port' : w.name,
    info: `${fmt(stockTons(w))} / ${fmt(capacityOf(w))} t · ${fmt(w.carts || 0)} charrettes`, fill: stockTons(w) / capacityOf(w), action: 'open-bureau', attrs: 'data-id="transport"' });
  if (!whs.length && d && Object.values(d.stock).some(q => q >= 0.5)) els.push({ icon: '▤', color: '#8a7a5a', name: d.name, info: Object.entries(d.stock).filter(([g, q]) => q >= 0.5 && !GOODS[g].well).map(([g, q]) => cargo(g, q)).slice(0, 3).join(', ') });
  for (const o of state.offices.filter(atC)) {
    const t = OFFICE_TYPES[o.type];
    els.push({ icon: t.short, color: '#3b4a6b', name: t.name, info: `${bureauName(t.ministry)} · ${fmt(t.opexMonth)} par mois`, action: 'open-bureau', attrs: `data-id="${t.ministry}"` });
  }
  for (const f of facilitiesAt(c)) {
    const def = FACILITIES[f.type];
    if (f.ruin) {
      els.push({ icon: '×', color: '#7a7a7a', name: `Friche (${def.name.toLowerCase()})`, info: `${f.ruin.firmName}, en faillite depuis le ${shortDate(f.ruin.since)} · reprise ${fmt(takeoverPrice(f))} ou démolition (Économie)`, warn: true,
        action: 'open-bureau', attrs: 'data-id="economy"' });
      continue;
    }
    const owner = f.firm ? (firmById(f.firm) || {}).name : ENTERPRISES[f.type].name;
    els.push({ icon: def.short, color: def.color, name: `${def.name}${(f.level || 1) > 1 ? ` (niveau ${fmt(f.level)})` : ''}`,
      info: `${owner} · ${cargo(def.output, f.lastOutput * WEEKS_PER_MONTH)} / mois · ${salesBrief(def.output)}${f.blockers.length ? ' · ' + f.blockers[0] : ''}`, warn: f.blockers.length > 0,
      action: f.firm ? 'open-bureau' : 'open-enterprise', attrs: f.firm ? 'data-id="economy"' : `data-type="${f.type}"` });
  }
  for (const p of state.projects.filter(p => atC(p) && p.status === 'active' && p.type !== 'road')) {
    els.push({ icon: '⚒', color: '#b07a1a', name: p.name, info: `${fmt(p.progress * 100)} % · ${p.working ? 'en cours' : 'arrêté' + (p.blockers[0] ? ' : ' + p.blockers[0] : '')}`, fill: p.progress, warn: !p.working, action: 'open-project', attrs: `data-id="${p.type === 'segment' ? p.parent : p.id}"` });
  }
  for (const p of state.projects.filter(p => atC(p) && p.camp && p.camp.status !== 'dismantled')) {
    els.push({ icon: '⛺', color: '#7a5a3a', name: p.camp.status === 'hamlet' ? 'Camp laissé (hameau)' : 'Camp d’ouvriers', info: p.camp.status === 'active' ? `${fmtP(p.camp.occupants)} occupants` : p.camp.status === 'pending' ? 'sort à décider' : `${fmtP(maxWorkers(p))} places` });
  }
  const town = townAt(c);
  if (town) els.push({ icon: '⌗', color: '#5a4a3a', name: town.name, info: `${fmt(placesAt(c))} places bâties sur ${fmt(town.housing)} lots · ${fmtP(c.pop)} habitants` });
  else if (c.pop > 0) els.push({ icon: '⌂', color: '#5a4a3a', name: c.hamlet ? 'Hameau non officiel' : 'Habitations', info: `${fmtP(c.pop)} habitants` });
  const stage = state.stages.find(atC);
  if (stage) els.push({ icon: '◈', color: '#6b5a3a', name: `Étape n° ${fmt(stage.n)} de la piste`, info: 'site possible d’un futur bourg' });
  if (c.found) els.push({ icon: '◆', color: '#4a4a4a', name: `Gisement de ${DEPOSITS[c.found].toLowerCase()}`, info: `${DEPOSIT_SIZES[c.foundSize || 'medium'].name}, confirmé par étude détaillée` });
  else if (c.hints && Object.keys(c.hints).length) els.push({ icon: '?', color: '#6a6a6a', name: 'Indices de gisement', info: hintsText(c) });
  return els;
}

function renderCellView() {
  const el = document.getElementById('cellview');
  if (!el) return;
  if (!ui.cellView) { el.hidden = true; return; }
  const fo = document.activeElement; // ne pas reconstruire la fiche pendant une saisie
  if (!el.hidden && fo && el.contains(fo) && (fo.tagName === 'INPUT' || fo.tagName === 'SELECT')) return;
  const c = cellAt(ui.cellView.x, ui.cellView.y);
  const els = cellElements(c);
  const W = 360;
  const base = rgb(TERRAINS[c.bank].color, 1.08);
  let svg = `<svg viewBox="0 0 ${W} ${W}" role="img" aria-label="Vue de la case ${cellName(c)}"><rect width="${W}" height="${W}" fill="${base}"/>`;
  // Décor : forêt, palmiers, fleuve, piste, rues du bourg
  const r = makeRng(c.x * 977 + c.y * 131 + 7);
  if (c.forest) for (let i = 0; i < 26; i++) svg += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * W).toFixed(0)}" r="${(8 + r() * 8).toFixed(0)}" fill="rgba(52,86,44,0.55)"/>`;
  if (c.palm) for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * W; svg += `<path d="M${x} ${y} l-10 -6 M${x} ${y} l10 -6 M${x} ${y} l-6 -11 M${x} ${y} l6 -11 M${x} ${y} l0 12" stroke="rgba(70,110,40,0.8)" stroke-width="2" fill="none"/>`; }
  if (c.terrain === 'river') svg += `<path d="M0 ${W * 0.45} C ${W * 0.3} ${W * 0.3}, ${W * 0.6} ${W * 0.7}, ${W} ${W * 0.55}" stroke="#2F5A7A" stroke-width="34" fill="none" opacity="0.85"/>`;
  if (c.road) svg += `<path d="M${W * 0.5} 0 L${W * 0.5} ${W}" stroke="#a08458" stroke-width="10" stroke-dasharray="2 0" opacity="0.9"/>`;
  if (townAt(c)) for (const f of [0.33, 0.66]) svg += `<path d="M${W * f} 8 V${W - 8} M8 ${W * f} H${W - 8}" stroke="#5a4a3a" stroke-width="3" opacity="0.6"/>`;
  // Les éléments, posés sur une grille
  const n = els.length, cols = n <= 4 ? 2 : 3, cell = W / cols;
  els.forEach((e, i) => {
    const cx = (i % cols + 0.5) * cell, cy = (Math.floor(i / cols) + 0.5) * (W / Math.max(cols, Math.ceil(n / cols)));
    svg += `<g ${e.action ? `data-action="${e.action}" ${e.attrs} style="cursor:pointer"` : ''}><circle cx="${cx}" cy="${cy - 8}" r="24" fill="${e.color}" stroke="${e.warn ? '#B23A2E' : '#F1ECDF'}" stroke-width="3"/>`
      + `<text x="${cx}" y="${cy - 1}" text-anchor="middle" font-size="22" fill="#F1ECDF">${e.icon}</text>`
      + (e.fill !== undefined ? `<rect x="${cx - 26}" y="${cy + 20}" width="52" height="5" fill="rgba(0,0,0,0.35)"/><rect x="${cx - 26}" y="${cy + 20}" width="${(52 * clamp(e.fill, 0, 1)).toFixed(0)}" height="5" fill="#ffb000"/>` : '')
      + `<text x="${cx}" y="${cy + 38}" text-anchor="middle" font-size="12" fill="#1E2430" font-weight="600" font-family="Archivo Narrow, Arial Narrow, sans-serif">${e.name.length > (cols === 2 ? 26 : 17) ? e.name.slice(0, cols === 2 ? 25 : 16) + '…' : e.name}</text></g>`;
  });
  if (!n) svg += `<text x="${W / 2}" y="${W / 2}" text-anchor="middle" font-size="14" fill="#1E2430">Rien de bâti sur cette case</text>`;
  svg += '</svg>';
  const list = els.map(e => `<li>${e.action ? `<a href="#" data-action="${e.action}" ${e.attrs}><b>${e.name}</b></a>` : `<b>${e.name}</b>`}<br><small class="${e.warn ? 'warn' : ''}">${e.info || ''}</small></li>`).join('');
  const log = cellJournal(c);
  const sec = (title, body) => `<section><h3>${title}</h3>${body}</section>`;
  const land = isLandCell(c);
  el.innerHTML = `<div class="cv-card"><div class="cv-head"><b>Case ${cellName(c)}</b> <small>${TERRAINS[c.terrain].name}${c.forest ? ', boisée' : ''}${c.palm ? ', palmiers' : ''} · ${fmt(c.alt)} m · ${fmtP(c.pop)} habitants · couverture ${fmt(c.coverage * 100)} %</small>${button('close-cell', '✕', 'class="close" title="Fermer (Échap)"')}</div>`
    + `<div class="cv-body">${svg}<ul class="list">${list || '<li><small>Aucun élément.</small></li>'}</ul></div>`
    + `<div class="cv-sections">${sec('Production', cellProductionHtml(c))}${land ? sec('Gisements et prospection', cellDepositHtml(c)) : ''}`
    + `${land ? sec('Surface, forêt et côte', spaceHtml(c).replace('<h3>Espace</h3>', '')) : ''}${sec('Informations', cellHtml(c))}`
    + `${sec('Historique', log.length ? '<ul class="journal">' + log.map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul>' : note('Rien ne s’est encore passé sur cette case.'))}</div></div>`;
  el.hidden = false;
}

// Fond de carte : il ne change qu'avec le relief affiché, les forêts, la taille et le zoom.
// Au-delà de 4 096 pixels de côté, on le dessine directement (trop gros pour un cache).
let baseCache = null;
function mapBase(k, z, dpr) {
  const px = Math.round(k * S * dpr * z);
  if (px > 4096) return null;
  let sig = `${k}|${z}|${dpr}|${layersOn.relief}|`;
  for (const c of state.cells) sig += (c.forest ? 1 : 0) + (c.palm ? 2 : 0);
  if (baseCache && baseCache.sig === sig) return baseCache.canvas;
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const g = cv.getContext('2d');
  g.setTransform(px / (k * S), 0, 0, px / (k * S), 0, 0);
  drawBase(g, k);
  baseCache = { sig, canvas: cv };
  return cv;
}
function drawBase(ctx, k) {
  // Terrain
  // Teintes de la charte : haute mer rayée, eaux côtières claires, plaine humide au bord du fleuve ;
  // sans le relief, les terres passent en papier uni et l'eau reste teintée
  const nearRiver = c => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = cellAt(c.x + dx, c.y + dy); return n && n.terrain === 'river'; });
  const stripe = Math.max(1, k / 10.5);
  for (const c of state.cells) {
    if (c.terrain === 'sea') {
      const shallow = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isLandCell(cellAt(c.x + dx, c.y + dy)));
      ctx.fillStyle = shallow ? '#93B3C6' : '#6B92AD';
      ctx.fillRect(c.x * k, c.y * k, k, k);
      if (!shallow) {
        ctx.fillStyle = '#5F88A4';
        for (let x = 0; x < k; x += stripe) ctx.fillRect(c.x * k + x, c.y * k, Math.max(0.6, stripe / 4), k);
      }
      continue;
    }
    if (c.bank === 'lagoon') ctx.fillStyle = rgb(TERRAINS.lagoon.color);
    else if (!layersOn.relief) ctx.fillStyle = '#F1ECDF';
    else ctx.fillStyle = rgb(c.bank === 'plain' && nearRiver(c) ? [158, 174, 112] : TERRAINS[c.bank].color, hillshade(c));
    ctx.fillRect(c.x * k, c.y * k, k, k);
  }

  // Forêts : trois points, celui du milieu remonté
  ctx.fillStyle = '#3E5A34';
  for (const c of state.cells) {
    if (!c.forest) continue;
    for (const [fx, fy] of [[0.24, 0.57], [0.5, 0.43], [0.76, 0.57]]) {
      ctx.beginPath();
      ctx.arc((c.x + fx) * k, (c.y + fy) * k, k * 0.095, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Palmeraies naturelles : petites palmes
  ctx.strokeStyle = '#56703F';
  ctx.lineWidth = Math.max(1, k * 0.05);
  for (const c of state.cells) {
    if (!c.palm) continue;
    for (const [fx, fy] of [[0.3, 0.4], [0.7, 0.35], [0.5, 0.75]]) {
      const px = (c.x + fx) * k, py = (c.y + fy) * k, r = k * 0.12;
      ctx.beginPath();
      for (const a of [-2.4, -1.6, -0.8, 0]) { ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.7); }
      ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(-0.8) * r, py + Math.sin(-0.8) * r * 0.7);
      ctx.stroke();
    }
  }

  // Fleuve
  const path = state.riverPath;
  ctx.strokeStyle = '#2F5A7A';
  ctx.lineWidth = Math.max(2.5, k * 0.12);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo((path[0][0] + 0.5) * k, 0);
  for (const [x, y] of path) ctx.lineTo((x + 0.5) * k, (y + 0.5) * k);
  const [mx, my] = path[path.length - 1];
  ctx.lineTo((mx + 0.5) * k, (my + 1) * k);
  ctx.stroke();
}

function renderMap() {
  if (!state) return;
  const k = view.cell, W = k * S, z = view.zoom, dpr = view.dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, W);
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * view.ox, dpr * view.oy);

  // Fond de carte (terrain, forêts, palmeraies, fleuve) : dessiné une fois, recopié ensuite
  const base = mapBase(k, z, dpr);
  if (base) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, dpr * view.ox, dpr * view.oy, W * dpr * z, W * dpr * z);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * view.ox, dpr * view.oy);
  } else drawBase(ctx, k);
  ctx.lineJoin = ctx.lineCap = 'round';

  // Pistes : faites (trait plein), en travaux jusqu'au front, prévues (tirets)
  const line = (path, from, to, color, dash) => {
    if (to - from < 1) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, k * 0.16);
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = from; i <= to; i++) ctx[i === from ? 'moveTo' : 'lineTo']((path[i][0] + 0.5) * k, (path[i][1] + 0.5) * k);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  for (const p of state.projects) {
    if (p.type === 'segment') {
      const last = p.path.length - 1;
      const front = p.status === 'done' ? last : p.status === 'active' ? Math.floor(p.progress * last + 1e-9) : 0;
      line(p.path, 0, front, '#6b4423', []);
      line(p.path, front, last, 'rgba(107, 68, 35, 0.7)', [k * 0.2, k * 0.15]);
    } else if (p.type === 'road' && p.status === 'draft' && (ui.project === p.id || (pick && pick.projectId === p.id))) {
      line(p.route, 0, p.route.length - 1, '#d9a400', [k * 0.25, k * 0.15]);
    }
  }
  // Étapes : sites possibles de futurs bourgs
  for (const s of state.stages) {
    ctx.fillStyle = '#F1ECDF';
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc((s.x + 0.5) * k, (s.y + 0.5) * k, k * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b4423';
    ctx.font = `bold ${Math.max(8, k * 0.24) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.n, (s.x + 0.5) * k, (s.y + 0.52) * k);
  }

  // Quadrillage
  ctx.strokeStyle = 'rgba(30, 36, 48, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < S; i++) {
    ctx.moveTo(i * k + 0.5, 0); ctx.lineTo(i * k + 0.5, W);
    ctx.moveTo(0, i * k + 0.5); ctx.lineTo(W, i * k + 0.5);
  }
  ctx.stroke();

  // Frontière nord
  const north = state.cells.filter(c => c.y === 0 && isLandCell(c));
  if (north.length) {
    ctx.strokeStyle = '#B23A2E';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(north[0].x * k, 2);
    ctx.lineTo((north[north.length - 1].x + 1) * k, 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Districts : leur carré de 10 km, en tireté d'encre, et leur nom en haut à gauche
  for (const d of state.districts || []) {
    const R = DISTRICT.radius;
    const x0 = Math.max(0, d.x - R), y0 = Math.max(0, d.y - R), x1 = Math.min(S, d.x + R + 1), y1 = Math.min(S, d.y + R + 1);
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3, 1, 3]);
    ctx.strokeRect(x0 * k + 1, y0 * k + 1, (x1 - x0) * k - 2, (y1 - y0) * k - 2);
    ctx.setLineDash([]);
    ctx.font = `600 ${Math.max(9, k * 0.28) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#1E2430';
    ctx.fillText(d.name.toUpperCase(), x0 * k + 4, y0 * k + 4);
  }

  // Calque couverture
  if (layersOn.coverage) {
    for (const c of state.cells) {
      if (c.coverage <= 0) continue;
      ctx.fillStyle = `rgba(47, 90, 122, ${0.12 + 0.4 * c.coverage})`;
      ctx.fillRect(c.x * k, c.y * k, k, k);
    }
    ctx.strokeStyle = '#2F5A7A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const admin = c => c && c.coverage > 0.5;
    for (const c of state.cells) {
      if (!admin(c)) continue;
      const x0 = c.x * k, y0 = c.y * k;
      if (!admin(cellAt(c.x, c.y - 1))) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + k, y0); }
      if (!admin(cellAt(c.x, c.y + 1))) { ctx.moveTo(x0, y0 + k); ctx.lineTo(x0 + k, y0 + k); }
      if (!admin(cellAt(c.x - 1, c.y))) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + k); }
      if (!admin(cellAt(c.x + 1, c.y))) { ctx.moveTo(x0 + k, y0); ctx.lineTo(x0 + k, y0 + k); }
    }
    ctx.stroke();
  }

  // Calque population
  if (layersOn.population) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of state.cells) {
      if (c.pop <= 0) continue;
      // Carré carmin, halo crème et filet d'encre
      const r = Math.min(k * 0.42, k * (0.15 + Math.sqrt(c.pop) * 0.018));
      const cx = (c.x + 0.5) * k, cy = (c.y + 0.5) * k;
      ctx.fillStyle = '#1E2430';
      ctx.fillRect(cx - r - 3, cy - r - 3, 2 * r + 6, 2 * r + 6);
      ctx.fillStyle = '#F1ECDF';
      ctx.fillRect(cx - r - 2, cy - r - 2, 2 * r + 4, 2 * r + 4);
      ctx.fillStyle = '#B23A2E';
      ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      ctx.fillStyle = '#F1ECDF';
      ctx.font = `bold ${Math.max(9, k * 0.3) | 0}px ${MAP_FONT}`;
      ctx.fillText(fmtP(c.pop), (c.x + 0.5) * k, (c.y + 0.5) * k);
    }
  }

  // Dépôts hors du port : une caisse
  for (const d of state.depots) {
    if (d.id === state.port.depotId || state.facilities.some(f => f.depotId === d.id)) continue;
    const x = d.x * k + k * 0.2, y = d.y * k + k * 0.45;
    ctx.fillStyle = '#9a6a35';
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, k * 0.6, k * 0.4);
    ctx.strokeRect(x, y, k * 0.6, k * 0.4);
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + k * 0.6, y + k * 0.4);
    ctx.moveTo(x + k * 0.6, y); ctx.lineTo(x, y + k * 0.4);
    ctx.stroke();
  }

  // Calque flux : ordres de transport en cours, chargements sur la route, navires
  if (layersOn.flows) {
    const active = new Map();
    for (const o of state.transports) active.set(o.from + '>' + o.to, [o.from, o.to]);
    for (const t of state.inTransit) active.set(state.port.depotId + '>' + t.to, [state.port.depotId, t.to]);
    ctx.lineWidth = Math.max(2, k * 0.1);
    ctx.setLineDash([k * 0.25, k * 0.15]);
    for (const [a, b] of active.values()) {
      const A = depotById(a), B = depotById(b);
      ctx.strokeStyle = (A.blockedWeeks || B.blockedWeeks) ? '#b02a1a' : '#7a3e12'; // saturé : rouge
      ctx.beginPath();
      ctx.moveTo((A.x + 0.5) * k, (A.y + 0.5) * k);
      ctx.lineTo((B.x + 0.5) * k, (B.y + 0.5) * k);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Chargements sur la route : un point qui avance du départ vers l'arrivée
    ctx.fillStyle = '#7a3e12';
    for (const t of state.inTransit) {
      const A = portDepot(), B = depotById(t.to);
      const days = Math.max(1, travelDays(cellOf(A), cellOf(B)));
      const p = clamp(1 - (t.arriveDay - state.day) / Math.ceil(days), 0, 1);
      ctx.beginPath();
      ctx.arc((A.x + 0.5 + (B.x - A.x) * p) * k, (A.y + 0.5 + (B.y - A.y) * p) * k, k * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Navires : visibles en approche (4 derniers jours) puis au mouillage
    const count = {};
    for (const s of state.ships) {
      const left = s.arriveDay - state.day;
      if (s.land || (s.status === 'sea' && left > 4)) continue;
      const P = portOf(s.portId || state.port.depotId);
      const anc = P.anchorage;
      const n = count[P.depotId] = (count[P.depotId] || 0) + 1;
      const p = s.status === 'anchor' ? 1 : clamp(1 - left / 4, 0, 1);
      const off = ((n - 1) % 3 - 1) * 0.3;
      drawShip((anc.x + 0.5 + off) * k, (anc.y + 0.5 + (S + 1 - anc.y) * (1 - p)) * k, k);
    }
  }

  // Calque chantiers : cadre, barre d'avancement, camp ou hameau
  if (layersOn.sites) {
    for (const p of state.projects) {
      if (p.type === 'road' || p.status === 'queued' || p.status === 'planned') continue;
      if (p.status === 'draft' && !(pick && pick.projectId === p.id) && ui.project !== p.id) continue;
      const x = p.x * k, y = p.y * k;
      if (p.status !== 'done') {
        ctx.strokeStyle = p.status === 'draft' ? '#C9A25A' : p.working ? '#9A6A45' : '#B23A2E';
        ctx.lineWidth = 2.5;
        ctx.setLineDash(p.status === 'draft' ? [4, 3] : []);
        ctx.strokeRect(x + 3, y + 3, k - 6, k - 6);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(x + 3, y + k - 8, k - 6, 5);
        ctx.fillStyle = '#C9A25A';
        ctx.fillRect(x + 3, y + k - 8, (k - 6) * p.progress, 5);
      }
      if (p.camp && p.camp.status !== 'dismantled') drawCamp(x, y, k, p.camp.status === 'hamlet');
    }
  }
  for (const PP of allPorts().filter(x => x.built)) {
    const P = depotById(PP.depotId);
    ctx.fillStyle = '#1E2430';
    ctx.beginPath();
    ctx.arc((P.x + 0.22) * k, (P.y + 0.22) * k, k * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F1ECDF';
    ctx.font = `${Math.max(9, k * 0.26) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚓', (P.x + 0.22) * k, (P.y + 0.24) * k);
  }


  // Bourgs officiels : un plan de rues dans la case, et leur nom
  for (const t of state.towns) {
    const x = t.x * k, y = t.y * k;
    ctx.fillStyle = 'rgba(243, 237, 224, 0.55)';
    ctx.fillRect(x + 2, y + 2, k - 4, k - 4);
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const f of [0.33, 0.66]) {
      ctx.moveTo(x + k * f, y + 3); ctx.lineTo(x + k * f, y + k - 3);
      ctx.moveTo(x + 3, y + k * f); ctx.lineTo(x + k - 3, y + k * f);
    }
    ctx.stroke();
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 2, y + 2, k - 4, k - 4);
  }

  // Gisements confirmés : petit losange dans le coin bas gauche ; indices moyens ou forts : un point pâle
  for (const c of state.cells) {
    const hint = !c.found && c.hints && Object.entries(c.hints).filter(([, l]) => l !== 'weak').sort((a, b) => hintRank[b[1]] - hintRank[a[1]])[0];
    if (hint) {
      ctx.fillStyle = { limestone: '#e8e4d8', clay: '#b5651d', iron: '#7a2e1f', coal: '#222', sulfur: '#d8c21a' }[hint[0]];
      ctx.globalAlpha = hint[1] === 'strong' ? 0.9 : 0.5;
      ctx.beginPath(); ctx.arc((c.x + 0.2) * k, (c.y + 0.8) * k, k * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (!c.found) continue;
    const x = (c.x + 0.2) * k, y = (c.y + 0.8) * k, s = k * 0.12;
    ctx.fillStyle = { limestone: '#e8e4d8', clay: '#b5651d', iron: '#7a2e1f', coal: '#222', sulfur: '#d8c21a' }[c.found];
    ctx.strokeStyle = '#1E2430';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Prospections en cours : un point d'interrogation
  ctx.font = `bold ${Math.max(9, k * 0.3) | 0}px ${MAP_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const surveyed = [...prospectState().studies.map(s => [s.x, s.y]), ...liveCampaigns().filter(c => c.done < c.cells.length).map(c => { const z = state.cells[c.cells[c.done]]; return [z.x, z.y]; })];
  for (const [sx, sy] of surveyed) {
    ctx.fillStyle = '#F1ECDF';
    ctx.fillText('?', (sx + 0.25) * k, (sy + 0.75) * k);
  }
  // Exploitations : rond de couleur avec leur initiale
  const facilitySpot = { logging: [0.32, 0.5], quarry: [0.68, 0.5], sawpit: [0.5, 0.36], farm: [0.5, 0.66], toolworks: [0.74, 0.74], palm: [0.26, 0.74], fishery: [0.74, 0.26],
    charcoal: [0.26, 0.26], ironMine: [0.5, 0.5], soapworks: [0.14, 0.5], bloomery: [0.32, 0.86], clayPit: [0.68, 0.14], brickworks: [0.86, 0.5] }; // plusieurs sur une case
  for (const f of state.facilities) {
    const def = FACILITIES[f.type];
    const [ox, oy] = facilitySpot[f.type] || [0.5, 0.5];
    const x = (f.x + ox) * k, y = (f.y + oy) * k;
    ctx.fillStyle = def.color;
    ctx.strokeStyle = '#F1ECDF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, k * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F1ECDF';
    ctx.font = `bold ${Math.max(9, k * 0.3) | 0}px ${MAP_FONT}`;
    ctx.fillText(def.short, x, y + 1);
  }

  // Entrepôts construits (hors port) : un carré « E »
  for (const w of warehouses()) {
    if (w.id === state.port.depotId) continue;
    const x = (w.x + 0.06) * k, y = (w.y + 0.06) * k, s = k * 0.3;
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = '#F1ECDF';
    ctx.font = `bold ${Math.max(8, k * 0.22) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', x + s / 2, y + s / 2 + 1);
  }

  // Bureaux
  for (const o of state.offices) {
    const x = (o.x + 1) * k - k * 0.36, y = o.y * k + 2;
    ctx.fillStyle = '#1E2430';
    ctx.fillRect(x, y, k * 0.34, k * 0.34);
    ctx.fillStyle = '#F1ECDF';
    ctx.font = `bold ${Math.max(8, k * 0.24) | 0}px ${MAP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(OFFICE_TYPES[o.type].short, x + k * 0.17, y + k * 0.18);
  }

  // Débarquement
  const L = state.landing;
  ctx.strokeStyle = '#1E2430';
  ctx.lineWidth = 2;
  ctx.strokeRect(L.x * k + 2, L.y * k + 2, k - 4, k - 4);

  // Survol et sélection
  if (selected) {
    ctx.strokeStyle = '#1E2430'; ctx.lineWidth = 3; ctx.strokeRect(selected.x * k + 1.5, selected.y * k + 1.5, k - 3, k - 3);
    ctx.strokeStyle = '#F1ECDF'; ctx.lineWidth = 2; ctx.strokeRect(selected.x * k + 4, selected.y * k + 4, k - 8, k - 8);
  }
  if (hover) { ctx.strokeStyle = '#F1ECDF'; ctx.lineWidth = 2; ctx.strokeRect(hover.x * k + 1, hover.y * k + 1, k - 2, k - 2); }

  // Échelle et nord, fixes à l'écran ; la barre d'échelle suit le zoom
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const km = z >= 3 ? 2 : z >= 1.5 ? 5 : 10;
  const len = km / MAP.cellKm * k * z;
  ctx.fillStyle = ctx.strokeStyle = '#F1ECDF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(k * 0.5, W - k * 0.5); ctx.lineTo(k * 0.5 + len, W - k * 0.5);
  ctx.moveTo(k * 0.5, W - k * 0.65); ctx.lineTo(k * 0.5, W - k * 0.35);
  ctx.moveTo(k * 0.5 + len, W - k * 0.65); ctx.lineTo(k * 0.5 + len, W - k * 0.35);
  ctx.stroke();
  ctx.font = `600 ${Math.max(9, k * 0.34) | 0}px ${MAP_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`${km} KM`, k * 0.5 + len / 2, W - k * 0.6);
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(10, k * 0.45) | 0}px ${MAP_FONT}`;
  ctx.fillText('N ↑', W - k * 0.8, W - k * 0.5);
  updateMapRefs();
}

// Les polices de la charte arrivent après le premier dessin : on redessine la carte une fois chargées
if (document.fonts) document.fonts.ready.then(() => { if (typeof state !== 'undefined' && state) renderMap(); });

// Repères de la feuille : colonnes A–T au-dessus, lignes 1–20 à gauche ; ils suivent le zoom et le déplacement
let mapRefsSig = '';
function updateMapRefs() {
  const k = view.cell, z = view.zoom, W = k * S;
  const sig = `${k}|${z}|${view.ox}|${view.oy}`;
  if (sig === mapRefsSig) return;
  mapRefsSig = sig;
  const cols = document.getElementById('mapcols'), rows = document.getElementById('maprows');
  if (!cols || !rows) return;
  if (!cols.children.length) {
    for (let i = 0; i < S; i++) {
      cols.insertAdjacentHTML('beforeend', `<span class="map-ref">${'ABCDEFGHIJKLMNOPQRST'[i]}</span>`);
      rows.insertAdjacentHTML('beforeend', `<span class="map-ref">${i + 1}</span>`);
    }
  }
  const step = k * z < 18 ? 2 : 1; // carte petite : un repère sur deux, pour qu'ils ne se chevauchent pas
  for (let i = 0; i < S; i++) {
    const x = view.ox + (i + 0.5) * k * z, y = view.oy + (i + 0.5) * k * z;
    const cx = cols.children[i], ry = rows.children[i];
    cx.style.left = x + 'px'; cx.hidden = x < 0 || x > W || i % step;
    ry.style.top = y + 'px'; ry.hidden = y < 0 || y > W || i % step;
  }
}

// Tente (camp) ou maison (hameau) dans le coin de la case
function drawCamp(x, y, k, hamlet) {
  const cx = x + k * 0.78, cy = y + k * 0.3, s = k * 0.18;
  ctx.fillStyle = hamlet ? '#7a4b2a' : '#e8dcc0';
  ctx.strokeStyle = '#1E2430';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (hamlet) {
    ctx.moveTo(cx - s, cy + s); ctx.lineTo(cx - s, cy); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s, cy); ctx.lineTo(cx + s, cy + s);
  } else {
    ctx.moveTo(cx - s, cy + s); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s, cy + s);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawShip(x, y, k) {
  ctx.fillStyle = '#3b2a1a';
  ctx.beginPath();
  ctx.moveTo(x - k * 0.32, y);
  ctx.lineTo(x + k * 0.32, y);
  ctx.lineTo(x + k * 0.2, y + k * 0.14);
  ctx.lineTo(x - k * 0.2, y + k * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F1ECDF';
  ctx.beginPath();
  ctx.moveTo(x - k * 0.02, y - k * 0.04);
  ctx.lineTo(x - k * 0.02, y - k * 0.42);
  ctx.lineTo(x - k * 0.26, y - k * 0.04);
  ctx.closePath();
  ctx.moveTo(x + k * 0.04, y - k * 0.04);
  ctx.lineTo(x + k * 0.04, y - k * 0.36);
  ctx.lineTo(x + k * 0.22, y - k * 0.04);
  ctx.closePath();
  ctx.fill();
}

// Barre du haut : on ne touche au DOM que si la valeur change (évite de relancer la mise en page chaque jour)
const hudEls = {};
const hudEl = id => hudEls[id] || (hudEls[id] = document.getElementById(id));
function setHud(id, text, cls) {
  const el = hudEl(id);
  if (!el) return null;
  if (el.textContent !== text) el.textContent = text;
  if (cls !== undefined && el.className !== cls) el.className = cls;
  return el;
}
function renderHud() {
  setHud('date', DATE_LONG.format(gameDate()));
  setHud('mandate', `État sous tutelle · an ${fmt(gameDate().getUTCFullYear() - 1859)}`);
  setHud('week', 'semaine ' + fmt(state.week));
  // Signaux équilibrés : population, vivres, chômage, couverture administrative, et un seul indicateur financier
  setHud('population', fmtP(totalPopulation()));
  const food = state.hh ? state.hh.coverage : 1;
  setHud('food', fmt(food * 100) + ' %', food < HEALTH.famineBelow ? 'neg' : food < 1 ? '' : 'pos');
  const u = unemploymentRate();
  setHud('unemp', fmt(u * 100) + ' %', u > 0.1 ? 'neg' : u > 0.05 ? '' : 'pos');
  setHud('coverage', fmt(coverageShare() * 100) + ' %');
  const m = autonomyMonths();
  setHud('autonomy', autonomyText(m), m < 6 ? 'neg' : m < 12 ? '' : 'pos');
  const n = visibleDossiers().length;
  const btn = setHud('dossiersBtn', `${fmt(n)} dossier${n > 1 ? 's' : ''} en attente`);
  if (btn.hidden !== !n) btn.hidden = !n;
}

function formatTravel(days) {
  if (!isFinite(days)) return 'inaccessible à pied';
  if (days < 1) { const h = Math.round(days * 24); return h ? h + ' h' : 'sur place'; }
  return fmt(days) + ' j';
}

function row(label, value) { return `<tr><th>${label}</th><td>${value}</td></tr>`; }

// Ligne d'information sur la case survolée, au-dessus de la carte
function renderHoverInfo() {
  const el = document.getElementById('hoverinfo');
  if (pick) {
    const c = hover && isLandCell(hover) ? hover : null;
    if (pick.kind === 'roadEnd' || pick.kind === 'roadStart') {
      const info = c ? ` · ${cellName(c)} : ${formatTravel(travelDays(cellOf(portDepot()), c))} de marche depuis le port${c.y === 0 ? ' (frontière nord)' : ''}` : '';
      el.innerHTML = `<b>${pick.kind === 'roadEnd' ? 'Arrivée' : 'Départ'} de la route</b> : cliquez n’importe quelle case à terre · Échap pour annuler${info}`;
    } else {
      const p = projectById(pick.projectId);
      const err = hover ? siteError(PROJECTS[p.type], hover) : null;
      const info = hover ? ` · ${cellName(hover)} : ${err || 'possible, ' + formatTravel(homeDays(hover)) + ' des logements' + (homeDays(hover) > CAMP.commuteMaxDays ? ', camp nécessaire' : '')}` : '';
      el.innerHTML = `<b>Emplacement du ${p.name.toLowerCase()}</b> : cliquez une case · Échap pour annuler${info}`;
    }
    return;
  }
  const c = hover;
  if (!c) { el.textContent = 'Survolez une case pour la décrire ; cliquez pour l’ouvrir, double-cliquez pour la voir en grand.'; return; }
  let t = `${cellName(c)} · ${TERRAINS[c.terrain].name}${c.forest ? ', boisé' : ''}${c.palm ? ', palmiers' : ''}`;
  if (isLandCell(c)) t += ` · ${fmt(c.alt)} m · ${formatTravel(travelDays(cellOf(portDepot()), c))} du port`;
  if (c.pop) t += ` · ${fmtP(c.pop)} hab.${c.hamlet ? ' (hameau)' : ''}`;
  const town = townAt(c);
  if (town) t += ` · ${town.name}`;
  const d = depotAt(c);
  if (d) t += ` · ${d.name}`;
  const p = projectAt(c);
  if (p) t += ` · ${p.name} ${fmt(p.progress * 100)} %`;
  if (c.found) t += ` · gisement de ${DEPOSITS[c.found].toLowerCase()}`;
  else if (c.hints && Object.keys(c.hints).length) t += ` · indices : ${hintsText(c)}`;
  el.textContent = t;
}

// ---------- Petits gabarits HTML ----------
// Une note courte (« Aucun projet. ») reste dans la page ; une explication devient l'infobulle d'une phrase du titre
// de sa section, souligné en pointillé (le futur wiki)
const firstSentence = t => { const x = String(t).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); const m = x.match(/^.+?[.!?…](?=\s|$)/); return (m ? m[0] : x).slice(0, 220); };
const note = t => String(t).replace(/<[^>]+>/g, '').length <= 90 ? `<p class="note">${t}</p>` : `<span class="explain" hidden data-tip="${firstSentence(t).replace(/"/g, '&quot;')}"></span>`;
// Après le rendu : les explications vont aux titres, les zéros deviennent des tirets, les lignes vides disparaissent
function tidyPage(el) {
  const heads = [...el.querySelectorAll('h3, h2')];
  for (const x of el.querySelectorAll('.explain')) {
    const h = heads.filter(h => h.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
    if (h && !h.title) { h.title = x.dataset.tip; h.classList.add('kw'); }
    x.remove();
  }
  const ZERO = /^[−-]?0([,.]0+)?(\s?(%|t|kg|caisses?|sem\.|mois|[NQTD]|\/ mois|par mois|t \/ mois))?$/;
  for (const td of el.querySelectorAll('td')) {
    if (td.querySelector('input, select, button, svg, .bar')) continue;
    if (ZERO.test(td.textContent.trim())) td.textContent = '—';
  }
  for (const tr of el.querySelectorAll('tr')) {
    const cells = [...tr.children];
    if (cells.length < 2 || tr.querySelector('th, input, select, button, .bar')) continue;
    if (cells.slice(1).every(c => /^(—|)$/.test(c.textContent.trim()))) tr.hidden = true;
  }
}
const bar = (v, label = '') => `<div class="bar"><span style="width:${clamp(v * 100, 0, 100)}%"></span><b>${label || fmt(v * 100) + ' %'}</b></div>`;
const button = (action, label, attrs = '') => `<button data-action="${action}" ${attrs}>${label}</button>`;
const etaText = p => p.status === 'done' ? 'achevé le ' + shortDate(p.endDay) : p.eta ? shortDate(p.eta) : 'indéterminée' + (p.etaReason ? ` : ${p.etaReason}` : '');
// Chantier commandé, en attente aux Travaux publics : son rang dans la file, et ce qui le retient
const queuedLine = p => { const i = worksOrder().indexOf(p); return `<p><span class="stamp">En file d’attente</span> rang ${fmt(i + 1)} aux Travaux publics${p.blockers[0] ? ' : ' + p.blockers[0] : ''}. ${button('cancel-project', 'Annuler la commande', `data-id="${p.id}"`)}</p>`; };
// Une alerte en tampon rouge, en quelques mots ; le détail au survol
function blockStamp(list) {
  const b = list[0] || '', m = b.match(/^manque (d’|de )(.+?)( \(| sur | :|$)/);
  const word = /^suspendu : fonds/.test(b) ? 'Suspendu : fonds' : /suspendu/.test(b) ? 'Suspendu' : /file d’attente/.test(b) ? 'En attente' : /chômage technique/.test(b) ? 'Chômage technique'
    : m ? 'Manque ' + m[2] : /camp/.test(b) ? 'Camp à court' : /ouvriers?|actif/.test(b) ? 'Sans ouvriers' : /outils/.test(b) ? 'Outils usés'
    : /stockage/.test(b) ? 'Stock plein' : /salaires/.test(b) ? 'Salaires impayés' : /friche/.test(b) ? 'Friche' : 'Arrêté';
  return `<span class="stamp" title="${list.join(' ; ').replace(/"/g, '&quot;')}">${word}</span>`;
}
const statusText = p => p.status === 'draft' ? 'en préparation' : p.status === 'planned' ? `prévu pour ${p.planYear}` : p.status === 'queued' ? 'en attente' : p.status === 'done' ? 'achevé' : p.hold ? (p.hold.kind === 'plan' ? `suspendu : ${p.hold.cause}` : `en attente de fonds : ${p.hold.cause}`) : p.working ? 'en cours' : 'arrêté';

const stockRows = stock => {
  const goods = Object.keys(GOODS).filter(g => (stock[g] || 0) >= 0.5);
  return goods.length ? goods.map(g => row(GOODS[g].name, qtyLabel(g, stock[g]))).join('') : row('Vide', '');
};

function transportLine(o) {
  const inRoad = sumQty(state.inTransit, t => t.order === o.id);
  let html = `<li><b>${cargo(o.good, o.total)}</b> → ${depotById(o.to).name}`;
  if (o.project) html += ` <small>(${projectById(o.project).name})</small>`;
  if (o.facility) html += ` <small>(production de ${facilityName(facilityById(o.facility))})</small>`;
  html += `<br>${qtyLabel(o.good, o.qty)} à expédier · ${qtyLabel(o.good, inRoad)} en route · ${formatTravel(tripDays(o))} de trajet`;
  if (o.blocked) html += `<br><span class="warn">Bloqué : ${o.blocked}.</span>`;
  return html + '</li>';
}

function shipsHtml() {
  if (!state.ships.length) return note('Aucun navire attendu.');
  return '<ul class="list">' + state.ships.map(s => {
    const what = `${cargo(s.good, s.qty)}${tonsNote(s.good, s.qty)}${s.owner === 'private' ? ' <small>(commerçants)</small>' : ''}`;
    const from = ROUTES[s.route || 'bahari'].name;
    return s.status === 'anchor'
      ? `<li><b>${s.name}</b> · au mouillage<br>reste ${what} à décharger</li>`
      : `<li><b>${s.name}</b> · ${s.land ? 'en route depuis' : 'en mer depuis'} ${from}<br>${what}, arrivée le ${shortDate(s.arriveDay)}${s.land && !borderDepot() ? ' <span class="warn">(attend un poste frontière)</span>' : ''}</li>`;
  }).join('') + '</ul>';
}

// ---------- Panneau de droite : la case sélectionnée ----------
// Premier clic sur une case : l'essentiel (terrain, population, bâtiments) ; le deuxième clic ouvre la fiche détaillée
function renderPanel() {
  const c = selected || cellOf(portDepot());
  const journal = state.log.slice(0, 14).map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('');
  document.getElementById('panel').innerHTML = `
    <div class="case-file">
      <div class="file-tabs"><span class="file-label">Rapport de la case</span></div>
      <div class="file-body">${cellBriefHtml(c)}</div>
    </div>
    <div class="case-file journal-file">
      <div class="file-tabs"><span class="file-label">Journal général</span></div>
      <div class="file-body"><ul class="journal">${journal || '<li>Rien encore.</li>'}</ul></div>
    </div>`;
}
// L'essentiel d'une case : terrain, population, bâtiments (un lien vers la fiche de chacun)
function cellBriefHtml(c) {
  let html = `<h2>Case ${cellName(c)}</h2><table>`;
  html += row('Terrain', TERRAINS[c.terrain].name + (c.forest ? ', boisé' : '') + (c.palm ? ', palmeraie naturelle' : ''));
  if (isLandCell(c)) html += row('Population', fmtP(c.pop) + (c.hamlet ? ' (hameau non officiel)' : ''));
  if (isLandCell(c)) html += row('Prospection', `<a href="#" data-action="cell-detail" data-x="${c.x}" data-y="${c.y}">${prospectStage(c).text}</a>`);
  html += '</table>';
  const els = cellElements(c).filter(e => !['◈', '◆', '?'].includes(e.icon));
  html += '<h3>Bâtiments</h3>' + (els.length ? '<ul class="list">' + els.map(e => `<li>${e.action ? `<a href="#" data-action="${e.action}" ${e.attrs}>${e.name}</a>` : e.name}`
    + `${e.icon === '⚒' && e.fill !== undefined ? ` <small>${fmt(e.fill * 100)} %</small>` : ''}${e.warn ? ' <span class="stamp">Alerte</span>' : ''}</li>`).join('') + '</ul>' : note('Rien de bâti sur cette case.'));
  return html + button('cell-detail', 'Tout voir sur cette case', `data-x="${c.x}" data-y="${c.y}" class="wide"`) + '<p class="sub">Ou cliquez de nouveau sur la case.</p>';
}
// Fiche détaillée, partie « Production » : sites, chantier, stocks du dépôt
function cellProductionHtml(c) {
  let html = '';
  const d = depotAt(c);
  if (d) {
    const isPort = d.id === state.port.depotId;
    html += `<h4>${isPort ? 'Stock du port' : d.name}</h4><table>${stockRows(d.stock)}</table>`;
    if (isPort) html += `<table>${row('Déchargement', `${fmt(state.port.unloadTPerWeek)} t / semaine`)}${row('Navires attendus', fmt(state.ships.length))}</table>`
      + button('open-bureau', 'Port, marchandises et contrats : Commerce', 'data-id="commerce" class="wide"');
    for (const o of state.depots.filter(x => x !== d && x.warehouse && x.x === c.x && x.y === c.y)) html += `<h4>${o.name}</h4><table>${stockRows(o.stock)}</table>`;
  }
  const p = projectAt(c);
  if (p) {
    html += `<h4>${p.name}</h4>${bar(p.progress)}<table>${row('État', statusText(p))}${row('ETA', etaText(p))}</table>`;
    if (p.blockers.length && p.status === 'active' && !p.working) html += `<p>${blockStamp(p.blockers)}</p>`;
    html += button('open-project', 'Ouvrir la fiche du projet', `data-id="${p.id}" class="wide"`);
  }
  const here = facilitiesAt(c);
  for (const f of here) {
    const def = FACILITIES[f.type];
    html += `<h4>${def.name}</h4><table>${row('Ouvriers', Object.keys(def.max).map(q => `${fmtP(f.workers[q] || 0)} ${q}`).join(' · '))}${row('Production', `${cargo(def.output, f.lastOutput)} / semaine`)}${row('Expédiée vers', outputDestination(f).name)}</table>`;
    if (f.blockers.length) html += `<p>${f.techIdle ? '<span class="stamp">Chômage technique</span>' : blockStamp(f.blockers)}</p>`;
  }
  if (here.length) html += button('open-enterprise', `Ouvrir l’entreprise : ${ENTERPRISES[here[0].type].name}`, `data-type="${here[0].type}" class="wide"`);
  return html || note('Rien n’est produit sur cette case.');
}
// Fiche détaillée, partie « Gisements et prospection »
// Les trois étapes, l'état de la case, les indices, les équipes, puis la seule action qui vient ensuite
function cellDepositHtml(c) {
  const s = prospectStage(c), P = prospectState();
  let html = prospectStepsHtml(s) + '<table>' + row('État', s.text + (s.why ? ` ${blockStamp([s.why])}` : ''));
  if (c.hints && Object.keys(c.hints).length && !c.found) html += row('Indices', Object.entries(c.hints).sort((a, b) => hintRank[b[1]] - hintRank[a[1]]).map(([t, l]) => `${DEPOSITS[t].toLowerCase()} ${HINT_NAMES[l]}${c.hintSize && c.hintSize[t] ? ` (probablement ${DEPOSIT_SIZES[c.hintSize[t]].name})` : ''}`).join(', '));
  if (s.key !== 'found' && s.key !== 'empty') html += row('Équipes', P.teams ? `${fmtP(P.idleTeams ?? prospectTeams())} libre${(P.idleTeams ?? prospectTeams()) > 1 ? 's' : ''} sur ${fmtP(P.teams)}` : '<span class="warn">aucune</span>');
  return html + '</table>' + prospectCellHtml(c, s) + `<p class="sub">${prospectGo('Prospection', 'Toute la prospection : Mines, Prospection')}</p>`;
}
// Ce qui s'est passé sur une case : le journal qui la nomme, et l'historique de ses chantiers
function cellJournal(c) {
  const name = cellName(c);
  const re = new RegExp(`(^|[^A-Z0-9])${name}([^0-9]|$)`);
  const list = state.log.filter(e => re.test(e.msg)).map(e => ({ day: e.day, msg: e.msg }));
  for (const p of state.projects.filter(p => p.x === c.x && p.y === c.y)) for (const e of p.history) list.push({ day: e.day, msg: `${p.name} : ${e.msg}` });
  return list.sort((a, b) => b.day - a.day).slice(0, 30);
}

// L'espace d'une case : surface utile, occupée, libre ; forêt, côte, poisson, palmeraie ; places d'indépendants
function spaceHtml(c) {
  let html = '<h3>Espace</h3><table>';
  html += row('Surface utile', `${fmt(usefulHa(c))} ha sur ${fmt(SPACE.cellHa)} (${fmt(usefulHa(c) / SPACE.cellHa * 100)} %)`);
  const parts = occupiedParts(c);
  html += row('Occupée', parts.length ? `${fmt(occupiedHa(c))} ha <small>(${parts.map(([l, h]) => `${l} ${fmt(h)} ha`).join(' ; ')})</small>` : '—');
  html += row('Libre', `<b>${fmt(freeHa(c))} ha</b>${settlementCells().includes(c) ? ' <small>(places d’indépendants : 1 ha chacun)</small>' : ''}`);
  if (forestHa0(c) > 0) html += row('Forêt', `${fmt(forestHa(c))} ha sur ${fmt(forestHa0(c))} (${fmt(forestHa0(c) - forestHa(c))} ha défrichés)`);
  if (palmHa(c)) html += row('Palmeraie naturelle', `${fmt(palmHa(c))} ha · ${fmtP(palmMaxWorkers(c))} cueilleurs au plus`);
  if (seaSides(c)) {
    const F = fishOf(c);
    html += row('Côte accostable', `${fmt(coastM(c))} m · ${fmt(fisheriesAt(c))} pêcherie${fisheriesAt(c) > 1 ? 's' : ''} (${fmt(Math.floor(shoreFreeM(c) / SPACE.fisheryShoreM))} de plus possibles)`);
    html += row('Stock de poisson', `${fmt(F.stock)} t sur ${fmt(F.K)} à l’équilibre (${FISHING.statusNames[fishStatus(c)]}) · prise du mois ${fmt(F.catchMonth || 0)} t pour ${fmt(fishMsyMonth(c))} t soutenables${fishRestOn() ? ' par mois de pêche (octobre fermé)' : ''}${fxA('fishQuota') > 0 ? ` · quota ${fmt(fishQuotaMonth(c))} t par mois` : ''}`);
  }
  return html + '</table>';
}
// Fiche détaillée, partie « Informations » : situation, administration, marché, bourg et logement
function cellHtml(c) {
  let html = `<p class="sub">${fmt(c.x * MAP.cellKm)}–${fmt((c.x + 1) * MAP.cellKm)} km est · ${fmt(c.y * MAP.cellKm)}–${fmt((c.y + 1) * MAP.cellKm)} km sud de la frontière</p>`;
  html += '<table>';
  if (isLandCell(c)) {
    html += row('Altitude', fmt(c.alt) + ' m');
    html += row('Couverture', fmt(c.coverage * 100) + ' %' + (c.coverage > 0.5 ? ' (administrée)' : ''));
    const dist = districtOf(c);
    if (dist) html += row('District', `${esc(dist.name)} (chef : ${esc(dist.chief.name)})`);
    html += row('Traversée', formatTravel(c.cross));
    html += row('Depuis le port', formatTravel(travelDays(cellOf(portDepot()), c)));
  }
  html += '</table>';
  { const m = (state.markets || {})[idx(c.x, c.y)]; if (m) { const neg = merchantsAt(m).filter(x => x.negociant); html += `<p>${marketName(m)} : ${fmtP(merchantsAt(m).length)} commerçant${merchantsAt(m).length > 1 ? 's' : ''}, ${fmt(placesUsed(m))} places sur ${fmt(placesTotal(m))}${neg.length ? `. Négociant${neg.length > 1 ? 's' : ''} : ${neg.map(x => `<b>${x.name}</b>`).join(', ')}` : ''}.</p>`; } }
  if (c.x === state.landing.x && c.y === state.landing.y) html += note('Site de débarquement des colons, près de l’embouchure du fleuve. Ils y logent ; la préfecture, la police et la douane y siègent.');
  if (c.road) html += note('Une piste traverse cette case.');
  const stage = state.stages.find(s => s.x === c.x && s.y === c.y);
  if (stage) html += note(`Étape n° ${stage.n} de la piste : site possible d’un futur bourg.`);
  const town = townAt(c);
  if (town) html += `<h3>${town.name}</h3><table>${row('Fondé le', shortDate(town.day))}${row('Lots', fmt(town.housing))}${row('Places bâties', fmt(placesAt(c)))}${row('Habitants', fmtP(c.pop))}</table>` + note('Bourg officiel : les ouvriers des chantiers proches y logent, sans camp ; les ménages y bâtissent leurs places sur les lots tracés.');
  else if (c.pop > 0 && isLandCell(c)) html += `<p>Logement : ${fmt(placesAt(c))} places bâties pour ${fmtP(c.pop)} habitants (${fmt(lotsAt(c))} lots)${statePresent(c) ? '' : ' — l’État n’est pas présent : les ménages n’y bâtissent pas'}.</p>`;
  return html;
}

// ---------- Volet du bas : bureaux et fiches de projet ----------
const ui = { bureau: null, tab: 0, project: null, spGood: 'tools', spQty: 10, journalFilter: '',
  mission: { country: 'far', kind: 'sell', good: 'palmOil', monthly: 5, price: 0, factor: 0.9 } }; // mandat de la prochaine mission
let drawerWasOpen = false;

function renderDrawer() {
  const el = document.getElementById('bureau');
  const open = !!(ui.bureau || ui.project || ui.enterprise);
  document.body.classList.toggle('bureau-full', open && !!ui.fullscreen);
  document.body.classList.toggle('drawer-open', open);
  document.body.classList.toggle('picking', !!pick);
  // Hauteur de la barre du haut (pour le plein écran) : suivie par un observateur, sans relire la mise en page à chaque semaine
  const top = document.getElementById('topbar');
  if (top && !top.dataset.observed) {
    top.dataset.observed = '1';
    new ResizeObserver(() => document.documentElement.style.setProperty('--topbar-h', top.offsetHeight + 'px')).observe(top);
  }
  if (ui.bureau && !ui.project && !ui.enterprise && !ministryShown(ui.bureau)) {
    const id = ui.bureau, host = ministryHost(id);
    ui.bureau = host;
    if (host === 'governor') ui.pages.governor = 'Mission de prospection';
    else { ui.portfolio = ui.portfolio || {}; ui.portfolio[host] = id; }
  }
  el.hidden = !open;
  document.querySelectorAll('#bureaus button').forEach(b => {
    b.classList.toggle('active', b.dataset.bureau === ui.bureau);
    const shown = ministryShown(b.dataset.bureau);
    if (b.hidden === shown) b.hidden = !shown;
  });
  if (open !== drawerWasOpen) { drawerWasOpen = open; requestAnimationFrame(resizeCanvas); }
  if (!open) return;
  // Ne pas reconstruire le volet pendant que le joueur saisit une valeur
  const f = document.activeElement;
  if (f && el.contains(f) && (f.tagName === 'INPUT' || f.tagName === 'SELECT')) return;
  // Une page qui échoue ne doit pas laisser l'ancienne à l'écran (on croirait avoir cliqué ailleurs) : on le dit
  try {
    el.innerHTML = (ui.project ? projectSheetHtml(projectById(ui.project)) : ui.enterprise === 'snd' ? sndSheetHtml() : ui.enterprise === 'snt' && state.snt ? sntSheetHtml() : ui.enterprise ? enterpriseSheetHtml(ui.enterprise) : bureauHtml(ui.bureau)) + cardModalHtml();
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="bureau-head"><h2>${ui.bureau ? bureauName(ui.bureau) : 'Fiche'}</h2>${button('close', '✕', 'class="close" title="Fermer"')}</div>`
      + `<p class="warn">Cette page n’a pas pu s’afficher (${e.message}). Signalez-le avec une sauvegarde exportée.</p>`;
    return;
  }
  tidyPage(el);
  foldDrawer(el, ui.project ? 'fiche' : ui.enterprise ? 'entreprise' : `${ui.bureau}:${ui.tab}`);
  markCutCards(el);
  updateQuotes();
}

// Sections repliables et listes courtes : chaque titre replie ce qui le suit jusqu'au titre suivant,
// et une longue liste ne montre que ses premières lignes. Les choix du joueur sont gardés (et retenus par ce navigateur).
const FOLDED_BY_DEFAULT = ['Lancer un projet', 'Journal des chantiers', 'Prix du marché (au port)', 'Routes', 'Dernières semaines',
  'Lancer une mission commerciale', 'Commande spéciale (sans attendre le Commerce)',
  'Attractivité', 'Ménages', 'Commerçants', 'Navires', 'Flux en cours', 'Historique'];
const LIST_LIMIT = 8;
try { Object.assign(ui, JSON.parse(localStorage.getItem('rasi-interface') || '{}')); } catch (e) { /* stockage indisponible */ }
ui.folds = ui.folds || {};
ui.expanded = ui.expanded || {};
ui.pages = ui.pages || {}; // page ouverte du dossier de chaque bureau
ui.secs = ui.secs || {};   // secrétariat ouvert de chaque ministère
const saveUiPrefs = () => { try { localStorage.setItem('rasi-interface', JSON.stringify({ folds: ui.folds, expanded: ui.expanded, pages: ui.pages, secs: ui.secs, subs: ui.subs })); } catch (e) { /* rien */ } };

function foldDrawer(el, scope) {
  if (el.querySelector('.binder')) return listLimits(el, scope); // ministère : les secrétariats sont déjà des pages
  // Ce qui précède le premier titre (indicateurs, en-tête) est une page à part, « Résumé » : jamais un bloc posé au-dessus des autres
  const bb = el.querySelector('.bureau-body');
  if (bb && bb.querySelector('h3')) {
    const lead = [];
    for (const n of [...bb.childNodes]) { if (n.nodeType === 1 && (n.tagName === 'H3' || n.querySelector('h3'))) break; lead.push(n); }
    if (lead.some(n => (n.textContent || '').trim())) { const h = document.createElement('h3'); h.textContent = 'Résumé'; bb.insertBefore(h, bb.firstChild); }
  }
  // Chaque section du volet est une page du dossier ; l'onglet qui dépasse en haut ouvre sa page, une seule à la fois
  const pages = [];
  for (const h of el.querySelectorAll('h3')) {
    const title = h.textContent.trim();
    const body = document.createElement('div');
    body.className = 'fold-body';
    let n = h.nextSibling;
    while (n && !(n.nodeType === 1 && n.tagName === 'H3')) { const next = n.nextSibling; body.appendChild(n); n = next; }
    const page = document.createElement('section');
    page.className = 'folder';
    h.before(page);
    page.append(h, body);
    pages.push({ page, title });
  }
  const body = el.querySelector('.bureau-body');
  if (!body || !pages.length) return listLimits(el, scope);
  const key = scope.split(':')[0];
  const active = pages.find(p => p.title === ui.pages[key]) || pages[0];
  // Plein écran : toutes les pages à la fois, côte à côte, chacune avec son titre
  if (ui.fullscreen) {
    const file = document.createElement('div');
    file.className = 'folders all';
    for (const p of pages) { p.page.hidden = false; file.append(p.page); }
    body.append(file);
    for (const c of body.querySelectorAll('.cols > div')) if (!c.textContent.trim()) c.remove();
    for (const c of body.querySelectorAll('.cols')) if (!c.textContent.trim()) c.remove();
    return listLimits(el, scope);
  }
  const tabs = document.createElement('nav');
  tabs.className = 'folder-tabs';
  tabs.innerHTML = pages.map(p => `<button data-action="folder-page" data-key="${key}" data-title="${p.title.replace(/"/g, '&quot;')}" class="${p === active ? 'active' : ''}">${p.title}</button>`).join('');
  const file = document.createElement('div');
  file.className = 'folders';
  for (const p of pages) { p.page.hidden = p !== active; file.append(p.page); }
  body.append(tabs, file);
  for (const c of body.querySelectorAll('.cols > div')) if (!c.textContent.trim()) c.remove();
  for (const c of body.querySelectorAll('.cols')) if (!c.textContent.trim()) c.remove();
  listLimits(el, scope);
}
// Les longues listes sont paginées (huit lignes par page) ; « Tout voir » les montre en entier
function listLimits(el, scope) {
  if (ui.fullscreen) return;
  ui.listPage = ui.listPage || {};
  [...el.querySelectorAll('table.grid:not(.fold), ul.list, ul.journal')].forEach((t, i) => { // une liste repliable reste courte d'elle-même
    const rows = (t.tagName === 'TABLE' ? [...t.rows].filter(r => !r.querySelector('th')) : [...t.children]).filter(r => !r.hidden);
    if (rows.length <= LIST_LIMIT) return;
    const key = scope + '|' + i, pages = Math.ceil(rows.length / LIST_LIMIT);
    const pg = Math.min(pages - 1, ui.listPage[key] || 0);
    rows.forEach((r, j) => { r.hidden = Math.floor(j / LIST_LIMIT) !== pg; });
    t.insertAdjacentHTML('afterend', `<div class="pager">${button('list-page', '‹', `data-key="${key}" data-page="${pg - 1}" ${pg ? '' : 'disabled'}`)} page ${fmt(pg + 1)} sur ${fmt(pages)} · ${fmt(rows.length)} lignes ${button('list-page', '›', `data-key="${key}" data-page="${pg + 1}" ${pg < pages - 1 ? '' : 'disabled'}`)}</div>`);
  });
}

// ================= Ministères en secrétariats =================
// Chaque ministère est un classeur : des intercalaires sur le bord gauche, une page complète par secrétariat.
// Une page assemble des éléments existants : sections des vues (par leur titre, « bureau:titre » pour une autre vue),
// '@kpis' (en-tête de la vue), '@dossiers', '@totals' (OPEX et CAPEX), '@opex', '@capex', '@reforms', ou une fonction '@fn:nom'.
// Rien n'est perdu : une section de la vue qui n'est rangée nulle part va au Secrétariat général.
// Les pages d'une direction qui gère des sites : sites, projets, recherche, statistiques (et la prospection pour les mines)
// Agriculture › Pêcheries › Bancs de poisson : les repères et la règle de pêche (écrits à l'écran), puis chaque banc qui pêche
// ou qui a été entamé, les cases qui pêchent d'abord
function fishBanksHtml() {
  const C = FOUNDING_CHOICES.agriculture.peche, opt = C.options[chosenOption('agriculture', 'peche')];
  const done = ((state.foundings || {}).agriculture || {}).done;
  let html = `<h3>Bancs de poisson</h3><p>${esc(C.intro)}</p>`
    + `<p><b>Règle de pêche : ${esc(opt.name)}</b>${done ? '' : ' (fonctionnement de base, jusqu’à la fondation de l’Agriculture)'}. ${esc(opt.text)}</p>`;
  const fished = fishedCells();
  if (fxA('fishQuota') > 0) html += `<p>Gardes-pêche : ${fmtP(fished.length * (FISHING.guardsPerCell.Q || 0))} Q pour ${fmtP(fished.length)} case${fished.length > 1 ? 's' : ''} qui pêche${fished.length > 1 ? 'nt' : ''} ; le quota est tenu à ${fmt(efficiency('agriculture') * 100)} % (efficacité de l’Agriculture : gardes en poste, budget, bureaux).</p>`;
  const coast = state.cells.filter(c => seaSides(c)), F0 = c => fishOf(c);
  const list = coast.filter(c => fished.includes(c) || F0(c).stock < F0(c).K * 0.99)
    .sort((a, b) => (fished.includes(b) - fished.includes(a)) || (F0(a).stock / F0(a).K - F0(b).stock / F0(b).K));
  if (!list.length) return html + note(`Aucune pêcherie : les ${fmt(coast.length)} cases côtières ont leur banc intact.`);
  const quota = fxA('fishQuota') > 0;
  html += `<table class="grid"><tr><th>Case</th><th>Côtés de mer</th><th>Pêcheries</th><th>Pêcheurs</th><th>Stock (t)</th><th>Équilibre (t)</th><th>La pêche rend</th><th>Prise du mois (t)</th><th>Soutenable (t)</th>${quota ? '<th>Quota (t)</th>' : ''}<th>État</th></tr>`;
  for (const c of list) {
    const F = F0(c), st = fishStatus(c), sites = state.facilities.filter(f => f.type === 'fishery' && !f.ruin && f.x === c.x && f.y === c.y);
    const stamp = st === 'collapsed' ? '<span class="stamp">Effondré</span>' : st === 'overfished' ? `<span class="warn">${FISHING.statusNames[st]}</span>` : FISHING.statusNames[st];
    html += `<tr><td>${cellLink(c)}</td><td>${fmt(seaSides(c))}</td><td>${fmt(sites.length)}</td><td>${fmtP(sites.reduce((t, f) => t + (f.workers.N || 0), 0))}</td><td>${fmt(F.stock)}</td><td>${fmt(F.K)}</td><td>${fmt(fishYield(c) * 100)} %</td><td>${fmt(F.catchMonth || 0)}</td><td>${fmt(fishMsyMonth(c))}</td>${quota ? `<td>${fmt(fishQuotaMonth(c))}</td>` : ''}<td>${stamp}</td></tr>`;
  }
  html += '</table>';
  const rest = coast.length - list.length;
  return html + (rest ? note(`${fmt(rest)} autres cases côtières ont leur banc intact.`) : '');
}
function directionPages(m, d) {
  const k = m + ':' + d.id;
  return [
    ['Sites', ['@fn:dirSites:' + k]],
    ...(d.id === 'fisheries' ? [['Bancs de poisson', ['@fn:fishBanks']]] : []),
    ['Projets', ['@fn:dirProjects:' + k]],
    ['Recherche', ['@fn:dirResearch:' + k]],
  ];
}
const directionOf = k => { const [m, id] = k.split(':'); return (DIRECTIONS[m] || []).find(x => x.id === id); };
// Une direction : une seule page (liste d'éléments) ou plusieurs pages ([[page, éléments], …]).
// Une page qui assemble plusieurs sections est découpée : une page par section (chaque page tient en un écran) ;
// les indicateurs, les dossiers et le budget du ministère (une ligne et un lien) forment le « Résumé ».
const PART_NAMES = { '@opex': 'Fonctionnement', '@capex': 'Chantiers portés', '@totals': 'Budget du ministère', '@reforms': 'Réformes', '@watch': 'Veille',
  '@fn:customs': 'Douane par produit', '@fn:tradePolicy': 'Politique commerciale', '@fn:transport': 'Société de transport', '@fn:carts': 'Charrettes', '@fn:corps': 'Personnel', '@fn:empOverview': 'Vue d’ensemble', '@fn:empSkills': 'Par compétence', '@fn:empEmployers': 'Par employeur', '@fn:empSectors': 'Par secteur',
  '@fn:offices': 'Bureaux', '@fn:police': 'Police', '@fn:roads': 'Routes', '@fn:camps': 'Camps', '@fn:expansions': 'Agrandissements', '@fn:relations': 'Relations',
  '@fn:domesticPrices': 'Prix intérieurs', '@fn:prospectTeam': 'Prospection', '@fn:prospectCampaigns': 'Campagnes', '@fn:prospectStudies': 'Cases à étudier', '@fn:stateContracts': 'Contrats', '@fn:licenses': 'Licences', '@fn:worksQueue': 'File', '@fn:recs': 'Recommandations', '@fn:annualPayouts': 'Répartition annuelle', '@fn:accounts': 'Comptes annuels', '@fn:residence': 'Où vivent les gens', '@fn:goodsBalance': 'Bilan par bien', '@fn:constructionDemand': 'Demande de la construction', '@fn:fishBanks': 'Bancs de poisson', '@fn:entCap': ENT_CAP_PAGE };
const partName = p => PART_NAMES[p] || (p.startsWith('@') ? p.slice(1) : p.includes(':') ? p.split(/:(.+)/)[1] : p);
function splitPage(name, parts) {
  const head = parts.filter(p => p === '@kpis' || p === '@dossiers' || p === '@totals');
  const rest = parts.filter(p => !head.includes(p));
  if (rest.length + (head.length ? 1 : 0) <= 1) return [[name, parts]];
  return [...(head.length ? [['Résumé', head]] : []), ...rest.map(p => [partName(p), [p]])];
}
const dirPages = entry => (Array.isArray(entry[1][0]) ? entry[1] : [[entry[0], entry[1]]]).flatMap(([n, parts]) => splitPage(n, parts));
// Recherche d'une filière : une échelle d'améliorations, une ligne chacune (état, effet, moteur, ETA, action)
function techState_(k) {
  const T = TECHS[k], R = R_(), prog = R.programs.find(p => p.tech === k);
  const sites = state.facilities.filter(f => f.type === T.type && !f.ruin), adopted = sites.filter(f => (f.techs || {})[k]);
  if (techDone(k)) return { label: adopted.length ? `adoptée par ${fmt(adopted.length)} site${adopted.length > 1 ? 's' : ''} sur ${fmt(sites.length)}` : 'acquise', cls: 'pos' };
  const learning = learnsNow(k) && learnRate(k) > 0;
  if (prog || learning) return { label: 'en cours', cls: '', prog, learning };
  return techAvailable(k) ? { label: 'disponible', cls: '' } : { label: 'indisponible', cls: 'muted' };
}
// Illustration d'un timbre (trait d'encre, selon la filière)
const STAMP_ART = {
  logging: '<path d="M30 52V30M30 30l-10 8M30 36l9-7M22 22a8 8 0 1 1 16 0a8 8 0 1 1-16 0" /><path d="M14 56h32"/>',
  quarry: '<path d="M10 54l14-22 8 10 6-8 12 20z"/><path d="M40 14l8 8M44 12l-10 14"/>',
  clayPit: '<path d="M16 30h28l-4 22H20z"/><path d="M20 30c0-6 20-6 20 0"/>',
  ironMine: '<path d="M12 54V30l18-14 18 14v24"/><path d="M22 54V40h16v14"/><circle cx="30" cy="30" r="3"/>',
  farm: '<path d="M30 54V18M30 24l-7-6M30 30l7-6M30 36l-7-6M30 42l7-6"/><path d="M12 54h36"/>',
  palm: '<path d="M32 54c-2-12-2-22 0-30M32 24c-8-6-16-4-20 2M32 24c8-6 16-4 20 2M32 24c-4-8-10-10-16-10M32 24c4-8 10-10 16-10"/>',
  fishery: '<path d="M12 34c8-10 24-10 32 0c-8 10-24 10-32 0z"/><path d="M44 34l8-6v12z"/><circle cx="20" cy="32" r="1.5"/>',
  sawpit: '<path d="M10 40h40M14 40V26h32v14"/><path d="M30 14v38M27 18h6"/>',
  charcoal: '<path d="M14 52c0-14 8-22 16-22s16 8 16 22z"/><path d="M30 30c-4-6 4-10 0-16M36 28c-2-4 2-6 0-10"/>',
  bloomery: '<path d="M20 54l4-30h12l4 30z"/><path d="M26 24c0-6 8-6 8 0M30 18c-2-4 2-6 0-10"/>',
  toolworks: '<path d="M14 46h30M18 46v6h22v-6"/><path d="M38 14l-12 20M34 12l8 4"/>',
  brickworks: '<path d="M12 50h36M12 42h36M12 34h36M20 34v8M32 34v8M26 42v8M38 42v8M18 50v0"/>',
  soapworks: '<rect x="18" y="32" width="24" height="18"/><circle cx="24" cy="24" r="4"/><circle cx="34" cy="18" r="3"/><circle cx="40" cy="26" r="2"/>',
};
function techStamp(k) {
  const T = TECHS[k], st = techState_(k);
  return `<button class="tech-stamp ${st.cls || ''}${ui.techOpen === k ? ' open' : ''}" data-action="tech-open" data-tech="${k}" title="${(T.description || '').replace(/"/g, '&quot;')}">`
    + `<svg viewBox="0 0 60 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${STAMP_ART[T.type] || '<circle cx="30" cy="32" r="14"/>'}</g></svg>`
    + `<span class="tech-name">${T.name}</span><span class="tech-state">${st.label}</span></button>`;
}
// Ce que la recherche apporte et ses étapes, en clair : quoi, où, quand, et ce que l'argent accélère
function techDetail(k) {
  const T = TECHS[k], R = R_(), prog = R.programs.find(p => p.tech === k), done = techDone(k), t = techState(k);
  const share = done ? 1 : Math.min(1, t.points / T.effort);
  let html = `<div class="card tech-detail"><h4>${T.name} <small>(${FACILITIES[T.type].name.toLowerCase()})</small></h4><p>${T.description || ''}</p><table>`;
  html += row('Ce qu’elle apporte', `${techEffectText(T.effect)} sur chaque site qui l’adopte ; à l’adoption, ${fmt(RESEARCH.startYield * 100)} % de l’effet, puis 100 % après ${fmt(RESEARCH.practiceMonths)} mois d’activité`);
  if (T.requires && T.requires.length) html += row('Prérequis', T.requires.map(j => TECHS[j].name + (techDone(j) ? ' (acquis)' : '')).join(', '));
  html += row('Avancement', `${bar(share, fmt(share * 100) + ' %')}`);
  html += '</table><table class="grid"><tr><th>Étape</th><th>Ce qui se passe</th><th>Où</th><th>Quand</th></tr>';
  const rate = learnRate(k), etaNow = done ? 0 : techEtaWeeks(k, prog || null);
  for (const s of RESEARCH_STAGES) {
    const left = Math.max(0, T.effort * s.share - t.points);
    let when;
    if (done || left <= 0) when = 'franchie';
    else if (prog || rate > 0) { const w = etaNow === Infinity ? Infinity : etaNow * (left / Math.max(1e-9, techLeft(k))); when = w === Infinity ? 'pas de date' : `vers le ${shortDate(state.day + Math.round(w * 7))}`; }
    else when = 'pas de date : ni pratique ni programme';
    html += `<tr><td><b>${s.name}</b></td><td><small>${s.what}</small></td><td><small>${s.where}</small></td><td>${when}</td></tr>`;
  }
  html += '</table>';
  if (!done) {
    html += `<p><b>Ce qui fait varier la date</b> : la pratique (${fmt(RESEARCH.learnShare * 100)} % de la valeur produite par la filière, soit ${fmt(rate)} points par semaine aujourd’hui ; plus de sites ou plus de production, plus vite) et un programme payé par le Trésor.${prog ? ` En cours : ${programStatus(prog)} ; ${fmt(prog.spent)} dépensés sur ${fmt(prog.cost)} prévus.` : ''}</p>`;
    const canStart = !prog && techAvailable(k) && hqBuilt('research') && hqBuilt(techMinistry(k));
    if (!prog) html += programOptions(k, canStart);
  }
  html += `<p>${prog || !techAvailable(k) || !hqBuilt('research') || !hqBuilt(techMinistry(k)) || done ? techAction(k) : ''}</p></div>`;
  return html;
}
// Lancer un programme : une grille (nombre d'équipes × rythme : durée et coût), le détail du choix, puis le pourquoi, écrit à l'écran
const paceIds = () => Object.keys(RESEARCH.paces);
function programOptions(k, canStart) {
  const T = TECHS[k], c = rsChoice(k), team = Object.entries(RESEARCH.programTeam).map(([q, n]) => `${fmtP(n)} ${q}`).join(', ');
  let html = `<table class="grid"><tr><th>Programme</th>${paceIds().map(id => `<th>${RESEARCH.paces[id].name}</th>`).join('')}</tr>`
    + RESEARCH.teamTime.map((_, i) => `<tr><td>${teamsLabel(i + 1)}</td>` + paceIds().map(id => {
      const P = programPlan(k, i + 1, id), on = c.teams === i + 1 && c.pace === id;
      const txt = `${fmt(Math.max(1, Math.round(P.months)))} mois · ${fmt(P.cost)}`;
      return `<td>${on ? `<b>▸ ${txt}</b>` : button('research-pick', txt, `data-tech="${k}" data-teams="${i + 1}" data-pace="${id}"`)}</td>`; }).join('') + '</tr>').join('')
    + '</table>';
  // Le choix retenu, poste par poste
  const P = programPlan(k, c.teams, c.pace), pc = paceOf(c.pace);
  const goods = Object.entries(P.goods).map(([g, q]) => cargo(g, Math.round(q))).join(' et ');
  html += `<p><b>${teamsLabel(c.teams)}, rythme ${paceLabel(c.pace)}</b> : ${fmt(Math.max(1, Math.round(P.months)))} mois, fin ${etaWeeksText(P.weeks)}. `
    + `Salaires ${fmt(P.wages)}${pc.time < 1 ? ` (heures normales ${fmt(P.base)}, heures supplémentaires ${fmt(P.overtime)}, prime de stress ${fmt(P.stress)})` : ''} ; `
    + `essais : ${goods}, environ ${fmt(P.goodsCost)} au prix d’aujourd’hui${pc.bulk ? `, dont ${fmt(P.bulkCost)} d’achats massifs` : ''}. Coût estimé : <b>${fmt(P.cost)}</b>.`
    + `${canStart ? ' ' + button('research-start', 'Lancer ce programme', `data-tech="${k}" data-teams="${c.teams}" data-pace="${c.pace}"`) : ''}</p>`;
  const more = RESEARCH.teamTime.slice(1).map((t, i) => `${fmt(i + 2)} équipes : ${fmt(t * 100)} % du temps pour ${fmt((i + 2) * t * 100)} % du coût`).join(' ; ');
  const urg = paceIds().filter(id => RESEARCH.paces[id].time < 1).map(id => { const x = RESEARCH.paces[id];
    return `${x.name.toLowerCase()} : ${fmt(x.time * 100)} % du temps, prime de stress de ${fmt(x.stress * 100)} % du salaire, ${fmt(x.bulk * 100)} % de biens en plus`; }).join(' ; ');
  const month = trialGoodsFor(trialValueWeek(k, 1) * WEEKS_PER_MONTH);
  const stores = researchStores();
  const have = Object.keys(RESEARCH.trialGoods).map(g => cargo(g, Math.floor(stores.reduce((t, w) => t + Math.max(0, freeStock(w, g)), 0)))).join(' et ');
  return html + `<p><b>Pourquoi ces coûts</b> : une équipe, c’est ${team} (${fmt(programTeamWageWeek() * WEEKS_PER_MONTH)} de salaires par mois) et ses essais : l’effort de l’amélioration étalé sur son rythme normal de ${fmt(T.months)} mois, `
    + `acheté en outils et en biens de consommation (${Object.entries(month).map(([g, q]) => cargo(g, q)).join(' et ')} par mois). `
    + `Deux équipes ne vont pas deux fois plus vite : elles refont en partie les mêmes essais (${more}). `
    + `L’urgence fait le même travail en moins de temps, avec les mêmes équipes : des heures supplémentaires payées ${fmt(RESEARCH.overtimePremium * 100)} % de plus, une prime de stress, et des biens achetés d’un coup au lieu d’être étalés (${urg}). `
    + `Aller plus lentement n’est donc jamais plus cher. La pratique de la filière avance en même temps et raccourcit chaque durée.</p>`
    + `<p><b>Où sont les biens des essais</b> : au dépôt de la recherche, en ${cellName(researchCell())} (${state.projects.some(x => x.type === 'hqResearch' && x.status === 'done') ? 'au Bureau de la recherche' : 'au débarquement, tant que le Bureau de la recherche n’est pas bâti'}), puis aux entrepôts à portée ; il y en a aujourd’hui ${have} de libres. `
    + `La logistique les amène au dépôt (quatre semaines d’essais d’avance, plus la traversée pour ce qui s’importe), et la ${DISTRIBUTION.name} les importe s’il en manque dans le pays ; les commerçants n’y puisent pas. S’ils manquent, l’équipe attend (elle est payée) et le programme ralentit.</p>`
    + `<p><b>Qui fait le travail</b> : s’il manque des gens, le programme travaille avec les équipes qu’on peut pourvoir, et s’arrête s’il n’en pourvoit aucune. ${researchStaffText()}</p>`;
}
// L'action possible sur une amélioration (programme, arrêt, modernisation)
function techAction(k) {
  const T = TECHS[k], type = T.type, prog = R_().programs.find(p => p.tech === k);
  if (prog) return button('research-stop', 'Arrêter le programme', `data-tech="${k}"`);
  if (techDone(k)) return publicSites(type).some(f => !f.ruin && !(f.techs || {})[k]) ? button('modernize', `Moderniser (${fmt(RESEARCH.adoptCost)} par site et niveau ; il faut un Q ou un T sur le site)`, `data-type="${type}"`) : '';
  if (techAvailable(k) && hqBuilt('research') && !hqBuilt(techMinistry(k))) return `<small>Attend le siège : ${bureauName(techMinistry(k))}</small>`;
  if (techAvailable(k) && hqBuilt('research')) {
    return programPicker(k, 'Lancer un programme');
  }
  return !hqBuilt('research') ? `<small>Programme : il faut le ${PROJECTS.hqResearch.name.toLowerCase()}</small>` : '';
}
// Le choix d'un programme : nombre d'équipes et rythme (chaque option avec sa durée et son coût), et le bouton de lancement
const rsChoice = k => { const f = (ui.rs || {})[k] || {};
  return { teams: Math.min(maxTeams(), Math.max(1, Math.round(Number(f.teams) || 1))), pace: RESEARCH.paces[f.pace] ? f.pace : 'normal' }; };
function programPicker(k, label) {
  const c = rsChoice(k);
  return `<select data-rs="${k}" data-rsf="teams">${RESEARCH.teamTime.map((_, i) => { const P = programPlan(k, i + 1, c.pace);
      return `<option value="${i + 1}"${i + 1 === c.teams ? ' selected' : ''}>${teamsLabel(i + 1)} : ${fmt(Math.max(1, Math.round(P.months)))} mois, ${fmt(P.cost)}</option>`; }).join('')}</select> `
    + `<select data-rs="${k}" data-rsf="pace">${paceIds().map(id => { const P = programPlan(k, c.teams, id);
      return `<option value="${id}"${id === c.pace ? ' selected' : ''}>${RESEARCH.paces[id].name} : ${fmt(Math.max(1, Math.round(P.months)))} mois, ${fmt(P.cost)}</option>`; }).join('')}</select> `
    + button('research-start', label, `data-tech="${k}" data-teams="${c.teams}" data-pace="${c.pace}"`);
}
function techLadder(type) {
  const keys = Object.keys(TECHS).filter(k => TECHS[k].type === type);
  if (!keys.length) return '';
  const open = keys.includes(ui.techOpen) ? ui.techOpen : null;
  return `<div class="stamp-row"><p class="stamp-head">${FACILITIES[type].name}</p><div class="stamps">${keys.map(techStamp).join('')}</div>${open ? techDetail(open) : ''}</div>`;
}
function techLadderTable(type) {
  const keys = Object.keys(TECHS).filter(k => TECHS[k].type === type);
  if (!keys.length) return '';
  let html = `<table class="grid ladder"><tr><th colspan="6">${FACILITIES[type].name}</th></tr>`;
  for (const k of keys) {
    const T = TECHS[k], st = techState_(k), R = R_(), prog = R.programs.find(p => p.tech === k);
    const motor = techDone(k) ? '—' : [prog && (prog.paused ? `<span class="warn">programme arrêté (${prog.paused})</span>` : `programme (${paceLabel(prog.pace)})${prog.waiting ? ` <span class="warn">${prog.waiting}</span>` : ''}`), learnsNow(k) && learnRate(k) > 0 && 'pratique'].filter(Boolean).join(' + ') || 'rien';
    const eta = techDone(k) ? shortDate(techState(k).doneDay) : !techAvailable(k) ? `<small>après ${(T.requires || []).map(j => TECHS[j].name).join(', ')}</small>` : motor === 'rien' ? '—' : etaWeeksText(techEtaWeeks(k, prog || null));
    let action = '';
    if (prog) action = button('research-stop', 'Arrêter', `data-tech="${k}"`);
    else if (techDone(k)) action = publicSites(type).some(f => !f.ruin && !(f.techs || {})[k]) ? button('modernize', `Moderniser (${fmt(RESEARCH.adoptCost)} par site et niveau ; il faut un Q ou un T sur le site)`, `data-type="${type}"`) : '';
    else if (techAvailable(k) && hqBuilt('research') && !hqBuilt(techMinistry(k))) action = `<small>Attend le siège : ${bureauName(techMinistry(k))}</small>`;
    else if (techAvailable(k) && hqBuilt('research')) {
      action = programPicker(k, 'Programme');
    }
    html += `<tr><td><b class="kw" title="${(T.description || '').replace(/"/g, '&quot;')}">${T.name}</b></td><td class="${st.cls}">${st.label}</td><td>${techEffectText(T.effect)}</td><td>${motor}</td><td>${eta}</td><td>${action}</td></tr>`;
  }
  return html + '</table>';
}
// La prochaine marche de chaque filière : la première amélioration qui n'est pas encore au point
const nextStep = type => Object.keys(TECHS).find(k => TECHS[k].type === type && !techDone(k));
function nextStepsHtml(types) {
  const rows = types.filter(t => Object.keys(TECHS).some(k => TECHS[k].type === t)).map(t => {
    const k = nextStep(t);
    const st = k && techState_(k);
    return `<li><b>${FACILITIES[t].name}</b> : ${k ? `${TECHS[k].name} — ${st.label}${st.label === 'en cours' ? ', ' + etaWeeksText(techEtaWeeks(k, R_().programs.find(p => p.tech === k) || null)) : ''}` : 'tout est au point'}</li>`;
  });
  return rows.length ? `<h3>Prochaine marche</h3><ul class="list">${rows.join('')}</ul>` : '';
}
// Séries de l'Institut des statistiques (Économie › Séries), une page par thème. Chaque graphique reprend le dessin de la courbe
// du chômage (aire sous la première série, filets de grille) ; les montants hebdomadaires sont ramenés au mois.
const SERIES_THEMES = [
  ['Production et revenus', [
    ['PIB (par mois)', [['PIB', r => (r.gdp || 0) * WEEKS_PER_MONTH]]],
    ['PIB par habitant (par an)', [['PIB par habitant', r => r.pop ? (r.gdp || 0) * WEEKS_PER_YEAR / r.pop : 0]]],
    ['Revenu des ménages (par mois)', [['Revenu', r => (r.income || 0) * WEEKS_PER_MONTH]]],
  ]],
  ['Finances publiques', [
    ['Trésorerie', [['Trésorerie', r => r.treasury]]],
    ['Recettes et dépenses (par mois)', [['Dépenses', r => (r.expenses || 0) * WEEKS_PER_MONTH], ['Recettes propres', r => (r.own || 0) * WEEKS_PER_MONTH], ['dont douane', r => (r.customs || 0) * WEEKS_PER_MONTH]]],
    ['Solde de la semaine', [['Solde', r => r.net]]],
    ['Dette locale', [['Dette', r => r.debt || 0]]],
  ]],
  ['Or, épargne et entreprises', [
    ['Or (par mois)', [['Sortie d’or', r => (r.goldOut || 0) * WEEKS_PER_MONTH], ['Entrée d’or', r => (r.goldIn || 0) * WEEKS_PER_MONTH]]],
    ['Réserve privée (épargne)', [['Réserve', r => r.reserve || 0]]],
    ['Trésorerie des entreprises publiques', [['Trésorerie', r => r.entCash || 0]]],
  ]],
  ['Population et conditions de vie', [
    ['Population', [['Habitants', r => r.pop]]],
    ['Couvertures (%)', [['Alimentaire', r => (r.food ?? 1) * 100], ['Administrative', r => r.coverage * 100]]],
    ['Habitat précaire', [['Sans place', r => r.precarious || 0]]],
  ]],
  ['Logistique et chantiers', [
    ['Stocks (t)', [['À terre', r => r.stockT], ['En mer', r => r.sea]]],
    ['Ouvriers sur les chantiers', [['Ouvriers', r => r.workers]]],
  ]],
];
const isMinistryId = id => (BUREAUS.find(b => b.id === id) || {}).group === 'Ministères';
const SECRETARIATS = {
  finance: [
    ['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']], ['Synthèse', ['Synthèse']], ['Indice des prix', ['Indice des prix']]]],
    ['Trésor', ['Salaires et prix', 'Projection sur 5 ans', 'Flux de trésorerie (4 semaines)', 'Défaut du Trésor']],
    ['Or et balance des paiements', ['Balance des paiements', 'Audit de la monnaie']],
    ['Budget', ['Recettes', 'Dépenses', '@opex', '@fn:entCap']],
    ['Dette', ['Dette', 'Pénalités commerciales']],
    ['Fiscalité et douanes', ['Taux et droits', '@fn:customs']],
  ],
  economy: [
    ['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']]]],
    ['Emploi', [['Vue d’ensemble', ['@fn:empOverview']], ['Par compétence', ['@fn:empSkills']], ['Par employeur', ['@fn:empEmployers']], ['Par secteur', ['@fn:empSectors']]]],
    ['Production et coûts', [['Bilan par bien', ['@fn:goodsBalance']], ['Demande de la construction', ['@fn:constructionDemand']], ['Structure des coûts', ['@fn:costStructure']]]],
    ['Comptes de la nation', [['PIB', ['@fn:gdp']], ['Ménages', ['Ménages']], ['Panier', ['Panier (par mois)']], ['Alimentation', ['Alimentation']]]],
    ['Séries', SERIES_THEMES.map(([theme], i) => [theme, ['@fn:series:' + i]])],
    ['Secteur privé', ['Secteur privé']],
  ],
  commerce: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ['Importations', ['Commande spéciale (sans attendre le Commerce)', 'Routes']],
    ['Politique commerciale', ['@fn:tradePolicy']],
    ['Licences d’importation', ['@fn:licenses']],
    ['Société nationale', [DISTRIBUTION.name]],
    ['Marché intérieur', [['Marchés et commerçants', ['@fn:merchants']], ['Prix intérieurs', ['@fn:domesticPrices']], ['Ventes par produit', ['Ventes par produit', 'economy:Prix du marché (au port)']], ['Indice des prix', ['finance:Indice des prix']], ['Archive', ['@fn:merchantsArchive']]]],
    ['Contrats', [['En cours', ['@fn:stateContracts']], ['Accords commerciaux', ['Accords commerciaux']]]],
  ],
  transport: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ['Ports et navires', ['commerce:Ports', 'commerce:Navires']],
    ['Entrepôts', [['Entrepôts', ['commerce:Entrepôts']], ['Stocks par bien', ['commerce:Stocks par entrepôt']]]],
    ['Transport', ['@fn:carts', 'commerce:Flux en cours']],
  ],
  industry: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ...DIRECTIONS.industry.map(d => [d.name, directionPages('industry', d)]),
  ],
  mines: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ...DIRECTIONS.mines.map(d => [d.name, directionPages('mines', d)]),
    ['Prospection', [['Prospection', ['@fn:prospectTeam']], ['Campagnes', ['@fn:prospectCampaigns']], ['Cases à étudier', ['@fn:prospectStudies']], ['Gisements reconnus', ['@fn:deposits']]]],
  ],
  holdings: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ['Entreprises publiques', ['@fn:holdings']],
    ['Comptes annuels', ['@fn:accounts']],
    ['Politique du capital', [['Politique du capital', ['@fn:capitalPolicy']], ['Répartition annuelle', ['@fn:annualPayouts']]]],
    ['Friches', ['@fn:holdingsFriches']],
  ],
  works: [
    ['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']], ['Plafond de dépense', ['@fn:worksCap']]]],
    ['Routes', ['@fn:roads']],
    ['Camps', ['@fn:camps']],
    ['Corps des ouvriers', ['@fn:corps']],
  ],
  interior: [
    ['Secrétariat général', [
      ['Résumé', ['@kpis', '@dossiers', '@totals']],
      ['Population', ['Groupes de population']],
    ]],
    ['Immigration', [
      ['Attractivité', ['Attractivité']],
      ['Canaux', ['@reforms']],
    ]],
    ['Administration territoriale', [
      ['Bureaux', ['@fn:offices']],
      ['Districts', ['@fn:districts']],
      ['Où vivent les gens', ['@fn:residence']],
      ['Logement', ['Logement']],
    ]],
    ['Police', ['@fn:police']],
  ],
  foreign: [
    ['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']], ['Comptes rendus', ['Comptes rendus des missions']]]],
    ['Missions', [['En cours', ['Préparer une mission', 'Destinations', 'Missions en cours']], ['Archive', ['@fn:archiveMissions']]]],
    ['Offres', [['En cours', ['Offres rapportées par les missions']], ['Archive', ['@fn:archiveOffers']]]],
    ['Relations par pays', [['Relations', ['@fn:relations', 'Fournisseurs trouvés']], ['Pays voisins', ['@fn:countries']], ['Dossiers de marché', ['@fn:marketFiles']], ['Transit vers Irin', ['@fn:transit']]]],
  ],
  agriculture: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ...DIRECTIONS.agriculture.map(d => [d.name, directionPages('agriculture', d)]),
  ],
  research: [
    ['Secrétariat général', ['@kpis', '@dossiers', '@totals']],
    ['Filières', [['Prochaine marche', ['@fn:researchNext']], ...Object.keys(DIRECTIONS).filter(m => DIRECTIONS[m].some(d => d.sites)).flatMap(m => DIRECTIONS[m].filter(d => d.sites).map(d => [d.name, ['@fn:researchDir:' + m + ':' + d.id]]))]],
  ],
  health: [['Secrétariat général', [['Résumé', ['@kpis', '@dossiers', '@totals']], ['Santé publique', ['Santé publique']]]]],
  defense: [['Secrétariat général', ['@kpis', '@dossiers', '@totals']]],
};
// Chaque ministère a un onglet « Recommandations » : les rapports spontanés de son ministre (ou de celui qui porte le portefeuille)
for (const id in SECRETARIATS) if (isMinistryId(id)) SECRETARIATS[id].splice(1, 0, ['Recommandations', ['@fn:recs']]);
// La recherche d'une filière est dans la direction qui gère ses sites ; un ministère sans filière n'a pas de page de veille
// (toutes les améliorations sont au ministère de la Recherche, et une amélioration au point fait une alerte)
// Le secrétariat qui traite chaque type de dossier
const DOSSIER_SEC = { concession: 'Secrétariat général', camp: 'Camps', visit: 'Offres', agreementRenewal: 'Offres', immigration: 'Immigration', police: 'Police', tax: 'Fiscalité et douanes', carts: 'Charroi' };

// Découpe une vue en sections : { head, sections: Map(titre → html) }
function viewSections(html) {
  const box = document.createElement('div');
  box.innerHTML = html;
  const sections = new Map();
  for (const h3 of [...box.querySelectorAll('h3')]) {
    const wrap = document.createElement('div');
    const parts = [h3];
    let n = h3.nextSibling;
    while (n && !(n.nodeType === 1 && (n.tagName === 'H3' || (n.querySelector && n.querySelector('h3'))))) { parts.push(n); n = n.nextSibling; }
    for (const p of parts) wrap.appendChild(p);
    sections.set(h3.textContent.trim(), wrap.innerHTML);
  }
  for (const c of [...box.querySelectorAll('.cols > div, .cols')]) if (!c.textContent.trim()) c.remove();
  return { head: box.innerHTML, sections };
}
const viewCache = {};
const viewOf = id => viewCache[id] || (viewCache[id] = viewSections(id === 'construction' ? constructionHtml() : BUREAU_VIEWS[id] ? BUREAU_VIEWS[id]() : ''));

// Pages faites pour les secrétariats, à partir de ce qui existe déjà
// Les pages dont le contenu a besoin de toute la largeur du classeur (tableaux larges, catalogues)
const WIDE_FN = new Set(['tradePolicy', 'accounts', 'residence', 'prospectCampaigns', 'prospectStudies', 'domesticPrices', 'recs', 'countries', 'marketFiles', 'transit', 'merchants', 'merchantsArchive', 'holdings', 'holdingsFriches', 'researchAll', 'researchDir', 'researchNext', 'stateContracts', 'dirResearch', 'dirSites', 'dirProjects', 'worksQueue', 'licenses', 'corps', 'empOverview', 'empSkills', 'empEmployers', 'empSectors', 'council', 'annualPayouts', 'goodsBalance', 'constructionDemand', 'costStructure', 'deposits', 'capitalPolicy', 'gdp', 'series']);
const SEC_FN = {
  tradePolicy: () => tradePolicyHtml(),
  recs: id => recsHtml(id),
  annualPayouts: () => annualPayoutsHtml(),
  accounts: () => accountsHtml(),
  constructionDemand: () => constructionDemandHtml(),
  residence: () => residenceHtml(),
  capitalPolicy: () => capitalPolicyHtml(),
  countries: () => countriesHtml(),
  marketFiles: () => marketFilesHtml(),
  transit: () => transitHtml(),
  merchants: () => merchantsHtml(),
  domesticPrices: () => domesticPricesHtml(),
  prospectTeam: () => prospectTeamHtml(),
  prospectCampaigns: () => prospectCampaignsHtml(),
  prospectStudies: () => prospectStudiesHtml(),
  deposits: () => depositsHtml(),
  fishBanks: () => fishBanksHtml(),
  merchantsArchive: () => { const L = (state.archive || {}).merchants || []; return '<h3>Commerçants sortis</h3>' + (L.length ? '<table class="grid"><tr><th>Date</th><th>Commerçant</th><th>Spécialité</th><th>Installé le</th><th>Issue</th></tr>' + L.map(x => `<tr><td>${shortDate(x.archivedDay)}</td><td>${x.name}</td><td>${MERCHANTS.specialtyNames[x.specialty]}</td><td>${shortDate(x.since)}</td><td>${x.outcome}</td></tr>`).join('') + '</table>' : note('Aucun.')); },
  holdings: () => holdingsHtml(),
  holdingsFriches: () => holdingsFrichesHtml(),
  archiveOffers: () => archivedOffersHtml() || '<h3>Archive des offres</h3>' + note('Aucune offre archivée.'),
  archiveMissions: () => archivedMissionsHtml() || '<h3>Archive des missions</h3>' + note('Aucune mission revenue.'),
  customs: () => `<h3>Douane par produit</h3><table class="grid"><tr><th>Bien</th><th>Route la moins chère</th><th>Taux</th></tr>`
    + stockGoods().filter(g => !GOODS[g].exportOnly).map(g => { const b = bestRoute(g); return b ? `<tr><td>${GOODS[g].name}</td><td>${ROUTES[b.route].name}</td><td>${fmt(customsFor(b.route, g) * 100)} %</td></tr>` : ''; }).join('') + '</table>'
    + note('Un accord commercial avec baisse réciproque réduit la douane sur ses produits.'),
  // Directions : les sites qu'elles gèrent (publics et privés)
  dirSites: (id, k) => {
    const d = directionOf(k), sites = state.facilities.filter(f => d.sites.includes(f.type));
    const links = `<p>Production, consommation, échanges et stock de ses biens : ${button('goto', 'Bilan par bien', `data-id="economy" data-sec="Production et coûts" data-sub="Bilan par bien" data-gfilter="${k}" class="small"`)} · ventes et prix obtenus : ${goBtn('Ventes par produit', 'commerce', 'Marché intérieur', 'Ventes par produit')}</p>`;
    let html = `<h3>Sites</h3>`;
    if (!sites.length) return html + note('Aucun site.') + links;
    html += '<table class="grid"><tr><th>Site</th><th>Exploitant</th><th>Ouvriers</th><th>Production / mois</th><th>État</th></tr>';
    for (const f of sites) {
      const def = FACILITIES[f.type], firm = f.firm && firmById(f.firm);
      const who = firm ? firm.name : `<a href="#" data-action="open-enterprise" data-type="${f.type}">${ENTERPRISES[f.type].name}</a>`;
      const staff = Object.keys(def.max).map(q => `${fmtP(f.workers[q] || 0)}/${fmtP(maxOf(f, q))} ${q}`).join(' · ');
      const state_ = f.ruin ? '<span class="stamp">Friche</span>' : f.techIdle ? '<span class="stamp">Chômage technique</span>' : f.blockers.length ? blockStamp(f.blockers) : 'en activité';
      html += `<tr><td>${facilityName(f)}</td><td>${who}</td><td>${staff}</td><td>${f.lastOutput >= 0.005 ? qtyLabel(def.output, f.lastOutput * WEEKS_PER_MONTH) : '—'}</td><td>${state_}</td></tr>`;
    }
    return html + '</table>' + links;
  },
  // Directions : les chantiers de leurs sites, et de quoi en préparer de nouveaux
  dirProjects: (id, k) => {
    // La liste des chantiers vit aux Chantiers : ici, une ligne, un lien filtré sur la direction, et de quoi en préparer
    const d = directionOf(k), tpls = d.sites.map(facilityTemplate);
    const list = topProjects().filter(p => p.status !== 'done' && dirProjectMatch(p, d));
    const act = list.filter(p => p.status === 'active').length;
    let html = '<h3>Projets</h3><p>' + (list.length ? `${fmt(list.length)} chantier${list.length > 1 ? 's' : ''} (${fmt(act)} en cours). ` : 'Aucun chantier en cours. ')
      + goBtn('Voir aux Chantiers', 'construction', null, null, 'Projets', 'd:' + k) + '</p>';
    return html + `<p>${tpls.map(t => button('prepare', `Préparer : ${PROJECTS[t].name.toLowerCase()}`, `data-type="${t}"`)).join(' ')}</p>`;
  },
  dirResearch: (id, k) => { const d = directionOf(k); return nextStepsHtml(d.sites) + '<h3>Améliorations</h3>' + d.sites.map(techLadder).join(''); },
  // Travaux publics : la file unique des chantiers commandés par les ministères, dans l'ordre de priorité
  worksCap: () => worksCapHtml(),
  entCap: () => entCapHtml(),
  worksQueue: () => {
    const list = worksOrder(), sl = worksSlots(), running = list.filter(p => p.status === 'active').length;
    let html = `<h3>File des chantiers</h3><p><b>${fmt(running)}</b> en cours sur <b>${fmt(sl.n)}</b> à la fois <small>(techniciens : ${fmt(sl.techs)} · budget : ${fmt(sl.budget)} · équipes du corps de ${fmt(crewSize())} ouvriers : ${fmt(sl.crews)})</small></p>`;
    let rank = 0;
    if (!list.length) return html + note('Aucun chantier commandé.');
    html += '<table class="grid"><tr><th>Rang</th><th>Projet</th><th>Maître d’ouvrage</th><th>État</th><th>Avancement</th><th>ETA</th><th></th></tr>';
    list.forEach((p, i) => {
      html += `<tr><td>${i + 1}</td><td><a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a></td><td>${bureauName(p.ministry)}</td>`
        + `<td>${statusText(p)}${p.status === 'active' && !p.working && p.blockers[0] ? ' ' + blockStamp(p.blockers) : ''}${p.status === 'queued' ? `<br><small>démarre dès qu’une place se libère : rang n° ${fmt(++rank)}${running >= sl.n ? ` (${sl.why || 'toutes les places sont prises'})` : p.blockers && p.blockers[0] && !/file d’attente/.test(p.blockers[0]) ? ` (${p.blockers[0]})` : ''}</small>` : ''}</td>`
        + `<td>${p.status === 'active' ? bar(p.progress) : '—'}</td><td>${p.status === 'active' ? etaText(p) : '—'}</td>`
        + `<td>${button('prio-up', '↑', `data-id="${p.id}" title="Monter" ${i === 0 ? 'disabled' : ''}`)} ${button('prio-down', '↓', `data-id="${p.id}" title="Descendre" ${i === list.length - 1 ? 'disabled' : ''}`)}</td></tr>`;
    });
    return html + '</table>';
  },
  // Travaux publics : personnel administratif (permanent) et personnel de chantier (effectif maximal, renvoi, rappel)
  corps: () => {
    const o = MINISTRY_OPEX.works, fill = q => state.labor ? state.labor.fill[q] ?? 1 : 1;
    let html = '<h3>Personnel des Travaux publics</h3><table class="grid"><tr><th>Personnel</th><th>Qualif.</th><th>Effectif maximal</th><th>Inscrits</th><th>Au travail, payés</th><th>Sans chantier, sans salaire</th><th>Renvoyés rappelables</th></tr>';
    const fT = Math.floor((state.worksTechs || 0) * fill('T'));
    html += `<tr><td>Techniciens de chantier (permanents, un par chantier)</td><td>T</td><td><input type="number" min="0" step="1" value="${state.worksTechs || 0}" data-works-techs="1" class="small"></td><td>${fmt(fT)}</td><td>${fmt(fT)}</td><td>—</td><td>—</td></tr>`;
    for (const q in o.staff || {}) html += `<tr><td>Administratif (permanent)</td><td>${q}</td><td>${fmt(o.staff[q])}</td><td>${fmt(Math.floor(o.staff[q] * fill(q)))}</td><td>${fmt(Math.floor(o.staff[q] * fill(q)))}</td><td>—</td><td>—</td></tr>`;
    for (const q in state.corps) html += `<tr><td>Chantier</td><td>${q}</td><td><input type="number" min="0" step="1" ${isFinite(corpsCap(q)) ? `max="${corpsCap(q)}"` : ''} value="${Math.min(state.corps[q], corpsCap(q))}" data-corps="${q}" class="small">${isFinite(corpsCap(q)) ? ` <small>plafond ${fmt(corpsCap(q))} tant que les Travaux publics sont un portefeuille</small>` : ''}</td>`
      + `<td>${fmtP(corpsHired(q))}</td><td>${fmtP(corpsAtWork(q))}</td><td>${corpsIdle(q) >= 1 ? fmtP(corpsIdle(q)) : '—'}</td><td>${(state.corpsRecall || {})[q] >= 1 ? fmtP(state.corpsRecall[q]) : '—'}</td></tr>`;
    html += '</table>' + note('Le corps est payé au chantier : seuls les ouvriers qu’appellent les chantiers en cours touchent un salaire. Les autres restent inscrits, sans salaire, au chômage : un site, un commerçant, un chantier privé ou la recherche peuvent les embaucher, et il faudra recruter de nouveau. Les techniciens de chantier sont permanents.');
    if (state.corpsDismissed) html += `<p><span class="stamp">Personnel renvoyé</span> ${button('corps-recall', 'Rappeler le personnel de chantier')}</p>`;
    else html += `<p>${button('corps-dismiss', 'Renvoyer le personnel de chantier', corpsBusy() ? 'disabled title="Des chantiers sont en cours"' : '')}</p>`;
    // Le marché du travail a sa page : ici, ce qu'il reste à embaucher
    const L = laborMarket(), vac = QS.reduce((t, q) => t + (L[q].vacant || 0), 0);
    html += `<p>Actifs libres : ${['N', 'Q', 'T'].map(q => `${fmtP(L[q].free)} ${q}`).join(', ')} ; ${fmtP(vac)} poste${vac >= 2 ? 's' : ''} vacant${vac >= 2 ? 's' : ''} dans le pays. ${laborLink('Emploi')}</p>`;
    return html;
  },
  // Commerce : licences d'importation demandées par les entreprises et les commerçants
  licenses: () => {
    const L = state.licenses || [], pending = L.filter(l => l.status === 'pending');
    let html = '<h3>Demandes en attente</h3>';
    html += pending.length ? '<table class="grid"><tr><th>Demandeur</th><th>Produit</th><th>Volume</th><th>Couverture</th><th>Valeur (sortie d’or)</th><th>Dans le pays</th><th>Décision</th></tr>'
      + pending.map(l => `<tr><td>${l.name}</td><td>${GOODS[l.good].name}</td><td>${cargo(l.good, l.qty)}</td><td>${fmt(l.months)} mois</td><td>${fmt(importQuote(l.good, l.qty).cost)}</td><td>${licenseContext(l.good)}</td>`
        + `<td>${licenseButtons(l)}</td></tr>`).join('') + '</table>'
      : note('Aucune demande.');
    const done = L.filter(l => l.status !== 'pending').slice(0, 8);
    if (done.length) html += '<h3>Décisions récentes</h3><table class="grid"><tr><th>Date</th><th>Demandeur</th><th>Produit</th><th>Accordé</th><th>Suite</th></tr>'
      + done.map(l => `<tr><td>${shortDate(l.decidedDay ?? l.day)}</td><td>${l.name}</td><td>${GOODS[l.good].name}</td><td>${l.status === 'refused' ? '<span class="warn">refusé</span>' : `${cargo(l.good, l.granted)} <small>(${fmt((l.share ?? l.granted / Math.max(1, l.qty)) * 100)} % de ${cargo(l.good, l.qty)})</small>`}</td>`
        + `<td>${l.blocked ? `<span class="warn">${l.blocked}</span>` : l.toShip > 0.5 ? 'à importer' : state.ships.some(s => s.license === l.id) ? 'en mer' : l.status === 'refused' ? '—' : 'livré'}</td></tr>`).join('') + '</table>';
    return html;
  },
  // Courbe du chômage : taux total, dont chômage technique et corps sans chantier
  carts: () => {
    const T = state.snt, L = T && (T.lastWeek || { revenue: 0, wages: 0 });
    return '<h3>Charrettes par entrepôt</h3><table class="grid"><tr><th>Entrepôt</th><th>Charrettes</th><th>En service</th><th>Occupées</th><th>Capacité (t / sem.)</th><th>Saturation</th></tr>'
      + warehouses().map(w => { const used = (w.cartsUsed || 0) / Math.max(1, cartsInService(w));
        return `<tr><td>${w.name}</td><td>${w.id === state.port.depotId ? fmt(w.carts || 0) : `<input type="number" min="0" step="1" value="${w.carts || 0}" data-carts="${w.id}" class="small">`}</td><td>${fmt(cartsInService(w))}</td><td>${fmt(w.cartsUsed || 0)}</td><td>${fmt(cartCapacityWeek(w))}</td>`
          + `<td class="${w.blockedWeeks ? 'warn' : ''}">${fmt(used * 100)} %${w.blockedWeeks ? ` · saturé depuis ${fmt(w.blockedWeeks)} sem.` : ''}</td></tr>`; }).join('') + '</table>'
      + (T ? `<p>${NATIONAL_TRANSPORT.name} : trésorerie ${fmt(T.cash)}, marge ${fmtSigned((L.revenue - L.wages) * WEEKS_PER_MONTH)} / mois, ${fmt(T.busyCarts || 0)} charrettes en route sur ${fmt(totalCarts())}. ${button('open-enterprise', 'Fiche de la Société', 'data-type="snt"')}</p>` : '')
      + note('Surfaces : hors piste ~12 km par jour et 0,5 t par charrette ; piste ~20 km et 1 t ; route empierrée ~27 km et 1,5 t. La Société achète des charrettes quand un entrepôt est saturé et que sa caisse le permet.');
  },
  roads: () => {
    const roads = topProjects().filter(p => p.type === 'road');
    let html = `<h3>Routes</h3><p>${fmt(state.cells.filter(c => c.road && !c.paved).length * MAP.cellKm)} km de piste · ${fmt(pavedKm())} km de route empierrée (cantonniers : ${fmt(pavedKm() * ROAD.pavedUpkeepPerKmMonth)} par mois)</p>`;
    html += roads.length ? projectList(roads) : note('Aucune route. On la lance depuis « Chantiers », entre deux entrepôts, bourgs ou l’avant-poste.');
    return html + button('prepare', 'Préparer une route', 'data-type="road"');
  },
  camps: () => {
    const list = state.projects.filter(p => p.camp && p.camp.status !== 'dismantled' && !p.private);
    return '<h3>Camps</h3>' + (list.length ? '<table class="grid"><tr><th>Chantier</th><th>Case</th><th>État</th><th>Occupants</th></tr>'
      + list.map(p => `<tr><td>${p.name}</td><td>${cellName(p)}</td><td>${{ active: 'en service', pending: 'sort à décider', hamlet: 'laissé (hameau)' }[p.camp.status]}</td><td>${fmtP(p.camp.occupants || 0)}</td></tr>`).join('') + '</table>' : note('Aucun camp.'))
      + note(`Un camp laissé coûte ${fmt(CAMP.upkeepPerPlaceMonth)} par place et par mois tant qu’il n’est pas un bourg.`);
  },
  empOverview: () => empOverviewHtml(),
  empSkills: () => empSkillsHtml(),
  empEmployers: () => empEmployersHtml(),
  empSectors: () => empSectorsHtml(),
  goodsBalance: () => goodsBalanceHtml(),
  costStructure: () => costStructureHtml(),
  gdp: () => gdpHtml(),
  series: (id, i) => seriesHtml(+i),
  offices: () => '<h3>Bureaux et couverture</h3><table class="grid"><tr><th>Bureau</th><th>Case</th><th>Ministère</th><th>Coût / mois</th></tr>'
    + state.offices.map(o => `<tr><td>${OFFICE_TYPES[o.type].name}</td><td>${cellName(o)}</td><td>${bureauName(OFFICE_TYPES[o.type].ministry)}</td><td>${fmt(OFFICE_TYPES[o.type].opexMonth)}</td></tr>`).join('') + '</table>'
    + `<p>Couverture du territoire : ${fmt(coverageShare() * 100)} % ; population administrée : ${fmt(adminShare() * 100)} %.</p>`,
  police: () => {
    const posts = state.offices.filter(o => o.type === 'police');
    const unadmin = state.cells.filter(c => c.pop > 0 && c.coverage <= 0.5);
    return '<h3>Police</h3>' + (posts.length ? '<ul class="list">' + posts.map(o => `<li>Poste de police en ${cellName(o)}</li>`).join('') + '</ul>' : note('Aucun poste.'))
      + '<h3>Lieux habités hors administration</h3>' + (unadmin.length ? '<ul class="list">' + unadmin.map(c => `<li>${cellName(c)} : ${fmtP(c.pop)} habitants${c.hamlet ? ' (hameau)' : ''}</li>`).join('') + '</ul>' : note('Aucun.'));
  },
  stateContracts: () => stateContractsHtml(),
  researchNext: () => nextStepsHtml([...new Set(Object.values(TECHS).map(T => T.type))]) + (hqBuilt('research') ? `<p>${researchStaffText()}</p>` : note(`Programmes impossibles tant que le ${PROJECTS.hqResearch.name.toLowerCase()} n’est pas bâti ; la pratique continue.`)),
  researchDir: (id, k) => { const d = directionOf(k); return `<h3>${d.name}</h3>` + d.sites.map(techLadder).join(''); },
  // Recherche : pas d'arbre, une échelle par type de site ; en tête, la prochaine marche de chaque filière
  researchAll: () => {
    const types = [...new Set(Object.values(TECHS).map(T => T.type))];
    let html = nextStepsHtml(types);
    if (!hqBuilt('research')) html += note(`Programmes impossibles tant que le ${PROJECTS.hqResearch.name.toLowerCase()} n’est pas bâti ; la pratique continue.`);
    for (const m of [...new Set(types.map(t => PROJECTS[facilityTemplate(t)].ministry))]) {
      html += `<h3>${bureauName(m)}</h3>` + types.filter(t => PROJECTS[facilityTemplate(t)].ministry === m).map(techLadder).join('');
    }
    return html;
  },
  transport: () => transportHtml(),
  // Gouverneur (sans Relations extérieures) : une mission de prospection libre à la fois, n'importe où
  govMission: () => {
    const busy = state.missions[0];
    let html = '<h3>Mission de prospection</h3>';
    if (busy) return html + `<p>Mission en cours vers <b>${MARKETS[busy.country].name}</b>, partie le ${shortDate(busy.startDay)}, retour le ${shortDate(busy.endDay)} (${fmt(busy.spent)} dépensés). Une seule à la fois.</p>`;
    const c = MISSIONS[ui.mission.country] ? ui.mission.country : Object.keys(MISSIONS)[0];
    html += `<div class="form">Destination <select data-mission="country">${Object.keys(MISSIONS).map(k => `<option value="${k}" ${k === c ? 'selected' : ''}>${MARKETS[k].name}</option>`).join('')}</select> `
      + `<small>${fmt(MISSIONS[c].months[0])} à ${fmt(MISSIONS[c].months[1])} mois · ${fmt(MISSIONS[c].cost[0])} à ${fmt(MISSIONS[c].cost[1])}</small> `
      + button('gov-mission', 'Envoyer la mission', `data-country="${c}"`) + '</div>';
    return html + '<p>Prospection libre : l’envoyé rapporte une à trois offres choisies par le pays.</p>';
  },
  // Intérieur : les districts, leur chef, et la population enregistrée à l'état civil
  districts: () => {
    const D = state.districts || [], pop = totalPopulation(), reg = registeredPop();
    let html = `<h3>Districts</h3><p>Un bourg (ou la capitale) de ${fmt(DISTRICT.minPop)} habitants devient un district : il tient les cases à ${fmt(DISTRICT.radius)} cases autour de lui (${fmt(DISTRICT.radius * MAP.cellKm)} km).</p>`;
    html += D.length ? '<table class="grid"><tr><th>District</th><th>Siège</th><th>Depuis</th><th>Habitants</th><th>Bourgs</th><th>Gouverneur</th></tr>'
      + D.map(d => {
        const cells = state.cells.filter(c => districtOf(c) === d);
        return `<tr><td>${d.name}</td><td>${cellName(d)}</td><td>${shortDate(d.day)}</td><td>${fmt(cells.reduce((t, c) => t + c.pop, 0))}</td><td>${fmt(state.towns.filter(t => districtOf(cellAt(t.x, t.y)) === d).length)}</td><td>${d.chief.name}, ${fmt(d.chief.age)} ans, ${d.chief.ethnicity}</td></tr>`;
      }).join('') + '</table>' : '<p>Aucun district pour l’instant.</p>';
    html += `<h3>État civil</h3><p>Population enregistrée : <b>${fmtP(reg)}</b> sur ${fmtP(pop)} (${fmt(pop ? reg / pop * 100 : 0)} %), à ${fmt(OFFICE_TYPES.civil.registerCells * MAP.cellKm)} km d’un bureau de l’état civil.</p>`;
    return html;
  },
  loans: () => {
    const loans = state.loans || [];
    return '<h3>Prêts bilatéraux</h3>' + (loans.length ? '<table class="grid"><tr><th>Prêteur</th><th>Encours</th><th>Mensualité</th><th>État</th></tr>'
      + loans.map(l => `<tr><td>${MARKETS[l.lender].name}</td><td>${fmt(l.principal)}</td><td>${fmt(l.monthly)}</td><td>${l.defaulted ? '<span class="warn">défaut</span>' : l.monthsLeft <= 0 ? 'remboursé' : l.late ? `<span class="warn">${fmt(l.late)} mois de retard</span>` : 'à jour'}</td></tr>`).join('') + '</table>' : note('Aucun prêt.'));
  },
  relations: () => '<h3>Relations par pays</h3><table class="grid"><tr><th>Pays</th><th>Relation</th><th>Accord</th><th>Contrats</th><th>Prêts</th></tr>'
    + Object.keys(MARKETS).map(c => `<tr><td>${MARKETS[c].name} <small>(${MARKETS[c].role})</small></td><td>${bar((state.relations[c] ?? 50) / 100, fmt(state.relations[c] ?? 50))}</td>`
      + `<td>${activeAgreements().some(a => a.country === c) ? 'oui' : '—'}</td><td>${fmt(state.contracts.filter(x => x.partner === c).length)}</td><td>${fmt((state.loans || []).filter(l => l.lender === c && !l.defaulted && l.monthsLeft > 0).length)}</td></tr>`).join('') + '</table>',
};
// Un lien vers la page où l'information vit (une information, une page ; ailleurs, une ligne et ce lien)
const goBtn = (label, id, sec, sub, page, filter) => button('goto', label, Object.entries({ id, sec, sub, page, filter })
  .filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ') + ' class="small"');
// La page du marché du travail (où qu'elle vive)
const laborLink = label => goBtn(label, 'economy', 'Emploi', 'Par compétence');
// Budget d'un ministère, dans son Résumé : le fonctionnement se règle aux Finances, les chantiers se suivent aux Chantiers
function totalsHtml(id) {
  const projs = topProjects().filter(p => p.ministry === id && !selfBuilt(p));
  const active = projs.filter(p => p.status === 'active');
  const spent = projs.reduce((t, p) => t + (p.type === 'road' ? p.segments.reduce((u, x) => u + projectById(x).spent, 0) : p.spent), 0);
  const need = opexNeed(id);
  return `<h3>Budget du ministère</h3><table>`
    + row('Fonctionnement', need ? `${fmt(opexRunning(id))} / mois pour un besoin de ${fmt(need)} (${fmt(funded(id) * 100)} %) ${goBtn('Régler aux Finances', 'finance', 'Budget', 'Fonctionnement')}` : 'aucun service à financer')
    + (id === 'works' ? row('Personnel de chantier (en capital)', `${fmt(worksStaffPaid())} / mois`) : '')
    + row('Chantiers portés', projs.length ? `${fmt(active.length)} en cours ; ${fmt(spent)} engagés sur ${fmt(projs.reduce((t, p) => t + projectPlan(p).total, 0))} prévus ${goBtn('Voir aux Chantiers', 'construction', null, null, 'Projets', 'm:' + id)}` : 'aucun')
    + '</table>';
}
// Une page de secrétariat : les éléments rangés là, côte à côte
function secretariatPage(id, name, parts, all, general = name === 'Secrétariat général', title = name) {
  const v = viewOf(id);
  const out = [];
  for (const part of parts) {
    if (part === '@kpis') { out.push(`<div class="sec-wide">${ministryHeader(id)}${v.head}</div>`); continue; }
    if (part === '@dossiers') {
      const mine = visibleDossiers(id).filter(d => general || DOSSIER_SEC[d.type] === name);
      if (mine.length) out.push(`<div class="sec-wide">${dossiersHtml(id, mine)}</div>`);
      continue;
    }
    if (part === '@totals') { out.push(`<div>${totalsHtml(id)}</div>`); continue; }
    if (part === '@opex') { out.push(`<div class="sec-wide"><h3>Fonctionnement (OPEX)</h3>${opexHtml(id)}</div>`); continue; }
    if (part === '@capex') { out.push(`<div class="sec-wide"><h3>Chantiers portés (CAPEX)</h3>${capexHtml(id)}</div>`); continue; }
    if (part === '@reforms') { if (BUREAU_REFORMS[id]) out.push(`<div class="sec-wide">${BUREAU_REFORMS[id]()}</div>`); continue; }
    if (part.startsWith('@fn:')) { const [fn, ...arg] = part.slice(4).split(':'); out.push(`<div${WIDE_FN.has(fn) ? ' class="sec-wide"' : ''}>${SEC_FN[fn](id, arg.join(':'))}</div>`); continue; }
    if (part === '@watch') { out.push(`<div class="sec-wide">${watchHtml(id)}</div>`); continue; }
    const [src, title] = part.includes(':') ? part.split(/:(.+)/) : [id, part];
    const sec = viewOf(src).sections.get(title);
    if (sec) out.push(`<div class="${/table class="grid"/.test(sec) ? 'sec-wide' : ''}">${sec}</div>`);
  }
  // Secrétariat général : tout ce que la vue contient et qui n'est rangé nulle part
  if (general) {
    // rangé ici, ou dans le secrétariat d'un autre ministère (« bureau:titre »)
    const partsOf = x => x.flatMap(e => dirPages(e).flatMap(([, p]) => p));
    const placed = new Set([...partsOf(SECRETARIATS[id]), ...Object.values(SECRETARIATS).flatMap(partsOf).filter(t => t.startsWith(id + ':')).map(t => t.slice(id.length + 1))]);
    for (const [t, sec] of v.sections) if (!placed.has(t)) out.push(`<div>${sec}</div>`);
  }
  return `<section class="sec-page${all ? ' all' : ''}">${all ? `<h2 class="sec-title">${title}</h2>` : ''}<div class="sec-grid">${out.join('') || note('Rien pour l’instant.')}</div></section>`;
}
function ministryHtml(host) {
  for (const k in viewCache) delete viewCache[k];
  // Grand ministère fusionné : ses portefeuilles (le sien, puis ceux des ministères sans siège qu'il porte), chacun avec ses pages
  const ports = portfoliosOf(host);
  ui.portfolio = ui.portfolio || {};
  const id = ports.includes(ui.portfolio[host]) ? ui.portfolio[host] : host;
  const b = BUREAUS.find(x => x.id === host), secs = SECRETARIATS[id];
  const cur = secs.find(([n]) => n === ui.secs[id]) ? ui.secs[id] : secs[0][0];
  const n = ports.reduce((t, p) => t + visibleDossiers(p).length, 0);
  const portTabs = ports.length > 1 ? `<nav class="portfolios"><span>Portefeuilles</span>${ports.map(p => { const k = visibleDossiers(p).length + (p === 'commerce' || (p === host && host === 'commerce') ? licPending().length : 0);
    return `<button data-action="open-portfolio" data-id="${host}" data-pid="${p}" class="${p === id ? 'active' : ''}">${bureauName(p)}${k ? ` <span class="badge">${fmt(k)}</span>` : ''}</button>`; }).join('')}`
    + `<small>${fmt(ports.length)} portefeuilles : efficacité ${fmt(overload(host) * 100)} %. Bâtir un siège en détache un.</small></nav>` : '';
  let portNote = '';
  if (id !== host) {
    const type = hqType(id), p = topProjects().find(x => x.type === type);
    portNote = `<p class="portfolio-note">${hqStatus(id)}${BLOCKED_WITHOUT_HQ[id] ? ` <b>Bloqué sans siège :</b> ${BLOCKED_WITHOUT_HQ[id]}.` : ''} `
      + (p ? `${PROJECTS[type].name} : <a href="#" data-action="open-project" data-id="${p.id}">${statusText(p)}</a>` : button('prepare', `Préparer : ${PROJECTS[type].name.toLowerCase()}`, `data-type="${type}"`)) + '</p>';
  }
  const tabs = secs.map(([name]) => {
    const k = visibleDossiers(id).filter(d => DOSSIER_SEC[d.type] === name).length + (name === 'Licences d’importation' ? licPending().length : 0);
    return `<button data-action="open-sec" data-id="${id}" data-sec="${name}" class="${name === cur ? 'active' : ''}">${name}${k ? ` <span class="badge">${fmt(k)}</span>` : ''}</button>`;
  }).join('');
  // Seconde rangée : les pages de la direction ouverte (s'il y en a plusieurs)
  const pages = dirPages(secs.find(([x]) => x === cur));
  const subKey = id + '|' + cur;
  const page = pages.find(([x]) => x === (ui.subs || {})[subKey]) || pages[0];
  const pageTitle = (dir, pg, list) => list.length > 1 ? `${dir} › ${pg}` : dir;
  const subTabs = pages.length > 1 ? `<nav class="sub-tabs">${pages.map(([pn]) => `<button data-action="open-sub" data-key="${subKey}" data-sub="${pn}" class="${pn === page[0] ? 'active' : ''}">${pn}</button>`).join('')}</nav>` : '';
  const body = ui.fullscreen
    ? secs.flatMap(e => dirPages(e).map(([pn, parts], i, list) => secretariatPage(id, e[0], parts, true, e[0] === 'Secrétariat général' && i === 0, pageTitle(e[0], pn, list)))).join('')
    : secretariatPage(id, cur, page[1], false, cur === 'Secrétariat général' && page === pages[0]);
  return `
    <div class="bureau-head">
      <h2>${b.name}</h2><span class="sub">Ministère · ${b.role}</span>
      ${n ? `<span class="badge">${fmt(n)} dossier${n > 1 ? 's' : ''}</span>` : ''}
      ${ui.fullscreen ? button('fullscreen', 'Retour à la carte') : button('fullscreen', 'Tout voir', 'title="Le portefeuille en plein écran, tous les secrétariats"')}
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>${portTabs}${portNote}
    <div class="bureau-body binder">${ui.fullscreen ? '' : `<nav class="sec-tabs">${tabs}</nav>${subTabs}`}<div class="sec-content">${body}</div></div>`;
}

function bureauHtml(id) {
  if (id === 'construction') return constructionHtml();
  if (SECRETARIATS[id]) return ministryHtml(id);
  const b = BUREAUS.find(x => x.id === id);
  // Une institution : un dossier dont chaque section est une page (pas d'OPEX ni de CAPEX propres)
  const tabs = b.group === 'Institutions' ? '' : BUREAU_TABS.map((t, i) =>
    `<button data-action="tab" data-tab="${i}" ${i === 3 && !BUREAU_REFORMS[id] ? 'disabled title="Pas de réforme dans le prototype"' : ''} class="${i === ui.tab ? 'active' : ''}">${t}</button>`).join('');
  if (b.group === 'Institutions') ui.tab = 0;
  const n = visibleDossiers(id === 'governor' ? null : id).length;
  return `
    <div class="bureau-head">
      <h2>${b.name}</h2><span class="sub">${b.group === 'Institutions' ? 'Institution' : 'Ministère'} · ${b.role}</span>
      ${tabs ? `<div class="tabs">${tabs}</div>` : ''}
      ${n ? `<span class="badge">${fmt(n)} dossier${n > 1 ? 's' : ''}</span>` : ''}
      ${ui.fullscreen ? button('fullscreen', 'Retour à la carte') : button('fullscreen', 'Tout voir', 'title="Ouvrir le bureau en plein écran, toutes les pages à la fois"')}
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">${bureauTabHtml(id, ui.tab)}</div>`;
}

// Un seul gabarit pour tous les bureaux : chaque bureau n'apporte que ses données.
// Résumé exécutif = en-tête commun (indicateurs, dossiers) + vue propre au bureau.
// Le Conseil, comme annuaire : toutes les personnalités du pays, une petite fiche chacune (sans visage pour l'instant)
function councilHtml() {
  const list = personalities();
  let html = '';
  for (const g of ['Gouvernement', 'Directeurs', 'Chefs de district', 'Entreprises publiques', 'Sociétés privées', 'Négociants']) {
    const xs = list.filter(x => x.group === g);
    if (!xs.length) continue;
    html += `<h3>${g}</h3><div class="people">` + xs.map(({ role, L }) => `<div class="person"><b>${L.name}</b><span class="role">${role}</span><br>`
      + `${L.ethnicity} · ${fmt(L.age)} ans · compétence ${'●'.repeat(L.competence)}${'○'.repeat(5 - L.competence)}<br>`
      + `fortune ${fmt(L.fortune)} · <span class="kw" title="Axe étatisme ↔ anarchisme : ${fmtSigned(L.politics)}">${politicsText(L.politics)}</span>${recordLine(L)}</div>`).join('') + '</div>';
  }
  return html;
}
const BUREAU_VIEWS = {
  council: councilHtml,
  governor: governorSummary,
  commission: commissionSummary,
  finance: financeSummary,
  economy: economySummary,
  commerce: commerceSummary,
  transport: transportSummary,
  holdings: holdingsSummary,
  industry: industrySummary,
  mines: minesSummary,
  works: worksSummary,
  interior: interiorSummary,
  foreign: foreignSummary,
  research: researchSummary,
  health: healthSummary,
};
const BUREAU_REFORMS = { interior: immigrationReforms };
const isMinistry = id => BUREAUS.find(b => b.id === id).group === 'Ministères';

function bureauTabHtml(id, tab) {
  if (tab === 0) {
    const view = BUREAU_VIEWS[id];
    return (isMinistry(id) ? ministryHeader(id) + dossiersHtml(id) : '') + (view ? view() : note('Ce bureau n’a pas encore d’activité.'));
  }
  if (tab === 1) return opexHtml(id);
  if (tab === 2) return capexHtml(id);
  return BUREAU_REFORMS[id] ? BUREAU_REFORMS[id]() : note('Pas de réforme dans le prototype.');
}

// En-tête commun des ministères : loyauté, budget, chantiers, dossiers
function ministryHeader(id) {
  const hq = hqStatus(id);
  const head = ministryHeader_(id);
  return hq ? head + `<p class="${hqBuilt(id) ? 'note' : 'warn'}">${hq}</p>` : head;
}
function ministryHeader_(id) {
  const loyal = loyaltyOf(id);
  const need = opexNeed(id);
  const items = [
    ['Loyauté', fmt(loyal), loyal < LOYALTY.warnBelow ? 'neg' : ''],
    ['Fonctionnement', need ? `${fmt(opexRunning(id))} / mois (${fmt(funded(id) * 100)} %)` : 'aucun service', need && funded(id) < 1 ? 'neg' : ''],
    ...(id === 'works' && worksStaffPaid() ? [['Personnel de chantier (en capital)', `${fmt(worksStaffPaid())} / mois`]] : []),
    ['Chantiers', fmt(topProjects().filter(p => p.ministry === id && p.status === 'active').length)],
  ];
  const held = heldProjects().filter(p => p.ministry === id).length;
  if (held) items.push(['Suspendus : fonds', fmt(held), 'neg']);
  if (id === 'works') { const W = worksCapState(), cap = W.cap || worksCapAmount(); items.push([`Plafond ${W.year}`, `${fmt(W.spent)} / ${fmt(cap)}`, W.spent >= cap ? 'neg' : '']); }
  if (id === 'holdings') { const E = entCapState(), cap = E.cap || entCapAmount(); items.push([`Robinet ${E.year}`, `${fmt(E.spent)} / ${fmt(cap)}`, E.spent >= cap ? 'neg' : '']); }
  return kpis(items);
}

// Dossiers en attente : coût, délai, effet, conséquence du refus ; accepter, reporter, refuser
function dossiersHtml(ministry, only = null) {
  const list = only || visibleDossiers(ministry);
  if (!list.length) return ministry ? '' : note('Aucun dossier en attente.');
  return '<p class="dossiers-title">Dossiers en attente</p><div class="dossiers">' + list.map(d => `
    <div class="dossier">
      <b>${d.title}</b> <small>· ${bureauName(d.ministry)} · ${shortDate(d.day)}</small>
      <p>${d.text}</p>
      <table>
        ${row('Proposition', d.effect)}
        ${row('Coût', d.cost ? fmt(d.cost) : 'aucun')}
        ${row('Délai', d.delay)}
        ${row(d.noPenalty ? 'Autre choix' : 'Si refus', d.refusal + (Object.keys(d.groups || {}).length ? ` Mécontentement : ${Object.entries(d.groups).map(([g, v]) => `${GROUPS[g].toLowerCase()} +${fmt(v)}`).join(', ')}.` : '') + (d.noPenalty ? '' : ` Loyauté du ministère −${fmt(LOYALTY.refuse)}.`))}
      </table>
      <p>${button('dossier-accept', d.acceptLabel || 'Accepter', `data-id="${d.id}"`)} ${button('dossier-postpone', `Reporter (${fmt(DOSSIER.postponeWeeks)} sem.)`, `data-id="${d.id}"`)} ${button('dossier-refuse', d.refuseLabel || 'Refuser', `data-id="${d.id}"`)}${SECRETARIATS[d.ministry] ? ' ' + button('open-sec', `Ouvrir : ${bureauName(d.ministry)} › ${DOSSIER_SEC[d.type] || 'Secrétariat général'}`, `data-id="${d.ministry}" data-sec="${DOSSIER_SEC[d.type] || 'Secrétariat général'}"`) : ''}</p>
    </div>`).join('') + '</div>';
}

// OPEX : besoin, alloué (curseur), consommé, effet du financement
function opexLine(id) {
  const o = MINISTRY_OPEX[id];
  const need = opexNeed(id);
  const share = budgetShare(id);
  let detail = '';
  if (o.staff) detail = Object.entries(o.staff).map(([q, n]) => `${fmt(n)} ${q}`).join(', ');
  if (o.corps) detail += '<br>personnel de chantier : ' + Object.keys(state.corps).map(q => `${fmtP(corpsAtWork(q))} ${q} au travail sur ${fmtP(corpsHired(q))} inscrits`).join(', ') + `, ${fmtP(state.worksTechs || 0)} T` + (state.corpsDismissed ? ' (renvoyé)' : '') + ` ; compté en capital (${fmt(worksStaffPaid())} / mois), pas au fonctionnement`;
  if (o.offices) detail = state.offices.filter(x => OFFICE_TYPES[x.type].ministry === id).map(x => `${OFFICE_TYPES[x.type].name} (${cellName(x)})`).join(', ');
  if (o.carts) detail = `${fmt(totalCarts())} charretiers, rattachés aux entrepôts`;
  if (o.fishGuards) { const n = fxA('fishQuota') > 0 ? fishedCells().length : 0; detail = n ? `${fmtP(n)} garde${n > 1 ? 's' : ''}-pêche (Q), un par case qui pêche` : 'aucun : pas de quotas de pêche'; }
  if (o.diplomats) detail = `${fmtP(state.diplomats)} envoyé${state.diplomats > 1 ? 's' : ''} (D) ${button('recruit-diplomat', 'Recruter un envoyé')}`;
  if (o.immigration && immigrationOpen()) detail += `, bureau de l’immigration${contractPremiumMonth() ? ` et supplément des contractuels (${fmt(contractPremiumMonth())})` : ''}`;
  // Postes vacants du ministère
  const posts = (state.labor && state.labor.posts[id]) || {};
  const vac = Object.keys(posts).filter(q => state.labor.fill[q] < 1).map(q => `${fmtP(posts[q] * (1 - state.labor.fill[q]))} ${q}`);
  if (vac.length) detail += `<br><span class="warn">Postes vacants : ${vac.join(', ')} (service à ${fmt(staffed(id) * 100)} %)</span>`;
  const effect = id === 'commerce' ? `${fmt(cartsInService())} / ${fmt(totalCarts())} charrettes` : `${fmt(efficiency(id) * 100)} %`;
  return `<tr>
    <td><b>${bureauName(id)}</b><br><small>${o.label} : ${detail}</small></td>
    <td>${fmt(need)}</td>
    <td><input type="range" min="0" max="${BUDGET.maxShare * 100}" step="5" value="${Math.round(share * 100)}" data-budget="${id}"> <span>${fmt(share * 100)} %</span><br><small>${fmt(need * share)} / mois</small></td>
    <td>${fmt(opexConsumed(id))}</td>
    <td>${o.effect} : ${effect}</td></tr>`;
}

function opexHtml(id) {
  const ids = id === 'finance' ? Object.keys(MINISTRY_OPEX) : MINISTRY_OPEX[id] ? [id] : [];
  if (!ids.length) return note('Ce bureau n’a pas encore de service à faire fonctionner : rien à financer.');
  let html = '<table class="grid opex"><tr><th>Service</th><th>Besoin / mois</th><th>Alloué</th><th>Consommé</th><th>Effet</th></tr>';
  html += ids.map(opexLine).join('');
  if (ids.length > 1) {
    const need = ids.reduce((s, x) => s + opexNeed(x), 0), used = ids.reduce((s, x) => s + opexConsumed(x), 0);
    html += `<tr><td><b>Total</b></td><td><b>${fmt(need)}</b></td><td></td><td><b>${fmt(used)}</b></td><td></td></tr>`;
  }
  html += '</table>';
  html += note(`Au-delà de 100 %, le surplus n’est pas dépensé. Sous ${fmt(BUDGET.underfundedBelow * 100)} %, la loyauté du ministère baisse chaque semaine.`);
  return html;
}

// CAPEX : projets du bureau, coûts prévus face aux engagés (Finances : tous les projets)
function capexHtml(id) {
  const list = topProjects().filter(p => !selfBuilt(p) && (id === 'finance' || p.ministry === id));
  if (!list.length) return note('Aucun projet porté par ce bureau pour l’instant.') + button('open-bureau', 'Lancer un projet : Chantiers', 'data-id="construction"');
  let html = '<table class="grid"><tr><th>Projet</th><th>Ministère</th><th>État</th><th>Avancement</th><th>ETA</th><th>Prévu</th><th>Engagé</th></tr>';
  for (const p of list) {
    const spent = p.type === 'road' ? p.segments.reduce((s, x) => s + projectById(x).spent, 0) : p.spent;
    html += `<tr><td><a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a></td><td>${bureauName(p.ministry)}</td><td>${statusText(p)}</td><td>${fmt(p.progress * 100)} %</td><td>${p.status === 'active' ? etaText(p) : ''}</td><td>${fmt(projectPlan(p).total)}</td><td>${fmt(spent)}</td></tr>`;
  }
  return html + '</table>';
}

// Gouverneur : vue d'ensemble, alertes, dossiers de tous les ministères
function kpis(items) {
  return '<div class="kpis">' + items.map(([l, v, cls]) => `<div><span>${l}</span><b class="${cls || ''}">${v}</b></div>`).join('') + '</div>';
}

// Missions urgentes : les bâtiments exigés par la commission (feuille de route de la tutelle) et les sièges des ministères
function urgentMissionsHtml() {
  const roadmapTypes = ROADMAP.map(r => r.project || hqType(r.ministry));
  const portfolioOf = id => ministryHost(id) === 'governor' ? 'du Gouverneur' : 'des ' + bureauName(ministryHost(id));
  const hqWhy = id => founded(id) ? `${id === 'governor' ? 'le Gouverneur' : 'le ministère ' + bureauName(id)} quitte ses bureaux de fortune (${fmt(hqFactor(id) * 100)} % de capacité aujourd’hui)`
    : `détache le ministère ${bureauName(id)} (aujourd’hui un portefeuille ${portfolioOf(id)})`;
  const items = [];
  for (const r of ROADMAP) {
    if (r.ministry) {
      // Siège d'un ministère : échéance en mois depuis le débarquement
      if (hqBuilt(r.ministry)) continue;
      const dueDay = Math.round(r.months * 30.44), left = dueDay - state.day;
      items.push({ type: hqType(r.ministry), why: `Exigé par la commission avant le ${shortDate(dueDay)} ; ${hqWhy(r.ministry)}`,
        stamp: left < 0 ? 'En retard' : left <= 61 ? 'Bientôt' : '', due: dueDay });
      continue;
    }
    if (state.offices.some(o => o.type === r.office)) continue;
    const late = mandateYear() > r.year, due = mandateYear() >= r.year;
    const m = Object.keys(MINISTRY_HQ.peripheral).find(k => MINISTRY_HQ.peripheral[k] === r.project);
    items.push({ type: r.project, why: `Exigé par la commission en ${START.year + r.year - 1}${m ? ` ; ouvre le ministère ${bureauName(m)}` : ''}`, stamp: late ? 'En retard' : due ? 'Cette année' : '', due: (r.year) * 365 });
  }
  items.sort((a, b) => a.due - b.due);
  for (const id of [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)]) {
    const type = hqType(id);
    if (hqBuilt(id) || roadmapTypes.includes(type)) continue;
    items.push({ type, why: hqWhy(id).replace(/^./, c => c.toUpperCase()), stamp: '' });
  }
  let html = '<h3>Missions urgentes</h3>';
  if (!items.length) return html + note('Tout est bâti.');
  html += '<table class="grid"><tr><th>Bâtiment</th><th>Pourquoi</th><th>État</th><th></th></tr>';
  for (const it of items) {
    const p = topProjects().find(x => x.type === it.type);
    const etat = !p ? 'à lancer' : p.status === 'active' ? `${bar(p.progress)} ${etaText(p)}` : statusText(p);
    const action = p ? `<a href="#" data-action="open-project" data-id="${p.id}">Fiche</a>` : button('prepare', 'Préparer', `data-type="${it.type}"`);
    html += `<tr><td><b>${PROJECTS[it.type].name}</b>${it.stamp ? ` <span class="stamp">${it.stamp}</span>` : ''}</td><td>${it.why}</td><td>${etat}</td><td>${action}</td></tr>`;
  }
  return html + '</table>';
}
// Une alerte : un lien qui mène là où l'on agit, et « masquer un mois »
function alertLink(a) {
  const g = a.go || {};
  const attrs = Object.entries({ id: g.id, sec: g.sec, sub: g.sub, page: g.page, good: g.good, qty: g.qty }).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
  return `<a href="#" data-action="${g.action || 'goto'}" ${attrs}>${a.text}</a>`;
}
// Recommandations des ministres : celles d'un portefeuille (ou toutes, chez le Gouverneur)
// Une recommandation en carte (même format que le catalogue des chantiers) : titre, ministre, résumé court.
// Un clic l'ouvre en grand, sur fond flou, avec le détail, les chiffres et les actions proposées.
function recCardHtml(r, full = false) {
  const head = `${r.status === 'new' ? '<span class="stamp blue">Nouveau</span> ' : ''}<b>${r.title}</b><br><small>${bureauName(r.ministry)} · ${r.author}${full ? `, compétence ${fmt(r.competence)}/5` : ''} · ${shortDate(r.day)}</small>`;
  const first = (r.text.match(/^.*?\.(\s|$)/) || [r.text])[0]; // la première phrase, au plus 160 signes
  const summary = first.length > 160 ? first.slice(0, 150).replace(/\s\S*$/, '') + '…' : first;
  const text = full ? `<p>${r.text}</p>` : `<p>${summary}</p>`;
  const foot = `${alertLink({ text: 'Y aller', go: r.go })} ${button('rec-done', 'Suivie', `data-id="${r.id}" data-outcome="suivie" class="small"`)} ${button('rec-done', 'Classer', `data-id="${r.id}" data-outcome="classée" class="small"`)}`;
  const card = catalogCard('rec:' + r.id, head, text, foot, full);
  return full ? card : card.replace('<div class="card">', `<div class="card" data-card-click="rec:${r.id}" title="Cliquer pour lire la recommandation en entier">`);
}
function recsHtml(ministry) {
  const all = ministry === null, R = (state.recs || []).filter(r => all || r.ministry === ministry);
  let html = `<h3>Recommandations${all ? ' des ministres' : ''}</h3>`;
  if (!R.length) return html + note('Aucune recommandation pour l’instant.');
  const unread = R.filter(r => r.status === 'new').length;
  if (unread) html += `<p>${button('rec-read', 'Tout marquer comme lu', all ? '' : `data-ministry="${ministry}"`)}</p>`;
  return html + '<div class="catalog recs">' + R.map(r => recCardHtml(r)).join('') + '</div>';
}
function alertsHtml() {
  const al = computeAlerts();
  let html = '<h3>Alertes</h3>';
  if (!al.length) return html + note('Aucune alerte : tout va bien, ou rien n’a encore été lancé.');
  for (let lv = 0; lv < ALERT_LEVELS.length; lv++) {
    const xs = al.filter(a => a.level === lv);
    if (!xs.length) continue;
    html += `<p class="alert-level"><span class="stamp${lv === 0 ? '' : lv === 1 ? ' amber' : ' blue'}">${ALERT_LEVELS[lv]}</span> ${fmt(xs.length)}</p><ul class="list alerts">`
      + xs.map(a => `<li>${alertLink(a)} ${button('mute-alert', 'Masquer un mois', `data-key="${esc(a.key)}" class="small"`)}</li>`).join('') + '</ul>';
  }
  return html;
}
// Décision sur une licence : tout accorder, une part au choix (case en %, 50 par défaut), ou refuser
const licenseButtons = l => `${button('license', 'Accorder', `data-id="${l.id}" data-share="1"`)} `
  + `<input type="text" inputmode="numeric" class="small" value="50" data-lic-pct="${l.id}" title="Part accordée, en %" aria-label="Part accordée, en %"> % `
  + `${button('license', 'Accorder ce %', `data-id="${l.id}" data-pct=""`)} ${button('license', 'Refuser', `data-id="${l.id}" data-share="0"`)}`;
// Pour juger une demande : ce que le pays a déjà en stock et ce qu'il produit par mois
function licenseContext(g) {
  const stock = nationalStock(g) + (state.merchants || []).reduce((t, x) => t + Math.max(0, x.stock[g] || 0), 0);
  const prod = goodMonth(g).prod;
  return `${cargo(g, stock)} en stock${prod >= 0.5 ? `, ${cargo(g, prod)} produits par mois` : ''}`;
}
// Les licences d'importation en attente (Commerce), à trancher aussi depuis le bureau du Gouverneur
function governorLicensesHtml() {
  const L = (state.licenses || []).filter(l => l.status === 'pending');
  if (!L.length) return '';
  const value = L.reduce((t, l) => t + importQuote(l.good, l.qty).cost, 0);
  return `<p><b>${fmt(L.length)} licence${L.length > 1 ? 's' : ''} d’importation en attente au Commerce</b> (${L.map(l => GOODS[l.good].name.toLowerCase()).filter((x, i, a) => a.indexOf(x) === i).join(', ')} ; ${fmt(value)} de sortie d’or). ${goBtn('Trancher au Commerce', 'commerce', 'Licences d’importation')}</p>`;
}
function governorSummary() {
  let html = alertsHtml();
  html += '<h3>Demandes des ministères</h3>' + dossiersHtml(null) + governorLicensesHtml();
  html += urgentMissionsHtml();
  html += annualPlanHtml();
  html += foundingStateHtml();
  html += recsHtml(null);
  // Sans Relations extérieures, une mission de prospection à la fois
  if (!ministryShown('foreign')) {
    delete viewCache.foreign;
    const v = viewOf('foreign').sections;
    html += SEC_FN.govMission() + (v.get('Offres rapportées par les missions') || '') + (v.get('Comptes rendus des missions') || '');
  }
  html += '<div class="cols"><div><h3>Mécontentement</h3>' + Object.keys(GROUPS).map(g => `<div class="meter"><span>${GROUPS[g]}</span>${bar(state.discontent[g] / 100, fmt(state.discontent[g]))}</div>`).join('')
    + '<h3>Loyauté des ministères</h3>' + Object.keys(MINISTRY_OPEX).filter(ministryShown).map(id => `<div class="meter"><span>${bureauName(id)}</span>${bar(loyaltyOf(id) / 100, fmt(loyaltyOf(id)))}</div>`).join('') + '</div></div>';
  return html + journalOfficielHtml() + annualReportsHtml();
}
// Fondation de l'État : chaque institution et ministère, sa fondation (faite ou prévue), son responsable, ses bureaux et sa capacité
function foundingStateHtml() {
  let html = '<h3>Fondation de l’État</h3><table class="grid"><tr><th>Institution</th><th>Fondation</th><th>Responsable</th><th>Bureaux</th><th>Capacité</th></tr>';
  for (const id of foundable()) {
    const F = (state.foundings || {})[id], when = foundingDayOf(id), L = ministerOf(id), host = ministryHost(id);
    const fond = F ? (F.done ? `fondé le ${shortDate(F.doneDay ?? F.day)}` : F.day > state.day ? `cérémonie le ${shortDate(F.day)}` : '<span class="stamp">Cérémonie à faire</span>') : when !== null ? `prévue le ${shortDate(when)}` : `à l’achèvement de ${PROJECTS[hqType(id)].name.toLowerCase()}`;
    const where = host ? `portefeuille ${host === 'governor' ? 'du Gouverneur' : 'des ' + bureauName(host)}` : hqBuilt(id) ? PROJECTS[hqType(id)].name : 'bureaux de fortune';
    html += `<tr><td>${id === 'governor' ? 'Gouverneur' : bureauName(id)}</td><td>${fond}</td><td>${F && F.done && L ? esc(L.name) + ` (${fmt(L.competence)}/5)` : '—'}</td><td>${where}</td><td>${Math.round(hqFactor(id) * 100)} %</td></tr>`;
  }
  return html + '</table>' + note(`Le Gouverneur, les Finances, l’Intérieur et les Travaux publics travaillent dès le débarquement, dans des bureaux de fortune (${fmt(FOUNDING.makeshift * 100)} % de capacité) ; leur cérémonie a lieu toutes les deux semaines. Les autres ministères sont fondés au rythme de la commission, ou à l’achèvement de leur bâtiment : avant, ils sont un portefeuille de leur hôte et ne dépensent rien. Un ministère fondé passe à pleine capacité quand son bâtiment est achevé ; la compétence du responsable joue ${fmt(FOUNDING.ministerEffect * 100)} % par point autour de 3, sans dépasser la pleine capacité.`);
}
// Journal officiel : chaque nomination et chaque choix fondateur (date, ministère, ministre, option), le plus récent d'abord
function journalOfficielHtml() {
  const J = state.journal || [];
  let html = '<h3>Journal officiel</h3>';
  if (!J.length) return html + note('Rien n’est encore inscrit.');
  return html + '<table class="grid"><tr><th>Date</th><th>Institution</th><th>Responsable</th><th>Objet</th><th>Décision</th></tr>'
    + J.slice().reverse().map(j => `<tr><td>${shortDate(j.day)}</td><td>${j.ministry === 'governor' ? 'Gouverneur' : bureauName(j.ministry)}</td><td>${esc(j.minister)}</td><td>${esc(j.what)}</td><td>${esc(j.option)}</td></tr>`).join('') + '</table>';
}
// Archives du Gouverneur : les rapports annuels (correctifs avant la v3, lot 5), consultables année par année
function annualReportsHtml() {
  const R = state.yearReports || { economy: [], enterprises: [] };
  let html = '<h3>Archives : rapports annuels</h3>';
  if (!R.economy.length) return html + note('Le premier rapport paraît au 1er janvier, au bilan de l’année close.');
  const years = R.economy.map(e => e.year), y = years.includes(ui.reportYear) ? ui.reportYear : years[0];
  html += `<p class="gdp-tabs">${years.map(v => `<button data-action="report-year" data-year="${v}" class="${v === y ? 'active' : ''}">${v}</button>`).join(' ')}</p>`;
  const E = R.economy.find(e => e.year === y), N = R.enterprises.find(e => e.year === y) || { list: [] };
  const pct = v => v === null || v === undefined ? '—' : fmtSigned(v * 100) + ' %';
  if (E.partial) html += note(`Rapport partiel : la partie a été chargée le ${shortDate(E.partial)} ; les comptes des entreprises et le PIB par vue ne partent que de ce jour.`);
  html += `<p class="dossiers-title">Économie et finances publiques : année ${y}</p><div class="cols"><div><table>`
    + row('PIB de l’année', fmt(E.gdp)) + row('Croissance sur l’année précédente', pct(E.growth)) + row('PIB par habitant', fmt(E.gdpPerHead)) + row('Population au 31 décembre', fmtP(E.pop))
    + row('Inflation sur 12 mois', E.inflation === null ? '—' : fmtSigned(E.inflation) + ' %') + row('Indice des prix (100 en 1860)', fmt(E.cpi))
    + row('Salaire d’un ouvrier N', fmt(E.wageN) + ' / mois') + row('Salaire réel (100 en 1860)', fmt(E.realWage))
    + row('Actifs', fmtP(E.actives)) + row('Salariés', fmtP(E.salaried)) + row('Indépendants', fmtP(E.indep)) + row('Chômeurs', fmtP(E.unemployed))
    + row('Chômage au 31 décembre', fmt(E.unemployment * 100) + ' %') + row('Chômage moyen de l’année', E.unempAvg === null ? '—' : fmt(E.unempAvg * 100) + ' %')
    + '</table></div><div><table>'
    + row('Recettes propres (impôts, douane, dividendes…)', fmt(E.own)) + row('Dotation de la commission', fmt(E.endowment)) + row('<b>Recettes</b>', `<b>${fmt(E.revenue)}</b>`)
    + row('Dépenses courantes', fmtSigned(-E.current)) + row('Dépenses en capital', fmtSigned(-E.capital))
    + (Math.abs(E.other) >= 1 ? row('Autres (remboursements, missions à l’étranger)', fmtSigned(-E.other)) : '') + row('<b>Dépenses</b>', `<b>${fmtSigned(-E.expenses)}</b>`)
    + row('Solde courant', fmtSigned(E.currentBalance)) + row('<b>Solde budgétaire</b>', `<b>${fmtSigned(E.balance)}</b>`)
    + row('Dette publique au 31 décembre', fmt(E.debt)) + row('Dette en % du PIB', E.debtGdp === null ? '—' : fmt(E.debtGdp * 100) + ' %')
    + (E.works ? row('Travaux publics : dépensé / plafond', `${fmt(E.works.spent)} / ${fmt(E.works.cap)} <small>(${WORKS_CAP_MODES[E.works.mode].toLowerCase()})</small>`) : '')
    + '</table></div></div>';
  const PR = (R.plans || []).find(x => x.year === y);
  if (PR) html += planReviewHtml(PR);
  if (E.views) html += '<p class="dossiers-title">PIB de l’année, par vue</p>' + gdpViewsHtml(E.views, 1, 'Sur l’année');
  html += `<p class="dossiers-title">Entreprises publiques : année ${y}</p>`;
  html += N.list.length ? '<table class="grid"><tr><th>Entreprise</th><th>Production</th><th>Ventes</th><th>Investissement</th><th>Effectifs</th><th>Coûts</th><th>Marge</th><th>Trésorerie</th><th>Dividende</th></tr>'
    + N.list.map(x => `<tr><td>${x.name}</td><td>${x.output === null ? '—' : x.good ? cargo(x.good, x.output) : fmt(x.output)}</td><td>${fmt(x.sales)}</td><td>${fmt(x.invest)}</td><td>${x.staff === null ? '—' : fmtP(x.staff)}</td>`
      + `<td>${fmt(x.costs)}</td><td class="${x.margin < 0 ? 'neg' : ''}">${fmtSigned(x.margin)}</td><td>${fmt(x.cash)}</td><td>${fmt(x.dividends)}</td></tr>`).join('') + '</table>'
    : note('Aucune entreprise publique cette année-là.');
  if ((R.accounts || []).some(a => a.year === y)) html += `<p>Comptes annuels ${y} des sociétés publiques, compte de résultat et bilan au 31 décembre : ${goBtn('Voir les comptes', 'holdings', 'Comptes annuels')}</p>`;
  return html + note('Rapports dressés au 1er janvier, au bilan de l’année close, avec les comptes déjà tenus : rien n’est recalculé ensuite. Entreprises : production, ventes, investissement (chantiers qu’elles financent, charrettes achetées), coûts (salaires, intrants, transport, usure ; marchandises vendues pour la Société de distribution) et dividende de l’année, répartition annuelle comprise ; effectifs et trésorerie au 1er janvier, après la répartition.');
}

// Courbe du chômage : aires empilées (corps sans chantier, chômage technique, autre chômage), en % des actifs
function unemploymentChart(h) {
  if (h.length < 2) return note('La courbe se dessine après deux semaines.');
  const W = 600, H = 180, pad = 28;
  const tot = h.map(r => (r.unemployment || 0) * 100), tech = h.map(r => (r.unempTech || 0) * 100), lay = h.map(r => (r.unempLayoff || 0) * 100);
  const max = Math.max(5, ...tot) * 1.1;
  const x = i => pad + i / (h.length - 1) * (W - pad - 4), y = v => H - 18 - v / max * (H - 30);
  const area = (lo, hi) => hi.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ') + ' ' + lo.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).reverse().join(' ');
  const zero = h.map(() => 0), l1 = lay, l2 = lay.map((v, i) => v + tech[i]);
  const ticks = [0, max / 2, max].map(v => `<text x="${pad - 4}" y="${y(v) + 4}" text-anchor="end">${fmt(v)} %</text><line x1="${pad}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" class="grid"/>`).join('');
  const last = h.length - 1;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Taux de chômage">${ticks}`
    + `<polygon points="${area(l2, tot)}" class="a-other"/><polygon points="${area(l1, l2)}" class="a-tech"/><polygon points="${area(zero, l1)}" class="a-layoff"/>`
    + `<polyline points="${tot.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}" class="line"/>`
    + `<text x="${pad}" y="${H - 3}">${shortDate(h[0].day)}</text><text x="${W - 4}" y="${H - 3}" text-anchor="end">${shortDate(h[last].day)}</text></svg>`
    + `<p class="legend"><span class="k a-other"></span> autre chômage <span class="k a-tech"></span> chômage technique <span class="k a-layoff"></span> corps sans chantier · aujourd’hui ${fmtP(tot[last])} % (technique ${fmtP(tech[last])} %, corps sans chantier ${fmtP(lay[last])} %)</p>`;
}

// Une ou plusieurs séries sur un même graphique, au dessin de la courbe du chômage : aire sous la première, filets de grille,
// axe à gauche (zéro compris), dates aux deux bouts, dernière valeur de chaque série dans la légende
function seriesChart(h, lines) {
  if (h.length < 2) return note('La courbe se dessine après deux semaines.');
  const W = 600, H = 180, pad = 54, cls = ['s0', 's1', 's2'];
  const vals = lines.map(([, f]) => h.map(r => Number(f(r)) || 0));
  const all = vals.flat(), lo = Math.min(0, ...all), hi = Math.max(...all, lo + 1);
  const max = hi + (hi - lo) * 0.08, min = lo < 0 ? lo - (hi - lo) * 0.08 : 0;
  const x = i => pad + i / (h.length - 1) * (W - pad - 4), y = v => H - 18 - (v - min) / (max - min) * (H - 30);
  const pts = v => v.map((u, i) => `${x(i).toFixed(1)},${y(u).toFixed(1)}`).join(' ');
  const ticks = [min, (min + max) / 2, max].map(v => `<text x="${pad - 4}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text><line x1="${pad}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" class="grid"/>`).join('')
    + (min < 0 ? `<line x1="${pad}" x2="${W - 4}" y1="${y(0)}" y2="${y(0)}" class="zero"/>` : '');
  const base = Math.max(min, 0), last = h.length - 1;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${lines.map(l => l[0]).join(', ')}">${ticks}`
    + `<polygon points="${pts(vals[0])} ${x(last).toFixed(1)},${y(base).toFixed(1)} ${x(0).toFixed(1)},${y(base).toFixed(1)}" class="fill"/>`
    + vals.map((v, k) => `<polyline points="${pts(v)}" class="line ${cls[k]}"/>`).join('')
    + `<text x="${pad}" y="${H - 3}">${shortDate(h[0].day)}</text><text x="${W - 4}" y="${H - 3}" text-anchor="end">${shortDate(h[last].day)}</text></svg>`
    + `<p class="legend">${lines.map(([l], k) => `<span class="k ${cls[k]}"></span> ${l} : <b>${fmt(vals[k][last])}</b>`).join(' ')}</p>`;
}
// Institut des statistiques (siège de l'Économie) : séries hebdomadaires
function sparkline(values, color = 'var(--ink)') {
  if (values.length < 2) return '<svg class="spark"></svg>';
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1) * 200).toFixed(1)},${(38 - (v - min) / span * 34).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 200 40" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}

function seriesHtml(i) {
  const h = state.history, [theme, charts] = SERIES_THEMES[i];
  if (!h.length) return `<h3>${theme}</h3>` + note('Aucune série encore : la première ligne s’écrit à la fin de la première semaine.');
  const H2 = h.slice(-104);
  let html = `<h3>${theme}</h3><p class="sub">${fmt(H2.length)} dernières semaines (sur ${fmt(h.length)} relevées)</p><div class="charts">`;
  if (theme === 'Population et conditions de vie') html += `<div class="chart-card"><p class="chart-title"><b>Chômage (%)</b></p>${unemploymentChart(H2)}</div>`;
  for (const [title, lines] of charts) html += `<div class="chart-card"><p class="chart-title"><b>${title}</b></p>${seriesChart(H2, lines)}</div>`;
  return html + '</div>';
}

// Finances : comptes, réserve des entreprises, dette locale, arrêt en cascade
// Indice des prix du panier (Finances et Commerce)
function priceIndexHtml() {
  const h = state.cpiHist || [];
  return `<h3>Indice des prix</h3><table>${row('Indice du panier', `<b>${fmt(priceIndex() * 100)}</b> <small>(100 au départ)</small>`)}${row('Coût du panier de référence', fmt(basketCost()) + ' par mois')}${row('Indice des salaires', fmt((state.wageIndex || 1) * 100) + ` · salaire N ${fmt(WAGES.N)}`)}</table>`
    + (h.length > 1 ? sparkline(h.map(x => x.v * 100)) : '') + note(`Panier de référence d’un ménage par mois : vivres, bois de chauffe, biens de consommation, savon, aux prix de détail. Chaque janvier, les salaires suivent ${fmt(HOUSEHOLDS.wageIndexShare * 100)} % de la hausse de cet indice sur l’année, au plus +${fmt(HOUSEHOLDS.wageIndexCap * 100)} %, et ne baissent jamais.`);
}
// Trésor : salaire réel (salaire ÷ indice des prix) et inflation sur un an
function wagesPricesHtml() {
  const inf = inflationYear(), inf1 = inflationYear(1), L = state.lastIndexation;
  const H = (state.cpiHist || []).slice(-25);
  let html = `<h3>Salaires et prix</h3><table>`
    + row('Salaire N (indexé)', `${fmt(WAGES.N)} par mois <small>(indice des salaires ${fmt((state.wageIndex || 1) * 100)})</small>`)
    + row('Indice des prix', fmt(priceIndex() * 100) + ' <small>(100 au départ)</small>')
    + row('Salaire réel N', `<b>${fmt(realWage('N'))}</b> par mois <small>(salaire ÷ indice des prix, aux prix de 1860)</small>`)
    + row('Inflation sur un an', inf === null ? '<small>après un an de relevés</small>' : `<b class="${inf > HOUSEHOLDS.inflationAlert ? 'warn' : ''}">${fmtSigned(inf * 100)} %</b>${inf1 !== null ? ` <small>(l’année d’avant : ${fmtSigned(inf1 * 100)} %)</small>` : ''}`)
    + row('Dernière indexation', L ? `${shortDate(L.day)} : prix ${fmtSigned(L.inflation * 100)} %, salaires ${fmtSigned(L.rise * 100)} %` : 'aucune encore (chaque 1er janvier)')
    + '</table>';
  if (H.length > 1) html += `<div class="chart-card"><p class="chart-title"><b>Salaire réel et salaire indexé (N, par mois)</b></p>${seriesChart(H, [['Salaire réel', r => WAGES_BASE.N * (r.w || state.wageIndex || 1) / (r.v || 1)], ['Salaire indexé', r => WAGES_BASE.N * (r.w || state.wageIndex || 1)]])}</div>`;
  return html + note(`Les salaires ne suivent que ${fmt(HOUSEHOLDS.wageIndexShare * 100)} % de la hausse des prix de l’année, une fois par an, au plus +${fmt(HOUSEHOLDS.wageIndexCap * 100)} %, et ne baissent jamais : une hausse des prix ne relance pas les coûts en boucle, et une baisse (gain de productivité) devient du pouvoir d’achat.`);
}
// ---------- Prospection (patch 2, lot 3) : l'équipe permanente, les campagnes, les cases à étudier ----------
const targetSelect = () => `<select data-camp-target><option value="">toutes ressources</option>${Object.keys(DEPOSIT_TERRAINS).map(t => `<option value="${t}">${DEPOSITS[t].toLowerCase()} d’abord</option>`).join('')}</select>`;
const campaignForm = c => `<p data-camp-box>Campagne de reconnaissance autour de ${cellLink(c)} : rayon <select data-camp-radius>${Array.from({ length: SURVEY.radiusMax + 1 }, (_, r) => `<option value="${r}" ${r === 1 ? 'selected' : ''}>${r ? `${r} (${2 * r + 1} × ${2 * r + 1} cases)` : '0 (cette case seule)'}</option>`).join('')}</select> · ${targetSelect()} ${button('camp-start', 'Lancer', `data-x="${c.x}" data-y="${c.y}"`)}</p>`;
// Un nom de case qui ouvre sa fiche détaillée (et la choisit sur la carte)
const cellLink = c => `<a href="#" data-action="cell-detail" data-x="${c.x}" data-y="${c.y}">${cellName(c)}</a>`;
// Un lien vers une page de la prospection (Mines, Prospection)
const prospectGo = (page, text) => `<a href="#" data-action="goto" data-id="mines" data-sec="Prospection" data-sub="${page}">${text}</a>`;
// Gisements reconnus (Mines › Prospection) : gisement, case, taille, exploitation
function depositsHtml() {
  const known = state.cells.filter(c => c.found);
  const depositRow = c => {
    const u = depositUse(c), S = DEPOSIT_SIZES[c.foundSize || 'medium'];
    const state_ = !u.type ? 'aucun chantier ne l’exploite encore' : u.site ? `${FACILITIES[u.site.type].name.toLowerCase()}, niveau ${fmt(u.site.level || 1)}`
      : u.project ? `<a href="#" data-action="open-project" data-id="${u.project.id}">chantier ${u.project.status === 'draft' ? 'en préparation' : 'commandé'}</a>` : button('prepare', `Préparer : ${PROJECTS[u.type].name}`, `data-type="${u.type}" data-x="${c.x}" data-y="${c.y}"`);
    return `<tr><td>${DEPOSITS[c.found]}</td><td>${cellLink(c)}</td><td>${S.name} <small>(niveau ${fmt(S.maxLevel)} au plus)</small></td><td>${state_}</td></tr>`;
  };
  return '<h3>Gisements reconnus</h3>' + (known.length ? '<table class="grid"><tr><th>Gisement</th><th>Case</th><th>Taille</th><th>Exploitation</th></tr>' + known.map(depositRow).join('') + '</table>' : note('Aucun confirmé. Une campagne de reconnaissance donne des indices ; une étude détaillée, par la même équipe, confirme. Le calcaire affleure sur le dos d’âne côtier, l’argile dans la plaine du fleuve, le fer dans la chaîne de montagnes.'));
}
// Où en est la prospection d'une case, le même texte partout (panneau, fiche de la case, Économie).
// Trois étapes, toujours dans cet ordre : 1 reconnaissance (indices), 2 étude détaillée (confirmation), 3 gisement.
// marks : l'état de chaque étape ('done' faite, 'now' en cours, 'none' rien trouvé, '' pas encore)
function prospectStage(c) {
  const st = studyOf(c), h = bestHint(c), rec = c.reconned ? 'done' : '';
  const camp = !c.reconned && liveCampaigns().find(k => k.cells.slice(k.done).includes(idx(c.x, c.y)));
  if (c.found) return { key: 'found', marks: [rec, 'done', 'done'], text: `gisement de ${DEPOSITS[c.found].toLowerCase()} confirmé, ${DEPOSIT_SIZES[c.foundSize || 'medium'].name}` };
  if (st) return { key: 'study', marks: [rec, 'now', ''], study: st, why: st.why, text: `étude détaillée en cours : ${fmt(st.weeksDone)} semaine${st.weeksDone > 1 ? 's' : ''} sur ${fmt(st.weeks)}` };
  if (c.studied) return { key: 'empty', marks: [rec, 'done', 'none'], text: 'étudiée : aucun gisement trouvé' };
  if (c.reconned) return h ? { key: 'hints', marks: ['done', '', ''], text: `reconnue : indices de ${hintsText(c)}` } : { key: 'nohint', marks: ['done', '', ''], text: 'reconnue : aucun indice' };
  if (camp) return { key: 'campaign', marks: ['now', '', ''], camp, why: camp.status === 'paused' ? 'campagne en pause' : camp.why, text: `reconnaissance prévue (campagne ${camp.name})` };
  return { key: 'unknown', marks: ['', '', ''], text: 'pas encore reconnue' };
}
const PROSPECT_STEPS = ['Reconnaissance', 'Étude détaillée', 'Gisement'];
const prospectStepsHtml = s => '<ol class="psteps">' + PROSPECT_STEPS.map((n, i) => `<li class="${s.marks[i]}">${s.marks[i] === 'done' ? '✓ ' : s.marks[i] === 'none' ? '✗ ' : `${i + 1}. `}${n}</li>`).join('') + '</ol>';
// Le site qui exploite un gisement confirmé : le chantier à bâtir, le site en activité, le chantier prévu ou en cours
function depositUse(c) {
  const type = Object.keys(PROJECTS).find(k => PROJECTS[k].site === c.found);
  if (!type) return { type: null };
  const fac = (PROJECTS[type].effect || {}).facility;
  return { type, site: state.facilities.find(f => f.x === c.x && f.y === c.y && f.type === fac && !f.ruin),
    project: state.projects.find(p => p.type === type && p.x === c.x && p.y === c.y && p.status !== 'done') };
}
// Fiche de la case : la seule action qui vient ensuite, selon l'étape
function prospectCellHtml(c, s = prospectStage(c)) {
  const noTeam = !prospectState().teams ? `<p class="warn">Aucune équipe de prospection : il faut d’abord en régler une (${prospectGo('Prospection', 'Mines, Prospection')}).</p>` : '';
  const next = t => `<p><b>Prochaine étape : ${t}</b></p>`;
  switch (s.key) {
    case 'unknown': return next('la reconnaissance, qui donne des indices.') + (noTeam || campaignForm(c));
    case 'campaign': return `<p>Les équipes passeront ici : ${fmt(s.camp.done)} case${s.camp.done > 1 ? 's' : ''} faite${s.camp.done > 1 ? 's' : ''} sur ${fmt(s.camp.cells.length)}. ${prospectGo('Campagnes', 'Voir les campagnes')}</p>`;
    case 'hints': { const q = studyCost(c); return next('l’étude détaillée, qui confirme le gisement et sa taille.') + (noTeam || button('survey', `Étude détaillée de la case (${fmt(q.cost)} de frais, ${fmt(q.weeks)} semaines d’une équipe)`, `data-x="${c.x}" data-y="${c.y}" class="wide"`)); }
    case 'nohint': { const q = studyCost(c); return '<p>Aucun indice : une étude détaillée n’y trouverait probablement rien.</p>' + (noTeam ? '' : button('survey', `Étudier quand même (${fmt(q.cost)} de frais, ${fmt(q.weeks)} semaines)`, `data-x="${c.x}" data-y="${c.y}"`)); }
    case 'study': return `<p>Fin prévue vers le ${shortDate(state.day + (s.study.weeks - s.study.weeksDone) * 7)}, si une équipe y reste. ${prospectGo('Cases à étudier', 'Voir les études')}</p>`;
    case 'empty': return note('Rien à exploiter sur cette case.');
    case 'found': {
      const u = depositUse(c);
      if (!u.type) return note('Aucun chantier ne sait encore exploiter ce gisement.');
      if (u.site) return `<p>Exploité : ${FACILITIES[u.site.type].name.toLowerCase()}${(u.site.level || 1) > 1 ? ` (niveau ${fmt(u.site.level)})` : ''}, jusqu’au niveau ${fmt(DEPOSIT_SIZES[c.foundSize || 'medium'].maxLevel)}.</p>`;
      if (u.project) return `<p>Chantier ${u.project.status === 'draft' ? 'en préparation' : 'commandé'} : <a href="#" data-action="open-project" data-id="${u.project.id}">${u.project.name}</a>.</p>`;
      return next(`bâtir le site (${PROJECTS[u.type].name.toLowerCase()}).`) + button('prepare', `Préparer : ${PROJECTS[u.type].name}`, `data-type="${u.type}" data-x="${c.x}" data-y="${c.y}" class="wide"`);
    }
  }
  return '';
}
// En tête de la prospection : les trois étapes pour tout le pays, et où agir
function prospectFunnelHtml() {
  const P = prospectState(), land = state.cells.filter(isLandCell), found = land.filter(c => c.found);
  const queued = liveCampaigns().reduce((t, k) => t + k.cells.length - k.done, 0), used = found.filter(c => depositUse(c).site).length;
  const n = (v, w) => `${fmt(v)} ${v > 1 ? w.replace(/(\S+)/g, '$1s') : w}`; // « 1 case reconnue », « 3 cases reconnues »
  let html = '<h3>Où en est la prospection</h3><table class="grid"><tr><th>Étape</th><th>Dans le pays</th><th>Pour avancer</th></tr>';
  html += `<tr><td><b>1. Reconnaissance</b><br><small>indices faible, moyen ou fort</small></td><td>${n(land.filter(c => c.reconned).length, 'case reconnue')} sur ${fmt(land.length)}${queued ? `, ${n(queued, 'prévue')}` : ''}</td><td>${prospectGo('Campagnes', 'Lancer une campagne')} <small>(ou depuis la fiche d’une case)</small></td></tr>`;
  html += `<tr><td><b>2. Étude détaillée</b><br><small>confirme le gisement et sa taille</small></td><td>${n(studyCandidates().length, 'case')} à étudier, ${n(P.studies.length, 'étude')} prévue${P.studies.length > 1 ? 's' : ''} ou en cours</td><td>${prospectGo('Cases à étudier', 'Choisir les cases')}</td></tr>`;
  html += `<tr><td><b>3. Gisement</b><br><small>un site l’exploite</small></td><td>${n(found.length, 'confirmé')}, ${n(used, 'exploité')}</td><td>${prospectGo('Gisements reconnus', 'Bâtir les sites')}</td></tr>`;
  return html + '</table>';
}
function prospectTeamHtml() {
  const P = prospectState(), active = prospectTeams();
  let html = prospectFunnelHtml() + '<h3>Équipe de prospection</h3><table>';
  html += row('Équipes', `<input type="number" min="0" max="${SURVEY.maxTeams}" step="1" value="${P.teams || 0}" data-prospect-teams="1" class="small"> <small>(1 T et 4 N chacune, ${fmt(teamWageMonth())} par mois chacune, sur le budget de l’Économie)</small>`);
  html += row('Au travail', `${fmtP(active)} sur ${fmtP(P.teams || 0)}${P.teams && active < P.teams ? ' <span class="warn">(postes vacants ou budget de l’Économie insuffisant)</span>' : ''}`);
  html += row('Occupées', `${fmt(P.studies.filter(s => !s.why).length)} par des études, ${fmt(Math.max(0, active - (P.idleTeams ?? active) - P.studies.filter(s => !s.why).length))} par des campagnes, ${fmt(P.idleTeams ?? active)} libres`);
  html += row('Coût par mois', fmt((P.teams || 0) * teamWageMonth()));
  html += '</table>';
  return html + note(`Le personnel des équipes est permanent : il est pourvu comme l’administration (avant les exploitations), payé même sans campagne, et jamais licencié. Une équipe reconnaît une case en ${fmt(reconWeeks() * 7)} jours (frais de terrain : ${fmt(reconFee())} par case) ; une étude détaillée l’occupe 2 à 3 mois. Les études passent avant les campagnes.`);
}
function prospectCampaignsHtml() {
  const P = prospectState(), live = liveCampaigns();
  let html = '<h3>Campagnes</h3>';
  if (live.length) {
    html += '<table class="grid"><tr><th>Zone</th><th>Cible</th><th>Avancement</th><th>Indices</th><th>Coût engagé</th><th>Coût restant estimé</th><th>État</th><th></th></tr>';
    for (const k of live) {
      const c = campaignCost(k);
      const st = k.status === 'paused' ? '<span class="stamp">En pause</span>' : k.why ? blockStamp([k.why]) : 'en cours';
      html += `<tr><td>${k.name} <small>(${cellLink(cellAt(k.x, k.y))})</small></td><td>${k.target ? DEPOSITS[k.target] : 'toutes'}</td><td>${fmt(k.done)} / ${fmt(k.cells.length)} cases ${bar(k.done / k.cells.length)}</td>`
        + `<td>${fmt(k.hints)}${k.strong ? ` <small>(${fmt(k.strong)} fort${k.strong > 1 ? 's' : ''})</small>` : ''}</td><td>${fmt(c.spent)}</td><td>${fmt(c.left)}</td><td>${st}</td>`
        + `<td>${k.status === 'paused' ? button('camp', 'Reprendre', `data-id="${k.id}" data-op="resume"`) : button('camp', 'Pause', `data-id="${k.id}" data-op="pause"`)} ${button('camp', 'Arrêter', `data-id="${k.id}" data-op="stop"`)}</td></tr>`;
    }
    html += '</table>';
  } else html += note('Aucune campagne en cours.');
  html += '<h4>Lancer une campagne</h4>';
  for (const d of state.districts || []) html += `<p data-camp-box>${esc(d.name)} : ${targetSelect()} ${button('camp-start', 'Campagne sur le district', `data-district="${d.id}"`)}</p>`;
  html += selected && isLandCell(selected) ? campaignForm(selected) : note('Choisissez une case sur la carte (ou ouvrez sa fiche) : la campagne se lance autour d’elle.');
  const ended = P.campaigns.filter(k => k.status === 'done' || k.status === 'stopped').slice(-8).reverse();
  if (ended.length) html += '<h4>Campagnes terminées</h4><table class="grid"><tr><th>Zone</th><th>Fin</th><th>Cases</th><th>Indices</th><th>Coût</th></tr>'
    + ended.map(k => `<tr><td>${k.name}${k.status === 'stopped' ? ' <small>(arrêtée)</small>' : ''}</td><td>${shortDate(k.endDay)}</td><td>${fmt(k.done)} / ${fmt(k.cells.length)}</td><td>${fmt(k.hints)}${k.strong ? ` (${fmt(k.strong)} forts)` : ''}</td><td>${fmt(campaignCost(k).spent)}</td></tr>`).join('') + '</table>';
  return html + note(`Les équipes passent d’elles-mêmes de case en case : les terrains de la ressource cible d’abord (calcaire sur le dos d’âne, argile dans la plaine et au bord du fleuve, fer et soufre dans la montagne, charbon sur le plateau), puis les plus proches. Le coût engagé compte les frais de terrain et le temps des équipes (déjà payé par le budget de l’Économie).`);
}
function prospectStudiesHtml() {
  const P = prospectState(), list = studyCandidates();
  let html = '<h3>Cases à étudier</h3>';
  if (list.length) {
    html += '<table class="grid"><tr><th></th><th>Case</th><th>Ressource</th><th>Indice</th><th>Taille probable</th><th>Frais</th><th>Durée</th><th></th></tr>';
    for (const c of list) {
      const [t, l] = bestHint(c), q = studyCost(c), others = Object.keys(c.hints).filter(x => x !== t);
      html += `<tr><td><input type="checkbox" data-study-pick="${idx(c.x, c.y)}"></td><td>${cellLink(c)}</td><td>${DEPOSITS[t]}${others.length ? ` <small>(et ${others.map(x => DEPOSITS[x].toLowerCase()).join(', ')})</small>` : ''}</td>`
        + `<td>${HINT_NAMES[l]}</td><td>${(c.hintSize && c.hintSize[t]) ? DEPOSIT_SIZES[c.hintSize[t]].name : '—'}</td><td>${fmt(q.cost)}</td><td>${fmt(q.weeks)} sem.</td><td>${button('survey', 'Étudier', `data-x="${c.x}" data-y="${c.y}"`)}</td></tr>`;
    }
    html += '</table>' + button('study-checked', 'Étudier les cases cochées');
  } else html += note('Aucune case à étudier : une campagne de reconnaissance en trouvera.');
  html += '<h4>Études en cours</h4>' + (P.studies.length ? '<table class="grid"><tr><th>Case</th><th>Indice</th><th>Avancement</th><th>Frais engagés</th><th>État</th></tr>'
    + P.studies.map(s => { const c = cellAt(s.x, s.y), h = bestHint(c); return `<tr><td>${cellLink(c)}</td><td>${h ? `${DEPOSITS[h[0]].toLowerCase()} ${HINT_NAMES[h[1]]}` : '—'}</td><td>${fmt(s.weeksDone)} / ${fmt(s.weeks)} sem. ${bar(s.weeksDone / s.weeks)}</td><td>${fmt(s.spent)}</td><td>${s.why ? blockStamp([s.why]) : 'en cours'}</td></tr>`; }).join('') + '</table>' : note('Aucune.'));
  return html + note(`L’étude détaillée d’une case occupe une équipe 2 à 3 mois ; elle confirme le gisement et sa taille (petit, moyen, grand), avec ${fmt(SURVEY.study.miss * 100)} % de chances de passer à côté. La taille probable annoncée par la reconnaissance n’est qu’une estimation.`);
}
// Commerce : prix intérieurs des biens produits à Rasi, sous la parité import ; couverture en semaines de demande
const coverLabel = I => I.cover === undefined ? '—' : I.cover === Infinity ? 'sans demande' : `${fmt(I.cover)} sem.`;
function domesticPricesHtml() {
  const goods = Object.keys(state.prices || {});
  if (!goods.length) return '<h3>Prix intérieurs</h3>' + note('Aucun bien produit dans le pays : tout se vend à la parité import.');
  let html = '<h3>Prix intérieurs</h3><table class="grid"><tr><th>Bien</th><th>Prix intérieur</th><th>Parité export</th><th>Plafond (parité import)</th><th>Coût de revient moyen</th><th>Marge unitaire</th><th>Couverture</th><th>Sur un an</th></tr>';
  for (const g of goods) {
    const I = (state.priceInfo || {})[g] || priceBand(g), p = marketPrice(g), c = avgUnitCost(g), r = priceYearAgo(g);
    const D = DOMESTIC_PRICE, cv = I.cover;
    html += `<tr><td>${GOODS[g].name} <small>(${GOODS[g].unit === 't' ? 'la t' : GOODS[g].unit === 'sacs' ? 'le sac' : 'l’unité'})</small></td><td><b>${fmt(p)}</b></td>`
      + `<td>${I.export > 0 ? fmt(I.export) + (p < I.export ? ' <small>(export d’abord)</small>' : '') : '<small>sans débouché</small>'}</td><td>${fmt(I.ceil)}</td>`
      + `<td>${c === null ? '—' : fmt(c)}</td><td class="${c !== null && p < c ? 'warn' : ''}">${c === null ? '—' : fmtSigned(p - c)}</td>`
      + `<td class="${cv > D.coverHigh ? 'warn' : ''}">${coverLabel(I)} <small>${cv > D.coverHigh ? '(baisse)' : cv < D.coverLow ? '(hausse)' : '(stable)'}</small></td>`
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
  return html + note(`Chaque semaine, les invendus des producteurs sont comptés en semaines de demande intérieure (commerçants, chantiers, camps, entreprises, logement ; moyenne des ${fmt(DOMESTIC_PRICE.demandWeeks)} dernières semaines). Entre ${fmt(DOMESTIC_PRICE.coverLow)} et ${fmt(DOMESTIC_PRICE.coverHigh)} semaines, le prix ne bouge pas ; au-delà, il baisse, en deçà, il monte, d’au plus ${fmt(DOMESTIC_PRICE.maxStep * 100)} % par semaine selon l’écart. Le plafond est la parité import ; il n’y a pas de plancher : ce qui arrête la baisse, ce sont les producteurs, qui réduisent leurs effectifs, font faillite, ou vendent d’abord à l’étranger quand un acheteur paie plus que le marché intérieur. Les biens que Rasi ne produit pas gardent la parité import ; les importations de la ${DISTRIBUTION.name} restent vendues à la parité import.`);
}
function financeSummary() {
  const a = state.lastWeek || weeklyAccounts();
  const m = WEEKS_PER_MONTH;
  const monthExp = monthlyExpenses();
  const threshold = debtOpenMonths() * monthExp;
  const bonds = state.debt.bonds.reduce((t, b) => t + b.principal, 0);
  const loans = activeLoans().reduce((t, l) => t + l.principal + l.arrears, 0);
  const cf = cashFlow4w();
  let html = kpis([
    ['Trésorerie', fmt(state.treasury), state.treasury < 0 ? 'neg' : ''],
    ['Solde courant / mois', fmtSigned(currentBalance()), currentBalance() < 0 ? 'neg' : 'pos'],
    ['Besoin de financement / mois', fmtSigned(financingNeed()), financingNeed() < 0 ? 'neg' : 'pos'],
    ['Flux réel (4 sem.)', `${fmtSigned(cf.flow)}${cf.borrowed >= 1 ? ` dont emprunts ${fmtSigned(cf.borrowed)}` : ''}`, cf.flow < 0 ? 'neg' : 'pos'],
    ['Dette', fmt(bonds + loans)],
    ['Réserve privée', fmt(state.debt.reserve)],
    ['Autonomie', autonomyText(autonomyMonths()), autonomyMonths() < 6 ? 'neg' : ''],
    ['PIB (12 mois)', fmt(gdpYear())],
    ['Audit de la monnaie', state.audit && state.audit.rows.some(r => Math.abs(r.gap) > AUDIT.tolerance) ? 'écart' : 'juste', state.audit && state.audit.rows.some(r => Math.abs(r.gap) > AUDIT.tolerance) ? 'neg' : 'pos'],
  ]);
  html += priceIndexHtml() + wagesPricesHtml();
  html += `<h3>Taux et droits</h3><div class="form">Impôt sur les revenus <input type="number" min="0" max="${fmt(taxMax() * 100)}" step="1" value="${Math.round(state.taxRate * 100)}" data-rate="income" class="small"> % · Douane à l’importation <input type="number" min="0" max="${fmt(customsMax() * 100)}" step="1" value="${Math.round(customsRate() * 100)}" data-rate="customs" class="small"> % · Impôt sur les sociétés <input type="number" min="0" max="50" step="1" value="${Math.round(state.corporateTaxRate * 100)}" data-rate="corporate" class="small"> %</div>`;
  const line = (label, v, cls = '') => row(label, `<span class="${cls}">${fmtSigned(v * m)}</span>`);

  // Synthèse
  const pa = weeklyAccounts(); // même base que le solde courant de la barre du haut
  const rec = pa.own + pa.endowment, cur = pa.opex + pa.interest + pa.penalties + pa.loanPaid;
  const capex = (a.works || 0) + (a.imports || 0) + (a.other || 0) + (a.stateBuys || 0) + (a.capital || 0) + (a.advances || 0);
  html += '<h3>Synthèse</h3><table>';
  html += row('Recettes courantes / mois', fmt(rec * m));
  html += row('Dépenses courantes / mois', fmtSigned(-cur * m));
  html += row('<b>Solde courant / mois</b>', `<b>${fmtSigned(currentBalance())}</b>`);
  html += row('Dépenses en capital / mois (4 sem.)', fmtSigned(-capexMonth()));
  html += row('<b>Besoin de financement / mois</b>', `<b>${fmtSigned(financingNeed())}</b>`);
  html += row('Flux de trésorerie réel (4 semaines)', fmtSigned(cf.flow));
  html += row('dont emprunts', fmtSigned(cf.borrowed));
  if (state.arrears > 0.5) html += row('<span class="warn">Arriérés de salaires et de fonctionnement</span>', `<span class="warn">${fmt(state.arrears)}</span>`);
  if (state.penaltiesDue > 0.5) html += row('<span class="warn">Pénalités commerciales dues</span>', `<span class="warn">${fmt(state.penaltiesDue)}</span>`);
  { const entCash = Object.values(state.enterprises).reduce((t, e) => t + e.cash, 0) + state.snd.cash + (state.snt ? state.snt.cash : 0);
    html += row('Trésor et entreprises publiques ensemble', `${fmt(state.treasury + entCash)} <small>(entreprises : ${fmt(entCash)})</small> ${goBtn('Participations publiques', 'holdings')}`); }
  { const y = gdpYear(), debt = publicDebt(), spend = publicSpendingYear();
    html += row('Dette publique', `${fmt(debt)} · ${y > 0 ? fmt(debt / y * 100) : '—'} % du PIB`);
    html += row('Dépenses publiques (12 mois)', `${fmt(spend)} · ${y > 0 ? fmt(spend / y * 100) : '—'} % du PIB <small>(PIB sur 12 mois : ${fmt(y)})</small> ${goBtn('PIB', 'economy', 'Comptes de la nation', 'PIB')}`); }
  html += '</table>' + note('Solde courant : recettes moins fonctionnement, intérêts, pénalités commerciales et mensualités. Dette publique : obligations, crédit de trésorerie, prêts étrangers, arriérés et pénalités dues. Besoin de financement : le solde courant moins les dépenses en capital (chantiers, matériaux, importations, missions et dossiers, capital et avances aux entreprises). Le crédit de trésorerie ne finance que le déficit courant ; les dépenses en capital demandent de la trésorerie, des obligations ou un crédit bilatéral.');

  // Recettes par source
  html += '<h3>Recettes</h3><table>';
  html += line(`Impôt sur les revenus (${fmt(state.taxRate * 100)} %, cases administrées)`, a.tax);
  html += line(`Douane (${fmt(customsRate() * 100)} %)`, a.customs || 0);
  if (a.guarantee) html += line('Douane saisie par un prêteur (garantie)', -a.guarantee, 'warn');
  html += line('Droits de quai (commerçants)', a.quay || 0);
  html += line('Droits à l’exportation', a.exportDuty || 0);
  html += line('Dividendes des entreprises publiques', a.dividends || 0);
  html += line(`Impôt sur les sociétés (${fmt(state.corporateTaxRate * 100)} %)`, a.corporateTax || 0);
  if (a.cartage) html += line('Charroi facturé aux entreprises', a.cartage);
  html += line('Dotation de la commission', a.endowment);
  html += row('<b>Total / mois</b>', `<b>${fmt(rec * m)}</b>`) + '</table>' + note('Montants par mois, d’après la semaine écoulée (dividendes et impôt sur les sociétés lissés sur le mois).');

  // Dépenses par poste
  html += '<h3>Dépenses</h3><table>';
  html += row('<i>Courantes</i>', '');
  for (const id in MINISTRY_OPEX) if (opexRunning(id)) html += row(`Fonctionnement : ${bureauName(id)}`, fmtSigned(-opexRunning(id)));
  html += line('Intérêts de la dette', -(a.interest || 0));
  html += line('Pénalités commerciales', -(a.penalties || 0), a.penalties ? 'warn' : '');
  html += line('Mensualités des prêts bilatéraux', -(a.loanPaid || 0));
  html += row('<i>En capital</i>', '');
  html += line('Personnel de chantier des Travaux publics (ouvriers, techniciens)', -(a.works || 0));
  html += line('Achats de matériaux et de vivres', -(a.stateBuys || 0));
  html += line('Importations de l’État (charrettes)', -(a.imports || 0));
  html += line('Prospections, dossiers (payés dans le pays)', -(a.other || 0));
  html += line('Missions et passages subventionnés (payés à l’étranger)', -(a.foreign || 0));
  html += line('Capital et avances aux entreprises', -((a.capital || 0) + (a.advances || 0)));
  if (a.repay) html += line('Remboursement d’obligations', -a.repay);
  html += '</table>' + note('Le personnel de chantier des Travaux publics (corps des ouvriers, techniciens de chantier) est une dépense en capital, même entre deux chantiers : il ne compte jamais au fonctionnement. À l’œuvre sur un chantier, ses salaires sont imputés au projet. Il reste payé sur le budget des Travaux publics (curseur du fonctionnement).');

  // Dette : encours, échéances, taux
  html += '<h3>Dette</h3>';
  html += state.debt.open
    ? note(`Marché des obligations ouvert : ${fmt(DEBT.maturityYears)} ans à ${fmt(bondRate() * 100)} %, sur la réserve privée.`)
    : `<p>Marché des obligations fermé : il ouvre quand la réserve privée atteint trois mois de dépenses récurrentes. En attendant, crédit de trésorerie (${fmt(DEBT.creditRate * 100)} %, ${fmt(DEBT.creditYears)} an) pour le seul déficit courant.</p>${bar(Math.min(1, state.debt.reserve / (threshold || 1)), `${fmt(state.debt.reserve)} / ${fmt(threshold)}`)}`;
  if (state.debt.bonds.length || (state.loans || []).length) {
    html += '<table class="grid"><tr><th>Dette</th><th>Encours</th><th>Taux</th><th>Mensualité</th><th>Échéance</th><th>État</th></tr>';
    for (const b of state.debt.bonds) html += `<tr><td>${b.kind === 'crédit de trésorerie' ? 'Crédit de trésorerie' : 'Obligations'} du ${shortDate(b.issueDay)}</td><td>${fmt(b.principal)}</td><td>${fmt(b.rate * 100)} %</td><td>—</td><td>${shortDate(b.maturityDay)}</td><td>${b.maturityDay - state.day < 120 ? '<span class="warn">bientôt due</span>' : ''}</td></tr>`;
    for (const l of (state.loans || []).filter(x => x.monthsLeft > 0 || x.defaulted)) {
      const st = l.defaulted ? '<span class="warn">défaut</span>' : l.monthsLeft <= 0 ? 'remboursé' : l.late ? `<span class="warn">${fmt(l.late)} mois de retard (arriérés ${fmt(l.arrears)})${l.stage === 9 ? ', garantie activée' : ''}</span>` : 'à jour';
      html += `<tr><td>Prêt de ${MARKETS[l.lender].name}<br><small>${guaranteeText(l.guarantee)}</small></td><td>${fmt(l.principal)}</td><td>${fmt(l.rate * 100)} %</td><td>${fmt(l.monthly)}</td><td>${shortDate(l.day + Math.round(l.monthsLeft * 30.44) + (state.day - l.day))}</td><td>${st}</td></tr>`;
    }
    html += '</table>';
  } else html += note('Aucune dette.');
  html += note('Un prêt bilatéral s’obtient par une mission « crédit » des Relations extérieures, ou quand un pays vient le proposer. Retards : notification à 1 mois, pénalité à 3, garantie activée à 9, défaut à 18 ; la relation se dégrade à chaque étape.');

  html += bopHtml();
  html += projectionHtml();
  html += auditHtml();
  // Pénalités commerciales, par contrat
  const pen = state.contracts.filter(c => c.penalties);
  html += '<h3>Pénalités commerciales</h3>';
  html += pen.length ? '<table class="grid"><tr><th>Contrat</th><th>Dernier mois</th><th>Depuis la signature</th></tr>'
    + pen.map(c => `<tr><td>${MARKETS[c.partner].name} · ${GOODS[c.good].name.toLowerCase()}</td><td>${fmt(c.lastPenalty || 0)}</td><td>${fmt(c.penalties)}</td></tr>`).join('') + '</table>'
    : note('Aucune pénalité : tous les contrats sont livrés.');

  // Flux de trésorerie des quatre dernières semaines
  const hist = state.history.slice(-4);
  html += '<h3>Flux de trésorerie (4 semaines)</h3>';
  if (hist.length) {
    html += '<table class="grid"><tr><th>Semaine du</th><th>Solde de la semaine</th><th>dont capital</th><th>Emprunts</th><th>Trésorerie en fin</th></tr>';
    for (const r of hist) html += `<tr><td>${shortDate(r.day - 7)}</td><td>${fmtSigned(r.net)}</td><td>${fmtSigned(-(r.capex || 0))}</td><td>${fmtSigned(r.borrowed || 0)}</td><td>${fmt(r.treasury)}</td></tr>`;
    html += '</table>';
  } else html += note('Pas encore de semaine écoulée.');

  html += treasuryDefaultHtml();
  return html;
}

// Plafond annuel de dépense des Travaux publics (Travaux publics › Secrétariat général) : réglage, plafond, dépensé, reste, exercices passés
function worksCapHtml() {
  const c = worksCapCfg(), W = worksCapState(), cap = W.cap || worksCapAmount(), left = cap - W.spent;
  const weeks = state.history.filter(r => r.gdp !== undefined).length, B = W.base, early = c.mode !== 'absolute' && !B && weeks < WORKS_CAP.minStatWeeks;
  const of = (k, label) => B ? `${fmt(c[k] * 100)} % ${label} de ${B.year}, ${fmt(k === 'publicShare' ? B.publicSpending : B.gdp)}`
    : `${fmt(c[k] * 100)} % ${label} des 12 derniers mois, ${fmt(k === 'publicShare' ? publicSpendingYear() : gdpYear())} (première année, annualisés : le plafond suit les statistiques)`;
  const base = c.mode === 'publicShare' ? of('publicShare', 'des dépenses publiques') : c.mode === 'gdpShare' ? of('gdpShare', 'du PIB') : 'valeur fixée par le gouvernement';
  const modeSel = `<select data-works-cap="mode">${Object.entries(WORKS_CAP_MODES).map(([k, l]) => `<option value="${k}"${c.mode === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const val = c.mode === 'absolute' ? `<input type="number" min="0" step="1000" value="${Math.round(c.absolute)}" data-works-cap="absolute" class="small" style="width:7em"> par an`
    : `<input type="number" min="0" max="100" step="1" value="${Math.round(c[c.mode] * 100)}" data-works-cap="${c.mode}" class="small"> %`;
  let html = '<h3>Plafond de dépense</h3><table>' + row('Mode', modeSel) + row('Valeur', val);
  html += row(`Plafond de l’exercice ${W.year}`, `<b>${fmt(cap)}</b> <small>(${early ? `valeur absolue tant que le pays n’a pas ${fmt(WORKS_CAP.minStatWeeks)} semaines de statistiques` : base})</small>`);
  html += row('Dépensé depuis le 1er janvier', `${fmt(W.spent)} ${bar(cap > 0 ? Math.min(1, W.spent / cap) : 1, `${fmt(cap > 0 ? W.spent / cap * 100 : 100)} %`)}`);
  html += row('Reste', left > 0 ? fmt(left) : `<span class="warn">plafond atteint : reprise au 1er janvier ${W.year + 1}</span>`);
  const held = heldProjects('cap');
  html += row('Chantiers suspendus au plafond', held.length ? held.map(p => `<a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a>`).join(', ') : 'aucun');
  html += '</table>';
  const H = state.worksCapHist || [];
  if (H.length) html += '<table class="grid"><tr><th>Exercice</th><th>Mode</th><th>Plafond</th><th>Dépensé</th><th>Part du plafond</th><th>Plafond atteint</th></tr>'
    + H.slice().reverse().map(r => `<tr><td>${r.year}</td><td>${WORKS_CAP_MODES[r.mode] || ''}</td><td>${fmt(r.cap)}</td><td>${fmt(r.spent)}</td><td>${r.cap > 0 ? fmt(r.spent / r.cap * 100) + ' %' : ''}</td><td>${r.suspensions ? 'oui' : 'non'}</td></tr>`).join('') + '</table>';
  return html + note('Plafond annuel de dépense des Travaux publics : ce que coûtent les chantiers publics sur l’année civile (salaires, matériaux, vivres des camps) ; les chantiers des entreprises publiques et des sociétés privées n’en font pas partie. Trois modes : une valeur absolue, une part des dépenses publiques, ou un pourcentage du PIB ; les deux derniers sont fixés pour l’année sur l’année close (la première année, faute d’année close, ils suivent les 12 derniers mois, annualisés). Plafond atteint : rien ne démarre de la file, les chantiers en cours passent en « Suspendu : fonds » ; au 1er janvier, le compteur repart de zéro et ils reprennent, le plus ancien d’abord, dans la limite du nouveau plafond. Un changement de réglage s’applique la semaine suivante.');
}
// Robinet annuel des entreprises publiques (Finances › Budget) : même modèle que le plafond des Travaux publics
function entCapHtml() {
  const c = entCapCfg(), E = entCapState(), cap = E.cap || entCapAmount(), left = cap - E.spent, B = E.base;
  const weeks = state.history.filter(r => r.gdp !== undefined).length, early = c.mode !== 'absolute' && !B && weeks < WORKS_CAP.minStatWeeks;
  const of = (k, label) => B ? `${fmt(c[k] * 100)} % ${label} de ${B.year}, ${fmt(k === 'publicShare' ? B.publicSpending : B.gdp)}`
    : `${fmt(c[k] * 100)} % ${label} des 12 derniers mois, ${fmt(k === 'publicShare' ? publicSpendingYear() : gdpYear())} (première année, annualisés : le plafond suit les statistiques)`;
  const base = c.mode === 'publicShare' ? of('publicShare', 'des dépenses publiques') : c.mode === 'gdpShare' ? of('gdpShare', 'du PIB') : 'valeur fixée par le gouvernement';
  const modeSel = `<select data-ent-cap="mode">${Object.entries(WORKS_CAP_MODES).map(([k, l]) => `<option value="${k}"${c.mode === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const val = c.mode === 'absolute' ? `<input type="number" min="0" step="1000" value="${Math.round(c.absolute)}" data-ent-cap="absolute" class="small" style="width:7em"> par an`
    : `<input type="number" min="0" max="100" step="1" value="${Math.round(c[c.mode] * 100)}" data-ent-cap="${c.mode}" class="small"> %`;
  let html = `<h3>${ENT_CAP_PAGE}</h3><table>` + row('Mode', modeSel) + row('Valeur', val);
  html += row(`Plafond de l’exercice ${E.year}`, `<b>${fmt(cap)}</b> <small>(${early ? `valeur absolue tant que le pays n’a pas ${fmt(WORKS_CAP.minStatWeeks)} semaines de statistiques` : base})</small>`);
  html += row('Versé depuis le 1er janvier', `${fmt(E.spent)} ${bar(cap > 0 ? Math.min(1, E.spent / cap) : 1, `${fmt(cap > 0 ? E.spent / cap * 100 : 100)} %`)}`);
  html += row('Reste', left > 0 ? fmt(left) : `<span class="warn">robinet fermé : plus d’avance jusqu’au 1er janvier ${E.year + 1}</span>`);
  html += '</table>';
  const by = Object.entries(E.by || {}).filter(([, b]) => (b.advance || 0) + (b.topup || 0) >= 0.5);
  html += by.length ? '<table class="grid"><tr><th>Entreprise</th><th>Avances</th><th>Compléments de chantiers</th><th>Total</th><th>Avance à rembourser</th><th>Vit d’avances (4 sem.)</th></tr>'
    + by.sort((a, b) => (b[1].advance + (b[1].topup || 0)) - (a[1].advance + (a[1].topup || 0))).map(([t, b]) => {
      const ent = state.enterprises[t] || {}, drink = (ent.advHist || []).reduce((s, x) => s + x, 0);
      return `<tr><td>${ENTERPRISES[t] ? ENTERPRISES[t].name : t}</td><td>${fmt(b.advance || 0)}</td><td>${fmt(b.topup || 0)}</td><td>${fmt((b.advance || 0) + (b.topup || 0))}</td><td>${fmt(ent.advance || 0)}</td><td>${drink >= 1 ? `<span class="warn">${fmt(drink)}</span>` : '—'}</td></tr>`;
    }).join('') + '</table>' : note('Aucun versement cette année : les entreprises publiques vivent de leurs ventes.');
  const H = state.entCapHist || [];
  if (H.length) html += '<table class="grid"><tr><th>Exercice</th><th>Mode</th><th>Plafond</th><th>Versé</th><th>Part du plafond</th><th>Robinet fermé</th></tr>'
    + H.slice().reverse().map(r => `<tr><td>${r.year}</td><td>${WORKS_CAP_MODES[r.mode] || ''}</td><td>${fmt(r.cap)}</td><td>${fmt(r.spent)}</td><td>${r.cap > 0 ? fmt(r.spent / r.cap * 100) + ' %' : ''}</td><td>${r.cuts ? 'oui' : 'non'}</td></tr>`).join('') + '</table>';
  return html + note(`Le robinet compte ce que le Trésor verse sur l’année civile aux entreprises publiques de production : les avances de trésorerie (quand leurs ventes ne paient plus leurs charges) et les compléments des chantiers programmés. Pas la ${DISTRIBUTION.name} ni la ${NATIONAL_TRANSPORT.name}, ni le fonds de roulement d’un site neuf. Trois modes, comme le plafond des Travaux publics : une valeur absolue, une part des dépenses publiques, ou un pourcentage du PIB (fixés pour l’année sur l’année close). Avant d’en arriver là, une entreprise qui vit d’avances réduit d’elle-même ses sites en effectif automatique, jusqu’au plancher de l’État (autocontrôle). Robinet fermé : l’avance de la semaine est la dernière, et l’entreprise ramène aussitôt tous ses sites, fixes compris et sous le plancher s’il le faut, à ce que ses ventes paient. Au 1er janvier, le compteur repart de zéro ; les sites réduits en effectif automatique réembauchent quand leurs ventes le permettent, les sites fixes attendent votre décision.`);
}
// Défaut du Trésor (Finances › Trésor) : ce qui n'est pas payé, les chantiers suspendus faute de fonds, leur reprise, où libérer des ressources
function treasuryDefaultHtml() {
  const causes = treasuryDefaultCauses(), E = state.defaultEpisode;
  let html = '<h3>Défaut du Trésor</h3>';
  html += causes.length
    ? `<p><span class="stamp">Défaut</span> ${E ? `depuis le ${shortDate(E.day)}` : 'cette semaine'} : ${causes.join(' ; ')}.</p>`
    : '<p>Le Trésor paie tout : pas d’arriéré, pas de chantier suspendu faute de trésorerie.</p>';
  const held = heldProjects().sort((a, b) => (a.startDay ?? a.id) - (b.startDay ?? b.id) || a.id - b.id);
  if (held.length) {
    html += '<table class="grid"><tr><th>Chantier (le plus ancien d’abord)</th><th>Porteur</th><th>État</th><th>Suspendu le</th><th>Avancement</th><th>Un mois de dépenses à la reprise</th></tr>'
      + held.map(p => `<tr><td><a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a></td><td>${bureauName(p.ministry)}</td><td>${blockStamp(p.blockers.length ? p.blockers : ['suspendu : fonds'])} ${p.hold.cause}</td><td>${shortDate(p.hold.day)}</td><td>${fmt(p.progress * 100)} %</td><td>${fmt(projectMonthNeed(p))}</td></tr>`).join('') + '</table>';
    const t = held.filter(p => p.hold.kind === 'treasury');
    if (t.length) html += `<p>Fonds disponibles pour la reprise : <b>${fmt(Math.max(0, resumeFunds()))}</b> <small>(trésorerie ${fmt(state.treasury)}, moins arriérés et pénalités dues, moins une réserve de ${fmt(BUDGET.resumeMonths)} mois de dépenses récurrentes)</small>. Le plus ancien, ${t[0].name}, reprend quand ils couvrent ${fmt(projectMonthNeed(t[0]))}.</p>`;
  }
  if (causes.length || held.length) html += `<p>Libérer des ressources : ${button('goto', 'Budgets des ministères', 'data-id="finance" data-sec="Budget"')} ${button('goto', 'File des chantiers', 'data-id="construction" data-page="Projets"')} ${button('goto', 'Dette', 'data-id="finance" data-sec="Dette"')}</p>`;
  html += note('Défaut du Trésor : il ne peut plus payer une dépense (dépenses en capital sans financement, salaires et fonctionnement, pénalités commerciales, mensualités d’un prêt). À l’entrée en défaut, la partie se met en pause et cette page s’ouvre, une seule fois par épisode : la pause revient seulement après un retour à la solvabilité. Les chantiers publics sont suspendus un ministère par semaine, dans cet ordre : ' + STOP_ORDER.map(bureauName).join(', ') + ' ; un chantier suspendu garde son avancement, ne paie ni ouvriers ni vivres, et rien de nouveau ne démarre. Ils reprennent seuls, le plus ancien d’abord, quand les fonds couvrent un mois de leurs dépenses au-delà d’une réserve d’un mois de dépenses récurrentes.');
  return html;
}
// Entrée en défaut du Trésor (appelée par la simulation, une fois par épisode) : pause, et la page du défaut aux Finances
function treasuryDefaultAlarm(causes) {
  setSpeed(0);
  ui.project = null; ui.enterprise = null; ui.cellView = null; ui.fullscreen = false;
  ui.bureau = 'finance'; ui.tab = 0;
  ui.portfolio = ui.portfolio || {}; ui.portfolio.finance = 'finance';
  ui.secs.finance = 'Trésor';
  ui.subs = ui.subs || {}; ui.subs['finance|Trésor'] = 'Défaut du Trésor';
  toast(`Défaut du Trésor : partie en pause. ${causes[0][0].toUpperCase() + causes[0].slice(1)}.`);
}
// Ventes d'un bien en une ligne (fiche de site, case) : le mois écoulé, l'invendu
function salesBrief(g) {
  const x = salesOf(g), M = Object.keys(x.lastMonth).length ? x.lastMonth : x.month;
  const dom = M.domesticQ || 0, exp = M.exportQ || 0, unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
  return `vendu ${qtyLabel(g, dom + exp)} ${Object.keys(x.lastMonth).length ? 'le mois dernier' : 'ce mois-ci'}${exp > 0.5 ? ` (dont ${qtyLabel(g, exp)} exportés)` : ''}, recette ${fmt((M.domesticV || 0) + (M.exportV || 0))} ; ${qtyLabel(g, unsold)} invendus${x.piling ? ' — le stock s’accumule' : ''}`;
}
const producedGoods = () => [...new Set(Object.values(FACILITIES).map(f => f.output))].filter(g => sellersOf(g).length || state.sales && state.sales[g]);
// Ventes par produit (Commerce) : production, ventes intérieures, exportations par pays, stock, prix obtenu, recettes
function salesTableHtml() {
  const goods = producedGoods();
  if (!goods.length) return '<h3>Ventes par produit</h3>' + note('Aucune production locale pour l’instant.');
  let html = '<h3>Ventes par produit</h3><table class="grid"><tr><th>Produit</th><th>Production (mois)</th><th>Ventes intérieures (mois)</th><th>Exportations (mois)</th><th>Stock invendu</th><th>Prix obtenu</th><th>Recette (semaine)</th><th>Recette (mois)</th></tr>';
  for (const g of goods) {
    const x = salesOf(g), done = Object.keys(x.lastMonth).length > 0, M = done ? x.lastMonth : x.month, W = x.lastWeek;
    const q = (M.domesticQ || 0) + (M.exportQ || 0), v = (M.domesticV || 0) + (M.exportV || 0);
    const to = Object.entries(M.by || {}).map(([c, n]) => `${MARKETS[c] ? MARKETS[c].name : c} ${qtyLabel(g, n)}`).join(', ');
    const unsold = sellersOf(g).reduce((t, e) => t + Math.max(0, e.unsold[g] || 0), 0);
    html += `<tr><td>${GOODS[g].name}</td><td>${qtyLabel(g, M.prodQ || 0)}</td><td>${qtyLabel(g, M.domesticQ || 0)}</td><td>${qtyLabel(g, M.exportQ || 0)}${to ? `<br><small>${to}</small>` : ''}</td>`
      + `<td class="${x.piling ? 'warn' : ''}">${qtyLabel(g, unsold)}${x.piling ? '<br><small>s’accumule sans se vendre</small>' : ''}</td><td>${q > 0 ? fmt(v / q) + ' / ' + GOODS[g].unit.replace(/s$/, '') : '—'}</td>`
      + `<td>${fmt((W.domesticV || 0) + (W.exportV || 0))}</td><td>${fmt(v)}</td></tr>`;
  }
  html += '</table>' + note('Ventes des producteurs (entreprises publiques et sociétés privées) : à l’intérieur (chantiers de l’État, Société de distribution, entreprises, commerçants) et à l’étranger. Mois écoulé, ou mois en cours avant la première fin de mois. Une alerte s’affiche (et s’inscrit au journal) quand l’invendu monte six semaines de suite sans presque rien vendre.');
  return html;
}
// Audit de la monnaie (Finances) : comptes, entrées et sorties d'or, écarts mois par mois avec leur cause probable
function auditHtml() {
  const A = state.audit;
  if (!A) return '<h3>Audit de la monnaie</h3>' + note('Pas encore d’audit.');
  const acc = moneyAccounts();
  let html = '<h3>Audit de la monnaie</h3>';
  const last = A.rows[0];
  const bad = A.rows.filter(r => Math.abs(r.gap) > AUDIT.tolerance);
  html += `<p>${bad.length ? `<span class="warn">Écart constaté sur ${fmt(bad.length)} mois (cumul ${fmtSigned(A.totalGap)}) : de la monnaie apparaît ou disparaît sans contrepartie. Détail ci-dessous et dans la console.</span>` : `Aucun écart : chaque mois, la somme des comptes = mois précédent + or entré − or sorti${last ? ` (dernier mois contrôlé : ${last.label})` : ''}.`}</p>`;
  html += '<table class="grid"><tr><th>Compte</th><th>Solde</th></tr>' + Object.entries(acc).map(([k, v]) => `<tr><td>${MONEY_LABELS[k]}</td><td class="${v < -0.5 ? 'warn' : ''}">${fmt(v)}</td></tr>`).join('')
    + `<tr><td><b>Monnaie du pays</b></td><td><b>${fmt(moneyTotal())}</b></td></tr></table>`;
  const neg = Object.entries(acc).filter(([, v]) => v < -0.5);
  if (neg.length) html += `<p class="warn">Solde négatif : ${neg.map(([k, v]) => `${MONEY_LABELS[k]} ${fmt(v)}`).join(', ')}. Un solde négatif est une dette envers les autres comptes : il doit être couvert (avance, crédit, arriérés).</p>`;
  html += `<p>Créances entre agents du pays (pas de la monnaie) : obligations et crédit de trésorerie ${fmt(state.debt.bonds.reduce((t, b) => t + b.principal, 0))} · arriérés de l’État ${fmt(state.arrears || 0)} · prêts aux sociétés ${fmt((state.firms || []).reduce((t, x) => t + (x.loan || 0), 0))} · crédit aux commerçants ${fmt(state.traders.loan || 0)} · avances du Trésor ${fmt(Object.values(state.enterprises).reduce((t, e) => t + (e.advance || 0), 0) + (state.snd.advance || 0))}.</p>`;
  const ext = state.ext;
  html += '<table class="grid"><tr><th>Or entré depuis l’ouverture de l’audit</th><th></th><th>Or sorti</th><th></th></tr>';
  const ins = Object.entries(ext.in), outs = Object.entries(ext.out);
  for (let i = 0; i < Math.max(ins.length, outs.length); i++) {
    const a = ins[i], b = outs[i];
    html += `<tr><td>${a ? EXT_LABELS[a[0]] || a[0] : ''}</td><td>${a ? fmt(a[1]) : ''}</td><td>${b ? EXT_LABELS[b[0]] || b[0] : ''}</td><td>${b ? fmt(b[1]) : ''}</td></tr>`;
  }
  html += '</table>';
  if (A.rows.length) {
    html += '<table class="grid"><tr><th>Mois</th><th>Comptes au début</th><th>Or entré</th><th>Or sorti</th><th>Comptes à la fin</th><th>Écart</th><th>Cause probable</th></tr>';
    for (const r of A.rows) html += `<tr><td>${r.label}</td><td>${fmt(r.start)}</td><td>${fmt(r.inflow)}</td><td>${fmt(r.outflow)}</td><td>${fmt(r.end)}</td>`
      + `<td class="${Math.abs(r.gap) > AUDIT.tolerance ? 'warn' : ''}">${fmtSigned(r.gap)}</td><td>${Math.abs(r.gap) > AUDIT.tolerance ? r.steps.slice(0, 3).map(([k, v]) => `${AUDIT_STEPS[k] || k} ${fmtSigned(v)}`).join(' ; ') : '—'}</td></tr>`;
    html += '</table>';
  }
  return html + note('Monnaie du pays : Trésor, entreprises publiques, Société de distribution, sociétés privées, commerçants, ménages (épargne thésaurisée, réserve privée, revenus de la semaine) et propriétaires. Elle ne change que par l’or qui entre (dotation, exportations, prêts étrangers, épargne des immigrants) ou qui sort (importations, mensualités, pénalités, missions, épargne emportée). Les comptes du mois incluent ce que le Trésor a engagé ou gagné sans l’avoir encore réglé.');
}
// PIB (Économie › Comptes de la nation) ; les ratios dette/PIB et dépenses/PIB restent aux Finances, dans la Synthèse
// PIB : vues public / privé, par secteur (avec les entités), par emploi, par ministère de tutelle (le mois, semaine × 4,33)
// V : vues du PIB (par défaut celles de la semaine, ramenées au mois) ; le rapport annuel passe les sommes de l'année (m = 1)
function gdpViewsHtml(V = state.gdpViews, m = WEEKS_PER_MONTH, per = 'Par mois') {
  if (!V) return '';
  const tot = V.total || 1, pc = v => fmt(v / tot * 100) + ' %';
  ui.gdpView = ui.gdpView || 'product';
  const tabs = [['product', 'Par produit'], ['owner', 'Public / privé'], ['sector', 'Par secteur'], ['uses', 'Par emploi'], ['ministry', 'Par ministère de tutelle']]
    .map(([k, l]) => `<button data-action="gdp-view" data-view="${k}" class="${ui.gdpView === k ? 'active' : ''}">${l}</button>`).join(' ');
  let html = `<p class="gdp-tabs">${tabs}</p>`;
  // Par produit (vue par défaut) : une ligne par type ; un clic la déplie sur les produits qui la forment, un seul type à la fois
  if (ui.gdpView === 'product') {
    const P = V.products || {};
    html += `<table class="grid fold"><tr><th>Type de produit</th><th>${per}</th><th>Part du PIB</th></tr>`;
    for (const k of Object.keys(GDP_PRODUCT_TYPES)) {
      const s = P[k];
      if (!s || Math.abs(s.total) < 1e-6) continue;
      const open = ui.gdpOpen === k;
      html += `<tr class="fold-head${open ? ' open' : ''}" data-action="gdp-type" data-type="${k}" title="${open ? 'Replier' : 'Voir les produits'}"><td><span class="fold-mark">${open ? '▾' : '▸'}</span> ${GDP_PRODUCT_TYPES[k].name}</td><td>${fmt(s.total * m)}</td><td>${pc(s.total)}</td></tr>`;
      if (open) html += Object.entries(s.items).filter(([, v]) => Math.abs(v) > 1e-6).sort((a, b) => b[1] - a[1])
        .map(([n, v]) => `<tr class="fold-item"><td>${n}</td><td>${fmt(v * m)}</td><td>${pc(v)}</td></tr>`).join('');
    }
    html += `<tr><td><b>PIB</b></td><td><b>${fmt(tot * m)}</b></td><td>100 %</td></tr></table>`;
  }
  if (ui.gdpView === 'owner') html += `<table class="grid"><tr><th>Producteur</th><th>${per}</th><th>Part</th></tr>`
    + `<tr><td>Public (État, entreprises publiques, sociétés nationales, impôts sur les produits)</td><td>${fmt(V.owner.public * m)}</td><td>${pc(V.owner.public)}</td></tr>`
    + `<tr><td>Privé (sociétés, indépendants, commerçants, logement, charroi)</td><td>${fmt(V.owner.private * m)}</td><td>${pc(V.owner.private)}</td></tr></table>`;
  if (ui.gdpView === 'sector') {
    html += `<table class="grid"><tr><th>Secteur et entités</th><th>${per}</th><th>Part</th></tr>`;
    for (const k of ['primary', 'secondary', 'tertiary', 'taxes']) {
      const s = V.sectors[k];
      if (!s) continue;
      html += `<tr class="ent-head"><td><b>${SECTOR_NAMES[k]}</b></td><td><b>${fmt(s.total * m)}</b></td><td>${pc(s.total)}</td></tr>`
        + s.items.sort((a, b) => b[1] - a[1]).map(([n, v]) => `<tr><td>${n}</td><td>${fmt(v * m)}</td><td>${pc(v)}</td></tr>`).join('');
    }
    html += '</table>';
  }
  if (ui.gdpView === 'uses') {
    const U = V.uses, L = { current: 'Dépenses courantes (ménages et État)', capital: 'Formation de capital (chantiers de l’État)', interest: 'Intérêts', investment: 'Investissement privé (chantiers des sociétés)', netExports: 'Exportations nettes' };
    const sumU = Object.values(U).reduce((t, v) => t + v, 0);
    html += `<table class="grid"><tr><th>Emploi</th><th>${per}</th><th>Part</th></tr>` + Object.keys(L).map(k => `<tr><td>${L[k]}</td><td>${fmt(U[k] * m)}</td><td>${pc(U[k])}</td></tr>`).join('')
      + `<tr><td><b>Total des emplois</b></td><td><b>${fmt(sumU * m)}</b></td><td></td></tr><tr><td><small>Écart avec la production (stocks qui varient, récolte mangée en nature, épargne)</small></td><td><small>${fmtSigned((tot - sumU) * m)}</small></td><td></td></tr></table>`;
  }
  if (ui.gdpView === 'ministry') html += `<table class="grid"><tr><th>Ministère de tutelle</th><th>${per}</th><th>Part</th></tr>`
    + Object.entries(V.ministries).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<tr><td>${bureauName(id)}</td><td>${fmt(v * m)}</td><td>${pc(v)}</td></tr>`).join('') + '</table>';
  return html;
}
function gdpHtml() {
  const y = gdpYear(), mo = gdpMonth(), pop = totalPopulation(), yi = gdpYear('gdpIncome');
  const weeks = state.history.filter(r => r.gdp !== undefined).length;
  let html = '<h3>Produit intérieur brut</h3><table>';
  html += row('PIB du mois (4 dernières semaines)', fmt(mo));
  const F = gdpFiscal(), pct = v => `${fmtSigned(v * 100)} %`;
  html += row(`PIB en glissement annuel (${weeks >= WEEKS_PER_YEAR ? '12 derniers mois' : `annualisé sur ${fmt(weeks)} semaines`})`,
    `<b>${fmt(y)}</b>${F.yoy !== null ? ` <small>(${pct(F.yoy)} sur les 12 mois d’avant)</small>` : ''}`);
  html += row(`PIB de l’année fiscale ${F.year - 1} (close)`, F.prevTotal !== null ? fmt(F.prevTotal) : '<small>pas encore connu</small>');
  html += row(`Année fiscale ${F.year} à ce jour (${fmt(F.weeks)} semaines)`, `${fmt(F.ytd)}${F.prevSame !== null ? ` <small>· même période en ${F.year - 1} : ${fmt(F.prevSame)}${F.growth !== null ? `, soit ${pct(F.growth)}` : ''}</small>` : ''}`);
  html += row(`Projection de l’année fiscale ${F.year}`, `<b>${fmt(F.projection)}</b> <small>${F.growth !== null ? `(${F.year - 1} × la croissance à période égale)` : '(annualisée : pas d’année close pour comparer)'}</small>`);
  html += row('PIB par habitant', fmt(pop ? y / pop : 0) + ' par an');
  if (!hqBuilt('economy')) return html + '</table>' + `<p><span class="stamp">Bloqué</span> Ni vérification par les revenus, ni PIB par produit, par secteur ou par ministère tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
  html += row('Vérification par les revenus', `${fmt(yi)} <small>(écart ${fmtSigned(yi - y)} : salaires dus non payés, ou arriérés payés)</small>`);
  html += row('Ratios des finances publiques', `dette et dépenses publiques en % du PIB ${goBtn('Finances', 'finance', 'Secrétariat général', 'Synthèse')}`);
  html += '</table>';
  if (state.gdpParts && state.gdpIncome) {
    const P = state.gdpParts, I = state.gdpIncome, m = WEEKS_PER_MONTH;
    const pk = Object.keys(GDP_PARTS), ik = Object.keys(GDP_INCOME);
    html += '<table class="grid"><tr><th>Par la production (semaine × 4,33)</th><th>Par mois</th><th>Par les revenus</th><th>Par mois</th></tr>';
    for (let i = 0; i < Math.max(pk.length, ik.length); i++) {
      html += `<tr><td>${pk[i] ? GDP_PARTS[pk[i]] : ''}</td><td>${pk[i] ? fmt(P[pk[i]] * m) : ''}</td><td>${ik[i] ? GDP_INCOME[ik[i]] : ''}</td><td>${ik[i] ? fmt(I[ik[i]] * m) : ''}</td></tr>`;
    }
    html += `<tr><td><b>Total</b></td><td><b>${fmt(Object.values(P).reduce((t, v) => t + v, 0) * m)}</b></td><td><b>Total</b></td><td><b>${fmt(Object.values(I).reduce((t, v) => t + v, 0) * m)}</b></td></tr></table>`;
  }
  html += gdpViewsHtml();
  return html + note('Production : valeur de la production au prix du marché moins les achats d’intrants, de transport et d’outils ; salaires des chantiers ; services publics au coût ; marges ; loyers ; transport privé ; plus douane, droit de sortie et droits de quai. Revenus : salaires réellement reçus, revenu des indépendants (récolte mangée en nature et ventes), excédent des entreprises, marges, loyers et services, impôts sur les produits. Les importations et la dotation de la commission n’en font pas partie.');
}
// Balance des paiements (Finances), tirée des mêmes flux d'or que l'audit de la monnaie : le total est la variation de l'or du pays
const BOP_LINES = [
  ['Exportations', r => r.inK.exports || 0],
  ['Importations', r => -(r.outK.imports || 0)],
  ['Dotation de la commission', r => r.inK.endowment || 0],
  ['Épargne apportée par les immigrants', r => r.inK.immigrants || 0],
  ['Envois des travailleurs sous contrat', r => -(r.outK.remittances || 0)],
  ['Épargne emportée au départ', r => -(r.outK.departures || 0)],
  ['Prêts étrangers reçus', r => r.inK.loans || 0],
  ['Prêts étrangers remboursés', r => -(r.outK.loanPaid || 0)],
  ['Intérêts payés à l’étranger', r => -(r.outK.loanInterest || 0)],
  ['Pénalités et garanties', r => -((r.outK.penalties || 0) + (r.outK.guarantee || 0))],
  ['Missions et passages subventionnés', r => -(r.outK.foreign || 0)],
];
function bopHtml() {
  const rows = ((state.audit || {}).rows || []).filter(r => r.inK).slice(0, 6);
  const acc = moneyAccounts();
  let html = '<h3>Balance des paiements</h3>';
  html += `<p>Or du pays : <b>${fmt(moneyTotal())}</b> — Trésor ${fmt(acc.treasury)} · entreprises publiques ${fmt(acc.enterprises + acc.snd)} · ménages ${fmt(acc.households + acc.owners)} · commerçants ${fmt(acc.traders)} · sociétés privées ${fmt(acc.firms)}.</p>`;
  if (!rows.length) return html + note('Première balance à la fin du premier mois.');
  html += '<table class="grid"><tr><th></th>' + rows.map(r => `<th>${r.label}</th>`).join('') + '</tr>';
  const lines = [...BOP_LINES.slice(0, 2), ['<i>Solde commercial</i>', r => (r.inK.exports || 0) - (r.outK.imports || 0)], ...BOP_LINES.slice(2)];
  for (const [label, f] of lines) {
    if (!rows.some(r => Math.abs(f(r)) >= 0.5) && !label.startsWith('<i>')) continue;
    html += `<tr><td>${label}</td>` + rows.map(r => `<td class="${f(r) < 0 ? 'warn' : ''}">${fmtSigned(f(r))}</td>`).join('') + '</tr>';
  }
  html += '<tr><td><b>Variation de l’or du pays</b></td>' + rows.map(r => `<td><b>${fmtSigned(r.inflow - r.outflow)}</b></td>`).join('') + '</tr>';
  html += '<tr><td><small>Contrôle : variation des comptes</small></td>' + rows.map(r => `<td><small>${fmtSigned(r.end - r.start)}</small></td>`).join('') + '</tr></table>';
  return html + note('Par mois. La douane payée sur les importations reste dans le pays (elle va au Trésor) : seuls la valeur et le fret sortent. La variation de l’or doit égaler la variation des comptes ; sinon, l’audit de la monnaie signale l’écart.');
}
// Or payé à l'étranger pour une unité importée : valeur et fret, sans la douane (qui reste au Trésor)
const goldPrice = g => { const b = bestRoute(g); if (!b) return GOODS[g].importPrice; const q = importQuote(g, 1, b.route); return q.value + q.freight; };
// Délai de retour en or d'un investissement : ce qu'il coûte en importations (matériaux que le pays n'a ni en stock ni en
// production), comparé à ce qu'il rapporte chaque année en exportations ou évite en importations (moins ses intrants importés)
function goldReturn(materials, tpl) {
  let cost = 0;
  for (const [m, q] of Object.entries(materials || {})) {
    const local = physicalStock(m) + localOutput(m) * WEEKS_PER_MONTH * 3;
    cost += Math.max(0, q - local) * goldPrice(m);
  }
  const fac = tpl && tpl.effect && tpl.effect.facility;
  if (!fac) return { cost, gain: 0, years: null, text: `coût en or ≈ ${fmt(cost)} ; ne rapporte pas d’or directement` };
  const def = FACILITIES[fac], g = def.output;
  const out = siteOutputMonth(def);
  const unit = GOODS[g].exportOnly ? GOODS[g].importPrice : goldPrice(g); // exporté au prix mondial, ou importation évitée
  const crew = Object.values(def.start).reduce((s, n) => s + n, 0);
  let inputs = crew * ENTERPRISE.toolWearPerWorkerMonth * goldPrice('tools');
  for (const [gi, per] of Object.entries(inputsOf(def))) if (!GOODS[gi].localOnly && localOutput(gi) * WEEKS_PER_MONTH < out * per) inputs += out * per * goldPrice(gi);
  const gain = (out * unit - inputs) * 12;
  const years = gain > 0 ? cost / gain : null;
  const how = GOODS[g].exportOnly ? 'en exportations' : 'en importations évitées';
  return { cost, gain, years, text: `coût en or ≈ ${fmt(cost)} ; rapporte ≈ ${fmt(gain)} par an ${how} ; retour en or ${years === null ? 'jamais' : years < 0.1 ? 'immédiat' : `en ${years < 10 ? years.toFixed(1).replace('.', ',') : fmt(years)} an${years >= 2 ? 's' : ''}`}` };
}

// Projection sur cinq ans (Finances)
function projectionHtml() {
  const P = budgetProjection();
  const m = autonomyMonths();
  let html = `<h3>Projection sur 5 ans</h3><p>Autonomie de trésorerie : <b>${autonomyText(m)}</b> (trésorerie ${fmt(state.treasury)} ÷ besoin de financement ${fmtSigned(financingNeed())} par mois). `
    + (P.trouble ? `<span class="warn">Si rien ne change, la trésorerie serait épuisée en ${P.trouble}.</span>` : 'Si rien ne change, la trésorerie tient sur les cinq ans.') + '</p>';
  html += '<table class="grid"><tr><th>Année</th><th>Recettes propres</th><th>Dotation</th><th>Fonctionnement et intérêts</th><th>Investissements engagés</th><th>Échéances de dette</th><th>Solde</th><th>Trésorerie en fin d’année</th></tr>';
  for (const r of P.rows) html += `<tr><td>${r.year}${r === P.rows[0] ? ' <small>(reste de l’année)</small>' : ''}</td><td>${fmt(r.own)}</td><td>${fmt(r.endowment)}</td><td>${fmtSigned(-r.opex)}</td><td>${fmtSigned(-r.invest)}</td><td>${fmtSigned(-r.debt)}</td>`
    + `<td class="${r.balance < 0 ? 'warn' : ''}">${fmtSigned(r.balance)}</td><td class="${r.cash < 0 ? 'warn' : ''}">${fmt(r.cash)}</td></tr>`;
  html += '</table>';
  return html + note('Hypothèses : recettes propres et fonctionnement au rythme de la semaine écoulée ; dotation selon le calendrier de la commission (' + ENDOWMENT.map(e => `${fmt(e.amount)} jusqu’à l’an ${e.upToYear}`).join(', ') + ', puis rien) ; investissements engagés : le reste à payer des chantiers publics en cours, réparti jusqu’à leur fin prévue ; échéances : obligations, crédit de trésorerie et mensualités des prêts étrangers. Les nouveaux chantiers, emprunts et réformes n’y sont pas.');
}
// Politique du capital des entreprises publiques (Finances) : dividende, réserve de sécurité, agrandissements automatiques
// Doctrine industrielle (choix fondateur de l'Économie) : qui décide pour les entreprises publiques
function doctrineLine() {
  const d = fxS('entDoctrine'), F = (state.foundings || {}).economy;
  const txt = d === 'etat' ? 'État entrepreneur. Vous choisissez où bâtir les nouveaux sites et quand les agrandir ; vous réglez l’emploi de chaque site à votre guise (fixe par défaut, ou automatique au-dessus d’un plancher). Les entreprises ne bâtissent rien d’elles-mêmes.'
    : d === 'mixte' ? 'mixte. Sur leurs bénéfices, les entreprises montent leurs sites de niveau, et bâtissent un site neuf là où elles le choisissent quand tous leurs sites sont à leur niveau maximal ; elles embauchent selon leurs ventes, sans descendre sous le plancher que vous fixez à chaque site (au plus la moitié de son effectif maximal). Vous pouvez bâtir de nouveaux sites, pas les agrandir, et vous n’imposez pas leur effectif.'
    : d === 'privee' ? 'initiative privée. Les sites publics ne grandissent plus et leurs effectifs suivent les ventes ; le privé prend le relais.'
    : `${F && F.done ? 'celle d’origine (partie commencée avant la v3)' : 'pas encore choisie (cérémonie de l’Économie)'}. Les entreprises embauchent selon leurs ventes et s’agrandissent par niveaux sur leurs bénéfices.`;
  const E = entCapState(), cap = E.cap || entCapAmount();
  return `<p><b>Doctrine industrielle</b> : ${txt}</p><p>Garde-fous, quelle que soit la doctrine : une entreprise qui vit d’avances du Trésor réduit d’elle-même ses sites automatiques (autocontrôle) ; le robinet annuel des Finances borne ces avances (${fmt(E.spent)} versés sur ${fmt(cap)} en ${E.year}). ${goBtn('Robinet', 'finance', 'Budget', ENT_CAP_PAGE)}</p>`;
}
// Croissance d'une entreprise publique sur ses bénéfices, lue en direct (la doctrine s'applique dès la cérémonie)
function growthStatus(t) {
  const e = state.enterprises[t], busy = state.projects.find(p => p.entType === t && p.status === 'active');
  if (busy) return `en chantier : ${busy.name} (${fmt(busy.progress * 100)} %)`;
  const st = entInvestStatus(t);
  if (!st.ok) return `<small>${st.why}</small>`;
  if (e.investFail) return `<small>${e.investFail}</small>`;
  return st.newSite ? 'nouveau site possible au prochain mois' : `${facilityName(st.site)} : niveau ${fmt((st.site.level || 1) + 1)} possible au prochain mois`;
}
function capitalPolicyHtml() {
  const ents = Object.keys(state.enterprises);
  const entCash = ents.reduce((t, k) => t + state.enterprises[k].cash, 0) + state.snd.cash;
  let html = '<h3>Politique du capital</h3>';
  html += `<div class="form">Dividende <input type="number" min="0" max="100" step="5" value="${Math.round(state.dividendRate * 100)}" data-rate="dividend" class="small"> % des bénéfices du mois · Réserve de sécurité <input type="number" min="0" max="24" step="1" value="${entReserveMonths()}" data-rate="entReserve" class="small"> mois de salaires</div>`;
  html += `<table class="grid"><tr><th>Trésor</th><th>Entreprises publiques (Société comprise)</th><th>Ensemble</th></tr><tr><td>${fmt(state.treasury)}</td><td>${fmt(entCash)}</td><td><b>${fmt(state.treasury + entCash)}</b></td></tr></table>`;
  if (ents.length) {
    html += '<table class="grid"><tr><th>Entreprise</th><th>Trésorerie</th><th>Réserve de sécurité</th><th>Disponible pour investir</th><th>Marge (3 derniers mois)</th><th>Croissance sur ses bénéfices</th></tr>';
    for (const t of ents) {
      const e = state.enterprises[t], res = entSafetyReserve(t);
      html += `<tr><td>${ENTERPRISES[t].name}</td><td>${fmt(e.cash)}</td><td>${fmt(res)}</td><td>${fmt(Math.max(0, e.cash - res))}</td><td>${(e.marginHist || []).slice(0, 3).map(v => fmtSigned(v)).join(' · ') || '—'}</td>`
        + `<td>${growthStatus(t)}</td></tr>`;
    }
    html += '</table>';
  }
  return html + doctrineLine() + note(`Chaque mois, chaque entreprise publique verse le dividende au Trésor, garde sa réserve de sécurité, et le reste de ses bénéfices finance automatiquement sa croissance (selon la doctrine industrielle : en doctrine mixte, monter un site d’un niveau, ou bâtir un site neuf quand tous sont à leur niveau maximal ; rien en État entrepreneur ni en initiative privée ; avant le choix de la doctrine, l’agrandissement d’un site), aux mêmes conditions que le privé : marge positive depuis ${fmt(ENTERPRISE.investMonths)} mois, invendu sous ${fmt(ENTERPRISE.maxStockMonths)} mois de production, actifs libres pour les nouveaux postes, matériaux présents dans le pays. L’agrandissement reste un chantier : l’entreprise achète les matériaux et embauche elle-même.`);
}
// Répartition annuelle de l'excédent des sociétés publiques (patch v2, Finances) : au bilan, par société, l'excédent de
// trésorerie au-delà d'un seuil de sécurité (mois de charges) se répartit en dividende, réserve, et programme d'expansion.
function annualPayoutsHtml() {
  const explain = note(`Au bilan annuel, l’excédent de trésorerie d’une société publique au-delà de ${fmt(ANNUAL_PAYOUT.reserveMonths)} mois de charges se répartit en dividende (${fmt(ANNUAL_PAYOUT.dividendShare * 100)} % au Trésor), réserve (${fmt(ANNUAL_PAYOUT.reserveShare * 100)} % gardée dans la société) et programme d’expansion (${fmt(ANNUAL_PAYOUT.expansionShare * 100)} %). Le budget d’expansion est bloqué aussitôt et finance autant de chantiers que possible (agrandissements d’abord, puis de nouvelles exploitations), programmés à intervalles réguliers sur l’année qui vient. Si le coût réel d’un chantier dépasse la somme prévue (le prix a monté), le Trésor complète ; si un chantier devient impossible (case indisponible), sa somme reste bloquée.`);
  const P = state.lastPayouts;
  let html = '<h3>Répartition annuelle</h3>';
  if (!P || !P.list.length) { html += note('Rien réparti pour l’instant : au prochain bilan, le 1er janvier.'); }
  else {
    html += `<p class="sub">Bilan de ${P.year}.</p>`;
    html += '<table class="grid"><tr><th>Société</th><th>Charges mensuelles</th><th>Seuil de sécurité</th><th>Excédent</th><th>Dividende</th><th>Réserve</th><th>Budget d’expansion</th><th>Chantiers programmés</th></tr>';
    for (const info of P.list) html += `<tr><td>${ENTERPRISES[info.type].name}</td><td>${fmt(info.charges)}</td><td>${fmt(info.threshold)}</td><td>${fmt(info.surplus)}</td><td>${fmt(info.dividend)}</td><td>${fmt(info.reserve)}</td><td>${fmt(info.budget)}</td><td>${fmt(info.n)}</td></tr>`;
    html += '</table>';
  }
  // Calendrier des chantiers programmés : toutes les sociétés, tant qu'il reste un programme en cours
  const items = [];
  for (const t in state.enterprises) for (const s of ((state.enterprises[t].expansion || {}).schedule || [])) items.push({ t, ...s });
  html += '<h4>Calendrier des chantiers programmés</h4>';
  if (!items.length) html += note('Aucun programme d’expansion en cours.');
  else {
    html += '<table class="grid"><tr><th>Société</th><th>Échéance</th><th>Genre</th><th>Somme débloquée</th><th>État</th></tr>';
    for (const s of items.sort((a, b) => a.dueDay - b.dueDay)) html += `<tr><td>${ENTERPRISES[s.t].name}</td><td>${shortDate(s.dueDay)}</td><td>${s.kind === 'expand' ? 'agrandissement' : s.kind === 'extension' ? 'extension du bâtiment' : 'nouvelle exploitation'}</td>`
      + `<td>${fmt(s.cost)}${s.realCost && s.realCost > s.cost + 0.5 ? ` <small>(réel ${fmt(s.realCost)}, Trésor +${fmt(s.realCost - s.cost)})</small>` : ''}</td>`
      + `<td>${s.status === 'launched' ? '<span class="stamp blue">Lancé</span>' : s.status === 'impossible' ? `<span class="stamp">Impossible</span> <small>${s.why || ''}</small>` : 'en attente'}</td></tr>`;
    html += '</table>';
  }
  return html + explain;
}
// ---------- Économie › Production et coûts › Structure des coûts (remplace « Coûts de production comparés ») ----------
// Pour chaque produit de l'économie : 1) son coût théorique (un site type à son effectif de départ, aux rendements du moment,
// améliorations au point comprises : main-d'œuvre par compétence, intrants chacun à son propre coût théorique quand sa filière existe,
// usure des outils, transport jusqu'au lieu choisi) ; 2) son prix réel s'il est fabriqué à Rasi (prix intérieur, coût de revient
// moyen sur 8 semaines, marge, sites) ; 3) la comparaison internationale (prix mondial, parité import au port et rendue au lieu,
// prix d'un acheteur connu). Le prix d'un pays précis reste caché tant qu'une mission, une étude, une offre ou un contrat ne l'a pas dit.
const LAND_RATE = 0.7; // transport terrestre de référence : par tonne et par km
const kmCells = (a, b) => { const d = travelDays(a, b); return isFinite(d) ? d * WALK_KM_PER_DAY : null; };
// Le nord : le poste frontière s'il existe, sinon la case de terre la plus au nord sur l'axe du col
function northCell() {
  if (borderDepot()) return cellOf(borderDepot());
  return state.cells.filter(c => isLandCell(c) && isFinite(travelDays(homeCell(), c))).sort((a, b) => a.y - b.y || Math.abs(a.x - state.landing.x) - Math.abs(b.x - state.landing.x))[0];
}
const COST_PLACES = { port: 'au port d’arrivée', north: 'au nord', cell: 'sur la case choisie' };
function costPlace() {
  const k = ui.costPlace || 'port', sel = typeof selected !== 'undefined' && selected && isLandCell(selected) ? selected : null;
  if (k === 'north') return { key: k, cell: northCell(), name: 'au nord' };
  if (k === 'cell' && sel) return { key: k, cell: sel, name: `en ${cellName(sel)}` };
  return { key: 'port', cell: cellOf(portDepot()), name: 'au port d’arrivée', missing: k === 'cell' };
}
const producerType = g => Object.keys(FACILITIES).find(k => FACILITIES[k].output === g);
// Coût théorique d'une unité, sans transport : main-d'œuvre, usure des outils, intrants (null si aucun site ne le produit)
function theoCost(g, seen = new Set()) {
  const type = producerType(g);
  if (!type || seen.has(g)) return null;
  seen.add(g);
  const def = FACILITIES[type];
  const fx = techEffects({ techs: Object.fromEntries(Object.keys(TECHS).filter(k => TECHS[k].type === type && techDone(k)).map(k => [k, { practice: 1 }])) });
  const out = siteOutputMonth(def) * fx.output;
  if (!(out > 0)) return null;
  const labor = {};
  for (const [q, n] of Object.entries(def.start)) if (n) labor[q] = n * WAGES[q] / out;
  const crew = Object.values(def.start).reduce((t, n) => t + n, 0);
  const tools = crew * ENTERPRISE.toolWearPerWorkerMonth * marketPrice('tools') / out;
  const inputs = {};
  for (const [gi, per] of Object.entries(inputsOf(def))) {
    const sub = theoCost(gi, new Set(seen)), qty = per * (fx.inputs[gi] || 1);
    inputs[gi] = { qty, unit: sub ? sub.total : marketPrice(gi), own: !!sub };
  }
  const laborT = Object.values(labor).reduce((t, v) => t + v, 0), inputsT = Object.values(inputs).reduce((t, x) => t + x.qty * x.unit, 0);
  return { type, labor, laborT, tools, inputs, inputsT, total: laborT + tools + inputsT, techs: Object.keys(TECHS).filter(k => TECHS[k].type === type && techDone(k)) };
}
// D'où part le produit : le site du pays le plus proche du lieu ; sans site, le gisement confirmé le plus proche ; sinon sur place
function costSource(g, place) {
  const type = producerType(g), sites = state.facilities.filter(f => f.type === type && !f.ruin);
  const near = xs => xs.map(c => ({ c, d: travelDays(c, place) })).filter(x => isFinite(x.d)).sort((a, b) => a.d - b.d)[0];
  const s = near(sites.map(cellOf));
  if (s) return { cell: s.c, how: `site ${cellName(s.c)}` };
  const dep = (PROJECTS[facilityTemplate(type)] || {}).site;
  if (DEPOSITS[dep]) { const d = near(state.cells.filter(c => c.found === dep)); return d ? { cell: d.c, how: `gisement ${cellName(d.c)}` } : { cell: null, how: 'aucun gisement confirmé' }; }
  return { cell: place, how: 'site supposé sur place' };
}
// Les prix d'achat connus d'un bien (départ Rasi), pays par pays : contrats, lignes d'accords, offres, dossiers de marché
function knownBuyerPrices(g) {
  const out = [];
  for (const c of state.contracts || []) if (c.good === g && c.endDay > state.day) out.push({ country: c.partner, price: c.price, from: 'contrat' });
  for (const a of state.agreements || []) if (a.endDay > state.day) for (const l of a.lines || []) if (l.good === g && l.side === 'buy' && l.price) out.push({ country: a.country, price: l.price, from: 'accord' });
  for (const o of state.offers || []) if (o.good === g && o.kind === 'buyer' && o.price) out.push({ country: o.country, price: o.price, from: 'offre' });
  for (const [c, f] of Object.entries(state.marketFiles || {})) for (const b of f.buys || []) if (b.good === g) out.push({ country: c, price: b.price[1], low: b.price[0], from: 'étude de marché' });
  return out.sort((a, b) => b.price - a.price);
}
function costStructure() {
  const P = costPlace(), port = cellOf(portDepot());
  const kmPortPlace = kmCells(port, P.cell) ?? 0;
  const rows = [];
  for (const ptype of Object.keys(GDP_PRODUCT_TYPES)) for (const type of GDP_PRODUCT_TYPES[ptype].sites || []) {
    const g = FACILITIES[type].output;
    if (!GOODS[g] || rows.some(r => r.g === g)) continue;
    const T = theoCost(g), src = costSource(g, P.cell), t = GOODS[g].tons;
    const km = src.cell ? kmCells(src.cell, P.cell) : null, kmPort = src.cell ? kmCells(src.cell, port) : null;
    const transport = km === null ? null : t * km * LAND_RATE;
    const sites = state.facilities.filter(f => f.type === type && !f.ruin).length;
    const real = sites ? { price: marketPrice(g), unit: avgUnitCost(g), sites } : null;
    const world = GOODS[g].importPrice, imports = !GOODS[g].localOnly && !GOODS[g].exportOnly;
    const parityPort = imports ? importParity(g) : null, parityPlace = imports ? parityPort + t * kmPortPlace * LAND_RATE : null;
    const buyers = knownBuyerPrices(g), best = buyers[0] || null;
    const atPlace = T && transport !== null ? T.total + transport : null, atPort = T && kmPort !== null ? T.total + t * kmPort * LAND_RATE : null;
    const cheaper = atPlace !== null && parityPlace !== null && atPlace < parityPlace;
    const exportable = atPort !== null && best && best.price > atPort;
    const verdict = cheaper && exportable ? 'moins cher que l’import, exportable' : cheaper ? 'moins cher que l’import' : exportable ? 'exportable'
      : atPlace === null ? (src.cell ? 'non chiffré' : 'pas de gisement connu') : !imports && !best ? (GOODS[g].exportOnly ? 'aucun acheteur connu' : 'ne s’importe pas ; aucun acheteur connu') : 'ni l’un ni l’autre';
    rows.push({ ptype, type, g, T, src, km, transport, atPlace, atPort, real, world, imports, parityPort, parityPlace, buyers, best, cheaper, exportable, verdict });
  }
  return { place: P, rows };
}
function costStructureHtml() {
  if (!hqBuilt('economy')) return `<h3>Structure des coûts</h3><p><span class="stamp">Bloqué</span> Pas d’étude des coûts tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
  const S = costStructure(), P = S.place;
  const sel = `<select data-cost-place="1">${Object.entries(COST_PLACES).map(([k, n]) => `<option value="${k}" ${k === (ui.costPlace || 'port') ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  let html = `<h3>Structure des coûts</h3><p>Coûts rendus ${sel} <small>(${P.name}${P.missing ? ' : choisissez d’abord une case de terre sur la carte' : ''}) · par unité</small></p>`;
  html += '<table class="grid fold"><tr><th rowspan="2">Produit</th><th colspan="3">Coût théorique</th><th colspan="3">Prix réel (si produit à Rasi)</th><th colspan="4">Comparaison internationale</th></tr>'
    + `<tr><th>Au site</th><th>Transport</th><th>Rendu</th><th>Prix intérieur</th><th>Coût de revient (8 sem.)</th><th>Sites</th><th>Prix mondial</th><th>Parité import rendue</th><th>Meilleur acheteur connu</th><th>Verdict</th></tr>`;
  const v = x => x === null || x === undefined ? '—' : fmt(x);
  for (const ptype of Object.keys(GDP_PRODUCT_TYPES)) {
    const xs = S.rows.filter(r => r.ptype === ptype);
    if (!xs.length) continue;
    const open = ui.costOpen === ptype;
    html += `<tr class="fold-head${open ? ' open' : ''}" data-action="cost-fam" data-key="${ptype}" title="${open ? 'Replier' : 'Voir les produits'}"><td colspan="11"><span class="fold-mark">${open ? '▾' : '▸'}</span> <b>${GDP_PRODUCT_TYPES[ptype].name}</b> <small>${xs.map(r => `${GOODS[r.g].name.toLowerCase()} : ${r.verdict}`).join(' · ')}</small></td></tr>`;
    if (!open) continue;
    for (const r of xs) {
      const unit = GOODS[r.g].unit.replace(/s$/, ''), det = ui.costGood === r.g;
      const realP = r.real ? `${fmt(r.real.price)}` : '<small>pas produit</small>';
      const realC = r.real ? (r.real.unit !== null ? `${fmt(r.real.unit)}<br><small class="${r.real.price - r.real.unit < 0 ? 'warn' : ''}">marge ${fmtSigned(r.real.price - r.real.unit)}</small>` : '<small>pas encore de ventes</small>') : '—';
      const buyer = r.best ? `${fmt(r.best.price)}${r.best.low ? ` <small>(${fmt(r.best.low)} à ${fmt(r.best.price)})</small>` : ''}<br><small>${MARKETS[r.best.country].name}, ${r.best.from}</small>` : '<small>inconnu</small>';
      html += `<tr class="fold-item" data-action="cost-good" data-key="${r.g}" title="${det ? 'Replier' : 'Voir la décomposition'}" style="cursor:pointer"><td>${det ? '▾' : '▸'} ${GOODS[r.g].name} <small>(${unit})</small></td>`
        + `<td>${r.T ? fmt(r.T.total) : '—'}</td><td>${r.transport === null ? '<small>pas de liaison</small>' : fmt(r.transport)}<br><small>${r.src.how}</small></td><td><b>${v(r.atPlace)}</b></td>`
        + `<td>${realP}</td><td>${realC}</td><td>${r.real ? fmt(r.real.sites) : '—'}</td>`
        + `<td>${r.imports || GOODS[r.g].exportOnly ? fmt(r.world) : '<small>ne s’importe pas</small>'}</td><td>${r.imports ? fmt(r.parityPlace) : GOODS[r.g].exportOnly ? '<small>s’exporte seulement</small>' : '—'}</td><td>${buyer}</td>`
        + `<td class="${r.cheaper || r.exportable ? 'pos' : ''}">${r.verdict}</td></tr>`;
      if (det && r.T) {
        const tot = r.atPlace || r.T.total || 1, pc = x => `${fmt(x)} (${fmt(x / tot * 100)} %)`;
        const parts = [
          `main-d’œuvre ${pc(r.T.laborT)} : ${Object.entries(r.T.labor).map(([q, x]) => `${q} ${fmt(x)}`).join(', ')}`,
          ...Object.entries(r.T.inputs).map(([gi, x]) => `${GOODS[gi].name.toLowerCase()} ${pc(x.qty * x.unit)} : ${qtyLabel(gi, x.qty)} à ${fmt(x.unit)} (${x.own ? 'coût théorique' : 'prix du marché'})`),
          `usure des outils ${pc(r.T.tools)}`,
          r.transport !== null ? `transport ${pc(r.transport)} : ${fmt(r.km)} km à ${fmt(LAND_RATE)} par tonne et par km` : 'transport : pas de liaison',
        ];
        const others = r.buyers.slice(1, 4).map(b => `${MARKETS[b.country].name} ${fmt(b.price)} (${b.from})`);
        html += `<tr class="fold-item"><td colspan="11"><small>Une unité ${P.name} : ${parts.join(' ; ')}. ${r.T.techs.length ? `Améliorations au point comptées : ${r.T.techs.map(k => TECHS[k].name).join(', ')}.` : 'Aucune amélioration au point.'}`
          + `${r.imports ? ` Importé : parité ${fmt(r.parityPort)} au port d’arrivée (prix mondial, fret, douane), ${fmt(r.parityPlace)} ${P.name}.` : ''}`
          + `${r.atPort !== null && r.best ? ` À l’export, rendu au port ${fmt(r.atPort)} face à ${fmt(r.best.price)} chez ${MARKETS[r.best.country].name}.` : ''}${others.length ? ` Autres acheteurs connus : ${others.join(', ')}.` : ''}</small></td></tr>`;
      }
    }
  }
  html += '</table>';
  const unknown = Object.keys(MARKETS).filter(c => !(state.marketFiles || {})[c]);
  if (unknown.length) html += `<p>Prix des acheteurs inconnus pour ${unknown.map(c => MARKETS[c].name).join(', ')} : à faire connaître par une mission (étude de marché). ${goBtn('Relations extérieures', 'foreign', 'Missions', 'Préparer une mission')}</p>`;
  html += `<p>Historique des prix intérieurs : ${goBtn('Prix intérieurs', 'commerce', 'Marché intérieur', 'Prix intérieurs')}</p>`;
  return html + note(`Coût théorique : un site type à son effectif de départ, aux rendements du moment (améliorations au point comptées en plein), salaires, intrants (chacun à son propre coût théorique quand sa filière existe, sinon au prix du marché), usure des outils, sans marge ; puis le transport jusqu’au lieu choisi, depuis le site du pays le plus proche (ou le gisement confirmé), à ${fmt(LAND_RATE)} par tonne et par km. Prix réel : le prix intérieur et le coût de revient moyen des producteurs sur 8 semaines. Parité import : prix mondial, fret et douane au port d’arrivée, plus le transport jusqu’au lieu. Acheteur : le meilleur prix départ Rasi connu (contrat, accord, offre, étude de marché) ; le prix des autres pays reste inconnu tant qu’une mission ne l’a pas rapporté. Chiffres non retouchés : si une filière n’est compétitive que loin des ports, ou pas du tout, c’est ce que disent les paramètres.`);
}
const hintsText = c => Object.entries(c.hints || {}).sort((a, b) => hintRank[b[1]] - hintRank[a[1]]).map(([t, l]) => `${DEPOSITS[t].toLowerCase()} ${HINT_NAMES[l]}`).join(', ');

// Logement (Intérieur)
function housingHtml() {
  const hs = housingState(), W = state.housingWk || {}, M = state.lastHousingMonth || state.housingMonth || {};
  const placesT = Object.values(state.places || {}).reduce((t, n) => t + n, 0);
  let html = '<h3>Logement</h3><table>';
  html += row('Places bâties (bois)', fmt(placesT));
  html += row('Logés en camp', fmt(hs.capacity - placesT));
  html += row('Population', fmtP(hs.pop));
  html += row('Habitat précaire', `<span class="${hs.total > 0 ? 'warn' : ''}">${fmt(hs.total)}</span>`);
  html += row('Bâties la semaine dernière', `${fmt(W.built || 0)} places (${fmt(W.cost || 0)})`);
  html += row(`Mois ${state.lastHousingMonth ? 'écoulé' : 'en cours'}`, `${fmt(M.built || 0)} places bâties, ${fmt(M.cost || 0)} de bois achetés${M.decayed >= 0.5 ? `, ${fmt(M.decayed)} places dégradées` : ''}`);
  html += row('Entretien (par mois)', `${fmt((W.upkeep || 0) * WEEKS_PER_MONTH)} places refaites (${fmt((W.upkeepCost || 0) * WEEKS_PER_MONTH)})`);
  html += row('Coût d’une place', `${fmt(placeCost())} (${Object.entries(HOUSING.perPlace).map(([g, q]) => `${fmt(q * 1000)} kg ${ofGood(g)}`).join(' et ')})`);
  if (W.why) html += row('Blocage', `<span class="warn">${W.why}</span>`);
  html += '</table>';
  const cells = state.cells.filter(c => c.pop > 0 || placesAt(c) > 0);
  if (cells.length) html += '<table class="grid"><tr><th>Case</th><th>Habitants</th><th>Places</th><th>Lots</th><th>État présent</th></tr>'
    + cells.map(c => `<tr><td>${cellName(c)}${townAt(c) ? ' · ' + townAt(c).name : isCapital(c) ? ' · capitale' : c.hamlet ? ' · hameau' : ''}</td><td>${fmtP(c.pop)}</td><td>${fmt(placesAt(c))}</td><td>${fmt(lotsAt(c))}</td><td>${statePresent(c) ? 'oui' : '<span class="warn">non</span>'}</td></tr>`).join('') + '</table>';
  const ports = allPorts().filter(P => QUAY_SHEDS[portLevel(P)]);
  if (ports.length) html += `<p>Zone du quai : ${ports.map(P => `${depotById(P.depotId).name} ${fmt(QUAY_SHEDS[portLevel(P)])} t de bois scié par mois${P.shedShort ? ' <span class="warn">(abris délabrés : quai à ' + fmt(QUAY_SHEDS.shortQuay * 100) + ' %)</span>' : ''}`).join(' ; ')} (Commerce).</p>`;
  return html + note(`Chaque habitant a besoin d’une place. Les ménages bâtissent en bois sur leur épargne (celle de la semaine et ${fmt(HOUSING.reserveShareWeek * 100)} % de la réserve privée au plus), jusqu’à ${fmt(HOUSING.maxPlacesPerWeek)} places par semaine, là où l’État est présent (bâtiment public ou couverture) et dans la limite des lots (capitale ${fmt(HOUSING.capitalLots)}, bourg ${fmt(TOWN.housing)}, ailleurs ${fmt(HOUSING.unplannedLots)}). Le bois vient des entrepôts à moins de ${fmt(HOUSING.reachCartDays)} jours de charrette ; l’entretien refait ${fmt(HOUSING.upkeepYear * 100)} % du stock par an. Sans épargne ou sans bois : habitat précaire.`);
}

// Commission : cahier des charges du mandat et socle obligatoire
const ordinaryCoverage = () => { const a = weeklyAccounts(); return a.opex > 0 ? a.own / a.opex : 1; }; // recettes propres / budget ordinaire
const mandateDeadline = year => `1er janvier ${START.year + year}`;

function commissionSummary() {
  const year = mandateYear();
  let html = kpis([
    ['Année du mandat', `${fmt(year)} sur 25`],
    ['Dotation', `${fmt(currentEndowment())} / an`],
    ['Recettes propres / budget ordinaire', fmt(ordinaryCoverage() * 100) + ' %', ordinaryCoverage() < 0.7 ? 'neg' : 'pos'],
    ['Socle obligatoire', `${fmt(FOUNDATION.filter(foundationDone).length)} sur ${fmt(FOUNDATION.length)}`],
  ]);
  html += '<div class="cols"><div><h3>Socle obligatoire</h3><table class="grid"><tr><th>Projet</th><th>État</th><th>Avancement</th></tr>';
  for (const type of FOUNDATION) {
    const p = topProjects().find(x => x.type === type);
    html += `<tr><td>${p ? `<a href="#" data-action="open-project" data-id="${p.id}">${PROJECTS[type].name}</a>` : PROJECTS[type].name}</td><td>${p ? statusText(p) : 'pas lancé'}</td><td>${p && p.status !== 'draft' ? fmt(p.progress * 100) + ' %' : ''}</td></tr>`;
  }
  html += '</table>' + note('Les projets du socle se lancent depuis « Chantiers », en haut du menu.') + '</div>';
  html += '<div><h3>Cahier des charges (1860-1885)</h3><table class="grid"><tr><th>Échéance</th><th>Obligation</th><th>État</th></tr>';
  for (const o of MANDATE) {
    let st = '<small>hors prototype</small>';
    if (o.check === 'outpost') st = foundationDone('outpost') ? '<b class="pos">fait</b>' : year > o.year ? '<span class="warn">en retard</span>' : `à faire avant le ${mandateDeadline(o.year)}`;
    if (o.offices) st = o.offices.every(t => state.offices.some(x => x.type === t)) ? '<b class="pos">fait</b>' : year > Number(o.when.replace(/\D/g, '')) ? '<span class="warn">en retard</span>' : 'à bâtir (Gouverneur, missions urgentes)';
    if (o.check === 'admin') {
      const done = ADMIN_PLAN.filter(a => hqBuilt(a.ministry)).length, late = ADMIN_PLAN.filter(a => !hqBuilt(a.ministry) && state.day > a.months * 30.44).length;
      st = `${fmt(done)} siège${done > 1 ? 's' : ''} sur ${fmt(ADMIN_PLAN.length)}${late ? ` · <span class="warn">${fmt(late)} en retard</span>` : ''}`;
    }
    if (o.check === 'ownRevenue') st = `${fmt(ordinaryCoverage() * 100)} % aujourd’hui (objectif 70 % au ${mandateDeadline(o.year)})`;
    html += `<tr><td>${o.when}</td><td>${o.what}</td><td>${st}</td></tr>`;
  }
  html += '</table>' + note('Sanctions en cas de manquement : avertissement, réduction de la dotation de 25 %, commissaire résident, destitution.') + '</div></div>';
  return html;
}

// Économie : stratégie et grands choix
// Industrie et Mines : ce que leurs sites font (le détail est dans leurs directions)
function sitesKpis(m) {
  const types = DIRECTIONS[m].flatMap(d => d.sites), sites = state.facilities.filter(f => types.includes(f.type) && !f.ruin);
  const workers = sites.reduce((t, f) => t + Object.values(f.workers || {}).reduce((a, n) => a + n, 0), 0);
  const value = sites.reduce((t, f) => t + (f.lastOutput || 0) * WEEKS_PER_MONTH * marketPrice(FACILITIES[f.type].output), 0);
  const stopped = sites.filter(f => !(f.lastOutput > 1e-9)).length;
  return [['Sites', fmt(sites.length)], ['Ouvriers', fmtP(workers)], ['Production / mois', fmt(value)], ['Sites à l’arrêt', fmt(stopped), stopped ? 'neg' : '']];
}
function industrySummary() {
  return kpis(sitesKpis('industry')) + `<p>Production, consommation et stock de leurs biens : ${goBtn('Bilan par bien', 'economy', 'Production et coûts', 'Bilan par bien')} · ce que coûte chaque produit : ${goBtn('Structure des coûts', 'economy', 'Production et coûts', 'Structure des coûts')}</p>`;
}
function minesSummary() {
  const P = prospectState();
  return kpis([...sitesKpis('mines'), ['Équipes de prospection', fmt(P.teams || 0)], ['Campagnes en cours', fmt(liveCampaigns().length)], ['Gisements confirmés', fmt(state.cells.filter(c => c.found).length)]]);
}
function economySummary() {
  const a = weeklyAccounts();
  const own = a.own / (a.own + a.endowment || 1);
  const hh = state.hh;
  let html = kpis([
    ['Recettes propres', fmt(own * 100) + ' % des recettes'],
    ['Exploitations', fmt(state.facilities.length)],
    ['Marge réalisée des entreprises', fmtSigned(enterprisesMarginWeek() * WEEKS_PER_MONTH) + ' / mois', enterprisesMarginWeek() < 0 ? 'neg' : 'pos'],
    ['Revenu des ménages', hh ? fmt(hh.income * WEEKS_PER_MONTH) + ' / mois' : '—'],
    ['Couverture alimentaire', hh ? fmt(hh.coverage * 100) + ' %' : '—', hh && hh.coverage < 0.9 ? 'neg' : ''],
    ...constructionKpi(),
  ]);

  html += `<p>Entreprises publiques : comptes, leviers, politique du capital ${goBtn('Participations publiques', 'holdings')}</p>`;

  // Prix du marché intérieur : parité importation
  html += '<h3>Prix du marché (au port)</h3><table class="grid"><tr><th>Bien</th><th>Prix mondial</th><th>Meilleure route</th><th>Fret</th><th>Douane</th><th>Parité import</th><th>Prix du marché</th></tr>';
  for (const g of stockGoods().filter(x => !GOODS[x].exportOnly)) {
    const b = bestRoute(g);
    if (!b) continue;
    const cif = cifAt(b.route, g);
    html += `<tr><td>${GOODS[g].name} <small>(${GOODS[g].unit === 't' ? 'la t' : 'la caisse'})</small></td><td>${fmt(GOODS[g].importPrice * sellsAt(b.route, g))}</td><td>${ROUTES[b.route].name}</td><td>${fmt(ROUTES[b.route].freightPerTon * GOODS[g].tons)}</td><td>${fmt(cif * customsRate())}</td><td>${fmt(b.cost)}</td><td><b>${fmt(marketPrice(g))}</b>${state.prices && state.prices[g] ? ' <small>(prix intérieur)</small>' : ''}</td></tr>`;
  }
  html += '</table>' + note(`Les producteurs vendent au prix du marché : le prix intérieur pour un bien produit à Rasi (Commerce, « Prix intérieurs »), sinon la parité import ; elles paient le transport jusque-là (${fmt(LAND.costPerTonKm)} par tonne et par km). Un site mal relié au port peut donc perdre de l’argent.`);

  // Ménages et commerçants
  if (hh) {
    const m = WEEKS_PER_MONTH;
    const blind = what => `<p><span class="stamp">Bloqué</span> Pas de ${what} tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
    html += '<div class="cols"><div><h3>Ménages</h3>';
    if (!hqBuilt('economy')) html += blind('compte des revenus des ménages') + '<h3>Panier (par mois)</h3>' + blind('relevé du panier des ménages');
    else {
    html += '<table>';
    html += row('Actifs', `${fmtP(hh.actives)} dont ${fmtP(hh.employed)} salariés et ${fmtP(hh.independents)} indépendants`);
    html += row('Salaires reçus', fmt(hh.wages * m) + ' / mois');
    html += row('Revenu des indépendants', fmt(hh.independent * m) + ' / mois');
    html += row('Loyers, charroi et marges', fmt(hh.profits * m) + ' / mois');
    html += row('Impôt payé', fmtSigned(-hh.tax * m) + ' / mois');
    html += '</table><h3>Panier (par mois)</h3><table>';
    // Ressources en monnaie : le revenu disponible (après impôt et envois des contractuels), plus l'épargne puisée pour manger
    const drawn = hh.drawn || 0, base = hh.disposable + drawn;
    html += row('Revenu disponible', fmt(hh.disposable * m));
    if (drawn * m >= 0.5) html += row('<span class="warn">Puisé dans l’épargne</span>', `<span class="warn">${fmt(drawn * m)}</span>`);
    for (const [k, label] of [['food', 'Alimentation achetée (d’abord)'], ['rent', 'Logement (entretien, construction, loyer des locataires)'], ['energy', 'Énergie (bois de chauffe)'], ['goods', 'Biens (vêtements, savon, divers)'], ['savings', 'Épargne']]) {
      if (!(hh.spent[k] * m >= 0.5)) continue;
      html += row(label, fmt(hh.spent[k] * m) + (base > 0 ? ` <small>(${fmt(hh.spent[k] / base * 100)} %)</small>` : ''));
    }
    if ((hh.kindValue || 0) * m >= 0.5) html += row('<small>Récolte mangée en nature (hors monnaie)</small>', `<small>${fmt(hh.kindValue * m)}</small>`);
    html += '</table>';
    if (hh.cuts.mobility + hh.cuts.energy > 0.5) html += `<p class="warn">Revenu trop juste : ${fmt((hh.cuts.mobility + hh.cuts.energy) * m)} par mois pris sur la mobilité et l’énergie pour manger.</p>`;
    }
    html += '</div><div><h3>Alimentation</h3><table>';
    html += row('Besoin', `${fmt(hh.needT * m)} t / mois <small>(${fmt(HOUSEHOLDS.foodNeedTPerUCMonth * 1000)} kg par unité de consommation ; 2,8 unités par ménage de 4)</small>`);
    html += row('Récolte mangée en nature', `${fmt((hh.kindT || 0) * m)} t`);
    html += row('Vivres des indépendants', `${fmt(hh.supply.indepT * m)} t`);
    html += row('Fermes publiques', `${fmt(hh.supply.farmT * m)} t`);
    html += row('Pêcheries', `${fmt((hh.supply.fishT || 0) * m)} t de poisson`);
    html += row('Importées par les commerçants', `${fmt(hh.supply.importT * m)} t`);
    html += row('<b>Couverture</b>', `<b>${fmt(hh.coverage * 100)} %</b>`);
    html += '</table><h3>Commerçants</h3><table>';
    html += row('Ventes aux ménages', fmt(hh.traderSales * m) + ' / mois');
    html += row('Marge', fmt(hh.traderMargin * m) + ' / mois');
    html += row('Commerçants', `${fmtP(merchantCount())} dont ${fmtP(negociantCount())} négociant${negociantCount() > 1 ? 's' : ''}`);
    html += '</table>' + note('Le détail (marchés, places, prix de chacun) est au Commerce, page « Marché intérieur ».') + '</div></div>';
  }
  // Secteur privé : sociétés financées par l'épargne (les friches se reprennent aux Participations publiques)
  html += '<h3>Secteur privé</h3>';
  const sig = privateSignals();
  if (state.firms.length) {
    const m = WEEKS_PER_MONTH;
    html += '<table class="grid"><tr><th>Société</th><th>État</th><th>Production / mois</th><th>Marge / mois</th><th>Prêt restant</th><th>Trésorerie</th><th>Impôt payé</th><th>Versé aux propriétaires</th></tr>';
    for (const x of state.firms) {
      const f = x.facilityId ? facilityById(x.facilityId) : null;
      const proj = state.projects.find(p => p.firmId === x.id && p.status === 'active');
      const st = x.closed ? '<span class="warn">en faillite</span>' : proj ? `chantier ${fmt(proj.progress * 100)} %` : f ? (f.blockers.length ? `<span class="warn">${f.blockers[0]}</span>` : 'en activité') : '—';
      html += `<tr><td><b>${x.name}</b></td><td>${st}</td><td>${f ? cargo(FACILITIES[x.type].output, x.week.output * m) : '—'}</td><td>${fmtSigned(margin(x.week) * m)}</td><td>${fmt(x.loan)}</td><td>${fmt(x.cash)}</td><td>${fmt(x.taxPaid || 0)}</td><td>${fmt(x.paidOut || 0)}</td></tr>`;
    }
    html += '</table>';
  }
  html += note(`Un investisseur emprunte à l’épargne (réserve privée : ${fmt(state.debt.reserve)}) quand une demande n’est pas servie par la production locale (importations, manques des ateliers, contrats d’export non livrés et accords non remplis) et que l’épargne garde au moins un mois de dépenses de l’État ; il bâtit, embauche, paie l’impôt sur les sociétés (${fmt(state.corporateTaxRate * 100)} %), rembourse son prêt et verse le reste à ses propriétaires. Demande non servie ce mois : `
    + PRIVATE.types.map(t => `${FACILITIES[t].name.toLowerCase()} ${fmt(sig[t] || 0)}`).join(', ') + '.');

  html += note('Le cahier des charges exige des recettes propres couvrant 70 % du budget ordinaire en l’an 10.');
  return html;
}

// ---------- Fiche d'une entreprise publique : ses comptes, ses sites, leurs effectifs et leurs agrandissements ----------
function expandCell(f) {
  const lvl = f.level || 1;
  const busy = state.projects.find(p => p.type === 'expand' && p.facilityId === f.id && p.status === 'active');
  if (busy) return `${fmt(lvl)} · <a href="#" data-action="open-project" data-id="${busy.id}">agrandissement ${fmt(busy.progress * 100)} %</a>`;
  const demolish = f.firm ? '' : ' ' + button('demolish-site', `Démolir (${fmt(DEMOLITION.cost)})`, `data-id="${f.id}"`);
  const size = `<br><small>bâtiment de ${fmt(buildingSize(f))} niveaux</small>`;
  if (lvl >= depositMaxLevel(f)) return `${fmt(lvl)} <small>(maximum du gisement)</small>${demolish}`;
  if (landLevelBlock(f)) return `${fmt(lvl)} <small title="${landLevelBlock(f)}">(maximum de la ${f.type === 'palm' ? 'palmeraie' : 'forêt'} de la case)</small>${demolish}`;
  const g = nextGrowth(f);
  if (!g.kind) return `${fmt(lvl)} <small title="${g.why}">(plus de terre libre)</small>${size}${demolish}`;
  const ext = g.kind === 'extension', cost = specCost(g.spec), wk = Math.max(1, Math.ceil(specMonths(g.spec) * WEEKS_PER_MONTH - 1e-9));
  const why = ext ? `Le bâtiment est plein : une extension ajoute ${fmt(BUILDING.extensionPlaces)} niveaux (la moitié du prix du bâtiment), puis chaque niveau se paie à son prix.` : 'Un niveau : +50 % de postes, à prix fixe.';
  const grow = !f.firm && fxS('entDoctrine') === 'mixte' ? `<small title="Doctrine mixte : l’entreprise monte ses sites de niveau elle-même, sur ses bénéfices ; vous pouvez bâtir de nouveaux sites depuis le catalogue des chantiers.">(l’entreprise décide)</small>`
    : button('expand-site', ext ? `Extension (niveaux ${fmt(buildingSize(f) + 1)} à ${fmt(buildingSize(f) + BUILDING.extensionPlaces)}), ${fmt(cost)}` : `Agrandir (niveau ${fmt(lvl + 1)}), ${fmt(cost)}`,
      `data-id="${f.id}" title="${why} Environ ${fmt(cost)} au prix d’aujourd’hui, ${fmt(wk)} semaine${wk > 1 ? 's' : ''} au moins."`);
  return `${fmt(lvl)} ${grow}${size}${demolish}`;
}
function enterpriseSheetHtml(only) {
  const e = enterpriseAccounts(only), m = WEEKS_PER_MONTH, w = e.week;
  let html = `
    <div class="bureau-head">
      ${button('open-bureau', '← Participations publiques', 'data-id="holdings"')}
      <h2>${ENTERPRISES[only].name}</h2><span class="sub">Entreprise publique · ${fmt(e.sites.length)} site${e.sites.length > 1 ? 's' : ''} · ${FACILITIES[only].name.toLowerCase()}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;
  html += kpis([
    ['Ouvriers', `${fmtP(e.workers.N)} N${e.workers.Q ? ' · ' + fmtP(e.workers.Q) + ' Q' : ''}`],
    ['Production', cargo(FACILITIES[only].output, w.output * m) + ' / mois'],
    ['Ventes', fmt(w.sales * m) + ' / mois'],
    ['Marge réalisée', fmtSigned(margin(w) * m) + ' / mois', margin(w) < 0 ? 'neg' : 'pos'],
    ['Stock invendu', cargo(FACILITIES[only].output, e.unsold)],
    ...(() => { const g = FACILITIES[only].output, c = recentUnitCost(e.ent), p = marketPrice(g); return c === null ? [] : [['Marge unitaire', `${fmtSigned(p - c)} <small>(prix ${fmt(p)} − coût ${fmt(c)})</small>`, p < c ? 'neg' : 'pos']]; })(),
    ['Trésorerie', fmt(e.ent.cash), e.ent.cash < 0 ? 'neg' : ''],
    ['Avance du Trésor', fmt(e.ent.advance || 0), e.ent.advance > 0 ? 'neg' : ''],
  ]);
  html += `<p>Chef : ${leaderText(e.ent.leader)}.</p>`;
  { const techs = [...new Set(publicSites(only).filter(f => !f.ruin).flatMap(f => adoptableTechs(f)))];
    html += `<p>Modernisation : ${techs.length ? techs.map(k => TECHS[k].name).join(', ') + ' ' + button('modernize', `Moderniser (${fmt(RESEARCH.adoptCost)} par site et niveau ; il faut un Q ou un T sur le site)`, `data-type="${only}"`) : 'rien à adopter pour l’instant'}.</p>`; }
  html += `<p>Ventes ${ofGood(FACILITIES[only].output)} : ${salesBrief(FACILITIES[only].output)}. ${button('open-sec', 'Détail au Commerce', `data-id="commerce" data-sec="Marché intérieur"`)}</p>`;
  html += doctrineLine() + `<p>Politique du capital : réserve de sécurité ${fmt(entSafetyReserve(only))} (${fmt(entReserveMonths())} mois de salaires) ; croissance sur ses bénéfices : ${growthStatus(only)}.</p>`;
  html += '<h3>Sites</h3>';
    html += '<table class="grid"><tr><th>Exploitation</th><th>Effectif voulu</th><th>Ajustement</th><th>Présents</th><th>Production / sem.</th><th>Stock sur place</th><th>Expédiée vers</th><th>Niveau</th><th>Blocages</th></tr>';
    for (const f of publicSites(only)) {
      const def = FACILITIES[f.type];
      const d = depotById(f.depotId);
      const wanted = fxS('entDoctrine') === 'mixte' // doctrine mixte : l'entreprise décide de l'effectif, l'État ne fixe que le plancher
        ? Object.keys(def.max).map(q => `${q} ${fmtP(f.wanted[q] || 0)} <small>/ ${fmtP(maxOf(f, q))}</small>`).join(' ') + ' <small>(l’entreprise décide)</small>'
        : Object.keys(def.max).map(q => `${q} <input type="text" inputmode="numeric" value="${f.wanted[q] || 0}" data-staff="${f.id}" data-q="${q}" class="small" title="Tapez un effectif, puis Entrée"> <small>/ ${fmtP(maxOf(f, q))}</small>`).join(' ')
          + ` ${button('staff-max', 'maximum', `data-id="${f.id}"`)}`;
      const present = Object.keys(def.max).map(q => `${fmtP(f.workers[q] || 0)} ${q}`).join(' · ');
      const stock = [...Object.keys(inputsOf(def)), def.output].map(g => cargo(g, d.stock[g] || 0)).join(', ');
      // Doctrine mixte : l'entreprise embauche seule, l'État fixe le plancher ; ailleurs, fixe ou automatique au choix
      const adj = (fxS('entDoctrine') === 'mixte' ? 'automatique <small>(doctrine mixte)</small>' : `<select data-staff-mode="${f.id}"><option value="auto" ${staffMode(f) === 'auto' ? 'selected' : ''}>automatique</option><option value="fixed" ${staffMode(f) === 'fixed' ? 'selected' : ''}>fixe</option></select>`)
        + `<br><small>plancher</small> <input type="text" inputmode="numeric" value="${staffMin(f)}" data-staff-min="${f.id}" class="small" title="Plancher de l’État : effectif (personnes) que l’ajustement automatique ne franchit jamais, sauf robinet des Finances fermé ; au plus ${fmt(STAFFING.floorMaxShare * 100)} % de l’effectif maximal du site"> <small>≤ ${fmtP(staffFloorMax(f))}</small>`
        + `<br><small>couverture ${coverText(f.cover ?? producerCover(entOf(f), def.output))}</small>`;
      html += `<tr><td><b>${facilityName(f)}</b></td><td>${wanted}</td><td>${adj}</td><td>${present}</td><td>${cargo(def.output, f.lastOutput)}</td><td>${stock}</td><td>${outputDestination(f).name}</td><td>${expandCell(f)}</td><td>${f.blockers.length ? `<span class="warn">${f.blockers.join(' ; ')}</span>` : '—'}</td></tr>`;
    }
    html += '</table>';
    html += ledgerHtml(e.ent);
    html += note(`Ajustement automatique, chaque mois : couverture = invendus ÷ ventes hebdomadaires moyennes (${fmt(STAFFING.salesWeeks)} semaines, exportations comprises). Au-delà de ${fmt(STAFFING.coverHigh)} semaines, l’effectif baisse de ${fmt(STAFFING.step * 100)} % de l’effectif actuel (au moins une personne, ou une équipe d’atelier) ; sous ${fmt(STAFFING.coverLow)} semaines, avec une marge unitaire positive, il monte de ${fmt(STAFFING.step * 100)} % du maximum du site (pas de l’effectif actuel, pour ne pas stagner en partant de peu), jusqu’au maximum, s’il y a des actifs libres. Autocontrôle : une entreprise qui a reçu des avances du Trésor sur les ${fmt(SELF_CONTROL.weeks)} dernières semaines n’embauche plus et réduit l’effectif de ses sites automatiques de la part de ses salaires que ses ventes n’ont pas payée (${fmt(SELF_CONTROL.minCut * 100)} à ${fmt(SELF_CONTROL.maxCut * 100)} % par mois). En mode fixe, l’effectif voulu ne bouge pas. Le plancher de l’État n’est jamais franchi (sécurité alimentaire, par exemple ; par défaut, aucun : c’est vous qui le fixez, au plus ${fmt(STAFFING.floorMaxShare * 100)} % de l’effectif maximal du site), sauf quand le robinet annuel des Finances est fermé : alors l’entreprise ramène tous ses sites, fixes compris, à ce que ses ventes paient. ${fxS('entDoctrine') === 'etat' ? 'État entrepreneur : chaque site est fixe tant que vous ne le passez pas en automatique.' : fxS('entDoctrine') === 'mixte' ? 'Doctrine mixte : l’entreprise décide de l’effectif et des niveaux de ses sites ; vous réglez le plancher.' : ''}`)
      + note(`Effectif voulu : réglez-le selon ce qui se vend ; un stock invendu coûte des salaires sans rapporter. Agrandir un site ajoute ${fmt(EXPAND.perLevel * 100)} % de postes par niveau (sans plafond : la terre libre de la case limite ; un gisement, selon sa taille), sur la même case : un chantier comme les autres, porté par le ministère du site.`);
  return html + '</div>';
}

// Pays voisins : position, rôle, population, ce qu'ils achètent (débouché pour Rasi) et vendent, route
function countriesHtml() {
  let html = '<h3>Pays voisins et marchés extérieurs</h3><table class="grid"><tr><th>Pays</th><th>Position et rôle</th><th>Superficie</th><th>Population</th><th>Part captable</th><th>Route</th></tr>';
  for (const c in COUNTRIES) {
    const C = COUNTRIES[c], cap = captureShare(c);
    html += `<tr><td><b>${MARKETS[c].name}</b></td><td>${C.position} ; ${C.role}</td><td>${fmt(C.areaKm2)} km²</td><td>${fmtP(countryPop(c))}</td><td>${fmt(cap.share * 100)} % <small>(base ${fmt(cap.base * 100)} %)</small></td><td>${routeOpen(c) ? 'ouverte' : '<span class="warn">fermée</span>'}${c === 'aarin' && !aarinOpen() ? ' <small>(guerre)</small>' : ''}${c === 'irin' ? ' <small>(par la terre, avec un accord de transit)</small>' : ''}</td></tr>`;
  }
  html += `<tr><td><b>Bahari</b></td><td>hors carte (mer) ; puissance maritime, tutelle</td><td>—</td><td>—</td><td>huile de palme, poisson, savon sans limite pratique</td><td>ouverte</td></tr><tr><td><b>Marché lointain</b></td><td>hors carte (mer) ; débouché lointain</td><td>—</td><td>—</td><td>huile de palme, poisson, savon sans limite pratique</td><td>ouverte</td></tr></table>`;
  html += note('Rasi, 10 000 km² au bout d’un cap, est le plus petit pays. Le relief fait bouchon : des chaînes de montagnes longent les côtes, de vastes plaines s’étendent à l’intérieur. Débouché d’un pays pour un bien = population × consommation par habitant × (1 − part produite sur place) ÷ 12 × part captable par Rasi (relation, régularité des livraisons, prix, route ; au plus 3 fois la part de base). Le détail par bien vient d’une étude de marché.');
  return html;
}
// Dossiers de marché rapportés par les missions « étude de marché »
function marketFilesHtml() {
  const F = state.marketFiles || {};
  let html = '<h3>Dossiers de marché</h3>';
  if (!Object.keys(F).length) return html + note('Aucun dossier. Une mission « étude de marché » rapporte celui du pays visité : tous les biens qu’il achète et vend, les volumes, les prix, les concurrents, la part de Rasi et les leviers pour la monter.');
  for (const [c, f] of Object.entries(F)) {
    const age = (state.day - f.day) / 30.44;
    html += `<div class="card"><h4>${MARKETS[c].name} ${age > MARKET_STUDY.staleMonths ? '<span class="stamp amber">Dossier ancien</span>' : ''}<small>étude du ${shortDate(f.day)} (il y a ${fmt(Math.round(age))} mois) · population ${fmtP(f.pop)} · part de Rasi ${fmt(f.share * 100)} % (base ${fmt(f.base * 100)} %)</small></h4>`;
    html += '<table class="grid"><tr><th>Il achète</th><th>Importation par mois</th><th>Débouché pour Rasi</th><th>Prix départ Rasi</th></tr>'
      + f.buys.map(b => `<tr><td>${GOODS[b.good].name}</td><td>${DEMAND.countedInUnits.includes(b.good) ? qtyLabel(b.good, b.importsT) : fmt(b.importsT) + ' t'}</td><td>${b.outlet ? cargo(b.good, b.outlet) : '—'}</td><td>${fmt(b.price[0])} à ${fmt(b.price[1])}</td></tr>`).join('') + '</table>';
    html += `<p>Il vend : ${f.sells.length ? f.sells.map(s => `${GOODS[s.good].name.toLowerCase()} (${Array.isArray(s.factor) ? `${fmt(s.factor[0] * 100)} à ${fmt(s.factor[1] * 100)} %` : fmt(s.factor * 100) + ' %'} du prix mondial)`).join(', ') : 'rien à Rasi'}. Concurrents en place : ${f.competitors.join(', ')}.</p>`;
    html += '<table>' + f.levers.map(([l, t]) => row(l, t)).join('') + '</table></div>';
  }
  return html + note(`Un dossier vieillit : au-delà de ${fmt(MARKET_STUDY.staleMonths)} mois, une nouvelle mission le met à jour.`);
}
// Transit vers Irin
function transitHtml() {
  const t = activeTransit();
  let html = '<h3>Transit vers Irin</h3>';
  html += t ? `<table>${row('Pays de passage', MARKETS[t.via].name)}${row('Droit de transit', fmt(t.fee * 100) + ' % de la valeur, payé au pays de passage')}${row('Jusqu’au', shortDate(t.endDay))}${row('Plafond mensuel', t.cap ? fmt(t.cap) + ' t' : 'aucun')}${row('Route', `${fmt(ROUTES.irin.weeks)} semaines, fret ${fmt(ROUTES.irin.freightPerTon)} par tonne (deux tronçons)${routeOpen('irin') ? '' : ' — <span class="warn">fermée (guerre d’Aarin)</span>'}`)}</table>`
    : note('Aucun accord : Irin n’est joignable que par la terre, à travers le col. Il faut un poste frontière ouvert (avant-poste nord), puis une mission « accord de transit » vers Agba, Miji ou Aarin.');
  html += '<table class="grid"><tr><th>Par</th><th>Semaines jusqu’à Irin</th><th>Stabilité</th></tr>' + TRANSIT.via.map(v => `<tr><td>${MARKETS[v].name}</td><td>${fmt(ROUTES[v].weeks + TRANSIT.colWeeks)}</td><td>${v === 'aarin' ? `plus court, mais la guerre ferme la route certains mois${aarinOpen() ? '' : ' (fermée en ce moment)'}` : 'plus long, mais stable'}</td></tr>`).join('') + '</table>';
  return html + note(`Termes : droit de ${fmt(TRANSIT.feeRange[0] * 100)} à ${fmt(TRANSIT.feeRange[1] * 100)} % de la valeur, ${fmt(TRANSIT.years[0])} à ${fmt(TRANSIT.years[1])} ans, plafond de tonnage facultatif. La route sert dans les deux sens : exportations vers Irin, importations de fer et d’outils.`);
}
// Marchés et commerçants : places, file d'attente, demande non servie ; chaque commerçant, sa caisse, son stock, sa marge, ses prix
function merchantsHtml() {
  let html = '<h3>Marchés</h3>';
  const ms = Object.values(state.markets || {});
  if (!ms.length) return html + note('Aucun marché.');
  html += '<table class="grid"><tr><th>Marché</th><th>Places louées</th><th>Commerçants</th><th>Candidats en attente</th><th>Demande non servie (mois)</th><th>Comptoir de dépannage</th></tr>';
  for (const m of ms) html += `<tr><td>${marketName(m)}</td><td>${fmt(placesUsed(m))} / ${fmt(placesTotal(m))} <small>(${fmt(m.shops)} boutiques, ${fmt(m.depots)} dépôts)</small></td><td>${fmtP(merchantsAt(m).length)}</td><td>${m.queue.length ? m.queue.map(c => `${c.name} (${MERCHANTS.specialtyNames[c.specialty]})`).join(', ') : '—'}</td>`
    + `<td class="${m.unservedMonth > MERCHANTS.entryUnservedMonth ? 'warn' : ''}">${fmt(m.unservedMonth || 0)}</td><td>${merchantsAt(m).length ? '—' : `<span class="warn">la Société vend à +${fmt((MARKET.rushRelief - 1) * 100)} %</span>`}</td></tr>`;
  html += '</table>' + note(`Places louées ${fmt(MARKET.placeRentWeek)} par semaine au district. Un candidat se présente quand la demande non servie d’un marché dépasse ${fmt(MERCHANTS.entryUnservedMonth)} par mois (licence ${fmt(MERCHANTS.license)}, capital ${fmt(MERCHANTS.startCapital)}). Places libres : d’abord les commerçants installés saturés, solvables et à jour (le plus ancien d’abord, une par semaine, ${fmt(MARKET.maxShare * 100)} % du marché au plus), puis la file d’attente. Une extension de marché (Chantiers) ajoute 10 boutiques ou 2 dépôts.`);
  html += '<h3>Commerçants</h3>';
  const xs = state.merchants || [];
  if (!xs.length) return html + note('Aucun commerçant.');
  html += '<table class="grid"><tr><th>Commerçant</th><th>Spécialité</th><th>Places</th><th>Caisse</th><th>Stock</th><th>Épargne</th><th>Marge</th><th>Prix</th><th>Ventes / sem.</th><th></th></tr>';
  for (const x of [...xs].sort((a, b) => merchantWealth(b) - merchantWealth(a))) {
    const prices = Object.entries(x.price).filter(([g]) => MERCHANTS.specialties[x.specialty].includes(g)).map(([g, p]) => `${GOODS[g].name.toLowerCase()} ${fmt(p)} / ${GOODS[g].unit.replace(/s$/, '')}`).join(' · ');
    html += `<tr><td>${x.name}<br><small>${marketName(state.markets[x.market])}, depuis le ${shortDate(x.since)}</small></td><td>${MERCHANTS.specialtyNames[x.specialty]}</td><td>${fmt(x.shops)} boutique${x.shops > 1 ? 's' : ''}${x.depots ? `, ${fmt(x.depots)} dépôt${x.depots > 1 ? 's' : ''}` : ''}${x.unpaid ? ` <span class="warn">${fmt(x.unpaid)} sem. impayées</span>` : ''}</td>`
      + `<td class="${x.cash < 100 ? 'warn' : ''}">${fmt(x.cash)}</td><td>${fmt(merchantStockValue(x))}<br><small>${fmt(merchantStockT(x))} / ${fmt(merchantCapT(x))} t</small></td><td>${fmt(x.savings || 0)}</td><td>${fmt(x.margin * 100)} %</td><td><small>${prices || '—'}</small></td><td>${fmt(x.lastSalesWeek || 0)}</td><td>${x.negociant ? '<span class="stamp blue">Négociant</span>' : ''}</td></tr>`;
  }
  html += '</table>' + note(`Chaque semaine, un commerçant paie sa place, ses vendeurs, se réassortit (à la ${DISTRIBUTION.name} et aux producteurs, dans la limite de sa caisse et de ses boutiques ; il n’importe jamais : ce qui manque part en commande groupée vers la Société), paie le transport jusqu’au marché, garde le reste en épargne, puis fixe son prix (coût et transport, plus sa marge, qui monte quand le stock part trop vite et baisse quand il en reste). Les ménages achètent chez le moins cher d’abord. Il sort sous ${fmt(MERCHANTS.exitBelow)} de patrimoine ; il devient négociant à ${fmt(negociantThreshold())} (une ferme privée neuve et son fonds de roulement).`);
  return html;
}
// Participations publiques : toutes les entreprises publiques sur une page ; les leviers sur la ligne de chaque site
// Résumé des Participations publiques : le portefeuille de l'État en un coup d'œil
function holdingsSummary() {
  const ents = Object.keys(state.enterprises).map(t => state.enterprises[t]);
  const sites = state.facilities.filter(f => !f.firm && !f.ruin).length;
  const cash = ents.reduce((t, e) => t + e.cash, 0) + state.snd.cash + (state.snt ? state.snt.cash : 0);
  const adv = ents.reduce((t, e) => t + (e.advance || 0), 0) + (state.snd.advance || 0) + (state.snt ? state.snt.advance || 0 : 0);
  const div = ents.reduce((t, e) => t + (e.dividends || 0), 0) + (state.snd.dividends || 0) + (state.snt ? state.snt.dividends || 0 : 0);
  return kpis([
    ['Entreprises publiques', fmt(ents.filter(e => e.cash || e.dividends).length + 1 + (state.snt ? 1 : 0))],
    ['Sites en régie', fmt(sites)],
    ['Trésorerie des entreprises', fmt(cash), cash < 0 ? 'neg' : ''],
    ['Avances du Trésor', fmt(adv), adv > 0 ? 'neg' : ''],
    ['Dividendes versés', fmt(div)],
    ['Dividende', fmt(state.dividendRate * 100) + ' %'],
    ['Friches', fmt(friches().length), friches().length ? 'neg' : ''],
  ]);
}
function holdingsHtml() {
  const m = WEEKS_PER_MONTH;
  let html = '<h3>Entreprises publiques</h3>';
  html += '<table class="grid"><tr><th>Entreprise</th><th>Sites · ouvriers</th><th>Production / mois</th><th>Ventes / mois</th><th>Marge / mois</th><th>Stock invendu</th><th>Trésorerie</th><th>Caisse ce mois</th><th>Avance du Trésor</th><th>Dividendes versés</th></tr>';
  const cash = (key, name, e) => {
    const month = Object.values(((e.ledger || {}).month) || {}).reduce((t, v) => t + v, 0);
    return `<td class="${e.cash < 0 ? 'warn' : ''}">${fmt(e.cash)}</td><td class="${month < 0 ? 'warn' : ''}">${fmtSigned(month)}</td>`
      + `<td class="${e.advance > 0 ? 'warn' : ''}">${fmt(e.advance || 0)}</td><td>${fmt(e.dividends || 0)}</td>`;
  };
  const link = (key, name) => `<a href="#" data-action="open-enterprise" data-type="${key}"><b>${name}</b></a>`;
  const snd = state.snd;
  html += `<tr><td>${link('snd', DISTRIBUTION.name)}<br><small>importe, stocke, revend</small></td><td>—</td><td>—</td><td>${fmt(snd.week.sales * m)}</td><td class="${snd.week.sales < snd.week.cogs ? 'warn' : ''}">${fmtSigned((snd.week.sales - snd.week.cogs) * m)}</td><td>—</td>${cash('snd', DISTRIBUTION.name, snd)}</tr>`;
  if (state.snt) { const T = state.snt, L = T.lastWeek || { revenue: 0, wages: 0 };
    html += `<tr><td>${link('snt', NATIONAL_TRANSPORT.name)}<br><small>${fmt(totalCarts())} charrettes</small></td><td>—</td><td>—</td><td>${fmt(L.revenue * m)}</td><td class="${L.revenue < L.wages ? 'warn' : ''}">${fmtSigned((L.revenue - L.wages) * m)}</td><td>—</td>${cash('snt', NATIONAL_TRANSPORT.name, T)}</tr>`; }
  for (const t of Object.keys(ENTERPRISES).filter(k => state.enterprises[k])) {
    const e = enterpriseAccounts(t), w = e.week, mg = margin(w);
    if (!e.sites.length && !e.ent.cash && !e.ent.dividends) continue;
    html += `<tr><td>${link(t, ENTERPRISES[t].name)}</td><td>${fmt(e.sites.length)} · ${fmtP(e.workers.N)} N${e.workers.Q ? ' ' + fmtP(e.workers.Q) + ' Q' : ''}</td>`
      + `<td>${cargo(FACILITIES[t].output, w.output * m)}</td><td>${fmt(w.sales * m)}</td>`
      + `<td class="${mg < 0 ? 'warn' : ''}">${fmtSigned(mg * m)}<br><small>cumul ${fmtSigned(margin(e.cum))}</small></td>`
      + `<td>${cargo(FACILITIES[t].output, e.unsold)}<br><small>${fmt(e.unsoldValue)}</small></td>${cash(t, ENTERPRISES[t].name, e.ent)}</tr>`;
  }
  html += '</table>';
  return html + note('Montants par mois, d’après la semaine écoulée. Seules les ventes encaissées sont un revenu (à l’État quand ses chantiers prennent le stock, aux commerçants, à l’export) ; le stock invendu reste à l’entreprise. « Caisse ce mois » : la variation de sa trésorerie depuis le début du mois. Cliquez une entreprise pour sa fiche : comptes détaillés (salaires, intrants, transport, usure), journal de caisse et leviers (effectifs, agrandissement, modernisation). Le dividende et la réserve se règlent à la page « Politique du capital ».');
}
const LEDGER_LABELS = {
  between: 'Décisions du joueur (recapitalisation, licences…)', logistics: 'Importations et approvisionnement des dépôts', merchantsWeek: 'Ventes aux commerçants (et rachats de stocks)',
  households: 'Ventes aux ménages et comptoir de dépannage', housingWeek: 'Bois du logement et abris du quai', workSites: 'Ventes aux chantiers de l’État et camps',
  produce: 'Production : salaires, intrants, charroi, outils', transportGoods: 'Charroi facturé', transportWeek: 'Charretiers, charrettes achetées',
  unloadPort: 'Droits de quai', treasuryAdvances: 'Avances du Trésor (reçues ou remboursées)', payDividends: 'Dividendes au Trésor (fin de mois)',
  payAndCollect: 'Paiements du Trésor', settleStateUse: 'Rapprochement des stocks', researchWeek: 'Modernisation (recherche)',
};
function ledgerHtml(e) {
  const L = e.ledger || { month: {}, hist: [] };
  const cols = [{ label: 'Mois en cours', flows: L.month, detail: L.detail || {} }, ...(L.hist || []).slice(0, 3)];
  const steps = [...new Set(cols.flatMap(c => Object.keys(c.flows)))];
  if (!steps.length) return '<h3>Journal de caisse</h3>' + note('Rien encore : le journal se remplit semaine après semaine.');
  let html = '<h3>Journal de caisse</h3><table class="grid"><tr><th>Où va l’argent</th>' + cols.map(c => `<th>${c.label}</th>`).join('') + '</tr>';
  for (const s of steps.sort((a, b) => (cols[1] ? (cols[1].flows[a] || 0) : (cols[0].flows[a] || 0)) - (cols[1] ? (cols[1].flows[b] || 0) : (cols[0].flows[b] || 0))))
    html += `<tr><td>${LEDGER_LABELS[s] || AUDIT_STEPS[s] || s}</td>` + cols.map(c => { const v = c.flows[s] || 0; return `<td class="${v < -0.5 ? 'warn' : ''}">${Math.abs(v) < 0.5 ? '—' : fmtSigned(v)}</td>`; }).join('') + '</tr>';
  html += '<tr><td><b>Variation de la caisse</b></td>' + cols.map(c => `<td><b>${fmtSigned(Object.values(c.flows).reduce((t, v) => t + v, 0))}</b></td>`).join('') + '</tr>';
  html += '<tr><td>Caisse en fin de mois</td><td>' + fmt(e.cash) + ' <small>(aujourd’hui)</small></td>' + cols.slice(1).map(c => `<td>${fmt(c.cash)}</td>`).join('') + '</tr>';
  const details = [...new Set(cols.flatMap(c => Object.keys(c.detail || {})))].filter(k => !/^Importations prévues/.test(k));
  if (details.length) {
    html += `<tr><td colspan="${cols.length + 1}"><b>Détail des opérations</b></td></tr>`;
    for (const k of details) html += `<tr><td>${k}</td>` + cols.map(c => { const v = (c.detail || {})[k] || 0; return `<td class="${/sans paiement/.test(k) && v < -0.5 ? 'warn' : ''}">${Math.abs(v) < 0.5 ? '—' : fmtSigned(v)}</td>`; }).join('') + '</tr>';
  }
  return html + '</table>' + note('Chaque ligne est l’écart de la caisse pendant une étape de la semaine : rien ne peut s’y glisser sans être compté. Une caisse qui baisse n’est pas forcément une perte : l’argent peut être devenu du stock ou une cargaison en mer.');
}
// Fiche de la Société nationale de distribution : avoir (caisse, stock, mer), prévision de la demande, journal de caisse
function sndSheetHtml() {
  const snd = state.snd, sea = state.ships.filter(s => s.owner === 'snd' && s.status !== 'done').reduce((t, s) => t + s.qty * (s.unitCost || marketPrice(s.good)), 0), stock = sndStockValue();
  let html = `<div class="bureau-head">${button('open-bureau', '← Participations publiques', 'data-id="holdings"')}<h2>${DISTRIBUTION.name}</h2><span class="sub">Entreprise publique · importe ce que le pays demande, détient les stocks et les revend</span>${button('close', '✕', 'class="close" title="Fermer"')}</div><div class="bureau-body">`;
  html += kpis([
    ['Caisse', fmt(snd.cash), snd.cash < 1000 ? 'neg' : ''], ['Stock (au coût)', fmt(stock)], ['En mer', fmt(sea)], ['Avoir total', fmt(snd.cash + stock + sea)],
    ['Capital apporté', fmt(snd.capital + (snd.recapitalized || 0) * 0)], ['Avance du Trésor', fmt(snd.advance || 0), snd.advance > 0 ? 'neg' : ''], ['Dividendes versés', fmt(snd.dividends)],
  ]);
  html += `<p>Chef : ${leaderText(snd.leader)}. ${button('recapitalize', `Recapitaliser (+${fmt(DISTRIBUTION.recapital)} du Trésor)`)}</p>`;
  html += note(`Avoir = caisse + stock + cargaisons en mer. S’il monte, la Société gagne de l’argent même quand sa caisse baisse : elle a acheté du stock. Elle revend au coût rendu plus ${fmt(DISTRIBUTION.margin * 100)} % et verse au Trésor le dividende sur sa marge.`);
  const F = snd.forecast || {};
  html += '<h3>Prévision de la demande</h3>';
  html += Object.keys(F).length ? '<table class="grid"><tr><th>Bien</th><th>Vendu par semaine (4 sem.)</th><th>Stock visé</th><th>En stock</th><th>En mer</th><th>Commandé cette semaine</th></tr>'
    + Object.entries(F).sort((a, b) => b[1].weekly - a[1].weekly).map(([g, f]) => `<tr><td>${GOODS[g].name}</td><td>${qtyLabel(g, f.weekly)}</td><td>${qtyLabel(g, f.target)}</td><td>${qtyLabel(g, f.stock)}</td><td>${qtyLabel(g, f.sea)}</td><td>${f.ordered ? qtyLabel(g, f.ordered) : f.blocked ? `<span class="warn">${f.blocked}</span>` : '—'}</td></tr>`).join('') + '</table>'
    : note('Pas encore de ventes : la prévision se fait sur ce qu’elle vend.');
  html += note(`Elle importe selon ce qu’elle a vendu ces ${fmt(DISTRIBUTION.forecastWeeks)} dernières semaines (et ce que les commerçants n’ont pas trouvé), pour couvrir le délai de livraison et ${fmt(DISTRIBUTION.coverWeeks)} semaines, moins ce que les producteurs du pays ont déjà ; elle garde ${fmt(DISTRIBUTION.keepCashShare * 100)} % de son capital en caisse pour les besoins de l’État.`);
  const rows = Object.entries(snd.stock).filter(([, q]) => q > 0.01).map(([g, q]) => [g, q, q * (snd.avg[g] || marketPrice(g)), weeklyUse(g)]).sort((a, b) => b[2] - a[2]);
  html += '<h3>Stocks</h3>' + (rows.length ? '<table class="grid"><tr><th>Bien</th><th>Quantité</th><th>Valeur (au coût)</th><th>Couverture</th></tr>' + rows.map(([g, q, v, u]) => `<tr><td>${GOODS[g].name}</td><td>${qtyLabel(g, q)}</td><td>${fmt(v)}</td><td>${u > 0 ? fmt(q / u) + ' sem.' : '<span class="warn">rien ne se vend</span>'}${(snd.clearance || {})[g] ? ` <span class="stamp amber">Soldé −${fmt(snd.clearance[g] * 100)} %</span>` : ''}</td></tr>`).join('') + '</table>' + note(`Un stock qui dort (plus de ${fmt(DISTRIBUTION.clearanceWeeks)} semaines de ventes) est soldé : vendu ${fmt(DISTRIBUTION.clearanceDiscount * 100)} % moins cher, pour libérer la caisse.`) : note('Aucun stock.'));
  html += ledgerHtml(snd);
  return html + '</div>';
}
// Fiche de la Société nationale de transport
function sntSheetHtml() {
  const T = state.snt;
  let html = `<div class="bureau-head">${button('open-bureau', '← Participations publiques', 'data-id="holdings"')}<h2>${NATIONAL_TRANSPORT.name}</h2><span class="sub">Entreprise publique · charrettes, charretiers, charroi facturé</span>${button('close', '✕', 'class="close" title="Fermer"')}</div><div class="bureau-body">`;
  html += typeof transportHtml === 'function' ? transportHtml() : '';
  html += ledgerHtml(T);
  return html + '</div>';
}
function holdingsFrichesHtml() {
  const list = friches();
  let html = '<h3>Friches à reprendre</h3>';
  if (!list.length) return html + note('Aucune friche : aucune société privée n’a fait faillite, ou les friches ont été reprises.');
  html += '<table class="grid"><tr><th>Friche</th><th>Case</th><th>Ruine dans</th><th></th><th></th></tr>';
  for (const f of list) html += `<tr><td>${FACILITIES[f.type].name} de ${f.ruin.firmName}</td><td>${cellName(f)}</td><td>${fmt(Math.max(0, FRICHE.decayMonths - (state.day - f.ruin.since) / 30.44))} mois</td>`
    + `<td>${button('friche-takeover', `Reprendre en régie (${fmt(takeoverPrice(f))})`, `data-id="${f.id}"`)}</td><td>${button('friche-demolish', `Démolir (${fmt(FRICHE.demolishCost)})`, `data-id="${f.id}"`)}</td></tr>`;
  return html + '</table>';
}
// Commerce : marchandises, réserves, importations et exportations automatiques, contrats, entrepôts
const stockGoods = () => Object.keys(GOODS).filter(g => !GOODS[g].fleet && !GOODS[g].migrants && !GOODS[g].well);
const nationalStock = g => warehouses().reduce((s, w) => s + (w.stock[g] || 0), 0);

// Niveau d'un entrepôt et bouton d'agrandissement (le port garde sa grande capacité)
function warehouseExpandCell(w) {
  const busy = state.projects.find(p => p.type === 'expand' && p.warehouseId === w.id && p.status === 'active');
  const g = warehouseGrowth(w), ext = g.kind === 'extension', cost = fmt(specCost(g.spec));
  const tip = `title="${ext ? `Le bâtiment est plein (${fmt(whBuildingSize(w))} niveaux) : une extension en ajoute ${fmt(BUILDING.extensionPlaces)}, pour la moitié du prix d’un entrepôt ; chaque niveau se paie ensuite à son prix.` : 'Un niveau à prix fixe, surtout en bois scié et en briques.'}"`;
  if (isPortDepot(w)) return busy ? `<small><a href="#" data-action="open-project" data-id="${busy.id}">docks : ${busy.extension ? 'extension' : 'agrandissement'} ${fmt(busy.progress * 100)} %</a></small>`
    : button('expand-warehouse', ext ? `Extension des docks, ${cost}` : `Agrandir les docks (+${fmt(WAREHOUSE.capacityT)} t), ${cost}`, `data-id="${w.id}" ${tip}`);
  const lvl = w.level || 1;
  if (busy) return `<small>niveau ${fmt(lvl)} · <a href="#" data-action="open-project" data-id="${busy.id}">${busy.extension ? 'extension' : 'agrandissement'} ${fmt(busy.progress * 100)} %</a></small>`;
  return `<small>niveau ${fmt(lvl)} sur ${fmt(whBuildingSize(w))}</small> ${button('expand-warehouse', ext ? `Extension (niveaux ${fmt(whBuildingSize(w) + 1)} à ${fmt(whBuildingSize(w) + BUILDING.extensionPlaces)}), ${cost}` : `Agrandir (${fmt((w.capacity || WAREHOUSE.capacityT) * (1 + WAREHOUSE_EXPAND.perLevel * lvl))} t), ${cost}`, `data-id="${w.id}" ${tip}`)}${demolishWarehouseBtn(w)}`;
}
// Démolir : un entrepôt (pas celui d'un port, qui se démolit avec son port), un quai ou un port tant qu'il en reste un autre
const demolishWarehouseBtn = w => isPortDepot(w) ? '' : ' ' + button('demolish-warehouse', `Démolir (${fmt(DEMOLITION.cost)})`, `data-id="${w.id}"`);
const demolishPortBtn = P => allPorts().length <= 1 ? '' : ' ' + button('demolish-port', `Démolir (${fmt(DEMOLITION.cost)})`, `data-id="${P.depotId}"`);
// Politique commerciale (Commerce) : une ligne par famille de produits qui s'importe, ses réglages, et pour chacun de ses biens
// de quoi décider (consommation, production, stock)
function tradePolicyHtml() {
  // Une liste fixe de familles (lignes groupées par famille) : jamais paginée
  const seen = hqBuilt('economy');
  let html = `<h3>Politique commerciale</h3><table class="grid fold"><tr><th>Famille</th><th>Régime</th><th>Plafond par mois (valeur)</th><th>Douane</th><th>Stock de sécurité (semaines)</th><th>Bien</th>${seen ? '<th>Couverture</th>' : ''}<th>État</th></tr>`;
  for (const f of Object.keys(TRADE_FAMILIES)) {
    const goods = famImports(f);
    if (!goods.length) continue; // huile et savon : rien ne s'importe
    const P = famPolicy(f), reg = P.regime || 'licence', span = goods.length > 1 ? ` rowspan="${goods.length}"` : '';
    const sel = `<select data-policy-regime="${f}">${Object.entries(TRADE_POLICY.regimes).map(([k, n]) => `<option value="${k}" ${k === reg ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const cap = reg === 'capped' ? `<input type="number" min="0" step="100" value="${Math.round(P.cap || 0)}" data-policy-cap="${f}" class="small"><br><small>importé ${fmt(famUsed(f))}, reste ${fmt(Math.max(0, (P.cap || 0) - famUsed(f)))}</small>`
      : `—${famUsed(f) ? `<br><small>importé ce mois : ${fmt(famUsed(f))}</small>` : ''}`;
    const duty = `<input type="number" min="0" max="${Math.round(customsMax() * 100)}" step="1" value="${P.duty == null ? '' : Math.round(P.duty * 100)}" placeholder="${Math.round(customsRate() * 100)}" data-policy-duty="${f}" class="small"> %`;
    const weeks = `<input type="number" min="0" max="${TRADE_POLICY.maxSafetyWeeks}" step="1" value="${P.safetyWeeks || 0}" data-policy-weeks="${f}" class="small">`;
    goods.forEach((g, i) => {
      const blocked = state.importBlocked && state.importBlocked[g];
      const safety = P.safetyWeeks ? `<br><small>sécurité : ${qtyLabel(g, P.safetyWeeks * weeklyUse(g))} au port</small>` : '';
      html += '<tr>' + (i ? '' : `<td${span}>${TRADE_FAMILIES[f].name}</td><td${span}>${sel}</td><td${span}>${cap}</td><td${span}>${duty}</td><td${span}>${weeks}</td>`)
        + `<td>${GOODS[g].name}</td>${seen ? `<td class="${stockCover(g) !== null && stockCover(g) < 2 ? 'warn' : ''}">${stockCoverText(g)}${safety}</td>` : ''}<td>${blocked ? `<small class="warn">${blocked}</small>` : ''}${seen ? '' : safety}</td></tr>`;
    });
  }
  return html + '</table>' + note(`Les réglages valent pour toute la famille. Sous licence : l’État importe pour ses chantiers, camps et réserves ; les entreprises et les commerçants demandent une licence, décidée selon la règle des licences. Libre : leurs licences sont accordées d’office. Plafonné : toutes les importations automatiques de la famille, État compris, tiennent dans une valeur par mois (au prix mondial). Fermé : plus aucune importation automatique, chantiers de l’État compris, qui attendent la production du pays. Les contrats d’achat signés et les commandes spéciales passent toujours. Douane vide : le taux général (${fmt(customsRate() * 100)} %), au plus ${fmt(customsMax() * 100)} % ; une douane plus haute relève aussi le plafond du prix intérieur. Le stock de sécurité garde au port d’arrivée tant de semaines de consommation du pays pour chaque bien de la famille, en plus des réserves des entrepôts. Couverture : le stock du pays en semaines de consommation (Économie, Bilan par bien ; il faut le siège de l’Économie).`);
}
// Vocation d'un entrepôt : polyvalent, collecte, distribution, dédié (avec ses biens) ; un port suit la sienne (Ports et navires)
function warehouseVocationCell(w) {
  const P = portAt(w);
  if (P) return `<small>port : ${PORT_VOCATIONS[vocationOf(P)].toLowerCase()}</small>`;
  const v = whVocationOf(w);
  let html = `<select data-wh-vocation="${w.id}">${Object.entries(WAREHOUSE_VOCATIONS).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  if (v === 'goods') html += '<br>' + stockGoods().map(g => `<label class="small"><input type="checkbox" data-wh-good="${w.id}" data-good="${g}" ${(w.goods || []).includes(g) ? 'checked' : ''}> ${GOODS[g].name.toLowerCase()}</label>`).join(' ');
  return html;
}
// Vocation d'un port : polyvalent, import, export (avec ses biens)
const exportableGoods = () => [...new Set(Object.values(FACILITIES).map(d => d.output))].filter(g => GOODS[g] && !GOODS[g].well);
function vocationCell(P) {
  const v = vocationOf(P);
  let html = `<select data-vocation="${P.depotId}">${Object.entries(PORT_VOCATIONS).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  if (P === state.port) html += ' <small>port d’arrivée</small>';
  if (v === 'export') html += '<br>' + exportableGoods().map(g => `<label class="small"><input type="checkbox" data-export-good="${P.depotId}" data-good="${g}" ${exportsGood(P, g) ? 'checked' : ''}> ${GOODS[g].name.toLowerCase()}</label>`).join(' ');
  return html;
}
// Suivi d'un contrat : départ, stock au départ, en route, acheminé ce mois et d'où, reste à livrer, cause du manque
// Phase d'un contrat : préavis, montée à 50 %, plein volume (avec les dates)
function contractPhase(c) {
  const s = contractStart(c), ramp = s + Math.round(DIPLOMACY.rampMonths * 30.44);
  if (state.day < s) return `préavis jusqu’au ${shortDate(s)} (rien n’est exigé), puis montée à ${fmt(DIPLOMACY.rampShare * 100)} % jusqu’au ${shortDate(ramp)}`;
  if (state.day < ramp) return `montée à ${fmt(DIPLOMACY.rampShare * 100)} % du volume (${cargo(c.good, c.monthly * DIPLOMACY.rampShare)} par mois) jusqu’au ${shortDate(ramp)}, plein volume ensuite`;
  return `plein volume (${cargo(c.good, c.monthly)} par mois) depuis le ${shortDate(ramp)}, jusqu’au ${shortDate(c.endDay)}`;
}
// Entrepôts, bien par bien : stock, propriétaire, semaines de couverture, tendance sur 4 semaines, capacité utilisée
function warehouseGoodsHtml() {
  let html = '<h3>Stocks par entrepôt</h3>';
  for (const w of warehouses()) {
    const goods = stockGoods().filter(g => (w.stock[g] || 0) >= 0.01 || ((w.hist || [])[4] || {})[g] >= 0.01);
    const cap = capacityOf(w) || 1;
    html += `<p><b>${w.name}</b> <small>(${cellName(w)})</small> · ${bar(Math.min(1, stockTons(w) / cap), `${fmt(stockTons(w))} / ${fmt(cap)} t`)}</p>`;
    if (!goods.length) { html += note('Vide.'); continue; }
    html += '<table class="grid"><tr><th>Bien</th><th>Stock</th><th>Propriétaire</th><th>Couverture</th><th>Tendance (4 sem.)</th><th>Capacité utilisée</th><th></th></tr>';
    for (const g of goods) {
      const q = Math.max(0, w.stock[g] || 0), use = weeklyUse(g), weeks = use > 1e-6 ? physicalStock(g) / use : Infinity;
      const was = ((w.hist || [])[4] || (w.hist || [])[w.hist ? w.hist.length - 1 : 0] || {})[g] || 0, trend = q - was;
      const own = stockOwners(g), owner = own.prod + own.snd < 0.01 ? '—' : own.prodShare >= 0.99 ? 'producteurs' : own.prodShare <= 0.01 ? 'Société nationale' : `producteurs ${fmt(own.prodShare * 100)} %, Société nationale ${fmt((1 - own.prodShare) * 100)} %`;
      const pile = use > 0 && q > use * ALERTS.pileWeeks, short = use > 0 && weeks < ALERTS.shortageWeeks;
      html += `<tr class="${pile ? 'pile' : short ? 'short' : ''}"><td>${GOODS[g].name}</td><td>${cargo(g, q)}</td><td><small>${owner}</small></td><td>${weeks === Infinity ? '<small>pas de consommation</small>' : fmt(weeks) + ' sem.'}</td>`
        + `<td>${Math.abs(trend) < 0.01 ? 'stable' : (trend > 0 ? '↗ ' : '↘ ') + fmtSigned(trend)}</td><td>${fmt(q * GOODS[g].tons / cap * 100)} %</td><td>${pile ? '<span class="stamp amber">Accumulation</span>' : short ? '<span class="stamp">Pénurie</span>' : ''}</td></tr>`;
    }
    html += '</table>';
  }
  return html + note(`Couverture : stock du pays divisé par la consommation de la semaine (moyenne des 4 dernières). Accumulation : plus de ${fmt(ALERTS.pileWeeks)} semaines de consommation dans l’entrepôt ; pénurie : moins de ${fmt(ALERTS.shortageWeeks)} semaines dans le pays. Seul le stock des producteurs s’exporte.`);
}
// ---------- Contrats entre États, en cartes (Commerce › Contrats) ----------
// Une carte courte par engagement, toutes de la même taille : qui, quoi, où en est le mois (barre), les dernières semaines
// (bâtons), ce qui bloque. Un clic l'ouvre en grand, sur fond flou, avec tout le détail (et « Résilier » pour une livraison).
const contractBadge = st => `<span class="stamp${st === 'late' || st === 'default' ? '' : st === 'notice' ? ' amber' : ' blue'}">${CONTRACT_STATES[st]}</span>`;
// Clé d'une carte : genre et identifiant (livraison c12, achat sbahari|tools, accord a7, prêt l3)
const contractKey = x => x.kind === 'Livraison' ? 'c' + x.raw.id : x.kind === 'Achat' ? 's' + x.key : x.kind === 'Accord commercial' ? 'a' + x.raw.id : 'l' + x.raw.id;
// Barre d'avancement : fait sur total, avec un trait à ce qui est dû à ce jour (rouge si l'on est en dessous)
function contractMeter(done, total, label, due = 0) {
  const f = v => total > 0 ? clamp(v / total * 100, 0, 100) : 0;
  return `<div class="cmeter${due > 0 && done + 1e-9 < due ? ' behind' : ''}"><span style="width:${f(done)}%"></span>`
    + `${due > 0 && due < total ? `<i style="left:${f(due)}%" title="dû à ce jour"></i>` : ''}<b>${label}</b></div>`;
}
// Les dernières semaines en bâtons (la plus ancienne à gauche), le rythme d'une semaine en pointillé
function contractWeekBars(weeks, g, target) {
  if (!weeks.length) return '<p><small>Aucune expédition encore.</small></p>';
  const top = Math.max(target, ...weeks.map(w => w.qty)) || 1;
  return `<div class="cweeks"><div class="cw-bars">${weeks.map(w => `<span style="height:${Math.max(2, w.qty / top * 100)}%" title="${shortDate(w.day)} : ${cargo(g, w.qty)}"></span>`).join('')}`
    + `${target > 0 ? `<i style="bottom:${target / top * 100}%" title="rythme d’une semaine : ${cargo(g, target)}"></i>` : ''}</div>`
    + `<div class="cw-days">${weeks.map(w => `<small>${shortDate(w.day).replace(/\s\d{4}$/, '')}</small>`).join('')}</div></div>`;
}
const cLabel = t => `<p class="clabel">${t}</p>`;
// Phase d'une livraison en deux mots
function contractPhaseShort(c) {
  const s = contractStart(c), ramp = s + Math.round(DIPLOMACY.rampMonths * 30.44);
  return state.day < s ? 'préavis' : state.day < ramp ? `montée à ${fmt(DIPLOMACY.rampShare * 100)} %` : 'plein volume';
}
// Livraison (contrat ferme d'export)
function contractPartsDelivery(x) {
  const c = x.raw, g = c.good, req = requiredVolume(c), dom = gameDate().getUTCDate(), due = req * Math.min(1, dom / 30.44), sent = c.monthDelivered || 0;
  const left = Math.max(0, req - sent), weeks = (c.weeks || []).slice(0, 5).reverse();
  const head = `<b>${MARKETS[c.partner].name} · ${GOODS[g].name}</b> ${contractBadge(x.state)}<br><small>Livraison${c.exclusive ? ' · exclusivité' : ''}${c.guaranteeLoan ? ' · garantie d’un prêt' : ''} · ${contractPhaseShort(c)}<br>Rasi livre ${cargo(g, c.monthly)} par mois à ${fmt(c.price)} l’unité, jusqu’au ${x.endText}</small>`;
  let short = '';
  if (!req) short += `<p>Rien n’est exigé avant le ${shortDate(contractStart(c))}, puis ${fmt(DIPLOMACY.rampShare * 100)} % du volume pendant ${fmt(DIPLOMACY.rampMonths)} mois.</p>`;
  else short += cLabel('Ce mois') + contractMeter(sent, req, `${fmt(sent)} / ${cargo(g, req)}`, due)
    + `<p><small>${cargo(g, due)} dus à ce jour${left > 0.5 ? ` · reste ${cargo(g, left)}` : ' · mois livré'}</small></p>`;
  short += cLabel('Dernières semaines') + contractWeekBars(weeks, g, (req || c.monthly) / WEEKS_PER_MONTH);
  if (left > 0.5 && c.reason) short += `<p><span class="stamp">Bloqué</span> <small class="warn">${c.reason}</small></p>`;
  let detail = '<table>';
  detail += row('Phase', contractPhase(c));
  detail += row('Expéditions par semaine', weeks.length ? weeks.map(w => `${shortDate(w.day)} : ${cargo(g, w.qty)}`).join(' · ') : 'aucune encore');
  detail += row('Dernier manque', c.lastShort ? `<span class="warn">${c.lastShort.reason}</span> <small>(semaine du ${shortDate(c.lastShort.day)})</small>` : 'aucun');
  detail += row('Acheminement', `<small>${contractTrack(c)}</small>`);
  detail += row('Renégociation', `<small>${x.renegotiation}</small>`);
  detail += row('Pour honorer', `<small>${needsText(g, c.monthly)}</small>`);
  detail += '</table>' + note(`Partent à l’export le stock invendu des producteurs, puis le vieux stock de la ${DISTRIBUTION.name} (gardé plus de ${fmt(DISTRIBUTION.oldStockWeeks)} semaines).`);
  return { head, short, detail, foot: button('end-contract', 'Résilier', `data-id="${c.id}" class="small"`) };
}
// Achat (fournisseur trouvé par une mission) : une cargaison par mois, commandée par la Société nationale
function contractPartsSupplier(x) {
  const s = x.raw, g = x.good, hist = s.delayHist || [], reg = supplierRegularity(s);
  const head = `<b>${MARKETS[x.partner].name} · ${GOODS[g].name}</b> ${contractBadge(x.state)}<br><small>Achat${s.exclusive ? ' · exclusivité' : ''} · Rasi achète ${cargo(g, s.monthly || 0)} par mois à ${fmt(s.factor * 100)} % du prix mondial, jusqu’au ${x.endText}</small>`;
  const ships = state.ships.filter(sh => sh.supplierKey === x.key);
  const shipText = sh => sh.status === 'sea' ? `${sh.name} en route, arrivée prévue le ${shortDate(sh.arriveDay)}`
    : `<span class="${state.day - sh.arriveDay > RENEWAL.supplierDelayOkDays ? 'warn' : ''}">${sh.name} au mouillage, ${cargo(g, sh.qty)} à décharger (${fmt(Math.max(0, state.day - sh.arriveDay))} jours depuis l’arrivée prévue)</span>`;
  let short = cLabel('Cargaison du mois') + `<p><small>${ships.length ? ships.map(shipText).join('<br>') : 'aucune en route'}</small></p>`;
  short += cLabel('Déchargées à l’heure') + (hist.length ? contractMeter(reg, 1, `${fmt(reg * 100)} % des ${fmt(hist.length)} dernières`) : '<p><small>aucune cargaison déchargée pour l’instant</small></p>');
  let detail = '<table>';
  detail += row('Volume', `${cargo(g, s.monthly || 0)} par mois, commandés chaque début de mois par la ${DISTRIBUTION.name}`);
  detail += row('Délai de déchargement', hist.length ? `dernières cargaisons : ${hist.slice(0, 6).map(d => d > RENEWAL.supplierDelayOkDays ? `<span class="warn">${fmt(d)} j</span>` : `${fmt(d)} j`).join(', ')} <small>(à l’heure : moins de ${fmt(RENEWAL.supplierDelayOkDays)} jours de retard)</small>` : '—');
  detail += row('Renégociation', `<small>${x.renegotiation}</small>`);
  detail += '</table>' + note(`Le délai de déchargement fait la renégociation : au moins ${fmt(RENEWAL.goodShare * 100)} % des cargaisons à l’heure, jusqu’à +${fmt(RENEWAL.moreVolume * 100)} % de volume ; moins de ${fmt(RENEWAL.badShare * 100)} %, −${fmt(RENEWAL.lessVolume * 100)} %. Un quai saturé ou un entrepôt de port plein retarde le déchargement.`);
  return { head, short, detail, foot: '' };
}
// Accord commercial : une ligne par produit ; pour ce que le partenaire achète, la vente du mois face au plafond
function contractPartsAgreement(x) {
  const a = x.raw;
  const head = `<b>${MARKETS[a.country].name} · accord commercial</b> ${contractBadge(x.state)}<br><small>${fmt(a.years)} ans, jusqu’au ${x.endText}${a.customsCut ? ` · douane −${fmt(a.customsCut * 100)} %` : ''}</small>`;
  let short = '', detail = '<table>';
  for (const l of a.lines) {
    const g = l.good, key = a.id + '|' + g;
    if (l.side !== 'buy') { short += `<p><b>${GOODS[g].name}</b> : Rasi achète à ${fmt(l.factor * 100)} % du prix mondial${l.monthly ? `, au plus ${cargo(g, l.monthly)} par mois` : ''}.</p>`; continue; }
    const sold = (state.agreementSold || {})[key] || 0, week = (state.agreementWeek || {})[key];
    short += `<p><b>${GOODS[g].name}</b> : ${MARKETS[a.country].name} achète à ${fmt(l.price)} l’unité.</p>`
      + (l.monthly ? contractMeter(sold, l.monthly, `${fmt(sold)} / ${cargo(g, l.monthly)} ce mois`) : `<p><small>${cargo(g, sold)} vendus ce mois, sans plafond</small></p>`);
    detail += row(GOODS[g].name, `cette semaine : ${week ? (week.qty > 0.5 ? `${cargo(g, week.qty)} partis` : `<span class="warn">${week.reason || 'rien parti'}</span>`) : 'pas encore évalué'} · mois dernier : ${cargo(g, l.lastMonth || 0)}`);
  }
  detail += '</table>' + note('Le produit couvert par l’accord s’échange seul, chaque semaine, sans mission : l’excédent sur la demande intérieure, dans la limite du plafond et du quai.');
  return { head, short, detail, foot: '' };
}
// Prêt bilatéral : encours, retard (étapes), garantie, contrat mixte
function contractPartsLoan(x) {
  const l = x.raw;
  const head = `<b>${MARKETS[x.partner].name} · prêt${l.inKind ? ' (contrat mixte)' : ''}</b> ${contractBadge(x.state)}<br><small>${fmt(l.amount)} à ${pct1(l.rate)} %, mensualité ${fmt(l.monthly)}</small>`;
  let short = cLabel('Remboursé') + contractMeter(Math.max(0, l.amount - l.principal), l.amount, `encours ${fmt(l.principal)}`);
  if (l.arrears) short += `<p><span class="stamp">Arriérés</span> <small class="warn">${fmt(l.arrears)}${l.late ? `, ${fmt(l.late)} mois de retard` : ''}${l.stage >= 9 ? ' · garantie activée' : ''}</small></p>`;
  short += `<p><small>Garantie : ${guaranteeText(l.guarantee)}</small></p>`;
  let detail = '<table>';
  if (l.paidKind) detail += row('Remboursé en nature', `${fmt(l.paidKind)}${l.lastKind ? ` <small>(${fmt(l.lastKind)} ce mois)</small>` : ''}`);
  detail += row('Fin prévue', x.endText);
  detail += '</table>' + note(`Pénalité à ${fmt(LOANS.latePenalty)} mois de retard, garantie à ${fmt(LOANS.lateGuarantee)}, défaut à ${fmt(LOANS.lateDefault)}.`);
  return { head, short, detail, foot: '' };
}
function contractParts(x) {
  if (x.kind === 'Livraison') return contractPartsDelivery(x);
  if (x.kind === 'Achat') return contractPartsSupplier(x);
  if (x.kind === 'Accord commercial') return contractPartsAgreement(x);
  return contractPartsLoan(x);
}
// La carte d'un engagement (format du catalogue) ; full : en grand, avec le détail et les actions
function contractCard(x, full = false) {
  const P = contractParts(x), key = 'contract:' + contractKey(x);
  const card = catalogCard(key, P.head, P.short + (full ? P.detail : ''), full ? P.foot : button('card-open', 'Détail', `data-card="${key}" class="small"`), full);
  return full ? card : card.replace('<div class="card">', `<div class="card" data-card-click="${key}" title="Cliquer pour le détail">`);
}
function contractTrack(c) {
  const g = c.good;
  const from = depotById(c.fromId) || (ROUTES[c.partner].mode === 'land' ? borderDepot() : exportPort(g));
  if (!from) return ROUTES[c.partner].mode === 'land' ? '<span class="warn">Route de terre fermée : il faut un poste frontière (avant-poste nord).</span>'
    : '<span class="warn">Aucun port d’export ni polyvalent : un port d’import n’expédie jamais (Transports › Ports et navires).</span>';
  const req = requiredVolume(c), left = Math.max(0, req - (c.monthDelivered || 0));
  const enRoute = sumQty(state.transports, o => o.to === from.id && o.good === g);
  const src = feedText(g);
  const parts = [
    `Départ : ${from.name} (${cargo(g, from.stock[g] || 0)} sur place)`,
    `en route vers lui : ${cargo(g, enRoute)}`,
    `acheminé ce mois : ${src || 'rien encore'}`,
    req ? `reste à livrer ce mois : <b>${cargo(g, left)}</b>` : `préavis jusqu’au ${shortDate(contractStart(c))}`,
  ];
  let html = parts.join(' · ');
  if (left > 0.5 && c.reason) html += ` · <span class="warn">${c.reason}</span>`;
  if (c.lastMonth) html += `<br>Mois dernier : ${cargo(g, c.lastMonth.delivered)} livrés sur ${fmt(c.lastMonth.required)} exigés${c.lastMonth.from ? `, venus de ${c.lastMonth.from}` : ''}.`;
  return html;
}
// Transports : quais, charrettes, cargaisons, entrepôts (les pages viennent de la vue du Commerce)
function transportSummary() {
  const sea = state.ships.reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0);
  return kpis([
    ['Quai effectif', allPorts().map(P => `${depotById(P.depotId).name} ${fmt(quayCapacity(P))} t`).join(' · ') + ' / sem.'],
    ['Multiplicateur du quai', fmt(Math.max(0.3, funded('transport') * staffed('transport')) * 100) + ' %', funded('transport') * staffed('transport') < 1 ? 'neg' : ''],
    ['Déchargé la semaine passée', fmt(allPorts().reduce((t, P) => t + (P.lastUnloadedT || 0), 0)) + ' t'],
    ['Cargaisons en mer', fmt(sea) + ' t'],
    ['Charrettes', `${fmt(cartsInService())} en service sur ${fmt(totalCarts())}`],
    ['Entrepôts', fmt(warehouses().length)],
  ]);
}
function commerceSummary() {
  const port = portDepot();
  const sea = state.ships.reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0);
  const exportsWeek = state.contracts.reduce((s, c) => s + (c.lastRevenue || 0), 0) + Object.values(state.agreementWeek || {}).reduce((s, r) => s + (r.revenue || 0), 0);
  let html = kpis([
    ['Quai', allPorts().length > 1 ? allPorts().map(P => `${depotById(P.depotId).name} ${fmt(P.unloadTPerWeek)} t`).join(' · ') + ' / sem.' : `${fmt(state.port.unloadTPerWeek)} t / sem. ${state.port.built ? '(à quai)' : '(plage, sans quai)'}`],
    ['Déchargé la semaine passée', fmt(allPorts().reduce((t, P) => t + (P.lastUnloadedT || 0), 0)) + ' t'],
    ['Cargaisons en mer', fmt(sea) + ' t'],
    ['Charrettes', `${fmt(cartsInService())} en service sur ${fmt(totalCarts())} (${fmt(state.cartsUsed)} occupées)`],
    ['Exportations', fmt(exportsWeek * WEEKS_PER_MONTH) + ' / mois'],
  ]);
  const blocked = Object.entries(state.importBlocked || {});
  if (blocked.length) html += `<p class="warn">Importations bloquées : ${blocked.map(([g, e]) => `${GOODS[g].name.toLowerCase()} (${e.toLowerCase().replace(/\.$/, '')})`).join(', ')}.</p>`;

  // Société nationale de distribution : trésorerie, stocks, ventes, pénuries
  {
    const snd = state.snd, m = WEEKS_PER_MONTH;
    const stockValue = Object.entries(snd.stock).reduce((t, [g, q]) => t + Math.max(0, q) * (snd.avg[g] || marketPrice(g)), 0);
    const short = Object.entries(state.importBlocked || {}).filter(([, e]) => /pénurie/.test(e));
    html += `<h3>${DISTRIBUTION.name}</h3><p>Trésorerie <b class="${snd.cash < 1000 ? 'warn' : ''}">${fmt(snd.cash)}</b>${snd.advance > 0 ? ` <small class="warn">(avance du Trésor : ${fmt(snd.advance)})</small>` : ''} · stocks ${fmt(stockValue)} · ventes ${fmt(snd.week.sales * m)} / mois. `
      + `${button('recapitalize', `Recapitaliser (+${fmt(DISTRIBUTION.recapital)} du Trésor)`)} ${button('open-enterprise', 'Fiche de la Société', 'data-type="snd"')}</p>`;
    if (short.length) html += `<p class="warn">Pénurie : ${short.map(([g]) => GOODS[g].name.toLowerCase()).join(', ')} ne peuvent pas être importés, faute de trésorerie de la Société.</p>`;
    html += note(`Elle importe ce que l’État commande et ce qui manque sous les réserves des entrepôts (seuils minimaux), détient les stocks du port et des entrepôts, et les revend au coût rendu plus ${fmt(DISTRIBUTION.margin * 100)} % : aux chantiers de l’État, aux entreprises publiques, aux sociétés privées. Sans trésorerie, elle n’importe plus. Les commerçants gardent les biens de consommation des ménages.`);
  }

  // Accords commerciaux : les produits couverts s'échangent directement
  html += salesTableHtml();
  html += '<h3>Accords commerciaux</h3>';
  const ags = (state.agreements || []).filter(a => !a.ended || a.endDay > state.day);
  if (!ags.length) html += note('Aucun accord. Une mission « accord commercial » aux Relations extérieures en négocie un : ensuite, plus besoin de mission pour échanger les produits couverts.');
  else html += note(`Produits que le pays achète : chaque semaine, l’excédent par rapport à la demande intérieure (besoins des chantiers, camps et ateliers, réserves des entrepôts, un mois de vivres des ménages) part seul au prix de l’accord, dans la limite du plafond et du quai. Seuls les producteurs vendent (entreprises publiques, sociétés privées), sur leur invendu et jamais sous leur coût de revient ; la ${DISTRIBUTION.name} ne vend qu’à l’intérieur ; le journal annonce la première vente et fait le bilan de chaque mois. Rien n’est exigé, donc pas de pénalité. Un « contrat ferme » garantit au contraire un volume chaque mois (préavis, pénalités si la livraison manque) et prend alors la place de la vente automatique.`);
  for (const a of ags) {
    html += `<p><b>${MARKETS[a.country].name}</b> · jusqu’au ${shortDate(a.endDay)}${a.customsCut ? ` · douane réduite de ${fmt(a.customsCut * 100)} %` : ''}${a.endDay <= state.day ? ' <span class="warn">(expiré)</span>' : ''}</p><table class="grid"><tr><th>Produit</th><th>Sens</th><th>Prix</th><th>Plafond / mois</th><th></th></tr>`;
    for (const l of a.lines) {
      let act;
      if (l.side !== 'buy') act = '<small>importé à ce prix automatiquement</small>';
      else if (state.contracts.some(c => c.partner === a.country && c.good === l.good)) act = '<small>servi par un contrat ferme (voir Contrats › En cours)</small>';
      else {
        const key = a.id + '|' + l.good, wk = (state.agreementWeek || {})[key];
        const month = (state.agreementSold || {})[key] || 0;
        act = `<small>Vente automatique de l’excédent : <b>${cargo(l.good, month)}</b> ce mois`
          + (wk && wk.qty >= 0.5 ? `, ${cargo(l.good, wk.qty)} la semaine passée` : '')
          + (l.lastMonth ? ` · mois dernier ${cargo(l.good, l.lastMonth)}` : '')
          + (wk && wk.reason ? `<br><span class="warn">${wk.reason}</span>` : '')
          + (!routeOpen(a.country) ? '<br><span class="warn">route de terre fermée : il faut un poste frontière</span>' : '')
          + `</small><br>${button('agreement-contract', 'Contrat ferme', `data-id="${a.id}" data-good="${l.good}" title="Volume garanti chaque mois, préavis de ${fmt(DIPLOMACY.noticeMonths)} mois, pénalités si la livraison manque"`)}`;
      }
      html += `<tr><td>${GOODS[l.good].name}</td><td>${l.side === 'buy' ? `${MARKETS[a.country].name} achète` : `${MARKETS[a.country].name} vend`}</td><td>${l.side === 'buy' ? fmt(l.price) : fmt(l.factor * 100) + ' % du prix mondial'}</td><td>${l.monthly ? cargo(l.good, l.monthly) : 'sans plafond'}</td><td>${act}</td></tr>`;
    }
    html += '</table>';
  }

  // Ports : niveau, quai, entrepôt, fonctionnement, agrandissement
  html += '<h3>Ports</h3><table class="grid"><tr><th>Port</th><th>Vocation</th><th>Niveau</th><th>Quai effectif</th><th>Entrepôt du port</th><th>Fonctionnement</th><th></th></tr>';
  for (const P of allPorts()) {
    const d = depotById(P.depotId), L = PORT_LEVELS[portLevel(P)];
    const busy = state.projects.find(x => x.type === 'portExpand' && x.depotId === P.depotId && x.status === 'active');
    const act = portLevel(P) === 'port' ? (busy ? `<small>agrandissement ${fmt(busy.progress * 100)} %</small>` : button('expand-port', 'Agrandir (400 t / sem., 2 000 t)', `data-id="${P.depotId}"`))
      : portLevel(P) === 'extended' ? '<small>niveau maximal</small>' : '<small>quai sauvage ou port à bâtir aux Chantiers</small>';
    const act2 = busy ? '' : demolishPortBtn(P);
    html += `<tr><td>${d.name} <small>(${cellName(d)})</small></td><td>${vocationCell(P)}</td><td>${L.name}</td><td>${fmt(quayCapacity(P))} t / sem. <small>sur ${fmt(P.unloadTPerWeek)}</small></td>`
      + `<td>${bar(Math.min(1, stockTons(d) / capacityOf(d)), `${fmt(stockTons(d))} / ${fmt(capacityOf(d))} t`)}${P.full ? '<small class="warn">plein : des navires attendent</small>' : ''}</td><td>${fmt(L.opexMonth)} / mois</td><td>${act}${act2}</td></tr>`;
  }
  html += '</table>' + note('Niveaux : plage (25 t par semaine, 300 t), quai sauvage (60 t, 300 t), port initial (150 t, 600 t), port agrandi (400 t, 2 000 t). Dockers et entretien sont payés par les Transports : un budget ou des postes insuffisants ralentissent le quai. Un entrepôt de port plein laisse les navires au mouillage. Chaque région importe par le port le moins cher (fret selon le côté d’où vient la route) ; entre deux ports, les marchandises passent par cabotage quand c’est moins cher que la charrette.');

  // Routes : délai et fret
  html += '<h3>Routes</h3><table class="grid"><tr><th>Route</th><th>Mode</th><th>Délai</th><th>Fret par tonne</th><th>Vend à Rasi</th><th>État</th></tr>';
  for (const r in ROUTES) {
    const R = ROUTES[r];
    const found = Object.keys(state.suppliers[r] || {}).map(g => `${GOODS[g].name.toLowerCase()} (${fmt(state.suppliers[r][g].factor * 100)} %)`);
    const sells = R.sells === 'all' ? 'de tout, au prix mondial' + (found.length ? ' ; ' + found.join(', ') : '') : found.length ? found.join(', ') : '<small>rien : aucun fournisseur trouvé</small>';
    html += `<tr><td>${R.name}</td><td>${R.mode === 'sea' ? 'mer, par le port' : 'terre, par le poste frontière'}</td><td>${fmt(leadWeeks(r))} sem.</td><td>${fmt(R.freightPerTon)}${R.mode === 'land' ? ' + transport terrestre' : ''}</td><td>${sells}</td><td>${routeOpen(r) ? 'ouverte' : '<span class="warn">fermée : pas de poste frontière</span>'}</td></tr>`;
  }
  html += '</table>' + note(`Transport terrestre : ${fmt(LAND.costPerTonKm)} par tonne et par km. Pour un site du nord, la frontière est souvent moins chère que le port.`);

  html += '<div class="cols">';

  // Entrepôts et leurs réserves ; commandes spéciales (matériel, équipes)
  html += '<div><h3>Entrepôts</h3><table class="grid"><tr><th>Entrepôt</th><th>Vocation</th><th>Rempli</th><th>Charrettes</th><th>Stock</th><th>Réserves</th></tr>';
  for (const w of warehouses()) {
    const stock = stockGoods().filter(g => (w.stock[g] || 0) >= 0.5).map(g => `${fmt(w.stock[g])} ${GOODS[g].unit} ${GOODS[g].name.toLowerCase()}`).join(', ') || 'vide';
    const v = whVocationOf(w), resGoods = v === 'goods' ? (w.goods || []) : ['food', 'tools', 'sawnWood', 'limestone'];
    const reserves = w.id === port.id ? stockGoods().map(g => `${GOODS[g].name} <input type="number" min="0" step="5" value="${fmt((w.reserve || {})[g] || 0).replace(/\s/g, '')}" data-reserve="${w.id}" data-good="${g}" class="small">`).join(' ') : isPortDepot(w) ? '<small>port</small>' : v === 'collect' ? '<small>pas de réserve (collecte)</small>'
      : resGoods.length ? resGoods.map(g =>
      `${GOODS[g].name} <input type="number" min="0" step="5" value="${fmt((w.reserve || {})[g] || 0).replace(/\s/g, '')}" data-reserve="${w.id}" data-good="${g}" class="small">`).join(' ') : '<small>cochez ses biens</small>';
    const carts = w.id === port.id ? `${fmt(w.carts || 0)} <small>(réserve de flotte)</small>`
      : `<input type="number" min="0" step="1" value="${w.carts || 0}" data-carts="${w.id}" class="small">`;
    html += `<tr><td>${w.name} <small>(${cellName(w)})</small></td><td>${warehouseVocationCell(w)}</td><td>${bar(Math.min(1, stockTons(w) / capacityOf(w)), `${fmt(stockTons(w))} / ${fmt(capacityOf(w))} t`)}</td>`
      + `<td>${carts}<br><small>${fmt(w.cartsUsed || 0)} occupées${w.blockedWeeks ? ' · <span class="warn">saturé</span>' : ''}</small></td><td>${stock}</td><td>${reserves}<br>${warehouseExpandCell(w)}</td></tr>`;
  }
  html += '</table>' + note('Chaque entrepôt a sa capacité et sa flotte : ses charrettes livrent les chantiers, camps et ateliers de son rayon, et ramènent la production voisine. Les réserves sont des seuils minimaux que la Société nationale remplit ; celle du port d’arrivée est ce qu’il garde en plus, et ne vend pas. Changer le nombre de charrettes d’un entrepôt les prend au port ou les y rend. De nouveaux entrepôts se lancent depuis « Chantiers », n’importe où à terre.');
  html += warehouseGoodsHtml();
  const special = Object.keys(GOODS).filter(g => !GOODS[g].well && !GOODS[g].migrants && !GOODS[g].exportOnly);
  if (!hqBuilt('commerce')) html += `<h3>Commande spéciale (sans attendre le Commerce)</h3><p><span class="stamp">Bloqué</span> Pas de commande spéciale tant que le Commerce n’a pas son siège (${PROJECTS[hqType('commerce')].name.toLowerCase()}) : pas de stock de précaution.</p></div></div>`;
  else html += `<h3>Commande spéciale (sans attendre le Commerce)</h3>
    <div class="form"><select id="spGood">${special.map(g => `<option value="${g}" ${g === ui.spGood ? 'selected' : ''}>${GOODS[g].name}</option>`).join('')}</select><input id="spQty" type="number" min="1" step="1" value="${ui.spQty}">${button('special-order', 'Commander')}</div>
    <p class="quote" id="spQuote"></p></div></div>`;

  // Navires et flux en cours (automatiques)
  const flows = state.transports;
  html += `<div class="cols"><div><h3>Navires</h3>${shipsHtml()}</div><div><h3>Flux en cours</h3>${flows.length ? `<ul class="list">${flows.slice(0, 12).map(transportLine).join('')}</ul>${flows.length > 12 ? note(`… et ${fmt(flows.length - 12)} autres.`) : ''}` : note('Aucun.')}</div></div>`;
  return html;
}

function updateQuotes() {
  const el = document.getElementById('spQuote');
  if (!el) return;
  const qty = Math.floor(Number(ui.spQty));
  if (!(qty > 0)) { el.textContent = 'Quantité invalide.'; return; }
  const q = importQuote(ui.spGood, qty);
  const short = q.cost > spendable();
  const onCredit = !short && q.cost > state.treasury - state.pendingImports - state.pendingOther;
  el.innerHTML = `${cargo(ui.spGood, qty)}${tonsNote(ui.spGood, qty)} · de ${ROUTES[q.route].name} : coût ${fmt(q.cost)} (dont fret ${fmt(q.freight)}, douane ${fmt(q.customs)}) · arrivée le ${shortDate(q.arriveDay)}` + (short ? `<br><span class="warn">${NO_MONEY}</span>` : onCredit ? '<br><small>Payé en partie à crédit sur l’épargne privée.</small>' : '');
}

// Travaux publics : chantiers en cours et main-d'œuvre
// Archive des chantiers : les achevés, à part des chantiers en cours
function archiveProjectsHtml(doneList) {
  if (!doneList.length) return '';
  return '<h3>Archive des chantiers</h3><table class="grid"><tr><th>Projet</th><th>Porteur</th><th>Lieu</th><th>Achevé le</th><th>Coût engagé</th></tr>'
    + [...doneList].sort((a, b) => (b.endDay || 0) - (a.endDay || 0)).map(p => `<tr><td><a href="#" data-action="open-project" data-id="${p.id}">${p.name}</a></td><td>${ownerName(p)}</td><td>${p.type === 'road' ? cellName(p.dest) : cellName(p)}</td><td>${p.endDay ? shortDate(p.endDay) : '—'}</td><td>${fmt(p.type === 'road' ? p.segments.reduce((t, x) => t + (projectById(x) || { spent: 0 }).spent, 0) : p.spent)}</td></tr>`).join('') + '</table>';
}
function projectList(list, withArchive = true) {
  const done = list.filter(p => p.status === 'done');
  if (withArchive && done.length) return projectList(list.filter(p => p.status !== 'done'), false) + archiveProjectsHtml(done);
  if (!list.length) return note('Aucun chantier en cours.');
  return '<ul class="list">' + list.map(p => `<li>
      <a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a> · ${statusText(p)}${p.status !== 'draft' ? ' · ' + cellName(p) : ''}
      ${p.status === 'draft' ? '' : bar(p.progress)}
      ${p.status === 'active' ? `ETA : ${etaText(p)}` : ''}
      ${p.status === 'active' && !p.working && p.blockers.length ? ' ' + blockStamp(p.blockers) : ''}
    </li>`).join('') + '</ul>';
}

function workforceTable() {
  const used = {};
  for (const p of state.projects) if (p.status === 'active') for (const q in p.workers) used[q] = (used[q] || 0) + p.workers[q];
  return '<table class="grid"><tr><th></th><th>Actifs</th><th>Administration</th><th>Exploitations</th><th>Corps voulu</th><th>Corps présent</th><th>Sur chantier</th></tr>' + QS.map(q =>
    `<tr><td>${QUALIFICATIONS[q]}</td><td>${fmtP(laborPool(q))}</td><td>${fmt(Math.min(laborPool(q), state.labor ? state.labor.total[q] || 0 : 0))}${adminVacant(q) ? ` <small class="warn">(${fmtP(adminVacant(q))} vacants)</small>` : ''}</td><td>${fmtP(state.facilityWorkers[q] || 0)}</td><td>${q in state.corps ? fmtP(state.corps[q]) : '—'}</td><td>${q in state.corps ? fmtP(corpsSize(q)) : '—'}</td><td>${fmtP(used[q] || 0)}</td></tr>`).join('') + '</table>'
    + note('Réserve de main-d’œuvre : les actifs de tous les groupes. L’administration y puise d’abord, puis les exploitations, puis le corps des ouvriers des Travaux publics (effectif réglé dans leur OPEX, payé au chantier, salaires imputés aux chantiers). Pour plus d’actifs : les canaux d’immigration de l’Intérieur.');
}

// ---------- Marché du travail : offre, demande, postes vacants, par qualification ----------
// Demande = postes de l'administration + effectifs voulus des sites + corps voulu + ouvriers des chantiers privés.
function laborMarket() {
  const rows = {};
  for (const q of QS) {
    const pool = laborPool(q);
    const admin = state.labor ? state.labor.total[q] || 0 : 0;
    const sitesWanted = state.facilities.reduce((t, f) => t + (f.wanted[q] || 0), 0);
    const sitesHave = state.facilityWorkers[q] || 0;
    const corpsWanted = Math.min(state.corps[q] || 0, corpsDemand(q)); // ce qu'appellent les chantiers en cours
    const corpsHave = q in state.corps ? corpsAtWork(q) : 0;
    const priv = (state.privateBuilders || {})[q] || 0;
    const demand = admin + sitesWanted + corpsWanted + priv;
    const filled = Math.min(pool, admin) + sitesHave + corpsHave + priv;
    const vac = { admin: adminVacant(q), sites: Math.max(0, sitesWanted - sitesHave), corps: Math.max(0, corpsWanted - corpsHave) };
    rows[q] = { pool, demand, filled, vac, vacant: vac.admin + vac.sites + vac.corps, free: Math.max(0, pool - filled) };
  }
  return rows;
}
// ---------- Économie › Emploi : le marché du travail par compétence, par employeur et par secteur ----------
// Un emploi = un actif occupé : postes de l'administration pourvus, ouvriers des sites publics et privés, corps des ouvriers,
// chantiers privés, commerçants et vendeurs, équipes de recherche ; puis les indépendants (sans détail de compétence) et les chômeurs.
// Classement voulu par l'auteur : le corps des ouvriers est une entreprise publique (la régie des travaux), les commerçants des PME,
// les charretiers sont à la Société de transport (l'administration les compte un par charrette).
const EMP_GROUPS = { public: 'Fonction publique', soe: 'Entreprises publiques', conglo: 'Conglomérats', sme: 'PME', indep: 'Indépendants', unemp: 'Chômeurs' };
const EMP_SECTORS = { primary: 'Primaire', secondary: 'Secondaire', tertiary: 'Tertiaire', admin: 'Administration' };
const gdpPtype = t => Object.keys(GDP_PRODUCT_TYPES).find(k => (GDP_PRODUCT_TYPES[k].sites || []).includes(t)) || 'materials';
function employment() {
  const rows = [], fill = q => state.labor ? state.labor.fill[q] ?? 1 : 1, m = WEEKS_PER_MONTH;
  const add = (group, name, n, vacant, sector, ptype, wages) => {
    const total = n.total ?? QS.reduce((t, q) => t + (n[q] || 0), 0);
    rows.push({ group, name, n, total, vacant: vacant || 0, sector, ptype, wages: wages ?? QS.reduce((t, q) => t + (n[q] || 0) * WAGES[q], 0) });
  };
  // Fonction publique : postes × part pourvue, ministère par ministère
  const posts = (state.labor && state.labor.posts) || {}, carts = totalCarts();
  for (const id in posts) {
    const n = {}; let vac = 0;
    for (const q in posts[id]) { const p = id === 'transport' && q === 'N' ? Math.max(0, posts[id][q] - carts) : posts[id][q]; n[q] = p * fill(q); vac += p * (1 - fill(q)); }
    if (QS.some(q => n[q]) || vac) add('public', id === 'transport' ? `${bureauName(id)} (ports et dockers)` : bureauName(id), n, vac, 'admin', 'publicServices');
  }
  const rs = state.researchStaff || {};
  if (QS.some(q => rs[q])) add('public', 'Programmes de recherche', { ...rs }, 0, 'admin', 'publicServices');
  // Entreprises publiques : leurs sites, la Société de transport, le corps des ouvriers
  const sitesOf = pub => {
    const by = {};
    for (const f of state.facilities) {
      if (f.ruin || !f.firm !== pub) continue;
      const r = by[pub ? f.type : f.firm] = by[pub ? f.type : f.firm] || { n: {}, vac: 0, type: f.type };
      for (const q of new Set([...Object.keys(FACILITIES[f.type].max), ...Object.keys(f.workers || {})])) {
        r.n[q] = (r.n[q] || 0) + ((f.workers || {})[q] || 0);
        r.vac += Math.max(0, ((f.wanted || {})[q] || 0) - ((f.workers || {})[q] || 0));
      }
    }
    return by;
  };
  for (const [t, r] of Object.entries(sitesOf(true))) add('soe', ENTERPRISES[t].name, r.n, r.vac, SITE_SECTOR[t] || 'secondary', gdpPtype(t));
  if (carts) add('soe', `${NATIONAL_TRANSPORT.name} (charretiers)`, { N: carts * fill('N') }, carts * (1 - fill('N')), 'tertiary', 'trade');
  const corps = {}; let cv = 0;
  for (const q in state.corps) { corps[q] = corpsAtWork(q); cv += Math.max(0, Math.min(state.corps[q] || 0, corpsDemand(q)) - corpsAtWork(q)); }
  if (QS.some(q => corps[q]) || cv) add('soe', 'Corps des ouvriers (régie des travaux)', corps, cv, 'secondary', 'construction');
  // PME : sociétés privées, chantiers privés, commerçants et vendeurs
  for (const [id, r] of Object.entries(sitesOf(false))) add('sme', (firmById(id) || {}).name || 'Société privée', r.n, r.vac, SITE_SECTOR[r.type] || 'secondary', gdpPtype(r.type));
  const pb = state.privateBuilders || {};
  if (QS.some(q => pb[q])) add('sme', 'Chantiers privés (auto-construction)', { ...pb }, 0, 'secondary', 'construction');
  const mj = Object.fromEntries(QS.map(q => [q, merchantJobs(q)]));
  if (QS.some(q => mj[q])) add('sme', 'Commerçants et vendeurs', mj, 0, 'tertiary', 'trade');
  // Indépendants (la compétence n'est pas suivie) et chômeurs
  const h = state.hh || householdEstimate();
  add('indep', 'Indépendants (cultures vivrières)', { total: state.indepLast ?? h.independents ?? 0 }, 0, 'primary', 'food', (h.independent || 0) * m);
  add('unemp', 'Chômeurs', { total: h.unemployed || 0 }, 0, null, null, 0);
  return rows;
}
// Où le travail manque, en une phrase
function laborDiagnosis() {
  const L = laborMarket(), h = state.hh || householdEstimate();
  const short = QS.filter(q => L[q].vacant > 0).sort((a, b) => L[b].vacant - L[a].vacant);
  const sent = short.length
    ? `Il manque surtout des ${QUALIFICATIONS[short[0]].split(' (')[0].toLowerCase()} (${short[0]}) : ${fmtP(L[short[0]].vacant)} postes vacants, et plus aucun actif ${short[0]} libre. Pour en avoir : un canal d’immigration (Intérieur), ou moins de postes demandés. ${goBtn('Canaux d’immigration', 'interior', 'Immigration', 'Canaux')}`
    : (h.unemployed || 0) > 0 ? `Tous les postes sont pourvus ; ${fmtP(h.unemployed)} actifs n’ont ni emploi ni terre : de la main-d’œuvre pour de nouveaux sites ou le corps.` : 'Tous les postes sont pourvus ; les actifs restants vivent de leurs terres (indépendants).';
  return `<p class="${short.length ? 'warn' : 'note'}">${sent}</p>`;
}
function empOverviewHtml() {
  const R = employment(), h = state.hh || householdEstimate(), L = laborMarket();
  const sal = R.filter(r => r.group !== 'indep' && r.group !== 'unemp').reduce((t, r) => t + r.total, 0);
  const vac = QS.reduce((t, q) => t + L[q].vacant, 0), u = unemploymentRate();
  let html = '<h3>Vue d’ensemble</h3>' + kpis([
    ['Actifs', fmtP(h.actives || 0)], ['Salariés', fmtP(sal)], ['Indépendants', fmtP(state.indepLast ?? h.independents ?? 0)],
    ['Chômeurs', fmtP(h.unemployed || 0), h.unemployed >= 1 ? 'neg' : ''], ['Taux de chômage', fmt(u * 100) + ' %', u > 0.05 ? 'neg' : ''], ['Postes vacants', fmtP(vac), vac >= 1 ? 'neg' : ''],
  ]);
  html += laborDiagnosis();
  html += `<div class="chart-card"><p class="chart-title"><b>Chômage (%)</b> <small>dont chômage technique et corps sans chantier</small></p>${unemploymentChart(state.history.slice(-156))}</div>`;
  return html;
}
// Par compétence : actifs, demande, postes pourvus, vacants (administration, sites, corps), sans poste, et ce qui travaille sur les chantiers
function empSkillsHtml() {
  const L = laborMarket(), used = {};
  for (const p of state.projects) if (p.status === 'active' && !selfBuilt(p)) for (const q in p.workers) used[q] = (used[q] || 0) + p.workers[q];
  let html = '<h3>Par compétence</h3><table class="grid"><tr><th></th><th>Actifs</th><th>Demande</th><th>Postes pourvus</th><th>dont sur les chantiers</th><th>Postes vacants</th><th>Actifs sans poste salarié</th></tr>';
  for (const q of QS) {
    const r = L[q];
    if (!r.pool && !r.demand) continue;
    const detail = [r.vac.admin && `administration ${fmtP(r.vac.admin)}`, r.vac.sites && `sites ${fmtP(r.vac.sites)}`, r.vac.corps && `corps ${fmtP(r.vac.corps)}`].filter(Boolean).join(', ');
    html += `<tr><td>${QUALIFICATIONS[q]}</td><td>${fmtP(r.pool)}</td><td>${fmtP(r.demand)}</td><td>${fmtP(r.filled)}</td><td>${fmtP(used[q] || 0)}</td>`
      + `<td class="${r.vacant ? 'warn' : ''}">${fmtP(r.vacant)}${detail ? `<br><small>${detail}</small>` : ''}</td><td>${fmtP(r.free)}</td></tr>`;
  }
  html += '</table>';
  return html + laborDiagnosis() + note('Les actifs sans poste salarié vivent de leurs terres (indépendants) tant qu’il reste des places autour des lieux habités ; les autres sont au chômage. Les contractuels de Visiwani sont embauchés après les résidents.');
}
const empBlocked = title => `<h3>${title}</h3><p><span class="stamp">Bloqué</span> Pas de relevé détaillé de l’emploi tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
const empCells = r => r.group === 'indep' || r.group === 'unemp' ? QS.map(() => '<td>—</td>').join('') : QS.map(q => `<td>${(r.n[q] || 0) >= 1 ? fmtP(r.n[q]) : '—'}</td>`).join('');
// Par employeur : fonction publique, entreprises publiques, conglomérats, PME, indépendants, chômeurs ; un clic déplie la catégorie
function empEmployersHtml() {
  if (!hqBuilt('economy')) return empBlocked('Par employeur');
  const R = employment(), all = R.reduce((t, r) => t + r.total, 0) || 1;
  let html = `<h3>Par employeur</h3><table class="grid fold"><tr><th>Employeur</th>${QS.map(q => `<th>${q}</th>`).join('')}<th>Total</th><th>Part des actifs</th><th>Salaires / mois</th><th>Postes vacants</th></tr>`;
  for (const [g, name] of Object.entries(EMP_GROUPS)) {
    const xs = R.filter(r => r.group === g), fold = xs.length > 0 && g !== 'indep' && g !== 'unemp', open = ui.empOpen === g && fold;
    const sum = { group: g, n: {}, total: 0, wages: 0, vacant: 0 };
    for (const r of xs) { for (const q of QS) sum.n[q] = (sum.n[q] || 0) + (r.n[q] || 0); sum.total += r.total; sum.wages += r.wages; sum.vacant += r.vacant; }
    const head = fold ? `<span class="fold-mark">${open ? '▾' : '▸'}</span> ` : '';
    html += `<tr class="${fold ? `fold-head${open ? ' open' : ''}` : ''}" ${fold ? `data-action="emp-open" data-key="${g}" title="${open ? 'Replier' : 'Voir le détail'}"` : ''}><td>${head}<b>${name}</b>${!xs.length ? ' <small>aucun pour l’instant</small>' : ''}</td>`
      + `${empCells(sum)}<td><b>${fmtP(sum.total)}</b></td><td>${fmt(sum.total / all * 100)} %</td><td>${g === 'unemp' ? '—' : fmt(sum.wages)}${g === 'indep' ? ' <small>(revenu)</small>' : ''}</td><td class="${sum.vacant >= 1 ? 'warn' : ''}">${sum.vacant >= 1 ? fmtP(sum.vacant) : '—'}</td></tr>`;
    if (open) for (const r of xs.sort((a, b) => b.total - a.total)) html += `<tr class="fold-item"><td>${r.name}</td>${empCells(r)}<td>${fmtP(r.total)}</td><td>${fmt(r.total / all * 100)} %</td><td>${fmt(r.wages)}</td><td>${r.vacant >= 1 ? fmtP(r.vacant) : '—'}</td></tr>`;
  }
  html += `<tr><td><b>Actifs</b></td>${QS.map(() => '<td></td>').join('')}<td><b>${fmtP(all)}</b></td><td>100 %</td><td></td><td></td></tr></table>`;
  return html + note('Fonction publique : postes des ministères pourvus (bureaux, port et dockers, techniciens des Travaux publics, équipes de prospection et de recherche, corps diplomatique). Entreprises publiques : leurs sites, la Société de transport (un charretier par charrette) et le corps des ouvriers, régie des travaux de l’État. PME : sociétés privées, chantiers privés, commerçants et leurs vendeurs. La compétence des indépendants n’est pas suivie.');
}
// Par secteur : primaire, secondaire, tertiaire, administration ; un clic déplie le secteur par filière ; valeur ajoutée par actif
function empSectorsHtml() {
  if (!hqBuilt('economy')) return empBlocked('Par secteur');
  const R = employment().filter(r => r.sector), all = R.reduce((t, r) => t + r.total, 0) || 1, m = WEEKS_PER_MONTH;
  const V = state.gdpViews || {}, S = V.sectors || {}, P = V.products || {};
  const sv = k => { const x = S[k]; return x == null ? 0 : typeof x === 'number' ? x : x.total || 0; };
  const pub = (P.publicServices || {}).total || 0;
  const va = { primary: sv('primary'), secondary: sv('secondary'), tertiary: Math.max(0, sv('tertiary') - pub), admin: pub };
  // une filière n'a sa valeur ajoutée que si tous ses sites sont du même secteur
  const ptVa = (k, sec) => { const sites = (GDP_PRODUCT_TYPES[k] || {}).sites || []; return sites.every(t => (SITE_SECTOR[t] || 'secondary') === sec) && P[k] ? P[k].total : null; };
  let html = `<h3>Par secteur</h3><table class="grid fold"><tr><th>Secteur</th>${QS.map(q => `<th>${q}</th>`).join('')}<th>Total</th><th>Part de l’emploi</th><th>Valeur ajoutée / mois</th><th>par actif</th></tr>`;
  for (const [s, name] of Object.entries(EMP_SECTORS)) {
    const xs = R.filter(r => r.sector === s), open = ui.empOpen === 's:' + s && xs.length;
    const n = {}; let tot = 0;
    for (const r of xs) { for (const q of QS) n[q] = (n[q] || 0) + (r.group === 'indep' ? 0 : r.n[q] || 0); tot += r.total; }
    html += `<tr class="${xs.length ? `fold-head${open ? ' open' : ''}` : ''}" ${xs.length ? `data-action="emp-open" data-key="s:${s}" title="${open ? 'Replier' : 'Voir les filières'}"` : ''}><td>${xs.length ? `<span class="fold-mark">${open ? '▾' : '▸'}</span> ` : ''}<b>${name}</b></td>`
      + `${QS.map(q => `<td>${(n[q] || 0) >= 1 ? fmtP(n[q]) : '—'}</td>`).join('')}<td><b>${fmtP(tot)}</b></td><td>${fmt(tot / all * 100)} %</td><td>${fmt(va[s] * m)}</td><td>${tot >= 1 ? fmt(va[s] * m / tot) : '—'}</td></tr>`;
    if (!open) continue;
    const by = {};
    for (const r of xs) { const b = by[r.ptype] = by[r.ptype] || { n: {}, total: 0, indep: 0 }; for (const q of QS) b.n[q] = (b.n[q] || 0) + (r.group === 'indep' ? 0 : r.n[q] || 0); b.total += r.total; if (r.group === 'indep') b.indep += r.total; }
    for (const [k, b] of Object.entries(by).sort((a, c) => c[1].total - a[1].total)) {
      const v = ptVa(k, s);
      html += `<tr class="fold-item"><td>${(GDP_PRODUCT_TYPES[k] || {}).name || k}${b.indep >= 1 ? ` <small>(dont ${fmtP(b.indep)} indépendants)</small>` : ''}</td>${QS.map(q => `<td>${(b.n[q] || 0) >= 1 ? fmtP(b.n[q]) : '—'}</td>`).join('')}`
        + `<td>${fmtP(b.total)}</td><td>${fmt(b.total / all * 100)} %</td><td>${v == null ? '—' : fmt(v * m)}</td><td>${v == null || b.total < 1 ? '—' : fmt(v * m / b.total)}</td></tr>`;
    }
  }
  html += `<tr><td><b>Actifs occupés</b></td>${QS.map(() => '<td></td>').join('')}<td><b>${fmtP(all)}</b></td><td>100 %</td><td></td><td></td></tr></table>`;
  return html + note('Valeur ajoutée de la semaine écoulée, par mois (vues du PIB). L’administration compte les services publics au coût ; le tertiaire, le commerce, le transport et les loyers. Une filière partagée entre deux secteurs (le bois : coupe et sciage) n’a sa valeur ajoutée qu’au niveau du secteur.');
}

// ---------- Économie › Production et coûts › Demande de la construction (Spin V3, lot 2) ----------
// Par matériau : ce que la construction, les intrants et les autres usages en ont pris sur l'année écoulée, l'indice, la demande
// projetée de l'année qui vient (export compris), la capacité installée, la couverture et le verdict ; les parts des biens hybrides.
function constructionVerdict(d) {
  const C = CONSTRUCTION_DEMAND;
  if (d.cover === null) return '—';
  if (d.cover < C.coverLow) {
    const q = specialOrderQty(d.g);
    return `<span class="warn">sur-demande : investir</span>${q && hqBuilt('commerce') ? `<br>${alertLink({ text: `Commande spéciale de ${cargo(d.g, q)}`, go: specialOrderGo(d.g, q) })}` : ''}`;
  }
  return d.cover >= C.coverHigh ? 'surcapacité : ne pas investir' : 'équilibre';
}
// Résumé de l'Économie : la couverture la plus basse (avec le siège seulement, comme la page)
function constructionKpi() {
  if (!hqBuilt('economy')) return [];
  const r = CONSTRUCTION_DEMAND.goods.map(constructionDemand).filter(d => d && d.cover !== null).sort((a, b) => a.cover - b.cover)[0];
  return r ? [['Construction : couverture la plus basse', `${coverPct(r.cover)} (${GOODS[r.g].name.toLowerCase()})`, r.cover < CONSTRUCTION_DEMAND.coverLow ? 'neg' : '']] : [];
}
function constructionDemandHtml() {
  const C = CONSTRUCTION_DEMAND;
  if (!hqBuilt('economy')) return `<h3>Demande de la construction</h3><p><span class="stamp">Bloqué</span> Pas de demande projetée tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
  const rows = C.goods.map(constructionDemand).filter(Boolean);
  let html = '<h3>Demande de la construction</h3>';
  if (!rows.length) return html + note(`Pas encore de projection : il faut ${fmt(C.minWeeks)} semaines de relevés (${fmt((state.constHist || []).length)} pour l’instant).`);
  const a = rows[0];
  html += kpis([['PIB des 12 derniers mois', fmt(a.Y)], ['Construction et logement', `${fmt(a.share * 100)} % du PIB`], ['Croissance retenue du PIB', `${fmtSigned(a.growth * 100)} %`], ['Construction et logement projetés', fmt(a.V2)]]);
  html += '<table class="grid"><tr><th>Bien</th><th>Construction et logement</th><th>Intrants et recherche</th><th>Autres usages</th><th>Indice</th><th>Demande projetée</th><th>Capacité installée</th><th>Couverture</th><th>Verdict</th></tr>';
  const q = (g, v) => v > 0.005 ? qtyLabel(g, v) : '—';
  for (const d of rows) {
    const idx = d.w === null ? fmt(d.idxC) : `${fmt(d.idx)}<br><small>construction ${fmt(d.w * 100)} % × ${fmt(d.idxC)} · intrants ${fmt((1 - d.w) * 100)} % × ${fmt(d.idxI)}</small>`;
    html += `<tr><td>${GOODS[d.g].name}</td><td>${q(d.g, d.c)}</td><td>${d.w === null ? '—' : q(d.g, d.i)}</td><td>${q(d.g, d.other)}</td><td>${idx}</td>`
      + `<td><b>${q(d.g, d.total)}</b>${d.exportQ > 0.005 ? `<br><small>dont export ${qtyLabel(d.g, d.exportQ)}</small>` : ''}</td><td>${q(d.g, d.cap)}</td>`
      + `<td class="${d.cover !== null && d.cover < C.coverLow ? 'neg' : ''}">${coverPct(d.cover)}</td><td>${constructionVerdict(d)}</td></tr>`;
  }
  html += '</table>';
  let next = gameDate().getUTCFullYear() + 1;
  while ((next - START.year) % C.recalYears) next++;
  html += '<h3>Biens hybrides : parts de l’indice</h3><table class="grid"><tr><th>Bien</th><th>Construction</th><th>Intrants</th><th>Calibrées sur</th><th>Prochaine recalibration</th></tr>';
  for (const g of C.hybrid) {
    const W = (state.hybridW || {})[g], w = hybridWeight(g);
    html += `<tr><td>${GOODS[g].name}</td><td>${fmt(w * 100)} %</td><td>${fmt((1 - w) * 100)} %</td><td>${W ? (W.from === W.to ? W.from : `${W.from}-${W.to}`) : 'parts égales (départ)'}</td><td>1er janvier ${next}</td></tr>`;
  }
  html += '</table>';
  return html + note(`Pour ces biens, les ventes des dernières semaines ne disent rien : un chantier qui commence achète d’un coup, puis plus rien. La demande de l’année qui vient part des ${fmt(Math.min(C.weeks, a.weeks))} dernières semaines : ce que la construction et le logement en ont pris grandit comme la construction projetée (sa part du PIB appliquée au PIB projeté, soit la croissance du PIB, bornée entre ${fmtSigned(C.growthMin * 100)} % et ${fmtSigned(C.growthMax * 100)} %) ; les autres usages restent ; les contrats d’export ajoutent leurs volumes des douze mois qui viennent. Le bois brut et les outils sont mi-matériaux, mi-intrants (ateliers, usure des outils sur les sites, essais de la recherche) : leur indice a deux parts, égales au départ, recalibrées tous les ${fmt(C.recalYears)} ans sur les années précédentes ; l’indice des intrants compare le besoin des ateliers et des sites à leur effectif d’aujourd’hui (et la recherche) à leur usage de l’année. Couverture : capacité installée (sites existants à leur effectif maximal) ÷ demande projetée. Sous ${fmt(C.coverLow * 100)} %, sur-demande : une commande spéciale de ${fmt(C.orderMonths)} mois du manque (Commerce) fait un stock d’avance, et un site de plus couvrirait l’écart ; au-delà de ${fmt(C.coverHigh * 100)} %, les entreprises publiques n’agrandissent plus. Les producteurs règlent leurs effectifs sur leur part de la demande projetée, les investisseurs privés sur le manque projeté.`);
}

// ---------- Économie › Production et coûts › Bilan par bien (fusion du Tableau de bord et du Bilan des ressources) ----------
// Par bien et par mois (moyenne des dernières semaines) : capacité installée (sites à leur effectif maximal, indépendants pour ce
// qu'ils produisent) et sites à l'arrêt, production réelle, consommation par usage, contrats d'achat et d'export, importations,
// exportations, stock du pays et couverture. L'écart compare la production réelle et les contrats d'achat à la demande installée :
// ateliers à pleine capacité, chantiers et camps, ménages, volumes exigés ce mois par les contrats d'export.
// Couverture : stock du pays en semaines de consommation (la même partout, Politique commerciale comprise)
const stockCover = g => { const u = weeklyUse(g); return u > 1e-6 ? physicalStock(g) / u : null; };
const stockCoverText = g => { const w = stockCover(g); return w === null ? '—' : w >= 52 ? 'plus d’un an' : fmt(w) + ' sem.'; };
function goodsBalance() {
  const rows = {}, row = g => rows[g] = rows[g] || { cap: 0, buy: 0, wsFull: 0, req: 0, stopped: 0, causes: {}, prod: 0, indep: 0, ws: 0, sites: 0, hh: 0, impS: 0, impP: 0, exp: 0 };
  const full = f => Object.fromEntries(Object.keys(FACILITIES[f.type].max).map(q => [q, maxOf(f, q)]));
  for (const f of state.facilities) {
    if (f.ruin) continue;
    const def = FACILITIES[f.type];
    if (def.output && GOODS[def.output]) {
      const r = row(def.output);
      r.cap += siteOutputMonth(def, full(f));
      if (!(f.lastOutput > 1e-9)) { r.stopped++; const why = ((f.blockers || [])[0] || 'sans ouvriers').split(/ : | \(/)[0]; r.causes[why] = (r.causes[why] || 0) + 1; }
    }
    if (isWorkshop(def)) for (const [g, per] of Object.entries(inputsOf(def))) row(g).wsFull += def.crewOutputMonth * crewsOf(def, full(f)) * per;
  }
  for (const country in state.suppliers || {}) for (const g in state.suppliers[country]) {
    const s = state.suppliers[country][g];
    if (s.endDay > state.day && s.monthly > 0) row(g).buy += s.monthly;
  }
  for (const c of state.contracts || []) row(c.good).req += requiredVolume(c);
  const h = state.goodsHist || [], m = h.length ? WEEKS_PER_MONTH / h.length : 0;
  const sum = (g, k) => h.reduce((t, w) => t + ((w[g] || {})[k] || 0), 0) * m;
  for (const g of new Set([...Object.keys(rows), ...h.flatMap(w => Object.keys(w))])) {
    if (!GOODS[g] || GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
    const r = row(g);
    r.indep = sum(g, 'indep'); r.prod = sum(g, 'prod') + r.indep; r.cap += r.indep; // les indépendants : leur production réelle compte comme installée
    r.ws = sum(g, 'inputs'); r.sites = sum(g, 'state') + sum(g, 'private'); r.hh = sum(g, 'households') + sum(g, 'housing');
    r.impS = sum(g, 'importState'); r.impP = sum(g, 'importPrivate'); r.exp = sum(g, 'export');
  }
  for (const g in rows) { const r = rows[g]; r.demand = Math.max(r.ws, r.wsFull) + r.sites + r.hh + r.req; r.gap = r.prod + r.buy - r.demand; }
  return rows;
}
// Filtre du Bilan par bien : une direction de sites (« ministère:direction »), ses biens produits
const goodsFilterOptions = () => [['', 'tous les biens'], ...Object.entries(DIRECTIONS).flatMap(([m, ds]) => ds.filter(d => d.sites).map(d => [m + ':' + d.id, `${d.name} (${bureauName(m)})`]))];
function goodsBalanceHtml() {
  if (!hqBuilt('economy')) return `<h3>Bilan par bien</h3><p><span class="stamp">Bloqué</span> Pas de bilan par bien tant que l’Économie n’a pas son siège (l’${PROJECTS[hqType('economy')].name}) : on avance à l’aveugle.</p>`;
  const R = goodsBalance(), order = Object.keys(GOODS), flt = ui.goodsFilter || '';
  const d = flt && directionOf(flt), only = d ? new Set(d.sites.map(t => FACILITIES[t].output)) : null;
  const goods = Object.keys(R).filter(g => GOODS[g] && (!only || only.has(g)) && (only || Object.entries(R[g]).some(([k, v]) => typeof v === 'number' && k !== 'stopped' && Math.abs(v) > 0.005) || physicalStock(g) >= 0.5))
    .sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const c = (g, q) => q > 0.005 ? qtyLabel(g, q) : '—';
  let html = `<h3>Bilan par bien</h3><p>Afficher <select data-goods-filter="1">${goodsFilterOptions().map(([v, l]) => `<option value="${v}" ${v === flt ? 'selected' : ''}>${l}</option>`).join('')}</select> <small>par mois, moyenne des dernières semaines</small></p>`;
  if (!goods.length) return html + note('Aucun site, aucun échange.');
  html += '<table class="grid"><tr><th>Bien</th><th>Capacité installée</th><th>Production réelle</th><th>Ateliers</th><th>Chantiers et camps</th><th>Ménages</th><th>Contrats d’achat · d’export</th><th>Écart</th><th>Importé</th><th>Exporté</th><th>Stock du pays (couverture)</th></tr>';
  const gaps = [];
  for (const g of goods) {
    const r = R[g];
    if (Math.abs(r.gap) > 0.005) gaps.push({ g, gap: r.gap, value: r.gap * marketPrice(g) });
    const stop = r.stopped ? `<br><small class="warn">${fmtP(r.stopped)} site${r.stopped > 1 ? 's' : ''} à l’arrêt : ${Object.entries(r.causes).map(([k, n]) => n > 1 ? `${k} (${fmtP(n)})` : k).join(', ')}</small>` : '';
    const ws = r.wsFull > r.ws + 0.005 ? `${c(g, r.ws)}<br><small>à pleine capacité : ${qtyLabel(g, r.wsFull)}</small>` : c(g, r.ws);
    const cw = stockCover(g);
    html += `<tr><td>${GOODS[g].name}</td><td>${c(g, r.cap)}${stop}</td><td>${c(g, r.prod)}${r.indep >= 0.005 ? `<br><small>dont indépendants ${qtyLabel(g, r.indep)}</small>` : ''}</td><td>${ws}</td><td>${c(g, r.sites)}</td><td>${c(g, r.hh)}</td><td>${r.buy + r.req > 0.005 ? `${c(g, r.buy)} · ${c(g, r.req)}` : '—'}</td>`
      + `<td class="${r.gap < -0.005 ? 'neg' : r.gap > 0.005 ? 'pos' : ''}">${Math.abs(r.gap) > 0.005 ? (r.gap > 0 ? '+' : '−') + qtyLabel(g, Math.abs(r.gap)) : '—'}</td>`
      + `<td>${c(g, r.impS + r.impP)}${r.impP > 0.005 ? `<br><small>dont commerçants ${qtyLabel(g, r.impP)}</small>` : ''}</td><td>${c(g, r.exp)}</td><td>${c(g, physicalStock(g))}${cw !== null ? `<br><small class="${cw < 2 ? 'warn' : ''}">${stockCoverText(g)}</small>` : ''}</td></tr>`;
  }
  html += '</table>';
  // En une phrase : le plus gros manque et la plus grosse surcapacité, en valeur
  const short = gaps.filter(x => x.gap < 0).sort((a, b) => a.value - b.value)[0], over = gaps.filter(x => x.gap > 0).sort((a, b) => b.value - a.value)[0];
  const sent = [short && `Le plus gros manque : ${GOODS[short.g].name.toLowerCase()}, ${qtyLabel(short.g, -short.gap)} par mois de plus que ce que le pays produit ou achète sous contrat (environ ${fmt(-short.value)})${R[short.g].stopped ? ` ; ${fmtP(R[short.g].stopped)} site${R[short.g].stopped > 1 ? 's' : ''} à l’arrêt` : ''}.`,
    over && `La plus grosse surcapacité : ${GOODS[over.g].name.toLowerCase()}, ${qtyLabel(over.g, over.gap)} par mois sans acheteur prévu (environ ${fmt(over.value)}) ; un contrat d’export ou un atelier qui le transforme l’écoulerait.`].filter(Boolean).join(' ');
  if (sent) html += `<p class="${short ? 'warn' : 'note'}">${sent}</p>`;
  return html + note('Capacité installée : ce que les sites produiraient à leur effectif maximal, plus ce que produisent les indépendants, avec les sites à l’arrêt et leur cause. Ateliers : leur consommation réelle d’intrants (et à pleine capacité quand elle est plus haute). L’écart compare la production réelle et les contrats d’achat à la demande installée (ateliers à pleine capacité, chantiers et camps, ménages, volumes exigés ce mois par les contrats d’export) : négatif, il manque de quoi tenir, le reste s’importe ou manque. Couverture : le stock du pays en semaines de consommation. Les ventes, leurs destinations et les prix obtenus sont au Commerce (Ventes par produit).');
}

// ---------- Intérieur : population, chômage, logement, immigration ----------
const unemploymentRate = () => state.hh && state.hh.actives ? state.hh.unemployed / state.hh.actives : 0;

function interiorSummary() {
  const h = state.hh || householdEstimate();
  const hs = housingState();
  const v = vacancies();
  let html = kpis([
    ['Population', fmtP(totalPopulation())],
    ['Actifs', fmtP(h.actives)],
    ['Chômage', fmt(unemploymentRate() * 100) + ' %', unemploymentRate() > 0.05 ? 'neg' : ''],
    ['Postes vacants', fmtP(v.total), v.total ? 'neg' : ''],
    ['Logements', `${fmtP(hs.pop)} / ${fmt(hs.capacity)}`, hs.total ? 'neg' : ''],
    ['Habitat précaire', fmt(hs.total), hs.total ? 'neg' : ''],
    ['Risque sanitaire', hs.risk > 0.15 ? 'élevé' : hs.risk > 0.03 ? 'moyen' : 'faible', hs.risk > 0.03 ? 'neg' : ''],
  ]);
  html += `<p>Emploi : ${fmtP(h.actives || 0)} actifs, ${fmt(unemploymentRate() * 100)} % de chômage, ${fmtP(v.total)} poste${v.total >= 2 ? 's' : ''} vacant${v.total >= 2 ? 's' : ''}. Le détail (par compétence, par employeur, par secteur) est à l’Économie. ${goBtn('Emploi', 'economy', 'Emploi', 'Vue d’ensemble')}</p>`;
  // Groupes
  html += '<h3>Groupes de population</h3><table class="grid"><tr><th>Groupe</th><th>Effectif</th><th>Actifs (N · Q · T · D)</th><th>À charge</th><th>Salariés</th><th>Indépendants</th><th>Chômeurs</th><th>Revenu / mois</th><th>Épargne</th><th>Alimentation</th><th>Habitat précaire</th><th>Mécontentement</th></tr>';
  for (const k in state.groups) {
    const g = state.groups[k], x = h.groups ? h.groups[k] : null, b = state.hh && state.hh.byGroup ? state.hh.byGroup[k] : null;
    const pop = groupPop(g);
    html += `<tr><td><b>${GROUP_DEFS[k].name}</b><br><small>${GROUP_DEFS[k].ethnicity} · ${GROUP_DEFS[k].note}</small></td><td>${fmtP(pop)}</td><td>${QS.map(q => fmtP(g.actives[q] || 0)).join(' · ')}</td><td>${fmtP(g.dependents)}</td>`
      + `<td>${x ? fmtP(x.salariedN) : '—'}</td><td>${x ? fmtP(x.indep) : '—'}</td><td class="${x && x.unemployed ? 'warn' : ''}">${x ? fmtP(x.unemployed) : '—'}${x && x.actives ? ` <small>(${fmt(x.unemployed / x.actives * 100)} %)</small>` : ''}</td>`
      + `<td>${x ? fmt(x.income * WEEKS_PER_MONTH) : '—'}</td><td>${fmt(g.savings)}</td><td>${b && pop ? fmt(b.coverage * 100) + ' %' : '—'}</td><td>${fmtP(hs.precarious[k] || 0)}</td><td>${bar((state.discontent[k] || 0) / 100, fmt(state.discontent[k] || 0))}</td></tr>`;
  }
  html += '</table>' + note(`Les salariés travaillent pour l’administration, les entreprises publiques ou le corps des Travaux publics ; les contractuels passent en premier, ils viennent pour un emploi. Les indépendants vivent des terres et ateliers autour des lieux habités (${fmtP(independentSlots())} places : capitale, bourgs, hameaux). Les autres actifs sont au chômage : ni salaire, ni impôt ; ils vivent sur l’épargne de leur groupe.`);
  // Attractivité
  html += '<div class="cols"><div><h3>Attractivité</h3><table class="grid"><tr><th>Origine</th><th>Postes vacants</th><th>Salaire</th><th>Logement</th><th>Sécurité</th><th>Total</th></tr>';
  for (const [o, label] of [['bahari', 'Bahari (colons)'], ['visiwani', 'Visiwani (contrats)'], ['continent', 'Continent (migrants)']]) {
    const a = attractiveness(o);
    html += `<tr><td>${label}</td>${['jobs', 'wage', 'housing', 'security'].map(k => `<td>${fmt(a.parts[k] * 100)} %</td>`).join('')}<td><b>${fmt(a.total * 100)} %</b></td></tr>`;
  }
  html += '</table>' + note('100 % : attractivité moyenne. Postes vacants face aux chômeurs ; salaire d’un manœuvre ici face à son pays ; logements libres face à l’habitat précaire ; couverture administrative et calme des groupes.') + '</div>';
  html += '</div>';
  html += housingHtml();
  return html;
}

// ---------- Relations extérieures : missions, offres, relations ----------
// L'état actuel d'une offre, en clair
function offerState(o) {
  if (o.kind === 'transit') return `accord de transit vers Irin : droit de ${fmt(o.fee * 100)} % de la valeur, ${fmt(o.years)} ans${o.cap ? `, au plus ${fmt(o.cap)} t par mois` : ''}`;
  if (o.kind === 'agreement') return `accord commercial : ${agreementText(o)} ; ${fmt(o.years)} ans${o.customsCut ? ', douane réduite' : ''}`;
  if (o.kind === 'loan') return `prête ${fmt(o.amount)} sur ${fmt(o.years)} ans à ${pct1(o.rate)} % (mensualité ${fmt(o.monthly)}) ; garantie : ${guaranteeText(o.guarantee)}`;
  if (o.kind === 'buyer') return `achète ${cargo(o.good, o.monthly)} par mois à ${fmt(o.price)} départ Rasi, ${fmt(o.months)} mois, préavis ${fmt(o.notice ?? DIPLOMACY.noticeMonths)} mois${o.condition ? ` ; ${o.condition}` : ''}`;
  return `vend ${cargo(o.good, o.monthly || 1)} par mois, livrés chaque mois, à ${fmt(o.factor * 100)} % du prix mondial, ${fmt(o.months)} mois${o.condition ? ` ; ${o.condition}` : ''}`;
}
// Rentabilité d'une offre d'achat ou de vente (repère pour le joueur)
function offerGain(o) {
  if (o.kind === 'buyer') {
    const land = ROUTES[o.country].mode === 'land', unit = localUnitCost(o.good);
    const toBorder = land ? (borderDepot() ? landCost(o.good, portDepot(), borderDepot()) : LAND.costPerTonKm * GOODS[o.good].tons * 90) : 0;
    const cost = unit === null ? null : unit + toBorder;
    return cost === null ? 'pas de production locale' : o.price > cost ? `<span class="pos">rentable : coût de revient ${fmt(cost)}</span>` : `<span class="warn">à perte : coût de revient ${fmt(cost)}</span>`;
  }
  if (o.kind === 'supplier') {
    const R = ROUTES[o.country], landed = (GOODS[o.good].importPrice * o.factor + R.freightPerTon * GOODS[o.good].tons) * (1 + customsRate()), now = marketPrice(o.good);
    const month = ` ; environ ${fmt(landed * (o.monthly || 1))} par mois`;
    return landed < now - 0.5 ? `<span class="pos">rendu ${fmt(landed)}, contre ${fmt(now)} aujourd’hui</span>${month}` : `<span class="warn">rendu ${fmt(landed)}, pas mieux que ${fmt(now)}</span>${month}`;
  }
  return '';
}
// Ce qu'on sait des limites du partenaire (révélé par ses refus et ses contre-offres)
function knownLimitsText(o) {
  const k = o.known || {}, out = [];
  if (k.maxPrice) out.push(`prix au plus ${fmt(k.maxPrice)}`);
  if (k.maxVol) out.push(`volume au plus ${cargo(o.good, k.maxVol)} par mois`);
  if (k.minFactor) out.push(`prix au moins ${fmt(k.minFactor * 100)} % du prix mondial`);
  if (k.minRate) out.push(`taux au moins ${pct1(k.minRate)} %`);
  if (k.maxAmount) out.push(`montant au plus ${fmt(k.maxAmount)}`);
  if (k.maxYears) out.push(`durée au plus ${fmt(k.maxYears)} ans`);
  if (k.minFee) out.push(`droit de transit au moins ${fmt(k.minFee * 100)} %`);
  return out.length ? out.join(' ; ') : 'rien encore : un refus ou une contre-offre les révèle';
}
function offerCard(o) {
  const name = MARKETS[o.country].name, rel = state.relations[o.country] ?? DIPLOMACY.relationStart, b = relationBoost(o.country);
  const [a1, a2] = NEGOTIATION.answerWeeks;
  const status = o.pending ? `<span class="stamp amber">En attente</span> réponse vers le ${shortDate(o.pending.dueDay)}` : o.locked ? '<span class="stamp">Négociation close</span>' : o.round ? '<span class="stamp blue">Contre-offre</span>' : '<span class="stamp blue">Offre</span>';
  let html = `<div class="card offer"><h4>${name} · ${o.kind === 'buyer' ? 'achat' : o.kind === 'supplier' ? 'vente' : o.kind === 'loan' ? 'prêt' : o.kind === 'transit' ? 'transit' : 'accord'}${o.good ? ' · ' + GOODS[o.good].name.toLowerCase() : ''} ${status}</h4><table>`;
  const regText = o.kind === 'supplier'
    ? r => `${fmt(r * 100)} % des cargaisons déchargées à l’heure (moins de ${fmt(RENEWAL.supplierDelayOkDays)} jours de retard) : ${r >= RENEWAL.goodShare ? `jusqu’à +${fmt(RENEWAL.moreVolume * 100)} % de volume` : r < RENEWAL.badShare ? `−${fmt(RENEWAL.lessVolume * 100)} % de volume` : 'mêmes volumes'}`
    : r => `${fmt(r * 100)} % des mois bien livrés : ${r >= RENEWAL.goodShare ? `jusqu’à +${fmt(RENEWAL.moreVolume * 100)} % de volume` : r < RENEWAL.badShare ? 'moins de volume et un prix plus bas' : 'mêmes volumes'}`;
  if (o.renewal) html += row('Renouvellement', `délégation venue à Rasi trois mois avant le terme (sans frais)${o.regularity !== undefined ? ` ; ${regText(o.regularity)}` : ''} ; il prend la suite au terme, sans préavis. Sans réponse avant le ${shortDate(o.expiresDay)}, l’engagement prend fin, sans perte de relation.`);
  html += row('Offre actuelle', offerState(o));
  const gain = offerGain(o);
  if (gain) html += row('Rentabilité', gain);
  html += row('Limites connues', knownLimitsText(o));
  html += row('Relation', Math.abs(b) < 1e-9 ? `${fmt(rel)} : neutre, sans effet sur ses limites` : `${fmt(rel)} : limites ${b > 0 ? 'élargies' : 'resserrées'} de ${fmt(Math.abs(b) * 100)} % ${b > 0 ? '(au-dessus de 50)' : '(sous 50)'}`);
  html += row('Tour', `${fmt(Math.min(NEGOTIATION.rounds, (o.round || 0) + (o.locked ? 0 : 1)))} sur ${fmt(NEGOTIATION.rounds)}${o.locked ? ' (terminé)' : ''}`);
  html += row('Délai de réponse', `${fmt(a1)} à ${fmt(a2)} semaines après une contre-proposition (l’envoyé consulte sa marge de manœuvre)`);
  html += row('Expire', shortDate(o.expiresDay));
  html += '</table>';
  const log = o.log || [];
  if (log.length) html += '<table class="grid"><tr><th>Tour</th><th>Rasi demande</th><th>Réponse</th></tr>' + log.map(e => `<tr><td>${fmt(e.round)}<br><small>${shortDate(e.day)}</small></td><td>${e.ask}</td><td>${e.answer ? `${name} ${e.answer}${e.answerDay ? ` <small>(${shortDate(e.answerDay)})</small>` : ''}` : '<small>en attente</small>'}</td></tr>`).join('') + '</table>';
  else if (o.history && o.history.length) html += `<p><small>${o.history.join(' ')}</small></p>`;
  html += `<p>${button('accept-offer', o.kind === 'loan' ? 'Emprunter' : o.kind === 'agreement' || o.kind === 'transit' ? 'Signer l’accord' : o.kind === 'buyer' ? 'Signer' : 'Retenir', `data-id="${o.id}"`)} ${counterButton(o)} ${button('reject-offer', 'Écarter', `data-id="${o.id}"`)}</p>`;
  if (ui.counter === o.id && !o.pending && !o.locked) html += `<table>${counterFormHtml(o)}</table>`;
  return html + '</div>';
}
function foreignSummary() {
  let html = kpis([
    ['Envoyés', `${fmtP(freeDiplomats())} libres sur ${fmtP(state.diplomats)}`, freeDiplomats() ? '' : 'neg'],
    ['Missions en cours', fmt(state.missions.length)],
    ['Offres en attente', fmt(state.offers.length), state.offers.length ? 'pos' : ''],
    ['Contrats de vente', fmt(state.contracts.length)],
    ['Fournisseurs', fmt(Object.values(state.suppliers).reduce((s, x) => s + Object.keys(x).length, 0))],
  ]);
  // Les contrats signés vivent au Commerce : ici, une ligne et un lien
  const live = stateContracts().filter(x => x.state !== 'expired'), late = live.filter(x => x.state === 'late' || x.state === 'default').length;
  if (live.length) html += `<p>${fmt(live.length)} contrat${live.length > 1 ? 's' : ''} en cours${late ? `, <span class="warn">${fmt(late)} en retard</span>` : ''} : ils se suivent au Commerce. ${goBtn('Contrats', 'commerce', 'Contrats', 'En cours')}</p>`;
  // Offres : une carte par négociation
  html += '<h3>Offres rapportées par les missions</h3>';
  if (!state.offers.length) html += note('Aucune offre en attente. Une mission rapporte une à trois offres : véridiques, mais jamais toute la table du pays.');
  else html += '<div class="cards">' + state.offers.map(offerCard).join('') + '</div>' + note('Un contrat de vente crée des expéditions régulières par la route du pays ; une livraison manquée coûte une pénalité et la relation. Exclusivité : on ne vend ce bien qu’à ce pays (ou on ne l’achète qu’à lui). Préférence : prix un peu meilleur et relation renforcée.');
  // Comptes rendus des dernières missions
  if ((state.reports || []).length) html += '<h3>Comptes rendus des missions</h3><ul class="journal">' + state.reports.map(x => `<li><span>${shortDate(x.day)}</span> ${x.text}</li>`).join('') + '</ul>';
  // Mandat de la prochaine mission
  const md = ui.mission;
  const goodsFor = md.kind === 'buy' ? stockGoods().filter(g => !GOODS[g].exportOnly) : stockGoods();
  if (!goodsFor.includes(md.good)) md.good = goodsFor[0];
  const ref = md.kind === 'sell' ? Math.round(exportPrice(md.good, md.country)) : 100;
  html += `<h3>Préparer une mission</h3><div class="form mission-form">
    <label>Destination<select data-mission="country">${Object.keys(MISSIONS).map(c => `<option value="${c}" ${c === md.country ? 'selected' : ''}>${MARKETS[c].name}</option>`).join('')}</select></label>
    <label>Mandat<select data-mission="kind">${[['explore', 'Prospection libre'], ['study', 'Étude de marché'], ['sell', 'Vendre un bien'], ['buy', 'Acheter un bien'], ['credit', 'Obtenir un crédit'], ['agreement', 'Accord commercial'], ['transit', 'Accord de transit (vers Irin)']].map(([k, l]) => `<option value="${k}" ${k === md.kind ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${md.kind === 'credit' ? `<label>Montant demandé<input type="text" inputmode="numeric" value="${md.amount || 20000}" data-mission="amount" class="small"></label>` : ''}
    ${md.kind === 'explore' || md.kind === 'credit' || md.kind === 'agreement' || md.kind === 'study' || md.kind === 'transit' ? '' : `<label>Bien<select data-mission="good">${goodsFor.map(g => `<option value="${g}" ${g === md.good ? 'selected' : ''}>${GOODS[g].name}</option>`).join('')}</select></label>`}
    ${md.kind === 'sell' ? `<label>Volume<input type="number" min="1" step="1" value="${md.monthly}" data-mission="monthly" class="small"> <small>${GOODS[md.good].unit} / mois</small></label><label>Prix demandé<input type="number" min="0" step="1" value="${md.price || ref}" data-mission="price" class="small"> <small>départ Rasi ; repère : ${fmt(ref)}</small></label>` : ''}
    ${md.kind === 'buy' ? `<label>Volume mensuel<input type="number" min="1" step="1" value="${md.monthly}" data-mission="monthly" class="small"> <small>${GOODS[md.good].unit} / mois, livrés chaque mois</small></label><label>Prix visé<input type="number" min="50" max="150" step="5" value="${Math.round((md.factor || 0.9) * 100)}" data-mission="factor" class="small"> <small>% du prix mondial</small></label>` : ''}
    <div class="form-action">${button('launch-mission', 'Envoyer la mission', `data-country="${md.country}" ${freeDiplomats() <= 0 ? 'disabled' : ''}`)}</div>
  </div>` + note('Avec un mandat, le pays répond à votre proposition : il accepte, fait une contre-offre (volume, prix) ou refuse s’il n’achète ou ne vend pas ce bien. En prospection libre, l’envoyé rapporte une à trois offres choisies par le pays.');
  // Destinations
  html += '<div class="cols"><div><h3>Destinations</h3><table class="grid"><tr><th>Destination</th><th>Durée</th><th>Coût</th><th>Relation</th><th></th></tr>';
  for (const c in MISSIONS) {
    const M = MISSIONS[c], busy = state.missions.find(m => m.country === c);
    html += `<tr><td>${MARKETS[c].name} <small>(${MARKETS[c].role})</small></td><td>${fmt(M.months[0])} à ${fmt(M.months[1])} mois</td><td>${fmt(M.cost[0])} à ${fmt(M.cost[1])}</td><td>${bar((state.relations[c] ?? 50) / 100, fmt(state.relations[c] ?? 50))}</td>`
      + `<td>${busy ? `<small>en mission (${mandateText(busy.mandate)}), retour le ${shortDate(busy.endDay)}</small><br>` : ''}${button('pick-mission', 'Préparer', `data-country="${c}"`)}</td></tr>`;
  }
  html += '</table>' + note(`Une mission : un envoyé (D, ${fmt(WAGES.D)} par mois, déjà payé par le corps diplomatique), deux assistants Q, le voyage et les frais de représentation. Le nombre d’envoyés limite les missions : en recruter un autre coûte un salaire D permanent.`) + button('recruit-diplomat', `Recruter un envoyé (${fmt(WAGES.D)} par mois)`) + '</div>';
  // Missions en cours et fournisseurs
  html += '<div><h3>Missions en cours</h3>' + (state.missions.length ? '<ul class="list">' + state.missions.map(m => `<li><b>${MARKETS[m.country].name}</b> · partie le ${shortDate(m.startDay)}, retour le ${shortDate(m.endDay)} · ${fmt(m.spent)} dépensés</li>`).join('') + '</ul>' : note('Aucune.'));
  html += '<h3>Fournisseurs trouvés</h3>';
  const sup = Object.entries(state.suppliers).flatMap(([c, x]) => Object.entries(x).map(([g, s]) => `<li>${MARKETS[c].name} : ${cargo(g, s.monthly || 0)} par mois de ${GOODS[g].name.toLowerCase()} à ${fmt(s.factor * 100)} % du prix mondial${s.exclusive ? ' (exclusivité)' : ''}, jusqu’au ${shortDate(s.endDay)}</li>`));
  html += (sup.length ? `<ul class="list">${sup.join('')}</ul>` : note('Aucun : on n’achète qu’à Bahari, la tutelle, au prix mondial.')) + '</div></div>';
  return html;
}

// Onglet Réformes de l'Intérieur : ouvrir et régler les canaux d'immigration
// Un canal d'immigration en carte (format du catalogue des chantiers) : titre, attractivité, résumé court.
// Un clic l'ouvre en grand, sur fond flou, avec le détail et les réglages (case à cocher, champs).
function channelCardHtml(ch, full = false) {
  const C = state.channels[ch];
  const chk = (field, label) => `<label><input type="checkbox" data-channel="${ch}" data-field="${field}" ${C[field] ? 'checked' : ''}> ${label}</label>`;
  const num = (field, min, max, step, value) => `<input type="number" min="${min}" max="${max}" step="${step}" value="${value}" data-channel="${ch}" data-field="${field}" class="small">`;
  const att = fmt(attractiveness(ch).total * 100) + ' %';
  const names = { bahari: 'Colons de Bahari', visiwani: 'Travailleurs sous contrat de Visiwani', continent: 'Migrants du continent' };
  const head = `<b>${names[ch]}</b><br><small>attractivité ${att} · ${C.open ? 'canal ouvert' : '<span class="warn">fermé</span>'}</small>`;
  let desc, controls;
  if (ch === 'bahari') {
    desc = `Un navire de colons tous les ${fmt(IMMIGRATION.bahari.everyWeeks)} semaines (traversée de ${fmt(leadWeeks('bahari'))} semaines) : des familles, ${fmt(IMMIGRATION.bahari.activeShare * 100)} % d’actifs, surtout N, des Q et quelques D. Environ ${fmtP(IMMIGRATION.bahari.baseShip)} personnes par navire à attractivité moyenne. Ils rejoignent les fondateurs.`;
    controls = `${chk('open', 'Canal ouvert')}<br>${chk('subsidized', `Passage subventionné : ${fmt(IMMIGRATION.bahari.subsidyPerHead)} par personne, ${fmt((IMMIGRATION.bahari.subsidyBoost - 1) * 100)} % de colons en plus`)}`;
  } else if (ch === 'visiwani') {
    desc = `Des hommes seuls, N, et si vous le demandez des techniciens T, recrutés par lots tous les trois mois (une semaine de mer). Ils repartent à la fin du contrat, sauf renouvellement. Le supplément de salaire au-delà de ${fmt(WAGES.N)} est payé par l’Intérieur. Ils sont embauchés après les résidents (fondateurs, puis migrants). À leur ${fmt(IMMIGRATION.visiwani.familyAtRenewal)}e renouvellement, ils font venir leur famille (${fmt(IMMIGRATION.visiwani.familyDependents)} personnes à charge chacun), deviennent résidents et n’envoient plus rien au pays.${state.reunitedTotal ? ` Déjà ${fmtP(state.reunitedTotal)} regroupés.` : ''}`;
    controls = `${chk('open', 'Canal ouvert')}<br>Quota ${num('quotaPerYear', 0, 400, 10, C.quotaPerYear)} ouvriers N par an · techniciens T ${num('techPerYear', 0, IMMIGRATION.visiwani.techPerYearMax, 1, C.techPerYear || 0)} par an · durée ${num('years', 2, 3, 1, C.years)} ans · salaire ${num('wage', 100, 200, 5, Math.round(C.wage * 100))} % de l’étalon<br>${chk('renew', 'Renouveler les contrats de ceux qui ont un emploi')}<br><small class="${visiwaniQuota().capped ? 'warn' : ''}">Quota total (N et T) plafonné à ${fmt(IMMIGRATION.visiwani.quotaMaxShare * 100)} % de la population : ${fmtP(visiwaniQuota().max)} par an aujourd’hui${visiwaniQuota().capped ? ` ; arrivées ramenées à ${fmtP(visiwaniQuota().n)} N et ${fmtP(visiwaniQuota().t)} T` : ''}.</small>`;
  } else {
    desc = `Des familles Wakulima, spontanées, à pied par la frontière nord : ${fmt(IMMIGRATION.continent.activeShare * 100)} % d’actifs N, beaucoup de personnes à charge. Environ ${fmtP(IMMIGRATION.continent.basePerWeek * WEEKS_PER_MONTH)} par mois à attractivité moyenne.${borderDepot() ? '' : ' <span class="warn">Il faut d’abord un poste frontière (l’avant-poste nord).</span>'}`;
    controls = chk('open', 'Frontière ouverte aux migrants');
  }
  const text = `<p>${desc}</p>` + (full ? `<p>${controls}</p>` : '');
  const card = catalogCard('channel:' + ch, head, text, '', full);
  return full ? card : card.replace('<div class="card">', `<div class="card" data-card-click="channel:${ch}" title="Cliquer pour régler ce canal">`);
}
function immigrationReforms() {
  let html = '<h3>Canaux d’immigration</h3><p class="sub">Les travailleurs n’arrivent que par ces canaux : par navire au port, ou à pied au poste frontière. Cliquez une carte pour la régler.</p><div class="catalog">';
  html += ['bahari', 'visiwani', 'continent'].map(ch => channelCardHtml(ch)).join('');
  html += '</div>';
  // Les contrats en cours (Visiwani) : une seule page pour les canaux et leurs contrats
  if (state.laborContracts.length) html += '<table class="grid"><tr><th>Contrats</th><th>Arrivés le</th><th>Fin</th></tr>' + state.laborContracts.map(c => `<tr><td>${fmtP(c.n)} travailleurs${c.t ? ` (dont ${fmtP(c.t)} techniciens T)` : ''}</td><td>${shortDate(c.arriveDay)}</td><td>${shortDate(c.endDay)}</td></tr>`).join('') + '</table>';
  html += note('Chaque arrivant a besoin d’un logement (bourgs tracés par l’urbanisme, camps). Sans place, il s’installe en habitat précaire : mécontentement et risque sanitaire en hausse.');
  return html;
}

// Travaux publics, Résumé : la file en une ligne (elle vit aux Chantiers › Projets) et la productivité des chantiers
function worksSummary() {
  const order = worksOrder(), sl = worksSlots(), running = order.filter(p => p.status === 'active').length, queued = order.length - running;
  return `<p>File des chantiers : <b>${fmt(running)}</b> en cours sur <b>${fmt(sl.n)}</b> places <small>(techniciens ${fmt(sl.techs)} · budget ${fmt(sl.budget)} · équipes du corps ${fmt(sl.crews)})</small>${queued ? `, ${fmt(queued)} en attente${sl.why && running >= sl.n ? ` (${sl.why})` : ''}` : ''}. `
    + goBtn('Ordre et priorités : Chantiers', 'construction', null, null, 'Projets', '') + '</p>'
    + `<p>Productivité des chantiers : ${fmt(efficiency('works') * 100)} % (budget du bureau des ingénieurs).</p>`;
}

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
    out.push(`<b>Usure des outils</b> : ${NUM_FR.format(ENTERPRISE.toolWearPerWorkerMonth)} caisse par ouvrier et par mois`);
    out.push(PROJECTS[eff.facility] && PROJECTS[eff.facility].bufferT
      ? `<b>Stockage</b> : parc de ${fmt(PROJECTS[eff.facility].bufferT)} t sur le site, ${fmt(SITE_BUFFER.months)} mois de production à plein effectif (compris dans le coût, il grandit avec les niveaux) ; le site ne s’arrête que s’il est plein`
      : `<b>Stockage</b> : ${fmt(SITE_STORAGE_T)} t sur place sans entrepôt ; plein, le site s’arrête jusqu’à la collecte`);
    out.push(`<b>Agrandissement</b> : +${fmt(EXPAND.perLevel * 100)} % de postes par niveau, sans plafond (terre libre de la case)${['quarry', 'ironMine', 'clayPit'].includes(eff.facility) ? ' (selon la taille du gisement)' : ''}`);
    if (ENTERPRISES[eff.facility]) out.push(`<b>Exploitant</b> : ${ENTERPRISES[eff.facility].name}, avec sa propre trésorerie`);
  }
  const portKey = eff.portLevel || (eff.jetty ? 'jetty' : eff.unloadTPerWeek ? 'port' : null);
  if (portKey) {
    const L = PORT_LEVELS[portKey];
    out.push(`<b>Déchargement</b> : ${fmt(L.unload)} t par semaine (plage : ${fmt(PORT_LEVELS.beach.unload)} t)`);
    out.push(`<b>Entrepôt du port</b> : ${fmt(L.capacityT)} t ; plein, les navires attendent au mouillage`);
    out.push(`<b>Fonctionnement</b> : ${fmt(L.opexMonth)} par mois (Commerce), ${crewText(L.staff)} de dockers et d’entretien`);
    if (QUAY_SHEDS[portKey]) out.push(`<b>Abris du quai</b> : ${fmt(QUAY_SHEDS[portKey])} t de bois scié par mois ; sans eux, le quai tourne à ${fmt(QUAY_SHEDS.shortQuay * 100)} %`);
  }
  if (eff.warehouse) {
    out.push(`<b>Capacité</b> : ${fmt(WAREHOUSE.capacityT)} t, agrandissable par niveaux (en briques, 1 ha de terre par niveau)`);
    out.push('<b>Rôle</b> : reçoit la production voisine, sert les chantiers, camps et ateliers les plus proches, garde ses réserves');
    out.push('<b>Charrettes</b> : sa propre flotte, louée à la Société nationale de transport');
  }
  if (eff.office && OFFICE_TYPES[eff.office]) {
    const O = OFFICE_TYPES[eff.office];
    out.push(O.noCoverage ? '<b>Portée</b> : service sans couverture du territoire' : `<b>Couverture</b> : pleine à ${fmt(O.fullKm)} km, nulle au-delà de ${fmt(O.zeroKm)} km`);
    if (eff.office === 'dispensary') out.push(`<b>Soins</b> : pleins à ${fmt(HEALTH.fullKm)} km, nuls au-delà de ${fmt(HEALTH.zeroKm)} km ; fièvres −${fmt(HEALTH.healthCut * 100)} % ; ${fmt(HEALTH.dispensarySoapKgMonth)} kg de savon par mois`);
    out.push(`<b>Fonctionnement</b> : ${fmt(O.opexMonth)} par mois (${bureauName(O.ministry)}), ${crewText(O.staff)}`);
  }
  if (tpl.hq) {
    const m = tpl.ministry;
    if (MINISTRY_HQ.peripheral[m]) out.push(`<b>Effet</b> : le ministère ${bureauName(m)} n’existe qu’avec ce bâtiment`);
    else out.push(`<b>Effet</b> : sans lui, le ministère ${bureauName(m)} agit à ${fmt(MINISTRY_HQ.limitedEfficiency * 100)} %${m === 'works' ? ` ; avec lui, les équipes de chantier passent de ${fmt(WORKS.crewPerSite)} à ${fmt(WORKS.crewPerSiteHq)} ouvriers` : ''}`);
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
// Carte d'une amélioration (catalogue de la recherche)
function techCardHtml(k, full = false, showTutelle = true) {
  const T = TECHS[k], t = techState(k);
  let action;
  if (techDone(k)) action = `<small>Au point le ${shortDate(t.doneDay)}.</small>`;
  else if (R_().programs.some(p => p.tech === k)) action = '<small>Programme en cours.</small>';
  else if (!techAvailable(k)) action = `<small class="warn">Après ${(T.requires || []).map(j => TECHS[j].name).join(', ')}.</small>`;
  else if (!hqBuilt('research')) action = '<small>Programme impossible pour l’instant.</small>';
  else if (!hqBuilt(techMinistry(k))) action = `<small>Programme impossible tant que ${bureauName(techMinistry(k))} n’a pas son siège.</small>`;
  else {
    action = programPicker(k, 'Lancer le programme');
  }
  const learning = learnsNow(k) && learnRate(k) > 0 ? `Apprentissage : ${fmt(learnRate(k) * WEEKS_PER_MONTH)} / mois ; seul, fin ${etaWeeksText(techEtaWeeks(k, null))}` : 'Pas d’apprentissage pour l’instant : une amélioration à la fois par secteur, et il faut des sites qui produisent.';
  const head = `<b>${T.name}</b> <small>· ${FACILITIES[T.type].name}${showTutelle ? ` · tutelle : ${bureauName(techMinistry(k))}` : ''}</small>`;
  const text = `<p><b>${techEffectText(T.effect)}</b></p><p>${T.description || ''}</p>`
    + `<small>Rythme normal : ${fmt(T.months)} mois, soit ${fmt(T.effort)} d’effort${(T.requires || []).length ? `<br>Prérequis : ${T.requires.map(j => TECHS[j].name).join(', ')}` : ''}<br>${learning}</small>`;
  const foot = bar(Math.min(1, t.points / T.effort), `${fmt(t.points)} / ${fmt(T.effort)}`) + action;
  return catalogCard('tech:' + k, head, text, foot, full);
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
    if (tpl.hidden) continue;
    if (filter && (mode === 'cat' ? tpl.cat : tpl.ministry) !== filter) continue;
    if (here && tpl.kind !== 'road' && siteError(tpl, here)) continue;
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
      const where = p.type === 'road' ? `${cellName(cellOf(portDepot()))} → ${cellName(p.dest)}` : cellName(p);
      const block = p.status === 'active' && !p.working && p.blockers.length ? ' ' + blockStamp(p.blockers) : '';
      const why = p.status === 'queued' ? `<br><small>démarre dès qu’une place se libère : rang n° ${fmt(++wait)}${running >= sl.n ? ` (${sl.why || 'toutes les places sont prises'})` : p.blockers && p.blockers[0] && !/file d’attente/.test(p.blockers[0]) ? ` (${p.blockers[0]})` : ''}</small>`
        : p.status === 'planned' ? `<br><small>entre dans la file le 1er janvier ${p.planYear}${plannedList.includes(p) ? `, n° ${fmt(plannedList.indexOf(p) + 1)} du programme` : ''}</small>` : '';
      const off = p.offProgram && p.status !== 'done' ? ' <span class="stamp amber">Hors programme</span>' : '';
      html += `<tr><td>${i >= 0 ? fmt(i + 1) : '—'}</td><td><a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a></td><td>${ownerName(p)}</td><td>${where}</td>`
        + `<td>${statusText(p)}${off}${block}${why}</td><td>${p.status === 'draft' || p.status === 'planned' ? '' : bar(p.progress)}</td><td>${p.status === 'active' ? etaText(p) : ''}</td>`
        + `<td>${fmt(projectPlan(p).total)}</td><td>${fmt(spent)}</td>`
        + `<td>${i >= 0 ? `${button('prio-up', '↑', `data-id="${p.id}" title="Monter" ${i === 0 ? 'disabled' : ''}`)} ${button('prio-down', '↓', `data-id="${p.id}" title="Descendre" ${i === order.length - 1 ? 'disabled' : ''}`)}` : ''}</td></tr>`;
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

  html += '<h3>Segments</h3><table class="grid"><tr><th>#</th><th>De → à</th><th>km</th><th>Gués</th><th>N</th><th>Q</th><th>Bois scié</th><th>Calcaire</th><th>Outils</th><th>État</th><th>Avancement</th><th>ETA</th><th>Camp</th><th></th></tr>';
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

// ---------- Fiche de suivi de projet ----------
function projectSheetHtml(p) {
  if (p.type === 'road') return roadSheetHtml(p);
  const tpl = PROJECTS[p.type];
  const site = cellAt(p.x, p.y);
  const d = p.depotId ? depotById(p.depotId) : null;
  const plan = projectPlan(p);
  const draft = p.status === 'draft';
  const seg = p.type === 'segment';
  let html = `
    <div class="bureau-head">
      ${seg ? button('open-project', '← Piste entière', `data-id="${p.parent}"`) : button('back', '← Chantiers')}
      <h2>${p.name}</h2><span class="sub">Porteur : ${ownerName(p)} · ${p.private ? 'montage privé, ouvriers embauchés par la société, matériaux achetés à l’État' : p.entType ? 'financé sur les bénéfices de l’entreprise, qui embauche elle-même' : 'maître d’œuvre : Travaux publics · montage public'} · ${seg ? `${fmt(p.km)} km, ${cellName(cellAt(...p.path[0]))} → ${cellName(cellAt(...p.path[p.path.length - 1]))} · front en ${cellName(site)}` : cellName(site)} · ${statusText(p)}</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body">`;

  // En-tête : avancement et ETA
  if (!draft) {
    html += kpis([
      ['Avancement', fmt(p.progress * 100) + ' %'],
      ['ETA', etaText(p)],
      ['Durée minimale', fmt(plan.minWeeks) + ' sem.'],
      ['Facteur limitant', p.status === 'active' ? p.limiting : '—'],
    ]) + bar(p.progress);
    if (p.status === 'active' && p.blockers.length) html += `<p class="warn"><b>${p.working ? 'Ralenti' : 'Arrêté'} :</b> ${p.blockers.join(' ; ')}.</p>`;
    if (p.status === 'queued') html += queuedLine(p);
    if (p.status === 'planned') html += plannedLine(p);
  } else {
    const err = siteError(tpl, site);
    html += `<p>${tpl.description}</p><p>Emplacement : <b>${cellName(site)}</b> · ${formatTravel(homeDays(site))} des logements · ${needsCamp(p) ? 'camp d’ouvriers nécessaire' : 'les ouvriers rentrent le soir'} ${button('pick-site', 'Choisir sur la carte…', `data-id="${p.id}"`)}</p>`;
    if (err) html += `<p class="warn">${err}</p>`;
    if (p.materials && p.type !== 'road') html += `<p>Retour en or : ${goldReturn(p.materials, tpl).text}.</p>`;
  }

  html += '<div class="cols">';

  // Matériaux
  const byCommission = FOUNDING.commission.includes(p.type); // bâtiment d'institution : la commission en apporte les matériaux
  html += `<div><h3>Matériaux</h3><table class="grid"><tr><th></th><th>Requis</th><th>Utilisé</th><th>Sur place</th><th>En route</th><th>En entrepôt</th><th>En mer</th>${byCommission ? '<th>Commission</th>' : ''}</tr>`;
  for (const m in p.materials) {
    const w = materialWhere(m, d);
    html += `<tr><td>${GOODS[m].name}</td><td>${qtyLabel(m, p.materials[m])}</td><td>${fmt(p.consumed[m])}</td><td>${fmt(w.site)}</td><td>${fmt(w.road)}</td><td>${fmt(w.port)}</td><td>${fmt(w.sea)}</td>${byCommission ? `<td>${fmt(commissionCover(p, m))}</td>` : ''}</tr>`;
  }
  html += '</table>';
  if (byCommission) html += note('Les navires de la commission apportent les matériaux de ce bâtiment : débarqués sur le quai (en concurrence avec le commerce) et portés directement sur le chantier, sans rien payer.');
  html += note('Provenance automatique : l’entrepôt le plus proche, puis la production locale, et le Commerce importe le reste par la route la moins chère (prix au marché, douane comprise).');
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
    html += `<table>${row('Camp d’ouvriers', cs)}${row('Occupants', fmtP(p.camp.occupants))}${row('Vivres sur place', fmt(d.stock.food || 0) + ' t')}${p.camp.water ? row('Eau sur place', fmt(d.stock.water || 0) + ' t') : row('Eau', 'fleuve à côté')}</table>`;
    if (p.camp.status === 'pending') html += `<p>Décision en attente au dossier des Travaux publics. ${button('camp-keep', 'Garder le camp', `data-id="${p.id}"`)} ${button('camp-remove', 'Démonter', `data-id="${p.id}"`)}</p>`;
  } else html += note(draft && needsCamp(p) ? 'Un camp sera monté au lancement.' : 'Site dans le rayon de trajet quotidien des logements : pas de camp.');
  html += '</div>';

  // Coûts
  html += '<div><h3>Coûts</h3><table>';
  html += row('Matériaux importés (prévu)', fmt(plan.materials));
  html += row('Salaires (prévu)', fmt(plan.labor));
  if (plan.camp) html += row('Vivres du camp (valeur prévue)', fmt(plan.camp));
  html += row('<b>Total prévu</b>', `<b>${fmt(plan.total)}</b>`);
  if (!draft) html += row('<b>Engagé à ce jour</b>', `<b>${fmt(p.spent)}</b>`);
  html += '</table>';
  if (draft) {
    const off = selfBuilt(p) ? null : offProgramImpact(plan.total); // objectifs annuels : une commande hors programme
    if (off) html += `<p class="warn"><b>Hors programme :</b> une décision lourde, prise sur le plafond ${off.year} des Travaux publics (reste ${fmt(off.capLeft)}) ; le chantier passe devant ceux du programme encore en file. `
      + (off.bumped.length ? `Passe${off.bumped.length > 1 ? 'nt' : ''} alors à l’année suivante : ${off.bumped.map(n => `« ${n} »`).join(', ')}.` : 'Le programme tient encore sous le plafond.') + '</p>';
    html += `<p>${button('launch', selfBuilt(p) ? 'Lancer le chantier' : off ? 'Commander hors programme' : 'Commander aux Travaux publics', `data-id="${p.id}" ${siteError(tpl, site) ? 'disabled' : ''}`)} ${button('cancel-project', 'Abandonner', `data-id="${p.id}"`)}</p>`;
  }
  html += '</div>';

  // Historique
  if (!draft) html += '<div><h3>Historique</h3><ul class="journal">' + p.history.map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul></div>';
  return html + '</div></div>';
}


// ================= Interface =================
function cancelPick() {
  pick = null;
  document.body.classList.remove('picking');
  requestAnimationFrame(resizeCanvas);
  canvas.classList.remove('picking');
  renderHoverInfo();
}

function startPick(p) {
  pick = p;
  document.body.classList.add('picking');
  requestAnimationFrame(resizeCanvas);
  canvas.classList.add('picking');
  renderHoverInfo();
  renderMap();
}

function openBureau(id) {
  ui.project = null;
  ui.enterprise = null;
  if (ui.bureau !== id) { ui.bureau = id; ui.tab = 0; }
  render();
}

// Actions des boutons du panneau et du volet (attribut data-action)
function onAction(btn) {
  const id = Number(btn.dataset.id);
  const choice = describeAction(btn);
  ui.lastToast = null;
  // Depuis la fiche d'une case, ce qui mène ailleurs (bureau, projet, entreprise) la referme
  if (ui.cellView && btn.closest('#cellview') && ['open-bureau', 'open-project', 'open-enterprise', 'open-sec', 'prepare'].includes(btn.dataset.action)) ui.cellView = null;
  switch (btn.dataset.action) {
    case 'close': ui.bureau = null; ui.project = null; ui.enterprise = null; ui.fullscreen = false; break;
    case 'fullscreen': ui.fullscreen = !ui.fullscreen; break;
    case 'tab': ui.tab = Number(btn.dataset.tab); break;
    case 'open-bureau': return openBureau(btn.dataset.id);
    case 'open-project': ui.project = id; ui.enterprise = null; break;
    case 'open-enterprise': ui.enterprise = btn.dataset.type; ui.project = null; break;
    case 'close-cell': ui.cellView = null; break;
    case 'cell-detail': ui.cellView = { x: Number(btn.dataset.x), y: Number(btn.dataset.y) }; selected = cellAt(ui.cellView.x, ui.cellView.y); break;
    case 'open-sec': ui.project = null; ui.enterprise = null; ui.bureau = btn.dataset.id; ui.secs[btn.dataset.id] = btn.dataset.sec; saveUiPrefs(); break;
    case 'list-page': ui.listPage = ui.listPage || {}; ui.listPage[btn.dataset.key] = Math.max(0, Number(btn.dataset.page)); break;
    case 'open-portfolio': ui.portfolio = ui.portfolio || {}; ui.portfolio[btn.dataset.id] = btn.dataset.pid; break;
    case 'open-sub': ui.subs = ui.subs || {}; ui.subs[btn.dataset.key] = btn.dataset.sub; saveUiPrefs(); break;
    case 'panel-tab': ui.panelTab = btn.dataset.tab; break;
    case 'expand-site': toast(createExpansion(facilityById(id)) || 'Agrandissement lancé'); break;
    case 'friche-takeover': toast(takeOverPublic(facilityById(id)) || 'Friche reprise en régie'); break;
    case 'friche-demolish': toast(demolish(facilityById(id)) || 'Friche démolie'); break;
    case 'demolish-site': { const f = facilityById(id); if (!f || !confirm(`Démolir ${facilityName(f)} pour ${fmt(DEMOLITION.cost)} ? On ne peut pas revenir en arrière.`)) return; toast(demolishBuilding('site', id) || 'Site démoli'); break; }
    case 'demolish-warehouse': case 'demolish-port': { const w = depotById(id); if (!w || !confirm(`Démolir ${w.name} pour ${fmt(DEMOLITION.cost)} ? Son stock restera sur place, ses charrettes iront à l’entrepôt le plus proche. On ne peut pas revenir en arrière.`)) return; toast(demolishBuilding('warehouse', id) || 'Bâtiment démoli'); break; }
    case 'expand-warehouse': toast(expandWarehouse(depotById(id)) || 'Agrandissement de l’entrepôt lancé'); break;
    case 'back': ui.project = null; ui.bureau = 'construction'; break;
    case 'prepare': {
      const p = createProject(btn.dataset.type);
      // La case du bouton (fiche de case, gisement), sinon celle choisie sur la carte quand le catalogue s'y limite
      const at = btn.dataset.x !== undefined ? cellAt(Number(btn.dataset.x), Number(btn.dataset.y)) : ui.catalogHere ? selected : null;
      if (at && p.type !== 'road' && !siteError(PROJECTS[p.type], at)) { p.x = at.x; p.y = at.y; placeStone(p); }
      ui.project = p.id;
      break;
    }
    // Objectifs annuels : l'écran du 1er octobre
    case 'plan-page': if (state.planning) { computePlanSteps(state.planning); state.planning.page = clamp(Number(btn.dataset.page), 0, PLAN_PAGES.length - 1); } refreshPlanDialog(); document.getElementById('planDialog').scrollTop = 0; return;
    case 'plan-obj': { const err = planToggleObjective(id); if (err) toast(err); refreshPlanDialog(); return; }
    case 'plan-step': planToggleStep(id, btn.dataset.key); refreshPlanDialog(); return;
    case 'plan-add': { const v = document.getElementById('planAdd')?.value, err = v ? planAddObjective(v) : null; if (err) toast(err); refreshPlanDialog(); return; }
    case 'plan-move': planMove(btn.dataset.key, Number(btn.dataset.dir) || -1); refreshPlanDialog(); return;
    case 'plan-ok': { const err = validatePlanning(); document.getElementById('planDialog').close(); toast(err || 'Programme arrêté : inscrit au Journal officiel'); break; }
    case 'catalog-mode': ui.catalogMode = btn.dataset.mode; ui.catalogFilter = ''; break;
    case 'catalog-filter': ui.catalogFilter = btn.dataset.filter; break;
    case 'research-filter': ui.researchFilter = btn.dataset.filter; break;
    case 'card-open': ui.cardOpen = btn.dataset.card; break;
    case 'card-close': ui.cardOpen = null; break;
    case 'pick-site': return startPick({ kind: 'site', projectId: id });
    case 'pick-road-end': return startPick({ kind: 'roadEnd', projectId: id });
    case 'pick-road-start': return startPick({ kind: 'roadStart', projectId: id });
    case 'launch': { const p = projectById(id), err = launchProject(p); toast(err || (p.status === 'active' ? 'Chantier lancé' : 'Chantier commandé : en file d’attente aux Travaux publics')); break; }
    case 'prio-up': case 'prio-down': { const err = moveInQueue(projectById(id), btn.dataset.action === 'prio-up' ? -1 : 1); if (err) toast(err); break; }
    case 'corps-dismiss': toast(dismissCorps() || 'Personnel de chantier renvoyé'); break;
    case 'corps-recall': toast(recallCorps() || 'Personnel de chantier rappelé'); break;
    case 'license': { const err = decideLicense(id, licenseShareOf(btn)); toast(err || 'Décision notée'); break; }
    case 'cancel-project': state.projects = state.projects.filter(p => p.id !== id); ui.project = null; ui.bureau = 'works'; ui.tab = 2; break;
    case 'dossier-accept': { const err = decideDossier(id, 'accept'); if (err) toast(err); break; }
    case 'dossier-postpone': decideDossier(id, 'postpone'); break;
    case 'survey': { const err = startStudy(cellAt(Number(btn.dataset.x), Number(btn.dataset.y))); toast(err || 'Étude détaillée prévue'); break; }
    case 'study-checked': { const err = startStudies([...document.querySelectorAll('[data-study-pick]:checked')].map(x => state.cells[Number(x.dataset.studyPick)])); toast(err || 'Études détaillées prévues'); break; }
    case 'camp-start': {
      const box = btn.closest('[data-camp-box]'); const r = box && box.querySelector('[data-camp-radius]'), t = box && box.querySelector('[data-camp-target]');
      const err = startCampaign(Number(btn.dataset.x), Number(btn.dataset.y), r ? Number(r.value) : 1, t && t.value ? t.value : null, btn.dataset.district ? Number(btn.dataset.district) : null);
      toast(err || 'Campagne de reconnaissance lancée'); break;
    }
    case 'camp': { const err = setCampaign(id, btn.dataset.op); if (err) toast(err); break; }
    case 'dossier-refuse': decideDossier(id, 'refuse'); break;
    case 'camp-keep': decideCamp(projectById(id), true); break;
    case 'camp-remove': decideCamp(projectById(id), false); break;
    case 'special-order': if (!hqBuilt('commerce')) { toast('Pas de commande spéciale tant que le Commerce n’a pas son siège.'); break; } toast(placeImport(ui.spGood, Number(ui.spQty), false, GOODS[ui.spGood].fleet ? 'state' : 'snd') || 'Commande passée'); break;
    case 'folder-page': ui.pages[btn.dataset.key] = btn.dataset.title; saveUiPrefs(); break;
    case 'goto-folder': {
      // Ouvrir le dossier s'il est refermé, puis l'amener sous les yeux
      const f = document.getElementById(btn.dataset.target), h3 = f && f.querySelector('h3');
      if (h3 && h3.classList.contains('closed')) { ui.folds[h3.dataset.key] = false; saveUiPrefs(); render(); }
      const g = document.getElementById(btn.dataset.target);
      if (g) { g.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }); g.classList.add('flash'); setTimeout(() => g.classList.remove('flash'), 800); }
      return;
    }
    case 'more': ui.expanded[btn.dataset.key] = !ui.expanded[btn.dataset.key]; saveUiPrefs(); break;
    case 'pick-mission': ui.mission.country = btn.dataset.country; break;
    case 'gov-mission': toast(launchMission(btn.dataset.country, { kind: 'explore' }) || 'Mission partie'); break;
    case 'launch-mission': {
      const md = ui.mission;
      const mandate = md.kind === 'explore' ? { kind: 'explore' } : md.kind === 'study' ? { kind: 'study' } : md.kind === 'transit' ? { kind: 'transit' } : md.kind === 'agreement' ? { kind: 'agreement' } : md.kind === 'credit' ? { kind: 'credit', amount: md.amount || 20000 } : md.kind === 'sell'
        ? { kind: 'sell', good: md.good, monthly: Math.max(1, md.monthly), price: md.price || Math.round(exportPrice(md.good, md.country)) }
        : { kind: 'buy', good: md.good, monthly: Math.max(1, md.monthly), price: md.factor || 0.9 };
      toast(launchMission(md.country, mandate) || 'Mission partie');
      break;
    }
    case 'accept-offer': toast(acceptOffer(id) || 'Offre acceptée'); break;
    case 'reject-offer': { const o = state.offers.find(x => x.id === id); if (o) archive('offers', o, 'écartée'); state.offers = state.offers.filter(o => o.id !== id); break; }
    case 'sp-preset': ui.spGood = btn.dataset.good; ui.spQty = Math.max(1, Math.round(Number(btn.dataset.qty) || 1)); // commande spéciale préparée, puis comme « goto »
    case 'goto': {
      const m = btn.dataset.id;
      ui.project = null; ui.enterprise = null; ui.cellView = null;
      ui.bureau = m; ui.tab = 0;
      // un ministère qui porte des portefeuilles s'ouvre sur le sien ; un filtre de la liste des chantiers suit le lien
      ui.portfolio = ui.portfolio || {}; if (ministryShown(m)) ui.portfolio[m] = m;
      if (btn.dataset.filter !== undefined) ui.projFilter = btn.dataset.filter;
      if (btn.dataset.gfilter !== undefined) ui.goodsFilter = btn.dataset.gfilter;
      if (btn.dataset.sec) { ui.secs[m] = btn.dataset.sec; if (btn.dataset.sub) { ui.subs = ui.subs || {}; ui.subs[m + '|' + btn.dataset.sec] = btn.dataset.sub; } }
      if (btn.dataset.page) ui.pages[m] = btn.dataset.page;
      saveUiPrefs();
      break;
    }
    case 'gdp-view': ui.gdpView = btn.dataset.view; break;
    case 'gdp-type': ui.gdpOpen = ui.gdpOpen === btn.dataset.type ? null : btn.dataset.type; break;
    case 'emp-open': ui.empOpen = ui.empOpen === btn.dataset.key ? null : btn.dataset.key; break;
    case 'acc-open': ui.accOpen = ui.accOpen === btn.dataset.key ? null : btn.dataset.key; break; // une seule société dépliée
    case 'acc-year': ui.accYear = Number(btn.dataset.year); break;
    case 'cost-fam': ui.costOpen = ui.costOpen === btn.dataset.key ? null : btn.dataset.key; break;
    case 'cost-good': ui.costGood = ui.costGood === btn.dataset.key ? null : btn.dataset.key; break;
    case 'report-year': ui.reportYear = Number(btn.dataset.year); break; // un seul type déplié ; un second clic le referme
    case 'tech-open': ui.techOpen = ui.techOpen === btn.dataset.tech ? null : btn.dataset.tech; break;
    case 'rec-done': { const r = (state.recs || []).find(x => x.id === Number(btn.dataset.id)); if (r) { state.recs = state.recs.filter(x => x !== r); archive('recs', r, btn.dataset.outcome || 'classée'); } if (ui.cardOpen === 'rec:' + btn.dataset.id) ui.cardOpen = null; break; }
    case 'rec-read': for (const r of (state.recs || []).filter(x => !btn.dataset.ministry || x.ministry === btn.dataset.ministry)) r.status = 'read'; break;
    case 'mute-alert': state.alertMute = state.alertMute || {}; state.alertMute[btn.dataset.key] = state.day + ALERTS.muteDays; break;
    case 'counter-open': ui.counter = ui.counter === id ? null : id; break;
    case 'research-start': { const k = btn.dataset.tech, c = rsChoice(k); toast(startProgram(k, Number(btn.dataset.teams || c.teams), btn.dataset.pace || c.pace) || 'Programme lancé'); break; }
    case 'research-pick': { const k = btn.dataset.tech; (ui.rs = ui.rs || {})[k] = { teams: Number(btn.dataset.teams), pace: btn.dataset.pace }; break; }
    case 'research-stop': { const k = btn.dataset.tech; R_().programs = R_().programs.filter(p => p.tech !== k); addLog(`Programme de recherche « ${TECHS[k].name} » arrêté.`); break; }
    case 'modernize': toast(modernize(btn.dataset.type) || 'Sites modernisés'); break;
    case 'counter-close': ui.counter = null; break;
    case 'send-counter': { const o = state.offers.find(x => x.id === id); if (o) { const msg = counterOffer(id, readCounterForm(o)); toast(msg); if (o.pending || !state.offers.includes(o) || o.locked) ui.counter = null; } break; }
    case 'recruit-diplomat': state.diplomats += 1; updateLabor(); addLog(`Les Relations extérieures recrutent un envoyé (${fmt(WAGES.D)} par mois).`); break;
    case 'end-contract': endContract(id); break;
  }
  if (choice) recordChoice(choice[0], choice[1], ui.lastToast || '');
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  render();
}

function onMapClick(c) {
  if (pick && (pick.kind === 'roadEnd' || pick.kind === 'roadStart')) {
    const p = projectById(pick.projectId);
    if (!isLandCell(c)) return toast('Une route se trace à terre.');
    const key = pick.kind === 'roadEnd' ? 'dest' : 'from', was = p[key];
    p[key] = { x: c.x, y: c.y };
    planRoad(p);
    if (!p.plan.length) { p[key] = was; planRoad(p); return toast('Aucun tracé possible jusqu’à cette case (même case, ou inaccessible à pied).'); }
    cancelPick();
  } else if (pick && pick.kind === 'site') {
    const p = projectById(pick.projectId);
    const err = siteError(PROJECTS[p.type], c, p); // le chantier lui-même (prévu) ne se bloque pas
    if (err) return toast(err);
    p.x = c.x; p.y = c.y;
    placeStone(p); // un bâtiment : briques en ville, calcaire dans la campagne
    cancelPick();
  } else if (selected === c) { ui.cellView = { x: c.x, y: c.y }; } // deuxième clic : la fiche détaillée
  else selected = c;
  render();
}

function setupUi() {
  // Vitesses
  const speeds = document.getElementById('speeds');
  for (const m of SPEEDS) {
    const dps = m * BASE_DAYS_PER_SECOND;
    const label = m === 0 ? '‖' : '×' + (m === 0.5 ? '0,5' : m);
    const title = m === 0 ? 'Pause' :
      dps < 1 ? `1 jour toutes les ${fmt(1 / dps)} s` : `${fmt(dps)} jour${Math.round(dps) > 1 ? 's' : ''} par seconde`;
    speeds.insertAdjacentHTML('beforeend', `<button data-speed="${m}" title="${title}">${label}</button>`);
  }
  speeds.addEventListener('click', e => { if (e.target.dataset.speed) setSpeed(Number(e.target.dataset.speed)); });
  // Une semaine d'un coup, puis le temps reprend à la vitesse d'avant (en pause s'il était en pause)
  document.getElementById('step').addEventListener('click', () => { const was = speed; setSpeed(0); do advanceDay(); while (state.day % 7); render(); setSpeed(was); });
  document.getElementById('dossiersBtn').addEventListener('click', () => openBureau('governor'));
  document.getElementById('save').addEventListener('click', saveGame);
  document.getElementById('load').addEventListener('click', loadGame);
  document.getElementById('savesBody')?.addEventListener('click', savesClick);
  document.getElementById('savesClose')?.addEventListener('click', () => document.getElementById('savesDialog').close());
  document.getElementById('districtOk')?.addEventListener('click', e => {
    e.preventDefault();
    nameDistrict(state.namingDistrict, document.getElementById('districtName').value, document.getElementById('districtGov').value);
    document.getElementById('districtDialog').close();
    render();
  });
  document.getElementById('districtDialog')?.addEventListener('cancel', e => e.preventDefault()); // il faut nommer le district
  document.getElementById('foundingOk')?.addEventListener('click', e => {
    e.preventDefault();
    const dlg = document.getElementById('foundingDialog'), id = (state.founding || {}).id, ch = {};
    const pick = Number((dlg.querySelector('input[name="fcand"]:checked') || {}).value || 0);
    for (const k in FOUNDING_CHOICES[id] || {}) { const x = dlg.querySelector(`input[name="fc-${k}"]:checked`); if (x) ch[k] = x.value; }
    const err = completeFounding(pick, ch);
    dlg.close();
    toast(err || 'Fondation inscrite au Journal officiel');
    render();
  });
  document.getElementById('foundingDialog')?.addEventListener('cancel', e => e.preventDefault()); // la cérémonie va jusqu'au bout
  // Objectifs annuels : l'écran va jusqu'à la validation ; la cible d'un objectif se change dans sa case
  document.getElementById('planDialog')?.addEventListener('cancel', e => e.preventDefault());
  document.getElementById('planDialog')?.addEventListener('change', e => {
    if (!e.target.dataset.planTarget) return;
    planSetTarget(Number(e.target.dataset.planTarget), Number(String(e.target.value).replace(',', '.')));
    refreshPlanDialog();
  });
  document.getElementById('export').addEventListener('click', exportGame);
  const choicesBtn = document.getElementById('choices');
  if (choicesBtn) choicesBtn.addEventListener('click', exportChoices);
  const file = document.getElementById('importFile');
  document.getElementById('import').addEventListener('click', () => file.click());
  file.addEventListener('change', () => { if (file.files[0]) importGame(file.files[0]); file.value = ''; });
  document.getElementById('new').addEventListener('click', () => {
    if (!confirm('Commencer une nouvelle partie ? La partie en cours sera perdue si elle n’est pas sauvegardée.')) return;
    setSpeed(0); newGame(); hover = selected = null; ui.project = null; cancelPick(); render();
  });

  // Menu des bureaux, à gauche
  const nav = document.getElementById('bureaus');
  let group = '';
  for (const b of BUREAUS) {
    if (b.group !== group) { group = b.group; nav.insertAdjacentHTML('beforeend', `<h4>${group}</h4>`); }
    nav.insertAdjacentHTML('beforeend', `<button data-bureau="${b.id}">${b.name}</button>`);
  }
  nav.addEventListener('click', e => {
    const id = e.target.dataset && e.target.dataset.bureau;
    if (!id) return;
    if (ui.bureau === id && !ui.project) { ui.bureau = null; render(); } else openBureau(id);
  });

  // Boutons du panneau et du volet
  document.addEventListener('click', e => {
    if (e.target.classList && e.target.classList.contains('card-modal')) { ui.cardOpen = null; render(); return; }
    if (e.target.id === 'cellview') { ui.cellView = null; renderCellView(); return; } // clic sur le fond flou : on ferme
    // Une carte de recommandation s'ouvre en grand d'un clic, hors de ses boutons et liens
    const cardEl = e.target.closest('[data-card-click]');
    if (cardEl && !e.target.closest('[data-action], a, button, input, select')) { ui.cardOpen = cardEl.dataset.cardClick; render(); return; }
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    e.preventDefault();
    onAction(btn);
  });
  // Saisies du volet : valeurs gardées dans ui ; réserves des entrepôts dans l'état
  const drawer = document.getElementById('bureau');
  drawer.addEventListener('input', e => {
    const k = { spGood: 'spGood', spQty: 'spQty' }[e.target.id];
    if (k) { ui[k] = e.target.value; updateQuotes(); }
    // Curseur de budget : la valeur s'affiche en direct, l'effet s'applique au relâchement
    if (e.target.dataset.budget) {
      state.budgets[e.target.dataset.budget] = Number(e.target.value) / 100;
      e.target.nextElementSibling.textContent = fmt(Number(e.target.value)) + ' %';
    }
  });
  drawer.addEventListener('change', e => {
    const choice = describeInput(e.target);
    if (choice) recordChoice(choice[0], choice[1]);
    if (e.target.dataset.budget) { e.target.blur(); computeCoverage(); render(); return; }
    if (e.target.id === 'journalFilter') { ui.journalFilter = e.target.value; render(); return; }
    if (e.target.dataset.projFilter) { ui.projFilter = e.target.value; e.target.blur(); render(); return; }
    if (e.target.dataset.goodsFilter) { ui.goodsFilter = e.target.value; e.target.blur(); render(); return; }
    if (e.target.dataset.costPlace) { ui.costPlace = e.target.value; e.target.blur(); render(); return; }
    if ('catalogHere' in e.target.dataset) { ui.catalogHere = e.target.checked; render(); return; }
    if (e.target.dataset.road) {
      const p = projectById(Number(e.target.dataset.id)), k = e.target.dataset.road;
      if (k === 'paved') p.paved = e.target.value === '1';
      else { const [x, y] = e.target.value.split(',').map(Number); p[k] = { x, y }; }
      planRoad(p);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.mission) {
      const k = e.target.dataset.mission, v = e.target.value;
      if (k === 'monthly') ui.mission.monthly = Math.max(1, Math.floor(Number(v) || 1));
      else if (k === 'amount') ui.mission.amount = Math.max(500, Math.floor(Number(String(v).replace(/\s/g, '')) || 0));
      else if (k === 'price') ui.mission.price = Math.max(0, Number(v) || 0);
      else if (k === 'factor') ui.mission.factor = clamp(Number(v) || 90, 50, 150) / 100;
      else { ui.mission[k] = v; if (k !== 'kind' || v !== 'sell') ui.mission.price = 0; }
      if (k === 'good' || k === 'country') ui.mission.price = 0;
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.channel) {
      const ch = state.channels[e.target.dataset.channel], f = e.target.dataset.field;
      if (e.target.type === 'checkbox') ch[f] = e.target.checked;
      else if (f === 'wage') ch.wage = clamp(Number(e.target.value) || 100, 100, 200) / 100;
      else if (f === 'years') ch.years = clamp(Math.round(Number(e.target.value) || 2), 2, 3);
      else if (f === 'techPerYear') ch.techPerYear = clamp(Math.floor(Number(e.target.value) || 0), 0, IMMIGRATION.visiwani.techPerYearMax);
      else ch[f] = Math.max(0, Math.floor(Number(e.target.value) || 0));
      if (f === 'open' && ch.open) addLog(`L’Intérieur ouvre le canal : ${{ bahari: 'colons de Bahari', visiwani: 'travailleurs sous contrat de Visiwani', continent: 'migrants du continent' }[e.target.dataset.channel]}.`);
      updateLabor();
      render();
      return;
    }
    if (e.target.dataset.rs) {
      const k = e.target.dataset.rs, c = (ui.rs = ui.rs || {})[k] = rsChoice(k);
      if (e.target.dataset.rsf === 'pace') c.pace = RESEARCH.paces[e.target.value] ? e.target.value : 'normal';
      else c.teams = Math.min(maxTeams(), Math.max(1, Math.round(Number(e.target.value) || 1)));
      render();
      return;
    }
    // Robinet annuel des entreprises publiques (Finances) : mode et valeur, comme le plafond des Travaux publics
    if (e.target.dataset.entCap) {
      const c = entCapCfg(), f = e.target.dataset.entCap;
      if (f === 'mode') c.mode = WORKS_CAP_MODES[e.target.value] ? e.target.value : 'absolute';
      else if (f === 'absolute') c.absolute = Math.max(0, Math.round(Number(e.target.value) || 0));
      else c[f] = clamp((Number(e.target.value) || 0) / 100, 0, 1);
      entCapState().cap = entCapAmount();
      e.target.blur();
      render();
      return;
    }
    // Plafond annuel des Travaux publics : mode et valeur (appliqués à la semaine suivante)
    if (e.target.dataset.worksCap) {
      const c = worksCapCfg(), f = e.target.dataset.worksCap;
      if (f === 'mode') c.mode = WORKS_CAP_MODES[e.target.value] ? e.target.value : 'absolute';
      else if (f === 'absolute') c.absolute = Math.max(0, Math.round(Number(e.target.value) || 0));
      else c[f] = clamp((Number(e.target.value) || 0) / 100, 0, 1);
      worksCapState().cap = worksCapAmount();
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.rate) {
      const v = Math.max(0, Number(e.target.value) || 0) / 100;
      if (e.target.dataset.rate === 'income') {
        const nv = Math.min(taxMax(), v), up = nv - state.taxRate;
        // relever l'impôt mécontente les ménages qui le paient (fondateurs d'abord) ; le baisser les apaise un peu
        if (up) addDiscontent({ founders: up * 100 * (up > 0 ? TAX.discontentPerPoint : TAX.reliefPerPoint), migrants: up * 100 * (up > 0 ? TAX.discontentPerPoint / 2 : TAX.reliefPerPoint / 2) });
        state.taxRate = nv;
      }
      else if (e.target.dataset.rate === 'customs') state.customsRate = Math.min(customsMax(), v);
      else if (e.target.dataset.rate === 'corporate') state.corporateTaxRate = Math.min(0.5, v);
      else if (e.target.dataset.rate === 'entReserve') state.entReserveMonths = clamp(Math.round(v * 100), 0, 24);
      else state.dividendRate = Math.min(1, v);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.policyRegime || e.target.dataset.policyCap || e.target.dataset.policyDuty || e.target.dataset.policyWeeks) {
      const ds = e.target.dataset, f = ds.policyRegime || ds.policyCap || ds.policyDuty || ds.policyWeeks;
      const field = ds.policyRegime ? 'regime' : ds.policyCap ? 'cap' : ds.policyDuty ? 'duty' : 'weeks';
      const err = setTradePolicy(f, field, e.target.value);
      if (err) toast(err);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.whVocation || e.target.dataset.whGood) {
      const err = e.target.dataset.whVocation ? setWarehouseVocation(Number(e.target.dataset.whVocation), e.target.value)
        : setWarehouseVocation(Number(e.target.dataset.whGood), null, e.target.dataset.good, e.target.checked);
      if (err) toast(err);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.vocation || e.target.dataset.exportGood) {
      const err = e.target.dataset.vocation ? setPortVocation(Number(e.target.dataset.vocation), e.target.value)
        : setPortVocation(Number(e.target.dataset.exportGood), null, e.target.dataset.good, e.target.checked);
      if (err) toast(err);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.carts) {
      // Affecter des charrettes à un entrepôt : prises à la flotte du port, ou rendues au port
      const w = depotById(Number(e.target.dataset.carts)), port = portDepot();
      const want = Math.max(0, Math.floor(Number(e.target.value) || 0));
      const delta = Math.min(want - (w.carts || 0), port.carts || 0);
      w.carts = (w.carts || 0) + delta;
      port.carts -= delta;
      if (delta) addLog(`${fmt(Math.abs(delta))} charrettes ${delta > 0 ? `quittent le port pour ${w.name}` : `reviennent de ${w.name} au port`}.`);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.prospectTeams) {
      prospectState().teams = clamp(Math.floor(Number(e.target.value) || 0), 0, SURVEY.maxTeams);
      updateLabor();
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.worksTechs) {
      state.worksTechs = Math.max(0, Math.floor(Number(e.target.value) || 0));
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.corps) {
      state.corps[e.target.dataset.corps] = Math.max(0, Math.floor(Number(e.target.value) || 0));
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.staffMode) {
      const f = facilityById(Number(e.target.dataset.staffMode));
      f.staffMode = e.target.value === 'fixed' ? 'fixed' : 'auto';
      render();
      return;
    }
    if (e.target.dataset.staffMin) {
      const f = facilityById(Number(e.target.dataset.staffMin));
      const want = Math.max(0, Math.floor(Number(e.target.value) || 0)), cap = staffFloorMax(f);
      f.staffMin = Math.min(want, cap); // le plancher de l'État ne dépasse pas la moitié de l'effectif maximal du site
      if (want > cap) toast(`Plancher ramené à ${fmtP(cap)} : l’État ne fixe pas plus de ${fmt(STAFFING.floorMaxShare * 100)} % de l’effectif maximal du site.`);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.staff) {
      const f = facilityById(Number(e.target.dataset.staff)), q = e.target.dataset.q;
      f.wanted[q] = clamp(Math.floor(Number(e.target.value) || 0), 0, maxOf(f, q));
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.reserve) {
      const w = depotById(Number(e.target.dataset.reserve));
      w.reserve = w.reserve || {};
      w.reserve[e.target.dataset.good] = Math.max(0, Math.floor(Number(e.target.value) || 0));
      e.target.blur();
      render();
    }
  });

  // Calques
  const layerBar = document.getElementById('layers');
  for (const l of LAYERS) {
    layerBar.insertAdjacentHTML('beforeend', `<label><span class="key" style="background:${l.key}"></span>${l.name}<input type="checkbox" role="switch" data-layer="${l.id}" ${layersOn[l.id] ? 'checked' : ''}></label>`);
  }
  layerBar.addEventListener('change', e => { layersOn[e.target.dataset.layer] = e.target.checked; renderMap(); });
  // La barre des calques est cachée ; le bouton ☰ de la carte l'affiche ou la cache (choix retenu par le navigateur)
  const layersBtn = document.getElementById('layersToggle');
  const showLayers = on => {
    layerBar.hidden = !on;
    layersBtn.classList.toggle('active', on);
    layersBtn.setAttribute('aria-expanded', on);
    try { localStorage.setItem('rasi.layers', on ? '1' : ''); } catch (e) { /* stockage indisponible */ }
    requestAnimationFrame(resizeCanvas);
  };
  let layersPref = false;
  try { layersPref = localStorage.getItem('rasi.layers') === '1'; } catch (e) { /* stockage indisponible */ }
  layerBar.hidden = !layersPref;
  layersBtn.classList.toggle('active', layersPref);
  layersBtn.addEventListener('click', () => showLayers(layerBar.hidden));

  // Carte
  const cellFromEvent = e => {
    const r = canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left - view.ox) / view.zoom, my = (e.clientY - r.top - view.oy) / view.zoom;
    return cellAt(Math.floor(mx / view.cell), Math.floor(my / view.cell));
  };
  // Molette : zoom centré sur le curseur
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? ZOOM.step : 1 / ZOOM.step);
  }, { passive: false });
  // Glisser : déplacer la carte (un clic sans déplacement reste un clic sur une case)
  let drag = null;
  canvas.addEventListener('mousedown', e => { if (e.button === 0) drag = { x: e.clientX, y: e.clientY, ox: view.ox, oy: view.oy, moved: false }; });
  window.addEventListener('mouseup', () => { if (drag) { canvas.classList.remove('dragging'); setTimeout(() => { drag = null; }, 0); } });
  canvas.addEventListener('mousemove', e => {
    if (drag && e.buttons === 1) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (drag.moved || Math.abs(dx) + Math.abs(dy) > 4) {
        drag.moved = true;
        canvas.classList.add('dragging');
        view.ox = drag.ox + dx;
        view.oy = drag.oy + dy;
        clampView();
        renderMap();
        return;
      }
    }
    const c = cellFromEvent(e);
    if (c === hover) return;
    hover = c;
    renderMap();
    renderHoverInfo();
  });
  canvas.addEventListener('mouseleave', () => { hover = null; renderMap(); renderHoverInfo(); });
  canvas.addEventListener('click', e => { if (drag && drag.moved) return; const c = cellFromEvent(e); if (c) onMapClick(c); });
  // Double-clic : la case en grand, avec tout ce qu'elle contient
  canvas.addEventListener('dblclick', e => { const c = cellFromEvent(e); if (c && !pick) { ui.cellView = { x: c.x, y: c.y }; renderCellView(); } });
  // Boutons de zoom
  const center = () => [view.cell * S / 2, view.cell * S / 2];
  document.getElementById('zoomIn').addEventListener('click', () => zoomAt(...center(), ZOOM.step * ZOOM.step));
  document.getElementById('zoomOut').addEventListener('click', () => zoomAt(...center(), 1 / (ZOOM.step * ZOOM.step)));
  document.getElementById('zoomReset').addEventListener('click', () => zoomAt(0, 0, ZOOM.min / view.zoom));

  // Clavier : espace = pause/reprise, + et − = accélérer ou ralentir, Échap = annuler un choix, flèches = directions et pages
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ui.cellView) { ui.cellView = null; renderCellView(); return; }
    if (e.key === 'Escape' && ui.cardOpen) { ui.cardOpen = null; render(); return; }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    // Dans un bureau ouvert : ← → d'une direction à l'autre (ou d'une page à l'autre d'une institution, des Chantiers),
    // Maj + ← → d'une page à l'autre de la direction ouverte
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ui.bureau && !ui.project && !ui.enterprise && !ui.fullscreen && !ui.cardOpen && !ui.cellView) {
      const nav = e.shiftKey ? document.querySelector('#bureau .sub-tabs') : document.querySelector('#bureau .sec-tabs') || document.querySelector('#bureau .folder-tabs');
      const btns = nav ? [...nav.querySelectorAll('button')].filter(b => !b.disabled) : [];
      if (btns.length > 1) {
        e.preventDefault();
        const at = btns.findIndex(b => b.classList.contains('active'));
        btns[(at + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length].click();
      }
      return;
    }
    const i = SPEEDS.indexOf(speed);
    if (e.key === 'Escape') { cancelPick(); renderMap(); }
    else if (e.key === ' ') { e.preventDefault(); setSpeed(speed ? 0 : 1); }
    else if (e.key === '+') setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)]);
    else if (e.key === '-') setSpeed(SPEEDS[Math.max(0, i - 1)]);
  });

  window.addEventListener('resize', resizeCanvas);
}

// Démarrage : l'horloge part en premier, pour qu'aucune erreur d'interface ne puisse l'empêcher de tourner
requestAnimationFrame(frame);
newGame();
try { setupUi(); } catch (e) { console.error(e); toast('Page incomplète : rechargez-la (Ctrl+F5).'); }
setSpeed(0);
render();
resizeCanvas();
