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
  detail += row('Dernier manque', c.lastShort ? `<span class="warn">${c.lastShort.reason}</span> <small>(semaine du ${shortDate(c.lastShort.day)})</small>` : 'aucun');
  detail += row('Acheminement', `<small>${contractTrack(c)}</small>`);
  detail += row('Renégociation', `<small>${x.renegotiation}</small>`);
  detail += row('Pour honorer', `<small>${needsText(g, c.monthly)}</small>`);
  detail += '</table>' + note(`Partent à l’export les biens que la centrale d’export a achetés à la bourse.`);
  return { head, short, detail, foot: button('end-contract', 'Résilier', `data-id="${c.id}" class="small"`) };
}
// Achat (fournisseur trouvé par une mission) : une cargaison par mois, commandée par la Société nationale
function contractPartsSupplier(x) {
  const s = x.raw, g = x.good, hist = s.delayHist || [], reg = supplierRegularity(s);
  const head = `<b>${MARKETS[x.partner].name} · ${GOODS[g].name}</b> ${contractBadge(x.state)}<br><small>Achat${s.exclusive ? ' · exclusivité' : ''} · Rasi achète ${cargo(g, s.monthly || 0)} par mois à ${fmt(s.factor * 100)} % du prix mondial, jusqu’au ${x.endText}</small>`;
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
    if (l.side !== 'buy') { short += `<p><b>${GOODS[g].name}</b> : Rasi achète à ${fmt(l.factor * 100)} % du prix mondial${l.monthly ? `, au plus ${cargo(g, l.monthly)} par mois` : ''}.</p>`; continue; }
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
    : '<span class="warn">Aucun port : il faut un quai (Transports › Ports et navires).</span>';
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
  if (left > 0.5 && c.reason) html += ` · <span class="warn">${c.reason}</span>`;
  if (c.lastMonth) html += `<br>Mois dernier : ${cargo(g, c.lastMonth.delivered)} livrés sur ${fmt(c.lastMonth.required)} exigés${c.lastMonth.from ? `, venus de ${c.lastMonth.from}` : ''}.`;
  return html;
}
// Transports : quais, charrettes, cargaisons, entrepôts (les pages viennent de la vue du Commerce)
function transportSummary() {
  const sea = state.ships.reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0);
  return kpis([
    ['Quai effectif', allPorts().map(P => `${depotById(P.depotId).name} ${fmt(quayCapacity(P))} t`).join(' · ') + ' / sem.'],
    ['Multiplicateur du quai', fmt(Math.max(0.3, funded('transport') * staffed('transport')) * 100) + ' %', funded('transport') * staffed('transport') < 1 ? 'neg' : ''],
    ['Déchargé la semaine passée', fmt(allPorts().reduce((t, P) => t + (P.lastUnloadedT || 0), 0)) + ' t'],
    ['Cargaisons en mer', fmt(sea) + ' t'],
    ['Charrettes', `${fmt(cartsInService())} en service sur ${fmt(totalCarts())}`],
    ['Entrepôts', fmt(warehouses().length)],
  ]);
}
function commerceSummary() {
  const port = portDepot();
  const sea = state.ships.reduce((t, s) => t + s.qty * GOODS[s.good].tons, 0);
  const exportsWeek = state.contracts.reduce((s, c) => s + (c.lastRevenue || 0), 0) + Object.values(state.agreementWeek || {}).reduce((s, r) => s + (r.revenue || 0), 0);
  let html = kpis([
    ['Quai', allPorts().length > 1 ? allPorts().map(P => `${depotById(P.depotId).name} ${fmt(P.unloadTPerWeek)} t`).join(' · ') + ' / sem.' : `${fmt(state.port.unloadTPerWeek)} t / sem. ${state.port.built ? '(à quai)' : '(plage, sans quai)'}`],
    ['Déchargé la semaine passée', fmt(allPorts().reduce((t, P) => t + (P.lastUnloadedT || 0), 0)) + ' t'],
    ['Cargaisons en mer', fmt(sea) + ' t'],
    ['Charrettes', `${fmt(cartsInService())} en service sur ${fmt(totalCarts())} (${fmt(state.cartsUsed)} occupées)`],
    ['Exportations', fmt(exportsWeek * WEEKS_PER_MONTH) + ' / mois'],
  ]);
  const blocked = Object.entries(state.importBlocked || {});
  if (blocked.length) html += `<p class="warn">Importations bloquées : ${blocked.map(([g, e]) => `${GOODS[g].name.toLowerCase()} (${e.toLowerCase().replace(/\.$/, '')})`).join(', ')}.</p>`;

  // Société nationale de distribution : trésorerie, stocks, ventes, pénuries
  {
    const snd = state.snd, m = WEEKS_PER_MONTH;
    const stockValue = Object.entries(snd.stock).reduce((t, [g, q]) => t + Math.max(0, q) * (snd.avg[g] || marketPrice(g)), 0);
    const short = Object.entries(state.importBlocked || {}).filter(([, e]) => /pénurie/.test(e));
    html += `<h3>${DISTRIBUTION.name}</h3><p>Trésorerie <b class="${snd.cash < 1000 ? 'warn' : ''}">${fmt(snd.cash)}</b>${snd.advance > 0 ? ` <small class="warn">(avance du Trésor : ${fmt(snd.advance)})</small>` : ''} · stocks ${fmt(stockValue)} · ventes ${fmt(snd.week.sales * m)} / mois. `
      + `${(() => { const N = sndCapitalNeed(); return N ? recapitalizeButton(N.amount) + ' ' : ''; })()}${button('recapitalize', `Recapitaliser (+${fmt(DISTRIBUTION.recapital)} du Trésor)`)} ${button('open-enterprise', 'Fiche de la Société', 'data-type="snd"')}</p>`;
    if (short.length) html += `<p class="warn">Pénurie : ${short.map(([g]) => GOODS[g].name.toLowerCase()).join(', ')} ne peuvent pas être importés, faute de trésorerie de la Société.</p>`;
    html += note(`Elle importe ce que l’État commande et ce qui manque sous les réserves des entrepôts (seuils minimaux), détient les stocks du port et des entrepôts, et les revend au coût rendu plus ${fmt(DISTRIBUTION.margin * 100)} % : aux chantiers de l’État, aux entreprises publiques, aux sociétés privées. Sans trésorerie, elle n’importe plus. Les commerçants gardent les biens de consommation des ménages.`);
  }

  // Accords commerciaux : les produits couverts s'échangent directement
  html += salesTableHtml();
  html += '<h3>Accords commerciaux</h3>';
  const ags = (state.agreements || []).filter(a => !a.ended || a.endDay > state.day);
  if (!ags.length) html += note('Aucun accord. Une mission « accord commercial » aux Relations extérieures en négocie un : ensuite, plus besoin de mission pour échanger les produits couverts.');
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
      html += `<tr><td>${GOODS[l.good].name}</td><td>${l.side === 'buy' ? `${MARKETS[a.country].name} achète` : `${MARKETS[a.country].name} vend`}</td><td>${l.side === 'buy' ? fmt(l.price) : fmt(l.factor * 100) + ' % du prix mondial'}</td><td>${l.monthly ? cargo(l.good, l.monthly) : 'sans plafond'}</td><td>${act}</td></tr>`;
    }
    html += '</table>';
  }

  // Ports : une carte par quai (catégorie, débit, occupation, navires, stock au quai, surestaries) (lot V4-L1)
  html += '<h3>Ports</h3><div class="portgrid">';
  for (const P of allPorts()) {
    const d = depotById(P.depotId), n = portQuays(P), lim = quayLimit(P);
    const busy = state.projects.find(x => ['port', 'jetty', 'wildQuay'].includes(x.type) && x.x === d.x && x.y === d.y && ['active', 'queued'].includes(x.status));
    const act = busy ? `<small>quai en chantier : ${fmt(busy.progress * 100)} %</small>`
      : n < lim ? button('expand-port', 'Quai sauvage', `data-id="${P.depotId}" data-kind="wild" title="30 planches, 60 t par semaine, 2 dockers"`) + button('expand-port', 'Quai en bois', `data-id="${P.depotId}" data-kind="wood"`) + button('expand-port', 'Quai en pierre', `data-id="${P.depotId}" data-kind="stone"`)
      : '<small>côte pleine</small>';
    const held = Object.values(state.portHold || {}).filter(h => h.port === P.depotId);
    const heldT = held.reduce((t, h) => t + h.q * GOODS[h.good].tons, 0), heldFees = held.reduce((t, h) => t + h.fees, 0);
    const cap = quayCapacity(P), occ = cap > 0 ? Math.min(1, (P.lastUnloadedT || 0) / cap) : 0;
    const wild = portWild(P), cats = quayCats(P), free = n - wild - cats.length;
    const quayCard = (title, c) => {
      const cat = c && c !== 'wild' ? QUAY_CATS[c] : null, q = c === 'wild' ? QUAY.wildT : n ? QUAY.tPerWeek + (cat ? QUAY.tPerWeek * cat.gain : 0) : QUAY.beachT;
      return `<div class="quaycard"><b>${title}</b> · ${c === 'wild' ? 'sauvage, sans équipement' : cat ? cat.name.toLowerCase() : n ? 'généraliste' : 'sans quai'}<br>${fmt(q)} t/sem. · ${fmt(occ * 100)} %</div>`;
    };
    const equip = n && free > 0 && !state.projects.some(x => x.type === 'quayGear' && ['active', 'queued'].includes(x.status) && x.x === d.x && x.y === d.y)
      ? ' <small>Équiper un quai :</small> ' + Object.keys(QUAY_CATS).map(c => button('equip-port', QUAY_CATS[c].name, `data-id="${P.depotId}" data-cat="${c}" title="${QUAY_CATS[c].gear} : +${fmt(QUAY_CATS[c].gain * 100)} % de débit pour ces biens"`)).join('') : '';
    let cardsHtml = n ? '' : quayCard('Plage', null);
    for (let i = 0; i < n; i++) cardsHtml += i < wild ? quayCard(`Quai ${i + 1}`, 'wild') : quayCard(`Quai ${i + 1}`, (P.cats || [])[i - wild] || null);
    // Ce que le port sait faire : ses modules (quais, équipements, quai des passagers), pas une vocation
    const byCat = {}; for (const c of cats) byCat[c] = (byCat[c] || 0) + 1;
    const mods = [n ? `${fmt(n)} quai${n > 1 ? 's' : ''} sur ${fmt(lim)}` : 'la plage seule',
      ...(wild ? [`${fmt(wild)} sauvage${wild > 1 ? 's' : ''}`] : []), ...(free > 0 ? [`${fmt(free)} généraliste${free > 1 ? 's' : ''}`] : []),
      ...Object.entries(byCat).map(([c, k]) => `${fmt(k)} ${QUAY_CATS[c].name.toLowerCase()}`), ...(passengerQuaysAt(P) ? ['quai des passagers'] : [])];
    const acct = centralState().accts['port:' + P.depotId] || { cash: 0 }, last = portPlLast(acct), res = (last.dues || 0) + (last.holdFees || 0) + (last.liquidations || 0) - (last.dockers || 0);
    html += `<div class="portcard"><div class="pc-head"><b>${d.name}</b> <small>(${cellName(d)})</small> ${vocationCell(P)} <a href="#" data-action="open-enterprise" data-type="port:${P.depotId}"><small>autorité portuaire</small></a></div>`
      + `<div class="pc-stats"><b>${mods.join(' · ')}</b><br>Quai utilisé à <b class="${occ >= PORT_EXPAND.growFill ? 'warn' : ''}">${fmt(occ * 100)} %</b> : ${fmt(P.lastUnloadedT || 0)} t sur ${fmt(cap)} t · mouillage : ${anchorageCell(P).replace('<br>', ' · ')}<br>`
      + `Entrepôt ${fmt(stockTons(d))} / ${fmt(capacityOf(d))} t${P.full ? ' <span class="warn">plein</span>' : ''}${heldT >= 0.5 ? ` · laissé au quai ${fmt(heldT)} t` : ''} · autorité : caisse ${fmt(acct.cash)}, résultat ${fmtSigned(res)} par mois</div>`
      + `<div class="pc-quays">${cardsHtml}</div><div class="pc-acts">${act}${busy ? '' : demolishPortBtn(P)}${equip}</div></div>`;
  }
  html += '</div>';
  html += note('Tout port reçoit et expédie ; ce qu’il sait faire vient de ses quais. Un quai généraliste débite ' + fmt(QUAY.tPerWeek) + ' t par semaine (la plage : ' + fmt(QUAY.beachT) + ' t) ; équipé pour une catégorie, il débite davantage de ces biens. L’autorité portuaire bâtit un quai de plus sur ses recettes quand le sien tourne à ' + fmt(PORT_EXPAND.growFill * 100) + ' % pendant ' + fmt(PORT_EXPAND.growWeeks) + ' semaines.')
    + `<details><summary>Droits de port</summary>${note('Déchargement facturé au propriétaire de la cargaison au coût des dockers plus ' + fmt(PORT_FEES.margin * 100) + ' %. Navire libre ' + fmt(ANCHORAGE.freeWeeks) + ' semaines au mouillage, puis surestaries. Marchandise laissée au port : libre ' + fmt(PORT_FEES.storageFreeWeeks) + ' semaines, puis ' + fmt(PORT_FEES.storagePerTWeek) + ' par tonne et par semaine ; après ' + fmt(PORT_FEES.liquidateWeeks) + ' semaines, vendue à la Société à ' + fmt(PORT_FEES.liquidateShare * 100) + ' % du prix, au profit du port.')}</details>`;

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
    const found = Object.keys(state.suppliers[r] || {}).map(g => `${GOODS[g].name.toLowerCase()} (${fmt(state.suppliers[r][g].factor * 100)} %)`);
    const sells = R.sells === 'all' ? 'de tout, au prix mondial' + (found.length ? ' ; ' + found.join(', ') : '') : found.length ? found.join(', ') : '<small>rien : aucun fournisseur trouvé</small>';
    html += `<tr><td>${R.name}</td><td>${R.mode === 'sea' ? 'mer, par le port' : 'terre, par le poste juxtaposé'}</td><td>${fmt(orderedLeadWeeks(r))} sem.${orderWeeks(r) ? ` <small>(dont ${fmt(orderWeeks(r))} pour aller passer la commande)</small>` : ''}</td><td>${fmt(R.freightPerTon)}${R.mode === 'land' ? ' + transport terrestre' : ''}</td><td>${sells}</td><td>${routeOpen(r) ? 'ouverte' : `<span class="warn">fermée : ${R.mode === 'sea' ? '' : r === 'irin' ? 'pas de poste frontière ni d’accord de transit' : !postOf(r) ? (tradeAccord(r) ? 'pas de poste juxtaposé' : 'pas d’accord de commerce') : !tradeAccord(r) ? 'pas d’accord de commerce' : 'route fermée (guerre)'}</span>`}</td><td>${postCell(r)}</td></tr>`;
  }
  html += '</table>' + note(`Transport terrestre : ${fmt(LAND.costPerTonKm)} par tonne et par km. Pour un site du nord, la frontière est souvent moins chère que le port.`);

  html += '<div class="cols">';

  // Entrepôts et leurs réserves ; commandes spéciales (matériel, équipes)
  html += '<div><h3>Entrepôts</h3>' + warehousePathNote() + '<table class="grid"><tr><th>Entrepôt</th><th>Vocation</th><th>Rempli</th><th>Charrettes</th><th>Stock</th><th>Biens et réserves</th></tr>';
  for (const w of warehouses()) {
    const stock = stockGoods().filter(g => (w.stock[g] || 0) >= 0.5).map(g => `${fmt(w.stock[g])} ${GOODS[g].unit} ${GOODS[g].name.toLowerCase()}`).join(', ') || 'vide';
    const v = whVocationOf(w);
    // Un résumé et un bouton : les biens et les réserves se choisissent dans un volet, par catégorie (warehouseCardHtml)
    const reserves = isPortDepot(w) && w.id !== port.id ? '<small>port</small>' : warehouseSummary(w)
      + (whPrivate(w) ? '' : `<br>${button('card-open', 'Biens et réserves', `data-card="wh:${w.id}"`)}`);
    const carts = w.id === port.id ? `${fmt(w.carts || 0)} <small>(réserve de flotte)</small>`
      : `<input type="number" min="0" step="1" value="${w.carts || 0}" data-carts="${w.id}" class="small">`;
    html += `<tr><td>${w.name} <small>(${cellName(w)})</small></td><td>${warehouseVocationCell(w)}</td><td>${bar(Math.min(1, stockTons(w) / capacityOf(w)), `${fmt(stockTons(w))} / ${fmt(capacityOf(w))} t`)}</td>`
      + `<td>${carts}<br><small>${fmt(w.cartsUsed || 0)} occupées${w.blockedWeeks ? ' · <span class="warn">saturé</span>' : ''}</small></td><td>${stock}</td><td>${reserves}<br>${warehouseExpandCell(w)}</td></tr>`;
  }
  html += '</table>' + note('Chaque entrepôt a sa capacité et sa flotte : ses charrettes livrent les chantiers, camps et ateliers de son rayon, et ramènent la production voisine. Les réserves sont des seuils minimaux que la Société nationale remplit ; celle du port d’arrivée est ce qu’il garde en plus, et ne vend pas. Changer le nombre de charrettes d’un entrepôt les prend au port ou les y rend. De nouveaux entrepôts se lancent depuis « Chantiers », n’importe où à terre.');
  html += warehouseGoodsHtml();
  const special = Object.keys(GOODS).filter(g => !GOODS[g].well && !GOODS[g].migrants && !GOODS[g].exportOnly && !GOODS[g].noTrade);
  if (!hqBuilt('commerce')) html += `<h3>Commande spéciale</h3><p><span class="stamp">Bloqué</span> Pas de commande spéciale tant que le Commerce n’a pas son siège (${PROJECTS[hqType('commerce')].name.toLowerCase()}) : pas de stock de précaution.</p></div></div>`;
  else html += `<h3>Commande spéciale</h3>
    <div class="form"><select id="spGood">${special.map(g => `<option value="${g}" ${g === ui.spGood ? 'selected' : ''}>${GOODS[g].name}</option>`).join('')}</select><input id="spQty" type="number" min="1" step="1" value="${ui.spQty}">${button('special-order', 'Commander')}</div>
    <p class="quote" id="spQuote"></p></div></div>`;

  // Navires et flux en cours (automatiques)
  const flows = state.transports;
  html += `<div class="cols"><div><h3>Navires</h3>${shipsHtml()}</div><div><h3>Flux en cours</h3>${flows.length ? `<ul class="list">${flows.slice(0, 12).map(transportLine).join('')}</ul>${flows.length > 12 ? note(`… et ${fmt(flows.length - 12)} autres.`) : ''}` : note('Aucun.')}</div></div>`;
  return html;
}

function updateQuotes() {
  const el = document.getElementById('spQuote');
  if (!el) return;
  const qty = Math.floor(Number(ui.spQty));
  if (!(qty > 0)) { el.textContent = 'Quantité invalide.'; return; }
  const q = importQuote(ui.spGood, qty);
  const short = q.cost > spendable();
  const onCredit = !short && q.cost > state.treasury - state.pendingImports - state.pendingOther;
  el.innerHTML = `${cargo(ui.spGood, qty)}${tonsNote(ui.spGood, qty)} · de ${ROUTES[q.route].name} : coût ${fmt(q.cost)} (dont fret ${fmt(q.freight)}, douane ${fmt(q.customs)}) · arrivée le ${shortDate(q.arriveDay)}` + (short ? `<br><span class="warn">${NO_MONEY}</span>` : onCredit ? '<br><small>Payé en partie à crédit sur l’épargne privée.</small>' : '');
}
