'use strict';
// Rasi – interface : dialogues (district, fondation), écran des objectifs annuels, comptes annuels, vue d'une case en grand.


// Revue de l'interface (écrans du district et des fondations) : une fenêtre en étapes, une page par décision, la frise des étapes
// en tête et un récapitulatif avant de valider. Les choix faits sont gardés dans WIZ pendant qu'on passe d'une page à l'autre.
const WIZ = {};
function wizStrip(names, at) {
  return `<div class="wiz-strip">${names.map((n, i) => `<span class="${i === at ? 'on' : i < at ? 'done' : ''}">${i + 1}. ${n}</span>`).join('')}</div>`;
}
function wizNav(at, last, doneLabel) {
  return `<div class="wiz-nav">${at > 0 ? '<button data-wiz="prev">← Précédent</button>' : '<span></span>'}`
    + (at < last ? '<button data-wiz="next" class="primary">Suivant →</button>' : `<button data-wiz="done" class="primary">${doneLabel}</button>`) + '</div>';
}
const wizLetter = (paras, sign) => `<div class="wiz-letter">${paras.map(p => `<p>${p}</p>`).join('')}${sign ? `<p class="wiz-sign">${sign}</p>` : ''}</div>`;
// Lit la page affichée avant d'en changer
function wizRead(dlg, w) {
  const r = name => (dlg.querySelector(`input[name="${name}"]:checked`) || {}).value;
  if (w.kind === 'district') {
    if (r('dname') !== undefined) w.name = Number(r('dname'));
    if (r('dchief') !== undefined) w.chief = Number(r('dchief'));
    const g = dlg.querySelector('#districtGrant'); if (g) w.grant = Number(String(g.value || 0).replace(',', '.'));
  } else {
    if (r('fcand') !== undefined) w.cand = Number(r('fcand'));
    for (const k in FOUNDING_CHOICES[w.key] || {}) if (r('fc-' + k) !== undefined) w.choices[k] = r('fc-' + k);
  }
}
function wizClick(e) {
  const b = e.target.closest('[data-wiz]'); if (!b) return;
  e.preventDefault();
  const dlg = b.closest('dialog'), w = dlg.id === 'districtDialog' ? WIZ.district : WIZ.founding;
  if (!w) return;
  wizRead(dlg, w);
  if (b.dataset.wiz === 'prev') w.step--;
  else if (b.dataset.wiz === 'next') w.step++;
  else return wizDone(dlg, w);
  dlg.id === 'districtDialog' ? drawDistrictWizard() : drawFoundingWizard();
}
function wizDone(dlg, w) {
  if (w.kind === 'district') {
    const d = (state.districts || []).find(x => x.id === w.key);
    if (d) nameDistrict(d.id, districtNameChoices(d)[w.name].name, '', w.grant, districtChiefCandidates(d)[w.chief]);
    delete WIZ.district;
    dlg.close();
  } else {
    const err = completeFounding(w.cand, w.choices);
    delete WIZ.founding;
    dlg.close();
    toast(err || 'Fondation inscrite au registre');
  }
  render();
}

// Un district vient d'apparaître : le joueur le nomme, choisit son chef et lui accorde de quoi commencer (la partie est en pause)
const DISTRICT_STEPS = ['Le district', 'Le nom', 'Le chef', 'Le budget', 'Récapitulatif'];
function renderDistrictDialog() {
  const dlg = document.getElementById('districtDialog');
  if (!dlg || !state.namingDistrict || dlg.open || document.getElementById('foundingDialog')?.open || (state.founding && state.founding.id === 'governor')) return; // le premier jour, le Gouverneur prend ses fonctions, puis fonde le district
  const d = (state.districts || []).find(x => x.id === state.namingDistrict);
  if (!d) { state.namingDistrict = null; return; }
  if (typeof setSpeed === 'function') setSpeed(0);
  if (!WIZ.district || WIZ.district.key !== d.id) WIZ.district = { kind: 'district', key: d.id, step: 0, name: 0, chief: 0, grant: districtFirstGrantStart(d) };
  drawDistrictWizard();
  dlg.showModal();
}
function drawDistrictWizard() {
  const w = WIZ.district, d = (state.districts || []).find(x => x.id === w.key);
  if (!d) return;
  const c = cellAt(d.x, d.y), first = (state.districts || []).indexOf(d) === 0, size = fmt(districtTerritory(d).size);
  const names = districtNameChoices(d), chiefs = districtChiefCandidates(d), P = districtFirstGrantParts(d), v = P.inv + P.op;
  let html = wizStrip(DISTRICT_STEPS, w.step);
  if (w.step === 0) html += `<h4>${first ? 'Le premier district de Rasi' : `Un district naît autour de ${isCapital(c) ? 'la capitale' : cityName(c)}`}</h4>` + wizLetter([
    first ? `Rasi ouvre aujourd’hui son premier district : un premier pas vers un pays qui se gouverne lui-même. Autour de la capitale, sur ${size} cases jusqu’au fleuve, une administration locale tiendra désormais l’état civil, la police, les dispensaires, les marchés et les pistes.`
      : `${isCapital(c) ? 'La capitale' : cityName(c)} vient de passer ${fmt(DISTRICT.minPop)} habitants. Un district naît autour d’elle : ${size} cases, jusqu’au fleuve. Il tiendra l’état civil, la police, les dispensaires, les marchés et les pistes de son territoire.`,
    'Le district lève ses propres impôts et présente chaque année son budget, au 1er septembre. Le Trésor l’aide à démarrer : c’est la dotation de premier établissement.',
    first ? `Les suivants naîtront de la même façon, chaque fois qu’une ville passera ${fmt(DISTRICT.minPop)} habitants.` : `Rasi compte désormais ${fmt(state.districts.length)} districts.`,
    'Il vous revient de lui donner un nom, un chef et de quoi commencer.'], 'Votre secrétaire');
  else if (w.step === 1) html += '<h4>Le nom du district</h4><p>Le secrétaire a préparé quatre noms. Celui que vous choisirez sera inscrit au registre.</p><div class="found-opts wiz-col">'
    + names.map((n, i) => `<label class="found-opt"><input type="radio" name="dname" value="${i}"${i === w.name ? ' checked' : ''}> <b>${esc(n.name)}</b><br><small>${n.sense ? `en ${n.lang}, « ${esc(n.sense)} »` : 'le nom du lieu'}</small>${n.why ? `<br>${esc(n.why)}` : ''}</label>`).join('') + '</div>';
  else if (w.step === 2) html += '<h4>Le chef du district</h4><p>Trois personnes se sont présentées pour diriger le district.</p><div class="found-opts wiz-col">'
    + chiefs.map((L, i) => `<label class="found-opt"><input type="radio" name="dchief" value="${i}"${i === w.chief ? ' checked' : ''}> <b>${esc(L.name)}</b><br><small>${esc(L.ethnicity)}, ${fmt(L.age)} ans</small></label>`).join('') + '</div>';
  else if (w.step === 3) {
    html += '<h4>Le budget de premier établissement</h4>';
    if (v < 1) html += '<p>Aucune extension de marché ni aucun service n’est nécessaire tout de suite : pas de dotation de premier établissement. Le premier budget du district sera présenté au 1er septembre.</p>';
    else {
      // Un lieu par son nom : « État civil dans la capitale », « Dispensaire à Kilo »
      const named = t => t.replace(/ à ([A-T])(\d+)$/, (m, L, n) => { const k = cellAt(L.charCodeAt(0) - 65, Number(n) - 1); return !k ? m : isCapital(k) ? ' dans la capitale' : ` à ${placeLabel(k)}`; });
      const weeksOf = it => { const e = PROJECTS[it.type] && templateEstimate(PROJECTS[it.type]); return e ? daysText(e.weeks) : 'selon le tracé'; };
      const label = it => named(it.type === 'road' || SERVICE_NAME[it.type] ? it.market.charAt(0).toUpperCase() + it.market.slice(1) : `${it.n > 1 ? `${fmt(it.n)} × ` : ''}${(PROJECTS[it.type] || {}).name || it.type} · ${it.market}`);
      const I = P.program.items, haul = I.reduce((t, i) => t + (i.haul || 0), 0), cr = (k, x) => `<div class="compte-row"><span>${k}</span><b>${x}</b></div>`;
      // À gauche le compte, de haut en bas ; à droite ce qui se passe, dans l'ordre, puis la somme à accorder
      html += '<div class="cahier"><div class="cahier-col"><h4>Investissements</h4>'
        + (I.length ? I.map(it => cr(esc(label(it)), fmt(it.n * it.unit))).join('') : '<p class="muted">Aucun chantier tout de suite.</p>')
        + `<div class="compte-row total"><span>Total des investissements</span><b>${fmt(P.inv)}</b></div>`
        + '<h4>Fonctionnement</h4>'
        + cr(`Services du district, ${fmt(P.months)} mois<br><small>avec ${fmt((DISTRICT.serviceMargin - 1) * 100)} % de marge, moins ce qu’il a en caisse</small>`, fmt(P.op))
        + `<div class="compte-row total"><span>Dotation proposée</span><b>${fmt(v)}</b></div></div>`
        + '<div class="cahier-col"><h4>Calendrier</h4>' + cr('Versement de la dotation', 'cette semaine')
        + I.map(it => cr(esc(label(it)), `${weeksOf(it)}${it.type === 'road' ? '' : ' de chantier'}`)).join('')
        + cr('Premier budget du district', 'le 1er septembre') + cr('Fonctionnement couvert jusqu’au', DATE_LONG.format(dateOf(P.until)))
        + `<h4>Dotation accordée</h4><p><input id="districtGrant" type="number" min="0" max="${districtFirstGrantMax(d)}" step="1000" aria-label="Dotation accordée" value="${clamp(Math.round(w.grant), 0, districtFirstGrantMax(d))}"><br><small>Au plus ${fmt(districtFirstGrantMax(d))}, ce que le Trésor peut dépenser. Au-delà de la proposition, le surplus reste dans la caisse du district.${haul > 0 ? ` Ici, ${fmt(haul)} partent en charrettes : le district attendra l’argent, et une route ferait baisser le prix.` : ''}</small></p></div></div>`;
    }
  } else {
    const n = names[w.name], L = chiefs[w.chief];
    html += '<h4>Récapitulatif</h4><div class="cahier"><div class="cahier-col">'
      + `<div class="compte-row"><span>Nom</span><b>${esc(n.name)}</b></div>${n.sense ? `<div class="compte-row"><span>Sens</span><b>en ${n.lang}, « ${esc(n.sense)} »</b></div>` : ''}`
      + `<div class="compte-row"><span>Chef</span><b>${esc(L.name)}</b></div><div class="compte-row"><span>Territoire</span><b>${size} cases</b></div>`
      + `<div class="compte-row total"><span>Dotation de premier établissement</span><b>${v < 1 ? 'aucune' : fmt(clamp(Math.round(w.grant), 0, districtFirstGrantMax(d)))}</b></div></div></div>`;
  }
  document.getElementById('districtBody').innerHTML = html + wizNav(w.step, DISTRICT_STEPS.length - 1, 'Créer le district');
}

// v3 : cérémonie de fondation — un contexte, la nomination parmi 2 ou 3 candidats, une page par choix fondateur, puis le récapitulatif
function renderFoundingDialog() {
  const dlg = document.getElementById('foundingDialog');
  if (!dlg || !state.founding || dlg.open || document.getElementById('districtDialog')?.open) return;
  if (typeof setSpeed === 'function') setSpeed(0);
  const f = state.founding, choices = Object.fromEntries(Object.entries(FOUNDING_CHOICES[f.id] || {}).filter(([, c]) => !c.quiet));
  if (!WIZ.founding || WIZ.founding.key !== f.id) WIZ.founding = { kind: 'founding', key: f.id, step: 0, cand: 0, choices: Object.fromEntries(Object.entries(choices).map(([k, c]) => [k, c.default])) };
  const gov = f.id === 'governor';
  document.getElementById('foundingTitle').textContent = gov ? 'Fondation : le Gouverneur' : `Fondation du ministère : ${bureauName(f.id)}`;
  drawFoundingWizard();
  dlg.showModal();
}
function drawFoundingWizard() {
  const w = WIZ.founding, f = state.founding;
  if (!f) return;
  const id = f.id, choices = Object.entries(FOUNDING_CHOICES[id] || {}).filter(([, c]) => !c.quiet), hq = PROJECTS[hqType(id)], gov = id === 'governor';
  const steps = ['Le contexte', gov ? 'Le gouverneur' : 'Le ministre', ...choices.map(([, c]) => c.name), 'Récapitulatif'];
  const role = (BUREAUS.find(b => b.id === id) || {}).role || '';
  let html = wizStrip(steps, w.step);
  const many = choices.length > 1;
  if (w.step === 0) html += `<h4>${gov ? 'Le chef du pays prend ses fonctions' : `Le ministère ${duMinistere(id)}`}</h4>` + wizLetter([
    ...(FOUNDING_STORY[id] || [`Sa charge : ${role.charAt(0).toLowerCase() + role.slice(1)}`]),
    hqBuilt(id) ? '' : `Son bâtiment (${hq.name}) n’est pas encore debout. D’ici là, il travaille dans des bureaux de fortune, à ${fmt(FOUNDING.makeshift * 100)} % de ses moyens.`,
    `À vous de nommer ${gov ? 'le gouverneur' : 'son ministre'}${!choices.length ? '.' : many ? ` et de fixer ses ${fmt(choices.length)} premières lois. Le Conseil pourra les changer plus tard.` : ' et de fixer sa première loi. Le Conseil pourra la changer plus tard.'}`].filter(Boolean), 'Votre secrétaire');
  else if (w.step === 1) html += `<h4>${gov ? 'Nommer le gouverneur' : 'Nommer le ministre'}</h4><div class="found-opts wiz-col">` + f.candidates.map((L, i) => `<label class="found-opt"><input type="radio" name="fcand" value="${i}"${i === w.cand ? ' checked' : ''}> <b>${esc(L.name)}</b><br><small>${esc(L.ethnicity)}, ${fmt(L.age)} ans · compétence ${fmt(L.competence)}/5 (${fmtSigned(FOUNDING.ministerEffect * (L.competence - 3) * 100)} % d’efficacité)</small></label>`).join('') + '</div>';
  else if (w.step < steps.length - 1) {
    const [k, c] = choices[w.step - 2];
    html += `<h4>${esc(c.name)}</h4>${c.intro ? `<p>${esc(c.intro)}</p>` : ''}<div class="found-opts wiz-col">` + Object.entries(c.options).map(([o, x]) => `<label class="found-opt"><input type="radio" name="fc-${k}" value="${o}"${o === w.choices[k] ? ' checked' : ''}> <b>${esc(x.name)}</b>${o === c.default && !c.keepCurrentUntilChosen && !c.fresh ? ' <small>(par défaut)</small>' : ''}<br><small>${esc(x.text)}</small></label>`).join('') + '</div>';
  } else {
    const L = f.candidates[w.cand], rest = Object.values(FOUNDING_CHOICES[id] || {}).filter(c => c.quiet && c.options[c.default]);
    html += '<h4>Récapitulatif</h4><div class="cahier"><div class="cahier-col">'
      + `<div class="compte-row"><span>${gov ? 'Gouverneur' : 'Ministre'}</span><b>${esc(L.name)}</b></div>`
      + choices.map(([k, c]) => `<div class="compte-row"><span>${esc(c.name)}</span><b>${esc(c.options[w.choices[k]].name)}</b></div>`).join('')
      + `</div></div>${choices.length ? `<p><small>${many ? 'Ces choix deviennent des lois : le Conseil pourra les changer.' : 'Ce choix devient une loi : le Conseil pourra la changer.'}</small></p>` : ''}${rest.length ? `<p><small><b>Laissé à l’usage</b>, à changer au Conseil › Lois : ${rest.map(c => `${esc(c.name.charAt(0).toLowerCase() + c.name.slice(1))} (${esc(c.options[c.default].name.charAt(0).toLowerCase() + c.options[c.default].name.slice(1))})`).join(' ; ')}.</small></p>` : ''}`;
  }
  document.getElementById('foundingBody').innerHTML = html + wizNav(w.step, steps.length - 1, 'Fonder et inscrire au registre');
}
// ---------- Objectifs annuels : l'écran du 1er octobre, les pages PLAN_PAGES ; chaque objectif porte sa marche à suivre ----------
// La partie est en pause tant que le programme n'est pas validé ; l'écran attend la fin d'une cérémonie de fondation.
const PLAN_PAGES = ['Reste du programme', 'Objectifs', 'Programmes', 'Les quatre zones', 'Districts', 'Comptes', 'Budget arrêté']; // ordre de Charles, 28 décembre 2026 ; les bilans se lisent au Cabinet
function renderPlanDialog() {
  const dlg = document.getElementById('planDialog');
  if (!dlg || !state.planning || !state.planning.show || dlg.open || state.founding || document.getElementById('foundingDialog')?.open || document.getElementById('districtDialog')?.open) return;
  if (typeof setSpeed === 'function') setSpeed(0);
  refreshPlanDialog();
  dlg.showModal();
}
function refreshPlanDialog() {
  const pl = state.planning, dlg = document.getElementById('planDialog');
  if (!pl || !dlg) return;
  pl.page = clamp(pl.page || 0, 0, PLAN_PAGES.length - 1);
  document.getElementById('planTitle').textContent = `Budget et chantiers de l’année ${pl.year}`;
  const tabs = '<p class="plan-tabs">' + PLAN_PAGES.map((t, i) => button('plan-page', `${i + 1}. ${t}`, `data-page="${i}" class="${i === pl.page ? 'on' : ''}"`)).join('') + '</p>';
  const body = [planRestHtml, planObjectivesHtml, planProgsHtml, planZonesHtml, planDistrictsHtml, planAccountsHtml, planEndHtml][pl.page](pl);
  const nav = `<p class="plan-nav">${button('plan-later', 'Fermer, y revenir plus tard')}<span style="flex:1"></span>${pl.page > 0 ? button('plan-page', '← Précédent', `data-page="${pl.page - 1}"`) : ''} `
    + (pl.page < PLAN_PAGES.length - 1 ? button('plan-page', `${PLAN_PAGES[pl.page + 1]} →`, `data-page="${pl.page + 1}" class="act"`) : button('plan-ok', `Arrêter le budget ${pl.year}`, `class="act"${groupsLeft(pl).length ? ' disabled' : ''}`)) + '</p>';
  document.getElementById('planBody').innerHTML = tabs + body + nav;
}
// La cible se règle dans l'unité de l'objectif (celle du bien pour une production)
const planStepOf = o => objDef(o).step || Math.max(1, roundTarget((o.target || 0) / 10));
const matsText = m => Object.entries(m || {}).filter(([, q]) => q > 0).map(([g, q]) => `${qtyLabel(g, q)} ${GOODS[g].name.toLowerCase()}`).join(', ');
const deskTitle = d => d === 'commission' ? 'Échéances de la commission' : d === 'governor' ? 'Gouverneur' : bureauName(d);
// Les bilans, au Cabinet depuis le 28 décembre 2026. Quatre dossiers de deux pages : le récit de l'année et ses chiffres, puis les ministères un par un (sim_bilan.js)
const BILAN_TONE = { ac: 'var(--accent)', och: '#8f671f', pos: '#3e5a34' };
function bilanDocHtml(year, k, two, acts, left = '') {
  const D = bilanWrite(year), X = D.by[k], mon = d => bCap(dateOf(d).toLocaleDateString('fr-FR', { timeZone: 'UTC', month: 'long', ...(dateOf(d).getUTCFullYear() !== dateOf(D.day).getUTCFullYear() ? { year: 'numeric' } : {}) }));
  const one = () => `<div class="bil one"><article><p>Monsieur le Gouverneur,</p><p class="big">${esc(X.big)}</p>${X.body.map(t => `<p>${esc(t)}</p>`).join('')}<footer><b>${esc(X.who)}</b>, ${esc(X.role)}</footer></article>
    <div><h4>Les chiffres de la famille</h4><table class="bil-t"><tr><th></th><th>${D.since === null ? 'Avant' : mon(D.since)}</th><th>${mon(D.day)}</th><th>Écart</th></tr>${X.fig.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td class="${r[4]}">${r[3] || '='}</td></tr>`).join('')}</table>${D.since === null ? '<small>Premier bilan : la comparaison commence l’an prochain.</small>' : ''}
      <h4>Le retour sur les programmes</h4>${X.prom.length ? `<table class="bil-t"><tr><th>Promis</th><th>Fait</th><th>Dépensé</th></tr>${X.prom.map(r => `<tr><td>${esc(r[0])}</td><td class="${r[2]}">${esc(r[1])}</td><td>${r[3]}</td></tr>`).join('')}</table>` : '<p>Rien n’avait été promis à ce groupe cette année.</p>'}</div></div>`;
  const nine = () => `<div class="bil nine n${Math.min(3, X.mins.length)}">${X.mins.map(m => `<section><header><h4>${esc(m.name)}</h4><span style="color:${BILAN_TONE[m.tone]}">${m.word}</span></header><small>${esc(m.who)}</small><p>${esc(m.text)}</p><dl>${m.k.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></section>`).join('')}</div>`;
  two = two && X.mins.length > 0; return (two ? nine() : one()) + `<p class="bil-nav">${left}${two ? acts('one', '← Le récit de l’année') : ''}<span></span>${two || !X.mins.length ? acts('read', '') : acts('two', `Les ${X.mins.length > 1 ? `${fmt(X.mins.length)} ministères` : 'ministères'} →`)}</p>`;
}
// ---------- 1. Le reste du programme de l'an dernier : garder, reporter ou abandonner ----------
function planRestHtml(pl) {
  sessionState(pl); const n = v => fmt(Math.round(v)), y = pl.year - 1, drop = pl.drop || {}, Z = pl.session, max = 11, G = {}, end = weeks => weeks;
  const live = state.projects.filter(p => drop[p.id] && p.status === 'queued').map(p => ({ p, carry: projectLeft(p), started: false, out: true })), C = [...carryOver(), ...live];
  for (const x of C) { const p = x.p, st = x.started ? 'on' : x.out ? 'drop' : (Z.no || {})['c:' + p.id] ? 'later' : 'keep', nm = p.type === 'road' ? 'Pistes' : p.type === 'expand' ? p.name.replace(/ \(.*/, '') : (PROJECTS[p.type] || p).name, k = [nm, p.ministry, st].join('|'), g = G[k] = G[k] || { nm, m: p.ministry, st, n: 0, v: 0, ids: [], at: new Set() }; g.n++; g.v += x.carry; g.ids.push(p.id); if (p.type !== 'road') g.at.add(cityName(p)); }
  const R = Object.values(G).sort((a, b) => (b.st === 'on') - (a.st === 'on') || b.v - a.v), pages = Math.ceil(R.length / max), page = clamp(ui.restPage || 0, 0, Math.max(0, pages - 1)), sum = st => R.filter(g => g.st === st).reduce((t, g) => t + g.v, 0), b = (g, st, l) => button('rest-set', l, `data-ids="${g.ids.join(',')}" data-v="${st}" class="small${g.st === st ? ' active' : ''}"`);
  const t = R.length ? `<table><tr><th>Chantier</th><th>Ministère</th><th>Où</th><th>Reste à payer</th><th></th></tr>${R.slice(page * max, page * max + max).map(g => `<tr class="${g.st === 'drop' ? 'off' : ''}"><td>${esc(g.nm)}${g.n > 1 ? ` <b>× ${fmt(g.n)}</b>` : ''}</td><td>${bureauName(g.m)}</td><td>${g.at.size === 1 ? esc([...g.at][0]) : g.at.size ? `${fmt(g.at.size)} lieux` : '—'}</td><td>${n(g.v)}</td><td>${g.st === 'on' ? '<small>ouvert, il se finit</small>' : `${b(g, 'keep', 'Garder')} ${b(g, 'later', 'Reporter')} ${b(g, 'drop', 'Abandonner')}`}</td></tr>`).join('')}</table>` : `<p>Rien ne reste de ${y} : tout sera fini avant le 31 décembre.</p>`;
  const P = planOf(y), O = P ? P.objectives : [], miss = O.filter(o => !objMet(o)), line = (l, v) => `<div class="sess-line"><span>${l}</span><b>${v}</b></div>`, A = agencies().filter(a => agencyLive(a) && a.kind !== 'office' && a.rounds && a.rounds.length);
  return `<div class="bil props-pj rest"><div>${t}${pages > 1 ? `<p class="prop-pages">${Array.from({ length: pages }, (_, i) => button('rest-page', fmt(i + 1), `data-n="${i}" class="small${i === page ? ' active' : ''}"`)).join(' ')}</p>` : ''}</div>
    <aside><h4>Ce qui pèse sur ${pl.year}</h4>${line('Chantiers ouverts, à finir', n(sum('on')))}${line('Gardés', n(sum('keep')))}${line('Reportés d’un an de plus', n(sum('later')))}${line('Abandonnés', n(sum('drop')))}${A.length ? `<h4>Programmes en cours</h4>${A.slice(0, 4).map(a => line(esc(a.name.split(' : ')[0]), `${fmt(Math.round(agencyPart(a) * 100))} %`)).join('')}` : ''}
      <h4>Les objectifs de ${y}</h4>${O.length ? `<p>${fmtP(O.length - miss.length)} sur ${fmtP(O.length)} atteints à ce jour.${miss.length ? ' Il manque :' : ''}</p>${miss.slice(0, 4).map(o => line(esc(objTitle(o)), objNum(o, objValue(o)))).join('')}${miss.length > 4 ? `<small>et ${fmt(miss.length - 4)} autres</small>` : ''}` : '<p>Aucun programme n’avait été arrêté.</p>'}<p>${button('bilans-open', `Bilans de ${y}, au Cabinet`, 'class="small"')}</p></aside></div>`;
}
function planRestSet(ids, st) {
  const pl = state.planning, Z = pl && sessionState(pl); if (!Z) return; pl.drop = pl.drop || {};
  for (const id of ids) { const key = 'c:' + id, r = programRows(pl).rows.find(x => x.key === key), was = !!(Z.no || {})[key]; if (st === 'drop') { if (r && !r.beyond) sessionPay(key, false); delete Z.no[key]; pl.drop[id] = 1; } else { delete pl.drop[id]; computePlanSteps(pl); const q = programRows(pl).rows.find(x => x.key === key); if (st === 'later' && q && !was) { if (q.beyond) Z.no[key] = 1; else sessionPay(key, false); } else if (st === 'keep') { delete Z.no[key]; if (q && q.beyond) sessionPay(key, true); } } }
  computePlanSteps(pl);
}
// L'avant et l'après : chaque objectif gardé, en une phrase
function planPhrasesHtml(pl) {
  const G = [['state', 'Commission et Finances'], ...Object.keys(SECRETARIES).map(k => [k, SECRETARIES[k].name])];
  const say = o => objDef(o).sense === 'done' ? `${esc(objTitle(o))} : ${objMet(o) ? 'déjà fait' : 'à faire avant le 31 décembre'}.` : `${esc(objTitle(o))} : <b>${objNum(o, objValue(o))}</b> aujourd’hui, <b>${objNum(o, o.target)}</b> ${objDef(o).sense === 'max' ? 'au plus' : 'au moins'} fin ${pl.year}.`;
  return `<div class="bil phr">${G.map(([k, l]) => { const L = pl.objectives.filter(o => o.keep && objTab(o) === k); return L.length ? `<section><h4>${l}</h4>${L.slice(0, 8).map(o => `<p>${say(o)}</p>`).join('')}${L.length > 8 ? `<small>et ${fmt(L.length - 8)} autres</small>` : ''}</section>` : ''; }).join('')}</div>`;
}
// ---------- 3. Le choix des programmes : orientations, puis programmes, groupe par groupe ; le logement n'y est pas, l'Office a sa ligne ----------
function planProgsHtml(pl) {
  const o = housingOffice(), P = o && o.plan, n = v => fmt(Math.round(v));
  return propsHtml(pl, o ? `<small><b>Office du logement</b>, à part : ${P && P.status === 'run' ? 'son programme de l’année est en cours, ' : ''}${n(o.cash)} en caisse, ${n(officeDebt(o))} de dette. Le prochain programme se signe en mars.</small>` : '');
}
function propsHtml(pl, side = '') {
  const later = '', K = propsReady(pl) ? Object.keys(SECRETARIES).filter(k => propsHas(pl, k)) : Object.keys(SECRETARIES);
  if (!propsReady(pl)) return `<div class="bil prop-wait"><p class="big">Les quatre groupes préparent leurs propositions.</p><p>Elles arrivent le 15 septembre. La session s’ouvre le 1er octobre.</p></div>`;
  if (!K.length) return '<div class="bil prop-wait"><p class="big">Aucun programme à choisir cette année.</p></div>';
  const k = K.includes(ui.propK) ? ui.propK : K.find(x => !pl.props.ok[x]) || K[0], X = propsOf(pl, k), S = secretaryOf(k), ready = S && S.ready, sec = ready ? `${esc(S.L.name)}, secrétaire` : 'Les Finances, faute de secrétaire', first = X.Q.length ? 0 : 1, step = clamp(ui.propStep ?? first, first, X.list.length ? 1 : 0), next = K.find(x => x !== k && !pl.props.ok[x]);
  const has = [X.Q.length > 0, X.list.length > 0], names = ['Orientations', 'Programmes'], go = (n, l, c = '') => button('prop-step', l, `data-n="${n}" ${c}`), fwd = step === 0 && has[1];
  const who = m => { const L = ministerOf(m); return `${L ? esc(L.name) + ', ' : ''}${bureauName(m)}`; }, n = v => fmt(Math.round(v));
  const orient = () => `<div class="bil props-or">${X.Q.map(q => { const sel = q.sel ?? q.adv; return `<section><div><h4>${esc(q.title)}</h4><p><b>${sec}.</b> ${esc(q.sec)}</p><p class="no"><b>${who(q.foe[0])}.</b> ${esc(q.foe[1])}</p></div><div class="opts">${q.opts.map((o, i) => `<button data-action="prop-pick" data-k="${k}" data-q="${q.id}" data-i="${i}" class="${i === sel ? 'on' : ''}"><i></i><span><b>${esc(o.label)}</b>${i === q.adv ? `<em>avis ${ready ? 'du secrétaire' : 'des Finances'}</em>` : ''}<small>${esc(o.text)}</small></span></button>`).join('')}</div></section>`; }).join('')}</div>`;
  const progs = () => `<div class="bil props-pg">${X.list.map(p => propProg(pl, p)).map(P => { const G = P.K.goal, a = { ...(P.D ? P.D.a : {}), start: G.get(P.D ? P.D.a : {}) }, b = (st, l) => button('prop-prog', l, `data-p="${P.k}" data-st="${st}" class="small${P.st === st ? ' on' : ''}"${(st === 'yes' && P.full) || (st === 'small' && P.half) ? ' disabled' : ''}`);
    return `<section><header><h4>${esc(progName(P.k, P.D && P.D.c.g))}</h4><small>${bureauName(P.K.ministry)}</small></header><p>${esc(P.D ? P.D.c.why : '')} ${esc(P.K.means[P.m])}${P.items.length ? ` : ${esc(itemsText(P.items))}` : ''}.</p><dl><div><dt>${esc(G.label)}</dt><dd>${goalText(P.K, a.start)} → ${goalText(P.K, goalTarget(P.K, a))}</dd></div><div><dt>Coût</dt><dd>${n(P.cost)}</dd></div><div><dt>Dont ${pl.year}</dt><dd>${P.st === 'later' ? 'rien' : n(P.year)}</dd></div><div><dt>Par qui</dt><dd>${P.agency ? 'une agence' : 'le ministère'}</dd></div></dl><footer>${b('yes', 'Prévalider')}${b('small', 'Commencer petit')}${b('later', 'L’an prochain')}<span>${esc(P.note)}</span></footer></section>`; }).join('')}</div>`;
  return `<div class="bil-tabs">${K.map(x => button('prop-open', `${SECRETARIES[x].name}${pl.props.ok[x] ? ' ✓' : ''}`, `data-k="${x}" class="${x === k ? 'on' : ''}"`)).join('')}<span class="prop-steps">${names.map((t, i) => has[i] && has[0] && has[1] ? go(i, t, `class="${i === step ? 'on' : ''}"`) : '').join('')}</span></div>${[orient, progs][step]()}
    <p class="bil-nav">${side}${step > first ? go(0, '← Orientations') : ''}<span></span>${fwd ? go(1, 'Les programmes qui en sortent →', 'class="act"') : pl.props.ok[k] ? '<b class="st-pour">Prévalidé</b>' : button('prop-ok', next ? `Prévalider, puis ${SECRETARIES[next].name} →` : 'Prévalider ce groupe', `data-k="${k}" class="act"`)}</p>`;
}
// Les projets d'un groupe, et ce que le pays peut suivre (page des quatre zones)
function groupProjsHtml(pl, k) {
  const n = v => fmt(Math.round(v));
  const R = propsRows(pl, k), M = propsSum(pl, k), H = propsReach(pl), max = 11, on = R.filter(r => !r.cut), off = R.filter(r => r.cut), page = Math.min(ui.propPage || 0, Math.max(0, Math.ceil(on.length / max) - 1)), gap = Math.max(0, M.ask - M.plan), short = H.filter(x => x.need > x.have * 1.02);
    const row = r => `<tr class="${r.on ? '' : 'off'}"><td><button data-action="prop-row" data-keys="${esc(r.keys.join('~'))}" data-line="${r.line || ''}" data-on="${r.on ? '' : 1}" class="ck${r.on ? ' on' : ''}" ${r.fixed ? 'disabled' : ''} title="${r.fixed ? 'Ne se retire pas' : r.on ? 'Retirer' : 'Reprendre'}"></button>${esc(r.name)}${r.n > 1 ? ` <b>× ${fmt(r.n)}</b>` : ''}</td><td>${r.m ? bureauName(r.m) : ''}</td><td title="${esc(r.why)}">${esc(r.why)}</td><td>${n(r.cost)}</td></tr>`, line = (l, v, c = '') => `<div class="sess-line ${c}"><span>${l}</span><b>${v}</b></div>`;
    return `<div class="bil props-pj"><div><table><tr><th>Projet</th><th>Ministère</th><th>Raison</th><th>Coût</th></tr>${on.slice(page * max, page * max + max).map(row).join('') || '<tr><td colspan="4">Aucun projet demandé cette année.</td></tr>'}${off.length ? `<tr class="grp"><td colspan="4">Écartés par vos orientations</td></tr>${off.slice(0, 4).map(row).join('')}${off.length > 4 ? `<tr class="off"><td colspan="4">et ${fmt(off.length - 4)} autres</td></tr>` : ''}` : ''}</table>${on.length > max ? `<p class="prop-pages">${Array.from({ length: Math.ceil(on.length / max) }, (_, i) => button('prop-page', `${fmt(i + 1)}`, `data-n="${i}" class="small${i === page ? ' active' : ''}"`)).join(' ')}</p>` : ''}</div>
      <aside><h4>L’addition du groupe</h4>${line('Fonctionnement', n(M.opex))}${M.prog >= 1 ? line(`Programmes, part de ${pl.year}`, n(M.prog)) : ''}${line('Projets', n(M.proj))}${M.dist >= 1 ? line('Dotations des districts', n(M.dist)) : ''}${line(`Demandé pour ${pl.year}`, n(M.ask), 'tot')}${line('Ce que les Finances prévoient', n(M.plan))}${gap > 1 ? line('À défendre le 1er octobre', `<span class="neg">${n(gap)}</span>`) : ''}
      <h4>Ce que le pays peut suivre</h4>${H.map(x => `<div class="reach${x.need > x.have * 1.02 ? ' no' : ''}"><div><span>${x.l}</span><span>il en faut ${x.show(x.need)}, il y en a ${x.show(x.have)}</span></div><i><u style="width:${Math.round(clamp(x.need / Math.max(1, x.have), 0, 1) * 100)}%"></u></i></div>`).join('')}<small>Les quatre groupes et les chantiers ouverts, face au stock et à un an de production.${short.length ? ` ${bCap(affList(short.map(x => x.l.toLowerCase())))} : il faudra en faire venir, ou attendre.` : ''}</small></aside></div>`;
}
// Cabinet › Bilans : les dossiers des années passées, tels qu'ils ont été remis
function bilansArchiveHtml() {
  const Y = Object.keys(bilanState().docs).map(Number).sort((a, b) => b - a), K = Object.keys(SECRETARIES); if (!Y.length) return '<h3>Bilans</h3><p>Le premier bilan des quatre groupes vient le 1er septembre.</p>';
  const y = Y.includes(Number(ui.bilY)) ? Number(ui.bilY) : Y[0], k = K.includes(ui.bilK) ? ui.bilK : K[0];
  return `<h3>Bilans</h3><div class="bil-tabs">${Y.length > 1 ? `<select data-bilan-year>${Y.map(v => `<option value="${v}"${v === y ? ' selected' : ''}>Bilan de ${v - 1}</option>`).join('')}</select>` : ''}${K.map(x => button('bilan-open', SECRETARIES[x].name, `data-k="${x}" class="${x === k ? 'on' : ''}"`)).join('')}</div>`
    + bilanDocHtml(y, k, ui.bilTwo, (a, l) => a === 'read' ? '' : button('bilan-page', l, `data-two="${a === 'two' ? 1 : ''}"`));
}
// ---------- 4. Les quatre zones : le partage, les projets d'une zone, ou l'ordre de tous les chantiers ----------
function planZonesHtml(pl) {
  const v = ui.zoneView || '', k = SECRETARIES[v] ? v : null, tab = (x, l) => button('zone-projs', l, `data-k="${x}" class="${v === x ? 'on' : ''}"`);
  if (!v && ui.sessGroup) return sessionHtml(pl); // une zone ouverte a son propre retour
  return `<div class="bil-tabs">${tab('', 'Le partage')}${propsReady(pl) ? Object.keys(SECRETARIES).map(x => tab(x, x === 'security' ? 'Sécurité et extérieur' : SECRETARIES[x].name)).join('') : ''}${tab('order', 'Ordre des chantiers')}</div>${v === 'order' ? planProgramHtml(pl) : k && propsReady(pl) ? groupProjsHtml(pl, k) : sessionHtml(pl)}`;
}
// ---------- 6. Les comptes : une ligne par compte, et ce que chacun peut emprunter ----------
// Ce que chaque compte du Trésor reçoit d'un budget voté
function voteAccounts(V) {
  const out = {}, add = (k, v) => { if (v > 0) out[k] = (out[k] || 0) + v; }; if (!V) return out;
  for (const m in V.by) tresSplit(m, V.by[m].opex || 0, add); add('services', Math.max(0, (V.districts || 0) - (V.dcap || 0)));
  const W = { ...V, wk: { ...(V.wk || {}) } }, wk = voteSplit(W), sum = Object.values(wk).reduce((t, v) => t + v, 0), g = k => ((V.lines || {})[k] || {}).given || 0;
  add('works', Math.max(0, V.works - sum)); for (const k in wk) add(k, wk[k]); add('prog', V.progs || 0); add('ent', g('entOpex') + g('entCapex')); add('research', g('research')); add('reserve', g('reserve')); add('districts', V.dcap || 0); add('free', V.reserve || 0); return out;
}
function planAccountsHtml(pl) {
  const X = sessionSums(pl), N = voteAccounts(sessionVoteOf(pl)), old = voteNow(), O = voteAccounts(old), L = old ? tresLines() : null, n = v => Math.abs(v) >= 0.5 ? fmt(Math.round(v)) : '—', y = pl.year - 1, paid = k => { if (!L) return 0; const r = [...L.run, ...L.env, L.free, L.spare].find(x => x.k === k); return r ? r.paid || 0 : 0; };
  const row_ = k => (N[k] || 0) >= 1 || (O[k] || 0) >= 1 ? `<tr><td>${k === 'free' ? 'Réserve pour imprévus' : tresName(k)}</td><td>${n(O[k] || 0)}</td><td>${k === 'free' ? '—' : n(paid(k))}</td><td><b>${n(N[k] || 0)}</b></td><td>${old ? fmtSigned(Math.round((N[k] || 0) - (O[k] || 0))) || '—' : '—'}</td></tr>` : '', sep = t => `<tr class="tres-sep"><th colspan="5">${t}</th></tr>`;
  const t = `<table class="grid even free plan"><tr><th>Compte</th><th>Voté ${y}</th><th>Payé en ${y}</th><th>Proposé ${pl.year}</th><th>Écart</th></tr>${sep('Dépenses courantes')}${[...TRES.run, 'imprevu'].map(row_).join('')}${sep('Investissement')}${[...envKeys(), 'free'].map(row_).join('')}<tr class="tot"><td><b>Échéances de la dette</b></td><td></td><td></td><td><b>${n(X.debt)}</b></td><td></td></tr></table>`;
  const D = pl.debt || {}, lim = debtLimit(), K = Object.keys(DEBT_WHO).filter(k => k !== 'etat' && (debtOwe(k) >= 1 || debtAsk(k) >= 1 || AGENCY_NEW.includes(k) && bodyOpen(k) || k === 'office' && housingOffice() || k === 'districts' && (state.districts || []).length)), asked = Math.max(0, X.borrow + X.abroad - X.roll) + K.reduce((t, k) => t + (debtCounts(k) ? D[k] || 0 : 0), 0);
  const inp = (attr, v, max, ph = '') => `<input type="number" min="0" ${max === null ? '' : `max="${Math.round(max)}"`} step="1000" value="${v ?? ''}" placeholder="${ph}" ${attr}>`, line = (l, v, c = '') => `<div class="sess-line ${c}"><span>${l}</span>${v}</div>`;
  const a = `<aside><h4>Ce que chacun peut emprunter</h4>${line('L’État, à l’épargne d’ici', inp('data-session="borrow" data-f="borrow"', Math.round(X.borrow), X.able))}<small>au plus ${n(X.able)}${X.roll >= 1 ? `, dont ${n(X.roll)} pour rendre d’anciens emprunts` : ''}</small>${line('L’État, aux pays amis', inp('data-session="abroad" data-f="abroad"', Math.round(X.abroad), X.away))}<small>au plus ${n(X.away)}, en or</small>${K.map(k => line(DEBT_WHO[k], inp(`data-plan-debt="${k}"`, D[k], null, AGENCY_NEW.includes(k) ? 'rien' : 'libre'))).join('')}
    ${line(`Limite de la loi en ${pl.year}`, `<b>${n(lim)}</b>`, 'tot')}${line('Demandé, dans la limite', `<b class="${asked > lim ? 'neg' : ''}">${n(asked)}</b>`)}${asked > lim ? '<p class="neg">Au-delà de la limite, les derniers à lever n’auront rien.</p>' : ''}<h4>L’année ${pl.year}</h4>${line('Enveloppe', `<b>${n(X.envelope)}</b>`)}${line('Accordé', `<b>${n(X.given)}</b>`)}${line(X.left < -0.5 ? 'Il manque' : 'Reste', `<b class="${X.left < -0.5 ? 'neg' : 'pos'}">${n(Math.abs(X.left))}</b>`)}</aside>`;
  return `<div class="sess"><div>${t}</div>${a}</div>`;
}
// ---------- 7. Le budget arrêté : ce qu'il change, zone par zone, et ce qui reste à valider ----------
function planEndHtml(pl) {
  const X = sessionSums(pl), V = sessionVoteOf(pl), old = voteNow(), n = v => fmt(Math.round(v)), left = groupsLeft(pl), kind = sessionCouncil(pl.year - 1), sumBy = (B, k) => Object.entries((B || {}).by || {}).reduce((t, [m, x]) => t + (groupOf(m) === k ? x.given : 0), 0), Q = Object.keys(SECRETARIES), obj = pl.objectives.filter(o => o.keep).length, rows = programRows(pl).rows, on = rows.filter(r => !r.beyond).length, W = propsReady(pl) ? Object.keys(PROGRAMMES).filter(p => Object.values(pl.props.by).some(b => b.list.includes(p)) && propProg(pl, p).st !== 'later') : [];
  const tr = (l, a, b) => `<tr><td>${l}</td><td>${old ? n(a) : '—'}</td><td><b>${n(b)}</b></td><td class="${b < a - 0.5 && old ? 'neg' : ''}">${old && a >= 1 ? `${fmtSigned(Math.round((b / a - 1) * 100)) || '0'} %` : '—'}</td></tr>`;
  const t = `<table class="grid even free plan"><tr><th></th><th>Voté ${pl.year - 1}</th><th>${pl.year}</th><th>Écart</th></tr>${Q.map(k => tr(SECRETARIES[k].name, sumBy(old, k), sumBy(V, k))).join('')}${tr('Districts', old ? old.districts || 0 : 0, V.districts)}${tr('Grands programmes', old ? old.progs || 0 : 0, V.progs)}${tr('Réserve pour imprévus', old ? old.reserve || 0 : 0, V.reserve)}${tr('Emprunts de l’État', old ? old.borrow || 0 : 0, V.borrow)}</table>`;
  const todo = [left.length && [`Valider ${left.length > 1 ? 'les zones' : 'la zone'} : ${affList(left.map(k => SECRETARIES[k].name.toLowerCase()))}`, 3], propsReady(pl) && propsLeft(pl).length && [`Prévalider les programmes : ${affList(propsLeft(pl).map(k => SECRETARIES[k].name.toLowerCase()))}`, 2], X.left < -0.5 && [`Trouver ${n(-X.left)} : couper, ou emprunter`, 5]].filter(Boolean);
  return `<div class="sess"><div><p class="big">En ${pl.year}, l’État compte sur ${n(X.own + X.endowment)} de recettes et de dotation${V.borrow >= 1 ? `, emprunte ${n(V.borrow)}` : ''}, et donne ${n(X.given)} : ${n(X.gOpex)} pour fonctionner, ${n(X.gCapex)} pour bâtir${X.D >= 1 ? `, ${n(X.D)} aux districts` : ''}${X.gLines >= 1 ? `, ${n(X.gLines)} aux entreprises publiques, à la recherche et à la réserve` : ''}.</p>${t}</div>
    <aside><h4>Le programme</h4><div class="sess-line"><span>Objectifs</span><b>${fmt(obj)}</b></div><div class="sess-line"><span>Chantiers payés</span><b>${fmt(on)}</b></div><div class="sess-line"><span>Chantiers qui attendront</span><b>${fmt(rows.length - on)}</b></div>${W.length ? `<div class="sess-line"><span>Programmes lancés</span><b>${fmt(W.length)}</b></div>` : ''}<h4>Reste à faire</h4>${todo.length ? todo.map(([l, p]) => `<p><a href="#" class="lk" data-action="plan-page" data-page="${p}">${l}</a></p>`).join('') : '<p class="st-pour">Tout est validé.</p>'}<h4>Ensuite</h4><p>${kind === 'vote' ? 'Le conseil votera le 25 octobre.' : kind === 'avis' ? 'Le conseil donnera son avis le 25 octobre.' : 'Le conseil sera informé.'} Le budget s’applique le 1er janvier ${pl.year}.</p></aside></div>`;
}
// L'arbitrage : quatre groupes, chacun proposé par son secrétaire et validé par le Gouverneur ; à droite, l'enveloppe. Un groupe ouvert montre la discussion et le détail
function sessionHtml(pl) {
  const X = sessionSums(pl), Z = sessionState(pl), n = v => fmt(Math.round(v)), kind = sessionCouncil(pl.year - 1), K = groupsAsking(pl), left = groupsLeft(pl), cur = K.includes(ui.sessGroup) ? ui.sessGroup : null;
  const bar = (l, v, c = '') => `<div class="sess-line"><span>${l}</span><b class="${c}">${v}</b></div>`, used = X.envelope > 0 ? clamp(X.given / X.envelope, 0, 1) : 1, F = groupSums(pl, null);
  const main = cur ? groupDetailHtml(pl, X, Z, cur) : `<div class="sess-groups">${K.map(k => groupCardHtml(pl, Z, k)).join('')}</div>${F.rows.length ? `<p class="sess-fin">À part des quatre groupes : ${F.rows.map(r => `<b>${bureauName(r.m)}</b> ${sessInput(r.m, 'opex', Z.grant[r.m].opex, r.opex)} sur ${n(r.opex)}${r.capex >= 1 ? `, chantiers ${sessInput(r.m, 'capex', Z.grant[r.m].capex, r.capex)} sur ${n(r.capex)}` : ''}`).join(' ; ')}</p>` : ''}`;
  return `<div class="sess"><div>${main}</div>
    <aside><h4>L’enveloppe</h4>${bar('Recettes propres', n(X.own))}${bar('Dotation de la Commission', n(X.endowment))}${X.cash >= 1 ? bar('Déjà en caisse', n(X.cash)) : ''}${bar('Échéances de la dette', fmtSigned(-Math.round(X.debt)), 'neg')}${X.progs >= 1 ? bar('Tranches des programmes', fmtSigned(-Math.round(X.progs))) : ''}${bar('Réserve pour imprévus', fmtSigned(-Math.round(X.reserve)))}${bar('Emprunts, réglés aux Comptes', n(X.borrow + X.abroad))}
      <div class="sess-line tot"><span>Enveloppe</span><b>${n(X.envelope)}</b></div><div class="sess-bar"><i style="width:${Math.round(used * 100)}%" class="${X.left < -0.5 ? 'over' : ''}"></i></div>${bar('Accordé', n(X.given))}${bar(X.left < -0.5 ? 'Il manque' : 'Reste', n(Math.abs(X.left)), X.left < -0.5 ? 'neg' : 'pos')}
      <p>${left.length ? button('session-ok', 'Valider tout') : '<b class="st-pour">Les groupes sont validés.</b>'} ${button('session-follow-page', 'Reprendre les propositions', 'class="small"')}</p><small>${X.left < -0.5 ? 'Tant qu’il manque de l’argent, le budget ne peut pas être arrêté : coupez, ou empruntez. ' : ''}${kind === 'vote' ? 'Le conseil votera le 25 octobre.' : kind === 'avis' ? 'Le conseil donnera son avis le 25 octobre.' : 'Le conseil sera informé.'}</small></aside></div>`;
}
const sessInput = (m, f, v, max) => `<input type="number" min="0" max="${Math.round(max)}" step="${max > 20000 ? 1000 : 100}" value="${Math.round(v)}" data-session="${m}" data-f="${f}">`;
const secretaryLine = k => { const s = secretaryOf(k); return s && s.ready ? `${esc(s.L.name)}, secrétaire <small>et ministre ${duMinistere(s.m)}</small>` : `<small>${s ? 'le secrétariat n’a pas encore son technicien' : 'pas encore de secrétaire'} : les Finances proposent</small>`; };
const waitRow = l => `<li><span title="${esc(l.name)}">${esc(l.name)}</span> <b>${fmt(Math.round(l.cost))}</b> ${button('session-pay', 'Payer', `data-key="${esc(l.key)}" data-on="1" class="small"`)}</li>`;
function groupCardHtml(pl, Z, k) {
  const N = groupSums(pl, k), ok = !!Z.ok[k], n = v => fmt(Math.round(v)), r = N.ask > 0 ? clamp(N.given / N.ask, 0, 1) : 1, T = groupTalk(pl, k)[0];
  return `<section class="sess-card${ok ? ' ok' : ''}"><header><b>${SECRETARIES[k].name}</b>${ok ? '<span class="stamp flat blue">Validé</span>' : ''}</header><p class="sess-who">${secretaryLine(k)}</p>
    <div class="sess-nums"><div><small>Besoin</small><b>${n(N.ask)}</b></div><div><small>Proposé</small>${sessInput(k, 'env', N.given, N.ask)}</div><div><small>Fonctionnement</small><b>${n(N.opex)}</b></div><div><small>Payés</small><b>${fmt(N.kept.length)}</b></div><div><small>En attente</small><b>${fmt(N.wait.length)}</b></div></div><div class="sess-bar"><i style="width:${Math.round(r * 100)}%"></i></div>
    <blockquote>${esc(T.text)}</blockquote>${N.wait.length ? `<ul class="sess-wait">${N.wait.slice(0, 2).map(waitRow).join('')}</ul>` : '<p class="sess-all">Aucun chantier n’attend.</p>'}
    <footer>${propsReady(pl) ? button('zone-projs', 'Ses projets', `data-k="${k}"`) : ''} ${button('session-group', 'Discuter', `data-k="${k}"`)}${ok ? '' : button('session-ok', 'Valider', `data-k="${k}" class="act"`)}</footer></section>`;
}
// Un groupe ouvert : la discussion à gauche, ses ministères et ses budgets à droite, ce qui attend dessous
function groupDetailHtml(pl, X, Z, k) {
  const N = groupSums(pl, k), n = v => fmt(Math.round(v)), T = groupTalk(pl, k), W = N.wait.slice(0, 4), ok = !!Z.ok[k];
  const adv = r => { const g = Z.advice.grant[r.m] || { opex: 0, capex: 0 }, a = r.opex + r.capex, q = a > 0 ? (g.opex + g.capex) / a : 1; return q > 0.98 ? '<b class="st-pour">favorable</b>' : q > 0.5 ? '<b class="st-reserve">à réduire</b>' : '<b class="st-contre">à reporter</b>'; };
  return `<p class="sess-back">${button('session-group', '← Les quatre groupes', 'data-k="" class="small"')} <b>${SECRETARIES[k].name}</b> <span>${n(N.given)} proposés sur ${n(N.ask)} demandés</span>${ok ? '<span class="stamp flat blue">Validé</span>' : button('session-ok', 'Valider ce groupe', `data-k="${k}" class="act"`)}</p>
    <div class="sess-talk">${T.map((t, i) => `<div class="t${i}"><b>${esc(t.name)}</b> <small>${esc(t.role)}</small><p>${esc(t.text)}</p>${t.key ? button('session-pay', 'Lui accorder', `data-key="${esc(t.key)}" data-on="1" class="small"`) : ''}</div>`).join('')}</div>
    <table class="grid plan"><tr><th>Ministère</th><th>Fonctionnement demandé</th><th>Proposé</th><th>Chantiers demandés</th><th>Proposé</th><th>Finances</th></tr>${N.rows.sort((a, b) => b.opex + b.capex - a.opex - a.capex).map(r => `<tr><td class="sess-m"><b>${bureauName(r.m)}</b></td><td>${r.opex >= 1 ? n(r.opex) : '—'}</td><td>${r.opex >= 1 ? sessInput(r.m, 'opex', Z.grant[r.m].opex, r.opex) : ''}</td><td>${r.capex >= 1 ? n(r.capex) : '—'}</td><td>${r.capex >= 1 ? sessInput(r.m, 'capex', Z.grant[r.m].capex, r.capex) : ''}</td><td>${adv(r)}</td></tr>`).join('')}${N.dAsk >= 1 ? `<tr><td><b>Districts</b></td><td colspan="2">${n(N.dAsk)} de dotations demandées</td><td colspan="2">${n(N.d)} proposés</td><td><a href="#" class="lk" data-action="plan-page" data-page="4">Un par un</a></td></tr>` : ''}</table>
    ${N.lines.length ? sessionLinesHtml({ ...X, lines: Object.fromEntries(N.lines.map(l => [l, X.lines[l]])) }, Z) : ''}${W.length ? `<p class="sess-fin">${fmt(N.wait.length)} chantier${N.wait.length > 1 ? 's attendent' : ' attend'} l’an prochain. ${button('zone-projs', 'Ordre des chantiers', 'data-k="order" class="small"')}</p>` : ''}`;
}
// Cabinet › Secrétaires : qui porte chaque groupe, ses ministères, et ce que le budget de l'année lui a donné
function secretariesHtml() {
  const V = voteNow(), K = Object.keys(SECRETARIES), money = k => { if (!V) return ['—', '—']; let a = 0, g = 0; for (const m in V.by) if (groupOf(m) === k) { a += V.by[m].ask; g += V.by[m].given; } if (k === 'politics') { a += V.dAsk || 0; g += V.districts || 0; } return [fmt(Math.round(a)), fmt(Math.round(g))]; };
  return `<h3>Secrétaires</h3><p class="sub">Le budget se lit en quatre groupes. Le secrétaire propose le partage de son groupe en septembre, et vous validez. Il garde son ministère : il a donc un faible pour lui, moins fort s’il est compétent. Son secrétariat compte ${Object.entries(SECRETARY.crew).map(([q, v]) => `${fmtP(v)} ${q}`).join(', ')}, soit ${fmt(Math.round(crewCost(SECRETARY.crew)))} par mois ; sans technicien, les Finances proposent à sa place.</p><table class="grid text"><tr><th>Groupe</th><th>Secrétaire</th><th>Personnel</th><th>Ses ministères</th><th>Demandé cette année</th><th>Accordé</th><th>Nommer</th></tr>${K.map(k => { const s = secretaryOf(k), L = groupDesks(k), M = money(k);
    return `<tr><td><b>${SECRETARIES[k].name}</b></td><td>${s ? `${esc(s.L.name)}<br><small>ministre ${duMinistere(s.m)}, compétence ${fmt(s.L.competence || 3)} sur 5</small>` : `<small>à partir de ${fmt(SECRETARY.from)} ministres dans le groupe</small>`}</td><td>${s ? `${Object.entries(SECRETARY.crew).map(([q, v]) => `<span class="${(secHave(k)[q] || 0) < v ? 'neg' : ''}">${fmtP(secHave(k)[q] || 0)} sur ${fmtP(v)} ${q}</span>`).join(', ')}${secMissing(k) ? ` ${button('secretary-hire', 'Embaucher', `data-k="${k}" class="small"${crewWhy(secMissing(k)) ? ` disabled title="${esc(crewWhy(secMissing(k)))}"` : ''}`)}` : ''}` : '—'}</td><td>${L.map(bureauName).join(', ') || '—'}</td><td>${M[0]}</td><td>${M[1]}</td><td>${s ? L.filter(m => m !== s.m).slice(0, 8).map(m => button('secretary-set', esc(ministerOf(m).name), `data-k="${k}" data-m="${m}" class="small" title="${esc(`ministre ${duMinistere(m)}, compétence ${ministerOf(m).competence || 3} sur 5`)}"`)).join(' ') : ''}</td></tr>`; }).join('')}</table>`;
}
// Les budgets que défendent la Veille économique, la Recherche et l'agence de la réserve ; la réserve se vote produit par produit
function sessionLinesHtml(X, Z) {
  const K = Object.keys(X.lines), n = v => fmt(Math.round(v)); if (!K.length) return '';
  const adv = k => { const a = X.lines[k].ask, g = (Z.advice.lines || {})[k] || 0, r = a > 0 ? g / a : 1; return r > 0.98 ? '<b class="st-pour">favorable</b>' : r > 0.3 ? `<b class="st-reserve">à réduire</b> à ${n(g)}` : '<b class="st-contre">à reporter</b>'; };
  let html = `<table class="grid plan"><tr><th>Autres budgets</th><th>Défendu par</th><th>Demandé</th><th>Accordé</th><th>Finances</th></tr>${K.map(k => `<tr><td class="sess-m"><b>${BUDGET_LINES[k].name}</b> <small>${X.lines[k].why}</small></td><td>${BUDGET_LINES[k].who}</td><td>${n(X.lines[k].ask)}</td><td>${k === 'reserve' ? n(Z.lines.reserve || 0) : `<input type="number" min="0" max="${Math.round(X.lines[k].ask)}" step="${X.lines[k].ask > 20000 ? 1000 : 100}" value="${Math.round(Z.lines[k] || 0)}" data-session="${k}" data-f="line">`}</td><td>${adv(k)}</td></tr>`).join('')}</table>`;
  if (X.lines.reserve) html += `<details class="sess-res" ${ui.sessRes ? 'open' : ''} ontoggle="ui.sessRes = this.open"><summary>Réserve stratégique : choisir les produits (${fmt(Object.keys(Z.pick).length)} sur ${fmt(X.lines.reserve.items.length)})</summary><div>${X.lines.reserve.items.map(x => `<label title="${esc(x.why)}"><input type="checkbox" data-pick="${x.g}"${Z.pick[x.g] ? ' checked' : ''}> <b>${GOODS[x.g].name}</b> <small>${x.had ? '' : 'à créer, '}${fmt(x.weeks)} semaines${x.storeCost ? ', entrepôt compris' : ''}</small> <span>${n(x.cost + x.storeCost)}</span></label>`).join('')}</div></details>`;
  return html;
}
// Objectifs et marche à suivre, sur un écran : les groupes en onglets, la liste à gauche, l'objectif ouvert à droite (pourquoi, cible, étapes)
const OBJ_ROWS = 13;
const objTab = o => groupOf(o.desk) && o.desk !== 'commission' && o.desk !== 'governor' ? groupOf(o.desk) : 'state';
const objNum = (o, v) => { const u = objDef(o).unit; if (objDef(o).sense === 'done') return v >= 1 ? 'fait' : 'pas encore'; if (u === 'mois' && v === Infinity) return 'sans limite'; const n = Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10; return u === 'money' ? fmtSigned(n) : `${fmt(n)} ${u === 'good' ? objGood(o.arg, n) : u === '%' ? '%' : u.replace(' par semaine', '/sem.')}`; };
const objGood = (g, n) => { const u = GOODS[g].unit; return u.length > 2 && Math.abs(n) < 2 ? u.replace(/s$/, '') : u; };
function planObjectivesHtml(pl) {
  const tabs = [['state', 'Commission et Finances'], ...Object.keys(SECRETARIES).map(k => [k, k === 'security' ? 'Sécurité et extérieur' : SECRETARIES[k].name])], of = k => pl.objectives.filter(o => objTab(o) === k), cur = tabs.some(([k]) => k === ui.objTab) ? ui.objTab : 'state', phr = ui.objTab === 'phr';
  const xs = of(cur), sel = ui.objSel === 'cap' && cur === 'security' ? null : xs.find(o => o.id === ui.objSel) || xs[0] || null, max = OBJ_ROWS, at = Math.max(0, xs.indexOf(sel)), pages = Math.ceil(xs.length / max), page = clamp(ui.objPage ?? Math.floor(at / max), 0, Math.max(0, pages - 1));
  const dc = defensePlanCap(pl), D = state.defense ? state.defense.cap : { Q: 0, N: 0 }, cap = cur === 'security';
  const input = o => `<input type="number" step="${planStepOf(o)}" value="${Math.round(o.target * 100) / 100}" data-plan-target="${o.id}"${o.keep ? '' : ' disabled'}>`, unit = o => objDef(o).unit === 'good' ? GOODS[o.arg].unit : objDef(o).unit === 'money' ? '' : objDef(o).unit.replace(' par semaine', '/sem.');
  const row = o => { const def = objDef(o), v = objValue(o), ok = !!objMet(o, v), n = (pl.steps[o.id] || []).filter(s => s.kind === 'project' && s.keep).length;
    return `<tr class="${o.keep ? '' : 'off'}${o === sel ? ' now' : ''}"><td><button data-action="plan-obj" data-id="${o.id}" class="ck${o.keep ? ' on' : ''}" ${o.mandatory ? 'disabled title="Demandé par la Commission : ne se retire pas"' : `title="${o.keep ? 'Retirer' : 'Reprendre'}"`}></button><a href="#" class="lk" data-action="obj-sel" data-id="${o.id}" title="${esc(objTitle(o))}">${esc(objTitle(o))}</a></td><td>${o.desk === 'commission' ? 'Commission' : deskTitle(o.ministry)}</td><td class="${ok ? 'pos' : ''}">${objNum(o, v)}</td><td>${def.sense === 'done' ? 'au 31 décembre' : `<small>${def.sense === 'max' ? 'au plus' : 'au moins'}</small> ${input(o)} <i>${unit(o)}</i>`}</td><td>${o.keep && n ? `${fmt(n)}` : ''}</td></tr>`; };
  const list = xs.length || cap ? `<table><tr><th>Objectif</th><th>Ministère</th><th>Aujourd’hui</th><th>Cible</th><th>Chantiers</th></tr>${xs.slice(page * max, page * max + max).map(row).join('')}${cap ? `<tr><td><button class="ck on" disabled title="Fixé chaque année"></button>Plafond d’effectifs</td><td>Défense</td><td>${fmtP(D.Q)} Q, ${fmtP(D.N)} N</td><td><input type="number" min="0" step="1" value="${dc.Q}" data-plan-defcap="Q" title="${pl.defenseCapEdited ? 'Fixé par vous' : 'Les besoins des corps, et ceux des chantiers du programme'}"> <i>Q</i> <input type="number" min="0" step="1" value="${dc.N}" data-plan-defcap="N"> <i>N</i></td><td></td></tr>` : ''}</table>` : '<p>Aucun objectif proposé dans ce groupe.</p>';
  const add = addableObjectives().filter(([k]) => !pl.objectives.some(o => o.key === k && o.keep));
  return `<div class="bil-tabs">${tabs.map(([k, l]) => { const n = of(k).filter(o => o.keep).length; return button('obj-tab', `${l}${n ? ` <small>${fmt(n)}</small>` : ''}`, `data-k="${k}" class="${k === cur && !phr ? 'on' : ''}"`); }).join('')}${button('obj-tab', 'L’avant et l’après', `data-k="phr" class="${phr ? 'on' : ''}"`)}</div>
    ${phr ? planPhrasesHtml(pl) : `<div class="bil props-pj objs"><div>${list}${pages > 1 ? `<p class="prop-pages">${Array.from({ length: pages }, (_, i) => button('obj-page', fmt(i + 1), `data-n="${i}" class="small${i === page ? ' active' : ''}"`)).join(' ')}</p>` : ''}${add.length ? `<p class="obj-add"><select id="planAdd"><option value="">Un autre objectif…</option>${add.map(([k, l]) => `<option value="${esc(k)}">${l}</option>`).join('')}</select> ${button('plan-add', 'Ajouter', 'class="small"')}</p>` : ''}</div>
    <aside>${sel ? objCardHtml(pl, sel) : '<h4>Aucun objectif ouvert</h4>'}</aside></div>`}`;
}
function objCardHtml(pl, o) {
  const L = o.desk === 'commission' ? null : ministerOf(o.desk), S = pl.steps[o.id] || [], ck = s => `<button data-action="plan-step" data-id="${o.id}" data-key="${esc(s.key)}" class="ck${s.keep ? ' on' : ''}" title="${s.keep ? 'Retirer' : 'Reprendre'}"></button>`;
  const step = s => { if (s.kind === 'existing') { const p = projectById(s.projectId); return `<li><span>${esc(s.text)}${p ? `<small>${statusText(p)}</small>` : ''}</span></li>`; }
    if (s.kind !== 'project') return `<li class="${s.keep ? '' : 'off'}">${ck(s)}<span>${esc(s.text)}<small>${esc(s.where)}</small></span></li>`;
    return `<li class="${s.keep ? '' : 'off'}">${ck(s)}<span><b>${esc(s.name)}</b>, ${esc(cityOnly(cellAt(s.x, s.y)))} <small>${cellName(cellAt(s.x, s.y))}, ${fmt(Math.round(s.cost))}, ${fmt(Math.ceil(s.minWeeks))} semaines au moins</small><small>${s.cut && !s.keep ? 'Écarté par vos orientations de septembre : cochez pour le reprendre.' : matsText(s.materials)}</small></span></li>`; };
  return `<h3>${esc(objTitle(o))}</h3><p>${o.desk === 'commission' ? 'La Commission' : L ? `${esc(L.name)}, ${bureauName(o.desk)}` : deskTitle(o.desk)}</p><div class="obj-nums"><div><small>Aujourd’hui</small><b>${objNum(o, objValue(o))}</b></div><div><small>Au 31 décembre</small><b>${objDef(o).sense === 'done' ? 'fait' : `${objDef(o).sense === 'max' ? 'au plus' : 'au moins'} ${objNum(o, o.target)}`}</b></div></div>${o.why ? `<p class="why">${esc(bCap(o.why))}.</p>` : ''}
    <h4>La marche à suivre</h4>${!o.keep ? '<p>Objectif retiré.</p>' : S.length ? `<ul class="obj-steps">${S.slice(0, 5).map(step).join('')}</ul>` : '<p>Rien à bâtir : il dépend de la marche courante du pays.</p>'}`;
}
function planProgramHtml(pl) {
  sessionState(pl);
  const R = programRows(pl), X = sessionSums(pl), n = v => fmt(Math.round(v)), max = 13, pages = Math.ceil(R.rows.length / max), cut = R.rows.findIndex(r => r.beyond), page = clamp(ui.orderPage || 0, 0, Math.max(0, pages - 1)), line = (l, v, c = '') => `<div class="sess-line"><span>${l}</span><b class="${c}">${v}</b></div>`;
  if (!R.rows.length) return '<div class="bil prop-wait"><p class="big">Aucun chantier au programme.</p></div>';
  const rows = R.rows.slice(page * max, page * max + max).map((r, i) => { const at = page * max + i, k = pl.order.indexOf(r.key), mv = r.fixed ? '<small>en cours</small>' : `${button('plan-move', '↑', `data-key="${esc(r.key)}" data-dir="-1" class="small" title="Plus tôt" ${k <= 0 ? 'disabled' : ''}`)} ${button('plan-move', '↓', `data-key="${esc(r.key)}" data-dir="1" class="small" title="Plus tard" ${k >= pl.order.length - 1 ? 'disabled' : ''}`)} ${button('session-pay', r.beyond ? 'Payer' : 'Attendre', `data-key="${esc(r.key)}" data-on="${r.beyond ? 1 : 0}" class="small"`)}`;
    return `${at === cut ? `<tr class="grp"><td colspan="6">L’argent s’arrête ici : les suivants attendent ${pl.year + 1}</td></tr>` : ''}<tr class="${r.beyond ? 'off' : ''}"><td>${fmt(at + 1)}</td><td>${esc(r.name)}</td><td>${deskTitle(r.ministry)}</td><td>${r.where}</td><td>${n(r.cost)}</td><td>${mv}</td></tr>`; }).join('');
  return `<div class="bil props-pj rest"><div><table><tr><th style="width:34px"></th><th style="width:auto">Chantier</th><th>Ministère</th><th>Lieu</th><th>Coût en ${pl.year}</th><th></th></tr>${rows}</table>${pages > 1 ? `<p class="prop-pages">${Array.from({ length: pages }, (_, i) => button('order-page', fmt(i + 1), `data-n="${i}" class="small${i === page ? ' active' : ''}"`)).join(' ')}</p>` : ''}</div>
    <aside><h4>Dans l’ordre du 1er janvier</h4>${line('Accordé aux chantiers', n(X.gCapex))}${line('Chantiers payés', n(R.rows.filter(r => !r.beyond).reduce((t, r) => t + r.cost, 0)))}${line('Tout le programme', n(R.total))}${line('Reste de l’enveloppe', fmtSigned(Math.round(X.left)) || '0', X.left < -0.5 ? 'neg' : 'pos')}<p>Ils démarrent dans cet ordre, selon les équipes. Pour en payer un de plus, il faut en faire attendre un autre, ou emprunter.</p></aside></div>`;
}
// Fiche d'un chantier prévu au programme
const plannedLine = p => {
  const P = planOf(p.planYear), o = P && P.objectives.find(x => x.id === p.objectiveId);
  return `<p><span class="stamp blue">Prévu pour ${p.planYear}</span> au programme${o ? ` (objectif : ${objTitle(o).toLowerCase()})` : ''} : il entre dans la file des Travaux publics le 1er janvier ${p.planYear}. Emplacement : <b>${cityName(p)}</b> ${button('pick-site', 'Changer de lieu…', `data-id="${p.id}"`)} ${button('cancel-project', 'Retirer du programme', `data-id="${p.id}"`)}</p>`;
};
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
    + line('Chantiers publics (programme)', B.works, D.works, -1) + ((B.districtGrants || D.districtGrants) ? line('Dotations aux districts (investissement et fonctionnement)', B.districtGrants || 0, D.districtGrants || 0, -1) : '') + line('Plafond des Travaux publics', B.cap, D.cap, 0) + '</table>';
  const ms = [...new Set([...Object.keys(B.by || {}), ...Object.keys(D.by || {})])].filter(m => BUREAUS.some(b => b.id === m));
  if (ms.length) {
    const g = (o, m, f) => Math.round(((o || {})[m] || {})[f] || 0), over = (m, f) => g(D.by, m, f) > g(B.by, m, f) * 1.05 + 1 ? 'neg' : '';
    html += '<table class="grid"><tr><th>Ministère</th><th>Fonctionnement prévu</th><th>exécuté</th><th>Chantiers prévus</th><th>exécutés</th></tr>'
      + ms.map(m => `<tr><td>${bureauName(m)}</td><td>${fmt(g(B.by, m, 'opex'))}</td><td class="${over(m, 'opex')}">${fmt(g(D.by, m, 'opex'))}</td>`
        + `<td>${fmt(g(B.by, m, 'capex'))}</td><td class="${over(m, 'capex')}">${fmt(g(D.by, m, 'capex'))}</td></tr>`).join('') + '</table>';
  }
  return html + note('Le budget prévu est figé à la validation des objectifs, le 1er octobre : recettes propres et dépenses courantes au rythme des 12 mois d’avant, dotation de l’année, chantiers du programme (reportés compris) et plafond estimé ; par ministère, son fonctionnement au rythme d’alors et ses chantiers au programme. L’exécuté vient des comptes de l’année close : rapport annuel, exercice des Travaux publics, fonctionnement consommé semaine après semaine, dépense des chantiers publics de chaque ministère porteur (programme et hors programme).');
}
// Comptes annuels des sociétés publiques (Veille économique) : une ligne par société et par année ; un clic ouvre son
// compte de résultat de l'année et son bilan au 31 décembre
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
// Où vivent les gens (Intérieur › Population et statistiques) : chaque case habitée, ses habitants, ceux qui devraient y
// vivre (ouvriers des sites voisins et indépendants, avec leur famille), ses places et les déménagements du mois
function residenceHtml() {
  const { target, why } = residenceTargets(), M = state.movesMonth || {}, Lm = state.movesLast || {};
  const rows = state.cells.map((c, i) => ({ c, i, pop: c.pop || 0, t: target[i] || 0, w: why[i] || { sites: 0, indep: 0 } })).filter(r => r.pop >= 1 || r.t >= 1).sort((a, b) => b.pop - a.pop || b.t - a.t), top = rows.filter(r => r.pop >= 1), big = top.slice(0, 1).reduce((t, r) => t + r.pop, 0), T = totalPopulation(), town = top.filter(r => isCapital(r.c) || townsAt(r.c).length).reduce((t, r) => t + r.pop, 0), mv = Object.values(Lm).reduce((t, v) => t + Math.max(0, v), 0);
  const kind = c => isCapital(c) ? 'capitale' : townsAt(c).length ? townsText(c) : c.hamlet ? 'hameau' : canDwell(c) ? 'campement' : '—';
  return finTile([['Cases habitées', fmt(top.length)], ['Vivent en ville', T ? `${fmtP(town / T * 100)} %` : '—'], ['Dans la plus grande', T ? `${fmtP(big / T * 100)} %` : '—'], ['Ont déménagé le mois dernier', fmtP(mv)]])
    + `<table class="grid even free" data-limit="17"><tr><th>Case</th><th>Ce qu’il y a</th><th>Habitants</th><th>Vivent des sites voisins</th><th>Vivent de la terre</th><th>Vont y venir ou en partir</th><th>Ce mois</th><th>Mois dernier</th></tr>${rows.map(r => `<tr><td>${cityName(r.c)}</td><td>${kind(r.c)}</td><td>${fmtP(r.pop)}</td><td>${r.w.sites >= 1 ? fmtP(r.w.sites) : '—'}</td><td>${r.w.indep >= 1 ? fmtP(r.w.indep) : '—'}</td><td>${Math.abs(r.t - r.pop) >= 1 ? fmtSigned(Math.round(r.t - r.pop)) : '—'}</td><td>${M[r.i] ? fmtSigned(M[r.i]) : '—'}</td><td>${Lm[r.i] ? fmtSigned(Lm[r.i]) : '—'}</td></tr>`).join('')}</table><p class="sub">Un ouvrier s’installe avec sa famille près de son site, un cultivateur près de sa terre. Les autres restent où ils sont.</p>`;
}
function render() {
  renderDistrictDialog();
  renderFoundingDialog();
  renderPlanDialog();
  renderHud();
  renderMap();
  renderDrawer();
  renderJournal(); // après le volet : il se replie quand une page est ouverte
  renderHoverInfo();
  renderCellView();
  renderParapheur();
}

// ================= La page d'une case (refaite le 24 décembre 2026, maquette validée par l'auteur) =================
// Un seul écran : une carte qui indique au lieu de tout montrer, le résumé, seize tuiles au plus, et les grands moments. Un clic ailleurs, × ou Échap la ferme.
const CASE = { w: 640, h: 400, ink: '#1e2430', tiles: 16, moments: 8 };
const csPalm = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="#4f6b3a" fill="none" stroke-width="2"><path d="M0 0C2 -10 1 -18 3 -26" stroke="#7a5a3a"/><path d="M3 -26C-6 -34 -13 -30 -16 -24M3 -26C-3 -38 -10 -40 -15 -38M3 -26C9 -36 17 -35 21 -29M3 -26C7 -30 16 -28 18 -19M3 -26C2 -37 6 -42 10 -43"/></g>`;
const csTree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0V-8" stroke="#6d4f33" stroke-width="2"/><path d="M-9 -8C-13 -16 -6 -24 0 -23C7 -25 13 -16 9 -8Z" fill="#8a9a62" stroke="#4f6b3a" stroke-width="1.3"/><path d="M-4 -12h5M0 -17h5" stroke="#4f6b3a"/></g>`;
const csHouse = (x, y, w = 13, h = 9, c = '#c98d6a') => `<g transform="translate(${x} ${y})" stroke="${CASE.ink}"><path d="M0 0V${-h}H${w}V0Z" fill="#f6efdc"/><path d="M-2 ${-h}L${w / 2} ${-h - 7}L${w + 2} ${-h}Z" fill="${c}"/></g>`;
const csLabel = (x, y, t, a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" class="cs-lab">${esc(t)}</text>`;
const csRoad = (d, paved) => `<path d="${d}" fill="none" stroke="#7a5a3a" stroke-width="${paved ? 10 : 8}"/><path d="${d}" fill="none" stroke="${paved ? '#d9d2bf' : '#efe0b8'}" stroke-width="${paved ? 7 : 5}"/>`;
const csRail = d => `<path d="${d}" fill="none" stroke="${CASE.ink}" stroke-width="9" stroke-dasharray="2 7"/><path d="${d}" fill="none" stroke="${CASE.ink}" stroke-width="4.5"/><path d="${d}" fill="none" stroke="#efe6cc" stroke-width="2"/>`;
// Ce qu'on fait sur la case, un dessin par famille de métiers, centré sur (x, y)
const CS_KIND = { farm: 'field', ranch: 'herd', logging: 'logs', sawpit: 'logs', sawmill: 'logs', reforest: 'logs', palm: 'palms', fishery: 'nets', quarry: 'pit', clayPit: 'pit', ironMine: 'pit', coalMine: 'pit' };
const CS_DRAW = {
  field: (x, y) => { let h = `<g transform="translate(${x} ${y})" stroke="#8a6d2a" fill="none">`; for (const [a, b, c] of [[-62, -34, '#e0c979'], [4, -34, '#cfd08c'], [-62, 4, '#cfd08c'], [4, 4, '#e0c979']]) { h += `<rect x="${a}" y="${b}" width="60" height="32" fill="${c}" stroke="#7a5a3a"/>`; for (let i = 1; i < 6; i++) h += `<path d="M${a + 3} ${b + i * 5.3}H${a + 57}" stroke-width=".9"/>`; } return h + '</g>'; },
  herd: (x, y, r) => { let h = `<rect x="${x - 72}" y="${y - 40}" width="144" height="78" fill="none" stroke="#7a5a3a" stroke-width="1.6" stroke-dasharray="9 4"/>`; for (let i = 0; i < 11; i++) { const a = x - 58 + r() * 112, b = y - 26 + r() * 52; h += `<g transform="translate(${a.toFixed(0)} ${b.toFixed(0)})" fill="#6d4f33"><ellipse rx="6" ry="3.4"/><circle cx="7" cy="-3" r="2.4"/><path d="M-4 2v5M4 2v5" stroke="#6d4f33" stroke-width="1.4"/></g>`; } return h; },
  logs: (x, y) => `<g transform="translate(${x - 44} ${y + 8})" stroke="${CASE.ink}" stroke-width="1.3">${[0, 1, 2, 3].map(i => `<circle cx="${i * 15}" cy="0" r="7.5" fill="#c98d6a"/><circle cx="${i * 15}" cy="0" r="3" fill="none"/>`).join('')}${[0, 1, 2].map(i => `<circle cx="${7 + i * 15}" cy="-13" r="7.5" fill="#c98d6a"/><circle cx="${7 + i * 15}" cy="-13" r="3" fill="none"/>`).join('')}<path d="M66 6L112 -16M70 12L116 -10" stroke-width="2.2"/></g>`,
  palms: (x, y, r) => { let h = ''; for (let i = 0; i < 12; i++) h += csPalm(x - 55 + r() * 110, y - 8 + r() * 44, .65 + r() * .3); return h; },
  nets: (x, y) => `<g transform="translate(${x} ${y})" stroke="${CASE.ink}" fill="none" stroke-width="1.5"><path d="M-46 4H-4L-12 14H-38Z" fill="#c98d6a"/><path d="M-26 4V-20L-10 0" /><path d="M8 14V-14M48 14V-14M8 -12C20 -2 36 -2 48 -12M8 -4C20 6 36 6 48 -4M8 4C20 14 36 14 48 4M18 -8V8M28 -5V12M38 -8V8"/></g>`,
  pit: (x, y) => `<g transform="translate(${x} ${y})" stroke="${CASE.ink}" fill="none" stroke-width="1.4"><ellipse rx="56" ry="26" fill="#d9c9a4"/><ellipse rx="40" ry="17" cy="3" fill="#c4b28c"/><ellipse rx="23" ry="9" cy="6" fill="#a8966f"/><path d="M-52 -8l8 6M-30 -22l4 8M0 -26v8M30 -22l-4 8M52 -8l-8 6"/></g>`,
  works: (x, y) => `<g transform="translate(${x - 34} ${y + 14})" stroke="#b07a1e" fill="none" stroke-width="1.6"><path d="M0 0V-34M22 0V-34M44 0V-34M-4 -10H48M-4 -24H48M0 0L22 -10M22 -10L44 0M0 -24L22 -34"/><path d="M58 0V-50H26M58 -50L70 -40M34 -50V-38" stroke="${CASE.ink}"/><rect x="30" y="-38" width="9" height="7" fill="#c9a25a" stroke="${CASE.ink}"/></g>`,
  shop: (x, y) => `<g stroke="${CASE.ink}">${csHouse(x - 40, y + 14, 34, 20, '#8b8778')}${csHouse(x, y + 14, 34, 20, '#8b8778')}<path d="M${x + 38} ${y + 14}V${y - 30}H${x + 46}V${y + 14}" fill="#b9775a"/><path d="M${x + 42} ${y - 34}c-6 -8 8 -10 2 -20" fill="none" stroke="#4a5260"/></g>`,
};
const csPlural = (type, n) => ({ farm: 'Champs', ranch: n > 1 ? 'Ranchs' : 'Ranch', palm: 'Palmeraie', fishery: 'Pêcheurs' }[type] || FACILITIES[type].name) + (n > 1 && !['farm', 'ranch', 'palm', 'fishery'].includes(type) ? ` × ${fmt(n)}` : '');
// La carte : la mer du côté où elle est, le relief, le bourg à sa taille, la piste et le rail vers les voisins, ce qu'on fait, les travaux
function caseMapSvg(c) {
  const { w: W, h: H, ink } = CASE, r = makeRng(c.x * 977 + c.y * 131 + 7), nb = { e: cellAt(c.x + 1, c.y), w: cellAt(c.x - 1, c.y), s: cellAt(c.x, c.y + 1), n: cellAt(c.x, c.y - 1) }, sea = k => !!nb[k] && nb[k].terrain === 'sea';
  const label = `role="img" aria-label="Carte de la case ${cellName(c)}"`;
  const x0 = sea('w') ? 130 : -30, x1 = sea('e') ? W - 130 : W + 30, y0 = sea('n') ? 84 : -30, y1 = sea('s') ? H - 84 : H + 30, P = [], n1 = 6;
  if (!isLandCell(c)) { let h = ''; for (let i = 0; i < 40; i++) h += `<path d="M${(r() * W).toFixed(0)} ${(r() * H).toFixed(0)}q8 -7 16 0t16 0" fill="none" stroke="#2f5a7a" opacity=".6"/>`; return `<svg viewBox="0 0 ${W} ${H}" ${label}><rect width="${W}" height="${H}" fill="#c9d8dc"/>${h}</svg>`; }
  const edge = (a, b, m) => { for (let i = 0; i < n1; i++) { const t = i / n1, k = m && i ? (r() - .5) * 46 : 0; P.push([a[0] + (b[0] - a[0]) * t + (a[0] === b[0] ? k : 0), a[1] + (b[1] - a[1]) * t + (a[1] === b[1] ? k * .7 : 0)]); } };
  edge([x0, y0], [x1, y0], sea('n')); edge([x1, y0], [x1, y1], sea('e')); edge([x1, y1], [x0, y1], sea('s')); edge([x0, y1], [x0, y0], sea('w'));
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f1 = p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`, land = 'M' + f1(mid(P[P.length - 1], P[0])) + P.map((p, i) => `Q${f1(p)} ${f1(mid(p, P[(i + 1) % P.length]))}`).join('') + 'Z', anySea = ['e', 'w', 's', 'n'].some(sea);
  const ground = { beach: '#efe6cc', lagoon: '#e6e6cf', plain: '#e6e4c4', river: '#e6e4c4', plateau: '#efe2bd', mountain: '#e6d3b4', ridge: '#ead7b8', pass: '#e8d8b9' }[c.bank] || '#efe6cc';
  let m = `<rect width="${W}" height="${H}" fill="#c9d8dc"/>`;
  if (anySea) for (let i = 8; i >= 1; i--) m += `<path d="${land}" fill="none" stroke="#2f5a7a" stroke-opacity="${(.12 + (8 - i) * .07).toFixed(2)}" stroke-width="${i * 26 + 1.8}"/><path d="${land}" fill="none" stroke="#c9d8dc" stroke-width="${i * 26 - 1}"/>`;
  m += `<path d="${land}" fill="${ground}" stroke="${ink}" stroke-width="${anySea ? 2 : 0}"/>`;
  const J = [(Math.max(0, x0) + Math.min(W, x1)) / 2 + 10, clamp((Math.max(0, y0) + Math.min(H, y1)) / 2, 185, 215)], end = { e: [W, J[1] - 24], w: [0, J[1] + 20], s: [J[0] + 44, H], n: [J[0] - 26, 0] }, curve = k => { const e = end[k]; return `M${f1(J)}Q${k === 'e' || k === 'w' ? `${((J[0] + e[0]) / 2).toFixed(0)} ${J[1] + (k === 'e' ? 14 : -14)}` : `${J[0] + (k === 's' ? -10 : 14)} ${((J[1] + e[1]) / 2).toFixed(0)}`} ${f1(e)}`; };
  // Le relief et l'herbe, à la pointe
  const inside = (x, y) => x > x0 + 24 && x < x1 - 24 && y > y0 + 20 && y < y1 - 14;
  if (['mountain', 'ridge', 'pass'].includes(c.bank)) for (let i = 0; i < 9; i++) { const x = 60 + r() * (W - 120), y = 40 + r() * 62, s = 16 + r() * 18; if (inside(x, y)) m += `<g stroke="${ink}" fill="none"><path d="M${x - s} ${y + s * .6}Q${x - s * .2} ${y - s} ${x} ${y - s * .7}Q${x + s * .4} ${y - s * .5} ${x + s} ${y + s * .6}" fill="#d8bf98"/><path d="M${x + 3} ${y - s * .5}l${s * .3} ${s * .6}M${x + s * .3} ${y - s * .4}l${s * .3} ${s * .6}M${x + s * .55} ${y - s * .1}l${s * .2} ${s * .4}" stroke-width=".9"/></g>`; }
  for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H; if (inside(x, y)) m += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q4 -6 8 0" stroke="#a5a070" fill="none"/>`; }
  // Le fleuve entre par ses voisins de fleuve, ou descend du nord
  const riv = ['n', 's', 'w', 'e'].filter(k => nb[k] && (nb[k].terrain === 'river' || c.terrain === 'river' && nb[k].terrain === 'sea')), river = c.terrain === 'river';
  if (river) { const q = [Math.max(0, x0) + 96, H * .5], to = { n: [q[0] + 40, 0], s: [q[0] - 20, H], w: [0, q[1] + 40], e: [W, H - 50] }, D = (riv.length ? riv : ['n', 's']).map(k => `M${f1(q)}Q${f1([(q[0] + to[k][0]) / 2 + 26, (q[1] + to[k][1]) / 2 + (k === 'e' ? 90 : 0)])} ${f1(to[k])}`).join(''); m += `<path d="${D}" fill="none" stroke="#2f5a7a" stroke-width="35" stroke-linecap="round"/><path d="${D}" fill="none" stroke="#c9d8dc" stroke-width="32" stroke-linecap="round"/><path d="${D}" fill="none" stroke="#2f5a7a" stroke-width="16" opacity=".5"/><path d="${D}" fill="none" stroke="#c9d8dc" stroke-width="14"/>`; }
  // Forêt et palmiers, autant qu'il en reste
  const T = [], wood = forestHa0(c) > 0 ? clamp(forestHa(c) / SPACE.cellHa, 0, 1) : 0, trees = Math.round(wood * 90) || (c.bank === 'plain' ? 6 : 0); for (let i = 0; i < trees; i++) T.push([20 + r() * (W - 40), 40 + r() * (wood > .4 ? H - 50 : 120)]);
  for (const [x, y] of T.sort((a, b) => a[1] - b[1])) if (inside(x, y) && Math.abs(x - J[0]) + Math.abs(y - 130) > 150) m += csTree(x, y, .75 + r() * .4);
  // Les voies, puis le rail
  const lab = [], roads = c.road || c.paved ? ['w', 's', 'n', 'e'].filter(k => nb[k] && !sea(k) && (nb[k].road || nb[k].paved)) : [], rails = ['w', 's', 'n', 'e'].filter(k => nb[k] && (state.railLines || []).some(L => (L.path || []).some(([x, y], i, A) => x === c.x && y === c.y && [A[i - 1], A[i + 1]].some(z => z && z[0] === nb[k].x && z[1] === nb[k].y))));
  for (const k of roads) m += csRoad(curve(k), c.paved && nb[k].paved);
  if (rails.length) m += `<g transform="translate(16 16)">${rails.map(k => csRail(curve(k))).join('')}</g>`;
  for (const k of roads) if (nb[k].place) lab.push({ e: [W - 10, end.e[1] - 14, 'end'], w: [10, end.w[1] - 14, 'start'], s: [end.s[0] + 14, H - 12, 'start'], n: [end.n[0] + 14, 20, 'start'] }[k].concat('Vers ' + nb[k].place));
  // Le port : une jetée et un navire du côté de la mer
  const port = allPorts().find(p => { const d = depotById(p.depotId); return d && d.x === c.x && d.y === c.y; }), side = ['w', 'e', 's', 'n'].find(sea);
  if (port && side) { const v = side === 'w' || side === 'e', x = side === 'w' ? x0 : side === 'e' ? x1 : J[0] - 60, y = v ? J[1] : side === 's' ? y1 : y0, a = side === 'w' ? -1 : 1, b = side === 'n' ? -1 : 1;
    m += v ? `<g stroke="${ink}" stroke-width="2"><path d="M${x + a * -14} ${y - 6}H${x + a * 62}M${x + a * -14} ${y + 6}H${x + a * 62}"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${x + a * (8 + i * 12)} ${y - 10}V${y + 12}" stroke-width="1.5"/>`).join('')}</g>` : `<g stroke="${ink}" stroke-width="2"><path d="M${x - 6} ${y - b * 12}V${y + b * 40}M${x + 6} ${y - b * 12}V${y + b * 40}"/></g>`;
    const sx = v ? x + a * 92 : x + 60, sy = v ? y - 12 : y + b * 44; m += `<g transform="translate(${sx} ${sy})" stroke="${ink}" fill="#f6efdc" stroke-width="1.5"><path d="M-26 8H26L18 20H-18Z" fill="#7a5a3a"/><path d="M-8 8V-34M10 8V-28"/><path d="M-22 2C-14 -10 -14 -20 -20 -28L-8 -30V2ZM-5 2C2 -10 2 -20 -4 -28L8 -24V2Z"/></g>`; lab.push([clamp(sx, 40, W - 40), sy + 44, 'middle', 'Port']); if (v) m += csRoad(`M${f1([x + a * -12, y])}L${f1(J)}`); }
  // Les gens : autant de toits que d'habitants (un pour quatre-vingt-dix, soixante-dix au plus)
  const homes = c.pop >= 1 ? clamp(Math.round(c.pop / 90), 2, 70) : 0, cols = Math.max(3, Math.min(11, Math.ceil(Math.sqrt(homes * 2)))), town = isCapital(c) || townsAt(c).length > 0, tx = J[0] - cols * 8.5, rows = Math.ceil(homes / cols), ty = Math.max(y0 + 46, J[1] - 12 - rows * 8 - 20);
  for (let i = 0; i < homes; i++) { const j = Math.floor(i / cols); m += csHouse((tx + (i % cols) * 17 + r() * 3 + (j % 2) * 5).toFixed(1), (ty + j * 17 + r() * 2).toFixed(1), 11 + r() * 3, 8 + r() * 3, town ? (r() > .6 ? '#b9775a' : '#c98d6a') : '#c2a878'); }
  if (homes) lab.push([J[0], ty - (isCapital(c) ? 56 : 24), 'middle', isCapital(c) ? 'Capitale' : town ? 'Bourg' : 'Hameau']);
  if (isCapital(c)) m += `<g stroke="${ink}"><path d="M${J[0]} ${ty - 14}V${ty - 48}" stroke-width="2"/><path d="M${J[0]} ${ty - 48}L${J[0] + 26} ${ty - 41}L${J[0]} ${ty - 34}Z" fill="#b23a2e"/></g>`;
  // Ce qu'on fait ici : les plus grands métiers d'abord, chacun sur un coin de terre ; puis les entrepôts et les travaux
  const F = {}; for (const f of facilitiesAt(c)) if (!f.ruin) (F[f.type] = F[f.type] || []).push(f);
  const acts = Object.entries(F).sort((a, b) => b[1].reduce((t, f) => t + (f.level || 1), 0) - a[1].reduce((t, f) => t + (f.level || 1), 0)).map(([t, L]) => ({ k: CS_KIND[t] || 'shop', t: csPlural(t, L.length) })), wh = state.depots.filter(d => d.x === c.x && d.y === c.y && d.warehouse).length, going = state.projects.filter(p => p.x === c.x && p.y === c.y && p.status === 'active' && !['road', 'segment'].includes(p.type));
  if (c.found && !acts.some(a => a.k === 'pit')) acts.push({ k: 'pit', t: `Gisement : ${DEPOSITS[c.found].toLowerCase()}` }); if (!acts.some(a => a.k === 'palms') && palmHa(c)) acts.push({ k: 'palms', t: 'Palmiers' });
  if (wh) acts.splice(2, 0, { k: 'wh', t: wh > 1 ? 'Entrepôts' : 'Entrepôt' }); 
  const spots = [[W - 110, 300], [110, 320], [W - 110, 70], [110, 70], [J[0] - 70, 330], [J[0] + 120, 330]].filter(([x, y]) => x - 76 > x0 && x + 76 < x1 && y - 40 > y0 && y + 52 < y1 && !(river && x < 230)).filter((p, i, A) => A.slice(0, i).every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) > 160)).slice(0, 6), shore = ([x, y]) => Math.min(sea('w') ? x - x0 : 999, sea('e') ? x1 - x : 999, sea('s') ? y1 - y : 999, sea('n') ? y - y0 : 999);
  { const n = acts.findIndex(a => a.k === 'nets'), s = spots.reduce((b, p, i) => shore(p) < shore(spots[b]) ? i : b, 0); if (n >= 0 && spots.length && s < acts.length) { const t = acts[s]; acts[s] = acts[n]; acts[n] = t; } } // les pêcheurs près de la mer
  if (going.length && spots.length) acts.splice(Math.min(3, spots.length - 1), 0, { k: 'works', t: going.length > 1 ? `${fmt(going.length)} chantiers` : 'Un chantier' }); // les travaux ont toujours leur place
  acts.slice(0, spots.length).forEach((a, i) => { const [x, y] = spots[i]; m += a.k === 'wh' ? csHouse(x - 36, y + 4, 26, 13, '#8b8778') + csHouse(x - 2, y + 4, 26, 13, '#8b8778') + (wh > 2 ? csHouse(x - 20, y + 26, 26, 13, '#8b8778') : '') : CS_DRAW[a.k](x, y, r); lab.push([x, y + (a.k === 'wh' && wh <= 2 ? 26 : 56), 'middle', a.t]); });
  return `<svg viewBox="0 0 ${W} ${H}" ${label}>${m}${lab.map(([x, y, a, t]) => csLabel(x, y, t, a)).join('')}</svg>`;
}
// Les tuiles : ce qui est bâti, puis ce qui est en chantier ou dans la file, une par sorte
function caseTiles(c) {
  const at = o => o.x === c.x && o.y === c.y, B = [], W = [], few = (n, name) => n > 1 ? `${name} × ${fmt(n)}` : name, go = (id, sec, sub) => `data-action="goto" data-id="${id}"${sec ? ` data-sec="${esc(sec)}"` : ''}${sub ? ` data-sub="${esc(sub)}"` : ''}`, by = (L, k) => { const M = new Map(); for (const x of L) { const v = String(k(x)).replace(/ \(.*$/, ''); M.set(v, [...(M.get(v) || []), x]); } return [...M]; };
  for (const P of allPorts()) if (at(depotById(P.depotId))) B.push({ t: P.built ? 'Port' : 'Débarquement', s: `${fmt(P.unloadTPerWeek)} t par semaine`, a: go('transport', 'Ports') });
  const wh = state.depots.filter(x => at(x) && x.warehouse); if (wh.length) B.push({ t: few(wh.length, 'Entrepôt'), s: `${eN(wh.reduce((t, w) => t + stockTons(w), 0))} t sur ${eN(wh.reduce((t, w) => t + capacityOf(w), 0))}`, a: go('transport', 'Stocks') });
  const mk = (state.markets || {})[idx(c.x, c.y)]; if (mk && placesTotal(mk)) B.push({ t: 'Marché', s: `${fmt(placesTotal(mk))} places`, a: go('commerce', 'Marché intérieur') });
  if (placesAt(c) >= 1) B.push({ t: 'Logements', s: `${fmtP(placesAt(c))} places`, a: go('interior', 'Logement') });
  for (const [k, L] of by(facilitiesAt(c), f => f.type + (f.ruin ? ':r' : f.firm ? ':p' : ''))) { const f = L[0], lv = Math.round(L.reduce((t, x) => t + (x.level || 1), 0) / L.length), stop = L.filter(x => !(x.lastOutput > 0)).length; B.push({ t: few(L.length, FACILITIES[f.type].name), s: f.ruin ? 'en friche' : `${f.firm ? 'privé' + (L.length > 1 ? 's' : '') + ', ' : ''}niveau ${fmt(lv)}${stop ? `, <span class="warn">${stop === L.length ? 'à l’arrêt' : `${fmt(stop)} à l’arrêt`}</span>` : ''}`, a: f.ruin ? go('holdings', 'Friches') : f.firm ? go('economy', 'Secteur privé') : `data-action="open-enterprise" data-type="${entKeyOf(f)}"` }); }
  for (const [k, L] of by(state.offices.filter(o => at(o) && !OFFICE_TYPES[o.type].noSite), o => OFFICE_TYPES[o.type].name)) B.push({ t: few(L.length, k), s: `${eN(L.reduce((t, o) => t + officeOpex(o), 0))} par mois`, a: go(OFFICE_TYPES[L[0].type].ministry) });
  const name = p => { const f = p.facilityId && facilityById(p.facilityId); return p.type === 'expand' && f ? `${FACILITIES[f.type].name} : agrandir` : p.type === 'expand' && p.warehouseId ? 'Entrepôt : agrandir' : (PROJECTS[p.type] || {}).name || p.name; };
  for (const [k, L] of by(state.projects.filter(p => at(p) && ['active', 'queued'].includes(p.status) && !['road', 'segment'].includes(p.type)), name)) { const on = L.filter(p => p.status === 'active'), v = on.length ? on.reduce((t, p) => t + p.progress, 0) / on.length : 0, stop = on.length && on.every(p => !p.working); W.push({ t: few(L.length, k), s: !on.length ? 'dans la file' : `${fmtP(v * 100)} %${stop ? ', <span class="warn">arrêté</span>' : ''}`, w: v, on: on.length, a: `data-action="open-project" data-id="${(on[0] || L[0]).id}"` }); }
  W.sort((a, b) => b.w - a.w); const room = CASE.tiles, nb = Math.max(0, Math.min(B.length, room - Math.min(W.length, 6))), nw = Math.min(W.length, room - nb), out = [...B.slice(0, nb), ...W.slice(0, nw)], more = B.length + W.length - out.length;
  if (more > 0) { out.pop(); out.push({ t: `Et ${fmt(more + 1)} autres`, s: [...B.slice(nb), ...W.slice(nw)].map(x => x.t).slice(0, 3).join(', '), a: '' }); }
  return out;
}
// Les grandes parts de la terre ; le détail au survol
function caseLand(c) {
  const all = SPACE.cellHa, P = occupiedParts(c), sites = new Set(facilitiesAt(c).map(facilityName)), is = l => l.startsWith('chantier') ? 'Chantiers' : sites.has(l) ? 'Champs et sites' : 'Bâti et voies', G = {}; for (const [l, h] of P) { const k = is(l); (G[k] = G[k] || []).push([l, h]); }
  const out = Object.entries(G).map(([k, L]) => ({ k, h: L.reduce((t, x) => t + x[1], 0), d: L.slice().sort((a, b) => b[1] - a[1]).slice(0, 12).map(([l, h]) => `${l} : ${fmt(Math.round(h * 10) / 10)} ha`).join('\n') })), wood = forestHa(c) || 0, free = freeHa(c), rest = Math.max(0, all - out.reduce((t, x) => t + x.h, 0) - wood - free);
  if (wood >= 1) out.push({ k: 'Forêt', h: wood, d: `${fmt(forestHa0(c))} ha à l’origine` }); if (palmHa(c) >= 1 && free >= 1) out.push({ k: 'Libre, dont palmeraie', h: free, d: `palmeraie naturelle : ${fmt(palmHa(c))} ha` }); else if (free >= 1) out.push({ k: 'Libre', h: free, d: 'à prendre par un site, un bourg ou des paysans' }); if (rest >= all * .01) out.push({ k: 'Eau, sable, pente', h: rest, d: 'rien ne s’y bâtit' });
  return out.map(x => ({ ...x, p: x.h / all }));
}
const CS_LAND = { 'Bâti et voies': '#b9775a', 'Champs et sites': '#d9bf72', Chantiers: '#c9a25a', 'Forêt': '#8a9a62', 'Libre': '#efe6cc', 'Libre, dont palmeraie': '#cfd6a4', 'Eau, sable, pente': '#c9d8dc' };
function renderCellView() {
  const el = document.getElementById('cellview');
  if (!el) return;
  if (!ui.cellView) { el.hidden = true; return; }
  const c = cellAt(ui.cellView.x, ui.cellView.y), land = isLandCell(c), d = land ? districtOf(c) : null, km = v => v < 0.05 ? 'sur place' : formatTravel(v), G = {};
  for (const f of facilitiesAt(c)) if (!f.ruin && f.lastOutput > 0) G[siteGood(f)] = (G[siteGood(f)] || 0) + f.lastOutput * WEEKS_PER_MONTH;
  const made = Object.entries(G).sort((a, b) => b[1] * marketPrice(b[0]) - a[1] * marketPrice(a[0])).slice(0, 3), mk = (state.markets || {})[idx(c.x, c.y)], roof = Math.max(0, dNoRoof(c)), reach = v => v >= .995 ? 'à portée de tous' : v < .005 ? '<span class="warn">à portée de personne</span>' : `à portée de ${fmtP(v * 100)} %`;
  const place = [d ? row('District', goBtn(d.name.replace(/^District d(e |u |’)/, ''), 'districts', d.name)) : row('District', 'aucun'), row('Du port', km(cartDays(cellOf(portDepot()), c))), row('De la capitale', km(cartDays(homeCell(), c))), row('Il y passe', c.passAvg >= .5 ? `${eN(c.passAvg)} t par semaine` : 'rien'),
    ...made.map(([g, q]) => row(GOODS[g].name, `${eN(q)} ${GOODS[g].unit} par mois`)), c.found ? row('Gisement', `${DEPOSITS[c.found].toLowerCase()}, ${tonsText(depositLeft(c))}`) : c.hints && Object.keys(c.hints).length ? row('Indices', hintsText(c)) : '', seaSides(c) && fishOf(c) ? row('Poisson', FISHING.statusNames[fishStatus(c)]) : ''].filter(Boolean).slice(0, 8);
  const folk = c.pop >= 1 ? [row('Habitants', fmtP(c.pop)), row('Actifs', fmtP(c.actives || 0)), row('Sans travail', c.unemployed >= 1 ? `<span class="warn">${fmtP(c.unemployed)}</span>` : 'personne'), row('Sans logement', roof >= 1 ? `<span class="warn">${fmtP(roof)}</span>` : 'personne'), row('Places de marché', mk && placesTotal(mk) ? fmt(placesTotal(mk)) : 'aucune'), row('Police', reach(c.coverage || 0)), row('Juge', reach(c.court || 0))] : [];
  const L = land ? caseLand(c) : [], T = land ? caseTiles(c) : [], M = momentsOf(c).slice(-CASE.moments), ter = `${isCapital(c) ? 'capitale · ' : ''}${TERRAINS[c.terrain].name.toLowerCase()}${c.forest ? ', boisée' : ''}${c.palm ? ', palmiers' : ''} · ${fmt(Math.round(c.alt))} m`;
  const pad = T.length ? Array(Math.max(0, Math.ceil(T.length / 4) * 4 - T.length)).fill('<div class="cs-t void"></div>').join('') : '';
  el.innerHTML = `<div class="cv-card"><div class="cv-head"><h2>${esc(c.place || `Case ${cellName(c)}`)}</h2><small>${c.place ? `Case ${cellName(c)} · ` : ''}${ter}</small>${button('close-cell', '✕', 'class="close" title="Fermer (Échap)"')}</div>`
    + `<div class="cs-top">${caseMapSvg(c)}<div class="cs-sum">${land ? `<div><h3>La case</h3><table>${place.join('')}</table></div><div><h3>Les gens</h3>${folk.length ? `<table>${folk.join('')}</table>` : '<p>Personne n’habite ici.</p>'}</div><div class="cs-land"><h3>Les terres</h3><div class="bar3">${L.map(x => `<b style="width:${(x.p * 100).toFixed(1)}%;background:${CS_LAND[x.k]}" title="${esc(`${x.k}, ${fmt(Math.round(x.h))} ha\n${x.d}`)}"></b>`).join('')}</div><p>${L.map(x => `<span title="${esc(x.d)}"><i style="background:${CS_LAND[x.k]}"></i>${x.k} ${x.p < .01 ? 'moins de 1' : fmtP(x.p * 100)} %</span>`).join('')}</p></div>` : '<p>La mer.</p>'}</div></div>`
    + (land ? `<div class="cs-low"><div><h3>Bâti et en chantier</h3>${T.length ? `<div class="cs-grid">${T.map(t => `<div class="cs-t${t.w !== undefined ? ' work' : ''}${t.a ? ' go' : ''}" title="${esc(t.t)}" ${t.a}><b>${esc(t.t)}</b><small>${t.s}</small>${t.w ? `<u style="width:${(t.w * 100).toFixed(0)}%"></u>` : ''}</div>`).join('')}${pad}</div>` : '<p>Rien de bâti ici.</p>'}</div><div><h3>Grands moments</h3>${M.length ? `<ul class="cs-mom">${M.map(e => `<li title="${shortDate(e.day)}"><time>${dateOf(e.day).getUTCFullYear()}</time><span>${esc(e.t)}</span></li>`).join('')}</ul>` : '<p>Rien de marquant pour l’instant.</p>'}</div></div>` : '') + '</div>';
  el.hidden = false;
}
