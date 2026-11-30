'use strict';
// Rasi – le parapheur du Gouverneur (lot BV4-4) : les pièces, la file, les décisions, les archives.
// Une pièce n'est pas une copie : elle se lit à chaque fois dans ce qui attend une décision du Gouverneur (dossiers des ministères,
// licences d'importation en attente, recommandations des ministres, offres et renouvellements des pays, demandes de la Défense).
// Le parapheur ne garde que les numéros (`seen`) et les archives des décisions ; décider appelle les fonctions qui existent déjà.

const PARA = {
  followDays: [91, 365],   // le relevé des conséquences : 3 mois et 12 mois après la signature
  keep: 500,               // décisions gardées aux archives (les plus anciennes partent)
  spare: '—',              // un indicateur qu'on n'a pas pu lire
};
const PARA_GENRES = {
  defense: { name: 'Demande de la Défense', prio: 10 },
  renewal: { name: 'Renouvellement d’un pays', prio: 15 },
  dossier: { name: 'Dossier d’un ministère', prio: 20 },
  country: { name: 'Offre d’un pays', prio: 25 },
  concession: { name: 'Demande de concession', prio: 30 },
  license: { name: 'Licence d’importation', prio: 40 },
  rec: { name: 'Recommandation d’un ministre', prio: 60 },
};
const PARA_PREFIX = { dossier: 'dos', license: 'lic', offer: 'off', rec: 'rec' };

const parapheurState = () => state.parapheur || (state.parapheur = { next: 1, seen: {}, archive: [] });

// ---------- Les pièces : une description légère de chacune, numérotée à sa première apparition ----------
function paraDossierGenre(d) {
  return d.type === 'visit' ? 'country' : d.type === 'agreementRenewal' ? 'renewal' : d.type === 'concession' ? 'concession' : d.type === 'defenseCap' ? 'defense' : 'dossier';
}
const paraUp = t => t.charAt(0).toUpperCase() + t.slice(1);
// Toutes les pièces, y compris celles qu'on ne voit pas encore (dossier reporté, dossier qu'on ne peut pas payer)
function paraList() {
  const P = parapheurState(), out = [];
  const add = (key, kind, id, genre, ministry, day, subject, hidden, extra = 0) => {
    const seen = P.seen[key] || (P.seen[key] = { no: P.next++, day: state.day });
    out.push({ key, kind, id, genre, ministry, day, subject, hidden, no: seen.no, prio: PARA_GENRES[genre].prio + extra });
  };
  for (const d of state.dossiers || []) {
    const hidden = !(d.until <= state.day && payable(d) && (ministryActive(d.ministry) || ministryHost(d.ministry)));
    add('dos:' + d.id, 'dossier', d.id, paraDossierGenre(d), d.ministry, d.day, d.title, hidden);
  }
  for (const l of licPending()) add('lic:' + l.id, 'license', l.id, 'license', 'commerce', l.day, `${l.name} : ${cargo(l.good, l.qty)} à importer`, false);
  for (const o of state.offers || []) if (!o.pending && o.expiresDay > state.day) add('off:' + o.id, 'offer', o.id, o.renewal ? 'renewal' : 'country', 'foreign', o.day || state.day, paraUp(offerText(o)), false);
  for (const r of state.recs || []) add('rec:' + r.id, 'rec', r.id, 'rec', r.ministry, r.day, r.title, false, (100 - Math.min(100, r.prio || 0)) / 100);
  return out;
}
// La file que le Gouverneur voit : par priorité de genre, puis par numéro
const parapheurQueue = () => paraList().filter(p => !p.hidden).sort((a, b) => a.prio - b.prio || a.no - b.no);
const parapheurCount = () => paraList().filter(p => !p.hidden).length;

// ---------- Les indicateurs des conséquences ----------
// Clé « nom » ou « nom:argument ». Chacun donne son titre et sa valeur du jour ; unité : n (nombre), p (personnes), % , s (signé)
const PARA_IND = {
  treasury: () => ['Trésorerie', state.treasury, 'n'],
  balance: () => ['Solde mensuel', monthlyBalance(), 's'],
  pop: () => ['Population', totalPopulation(), 'p'],
  unemp: () => ['Chômage', unemploymentRate() * 100, '%'],
  food: () => ['Couverture des vivres', state.hh ? state.hh.coverage * 100 : 100, '%'],
  coverage: () => ['Couverture administrative', coverageShare() * 100, '%'],
  discontent: () => ['Mécontentement moyen', Object.keys(GROUPS).reduce((t, g) => t + (state.discontent[g] || 0), 0) / Object.keys(GROUPS).length, 'n'],
  vacancies: () => ['Postes vacants', vacancies().total, 'p'],
  carts: () => ['Charrettes en service', cartsInService(), 'n'],
  loyal: m => ['Loyauté du ministère ' + bureauName(m), loyaltyOf(m), 'n'],
  stock: g => [`Stock de ${GOODS[g].name.toLowerCase()}`, nationalStock(g), 'g:' + g],
  price: g => [`Prix de ${GOODS[g].name.toLowerCase()}`, marketPrice(g), 'n'],
  relation: c => ['Relation avec ' + MARKETS[c].name, state.relations[c] ?? DIPLOMACY.relationStart, 'n'],
  sites: t => [`Sites : ${FACILITIES[t].name.toLowerCase()}`, state.facilities.filter(f => f.type === t && !f.ruin).length, 'n'],
};
function paraInd(key) {
  const [name, ...arg] = key.split(':');
  try {
    const r = PARA_IND[name](arg.join(':'));
    return { label: r[0], v: Number.isFinite(r[1]) ? Math.round(r[1] * 100) / 100 : PARA.spare, unit: r[2] };
  } catch (e) { return { label: key, v: PARA.spare, unit: 'n' }; }
}
function paraFmtInd(unit, v) {
  if (v === null || v === undefined) return 'à venir';
  if (v === PARA.spare) return PARA.spare;
  if (unit === '%') return fmt(v) + ' %';
  if (unit === 'p') return fmtP(v);
  if (unit === 's') return fmtSigned(v);
  if (unit && unit.startsWith('g:')) return cargo(unit.slice(2), v);
  return fmt(v);
}
// Les indicateurs qui concernent une pièce
function paraWatch(p, src) {
  if (p.kind === 'license') return ['stock:' + src.good, 'price:' + src.good, 'treasury'];
  if (p.kind === 'rec') return ['loyal:' + src.ministry, 'discontent', 'treasury'];
  if (p.kind === 'offer') return ['relation:' + src.country, ...(src.good ? ['price:' + src.good] : []), 'treasury'];
  const d = src, t = d.type;
  if (t === 'concession') return ['sites:' + d.data.type, 'unemp', 'treasury'];
  if (t === 'visit') return ['relation:' + d.data.country, 'treasury'];
  if (t === 'agreementRenewal') return ['relation:' + ((state.agreements || []).find(a => a.id === d.data.agreementId) || { country: Object.keys(MARKETS)[0] }).country, 'treasury'];
  if (t === 'immigration') return ['vacancies', 'unemp', 'pop'];
  if (t === 'carts') return ['carts', 'treasury'];
  if (t === 'tax') return ['balance', 'treasury', 'discontent'];
  if (t === 'police') return ['coverage', 'discontent'];
  if (t === 'reserveImport') return ['stock:' + d.data.good, 'treasury'];
  if (t === 'camp') return ['pop', 'discontent'];
  if (t === 'defenseCap') return ['balance', 'loyal:defense', 'vacancies'];
  return ['treasury', 'loyal:' + d.ministry];
}

// ---------- Le détail d'une pièce : texte, proposition, parties prenantes, visualisation ----------
// Les positions des parties prenantes se déduisent de règles simples (voir REGLES_DU_JEU.md, « Le parapheur du Gouverneur »).
function paraMinistryStake(m, line) {
  const l = loyaltyOf(m);
  return { who: bureauName(m), kind: 'Ministère', stance: l < LOYALTY.warnBelow ? 'réservé' : 'pour', line, figure: `loyauté ${fmt(l)}` };
}
function paraTreasuryStake(cost) {
  if (!(cost > 0)) return null;
  const cap = Math.max(1, spendableCapital()), share = cost / cap;
  return { who: 'Finances', kind: 'Ministère', stance: share < 0.1 ? 'pour' : share < 0.3 ? 'réservé' : 'contre',
    line: `Coût ${fmt(cost)}, soit ${fmt(share * 100)} % du capital disponible (${fmt(cap)}).`, figure: fmt(share * 100) + ' %' };
}
function paraGroupStakes(d) {
  const out = [];
  for (const g in d.groups || {}) out.push({ who: GROUPS[g], kind: 'Population', stance: 'pour', line: `Un refus les mécontenterait (+${fmt(d.groups[g])}).`, figure: `mécontentement ${fmt(state.discontent[g] || 0)}` });
  for (const g in d.acceptGroups || {}) out.push({ who: GROUPS[g], kind: 'Population', stance: 'contre', line: `Accepter les mécontenterait (+${fmt(d.acceptGroups[g])}).`, figure: `mécontentement ${fmt(state.discontent[g] || 0)}` });
  return out;
}
function paraCountryStake(c, line) {
  return { who: MARKETS[c].name, kind: 'Pays', stance: 'pour', line, figure: `relation ${fmt(state.relations[c] ?? DIPLOMACY.relationStart)}/100` };
}
const paraCellOf = d => {
  if (d.data && d.data.x !== undefined) return cellAt(d.data.x, d.data.y);
  if (d.data && d.data.projectId) { const p = projectById(d.data.projectId); return p && p.x !== undefined ? cellAt(p.x, p.y) : null; }
  return null;
};
const paraBilan = () => [['Trésorerie', fmt(state.treasury)], ['Capital disponible', fmt(spendableCapital())], ['Solde mensuel', fmtSigned(monthlyBalance())]];

function paraBuild(p) {
  const out = { ...p, genreName: PARA_GENRES[p.genre].name, facts: [], stakes: [], viz: null, text: '', proposal: '', refusal: '', cost: 0, watch: [], decisions: p.kind };
  if (p.kind === 'dossier') {
    const d = state.dossiers.find(x => x.id === p.id);
    if (!d) return null;
    Object.assign(out, { text: d.text, proposal: d.effect, refusal: d.refusal, cost: d.cost || 0, d, watch: paraWatch(p, d) });
    out.facts = [['Coût', d.cost ? fmt(d.cost) : 'aucun'], ['Délai', d.delay || '—'], [d.noPenalty ? 'Autre choix' : 'Si refus', d.refusal + (Object.keys(d.groups || {}).length ? ` Mécontentement : ${Object.entries(d.groups).map(([g, v]) => `${GROUPS[g].toLowerCase()} +${fmt(v)}`).join(', ')}.` : '') + (d.noPenalty ? '' : ` Loyauté du ministère −${fmt(LOYALTY.refuse)}.`)]];
    out.stakes.push(paraMinistryStake(d.ministry, d.type === 'defenseCap' ? 'Demande le relèvement du plafond d’effectifs de ses corps.' : `Propose : ${d.title.toLowerCase()}.`));
    const tr = paraTreasuryStake(d.cost); if (tr) out.stakes.push(tr);
    out.stakes.push(...paraGroupStakes(d));
    if (d.type === 'visit') out.stakes.push(paraCountryStake(d.data.country, `Sa délégation attend la réponse. Un refus fait baisser la relation de 3.`));
    if (d.type === 'agreementRenewal') { const a = (state.agreements || []).find(x => x.id === d.data.agreementId); if (a) out.stakes.push(paraCountryStake(a.country, `L’accord arrive à terme le ${shortDate(a.endDay)}.`)); }
    if (d.type === 'concession') {
      out.stakes.push({ who: 'L’investisseur privé', kind: 'Entreprise', stance: 'pour', line: 'Emprunterait à l’épargne privée pour bâtir et embaucher lui-même.', figure: '' });
      const pub = state.facilities.filter(f => f.type === d.data.type && !f.firm && !f.ruin).length;
      if (pub) out.stakes.push({ who: ENTERPRISES[d.data.type] ? ENTERPRISES[d.data.type].name : 'Entreprise publique', kind: 'Entreprise', stance: 'réservé', line: 'Partagerait la ressource de la case avec ses propres sites.', figure: `${fmt(pub)} site${pub > 1 ? 's' : ''}` });
    }
    const cell = paraCellOf(d);
    out.viz = cell ? { kind: 'map', x: cell.x, y: cell.y } : d.type === 'tax' ? { kind: 'curve', title: 'Trésorerie', lines: [['Trésorerie', r => r.treasury]] }
      : d.type === 'immigration' ? { kind: 'curve', title: 'Chômage (%)', lines: [['Chômage', r => (r.unemployment || 0) * 100]] } : { kind: 'bilan', rows: paraBilan() };
  } else if (p.kind === 'license') {
    const l = (state.licenses || []).find(x => x.id === p.id && x.status === 'pending');
    if (!l) return null;
    let q = null; try { q = importQuote(l.good, l.qty); } catch (e) { /* aucune route */ }
    const stock = nationalStock(l.good) + (state.merchants || []).reduce((t, x) => t + Math.max(0, x.stock[l.good] || 0), 0), prod = goodMonth(l.good).prod;
    out.cost = q ? q.cost : 0;
    Object.assign(out, { src: l, watch: paraWatch(p, l),
      text: `${l.name} demande une licence pour importer ${cargo(l.good, l.qty)}, soit ${fmt(l.months)} mois de ses besoins. Le pays a ${cargo(l.good, stock)} en stock${prod >= 0.5 ? ` et produit ${cargo(l.good, prod)} par mois` : ' et ne produit presque rien de ce bien'}.`,
      proposal: 'Accorder la licence en entier, en partie (un pourcentage) ou la refuser. Accordée, la Société nationale de distribution importe, livre et facture.',
      refusal: `Refusée, la demande ne revient pas avant ${fmt(LICENSE.refusedWaitWeeks)} semaines.` });
    out.facts = [['Demandeur', l.name], ['Quantité', cargo(l.good, l.qty)], ['Sortie d’or', q ? fmt(q.cost) : '—'], ['Arrivée', q ? 'le ' + shortDate(q.arriveDay) : '—'], ['Politique du bien', regimeOf(l.good)]];
    out.stakes.push(paraMinistryStake('commerce', 'Instruit la demande ; la décision revient au Gouverneur.'));
    const tr = paraTreasuryStake(out.cost); if (tr) out.stakes.push(tr);
    out.stakes.push({ who: l.name, kind: 'Entreprise', stance: 'pour', line: `Demande ${fmt(l.months)} mois de besoins en ${GOODS[l.good].name.toLowerCase()}.`, figure: cargo(l.good, l.qty) });
    if (prod >= 0.5) out.stakes.push({ who: 'Producteurs du pays', kind: 'Entreprise', stance: prod >= l.monthly * 0.5 ? 'contre' : 'réservé',
      line: `Produisent déjà ${cargo(l.good, prod)} par mois, face à un besoin de ${cargo(l.good, l.monthly)}.`, figure: cargo(l.good, prod) + ' / mois' });
    else { const cover = l.monthly > 0 ? stock / l.monthly : 99; out.stakes.push({ who: 'Stock du pays', kind: 'Marché', stance: cover >= 6 ? 'contre' : cover >= 1 ? 'réservé' : 'pour',
      line: `Rien d’important n’est produit ici ; le stock couvre ${fmt(Math.min(cover, 99))} mois de besoins.`, figure: cargo(l.good, stock) }); }
    out.viz = { kind: 'bilan', rows: [['Stock du pays', cargo(l.good, stock)], ['Production par mois', cargo(l.good, prod)], ['Besoin par mois', cargo(l.good, l.monthly)], ['Prix du marché', fmt(marketPrice(l.good))], ['Sortie d’or', q ? fmt(q.cost) : '—'], ['Trésorerie', fmt(state.treasury)]] };
  } else if (p.kind === 'offer') {
    const o = (state.offers || []).find(x => x.id === p.id);
    if (!o) return null;
    const name = MARKETS[o.country].name;
    Object.assign(out, { src: o, watch: paraWatch(p, o),
      text: `${name} fait une proposition${o.renewal ? ' de renouvellement' : ''} : ${offerText(o)}. Elle reste valable jusqu’au ${shortDate(o.expiresDay)} ; passé ce jour, elle disparaît.`,
      proposal: o.kind === 'loan' ? 'Emprunter aux conditions proposées.' : 'Accepter l’offre telle qu’elle est. Une contre-proposition se fait aux Relations extérieures (Offres).',
      refusal: 'L’offre est écartée et rangée aux archives des offres.' });
    out.facts = [['Pays', name], ['Valable jusqu’au', shortDate(o.expiresDay)], ['Relation', fmt(state.relations[o.country] ?? DIPLOMACY.relationStart) + '/100']];
    out.stakes.push(paraCountryStake(o.country, `Fait la proposition${o.renewal ? ' pour prolonger ce qui arrive à terme' : ''}.`));
    if (o.kind === 'buyer' && o.good) { const n = contractNeeds(o.good, o.monthly); out.stakes.push({ who: 'Producteurs du pays', kind: 'Entreprise', stance: n.cover >= 1 ? 'pour' : n.cover >= 0.5 ? 'réservé' : 'contre', line: `Production actuelle ${cargo(o.good, n.prod)} par mois, soit ${fmt(Math.min(9.99, n.cover) * 100)} % du contrat.`, figure: fmt(Math.min(9.99, n.cover) * 100) + ' %' }); }
    out.stakes.push(paraMinistryStake('foreign', 'Traite les relations avec ce pays.'));
    out.viz = { kind: 'bilan', rows: [['Relation avec ' + name, fmt(state.relations[o.country] ?? DIPLOMACY.relationStart) + '/100'], ['Trésorerie', fmt(state.treasury)], ...(o.good ? [['Prix du marché', fmt(marketPrice(o.good))], ['Stock du pays', cargo(o.good, nationalStock(o.good))]] : [])] };
  } else {
    const r = (state.recs || []).find(x => x.id === p.id);
    if (!r) return null;
    Object.assign(out, { src: r, watch: paraWatch(p, r), text: r.text,
      proposal: 'Suivre la recommandation (ouvrir la page concernée, puis la classer comme suivie), ou la classer sans suite.',
      refusal: 'Classée sans suite, elle ne revient pas avant ' + fmt(RECOMMENDATIONS.repeatDays) + ' jours.' });
    out.facts = [['Auteur', `${r.author}, compétence ${fmt(r.competence)}/5`], ['Ministère', bureauName(r.ministry)], ['Urgence', `${fmt(r.prio)} sur 100`]];
    out.stakes.push(paraMinistryStake(r.ministry, `${r.author} signale : ${r.title.toLowerCase()}.`));
    out.viz = { kind: 'bilan', rows: [['Loyauté du ministère', fmt(loyaltyOf(r.ministry))], ['Fonctionnement financé', fmt(funded(r.ministry) * 100) + ' %'], ...paraBilan()] };
  }
  const only = out.stakes.length === 1;
  if (only) out.stakesNote = 'Aucune autre partie n’est touchée par cette pièce.';
  return out;
}

// ---------- Décider : les fonctions qui existent déjà, puis l'entrée aux archives ----------
function paraArchive(P, choice, note) {
  const A = parapheurState().archive;
  A.unshift({ no: P.no, genre: P.genre, ministry: P.ministry, subject: P.subject, text: P.text, proposal: P.proposal, day: P.day, signed: state.day, choice, note: note || null,
    ind: P.watch.map(k => [k, paraInd(k).v, null, null]) });
  while (A.length > PARA.keep) A.pop();
}
// kind : dossier (choice accept | postpone | refuse), license (choice = part accordée, 0 à 1), offer (accept | refuse), rec (suivie | classée)
function parapheurDecide(kind, id, choice) {
  const key = PARA_PREFIX[kind] + ':' + id;
  const before = paraList().find(p => p.key === key);
  const snap = before ? paraBuild(before) : null;
  const d0 = kind === 'dossier' ? state.dossiers.find(x => x.id === id) : null;
  let err = null;
  if (kind === 'dossier') err = decideDossier(id, choice);
  else if (kind === 'license') err = decideLicense(id, choice);
  else if (kind === 'offer') {
    if (choice === 'accept') err = acceptOffer(id);
    else { const o = state.offers.find(x => x.id === id); if (o) archive('offers', o, 'écartée'); state.offers = state.offers.filter(x => x.id !== id); }
  } else if (kind === 'rec') {
    const r = (state.recs || []).find(x => x.id === id);
    if (r) { state.recs = state.recs.filter(x => x !== r); archive('recs', r, choice || 'classée'); }
  }
  if (snap && !paraList().some(p => p.key === key)) {
    let label;
    if (kind === 'dossier') label = choice === 'accept' ? (d0 && d0.acceptLabel) || 'Accepté' : (d0 && d0.refuseLabel) || 'Refusé';
    else if (kind === 'license') { const l = state.licenses.find(x => x.id === id); label = !l || l.status === 'refused' ? 'Refusée' : l.status === 'granted' ? 'Accordée' : `Accordée à ${fmt((l.share || 0) * 100)} %`; }
    else if (kind === 'offer') label = choice === 'accept' ? 'Retenue' : 'Écartée';
    else label = choice === 'suivie' ? 'Suivie' : 'Classée';
    paraArchive(snap, label, typeof err === 'string' ? err : null);
  }
  return err;
}

// ---------- Chaque semaine : numéroter les pièces nouvelles, oublier celles qui n'existent plus, relever les conséquences ----------
function parapheurWeek() {
  const P = parapheurState(), keys = new Set(paraList().map(p => p.key));
  for (const k in P.seen) if (!keys.has(k)) delete P.seen[k];
  for (const e of P.archive) PARA.followDays.forEach((days, i) => {
    if (state.day - e.signed < days || e['r' + i]) return;
    e['r' + i] = state.day;
    for (const row of e.ind) row[2 + i] = paraInd(row[0]).v;
  });
}
// Les parties d'avant le lot : les dossiers, licences, offres et recommandations en cours entrent au parapheur
function migrateParapheurBV44() {
  if (state.parapheur) return;
  const list = paraList(), n = g => list.filter(p => p.kind === g).length;
  const parts = [[n('dossier'), 'dossier', 'dossiers'], [n('license'), 'licence d’importation', 'licences d’importation'], [n('rec'), 'recommandation', 'recommandations'], [n('offer'), 'offre d’un pays', 'offres de pays']]
    .filter(([k]) => k > 0).map(([k, one, many]) => `${fmt(k)} ${k > 1 ? many : one}`);
  addLog(parts.length ? `Parapheur du Gouverneur : ${parts.join(', ')} en cours y entrent comme pièces numérotées ; chaque décision y sera archivée, avec le relevé de ses conséquences à 3 et 12 mois.`
    : 'Parapheur du Gouverneur : rien n’attend de décision ; chaque décision y sera archivée, avec le relevé de ses conséquences à 3 et 12 mois.');
}
