'use strict';
// Rasi – interface : mise en place (écouteurs, raccourcis clavier) et séquence de démarrage.


function setupUi() {
  // Vitesses
  const speeds = document.getElementById('speeds');
  for (const m of SPEEDS) {
    const dps = m * BASE_DAYS_PER_SECOND;
    const label = m === 0 ? '‖' : String(SPEEDS.indexOf(m)); // revue de l'interface : 1, 2, 3, 4 plutôt que ×0,5, ×1… pour gagner de la place
    const title = m === 0 ? 'Pause' :
      `Vitesse ${SPEEDS.indexOf(m)} (×${m === 0.5 ? '0,5' : m}) : ` + (dps < 1 ? `1 jour toutes les ${fmt(1 / dps)} s` : `${fmt(dps)} jour${Math.round(dps) > 1 ? 's' : ''} par seconde`);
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
  for (const id of ['districtDialog', 'foundingDialog']) document.getElementById(id)?.addEventListener('click', wizClick); // fenêtres en étapes (ui_dialogs.js)
  document.getElementById('districtDialog')?.addEventListener('cancel', e => e.preventDefault()); // il faut nommer le district
  document.getElementById('foundingDialog')?.addEventListener('cancel', e => e.preventDefault()); // la cérémonie va jusqu'au bout
  // Objectifs annuels : l'écran va jusqu'à la validation ; la cible d'un objectif se change dans sa case
  document.getElementById('planDialog')?.addEventListener('cancel', e => e.preventDefault());
  document.getElementById('capDialog')?.addEventListener('input', e => { if (e.target.dataset.capRange) document.getElementById('capOut').textContent = fmt(Number(e.target.value)); }); // la limite se lit pendant qu'on la règle
  document.getElementById('planDialog')?.addEventListener('change', e => {
    if (e.target.dataset.pick) { sessionSet(e.target.dataset.pick, 'pick', e.target.checked ? 1 : 0); refreshPlanDialog(); return; }
    if (e.target.dataset.planDgrant) { planSetDistrictGrant(Number(e.target.dataset.planDgrant), Number(String(e.target.value).replace(',', '.'))); refreshPlanDialog(); return; }
    if (e.target.dataset.planDefcap) { planSetDefenseCap(e.target.dataset.planDefcap, Number(String(e.target.value).replace(',', '.'))); refreshPlanDialog(); return; }
    if (e.target.dataset.session) { sessionSet(e.target.dataset.session, e.target.dataset.f, Number(String(e.target.value).replace(',', '.'))); refreshPlanDialog(); return; }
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
  // Revue de l'interface : le menu met le jeu en pause et floute la table de jeu ; à la fermeture, la vitesse d'avant revient
  const partieVeil = document.getElementById('partieVeil');
  let partieSpeed = null;
  const showPartie = open => {
    if (open === !partieMenu.hidden) return;
    partieMenu.hidden = !open; partieVeil.hidden = !open; partieBtn.setAttribute('aria-expanded', String(open));
    if (open) { partieSpeed = speed; setSpeed(0); }
    else if (partieSpeed !== null) { const s = partieSpeed; partieSpeed = null; if (!document.querySelector('dialog[open]')) setSpeed(s); }
  };
  partieBtn.addEventListener('click', () => { showPartie(partieMenu.hidden); if (!partieMenu.hidden) updateCheck(); });
  document.getElementById('update').addEventListener('click', updateGame);
  document.getElementById('home').addEventListener('click', goHome);
  document.getElementById('updateBack').addEventListener('click', () => askReplace('Revenir à la partie d’avant la mise à jour', updateBackLoad));
  partieMenu.addEventListener('click', e => { if (e.target.closest('button')) showPartie(false); });
  partieVeil.addEventListener('click', () => showPartie(false));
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
    setSpeed(0); newGame(); hover = selected = null; ui.project = null; ui.cellView = null; bdReset(); render();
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
    if (b.id === 'governor') nav.insertAdjacentHTML('beforeend', '<button id="paraNav">Gouverneur</button>'); // le Gouverneur, c'est son parapheur ; le reste de son bureau est au Cabinet
    nav.insertAdjacentHTML('beforeend', `<button data-bureau="${b.id}"${sub}>${b.id === 'governor' ? 'Cabinet' : b.name}</button>`);
  }
  nav.addEventListener('click', e => {
    if (e.target.closest('#paraNav')) { if (ui.paraOpen) paraClose(); else paraOpen(); return; }
    const id = e.target.dataset && e.target.dataset.bureau;
    if (!id) return;
    if (ui.bureau === id && !ui.project && !ui.paraOpen) { ui.bureau = null; render(); } else openBureau(id);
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
    payHint(e.target);
    const k = { spGood: 'spGood', spQty: 'spQty', spDest: 'spDest' }[e.target.id];
    if (k) { ui[k] = e.target.value; updateQuotes(); }
    if (e.target.type === 'range' && e.target.dataset.channel) { // le curseur se lit pendant qu'on le tire, et l'autre lui cède ses places
      const X = visiwaniShare(e.target.dataset.field, Number(e.target.value)), box = e.target.closest('.slides'), put = (f, v) => { const r = box.querySelector(`[data-field="${f}"]`); r.value = v; r.nextElementSibling.textContent = fmtP(v); }, left = X.max - X.n - X.q * IMMIGRATION.visiwani.qualPlaces, say = box.parentElement.querySelector('.slide-left') || drawer.querySelector('.slide-left');
      put('quotaPerYear', X.n); put('qualPerYear', X.q); if (say) say.textContent = left > 0 ? `Il en reste ${fmtP(left)}.` : 'Tout est pris.';
    }
    if (e.target.type === 'range' && e.target.dataset.tres) { const L = [...drawer.querySelectorAll('input[data-tres]')], t = L.reduce((s, x) => s + Number(x.value), 0) || 1; for (const x of L) x.nextElementSibling.textContent = `${fmtP(Number(x.value) / t * 100)} %`; } // les parts du Trésor se lisent ensemble
  });
  drawer.addEventListener('change', e => {
    if ('bilanYear' in e.target.dataset) { ui.bilY = e.target.value; render(); return; }
    const choice = describeInput(e.target);
    if (choice) recordChoice(choice[0], choice[1]);
    if (e.target.dataset.orderQty !== undefined) { // quantité d'une ligne du bon de commande, ramenée à ce que la case reçoit
      const p = projectById(Number(e.target.dataset.id)), l = p && orderLines(p)[Number(e.target.dataset.line)];
      if (l) {
        const room = orderCap(p.type, cellAt(l.x, l.y)), want = Math.max(1, Math.floor(Number(e.target.value) || 1));
        l.qty = Math.min(want, Math.max(1, room.max));
        if (want > l.qty) toast(`Quantité ramenée à ${fmt(l.qty)} : ${cityName(cellAt(l.x, l.y))} ne peut pas en recevoir plus.`);
      }
      e.target.blur(); render(); return;
    }
    if (e.target.dataset.goodsFilter) { ui.goodsFilter = e.target.value; e.target.blur(); render(); return; }
    if (e.target.dataset.costPlace) { ui.costPlace = e.target.value; e.target.blur(); render(); return; }
    if (e.target.dataset.road) {
      const p = projectById(Number(e.target.dataset.id)), k = e.target.dataset.road;
      if (k === 'paved') p.paved = e.target.value === '1';
      else if (k === 'via') { const [x, y] = e.target.value.split(',').map(Number); p.via = (p.via || []).slice(); p.via[Number(e.target.dataset.line)] = { x, y }; }
      else { const [x, y] = e.target.value.split(',').map(Number); p[k] = { x, y }; }
      planRoad(p);
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.stake) { const k = e.target.dataset.stake; ui.stake = { ...(ui.stake || {}), [k]: k === 'how' ? e.target.value : Number(e.target.value) }; render(); return; } // le protocole d'achat ou de vente de parts
    if (e.target.dataset.bloc) { const k = e.target.dataset.bloc, v = e.target.type === 'checkbox' ? e.target.checked : ['n', 'royalty', 'years'].includes(k) ? Number(e.target.value) : e.target.value; ui.bloc = { ...(ui.bloc || {}), [k]: v, ...(k === 'type' ? { at: null } : {}) }; render(); return; } // le lot à concéder
    if (e.target.dataset.grat) { ui.grAt = e.target.value; render(); return; } // le gisement à mettre en concession
    if (e.target.dataset.mission) {
      const k = e.target.dataset.mission, v = e.target.value;
      if (k === 'monthly') ui.mission.monthly = Math.max(1, Math.floor(Number(v) || 1));
      else if (k === 'staffN') ui.mission.staffN = clamp(Math.floor(Number(v) || 1), 1, 200);
      else if (k === 'staffPay') ui.mission.staffPay = clamp(Math.round(Number(v) || 100), 100, STAFF.payMax * 100) / 100;
      else if (k === 'staffYears') ui.mission.staffYears = clamp(Math.round(Number(v) || 1), ...STAFF.years);
      else if (k === 'amount') ui.mission.amount = Math.max(500, Math.floor(Number(String(v).replace(/\s/g, '')) || 0));
      else if (k === 'price') ui.mission.price = Math.max(0, Number(v) || 0);
      else if (k === 'factor') ui.mission.factor = Number(v) > 0 ? Number(v) / GOODS[ui.mission.good].importPrice : null; // un prix, gardé en part du prix de référence
      else { ui.mission[k] = v; if (k !== 'kind' || v !== 'sell') ui.mission.price = 0; }
      if (k === 'good' || k === 'country') { ui.mission.price = 0; ui.mission.factor = 0; }
      e.target.blur();
      render();
      return;
    }
    if (e.target.dataset.tres) { state.tres.share[e.target.dataset.tres] = clamp(Math.round(Number(e.target.value) || 0), 0, 100); render(); return; } // le partage des recettes du Trésor
    if (e.target.dataset.channel) {
      const ch = state.channels[e.target.dataset.channel], f = e.target.dataset.field;
      if (e.target.type === 'checkbox') ch[f] = e.target.checked;
      else if (f === 'wage') ch.wage = clamp(Number(e.target.value) || 100, 100, 200) / 100;
      else if (f === 'years') ch.years = clamp(Math.round(Number(e.target.value) || 2), 2, 3);
      else if (f === 'qualPerYear' || f === 'quotaPerYear') { const X = visiwaniShare(f, Number(e.target.value)); ch.quotaPerYear = X.n; ch.qualPerYear = X.q; }
      else ch[f] = Math.max(0, Math.floor(Number(e.target.value) || 0));
      if (f === 'open' && ch.open) addLog(`L’Intérieur ouvre le canal : ${{ bahari: 'colons de Bahari', visiwani: 'travailleurs sous contrat de Visiwani', continent: 'migrants du continent' }[e.target.dataset.channel]}.`);
      updateLabor();
      render();
      return;
    }
    // Réserve stratégique : cible (semaines de consommation) et déblocage automatique d'un bien
    if (e.target.dataset.reserveTarget) { reserveGood(e.target.dataset.reserveTarget).target = clamp(Math.round(Number(e.target.value) || 0), 0, RESERVE.maxTargetWeeks); e.target.blur(); render(); return; }
    if (e.target.dataset.holdOrder) { const d = e.target.dataset, v = e.target.value; if (v !== '') { const er = holdOrder(d.t, d.holdOrder, d.holdOrder === 'div' ? Number(v) : v); if (er) toast(er); } else { const D = state.enterprises[d.t].direct; if (D) delete D[d.holdOrder]; } e.target.blur(); render(); return; }
    if (e.target.dataset.holdGoal) { const er = holdGoal(e.target.dataset.t, e.target.dataset.holdGoal, Number(e.target.value) || 0); toast(er || 'Cible partagée entre les filles'); e.target.blur(); render(); return; }
    if (e.target.dataset.holdParent) { const er = setParent(e.target.dataset.holdParent, e.target.value); if (er) toast(er); e.target.blur(); render(); return; }
    if (e.target.dataset.districtPriority) { const d = districtById(Number(e.target.dataset.districtPriority)); if (d) { d.priority = e.target.value; recordChoice('Districts', `priorité de ${d.name}`, DISTRICT_PRIORITY[d.priority]); } e.target.blur(); render(); return; }
    if (e.target.dataset.reserveAuto) { reserveGood(e.target.dataset.reserveAuto).auto = e.target.checked; e.target.blur(); render(); return; }
    if (e.target.dataset.take) { (ui.take = ui.take || {})[e.target.dataset.take] = Math.max(0, Number(e.target.value) || 0); return; }
    if (e.target.dataset.coName) { ui.coName = e.target.value; return; }
    if (/^(div|res):/.test(e.target.dataset.rate || '')) { setEntRule(e.target.dataset.rate, Number(e.target.value) || 0); e.target.blur(); render(); return; }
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
      else if (e.target.dataset.rate === 'exchange') setExchangeRate(v);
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
    if (e.target.dataset.derog || e.target.dataset.derogCap) { const ds = e.target.dataset; setDerog(ds.derog || ds.derogCap, ds.derog ? 'st' : 'cap', e.target.value); e.target.blur(); render(); return; }
    if (e.target.id === 'spGood') { ui.spGood = e.target.value; e.target.blur(); render(); return; } // la réserve n'a pas un entrepôt pour chaque bien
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
    if (e.target.dataset.schoolWanted) {
      schoolState().wanted = clamp(Math.floor(Number(e.target.value) || 0), 0, SCHOOL.size);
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
    if (e.target.dataset.goal) { const d = e.target.dataset, W = ui.goal && ui.goal.t === d.t ? ui.goal : { t: d.t, n: {}, y: 2 }; if (d.goal === 'n') W.n[d.tr] = e.target.value === '' ? '' : Number(e.target.value); else W.y = Number(e.target.value); ui.goal = W; render(); return; } // la cible d'une entreprise, avant de la proposer
    if (e.target.dataset.sitesStaff) { // lot R14b : le même effectif pour tous les sites d'une ligne
      setSitesStaff(e.target.dataset.sitesStaff.split(',').map(Number), e.target.value);
      e.target.blur(); render(); return;
    }
    if (e.target.dataset.staffMode) {
      const f = facilityById(Number(e.target.dataset.staffMode));
      if (e.target.value === 'up') delete f.staffMode; else f.staffMode = e.target.value === 'fixed' ? 'fixed' : 'auto';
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
    layerBar.insertAdjacentHTML('beforeend', `<label${l.title ? ` title="${l.title}"` : ''}><span class="key" style="background:${l.key}"></span>${l.name}<input type="checkbox" role="switch" data-layer="${l.id}" ${layersOn[l.id] ? 'checked' : ''}></label>`);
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
  canvas.addEventListener('dblclick', e => { const c = cellFromEvent(e); if (c) { ui.cellView = { x: c.x, y: c.y }; renderCellView(); } });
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
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !ui.paraOpen && ui.bureau && !ui.project && !ui.enterprise && !ui.cardOpen && !ui.cellView) {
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
    if (e.key === 'Escape') { if (ui.bdPick) { ui.bdPick = null; render(); } }
    else if (e.key === ' ') { e.preventDefault(); setSpeed(speed ? 0 : 1); }
    else if (e.key === '+') setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)]);
    else if (e.key === '-') setSpeed(SPEEDS[Math.max(0, i - 1)]);
  });

  window.addEventListener('resize', resizeCanvas);
}

// ---------- La mise à jour du jeu (menu Partie) ----------
// La version en ligne se lit dans index.html. Avant de recharger, la partie part dans IndexedDB (une grosse partie ne tient pas dans localStorage) ; elle est reprise au démarrage, une seule fois.
const updateSay = t => { const e = document.getElementById('updateState'); if (e) e.textContent = t; };
const onlineVersion = () => fetch('index.html?maj=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => (t.match(/const VERSION = '(\d+)'/) || [])[1] || null).catch(() => null);
function updateCheck() {
  document.getElementById('updateBack').hidden = !updateBack;
  updateSay('Recherche d’une nouvelle version…');
  onlineVersion().then(n => updateSay(!n ? `Version ${VERSION}. Pas de connexion : impossible de vérifier.` : n > VERSION ? `Nouvelle version ${n} (vous jouez à la ${VERSION})` : `Version ${VERSION}, la dernière`));
}
function updateStore(mode, use) {
  return new Promise((ok, no) => { const r = indexedDB.open('rasi-maj', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onerror = () => no(r.error);
    r.onsuccess = () => { const t = r.result.transaction('p', mode), q = use(t.objectStore('p')); t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = t.onabort = () => no(t.error); }; });
}
async function updateGame() {
  const n = await onlineVersion();
  if (!n) { toast('Pas de connexion : la mise à jour n’est pas possible.'); return; }
  if (n <= VERSION) { toast(`Le jeu est à jour (version ${VERSION}).`); return; }
  setSpeed(0);
  try { await updateStore('readwrite', s => s.put(saveJson(), 'partie')); } catch (e) { toast('La partie n’a pas pu être gardée. Exportez-la, puis rechargez la page.'); return; }
  location.reload();
}
// Vers la page d'accueil (menu Partie) : la partie en cours est gardée à part, « Reprendre ma partie » la rouvre, une seule fois
async function goHome() {
  setSpeed(0);
  if (state.day > 0) try { await updateStore('readwrite', s => s.put(saveJson(), 'accueil')); } catch (e) { toast('La partie n’a pas pu être gardée : sauvegardez-la d’abord.'); return; }
  location.href = 'accueil.html';
}
async function partieBack() {
  history.replaceState(null, '', location.pathname + location.search); let t = null;
  try { t = await updateStore('readonly', s => s.get('accueil')); } catch (e) { /* stockage indisponible */ }
  if (!t) return openSaves();
  try { updateShow(t); toast('Votre partie reprend.'); await updateStore('readwrite', s => s.delete('accueil')); } catch (e) { console.error(e); newGame(); render(); openSaves(); }
}
let updateBack = null; // la partie gardée à la dernière mise à jour
// La partie nouvelle créée au démarrage ouvre la fenêtre de fondation du Gouverneur : elle se ferme quand l'ancienne partie revient, et la page se redessine (sans cela, le jeu semblait recommencer)
function updateShow(t) { applyState(JSON.parse(t)); setSpeed(0); for (const d of document.querySelectorAll('dialog[open]')) d.close(); render(); resizeCanvas(); }
function updateBackLoad() { if (!updateBack) { toast('Aucune partie gardée.'); return; } try { updateShow(updateBack); toast('La partie d’avant la mise à jour est revenue.'); } catch (e) { console.error(e); toast('Cette copie ne se charge pas.'); } }
async function updateResume() {
  let t = null; try { if (!(await indexedDB.databases?.() || [{ name: 'rasi-maj' }]).some(d => d.name === 'rasi-maj')) return; t = await updateStore('readonly', s => s.get('partie')); updateBack = t || await updateStore('readonly', s => s.get('avant')); } catch (e) { return; }
  if (!t) return;
  try { updateShow(t); toast(`Jeu mis à jour (version ${VERSION}) : votre partie reprend.`); }
  catch (e) { console.error(e); newGame(); render(); toast('La partie n’a pas pu être reprise. Elle est gardée : menu Partie, « Reprendre la partie d’avant la mise à jour ».'); }
  // la copie reste sous un autre nom jusqu'à la mise à jour suivante : si quelque chose tourne mal, on peut encore y revenir
  try { await updateStore('readwrite', s => s.put(t, 'avant')); await updateStore('readwrite', s => s.delete('partie')); } catch (e) { console.warn('Copie de la partie', e); }
}

// Démarrage : l'horloge part en premier, pour qu'aucune erreur d'interface ne puisse l'empêcher de tourner
requestAnimationFrame(frame);
newGame();
try { setupUi(); } catch (e) { console.error(e); toast('Page incomplète : rechargez-la (Ctrl+F5).'); }
setSpeed(0);
render();
resizeCanvas();
updateResume().then(() => { if (location.hash === '#parties') partieBack(); }); // « Reprendre ma partie », depuis la page d'accueil
