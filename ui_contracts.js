'use strict';
// Rasi – interface : contrats entre États en cartes, suivi, synthèses des transports et du commerce.

// ---------- Contrats entre États, en cartes (Commerce › Contrats) ----------
// Une carte courte par engagement, toutes de la même taille : qui, quoi, où en est le mois (barre), les dernières semaines
// (bâtons), ce qui bloque. Un clic l'ouvre en grand, sur fond flou, avec tout le détail (et « Résilier » pour une livraison).
const contractBadge = st => `<span class="stamp${st === 'late' || st === 'default' ? '' : st === 'notice' ? ' amber' : ' blue'}">${CONTRACT_STATES[st]}</span>`;
// Clé d'une carte : genre et identifiant (livraison c12, achat sbahari|tools, accord a7, prêt l3)
const contractKey = x => x.kind === 'Livraison' ? 'c' + x.raw.id : x.kind === 'Achat' ? 's' + x.key : x.kind === 'Accord commercial' ? 'a' + x.raw.id : 'l' + x.raw.id;
// Barre d'avancement : fait sur total, avec un trait à ce qui est dû à ce jour (rouge si l'on est en dessous)
function contractMeter(done, total, label, due = 0) {
  const f = v => total > 0 ? clamp(v / total * 100, 0, 100) : 0;
  return `<div class="cmeter${due > 0 && done + 1e-9 < due ? ' behind' : ''}"><span style="width:${f(done)}%"></span>`
    + `${due > 0 && due < total ? `<i style="left:${f(due)}%" title="dû à ce jour"></i>` : ''}<b>${label}</b></div>`;
}
// Les dernières semaines en bâtons (la plus ancienne à gauche), le rythme d'une semaine en pointillé
function contractWeekBars(weeks, g, target) {
  if (!weeks.length) return '<p><small>Aucune expédition encore.</small></p>';
  const top = Math.max(target, ...weeks.map(w => w.qty)) || 1;
  return `<div class="cweeks"><div class="cw-bars">${weeks.map(w => `<span style="height:${Math.max(2, w.qty / top * 100)}%" title="${shortDate(w.day)} : ${cargo(g, w.qty)}"></span>`).join('')}`
    + `${target > 0 ? `<i style="bottom:${target / top * 100}%" title="rythme d’une semaine : ${cargo(g, target)}"></i>` : ''}</div>`
    + `<div class="cw-days">${weeks.map(w => `<small>${shortDate(w.day).replace(/\s\d{4}$/, '')}</small>`).join('')}</div></div>`;
}
const cLabel = t => `<p class="clabel">${t}</p>`;
// Phase d'une livraison en deux mots
function contractPhaseShort(c) {
  const s = contractStart(c), ramp = s + Math.round(DIPLOMACY.rampMonths * 30.44);
  return state.day < s ? 'préavis' : state.day < ramp ? `montée à ${fmt(DIPLOMACY.rampShare * 100)} %` : 'plein volume';
}
// Livraison (contrat ferme d'export)
function contractPartsDelivery(x) {
  const c = x.raw, g = c.good, req = requiredVolume(c), dom = gameDate().getUTCDate(), due = req * Math.min(1, dom / 30.44), sent = c.monthDelivered || 0;
  const left = Math.max(0, req - sent), weeks = (c.weeks || []).slice(0, 5).reverse();
  const head = `<b>${MARKETS[c.partner].name} · ${GOODS[g].name}</b> ${contractBadge(x.state)}<br><small>Livraison${c.exclusive ? ' · exclusivité' : ''}${c.guaranteeLoan ? ' · garantie d’un prêt' : ''} · ${contractPhaseShort(c)}<br>Rasi livre ${cargo(g, c.monthly)} par mois à ${fmt(c.price)} l’unité, jusqu’au ${x.endText}</small>`;
  let short = '';
  if (!req) short += `<p>Rien n’est exigé avant le ${shortDate(contractStart(c))}, puis ${fmt(DIPLOMACY.rampShare * 100)} % du volume pendant ${fmt(DIPLOMACY.rampMonths)} mois.</p>`;
  else short += cLabel('Ce mois') + contractMeter(sent, req, `${fmt(sent)} / ${cargo(g, req)}`, due)
    + `<p><small>${cargo(g, due)} dus à ce jour${left > 0.5 ? ` · reste ${cargo(g, left)}` : ' · mois livré'}</small></p>`;
  short += cLabel('Dernières semaines') + contractWeekBars(weeks, g, (req || c.monthly) / WEEKS_PER_MONTH);
  if (left > 0.5 && c.reason) short += `<p><span class="stamp">Bloqué</span> <small class="warn">${c.reason}</small></p>`;
  let detail = '<table>';
  detail += row('Phase', contractPhase(c));
  detail += row('Expéditions par semaine', weeks.length ? weeks.map(w => `${shortDate(w.day)} : ${cargo(g, w.qty)}`).join(' · ') : 'aucune encore');
  if (!c.lastShort || c.lastShort.reason !== c.reason || left <= 0.5) detail += row('Dernier manque', c.lastShort ? `<span class="warn">${c.lastShort.reason}</span> <small>(semaine du ${shortDate(c.lastShort.day)})</small>` : 'aucun');
  detail += row('Acheminement', `<small>${contractTrack(c)}</small>`);
  detail += row('Renégociation', `<small>${x.renegotiation}</small>`);
  detail += row('Pour honorer', `<small>${needsText(g, c.monthly)}</small>`);
  detail += '</table>' + note(`Partent à l’export les biens que la centrale d’export a achetés à la bourse.`);
  return { head, short, detail, foot: button('end-contract', 'Résilier', `data-id="${c.id}" class="small"`) };
}
// Achat (fournisseur trouvé par une mission) : une cargaison par mois, commandée par la Société nationale
function contractPartsSupplier(x) {
  const s = x.raw, g = x.good, hist = s.delayHist || [], reg = supplierRegularity(s);
  const head = `<b>${MARKETS[x.partner].name} · ${GOODS[g].name}</b> ${contractBadge(x.state)}<br><small>Achat${s.exclusive ? ' · exclusivité' : ''} · Rasi achète ${cargo(g, s.monthly || 0)} par mois à ${fmt(s.factor * GOODS[g].importPrice)}, jusqu’au ${x.endText}</small>`;
  const ships = state.ships.filter(sh => sh.supplierKey === x.key);
  const shipText = sh => sh.status === 'order' ? `${sh.name} : commande en cours` : sh.status === 'sea' ? `${sh.name} en route, arrivée prévue le ${shortDate(sh.arriveDay)}`
    : `<span class="${state.day - sh.arriveDay > RENEWAL.supplierDelayOkDays ? 'warn' : ''}">${sh.name} au mouillage, ${cargo(g, sh.qty)} à décharger (${fmt(Math.max(0, state.day - sh.arriveDay))} jours depuis l’arrivée prévue)</span>`;
  let short = cLabel('Cargaison du mois') + `<p><small>${ships.length ? ships.map(shipText).join('<br>') : 'aucune en route'}</small></p>`;
  short += cLabel('Déchargées à l’heure') + (hist.length ? contractMeter(reg, 1, `${fmt(reg * 100)} % des ${fmt(hist.length)} dernières`) : '<p><small>aucune cargaison déchargée pour l’instant</small></p>');
  let detail = '<table>';
  detail += row('Volume', `${cargo(g, s.monthly || 0)} par mois, commandés chaque début de mois par la ${DISTRIBUTION.name}`);
  detail += row('Délai de déchargement', hist.length ? `dernières cargaisons : ${hist.slice(0, 6).map(d => d > RENEWAL.supplierDelayOkDays ? `<span class="warn">${fmt(d)} j</span>` : `${fmt(d)} j`).join(', ')} <small>(à l’heure : moins de ${fmt(RENEWAL.supplierDelayOkDays)} jours de retard)</small>` : '—');
  detail += row('Renégociation', `<small>${x.renegotiation}</small>`);
  detail += '</table>' + note(`Le délai de déchargement fait la renégociation : au moins ${fmt(RENEWAL.goodShare * 100)} % des cargaisons à l’heure, jusqu’à +${fmt(RENEWAL.moreVolume * 100)} % de volume ; moins de ${fmt(RENEWAL.badShare * 100)} %, −${fmt(RENEWAL.lessVolume * 100)} %. Un quai saturé ou un entrepôt de port plein retarde le déchargement.`);
  return { head, short, detail, foot: '' };
}
// Accord commercial : une ligne par produit ; pour ce que le partenaire achète, la vente du mois face au plafond
function contractPartsAgreement(x) {
  const a = x.raw;
  const head = `<b>${MARKETS[a.country].name} · accord commercial</b> ${contractBadge(x.state)}<br><small>${fmt(a.years)} ans, jusqu’au ${x.endText}${a.customsCut ? ` · douane −${fmt(a.customsCut * 100)} %` : ''}</small>`;
  let short = '', detail = '<table>';
  for (const l of a.lines) {
    const g = l.good, key = a.id + '|' + g;
    if (l.side !== 'buy') { short += `<p><b>${GOODS[g].name}</b> : Rasi achète à ${fmt(l.factor * GOODS[l.good].importPrice)}${l.monthly ? `, au plus ${cargo(g, l.monthly)} par mois` : ''}.</p>`; continue; }
    const sold = (state.agreementSold || {})[key] || 0, week = (state.agreementWeek || {})[key];
    short += `<p><b>${GOODS[g].name}</b> : ${MARKETS[a.country].name} achète à ${fmt(l.price)} l’unité.</p>`
      + (l.monthly ? contractMeter(sold, l.monthly, `${fmt(sold)} / ${cargo(g, l.monthly)} ce mois`) : `<p><small>${cargo(g, sold)} vendus ce mois, sans plafond</small></p>`);
    detail += row(GOODS[g].name, `cette semaine : ${week ? (week.qty > 0.5 ? `${cargo(g, week.qty)} partis` : `<span class="warn">${week.reason || 'rien parti'}</span>`) : 'pas encore évalué'} · mois dernier : ${cargo(g, l.lastMonth || 0)}`);
  }
  detail += '</table>' + note('Le produit couvert par l’accord s’échange seul, chaque semaine, sans mission : l’excédent sur la demande intérieure, dans la limite du plafond et du quai.');
  return { head, short, detail, foot: '' };
}
// Prêt bilatéral : encours, retard (étapes), garantie, contrat mixte
function contractPartsLoan(x) {
  const l = x.raw;
  const head = `<b>${MARKETS[x.partner].name} · prêt${l.inKind ? ' (contrat mixte)' : ''}</b> ${contractBadge(x.state)}<br><small>${fmt(l.amount)} à ${pct1(l.rate)} %, mensualité ${fmt(l.monthly)}</small>`;
  let short = cLabel('Remboursé') + contractMeter(Math.max(0, l.amount - l.principal), l.amount, `encours ${fmt(l.principal)}`);
  if (l.arrears) short += `<p><span class="stamp">Arriérés</span> <small class="warn">${fmt(l.arrears)}${l.late ? `, ${fmt(l.late)} mois de retard` : ''}${l.stage >= 9 ? ' · garantie activée' : ''}</small></p>`;
  short += `<p><small>Garantie : ${guaranteeText(l.guarantee)}</small></p>`;
  let detail = '<table>';
  if (l.paidKind) detail += row('Remboursé en nature', `${fmt(l.paidKind)}${l.lastKind ? ` <small>(${fmt(l.lastKind)} ce mois)</small>` : ''}`);
  detail += row('Fin prévue', x.endText);
  detail += '</table>' + note(`Pénalité à ${fmt(LOANS.latePenalty)} mois de retard, garantie à ${fmt(LOANS.lateGuarantee)}, défaut à ${fmt(LOANS.lateDefault)}.`);
  return { head, short, detail, foot: '' };
}
function contractParts(x) {
  if (x.kind === 'Livraison') return contractPartsDelivery(x);
  if (x.kind === 'Achat') return contractPartsSupplier(x);
  if (x.kind === 'Accord commercial') return contractPartsAgreement(x);
  return contractPartsLoan(x);
}
// La carte d'un engagement (format du catalogue) ; full : en grand, avec le détail et les actions
function contractCard(x, full = false) {
  const P = contractParts(x), key = 'contract:' + contractKey(x);
  const card = catalogCard(key, P.head, P.short + (full ? P.detail : ''), full ? P.foot : button('card-open', 'Détail', `data-card="${key}" class="small"`), full);
  return full ? card : card.replace('<div class="card">', `<div class="card" data-card-click="${key}" title="Cliquer pour le détail">`);
}
function contractTrack(c) {
  const g = c.good;
  const from = depotById(c.fromId) || (ROUTES[c.partner].mode === 'land' ? borderDepot() : exportPort(g, c.monthly));
  if (!from) return ROUTES[c.partner].mode === 'land' ? '<span class="warn">Route de terre fermée : il faut un poste frontière (avant-poste nord).</span>'
    : '<span class="warn">Aucun port : il faut un quai (Transports › Ports).</span>';
  const req = requiredVolume(c), left = Math.max(0, req - (c.monthDelivered || 0));
  const dest = ROUTES[c.partner].mode === 'land' ? from : exportPort(g, c.monthly) || from; // le port où l'on achemine le volume du mois
  const enRoute = sumQty(state.transports, o => o.to === dest.id && o.good === g);
  const src = feedText(g), sent = (c.sentFrom || []).filter(x => depotById(x.id));
  const parts = [
    sent.length ? `Parti cette semaine de ${sent.map(x => `${depotById(x.id).name} (${cargo(g, x.qty)})`).join(', ')}` : `Rien n’est parti cette semaine (${from.name} : ${cargo(g, from.stock[g] || 0)} sur place)`,
    `acheminement vers ${dest.name} (${cargo(g, dest.stock[g] || 0)} sur place) : ${cargo(g, enRoute)} en route`,
    `acheminé ce mois : ${src || 'rien encore'}`,
    req ? `reste à livrer ce mois : <b>${cargo(g, left)}</b>` : `préavis jusqu’au ${shortDate(contractStart(c))}`,
  ];
  let html = parts.join(' · ');
  if (c.lastMonth) html += `<br>Mois dernier : ${cargo(g, c.lastMonth.delivered)} livrés sur ${fmt(c.lastMonth.required)} exigés${c.lastMonth.from ? `, venus de ${c.lastMonth.from}` : ''}.`;
  return html;
}
// ================= Transports (revue du lot 8, 24 décembre 2026) : résumé, ports, navires, stocks =================
// Les charrettes et les flux sont chez la Société des charrettes, l'agrandissement d'un entrepôt chez son propriétaire.
const entLink = (t, l) => `<a href="#" class="lk" data-action="open-enterprise" data-type="${t}">${l}</a>`;
const shipsWaiting = () => state.ships.filter(s => s.status === 'anchor');
const shipOwner = s => s.license ? 'une société' : { private: 'commerçants', snd: 'distribution', snt: 'charrettes', commission: 'commission', cap: 'centrale d’achat', atelier: 'un Atelier' }[s.owner] || (houseCountry(s.owner) ? `maison ${affDe(houseM(houseCountry(s.owner)).name)}` : 'l’État');
const dayMonth = d => shortDate(d).replace(/ \d{4}$/, '');
// Le ministère lui-même, en trois lignes : la même colonne dans tous les résumés
const ownMinistryHtml = id => { const P = topProjects().filter(p => p.ministry === id && statePaid(p) && p.status === 'active').length; return `<h3>Le ministère</h3><table>${row('Confiance du ministre', `<span title="${esc(trustWhy(id))}">${trustWord(id)}</span>`)}${opexNeed(id) ? row('Fonctionnement par mois', `${eN(opexRunning(id))} <small>${fmtP(funded(id) * 100)} % du besoin</small>`) : ''}${row('Chantiers portés', P ? `${fmt(P)} en cours ${goBtn('Chantiers', 'construction', null, null, 'Projets', 'm:' + id)}` : 'aucun')}</table>`; };
function transportSummaryHtml() {
  const W = shipsWaiting(), sea = state.ships.filter(s => s.status !== 'anchor').reduce((t, s) => t + shipTons(s), 0), cap = allPorts().reduce((t, P) => t + quayCapacity(P), 0), un = allPorts().reduce((t, P) => t + (P.lastUnloadedT || 0), 0), use = cap > 0 ? un / cap : 0;
  const D = warehouses(), room = D.reduce((t, w) => t + capacityOf(w), 0), held = D.reduce((t, w) => t + stockTons(w), 0), blk = state.transports.filter(o => o.blocked), wt = W.reduce((t, s) => t + shipTons(s), 0);
  const h = recsLineHtml('transport') + finTile([['Quais utilisés', `${fmtP(use * 100)} %`, use > 0.85 ? 'neg' : ''], ['Navires qui attendent', W.length ? `${fmt(W.length)} <small>${eN(wt)} t</small>` : 'aucun', W.length ? 'neg' : ''], ['En mer', `${eN(sea)} t`], ['Entrepôts remplis', `${fmtP(room > 0 ? held / room * 100 : 0)} %`, held > room * 0.9 ? 'neg' : ''], ['Livraisons bloquées', blk.length ? fmt(blk.length) : 'aucune', blk.length ? 'neg' : '']]);
  const old = W.slice().sort((a, b) => (a.anchorDay ?? 1e9) - (b.anchorDay ?? 1e9)), dem = W.reduce((t, s) => t + (anchorAgeDays(s) >= ANCHORAGE.freeWeeks * 7 && s.owner !== 'commission' ? demurrageWeekly(s) : 0), 0);
  const a = `<h3>Les navires qui attendent</h3>${old.length ? `<table class="grid even free one"><tr><th>Navire</th><th>Port</th><th>Cargaison</th><th>Attend</th></tr>${old.slice(0, 10).map(s => `<tr><td>${s.name}</td><td>${depotById(shipPortId(s)).name}</td><td>${cargo(s.good, s.qty)}</td><td class="${anchorAgeDays(s) >= ANCHORAGE.freeWeeks * 7 ? 'neg' : ''}">${fmt(Math.floor(anchorAgeDays(s) / 7))} sem.</td></tr>`).join('')}</table>${old.length > 10 ? `<p class="sub">Et ${fmt(old.length - 10)} autres. ${goBtn('Navires', 'transport', 'Navires')}</p>` : ''}` : '<p>Aucun navire n’attend.</p>'}`;
  const by = {}; for (const o of blk) { const k = o.blocked.split(/ : | \(|, /)[0]; by[k] = (by[k] || 0) + 1; } const T = state.snt, full = D.filter(w => stockTons(w) > capacityOf(w) * ALERTS.pileFill);
  const b = `<h3>À regarder</h3><table>${row('Surestaries par semaine', dem >= 0.5 ? `<span class="neg">${eN(dem)}</span>` : 'aucune')}${row(goBtn('Entrepôts pleins', 'transport', 'Stocks'), full.length ? `<span class="neg">${full.slice(0, 4).map(w => esc(w.name)).join(', ')}${full.length > 4 ? ` et ${fmt(full.length - 4)} autres` : ''}</span>` : 'aucun')}${Object.entries(by).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([k, n]) => row(`${fmt(n)} livraison${n > 1 ? 's' : ''} bloquée${n > 1 ? 's' : ''}`, `<span class="warn">${k}</span>`)).join('')}${T ? row(entLink('snt', NATIONAL_TRANSPORT.name), `${fmt(T.busyCarts || 0)} charrettes en route sur ${fmt(totalCarts())}`) : ''}</table>` + ownMinistryHtml('transport');
  return h + finSplit(a, b, 'half');
}
// ---------- Ports : une ligne par port ; à côté, les quais de celui qu'on regarde ----------
function portsPageHtml() {
  const L = allPorts(); if (!L.length) return '<h3>Ports</h3>' + note('Aucun port.');
  const cur = L.find(P => String(P.depotId) === String(ui.trPort)) || L[0], fig = P => { const d = depotById(P.depotId), a = centralState().accts['port:' + P.depotId] || { cash: 0 }, l = portPlLast(a), cap = quayCapacity(P); return { d, a, inc: (l.dues || 0) + (l.holdFees || 0) + (l.liquidations || 0), pay: l.dockers || 0, cap, use: cap > 0 ? Math.min(1, (P.lastUnloadedT || 0) / cap) : 0, wait: shipsWaiting().filter(s => shipPortId(s) === P.depotId) }; };
  const t = `<h3>Les ports</h3><table class="grid even free"><tr><th>Port</th><th>Quais</th><th>Débit par semaine</th><th>Utilisé</th><th>Navires en attente</th><th>Docks remplis</th><th>Recettes par mois</th><th>Dockers</th><th>Résultat</th><th>Caisse</th></tr>${L.map(P => { const F = fig(P); return `<tr class="fold-head${P === cur ? ' open' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="trPort" data-v="${P.depotId}">${esc(F.d.name)}</a></td><td>${portQuays(P) ? `${fmt(portQuays(P))} <small>sur ${fmt(quayLimit(P))}</small>` : '<small>la plage</small>'}</td><td>${eN(F.cap)} t</td><td class="${F.use >= PORT_EXPAND.growFill ? 'neg' : ''}">${fmtP(F.use * 100)} %</td><td>${F.wait.length ? fmt(F.wait.length) : '—'}</td><td class="${P.full ? 'neg' : ''}">${fmtP(stockTons(F.d) / (capacityOf(F.d) || 1) * 100)} %</td><td>${eN(F.inc)}</td><td>${eN(F.pay)}</td><td>${hNeg(F.inc - F.pay)}</td><td>${eN(F.a.cash)}</td></tr>`; }).join('')}</table>`;
  const P = cur, F = fig(P), d = F.d, n = portQuays(P), lim = quayLimit(P), wild = portWild(P), at = types => state.projects.find(x => types.includes(x.type) && x.x === d.x && x.y === d.y && ['active', 'queued'].includes(x.status)), busy = at(['port', 'jetty', 'wildQuay']), gear = at(['quayGear']), free = n - wild - quayCats(P).length;
  const Q = n ? Array.from({ length: n }, (_, i) => i < wild ? ['sauvage', '—', QUAY.wildT] : (c => [c ? QUAY_CATS[c].name.toLowerCase() : 'tous les biens', c ? QUAY_CATS[c].gear : 'aucun', QUAY.tPerWeek * (1 + (c ? QUAY_CATS[c].gain : 0))])((P.cats || [])[i - wild])) : [['plage, sans quai', '—', QUAY.beachT]];
  const left = `<h3>${esc(d.name)} : les quais</h3><table class="grid even free"><tr><th>Quai</th><th>Pour</th><th>Équipement</th><th>Débit par semaine</th></tr>${Q.map(([k, g, q], i) => `<tr><td>${n ? `Quai ${fmt(i + 1)}` : 'Plage'}</td><td>${k}</td><td>${g}</td><td>${eN(q)} t</td></tr>`).join('')}</table>${passengerQuaysAt(P) ? '<p class="sub">Un quai des voyageurs, à part.</p>' : ''}`;
  const acts = busy ? `<p>${busy.status === 'active' ? `Un quai en chantier : ${fmt(busy.progress * 100)} %.` : 'Un quai commandé, en attente.'}</p>` : n >= lim ? '<p>La côte ne permet pas un quai de plus.</p>' : `<p>${[['wild', 'Quai sauvage'], ['wood', 'Quai en bois'], ['stone', 'Quai en pierre']].map(([k, l]) => button('expand-port', l, `data-id="${P.depotId}" data-kind="${k}"${k === 'wild' ? '' : ` title="environ ${eN(portQuayCost(k))}"`}`)).join(' ')}</p>`;
  const eq = n && free > 0 ? gear ? `<p>Un équipement ${gear.status === 'active' ? `en chantier : ${fmt(gear.progress * 100)} %` : 'commandé, en attente'}.</p>` : `<p>${Object.keys(QUAY_CATS).map(c => button('equip-port', QUAY_CATS[c].name, `data-id="${P.depotId}" data-cat="${c}" title="${QUAY_CATS[c].gear} : +${fmt(QUAY_CATS[c].gain * 100)} % de débit pour ces biens"`)).join(' ')}</p>` : '';
  const right = `<h3>Bâtir un quai</h3>${acts}${eq ? `<h3>Équiper un quai</h3>${eq}` : ''}<h3>Son autorité</h3><table>${row('Fiche', entLink('port:' + P.depotId, `Autorité portuaire de ${esc(d.name)}`))}${row('Droit de déchargement', `${fmt(quayFeePerT(P))} par tonne`)}${row('Docks', `${eN(stockTons(d))} t sur ${eN(capacityOf(d))}`)}${row('Elle bâtit seule', `un quai de plus, sur ses recettes, après ${fmt(PORT_EXPAND.growWeeks)} semaines à ${fmt(PORT_EXPAND.growFill * 100)} %`)}</table>${allPorts().length > 1 ? `<p>${demolishPortBtn(P)}</p>` : ''}`;
  return t + finSplit(left, right, 'half');
}
// ---------- Navires : un navire, une ligne ----------
function shipsPageHtml() {
  const L = state.ships.slice().sort((a, b) => (b.status === 'anchor') - (a.status === 'anchor') || (a.status === 'anchor' ? (a.anchorDay ?? 1e9) - (b.anchorDay ?? 1e9) : a.arriveDay - b.arriveDay)); if (!L.length) return '<h3>Navires</h3>' + note('Aucun navire attendu.');
  const line = s => { const wait = s.status === 'anchor', wk = Math.floor(anchorAgeDays(s) / 7), pay = wait && s.owner !== 'commission' ? demurrageWeekly(s) : 0, late = wk >= ANCHORAGE.freeWeeks, to = wait && s.owner !== 'private' && s.owner !== 'commission' ? importPorts().filter(P => P.depotId !== shipPortId(s)) : [];
    return `<tr><td>${s.name}</td><td>${cargo(s.good, s.qty)}</td><td>${eN(shipTons(s))}</td><td>${shipOwner(s)}</td><td>${ROUTES[s.route || 'bahari'].name}</td><td>${depotById(shipPortId(s)) ? esc(depotById(shipPortId(s)).name) : '—'}</td><td>${wait ? `<span class="${late ? 'neg' : ''}" title="${esc(anchorWhy(s))}">${wk ? `attend, ${fmt(wk)} sem.` : 'vient d’arriver'}</span>` : s.status === 'order' ? 'va commander' : s.land ? borderDepot() ? 'sur la route' : '<span class="warn">attend un poste frontière</span>' : 'en mer'}${wait ? '' : `, arrive le ${dayMonth(s.arriveDay)}`}</td><td>${late && pay >= 0.5 ? `<span class="neg">${eN(pay)}</span>` : '—'}</td><td>${to.length ? `<select data-redirect="${s.id}"><option value="">Envoyer vers…</option>${to.map(P => `<option value="${P.depotId}">${esc(depotById(P.depotId).name)}</option>`).join('')}</select>` : ''}</td></tr>`; };
  const W = shipsWaiting(), y = gameDate().getUTCFullYear(), paid = Object.values((state.demurrage || {}).byPort || {}).reduce((t, b) => t + (b[y] || 0), 0);
  return finTile([['Navires', fmt(L.length)], ['Attendent', W.length ? fmt(W.length) : 'aucun', W.length ? 'neg' : ''], ['En route', `${eN(L.filter(s => s.status !== 'anchor').reduce((t, s) => t + shipTons(s), 0))} t`], [`Surestaries de ${y}`, eN(paid), paid >= 1 ? 'neg' : '']])
    + `<table class="grid even free one" data-limit="17"><tr><th>Navire</th><th>Cargaison</th><th>Tonnes</th><th>Pour</th><th>Vient de</th><th>Port</th><th>Où il est</th><th>Surestaries</th><th></th></tr>${L.map(line).join('')}</table>`;
}
// ---------- Stocks : tout le pays, ou un district ; la part de la réserve ----------
function stocksPageHtml() {
  const all = warehouses(), dk = w => { const d = districtOf(cellAt(w.x, w.y)); return d ? String(d.id) : '0'; }, keys = [...new Set(all.map(dk))], cur = keys.includes(String(ui.stDist)) ? String(ui.stDist) : '', D = cur ? all.filter(w => dk(w) === cur) : all, isRes = w => whOwner(w) === 'reserve';
  const name = k => k === '0' ? 'Hors district' : districtById(Number(k)).name, res = g => cur ? D.filter(isRes).reduce((t, w) => t + Math.max(0, w.stock[g] || 0), 0) : Math.min((reserveState().goods[g] || { qty: 0 }).qty || 0, D.reduce((t, w) => t + Math.max(0, w.stock[g] || 0), 0));
  const G = stockGoods().map(g => ({ g, q: D.reduce((t, w) => t + Math.max(0, w.stock[g] || 0), 0) })).filter(x => x.q >= 0.5).map(x => ({ ...x, r: res(x.g), use: weeklyUse(x.g), v: x.q * marketPrice(x.g) })).sort((a, b) => b.v - a.v), room = D.reduce((t, w) => t + capacityOf(w), 0), held = D.reduce((t, w) => t + stockTons(w), 0), rv = G.reduce((t, x) => t + x.r * marketPrice(x.g), 0), tv = G.reduce((t, x) => t + x.v, 0);
  const h = (keys.length > 1 ? ecoTabs('stDist', [['', 'Tout le pays'], ...keys.map(k => [k, name(k)])], cur) : '') + finTile([['En stock', `${eN(held)} t`], ['Place', `${eN(room)} t`], ['Rempli', `${fmtP(room > 0 ? held / room * 100 : 0)} %`, held > room * 0.9 ? 'neg' : ''], ['Valeur', eN(tv)], ['Dont la réserve', rv >= 0.5 ? `${fmtP(rv / tv * 100)} %` : 'rien']]);
  const t = `<h3>Ce qui est en stock</h3>${G.length ? `<table class="grid even free one" data-limit="14"><tr><th>Bien</th><th>En stock</th><th>Réserve</th>${cur ? '' : '<th>Tient</th>'}<th>Valeur</th></tr>${G.map(x => { const w = x.use > 1e-6 ? x.q / x.use : null; return `<tr><td>${GOODS[x.g].name}</td><td>${eQ(x.q)} <small>${GOODS[x.g].unit}</small></td><td>${x.r >= 0.5 ? `${fmtP(x.r / x.q * 100)} %` : '—'}</td>${cur ? '' : `<td class="${w !== null && w < ALERTS.shortageWeeks ? 'neg' : ''}">${w === null ? '—' : w > 104 ? 'plus de 2 ans' : `${eQ(w)} sem.`}</td>`}<td>${eN(x.v)}</td></tr>`; }).join('')}</table>` : '<p>Rien en stock.</p>'}`;
  const own = w => { const o = whOwner(w); return o === 'port' && portAt(w) ? entLink('port:' + w.id, 'l’autorité portuaire') : o === 'snd' ? entLink('snd', 'la Société de distribution') : o === 'port' || o === 'border' ? 'zone de transit' : WH_OWNER_NAME[o] || 'une maison de commerce'; };
  const b = `<h3>Où</h3><table class="grid even free" data-limit="14"><tr><th>Entrepôt</th><th>À qui</th><th>En stock</th><th>Rempli</th></tr>${D.slice().sort((p, q) => stockTons(q) / (capacityOf(q) || 1) - stockTons(p) / (capacityOf(p) || 1)).map(w => { const f = stockTons(w) / (capacityOf(w) || 1); return `<tr><td>${esc(w.name)} <small>${cellName(w)}</small></td><td>${own(w)}</td><td>${eN(stockTons(w))} t</td><td class="${f > ALERTS.pileFill ? 'neg' : ''}">${fmtP(f * 100)} %</td></tr>`; }).join('')}</table><p class="sub">Un entrepôt s’agrandit depuis la fiche de son propriétaire.</p>`;
  return h + finSplit(t, b, 'half');
}
function commerceSummary() {
  const exportsWeek = state.contracts.reduce((s, c) => s + (c.lastRevenue || 0), 0) + Object.values(state.agreementWeek || {}).reduce((s, r) => s + (r.revenue || 0), 0);
  const R = districtTrade(), val = f => R.reduce((t, x) => t + x.G.reduce((s, y) => s + y[f] * marketPrice(y.g), 0), 0), dem = val('dem'), served = dem > 0 ? val('sold') / dem : null, late = stateContracts().filter(x => x.kind === 'Livraison' && x.state === 'late').length, imports = (state.tradeWeeks || []).reduce((t, w) => t + w.imp, 0);
  let html = kpis([
    ['Demande servie', served === null ? '—' : `${fmtP(served * 100)} %`, served !== null && served < 0.6 ? 'neg' : ''],
    ['Importations', `${fmt(Math.round(imports))} / mois`],
    ['Exportations', `${fmt(Math.round(exportsWeek * WEEKS_PER_MONTH))} / mois`],
    ['Commerçants', fmtP((state.merchants || []).length)],
    ['Contrats de vente', `${fmtP(state.contracts.filter(c => c.endDay > state.day).length)}${late ? `, ${fmtP(late)} en retard` : ''}`, late ? 'neg' : ''],
  ]);
  // Seuls les vrais blocages : un bien qui attend d'être acheminé dans le pays n'en est pas un
  const blocked = Object.entries(state.importBlocked || {}).filter(([, e]) => !/^en attente/.test(e));
  if (blocked.length) html += `<p class="warn">Ne peut pas être importé : ${blocked.map(([g, e]) => `${GOODS[g].name.toLowerCase()} (${e.toLowerCase().replace(/\.$/, '')})`).join(', ')}.</p>`;

  // Accords commerciaux : les produits couverts s'échangent directement
  html += '<h3>Accords commerciaux</h3>';
  const ags = (state.agreements || []).filter(a => !a.ended || a.endDay > state.day);
  if (!ags.length) html += `<p>Aucun accord. Une mission en négocie un : ${goBtn('Missions', 'foreign', 'Missions')}.</p>`;
  else html += note(`Produits que le pays achète : chaque semaine, l’excédent par rapport à la demande intérieure (besoins des chantiers, camps et ateliers, réserves des entrepôts, un mois de vivres des ménages) part seul au prix de l’accord, dans la limite du plafond et du quai. Seuls les producteurs vendent (entreprises publiques, sociétés privées), sur leur invendu et jamais sous leur coût de revient ; la ${DISTRIBUTION.name} ne vend qu’à l’intérieur ; le journal annonce la première vente et fait le bilan de chaque mois. Rien n’est exigé, donc pas de pénalité. Un « contrat ferme » garantit au contraire un volume chaque mois (préavis, pénalités si la livraison manque) et prend alors la place de la vente automatique.`);
  for (const a of ags) {
    html += `<p><b>${MARKETS[a.country].name}</b> · jusqu’au ${shortDate(a.endDay)}${a.customsCut ? ` · douane réduite de ${fmt(a.customsCut * 100)} %` : ''}${a.endDay <= state.day ? ' <span class="warn">(expiré)</span>' : ''}</p><table class="grid"><tr><th>Produit</th><th>Sens</th><th>Prix</th><th>Plafond / mois</th><th></th></tr>`;
    for (const l of a.lines) {
      let act;
      if (l.side !== 'buy') act = '<small>importé à ce prix automatiquement</small>';
      else if (state.contracts.some(c => c.partner === a.country && c.good === l.good)) act = '<small>servi par un contrat ferme (voir Commerce › Contrats)</small>';
      else {
        const key = a.id + '|' + l.good, wk = (state.agreementWeek || {})[key];
        const month = (state.agreementSold || {})[key] || 0;
        act = `<small>Vente automatique de l’excédent : <b>${cargo(l.good, month)}</b> ce mois`
          + (wk && wk.qty >= 0.5 ? `, ${cargo(l.good, wk.qty)} la semaine passée` : '')
          + (l.lastMonth ? ` · mois dernier ${cargo(l.good, l.lastMonth)}` : '')
          + (wk && wk.reason ? `<br><span class="warn">${wk.reason}</span>` : '')
          + (!routeOpen(a.country) ? '<br><span class="warn">route de terre fermée : il faut un poste frontière</span>' : '')
          + `</small><br>${button('agreement-contract', 'Contrat ferme', `data-id="${a.id}" data-good="${l.good}" title="Volume garanti chaque mois, préavis de ${fmt(DIPLOMACY.noticeMonths)} mois, pénalités si la livraison manque"`)}`;
      }
      html += `<tr><td>${GOODS[l.good].name}</td><td>${l.side === 'buy' ? `${MARKETS[a.country].name} achète` : `${MARKETS[a.country].name} vend`}</td><td>${l.side === 'buy' ? fmt(l.price) : fmt(l.factor * GOODS[l.good].importPrice)}</td><td>${l.monthly ? cargo(l.good, l.monthly) : 'sans plafond'}</td><td>${act}</td></tr>`;
    }
    html += '</table>';
  }
  // Routes : délai et fret
  // La fiche du poste : personnel, caisse, tarif de dédouanement, cours d'arrivée et de départ, corral
  const postFiche = (r, P) => {
    const d = depotById(P.depotId), a = postAcct(r), dep = centralSites().filter(z => z.depotId === d.id).reduce((t, z) => t + Object.entries(z.paid).reduce((u, [g, q]) => u + Math.max(0, q) * GOODS[g].tons, 0), 0);
    const heads = d.stock.cattle || 0, arr = Math.max(0, stockTons(d) - heads * GOODS.cattle.tons - dep);
    return `personnel : ${fmt(P.level * POSTS.staff.Q)} Q et ${fmt(P.level * POSTS.staff.N)} N (${fmt(P.wages || postStaffWeek(P))} par semaine) · caisse ${fmt(a.cash)}${a.advance > 0 ? `, avance du Trésor ${fmt(a.advance)}` : ''} · dédouanement ${fmt(postFeePerT(P))} la tonne (coût + ${fmt(POSTS.margin * 100)} %) · cour d’arrivée ${fmt(arr)} t, cour de départ ${fmt(dep)} t, sur ${fmt(capacityOf(d))} t · corral ${fmt(heads)} / ${fmt(POSTS.cattlePerLevel * P.level)} têtes`;
  };
  const postCell = r => {
    if (ROUTES[r].mode === 'sea' || r === 'irin') return '<small>—</small>';
    const P = postOf(r), busy = state.projects.find(p => ['active', 'queued', 'planned'].includes(p.status) && (p.postCountry === r || (p.type === 'juxtaPost' && borderCountryOf(p) === r)));
    const acc = tradeAccord(r) ? '' : button('sign-accord', 'Signer l’accord de commerce', `data-id="${r}"`);
    if (busy) return `<small><a href="#" data-action="open-project" data-id="${busy.id}">${busy.type === 'juxtaPost' ? 'poste' : 'agrandissement'} en chantier ${fmt(busy.progress * 100)} %</a></small>`;
    if (!P) return `${acc}${acc ? '<br>' : ''}${tradeAccord(r) ? button('build-post', 'Bâtir le poste', `data-id="${r}"`) : ''}`;
    return `niveau ${fmt(P.level)} sur ${fmt(POSTS.maxLevel)} · ${fmt(P.last ? P.last.t : 0)} / ${fmt(postCapT(P))} t par semaine${P.last && P.last.jam > 0 ? ` <span class="warn">file : ${fmt(P.last.jam)} t</span>` : ''}${P.level < POSTS.maxLevel ? '<br>' + button('expand-post', 'Agrandir', `data-id="${r}"`) : ''}<br><small>${postFiche(r, P)}</small>`;
  };
  html += '<h3>Routes</h3><table class="grid"><tr><th>Route</th><th>Mode</th><th>Délai</th><th>Fret par tonne</th><th>Vend à Rasi</th><th>État</th><th>Poste juxtaposé</th></tr>';
  for (const r in ROUTES) {
    const R = ROUTES[r];
    const found = Object.keys(state.suppliers[r] || {}).map(g => `${GOODS[g].name.toLowerCase()} (${fmt(state.suppliers[r][g].factor * GOODS[g].importPrice)})`);
    const sells = R.sells === 'all' ? 'de tout, à ses prix' + (found.length ? ' ; ' + found.join(', ') : '') : found.length ? found.join(', ') : '<small>ce qu’il fait à bon prix, une fois le pays connu</small>';
    html += `<tr><td>${R.name}</td><td>${R.mode === 'sea' ? 'mer, par le port' : 'terre, par le poste juxtaposé'}</td><td>${fmt(orderedLeadWeeks(r))} sem.${orderWeeks(r) ? ` <small>(dont ${fmt(orderWeeks(r))} pour aller passer la commande)</small>` : ''}</td><td>${fmt(R.freightPerTon)}${R.mode === 'land' ? ' + transport terrestre' : ''}</td><td>${sells}</td><td>${routeOpen(r) ? 'ouverte' : `<span class="warn">fermée : ${R.mode === 'sea' ? '' : r === 'irin' ? 'pas de poste frontière ni d’accord de transit' : !postOf(r) ? (tradeAccord(r) ? 'pas de poste juxtaposé' : 'pas d’accord de commerce') : !tradeAccord(r) ? 'pas d’accord de commerce' : 'route fermée (guerre)'}</span>`}</td><td>${postCell(r)}</td></tr>`;
  }
  html += '</table>' + note(`Transport terrestre : ${fmt(LAND.costPerTonKm)} par tonne et par km. Pour un site du nord, la frontière est souvent moins chère que le port.`);

  return html;
}

// Commerce › Importations › Commande spéciale : ce que l'État commande lui-même, avec ce que le pays a et consomme déjà
function specialOrderHtml() {
  if (!hqBuilt('commerce')) return `<h3>Commande spéciale</h3><p><span class="stamp">Bloqué</span> Pas de commande spéciale tant que le Commerce n’a pas son siège (${PROJECTS[hqType('commerce')].name.toLowerCase()}).</p>`;
  const special = Object.keys(GOODS).filter(g => !GOODS[g].well && !GOODS[g].migrants && !GOODS[g].exportOnly && !GOODS[g].noTrade);
  return `<h3>Commande spéciale</h3><div class="form"><select id="spGood">${special.map(g => `<option value="${g}" ${g === ui.spGood ? 'selected' : ''}>${GOODS[g].name}</option>`).join('')}</select><input id="spQty" type="number" min="1" step="1" value="${ui.spQty}">${button('special-order', 'Commander')}</div><div id="spStock"></div><p class="quote" id="spQuote"></p>`;
}
function updateQuotes() {
  const el = document.getElementById('spQuote');
  if (!el) return;
  { const box = document.getElementById('spStock'), g = ui.spGood, b = goodNeed(g), stock = physicalStock(g), sea = state.ships.filter(x => x.good === g).reduce((t, x) => t + x.qty, 0), u = GOODS[g].unit;
    if (box) box.innerHTML = finTile([['En stock dans le pays', stock < 0.05 ? 'rien' : `${eQ(stock)} ${u}`, stock < 0.05 ? 'neg' : ''], ['Consommé par mois', b.need < 0.05 ? 'rien' : `${eQ(b.need)} ${u}`], ['Produit par mois', b.prod < 0.05 ? 'rien' : `${eQ(b.prod)} ${u}`], ['En mer ou en route', sea < 0.05 ? 'rien' : `${eQ(sea)} ${u}`], ['Le stock tient', b.need < 0.05 ? '—' : stock / b.need * WEEKS_PER_MONTH > 52 ? 'plus d’un an' : `${fmtP(stock / b.need * WEEKS_PER_MONTH)} semaines`, b.need >= 0.05 && stock / b.need * WEEKS_PER_MONTH < 4 ? 'neg' : '']]); }
  const qty = Math.floor(Number(ui.spQty));
  if (!(qty > 0)) { el.textContent = 'Quantité invalide.'; return; }
  const q = importQuote(ui.spGood, qty);
  const short = q.cost > spendable();
  const onCredit = !short && q.cost > state.treasury - state.pendingImports - state.pendingOther;
  el.innerHTML = `${cargo(ui.spGood, qty)}${tonsNote(ui.spGood, qty)} · de ${ROUTES[q.route].name} : coût ${fmt(q.cost)} (dont fret ${fmt(q.freight)}, douane ${fmt(q.customs)}) · arrivée le ${shortDate(q.arriveDay)}` + (short ? `<br><span class="warn">${NO_MONEY}</span>` : onCredit ? '<br><small>Payé en partie à crédit sur l’épargne privée.</small>' : '');
}
