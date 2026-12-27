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
  ui.paraOpen = false; ui.paraSpeed = null; // le parapheur se referme quand on va au ministère
  ui.project = null;
  ui.enterprise = null;
  if (ui.bureau !== id) { ui.bureau = id; ui.tab = 0; }
  render();
}

// Actions des boutons du panneau et du volet (attribut data-action)
function onAction(btn, ev) {
  const id = Number(btn.dataset.id);
  const choice = describeAction(btn);
  ui.lastToast = null;
  // Depuis la fiche d'une case, ce qui mène ailleurs (bureau, projet, entreprise) la referme
  if (ui.cellView && btn.closest('#cellview') && ['open-bureau', 'open-project', 'open-enterprise', 'open-group', 'open-sec', 'prepare'].includes(btn.dataset.action)) ui.cellView = null;
  if (ui.paraOpen && btn.closest('#parapheur') && ['goto', 'open-sec', 'open-bureau', 'open-enterprise', 'open-project', 'sp-preset', 'prepare'].includes(btn.dataset.action)) { ui.paraOpen = false; ui.paraSpeed = null; } // aller voir ailleurs referme le parapheur
  if (/^(council-|people-group)/.test(btn.dataset.action)) { councilAction(btn); document.activeElement && document.activeElement.blur && document.activeElement.blur(); return render(); }
  switch (btn.dataset.action) {
    case 'close': ui.bureau = null; ui.project = null; ui.enterprise = null; break;
    case 'tab': ui.tab = Number(btn.dataset.tab); break;
    case 'open-bureau': return openBureau(btn.dataset.id);
    case 'open-project': ui.project = id; ui.enterprise = null; break;
    case 'open-enterprise': ui.enterprise = btn.dataset.type; ui.project = null; break;
    case 'close-cell': ui.cellView = null; break;
    case 'cell-detail': ui.cellView = { x: Number(btn.dataset.x), y: Number(btn.dataset.y) }; selected = cellAt(ui.cellView.x, ui.cellView.y); break;
    case 'open-sec': ui.project = null; ui.enterprise = null; ui.bureau = btn.dataset.id; ui.secs[btn.dataset.id] = btn.dataset.sec; saveUiPrefs(); break;
    case 'list-page': ui.listPage = ui.listPage || {}; ui.listPage[btn.dataset.key] = Math.max(0, Number(btn.dataset.page)); break;
    case 'open-portfolio': ui.portfolio = ui.portfolio || {}; ui.portfolio[btn.dataset.id] = btn.dataset.pid; break;
    case 'series-theme': ui.seriesTheme = Number(btn.dataset.i); break;
    case 'open-sub': ui.subs = ui.subs || {}; ui.subs[btn.dataset.key] = btn.dataset.sub; saveUiPrefs(); break;
    case 'panel-tab': ui.panelTab = btn.dataset.tab; break;
    case 'expand-site': toast(setSitesTarget([id], null) || 'Ordre donné : l’entreprise lance l’agrandissement (son chantier, sur sa caisse)'); break; // lot R14b
    case 'sites-grow': toast(setSitesTarget(btn.dataset.ids.split(',').map(Number), null) || 'Ordre donné : un niveau de plus pour chaque site de la ligne'); break;
    case 'sites-modernize': toast(modernize(btn.dataset.type, btn.dataset.ids.split(',').map(Number)) || 'Sites modernisés'); break;
    case 'ent-view': ui.entView = btn.dataset.view; break;
    case 'open-group': ui.enterprise = 'grpp:' + btn.dataset.id; ui.project = null; ui.cardOpen = null; ui.natAsk = null; break;
    case 'stake-see': ui.stake = { ...(ui.stake || {}), x: id }; ui.enterprise = null; ui.project = null; ui.cellView = null; ui.bureau = 'holdings'; ui.portfolio = ui.portfolio || {}; if (ministryShown('holdings')) ui.portfolio.holdings = 'holdings'; ui.secs.holdings = 'Participations'; if (ui.subs) ui.subs['holdings|Participations'] = 'Participations'; break;
    case 'stake-sign': { const d = btn.dataset, s = Number(d.s); toast((d.how === 'new' ? stateSubscribe(id, s) : d.how === 'whole' ? stateBuyWhole(id) : d.how === 'sell' ? stateSell(id, s) : stateBuy(id, s)) || 'Protocole signé'); break; }
    case 'stake-lot': toast(stakeLotAsk(id) || 'C’est noté'); break;
    case 'nationalise': if (ui.natAsk !== id) { ui.natAsk = id; break; } ui.natAsk = null; toast(nationalise(id) || 'La société est à l’État'); break;
    case 'friche-takeover': toast(takeOverPublic(facilityById(id)) || 'Friche reprise en régie'); break;
    case 'friche-demolish': toast(demolish(facilityById(id)) || 'Friche démolie'); break;
    case 'demolish-site': { const f = facilityById(id); if (!f || !confirm(`Démolir ${facilityName(f)} pour ${fmt(DEMOLITION.cost)} ? On ne peut pas revenir en arrière.`)) return; toast(demolishBuilding('site', id) || 'Site démoli'); break; }
    case 'demolish-warehouse': case 'demolish-port': { const w = depotById(id); if (!w || !confirm(`Démolir ${w.name} pour ${fmt(DEMOLITION.cost)} ? Son stock restera sur place, ses charrettes iront à l’entrepôt le plus proche. On ne peut pas revenir en arrière.`)) return; toast(demolishBuilding('warehouse', id) || 'Bâtiment démoli'); break; }
    case 'equip-port': toast(equipPort(allPorts().find(P => P.depotId === id), btn.dataset.cat) || 'Équipement lancé'); break; // lot V4-L1
    case 'expand-port': toast(expandPort(allPorts().find(P => P.depotId === id), btn.dataset.kind) || 'Quai lancé'); break; // lot V4-L1
    case 'sign-accord': toast(signTradeAccord(btn.dataset.id) || 'Accord de commerce signé'); break; // lot V4-T1
    case 'build-post': toast(buildPost(btn.dataset.id) || 'Poste juxtaposé lancé'); break;
    case 'expand-post': toast(expandPost(btn.dataset.id) || 'Agrandissement du poste lancé'); break;
    case 'expand-warehouse': toast(expandWarehouse(depotById(id)) || 'Agrandissement de l’entrepôt lancé'); break;
    case 'back': ui.project = null; ui.bureau = 'construction'; break;
    case 'prepare': {
      const t = btn.dataset.type, at = btn.dataset.x !== undefined ? cellAt(Number(btn.dataset.x), Number(btn.dataset.y)) : null;
      if (t !== 'road' && !at) { openBuild(t); break; } // sans case : la vue « Lancer un projet », la carte et le projet déjà choisi (27 décembre 2026)
      const p = createProject(t);
      if (at && t !== 'road' && !siteError(PROJECTS[t], at)) { p.x = at.x; p.y = at.y; const n = Math.max(1, Number(btn.dataset.n) || 1); p.order = [{ x: at.x, y: at.y, qty: Math.min(n, Math.max(1, orderCap(t, at).max)) }]; placeStone(p); orderRoadSync(p); }
      ui.cardOpen = null; ui.project = p.id;
      break;
    }
    case 'bd-type': ui.bdType = btn.dataset.type || null; ui.bdN = 1; break;
    case 'bd-cell': ui.bdCell = btn.dataset.x === '' ? null : `${btn.dataset.x},${btn.dataset.y}`; ui.bdN = 1; if (ui.bdCell && !ui.bdType) ui.catalogFilter = 'here'; break;
    case 'bd-n': ui.bdN = Number(btn.dataset.n) || 1; break;
    // Objectifs annuels : l'écran du 1er octobre
    case 'plan-page': if (state.planning) { computePlanSteps(state.planning); state.planning.page = clamp(Number(btn.dataset.page), 0, PLAN_PAGES.length - 1); } refreshPlanDialog(); document.getElementById('planDialog').scrollTop = 0; return;
    case 'obj-tab': ui.objTab = btn.dataset.k; ui.objSel = null; ui.objPage = undefined; refreshPlanDialog(); return;
    case 'obj-sel': ui.objSel = id; refreshPlanDialog(); return;
    case 'obj-page': ui.objPage = Number(btn.dataset.n) || 0; refreshPlanDialog(); return;
    case 'plan-obj': { const err = planToggleObjective(id); if (err) toast(err); refreshPlanDialog(); return; }
    case 'plan-step': planToggleStep(id, btn.dataset.key); refreshPlanDialog(); return;
    case 'plan-add': { const v = document.getElementById('planAdd')?.value, err = v ? planAddObjective(v) : null; if (err) toast(err); else if (v) { const o = state.planning.objectives.find(x => x.key === v && x.keep); if (o) { ui.objTab = objTab(o); ui.objSel = o.id; ui.objPage = undefined; } } refreshPlanDialog(); return; }
    case 'call-accept': { const err = entCallAccept(btn.dataset.t); toast(err || 'Crédit accordé, les chantiers partent'); break; }
    case 'defense-name': { const err = defenseName(btn.dataset.corps, Number(btn.dataset.i)); toast(err || 'Commandant nommé'); break; }
    case 'page-build': { const c = cellAt(Number(btn.dataset.x), Number(btn.dataset.y)), d = affBuild(btn.dataset.type, 1, { near: [c], on: true, text: '' }), err = d ? d.run() : 'Ce lieu n’est plus libre.'; toast(typeof err === 'string' ? err : `${PROJECTS[btn.dataset.type].name} : chantier lancé`); break; } // bâtir depuis une page (école, prison)
    case 'defense-unit': ui.defUnit = ui.defUnit === btn.dataset.key ? null : btn.dataset.key; break;
    case 'defense-rank': defenseMoveRank(btn.dataset.rank, Number(btn.dataset.dir) || 0); break;
    case 'plan-move': planMove(btn.dataset.key, Number(btn.dataset.dir) || -1); refreshPlanDialog(); return;
    case 'water-cap': state.waterCap = Number(btn.dataset.v); for (const w of waterCos()) waterPrice(w); progMemo.k = ''; recordChoice('Travaux publics', 'prix plafonné de l’eau', priceTxt(state.waterCap)); break;
    case 'water-see': ui.waterCo = Number(btn.dataset.id); break;
    case 'lot-size': state.lotSize = btn.dataset.k; recordChoice('Travaux publics', 'taille d’un lot', lotSize().name); break;
    case 'lot-see': { const r = tenderBook().list.find(x => x.id === id); if (!r) break; ui.lotSel = { id, i: Number(btn.dataset.lot) }; ui.lotY = r.y; ui.lotQ = r.q; const X = tenderBook().list.filter(x => x.y === r.y && x.q === r.q).flatMap(x => x.lots.map(l => [x.id, l.i])); ui.lotPage = Math.floor(Math.max(0, X.findIndex(x => x[0] === id && x[1] === ui.lotSel.i)) / LOT_ROWS); ui.project = null; ui.bureau = 'works'; ui.portfolio = ui.portfolio || {}; if (ministryShown('works')) ui.portfolio.works = 'works'; ui.secs.works = 'Entreprises'; ui.subs = ui.subs || {}; ui.subs['works|Entreprises'] = 'Archives'; break; }
    case 'lot-when': ui.lotY = Number(btn.dataset.y); ui.lotQ = Number(btn.dataset.q) || 0; ui.lotSel = null; ui.lotPage = 0; break;
    case 'lot-page': ui.lotPage = (ui.lotPage || 0) + Number(btn.dataset.d); ui.lotSel = null; break;
    case 'works-firm': ui.worksFirm = btn.dataset.id; if (btn.dataset.go) { ui.bureau = 'works'; ui.secs.works = 'Entreprises'; ui.subs = ui.subs || {}; ui.subs['works|Entreprises'] = 'Entreprises de travaux'; } break;
    case 'chain-kind': ui.chainK = btn.dataset.k; ui.chainId = null; break; // Économie, Filières
    case 'chain-pick': ui.chainId = btn.dataset.id; break;
    case 'incent-dir': ui.incD = btn.dataset.id; break;
    case 'need-go': Object.assign(ui.mission, { price: 0, factor: 0 }, JSON.parse(btn.dataset.md), { country: btn.dataset.c }); ui.bureau = 'foreign'; ui.secs.foreign = 'Missions'; ui.subs = ui.subs || {}; ui.subs['foreign|Missions'] = 'Préparer une mission'; break; // Nos besoins : la mission est déjà remplie
    case 'prog-see': ui.progSee = ui.progSee === btn.dataset.k ? null : btn.dataset.k; break;
    case 'way-found': { const e = wayFound(1); if (e) toast(e); break; }
    case 'way-see': ui.wayWork = btn.dataset.k; break;
    case 'way-sign': { const e = waySign(btn.dataset.k, btn.dataset.f || null); if (e) toast(e); break; }
    case 'way-level': { const a = riverAgency(); if (a) { a.level = Number(btn.dataset.v); recordChoice('Transports', 'entretien du fleuve payé par l’État', `${fmtP(a.level * 100)} %`); } break; }
    case 'river-fund': if (state.stf) { if (RIVER.capital > spendableCapital()) toast(NO_CAPITAL); else { state.treasury -= RIVER.capital; state.stf.cash += RIVER.capital; state.stf.capital += RIVER.capital; addLog(`Le Trésor apporte ${fmt(RIVER.capital)} de capital à la ${RIVER.name}.`); toast('Capital versé'); } } break;
    case 'chain-go': ui.chainK = btn.dataset.k; ui.chainId = btn.dataset.id; ui.bureau = 'economy'; ui.secs.economy = 'Filières'; ui.subs = ui.subs || {}; ui.subs['economy|Filières'] = 'Filières'; break;
    case 'sell-go': Object.assign(ui.mission, { country: btn.dataset.c, kind: 'sell', good: btn.dataset.good, monthly: Number(btn.dataset.n) || 1, price: 0, factor: 0 }); ui.bureau = 'foreign'; ui.secs.foreign = 'Missions'; ui.subs = ui.subs || {}; ui.subs['foreign|Missions'] = 'Préparer une mission'; break; // Produits : partir vendre
    case 'incent-go': ui.incD = (INCENT_DIRS().find(d => d.sites.includes(btn.dataset.t)) || {}).id; ui.subs = ui.subs || {}; ui.subs['economy|Filières'] = 'Incitations'; break;
    case 'incent-set': { const err = incentSet(btn.dataset.t, btn.dataset.k); toast(err || `${INCENT.tools[btn.dataset.k].name} : accordée`); break; }
    case 'incent-stop': { const err = incentStop(btn.dataset.t, btn.dataset.k); toast(err || 'Mesure arrêtée'); break; }
    case 'bloc-go': ui.bloc = { ...(ui.bloc || {}), type: btn.dataset.t, at: null }; ui.project = null; ui.bureau = 'economy'; ui.secs.economy = 'Filières'; ui.subs = ui.subs || {}; ui.subs['economy|Filières'] = 'Lots en concession'; break;
    case 'bloc-see': ui.blocId = Number(btn.dataset.id); break;
    case 'bloc-open': { const c = state.cells[Number(btn.dataset.c)], F = ui.bloc, err = blocOpen({ ...F, x: c.x, y: c.y, n: clamp(F.n, 1, blocMax(F.type, c)) }); toast(err || 'Lot mis sur le marché'); break; }
    case 'bloc-sign': { const err = blocSign(Number(btn.dataset.id), Number(btn.dataset.i)); toast(err || 'Concession signée'); break; }
    case 'award-rule': setAward(btn.dataset.who, btn.dataset.k); recordChoice('Travaux publics', `règle d’attribution, ${BTP.award.clients[btn.dataset.who].toLowerCase()}`, BTP.award.modes[btn.dataset.k].name); break;
    case 'lot-sign': { const e = lotSign(id, Number(btn.dataset.lot), btn.dataset.key); toast(e || 'Marché signé'); if (!e) { recordChoice('Travaux publics', 'marché signé', (tenderBook().list.find(x => x.id === id) || {}).name || ''); affMemo = null; } break; }
    case 'office-max': { const a = worksOffice(); if (a) officeSetMax(a.maxT + Number(btn.dataset.d)); break; }
    case 'works-cell': state.worksCellsSet = true; setCells(btn.dataset.region, worksCells(btn.dataset.region) + Number(btn.dataset.d)); recordChoice('Travaux publics', `cellules de marchés publics, ${PROG.regions[btn.dataset.region]} : ${fmt(worksCells(btn.dataset.region))}`); break;
    case 'agency-see': ui.agency = Number(btn.dataset.id); ui.progSee = null; if (ui.bureau !== 'economy') { ui.bureau = 'economy'; ui.portfolio = ui.portfolio || {}; if (ministryShown('economy')) ui.portfolio.economy = 'economy'; ui.secs.economy = 'Programmes'; } break;
    case 'office-build': toast(officeBuild(Number(btn.dataset.x), Number(btn.dataset.y)) || 'Maisons commandées'); break;
    case 'pact-sign': { const d = btn.dataset; toast(pactSign(d.b, d.g, d.s) || 'Pacte signé'); break; }
    case 'pact-stake': { const d = btn.dataset; toast(pactSignStake(d.b, d.g, d.s) || 'Pacte signé, parts prises'); break; }
    case 'pact-end': toast(pactEnd(id) || 'Le préavis court'); break;
    case 'office-buy': toast(officeBuy(id) || 'Société achetée par l’Office'); break;
    case 'office-fund': toast(officeFund(Number(btn.dataset.v)) || 'Somme versée à l’office'); break;
    case 'session-pay': sessionPay(btn.dataset.key, btn.dataset.on === '1'); refreshPlanDialog(); return;
    case 'session-group': ui.sessGroup = btn.dataset.k || null; refreshPlanDialog(); document.getElementById('planDialog').scrollTop = 0; return;
    case 'session-ok': groupOk(btn.dataset.k || null); if (btn.dataset.k) ui.sessGroup = null; refreshPlanDialog(); return;
    case 'secretary-hire': toast(secHire(btn.dataset.k) || 'Secrétariat ouvert'); break;
    case 'secretary-set': toast(setSecretary(btn.dataset.k, btn.dataset.m) || 'Secrétaire nommé'); break;
    case 'session-follow-page': if (state.planning) sessionFollow(state.planning); refreshPlanDialog(); return;
    case 'session-follow': if (state.planning) { sessionFollow(state.planning); groupOk(null); const err = validatePlanning(); toast(err || 'Budget arrêté, selon l’avis des Finances'); } break;
    case 'session-open': if (state.planning) { state.planning.show = true; state.planning.later = false; state.planning.page = 2; } break;
    case 'props-open': if (state.planning) { state.planning.show = true; state.planning.later = false; state.planning.page = 1; ui.propK = null; ui.propStep = undefined; } break;
    case 'prop-open': case 'prop-step': case 'prop-page': case 'prop-pick': case 'prop-prog': case 'prop-row': case 'prop-ok': { const d = btn.dataset, D = document.getElementById('planDialog'), a = d.action;
      if (a === 'prop-open') { ui.propK = d.k; ui.propStep = undefined; ui.propPage = 0; } else if (a === 'prop-step') { ui.propStep = Number(d.n); ui.propPage = 0; } else if (a === 'prop-page') ui.propPage = Number(d.n);
      else if (a === 'prop-pick') propsPick(d.k, d.q, Number(d.i)); else if (a === 'prop-prog') propsProg(d.p, d.st); else if (a === 'prop-row') propsToggle(d.keys ? d.keys.split('~') : [], d.on === '1', d.line || null);
      else { propsOk(d.k); ui.propK = null; ui.propStep = undefined; ui.propPage = 0; if (state.planning && !propsLeft(state.planning).length) state.planning.page = 2; }
      const y = D.scrollTop; refreshPlanDialog(); D.scrollTop = ['prop-pick', 'prop-prog', 'prop-row'].includes(a) ? y : 0; return; }
    case 'bilans-open': if (state.planning) { state.planning.show = true; state.planning.later = false; state.planning.page = 0; ui.bilTwo = false; ui.bilK = null; } break;
    case 'bilan-open': case 'bilan-page': { if (btn.dataset.k) { ui.bilK = btn.dataset.k; ui.bilTwo = false; } else ui.bilTwo = !!btn.dataset.two; const D = document.getElementById('planDialog'); if (D && D.open) { refreshPlanDialog(); D.scrollTop = 0; return; } break; }
    case 'bilan-read': { const pl = state.planning; if (!pl) break; bilanRead(pl.year, btn.dataset.k); const next = bilanLeft(pl.year)[0]; ui.bilTwo = false; ui.bilK = next || null; if (!next) pl.page = 1; refreshPlanDialog(); document.getElementById('planDialog').scrollTop = 0; return; }
    case 'plan-later': if (state.planning) { state.planning.show = false; state.planning.later = true; } document.getElementById('planDialog').close(); toast('La session reste au parapheur'); break;
    case 'plan-ok': { const W = state.planning ? groupsLeft(state.planning) : []; if (W.length) { toast(`Reste à valider : ${affList(W.map(k => SECRETARIES[k].name))}.`); return; } const err = validatePlanning(); if (err) { toast(err); return; } document.getElementById('planDialog').close(); toast(err || 'Programme arrêté : inscrit au registre'); break; }
    case 'priv-by': ui.privBy = btn.dataset.by; break; // chantiers privés : la répartition par secteur, case ou propriétaire
    case 'proj-unfilter': ui.projFilter = ''; break;
    case 'catalog-filter': ui.catalogFilter = btn.dataset.filter; break;
    case 'card-open': ui.cardOpen = btn.dataset.card; break;
    case 'card-close': ui.cardOpen = null; break;
    case 'wh-cat': ui.whCat = btn.dataset.cat; break;
    case 'pick-site': return startPick({ kind: 'site', projectId: id, line: btn.dataset.line !== undefined ? Number(btn.dataset.line) : 0 });
    case 'order-add': return startPick({ kind: 'site', projectId: id, line: 'new' }); // une case de plus au bon de commande
    case 'order-remove': { const p = projectById(id), L = orderLines(p); if (L.length > 1) L.splice(Number(btn.dataset.line), 1); orderSync(p); placeStone(p); orderRoadSync(p); break; }
    case 'order-road': { const p = projectById(id); toast(orderRoadAdd(p, orderLines(p)[Number(btn.dataset.line)]) || 'Piste tracée sur le bon'); break; }
    case 'order-road-off': state.projects = state.projects.filter(p => p.id !== id); break;
    case 'pick-road-end': return startPick({ kind: 'roadEnd', projectId: id });
    case 'pick-road-via': return startPick({ kind: 'roadVia', projectId: id, line: btn.dataset.line });
    case 'road-via-remove': { const p = projectById(id); if (p && p.via) { p.via.splice(Number(btn.dataset.line), 1); planRoad(p); } break; }
    case 'pick-road-start': return startPick({ kind: 'roadStart', projectId: id });
    case 'launch': {
      const p = projectById(id);
      if (p.status === 'draft' && p.type !== 'road') { // bon de commande : un chantier par unité, ligne par ligne (lot R2d)
        const r = launchOrder(p), lost = r.fails.length ? ` ${r.fails.length > 1 ? 'Refusés' : 'Refusé'} : ${r.fails.join(' ; ')}.` : '';
        if (r.fails.length) addLog(`Commande de ${p.name} : ${fmt(r.done)} chantier${r.done > 1 ? 's' : ''} parti${r.done > 1 ? 's' : ''}.${lost}`);
        if (!r.done) toast(`Aucun chantier n’a pu partir.${lost}`);
        else if (r.done === 1 && !r.fails.length) toast(p.status === 'active' ? 'Chantier lancé' : 'Chantier commandé : en file d’attente aux Travaux publics');
        else { toast(`${fmt(r.done)} chantiers commandés, dans la file d’attente des Travaux publics.${lost}`); ui.project = null; ui.bureau = 'construction'; }
        break;
      }
      const err = launchProject(p); toast(err || (p.status === 'active' ? 'Chantier lancé' : 'Chantier commandé : en file d’attente aux Travaux publics')); break;
    }
    case 'prio-up': case 'prio-down': { const err = moveInQueue(projectById(id), btn.dataset.action === 'prio-up' ? -1 : 1, btn.dataset.action === 'prio-up' && !!ev && (ev.shiftKey || ev.ctrlKey)); if (err) toast(err); break; }
    case 'corps-dismiss': toast(dismissCorps() || 'Personnel de chantier renvoyé'); break;
    case 'corps-recall': toast(recallCorps() || 'Personnel de chantier rappelé'); break;
    case 'license': { const err = parapheurDecide('license', id, licenseShareOf(btn)); toast(err || 'Décision notée'); break; }
    case 'ent-link': { toggleEntLink(btn.dataset.type, btn.dataset.kind); const d = document.getElementById('capDialog'); if (d && d.open) openCapDialog(btn.dataset.kind === 'opex' ? 'entOpex' : 'entCapex'); break; }
    // Finances : mois ou années, cartes des plafonds, fenêtre d'un plafond, rallonge, pause d'un ministère
    case 'fin-per': ui.finPer = btn.dataset.k; break;
    case 'tres-move': { const v = id => document.getElementById(id).value, e = tresMove(v('tresFrom'), v('tresTo'), Number(String(v('tresSum')).replace(/\s/g, '')) || 0); toast(e || 'Virement fait'); break; }
    case 'conc-call': toast(concCall() || 'Appel ouvert'); break;
    case 'tres-own': state.tres.share = tresLastShare(); recordChoice('Finances', 'partage des recettes', 'réglé à la main'); break;
    case 'tres-auto': state.tres.share = null; recordChoice('Finances', 'partage des recettes', 'selon les besoins'); break;
    case 'eco-set': if (['pxR', 'pxP', 'gdpView', 'costFam', 'costGood', 'dutyFam', 'rsEnt', 'coDist', 'shEnt', 'shKind', 'shPct', 'accCmp', 'frOpen', 'serStep', 'exGood', 'exBuyer', 'tradeDistrict', 'priceGood', 'trPort', 'stDist', 'roadSel', 'hsDist', 'polFam', 'bookMonth', 'bookKind', 'bookLong', 'firmTab', 'yearSee', 'caseSee', 'defNote', 'planT', 'planHow', 'holdSee', 'callSee', 'founderSee', 'votesSee', 'stakeSee', 'famT', 'prodGood', 'prodTab', 'pvTab', 'pvType', 'needK', 'tbYear', 'tbDir', 'tbGood'].includes(btn.dataset.k)) ui[btn.dataset.k] = btn.dataset.v; break; // pages de l'Économie : la vue, la famille, le bien choisis
    case 'book-pick': ui.bookMonth = btn.dataset.m; ui.bookKind = btn.dataset.k; break;
    case 'hold-act': holdAction(btn); break; // participations de l'État (ui_participations.js)
    case 'cap-page': ui.capPage = Math.max(0, Number(btn.dataset.page) || 0); break;
    case 'cap-open': openCapDialog(btn.dataset.k); return;
    case 'cap-close': document.getElementById('capDialog').close(); return;
    case 'cap-set': { const k = btn.dataset.k, v = Number(document.getElementById('capRange').value), err = setBudgetLimit(k, v); toast(err || `Limite : ${fmt(Math.round(budgetLimit(k)))}`); if (!err) { recordChoice('Finances', `limite, ${BUDGET_LINES[k].name.toLowerCase()}`, fmt(Math.round(budgetLimit(k)))); document.getElementById('capDialog').close(); } break; }
    case 'cap-more': { const v = Math.round(Number(document.getElementById('capMore').value) || 0); if (!(v >= 100)) { toast('Demandez au moins 100.'); return; } state.moreAsk = { k: btn.dataset.k, amount: v, day: state.day }; affairsWeek(); document.getElementById('capDialog').close(); paraOpen(); { const p = parapheurQueue().find(x => x.key && String(x.key).includes('extra:') && String(x.key).endsWith(btn.dataset.k)); if (p) { ui.paraKey = p.key; render(); } } return; }
    case 'min-pause': { const m = btn.dataset.id, err = pauseMinistry(m); toast(err || `${bureauName(m)} : un mois de pause`); if (!err) recordChoice('Finances', `pause, ministère ${duMinistere(m)}`, 'investissements arrêtés un mois'); break; }
    case 'min-resume': resumeMinistry(btn.dataset.id); toast(`${bureauName(btn.dataset.id)} : les chantiers reprennent`); break;
    case 'road-work': toast(startRoadWork(id, btn.dataset.work) || 'Travaux commandés'); break; // inventaire des voies (ui_secretariats.js)
    case 'atelier-priority': { const k = +btn.dataset.k; state.atelierPriority = k || 0; state.atelierUntil = k ? state.day + ATELIERS.orderDays : 0; toast(k ? `Pendant six mois : ${lowerFirst(ATELIERS.priorities[k])} d’abord` : 'L’ordre est levé'); break; }
    case 'founder-see': ui.founderSee = btn.dataset.id; ui.bureau = 'industry'; ui.secs.industry = 'Ateliers et Chantiers'; (ui.subs = ui.subs || {})['industry|Ateliers et Chantiers'] = 'Fondateurs'; break;
    case 'transport-decree': { const k = +btn.dataset.k; state.transportDecree = k || null; toast(k ? `Ordre public : ${TRANSPORT_CLASSES[k].toLowerCase()} d’abord` : 'Pas d’ordre public de priorité'); break; }
    case 'recapitalize-ent': { const err = recapitalizeEnt(btn.dataset.type, !!btn.dataset.loan); toast(err || (btn.dataset.loan ? 'Argent prêté' : 'Entreprise recapitalisée')); break; }
    case 'cancel-project': state.projects = state.projects.filter(p => p.id !== id && !(p.forOrder === id && p.status === 'draft')); ui.project = null; ui.bureau = 'works'; ui.tab = 2; break;
    case 'dossier-accept': { const err = parapheurDecide('dossier', id, 'accept'); if (err) toast(err); break; }
    case 'dossier-postpone': parapheurDecide('dossier', id, 'postpone'); break;
    case 'region-map': { const err = startRegion(btn.dataset.r); toast(err || 'Mission en route'); break; }
    case 'region-recall': { const err = recallTeam(btn.dataset.r); toast(err || 'Équipe rappelée'); break; }
    case 'grant-propose': { const err = grantPropose(state.cells[Number(btn.dataset.c)], Number((document.getElementById('grN') || {}).value)); toast(err || 'Niveaux mis en concession'); break; }
    case 'grant-withdraw': { const err = grantWithdraw(Number(btn.dataset.id)); toast(err || 'Offre retirée'); break; }
    case 'crew-hire': { const err = crewHire(btn.dataset.id); toast(err || 'Équipe embauchée'); break; }
    case 'dossier-refuse': parapheurDecide('dossier', id, 'refuse'); break;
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
    case 'pick-mission': Object.assign(ui.mission, { country: btn.dataset.country, price: 0, factor: 0 }); break;
    case 'mission-kind': Object.assign(ui.mission, { kind: btn.dataset.k, price: 0, factor: 0 }); break;
    case 'staff-sign': { const o = staffAsks().find(x => x.id === id); if (o) toast(staffSign(o) || 'Contrat signé'); break; }
    case 'staff-no': state.staffAsks = staffAsks().filter(x => x.id !== id); break;
    case 'gov-mission': toast(launchMission(btn.dataset.country, { kind: 'explore' }) || 'Mission partie'); break;
    case 'launch-mission': {
      const md = ui.mission;
      const mandate = md.kind === 'explore' ? { kind: 'explore' } : md.kind === 'study' ? { kind: 'study' } : md.kind === 'staff' ? { kind: 'staff', q: md.staffQ, n: md.staffN, pay: md.staffPay, years: md.staffYears } : md.kind === 'transit' ? { kind: 'transit' } : md.kind === 'agreement' ? { kind: 'agreement' } : md.kind === 'credit' ? { kind: 'credit', amount: md.amount || 20000 } : md.kind === 'sell'
        ? { kind: 'sell', good: md.good, monthly: Math.max(1, md.monthly), price: md.price || Math.round(exportPrice(md.good, md.country)) }
        : { kind: 'buy', good: md.good, monthly: Math.max(1, md.monthly), price: md.factor || missionFactor(md) };
      toast(launchMission(md.country, mandate) || 'Mission partie');
      break;
    }
    case 'seek-buyers': toast(seekBuyers(btn.dataset.good)); break;
    case 'bourse-central': ui.bourseCentrale = btn.dataset.key; break; // lot V4A-1c : fiche d'une centrale
    case 'bourse-good': ui.bourseKey = btn.dataset.key; ui.bourseGood = btn.dataset.good || null; break; // lot V4A-1a : page Bourse
    case 'ext-prices': ui.extPrices = btn.dataset.n === '1'; break; // les prix du dehors : les familles, ou les ateliers
    case 'ext-go': ui.extC = btn.dataset.c; { const p = btn.dataset.page, d = btn.dataset.dir || 'Les pays'; ui.project = null; ui.enterprise = null; ui.cellView = null; ui.bureau = 'foreign'; ui.secs.foreign = d; ui.subs = ui.subs || {}; ui.subs['foreign|' + d] = p; } break; // Relations extérieures : un pays, un poste (ui_exterieur.js)
    case 'fam-go': ui.famT = btn.dataset.v; ui.secs.economy = 'Ménages'; ui.subs = ui.subs || {}; ui.subs['economy|Ménages'] = 'Panier d’une famille'; break; // le panier d'une sorte de famille
    case 'army-buy': toast(armyBuy(Number(btn.dataset.n), btn.dataset.c) || 'Fusils commandés'); break;
    case 'army-mob': { const k = Number(btn.dataset.k); if (k && !confirm('Appeler ces hommes sous les drapeaux ? Ils quitteront leur travail, et les voisins le sauront.')) break; toast(armyMobilise(k) || (k ? 'L’ordre est parti' : 'Ils rentrent chez eux')); break; }
    case 'emb-open': toast(embOpen(btn.dataset.c) || 'Le délégué est en route'); break;
    case 'emb-seg': toast(embSeg(id, btn.dataset.k, !!btn.dataset.on) || (btn.dataset.on ? 'Service ouvert' : 'Service fermé')); break;
    case 'emb-up': toast(embUpgrade(id) || 'L’ambassade est ouverte'); break;
    case 'emb-close': toast(embClose(id) || 'Le poste ferme'); break;
    case 'emb-recall': toast(embRecall(id) || 'Un autre délégué prend sa place'); break;
    case 'emb-plead': toast(embPlead(id) || 'Notre cause est plaidée'); break;
    case 'emb-ask': { const p = openEmbs().find(x => x.id === id), k = p && embAsks(p).find(x => x[0] === btn.dataset.k); toast(k ? embAsk(id, k[2]) || 'La question part' : 'Ce poste ne peut pas la poser.'); break; }
    case 'guest-yes': toast(guestAnswer(btn.dataset.c, true) || 'Son comptoir ouvre'); break;
    case 'guest-no': toast(guestAnswer(btn.dataset.c, false) || 'Demande refusée'); break;
    case 'guest-out': toast(guestLeave(btn.dataset.c) || 'Son comptoir ferme'); break;
    case 'accept-offer': toast(parapheurDecide('offer', id, 'accept') || 'Offre acceptée'); break;
    case 'reject-offer': parapheurDecide('offer', id, 'refuse'); break;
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
      if (btn.dataset.tree) setTimeout(() => { const el = document.querySelector('[data-tree-row="' + btn.dataset.tree + '"]'); if (el) el.scrollIntoView({ block: 'start' }); }, 60); // le lien d'un timbre mène à l'autre arbre
      break;
    }
    case 'gdp-view': ui.gdpView = btn.dataset.view; break;
    case 'gdp-type': ui.gdpOpen = ui.gdpOpen === btn.dataset.type ? null : btn.dataset.type; ui.gdpOpenProd = null; break;
    case 'gdp-prod': ui.gdpOpenProd = ui.gdpOpenProd === btn.dataset.key ? null : btn.dataset.key; break;
    case 'emp-open': ui.empOpen = ui.empOpen === btn.dataset.key ? null : btn.dataset.key; break;
    case 'acc-open': ui.accOpen = ui.accOpen === btn.dataset.key ? null : btn.dataset.key; break; // une seule société dépliée
    case 'acc-year': ui.accYear = Number(btn.dataset.year); break;
    case 'cost-fam': ui.costOpen = ui.costOpen === btn.dataset.key ? null : btn.dataset.key; break;
    case 'chain-good': ui.chainGood = ui.chainGood === btn.dataset.key ? null : btn.dataset.key; break;
    case 'cost-good': ui.costGood = ui.costGood === btn.dataset.key ? null : btn.dataset.key; break;
    case 'report-year': ui.reportYear = Number(btn.dataset.year); break; // un seul type déplié ; un second clic le referme
    case 'para-open': paraOpen(); if (btn.dataset.key) { ui.paraKey = btn.dataset.key; render(); } return;
    case 'para-close': paraClose(); return;
    case 'para-nav': paraNav(Number(btn.dataset.dir)); return;
    case 'para-tab': ui.paraTab = btn.dataset.tab; ui.paraKey = null; ui.paraIdx = 0; return render();
    case 'inspect-open': case 'inspect-close': case 'labour-open': case 'labour-close': {
      const [what, how] = btn.dataset.action.split('-'), open = how === 'open', err = what === 'inspect' ? inspectOffice(open) : labourToggle(btn.dataset.d, open), name = what === 'inspect' ? 'inspection générale' : 'inspection du travail';
      toast(err || `L’${name} ${open ? 'est ouverte' : 'est fermée'}`); if (!err) recordChoice('Justice', `${name} : ${open ? 'ouverte' : 'fermée'}`); render(); break;
    }
    case 'refugee-open': case 'refugee-close': { const open = btn.dataset.action === 'refugee-open', err = officeToggle(open); toast(err || `L’office des étrangers ${open ? 'est ouvert' : 'est fermé'}`); if (!err) recordChoice('Intérieur', `office des étrangers : ${open ? 'ouvert' : 'fermé'}`); render(); break; }
    case 'refugee-way': { refugeeChoose(btn.dataset.way); recordChoice('Intérieur', `réfugiés : ${REFUGEES.ways[btn.dataset.way]}`); toast('C’est noté pour cette année'); render(); break; }
    case 'house-invite': case 'house-leave': { const c = btn.dataset.c, on = btn.dataset.action === 'house-invite'; let err = null;
      if (on) err = houseWelcome(c); else { const was = houseOf(c) && houseOf(c).status; houseLeave(c, 'vous l’avez renvoyée'); if (was === 'open') changeRelation(c, -HOUSES.leaveRelation); }
      toast(err || (on ? 'La maison arrive dans deux mois' : 'La maison plie bagage')); if (!err) recordChoice('Relations extérieures', `${houseName(c)} : ${on ? 'invitée' : 'renvoyée'}`); render(); break; }
    case 'house-bar': { const err = houseBar(btn.dataset.c, btn.dataset.side, btn.dataset.good); toast(err || 'C’est noté'); if (!err) recordChoice('Commerce', `${houseName(btn.dataset.c)}, ${GOODS[btn.dataset.good].name.toLowerCase()} : ${(btn.dataset.side === 'in' ? houseOf(btn.dataset.c).noIn : houseOf(btn.dataset.c).noOut)[btn.dataset.good] ? 'fermé' : 'rouvert'}`); render(); break; }
    case 'canal-ask': { const K = canalForm, P = K.good && buyerSearchPlan(K.good), err = canalAsk(K.c, K.kind === 'credit' ? { kind: 'credit', amount: K.amount } : K.kind === 'agreement' ? { kind: 'agreement' } : { kind: 'sell', good: K.good, monthly: Math.max(1, Math.round((P && P.monthly) || 1)), price: Math.round(houseOutPrice(K.c, K.good) * 1.1) });
      toast(err || 'La question est partie'); if (!err) recordChoice('Relations extérieures', `canal discret vers ${MARKETS[K.c].name}`); render(); break; }
    case 'coop-ask': { const err = coopAsk(btn.dataset.c, btn.dataset.p); toast(err || 'L’envoyé part cette semaine'); if (!err) recordChoice('Instruction publique', `demander des professeurs à ${MARKETS[btn.dataset.c].name}`, SCHOOL.coop.pay[btn.dataset.p].name.toLowerCase()); break; }
    case 'ward-set': { const [x, y] = btn.dataset.id.split(',').map(Number), o = hospitals().find(h => h.x === x && h.y === y), err = setWard(o, btn.dataset.k, !!btn.dataset.on); toast(err || (btn.dataset.on ? 'Le service ouvre' : 'Le service ferme')); render(); break; }
    case 'quinine-policy': medState().quinine.policy = btn.dataset.v === 'all' ? 'all' : 'sick'; toast('Noté : à partir du mois prochain'); render(); break;
    case 'quinine-auto': { const Q = medState().quinine; Q.auto = !Q.auto; toast(Q.auto ? 'La commande automatique reprend' : 'La commande automatique est arrêtée'); render(); break; }
    case 'quinine-order': { const err = quinineOrder(true); toast(err || 'Commande passée à Bahari'); render(); break; }
    case 'med-step': { const err = medStepStart(btn.dataset.k); toast(err || 'Les équipes partent en formation'); if (!err) recordChoice('Santé', MED_STEPS[btn.dataset.k].name.toLowerCase()); render(); break; }
    case 'abroad-send': { const err = abroadSend(btn.dataset.c); toast(err || 'Il part cette semaine'); if (!err) recordChoice('Instruction publique', `un technicien part étudier à ${MARKETS[btn.dataset.c].name}`); render(); break; }
    case 'camp-empty': { const o = refugeeCamps().find(o => o.x === Number(btn.dataset.x) && o.y === Number(btn.dataset.y)), err = o ? campEmpty(o, btn.dataset.way) : 'Ce camp n’existe plus.'; toast(err || 'Les familles sont en route'); if (!err) recordChoice('Intérieur', `camp de réfugiés vidé vers ${btn.dataset.way === 'terres' ? 'des terres' : 'les districts'}`); render(); break; }
    case 'para-choose': case 'para-order': case 'para-later': case 'para-file': case 'para-counter': case 'para-reread': paraAction(btn); break;
    case 'para-read': parapheurRead(btn.dataset.key); break; // lot BV4-5 : « Lu » classe une note ou une échéance du Mandat
    case 'conc-decide': { // lot BV4-5 : les concessions du mois, une à une ou toutes d'un coup
      const ids = btn.dataset.id === 'all' ? concessionsDue().map(d => d.id) : [id], r = parapheurDecideConcessions(ids, btn.dataset.choice);
      const n = r.n, word = btn.dataset.choice === 'accept' ? 'accordée' : 'refusée';
      toast(r.errs.length ? r.errs[0] : n ? `${fmt(n)} concession${n > 1 ? 's' : ''} ${word}${n > 1 ? 's' : ''}` : 'Aucune demande à régler');
      break;
    }
    case 'arch-open': ui.archNo = Number(btn.dataset.no); break;
    case 'dec-period': ui.decYear = Number(btn.dataset.year); ui.decQ = Number(btn.dataset.q); ui.archNo = null; break;
    case 'counter-open': ui.counter = ui.counter === id ? null : id; break;
    case 'research-start': { const k = btn.dataset.tech, c = rsChoice(k); toast(startProgram(k, Number(btn.dataset.teams || c.teams), btn.dataset.pace || c.pace) || 'Programme lancé'); break; }
    case 'research-pick': { const k = btn.dataset.tech; (ui.rs = ui.rs || {})[k] = { teams: Number(btn.dataset.teams), pace: btn.dataset.pace }; break; }
    case 'counter-close': ui.counter = null; break;
    case 'send-counter': { const o = state.offers.find(x => x.id === id); if (o) { const msg = counterOffer(id, readCounterForm(o)); toast(msg); if (o.pending || !state.offers.includes(o) || o.locked) ui.counter = null; } break; }
    case 'reserve-add': { const g = document.getElementById('reserveAddSel')?.value; if (g && RESERVE_GOODS.includes(g)) { reserveGood(g); toast(`${GOODS[g].name} ajouté à la réserve : réglez sa cible et bâtissez son entrepôt.`); } break; }
    case 'reserve-release': { const g = btn.dataset.good, q = Number(document.getElementById('reserveRel_' + g)?.value) || 0, err = reserveManualRelease(g, q); toast(err || `Débloqué : ${qtyLabel(g, q)} de ${GOODS[g].name.toLowerCase()}.`); break; }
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
    if (!p.plan.length) { const why = p.linked ? roadWhy(p) : 'Aucun tracé possible jusqu’à cette case (même case, ou inaccessible à pied).'; p[key] = was; planRoad(p); return toast(why); }
    cancelPick();
  } else if (pick && pick.kind === 'roadVia') { // une case relais du tracé (nouvelle ou remplacée)
    const p = projectById(pick.projectId);
    if (!isLandCell(c)) return toast('Une route se trace à terre.');
    const via = (p.via || []).slice(), i = pick.line === 'new' ? via.length : Number(pick.line);
    via[i] = { x: c.x, y: c.y };
    const was = p.via; p.via = via; planRoad(p);
    if (!p.plan.length) { const why = p.linked ? roadWhy(p) : 'Aucun tracé possible par cette case.'; p.via = was; planRoad(p); return toast(why); }
    cancelPick();
  } else if (pick && pick.kind === 'site') {
    const p = projectById(pick.projectId), L = orderLines(p);
    const room = orderCap(p.type, c);
    if (room.max < 1) return toast(room.err || 'Rien ne peut se bâtir ici.');
    const at = L.findIndex(l => l.x === c.x && l.y === c.y);
    if (pick.line === 'new') { // une case de plus : la même case ne fait qu'une ligne
      if (at >= 0) return toast(`${cityName(c)} est déjà dans la liste.`);
      L.push({ x: c.x, y: c.y, qty: 1 });
    } else {
      const i = Math.min(Number(pick.line) || 0, L.length - 1);
      if (at >= 0 && at !== i) { L[at].qty = Math.min(room.max, L[at].qty + L[i].qty); L.splice(i, 1); }
      else { L[i].x = c.x; L[i].y = c.y; L[i].qty = Math.min(L[i].qty, room.max); }
    }
    orderSync(p);
    placeStone(p);
    orderRoadSync(p);
    cancelPick();
  } else { selected = c; ui.cellView = { x: c.x, y: c.y }; } // un clic : le rapport de la case
  render();
}
