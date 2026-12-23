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
  if (!dlg || !state.namingDistrict || dlg.open) return;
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
  if (w.step === 0) html += `<h4>${first ? 'Le premier district de Rasi' : `Un district naît autour de ${isCapital(c) ? 'la capitale' : cellName(c)}`}</h4>` + wizLetter([
    first ? `Rasi ouvre aujourd’hui son premier district : un premier pas vers un pays qui se gouverne lui-même. Autour de la capitale, sur ${size} cases jusqu’au fleuve, une administration locale tiendra désormais l’état civil, la police, les dispensaires, les marchés et les pistes.`
      : `${isCapital(c) ? 'La capitale' : cellName(c)} vient de passer ${fmt(DISTRICT.minPop)} habitants. Un district naît autour d’elle : ${size} cases, jusqu’au fleuve. Il tiendra l’état civil, la police, les dispensaires, les marchés et les pistes de son territoire.`,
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
    html += `<h4>${esc(c.name)}</h4>${c.intro ? `<p>${esc(c.intro)}</p>` : ''}<div class="found-opts wiz-col">` + Object.entries(c.options).map(([o, x]) => `<label class="found-opt"><input type="radio" name="fc-${k}" value="${o}"${o === w.choices[k] ? ' checked' : ''}> <b>${esc(x.name)}</b>${o === c.default && !c.keepCurrentUntilChosen && !c.fresh ? ' <small>(l’usage d’aujourd’hui)</small>' : ''}<br><small>${esc(x.text)}</small></label>`).join('') + '</div>';
  } else {
    const L = f.candidates[w.cand];
    html += '<h4>Récapitulatif</h4><div class="cahier"><div class="cahier-col">'
      + `<div class="compte-row"><span>${gov ? 'Gouverneur' : 'Ministre'}</span><b>${esc(L.name)}</b></div>`
      + choices.map(([k, c]) => `<div class="compte-row"><span>${esc(c.name)}</span><b>${esc(c.options[w.choices[k]].name)}</b></div>`).join('')
      + `</div></div>${choices.length ? `<p><small>${many ? 'Ces choix deviennent des lois : le Conseil pourra les changer.' : 'Ce choix devient une loi : le Conseil pourra la changer.'}</small></p>` : ''}`;
  }
  document.getElementById('foundingBody').innerHTML = html + wizNav(w.step, steps.length - 1, 'Fonder et inscrire au registre');
}
// ---------- Objectifs annuels : l'écran du 1er octobre, en quatre pages (objectifs, marche à suivre, programme, districts) ----------
// La partie est en pause tant que le programme n'est pas validé ; l'écran attend la fin d'une cérémonie de fondation.
const PLAN_PAGES = ['Arbitrage', 'Objectifs', 'Marche à suivre', 'Chantiers payés', 'Districts'];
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
  document.getElementById('planTitle').textContent = `Budget et chantiers de l’année ${pl.year}`;
  const tabs = '<p class="plan-tabs">' + PLAN_PAGES.map((t, i) => i === pl.page ? `<b>${i + 1}. ${t}</b>` : button('plan-page', `${i + 1}. ${t}`, `data-page="${i}" class="small"`)).join(' · ') + '</p>';
  const body = [sessionHtml, planObjectivesHtml, planStepsHtml, planProgramHtml, planDistrictsHtml][pl.page](pl);
  const nav = `<p class="plan-nav">${button('plan-later', 'Fermer, y revenir plus tard')}<span style="flex:1"></span>${pl.page > 0 ? button('plan-page', '← Précédent', `data-page="${pl.page - 1}"`) : ''} `
    + (pl.page < PLAN_PAGES.length - 1 ? button('plan-page', 'Suivant →', `data-page="${pl.page + 1}"`) : button('plan-ok', `Arrêter le budget ${pl.year}`)) + (pl.page === 0 ? button('plan-ok', `Arrêter le budget ${pl.year}`, 'class="act"') : '') + '</p>';
  document.getElementById('planBody').innerHTML = tabs + body + nav;
}
// La cible se règle dans l'unité de l'objectif (celle du bien pour une production)
const planUnit = o => { const u = objDef(o).unit; return u === 'good' ? `${GOODS[o.arg].unit} par mois` : u === 'money' ? 'par mois' : u; };
const planStepOf = o => objDef(o).step || Math.max(1, roundTarget((o.target || 0) / 10));
const matsText = m => Object.entries(m || {}).filter(([, q]) => q > 0).map(([g, q]) => `${qtyLabel(g, q)} ${GOODS[g].name.toLowerCase()}`).join(', ');
const deskTitle = d => d === 'commission' ? 'Échéances de la commission' : d === 'governor' ? 'Gouverneur' : bureauName(d);
// L'arbitrage : une ligne par ministère (demandé, avis des Finances, accordé) ; à droite, l'enveloppe qui se vide
function sessionHtml(pl) {
  const X = sessionSums(pl), Z = sessionState(pl), rows = Object.values(X.rows).sort((a, b) => b.opex + b.capex - a.opex - a.capex), n = v => fmt(Math.round(v)), kind = sessionCouncil(pl.year - 1);
  const adv = r => { const g = Z.advice.grant[r.m] || { opex: 0, capex: 0 }, a = r.opex + r.capex, k = a > 0 ? (g.opex + g.capex) / a : 1; return k > 0.98 ? '<b class="st-pour">favorable</b>' : k > 0.5 ? '<b class="st-reserve">à réduire</b>' : '<b class="st-contre">à reporter</b>'; };
  const inp = (m, f, v, max) => `<input type="number" min="0" max="${Math.round(max)}" step="${max > 20000 ? 1000 : 100}" value="${Math.round(v)}" data-session="${m}" data-f="${f}">`;
  const drop = r => { const g = Z.grant[r.m]; let left = g.capex; const off = r.list.slice().sort((a, b) => b.rank - a.rank).filter(l => (left -= l.cost) < -1); return off.length ? `<small title="${esc(off.map(l => l.name).join(', '))}">attend : ${esc(off[off.length - 1].name)}${off.length > 1 ? ` et ${fmt(off.length - 1)} autre${off.length > 2 ? 's' : ''}` : ''}</small>` : ''; };
  const bar = (l, v, c = '') => `<div class="sess-line"><span>${l}</span><b class="${c}">${v}</b></div>`, used = X.envelope > 0 ? clamp(X.given / X.envelope, 0, 1) : 1;
  return `<div class="sess"><div><table class="grid plan"><tr><th>Ministère</th><th>Fonctionnement demandé</th><th>Accordé</th><th>Chantiers demandés</th><th>Accordé</th><th>Finances</th></tr>${rows.map(r => `<tr><td class="sess-m"><b>${bureauName(r.m)}</b> ${drop(r)}</td><td>${r.opex >= 1 ? n(r.opex) : '—'}</td><td>${r.opex >= 1 ? inp(r.m, 'opex', Z.grant[r.m].opex, r.opex) : ''}</td><td>${r.capex >= 1 ? n(r.capex) : '—'}</td><td>${r.capex >= 1 ? inp(r.m, 'capex', Z.grant[r.m].capex, r.capex) : ''}</td><td>${adv(r)}</td></tr>`).join('')}${X.dAsk >= 1 ? `<tr><td><b>Districts</b></td><td colspan="2">${n(X.dAsk)} de dotations demandées</td><td colspan="2">${n(X.D)} accordés</td><td><a href="#" class="lk" data-action="plan-page" data-page="4">Districts</a></td></tr>` : ''}</table>${sessionLinesHtml(X, Z)}</div>
    <aside><h4>L’enveloppe</h4>${bar('Recettes propres', n(X.own))}${bar('Dotation de la Commission', n(X.endowment))}${X.cash >= 1 ? bar('Déjà en caisse', n(X.cash)) : ''}${bar('Échéances de la dette', fmtSigned(-Math.round(X.debt)), 'neg')}${X.progs >= 1 ? bar('Tranches des programmes', fmtSigned(-Math.round(X.progs))) : ''}${bar('Réserve pour imprévus', fmtSigned(-Math.round(X.reserve)))}<div class="sess-line"><span>Emprunt, en quatre levées</span><input type="number" min="0" max="${Math.round(X.able)}" step="1000" value="${Math.round(X.borrow)}" data-session="borrow" data-f="borrow"></div><small>au plus ${n(X.able)}${X.roll >= 1 ? `, dont ${n(X.roll)} pour rendre d’anciens emprunts` : ''}</small>
      <div class="sess-line tot"><span>Enveloppe</span><b>${n(X.envelope)}</b></div><div class="sess-bar"><i style="width:${Math.round(used * 100)}%" class="${X.left < -0.5 ? 'over' : ''}"></i></div>${bar('Accordé', n(X.given))}${bar(X.left < -0.5 ? 'Il manque' : 'Reste', n(Math.abs(X.left)), X.left < -0.5 ? 'neg' : 'pos')}
      <p>${button('session-follow-page', 'Suivre les Finances')}</p><small>${X.left < -0.5 ? 'Tant qu’il manque de l’argent, le budget ne peut pas être arrêté : coupez, ou empruntez. ' : ''}${kind === 'vote' ? 'Le conseil votera le 25 octobre.' : kind === 'avis' ? 'Le conseil donnera son avis le 25 octobre.' : 'Le conseil sera informé.'}</small></aside></div>`;
}
// Les quatre budgets que défendent la Veille économique, la Recherche et l'agence de la réserve ; la réserve se vote produit par produit
function sessionLinesHtml(X, Z) {
  const K = Object.keys(X.lines), n = v => fmt(Math.round(v)); if (!K.length) return '';
  const adv = k => { const a = X.lines[k].ask, g = (Z.advice.lines || {})[k] || 0, r = a > 0 ? g / a : 1; return r > 0.98 ? '<b class="st-pour">favorable</b>' : r > 0.3 ? `<b class="st-reserve">à réduire</b> à ${n(g)}` : '<b class="st-contre">à reporter</b>'; };
  let html = `<table class="grid plan"><tr><th>Autres budgets</th><th>Défendu par</th><th>Demandé</th><th>Accordé</th><th>Finances</th></tr>${K.map(k => `<tr><td class="sess-m"><b>${BUDGET_LINES[k].name}</b> <small>${X.lines[k].why}</small></td><td>${BUDGET_LINES[k].who}</td><td>${n(X.lines[k].ask)}</td><td>${k === 'reserve' ? n(Z.lines.reserve || 0) : `<input type="number" min="0" max="${Math.round(X.lines[k].ask)}" step="${X.lines[k].ask > 20000 ? 1000 : 100}" value="${Math.round(Z.lines[k] || 0)}" data-session="${k}" data-f="line">`}</td><td>${adv(k)}</td></tr>`).join('')}</table>`;
  if (X.lines.reserve) html += `<details class="sess-res" ${ui.sessRes ? 'open' : ''} ontoggle="ui.sessRes = this.open"><summary>Réserve stratégique : choisir les produits (${fmt(Object.keys(Z.pick).length)} sur ${fmt(X.lines.reserve.items.length)})</summary><div>${X.lines.reserve.items.map(x => `<label title="${esc(x.why)}"><input type="checkbox" data-pick="${x.g}"${Z.pick[x.g] ? ' checked' : ''}> <b>${GOODS[x.g].name}</b> <small>${x.had ? '' : 'à créer, '}${fmt(x.weeks)} semaines${x.storeCost ? ', entrepôt compris' : ''}</small> <span>${n(x.cost + x.storeCost)}</span></label>`).join('')}</div></details>`;
  return html;
}
function planObjectivesHtml(pl) {
  let html = `<p>Chaque ministre propose ses objectifs pour ${pl.year}, tirés de ses recommandations du moment. Gardez, retirez, changez la cible, ou ajoutez un objectif. Les échéances de la commission entrent d’office.</p>`;
  for (const d of [...new Set(pl.objectives.map(o => o.desk))]) {
    const xs = pl.objectives.filter(o => o.desk === d), L = d === 'commission' ? null : ministerOf(d);
    html += `<h4>${deskTitle(d)}${L ? ` : ${esc(L.name)} <small>(compétence ${fmt(L.competence)}/5)</small>` : ''}</h4>`;
    html += '<table class="grid plan"><tr><th>Objectif</th><th>Aujourd’hui</th><th>Cible</th><th>Pourquoi</th><th></th></tr>';
    for (const o of xs) {
      const def = objDef(o);
      const target = def.sense === 'done' ? objTargetText(o)
        : `${def.sense === 'max' ? 'au plus' : 'au moins'} <input type="number" class="small" step="${planStepOf(o)}" value="${Math.round(o.target * 100) / 100}" data-plan-target="${o.id}"${o.keep ? '' : ' disabled'}> ${planUnit(o)}`;
      const by = d !== 'commission' && deskOf(o.ministry) !== d ? `<br><small>porté par ${deskTitle(o.ministry)}</small>` : '';
      html += `<tr class="${o.keep ? '' : 'plan-off'}"><td><b>${objTitle(o)}</b>${by}</td><td>${objFmt(o, objValue(o))}</td><td>${target}</td><td><small>${esc(o.why)}</small></td>`
        + `<td>${o.mandatory ? '<small>d’office</small>' : button('plan-obj', o.keep ? 'Retirer' : 'Reprendre', `data-id="${o.id}" class="small"`)}</td></tr>`;
    }
    html += '</table>';
  }
  if (!pl.objectives.length) html += '<p>Aucune proposition : les ministres n’ont rien de mesurable à proposer cette année.</p>';
  const dc = defensePlanCap(pl), cur = state.defense ? state.defense.cap : { Q: 0, N: 0 };
  html += `<h4>Défense</h4><table class="grid plan"><tr><th>Objectif</th><th>Aujourd’hui</th><th>Cible</th><th>Pourquoi</th></tr><tr><td><b>Plafond d’effectifs de la Défense</b></td><td>${fmtP(cur.Q)} Q, ${fmtP(cur.N)} N</td>`
    + `<td><input type="number" class="small" min="0" step="1" value="${dc.Q}" data-plan-defcap="Q"> Q · <input type="number" class="small" min="0" step="1" value="${dc.N}" data-plan-defcap="N"> N</td>`
    + `<td><small>${pl.defenseCapEdited ? 'fixé par vous' : 'besoins actuels des corps, plus ceux des chantiers du programme (ports, postes)'}</small></td></tr></table>`;
  const add = addableObjectives().filter(([k]) => !pl.objectives.some(o => o.key === k && o.keep));
  if (add.length) html += `<p>Ajouter un objectif : <select id="planAdd">${add.map(([k, l]) => `<option value="${esc(k)}">${l}</option>`).join('')}</select> ${button('plan-add', 'Ajouter', 'class="small"')}</p>`;
  return html;
}
function planStepsHtml(pl) {
  let html = '<p>Pour chaque objectif gardé, la marche à suivre que propose son ministère : les chantiers (lieu, coût, matériaux, durée) et les autres étapes. Retirez les lignes dont vous ne voulez pas. Le lieu d’un chantier se change sur sa fiche, tant qu’il n’a pas démarré.</p>';
  const kept = pl.objectives.filter(x => x.keep);
  if (!kept.length) return html + '<p>Aucun objectif gardé.</p>';
  for (const o of kept) {
    const xs = pl.steps[o.id] || [];
    html += `<h4>${objTitle(o)} : ${objTargetText(o)} <small>(aujourd’hui ${objFmt(o, objValue(o))})</small></h4>`;
    if (!xs.length) { html += '<p><small>Rien à bâtir ni à faire de plus : l’objectif dépend de la marche courante du pays.</small></p>'; continue; }
    html += '<table class="grid plan"><tr><th>Étape</th><th>Lieu</th><th>Coût</th><th>Matériaux</th><th>Durée minimale</th><th></th></tr>';
    for (const s of xs) {
      const tog = s.kind === 'existing' ? '' : button('plan-step', s.keep ? 'Retirer' : 'Reprendre', `data-id="${o.id}" data-key="${esc(s.key)}" class="small"`);
      if (s.kind === 'project') html += `<tr class="${s.keep ? '' : 'plan-off'}"><td>Chantier : <b>${s.name}</b><br><small>porteur : ${deskTitle(s.ministry)}</small></td><td>${cellName(cellAt(s.x, s.y))}</td><td>${fmt(s.cost)}</td><td><small>${matsText(s.materials)}</small></td><td>${fmt(s.minWeeks)} sem.</td><td>${tog}</td></tr>`;
      else if (s.kind === 'existing') { const p = projectById(s.projectId); html += `<tr><td colspan="5">${s.text}${p ? ` (${statusText(p)})` : ''}</td><td></td></tr>`; }
      else html += `<tr class="${s.keep ? '' : 'plan-off'}"><td colspan="4">${s.text}</td><td><small>${s.where}</small></td><td>${tog}</td></tr>`;
    }
    html += '</table>';
  }
  return html;
}
function planProgramHtml(pl) {
  sessionState(pl);
  const R = programRows(pl), y0 = pl.year - 1, X = sessionSums(pl), payable = R.rows.filter(r => !r.beyond).reduce((t, r) => t + r.cost, 0);
  let html = `<p>Les chantiers de tous les ministères, dans l’ordre où ils démarreront à partir du 1er janvier ${pl.year}, selon les équipes. Au-dessus de la ligne, l’argent est là ; en dessous, le chantier attend l’an prochain. Pour en faire passer un de plus, il faut en descendre un autre ou emprunter. D’octobre à décembre, la ${DISTRIBUTION.name} commande les matériaux des premiers et le corps des ouvriers recrute.</p>`;
  html += kpis([['Accordé aux chantiers', fmt(Math.round(X.gCapex))], ['Chantiers payés', fmt(Math.round(payable))], ['Tout le programme', fmt(Math.round(R.total))], ['Reste de l’enveloppe', fmtSigned(Math.round(X.left)), X.left < -0.5 ? 'neg' : 'pos']]);
  if (!R.rows.length) html += '<p>Aucun chantier au programme.</p>';
  else {
    html += `<table class="grid plan"><tr><th>Rang</th><th>Chantier</th><th>Objectif</th><th>Lieu</th><th>Coût en ${pl.year}</th><th>Cumul</th><th></th></tr>`;
    let crossed = false, i = 0;
    for (const r of R.rows) {
      if (r.beyond && !crossed) { crossed = true; html += `<tr><td colspan="7"><span class="stamp">L’argent s’arrête ici</span> au-delà, les chantiers attendent ${pl.year + 1}</td></tr>`; }
      const k = pl.order.indexOf(r.key);
      const mv = r.fixed ? '<small>en cours</small>' : `${button('plan-move', '↑', `data-key="${esc(r.key)}" data-dir="-1" class="small" ${k <= 0 ? 'disabled' : ''}`)} ${button('plan-move', '↓', `data-key="${esc(r.key)}" data-dir="1" class="small" ${k >= pl.order.length - 1 ? 'disabled' : ''}`)} ${button('session-pay', r.beyond ? 'Payer' : 'Attendre', `data-key="${esc(r.key)}" data-on="${r.beyond ? 1 : 0}" class="small"`)}`;
      html += `<tr class="${r.beyond ? 'plan-beyond' : ''}"><td>${fmt(++i)}</td><td>${r.kind === 'carry' ? `<span class="stamp amber">Report de ${y0}</span> ` : ''}<b>${r.name}</b><br><small>${deskTitle(r.ministry)}</small></td>`
        + `<td>${r.kind === 'step' ? objTitle(r.o) : '—'}</td><td>${r.where}</td><td>${fmt(r.cost)}</td><td>${fmt(r.cum)}</td><td>${mv}</td></tr>`;
    }
    html += '</table>';
  }
  // Veille économique : le programme d'expansion des entreprises publiques, en lecture
  const ents = Object.keys(state.enterprises || {}).map(t => [t, payoutPreview(t)]).filter(([, x]) => x);
  html += '<h4>Veille économique : programme d’expansion des entreprises publiques (estimé)</h4>';
  if (!ents.length) html += '<p><small>Aucune entreprise publique n’a encore l’historique ou l’excédent qu’il faut.</small></p>';
  else {
    html += '<table class="grid plan"><tr><th>Entreprise</th><th>Trésorerie</th><th>Seuil de sécurité</th><th>Excédent</th><th>Budget d’expansion</th><th>Chantiers</th></tr>';
    for (const [t, x] of ents) {
      const nw = x.picked.filter(p => p.kind === 'new').length, ex = x.picked.length - nw; // niveaux et extensions, sites neufs
      const what = x.toDividend ? 'part en dividende (doctrine industrielle)' : x.picked.length ? [ex ? `${fmt(ex)} agrandissement${ex > 1 ? 's' : ''}` : '', nw ? `${fmt(nw)} nouveau${nw > 1 ? 'x' : ''} site${nw > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ') + ` (${fmt(x.spent)})` : '—';
      html += `<tr><td>${ENTERPRISES[t] ? ENTERPRISES[t].name : t}</td><td>${fmt(x.cash)}</td><td>${fmt(x.threshold)}</td><td>${fmt(x.surplus)}</td><td>${fmt(x.budget)}</td><td>${what}</td></tr>`;
    }
    html += '</table>';
  }
  html += `<p><small>Fixé au 1er janvier sur la trésorerie du 31 décembre (${fmt(ANNUAL_PAYOUT.dividendShare * 100)} % de dividende, ${fmt((1 - ANNUAL_PAYOUT.dividendShare - ANNUAL_PAYOUT.expansionShare) * 100)} % de réserve, ${fmt(ANNUAL_PAYOUT.expansionShare * 100)} % d’expansion). Ces chantiers sont payés par les entreprises : ils ne comptent pas dans le plafond. Les chantiers privés restent à part.</small></p>`;
  return html;
}
// Fiche d'un chantier prévu au programme
const plannedLine = p => {
  const P = planOf(p.planYear), o = P && P.objectives.find(x => x.id === p.objectiveId);
  return `<p><span class="stamp blue">Prévu pour ${p.planYear}</span> au programme${o ? ` (objectif : ${objTitle(o).toLowerCase()})` : ''} : il entre dans la file des Travaux publics le 1er janvier ${p.planYear}. Emplacement : <b>${cellName(p)}</b> ${button('pick-site', 'Changer de lieu…', `data-id="${p.id}"`)} ${button('cancel-project', 'Retirer du programme', `data-id="${p.id}"`)}</p>`;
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
function accountsHtml() {
  const A = (state.yearReports || {}).accounts || [];
  let html = '<h3>Comptes annuels</h3>';
  if (!A.length) return html + note('Les premiers comptes sont arrêtés au 1er janvier, à la clôture de l’année : pour chaque société publique, le compte de résultat de l’année et le bilan au 31 décembre.');
  const years = A.map(a => a.year), y = years.includes(ui.accYear) ? ui.accYear : years[0], Y = A.find(a => a.year === y);
  html += `<p class="gdp-tabs">${years.map(v => `<button data-action="acc-year" data-year="${v}" class="${v === y ? 'active' : ''}">${v}</button>`).join(' ')}</p>`;
  if (Y.partial) html += note(`Comptes partiels : la partie a été chargée le ${shortDate(Y.partial)} ; cet exercice ne part que de ce jour, et les capitaux propres d’ouverture sont lus au bilan de ce jour-là.`);
  html += '<table class="grid fold"><tr><th>Société</th><th>Chiffre d’affaires</th><th>Résultat</th><th>Dividendes</th><th>Capitaux propres</th><th>Avance du Trésor</th><th>Trésorerie</th><th>Total du bilan</th></tr>';
  for (const x of Y.list) {
    const open = ui.accOpen === x.key;
    html += `<tr class="fold-head${open ? ' open' : ''}" data-action="acc-open" data-key="${x.key}" title="${open ? 'Replier' : 'Voir le compte de résultat et le bilan'}"><td><span class="fold-mark">${open ? '▾' : '▸'}</span> <b>${x.name}</b></td>`
      + `<td>${accMoney(x.lines[0][1])}</td><td class="${x.result < -0.5 ? 'neg' : ''}">${accMoney(x.result)}</td><td>${accMoney(x.dividends)}</td><td class="${x.passif.equity < -0.5 ? 'neg' : ''}">${accMoney(x.passif.equity)}</td>`
      + `<td>${accMoney(x.passif.advance)}</td><td>${accMoney(x.actif.cash)}</td><td>${accMoney(x.actif.total)}</td></tr>`;
    if (open) html += `<tr class="fold-item"><td colspan="8">${accountDetailHtml(x, y)}</td></tr>`;
  }
  html += '</table>';
  return html + note(`Comptes arrêtés au 1er janvier avec les comptes déjà tenus (ventes, charges, capital, avances, dividendes) ; rien n’est recalculé ensuite. Immobilisations : les chantiers qui ont bâti, agrandi ou étendu les sites (payés par l’État, ils sont apportés à la société : dotation en nature ; payés par elle, ils sortent de sa caisse), les charrettes de la Société de transport ; amortis en ligne droite, ${fmt(ACCOUNTING.siteLifeYears)} ans pour un site, ${fmt(ACCOUNTING.cartLifeYears)} ans pour une charrette. Stocks d’un producteur au plus bas de son coût de revient et du prix du marché ; ceux de la Société nationale à leur coût d’achat moyen. Les capitaux propres se lisent au bilan ; ce que les comptes tenus n’expliquent pas paraît en « autres produits et charges ».`);
}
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
// Où vivent les gens (Intérieur › Administration territoriale) : chaque case habitée, ses habitants, ceux qui devraient y
// vivre (ouvriers des sites voisins et indépendants, avec leur famille), ses places et les déménagements du mois
function residenceHtml() {
  const { target, why, hh } = residenceTargets(), M = state.movesMonth || {}, Lm = state.movesLast || {};
  const kind = c => isCapital(c) ? 'capitale' : townsAt(c).length ? townsAt(c).map(t => t.name).join(', ') : c.hamlet ? 'hameau' : canDwell(c) ? 'camp' : '—';
  const rows = state.cells.map((c, i) => ({ c, i, pop: c.pop || 0, t: target[i] || 0, w: why[i] || { sites: 0, indep: 0 } })).filter(r => r.pop >= 1 || r.t >= 1).sort((a, b) => b.pop - a.pop || b.t - a.t);
  let html = `<h3>Où vivent les gens</h3><p>${fmtP(totalPopulation())} habitants sur ${fmt(rows.filter(r => r.pop >= 1).length)} case${rows.filter(r => r.pop >= 1).length > 1 ? 's' : ''} ; ${fmt(hh)} personnes par actif.</p>`;
  html += '<table class="grid"><tr><th>Case</th><th>Lieu</th><th>Habitants</th><th>Devraient y vivre</th><th>Ouvriers des sites</th><th>Indépendants</th><th>Places</th><th>Sans place</th><th>Ce mois</th><th>Mois dernier</th></tr>'
    + rows.map(r => `<tr><td>${cellName(r.c)}</td><td>${kind(r.c)}</td><td>${fmtP(r.pop)}</td><td class="${r.t > r.pop + 0.5 ? 'kw' : ''}">${fmtP(r.t)}</td><td>${fmtP(r.w.sites)}</td><td>${fmtP(r.w.indep)}</td>`
      + `<td>${fmt(Math.floor(placesAt(r.c)))}</td><td class="${r.pop - placesAt(r.c) >= 1 ? 'neg' : ''}">${fmtP(Math.max(0, r.pop - placesAt(r.c)))}</td><td>${M[r.i] ? fmtSigned(M[r.i]) : '—'}</td><td>${Lm[r.i] ? fmtSigned(Lm[r.i]) : '—'}</td></tr>`).join('') + '</table>';
  return html + note(`Les postes se pourvoient dans tout le pays, mais chacun va vivre près de son travail : les ouvriers d’un site, avec leur famille, sur la case habitable la plus proche du site (la case même ou une des 8 voisines : capitale, bourg, hameau, camp), les indépendants sur les terres libres des cases habitées (les plus peuplées d’abord) ; les autres (administration, commerce, chantiers, chômeurs) restent où ils sont. Chaque semaine, ${fmt(RESIDENCE.moveShare * 100)} % de l’écart se comble. Là où ils arrivent, les ménages bâtissent leurs places si l’État y est présent et s’il reste des lots (un bourg en trace) ; sinon, habitat précaire.`);
}
function render() {
  renderDistrictDialog();
  renderFoundingDialog();
  renderPlanDialog();
  renderHud();
  renderMap();
  renderJournal();
  renderDrawer();
  renderHoverInfo();
  renderCellView();
  renderParapheur();
}

// ---------- Rapport d'une case (un clic sur la case ouvre cette fiche ; ×, Échap ou un clic ailleurs la ferme) : tout ce qu'elle contient, en grand ----------
// Les éléments de la case, chacun avec son icône, sa couleur, une ligne d'état et l'action qui ouvre sa fiche
function cellElements(c) {
  const els = [];
  const atC = o => o.x === c.x && o.y === c.y;
  for (const P of allPorts()) {
    const d = depotById(P.depotId);
    if (atC(d)) els.push({ icon: '⚓', color: '#1E2430', name: P === state.port ? (P.built ? 'Port' : 'Débarquement (plage)') : d.name,
      info: `quai ${fmt(P.unloadTPerWeek)} t / sem. · ${fmt(state.ships.filter(sh => sh.status === 'anchor' && (sh.portId || state.port.depotId) === P.depotId).length)} navire(s) au mouillage`, action: 'open-bureau', attrs: 'data-id="commerce"' });
  }
  const d = depotAt(c), whs = state.depots.filter(x => atC(x) && x.warehouse);
  for (const w of whs) els.push({ icon: '▣', color: '#6b5a3a', name: isPortDepot(w) ? 'Entrepôt du port' : w.name,
    info: `${fmt(stockTons(w))} / ${fmt(capacityOf(w))} t · ${fmt(w.carts || 0)} charrettes`, fill: stockTons(w) / capacityOf(w), action: 'open-bureau', attrs: 'data-id="transport"' });
  if (!whs.length && d && Object.values(d.stock).some(q => q >= 0.5)) els.push({ icon: '▤', color: '#8a7a5a', name: d.name, info: Object.entries(d.stock).filter(([g, q]) => q >= 0.5 && !GOODS[g].well).map(([g, q]) => cargo(g, q)).slice(0, 3).join(', ') });
  for (const o of state.offices.filter(atC).filter(x => !OFFICE_TYPES[x.type].noSite)) {
    const t = OFFICE_TYPES[o.type];
    els.push({ icon: t.short, color: '#3b4a6b', name: t.name, info: `${bureauName(t.ministry)} · ${fmt(officeOpex(o))} par mois`, action: 'open-bureau', attrs: `data-id="${t.ministry}"` });
  }
  for (const f of facilitiesAt(c)) {
    const def = FACILITIES[f.type];
    if (f.ruin) {
      els.push({ icon: '×', color: '#7a7a7a', name: `Friche (${def.name.toLowerCase()})`, info: `${f.ruin.firmName}, en faillite depuis le ${shortDate(f.ruin.since)} · reprise ${fmt(takeoverPrice(f))} ou démolition (Économie)`, warn: true,
        action: 'open-bureau', attrs: 'data-id="economy"' });
      continue;
    }
    const owner = f.firm ? (firmById(f.firm) || {}).name : ENTERPRISES[f.type].name;
    els.push({ icon: def.short, color: def.color, name: `${def.name}${(f.level || 1) > 1 ? ` (niveau ${fmt(f.level)})` : ''}`,
      info: `${owner} · ${cargo(def.output, f.lastOutput * WEEKS_PER_MONTH)} / mois · ${salesBrief(def.output)}${f.blockers.length ? ' · ' + f.blockers[0] : ''}`, warn: f.blockers.length > 0,
      action: f.firm ? 'open-bureau' : 'open-enterprise', attrs: f.firm ? 'data-id="economy"' : `data-type="${f.type}"` });
  }
  for (const p of state.projects.filter(p => atC(p) && p.status === 'active' && p.type !== 'road')) {
    els.push({ icon: '⚒', color: '#b07a1a', name: p.name, info: `${fmt(p.progress * 100)} % · ${p.working ? 'en cours' : 'arrêté' + (p.blockers[0] ? ' : ' + p.blockers[0] : '')}`, fill: p.progress, warn: !p.working, action: 'open-project', attrs: `data-id="${p.type === 'segment' ? p.parent : p.id}"` });
  }
  for (const p of state.projects.filter(p => atC(p) && p.camp && p.camp.status !== 'dismantled')) {
    els.push({ icon: '⛺', color: '#7a5a3a', name: p.camp.status === 'hamlet' ? 'Camp laissé (hameau)' : 'Camp d’ouvriers', info: p.camp.status === 'active' ? `${fmtP(p.camp.occupants)} occupants` : p.camp.status === 'pending' ? 'sort à décider' : `${fmtP(maxWorkers(p))} places` });
  }
  const town = townAt(c);
  if (town) els.push({ icon: '⌗', color: '#5a4a3a', name: town.name, info: `${fmt(placesAt(c))} places bâties sur ${fmt(town.housing)} lots · ${fmtP(c.pop)} habitants` });
  else if (c.pop > 0) els.push({ icon: '⌂', color: '#5a4a3a', name: c.hamlet ? 'Hameau non officiel' : 'Habitations', info: `${fmtP(c.pop)} habitants` });
  const stage = state.stages.find(atC);
  if (stage) els.push({ icon: '◈', color: '#6b5a3a', name: `Étape n° ${fmt(stage.n)} de la piste`, info: 'site possible d’un futur bourg' });
  if (c.found) els.push({ icon: '◆', color: '#4a4a4a', name: `Gisement de ${DEPOSITS[c.found].toLowerCase()}`, info: `${DEPOSIT_SIZES[c.foundSize || 'medium'].name}, confirmé par étude détaillée` });
  else if (c.hints && Object.keys(c.hints).length) els.push({ icon: '?', color: '#6a6a6a', name: 'Indices de gisement', info: hintsText(c) });
  return els;
}

function renderCellView() {
  const el = document.getElementById('cellview');
  if (!el) return;
  if (!ui.cellView) { el.hidden = true; return; }
  const fo = document.activeElement; // ne pas reconstruire la fiche pendant une saisie
  if (!el.hidden && fo && el.contains(fo) && (fo.tagName === 'INPUT' || fo.tagName === 'SELECT')) return;
  const c = cellAt(ui.cellView.x, ui.cellView.y);
  const els = cellElements(c);
  const W = 360;
  const base = rgb(TERRAINS[c.bank].color, 1.08);
  let svg = `<svg viewBox="0 0 ${W} ${W}" role="img" aria-label="Vue de la case ${cellName(c)}"><rect width="${W}" height="${W}" fill="${base}"/>`;
  // Décor : forêt, palmiers, fleuve, piste, rues du bourg
  const r = makeRng(c.x * 977 + c.y * 131 + 7);
  if (c.forest) for (let i = 0; i < 26; i++) svg += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * W).toFixed(0)}" r="${(8 + r() * 8).toFixed(0)}" fill="rgba(52,86,44,0.55)"/>`;
  if (c.palm) for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * W; svg += `<path d="M${x} ${y} l-10 -6 M${x} ${y} l10 -6 M${x} ${y} l-6 -11 M${x} ${y} l6 -11 M${x} ${y} l0 12" stroke="rgba(70,110,40,0.8)" stroke-width="2" fill="none"/>`; }
  if (c.terrain === 'river') svg += `<path d="M0 ${W * 0.45} C ${W * 0.3} ${W * 0.3}, ${W * 0.6} ${W * 0.7}, ${W} ${W * 0.55}" stroke="#2F5A7A" stroke-width="34" fill="none" opacity="0.85"/>`;
  if (c.road) svg += `<path d="M${W * 0.5} 0 L${W * 0.5} ${W}" stroke="#a08458" stroke-width="10" stroke-dasharray="2 0" opacity="0.9"/>`;
  if (townAt(c)) for (const f of [0.33, 0.66]) svg += `<path d="M${W * f} 8 V${W - 8} M8 ${W * f} H${W - 8}" stroke="#5a4a3a" stroke-width="3" opacity="0.6"/>`;
  // Les éléments, posés sur une grille
  const n = els.length, cols = n <= 4 ? 2 : 3, cell = W / cols;
  els.forEach((e, i) => {
    const cx = (i % cols + 0.5) * cell, cy = (Math.floor(i / cols) + 0.5) * (W / Math.max(cols, Math.ceil(n / cols)));
    svg += `<g ${e.action ? `data-action="${e.action}" ${e.attrs} style="cursor:pointer"` : ''}><circle cx="${cx}" cy="${cy - 8}" r="24" fill="${e.color}" stroke="${e.warn ? '#B23A2E' : '#F1ECDF'}" stroke-width="3"/>`
      + `<text x="${cx}" y="${cy - 1}" text-anchor="middle" font-size="22" fill="#F1ECDF">${e.icon}</text>`
      + (e.fill !== undefined ? `<rect x="${cx - 26}" y="${cy + 20}" width="52" height="5" fill="rgba(0,0,0,0.35)"/><rect x="${cx - 26}" y="${cy + 20}" width="${(52 * clamp(e.fill, 0, 1)).toFixed(0)}" height="5" fill="#ffb000"/>` : '')
      + `<text x="${cx}" y="${cy + 38}" text-anchor="middle" font-size="12" fill="#1E2430" font-weight="600" font-family="Archivo Narrow, Arial Narrow, sans-serif">${e.name.length > (cols === 2 ? 26 : 17) ? e.name.slice(0, cols === 2 ? 25 : 16) + '…' : e.name}</text></g>`;
  });
  if (!n) svg += `<text x="${W / 2}" y="${W / 2}" text-anchor="middle" font-size="14" fill="#1E2430">Rien de bâti sur cette case</text>`;
  svg += '</svg>';
  const list = els.map(e => `<li>${e.action ? `<a href="#" data-action="${e.action}" ${e.attrs}><b>${e.name}</b></a>` : `<b>${e.name}</b>`}<br><small class="${e.warn ? 'warn' : ''}">${e.info || ''}</small></li>`).join('');
  const log = cellJournal(c);
  const sec = (title, body) => `<section><h3>${title}</h3>${body}</section>`;
  const land = isLandCell(c);
  el.innerHTML = `<div class="cv-card"><div class="cv-head"><b>${c.place ? `${esc(c.place)} · case ${cellName(c)}` : `Case ${cellName(c)}`}</b> <small>${TERRAINS[c.terrain].name}${c.forest ? ', boisée' : ''}${c.palm ? ', palmiers' : ''} · ${fmt(c.alt)} m · ${fmtP(c.pop)} habitants · couverture ${fmt(c.coverage * 100)} %</small>${button('close-cell', '✕', 'class="close" title="Fermer (Échap)"')}</div>`
    + `<div class="cv-body">${svg}<ul class="list">${list || '<li><small>Aucun élément.</small></li>'}</ul></div>`
    + `<div class="cv-sections">${sec('Production', cellProductionHtml(c))}${land ? sec('Gisements et prospection', cellDepositHtml(c)) : ''}`
    + `${land ? sec('Surface, forêt et côte', spaceHtml(c).replace('<h3>Espace</h3>', '')) : ''}${sec('Informations', cellHtml(c))}`
    + `${sec('Historique', log.length ? '<ul class="journal">' + log.map(e => `<li><span>${shortDate(e.day)}</span> ${e.msg}</li>`).join('') + '</ul>' : note('Rien ne s’est encore passé sur cette case.'))}</div></div>`;
  el.hidden = false;
}
