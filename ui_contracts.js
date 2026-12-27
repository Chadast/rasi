'use strict';
// Rasi – interface : contrats entre États en cartes, suivi, synthèses des transports et du commerce.

// ---------- Contrats entre États (Commerce › Contrats) ----------
// Une ligne par contrat (qui, quoi, où en est le mois, ce qui coince) ; un clic ouvre sa fiche.
const contractBadge = st => `<span class="stamp${st === 'late' || st === 'default' ? '' : st === 'notice' ? ' amber' : ' blue'}">${CONTRACT_STATES[st]}</span>`;
// Clé d'une carte : genre et identifiant (livraison c12, achat sbahari|tools, accord a7, prêt l3)
const contractKey = x => x.kind === 'Livraison' ? 'c' + x.raw.id : x.kind === 'Achat' ? 's' + x.key : x.kind === 'Accord commercial' ? 'a' + x.raw.id : 'l' + x.raw.id;
// Barre d'avancement : fait sur total, avec un trait à ce qui est dû à ce jour (rouge si l'on est en dessous)
function contractMeter(done, total, label, due = 0) {
  const f = v => total > 0 ? clamp(v / total * 100, 0, 100) : 0;
  return `<div class="cmeter${due > 0 && done + 1e-9 < due ? ' behind' : ''}"><span style="width:${f(done)}%"></span>`
    + `${due > 0 && due < total ? `<i style="left:${f(due)}%" title="dû à ce jour"></i>` : ''}<b>${label}</b></div>`;
}
const cLabel = t => `<p class="clabel">${t}</p>`;
// ---------- La fiche d'un contrat (25 décembre 2026) : une phrase dit où il en est, le chemin de la marchandise montre où ça coince, puis ce que ça coûte ----------
const unitOne = g => GOODS[g].unit === 't' ? 'tonne' : unitOf(g, 1);
// Une étape du chemin : ce qui y est ; `bad` : c'est ici que ça s'arrête
const pathHtml = L => `<div class="cpath">${L.map(x => `<div class="${x.bad ? 'bad' : ''}"><small>${x.l}</small><b>${x.v}</b>${x.t ? `<small>${x.t}</small>` : ''}</div>`).join('')}</div>`;
// Où en est une livraison : la phrase, et l'étape qui bloque (0 production, 1 achat par la centrale d'export, 2 port, 3 départ ; -1 : rien ne bloque)
function deliveryState(c) {
  const g = c.good, G = GOODS[g].name.toLowerCase(), req = requiredVolume(c), sent = c.monthDelivered || 0, left = Math.max(0, req - sent), one = unitOne(g), who = MARKETS[c.partner].name, home = marketPrice(g);
  const bid = (c.price ?? exportPrice(g, c.partner)) * (1 - CENTRALES.exportMargin), prod = localOutput(g) * WEEKS_PER_MONTH, L = activeContracts().filter(k => k.buyer === 'cen:exp' && k.good === g && k.status !== 'done'), bought = L.reduce((t, k) => t + k.flowMonthly, 0);
  const port = depotById(c.fromId) || (ROUTES[c.partner].mode === 'land' ? borderDepot(c.partner) : exportPort(g, c.monthly)), held = exportCentralStock(g), road = centralSites().filter(z => z.kind === 'exp').reduce((t, z) => t + contractIncoming(z, g), 0);
  const X = { g, req, sent, left, prod, bought, held, road, port, bid, home, step: -1 };
  if (!req) return { ...X, brief: `commence le ${shortDate(contractStart(c))}`, say: `Rien n’est exigé avant le ${shortDate(contractStart(c))}.` };
  if (left <= 0.5) return { ...X, brief: 'le mois est livré', say: 'Le mois est livré.' };
  if (!port) return { ...X, step: 2, brief: 'pas de sortie pour ce bien', say: ROUTES[c.partner].mode === 'land' ? 'La route de terre est fermée : il faut un poste frontière.' : 'Il n’y a pas de port : il faut un quai.' };
  if (held >= 0.5) return { ...X, step: sent > 0.5 || !c.reason ? -1 : 3, brief: sent > 0.5 || !c.reason ? 'au port, prêt à partir' : 'bloqué au port', say: sent > 0.5 || !c.reason ? `${cargo(g, held)} attendent le prochain départ.` : `La marchandise est au port et ne part pas : ${lowerFirst(c.reason)}.` };
  if (road >= 0.5) return { ...X, brief: 'en route vers le port', say: `${cargo(g, road)} sont en route vers le port.` };
  if (bought < 0.5) {
    if (prod < 0.5) return { ...X, step: 0, brief: 'personne n’en produit ici', say: `Personne ne produit ${ofGood(g)} dans le pays.` };
    const sites = state.facilities.filter(f => !f.ruin && siteGoods(f).includes(g) && siteOut(f, g) > 1e-6), ask = Math.min(...sites.map(f => askPrice(f, g) + landCost(g, depotById(f.depotId), port)));
    if (home > bid) return { ...X, step: 1, brief: `prix trop bas : ${fmt(Math.round(home))} chez nous`, say: `${who} paie ${fmt(Math.round(c.price))} par ${one}. Ici, ${one === 'tonne' ? 'la tonne' : `l’unité`} se vend ${fmt(Math.round(home))} : nos producteurs préfèrent le pays.` };
    if (isFinite(ask) && ask > bid) return { ...X, step: 1, brief: `prix trop bas : on en demande ${fmt(Math.round(ask))}`, say: `${who} paie ${fmt(Math.round(c.price))} par ${one}. Le moins cher de nos producteurs en demande ${fmt(Math.round(ask))}, rendu au port.` };
    return { ...X, step: 1, brief: 'tout est déjà vendu au pays', say: `Tout ce que le pays produit a déjà un acheteur : il n’en reste pas pour ${who}.` };
  }
  return { ...X, step: bought < c.monthly * 0.95 ? 1 : -1, brief: bought < c.monthly * 0.95 ? `${fmt(Math.round(bought))} trouvés sur ${fmt(c.monthly)}` : 'la livraison se prépare', say: bought < c.monthly * 0.95 ? `L’export n’a trouvé que ${cargo(g, bought)} par mois sur les ${fmt(c.monthly)} promis.` : 'L’export a trouvé ses vendeurs ; la première livraison se prépare.' };
}
// Livraison (contrat ferme d'export)
function contractPartsDelivery(x) {
  const c = x.raw, g = c.good, D = deliveryState(c), last = c.lastMonth, one = unitOne(g), who = MARKETS[c.partner].name, ramp = contractStart(c) + Math.round(DIPLOMACY.rampMonths * 30.44), n = v => qtyLabel(g, Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
  const pen = D.left * c.price * DIPLOMACY.penaltyShare, rel = DIPLOMACY.relationLossMax * (D.req ? D.left / D.req : 0) * (embAt(c.partner) ? ABROAD.soften : 1), r = relationOf(c.partner);
  const path = D.req ? pathHtml([{ l: 'Le pays en produit', v: n(D.prod), t: 'par mois', bad: D.step === 0 }, { l: 'Acheté pour l’export', v: n(D.bought), t: `par mois, à ${fmt(Math.round(D.bid))} au plus`, bad: D.step === 1 }, { l: 'Au port', v: n(D.held), t: D.road >= 0.5 ? `${n(D.road)} en route` : D.port ? esc(D.port.name) : 'aucun', bad: D.step === 2 }, { l: 'Parti ce mois', v: n(D.sent), t: `sur ${n(D.req)}`, bad: D.step === 3 }]) : '';
  const full = `<div class="csheet"><header><h2>${who} · ${GOODS[g].name}</h2>${contractBadge(x.state)}</header><p class="sub">${cargo(g, c.monthly)} par mois à ${fmt(c.price)} par ${one}, jusqu’au ${x.endText}${state.day < ramp && D.req ? `. La moitié seulement jusqu’au ${shortDate(ramp)}` : ''}${c.exclusive ? '. Exclusivité' : ''}${c.guaranteeLoan ? '. Garantit un prêt' : ''}.</p>
    <p class="big">${D.say}</p>${path}
    <div class="ctwo"><div><h4>Si le mois se finit ainsi</h4><table>${D.left > 0.5 && D.sent < D.req * DIPLOMACY.deliveredOk ? row('Pénalité', `<span class="neg">${fmt(Math.round(pen))}</span>`) + row(`Relation avec ${who}`, `<span class="neg">−${fmt(Math.round(rel * 10) / 10)}</span> <small>elle est à ${fmtP(r)} sur 100</small>`) : row('Pénalité', 'aucune')}</table></div>
      <div><h4>Jusqu’ici</h4><table>${row('Mois bien livrés', c.dueMonths ? `${fmt(c.okMonths || 0)} sur ${fmt(c.dueMonths)}` : 'le premier est en cours')}${last ? row('Le mois dernier', `${n(last.delivered)} sur ${n(last.required)}`) : ''}${row('Pénalités payées', c.penalties >= 0.5 ? fmt(Math.round(c.penalties)) : 'aucune')}</table></div></div>
    <footer>${button('end-contract', `Résilier (relation −${fmt(DIPLOMACY.terminationLoss)})`, `data-id="${c.id}"`)}<span>${c.renewalOffered ? 'Leur délégation est venue renégocier.' : `Leur délégation viendra renégocier vers le ${shortDate(c.endDay - Math.round(RENEWAL.monthsBefore * 30.44))}.`}</span></footer></div>`;
  return { full, brief: D.brief, bad: D.step >= 0, done: D.sent, req: D.req, price: c.price, qty: c.monthly };
}
// Achat (fournisseur trouvé par une mission) : une cargaison par mois, commandée par la Société nationale
function contractPartsSupplier(x) {
  const s = x.raw, g = x.good, hist = s.delayHist || [], ok = RENEWAL.supplierDelayOkDays, who = MARKETS[x.partner].name, one = unitOne(g), price = s.factor * GOODS[g].importPrice, S = state.ships.filter(sh => sh.supplierKey === x.key), sum = st => S.filter(sh => sh.status === st).reduce((t, sh) => t + sh.qty, 0), wait = S.filter(sh => sh.status === 'anchor'), sea = S.filter(sh => sh.status === 'sea'), days = wait.length ? Math.max(...wait.map(sh => state.day - sh.arriveDay)) : 0, good = hist.filter(d => d <= ok).length;
  const say = wait.length ? days > ok ? `Une cargaison attend au mouillage depuis ${fmt(days)} jours : le quai ne suit pas.` : 'Une cargaison est au mouillage, elle se décharge.' : sea.length ? `La prochaine cargaison arrive vers le ${shortDate(Math.min(...sea.map(sh => sh.arriveDay)))}.` : S.length ? 'La cargaison du mois se prépare.' : 'Aucune cargaison en route ; la suivante se commande au début du mois.';
  const full = `<div class="csheet"><header><h2>${who} · ${GOODS[g].name}</h2>${contractBadge(x.state)}</header><p class="sub">Rasi achète ${cargo(g, s.monthly || 0)} par mois à ${fmt(price)} par ${one}, jusqu’au ${x.endText}${s.exclusive ? '. Exclusivité' : ''}.</p><p class="big">${say}</p>
    ${pathHtml([{ l: 'Commandé', v: qtyLabel(g, sum('order')) }, { l: 'En mer', v: qtyLabel(g, sum('sea')) }, { l: 'Au mouillage', v: qtyLabel(g, sum('anchor')), t: wait.length ? `depuis ${fmt(days)} jour${days > 1 ? 's' : ''}` : '', bad: days > ok }])}
    <div class="ctwo"><div><h4>Le déchargement</h4><table>${row('À l’heure', hist.length ? `${fmt(good)} cargaison${good > 1 ? 's' : ''} sur ${fmt(hist.length)}` : 'aucune encore')}${row('Un retard compte après', `${fmt(ok)} jours`)}</table></div><div><h4>À la renégociation</h4><table>${row(`${fmt(RENEWAL.goodShare * 100)} % à l’heure ou plus`, `jusqu’à +${fmt(RENEWAL.moreVolume * 100)} % de volume`)}${row(`Moins de ${fmt(RENEWAL.badShare * 100)} %`, `−${fmt(RENEWAL.lessVolume * 100)} %`)}</table></div></div>
    <footer><span>${s.renewalOffered ? 'Leur délégation est venue renégocier.' : `Leur délégation viendra vers le ${shortDate(s.endDay - Math.round(RENEWAL.monthsBefore * 30.44))}.`}</span></footer></div>`;
  return { full, brief: wait.length ? days > ok ? `au mouillage depuis ${fmt(days)} jours` : 'se décharge' : sea.length ? `arrive vers le ${shortDate(Math.min(...sea.map(sh => sh.arriveDay)))}` : S.length ? 'se prépare' : 'au début du mois', bad: days > ok, price, qty: s.monthly || 0 };
}
// Accord commercial : une ligne par produit ; pour ce que le partenaire achète, la vente du mois face au plafond
function contractPartsAgreement(x) {
  const a = x.raw, who = MARKETS[a.country].name, B = a.lines.filter(l => l.side === 'buy'), I = a.lines.filter(l => l.side !== 'buy'), sold = l => (state.agreementSold || {})[a.id + '|' + l.good] || 0, week = l => (state.agreementWeek || {})[a.id + '|' + l.good], price = l => l.side === 'buy' ? l.price : l.factor * GOODS[l.good].importPrice;
  const go = B.filter(l => sold(l) > 0.5).length, say = !B.length ? `${who} nous vend ${fmt(I.length)} produit${I.length > 1 ? 's' : ''} à prix convenu.` : go ? `${fmt(go)} produit${go > 1 ? 's' : ''} sur ${fmt(B.length)} ${go > 1 ? 'partent' : 'part'} ce mois.` : 'Rien n’est encore parti ce mois.';
  // Pourquoi rien ne part : le prix d'abord, puis ce que dit la semaine
  const why = l => { const w = week(l), g = l.good; if (w && w.qty > 0.5) return `${cargo(g, w.qty)} cette semaine`; if (l.monthly && sold(l) >= l.monthly - 0.5) return 'le plafond du mois est atteint'; if (exportCentralStock(g) < 0.5) return localOutput(g) < 1e-6 ? 'personne n’en produit ici' : marketPrice(g) > l.price * (1 - CENTRALES.exportMargin) ? `se vend ${fmt(Math.round(marketPrice(g)))} ici` : 'l’export n’en a pas encore trouvé'; return w && w.reason ? esc(w.reason) : 'au prochain départ'; };
  const full = `<div class="csheet"><header><h2>${who} · accord commercial</h2>${contractBadge(x.state)}</header><p class="sub">${fmt(a.years)} ans, jusqu’au ${x.endText}${a.customsCut ? `. Douane réduite de ${fmt(a.customsCut * 100)} %` : ''}.</p><p class="big">${say}</p>
    ${B.length ? `<h4>Ce que nous lui vendons</h4><table class="grid even free"><tr><th>Produit</th><th>Prix</th><th>Ce mois</th><th>Au plus</th><th>Le mois dernier</th><th>État</th></tr>${B.map(l => `<tr><td>${GOODS[l.good].name}</td><td>${fmt(l.price)}</td><td>${cargo(l.good, sold(l))}</td><td>${l.monthly ? cargo(l.good, l.monthly) : 'sans limite'}</td><td>${cargo(l.good, l.lastMonth || 0)}</td><td>${why(l)}</td></tr>`).join('')}</table>` : ''}
    ${I.length ? `<h4>Ce que nous lui achetons</h4><table class="grid even free"><tr><th>Produit</th><th>Prix</th><th>Au plus par mois</th></tr>${I.map(l => `<tr><td>${GOODS[l.good].name}</td><td>${fmt(price(l))}</td><td>${l.monthly ? cargo(l.good, l.monthly) : 'sans limite'}</td></tr>`).join('')}</table>` : ''}
    <footer><span>Rien n’est obligatoire : seul le surplus du pays part, sans pénalité.</span></footer></div>`;
  return { full, brief: say.replace(/\.$/, '') };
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
// La fiche d'un engagement, en grand (un prêt garde la carte du catalogue)
function contractCard(x) {
  const P = contractParts(x);
  return P.full ? `<div class="card csheet-card">${button('card-close', '✕', 'class="close" title="Fermer (Échap)"')}${P.full}</div>` : catalogCard('contract:' + contractKey(x), P.head, P.short + (P.detail || ''), P.foot || '', true);
}
// La liste : une ligne par contrat, ce qui coince d'abord ; un clic ouvre la fiche
function contractListHtml(list) {
  const L = list.map(x => ({ x, P: contractParts(x) })), of = k => L.filter(r => r.x.kind === k).sort((a, b) => !!b.P.bad - !!a.P.bad || a.x.partner.localeCompare(b.x.partner)), good = x => x.good || x.raw.good;
  const open = (x, t) => `<a href="#" class="lk" data-action="card-open" data-card="contract:${contractKey(x)}">${t}</a>`, n = (g, v) => qtyLabel(g, Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10), state = r => `<td class="${r.P.bad ? 'neg' : ''}">${bCap(r.P.brief)}</td>`;
  const D = of('Livraison'), S = of('Achat'), A = of('Accord commercial'), bad = D.filter(r => r.P.bad).length;
  return (D.length ? `<p class="csay">${bad ? `${fmt(bad)} livraison${bad > 1 ? 's' : ''} sur ${fmt(D.length)} ${bad > 1 ? 'sont bloquées' : 'est bloquée'}.` : 'Toutes les livraisons avancent.'}</p><h4>Nous livrons</h4><table class="grid even free clist"><tr><th>Contrat</th><th>Par mois</th><th>Prix</th><th>Ce mois</th><th>État</th><th>Jusqu’au</th></tr>${D.map(r => `<tr><td>${open(r.x, `${GOODS[good(r.x)].name} pour ${r.x.partner === 'far' ? 'le marché lointain' : MARKETS[r.x.partner].name}`)}</td><td>${n(good(r.x), r.P.qty)}</td><td>${fmt(r.P.price)}</td><td>${r.P.req ? contractMeter(r.P.done, r.P.req, `${n(good(r.x), r.P.done)} sur ${fmt(Math.round(r.P.req))}`) : '—'}</td>${state(r)}<td>${r.x.endText}</td></tr>`).join('')}</table>` : '')
    + (S.length ? `<h4>Nous achetons</h4><table class="grid even free clist"><tr><th>Contrat</th><th>Par mois</th><th>Prix</th><th></th><th>La cargaison</th><th>Jusqu’au</th></tr>${S.map(r => `<tr><td>${open(r.x, `${GOODS[good(r.x)].name} ${r.x.partner === 'far' ? 'du marché lointain' : affDe(MARKETS[r.x.partner].name)}`)}</td><td>${n(good(r.x), r.P.qty)}</td><td>${fmt(r.P.price)}</td><td></td>${state(r)}<td>${r.x.endText}</td></tr>`).join('')}</table>` : '')
    + (A.length ? `<h4>Accords commerciaux</h4><table class="grid even free clist"><tr><th>Accord</th><th></th><th></th><th></th><th>État</th><th>Jusqu’au</th></tr>${A.map(r => `<tr><td>${open(r.x, `${MARKETS[r.x.partner].name}, ${fmt(r.x.raw.lines.length)} produit${r.x.raw.lines.length > 1 ? 's' : ''}`)}</td><td></td><td></td><td></td>${state(r)}<td>${r.x.endText}</td></tr>`).join('')}</table>` : '');
}
// ================= Transports (revue du lot 8, 24 décembre 2026) : résumé, ports, navires, stocks =================
// Les charrettes et les flux sont chez la Société des charrettes, l'agrandissement d'un entrepôt chez son propriétaire.
const entLink = (t, l) => `<a href="#" class="lk" data-action="open-enterprise" data-type="${t}">${l}</a>`;
const shipsWaiting = () => state.ships.filter(s => s.status === 'anchor');
const shipOwner = s => s.license ? 'une société' : { private: 'commerçants', snd: 'distribution', snt: 'charrettes', commission: 'commission', cap: 'centrale d’achat', atelier: 'un Atelier' }[s.owner] || (worksOwner(s.owner) ? worksOwner(s.owner).name : houseCountry(s.owner) ? `maison ${affDe(houseM(houseCountry(s.owner)).name)}` : 'l’État');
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
// ---------- Commerce › Imports et exports : ce qui est entré et sorti, par année ----------
const TRADE_WHO = { logement: 'Office du logement', travaux: 'Entreprises de travaux, en stock', etat: 'État', districts: 'Districts', programmes: 'Grands programmes', societes: 'Sociétés', commercants: 'Commerçants', distribution: 'Société de distribution, qui revend', maisons: 'Maisons de commerce', transport: 'Compagnies de transport', commission: 'Commission de tutelle, en don' };
const tradeRows = B => Object.entries(B).map(([g, W]) => { const L = Object.entries(W).map(([k, v]) => ({ k, t: v[0], v: v[1] })).sort((a, b) => b.t - a.t); return { g, L, t: L.reduce((s, x) => s + x.t, 0), v: L.reduce((s, x) => s + x.v, 0) }; }).sort((a, b) => b.t - a.t);
const tShare = (v, all) => all > 0 ? `${fmtP(v / all * 100)} %` : '—', tBar = (v, all) => `<div class="lk-bar"><i style="width:${all > 0 ? Math.max(1, Math.min(100, v / all * 100)).toFixed(0) : 0}%"></i></div>`, tTons = v => v >= 9.95 ? fmt(Math.round(v)) : v >= 0.05 ? fmt(Math.round(v * 10) / 10) : 'moins de 0,1';
const tPick = (k, list, cur) => list.map(([v, l]) => String(v) === String(cur) ? `<b>${l}</b>` : `<a href="#" class="lk" data-action="eco-set" data-k="${k}" data-v="${v}">${l}</a>`).join(' · ');
const goodCap = g => cap1(GOODS[g].name.toLowerCase());
function tradeBoardHtml() {
  const L = state.tradeLog, ys = L ? Object.keys(L.y).map(Number).sort((a, b) => b - a) : []; if (!ys.length) return '<h3>Imports et exports</h3>' + note('Le relevé commence avec la prochaine cargaison.');
  const y = ys.includes(Number(ui.tbYear)) ? Number(ui.tbYear) : ys[0], Y = L.y[y], out = ui.tbDir === 'e', I = tradeRows(Y.i), E = tradeRows(Y.e), S = R => R.reduce((t, r) => [t[0] + r.t, t[1] + r.v], [0, 0]), [it, iv] = S(I), [et, ev] = S(E), R = out ? E : I, all = out ? et : it, allV = out ? ev : iv;
  const cur = R.find(r => r.g === ui.tbGood) || R[0], top = R[0], H = finTile([[`Importé en ${y}`, `${tTons(it)} t`], ['Payé, port compris', eN(iv)], [`Exporté en ${y}`, et > 0 ? `${tTons(et)} t` : 'rien'], ['Vendu', eN(ev)], ['Exports moins imports', fmtSigned(Math.round(ev - iv)), ev < iv ? 'neg' : ''], ['Le plus lourd', top ? `${goodCap(top.g)} <small>${tShare(top.t, all)}</small>` : '—']]);
  const pick = `<p>${tPick('tbDir', [['i', 'Ce qui entre'], ['e', 'Ce qui sort']], out ? 'e' : 'i')} <small>·</small> ${tPick('tbYear', ys.slice(0, 12).map(v => [v, v]), y)}</p>`;
  const N = 10, more = R.slice(N), list = R.length ? `<table class="grid even free"><tr><th>Produit</th><th>Tonnes</th><th>Part</th><th></th><th>Valeur</th>${out ? '' : '<th>Premier client</th>'}</tr>${R.slice(0, N).map(r => `<tr class="${r === cur ? 'on' : ''}"><td><a href="#" class="lk" data-action="eco-set" data-k="tbGood" data-v="${r.g}">${goodCap(r.g)}</a></td><td>${tTons(r.t)}</td><td>${tShare(r.t, all)}</td><td style="width:90px">${tBar(r.t, all)}</td><td>${eN(r.v)}</td>${out ? '' : `<td><small>${TRADE_WHO[r.L[0].k].split(',')[0]}</small></td>`}</tr>`).join('')}${more.length ? `<tr><td><small>${fmt(more.length)} autre${more.length > 1 ? 's' : ''}</small></td><td>${tTons(more.reduce((t, r) => t + r.t, 0))}</td><td>${tShare(more.reduce((t, r) => t + r.t, 0), all)}</td><td></td><td>${eN(more.reduce((t, r) => t + r.v, 0))}</td>${out ? '' : '<td></td>'}</tr>` : ''}</table>` : `<p>Rien n’est ${out ? 'sorti' : 'entré'} en ${y}.</p>`;
  const M = L.m, chart = M.length > 1 ? `<h3>Tonnes par mois</h3>${seriesChart(M, [['Importées', r => Math.round(r.it)], ['Exportées', r => Math.round(r.et)]])}` : '';
  const who = cur ? `<h3>${goodCap(cur.g)}${out ? '' : ' : pour qui'}</h3>${out ? '' : `<table class="grid even free"><tr><th>Client</th><th>Tonnes</th><th>Part</th><th>Valeur</th></tr>${cur.L.slice(0, 6).map(x => `<tr><td>${TRADE_WHO[x.k]}</td><td>${tTons(x.t)}</td><td>${tShare(x.t, cur.t)}</td><td>${eN(x.v)}</td></tr>`).join('')}</table>`}<p class="sub">${ys.slice(0, 5).reverse().map(v => { const r = tradeRows(out ? L.y[v].e : L.y[v].i).find(r => r.g === cur.g); return `${v} : ${r ? `${tTons(r.t)} t` : 'rien'}`; }).join(' · ')}</p>` : '';
  const k = out ? 2 : 0, P = Object.entries(Y.r).filter(([, v]) => v[k] > 0).sort((a, b) => b[1][k + 1] - a[1][k + 1]), from = P.length ? `<h3>${out ? 'Vers quel pays' : 'De quel pays'}</h3><table class="grid even free"><tr><th>Pays</th><th>Tonnes</th><th>Valeur</th><th>Part de la valeur</th></tr>${P.slice(0, 5).map(([r, v]) => `<tr><td>${esc((ROUTES[r] || MARKETS[r] || { name: r }).name)}</td><td>${tTons(v[k])}</td><td>${eN(v[k + 1])}</td><td>${tShare(v[k + 1], allV)}</td></tr>`).join('')}</table>` : '';
  return H + pick + finSplit(list + from + (y === dateOf(L.since).getUTCFullYear() && dateOf(L.since).getUTCMonth() > 0 ? `<p class="sub">Relevé tenu depuis le ${shortDate(L.since)}.</p>` : ''), chart + who, 'half');
}
// ---------- Transports › Manutention : ce que les quais manient, ce qui attend, ce qui les remplit ----------
const portDockers = P => { const w = portWild(P), reg = portQuays(P) - w; return reg * QUAY.staff.N + w * QUAY.wildStaff.N + quayCats(P).reduce((t, c) => t + QUAY_CATS[c].N, 0); };
function quayBoardHtml() {
  const L = state.tradeLog, W = L ? L.w : []; if (!W.length) return '<h3>Manutention</h3>' + note('Le relevé commence avec la prochaine semaine de quai.');
  const ys = Object.keys(L.y).map(Number).filter(v => L.y[v].w > 0).sort((a, b) => b - a), y = ys.includes(Number(ui.tbYear)) ? Number(ui.tbYear) : ys[0], Y = L.y[y], last = W[W.length - 1], done = last.un + last.lo;
  const G = Object.entries(Y.q).map(([g, v]) => ({ g, un: v[0], lo: v[1], t: v[0] + v[1] })).sort((a, b) => b.t - a.t), all = G.reduce((t, x) => t + x.t, 0), men = allPorts().reduce((t, P) => t + portDockers(P), 0);
  const H = finTile([['Quais, semaine passée', tShare(done, last.cap), done > last.cap * ALERTS.quayFill ? 'neg' : ''], ['Attend au large', last.n ? `${eN(last.wt)} t <small>${fmt(last.n)} navire${last.n > 1 ? 's' : ''}</small>` : 'aucun navire', last.wt > last.cap ? 'neg' : ''], ['Attente moyenne', last.n ? `${fmt(last.d)} jour${last.d > 1 ? 's' : ''}` : '—'], [`Manié en ${y}`, `${tTons(all)} t`], [`Semaines saturées en ${y}`, Y.sat ? `${fmt(Y.sat)} <small>sur ${fmt(Y.w)}</small>` : 'aucune', Y.sat ? 'neg' : ''], ['Dockers', fmtP(men)]]);
  const chart = `<h3>Tonnes par semaine</h3>${seriesChart(W, [['Maniées', r => Math.round(r.un + r.lo)], ['Possibles', r => Math.round(r.cap)], ['En attente au large', r => Math.round(r.wt)]])}`;
  const ports = `<h3>Port par port, en ${y}</h3><table class="grid even free"><tr><th>Port</th><th>Débarqué</th><th>Chargé</th><th>Attend au large</th><th>Quais</th><th>Dockers</th></tr>${allPorts().slice().sort((a, b) => ((Y.p[b.depotId] || [0])[0]) - ((Y.p[a.depotId] || [0])[0])).slice(0, 6).map(P => { const v = Y.p[P.depotId] || [0, 0], w = shipsWaiting().filter(s => shipPortId(s) === P.depotId).reduce((t, s) => t + shipTons(s), 0); return `<tr><td>${esc(depotById(P.depotId).name)}</td><td>${v[0] > 0 ? tTons(v[0]) + ' t' : '—'}</td><td>${v[1] > 0 ? tTons(v[1]) + ' t' : '—'}</td><td class="${w > quayCapacity(P) ? 'neg' : ''}">${w > 0 ? `${eN(w)} t` : '—'}</td><td>${fmt(portQuays(P))}</td><td>${fmtP(portDockers(P))}</td></tr>`; }).join('')}</table>`;
  const money = `<table>${row('Droits de quai reçus', eN(Y.fee))}${row('Paie des dockers', eN(Y.pay))}${row('Une tonne maniée revient à', all > 0 ? fmt(Math.round(Y.pay / all * 10) / 10) : '—')}</table>`;
  const what = `<h3>Ce qui remplit les quais, en ${y}</h3>${G.length ? `<table class="grid even free"><tr><th>Produit</th><th>Débarqué</th><th>Chargé</th><th>Part du quai</th><th></th></tr>${G.slice(0, 9).map(x => `<tr><td>${goodCap(x.g)}</td><td>${x.un > 0 ? tTons(x.un) : '—'}</td><td>${x.lo > 0 ? tTons(x.lo) : '—'}</td><td>${tShare(x.t, all)}</td><td style="width:90px">${tBar(x.t, all)}</td></tr>`).join('')}</table>` : '<p>Rien encore.</p>'}`;
  const c = G[0] && quayCatOf(G[0].g), geared = c && allPorts().some(P => quayCats(P).includes(c)), tip = c && G[0].t > all * 0.25 && !geared ? `<p>Un quai équipé pour « ${QUAY_CATS[c].name.toLowerCase()} » débarquerait ${fmt(QUAY_CATS[c].gain * 100)} % de plus. ${goBtn('Équiper un quai', 'transport', 'Ports')}</p>` : '';
  return H + `<p>${tPick('tbYear', ys.map(v => [v, v]), y)}</p>` + finSplit(chart + ports, what + tip + '<h3>Ce que ça coûte</h3>' + money, 'half');
}
// ---------- Navires : un navire, une ligne ----------
function shipsPageHtml() {
  const L = state.ships.slice().sort((a, b) => (b.status === 'anchor') - (a.status === 'anchor') || (a.status === 'anchor' ? (a.anchorDay ?? 1e9) - (b.anchorDay ?? 1e9) : a.arriveDay - b.arriveDay)); if (!L.length) return '<h3>Navires</h3>' + note('Aucun navire attendu.');
  const line = s => { const wait = s.status === 'anchor', wk = Math.floor(anchorAgeDays(s) / 7), pay = wait && s.owner !== 'commission' ? demurrageWeekly(s) : 0, late = wk >= ANCHORAGE.freeWeeks, to = wait && s.owner !== 'private' && s.owner !== 'commission' ? importPorts().filter(P => P.depotId !== shipPortId(s)) : [];
    return `<tr><td>${s.name}</td><td>${cargo(s.good, s.qty)}</td><td>${eN(shipTons(s))}</td><td>${shipOwner(s)}</td><td>${ROUTES[s.route || 'bahari'].name}</td><td>${depotById(shipPortId(s)) ? esc(cityName(cellOf(depotById(shipPortId(s))))) : '—'}</td><td>${wait ? `<span class="${late ? 'neg' : ''}" title="${esc(anchorWhy(s))}">${wk ? `attend, ${fmt(wk)} sem.` : 'vient d’arriver'}</span>` : s.status === 'order' ? 'va commander' : s.land ? borderDepot() ? 'sur la route' : '<span class="warn">attend un poste frontière</span>' : 'en mer'}${wait ? '' : `, arrive le ${dayMonth(s.arriveDay)}`}</td><td>${late && pay >= 0.5 ? `<span class="neg">${eN(pay)}</span>` : '—'}</td><td>${to.length ? `<select data-redirect="${s.id}"><option value="">Envoyer vers…</option>${to.map(P => `<option value="${P.depotId}">${esc(depotById(P.depotId).name)}</option>`).join('')}</select>` : ''}</td></tr>`; };
  const W = shipsWaiting(), y = gameDate().getUTCFullYear(), paid = Object.values((state.demurrage || {}).byPort || {}).reduce((t, b) => t + (b[y] || 0), 0);
  return finTile([['Navires', fmt(L.length)], ['Attendent', W.length ? fmt(W.length) : 'aucun', W.length ? 'neg' : ''], ['En route', `${eN(L.filter(s => s.status !== 'anchor').reduce((t, s) => t + shipTons(s), 0))} t`], [`Surestaries de ${y}`, eN(paid), paid >= 1 ? 'neg' : '']])
    + `<table class="grid even free one" data-limit="17"><tr><th>Navire</th><th>Cargaison</th><th>Tonnes</th><th>Pour</th><th>Vient de</th><th>Port</th><th>Position</th><th>Surestaries</th><th></th></tr>${L.map(line).join('')}</table>`;
}
// ---------- Fleuve et rail (26 décembre 2026) : les deux compagnies, ce qu'elles portent, à quel prix, et ce qui attend. Oubliées à la refonte du 24 décembre ----------
function waterRailHtml() {
  const S = state.stf, P = S ? riverPorts() : state.depots.filter(d => d.riverPort), n1 = v => fmt(Math.round(v * 10) / 10), nm = id => { const d = depotById(+id); return d ? `${esc(cityOnly(cellOf(d)))} <small>${cellName(d)}</small>` : 'port fermé'; };
  const W = S ? Object.entries(S.ways || {}).sort((a, b) => b[1].t - a[1].t) : [], now = state.inTransit.filter(t => t.river), nowT = now.reduce((t, o) => t + o.qty * GOODS[o.good].tons, 0), cart = (a, b) => landCost('food', a, b) / GOODS.food.tons;
  const O = riverOps(), onSea = k => state.ships.filter(s => s.good === 'barge' && s.owner === k).reduce((t, s) => t + s.qty, 0) + (transportOwner(k) || S).ordered.filter(b => !b.ship).reduce((t, b) => t + b.n, 0) + (state.orders || []).filter(o => o.client === k && o.status === 'open').reduce((t, o) => t + o.qty - (o.done || 0), 0), D = S ? riverDemand() : 0, per = bargeLoad() * 7 / 6;
  let a = '<h3>Les bateliers</h3>';
  if (!S) a += `<p>Rien sur le fleuve. Le premier port fluvial fait naître la ${RIVER.name}. Une charrette amène les marchandises au quai et les reprend à l’arrivée.</p><p>${button('prepare', 'Bâtir un port fluvial', 'data-type="riverPort" class="small"')}</p>`;
  else a += finTile([['Chalands en service', `${fmtP(armedBarges())} <small>sur ${fmtP(O.reduce((t, o) => t + o.S.barges, 0))}</small>`], ['Demandé par semaine', D >= 0.05 ? `${n1(D)} t` : 'rien'], ['Sur l’eau aujourd’hui', nowT >= 0.05 ? `${n1(nowT)} t` : 'rien']])
    + `<table class="grid even free lt"><tr><th>Batelier</th><th>Chalands</th><th>Mois dernier</th><th>Prix, face à la charrette</th><th>Résultat</th><th>Caisse</th></tr>${O.map(({ k, S: B }) => { const m = B.months[B.months.length - 1], sea = onSea(k); return `<tr><td>${esc(boatName(B))}${B.boss ? ` <small>${esc((patronById(B.boss) || { L: { name: '—' } }).L.name)}</small>` : ' <small>publique</small>'}</td><td>${fmtP(armedOf(B))} sur ${fmtP(B.barges)}${sea ? ` <small>+ ${fmtP(sea)}</small>` : ''}</td><td>${m ? `${n1(m.t)} t` : '—'}</td><td>${fmtP(Math.round(B.factor * 100))} % au plus</td><td>${m ? hNeg(m.profit) : '—'}</td><td>${eN(B.cash)}</td></tr>`; }).join('')}</table>`
    + (P.length < 2 ? '<p class="warn">Il faut deux ports fluviaux : un pour charger, un pour décharger.</p>' : D < RIVER.enter * per ? `<p class="sub">Un patron se lance quand le fleuve demande ${n1(RIVER.enter * per)} t par semaine, de quoi remplir ${fmt(RIVER.enter)} chalands, et que la flotte ne suffit plus.</p>` : '') + (S.cash < 1000 ? `<p>${S.cash < 0 ? `<span class="warn">La caisse de la ${RIVER.name} est vide : elle ne peut plus commander de chalands.</span> ` : ''}${button('river-fund', `Verser ${eN(RIVER.capital)} de capital à la Société`, 'class="small"')}</p>` : '');
  const ways = S ? `<h3>Les trajets</h3>${W.length ? `<table class="grid even free lt" data-limit="5"><tr><th>De</th><th>À</th><th>Portées</th><th>Prix du chaland</th><th>La charrette, sur le même trajet</th><th>Dernier voyage</th></tr>${W.map(([k, w]) => { const [p, q] = k.split('>').map(i => depotById(+i)); return `<tr><td>${nm(k.split('>')[0])}</td><td>${nm(k.split('>')[1])}</td><td>${n1(w.t)} t</td><td>${n1(w.v / Math.max(1e-9, w.t))} la tonne</td><td>${p && q ? `${n1(cart(p, q))} la tonne` : '—'}</td><td>${shortDate(w.last)}</td></tr>`; }).join('')}</table>` : '<p>Aucun voyage encore.</p>'}` : '';
  const ports = P.length ? `<h3>Les ports fluviaux, publics</h3><table class="grid even free lt" data-limit="6"><tr><th>Port</th><th>Quai, semaine passée</th><th>Caisse de son autorité</th><th>Entrepôt</th></tr>${P.map(d => `<tr><td>${esc(cityOnly(cellOf(d)))} <small>${cellName(d)}</small></td><td>${n1(d.quayLast || 0)} t <small>sur ${fmt(riverQuayT(d))}</small></td><td>${eN((centralState().accts['river:' + d.id] || { cash: 0 }).cash)}</td><td>${n1(stockTons(d))} t <small>sur ${eN(capacityOf(d))}</small></td></tr>`).join('')}</table><p class="sub">Chaque tonne chargée ou déchargée paie ${n1(RIVER.quay.fee)}, le même tarif pour tous les bateliers. Les dockers sont payés là-dessus ; avec le reste, l’autorité bâtit un appontement quand son quai reste plein ${fmt(RIVER.quay.weeks)} semaines.</p>` : '';
  const L = railLines(), F = state.odFlows ? Object.entries(state.odFlows.last || {}).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, t]) => { const [p, q] = k.split('>').map(s => { const [x, y] = s.split(',').map(Number); return cellAt(x, y); }); return { p, q, t, near: Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 2 }; }) : [];
  const r = `<h3>Chemins de fer</h3>${L.length ? `<table class="grid even free lt"><tr><th>Ligne</th><th>Longueur</th><th>Gares</th><th>Locomotives</th><th>Wagons</th><th>Mois dernier</th><th>Résultat</th><th>Caisse</th></tr>${L.map(x => { const m = x.months[x.months.length - 1]; return `<tr><td>${esc(x.name)}</td><td>${fmt(Math.round(x.km))} km</td><td>${fmt(x.stations.length)}</td><td>${fmtP(x.locos)}</td><td>${fmtP(x.wagons)}</td><td>${m ? `${n1(m.t)} t` : '—'}</td><td>${m ? hNeg(m.profit) : '—'}</td><td>${eN(x.cash)}</td></tr>`; }).join('')}</table>` : `<p>Aucune ligne. Le ministère en propose une quand ${fmt(RAIL.volumeT)} t par mois passent entre deux endroits.</p>`}`
    + (F.length ? `<h4>Les plus gros flux du mois passé</h4><table class="grid even free lt"><tr><th>De</th><th>À</th><th>Par mois</th><th></th></tr>${F.map(f => `<tr><td>${esc(cityOnly(f.p))} <small>${cellName(f.p)}</small></td><td>${esc(cityOnly(f.q))} <small>${cellName(f.q)}</small></td><td>${n1(f.t)} t</td><td>${f.near ? '<small>trop proche pour une ligne</small>' : f.t >= RAIL.volumeT ? '<span class="pos">assez pour une ligne</span>' : `${fmtP(f.t / RAIL.volumeT * 100)} % de ce qu’il faut`}</td></tr>`).join('')}</table>` : '');
  return finSplit(a + ports, ways + r, 'half');
}
// ---------- Stocks : tout le pays, ou un district ; la part de la réserve ----------
function stocksPageHtml() {
  const all = warehouses(), dk = w => { const d = districtOf(cellAt(w.x, w.y)); return d ? String(d.id) : '0'; }, keys = [...new Set(all.map(dk))], cur = keys.includes(String(ui.stDist)) ? String(ui.stDist) : '', D = cur ? all.filter(w => dk(w) === cur) : all, isRes = w => whOwner(w) === 'reserve';
  const name = k => k === '0' ? 'Hors district' : districtById(Number(k)).name, res = g => cur ? D.filter(isRes).reduce((t, w) => t + Math.max(0, w.stock[g] || 0), 0) : Math.min((reserveState().goods[g] || { qty: 0 }).qty || 0, D.reduce((t, w) => t + Math.max(0, w.stock[g] || 0), 0));
  const G = stockGoods().map(g => ({ g, q: D.reduce((t, w) => t + Math.max(0, w.stock[g] || 0), 0) })).filter(x => x.q >= 0.5).map(x => ({ ...x, r: res(x.g), use: weeklyUse(x.g), v: x.q * marketPrice(x.g) })).sort((a, b) => b.v - a.v), room = D.reduce((t, w) => t + capacityOf(w), 0), held = D.reduce((t, w) => t + stockTons(w), 0), rv = G.reduce((t, x) => t + x.r * marketPrice(x.g), 0), tv = G.reduce((t, x) => t + x.v, 0);
  const h = (keys.length > 1 ? ecoTabs('stDist', [['', 'Tout le pays'], ...keys.map(k => [k, name(k)])], cur) : '') + finTile([['En stock', `${eN(held)} t`], ['Place', `${eN(room)} t`], ['Rempli', `${fmtP(room > 0 ? held / room * 100 : 0)} %`, held > room * 0.9 ? 'neg' : ''], ['Valeur', eN(tv)], ['Dont la réserve', rv >= 0.5 ? `${fmtP(rv / tv * 100)} %` : 'rien']]);
  const t = `<h3>Ce qui est en stock</h3>${G.length ? `<table class="grid even free one" data-limit="14"><tr><th>Bien</th><th>En stock</th><th>Réserve</th>${cur ? '' : '<th>Tient</th>'}<th>Valeur</th></tr>${G.map(x => { const w = x.use > 1e-6 ? x.q / x.use : null; return `<tr><td>${GOODS[x.g].name}</td><td>${eQ(x.q)} <small>${GOODS[x.g].unit}</small></td><td>${x.r >= 0.5 ? `${fmtP(x.r / x.q * 100)} %` : '—'}</td>${cur ? '' : `<td class="${w !== null && w < ALERTS.shortageWeeks ? 'neg' : ''}">${w === null ? '—' : w > 104 ? 'plus de 2 ans' : `${eQ(w)} sem.`}</td>`}<td>${eN(x.v)}</td></tr>`; }).join('')}</table>` : '<p>Rien en stock.</p>'}`;
  const own = w => { const o = whOwner(w); return o === 'port' && portAt(w) ? entLink('port:' + w.id, 'l’autorité portuaire') : o === 'snd' ? entLink('snd', 'la Société de distribution') : o === 'port' || o === 'border' ? 'zone de transit' : WH_OWNER_NAME[o] || 'une maison de commerce'; };
  const b = `<h3>Par entrepôt</h3><table class="grid even free" data-limit="14"><tr><th>Entrepôt</th><th>Propriétaire</th><th>En stock</th><th>Rempli</th></tr>${D.slice().sort((p, q) => stockTons(q) / (capacityOf(q) || 1) - stockTons(p) / (capacityOf(p) || 1)).map(w => { const f = stockTons(w) / (capacityOf(w) || 1); return `<tr><td>${esc(w.name)}${codeBeside(w)}</td><td>${own(w)}</td><td>${eN(stockTons(w))} t</td><td class="${f > ALERTS.pileFill ? 'neg' : ''}">${fmtP(f * 100)} %</td></tr>`; }).join('')}</table><p class="sub">Un entrepôt s’agrandit depuis la fiche de son propriétaire.</p>`;
  return h + finSplit(t, b, 'half');
}
// ---------- Entreposage : les entrepôts loués à la Société de distribution, et ceux que les entreprises de travaux se partagent ----------
function storagePageHtml() {
  const L = storages(), K = BTP.storage, live = L.filter(b => b.depot), S = state.worksStores || [], nm = id => esc((btpFirm(id) || { name: '—' }).name), cost = typeCost('warehouse') * worksRatio(), z = worksOpen() ? storageLead(cost) : null, due = L.reduce((t, b) => t + b.due, 0);
  const h = finTile([['Entrepôts loués', live.length ? fmt(live.length) : 'aucun'], ['Loyers par mois', eN(live.reduce((t, b) => t + b.rent, 0))], ['Loyers en retard', eN(due), due >= 1 ? 'neg' : ''], ['Placé par l’Épargne populaire', eN(storagePool())], ['Un entrepôt neuf coûte', eN(cost)]]);
  const a = `<h3>Loués à la Société de distribution</h3>${L.length ? `<table class="grid even free tnl" data-limit="10"><tr><th>Entrepôt</th><th>Bâti et géré par</th><th>Avec</th><th>Loyer par mois</th><th>Fin du contrat</th></tr>${L.map(b => `<tr><td>${esc(b.name)}</td><td>${nm(b.lead)} <small>${fmtP(b.by[0].s * 100)} %</small></td><td>${b.by.slice(1).map(q => `${esc(holderName(q.k))} <small>${fmtP(q.s * 100)} %</small>`).join('<br>') || '—'}</td><td>${b.depot ? eN(b.rent) : '<small>en chantier</small>'}</td><td>${b.until ? shortDate(b.until) : '—'}</td></tr>`).join('')}</table>` : '<p>Aucun entrepôt n’est loué.</p>'}<p class="sub">Une entreprise de travaux bâtit l’entrepôt à ses frais et le loue ${fmt(K.years)} ans, à loyer fixe. Au bout du contrat, il est à la Société de distribution.</p><p>${z ? `Le prochain entrepôt commandé pour la Société serait bâti et loué par <b>${esc(z.a.name)}</b>.` : 'Personne n’a de quoi bâtir et louer un entrepôt aujourd’hui : l’État paie le prochain.'}</p>`;
  const b = `<h3>Partagés entre entreprises de travaux</h3>${S.length ? `<table class="grid even free tnl" data-limit="10"><tr><th>Où</th><th>À qui</th><th>Qui y loue</th></tr>${S.map(s => { const T = s.by.filter(x => x.rent); return `<tr><td>${PROG.regions[s.R]}${s.depot ? '' : ' <small>en chantier</small>'}</td><td>${s.by.filter(x => x.s > 0).map(x => `${nm(x.a)} <small>${fmtP(x.s * 100)} %</small>`).join('<br>')}</td><td>${T.map(x => `${nm(x.a)} <small>${eN(x.rent)} par mois</small>`).join('<br>') || '—'}</td></tr>`; }).join('')}</table>` : '<p>Aucun.</p>'}<p class="sub">Une bâtisseuse met les murs ; une loueuse garde son argent pour ses chantiers et paie sa place.</p>`;
  return h + finSplit(a, b, 'half');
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
    const sells = R.sells === 'all' ? 'de tout, à ses prix' + (found.length ? ' ; ' + found.join(', ') : '') : found.length ? found.join(', ') : 'aucun contrat';
    html += `<tr><td>${R.name}</td><td>${R.mode === 'sea' ? 'mer' : 'terre'}</td><td>${fmt(orderedLeadWeeks(r))} sem.${orderWeeks(r) ? ` <small>dont ${fmt(orderWeeks(r))} pour commander</small>` : ''}</td><td>${fmt(R.freightPerTon)}${R.mode === 'land' ? ' + route' : ''}</td><td>${sells}</td><td>${routeOpen(r) ? 'ouverte' : `<span class="warn">fermée : ${R.mode === 'sea' ? '' : r === 'irin' ? 'ni poste ni transit' : !postOf(r) ? (tradeAccord(r) ? 'pas de poste juxtaposé' : 'pas d’accord de commerce') : !tradeAccord(r) ? 'pas d’accord de commerce' : 'route fermée (guerre)'}</span>`}</td><td>${postCell(r)}</td></tr>`;
  }
  html += '</table>' + note(`Transport terrestre : ${fmt(LAND.costPerTonKm)} par tonne et par km. Pour un site du nord, la frontière est souvent moins chère que le port.`);

  return html;
}

// Commerce › Importations › Commande spéciale : ce que l'État commande lui-même, avec ce que le pays a et consomme déjà
function specialOrderHtml() {
  if (!hqBuilt('commerce')) return `<h3>Commande spéciale</h3><p><span class="stamp">Bloqué</span> Pas de commande spéciale tant que le Commerce n’a pas son siège (${PROJECTS[hqType('commerce')].name.toLowerCase()}).</p>`;
  const special = Object.keys(GOODS).filter(g => !GOODS[g].well && !GOODS[g].migrants && !GOODS[g].exportOnly && !GOODS[g].noTrade);
  const canRes = !!reserveStoreOf(ui.spGood) && reserveState().agency, dest = canRes && ui.spDest === 'reserve' ? 'reserve' : 'market';
  const held = {}; for (const z of stateSites()) for (const g in z.paid) if (z.paid[g] > 0.05) { const h = held[g] = held[g] || { q: 0, c: 0 }; h.q += z.paid[g]; h.c += z.paidCost[g] || 0; }
  const sea = {}; for (const s of state.ships) if (s.owner === 'state' && !commissionShip(s) && s.status !== 'done' && !GOODS[s.good].migrants && !GOODS[s.good].fleet) { const k = s.good + (s.forReserve ? '|r' : '|m'), o = sea[k] = sea[k] || { q: 0, d: s.arriveDay }; o.q += s.qty; o.d = Math.min(o.d, s.arriveDay); }
  const rows = Object.entries(held).map(([g, h]) => `<tr><td>${GOODS[g].name}</td><td>${eQ(h.q)} ${GOODS[g].unit}</td><td>${fmt(h.c / h.q)}</td><td>en vente à ${fmt(statePrice(g))}</td></tr>`).join('') + Object.entries(sea).map(([k, o]) => { const [g, w] = k.split('|'); return `<tr><td>${GOODS[g].name}</td><td>${eQ(o.q)} ${GOODS[g].unit}</td><td>—</td><td>${o.d > state.day ? `en mer, le ${shortDate(o.d)}` : 'au port, à décharger'}${w === 'r' ? ', pour la réserve' : ''}</td></tr>`; }).join('');
  const mine = rows ? `<h4>Les commandes de l’État</h4><table class="grid even" data-limit="8"><tr><th>Bien</th><th>Quantité</th><th title="Ce que l’unité a coûté, rendue au port.">Payé l’unité</th><th>Où elle en est</th></tr>${rows}</table>` : '';
  return `<h3>Commande spéciale</h3><div class="form"><select id="spGood">${special.map(g => `<option value="${g}" ${g === ui.spGood ? 'selected' : ''}>${GOODS[g].name}</option>`).join('')}</select><input id="spQty" type="number" min="1" step="1" value="${ui.spQty}"><select id="spDest"><option value="market"${dest === 'market' ? ' selected' : ''}>pour le marché</option><option value="reserve"${dest === 'reserve' ? ' selected' : ''}${canRes ? '' : ' disabled'}>pour la réserve${canRes ? '' : ' (pas d’entrepôt)'}</option></select>${button('special-order', 'Commander')}</div><div id="spStock"></div><p class="quote" id="spQuote"></p><p><small>Le Trésor paie, sur le compte Investissement. Pour le marché, il revend au prix de la bourse et l’argent lui revient.</small></p>${mine}`;
}
function updateQuotes() {
  const el = document.getElementById('spQuote');
  if (!el) return;
  { const box = document.getElementById('spStock'), g = ui.spGood, b = goodNeed(g), stock = physicalStock(g), sea = state.ships.filter(x => x.good === g).reduce((t, x) => t + x.qty, 0), u = GOODS[g].unit;
    if (box) box.innerHTML = finTile([['En stock dans le pays', stock < 0.05 ? 'rien' : `${eQ(stock)} ${u}`, stock < 0.05 ? 'neg' : ''], ['Consommé par mois', b.need < 0.05 ? 'rien' : `${eQ(b.need)} ${u}`], ['Produit par mois', b.prod < 0.05 ? 'rien' : `${eQ(b.prod)} ${u}`], ['En mer ou en route', sea < 0.05 ? 'rien' : `${eQ(sea)} ${u}`], ['Le stock tient', b.need < 0.05 ? '—' : stock / b.need * WEEKS_PER_MONTH > 52 ? 'plus d’un an' : `${fmtP(stock / b.need * WEEKS_PER_MONTH)} semaines`, b.need >= 0.05 && stock / b.need * WEEKS_PER_MONTH < 4 ? 'neg' : '']]); }
  const qty = Math.floor(Number(ui.spQty));
  if (!(qty > 0)) { el.textContent = 'Quantité invalide.'; return; }
  const q = importQuote(ui.spGood, qty);
  const short = q.cost > spendableCapital();
  el.innerHTML = `${cargo(ui.spGood, qty)}${tonsNote(ui.spGood, qty)} · de ${ROUTES[q.route].name} : coût ${fmt(q.cost)} (dont fret ${fmt(q.freight)}, douane ${fmt(q.customs)}) · arrivée le ${shortDate(q.arriveDay)}` + (short ? `<br><span class="warn">${NO_CAPITAL}</span>` : '');
}
// Commerce › Importations › Qui importe : le monopole, celui qui le tient, et les dérogations une à une (27 décembre 2026)
const DEROG_TIP = 'Accordée : elle importe pour son usage.\nLimitée : une valeur au plus par mois, au prix mondial.\nRetirée : elle n’importe plus et achète au marché du pays. Ce qui est en mer arrive.';
function importerList() {
  const L = btpAll().map(a => ({ k: 'works:' + a.id, n: a.name, use: a.btp.shop ? 'son atelier' : 'ses chantiers', end: a.public ? 'avec l’Office' : a.guest || a.home ? 'à son départ' : 'à sa fermeture' }));
  for (const h of houseList()) if (h.status === 'open') L.push({ k: houseKey(h.c), n: cap1(houseName(h.c)), use: 'vendre ici', end: 'à son départ' });
  if (state.snt) L.push({ k: 'snt', n: NATIONAL_TRANSPORT.name, use: 'ses charrettes', end: 'jamais' });
  if (state.stf) L.push({ k: 'stf', n: boatName(state.stf), use: 'ses chalands', end: 'jamais' });
  for (const B of boats()) L.push({ k: 'boat:' + B.id, n: boatName(B), use: 'ses chalands', end: 'à son départ' });
  for (const r of railLines()) L.push({ k: 'rail:' + r.id, n: r.name || 'Chemin de fer', use: 'ses locomotives et wagons', end: 'avec la ligne' });
  return L;
}
function importersHtml() {
  const B = impBook(), v = x => x >= 0.5 ? fmt(Math.round(x)) : '—', C = concOf(), free = C ? concFree() : '', L = importerList().sort((a, b) => (B.year[b.k] || 0) - (B.year[a.k] || 0)), D = L.reduce((t, x) => t + (B.year[x.k] || 0), 0);
  const top = k => Object.entries(B.g[k] || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => GOODS[g].name.toLowerCase()).join(', ') || '—';
  const line = x => { const S = derogOf(x.k), st = S ? S.st : 'on'; return `<tr><td>${x.n}</td><td>${x.use}</td><td>${top(x.k)}</td><td>${v(B.m[x.k])}</td><td>${v(B.year[x.k])}</td><td><select data-derog="${x.k}">${Object.entries(DEROG).map(([k, n]) => `<option value="${k}"${k === st ? ' selected' : ''}>${n}</option>`).join('')}</select>${st === 'cap' ? ` <input type="number" min="0" step="100" value="${Math.round(S.cap)}" data-derog-cap="${x.k}" class="small wide" title="valeur au plus par mois">` : ''}</td><td>${x.end}</td></tr>`; };
  return finTile([['Le monopole d’État', C ? cap1(concName(C.who)) : 'Société publique'], [`La Société, en ${B.y}`, v(B.year.snd)], [`L’État lui-même, en ${B.y}`, v(B.year.state)], [`Par dérogation, en ${B.y}`, v(D)], ...(C ? [['Deux semaines de vivres', free ? 'suspendu' : C.foodLow ? 'pas tenu' : 'tenu', C.foodLow && !free ? 'neg' : '']] : [])])
    + (free ? `<p><small>${cap1(free)} : ${concName(C.who)} n’a pas à tenir son stock.</small></p>` : '')
    + `<table class="grid even imps" data-limit="12"><tr><th>Dérogation</th><th>Pour</th><th>Ses premiers biens</th><th title="Au prix mondial.">Ce mois</th><th title="Au prix mondial.">En ${B.y}</th><th title="${esc(DEROG_TIP)}">Elle est</th><th>Prend fin</th></tr>${L.map(line).join('')}</table>`
    + `<p><small>La Société de distribution importe pour tous les autres : les entreprises et les commerçants passent par elle, avec une licence. ${goBtn('Licences', 'commerce', 'Importations', 'Licences d’importation')} · ${goBtn('Fermer ou plafonner un bien', 'commerce', 'Importations', 'Politique commerciale')}</small></p>`;
}
