'use strict';
// Rasi – interface : mise en place (écouteurs, raccourcis clavier) et séquence de démarrage.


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
  setupParapheur(); // lot BV4-4 : le bouton « Parapheur » ouvre l'écran des pièces
  document.getElementById('save').addEventListener('click', saveGame);
  setupCloud(); // lot BV4-1 : partie en ligne (bouton « En ligne », chemin de jeu, connexion)
  document.getElementById('load').addEventListener('click', loadGame);
  document.getElementById('savesBody')?.addEventListener('click', savesClick);
  document.getElementById('savesClose')?.addEventListener('click', () => document.getElementById('savesDialog').close());
  document.getElementById('districtOk')?.addEventListener('click', e => {
    e.preventDefault();
    nameDistrict(state.namingDistrict, document.getElementById('districtName').value, document.getElementById('districtGov').value, Number(String(document.getElementById('districtGrant')?.value || 0).replace(',', '.')));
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
    if (e.target.dataset.planOgrant) { planSetDistrictOpGrant(Number(e.target.dataset.planOgrant), Number(String(e.target.value).replace(',', '.'))); refreshPlanDialog(); return; }
    if (e.target.dataset.planDgrant) { planSetDistrictGrant(Number(e.target.dataset.planDgrant), Number(String(e.target.value).replace(',', '.'))); refreshPlanDialog(); return; }
    if (e.target.dataset.planDefcap) { planSetDefenseCap(e.target.dataset.planDefcap, Number(String(e.target.value).replace(',', '.'))); refreshPlanDialog(); return; }
    if (!e.target.dataset.planTarget) return;
    planSetTarget(Number(e.target.dataset.planTarget), Number(String(e.target.value).replace(',', '.')));
    refreshPlanDialog();
  });
  document.getElementById('export').addEventListener('click', exportGame);
  const choicesBtn = document.getElementById('choices');
  if (choicesBtn) choicesBtn.addEventListener('click', exportChoices);
  const file = document.getElementById('importFile');
  // Menu « Partie » : un seul bouton dans la barre ; il se ferme après un choix, avec Échap ou d'un clic ailleurs
  const partieBtn = document.getElementById('partieBtn'), partieMenu = document.getElementById('partieMenu');
  const showPartie = open => {
    partieMenu.hidden = !open; partieBtn.setAttribute('aria-expanded', String(open));
    if (!open) return;
    partieMenu.style.left = 'auto'; partieMenu.style.right = '0'; // à droite du bouton ; à gauche s'il sortirait de l'écran (petit écran)
    if (partieMenu.getBoundingClientRect().left < 4) { partieMenu.style.left = '0'; partieMenu.style.right = 'auto'; }
  };
  partieBtn.addEventListener('click', () => showPartie(partieMenu.hidden));
  partieMenu.addEventListener('click', e => { if (e.target.closest('button')) showPartie(false); });
  document.addEventListener('click', e => { if (!e.target.closest('.partie')) showPartie(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !partieMenu.hidden) showPartie(false); });
  // Importer et Nouvelle partie remplacent la partie en cours : confirmation à trois choix
  const confirmDlg = document.getElementById('confirmDialog');
  let confirmThen = null;
  const askReplace = (titre, then) => { confirmThen = then; document.getElementById('confirmTitle').textContent = titre; confirmDlg.showModal(); };
  document.getElementById('confirmGo').addEventListener('click', () => { const f = confirmThen; confirmThen = null; confirmDlg.close(); if (f) f(); });
  document.getElementById('confirmNo').addEventListener('click', () => { confirmThen = null; confirmDlg.close(); });
  document.getElementById('confirmSave').addEventListener('click', () => { confirmThen = null; confirmDlg.close(); saveGame(); }); // la partie n'est pas remplacée : on sauvegarde, puis on recommence
  confirmDlg.addEventListener('cancel', () => { confirmThen = null; });
  document.getElementById('import').addEventListener('click', () => askReplace('Importer une partie', () => file.click()));
  file.addEventListener('change', () => { if (file.files[0]) importGame(file.files[0]); file.value = ''; });
  document.getElementById('new').addEventListener('click', () => askReplace('Nouvelle partie', () => {
    setSpeed(0); newGame(); hover = selected = null; ui.project = null; ui.cellView = null; cancelPick(); render();
  }));

  // Menu des bureaux, à gauche
  const nav = document.getElementById('bureaus');
  let group = '';
  const menu = [...BUREAUS.filter(b => b.group !== 'Ministères' || b.id === 'finance')];
  const at = menu.findIndex(b => b.id === 'finance');
  menu.splice(at, 1, ...MINISTRY_MENU_ORDER.map(id => BUREAUS.find(b => b.id === id)));
  for (const b of menu) {
    if (b.group !== group) { group = b.group; nav.insertAdjacentHTML('beforeend', `<h4>${group}</h4>`); }
    const host = MINISTRY_HQ.hosts[b.id]; // en retrait : sous un ministère de tête, sauf Économie et Commerce (têtes de famille) et Relations extérieures
    const sub = b.group === 'Ministères' && host && host !== 'governor' && (host !== 'finance' || b.id === 'works') ? ' class="sub"' : '';
    nav.insertAdjacentHTML('beforeend', `<button data-bureau="${b.id}"${sub}>${b.name}</button>`);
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
    onAction(btn, e);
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
    if (e.target.dataset.orderQty !== undefined) { // quantité d'une ligne du bon de commande, ramenée à ce que la case reçoit
      const p = projectById(Number(e.target.dataset.id)), l = p && orderLines(p)[Number(e.target.dataset.line)];
      if (l) {
        const room = orderCap(p.type, cellAt(l.x, l.y)), want = Math.max(1, Math.floor(Number(e.target.value) || 1));
        l.qty = Math.min(want, Math.max(1, room.max));
        if (want > l.qty) toast(`Quantité ramenée à ${fmt(l.qty)} : ${cellName(cellAt(l.x, l.y))} ne peut pas en recevoir plus.`);
      }
      e.target.blur(); render(); return;
    }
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
      else if (f === 'qualPerYear') ch.qualPerYear = clamp(Math.floor(Number(e.target.value) || 0), 0, IMMIGRATION.visiwani.qualPerYearMax);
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
    // Réserve stratégique : cible (semaines de consommation) et déblocage automatique d'un bien
    if (e.target.dataset.reserveTarget) { reserveGood(e.target.dataset.reserveTarget).target = clamp(Math.round(Number(e.target.value) || 0), 0, RESERVE.maxTargetWeeks); e.target.blur(); render(); return; }
    if (e.target.dataset.reserveAuto) { reserveGood(e.target.dataset.reserveAuto).auto = e.target.checked; e.target.blur(); render(); return; }
    // Plafonds annuels de la recherche et de la réserve stratégique (Finances › Budget › Plafonds annuels)
    if (e.target.dataset.capKey) {
      const key = e.target.dataset.capKey, c = annualCapCfg(key), f = e.target.dataset.cap;
      if (f === 'mode') c.mode = WORKS_CAP_MODES[e.target.value] ? e.target.value : 'absolute';
      else if (f === 'absolute') c.absolute = Math.max(0, Math.round(Number(e.target.value) || 0));
      else c[f] = clamp((Number(e.target.value) || 0) / 100, 0, 1);
      annualCapState(key).cap = annualCapAmount(key);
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
      else if (e.target.dataset.rate === 'district') state.districtTaxRate = Math.min(taxMax(), v); // lot A1 : l'impôt du district (la page dit ce qui est appliqué)
      else if (e.target.dataset.rate === 'customs') state.customsRate = Math.min(customsMax(), v);
      else if (e.target.dataset.rate === 'corporate') state.corporateTaxRate = Math.min(0.5, v);
      else if (e.target.dataset.rate === 'entReserve') state.entReserveMonths = clamp(Math.round(v * 100), 0, 24);
      else state.dividendRate = Math.min(1, v);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.policyRegime ||e.target.dataset.policyCap || e.target.dataset.policyDuty || e.target.dataset.policyWeeks) {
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
    if (e.target.dataset.redirect) {
      // Envoyer un navire au mouillage vers un autre port (R2g)
      if (e.target.value) { const err = redirectShip(Number(e.target.dataset.redirect), Number(e.target.value)); if (err) toast(err); }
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
    if (e.target.dataset.trainingPerMonth) {
      trainingState().perMonth = clamp(Math.floor(Number(e.target.value) || 0), 0, TRAINING.maxPerMonth);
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
    if (e.target.dataset.sitesTarget) { // lot R14b : niveau visé de tous les sites d'une ligne
      const ids = e.target.dataset.sitesTarget.split(',').map(Number), raw = e.target.value.trim();
      toast(raw === '' || !Number.isFinite(Number(raw)) ? 'Tapez un niveau à atteindre.' : setSitesTarget(ids, Number(raw)) || 'Niveau visé fixé : l’entreprise lance les agrandissements, un niveau après l’autre');
      e.target.blur(); render(); return;
    }
    if (e.target.dataset.sitesStaff) { // lot R14b : le même effectif pour tous les sites d'une ligne
      setSitesStaff(e.target.dataset.sitesStaff.split(',').map(Number), e.target.value);
      e.target.blur(); render(); return;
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
      if (foremenFollow(f)) f.wanted.Q = foremenFor(f, f.wanted.N || 0); // les contremaîtres suivent les N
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
    if (ui.paraOpen) { // parapheur ouvert : Échap le ferme, ← → passent d'une pièce à l'autre
      if (e.key === 'Escape') { paraClose(); return; }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.tagName !== 'INPUT' && e.target.tagName !== 'SELECT') { paraNav(e.key === 'ArrowLeft' ? -1 : 1); e.preventDefault(); return; }
    }
    if (e.key === 'Escape' && ui.cellView) { ui.cellView = null; renderCellView(); return; }
    if (e.key === 'Escape' && ui.cardOpen) { ui.cardOpen = null; render(); return; }
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    // Dans un bureau ouvert : ← → d'une direction à l'autre (ou d'une page à l'autre d'une institution, des Chantiers),
    // Maj + ← → d'une page à l'autre de la direction ouverte
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !ui.paraOpen && ui.bureau && !ui.project && !ui.enterprise && !ui.fullscreen && !ui.cardOpen && !ui.cellView) {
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
