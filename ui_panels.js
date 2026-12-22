'use strict';
// Rasi – interface : bandeau du haut, infobulle de survol, gabarits HTML, panneau de la case, volet du bas.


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
  const n = parapheurCount();
  const btn = setHud('parapheurBtn', `Parapheur · ${fmt(n)} pièce${n > 1 ? 's' : ''}`);
  btn.classList.toggle('off', !n); // la place du bouton reste réservée : la barre du haut ne bouge pas quand une pièce arrive
  if (btn.hidden) btn.hidden = false;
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
    if (pick.kind === 'catalog') {
      el.innerHTML = `<b>Case du catalogue</b> : cliquez une case à terre · Échap pour annuler${c ? ` · ${cellName(c)}` : ''}`;
      return;
    }
    if (pick.kind === 'roadVia') {
      el.innerHTML = `<b>Case relais de la route</b> : cliquez une case à terre · Échap pour annuler${c ? ` · ${cellName(c)}` : ''}`;
      return;
    }
    if (pick.kind === 'roadEnd' || pick.kind === 'roadStart') {
      const info = c ? ` · ${cellName(c)} : ${formatTravel(travelDays(cellOf(portDepot()), c))} de marche depuis le port${c.y === 0 ? ' (frontière nord)' : ''}` : '';
      el.innerHTML = `<b>${pick.kind === 'roadEnd' ? 'Arrivée' : 'Départ'} de la route</b> : cliquez n’importe quelle case à terre · Échap pour annuler${info}`;
    } else {
      const p = projectById(pick.projectId);
      const err = hover ? orderCap(p.type, hover).err : null;
      const taken = hover && orderLines(p).some(l => l.x === hover.x && l.y === hover.y) ? ' (déjà retenue)' : '';
      const info = hover ? ` · ${cellName(hover)}${taken} : ${err || 'possible, ' + formatTravel(homeDays(hover)) + ' des logements' + (homeDays(hover) > CAMP.commuteMaxDays ? ', camp nécessaire' : '')}` : '';
      el.innerHTML = `<b>${pick.line === 'new' ? 'Une case de plus pour' : 'Emplacement du'} ${p.name.toLowerCase()}</b> : cliquez une case · Échap pour annuler${info}`;
    }
    return;
  }
  const c = hover;
  if (!c) { el.textContent = 'Survolez une case pour la décrire ; cliquez pour ouvrir son rapport.'; return; }
  let t = `${placeLabel(c)} · ${TERRAINS[c.terrain].name}${c.forest ? ', boisé' : ''}${c.palm ? ', palmiers' : ''}`;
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
  if (o.facility && facilityById(o.facility)) html += ` <small>(production de ${facilityName(facilityById(o.facility))})</small>`; // le site a pu disparaître (faillite) : l'ordre finit sa course
  html += `<br>${qtyLabel(o.good, o.qty)} à expédier · ${qtyLabel(o.good, inRoad)} en route · ${formatTravel(tripDays(o))} de trajet`;
  if (o.blocked) html += `<br><span class="warn">Bloqué : ${o.blocked}.</span>`;
  return html + '</li>';
}

// Pourquoi un navire attend (R2g) : entrepôt du port plein, ou file devant lui
function anchorWhy(s) {
  const P = portOf(shipPortId(s)), port = depotById(P.depotId);
  if (P.full && isStoredCargo(s)) return `entrepôt du port plein : ${fmt(stockTons(port))} t sur ${fmt(capacityOf(port))} t`;
  const ahead = state.ships.filter(x => x !== s && shipWaitsAt(x, P.depotId) && (x.anchorDay ?? Infinity) <= (s.anchorDay ?? 0)).reduce((t, x) => t + shipTons(x), 0);
  return ahead > 0.5 ? `file au quai : ${fmt(ahead)} t devant lui, quai de ${fmt(quayCapacity(P))} t par semaine` : 'déchargement en cours';
}
// Le mouillage d'un port : tonnes qui attendent, plus ancien navire, surestaries payées dans l'année (R2g)
function anchorageCell(P) {
  const ships = state.ships.filter(s => s.status === 'anchor' && shipPortId(s) === P.depotId);
  const y = gameDate().getUTCFullYear(), paid = (((state.demurrage || {}).byPort || {})[P.depotId] || {})[y] || 0;
  const oldest = Math.max(0, ...ships.map(s => Math.floor(anchorAgeDays(s) / 7)));
  return `${fmt(ships.reduce((t, s) => t + shipTons(s), 0))} t${ships.length ? ` · ${fmt(ships.length)} navire${ships.length > 1 ? 's' : ''}, le plus ancien depuis ${fmt(oldest)} semaine${oldest > 1 ? 's' : ''}` : ''}<br><small>surestaries payées en ${y} : ${fmt(paid)}</small>`;
}
function shipsHtml() {
  if (!state.ships.length) return note('Aucun navire attendu.');
  return '<ul class="list">' + state.ships.map(s => {
    const what = `${cargo(s.good, s.qty)}${tonsNote(s.good, s.qty)}${s.owner === 'private' ? ' <small>(commerçants)</small>' : ''}`;
    const from = ROUTES[s.route || 'bahari'].name;
    if (s.status === 'anchor') {
      const weeks = Math.floor(anchorAgeDays(s) / 7), over = weeks >= ANCHORAGE.freeWeeks, c = s.owner !== 'commission' ? demurrageWeekly(s) : 0;
      const others = s.owner === 'private' || s.owner === 'commission' ? [] : importPorts().filter(P => P.depotId !== shipPortId(s));
      return `<li><b>${s.name}</b> · au mouillage devant ${depotById(shipPortId(s)).name}${s.anchorDay != null ? ` depuis le ${shortDate(s.anchorDay)} (${fmt(weeks)} semaine${weeks > 1 ? 's' : ''})` : ''}<br>reste ${what} à décharger · ${anchorWhy(s)}`
        + (c > 0 ? `<br>${over ? `<span class="warn">Surestaries : ${fmt(c)} par semaine, payées à ${from}${s.demurrage ? ` (${fmt(s.demurrage)} déjà payés)` : ''}</span>` : `<small>Surestaries à partir de ${fmt(ANCHORAGE.freeWeeks)} semaines : ${fmt(c)} par semaine</small>`}` : '')
        + (others.length ? `<br><select data-redirect="${s.id}"><option value="">Envoyer vers…</option>${others.map(P => `<option value="${P.depotId}">${depotById(P.depotId).name}</option>`).join('')}</select>` : '') + '</li>';
    }
    return s.status === 'order'
      ? `<li><b>${s.name}</b> · commande en cours à ${from} (étape 1 sur 2 : voyage de commande, jusqu’au ${shortDate(s.orderUntil)})<br>${what}, puis le navire chargé traverse : arrivée le ${shortDate(s.arriveDay)}</li>`
      : s.anchorDay != null && !s.land
      ? `<li><b>${s.name}</b> · redirigé vers ${depotById(shipPortId(s)).name}, arrivée le ${shortDate(s.arriveDay)}<br>${what}${s.demurrage ? ` · surestaries déjà payées : ${fmt(s.demurrage)}` : ''}</li>`
      : `<li><b>${s.name}</b> · ${s.land ? 'en route depuis' : 'en mer depuis (étape 2 sur 2 : navire chargé)'} ${from}<br>${what}, arrivée le ${shortDate(s.arriveDay)}${s.land && !borderDepot() ? ' <span class="warn">(attend un poste frontière)</span>' : ''}</li>`;
  }).join('') + '</ul>';
}

// ---------- Journal général : petite fenêtre flottante, au-dessus de tout ----------
// Sa place et son état (replié ou non) sont gardés dans localStorage : une simple commodité, la page marche sans.
const JOURNAL_KEY = 'rasi-journal-fenetre', JOURNAL_ENTRIES = 40;
let journalPos = null; // { x, y, fold } ; x et y absents tant que la fenêtre est à sa place d'origine (en bas à droite)
function journalLoadPos() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(JOURNAL_KEY)); } catch (e) { p = null; }
  if (!p || typeof p !== 'object') p = {};
  if (p.fold === undefined) p.fold = window.innerWidth < 700; // sur un petit écran, elle démarre repliée
  return p;
}
function journalSavePos() { try { localStorage.setItem(JOURNAL_KEY, JSON.stringify(journalPos)); } catch (e) { /* sans stockage : la fenêtre marche quand même */ } }
// Garde la fenêtre entièrement à l'écran (la fenêtre du navigateur a pu rétrécir)
function journalPlace() {
  const w = document.getElementById('journalWin');
  if (!w || !journalPos) return;
  if (typeof journalPos.x === 'number' && typeof journalPos.y === 'number') {
    const x = Math.max(0, Math.min(journalPos.x, window.innerWidth - w.offsetWidth)), y = Math.max(0, Math.min(journalPos.y, window.innerHeight - w.offsetHeight));
    w.style.left = x + 'px'; w.style.top = y + 'px'; w.style.right = 'auto'; w.style.bottom = 'auto';
  }
  w.classList.toggle('folded', !!journalPos.fold);
}
function renderJournal() {
  const w = document.getElementById('journalWin');
  if (!w) return;
  if (!journalPos) {
    journalPos = journalLoadPos();
    w.innerHTML = '<div class="jw-bar" title="Tirer pour déplacer"><b>Journal général</b><button class="jw-fold" id="jwFold" title="Replier ou déplier" aria-label="Replier ou déplier le journal">▾</button></div><div class="jw-body"><ul class="journal"></ul></div>';
    setupJournalWin(w);
  }
  const body = w.querySelector('.jw-body'), top = body.scrollTop;
  w.querySelector('ul.journal').innerHTML = state.log.slice(0, JOURNAL_ENTRIES).map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') || '<li>Rien encore.</li>';
  body.scrollTop = top;
  w.querySelector('#jwFold').textContent = journalPos.fold ? '▴' : '▾';
  journalPlace();
}
function setupJournalWin(w) {
  const bar = w.querySelector('.jw-bar');
  let drag = null;
  bar.addEventListener('pointerdown', e => {
    if (e.target.closest('#jwFold') || e.button > 0) return;
    const r = w.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener('pointermove', e => {
    if (!drag) return;
    drag.moved = true;
    journalPos.x = e.clientX - drag.dx; journalPos.y = e.clientY - drag.dy;
    journalPlace();
  });
  const end = () => { if (!drag) return; const moved = drag.moved; drag = null; if (moved) { const r = w.getBoundingClientRect(); journalPos.x = r.left; journalPos.y = r.top; journalSavePos(); } };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
  w.querySelector('#jwFold').addEventListener('click', () => { journalPos.fold = !journalPos.fold; journalSavePos(); renderJournal(); });
  window.addEventListener('resize', journalPlace);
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
    if ((f.cats || []).length) html += `<p><small>Catégories (coûts des 13 dernières semaines) : ${f.cats.map(k => SITE_CATEGORIES[k].name).join(', ')}${f.catShare ? ` · salaires ${fmt(f.catShare.labor * 100)} %, matières ${fmt(f.catShare.mp * 100)} %, intrants techniques ${fmt(f.catShare.tech * 100)} %` : ''}</small></p>`; // 13 décembre 2026 : les catégories calculées (fiches de décision)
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
  const re = new RegExp(`(^|[^A-Z0-9])${name}([^0-9]|$)${c.place ? `|${c.place.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` : ''}`);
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
  { const v = state.defense && state.defense.view, k = c.x + ',' + c.y; // lot R13a : la couverture des corps de la Défense sur cette case
    for (const n of v ? v.needs.filter(x => x.cells && x.cells.includes(k) && !x.covered) : [])
      html += row(n.corps === 'fishing' ? 'Gardes-pêche' : 'Gardes forestiers', `<b class="neg">Non couvert</b> <small>(${esc(n.label)} : ${n.auth ? `${fmt((n.fill || 0) * 100)} % des agents en poste` : 'plafond d’effectifs atteint'})</small>`); }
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
  { const m = (state.markets || {})[idx(c.x, c.y)]; if (m) { html += `<p>${marketName(m)} : ${fmtP(merchantsAt(m).length)} commerçant${merchantsAt(m).length > 1 ? 's' : ''}, ${fmt(placesUsedShops(m))} boutiques sur ${fmt(m.shops || 0)} et ${fmt(placesUsedDepots(m))} dépôts sur ${fmt(m.depots || 0)}.</p>`; } }
  if (c.x === state.landing.x && c.y === state.landing.y) html += note('Site de débarquement des colons, près de l’embouchure du fleuve. Ils y logent ; la préfecture, la police et la douane y siègent.');
  if (c.road) html += note('Une piste traverse cette case.');
  const stage = state.stages.find(s => s.x === c.x && s.y === c.y);
  if (stage) html += note(`Étape n° ${stage.n} de la piste : site possible d’un futur bourg.`);
  const town = townAt(c);
  if (town) html += `<h3>${town.name}</h3><table>${row('Fondé le', shortDate(town.day))}${row('Lots', fmt(town.housing))}${row('Places bâties', fmt(placesAt(c)))}${row('Habitants', fmtP(c.pop))}</table>` + note('Bourg officiel : les ouvriers des chantiers proches y logent, sans camp ; les ménages y bâtissent leurs places sur les lots tracés.');
  else if (c.pop > 0 && isLandCell(c)) html += `<p>Logement : ${fmt(placesAt(c))} places bâties pour ${fmtP(c.pop)} habitants (${fmt(lotsAt(c))} lots)${statePresent(c) ? '' : ' — l’État n’est pas présent : les ménages n’y bâtissent pas'}.</p>`;
  if (c.pop > 0 && c.actives !== undefined) html += `<p>Emploi : ${fmtP(c.jobs || 0)} postes dans la case, ${fmtP(c.actives)} actifs, ${fmtP(c.unemployed || 0)} chômeurs</p>`;
  return html;
}

// ---------- Volet du bas : bureaux et fiches de projet ----------
const ui = { bureau: null, tab: 0, project: null, spGood: 'tools', spQty: 10,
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
  const kept = [...el.querySelectorAll('.keep-scroll')].map(x => [x.dataset.scroll, x.scrollTop]); // une liste qui défile garde sa place
  try {
    el.innerHTML = (ui.project ? projectSheetHtml(projectById(ui.project)) : ui.enterprise === 'snd' ? sndSheetHtml() : ui.enterprise === 'snt' && state.snt ? sntSheetHtml() : String(ui.enterprise || '').startsWith('port:') ? portAuthSheetHtml(Number(ui.enterprise.slice(5))) : ui.enterprise ? enterpriseSheetHtml(ui.enterprise) : bureauHtml(ui.bureau)) + cardModalHtml();
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="bureau-head"><h2>${ui.bureau ? bureauName(ui.bureau) : 'Fiche'}</h2>${button('close', '✕', 'class="close" title="Fermer"')}</div>`
      + `<p class="warn">Cette page n’a pas pu s’afficher (${e.message}). Signalez-le avec une sauvegarde exportée.</p>`;
    return;
  }
  tidyPage(el);
  foldDrawer(el, ui.project ? 'fiche' : ui.enterprise ? 'entreprise' : `${ui.bureau}:${ui.tab}`);
  for (const [k, top] of kept) { const x = [...el.querySelectorAll('.keep-scroll')].find(v => v.dataset.scroll === k); if (x) x.scrollTop = top; }
  markCutCards(el);
  updateQuotes();
}

// Sections repliables et listes courtes : chaque titre replie ce qui le suit jusqu'au titre suivant,
// et une longue liste ne montre que ses premières lignes. Les choix du joueur sont gardés (et retenus par ce navigateur).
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
  [...el.querySelectorAll('table.grid:not(.fold), ul.list, ul.journal, .people')].forEach((t, i) => { // une liste repliable reste courte d'elle-même
    const rows = (t.tagName === 'TABLE' ? [...t.rows].filter(r => !r.querySelector('th')) : [...t.children]).filter(r => !r.hidden);
    const lim = Number(t.dataset.limit) || LIST_LIMIT; // une liste peut demander plus de lignes (data-limit)
    if (rows.length <= lim) return;
    const key = scope + '|' + i, pages = Math.ceil(rows.length / lim);
    const pg = Math.min(pages - 1, ui.listPage[key] || 0);
    rows.forEach((r, j) => { r.hidden = Math.floor(j / lim) !== pg; });
    t.insertAdjacentHTML('afterend', `<div class="pager">${button('list-page', '‹', `data-key="${key}" data-page="${pg - 1}" ${pg ? '' : 'disabled'}`)} page ${fmt(pg + 1)} sur ${fmt(pages)} · ${fmt(rows.length)} lignes ${button('list-page', '›', `data-key="${key}" data-page="${pg + 1}" ${pg < pages - 1 ? '' : 'disabled'}`)}</div>`);
  });
}
