'use strict';
// Rasi – interface : le parapheur du Gouverneur (lots BV4-4 et BV4-8). Un écran plein : la pile à gauche (À décider, À lire), la pièce comme une feuille au centre ; les archives des décisions.

const PARA_UI = { discontentRed: 50, mapSpan: 4, curveWeeks: 52 };
const PARA_STANCE = { pour: ['Pour', 'st-pour'], contre: ['Contre', 'st-contre'], 'réservé': ['Réservé', 'st-reserve'] };
// Les titres des genres dans la pile
const PARA_GROUPS = { council: 'Conseil local', defense: 'Demandes de la Défense', renewal: 'Renouvellements', dossier: 'Dossiers des ministères', country: 'Offres de pays', concessions: 'Concessions du mois', license: 'Licences d’importation', rec: 'Recommandations' };

// ---------- Bannière : mécontentement par groupe, loyauté par ministère ; les valeurs basses (loyauté) ou hautes (mécontentement) en rouge ----------
function bannerHtml() {
  const g = Object.keys(GROUPS).map(k => {
    const v = state.discontent[k] || 0;
    return `<span class="ban-item${v >= PARA_UI.discontentRed ? ' neg' : ''}" title="Mécontentement : ${esc(GROUPS[k])}"><small>${esc(GROUPS[k].replace(/ \(.*/, ''))}</small> <b>${fmt(v)}</b></span>`;
  }).join('');
  const m = Object.keys(MINISTRY_OPEX).filter(ministryShown).map(id => {
    const v = loyaltyOf(id);
    return `<span class="ban-item${v < LOYALTY.warnBelow ? ' neg' : ''}" title="Loyauté du ministère"><small>${esc(bureauName(id))}</small> <b>${fmt(v)}</b></span>`;
  }).join('');
  return `<div class="banner"><div><span class="ban-title">Mécontentement</span>${g}</div><div><span class="ban-title">Loyauté</span>${m}</div></div>`;
}

// ---------- Visualisations (un tiers de l'écran) ----------
function paraMapSvg(x, y) {
  const S = PARA_UI.mapSpan, n = 2 * S + 1, k = 22;
  let s = `<svg viewBox="0 0 ${n * k} ${n * k}" class="para-map" role="img" aria-label="Environs de la case ${esc(cellName({ x, y }))}">`;
  for (let j = -S; j <= S; j++) for (let i = -S; i <= S; i++) {
    const c = cellAt(x + i, y + j), px = (i + S) * k, py = (j + S) * k;
    s += `<rect x="${px}" y="${py}" width="${k}" height="${k}" fill="${c ? rgb(TERRAINS[c.bank].color, 1.05) : '#d8d2c0'}" stroke="rgba(30,36,48,0.12)"/>`;
  }
  const px = S * k, py = S * k;
  return s + `<rect x="${px}" y="${py}" width="${k}" height="${k}" fill="none" stroke="#9c2a1f" stroke-width="3"/></svg>`;
}
function paraCurveSvg(title, fn) {
  const h = (state.history || []).slice(-PARA_UI.curveWeeks).map(fn).filter(Number.isFinite);
  if (h.length < 2) return note('La courbe se dessine après deux semaines.');
  const W = 300, H = 140, pad = 6, lo = Math.min(...h, 0), hi = Math.max(...h, lo + 1), X = i => pad + i / (h.length - 1) * (W - 2 * pad), Y = v => H - 16 - (v - lo) / (hi - lo) * (H - 28);
  return `<svg viewBox="0 0 ${W} ${H}" class="para-curve" role="img" aria-label="${esc(title)}"><polyline points="${h.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}" fill="none" stroke="#1E2430" stroke-width="1.6"/>`
    + `<text x="${pad}" y="${H - 3}" font-size="10" fill="#555">${esc(title)} · ${fmt(h.length)} dernières semaines · de ${fmt(Math.min(...h))} à ${fmt(Math.max(...h))}, aujourd’hui ${fmt(h[h.length - 1])}</text></svg>`;
}
function paraVizHtml(p) {
  const v = p.viz;
  if (!v) return '';
  if (v.kind === 'map') return paraMapSvg(v.x, v.y) + `<p class="para-cap">Case ${esc(cellName({ x: v.x, y: v.y }))} et ses environs.</p>`;
  if (v.kind === 'curve') return v.lines.map(([t, f]) => paraCurveSvg(v.title || t, f)).join('');
  return `<table class="para-bilan">${v.rows.map(r => row(r[0], r[1])).join('')}</table>`;
}

// ---------- Les boutons de décision : les actions qui existent déjà ----------
function paraDecideHtml(p) {
  const id = `data-id="${p.id}"`;
  if (p.kind === 'conc') return `${button('conc-decide', 'Tout accorder', 'data-id="all" data-choice="accept"')} ${button('conc-decide', 'Tout refuser', 'data-id="all" data-choice="refuse"')}`;
  if (p.kind === 'mandate' || p.kind === 'notes') return button('para-read', 'Lu', `data-key="${esc(p.key)}"`);
  if (p.kind === 'council') {
    const act = (label, what) => button('council-paper', label, `${id} data-do="${what}"`);
    return { lettre: act('Répondre', 'reponse'), voeu: act('Y faire droit', 'oui') + ' ' + act('Refuser', 'non'), avis: act(p.src.ok ? 'Signer la loi' : 'Signer malgré l’avis', 'oui') + ' ' + act('Renoncer', 'non') }[p.src.type] || button('para-read', 'Lu', `data-key="${esc(p.key)}"`);
  }
  if (p.kind === 'dossier') {
    const d = p.d;
    return `${button('dossier-accept', d.acceptLabel || 'Accepter', id)} ${button('dossier-postpone', `Reporter (${fmt(DOSSIER.postponeWeeks)} sem.)`, id)} ${button('dossier-refuse', d.refuseLabel || 'Refuser', id)}`
      + (d.type === 'entLoss' ? ' ' + button('open-enterprise', `Fiche : ${ENTERPRISES[d.data.type].name}`, `data-type="${d.data.type}"`) : '');
  }
  if (p.kind === 'license') return licenseButtons(p.src);
  if (p.kind === 'offer') return `${button('accept-offer', 'Accepter', id)} ${button('reject-offer', 'Écarter', id)}`;
  return `${button('rec-done', 'Suivie', `${id} data-outcome="suivie"`)} ${button('rec-done', 'Classer sans suite', `${id} data-outcome="classée"`)}`;
}
// Où le ministère traite la pièce, s'il y a une page (le même lien que sur les dossiers)
function paraLinkHtml(p) {
  if (p.kind === 'dossier' && SECRETARIATS[p.ministry]) { const sec = DOSSIER_SEC[p.d.type] || 'Secrétariat général'; return button('open-sec', `Ouvrir : ${bureauName(p.ministry)} › ${sec}`, `data-id="${p.ministry}" data-sec="${esc(sec)}" class="small"`); }
  if (p.kind === 'mandate') return goBtn('Voir le Mandat', 'governor', undefined, undefined, 'Mandat');
  if (p.kind === 'council') return ['lettre', 'programme', 'regle'].includes(p.src.type) ? goBtn('Ouvrir la session', 'council', undefined, undefined, 'Session') : goBtn('Voir les lois', 'council', undefined, undefined, 'Lois');
  if (p.kind === 'license') return goBtn('Voir au Commerce', 'commerce', 'Importations', 'Licences d’importation');
  if (p.kind === 'offer') return goBtn('Voir aux Relations extérieures', 'foreign');
  if (p.kind === 'rec') return goBtn('Voir ' + bureauName(p.ministry), p.ministry);
  return '';
}

// ---------- La pièce, comme une feuille ----------
const PARA_STANCE_HELP = 'Une position se déduit de règles simples : le ministère est réservé sous la loyauté d’alerte, les Finances jugent le coût à la part du capital disponible, les groupes selon le mécontentement qu’un refus ou un accord leur ferait.';
// Les avis en marge : une ligne par partie prenante, sa position en petit tampon, puis le chiffre
function paraStakesHtml(p) {
  return p.stakes.map(s => { const [lab, cls] = PARA_STANCE[s.stance] || ['—', '']; return `<p class="margin"><b>${esc(s.who)}</b> : ${esc(s.line)} <span class="stance ${cls}">${lab}</span>${s.figure ? ` <span class="fig">${esc(s.figure)}</span>` : ''}</p>`; }).join('');
}
// Ce que certaines pièces ajoutent au texte : les concessions (une décision chacune), les échéances du Mandat, les sections des notes
function paraExtraHtml(p) {
  let html = '';
  if (p.kind === 'conc') html += '<table class="grid"><tr><th>Demande</th><th>Ministère</th><th></th></tr>' + p.rows.map(r => `<tr><td>${esc(r.title)}</td><td>${esc(bureauName(r.ministry))}</td><td>${button('conc-decide', 'Accorder', `data-id="${r.id}" data-choice="accept" class="small"`)} ${button('conc-decide', 'Refuser', `data-id="${r.id}" data-choice="refuse" class="small"`)}</td></tr>`).join('') + '</table>';
  if (p.kind === 'mandate') html += '<table class="grid"><tr><th>Bâtiment</th><th>Échéance</th><th>État</th></tr>' + p.rows.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.due)}</td><td>${r.late ? '<b class="late">en retard</b> · ' : ''}${esc(r.state)}</td></tr>`).join('') + '</table>';
  if (p.kind === 'council' && p.rows) html += '<table class="grid"><tr><th>Texte</th><th>Origine</th><th>Résultat</th></tr>' + p.rows.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.from)}</td><td><b>${esc(r.status)}</b>${r.count ? `<br><small>${esc(r.count)}</small>` : ''}</td></tr>`).join('') + '</table>';
  // Les notes côte à côte, une carte par ministère : la liasse se lit d'un regard, sans défiler (retour de l'auteur du 1er décembre)
  if (p.kind === 'notes') html += '<div class="para-notes">' + p.sections.map(s => {
    const lines = [...s.goals, ...s.watch.map(w => 'À surveiller : ' + w)];
    return `<section class="note-card"><h4>${esc(s.title)}</h4><table class="grid">${s.figs.map(r => row(esc(r[0]), esc(r[1]))).join('')}</table>`
      + (lines.length ? `<ul class="list">${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : '')
      + (s.recs ? `<p class="para-cap">${fmt(s.recs)} recommandation${s.recs > 1 ? 's' : ''} en attente au jour de la note.</p>` : '') + '</section>';
  }).join('') + '</div>';
  return html;
}
// Un événement important arrête l'horloge et ouvre le parapheur sur sa pièce (seulement si la partie tourne : rien à arrêter sinon)
function paraStopOn(key, msg) {
  if (typeof speed === 'undefined' || speed <= 0) return;
  setSpeed(0);
  ui.paraKey = key; ui.paraOpen = true; ui.paraHtml = '';
  toast(msg);
  render();
}
function paraCounts(q) { return { dec: q.filter(x => !paraToRead(x)).length, read: q.filter(paraToRead).length }; }
function paraTopHtml(q) {
  const c = paraCounts(q);
  return `<div class="para-top"><h2>Parapheur du Gouverneur</h2><span class="para-count">${q.length ? `${fmt(c.dec)} à décider · ${fmt(c.read)} à lire` : 'Aucune pièce en attente'}</span>${button('para-close', 'Fermer (Échap)', 'class="close"')}</div>${bannerHtml()}`;
}
// La pile : « À décider » (un titre par genre, repliable), puis « À lire » (replié au départ)
const paraNarrow = () => window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
const paraFolded = k => { ui.paraFold = ui.paraFold || {}; return ui.paraFold[k] !== undefined ? ui.paraFold[k] : (k === 'read' || paraNarrow()); };
function paraPileHtml(q, key) {
  const rowHtml = p => `<button data-action="para-pick" data-key="${esc(p.key)}" class="para-row${p.key === key ? ' open' : ''}" title="${esc(p.subject)}"><span class="pr-subject">${p.urgent ? '<i class="dot" title="Priorité haute"></i>' : ''}${esc(p.subject)}</span><small>${esc(bureauName(p.ministry))} · n° ${fmt(p.no)} · ${shortDate(p.day)}</small></button>`;
  const group = (k, title, list) => {
    const folded = paraFolded(k), shown = folded ? list.filter(p => p.key === key) : list;
    return `<div class="para-group"><button data-action="para-fold" data-key="${esc(k)}" class="para-gh" aria-expanded="${!folded}"><span>${folded ? '▸' : '▾'}</span> ${esc(title)} · ${fmt(list.length)}</button>${shown.map(rowHtml).join('')}</div>`;
  };
  const dec = q.filter(x => !paraToRead(x)), rd = q.filter(paraToRead);
  let html = '';
  if (dec.length) {
    html += '<h3>À décider</h3>';
    for (const g of [...new Set(dec.map(x => x.genre))]) html += group('g:' + g, PARA_GROUPS[g] || PARA_GENRES[g].name, dec.filter(x => x.genre === g));
  }
  if (rd.length) html += '<h3>À lire</h3>' + group('read', 'Notes, Mandat et conseil', rd);
  return html;
}
function paraSheetHtml(p, q, i) {
  const stamp = p.stamp || (p.urgent ? 'Urgent' : '');
  const head = [bureauName(p.ministry), `pièce n° ${fmt(p.no)}`, shortDate(p.day), p.genreName, p.byline].filter(Boolean).map(esc).join(' · ');
  const nav = `${button('para-nav', '◀', `data-dir="-1" title="Pièce précédente (←)" aria-label="Pièce précédente" ${i > 0 ? '' : 'disabled'}`)}<span class="para-pos">${fmt(i + 1)} sur ${fmt(q.length)}</span>${button('para-nav', '▶', `data-dir="1" title="Pièce suivante (→)" aria-label="Pièce suivante" ${i < q.length - 1 ? '' : 'disabled'}`)}`;
  const viz = paraVizHtml(p);
  return `<article class="para-sheet${p.kind === 'notes' ? ' wide' : ''}"><div class="para-scroll"><div class="sheet-head"><span>${head}</span>${stamp ? `<span class="tampon">${esc(stamp)}</span>` : ''}</div>`
    + `<h3>${esc(p.subject)}</h3><p>${esc(p.text)}</p>${p.facts.length ? `<table class="facts">${p.facts.map(r => row(r[0], esc(r[1]))).join('')}</table>` : ''}${viz ? `<div class="para-viz">${viz}</div>` : ''}${paraExtraHtml(p)}`
    + (p.stakes.length ? `<h4 class="avis" title="${esc(PARA_STANCE_HELP)}">Avis</h4>${paraStakesHtml(p)}` : '') + '</div>'
    + `<div class="para-visa"><p><b>Proposition</b> : ${esc(p.proposal)}</p><p class="visa-btns">${paraDecideHtml(p)}</p><p class="visa-foot">${paraLinkHtml(p)}<span class="para-nav">${nav}</span></p></div></article>`;
}
function paraEmptyHtml() {
  return `${paraTopHtml([])}<div class="para-empty">${note('Le parapheur est vide : aucun dossier, aucune licence, aucune offre ni recommandation n’attend de décision du Gouverneur. Les décisions déjà prises se relisent au bureau du Gouverneur.')}<p>${goBtn('Décisions prises', 'governor', undefined, undefined, 'Décisions')}</p></div>`;
}
function renderParapheur() {
  const el = document.getElementById('parapheur');
  if (!el) return;
  document.body.classList.toggle('para-open', !!ui.paraOpen);
  if (!ui.paraOpen) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; ui.paraHtml = ''; } return; }
  const q = parapheurQueue();
  let html;
  if (!q.length) { ui.paraKey = null; html = paraEmptyHtml(); }
  else {
    let i = q.findIndex(x => x.key === ui.paraKey);
    if (i < 0) i = Math.min(ui.paraIdx || 0, q.length - 1);
    ui.paraIdx = i; ui.paraKey = q[i].key;
    const p = paraBuild(q[i]);
    html = p ? `${paraTopHtml(q)}<div class="para-body"><aside class="para-pile"><div class="para-scroll">${paraPileHtml(q, ui.paraKey)}</div></aside><section class="para-page">${paraSheetHtml({ ...p, urgent: q[i].urgent }, q, i)}</section></div>` : paraEmptyHtml();
  }
  if (html === ui.paraHtml && !el.hidden) return; // rien n'a changé : on ne touche pas à la page (défilement et saisie conservés)
  const keep = [...el.querySelectorAll('.para-scroll')].map(x => x.scrollTop), sameKey = ui.paraHtmlKey === ui.paraKey;
  el.innerHTML = html; el.hidden = false; ui.paraHtml = html; ui.paraHtmlKey = ui.paraKey;
  el.querySelectorAll('.para-scroll').forEach((x, n) => { if (n === 0 || sameKey) x.scrollTop = keep[n] || 0; }); // la pile garde son défilement ; la feuille, seulement si c'est la même pièce
}
function paraOpen() { ui.paraOpen = true; ui.paraHtml = ''; render(); }
function paraClose() { ui.paraOpen = false; render(); }
function paraNav(dir) {
  const q = parapheurQueue();
  if (!q.length) return;
  const i = clamp((q.findIndex(x => x.key === ui.paraKey) < 0 ? ui.paraIdx || 0 : q.findIndex(x => x.key === ui.paraKey)) + dir, 0, q.length - 1);
  ui.paraKey = q[i].key; ui.paraIdx = i; render();
}

// ---------- Décisions : on choisit l'année et le trimestre, on fait défiler, et la pièce choisie se lit à droite ----------
function decisionsHtml() {
  const A = parapheurState().archive;
  let html = '<h3>Décisions</h3>';
  if (!A.length) return html + note('Aucune décision n’est encore archivée : chaque décision prise au parapheur, ou sur un dossier, une licence, une offre ou une recommandation, s’y inscrit avec le relevé de ses conséquences à 3 et 12 mois.');
  const at = e => { const d = dateOf(e.signed); return [d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) + 1]; };
  const years = [...new Set(A.map(e => at(e)[0]))], y = years.includes(ui.decYear) ? ui.decYear : years[0], inYear = A.filter(e => at(e)[0] === y);
  const q = ui.decQ && inYear.some(e => at(e)[1] === ui.decQ) ? ui.decQ : 0, L = q ? inYear.filter(e => at(e)[1] === q) : inYear;
  const tab = (yy, qq, label, on, n) => `<button data-action="dec-period" data-year="${yy}" data-q="${qq}" class="${on ? 'active' : ''}" ${n ? '' : 'disabled'}>${label}</button>`;
  html += `<p class="gdp-tabs dec-tabs">${years.map(v => tab(v, 0, v, v === y, 1)).join(' ')}<span></span>${tab(y, 0, 'Toute l’année', !q, 1)} ${['1er', '2e', '3e', '4e'].map((t, k) => tab(y, k + 1, `${t} trimestre`, q === k + 1, inYear.some(e => at(e)[1] === k + 1))).join(' ')}<small>${fmt(L.length)} décision${L.length > 1 ? 's' : ''}</small></p>`;
  const open = L.find(e => e.no === ui.archNo) || L[0];
  html += `<div class="dec-split"><div class="dec-list keep-scroll" data-scroll="dec:${y}:${q}">` + L.map(e => `<button data-action="arch-open" data-no="${e.no}" class="dec-row${e === open ? ' open' : ''}"><time>${shortDate(e.signed)}</time><span><b>${esc(e.subject)}</b><small>${esc((PARA_GENRES[e.genre] || {}).name || '')} · ${esc(e.choice)}</small></span></button>`).join('') + '</div>';
  const day3 = open.signed + PARA.followDays[0], day12 = open.signed + PARA.followDays[1];
  html += `<article class="dec-sheet"><p class="sub">Pièce n° ${fmt(open.no)} · ${esc(bureauName(open.ministry))}</p><h4>${esc(open.subject)}</h4><p>${esc(open.text)}</p><p><b>Proposition</b> : ${esc(open.proposal)}</p><p><b>Décision</b> : ${esc(open.choice)}, le ${shortDate(open.signed)}.${open.note ? ' ' + esc(open.note) : ''}</p>`
    + (open.ind.length ? `<table class="grid"><tr><th>Relevé</th><th>Ce jour-là</th><th>3 mois après${open.r0 ? '' : `<br><small>le ${shortDate(day3)}</small>`}</th><th>12 mois après${open.r1 ? '' : `<br><small>le ${shortDate(day12)}</small>`}</th></tr>`
      + open.ind.map(([k, v0, v1, v2]) => { const m = paraInd(k); return `<tr><td>${esc(m.label)}</td><td>${paraFmtInd(m.unit, v0)}</td><td>${paraFmtInd(m.unit, v1)}</td><td>${paraFmtInd(m.unit, v2)}</td></tr>`; }).join('') + '</table>'
      + note('Le relevé est celui du jour indiqué ; il ne dit pas ce qui l’a causé.') : '') + '</article></div>';
  return html;
}

function setupParapheur() {
  const b = document.getElementById('parapheurBtn');
  if (b) b.addEventListener('click', paraOpen);
}
