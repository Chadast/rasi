'use strict';
// Rasi – interface : actions du joueur (sélection sur la carte, ouverture d'un bureau, onAction, clic sur la carte).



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
