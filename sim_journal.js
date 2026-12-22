'use strict';
// Rasi – journal des choix : audit et équilibrage, relevés, bilans annuels, export CSV.


// ================= Journal des choix (audit et équilibrage) =================
// Chaque choix du joueur est noté avec la date et l'état du pays ; chaque 1er janvier, une ligne de bilan.
function recordChoice(category, choice, result = '') {
  const a = weeklyAccounts();
  const hs = state.hh;
  state.choices = state.choices || [];
  state.choices.push({
    day: state.day, category, choice, result,
    treasury: Math.round(state.treasury), current: Math.round(currentBalance()), monthly: Math.round(financingNeed()), ownMonth: Math.round(a.own * WEEKS_PER_MONTH),
    pop: Math.round(totalPopulation()), coverage: Math.round(coverageShare() * 100), unemployment: Math.round(unemploymentRate() * 100),
    food: hs ? Math.round(hs.coverage * 100) : 100, reserve: Math.round(state.debt.reserve),
    debt: Math.round(state.debt.bonds.reduce((t, b) => t + b.principal, 0)),
    entCash: Math.round(Object.values(state.enterprises).reduce((t, e) => t + e.cash, 0)),
    firms: (state.firms || []).filter(x => !x.closed).length,
    gdp12: Math.round(gdpYear()),
    ...choiceSnapshot(),
  });
  const c = state.choices[state.choices.length - 1];
  if (typeof cloudEvent === 'function') cloudEvent('choix', { category, choice, result, pop: c.pop, treasury: c.treasury }); // lot BV4-1 : partie en ligne
}
// Patch 2, lot 9 : prix et salaires, prix intérieurs, travail, commerce, production et échanges, quai, entreprises, relations
function choiceSnapshot() {
  const H = state.hh, G = H ? H.groups : null, cpi = priceIndex(), inf = inflationYear();
  const res = G ? ['founders', 'migrants'].reduce((t, k) => ({ a: t.a + (G[k].actives || 0), u: t.u + (G[k].unemployed || 0) }), { a: 0, u: 0 }) : { a: 0, u: 0 };
  const price = g => state.prices && state.prices[g] ? marketPrice(g) : null;
  const cover = g => { const I = (state.priceInfo || {})[g]; return I && Number.isFinite(I.cover) ? I.cover : null; };
  const tw = state.tradeWeeks || [], qw = state.quayWeeks || [];
  const markets = Object.values(state.markets || {});
  const qcap = qw.reduce((t, w) => t + w.cap, 0);
  return {
    cpi: cpi * 100, inflation: inf === null ? null : inf * 100, wageIndex: (state.wageIndex || 1) * 100, realWage: (state.wageIndex || 1) / Math.max(1e-9, cpi) * 100,
    prices: Object.fromEntries(['food', 'rawWood', 'sawnWood', 'fish'].map(g => [g, { p: price(g), c: cover(g) }])),
    actives: H ? Math.round(H.actives) : null, salaried: H ? Math.round(H.employed) : null, indep: H ? Math.round(H.independents) : null, unemployed: H ? Math.round(H.unemployed) : null,
    resUnemp: res.a ? res.u / res.a * 100 : 0, contract: Math.round(groupActives(state.groups.contract)),
    merchants: merchantCount(), negociants: negociantCount(), placesUsed: markets.reduce((t, m) => t + placesUsed(m), 0), placesTotal: markets.reduce((t, m) => t + placesTotal(m), 0),
    prod: Object.fromEntries(['food', 'rawWood', 'sawnWood'].map(g => [g, goodMonth(g).prod])),
    exportsMonth: tw.reduce((t, w) => t + w.exp, 0), importsMonth: tw.reduce((t, w) => t + w.imp, 0),
    quayUse: qcap ? qw.reduce((t, w) => t + w.used, 0) / qcap * 100 : null,
    firmsLoss: (state.firms || []).filter(x => !x.closed && (x.lossMonths || 0) >= 3).length, friches: friches().length,
    relations: { ...state.relations },
  };
}
const offerText = o => !o ? 'offre' : o.renewal ? 'renouvellement : ' + offerText({ ...o, renewal: false }) : o.kind === 'transit' ? `accord de transit avec ${MARKETS[o.country].name} : ${fmt(o.fee * 100)} % sur ${fmt(o.years)} ans` : o.kind === 'agreement' ? `accord commercial avec ${MARKETS[o.country].name} : ${agreementText(o)}` : o.kind === 'loan' ? `prêt de ${MARKETS[o.country].name} : ${fmt(o.amount)} sur ${fmt(o.years)} ans, mensualité ${fmt(o.monthly)}` : o.kind === 'buyer'
  ? `${MARKETS[o.country].name} achète ${cargo(o.good, o.monthly)} / mois à ${fmt(o.price)}`
  : `${MARKETS[o.country].name} vend ${GOODS[o.good].name.toLowerCase()} à ${fmt(o.factor * 100)} % du prix mondial`;
// Ce que dit un bouton d'action, avant qu'il ne change l'état (catégorie, choix) ; rien pour la navigation
function describeAction(b) {
  const id = Number(b.dataset.id), p = projectById(id), d = state.dossiers.find(x => x.id === id), o = state.offers.find(x => x.id === id);
  switch (b.dataset.action) {
    case 'reserve-release': return ['Commerce', `réserve stratégique : déblocage à la main de ${GOODS[b.dataset.good].name.toLowerCase()}`];
    case 'prepare': return ['Chantiers', `préparer : ${PROJECTS[b.dataset.type].name}`];
    case 'launch': {
      if (!p) return null;
      if (p.status !== 'draft' || p.type === 'road') return ['Chantiers', `lancer : ${p.name} en ${cellName(p)}`];
      const L = orderLines(p).filter(l => l.qty > 0), n = L.reduce((t, l) => t + l.qty, 0);
      const w = p.name.toLowerCase().split(' '), name = n < 2 ? w.join(' ') : w.length === 2 ? w.map(x => /s$/.test(x) ? x : x + 's').join(' ') : [w[0] + (/s$/.test(w[0]) ? '' : 's'), ...w.slice(1)].join(' '); // « fermes vivrières »
      return ['Chantiers', `commande : ${fmt(n)} ${name}, ${L.map(l => `${cellName(cellAt(l.x, l.y))}${L.length > 1 || l.qty > 1 ? ' × ' + fmt(l.qty) : ''}`).join(', ')}`];
    }
    case 'cancel-project': return p && ['Chantiers', `abandonner : ${p.name}`];
    case 'dossier-accept': return d && [bureauName(d.ministry), `dossier ${d.acceptLabel ? d.acceptLabel.toLowerCase() : 'accepté'} : ${d.title}`];
    case 'dossier-postpone': return d && [bureauName(d.ministry), `dossier reporté : ${d.title}`];
    case 'dossier-refuse': return d && [bureauName(d.ministry), `dossier ${d.refuseLabel ? d.refuseLabel.toLowerCase() : 'refusé'} : ${d.title}`];
    case 'survey': return ['Économie', `étude détaillée en ${cellName(cellAt(Number(b.dataset.x), Number(b.dataset.y)))}`];
    case 'study-checked': return ['Économie', `études détaillées : ${[...document.querySelectorAll('[data-study-pick]:checked')].map(x => cellName(state.cells[Number(x.dataset.studyPick)])).join(', ')}`];
    case 'camp-start': { const box = b.closest('[data-camp-box]'); const r = box && box.querySelector('[data-camp-radius]'), t = box && box.querySelector('[data-camp-target]');
      const d = b.dataset.district && (state.districts || []).find(x => x.id === Number(b.dataset.district));
      return ['Économie', `campagne de reconnaissance ${d ? d.name : `autour de ${cellName(cellAt(Number(b.dataset.x), Number(b.dataset.y)))}, rayon ${r ? r.value : 1}`}${t && t.value ? `, ${DEPOSITS[t.value].toLowerCase()} d’abord` : ''}`]; }
    case 'camp': { const k = prospectState().campaigns.find(x => x.id === id); return k && ['Économie', `campagne ${k.name} : ${{ pause: 'mise en pause', resume: 'reprise', stop: 'arrêtée' }[b.dataset.op]}`]; }
    case 'camp-keep': return p && ['Travaux publics', `garder le camp : ${p.name}`];
    case 'camp-remove': return p && ['Travaux publics', `démonter le camp : ${p.name}`];
    case 'special-order': return ['Commerce', `commande spéciale : ${cargo(ui.spGood, Math.floor(Number(ui.spQty)) || 0)}`];
    case 'launch-mission': return ['Relations extérieures', `mission vers ${MARKETS[ui.mission.country].name} : ${ui.mission.kind === 'agreement' ? 'accord commercial' : ui.mission.kind === 'study' ? 'étude de marché' : ui.mission.kind === 'transit' ? 'accord de transit' : ui.mission.kind === 'credit' ? `crédit de ${fmt(ui.mission.amount || 20000)}` : ui.mission.kind === 'explore' ? 'prospection libre' : ui.mission.kind === 'sell' ? `vendre ${cargo(ui.mission.good, ui.mission.monthly)} / mois${ui.mission.price ? ' à ' + fmt(ui.mission.price) : ''}` : `acheter ${GOODS[ui.mission.good].name.toLowerCase()} à ${fmt((ui.mission.factor || 0.9) * 100)} %`}`];
    case 'agreement-contract': toast(contractUnderAgreement(id, btn.dataset.good) || 'Contrat signé'); break;
    case 'accept-offer': return ['Relations extérieures', `offre retenue : ${offerText(o)}`];
    case 'reject-offer': return ['Relations extérieures', `offre écartée : ${offerText(o)}`];
    case 'send-counter': return o && ['Relations extérieures', `contre-proposition à ${MARKETS[o.country].name} : ${askText(o, readCounterForm(o))}`];
    case 'research-start': { const k = b.dataset.tech, f = (ui.rs || {})[k] || {}, n = Number(b.dataset.teams || f.teams || 1), pace = b.dataset.pace || f.pace || 'normal'; return ['Recherche', `programme de recherche : ${TECHS[k].name}, ${teamsLabel(n)}, rythme ${paceLabel(pace)} (tutelle : ${bureauName(techMinistry(k))})`]; }
    case 'research-stop': { const k = b.dataset.tech; return [bureauName(techMinistry(k)), `programme arrêté : ${TECHS[k].name}`]; }
    case 'modernize': return ['Économie', `moderniser : ${ENTERPRISES[b.dataset.type].name}`];
    case 'ent-link': return ['Finances', `${ENTERPRISES[b.dataset.type].name} : ${b.dataset.kind === 'opex' ? 'exploitation' : 'agrandissements'} ${entLinked(b.dataset.type, b.dataset.kind) ? 'débranchés' : 'rebranchés'} du Trésor`];
    case 'atelier-priority': return ['Industrie', +b.dataset.k ? `priorité des commandes aux Ateliers : ${ATELIERS.priorities[+b.dataset.k].toLowerCase()}` : 'priorité des commandes aux Ateliers levée'];
    case 'transport-decree': return ['Transports', +b.dataset.k ? `ordre public de priorité : ${TRANSPORT_CLASSES[+b.dataset.k].toLowerCase()}` : 'ordre public de priorité levé'];
    case 'recapitalize-ent': return ['Économie', `recapitaliser : ${b.dataset.type === 'snt' ? NATIONAL_TRANSPORT.name : ENTERPRISES[b.dataset.type].name} (+${fmt(ENT_RECAP)})`];
    case 'recapitalize': {
      const want = Number(b.dataset.amount) > 0 ? Math.round(Number(b.dataset.amount)) : DISTRIBUTION.recapital, room = Math.max(0, Math.floor(spendableCapital())), amount = Math.min(want, room);
      if (!(amount > 0)) { toast(NO_CAPITAL); break; }
      state.snd.cash += amount; state.snd.capital += amount; state.snd.recapitalized += amount;
      state.pendingCapital += amount;
      addLog(`Le Trésor recapitalise la ${DISTRIBUTION.name} : +${fmt(amount)}${amount < want ? ` (le Trésor ne pouvait pas verser les ${fmt(want)} demandés)` : ''}.`);
      toast(amount < want ? `Société recapitalisée de ${fmt(amount)} seulement : le Trésor ne peut pas verser ${fmt(want)}` : 'Société recapitalisée');
      break;
    }
    case 'recruit-diplomat': return ['Relations extérieures', 'recruter un envoyé'];
    case 'prio-up': case 'prio-down': return p && ['Travaux publics', `priorité ${b.dataset.action === 'prio-up' ? 'relevée' : 'abaissée'} : ${p.name}`];
    case 'corps-dismiss': return ['Travaux publics', 'renvoyer le personnel de chantier'];
    case 'corps-recall': return ['Travaux publics', 'rappeler le personnel de chantier'];
    case 'license': { const l = (state.licenses || []).find(x => x.id === id); const sh = licenseShareOf(b); return l && Number.isFinite(sh) && ['Commerce', `licence ${sh >= 1 ? 'accordée' : sh > 0 ? `accordée à ${fmt(sh * 100)} %` : 'refusée'} : ${l.name}, ${GOODS[l.good].name.toLowerCase()}, ${cargo(l.good, l.qty)} demandés`]; }
    case 'end-contract': { const c = state.contracts.find(x => x.id === id); return c && ['Commerce', `résilier le contrat : ${MARKETS[c.partner].name}, ${GOODS[c.good].name.toLowerCase()}`]; }
    case 'staff-max': { const f = facilityById(id); for (const q of staffKeys(FACILITIES[f.type])) f.wanted[q] = maxOf(f, q); break; } // contremaîtres compris
    case 'expand-site': { const f = facilityById(id); return f && ['Économie', `agrandir : ${facilityName(f)}`]; }
    case 'sites-grow': return ['Économie', `agrandir d’un niveau ${fmtP(b.dataset.ids.split(',').length)} site(s) de ${ENTERPRISES[b.dataset.type].name}`];
    case 'sites-modernize': return ['Économie', `moderniser ${fmtP(b.dataset.ids.split(',').length)} site(s) de ${ENTERPRISES[b.dataset.type].name}`];
    case 'friche-takeover': { const f = facilityById(id); return f && ['Économie', `reprendre en régie : ${facilityName(f)} (${fmt(takeoverPrice(f))})`]; }
    case 'friche-demolish': { const f = facilityById(id); return f && ['Économie', `démolir : ${facilityName(f)}`]; }
    case 'demolish-site': { const f = facilityById(id); return f && ['Économie', `démolir : ${facilityName(f)}`]; }
    case 'demolish-warehouse': case 'demolish-port': { const w = depotById(id); return w && ['Transports', `démolir : ${w.name}`]; }
    case 'expand-warehouse': { const w = depotById(id); return w && ['Commerce', `agrandir : ${w.name}`]; }
    case 'expand-port': { const w = depotById(id); return w && ['Transports', `bâtir un quai : ${w.name}`]; }
    case 'agreement-contract': return ['Commerce', `contrat sous accord : ${GOODS[b.dataset.good].name.toLowerCase()}`];
    case 'recapitalize': return ['Commerce', `recapitaliser la ${DISTRIBUTION.name} : +${fmt(Number(b.dataset.amount) > 0 ? Number(b.dataset.amount) : DISTRIBUTION.recapital)}`];
    case 'staff-max': { const f = facilityById(id); return f && ['Économie', `effectif maximal de ${facilityName(f)}`]; }
  }
  return null;
}
// Ce que dit une saisie du volet (curseur, réglage, effectif) ; rien pour les filtres et les brouillons
function describeInput(t) {
  const v = t.type === 'checkbox' ? (t.checked ? 'oui' : 'non') : t.value;
  const ds = t.dataset;
  if (ds.budget) return ['Finances', `budget de fonctionnement ${bureauName(ds.budget)} : ${v} %`];
  if (ds.entCap) return ['Finances', ds.entCap === 'mode' ? `robinet des entreprises publiques : mode « ${WORKS_CAP_MODES[v] || v} »` : `robinet des entreprises publiques (${(WORKS_CAP_MODES[ds.entCap] || '').toLowerCase()}) : ${v}${ds.entCap === 'absolute' ? ' par an' : ' %'}`];
  if (ds.reserveTarget) return ['Commerce', `réserve stratégique : cible ${GOODS[ds.reserveTarget].name.toLowerCase()} : ${v} semaines`];
  if (ds.reserveAuto) return ['Commerce', `réserve stratégique : déblocage automatique ${GOODS[ds.reserveAuto].name.toLowerCase()} : ${v}`];
  if (ds.capKey) { const nm = ds.capKey === 'research' ? 'recherche' : 'réserve stratégique'; return ['Finances', ds.cap === 'mode' ? `plafond annuel de la ${nm} : mode « ${WORKS_CAP_MODES[v] || v} »` : `plafond annuel de la ${nm} (${(WORKS_CAP_MODES[ds.cap] || '').toLowerCase()}) : ${v}${ds.cap === 'absolute' ? ' par an' : ' %'}`]; }
  if (ds.worksCap) return ['Travaux publics', ds.worksCap === 'mode' ? `plafond de dépense : mode « ${WORKS_CAP_MODES[v] || v} »` : `plafond de dépense (${(WORKS_CAP_MODES[ds.worksCap] || '').toLowerCase()}) : ${v}${ds.worksCap === 'absolute' ? ' par an' : ' %'}`];
  if (ds.rate === 'entReserve') return ['Finances', `réserve de sécurité des entreprises publiques : ${v} mois`];
  if (ds.rate) return ['Finances', `${{ income: 'impôt sur les revenus', customs: 'douane à l’importation', dividend: 'dividende des entreprises publiques', corporate: 'impôt sur les sociétés' }[ds.rate] || ds.rate} : ${v} %`];
  if (ds.channel) return ['Intérieur', `canal ${{ bahari: 'colons de Bahari', visiwani: 'contrats de Visiwani', continent: 'migrants du continent' }[ds.channel]}, ${{ open: 'ouvert', subsidized: 'passage subventionné', renew: 'renouvellement', quotaPerYear: 'quota par an', qualPerYear: 'ouvriers qualifiés Q par an', years: 'durée (ans)', wage: 'salaire (%)' }[ds.field] || ds.field} : ${v}`];
  if (ds.carts) return ['Commerce', `charrettes de ${depotById(Number(ds.carts)).name} : ${v}`];
  if (ds.vocation) return ['Transports', `vocation de ${depotById(Number(ds.vocation)).name} : ${PORT_VOCATIONS[v] || v}`];
  if (ds.whVocation) return ['Transports', `vocation de ${depotById(Number(ds.whVocation)).name} : ${WAREHOUSE_VOCATIONS[v] || v}`];
  if (ds.whGood) return ['Transports', `${depotById(Number(ds.whGood)).name}, dédié ${GOODS[ds.good].name.toLowerCase()} : ${v}`];
  if (ds.exportGood) return ['Transports', `${depotById(Number(ds.exportGood)).name}, export ${GOODS[ds.good].name.toLowerCase()} : ${v}`];
  if (ds.sitesTarget) return ['Économie', `niveau visé pour ${fmtP(ds.sitesTarget.split(',').length)} site(s) de ${ENTERPRISES[ds.type].name} : ${v}`];
  if (ds.sitesStaff) return ['Économie', `${fxS('entDoctrine') === 'mixte' ? 'plancher' : 'effectif N'} de ${fmtP(ds.sitesStaff.split(',').length)} site(s) de ${ENTERPRISES[ds.type].name} : ${v}`];
  if (ds.corps) return ['Travaux publics', `corps des ouvriers ${ds.corps} : ${v}`];
  if (ds.schoolWanted) return ['Instruction publique', `départs par an vers l’établissement spécialisé : ${v}`];
  if (ds.worksTechs) return ['Travaux publics', `techniciens de chantier : ${v}`];
  if (ds.prospectTeams) return ['Économie', `équipes de prospection : ${v}`];
  if (ds.staff) return ['Économie', `effectif ${ds.q} de ${facilityName(facilityById(Number(ds.staff)))} : ${v}`];
  if (ds.staffMode) return ['Économie', `effectif de ${facilityName(facilityById(Number(ds.staffMode)))} : ${v === 'fixed' ? 'fixe' : 'automatique'}`];
  if (ds.staffMin) return ['Économie', `plancher d’effectif de ${facilityName(facilityById(Number(ds.staffMin)))} : ${v}`];
  if (ds.reserve) return ['Commerce', `réserve de ${GOODS[ds.good].name.toLowerCase()} à ${depotById(Number(ds.reserve)).name} : ${v}`];
  if (ds.policyRegime) return ['Commerce', `politique commerciale, ${TRADE_FAMILIES[ds.policyRegime].name.toLowerCase()} : ${TRADE_POLICY.regimes[v] || v}`];
  if (ds.policyCap) return ['Commerce', `politique commerciale, ${TRADE_FAMILIES[ds.policyCap].name.toLowerCase()} : plafond de ${v} par mois`];
  if (ds.policyDuty) return ['Commerce', `politique commerciale, ${TRADE_FAMILIES[ds.policyDuty].name.toLowerCase()} : douane ${v === '' ? 'au taux général' : v + ' %'}`];
  if (ds.policyWeeks) return ['Commerce', `politique commerciale, ${TRADE_FAMILIES[ds.policyWeeks].name.toLowerCase()} : stock de sécurité ${v} semaines`];
  return null;
}
// Bilan de l'année, le 1er janvier ; rappel en 1865, après cinq ans de mandat
function yearlyChoiceReview(prevYear) {
  recordChoice('Bilan annuel', `fin de l’année ${prevYear}`);
  annualEnterprisePayouts();
  annualReports(prevYear); // après la répartition : le dividende de l'année la comprend
  if (prevYear === 1864) {
    setSpeed(0);
    addLog('1865 : cinq ans de mandat. Le journal des choix est prêt à télécharger (bouton « Journal des choix »).');
    toast('1865 : journal des choix prêt à télécharger');
  }
}
// Téléchargement : un CSV lisible par un tableur (séparateur « ; »), avec l'état du pays à chaque choix
function choicesCsv() {
  const P = (g, k) => r => r.prices && r.prices[g] ? r.prices[g][k] : null;
  const cols = [['Date', r => shortDate(r.day)], ['Semaine', r => Math.floor(r.day / 7)], ['Catégorie', r => r.category], ['Choix', r => r.choice], ['Résultat', r => r.result],
    ['Trésorerie', r => r.treasury], ['Solde courant / mois', r => r.current ?? ''], ['Besoin de financement / mois', r => r.monthly], ['Recettes propres / mois', r => r.ownMonth], ['Population', r => r.pop],
    ['Couverture (%)', r => r.coverage], ['Chômage (%)', r => r.unemployment], ['Couverture alimentaire (%)', r => r.food],
    ['Réserve privée', r => r.reserve], ['Dette locale', r => r.debt], ['Trésorerie des entreprises publiques', r => r.entCash], ['Sociétés privées', r => r.firms], ['PIB (12 derniers mois)', r => r.gdp12 ?? ''],
    // Prix et salaires
    ['Indice des prix (100 en 1860)', r => r.cpi], ['Inflation sur 12 mois (%)', r => r.inflation], ['Indice des salaires (100 en 1860)', r => r.wageIndex], ['Salaire réel (indice)', r => r.realWage],
    // Prix intérieurs et couverture (semaines de demande)
    ...[['food', 'vivres (le sac)'], ['rawWood', 'bois brut (la t)'], ['sawnWood', 'planches (la t)'], ['fish', 'poisson (le kg)']].flatMap(([g, l]) => [[`Prix intérieur ${l}`, P(g, 'p')], [`Couverture ${l.split(' (')[0]} (semaines)`, P(g, 'c')]]),
    // Travail
    ['Actifs', r => r.actives], ['Salariés', r => r.salaried], ['Indépendants', r => r.indep], ['Chômeurs', r => r.unemployed], ['Chômage des résidents (%)', r => r.resUnemp], ['Contractuels', r => r.contract],
    // Commerce
    ['Commerçants', r => r.merchants], ['Négociants', r => r.negociants], ['Places de marché occupées', r => r.placesUsed], ['Places de marché (total)', r => r.placesTotal],
    // Production et échanges
    ['Production du mois : vivres (sacs)', r => r.prod ? r.prod.food : null], ['Production du mois : bois brut (t)', r => r.prod ? r.prod.rawWood : null], ['Production du mois : planches (t)', r => r.prod ? r.prod.sawnWood : null],
    ['Exportations du mois (valeur)', r => r.exportsMonth], ['Importations du mois (valeur)', r => r.importsMonth],
    // Port, entreprises
    ['Usage du quai sur le mois (%)', r => r.quayUse], ['Sociétés privées en perte depuis 3 mois ou plus', r => r.firmsLoss], ['Friches', r => r.friches],
    // Relations : une colonne par pays
    ...Object.keys(MARKETS).map(c => [`Relation ${MARKETS[c].name}`, r => r.relations ? r.relations[c] : null])];
  // Nombres à la française : virgule décimale, 2 décimales au plus, sans séparateur de milliers
  const num = v => typeof v === 'number' ? (Number.isFinite(v) ? String(Math.round(v * 100) / 100).replace('.', ',') : '') : v;
  const cell = v0 => { const v = num(v0); const t = String(v ?? ''); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const lines = [cols.map(c => c[0]).join(';'), ...(state.choices || []).map(r => cols.map(c => cell(c[1](r))).join(';'))];
  return '\ufeff' + lines.join('\r\n');
}
function exportChoices() {
  const blob = new Blob([choicesCsv()], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rasi-journal-des-choix-${gameDate().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
