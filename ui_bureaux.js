'use strict';
// Rasi – interface : bureaux et ministères, Conseil, dossiers, recommandations, alertes, registre, rapports annuels.

// Un lien vers la page où l'information vit (une information, une page ; ailleurs, une ligne et ce lien)
const goBtn = (label, id, sec, sub, page, filter) => button('goto', label, Object.entries({ id, sec, sub, page, filter })
  .filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ') + ' class="small"');
// La page du marché du travail (où qu'elle vive)
const laborLink = label => goBtn(label, 'economy', 'Emploi', 'Vue d’ensemble');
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
    if (part === '@kpis') { out.push(`<div class="sec-wide">${ministryHeader(id)}${recsLineHtml(id)}${v.head}</div>`); continue; }
    if (part === '@dossiers') {
      const mine = visibleDossiers(id).filter(d => general || DOSSIER_SEC[d.type] === name);
      if (mine.length) out.push(`<div class="sec-wide">${dossiersHtml(id, mine)}</div>`);
      continue;
    }
    if (part === '@totals') { out.push(`<div>${totalsHtml(id)}</div>`); continue; }
    if (part === '@opex') { out.push(`<div class="sec-wide"><h3>Fonctionnement (OPEX)</h3>${opexHtml(id)}</div>`); continue; }
    if (part === '@capex') { out.push(`<div class="sec-wide"><h3>Chantiers portés (CAPEX)</h3>${capexHtml(id)}</div>`); continue; }
    if (part === '@reforms') { if (BUREAU_REFORMS[id]) out.push(`<div class="sec-wide">${BUREAU_REFORMS[id]()}</div>`); continue; }
    if (part.startsWith('@fn:')) { const [fn, ...arg] = part.slice(4).split(':'), h = SEC_FN[fn](id, arg.join(':')); if (h) out.push(`<div${WIDE_FN.has(fn) ? ' class="sec-wide"' : ''}>${h}</div>`); continue; }
    if (part === '@watch') { out.push(`<div class="sec-wide">${watchHtml(id)}</div>`); continue; }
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
function ministryHtml(host) {
  for (const k in viewCache) delete viewCache[k];
  // Grand ministère fusionné : ses portefeuilles (le sien, puis ceux des ministères sans siège qu'il porte), chacun avec ses pages
  const ports = portfoliosOf(host);
  ui.portfolio = ui.portfolio || {};
  const id = ports.includes(ui.portfolio[host]) ? ui.portfolio[host] : host;
  const b = BUREAUS.find(x => x.id === host), secs = SECRETARIATS[id];
  const cur = secs.find(([n]) => n === ui.secs[id]) ? ui.secs[id] : secs.find(([n]) => n === SEC_RENAMED[id + '|' + ui.secs[id]]) ? SEC_RENAMED[id + '|' + ui.secs[id]] : secs[0][0];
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
    const k = visibleDossiers(id).filter(d => DOSSIER_SEC[d.type] === name).length + (name === 'Importations' ? licPending().length : 0);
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
    </div>${id === 'governor' ? bannerHtml() : ''}
    <div class="bureau-body">${bureauTabHtml(id, ui.tab)}</div>`;
}

// Un seul gabarit pour tous les bureaux : chaque bureau n'apporte que ses données.
// Résumé exécutif = en-tête commun (indicateurs, dossiers) + vue propre au bureau.
// Le Conseil, comme annuaire : une carte d'identité par personnalité (visage à gauche, état civil à droite), sa page au clic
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
function councilHtml() {
  const list = personalities();
  let html = '';
  for (const g of COUNCIL_GROUPS) {
    const xs = list.filter(x => x.group === g);
    if (!xs.length) continue;
    html += `<h3>${g}</h3><div class="people" data-limit="16">` + xs.map(p => { const L = p.L, R = (L.record || []).slice(-1)[0];
      return `<div class="person" data-card-click="${personKey(p)}" title="Ouvrir sa page">${portraitSvg(L.name)}<div class="person-id"><b>${esc(L.name)}</b><span class="role">${esc(p.role)}</span>`
        + `<dl><dt>Peuple</dt><dd>${esc(L.ethnicity)}</dd><dt>Âge</dt><dd>${fmt(L.age)} ans</dd><dt>Compétence</dt><dd>${competenceDots(L.competence)}</dd><dt>Fortune</dt><dd>${fmt(L.fortune)}</dd>`
        + `${R ? `<dt>Objectifs ${R.year}</dt><dd>${fmt(R.met)} sur ${fmt(R.total)}</dd>` : ''}</dl></div></div>`; }).join('') + '</div>';
  }
  return html;
}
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
    const E = state.enterprises[ref.enterprise] || state[ref.enterprise] || {}, sites = state.facilities.filter(f => f.type === ref.enterprise && !f.firm && !f.ruin);
    facts.push(['Trésorerie', fmt(E.cash || 0)]);
    intro = `${fmtSigned(LEADERS.competenceEffect * (L.competence - 3) * 100) === '0' ? 'Sa compétence ne change pas la production' : `Sa compétence change la production de ${fmtSigned(LEADERS.competenceEffect * (L.competence - 3) * 100)} %`}.`;
    if (sites.length) facts.push(['Sites', fmt(sites.length)]);
    link = button('open-enterprise', 'Voir l’entreprise', `data-type="${ref.enterprise}"`);
  } else if (ref.firm !== undefined) {
    const x = state.firms.find(f => f.id === ref.firm), f = x && x.facilityId ? facilityById(x.facilityId) : null;
    if (x) { facts.push(['Activité', FACILITIES[x.type].name]); if (f) facts.push(['Lieu', esc(placeLabel(cellAt(f.x, f.y)))]); facts.push(['Trésorerie', fmt(x.cash)], ['Prêt à rembourser', x.loan >= 1 ? fmt(x.loan) : 'aucun']); }
    link = goBtn('Voir le secteur privé', 'economy', 'Secteur privé');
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
      <p>${button('dossier-accept', d.acceptLabel || 'Accepter', `data-id="${d.id}"`)} ${button('dossier-postpone', `Reporter (${fmt(DOSSIER.postponeWeeks)} sem.)`, `data-id="${d.id}"`)} ${button('dossier-refuse', d.refuseLabel || 'Refuser', `data-id="${d.id}"`)}${d.type === 'entLoss' ? ' ' + button('open-enterprise', `Fiche : ${ENTERPRISES[d.data.type].name} (pour fermer)`, `data-type="${d.data.type}"`) : ''}${SECRETARIATS[d.ministry] ? ' ' + button('open-sec', `Ouvrir : ${bureauName(d.ministry)} › ${DOSSIER_SEC[d.type] || 'Secrétariat général'}`, `data-id="${d.ministry}" data-sec="${DOSSIER_SEC[d.type] || 'Secrétariat général'}"`) : ''}</p>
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
  if (o.offices) detail = state.offices.filter(x => !x.district && OFFICE_TYPES[x.type].ministry === id).map(x => `${OFFICE_TYPES[x.type].name} (${cellName(x)})`).join(', ');
  if (o.carts) detail = `${fmt(totalCarts())} charretiers, rattachés aux entrepôts`;
  if (o.defense) { const D = state.defense; detail = D ? defenseCorpsIds().map(c => `${DEFENSE.corps[c].name.toLowerCase()} : ${fmtP(D.staff[c].Q)} Q, ${fmtP(D.staff[c].N)} N`).join(' ; ') + ` (plafond ${fmtP(D.cap.Q)} Q, ${fmtP(D.cap.N)} N)` : ''; }
  if (o.diplomats) detail = `${fmtP(state.diplomats)} envoyé${state.diplomats > 1 ? 's' : ''} (D) ${button('recruit-diplomat', 'Recruter un envoyé')}`;
  if (o.immigration && immigrationOpen()) detail += `, bureau de l’immigration${contractPremiumMonth() ? ` et supplément des contractuels (${fmt(contractPremiumMonth())})` : ''}`;
  // Postes vacants du ministère
  const posts = (state.labor && state.labor.posts[id]) || {};
  const vac = Object.keys(posts).filter(q => state.labor.fill[q] < 1).map(q => `${fmtP(posts[q] * (1 - state.labor.fill[q]))} ${q}`);
  if (vac.length) detail += `<br><span class="warn">Postes vacants : ${vac.join(', ')} (service à ${fmt(staffed(id) * 100)} %)</span>`;
  // Lot R8 : une part du fonctionnement est achetée en biens, au marché
  { const W = state.adminWk, tot = Object.keys(MINISTRY_OPEX).reduce((t, x) => t + opexRunning(x), 0), mine = tot > 0 ? opexRunning(id) / tot : 0;
    if (W && opexRunning(id) > 0) detail += `<br><b>Achats de l’administration</b> : ${fmt(ADMIN_CONSUMPTION.share * 100)} % du fonctionnement, ${fmt(opexRunning(id) * ADMIN_CONSUMPTION.share)} / mois (biens de consommation et bois scié) ; la semaine dernière ${fmt(W.spent * mine * WEEKS_PER_MONTH)} / mois achetés` + (W.spent < W.budget * 0.98 ? `<span class="warn"> : ${fmt((W.budget - W.spent) * mine * WEEKS_PER_MONTH)} / mois sans bien à acheter, resté au Trésor</span>` : '');
  }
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

// Le Mandat de la Commission (lot BV4-5, ex-« missions urgentes ») : les bâtiments exigés par la tutelle et les sièges des ministères,
// une page fixe du bureau du Gouverneur ; les échéances à moins de 6 mois deviennent des pièces du parapheur (`mandateItems`, sim_parapheur.js)
function urgentMissionsHtml() {
  const items = mandateItems();
  let html = '<h3>Mandat</h3>';
  if (!items.length) return html + note('Tout ce que la commission attendait est en place.');
  html += '<table class="grid text mandate" data-limit="12"><tr><th>Ce que la commission attend</th><th>Avant</th><th>Échéance</th><th>Bâtiment</th><th>État</th><th></th></tr>';
  for (const it of items) {
    const p = topProjects().find(x => x.type === it.type && x.status !== 'done');
    const etat = !p ? 'à lancer' : p.status === 'active' ? `${bar(p.progress)} ${etaText(p)}` : statusText(p);
    const action = p ? button('open-project', 'Fiche', `data-id="${p.id}" class="small"`) : button('prepare', 'Préparer', `data-type="${it.type}" class="small"`);
    html += `<tr title="${esc(it.why)}"><td><b>${esc(it.want)}</b></td><td>${it.dueText || (it.due !== undefined ? shortDate(it.due) : '—')}</td><td>${it.stamp ? `<span class="stamp flat${it.stamp === 'En retard' ? '' : ' amber'}">${it.stamp}</span>` : ''}</td><td>${PROJECTS[it.type].name}</td><td>${etat}</td><td>${action}</td></tr>`;
  }
  return html + '</table>';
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
// Recommandations des ministres : celles d'un portefeuille (ou toutes, chez le Gouverneur)
// Une recommandation en carte (même format que le catalogue des chantiers) : titre, ministre, résumé court.
// Un clic l'ouvre en grand, sur fond flou, avec le détail, les chiffres et les actions proposées.
function recCardHtml(r, full = false) {
  const head = `${r.status === 'new' ? '<span class="stamp blue">Nouveau</span> ' : ''}<b>${r.title}</b><br><small>${bureauName(r.ministry)} · ${r.author}${full ? `, compétence ${fmt(r.competence)}/5` : ''} · ${shortDate(r.day)}</small>`;
  const first = (r.text.match(/^.*?\.(\s|$)/) || [r.text])[0]; // la première phrase, au plus 160 signes
  const summary = first.length > 160 ? first.slice(0, 150).replace(/\s\S*$/, '') + '…' : first;
  const text = full ? `<p>${r.text}</p>` : `<p>${summary}</p>`;
  const foot = `${r.act ? recapitalizeButton(r.act.amount) + ' ' : ''}${alertLink({ text: 'Y aller', go: r.go })} ${button('rec-done', 'Suivie', `data-id="${r.id}" data-outcome="suivie" class="small"`)} ${button('rec-done', 'Classer', `data-id="${r.id}" data-outcome="classée" class="small"`)}`;
  const card = catalogCard('rec:' + r.id, head, text, foot, full);
  return full ? card : card.replace('<div class="card">', `<div class="card" data-card-click="rec:${r.id}" title="Cliquer pour lire la recommandation en entier">`);
}
// Chez un ministre : une ligne et un lien vers les recommandations, qui se lisent au seul Gouverneur
function recsLineHtml(ministry) {
  const R = (state.recs || []).filter(r => r.ministry === ministry);
  if (!R.length) return '';
  const unread = R.filter(r => r.status === 'new').length;
  return `<p>${fmt(R.length)} recommandation${R.length > 1 ? 's' : ''} de ce ministère${unread ? ` (${fmt(unread)} à lire)` : ''}, lue${R.length > 1 ? 's' : ''} au parapheur du Gouverneur ${button('para-open', 'Ouvrir le parapheur', 'class="small"')}</p>`;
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
// Le bureau du Gouverneur (lot BV4-5) : sous la bannière, six pages dans cet ordre : Parapheur, Alertes, Mandat, Registre, Décisions, Rapports annuels
function governorSummary() {
  return parapheurPageHtml() + alertsHtml() + urgentMissionsHtml() + registreHtml() + decisionsHtml() + annualReportsHtml();
}
function parapheurPageHtml() {
  const L = parapheurQueue(), n = L.length;
  let html = '<h3>Parapheur</h3>';
  if (!n) html += note('Le parapheur est vide : rien n’attend de décision ni de lecture.');
  else {
    const by = {};
    for (const x of L) by[x.genre] = (by[x.genre] || 0) + 1;
    html += `<p><b>${fmt(n)} pièce${n > 1 ? 's' : ''}</b> à décider ou à lire : ${Object.entries(by).map(([g, k]) => `${PARA_GENRES[g].name.toLowerCase()} : ${fmt(k)}`).join(' ; ')}.</p>`;
  }
  html += `<p>${button('para-open', n ? 'Ouvrir le parapheur' : 'Ouvrir le parapheur (vide)')}</p>`;
  // Sans Relations extérieures, une mission de prospection à la fois
  if (!ministryShown('foreign')) {
    delete viewCache.foreign;
    const v = viewOf('foreign').sections;
    html += SEC_FN.govMission() + (v.get('Offres rapportées par les missions') || '') + (v.get('Comptes rendus des missions') || '');
  }
  return html;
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
  return html + '</table>' + note(`Le Gouverneur, les Finances, l’Intérieur et les Travaux publics travaillent dès le débarquement, dans des bureaux de fortune (${fmt(FOUNDING.makeshift * 100)} % de capacité) ; leur cérémonie a lieu toutes les deux semaines. Les autres ministères sont fondés au rythme de la commission, ou à l’achèvement de leur bâtiment : avant, ils sont un portefeuille de leur hôte et ne dépensent rien. Un ministère fondé passe à pleine capacité quand son bâtiment est achevé ; la compétence du responsable joue ${fmt(FOUNDING.ministerEffect * 100)} % par point autour de 3, sans dépasser la pleine capacité.`);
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

// Économie › Séries (lot R11) : une page, le thème se choisit dedans
function seriesPageHtml() {
  const i = Math.min(Math.max(0, Math.round(ui.seriesTheme || 0)), SERIES_THEMES.length - 1);
  return '<nav class="sub-tabs">' + SERIES_THEMES.map(([theme], k) => button('series-theme', theme, `data-i="${k}" class="${k === i ? 'active' : ''}"`)).join('') + '</nav>' + seriesHtml(i);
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
