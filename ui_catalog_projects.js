'use strict';
// Rasi – interface : cartes de catalogue, spécifications de bâtiments, vue Chantiers, projets privés, journal.


// ---------- Vue « Chantiers » : toute la construction, quel que soit le ministère porteur ----------
// Coût indicatif d'un gabarit : matériaux au prix d'importation (au plus) et salaires
function templateEstimate(tpl) {
  if (!tpl.materials) return null;
  const materials = Object.entries(tpl.materials).reduce((t, [m, q]) => t + q * marketPrice(m), 0);
  const labor = Object.values(tpl.labor).reduce((t, l, i) => t + l.monthMen * WAGES[Object.keys(tpl.labor)[i]], 0);
  const weeks = Math.max(...Object.values(tpl.labor).map(l => l.monthMen / l.max)) * WEEKS_PER_MONTH;
  return { cost: materials + labor, weeks };
}

// ---------- Cartes des catalogues (chantiers, recherche) ----------
// Toutes de la même taille : en-tête, texte central coupé (« Voir plus » s'il dépasse), pied avec l'action.
// « Voir plus » ouvre la même carte en grand, centrée, le reste de l'écran flou derrière.
function catalogCard(key, head, text, foot, full) {
  return `<div class="card">${full ? button('card-close', '✕', 'class="close" title="Fermer (Échap)"') : ''}<div class="card-head">${head}</div>`
    + `<div class="card-text">${text}</div>${full ? '' : button('card-open', 'Voir plus', `data-card="${key}" class="card-more"`)}<div class="card-foot">${foot}</div></div>`;
}
function cardModalHtml() {
  if (!ui.cardOpen) return '';
  const [kind, id] = ui.cardOpen.split(':');
  const html = kind === 'tech' && TECHS[id] ? techCardHtml(id) : kind === 'project' && PROJECTS[id] ? projectCardHtml(id, catalogInfo(id), true)
    : kind === 'wh' ? warehouseCardHtml(Number(id))
    : kind === 'firm' ? firmCardHtml(Number(id))
    : kind === 'works' ? worksCardHtml(id)
    : kind === 'merchant' ? merchantCardHtml(Number(id))
    : kind === 'person' ? personPageHtml(ui.cardOpen.slice(7))
    : kind === 'channel' && state.channels[id] ? channelCardHtml(id, true)
    : kind === 'contract' ? (x => x ? contractCard(x) : '')(stateContracts().find(x => contractKey(x) === id)) : '';
  if (!html) { ui.cardOpen = null; return ''; }
  return `<div class="card-modal">${html}</div>`;
}
// Montre « Voir plus » sur les cartes dont le texte central dépasse
function markCutCards(root) {
  for (const t of root.querySelectorAll('.catalog .card-text')) {
    if (!t.clientHeight) continue; // page cachée : « Voir plus » reste affiché, on mesurera quand elle s'ouvrira
    const cut = t.scrollHeight > t.clientHeight + 2;
    t.classList.toggle('cut', cut);
    const more = t.nextElementSibling;
    if (more && more.classList.contains('card-more')) more.hidden = !cut;
  }
}

// Une équipe en clair : « 5 N », « 1 Q + 1 N »
const crewText = staff => Object.entries(staff).filter(([, n]) => n).map(([q, n]) => `${fmt(n)} ${q}`).join(' + ') || 'aucun poste';
const wagesOf = staff => Object.entries(staff).reduce((t, [q, n]) => t + n * WAGES[q], 0);
// ---------- Gabarit des cartes de projet (20 décembre 2026, décisions de l'auteur : docs du projet « gabarit-cartes-projet-rasi ») ----------
// Une carte miniature (ce que fait le bâtiment, son coût et sa durée, son porteur) ; au clic, la carte dépliée en deux colonnes
// (ce qu'il fait, ce qu'il coûte, possible ici, pour tourner, règles). Les capacités se donnent à 100 %, le démarrage en mention.
const daysText = weeks => `${fmt(Math.max(1, Math.round(weeks * 7)))} jours`;
function monthsText(m) {
  if (m < 1) return 'moins d’un mois';
  const y = Math.floor(m / 12), r = Math.round(m - y * 12);
  if (!y) return `${fmt(r)} mois`;
  return `${fmt(y)} an${y > 1 ? 's' : ''}${r ? ` et ${fmt(r)} mois` : ''}`;
}
const tplFacility = tpl => (tpl.effect && tpl.effect.facility && FACILITIES[tpl.effect.facility]) || null;
// Ministère porteur affiché : les sièges des ministères (gouvernance) relèvent du Gouverneur dans le catalogue
const catalogMinistry = tpl => tpl.hq ? 'governor' : tpl.ministry;
// Part de la capacité au démarrage (effectif de départ sur effectif du niveau 1)
function startShare(F) { const full = siteOutputMonth(F, F.max); return full > 0 ? siteOutputMonth(F, F.start) / full : 1; }
const startNote = F => { const s = startShare(F); return s < 0.995 ? ` · démarre à ${fmt(Math.round(s * 100))} %` : ''; };
// ROI : rentabilité pour la régie qui finance le site, à pleine capacité du niveau 1 et aux prix du marché d'aujourd'hui
function projectROI(type, cost) {
  const F = tplFacility(PROJECTS[type]); if (!F || !cost) return null;
  const out = siteOutputMonth(F, F.max);
  const inputs = Object.entries(inputsOf(F)).reduce((t, [i, q]) => t + q * out * marketPrice(i), 0);
  const workers = Object.values(F.max).reduce((s, n) => s + n, 0);
  const profit = out * marketPrice(F.output) - wagesOf(F.max) - inputs - workers * toolWear() * marketPrice('tools');
  return profit > 0 ? `remboursé en ${monthsText(cost / profit)}` : 'jamais rentable au prix actuel';
}
// Ce que fait le bâtiment, en une ligne (carte miniature et première ligne de la carte dépliée)
function projectWhat(type) {
  const tpl = PROJECTS[type], eff = tpl.effect || {}, F = tplFacility(tpl);
  if (F) return [`${cargo(F.output, siteOutputMonth(F, F.max))} / mois`, startNote(F)];
  if (eff.quay === 'wild') return [`${fmt(QUAY.wildT)} t déchargées par semaine`, ''];
  if (eff.quay) return [`${fmt(QUAY.tPerWeek)} t déchargées par semaine`, ''];
  if (eff.warehouse) return [`${fmt(WAREHOUSE.capacityT)} t en entrepôt`, ''];
  if (eff.reserveStore) return [`réserve ${ofGood(eff.reserveStore)}`, ''];
  if (eff.office === 'tribunal') return [`environ ${fmt(JUSTICE.casesMonth)} affaires jugées par mois`, ''];
  if (eff.office === 'camp') return [`${fmtP(REFUGEES.places)} places`, ''];
  if (eff.office === 'peace') return [`environ ${fmt(JUSTICE.peace.cases)} petites affaires jugées par mois`, ''];
  if (eff.office === 'primarySchool') return [`${fmtP(SCHOOL.size * 6)} élèves, ${SCHOOL.primary.from} à ${SCHOOL.primary.to} ans`, ''];
  if (eff.office === 'lycee') return [`${fmtP(SCHOOL.size * 4)} lycéens, qui sortent Q`, ''];
  if (eff.office === 'techSchool') return [`${fmtP(SCHOOL.size)} élèves par an, qui sortent T`, ''];
  if (eff.office === 'arrest') return [`${fmt(JUSTICE.arrestPlaces)} places`, ''];
  if (eff.office === 'prison') return [`${fmt(JUSTICE.prisonPlaces)} places`, ''];
  if (eff.office && OFFICE_TYPES[eff.office]) { const O = OFFICE_TYPES[eff.office]; return [O.noCoverage ? 'service sans couverture du territoire' : `couvre ${fmt(O.fullKm)} km autour`, '']; }
  if (tpl.hq) return [MINISTRY_HQ.peripheral[tpl.ministry] ? `crée le ministère ${duMinistere(tpl.ministry)}` : `${bureauName(tpl.ministry)} à pleine capacité`, ''];
  if (eff.town) return [`${fmt(TOWN.housing)} places de logement`, ''];
  if (eff.market) return [Object.keys(eff.market).length > 1 ? '30 places, 10 par zone' : `10 ${MARKET.zones[Object.keys(eff.market)[0]].name} de plus`, ''];
  if (tpl.kind === 'road') return [`charrettes à ${fmt(CART_SURFACE.track.speed * 30)} km par jour`, ''];
  return [firstSentence(tpl.description).replace(/\.$/, ''), '', true];
}
// Les sections de la carte dépliée : [titre, [[libellé, valeur], …], phrase éventuelle]
function projectSections(type, info) {
  const tpl = PROJECTS[type], eff = tpl.effect || {}, F = tplFacility(tpl), { site, est, mats, access } = info;
  const [what, start, generic] = projectWhat(type);
  const does = generic ? [] : [[F ? 'Produit' : 'Capacité', what + start]];
  if (tpl.hq && !MINISTRY_HQ.peripheral[tpl.ministry]) does.push(['Sans lui', `le ministère agit à ${fmt(MINISTRY_HQ.limitedEfficiency * 100)} %${tpl.ministry === 'works' ? ` ; avec lui, les équipes de chantier passent de ${fmt(WORKS.crewPerSite)} à ${fmt(WORKS.crewPerSiteHq)} ouvriers` : ''}`]);
  if (eff.office === 'dispensary') does.push(['Soins', `pleins à ${fmt(HEALTH.fullKm)} km, nuls au-delà de ${fmt(HEALTH.zeroKm)} km ; morts du paludisme −${fmt(MED.cut.malaria.disp * 100)} % avec de la quinine`]);
  if (eff.office === 'hospital') does.push(['Services', `quatre au plus, ouverts un par un ; chacun soigne ${fmt(MED.ward.capacity)} habitants, à ${fmt(MED.ward.zeroKm)} km au plus`]);
  if (['tribunal', 'peace'].includes(eff.office)) { const R = eff.office === 'peace' ? JUSTICE.peace : JUSTICE; does.push(['Portée', `pleine à ${fmt(R.fullKm)} km, nulle à ${fmt(R.zeroKm)} km`]); }
  if (eff.town) does.push(['Ouvriers', 'les chantiers voisins n’ont plus besoin de camp']);
  const cost = [['Coût estimé', est ? fmt(est.cost) : 'selon le tracé'], ['Durée standard', est ? daysText(est.weeks) : 'selon le tracé'], ['Matériaux', mats]];
  const roi = est && projectROI(type, est.cost);
  if (roi) cost.push(['ROI', roi]);
  const run = [];
  if (F) {
    run.push(['Équipe', isWorkshop(F) ? `${crewText(F.crew)} par équipe ; ${crewText(F.max)} au niveau 1${startNote(F)}` : `${crewText(F.max)}${startNote(F)}`]);
    const ins = inputsOf(F);
    if (Object.keys(ins).length) run.push(['Intrants', `pour ${qtyLabel(F.output, 1)} ${ofGood(F.output)} : ${Object.entries(ins).map(([i, q]) => cargo(i, q)).join(' · ')}`]);
    run.push(['Consommables', `${NUM_FR.format(Math.round(toolWear() * 1000) / 1000)} caisse d’outils par ouvrier et par mois`]);
    run.push(['Machines', tpl.materials && tpl.materials.machines ? `${fmt(tpl.materials.machines)} ; leur entretien s’ajoute chaque année` : 'aucune au départ']);
  }
  if (eff.quay === 'wild') run.push(['Fonctionnement', `${fmt(QUAY.wildOpex)} par mois, ${crewText(QUAY.wildStaff)} de dockers`]);
  else if (eff.quay) {
    run.push(['Fonctionnement', `${fmt(QUAY.opexMonth)} par mois, ${crewText(QUAY.staff)} par quai`]);
    run.push(['Abris du quai', `${fmt(QUAY_SHEDS.perQuay)} t de planches par mois ; sans eux, le quai tourne à ${fmt(QUAY_SHEDS.shortQuay * 100)} %`]);
  }
  if (eff.office && OFFICE_TYPES[eff.office]) {
    const O = OFFICE_TYPES[eff.office];
    run.push(['Fonctionnement', `${fmt(O.opexMonth)} par mois${SCHOOL.level[eff.office] ? ', toutes classes ouvertes' : ''} (${bureauName(O.ministry)})`]);
    run.push(['Équipe', eff.office === 'outpost' ? 'une section de l’armée de terre (Défense)' : eff.office === 'borderPost' ? `une section de l’armée et des douaniers, ${crewText(DEFENSE.corps.customs.staff)} (Défense)` : crewText(O.staff)]);
    if (eff.office === 'dispensary') run.push(['Consommables', `${fmt(HEALTH.dispensarySoapKgMonth)} kg de savon par mois`]);
  }
  if (eff.warehouse) run.push(['Charrettes', 'sa propre flotte, louée à la Société des charrettes de Rasi']);
  if (eff.town) run.push(['Logement', `les ménages bâtissent en bois (${Object.entries(HOUSING.perPlace).map(([g, q]) => cargo(g, q)).join(' et ')} par place)`]);
  const rules = [];
  if (F) {
    rules.push(['Stockage', PROJECTS[eff.facility] && PROJECTS[eff.facility].bufferT ? `parc de ${fmt(PROJECTS[eff.facility].bufferT)} t sur le site (${fmt(SITE_BUFFER.months)} mois de production)` : `${fmt(SITE_STORAGE_T)} t sur place, +25 % par niveau`]);
    rules.push(['Niveau max', `${fmt((EXPAND.maxLevelByType || {})[eff.facility] || EXPAND.maxLevel)}, puis selon la terre libre de la case${['quarry', 'ironMine', 'coalMine', 'clayPit'].includes(eff.facility) ? ' et la taille du gisement' : ''}`]);
  }
  if (eff.quay && eff.quay !== 'wild') rules.push(['Entrepôt du port', `${fmt(QUAY.warehouseT)} t par quai ; plein, les navires attendent au mouillage`]);
  if (eff.quay) rules.push(['Côte', 'la côte de la case borne le nombre de quais']);
  if (eff.warehouse) rules.push(['Agrandissement', 'par niveaux, en briques, 1 ha de terre par niveau']);
  if (eff.office === 'borderPost') rules.push(['Limite', 'un seul poste par pays frontalier']);
  if (eff.reserveAgency) { const ok = b => b ? '✓' : '✗'; rules.push(['Conditions', `${ok(hqBuilt('commerce'))} bureau du commerce bâti ; ${ok(!reserveState().agency)} une seule agence ; sur un bourg officiel ou la capitale`]); }
  const place = access && site ? [[cityName(site), access]] : null;
  return { does, sentence: firstSentence(tpl.description), cost, place, run, rules };
}
// Timbre du bâtiment (direction artistique « timbres postaux », fait en code pour l'instant ; à refaire à la fin)
const STAMP_COLORS = { primary: '#4f6b3a', intermediate: '#8a5a2b', final: '#8a3324', transport: '#2F5A7A', ports: '#1f4e6b', administration: '#5b4a7a', urbanisme: '#7a5b2b' };
const STAMP_MOTIFS = {
  tree: '<path d="M12 3l6 8h-3l4 5H5l4-5H6z"/><path d="M12 16v5"/>',
  rocks: '<path d="M3 19l4-7 4 3 3-6 7 10z"/>',
  pot: '<path d="M8 5h8M9 5c0 3-4 4-4 9a7 7 0 0014 0c0-5-4-6-4-9"/>',
  pick: '<path d="M4 8c4-4 12-4 16 0M12 5l-6 15"/>',
  wheat: '<path d="M12 21V6M12 9c-3-1-4-4-4-6 3 1 4 3 4 6zM12 9c3-1 4-4 4-6-3 1-4 3-4 6zM12 14c-3-1-4-4-4-6 3 1 4 3 4 6zM12 14c3-1 4-4 4-6-3 1-4 3-4 6z"/>',
  fish: '<path d="M3 12c4-6 11-6 14 0-3 6-10 6-14 0zM17 12l4-4v8z"/><circle cx="8" cy="11" r="0.8"/>',
  palm: '<path d="M12 21c0-6 1-10 1-12M13 9c-3-4-7-4-9-2M13 9c3-4 7-4 9-2M13 9c-1-3-4-5-6-5M13 9c1-3 4-5 6-5"/>',
  cow: '<path d="M5 9h12l2 3v4h-2v3M7 16v3M5 9l-2-3M17 9l2-3M5 9v7h12"/>',
  flame: '<path d="M12 3c3 4 6 6 6 11a6 6 0 01-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-7z"/>',
  furnace: '<path d="M7 21V9l5-6 5 6v12zM10 21v-5h4v5"/>',
  saw: '<path d="M3 15h18l-2-6H5zM5 15l1 2 1-2 1 2 1-2 1 2 1-2 1 2 1-2 1 2 1-2 1 2 1-2"/>',
  drop: '<path d="M12 3c3 5 6 8 6 12a6 6 0 01-12 0c0-4 3-7 6-12z"/>',
  hammer: '<path d="M5 6h9l2 3H5zM10 9l-2 12"/>',
  soap: '<rect x="5" y="11" width="14" height="8" rx="2"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="5" r="1.5"/>',
  bricks: '<path d="M3 8h18v12H3zM3 12h18M3 16h18M9 8v4M15 8v4M6 12v4M12 12v4M18 12v4M9 16v4M15 16v4"/>',
  kiln: '<path d="M6 21L9 4h6l3 17zM10 21v-4a2 2 0 014 0v4M8 10h8M10 1v1M14 1v1"/>',
  silo: '<path d="M4 21V9l4-3 4 3v12zM12 21v-8h8v8M12 13l4-3 4 3M4 13h8M4 17h8M15 21v-4h2v4"/>',
  pan: '<path d="M3 12h18l-2 6H5zM7 9c0-2 2-2 2-4M12 9c0-2 2-2 2-4M17 9c0-2 2-2 2-4"/>',
  smoke: '<path d="M4 21V9l8-5 8 5v12zM7 12h10M9 12c-1 3-1 5 0 7 1-2 1-4 0-7zM15 12c-1 3-1 5 0 7 1-2 1-4 0-7z"/>',
  boll: '<circle cx="9" cy="8" r="3.5"/><circle cx="15" cy="8" r="3.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 15v6M12 19l-4-3M12 19l4-3"/>',
  loom: '<path d="M4 3v18M20 3v18M4 6h16M4 18h16M7 6v12M10 6v12M13 6v12M16 6v12M4 12h16"/>',
  shirt: '<path d="M8 4l-5 4 2 4 2-1v9h10v-9l2 1 2-4-5-4c-2 2-6 2-8 0z"/>',
  needle: '<path d="M4 20L18 6M18 6a2 2 0 013-3 2 2 0 01-3 3zM4 20c4 2 6-4 10-2s4-3 7-2"/>',
  hide: '<path d="M6 4c2 2 10 2 12 0l2 5-2 3 2 5-3 3c-3-2-7-2-10 0l-3-3 2-5-2-3z"/>',
  chair: '<path d="M7 3v18M7 12h10v9M7 5h2v7M17 12v9M7 16h10"/>',
  lampS: '<path d="M9 9c0-3 3-3 3-6 0 3 3 3 3 6zM8 9h8l1 8H7zM6 17h12v4H6z"/>',
  churn: '<path d="M8 9h8l2 12H6zM7 13h10M12 9V2M9 2h6"/>',
  cleaver: '<path d="M4 5h11v8H4zM15 9h6"/>',
  wheel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1.5"/><path d="M12 4v16M4 12h16M6 6l12 12M18 6L6 18"/>',
  anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v13M7 11h10M4 14c1 5 15 5 16 0"/>',
  boat: '<path d="M3 15h18l-3 4H6zM12 15V4l6 9h-6"/>',
  person: '<circle cx="12" cy="6" r="3"/><path d="M6 21c0-6 12-6 12 0"/>',
  crate: '<path d="M4 7h16v13H4zM4 7l8 6 8-6M12 13v7"/>',
  columns: '<path d="M3 9l9-5 9 5zM5 9v9M9 9v9M15 9v9M19 9v9M3 20h18"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>',
  book: '<path d="M4 5h7a2 2 0 012 2v13a2 2 0 00-2-2H4zM20 5h-7a2 2 0 00-2 2v13a2 2 0 012-2h7z"/>',
  grid: '<path d="M4 4h16v16H4zM4 9h16M4 15h16M9 4v16M15 4v16"/>',
  cross: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>',
  flag: '<path d="M6 21V4M6 4h11l-3 4 3 4H6"/>',
  barrier: '<path d="M4 21V10M20 21V10M2 10h20M6 10l-3 4M11 10l-3 4M16 10l-3 4M21 10l-3 4"/>',
  stall: '<path d="M3 9l2-5h14l2 5zM5 9v11M19 9v11M3 9c1 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0"/>',
  houses: '<path d="M3 20v-8l5-4 5 4v8zM13 20v-6l4-3 4 3v6M7 20v-4h2v4"/>',
  road: '<path d="M8 3L4 21M16 3l4 18M12 4v3M12 10v3M12 16v3"/>',
  scales: '<path d="M12 3v17M7 20h10M4 6h16M4 6l-2 7h5zM20 6l-3 7h5z"/>',
  tent: '<path d="M12 4L3 20h18zM12 4v16M12 11l-4 9M12 11l4 9"/>',
  bell: '<path d="M12 3v3M6 17c0-8 1-11 6-11s6 3 6 11zM4 17h16M10 20h4"/>',
  compass: '<path d="M12 3v3M12 6L6 20M12 6l6 14M8 15h8"/>',
  bars: '<path d="M4 4h16v17H4zM8 4v17M12 4v17M16 4v17M4 12h16"/>',
  star: '<path d="M12 3l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L3 10l6-1z"/>',
  cart: '<path d="M3 13h14v4H3zM17 15h4"/><circle cx="7" cy="19" r="2"/><circle cx="14" cy="19" r="2"/>',
};
const STAMP_OF = { logging: 'tree', quarry: 'rocks', clayPit: 'pot', ironMine: 'pick', coalMine: 'pick', farm: 'wheat', fishery: 'fish', palm: 'palm', ranch: 'cow',
  charcoal: 'flame', bloomery: 'furnace', sawpit: 'saw', oilMill: 'drop', toolworks: 'hammer', soapworks: 'soap', brickworks: 'bricks', limeKiln: 'kiln', cementWorks: 'silo', slaughterhouse: 'cleaver', dairyWorks: 'churn', saltworks: 'pan', curing: 'smoke', cottonField: 'boll', weaving: 'loom', tailor: 'shirt', fineTailor: 'needle', tannery: 'hide', pottery: 'pot', furnitureWorks: 'chair', applianceWorks: 'lampS',
  cartwright: 'wheel', jetty: 'anchor', port: 'anchor', wildQuay: 'anchor', passengerQuay: 'person', riverPort: 'boat', warehouse: 'crate', cartPark: 'cart',
  juxtaPost: 'barrier', cadastre: 'grid', civil: 'book', police: 'shield', dispensary: 'cross', dispensaryExtra: 'cross', hospital: 'cross', tribunal: 'scales', peace: 'scales', prison: 'bars', arrest: 'bars', primarySchool: 'bell', lycee: 'bell', techSchool: 'compass', refugeeCamp: 'tent', outpost: 'flag', borderPost: 'barrier',
  waterLink: 'drop', sewerLink: 'drop', waterMain: 'drop', sewerMain: 'drop', town: 'houses', road: 'road', reserveAgency: 'star', marketBase: 'stall', marketShops: 'stall', marketHomes: 'stall', marketDepots: 'stall' };
const tierOf = type => Object.keys(PROJECT_TIERS).find(k => PROJECT_TIERS[k].types.includes(type));
function stampHtml(type) {
  const tpl = PROJECTS[type];
  const motif = STAMP_MOTIFS[STAMP_OF[type] || (tpl.hq ? 'columns' : type.startsWith('reserveStore_') ? 'crate' : 'star')];
  const col = STAMP_COLORS[tierOf(type) || tpl.cat] || '#1E2430';
  return `<svg class="stamp" viewBox="0 0 30 36" aria-hidden="true"><rect x="1" y="1" width="28" height="34" fill="#f3e9d2" stroke="${col}" stroke-width="1.6" stroke-dasharray="2 1.6"/>`
    + `<rect x="4" y="4" width="22" height="28" fill="none" stroke="${col}" stroke-width="0.6"/><g transform="translate(3 6)" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${motif}</g></svg>`;
}
const cardRows = rows => rows.map(([k, v]) => `<div class="pc-row"><span>${k}</span><span>${v}</span></div>`).join('');
const cardSection = (title, rows, extra = '') => (rows && rows.length) || extra ? `<div class="pc-sec"><h5>${title}</h5>${cardRows(rows)}${extra}</div>` : '';
function projectCardHtml(type, info, full = false) {
  const tpl = PROJECTS[type];
  if (!info) {
    info = { here: null, taken: !tpl.repeatable && state.projects.some(p => p.type === type), est: templateEstimate(tpl),
      mats: tpl.materials ? Object.entries(tpl.materials).map(([g, q]) => cargo(g, q)).join(' · ') : 'selon le tracé', access: '' };
  }
  const { here, taken, est } = info;
  const again = tpl.laterName && state.projects.some(p => p.type === type); // une deuxième route n'est plus la piste nord-sud
  const name = again ? tpl.laterName : tpl.name;
  const F = tplFacility(tpl), ent = F && ENTERPRISES[tpl.effect.facility];
  const want = !again && MANDATE.find(s => mandateStep(s) !== 'done' && mandateParts(s).some(x => x.st !== 'done' && x.types.includes(type))), socle = want ? ` <span class="pc-tag">${want.id === 'research' && type !== 'hqResearch' ? 'au choix, pour la Commission' : 'exigé par la Commission'}</span>` : ''; // le quai en pierre vaut le quai en bois
  const action = taken ? '<small>Déjà engagé.</small>' : button('prepare', here ? `Préparer ${atCell(here)}` : 'Préparer', `data-type="${type}"`);
  if (!full) {
    const [what, start] = projectWhat(type);
    return `<div class="pcard">${button('card-open', `<span class="pc-head">${stampHtml(type)}<b>${name}</b></span><span class="pc-por">${bureauName(catalogMinistry(tpl))}${socle}</span>`
      + `<span class="pc-what">${what}${start}</span><span class="pc-kv"><span>Coût estimé</span><span>${est ? fmt(est.cost) : 'selon le tracé'}</span></span>`
      + `<span class="pc-kv"><span>Durée standard</span><span>${est ? daysText(est.weeks) : 'selon le tracé'}</span></span>`, `data-card="project:${type}" class="pc-hit" title="Voir la carte en entier"`)}${action}</div>`;
  }
  const S = projectSections(type, info);
  const pickBtn = button('catalog-pick', here ? 'Changer de case' : 'Choisir une case sur la carte', '');
  return `<div class="card wide pcard-full">${button('card-close', '✕', 'class="close" title="Fermer (Échap)"')}`
    + `<div class="pc-head">${stampHtml(type)}<h4>${name}</h4></div><div class="pc-por">${bureauName(catalogMinistry(tpl))}${ent ? ` · ${ent.name}` : ''}${socle}</div>`
    + `<div class="pc-cols"><div>${cardSection('Ce qu’il fait', S.does, `<p class="pc-sent">${S.sentence}</p>`)}${cardSection('Ce qu’il coûte', S.cost)}`
    + `<div class="pc-sec"><h5>Possible ici</h5>${S.place ? cardRows(S.place) : '<p class="pc-sent">Aucune case choisie.</p>'}${pickBtn}</div></div>`
    + `<div>${cardSection('Pour tourner', S.run)}${cardSection('Règles', S.rules)}</div></div><p>${action}</p></div>`;
}
// Carte d'une amélioration (24 décembre 2026) : à gauche ce qu'elle apporte et ce qu'elle demande, à droite le programme à lancer ou les sites à équiper ;
// les règles sont au survol, un manque est en rouge
function techCardHtml(k) {
  const T = TECHS[k], G = techNational(k), t = techState(k), one = techGainMonth(k, marketPrice), wait = techWaiting(k);
  const gives = [['Effet', `<b>${techEffectText(T.effect)}</b>`], ['Gain d’un site', `<b class="pos">${fmtSigned(Math.round(one))} / mois</b> <small>niveau 1, au complet</small>`],
    ['Gain pour le pays', G.sites.length ? `<b class="pos">${fmtSigned(Math.round(G.all))} / mois</b> <small>${G.sites.length > 1 ? `les ${fmtP(G.sites.length)} sites d’aujourd’hui` : 'le seul site d’aujourd’hui'}</small>` : '<span class="warn">aucun site dans le pays</span>']];
  const asks = [['Sur chaque site', `<span class="kw" title="${esc(plainText(equipText(k)))}">${equipText(k, true)}</span>`]];
  let right;
  if (G.st === 'done') right = `<h5>Sur les sites</h5>${techAdoptionHtml(k)}<p class="pc-sent">Un site s’équipe seul quand un an de gain paie le chantier.</p>`;
  else if (G.prog) right = `<h5>Programme en cours</h5>${cardRows([['État', programStatus(G.prog)], ['Fin', etaWeeksText(techEtaWeeks(k, G.prog))], ['Dépensé', `${fmt(Math.round(G.prog.spent))} sur ${fmt(Math.round(G.prog.cost))} prévus`], ['Gens réservés', `${Object.entries(teamCrew(G.prog.held || 0, G.prog.leadD || 0)).filter(([, n]) => n).map(([q, n]) => `${fmtP(n)} ${q}`).join(', ') || 'personne'}`]])}`;
  else if (wait.length) right = `<h5>Pas encore possible</h5><p>Attend : ${wait.join(', ')}.</p>`;
  else right = `<h5>Lancer un programme</h5>${programOptions(k)}`;
  return `<div class="card wide pcard-full tcard">${button('card-close', '✕', 'class="close" title="Fermer (Échap)"')}<div class="pc-head">${techStampSvg(k, G.st)}<h4>${T.name}</h4></div>`
    + `<div class="pc-por">${RESEARCH_TREES[T.tree].name}, stade ${fmt(T.stage)} · ${bureauName(techMinistry(k))}${G.st === 'done' ? ` · au point le ${shortDate(techDoneDay(k))}` : ''}</div>`
    + `<div class="pc-cols"><div>${cardSection('Ce qu’elle apporte', gives, T.description ? `<p class="pc-sent">${T.description}</p>` : '')}${cardSection('Ce qu’elle demande', asks)}`
    + `${G.st === 'done' ? '' : `<div class="pc-sec"><h5>Avancement</h5>${bar(G.share, `${fmtP(G.share * 100)} %`)}${techStagesHtml(k)}<p class="pc-sent">${G.learning ? `La pratique des sites l’avance seule : fin ${etaWeeksText(techEtaWeeks(k, null))}.` : 'La pratique ne l’avance pas : une seule amélioration à la fois par filière, et il faut des sites qui produisent.'}</p></div>`}</div>`
    + `<div class="pc-sec">${right}</div></div></div>`;
}

// Ce que le catalogue sait d'un gabarit : case choisie, déjà engagé, estimation, matériaux, accès depuis l'entrepôt le plus proche
function catalogInfo(type) {
  const tpl = PROJECTS[type];
  const here = ui.catalogHere && selected && isLandCell(selected) ? selected : null;
  const taken = !tpl.repeatable && state.projects.some(p => p.type === type);
  const est = templateEstimate(tpl);
  const site = here || (tpl.kind === 'road' ? null : defaultSite(tpl));
  const mats = tpl.materials ? Object.entries(tpl.materials).map(([g, q]) => cargo(g, q)).join(' · ') : 'selon le tracé';
  let access = '';
  if (site && tpl.kind !== 'road') {
    const near = byDistanceFrom(site, warehouses())[0];
    const err = siteError(tpl, site);
    const d = cartDays(cellOf(near), site), camp = homeDays(site) > CAMP.commuteMaxDays ? 'camp d’ouvriers nécessaire' : 'les ouvriers rentrent le soir';
    access = err ? `<span class="warn">${err}</span>` : `${d < 0.05 ? `à côté de l’entrepôt, ${cityName(cellOf(near))}` : `${formatTravel(d)} de charrette depuis ${cityName(cellOf(near))}`} ; ${camp}`;
  }
  return { here, site, taken, est, mats, access };
}
// Catalogue des chantiers : par famille (la production en trois lignes) ou par ministère porteur (la gouvernance au Gouverneur) ;
// « seulement la case choisie » montre la case et permet d'en choisir une autre sur la carte
function catalogHtml() {
  const mode = ui.catalogMode || 'cat', filter = ui.catalogFilter || '';
  const here = ui.catalogHere && selected && isLandCell(selected) ? selected : null;
  const visible = Object.keys(PROJECTS).filter(type => {
    const tpl = PROJECTS[type];
    if (tpl.hidden || (tpl.needsAgency && !reserveState().agency)) return false;
    // L'agence de la réserve reste au catalogue même quand la case choisie ne convient pas : la fiche dit pourquoi
    return !(here && tpl.kind !== 'road' && siteError(tpl, here) && !(tpl.effect && tpl.effect.reserveAgency));
  });
  const ministries = [...new Set(Object.keys(PROJECTS).filter(t => !PROJECTS[t].hidden).map(t => catalogMinistry(PROJECTS[t])))].filter(m => m !== 'governor'); // revue de l'interface : les sièges (gouvernance) se lancent depuis le Gouverneur
  const groups = mode === 'cat' ? Object.entries(PROJECT_CATS) : ministries.map(m => [m, bureauName(m)]);
  let html = `<div class="form">Parcourir ${button('catalog-mode', 'par type', `data-mode="cat" class="${mode === 'cat' ? 'active' : ''}"`)} ${button('catalog-mode', 'par ministère', `data-mode="ministry" class="${mode === 'ministry' ? 'active' : ''}"`)}
    · ${button('catalog-filter', 'tout', `data-filter="" class="${filter ? '' : 'active'}"`)} ${groups.map(([k, l]) => button('catalog-filter', l, `data-filter="${k}" class="${filter === k ? 'active' : ''}"`)).join(' ')}
    · <label><input type="checkbox" data-catalog-here ${ui.catalogHere ? 'checked' : ''}> seulement la case ${selected && isLandCell(selected) ? `<b>${cityName(selected)}</b>` : 'choisie'}</label> ${button('catalog-pick', selected && isLandCell(selected) ? 'Changer de case' : 'Choisir sur la carte')}</div>`;
  // Les lignes : une par famille (la production en trois), ou une par ministère
  const rows = [];
  if (mode === 'cat') {
    for (const [cat, label] of Object.entries(PROJECT_CATS)) {
      if (filter && filter !== cat) continue;
      if (cat === 'production') for (const k in PROJECT_TIERS) rows.push([PROJECT_TIERS[k].name, visible.filter(t => PROJECTS[t].cat === cat && PROJECT_TIERS[k].types.includes(t))]);
      else rows.push([label, visible.filter(t => PROJECTS[t].cat === cat)]);
    }
  } else {
    for (const m of ministries) if (!filter || filter === m) rows.push([bureauName(m), visible.filter(t => catalogMinistry(PROJECTS[t]) === m)]);
  }
  let shown = 0;
  for (const [label, types] of rows) {
    if (!types.length) continue;
    shown += types.length;
    html += `<h4 class="pc-line">${label}</h4><div class="catalog pcards">${types.map(t => projectCardHtml(t, catalogInfo(t))).join('')}</div>`;
  }
  if (!shown) html += note(here ? 'Aucun projet possible sur cette case.' : 'Aucun projet dans cette famille.');
  return html;
}

function constructionHtml() {
  const list = topProjects().filter(p => !p.private); // les chantiers privés ne passent pas par la régie : leur propre page
  const used = {};
  for (const p of state.projects) if (p.status === 'active' && !selfBuilt(p)) for (const q in p.workers) used[q] = (used[q] || 0) + p.workers[q];
  const a = state.lastWeek || weeklyAccounts();
  const count = st => list.filter(p => st(p)).length;
  let html = `
    <div class="bureau-head">
      <h2>Chantiers</h2><span class="sub">Le tableau de bord de la construction du pays.</span>
      ${button('close', '✕', 'class="close" title="Fermer"')}
    </div>
    <div class="bureau-body plain">`;
  // Revue de l'interface (écran « Chantiers, résumé ») : deux colonnes comme un cahier ; à gauche les chantiers par état, en vertical,
  // avec entre parenthèses ceux du programme de l'année et ceux lancés hors programme ; à droite le personnel
  const open = list.filter(p => p.status !== 'done');
  const inProg = p => !!(p.planYear || p.carriedTo);
  const line = (label, xs, cls = '') => {
    const n = xs.length, pr = xs.filter(inProg).length, sp = n && pr && pr < n ? ` <small>(${fmt(pr)} au programme, ${fmt(n - pr)} hors programme)</small>` : n && pr === n ? ' <small>(tous au programme)</small>' : '';
    return `<div class="cahier-row"><span>${label}</span><b class="${n ? cls : ''}">${fmt(n)}</b>${sp}</div>`;
  };
  const sl0 = worksSlots(), order0 = state.projects.filter(p => p.type !== 'segment');
  html += `<div class="cahier"><div class="cahier-col"><h4>Les chantiers</h4>`
    + line('Chantiers en tout', open)
    + line('En préparation', open.filter(p => p.status === 'draft'))
    + line('Prévus pour l’an prochain', open.filter(p => p.status === 'planned'))
    + line('En attente', open.filter(p => p.status === 'queued'))
    + line('En cours', open.filter(p => p.status === 'active' && p.working && !p.hold))
    + line('Arrêtés', open.filter(p => p.status === 'active' && !p.working && !p.hold), 'neg')
    + line('Impayés', open.filter(p => p.status === 'active' && p.hold), 'neg')
    + `<p class="cahier-foot">${fmt(count(p => p.status === 'done'))} chantiers achevés depuis la fondation.</p></div>`
    + (corpsGone() ? `<div class="cahier-col"><h4>Les entreprises</h4>`
    + `<div class="cahier-row"><span>Leurs chantiers</span><b>${fmt(order0.filter(p => p.btp && p.status === 'active').length)}</b></div>`
    + `<div class="cahier-row"><span>Appels d’offres ouverts</span><b>${fmt(order0.filter(p => p.tender && p.status === 'queued').length)}</b></div>`
    + `<div class="cahier-row"><span>Encore à l’État</span><b>${fmt(regieLeft().length)}</b> <small>commencés avant, ou sans preneur</small></div>`
    + `<p class="cahier-foot">${goBtn('Les marchés publics', 'works', 'Entreprises')}</p></div></div>`
    : `<div class="cahier-col"><h4>Le personnel</h4>`
    + `<div class="cahier-row"><span>Ouvriers N sur chantier</span><b>${fmtP(used.N || 0)}</b> <small>sur ${fmtP(corpsSize('N'))} du corps</small></div>`
    + `<div class="cahier-row"><span>Ouvriers Q sur chantier</span><b>${fmtP(used.Q || 0)}</b> <small>sur ${fmtP(corpsSize('Q'))} du corps</small></div>`
    + `<div class="cahier-row"><span>Techniciens</span><b>${fmt(sl0.techs)}</b> <small>chantiers menés en même temps</small></div>`
    + `<div class="cahier-row"><span>Places de chantier</span><b>${fmt(sl0.n)}</b> <small>la plus basse des limites : techniciens, budget, équipes</small></div>`
    + `<div class="cahier-row"><span>Productivité</span><b class="${efficiency('works') < 1 ? 'neg' : ''}">${fmt(Math.round(efficiency('works') * 100))} %</b></div>`
    + '</div></div>');

  // Une seule liste des chantiers publics : la file des Travaux publics (rang, raison de l'attente, priorité) et ceux en préparation
  html += '<h3>Projets</h3>';
  const order = worksOrder(), sl = worksSlots(), running = order.filter(p => p.status === 'active').length;
  // Revue de l'interface : la capacité en une ligne, sans filtre ; un lien venu d'un ministère peut encore filtrer la liste
  const flt = ui.projFilter || '';
  const fl = flt ? (projFilterOptions(list).find(([v]) => v === flt) || [])[1] : '';
  html += `<p>En cours : <b>${fmt(corpsGone() ? order0.filter(p => p.status === 'active' && (p.btp || order.includes(p))).length : running)}</b>${corpsGone() ? '' : ` / ${fmt(sl.n)}`}${fl ? ` · <small>seulement ${fl}</small> ${button('proj-unfilter', 'tout afficher', 'class="small"')}` : ''}</p>`;
  // Les chantiers prévus au programme de l'année qui vient (objectifs annuels) suivent la file, dans l'ordre du programme
  const plannedList = (planOf(planYearNow() + 1) || planOf(planYearNow()) || { order: [] }).order.map(projectById).filter(p => p && p.status === 'planned' && list.includes(p));
  const live = [...order, ...plannedList, ...list.filter(p => p.status === 'draft' || (p.status === 'planned' && !plannedList.includes(p)) || (p.status === 'active' && !order.includes(p)))].filter(p => projMatch(p, flt));
  const doneList = list.filter(p => p.status === 'done');
  if (!live.length) html += note(flt ? 'Aucun projet en cours pour ce choix.' : 'Aucun projet en cours. Choisissez-en un dans « Lancer un projet ».');
  else {
    html += '<table class="grid text works" data-limit="12"><tr><th>Rang</th><th>Projet</th><th>Porteur</th><th>Lieu</th><th>État</th><th>Avancement</th><th>ETA</th><th>Prévu</th><th>Engagé</th><th></th></tr>';
    let wait = 0;
    for (const p of live) {
      const i = order.indexOf(p);
      const spent = p.type === 'road' ? p.segments.reduce((t, x) => t + projectById(x).spent, 0) : p.spent;
      const where = p.type === 'road' ? `${cityName(p.from ? cellAt(p.from.x, p.from.y) : cellOf(portDepot()))} → ${cityName(p.dest)}` : placeLabel(cellOf(p));
      const block = p.status === 'active' && !p.working && p.blockers.length ? ' ' + blockStamp(p.blockers) : '';
      const why = p.status === 'queued' ? `démarre dès qu’une place se libère : rang n° ${fmt(++wait)}${running >= sl.n ? ` (${sl.why || 'toutes les places sont prises'})` : p.blockers && p.blockers[0] && !/file d’attente/.test(p.blockers[0]) ? ` (${p.blockers[0]})` : ''}`
        : p.status === 'planned' ? `entre dans la file le 1er janvier ${p.planYear}${plannedList.includes(p) ? `, n° ${fmt(plannedList.indexOf(p) + 1)} du programme` : ''}` : ''; // la raison de l'attente au survol
      const off = p.offProgram && p.status !== 'done' ? ' <span class="stamp flat amber">Hors programme</span>' : '';
      html += `<tr><td>${i >= 0 ? fmt(i + 1) : '—'}</td><td><a href="#" data-action="open-project" data-id="${p.id}"><b>${p.name}</b></a></td><td>${ownerName(p)}</td><td>${where}</td>`
        + `<td${why ? ` title="${esc(why)}" class="has-why"` : ''}>${block ? block.trim() : statusText(p)}${off}</td><td>${p.status === 'draft' || p.status === 'planned' ? '' : bar(p.progress)}</td><td>${p.status === 'active' ? etaText(p) : ''}</td>`
        + `<td>${fmt(projectPlan(p).total)}</td><td>${fmt(spent)}</td>`
        + `<td>${i >= 0 ? `${button('prio-up', '↑', `data-id="${p.id}" title="Monter d’un rang (Maj + clic ou Ctrl + clic : en tête de file)"${i === 0 ? 'disabled' : ''}`)} ${button('prio-down', '↓', `data-id="${p.id}" title="Descendre" ${i === order.length - 1 ? 'disabled' : ''}`)}` : ''}</td></tr>`;
    }
    html += '</table>';
  }
  html += archiveProjectsHtml(doneList);
  html += privateProjectsHtml();

  html += '<h3>Lancer un projet</h3>' + catalogHtml();
  return html + '</div>';
}

// Filtre de la liste des chantiers : par porteur (« m:ministère ») ou par direction de sites (« d:ministère:direction »)
const dirProjectMatch = (p, d) => d.sites.map(facilityTemplate).includes(p.type) || (p.type === 'expand' && p.facilityId && d.sites.includes((facilityById(p.facilityId) || {}).type));
function projMatch(p, f) {
  if (!f) return true;
  if (f.startsWith('m:')) return p.ministry === f.slice(2);
  if (f.startsWith('d:')) { const d = directionOf(f.slice(2)); return !d || dirProjectMatch(p, d); }
  return true;
}
function projFilterOptions(list) {
  const opts = [['', 'tous les chantiers']];
  for (const m of [...new Set(list.map(p => p.ministry))]) opts.push(['m:' + m, `porteur : ${bureauName(m)}`]);
  for (const m in DIRECTIONS) for (const d of DIRECTIONS[m].filter(x => x.sites)) if (list.some(p => dirProjectMatch(p, d))) opts.push([`d:${m}:${d.id}`, `direction : ${d.name}`]);
  if (ui.projFilter && !opts.some(([v]) => v === ui.projFilter)) opts.push([ui.projFilter, ui.projFilter.startsWith('m:') ? `porteur : ${bureauName(ui.projFilter.slice(2))}` : `direction : ${(directionOf(ui.projFilter.slice(2)) || {}).name || '?'}`]);
  return opts;
}

// Chantiers privés (lot 4) : les sociétés privées bâtissent elles-mêmes, hors régie ; une liste en lecture seule à côté des projets publics
function privateProjectsHtml() {
  const L = topProjects().filter(p => p.private), S = privateStats();
  const live = L.filter(p => p.status === 'active'), done = L.filter(p => p.status === 'done').sort((a, b) => b.endDay - a.endDay);
  const owner = p => (firmById(p.firmId) || {}).name || ownerName(p); // la société propriétaire
  const obj = p => p.name.replace(/ \(privé\)$/, '');
  // Revue de l'interface : le récapitulatif d'abord (qui travaille, ce qui est engagé sur 3 mois, la tendance, ce qui freine)
  const from = state.day - 91, before = state.day - 182;
  const recent = L.filter(p => (p.startDay ?? Infinity) >= from), prev = L.filter(p => p.startDay !== null && p.startDay >= before && p.startDay < from);
  const amount = xs => xs.reduce((t, p) => t + projectPlan(p).total, 0);
  const a3 = amount(recent), a0 = amount(prev);
  const workers = live.reduce((t, p) => t + Object.values(p.workers || {}).reduce((u, n) => u + n, 0), 0);
  const stops = {};
  for (const p of live) if (!p.working && p.blockers[0]) { const w = blockStamp(p.blockers).replace(/<[^>]+>/g, ''); stops[w] = (stops[w] || 0) + 1; }
  const neck = Object.entries(stops).sort((x, y) => y[1] - x[1])[0];
  const trend = !a0 && !a3 ? 'aucun chantier lancé depuis six mois' : !a0 ? 'en hausse : rien les trois mois d’avant' : a3 > a0 * 1.1 ? `en hausse (${fmt(a0)} les trois mois d’avant)` : a3 < a0 * 0.9 ? `en baisse (${fmt(a0)} les trois mois d’avant)` : `stable (${fmt(a0)} les trois mois d’avant)`;
  let html = `<h3>Chantiers privés</h3><div class="cahier"><div class="cahier-col"><h4>Les trois derniers mois</h4>`
    + `<div class="cahier-row"><span>Ouvriers sur les chantiers privés</span><b>${fmtP(workers)}</b></div>`
    + `<div class="cahier-row"><span>Chantiers lancés</span><b>${fmt(recent.length)}</b> <small>pour ${fmt(a3)} engagés</small></div>`
    + `<div class="cahier-row"><span>Tendance</span><b>${trend}</b></div>`
    + `<div class="cahier-row"><span>Ce qui freine le plus</span><b>${neck ? `${neck[0]} (${fmt(neck[1])} chantier${neck[1] > 1 ? 's' : ''})` : 'rien en ce moment'}</b></div>`
    + `<p class="cahier-foot">${fmt(S.started)} lancés depuis la fondation · ${fmt(live.length)} en cours · ${fmt(S.done)} achevés.</p></div>`;
  // Les cinq derniers achevés, et la répartition des efforts par secteur, par case ou par propriétaire
  const by = ui.privBy || 'cat';
  const key = p => by === 'cell' ? cityName(p) : by === 'owner' ? owner(p) : (PROJECT_CATS[(PROJECTS[p.type] || {}).cat] || 'autre');
  const parts = {};
  for (const p of L) { const k = key(p); parts[k] = (parts[k] || 0) + projectPlan(p).total; }
  const tot = Object.values(parts).reduce((t, v) => t + v, 0) || 1;
  html += `<div class="cahier-col"><h4>Les cinq derniers achevés</h4>`
    + (done.length ? done.slice(0, 5).map(p => `<div class="cahier-row"><span>${shortDate(p.endDay)}</span><b>${obj(p)}</b> <small>${cellName(p)} · ${owner(p)}</small></div>`).join('') : '<p class="muted">Aucun encore.</p>')
    + `<h4 style="margin-top:12px">Répartition des efforts <span class="muted" style="font-size:13px;text-transform:none;letter-spacing:0">par ${button('priv-by', 'secteur', `data-by="cat" class="small${by === 'cat' ? ' active' : ''}"`)} ${button('priv-by', 'case', `data-by="cell" class="small${by === 'cell' ? ' active' : ''}"`)} ${button('priv-by', 'propriétaire', `data-by="owner" class="small${by === 'owner' ? ' active' : ''}"`)}</span></h4>`
    + (L.length ? Object.entries(parts).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, v]) => `<div class="cahier-row"><span>${esc(String(k))}</span><b>${fmt(Math.round(v / tot * 100))} %</b> <small>${fmt(v)}</small></div>`).join('') : '<p class="muted">Aucun chantier privé encore.</p>')
    + '</div></div>';
  html += '<h4>En cours</h4>';
  if (live.length) html += '<table class="grid text works"><tr><th>Propriétaire</th><th>Objet</th><th>Lieu</th><th>Ouvriers</th><th>Avancement</th><th>État</th><th>ETA</th></tr>'
    + live.map(p => `<tr><td>${owner(p)}</td><td>${obj(p)}</td><td>${placeLabel(cellOf(p))}</td><td>${Object.entries(p.workers).filter(([, n]) => n > 0).map(([q, n]) => `${fmtP(n)} ${q}`).join(', ') || '—'}</td>`
      + `<td>${bar(p.progress)}</td><td>${p.working ? 'en cours' : p.blockers[0] ? blockStamp(p.blockers) : 'arrêté'}</td><td>${etaText(p)}</td></tr>`).join('') + '</table>';
  else html += note('Aucun chantier privé en cours.');
  return html;
}
