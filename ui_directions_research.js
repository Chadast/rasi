'use strict';
// Rasi – interface : pages de direction, bancs de poisson, recherche (timbres, programmes, échelles), thèmes de séries.


// ================= Ministères en secrétariats =================
// Chaque ministère est un classeur : des intercalaires sur le bord gauche, une page complète par secrétariat.
// Une page assemble des éléments existants : sections des vues (par leur titre, « bureau:titre » pour une autre vue),
// '@kpis' (en-tête de la vue), '@dossiers', '@totals' (OPEX et CAPEX), '@opex', '@capex', '@reforms', ou une fonction '@fn:nom'.
// Rien n'est perdu : une section de la vue qui n'est rangée nulle part va au Secrétariat général.
// Les pages d'une direction qui gère des sites : sites, projets, recherche, statistiques (et la prospection pour les mines)
// Agriculture › Pêcheries › Bancs de poisson : les repères et la règle de pêche (écrits à l'écran), puis chaque banc qui pêche
// ou qui a été entamé, les cases qui pêchent d'abord
// Compteur d'export du ministère de l'Agriculture (direction Élevage) : le cheptel national et ce qui est vendable par mois. Le bétail s'exporte sous
// contrat (lot R5b, avec ses vivres de voyage) ; la viande ne s'exporte jamais, les peaux oui.
function herdCounterHtml() {
  const ranches = state.facilities.filter(f => f.type === 'ranch' && !f.ruin), m = WEEKS_PER_MONTH;
  const herd = ranches.reduce((t, f) => t + (f.herd || 0), 0), cap = ranches.reduce((t, f) => t + ranchCapacity(f), 0);
  const waiting = ranches.filter(f => f.herdOrder && !f.herdOrder.arrived).length;
  const growth = herd * RANCH.growthYear / 12, sustainable = herd * (RANCH.keepGrowthYear || 0) / 12;
  const surplus = ranches.reduce((t, f) => t + Math.max(0, (f.herd || 0) - ranchCapacity(f)), 0);
  const sellable = Math.max(0, growth - sustainable) + surplus / 12;
  const meatMonth = state.facilities.filter(f => f.type === 'slaughterhouse' && !f.ruin).reduce((t, f) => t + f.lastOutput * m, 0);
  const hidesMonth = state.facilities.filter(f => f.type === 'slaughterhouse' && !f.ruin).reduce((t, f) => t + ((f.lastAlso || {}).hides || 0) * m, 0);
  const unsold = sellersOf('cattle').reduce((t, e) => t + Math.max(0, e.unsold.cattle || 0), 0);
  let html = '<h3>Cheptel national</h3>' + kpis([['Cheptel', `${fmt(herd)} têtes sur ${fmt(cap)} de pré`], ['Ranchs', `${fmt(ranches.length)}${waiting ? ` (dont ${fmt(waiting)} en attente de leur cheptel)` : ''}`], ['Croît par mois', fmt(growth)],
    ['Vendable par mois', `${fmt(sellable)} têtes`], ['Bêtes invendues', fmt(unsold)], ['Viande par mois', `${fmt(meatMonth)} kg`], ['Peaux par mois', fmt(hidesMonth)]]);
  html += note('Vendable par mois : le croît au-delà de la croissance soutenable (' + fmt((RANCH.keepGrowthYear || 0) * 100) + ' % par an), plus le surplus au-dessus des prés. Le bétail sur pied s’exporte sous contrat, avec les vivres de sa traversée (3 kg par tête et par jour de route, à la charge du producteur) ; la viande et le lait jamais ; les peaux s’exportent. Le secteur est particulier : ce compteur sert à ne pas promettre à l’étranger plus que le cheptel ne le permet.');
  if (ranches.length) html += '<table class="grid"><tr><th>Ranch</th><th>Cheptel</th><th>Pré</th><th>État</th></tr>' + ranches.map(f => `<tr><td>${esc(facilityName(f))}</td><td>${fmt(f.herd || 0)}</td><td>${fmt(ranchCapacity(f))}</td><td>${f.herdOrder && !f.herdOrder.arrived ? 'attend son cheptel de départ' : (f.blockers || [])[0] ? esc(f.blockers[0]) : 'en activité'}</td></tr>`).join('') + '</table>';
  return html;
}
function fishBanksHtml() {
  const C = FOUNDING_CHOICES.agriculture.peche, opt = C.options[chosenOption('agriculture', 'peche')];
  const done = ((state.foundings || {}).agriculture || {}).done;
  let html = `<h3>Bancs de poisson</h3><p>${esc(C.intro)}</p>`
    + `<p><b>Règle de pêche : ${esc(opt.name)}</b>${done ? '' : ' (fonctionnement de base, jusqu’à la fondation de l’Agriculture)'}. ${esc(opt.text)}</p>`;
  const fished = fishedCells();
  if (fxA('fishQuota') > 0) html += `<p>Gardes-pêche : ${fmtP(fished.length * (FISHING.guardsPerCell.Q || 0))} Q pour ${fmtP(fished.length)} case${fished.length > 1 ? 's' : ''} qui pêche${fished.length > 1 ? 'nt' : ''} ; le quota est tenu à ${fmt(efficiency('agriculture') * 100)} % (efficacité de l’Agriculture : gardes en poste, budget, bureaux).</p>`;
  const coast = state.cells.filter(c => seaSides(c)), F0 = c => fishOf(c);
  const list = coast.filter(c => fished.includes(c) || F0(c).stock < F0(c).K * 0.99)
    .sort((a, b) => (fished.includes(b) - fished.includes(a)) || (F0(a).stock / F0(a).K - F0(b).stock / F0(b).K));
  if (!list.length) return html + note(`Aucune pêcherie : les ${fmt(coast.length)} cases côtières ont leur banc intact.`);
  const quota = fxA('fishQuota') > 0;
  html += `<table class="grid"><tr><th>Case</th><th>Côtés de mer</th><th>Pêcheries</th><th>Pêcheurs</th><th>Stock (t)</th><th>Équilibre (t)</th><th>La pêche rend</th><th>Prise du mois (t)</th><th>Soutenable (t)</th>${quota ? '<th>Quota (t)</th>' : ''}<th>État</th></tr>`;
  for (const c of list) {
    const F = F0(c), st = fishStatus(c), sites = state.facilities.filter(f => f.type === 'fishery' && !f.ruin && f.x === c.x && f.y === c.y);
    const stamp = st === 'collapsed' ? '<span class="stamp">Effondré</span>' : st === 'overfished' ? `<span class="warn">${FISHING.statusNames[st]}</span>` : FISHING.statusNames[st];
    html += `<tr><td>${cellLink(c)}</td><td>${fmt(seaSides(c))}</td><td>${fmt(sites.length)}</td><td>${fmtP(sites.reduce((t, f) => t + (f.workers.N || 0), 0))}</td><td>${fmt(F.stock)}</td><td>${fmt(F.K)}</td><td>${fmt(fishYield(c) * 100)} %</td><td>${fmt(F.catchMonth || 0)}</td><td>${fmt(fishMsyMonth(c))}</td>${quota ? `<td>${fmt(fishQuotaMonth(c))}</td>` : ''}<td>${stamp}</td></tr>`;
  }
  html += '</table>';
  const rest = coast.length - list.length;
  return html + (rest ? note(`${fmt(rest)} autres cases côtières ont leur banc intact.`) : '');
}
function directionPages(m, d) {
  const k = m + ':' + d.id;
  return [
    ['Sites', ['@fn:dirSites:' + k]],
    ...(d.id === 'fisheries' ? [['Bancs de poisson', ['@fn:fishBanks']]] : []),
    ...(d.id === 'livestock' ? [['Cheptel national', ['@fn:herdCounter']]] : []),
    ['Projets', ['@fn:dirProjects:' + k]],
    ['Recherche', ['@fn:dirResearch:' + k]],
  ];
}
const directionOf = k => { const [m, id] = k.split(':'); return (DIRECTIONS[m] || []).find(x => x.id === id); };
// Une direction : une seule page (liste d'éléments) ou plusieurs pages ([[page, éléments], …]).
// Une page qui assemble plusieurs sections est découpée : une page par section (chaque page tient en un écran) ;
// les indicateurs, les dossiers et le budget du ministère (une ligne et un lien) forment le « Résumé ».
const PART_NAMES = { '@opex': 'Fonctionnement', '@capex': 'Chantiers portés', '@totals': 'Budget du ministère', '@reforms': 'Réformes', '@watch': 'Veille',
  '@fn:customs': 'Douane par produit', '@fn:tradePolicy': 'Politique commerciale', '@fn:transport': 'Société de transport', '@fn:carts': 'Charrettes', '@fn:corps': 'Personnel', '@fn:empOverview': 'Vue d’ensemble', '@fn:empSkills': 'Par compétence', '@fn:empEmployers': 'Par employeur', '@fn:empSectors': 'Par secteur',
  '@fn:offices': 'Bureaux', '@fn:police': 'Police', '@fn:roads': 'Routes', '@fn:camps': 'Camps', '@fn:expansions': 'Agrandissements', '@fn:relations': 'Relations',
  '@fn:domesticPrices': 'Prix intérieurs', '@fn:prospectTeam': 'Prospection', '@fn:prospectCampaigns': 'Campagnes', '@fn:prospectStudies': 'Cases à étudier', '@fn:stateContracts': 'Contrats', '@fn:licenses': 'Licences', '@fn:worksQueue': 'File', '@fn:annualPayouts': 'Répartition annuelle', '@fn:accounts': 'Comptes annuels', '@fn:residence': 'Où vivent les gens', '@fn:goodsBalance': 'Bilan par bien', '@fn:constructionDemand': 'Demande de la construction', '@fn:priceChain': 'Chaîne de prix', '@fn:fishBanks': 'Bancs de poisson', '@fn:annualCaps': ENT_CAP_PAGE, '@fn:reserve': 'Réserve stratégique' };
const partName = p => PART_NAMES[p] || (p.startsWith('@') ? p.slice(1) : p.includes(':') ? p.split(/:(.+)/)[1] : p);
function splitPage(name, parts) {
  const head = parts.filter(p => p === '@kpis' || p === '@dossiers' || p === '@totals');
  const rest = parts.filter(p => !head.includes(p));
  if (rest.length + (head.length ? 1 : 0) <= 1) return [[name, parts]];
  return [...(head.length ? [['Résumé', head]] : []), ...rest.map(p => [partName(p), [p]])];
}
const dirPages = entry => (Array.isArray(entry[1][0]) ? entry[1] : [[entry[0], entry[1]]]).flatMap(([n, parts]) => splitPage(n, parts));
// Recherche d'une filière : une échelle d'améliorations, une ligne chacune (état, effet, moteur, ETA, action)
function techState_(k) {
  const T = TECHS[k], R = R_(), prog = R.programs.find(p => p.tech === k);
  const sites = state.facilities.filter(f => f.type === T.type && !f.ruin), adopted = sites.filter(f => (f.techs || {})[k]);
  if (techDone(k)) return { label: adopted.length ? `adoptée par ${fmt(adopted.length)} site${adopted.length > 1 ? 's' : ''} sur ${fmt(sites.length)}` : 'acquise', cls: 'pos' };
  const learning = learnsNow(k) && learnRate(k) > 0;
  if (prog || learning) return { label: 'en cours', cls: '', prog, learning };
  return techAvailable(k) ? { label: 'disponible', cls: '' } : { label: 'indisponible', cls: 'muted' };
}
// Illustration d'un timbre (trait d'encre, selon la filière)
const STAMP_ART = {
  logging: '<path d="M30 52V30M30 30l-10 8M30 36l9-7M22 22a8 8 0 1 1 16 0a8 8 0 1 1-16 0" /><path d="M14 56h32"/>',
  quarry: '<path d="M10 54l14-22 8 10 6-8 12 20z"/><path d="M40 14l8 8M44 12l-10 14"/>',
  clayPit: '<path d="M16 30h28l-4 22H20z"/><path d="M20 30c0-6 20-6 20 0"/>',
  ironMine: '<path d="M12 54V30l18-14 18 14v24"/><path d="M22 54V40h16v14"/><circle cx="30" cy="30" r="3"/>',
  farm: '<path d="M30 54V18M30 24l-7-6M30 30l7-6M30 36l-7-6M30 42l7-6"/><path d="M12 54h36"/>',
  palm: '<path d="M32 54c-2-12-2-22 0-30M32 24c-8-6-16-4-20 2M32 24c8-6 16-4 20 2M32 24c-4-8-10-10-16-10M32 24c4-8 10-10 16-10"/>',
  fishery: '<path d="M12 34c8-10 24-10 32 0c-8 10-24 10-32 0z"/><path d="M44 34l8-6v12z"/><circle cx="20" cy="32" r="1.5"/>',
  sawpit: '<path d="M10 40h40M14 40V26h32v14"/><path d="M30 14v38M27 18h6"/>',
  charcoal: '<path d="M14 52c0-14 8-22 16-22s16 8 16 22z"/><path d="M30 30c-4-6 4-10 0-16M36 28c-2-4 2-6 0-10"/>',
  bloomery: '<path d="M20 54l4-30h12l4 30z"/><path d="M26 24c0-6 8-6 8 0M30 18c-2-4 2-6 0-10"/>',
  toolworks: '<path d="M14 46h30M18 46v6h22v-6"/><path d="M38 14l-12 20M34 12l8 4"/>',
  brickworks: '<path d="M12 50h36M12 42h36M12 34h36M20 34v8M32 34v8M26 42v8M38 42v8M18 50v0"/>',
  oilMill: '<path d="M12 48h36M18 48V27h24v21M22 27l8-11 8 11M24 34h12M24 40h12"/><path d="M30 7c-3 5-5 7-5 10a5 5 0 0 0 10 0c0-3-2-5-5-10z"/>',
  ranch: '<path d="M12 46h36M16 46V30l14-10 14 10v16"/><path d="M22 46v-8h8v8M34 34h6"/>',
  slaughterhouse: '<path d="M14 48h32M18 48V28h24v20M18 28l12-10 12 10M30 34v8M26 38h8"/>',
  soapworks: '<rect x="18" y="32" width="24" height="18"/><circle cx="24" cy="24" r="4"/><circle cx="34" cy="18" r="3"/><circle cx="40" cy="26" r="2"/>',
};
// Le timbre d'une amélioration dans la frise (lot R7) ; un clic ouvre sa carte en grand. L'état se lit à la couleur : au point (plein),
// en cours (barre d'avancement), disponible (contour), en attente (grisé). Dessous : l'effet, l'adoption, et ce qui la fait attendre
// (un lien bloquant mène à l'autre arbre).
function techStamp(k) {
  const T = TECHS[k], st = techState_(k), t = techState(k), done = techDone(k), doing = !done && st.label === 'en cours', open = !done && !doing && techAvailable(k);
  const cls = done ? 'st-done' : doing ? 'st-doing' : open ? 'st-open' : 'st-locked', label = done ? 'au point' : doing ? 'en cours' : open ? 'disponible' : 'en attente';
  const sites = state.facilities.filter(f => f.type === T.type && !f.ruin), adopted = sites.filter(f => (f.techs || {})[k]);
  const links = !done && T.tree ? openLinks(T.tree) : [], linkTexts = links.map(linkWaitText);
  const others = done || open ? [] : techWaiting(k).filter(x => !linkTexts.includes(x));
  return `<div class="stamp-cell"><button class="tech-stamp ${cls}" data-action="card-open" data-card="tech:${k}" title="${(T.description || '').replace(/"/g, '&quot;')}">`
    + `<svg viewBox="0 0 60 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${STAMP_ART[T.type] || '<circle cx="30" cy="32" r="14"/>'}</g></svg>`
    + `<span class="tech-name">${T.name}</span><span class="tech-state">${label}</span>${doing ? bar(Math.min(1, t.points / T.effort), fmtP(Math.min(1, t.points / T.effort) * 100) + ' %') : ''}</button>`
    + `<small class="tech-effect">${techEffectText(T.effect)}</small>`
    + `<small class="tech-adopt">${done ? (sites.length ? `${fmt(adopted.length)} site${adopted.length > 1 ? 's' : ''} sur ${fmt(sites.length)}` : 'aucun site') : 'pas encore au point'}</small>`
    + links.map(l => `<small class="warn">demande : ${linkWaitText(l)} ${button('goto', 'voir', `data-id="research" data-sec="Arbres" data-sub="${esc(RESEARCH_TREES[l.to].sector)}" data-tree="${l.to}" class="small"`)}</small>`).join('')
    + (others.length ? `<small class="warn">attend : ${others.join(', ')}</small>` : '') + '</div>';
}
// Les étapes d'une recherche : ce qui se passe, où, et quand (dates estimées)
function techStagesTable(k) {
  const T = TECHS[k], R = R_(), prog = R.programs.find(p => p.tech === k), done = techDone(k), t = techState(k);
  const rate = learnRate(k), etaNow = done ? 0 : techEtaWeeks(k, prog || null);
  let html = '<table class="grid"><tr><th>Étape</th><th>Ce qui se passe</th><th>Où</th><th>Quand</th></tr>';
  for (const s of RESEARCH_STAGES) {
    const left = Math.max(0, T.effort * s.share - t.points);
    let when;
    if (done || left <= 0) when = 'franchie';
    else if (prog || rate > 0) { const w = etaNow === Infinity ? Infinity : etaNow * (left / Math.max(1e-9, techLeft(k))); when = w === Infinity ? 'pas de date' : `vers le ${shortDate(state.day + Math.round(w * 7))}`; }
    else when = 'pas de date : ni pratique ni programme';
    html += `<tr><td><b>${s.name}</b></td><td><small>${s.what}</small></td><td><small>${s.where}</small></td><td>${when}</td></tr>`;
  }
  return html + '</table>';
}
// L'adoption d'une amélioration au point, site par site (modernisation)
function techAdoptionHtml(k) {
  const T = TECHS[k];
  if (!techDone(k)) return '';
  const sites = state.facilities.filter(f => f.type === T.type && !f.ruin);
  if (!sites.length) return `<p><b>Adoption</b> : aucun ${FACILITIES[T.type].name.toLowerCase()} pour l’instant.</p>`;
  let html = '<h5>Adoption site par site</h5><table class="grid"><tr><th>Site</th><th>État</th><th>Rendement</th></tr>';
  for (const f of sites) {
    const a = (f.techs || {})[k];
    html += `<tr><td>${esc(facilityName(f))}</td><td>${a ? `adoptée le ${shortDate(a.since)}` : canAdopt(f) ? 'pas encore adoptée' : 'pas encore adoptée (ni Q ni T sur le site)'}</td><td>${a ? fmt(a.practice * 100) + ' %' : '—'}</td></tr>`;
  }
  return html + `</table><p>${modernizeAction(T.type, k)}</p>`;
}
// Lancer un programme : une grille (nombre d'équipes × rythme : durée et coût), le détail du choix, puis le pourquoi, écrit à l'écran
const paceIds = () => Object.keys(RESEARCH.paces);
function programOptions(k, canStart) {
  const T = TECHS[k], c = rsChoice(k), team = Object.entries(RESEARCH.programTeam).map(([q, n]) => `${fmtP(n)} ${q}`).join(', ');
  let html = `<table class="grid"><tr><th>Programme</th>${paceIds().map(id => `<th>${RESEARCH.paces[id].name}</th>`).join('')}</tr>`
    + RESEARCH.teamTime.map((_, i) => `<tr><td>${teamsLabel(i + 1)}</td>` + paceIds().map(id => {
      const P = programPlan(k, i + 1, id), on = c.teams === i + 1 && c.pace === id;
      const txt = `${fmt(Math.max(1, Math.round(P.months)))} mois · ${fmt(P.cost)}`;
      return `<td>${on ? `<b>▸ ${txt}</b>` : button('research-pick', txt, `data-tech="${k}" data-teams="${i + 1}" data-pace="${id}"`)}</td>`; }).join('') + '</tr>').join('')
    + '</table>';
  // Le choix retenu, poste par poste
  const P = programPlan(k, c.teams, c.pace), pc = paceOf(c.pace);
  const goods = Object.entries(P.goods).map(([g, q]) => cargo(g, Math.round(q))).join(' et ');
  html += `<p><b>${teamsLabel(c.teams)}, rythme ${paceLabel(c.pace)}</b> : ${fmt(Math.max(1, Math.round(P.months)))} mois, fin ${etaWeeksText(P.weeks)}. `
    + `Salaires ${fmt(P.wages)}${pc.time < 1 ? ` (heures normales ${fmt(P.base)}, heures supplémentaires ${fmt(P.overtime)}, prime de stress ${fmt(P.stress)})` : ''} ; `
    + `essais : ${goods}, environ ${fmt(P.goodsCost)} au prix d’aujourd’hui${pc.bulk ? `, dont ${fmt(P.bulkCost)} d’achats massifs` : ''}. Coût estimé : <b>${fmt(P.cost)}</b>.`
    + `${canStart ? ' ' + button('research-start', 'Lancer ce programme', `data-tech="${k}" data-teams="${c.teams}" data-pace="${c.pace}"`) : ''}</p>`;
  const more = RESEARCH.teamTime.slice(1).map((t, i) => `${fmt(i + 2)} équipes : ${fmt(t * 100)} % du temps pour ${fmt((i + 2) * t * 100)} % du coût`).join(' ; ');
  const urg = paceIds().filter(id => RESEARCH.paces[id].time < 1).map(id => { const x = RESEARCH.paces[id];
    return `${x.name.toLowerCase()} : ${fmt(x.time * 100)} % du temps, prime de stress de ${fmt(x.stress * 100)} % du salaire, ${fmt(x.bulk * 100)} % de biens en plus`; }).join(' ; ');
  const month = trialGoodsFor(trialValueWeek(k, 1) * WEEKS_PER_MONTH);
  const stores = researchStores();
  const have = Object.keys(RESEARCH.trialGoods).map(g => cargo(g, Math.floor(stores.reduce((t, w) => t + Math.max(0, freeStock(w, g)), 0)))).join(' et ');
  return html + `<p><b>Pourquoi ces coûts</b> : une équipe, c’est ${team} (${fmt(programTeamWageWeek() * WEEKS_PER_MONTH)} de salaires par mois) et ses essais : l’effort de l’amélioration étalé sur son rythme normal de ${fmt(T.months)} mois, `
    + `acheté en outils et en biens de consommation (${Object.entries(month).map(([g, q]) => cargo(g, q)).join(' et ')} par mois). `
    + `Deux équipes ne vont pas deux fois plus vite : elles refont en partie les mêmes essais (${more}). `
    + `L’urgence fait le même travail en moins de temps, avec les mêmes équipes : des heures supplémentaires payées ${fmt(RESEARCH.overtimePremium * 100)} % de plus, une prime de stress, et des biens achetés d’un coup au lieu d’être étalés (${urg}). `
    + `Aller plus lentement n’est donc jamais plus cher. La pratique de la filière avance en même temps et raccourcit chaque durée.</p>`
    + `<p><b>Où sont les biens des essais</b> : au dépôt de la recherche, en ${cellName(researchCell())} (${state.projects.some(x => x.type === 'hqResearch' && x.status === 'done') ? 'au Bureau de la recherche' : 'au débarquement, tant que le Bureau de la recherche n’est pas bâti'}), puis aux entrepôts à portée ; il y en a aujourd’hui ${have} de libres. `
    + `La logistique les amène au dépôt (quatre semaines d’essais d’avance, plus la traversée pour ce qui s’importe), et la ${DISTRIBUTION.name} les importe s’il en manque dans le pays ; les commerçants n’y puisent pas. S’ils manquent, l’équipe attend (elle est payée) et le programme ralentit.</p>`
    + `<p><b>Qui fait le travail</b> : s’il manque des gens, le programme travaille avec les équipes qu’on peut pourvoir, et s’arrête s’il n’en pourvoit aucune. ${researchStaffText()}</p>`;
}
// Le bouton de modernisation d'un type de site (rien s'il n'y a rien à adopter)
function modernizeAction(type, k = null) {
  const any = publicSites(type).some(f => !f.ruin && adoptableTechs(f).some(j => !k || j === k));
  return any ? button('modernize', `Moderniser (${fmt(RESEARCH.adoptCost)} par site et niveau ; il faut un Q ou un T sur le site)`, `data-type="${type}"`) : '';
}
// L'action possible sur une amélioration (programme, arrêt, modernisation)
function techAction(k) {
  const T = TECHS[k], type = T.type, prog = R_().programs.find(p => p.tech === k);
  if (prog) return button('research-stop', 'Arrêter le programme', `data-tech="${k}"`);
  if (techDone(k)) return modernizeAction(type, k);
  if (techAvailable(k) && hqBuilt('research') && !hqBuilt(techMinistry(k))) return `<small>Attend le siège : ${bureauName(techMinistry(k))}</small>`;
  if (techAvailable(k) && hqBuilt('research')) {
    return programPicker(k, 'Lancer un programme');
  }
  return !hqBuilt('research') ? `<small>Programme : il faut le ${PROJECTS.hqResearch.name.toLowerCase()}</small>` : '';
}
// Le choix d'un programme : nombre d'équipes et rythme (chaque option avec sa durée et son coût), et le bouton de lancement
const rsChoice = k => { const f = (ui.rs || {})[k] || {};
  return { teams: Math.min(maxTeams(), Math.max(1, Math.round(Number(f.teams) || 1))), pace: RESEARCH.paces[f.pace] ? f.pace : 'normal' }; };
function programPicker(k, label) {
  const c = rsChoice(k);
  return `<select data-rs="${k}" data-rsf="teams">${RESEARCH.teamTime.map((_, i) => { const P = programPlan(k, i + 1, c.pace);
      return `<option value="${i + 1}"${i + 1 === c.teams ? ' selected' : ''}>${teamsLabel(i + 1)} : ${fmt(Math.max(1, Math.round(P.months)))} mois, ${fmt(P.cost)}</option>`; }).join('')}</select> `
    + `<select data-rs="${k}" data-rsf="pace">${paceIds().map(id => { const P = programPlan(k, c.teams, id);
      return `<option value="${id}"${id === c.pace ? ' selected' : ''}>${RESEARCH.paces[id].name} : ${fmt(Math.max(1, Math.round(P.months)))} mois, ${fmt(P.cost)}</option>`; }).join('')}</select> `
    + button('research-start', label, `data-tech="${k}" data-teams="${c.teams}" data-pace="${c.pace}"`);
}
// ---------- Arbres de recherche (lot R7) : une frise par arbre ----------
const activeTrees = () => Object.keys(RESEARCH_TREES).filter(id => Object.keys(RESEARCH_TREES[id].stages).length);
const treeLevels = id => Object.keys(RESEARCH_TREES[id].stages).map(Number).sort((a, b) => a - b);
// Une ligne par arbre : ses stades de gauche à droite, un timbre par amélioration, reliés par un trait
function treeRowHtml(id) {
  const tr = RESEARCH_TREES[id], all = Object.keys(TECHS).filter(k => TECHS[k].tree === id), done = all.filter(techDone).length;
  const cols = treeLevels(id).map(n => {
    const st = tr.stages[n], fused = st.fused && st.fused.length ? `<small class="fused">reprend : ${st.fused.map(x => x.toLowerCase()).join(' ; ')}</small>` : '';
    return `<div class="frise-stage"><p class="frise-name"><b>${st.name}</b></p><div class="frise-techs">${techsOfStage(id, n).map(techStamp).join('')}</div>${fused}</div>`;
  }).join('');
  return `<div class="tree-row" data-tree-row="${id}"><p class="tree-head"><b>${tr.name}</b> <small>· ${fmt(done)} au point sur ${fmt(all.length)} · départ en 1860 : ${tr.start.toLowerCase()}</small></p><div class="frise">${cols}</div></div>`;
}
const treeLegend = () => `<p class="note">Un timbre par amélioration, les stades de gauche à droite : une amélioration n’est disponible que si le stade d’avant est au point. Plein : au point ; barre : en cours ; contour : disponible ; grisé : en attente. Un clic sur un timbre ouvre sa carte.`
  + `${hqBuilt('research') ? '' : ` Programmes impossibles tant que le ${PROJECTS.hqResearch.name.toLowerCase()} n’est pas bâti ; la pratique continue.`}</p>`;
// Les arbres d'un secteur (ministère de la Recherche › Arbres)
function researchSectorHtml(i) {
  const sector = RESEARCH_SECTORS[i], ids = activeTrees().filter(id => RESEARCH_TREES[id].sector === sector);
  return `<h3>${sector}</h3>${treeLegend()}${ids.map(treeRowHtml).join('') || note('Aucun arbre pour l’instant.')}`;
}
// Les arbres d'une direction de sites : ceux dont une amélioration porte sur ses sites (page « Recherche » de la direction)
const directionTrees = d => activeTrees().filter(id => Object.values(TECHS).some(T => T.tree === id && (d.sites || []).includes(T.type)));
function directionResearchHtml(d) {
  const ids = directionTrees(d);
  return `<h3>Arbres de recherche</h3>` + (ids.length ? treeLegend() + ids.map(treeRowHtml).join('') : note('Aucune amélioration ne relève de cette direction pour l’instant.'))
    + `<p>${goBtn('Tous les arbres (ministère de la Recherche)', 'research', 'Arbres')}</p>`;
}
// La prochaine marche de chaque arbre : la première amélioration qui n'est pas encore au point (disponible d'abord), un timbre par arbre
function nextStepsHtml() {
  const cells = activeTrees().map(id => {
    const ks = Object.keys(TECHS).filter(k => TECHS[k].tree === id && !techDone(k)).sort((a, b) => TECHS[a].stage - TECHS[b].stage);
    const k = ks.find(techAvailable) || ks[0];
    return `<div class="next-tree"><p class="stamp-head">${RESEARCH_TREES[id].name}</p>${k ? techStamp(k) : '<small>Tout est au point.</small>'}</div>`;
  });
  return `<h3>Prochaine marche</h3>${treeLegend()}<div class="stamps">${cells.join('')}</div>`;
}
// Séries de l'Institut des statistiques (Économie › Séries), une page par thème. Chaque graphique reprend le dessin de la courbe
// du chômage (aire sous la première série, filets de grille) ; les montants hebdomadaires sont ramenés au mois.
const SERIES_THEMES = [
  ['Production et revenus', [
    ['PIB (par mois)', [['PIB', r => (r.gdp || 0) * WEEKS_PER_MONTH]]],
    ['PIB par habitant (par an)', [['PIB par habitant', r => r.pop ? (r.gdp || 0) * WEEKS_PER_YEAR / r.pop : 0]]],
    ['Revenu des ménages (par mois)', [['Revenu', r => (r.income || 0) * WEEKS_PER_MONTH]]],
  ]],
  ['Finances publiques', [
    ['Trésorerie', [['Trésorerie', r => r.treasury]]],
    ['Recettes et dépenses (par mois)', [['Dépenses', r => (r.expenses || 0) * WEEKS_PER_MONTH], ['Recettes propres', r => (r.own || 0) * WEEKS_PER_MONTH], ['dont douane', r => (r.customs || 0) * WEEKS_PER_MONTH]]],
    ['Solde de la semaine', [['Solde', r => r.net]]],
    ['Dette locale', [['Dette', r => r.debt || 0]]],
  ]],
  ['Or, épargne et entreprises', [
    ['Or (par mois)', [['Sortie d’or', r => (r.goldOut || 0) * WEEKS_PER_MONTH], ['Entrée d’or', r => (r.goldIn || 0) * WEEKS_PER_MONTH]]],
    ['Réserve privée (épargne)', [['Réserve', r => r.reserve || 0]]],
    ['Trésorerie des entreprises publiques', [['Trésorerie', r => r.entCash || 0]]],
  ]],
  ['Population et conditions de vie', [
    ['Population', [['Habitants', r => r.pop]]],
    ['Actifs et enfants', [['Actifs', r => r.actives || 0], ['Enfants', r => r.kids || 0]]],
    ['Naissances et décès (par mois)', [['Naissances', r => r.birthsM || 0], ['Décès', r => r.deathsM || 0]]],
    ['Couvertures (%)', [['Alimentaire', r => (r.food ?? 1) * 100], ['Administrative', r => r.coverage * 100]]],
    ['Habitat précaire', [['Sans place', r => r.precarious || 0]]],
  ]],
  ['Logistique et chantiers', [
    ['Stocks (t)', [['À terre', r => r.stockT], ['En mer', r => r.sea]]],
    ['Ouvriers sur les chantiers', [['Ouvriers', r => r.workers]]],
  ]],
];
