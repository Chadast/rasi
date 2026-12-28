'use strict';
// Rasi – interface : bureaux et ministères, Conseil, dossiers, recommandations, alertes, registre, rapports annuels.

// Un lien vers la page où l'information vit (une information, une page ; ailleurs, une ligne et ce lien)
// Le nom de l'endroit, en bleu, est le lien (23 décembre 2026) : plus de bouton « Voir… »
const goBtn = (label, id, sec, sub, page, filter) => { const l = String(label).replace(/^Voir (aux |au |à |le |la |les |l’)?/, ''); return `<a href="#" class="lk" data-action="goto" ${Object.entries({ id, sec, sub, page, filter })
  .filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${l.charAt(0).toUpperCase() + l.slice(1)}</a>`; };
// La page du marché du travail (où qu'elle vive)
const laborLink = label => goBtn(label, 'economy', 'Emploi', 'Vue d’ensemble');
// Budget d'un ministère, dans son Résumé : le fonctionnement se règle aux Finances, les chantiers se suivent aux Chantiers
function totalsHtml(id) {
  const projs = topProjects().filter(p => p.ministry === id && statePaid(p));
  const active = projs.filter(p => p.status === 'active');
  const spent = projs.reduce((t, p) => t + (p.type === 'road' ? p.segments.reduce((u, x) => u + projectById(x).spent, 0) : p.spent), 0);
  const need = opexNeed(id);
  const held = heldProjects().filter(p => p.ministry === id).length, hq = hqStatus(id);
  return `<h3>Le ministère</h3><table>`
    + row('Confiance du ministre', `<span title="${esc(trustWhy(id))}">${trustWord(id)}</span>`) + (hq ? row('Siège', hq) : '') + (held ? row('Chantiers sans fonds', `<span class="neg">${fmt(held)}</span>`) : '')
    + row('Fonctionnement', need ? `${fmt(opexRunning(id))} par mois <small>${fmt(funded(id) * 100)} % du besoin</small>` : 'aucun service à financer')
    + (MINISTRY_OPEX[id] && MINISTRIES[id] ? crewHtml(id) : '')
    + (id === 'works' ? row('Personnel de chantier (en capital)', `${fmt(worksStaffPaid())} / mois`) : '')
    + row('Chantiers portés', projs.length ? `${fmt(active.length)} en cours ; ${fmt(spent)} engagés sur ${fmt(projs.reduce((t, p) => t + projectPlan(p).total, 0))} prévus ${goBtn('Voir aux Chantiers', 'construction', null, null, 'Projets', 'm:' + id)}` : 'aucun')
    + '</table>';
}
// Une page de secrétariat : les éléments rangés là, côte à côte
function secretariatPage(id, name, parts, all, general = name === 'Secrétariat général', title = name) {
  const v = viewOf(id);
  const out = [];
  for (const part of parts) {
    if (part === '@kpis') { out.push(`<div class="sec-wide">${recsLineHtml(id)}${v.head}</div>`); continue; }
    if (part === '@dossiers') {
      const mine = visibleDossiers(id).filter(d => general || DOSSIER_SEC[d.type] === name);
      if (mine.length) out.push(`<div class="sec-wide"><p class="dossiers-title">${button('para-open', `${fmt(mine.length)} demande${mine.length > 1 ? 's' : ''} en attente, au parapheur`)}</p></div>`);
      continue;
    }
    if (part === '@totals') { out.push(`<div>${totalsHtml(id)}</div>`); continue; }
    if (part === '@opex') { out.push(`<div class="sec-wide"><h3>Fonctionnement (OPEX)</h3>${opexHtml(id)}</div>`); continue; }
    if (part === '@capex') { out.push(`<div class="sec-wide"><h3>Chantiers portés (CAPEX)</h3>${capexHtml(id)}</div>`); continue; }
    if (part === '@reforms') { if (BUREAU_REFORMS[id]) out.push(`<div class="sec-wide">${BUREAU_REFORMS[id]()}</div>`); continue; }
    if (part.startsWith('@fn:')) { const [fn, ...arg] = part.slice(4).split(':'), h = SEC_FN[fn](id, arg.join(':')); if (h) out.push(`<div${WIDE_FN.has(fn) ? ' class="sec-wide"' : ''}>${h}</div>`); continue; }
    const [src, title] = part.includes(':') ? part.split(/:(.+)/) : [id, part];
    const sec = viewOf(src).sections.get(title);
    if (sec) out.push(`<div class="${/table class="grid"|class="portgrid"/.test(sec) ? 'sec-wide' : ''}">${sec}</div>`);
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
// Une page chez une agence ouverte n'est plus chez son ministère : { k, tab, sub }, ou null si elle est restée
function movedTo(m, sec, sub) {
  sec = SEC_RENAMED[m + '|' + sec] || sec; for (const k in HOUSE_PAGES) { if (!bodyOpen(k)) continue; const F = HOUSE_PAGES[k], i = F.take.findIndex(t => t[0] === m && t[1] === sec && (!t[2] || t[2].includes(sub))); if (i < 0) continue; const pages = houseTake(F.take[i]); return F.flat ? { k, tab: `t${i}:${Math.max(0, pages.findIndex(p => p[0] === sub))}` } : { k, tab: 't' + i, sub }; } return null;
}
const houseTake = t => { const s = (SECRETARIATS[t[0]] || []).find(([n]) => n === t[1]), P = s ? dirPages(s) : []; return t[2] ? t[2].map(n => P.find(p => p[0] === n)).filter(Boolean) : P; };
const goHouse = z => { ui.project = null; ui.enterprise = null; ui.cellView = null; ui.bureau = 'agencies'; ui.tab = 0; ui.bodySee = z.k; ui.bodyTab = z.tab; if (z.sub) { ui.subs = ui.subs || {}; ui.subs[`house|${z.k}|${z.tab}`] = z.sub; } saveUiPrefs(); };
const ministrySecs = id => SECRETARIATS[id].filter(([n]) => (n !== 'Corps des ouvriers' || !corpsGone()) && !movedTo(id, n)).map(s => { const P = dirPages(s).filter(p => !movedTo(id, s[0], p[0])); return P.length === dirPages(s).length ? s : [s[0], P]; });
// La page Agences : la vue d'ensemble, puis un onglet par agence ouverte (Charles, 28 décembre 2026 : « une page spéciale agence au même titre que les districts »)
function agenciesPageHtml() {
  const k = HOUSE_PAGES[ui.bodySee] && bodyOpen(ui.bodySee) ? ui.bodySee : '', b = BUREAUS.find(x => x.id === 'agencies'), P = k ? houseHtml(k) : null;
  const tabs = [['', 'Vue d’ensemble'], ...Object.keys(HOUSES_STATE).filter(bodyOpen).map(x => [x, HOUSES_STATE[x].short])];
  return `<div class="bureau-head"><h2>${P ? P.name : b.name}</h2><span class="sub">${P ? P.sub : `Institution · ${b.role}`}</span>${button('close', '✕', 'class="close" title="Fermer"')}</div>
    <div class="bureau-body binder"><nav class="sec-tabs">${tabs.map(([x, n]) => `<button data-action="eco-set" data-k="bodySee" data-v="${x}" class="${x === k ? 'active' : ''}">${n}</button>`).join('')}</nav>${P ? P.nav : ''}<div class="sec-content">${P ? P.body : `<section class="sec-page"><div class="sec-grid"><div class="sec-wide">${bodiesHtml()}</div></div></section>`}</div></div>`;
}
// Une agence est une maison : son nom, ses onglets, les pages qu'elle a reprises aux ministères
function houseHtml(k) {
  for (const x in viewCache) delete viewCache[x]; const F = HOUSE_PAGES[k], v = houseView(k), own = F.own.map(t => [t, { board: 'Tableau de bord', prog: 'Programme', firms: 'Marchés et fournisseurs', book: 'Comptes' }[t]]);
  const took = F.take.flatMap((t, i) => F.flat ? houseTake(t).map((p, j) => [`t${i}:${j}`, p[0]]) : [['t' + i, t[3] || t[1]]]), tabs = ['part', 'btp', 'reserve'].includes(k) ? [...took, ...own] : [...own, ...took], cur = tabs.find(t => t[0] === ui.bodyTab) || tabs[0]; let sub = '', body = '';
  if (cur[0][0] === 't' && /^t\d/.test(cur[0])) { const [i, j] = cur[0].slice(1).split(':'), t = F.take[Number(i)], P = houseTake(t), key = `house|${k}|${cur[0]}`, p = j !== undefined ? P[Number(j)] : P.find(p => p[0] === (ui.subs || {})[key]) || P[0]; if (j === undefined && P.length > 1) sub = `<nav class="sub-tabs">${P.map(([n]) => `<button data-action="open-sub" data-key="${key}" data-sub="${n}" class="${n === p[0] ? 'active' : ''}">${n}</button>`).join('')}</nav>`; body = secretariatPage(t[0], t[1], p[1], false, false); }
  else body = `<section class="sec-page"><div class="sec-grid"><div class="sec-wide">${bodyHtml(v, cur[0])}</div></div></section>`;
  const nav = tabs.length > 1 ? `<nav class="sub-tabs house">${tabs.map(([t, n]) => `<button data-action="eco-set" data-k="bodyTab" data-v="${t}" class="${t === cur[0] ? 'active' : ''}">${n}</button>`).join('')}</nav>` : '';
  return { name: v.H.name, sub: `${v.H.pays}${v.dir ? ` · ${esc(v.dir.name)}` : ''}`, nav: nav + sub, body };
}
function ministryHtml(host) {
  for (const k in viewCache) delete viewCache[k];
  // Grand ministère fusionné : ses portefeuilles (le sien, puis ceux des ministères sans siège qu'il porte), chacun avec ses pages
  const ports = [...portfoliosOf(host), ...MINISTRY_HQ.light.filter(m => ministryHost(m) === host && state.offices.some(o => OFFICE_TYPES[o.type].ministry === m))]; // une école ou un tribunal ouverts sans ministère : leurs pages sont chez leur hôte
  ui.portfolio = ui.portfolio || {};
  const id = ports.includes(ui.portfolio[host]) ? ui.portfolio[host] : host;
  const b = BUREAUS.find(x => x.id === host), secs = ministrySecs(id); // les entreprises seules : plus de corps à régler
  const cur = secs.find(([n]) => n === ui.secs[id]) ? ui.secs[id] : secs.find(([n]) => n === SEC_RENAMED[id + '|' + ui.secs[id]]) ? SEC_RENAMED[id + '|' + ui.secs[id]] : secs[0][0];
  const n = ports.reduce((t, p) => t + visibleDossiers(p).length, 0);
  const portTabs = ports.length > 1 ? `<nav class="portfolios"><span>Portefeuilles</span>${ports.map(p => { const k = visibleDossiers(p).length;
    return `<button data-action="open-portfolio" data-id="${host}" data-pid="${p}" class="${p === id ? 'active' : ''}">${bureauName(p)}${k ? ` <span class="badge">${fmt(k)}</span>` : ''}</button>`; }).join('')}`
    + `<small>${fmt(ports.length)} portefeuilles : efficacité ${fmtP(hqFactor(host) * 100)} %. Bâtir un siège en détache un.</small></nav>` : '';
  let portNote = '';
  if (id !== host) {
    const type = hqType(id), p = topProjects().find(x => x.type === type);
    portNote = `<p class="portfolio-note">${hqStatus(id)}${BLOCKED_WITHOUT_HQ[id] ? ` <b>Bloqué sans siège :</b> ${BLOCKED_WITHOUT_HQ[id]}.` : ''} `
      + (p ? `${PROJECTS[type].name} : <a href="#" data-action="open-project" data-id="${p.id}">${statusText(p)}</a>` : button('prepare', `Préparer : ${PROJECTS[type].name.toLowerCase()}`, `data-type="${type}"`)) + '</p>';
  }
  const tabs = secs.map(([name]) => {
    const k = visibleDossiers(id).filter(d => DOSSIER_SEC[d.type] === name).length;
    return `<button data-action="open-sec" data-id="${id}" data-sec="${name}" class="${name === cur ? 'active' : ''}">${name}${k ? ` <span class="badge">${fmt(k)}</span>` : ''}</button>`;
  }).join('');
  // Seconde rangée : les pages de la direction ouverte (s'il y en a plusieurs)
  const pages = dirPages(secs.find(([x]) => x === cur));
  const subKey = id + '|' + cur;
  const page = pages.find(([x]) => x === (ui.subs || {})[subKey]) || pages[0];
  const subTabs = pages.length > 1 ? `<nav class="sub-tabs">${pages.map(([pn]) => `<button data-action="open-sub" data-key="${subKey}" data-sub="${pn}" class="${pn === page[0] ? 'active' : ''}">${pn}</button>`).join('')}</nav>` : '';
  const body = secretariatPage(id, cur, page[1], false, cur === 'Secrétariat général' && page === pages[0]);
  return `
    <div class="bureau-head">
      <h2>${id === 'governor' ? 'Cabinet' : b.name}</h2><span class="sub">${b.group === 'Institutions' ? 'Institution' : 'Ministère'} · ${b.role}</span>
      ${n ? `<span class="badge">${fmt(n)} dossier${n > 1 ? 's' : ''}</span>` : ''}
      ${id === host && founded(id) && !hqBuilt(id) ? `<span class="stamp flat amber" title="${esc(hqStatus(id))}">Bureaux de fortune · ${fmtP(hqFactor(id) * 100)} %</span>` : ''}
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>${portTabs}${portNote}
    <div class="bureau-body binder"><nav class="sec-tabs">${tabs}</nav>${subTabs}<div class="sec-content">${body}</div></div>`;
}

function bureauHtml(id) {
  if (id === 'construction') return constructionHtml();
  if (id === 'agencies') return agenciesPageHtml();
  if (SECRETARIATS[id]) return ministryHtml(id);
  const b = BUREAUS.find(x => x.id === id);
  // Une institution : un dossier dont chaque section est une page (pas d'OPEX ni de CAPEX propres)
  const tabs = b.group === 'Institutions' ? '' : BUREAU_TABS.map((t, i) =>
    `<button data-action="tab" data-tab="${i}" ${i === 3 && !BUREAU_REFORMS[id] ? 'disabled title="Pas de réforme dans le prototype"' : ''} class="${i === ui.tab ? 'active' : ''}">${t}</button>`).join('');
  if (b.group === 'Institutions') ui.tab = 0;
  const n = id === 'governor' ? 0 : visibleDossiers(id).length;
  return `
    <div class="bureau-head">
      <h2>${id === 'governor' ? 'Cabinet' : b.name}</h2><span class="sub">${b.group === 'Institutions' ? 'Institution' : 'Ministère'} · ${b.role}</span>
      ${tabs ? `<div class="tabs">${tabs}</div>` : ''}
      ${n ? `<span class="badge">${fmt(n)} dossier${n > 1 ? 's' : ''}</span>` : ''}
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body${id === 'council' ? ' plain' : ''}">${bureauTabHtml(id, ui.tab)}</div>`;
}

// Un seul gabarit pour tous les bureaux : chaque bureau n'apporte que ses données.
// Résumé exécutif = en-tête commun (indicateurs, dossiers) + vue propre au bureau.
// L'annuaire du Conseil (page Personnalités, ui_council.js) : une carte d'identité par personnalité (visage à gauche, état civil à droite), sa page au clic
// Un visage générique, toujours le même pour un même nom : une silhouette à l'encre, sans traits
const PORTRAITS = {
  women: ['Kemi', 'Awa', 'Binta', 'Ifé', 'Oumi', 'Nandi', 'Lindiwe', 'Folami', 'Amina', 'Rehema', 'Mwanaisha', 'Salma', 'Zuhura', 'Wanjiru', 'Achieng', 'Njeri', 'Atieno', 'Wairimu'],
  back: ['#d9c79b', '#c9cfc4', '#dcc3ad', '#c5cdd4', '#d6cfa8'],
  hair: { // derrière la tête, puis devant
    w: [['', '<path d="M30 47c-4-22 6-33 20-33s24 11 20 33c-3-9-9-13-20-13s-17 4-20 13z"/><path d="M36 18c-9-8 4-15 14-10 9-6 23 1 14 10z"/>'],
      ['<circle cx="50" cy="38" r="26"/>', ''],
      ['', '<path d="M31 46c-2-17 6-26 19-26s21 9 19 26c-4-8-9-11-19-11s-15 3-19 11z"/><circle cx="50" cy="15" r="8"/>'],
      ['<path d="M27 40c0-17 9-25 23-25s23 8 23 25l3 34H24z"/>', '']],
    m: [['', '<path d="M31 43c-2-15 6-23 19-23s21 8 19 23c-4-7-8-9-19-9s-15 2-19 9z"/>'],
      ['', '<path d="M31 37l2-17c9-5 25-5 34 0l2 17c-10-4-28-4-38 0z"/>'],
      ['<circle cx="50" cy="38" r="22"/>', ''],
      ['', '<path d="M28 38c-2-13 9-22 22-22s24 9 22 22c-7-6-14-3-22-8-8 5-15 2-22 8z"/><path d="M33 26c10 4 24 4 34 0" fill="none" stroke="#f1ecdf" stroke-width="1.5"/>']],
  },
  dress: ['<path d="M8 130c0-30 14-42 32-46l10 9 10-9c18 4 32 16 32 46z"/><path d="M50 93v37M40 84l10 9 10-9" fill="none" stroke="#f1ecdf" stroke-width="1.6"/>',
    '<path d="M4 130c0-34 18-44 36-46 4 6 16 6 20 0 18 2 36 12 36 46z"/><path d="M38 86c3 14 21 14 24 0M50 98v18" fill="none" stroke="#f1ecdf" stroke-width="1.6"/>',
    '<path d="M12 130c0-28 12-40 28-44l10 14 10-14c16 4 28 16 28 44z"/><path d="M40 86l10 30 10-30M50 116v14" fill="none" stroke="#f1ecdf" stroke-width="1.6"/>'],
};
function portraitSvg(name) {
  let h = 7;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const P = PORTRAITS, H = P.hair[P.women.includes(name.split(' ')[0]) ? 'w' : 'm'], [behind, front] = H[h % H.length];
  return `<svg class="portrait" viewBox="0 0 100 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="100" height="130" fill="${P.back[(h >>> 3) % P.back.length]}"/>`
    + `<g fill="#1e2430">${behind}</g><g fill="#5b4636"><path d="M42 58h16v24l-8 10-8-10z"/><ellipse cx="50" cy="45" rx="17.5" ry="21"/></g><g fill="#1e2430">${front}${P.dress[(h >>> 6) % P.dress.length]}</g></svg>`;
}
const personKey = p => 'person:' + encodeURIComponent(p.role + '|' + p.L.name);
const COUNCIL_GROUPS = ['Gouvernement', 'Directeurs', 'Chefs de district', 'Entreprises publiques', 'Sociétés privées', 'Négociants'];
const competenceDots = n => `<span class="dots" title="Compétence ${fmt(n)} sur 5">${'●'.repeat(n)}${'○'.repeat(5 - n)}</span>`;
const peopleHtml = xs => '<div class="people" data-limit="12">' + xs.map(p => { const L = p.L, R = (L.record || []).slice(-1)[0];
  return `<div class="person" data-card-click="${personKey(p)}" title="Ouvrir sa page">${portraitSvg(L.name)}<div class="person-id"><b>${esc(L.name)}</b><span class="role">${esc(p.role)}</span>`
    + `<dl><dt>Peuple</dt><dd>${esc(L.ethnicity)}</dd><dt>Âge</dt><dd>${fmt(L.age)} ans</dd><dt>Compétence</dt><dd>${competenceDots(L.competence)}</dd><dt>Fortune</dt><dd>${fmt(L.fortune)}</dd>`
    + `${R ? `<dt>Objectifs ${R.year}</dt><dd>${fmt(R.met)} sur ${fmt(R.total)}</dd>` : ''}</dl></div></div>`; }).join('') + '</div>';
// La page d'une personne : qui elle est, ce qu'elle dirige, et ce que le jeu a gardé de ses décisions
function personPageHtml(id) {
  const [role, name] = decodeURIComponent(id).split('|'), p = personalities().find(x => x.role === role && x.L.name === name);
  if (!p) return '';
  const L = p.L, ref = p.ref || {}, facts = [['Peuple', esc(L.ethnicity)], ['Âge', `${fmt(L.age)} ans`], ['Compétence', `${competenceDots(L.competence)} ${fmt(L.competence)} sur 5`], ['Fortune', fmt(L.fortune)]];
  let intro = '', link = '', cols = '';
  if (ref.ministry) {
    const J = (state.journal || []).filter(j => j.minister === L.name), since = J.length ? J[0].day : 0;
    const mine = J.filter(j => !/^Nomination/.test(j.what)).reverse();
    const carried = parapheurState().archive.filter(e => e.signed >= since && (e.ministry === ref.ministry || (e.ministry !== 'governor' && ministerOf(e.ministry) === L)));
    if (J.length) facts.unshift(['En poste depuis', DATE_LONG.format(dateOf(since))]);
    intro = ref.ministry === 'governor' ? 'Répond du territoire devant la commission de tutelle.' : esc((BUREAUS.find(b => b.id === ref.ministry) || {}).role || '');
    if (ref.ministry !== 'governor') link = goBtn('Voir le ministère', ref.ministry);
    const box = (t, rows, empty) => `<section><h4>${t}</h4>${rows.length ? `<ul class="person-list">${rows.map(([d, a, b]) => `<li><time>${shortDate(d)}</time><span>${esc(a)}<br><b>${esc(b)}</b></span></li>`).join('')}</ul>` : note(empty)}</section>`;
    cols = box('Au registre, en son nom', mine.map(j => [j.day, j.what, j.option]), 'Aucun choix inscrit à son nom.')
      + (ref.ministry === 'governor' ? '' : box('Venu de son ministère', carried.map(e => [e.signed, e.subject, e.choice]), 'Aucune pièce de son ministère n’a encore été décidée.'));
    if ((L.record || []).length) cols += `<section><h4>Ses objectifs</h4><ul class="person-list">${L.record.slice().reverse().map(r => `<li><time>${r.year}</time><span><b>${fmt(r.met)} atteints sur ${fmt(r.total)}</b>${r.missed.length ? `<br>Manqués : ${esc(r.missed.join(' ; '))}` : ''}</span></li>`).join('')}</ul></section>`;
  } else if (ref.district !== undefined) {
    const d = state.districts.find(x => x.id === ref.district);
    if (d) { facts.push(['Habitants', fmtP(districtPop(d))], ['Caisse du district', fmt(d.cash || 0)]); intro = 'Dirige l’administration locale : état civil, police, dispensaires, marchés et pistes de son territoire.'; }
  } else if (ref.enterprise) {
    const E = state.enterprises[ref.enterprise] || state[ref.enterprise] || {}, sites = publicSites(ref.enterprise).filter(f => !f.ruin);
    facts.push(['Trésorerie', fmt(E.cash || 0)]);
    intro = `${fmtSigned(LEADERS.competenceEffect * (L.competence - 3) * 100) === '0' ? 'Sa compétence ne change pas la production' : `Sa compétence change la production de ${fmtSigned(LEADERS.competenceEffect * (L.competence - 3) * 100)} %`}.`;
    if (sites.length) facts.push(['Sites', fmt(sites.length)]);
    link = button('open-enterprise', 'Voir l’entreprise', `data-type="${ref.enterprise}"`);
  } else if (ref.patron !== undefined) {
    const q = patronById(ref.patron), F = q ? firmsOf(q) : []; if (!q) return '';
    facts.push(['Argent à lui', fmt(Math.round(q.purse))], ['Maisons', fmt(F.length)]); if (!q.atelier && !q.country) facts.push(['Héritiers', q.heirs ? fmt(q.heirs) : 'aucun']); if (q.country) facts.push(['Venu de', MARKETS[q.country] ? MARKETS[q.country].name : 'l’étranger']); if (q.record) facts.push(['Condamnations', fmt(q.record)]);
    intro = patronSay(q); link = groupBtn(q);
    const E = groupState().log.filter(e => e.p === q.id).slice(0, 6); if (E.length) cols = `<section><h4>Son histoire</h4><ul class="person-list">${E.map(e => `<li><time>${shortDate(e.day)}</time><span>${esc(e.t)}</span></li>`).join('')}</ul></section>`;
  }
  return `<div class="card person-page">${button('card-close', '✕', 'class="close" title="Fermer (Échap)"')}<aside>${portraitSvg(L.name)}</aside>`
    + `<div class="person-text"><h2>${esc(L.name)}</h2><p class="role">${esc(p.role)}</p>${intro ? `<p>${intro}</p>` : ''}<dl class="person-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${cols ? `<div class="person-cols">${cols}</div>` : ''}${link ? `<p class="person-link">${link}</p>` : ''}</div></div>`;
}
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
  return hq && !(founded(id) && !hqBuilt(id) && !ministryHost(id)) ? head + `<p class="note">${hq}</p>` : head; // les bureaux de fortune se lisent au tampon, à côté du nom
}
function ministryHeader_(id) {
  const loyal = loyaltyOf(id);
  const need = opexNeed(id);
  const items = [
    ['Confiance du ministre', `<span title="${esc(trustWhy(id))}">${trustWord(id)}</span>`, loyal < LOYALTY.warnBelow ? 'neg' : ''],
    ['Fonctionnement', need ? `${fmt(opexRunning(id))} / mois (${fmt(funded(id) * 100)} %)` : 'aucun service', need && funded(id) < 1 ? 'neg' : ''],
    ...(id === 'works' && worksStaffPaid() ? [['Personnel de chantier (en capital)', `${fmt(worksStaffPaid())} / mois`]] : []),
    ['Chantiers', fmt(topProjects().filter(p => p.ministry === id && p.status === 'active').length)],
  ];
  const held = heldProjects().filter(p => p.ministry === id).length;
  if (held) items.push(['Suspendus : fonds', fmt(held), 'neg']);
  if (id === 'works') { const W = worksCapState(), cap = W.cap || worksCapAmount(); items.push([`Plafond ${W.year}`, `${fmt(W.spent)} / ${fmt(cap)}`, W.spent >= cap ? 'neg' : '']); }
  if (id === 'holdings') { const E = entCapState(), cap = E.cap || entCapAmount(); items.push([`Subventions ${E.year}`, `${fmt(E.spent)} / ${fmt(cap)}`, E.spent >= cap ? 'neg' : '']); }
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
        ${row(d.noPenalty ? 'Autre choix' : 'Si refus', d.refusal + (Object.keys(d.groups || {}).length ? ` Mécontentement : ${Object.entries(d.groups).map(([g, v]) => `${GROUPS[g].toLowerCase()} +${fmt(v)}`).join(', ')}.` : '') + (d.noPenalty ? '' : ' Le ministre perdra confiance.'))}
      </table>
      <p>${button('dossier-accept', d.acceptLabel || 'Accepter', `data-id="${d.id}"`)} ${button('dossier-postpone', `Reporter (${fmt(DOSSIER.postponeWeeks)} sem.)`, `data-id="${d.id}"`)} ${button('dossier-refuse', d.refuseLabel || 'Refuser', `data-id="${d.id}"`)}${d.type === 'entLoss' ? ' ' + button('open-enterprise', `Fiche : ${ENTERPRISES[d.data.type].name} (pour fermer)`, `data-type="${d.data.type}"`) : ''}${SECRETARIATS[d.ministry] ? ' ' + button('open-sec', `Ouvrir : ${bureauName(d.ministry)} › ${DOSSIER_SEC[d.type] || 'Secrétariat général'}`, `data-id="${d.ministry}" data-sec="${DOSSIER_SEC[d.type] || 'Secrétariat général'}"`) : ''}</p>
    </div>`).join('') + '</div>';
}

// OPEX : besoin, payé (montant voté), consommé, effet du financement
function opexLine(id) {
  const o = MINISTRY_OPEX[id];
  const need = opexNeed(id);
  const share = budgetShare(id);
  let detail = '';
  if (founded(id)) detail = Object.entries(crewOf(id)).filter(([, n]) => n > 0).map(([q, n]) => `${fmt(n)} ${q}`).join(', ');
  if (o.corps) detail += '<br>personnel de chantier : ' + Object.keys(state.corps).map(q => `${fmtP(corpsAtWork(q))} ${q} au travail sur ${fmtP(corpsHired(q))} inscrits`).join(', ') + `, ${fmtP(state.worksTechs || 0)} T` + (state.corpsDismissed ? ' (renvoyé)' : '') + ` ; compté en capital (${fmt(worksStaffPaid())} / mois), pas au fonctionnement`;
  if (o.offices) detail = state.offices.filter(x => !x.district && OFFICE_TYPES[x.type].ministry === id).map(x => `${OFFICE_TYPES[x.type].name} (${cellName(x)})`).join(', ');
  if (o.carts) detail = `${fmt(totalCarts())} charretiers, rattachés aux entrepôts`;
  if (o.defense) { const D = state.defense; detail = D ? defenseCorpsIds().map(c => `${DEFENSE.corps[c].name.toLowerCase()} : ${fmtP(D.staff[c].Q)} Q, ${fmtP(D.staff[c].N)} N`).join(' ; ') + ` (plafond ${fmtP(D.cap.Q)} Q, ${fmtP(D.cap.N)} N)` : ''; }
  if (o.diplomats) detail = `${fmtP(state.diplomats)} envoyé${state.diplomats > 1 ? 's' : ''} (D) ${button('recruit-diplomat', `Recruter un envoyé, ${fmt(WAGES.D)} par mois`)}`;
  if (o.immigration && immigrationOpen()) detail += `, bureau de l’immigration${contractPremiumMonth() ? ` et supplément des contractuels (${fmt(contractPremiumMonth())})` : ''}`;
  // Postes vacants du ministère
  const posts = (state.labor && state.labor.posts[id]) || {};
  const vac = Object.keys(posts).filter(q => state.labor.fill[q] < 1).map(q => `${fmtP(posts[q] * (1 - state.labor.fill[q]))} ${q}`);
  if (vac.length) detail += `<br><span class="warn">Postes vacants : ${vac.join(', ')} (service à ${fmt(staffed(id) * 100)} %)</span>`;
  // Lot R8 : une part du fonctionnement est achetée en biens, au marché
  { const W = state.adminWk, tot = Object.keys(MINISTRY_OPEX).reduce((t, x) => t + opexRunning(x), 0), mine = tot > 0 ? opexRunning(id) / tot : 0;
    if (W && opexRunning(id) > 0) detail += `<br><b>Achats de l’administration</b> : ${fmt(ADMIN_CONSUMPTION.share * 100)} % du fonctionnement, ${fmt(opexRunning(id) * ADMIN_CONSUMPTION.share)} / mois (meubles, uniformes et bois scié) ; la semaine dernière ${fmt(W.spent * mine * WEEKS_PER_MONTH)} / mois achetés` + (W.spent < W.budget * 0.98 ? `<span class="warn"> : ${fmt((W.budget - W.spent) * mine * WEEKS_PER_MONTH)} / mois sans bien à acheter, resté au Trésor</span>` : '');
  }
  const effect = id === 'commerce' ? `${fmt(cartsInService())} / ${fmt(totalCarts())} charrettes` : `${fmt(efficiency(id) * 100)} %`;
  return `<tr>
    <td><b>${bureauName(id)}</b><br><small>${o.label} : ${detail}</small></td>
    <td>${fmt(need)}</td>
    <td>${fmt(share * 100)} %<br><small>${voteNow() && voteNow().by[id] ? `${fmt(Math.round(voteNow().by[id].opex / 12))} / mois votés` : 'en entier, jusqu’au premier budget'}</small></td>
    <td>${fmt(opexConsumed(id))}</td>
    <td>${o.effect} : ${effect}</td></tr>`;
}

function opexHtml(id) {
  const ids = id === 'finance' ? Object.keys(MINISTRY_OPEX) : MINISTRY_OPEX[id] ? [id] : [];
  if (!ids.length) return note('Ce bureau n’a pas encore de service à faire fonctionner : rien à financer.');
  let html = '<table class="grid opex"><tr><th>Service</th><th>Besoin / mois</th><th>Payé</th><th>Consommé</th><th>Effet</th></tr>';
  html += ids.map(opexLine).join('');
  if (ids.length > 1) {
    const need = ids.reduce((s, x) => s + opexNeed(x), 0), used = ids.reduce((s, x) => s + opexConsumed(x), 0);
    html += `<tr><td><b>Total</b></td><td><b>${fmt(need)}</b></td><td></td><td><b>${fmt(used)}</b></td><td></td></tr>`;
  }
  html += '</table>';
  html += note(`Le budget voté en octobre fixe le montant de l’année ; une rallonge se demande au parapheur. Sous ${fmt(BUDGET.underfundedBelow * 100)} %, la confiance du ministre baisse chaque semaine.`);
  return html;
}

// CAPEX : projets du bureau, coûts prévus face aux engagés (Finances : tous les projets)
function capexHtml(id) {
  const list = topProjects().filter(p => statePaid(p) && (id === 'finance' || p.ministry === id));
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
  return '<div class="kpis even">' + items.map(([l, v, cls]) => `<div><span>${l}</span><b class="${cls || ''}">${v}</b></div>`).join('') + '</div>';
}

// Les missions de cinq ans (page du Cabinet) : la force de bâtir en tête, puis les six missions, leurs cibles et leurs chantiers (sim_quinquennat.js)
function fiveHtml() {
  const A = fiveAhead(), i = fiveIndex(), G = fiveGroups(), n = v => fmt(Math.round(v)), P = fiveState().past[0], held = fiveHeld().length;
  const card = k => {
    const m = fiveMission(k), S = fiveSecretary(k), W = G.filter(g => g.k === k), s = f => W.reduce((t, g) => t + g[f], 0), bar = v => `<i class="fvb"><i style="width:${Math.round(v * 100)}%"></i></i>`;
    return `<section class="fv"><h4>${m.M.name}<b>${fmtP(Math.floor(m.v * 100))} %</b></h4><p class="sub">${S.name ? `${esc(S.name)}, secrétaire ${SECRETARIES[S.G].short}` : 'Suivie par le Cabinet, faute de secrétaire'}</p>`
      + m.L.map(x => { const t = x.l.build && !x.ok && x.l.build(); return `<div class="fvl"><span>${x.l.name}</span><b class="${x.ok ? 'pos' : ''}">${x.l.say(x.now)} <small>${x.l.max ? 'au plus' : 'sur'} ${x.l.say(x.want)}</small></b>${bar(x.v)}${x.ok ? '<em class="pos">tenu</em>' : t ? `<a href="#" class="lk" data-action="prepare" data-type="${t}">Bâtir</a>` : x.l.go ? goBtn('Voir', ...x.l.go.slice(1)) : '<em></em>'}</div>`; }).join('')
      + `<p class="fvw">${W.length ? `Chantiers : ${fmtP(s('done'))} finis, ${fmtP(s('going'))} en cours, ${fmtP(s('wait'))} en attente${s('held') ? `, <span class="warn">${fmtP(s('held'))} retenus</span>` : ''}` : 'Aucun chantier'}</p></section>`;
  };
  return `<h3>Missions</h3>` + (A ? finTile([['Recettes par mois', n(A.inc)], ['Fonctionnement par mois', n(A.run)], ['Reste pour bâtir', n(A.left), A.left < A.floor ? 'warn' : ''], ['Après les chantiers partis', n(A.after), A.after < A.floor ? 'warn' : ''], ['Seuil des secrétaires', n(A.floor)], ['Chantiers retenus', fmtP(held), held ? 'warn' : '']]) : '')
    + `<p class="sub">De ${FIVE.from + i * FIVE.years} à ${fiveEnd(i)}. ${P ? `Avant : ${fmtP(Object.values(P.res).filter(v => v >= 0.9995).length)} missions tenues sur ${fmtP(Object.keys(FIVE_MISSIONS).length)}. ` : ''}Un chantier qui laisserait moins du tiers des recettes pour bâtir est retenu. Vous pouvez passer outre.</p><div class="fvs">${Object.keys(FIVE_MISSIONS).map(card).join('')}</div>`;
}
// Le suivi des chantiers : une ligne par bâtiment, tous ses chantiers comptés ; le détail au clic
function fiveWorksHtml() {
  const G = fiveGroups(), n = v => v >= 1 ? fmt(Math.round(v)) : '—', g = G.find(x => x.type === ui.fiveType), c = v => v ? fmtP(v) : '—';
  const why = x => { const L = x.L.filter(p => p.status !== 'done' && (p.status === 'planned' || (p.blockers || []).length) && !p.working), R = {}; for (const p of L) { const t = p.status === 'planned' ? `prévu pour ${p.planYear}` : p.fiveHold ? 'retenu par un secrétaire' : plainText(p.blockers[0]).split(/ : |, | \(/)[0]; R[t] = (R[t] || 0) + 1; } const [t] = Object.entries(R).sort((a, b) => b[1] - a[1]); return t ? `${cap1(t[0])}${t[1] > 1 ? ` (${fmtP(t[1])})` : ''}` : ''; };
  const name = t => t === 'road' ? 'Pistes et routes' : PROJECTS[t].name, tot = f => G.reduce((t, x) => t + x[f], 0);
  if (g) return `<h3>Suivi des chantiers</h3><p><a href="#" class="lk" data-action="five-see" data-type="${g.type}">Tous les chantiers</a></p><h4>${name(g.type)} : ${fmtP(g.L.length)}</h4>${g.held > 1 ? `<p>${button('five-over', `Passer outre pour les ${fmtP(g.held)} retenus`, `data-type="${g.type}" class="small"`)}</p>` : ''}<table class="grid even free" data-limit="14"><tr><th>Lieu</th><th>État</th><th>Reste à payer</th><th>Ensuite, par mois</th><th>Ce qui bloque</th><th></th></tr>${g.L.slice().sort((a, b) => (a.status === 'done') - (b.status === 'done')).map(p => `<tr class="${p.status === 'done' ? 'old' : ''}"><td><a href="#" class="lk" data-action="open-project" data-id="${p.id}">${p.type === 'road' ? esc(p.name) : cityName(cellAt(p.x, p.y))}</a></td><td>${p.status === 'active' ? `${fmtP((p.progress || 0) * 100)} %${p.eta ? `, vers le ${shortDate(p.eta)}` : ''}` : statusText(p)}</td><td>${p.status === 'done' ? '—' : n(projectLeft(p))}</td><td>${n(fiveRun(p))}</td><td>${p.status === 'done' || p.working ? '' : cap1((p.blockers || [])[0] || '')}</td><td>${p.fiveHold ? button('five-over', 'Passer outre', `data-id="${p.id}" class="small"`) : ''}</td></tr>`).join('')}</table>`;
  const X = fiveMoney(), band = finTile([['Prévu et commandé, à payer', n(X.cost)], ['Payable aujourd’hui', n(Math.min(X.cost, X.now))], ['Sans financement', n(X.short), X.short >= 1 ? 'warn' : ''], ['À trouver au-delà d’un an', n(X.never), X.never >= 1 ? 'warn' : '']]);
  return `<h3>Suivi des chantiers</h3>${band}${G.length ? `<table class="grid even free" data-limit="13"><tr><th>Programme</th><th>Mission</th><th>Finis</th><th>En cours</th><th>En attente</th><th>Retenus</th><th>Reste à payer</th><th>Ensuite, par mois</th><th>Ce qui bloque</th></tr>${G.map(x => `<tr><td><a href="#" class="lk" data-action="five-see" data-type="${x.type}">${name(x.type)}</a></td><td>${FIVE_MISSIONS[x.k].short}</td><td>${c(x.done)}</td><td>${c(x.going)}</td><td>${c(x.wait)}</td><td class="${x.held ? 'warn' : ''}">${c(x.held)}</td><td>${n(x.cost)}</td><td>${n(x.run)}</td><td>${why(x)}</td></tr>`).join('')}<tr class="tot"><td><b>En tout</b></td><td></td>${['done', 'going', 'wait', 'held'].map(f => `<td><b>${c(tot(f))}</b></td>`).join('')}<td><b>${n(tot('cost'))}</b></td><td><b>${n(tot('run'))}</b></td><td></td></tr></table>` : ''}${note(`${G.length ? '' : 'Aucun chantier depuis le début de la période. '}Les chantiers payés par l’État depuis janvier ${FIVE.from + fiveIndex() * FIVE.years}. Ceux des agences, des districts et des sociétés sont chez eux.`)}`;
}
// Ce qu'une commande enlève à la force de bâtir, dans la fiche de commande
function fiveMoneyHtml(cost) {
  const X = fiveMoney(cost); if (X.short < 1) return '';
  return `<p><small class="warn">Sans financement : avec cette commande, ${fmt(Math.round(X.cost))} de chantiers à payer, et ${fmt(Math.round(X.now))} pour les payer aujourd’hui. ${X.never >= 1 ? `Même dans un an, il manquerait ${fmt(Math.round(X.never))}.` : 'Le reste viendra des recettes, dans l’année.'}</small></p>`;
}
function fiveOrderHtml(type, qty, p) {
  const A = fiveAhead(), run = fiveRun({ ...(p || {}), type }) * qty; if (!A || run < 1) return '';
  const left = A.after - run, bad = left < A.floor && !fiveAsked().has(type); return `<p><small${bad ? ' class="warn"' : ''}>Ensuite, ${fmt(Math.round(run))} par mois pour le faire tourner. Il restera ${fmt(Math.round(left))} par mois pour bâtir${bad ? `, sous le seuil de ${fmt(Math.round(A.floor))} : ${fiveSecretary(fiveOf(type)).who} le retiendra` : ''}.</small></p>`;
}
// Le Mandat (page fixe du Cabinet) : le calendrier de la Commission, une demande à la fois (MANDATE, sim_commission.js), puis, en une ligne, les sièges qu'elle n'exige pas
function urgentMissionsHtml() {
  const now = mandateNow(), M = mandateState(), letter = now && affState().open.some(a => a.key === 'mandate:' + now.id);
  const prep = t => button('prepare', 'Préparer', `data-type="${t}" class="small"`), work = p => p.status !== 'active' ? `<span title="${esc((p.blockers || []).join(' ; '))}">${statusText(p)}</span>` : `${fmt(p.progress * 100)} %${p.working || !(p.blockers || []).length ? p.eta ? `, fini vers le ${shortDate(p.eta)}` : '' : ' ' + blockStamp(p.blockers)}`; // en une ligne : la page tient sur un écran
  const rows = MANDATE.map(s => {
    const st = mandateStep(s), L = mandateParts(s), late = st !== 'done' && mandateDue(s) < state.day, todo = L.find(x => x.st === 'todo'), P = L.filter(x => x.p).map(x => x.p);
    const etat = st === 'done' ? `tenu${M.done[s.id] > 0 ? ` en ${monthName(M.done[s.id])}` : ''}` : (late ? '<span class="stamp flat">En retard</span> ' : s === now ? '<span class="stamp flat amber">Demandé</span> ' : '')
      + (P.length ? P.map(p => `${L.length > 1 ? `<span title="${esc(p.name)}">${esc(p.name.replace(/^(Bureau|Agence|Service|Entrepôt) (de la |de l’|du |des |de )?/, '').replace(/^./, c => c.toUpperCase()))}</span> : ` : ''}${work(p)}`).join('<br>') : s.more && (s === now || st === 'active') ? `${fmtP(L[0].q)} sur ${fmtP(L[0].goal)}` : L[0].post ? `ouvre vers le ${shortDate(L[0].post.openDay)}` : s === now || late ? '' : 'plus tard');
    const act = st === 'done' ? '' : s === now && letter ? button('para-open', 'Lire la lettre', `data-key="aff:mandate:${s.id}" class="small"`) : todo && todo.types.length ? prep(todo.types[0]) : P.length ? button('open-project', 'Fiche', `data-id="${P[0].id}" class="small"`) : s.more ? goBtn('Immigration', 'interior', undefined, undefined, 'Immigration') : s.id === 'abroad' ? goBtn('Nos postes', 'foreign', 'Nos postes', 'Nos postes') : '';
    return `<tr class="${st === 'done' ? 'old' : s === now ? 'now' : ''}"><td>${mandateWhen(s)}</td><td><b>${s.want}</b></td><td>${s.opens}</td><td>${etat}</td><td>${act}</td></tr>`;
  });
  const asked = MANDATE.flatMap(s => (s.build || []).flat()), free = [...Object.keys(MINISTRY_HQ.essential), ...Object.keys(MINISTRY_HQ.peripheral)].filter(id => !hqBuilt(id) && !asked.includes(hqType(id)));
  return `<h3>Mandat</h3><p class="sub">La Commission fait une demande à la fois ; la suivante part dès que la précédente est en chantier. La date est une limite : une échéance manquée pèse sur l’avis de décembre.</p>`
    + `<table class="grid text mandate" data-limit="13"><tr><th>Avant</th><th>Elle demande</th><th>Ce que cela ouvre</th><th>État</th><th></th></tr>${rows.join('')}</table>`
    + (free.length ? `<p class="sub">Sans date, à bâtir quand vous voulez : ${free.map(id => { const p = topProjects().find(x => x.type === hqType(id) && x.status !== 'done'), why = founded(id) ? `${id === 'governor' ? 'Le Gouverneur' : 'Le ministère ' + duMinistere(id)} quitte ses bureaux de fortune (${fmt(hqFactor(id) * 100)} % de capacité aujourd’hui)` : `Détache le ministère ${duMinistere(id)}, aujourd’hui un portefeuille ${duMinistere(ministryHost(id))}`; return `<a href="#" class="lk" title="${esc(why)}" data-action="${p ? 'open-project' : 'prepare'}" ${p ? `data-id="${p.id}"` : `data-type="${hqType(id)}"`}>${lowerFirst(PROJECTS[hqType(id)].name)}</a>${p ? ` (${statusText(p)})` : ''}`; }).join(', ')}.</p>` : '');
}
// Une alerte : un lien qui mène là où l'on agit, et « masquer un mois »
// Le bouton « Recapitaliser de X » (la Société manque de capital) : si le Trésor n'a pas X, il propose ce qu'il peut verser et le dit
function recapitalizeButton(amount) {
  const room = Math.max(0, Math.floor(spendableCapital()));
  return room >= amount ? button('recapitalize', `Recapitaliser de ${fmt(amount)}`, `data-amount="${amount}" class="small"`)
    : button('recapitalize', `Recapitaliser de ${fmt(room)}`, `data-amount="${amount}" class="small" title="Il en faudrait ${fmt(amount)} : le Trésor ne peut verser que ${fmt(room)}"`) + ` <small class="warn">le Trésor ne peut pas verser ${fmt(amount)}</small>`;
}
function alertLink(a) {
  const g = a.go || {};
  const attrs = Object.entries({ id: g.id, sec: g.sec, sub: g.sub, page: g.page, good: g.good, qty: g.qty }).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
  return `<a href="#" data-action="${g.action || 'goto'}" ${attrs}>${a.text}</a>`;
}
// Chez un ministre : une ligne et un lien vers ses affaires, qui se règlent au parapheur du Gouverneur
function recsLineHtml(ministry) {
  const n = parapheurQueue().filter(p => p.ministry === ministry).length;
  return n ? `<p>${fmt(n)} pièce${n > 1 ? 's' : ''} de ce ministère attend${n > 1 ? 'ent' : ''} au parapheur du Gouverneur ${button('para-open', 'Ouvrir le parapheur', 'class="small"')}</p>` : '';
}
// Le Cabinet : le mandat, le registre, les décisions prises et les rapports annuels. Ce qui attend une décision est au parapheur.
function governorSummary() {
  let html = '';
  if (!ministryShown('foreign')) { // sans Relations extérieures, une mission de prospection à la fois
    delete viewCache.foreign;
    const v = viewOf('foreign').sections;
    html = SEC_FN.govMission() + (v.get('Offres rapportées par les missions') || '') + (v.get('Comptes rendus des missions') || '');
  }
  return fiveHtml() + fiveWorksHtml() + urgentMissionsHtml() + agencyCabinetHtml() + secretariesHtml() + bilansArchiveHtml() + registreHtml() + decisionsHtml() + functioningReportsHtml() + annualReportsHtml() + html;
}
// Fondation de l'État : chaque institution et ministère, sa fondation (faite ou prévue), son responsable, ses bureaux et sa capacité
function foundingStateHtml() {
  let html = '<h4>Fondation de l’État</h4><table class="grid text"><tr><th>Institution</th><th>Fondation</th><th>Responsable</th><th>Bureaux</th><th>Capacité</th></tr>';
  for (const id of foundable()) {
    const F = (state.foundings || {})[id], when = foundingDayOf(id), L = ministerOf(id), host = ministryHost(id);
    const fond = F ? (F.done ? `fondé le ${shortDate(F.doneDay ?? F.day)}` : F.day > state.day ? `cérémonie le ${shortDate(F.day)}` : '<span class="stamp">Cérémonie à faire</span>') : when !== null ? `prévue le ${shortDate(when)}` : `à bâtir : ${PROJECTS[hqType(id)].name}`;
    const where = host ? `${host === 'governor' ? 'chez le Gouverneur' : 'au ministère ' + duMinistere(host)}` : hqBuilt(id) ? PROJECTS[hqType(id)].name : 'bureaux de fortune';
    html += `<tr><td>${id === 'governor' ? 'Gouverneur' : bureauName(id)}</td><td>${fond}</td><td>${F && F.done && L ? esc(L.name) + ` (${fmt(L.competence)}/5)` : '—'}</td><td>${where}</td><td>${Math.round(hqFactor(id) * 100)} %</td></tr>`;
  }
  return html + '</table>' + note(`Le Gouverneur, les Finances, l’Intérieur et les Travaux publics travaillent dès le débarquement, dans des bureaux de fortune (${fmt(FOUNDING.makeshift * 100)} % de capacité) ; leur cérémonie a lieu toutes les deux semaines. Les autres ministères sont fondés à la date du tableau, ou à l’achèvement de leur bâtiment : avant, ils sont un portefeuille de leur hôte et ne dépensent rien. Un ministère fondé passe à pleine capacité quand son bâtiment est achevé ; la compétence du responsable joue ${fmt(FOUNDING.ministerEffect * 100)} % par point autour de 3, sans dépasser la pleine capacité.`);
}
// Registre de l'État (ancien « Journal officiel ») : chaque nomination et chaque choix fondateur (date, ministère, ministre, option), le plus récent d'abord.
// Le vrai Journal officiel, un journal d'articles hebdomadaire, reste à concevoir.
function registreHtml() {
  const J = state.journal || [];
  let html = '<h3>Registre</h3><div class="registre">' + foundingStateHtml() + '<h4>Nominations et choix fondateurs</h4>';
  if (!J.length) return html + note('Rien n’est encore inscrit.') + '</div>';
  return html + '<table class="grid text"><tr><th>Date</th><th>Institution</th><th>Responsable</th><th>Objet</th><th>Décision</th></tr>'
    + J.slice().reverse().map(j => `<tr><td>${shortDate(j.day)}</td><td>${j.ministry === 'governor' ? 'Gouverneur' : bureauName(j.ministry)}</td><td>${esc(j.minister)}</td><td>${esc(j.what)}</td><td>${esc(j.option)}</td></tr>`).join('') + '</table></div>';
}
// Rapports annuels du Gouverneur (correctifs avant la v3, lot 5), consultables année par année
function annualReportsHtml() {
  const R = state.yearReports || { economy: [], enterprises: [] };
  let html = '<h3>Rapports annuels</h3>';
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
    + (E.districtGrants >= 0.5 ? row('dont dotations aux districts', fmtSigned(-E.districtGrants)) : '')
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

// Une ou plusieurs séries sur un même graphique, au dessin de la courbe du chômage : aire sous la première, filets de grille,
// axe à gauche (zéro compris), dates aux deux bouts, dernière valeur de chaque série dans la légende
function niceStep(span, n) { const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), k = raw / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p; }
function seriesChart(h, lines, o = {}) {
  if (h.length < 2) return note('La courbe se dessine après deux semaines.');
  const W = 600, H = 200, pad = 62, cls = ['s0', 's1', 's2'];
  const vals = lines.map(([, f]) => h.map(r => Number(f(r)) || 0));
  const all = vals.flat(), low = Math.min(...all), lo = o.min !== undefined ? Math.min(o.min, low) : Math.min(0, low), hi = Math.max(...all, lo + (o.min !== undefined ? 1 : 0.0001));
  const step = niceStep(Math.max(1e-9, hi - lo), 4), min = o.min !== undefined ? lo : Math.floor(lo / step) * step, max = Math.ceil(hi / step - 1e-9) * step;
  const d0 = h[0].day, d1 = h[h.length - 1].day, x = i => pad + (d1 > d0 ? (h[i].day - d0) / (d1 - d0) : i / (h.length - 1)) * (W - pad - 14), y = v => H - 24 - (v - min) / (max - min || 1) * (H - 38);
  const pts = v => v.map((u, i) => `${x(i).toFixed(1)},${y(u).toFixed(1)}`).join(' '), T = [];
  if (o.min !== undefined) T.push(min);
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) if (!T.length || y(T[0]) - y(v) > 12 || o.min === undefined) T.push(Math.abs(v) < step * 1e-6 ? 0 : v);
  const ticks = T.map(v => `<text x="${pad - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${fmt(v)}</text><line x1="${pad}" x2="${W - 14}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="${v === 0 && min < 0 ? 'zero' : 'grid'}"/>`).join('')
    + `<line x1="${pad}" x2="${pad}" y1="14" y2="${H - 24}" class="axis"/><line x1="${pad}" x2="${W - 14}" y1="${H - 24}" y2="${H - 24}" class="axis"/>`;
  const last = h.length - 1, n = o.year ? last : Math.min(4, last), marks = [...new Set(Array.from({ length: n + 1 }, (_, k) => Math.round(k * last / n)))], dates = marks.map((i, k) => `<line x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${H - 24}" y2="${H - 20}" class="axis"/><text x="${x(i).toFixed(1)}" y="${H - 7}" text-anchor="${k === marks.length - 1 ? 'end' : k ? 'middle' : 'start'}">${o.year ? (i ? dateOf(h[i].day - 2).getUTCFullYear() : 'auj.') : shortDate(h[i].day)}</text>`).join('');
  const base = Math.max(min, 0);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${lines.map(l => l[0]).join(', ')}">`
    + `<polygon points="${pts(vals[0])} ${x(last).toFixed(1)},${y(base).toFixed(1)} ${x(0).toFixed(1)},${y(base).toFixed(1)}" class="fill"/>` + ticks
    + vals.map((v, k) => `<polyline points="${pts(v)}" class="line ${cls[k]}"/>`).join('') + dates + '</svg>'
    + `<p class="legend">${lines.map(([l], k) => `<span class="k ${cls[k]}"></span> ${l} : <b>${fmt(vals[k][last])}</b>`).join(' ')}</p>`;
}
// Économie › Institut › Séries : séries hebdomadaires
function sparkline(values, color = 'var(--ink)') {
  if (values.length < 2) return '<svg class="spark"></svg>';
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1) * 200).toFixed(1)},${(38 - (v - min) / span * 34).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 200 40" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}

// Finances : comptes, réserve des entreprises, dette locale, arrêt en cascade
// Indice des prix du panier (Finances et Commerce)
function priceIndexHtml() {
  const h = state.cpiHist || [];
  return `<h3>Indice des prix</h3><table>${row('Indice du panier', `<b>${fmt(priceIndex() * 100)}</b> <small>(100 au départ)</small>`)}${row('Coût du panier de référence', fmtP(basketCost()) + ' par mois')}${row('Indice des salaires', fmt((state.wageIndex || 1) * 100) + ` · salaire N ${fmt(marketWage('N'))}`)}</table>`
    + (h.length > 1 ? sparkline(h.map(x => x.v * 100)) : '') + note(`Le panier de référence : ce que coûte à une famille de quatre le niveau de vie 4, logement compris, aux prix du jour. Les salaires ne le suivent pas : ils se fixent sur le marché du travail.`);
}
// Économie › Ménages : ce que gagne un ouvrier, et ce que cela achète ; la table à gauche, la courbe à droite
function wagesPricesHtml() {
  const inf = inflationYear(), H = (state.cpiHist || []).slice(-25), base = START.year, real = r => WAGES_BASE.N * (r.w || state.wageIndex || 1) / (r.v || 1), paid = r => WAGES_BASE.N * (r.w || state.wageIndex || 1), E = sitesByEnt();
  // Par qualification : ce que paient les entreprises, ce qu'elles proposent aux nouveaux, le barème de l'État
  const line = q => { let lo = Infinity, hi = 0, n = 0, open = 0; for (const [e, S] of E) { const k = S.reduce((t, f) => t + (f.wanted[q] || 0), 0); if (k < 1) continue; n += k; open += S.reduce((t, f) => t + ((f.open || {})[q] || 0), 0); lo = Math.min(lo, offerOf(e, q)); hi = Math.max(hi, offerOf(e, q)); } return { q, n, open, lo, hi, u: unemploymentOf(q) }; };
  const L = QS.map(line), t = `<table class="grid even"><tr><th></th><th>Payé en moyenne</th><th>Proposé aux nouveaux</th><th>Barème de l’État</th><th>Postes vides</th><th>Chômage</th></tr>${L.map(x => `<tr><td>${QUALIFICATIONS[x.q].split(' (')[0]} <small>(${x.q})</small></td><td>${x.n ? `<b>${fmtP(marketWage(x.q))}</b>` : '—'}</td><td>${x.n ? Math.round(x.lo) === Math.round(x.hi) ? fmtP(x.lo) : `${fmtP(x.lo)} à ${fmtP(x.hi)}` : '—'}</td><td>${fmtP(WAGES[x.q])}</td><td class="${x.open >= 1 ? 'warn' : ''}">${x.open >= 1 ? fmtP(x.open) : '—'}</td><td>${fmtP(x.u * 100)} %</td></tr>`).join('')}</table>`
    + `<table>${row('Prix habituel d’un N', `<b>${fmtP(usualWage('N'))}</b> <small>moyenne des entreprises, sans les mieux ni les moins bien payantes</small>`)}${state.snt ? row('Un charretier gagne', `${fmtP(driverPay())} <small>la Société suit le prix habituel, et son tarif avec</small>`) : ''}${row('Un N ne travaille pas pour moins de', `${fmtP(wageFloor('N'))} <small>${landHere() > familyFood() ? 'ce qu’il gagnerait sur sa terre' : 'les vivres de sa famille'}</small>`)}${row('Salaire réel d’un N', `<b>${fmtP(realWage('N'))}</b> <small>aux prix de ${base}</small>`)}${row('Prix, sur un an', inf === null ? '—' : `<b class="${inf > HOUSEHOLDS.inflationAlert ? 'warn' : ''}">${fmtSigned(Math.round(inf * 1000) / 10) || '0'} %</b>`)}</table>`;
  const c = H.length > 1 ? `<div class="chart-card"><p class="chart-title"><b>Salaire d’un N, payé et réel</b></p>${seriesChart(H, [['Salaire réel', real], ['Salaire payé', paid]], { min: Math.floor(Math.min(...H.map(real), ...H.map(paid))) - 10 })}</div>` : note('La courbe se dessine après deux mois.');
  return '<h3>Salaires et prix</h3>' + finSplit(t, c) + note('Chaque entreprise fixe ses salaires et commence au prix habituel de son district. Des postes vides : elle offre 1 % de plus chaque semaine et prend les ouvriers des autres, jusqu’à ce qu’un ouvrier lui rapporte. Qui perd les siens monte à son tour, ou s’arrête. Beaucoup de chômeurs : elle offre moins aux nouveaux. L’État rejoint le marché chaque janvier.');
}
