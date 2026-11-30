'use strict';
// Rasi – interface : le parapheur du Gouverneur (lot BV4-4). Un écran plein, une pièce à la fois ; les archives des décisions.

const PARA_UI = { discontentRed: 50, mapSpan: 4, curveWeeks: 52 };
const PARA_STANCE = { pour: ['Pour', 'pos'], contre: ['Contre', 'neg'], 'réservé': ['Réservé', ''] };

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
  if (p.kind === 'mandate') return button('para-read', 'Lu', `data-key="${esc(p.key)}"`);
  if (p.kind === 'note') return `${button('para-read', 'Lu', `data-key="${esc(p.key)}"`)} ${button('para-read', 'Toutes les notes lues', 'data-key="all-notes" class="small"')}`;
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
  if (p.kind === 'note') return goBtn('Voir ' + bureauName(p.ministry), p.ministry);
  if (p.kind === 'license') return goBtn('Voir au Commerce', 'commerce', 'Importations', 'Licences d’importation');
  if (p.kind === 'offer') return goBtn('Voir aux Relations extérieures', 'foreign');
  if (p.kind === 'rec') return goBtn('Voir ' + bureauName(p.ministry), p.ministry);
  return '';
}

// ---------- La pièce, en trois zones ----------
function paraStakesHtml(p) {
  return p.stakes.map(s => { const [lab, cls] = PARA_STANCE[s.stance] || ['—', '']; return `<div class="stake"><div class="stake-head"><b>${esc(s.who)}</b> <small>${esc(s.kind)}</small> <span class="stance ${cls}">${lab}</span></div><p>${esc(s.line)}${s.figure ? ` <b>${esc(s.figure)}</b>` : ''}</p></div>`; }).join('')
    + (p.stakesNote ? note(p.stakesNote) : '') + note('Une position se déduit de règles simples : le ministère est réservé sous la loyauté d’alerte, les Finances jugent le coût à la part du capital disponible, les groupes selon le mécontentement qu’un refus ou un accord leur ferait.');
}
// Ce que certaines pièces ajoutent au texte : les demandes de concession (une décision chacune) et les rubriques d'une note
function paraExtraHtml(p) {
  let html = '';
  if (p.rows) html += '<table class="grid"><tr><th>Demande</th><th>Ministère</th><th></th></tr>' + p.rows.map(r => `<tr><td>${esc(r.title)}</td><td>${esc(bureauName(r.ministry))}</td><td>${button('conc-decide', 'Accorder', `data-id="${r.id}" data-choice="accept" class="small"`)} ${button('conc-decide', 'Refuser', `data-id="${r.id}" data-choice="refuse" class="small"`)}</td></tr>`).join('') + '</table>';
  for (const s of p.sections || []) html += `<h4>${esc(s.title)}</h4><ul class="list">${s.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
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
function paraSheetHtml(p, q, i) {
  const prio = p.kind === 'rec' ? (p.src.prio >= 70 ? 'haute' : p.src.prio >= 45 ? 'normale' : 'basse') : p.prio < 30 ? 'haute' : 'normale';
  const nav = `${button('para-nav', '◀', `data-dir="-1" title="Pièce précédente (←)" aria-label="Pièce précédente" ${i > 0 ? '' : 'disabled'}`)}<span class="para-pos">Pièce ${fmt(i + 1)} sur ${fmt(q.length)} · ${esc(p.subject)}</span>${button('para-nav', '▶', `data-dir="1" title="Pièce suivante (→)" aria-label="Pièce suivante" ${i < q.length - 1 ? '' : 'disabled'}`)}`;
  return `<div class="para-top"><h2>Parapheur du Gouverneur</h2><div class="para-nav">${nav}</div>${button('para-close', 'Fermer (Échap)', 'class="close"')}</div>${bannerHtml()}`
    + `<div class="para-body"><section class="para-viz"><h3>Situation</h3>${paraVizHtml(p)}</section>`
    + `<section class="para-text"><div class="para-scroll"><p class="para-ref">Pièce n° ${fmt(p.no)} · ${esc(p.genreName)} · ${esc(bureauName(p.ministry))} · ${shortDate(p.day)} · priorité ${prio}</p>`
    + `<h3>${esc(p.subject)}</h3><p>${esc(p.text)}</p><table>${p.facts.map(r => row(r[0], esc(r[1]))).join('')}</table>${paraExtraHtml(p)}</div>`
    + `<div class="para-decide"><p><b>Proposition</b> : ${esc(p.proposal)}</p><p>${paraDecideHtml(p)} ${paraLinkHtml(p)}</p></div></section>`
    + `<section class="para-stake"><h3>Parties prenantes</h3><div class="para-scroll">${paraStakesHtml(p)}</div></section></div>`;
}
function paraEmptyHtml() {
  return `<div class="para-top"><h2>Parapheur du Gouverneur</h2><div class="para-nav"><span class="para-pos">Aucune pièce en attente</span></div>${button('para-close', 'Fermer (Échap)', 'class="close"')}</div>${bannerHtml()}`
    + `<div class="para-empty">${note('Le parapheur est vide : aucun dossier, aucune licence, aucune offre ni recommandation n’attend de décision du Gouverneur. Les décisions déjà prises sont aux archives du bureau du Gouverneur.')}<p>${goBtn('Décisions prises (Archives)', 'governor', 'Archives')}</p></div>`;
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
    html = p ? paraSheetHtml(p, q, i) : paraEmptyHtml();
  }
  if (html === ui.paraHtml && !el.hidden) return; // rien n'a changé : on ne touche pas à la page (défilement et saisie conservés)
  const keep = [...el.querySelectorAll('.para-scroll')].map(x => x.scrollTop), sameKey = ui.paraHtmlKey === ui.paraKey;
  el.innerHTML = html; el.hidden = false; ui.paraHtml = html; ui.paraHtmlKey = ui.paraKey;
  if (sameKey) el.querySelectorAll('.para-scroll').forEach((x, n) => { x.scrollTop = keep[n] || 0; });
}
function paraOpen() { ui.paraOpen = true; ui.paraHtml = ''; render(); }
function paraClose() { ui.paraOpen = false; render(); }
function paraNav(dir) {
  const q = parapheurQueue();
  if (!q.length) return;
  const i = clamp((q.findIndex(x => x.key === ui.paraKey) < 0 ? ui.paraIdx || 0 : q.findIndex(x => x.key === ui.paraKey)) + dir, 0, q.length - 1);
  ui.paraKey = q[i].key; ui.paraIdx = i; render();
}

// ---------- Archives : les décisions prises, avec le relevé le jour de la décision, à 3 mois et à 12 mois ----------
function archivesHtml() {
  const A = parapheurState().archive;
  let html = '<h3>Archives</h3><p class="dossiers-title">Décisions prises</p>';
  if (!A.length) html += note('Aucune décision n’est encore archivée : chaque décision prise au parapheur, ou sur un dossier, une licence, une offre ou une recommandation, s’y inscrit avec le relevé de ses conséquences à 3 et 12 mois.');
  else {
    const open = A.find(e => e.no === ui.archNo) || null;
    html += '<table class="grid"><tr><th>N°</th><th>Signée le</th><th>Genre</th><th>Objet</th><th>Décision</th><th></th></tr>'
      + A.slice(0, 40).map(e => `<tr><td>${fmt(e.no)}</td><td>${shortDate(e.signed)}</td><td>${esc((PARA_GENRES[e.genre] || {}).name || '')}</td><td>${esc(e.subject)}</td><td>${esc(e.choice)}</td><td>${button('arch-open', open && open.no === e.no ? 'Refermer' : 'Relevé', `data-no="${e.no}" class="small"`)}</td></tr>`).join('') + '</table>'
      + (A.length > 40 ? note(`Les 40 plus récentes sur ${fmt(A.length)} décisions gardées.`) : '');
    if (open) {
      const day3 = open.signed + PARA.followDays[0], day12 = open.signed + PARA.followDays[1];
      html += `<p class="dossiers-title">Pièce n° ${fmt(open.no)} : ${esc(open.subject)}</p><p>${esc(open.text)}</p><p><b>Proposition</b> : ${esc(open.proposal)} <b>Décision</b> : ${esc(open.choice)}, le ${shortDate(open.signed)}.${open.note ? ' ' + esc(open.note) : ''}</p>`
        + `<table class="grid"><tr><th>Indicateur</th><th>Le jour de la décision</th><th>3 mois après${open.r0 ? '' : ` (le ${shortDate(day3)})`}</th><th>12 mois après${open.r1 ? '' : ` (le ${shortDate(day12)})`}</th></tr>`
        + open.ind.map(([k, v0, v1, v2]) => { const m = paraInd(k); return `<tr><td>${esc(m.label)}</td><td>${paraFmtInd(m.unit, v0)}</td><td>${paraFmtInd(m.unit, v1)}</td><td>${paraFmtInd(m.unit, v2)}</td></tr>`; }).join('') + '</table>'
        + note('Chaque relevé est celui du jour indiqué ; il ne dit pas ce qui l’a causé : d’autres choses ont changé entre-temps.');
    }
  }
  return html + annualReportsHtml();
}

function setupParapheur() {
  const b = document.getElementById('parapheurBtn');
  if (b) b.addEventListener('click', paraOpen);
}
