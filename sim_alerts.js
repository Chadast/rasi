'use strict';
// Rasi – alertes du Gouverneur : événements, alertes de la semaine et conditions (marché, logement, stocks).


// ================= Alertes du Gouverneur (v2 finale, lot 2) =================
// Un événement devient une alerte pendant quelques semaines ; les autres alertes suivent une condition vraie aujourd'hui.
// level : 0 urgent, 1 à surveiller, 2 information ; go : où agir ({ action, id, sec, sub })
function pushEvent(key, level, text, go) {
  state.events = [{ key, level, text, go, day: state.day }, ...(state.events || []).filter(e => e.key !== key)].slice(0, 60);
}
const goTo = (id, sec, sub) => ({ action: 'goto', id, sec, sub });
// La liste unique des chantiers (et la file des Travaux publics) : Chantiers › Projets
const goProjects = () => ({ action: 'goto', id: 'construction', page: 'Projets' });
// Archives : ce qui est terminé, achevé ou expiré quitte les listes « en cours »
function archive(kind, item, outcome) {
  state.archive = state.archive || {};
  const list = state.archive[kind] = state.archive[kind] || [];
  list.unshift({ ...JSON.parse(JSON.stringify(item)), archivedDay: state.day, outcome });
  if (list.length > 60) list.length = 60;
}
// Suivis hebdomadaires des alertes : quai saturé, solde courant négatif plusieurs mois
function alertsWeek() {
  // Échanges de la semaine (valeur des exportations et des importations) et usage des quais : 4 dernières semaines
  { const ex = state.ext || { in: {}, out: {} }, now = { exp: ex.in.exports || 0, imp: ex.out.imports || 0 }, prev = state.extPrev || now;
    state.tradeWeeks = [{ exp: now.exp - prev.exp, imp: now.imp - prev.imp }, ...(state.tradeWeeks || [])].slice(0, 4);
    state.extPrev = now;
    let used = 0, cap = 0;
    for (const P of allPorts()) { cap += quayCapacity(P) || 0; used += (P.lastUnloadedT || 0) + ((state.quayLoaded || {})[P.depotId] || 0); }
    state.quayWeeks = [{ used, cap }, ...(state.quayWeeks || [])].slice(0, 4); }
  // Historique des stocks de chaque entrepôt (tendance sur 4 semaines)
  for (const d of warehouses()) d.hist = [{ ...d.stock }, ...(d.hist || [])].slice(0, 5);
  for (const P of allPorts()) {
    const cap = quayCapacity(P) || 1, used = (P.lastUnloadedT || 0) + ((state.quayLoaded || {})[P.depotId] || 0);
    P.quayUse = used / cap;
    P.satWeeks = P.quayUse > ALERTS.quayFill ? (P.satWeeks || 0) + 1 : 0;
  }
  const m = gameDate().getUTCMonth();
  if (state.alertMonth !== m) {
    state.alertMonth = m;
    ledgerMonth();
    foreignMonth();
    state.negMonths = currentBalance() < 0 ? (state.negMonths || 0) + 1 : 0;
  }
}
// Consommation hebdomadaire d'un bien dans le pays (moyenne des 4 dernières semaines) : ateliers, État, ménages, logement, export
function weeklyUse(g) {
  const h = state.goodsHist || [];
  if (!h.length) return 0;
  return h.reduce((t, w) => { const x = w[g] || {}; return t + (x.inputs || 0) + (x.state || 0) + (x.households || 0) + (x.housing || 0) + (x.export || 0); }, 0) / h.length;
}
// Propriétaire du stock d'un bien : part des producteurs (exportable) et de la Société nationale (non exportable)
function stockOwners(g) {
  const prod = sellersOf(g).reduce((t, e) => t + Math.max(0, (e.unsold || {})[g] || 0), 0), snd = Math.max(0, (state.snd.stock || {})[g] || 0);
  const tot = prod + snd;
  return { prod, snd, prodShare: tot > 0 ? prod / tot : 0 };
}
// Besoin hebdomadaire d'un intrant pour un site (à l'effectif voulu)
function siteInputWeek(f, g) {
  const def = FACILITIES[f.type], per = inputsOf(def, f)[g] || 0;
  return per * siteOutputMonth(def, f.wanted || def.start) / WEEKS_PER_MONTH;
}
// Une ligne par cause (BV4-2) : les alertes qui se répètent portent un groupe { id, noun, name } ; à deux ou plus, elles se fondent en une
// ligne « N <noun> : noms », qui mène à la même page ; seule, une alerte garde son texte.
const EVENT_GROUPS = { friche: 'nouvelles friches (faillites)', mexit: 'commerçants sortis de la course', plandrop: 'chantiers du programme qui ne peuvent pas démarrer', expimp: 'chantiers d’expansion impossibles' };
const capital = t => t.charAt(0).toUpperCase() + t.slice(1);
function groupAlerts(A) {
  const out = [], groups = {};
  for (const a of A) { if (a.grp) (groups[a.grp.id] = groups[a.grp.id] || []).push(a); else out.push(a); }
  for (const id in groups) {
    const xs = groups[id];
    if (xs.length === 1) { out.push(xs[0]); continue; }
    const names = xs.map(a => a.grp.name).filter(Boolean), more = names.length > 4 ? '…' : '';
    out.push({ key: id, level: Math.min(...xs.map(a => a.level)), text: `${fmt(xs.length)} ${xs[0].grp.noun}${names.length ? ' : ' + names.slice(0, 4).join(', ') + more : ''}.`, go: xs[0].go });
  }
  return out;
}
// Le nom d'un chantier dans une alerte : celui d'un district porte le nom du district
const projectLabel = p => p.district ? `${(districtById(p.district) || { name: 'District' }).name} : ${p.name}` : p.name;
// Les chantiers actifs et arrêtés : une ligne par bien qui manque (avec la chaîne du bien), une par autre cause
function blockedWorksAlerts(add) {
  const mat = {}, other = {};
  for (const p of state.projects) {
    if (p.type === 'road' || p.status !== 'active' || p.working || p.hold || !p.blockMat) continue; // sans blockMat : partie chargée, la prochaine semaine le dira
    const goods = [...new Set((p.blockMat || []).map(x => x.good))];
    for (const g of goods) (mat[g] = mat[g] || []).push(p);
    const rest = p.blockers.filter(b => !b.startsWith('manque ')).map(b => b.split(' : ')[0].split(' (')[0]);
    if (!goods.length && !rest.length) rest.push('cause inconnue');
    for (const c of new Set(rest)) (other[c] = other[c] || []).push(p);
  }
  for (const g in mat) {
    const ps = mat[g], ch = ps.map(p => materialChain(g, depotById(p.depotId), p)), at = st => ch.filter(c => c.stage === st);
    const w = materialWhere(g, null), parts = [];
    if (at('none').length) parts.push(at('none').every(c => c.full) ? 'entrepôt ou stock du site plein : pas de place pour recevoir ce bien' : 'ni dans le pays ni commandé : il faut commander');
    if (at('country').length) parts.push(`${cargo(g, w.port)} dans le pays, mais pas acheminé (${[...new Set(at('country').map(c => c.why))].slice(0, 2).join(' ; ')})`);
    if (at('sea').length && w.sea >= 0.5) parts.push(w.seaDay == null ? `${cargo(g, w.sea)} en mer, au mouillage` : `${cargo(g, w.sea)} en mer, arrivée prévue le ${shortDate(w.seaDay)}`);
    const rd = at('road').map(c => c.w.roadDay).filter(x => x != null);
    if (rd.length) parts.push(`en route, arrivée dans ${fmt(Math.max(1, Math.min(...rd) - state.day))} jour${Math.min(...rd) - state.day >= 2 ? 's' : ''}`);
    const act = at('none').length + at('country').length > 0;
    add('blockmat:' + g, act ? 0 : 2, `${capital(GOODS[g].name)} : ${fmt(ps.length)} chantier${ps.length > 1 ? 's attendent' : ' attend'} ; ${parts.join(' ; ')}${act ? '' : ' (rien à faire)'}.`, goProjects());
  }
  for (const c in other) {
    const ps = other[c];
    add('blockc:' + c, 0, `${fmt(ps.length)} chantier${ps.length > 1 ? 's bloqués' : ' bloqué'} : ${c} (${ps.slice(0, 3).map(projectLabel).join(', ')}${ps.length > 3 ? '…' : ''}).`, goProjects());
  }
}
// Un transport bloqué est-il déjà « en route » ? Source à sec mais le bien est en mer, en chemin vers elle ou produit sur place
function arrivalExpected(o) {
  const from = depotById(o.from);
  return state.ships.some(s => s.good === o.good && s.status !== 'done') || state.inTransit.some(t => t.to === o.from && t.good === o.good)
    || state.facilities.some(f => !f.ruin && f.depotId === from.id && siteGoods(f).includes(o.good)) || localOutput(o.good) > 0;
}
function computeAlerts() {
  const A = [], add = (key, level, text, go, grp) => A.push({ key, level, text, go, grp });
  const fin = goTo('finance'), works = goProjects();
  // Événements récents (prospection, recherche, friches…)
  for (const e of state.events || []) if (state.day - e.day <= ALERTS.eventWeeks * 7) add(e.key, e.level, e.text, e.go, EVENT_GROUPS[e.key.split(':')[0]] && { id: 'ev:' + e.key.split(':')[0], noun: EVENT_GROUPS[e.key.split(':')[0]] });
  // Défense (lot R13a) : un besoin sans agents autorisés, ligne au ministère qui l'exprime
  { const v = state.defense && state.defense.view, un = v ? v.needs.filter(n => !n.auth) : [];
    if (un.length) {
      const dgo = founded('defense') ? goTo('defense', 'Secrétariat général', 'Parapheur') : goTo('interior');
      add('defense:uncovered', un.some(n => n.wait >= DEFENSE.raiseWeeks) ? 0 : 1, `Défense : ${fmt(un.length)} besoin${un.length > 1 ? 's' : ''} non couvert${un.length > 1 ? 's' : ''} (plafond d’effectifs atteint) : ${un.slice(0, 3).map(n => n.label).join(', ')}${un.length > 3 ? '…' : ''} (${bureauName(DEFENSE.corps[un[0].corps].ministry)})`, dgo);
    } }
  // Robinet annuel des entreprises publiques (Finances) : ce que le Trésor leur verse (subventions des dossiers, compléments de chantiers)
  { const E = entCapState(), cap = E.cap || entCapAmount(), go = goTo('finance', 'Budget', ENT_CAP_PAGE);
    if (cap > 0 && E.spent >= cap) add('entcap', 0, `Budget des entreprises publiques dépensé (${fmt(E.spent)} versés sur ${fmt(cap)}) : plus de subvention jusqu’au 1er janvier ${E.year + 1} ; à court de caisse, les ouvriers d’une entreprise passent au chômage technique.`, go);
    else if (cap > 0 && E.spent >= cap * ENT_CAP.warnShare) add('entcap', 1, `Budget des entreprises publiques : ${fmt(E.spent / cap * 100)} % du plafond de l’année déjà versés (${fmt(E.spent)} sur ${fmt(cap)}).`, go); }
  // Lot R8 : la réserve stratégique débloque (rupture ou famine) : alerte Urgent, avec un lien vers sa page
  for (const [g, r] of Object.entries(state.reserve ? state.reserve.goods : {})) if (r.lastRel > 0 && state.day <= r.relUntil) add('reserve:' + g, 0, `Réserve débloquée : ${GOODS[g].name.toLowerCase()}, ${r.relWhy} (${qtyLabel(g, r.lastRel)} cette semaine, ${qtyLabel(g, r.qty)} en stock).`, goTo('commerce', 'Stocks de l’État', 'Réserve stratégique'));
  // Recherche bloquée
  for (const p of (state.research && state.research.programs) || []) if (p.paused) add('rpause:' + p.tech, 1, `Recherche bloquée : « ${TECHS[p.tech].name} » (${p.paused}).`, goTo('research', 'Arbres'), { id: 'rpause', noun: 'recherches bloquées', name: TECHS[p.tech].name });
  // Chaînes de production : pénurie imminente d'un intrant (sites et chantiers)
  for (const f of state.facilities) {
    if (f.ruin || !Object.keys(inputsOf(FACILITIES[f.type], f)).length) continue;
    for (const g of Object.keys(inputsOf(FACILITIES[f.type], f))) {
      const need = siteInputWeek(f, g);
      if (need <= 1e-6) continue;
      const have = physicalStock(g), weeks = have / need;
      if (weeks < ALERTS.shortageWeeks) add(`short:${f.id}:${g}`, weeks < 0.5 ? 0 : 1, `Pénurie imminente : ${GOODS[g].name.toLowerCase()} pour ${facilityName(f)} (${fmt(weeks)} semaine${weeks >= 2 ? 's' : ''} de besoin en stock).`, goTo('transport', 'Entrepôts'), { id: 'short:' + g, noun: `sites en pénurie imminente de ${GOODS[g].name.toLowerCase()}`, name: facilityName(f) });
    }
  }
  for (const p of state.projects) {
    if (p.status !== 'active' || p.type === 'road') continue;
    const weeks = Math.max(1, projectPlan(p).minWeeks || 1);
    for (const m in p.materials) {
      const left = p.materials[m] - (p.consumed[m] || 0);
      if (left <= 1e-6) continue;
      const pace = p.materials[m] / weeks, have = physicalStock(m);
      if (have < left && have < pace * ALERTS.shortageWeeks) add(`pshort:${p.id}:${m}`, 1, `Pénurie imminente : ${GOODS[m].name.toLowerCase()} pour le chantier « ${p.name} » (${fmt(have / pace)} semaine${have / pace >= 2 ? 's' : ''} de besoin en stock).`, { action: 'open-project', id: p.id }, { id: 'pshort:' + m, noun: `chantiers en pénurie imminente de ${GOODS[m].name.toLowerCase()}`, name: p.name });
    }
  }
  // Accumulation en entrepôt
  for (const d of warehouses()) {
    const fill = stockTons(d) / (capacityOf(d) || 1);
    if (fill > ALERTS.pileFill) add('pile:' + d.id, 1, `Entrepôt ${d.name} plein à ${fmt(fill * 100)} %.`, goTo('transport', 'Entrepôts'), { id: 'pile', noun: 'entrepôts presque pleins', name: d.name });
    for (const g in d.stock) {
      const q = d.stock[g] || 0;
      if (q < 1 || GOODS[g].well || GOODS[g].fleet || GOODS[g].migrants) continue;
      const use = weeklyUse(g);
      if (use > 0 && q > use * ALERTS.pileWeeks) add(`pileg:${d.id}:${g}`, 2, `Accumulation à ${d.name} : ${cargo(g, q)}, plus de ${fmt(ALERTS.pileWeeks)} semaines de consommation.`, goTo('transport', 'Entrepôts'), { id: 'pileg', noun: 'accumulations de stock en entrepôt', name: `${d.name} (${GOODS[g].name.toLowerCase()})` });
    }
  }
  // Excédent invendu chez un producteur
  for (const t in state.enterprises) {
    const e = state.enterprises[t], g = FACILITIES[t] && FACILITIES[t].output;
    if (!g) continue;
    const prod = state.facilities.filter(f => f.type === t && !f.firm && !f.ruin).reduce((s, f) => s + siteOutputMonth(FACILITIES[t], f.wanted || FACILITIES[t].start), 0);
    const u = Math.max(0, (e.unsold || {})[g] || 0);
    if (prod > 0 && u > prod * ALERTS.unsoldMonths) add('unsold:' + t, 1, `Excédent invendu : ${ENTERPRISES[t].name} garde ${cargo(g, u)} (plus d’un mois de production).`, goTo('commerce', 'Marché intérieur'), { id: 'unsold', noun: 'producteurs avec un excédent invendu', name: ENTERPRISES[t].name });
  }
  // Contrats : livraison du mois en retard
  const dom = gameDate().getUTCDate();
  if (dom >= ALERTS.lateFromDay) for (const c of state.contracts) {
    const req = requiredVolume(c);
    if (!req) continue;
    const due = req * dom / 30.44;
    if ((c.monthDelivered || 0) < due * ALERTS.lateShare) add('late:' + c.id, 0, `Livraison en retard pour ${MARKETS[c.partner].name} : ${cargo(c.good, c.monthDelivered || 0)} expédiés sur ${fmt(due)} exigés à ce jour${c.reason ? ` (${c.reason})` : ''}.`, goTo('commerce', 'Contrats'), { id: 'late', noun: 'livraisons en retard', name: MARKETS[c.partner].name });
  }
  // Contrats en danger : ce qui reste à livrer ce mois dépasse les invendus des producteurs et leur production d'ici la fin du mois
  { const owe = {}, weeksLeft = Math.max(0, (30.44 - dom) / 7);
    for (const c of state.contracts) { const left = requiredVolume(c) - (c.monthDelivered || 0); if (left > 0.5) (owe[c.good] = owe[c.good] || []).push([c, left]); }
    for (const g in owe) {
      const left = owe[g].reduce((t, [, l]) => t + l, 0), can = stockOwners(g).prod + localOutput(g) * weeksLeft;
      if (can >= left) continue;
      for (const [c, l] of owe[g]) if (!A.some(a => a.key === 'late:' + c.id))
        add('risk:' + c.id, 1, `Contrat en danger : ${MARKETS[c.partner].name} attend encore ${cargo(g, l)} ce mois-ci ; le pays n’en aura que ${cargo(g, can)} (invendus des producteurs et production d’ici la fin du mois${owe[g].length > 1 ? ', pour tous les contrats de ce bien' : ''}). Pénalité si le volume manque.`, goTo('commerce', 'Contrats'), { id: 'risk', noun: 'contrats en danger', name: MARKETS[c.partner].name });
    }
  }
  // Délégations venues pour un renouvellement : « À surveiller », puis « Urgent » le dernier mois avant le terme
  for (const o of state.offers.filter(x => x.renewal)) {
    const left = o.expiresDay - state.day, urgent = left <= RENEWAL.urgentMonths * 30.44;
    add('renew:' + o.id, urgent ? 0 : 1, `${urgent ? 'Sans réponse, l’engagement prend fin le ' + shortDate(o.expiresDay) + ' : ' : 'Délégation de ' + MARKETS[o.country].name + ' : '}${offerText(o)} ; répondre avant le ${shortDate(o.expiresDay)}${o.pending ? ' (contre-proposition en attente de réponse)' : ''}.`, goTo('foreign', 'Offres'));
  }
  for (const o of state.offers) if (o.expiresDay - state.day < ALERTS.offerWeeks * 7 && !o.pending && !o.renewal)
    add('offer:' + o.id, 1, `Offre de ${MARKETS[o.country].name} : expire le ${shortDate(o.expiresDay)} (${offerText(o)}).`, goTo('foreign', 'Offres'), { id: 'offer', noun: 'offres qui expirent bientôt', name: MARKETS[o.country].name });
  for (const k in state.relations) if (state.relations[k] < ALERTS.relationBelow) add('rel:' + k, 1, `Relation avec ${MARKETS[k].name} à ${fmt(state.relations[k])} : ses offres se resserrent.`, goTo('foreign', 'Relations par pays'), { id: 'rel', noun: 'relations qui se dégradent', name: `${MARKETS[k].name} (${fmt(state.relations[k])})` });
  // Port : quai saturé
  for (const P of allPorts()) if ((P.satWeeks || 0) >= ALERTS.quayWeeks) add('quay:' + P.depotId, 1, `Quai saturé à ${depotById(P.depotId).name} : ${fmt((P.quayUse || 0) * 100)} % de la capacité, ${fmt(P.satWeeks)} semaines de suite (déchargements et chargements).`, goTo('transport', 'Ports et navires'));
  // Chantiers
  const held = heldProjects().filter(p => p.hold.kind !== 'pause');
  if (held.length) add('hold', 0, `${fmt(held.length)} chantier${held.length > 1 ? 's' : ''} suspendu${held.length > 1 ? 's' : ''} faute de fonds (${[...new Set(held.map(p => p.hold.cause))].join(', ')}) : ${held.map(p => p.name).join(', ')}.`, goTo('finance', 'Secrétariat général', 'Résumé'));
  blockedWorksAlerts(add);
  for (const p of state.projects) if (p.camp && p.camp.status === 'pending') add('camp:' + p.id, 1, `${p.name} : décider du sort du camp (démonter ou laisser).`, { action: 'open-project', id: p.id }, { id: 'camp', noun: 'camps de chantier à trancher', name: p.name });
  const queued = worksOrder().filter(p => p.status === 'queued'), sl = worksSlots();
  if (queued.length && sl.why) add('queue', 1, `${fmt(queued.length)} chantier${queued.length > 1 ? 's' : ''} en attente (${sl.why}).`, works);
  // Transports bloqués : un transport qui attend une marchandise en mer, en chemin ou produite sur place n'est pas une alerte
  for (const o of state.transports) {
    if (!o.blocked || o.project) continue;
    const empty = o.blocked.startsWith('stock vide');
    if (empty && arrivalExpected(o)) continue;
    const kind = empty ? 'empty' : /charrette/.test(o.blocked) ? 'carts' : 'other';
    if (kind === 'carts') continue; // marché du transport : le manque de charrettes se lit en livraisons en retard (ci-dessous)
    add('tr:' + o.id, 1, `Transport vers ${depotById(o.to).name} bloqué : ${o.blocked}.`, goTo('transport', 'Transport'),
      { id: 'tr:' + kind, noun: { empty: 'transports dont la source est à sec, sans arrivage en vue', carts: 'transports arrêtés faute de charrettes libres', other: 'transports bloqués' }[kind], name: depotById(o.to).name });
  }
  // Livraisons en retard faute de transport (12 décembre 2026) : une ligne par entrepôt d'arrivée, avec les charrettes en mer
  { const late = new Map();
    for (const o of state.transports) if ((o.lateWeeks || 0) > TRANSPORT_MARKET.franchiseWeeks) { const x = late.get(o.to) || { n: 0, t: 0, c: 0, p: 0 }; x.n++; x.t += o.qty * GOODS[o.good].tons; if (o.contract) x.c++; if (o.project) x.p++; late.set(o.to, x); }
    const sea = state.ships.filter(x => x.good === 'cart' && x.owner === 'snt' && x.status !== 'done'), seaN = sea.reduce((t, x) => t + x.qty, 0);
    const seaTxt = seaN ? ` ; ${fmt(seaN)} charrettes en mer, la première le ${shortDate(Math.min(...sea.map(x => x.arriveDay || state.day)))}` : ' ; aucune charrette commandée';
    for (const [k, x] of late) { const d = depotById(k); if (!d) continue;
      add('late:' + k, 1, `${fmt(x.n)} livraison${x.n > 1 ? 's' : ''} en retard faute de transport vers ${d.name} : ${fmt(x.t)} t${x.c ? `, dont ${fmt(x.c)} sous contrat` : ''}${x.p ? `, ${fmt(x.p)} pour des chantiers` : ''}${seaTxt}.`, goTo('transport', 'Transport'),
        { id: 'late', noun: 'entrepôts où des livraisons attendent faute de transport', name: `${d.name} (${fmt(x.t)} t)` }); } }
  for (const [g, e] of Object.entries(state.importBlocked || {})) add('imp:' + g, 1, `Importation ${ofGood(g)} bloquée (${e.toLowerCase().replace(/.$/, '')}).`, goTo('commerce', 'Importations'));
  // Économie
  for (const x of state.firms) if (!x.closed && (x.lossMonths || 0) >= ALERTS.lossMonths) add('loss:' + x.id, 1, `${x.name} : ${fmt(x.lossMonths)} mois de pertes d’affilée (faillite à ${fmt(PRIVATE.bankruptMonths)}).`, goTo('economy', 'Secteur privé'), { id: 'loss', noun: `sociétés en pertes d’affilée (faillite à ${fmt(PRIVATE.bankruptMonths)} mois)`, name: `${x.name} (${fmt(x.lossMonths)})` });
  for (const f of friches()) {
    const left = FRICHE.decayMonths - (state.day - f.ruin.since) / 30.44;
    if (left < ALERTS.fricheRuinMonths) add('ruin:' + f.id, 1, `Friche de ${f.ruin.firmName} en ${cellName(f)} : en ruine dans ${fmt(Math.max(0, left))} mois sans repreneur.`, goTo('holdings', 'Friches'), { id: 'ruin', noun: 'friches bientôt en ruine sans repreneur', name: `${f.ruin.firmName} (${fmt(Math.max(0, left))} mois)` });
  }
  // Pêche : bancs surpêchés (À surveiller) ou effondrés (Urgent)
  for (const c of state.cells) {
    if (!c.fish) continue;
    const st = fishStatus(c), F = c.fish;
    if (!st || st === 'healthy') continue;
    add('fish:' + c.x + ',' + c.y, st === 'collapsed' ? 0 : 1, `Banc de poisson de ${cellName(c)} ${FISHING.statusNames[st]} : ${fmt(F.stock)} t sur ${fmt(F.K)} (la pêche rend ${fmt(fishYield(c) * 100)} %), prise du mois ${fmt(F.catchMonth || 0)} t pour ${fmt(fishMsyMonth(c))} t soutenables.`, goTo('agriculture', 'Pêcheries'), { id: 'fish', noun: 'bancs de poisson surpêchés ou effondrés', name: cellName(c) });
  }
  // Finances
  const spend = monthlyExpenses();
  if (spend > 0 && state.treasury < spend * ALERTS.cashMonths) add('cash', 0, `Trésorerie : ${fmt(Math.max(0, state.treasury))}, moins de ${fmt(ALERTS.cashMonths)} mois de dépenses courantes (${fmt(spend)} par mois).`, fin);
  if ((state.negMonths || 0) >= ALERTS.negativeMonths) add('neg', 0, `Solde courant négatif ${fmt(state.negMonths)} mois de suite (${fmtSigned(currentBalance())} par mois).`, fin);
  for (const id in MINISTRY_OPEX) {
    if (!ministryShown(id) && !MINISTRY_HQ.hosts[id]) continue;
    if (loyaltyOf(id) < LOYALTY.warnBelow) add('loyal:' + id, 1, `Le ministre ${duMinistere(id)} ne vous fait presque plus confiance${trustWhy(id) ? ` : ${trustWhy(id)}` : ''}.`, goTo(id), { id: 'loyal', noun: 'ministres prêts à partir', name: bureauName(id) });
    if (opexNeed(id) && funded(id) < BUDGET.underfundedBelow) add('fund:' + id, 1, `Ministère ${bureauName(id)} sous-financé (${fmt(funded(id) * 100)} %).`, goTo('finance', 'Budget'), { id: 'fund', noun: 'ministères sous-financés', name: `${bureauName(id)} (${fmt(funded(id) * 100)} %)` });
  }
  { const n = visibleDossiers(null).length + (state.licenses || []).filter(l => l.status === 'pending').length;
    if (n) add('requests', 0, `${fmtP(n)} demande${n > 1 ? 's' : ''} des ministères attend${n > 1 ? 'ent' : ''} votre décision (dossiers, concessions, licences).`, { action: 'goto', id: 'governor', page: 'Demandes des ministères' }); }
  { const n = (state.recs || []).filter(r => r.status === 'new').length;
    if (n) add('recs', 2, `${fmtP(n)} recommandation${n > 1 ? 's' : ''} des ministres à lire.`, { action: 'goto', id: 'governor', page: 'Recommandations des ministres' }); }
  if (waitingDossiers().length) add('wdos', 2, `${fmt(waitingDossiers().length)} dossier(s) en attente de financement : ils reviendront quand la dépense sera payable.`, fin);
  if (!foundationDone('outpost') && mandateYear() >= 4) add('outpost', 1, `Commission : l’avant-poste nord doit être opérationnel avant le ${mandateDeadline(5)}.`, goTo('construction'));
  // Population
  const hs = state.hh;
  if (hs && hs.coverage < HEALTH.famineBelow) add('famine', 0, `Famine : couverture alimentaire à ${fmt(hs.coverage * 100)} % (seuil ${fmt(HEALTH.famineBelow * 100)} %).`, goTo('economy', 'Comptes de la nation', PRICE_INDEX_PAGE));
  for (const a of housingAlerts()) add(a.key, a.level, a.text, a.go, a.grp);
  for (const a of marketAlerts()) add(a.key, a.level, a.text, a.go, a.grp);
  for (const a of districtAlerts()) add(a.key, a.level, a.text, a.go, a.grp);
  // Prix et salaires : inflation sur un an, prix intérieurs qui baissent
  { const inf = inflationYear();
    if (inf !== null && inf > HOUSEHOLDS.inflationAlert) add('inflation', 1, `Inflation : l’indice des prix a pris ${fmtSigned(inf * 100)} % en un an (seuil ${fmt(HOUSEHOLDS.inflationAlert * 100)} %). Les salaires n’en suivent que la moitié, au plus +${fmt(HOUSEHOLDS.wageIndexCap * 100)} % par an.`, goTo('economy', 'Comptes de la nation', 'Salaires et prix'));
    for (const a of priceDropAlerts()) add(a.key, 2, a.text, goTo('commerce', 'Marché intérieur', 'Prix'), { id: 'pdrop', noun: 'prix intérieurs en forte baisse', name: GOODS[a.key.split(':')[1]].name }); }
  const mute = state.alertMute || {};
  return groupAlerts(A.filter(a => !(mute[a.key] > state.day))).filter(a => !(mute[a.key] > state.day)).sort((a, b) => a.level - b.level);
}
// Logement : un bourg plein à 90 % (le détail par bourg vient avec le modèle de l'espace)
function housingAlerts() {
  const out = [];
  for (const c of state.cells) {
    if (!(isCapital(c) || townsAt(c).length)) continue;
    const lots = lotsAt(c);
    if (lots > 0 && c.pop >= lots * ALERTS.housingFull) out.push({ key: 'housing:' + c.x + ':' + c.y, level: 1, text: `Logements de ${isCapital(c) ? 'la capitale' : townsAt(c)[0].name} pleins à ${fmt(c.pop / lots * 100)} % (${fmtP(c.pop)} habitants pour ${fmt(lots)} lots) : il faut un nouveau bourg (${fmt(freeHa(c))} ha libres sur la case).`, go: goTo('construction'), grp: { id: 'housing', noun: 'bourgs aux logements pleins (nouveau bourg à bâtir)', name: `${isCapital(c) ? 'la capitale' : townsAt(c)[0].name} (${fmt(c.pop / lots * 100)} %)` } });
  }
  return out;
}
// Marchés et commerçants (lot 6)
function marketAlerts() {
  const out = [];
  for (const m of Object.values(state.markets || {})) {
    // Une file qui attend dans une zone pleine : il faut l'extension de cette zone (10 boutiques ou 2 dépôts)
    for (const [q, used, total, zone, ext] of [[m.shopQueue || [], placesUsedShops(m), m.shops || 0, 'boutiques', 'Extension de marché (10 boutiques)'], [m.depotQueue || [], placesUsedDepots(m), m.depots || 0, 'dépôts', 'Extension de marché (2 dépôts)']])
      if (q.length && used >= total && !districtOf(marketCell(m))) out.push({ key: 'mfull:' + zone + ':' + m.key, level: 1, text: `${marketName(m)} : zone des ${zone} pleine, ${fmt(q.length)} candidat${q.length > 1 ? 's' : ''} en file d’attente (bâtir « ${ext} »).`, go: goTo('construction'), grp: { id: 'mfull:' + zone, noun: `zones de ${zone} pleines, avec des candidats en file`, name: marketName(m) } });
    if (!merchantsAt(m).length && (marketCell(m).pop || 0) > 0) out.push({ key: 'mnone:' + m.key, level: 1, text: `${marketName(m)} sans commerçant${placesTotal(m) ? '' : ' ni place aménagée'} : les ménages n’y achètent rien tant qu’un commerçant ne s’y installe pas.`, go: goTo('commerce', 'Marché intérieur'), grp: { id: 'mnone', noun: 'marchés sans commerçant', name: marketName(m) } });
  }
  return out;
}
