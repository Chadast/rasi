'use strict';
// Rasi – interface : prospection (équipe, campagnes, cases à étudier, gisements) et prix intérieurs.

// ---------- Prospection (patch 2, lot 3) : l'équipe permanente, les campagnes, les cases à étudier ----------
const targetSelect = () => `<select data-camp-target><option value="">toutes ressources</option>${Object.keys(DEPOSIT_TERRAINS).map(t => `<option value="${t}">${DEPOSITS[t].toLowerCase()} d’abord</option>`).join('')}</select>`;
const campaignForm = c => `<p data-camp-box>Campagne de reconnaissance autour de ${cellLink(c)} : rayon <select data-camp-radius>${Array.from({ length: SURVEY.radiusMax + 1 }, (_, r) => `<option value="${r}" ${r === 1 ? 'selected' : ''}>${r ? `${r} (${2 * r + 1} × ${2 * r + 1} cases)` : '0 (cette case seule)'}</option>`).join('')}</select> · ${targetSelect()} ${button('camp-start', 'Lancer', `data-x="${c.x}" data-y="${c.y}"`)}</p>`;
// Un nom de case qui ouvre sa fiche détaillée (et la choisit sur la carte)
const cellLink = c => `<a href="#" data-action="cell-detail" data-x="${c.x}" data-y="${c.y}">${cellName(c)}</a>`;
// Un lien vers une page de la prospection (Mines, Prospection)
const PROSPECT_PAGES = { 'Prospection': 'Prospection et campagnes', 'Campagnes': 'Prospection et campagnes', 'Cases à étudier': 'Cases à étudier et gisements reconnus', 'Gisements reconnus': 'Cases à étudier et gisements reconnus' };
const prospectGo = (page, text) => `<a href="#" data-action="goto" data-id="mines" data-sec="Prospection" data-sub="${PROSPECT_PAGES[page]}">${text}</a>`;
// Gisements reconnus (Mines › Prospection) : gisement, case, taille, exploitation
function depositsHtml() {
  const known = state.cells.filter(c => c.found);
  const depositRow = c => {
    const u = depositUse(c), S = DEPOSIT_SIZES[c.foundSize || 'medium'];
    const state_ = !u.type ? 'aucun chantier ne l’exploite encore' : u.site ? `${FACILITIES[u.site.type].name.toLowerCase()}, niveau ${fmt(u.site.level || 1)}`
      : u.project ? `<a href="#" data-action="open-project" data-id="${u.project.id}">chantier ${u.project.status === 'draft' ? 'en préparation' : 'commandé'}</a>` : button('prepare', `Préparer : ${PROJECTS[u.type].name}`, `data-type="${u.type}" data-x="${c.x}" data-y="${c.y}"`);
    return `<tr><td>${DEPOSITS[c.found]}</td><td>${cellLink(c)}</td><td>${S.name} <small>(niveau ${fmt(S.maxLevel)} au plus)</small></td><td>${state_}</td></tr>`;
  };
  return '<h3>Gisements reconnus</h3>' + (known.length ? '<table class="grid"><tr><th>Gisement</th><th>Case</th><th>Taille</th><th>Exploitation</th></tr>' + known.map(depositRow).join('') + '</table>' : note('Aucun confirmé. Une campagne de reconnaissance donne des indices ; une étude détaillée, par la même équipe, confirme. Le calcaire affleure sur le dos d’âne côtier, l’argile dans la plaine du fleuve, le fer dans la chaîne de montagnes.'));
}
// Où en est la prospection d'une case, le même texte partout (panneau, fiche de la case, Économie).
// Trois étapes, toujours dans cet ordre : 1 reconnaissance (indices), 2 étude détaillée (confirmation), 3 gisement.
// marks : l'état de chaque étape ('done' faite, 'now' en cours, 'none' rien trouvé, '' pas encore)
function prospectStage(c) {
  const st = studyOf(c), h = bestHint(c), rec = c.reconned ? 'done' : '';
  const camp = !c.reconned && liveCampaigns().find(k => k.cells.slice(k.done).includes(idx(c.x, c.y)));
  if (c.found) return { key: 'found', marks: [rec, 'done', 'done'], text: `gisement de ${DEPOSITS[c.found].toLowerCase()} confirmé, ${DEPOSIT_SIZES[c.foundSize || 'medium'].name}` };
  if (st) return { key: 'study', marks: [rec, 'now', ''], study: st, why: st.why, text: `étude détaillée en cours : ${fmt(st.weeksDone)} semaine${st.weeksDone > 1 ? 's' : ''} sur ${fmt(st.weeks)}` };
  if (c.studied) return { key: 'empty', marks: [rec, 'done', 'none'], text: 'étudiée : aucun gisement trouvé' };
  if (c.reconned) return h ? { key: 'hints', marks: ['done', '', ''], text: `reconnue : indices de ${hintsText(c)}` } : { key: 'nohint', marks: ['done', '', ''], text: 'reconnue : aucun indice' };
  if (camp) return { key: 'campaign', marks: ['now', '', ''], camp, why: camp.status === 'paused' ? 'campagne en pause' : camp.why, text: `reconnaissance prévue (campagne ${camp.name})` };
  return { key: 'unknown', marks: ['', '', ''], text: 'pas encore reconnue' };
}
const PROSPECT_STEPS = ['Reconnaissance', 'Étude détaillée', 'Gisement'];
const prospectStepsHtml = s => '<ol class="psteps">' + PROSPECT_STEPS.map((n, i) => `<li class="${s.marks[i]}">${s.marks[i] === 'done' ? '✓ ' : s.marks[i] === 'none' ? '✗ ' : `${i + 1}. `}${n}</li>`).join('') + '</ol>';
// Le site qui exploite un gisement confirmé : le chantier à bâtir, le site en activité, le chantier prévu ou en cours
function depositUse(c) {
  const type = Object.keys(PROJECTS).find(k => PROJECTS[k].site === c.found);
  if (!type) return { type: null };
  const fac = (PROJECTS[type].effect || {}).facility;
  return { type, site: state.facilities.find(f => f.x === c.x && f.y === c.y && f.type === fac && !f.ruin),
    project: state.projects.find(p => p.type === type && p.x === c.x && p.y === c.y && p.status !== 'done') };
}
// Fiche de la case : la seule action qui vient ensuite, selon l'étape
function prospectCellHtml(c, s = prospectStage(c)) {
  const noTeam = !prospectState().teams ? `<p class="warn">Aucune équipe de prospection : il faut d’abord en régler une (${prospectGo('Prospection', 'Mines, Prospection')}).</p>` : '';
  const next = t => `<p><b>Prochaine étape : ${t}</b></p>`;
  switch (s.key) {
    case 'unknown': return next('la reconnaissance, qui donne des indices.') + (noTeam || campaignForm(c));
    case 'campaign': return `<p>Les équipes passeront ici : ${fmt(s.camp.done)} case${s.camp.done > 1 ? 's' : ''} faite${s.camp.done > 1 ? 's' : ''} sur ${fmt(s.camp.cells.length)}. ${prospectGo('Campagnes', 'Voir les campagnes')}</p>`;
    case 'hints': { const q = studyCost(c); return next('l’étude détaillée, qui confirme le gisement et sa taille.') + (noTeam || button('survey', `Étude détaillée de la case (${fmt(q.cost)} de frais, ${fmt(q.weeks)} semaines d’une équipe)`, `data-x="${c.x}" data-y="${c.y}" class="wide"`)); }
    case 'nohint': { const q = studyCost(c); return '<p>Aucun indice : une étude détaillée n’y trouverait probablement rien.</p>' + (noTeam ? '' : button('survey', `Étudier quand même (${fmt(q.cost)} de frais, ${fmt(q.weeks)} semaines)`, `data-x="${c.x}" data-y="${c.y}"`)); }
    case 'study': return `<p>Fin prévue vers le ${shortDate(state.day + (s.study.weeks - s.study.weeksDone) * 7)}, si une équipe y reste. ${prospectGo('Cases à étudier', 'Voir les études')}</p>`;
    case 'empty': return note('Rien à exploiter sur cette case.');
    case 'found': {
      const u = depositUse(c);
      if (!u.type) return note('Aucun chantier ne sait encore exploiter ce gisement.');
      if (u.site) return `<p>Exploité : ${FACILITIES[u.site.type].name.toLowerCase()}${(u.site.level || 1) > 1 ? ` (niveau ${fmt(u.site.level)})` : ''}, jusqu’au niveau ${fmt(DEPOSIT_SIZES[c.foundSize || 'medium'].maxLevel)}.</p>`;
      if (u.project) return `<p>Chantier ${u.project.status === 'draft' ? 'en préparation' : 'commandé'} : <a href="#" data-action="open-project" data-id="${u.project.id}">${u.project.name}</a>.</p>`;
      return next(`bâtir le site (${PROJECTS[u.type].name.toLowerCase()}).`) + button('prepare', `Préparer : ${PROJECTS[u.type].name}`, `data-type="${u.type}" data-x="${c.x}" data-y="${c.y}" class="wide"`);
    }
  }
  return '';
}
// En tête de la prospection : les trois étapes pour tout le pays, et où agir
function prospectFunnelHtml() {
  const P = prospectState(), land = state.cells.filter(isLandCell), found = land.filter(c => c.found);
  const queued = liveCampaigns().reduce((t, k) => t + k.cells.length - k.done, 0), used = found.filter(c => depositUse(c).site).length;
  const n = (v, w) => `${fmt(v)} ${v > 1 ? w.replace(/(\S+)/g, '$1s') : w}`; // « 1 case reconnue », « 3 cases reconnues »
  let html = '<h3>Où en est la prospection</h3><table class="grid"><tr><th>Étape</th><th>Dans le pays</th><th>Pour avancer</th></tr>';
  html += `<tr><td><b>1. Reconnaissance</b><br><small>indices faible, moyen ou fort</small></td><td>${n(land.filter(c => c.reconned).length, 'case reconnue')} sur ${fmt(land.length)}${queued ? `, ${n(queued, 'prévue')}` : ''}</td><td>${prospectGo('Campagnes', 'Lancer une campagne')} <small>(ou depuis la fiche d’une case)</small></td></tr>`;
  html += `<tr><td><b>2. Étude détaillée</b><br><small>confirme le gisement et sa taille</small></td><td>${n(studyCandidates().length, 'case')} à étudier, ${n(P.studies.length, 'étude')} prévue${P.studies.length > 1 ? 's' : ''} ou en cours</td><td>${prospectGo('Cases à étudier', 'Choisir les cases')}</td></tr>`;
  html += `<tr><td><b>3. Gisement</b><br><small>un site l’exploite</small></td><td>${n(found.length, 'confirmé')}, ${n(used, 'exploité')}</td><td>${prospectGo('Gisements reconnus', 'Bâtir les sites')}</td></tr>`;
  return html + '</table>';
}
function prospectTeamHtml() {
  const P = prospectState(), active = prospectTeams();
  let html = prospectFunnelHtml() + '<h3>Équipe de prospection</h3><table>';
  html += row('Équipes', `<input type="number" min="0" max="${SURVEY.maxTeams}" step="1" value="${P.teams || 0}" data-prospect-teams="1" class="small"> <small>(1 T et 4 N chacune, ${fmt(teamWageMonth())} par mois chacune, sur le budget de l’Économie)</small>`);
  html += row('Au travail', `${fmtP(active)} sur ${fmtP(P.teams || 0)}${P.teams && active < P.teams ? ' <span class="warn">(postes vacants ou budget de l’Économie insuffisant)</span>' : ''}`);
  html += row('Occupées', `${fmt(P.studies.filter(s => !s.why).length)} par des études, ${fmt(Math.max(0, active - (P.idleTeams ?? active) - P.studies.filter(s => !s.why).length))} par des campagnes, ${fmt(P.idleTeams ?? active)} libres`);
  html += row('Coût par mois', fmt((P.teams || 0) * teamWageMonth()));
  html += '</table>';
  return html + note(`Le personnel des équipes est permanent : il est pourvu comme l’administration (avant les exploitations), payé même sans campagne, et jamais licencié. Une équipe reconnaît une case en ${fmt(reconWeeks() * 7)} jours (frais de terrain : ${fmt(reconFee())} par case) ; une étude détaillée l’occupe 2 à 3 mois. Les études passent avant les campagnes.`);
}
function prospectCampaignsHtml() {
  const P = prospectState(), live = liveCampaigns();
  let html = '<h3>Campagnes</h3>';
  if (live.length) {
    html += '<table class="grid"><tr><th>Zone</th><th>Cible</th><th>Avancement</th><th>Indices</th><th>Coût engagé</th><th>Coût restant estimé</th><th>État</th><th></th></tr>';
    for (const k of live) {
      const c = campaignCost(k);
      const st = k.status === 'paused' ? '<span class="stamp">En pause</span>' : k.why ? blockStamp([k.why]) : 'en cours';
      html += `<tr><td>${k.name} <small>(${cellLink(cellAt(k.x, k.y))})</small></td><td>${k.target ? DEPOSITS[k.target] : 'toutes'}</td><td>${fmt(k.done)} / ${fmt(k.cells.length)} cases ${bar(k.done / k.cells.length)}</td>`
        + `<td>${fmt(k.hints)}${k.strong ? ` <small>(${fmt(k.strong)} fort${k.strong > 1 ? 's' : ''})</small>` : ''}</td><td>${fmt(c.spent)}</td><td>${fmt(c.left)}</td><td>${st}</td>`
        + `<td>${k.status === 'paused' ? button('camp', 'Reprendre', `data-id="${k.id}" data-op="resume"`) : button('camp', 'Pause', `data-id="${k.id}" data-op="pause"`)} ${button('camp', 'Arrêter', `data-id="${k.id}" data-op="stop"`)}</td></tr>`;
    }
    html += '</table>';
  } else html += note('Aucune campagne en cours.');
  html += '<h4>Lancer une campagne</h4>';
  for (const d of state.districts || []) html += `<p data-camp-box>${esc(d.name)} : ${targetSelect()} ${button('camp-start', 'Campagne sur le district', `data-district="${d.id}"`)}</p>`;
  html += selected && isLandCell(selected) ? campaignForm(selected) : note('Choisissez une case sur la carte (ou ouvrez sa fiche) : la campagne se lance autour d’elle.');
  const ended = P.campaigns.filter(k => k.status === 'done' || k.status === 'stopped').slice(-8).reverse();
  if (ended.length) html += '<h4>Campagnes terminées</h4><table class="grid"><tr><th>Zone</th><th>Fin</th><th>Cases</th><th>Indices</th><th>Coût</th></tr>'
    + ended.map(k => `<tr><td>${k.name}${k.status === 'stopped' ? ' <small>(arrêtée)</small>' : ''}</td><td>${shortDate(k.endDay)}</td><td>${fmt(k.done)} / ${fmt(k.cells.length)}</td><td>${fmt(k.hints)}${k.strong ? ` (${fmt(k.strong)} forts)` : ''}</td><td>${fmt(campaignCost(k).spent)}</td></tr>`).join('') + '</table>';
  return html + note(`Les équipes passent d’elles-mêmes de case en case : les terrains de la ressource cible d’abord (calcaire sur le dos d’âne, argile dans la plaine et au bord du fleuve, fer et soufre dans la montagne, charbon sur le plateau), puis les plus proches. Le coût engagé compte les frais de terrain et le temps des équipes (déjà payé par le budget de l’Économie).`);
}
function prospectStudiesHtml() {
  const P = prospectState(), list = studyCandidates();
  let html = '<h3>Cases à étudier</h3>';
  if (list.length) {
    html += '<table class="grid"><tr><th></th><th>Case</th><th>Ressource</th><th>Indice</th><th>Taille probable</th><th>Frais</th><th>Durée</th><th></th></tr>';
    for (const c of list) {
      const [t, l] = bestHint(c), q = studyCost(c), others = Object.keys(c.hints).filter(x => x !== t);
      html += `<tr><td><input type="checkbox" data-study-pick="${idx(c.x, c.y)}"></td><td>${cellLink(c)}</td><td>${DEPOSITS[t]}${others.length ? ` <small>(et ${others.map(x => DEPOSITS[x].toLowerCase()).join(', ')})</small>` : ''}</td>`
        + `<td>${HINT_NAMES[l]}</td><td>${(c.hintSize && c.hintSize[t]) ? DEPOSIT_SIZES[c.hintSize[t]].name : '—'}</td><td>${fmt(q.cost)}</td><td>${fmt(q.weeks)} sem.</td><td>${button('survey', 'Étudier', `data-x="${c.x}" data-y="${c.y}"`)}</td></tr>`;
    }
    html += '</table>' + button('study-checked', 'Étudier les cases cochées');
  } else html += note('Aucune case à étudier : une campagne de reconnaissance en trouvera.');
  html += '<h4>Études en cours</h4>' + (P.studies.length ? '<table class="grid"><tr><th>Case</th><th>Indice</th><th>Avancement</th><th>Frais engagés</th><th>État</th></tr>'
    + P.studies.map(s => { const c = cellAt(s.x, s.y), h = bestHint(c); return `<tr><td>${cellLink(c)}</td><td>${h ? `${DEPOSITS[h[0]].toLowerCase()} ${HINT_NAMES[h[1]]}` : '—'}</td><td>${fmt(s.weeksDone)} / ${fmt(s.weeks)} sem. ${bar(s.weeksDone / s.weeks)}</td><td>${fmt(s.spent)}</td><td>${s.why ? blockStamp([s.why]) : 'en cours'}</td></tr>`; }).join('') + '</table>' : note('Aucune.'));
  return html + note(`L’étude détaillée d’une case occupe une équipe 2 à 3 mois ; elle confirme le gisement et sa taille (petit, moyen, grand), avec ${fmt(SURVEY.study.miss * 100)} % de chances de passer à côté. La taille probable annoncée par la reconnaissance n’est qu’une estimation.`);
}
// Commerce : prix intérieurs des biens produits à Rasi, sous la parité import ; couverture en semaines de demande
const coverLabel = I => I.cover === undefined ? '—' : I.cover === Infinity ? 'sans demande' : `${fmt(I.cover)} sem.`;
function domesticPricesHtml() {
  const goods = Object.keys(state.prices || {});
  if (!goods.length) return '<h3>Prix intérieurs</h3>' + note('Aucun bien produit dans le pays : tout se vend à la parité import.');
  let html = '<h3>Prix intérieurs</h3><table class="grid"><tr><th>Bien</th><th>Prix intérieur</th><th>Parité export</th><th>Plafond (parité import)</th><th>Coût de revient moyen</th><th>Marge unitaire</th><th>Couverture</th><th>Sur un an</th></tr>';
  for (const g of goods) {
    const I = (state.priceInfo || {})[g] || priceBand(g), p = marketPrice(g), c = avgUnitCost(g), r = priceYearAgo(g);
    const D = DOMESTIC_PRICE, cv = I.cover, hi = GOODS[g].perishable ? Math.min(D.coverHigh, PERISHABLE.shelfWeeks) : D.coverHigh, lo = GOODS[g].perishable ? Math.min(D.coverLow, PERISHABLE.shelfWeeks) : D.coverLow;
    html += `<tr><td>${GOODS[g].name} <small>(${GOODS[g].unit === 't' ? 'la t' : GOODS[g].unit === 'sacs' ? 'le sac' : 'l’unité'})</small></td><td><b>${fmt(p)}</b></td>`
      + `<td>${I.export > 0 ? fmt(I.export) + (p < I.export ? ' <small>(export d’abord)</small>' : '') : '<small>sans débouché</small>'}</td><td>${fmt(I.ceil)}</td>`
      + `<td>${c === null ? '—' : fmt(c)}</td><td class="${c !== null && p < c ? 'warn' : ''}">${c === null ? '—' : fmtSigned(p - c)}</td>`
      + `<td class="${cv > hi ? 'warn' : ''}">${coverLabel(I)} <small>${cv > hi ? '(baisse)' : cv < lo ? '(hausse)' : '(stable)'}</small></td>`
      + `<td>${r ? fmtSigned((p / r.p[g] - 1) * 100) + ' %' : '—'}</td></tr>`;
  }
  html += '</table>';
  const H = (state.priceHist || []).slice(-DOMESTIC_PRICE.histMonths - 1);
  html += '<div class="charts">';
  for (const g of goods) {
    const h = H.filter(x => x.p[g]);
    html += `<div class="chart-card"><p class="chart-title"><b>${GOODS[g].name} : prix intérieur sur 2 ans</b></p>${seriesChart(h, [['Prix intérieur', r => r.p[g]], ['Plafond', r => r.ceil[g]], ['Coût de revient', r => r.c[g] || 0]])}</div>`;
  }
  html += '</div>';
  return html + note(`Chaque semaine, les invendus des producteurs sont comptés en semaines de demande intérieure (commerçants, chantiers, camps, entreprises, logement ; moyenne des ${fmt(DOMESTIC_PRICE.demandWeeks)} dernières semaines). Entre ${fmt(DOMESTIC_PRICE.coverLow)} et ${fmt(DOMESTIC_PRICE.coverHigh)} semaines, le prix ne bouge pas ; au-delà, il baisse, en deçà, il monte, d’au plus ${fmt(DOMESTIC_PRICE.maxStep * 100)} % par semaine selon l’écart. Un bien périssable (lait, noix de palme) se juge sur une semaine de couverture et son prix bouge jusqu’à ${fmt(PERISHABLE.priceMaxStep * 100)} % par semaine. Le plafond est la parité import ; il n’y a pas de plancher : ce qui arrête la baisse, ce sont les producteurs, qui réduisent leurs effectifs, font faillite, ou vendent d’abord à l’étranger quand un acheteur paie plus que le marché intérieur. Les biens que Rasi ne produit pas gardent la parité import ; les importations de la ${DISTRIBUTION.name} restent vendues à la parité import.`);
}
